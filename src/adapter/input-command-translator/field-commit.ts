// File: InputCommandTranslator: a value committed in the properties panel into a command (table T-016).
// @unit      UF-100  (docs/spec/05-07-design.md, table T-075)
// @component InputCommandTranslator, layer Adapter (table T-062)
// @purity    pure

import {
  DATE_COLUMNS,
  THEME_COLOR,
  blankTaskStyle,
  dataWallOfViewWall,
  isTimeZoneKey,
  timeZoneKeyOf,
  timeZoneRowOf,
  dayOf,
  instantAfterWorkingMinutes,
  instantOf,
  instantOnSide,
  sideOfTaskColumn,
  startSideOf,
  viewTimeZoneInEffectOf,
  zoneClockOf,
  lastDayForLength,
  minutesPerWorkingDayOf,
  slopeMinutesPerDayOf,
  nextIssuedUid,
  progressStatus,
  taskByUid,
  textOfFinishSide,
  textOfInstant,
  textOfStartSide,
  textOfTypedFinishSide,
  workingCalendarOf,
  projectOf,
  scheduleDataZoneKeyOf,
  type CalendarDay,
  type Color,
  type CommentBox,
  type HighlightBox,
  type Paint,
  type Project,
  type ScheduleData,
  type Stroke,
  type Task,
  type TaskGroup,
  type TaskStyle,
  startColumnDayOf,
} from '../../entity/document-model/schedule/schedule'
import {
  DISPLAY_SCALE_STEPS,
  SETTINGS_CONSTANTS,
  isThemeHue,
  type DocumentSettings,
} from '../../entity/document-model/document-settings/document-settings'
import { displayRatioOf } from '../../entity/layout-engine/screen-regions/screen-regions'
import { shownSpanOf } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import {
  ASSIGNEE_LIST_SEPARATOR,
  DISPLAY_TIME_ZONE_SLOT_SEPARATOR,
  FIT_SPAN_COPY_TEXT,
  type FieldCommit,
} from '../screen-renderer/screen-renderer'
import type { DocumentCommand } from '../../use-case/edit-document/edit-document'
import { colorCommandsOf } from '../../use-case/adjust-display/adjust-display'
import {
  dayTextOf,
  milestoneGlyphOf,
  placementAt,
  settingOr,
  type InputContext,
  type PlacedPlanActual,
  settingsOf,
  scheduleDataOf,
} from './input-command-translator'
import { statusLineCentered, storedZoomOf, zoomSetOf, zoomXCeiling } from './zoom-and-fit'

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-217)
//   docs/spec/_source/settings.json (table T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-217, FR-019
const NOT_STORED_ANNOTATION_SIZES: {
  readonly 'S-132': number
  readonly 'S-369': number
  readonly 'S-370': string
  readonly 'S-371': number
  readonly 'S-374': number
  readonly 'S-375': number
  readonly 'S-600': number
  readonly 'S-624': number
} = {
  'S-132': 4,
  'S-369': 1,
  'S-370': 'transparent',
  'S-371': 50,
  'S-374': 1,
  'S-375': 100,
  'S-600': 12,
  'S-624': 10,
}

// Spec: T-206
const NOT_STORED_DUMMY_ACTUAL_MINUTES: {
  readonly 'S-585': number
} = {
  'S-585': 60,
}
// </generated>

/** @purity pure */
function settledText(text: string): string | null {
  const trimmed = text.trim()
  return trimmed === '' ? null : trimmed
}

/** @purity pure */
function linkEditOf(column: 'hyperlinkAddress' | 'hyperlink', text: string): { readonly set: { readonly [key: string]: string } } | { readonly clear: [`/${typeof column}`] } {
  return settledText(text) === null ? { clear: [`/${column}`] } : { set: { [column]: settledText(text) ?? '' } }
}
/** @purity pure */
function settledNumber(text: string): number | null | undefined {
  const held = settledText(text)
  if (held === null) return null
  const value = Number(held)
  return Number.isFinite(value) ? value : undefined
}

// Why: a number that cannot be cleared writes nothing when the typed text is unreadable or empty.
/** @purity pure */
function commandsFromRequiredNumber(text: string, write: (value: number) => DocumentCommand): readonly DocumentCommand[] {
  const value = settledNumber(text)
  return value === undefined || value === null ? [] : [write(value)]
}

const TYPED_LENGTH = /^([-+])?\s*(?:(\d+)\s*d)?\s*(?:(\d+)\s*h)?\s*(?:(\d+)\s*m)?$/i
const BARE_WORKING_DAYS = /^[-+]?\d+$/
const MINUTES_PER_HOUR = 60

// Spec: FR-009, TX-3
// Why: the panel types the letters d / h / m (TX-3); the command names the unit as a word (CR-851).
type TypedLagUnit = 'd' | 'h' | 'm'

type LagDisplayUnit = Extract<Lag, { readonly type: 'duration' }>['displayUnit']

const LETTER_OF_DISPLAY_UNIT: Readonly<Record<LagDisplayUnit, TypedLagUnit>> = { day: 'd', hour: 'h', minute: 'm' }

const DISPLAY_UNIT_OF_LETTER = Object.fromEntries(
  Object.entries(LETTER_OF_DISPLAY_UNIT).map(([unit, letter]) => [letter, unit]),
) as Readonly<Record<TypedLagUnit, LagDisplayUnit>>

type Lag = Extract<DocumentCommand, { readonly type: 'setDependencyLag' }>['lag']

interface TypedLength {
  readonly minutes: number
  readonly unit: TypedLagUnit
}

// Spec: FR-009, TX-3, TX-10, PR-5, PR-42, IMPS-352, IMPS-356, IMPS-357, IMPS-760
// Why: the unit is the finest one typed, so the length is a whole count of it (FR-009 writes the typed unit's format).
/** @purity pure */
function typedLengthOf(text: string, minutesPerDay: number): TypedLength | null | undefined {
  const held = settledText(text)
  if (held === null) return null
  if (BARE_WORKING_DAYS.test(held)) return { minutes: Math.round(Number(held) * minutesPerDay), unit: 'd' }
  const hit = TYPED_LENGTH.exec(held)
  const [sign, days, hours, minutes] = [hit?.[1], hit?.[2], hit?.[3], hit?.[4]]
  if (hit === null || (days ?? hours ?? minutes) === undefined) return undefined
  const total = Number(days ?? 0) * minutesPerDay + Number(hours ?? 0) * MINUTES_PER_HOUR + Number(minutes ?? 0)
  const unit: TypedLagUnit = minutes !== undefined ? 'm' : hours !== undefined ? 'h' : 'd'
  return { minutes: Math.round(sign === '-' ? -total : total), unit }
}

type SideText = (day: CalendarDay) => string

// Spec: IMPS-909, WT-1, WT-2, WT-3, WT-4, WT-5
// Why: a typed day takes the default time of its side and stays that day; the end of a day is textOfFinishSide's.
/** @purity pure */
function sideTextOf(project: Project, task: Task, column: string): SideText {
  return sideOfTaskColumn(task, column) === 'start'
    ? (day) => textOfStartSide(day, project, false)
    : (day) => textOfTypedFinishSide(day, project)
}

const DATE_AND_TIME = /^(\d{4}-\d{2}-\d{2}[T ])(\d{1,2})(:\d{2}.*)$/

const HOUR_DIGITS = 2

// Why: the panel shows and takes H:MM (TX-3); a stored text has two hour digits (FR-054), so one is padded here.
/** @purity pure */
function typedInstantOf(held: string): number | null {
  const hit = DATE_AND_TIME.exec(held)
  if (hit === null) return null
  return instantOf(`${hit[1]}${(hit[2] ?? '').padStart(HOUR_DIGITS, '0')}${hit[3]}`)
}

// Spec: IMPS-5
/** @purity pure */
function settledDay(text: string, sideText: SideText): string | null | undefined {
  const held = settledText(text)
  if (held === null) return null
  const instant = typedInstantOf(held)
  if (instant !== null) return textOfInstant(instant)
  const day = dayOf(held)
  return day === null ? undefined : sideText(day)
}

/** @purity pure */
function paintWithColor(paint: Paint | undefined, color: Color, restoredRow: 'S-371' | 'S-375' | null = null): Paint {
  const isShownAgain = restoredRow !== null && paint?.opacityPercent === 0
  return isShownAgain ? { ...paint, color, opacityPercent: NOT_STORED_ANNOTATION_SIZES[restoredRow] } : { ...paint, color }
}

// Why: a stroke needs its width (ET-37); one not stored yet starts from the blank task's stroke.
/** @purity pure */
function strokeWith(stroke: Stroke | undefined, change: Partial<Stroke>): Stroke {
  const blank = blankTaskStyle(false).stroke ?? { color: THEME_COLOR, widthPx: 1 }
  return { ...blank, ...stroke, ...change }
}

// Spec: PR-24, PR-27
// Why: the field shows and settles the opacity itself, 100 = opaque (DFC-3710); no flip on the way in.
/** @purity pure */
function paintWithOpacity(paint: Paint, opacityPercent: number): Paint {
  return { ...paint, opacityPercent }
}

/** @purity pure */
function settledTruth(text: string): boolean {
  return text.trim() === String(true)
}

// Why: the name of PR-5's row, not a Task column; the length is counted from the dates (FR-011).
const ACTUAL_LENGTH_ITEM = 'actualDuration'

// Spec: IMPS-453, IMPS-455, IMPS-388, IMPS-406
/** @purity pure */
function planActualWithColumn(
  schedule: ScheduleData,
  task: Task,
  column: string,
  text: string,
  isTimeOfDayVisible: boolean,
): PlacedPlanActual | null {
  let next: Task = task
  if (column === 'isSuspended') {
    next = taskWithSuspension(task, settledTruth(text))
  } else if (column === ACTUAL_LENGTH_ITEM) {
    const end = actualEndForLength(schedule, task, text, isTimeOfDayVisible)
    if (end === null) return null
    next = { ...task, [progressStatus(task) === 'finished' ? 'actualFinish' : 'actualStop']: end }
  } else {
    const day = settledDay(text, sideTextOf(projectOf(schedule), task, column))
    if (day === undefined) return null
    next = taskWithDate(task, column, day)
    if (column === 'actualStart' && progressStatus(task) === 'notStarted') next = startedAt(schedule, next, isTimeOfDayVisible)
  }

  if (progressStatus(next) === 'notStarted') return { progressStatus: 'notStarted' }
  return placementAt(next)
}

// Spec: PR-4, GO-6, FR-011, S-129, S-585
// Why: no task holds actualStart alone (PA-2), so a typed start takes the actualStop GO-6 gives; CM-13 lifts it to FR-011.
/** @purity pure */
function startedAt(schedule: ScheduleData, task: Task, isTimeOfDayVisible: boolean): Task {
  const within = workingCalendarOf(schedule)
  const from = startColumnDayOf(task, task.actualStart, projectOf(schedule))
  const start = instantOnSide(within, task.actualStart, startSideOf(task))
  if (from === null || start === null) return task
  const actualStop = isTimeOfDayVisible
    ? textOfInstant(instantAfterWorkingMinutes(within, start, NOT_STORED_DUMMY_ACTUAL_MINUTES['S-585']))
    : textOfFinishSide(lastDayForLength(within, from, SETTINGS_CONSTANTS.actualInitialWorkingDays), projectOf(schedule))
  return { ...task, actualStop }
}

// Why: a cleared date is an absent property (CR-851, JDG-3309), never a null.
/** @purity pure */
function taskWithDate(task: Task, column: string, day: string | null): Task {
  // Why: written by name; five typed arms would repeat the classification below five times.
  const written: { [key: string]: unknown } = { ...task }
  if (day === null) delete written[column]
  else written[column] = day
  // Trap: a plannedResume date is PA-3, so isSuspended is set with it before the row is read; a cleared date keeps
  // the suspension (PA-4), as T-019 holds isSuspended without plannedResume.
  if (column === 'plannedResume' && day !== null) {
    written['isSuspended'] = true
  }
  // Why: a cleared actualFinish hands its day to actualStop as PV-3 does, or the actual loses its right end.
  if (column === 'actualFinish' && day === null && task.actualFinish !== undefined && task.actualStop === undefined) {
    written['actualStop'] = task.actualFinish
  }
  return written as unknown as Task
}

// Spec: PR-8, T-019
// Why: T-019 writes isSuspended only as true; turning it off ends the suspension, so plannedResume goes with it (PA-2).
/** @purity pure */
function taskWithSuspension(task: Task, isSuspended: boolean | null | undefined): Task {
  if (isSuspended === true) return { ...task, isSuspended: true }
  const { isSuspended: _isSuspended, plannedResume: _plannedResume, ...running } = task
  return running
}

// Spec: PR-5, FR-011, TX-3
/** @purity pure */
function actualEndForLength(schedule: ScheduleData, task: Task, text: string, isTimeOfDayVisible: boolean): string | null {
  if (isTimeOfDayVisible) {
    const typed = typedLengthOf(text, minutesPerWorkingDayOf(projectOf(schedule)))
    const within = workingCalendarOf(schedule)
    const from = instantOnSide(within, task.actualStart, startSideOf(task))
    if (typed === undefined || typed === null || from === null) return null
    return textOfInstant(instantAfterWorkingMinutes(within, from, typed.minutes))
  }
  const days = settledNumber(text)
  const from = startColumnDayOf(task, task.actualStart, projectOf(schedule))
  if (days === undefined || days === null || from === null) return null
  return textOfFinishSide(lastDayForLength(workingCalendarOf(schedule), from, days), projectOf(schedule))
}

const PLAN_ACTUAL_COLUMNS: readonly string[] = [
  'actualStart',
  ACTUAL_LENGTH_ITEM,
  'actualFinish',
  'plannedResume',
  'isSuspended',
]

/** @purity pure */
function commandFromMilestoneDay(task: Task, column: string, text: string, project: Project): readonly DocumentCommand[] | null {
  const uid = task.uid
  const isPlan = column === 'start' || column === 'finish'
  if (!isPlan && column !== 'actualStart' && column !== 'actualFinish') return null
  const typed = settledDay(text, sideTextOf(project, task, column))
  if (typed === undefined) return []
  if (isPlan) return typed === null ? [] : [{ type: 'editTask', taskUid: uid, set: { start: typed, finish: typed } }]
  const place: PlacedPlanActual =
    typed === null ? { progressStatus: 'notStarted' } : { progressStatus: 'finished', actualStart: typed, actualFinish: typed }
  return [{ type: 'setTaskProgressStatus', taskUid: uid, ...place }]
}

// Spec: IMPS-4, PR-3, PR-47, CM-105
/** @purity pure */
function commandFromPlanDate(project: Project, task: Task, column: 'start' | 'finish', text: string): readonly DocumentCommand[] {
  const settled = settledDay(text, sideTextOf(project, task, column))
  if (settled === undefined || settled === null) return []
  const start = column === 'start' ? settled : task.start
  const finish = column === 'finish' ? settled : task.finish
  return [{ type: 'editTask', taskUid: task.uid, set: { start, finish } }]
}

/** @purity pure */
function taskEditOf(uid: number, column: 'name' | 'notes' | 'deadline' | 'parentTaskUid' | 'hyperlinkAddress' | 'hyperlink', value: string | number | null): DocumentCommand {
  return value === null
    ? { type: 'editTask', taskUid: uid, clear: [`/${column}`] }
    : { type: 'editTask', taskUid: uid, set: { [column]: value } }
}

const SLOPE_OF_COLUMN: Readonly<Record<string, 'startSlopeElapsedMinutes' | 'finishSlopeElapsedMinutes'>> = {
  'grs.startSlopeElapsedMinutes': 'startSlopeElapsedMinutes',
  'grs.finishSlopeElapsedMinutes': 'finishSlopeElapsedMinutes',
}

// Spec: PR-14, PR-57, CM-105, AT-40, AT-41, TX-13, IMPS-1907, IMPS-1908, IMPS-2119
// Why: an emptied field clears the slope; a text that is no length, or below zero, writes nothing.
/** @purity pure */
function slopeEditOf(schedule: ScheduleData, uid: number, column: string, text: string): readonly DocumentCommand[] {
  const slope = SLOPE_OF_COLUMN[column]
  const typed = typedLengthOf(text, slopeMinutesPerDayOf(projectOf(schedule)))
  const stood = taskByUid(schedule, uid)?.grs
  if (slope === undefined || typed === undefined || stood === undefined) return []
  if (typed === null) return stood[slope] === undefined ? [] : [{ type: 'editTask', taskUid: uid, clear: [`/grs/${slope}`] }]
  if (typed.minutes < 0 || typed.minutes === stood[slope]) return []
  return [{ type: 'editTask', taskUid: uid, set: { grs: { [slope]: typed.minutes } } }]
}

// Spec: IMPS-5, T-016, PR-3, CM-105, IMPS-1400
/** @purity pure */
function commandFromTaskColumn(
  schedule: ScheduleData,
  task: Task,
  column: string,
  text: string,
  isTimeOfDayVisible: boolean,
): readonly DocumentCommand[] {
  const uid = task.uid
  const project = projectOf(schedule)

  if (PLAN_ACTUAL_COLUMNS.includes(column)) {
    const place = planActualWithColumn(schedule, task, column, text, isTimeOfDayVisible)
    return place === null ? [] : [{ type: 'setTaskProgressStatus', taskUid: uid, ...place }]
  }

  switch (column) {
    case 'name':
    case 'notes': case 'hyperlinkAddress': case 'hyperlink':
      return [taskEditOf(uid, column, settledText(text))]
    // Spec: PR-58, IMPS-2195, IMPS-2196, CM-105
    case 'grs.aiUsageNote':
      return text.trim() === ''
        ? [{ type: 'editTask', taskUid: uid, clear: ['/grs/aiUsageNote'] }]
        : [{ type: 'editTask', taskUid: uid, set: { grs: { aiUsageNote: text } } }]
    case 'start':
    case 'finish':
      return commandFromPlanDate(project, task, column, text)
    case 'deadline': {
      const deadline = settledDay(text, sideTextOf(project, task, column))
      return deadline === undefined ? [] : [taskEditOf(uid, column, deadline)]
    }
    case 'parentTaskUid': {
      const parentUid = settledNumber(text)
      return parentUid === undefined ? [] : [taskEditOf(uid, column, parentUid)]
    }
    default:
      return slopeEditOf(schedule, uid, column, text)
  }
}

// Spec: FR-007, CM-106, CV-4, CV-5, IMPS-120, IMPS-136
// Why: an empty color field is the theme (the old reset, now CM-106); each side is its own paint or stroke.
/** @purity pure */
function commandsFromStyleColor(
  style: TaskStyle,
  uid: number,
  isStroke: boolean,
  text: string,
  isDarkTheme: boolean,
): readonly DocumentCommand[] {
  const written = (color: Color): DocumentCommand => isStroke
    ? { type: 'editTaskStyle', taskUid: uid, set: { stroke: strokeWith(style.stroke, { color }) } }
    : { type: 'editTaskStyle', taskUid: uid, set: { fill: paintWithColor(style.fill, color) } }
  const cleared: DocumentCommand = { type: 'editTaskStyle', taskUid: uid, clear: [isStroke ? '/stroke' : '/fill'] }
  return colorCommandsOf(settledText(text), (isStroke ? style.stroke : style.fill)?.color, isDarkTheme, written, cleared)
}

/** @purity pure */
function commandFromVisualColumn(
  task: Task,
  column: string,
  text: string,
  isDarkTheme: boolean,
): readonly DocumentCommand[] {
  const uid = task.uid
  const style = task.grs.style

  switch (column) {
    case 'grs.style.milestoneShape': {
      const held = settledText(text)
      const glyph = held === null ? null : milestoneGlyphOf(held)
      return glyph === null ? [] : [{ type: 'editTaskStyle', taskUid: uid, set: { milestoneShape: glyph } }]
    }
    case 'grs.style.stroke.color':
    case 'grs.style.fill.color':
      return commandsFromStyleColor(style, uid, column === 'grs.style.stroke.color', text, isDarkTheme)
    case 'grs.style.stroke.widthPx': {
      const strokeWidthPx = settledNumber(text)
      if (strokeWidthPx === undefined) return []
      const widthPx = strokeWidthPx ?? strokeWith(undefined, {}).widthPx
      return [{ type: 'editTaskStyle', taskUid: uid, set: { stroke: strokeWith(style.stroke, { widthPx }) } }]
    }
    default:
      return []
  }
}

// Spec: CM-107, IMPS-176, PR-55, PR-56
/** @purity pure */
function commandFromGroupColumn(
  group: TaskGroup,
  column: string,
  text: string,
  isDarkTheme: boolean,
): readonly DocumentCommand[] {
  const taskGroupId = group.id
  switch (column) {
    case 'name': {
      const name = settledText(text)
      return [
        name === null
          ? { type: 'editTaskGroup', taskGroupId, clear: ['/name'] }
          : { type: 'editTaskGroup', taskGroupId, set: { name } },
      ]
    }
    case 'style.color':
      return colorCommandsOf(settledText(text), group.style?.color, isDarkTheme, (color) => ({ type: 'editTaskGroup', taskGroupId, set: { style: { color } } }), {
        type: 'editTaskGroup',
        taskGroupId,
        clear: ['/style'],
      })
    case 'minHeightPx': {
      const minHeightPx = settledNumber(text)
      if (minHeightPx === undefined) return []
      return [
        minHeightPx === null
          ? { type: 'editTaskGroup', taskGroupId, clear: ['/minHeightPx'] }
          : { type: 'editTaskGroup', taskGroupId, set: { minHeightPx } },
      ]
    }
    case 'hyperlinkAddress': case 'hyperlink': return [{ type: 'editTaskGroup', taskGroupId, ...linkEditOf(column, text) }]
    default:
      return []
  }
}

const MIN_HEIGHT_COLUMN = 'minHeightPx'
const CHECK_TEXTS: readonly string[] = [String(true), String(false)]

// Spec: MH-2, MH-1, MH-3, DS-13, IMPS-186
/** @purity pure */
function minHeightTextOf(text: string, taskGroupId: string, context: InputContext): string | null {
  if (!CHECK_TEXTS.includes(text)) return text
  if (text === String(false)) return ''
  const placed = context.layout.taskGroups.find((taskGroup) => taskGroup.taskGroupId === taskGroupId)
  if (placed === undefined) return null
  return String(Math.round(placed.height / displayRatioOf(settingsOf(context.document))))
}

// Spec: IMPS-844, CV-9, S-371
// Why: an unreadable or empty number writes nothing: the beta box holds its paint and stroke whole (CR-851).
/** @purity pure */
function commandFromHighlightBoxColumn(
  box: HighlightBox,
  column: string,
  text: string,
  isDarkTheme: boolean,
): readonly DocumentCommand[] {
  const id = box.id
  const number = settledNumber(text) ?? undefined
  const { fill, stroke } = box.style
  const edit = (style: { readonly fill?: Paint; readonly stroke?: Stroke }): DocumentCommand => ({ type: 'editHighlightBox', highlightBoxId: id, set: { style } })
  switch (column) {
    case 'id':
      return [{ type: 'bringHighlightBoxToFront', highlightBoxId: id }]
    case 'style.stroke.color':
      return colorCommandsOf(settledText(text), stroke?.color, isDarkTheme, (color) => edit({ stroke: strokeWith(stroke, { color }) }), {
        type: 'editHighlightBox',
        highlightBoxId: id,
        clear: ['/style/stroke'],
      })
    case 'style.fill.color':
      return colorCommandsOf(settledText(text), fill.color, isDarkTheme, (color) => edit({ fill: paintWithColor(fill, color, 'S-371') }), edit({ fill: paintWithOpacity(fill, 0) }))
    case 'style.stroke.widthPx':
      return number === undefined ? [] : [edit({ stroke: strokeWith(stroke, { widthPx: number }) })]
    case 'style.fill.opacityPercent':
      return number === undefined ? [] : [edit({ fill: paintWithOpacity(fill, number) })]
    default:
      return []
  }
}

// Spec: IMPS-852, PR-53, PR-54, CV-9, S-375
// Why: dispatched by column: one field per column, and PR-28's three colors must not land in the text (S-7).
/** @purity pure */
function commandFromCommentBoxColumn(
  box: CommentBox,
  column: string,
  text: string,
  isDarkTheme: boolean,
): readonly DocumentCommand[] {
  const id = box.id
  const number = settledNumber(text) ?? undefined
  const edit: CommentBoxStyleEdit = (style) => ({ type: 'editCommentBox', commentBoxId: id, set: { style } })
  switch (column) {
    case 'id':
      return [{ type: 'bringCommentBoxToFront', commentBoxId: id }]
    case 'text': {
      const written = settledText(text)
      return [
        written === null
          ? { type: 'editCommentBox', commentBoxId: id, clear: ['/text'] }
          : { type: 'editCommentBox', commentBoxId: id, set: { text: written } },
      ]
    }
    case 'hyperlinkAddress': case 'hyperlink': return [{ type: 'editCommentBox', commentBoxId: id, ...linkEditOf(column, text) }]
    default:
      return commandFromCommentBoxStyle(column, { text, number, isDarkTheme }, box.style, edit)
  }
}

type CommentBoxStyleEdit = (
  style: NonNullable<NonNullable<Extract<DocumentCommand, { readonly type: 'editCommentBox' }>['set']>['style']>,
) => DocumentCommand

/** @purity pure */
function commandFromCommentBoxStyle(
  column: string,
  typed: { readonly text: string; readonly number: number | undefined; readonly isDarkTheme: boolean },
  style: CommentBox['style'],
  edit: CommentBoxStyleEdit,
): readonly DocumentCommand[] {
  const { text, number, isDarkTheme } = typed
  switch (column) {
    case 'style.stroke.color':
      return colorCommandsOf(settledText(text), style.stroke?.color, isDarkTheme, (color) => edit({ stroke: strokeWith(style.stroke, { color }) }), null)
    case 'style.fill.color':
      return colorCommandsOf(settledText(text), style.fill.color, isDarkTheme, (color) => edit({ fill: paintWithColor(style.fill, color, 'S-375') }), edit({ fill: paintWithOpacity(style.fill, 0) }))
    case 'style.font.color':
      return colorCommandsOf(settledText(text), style.font.color, isDarkTheme, (color) => edit({ font: { color } }), null)
    case 'style.stroke.widthPx':
      return number === undefined ? [] : [edit({ stroke: strokeWith(style.stroke, { widthPx: number }) })]
    case 'style.fill.opacityPercent':
      return number === undefined ? [] : [edit({ fill: paintWithOpacity(style.fill, number) })]
    case 'style.font.sizePx':
      return number === undefined ? [] : [edit({ font: { sizePx: number } })]
    default:
      return []
  }
}

type BoxKey = Extract<FieldCommit['key'], { holder: 'commentBox' | 'highlightBox' }>

/** @purity pure */
function commandFromBoxColumn(schedule: ScheduleData, key: BoxKey, text: string, isDarkTheme: boolean): readonly DocumentCommand[] {
  const id = key.id
  if (key.holder === 'commentBox') {
    const held = (schedule.commentBoxes ?? []).find((one) => one.id === id)
    return held === undefined ? [] : commandFromCommentBoxColumn(held, key.column, text, isDarkTheme)
  }
  const box = (schedule.highlightBoxes ?? []).find((held) => held.id === id)
  return box === undefined ? [] : commandFromHighlightBoxColumn(box, key.column, text, isDarkTheme)
}

// Spec: FR-009, CM-38, S-118, TX-3, IMPS-349, IMPS-351
// Why: working days, or d / h / m with time of day; EditDocument turns them into the stored tenths of a minute (FR-009).
/** @purity pure */
function commandFromDependencyColumn(
  link: { readonly predecessorUid: number; readonly successorUid: number },
  column: string,
  text: string,
  context: InputContext,
): readonly DocumentCommand[] {
  if (column !== 'linkLag') return []
  const { predecessorUid, successorUid } = link
  if (settingOr(settingsOf(context.document), 'isTimeOfDayVisible')) {
    const typed = typedLengthOf(text, minutesPerWorkingDayOf(projectOf(scheduleDataOf(context))))
    if (typed === undefined || typed === null) return []
    const lag: Lag = { type: 'duration', minutes: typed.minutes, displayUnit: DISPLAY_UNIT_OF_LETTER[typed.unit] }
    return [{ type: 'setDependencyLag', predecessorUid, successorUid, lag }]
  }
  return commandsFromRequiredNumber(text, (workingDays) => ({
    type: 'setDependencyLag',
    predecessorUid,
    successorUid,
    lag: { type: 'workingDays', workingDays },
  }))
}

type DependencyKey = Extract<FieldCommit['key'], { readonly holder: 'dependency' }>

/** @purity pure */
function commandFromDependencyField(key: DependencyKey, text: string, context: InputContext): readonly DocumentCommand[] {
  const dependency = taskByUid(scheduleDataOf(context), key.successorUid)?.predecessorLinks?.[key.ordinal]
  if (dependency === undefined) return []
  const link = { predecessorUid: dependency.predecessorUid, successorUid: key.successorUid }
  return commandFromDependencyColumn(link, key.column, text, context)
}

// Spec: IMPS-156, DR-5
/** @purity pure */
function commandFromThemeHue(text: string): readonly DocumentCommand[] {
  if (!isThemeHue(text)) return []
  return [{ type: 'editDocumentSettings', set: { themeHue: text } }]
}

// Spec: IMPS-573, IMPS-574
/** @purity pure */
function commandFromParentTaskProgressTolerance(text: string): readonly DocumentCommand[] {
  return commandsFromRequiredNumber(text, (workingDays) => ({
    type: 'editDocumentSettings',
    set: { delayDiagnosisSettings: { parentTaskProgressToleranceWorkingDays: workingDays } },
  }))
}

// Spec: FR-046, CM-104, WT-4, TX-3, IMPS-531, IMPS-532, IMPS-535, IMPS-537, IMPS-538
/** @purity pure */
function commandsFromStatusDate(text: string, context: InputContext): readonly DocumentCommand[] {
  const typed = typedDataWallTextOf(text, context)
  const date = settledDay(typed, (day) => textOfTypedFinishSide(day, projectOf(scheduleDataOf(context))))
  if (date === undefined) return []
  if (date === null) return [{ type: 'editProject', clear: ['/statusDate'] }]
  return [{ type: 'editProject', set: { statusDate: date } }, ...statusLineCentered(context, date)]
}

// Why: the generated editProject set less the document name (FR-035) and the two dates with their own commits.
type InfoColumn = Exclude<keyof NonNullable<Extract<DocumentCommand, { readonly type: 'editProject'; readonly set?: object }>['set']>, 'title' | 'startDate' | 'statusDate'>

const IS_INFO_COLUMN: Readonly<Record<InfoColumn, true>> = {
  name: true, subject: true, category: true, company: true, manager: true, author: true, revision: true,
}

/** @purity pure */
function isInfoColumn(column: string): column is InfoColumn {
  return Object.hasOwn(IS_INFO_COLUMN, column)
}

// Spec: IMPS-2010, CM-104, PF-1, PF-2, PF-3, PF-4, PF-5, PF-6, PF-7
// Why: an emptied text field clears its column (IMPS-2010); a typed revision that is no number writes nothing.
/** @purity pure */
function commandFromInfoColumn(column: InfoColumn, text: string): readonly DocumentCommand[] {
  const typed = column === 'revision' ? settledNumber(text) : settledText(text)
  if (typed === undefined) return []
  if (typed === null) return [{ type: 'editProject', clear: [`/${column}`] }]
  return [{ type: 'editProject', set: { [column]: typed } }]
}

// Spec: IMPS-2010, CM-104, PF-8
// Why: an emptied project start returns to its old value (IMPS-2010), so nothing is written.
/** @purity pure */
function commandsFromStartDate(text: string, context: InputContext): readonly DocumentCommand[] {
  const typed = typedDataWallTextOf(text, context)
  const date = settledDay(typed, (day) => textOfStartSide(day, projectOf(scheduleDataOf(context)), false))
  return date === undefined || date === null ? [] : [{ type: 'editProject', set: { startDate: date } }]
}

// Spec: IMPS-312
// Why: an emptied name is handed on as the empty string, which CM-104 refuses (IMPS-312), so the name it started
// with stays and the refusal is told; clearing the key would accept the empty field as "no name".
/** @purity pure */
function commandFromProjectColumn(column: string, text: string, context: InputContext): readonly DocumentCommand[] {
  if (column === 'statusDate') return commandsFromStatusDate(text, context)
  if (column === 'startDate') return commandsFromStartDate(text, context)
  if (isInfoColumn(column)) return commandFromInfoColumn(column, text)
  if (column !== 'title') return []
  return [{ type: 'editProject', set: { title: settledText(text) ?? '' } }]
}

type FitSpanColumn = 'fitSpanStart' | 'fitSpanFinish'

/** @purity pure */
function fitSpanTextOf(commit: FieldCommit, side: FitSpanColumn, settings: DocumentSettings): string {
  const isSide = (key: FieldCommit['key']): boolean => key.holder === 'documentSettings' && key.column === side
  const entrance = commit.entrances?.find((one) => isSide(one.key))
  if (entrance !== undefined) return entrance.text
  if (isSide(commit.key)) return commit.text
  const range = settings.fitDayRange
  if (range?.type !== 'fixed') return ''
  return side === 'fitSpanStart' ? range.firstDay : range.lastDay
}

// Spec: FX-1, FX-5, CM-111, UN-13
// Why: one settle of the row is one command (DFC-2223); an emptied end clears the span (JDG-1626).
// Why: the beta range holds days only while fixed (CR-851), so a typed span writes it fixed.
/** @purity pure */
function commandsFromFitSpan(commit: FieldCommit, settings: DocumentSettings): readonly DocumentCommand[] {
  const start = dayOf(settledText(fitSpanTextOf(commit, 'fitSpanStart', settings)))
  const finish = dayOf(settledText(fitSpanTextOf(commit, 'fitSpanFinish', settings)))
  const isEmptied = [fitSpanTextOf(commit, 'fitSpanStart', settings), fitSpanTextOf(commit, 'fitSpanFinish', settings)]
    .some((one) => settledText(one) === null)
  if (isEmptied) return [{ type: 'editDocumentSettings', clear: ['/fitDayRange'] }]
  if (start === null || finish === null) return []
  return [fixedFitDayRangeWrite(start, finish)]
}

/** @purity pure */
function fixedFitDayRangeWrite(start: CalendarDay, finish: CalendarDay): DocumentCommand {
  return {
    type: 'editDocumentSettings',
    set: { fitDayRange: { type: 'fixed', firstDay: dayTextOf(start), lastDay: dayTextOf(finish) } },
  }
}

// Spec: CM-111, FX-4
// Why: fixing keeps the span already stored, else the span drawn now (the old setFitSpanFixed shownStart / shownFinish).
/** @purity pure */
function commandsFromFitSpanFixed(text: string, context: InputContext): readonly DocumentCommand[] {
  if (!settledTruth(text)) return [{ type: 'editDocumentSettings', clear: ['/fitDayRange'] }]
  if (settingsOf(context.document).fitDayRange?.type === 'fixed') return []
  return commandsFromShownSpanCopy(context)
}

/** @purity pure */
function commandsFromShownSpanCopy(context: InputContext): readonly DocumentCommand[] {
  const shown = shownSpanOf(context.layout, context.regions.taskGroupLanes)
  return shown === null ? [] : [fixedFitDayRangeWrite(shown.start, shown.finish)]
}

const TASK_GROUP_TITLE_WIDTH_FLOOR = SETTINGS_CONSTANTS.taskGroupTitleIndentPx * SETTINGS_CONSTANTS.maxGroupDepth

// Spec: WF-2, CM-111
// Why: a value below S-79's floor or not whole writes nothing, so the field goes back to the stored width.
/** @purity pure */
function commandsFromTaskGroupTitleWidth(text: string): readonly DocumentCommand[] {
  const width = settledNumber(text)
  if (width === undefined || width === null || !Number.isInteger(width) || width < TASK_GROUP_TITLE_WIDTH_FLOOR) return []
  return [{ type: 'editDocumentSettings', set: { taskGroupPanelWidthPx: width } }]
}

// Spec: FO-13, CM-111, FR-016, FR-158, IMPS-1465
/** @purity pure */
function commandsFromShowsTimeOfDay(text: string, context: InputContext): readonly DocumentCommand[] {
  const isTimeOfDayVisible = settledTruth(text)
  const set: DocumentCommand = { type: 'editDocumentSettings', set: { isTimeOfDayVisible } }
  const stored = storedZoomOf(settingsOf(context.document))
  const ceiling = isTimeOfDayVisible ? null : zoomXCeiling(context, false)
  if (ceiling === null || stored.x <= ceiling) return [set]
  return [set, ...zoomSetOf(ceiling, stored.y)]
}

// Spec: IMPS-1239, IMPS-1242
/** @purity pure */
function commandFromDocumentSettingsColumn(
  column: string,
  commit: FieldCommit,
  context: InputContext,
): readonly DocumentCommand[] {
  const text = commit.text
  const settings = settingsOf(context.document)
  if (column === 'fitSpanStart' && text === FIT_SPAN_COPY_TEXT) return commandsFromShownSpanCopy(context)
  if (column === 'fitSpanStart' || column === 'fitSpanFinish') return commandsFromFitSpan(commit, settings)
  if (column === 'isFitSpanFixed') return commandsFromFitSpanFixed(text, context)
  if (column === 'isTaskGroupPanelWidthFixed') {
    return [{ type: 'editDocumentSettings', set: { isTaskGroupPanelWidthFixed: settledTruth(text) } }]
  }
  if (column === 'isTimeOfDayVisible') return commandsFromShowsTimeOfDay(text, context)
  if (column === 'displayTimeZones') return commandsFromDisplayTimeZone(text, settings)
  if (column === 'taskGroupPanelWidthPx') return commandsFromTaskGroupTitleWidth(text)
  if (column === 'themeHue') return commandFromThemeHue(text)
  if (column === 'parentTaskProgressToleranceWorkingDays') return commandFromParentTaskProgressTolerance(text)
  return commandFromSteppedSetting(column, text)
}

// Spec: FR-039, CM-111, S-234, S-70
/** @purity pure */
function commandFromSteppedSetting(column: string, text: string): readonly DocumentCommand[] {
  if (column === 'displayScale') {
    const displayScaleRatio = DISPLAY_SCALE_STEPS.find((step) => String(step) === text)
    return displayScaleRatio === undefined ? [] : [{ type: 'editDocumentSettings', set: { displayScaleRatio } }]
  }
  if (column !== 'fontSizeStep') return []
  const fontSizePreset = FONT_SIZE_PRESETS.find((step) => step === text)
  return fontSizePreset === undefined ? [] : [{ type: 'editDocumentSettings', set: { fontSizePreset } }]
}

// Why: in step order; nextFontSizeStep of input-command-translator.ts steps through it.
export const FONT_SIZE_PRESETS: readonly NonNullable<DocumentSettings['fontSizePreset']>[] = ['small', 'medium', 'large']

const UNASSIGN_TOKEN = '-'

// Spec: AS-8
/** @purity pure */
function resourceUidOfName(schedule: ScheduleData, name: string): number | null {
  let found: number | null = null
  for (const resource of (schedule.resources ?? [])) {
    if (resource.name !== name) continue
    if (found === null || resource.uid < found) found = resource.uid
  }
  return found
}

// Spec: AS-9
/** @purity pure */
function resourceUidOfChoice(schedule: ScheduleData, text: string): number | null {
  const uid = Number(text)
  if (!Number.isInteger(uid)) return null
  // Trap: ask the roster: a uid gone since the list was drawn writes nothing.
  return (schedule.resources ?? []).some((one) => one.uid === uid) ? uid : null
}

// Spec: AS-5, AS-8
/** @purity pure */
function resourceUidOfCommit(schedule: ScheduleData, text: string, pick: FieldCommit['pick']): number | null {
  return pick === 'candidate' ? resourceUidOfChoice(schedule, text) : resourceUidOfName(schedule, text)
}

// Spec: AS-5, AS-10, AS-13, IC-125, IC-126, IMPS-203
// Why: one undo step; check-all seats the named people not yet seated, after the seated, so the primary stays.
/** @purity pure */
function commandsFromAssigneeList(
  schedule: ScheduleData,
  taskUid: number,
  onTask: ReadonlySet<number | undefined>,
  text: string,
  pick: 'all' | 'none',
): readonly DocumentCommand[] {
  const known = text
    .split(ASSIGNEE_LIST_SEPARATOR)
    .map((one) => resourceUidOfChoice(schedule, one))
    .filter((uid): uid is number => uid !== null)
  if (pick === 'none') {
    return known
      .filter((uid) => onTask.has(uid))
      .map((resourceUid): DocumentCommand => ({ type: 'deleteAssignment', taskUid, resourceUid }))
  }
  return [...new Set(known)]
    .filter((uid) => !onTask.has(uid))
    .map((resourceUid): DocumentCommand => ({ type: 'createAssignment', taskUid, resourceUid }))
}

// Spec: AS-3, AS-5, AS-7, AS-8, AS-9, AS-10, AS-12, T-225, AS-4, IMPS-192, IMPS-202
/** @purity pure */
function commandsFromAssigneeField(
  schedule: ScheduleData,
  taskUid: number,
  seatedUid: number | null,
  text: string,
  pick: FieldCommit['pick'],
): readonly DocumentCommand[] {
  const onTask = new Set<number | undefined>(
    (schedule.assignments ?? []).filter((one) => one.taskUid === taskUid).map((one) => one.resourceUid),
  )
  if (pick === 'all' || pick === 'none') return commandsFromAssigneeList(schedule, taskUid, onTask, text, pick)
  const settled = settledText(text)
  // Trap: a line drawn before its person was taken off (UN-15) must write nothing: CM-45 refuses
  // a pair not held, and AG-3 then throws the whole bundle away.
  if (settled === null || (seatedUid !== null && !onTask.has(seatedUid))) return []
  const unseat: readonly DocumentCommand[] =
    seatedUid === null ? [] : [{ type: 'deleteAssignment', taskUid, resourceUid: seatedUid }]
  if (settled === UNASSIGN_TOKEN) return unseat

  const held = pick === 'add' ? null : resourceUidOfCommit(schedule, settled, pick)
  if (held !== null) {
    return onTask.has(held) ? [] : [{ type: 'createAssignment', taskUid, resourceUid: held }, ...unseat]
  }
  if (pick !== 'add') return []

  return [
    { type: 'createResource', name: settled },
    {
      type: 'createAssignment',
      taskUid,
      // Trap: read before the bundle runs; it names the resource CM-40 makes only while nothing
      // ahead of CM-44 in this bundle but CM-40 issues a uid.
      resourceUid: nextIssuedUid(schedule),
    },
    ...unseat,
  ]
}

// Spec: T-016, PR-3
/** @purity pure */
function commandFromTaskField(schedule: ScheduleData, uid: number, column: string, text: string,
                             isTimeOfDayVisible: boolean): readonly DocumentCommand[] {
  const task = taskByUid(schedule, uid)
  if (task === null) return []
  const project = projectOf(schedule)
  const milestoneDay = task.milestone === true ? commandFromMilestoneDay(task, column, text, project) : null
  return milestoneDay ?? commandFromTaskColumn(schedule, task, column, text, isTimeOfDayVisible)
}

// Spec: PI-18, T-016
/** @purity pure */
export function commandFromFieldCommit(
  commit: FieldCommit,
  context: InputContext,
): readonly DocumentCommand[] {
  const schedule = scheduleDataOf(context)
  const dark = context.screen.themePreference === 'dark'
  // Why: the column is the key the panel drew, not worked out again here: the selection may
  // have changed between drawing and commit.
  const key = commit.key

  switch (key.holder) {
    case 'task':
      return commandFromTaskField(schedule, key.uid, key.column, dataWallTextOf(commit.text, key.column, context),
        settingOr(settingsOf(context.document), 'isTimeOfDayVisible'))
    case 'taskStyle': {
      const task = taskByUid(schedule, key.uid)
      return task === null ? [] : commandFromVisualColumn(task, key.column, commit.text, dark)
    }
    case 'taskGroup': {
      const group = (schedule.taskGroups ?? []).find((held) => held.id === key.taskGroupId)
      const text = key.column === MIN_HEIGHT_COLUMN ? minHeightTextOf(commit.text, key.taskGroupId, context) : commit.text
      return group === undefined || text === null ? [] : commandFromGroupColumn(group, key.column, text, dark)
    }
    case 'commentBox':
    case 'highlightBox':
      return commandFromBoxColumn(schedule, key, commit.text, dark)
    case 'dependency':
      return commandFromDependencyField(key, commit.text, context)
    case 'assignment':
      return taskByUid(schedule, key.taskUid) === null
        ? []
        : commandsFromAssigneeField(schedule, key.taskUid, key.resourceUid, commit.text, commit.pick)
    case 'project':
      return commandFromProjectColumn(key.column, commit.text, context)
    case 'documentSettings':
      return commandFromDocumentSettingsColumn(key.column, commit, context)
    default:
      return []
  }
}

// Spec: TX-3, FR-156, S-574
// Why: the panel shows a Task's date-time in the view base (properties-panel.ts), so a typed one goes back to the data's clock.
/** @purity pure */
function dataWallTextOf(text: string, column: string, context: InputContext): string {
  return (DATE_COLUMNS.Task as readonly string[]).includes(column) ? typedDataWallTextOf(text, context) : text
}

// Spec: TX-3, FR-156, FR-046, IMPS-535, IMPS-1605
/** @purity pure */
function typedDataWallTextOf(text: string, context: InputContext): string {
  const settings = settingsOf(context.document)
  const instant = settingOr(settings, 'isTimeOfDayVisible') ? typedInstantOf(text.trim()) : null
  const data = scheduleDataZoneKeyOf(scheduleDataOf(context))
  const view = viewTimeZoneInEffectOf(data, settings.viewTimeZone)
  if (instant === null || view === data) return text
  return textOfInstant(dataWallOfViewWall(zoneClockOf(data), zoneClockOf(view), instant))
}

type AdditionalTimeZone = NonNullable<DocumentSettings['additionalTimeZones']>[number]

// Spec: T-376, S-575
// Why: the field speaks roster keys ('UTC+09:00 DST'); the offset is the six characters after 'UTC', proven by the round trip.
/** @purity pure */
function additionalTimeZoneOf(key: string): AdditionalTimeZone | null {
  if (!isTimeZoneKey(key)) return null
  const zone = {
    utcOffset: key.slice(UTC_PREFIX_LENGTH, UTC_PREFIX_LENGTH + UTC_OFFSET_LENGTH),
    zoneNameType: timeZoneRowOf(key)?.isDaylight === true ? 'daylight' : 'standard',
  } as const
  return timeZoneKeyOf(zone) === key ? (zone as AdditionalTimeZone) : null
}

const UTC_PREFIX_LENGTH = 'UTC'.length
const UTC_OFFSET_LENGTH = '+09:00'.length

// Spec: FO-15, CM-111, S-575
/** @purity pure */
function commandsFromDisplayTimeZone(text: string, settings: DocumentSettings): readonly DocumentCommand[] {
  const at = text.indexOf(DISPLAY_TIME_ZONE_SLOT_SEPARATOR)
  const slot = Number(text.slice(0, at))
  if (at < 0 || !Number.isInteger(slot)) return []
  const held = settings.additionalTimeZones ?? []
  const slots = [0, 1, 2, 3].map(/** @purity pure */ (one) => {
    const zone = held[one]
    return zone === undefined ? '' : timeZoneKeyOf(zone)
  })
  slots[slot] = text.slice(at + 1)
  const zones = slots.flatMap((one) => additionalTimeZoneOf(one) ?? [])
  if (zones.length === 0) return [{ type: 'editDocumentSettings', clear: ['/additionalTimeZones'] }]
  return [{ type: 'editDocumentSettings', set: { additionalTimeZones: zones } }]
}
