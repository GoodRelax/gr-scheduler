// File: SingleHtmlShell frame loop: keeps the vertical-zoom ceiling (FR-016) while an input leaves every band unchanged.
// @unit      UF-167  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import type { ScreenRect } from '../../entity/layout-engine/screen-regions/screen-regions'
import { settingsOf } from '../../use-case/edit-document/edit-document'
import {
  taskGroupBandCeilingOf,
  type InputContext,
} from '../../adapter/input-command-translator/input-command-translator'
import { isSameSettingsApartFrom } from './drawn-picture-hold'

// Why: verticalZoom by its ratio moves no band, the shown depth does; scrollPosition (rewritten on every
// pointer-zoom notch) moves every band alike, so no height changes.
const VERTICAL_ZOOM: ReadonlySet<string> = new Set<keyof DocumentSettings>(['verticalZoom'])

/** @purity pure */
function isSameBandSettings(a: DocumentSettings, b: DocumentSettings): boolean {
  return (
    a.verticalZoom?.automaticallyShownDepth === b.verticalZoom?.automaticallyShownDepth &&
    isSameSettingsApartFrom(a, b, VERTICAL_ZOOM)
  )
}

interface HeldCeiling {
  readonly schedule: Document['scheduleData']
  readonly settings: DocumentSettings
  readonly drawnZoomX: number
  readonly taskGroupLanes: ScreenRect
  readonly taskGroupControlsHeightPx: number | undefined
  readonly zoomMin: number
  readonly zoomMax: number
  readonly upTo: number
  readonly enough: number
  readonly ceiling: number
}

/** @purity pure */
function isSameBand(held: HeldCeiling, context: InputContext, drawnZoomX: number, upTo: number): boolean {
  const taskGroupLanes = context.regions.taskGroupLanes
  return (
    held.upTo >= upTo &&
    held.schedule === context.document.scheduleData &&
    isSameBandSettings(held.settings, settingsOf(context.document)) &&
    held.drawnZoomX === drawnZoomX &&
    held.taskGroupLanes.x === taskGroupLanes.x &&
    held.taskGroupLanes.y === taskGroupLanes.y &&
    held.taskGroupLanes.width === taskGroupLanes.width &&
    held.taskGroupLanes.height === taskGroupLanes.height &&
    held.taskGroupControlsHeightPx === context.taskGroupControlsHeightPx &&
    held.zoomMin === context.zoomMin &&
    held.zoomMax === context.zoomMax
  )
}

// Why: one zoom notch asks at the drawn zoomX and at the zoomX of each step it may take; one held
// answer was replaced by the next zoomX on every ask, so the band was solved again every frame.
const HELD_ZOOM_X_COUNT = 4

/** @purity non-pure */
export function taskGroupBandCeilingCacheOf() {
  // Trap: keyed on all the band is laid out from but the vertical zoom ratio and the scroll place; the zoomX is
  // the one the translator measures at, never the stored zoomX, which OP-10 may not draw.
  let bandCeilingsFrom: readonly HeldCeiling[] = []

  /** @purity non-pure */
  function bandCeilingFor(
    context: InputContext,
    drawnZoomX: number,
    upTo: number,
    enough: number = Number.POSITIVE_INFINITY,
  ): number {
    const held = bandCeilingsFrom.find((one) => isSameBand(one, context, drawnZoomX, upTo))
    // Why: a ceiling at or above what it was asked for is only a lower bound; asked for more, the
    // walk runs again at the held upTo, so the answer is the one an exact entry would have given.
    if (held !== undefined && (held.ceiling < held.enough || enough <= held.ceiling)) return held.ceiling
    const walkedUpTo = held !== undefined ? held.upTo : upTo
    const ceiling = taskGroupBandCeilingOf(context, walkedUpTo, enough)
    const others = bandCeilingsFrom.filter((one) => one !== held).slice(0, HELD_ZOOM_X_COUNT - 1)
    bandCeilingsFrom = [heldCeilingOf(context, drawnZoomX, walkedUpTo, enough, ceiling), ...others]
    return ceiling
  }

  return { bandCeilingFor }
}

/** @purity pure */
function heldCeilingOf(
  context: InputContext,
  drawnZoomX: number,
  upTo: number,
  enough: number,
  ceiling: number,
): HeldCeiling {
  return {
    schedule: context.document.scheduleData,
    settings: settingsOf(context.document),
    drawnZoomX,
    taskGroupLanes: context.regions.taskGroupLanes,
    taskGroupControlsHeightPx: context.taskGroupControlsHeightPx,
    zoomMin: context.zoomMin,
    zoomMax: context.zoomMax,
    upTo,
    enough,
    ceiling,
  }
}

export type TaskGroupBandCeilingCache = ReturnType<typeof taskGroupBandCeilingCacheOf>
