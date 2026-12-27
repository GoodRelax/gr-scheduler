// File: cr-928-s4-the-dual-cursor-dates-leave-with-the-mode.test: Unit tests: CR-928 S4 -- `dualCursorModeStateMachine.on` carries the two dates (S-65), so every way out of `on` drops them (DC-7).

import { describe, expect, it } from 'vitest'

import { dualCursorDatesIn, emptyScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { emptyScreenValues, stepScreenValues, type ScreenValues } from '../../src/use-case/advance-screen-session/screen-values'

const D1 = { cursorADate: '2026-03-02', cursorBDate: '2026-03-05' }

// Spec: DC-7, DC-4, DC-9, S-65
describe('DC-7 -- every way out of `on` leaves no dates behind', () => {
  const on: ScreenValues = { ...emptyScreenValues, currentDualCursorModeState: { kind: 'on', dualCursor: D1, child: { kind: 'placingCursorB' } } }
  it.each([
    ['the same entrance again (DC-4)', { type: 'dualCursorEntryPressed', date: '2026-04-01', hasDaysToPlace: true }],
    ['a guide cursor entrance (DC-9)', { type: 'guideCursorEntryPressed', guideCursor: 'crosshair' }],
    ['Esc (DC-7), still hand written until S6', { type: 'escapePressed', rung: 'dualCursorMode' }],
  ] as const)('left by %s: the mode is off and the two dates are gone', (_name, event) => {
    const left = stepScreenValues(on, event)
    expect(left.state.currentDualCursorModeState).toEqual({ kind: 'off' })
    expect(dualCursorDatesIn({ ...emptyScreenSession, screen: left.state })).toBeNull()
    expect(left.effects).toContainEqual({ type: 'storeClearedDualCursor' })
  })
})

// Spec: S-65, PI-39
describe('S-65 -- dualCursorDatesIn reads the dates `on` carries', () => {
  it('answers the same object `on` carries, so a held picture is reused (drawn-picture-hold.ts)', () => {
    const screen: ScreenValues = { ...emptyScreenValues, currentDualCursorModeState: { kind: 'on', dualCursor: D1, child: { kind: 'placingCursorA' } } }
    expect(dualCursorDatesIn({ ...emptyScreenSession, screen })).toBe(D1)
  })

  it('answers null while the mode is off', () => {
    expect(dualCursorDatesIn(emptyScreenSession)).toBeNull()
  })

  it('entering places both cursors on the date and placing fixes A, then B', () => {
    const entered = stepScreenValues(emptyScreenValues, { type: 'dualCursorEntryPressed', date: '2026-04-01', hasDaysToPlace: true }).state
    expect(dualCursorDatesIn({ ...emptyScreenSession, screen: entered })).toEqual({ cursorADate: '2026-04-01', cursorBDate: '2026-04-01' })
    const fixedA = stepScreenValues(entered, { type: 'dualCursorPlaced', date: '2026-04-03' }).state
    expect(dualCursorDatesIn({ ...emptyScreenSession, screen: fixedA })).toEqual({ cursorADate: '2026-04-03', cursorBDate: '2026-04-01' })
    const fixedB = stepScreenValues(fixedA, { type: 'dualCursorPlaced', date: '2026-04-09' }).state
    expect(dualCursorDatesIn({ ...emptyScreenSession, screen: fixedB })).toEqual({ cursorADate: '2026-04-03', cursorBDate: '2026-04-09' })
  })
})

// Spec: IMPS-1497, IMPS-1498, RVF-50
describe('armEntryPressed refuses an arm entrance that does not carry its shape or glyph', () => {
  it('a task shape entrance without shapeKind throws RangeError', () => {
    const event = { type: 'armEntryPressed', armKind: 'taskShapeArmed', shapeKind: null, glyph: null } as const
    expect(() => stepScreenValues(emptyScreenValues, event)).toThrow(new RangeError('armEntryPressed carries no shapeKind'))
  })

  it('a milestone shape entrance without glyph throws RangeError', () => {
    const event = { type: 'armEntryPressed', armKind: 'milestoneShapeArmed', shapeKind: null, glyph: null } as const
    expect(() => stepScreenValues(emptyScreenValues, event)).toThrow(new RangeError('armEntryPressed carries no glyph'))
  })
})
