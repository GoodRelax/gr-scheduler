// File: SingleHtmlShell frame loop: collects the input context handed to the translator (PI-18 InputContext) once per input, from the frame values and the held values.
// @unit      UF-236  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import { automaticallyShownDepthOf } from '../../entity/document-model/document-settings/document-settings'
import {
  dualCursorFollowingIn,
  isAnySurfaceStanding,
  isEditingFieldIn,
  selectedObjectsIn,
  standingNotificationsIn,
  type ScreenSession,
  type TableView,
} from '../../use-case/advance-screen-session/advance-screen-session'
import { storedNamesAPlace, type InputContext } from '../../adapter/input-command-translator/input-command-translator'
import {
  onScreenTaskGroupBoxesOf,
  resourceListListedUidsOf,
  type DelayDiagnosisReportWindow,
  type HolidaySettingsWindowState,
} from '../../adapter/screen-renderer/screen-renderer'
import { readInstantOfWrite, readToday } from './clock-readers'
import { drainFieldEditPhaseChanges, isFieldFocusWanted } from './field-entry'
import { delayDiagnosisNow } from './delay-diagnosis-hold'
import type { ResourceListWindow } from './resource-list-window'
import { zoomStepAndBounds } from './view-place'
import type { FrameLoopParts, FrameValues, ScreenWiring } from './frame-loop'

export const SEARCH_WORD_ROW = 'SV-2'

// Why: FM-8 too: Delete keyed into a fix's date deleted the selected tasks (IN-5a judges by where the key goes).
const TABLE_WINDOW_FIELD_ROWS: ReadonlySet<string> = new Set([SEARCH_WORD_ROW, 'SV-7', 'FM-8'])

const NO_MARKED_TASKS: ReadonlySet<number> = new Set()

// Spec: OP-10
// Why: a place written since the frame (the fit key, a zoom) puts the document's zoom in force; the drawn one would overwrite it.
/** @purity pure */
function zoomContextOf(frame: FrameValues, held: Document): Pick<InputContext, 'isPictureAtStoredZoom' | 'unstoredZoom' | 'shownDepth'> {
  const { isPictureAtStoredZoom, unstoredZoom, shownDepth } = frame
  const settings = held.documentSettings ?? {}
  if (!isPictureAtStoredZoom && storedNamesAPlace(held, settings)) {
    return { isPictureAtStoredZoom: true, ...(shownDepth === undefined || automaticallyShownDepthOf(settings) !== null ? {} : { shownDepth }) }
  }
  return {
    isPictureAtStoredZoom,
    ...(unstoredZoom === null ? {} : { unstoredZoom }),
    ...(shownDepth === undefined ? {} : { shownDepth }),
  }
}

/** @purity semi-pure-mutable */
function windowFocusContextOf(
  screen: ScreenWiring | undefined,
  session: ScreenSession,
  windows: {
    readonly report: DelayDiagnosisReportWindow | null
    readonly resourceList: ResourceListWindow | null
    readonly holidaySettings: HolidaySettingsWindowState | null
    readonly schedule: Document['scheduleData']
    readonly view: TableView
  },
): Pick<InputContext, 'focusedWindow' | 'isFocusInPropertiesPanel' | 'delayDiagnosisReport' | 'resourceList' | 'holidaySettings' | 'listedResourceUids'> {
  const { report, resourceList, holidaySettings } = windows
  return {
    focusedWindow: screen?.readFocusedWindow?.() ?? null,
    isFocusInPropertiesPanel: screen?.isFocusInPropertiesPanel?.() === true,
    delayDiagnosisReport: report === null ? null : { shown: report.shown, isInFront: report.isInFront, markedRowTaskUid: report.markedRow?.taskUid ?? null },
    resourceList: resourceList === null ? null : { shown: resourceList.shown, isInFront: resourceList.isInFront },
    holidaySettings: holidaySettings === null ? null : { shown: holidaySettings.shown, isInFront: holidaySettings.isInFront },
    ...(resourceList === null ? {} : { listedResourceUids: resourceListListedUidsOf(resourceList, windows.view, windows.schedule, session.selection.chosenResources) }),
  }
}

/** @purity non-pure */
function clocksNow(): Pick<InputContext, 'today' | 'instantNow'> {
  return { today: readToday(), instantNow: readInstantOfWrite() }
}

/** @purity non-pure */
export function collectInputContext(
  parts: FrameLoopParts,
  frame: FrameValues,
  isNotificationStanding: boolean = standingNotificationsIn(parts.readSession()).length > 0,
): InputContext {
  drainFieldEditPhaseChanges(parts, parts.readValues())
  const onScreenTaskGroupBoxes = onScreenTaskGroupBoxesOf(frame.layout, frame.regions)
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
    ...zoomContextOf(frame, parts.readHeld().document),
    ...(parts.readEnvironment().taskGroupControlsHeightPx === undefined
      ? {}
      : { taskGroupControlsHeightPx: parts.readEnvironment().taskGroupControlsHeightPx }),
    pressed: parts.pointerPress.pressed(),
    isTextEntryUnsettled: isEditingFieldIn(parts.readSession()),
    isTextFieldFocusWanted: isFieldFocusWanted(parts),
    isSearchWordFocused: TABLE_WINDOW_FIELD_ROWS.has(parts.screen?.readFocusPosition?.() ?? ''),
    isTextEntryFocused: parts.screen?.noteTextEntryFocus?.() === true,
    ...windowFocusContextOf(parts.screen, parts.readSession(), {
      report: parts.windows.report(), resourceList: parts.windows.resourceList(), holidaySettings: parts.windows.holidaySettings(),
      schedule: parts.readHeld().document.scheduleData, view: parts.shownTasks.views().resourceListWindow,
    }),
    diagnosisMarkedTaskUids: delayDiagnosisNow(parts)?.markedTaskUids ?? NO_MARKED_TASKS,
    isPropertiesPanelShowing: parts.isPropertiesPanelOnScreen(),
    isNotificationStanding,
    onScreenTaskGroupIds: onScreenTaskGroupBoxes.map((one) => one.taskGroupId),
    onScreenTaskGroupBoxes,
    isSurfaceStanding: isAnySurfaceStanding(parts.readSession()),
    dualCursorFollowing: dualCursorFollowingIn(parts.readSession()),
    ...clocksNow(),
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
