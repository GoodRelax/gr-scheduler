// File: ScreenRenderer: the panel dividers, the Scroll Tracks and the wholes they span (GR-21) of ScreenView's frame.
// @unit      UF-61   (docs/spec/05-07-design.md, table T-075)
// @component ScreenRenderer, layer Adapter (table T-062)
// @purity    pure
// Generated region at the end: docs/spec/_source/settings.json. Do not edit by hand; npm run gen.

import {
  SETTINGS_CONSTANTS,
  type DocumentSettings,
} from '../../entity/document-model/document-settings/document-settings'
import type { LayoutInView } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type {
  ScreenRect,
  ScreenRegions,
} from '../../entity/layout-engine/screen-regions/screen-regions'
import type { ScreenSession } from '../../use-case/advance-screen-session/advance-screen-session'
import { GROUP_GRID_LINE_WIDTH_PX } from '../svg-renderer/svg-renderer'
import type {
  PanelDivider,
  ScreenFrame,
  ScreenViewReadings,
  Scrollbar,
} from './screen-renderer'

/** @purity pure */
function dividerAt(
  panel: PanelDivider['panel'],
  panelBox: ScreenRect,
  boundaryX: number,
): PanelDivider {
  const bandWidth = NOT_STORED_PANEL_DIVIDER_SIZES['S-134']
  return {
    panel,
    band: {
      x: boundaryX - bandWidth / 2,
      y: panelBox.y,
      width: bandWidth,
      height: panelBox.height,
    },
    line: {
      x: boundaryX,
      y: panelBox.y,
      width: GROUP_GRID_LINE_WIDTH_PX,
      height: panelBox.height,
    },
  }
}

/** @purity pure */
function scrollbarIn(
  axis: Scrollbar['axis'],
  track: ScreenRect,
  visible: number,
  whole: number,
  offset: number,
): Scrollbar {
  const along = axis === 'horizontal' ? track.width : track.height
  const share = whole > 0 ? Math.min(1, visible / whole) : 1
  const least = Math.min(along, NOT_STORED_SCROLLBAR_SIZES['S-205'])
  const length = Math.max(least, along * share)
  const start = Math.max(0, Math.min(along - length, whole > 0 ? (along * offset) / whole : 0))
  return {
    axis,
    track,
    thumb:
      axis === 'horizontal'
        ? { x: track.x + start, y: track.y, width: length, height: track.height }
        : { x: track.x, y: track.y + start, width: track.width, height: length },
  }
}

// Spec: FR-052, GR-22, S-99h, WF-4, IMPS-1766, IMPS-1798, IMPS-1799
// Why: a put-away panel's boundary is the screen's right edge, the only place to grab the vertical bar;
// a fixed task group title width lays no band there, so nothing grabs it and the pointer keeps its shape.
/** @purity pure */
function dividersOf(regions: ScreenRegions, settings: DocumentSettings, session: ScreenSession): readonly PanelDivider[] {
  const taskGroupTitle = settings.isTaskGroupPanelWidthFixed
    ? []
    : [dividerAt('taskGroupPanel', regions.taskGroupPanel, regions.taskGroupPanel.x + regions.taskGroupPanel.width)]
  if (session.screen.currentPropertiesPanelContentState.kind === 'hidden') return taskGroupTitle
  const properties = dividerAt('propertiesPanel', regions.propertiesPanel, regions.propertiesPanel.x)
  return [...taskGroupTitle, properties]
}

// Spec: IMPS-1773
// Why: on the canvas bottom edge, so canvasPaddingPx lies between the task groups and the bar, not under it.
/** @purity pure */
function horizontalTrackOf(regions: ScreenRegions, thickness: number): ScreenRect {
  const canvas = regions.scheduleCanvas
  return {
    x: regions.taskGroupLanes.x,
    y: canvas.y + canvas.height - thickness,
    width: regions.taskGroupLanes.width,
    height: thickness,
  }
}

// Spec: FR-051, FR-052, SC-4, IMPS-1767, IMPS-1768, IMPS-1769
/** @purity pure */
export function screenFrameFromRegions(
  regions: ScreenRegions,
  settings: DocumentSettings,
  session: ScreenSession,
  readings: ScreenViewReadings,
): ScreenFrame {
  return {
    isFullScreen: session.screen.currentFullScreenModeState.kind === 'full',
    taskGroupPanel: regions.taskGroupPanel,
    dividers: dividersOf(regions, settings, session),
    scrollbars: scrollbarsOf(regions, readings.scrollExtent),
  }
}

/** @purity pure */
function scrollbarsOf(regions: ScreenRegions, extent: ScreenViewReadings['scrollExtent']): readonly [Scrollbar, Scrollbar] {
  const taskGroupLanes = regions.taskGroupLanes
  const gapRightOfTaskGroupLanes = regions.propertiesPanel.x - (taskGroupLanes.x + taskGroupLanes.width)
  const scrollbarThickness = Math.max(0, gapRightOfTaskGroupLanes - SETTINGS_CONSTANTS.canvasPaddingPx)
  const horizontalTrack = horizontalTrackOf(regions, scrollbarThickness)
  // Trap: (FR-051) the panel's left edge, not taskGroupLanes's right: canvasPaddingPx lies between, a gap.
  const verticalTrack: ScreenRect = {
    x: regions.propertiesPanel.x - scrollbarThickness,
    y: taskGroupLanes.y,
    width: scrollbarThickness,
    height: taskGroupLanes.height,
  }
  return [
    scrollbarIn('horizontal', horizontalTrack, horizontalTrack.width, extent.contentWidth, extent.offsetX ?? 0),
    scrollbarIn('vertical', verticalTrack, extent.visibleHeight, extent.contentHeight, extent.offsetY ?? 0),
  ]
}

export type ScrollTrackSide = 'beforeThumb' | 'afterThumb'

// Spec: IMPS-2124, GR-21
/** @purity pure */
export function scrollTrackSideOf(
  axis: Scrollbar['axis'],
  layout: LayoutInView,
  regions: ScreenRegions,
  at: { readonly x: number; readonly y: number },
): ScrollTrackSide | null {
  const whole = { horizontal: horizontalScrollExtentOf(layout, regions), vertical: verticalScrollExtentOf(layout, regions) }
  const [horizontal, vertical] = scrollbarsOf(regions, scrollExtentOf(layout, regions, whole))
  const thumb = axis === 'horizontal' ? horizontal.thumb : vertical.thumb
  const point = axis === 'horizontal' ? at.x : at.y
  const start = axis === 'horizontal' ? thumb.x : thumb.y
  const length = axis === 'horizontal' ? thumb.width : thumb.height
  if (point < start) return 'beforeThumb'
  return point > start + length ? 'afterThumb' : null
}

export interface HorizontalScrollExtent {
  readonly fromContentX0: number
  readonly width: number
}

export interface VerticalScrollExtent {
  readonly fromContentY0: number
  readonly height: number
}

// Spec: GR-21, FR-051
// Why: the content and the view together: after a fit the view runs past the content by the margin (S-332).
/** @purity pure */
export function horizontalScrollExtentOf(layout: LayoutInView, regions: ScreenRegions): HorizontalScrollExtent {
  const area = regions.taskGroupLanes
  const contentX0 = layout.contentX0 ?? area.x
  const left = Math.min(contentX0, area.x)
  const right = Math.max(contentX0 + layout.contentWidth, area.x + area.width)
  return { fromContentX0: contentX0 - left, width: right - left }
}

// Spec: GR-21, FR-051
// Why: the same union as the horizontal whole: a view scrolled down to the last task group runs past the content.
/** @purity pure */
export function verticalScrollExtentOf(layout: LayoutInView, regions: ScreenRegions): VerticalScrollExtent {
  const { scrollTop, contentY0 } = scrollAreaAndContentTopsOf(layout, regions)
  const top = Math.min(contentY0, scrollTop)
  const bottom = Math.max(contentY0 + layout.contentHeight, scrollTop + visibleHeightOf(layout, regions))
  return { fromContentY0: contentY0 - top, height: bottom - top }
}

/** @purity pure */
function scrollAreaAndContentTopsOf(layout: LayoutInView, regions: ScreenRegions): { readonly scrollTop: number; readonly contentY0: number } {
  const scrollTop = layout.scrollAreaY ?? regions.taskGroupLanes.y
  return { scrollTop, contentY0: layout.taskGroups.find((taskGroup) => taskGroup.isPinned !== true)?.y ?? scrollTop }
}

// Trap: (FR-098) the scrolling remainder's height; the Task Group Lanes's would grow the grip as task groups are pinned.
/** @purity pure */
function visibleHeightOf(layout: LayoutInView, regions: ScreenRegions): number {
  return Math.max(0, regions.taskGroupLanes.y + regions.taskGroupLanes.height - (layout.scrollAreaY ?? regions.taskGroupLanes.y))
}

// Spec: SC-1, FR-098
/** @purity pure */
export function scrollExtentOf(
  layout: LayoutInView,
  regions: ScreenRegions,
  whole: { readonly horizontal: HorizontalScrollExtent; readonly vertical: VerticalScrollExtent },
): ScreenViewReadings['scrollExtent'] {
  const contentX0 = layout.contentX0 ?? regions.taskGroupLanes.x
  const { scrollTop, contentY0 } = scrollAreaAndContentTopsOf(layout, regions)
  return {
    contentWidth: whole.horizontal.width,
    contentHeight: whole.vertical.height,
    visibleHeight: visibleHeightOf(layout, regions),
    offsetX: Math.max(0, regions.taskGroupLanes.x - (contentX0 - whole.horizontal.fromContentX0)),
    offsetY: Math.max(0, scrollTop - (contentY0 - whole.vertical.fromContentY0)),
  }
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_PANEL_DIVIDER_SIZES: {
  readonly 'S-134': number
} = {
  'S-134': 8,
}

// Spec: T-206
const NOT_STORED_SCROLLBAR_SIZES: {
  readonly 'S-205': number
} = {
  'S-205': 8,
}
// </generated>
