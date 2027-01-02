// File: EditDocument: Places a Task's plan and actual dates by tables T-245, T-019 and T-021a.
// @unit      UF-74   (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import { isTimeOfDayVisibleOf, SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import type { RememberedActual } from '../../entity/document-model/screen-state/screen-state'
import {
  actualLengthOf,
  actualMinutesOf,
  compareDays,
  DATE_COLUMNS,
  isoDurationTextOfMinutes,
  instantAfterWorkingMinutes,
  instantOf,
  instantOnSide,
  lastDayForLength,
  MINUTES_PER_CALENDAR_DAY,
  progressStatus,
  plannedDurationMinutesOf,
  projectOf,
  startSideOf,
  textOfFinishSide,
  textOfInstant,
  textOfStartSide,
  type CalendarDay,
  type DateTimeSide,
  type MspdiValue,
  type Passthrough,
  type Project,
  type ScheduleData,
  type Task,
  type WorkingCalendar,
  workingCalendarOf,
  startColumnDayOf,
  shownDayOf,
  finishSideDayOf,
} from '../../entity/document-model/schedule/schedule'
import type { EditResult, Refusal } from './edit-document'
import { acceptedEdit, isCommandDay, refusedEdit, reject, settingsOf, withOptional } from './edit-document'
import {
  checkDateTime,
  isMilestone,
  withTask,
  type ActualGrabHold,
  type ProgressStatusPlacement,
  type TaskCommandOf,
} from './edit-task'

const DUMMY_FINISH_HOLDS: readonly ActualGrabHold[] = ['barDummyFinish', 'arrowDummyFinish']

// Spec: FR-011, S-129, S-130, PV-1, DM-7, IMPS-400, IMPS-409
/** @purity pure */
function floorDayOf(within: WorkingCalendar, start: CalendarDay, milestone: boolean): CalendarDay {
  return milestone ? start : lastDayForLength(within, start, SETTINGS_CONSTANTS.actualInitialWorkingDays)
}

type LastDayCheck =
  | { readonly ok: true; readonly lastDay: CalendarDay }
  | { readonly ok: false; readonly length: number }

// Spec: FR-011, IV-21, IMPS-450, IMPS-402, IMPS-403, IMPS-404
/** @purity pure */
function settledLastDay(within: WorkingCalendar, start: CalendarDay, lastDay: CalendarDay,
                        floor: CalendarDay, hasNoLength: boolean): LastDayCheck {
  if (compareDays(lastDay, start) < 0) return { ok: true, lastDay: hasNoLength ? floor : lastDay }
  const length = actualLengthOf(within, start, lastDay)
  if (length < 0) return { ok: false, length }
  return { ok: true, lastDay: compareDays(lastDay, floor) < 0 ? floor : lastDay }
}

// Spec: IMPS-402, IMPS-412
/** @purity pure */
function isEndOnStart(within: WorkingCalendar, task: Task, actualStart: string, lastText: string): boolean {
  const from = instantOnSide(within, actualStart, startSideOf(task))
  return from !== null && from === instantOnSide(within, lastText, 'finish')
}

const CARRIED_ACTUAL_DURATION = 'ActualDuration'

const NO_PASSTHROUGH: Passthrough = {}

/** @purity pure */
function passthroughOf(task: Task): Passthrough {
  return task.grs.passthrough ?? NO_PASSTHROUGH
}

// Spec: AT-43, JDG-3309
// Why: the schema keeps no empty passthrough (minProperties 1), so the last value out takes the key with it.
/** @purity pure */
function withPassthrough(task: Task, entries: readonly (readonly [string, MspdiValue])[]): Task {
  const grs = withOptional(task.grs, 'passthrough', entries.length === 0 ? undefined : Object.fromEntries(entries))
  return grs === task.grs ? task : { ...task, grs }
}

// Spec: IMPS-394
// Trap: call only where actuals are edited; dropping ActualDuration on other edits breaks T-033's round trip.
/** @purity pure */
function actualsEdited(task: Task): Task {
  const held = passthroughOf(task)
  if (held[CARRIED_ACTUAL_DURATION] === undefined) return task
  return withPassthrough(task, Object.entries(held).filter(([name]) => name !== CARRIED_ACTUAL_DURATION))
}

type ProgressDate = keyof RememberedActual | 'plannedResume'

type ActualColumn = ProgressDate | 'isSuspended'

type ActualColumns = { readonly [K in ActualColumn]?: Task[K] | undefined }

// Spec: T-019, JDG-3309
/** @purity pure */
function withActualColumns(task: Task, columns: ActualColumns): Task {
  let next = task
  for (const key of Object.keys(columns) as ActualColumn[]) next = withOptional(next, key, columns[key])
  return next
}

/** @purity pure */
function definedOnly<T extends object>(row: { readonly [K in keyof T]?: T[K] | undefined }): T {
  return Object.fromEntries(Object.entries(row).filter(([, value]) => value !== undefined)) as T
}

export interface CycleSurroundings {
  readonly startSide: string | null
  readonly floorDay: string | null
  readonly milestone: boolean
}

export interface CycledPlanActual {
  readonly task: Task
  readonly remembered: RememberedActual | null
}

// Spec: PV-4, IMPS-1666, IMPS-393
/** @purity pure */
function actualTakenOff(task: Task): RememberedActual {
  return definedOnly<RememberedActual>({
    actualStart: task.actualStart,
    actualFinish: task.actualFinish,
    actualStop: task.actualStop,
  })
}

// Spec: PV-1, PV-5, IMPS-1670, IMPS-1671
/** @purity pure */
function actualPutBack(task: Task, actual: RememberedActual): Task {
  return withActualColumns(task, {
    actualStart: actual.actualStart,
    actualFinish: actual.actualFinish,
    actualStop: actual.actualStop,
    plannedResume: undefined,
    isSuspended: undefined,
  })
}

// Spec: PV-4
/** @purity pure */
function actualCleared(task: Task): Task {
  return actualsEdited(withActualColumns(task, {
    actualStart: undefined,
    actualFinish: undefined,
    actualStop: undefined,
    plannedResume: undefined,
    isSuspended: undefined,
  }))
}

// Spec: DU-1, PV-4, FR-090
/** @purity pure */
function unstartedCopyOf(task: Task): Task {
  return actualCleared(task)
}

// Spec: CM-8, CM-28, DU-1, EX-12, CY-7
// Why: the one rule for a copy on both pastes (Task and task group): unstarted, and its dates read as edited.
/** @purity pure */
export function pastedCopyOf(task: Task, data: ScheduleData, within: WorkingCalendar): Task {
  return planDatesEdited(unstartedCopyOf(task), data, within)
}

// Spec: PV-1, IMPS-1665
/** @purity pure */
function startedAgain(task: Task, remembered: RememberedActual | null,
                      around: CycleSurroundings): Task {
  if (remembered !== null) return actualPutBack(task, remembered)
  if (around.startSide === null) return task
  return actualsEdited(withActualColumns(task, {
    actualStart: around.startSide,
    actualStop: around.floorDay ?? undefined,
    actualFinish: undefined,
    plannedResume: undefined,
    isSuspended: undefined,
  }))
}

// Spec: PV-5, IMPS-409, IMPS-1669
/** @purity pure */
function cycledMilestone(task: Task, remembered: RememberedActual | null,
                         state: ReturnType<typeof progressStatus>, startSide: string | null): CycledPlanActual {
  if (state !== 'notStarted') {
    return { task: actualCleared(task), remembered: actualTakenOff(task) }
  }
  if (remembered !== null) {
    // Why: a milestone turns between unstarted and finished only (PV-5), so an unfinished end comes back as its finish.
    const { actualStop, ...kept } = remembered
    const asFinished = kept.actualFinish === undefined && actualStop !== undefined ? { ...kept, actualFinish: actualStop } : remembered
    return { task: actualPutBack(task, asFinished), remembered: null }
  }
  if (startSide === null) return { task, remembered }
  return {
    task: actualsEdited(withActualColumns(task, {
      actualStart: startSide,
      actualFinish: startSide,
      actualStop: undefined,
      plannedResume: undefined,
      isSuspended: undefined,
    })),
    remembered: null,
  }
}

// Spec: CM-15, T-021a, IMPS-452, IMPS-490, IMPS-509, IMPS-510, PV-2, PV-3, IMPS-433, IMPS-1663, IMPS-1664, IMPS-1666
// Trap: `around` left out reads S-129 as 1; hand the floor day in, or PV-1 puts a one-day actual where it is longer.
/** @purity pure */
export function switchTaskToNextProgressStatus(
  task: Task,
  remembered: RememberedActual | null,
  around: CycleSurroundings = { startSide: task.start, floorDay: task.start, milestone: task.milestone === true },
): CycledPlanActual {
  const state = progressStatus(task)
  if (around.milestone) return cycledMilestone(task, remembered, state, around.startSide)
  switch (state) {
    case 'notStarted':
      return { task: startedAgain(task, remembered, around), remembered: null }
    case 'inProgress':
      // Why: one replacement moves the last day, so no actual without a last day is seen (PV-2).
      return task.actualStop === undefined
        ? { task, remembered }
        : {
            task: actualsEdited(withActualColumns(task, { actualFinish: task.actualStop, actualStop: undefined })),
            remembered,
          }
    case 'finished':
      // Why: move the last day to actualStop, or clearing actualFinish erases the actual's right end (PV-3).
      return {
        task: actualsEdited(withActualColumns(task, {
          actualStop: task.actualFinish,
          actualFinish: undefined,
          plannedResume: undefined,
          isSuspended: true,
        })),
        remembered,
      }
    case 'suspendedWithoutResumeDate':
    case 'suspendedWithResumeDate':
      return { task: actualCleared(task), remembered: actualTakenOff(task) }
  }
}

const CARRIED_SLACKS: readonly string[] = ['FreeSlack', 'TotalSlack', 'StartSlack', 'FinishSlack']

const CARRIED_PLAN_LEAVES: readonly string[] = ['ConstraintType', 'ConstraintDate', 'Duration']

const MUST_START_ON = '2'

interface DatedPlan {
  readonly startText: string
  readonly finishText: string
  readonly duration: string
}

// Spec: DV-8, EX-9
/** @purity pure */
function datedPlanOf(task: Task, within: WorkingCalendar): DatedPlan | null {
  const minutes = plannedDurationMinutesOf(within, task)
  if (minutes === null) return null
  return { startText: task.start, finishText: task.finish, duration: isoDurationTextOfMinutes(minutes) }
}

// Spec: EX-11, EX-12, AT-143
// Why: MSPDI writes passthrough back as is (EX-2), so these follow the dates; grs (or no format named) re-derives them.
/** @purity pure */
function pinnedToStart(task: Task, data: ScheduleData, span: DatedPlan): Task {
  const held = passthroughOf(task)
  if ((data.sourceFormat ?? 'grs') === 'grs') {
    return withPassthrough(task, Object.entries(held).filter(([name]) => !CARRIED_PLAN_LEAVES.includes(name)))
  }
  const pinned = { ConstraintType: MUST_START_ON, ConstraintDate: span.startText, Duration: span.duration }
  return withPassthrough(task, Object.entries({ ...held, ...pinned }))
}

// Spec: EX-11, EX-12, FR-033, IMPS-907
// Why: a pasted copy comes through here too: its links leaving the subtree stay behind, so the source's slack is no fact.
/** @purity pure */
export function planDatesEdited(task: Task, data: ScheduleData, within: WorkingCalendar): Task {
  const span = datedPlanOf(task, within)
  const unslacked = Object.entries(passthroughOf(task)).filter(([name]) => !CARRIED_SLACKS.includes(name))
  // Why: EX-12 drops the slack even for an uncounted plan; Manual* and the constraint need the counted plan (DV-8).
  if (span === null) return withPassthrough(task, unslacked)
  const rebuilt: ReadonlyMap<string, string> = new Map([
    ['ManualStart', span.startText],
    ['ManualFinish', span.finishText],
    ['ManualDuration', span.duration],
  ])
  const kept = unslacked.map(([name, value]): [string, MspdiValue] => [name, rebuilt.get(name) ?? value])
  return pinnedToStart(withPassthrough(task, kept), data, span)
}

type ProgressStatus = ProgressStatusPlacement['progressStatus']

// Spec: T-019, CM-13
const DATES_OF_STATUS: Readonly<Record<ProgressStatus, readonly ProgressDate[]>> = {
  notStarted: [],
  inProgress: ['actualStart', 'actualStop'],
  suspendedWithResumeDate: ['actualStart', 'actualStop', 'plannedResume'],
  suspendedWithoutResumeDate: ['actualStart', 'actualStop'],
  finished: ['actualStart', 'actualFinish'],
}

// Spec: T-019
const IS_SUSPENDED_OF_STATUS: Readonly<Record<Exclude<ProgressStatus, 'notStarted'>, true | undefined>> = {
  inProgress: undefined,
  suspendedWithResumeDate: true,
  suspendedWithoutResumeDate: true,
  finished: undefined,
}

// Why: the screen builds a status from the dates the task holds, moved between columns (a finish becomes an actualStop).
/** @purity pure */
function heldDateTextOf(task: Task, text: string): string | undefined {
  return DATE_COLUMNS.Task.some((column) => task[column] === text) ? text : undefined
}

// Spec: CM-13, IV-14
/** @purity pure */
function progressDateRefusals(placement: ProgressStatusPlacement, task: Task): readonly Refusal[] {
  const faults: Refusal[] = []
  for (const label of DATES_OF_STATUS[placement.progressStatus]) {
    const text = placement[label]
    const checked = text === undefined ? { ok: false as const, what: 'is missing' } : checkDateTime(text, heldDateTextOf(task, text))
    if (!checked.ok) faults.push(reject('CM-13', 'IV-14', `${label} ${checked.what}`))
  }
  const needed: readonly ProgressDate[] = DATES_OF_STATUS[placement.progressStatus]
  for (const label of PROGRESS_DATES.filter((one) => !needed.includes(one) && placement[one] !== undefined)) {
    faults.push(reject('CM-13', 'IV-14', `${label} is given, but ${placement.progressStatus} holds no ${label}`))
  }
  return faults
}

const PROGRESS_DATES: readonly ProgressDate[] = [...new Set(Object.values(DATES_OF_STATUS).flat())]

type LastDayText =
  | { readonly ok: false; readonly refusal: Refusal }
  | { readonly ok: true; readonly text: string }

// Why: a typed or Agent API value is written as typed (IMPS-1605), so its floor is the 1-minute storage step (FR-054).
const TYPED_FLOOR_MINUTES = 1

/** @purity pure */
function reversedActual(length: string): LastDayText {
  return { ok: false, refusal: reject('CM-13', 'IV-21', `an actual of ${length} ends before it starts`) }
}

// Spec: FR-011, IV-21, IMPS-401, IMPS-402, IMPS-403, IMPS-412, IMPS-415
/** @purity pure */
function minuteCheckedLastText(within: WorkingCalendar, task: Task, actualStart: string, lastText: string,
                               isTimeOfDayVisible: boolean): LastDayText {
  const from = instantOnSide(within, actualStart, startSideOf(task))
  const to = instantOnSide(within, lastText, 'finish')
  if (from === null || to === null) return { ok: true, text: lastText }
  if (to < from) return { ok: true, text: lastText }
  const minutes = actualMinutesOf(within, from, to)
  if (minutes < 0) return reversedActual(`${minutes} worked minutes`)
  if (!isTimeOfDayVisible || to >= from + TYPED_FLOOR_MINUTES) return { ok: true, text: lastText }
  return { ok: true, text: textOfInstant(from + TYPED_FLOOR_MINUTES) }
}

// Spec: FR-011, IV-21, FR-103
/** @purity pure */
function placedLastDayText(document: Document, task: Task, within: WorkingCalendar,
                           actualStart: string, askedText: string): LastDayText {
  const from = startColumnDayOf(task, actualStart, within) as CalendarDay
  const asked = finishSideDayOf(askedText, within) as CalendarDay
  const milestone = isMilestone(task)
  const isTimeOfDayVisible = isTimeOfDayVisibleOf(settingsOf(document))
  const hasNoLength = !isTimeOfDayVisible && isEndOnStart(within, task, actualStart, askedText)
  const settled = settledLastDay(within, from, asked, floorDayOf(within, from, milestone), hasNoLength)
  if (!settled.ok) return reversedActual(`${settled.length} worked days`)
  const text = compareDays(settled.lastDay, asked) === 0
    ? askedText
    : textOfFinishSide(settled.lastDay, projectOf(document.scheduleData))
  if (milestone) return { ok: true, text }
  return minuteCheckedLastText(within, task, actualStart, text, isTimeOfDayVisible)
}

type ActualEnds = Pick<Task, 'milestone' | keyof RememberedActual>

// Spec: IV-21, IMPS-403
/** @purity pure */
function actualSpanMinutesOf(within: WorkingCalendar, task: ActualEnds): number | null {
  const end = task.actualFinish ?? task.actualStop
  if (task.actualStart === undefined || end === undefined) return null
  const from = instantOnSide(within, task.actualStart, startSideOf(task))
  const to = instantOnSide(within, end, 'finish')
  return from === null || to === null ? null : to - from
}

/** @purity pure */
function isActualEndsSame(before: ActualEnds, after: ActualEnds): boolean {
  return before.actualStart === after.actualStart && before.actualFinish === after.actualFinish
    && before.actualStop === after.actualStop
}

/** @purity pure */
function lastTaskByUid(tasks: readonly Task[], uid: number): Task | undefined {
  for (let index = tasks.length - 1; index >= 0; index -= 1) {
    if (tasks[index]!.uid === uid) return tasks[index]
  }
  return undefined
}

// Spec: IMPS-403, IV-21, RS-88
// Why: one judge after every command, so no entrance (drag, panel, fix proposals, Agent API) is missed.
/** @purity pure */
export function actualOrderRefusalOf(before: Document, after: Document, command: string): Refusal | null {
  const was = before.scheduleData.tasks ?? []
  const now = after.scheduleData.tasks ?? []
  if (was === now) return null
  let wasByUid: ReadonlyMap<number, Task> | null = null
  let withinBefore: WorkingCalendar | null = null
  let withinAfter: WorkingCalendar | null = null
  let isFirstWritten = true
  for (let index = 0; index < now.length; index += 1) {
    const task = now[index]!
    if (was[index] === task) continue
    // Why: most commands write one Task; a map per command was most of a drag of many (CR-983).
    if (!isFirstWritten) wasByUid ??= new Map(was.map((one) => [one.uid, one]))
    isFirstWritten = false
    const held = wasByUid === null ? lastTaskByUid(was, task.uid) : wasByUid.get(task.uid)
    if (held !== undefined && isActualEndsSame(held, task)) continue
    withinAfter ??= workingCalendarOf(after.scheduleData)
    const span = actualSpanMinutesOf(withinAfter, task)
    if (span === null || span >= 0) continue
    withinBefore ??= workingCalendarOf(before.scheduleData)
    const heldSpan = held === undefined ? null : actualSpanMinutesOf(withinBefore, held)
    if (heldSpan !== null && heldSpan < 0 && span >= heldSpan) continue
    return reject(command, 'IV-21', `the actual of task ${task.uid} would end ${-span} minutes before it starts`)
  }
  return null
}

// Spec: CM-13, FR-010, FR-103, IMPS-387, IMPS-406
/** @purity pure */
export function setTaskProgressStatus(
  document: Document,
  command: TaskCommandOf<'setTaskProgressStatus'>,
  task: Task,
  within: WorkingCalendar,
): EditResult {
  const faults = progressDateRefusals(command, task)
  if (faults.length > 0) return refusedEdit(faults)
  const status = command.progressStatus
  if (status === 'notStarted') {
    const cleared = withActualColumns(task, {
      actualStart: undefined,
      actualStop: undefined,
      actualFinish: undefined,
      plannedResume: undefined,
      isSuspended: undefined,
    })
    return acceptedEdit(withTask(document, actualsEdited(cleared)))
  }
  const actualStart = command.actualStart as string
  const finished = status === 'finished'
  const lastDay = placedLastDayText(document, task, within, actualStart,
                                    (finished ? command.actualFinish : command.actualStop) as string)
  if (!lastDay.ok) return refusedEdit([lastDay.refusal])
  const placed = withActualColumns(task, {
    actualStart,
    actualStop: finished ? undefined : lastDay.text,
    actualFinish: finished ? lastDay.text : undefined,
    plannedResume: status === 'suspendedWithResumeDate' ? command.plannedResume : undefined,
    isSuspended: IS_SUSPENDED_OF_STATUS[status],
  })
  return acceptedEdit(withTask(document, actualsEdited(placed)))
}

interface DummyActualFrame {
  readonly within: WorkingCalendar
  readonly project: Project
  readonly milestone: boolean
  readonly side: DateTimeSide
  readonly isTimeOfDayVisible: boolean
  readonly snapMinutes: number
}

/** @purity pure */
function dummyActualFrameOf(document: Document, task: Task, within: WorkingCalendar,
                            snapMinutes: number): DummyActualFrame {
  return {
    within,
    project: projectOf(document.scheduleData),
    milestone: isMilestone(task),
    side: startSideOf(task),
    isTimeOfDayVisible: isTimeOfDayVisibleOf(settingsOf(document)),
    snapMinutes,
  }
}

// Spec: GO-6, PV-1, FR-158, T-378
/** @purity pure */
function isTimedDummy(frame: DummyActualFrame): boolean {
  return frame.isTimeOfDayVisible && frame.snapMinutes < MINUTES_PER_CALENDAR_DAY
}

// Spec: IMPS-401
// Why: S-585 working minutes from the start, never shorter than the snap unit in force (JDG-2108, FR-011's floor).
/** @purity pure */
function dummyActualEndOf(within: WorkingCalendar, start: number, snapMinutes: number): number {
  return Math.max(
    instantAfterWorkingMinutes(within, start, NOT_STORED_DUMMY_ACTUAL_MINUTES['S-585']),
    start + snapMinutes,
  )
}

// Spec: IMPS-909, WT-5
// Why: with time of day shown the instant itself; hidden, the default time of the day, which for a milestone is the day it is shown as.
/** @purity pure */
function dummyStartText(text: string, day: CalendarDay, frame: DummyActualFrame): string {
  if (!frame.isTimeOfDayVisible) return textOfStartSide(frame.milestone ? shownDayOf(text) ?? day : day, frame.project, frame.milestone)
  const instant = instantOnSide(frame.within, text, frame.side)
  return instant === null ? textOfStartSide(day, frame.project, frame.milestone) : textOfInstant(instant)
}

// Spec: IMPS-440, IMPS-448
/** @purity pure */
function dummyLastText(actualStart: string, startDay: CalendarDay, frame: DummyActualFrame): string {
  if (frame.milestone) return actualStart
  const instant = instantOf(actualStart)
  if (isTimedDummy(frame) && instant !== null) {
    return textOfInstant(dummyActualEndOf(frame.within, instant, frame.snapMinutes))
  }
  return textOfFinishSide(floorDayOf(frame.within, startDay, false), frame.project)
}

// Spec: IMPS-401
/** @purity pure */
function dummyFinishText(actualStart: string, released: string, lastDay: CalendarDay,
                         frame: DummyActualFrame): string {
  const from = instantOf(actualStart)
  const to = instantOf(released)
  if (!isTimedDummy(frame) || from === null || to === null) return textOfFinishSide(lastDay, frame.project)
  // Why: a release before the start is written as released, so IMPS-403 refuses it rather than the floor lifting it.
  return textOfInstant(to < from ? to : Math.max(to, from + frame.snapMinutes))
}

// Spec: IMPS-441, IMPS-449, IMPS-450, IMPS-451
// Why: the start stays on the plan start, where the dummy stands (DM-1); the released place is the last day itself.
/** @purity pure */
function dummyFinishWrite(document: Document, task: Task, released: string,
                          frame: DummyActualFrame): EditResult {
  const planStart = startColumnDayOf(task, task.start, frame.within)
  if (planStart === null) {
    return refusedEdit([
      reject('CM-14', 'FR-043', 'the task names no plan start for the finish handle to fix its start by', 'taskWithoutDates'),
    ])
  }
  const actualStart = dummyStartText(task.start, planStart, frame)
  const settled = settledLastDay(
    frame.within, planStart, finishSideDayOf(released, frame.within) as CalendarDay, floorDayOf(frame.within, planStart, frame.milestone),
    !frame.isTimeOfDayVisible && isEndOnStart(frame.within, task, actualStart, released),
  )
  if (!settled.ok) {
    return refusedEdit([
      reject('CM-14', 'IV-21', `an actual of ${settled.length} worked days ends before it starts`),
    ])
  }
  const pulled = withActualColumns(task, {
    actualStart,
    actualStop: dummyFinishText(actualStart, released, settled.lastDay, frame),
    isSuspended: undefined,
  })
  return acceptedEdit(withTask(document, actualsEdited(pulled)))
}

// Spec: CM-14, FR-043, GO-6, GO-7, GO-8, GO-9, IMPS-438, IMPS-440, IMPS-441, IMPS-442, IMPS-448, IMPS-430
/** @purity pure */
export function beginTaskActual(
  document: Document,
  command: TaskCommandOf<'beginTaskActual'>,
  task: Task,
  within: WorkingCalendar,
): EditResult {
  if (progressStatus(task) !== 'notStarted') {
    return refusedEdit([reject('CM-14', 'FR-043', 'the task has already been started')])
  }
  const released = command.releasedPlace
  const checks: readonly (readonly [string, string])[] = [
    ['releasedPlace.start', released.start],
    ['releasedPlace.finish', released.finish],
  ]
  for (const [label, text] of checks) {
    const checked = checkDateTime(text, isCommandDay(text) ? text : heldDateTextOf(task, text))
    if (!checked.ok) return refusedEdit([reject('CM-14', 'IV-14', `${label} ${checked.what}`)])
  }
  const frame = dummyActualFrameOf(document, task, within, command.snapMinutes)
  if (DUMMY_FINISH_HOLDS.includes(command.grabbedPoint)) {
    return dummyFinishWrite(document, task, released.finish, frame)
  }
  const startDay = startColumnDayOf(task, released.start, within) as CalendarDay
  const actualStart = dummyStartText(released.start, startDay, frame)
  const lastText = dummyLastText(actualStart, startDay, frame)
  const begun = withActualColumns(task, frame.milestone
    ? { actualStart, actualStop: undefined, actualFinish: lastText, isSuspended: undefined, plannedResume: undefined }
    : { actualStart, actualStop: lastText, isSuspended: undefined })
  return acceptedEdit(withTask(document, actualsEdited(begun)))
}

// Spec: CM-15, T-021a, IMPS-431
/** @purity pure */
export function switchTaskToNextProgressStatusInDocument(
  document: Document,
  command: TaskCommandOf<'switchTaskToNextProgressStatus'>,
  task: Task,
  within: WorkingCalendar,
): EditResult {
  const remembered = command.actualToRestore ?? null
  const unusable = remembered === null ? [] : rememberedDateRefusals(remembered)
  if (unusable.length > 0) return refusedEdit(unusable)
  const state = progressStatus(task)
  const from = startColumnDayOf(task, task.start, within)
  if (state === 'notStarted' && remembered === null && from === null) {
    return refusedEdit([reject('CM-15', 'FR-012', 'the task does not name both plan dates', 'taskWithoutDates')])
  }
  if (state === 'inProgress' && task.actualStop === undefined) {
    return refusedEdit([reject('CM-15', 'FR-011', 'the actual has no last day to finish on')])
  }
  const frame = dummyActualFrameOf(document, task, within, command.snapMinutes ?? MINUTES_PER_CALENDAR_DAY)
  const startSide = from === null ? null : dummyStartText(task.start, from, frame)
  const floorDay = from === null || startSide === null ? null : dummyLastText(startSide, from, frame)
  const turned = switchTaskToNextProgressStatus(task, remembered, { startSide, floorDay, milestone: frame.milestone })
  return acceptedEdit(withTask(document, turned.task))
}

// Spec: IV-14, CM-15, JDG-3261
/** @purity pure */
function rememberedDateRefusals(remembered: RememberedActual): readonly Refusal[] {
  const texts = remembered as Readonly<Record<string, string | undefined>>
  return DATE_COLUMNS.Task.flatMap(/** @purity pure */ (column) => {
    const text = texts[column]
    const checked = text === undefined ? null : checkDateTime(text)
    return checked === null || checked.ok ? [] : [reject('CM-15', 'IV-14', `actualToRestore.${column} ${checked.what}`)]
  })
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_DUMMY_ACTUAL_MINUTES: {
  readonly 'S-585': number
} = {
  'S-585': 60,
}
// </generated>
