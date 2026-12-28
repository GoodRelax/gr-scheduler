// File: ScreenRenderer: the Properties Panel's time zone fields (FR-156, table T-376): the question and answers that change the base time zone, the added time zones and the time shift.
// @unit      UF-265   (docs/spec/05-07-design.md, table T-075)
// @component ScreenRenderer, layer Adapter (table T-062)
// @purity    pure

import {
  SETTINGS_CONSTANTS,
  type DocumentSettings,
} from '../../entity/document-model/document-settings/document-settings'
import {
  dayOf,
  shownInstantReader,
  startSideOf,
  textOfInstant,
  TIME_ZONE_ROWS,
  standardTimeZoneKeyOf,
  timeZoneKeyOf,
  utcOffsetOfKey,
  viewTimeZoneInEffectOf,
  type ReadInstantOnSide,
  type ScheduleData,
} from '../../entity/document-model/schedule/schedule'
import { clockTextOf, planDateText } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type { ScreenSession } from '../../use-case/advance-screen-session/advance-screen-session'
import {
  type DisplayLanguage,
  type PropertyControl,
  type PropertyField,
  type PropertyFieldKey,
  DISPLAY_TIME_ZONE_SLOT_SEPARATOR,
} from './screen-renderer'
import { iconHint, iconLabel } from './tooltips'
import { shiftAmountText, timeZoneAbbreviationOf, timeZoneFieldWord, timeZoneLinesOf } from './notifications'
import {
  widthOf,
  readoutLines,
  settingsControl,
  settingsWordOf,
  settingsNamed,
  namedField,
  TIME_SHIFT_ENTRY,
  DISABLED_ENTRY,
} from './properties-panel'

const TIME_ZONE_KEYS = TIME_ZONE_ROWS.map((row) => row.key)

const STANDARD_TIME_ZONE_KEYS = TIME_ZONE_ROWS.filter((row) => !row.isDaylight).map((row) => row.key)

const VIEW_TIME_ZONE_KEY = { holder: 'documentSettings', column: 'viewTimeZone' } as const

const DISPLAY_TIME_ZONES_KEY = { holder: 'documentSettings', column: 'displayTimeZones' } as const

const TIME_SHIFT_KEY = { holder: 'timeShift', column: 'minutes' } as const

const TIME_SHIFT_ENTRY_KEY = { holder: 'timeShift', column: 'entry' } as const

// Why: the read-out is drawn pre-line (MH-3), so a line break starts the example on its own line.
export const READOUT_LINE_BREAK = '\n'

const CHOSEN_REGION_KEY = { holder: 'scheduleDataTimeZoneDraft', column: 'chosenRegion' } as const

type BaseChangeWay = 'keepGlobalTime' | 'keepLocalTime'

const BASE_CHANGE_HINTS: Readonly<Record<BaseChangeWay, string>> = {
  keepGlobalTime: 'keepGlobalTimeHint',
  keepLocalTime: 'keepLocalTimeHint',
}

const BASE_CHANGE_WAYS: readonly BaseChangeWay[] = ['keepGlobalTime', 'keepLocalTime']

const BASE_CHANGE_CANCEL_KEY = { holder: 'scheduleDataTimeZoneDraft', column: 'cancel' } as const

const DISPLAY_TIME_ZONE_SLOTS = [0, 1, 2, 3] as const

const DISPLAY_TIME_ZONE_ROW_SEPARATOR = ':'

// Spec: FO-14, FO-15, T-376
/** @purity pure */
function timeZoneChoiceLines(keys: readonly string[], language: DisplayLanguage): readonly (readonly [string, string])[] {
  return keys.map((key) => timeZoneLinesOf(key, language))
}

// Spec: FO-14, FO-15, FR-006, S-171, IMPS-740
// Why: the room is the widest zone head; a place too long for the field wraps inside it (JDG-2541), and so does
// a leading one-line choice (none, DFC-2519), so neither widens the panel. The one-line name joins them for `choices`.
/** @purity pure */
function twoLineChoice(lines: readonly (readonly [string, string])[], leading: readonly string[]): {
  readonly choices: readonly string[]
  readonly choiceLines: readonly (readonly [string, string])[]
  readonly widthInFontSizes: number
} {
  const choiceLines = [...leading.map((word): readonly [string, string] => [word, '']), ...lines]
  return {
    choices: choiceLines.map(([head, place]) => (place === '' ? head : `${head} ${place}`)),
    choiceLines,
    widthInFontSizes: widthOf('', lines.map(([head]) => head), SETTINGS_CONSTANTS.halfWidthCharWidthOfFont),
  }
}

// Spec: FO-14, FR-156, T-280
/** @purity pure */
function draftedBaseOf(screen: ScreenSession['screen']): string | null {
  const state = screen.currentScheduleDataTimeZoneDraftState
  return state.kind === 'drafted' ? state.chosenRegion : null
}

// Spec: TX-11, FR-156, T-376
/** @purity pure */
function changeDateTimeOf(instant: number, key: string, language: DisplayLanguage): string {
  const day = dayOf(textOfInstant(instant))
  return day === null ? '' : `${planDateText(day, false)} ${clockTextOf(instant)} ${timeZoneAbbreviationOf(key, language)}`
}

/** @purity pure */
function answeredReaderOf(schedule: ScheduleData, chosen: string, way: BaseChangeWay): ReadInstantOnSide {
  if (way === 'keepGlobalTime') return shownInstantReader(schedule, fixedViewOf(chosen))
  const utcOffset = utcOffsetOfKey(chosen)
  const moved: ScheduleData = utcOffset === null ? schedule : { ...schedule, scheduleDataTimeZone: { utcOffset } }
  return shownInstantReader(moved, undefined)
}

type ViewTimeZone = NonNullable<DocumentSettings['viewTimeZone']>

// Spec: S-574, T-376
/** @purity pure */
function fixedViewOf(key: string): ViewTimeZone | undefined {
  const utcOffset = utcOffsetOfKey(key)
  return utcOffset === null ? undefined : { type: 'fixed', utcOffset }
}

/** @purity pure */
function dataZoneKeyOf(schedule: ScheduleData): string {
  return standardTimeZoneKeyOf(schedule.scheduleDataTimeZone.utcOffset)
}

// Spec: FO-14, FR-156, TX-11, IMPS-742
// Why: the first task with a start, read now and after the answer, each with its zone's abbreviation; none, no lines.
/** @purity pure */
function beforeAfterLines(
  schedule: ScheduleData,
  shownBase: string,
  chosen: string,
  way: BaseChangeWay,
  language: DisplayLanguage,
): string {
  const first = (schedule.tasks ?? [])[0]
  if (first === undefined) return ''
  const side = startSideOf(first)
  const before = shownInstantReader(schedule, fixedViewOf(shownBase))(first.start, side)
  const after = answeredReaderOf(schedule, chosen, way)(first.start, side)
  if (before === null || after === null) return ''
  return readoutLines([
    timeZoneFieldWord('beforeLine', language).replace('{time}', changeDateTimeOf(before, shownBase, language)),
    timeZoneFieldWord('afterLine', language).replace('{time}', changeDateTimeOf(after, chosen, language)),
  ])
}

// Spec: FO-14, FR-156
/** @purity pure */
function wordsLine(words: string): PropertyControl {
  return { ...settingsControl(CHOSEN_REGION_KEY, 'text', '', 0), words, isOwnLine: true }
}

// Spec: FO-14, FR-156
/** @purity pure */
function answerControl(key: PropertyFieldKey, word: string, hint: string | null): PropertyControl {
  return {
    ...settingsControl(key, 'text', '', widthOf(word, null, SETTINGS_CONSTANTS.halfWidthCharWidthOfFont)),
    press: word,
    isOwnLine: true,
    ...(hint === null ? {} : { hint }),
  }
}

// Spec: FO-14, FR-156, TX-11, T-280, IMPS-741
// Why: shown only while a draft holds another time zone; the two that write carry their before / after lines.
/** @purity pure */
function baseChangeAnswers(schedule: ScheduleData, shownBase: string, chosen: string, language: DisplayLanguage): readonly PropertyControl[] {
  const answers = BASE_CHANGE_WAYS.flatMap(/** @purity semi-pure-immutable */ (way) => {
    const lines = beforeAfterLines(schedule, shownBase, chosen, way, language)
    const key = { holder: 'scheduleDataTimeZoneDraft', column: way } as const
    const answer = answerControl(key, timeZoneFieldWord(way, language), timeZoneFieldWord(BASE_CHANGE_HINTS[way], language))
    return lines === '' ? [answer] : [answer, wordsLine(lines)]
  })
  return [
    wordsLine(timeZoneFieldWord('baseChangeQuestion', language)),
    ...answers,
    answerControl(BASE_CHANGE_CANCEL_KEY, timeZoneFieldWord('cancelBaseChange', language), null),
  ]
}

// Spec: FO-14, FR-156, K-144, T-280, IMPS-735, IMPS-737
/** @purity pure */
export function baseTimeZoneField(
  schedule: ScheduleData,
  settings: DocumentSettings,
  screen: ScreenSession['screen'],
  language: DisplayLanguage,
): PropertyField {
  const column = VIEW_TIME_ZONE_KEY.column
  const shownBase = viewTimeZoneInEffectOf(dataZoneKeyOf(schedule), settings.viewTimeZone)
  const drafted = draftedBaseOf(screen)
  const listed = twoLineChoice(timeZoneChoiceLines(STANDARD_TIME_ZONE_KEYS, language), [])
  const chooser = {
    ...settingsControl(CHOSEN_REGION_KEY, 'choice', drafted ?? shownBase, listed.widthInFontSizes),
    choices: listed.choices,
    choiceLines: listed.choiceLines,
    choiceValues: STANDARD_TIME_ZONE_KEYS,
  }
  return {
    row: settingsWordOf(column)?.specTableRowId ?? column,
    ...settingsNamed(column, language),
    text: '',
    isEditable: true,
    controls: drafted === null ? [chooser] : [chooser, ...baseChangeAnswers(schedule, shownBase, drafted, language)],
  }
}

// Spec: FO-15, FR-156, K-145, CM-111, S-575, IMPS-735
/** @purity pure */
export function displayTimeZonesFields(settings: DocumentSettings, language: DisplayLanguage): readonly PropertyField[] {
  const column = DISPLAY_TIME_ZONES_KEY.column
  const listed = twoLineChoice(timeZoneChoiceLines(TIME_ZONE_KEYS, language), [timeZoneFieldWord('none', language)])
  const zones = (settings.additionalTimeZones ?? []).map(timeZoneKeyOf)
  const row = settingsWordOf(column)?.specTableRowId ?? column
  const named = settingsNamed(column, language)
  return DISPLAY_TIME_ZONE_SLOTS.map(/** @purity semi-pure-immutable */ (slot) => {
    const of = (key: string): string => `${slot}${DISPLAY_TIME_ZONE_SLOT_SEPARATOR}${key}`
    const number = String(slot + 1)
    // Why: FO-15 -- ja adds the number to the K-145 name, en uses the singular Additional Time Zone.
    const numbered = (word: string): string => timeZoneFieldWord('numberedName', language).replace('{name}', word).replace('{n}', number)
    const segments = named.nameBreakSegments
    return {
      row: `${row}${DISPLAY_TIME_ZONE_ROW_SEPARATOR}${number}`,
      ...namedField(numbered(named.name), segments === undefined ? undefined : [...segments.slice(0, -1), numbered(segments.at(-1) ?? '')]),
      text: zones[slot] ?? '',
      isEditable: true,
      controls: [{
        ...settingsControl(DISPLAY_TIME_ZONES_KEY, 'choice', of(zones[slot] ?? ''), listed.widthInFontSizes),
        choices: listed.choices,
        choiceLines: listed.choiceLines,
        choiceValues: [of(''), ...TIME_ZONE_KEYS.map(of)],
      }],
    }
  })
}

// Spec: FO-16, FR-157, IC-162, CM-98, T-280, IMPS-750
// Why: settling the amount only holds it (timeShiftDraftStateMachine); IC-162 asks QN-14 and is dim while no amount is held.
/** @purity pure */
export function timeShiftField(screen: ScreenSession['screen'], language: DisplayLanguage): PropertyField {
  const unit = timeZoneFieldWord('shiftUnit', language)
  const held = screen.currentTimeShiftDraftState
  const amount = held.kind === 'amountHeld' ? shiftAmountText(held.shiftMinutes) : ''
  const entryWord = iconLabel(TIME_SHIFT_ENTRY, language)
  return {
    row: TIME_SHIFT_ENTRY,
    name: entryWord,
    text: '',
    isEditable: true,
    unit,
    controls: [
      { ...settingsControl(TIME_SHIFT_KEY, 'text', amount, widthOf(unit, null, SETTINGS_CONSTANTS.halfWidthCharWidthOfFont)), hint: iconHint(TIME_SHIFT_ENTRY, language) },
      {
        ...settingsControl(TIME_SHIFT_ENTRY_KEY, 'text', '', widthOf(entryWord, null, SETTINGS_CONSTANTS.halfWidthCharWidthOfFont)),
        press: entryWord,
        hint: iconHint(TIME_SHIFT_ENTRY, language),
        ...(held.kind === 'amountHeld' ? {} : DISABLED_ENTRY),
      },
    ],
  }
}
