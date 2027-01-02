// File: EditDocument: the Shift Whole Schedule: every date but the calendar moved by working days to a new start date.
// @unit      UF-207  (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import {
  DATE_COLUMNS,
  DaySpanTooWide,
  NoWorkingDayReached,
  compareDays,
  dayFromSerial,
  dayOf,
  earliestPlanStartDayOf,
  shownDayOf,
  finishSideDayOf,
  isWorkingDay,
  instantOf,
  instantOnSideReader,
  daySerialOf,
  sideOfTaskColumn,
  startSideOf,
  textOfDay,
  workingCalendarOf,
  workingDayShiftOf,
  workingSpansReader,
  type BaselineTask,
  type CalendarDay,
  type CommentBox,
  type DateTimeSide,
  type DefaultFinishHolder,
  type ReadInstantOnSide,
  type Task,
  type WorkingCalendar,
  type WorkingDayShift,
} from '../../entity/document-model/schedule/schedule'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import type { Document } from '../../entity/document-model/document/document'
import type { EditResult, Refusal } from './edit-document'
import { acceptedEdit, isCommandDay, listsOf, refusedEdit, reject, withScheduleData } from './edit-document'
import { isAcceptedDay, isInsideWorkingTime, projectSideOf } from './edit-project'

// <generated -- do not edit by hand>
// From docs/spec/_source/document-commands.json (table T-108, WholeScheduleShiftCommand).
// Spec: T-108
export type WholeScheduleShiftCommand =
  | { readonly type: 'shiftScheduleToStartDay'; readonly newStartDay: string }
// </generated>

const COMMAND_ROW = 'CM-99'

const TASK_COLUMNS = DATE_COLUMNS.Task as readonly (keyof Task & string)[]
const BASELINE_COLUMNS = ['start', 'finish'] as const
const HIGHLIGHT_COLUMNS = DATE_COLUMNS.HighlightBox
const LEADER_COLUMNS = DATE_COLUMNS.LeaderTarget as readonly string[]
const PLAN_POINT_COLUMNS: ReadonlySet<string> = new Set(['start', 'finish', 'deadline'])
const PROJECT_COLUMNS = ['startDate', 'statusDate'] as const
const SCROLL_COLUMNS = ['leftEdgeDay'] as const
const FIT_COLUMNS = ['firstDay', 'lastDay'] as const

const DATE_PART = /^(\s*)\d{4}-\d{2}-\d{2}/
const DATE_PART_LENGTH = 10

const NO_DEFAULT_FINISH: DefaultFinishHolder = {}

interface MovedText {
  readonly text: string
  readonly isPulled: boolean
  readonly isAccepted: boolean
}

// Spec: WH-6
/** @purity pure */
function isSameInstant(onSide: ReadInstantOnSide, start: string | null | undefined, finish: string | null | undefined): boolean {
  const at = onSide(start, 'start')
  return at !== null && at === onSide(finish, 'finish')
}

// Spec: WH-6, IMPS-2364
// Why: only a plan of one instant on the origin day moves by the day it is shown as, so the first milestone stands on the day typed and the others keep to the finishes beside them.
/** @purity pure */
function planPointSideOf(within: WorkingCalendar, origin: CalendarDay, text: unknown): DateTimeSide {
  const shown = typeof text === 'string' ? shownDayOf(text) : null
  return shown !== null && compareDays(shown, origin) === 0 && isWorkingDay(within, shown) ? 'start' : 'finish'
}

/** @purity pure */
function sideReaderOf(within: WorkingCalendar, origin: CalendarDay, onSide: ReadInstantOnSide, row: Task | BaselineTask): (column: string) => DateTimeSide {
  const isPlanPoint = row.milestone === true || isSameInstant(onSide, row.start, row.finish)
  const isActualPoint = 'actualStart' in row && isSameInstant(onSide, row.actualStart, row.actualFinish ?? row.actualStop)
  return /** @purity pure */ (column) => {
    if (isPlanPoint && PLAN_POINT_COLUMNS.has(column)) return planPointSideOf(within, origin, (row as unknown as Readonly<Record<string, unknown>>)[column])
    return isActualPoint && column === 'actualStart' ? 'finish' : sideOfTaskColumn(row, column)
  }
}

// Spec: WH-6, FR-054
// Why: a finish at 00:00 is the end of the day before, so that day moves and the text names the day after it.
/** @purity pure */
function movedText(text: string | undefined, side: DateTimeSide, shift: WorkingDayShift, held: DefaultFinishHolder): MovedText | null {
  if (text === undefined || instantOf(text) === null) return null
  const written = dayOf(text)
  const read = side === 'finish' ? finishSideDayOf(text, held) : written
  if (written === null || read === null) return null
  const moved = shift.moveDay(read)
  const day = compareDays(read, written) === 0 ? moved.day : dayFromSerial(daySerialOf(moved.day) + 1)
  return { text: text.replace(DATE_PART, `$1${textOfDay(day).slice(0, DATE_PART_LENGTH)}`), isPulled: moved.isPulled, isAccepted: isAcceptedDay(day) }
}

// Why: what moving one date text left behind; the pass folds these instead of counting in a closure.
interface ShiftMark {
  readonly isPulled: boolean
  readonly outside: string | null
}

interface Shifted<TValue> {
  readonly value: TValue
  readonly marks: readonly ShiftMark[]
}

/** @purity pure */
function movedRow<TRow extends object>(
  row: TRow,
  columns: readonly (keyof TRow & string)[],
  sideOf: (column: string) => DateTimeSide,
  shift: WorkingDayShift,
  what: string,
  finishHeld: DefaultFinishHolder = NO_DEFAULT_FINISH,
): Shifted<TRow> {
  let held = row
  const marks: ShiftMark[] = []
  for (const column of columns) {
    const cell: unknown = row[column]
    const text = typeof cell === 'string' ? cell : undefined
    const moved = movedText(text, sideOf(column), shift, finishHeld)
    if (moved === null) continue
    marks.push({ isPulled: moved.isPulled, outside: moved.isAccepted ? null : `${what} ${column}=${String(text)}` })
    if (moved.text !== text) held = { ...held, [column]: moved.text }
  }
  return { value: held, marks }
}

/** @purity pure */
function movedRows<TRow extends object>(rows: readonly TRow[], moveOne: (row: TRow) => Shifted<TRow>): Shifted<TRow[]> {
  const shifted = rows.map(moveOne)
  return { value: shifted.map((one) => one.value), marks: shifted.flatMap((one) => one.marks) }
}

// Why: a whole-day range and a single day (WT-6 to WT-8) are read as the day written.
const AS_DAY = (): DateTimeSide => 'start'

/** @purity pure */
function movedCommentBox(box: CommentBox, shift: WorkingDayShift): Shifted<CommentBox> {
  const columns = LEADER_COLUMNS as readonly (keyof CommentBox['leaderTarget'] & string)[]
  const leader = movedRow(box.leaderTarget, columns, AS_DAY, shift, `commentBox ${box.id}`)
  return { value: leader.value === box.leaderTarget ? box : { ...box, leaderTarget: leader.value }, marks: leader.marks }
}

// Spec: WH-7, S-77, S-518, S-519
// Why: only a fixed place and a fixed fit range hold days; an automatic one has none to move.
/** @purity pure */
function movedSettings(settings: DocumentSettings, shift: WorkingDayShift): Shifted<DocumentSettings> {
  const { scrollPosition, fitDayRange } = settings
  const place = scrollPosition?.type === 'fixed' ? movedRow(scrollPosition, SCROLL_COLUMNS, AS_DAY, shift, 'settings scrollPosition') : undefined
  const range = fitDayRange?.type === 'fixed' ? movedRow(fitDayRange, FIT_COLUMNS, AS_DAY, shift, 'settings fitDayRange') : undefined
  const moved = { ...settings, ...(place === undefined ? {} : { scrollPosition: place.value }) }
  return {
    value: range === undefined ? moved : { ...moved, fitDayRange: range.value },
    marks: [...(place?.marks ?? []), ...(range?.marks ?? [])],
  }
}

// Spec: WH-7, WH-8
/** @purity pure */
function movedDocument(document: Document, shift: WorkingDayShift, origin: CalendarDay): Shifted<Document> {
  const data = document.scheduleData
  const lists = listsOf(data)
  const within = workingCalendarOf(data)
  const onSide = instantOnSideReader(within)
  const project = data.project === undefined ? undefined : movedRow(data.project, PROJECT_COLUMNS, projectSideOf, shift, 'project', data.project)
  const tasks = movedRows(lists.tasks, (task) => movedRow(task, TASK_COLUMNS, sideReaderOf(within, origin, onSide, task), shift, `task ${task.uid}`, data.project))
  const baselineTasks = movedRows(lists.baselineTasks, (one) => movedRow(one, BASELINE_COLUMNS, sideReaderOf(within, origin, onSide, one), shift, `baseline ${one.uid}`, data.project))
  const highlightBoxes = movedRows(lists.highlightBoxes, (box) => movedRow(box, HIGHLIGHT_COLUMNS, AS_DAY, shift, `highlightBox ${box.id}`))
  const commentBoxes = movedRows(lists.commentBoxes, (box) => movedCommentBox(box, shift))
  const moved = withScheduleData(document, {
    ...(project === undefined ? {} : { project: project.value }),
    tasks: tasks.value,
    baselineTasks: baselineTasks.value,
    highlightBoxes: highlightBoxes.value,
    commentBoxes: commentBoxes.value,
  })
  const settings = document.documentSettings === undefined ? undefined : movedSettings(document.documentSettings, shift)
  return {
    value: settings === undefined ? moved : { ...moved, documentSettings: settings.value },
    marks: [...(project?.marks ?? []), ...tasks.marks, ...baselineTasks.marks, ...highlightBoxes.marks, ...commentBoxes.marks, ...(settings?.marks ?? [])],
  }
}

/** @purity pure */
function outsideOf(marks: readonly ShiftMark[]): readonly string[] {
  return marks.flatMap((mark) => (mark.outside === null ? [] : [mark.outside]))
}

// Why: every day movedDocument moves, so the shift counts and walks once, before any day moves, and no day is
// counted afresh on its own (RVF-46).
/** @purity pure */
function daysToMoveOf(document: Document): readonly CalendarDay[] {
  const lists = listsOf(document.scheduleData)
  const { scrollPosition, fitDayRange } = document.documentSettings ?? {}
  return [
    ...cellDaysOf(lists.tasks, TASK_COLUMNS),
    ...cellDaysOf(lists.baselineTasks, BASELINE_COLUMNS),
    ...cellDaysOf(lists.highlightBoxes, HIGHLIGHT_COLUMNS),
    ...cellDaysOf(lists.commentBoxes.map((box) => box.leaderTarget), LEADER_COLUMNS as readonly (keyof CommentBox['leaderTarget'] & string)[]),
    ...cellDaysOf(document.scheduleData.project === undefined ? [] : [document.scheduleData.project], PROJECT_COLUMNS),
    ...cellDaysOf(scrollPosition?.type === 'fixed' ? [scrollPosition] : [], SCROLL_COLUMNS),
    ...cellDaysOf(fitDayRange?.type === 'fixed' ? [fitDayRange] : [], FIT_COLUMNS),
  ]
}

/** @purity pure */
function cellDaysOf<TRow extends object>(rows: readonly TRow[], columns: readonly (keyof TRow & string)[]): readonly CalendarDay[] {
  return rows.flatMap((row) => columns.flatMap(/** @purity pure */ (column) => {
    const cell: unknown = row[column]
    const day = typeof cell === 'string' ? dayOf(cell) : null
    return day === null ? [] : [day]
  }))
}

type ShiftPlan = { readonly shift: WorkingDayShift | null; readonly currentStart: CalendarDay | null } | { readonly refusal: Refusal }

// Spec: WH-1, WH-2, WH-3, WH-9
/** @purity pure */
function shiftPlanOf(document: Document, newStartDay: string): ShiftPlan {
  const newStart = isCommandDay(newStartDay) ? dayOf(newStartDay) : null
  if (newStart === null) return { refusal: reject(COMMAND_ROW, 'FR-159', `not a date: ${newStartDay}`) }
  if (!isAcceptedDay(newStart)) return { refusal: reject(COMMAND_ROW, 'IV-14', `the new start day leaves the accepted days: ${newStartDay}`) }
  const currentStart = earliestPlanStartDayOf(listsOf(document.scheduleData).tasks)
  if (currentStart === null) return { shift: null, currentStart }
  const shift = workingDayShiftOf(workingCalendarOf(document.scheduleData), currentStart, newStart, daysToMoveOf(document))
  return { shift: shift.workingDays === 0 ? null : shift, currentStart }
}

// Spec: T-214, IV-14
// Trap: only the walks' own refusals become IV-14; anything else is a fault and is thrown on.
/** @purity pure */
function walkRefusalOf(error: unknown): Refusal {
  if (error instanceof NoWorkingDayReached || error instanceof DaySpanTooWide) return reject(COMMAND_ROW, 'IV-14', error.message)
  throw error
}

// Spec: CM-99, FR-159, T-379, WH-9, WH-10, IMPS-752, IMPS-753
// Why: no task with a start, or no working day to move, writes nothing and leaves no undo step (WH-9).
/** @purity pure */
export function wholeScheduleShifted(document: Document, command: WholeScheduleShiftCommand): EditResult {
  try {
    const plan = shiftPlanOf(document, command.newStartDay)
    if ('refusal' in plan) return refusedEdit([plan.refusal])
    if (plan.shift === null || plan.currentStart === null) return acceptedEdit(document)
    const moved = movedDocument(document, plan.shift, plan.currentStart)
    const outside = outsideOf(moved.marks)
    if (outside.length > 0) return refusedEdit([reject(COMMAND_ROW, 'IV-14', `the shift leaves the accepted days: ${outside.join(', ')}`)])
    return acceptedEdit(moved.value)
  } catch (error) {
    return refusedEdit([walkRefusalOf(error)])
  }
}

/** @purity pure */
function dayKeyOf(day: CalendarDay): string {
  return textOfDay(day).slice(0, DATE_PART_LENGTH)
}

// Spec: WH-11, BS-3
/** @purity pure */
function outsideTaskCountOf(document: Document, moved: Document): number {
  const within = workingCalendarOf(document.scheduleData)
  const spansOf = workingSpansReader(within)
  const onSide = instantOnSideReader(within)
  return listsOf(moved.scheduleData).tasks.filter(/** @purity pure */ (task) => {
    const start = onSide(task.start, startSideOf(task))
    const finish = onSide(task.finish, 'finish')
    return (start !== null && !isInsideWorkingTime(spansOf, start, 'start')) || (finish !== null && !isInsideWorkingTime(spansOf, finish, 'finish'))
  }).length
}

// Spec: WH-11, IMPS-766
/** @purity pure */
function shiftExampleOf(heldTasks: readonly Task[], movedTasks: readonly Task[]) {
  const at = heldTasks.findIndex((one) => instantOf(one.start) !== null)
  const [held, moved] = [heldTasks[at], movedTasks[at]]
  const before = held === undefined ? null : shownDayOf(held.start)
  const after = moved === undefined ? null : shownDayOf(moved.start)
  if (held === undefined || before === null || after === null) return null
  return { name: held.name ?? '', before: dayKeyOf(before), after: dayKeyOf(after) }
}

// Spec: WH-11, QN-15, FR-159, IMPS-751
// Why: what the question shows before the write; null when the Apply button would move nothing (WH-12).
/** @purity pure */
export function wholeScheduleShiftPreviewOf(document: Document, newStartDay: string) {
  try {
    const plan = shiftPlanOf(document, newStartDay)
    if ('refusal' in plan || plan.shift === null || plan.currentStart === null) return null
    const shift = plan.shift
    const shifted = movedDocument(document, shift, plan.currentStart)
    const moved = shifted.value
    const heldTasks = listsOf(document.scheduleData).tasks
    return {
      currentStart: dayKeyOf(plan.currentStart),
      typedStart: newStartDay,
      newStart: dayKeyOf(shift.toZero),
      isNewStartNonWorking: shift.isNewStartNonWorking,
      workingDays: shift.workingDays,
      taskCount: listsOf(moved.scheduleData).tasks.filter((task, at) => task !== heldTasks[at]).length,
      pulledCount: shifted.marks.filter((mark) => mark.isPulled).length,
      outsideCount: outsideTaskCountOf(document, moved),
      example: shiftExampleOf(heldTasks, listsOf(moved.scheduleData).tasks),
    }
  } catch (error) {
    walkRefusalOf(error)
    return null
  }
}
