// File: ScreenRenderer: the Properties Panel's document settings fields: the theme hue, the parent task progress tolerance, the fit span, the drawn widths, the status date, the document info, the stepped settings and the whole schedule shift (FR-159).
// @unit      UF-264   (docs/spec/05-07-design.md, table T-075)
// @component ScreenRenderer, layer Adapter (table T-062)
// @purity    pure

import {
  DISPLAY_SCALE_STEPS,
  SETTINGS_CONSTANTS,
  type DocumentSettings,
} from '../../entity/document-model/document-settings/document-settings'
import {
  dayOf,
  DaySpanTooWide,
  earliestPlanStartDayOf,
  NoWorkingDayReached,
  shownInstantReader,
  textOfDay,
  workingCalendarOf,
  workingDayShiftOf,
  type CalendarDay,
  type ReadInstantOnSide,
  type ScheduleData,
} from '../../entity/document-model/schedule/schedule'
import { lengthTextOf } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type { ScreenSession } from '../../use-case/advance-screen-session/advance-screen-session'
import { colorOf, THEME_HUE_ROSTER as themeHueRoster } from '../svg-renderer/svg-renderer'
import {
  type DisplayLanguage,
  type IconId,
  type PropertiesPanel,
  type PropertyField,
  type ScreenViewReadings,
  FIT_SPAN_COPY_TEXT,
  settingDefaultOf,
} from './screen-renderer'
import { dateText } from './table-window'
import { iconLabel } from './tooltips'
import { wholeScheduleShiftFieldWord } from './notifications'
import displayWords from './display-words.json'
import {
  settingsWordOf,
  settingsNamed,
  widthOf,
  PROPERTY_FIELD_WORDS,
  NO_ENTRY_WORDS,
  settingsControl,
  textOfDateColumn,
  PART_SEPARATOR,
  dateEntryWidthOf,
  NO_ROOM_FLOOR,
  partNamed,
  READOUT_PX_SLOT,
  textOfDateTimeColumn,
  controlInTime,
  type NamedField,
  namedField,
  breakSegmentsOf,
  textOfValue,
  readoutLines,
  DISABLED_ENTRY,
} from './properties-panel'

const THEME_HUE_WORDS = new Map(displayWords.themeHues.map((entry) => [entry.specTableRowId, entry.text]))

// Spec: S-73, CM-111
const THEME_HUE_KEY = { holder: 'documentSettings', column: 'themeHue' } as const

type ThemeHueName = NonNullable<DocumentSettings['themeHue']>

/** @purity pure */
export function themeHueOf(settings: DocumentSettings): ThemeHueName {
  return settings.themeHue ?? settingDefaultOf<ThemeHueName>('themeHue')
}

const THEME_HUE_SWATCH_ROW = 'S-151'

// Spec: IMPS-155, IMPS-158, IMPS-159, IMPS-161, IMPS-164, FO-2, IMPS-170
// Why: the swatches gray with the rest under monochrome (JDG-1244 6): the author picks by the gray each hue becomes.
/** @purity pure */
export function themeHueField(hue: ThemeHueName, isDarkTheme: boolean, isMonochrome: boolean, language: DisplayLanguage): PropertyField {
  const words = themeHueRoster.map((one) => THEME_HUE_WORDS.get(one.specTableRowId)?.[language] ?? '')
  const chosen = themeHueRoster.findIndex((one) => one.name === hue)
  const text = hue
  return {
    row: settingsWordOf(THEME_HUE_KEY.column)?.specTableRowId ?? THEME_HUE_KEY.column,
    ...settingsNamed(THEME_HUE_KEY.column, language),
    text: words[chosen] ?? text,
    isEditable: true,
    controls: [
      {
        key: THEME_HUE_KEY,
        kind: 'choice',
        text,
        choices: words,
        choiceValues: themeHueRoster.map((one) => one.name),
        swatches: themeHueRoster.map((one) => colorOf(THEME_HUE_SWATCH_ROW, one.hue, isDarkTheme, isMonochrome)),
        min: null,
        max: null,
        widthInFontSizes: widthOf(text, words, SETTINGS_CONSTANTS.halfWidthCharWidthOfFont),
      },
    ],
  }
}

export type ProgressGapTolerance = NonNullable<NonNullable<DocumentSettings['delayDiagnosisSettings']>['parentChildTaskProgressGapTolerance']>

// Spec: TX-14
// Why: the two counts are spelled apart, so 480 minutes stay 8h and are never carried into days as TX-10 would.
/** @purity pure */
export function progressGapToleranceText({ workingDays, minutes }: ProgressGapTolerance): string {
  const withoutDays = lengthTextOf(minutes, minutes + 1)
  if (workingDays === 0) return withoutDays
  const days = lengthTextOf(workingDays, 1)
  return minutes === 0 ? days : `${days} ${withoutDays}`
}

const PROGRESS_GAP_TOLERANCE_KEY = { holder: 'documentSettings', column: 'parentChildTaskProgressGapTolerance' } as const

const PROGRESS_GAP_TOLERANCE_PATH = `delayDiagnosisSettings.${PROGRESS_GAP_TOLERANCE_KEY.column}`

// Spec: S-674, S-675, IMPS-573
/** @purity pure */
function progressGapToleranceOf(settings: DocumentSettings): ProgressGapTolerance {
  return settings.delayDiagnosisSettings?.parentChildTaskProgressGapTolerance ?? {
    workingDays: settingDefaultOf<number>(`${PROGRESS_GAP_TOLERANCE_PATH}.workingDays`),
    minutes: settingDefaultOf<number>(`${PROGRESS_GAP_TOLERANCE_PATH}.minutes`),
  }
}

const WORKING_DAYS_UNIT_PART = 'workingDaysUnit'

// Spec: IMPS-573, IMPS-576, FO-12, TX-14
// Why: with the time of day hidden, minutes still show, or 1d 2h would read as one day.
/** @purity pure */
export function progressGapToleranceField(settings: DocumentSettings, language: DisplayLanguage): PropertyField {
  const tolerance = progressGapToleranceOf(settings)
  const isTimeOfDayVisible = checkValueOf(settings, 'isTimeOfDayVisible')
  const isDayCount = !isTimeOfDayVisible && tolerance.minutes === 0
  const { column } = PROGRESS_GAP_TOLERANCE_KEY
  const text = isDayCount ? String(tolerance.workingDays) : progressGapToleranceText(tolerance)
  return {
    row: settingsWordOf(column)?.specTableRowId ?? column,
    ...settingsNamed(column, language),
    text,
    isEditable: true,
    controls: [{ ...settingsControl(PROGRESS_GAP_TOLERANCE_KEY, 'text', text, dateEntryWidthOf(isTimeOfDayVisible)), isSizedAsDate: true }],
    ...(isDayCount ? { unit: PROPERTY_FIELD_WORDS.get(WORKING_DAYS_UNIT_PART)?.[language] ?? NO_ENTRY_WORDS } : {}),
  }
}

const FIT_SPAN_COLUMNS = ['fitSpanStart', 'fitSpanFinish'] as const

const DISABLED_UNLESS_FIXED = { isDisabled: true } as const

// Spec: FX-5, K-141, CM-111, FO-10
// Why: one line, two date entrances, written only while the span is fixed; the read-only rows leave these keys out.
/** @purity pure */
export function fitSpanField(settings: DocumentSettings, language: DisplayLanguage): PropertyField {
  const [startColumn] = FIT_SPAN_COLUMNS
  const range = settings.fitDayRange
  const days = range?.type === 'fixed' ? [range.firstDay, range.lastDay] : []
  const texts = FIT_SPAN_COLUMNS.map((_column, at) => textOfDateColumn(days[at]))
  return {
    row: settingsWordOf(startColumn)?.specTableRowId ?? startColumn,
    ...settingsNamed(startColumn, language),
    text: texts.filter((one) => one !== '').join(PART_SEPARATOR),
    isEditable: true,
    isSettledAsOne: true,
    controls: FIT_SPAN_COLUMNS.map(/** @purity semi-pure-immutable */ (column, at) => {
      const text = texts[at] ?? ''
      return {
        ...settingsControl({ holder: 'documentSettings', column }, 'date', text, dateEntryWidthOf(false)),
        ...(isFitSpanFixedIn(settings) ? {} : DISABLED_UNLESS_FIXED),
      }
    }),
  }
}

type CheckColumn = 'isFitSpanFixed' | 'isTaskGroupPanelWidthFixed' | 'isTimeOfDayVisible'

// Spec: FX-4, S-518
/** @purity pure */
function isFitSpanFixedIn(settings: DocumentSettings): boolean {
  return settings.fitDayRange?.type === 'fixed'
}

/** @purity pure */
function checkValueOf(settings: DocumentSettings, column: CheckColumn): boolean {
  if (column === 'isFitSpanFixed') return isFitSpanFixedIn(settings)
  return settings[column] ?? settingDefaultOf<boolean>(column)
}

// Spec: FX-4, WF-1, K-142, K-143, CM-111, FO-13, K-146, FO-5, FO-9
/** @purity pure */
export function checkField(settings: DocumentSettings, column: CheckColumn, language: DisplayLanguage): PropertyField {
  const text = String(checkValueOf(settings, column))
  return {
    row: settingsWordOf(column)?.specTableRowId ?? column,
    ...settingsNamed(column, language),
    text,
    isEditable: true,
    controls: [settingsControl({ holder: 'documentSettings', column }, 'boolean', text, NO_ROOM_FLOOR)],
  }
}

const FIT_SPAN_WORDS = new Map(displayWords.fitSpanField.map((entry) => [entry.part, entry.text]))

const TASK_GROUP_TITLE_WIDTH_WORDS = new Map(displayWords.taskGroupPanelWidthField.map((entry) => [entry.part, entry.text]))

const SHOWN_SPAN_TASK_GROUP = 'FX-6'

const DRAWN_WIDTH_TASK_GROUP = 'WF-3'

const SPAN_SLOTS = { start: '{start}', finish: '{finish}' } as const

/** @purity pure */
function fieldWord(words: ReadonlyMap<string, { readonly ja: string; readonly en: string }>, part: string, language: DisplayLanguage): string {
  return words.get(part)?.[language] ?? NO_ENTRY_WORDS
}

// Spec: FX-6, FX-8
/** @purity pure */
function shownSpanReadoutOf(readings: ScreenViewReadings, language: DisplayLanguage): string {
  const shown = readings.shownSpan ?? null
  if (shown === null) return ''
  return fieldWord(FIT_SPAN_WORDS, 'currentValue', language)
    .replace(SPAN_SLOTS.start, dateText(shown.start))
    .replace(SPAN_SLOTS.finish, dateText(shown.finish))
}

// Spec: FX-6, FX-7, FO-11
// Why: one field holds the read-out and the copy entrance under it (FX-7: no rule between them).
/** @purity pure */
export function shownSpanField(settings: DocumentSettings, readings: ScreenViewReadings, language: DisplayLanguage): PropertyField {
  const word = fieldWord(FIT_SPAN_WORDS, 'copyCurrent', language)
  return {
    row: SHOWN_SPAN_TASK_GROUP,
    ...partNamed(displayWords.fitSpanField, 'currentName', language),
    text: '',
    isEditable: false,
    readout: shownSpanReadoutOf(readings, language),
    controls: [
      {
        ...settingsControl({ holder: 'documentSettings', column: 'fitSpanStart' }, 'text', FIT_SPAN_COPY_TEXT, widthOf(word, null, SETTINGS_CONSTANTS.halfWidthCharWidthOfFont)),
        press: word,
        ...(isFitSpanFixedIn(settings) ? {} : DISABLED_UNLESS_FIXED),
      },
    ],
  }
}

// Spec: WF-2, K-71, CM-111, S-79, IMPS-1797, IMPS-1798, FO-6
/** @purity pure */
export function taskGroupPanelWidthField(settings: DocumentSettings, language: DisplayLanguage): PropertyField {
  const column = 'taskGroupPanelWidthPx'
  const text = String(Math.round(settings.taskGroupPanelWidthPx ?? settingDefaultOf<number>('taskGroupPanelWidthPx')))
  return {
    row: settingsWordOf(column)?.specTableRowId ?? column,
    ...settingsNamed(column, language),
    text,
    isEditable: true,
    unit: fieldWord(TASK_GROUP_TITLE_WIDTH_WORDS, 'unit', language),
    controls: [
      {
        ...settingsControl({ holder: 'documentSettings', column }, 'number', text, widthOf(text, null, SETTINGS_CONSTANTS.halfWidthCharWidthOfFont)),
        ...(settings.isTaskGroupPanelWidthFixed ? {} : DISABLED_UNLESS_FIXED),
      },
    ],
  }
}

// Spec: WF-3, FO-7
/** @purity pure */
export function drawnWidthField(readings: ScreenViewReadings, language: DisplayLanguage): PropertyField {
  const drawn = readings.taskGroupPanelDrawnWidth
  const readout =
    drawn === undefined
      ? ''
      : fieldWord(TASK_GROUP_TITLE_WIDTH_WORDS, 'currentValue', language).replace(READOUT_PX_SLOT, String(Math.round(drawn)))
  return {
    row: DRAWN_WIDTH_TASK_GROUP,
    ...partNamed(displayWords.taskGroupPanelWidthField, 'currentName', language),
    text: '',
    isEditable: false,
    controls: [],
    readout,
  }
}

const STATUS_DATE_KEY = { holder: 'project', column: 'statusDate' } as const

const STATUS_DATE_ENTRY: IconId = 'IC-44'

// Spec: FR-046, IC-44, CM-104, TX-3, IMPS-533, IMPS-534, IMPS-536, FO-8
// Why: named by IC-44's own words (FR-046), so the field and the palette entry say the same thing.
// With time of day shown it is a date-and-time entry like a Task's (TX-3), read on the finish side (WT-4).
/** @purity pure */
export function statusDateField(statusDate: string | undefined, language: DisplayLanguage, inTime: ReadInstantOnSide | null): PropertyField {
  const text = inTime === null ? textOfDateColumn(statusDate) : textOfDateTimeColumn(statusDate, 'finish', inTime)
  const control = settingsControl(STATUS_DATE_KEY, 'date', text, dateEntryWidthOf(false))
  return {
    row: STATUS_DATE_ENTRY,
    name: iconLabel(STATUS_DATE_ENTRY, language),
    text,
    isEditable: true,
    controls: [inTime === null ? control : controlInTime(control, STATUS_DATE_KEY.column)],
  }
}

// Spec: T-224, PF-1, PF-2, PF-3, PF-4, PF-5, PF-6, PF-7, PF-8, PF-9
// Why: T-224 row order; the words come from the dictionary section keyed by row id, the stored column from the row.
const DOCUMENT_INFO_ROWS = [
  { row: 'PF-1', column: 'name' },
  { row: 'PF-2', column: 'subject' },
  { row: 'PF-3', column: 'category' },
  { row: 'PF-4', column: 'company' },
  { row: 'PF-5', column: 'manager' },
  { row: 'PF-6', column: 'author' },
  { row: 'PF-7', column: 'revision' },
  { row: 'PF-8', column: 'startDate' },
  { row: 'PF-9', column: 'creationDate' },
] as const satisfies readonly { readonly row: string; readonly column: keyof NonNullable<ScheduleData['project']> }[]

/** @purity pure */
function documentInfoNamed(row: string, language: DisplayLanguage): NamedField {
  const entry = displayWords.documentInfoItems.find((one) => one.specTableRowId === row)
  return namedField(entry?.text[language] ?? NO_ENTRY_WORDS, breakSegmentsOf(entry, language))
}

// Spec: IMPS-2010, PF-8, FO-8
/** @purity pure */
function documentInfoDateText(stored: string | undefined, inTime: ReadInstantOnSide | null): string {
  return inTime === null ? textOfDateColumn(stored) : textOfDateTimeColumn(stored, 'start', inTime)
}

// Spec: IMPS-2009, IMPS-2010, T-224, PF-1, PF-2, PF-3, PF-4, PF-5, PF-6, PF-7, PF-8, PF-9
/** @purity pure */
function documentInfoField(
  entry: (typeof DOCUMENT_INFO_ROWS)[number],
  project: ScheduleData['project'],
  language: DisplayLanguage,
  inTime: ReadInstantOnSide | null,
): PropertyField {
  const named = { row: entry.row, ...documentInfoNamed(entry.row, language) }
  if (entry.column === 'creationDate') {
    return { ...named, text: textOfDateColumn(project?.creationDate), isEditable: false, controls: [] }
  }
  const key = { holder: 'project', column: entry.column } as const
  if (entry.column === 'startDate') {
    const text = documentInfoDateText(project?.startDate, inTime)
    const control = settingsControl(key, 'date', text, dateEntryWidthOf(false))
    return { ...named, text, isEditable: true, controls: [inTime === null ? control : controlInTime(control, entry.column)] }
  }
  const text = textOfValue(project?.[entry.column])
  return { ...named, text, isEditable: true, controls: [settingsControl(key, 'text', text, widthOf(text, null, SETTINGS_CONSTANTS.halfWidthCharWidthOfFont))] }
}

// Spec: IMPS-2009, FO-18, T-224
/** @purity pure */
export function documentInfoFields(project: ScheduleData['project'], language: DisplayLanguage, inTime: ReadInstantOnSide | null): readonly PropertyField[] {
  return DOCUMENT_INFO_ROWS.map((entry) => documentInfoField(entry, project, language, inTime))
}

// Spec: IMPS-2009, FO-1, FO-18, FR-153
// Why: the group stands under the reset entry and above the theme color field (T-369 order).
/** @purity pure */
export function documentInfoGroupOf(language: DisplayLanguage): NonNullable<PropertiesPanel['documentInfoGroup']> {
  const heading = displayWords.documentInfo.find((one) => one.part === 'heading')
  return { heading: heading?.text[language] ?? NO_ENTRY_WORDS, fieldCount: DOCUMENT_INFO_ROWS.length }
}

// Spec: TX-3, FR-158
// Why: the one reader of the time of day the panel's date fields share, or null while time of day is hidden.
/** @purity pure */
export function shownInTimeOf(schedule: ScheduleData, settings: DocumentSettings): ReadInstantOnSide | null {
  return settings.isTimeOfDayVisible === true ? shownInstantReader(schedule, settings.viewTimeZone) : null
}

type SteppedSetting = 'displayScale' | 'fontSizeStep'

// Why: the steps are the type column's own order (S-234, S-70), so the field lists them as the palette entries step through them.
const SETTING_STEPS: Readonly<Record<SteppedSetting, readonly string[]>> = {
  displayScale: DISPLAY_SCALE_STEPS.map(String),
  fontSizeStep: ['small', 'medium', 'large'] satisfies readonly NonNullable<DocumentSettings['fontSizePreset']>[],
}

const STORED_KEY_OF_STEPPED: Readonly<Record<SteppedSetting, 'displayScaleRatio' | 'fontSizePreset'>> = {
  displayScale: 'displayScaleRatio',
  fontSizeStep: 'fontSizePreset',
}

// Spec: IMPS-1238, IMPS-1241, IMPS-1243, FO-3, FO-4
/** @purity pure */
export function steppedSettingField(settings: DocumentSettings, column: SteppedSetting, language: DisplayLanguage): PropertyField {
  const stored = STORED_KEY_OF_STEPPED[column]
  const text = textOfValue(settings[stored] ?? settingDefaultOf<unknown>(stored))
  const steps = SETTING_STEPS[column]
  return {
    row: settingsWordOf(column)?.specTableRowId ?? column,
    ...settingsNamed(column, language),
    text,
    isEditable: true,
    controls: [
      {
        key: { holder: 'documentSettings', column },
        kind: 'choice',
        text,
        choices: steps,
        min: null,
        max: null,
        widthInFontSizes: widthOf(text, steps, SETTINGS_CONSTANTS.halfWidthCharWidthOfFont),
      },
    ],
  }
}

const WHOLE_SCHEDULE_SHIFT_ROW = 'FO-17'

const WHOLE_SCHEDULE_SHIFT_DATE_KEY = { holder: 'wholeScheduleShift', column: 'newStartDate' } as const

const WHOLE_SCHEDULE_SHIFT_ENTRY_KEY = { holder: 'wholeScheduleShift', column: 'entry' } as const

const NO_CURRENT_START = '\u2014'

interface WholeScheduleShiftReadout {
  readonly holidayLine: string
  readonly isIdle: boolean
}

// Spec: WH-2, WH-9, WH-12, TX-12
// Trap: only the walks' own refusals read as idle; anything else is a fault and is thrown on.
/** @purity pure */
function wholeScheduleShiftReadoutOf(schedule: ScheduleData, current: CalendarDay | null, typed: string, language: DisplayLanguage): WholeScheduleShiftReadout {
  const day = dayOf(typed)
  if (current === null || day === null) return { holidayLine: '', isIdle: true }
  try {
    const shift = workingDayShiftOf(workingCalendarOf(schedule), current, day)
    const holidayLine = shift.isNewStartNonWorking
      ? wholeScheduleShiftFieldWord('holidayStartLine', language).replace('{typed}', dateText(typed)).replace('{start}', dateText(textOfDay(shift.toZero)))
      : ''
    return { holidayLine, isIdle: shift.workingDays === 0 }
  } catch (error) {
    if (error instanceof NoWorkingDayReached || error instanceof DaySpanTooWide) return { holidayLine: '', isIdle: true }
    throw error
  }
}

// Spec: FO-17, FR-159, WH-1, WH-2, WH-12, T-280, IMPS-754
// Why: settling the date only holds it (wholeScheduleShiftDraftStateMachine); the text-only Apply button carries no hint (WH-12).
/** @purity pure */
export function wholeScheduleShiftField(schedule: ScheduleData, screen: ScreenSession['screen'], language: DisplayLanguage): PropertyField {
  const held = screen.currentWholeScheduleShiftDraftState
  const typed = held.kind === 'dateHeld' ? held.newStartDate : ''
  const current = earliestPlanStartDayOf(schedule.tasks ?? [])
  const readout = wholeScheduleShiftReadoutOf(schedule, current, typed, language)
  const currentLine = wholeScheduleShiftFieldWord('currentStart', language).replace('{date}', current === null ? NO_CURRENT_START : dateText(textOfDay(current)))
  const unit = wholeScheduleShiftFieldWord('newStartUnit', language)
  const apply = wholeScheduleShiftFieldWord('apply', language)
  return {
    row: WHOLE_SCHEDULE_SHIFT_ROW,
    ...partNamed(displayWords.wholeScheduleShiftField, 'name', language),
    text: '',
    isEditable: true,
    unit,
    readout: readoutLines([currentLine, readout.holidayLine]),
    controls: [
      settingsControl(WHOLE_SCHEDULE_SHIFT_DATE_KEY, 'date', typed, dateEntryWidthOf(false)),
      {
        ...settingsControl(WHOLE_SCHEDULE_SHIFT_ENTRY_KEY, 'text', '', widthOf(apply, null, SETTINGS_CONSTANTS.halfWidthCharWidthOfFont)),
        press: apply,
        ...(readout.isIdle ? DISABLED_ENTRY : {}),
      },
    ],
  }
}
