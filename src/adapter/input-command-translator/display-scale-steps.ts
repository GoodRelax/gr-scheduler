// File: InputCommandTranslator: one display scale step, keeping the Task Group Lanes's middle (table T-252).
// @unit      UF-93   (docs/spec/05-07-design.md, table T-075)
// @component InputCommandTranslator, layer Adapter (table T-062)
// @purity    pure

import { taskGroupAnchorIn, taskGroupPlacesAtZoomY } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import {
  displayRatioOf,
  regionsAtDisplayScale,
  type ScreenRect,
} from '../../entity/layout-engine/screen-regions/screen-regions'
import {
  DISPLAY_SCALE_STEPS,
  type DocumentSettings,
} from '../../entity/document-model/document-settings/document-settings'
import type { DocumentCommand } from '../../use-case/edit-document/edit-document'
import {
  changed,
  dayAnchorAt,
  scrolledAnchor,
  scrollingTaskGroupsOf,
  type InputContext,
  type TranslatedInput,
  settingsOf,
  settingOr,
  scrollPositionOf,
  scrollPositionWrite,
} from './input-command-translator'
import { settingsAtDepth, taskGroupPointIn, topEdgeIn, unstoredZoomWrites, zoomOnScreen } from './zoom-and-fit'

type DisplayScale = NonNullable<DocumentSettings['displayScaleRatio']>

// Spec: IMPS-1229, IMPS-1232, IMPS-1233
/** @purity pure */
function steppedDisplayScale(current: DisplayScale, towards: 1 | -1): DisplayScale {
  const at = DISPLAY_SCALE_STEPS.indexOf(current)
  if (at < 0) return current
  return DISPLAY_SCALE_STEPS[at + towards] ?? current
}

// Spec: SE-1, SE-2
// Trap: the end word follows the step the press leaves, so the press arriving there names it too.
/** @purity pure */
function withDisplayScaleShown(
  answer: TranslatedInput,
  next: DisplayScale,
): TranslatedInput {
  const end =
    next === DISPLAY_SCALE_STEPS[DISPLAY_SCALE_STEPS.length - 1]
      ? 'max'
      : next === DISPLAY_SCALE_STEPS[0]
        ? 'min'
        : null
  return { ...answer, displayScaleShown: { end } }
}

// Spec: FR-039, CM-111, SE-1, SE-5, IMPS-1234
/** @purity pure */
export function displayScaleStep(context: InputContext, towards: 1 | -1): TranslatedInput {
  const next = steppedDisplayScale(settingOr(settingsOf(context.document), 'displayScaleRatio'), towards)
  return withDisplayScaleShown(changed(displayScaleWrites(context, next)), next)
}

/** @purity pure */
function centerOf(area: ScreenRect): { readonly x: number; readonly y: number } {
  return { x: area.x + area.width / 2, y: area.y + area.height / 2 }
}

// Spec: FR-039, DS-9
/** @purity pure */
function taskGroupAreaWidthAt(context: InputContext, next: DisplayScale): number {
  const settings = settingsOf(context.document)
  const held = context.regions.taskGroupPanel.width
  const moved = regionsAtDisplayScale(context.regions, settings, next, (context.document.scheduleData.taskGroups ?? []).length).taskGroupPanel.width
  return context.regions.taskGroupArea.width + held - moved
}

// Spec: FR-039, DS-1, IMPS-1234, IMPS-1255, IMPS-1256, IMPS-1257
/** @purity pure */
function displayScaleWrites(
  context: InputContext,
  next: DisplayScale,
): readonly DocumentCommand[] {
  const settings = settingsOf(context.document)
  if (next === settingOr(settings, 'displayScaleRatio')) return []
  const scale: DocumentCommand = { type: 'editDocumentSettings', set: { displayScaleRatio: next } }
  const before = displayRatioOf(settings)
  const after = displayRatioOf({ ...settings, displayScaleRatio: next })
  if (!(before > 0) || !(after > 0)) return [scale]
  const area = context.regions.taskGroupArea
  const { x: centerX, y: centerY } = centerOf(area)
  const seat = scrolledAnchor(context, 0, 0)
  const day = dayAnchorAt(context, centerX - taskGroupAreaWidthAt(context, next) / 2 / (after / before))
  const held = taskGroupAnchorIn(scrollingTaskGroupsOf(context.layout), centerY, seat)
  const afterRegions = regionsAtDisplayScale(context.regions, settings, next, (context.document.scheduleData.taskGroups ?? []).length)
  // Trap: ask PI-5 at the new ratio; the band is not linear in it, so no arithmetic answers.
  const on = zoomOnScreen(context)
  const afterTaskGroups = taskGroupPlacesAtZoomY(
    context.document.scheduleData,
    { ...settingsAtDepth(settings, on.depth), displayScaleRatio: next, scrollPosition: scrollPositionOf(seat) },
    afterRegions,
    on.y,
    context.taskGroupControlsHeightPx,
  ).filter((taskGroup) => taskGroup.isPinned !== true)
  const landed = taskGroupPointIn(afterTaskGroups, held)
  const topEdge = topEdgeIn(afterTaskGroups, seat)
  const row =
    landed === null || topEdge === null
      ? null
      : taskGroupAnchorIn(afterTaskGroups, topEdge + (landed - centerOf(afterRegions.taskGroupArea).y), seat)
  return [
    scale,
    ...unstoredZoomWrites(context),
    scrollPositionWrite({
      ...day,
      scrollTaskGroupId: (row ?? seat).scrollTaskGroupId,
      scrollTaskGroupFraction: (row ?? seat).scrollTaskGroupFraction,
    }),
  ]
}
