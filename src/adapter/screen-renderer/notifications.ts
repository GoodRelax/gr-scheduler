// File: ScreenRenderer: Fills the notifications and the confirmation of the screen description.
// @unit      UF-67   (docs/spec/05-07-design.md, table T-075)
// @component ScreenRenderer, layer Adapter (table T-062)
// @purity    pure

import type {
  Confirmation,
  ConfirmationAnswer,
  ConfirmationItem,
  DisplayLanguage,
  PrimaryModifier,
  LinkedWords,
  Notification,
  RaisedNotification,
  ScreenViewReadings,
  ParentTaskChoice,
} from './screen-renderer'
import { primaryModifierOf, withKeyNames } from './tooltips'
import { displayLanguageOf } from './screen-renderer'
import {
  NOTIFICATION_MANNER_OF_REASON,
  NOTIFICATION_WORDS_ROW_OF_REASON,
  standingNotificationsIn,
  type NotificationReason,
  type ScreenSession,
} from '../../use-case/advance-screen-session/advance-screen-session'
import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import { dayOf, instantOf, textOfInstant, timeZoneRowOf, type SkippedBaseline } from '../../entity/document-model/schedule/schedule'
import { clockTextOf, planDateText } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import { dateText, NO_NAME_WORD } from './table-window'
import displayWords from './display-words.json'

const STARTUP_PENDING_MANNER = 'NT-4'

const ZONE_WORDS_BY_ROW = new Map(displayWords.timeZones.map((entry) => [entry.specTableRowId, entry.label]))

const TIME_ZONE_FIELD_WORDS = new Map(displayWords.timeZoneField.map((entry) => [entry.part, entry.text]))

type Slots = Readonly<Record<string, string>>

const WHOLE_SCHEDULE_SHIFT_WORDS = new Map(displayWords.wholeScheduleShiftField.map((entry) => [entry.part, entry.text]))

const MINUTE_DIGITS = 2

const HOUR_DIGITS = 2

// Spec: IMPS-739
// Why: a zero offset as plus-minus; ASCII signs otherwise.
/** @purity pure */
function offsetSignOf(offsetMinutes: number): string {
  if (offsetMinutes === 0) return '±'
  return offsetMinutes < 0 ? '-' : '+'
}

// Spec: FR-156, T-376, IMPS-739
// Why: the hour padded to two digits as well (JDG-2463), so the head lines of the list stand aligned.
/** @purity pure */
export function zoneOffsetTextOf(offsetMinutes: number): string {
  const magnitude = Math.abs(offsetMinutes)
  const hours = String(Math.floor(magnitude / MINUTES_PER_HOUR)).padStart(HOUR_DIGITS, '0')
  const minutes = String(magnitude % MINUTES_PER_HOUR).padStart(MINUTE_DIGITS, '0')
  return `${offsetSignOf(offsetMinutes)}${hours}:${minutes}`
}

// Spec: FR-017, FR-156, T-376, IMPS-715
/** @purity pure */
export function timeZoneAbbreviationOf(key: string, language: DisplayLanguage): string {
  const row = timeZoneRowOf(key)
  if (row === null) return key
  if (row.abbreviation !== null) return row.abbreviation
  const magnitude = Math.abs(row.offsetMinutes)
  const minutes = magnitude % MINUTES_PER_HOUR
  const hours = `${offsetSignOf(row.offsetMinutes)}${Math.floor(magnitude / MINUTES_PER_HOUR)}`
  const offset = minutes === 0 ? hours : `${hours}:${String(minutes).padStart(MINUTE_DIGITS, '0')}`
  return timeZoneFieldWord('offsetName', language).replace('{offset}', offset)
}

// Spec: FR-156, T-376, FR-038, IMPS-739
// Why: zoneHead holds the offset and abbreviation, the place stands under it; a key outside shows itself.
/** @purity pure */
export function timeZoneLinesOf(key: string, language: DisplayLanguage): readonly [string, string] {
  const row = timeZoneRowOf(key)
  const place = row === null ? undefined : ZONE_WORDS_BY_ROW.get(row.specTableRowId)?.[language]
  if (row === null || place === undefined) return [key, '']
  const shape = row.abbreviation === null
    ? timeZoneFieldWord('zoneHead', language).replace(' {abbreviation}', '')
    : timeZoneFieldWord('zoneHead', language).replace('{abbreviation}', row.abbreviation)
  return [shape.replace('{offset}', zoneOffsetTextOf(row.offsetMinutes)), place]
}

// Spec: FO-14, FO-16, QN-14, BS-3
/** @purity pure */
export function timeZoneFieldWord(part: string, language: DisplayLanguage): string {
  return TIME_ZONE_FIELD_WORDS.get(part)?.[language] ?? ''
}

// Spec: TX-1, T-375
/** @purity pure */
export function shownDateTimeOf(stored: string): string {
  const instant = instantOf(stored)
  const day = instant === null ? null : dayOf(textOfInstant(instant))
  if (instant === null || day === null) return stored
  return `${planDateText(day, true)} ${clockTextOf(instant)}`
}

const MINUTES_PER_HOUR = 60

// Spec: FR-157, BS-3
/** @purity pure */
export function shiftAmountText(minutes: number): string {
  const size = Math.abs(minutes)
  const sign = minutes < 0 ? '-' : '+'
  return `${sign}${Math.floor(size / MINUTES_PER_HOUR)}:${String(size % MINUTES_PER_HOUR).padStart(2, '0')}`
}

// Why: EditDocument's preview, restated by shape: ScreenRenderer declares no edge to that component (check 59).
export interface TimeShiftPreview {
  readonly minutes: number
  readonly taskCount: number
  readonly outsideCount: number
  readonly example: { readonly name: string | null; readonly before: string; readonly after: string } | null
}

// Spec: QN-14, BS-3, FR-157, IMPS-747
// Why: the lines under the question are composed when it is raised; names are document values and are not translated.
/** @purity pure */
export function timeShiftQuestionItems(
  preview: TimeShiftPreview,
  session: ScreenSession,
): readonly { readonly name: string | null; readonly isShownOnAnotherTaskGroup: boolean }[] {
  const language = displayLanguageOf(session)
  const line = (part: string, slots: Slots): string => timeZoneLine(language, part, slots)
  const lines = [
    line('shiftAmountLine', { amount: shiftAmountText(preview.minutes) }),
    line('shiftTaskCountLine', { count: String(preview.taskCount) }),
    line('shiftOutsideCountLine', { count: String(preview.outsideCount) }),
    ...(preview.example === null
      ? []
      : [line('shiftExampleLine', {
          name: preview.example.name ?? '',
          before: shownDateTimeOf(preview.example.before),
          after: shownDateTimeOf(preview.example.after),
        })]),
  ]
  return lines.map((name) => ({ name, isShownOnAnotherTaskGroup: false }))
}

// Spec: FO-17, WH-1, WH-2, WH-11, WH-12
/** @purity pure */
export function wholeScheduleShiftFieldWord(part: string, language: DisplayLanguage): string {
  return WHOLE_SCHEDULE_SHIFT_WORDS.get(part)?.[language] ?? ''
}

// Why: EditDocument's preview, restated by shape: ScreenRenderer declares no edge to that component (check 59).
export interface WholeScheduleShiftPreview {
  readonly currentStart: string
  readonly typedStart: string
  readonly newStart: string
  readonly isNewStartNonWorking: boolean
  readonly workingDays: number
  readonly taskCount: number
  readonly pulledCount: number
  readonly outsideCount: number
  readonly example: { readonly name: string | null; readonly before: string; readonly after: string } | null
}

/** @purity pure */
function slotted(word: string, slots: Slots): string {
  return Object.entries(slots).reduce((text, [slot, value]) => text.replace(`{${slot}}`, value), word)
}

// Spec: IMPS-2110, RS-112, RS-113
export type DatePlaceEntity = 'task' | 'milestone' | 'project' | 'commentBox' | 'highlightBox' | 'baselineTask' | 'exceptionDay'

// Why: an exception day is told in its calendar, by its name or else its order there; a highlight box by the task groups it covers.
export interface DatePlace {
  readonly entity: DatePlaceEntity
  readonly name: string | null
  readonly uid: number | null
  readonly column: string
  readonly at: string
  readonly calendar?: { readonly name: string | null; readonly uid: number | null }
  readonly number?: number
  readonly taskGroups?: { readonly first: string | null; readonly last: string | null }
}

export interface OffsetDateValueTold {
  readonly place: DatePlace | null
  readonly value: string | null
  readonly converted: string | null
  readonly zone: string
  readonly fromZone: string | null
}

const DATE_PLACE_WORDS = new Map(displayWords.datePlaces.map((entry) => [entry.part, entry.text]))

type ColumnWords = Readonly<Partial<Record<DatePlaceEntity, Readonly<Record<string, string>>>>>

// Why: the field the properties panel shows for the column (table T-016); a milestone shows one date field for start and finish.
const PROPERTY_ROW_OF_DATE_COLUMN: ColumnWords = {
  task: { start: 'PR-3', finish: 'PR-47', actualStart: 'PR-4', actualFinish: 'PR-6', plannedResume: 'PR-7', deadline: 'PR-10' },
  milestone: { start: 'PR-35', finish: 'PR-35', actualStart: 'PR-36', actualFinish: 'PR-36', plannedResume: 'PR-7', deadline: 'PR-10' },
  baselineTask: { start: 'PR-3', finish: 'PR-47' },
}

const DATE_PLACE_PART_OF_COLUMN: ColumnWords = {
  task: { actualStop: 'taskStop' },
  milestone: { actualStop: 'taskStop' },
  project: { startDate: 'projectStartDate', statusDate: 'projectStatusDate', creationDate: 'projectCreationDate' },
  commentBox: { dateTime: 'leaderTargetDateTime' },
  exceptionDay: { fromDate: 'exceptionFromDate', toDate: 'exceptionToDate' },
  highlightBox: { firstDay: 'highlightBoxFirstDay', lastDay: 'highlightBoxLastDay' },
}

/** @purity pure */
export function datePlaceWord(part: string, language: DisplayLanguage): string {
  return DATE_PLACE_WORDS.get(part)?.[language] ?? NO_WORDS
}

/** @purity pure */
function datePlaceColumnWord(place: DatePlace, language: DisplayLanguage): string | null {
  const row = PROPERTY_ROW_OF_DATE_COLUMN[place.entity]?.[place.column]
  if (row !== undefined) return displayWords.properties.find((entry) => entry.specTableRowId === row)?.label[language] ?? null
  const part = DATE_PLACE_PART_OF_COLUMN[place.entity]?.[place.column]
  return part === undefined ? null : datePlaceWord(part, language)
}

// Why: the slots of a word filled in one pass, so a brace a file's name or value holds is never read as a slot.
/** @purity pure */
export function filledOnce(word: string, slots: Slots): string {
  return word.replace(/\{(\w+)\}/g, /** @purity pure */ (whole: string, slot: string) => slots[slot] ?? whole)
}

/** @purity pure */
function datePlaceShapeOf(place: DatePlace): string {
  if (place.entity === 'project') return 'unnamed'
  if (place.entity === 'exceptionDay') return place.name === null ? 'inCalendarNumbered' : 'inCalendarNamed'
  if (place.entity === 'highlightBox') return place.taskGroups?.first === place.taskGroups?.last ? 'overTaskGroup' : 'overTaskGroups'
  return place.uid === null ? 'named' : 'namedWithUid'
}

// Spec: IMPS-2110
/** @purity pure */
export function datePlaceText(place: DatePlace, language: DisplayLanguage): string {
  const column = datePlaceColumnWord(place, language)
  if (column === null) return place.at
  const entity = datePlaceWord(place.entity === 'milestone' ? 'task' : place.entity, language)
  const calendar = place.calendar === undefined ? '' : filledOnce(datePlaceWord('calendarOwner', language), {
    entity: datePlaceWord('calendar', language), name: place.calendar.name ?? '', uid: String(place.calendar.uid ?? ''),
  })
  return filledOnce(datePlaceWord(datePlaceShapeOf(place), language), {
    entity, column, calendar,
    name: place.name ?? '', uid: String(place.uid ?? ''), number: String(place.number ?? ''),
    taskGroup: datePlaceWord('taskGroup', language), taskGroups: datePlaceWord('taskGroups', language),
    first: place.taskGroups?.first ?? '', last: place.taskGroups?.last ?? '',
  })
}

const OFFSET_DATE_REASONS: ReadonlySet<string> = new Set(['RS-112', 'RS-113'])

/** @purity pure */
function offsetDateSlotsOf(told: OffsetDateValueTold, language: DisplayLanguage): Slots {
  return {
    place: told.place === null ? '' : datePlaceText(told.place, language),
    value: told.value ?? '',
    converted: told.converted ?? '',
    zone: told.zone,
    fromZone: told.fromZone ?? '',
  }
}

interface ReportLineShape {
  readonly reason: string
  readonly count: number | null
  readonly text: string
}

// Spec: IMPS-2110, MG-15, U-62
// Why: the Import Report Dialog line of RS-112 or RS-113 holds its count inside the words, so the count is not drawn again after them.
/** @purity pure */
export function offsetDateLineNamed<T extends ReportLineShape>(
  line: T,
  told: OffsetDateValueTold | null | undefined,
  language: DisplayLanguage,
): T {
  if (told == null || !OFFSET_DATE_REASONS.has(line.reason)) return line
  return { ...line, text: filledOnce(line.text, { ...offsetDateSlotsOf(told, language), count: String(line.count ?? '') }), count: null }
}

// Spec: MG-4, RS-115, T-290
// Why: the PF rows of table T-224 joined by ','; the words come from documentInfoItems in the language drawn.
export interface ProfileItemsTold {
  readonly items: string
}

export type InsertedValues = OffsetDateValueTold | ProfileItemsTold

const PROFILE_ITEMS_REASON = 'RS-115'

const PROFILE_ROW_SEPARATOR = ','

// Why: the joining marks the note of reportedCounts in table T-290 names for RS-115 (U+3001 in Japanese).
const PROFILE_ITEMS_JOINER: Readonly<Record<DisplayLanguage, string>> = { ja: '\u3001', en: ', ' }

const DOCUMENT_INFO_ITEM_WORDS = new Map(displayWords.documentInfoItems.map((entry) => [entry.specTableRowId, entry.text]))

// Spec: MG-4, RS-115, U-62
/** @purity pure */
function profileItemsText(told: ProfileItemsTold, language: DisplayLanguage): string {
  return told.items
    .split(PROFILE_ROW_SEPARATOR)
    .map((row) => DOCUMENT_INFO_ITEM_WORDS.get(row)?.[language] ?? row)
    .join(PROFILE_ITEMS_JOINER[language])
}

// Spec: U-62, T-290, IMPS-2110, MG-15, MG-4
// Why: RS-112 and RS-113 take the date values, RS-115 the profile items; none draws its count again after the words.
/** @purity pure */
export function reportLineNamed<T extends ReportLineShape>(
  line: T,
  values: InsertedValues | null | undefined,
  language: DisplayLanguage,
): T {
  if (values == null) return line
  if ('items' in values) {
    if (line.reason !== PROFILE_ITEMS_REASON) return line
    return { ...line, text: filledOnce(line.text, { items: profileItemsText(values, language) }), count: null }
  }
  return offsetDateLineNamed(line, values, language)
}

// Spec: BS-3, WH-11
/** @purity pure */
function timeZoneLine(language: DisplayLanguage, part: string, slots: Slots): string {
  return slotted(timeZoneFieldWord(part, language), slots)
}

// Spec: QN-15, WH-2, WH-11, TX-12
/** @purity pure */
export function wholeScheduleShiftQuestionItems(
  preview: WholeScheduleShiftPreview,
  session: ScreenSession,
): readonly { readonly name: string | null; readonly isShownOnAnotherTaskGroup: boolean }[] {
  const language = displayLanguageOf(session)
  const own = (part: string, slots: Slots): string => slotted(wholeScheduleShiftFieldWord(part, language), slots)
  const example = preview.example
  const lines = [
    own('startLine', { before: dateText(preview.currentStart), after: dateText(preview.typedStart) }),
    ...(preview.isNewStartNonWorking ? [own('holidayStartLine', { typed: dateText(preview.typedStart), start: dateText(preview.newStart) })] : []),
    own('workingDaysLine', { count: String(preview.workingDays) }),
    timeZoneLine(language, 'shiftTaskCountLine', { count: String(preview.taskCount) }),
    own('pulledCountLine', { count: String(preview.pulledCount) }),
    timeZoneLine(language, 'shiftOutsideCountLine', { count: String(preview.outsideCount) }),
    ...(example === null ? [] : [timeZoneLine(language, 'shiftExampleLine', { name: example.name ?? '', before: dateText(example.before), after: dateText(example.after) })]),
  ]
  return lines.map((name) => ({ name, isShownOnAnotherTaskGroup: false }))
}

const CONFIRMATION_BY_ANSWER = new Map(
  displayWords.confirmation.map((entry) => [entry.answer, entry]),
)

const MANNERS_BY_ROW = new Map(displayWords.notifications.map((entry) => [entry.specTableRowId, entry]))

const REASONS_BY_ROW = new Map(displayWords.reasons.map((entry) => [entry.specTableRowId, entry]))

const QUESTIONS_BY_ROW = new Map(displayWords.questions.map((entry) => [entry.specTableRowId, entry]))

const INVARIANTS_BY_ROW = new Map(displayWords.invariants.map((entry) => [entry.specTableRowId, entry]))

const CHOICES_BY_PART = new Map(displayWords.parentTaskChoice.map((entry) => [entry.part, entry]))

const PARENT_TASK_CHOICE_QUESTION = 'QN-12'

const PARENT_TASK_CHOICE_LINKS = 'links'

type ReasonCell = 'text' | 'nextStep'

const UNLISTED_REASON_ROW = 'RS-15'

const UNLISTED_QUESTION_ROW = 'QN-8'

const SHOWN_ON_ANOTHER_TASK_GROUP = 'shownOnAnotherTaskGroup'

const MARKS_BY_KEY = new Map(displayWords.confirmationMarks.map((entry) => [entry.mark, entry]))

const NOTIFICATION_DISMISS_ANSWER = 'dismiss'

const DISMISS_BY_ANSWER = new Map(displayWords.notificationDismiss.map((entry) => [entry.answer, entry]))

const DISMISS_KEY_ROW_SEPARATOR = '/'

const DISMISS_KEY_NOTIFICATION_SEPARATOR = '+'

const NO_WORDS = ''

export interface HeadMarked {
  readonly mark: string
  readonly markName: string
}

interface NotificationMarkRow {
  readonly specTableRowId: string
  readonly mark: string
  readonly reasons: readonly string[]
  readonly manners: readonly string[]
  readonly questions: boolean
  readonly gatheredRank: number | null
  readonly name: Readonly<Record<DisplayLanguage, string>>
}

const NOTIFICATION_MARK_ROWS: readonly NotificationMarkRow[] = displayWords.notificationMarks

const NO_HEAD_MARK: HeadMarked = { mark: NO_WORDS, markName: NO_WORDS }

type MarkedReason = Pick<RaisedNotification, 'reason' | 'manner'>

/** @purity pure */
function headMarkOfRow(row: NotificationMarkRow | undefined, language: DisplayLanguage): HeadMarked {
  if (row === undefined) return NO_HEAD_MARK
  return { mark: row.mark, markName: row.name[language] }
}

/** @purity pure */
function isMarkedBy(row: NotificationMarkRow, reason: MarkedReason): boolean {
  return row.reasons.includes(reason.reason) || row.manners.includes(reason.manner)
}

/** @purity pure */
function gatheredRank(row: NotificationMarkRow): number {
  return row.gatheredRank ?? NOTIFICATION_MARK_ROWS.length
}

// Spec: T-747, NK-1, NK-2, NK-3, NK-4, IMPS-2104, IMPS-2105
// Why: each reason takes the topmost row naming it; a card gathering several (NT-4) keeps the lowest gatheredRank, IMPS-2104's order read by the generator.
/** @purity pure */
export function reasonsHeadMark(reasons: readonly MarkedReason[], language: DisplayLanguage): HeadMarked {
  const rows = reasons
    .map((reason) => NOTIFICATION_MARK_ROWS.find((row) => isMarkedBy(row, reason)))
    .filter((row): row is NotificationMarkRow => row !== undefined)
  return headMarkOfRow([...rows].sort((a, b) => gatheredRank(a) - gatheredRank(b))[0], language)
}

// Spec: T-747, IMPS-2104
/** @purity pure */
export function reasonHeadMark(reason: string, language: DisplayLanguage): HeadMarked {
  const mannerOf: Readonly<Partial<Record<string, string>>> = NOTIFICATION_MANNER_OF_REASON
  return reasonsHeadMark([{ reason, manner: mannerOf[reason] ?? NO_WORDS }], language)
}

// Spec: T-747, NK-5, IMPS-2104
/** @purity pure */
export function questionHeadMark(language: DisplayLanguage): HeadMarked {
  return headMarkOfRow(NOTIFICATION_MARK_ROWS.find((row) => row.questions), language)
}

/** @purity pure */
export function converterAddress(): string {
  return NOT_STORED_DOWNLOAD_ADDRESS['S-638']
}

// Spec: FR-073, S-350, S-638
const ADDRESS_SLOT_ROWS: readonly (readonly [string, keyof typeof NOT_STORED_DOWNLOAD_ADDRESS])[] = [
  ['{downloadUrl}', 'S-350'],
  ['{converterUrl}', 'S-638'],
]

// Why: a word names a setting in braces, e.g. {importMaxBytes}; its value is never copied into the word.
const SETTING_SLOT = /\{([A-Za-z]+)\}/g

/** @purity pure */
function answerText(answer: string, language: DisplayLanguage): string {
  const word = CONFIRMATION_BY_ANSWER.get(answer)?.text[language]
  if (word === undefined) return NO_WORDS
  return word === '' ? NO_WORDS : word
}

/** @purity pure */
function mannerText(manner: string, language: DisplayLanguage): string {
  const word = MANNERS_BY_ROW.get(manner)?.manner[language]
  if (word === undefined) return NO_WORDS
  return word === '' ? NO_WORDS : word
}

/** @purity pure */
function reasonCell(row: string, cell: ReasonCell, language: DisplayLanguage): string | undefined {
  return REASONS_BY_ROW.get(row)?.[cell][language]
}

/** @purity pure */
export function downloadPageAddress(): string {
  return NOT_STORED_DOWNLOAD_ADDRESS['S-350']
}

const RELAY_PAGE_SLOT = '{relayPageUrl}'

// Spec: FR-073, IMPS-1009, IMPS-1010, RS-103
/** @purity pure */
export function linkedWordsOf(word: string, relayPageAddress: string | null = null): LinkedWords | null {
  for (const [slot, row] of ADDRESS_SLOT_ROWS) {
    const at = word.indexOf(slot)
    if (at >= 0) return { before: word.slice(0, at), address: NOT_STORED_DOWNLOAD_ADDRESS[row], after: word.slice(at + slot.length) }
  }
  const at = relayPageAddress === null ? -1 : word.indexOf(RELAY_PAGE_SLOT)
  if (at >= 0 && relayPageAddress !== null) {
    return { before: word.slice(0, at), address: relayPageAddress, after: word.slice(at + RELAY_PAGE_SLOT.length) }
  }
  return null
}

// Spec: IMPS-1128
/** @purity pure */
function settingsFilledWord(word: string): string {
  const settings: Readonly<Record<string, unknown>> = SETTINGS_CONSTANTS
  return word.replace(SETTING_SLOT, /** @purity semi-pure-immutable */ (slot: string, name: string) => {
    const value = Object.hasOwn(settings, name) ? settings[name] : undefined
    return typeof value === 'number' || typeof value === 'string' ? String(value) : slot
  })
}

/** @purity pure */
function filledWord(word: string, relayPageAddress: string | null): string {
  const settled = settingsFilledWord(word)
  const linked = linkedWordsOf(settled, relayPageAddress)
  return linked === null ? settled : linked.before + linked.address + linked.after
}

// Spec: FR-076, NT-1
/** @purity pure */
function reasonWord(reason: string, cell: ReasonCell, language: DisplayLanguage, relayPageAddress: string | null = null): string {
  return filledWord(unfilledReasonWord(reason, cell, language), relayPageAddress)
}

// Spec: FR-073, RS-103
/** @purity pure */
export function reasonNextStepLink(reason: string, language: DisplayLanguage, relayPageAddress: string | null = null): LinkedWords | null {
  return linkedWordsOf(settingsFilledWord(unfilledReasonWord(reason, 'nextStep', language)), relayPageAddress)
}

// Spec: IMPS-1127
// Why: a row that shares another row's words prints that row's (CR-712 X-3); an unknown row is itself.
/** @purity pure */
function wordsRowOf(reason: string): string {
  const shared: Readonly<Partial<Record<string, NotificationReason>>> = NOTIFICATION_WORDS_ROW_OF_REASON
  return shared[reason] ?? reason
}

// Spec: IMPS-1125, IMPS-1126, IMPS-1134
/** @purity pure */
function unfilledReasonWord(reason: string, cell: ReasonCell, language: DisplayLanguage): string {
  const row = wordsRowOf(reason)
  const invariant = INVARIANTS_BY_ROW.get(row)
  // Trap: never fall back to RS-15 for a row of table T-220, even while its word is empty.
  if (invariant !== undefined) return invariant[cell][language]
  const word = reasonCell(row, cell, language)
  if (word !== undefined) return word
  const unlisted = reasonCell(UNLISTED_REASON_ROW, cell, language)
  if (unlisted !== undefined) return unlisted
  return NO_WORDS
}

/** @purity pure */
export function questionCell(row: string, language: DisplayLanguage, primaryModifier: PrimaryModifier): string | undefined {
  const word = QUESTIONS_BY_ROW.get(row)?.text[language]
  if (word === undefined) return undefined
  return word === '' ? undefined : withKeyNames(word, language, primaryModifier)
}

// Spec: IMPS-1136
/** @purity pure */
function questionText(question: string, language: DisplayLanguage, primaryModifier: PrimaryModifier): string {
  const word = questionCell(question, language, primaryModifier)
  if (word !== undefined) return settingsFilledWord(word)
  const unlisted = questionCell(UNLISTED_QUESTION_ROW, language, primaryModifier)
  if (unlisted !== undefined) return unlisted
  return NO_WORDS
}

/** @purity pure */
function shownOnAnotherTaskGroupMark(language: DisplayLanguage): string {
  const word = MARKS_BY_KEY.get(SHOWN_ON_ANOTHER_TASK_GROUP)?.text[language]
  if (word === undefined) return NO_WORDS
  return word === '' ? NO_WORDS : word
}

/** @purity pure */
function dismissText(language: DisplayLanguage): string {
  const word = DISMISS_BY_ANSWER.get(NOTIFICATION_DISMISS_ANSWER)?.text[language]
  if (word === undefined) return NO_WORDS
  return word === '' ? NO_WORDS : word
}

// Spec: NT-8
/** @purity pure */
export function dismissKeyOf(raised: RaisedNotification): string {
  const name = raised.callerName ?? null
  return raised.manner + DISMISS_KEY_ROW_SEPARATOR + raised.reason + (name === null ? '' : DISMISS_KEY_ROW_SEPARATOR + name)
}

// Spec: NT-7
/** @purity pure */
export function confirmationAnswers(language: DisplayLanguage, isKeyAnswered: boolean): readonly ConfirmationAnswer[] {
  return [...CONFIRMATION_BY_ANSWER.keys()].map((answer) => ({
    answer,
    text: answerText(answer, language),
    isKeyAnswered,
  }))
}

// Spec: FR-023
/** @purity pure */
export function reasonSurfaceWords(
  reason: string,
  language: DisplayLanguage,
): { readonly text: string; readonly nextStep: string; readonly dismissText: string } {
  return {
    text: reasonWord(reason, 'text', language),
    nextStep: reasonWord(reason, 'nextStep', language),
    dismissText: dismissText(language),
  }
}

// Why: joined by a line break, which adds no word and drops no text.
const GATHERED_TEXT_SEPARATOR = '\n'

const NO_NEXT_STEPS: readonly string[] = []

/** @purity pure */
function isStartupPending(notification: Notification): boolean {
  return notification.manner === STARTUP_PENDING_MANNER
}

const COUNT_SLOT = '{count}'

const CALLER_NAME_SLOT = '{name}'

export interface NotificationSlotValues {
  readonly callerName?: string | null
  readonly fieldName?: string | null
  readonly characterLimit?: number | null
}

// Spec: IMPS-2222, IMPS-2223, IMPS-2224, SCN-381, SCN-384
const LIMIT_FORMAT = new Intl.NumberFormat('en-US')

/** @purity pure */
export function characterCountText(count: number): string {
  return LIMIT_FORMAT.format(count)
}

/** @purity pure */
function fieldLimitText(word: string, raised: NotificationSlotValues): string {
  if (raised.fieldName == null || raised.characterLimit == null) return word
  const limited = word.split('{limit}').join(characterCountText(raised.characterLimit))
  const name = raised.fieldName
  return limited.replace(/\{field\}(.?)/gu, (_whole, next: string) => (/[A-Za-z0-9]$/.test(name) && /[^\x00-\x7F]/.test(next) ? `${name} ${next}` : `${name}${next}`))
}

const UNNAMED_CALLER_WORD = displayWords.defaultNames.find((entry) => entry.use === 'caller')?.text

// Why: the name GoodRelax Scheduler Relay took from MCP initialize (ED-2); a caller that gave none reads as the dictionary's word (RS-106).
/** @purity pure */
function callerNamedText(word: string, callerName: string | null, language: DisplayLanguage): string {
  if (!word.includes(CALLER_NAME_SLOT)) return word
  return word.split(CALLER_NAME_SLOT).join(callerName ?? UNNAMED_CALLER_WORD?.[language] ?? NO_WORDS)
}

// Spec: IMPS-2108, RS-109
// Why: the value is a text of the file and goes in last, so no brace the file holds is read as a slot.
/** @purity pure */
function mspdiValueNamedText(word: string, unusable: ScreenViewReadings['unusableMspdiValue']): string {
  if (unusable == null) return word
  return word.split('{element}').join(unusable.element).split('{value}').join(unusable.value)
}

const TASK_GROUP_ID_SLOT = '{taskGroupId}'

/** @purity pure */
function taskGroupIdNamedText(word: string, taskGroupId: string | undefined): string {
  return taskGroupId === undefined ? word : word.split(TASK_GROUP_ID_SLOT).join(taskGroupId)
}

// Spec: NT-3, IMPS-2033, RS-98, JDG-4568
/** @purity pure */
function countedText(word: string, affectedCount: number | null): Pick<Notification, 'text' | 'affectedCount'> {
  if (word.includes(TASK_GROUP_ID_SLOT)) return { text: word, affectedCount: null }
  if (affectedCount === null || !word.includes(COUNT_SLOT)) return { text: word, affectedCount }
  return { text: word.split(COUNT_SLOT).join(String(affectedCount)), affectedCount: null }
}

const SLOPE_LIMIT_WORD = displayWords.propertyField.find((entry) => entry.part === 'slopeLimit')?.text

const SLOPE_LIMIT_REASON = 'RS-86'

// Spec: IMPS-2122, TX-13, RS-86
/** @purity pure */
function slopeLimitLines(reason: string, limit: string | null | undefined, language: DisplayLanguage): readonly string[] {
  const word = SLOPE_LIMIT_WORD?.[language]
  if (reason !== SLOPE_LIMIT_REASON || limit == null || word === undefined) return []
  return [word.replace('{limit}', limit)]
}

// Spec: RS-140, MR-10, IV-4, IMPS-933
/** @purity pure */
function loopTaskLines(reason: string, names: ScreenViewReadings['loopTaskNames'], language: DisplayLanguage): readonly string[] {
  if ((reason !== 'RS-140' && reason !== 'IV-4') || names == null) return []
  return names.map(/** @purity pure */ (name) => filledOnce(lineWordOf(reason, 'line', language), { taskName: shownNameOf(name, language) }))
}

const SHOWN_MERGE_ITEMS = 10

// Spec: MG-21, RS-147
/** @purity pure */
function mergeItemLines(reason: string, items: ScreenViewReadings['refusedMergeItems'], language: DisplayLanguage): readonly string[] {
  if (reason !== 'RS-147' || items == null) return []
  const lines = items.slice(0, SHOWN_MERGE_ITEMS).map(/** @purity pure */ (item) => {
    const taskGroupName = shownNameOf(item.taskGroupName, language)
    return item.kind === 'taskGroup'
      ? filledOnce(lineWordOf(reason, 'line', language), { taskGroupName })
      : filledOnce(lineWordOf(reason, 'lineTask', language), { taskName: shownNameOf(item.taskName, language), taskGroupName })
  })
  const more = items.length - lines.length
  return more === 0 ? lines : [...lines, filledOnce(lineWordOf(reason, 'lineMore', language), { count: String(more) })]
}

const KEPT_PARENT_TASK_REASON = 'RS-150'

// Spec: HM-13, RS-150
// Why: the names as they stood at the move; the last one is the task moved last, and a null parentTask is a task without a parent.
interface KeptParentTaskTold {
  readonly taskUid: number
  readonly taskName: string | null
  readonly taskGroupName: string | null
  readonly parentTask: { readonly name: string | null } | null
}

export interface KeptParentTaskReadings {
  readonly keptParentTasks?: readonly KeptParentTaskTold[] | undefined
}

// Spec: HM-13, RS-150, SQ-1
/** @purity pure */
function keptParentTaskWords(reason: string, tasks: KeptParentTaskReadings['keptParentTasks'], language: DisplayLanguage): Pick<Notification, 'text' | 'nextSteps' | 'affectedCount'> | null {
  const last = tasks?.[tasks.length - 1]
  if (reason !== KEPT_PARENT_TASK_REASON || tasks === undefined || last === undefined) return null
  const slots = {
    taskGroupName: shownNameOf(last.taskGroupName, language),
    taskName: shownNameOf(last.taskName, language),
    parentTaskName: shownNameOf(last.parentTask?.name, language),
    count: String(tasks.length - 1),
  }
  /** @purity pure */
  const told = (text: string, nextStep: string) => ({
    text: filledOnce(lineWordOf(reason, text, language), slots),
    nextSteps: [filledOnce(lineWordOf(reason, nextStep, language), slots)],
    affectedCount: null,
  })
  if (tasks.length > 2) return told('textMore', 'nextStepMore')
  if (tasks.length === 2) return told('textOneMore', 'nextStepMore')
  return last.parentTask === null ? told('textWithoutParent', 'nextStepWithoutParent') : told('text', 'nextStep')
}

// Spec: MG-23, RS-149, S-125
/** @purity pure */
function tooDeepNamedText(reason: string, word: string, taskGroup: ScreenViewReadings['tooDeepTaskGroup'], language: DisplayLanguage): string {
  if (reason !== 'RS-149' || taskGroup == null) return word
  return filledOnce(word, { taskGroupName: shownNameOf(taskGroup.name, language), maxDepth: String(SETTINGS_CONSTANTS.maxGroupDepth) })
}

/** @purity pure */
function toldNotification(raised: RaisedNotification, language: DisplayLanguage, readings: Pick<ScreenViewReadings, 'keptParentTasks' | 'relayPageAddress' | 'unusableMspdiValue' | 'refusedSlopeLimit' | 'refusedMergeItems' | 'tooDeepTaskGroup' | 'loopTaskNames' | 'refusedTaskGroupIds'>): Notification {
  const relayPageAddress = readings.relayPageAddress ?? null
  const nextStep = tooDeepNamedText(raised.reason, reasonWord(raised.reason, 'nextStep', language, relayPageAddress), readings.tooDeepTaskGroup, language)
  const link = reasonNextStepLink(raised.reason, language, relayPageAddress)
  const named = callerNamedText(reasonWord(raised.reason, 'text', language), raised.callerName ?? null, language)
  const counted = countedText(named, raised.affectedCount)
  return {
    manner: raised.manner,
    mannerText: mannerText(raised.manner, language),
    ...reasonsHeadMark([raised], language),
    ...counted,
    text: tooDeepNamedText(raised.reason, fieldLimitText(mspdiValueNamedText(taskGroupIdNamedText(counted.text, readings.refusedTaskGroupIds?.get(raised.reason)), readings.unusableMspdiValue), raised), readings.tooDeepTaskGroup, language),
    nextSteps: [
      ...loopTaskLines(raised.reason, readings.loopTaskNames, language),
      ...mergeItemLines(raised.reason, readings.refusedMergeItems, language),
      ...slopeLimitLines(raised.reason, readings.refusedSlopeLimit, language),
      ...(nextStep === NO_WORDS ? NO_NEXT_STEPS : [nextStep]),
    ],
    ...keptParentTaskWords(raised.reason, readings.keptParentTasks, language),
    ...(link === null ? {} : { nextStepLinks: [link] }),
    dismissText: dismissText(language),
    dismissKey: dismissKeyOf(raised),
    raisedNotifications: [raised],
  }
}

/** @purity pure */
function gatheredNextStepLinks(pending: readonly Notification[]): Pick<Notification, 'nextStepLinks'> {
  if (!pending.some((notification) => notification.nextStepLinks !== undefined)) return {}
  return {
    nextStepLinks: pending.flatMap((notification) =>
      notification.nextSteps.map((_step, index) => notification.nextStepLinks?.[index] ?? null)),
  }
}

/** @purity pure */
function gatheredStartupNotification(pending: readonly Notification[], language: DisplayLanguage): Notification {
  return {
    manner: STARTUP_PENDING_MANNER,
    mannerText: mannerText(STARTUP_PENDING_MANNER, language),
    ...reasonsHeadMark(pending.flatMap((notification) => notification.raisedNotifications), language),
    text: pending.map((notification) => notification.text).join(GATHERED_TEXT_SEPARATOR),
    nextSteps: pending.flatMap((notification) => notification.nextSteps),
    ...gatheredNextStepLinks(pending),
    affectedCount: null,
    dismissText: dismissText(language),
    dismissKey: pending.map((notification) => notification.dismissKey).join(DISMISS_KEY_NOTIFICATION_SEPARATOR),
    raisedNotifications: pending.flatMap((notification) => notification.raisedNotifications),
  }
}

// Spec: NT-5
/** @purity pure */
export function raisedNotificationsOf(session: ScreenSession): readonly RaisedNotification[] {
  return standingNotificationsIn(session).map((one) => ({
    manner: NOTIFICATION_MANNER_OF_REASON[one.reason as NotificationReason],
    reason: one.reason,
    affectedCount: one.affectedCount,
    ...(one.callerName == null ? {} : { callerName: one.callerName }),
    ...(one.fieldName == null ? {} : { fieldName: one.fieldName }),
    ...(one.characterLimit == null ? {} : { characterLimit: one.characterLimit }),
  }))
}

// Spec: FR-076, NT-4
/** @purity pure */
export function notificationsFromSession(session: ScreenSession, readings: ScreenViewReadings): readonly Notification[] {
  const language = displayLanguageOf(session)
  const told = readings.notifications.map((raised) => toldNotification(raised, language, readings))
  const startupPending = told.filter(isStartupPending)

  if (startupPending.length < 2) return told

  const gathered = gatheredStartupNotification(startupPending, language)
  const shown: Notification[] = []
  let isGatheredShown = false

  for (const notification of told) {
    if (!isStartupPending(notification)) {
      shown.push(notification)
      continue
    }
    if (isGatheredShown) continue
    shown.push(gathered)
    isGatheredShown = true
  }

  return shown
}

// Spec: QN-12, PTL-13
/** @purity pure */
function parentTaskChoiceOf(choice: ParentTaskChoice, language: DisplayLanguage, primaryModifier: PrimaryModifier): Confirmation {
  const parts = [choice.isArmed ? 'childTasks' : 'tasks', PARENT_TASK_CHOICE_LINKS]
  return {
    manner: PARENT_TASK_CHOICE_QUESTION,
    question: PARENT_TASK_CHOICE_QUESTION,
    items: [],
    mannerText: NO_WORDS,
    ...questionHeadMark(language),
    text: questionText(PARENT_TASK_CHOICE_QUESTION, language, primaryModifier),
    answers: parts.map((part) => ({ answer: part, text: CHOICES_BY_PART.get(part)?.text[language] ?? NO_WORDS, isKeyAnswered: false })),
    shownOnAnotherTaskGroupMark: NO_WORDS,
    at: choice.at,
  }
}

export interface RefusalReadings {
  readonly unusableMspdiValue?: { readonly element: string; readonly value: string } | null | undefined
  // Why: keyed by the row of table T-220 the notification tells.
  readonly refusedTaskGroupIds?: ReadonlyMap<string, string> | undefined
  readonly refusedSlopeLimit?: string | null | undefined
  readonly refusedMergeItems?: readonly { readonly kind: 'taskGroup' | 'task'; readonly taskName?: string | null; readonly taskGroupName: string | null }[] | null | undefined
  readonly tooDeepTaskGroup?: { readonly name: string | null } | null | undefined
}

// Spec: QN-30, IMPS-2320
export interface ImportReferenceReadings {
  readonly skippedPredecessorLinks?: readonly { readonly successorName: string | null; readonly predecessorUid: number }[]
  readonly removedParentReferences?: readonly { readonly childName: string | null; readonly parentUid: number | null }[]
  readonly skippedBaselines?: readonly SkippedBaseline[]
  readonly loopTaskNames?: readonly (string | null)[] | null | undefined
}

/** @purity pure */
function lineWordOf(reason: string, field: string, language: DisplayLanguage): string {
  const entry: Readonly<Record<string, unknown>> | undefined = REASONS_BY_ROW.get(reason) ?? INVARIANTS_BY_ROW.get(reason)
  const words = entry?.[field] as Readonly<Record<DisplayLanguage, string>> | undefined
  return words?.[language] ?? ''
}

/** @purity pure */
function shownNameOf(name: string | null | undefined, language: DisplayLanguage): string {
  return name === null || name === undefined || name === '' ? (NO_NAME_WORD?.[language] ?? '') : name
}

// Spec: MR-18, RS-121, QN-30, IMPS-2320
/** @purity pure */
export function skippedLinkLine(successorName: string | null, predecessorUid: number, language: DisplayLanguage): string {
  return filledOnce(lineWordOf('RS-121', 'line', language), { successorName: shownNameOf(successorName, language), predecessorUid: String(predecessorUid) })
}

// Spec: MR-18, RS-142, QN-30, IMPS-2320
/** @purity pure */
export function removedParentLine(childName: string | null, parentUid: number | null, language: DisplayLanguage): string {
  const childNameShown = shownNameOf(childName, language)
  if (parentUid === null) return filledOnce(lineWordOf('RS-142', 'lineNoParent', language), { childName: childNameShown })
  return filledOnce(lineWordOf('RS-142', 'line', language), { childName: childNameShown, parentUid: String(parentUid) })
}

// Spec: MR-16, MR-18, RS-141
/** @purity pure */
export function skippedBaselineLine(taskName: string | null, start: string | null, finish: string | null, language: DisplayLanguage): string {
  const items = [
    ...(start === null ? [] : [filledOnce(lineWordOf('RS-141', 'lineItemStart', language), { value: start })]),
    ...(finish === null ? [] : [filledOnce(lineWordOf('RS-141', 'lineItemFinish', language), { value: finish })]),
  ].join(lineWordOf('RS-141', 'lineItemSeparator', language))
  return filledOnce(lineWordOf('RS-141', 'line', language), { taskName: shownNameOf(taskName, language), items })
}

/** @purity pure */
function referenceLineOf(item: ConfirmationItem, reference: NonNullable<ConfirmationItem['reference']>, language: DisplayLanguage): string {
  if (reference.kind === 'parent') return removedParentLine(item.name, reference.uid, language)
  return skippedLinkLine(item.name, reference.uid ?? 0, language)
}

// Spec: NT-7
/** @purity pure */
export function confirmationFromSession(
  session: ScreenSession,
  readings: ScreenViewReadings,
): Confirmation | null {
  const raised = readings.confirmation
  const language = displayLanguageOf(session)
  const choice = readings.parentTaskChoice ?? null
  if (raised === null) return choice === null ? null : parentTaskChoiceOf(choice, language, primaryModifierOf(readings))
  return {
    ...raised,
    items: raised.items.map(/** @purity pure */ (item) => (item.reference === undefined ? item : { ...item, name: referenceLineOf(item, item.reference, language) })),
    mannerText: mannerText(raised.manner, language),
    ...questionHeadMark(language),
    text: questionText(raised.question, language, primaryModifierOf(readings)),
    answers: confirmationAnswers(language, true),
    shownOnAnotherTaskGroupMark: shownOnAnotherTaskGroupMark(language),
  }
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_DOWNLOAD_ADDRESS: {
  readonly 'S-350': string
  readonly 'S-638': string
} = {
  'S-350': 'https://goodrelax.github.io/gr-scheduler/download/',
  'S-638': 'https://goodrelax.github.io/gr-scheduler/grs-json-converter/',
}
// </generated>
