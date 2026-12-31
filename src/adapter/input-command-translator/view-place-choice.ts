// File: InputCommandTranslator: decides the view place (OP-10): the place a stored one names, the startup template's place, and the fit (FR-055).
// @unit      UF-286  (docs/spec/05-07-design.md, table T-075)
// @component InputCommandTranslator, layer Adapter (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import { automaticallyShownDepthOf, type DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import { calendarDaysBetween, dateTextOf, dayOf, taskGroupRankById } from '../../entity/document-model/schedule/schedule'
import { dateAtX, fitZoom, timeAxisOf } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type { ScreenRegions } from '../../entity/layout-engine/screen-regions/screen-regions'
import { NOT_STORED_ZOOM_BOUNDS, actualToPlannedDurationPercentCounterOf, listsOf, settingsOf } from '../../use-case/edit-document/edit-document'
import { isPlaceNamed } from '../../use-case/show-range/show-range'
import { NOT_STORED_ZOOM_STEP, type InputContext } from './input-command-translator'
import { settingsAtDepth } from './zoom-and-fit'

export interface ViewSettings {
  readonly settings: DocumentSettings
  readonly isAtStoredZoom: boolean
}

// Spec: OP-10
export type ScrollPlace = Extract<NonNullable<DocumentSettings['scrollPosition']>, { readonly type: 'fixed' }>

export type ViewPlace = Pick<DocumentSettings, 'dayWidthPx' | 'verticalZoom' | 'scrollPosition'>

/** @purity pure */
export function zoomStepAndBounds(): Pick<InputContext, 'zoomStep' | 'zoomMin' | 'zoomMax'> {
  return { zoomStep: NOT_STORED_ZOOM_STEP['S-96'], zoomMin: NOT_STORED_ZOOM_BOUNDS['S-97'], zoomMax: NOT_STORED_ZOOM_BOUNDS['S-98'] }
}

// Spec: OP-10
/** @purity pure */
export function scrollPlaceOf(settings: Pick<DocumentSettings, 'scrollPosition'>): ScrollPlace | null {
  const place = settings.scrollPosition
  return place?.type === 'fixed' ? place : null
}

// Spec: OP-10
/** @purity pure */
export function storedNamesAPlace(held: Document, stored: Pick<DocumentSettings, 'scrollPosition'>): boolean {
  const place = scrollPlaceOf(stored)
  if (place === null || dayOf(place.leftEdgeDay) === null) return false
  return isPlaceNamed(held.scheduleData, place.leftEdgeDay, place.topEdgeTaskGroupId)
}

// Spec: OP-10, IMPS-954
/** @purity pure */
export function viewPlaceOf(settings: DocumentSettings): ViewPlace {
  const { dayWidthPx, verticalZoom, scrollPosition } = settings
  return {
    ...(dayWidthPx === undefined ? {} : { dayWidthPx }),
    ...(verticalZoom === undefined ? {} : { verticalZoom }),
    ...(scrollPosition === undefined ? {} : { scrollPosition }),
  }
}

// Why: the held depth is laid over the stored one it was solved against (OP-10); a depth written since then stands.
/** @purity pure */
export function placedSettingsOf(stored: DocumentSettings, place: ViewPlace, storedDepthAtFit: number | null): DocumentSettings {
  const ratio = place.verticalZoom?.ratio
  const verticalZoom = ratio === undefined ? stored.verticalZoom : { ...stored.verticalZoom, ratio }
  const placed = { ...stored, ...place, ...(verticalZoom === undefined ? {} : { verticalZoom }) }
  const depth = place.verticalZoom?.automaticallyShownDepth
  if (depth === undefined) return placed
  const storedDepth = automaticallyShownDepthOf(stored)
  return storedDepth === null || storedDepth === storedDepthAtFit ? settingsAtDepth(placed, depth) : placed
}

/** @purity pure */
export function withDepthUnderStored(settings: DocumentSettings, depth: number): DocumentSettings {
  if (automaticallyShownDepthOf(settings) !== null) return settings
  return settingsAtDepth(settings, depth)
}

/** @purity pure */
export function withShownDepth(document: Document, depth: number | null): Document {
  if (depth === null || automaticallyShownDepthOf(settingsOf(document)) !== null) return document
  return { ...document, documentSettings: withDepthUnderStored(settingsOf(document), depth) }
}

/** @purity pure */
function firstCoveredDayOf(held: Document): string | null {
  const covered = listsOf(held.scheduleData).tasks
    .flatMap((one) => [one.start, one.actualStart])
    .filter((one): one is string => one !== undefined)
    .sort()
  return covered[0] ?? null
}

/** @purity pure */
export function firstRowIdOf(held: Document): string | null {
  for (const [id, rank] of taskGroupRankById(listsOf(held.scheduleData).taskGroups)) if (rank === 0) return id
  return null
}

const PERCENT_PER_WHOLE = 100

const HALF = 2

/** @purity pure */
function startupMarginPx(): number {
  return (
    NOT_STORED_STARTUP_MARGIN_TERMS['S-134'] / HALF + NOT_STORED_STARTUP_MARGIN_TERMS['S-268'] / HALF
  )
}

// Spec: OP-10, S-534, S-177
// Why: the day under the Task Group Lanes's left edge and the share of a day into it, S-534 left of the first day.
/** @purity pure */
function placeLeftOfFirstDay(
  firstDay: string,
  topEdgeTaskGroupId: string,
  settings: DocumentSettings,
  regions: ScreenRegions,
): ScrollPlace {
  const first = dayOf(firstDay)
  const atFirstDay: ScrollPlace = {
    type: 'fixed',
    leftEdgeDay: first === null ? firstDay : dateTextOf(first),
    leftEdgeDayOffsetPercent: 0,
    topEdgeTaskGroupId,
    topEdgeTaskGroupOffsetPercent: 0,
  }
  const axis = timeAxisOf({ ...settings, scrollPosition: atFirstDay }, regions)
  const edge = first === null ? null : dateAtX(axis, axis.originX - startupMarginPx())
  if (first === null || edge === null) return atFirstDay
  const offset = calendarDaysBetween(edge, first) - startupMarginPx() / axis.pxPerDay
  const leftEdgeDayOffsetPercent = offset > 0 && offset < 1 ? offset * PERCENT_PER_WHOLE : 0
  return { ...atFirstDay, leftEdgeDay: dateTextOf(edge), leftEdgeDayOffsetPercent }
}

// Spec: OP-10, FR-024
/** @purity pure */
function startupTemplatePlaceOf(
  held: Document,
  settings: DocumentSettings,
  regions: ScreenRegions,
): ScrollPlace | null {
  const firstDay = firstCoveredDayOf(held)
  const firstRowId = firstRowIdOf(held)
  if (firstDay === null || firstRowId === null) return null
  return placeLeftOfFirstDay(firstDay, firstRowId, settings, regions)
}

// Why: OP-10 puts the place on the written document alone; the open one keeps its null place.
/** @purity pure */
export function writtenDocumentOf(document: Document, isFromTemplate: boolean, regions: ScreenRegions | null): Document {
  if (!isFromTemplate || regions === null) return document
  const settings = settingsOf(document)
  if (storedNamesAPlace(document, settings)) return document
  const place = startupTemplatePlaceOf(document, settings, regions)
  return place === null ? document : { ...document, documentSettings: { ...settings, scrollPosition: place } }
}

// Spec: OP-10, FR-055
/** @purity pure */
export function viewSettings(
  held: Document,
  stored: DocumentSettings,
  regions: ScreenRegions,
  isFromTemplate: boolean,
  runDay: string,
  taskGroupControlsHeightPx: number | undefined,
  fitBounds: Parameters<typeof fitZoom>[3],
): ViewSettings {
  if (storedNamesAPlace(held, stored)) return { settings: stored, isAtStoredZoom: true }

  const templatePlace = isFromTemplate ? startupTemplatePlaceOf(held, stored, regions) : null
  if (templatePlace !== null) return { settings: { ...stored, scrollPosition: templatePlace }, isAtStoredZoom: true }

  const pinned: DocumentSettings = { ...stored, scrollPosition: pinnedPlaceOf(held, stored, runDay) }

  const fitted = fitZoom(held.scheduleData, pinned, regions, fitBounds, taskGroupControlsHeightPx, null,
                         actualToPlannedDurationPercentCounterOf(held.scheduleData))
  return { settings: fittedSettingsOf(pinned, fitted), isAtStoredZoom: false }
}

/** @purity pure */
export function fitDepthOf(
  held: Document,
  stored: DocumentSettings,
  regions: ScreenRegions,
  taskGroupControlsHeightPx: number | undefined,
  fitBounds: Parameters<typeof fitZoom>[3],
): number {
  return fitZoom(held.scheduleData, stored, regions, fitBounds, taskGroupControlsHeightPx, null,
                 actualToPlannedDurationPercentCounterOf(held.scheduleData)).automaticallyShownDepth
}

// Spec: OP-10
// Trap: never without a day; dateAtX answers null without an origin day and OP-10 would ask again forever.
/** @purity pure */
function pinnedPlaceOf(held: Document, stored: DocumentSettings, runDay: string): ScrollPlace {
  const storedPlace = scrollPlaceOf(stored)
  const day = firstCoveredDayOf(held) ?? storedPlace?.leftEdgeDay ?? runDay
  const parsed = dayOf(day)
  return {
    type: 'fixed',
    leftEdgeDay: parsed === null ? day : dateTextOf(parsed),
    leftEdgeDayOffsetPercent: 0,
    topEdgeTaskGroupId: firstRowIdOf(held) ?? storedPlace?.topEdgeTaskGroupId ?? '',
    topEdgeTaskGroupOffsetPercent: 0,
  }
}

// Spec: OP-10, FR-055, IMPS-808, S-629
// Why: the fit fits the height by the depth it picks (IMPS-808), so OP-10 draws that depth over a stored one too.
/** @purity pure */
function fittedSettingsOf(pinned: DocumentSettings, fitted: ReturnType<typeof fitZoom>): DocumentSettings {
  return {
    ...pinned,
    dayWidthPx: fitted.dayWidthPx,
    verticalZoom: { ratio: fitted.verticalZoomRatio, automaticallyShownDepth: fitted.automaticallyShownDepth },
    scrollPosition: fitted.scrollPosition,
  }
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_STARTUP_MARGIN_TERMS: {
  readonly 'S-134': number
  readonly 'S-268': number
} = {
  'S-134': 8,
  'S-268': 8,
}
// </generated>
