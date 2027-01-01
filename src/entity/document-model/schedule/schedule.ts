// File: Schedule: public entry; looks a task up by uid, drops one named dependency line and re-exports what the siblings hold.
// @unit      UF-1   (docs/spec/05-07-design.md, table T-075)
// @component Schedule, layer documentModel (table T-062)
// @purity    pure
// @publishes table T-064 row PI-1

import { COLUMN_SHAPES } from './schedule-entities'
import type { BaselineTask, MspdiElement, MspdiValue, PredecessorLink, ScheduleData, Task, TaskGroup, TaskStyle } from './schedule-entities'

export {
  COLUMN_DEFAULTS,
  COLUMN_SHAPES,
  DATE_COLUMNS,
  DEFAULT_CALENDAR_VALUES,
  DIAGNOSIS_STATUSES,
  PROGRESS_STATUSES,
} from './schedule-entities'
export type {
  Assignment,
  BaselineTask,
  Calendar,
  Color,
  ColorSide,
  ColumnShape,
  CommentBox,
  CommentBoxStyle,
  DateTime,
  Day,
  DiagnosisStatus,
  EntityRows,
  Exception,
  ForeignKeyColumn,
  HighlightBox,
  HighlightBoxStyle,
  ImportOrigin,
  LeaderTarget,
  MspdiElement,
  MspdiValue,
  NestedRows,
  Paint,
  Passthrough,
  PredecessorLink,
  Project,
  Resource,
  ScheduleData,
  ShapeStyle,
  StandardUtcOffset,
  Stroke,
  Task,
  TaskGroup,
  TaskGroupColor,
  TaskGroupStyle,
  TaskStyle,
  Time,
  Uid,
  UtcInstant,
  Uuid,
  WeekDay,
  WorkingTime,
} from './schedule-entities'
export { slopeMinutesPerDayOf, slopeRoomMinutesOf } from './slope-length'
export { progressStatus, progressPointDayOf, type ActualToPlannedDurationPercentOf } from './progress-status'
export type { ProgressStatus } from './progress-status'
export {
  calendarDaysBetween,
  calendarSpanOf,
  compareDays,
  coveredDayReaderOf,
  dateTextOf,
  dayFromSerial,
  dayOf,
  dayOfInstant,
  earliestPlanStartDayOf,
  edgeInstantOf,
  finishSideDayOf,
  shownDayOf,
  instantOf,
  isSameDay,
  MINUTES_PER_CALENDAR_DAY,
  convertedDateTimeOf,
  DAY_END_TIME,
  DAY_START_TIME,
  daySerialOf,
  textOfDay,
  textOfDayEnd,
  textOfDayStart,
  textOfInstant,
} from './calendar-day'
export type { CalendarDay, CalendarSpan, DateTimeConversion, DefaultFinishHolder, StoredText } from './calendar-day'
export {
  actualEndOf,
  actualInstantsOf,
  actualLastDay,
  actualLengthOf,
  actualMinutesOf,
  DAILY_RECURRENCE_KIND,
  dateFromWorkingDays,
  DaySpanTooWide,
  isWorkingDayUnlikeMinutesPerDay,
  instantAfterWorkingMinutes,
  instantOnSide,
  instantOnSideReader,
  defaultFinishTimeOf,
  defaultStartTimeOf,
  isoDurationTextOfMinutes,
  isNonRecurringException,
  isWorkingDay,
  lagOfWorkingDays,
  lagWorkingDaysOf,
  lastDayForLength,
  minutesPerWorkingDayOf,
  nextWorkingDay,
  NoWorkingDayReached,
  plannedDurationMinutesOf,
  plannedInstantsOf,
  plannedLengthMinutesOf,
  projectOf,
  scheduleDataZoneKeyOf,
  isPlanReversed,
  reversedActualMinutesOf,
  shownInstantReader,
  defaultMinutesOf,
  sideOfTaskColumn,
  startSideOf,
  startColumnDayOf,
  dayOnSideOf,
  planDaysOf,
  TENTHS_OF_A_MINUTE,
  textOfFinishSide,
  textOfStartSide,
  textOfTypedFinishSide,
  viewWallReader,
  WORKING_DAY_LAG_FORMAT,
  weekDayEntryOf,
  workingCalendarOf,
  workingDayShiftOf,
  workingDayWalkerOf,
  workingDaysBetween,
  workingMinutesBetween,
  workingSpansReader,
  workingTimeCounterOf,
  workingTimeSetOf,
  workingTimesBreach,
  isSameWorkingTimeSet,
  isWorkingTimeSetUnlikeDay,
} from './working-calendar'
export type {
  DateTimeSide,
  ReadInstantOnSide,
  MovedDay,
  WorkingCalendar,
  WorkingDayShift,
  WorkingDayWalker,
  WorkingTimeCounter,
  WorkingTimeSet,
} from './working-calendar'
export {
  dataWallOfViewWall,
  isNonDaylightTimeZoneKey,
  isTimeZoneKey,
  PRINTED_TIME_ZONE,
  standardTimeZoneKeyForSystem,
  standardTimeZoneKeyOf,
  timeZoneKeyOf,
  utcOffsetOfKey,
  TIME_ZONE_ROWS,
  timeZoneRowOf,
  viewTimeZoneInEffectOf,
  viewWallOfDataWall,
  wallTextInZone,
  zoneClockOf,
} from './time-zone'
export type { SystemTimeZone, StandardTimeZoneKey, TimeZoneRow, ZoneClock } from './time-zone'
export { delayStart, delayWorkingDays, isDelayed, progressMarkerOf } from './task-delay'
export type { ProgressMarker } from './task-delay'
// Spec: MR-16, RS-141
export interface SkippedBaseline {
  readonly taskName: string | null
  readonly start: string | null
  readonly finish: string | null
}

export {
  blockerRowOf,
  diagnoseDelay,
  diagnosedMarkerRowsOf,
  findingReasonRowOf,
  parentCandidatesOf,
  ringMembersOf,
  statedOrDerivedParentsOf,
} from './delay-diagnosis'
export type {
  Bottleneck,
  DelayContribution,
  DelayDiagnosisReport,
  DelayFinding,
  DelayQuantities,
  DerivedParentTask,
  DiagnosisBlocker,
  EndTaskDelay,
  FindingReason,
  TaskDelay,
} from './delay-diagnosis'
export type { ParentTaskResolution } from './implied-parent-derivation'
export {
  DELAY_REPORT_STATUSES,
  compareDelayFixRows,
  delayDiagnosisReportMarkdown,
  delayDiagnosisReportRows,
  diagnosisStatusesOf,
  delayReportStatusOf,
  delayFixColumnsOf,
  delayFixLogCells,
  delayFixLogRowsInOrder,
  delayFixLogTsv,
  delayFixProposalCells,
  delayFixProposalRows,
  delayFixRowsInOrder,
  delayFixValueText,
} from './delay-diagnosis-report-table'
export { DELAY_FIX_KINDS, delayFixCommands, delayFixLogRowsOf, isRecommendedDelayFix, proposeDelayFixes } from './delay-fixes'
export type { DelayFixCheck, FixLogRow, FixLogWriter, DelayFixRefusal, FixProposalRow } from './delay-fixes'
export type {
  DelayFixChoice,
  DelayFixChoiceWord,
  DelayFixCommand,
  DelayFixLink,
  ManualEditTarget,
  DelayFixPlacement,
  DelayFixKind,
  DelayFixPropertyField,
  DelayFixValue,
} from './delay-fix-methods'
export { propertyRowOf } from './delay-fix-methods'
export type {
  DelayFixMarkdown,
  DelayFixMarkdownSection,
  DelayFixWords,
  DelayReportDates,
  DelayReportFilter,
  DelayReportReason,
  DelayReportRow,
  DelayReportStatus,
  TaskDiagnosisStatus,
  DelayReportTextRow,
  DelayReportWords,
} from './delay-diagnosis-report-table'
export { completedCustomColor, customColorChosen, customColorForThemeOf, hslOf, isStoredColor, isTaskGroupColor, oppositeSideHexOf, THEME_COLOR, withCompletedCustomColors } from './stored-color'
export type { CustomColor, PaletteColor } from './stored-color'
export { bySiblingIndex, rowsInTreeOrder, scheduleViolations, taskGroupRankById, tasksInTreeOrder, wbsNestingOf } from './schedule-invariants'
export type { InvariantKind, ScheduleViolation } from './schedule-invariants'
export { taskGroupNameOf } from './task-group-names'
export { commentBoxShownDateOf, isSearchWordFound, leaderTaskGroupIdOf, searchRowsOf } from './schedule-search'
export type { CommentBoxSearchRow, LastDiagnosis, SearchRows, TaskSearchRow } from './schedule-search'
export {
  tasksFinishedBeforeStarted,
  tasksFinishedWithoutStart,
  tasksPastPlannedFinish,
  tasksPlannedBeforePredecessorFinish,
  tasksWithActualAfter,
} from './task-problems'

// Spec: EX-60, IMPS-2330, MG-17
// Why: MS Project holds a HyperlinkAddress of at most this many UTF-16 units (BGQA146), never fewer than code points.
const MS_PROJECT_URL_LIMIT = 512

/** @purity pure */
export function isOverMsProjectUrlLimit(url: string | undefined): boolean {
  return url !== undefined && url.length > MS_PROJECT_URL_LIMIT
}

// Trap: the uid column's own bound (2147483647, JDG-3564); the fallback is never reached while that column holds a max.
export const UID_CEILING = COLUMN_SHAPES.Task['uid']?.max ?? Number.MAX_SAFE_INTEGER

/** @purity pure */
function textsOfValue(value: MspdiValue | undefined): readonly string[] {
  if (typeof value === 'string') return [value]
  return Array.isArray(value) ? value.flatMap(textsOfValue) : []
}

/** @purity pure */
function isUidInRange(uid: number): boolean {
  return uid >= 1 && uid <= UID_CEILING
}

// Spec: IMPS-2391, MG-20
// Why: a held list of values is written as one element each, so every value of the list is a uid in the file.
/** @purity pure */
export function carriedUidsOf(
  rows: readonly { readonly mspdiElement: MspdiElement }[] | undefined,
  pointer?: 'TaskUID' | 'ResourceUID',
): readonly number[] {
  return (rows ?? [])
    .flatMap(/** @purity pure */ ({ mspdiElement }) => {
      const { UID: ownUid } = mspdiElement
      return textsOfValue(pointer === undefined ? ownUid : mspdiElement[pointer])
    })
    .filter((text) => /^\s*[+-]?\d+\s*$/.test(text))
    .map(Number)
    .filter(isUidInRange)
}

// Spec: AT-20, IMPS-2391
// Why: a carried row and a baseline keep their uid in the file written back, so a new uid must pass them too.
/** @purity pure */
export function highestUidIn(schedule: ScheduleData): number {
  const lists = [schedule.tasks, schedule.resources, schedule.assignments, schedule.calendars, schedule.baselineTasks]
  const carriedAssignments = schedule.passthroughAssignments
  const carried = [
    carriedUidsOf(schedule.passthroughTasks),
    carriedUidsOf(schedule.passthroughResources),
    carriedUidsOf(schedule.passthroughCalendars),
    carriedUidsOf(carriedAssignments),
    carriedUidsOf(carriedAssignments, 'TaskUID'),
    carriedUidsOf(carriedAssignments, 'ResourceUID'),
  ]
  let highest = schedule.highestIssuedUid ?? 0
  for (const rows of lists) {
    for (const { uid } of rows ?? []) if (isUidInRange(uid)) highest = Math.max(highest, uid)
  }
  for (const uids of carried) for (const uid of uids) highest = Math.max(highest, uid)
  return highest
}

// Spec: GP-2, IMPS-1992
/** @purity pure */
export function readOnlyTaskGroupIdsOf(schedule: ScheduleData): ReadonlySet<string> {
  return new Set((schedule.taskGroups ?? []).filter((group) => group.allowedEditorGroupName !== undefined).map((group) => group.id))
}

/** @purity pure */
export function taskByUid(schedule: ScheduleData, uid: number): Task | null {
  return (schedule.tasks ?? []).find((task) => task.uid === uid) ?? null
}

/** @purity pure */
export function taskMapOf(tasks: readonly Task[]): ReadonlyMap<number, Task> {
  return new Map(tasks.map((task) => [task.uid, task]))
}

// Spec: IMPS-2129, AT-134, AT-135, AT-136, AT-137, AT-138
/** @purity pure */
export function baselineTaskOf(task: Task): BaselineTask {
  return {
    uid: task.uid,
    ...(task.name === undefined ? {} : { name: task.name }),
    start: task.start,
    finish: task.finish,
    ...(task.milestone === undefined ? {} : { milestone: task.milestone }),
  }
}

// Trap: one creation per bundle; a second createTask would take mark + 2 while this answers mark + 1.
/** @purity pure */
export function nextIssuedUid(schedule: { readonly highestIssuedUid?: number | undefined }): number {
  return (schedule.highestIssuedUid ?? 0) + 1
}

// Why: a top task group counts 1; the walk stops after as many steps as there are task groups, so a ring of
// parents cannot hold it.
/** @purity pure */
export function taskGroupDepthOf(byId: ReadonlyMap<string, TaskGroup>, taskGroup: TaskGroup): number {
  let depth = 1
  let foundAt = taskGroup.parentTaskGroupId
  for (let guard = 0; foundAt !== undefined && guard <= byId.size; guard++) {
    const parent = byId.get(foundAt)
    if (parent === undefined) break
    depth += 1
    foundAt = parent.parentTaskGroupId
  }
  return depth
}

// Spec: AT-42
// Why: the schema holds no empty predecessorLinks (minItems 1), so the last line out takes the key with it.
/** @purity pure */
export function withPredecessorLinks(task: Task, links: readonly PredecessorLink[]): Task {
  const { predecessorLinks: _dropped, ...rest } = task
  return links.length === 0 ? rest : { ...rest, predecessorLinks: links }
}

// Spec: CM-93, AT-42
// Why: lines from one predecessor have no name of their own, so the order counts those lines alone and a deletion
// of another predecessor's line does not move it.
/** @purity pure */
export function withoutDependencyAt(task: Task, predecessorUid: number, order: number): Task | null {
  const links = task.predecessorLinks ?? []
  const places = links.flatMap((one, at) => (one.predecessorUid === predecessorUid ? [at] : []))
  const place = places[order]
  if (place === undefined) return null
  return withPredecessorLinks(task, links.filter((_, at) => at !== place))
}

// Spec: AT-209, AT-100, AT-101, AT-102, AT-103
// Why: a Task whose color and shape nobody chose still holds its style, so no reader needs a second way to draw a
// Task without one: the theme fill and line at full opacity, a 1 px line, and the default shape of its kind.
/** @purity pure */
export function blankTaskStyle(isMilestone: boolean): TaskStyle {
  const fill = { color: { type: 'theme' }, opacityPercent: 100 } as const
  const stroke = { color: { type: 'theme' }, opacityPercent: 100, widthPx: 1 } as const
  return isMilestone ? { milestoneShape: 'diamond', fill, stroke } : { taskShape: 'rectangle', fill, stroke }
}
