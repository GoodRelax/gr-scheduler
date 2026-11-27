// File: SingleHtmlShell frame loop: decides the view place (OP-10): the stored place, else the fit (FR-055) solved once and held.
// @unit      UF-161  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import { calendarDaysBetween, dayOf, textOfDay } from '../../entity/document-model/schedule/schedule'
import { dateAtX, fitZoom, timeAxisOf } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type { ScreenRegions } from '../../entity/layout-engine/screen-regions/screen-regions'
import { NOT_STORED_ZOOM_BOUNDS, listsOf, settingsOf } from '../../use-case/edit-document/edit-document'
import { NOT_STORED_ZOOM_STEP } from '../../adapter/input-command-translator/input-command-translator'
import { isSameEnvironment, readToday, type FrameEnvironment, type FrameLoopHands } from './frame-loop'

interface ViewSettings {
  readonly settings: DocumentSettings
  readonly isAtStoredZoom: boolean
}

// Spec: OP-10
export type ScrollPlace = Extract<NonNullable<DocumentSettings['scrollPosition']>, { readonly type: 'fixed' }>

type ViewPlace = Pick<DocumentSettings, 'dayWidthPx' | 'verticalZoom' | 'scrollPosition'>

// Spec: OP-10
/** @purity pure */
export function scrollPlaceOf(settings: Pick<DocumentSettings, 'scrollPosition'>): ScrollPlace | null {
  const place = settings.scrollPosition
  return place?.type === 'fixed' ? place : null
}

// Trap: input-command-translator.ts names the same half of OP-10's condition in isPlaceNamed; change both together.
// Spec: OP-10
/** @purity pure */
function storedNamesAPlace(held: Document, stored: Pick<DocumentSettings, 'scrollPosition'>): boolean {
  const place = scrollPlaceOf(stored)
  if (place === null || dayOf(place.leftEdgeDay) === null) return false
  return listsOf(held.scheduleData).taskGroups.some((one) => one.id === place.topEdgeTaskGroupId)
}

// Spec: OP-10
/** @purity pure */
function viewPlaceOf(settings: DocumentSettings): ViewPlace {
  const { dayWidthPx, verticalZoom, scrollPosition } = settings
  return {
    ...(dayWidthPx === undefined ? {} : { dayWidthPx }),
    ...(verticalZoom === undefined ? {} : { verticalZoom }),
    ...(scrollPosition === undefined ? {} : { scrollPosition }),
  }
}

// Why: of the vertical zoom the ratio alone is laid over; a shown depth the author switches meanwhile stays the stored one.
/** @purity pure */
function withViewPlace(stored: DocumentSettings, place: ViewPlace): DocumentSettings {
  const ratio = place.verticalZoom?.ratio
  const verticalZoom = ratio === undefined ? stored.verticalZoom : { ...stored.verticalZoom, ratio }
  return { ...stored, ...place, ...(verticalZoom === undefined ? {} : { verticalZoom }) }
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
  const firstTaskGroup = [...listsOf(held.scheduleData).taskGroups].sort((a, b) => (a.siblingIndex ?? 0) - (b.siblingIndex ?? 0))[0]
  return firstTaskGroup === undefined ? null : firstTaskGroup.id
}

const PERCENT_PER_WHOLE = 100

const HALF = 2

// Spec: S-534
/** @purity pure */
function startupMarginPx(): number {
  return (
    NOT_STORED_STARTUP_MARGIN_TERMS['S-134'] / HALF + NOT_STORED_STARTUP_MARGIN_TERMS['S-268'] / HALF
  )
}

// Spec: OP-10, S-534, S-177
// Why: the day under the Task Group Area's left edge and the share of a day into it, S-534 left of the first day.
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
    leftEdgeDay: first === null ? firstDay : textOfDay(first),
    leftEdgeDayOffsetPercent: 0,
    topEdgeTaskGroupId,
    topEdgeTaskGroupOffsetPercent: 0,
  }
  const axis = timeAxisOf({ ...settings, scrollPosition: atFirstDay }, regions)
  const edge = first === null ? null : dateAtX(axis, axis.originX - startupMarginPx())
  if (first === null || edge === null) return atFirstDay
  const offset = calendarDaysBetween(edge, first) - startupMarginPx() / axis.pxPerDay
  const leftEdgeDayOffsetPercent = offset > 0 && offset < 1 ? offset * PERCENT_PER_WHOLE : 0
  return { ...atFirstDay, leftEdgeDay: textOfDay(edge), leftEdgeDayOffsetPercent }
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
function writtenDocumentOf(document: Document, fromTemplate: boolean, regions: ScreenRegions | null): Document {
  if (!fromTemplate || regions === null) return document
  const settings = settingsOf(document)
  if (storedNamesAPlace(document, settings)) return document
  const place = startupTemplatePlaceOf(document, settings, regions)
  return place === null ? document : { ...document, documentSettings: { ...settings, scrollPosition: place } }
}

// Spec: OP-10, FR-055
/** @purity pure */
function viewSettings(
  held: Document,
  stored: DocumentSettings,
  regions: ScreenRegions,
  fromTemplate: boolean,
  runDay: string,
  taskGroupControlsHeightPx: number | undefined,
): ViewSettings {
  if (storedNamesAPlace(held, stored)) return { settings: stored, isAtStoredZoom: true }

  const templatePlace = fromTemplate ? startupTemplatePlaceOf(held, stored, regions) : null
  if (templatePlace !== null) return { settings: { ...stored, scrollPosition: templatePlace }, isAtStoredZoom: true }

  const pinned: DocumentSettings = { ...stored, scrollPosition: pinnedPlaceOf(held, stored, runDay) }

  const fitted = fitZoom(
    held.scheduleData,
    pinned,
    regions,
    {
      step: NOT_STORED_ZOOM_STEP['S-96'],
      min: NOT_STORED_ZOOM_BOUNDS['S-97'],
      max: NOT_STORED_ZOOM_BOUNDS['S-98'],
    },
    taskGroupControlsHeightPx,
  )
  return { settings: fittedSettingsOf(pinned, fitted), isAtStoredZoom: false }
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
    leftEdgeDay: parsed === null ? day : textOfDay(parsed),
    leftEdgeDayOffsetPercent: 0,
    topEdgeTaskGroupId: firstRowIdOf(held) ?? storedPlace?.topEdgeTaskGroupId ?? '',
    topEdgeTaskGroupOffsetPercent: 0,
  }
}

// Spec: OP-10, FR-055
// CR-851 behaviour: JDG-3667..3669 -- the fit also picks automaticallyShownDepth; a stored depth stands, else the fit's.
/** @purity pure */
function fittedSettingsOf(pinned: DocumentSettings, fitted: ReturnType<typeof fitZoom>): DocumentSettings {
  const automaticallyShownDepth = pinned.verticalZoom?.automaticallyShownDepth ?? fitted.automaticallyShownDepth
  return {
    ...pinned,
    dayWidthPx: fitted.dayWidthPx,
    verticalZoom: { ratio: fitted.verticalZoomRatio, automaticallyShownDepth },
    scrollPosition: fitted.scrollPosition,
  }
}

export type ViewPlaceHands = Pick<FrameLoopHands, 'readEnvironment'>

/** @purity non-pure */
export function heldViewPlaceOf(
  hands: ViewPlaceHands,
  startedFromTemplate: boolean | undefined,
) {
  // Why: not read off the template stamp, which the first write turns into user; the view would jump.
  let fromStartupTemplate = startedFromTemplate === true
  let regionsLastSeated: ScreenRegions | null = null
  let fitHeldForNoPlace:
    | {
        readonly environment: FrameEnvironment
        readonly place: ViewPlace
        readonly isAtStoredZoom: boolean
      }
    | null = null

  // Spec: OP-10
  /** @purity non-pure */
  function viewSettingsOnce(
    document: Document,
    stored: DocumentSettings,
    regions: ScreenRegions,
  ): ViewSettings {
    regionsLastSeated = regions
    if (storedNamesAPlace(document, stored)) {
      fitHeldForNoPlace = null
      return { settings: stored, isAtStoredZoom: true }
    }
    const taken = fitHeldForNoPlace
    if (
      taken !== null &&
      isSameEnvironment(taken.environment, hands.readEnvironment()) &&
      storedNamesAPlace(document, taken.place)
    ) {
      // Trap: the place alone is laid over; the whole held object would freeze every other
      // setting the author switches while no place is seated.
      return { settings: withViewPlace(stored, taken.place), isAtStoredZoom: taken.isAtStoredZoom }
    }
    const view = viewSettings(
      document,
      stored,
      regions,
      fromStartupTemplate,
      readToday(),
      hands.readEnvironment().taskGroupControlsHeightPx,
    )
    fitHeldForNoPlace = {
      environment: hands.readEnvironment(),
      place: viewPlaceOf(view.settings),
      isAtStoredZoom: view.isAtStoredZoom,
    }
    return view
  }

  /** @purity non-pure */
  function forgetFitForNoPlace(): void {
    fitHeldForNoPlace = null
  }

  /** @purity non-pure */
  function leaveStartupTemplate(): void {
    fromStartupTemplate = false
  }

  const documentToWrite = (document: Document): Document =>
    writtenDocumentOf(document, fromStartupTemplate, regionsLastSeated)
  return { viewSettingsOnce, documentToWrite, forgetFitForNoPlace, leaveStartupTemplate }
}

export type HeldViewPlace = ReturnType<typeof heldViewPlaceOf>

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
