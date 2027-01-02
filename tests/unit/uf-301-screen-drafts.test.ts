// File: uf-301-screen-drafts.test: UF-301 screen-drafts: the time-shift entrance asks its question with the minutes the draft holds (IMPS-747, FR-157).

import { describe, expect, it } from 'vitest'

import { emptyScreenValues, stepScreenValues } from '../../src/use-case/advance-screen-session/screen-values'

// Spec: IMPS-747, FR-157, FO-16
describe('UF-301 the time-shift entrance raises the question with the held minutes', () => {
  it.each([30, 60])('Given a draft holding %i minutes, When the entrance is pressed, Then the question carries %i minutes and the draft stays', (shiftMinutes) => {
    const held = { ...emptyScreenValues, currentTimeShiftDraftState: { kind: 'amountHeld', shiftMinutes } } as const
    const step = stepScreenValues(held, { type: 'timeShiftEntryPressed' })
    expect(step.effects).toEqual([{ type: 'raiseTimeShiftQuestion', shiftMinutes }])
    expect(step.state.currentTimeShiftDraftState).toEqual({ kind: 'amountHeld', shiftMinutes })
  })
})
