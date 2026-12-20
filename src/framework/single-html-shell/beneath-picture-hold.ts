// File: SingleHtmlShell: holds the picture beneath's pieces with their anchor while what they read is the same (table T-071a CE-5, IMPS-2082).
// @unit      UF-206  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import type { ScheduleData } from '../../entity/document-model/schedule/schedule'
import type { Selection } from '../../entity/document-model/selection/selection'
import type { ScheduleGeometry } from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import type { DocumentLayout } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type { ScreenRegions } from '../../entity/layout-engine/screen-regions/screen-regions'
import {
  beneathPictureFromSchedule,
  beneathPictureShiftOf,
  beneathPointerReadingOf,
  type BeneathPicture,
  type PictureShift,
  type svgFromSchedule,
  type ViewerValues,
} from '../../adapter/svg-renderer/svg-renderer'
import { isSameData, isSameRecord, isSameScreenRegions, isSameSettingsApartFrom } from './drawn-picture-hold'

type SvgInputs = Parameters<typeof svgFromSchedule>

// Why: the laid-out document and its shapes, held by CE-1 across a scroll; the pieces read them, not the view's copies.
export interface HeldShapes {
  readonly documentLayout: DocumentLayout
  readonly scheduleGeometry: ScheduleGeometry
}

// Why: what the still pieces read; the view place, the frame's lines and the pointer's guide are left out (IMPS-2053).
interface StillKey {
  readonly schedule: ScheduleData
  readonly shapes: HeldShapes
  readonly selection: Selection
  readonly viewer: { readonly [Read in 'themePreference' | 'guideCursorMode' | 'currentLandingMarkDisplayState']: ViewerValues[Read] }
  readonly watermark: SvgInputs[12]
  readonly weekdayWords: SvgInputs[9]
  readonly settings: DocumentSettings
  readonly regions: ScreenRegions
  readonly hovered: { readonly pointerOnDummyTaskUid: number | null; readonly pointerOnMarkerTaskUid: number | null }
}

interface FrameKey {
  readonly layout: SvgInputs[2]
  readonly geometry: SvgInputs[3]
  readonly tentativeLink: SvgInputs[13]
  readonly follow: SvgInputs[8]
  readonly guide: { readonly x: number; readonly y: number } | null
}

interface HeldBeneathPicture {
  readonly still: StillKey
  readonly frame: FrameKey
  readonly picture: BeneathPicture
  readonly shift: PictureShift
}

export interface ShownBeneathPicture {
  readonly picture: BeneathPicture
  readonly shift: PictureShift
}

// Trap: no pointer field: the pointer moves every frame of a Range Selection, so a key holding it never hits (CE-5).
/** @purity pure */
function keysOf(shapes: HeldShapes, inputs: SvgInputs): { readonly still: StillKey; readonly frame: FrameKey } {
  const [schedule, settings, layout, geometry, regions, selection, , viewer, follow, weekdayWords, pointer, hovered,
    watermark, tentativeLink] = inputs
  const { themePreference, guideCursorMode, currentLandingMarkDisplayState } = viewer
  const reading = beneathPointerReadingOf(regions, viewer, pointer ?? null, hovered ?? null)
  return {
    still: {
      schedule, shapes, selection, watermark, weekdayWords, settings, regions,
      viewer: { themePreference, guideCursorMode, currentLandingMarkDisplayState },
      hovered: { pointerOnDummyTaskUid: reading.pointerOnDummyTaskUid, pointerOnMarkerTaskUid: reading.pointerOnMarkerTaskUid },
    },
    frame: { layout, geometry, tentativeLink, follow, guide: reading.guideCursorPoint },
  }
}

const ZOOM_SETTINGS: ReadonlySet<string> = new Set<keyof DocumentSettings>(['dayWidthPx', 'verticalZoom'])

// Why: settings compare as data; a zoom (S-75, S-76) is no read, beneathPictureShiftOf judges it (IMPS-2082, trigger 2).
// Trap: the view place (S-77, S-78) is no key: the still pieces are moved to it (IMPS-2053).
/** @purity pure */
function stillChangeOf(held: StillKey, now: StillKey): 'none' | 'zoom' | 'reads' {
  const isSameShapes = held.shapes.documentLayout === now.shapes.documentLayout && held.shapes.scheduleGeometry === now.shapes.scheduleGeometry
  const isSameZoom = isSameRecord(held.settings, now.settings, (x, y, key) => !ZOOM_SETTINGS.has(key) || isSameData(x, y))
  const isSameReads = (
    held.schedule === now.schedule &&
    held.selection === now.selection &&
    isSameRecord(held.viewer, now.viewer, isSameData) &&
    isSameData(held.watermark, now.watermark) &&
    isSameData(held.weekdayWords, now.weekdayWords) &&
    isSameSettingsApartFrom(held.settings, now.settings, ZOOM_SETTINGS) &&
    isSameScreenRegions(held.regions, now.regions) &&
    isSameData(held.hovered, now.hovered)
  )
  if (!isSameReads) return 'reads'
  if (isSameZoom && isSameShapes) return 'none'
  return isSameZoom ? 'reads' : 'zoom'
}

/** @purity pure */
function isSameFrameKey(held: FrameKey, now: FrameKey): boolean {
  return (
    held.layout === now.layout &&
    held.geometry === now.geometry &&
    held.tentativeLink === now.tentativeLink &&
    isSameData(held.follow, now.follow) &&
    isSameData(held.guide, now.guide)
  )
}

// Spec: CE-5, IMPS-2082, IF-1, IMPS-2053, IMPS-2054, FR-080
// Why: the still key judges trigger 1 (what the picture reads); beneathPictureShiftOf judges trigger 2 (IMPS-2082, PI-19).
/** @purity non-pure */
export function beneathPictureHoldOf(): (shapes: HeldShapes, ...inputs: SvgInputs) => ShownBeneathPicture {
  let held: HeldBeneathPicture | null = null
  return /** @purity non-pure */ (shapes, ...inputs) => {
    const keys = keysOf(shapes, inputs)
    const change = held === null ? 'reads' : stillChangeOf(held.still, keys.still)
    if (held !== null && change === 'none' && isSameFrameKey(held.frame, keys.frame)) return held
    // Trap: a zoom that leaves the scale as it was is held as a read, so the pieces are never moved stale.
    const isZoomRebuilt = change === 'zoom' && held !== null && beneathPictureShiftOf(held.picture, inputs[2]) === null
    const kept = held !== null && (change === 'none' || isZoomRebuilt) ? held.picture : null
    const picture = beneathPictureFromSchedule(inputs, kept)
    const shift = beneathPictureShiftOf(picture, inputs[2]) ?? { x: 0, y: 0 }
    held = { ...keys, picture, shift }
    return held
  }
}
