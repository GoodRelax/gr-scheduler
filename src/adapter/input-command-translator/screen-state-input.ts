// File: InputCommandTranslator: the screen-value event of an input or a settled field (T-280, IN-4 of table T-028, T-023b).
// @unit      UF-102  (docs/spec/05-07-design.md, table T-075)
// @component InputCommandTranslator, layer Adapter (table T-062)
// @purity    pure

import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import type { RememberedActual } from '../../entity/document-model/screen-state/screen-state'
import {
  compareDays,
  dayOf,
  instantOnSideReader,
  startSideOf,
  taskByUid,
  textOfDay,
  textOfInstant,
  viewTimeZoneInEffectOf,
  scheduleDataZoneKeyOf,
  type CalendarDay,
  type ScheduleData,
  type Task,
} from '../../entity/document-model/schedule/schedule'
import { snapMinutesOf } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import {
  calendarDraftOf,
  withExceptionAdded,
  withExceptionDayTyped,
  withExceptionDeleted,
  withExceptionKindToggled,
  withExceptionNameTyped,
  withRangeAdded,
  withRangeDeleted,
  withRangeTimeTyped,
  withWeekdayToggled,
  withWeekStart,
  type ScreenValuesEvent,
  type SessionEvent,
} from '../../use-case/advance-screen-session/advance-screen-session'
import { switchTaskToNextProgressStatus } from '../../use-case/edit-document/edit-document'
import { UI_PART_NAMES, type FieldCommit, type ScreenPart } from '../screen-renderer/screen-renderer'
import type {
  HumanInput,
  KeyInput,
  PointerInput,
} from './input-source'
import {
  screenEventFromDualCursorEntry,
  screenEventFromDualCursorPress,
} from './dual-cursor-input'
import { screenEventFromPanelDivider } from './frame-drags'
import {
  ENTRY,
  KEY,
  armedByEntry,
  grabTaskGroupOf,
  guideCursorModeOfEntry,
  hasDraggedPastThreshold,
  isCombo,
  isOnTaskGroupLanes,
  isSingleCharacterKey,
  isSwallowedSecondPress,
  isTypedIntoSearchWord,
  pressedRowOf,
  rememberedActualIn,
  type InputContext,
  settingsOf,
  scheduleDataOf,
} from './input-command-translator'

const HELP_WINDOW = 'Help Window'

const EXPORT_CHOOSER_ROW = 'U-54'

// Trap: never an open surface's name; the drawing side would draw the panel as a modal.
const PROPERTIES_PANEL = 'Properties Panel'

// Why: windows, not open surfaces (T-335, U-64, S-99g, WC-11): IC-52 on one closes that window, never the surface.
const SEARCH_WINDOW = 'Search Window'
const DELAY_DIAGNOSIS_REPORT = 'Delay Diagnosis Report'
const RESOURCE_LIST = UI_PART_NAMES['U-49']
const HOLIDAY_SETTINGS = UI_PART_NAMES['U-65']

type WindowEvents = readonly [ScreenValuesEvent, ScreenValuesEvent, ScreenValuesEvent | null]

// Why: the help's IC-52 stays surfaceCloseAsked (IC-52 of table T-109); the shell answers the other windows' title entries.
const WINDOW_EVENTS: Readonly<Record<string, WindowEvents>> = {
  [HELP_WINDOW]: [{ type: 'helpMinimizeToggled' }, { type: 'helpMaximizeToggled' }, null],
  [SEARCH_WINDOW]: [{ type: 'searchWindowMinimizeToggled' }, { type: 'searchWindowMaximizeToggled' }, { type: 'searchWindowClosePressed' }],
}

const SEARCH_ENTRY_PRESSED: ScreenValuesEvent = { type: 'searchEntryPressed' }

const PALETTE_TOGGLED: ScreenValuesEvent = { type: 'paletteToggled' }

const WATERMARK_ENTRY_PRESSED: ScreenValuesEvent = { type: 'watermarkEntryPressed' }

const SURFACE_CLOSE_ASKED: ScreenValuesEvent = { type: 'surfaceCloseAsked', target: 'surface' }

const HELP_CLOSE_ASKED: ScreenValuesEvent = { type: 'surfaceCloseAsked', target: 'helpWindow' }

const HELP_ENTRY_PRESSED: ScreenValuesEvent = { type: 'helpEntryPressed' }

const FULL_SCREEN_ENTRY_PRESSED: ScreenValuesEvent = { type: 'fullScreenEntryPressed' }

type CalendarDraft = Extract<ScreenValuesEvent, { readonly type: 'calendarDraftEdited' }>['calendarDraft']

const CALENDAR_APPLY_ENTRY_PRESSED: ScreenValuesEvent = { type: 'calendarApplyEntryPressed' }

const BASE_CHANGE_CANCEL_PRESSED: ScreenValuesEvent = { type: 'baseChangeCancelPressed' }

const TIME_SHIFT_ENTRY_PRESSED: ScreenValuesEvent = { type: 'timeShiftEntryPressed' }

const WHOLE_SCHEDULE_SHIFT_ENTRY_PRESSED: ScreenValuesEvent = { type: 'wholeScheduleShiftEntryPressed' }

const UNREADABLE_DAY_TOLD: SessionEvent = { type: 'notificationRaised', reason: 'RS-87', affectedCount: null, callerName: null, fieldName: null, characterLimit: null }

const EARLIEST_ACCEPTED_DAY = dayOf(SETTINGS_CONSTANTS.importMinDate)
const LATEST_ACCEPTED_DAY = dayOf(SETTINGS_CONSTANTS.importMaxDate)

// Why: hours and minutes with a sign (FR-157, CM-98): `-16`, `+1:30`, `-0:45`; anything else settles nothing.
const TIME_SHIFT_AMOUNT = /^([+-]?)(\d{1,5})(?::([0-5]\d))?$/

const MINUTES_PER_HOUR = 60

const DAY_KEY_LENGTH = 10

/** @purity pure */
function surfaceEntered(surfaceName: string): ScreenValuesEvent {
  return { type: 'surfaceEntryPressed', surfaceName }
}

// Why: untouched, the first edit starts from the document's calendar; calendarDraftEdited carries the whole draft (T-280).
/** @purity pure */
function heldCalendarDraftOf(context: InputContext): CalendarDraft {
  const held = context.screen.currentCalendarDraftState
  return held.kind === 'drafted' ? held.calendarDraft : calendarDraftOf(scheduleDataOf(context))
}

// Why: an edit that leaves the draft as it is moves nothing (calendar-draft.ts hands the same draft back).
/** @purity pure */
function calendarDraftEdited(context: InputContext, edit: (draft: CalendarDraft) => CalendarDraft): ScreenValuesEvent | null {
  const before = heldCalendarDraftOf(context)
  const after = edit(before)
  return after === before ? null : { type: 'calendarDraftEdited', calendarDraft: after }
}

// Why: the drawn row names its place in the draft's list; the beta Exception has no ordinal (CR-851), so the draft's
// edits find an exception by that place.
/** @purity pure */
function exceptionEdited(
  context: InputContext,
  index: number,
  edit: (draft: CalendarDraft, index: number) => CalendarDraft,
): ScreenValuesEvent | null {
  return calendarDraftEdited(context, (draft) => (draft.exceptions[index] === undefined ? draft : edit(draft, index)))
}

/** @purity pure */
function exceptionAdded(context: InputContext): ScreenValuesEvent | null {
  const today = dayOf(context.today)
  if (today === null) return null
  return calendarDraftEdited(context, (draft) => withExceptionAdded(draft, scheduleDataOf(context), today))
}

// Why: the entrances of one row: IC-133's place is the weekday's AT-73 code, the others' the row's place in the draft.
/** @purity pure */
function holidayRowEntryEventOf(entry: string, at: number, context: InputContext): ScreenValuesEvent | null {
  switch (entry) {
    case ENTRY.holidayWeekday:
      return calendarDraftEdited(context, (draft) => withWeekdayToggled(draft, at))
    case ENTRY.holidayRangeDelete:
      return calendarDraftEdited(context, (draft) => withRangeDeleted(draft, at))
    case ENTRY.holidayExceptionDelete:
      return exceptionEdited(context, at, withExceptionDeleted)
    case ENTRY.holidayExceptionWorking:
      return exceptionEdited(context, at, withExceptionKindToggled)
    default:
      return null
  }
}

// Spec: IMPS-727
/** @purity pure */
function holidaySettingsEventOf(on: ScreenPart, context: InputContext): ScreenValuesEvent | null {
  switch (on.entry) {
    case ENTRY.holidayApply:
      return CALENDAR_APPLY_ENTRY_PRESSED
    case ENTRY.holidayRangeAdd:
      return calendarDraftEdited(context, withRangeAdded)
    case ENTRY.holidayExceptionAdd:
      return exceptionAdded(context)
    default:
      break
  }
  const target = on.holidaySettingsTarget ?? ''
  const at = target === '' ? Number.NaN : Number(target)
  return on.entry === null || !Number.isInteger(at) ? null : holidayRowEntryEventOf(on.entry, at, context)
}

// Spec: IMPS-1891, IMPS-1809
/** @purity pure */
function screenEventFromEntry(entry: string, context: InputContext): ScreenValuesEvent | null {
  switch (entry) {
    case ENTRY.palette:
      return PALETTE_TOGGLED
    case ENTRY.help:
      return HELP_ENTRY_PRESSED
    case ENTRY.fullScreen:
      return FULL_SCREEN_ENTRY_PRESSED
    case ENTRY.dualCursor:
      // Why: the machine drops the arm only when the press raises the mode (T-280, PND-313); one with no day keeps it.
      return screenEventFromDualCursorEntry(context)
    case ENTRY.themePreference:
      return themeTurned(context)
    case ENTRY.watermark:
      return WATERMARK_ENTRY_PRESSED
    case ENTRY.exportChooser:
      return surfaceEntered(EXPORT_CHOOSER_ROW)
    case ENTRY.closeSurface:
      return surfaceCloseOf(context.pressed?.on?.part ?? null)
    default:
      return guideCursorOrArmEntryEventOf(entry)
  }
}

// Spec: IMPS-1891
/** @purity pure */
function guideCursorOrArmEntryEventOf(entry: string): ScreenValuesEvent | null {
  const guideCursor = guideCursorModeOfEntry(entry)
  if (guideCursor !== null) return { type: 'guideCursorEntryPressed', guideCursor }
  const armed = armedByEntry(entry)
  if (armed === null) return null
  return {
    type: 'armEntryPressed',
    armKind: armed.kind,
    shapeKind: armed.kind === 'taskShapeArmed' ? armed.shapeKind : null,
    glyph: armed.kind === 'milestoneShapeArmed' ? armed.glyph : null,
  }
}

/** @purity pure */
function surfaceCloseOf(part: string | null): ScreenValuesEvent | null {
  if (part === PROPERTIES_PANEL || part === DELAY_DIAGNOSIS_REPORT || part === RESOURCE_LIST || part === HOLIDAY_SETTINGS) return null
  return part === HELP_WINDOW ? HELP_CLOSE_ASKED : SURFACE_CLOSE_ASKED
}

// Spec: IC-117, WB-7, SV-14
/** @purity pure */
function windowEventOf(entry: string, part: string): ScreenValuesEvent | null {
  if (entry === ENTRY.search) return SEARCH_ENTRY_PRESSED
  const events = WINDOW_EVENTS[part]
  if (events === undefined) return null
  const [minimized, maximized, closed] = events
  if (entry === ENTRY.windowMinimize) return minimized
  if (entry === ENTRY.windowMaximize || entry === ENTRY.windowRestore) return maximized
  return entry === ENTRY.closeSurface ? closed : null
}

/** @purity pure */
function themeTurned(context: InputContext): ScreenValuesEvent {
  const isDarkNow = context.screen.themePreference === 'dark'
  return { type: 'themePreferenceChosen', themePreference: isDarkNow ? 'light' : 'dark' }
}

// Spec: PTD-2, DC-2, T-280
// Trap: judge PTD-2 as pointerAssignment does; a looser test places a date from a press it leaves unassigned.
/** @purity pure */
function screenEventAfterChartPress(input: PointerInput, context: InputContext): ScreenValuesEvent | null {
  const press = context.pressed
  if (press === null) return null
  const isChartPress = press.hit !== null || isOnTaskGroupLanes(context, press.at.x, press.at.y)
  if (isChartPress && pressedRowOf(press, context) === 'PTD-2') {
    return screenEventFromDualCursorPress(press, context)
  }
  return screenEventAfterMarkerPress(input, context)
}

/** @purity pure */
function markerTaskUidOf(context: InputContext): number | null {
  const hit = context.pressed?.hit ?? null
  if (hit === null || grabTaskGroupOf(hit) !== 'GA-18' || hit.item.kind !== 'task') return null
  return hit.item.taskUid
}

// Spec: PE-8, PE-10, IMPS-2340
/** @purity pure */
function markerReleasedOf(input: PointerInput, context: InputContext): number | null {
  const press = context.pressed
  const uid = markerTaskUidOf(context)
  if (uid === null || press === null || isSwallowedSecondPress(press, input, context)) return null
  return hasDraggedPastThreshold(press, input) ? null : uid
}

// Spec: RW-1, RW-14, RW-19, PE-8, PE-10, IMPS-622
/** @purity pure */
function isDiagnosisRowAskedFor(taskUid: number, context: InputContext): boolean {
  const report = context.delayDiagnosisReport
  if (report == null || report.markedRowTaskUid === taskUid) return false
  return context.diagnosisMarkedTaskUids?.has(taskUid) === true
}

// Spec: T-109
// Why: a release is a pointer coming up; what settles on release reads no other input.
/** @purity pure */
export function isPointerRelease(input: HumanInput): input is PointerInput {
  return input.kind === 'pointer' && input.phase === 'up'
}

/** @purity pure */
function isMarkerReleaseIn(input: PointerInput, context: InputContext): boolean {
  const press = context.pressed
  return input.phase === 'up' && press !== null && press.on === null && pressedRowOf(press, context) !== 'PTD-2'
}

// Spec: RW-19, PE-8, PE-10, GA-18, PTD-2
/** @purity pure */
export function diagnosisRowAskedOf(input: HumanInput, context: InputContext): number | null {
  if (input.kind !== 'pointer' || !isMarkerReleaseIn(input, context)) return null
  const uid = markerReleasedOf(input, context)
  return uid !== null && isDiagnosisRowAskedFor(uid, context) ? uid : null
}

// Spec: FR-130, PE-8, PE-10, RW-19, IMPS-561, IMPS-2072
/** @purity pure */
export function markerOperatedTaskUidOf(input: HumanInput, context: InputContext): number | null {
  const press = context.pressed
  const uid = markerTaskUidOf(context)
  if (input.kind !== 'pointer' || !isMarkerReleaseIn(input, context) || press === null || uid === null) return null
  if (isSwallowedSecondPress(press, input, context)) return null
  if (hasDraggedPastThreshold(press, input)) return press.hit?.isPulled === true ? null : uid
  return isDiagnosisRowAskedFor(uid, context) ? null : uid
}

// Spec: PV-4, PV-5, T-280, IMPS-432
/** @purity pure */
function screenEventAfterMarkerPress(
  input: PointerInput,
  context: InputContext,
): ScreenValuesEvent | null {
  const uid = markerReleasedOf(input, context)
  if (uid === null || isDiagnosisRowAskedFor(uid, context)) return null
  const task = taskByUid(scheduleDataOf(context), uid)
  if (task === null) return null
  const remembered = rememberedActualIn(context, uid)
  const snapAt = snapMinutesOf(context.layout.pxPerDay, settingsOf(context.document))
  const turned = switchTaskToNextProgressStatus(task, remembered, {
    startSide: task.start,
    floorDay: task.start,
    milestone: task.milestone === true,
  })
  return {
    type: 'progressMarkerPressed',
    taskUid: uid,
    rememberedActual: turned.remembered,
    writes: [
      remembered === null
        ? { type: 'switchTaskToNextProgressStatus', taskUid: uid, snapMinutes: snapAt }
        : { type: 'switchTaskToNextProgressStatus', taskUid: uid, actualToRestore: inCommandForm(remembered, task, context.document.scheduleData), snapMinutes: snapAt },
    ],
  }
}

// Spec: CM-15, JDG-3261, IMPS-766, IMPS-767, WT-5
// Why: a file may hold another readable form (a zone, no seconds, a date alone); the command takes the GRS JSON form only,
// so a date alone takes the time of its side, never midnight.
/** @purity pure */
export function inCommandForm(remembered: RememberedActual, task: Task, schedule: ScheduleData): RememberedActual {
  const onSide = instantOnSideReader(schedule)
  return (['actualStart', 'actualStop', 'actualFinish'] as const).reduce<RememberedActual>(/** @purity pure */ (formed, column) => {
    const text = formed[column]
    const instant = text === undefined ? null : onSide(text, column === 'actualStart' ? startSideOf(task) : 'finish')
    return instant === null ? formed : { ...formed, [column]: textOfInstant(instant) }
  }, remembered)
}

// Spec: SK-12, SK-15, SK-24, IN-5a, T-280, PI-18, IMPS-1874, SK-13, SK-14, IMPS-812, IMPS-818
/** @purity pure */
function screenEventFromKey(input: KeyInput, context: InputContext): ScreenValuesEvent | null {
  if (isCombo(input.modifiers, true, true, false) && input.key === KEY.e) {
    return surfaceEntered(EXPORT_CHOOSER_ROW)
  }
  const isCtrlOnly = isCombo(input.modifiers, true, false, false)
  if (isCtrlOnly && input.key === KEY.f) return SEARCH_ENTRY_PRESSED
  if (!isCombo(input.modifiers, false, false, false)) return null
  const isFieldTaking = context.isTextEntryUnsettled || context.isTextFieldFocusWanted === true
  if (isFieldTaking && isSingleCharacterKey(input.key)) return null
  if (input.key === KEY.f1) return HELP_ENTRY_PRESSED
  if (input.key === KEY.f11) return FULL_SCREEN_ENTRY_PRESSED
  if (input.key === KEY.p) return PALETTE_TOGGLED
  return null
}

// Spec: T-280, IN-4, T-283
/** @purity pure */
export function screenEventFromInput(
  input: HumanInput,
  context: InputContext,
): ScreenValuesEvent | null {
  if (isTypedIntoSearchWord(input, context)) return null
  if (input.kind === 'key') return screenEventFromKey(input, context)
  if (!isPointerRelease(input)) return null
  const on = context.pressed === null ? null : context.pressed.on
  if (on?.isImportReportDismiss === true) return SURFACE_CLOSE_ASKED
  if (on === null) return screenEventAfterChartPress(input, context)
  const press = context.pressed
  if (on.dividerPanel === 'propertiesPanel' && press !== null) {
    return screenEventFromPanelDivider(input, press, context)
  }
  if (on.entry === null) return null
  return windowEventOf(on.entry, on.part) ?? holidaySettingsEventOf(on, context) ?? screenEventFromEntry(on.entry, context)
}

type DraftKey<Holder extends string> = Extract<FieldCommit['key'], { readonly holder: Holder }>

// Spec: FO-14, FR-156, S-574, AT-157, T-280, IMPS-743
// Why: the guard isOtherThanShownBase reads the shown base (S-574, else AT-157) here, where the document is at hand.
/** @purity pure */
function scheduleDataTimeZoneDraftEventOf(
  column: DraftKey<'scheduleDataTimeZoneDraft'>['column'],
  text: string,
  context: InputContext,
): ScreenValuesEvent | null {
  if (column === 'cancel') return BASE_CHANGE_CANCEL_PRESSED
  if (column === 'keepGlobalTime' || column === 'keepLocalTime') return { type: 'baseChangeEntryPressed', chosenWay: column }
  if (text === '') return null
  const shownBase = viewTimeZoneInEffectOf(
    scheduleDataZoneKeyOf(scheduleDataOf(context)),
    settingsOf(context.document).viewTimeZone,
  )
  return { type: 'baseTimeZoneChosen', chosenRegion: text, isOtherThanShownBase: text !== shownBase }
}

// Spec: FO-16, FR-157, IC-162, CM-98, T-280
/** @purity pure */
function timeShiftDraftEventOf(column: DraftKey<'timeShift'>['column'], text: string): ScreenValuesEvent | null {
  if (column === 'entry') return TIME_SHIFT_ENTRY_PRESSED
  const held = text.trim()
  const hit = held === '' ? null : TIME_SHIFT_AMOUNT.exec(held)
  if (held !== '' && hit === null) return null
  const size = hit === null ? 0 : Number(hit[2]) * MINUTES_PER_HOUR + Number(hit[3] ?? 0)
  return { type: 'timeShiftAmountSettled', shiftMinutes: hit?.[1] === '-' ? -size : size }
}

// Spec: WC-4, IV-14, T-214, RS-87
/** @purity pure */
function acceptedDayOf(text: string): CalendarDay | null {
  const day = dayOf(text.trim())
  if (day === null || EARLIEST_ACCEPTED_DAY === null || LATEST_ACCEPTED_DAY === null) return null
  return compareDays(day, EARLIEST_ACCEPTED_DAY) < 0 || compareDays(day, LATEST_ACCEPTED_DAY) > 0 ? null : day
}

// Spec: FO-17, FR-159, WH-2, WH-12, RS-87, T-280
// Why: an emptied field settles an empty date; a day outside table T-214 or an unreadable text tells RS-87 and holds nothing.
/** @purity pure */
function wholeScheduleShiftDraftEventOf(column: DraftKey<'wholeScheduleShift'>['column'], text: string): SessionEvent | null {
  if (column === 'entry') return WHOLE_SCHEDULE_SHIFT_ENTRY_PRESSED
  if (text.trim() === '') return { type: 'wholeScheduleShiftDateSettled', newStartDate: '' }
  const day = acceptedDayOf(text)
  if (day === null) return UNREADABLE_DAY_TOLD
  return { type: 'wholeScheduleShiftDateSettled', newStartDate: textOfDay(day).slice(0, DAY_KEY_LENGTH) }
}

// Spec: WC-4, RS-87
/** @purity pure */
function exceptionDayEventOf(index: number, isFrom: boolean, text: string, context: InputContext): SessionEvent | null {
  const day = acceptedDayOf(text)
  if (day === null) return UNREADABLE_DAY_TOLD
  const side = isFrom ? 'start' : 'end'
  return exceptionEdited(context, index, (draft, ordinal) => withExceptionDayTyped(draft, ordinal, side, day))
}

// Spec: WC-3, WC-4, WC-8, IC-134, IC-165, IN-6, T-280
/** @purity pure */
function calendarDraftFieldEventOf(key: DraftKey<'calendarDraft'>, text: string, context: InputContext): SessionEvent | null {
  switch (key.column) {
    case 'weekStartDay': {
      const weekStartDay = Number(text)
      return Number.isInteger(weekStartDay) ? calendarDraftEdited(context, (draft) => withWeekStart(draft, weekStartDay)) : null
    }
    case 'fromTime':
    case 'toTime': {
      const side = key.column === 'fromTime' ? 'start' : 'end'
      return calendarDraftEdited(context, (draft) => withRangeTimeTyped(draft, key.index, side, text))
    }
    case 'name':
      return exceptionEdited(context, key.index, (draft, ordinal) => withExceptionNameTyped(draft, ordinal, text.trim()))
    default:
      return exceptionDayEventOf(key.index, key.column === 'fromDate', text, context)
  }
}

// Spec: FO-14, FO-16, FO-17, WC-3, WC-4, WC-8, T-280, IN-6
// Why: a screen draft's field settles into the screen values, or tells RS-87; null leaves it to commandFromFieldCommit.
/** @purity pure */
export function screenEventFromFieldCommit(commit: FieldCommit, context: InputContext): SessionEvent | null {
  const key = commit.key
  if (key.holder === 'scheduleDataTimeZoneDraft') return scheduleDataTimeZoneDraftEventOf(key.column, commit.text, context)
  if (key.holder === 'timeShift') return timeShiftDraftEventOf(key.column, commit.text)
  if (key.holder === 'wholeScheduleShift') return wholeScheduleShiftDraftEventOf(key.column, commit.text)
  if (key.holder === 'calendarDraft') return calendarDraftFieldEventOf(key, commit.text, context)
  return null
}
