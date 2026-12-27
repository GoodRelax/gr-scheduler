// Unit tests: CR-928 S4 commit 1 only -- the table-driven arm, dual cursor, landing mark and drop cue steps answer every case as the hand-written steps they replaced.

import { describe, expect, it } from 'vitest'

import { emptyScreenSession, dualCursorDatesIn } from '../../src/use-case/advance-screen-session/advance-screen-session'
import {
  emptyScreenValues,
  stepScreenValues,
  type ArmModeState,
  type DropCueDisplayState,
  type DualCursorModeState,
  type LandingMarkDisplayState,
  type ScreenValues,
  type ScreenValuesEffect,
} from '../../src/use-case/advance-screen-session/screen-values'
import {
  legacyStepArmingAndCursor,
  type LegacyArmingAndCursorEvent,
  type LegacyScreenValues,
} from './s4-legacy/screen-arming-and-cursors'

const D1 = { cursorADate: '2026-03-02', cursorBDate: '2026-03-05' }
const D2 = { cursorADate: '2026-03-09', cursorBDate: '2026-03-09' }

const ARMS: readonly ArmModeState[] = [
  { kind: 'notArmed' },
  { kind: 'armed', child: { kind: 'taskShapeArmed', shapeKind: 'SH-1' } },
  { kind: 'armed', child: { kind: 'taskShapeArmed', shapeKind: 'SH-2' } },
  { kind: 'armed', child: { kind: 'milestoneShapeArmed', glyph: 'SH-5' } },
  { kind: 'armed', child: { kind: 'milestoneShapeArmed', glyph: 'SH-5b' } },
  { kind: 'armed', child: { kind: 'dependencyArmed' } },
  { kind: 'armed', child: { kind: 'commentBoxArmed' } },
  { kind: 'armed', child: { kind: 'highlightBoxArmed' } },
  { kind: 'armed', child: { kind: 'parentTaskArmed' } },
]

// Why: the old shape held the mode and the dates apart: 3 modes x 3 dates = 9 forms. No event reaches `on` without
// dates or `off` with dates (CR-928 5.5), so those 4 are left out; the 5 left are the forms the new shape can hold.
const LEGACY_DUAL_FORMS = (['off', 'placingCursorA', 'placingCursorB'] as const).flatMap((mode) =>
  [null, D1, D2].map((dualCursor) => ({ mode, dualCursor })),
)
const DUAL_FORMS = LEGACY_DUAL_FORMS.filter(({ mode, dualCursor }) => (mode === 'off') === (dualCursor === null))
const LEFT_OUT = LEGACY_DUAL_FORMS.length - DUAL_FORMS.length

const LANDINGS: readonly LandingMarkDisplayState[] = [
  { kind: 'hidden' },
  {
    kind: 'shown',
    landedBy: 'continuationMark',
    landedLink: { predecessorUid: 1, successorUid: 2 },
    landedTarget: { kind: 'task', taskUid: 2 },
    landedRelatedTasks: [],
  },
  { kind: 'shown', landedBy: 'jump', landedLink: null, landedTarget: { kind: 'commentBox', commentBoxId: 'c1' }, landedRelatedTasks: [3, 4] },
]

const DROP_CUES: readonly DropCueDisplayState[] = [{ kind: 'hidden' }, { kind: 'shown' }]

const GUIDES: readonly ScreenValues['guideCursorMode'][] = ['none', 'crosshair', 'single-vertical']

const STATES: readonly ScreenValues[] = ARMS.flatMap((currentArmModeState) =>
  DUAL_FORMS.flatMap(({ mode, dualCursor }) => {
    const currentDualCursorModeState: DualCursorModeState =
      mode === 'off' || dualCursor === null ? { kind: 'off' } : { kind: 'on', dualCursor, child: { kind: mode } }
    return LANDINGS.flatMap((currentLandingMarkDisplayState) =>
      DROP_CUES.flatMap((currentDropCueDisplayState) =>
        GUIDES.map((guideCursorMode) => ({
          ...emptyScreenValues,
          currentArmModeState,
          currentDualCursorModeState,
          currentLandingMarkDisplayState,
          currentDropCueDisplayState,
          guideCursorMode,
        })),
      ),
    )
  }),
)

const ARM_EVENTS: readonly LegacyArmingAndCursorEvent[] = [
  { type: 'armEntryPressed', armKind: 'taskShapeArmed', shapeKind: 'SH-1', glyph: null },
  { type: 'armEntryPressed', armKind: 'taskShapeArmed', shapeKind: 'SH-2', glyph: null },
  { type: 'armEntryPressed', armKind: 'milestoneShapeArmed', shapeKind: null, glyph: 'SH-5' },
  { type: 'armEntryPressed', armKind: 'milestoneShapeArmed', shapeKind: null, glyph: 'SH-5b' },
  { type: 'armEntryPressed', armKind: 'dependencyArmed', shapeKind: null, glyph: null },
  { type: 'armEntryPressed', armKind: 'commentBoxArmed', shapeKind: null, glyph: null },
  { type: 'armEntryPressed', armKind: 'highlightBoxArmed', shapeKind: null, glyph: null },
  { type: 'armEntryPressed', armKind: 'parentTaskArmed', shapeKind: null, glyph: null },
]

const EVENTS: readonly LegacyArmingAndCursorEvent[] = [
  ...ARM_EVENTS,
  { type: 'dualCursorEntryPressed', date: '2026-04-01', hasDaysToPlace: true },
  { type: 'dualCursorEntryPressed', date: '2026-04-01', hasDaysToPlace: false },
  { type: 'guideCursorEntryPressed', guideCursor: 'crosshair' },
  { type: 'guideCursorEntryPressed', guideCursor: 'single-vertical' },
  { type: 'dualCursorPlaced', date: '2026-04-07' },
  { type: 'continuationMarkClicked', landedLink: { predecessorUid: 5, successorUid: 6 }, landedTarget: { kind: 'task', taskUid: 6 } },
  { type: 'continuationMarkClicked', landedLink: { predecessorUid: 1, successorUid: 2 }, landedTarget: { kind: 'task', taskUid: 2 } },
  { type: 'landingMarkClearAsked' },
  { type: 'searchJumpLanded', landedTarget: { kind: 'task', taskUid: 7 }, landedRelatedTasks: [] },
  { type: 'searchJumpLanded', landedTarget: { kind: 'commentBox', commentBoxId: 'c1' }, landedRelatedTasks: [3, 4] },
  { type: 'fileDragEntered', isOpenAccepted: true },
  { type: 'fileDragEntered', isOpenAccepted: false },
  { type: 'fileDragLeft' },
]

/** @purity pure */
function legacyOf(values: ScreenValues): LegacyScreenValues {
  const mode = values.currentDualCursorModeState
  if (mode.kind === 'off') return { ...values, currentDualCursorModeState: mode, dualCursor: null }
  return { ...values, currentDualCursorModeState: { kind: 'on', child: mode.child }, dualCursor: mode.dualCursor }
}

// Why: CR-928 5.1 item 5 -- guideCursorEntryPressed from `on` swaps its two effects (root cell first, SF-16); both run nothing.
/** @purity pure */
function effectsToCompare(values: ScreenValues, event: LegacyArmingAndCursorEvent, effects: readonly ScreenValuesEffect[]): readonly ScreenValuesEffect[] {
  const isSwapped = event.type === 'guideCursorEntryPressed' && values.currentDualCursorModeState.kind === 'on'
  return isSwapped ? [...effects].sort((a, b) => a.type.localeCompare(b.type)) : effects
}

const ROOT_FIELDS = ['guideCursorMode', 'screenLanguage', 'helpLanguage', 'themePreference', 'propertyPanelWidth', 'rememberedActuals'] as const
const MACHINE_FIELDS = ['currentArmModeState', 'currentLandingMarkDisplayState', 'currentDropCueDisplayState'] as const

// Spec: SF-12, SF-15, SF-16, SF-18, T-280, DC-7
describe(`table-driven S4 steps equal the hand-written steps on every state x event (${String(LEFT_OUT)} of ${String(LEGACY_DUAL_FORMS.length)} unreached old dual-cursor forms left out)`, () => {
  it('premise: the cases cover every arm, every dual-cursor form, both marks, both cues and every guide cursor', () => {
    expect(STATES.length).toBe(ARMS.length * DUAL_FORMS.length * LANDINGS.length * DROP_CUES.length * GUIDES.length)
    expect(DUAL_FORMS.length).toBe(5)
  })

  it.each(EVENTS.map((event, at) => [at, event.type, event] as const))('event %i (%s)', (_at, _type, event) => {
    for (const values of STATES) {
      const before = legacyOf(values)
      const legacy = legacyStepArmingAndCursor(before, event)
      const table = stepScreenValues(values, event)
      const where = `${JSON.stringify(values)} x ${JSON.stringify(event)}`
      expect(legacyOf(table.state), where).toEqual(legacy.state)
      expect(effectsToCompare(values, event, table.effects), where).toEqual(effectsToCompare(values, event, legacy.effects))
      if (legacy.state === before) expect(table.state, where).toBe(values)
      if (legacy.effects.length === 0) expect(table.effects.length, where).toBe(0)
      for (const field of [...ROOT_FIELDS, ...MACHINE_FIELDS]) {
        if (legacy.state[field] === before[field]) expect(table.state[field], `${where} ${field}`).toBe(values[field])
      }
      if (legacy.state.currentDualCursorModeState === before.currentDualCursorModeState) {
        expect(table.state.currentDualCursorModeState, `${where} currentDualCursorModeState`).toBe(values.currentDualCursorModeState)
      }
      const datesBefore = dualCursorDatesIn({ ...emptyScreenSession, screen: values })
      const datesAfter = dualCursorDatesIn({ ...emptyScreenSession, screen: table.state })
      if (legacy.state.dualCursor !== null && legacy.state.dualCursor === before.dualCursor) expect(datesAfter, `${where} dualCursor`).toBe(datesBefore)
    }
  })

  it('an arm entrance without its shape or glyph throws as the hand-written step did', () => {
    for (const event of [
      { type: 'armEntryPressed', armKind: 'taskShapeArmed', shapeKind: null, glyph: null },
      { type: 'armEntryPressed', armKind: 'milestoneShapeArmed', shapeKind: null, glyph: null },
    ] as const) {
      for (const values of STATES) {
        expect(() => legacyStepArmingAndCursor(legacyOf(values), event)).toThrow(RangeError)
        expect(() => stepScreenValues(values, event)).toThrow(RangeError)
      }
    }
  })
})
