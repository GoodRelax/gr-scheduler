// AdvanceScreenSession -- the steps of the arm machine and the dual cursor machine, with the guide cursor.
//
// @unit      UF-301   (docs/spec/05-07-design.md, table T-075)
// @component AdvanceScreenSession, layer UseCase (table T-062)
// @purity    pure

import type { ArmKind, ArmModeArmedState, EventOf, ScreenFileTools, ScreenStepsByEvent, ScreenStep, ScreenValues, ScreenValuesEffect } from './screen-values'
import { unchanged } from './session-step'

// Why: the press translation (screen-state-input.ts) carries shapeKind with taskShapeArmed and glyph with
// milestoneShapeArmed every time; the carried fields are nullable only because the event table is generated whole (RVF-50).
/** @purity pure */
function required<T>(value: T | null, name: string): T {
  if (value === null) throw new RangeError(`armEntryPressed carries no ${name}`)
  return value
}

const ARMED_BY_KIND: {
  readonly [K in ArmKind]: (event: EventOf<'armEntryPressed'>) => ArmModeArmedState
} = {
  taskShapeArmed: (event) => ({ kind: 'taskShapeArmed', shapeKind: required(event.shapeKind, 'shapeKind') }),
  milestoneShapeArmed: (event) => ({ kind: 'milestoneShapeArmed', glyph: required(event.glyph, 'glyph') }),
  dependencyArmed: () => ({ kind: 'dependencyArmed' }),
  commentBoxArmed: () => ({ kind: 'commentBoxArmed' }),
  highlightBoxArmed: () => ({ kind: 'highlightBoxArmed' }),
  parentTaskArmed: () => ({ kind: 'parentTaskArmed' }),
}

/** @purity pure */
export function screenArmingAndCursorHandlersOf(tools: ScreenFileTools) {
  const { SCREEN_VALUES_GUARDS, SCREEN_VALUES_INITIAL_CHILDREN, moved, dualCursorCleared } = tools

  // Spec: IMPS-1497, IMPS-1498, IMPS-1499, IMPS-1500, IMPS-1501, IMPS-1502, IMPS-1890, IMPS-1891, IMPS-1892, SP-1, SP-2, SP-3, SP-4, UN-11, PTL-1, PTL-2, IMPS-1423
  /** @purity pure */
  function onArmEntryPressed(values: ScreenValues, event: EventOf<'armEntryPressed'>): ScreenStep {
    if (SCREEN_VALUES_GUARDS.isSameArm(values, event)) return moved(values, { currentArmModeState: { kind: 'notArmed' } })
    return moved(values, { currentArmModeState: { kind: 'armed', child: ARMED_BY_KIND[event.armKind](event) } })
  }

  // Spec: IMPS-1503, IMPS-858, IMPS-859
  /** @purity pure */
  function onDualCursorEntryPressed(
    values: ScreenValues,
    event: EventOf<'dualCursorEntryPressed'>,
  ): ScreenStep {
    if (values.currentDualCursorModeState.kind === 'on') return dualCursorCleared(values)
    if (!SCREEN_VALUES_GUARDS.hasDaysToPlace(event)) return unchanged(values)
    const child = SCREEN_VALUES_INITIAL_CHILDREN['dualCursorModeStateMachine.on']
    const armed = values.currentArmModeState.kind === 'notArmed' ? values.currentArmModeState : ({ kind: 'notArmed' } as const)
    // Why: the event carries the one date DC-1 places; cursorADate follows the pointer until DC-2 fixes it.
    const dualCursor = { cursorADate: event.date, cursorBDate: event.date }
    return moved(
      values,
      { currentDualCursorModeState: { kind: 'on', child }, currentArmModeState: armed, dualCursor, guideCursorMode: 'none' },
      [{ type: 'storePlacedDualCursorClearingGuide', date: event.date }],
    )
  }

  // Spec: DC-9, FR-048, T-280, IMPS-858, IMPS-859
  /** @purity pure */
  function onGuideCursorEntryPressed(
    values: ScreenValues,
    event: EventOf<'guideCursorEntryPressed'>,
  ): ScreenStep {
    const guideCursorMode = values.guideCursorMode === event.guideCursor ? 'none' : event.guideCursor
    const stored: ScreenValuesEffect = { type: 'storeGuideCursorMode', guideCursorMode }
    if (values.currentDualCursorModeState.kind === 'off') return moved(values, { guideCursorMode }, [stored])
    return moved(values, { currentDualCursorModeState: { kind: 'off' }, dualCursor: null, guideCursorMode }, [
      { type: 'storeClearedDualCursor' },
      stored,
    ])
  }

  // Spec: DC-2, T-280
  /** @purity pure */
  function onDualCursorPlaced(values: ScreenValues, event: EventOf<'dualCursorPlaced'>): ScreenStep {
    const mode = values.currentDualCursorModeState
    if (mode.kind === 'off') return unchanged(values)
    const held = values.dualCursor ?? { cursorADate: event.date, cursorBDate: event.date }
    if (mode.child.kind === 'placingCursorA') {
      const child = { kind: 'placingCursorB' } as const
      return moved(values, { currentDualCursorModeState: { kind: 'on', child }, dualCursor: { ...held, cursorADate: event.date } }, [
        { type: 'storeFixedCursorADate', date: event.date },
      ])
    }
    const child = { kind: 'placingCursorA' } as const
    return moved(values, { currentDualCursorModeState: { kind: 'on', child }, dualCursor: { ...held, cursorBDate: event.date } }, [
      { type: 'storeFixedCursorBDate', date: event.date },
    ])
  }

  return {
    armEntryPressed: onArmEntryPressed,
    dualCursorEntryPressed: onDualCursorEntryPressed,
    guideCursorEntryPressed: onGuideCursorEntryPressed,
    dualCursorPlaced: onDualCursorPlaced,
  } satisfies Partial<ScreenStepsByEvent>
}
