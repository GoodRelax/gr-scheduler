// File: SingleHtmlShell frame loop: answers the values the shell reads from the current session (PI-39 ScreenSession).
// @unit      UF-226  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    pure

import type { DualCursorSide } from '../../entity/document-model/screen-state/screen-state'
import { emptySelection, type Selection } from '../../entity/document-model/selection/selection'
import type { pointerWalkOf } from '../../entity/layout-engine/item-hit-area/item-hit-area'
import {
  NOTICE_MANNER_OF_REASON,
  isHelpStandingIn,
  type FileFlowQuestion,
  type FileFlowSurfaceName,
  type FileOperationState,
  type NoticeReason,
  type ScreenSession,
  type ScreenValues,
  type ScreenValuesEvent,
  type StandingNotice,
} from '../../use-case/advance-screen-session/advance-screen-session'
import { KEY } from '../../adapter/input-command-translator/input-command-translator'
import { UI_PART_NAMES, type RaisedNotice } from '../../adapter/screen-renderer/screen-renderer'
import type { ScreenViewReadingsTaken } from './frame-run'

// Why: siblings read these in top-level initializers; this file takes no folder value, so no cycle reaches them.
export const DELAY_DIAGNOSTICS_REPORT_SURFACE = 'Delay Diagnosis Report'

export const RESOURCE_LIST_SURFACE = UI_PART_NAMES['U-49']

export const PROPERTIES_PANEL_SURFACE = 'Properties Panel'

export const SEARCH_PANEL_SURFACE = 'Search Window'

// Why: a hold made before the frame loop's hands reads the screen machines and moves them through this link (T-280).
export interface ScreenLink {
  readonly read: () => ScreenValues
  readonly send: (event: ScreenValuesEvent) => void
}

// Trap: spelled as dom-input-source.ts delivers them; Tab moves the focus the person's way.
export const FIELD_FOCUS_WITHDRAWING_KEYS: ReadonlySet<string> = new Set([KEY.escape, 'Tab'])

export const OPEN_CHOOSER_ROW: FileFlowSurfaceName = 'U-56'

export const DIFFERENCE_REVIEW_ROW: FileFlowSurfaceName = 'U-61'

const FLOW_SURFACE_ROWS: ReadonlySet<string> = new Set<FileFlowSurfaceName>([OPEN_CHOOSER_ROW, DIFFERENCE_REVIEW_ROW, 'U-62'])

type PanelShowing = 'selection' | 'documentSettings' | null

/** @purity pure */
export function openSurfaceNameIn(session: ScreenSession): string | null {
  const open = session.screen.currentOpenSurfaceState
  return open.kind === 'open' ? open.surfaceName : null
}

/** @purity pure */
export function dualCursorFollowingIn(session: ScreenSession): DualCursorSide | null {
  const mode = session.screen.currentDualCursorModeState
  if (mode.kind === 'off') return null
  return mode.child.kind === 'placingCursorA' ? 'cursorA' : 'cursorB'
}

/** @purity pure */
export function panelShowingIn(session: ScreenSession): PanelShowing {
  const content = session.screen.currentPropertiesPanelContentState.kind
  if (content === 'hidden') return null
  return content === 'selectionDisplayed' ? 'selection' : 'documentSettings'
}

// Spec: NT-3, T-286
/** @purity pure */
export function standingNoticesIn(session: ScreenSession): readonly StandingNotice[] {
  const onScreen = session.notices.currentNoticeDisplayState
  return onScreen.kind === 'shown' ? onScreen.standing : []
}

/** @purity pure */
export function isDeliveringNoticesIn(session: ScreenSession): boolean {
  return session.notices.currentChangeDeliveryState.kind === 'delivering'
}

/** @purity pure */
export function importReportLinesIn(session: ScreenSession) {
  const { droppedTaskNames, missingTaskNames, exceptionDaysWithUnreadTimes, reportedCounts } = session.fileFlow
  return { droppedTaskNames, missingTaskNames, exceptionDaysWithUnreadTimes, reportedCounts }
}

// Spec: NT-5
/** @purity pure */
export function raisedNoticesOf(session: ScreenSession): readonly RaisedNotice[] {
  return standingNoticesIn(session).map((one) => ({
    manner: NOTICE_MANNER_OF_REASON[one.reason as NoticeReason],
    reason: one.reason,
    affectedCount: one.affectedCount,
    ...(one.callerName == null ? {} : { callerName: one.callerName }),
  }))
}

// Spec: EL-16, EL-19, FR-098
/** @purity pure */
export function landedLinkIn(session: ScreenSession): Parameters<typeof pointerWalkOf>[2] {
  const mark = session.screen.currentLandingMarkDisplayState
  return mark.kind === 'shown' ? mark.landedLink : null
}

// Spec: AG-9, WS-2, T-289
/** @purity pure */
export function isChangingDocumentIn(session: ScreenSession): boolean {
  return session.gesture.currentPointerPressState.kind === 'changingDocument'
}

/** @purity pure */
export function isAgentApiEnabledIn(session: ScreenSession): boolean {
  return session.agentApi.currentAgentApiEnablingState.kind === 'enabled'
}

// Why: one empty selection for nothingSelected: the shell compares selections by identity.
export const NO_OBJECTS_SELECTED: Selection = emptySelection()

/** @purity pure */
export function selectedObjectsIn(session: ScreenSession): Selection {
  const state = session.selection.currentSelectionState
  return state.kind === 'objectsSelected' ? state.selectedObjects : NO_OBJECTS_SELECTED
}

/** @purity pure */
export function isQuestionAskedIn(session: ScreenSession): boolean {
  return session.fileFlow.currentConfirmationState.kind === 'questionAsked'
}

// Spec: IMPS-1877, T-280
/** @purity pure */
export function isAnySurfaceStanding(session: ScreenSession): boolean {
  return openSurfaceNameIn(session) !== null || isHelpStandingIn(session.screen) || isQuestionAskedIn(session)
}

/** @purity pure */
export function questionIn(session: ScreenSession): FileFlowQuestion | null {
  const confirmation = session.fileFlow.currentConfirmationState
  return confirmation.kind === 'questionAsked' ? confirmation.question : null
}

/** @purity pure */
export function fileOperationKindIn(session: ScreenSession): FileOperationState['kind'] {
  return session.fileFlow.currentFileOperationState.kind
}

/** @purity pure */
export function mergeReviewIn(
  session: ScreenSession,
): Pick<ScreenViewReadingsTaken, 'mergeCandidates' | 'unreadColumns' | 'leftOutTaskNames'> {
  const operation = session.fileFlow.currentFileOperationState
  if (operation.kind === 'awaitingBrokenSpotsAnswer') {
    return { mergeCandidates: [], unreadColumns: operation.unreadColumns, leftOutTaskNames: operation.leftOutTaskNames }
  }
  if (operation.kind !== 'awaitingMergeMapping') return { mergeCandidates: [], unreadColumns: [], leftOutTaskNames: null }
  return { mergeCandidates: operation.mergeCandidates, unreadColumns: operation.unreadColumns, leftOutTaskNames: null }
}

/** @purity pure */
export function isFlowSurface(surfaceName: string): surfaceName is FileFlowSurfaceName {
  return FLOW_SURFACE_ROWS.has(surfaceName)
}

/** @purity pure */
export function fieldFocusWantedIn(session: ScreenSession): string | null {
  const edit = session.fieldEntry.currentFieldEditState
  return edit.kind === 'fieldFocusWanted' ? edit.fieldRow : null
}

/** @purity pure */
export function isEditingFieldIn(session: ScreenSession): boolean {
  return session.fieldEntry.currentFieldEditState.kind === 'editingField'
}

/** @purity pure */
export function isRecordingInteractionsIn(session: ScreenSession): boolean {
  return session.interactionRecord.currentInteractionRecordingState.kind === 'recordingInteractions'
}
