// File: Schedule: the fix methods of table T-373, one way per Delay Diagnosis finding, each turning a finding into fix drafts.
// @unit      UF-252  (docs/spec/05-07-design.md, table T-075)
// @component Schedule, layer documentModel (table T-062)
// @purity    pure

import {
  compareDays, dayFromSerial, dayOf, dayOnSideOf, finishSideDayOf, isSameDay, serial, startSideDayOf, textOfDay, textOfInstant,
  type CalendarDay, type DateTimeSide,
} from './calendar-day'
import {
  extremeText,
  lagMinutesOf,
  laggedInstant,
  workingTimeWalkOf,
  type DelayFinding,
  type FindingReason,
  type WorkingTimeWalk,
} from './delay-diagnosis'
import type { PredecessorLink, ScheduleData, Task } from './schedule-entities'
import {
  instantOnSide,
  plannedLengthMinutesOf,
  projectOf,
  startSideOf,
  textOfFinishSide,
  textOfStartSide,
  type WorkingCalendar,
} from './working-calendar'

export type DelayFixKind = 'automatic' | 'choose' | 'suggestedDate' | 'byHand'

// Spec: AV-34, T-016, PR-3, PR-47, PR-35, PR-4, PR-6, PR-36, PR-8, PR-15
// Why: the property a fix mends, by the name the Agent API answers with (JDG-3285); the screen opens and words the
// field by its row of table T-016.
const PROPERTY_ROW_OF_FIELD = {
  plannedStartField: 'PR-3',
  plannedFinishField: 'PR-47',
  plannedDateField: 'PR-35',
  actualStartField: 'PR-4',
  actualFinishField: 'PR-6',
  actualDateField: 'PR-36',
  resumeDateConfirmedField: 'PR-8',
  parentTaskField: 'PR-15',
} as const

export type DelayFixPropertyField = keyof typeof PROPERTY_ROW_OF_FIELD

// Spec: T-016, AV-34
/** @purity pure */
export function propertyRowOf(propertyField: DelayFixPropertyField): (typeof PROPERTY_ROW_OF_FIELD)[DelayFixPropertyField] {
  return PROPERTY_ROW_OF_FIELD[propertyField]
}

// Spec: AV-38
export interface DelayFixLink {
  readonly predecessorUid: number
  readonly successorUid: number
  readonly type: number
  readonly linkLag: number | null
}

// Spec: AV-34
export type DelayFixValue =
  | { readonly type: 'empty' }
  | { readonly type: 'dateTime'; readonly dateTime: string }
  | { readonly type: 'dateTimes'; readonly dateTimes: readonly (string | null)[] }
  | { readonly type: 'flag'; readonly isResumeDateConfirmed: boolean }
  | { readonly type: 'links'; readonly links: readonly DelayFixLink[] }

// Why: the same shape as the placement CM-13 takes, so a bundle reaches the edit with no conversion.
export type DelayFixPlacement =
  | { readonly progressStatus: 'notStarted' }
  | ({ readonly progressStatus: 'inProgress' | 'suspendedWithoutResumeDate'; readonly stop: string } & StartedPlacement)
  | ({ readonly progressStatus: 'suspendedWithResumeDate'; readonly stop: string; readonly resume: string } & StartedPlacement)
  | ({ readonly progressStatus: 'finished'; readonly actualFinish: string } & StartedPlacement)

interface StartedPlacement {
  readonly actualStart: string
}

// Spec: T-108, CM-13, CM-37, CM-93, CM-104, CM-105
// Why: each member has the shape of the command of table T-108 it names, so a bundle is a list of document commands.
export type DelayFixCommand =
  | { readonly type: 'deleteDependency'; readonly predecessorUid: number; readonly successorUid: number }
  | { readonly type: 'deleteDependencyAt'; readonly predecessorUid: number; readonly successorUid: number; readonly index: number }
  | {
      readonly type: 'editTask'
      readonly taskUid: number
      readonly set: DelayFixTaskSet
    }
  | ({ readonly type: 'setTaskProgressStatus'; readonly taskUid: number } & DelayFixPlacement)
  | { readonly type: 'editProject'; readonly set: { readonly statusDate: string } }

export interface DelayFixTaskSet {
  readonly start?: string
  readonly finish?: string
  readonly name?: string
  readonly parentTaskUid?: number
}

// Spec: AV-37
export type DelayFixChoiceWord =
  | 'deleteDependency'
  | 'keepDependencyDeleteDuplicates'
  | 'setPlannedDate'
  | 'clearSuspensionValues'
  | 'markStarted'
  | 'clearParentActualFinish'
  | 'finishChildrenAtParentActualFinish'
  | 'clearMilestoneActuals'
  | 'finishPredecessorsAtMilestoneActualFinish'
  | 'moveSuccessorToEarliestDate'
  | 'moveStatusDateToActual'
  | 'markFinished'
  | 'markStillInProgress'

// Spec: AV-37
// Why: predecessorUid, successorUid and dateTime fill the placeholders of the choice's words.
export interface DelayFixChoice {
  readonly key: string
  readonly action: DelayFixChoiceWord
  readonly predecessorUid: number | null
  readonly successorUid: number | null
  readonly dateTime: string | null
  readonly taskGroupName: string | null
  readonly after: DelayFixValue
  readonly commands: readonly DelayFixCommand[]
}

// Spec: AV-36
export interface ManualEditTarget {
  readonly taskUid: number
  readonly propertyField: DelayFixPropertyField
}

const FINISH_TO_START = 1
const START_TO_FINISH = 2
const START_TO_START = 3

const DATE_LENGTH = 'yyyy-mm-dd'.length

export const EMPTY: DelayFixValue = { type: 'empty' }

export const NO_UIDS: readonly number[] = []

export const NO_ROWS: readonly never[] = []

// Why: the five T-019 columns, each one undefined when the Task leaves it out, so a change can clear one.
interface Actuals {
  readonly actualStart: string | undefined
  readonly stop: string | undefined
  readonly actualFinish: string | undefined
  readonly resume: string | undefined
  readonly resumeValid: boolean | undefined
}

/** @purity pure */
function actualsOf(task: Task): Actuals {
  const { actualStart, stop, actualFinish, resume, resumeValid } = task
  return { actualStart, stop, actualFinish, resume, resumeValid }
}

/** @purity pure */
export function linksOf(task: Task | undefined): readonly PredecessorLink[] {
  return task?.predecessorLinks ?? NO_ROWS
}

export interface FixOutcome {
  readonly after: DelayFixValue
  readonly commands: readonly DelayFixCommand[]
}

export interface FixDraft {
  readonly fixKind: DelayFixKind
  readonly column: DelayFixPropertyField | null
  readonly other: number | null
  readonly before: DelayFixValue
  readonly outcome: FixOutcome | null
  readonly choices: readonly DelayFixChoice[]
  readonly suggested: CalendarDay | null
  readonly outcomeOn: ((day: CalendarDay) => FixOutcome | null) | null
  readonly manualEditTarget: ManualEditTarget | null
  readonly related: readonly number[]
}

export interface FixContext {
  readonly schedule: ScheduleData
  readonly calendar: WorkingCalendar
  readonly byUid: ReadonlyMap<number, Task>
  readonly childrenOf: ReadonlyMap<number, readonly Task[]>
  readonly successorsOf: ReadonlyMap<number, readonly number[]>
  readonly readOnlyUids: ReadonlySet<number>
}

type FixBuilder = (context: FixContext, finding: DelayFinding) => readonly FixDraft[]

const BLANK_DRAFT: FixDraft = {
  fixKind: 'byHand',
  column: null,
  other: null,
  before: EMPTY,
  outcome: null,
  choices: [],
  suggested: null,
  outcomeOn: null,
  manualEditTarget: null,
  related: NO_UIDS,
}

/** @purity pure */
function dateValue(text: string | null | undefined): DelayFixValue {
  return text === null || text === undefined ? EMPTY : { type: 'dateTime', dateTime: text }
}

/** @purity pure */
function datesValue(texts: readonly (string | null | undefined)[]): DelayFixValue {
  return { type: 'dateTimes', dateTimes: texts.map((text) => text ?? null) }
}

/** @purity pure */
function linksValue(links: readonly DelayFixLink[]): DelayFixValue {
  return links.length === 0 ? EMPTY : { type: 'links', links }
}

// Spec: IMPS-680
// Why: a column that already holds a value keeps its own time, so an MSPDI document keeps the times it carries.
/** @purity pure */
// Spec: IMPS-766, IMPS-909
// Why: a held finish-side time of 00:00:00 is 24:00, so day D keeps that time on the day after D (MSPDI).
/** @purity pure */
function onDay(held: string | null | undefined, day: CalendarDay, fallback: string, side: DateTimeSide): string {
  const heldDay = dayOf(held)
  if (held === null || held === undefined || heldDay === null) return fallback
  const sideDay = dayOnSideOf(held, side)
  const at = sideDay === null ? day : dayFromSerial(serial(day) + serial(heldDay) - serial(sideDay))
  return `${textOfDay(at).slice(0, DATE_LENGTH)}${held.slice(DATE_LENGTH)}`
}

/** @purity pure */
function startSideOn(context: FixContext, task: Task, held: string | null | undefined, day: CalendarDay): string {
  return onDay(held, day, textOfStartSide(day, projectOf(context.schedule), task.milestone === true), startSideOf(task))
}

/** @purity pure */
function finishSideOn(context: FixContext, held: string | null | undefined, day: CalendarDay): string {
  return onDay(held, day, textOfFinishSide(day, projectOf(context.schedule)), 'finish')
}

/** @purity pure */
function earlierDay(a: CalendarDay | null, b: CalendarDay | null): CalendarDay | null {
  if (a === null || b === null) return a ?? b
  return compareDays(b, a) < 0 ? b : a
}

/** @purity pure */
function laterDay(a: CalendarDay | null, b: CalendarDay | null): CalendarDay | null {
  if (a === null || b === null) return a ?? b
  return compareDays(b, a) > 0 ? b : a
}

// Spec: IMPS-766
/** @purity pure */
function endOf(tasks: readonly Task[], column: 'start' | 'finish' | 'actualStart' | 'actualFinish', isLatest: boolean): string | null {
  const dayAt = column === 'finish' || column === 'actualFinish' ? finishSideDayOf : dayOf
  return extremeText(tasks.map((task) => task[column] ?? null), isLatest, dayAt)
}

/** @purity pure */
export function numberIn(finding: DelayFinding, name: string): number | null {
  const value = finding.values[name]
  return typeof value === 'number' ? value : null
}

/** @purity pure */
export function numbersIn(finding: DelayFinding, name: string): readonly number[] {
  const value = finding.values[name]
  return Array.isArray(value) ? value : NO_UIDS
}

/** @purity pure */
function isFinishedTask(task: Task): boolean {
  return task.actualStart !== undefined && task.actualFinish !== undefined
}

/** @purity pure */
function deleteLink(link: Pick<DelayFixLink, 'predecessorUid' | 'successorUid'>): DelayFixCommand {
  return { type: 'deleteDependency', predecessorUid: link.predecessorUid, successorUid: link.successorUid }
}

// Why: CM-13 places the five columns as one of the T-019 states; the in-progress rows need a last day, so a missing stop
// takes the actual start and the command settles it (FR-011).
/** @purity pure */
function placementOf(actuals: Actuals): DelayFixPlacement {
  const { actualStart, actualFinish, resume } = actuals
  if (actualStart === undefined) return { progressStatus: 'notStarted' }
  if (actualFinish !== undefined) return { progressStatus: 'finished', actualStart, actualFinish }
  const stop = actuals.stop ?? actualStart
  if (resume !== undefined) return { progressStatus: 'suspendedWithResumeDate', actualStart, stop, resume }
  return { progressStatus: actuals.resumeValid === false ? 'suspendedWithoutResumeDate' : 'inProgress', actualStart, stop }
}

// Why: a finish with no start has no T-019 state, so that outcome is not formed at all.
/** @purity pure */
function actualsOutcome(task: Task, changes: Partial<Actuals>, after: DelayFixValue): FixOutcome | null {
  const actuals: Actuals = { ...actualsOf(task), ...changes }
  if (actuals.actualStart === undefined && actuals.actualFinish !== undefined) return null
  return { after, commands: [{ type: 'setTaskProgressStatus', taskUid: task.uid, ...placementOf(actuals) }] }
}

/** @purity pure */
function planOutcome(uid: number, start: string | null, finish: string | null, after: DelayFixValue): FixOutcome | null {
  if (start === null || finish === null) return null
  return { after, commands: [{ type: 'editTask', taskUid: uid, set: { start, finish } }] }
}

/** @purity pure */
function field(taskUid: number, propertyField: DelayFixPropertyField): ManualEditTarget {
  return { taskUid, propertyField }
}

/** @purity pure */
function choiceOf(
  key: string,
  action: DelayFixChoiceWord,
  fill: { readonly predecessorUid?: number; readonly successorUid?: number; readonly dateTime?: string | null; readonly taskGroupName?: string | null },
  outcome: FixOutcome,
): DelayFixChoice {
  return {
    key,
    action,
    predecessorUid: fill.predecessorUid ?? null,
    successorUid: fill.successorUid ?? null,
    dateTime: fill.dateTime ?? null,
    taskGroupName: fill.taskGroupName ?? null,
    after: outcome.after,
    commands: outcome.commands,
  }
}

// Why: a fix whose outcome cannot be formed is left to the person, so no row offers a fix it cannot issue.
/** @purity pure */
function hasOutcome(draft: FixDraft): boolean {
  switch (draft.fixKind) {
    case 'automatic':
      return draft.outcome !== null
    case 'choose':
      return draft.choices.length > 0
    case 'suggestedDate':
      return draft.suggested !== null && (draft.outcomeOn?.(draft.suggested) ?? null) !== null
    case 'byHand':
      return true
  }
}

/** @purity pure */
function draftOf(parts: Partial<FixDraft>): FixDraft {
  const draft: FixDraft = { ...BLANK_DRAFT, ...parts }
  return hasOutcome(draft) ? draft : { ...draft, fixKind: 'byHand', outcome: null, choices: [], outcomeOn: null }
}

/** @purity pure */
function linkOf(successorUid: number, dependency: PredecessorLink): DelayFixLink {
  return { predecessorUid: dependency.predecessorUid, successorUid, type: dependency.type, linkLag: dependency.linkLag ?? null }
}

/** @purity pure */
function lineKeyOf(link: Pick<DelayFixLink, 'predecessorUid' | 'successorUid'>): string {
  return `${link.predecessorUid}>${link.successorUid}`
}

/** @purity pure */
function uniqueLines(links: readonly DelayFixLink[]): readonly DelayFixLink[] {
  const seen = new Set<string>()
  return links.filter(/** @purity non-pure */ (link) => {
    const key = lineKeyOf(link)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/** @purity pure */
function deleteChoiceOf(link: DelayFixLink, after: DelayFixValue): DelayFixChoice {
  return choiceOf(`delete:${lineKeyOf(link)}`, 'deleteDependency', link, { after, commands: [deleteLink(link)] })
}

/** @purity pure */
function linkFrom(successor: Task, predecessorUid: number | null): DelayFixLink | null {
  const dependency = linksOf(successor).find((one) => one.predecessorUid === predecessorUid)
  return dependency === undefined ? null : linkOf(successor.uid, dependency)
}

/** @purity pure */
function tasksOf(context: FixContext, uids: readonly number[]): readonly Task[] {
  return uids.flatMap((uid) => context.byUid.get(uid) ?? [])
}

/** @purity pure */
function openTaskOf(context: FixContext, uid: number): Task | null {
  const task = context.byUid.get(uid)
  return task === undefined || task.actualFinish !== undefined ? null : task
}

/** @purity pure */
function reachFrom(start: number, next: (uid: number) => readonly number[]): ReadonlySet<number> {
  const reached = new Set([start])
  const order = [start]
  for (const at of order) {
    const fresh = next(at).filter((uid) => !reached.has(uid))
    for (const uid of fresh) reached.add(uid)
    order.push(...fresh)
  }
  return reached
}

// Spec: VC-1
/** @purity pure */
function ringOf(context: FixContext, uid: number): ReadonlySet<number> {
  const forward = reachFrom(uid, (at) => context.successorsOf.get(at) ?? NO_UIDS)
  const backward = reachFrom(uid, (at) => linksOf(context.byUid.get(at)).map((one) => one.predecessorUid))
  return new Set([...forward].filter((one) => backward.has(one)))
}

// Spec: FA-1, VC-1
/** @purity pure */
function ringDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const ring = ringOf(context, finding.taskUid)
  if (ring.size < 2) return []
  const links = (context.schedule.tasks ?? NO_ROWS).filter((task) => ring.has(task.uid)).flatMap((task) => linksOf(task)
    .filter((one) => one.predecessorUid !== task.uid && ring.has(one.predecessorUid)).map((one) => linkOf(task.uid, one)))
  const choices = uniqueLines(links).map((line) =>
    deleteChoiceOf(line, linksValue(links.filter((one) => lineKeyOf(one) !== lineKeyOf(line)))))
  const related = [...ring].filter((one) => one !== finding.taskUid)
  return [draftOf({ fixKind: 'choose', before: linksValue(links), choices, related })]
}

// Spec: FA-2, VC-2
/** @purity pure */
function selfLinkDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const task = context.byUid.get(finding.taskUid)
  const links = linksOf(task).filter((one) => one.predecessorUid === finding.taskUid).map((one) => linkOf(finding.taskUid, one))
  const link = links[0]
  if (link === undefined) return []
  const outcome = { after: EMPTY, commands: [deleteLink(link)] }
  return [draftOf({ fixKind: 'automatic', before: linksValue(links), outcome })]
}

// Spec: VC-3, FA-3
// Why: only the lines of one direction form a VC-3 group; the reverse line is a loop for VC-1 and stays (JDG-1972).
/** @purity pure */
function sameWayLines(context: FixContext, predecessorUid: number, successorUid: number): readonly DelayFixLink[] {
  const successor = context.byUid.get(successorUid)
  return linksOf(successor).filter((one) => one.predecessorUid === predecessorUid).map((one) => linkOf(successorUid, one))
}

// Spec: FA-3, CM-93
// Why: links holds the lines of one direction in the document order, so a line's place in it is its order;
// the lines are deleted last first, so no deletion moves the order of a line still to be deleted.
/** @purity pure */
function keepOutcome(links: readonly DelayFixLink[], kept: DelayFixLink): FixOutcome {
  const commands: DelayFixCommand[] = links.flatMap((one, order) => (one === kept ? [] : [{
    type: 'deleteDependencyAt' as const, predecessorUid: one.predecessorUid, successorUid: one.successorUid, index: order,
  }])).reverse()
  return { after: linksValue([kept]), commands }
}

// Spec: FA-3, VC-3
/** @purity pure */
function duplicateDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const other = numberIn(finding, 'predecessorUid')
  if (other === null) return []
  const links = sameWayLines(context, other, finding.taskUid)
  if (links.length < 2) return []
  const first = links[0]
  const base = { other, before: linksValue(links), related: [other] }
  if (first !== undefined && links.every((one) => one.type === first.type && one.linkLag === first.linkLag)) {
    return [draftOf({ ...base, fixKind: 'automatic', outcome: keepOutcome(links, first) })]
  }
  const choices = links.map((kept, at) => choiceOf(`keep:${at}`, 'keepDependencyDeleteDuplicates', kept, keepOutcome(links, kept)))
  return [draftOf({ ...base, fixKind: 'choose', choices })]
}

// Spec: FA-4, VC-4, PR-35, IMPS-679
/** @purity pure */
function milestoneDateDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const task = context.byUid.get(finding.taskUid)
  if (task === undefined || isSameDay(task.start, task.finish)) return []
  const choices = [task.start, task.finish].flatMap(/** @purity pure */ (text, at) => {
    const day = dayOf(text)
    if (day === null) return []
    const start = startSideOn(context, task, task.start, day)
    const finish = finishSideOn(context, task.finish, day)
    const outcome = planOutcome(task.uid, start, finish, datesValue([start, finish]))
    return outcome === null ? [] : [choiceOf(at === 0 ? 'start' : 'finish', 'setPlannedDate', { dateTime: text }, outcome)]
  })
  const before = datesValue([task.start, task.finish])
  return [draftOf({ fixKind: 'choose', column: 'plannedDateField', before, choices, manualEditTarget: field(task.uid, 'plannedDateField') })]
}

// Spec: FA-5, FA-6, FA-7, FA-18, FA-22, PR-4
/** @purity pure */
function actualStartOn(context: FixContext, task: Task, day: CalendarDay): FixOutcome | null {
  const actualStart = startSideOn(context, task, task.actualStart ?? task.start, day)
  return actualsOutcome(task, { actualStart }, dateValue(actualStart))
}

// Spec: FA-13, FA-24, PR-6
// Spec: FA-9, FA-13
// Why: a task finished with no start of its own starts on its planned start, or on the finish day if that is earlier.
/** @purity pure */
function actualStartBy(context: FixContext, task: Task, finishDay: CalendarDay): string {
  return task.actualStart ?? startSideOn(context, task, task.start, earlierDay(startSideDayOf(task, task.start), finishDay) ?? finishDay)
}

/** @purity pure */
function actualFinishOn(context: FixContext, task: Task, day: CalendarDay): FixOutcome | null {
  const actualFinish = finishSideOn(context, task.actualFinish ?? task.finish, day)
  return actualsOutcome(task, { actualStart: actualStartBy(context, task, day), actualFinish }, dateValue(actualFinish))
}

/** @purity pure */
function suggestedStartDraft(context: FixContext, task: Task, suggested: CalendarDay | null): FixDraft {
  return draftOf({
    fixKind: 'suggestedDate',
    column: 'actualStartField',
    before: dateValue(task.actualStart),
    suggested,
    outcomeOn: (day) => actualStartOn(context, task, day),
    manualEditTarget: field(task.uid, 'actualStartField'),
  })
}

// Spec: FA-5, FA-6, VC-5, VC-6
/** @purity pure */
function actualStartDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const task = context.byUid.get(finding.taskUid)
  if (task === undefined || task.actualStart !== undefined) return []
  return [suggestedStartDraft(context, task, earlierDay(startSideDayOf(task, task.start), finishSideDayOf(task.actualFinish)))]
}

// Spec: FA-22, VO-1
/** @purity pure */
function notStartedDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const task = context.byUid.get(finding.taskUid)
  return task === undefined || task.actualStart !== undefined ? [] : [suggestedStartDraft(context, task, startSideDayOf(task, task.start))]
}

// Spec: FA-7, VC-7, VC-6, FA-6
/** @purity pure */
function pauseDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const task = context.byUid.get(finding.taskUid)
  if (task === undefined || task.actualStart !== undefined || (task.stop === undefined && task.resume === undefined)) return []
  const before = datesValue([task.stop, task.resume])
  const manualEditTarget = field(task.uid, 'actualStartField')
  if (task.actualFinish !== undefined) return [draftOf({ column: 'actualStartField', before, manualEditTarget })]
  const cleared = actualsOutcome(task, { actualStart: undefined }, datesValue([null, null]))
  const day = earlierDay(startSideDayOf(task, task.start), finishSideDayOf(task.stop))
  const started = day === null ? null : actualStartOn(context, task, day)
  const choices = [
    ...(cleared === null ? [] : [choiceOf('clearSuspensionValues', 'clearSuspensionValues', {}, cleared)]),
    ...(started === null ? [] : [choiceOf('markStarted', 'markStarted', {}, started)]),
  ]
  return [draftOf({ fixKind: 'choose', column: 'actualStartField', before, choices, manualEditTarget })]
}

// Spec: FA-9, FA-14
/** @purity pure */
function finishOnCommands(context: FixContext, tasks: readonly Task[], finish: string, finishDay: CalendarDay): readonly DelayFixCommand[] {
  return tasks.flatMap((task) =>
    actualsOutcome(task, { actualStart: actualStartBy(context, task, finishDay), actualFinish: finish }, EMPTY)?.commands ?? [])
}

// Spec: VC-9, FR-135
// Why: the stated children only; a parent known only from the derivation is a relation the document does not hold.
/** @purity pure */
function statedFamilyOf(context: FixContext, uid: number): { readonly parent: Task; readonly children: readonly Task[] } | null {
  const parent = context.byUid.get(uid)
  const children = context.childrenOf.get(uid) ?? []
  return parent === undefined || children.length === 0 ? null : { parent, children }
}

/** @purity pure */
function uidsOf(tasks: readonly Task[]): readonly number[] {
  return tasks.map((task) => task.uid)
}

// Spec: FA-9, VC-9, PR-6
/** @purity pure */
function parentFinishedDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const family = statedFamilyOf(context, finding.taskUid)
  if (family === null) return [BLANK_DRAFT]
  const { parent, children } = family
  const finish = parent.actualFinish
  const finishDay = finishSideDayOf(finish)
  const open = children.filter((child) => !isFinishedTask(child))
  if (!isFinishedTask(parent) || open.length === 0) return []
  const cleared = actualsOutcome(parent, { actualFinish: undefined, stop: finish, resume: undefined, resumeValid: true }, EMPTY)
  const choices = [
    ...(cleared === null ? [] : [choiceOf('clearParentActualFinish', 'clearParentActualFinish', {}, cleared)]),
    ...(finish === undefined || finishDay === null ? [] : [choiceOf('finishChildrenAtParentActualFinish', 'finishChildrenAtParentActualFinish', { dateTime: finish }, {
      after: dateValue(finish), commands: finishOnCommands(context, open, finish, finishDay),
    })]),
  ]
  const manualEditTarget = field(parent.uid, 'actualFinishField')
  return [draftOf({ fixKind: 'choose', column: 'actualFinishField', before: dateValue(finish), choices, manualEditTarget, related: uidsOf(children) })]
}

// Spec: FA-10, VC-10
/** @purity pure */
function parentUnfinishedDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const family = statedFamilyOf(context, finding.taskUid)
  if (family === null) return [BLANK_DRAFT]
  const { parent, children } = family
  if (isFinishedTask(parent) || !children.every(isFinishedTask)) return []
  const latest = endOf(children, 'actualFinish', true)
  const actualStart = parent.actualStart ?? endOf(children, 'actualStart', false) ?? undefined
  const outcome = latest === null ? null : actualsOutcome(parent, { actualStart, actualFinish: latest }, dateValue(latest))
  return [draftOf({ fixKind: 'automatic', column: 'actualFinishField', before: dateValue(parent.actualFinish), outcome, related: uidsOf(children) })]
}

// Spec: FA-11, VC-11, PR-3, PR-47, IMPS-679
/** @purity pure */
function parentPlanDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const family = statedFamilyOf(context, finding.taskUid)
  if (family === null) return [BLANK_DRAFT]
  const { parent, children } = family
  const start = endOf(children, 'start', false)
  const finish = endOf(children, 'finish', true)
  const related = uidsOf(children)
  const drafts: FixDraft[] = []
  if (start !== null && !isSameDay(parent.start, start)) {
    const outcome = planOutcome(parent.uid, start, parent.finish ?? finish, dateValue(start))
    drafts.push(draftOf({ fixKind: 'automatic', column: 'plannedStartField', before: dateValue(parent.start), outcome, related }))
  }
  if (finish !== null && !isSameDay(parent.finish, finish)) {
    const outcome = planOutcome(parent.uid, parent.start ?? start, finish, dateValue(finish))
    drafts.push(draftOf({ fixKind: 'automatic', column: 'plannedFinishField', before: dateValue(parent.finish), outcome, related }))
  }
  return drafts
}

// Spec: FA-12, VC-12, PR-4, PR-6
// Why: the finish is set only when every child is finished; a finished parent with an open child is VC-9's (FA-9).
/** @purity pure */
function parentActualDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const family = statedFamilyOf(context, finding.taskUid)
  if (family === null) return [BLANK_DRAFT]
  const { parent, children } = family
  const earliest = endOf(children, 'actualStart', false)
  const latest = children.every(isFinishedTask) ? endOf(children, 'actualFinish', true) : null
  const related = uidsOf(children)
  const drafts: FixDraft[] = []
  if (!isSameDay(parent.actualStart, earliest) && (earliest !== null || parent.actualFinish === undefined)) {
    const outcome = actualsOutcome(parent, { actualStart: earliest ?? undefined }, dateValue(earliest))
    drafts.push(draftOf({ fixKind: 'automatic', column: 'actualStartField', before: dateValue(parent.actualStart), outcome, related }))
  }
  if (latest !== null && !isSameDay(parent.actualFinish, latest)) {
    const outcome = actualsOutcome(parent, { actualStart: parent.actualStart ?? earliest ?? undefined, actualFinish: latest }, dateValue(latest))
    drafts.push(draftOf({ fixKind: 'automatic', column: 'actualFinishField', before: dateValue(parent.actualFinish), outcome, related }))
  }
  return drafts
}

/** @purity pure */
function linkEndsOf(context: FixContext, finding: DelayFinding): { readonly predecessor: Task; readonly successor: Task } | null {
  const predecessor = context.byUid.get(numberIn(finding, 'predecessorUid') ?? Number.NaN)
  const successor = context.byUid.get(finding.taskUid)
  return predecessor === undefined || successor === undefined ? null : { predecessor, successor }
}

// Spec: VC-13, VS-4, T-018
/** @purity pure */
function bindsSuccessorStart(linkType: number | null): boolean {
  return linkType === FINISH_TO_START || linkType === START_TO_START
}

// Spec: VC-13, VC-15, T-018
/** @purity pure */
function bindsByPredecessorStart(linkType: number | null): boolean {
  return linkType === START_TO_START || linkType === START_TO_FINISH
}

// Spec: FA-13, VC-13
/** @purity pure */
function bindingEndDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const ends = linkEndsOf(context, finding)
  if (ends === null) return []
  const { predecessor, successor } = ends
  const linkType = numberIn(finding, 'linkType')
  const isByPredecessorStart = bindsByPredecessorStart(linkType)
  if (isByPredecessorStart ? predecessor.actualStart !== undefined : isFinishedTask(predecessor)) return []
  const column = isByPredecessorStart ? 'actualStartField' : 'actualFinishField'
  return [draftOf({
    fixKind: 'suggestedDate',
    column,
    other: predecessor.uid,
    before: dateValue(isByPredecessorStart ? predecessor.actualStart : predecessor.actualFinish),
    suggested: bindsSuccessorStart(linkType) ? startSideDayOf(successor, successor.actualStart) : finishSideDayOf(successor.actualFinish),
    outcomeOn: (day) => (isByPredecessorStart ? actualStartOn(context, predecessor, day) : actualFinishOn(context, predecessor, day)),
    manualEditTarget: field(predecessor.uid, column),
    related: [predecessor.uid],
  })]
}

// Spec: FA-14, VC-14, PR-36
/** @purity pure */
function milestoneActualDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const milestone = context.byUid.get(finding.taskUid)
  if (milestone === undefined) return []
  const finish = milestone.actualFinish
  const finishDay = finishSideDayOf(finish)
  const open = tasksOf(context, numbersIn(finding, 'predecessorUids'))
    .filter((task) => !isFinishedTask(task))
  if (finish === undefined || open.length === 0) return []
  const asEmptiedField = { actualStart: undefined, stop: undefined, actualFinish: undefined, resume: undefined }
  const cleared = actualsOutcome(milestone, asEmptiedField, datesValue([null, null]))
  const choices = [
    ...(cleared === null ? [] : [choiceOf('clearMilestoneActuals', 'clearMilestoneActuals', {}, cleared)]),
    ...(finish === undefined || finishDay === null ? [] : [choiceOf('finishPredecessorsAtMilestoneActualFinish', 'finishPredecessorsAtMilestoneActualFinish', { dateTime: finish }, {
      after: dateValue(finish), commands: finishOnCommands(context, open, finish, finishDay),
    })]),
  ]
  const before = datesValue([milestone.actualStart, finish])
  const manualEditTarget = field(milestone.uid, 'actualDateField')
  return [draftOf({ fixKind: 'choose', column: 'actualDateField', before, choices, manualEditTarget, related: uidsOf(open) })]
}

// Spec: VC-15, BD-2, FR-054
// Why: the instant VC-15 holds the successor against: the end of the predecessor, advanced by the lag in working minutes.
/** @purity pure */
function boundInstantOf(within: WorkingCalendar, walk: WorkingTimeWalk, predecessor: Task, dependency: PredecessorLink): number | null {
  const isByPredecessorStart = bindsByPredecessorStart(dependency.type)
  const at = instantOnSide(within, isByPredecessorStart ? predecessor.start : predecessor.finish, isByPredecessorStart ? startSideOf(predecessor) : 'finish')
  const lagMinutes = lagMinutesOf(dependency)
  if (at === null || lagMinutes === null) return null
  return laggedInstant(walk, at, lagMinutes)
}

// Spec: FA-15, FR-054
// Why: a start bound at the end of a working time (17:00) starts at the next working minute (08:00 the next working day),
// which is the same working time; a milestone stays on the bound, as WT-5 places it at the end of the day.
/** @purity pure */
function startOnBound(walk: WorkingTimeWalk, successor: Task, bound: number): number {
  return successor.milestone === true ? bound : walk(bound, 1) - 1
}

// Spec: FA-15, VC-15, FR-011, FR-012
// Why: the successor keeps its length in working minutes (FR-012's count), moved so its bound end meets the bound.
/** @purity pure */
function movedSuccessorOutcome(context: FixContext, predecessor: Task, successor: Task, dependency: PredecessorLink): FixOutcome | null {
  const walk = workingTimeWalkOf(context.calendar)
  const length = plannedLengthMinutesOf(context.calendar, successor)
  const bound = boundInstantOf(context.calendar, walk, predecessor, dependency)
  if (length === null || bound === null) return null
  const start = bindsSuccessorStart(dependency.type) ? startOnBound(walk, successor, bound) : walk(bound, -length)
  const finish = bindsSuccessorStart(dependency.type) ? walk(start, length) : bound
  const [startText, finishText] = [textOfInstant(start), textOfInstant(finish)]
  return planOutcome(successor.uid, startText, finishText, datesValue([startText, finishText]))
}

// Spec: FA-15, VC-15, IMPS-679
/** @purity pure */
function planLinkDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const ends = linkEndsOf(context, finding)
  const linkType = numberIn(finding, 'linkType')
  const dependency = linksOf(ends?.successor)
    .find((one) => one.predecessorUid === ends?.predecessor.uid && one.type === linkType)
  if (ends === null || dependency === undefined) return []
  const link = linkOf(ends.successor.uid, dependency)
  const moved = movedSuccessorOutcome(context, ends.predecessor, ends.successor, dependency)
  const choices = [
    ...(moved === null ? [] : [choiceOf('moveSuccessorToEarliestDate', 'moveSuccessorToEarliestDate', link, moved)]),
    deleteChoiceOf(link, EMPTY),
  ]
  const manualEditTarget = field(ends.successor.uid, 'plannedStartField')
  return [draftOf({ fixKind: 'choose', other: link.predecessorUid, before: linksValue([link]), choices, manualEditTarget, related: [link.predecessorUid] })]
}

// Spec: FA-16, VS-1
/** @purity pure */
function parentChildLinkDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const successor = context.byUid.get(finding.taskUid)
  const link = successor === undefined ? null : linkFrom(successor, numberIn(finding, 'predecessorUid'))
  if (link === null) return []
  const choices = [deleteChoiceOf(link, EMPTY)]
  return [draftOf({ fixKind: 'choose', other: link.predecessorUid, before: linksValue([link]), choices, related: [link.predecessorUid] })]
}

// Spec: FA-17, VS-2, PR-15
/** @purity pure */
function milestoneChildrenDrafts(_context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const children = numbersIn(finding, 'childTaskUids')
  const only = children.length === 1 ? children[0] : undefined
  return [draftOf({ manualEditTarget: only === undefined ? null : field(only, 'parentTaskField'), related: children })]
}

// Spec: FA-18, VS-3
/** @purity pure */
function predecessorStartDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const ends = linkEndsOf(context, finding)
  if (ends === null) return []
  const { predecessor, successor } = ends
  if (predecessor.actualStart !== undefined) return []
  const suggested = earlierDay(startSideDayOf(successor, successor.actualStart), startSideDayOf(predecessor, predecessor.start))
  return [{ ...suggestedStartDraft(context, predecessor, suggested), other: predecessor.uid, related: [predecessor.uid] }]
}

// Spec: FA-19, VS-4
/** @purity pure */
function linkActualDrafts(_context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const predecessorUid = numberIn(finding, 'predecessorUid')
  const column = bindsSuccessorStart(numberIn(finding, 'linkType')) ? 'actualStartField' : 'actualFinishField'
  const related = predecessorUid === null ? NO_UIDS : [predecessorUid]
  return [draftOf({ other: predecessorUid, manualEditTarget: field(finding.taskUid, column), related })]
}

// Spec: FA-20, VS-5, CM-104, IMPS-766
/** @purity pure */
function statusDateDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const task = context.byUid.get(finding.taskUid)
  const status = projectOf(context.schedule).statusDate ?? null
  const actualDays = task === undefined ? [] : [startSideDayOf(task, task.actualStart), finishSideDayOf(task.stop), finishSideDayOf(task.actualFinish)]
  const day = actualDays.reduce<CalendarDay | null>(laterDay, null)
  const statusDay = finishSideDayOf(status)
  if (day === null || (statusDay !== null && compareDays(day, statusDay) <= 0)) return []
  const date = onDay(status, day, textOfFinishSide(day, projectOf(context.schedule)), 'finish')
  const choices = [choiceOf('moveStatusDateToActual', 'moveStatusDateToActual', { dateTime: date }, {
    after: dateValue(date), commands: [{ type: 'editProject', set: { statusDate: date } }],
  })]
  return [draftOf({ fixKind: 'choose', before: dateValue(status), choices })]
}

// Spec: VS-6
/** @purity pure */
function descendantsOf(context: FixContext, uid: number): readonly number[] {
  const reached = reachFrom(uid, (at) => uidsOf(context.childrenOf.get(at) ?? []))
  return [...reached].filter((one) => one !== uid)
}

// Spec: FA-21, VS-6
/** @purity pure */
function progressSpreadDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  return [draftOf({ related: descendantsOf(context, finding.taskUid) })]
}

// Spec: FA-23, VO-2
/** @purity pure */
function unfinishedDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const task = context.byUid.get(finding.taskUid)
  const statusDay = finishSideDayOf(projectOf(context.schedule).statusDate)
  if (task === undefined || task.actualFinish !== undefined || task.stop !== undefined) return []
  const finished = actualsOutcome(task, { actualFinish: task.finish }, dateValue(task.finish))
  const stop = statusDay === null ? null : finishSideOn(context, task.stop ?? task.finish, statusDay)
  const working = stop === null ? null : actualsOutcome(task, { stop }, dateValue(stop))
  const choices = [
    ...(finished === null ? [] : [choiceOf('markFinished', 'markFinished', {}, finished)]),
    ...(working === null ? [] : [choiceOf('markStillInProgress', 'markStillInProgress', {}, working)]),
  ]
  const manualEditTarget = field(task.uid, 'actualFinishField')
  return [draftOf({ fixKind: 'choose', column: 'actualFinishField', before: dateValue(task.actualFinish), choices, manualEditTarget })]
}

// Spec: FA-24, VO-3
/** @purity pure */
function finishOmissionDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const task = openTaskOf(context, finding.taskUid)
  if (task === null) return []
  const started = tasksOf(context, context.successorsOf.get(task.uid) ?? NO_UIDS)
    .filter((one) => one.actualStart !== undefined && linksOf(one)
      .some((link) => link.predecessorUid === task.uid && link.type === FINISH_TO_START))
  const earliest = started.map((one) => startSideDayOf(one, one.actualStart)).reduce<CalendarDay | null>(earlierDay, null)
  const suggested = earliest === null ? null : laterDay(earliest, startSideDayOf(task, task.actualStart))
  const successorUid = numberIn(finding, 'successorUid')
  return [draftOf({
    fixKind: 'suggestedDate',
    column: 'actualFinishField',
    other: successorUid,
    before: dateValue(task.actualFinish),
    suggested,
    outcomeOn: (day) => actualFinishOn(context, task, day),
    manualEditTarget: field(task.uid, 'actualFinishField'),
    related: successorUid === null ? NO_UIDS : [successorUid],
  })]
}

// Spec: FA-25, VO-4, PR-15
// Why: by hand only; a task whose parent row draws no span bar is a root (IP-5), so no row offers to make a parent (CR-863).
/** @purity pure */
function undecidedParentDrafts(_context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  return [draftOf({ manualEditTarget: field(finding.taskUid, 'parentTaskField'), related: numbersIn(finding, 'candidateParentTaskUids') })]
}

// Spec: FA-26, VO-5, MP-4, PR-36, IMPS-1437
/** @purity pure */
function achievedDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const task = openTaskOf(context, finding.taskUid)
  const achieved = finding.suggestedActualFinish
  const day = dayOf(achieved)
  if (task === null) return []
  const outcome = day === null || achieved === null ? null
    : actualsOutcome(task, { actualStart: startSideOn(context, task, achieved, day), actualFinish: achieved }, dateValue(achieved))
  return [draftOf({ fixKind: 'automatic', column: 'actualDateField', before: dateValue(task.actualFinish), outcome })]
}

// Spec: T-373, IMPS-667
// Why: one fix method per finding reason; VC-13's two names share FA-13, and VC-8 has no row (JDG-4786).
const FIX_BUILDER_OF_REASON: Readonly<Record<FindingReason, FixBuilder>> = {
  dependencyCycle: ringDrafts,
  selfDependency: selfLinkDrafts,
  duplicateDependency: duplicateDrafts,
  milestoneStartDiffersFromFinish: milestoneDateDrafts,
  percentCompleteWithoutActualStart: actualStartDrafts,
  actualFinishWithoutActualStart: actualStartDrafts,
  stopOrResumeWithoutActualStart: pauseDrafts,
  parentFinishedChildUnfinished: parentFinishedDrafts,
  childrenFinishedParentUnfinished: parentUnfinishedDrafts,
  parentPlanDatesDifferFromChildren: parentPlanDrafts,
  parentActualDatesDifferFromChildren: parentActualDrafts,
  successorFinishedPredecessorUnfinished: bindingEndDrafts,
  successorFinishedPredecessorNotStarted: bindingEndDrafts,
  milestoneFinishedPredecessorUnfinished: milestoneActualDrafts,
  planDatesViolateDependency: planLinkDrafts,
  dependencyBetweenParentAndChild: parentChildLinkDrafts,
  milestoneHasChildren: milestoneChildrenDrafts,
  successorStartedPredecessorNotStarted: predecessorStartDrafts,
  actualDatesViolateDependency: linkActualDrafts,
  actualDateAfterStatusDate: statusDateDrafts,
  parentProgressPointOutsideLeafDescendants: progressSpreadDrafts,
  actualStartMissing: notStartedDrafts,
  finishPassedWithoutActualFinishOrStop: unfinishedDrafts,
  successorStartedPredecessorUnfinished: finishOmissionDrafts,
  derivedParentUndetermined: undecidedParentDrafts,
  milestoneAchievedWithoutActualFinish: achievedDrafts,
}

/** @purity pure */
export function fixBuilderOf(reason: FindingReason): FixBuilder {
  return FIX_BUILDER_OF_REASON[reason]
}
