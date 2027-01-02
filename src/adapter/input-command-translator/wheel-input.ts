// File: InputCommandTranslator: turns a wheel turn into a scroll or a zoom (MK-1 to MK-5, table T-023).
// @unit      UF-91   (docs/spec/05-07-design.md, table T-075)
// @component InputCommandTranslator, layer Adapter (table T-062)
// @purity    pure

import { isInsideRect } from '../../entity/layout-engine/item-hit-area/item-hit-area'
import { taskGroupAtHeightIn, taskGroupIndexAtTopEdge } from '../../entity/layout-engine/schedule-layout/schedule-layout'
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
import { grabbedTaskGroupId } from './task-group-grab'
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
  return taskGroupAtHeightIn(taskGroups, areaTop + dy, held)
}

/** @purity pure */
function isWheelHere(context: InputContext, x: number, y: number): boolean {
  if (context.isSurfaceStanding) return false
  return regionAtPointer(context.regions, x, y) !== null
}

// Spec: IMPS-2079, MK-10
// Why: the answer commandFromInput's isBrowserDefaultStopped gives a wheel, read off the gates commandFromWheel and
// taskGroupGrabWheel pass before they translate; every answer past those gates stops the default, so nothing is laid out.
/** @purity pure */
export function isWheelBrowserDefaultStopped(input: WheelInput, context: InputContext): boolean {
  const press = context.pressed
  if (press !== null && grabbedTaskGroupId(press) !== null) return true
  const combos = modifierCombosOf(input.modifiers)
  const isAssigned = combos.isPlain || combos.isCtrlOnly || combos.isShiftOnly || combos.isAltOnly || combos.isCtrlShift
  if (!isAssigned || !isWheelHere(context, input.x, input.y)) return false
  return press !== null || !(combos.isPlain && input.scrollPx.y === 0)
}


// Spec: MK-1, MK-2, MK-3, MK-4, MK-5, MK-10, FR-016, SV-15, IMPS-1516
/** @purity pure */
export function commandFromWheel(
  input: WheelInput,
  context: InputContext,
  searchWindowBox: ScreenRect | null = null,
): TranslatedInput {
  if (searchWindowBox !== null && isInsideRect(input.x, input.y, searchWindowBox)) return UNASSIGNED
  const { isPlain: plain, isCtrlOnly: ctrl, isShiftOnly: shiftOnly, isAltOnly: altOnly, isCtrlShift: ctrlShift } =
    modifierCombosOf(input.modifiers)

  const assigned = plain || ctrl || shiftOnly || altOnly || ctrlShift
  if (!assigned) return UNASSIGNED
  if (!isWheelHere(context, input.x, input.y)) return UNASSIGNED
  if (context.pressed !== null) return CONSUMED_ELSEWHERE

  const factor = Math.pow(context.zoomStep, -input.notches)
  // Spec: IMPS-1589, IMPS-2093
  // Why: a pointer over the App Header points at no date and no task group; the zoom holds the lanes' centre instead.
  const isOverHeader = regionAtPointer(context.regions, input.x, input.y) === 'appHeader'
  const [x, y] = isOverHeader ? [null, null] : [input.x, input.y]

  if (ctrl) return bothAxesZoomAnswer(context, factor, x, y)
  if (shiftOnly) {
    return changed(zoomWrites(context, zoomTimes(context, factor, 'x'), null, x, y))
  }
  if (altOnly) return verticalZoomAnswer(context, factor, x, y)
  return scrollTurnAnswer(input, context, plain)
}

// Spec: MK-1, MK-5, FR-016
/** @purity pure */
function scrollTurnAnswer(input: WheelInput, context: InputContext, isPlain: boolean): TranslatedInput {
  // Trap: a wheel turn is reported on the vertical axis whatever keys are held, so x alone
  // reads zero for MK-5; a real sideways report is believed first.
  const sideways = input.scrollPx.x !== 0 ? input.scrollPx.x : input.scrollPx.y
  // Trap: without this a plain turn with no vertical distance zeroes S-176.
  if (isPlain && input.scrollPx.y === 0) return UNASSIGNED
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
