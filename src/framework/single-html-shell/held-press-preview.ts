// File: SingleHtmlShell frame loop: while a grab is held, builds the document and dependency line a release would give.
// @unit      UF-158  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    semi-pure-mutable

import type { Document } from '../../entity/document-model/document/document'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import { dependencyStartOfHit } from '../../entity/layout-engine/item-hit-area/item-hit-area'
import {
  type Point,
  type DrawnGeometry,
} from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import type { LayoutInView } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type { ScreenRect, ScreenRegions } from '../../entity/layout-engine/screen-regions/screen-regions'
import { editDocument } from '../../use-case/edit-document/edit-document'
import { tentativeDependencyLine } from '../../use-case/link-tasks/link-tasks'
import { armedOf } from '../../use-case/advance-screen-session/advance-screen-session'
import {
  commandFromInput,
  screenEventFromInput,
  type InputContext,
  type PointerInput,
  type PointerPress,
} from '../../adapter/input-command-translator/input-command-translator'
import { DEFAULT_TASK_GROUP_NAME } from '../../adapter/screen-renderer/screen-renderer'
import type { FrameLoopHands, FrameValues } from './frame-loop'
import type { GrabbedArea } from './pointer-shape'

const PREVIEWED_GRABS: Readonly<Record<GrabbedArea, boolean>> = {
  'GA-1': true,
  'GA-2': true,
  'GA-3': true,
  'GA-4': true,
  'GA-5': true,
  'GA-6': true,
  'GA-7': true,
  'GA-8': true,
  'GA-9': true,
  'GA-10': true,
  'GA-11': true,
  'GA-12': true,
  'GA-13': true,
  'GA-14': true,
  'GA-15': true,
  'GA-16': true,
  'GA-17': true,
  'GA-18': true,
  'GA-19': false,
  'GA-20': true,
  'GA-21': true,
  'GA-22': true,
  // Why: no T-023d row drags GA-24; a press only selects its line (PE-12), so nothing moves while held.
  'GA-24': false,
  'GR-10': false,
  'GR-11': false,
  'GR-14': true,
  'GR-16': true,
  'PTL-10': false,
}

// Spec: PTD-5
/** @purity pure */
export function marqueeRect(
  press: PointerPress | null,
  at: Point | null,
): ScreenRect | null {
  if (press === null || at === null) return null
  if (press.on !== null || press.pressRow !== 'PTD-5') return null
  const width = Math.abs(at.x - press.at.x)
  const height = Math.abs(at.y - press.at.y)
  if (width === 0 && height === 0) return null
  return { x: Math.min(press.at.x, at.x), y: Math.min(press.at.y, at.y), width, height }
}

// Spec: T-023d, PTD-3, FR-009, IMPS-335, IMPS-2072
/** @purity pure */
function isPreviewedPress(press: PointerPress | null, isDependencyArmed: boolean): boolean {
  if (press === null) return false
  if (press.on !== null) return press.on.dividerPanel !== null
  // Why: the one tentative line belongs to FR-009, so a previewed createDependency would draw it twice.
  if (press.pressRow === 'PTD-3' && isDependencyArmed) return false
  // Why: PTD-1 is not previewed: scrolledAnchor measures against the previewed layout; it runs away.
  if (press.pressRow === 'PTD-4') return true
  return press.hit !== null && PREVIEWED_GRABS[press.hit.grab] && press.hit.isPulled !== true
}

// Spec: IMPS-1784
/** @purity pure */
function releaseInputOf(press: PointerPress, at: Point): PointerInput {
  return { ...press.at, phase: 'up', x: at.x, y: at.y }
}

export type HeldPressPreviewHands = Pick<FrameLoopHands, 'readSession' | 'readHeld' | 'readValues' | 'settingsLimitsOf'>

// Spec: IMPS-1559, IMPS-1784, IMPS-1785, IMPS-1801
/** @purity semi-pure-mutable */
export function previewOfHeldPress(
  hands: HeldPressPreviewHands,
  press: PointerPress | null,
  at: Point | null,
  context: InputContext,
  frame: FrameValues,
): Document | null {
  const isDependencyArmed = armedOf(hands.readSession().screen.currentArmModeState)?.kind === 'dependencyArmed'
  if (press === null || at === null || !isPreviewedPress(press, isDependencyArmed)) return null
  const release = releaseInputOf(press, at)
  const action = commandFromInput(release, context).action
  if (action === null || action.kind !== 'changeDocument') return null
  const limits = hands.settingsLimitsOf(frame)
  let drawn = hands.readHeld().document
  for (const commands of action.writes) {
    for (const command of commands) {
      const result = editDocument(drawn, command, limits, DEFAULT_TASK_GROUP_NAME)
      // Provisional: OPQ-5
      if (!result.ok) return null
      drawn = result.document
    }
  }
  return drawn
}

// Spec: FR-052, U-50, IMPS-1780, IMPS-1781, IMPS-1782
/** @purity pure */
export function isLeavingTaskGroupLanes(propertiesPanelWidthPx: number, regions: ScreenRegions): boolean {
  return regions.taskGroupLanes.width + regions.propertiesPanel.width - propertiesPanelWidthPx > 0
}

// Spec: FR-052, S-248, T-280, IMPS-1784
/** @purity pure */
export function heldPropertiesPanelWidthPxOf(
  press: PointerPress | null,
  at: Point | null,
  context: InputContext,
): number | null {
  if (press === null || at === null || press.on?.dividerPanel !== 'propertiesPanel') return null
  const release = releaseInputOf(press, at)
  const settled = screenEventFromInput(release, context)
  if (settled?.type !== 'propertiesPanelWidthPxSettled') return null
  return isLeavingTaskGroupLanes(settled.propertiesPanelWidthPx, context.regions) ? settled.propertiesPanelWidthPx : null
}

// Spec: FR-009, PTD-3, T-018, T-018a, IMPS-329, IMPS-330, IMPS-331, IMPS-332, IMPS-333, IMPS-334, IMPS-336, IMPS-335, IMPS-339
/** @purity semi-pure-mutable */
export function tentativeDependencyOf(
  hands: HeldPressPreviewHands, press: PointerPress | null,
  at: Point | null,
  document: Document,
  settings: DocumentSettings,
  layout: LayoutInView,
  geometry: DrawnGeometry,
  regions: ScreenRegions,
): DrawnGeometry['dependencies'][number] | null {
  if (press === null || at === null || press.on !== null) return null
  if (press.pressRow !== 'PTD-3' || armedOf(hands.readSession().screen.currentArmModeState)?.kind !== 'dependencyArmed') return null
  const from = dependencyStartOfHit(geometry, press.at.x, press.at.y, press.hit)
  if (from === null) return null
  return tentativeDependencyLine(
    { document, settings, layout, geometry, regions },
    from,
    at,
    { settingsLimits: hands.settingsLimitsOf(hands.readValues()), defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME },
  )
}
