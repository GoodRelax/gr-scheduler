// File: SingleHtmlShell frame loop: builds the export picture (FR-080, EP-11, EP-12) from the same reading as the screen.
// @unit      UF-241  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import { emptySelection } from '../../entity/document-model/selection/selection'
import { dateTextOf } from '../../entity/document-model/schedule/schedule'
import { geometryInView, scheduleGeometryOf } from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import {
  fixedFitSpanOf,
  layoutFromSchedule,
  type ScheduleLayout,
} from '../../entity/layout-engine/schedule-layout/schedule-layout'
import {
  displayScaleFractionOf,
  regionsFromScreen,
  type ScreenRect,
  type ScreenRegions,
} from '../../entity/layout-engine/screen-regions/screen-regions'
import { settingsOf } from '../../use-case/edit-document/edit-document'
import {
  dualCursorDatesIn,
  emptyScreenSession,
  type ScreenSession,
  type ScreenValues,
} from '../../use-case/advance-screen-session/advance-screen-session'
import type { ExportScene } from '../../adapter/image-exporter/image-exporter'
import { displayLanguageOf, rulerWeekdayWords, screenViewFromRegions } from '../../adapter/screen-renderer/screen-renderer'
import { svgFromSchedule, themeHueDegreesOf } from '../../adapter/svg-renderer/svg-renderer'
import { NO_FILE_SAVED, pageBuiltAt } from './document-file-flow'
import { firstRowIdOf } from './view-place'
import { paletteCornerOf } from './command-palette-place'
import { environmentForRegionsOf, screenViewReadingsOf, type ScreenViewReadingsTaken } from './frame-run'
import type { FrameEnvironment, FrameLoopParts } from './frame-loop'

// Spec: FR-080, EP-11, EP-12, EP-15, EP-16, EP-17, EP-18, EP-19, EP-20, EP-21, EP-22, EP-23, EP-25, IMPS-958
/** @purity pure */
function pictureSessionOf(session: ScreenSession): ScreenSession {
  const now = session.screen
  const screen: ScreenValues = {
    ...emptyScreenSession.screen,
    screenLanguage: now.screenLanguage,
    helpLanguage: now.helpLanguage,
    themePreference: now.themePreference,
    currentPaletteDisplayState: { kind: 'hidden' },
  }
  return { ...emptyScreenSession, screen }
}

export type ExportSceneWithCapStop = ExportScene & { readonly capStopTaskGroupId: string | null }

interface ExportView {
  readonly regions: ScreenRegions
  readonly settings: DocumentSettings
  readonly layout: ScheduleLayout
  readonly dualCursor: ReturnType<typeof dualCursorDatesIn>
}

// Spec: FR-080, IX-4, T-068, IX-16, EL-15, IX-8, EP-8, IMPS-958
/** @purity pure */
function screenExportViewOf(
  document: Document,
  environment: FrameEnvironment,
  heldSettingsAt: (regions: ScreenRegions) => DocumentSettings,
  shownTaskUids: ReadonlySet<number> | null,
  dualCursor: ReturnType<typeof dualCursorDatesIn>,
): ExportView {
  const regions = regionsFromScreen(environmentForRegionsOf(environment, 0, false), settingsOf(document), (document.scheduleData.taskGroups ?? []).length)
  const settings = heldSettingsAt(regions)
  const layout = layoutFromSchedule(
    document.scheduleData,
    settings,
    regions,
    undefined,
    environment.taskGroupControlsHeightPx,
    shownTaskUids,
  )
  return { regions, settings, layout, dualCursor }
}

// Spec: IX-15
// Why: the picture is the four stacked sections only (JDG-1627): the screen's bottom padding (S-56)
// and scrollbar strip under the Task Group Lanes are cut, as the bar's thickness differs per machine.
/** @purity pure */
function regionsClosedUnderTaskGroupLanes(regions: ScreenRegions): ScreenRegions {
  const taskGroupLanesBottom = regions.taskGroupLanes.y + regions.taskGroupLanes.height
  const closed = (rect: ScreenRect): ScreenRect => ({ ...rect, height: taskGroupLanesBottom - rect.y })
  return {
    ...regions,
    scheduleCanvas: closed(regions.scheduleCanvas),
    taskGroupPanel: closed(regions.taskGroupPanel),
    propertiesPanel: closed(regions.propertiesPanel),
  }
}

// Spec: IX-13, IX-14, IX-15, FX-1, FX-2, IX-16, EL-15, IMPS-950, S-655, S-656, LF-16
// Why: the screen's own composition at the S-81 width with both panels shut; one layout run (5.5),
// laid against the S-217 height so no pinned task group is cut, then the canvas is closed under the last task group.
// Trap: no screen reading enters (DFC-3594): band S-655, right strip S-656, grid by LF-16; never IMPS-1759, -2084, -2086.
/** @purity pure */
function spanExportViewOf(
  document: Document,
  shownTaskUids: ReadonlySet<number> | null,
): ExportView | null {
  const stored = settingsOf(document)
  const span = fixedFitSpanOf(stored)
  if (span === null) return null
  const days = span.days
  const sizes = NOT_STORED_SPAN_PICTURE_SIZES
  const regionsAt = (height: number): ScreenRegions =>
    regionsFromScreen(
      environmentForRegionsOf(
        { width: SETTINGS_CONSTANTS.exportCanvas.width, height, appHeaderHeight: sizes['S-655'], scrollbarThickness: sizes['S-656'] },
        0,
        false,
      ),
      stored,
      (document.scheduleData.taskGroups ?? []).length,
    )
  const reach = regionsAt(SETTINGS_CONSTANTS.exportCanvasHeightCap)
  const top = { leftEdgeDay: dateTextOf(span.start), topEdgeTaskGroupId: firstRowIdOf(document) ?? '' }
  const settings: DocumentSettings = {
    ...stored,
    dayWidthPx: reach.taskGroupLanes.width / days / displayScaleFractionOf(stored),
    verticalZoom: { ...stored.verticalZoom, ratio: 1 },
    scrollPosition: { type: 'fixed', ...top, leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupOffsetPercent: 0 },
  }
  const layout = layoutFromSchedule(
    document.scheduleData,
    settings,
    reach,
    undefined,
    undefined,
    shownTaskUids,
  )
  const lastTaskGroupBottom = layout.taskGroups.reduce((bottom, taskGroup) => Math.max(bottom, taskGroup.y + taskGroup.height), reach.taskGroupLanes.y)
  const belowTaskGroupLanes = reach.scheduleCanvas.y + reach.scheduleCanvas.height - (reach.taskGroupLanes.y + reach.taskGroupLanes.height)
  return { regions: regionsClosedUnderTaskGroupLanes(regionsAt(lastTaskGroupBottom + belowTaskGroupLanes)), settings, layout, dualCursor: null }
}

// Spec: FR-025, IX-12, IMPS-949, IMPS-950
/** @purity non-pure */
function exportViewNow(parts: FrameLoopParts, document: Document): ExportView {
  const framed = spanExportViewOf(document, parts.shownTasks.drawnSet())
  // Trap: the held answer, not a fresh fit, or the export is laid out at a zoom the screen
  // is not showing.
  const heldSettingsAt = (regions: ScreenRegions): DocumentSettings =>
    parts.heldViewPlace.viewSettingsOnce(document, settingsOf(document), regions).settings
  return framed ?? screenExportViewOf(document, parts.readEnvironment(), heldSettingsAt, parts.shownTasks.drawnSet(), dualCursorDatesIn(parts.readSession()))
}

/** @purity semi-pure-mutable */
function readExportPictureReadings(parts: FrameLoopParts, regions: ScreenRegions): ScreenViewReadingsTaken {
  return {
    openedFileName: null,
    ...NO_FILE_SAVED,
    isAgentApiEnabled: false,
    relayAddressHeld: '',
    relayPageAddress: null,
    themePreference: parts.readSession().screen.themePreference,
    pointer: null,
    pointerRestedMs: 0,
    hintTargetDwellMs: 0,
    iconUnderPointer: null,
    hintHolderUnderPointer: null,
    commandPaletteAt: paletteCornerOf(null, regions, parts.readEnvironment()),
    taskGroupGrabbedAt: null,
    isRecordingInteractions: false,
    selectedTaskGroupIds: [],
    selectedResourceUids: [],
    confirmation: null,
    mergeCandidates: [],
    unreadColumns: [],
    leftOutTaskNames: null,
    droppedTaskNames: [],
    missingTaskNames: [],
    notices: [],
    searchPanel: parts.windows.searchPanel(),
  // Trap: canUndo and canRedo stay absent; false would draw a faint undo entrance.
  }
}

// Spec: FR-080, IX-12, EP-11, EP-12, ST-7, IMPS-964, IMPS-949, WM-1, WM-2, IX-18
// Why: the cap stop rides on the scene (CR-440 decision 9), so an export owes its telling by value.
/** @purity semi-pure-mutable */
export function exportScene(parts: FrameLoopParts): ExportSceneWithCapStop | null {
  if (!parts.isSizeSettled()) return null
  const document = parts.readHeld().document
  const { regions, settings, layout, dualCursor } = exportViewNow(parts, document)
  const nothingSelected = emptySelection()
  // Spec: IMPS-2076, EL-15
  // Why: the export judges its lines as a frame does, from the ends over its own lanes and band, not by walking every line.
  const geometry = geometryInView(
    scheduleGeometryOf(document.scheduleData, settings, layout, regions, nothingSelected, dualCursor),
    layout,
    regions,
    null,
  )
  return {
    svg: svgFromSchedule(
      document.scheduleData,
      settings,
      layout,
      geometry,
      regions,
      nothingSelected,
      'export',
      parts.readSession().screen,
      null,
      rulerWeekdayWords(displayLanguageOf(parts.readSession())),
      null,
      null,
      // Trap: not the picture's root, whose default S-144 would restore a watermark the person hid.
      parts.watermark.shownIn(parts.readSession()),
    ),
    regions,
    screenView: screenViewFromRegions(
      regions,
      document.scheduleData,
      settings,
      nothingSelected,
      pictureSessionOf(parts.readSession()),
      screenViewReadingsOf(document, regions, layout, null, readExportPictureReadings(parts, regions)),
    ),
    settings,
    themePreference: parts.readSession().screen.themePreference,
    themeHue: themeHueDegreesOf(settingsOf(document)),
    capStopTaskGroupId: layout.stackSafetyCapReached?.taskGroupId ?? null,
    builtAt: pageBuiltAt(),
  }
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_SPAN_PICTURE_SIZES: {
  readonly 'S-655': number
  readonly 'S-656': number
} = {
  'S-655': 29,
  'S-656': 8,
}
// </generated>
