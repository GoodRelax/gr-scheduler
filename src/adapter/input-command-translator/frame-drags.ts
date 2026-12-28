// File: InputCommandTranslator: drags on the screen frame into position and width writes.
// @unit      UF-94   (docs/spec/05-07-design.md, table T-075)
// @component InputCommandTranslator, layer Adapter (table T-062)
// @purity    pure

import {
  displayRatioOf,
  regionsAtDisplayScale,
} from '../../entity/layout-engine/screen-regions/screen-regions'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import type { ScreenValuesEvent } from '../../use-case/advance-screen-session/advance-screen-session'
import type { ScreenPart } from '../screen-renderer/screen-renderer'
import type { PointerInput } from './input-source'
import {
  ENTRY,
  NOT_STORED_PROPERTIES_PANEL_FLOOR,
  CONSUMED_ELSEWHERE,
  UNASSIGNED,
  acted,
  changed,
  followingTravel,
  hasDraggedPastThreshold,
  panTo,
  type InputContext,
  type PointerPress,
  type ScrollbarAxis,
  type TranslatedInput,
  settingsOf,
  settingOr,
  scheduleDataOf,
} from './input-command-translator'

// Spec: FR-053, GR-19, IMPS-1802, IMPS-1810
/** @purity pure */
export function paletteFollow(input: PointerInput, context: InputContext): TranslatedInput {
  const press = context.pressed
  if (press === null || press.on === null) return UNASSIGNED
  if (press.on.entry !== ENTRY.paletteGrabBand) return UNASSIGNED
  if (press.followedTo === undefined) return UNASSIGNED
  return acted({ kind: 'moveCommandPalette', by: followingTravel(input, press) })
}

// Spec: GR-21, T-038
/** @purity pure */
function scrollGearing(context: InputContext, axis: ScrollbarAxis): number {
  const area = context.regions.taskGroupLanes
  const scrollTrack = axis === 'horizontal' ? area.width : area.height
  const heldWidth = context.pressed?.horizontalScrollExtentAtPress?.width ?? context.layout.contentWidth
  const heldHeight = context.pressed?.verticalScrollExtentAtPress?.height ?? context.layout.contentHeight
  const whole = axis === 'horizontal' ? heldWidth : heldHeight
  if (!(scrollTrack > 0) || !(whole > scrollTrack)) return 0
  return whole / scrollTrack
}

/** @purity pure */
function scrollbarTravel(
  context: InputContext,
  axis: ScrollbarAxis,
  by: { readonly dx: number; readonly dy: number },
): { readonly dx: number; readonly dy: number } {
  const gearing = scrollGearing(context, axis)
  return axis === 'horizontal'
    ? { dx: travelInsideHeldWidth(context, by.dx * gearing), dy: 0 }
    : { dx: 0, dy: travelInsideHeldHeight(context, by.dy * gearing) }
}

/** @purity pure */
function travelInside(offset: number, room: number, travel: number): number {
  return Math.max(-offset, Math.min(room - offset, travel))
}

// Spec: GR-21, FR-051
// Why: the grip is the view's share of the whole held at the press; a view carried past that whole
// has no place on the Scroll Track, so the grip stopped at the Scroll Track end and left the pointer.
/** @purity pure */
function travelInsideHeldWidth(context: InputContext, dx: number): number {
  const area = context.regions.taskGroupLanes
  const whole = context.pressed?.horizontalScrollExtentAtPress
  const contentX0 = context.layout.contentX0
  if (whole === undefined || contentX0 === null) return dx
  return travelInside(area.x - (contentX0 - whole.fromContentX0), whole.width - area.width, dx)
}

// Spec: GR-21, FR-051, FR-098
/** @purity pure */
function travelInsideHeldHeight(context: InputContext, dy: number): number {
  const area = context.regions.taskGroupLanes
  const whole = context.pressed?.verticalScrollExtentAtPress
  const scrollTop = context.layout.scrollAreaY ?? area.y
  const first = context.layout.taskGroups.find((taskGroup) => taskGroup.isPinned !== true)
  if (whole === undefined || first === undefined) return dy
  return travelInside(scrollTop - (first.y - whole.fromContentY0), whole.height - visibleHeightOf(context), dy)
}

/** @purity pure */
function visibleHeightOf(context: InputContext): number {
  const area = context.regions.taskGroupLanes
  return Math.max(0, area.y + area.height - (context.layout.scrollAreaY ?? area.y))
}

/** @purity pure */
export function isScrollbarThumbPress(
  press: PointerPress | null,
): press is PointerPress & { readonly on: ScreenPart & { readonly scrollbarAxis: ScrollbarAxis } } {
  return press?.on?.scrollbarAxis !== undefined
}

// Spec: FR-051, GR-21, IMPS-2124
/** @purity pure */
export function scrollbarFollow(input: PointerInput, context: InputContext): TranslatedInput {
  const press = context.pressed
  if (!isScrollbarThumbPress(press) || press.followedTo === undefined) return UNASSIGNED
  if (press.scrollTrackSideAtPress !== undefined && !hasDraggedPastThreshold(press, input)) return CONSUMED_ELSEWHERE
  const by = scrollbarTravel(context, press.on.scrollbarAxis, followingTravel(input, press))
  return panTo(context, by.dx, by.dy)
}

// Spec: FR-052, CM-111, FR-100, T-290, IMPS-1800, IMPS-1245, IMPS-1246, IMPS-1247, IMPS-1248, IMPS-1249, IMPS-1250, IMPS-1785, IMPS-1784
/** @purity pure */
export function commandFromPanelDivider(
  panel: NonNullable<ScreenPart['dividerPanel']>,
  release: PointerInput,
  press: PointerPress,
  context: InputContext,
): TranslatedInput {
  if (panel !== 'taskGroupPanel') return CONSUMED_ELSEWHERE
  const settings = settingsOf(context.document)
  const taskGroupPanelWidthPx = taskGroupPanelWidthAfterDrag(settings, release.x - press.at.x, context)
  if (taskGroupPanelWidthPx === settingOr(settings, 'taskGroupPanelWidthPx')) return CONSUMED_ELSEWHERE
  return changed([{ type: 'editDocumentSettings', set: { taskGroupPanelWidthPx } }])
}

// Spec: FR-052, GR-22, S-171, S-248, T-280, IMPS-1793, IMPS-1794, IMPS-1795, IMPS-1800
/** @purity pure */
export function screenEventFromPanelDivider(
  release: PointerInput,
  press: PointerPress,
  context: InputContext,
): ScreenValuesEvent | null {
  const traveled = release.x - press.at.x
  if (traveled === 0) return null
  const drawnAtPress = press.propertiesPanelWidthPxAtPress ?? context.regions.propertiesPanel.width
  const propertiesPanelWidthPx = Math.max(NOT_STORED_PROPERTIES_PANEL_FLOOR['S-248'], drawnAtPress - traveled)
  return { type: 'propertiesPanelWidthPxSettled', propertiesPanelWidthPx }
}

/** @purity pure */
function taskGroupPanelWidthAfterDrag(settings: DocumentSettings, traveled: number, context: InputContext): number {
  const stored = settingOr(settings, 'taskGroupPanelWidthPx')
  const ratio = displayRatioOf(settings)
  const drawnWidthOf = (at: DocumentSettings): number =>
    regionsAtDisplayScale(context.regions, at, settingOr(at, 'displayScaleRatio'), (scheduleDataOf(context).taskGroups ?? []).length).taskGroupPanel.width
  const drawnAtPress = drawnWidthOf(settings)
  const floor = drawnWidthOf({ ...settings, taskGroupPanelWidthPx: 0 })
  const isWiderThanFloor = drawnAtPress + traveled > floor
  if (!isWiderThanFloor) return Math.min(stored, floor / ratio)
  const drawnTravel = drawnAtPress - stored * ratio + traveled
  return stored + drawnTravel / ratio
}

// Spec: IMPS-1754, IMPS-2124
/** @purity pure */
export function commandFromScrollbar(
  axis: ScrollbarAxis,
  release: PointerInput,
  press: PointerPress,
  context: InputContext,
): TranslatedInput {
  const side = press.scrollTrackSideAtPress
  if (side !== undefined && !hasDraggedPastThreshold(press, release)) {
    const by = pageTravel(context, axis, side === 'afterThumb' ? 1 : -1)
    return panTo(context, by.dx, by.dy)
  }
  const by = scrollbarTravel(context, axis, followingTravel(release, press))
  return panTo(context, by.dx, by.dy)
}

// Spec: IMPS-2124
// Why: one screen is the length in view along the axis, no overlap; the held whole stops it where the thumb can reach.
/** @purity pure */
function pageTravel(context: InputContext, axis: ScrollbarAxis, toward: 1 | -1): { readonly dx: number; readonly dy: number } {
  if (axis === 'horizontal') return { dx: travelInsideHeldWidth(context, toward * context.regions.taskGroupLanes.width), dy: 0 }
  return { dx: 0, dy: travelInsideHeldHeight(context, toward * visibleHeightOf(context)) }
}
