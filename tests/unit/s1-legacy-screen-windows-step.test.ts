// Unit tests: S1 commit 1 only -- the table-driven window events answer every case as the hand-written window steps they replaced.

import { describe, expect, it } from 'vitest'

import { emptyScreenValues, stepScreenValues, type ScreenValues, type ScreenValuesEvent } from '../../src/use-case/advance-screen-session/screen-values'
import { NO_EFFECTS } from '../../src/use-case/step-by-table/step-by-table'
import { legacyWindowHandlers } from './s1-legacy/screen-windows'

const LEGACY = legacyWindowHandlers() as unknown as Record<string, (values: ScreenValues, event: ScreenValuesEvent) => ReturnType<typeof stepScreenValues>>

const SHOWN3 = [{ kind: 'normal' }, { kind: 'minimized' }, { kind: 'maximized' }] as const
const WINDOW_STATES = [{ kind: 'hidden' }, ...SHOWN3.map((child) => ({ kind: 'shown', child }))] as const
const DELAY_STATES = [{ kind: 'hidden' }, { kind: 'shown' }] as const
const LANGUAGES = [
  { screenLanguage: null, helpLanguage: null },
  { screenLanguage: 'ja', helpLanguage: 'en' },
  { screenLanguage: 'en', helpLanguage: 'ja' },
  { screenLanguage: 'en', helpLanguage: 'en' },
] as const

// Spec: SF-12, SF-16, SF-18, T-280
describe('table-driven window steps equal the hand-written steps on every state x event', () => {
  it('answers all window states x language pairs x window events alike', () => {
    const events = Object.keys(LEGACY).map((type) => ({ type }) as ScreenValuesEvent)
    expect(events.length).toBe(21)
    const mismatches: string[] = []
    let count = 0
    for (const search of WINDOW_STATES) for (const help of WINDOW_STATES) for (const delay of DELAY_STATES)
      for (const report of WINDOW_STATES) for (const resource of WINDOW_STATES) for (const holiday of WINDOW_STATES)
        for (const language of LANGUAGES) {
          const values = {
            ...emptyScreenValues,
            ...language,
            currentSearchPanelDisplayState: search,
            currentHelpDisplayState: help,
            currentDelayDiagnosisDisplayState: delay,
            currentDelayDiagnosisReportWindowDisplayState: report,
            currentResourceListWindowDisplayState: resource,
            currentHolidaySettingsWindowDisplayState: holiday,
          } as ScreenValues
          for (const event of events) {
            count += 1
            const legacy = LEGACY[event.type]!(values, event)
            const table = stepScreenValues(values, event)
            const same = JSON.stringify(table.state) === JSON.stringify(legacy.state)
              && JSON.stringify(table.effects) === JSON.stringify(legacy.effects)
              && (legacy.state !== values || table.state === values)
              && (legacy.effects !== NO_EFFECTS || table.effects === NO_EFFECTS)
              && Object.keys(values).every((k) => {
                const key = k as keyof ScreenValues
                return legacy.state[key] !== values[key] || table.state[key] === values[key]
              })
            if (!same && mismatches.length < 5) mismatches.push(`${event.type} ${JSON.stringify({ search, help, language })}`)
          }
        }
    expect(count).toBe(4 * 4 * 2 * 4 * 4 * 4 * 4 * 21)
    expect(mismatches).toEqual([])
  })
})
