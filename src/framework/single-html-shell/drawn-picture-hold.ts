// File: SingleHtmlShell frame loop: reuses the drawn picture's layout and geometry while what the picture reads stays the same (table T-071 CA-1); a status date alone does not lay it out again.
// @unit      UF-230  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import type { Selection } from '../../entity/document-model/selection/selection'
import {
  geometryFromLayout,
  type ParentTaskFamilies,
  type ScheduleGeometry,
} from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import { layoutFromSchedule, type ScheduleLayout } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type { ScreenRegions } from '../../entity/layout-engine/screen-regions/screen-regions'
import { screenPulledGeometryOf } from '../../adapter/svg-renderer/svg-renderer'
import type { DelayDiagnosticsDrawing } from './delay-diagnostics-hold'

type GeometryArguments = Parameters<typeof geometryFromLayout>

export interface PictureInputs {
  readonly schedule: GeometryArguments[0]
  readonly settings: DocumentSettings
  readonly regions: ScreenRegions
  readonly taskGroupControlsHeightPx: number | undefined
  readonly selection: Selection
  readonly dualCursor: GeometryArguments[5]
  readonly delayDiagnostics: DelayDiagnosticsDrawing | undefined
  readonly parentTaskFamilies: ParentTaskFamilies | null
  readonly shownTaskUids: ReadonlySet<number> | null
}

export interface DrawnPicture {
  readonly inputs: PictureInputs
  readonly layout: ScheduleLayout
  readonly geometry: ScheduleGeometry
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

// Trap: the settings and the regions are new objects on every frame; compared by identity, nothing is ever held.
/** @purity pure */
export function isSameLayoutInputs(a: PictureInputs, b: PictureInputs): boolean {
  return (
    a.shownTaskUids === b.shownTaskUids &&
    a.taskGroupControlsHeightPx === b.taskGroupControlsHeightPx &&
    isSameScheduleApartFromStatusDate(a.schedule, b.schedule) &&
    isSameRecord(a.settings, b.settings) &&
    isSameScreenRegions(a.regions, b.regions)
  )
}

/** @purity pure */
export function isSamePictureInputs(a: PictureInputs, b: PictureInputs): boolean {
  return (
    a.schedule === b.schedule &&
    a.selection === b.selection &&
    a.dualCursor === b.dualCursor &&
    a.delayDiagnostics === b.delayDiagnostics &&
    a.parentTaskFamilies === b.parentTaskFamilies &&
    isSameLayoutInputs(a, b)
  )
}

// Why: the same objects come back while no input moved, so the pointer walk held per drawn geometry is not rebuilt.
/** @purity pure */
function drawnPictureOf(held: DrawnPicture | null, inputs: PictureInputs): DrawnPicture {
  if (held !== null && isSamePictureInputs(held.inputs, inputs)) return held
  const { schedule, settings, regions } = inputs
  const layout = held !== null && isSameLayoutInputs(held.inputs, inputs)
    ? held.layout
    : layoutFromSchedule(schedule, settings, regions, undefined, inputs.taskGroupControlsHeightPx, inputs.shownTaskUids)
  const laid = geometryFromLayout(
    schedule, settings, layout, regions, inputs.selection, inputs.dualCursor, inputs.delayDiagnostics,
    inputs.parentTaskFamilies,
  )
  // Why: the labels pulled as the screen draws them, so the press and the pointer meet them there (IMPS-2072).
  return { inputs, layout, geometry: screenPulledGeometryOf(laid, layout, regions) }
}

/** @purity non-pure */
export function drawnPictureHoldOf() {
  let drawnPicture: DrawnPicture | null = null
  return /** @purity non-pure */ function drawnPictureAt(inputs: PictureInputs): DrawnPicture {
    drawnPicture = drawnPictureOf(drawnPicture, inputs)
    return drawnPicture
  }
}
