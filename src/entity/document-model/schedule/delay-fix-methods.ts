// File: Schedule: the fix methods of table T-373, one way per Delay Diagnosis finding, each turning a finding into fix drafts.
// @unit      UF-252  (docs/spec/05-07-design.md, table T-075)
// @component Schedule, layer documentModel (table T-062)
// @purity    pure

import { compareDays, dayOf, isSameDay, textOfDay, textOfInstant, type CalendarDay } from './calendar-day'
import {
  extremeText,
  lagMinutesOf,
  laggedInstant,
  workingTimeWalkOf,
  type DelayFinding,
  type WorkingTimeWalk,
} from './delay-diagnostics'
import type { PredecessorLink, ScheduleData, Task } from './schedule-entities'
import { compareDates } from './schedule-search'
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

export interface DelayFixLink {
  readonly predecessorUid: number
  readonly successorUid: number
  readonly linkType: number
  readonly lag: number | null
}

export type DelayFixValue =
  | { readonly kind: 'empty' }
  | { readonly kind: 'date'; readonly text: string }
  | { readonly kind: 'dates'; readonly texts: readonly (string | null)[] }
  | { readonly kind: 'flag'; readonly value: boolean }
  | { readonly kind: 'links'; readonly links: readonly DelayFixLink[] }

// Why: the same shape as the placement CM-13 takes, so a bundle reaches the edit with no conversion.
export type DelayFixPlacement =
  | { readonly progressStatus: 'notStarted' }
  | ({ readonly progressStatus: 'inProgress' | 'suspendedWithoutResumeDate'; readonly stop: string } & StartedPlacement)
  | ({ readonly progressStatus: 'suspendedWithResumeDate'; readonly stop: string; readonly resume: string } & StartedPlacement)
  | ({ readonly progressStatus: 'finished'; readonly actualFinish: string } & StartedPlacement)

interface StartedPlacement {
  readonly actualStart: string
}

// Spec: T-108, CM-6, CM-13, CM-37, CM-93, CM-104, CM-105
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
  | { readonly type: 'createTask'; readonly taskShape: 'rectangle'; readonly start: string; readonly finish: string; readonly taskGroupId: string }

export interface DelayFixTaskSet {
  readonly start?: string
  readonly finish?: string
  readonly name?: string
  readonly parentTaskUid?: number
}

export type DelayFixChoiceWord =
  | 'deleteLinkBetween'
  | 'deleteLink'
  | 'keepThisLink'
  | 'setPlannedDate'
  | 'clearPauseValues'
  | 'markAsStarted'
  | 'clearParentActualFinish'
  | 'finishChildrenOnParentFinish'
  | 'clearMilestoneActuals'
  | 'finishPredecessorsOnMilestoneDate'
  | 'moveSuccessorToEarliestDate'
  | 'moveStatusDateToActual'
  | 'markAsFinished'
  | 'markAsStillInProgress'

// Why: predecessorUid, successorUid and date fill the placeholders of the choice's words.
export interface DelayFixChoice {
  readonly key: string
  readonly word: DelayFixChoiceWord
  readonly predecessorUid: number | null
  readonly successorUid: number | null
  readonly date: string | null
  readonly taskGroupName: string | null
  readonly after: DelayFixValue
  readonly commands: readonly DelayFixCommand[]
}

export interface DelayFixOpenField {
  readonly taskUid: number
  readonly field: string
}

const FINISH_TO_START = 1
const START_TO_FINISH = 2
const START_TO_START = 3

const DATE_LENGTH = 'yyyy-mm-dd'.length

export const EMPTY: DelayFixValue = { kind: 'empty' }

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
  readonly column: string | null
  readonly other: number | null
  readonly before: DelayFixValue
  readonly outcome: FixOutcome | null
  readonly choices: readonly DelayFixChoice[]
  readonly suggested: CalendarDay | null
  readonly outcomeOn: ((day: CalendarDay) => FixOutcome | null) | null
  readonly openField: DelayFixOpenField | null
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
  openField: null,
  related: NO_UIDS,
}

/** @purity pure */
function dateValue(text: string | null | undefined): DelayFixValue {
  return text === null || text === undefined ? EMPTY : { kind: 'date', text }
}

/** @purity pure */
function datesValue(texts: readonly (string | null | undefined)[]): DelayFixValue {
  return { kind: 'dates', texts: texts.map((text) => text ?? null) }
}

/** @purity pure */
function linksValue(links: readonly DelayFixLink[]): DelayFixValue {
  return links.length === 0 ? EMPTY : { kind: 'links', links }
}

// Spec: IMPS-680
// Why: a column that already holds a value keeps its own time, so an MSPDI document keeps the times it carries.
/** @purity pure */
function onDay(held: string | null | undefined, day: CalendarDay, fallback: string): string {
  if (held === null || held === undefined || dayOf(held) === null) return fallback
  return `${textOfDay(day).slice(0, DATE_LENGTH)}${held.slice(DATE_LENGTH)}`
}

/** @purity pure */
function startSideOn(context: FixContext, task: Task, held: string | null | undefined, day: CalendarDay): string {
  return onDay(held, day, textOfStartSide(day, projectOf(context.schedule), task.milestone === true))
}

/** @purity pure */
function finishSideOn(context: FixContext, held: string | null | undefined, day: CalendarDay): string {
  return onDay(held, day, textOfFinishSide(day, projectOf(context.schedule)))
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

/** @purity pure */
function endOf(tasks: readonly Task[], column: 'start' | 'finish' | 'actualStart' | 'actualFinish', isLatest: boolean): string | null {
  return extremeText(tasks.map((task) => task[column] ?? null), isLatest)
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
function field(taskUid: number, specTableRowId: string): DelayFixOpenField {
  return { taskUid, field: specTableRowId }
}

/** @purity pure */
function choiceOf(
  key: string,
  word: DelayFixChoiceWord,
  fill: { readonly predecessorUid?: number; readonly successorUid?: number; readonly date?: string | null; readonly taskGroupName?: string | null },
  outcome: FixOutcome,
): DelayFixChoice {
  return {
    key,
    word,
    predecessorUid: fill.predecessorUid ?? null,
    successorUid: fill.successorUid ?? null,
    date: fill.date ?? null,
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
  return { predecessorUid: dependency.predecessorUid, successorUid, linkType: dependency.type, lag: dependency.linkLag ?? null }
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
function deleteChoiceOf(link: DelayFixLink, after: DelayFixValue, word: DelayFixChoiceWord = 'deleteLink'): DelayFixChoice {
  return choiceOf(`delete:${lineKeyOf(link)}`, word, link, { after, commands: [deleteLink(link)] })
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
  const ring = ringOf(context, finding.uid)
  if (ring.size < 2) return []
  const links = (context.schedule.tasks ?? NO_ROWS).filter((task) => ring.has(task.uid)).flatMap((task) => linksOf(task)
    .filter((one) => one.predecessorUid !== task.uid && ring.has(one.predecessorUid)).map((one) => linkOf(task.uid, one)))
  const choices = uniqueLines(links).map((line) =>
    deleteChoiceOf(line, linksValue(links.filter((one) => lineKeyOf(one) !== lineKeyOf(line))), 'deleteLinkBetween'))
  const related = [...ring].filter((one) => one !== finding.uid)
  return [draftOf({ fixKind: 'choose', before: linksValue(links), choices, related })]
}

// Spec: FA-2, VC-2
/** @purity pure */
function selfLinkDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const task = context.byUid.get(finding.uid)
  const links = linksOf(task).filter((one) => one.predecessorUid === finding.uid).map((one) => linkOf(finding.uid, one))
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
  const links = sameWayLines(context, other, finding.uid)
  if (links.length < 2) return []
  const first = links[0]
  const base = { other, before: linksValue(links), related: [other] }
  if (first !== undefined && links.every((one) => one.linkType === first.linkType && one.lag === first.lag)) {
    return [draftOf({ ...base, fixKind: 'automatic', outcome: keepOutcome(links, first) })]
  }
  const choices = links.map((kept, at) => choiceOf(`keep:${at}`, 'keepThisLink', kept, keepOutcome(links, kept)))
  return [draftOf({ ...base, fixKind: 'choose', choices })]
}

// Spec: FA-4, VC-4, PR-35, IMPS-679
/** @purity pure */
function milestoneDateDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const task = context.byUid.get(finding.uid)
  if (task === undefined || isSameDay(task.start, task.finish)) return []
  const choices = [task.start, task.finish].flatMap(/** @purity pure */ (text, at) => {
    const day = dayOf(text)
    if (day === null) return []
    const start = startSideOn(context, task, task.start, day)
    const finish = finishSideOn(context, task.finish, day)
    const outcome = planOutcome(task.uid, start, finish, datesValue([start, finish]))
    return outcome === null ? [] : [choiceOf(at === 0 ? 'start' : 'finish', 'setPlannedDate', { date: text }, outcome)]
  })
  const before = datesValue([task.start, task.finish])
  return [draftOf({ fixKind: 'choose', column: 'PR-35', before, choices, openField: field(task.uid, 'PR-35') })]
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
  return task.actualStart ?? startSideOn(context, task, task.start, earlierDay(dayOf(task.start), finishDay) ?? finishDay)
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
    column: 'PR-4',
    before: dateValue(task.actualStart),
    suggested,
    outcomeOn: (day) => actualStartOn(context, task, day),
    openField: field(task.uid, 'PR-4'),
  })
}

// Spec: FA-5, FA-6, VC-5, VC-6
/** @purity pure */
function actualStartDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const task = context.byUid.get(finding.uid)
  if (task === undefined || task.actualStart !== undefined) return []
  return [suggestedStartDraft(context, task, earlierDay(dayOf(task.start), dayOf(task.actualFinish)))]
}

// Spec: FA-22, VO-1
/** @purity pure */
function notStartedDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const task = context.byUid.get(finding.uid)
  return task === undefined || task.actualStart !== undefined ? [] : [suggestedStartDraft(context, task, dayOf(task.start))]
}

// Spec: FA-7, VC-7
/** @purity pure */
function pauseDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const task = context.byUid.get(finding.uid)
  if (task === undefined || task.actualStart !== undefined || (task.stop === undefined && task.resume === undefined)) return []
  const cleared = actualsOutcome(task, { actualStart: undefined }, datesValue([null, null]))
  const day = earlierDay(dayOf(task.start), dayOf(task.stop))
  const started = day === null ? null : actualStartOn(context, task, day)
  const choices = [
    ...(cleared === null ? [] : [choiceOf('clearPauseValues', 'clearPauseValues', {}, cleared)]),
    ...(started === null ? [] : [choiceOf('markAsStarted', 'markAsStarted', {}, started)]),
  ]
  const before = datesValue([task.stop, task.resume])
  return [draftOf({ fixKind: 'choose', column: 'PR-4', before, choices, openField: field(task.uid, 'PR-4') })]
}

// Spec: FA-8, VC-8, PR-8
/** @purity pure */
function resumeValidDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const task = context.byUid.get(finding.uid)
  if (task === undefined || task.actualFinish === undefined || task.resumeValid !== true) return []
  const outcome = actualsOutcome(task, { resumeValid: false }, { kind: 'flag', value: false })
  return [draftOf({ fixKind: 'automatic', column: 'PR-8', before: { kind: 'flag', value: true }, outcome })]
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
  const family = statedFamilyOf(context, finding.uid)
  if (family === null) return [BLANK_DRAFT]
  const { parent, children } = family
  const finish = parent.actualFinish
  const finishDay = dayOf(finish)
  const open = children.filter((child) => !isFinishedTask(child))
  if (!isFinishedTask(parent) || open.length === 0) return []
  const cleared = actualsOutcome(parent, { actualFinish: undefined, stop: finish, resume: undefined, resumeValid: true }, EMPTY)
  const choices = [
    ...(cleared === null ? [] : [choiceOf('clearParentActualFinish', 'clearParentActualFinish', {}, cleared)]),
    ...(finish === undefined || finishDay === null ? [] : [choiceOf('finishChildrenOnParentFinish', 'finishChildrenOnParentFinish', { date: finish }, {
      after: dateValue(finish), commands: finishOnCommands(context, open, finish, finishDay),
    })]),
  ]
  const openField = field(parent.uid, 'PR-6')
  return [draftOf({ fixKind: 'choose', column: 'PR-6', before: dateValue(finish), choices, openField, related: uidsOf(children) })]
}

// Spec: FA-10, VC-10
/** @purity pure */
function parentUnfinishedDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const family = statedFamilyOf(context, finding.uid)
  if (family === null) return [BLANK_DRAFT]
  const { parent, children } = family
  if (isFinishedTask(parent) || !children.every(isFinishedTask)) return []
  const latest = endOf(children, 'actualFinish', true)
  const actualStart = parent.actualStart ?? endOf(children, 'actualStart', false) ?? undefined
  const outcome = latest === null ? null : actualsOutcome(parent, { actualStart, actualFinish: latest }, dateValue(latest))
  return [draftOf({ fixKind: 'automatic', column: 'PR-6', before: dateValue(parent.actualFinish), outcome, related: uidsOf(children) })]
}

// Spec: FA-11, VC-11, PR-3, PR-47, IMPS-679
/** @purity pure */
function parentPlanDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const family = statedFamilyOf(context, finding.uid)
  if (family === null) return [BLANK_DRAFT]
  const { parent, children } = family
  const start = endOf(children, 'start', false)
  const finish = endOf(children, 'finish', true)
  const related = uidsOf(children)
  const drafts: FixDraft[] = []
  if (start !== null && !isSameDay(parent.start, start)) {
    const outcome = planOutcome(parent.uid, start, parent.finish ?? finish, dateValue(start))
    drafts.push(draftOf({ fixKind: 'automatic', column: 'PR-3', before: dateValue(parent.start), outcome, related }))
  }
  if (finish !== null && !isSameDay(parent.finish, finish)) {
    const outcome = planOutcome(parent.uid, parent.start ?? start, finish, dateValue(finish))
    drafts.push(draftOf({ fixKind: 'automatic', column: 'PR-47', before: dateValue(parent.finish), outcome, related }))
  }
  return drafts
}

// Spec: FA-12, VC-12, PR-4, PR-6
// Why: the finish is set only when every child is finished; a finished parent with an open child is VC-9's (FA-9).
/** @purity pure */
function parentActualDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const family = statedFamilyOf(context, finding.uid)
  if (family === null) return [BLANK_DRAFT]
  const { parent, children } = family
  const earliest = endOf(children, 'actualStart', false)
  const latest = children.every(isFinishedTask) ? endOf(children, 'actualFinish', true) : null
  const related = uidsOf(children)
  const drafts: FixDraft[] = []
  if (!isSameDay(parent.actualStart, earliest) && (earliest !== null || parent.actualFinish === undefined)) {
    const outcome = actualsOutcome(parent, { actualStart: earliest ?? undefined }, dateValue(earliest))
    drafts.push(draftOf({ fixKind: 'automatic', column: 'PR-4', before: dateValue(parent.actualStart), outcome, related }))
  }
  if (latest !== null && !isSameDay(parent.actualFinish, latest)) {
    const outcome = actualsOutcome(parent, { actualStart: parent.actualStart ?? earliest ?? undefined, actualFinish: latest }, dateValue(latest))
    drafts.push(draftOf({ fixKind: 'automatic', column: 'PR-6', before: dateValue(parent.actualFinish), outcome, related }))
  }
  return drafts
}

/** @purity pure */
function linkEndsOf(context: FixContext, finding: DelayFinding): { readonly predecessor: Task; readonly successor: Task } | null {
  const predecessor = context.byUid.get(numberIn(finding, 'predecessorUid') ?? Number.NaN)
  const successor = context.byUid.get(finding.uid)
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
  const column = isByPredecessorStart ? 'PR-4' : 'PR-6'
  return [draftOf({
    fixKind: 'suggestedDate',
    column,
    other: predecessor.uid,
    before: dateValue(isByPredecessorStart ? predecessor.actualStart : predecessor.actualFinish),
    suggested: dayOf(bindsSuccessorStart(linkType) ? successor.actualStart : successor.actualFinish),
    outcomeOn: (day) => (isByPredecessorStart ? actualStartOn(context, predecessor, day) : actualFinishOn(context, predecessor, day)),
    openField: field(predecessor.uid, column),
    related: [predecessor.uid],
  })]
}

// Spec: FA-14, VC-14, PR-36
// Why: clearing the actuals takes every actual date away, as an emptied PR-36 does; clearing actualStart alone left
// actualFinish, a finish with no start, so the choice was never formed and the row offered one choice only.
/** @purity pure */
function milestoneActualDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const milestone = context.byUid.get(finding.uid)
  if (milestone === undefined) return []
  const finish = milestone.actualFinish
  const finishDay = dayOf(finish)
  const open = tasksOf(context, numbersIn(finding, 'predecessorUids'))
    .filter((task) => !isFinishedTask(task))
  if (finish === undefined || open.length === 0) return []
  const noActuals = { actualStart: undefined, stop: undefined, actualFinish: undefined, resume: undefined }
  const cleared = actualsOutcome(milestone, noActuals, datesValue([null, null]))
  const choices = [
    ...(cleared === null ? [] : [choiceOf('clearMilestoneActuals', 'clearMilestoneActuals', {}, cleared)]),
    ...(finish === undefined || finishDay === null ? [] : [choiceOf('finishPredecessorsOnMilestoneDate', 'finishPredecessorsOnMilestoneDate', { date: finish }, {
      after: dateValue(finish), commands: finishOnCommands(context, open, finish, finishDay),
    })]),
  ]
  const before = datesValue([milestone.actualStart, finish])
  const openField = field(milestone.uid, 'PR-36')
  return [draftOf({ fixKind: 'choose', column: 'PR-36', before, choices, openField, related: uidsOf(open) })]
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
  const openField = field(ends.successor.uid, 'PR-3')
  return [draftOf({ fixKind: 'choose', other: link.predecessorUid, before: linksValue([link]), choices, openField, related: [link.predecessorUid] })]
}

// Spec: FA-16, VS-1
/** @purity pure */
function parentChildLinkDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const successor = context.byUid.get(finding.uid)
  const link = successor === undefined ? null : linkFrom(successor, numberIn(finding, 'predecessorUid'))
  if (link === null) return []
  const choices = [deleteChoiceOf(link, EMPTY)]
  return [draftOf({ fixKind: 'choose', other: link.predecessorUid, before: linksValue([link]), choices, related: [link.predecessorUid] })]
}

// Spec: FA-17, VS-2, PR-15
/** @purity pure */
function milestoneChildrenDrafts(_context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const children = numbersIn(finding, 'childUids')
  const only = children.length === 1 ? children[0] : undefined
  return [draftOf({ openField: only === undefined ? null : field(only, 'PR-15'), related: children })]
}

// Spec: FA-18, VS-3
/** @purity pure */
function predecessorStartDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const ends = linkEndsOf(context, finding)
  if (ends === null) return []
  const { predecessor, successor } = ends
  if (predecessor.actualStart !== undefined) return []
  const suggested = earlierDay(dayOf(successor.actualStart), dayOf(predecessor.start))
  return [{ ...suggestedStartDraft(context, predecessor, suggested), other: predecessor.uid, related: [predecessor.uid] }]
}

// Spec: FA-19, VS-4
/** @purity pure */
function linkActualDrafts(_context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const predecessorUid = numberIn(finding, 'predecessorUid')
  const column = bindsSuccessorStart(numberIn(finding, 'linkType')) ? 'PR-4' : 'PR-6'
  const related = predecessorUid === null ? NO_UIDS : [predecessorUid]
  return [draftOf({ other: predecessorUid, openField: field(finding.uid, column), related })]
}

// Spec: FA-20, VS-5, CM-104
/** @purity pure */
function statusDateDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const task = context.byUid.get(finding.uid)
  const status = projectOf(context.schedule).statusDate ?? null
  const day = task === undefined ? null : dayOf(extremeText([task.actualStart, task.stop, task.actualFinish], true))
  if (day === null || compareDates(textOfDay(day), status) <= 0) return []
  const date = onDay(status, day, textOfDay(day))
  const choices = [choiceOf('moveStatusDateToActual', 'moveStatusDateToActual', { date }, {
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
  return [draftOf({ related: descendantsOf(context, finding.uid) })]
}

// Spec: FA-23, VO-2
/** @purity pure */
function unfinishedDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const task = context.byUid.get(finding.uid)
  const statusDay = dayOf(projectOf(context.schedule).statusDate)
  if (task === undefined || task.actualFinish !== undefined || task.stop !== undefined) return []
  const finished = actualsOutcome(task, { actualFinish: task.finish }, dateValue(task.finish))
  const stop = statusDay === null ? null : finishSideOn(context, task.stop ?? task.finish, statusDay)
  const working = stop === null ? null : actualsOutcome(task, { stop }, dateValue(stop))
  const choices = [
    ...(finished === null ? [] : [choiceOf('markAsFinished', 'markAsFinished', {}, finished)]),
    ...(working === null ? [] : [choiceOf('markAsStillInProgress', 'markAsStillInProgress', {}, working)]),
  ]
  const openField = field(task.uid, 'PR-6')
  return [draftOf({ fixKind: 'choose', column: 'PR-6', before: dateValue(task.actualFinish), choices, openField })]
}

// Spec: FA-24, VO-3
/** @purity pure */
function finishOmissionDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const task = openTaskOf(context, finding.uid)
  if (task === null) return []
  const started = tasksOf(context, context.successorsOf.get(task.uid) ?? NO_UIDS)
    .filter((one) => one.actualStart !== undefined && linksOf(one)
      .some((link) => link.predecessorUid === task.uid && link.type === FINISH_TO_START))
  const earliest = dayOf(endOf(started, 'actualStart', false))
  const suggested = earliest === null ? null : laterDay(earliest, dayOf(task.actualStart))
  const successorUid = numberIn(finding, 'successorUid')
  return [draftOf({
    fixKind: 'suggestedDate',
    column: 'PR-6',
    other: successorUid,
    before: dateValue(task.actualFinish),
    suggested,
    outcomeOn: (day) => actualFinishOn(context, task, day),
    openField: field(task.uid, 'PR-6'),
    related: successorUid === null ? NO_UIDS : [successorUid],
  })]
}

// Spec: FA-25, VO-4, PR-15
// Why: by hand only; a task whose parent row draws no span bar is a root (IP-5), so no row offers to make a parent (CR-863).
/** @purity pure */
function undecidedParentDrafts(_context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  return [draftOf({ openField: field(finding.uid, 'PR-15'), related: numbersIn(finding, 'candidateUids') })]
}

// Spec: FA-26, VO-5, MP-4, PR-36, IMPS-1437
/** @purity pure */
function achievedDrafts(context: FixContext, finding: DelayFinding): readonly FixDraft[] {
  const task = openTaskOf(context, finding.uid)
  const achieved = finding.proposedActualFinish
  const day = dayOf(achieved)
  if (task === null) return []
  const outcome = day === null || achieved === null ? null
    : actualsOutcome(task, { actualStart: startSideOn(context, task, achieved, day), actualFinish: achieved }, dateValue(achieved))
  return [draftOf({ fixKind: 'automatic', column: 'PR-36', before: dateValue(task.actualFinish), outcome })]
}

interface FixWay {
  readonly fixRow: string
  readonly build: FixBuilder
}

// Spec: IMPS-667
/** @purity pure */
function contradictionWayOf(findingRow: string): FixWay | null {
  switch (findingRow) {
    case 'VC-1': return { fixRow: 'FA-1', build: ringDrafts }
    case 'VC-2': return { fixRow: 'FA-2', build: selfLinkDrafts }
    case 'VC-3': return { fixRow: 'FA-3', build: duplicateDrafts }
    case 'VC-4': return { fixRow: 'FA-4', build: milestoneDateDrafts }
    case 'VC-5': return { fixRow: 'FA-5', build: actualStartDrafts }
    case 'VC-6': return { fixRow: 'FA-6', build: actualStartDrafts }
    case 'VC-7': return { fixRow: 'FA-7', build: pauseDrafts }
    case 'VC-8': return { fixRow: 'FA-8', build: resumeValidDrafts }
    case 'VC-9': return { fixRow: 'FA-9', build: parentFinishedDrafts }
    case 'VC-10': return { fixRow: 'FA-10', build: parentUnfinishedDrafts }
    case 'VC-11': return { fixRow: 'FA-11', build: parentPlanDrafts }
    case 'VC-12': return { fixRow: 'FA-12', build: parentActualDrafts }
    case 'VC-13': return { fixRow: 'FA-13', build: bindingEndDrafts }
    case 'VC-14': return { fixRow: 'FA-14', build: milestoneActualDrafts }
    case 'VC-15': return { fixRow: 'FA-15', build: planLinkDrafts }
    default: return null
  }
}

/** @purity pure */
function suspicionOrOmissionWayOf(findingRow: string): FixWay | null {
  switch (findingRow) {
    case 'VS-1': return { fixRow: 'FA-16', build: parentChildLinkDrafts }
    case 'VS-2': return { fixRow: 'FA-17', build: milestoneChildrenDrafts }
    case 'VS-3': return { fixRow: 'FA-18', build: predecessorStartDrafts }
    case 'VS-4': return { fixRow: 'FA-19', build: linkActualDrafts }
    case 'VS-5': return { fixRow: 'FA-20', build: statusDateDrafts }
    case 'VS-6': return { fixRow: 'FA-21', build: progressSpreadDrafts }
    case 'VO-1': return { fixRow: 'FA-22', build: notStartedDrafts }
    case 'VO-2': return { fixRow: 'FA-23', build: unfinishedDrafts }
    case 'VO-3': return { fixRow: 'FA-24', build: finishOmissionDrafts }
    case 'VO-4': return { fixRow: 'FA-25', build: undecidedParentDrafts }
    case 'VO-5': return { fixRow: 'FA-26', build: achievedDrafts }
    default: return null
  }
}

/** @purity pure */
export function fixWayOf(findingRow: string): FixWay | null {
  return contradictionWayOf(findingRow) ?? suspicionOrOmissionWayOf(findingRow)
}
