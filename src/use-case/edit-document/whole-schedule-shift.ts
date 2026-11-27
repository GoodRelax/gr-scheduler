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
  finishSideDayOf,
  instantOf,
  instantOnSideReader,
  serial,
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
  type Task,
  type WorkingDayShift,
} from '../../entity/document-model/schedule/schedule'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import type { Document } from '../../entity/document-model/document/document'
import type { EditResult, Refusal } from './edit-document'
import { acceptedEdit, listsOf, refusedEdit, reject, withScheduleData } from './edit-document'
import { isAcceptedDay, isInsideWorkingTime } from './edit-project'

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
const PROJECT_COLUMNS = ['startDate', 'statusDate'] as const
const SCROLL_COLUMNS = ['leftEdgeDay'] as const
const FIT_COLUMNS = ['firstDay', 'lastDay'] as const

const DATE_PART = /^(\s*)\d{4}-\d{2}-\d{2}/
const DATE_PART_LENGTH = 10

interface MovedText {
  readonly text: string
  readonly isPulled: boolean
  readonly isAccepted: boolean
}

// Spec: WH-6, FR-054
// Why: a finish at 00:00 is the end of the day before, so that day moves and the text names the day after it.
/** @purity pure */
function movedText(text: string | undefined, side: DateTimeSide, shift: WorkingDayShift): MovedText | null {
  if (text === undefined || instantOf(text) === null) return null
  const written = dayOf(text)
  const read = side === 'finish' ? finishSideDayOf(text) : written
  if (written === null || read === null) return null
  const moved = shift.moveDay(read)
  const day = compareDays(read, written) === 0 ? moved.day : dayFromSerial(serial(moved.day) + 1)
  return { text: text.replace(DATE_PART, `$1${textOfDay(day).slice(0, DATE_PART_LENGTH)}`), isPulled: moved.isPulled, isAccepted: isAcceptedDay(day) }
}

interface ShiftPass {
  readonly move: (text: string | undefined, side: DateTimeSide, what: string) => string | undefined
  readonly pulledCount: () => number
  readonly outside: () => readonly string[]
}

/** @purity pure */
function shiftPassOf(shift: WorkingDayShift): ShiftPass {
  let pulled = 0
  const outside: string[] = []
  return {
    /** @purity non-pure */
    move: (text, side, what) => {
      const moved = movedText(text, side, shift)
      if (moved === null) return text
      if (moved.isPulled) pulled += 1
      if (!moved.isAccepted) outside.push(`${what}=${String(text)}`)
      return moved.text
    },
    pulledCount: () => pulled,
    outside: () => outside,
  }
}

/** @purity pure */
function movedRow<TRow extends object>(
  row: TRow,
  columns: readonly (keyof TRow & string)[],
  sideOf: (column: string) => DateTimeSide,
  pass: ShiftPass,
  what: string,
): TRow {
  let held = row
  for (const column of columns) {
    const text = row[column] as unknown as string | undefined
    const moved = pass.move(text, sideOf(column), `${what} ${column}`)
    if (moved !== text) held = { ...held, [column]: moved }
  }
  return held
}

// Why: a whole-day range and a single day (WT-6 to WT-8) are read as the day written.
const AS_DAY = (): DateTimeSide => 'start'

/** @purity pure */
function projectSideOf(column: string): DateTimeSide {
  return column === 'startDate' ? 'start' : 'finish'
}

/** @purity pure */
function movedCommentBox(box: CommentBox, pass: ShiftPass): CommentBox {
  const columns = LEADER_COLUMNS as readonly (keyof CommentBox['leaderTarget'] & string)[]
  const leaderTarget = movedRow(box.leaderTarget, columns, AS_DAY, pass, `commentBox ${box.id}`)
  return leaderTarget === box.leaderTarget ? box : { ...box, leaderTarget }
}

// Spec: WH-7, S-77, S-518, S-519
// Why: only a fixed place and a fixed fit range hold days; an automatic one has none to move.
/** @purity pure */
function movedSettings(settings: DocumentSettings, pass: ShiftPass): DocumentSettings {
  const { scrollPosition, fitDayRange } = settings
  const place = scrollPosition?.type === 'fixed' ? movedRow(scrollPosition, SCROLL_COLUMNS, AS_DAY, pass, 'settings scrollPosition') : undefined
  const range = fitDayRange?.type === 'fixed' ? movedRow(fitDayRange, FIT_COLUMNS, AS_DAY, pass, 'settings fitDayRange') : undefined
  const moved = { ...settings, ...(place === undefined ? {} : { scrollPosition: place }) }
  return range === undefined ? moved : { ...moved, fitDayRange: range }
}

// Spec: WH-7, WH-8
/** @purity pure */
function movedDocument(document: Document, pass: ShiftPass): Document {
  const data = document.scheduleData
  const lists = listsOf(data)
  const onTaskSide = (row: Task | BaselineTask) => (column: string) => sideOfTaskColumn(row, column)
  const project = data.project === undefined ? {} : { project: movedRow(data.project, PROJECT_COLUMNS, projectSideOf, pass, 'project') }
  const moved = withScheduleData(document, {
    ...project,
    tasks: lists.tasks.map((task) => movedRow(task, TASK_COLUMNS, onTaskSide(task), pass, `task ${task.uid}`)),
    baselineTasks: lists.baselineTasks.map((one) => movedRow(one, BASELINE_COLUMNS, onTaskSide(one), pass, `baseline ${one.uid}`)),
    highlightBoxes: lists.highlightBoxes.map((box) => movedRow(box, HIGHLIGHT_COLUMNS, AS_DAY, pass, `highlightBox ${box.id}`)),
    commentBoxes: lists.commentBoxes.map((box) => movedCommentBox(box, pass)),
  })
  const settings = document.documentSettings
  return settings === undefined ? moved : { ...moved, documentSettings: movedSettings(settings, pass) }
}

type ShiftPlan = { readonly shift: WorkingDayShift | null; readonly currentStart: CalendarDay | null } | { readonly refusal: Refusal }

// Spec: WH-1, WH-2, WH-3, WH-9
/** @purity pure */
function shiftPlanOf(document: Document, newStartDay: string): ShiftPlan {
  const newStart = dayOf(newStartDay)
  if (newStart === null) return { refusal: reject(COMMAND_ROW, 'FR-159', `not a date: ${newStartDay}`) }
  if (!isAcceptedDay(newStart)) return { refusal: reject(COMMAND_ROW, 'IV-14', `the new start day leaves the accepted days (table T-214): ${newStartDay}`) }
  const currentStart = earliestPlanStartDayOf(listsOf(document.scheduleData).tasks)
  if (currentStart === null) return { shift: null, currentStart }
  const shift = workingDayShiftOf(workingCalendarOf(document.scheduleData), currentStart, newStart)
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
    if (plan.shift === null) return acceptedEdit(document)
    const pass = shiftPassOf(plan.shift)
    const moved = movedDocument(document, pass)
    const outside = pass.outside()
    if (outside.length > 0) return refusedEdit([reject(COMMAND_ROW, 'IV-14', `the shift leaves the accepted days (table T-214): ${outside.join(', ')}`)])
    return acceptedEdit(moved)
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
  return listsOf(moved.scheduleData).tasks.filter((task) => {
    const start = onSide(task.start, startSideOf(task))
    const finish = onSide(task.finish, 'finish')
    return (start !== null && !isInsideWorkingTime(spansOf, start, 'start')) || (finish !== null && !isInsideWorkingTime(spansOf, finish, 'finish'))
  }).length
}

// Spec: WH-11
/** @purity pure */
function shiftExampleOf(tasks: readonly Task[], shift: WorkingDayShift) {
  const task = tasks.find((one) => instantOf(one.start) !== null)
  const day = task === undefined ? null : earliestPlanStartDayOf([task])
  if (task === undefined || day === null) return null
  return { name: task.name ?? '', before: dayKeyOf(day), after: dayKeyOf(shift.moveDay(day).day) }
}

// Spec: WH-11, QN-15, FR-159, IMPS-751
// Why: what the question shows before the write; null when the Apply button would move nothing (WH-12).
/** @purity pure */
export function wholeScheduleShiftPreviewOf(document: Document, newStartDay: string) {
  try {
    const plan = shiftPlanOf(document, newStartDay)
    if ('refusal' in plan || plan.shift === null || plan.currentStart === null) return null
    const shift = plan.shift
    const pass = shiftPassOf(shift)
    const moved = movedDocument(document, pass)
    const heldTasks = listsOf(document.scheduleData).tasks
    return {
      currentStart: dayKeyOf(plan.currentStart),
      typedStart: newStartDay,
      newStart: dayKeyOf(shift.toZero),
      isNewStartNonWorking: shift.isNewStartNonWorking,
      workingDays: shift.workingDays,
      taskCount: listsOf(moved.scheduleData).tasks.filter((task, at) => task !== heldTasks[at]).length,
      pulledCount: pass.pulledCount(),
      outsideCount: outsideTaskCountOf(document, moved),
      example: shiftExampleOf(heldTasks, shift),
    }
  } catch (error) {
    walkRefusalOf(error)
    return null
  }
}
