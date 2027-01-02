// File: SingleHtmlShell frame loop: runs one frame on a trigger of table T-078 -- once the size is settled (BO-1), builds the picture of table T-068 from one reading (ScreenViewReadings), hands it to the drawer, and keeps what the next frame owes (the place to show, the focus).
// @unit      UF-240  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import type { DualCursorSide } from '../../entity/document-model/screen-state/screen-state'
import type { Selection } from '../../entity/document-model/selection/selection'
import { projectOf, slopeMinutesPerDayOf, textOfDayEnd, textOfDayStart } from '../../entity/document-model/schedule/schedule'
import { stepCount } from '../../entity/document-model/edit-history/edit-history'
import { selectionWithinPlacedTaskGroups } from '../../entity/layout-engine/item-hit-area/item-hit-area'
import {
  drawnTaskGroupDepthLimit,
  lengthTextOf,
  shownSpanOf,
  type LayoutInView,
} from '../../entity/layout-engine/schedule-layout/schedule-layout'
import {
  drawnSettingsOf,
  regionsFromScreen,
  type ScreenEnvironment,
  type ScreenRegions,
} from '../../entity/layout-engine/screen-regions/screen-regions'
import { settingsOf } from '../../use-case/edit-document/edit-document'
import {
  dualCursorDatesIn,
  dualCursorFollowingIn,
  importReportLinesIn,
  isAgentApiEnabledIn,
  isRecordingInteractionsIn,
  landedLinkIn,
  mergeReviewIn,
  panelShowingIn,
  questionIn,
  selectedObjectsIn,
  standingNotificationsIn,
  type ScreenSession,
  type ScreenValues,
  type SearchWindowSession,
  type SessionEvent,
  STACK_SAFETY_CAP_REASON,
} from '../../use-case/advance-screen-session/advance-screen-session'
import { watermarkOpenedByOf } from '../../use-case/show-confidential-schedule/show-confidential-schedule'
import {
  scrollPlaceOf,
  storedNamesAPlace,
  zoomEntranceEndsOf,
  type HumanInput,
  type InputAction,
  type InputContext,
} from '../../adapter/input-command-translator/input-command-translator'
import {
  SEARCH_WINDOW_SURFACE,
  displayLanguageOf,
  onScreenTaskGroupBoxesOf,
  horizontalScrollExtentOf,
  panelFaceOf,
  raisedNotificationsOf,
  rulerWeekdayWords,
  screenViewFromRegions,
  scrollExtentOf,
  verticalScrollExtentOf,
  type PanelFace,
  type RaisedConfirmation,
  type RaisedNotification,
  type ScreenView,
  type ScreenViewReadings,
} from '../../adapter/screen-renderer/screen-renderer'
import { marqueeOverlaySvg, themeHueDegreesOf, type SvgSurface } from '../../adapter/svg-renderer/svg-renderer'
import { readBrowserStored } from './browser-stored-values'
import { GREATEST_KNOWN_SCHEMA_VERSION, pageBuiltAt } from './document-file-flow'
import { drainFieldEditPhaseChanges, spendFieldCommit } from './field-entry'
import { marqueeRect, tentativeDependencyOf } from './held-press-preview'
import type { ResourceListWindow } from './resource-list-window'
import { recordFrame } from './interaction-record'
import { readInstantOfWrite } from './clock-readers'
import { isSameScreenRegions, isSameSettingsApartFrom, type LentDocumentLayout } from './drawn-picture-hold'
import { applyHeldZoomNotches, isUnpressedMove, receiveInput, takeTypedWindowInput } from './input-reception'
import type { HeldShapes, ShownBeneathPicture } from './beneath-picture-hold'
import { heldWholeOf, type HeldWholes } from './pointer-press-hold'
import { familyPointedIn, rereadPartAfterDraw, type HintHolder } from './under-pointer-hold'
import { delayDiagnosisNow, isDelayDiagnosisReportOpen } from './delay-diagnosis-hold'
import { SEARCH_WORD_ROW } from './input-context-collection'
import { placeWithTop, pruneChoiceTo, undoneStepCount, writeScrollPlace } from './document-write-gate'
import type {
  FrameEnvironment,
  FrameLoopHands,
  FrameLoopParts,
  FrameValues,
  MergeCandidateLine,
  ScreenWiring,
} from './frame-loop'

const HELP_WINDOW_SURFACE = 'Help Window'

type ZoomEntranceEnds = ReturnType<typeof zoomEntranceEndsOf>

interface HeldZoomEnds {
  readonly document: Document
  readonly layout: LayoutInView
  readonly regions: ScreenRegions
  readonly taskGroupControlsHeightPx: number | undefined
  readonly isPictureAtStoredZoom: boolean
  readonly ends: ZoomEntranceEnds
}

// Trap: away from the stored zoom the drawn zoom is a fit read off the drawn layout, so only then is the layout a key.
/** @purity pure */
function isSameZoomEndsInputs(held: HeldZoomEnds, now: Omit<HeldZoomEnds, 'ends'>): boolean {
  if (held.isPictureAtStoredZoom !== now.isPictureAtStoredZoom) return false
  if (!now.isPictureAtStoredZoom) return held.document === now.document && held.layout === now.layout
  return (
    held.document.scheduleData === now.document.scheduleData &&
    held.taskGroupControlsHeightPx === now.taskGroupControlsHeightPx &&
    // Why: the view place only shifts task groups and days; it changes no task group's height, order or the stored zoom.
    isSameSettingsApartFrom(settingsOf(held.document), settingsOf(now.document)) &&
    isSameScreenRegions(held.regions, now.regions)
  )
}

// Spec: CE-6, IMPS-2083
// Why: the ends lay the task groups out again; a pan moves the layout every frame but none of what they read.
/** @purity non-pure */
export function zoomEntranceEndsHoldOf() {
  let held: HeldZoomEnds | null = null
  return /** @purity non-pure */ (
    frame: FrameValues,
    document: Document,
    taskGroupControlsHeightPx: number | undefined,
    contextOf: (frame: FrameValues) => InputContext,
  ): ZoomEntranceEnds => {
    const { layout, regions, isPictureAtStoredZoom } = frame
    const now = { document, layout, regions, taskGroupControlsHeightPx, isPictureAtStoredZoom }
    if (held !== null && isSameZoomEndsInputs(held, now)) return held.ends
    const ends = zoomEntranceEndsOf(contextOf(frame))
    held = { ...now, ends }
    return ends
  }
}

/** @purity pure */
function stackSafetyCapToldAfter(told: string | null, layout: LayoutInView): { readonly told: string | null; readonly isNew: boolean } {
  const capStop = layout.stackSafetyCapReached
  if (capStop === null) return { told: null, isNew: false }
  return { told: capStop.taskGroupId, isNew: told !== capStop.taskGroupId }
}

// Why: a frame value, not a region state (CR-440 decision 8): the cap is the frame's layout result.
/** @purity non-pure */
export function toldStackSafetyCapStopHoldOf() {
  let stackSafetyCapToldFor: string | null = null
  return /** @purity non-pure */ function tellNewCapStop(hands: Pick<FrameLoopHands, 'raiseNotification'>, layout: LayoutInView): void {
    const capTold = stackSafetyCapToldAfter(stackSafetyCapToldFor, layout)
    stackSafetyCapToldFor = capTold.told
    if (capTold.isNew) hands.raiseNotification(STACK_SAFETY_CAP_REASON, null)
  }
}

// Why: the last frame's values, and whether a frame is already asked for.
/** @purity non-pure */
export function frameValuesHoldOf() {
  let values: FrameValues | null = null
  let owed = false
  let isRereadOwed = false
  let isReplacedDocumentUndrawn = false
  return {
    /** @purity non-pure */
    noteDocumentReplaced: (): void => void (isReplacedDocumentUndrawn = true),
    /** @purity semi-pure-mutable */
    isReplacedDocumentUndrawn: (): boolean => isReplacedDocumentUndrawn,
    // Spec: IMPS-2055
    /** @purity non-pure */
    owePartReread: (): boolean => {
      const wasOwed = isRereadOwed
      isRereadOwed = true
      return !wasOwed
    },
    /** @purity non-pure */
    takePartReread: (): boolean => {
      const wasOwed = isRereadOwed
      isRereadOwed = false
      return wasOwed
    },
    /** @purity semi-pure-mutable */
    read: (): FrameValues | null => values,
    /** @purity semi-pure-mutable */
    isOwed: (): boolean => owed,
    /** @purity non-pure */
    hold: (next: FrameValues): void => {
      values = next
      isReplacedDocumentUndrawn = false
    },
    /** @purity non-pure */
    markOwed: (): void => void (owed = true),
    /** @purity non-pure */
    clearOwed: (): void => void (owed = false),
  }
}

// Spec: IMPS-872, WM-2, WM-11, WM-1
// Trap: made where the closure read the clock and then S-99a, so the host calls keep their order (no other factory reads a host when made).
/** @purity non-pure */
export function watermarkNameAndTimeHoldOf() {
  let watermarkStampedAt = readInstantOfWrite()
  const watermarkOpenedBy = watermarkOpenedByOf(readBrowserStored('S-99a'), NOT_STORED_WATERMARK_NAME['S-99a'])
  return {
    /** @purity non-pure */
    restamp: (): void => void (watermarkStampedAt = readInstantOfWrite()),
    /** @purity semi-pure-mutable */
    shownIn: (session: ScreenSession): { readonly openedBy: string; readonly stampedAt: string } | null =>
      session.screen.currentWatermarkDisplayState.kind === 'shown'
        ? { openedBy: watermarkOpenedBy, stampedAt: watermarkStampedAt }
        : null,
  }
}

// Why: what the frame drawn last shows, which input reads before the next frame is drawn.
/** @purity non-pure */
export function shownTooltipAndNotificationsHoldOf() {
  let isTooltipStanding = false
  let shownNotifications: ScreenView['notifications'] = []
  return {
    /** @purity semi-pure-mutable */
    isTooltipStanding: (): boolean => isTooltipStanding,
    /** @purity semi-pure-mutable */
    notifications: (): ScreenView['notifications'] => shownNotifications,
    /** @purity non-pure */
    holdShown(view: ScreenView): void {
      isTooltipStanding = view.tooltips.length > 0
      shownNotifications = view.notifications
    },
  }
}

// Why: an effect owes these to the next frame, which pays them once the picture is laid out or drawn.
/** @purity non-pure */
export function owedOnNextFrameHoldOf() {
  let isSearchWordFocusOwed = false
  let taskGroupOwedSight: string | null = null
  return {
    /** @purity non-pure */
    oweSearchWordFocus: (): void => void (isSearchWordFocusOwed = true),
    /** @purity non-pure */
    oweSight: (taskGroupId: string): void => void (taskGroupOwedSight = taskGroupId),
    /** @purity non-pure */
    takeOwedSight(): string | null {
      const owedSight = taskGroupOwedSight
      taskGroupOwedSight = null
      return owedSight
    },
    /** @purity non-pure */
    takeSearchWordFocus(): boolean {
      const isOwed = isSearchWordFocusOwed
      isSearchWordFocusOwed = false
      return isOwed
    },
  }
}

// Spec: FR-133, FR-049
/** @purity pure */
function withProgressMarksShown(settings: DocumentSettings): DocumentSettings {
  return { ...settings, scheduleCanvasElements: { ...settings.scheduleCanvasElements, isProgressStatusMarkVisible: true } }
}

// Why: the pointer readings are taken as the renderer reads them, so their one list stays in ScreenViewReadings.
export interface ScreenViewReadingsTaken extends Pick<
  ScreenViewReadings,
  'pointer' | 'pointerRestedMs' | 'hintTargetDwellMs' | 'iconUnderPointer' | 'isPointerOnHelp' | 'isPointerOnSearchWindow'
> {
  readonly openedFileName: string | null
  readonly fileSavedAt: string | null
  readonly fileSavedByteLength: number | null
  readonly isAgentApiEnabled: boolean
  readonly relayAddressHeld: string
  readonly relayPageAddress: string | null
  readonly unusableMspdiValue?: ScreenViewReadings['unusableMspdiValue']
  readonly loopTaskNames?: ScreenViewReadings['loopTaskNames']
  readonly refusedTaskGroupIds?: ScreenViewReadings['refusedTaskGroupIds']
  readonly refusedSlopeLimit?: ScreenViewReadings['refusedSlopeLimit']
  readonly refusedMergeItems?: ScreenViewReadings['refusedMergeItems']
  readonly tooDeepTaskGroup?: ScreenViewReadings['tooDeepTaskGroup']
  readonly keptParentTasks?: ScreenViewReadings['keptParentTasks']
  readonly themePreference: ScreenValues['themePreference']
  readonly hintHolderUnderPointer: HintHolder | null
  readonly iconRowUnderPointer?: string | null
  readonly commandPaletteAt: ScreenViewReadings['commandPaletteAt']
  readonly isCommandPaletteAtDefaultCorner: boolean
  readonly taskGroupGrabbedAt: Pick<Extract<InputAction, { readonly kind: 'followTaskGroupGrab' }>, 'taskGroupId' | 'placement'> | null
  readonly isRecordingInteractions: boolean
  readonly selectedTaskGroupIds: readonly string[]
  readonly selectedResourceUids: readonly number[]
  readonly confirmation: RaisedConfirmation | null
  readonly mergeCandidates: readonly MergeCandidateLine[]
  readonly unreadColumns: readonly string[]
  readonly leftOutTaskNames: Exclude<ScreenViewReadings['leftOutTaskNames'], undefined>
  readonly cutTexts: Exclude<ScreenViewReadings['cutTexts'], undefined>
  readonly leftOutHyperlinkUrls: Exclude<ScreenViewReadings['leftOutHyperlinkUrls'], undefined>
  readonly droppedTaskNames: readonly (string | null)[]
  readonly skippedPredecessorLinks?: ScreenSession['fileFlow']['skippedPredecessorLinks']
  readonly removedParentReferences?: ScreenSession['fileFlow']['removedParentReferences']
  readonly skippedBaselines?: ScreenSession['fileFlow']['skippedBaselines']
  readonly missingTaskNames: ScreenSession['fileFlow']['missingTaskNames']
  readonly exceptionDaysWithUnreadTimes?: ScreenSession['fileFlow']['exceptionDaysWithUnreadTimes']
  readonly reportedCounts?: ScreenSession['fileFlow']['reportedCounts']
  readonly notifications: readonly RaisedNotification[]
  readonly canUndo?: boolean
  readonly canRedo?: boolean
  readonly zoomEntranceEnds?: ZoomEntranceEnds
  readonly lastDiagnosis?: ScreenViewReadings['lastDiagnosis']
  readonly searchWindow?: SearchWindowSession
  readonly resourceList?: ResourceListWindow | null
  readonly drawnTaskUids?: ReadonlySet<number> | null
  readonly windowPlaces?: NonNullable<ScreenViewReadings['windowPlaces']>
  readonly isDelayDiagnosisShown?: boolean
  readonly isDelayDiagnosisReportOpen?: boolean
  readonly isParentTaskLinksShown?: boolean
  readonly parentTaskChoice?: NonNullable<ScreenViewReadings['parentTaskChoice']> | null
  readonly jumpRipple?: ScreenViewReadings['jumpRipple']
  readonly primaryModifier?: ScreenViewReadings['primaryModifier']
  readonly pageVersions?: NonNullable<ScreenViewReadings['pageVersions']>
}

/** @purity pure */
export function screenViewReadingsOf(
  held: Document,
  regions: ScreenRegions,
  layout: LayoutInView,
  heldWhole: HeldWholes | null,
  taken: ScreenViewReadingsTaken,
): ScreenViewReadings {
  const { canUndo, canRedo, ...carried } = taken
  return {
    ...carried,
    themeHue: themeHueDegreesOf(settingsOf(held)),
    taskGroupBoxes: onScreenTaskGroupBoxesOf(layout, regions),
    placedTaskGroupIds: layout.taskGroups.map((taskGroup) => taskGroup.taskGroupId),
    placedTaskGroups: layout.taskGroups,
    shownSpan: shownSpanTextsOf(layout, regions),
    taskGroupPanelDrawnWidth: regions.taskGroupPanel.width,
    scrollExtent: scrollExtentOf(layout, regions, {
      horizontal: heldWhole?.horizontal ?? horizontalScrollExtentOf(layout, regions),
      vertical: heldWhole?.vertical ?? verticalScrollExtentOf(layout, regions),
    }),
    ...(canUndo === undefined ? {} : { canUndo }),
    ...(canRedo === undefined ? {} : { canRedo }),
  }
}

// Spec: FX-6
/** @purity pure */
function shownSpanTextsOf(layout: LayoutInView, regions: ScreenRegions): NonNullable<ScreenViewReadings['shownSpan']> | null {
  const shown = shownSpanOf(layout, regions.taskGroupLanes)
  return shown === null ? null : { start: textOfDayStart(shown.start), finish: textOfDayEnd(shown.finish) }
}

/** @purity pure */
function dualCursorDrawnOf(
  session: ScreenSession,
  pointerAt: { readonly x: number; readonly y: number } | null,
): { readonly side: DualCursorSide; readonly x: number | null } | null {
  const side = dualCursorFollowingIn(session)
  return side === null ? null : { side, x: pointerAt === null ? null : pointerAt.x }
}

// Spec: FR-051, TV-11, S-497, IMPS-1760
/** @purity pure */
export function environmentForRegionsOf(environment: FrameEnvironment, propertiesPanelWidthPx: number, isScheduleFiltered: boolean): ScreenEnvironment {
  const { width, height, appHeaderHeight, scrollbarThickness } = environment
  const topBandHeight = isScheduleFiltered ? NOT_STORED_SCHEDULE_FILTER_BAR_SIZES['S-497'] : 0
  return { width, height, appHeaderHeight, scrollbarThickness, propertiesPanelWidthPx, topBandHeight }
}

// Spec: IMPS-1788, IMPS-1789, IMPS-1794
// Why: until a kind has settled the width (IMPS-1789), the panel opens at the Task default.
/** @purity pure */
function propertiesPanelWidthOf(session: ScreenSession, held: number | null): number {
  if (panelShowingIn(session) === null) return 0
  const width = held ?? session.screen.propertiesPanelWidthPx ?? defaultPanelWidthOf(panelFaceIn(session) ?? 'task')
  return Math.max(NOT_STORED_PROPERTIES_PANEL_FLOOR['S-248'], width)
}

// Spec: IMPS-1788, IMPS-68
/** @purity pure */
function defaultPanelWidthOf(face: PanelFace): number {
  const sizes = NOT_STORED_PROPERTIES_PANEL_SIZES
  const widthOf: Readonly<Record<PanelFace, number>> = {
    documentSettings: sizes['S-171'],
    task: sizes['S-602'],
    taskGroup: sizes['S-603'],
    commentBox: sizes['S-604'],
    highlightBox: sizes['S-605'],
    dependency: sizes['S-606'],
  }
  return widthOf[face]
}

/** @purity pure */
function panelFaceIn(session: ScreenSession): PanelFace | null {
  return panelFaceOf(session.screen.currentPropertiesPanelContentState, selectedObjectsIn(session), session.selection.chosenTaskGroups)
}

// Spec: IMPS-1789, IMPS-1790, IMPS-1791
// Why: only another kind of the one object drawn resets the width; the same kind, a reopen on it, or no object drawn keeps it.
/** @purity pure */
function panelFaceWidthEventOf(session: ScreenSession, lastFace: PanelFace | null): SessionEvent | null {
  const face = panelFaceIn(session)
  if (face === null || face === lastFace) return null
  return { type: 'propertiesPanelWidthPxSettled', propertiesPanelWidthPx: defaultPanelWidthOf(face) }
}

/** @purity non-pure */
export function panelFaceChangeWidthResetHoldOf() {
  let lastPanelFace: PanelFace | null = null
  return /** @purity non-pure */ function followPanelFace(hands: Pick<FrameLoopHands, 'readSession' | 'sendToSession'>): void {
    const event = panelFaceWidthEventOf(hands.readSession(), lastPanelFace)
    if (event === null) return
    lastPanelFace = panelFaceIn(hands.readSession())
    hands.sendToSession(event, null)
  }
}

// Trap: a FrameEnvironment member left out here wakes no frame when only that member changes.
/** @purity pure */
export function isSameEnvironment(one: FrameEnvironment, other: FrameEnvironment): boolean {
  return (
    one.width === other.width &&
    one.height === other.height &&
    one.appHeaderHeight === other.appHeaderHeight &&
    one.scrollbarThickness === other.scrollbarThickness &&
    one.taskGroupControlsHeightPx === other.taskGroupControlsHeightPx &&
    one.commandPaletteBandPx?.width === other.commandPaletteBandPx?.width &&
    one.commandPaletteBandPx?.height === other.commandPaletteBandPx?.height
  )
}

// Spec: BO-1, NFR-011
/** @purity pure */
export function isSizeSettled(env: FrameEnvironment): boolean {
  return env.width > 0 && env.height > 0
}

// Spec: OP-10, FR-055, S-629
/** @purity pure */
function viewZoomValuesOf(
  view: { readonly settings: DocumentSettings; readonly isAtStoredZoom: boolean },
): Pick<FrameValues, 'isPictureAtStoredZoom' | 'unstoredZoom' | 'shownDepth'> {
  const shownDepth = drawnTaskGroupDepthLimit(drawnSettingsOf(view.settings))
  return { isPictureAtStoredZoom: view.isAtStoredZoom, unstoredZoom: unstoredZoomOf(view), shownDepth }
}

// Spec: OP-10, FR-055
/** @purity pure */
function unstoredZoomOf(view: { readonly settings: DocumentSettings; readonly isAtStoredZoom: boolean }): FrameValues['unstoredZoom'] {
  const { dayWidthPx, verticalZoom } = view.settings
  if (view.isAtStoredZoom || dayWidthPx === undefined || verticalZoom?.ratio === undefined) return null
  return { dayWidthPx, verticalZoom: { ratio: verticalZoom.ratio } }
}

// Spec: HF-14, HF-15, HF-17
// Trap: the resolved day, not the stored null, or the fit undoes the write.
// Why: a task group the tree does not draw (dropped into a folded one) has no place to send the view to.
/** @purity non-pure */
function writeOwedSight(hands: Pick<FrameLoopHands, 'writeDocument'>, taskGroupId: string | null, settings: DocumentSettings, frame: FrameValues): boolean {
  const drawnFrom = scrollPlaceOf(settings)
  if (taskGroupId === null || drawnFrom === null || !frame.layout.taskGroups.some((one) => one.taskGroupId === taskGroupId)) return false
  if (onScreenTaskGroupBoxesOf(frame.layout, frame.regions).some((one) => one.taskGroupId === taskGroupId)) return false
  writeScrollPlace(hands, placeWithTop(drawnFrom, { topEdgeTaskGroupId: taskGroupId, topEdgeTaskGroupOffsetPercent: 0 }), frame)
  return true
}

/** @purity non-pure */
export function beneathAndMarqueeOverlayShowerOf(surface: SvgSurface): (beneath: ShownBeneathPicture, overlaySvg: string) => () => string {
  let overlayShown = ''
  return /** @purity non-pure */ (beneath, overlaySvg) => {
    // Why: every frame hands its picture; IF-1 touches no piece that is the same as the one shown (IMPS-2054).
    surface.showBeneathPicture(beneath.picture, beneath.shift)
    if (overlaySvg !== overlayShown) {
      overlayShown = overlaySvg
      surface.showMarqueeOverlaySvg(overlaySvg)
    }
    // Why: IR-4's census reads the pieces as one string, made only when a record asks (recordFrame).
    return /** @purity pure */ () => `${beneath.picture.head}${beneath.picture.pieces.map((one) => one.svg).join('')}</svg>${overlaySvg}`
  }
}

/** @purity non-pure */
function layOutFramePicture(
  parts: FrameLoopParts,
  document: Document,
  settings: DocumentSettings,
  regions: ScreenRegions,
  lent: LentDocumentLayout | null,
): { readonly drawnSettings: DocumentSettings; readonly layout: LayoutInView; readonly geometry: FrameValues['geometry']; readonly shapes: HeldShapes } {
  const { underPointer, shownTasks } = parts
  const diagnostics = delayDiagnosisNow(parts)
  // Trap: the drawn settings only; S-63 itself is never written for the diagnosis (DFC-1229).
  const drawnSettings = diagnostics === null ? settings : withProgressMarksShown(settings)
  const { layout, geometry, documentLayout, scheduleGeometry } = parts.drawnPictureAt({
    schedule: document.scheduleData,
    settings: drawnSettings,
    regions,
    taskGroupControlsHeightPx: parts.readEnvironment().taskGroupControlsHeightPx,
    selection: selectedObjectsIn(parts.readSession()),
    dualCursor: dualCursorDatesIn(parts.readSession()),
    delayDiagnosis: diagnostics?.drawing,
    parentTaskFamilies: parts.parentTasks.familiesFor(document.scheduleData, parts.readSession(), familyPointedIn(parts.readSession(), underPointer.hintHolder()), underPointer.grab()),
    shownTaskUids: shownTasks.shownSet(document.scheduleData),
    landedLink: landedLinkIn(parts.readSession()) ?? null,
  }, lent)
  return { drawnSettings, layout, geometry, shapes: { documentLayout, scheduleGeometry } }
}

// Spec: IMPS-2122, TX-13
/** @purity semi-pure-mutable */
function slopeLimitTextOf(parts: FrameLoopParts): string | null {
  const limit = parts.refusedSlopeLimit.read()
  return limit === null ? null : lengthTextOf(limit, slopeMinutesPerDayOf(projectOf(parts.readHeld().document.scheduleData)))
}

/** @purity non-pure */
function readScreenViewReadingsTaken(parts: FrameLoopParts, values: FrameValues, pointerRestedMs: number, hintTargetDwellMs: number): ScreenViewReadingsTaken {
  const { underPointer, shownTasks } = parts
  const { regions, layout, geometry } = values
  return {
    openedFileName: parts.readSession().fileFlow.openedFileName,
    ...parts.documentFileFlow.readFileSaved(),
    isAgentApiEnabled: isAgentApiEnabledIn(parts.readSession()),
    relayAddressHeld: parts.readRelayAddressHeld(),
    relayPageAddress: parts.readRelayPageAddressTold(),
    unusableMspdiValue: parts.documentFileFlow.readUnusableMspdiValue(),
    loopTaskNames: parts.documentFileFlow.readLoopTaskNames(),
    refusedTaskGroupIds: parts.documentFileFlow.readRefusedTaskGroupIds(),
    refusedSlopeLimit: slopeLimitTextOf(parts),
    refusedMergeItems: parts.refusedMergeItems.read(),
    tooDeepTaskGroup: parts.tooDeepTaskGroup.read(),
    keptParentTasks: parts.keptParentTasks.read(),
    themePreference: parts.readSession().screen.themePreference,
    pointer: underPointer.pointerAt(),
    pointerRestedMs,
    hintTargetDwellMs,
    iconUnderPointer: underPointer.iconUnderPointer(),
    isPointerOnHelp: underPointer.part()?.part === HELP_WINDOW_SURFACE,
    isPointerOnSearchWindow: underPointer.part()?.part === SEARCH_WINDOW_SURFACE,
    hintHolderUnderPointer: underPointer.hintHolder(),
    iconRowUnderPointer: underPointer.iconRow(),
    commandPaletteAt: parts.palettePlace.corner(regions, parts.readEnvironment()),
    isCommandPaletteAtDefaultCorner: parts.palettePlace.isAtDefaultCorner(regions, parts.readEnvironment()),
    taskGroupGrabbedAt: parts.grabCarry.readingAt(values, underPointer.pointerAt()),
    isRecordingInteractions: isRecordingInteractionsIn(parts.readSession()),
    selectedTaskGroupIds: parts.readSession().selection.chosenTaskGroups,
    selectedResourceUids: parts.readSession().selection.chosenResources,
    confirmation: questionIn(parts.readSession()),
    ...mergeReviewIn(parts.readSession()),
    ...importReportLinesIn(parts.readSession()),
    notifications: raisedNotificationsOf(parts.readSession()),
    canUndo: stepCount(parts.readHeld().history) > 0,
    canRedo: undoneStepCount(parts.readHeld().history) > 0,
    zoomEntranceEnds: parts.zoomEntranceEndsAt(values, parts.readHeld().document, parts.readEnvironment().taskGroupControlsHeightPx, parts.collectInputContext),
    ...parts.windows.readings(parts.readSession(), delayDiagnosisNow(parts), shownTasks.shownSet(), parts.documentFileFlow,
                             () => parts.delayDiagnosis.readLastDiagnosis(parts.readHeld().document)),
    ...parts.parentTasks.readings(parts.readSession(), parts.delayDiagnosis.isShown()),
    isDelayDiagnosisReportOpen: isDelayDiagnosisReportOpen(parts.delayDiagnosis.isShown(), parts.windows.report()),
    jumpRipple: parts.owedJump.rippleOf(parts.readSession().screen, layout, geometry, regions),
    primaryModifier: parts.screen?.primaryModifier,
    pageVersions: { builtAt: pageBuiltAt(), newestKnownGrsJsonVersion: GREATEST_KNOWN_SCHEMA_VERSION },
  }
}

/** @purity non-pure */
function showScheduleCanvasPicture(
  parts: FrameLoopParts, document: Document, drawnSettings: DocumentSettings, values: FrameValues, chosenObjects: Selection, shapes: HeldShapes,
): () => string {
  const { pointerPress, underPointer } = parts
  const { layout, geometry, regions } = values
  const beneath =
    parts.beneathPicture(
      shapes,
      document.scheduleData,
      drawnSettings,
      layout,
      geometry,
      regions,
      chosenObjects,
      'screen',
      parts.readSession().screen,
      dualCursorDrawnOf(parts.readSession(), underPointer.pointerAt()),
      rulerWeekdayWords(displayLanguageOf(parts.readSession())),
      underPointer.pointerAt(),
      underPointer.grab(),
      parts.watermark.shownIn(parts.readSession()),
      tentativeDependencyOf(parts, pointerPress.pressed(), underPointer.pointerAt(), document, drawnSettings, layout, geometry, regions),
    )
  const overlaySvg = marqueeOverlaySvg(document.scheduleData, drawnSettings, regions, parts.readSession().screen, marqueeRect(pointerPress.pressed(), underPointer.pointerAt()))
  return parts.showBeneathAndMarqueeOverlay(beneath, overlaySvg)
}

/** @purity non-pure */
function showScreenViewAndPlaceFocus(parts: FrameLoopParts, screen: ScreenWiring, screenView: ScreenView): void {
  parts.shownTooltipAndNotifications.holdShown(screenView)
  parts.pointerPress.holdScrollbarsShown(screenView.frame.scrollbars)
  parts.followTimedNotifications(standingNotificationsIn(parts.readSession()), parts.underPointer.part()?.notificationBoxReasons ?? [])
  screen.surface.showScreenView(screenView)
  // Trap: only after showScreenView; the field it focuses does not exist before the draw.
  parts.fieldFocusRetries.focusWantedField(screen.focusPropertyField)
  if (parts.owedOnNextFrame.takeSearchWordFocus()) screen.focusPropertyField?.(SEARCH_WORD_ROW)
  drainFieldEditPhaseChanges(parts, parts.readValues())
}

// Spec: IMPS-610, IMPS-611, IMPS-864
/** @purity non-pure */
export function runFrame(parts: FrameLoopParts, lent: LentDocumentLayout | null = null): void {
  parts.frameValues.clearOwed()
  const { pointerPress, shownTasks, screen } = parts
  const document = pointerPress.previewDocument() ?? parts.readHeld().document
  const pointerRestedMs = parts.readPointerRestedMs()
  const hintTargetDwellMs = parts.readHintTargetDwellMs()
  const stored = settingsOf(document)
  shownTasks.followFrame()
  parts.followPanelFace(parts)
  const panelWidth = propertiesPanelWidthOf(parts.readSession(), pointerPress.heldPropertiesPanelWidthPx())
  const regions = regionsFromScreen(environmentForRegionsOf(parts.readEnvironment(), panelWidth, shownTasks.appliedTables().length > 0), stored, (document.scheduleData.taskGroups ?? []).length)
  // Trap: not the preview; a longer bar would refit and shrink the axis under the drag.
  const view = parts.heldViewPlace.viewSettingsOnce(parts.readHeld().document, stored, regions)
  const settings = parts.grabCarry.scrolledView(view.settings)
  const { drawnSettings, layout, geometry, shapes } = layOutFramePicture(parts, document, settings, regions, lent)
  parts.tellNewCapStop(parts, layout)
  const chosenObjects = pruneChoiceTo(parts, selectionWithinPlacedTaskGroups(selectedObjectsIn(parts.readSession()), geometry, layout, document.scheduleData, drawnSettings, pointerPress.previewDocument() !== null))
  const values: FrameValues = {
    regions,
    layout,
    geometry,
    settingsMeasuredWith: stored,
    ...viewZoomValuesOf(view),
  }
  parts.frameValues.hold(values)
  if (writeOwedSight(parts, parts.owedOnNextFrame.takeOwedSight(), settings, values) || parts.owedJump.land(parts, values)) {
    ask(parts)
    return
  }
  const drawnSvg = showScheduleCanvasPicture(parts, document, drawnSettings, values, chosenObjects, shapes)
  /** @purity non-pure */
  const recordThisFrame = (): void => recordFrame(parts, parts.interactionRecorder, isRecordingInteractionsIn(parts.readSession()) ? drawnSvg() : '', layout)
  if (screen === undefined) {
    recordThisFrame()
    return
  }
  const screenView =
    screenViewFromRegions(
      regions,
      document.scheduleData,
      settings,
      chosenObjects,
      parts.readSession(),
      screenViewReadingsOf(document, regions, layout, heldWholeOf(pointerPress.pressed()), readScreenViewReadingsTaken(parts, values, pointerRestedMs, hintTargetDwellMs)),
    )
  showScreenViewAndPlaceFocus(parts, screen, screenView)
  owePartReread(parts)
  // Why: recorded once the focus is placed, so IR-1 reads where this frame left it.
  recordThisFrame()
}

/** @purity non-pure */
export function ask(parts: FrameLoopParts): void {
  if (parts.frameValues.isOwed()) return
  parts.frameValues.markOwed()
  atNextPaint(parts, /** @purity non-pure */ () => {
    payOwedPartReread(parts)
    return () => runAskedFrame(parts)
  })
}

// Spec: IMPS-2055, IMPS-2061
// Why: at the start of the next paint the host has laid out what was drawn, so the read costs no layout; it runs with
// the other reads of that paint, before any write there, an asked frame's included (atNextPaint).
/** @purity non-pure */
export function owePartReread(parts: FrameLoopParts): void {
  if (parts.frameValues.owePartReread()) atNextPaint(parts, () => payOwedPartReread(parts))
}

// Spec: IMPS-2055, IMPS-2061
// Why: the surface's next paint when it has one; a host with no surface takes its own, or runs at once.
/** @purity non-pure */
function atNextPaint(parts: FrameLoopParts, read: () => (() => void) | void): void {
  const raf = globalThis.requestAnimationFrame
  if (parts.screen?.atNextPaint !== undefined) parts.screen.atNextPaint(read)
  else if (typeof raf === 'function') raf(() => read()?.())
  else read()?.()
}

/** @purity non-pure */
function payOwedPartReread(parts: FrameLoopParts): void {
  if (!parts.frameValues.takePartReread()) return
  const values = parts.frameValues.read()
  if (values !== null) rereadPartAfterDraw(parts, values)
}

// Spec: OP-10
// Why: the first scroll writes the very zoom the fit drew, so it owes no frame of its own.
/** @purity pure */
function isFitPictureLeft(frame: FrameValues, document: Document): boolean {
  const { dayWidthPx, verticalZoom } = settingsOf(document)
  if (frame.unstoredZoom === null || !storedNamesAPlace(document, settingsOf(document))) return false
  return dayWidthPx !== frame.unstoredZoom.dayWidthPx || verticalZoom?.ratio !== frame.unstoredZoom.verticalZoom.ratio
}

/** @purity non-pure */
function drawAheadOfPaint(parts: FrameLoopParts): void {
  runAskedFrame(parts)
  // Why: the frame already asked for still comes; the input's own ask must not add a second one.
  parts.frameValues.markOwed()
}

// Spec: T-230
/** @purity non-pure */
export function drawReplacedDocument(parts: FrameLoopParts): void {
  if (parts.frameValues.isOwed() && parts.frameValues.isReplacedDocumentUndrawn()) drawAheadOfPaint(parts)
}

// Spec: T-230, OP-10, IMPS-2080
// Why: the picture on screen is the former document's or the former fit's, and its zoom and place would be written back.
/** @purity non-pure */
function drawChangedDocumentBefore(parts: FrameLoopParts, input: HumanInput): void {
  const frame = parts.readValues()
  if (frame === null || !parts.frameValues.isOwed()) return
  if (!parts.frameValues.isReplacedDocumentUndrawn() && !isFitPictureLeft(frame, parts.readHeld().document)) return
  if (!isUnpressedMove(parts, input)) drawAheadOfPaint(parts)
}

/** @purity non-pure */
export function receiveInputOnDrawnDocument(parts: FrameLoopParts, input: HumanInput): void {
  drawChangedDocumentBefore(parts, input)
  receiveInput(parts, input)
}

// Why: the change a press raises (a color swatch's click, FT-1) comes after the release asked this frame.
/** @purity non-pure */
function runAskedFrame(parts: FrameLoopParts): void {
  payOwedPartReread(parts)
  const values = parts.readValues()
  if (values !== null) spendFieldCommit(parts, values)
  takeTypedWindowInput(parts)
  // Why: a notch held over a replacement zooms the new document's own picture, not the one before it (T-230).
  if (parts.frameValues.isReplacedDocumentUndrawn() && parts.zoomNotches?.isHolding() === true) runFrame(parts)
  // Spec: IMPS-2080, CS-1, CE-1, NC-4, FT-2
  const heldNotchesFrame = parts.readValues()
  runFrame(parts, heldNotchesFrame === null ? null : applyHeldZoomNotches(parts, heldNotchesFrame))
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_PROPERTIES_PANEL_SIZES: {
  readonly 'S-171': number
  readonly 'S-602': number
  readonly 'S-603': number
  readonly 'S-604': number
  readonly 'S-605': number
  readonly 'S-606': number
} = {
  'S-171': 360,
  'S-602': 240,
  'S-603': 240,
  'S-604': 240,
  'S-605': 240,
  'S-606': 160,
}

// Spec: T-206
const NOT_STORED_PROPERTIES_PANEL_FLOOR: {
  readonly 'S-248': number
} = {
  'S-248': 160,
}

// Spec: T-206
const NOT_STORED_SCHEDULE_FILTER_BAR_SIZES: {
  readonly 'S-497': number
  readonly 'S-498': number
} = {
  'S-497': 24,
  'S-498': 12,
}

// Spec: T-206
const NOT_STORED_WATERMARK_NAME: {
  readonly 'S-99a': 'user'
} = {
  'S-99a': 'user',
}
// </generated>
