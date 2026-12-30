// File: ScreenRenderer: the Holiday Settings tool window for one frame: its title row, place and content.
// @unit      UF-204  (docs/spec/05-07-design.md, table T-075)
// @component ScreenRenderer, layer Adapter (table T-062)
// @purity    pure

import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import { DEFAULT_CALENDAR_VALUES, dayOf, isNonRecurringException, textOfDay, type Exception, type ScheduleData } from '../../entity/document-model/schedule/schedule'
import {
  calendarDraftRefusalsOf,
  canAddRange,
  canDeleteRange,
  exceptionsInStartOrder,
  otherHoursDayTypesOf,
  shownCalendarDraft,
  type CalendarDraft,
  type CalendarDraftRefusal,
  type ScreenSession,
} from '../../use-case/advance-screen-session/advance-screen-session'
import type { ScreenRect } from '../../entity/layout-engine/screen-regions/screen-regions'
import type { CommandItem, DisplayLanguage, IconId, PropertyControl, PropertyFieldKey } from './screen-renderer'
import { displayLanguageOf } from './screen-renderer'
import { dateEntryWidthOf, widthOf } from './properties-panel'
import { textLimitOf } from './text-limits'
import { dateText, windowSizeModeAfterEntry, windowTitleEntriesOf, wordOf } from './table-window'
import { DEFAULT_WINDOW_PLACE, windowPlaceInRange, type WindowPlace, type WindowSizeMode } from './window-box'
import { iconHint, iconLabel } from './tooltips'
import displayWords from './display-words.json'

export const HOLIDAY_SETTINGS_SURFACE = 'Holiday Settings'

const HOLIDAY_SETTINGS_ENTRY: IconId = 'IC-132'

const WEEKDAY_ENTRY: IconId = 'IC-133'
const WEEK_START_ENTRY: IconId = 'IC-134'
const ADD_EXCEPTION_ENTRY: IconId = 'IC-135'
const REMOVE_EXCEPTION_ENTRY: IconId = 'IC-136'
const EXCEPTION_KIND_ENTRY: IconId = 'IC-137'
const APPLY_ENTRY: IconId = 'IC-138'
const ADD_RANGE_ENTRY: IconId = 'IC-163'
const REMOVE_RANGE_ENTRY: IconId = 'IC-164'
const TIME_FIELD_ENTRY: IconId = 'IC-165'

const WEEK_START_ROW = 'WC-3'
const EXCEPTION_ROW = 'WC-4'
const WORKING_HOURS_ROW = 'WC-8'

const DAYS_PER_WEEK = 7

const DATE_FIELD_TEXT_LENGTH = 'yyyy-mm-dd'.length

// Why: a plain hyphen-minus between the two clocks, a character the keyboard types (WC-8).
const RANGE_JOIN = '-'

export type HolidaySettingsFieldColumn = 'weekStartDay' | 'fromTime' | 'toTime' | 'name' | 'fromDate' | 'toDate'

export interface HolidaySettingsCell {
  readonly row: string
  readonly control: PropertyControl
  readonly isRefused: boolean
}

// Why: the target says which weekday or row a repeated entrance means; a set word is drawn in place of the label.
export interface HolidaySettingsEntry {
  readonly item: CommandItem
  readonly target: string | null
  readonly word: string | null
}

export interface HolidayWorkingTimeLine {
  readonly from: HolidaySettingsCell
  readonly to: HolidaySettingsCell
  readonly remove: HolidaySettingsEntry
}

export interface HolidayExceptionLine {
  readonly name: HolidaySettingsCell
  readonly from: HolidaySettingsCell | null
  readonly to: HolidaySettingsCell | null
  readonly kind: HolidaySettingsEntry | null
  readonly repeatingText: string | null
  readonly remove: HolidaySettingsEntry
}

export interface HolidaySettingsBody {
  readonly isDrafted: boolean
  readonly weekdaysHeading: string
  readonly weekdays: readonly HolidaySettingsEntry[]
  readonly weekStartName: string
  readonly weekStart: HolidaySettingsCell
  readonly workingHoursHeading: string
  readonly workingHoursColumns: readonly string[]
  readonly workingTimes: readonly HolidayWorkingTimeLine[]
  readonly addWorkingTime: HolidaySettingsEntry
  readonly otherHoursLine: string | null
  readonly upperRefusals: readonly string[]
  readonly exceptionsHeading: string
  readonly exceptionColumns: readonly string[]
  readonly exceptions: readonly HolidayExceptionLine[]
  readonly lowerRefusals: readonly string[]
  readonly addException: HolidaySettingsEntry
  readonly apply: HolidaySettingsEntry
}

// Spec: S-639, WB-6
// Why: never saved; the shell holds the place and reads shown from holidaySettingsWindowDisplayStateMachine, null is hidden.
export interface HolidaySettingsWindowState {
  readonly shown: WindowSizeMode
  readonly isInFront: boolean
  readonly place: WindowPlace
}

export const OPENED_HOLIDAY_SETTINGS: HolidaySettingsWindowState = {
  shown: 'normal',
  isInFront: true,
  place: DEFAULT_WINDOW_PLACE,
}

// Spec: IMPS-726, WC-1, WC-11, WB-2, WB-3, WB-5, WB-6, WB-11
// Why: undefined is an entry the window leaves to others; null is a close. IC-132 opens the window at its remembered
// place, or brings the window that is out to the front, a minimized one back to normal (IMPS-726, as RO-1 for IC-62).
/** @purity pure */
export function holidaySettingsAfterEntry(
  held: HolidaySettingsWindowState | null,
  closed: HolidaySettingsWindowState | null,
  entry: IconId,
  isOnWindow: boolean,
): HolidaySettingsWindowState | null | undefined {
  if (entry === HOLIDAY_SETTINGS_ENTRY) {
    if (held === null) return { ...OPENED_HOLIDAY_SETTINGS, place: closed?.place ?? DEFAULT_WINDOW_PLACE }
    return { ...held, shown: held.shown === 'minimized' ? 'normal' : held.shown, isInFront: true }
  }
  if (held === null || !isOnWindow) return undefined
  const shown = windowSizeModeAfterEntry(held.shown, entry)
  if (shown === undefined) return undefined
  return shown === null ? null : { ...held, shown, isInFront: true }
}

// Why: place is the held place fitted to the canvas; an absent at or size is the default of WC-11, which the drawing measures.
export interface HolidaySettings {
  readonly surface: 'Holiday Settings'
  readonly heading: string
  readonly titleEntries: readonly CommandItem[]
  readonly shown: WindowSizeMode
  readonly isInFront: boolean
  readonly canvas: ScreenRect
  readonly place: WindowPlace
  readonly holidaySettings: HolidaySettingsBody
}

const HEADING = displayWords.surfaces.find((entry) => entry.name === HOLIDAY_SETTINGS_SURFACE)?.heading

const HOLIDAY_WORDS = new Map(displayWords.holidaySettings.map((entry) => [entry.part, entry.text]))

const WEEKDAY_WORDS = displayWords.weekdays.map((entry) => entry.text)

/** @purity pure */
function holidayWord(part: string, language: DisplayLanguage): string {
  return HOLIDAY_WORDS.get(part)?.[language] ?? ''
}

// Spec: RS-114, S-580
// Why: the clocks are shown as the working-time fields show them (8:00); the joins are the words BGQA107 showed.
/** @purity pure */
export function defaultWorkingTimesText(language: DisplayLanguage): string {
  const clockOf = (stored: string): string => stored.slice(0, 'HH:MM'.length).replace(/^0(?=\d:)/, '')
  const join = holidayWord('defaultRangeJoin', language)
  return DEFAULT_CALENDAR_VALUES['S-580'].map(([from, to]) => `${clockOf(from)}${join}${clockOf(to)}`)
    .join(holidayWord('defaultRangeSeparator', language))
}

/** @purity pure */
function filled(pattern: string, slots: Readonly<Record<string, string>>): string {
  return Object.entries(slots).reduce((text, [slot, value]) => text.replace(`{${slot}}`, value), pattern)
}

/** @purity pure */
function weekdayWordOf(dayType: number, language: DisplayLanguage): string {
  return WEEKDAY_WORDS[dayType - 1]?.[language] ?? String(dayType)
}

/** @purity pure */
function entryOf(
  icon: IconId,
  language: DisplayLanguage,
  place: { readonly target?: string; readonly word?: string; readonly isEnabled?: boolean; readonly isPressed?: boolean } = {},
): HolidaySettingsEntry {
  const item = { icon, isEnabled: place.isEnabled ?? true, isPressed: place.isPressed ?? false, isArmed: false, isChosen: false, label: iconLabel(icon, language) }
  return { item, target: place.target ?? null, word: place.word ?? null }
}

// Spec: IMPS-48
/** @purity pure */
function cellOf(
  row: string,
  key: PropertyFieldKey,
  kind: PropertyControl['kind'],
  text: string,
  flags: { readonly isRefused: boolean; readonly hint: string; readonly isDisabled?: boolean },
): HolidaySettingsCell {
  const width = kind === 'date' ? dateEntryWidthOf(false) : widthOf(text, null, SETTINGS_CONSTANTS.halfWidthCharWidthOfFont)
  const control: PropertyControl = {
    key, kind, text, choices: null, min: null, max: null, widthInFontSizes: width, hint: flags.hint,
    ...(flags.isDisabled === true ? { isDisabled: true } : {}),
  }
  return { row, control, isRefused: flags.isRefused }
}

// Spec: WC-2, WC-3, IC-133, AT-73
/** @purity pure */
function weekdayEntriesOf(draft: CalendarDraft, language: DisplayLanguage): readonly HolidaySettingsEntry[] {
  const working = new Set(draft.workingDayTypes)
  return Array.from({ length: DAYS_PER_WEEK }, /** @purity semi-pure-immutable */ (_, step) => {
    const dayType = ((draft.weekStartDay + step) % DAYS_PER_WEEK) + 1
    return entryOf(WEEKDAY_ENTRY, language, { target: String(dayType), word: weekdayWordOf(dayType, language), isPressed: working.has(dayType) })
  })
}

// Spec: WC-3, IC-134, AT-17
/** @purity pure */
function weekStartCellOf(draft: CalendarDraft, language: DisplayLanguage): HolidaySettingsCell {
  const words = WEEKDAY_WORDS.map((one) => one[language])
  const key: PropertyFieldKey = { holder: 'calendarDraft', column: 'weekStartDay', index: 0 }
  const cell = cellOf(WEEK_START_ROW, key, 'choice', String(draft.weekStartDay), { isRefused: false, hint: iconHint(WEEK_START_ENTRY, language) })
  return {
    ...cell,
    control: {
      ...cell.control,
      choices: words,
      choiceValues: words.map((_, weekStartDay) => String(weekStartDay)),
      widthInFontSizes: widthOf('', words, SETTINGS_CONSTANTS.halfWidthCharWidthOfFont),
    },
  }
}

// Spec: WC-10, S-154
/** @purity pure */
function refusedTimeFields(refusals: readonly CalendarDraftRefusal[]): ReadonlySet<string> {
  return new Set(refusals.flatMap(/** @purity pure */ (one) => {
    if (one.kind === 'timeNotReadable') return [`${one.rangeIndex}.${one.side}`]
    if (one.kind === 'startNotBeforeEnd') return [`${one.rangeIndex}.start`, `${one.rangeIndex}.end`]
    if (one.kind === 'rangesOverlap') return [one.firstIndex, one.secondIndex].flatMap((index) => [`${index}.start`, `${index}.end`])
    return []
  }))
}

// Spec: WC-8, WC-10, IC-163, IC-164, IC-165, S-582
/** @purity pure */
function workingTimeLinesOf(
  draft: CalendarDraft,
  refusals: readonly CalendarDraftRefusal[],
  language: DisplayLanguage,
): readonly HolidayWorkingTimeLine[] {
  const refused = refusedTimeFields(refusals)
  const hint = iconHint(TIME_FIELD_ENTRY, language)
  const canDelete = canDeleteRange(draft)
  return draft.ranges.map(/** @purity semi-pure-immutable */ (range, index) => {
    /** @purity pure */
    const side = (column: 'fromTime' | 'toTime'): HolidaySettingsCell => {
      const held = column === 'fromTime' ? 'start' : 'end'
      return cellOf(WORKING_HOURS_ROW, { holder: 'calendarDraft', column, index }, 'text', range[held], { isRefused: refused.has(`${index}.${held}`), hint })
    }
    return {
      from: side('fromTime'),
      to: side('toTime'),
      remove: entryOf(REMOVE_RANGE_ENTRY, language, { target: String(index), isEnabled: canDelete }),
    }
  })
}

// Spec: WC-9, FR-088, IMPS-730
/** @purity pure */
function otherHoursLineOf(draft: CalendarDraft, schedule: ScheduleData, language: DisplayLanguage): string | null {
  const unlike = otherHoursDayTypesOf(draft, schedule)
  if (unlike.length === 0) return null
  const weekdays = unlike.map((dayType) => weekdayWordOf(dayType, language)).join(holidayWord('weekdaySeparator', language))
  return filled(holidayWord('otherHoursWeekdays', language), { weekdays })
}

// Spec: WC-4, WC-10
// Why: a row with no name is told by its start day, as the date field shows it (WC-10).
/** @purity pure */
function exceptionShownName(exception: Exception | undefined): string {
  if (exception === undefined) return ''
  const name = exception.name ?? ''
  return name === '' ? dateText(exception.fromDate) : name
}

/** @purity pure */
function rangeTextOf(draft: CalendarDraft, index: number): string {
  const one = draft.ranges[index]
  return one === undefined ? '' : `${one.start}${RANGE_JOIN}${one.end}`
}

/** @purity pure */
// Why: the beta Exception holds no ordinal (ordinal removed, CR-851); a refusal names the row by its place in the draft.
function exceptionByOrdinal(draft: CalendarDraft, ordinal: number): Exception | undefined {
  return draft.exceptions[ordinal]
}

// Spec: WC-10, T-344
/** @purity pure */
function refusalText(refusal: CalendarDraftRefusal, draft: CalendarDraft, language: DisplayLanguage): string {
  const word = holidayWord(refusal.kind, language)
  switch (refusal.kind) {
    case 'timeNotReadable':
      return filled(word, { text: refusal.text })
    case 'startNotBeforeEnd':
      return filled(word, { range: rangeTextOf(draft, refusal.rangeIndex) })
    case 'rangesOverlap':
      return filled(word, { first: rangeTextOf(draft, refusal.firstIndex), second: rangeTextOf(draft, refusal.secondIndex) })
    case 'noWorkingWeekday':
      return word
    case 'exceptionFromAfterTo':
      return filled(word, { name: exceptionShownName(exceptionByOrdinal(draft, refusal.ordinal)) })
    case 'exceptionsOverlap':
      return filled(word, {
        first: exceptionShownName(exceptionByOrdinal(draft, refusal.firstOrdinal)),
        second: exceptionShownName(exceptionByOrdinal(draft, refusal.secondOrdinal)),
      })
  }
}

/** @purity pure */
function isExceptionRefusal(refusal: CalendarDraftRefusal): boolean {
  return refusal.kind === 'exceptionFromAfterTo' || refusal.kind === 'exceptionsOverlap'
}

/** @purity pure */
function refusedExceptionOrdinals(refusals: readonly CalendarDraftRefusal[]): ReadonlySet<number> {
  return new Set(refusals.flatMap(/** @purity pure */ (one) => {
    if (one.kind === 'exceptionFromAfterTo') return [one.ordinal]
    if (one.kind === 'exceptionsOverlap') return [one.firstOrdinal, one.secondOrdinal]
    return []
  }))
}

// Spec: WC-4, TX-3
// Trap: a host date entry reads yyyy-mm-dd only and shows any other form, dateText's yyyy/mm/dd too, as empty.
/** @purity pure */
function dateFieldTextOf(stored: string | undefined): string {
  const day = dayOf(stored)
  return day === null ? '' : textOfDay(day).slice(0, DATE_FIELD_TEXT_LENGTH)
}

// Spec: WC-4, WC-5, IC-136, IC-137, AT-82, IMPS-728
// Why: the target is the row's place in the draft's list; a repeating row's name is shown, not edited (WC-5).
/** @purity pure */
function exceptionLineOf(exception: Exception, index: number, isRefused: boolean, language: DisplayLanguage): HolidayExceptionLine {
  const target = String(index)
  const remove = entryOf(REMOVE_EXCEPTION_ENTRY, language, { target })
  const cell = (column: 'name' | 'fromDate' | 'toDate', text: string, isRefused: boolean, isDisabled = false): HolidaySettingsCell =>
    cellOf(EXCEPTION_ROW, { holder: 'calendarDraft', column, index }, column === 'name' ? 'text' : 'date', text, { isRefused: isRefused, hint: '', isDisabled })
  const name = exception.name ?? ''
  if (!isNonRecurringException(exception)) {
    return { name: cell('name', name, false, true), from: null, to: null, kind: null, repeatingText: holidayWord('repeating', language), remove }
  }
  const isWorking = exception.dayWorking === true
  const kindWord = isWorking ? holidayWord('dayWorking', language) : iconLabel(EXCEPTION_KIND_ENTRY, language)
  const named = cell('name', name, false)
  const textLimit = textLimitOf(named.control.key, holidayWord('exceptionName', language))
  return {
    name: textLimit === undefined ? named : { ...named, control: { ...named.control, textLimit } },
    from: cell('fromDate', dateFieldTextOf(exception.fromDate), isRefused),
    to: cell('toDate', dateFieldTextOf(exception.toDate), isRefused),
    kind: entryOf(EXCEPTION_KIND_ENTRY, language, { target, word: kindWord, isPressed: isWorking }),
    repeatingText: null,
    remove,
  }
}

// Spec: WC-4
/** @purity pure */
function exceptionLinesOf(
  draft: CalendarDraft,
  refusals: readonly CalendarDraftRefusal[],
  language: DisplayLanguage,
): readonly HolidayExceptionLine[] {
  const refused = refusedExceptionOrdinals(refusals)
  return exceptionsInStartOrder(draft.exceptions).map((one) =>
    exceptionLineOf(one, draft.exceptions.indexOf(one), refused.has(draft.exceptions.indexOf(one)), language))
}

// Why: the last, empty heading stands over the remove entrance; the list draws one cell per heading.
/** @purity pure */
function exceptionColumnsOf(language: DisplayLanguage): readonly string[] {
  return ['exceptionName', 'exceptionFrom', 'exceptionTo', 'exceptionKind'].map((part) => holidayWord(part, language)).concat([''])
}

/** @purity pure */
function upperBodyOf(draft: CalendarDraft, schedule: ScheduleData, refusals: readonly CalendarDraftRefusal[], language: DisplayLanguage) {
  return {
    weekdaysHeading: holidayWord('workingWeekdays', language),
    weekdays: weekdayEntriesOf(draft, language),
    weekStartName: holidayWord('weekStart', language),
    weekStart: weekStartCellOf(draft, language),
    workingHoursHeading: holidayWord('workingHours', language),
    workingHoursColumns: [holidayWord('rangeFrom', language), holidayWord('rangeTo', language)],
    workingTimes: workingTimeLinesOf(draft, refusals, language),
    addWorkingTime: entryOf(ADD_RANGE_ENTRY, language, { isEnabled: canAddRange(draft) }),
    otherHoursLine: otherHoursLineOf(draft, schedule, language),
    upperRefusals: refusals.filter((one) => !isExceptionRefusal(one)).map((one) => refusalText(one, draft, language)),
  }
}

// Spec: U-65, FR-088, T-344, WC-10, FR-029, T-280, IMPS-727
// Why: drafted, the window reads the draft; untouched, the document's calendar (CR-743 X-b). IC-138 dims while a refusal stands.
/** @purity pure */
function holidaySettingsBodyOf(session: ScreenSession, schedule: ScheduleData, language: DisplayLanguage): HolidaySettingsBody {
  const state = session.screen.currentCalendarDraftState
  const draft = shownCalendarDraft(state.kind === 'drafted' ? state.calendarDraft : null, schedule)
  const refusals = calendarDraftRefusalsOf(draft)
  return {
    isDrafted: state.kind === 'drafted',
    ...upperBodyOf(draft, schedule, refusals, language),
    exceptionsHeading: holidayWord('exceptionDays', language),
    exceptionColumns: exceptionColumnsOf(language),
    exceptions: exceptionLinesOf(draft, refusals, language),
    lowerRefusals: refusals.filter(isExceptionRefusal).map((one) => refusalText(one, draft, language)),
    addException: entryOf(ADD_EXCEPTION_ENTRY, language),
    apply: entryOf(APPLY_ENTRY, language, { isEnabled: refusals.length === 0 }),
  }
}

// Spec: IMPS-726, WC-1, WC-11, RR-6, WB-7
// Why: null is hidden (S-639); the title row holds IC-129, IC-130 or IC-131, and IC-52 only (WC-1).
/** @purity pure */
export function holidaySettingsOf(
  session: ScreenSession,
  schedule: ScheduleData,
  window: HolidaySettingsWindowState | null,
  canvas: ScreenRect,
): HolidaySettings | null {
  if (window === null) return null
  const language = displayLanguageOf(session)
  return {
    surface: HOLIDAY_SETTINGS_SURFACE,
    heading: wordOf(HEADING, language),
    titleEntries: windowTitleEntriesOf(window.shown, language),
    shown: window.shown,
    isInFront: window.isInFront,
    canvas,
    place: windowPlaceInRange(window.place, canvas),
    holidaySettings: holidaySettingsBodyOf(session, schedule, language),
  }
}
