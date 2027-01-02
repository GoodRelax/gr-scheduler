// File: uf-204-holiday-settings-date-fields.test: UF-204: a date field of the exception list carries yyyy-mm-dd, the one form a host date entry shows (WC-4); a refusal line keeps yyyy/mm/dd (WC-10).

import { describe, expect, it } from 'vitest'

import { holidaySettingsOf, OPENED_HOLIDAY_SETTINGS, type HolidaySettingsBody } from '../../src/adapter/screen-renderer/holiday-settings'
import type { Exception, ScheduleData } from '../../src/entity/document-model/schedule/schedule'
import {
  calendarDraftOf,
  emptyScreenSession,
  withExceptionAdded,
  type CalendarDraft,
  type ScreenSession,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import { TEMPLATE } from '../contract/cr-754-stage'

const CANVAS = { x: 0, y: 0, width: 1200, height: 800 }
const TODAY = { year: 2026, month: 12, day: 3 }

/** @purity pure */
function dayOff(fromDate: string, toDate: string, name?: string): Exception {
  return { fromDate, toDate, dayWorking: false, type: 1, ...(name === undefined ? {} : { name }) }
}

/** @purity pure */
function scheduleHolding(exceptions: readonly Exception[]): ScheduleData {
  const held = TEMPLATE.scheduleData
  return { ...held, calendars: (held.calendars ?? []).map((one) => ({ ...one, exceptions })) } as ScheduleData
}

/** @purity pure */
function bodyOf(schedule: ScheduleData, draft: CalendarDraft | null = null): HolidaySettingsBody {
  const screen = draft === null
    ? emptyScreenSession.screen
    : { ...emptyScreenSession.screen, currentCalendarDraftState: { kind: 'drafted' as const, calendarDraft: draft } }
  const session = { ...emptyScreenSession, screen } as unknown as ScreenSession
  const drawn = holidaySettingsOf(session, schedule, OPENED_HOLIDAY_SETTINGS, CANVAS)
  if (drawn === null) throw new Error('premise: the window is out')
  return drawn.holidaySettings
}

/** @purity pure */
function shownDays(body: HolidaySettingsBody): readonly (readonly string[])[] {
  return body.exceptions.map((line) => [line.from?.control.text ?? '', line.to?.control.text ?? ''])
}

describe('UF-204 -- the date fields of the exception list', () => {
  // Spec: WC-4, TX-3
  it.each([
    ['the times MS Project writes', dayOff('2026-08-12T00:00:00', '2026-08-14T23:59:00')],
    ['a day with no time', dayOff('2026-08-12', '2026-08-14')],
    ['a time that ends in a zone', dayOff('2026-08-12T08:00:00Z', '2026-08-14T17:00:00+09:00')],
  ])('WC-4: %s is shown as its day', (_form, exception) => {
    expect(shownDays(bodyOf(scheduleHolding([exception])))).toEqual([['2026-08-12', '2026-08-14']])
  })

  // Spec: WC-4, WC-6
  it('WC-6: a row just added shows today in both fields', () => {
    const schedule = scheduleHolding([])
    const draft = withExceptionAdded(calendarDraftOf(schedule), schedule, TODAY)
    expect(shownDays(bodyOf(schedule, draft))).toEqual([['2026-12-03', '2026-12-03']])
  })

  // Spec: WC-10
  it('WC-10: a refusal still names a nameless row by its start day as yyyy/mm/dd', () => {
    const body = bodyOf(scheduleHolding([dayOff('2026-08-14T00:00:00', '2026-08-12T23:59:00')]))
    expect(body.lowerRefusals).toHaveLength(1)
    expect(body.lowerRefusals[0]).toContain('2026/08/14')
  })
})
