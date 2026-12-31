// File: Schedule: the Delay Diagnosis fix proposals (table T-373), the bundle they issue and the log of what was fixed.
// @unit      UF-201  (docs/spec/05-07-design.md, table T-075)
// @component Schedule, layer documentModel (table T-062)
// @purity    pure

import { dayFromSerial, dayOf, daySerialOf, isDateWithoutTime, shownDayOf, textOfDay, textOfInstant, type CalendarDay } from './calendar-day'
import { diagnoseDelay, groupBy, type DelayDiagnosisReport, type DelayFinding, type FindingReason } from './delay-diagnosis'
import type { DocumentSettings } from '../document-settings/document-settings'
import { taskMapOf, withPredecessorLinks, withoutDependencyAt } from './schedule'
import type { Project, ScheduleData, Task } from './schedule-entities'
import {
  instantOnSideReader,
  projectOf,
  sideOfTaskColumn,
  workingCalendarOf,
  type DateTimeSide,
  type WorkingCalendar,
} from './working-calendar'
import {
  EMPTY,
  NO_ROWS,
  NO_UIDS,
  fixBuilderOf,
  linksOf,
  numberIn,
  numbersIn,
  type DelayFixChoice,
  type DelayFixCommand,
  type DelayFixKind,
  type ManualEditTarget,
  type DelayFixPlacement,
  type DelayFixPropertyField,
  type DelayFixValue,
  type FixContext,
  type FixDraft,
  type FixOutcome,
} from './delay-fix-methods'

export const DELAY_FIX_KINDS: readonly DelayFixKind[] = ['automatic', 'choose', 'suggestedDate', 'byHand']

export type DelayFixRefusal = 'readOnly'

export interface DelayFixSubject {
  readonly findingReason: FindingReason
  readonly taskUid: number
  readonly taskName: string | null
  readonly propertyField: DelayFixPropertyField | null
  readonly before: DelayFixValue
}

// Spec: AV-34, AV-35
export interface FixProposalRow extends DelayFixSubject {
  readonly key: string
  readonly after: DelayFixValue | null
  readonly fixType: DelayFixKind
  readonly choices: readonly DelayFixChoice[]
  readonly chosenChoiceKey: string | null
  readonly suggestedDay: string | null
  readonly isChecked: boolean
  readonly isCheckable: boolean
  readonly causedBy: string | null
  readonly refusalReason: DelayFixRefusal | null
  readonly manualEditTarget: ManualEditTarget | null
  readonly relatedTaskUids: readonly number[]
  readonly fixStageIndex: number | null
  readonly parentTaskDepth: number
  readonly applyIndex: number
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
  readonly fixedDateTime: string
  readonly fixedBy: FixLogWriter
  readonly applyIndex: number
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
  const { actualStop: _actualStop, actualFinish: _actualFinish, plannedResume: _plannedResume, isSuspended: _isSuspended, ...cleared } = task
  switch (place.progressStatus) {
    case 'notStarted': {
      const { actualStart: _actualStart, ...unstarted } = cleared
      return unstarted
    }
    case 'inProgress':
      return { ...cleared, actualStart: place.actualStart, actualStop: place.actualStop }
    case 'suspendedWithResumeDate':
      return { ...cleared, actualStart: place.actualStart, actualStop: place.actualStop, isSuspended: true, plannedResume: place.plannedResume }
    case 'suspendedWithoutResumeDate':
      return { ...cleared, actualStart: place.actualStart, actualStop: place.actualStop, isSuspended: true }
    case 'finished':
      return { ...cleared, actualStart: place.actualStart, actualFinish: place.actualFinish }
  }
}

/** @purity pure */
function withTaskEdited(schedule: ScheduleData, uid: number, edit: (task: Task) => Task): ScheduleData {
  return { ...schedule, tasks: (schedule.tasks ?? NO_ROWS).map((task) => (task.uid === uid ? edit(task) : task)) }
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
const CHAINING_FINDING_REASONS: ReadonlySet<FindingReason> = new Set<FindingReason>([
  'selfDependency', 'duplicateDependency', 'childrenFinishedParentUnfinished', 'parentPlanDatesDifferFromChildren',
  'parentActualDatesDifferFromChildren', 'milestoneAchievedWithoutActualFinish',
])

/** @purity pure */
function otherEndOf(finding: DelayFinding): number | null {
  return numberIn(finding, 'predecessorUid') ?? numberIn(finding, 'successorUid')
}

/** @purity pure */
function findingKeyOf(finding: DelayFinding): string {
  return `${finding.findingReason}:${finding.taskUid}:${otherEndOf(finding) ?? '-'}`
}

// Spec: RW-16
/** @purity pure */
function rowKeyOf(finding: DelayFinding, draft: FixDraft): string {
  return `${finding.findingReason}:${finding.taskUid}:${draft.column ?? '-'}:${draft.other ?? '-'}`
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

// Spec: FM-8, IMPS-664, IMPS-680, IMPS-766
// Why: a fix sets the last day covered, the date field shows and takes the day shown; the two are apart by the days the written text stands after the day set.
/** @purity pure */
function shownDaysAfterSetDay(draft: FixDraft, day: CalendarDay): number {
  const after = draft.outcomeOn?.(day)?.after
  const shown = after?.type === 'dateTime' ? shownDayOf(after.dateTime) : null
  return shown === null ? 0 : daySerialOf(shown) - daySerialOf(day)
}

/** @purity pure */
function shiftedDay(day: CalendarDay, dayCount: number): CalendarDay {
  return dayFromSerial(daySerialOf(day) + dayCount)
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
      const typed = dayOf(check?.date ?? null)
      const day = typed === null ? draft.suggested : shiftedDay(typed, -shownDaysAfterSetDay(draft, typed))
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
function rowOf(context: FixContext, seed: Seed, draft: FixDraft, check: DelayFixCheck | null): Omit<FixProposalRow, 'applyIndex'> {
  const { finding } = seed
  const chosen = chosenOf(draft, check)
  const outcome = outcomeOf(draft, chosen, check)
  const refusal: DelayFixRefusal | null = isReadOnly(context, draft) ? 'readOnly' : null
  const isCheckable = refusal === null && outcome !== null
  return {
    key: rowKeyOf(finding, draft),
    findingReason: finding.findingReason,
    taskUid: finding.taskUid,
    taskName: context.byUid.get(finding.taskUid)?.name ?? null,
    propertyField: draft.column,
    before: draft.before,
    after: outcome?.after ?? null,
    fixType: draft.fixKind,
    choices: draft.choices,
    chosenChoiceKey: chosen?.key ?? null,
    suggestedDay: draft.suggested === null ? null : textOfDay(shiftedDay(draft.suggested, shownDaysAfterSetDay(draft, draft.suggested))),
    isChecked: isCheckable && (check?.checked ?? isCheckedByDefault(draft)),
    isCheckable,
    causedBy: seed.causedBy,
    refusalReason: refusal,
    manualEditTarget: draft.manualEditTarget,
    relatedTaskUids: draft.related,
    fixStageIndex: finding.fixStageIndex,
    parentTaskDepth: depthOf(context, finding.taskUid),
    commands: outcome?.commands ?? [],
  }
}

/** @purity pure */
function draftsOf(context: FixContext, seed: Seed): readonly FixDraft[] {
  return fixBuilderOf(seed.finding.findingReason)(context, seed.finding)
}

/** @purity pure */
function settleColumn(rules: SettleRules, settled: Settled, seed: Seed, column: string | null): Settled {
  const context = settled.context
  const draft = draftsOf(context, seed).find((one) => one.column === column)
  if (draft === undefined || (seed.causedBy !== null && draft.fixKind !== 'automatic')) return settled
  const resolved = rowOf(context, seed, draft, rules.checks.get(rowKeyOf(seed.finding, draft)) ?? null)
  const row: FixProposalRow = { ...resolved, applyIndex: settled.rows.length }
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
  const row = { ...rowOf(original, seed, draft, null), causedBy: cause, isChecked: true, isCheckable: false, commands: [] }
  return withRowShown(settled, { ...row, applyIndex: settled.rows.length })
}

/** @purity pure */
function withRowShown(settled: Settled, row: FixProposalRow): Settled {
  return { ...settled, rows: [...settled.rows, row] }
}

// Spec: IMPS-671
// Why: table T-312 gives no layer, so those findings go last rather than first.
/** @purity pure */
function inApplyOrder(seeds: readonly Seed[], context: FixContext): readonly Seed[] {
  const layerOf = (seed: Seed): number => seed.finding.fixStageIndex ?? Number.POSITIVE_INFINITY
  return seeds
    .map((seed) => ({ seed, depth: depthOf(context, seed.finding.taskUid) }))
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
  const named = new Set([finding.taskUid, ...numbersIn(finding, 'childTaskUids'), ...numbersIn(finding, 'predecessorUids'),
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
    .filter((finding) => CHAINING_FINDING_REASONS.has(finding.findingReason) && !seen.has(findingKeyOf(finding)))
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
  return row.isChecked && row.isCheckable
}

// Why: an 'automatic' row the person unchecked; its chain is found by applying it anyway, then shown unpressable.
/** @purity pure */
function isWithheld(row: FixProposalRow): boolean {
  return row.fixType === 'automatic' && row.isCheckable && !row.isChecked
}

// Spec: RW-16
/** @purity pure */
function withheldChainsOf(settled: readonly FixProposalRow[], discovered: readonly FixProposalRow[]): readonly FixProposalRow[] {
  const keys = new Set(settled.map((row) => row.key))
  return discovered
    .filter((row) => row.causedBy !== null && !keys.has(row.key))
    .map((row, at) => ({ ...row, isChecked: false, isCheckable: false, commands: [], applyIndex: settled.length + at }))
}

// Spec: FR-155, T-373, DX-11, RW-16, IMPS-644, IMPS-677, IMPS-2065
/** @purity pure */
export function proposeDelayFixes(
  document: FixedDocument,
  report: DelayDiagnosisReport,
  checks: readonly DelayFixCheck[],
): readonly FixProposalRow[] {
  if (!report.isDiagnosed) return []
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
  if (!settled.some(isWithheld)) return inCommandForm(schedule, settled)
  const discovered = settledRows({ ...rules, applies: (row) => isIssued(row) || isWithheld(row) }, seeds)
  return inCommandForm(schedule, [...settled, ...withheldChainsOf(settled, discovered)])
}

const SECONDS_WRITTEN = /T\d{2}:\d{2}:\d{2}$/
const DATE_COLUMNS: ReadonlySet<string> = new Set(['start', 'finish', 'actualStart', 'actualFinish', 'actualStop', 'plannedResume'])
const textOfInstantOrNull = (instant: number | null): string | null => (instant === null ? null : textOfInstant(instant))

// Spec: IV-14, CM-13, CM-104, IMPS-767
// Why: a fix copies the document's own texts, and a command takes only the seconds-written form; a text in another
// form leaves as the instant the app reads from it on its side, and a held value goes back as it was.
/** @purity pure */
function inCommandForm(schedule: ScheduleData, rows: readonly FixProposalRow[]): readonly FixProposalRow[] {
  const read = instantOnSideReader(schedule)
  const byUid = taskMapOf(schedule.tasks ?? [])
  const formOf = (text: string, side: DateTimeSide, held?: unknown): string =>
    text === held || (!isDateWithoutTime(text) && SECONDS_WRITTEN.test(text)) ? text : (textOfInstantOrNull(read(text, side)) ?? text)
  const valueFormOf = (task: Partial<Task>, key: string, value: unknown): unknown =>
    typeof value === 'string' && DATE_COLUMNS.has(key) ? formOf(value, sideOfTaskColumn(task, key), (task as Record<string, unknown>)[key]) : value
  const taskFormOf = <T extends object>(uid: number, values: T): T =>
    Object.fromEntries(Object.entries(values).map(([key, value]) => [key, valueFormOf(byUid.get(uid) ?? {}, key, value)])) as T
  const commandOf = (command: DelayFixCommand): DelayFixCommand =>
    command.type === 'editProject'
      ? { ...command, set: { statusDate: formOf(command.set.statusDate, 'finish') } }
      : command.type === 'editTask'
        ? { ...command, set: taskFormOf(command.taskUid, command.set) }
        : command.type === 'setTaskProgressStatus' ? taskFormOf(command.taskUid, command) : command
  return rows.map((row) => ({
    ...row,
    commands: row.commands.map(commandOf),
    choices: row.choices.map((choice) => ({ ...choice, commands: choice.commands.map(commandOf) })),
  }))
}

// Spec: FR-155, UN-21, IMPS-658
/** @purity pure */
export function delayFixCommands(rows: readonly FixProposalRow[]): readonly DelayFixCommand[] {
  return rows.filter(isIssued).sort((a, b) => a.applyIndex - b.applyIndex).flatMap((row) => row.commands)
}

// Why: one way to fix and nothing in the way: the rows adopt-all ticks and the Agent API issues by default.
/** @purity pure */
export function isRecommendedDelayFix(row: FixProposalRow): boolean {
  return (row.fixType === 'automatic' || (row.fixType === 'choose' && row.choices.length === 1)) && row.isCheckable
}

// Spec: DX-12, FM-2, FM-10, IMPS-652
/** @purity pure */
export function delayFixLogRowsOf(rows: readonly FixProposalRow[], fixedAt: string, fixedBy: FixLogWriter): readonly FixLogRow[] {
  return issuedLogRowsOf(rows, fixedAt).map((row) => ({ ...row, fixedBy }))
}

/** @purity pure */
function issuedLogRowsOf(rows: readonly FixProposalRow[], fixedAt: string): readonly Omit<FixLogRow, 'fixedBy'>[] {
  return rows.filter(isIssued).sort((a, b) => a.applyIndex - b.applyIndex).map((row, order) => ({
    fixedDateTime: fixedAt,
    applyIndex: order,
    findingReason: row.findingReason,
    taskUid: row.taskUid,
    taskName: row.taskName,
    propertyField: row.propertyField,
    before: row.before,
    after: row.after ?? EMPTY,
    isCascade: row.causedBy !== null,
  }))
}
