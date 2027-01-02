// File: ValidateImportedDocument: Judges whether an untrusted document may replace the current one, all or nothing.
// @unit      UF-22   (docs/spec/05-07-design.md, table T-075)
// @component ValidateImportedDocument, layer UseCase (table T-062)
// @purity    pure
// @publishes table T-064 row PI-13

import type { Document } from '../../entity/document-model/document/document'
import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import {
  DATE_COLUMNS,
  compareDays,
  dayOf,
  instantOf,
  isPlanReversed,
  reversedActualMinutesOf,
  scheduleViolations,
  wbsNestingOf,
  workingCalendarOf,
  type CalendarDay,
  type Project,
  type ScheduleData,
  type Task,
  type WorkingCalendar,
} from '../../entity/document-model/schedule/schedule'

export interface ImportCandidate {
  readonly document: Document
  // Why: an MSPDI file with no task brings no task group; the open itself makes one, so IV-20 waits for it.
  readonly fileFormat: 'grsJson' | 'mspdi'
  // Trap: bytes; a length in megabytes (S-113's unit) would let any file through.
  readonly byteLength: number
  readonly emptyRowTaskUids: readonly number[]
}

export interface ValidationRefusal {
  readonly rule: string
  readonly at: string
  readonly what: string
  readonly notification: 'NT-1' | 'NT-6'
  readonly loopTaskNames?: readonly (string | null)[]
  readonly taskGroupId?: string
}

export type ImportVerdict =
  | { readonly ok: true }
  | { readonly ok: false; readonly refusals: readonly ValidationRefusal[] }

const BYTES_PER_MEGABYTE = 1024 * 1024

// Why: a ring is refused under the table T-220 row it breaks, so NT-1 tells the IV-4 words, not RS-15.
const PARENT_RING_ROW = 'IV-4'

// Why: a day outside S-119..S-120 breaks IV-14, so the refusal carries that row, not the setting (CR-718).
const UNUSABLE_DATE_ROW = 'IV-14'

const FINISH_BEFORE_START_ROW = 'IV-10'

const REVERSED_ACTUAL_ROW = 'IV-21'

// Why: no T-220 row owns these refusals, so each carries its own T-233 row, never RS-15 (CR-719).
const OVER_MAX_BYTES_ROW = 'RS-78'

const OVER_MAX_ITEMS_ROW = 'RS-79'

const OVER_MAX_DEPTH_ROW = 'RS-80'

const UNDATED_TASK_ROW = 'RS-81'

/** @purity pure */
function refusal(rule: string, at: string, what: string, notification: 'NT-1' | 'NT-6'): ValidationRefusal {
  return { rule, at, what, notification }
}

interface AcceptedDays {
  readonly min: CalendarDay
  readonly max: CalendarDay
}

const NO_REFUSALS: readonly ValidationRefusal[] = []

// Spec: IMPS-932, IMPS-934
const NO_TASKS: readonly Task[] = []

const NO_PROJECT: Project = {}

/** @purity pure */
function sweepDateColumns<TRow extends object>(
  row: TRow,
  columns: readonly (keyof TRow & string)[],
  at: string,
  accepted: AcceptedDays,
): readonly ValidationRefusal[] {
  let found: ValidationRefusal[] | null = null
  for (const column of columns) {
    const value: unknown = row[column]
    if (typeof value !== 'string') continue
    const day = dayOf(value)
    if (day === null || instantOf(value) === null) {
      found ??= []
      found.push(refusal(UNUSABLE_DATE_ROW, `${at}/${column}`,
                         `${JSON.stringify(value)} names no instant`, 'NT-1'))
      continue
    }
    if (compareDays(day, accepted.min) < 0) {
      found ??= []
      found.push(refusal(UNUSABLE_DATE_ROW, `${at}/${column}`, `${value} is before importMinDate`, 'NT-1'))
    } else if (compareDays(day, accepted.max) > 0) {
      found ??= []
      found.push(refusal(UNUSABLE_DATE_ROW, `${at}/${column}`, `${value} is after importMaxDate`, 'NT-1'))
    }
  }
  return found ?? NO_REFUSALS
}

/** @purity pure */
function deepestOf(depthByUid: ReadonlyMap<number, number>):
  { readonly uid: number; readonly depth: number } | null {
  let deepest: { uid: number; depth: number } | null = null
  for (const [uid, depth] of depthByUid) {
    if (deepest === null || depth > deepest.depth) deepest = { uid, depth }
  }
  return deepest
}

// Spec: IV-4, RS-80, T-211, IMPS-938, IMPS-939
/** @purity pure */
function wbsRefusalsOf(tasks: readonly Task[], maxDepth: number): readonly ValidationRefusal[] {
  const found: ValidationRefusal[] = []
  const wbs = wbsNestingOf(tasks)
  for (const ring of wbs.rings) {
    const onRing = new Set<unknown>(ring)
    const told = refusal(PARENT_RING_ROW, '/scheduleData/tasks', `parentTaskUid closes a ring over Task uids ${ring.join(', ')}`, 'NT-1')
    found.push({ ...told, loopTaskNames: tasks.filter(/** @purity pure */ (task) => onRing.has(task.uid)).map(/** @purity pure */ (task) => task.name ?? null) })
  }
  const deepest = deepestOf(wbs.depthByKey)
  if (deepest !== null && deepest.depth > maxDepth) {
    found.push(
      refusal(
        OVER_MAX_DEPTH_ROW,
        '/scheduleData/tasks',
        `Task uid ${deepest.uid} sits at WBS depth ${deepest.depth}, `
        + `over importMaxDepth (${maxDepth})`,
        'NT-6',
      ),
    )
  }
  return found
}

// Spec: FR-012, IV-10, IV-14, IV-21, RS-81, IMPS-477, IMPS-478, IMPS-479, IMPS-481, IMPS-483
/** @purity pure */
function taskRefusalsOf(
  task: Task,
  foundAt: string,
  accepted: AcceptedDays | null,
  emptyRowUids: ReadonlySet<number>,
  within: WorkingCalendar,
): readonly ValidationRefusal[] {
  const found: ValidationRefusal[] = []
  if (accepted !== null) {
    found.push(...sweepDateColumns(task, DATE_COLUMNS.Task, foundAt, accepted))
  }

  // Why: start and finish are required in beta, but an untrusted read may still lack them.
  if (!emptyRowUids.has(task.uid) && (typeof task.start !== 'string' || typeof task.finish !== 'string')) {
    found.push(
      refusal(UNDATED_TASK_ROW, foundAt, `Task uid ${task.uid} has no start or no finish`, 'NT-1'),
    )
  }

  if (isPlanReversed(within, task)) {
    found.push(
      refusal(FINISH_BEFORE_START_ROW, foundAt, `Task uid ${task.uid} finishes before it starts`, 'NT-1'),
    )
  }

  const reversed = reversedActualMinutesOf(within, task)
  if (reversed !== null && reversed < 0) {
    found.push(
      refusal(
        REVERSED_ACTUAL_ROW,
        foundAt,
        `Task uid ${task.uid} has an actual of ${reversed} worked minutes, `
        + 'ending before it starts',
        'NT-1',
      ),
    )
  }
  return found
}

// Spec: FR-023, FR-012, NFR-009, T-211, T-214, IMPS-933, IMPS-938, IMPS-939, IMPS-477, IMPS-478, IMPS-479, IMPS-480, IMPS-481, IMPS-483, IMPS-484
/** @purity pure */
export function validateImportedDocument(
  candidate: ImportCandidate,
): ImportVerdict {
  const bounds = SETTINGS_CONSTANTS
  // Trap: keep these two returns ahead of every walk below, which relies on the count being bounded.
  if (candidate.byteLength > bounds.importMaxBytes * BYTES_PER_MEGABYTE) {
    return {
      ok: false,
      refusals: [
        refusal(
          OVER_MAX_BYTES_ROW,
          '',
          `${candidate.byteLength} bytes is over importMaxBytes (${bounds.importMaxBytes} MB)`,
          'NT-6',
        ),
      ],
    }
  }

  const schedule = candidate.document.scheduleData
  const tasks = schedule.tasks ?? NO_TASKS
  if (tasks.length > bounds.importMaxItems) {
    return {
      ok: false,
      refusals: [
        refusal(
          OVER_MAX_ITEMS_ROW,
          '/scheduleData/tasks',
          `${tasks.length} Tasks is over importMaxItems (${bounds.importMaxItems})`,
          'NT-6',
        ),
      ],
    }
  }

  const found: ValidationRefusal[] = [...wbsRefusalsOf(tasks, bounds.importMaxDepth)]

  const min = dayOf(bounds.importMinDate)
  const max = dayOf(bounds.importMaxDate)
  if (min === null) {
    // Why: refused rather than skipped: a range that cannot be read proves nothing about the input.
    found.push(refusal(UNUSABLE_DATE_ROW, '', `importMinDate names no day: ${bounds.importMinDate}`, 'NT-1'))
  }
  if (max === null) {
    found.push(refusal(UNUSABLE_DATE_ROW, '', `importMaxDate names no day: ${bounds.importMaxDate}`, 'NT-1'))
  }
  const accepted: AcceptedDays | null = min !== null && max !== null ? { min, max } : null

  const emptyRowUids = new Set(candidate.emptyRowTaskUids)
  const within = workingCalendarOf(schedule)

  if (accepted !== null) {
    found.push(
      ...sweepDateColumns(schedule.project ?? NO_PROJECT, DATE_COLUMNS.Project, '/scheduleData/project', accepted),
    )
  }

  for (const [index, task] of tasks.entries()) {
    found.push(...taskRefusalsOf(task, `/scheduleData/tasks/${index}`, accepted, emptyRowUids, within))
  }

  if (accepted !== null) found.push(...listDateRefusals(schedule, accepted))

  return verdictOf([...found, ...judgedRowRefusals(candidate.document, candidate.fileFormat)])
}

// Spec: IV-14, T-214
// Why: the exception days, the free points of the comment boxes, the highlight box days and the baseline dates.
/** @purity pure */
function listDateRefusals(schedule: ScheduleData, accepted: AcceptedDays): readonly ValidationRefusal[] {
  const found: ValidationRefusal[] = []
  for (const [calendarIndex, calendar] of (schedule.calendars ?? []).entries()) {
    for (const [exceptionIndex, exception] of (calendar.exceptions ?? []).entries()) {
      const at = `/scheduleData/calendars/${calendarIndex}/exceptions/${exceptionIndex}`
      found.push(...sweepDateColumns(exception, DATE_COLUMNS.Exception, at, accepted))
    }
  }
  for (const [index, box] of (schedule.commentBoxes ?? []).entries()) {
    const at = `/scheduleData/commentBoxes/${index}/leaderTarget`
    // Why: the leader target is a union; only the freePoint branch holds a date, so it is read as a plain row.
    const target: Readonly<Record<string, unknown>> = box.leaderTarget
    found.push(...sweepDateColumns(target, DATE_COLUMNS.LeaderTarget, at, accepted))
  }
  for (const [index, box] of (schedule.highlightBoxes ?? []).entries()) {
    found.push(...sweepDateColumns(box, DATE_COLUMNS.HighlightBox, `/scheduleData/highlightBoxes/${index}`, accepted))
  }
  for (const [index, baseline] of (schedule.baselineTasks ?? []).entries()) {
    found.push(...sweepDateColumns(baseline, DATE_COLUMNS.BaselineTask, `/scheduleData/baselineTasks/${index}`, accepted))
  }
  return found
}

/** @purity pure */
function verdictOf(refusals: readonly ValidationRefusal[]): ImportVerdict {
  return refusals.length === 0 ? { ok: true } : { ok: false, refusals }
}

// Why: these rows are judged above with their own words (the ring, the reversed plan and actual, the unusable
// day that FR-341 drops row by row); judged twice, one breach would be told twice.
const ROWS_JUDGED_ABOVE: ReadonlySet<string> = new Set([PARENT_RING_ROW, FINISH_BEFORE_START_ROW, UNUSABLE_DATE_ROW, REVERSED_ACTUAL_ROW])

// Spec: FR-023, T-220, OP-5, NT-1, IMPS-2001
// Why: every other row is judged where table T-220 holds it, so the read refuses exactly what the invariant names.
/** @purity pure */
function judgedRowRefusals(document: Document, fileFormat: ImportCandidate['fileFormat']): readonly ValidationRefusal[] {
  const isTaskFreeMspdi = fileFormat === 'mspdi' && (document.scheduleData.tasks ?? NO_TASKS).length === 0
  return scheduleViolations(document.scheduleData, document.documentSettings ?? {})
    .filter((one) => !ROWS_JUDGED_ABOVE.has(one.row) && !(isTaskFreeMspdi && one.row === 'IV-20'))
    .map(({ row, at, what, taskGroupId }) => ({ ...refusal(row, at, what, 'NT-1'), ...(taskGroupId === undefined ? {} : { taskGroupId }) }))
}

const NO_WORKING_WEEKDAY_INVARIANT = 'IV-17'

// Spec: FR-088, IV-17
// Why: an opened or start-up document is refused before it becomes current when its calendar has no working weekday.
/** @purity pure */
export function hasNoWorkingWeekday(document: Document): boolean {
  return scheduleViolations(document.scheduleData, document.documentSettings ?? {}).some(
    (one) => one.row === NO_WORKING_WEEKDAY_INVARIANT,
  )
}
