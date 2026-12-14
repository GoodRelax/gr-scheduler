// File: SingleHtmlShell: holds the picture beneath's pieces with their anchor while what they read is the same (table T-071 CA-1, carry-over 3).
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
import { isSameRecord, isSameScreenRegions } from './drawn-picture-hold'

type SvgInputs = Parameters<typeof svgFromSchedule>

/** @purity pure */
function isSameData(x: unknown, y: unknown): boolean {
  if (Object.is(x, y)) return true
  if (typeof x !== 'object' || typeof y !== 'object' || x === null || y === null) return false
  return Array.isArray(x) === Array.isArray(y) && isSameRecord(x, y, isSameData)
}

// Why: the laid-out document and its shapes, held by CA-1 across a scroll; the pieces read them, not the view's copies.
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

// Trap: no pointer field: the pointer moves every frame of a Range Selection, so a key holding it never hits (CA-1).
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

// Why: settings and small values are new objects each frame, so they compare as data.
// Trap: the view place (S-77, S-78) is no key: the still pieces are moved to it (IMPS-2053).
/** @purity pure */
function isSameStillKey(held: StillKey, now: StillKey): boolean {
  return (
    held.schedule === now.schedule &&
    held.shapes.documentLayout === now.shapes.documentLayout &&
    held.shapes.scheduleGeometry === now.shapes.scheduleGeometry &&
    held.selection === now.selection &&
    isSameRecord(held.viewer, now.viewer, isSameData) &&
    isSameData(held.watermark, now.watermark) &&
    isSameData(held.weekdayWords, now.weekdayWords) &&
    isSameRecord(held.settings, now.settings, (x, y, key) => key === 'scrollPosition' || isSameData(x, y)) &&
    isSameScreenRegions(held.regions, now.regions) &&
    isSameData(held.hovered, now.hovered)
  )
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

// Spec: CA-1, IF-1, IMPS-2053, IMPS-2054, FR-080
// Why: the pieces are kept while the still key holds; beneathPictureShiftOf alone judges a rebuild (PI-19).
/** @purity non-pure */
export function beneathPictureHoldOf(): (shapes: HeldShapes, ...inputs: SvgInputs) => ShownBeneathPicture {
  let held: HeldBeneathPicture | null = null
  return /** @purity non-pure */ (shapes, ...inputs) => {
    const keys = keysOf(shapes, inputs)
    const isStillKept = held !== null && isSameStillKey(held.still, keys.still)
    if (held !== null && isStillKept && isSameFrameKey(held.frame, keys.frame)) return held
    // Why: only a scroll or a pan keeps the still key; its rebuild builds past the drawn range, any other on it (IMPS-2053).
    const picture = beneathPictureFromSchedule(inputs, isStillKept && held !== null ? held.picture : null)
    const shift = beneathPictureShiftOf(picture, inputs[2], inputs[4]) ?? { x: 0, y: 0 }
    held = { ...keys, picture, shift }
    return held
  }
}
