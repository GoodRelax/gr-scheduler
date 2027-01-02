// File: SingleHtmlShell frame loop: reuses the drawn picture's layout and geometry while what the picture reads stays the same (table T-071a CE-1); a status date or a scroll alone does not lay it out again.
// @unit      UF-230  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import { actualToPlannedDurationPercentCounterOf } from '../../use-case/edit-document/edit-document'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import type { Selection } from '../../entity/document-model/selection/selection'
import {
  geometryInView,
  scheduleGeometryOf,
  type DrawnGeometry,
  type ParentTaskFamilies,
  type ScheduleGeometry,
} from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import {
  documentLayoutOf,
  layoutInView,
  type DocumentLayout,
  type LayoutInView,
} from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type { ScreenRegions } from '../../entity/layout-engine/screen-regions/screen-regions'
import { screenPulledGeometryOf } from '../../adapter/svg-renderer/svg-renderer'
import { settingsAtDepth } from '../../adapter/input-command-translator/input-command-translator'
import type { DelayDiagnosisDrawing } from './delay-diagnosis-hold'

type GeometryArguments = Parameters<typeof scheduleGeometryOf>

type LandedLink = Parameters<typeof geometryInView>[3]

export interface PictureInputs {
  readonly schedule: GeometryArguments[0]
  readonly settings: DocumentSettings
  readonly regions: ScreenRegions
  readonly taskGroupControlsHeightPx: number | undefined
  readonly selection: Selection
  readonly dualCursor: GeometryArguments[5]
  readonly delayDiagnosis: DelayDiagnosisDrawing | undefined
  readonly parentTaskFamilies: ParentTaskFamilies | null
  readonly shownTaskUids: ReadonlySet<number> | null
  // Why: optional, read as none when absent; the line the continuation mark landed on is drawn whole (EL-19).
  readonly landedLink?: LandedLink
}

export type DocumentLayoutInputs = Pick<PictureInputs, 'schedule' | 'settings' | 'regions' | 'taskGroupControlsHeightPx' | 'shownTaskUids'>

// Why: the layout the frame start laid out for the held wheel notches, with what it was laid out from (IMPS-2080).
export interface LentDocumentLayout {
  readonly documentLayout: DocumentLayout
  readonly laidWith: DocumentLayoutInputs
}

export interface DrawnPicture {
  readonly inputs: PictureInputs
  readonly documentLayout: DocumentLayout
  readonly layout: LayoutInView
  readonly scheduleGeometry: ScheduleGeometry
  readonly geometry: DrawnGeometry
}

/** @purity pure */
export function isSameRecord(
  a: object,
  b: object,
  isSame: (x: unknown, y: unknown, key: string) => boolean = Object.is,
): boolean {
  if (a === b) return true
  const right = b as Readonly<Record<string, unknown>>
  const fields = Object.entries(a)
  if (fields.length !== Object.keys(right).length) return false
  return fields.every(([key, value]) => Object.hasOwn(right, key) && isSame(value, right[key], key))
}

// Trap: plain data only (JSON values); a Map or a Set reads as the same whatever it holds.
/** @purity pure */
export function isSameData(x: unknown, y: unknown): boolean {
  if (Object.is(x, y)) return true
  if (typeof x !== 'object' || typeof y !== 'object' || x === null || y === null) return false
  return Array.isArray(x) === Array.isArray(y) && isSameRecord(x, y, isSameData)
}

const NO_FIELD_BUT_THE_VIEW_PLACE: ReadonlySet<string> = new Set<keyof DocumentSettings>()

// Trap: the settings compare as data, apart from the view place (S-77, S-78) and what a caller also leaves out.
/** @purity pure */
export function isSameSettingsApartFrom(
  a: DocumentSettings,
  b: DocumentSettings,
  alsoApart: ReadonlySet<string> = NO_FIELD_BUT_THE_VIEW_PLACE,
): boolean {
  return isSameRecord(a, b, (x, y, key) => key === 'scrollPosition' || alsoApart.has(key) || isSameData(x, y))
}

/** @purity pure */
export function isSameScreenRegions(a: ScreenRegions, b: ScreenRegions): boolean {
  return isSameRecord(a, b, (x, y) => isSameRecord(x as object, y as object))
}

// Spec: FR-046, GR-16
// Why: a Status Line drag writes only statusDate, which no layout reads; a new layout re-asks the zoom ends.
/** @purity pure */
function isSameScheduleApartFromStatusDate(a: Document['scheduleData'], b: Document['scheduleData']): boolean {
  return isSameRecord(a, b, (x, y, key) =>
    key === 'project'
      ? isSameRecord(x as object, y as object, (p, q, field) => field === 'statusDate' || Object.is(p, q))
      : Object.is(x, y))
}

// Spec: CE-1, TD-6
/** @purity pure */
function isSameLayoutSettings(previous: DocumentLayoutInputs, current: DocumentLayoutInputs): boolean {
  if (isSameSettingsApartFrom(previous.settings, current.settings)) return true
  const depth = previous.settings.verticalZoom?.automaticallyShownDepth
  const nextDepth = current.settings.verticalZoom?.automaticallyShownDepth
  if (depth === undefined || nextDepth === undefined || depth === nextDepth) return false
  return isSameSettingsApartFrom(previous.settings, settingsAtDepth(current.settings, depth)) &&
    previous.schedule.taskGroups?.every(group => group.showMode === 'shown') === true
}

// Spec: LC-3, CE-1, CA-2, IMPS-2051
// Why: the view place (S-77, S-78) is not read by the layout; a scroll or a pan alone keeps the laid-out document.
/** @purity pure */
export function isSameDocumentLayoutInputs(a: DocumentLayoutInputs, b: DocumentLayoutInputs): boolean {
  return (
    a.shownTaskUids === b.shownTaskUids &&
    a.taskGroupControlsHeightPx === b.taskGroupControlsHeightPx &&
    isSameScheduleApartFromStatusDate(a.schedule, b.schedule) &&
    isSameLayoutSettings(a, b) &&
    isSameScreenRegions(a.regions, b.regions)
  )
}

/** @purity pure */
function isSameViewPlace(a: DocumentSettings['scrollPosition'], b: DocumentSettings['scrollPosition']): boolean {
  return a === b || (a !== undefined && b !== undefined && isSameRecord(a, b))
}

// Spec: CE-1, CA-4, IMPS-2051, IMPS-2073
/** @purity pure */
function isSameShapeInputs(a: PictureInputs, b: PictureInputs): boolean {
  return (
    a.schedule === b.schedule &&
    a.selection === b.selection &&
    a.dualCursor === b.dualCursor &&
    a.delayDiagnosis === b.delayDiagnosis &&
    a.parentTaskFamilies === b.parentTaskFamilies &&
    isSameDocumentLayoutInputs(a, b)
  )
}

/** @purity pure */
function isSameLandedLink(a: LandedLink | undefined, b: LandedLink | undefined): boolean {
  return (a ?? null) === (b ?? null) || (a !== undefined && b !== undefined && a !== null && b !== null && isSameRecord(a, b))
}

/** @purity pure */
export function isSamePictureInputs(a: PictureInputs, b: PictureInputs): boolean {
  return isSameShapeInputs(a, b) && isSameViewPlace(a.settings.scrollPosition, b.settings.scrollPosition) && isSameLandedLink(a.landedLink, b.landedLink)
}

/** @purity pure */
function documentLayoutFor(inputs: PictureInputs, lent: LentDocumentLayout | null): DocumentLayout {
  if (lent !== null && isSameDocumentLayoutInputs(lent.laidWith, inputs)) return lent.documentLayout
  return documentLayoutOf(inputs.schedule, inputs.settings, inputs.regions, undefined, inputs.taskGroupControlsHeightPx, inputs.shownTaskUids,
                          actualToPlannedDurationPercentCounterOf(inputs.schedule))
}

// Spec: CE-1, CA-2, CA-4, IMPS-2051, IMPS-2073, IMPS-2077, IMPS-2038, IMPS-2072, IMPS-2080
// Why: the same objects come back while no input moved; the layout and the shapes are kept or remade together (CA-4).
/** @purity pure */
function drawnPictureOf(held: DrawnPicture | null, inputs: PictureInputs, lent: LentDocumentLayout | null): DrawnPicture {
  if (held !== null && isSamePictureInputs(held.inputs, inputs)) return held
  const { schedule, settings, regions } = inputs
  const isDocumentKept = held !== null && isSameDocumentLayoutInputs(held.inputs, inputs)
  const documentLayout = isDocumentKept ? held.documentLayout : documentLayoutFor(inputs, lent)
  const layout = isDocumentKept && isSameViewPlace(held.inputs.settings.scrollPosition, settings.scrollPosition)
    ? held.layout
    : layoutInView(documentLayout, settings, regions)
  const scheduleGeometry = isDocumentKept && isSameShapeInputs(held.inputs, inputs)
    ? held.scheduleGeometry
    : scheduleGeometryOf(
      schedule, settings, documentLayout.laidOut, regions, inputs.selection, inputs.dualCursor, inputs.delayDiagnosis,
      inputs.parentTaskFamilies,
    )
  const geometry = screenPulledGeometryOf(geometryInView(scheduleGeometry, layout, regions, inputs.landedLink ?? null), layout, regions)
  return { inputs, documentLayout, layout, scheduleGeometry, geometry }
}

/** @purity non-pure */
export function drawnPictureHoldOf() {
  let drawnPicture: DrawnPicture | null = null
  return /** @purity non-pure */ function drawnPictureAt(inputs: PictureInputs, lent: LentDocumentLayout | null = null): DrawnPicture {
    drawnPicture = drawnPictureOf(drawnPicture, inputs, lent)
    return drawnPicture
  }
}
