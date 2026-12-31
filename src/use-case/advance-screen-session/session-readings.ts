// File: AdvanceScreenSession: answers the values the shell reads from the current session (PI-39 ScreenSession).
// @unit      UF-292  (docs/spec/05-07-design.md, table T-075)
// @component AdvanceScreenSession, layer UseCase (table T-062)
// @purity    pure

import type { DualCursorSide } from '../../entity/document-model/screen-state/screen-state'
import { emptySelection, type Selection } from '../../entity/document-model/selection/selection'
import type { ScreenSession } from './advance-screen-session'
import type { FileFlowQuestion, FileFlowSurfaceName, FileFlowValuesStateCarried, FileOperationState } from './file-flow-values'
import type { StandingNotification } from './notification-values'
import { isHelpStandingIn, type ScreenValuesStateCarried } from './screen-values'

export const OPEN_CHOOSER_ROW: FileFlowSurfaceName = 'U-56'

export const DIFFERENCE_REVIEW_ROW: FileFlowSurfaceName = 'U-61'

// Spec: OP-24, IMPS-1033, T-290
// Why: every surface the file flow raises tells the flow when it closes; U-72 and U-73 left out kept the flow waiting after Cancel.
const FLOW_SURFACE_ROWS: ReadonlySet<string> = new Set<FileFlowSurfaceName>([OPEN_CHOOSER_ROW, DIFFERENCE_REVIEW_ROW, 'U-62', 'U-72', 'U-73'])

type PanelShowing = 'selection' | 'documentSettings' | null

/** @purity pure */
export function openSurfaceNameIn(session: ScreenSession): string | null {
  const open = session.screen.currentDialogDisplayState
  return open.kind === 'open' ? open.surfaceName : null
}

/** @purity pure */
export function dualCursorFollowingIn(session: ScreenSession): DualCursorSide | null {
  const mode = session.screen.currentDualCursorModeState
  if (mode.kind === 'off') return null
  return mode.child.kind === 'placingCursorA' ? 'cursorA' : 'cursorB'
}

// Spec: S-65, DC-7, PI-39
// Why: the same reference the state carries, not a copy: drawn-picture-hold.ts reuses the picture while dualCursor is the same object.
/** @purity pure */
export function dualCursorDatesIn(session: ScreenSession): ScreenValuesStateCarried['dualCursor'] | null {
  const mode = session.screen.currentDualCursorModeState
  return mode.kind === 'on' ? mode.dualCursor : null
}

/** @purity pure */
export function panelShowingIn(session: ScreenSession): PanelShowing {
  const content = session.screen.currentPropertiesPanelContentState.kind
  if (content === 'hidden') return null
  return content === 'selectionDisplayed' ? 'selection' : 'documentSettings'
}

// Spec: NT-3, T-286
/** @purity pure */
export function standingNotificationsIn(session: ScreenSession): readonly StandingNotification[] {
  const onScreen = session.notifications.currentNotificationDisplayState
  return onScreen.kind === 'shown' ? onScreen.standing : []
}

/** @purity pure */
export function isDeliveringNoticesIn(session: ScreenSession): boolean {
  return session.notifications.currentChangeDeliveryState.kind === 'delivering'
}

/** @purity pure */
export function importReportLinesIn(session: ScreenSession) {
  const { droppedTaskNames, skippedPredecessorLinks, removedParentReferences, skippedBaselines, missingTaskNames, exceptionDaysWithUnreadTimes, reportedCounts } = session.fileFlow
  return { droppedTaskNames, skippedPredecessorLinks, removedParentReferences, skippedBaselines, missingTaskNames, exceptionDaysWithUnreadTimes, reportedCounts }
}

// Spec: EL-16, EL-19, FR-098
/** @purity pure */
export function landedLinkIn(session: ScreenSession): ScreenValuesStateCarried['landedLink'] {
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
): MergeReview {
  const operation = session.fileFlow.currentFileOperationState
  if (operation.kind === 'awaitingBrokenSpotsAnswer') {
    const { unreadColumns, leftOutTaskNames, cutTexts, leftOutHyperlinkUrls } = operation
    return { mergeCandidates: [], unreadColumns, leftOutTaskNames, cutTexts, leftOutHyperlinkUrls }
  }
  const none = { leftOutTaskNames: null, cutTexts: [], leftOutHyperlinkUrls: [] }
  if (operation.kind !== 'awaitingMergeMapping') return { mergeCandidates: [], unreadColumns: [], ...none }
  return { mergeCandidates: operation.mergeCandidates, unreadColumns: operation.unreadColumns, ...none }
}

type MergeReview = Pick<FileFlowValuesStateCarried, 'mergeCandidates' | 'unreadColumns' | 'cutTexts' | 'leftOutHyperlinkUrls'> & {
  readonly leftOutTaskNames: FileFlowValuesStateCarried['leftOutTaskNames'] | null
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
