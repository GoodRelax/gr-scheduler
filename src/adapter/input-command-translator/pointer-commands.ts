// File: InputCommandTranslator: pointer presses, moves and releases as commands and pans (table T-023).
// @unit      UF-260  (docs/spec/05-07-design.md, table T-075)
// @component InputCommandTranslator, layer Adapter (table T-062)
// @purity    pure

import { regionAtPointer } from '../../entity/layout-engine/screen-regions/screen-regions'
import { settingsOf } from '../../use-case/edit-document/edit-document'
import { armedOf } from '../../use-case/advance-screen-session/advance-screen-session'
import type { PointerInput } from './input-source'
import {
  commandFromDependencyDrag,
  commandFromParentTaskDrag,
  commandFromParentTaskLinkRelease,
} from './armed-placement'
import { paletteFollow, scrollbarFollow } from './frame-drags'
import { commandFromGrab } from './item-grab'
import { taskGroupGrabFollow } from './task-group-grab'
import { panTo, type ScrollAnchor, type ScrollPosition, scrollPositionOf } from './scroll-anchors'
import {
  browserKept,
  CONSUMED_ELSEWHERE,
  followingTravel,
  gestureModifiers,
  hasDraggedPastThreshold,
  type InputContext,
  isAssignedPointerCombo,
  isOnTaskGroupLanes,
  isParentPickingCtrlClick,
  isPressedOnTaskGroupLanes,
  pointerAssignment,
  type PointerPress,
  type TranslatedInput,
  UNASSIGNED,
} from './input-command-translator'

// Spec: CM-111, S-77, S-78, S-176
/** @purity pure */
export function isScrollPositionInForce(context: InputContext, to: ScrollAnchor): boolean {
  const held = settingsOf(context.document).scrollPosition ?? AUTOMATIC_PLACE
  const owed = scrollPositionOf(to)
  // Trap: compare every member the place writes; one left out reads a real movement as none.
  if (owed.type !== 'fixed' || held.type !== 'fixed') return owed.type === held.type
  return (
    owed.leftEdgeDay === held.leftEdgeDay &&
    owed.topEdgeTaskGroupId === held.topEdgeTaskGroupId &&
    owed.leftEdgeDayOffsetPercent === held.leftEdgeDayOffsetPercent &&
    owed.topEdgeTaskGroupOffsetPercent === held.topEdgeTaskGroupOffsetPercent
  )
}

const AUTOMATIC_PLACE: ScrollPosition = { type: 'automatic' }

// Spec: MK-12, T-023a
/** @purity pure */
export function commandFromPointer(input: PointerInput, context: InputContext): TranslatedInput {
  const press = context.pressed
  const isSwallowed = input.phase === 'up' && press !== null && isSwallowedSecondPress(press, input, context)
  const assigned = isSwallowed ? CONSUMED_ELSEWHERE : pointerAssignment(input, context)
  // Trap: read MK-12 after table T-023a has decided; read before, it makes the gesture inert.
  if (isAssignedPointerCombo(gestureModifiers(input, context))) return assigned
  return isOnTheChart(context, input) ? browserStopped(assigned) : browserKept(assigned)
}

// Spec: PE-0
// Why: the press point alone is not enough; a gesture that began on the chart keeps the browser
// off for the whole drag, or the text under the pointer is taken once it leaves the task group area.
/** @purity pure */
function isOnTheChart(context: InputContext, input: PointerInput): boolean {
  const press = context.pressed
  const at = press === null || press.on !== null ? input : press.at
  // Why: the right button is left alone; stopping it would take the context menu, which is
  // not what PE-0 asks for -- the row that names text selection, not the browser's own menus.
  if (at.button === 'right') return false
  const region = regionAtPointer(context.regions, at.x, at.y)
  return region === 'taskGroupLanes' || region === 'timeRuler'
}

// Spec: PE-0
/** @purity pure */
function browserStopped(answer: TranslatedInput): TranslatedInput {
  return { action: answer.action, isBrowserDefaultStopped: true }
}

// Spec: MK-7
/** @purity pure */
export function panOnRelease(release: PointerInput, press: PointerPress, context: InputContext): TranslatedInput {
  if (isParentPickingCtrlClick(press, release, context)) return CONSUMED_ELSEWHERE
  const by = followingTravel(release, press)
  return panTo(context, -by.dx, -by.dy)
}

// Spec: MK-8, IMPS-329
/** @purity pure */
export function commandFromItemPress(release: PointerInput, press: PointerPress, context: InputContext): TranslatedInput {
  if (press.hit?.item.kind === 'parentTaskLink') return commandFromParentTaskLinkRelease(release, press)
  const armed = armedOf(context.screen.currentArmModeState)?.kind
  if (armed === 'parentTaskArmed') return commandFromParentTaskDrag(release, press, context)
  if (armed === 'dependencyArmed') return commandFromDependencyDrag(release, press, context)
  return commandFromGrab(release, press, context)
}

// Spec: T-023a, MK-10, IMPS-1491, IMPS-1624
/** @purity pure */
export function pointerDownAssignment(input: PointerInput, context: InputContext): TranslatedInput {
  if (input.button === 'right') return UNASSIGNED
  const press = context.pressed
  if (press !== null && press.on !== null) return CONSUMED_ELSEWHERE
  return isOnTaskGroupLanes(context, input.x, input.y) ? CONSUMED_ELSEWHERE : UNASSIGNED
}

// Spec: T-023a, IN-1
/** @purity pure */
export function pointerMoveAssignment(input: PointerInput, context: InputContext): TranslatedInput {
  const panning = panFollow(input, context)
  if (panning !== UNASSIGNED) return panning
  const scrolling = scrollbarFollow(input, context)
  if (scrolling !== UNASSIGNED) return scrolling
  const palette = paletteFollow(input, context)
  return palette === UNASSIGNED ? taskGroupGrabFollow(input, context) : palette
}

// Spec: EL-18, MK-13, SJ-10, IMPS-2340
// Why: in a run begun on the marker even a pull does nothing; it would take the plan the moved marker uncovered.
/** @purity pure */
export function isSwallowedSecondPress(press: PointerPress, release: PointerInput, context: InputContext): boolean {
  const mark = context.screen.currentLandingMarkDisplayState
  const isMarkerInPlace = press.pressRow === 'PTD-3' && press.hit?.grab === 'GA-18' && !hasDraggedPastThreshold(press, release)
  return press.at.clickCount >= 2 && (press.isInRunBegunOnMarker === true || isMarkerInPlace || (mark.kind === 'shown' && mark.landedBy === 'continuationMark'))
}

// Spec: PTD-1, UN-8, MK-7
/** @purity pure */
function panFollow(input: PointerInput, context: InputContext): TranslatedInput {
  const press = context.pressed
  if (press === null) return UNASSIGNED
  if (press.on !== null) return UNASSIGNED
  if (press.pressRow !== 'PTD-1') return UNASSIGNED
  // Trap: the same Task Group Lanes test as pointerAssignment's release; a Time Ruler press pans nothing (IMPS-1491).
  if (!isPressedOnTaskGroupLanes(context, press)) return UNASSIGNED
  // Trap: without followedTo the caller records no piece, so travels from the press add up.
  if (press.followedTo === undefined) return UNASSIGNED
  // Why: a write per move, not a preview settled on release: the anchor is read from the
  // layout the preview drew, so the whole travel would be applied again each frame.
  const by = followingTravel(input, press)
  return panTo(context, -by.dx, -by.dy)
}
