// Unit tests: S3 commit 1 only -- the table steps the four draft machines as the hand-written steps did.

import { describe, expect, it } from 'vitest'

import type { CalendarDraft } from '../../src/use-case/advance-screen-session/calendar-draft'
import {
  emptyScreenValues,
  stepScreenValues,
  type HolidaySettingsWindowDisplayState,
  type ScreenValues,
} from '../../src/use-case/advance-screen-session/screen-values'
import { NO_EFFECTS } from '../../src/use-case/step-by-table/step-by-table'
import { legacyStepDraftValues, type LegacyEvent } from './s3-legacy/screen-draft-steps'

const CALENDAR_OK: CalendarDraft = { workingDayTypes: [1, 2, 3], weekStartDay: 0, ranges: [{ start: '9:00', end: '17:00' }], exceptions: [] }
const CALENDAR_REFUSED: CalendarDraft = { workingDayTypes: [], weekStartDay: 0, ranges: [{ start: '9:00', end: '17:00' }], exceptions: [] }

const BASES: readonly Partial<ScreenValues>[] = [
  { currentBaseTimeZoneDraftState: { kind: 'untouched' } },
  { currentBaseTimeZoneDraftState: { kind: 'drafted', chosenRegion: 'Asia/Tokyo' } },
  { currentBaseTimeZoneDraftState: { kind: 'drafted', chosenRegion: 'Europe/Paris' } },
]
const SHIFTS: readonly Partial<ScreenValues>[] = [
  { currentTimeShiftDraftState: { kind: 'empty' } },
  { currentTimeShiftDraftState: { kind: 'amountHeld', shiftMinutes: 30 } },
  { currentTimeShiftDraftState: { kind: 'amountHeld', shiftMinutes: 45 } },
]
const WHOLES: readonly Partial<ScreenValues>[] = [
  { currentWholeScheduleShiftDraftState: { kind: 'empty' } },
  { currentWholeScheduleShiftDraftState: { kind: 'dateHeld', newStartDate: '2026-12-01' } },
  { currentWholeScheduleShiftDraftState: { kind: 'dateHeld', newStartDate: '2027-01-04' } },
]
const CALENDARS: readonly Partial<ScreenValues>[] = [
  { currentCalendarDraftState: { kind: 'untouched' } },
  { currentCalendarDraftState: { kind: 'drafted', calendarDraft: CALENDAR_OK } },
  { currentCalendarDraftState: { kind: 'drafted', calendarDraft: CALENDAR_REFUSED } },
]
const HOLIDAY_WINDOWS: readonly HolidaySettingsWindowDisplayState[] = [
  { kind: 'hidden' },
  { kind: 'shown', child: { kind: 'normal' } },
  { kind: 'shown', child: { kind: 'minimized' } },
]

const STATES: readonly ScreenValues[] = BASES.flatMap((base) =>
  SHIFTS.flatMap((shift) =>
    WHOLES.flatMap((whole) =>
      CALENDARS.flatMap((calendar) =>
        HOLIDAY_WINDOWS.map((window) => ({ ...emptyScreenValues, ...base, ...shift, ...whole, ...calendar, currentHolidaySettingsWindowDisplayState: window })),
      ),
    ),
  ),
)

const EVENTS: readonly LegacyEvent[] = [
  { type: 'baseTimeZoneChosen', chosenRegion: 'Asia/Tokyo', isOtherThanShownBase: true },
  { type: 'baseTimeZoneChosen', chosenRegion: 'Europe/Paris', isOtherThanShownBase: true },
  { type: 'baseTimeZoneChosen', chosenRegion: 'Asia/Tokyo', isOtherThanShownBase: false },
  { type: 'baseChangeEntryPressed', chosenWay: 'keepGlobalTime' },
  { type: 'baseChangeEntryPressed', chosenWay: 'keepLocalTime' },
  { type: 'baseChangeCancelPressed' },
  { type: 'timeShiftAmountSettled', shiftMinutes: 0 },
  { type: 'timeShiftAmountSettled', shiftMinutes: 30 },
  { type: 'timeShiftAmountSettled', shiftMinutes: -15 },
  { type: 'timeShiftEntryPressed' },
  { type: 'timeShiftLanded' },
  { type: 'wholeScheduleShiftDateSettled', newStartDate: '' },
  { type: 'wholeScheduleShiftDateSettled', newStartDate: '2026-12-01' },
  { type: 'wholeScheduleShiftDateSettled', newStartDate: '2027-02-01' },
  { type: 'wholeScheduleShiftEntryPressed' },
  { type: 'wholeScheduleShiftLanded' },
  { type: 'calendarDraftEdited', calendarDraft: CALENDAR_OK },
  { type: 'calendarDraftEdited', calendarDraft: CALENDAR_REFUSED },
  { type: 'calendarApplyEntryPressed' },
  { type: 'documentSettingsLeft' },
  { type: 'holidaySettingsWindowClosed' },
  { type: 'documentReplacedByOpenOrNew' },
]

const FIELDS = Object.keys(emptyScreenValues) as readonly (keyof ScreenValues)[]

// Spec: SF-12, SF-13, SF-15, SF-16, SF-17, SF-18, T-280
describe('table-driven draft step equals the hand-written step on every state x event', () => {
  it.each(EVENTS.map((event, at) => [at, event.type, event] as const))('event %i (%s) on every state', (_at, _type, event) => {
    expect(STATES.length).toBe(243)
    for (const values of STATES) {
      const legacy = legacyStepDraftValues(values, event)
      const table = stepScreenValues(values, event)
      expect(table.state).toEqual(legacy.state)
      expect(table.effects).toEqual(legacy.effects)
      if (legacy.state === values) expect(table.state).toBe(values)
      if (legacy.effects === NO_EFFECTS) expect(table.effects).toBe(NO_EFFECTS)
      for (const field of FIELDS) {
        if (legacy.state[field] === values[field]) expect(table.state[field]).toBe(values[field])
      }
    }
  })
})
