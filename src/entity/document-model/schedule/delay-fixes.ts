// File: Schedule: the Delay Diagnosis fix proposals (table T-373), the bundle they issue and the log of what was fixed.
// @unit      UF-201  (docs/spec/05-07-design.md, table T-075)
// @component Schedule, layer documentModel (table T-062)
// @purity    pure

import { dayOf, textOfDay } from './calendar-day'
import { diagnoseDelay, groupBy, type DelayDiagnosticsReport, type DelayFinding } from './delay-diagnostics'
import type { DocumentSettings } from '../document-settings/document-settings'
import { blankTaskStyle, nextIssuedUid, taskMapOf, withPredecessorLinks, withoutDependencyAt } from './schedule'
import type { Project, ScheduleData, Task } from './schedule-entities'
import { projectOf, workingCalendarOf, type WorkingCalendar } from './working-calendar'
import {
  EMPTY,
  NO_ROWS,
  NO_UIDS,
  fixWayOf,
  linksOf,
  numberIn,
  numbersIn,
  type FixContext,
  type FixDraft,
  type FixOutcome,
} from './delay-fix-methods'

export type DelayFixKind = 'automatic' | 'choose' | 'suggestedDate' | 'byHand'

export const DELAY_FIX_KINDS: readonly DelayFixKind[] = ['automatic', 'choose', 'suggestedDate', 'byHand']

export type DelayFixRefusal = 'readOnly'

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

export interface DelayFixSubject {
  readonly fixRow: string
  readonly findingRow: string
  readonly taskUid: number
  readonly taskName: string | null
  readonly column: string | null
  readonly before: DelayFixValue
}

export interface FixProposalRow extends DelayFixSubject {
  readonly key: string
  readonly after: DelayFixValue | null
  readonly fixKind: DelayFixKind
  readonly choices: readonly DelayFixChoice[]
  readonly chosen: string | null
  readonly suggested: string | null
  readonly checked: boolean
  readonly isCheckable: boolean
  readonly causedBy: string | null
  readonly refusal: DelayFixRefusal | null
  readonly openField: DelayFixOpenField | null
  readonly relatedTaskUids: readonly number[]
  readonly layer: number | null
  readonly depth: number
  readonly applyOrder: number
  readonly commands: readonly DelayFixCommand[]
}

// Why: what the person did to one row, held by the row's key; null keeps the row's default.
export interface DelayFixCheck {
  readonly key: string
  readonly checked: boolean | null
  readonly choice: string | null
  readonly date: string | null
}

// Spec: FM-10, DX-12, ED-2
// Why: the writer of the bundle a log row landed with, in the shape of the stamp's Editor (JDG-4244, JDG-4245);
// a person carries no name (XO-2), an AI the name it gave when it connected, as lastEditedBy does.
export interface FixLogWriter {
  readonly type: 'user' | 'agent'
  readonly name?: string
}

export interface FixLogRow extends DelayFixSubject {
  readonly fixedAt: string
  readonly fixedBy: FixLogWriter
  readonly order: number
  readonly after: DelayFixValue
  readonly isCascade: boolean
}

// Why: the document the fixes read: the schedule data, and the settings that hold the diagnosis tolerance (S-487).
interface FixedDocument {
  readonly scheduleData: ScheduleData
  readonly documentSettings?: Pick<DocumentSettings, 'delayDiagnosisSettings'>
}

interface Seed {
  readonly finding: DelayFinding
  readonly causedBy: string | null
}

type AppliesRow = (row: FixProposalRow) => boolean

interface SettleRules {
  readonly original: FixContext
  readonly settings: FixedDocument['documentSettings']
  readonly calendar: WorkingCalendar
  readonly checks: ReadonlyMap<string, DelayFixCheck>
  readonly applies: AppliesRow
}

// Why: the schedule travels inside its index, so an applied row patches the index instead of building it again (IMPS-2065).
interface Settled {
  readonly context: FixContext
  readonly rows: readonly FixProposalRow[]
  readonly applied: readonly FixProposalRow[]
}

// Spec: IMPS-387
/** @purity pure */
function taskAfterPlacement(task: Task, place: DelayFixPlacement): Task {
  const { stop: _stop, actualFinish: _actualFinish, resume: _resume, ...cleared } = task
  switch (place.progressStatus) {
    case 'notStarted': {
      const { actualStart: _actualStart, ...unstarted } = cleared
      return { ...unstarted, percentComplete: 0 }
    }
    case 'inProgress':
      return { ...cleared, actualStart: place.actualStart, stop: place.stop, resumeValid: true }
    case 'suspendedWithResumeDate':
      return { ...cleared, actualStart: place.actualStart, stop: place.stop, resume: place.resume, resumeValid: true }
    case 'suspendedWithoutResumeDate':
      return { ...cleared, actualStart: place.actualStart, stop: place.stop, resumeValid: false }
    case 'finished':
      return { ...cleared, actualStart: place.actualStart, actualFinish: place.actualFinish, resumeValid: false, percentComplete: 100 }
  }
}

/** @purity pure */
function withTaskEdited(schedule: ScheduleData, uid: number, edit: (task: Task) => Task): ScheduleData {
  return { ...schedule, tasks: (schedule.tasks ?? NO_ROWS).map((task) => (task.uid === uid ? edit(task) : task)) }
}

// Spec: CM-6, FA-25
// Why: the Task CM-6 makes, with the uid CM-6 gives it, so a later row of the same bundle names the next uid.
/** @purity pure */
function scheduleWithCreatedTask(schedule: ScheduleData, command: Extract<DelayFixCommand, { readonly type: 'createTask' }>): ScheduleData {
  const uid = nextIssuedUid(schedule)
  const created: Task = {
    uid, start: command.start, finish: command.finish, milestone: false,
    grs: { style: blankTaskStyle(false), taskGroupId: command.taskGroupId },
  }
  return { ...schedule, highestIssuedUid: uid, tasks: [...(schedule.tasks ?? NO_ROWS), created] }
}

/** @purity pure */
function withProjectStatusDate(project: Project, statusDate: string): Project {
  return { ...project, statusDate }
}

// Why: applied to a simulated schedule, so the chain is found before anything is issued.
/** @purity pure */
function scheduleAfter(schedule: ScheduleData, command: DelayFixCommand): ScheduleData {
  switch (command.type) {
    case 'editProject':
      return { ...schedule, project: withProjectStatusDate(projectOf(schedule), command.set.statusDate) }
    case 'deleteDependency':
      return withTaskEdited(schedule, command.successorUid, (task) =>
        withPredecessorLinks(task, linksOf(task).filter((one) => one.predecessorUid !== command.predecessorUid)))
    case 'deleteDependencyAt':
      return withTaskEdited(schedule, command.successorUid, (task) =>
        withoutDependencyAt(task, command.predecessorUid, command.index) ?? task)
    case 'editTask':
      return withTaskEdited(schedule, command.taskUid, (task) => ({ ...task, ...command.set }))
    case 'setTaskProgressStatus':
      return withTaskEdited(schedule, command.taskUid, (task) => taskAfterPlacement(task, command))
    case 'createTask':
      return scheduleWithCreatedTask(schedule, command)
  }
}

/** @purity pure */
function writtenUidsOf(command: DelayFixCommand): readonly number[] {
  switch (command.type) {
    case 'editProject':
      return NO_UIDS
    case 'deleteDependency':
    case 'deleteDependencyAt':
      return [command.successorUid]
    case 'editTask':
    case 'setTaskProgressStatus':
      return [command.taskUid]
    case 'createTask':
      return []
  }
}

// Spec: GP-1, GP-2, IMPS-1992
/** @purity pure */
function readOnlyUidsOf(schedule: ScheduleData): ReadonlySet<number> {
  const closed = new Set((schedule.taskGroups ?? NO_ROWS)
    .filter((group) => group.allowedEditorGroupName !== undefined).map((group) => group.id))
  return new Set((schedule.tasks ?? NO_ROWS).filter((task) => closed.has(task.grs.taskGroupId)).map((task) => task.uid))
}

/** @purity pure */
function successorMapOf(tasks: readonly Task[]): ReadonlyMap<number, readonly number[]> {
  const successors = new Map<number, number[]>()
  for (const task of tasks) {
    for (const dependency of linksOf(task)) {
      const held = successors.get(dependency.predecessorUid)
      if (held === undefined) successors.set(dependency.predecessorUid, [task.uid])
      else held.push(task.uid)
    }
  }
  return successors
}

// Spec: IMPS-2065
// Why: the one build of the document's index for a diagnosis or a rebuild of its fixes; contextAfter patches it after.
/** @purity pure */
function contextOf(schedule: ScheduleData, calendar: WorkingCalendar): FixContext {
  const tasks = schedule.tasks ?? NO_ROWS
  return {
    schedule,
    calendar,
    byUid: taskMapOf(tasks),
    childrenOf: groupBy(tasks, (task) => task.parentTaskUid),
    successorsOf: successorMapOf(tasks),
    readOnlyUids: readOnlyUidsOf(schedule),
  }
}

// Spec: IMPS-2065
// Why: the index after one command, from the index before it and the one Task the command writes or makes; the
// lists keep the order a build from the schedule would give, so a row reads the same index either way.
/** @purity pure */
function contextAfter(context: FixContext, command: DelayFixCommand): FixContext {
  const schedule = scheduleAfter(context.schedule, command)
  if (command.type === 'editProject') return { ...context, schedule }
  if (command.type === 'createTask') return withCreatedTaskIndexed(context, schedule)
  const uid = command.type === 'editTask' || command.type === 'setTaskProgressStatus' ? command.taskUid : command.successorUid
  const before = context.byUid.get(uid)
  const after = (schedule.tasks ?? NO_ROWS).find((task) => task.uid === uid)
  if (before === undefined || after === undefined) return { ...context, schedule }
  return {
    ...context,
    schedule,
    byUid: new Map(context.byUid).set(uid, after),
    childrenOf: childrenAfter(context.childrenOf, schedule, before, after),
    successorsOf: successorsAfter(context.successorsOf, before, after),
  }
}

/** @purity pure */
function withCreatedTaskIndexed(context: FixContext, schedule: ScheduleData): FixContext {
  const created = (schedule.tasks ?? NO_ROWS).at(-1)
  if (created === undefined) return { ...context, schedule }
  const isClosed = (schedule.taskGroups ?? NO_ROWS).some((group) => group.id === created.grs.taskGroupId && group.allowedEditorGroupName !== undefined)
  return {
    ...context,
    schedule,
    byUid: new Map(context.byUid).set(created.uid, created),
    readOnlyUids: isClosed ? new Set([...context.readOnlyUids, created.uid]) : context.readOnlyUids,
  }
}

// Why: a parent change gathers the new parent's list from the schedule, which is the order groupedBy gives.
/** @purity pure */
function childrenAfter(childrenOf: FixContext['childrenOf'], schedule: ScheduleData, before: Task, after: Task): FixContext['childrenOf'] {
  const from = before.parentTaskUid
  const to = after.parentTaskUid
  const patched = new Map(childrenOf)
  if (from === to) {
    if (to !== undefined) patched.set(to, (childrenOf.get(to) ?? NO_ROWS).map((task) => (task.uid === after.uid ? after : task)))
    return patched
  }
  if (from !== undefined) {
    const kept = (childrenOf.get(from) ?? NO_ROWS).filter((task) => task.uid !== after.uid)
    if (kept.length === 0) patched.delete(from)
    else patched.set(from, kept)
  }
  if (to !== undefined) patched.set(to, (schedule.tasks ?? NO_ROWS).filter((task) => task.parentTaskUid === to))
  return patched
}

// Why: a command only takes links away (T-108), and one Task's uids stand together in each list, so dropping the
// surplus entries of that uid keeps the order successorMapOf gives.
/** @purity pure */
function successorsAfter(successorsOf: FixContext['successorsOf'], before: Task, after: Task): FixContext['successorsOf'] {
  if (linksOf(before) === linksOf(after)) return successorsOf
  const patched = new Map(successorsOf)
  for (const predecessorUid of new Set(linksOf(before).map((link) => link.predecessorUid))) {
    let kept = linksOf(after).filter((link) => link.predecessorUid === predecessorUid).length
    const list = (successorsOf.get(predecessorUid) ?? NO_UIDS).filter(/** @purity non-pure */ (uid) => {
      if (uid !== after.uid) return true
      kept -= 1
      return kept >= 0
    })
    if (list.length === 0) patched.delete(predecessorUid)
    else patched.set(predecessorUid, list)
  }
  return patched
}

// Why: only a finding whose fix can be 'automatic' joins a chain; the person fixes the rest after a new diagnosis.
const CHAINING_FINDING_ROWS: ReadonlySet<string> = new Set(['VC-2', 'VC-3', 'VC-8', 'VC-10', 'VC-11', 'VC-12', 'VO-5'])

/** @purity pure */
function otherEndOf(finding: DelayFinding): number | null {
  return numberIn(finding, 'predecessorUid') ?? numberIn(finding, 'successorUid')
}

/** @purity pure */
function findingKeyOf(finding: DelayFinding): string {
  return `${finding.row}:${finding.uid}:${otherEndOf(finding) ?? '-'}`
}

// Spec: RW-16
/** @purity pure */
function rowKeyOf(finding: DelayFinding, draft: FixDraft): string {
  return `${finding.row}:${finding.uid}:${draft.column ?? '-'}:${draft.other ?? '-'}`
}

/** @purity pure */
function possibleOutcomesOf(draft: FixDraft): readonly FixOutcome[] {
  const suggested = draft.suggested === null ? null : draft.outcomeOn?.(draft.suggested) ?? null
  return [...(draft.outcome === null ? [] : [draft.outcome]), ...draft.choices, ...(suggested === null ? [] : [suggested])]
}

// Spec: T-373, GP-1
/** @purity pure */
function isReadOnly(context: FixContext, draft: FixDraft): boolean {
  return possibleOutcomesOf(draft).some((outcome) => outcome.commands
    .some((command) => writtenUidsOf(command).some((uid) => context.readOnlyUids.has(uid))))
}

// Spec: FM-1, FM-8, T-373, T-064, IMPS-666
/** @purity pure */
function isOneChoice(draft: FixDraft): boolean {
  return draft.fixKind === 'choose' && draft.choices.length === 1
}

// Spec: IMPS-666
/** @purity pure */
function chosenOf(draft: FixDraft, check: DelayFixCheck | null): DelayFixChoice | null {
  if (draft.fixKind !== 'choose') return null
  if (isOneChoice(draft)) return draft.choices[0] ?? null
  return draft.choices.find((one) => one.key === check?.choice) ?? null
}

// Spec: IMPS-662, IMPS-663, IMPS-664
/** @purity pure */
function isCheckedByDefault(draft: FixDraft): boolean {
  return draft.fixKind !== 'suggestedDate' && !isOneChoice(draft)
}

// Spec: FM-8, RW-16, IMPS-664
/** @purity pure */
function outcomeOf(draft: FixDraft, chosen: DelayFixChoice | null, check: DelayFixCheck | null): FixOutcome | null {
  switch (draft.fixKind) {
    case 'automatic':
      return draft.outcome
    case 'choose':
      return chosen
    case 'suggestedDate': {
      const day = dayOf(check?.date ?? null) ?? draft.suggested
      return day === null ? null : draft.outcomeOn?.(day) ?? null
    }
    case 'byHand':
      return null
  }
}

/** @purity pure */
function depthOf(context: FixContext, uid: number): number {
  let depth = 0
  for (let at = context.byUid.get(uid)?.parentTaskUid ?? null; at !== null && depth < context.byUid.size; depth += 1) {
    at = context.byUid.get(at)?.parentTaskUid ?? null
  }
  return depth
}

// Spec: T-373, FM-1, RW-16, IMPS-663, IMPS-668, IMPS-669, FM-5
/** @purity pure */
function rowOf(context: FixContext, seed: Seed, draft: FixDraft, check: DelayFixCheck | null): Omit<FixProposalRow, 'applyOrder'> {
  const { finding } = seed
  const chosen = chosenOf(draft, check)
  const outcome = outcomeOf(draft, chosen, check)
  const refusal: DelayFixRefusal | null = isReadOnly(context, draft) ? 'readOnly' : null
  const isCheckable = refusal === null && outcome !== null
  return {
    key: rowKeyOf(finding, draft),
    fixRow: fixWayOf(finding.row)?.fixRow ?? '',
    findingRow: finding.row,
    taskUid: finding.uid,
    taskName: context.byUid.get(finding.uid)?.name ?? null,
    column: draft.column,
    before: draft.before,
    after: outcome?.after ?? null,
    fixKind: draft.fixKind,
    choices: draft.choices,
    chosen: chosen?.key ?? null,
    suggested: draft.suggested === null ? null : textOfDay(draft.suggested),
    checked: isCheckable && (check?.checked ?? isCheckedByDefault(draft)),
    isCheckable,
    causedBy: seed.causedBy,
    refusal,
    openField: draft.openField,
    relatedTaskUids: draft.related,
    layer: finding.layer,
    depth: depthOf(context, finding.uid),
    commands: outcome?.commands ?? [],
  }
}

/** @purity pure */
function draftsOf(context: FixContext, seed: Seed): readonly FixDraft[] {
  return fixWayOf(seed.finding.row)?.build(context, seed.finding) ?? []
}

/** @purity pure */
function settleColumn(rules: SettleRules, settled: Settled, seed: Seed, column: string | null): Settled {
  const context = settled.context
  const draft = draftsOf(context, seed).find((one) => one.column === column)
  if (draft === undefined || (seed.causedBy !== null && draft.fixKind !== 'automatic')) return settled
  const resolved = rowOf(context, seed, draft, rules.checks.get(rowKeyOf(seed.finding, draft)) ?? null)
  const row: FixProposalRow = { ...resolved, applyOrder: settled.rows.length }
  if (!rules.applies(row)) return withRowShown(settled, row)
  return { context: row.commands.reduce(contextAfter, context), rows: [...settled.rows, row], applied: [...settled.applied, row] }
}

// Why: a finding with two columns (FA-11, FA-12) is built again after its first column is applied, so the second
// command carries the first column's new value.
/** @purity pure */
function settleSeed(rules: SettleRules, settled: Settled, seed: Seed): Settled {
  const columns = draftsOf(settled.context, seed).map((draft) => draft.column)
  if (columns.length === 0) return settleCovered(rules, settled, seed)
  return columns.reduce((held, column) => settleColumn(rules, held, seed, column), settled)
}

// Spec: FR-155, DX-3, T-373, IMPS-673, IMPS-674, IMPS-675, IMPS-676
// Why: one row for each finding of the report: a machine finding an earlier applied row already mended (VC-12 after
// FA-10 on the same parent) keeps its row, under that row, checked with it and with no command of its own.
/** @purity pure */
function settleCovered(rules: SettleRules, settled: Settled, seed: Seed): Settled {
  const cause = causeOf(seed.finding, settled.applied)
  if (seed.causedBy !== null || settled.applied.length === 0 || cause === null) return settled
  const original = rules.original
  const draft = draftsOf(original, seed)[0]
  if (draft === undefined || draft.fixKind !== 'automatic') return settled
  const row = { ...rowOf(original, seed, draft, null), causedBy: cause, checked: true, isCheckable: false, commands: [] }
  return withRowShown(settled, { ...row, applyOrder: settled.rows.length })
}

/** @purity pure */
function withRowShown(settled: Settled, row: FixProposalRow): Settled {
  return { ...settled, rows: [...settled.rows, row] }
}

// Spec: IMPS-671
// Why: table T-312 gives no layer, so those findings go last rather than first.
/** @purity pure */
function inApplyOrder(seeds: readonly Seed[], context: FixContext): readonly Seed[] {
  const layerOf = (seed: Seed): number => seed.finding.layer ?? Number.POSITIVE_INFINITY
  return seeds
    .map((seed) => ({ seed, depth: depthOf(context, seed.finding.uid) }))
    .sort((a, b) => layerOf(a.seed) - layerOf(b.seed) || b.depth - a.depth)
    .map((one) => one.seed)
}

/** @purity pure */
function touchedUidsOf(row: FixProposalRow): ReadonlySet<number> {
  return new Set(row.commands.flatMap((command) => command.type === 'deleteDependency' || command.type === 'deleteDependencyAt'
    ? [command.predecessorUid, command.successorUid] : writtenUidsOf(command)))
}

// Spec: IMPS-645, IMPS-674
// Why: the last applied row that wrote the finding's Task or one it names; else the last applied row.
/** @purity pure */
function causeOf(finding: DelayFinding, applied: readonly FixProposalRow[]): string | null {
  const named = new Set([finding.uid, ...numbersIn(finding, 'childUids'), ...numbersIn(finding, 'predecessorUids'),
    ...[otherEndOf(finding)].filter((one): one is number => one !== null)])
  const cause = [...applied].reverse().find((row) => [...touchedUidsOf(row)].some((uid) => named.has(uid)))
  return (cause ?? applied.at(-1))?.key ?? null
}

// Spec: IMPS-645, IMPS-672
/** @purity pure */
function chainSeedsOf(rules: SettleRules, settled: Settled, seen: ReadonlySet<string>): readonly Seed[] {
  if (settled.applied.length === 0) return []
  const diagnosed = rules.settings === undefined
    ? { scheduleData: settled.context.schedule } : { scheduleData: settled.context.schedule, documentSettings: rules.settings }
  const found = diagnoseDelay(diagnosed, rules.calendar).findings
    .filter((finding) => CHAINING_FINDING_ROWS.has(finding.row) && !seen.has(findingKeyOf(finding)))
  const seeds = found.map((finding) => ({ finding, causedBy: causeOf(finding, settled.applied) }))
  return inApplyOrder(seeds, settled.context)
}

/** @purity pure */
function passLimitOf(schedule: ScheduleData): number {
  return (schedule.tasks ?? NO_ROWS).reduce((sum, task) => sum + 1 + linksOf(task).length, 0)
}

// Spec: IMPS-644, IMPS-672
/** @purity pure */
function settledRows(rules: SettleRules, seeds: readonly Seed[]): readonly FixProposalRow[] {
  const seen = new Set(seeds.map((seed) => findingKeyOf(seed.finding)))
  let settled: Settled = { context: rules.original, rows: [], applied: [] }
  let pass = inApplyOrder(seeds, rules.original)
  const passLimit = passLimitOf(rules.original.schedule)
  for (let count = 0; pass.length > 0 && count <= passLimit; count += 1) {
    settled = pass.reduce<Settled>((held, seed) => settleSeed(rules, held, seed), { ...settled, applied: [] })
    pass = chainSeedsOf(rules, settled, seen)
    for (const seed of pass) seen.add(findingKeyOf(seed.finding))
  }
  return settled.rows
}

/** @purity pure */
function isIssued(row: FixProposalRow): boolean {
  return row.checked && row.isCheckable
}

// Why: an 'automatic' row the person unchecked; its chain is found by applying it anyway, then shown unpressable.
/** @purity pure */
function isWithheld(row: FixProposalRow): boolean {
  return row.fixKind === 'automatic' && row.isCheckable && !row.checked
}

// Spec: RW-16
/** @purity pure */
function withheldChainsOf(settled: readonly FixProposalRow[], discovered: readonly FixProposalRow[]): readonly FixProposalRow[] {
  const keys = new Set(settled.map((row) => row.key))
  return discovered
    .filter((row) => row.causedBy !== null && !keys.has(row.key))
    .map((row, at) => ({ ...row, checked: false, isCheckable: false, commands: [], applyOrder: settled.length + at }))
}

// Spec: FR-155, T-373, DX-11, RW-16, IMPS-644, IMPS-677, IMPS-2065
/** @purity pure */
export function proposeDelayFixes(
  document: FixedDocument,
  report: DelayDiagnosticsReport,
  checks: readonly DelayFixCheck[],
): readonly FixProposalRow[] {
  if (report.outcome !== 'diagnosed') return []
  const schedule = document.scheduleData
  const calendar = workingCalendarOf(schedule)
  const rules = {
    original: contextOf(schedule, calendar),
    settings: document.documentSettings,
    calendar,
    checks: new Map(checks.map((one) => [one.key, one])),
  }
  const seeds = report.findings.map((finding) => ({ finding, causedBy: null }))
  const settled = settledRows({ ...rules, applies: isIssued }, seeds)
  if (!settled.some(isWithheld)) return settled
  const discovered = settledRows({ ...rules, applies: (row) => isIssued(row) || isWithheld(row) }, seeds)
  return [...settled, ...withheldChainsOf(settled, discovered)]
}

// Spec: FR-155, UN-21, IMPS-658
/** @purity pure */
export function delayFixCommands(rows: readonly FixProposalRow[]): readonly DelayFixCommand[] {
  return rows.filter(isIssued).sort((a, b) => a.applyOrder - b.applyOrder).flatMap((row) => row.commands)
}

// Why: one way to fix and nothing in the way: the rows adopt-all ticks and the Agent API issues by default.
/** @purity pure */
export function isRecommendedDelayFix(row: FixProposalRow): boolean {
  return (row.fixKind === 'automatic' || (row.fixKind === 'choose' && row.choices.length === 1)) && row.isCheckable
}

// Spec: DX-12, FM-2, FM-10, IMPS-652
/** @purity pure */
export function delayFixLogRowsOf(rows: readonly FixProposalRow[], fixedAt: string, fixedBy: FixLogWriter): readonly FixLogRow[] {
  return issuedLogRowsOf(rows, fixedAt).map((row) => ({ ...row, fixedBy }))
}

/** @purity pure */
function issuedLogRowsOf(rows: readonly FixProposalRow[], fixedAt: string): readonly Omit<FixLogRow, 'fixedBy'>[] {
  return rows.filter(isIssued).sort((a, b) => a.applyOrder - b.applyOrder).map((row, order) => ({
    fixedAt,
    order,
    fixRow: row.fixRow,
    findingRow: row.findingRow,
    taskUid: row.taskUid,
    taskName: row.taskName,
    column: row.column,
    before: row.before,
    after: row.after ?? EMPTY,
    isCascade: row.causedBy !== null,
  }))
}
