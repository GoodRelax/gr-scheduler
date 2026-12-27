// Unit tests: S5 commit 1 only -- the table-driven display and preference events answer every case as the hand-written steps they replaced.

import { describe, expect, it } from 'vitest'

import { emptyScreenValues, stepScreenValues, type ScreenValues, type ScreenValuesEvent } from '../../src/use-case/advance-screen-session/screen-values'
import { NO_EFFECTS } from '../../src/use-case/step-by-table/step-by-table'
import { legacyDisplayHandlers } from './s5-legacy/screen-display'

type Step = ReturnType<typeof stepScreenValues>
const LEGACY = legacyDisplayHandlers() as unknown as Record<string, (values: ScreenValues, event: ScreenValuesEvent) => Step>

const PALETTES = [{ kind: 'hidden' }, { kind: 'shown', child: { kind: 'expanded' } }, { kind: 'shown', child: { kind: 'minimized' } }] as const
const SCALES = [{ kind: 'hidden' }, { kind: 'shown', percent: 50, end: null }, { kind: 'shown', percent: 100, end: 'max' }] as const
const REMEMBERED = [{}, { 1: { tag: 'one' }, 2: { tag: 'two' } }] as const
const LANGUAGES = [
  { screenLanguage: null, helpLanguage: null },
  { screenLanguage: 'ja', helpLanguage: 'en' },
  { screenLanguage: 'en', helpLanguage: 'ja' },
] as const
const EVENTS: readonly object[] = [
  { type: 'paletteToggled' },
  { type: 'paletteMinimizeToggled' },
  { type: 'milestoneListToggled' },
  { type: 'fullScreenEntryPressed' },
  { type: 'fullScreenChanged', isFullScreen: true },
  { type: 'fullScreenChanged', isFullScreen: false },
  { type: 'displayScaleStepped', percent: 100, end: 'max' },
  { type: 'displayScaleStepped', percent: 50, end: null },
  { type: 'verticalZoomEndReached', percent: 100, end: 'min' },
  { type: 'scaleMessageTimeElapsed' },
  { type: 'screenLanguageChosen', screenLanguage: 'ja' },
  { type: 'screenLanguageChosen', screenLanguage: 'en' },
  { type: 'helpLanguageChosen', helpLanguage: 'ja' },
  { type: 'helpLanguageChosen', helpLanguage: 'en' },
  { type: 'themePreferenceChosen', themePreference: 'light' },
  { type: 'themePreferenceChosen', themePreference: 'dark' },
  { type: 'propertyPanelWidthSettled', propertyPanelWidth: 320 },
  { type: 'progressMarkerPressed', taskUid: 1, rememberedActual: null, writes: [] },
  { type: 'progressMarkerPressed', taskUid: 1, rememberedActual: { tag: 'new' }, writes: [] },
  { type: 'progressMarkerPressed', taskUid: 3, rememberedActual: { tag: 'three' }, writes: [] },
  { type: 'hintTargetChanged' },
  { type: 'parentTaskLinksToggled' },
]

// Spec: SF-12, SF-16, SF-18, T-280
describe('table-driven display and preference steps equal the hand-written steps on every state x event', () => {
  it('answers all display states x event payloads alike', () => {
    expect(Object.keys(LEGACY).length).toBe(15)
    const mismatches: string[] = []
    let count = 0
    for (const palette of PALETTES) for (const milestone of [{ kind: 'closed' }, { kind: 'open' }])
      for (const full of [{ kind: 'normal' }, { kind: 'full' }]) for (const scale of SCALES)
        for (const tooltip of [{ kind: 'allowed' }, { kind: 'dismissed' }]) for (const links of [{ kind: 'hidden' }, { kind: 'shown' }])
          for (const language of LANGUAGES) for (const rememberedActuals of REMEMBERED)
            for (const themePreference of ['light', 'dark'] as const) for (const propertyPanelWidth of [320, 400]) {
              const values = {
                ...emptyScreenValues,
                ...language,
                rememberedActuals,
                themePreference,
                propertyPanelWidth,
                currentPaletteDisplayState: palette,
                currentMilestoneListDisplayState: milestone,
                currentFullScreenModeState: full,
                currentScaleMessageDisplayState: scale,
                currentTooltipDisplayState: tooltip,
                currentParentTaskLinksDisplayState: links,
              } as unknown as ScreenValues
              for (const raw of EVENTS) {
                const event = raw as ScreenValuesEvent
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
                if (!same && mismatches.length < 5) mismatches.push(`${event.type} ${JSON.stringify({ palette, scale, full, language })}`)
              }
            }
    expect(count).toBe(3 * 2 * 2 * 3 * 2 * 2 * 3 * 2 * 2 * 2 * EVENTS.length)
    expect(mismatches).toEqual([])
  })
})
