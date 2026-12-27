// AdvanceScreenSession -- the steps of the arm machine, the dual cursor machine, the landing mark and the drop cue, with the guide cursor.
//
// @unit      UF-302   (docs/spec/05-07-design.md, table T-075)
// @component AdvanceScreenSession, layer UseCase (table T-062)
// @purity    pure

import type { ArmKind, ArmModeArmedState, EventOf, ScreenFileTools, ScreenStep, ScreenStepsByEvent, ScreenValues, ScreenValuesEffect, ScreenValuesEvent, ScreenValuesTableParts } from './screen-values'
import { type TablePartsFor, unchanged } from '../step-by-table/step-by-table'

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

// Why: the events this file moves onto the shared step; screen-values.ts sends only these to stepByTable (empty until the file's PR).
export const SCREEN_ARMING_AND_CURSORS_TABLE_EVENTS = [] as const satisfies readonly ScreenValuesEvent['type'][]

export type ScreenArmingAndCursorsTableEvent = EventOf<(typeof SCREEN_ARMING_AND_CURSORS_TABLE_EVENTS)[number]>

// Why: what the table cannot say for those events; the type lists exactly the parts the generated ScreenValuesTableParts needs for them.
// The parts are built from the tools (guards, shared steps), because this file reads no value of screen-values.ts.
/** @purity pure */
export function screenArmingAndCursorsPartsOf(_tools: ScreenFileTools): TablePartsFor<ScreenValuesTableParts, ScreenArmingAndCursorsTableEvent> {
  return { carried: {}, effects: {}, root: {} }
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

  // Spec: T-280, EL-16
  /** @purity pure */
  function onContinuationMarkClicked(
    values: ScreenValues,
    event: EventOf<'continuationMarkClicked'>,
  ): ScreenStep {
    const { landedLink, landedTarget } = event
    return moved(values, { currentLandingMarkDisplayState: { kind: 'shown', landedBy: 'continuationMark', landedLink, landedTarget, landedRelatedTasks: [] } })
  }

  // Spec: T-280, SJ-10
  /** @purity pure */
  function onSearchJumpLanded(values: ScreenValues, event: EventOf<'searchJumpLanded'>): ScreenStep {
    const { landedTarget, landedRelatedTasks } = event
    return moved(values, { currentLandingMarkDisplayState: { kind: 'shown', landedBy: 'jump', landedLink: null, landedTarget, landedRelatedTasks } })
  }

  // Spec: T-280, EL-17
  /** @purity pure */
  function onLandingMarkClearAsked(values: ScreenValues): ScreenStep {
    if (values.currentLandingMarkDisplayState.kind === 'hidden') return unchanged(values)
    return moved(values, { currentLandingMarkDisplayState: { kind: 'hidden' } })
  }

  // Spec: T-280, OP-17
  /** @purity pure */
  function onFileDragEntered(values: ScreenValues, event: EventOf<'fileDragEntered'>): ScreenStep {
    if (!SCREEN_VALUES_GUARDS.isOpenAccepted(event) || values.currentDropCueDisplayState.kind === 'shown') return unchanged(values)
    return moved(values, { currentDropCueDisplayState: { kind: 'shown' } })
  }

  /** @purity pure */
  function onFileDragLeft(values: ScreenValues): ScreenStep {
    if (values.currentDropCueDisplayState.kind === 'hidden') return unchanged(values)
    return moved(values, { currentDropCueDisplayState: { kind: 'hidden' } })
  }

  return {
    armEntryPressed: onArmEntryPressed,
    dualCursorEntryPressed: onDualCursorEntryPressed,
    guideCursorEntryPressed: onGuideCursorEntryPressed,
    dualCursorPlaced: onDualCursorPlaced,
    continuationMarkClicked: onContinuationMarkClicked,
    landingMarkClearAsked: onLandingMarkClearAsked,
    searchJumpLanded: onSearchJumpLanded,
    fileDragEntered: onFileDragEntered,
    fileDragLeft: onFileDragLeft,
  } satisfies Partial<ScreenStepsByEvent>
}
