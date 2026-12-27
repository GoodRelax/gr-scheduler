// Unit test helper: S4 commit 1 only -- the hand-written arm, dual cursor, landing mark and drop cue steps before CR-928 S4, on the old shape.

import type {
  ArmKind,
  ArmModeArmedState,
  DualCursorModeOnState,
  EventOf,
  ScreenValues,
  ScreenValuesEffect,
} from '../../../src/use-case/advance-screen-session/screen-values'
import { NO_EFFECTS, unchanged, type Step } from '../../../src/use-case/advance-screen-session/session-step'

interface DualCursorDates {
  readonly cursorADate: string
  readonly cursorBDate: string
}

// Why: the old shape -- `on` carried nothing and the root carried the two dates (S-65), null when the mode was off.
export type LegacyScreenValues = Omit<ScreenValues, 'currentDualCursorModeState'> & {
  readonly currentDualCursorModeState: { readonly kind: 'off' } | { readonly kind: 'on'; readonly child: DualCursorModeOnState }
  readonly dualCursor: DualCursorDates | null
}

type LegacyStep = Step<LegacyScreenValues, ScreenValuesEffect>

/** @purity pure */
function moved(values: LegacyScreenValues, patch: Partial<LegacyScreenValues>, effects: readonly ScreenValuesEffect[] = NO_EFFECTS): LegacyStep {
  return { state: { ...values, ...patch }, effects }
}

/** @purity pure */
function dualCursorCleared(values: LegacyScreenValues): LegacyStep {
  if (values.currentDualCursorModeState.kind === 'off') return unchanged(values)
  return moved(values, { currentDualCursorModeState: { kind: 'off' }, dualCursor: null }, [{ type: 'storeClearedDualCursor' }])
}

/** @purity pure */
function isSameArm(values: LegacyScreenValues, event: EventOf<'armEntryPressed'>): boolean {
  const arm = values.currentArmModeState
  if (arm.kind !== 'armed' || arm.child.kind !== event.armKind) return false
  if (arm.child.kind === 'taskShapeArmed') return event.shapeKind === arm.child.shapeKind
  if (arm.child.kind === 'milestoneShapeArmed') return event.glyph === arm.child.glyph
  return true
}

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
function onArmEntryPressed(values: LegacyScreenValues, event: EventOf<'armEntryPressed'>): LegacyStep {
  if (isSameArm(values, event)) return moved(values, { currentArmModeState: { kind: 'notArmed' } })
  return moved(values, { currentArmModeState: { kind: 'armed', child: ARMED_BY_KIND[event.armKind](event) } })
}

/** @purity pure */
function onDualCursorEntryPressed(values: LegacyScreenValues, event: EventOf<'dualCursorEntryPressed'>): LegacyStep {
  if (values.currentDualCursorModeState.kind === 'on') return dualCursorCleared(values)
  if (!event.hasDaysToPlace) return unchanged(values)
  const child = { kind: 'placingCursorA' } as const
  const armed = values.currentArmModeState.kind === 'notArmed' ? values.currentArmModeState : ({ kind: 'notArmed' } as const)
  const dualCursor = { cursorADate: event.date, cursorBDate: event.date }
  return moved(
    values,
    { currentDualCursorModeState: { kind: 'on', child }, currentArmModeState: armed, dualCursor, guideCursorMode: 'none' },
    [{ type: 'storePlacedDualCursorClearingGuide', date: event.date }],
  )
}

/** @purity pure */
function onGuideCursorEntryPressed(values: LegacyScreenValues, event: EventOf<'guideCursorEntryPressed'>): LegacyStep {
  const guideCursorMode = values.guideCursorMode === event.guideCursor ? 'none' : event.guideCursor
  const stored: ScreenValuesEffect = { type: 'storeGuideCursorMode', guideCursorMode }
  if (values.currentDualCursorModeState.kind === 'off') return moved(values, { guideCursorMode }, [stored])
  return moved(values, { currentDualCursorModeState: { kind: 'off' }, dualCursor: null, guideCursorMode }, [
    { type: 'storeClearedDualCursor' },
    stored,
  ])
}

/** @purity pure */
function onDualCursorPlaced(values: LegacyScreenValues, event: EventOf<'dualCursorPlaced'>): LegacyStep {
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

/** @purity pure */
function onContinuationMarkClicked(values: LegacyScreenValues, event: EventOf<'continuationMarkClicked'>): LegacyStep {
  const { landedLink, landedTarget } = event
  return moved(values, { currentLandingMarkDisplayState: { kind: 'shown', landedBy: 'continuationMark', landedLink, landedTarget, landedRelatedTasks: [] } })
}

/** @purity pure */
function onSearchJumpLanded(values: LegacyScreenValues, event: EventOf<'searchJumpLanded'>): LegacyStep {
  const { landedTarget, landedRelatedTasks } = event
  return moved(values, { currentLandingMarkDisplayState: { kind: 'shown', landedBy: 'jump', landedLink: null, landedTarget, landedRelatedTasks } })
}

/** @purity pure */
function onLandingMarkClearAsked(values: LegacyScreenValues): LegacyStep {
  if (values.currentLandingMarkDisplayState.kind === 'hidden') return unchanged(values)
  return moved(values, { currentLandingMarkDisplayState: { kind: 'hidden' } })
}

/** @purity pure */
function onFileDragEntered(values: LegacyScreenValues, event: EventOf<'fileDragEntered'>): LegacyStep {
  if (!event.isOpenAccepted || values.currentDropCueDisplayState.kind === 'shown') return unchanged(values)
  return moved(values, { currentDropCueDisplayState: { kind: 'shown' } })
}

/** @purity pure */
function onFileDragLeft(values: LegacyScreenValues): LegacyStep {
  if (values.currentDropCueDisplayState.kind === 'hidden') return unchanged(values)
  return moved(values, { currentDropCueDisplayState: { kind: 'hidden' } })
}

export type LegacyArmingAndCursorEvent = EventOf<
  | 'armEntryPressed'
  | 'dualCursorEntryPressed'
  | 'guideCursorEntryPressed'
  | 'dualCursorPlaced'
  | 'continuationMarkClicked'
  | 'landingMarkClearAsked'
  | 'searchJumpLanded'
  | 'fileDragEntered'
  | 'fileDragLeft'
>

/** @purity pure */
export function legacyStepArmingAndCursor(values: LegacyScreenValues, event: LegacyArmingAndCursorEvent): LegacyStep {
  switch (event.type) {
    case 'armEntryPressed': return onArmEntryPressed(values, event)
    case 'dualCursorEntryPressed': return onDualCursorEntryPressed(values, event)
    case 'guideCursorEntryPressed': return onGuideCursorEntryPressed(values, event)
    case 'dualCursorPlaced': return onDualCursorPlaced(values, event)
    case 'continuationMarkClicked': return onContinuationMarkClicked(values, event)
    case 'landingMarkClearAsked': return onLandingMarkClearAsked(values)
    case 'searchJumpLanded': return onSearchJumpLanded(values, event)
    case 'fileDragEntered': return onFileDragEntered(values, event)
    case 'fileDragLeft': return onFileDragLeft(values)
  }
}
