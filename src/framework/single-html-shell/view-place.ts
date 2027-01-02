// File: SingleHtmlShell frame loop: holds the view place (OP-10) UF-286 decides: the stored place, else the fit (FR-055) solved once.
// @unit      UF-161  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import { automaticallyShownDepthOf, type DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import { taskGroupDepthOf } from '../../entity/document-model/schedule/schedule'
import type { ScreenRegions } from '../../entity/layout-engine/screen-regions/screen-regions'
import {
  fitDepthOf,
  placedSettingsOf,
  storedNamesAPlace,
  viewPlaceOf,
  viewSettings,
  withDepthUnderStored,
  withShownDepth,
  writtenDocumentOf,
  zoomStepAndBounds,
  type ViewPlace,
  type ViewSettings,
} from '../../adapter/input-command-translator/input-command-translator'
import type { FrameEnvironment, FrameLoopHands } from './frame-loop'
import { isSameEnvironment } from './frame-run'
import { isSameData } from './drawn-picture-hold'
import { readToday } from './clock-readers'

export {
  firstRowIdOf,
  scrollPlaceOf,
  zoomStepAndBounds,
} from '../../adapter/input-command-translator/input-command-translator'
export type { ScrollPlace } from '../../adapter/input-command-translator/input-command-translator'

const NOT_STORED_ZOOM = zoomStepAndBounds()

const NOT_STORED_FIT_BOUNDS = { step: NOT_STORED_ZOOM.zoomStep, min: NOT_STORED_ZOOM.zoomMin, max: NOT_STORED_ZOOM.zoomMax }

// Spec: CE-3, OP-10
// Why: the values shown last come back as the same object (a new one each frame missed every hold downstream).
/** @purity pure */
function withViewPlace(
  stored: DocumentSettings,
  place: ViewPlace,
  storedDepthAtFit: number | null,
  previous: DocumentSettings,
): DocumentSettings {
  const placed = placedSettingsOf(stored, place, storedDepthAtFit)
  return isSameData(previous, placed) ? previous : placed
}

export type ViewPlaceHands = Pick<FrameLoopHands, 'readEnvironment'>

// Spec: CE-3, OP-10
/** @purity pure */
function depthAfterFit(document: Document, chosen: number | null, fitted: number): number {
  if (chosen === null || chosen <= fitted) return fitted
  const taskGroups = document.scheduleData.taskGroups ?? []
  const byId = new Map(taskGroups.map(taskGroup => [taskGroup.id, taskGroup]))
  return taskGroups.some(taskGroup => taskGroupDepthOf(byId, taskGroup) > fitted) ? fitted : chosen
}

// Why: a document holding no depth draws the one the last fit chose (JDG-3669), so the first scroll moves no row in or out;
// a deeper earlier one stays while it draws the same rows, for an undo. A GRS JSON written of it carries it.
/** @purity non-pure */
function shownDepthHoldOf(hands: ViewPlaceHands) {
  let chosenDepth: number | null = null
  let lastShownDepth: number | null = null
  // Trap: one settings object per unchanged input; a new one each frame misses the layout and beneath holds (CE-3).
  let deepened: { readonly from: DocumentSettings; readonly depth: number; readonly to: DocumentSettings } | null = null
  return {
    /** @purity non-pure */
    seen(document: Document, regions: ScreenRegions, view: ViewSettings): ViewSettings {
      lastShownDepth = automaticallyShownDepthOf(view.settings)
      if (lastShownDepth !== null && !view.isAtStoredZoom && automaticallyShownDepthOf(document.documentSettings ?? {}) === null) {
        chosenDepth = depthAfterFit(document, chosenDepth, lastShownDepth)
      }
      if (lastShownDepth !== null) return view
      chosenDepth ??= fitDepthOf(document, view.settings, regions, hands.readEnvironment().taskGroupControlsHeightPx, NOT_STORED_FIT_BOUNDS)
      lastShownDepth = chosenDepth
      if (deepened?.from !== view.settings || deepened.depth !== chosenDepth) {
        deepened = { from: view.settings, depth: chosenDepth, to: withDepthUnderStored(view.settings, chosenDepth) }
      }
      return { ...view, settings: deepened.to }
    },
    /** @purity non-pure */
    forget(): void {
      chosenDepth = null
    },
    /** @purity non-pure */
    asShown: (document: Document): Document => withShownDepth(document, lastShownDepth),
  }
}

interface HeldFit {
  readonly environment: FrameEnvironment
  readonly place: ViewPlace
  readonly isAtStoredZoom: boolean
  readonly storedDepth: number | null
  readonly shown: DocumentSettings
}

/** @purity pure */
function heldFitViewOf(taken: HeldFit, document: Document, stored: DocumentSettings, environment: FrameEnvironment): ViewSettings | null {
  if (!isSameEnvironment(taken.environment, environment) || !storedNamesAPlace(document, taken.place)) return null
  // Trap: the place alone is laid over; the whole held object would freeze every other
  // setting the author switches while no place is seated.
  return { settings: withViewPlace(stored, taken.place, taken.storedDepth, taken.shown), isAtStoredZoom: taken.isAtStoredZoom }
}

// Spec: OP-10
/** @purity semi-pure-mutable */
function freshFitOf(hands: ViewPlaceHands, document: Document, stored: DocumentSettings, regions: ScreenRegions, fromStartupTemplate: boolean): HeldFit {
  const environment = hands.readEnvironment()
  const view = viewSettings(
    document, stored, regions, fromStartupTemplate, readToday(), environment.taskGroupControlsHeightPx, NOT_STORED_FIT_BOUNDS,
  )
  return { environment, place: viewPlaceOf(view.settings), isAtStoredZoom: view.isAtStoredZoom, storedDepth: automaticallyShownDepthOf(stored), shown: view.settings }
}

// Spec: OP-21, OP-10
/** @purity pure */
function fitDrawnPlace(taken: HeldFit | null, document: Document): ViewPlace | null {
  if (taken === null || taken.isAtStoredZoom || storedNamesAPlace(document, document.documentSettings ?? {})) return null
  return taken.place
}

/** @purity non-pure */
export function heldViewPlaceOf(
  hands: ViewPlaceHands,
  isStartedFromTemplate: boolean | undefined,
) {
  // Why: not read off the template stamp, which the first write turns into user; the view would jump.
  let fromStartupTemplate = isStartedFromTemplate === true
  let regionsLastSeated: ScreenRegions | null = null
  let fitHeldForNoPlace: HeldFit | null = null

  const shownDepths = shownDepthHoldOf(hands)

  /** @purity non-pure */
  function placedViewOf(document: Document, stored: DocumentSettings, regions: ScreenRegions): ViewSettings {
    regionsLastSeated = regions
    if (storedNamesAPlace(document, stored)) {
      fitHeldForNoPlace = null
      return { settings: stored, isAtStoredZoom: true }
    }
    const taken = fitHeldForNoPlace
    const heldView = taken === null ? null : heldFitViewOf(taken, document, stored, hands.readEnvironment())
    if (taken !== null && heldView !== null) {
      fitHeldForNoPlace = { ...taken, shown: heldView.settings }
      return heldView
    }
    const fresh = freshFitOf(hands, document, stored, regions, fromStartupTemplate)
    fitHeldForNoPlace = fresh
    return { settings: fresh.shown, isAtStoredZoom: fresh.isAtStoredZoom }
  }

  /** @purity non-pure */
  const viewSettingsOnce = (document: Document, stored: DocumentSettings, regions: ScreenRegions): ViewSettings =>
    shownDepths.seen(document, regions, placedViewOf(document, stored, regions))

  /** @purity non-pure */
  function forgetFitForNoPlace(): void {
    fitHeldForNoPlace = null
    shownDepths.forget()
  }

  /** @purity non-pure */
  function leaveStartupTemplate(): void {
    fromStartupTemplate = false
  }

  /** @purity semi-pure-mutable */
  const fitDrawnPlaceOf = (document: Document): ViewPlace | null => fitDrawnPlace(fitHeldForNoPlace, document)

  const documentToWrite = (document: Document): Document =>
    shownDepths.asShown(writtenDocumentOf(document, fromStartupTemplate, regionsLastSeated))
  const documentAsShown = shownDepths.asShown
  return { viewSettingsOnce, documentToWrite, documentAsShown, forgetFitForNoPlace, leaveStartupTemplate, fitDrawnPlaceOf }
}

export type HeldViewPlace = ReturnType<typeof heldViewPlaceOf>
