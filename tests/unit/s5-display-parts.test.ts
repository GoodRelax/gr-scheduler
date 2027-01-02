// File: s5-display-parts.test: Unit tests: the display and preference parts write the chosen values and the effect arguments the events carry.

import { describe, expect, it } from 'vitest'

import { emptyScreenValues, stepScreenValues, type ScreenValues, type ScreenValuesEvent } from '../../src/use-case/advance-screen-session/screen-values'

const FILLED = { ...emptyScreenValues, screenLanguage: 'ja', helpLanguage: 'ja', themePreference: 'light', propertiesPanelWidthPx: 320 } as ScreenValues
const stepped = (values: ScreenValues, event: object) => stepScreenValues(values, event as ScreenValuesEvent)

// Spec: IMPS-1186, IMPS-1188, FR-380, IMPS-1204, IMPS-1787, T-280
describe('a chosen preference is stored and handed to the shell', () => {
  it('stores the screen language chosen, not the help language', () => {
    const step = stepped(FILLED, { type: 'screenLanguageChosen', screenLanguage: 'en' })
    expect(step.state.screenLanguage).toBe('en')
    expect(step.state.helpLanguage).toBe('ja')
    expect(step.effects).toEqual([{ type: 'storeScreenLanguage', screenLanguage: 'en' }])
  })
  it('stores the help language chosen, not the screen language', () => {
    const step = stepped(FILLED, { type: 'helpLanguageChosen', helpLanguage: 'en' })
    expect(step.state.helpLanguage).toBe('en')
    expect(step.state.screenLanguage).toBe('ja')
    expect(step.effects).toEqual([{ type: 'writeHelpLanguage', helpLanguage: 'en' }])
  })
  it('stores the theme chosen', () => {
    const step = stepped(FILLED, { type: 'themePreferenceChosen', themePreference: 'dark' })
    expect(step.state.themePreference).toBe('dark')
    expect(step.effects).toEqual([{ type: 'storeThemePreference', themePreference: 'dark' }])
  })
  it('stores the panel width settled', () => {
    const step = stepped(FILLED, { type: 'propertiesPanelWidthPxSettled', propertiesPanelWidthPx: 411 })
    expect(step.state.propertiesPanelWidthPx).toBe(411)
    expect(step.effects).toEqual([{ type: 'storePropertiesPanelWidthPx', propertiesPanelWidthPx: 411 }])
  })
})

// Spec: T-280, PV-4, IMPS-1667
describe('a progress marker press adds, replaces or removes the remembered actual', () => {
  const held = { ...FILLED, rememberedActuals: { 1: { tag: 'one' }, 2: { tag: 'two' } } } as unknown as ScreenValues
  const writes = [{ tag: 'write' }]
  it('adds an actual for a new task and writes the step', () => {
    const step = stepped(held, { type: 'progressMarkerPressed', taskUid: 3, rememberedActual: { tag: 'three' }, writes })
    expect(step.state.rememberedActuals).toEqual({ 1: { tag: 'one' }, 2: { tag: 'two' }, 3: { tag: 'three' } })
    expect(step.effects).toEqual([{ type: 'writeProgressStep', taskUid: 3, writes }])
  })
  it('replaces the actual of the same task', () => {
    const step = stepped(held, { type: 'progressMarkerPressed', taskUid: 1, rememberedActual: { tag: 'new' }, writes })
    expect(step.state.rememberedActuals).toEqual({ 1: { tag: 'new' }, 2: { tag: 'two' } })
  })
  it('removes the actual of the task when none is remembered', () => {
    const step = stepped(held, { type: 'progressMarkerPressed', taskUid: 1, rememberedActual: null, writes })
    expect(step.state.rememberedActuals).toEqual({ 2: { tag: 'two' } })
    expect(step.effects).toEqual([{ type: 'writeProgressStep', taskUid: 1, writes }])
  })
})
