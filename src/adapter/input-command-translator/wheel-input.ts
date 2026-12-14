// File: InputCommandTranslator: turns a wheel turn into a scroll or a zoom (MK-1 to MK-5, table T-023).
// @unit      UF-91   (docs/spec/05-07-design.md, table T-075)
// @component InputCommandTranslator, layer Adapter (table T-062)
// @purity    pure

import { isInsideRect } from '../../entity/layout-engine/item-hit-area/item-hit-area'
import { taskGroupAnchorIn, taskGroupIndexAtTopEdge } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import { regionAtPointer, type ScreenRect } from '../../entity/layout-engine/screen-regions/screen-regions'
import type { WheelInput } from './input-source'
import {
  CONSUMED_ELSEWHERE,
  UNASSIGNED,
  changed,
  isScrollPositionInForce,
  scrollAreaTopOf,
  scrolledAnchor,
  scrollingTaskGroupsOf,
  type InputContext,
  type ScrollAnchor,
  type TranslatedInput,
  settingsOf,
  heldScrollAnchorOf,
  scrollPositionWrite,
} from './input-command-translator'
import { modifierCombosOf } from './shortcut-keys'
import {
  bothAxesZoomAnswer,
  isPlaceSeatedIn,
  unstoredZoomWrites,
  verticalZoomAnswer,
  zoomTimes,
  zoomWrites,
  type TaskGroupAnchor,
} from './zoom-and-fit'

/** @purity pure */
function taskGroupHeldOf(context: InputContext): TaskGroupAnchor {
  const held = heldScrollAnchorOf(settingsOf(context.document))
  return { scrollTaskGroupId: held.scrollTaskGroupId, scrollTaskGroupFraction: held.scrollTaskGroupFraction }
}

// Spec: MK-5, OP-10
// Why: with no stored place the drawn top task group is kept, as statusLineCentered does; the stored null names no place.
/** @purity pure */
function taskGroupKeptOf(context: InputContext): TaskGroupAnchor {
  if (isPlaceSeatedIn(context)) return taskGroupHeldOf(context)
  const drawn = scrolledAnchor(context, 0, 0)
  return { scrollTaskGroupId: drawn.scrollTaskGroupId, scrollTaskGroupFraction: drawn.scrollTaskGroupFraction }
}

// Spec: FR-016, MK-1, S-176, IMPS-1504
// Trap: the device distance itself, never whole task groups: a band taller than a notch never moved.
// Provisional: OPQ-1
/** @purity pure */
export function taskGroupTurnedTo(context: InputContext, dy: number): TaskGroupAnchor {
  const held = taskGroupHeldOf(context)
  const taskGroups = scrollingTaskGroupsOf(context.layout)
  const areaTop = scrollAreaTopOf(context)
  if (dy === 0 || taskGroupIndexAtTopEdge(taskGroups, areaTop) === null) return held
  if (taskGroupIndexAtTopEdge(taskGroups, areaTop + dy) === null) {
    const first = taskGroups[0]
    return dy < 0 && first !== undefined ? { scrollTaskGroupId: first.taskGroupId, scrollTaskGroupFraction: 0 } : held
  }
  return taskGroupAnchorIn(taskGroups, areaTop + dy, held)
}

/** @purity pure */
function isWheelHere(context: InputContext, x: number, y: number): boolean {
  if (context.isSurfaceStanding) return false
  const region = regionAtPointer(context.regions, x, y)
  return region !== null && region !== 'appHeader'
}


// Spec: MK-1, MK-2, MK-3, MK-4, MK-5, MK-10, FR-016, SV-15, IMPS-1516
/** @purity pure */
export function commandFromWheel(
  input: WheelInput,
  context: InputContext,
  searchPanelBox: ScreenRect | null = null,
): TranslatedInput {
  const before = wheelAnswerBeforeTurn(input, context, searchPanelBox)
  if (before !== null) return before
  const { isCtrlOnly: ctrl, isShiftOnly: shiftOnly, isAltOnly: altOnly } = modifierCombosOf(input.modifiers)
  const factor = Math.pow(context.zoomStep, -input.notches)

  if (ctrl) return bothAxesZoomAnswer(context, factor, input.x, input.y)
  if (shiftOnly) {
    return changed(zoomWrites(context, zoomTimes(context, factor, 'x'), null, input.x, input.y))
  }
  if (altOnly) return verticalZoomAnswer(context, factor, input.x, input.y)
  return scrollTurnAnswer(input, context)
}

// Spec: MK-1, MK-10, FR-016
// Why: every answer past these leaves stops the browser's default (a zoom or a scroll, written or already in force),
// so MK-10 is read here without solving the zoom; solving it laid the document out for each depth on every notch.
/** @purity pure */
function wheelAnswerBeforeTurn(
  input: WheelInput,
  context: InputContext,
  searchPanelBox: ScreenRect | null,
): TranslatedInput | null {
  if (searchPanelBox !== null && isInsideRect(input.x, input.y, searchPanelBox)) return UNASSIGNED
  const { isPlain: plain, isCtrlOnly: ctrl, isShiftOnly: shiftOnly, isAltOnly: altOnly, isCtrlShift: ctrlShift } =
    modifierCombosOf(input.modifiers)

  const assigned = plain || ctrl || shiftOnly || altOnly || ctrlShift
  if (!assigned) return UNASSIGNED
  if (!isWheelHere(context, input.x, input.y)) return UNASSIGNED
  if (context.pressed !== null) return CONSUMED_ELSEWHERE
  // Trap: without this a plain turn with no vertical distance zeroes S-176.
  if (plain && input.scrollPx.y === 0) return UNASSIGNED
  return null
}

// Spec: MK-10, PI-18
/** @purity pure */
export function isWheelDefaultStopped(input: WheelInput, context: InputContext): boolean {
  return wheelAnswerBeforeTurn(input, context, null)?.isBrowserDefaultStopped ?? true
}

// Spec: MK-1, MK-5, FR-016
/** @purity pure */
function scrollTurnAnswer(input: WheelInput, context: InputContext): TranslatedInput {
  const isPlain = modifierCombosOf(input.modifiers).isPlain
  // Trap: a wheel turn is reported on the vertical axis whatever keys are held, so x alone
  // reads zero for MK-5; a real sideways report is believed first.
  const sideways = input.scrollPx.x !== 0 ? input.scrollPx.x : input.scrollPx.y
  const moved = isPlain
    ? scrolledAnchor(context, 0, input.scrollPx.y)
    : scrolledAnchor(context, sideways, 0)
  // Trap: MK-5 moves no task group, and a round trip through drawn px loses the rounding (DFC-615).
  const row = isPlain ? taskGroupTurnedTo(context, input.scrollPx.y) : taskGroupKeptOf(context)
  const to: ScrollAnchor = { scrollDate: moved.scrollDate, scrollDateFraction: moved.scrollDateFraction, ...row }
  return scrollWriteAnswer(context, to)
}

// Spec: MK-1, MK-5, OP-10
// Why: the position in force is not written again: an accepted write marks unsaved edits even if nothing moved.
/** @purity pure */
function scrollWriteAnswer(context: InputContext, to: ScrollAnchor): TranslatedInput {
  const zoom = unstoredZoomWrites(context)
  if (zoom.length > 0) return changed([...zoom, scrollPositionWrite(to)])
  return isScrollPositionInForce(context, to) ? CONSUMED_ELSEWHERE : changed([scrollPositionWrite(to)])
}
