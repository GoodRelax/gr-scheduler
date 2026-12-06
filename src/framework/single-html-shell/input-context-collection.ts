// File: SingleHtmlShell frame loop: collects the input context handed to the translator (PI-18 InputContext) once per input, from the frame values and the held values.
// @unit      UF-236  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import type { ScreenSession, TableView } from '../../use-case/advance-screen-session/advance-screen-session'
import type { InputContext } from '../../adapter/input-command-translator/input-command-translator'
import {
  drawnTaskGroupBoxesOf,
  resourceListListedUidsOf,
  type DelayDiagnosticsReportWindow,
  type HolidaySettingsWindowState,
} from '../../adapter/screen-renderer/screen-renderer'
import { readToday } from './clock-readers'
import { drainFieldEditNotices, isFieldFocusWanted } from './field-entry'
import { delayDiagnosticsNow } from './delay-diagnostics-hold'
import type { ResourceListWindow } from './resource-list-window'
import { dualCursorFollowingIn, isAnySurfaceStanding, isEditingFieldIn, selectedObjectsIn, standingNoticesIn } from './screen-session-queries'
import { zoomStepAndBounds } from './view-place'
import type { FrameLoopParts, FrameValues, ScreenWiring } from './frame-loop'

export const SEARCH_WORD_ROW = 'SV-2'

const SEARCH_FIELD_ROWS: ReadonlySet<string> = new Set([SEARCH_WORD_ROW, 'SV-7'])

const NO_MARKED_TASKS: ReadonlySet<number> = new Set()

/** @purity pure */
function zoomContextOf(frame: FrameValues): Pick<InputContext, 'isPictureAtStoredZoom' | 'shownDepth'> {
  const isPictureAtStoredZoom = frame.isPictureAtStoredZoom
  return frame.shownDepth === undefined ? { isPictureAtStoredZoom } : { isPictureAtStoredZoom, shownDepth: frame.shownDepth }
}

/** @purity semi-pure-mutable */
function windowFocusContextOf(
  screen: ScreenWiring | undefined,
  session: ScreenSession,
  windows: {
    readonly report: DelayDiagnosticsReportWindow | null
    readonly resourceList: ResourceListWindow | null
    readonly holidaySettings: HolidaySettingsWindowState | null
    readonly schedule: Document['scheduleData']
    readonly view: TableView
  },
): Pick<InputContext, 'focusedWindow' | 'isFocusInPropertiesPanel' | 'delayDiagnosticsReport' | 'resourceList' | 'holidaySettings' | 'listedResourceUids'> {
  const { report, resourceList, holidaySettings } = windows
  return {
    focusedWindow: screen?.readFocusedWindow?.() ?? null,
    isFocusInPropertiesPanel: screen?.isFocusInPropertiesPanel?.() === true,
    delayDiagnosticsReport: report === null ? null : { shown: report.shown, isInFront: report.isInFront, markedRowTaskUid: report.markedRow?.taskUid ?? null },
    resourceList: resourceList === null ? null : { shown: resourceList.shown, isInFront: resourceList.isInFront },
    holidaySettings: holidaySettings === null ? null : { shown: holidaySettings.shown, isInFront: holidaySettings.isInFront },
    ...(resourceList === null ? {} : { listedResourceUids: resourceListListedUidsOf(resourceList, windows.view, windows.schedule, session.selection.chosenResources) }),
  }
}

/** @purity non-pure */
export function collectInputContext(
  parts: FrameLoopParts,
  frame: FrameValues,
  isNoticeStanding: boolean = standingNoticesIn(parts.readSession()).length > 0,
): InputContext {
  drainFieldEditNotices(parts, parts.readValues())
  const drawnTaskGroupBoxes = drawnTaskGroupBoxesOf(frame.layout, frame.regions)
  const withoutCeiling: InputContext = {
    document: parts.grabCarry.scrolled(parts.readHeld().document),
    layout: frame.layout,
    geometry: frame.geometry,
    regions: frame.regions,
    screen: parts.readSession().screen,
    selection: selectedObjectsIn(parts.readSession()),
    chosenTaskGroups: parts.readSession().selection.chosenTaskGroups,
    chosenResources: parts.readSession().selection.chosenResources,
    ...zoomStepAndBounds(),
    ...zoomContextOf(frame),
    ...(parts.readEnvironment().taskGroupControlsHeightPx === undefined
      ? {}
      : { taskGroupControlsHeightPx: parts.readEnvironment().taskGroupControlsHeightPx }),
    pressed: parts.pointerPress.pressed(),
    isTextEntryUnsettled: isEditingFieldIn(parts.readSession()),
    isTextFieldFocusWanted: isFieldFocusWanted(parts),
    isSearchWordFocused: SEARCH_FIELD_ROWS.has(parts.screen?.readFocusPosition?.() ?? ''),
    isWindowTextEntryFocused: parts.screen?.noteWindowTextEntryFocus?.() === true,
    ...windowFocusContextOf(parts.screen, parts.readSession(), {
      report: parts.windows.report(), resourceList: parts.windows.resourceList(), holidaySettings: parts.windows.holidaySettings(),
      schedule: parts.readHeld().document.scheduleData, view: parts.shownTasks.views().resourceListWindow,
    }),
    diagnosisMarkedTaskUids: delayDiagnosticsNow(parts)?.markedTaskUids ?? NO_MARKED_TASKS,
    isPropertiesPanelShowing: parts.isPropertiesPanelOnScreen(),
    isNoticeStanding,
    drawnTaskGroupIds: drawnTaskGroupBoxes.map((one) => one.taskGroupId),
    drawnTaskGroupBoxes,
    isSurfaceStanding: isAnySurfaceStanding(parts.readSession()),
    dualCursorFollowing: dualCursorFollowingIn(parts.readSession()),
    today: readToday(),
    newTaskGroupId: crypto.randomUUID(),
    newCommentBoxId: crypto.randomUUID(),
    newHighlightBoxId: crypto.randomUUID(),
  }
  // Why: asked only by a vertical-axis zoom, and remembered across contexts, so the shell's second
  // reading of one input and every later notch reuse the walk (DFC-610).
  return {
    ...withoutCeiling,
    taskGroupBandCeiling: (drawnZoomX: number, upTo: number, enough?: number): number =>
      parts.bandCeilingFor(withoutCeiling, drawnZoomX, upTo, enough),
  }
}
