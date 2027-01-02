// File: s1-help-entry-seeds-the-help-language-only-when-hidden.contract.test: Contract tests: S1 -- opening the help window seeds helpLanguage from screenLanguage only from hidden (IMPS-1189, HN-5, S-434).

import { describe, expect, it } from 'vitest'

import { emptyScreenValues, stepScreenValues, type ScreenValues } from '../../src/use-case/advance-screen-session/screen-values'

const WITH_LANGUAGES = { ...emptyScreenValues, screenLanguage: 'ja', helpLanguage: 'en' } as const

// Spec: IMPS-1189, HN-5
describe('helpEntryPressed on a minimized help window', () => {
  it('brings the window back and keeps helpLanguage, with no seedHelpLanguage', () => {
    const values = { ...WITH_LANGUAGES, currentHelpDisplayState: { kind: 'shown', child: { kind: 'minimized' } } } as ScreenValues
    const step = stepScreenValues(values, { type: 'helpEntryPressed' })
    expect(step.state.currentHelpDisplayState).toEqual({ kind: 'shown', child: { kind: 'normal' } })
    expect(step.state.helpLanguage).toBe('en')
    expect(step.effects).not.toContainEqual({ type: 'seedHelpLanguage' })
  })
})

// Spec: FR-036, FR-038, S-434
describe('helpEntryPressed on a hidden help window', () => {
  it('copies screenLanguage into helpLanguage and raises seedHelpLanguage', () => {
    const values = { ...WITH_LANGUAGES, currentHelpDisplayState: { kind: 'hidden' } } as ScreenValues
    const step = stepScreenValues(values, { type: 'helpEntryPressed' })
    expect(step.state.currentHelpDisplayState.kind).toBe('shown')
    expect(step.state.helpLanguage).toBe('ja')
    expect(step.effects).toContainEqual({ type: 'seedHelpLanguage' })
  })
})
