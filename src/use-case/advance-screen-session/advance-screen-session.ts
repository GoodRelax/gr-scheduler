// File: AdvanceScreenSession: advances the unsaved screen session by one event, and answers what the shell asks after a step: the document taken as saved (IMPS-979) and the resource choice pruned to the document (CP-32).
// @unit      UF-84   (docs/spec/05-07-design.md, table T-075)
// @component AdvanceScreenSession, layer UseCase (table T-062)
// @purity    pure
// @publishes table T-064 row PI-39

import {
  emptyAgentApiValues,
  stepAgentApiValues,
  type AgentApiValues,
  type AgentApiValuesEffect,
  type AgentApiValuesEvent,
} from './agent-api-values'
import {
  emptyFieldEntryValues,
  stepFieldEntryValues,
  type FieldEntryValues,
  type FieldEntryValuesEffect,
  type FieldEntryValuesEvent,
} from './field-entry-values'
import {
  emptyFileFlowValues,
  stepFileFlowValues,
  type FileFlowValues,
  type FileFlowValuesEffect,
  type FileFlowValuesEvent,
} from './file-flow-values'
import {
  emptyGestureValues,
  stepGestureValues,
  type GestureValues,
  type GestureValuesEffect,
  type GestureValuesEvent,
} from './gesture-values'
import {
  emptyInteractionRecordValues,
  stepInteractionRecordValues,
  type InteractionRecordValues,
  type InteractionRecordValuesEffect,
  type InteractionRecordValuesEvent,
} from './interaction-record-values'
import {
  emptyNotificationValues,
  stepNotificationValues,
  type NotificationValues,
  type NotificationValuesEffect,
  type NotificationValuesEvent,
} from './notification-values'
import {
  emptyScreenValues,
  stepScreenValues,
  type ScreenValues,
  type ScreenValuesEffect,
  type ScreenValuesEvent,
} from './screen-values'
import {
  emptySelectionValues,
  stepSelectionValues,
  type SelectionValues,
  type SelectionValuesEffect,
  type SelectionValuesEvent,
} from './selection-values'
import type { ScheduleData } from '../../entity/document-model/schedule/schedule'
import { listsOf } from '../edit-document/edit-document'
import { unchanged, type Step } from '../step-by-table/step-by-table'

export type {
  ArmKind,
  ArmModeArmedState,
  BaseChangeWay,
  PropertiesSubject,
  ScreenValues,
  ScreenValuesEvent,
} from './screen-values'
export type {
  SearchColumn,
  SearchWindowSession,
  SearchWindowTextSizeRow,
  SearchTable,
  TableView,
  TableWindow,
  TableRowVisibility,
  VisibilityTable,
} from './screen-values'
export type { EscapeTarget, WindowName } from '../../entity/document-model/screen-state/screen-state'
export type { CalendarDraft, CalendarDraftRange, CalendarDraftRangeSide, CalendarDraftRefusal } from './calendar-draft'
export {
  calendarCommandOf,
  calendarDraftOf,
  calendarDraftRefusalsOf,
  canAddRange,
  canDeleteRange,
  draftClockMinuteOf,
  exceptionsInStartOrder,
  hasCalendarDraftRefusal,
  otherHoursDayTypesOf,
  shownCalendarDraft,
  withExceptionAdded,
  withExceptionDayTyped,
  withExceptionDeleted,
  withExceptionKindToggled,
  withExceptionNameTyped,
  withRangeAdded,
  withRangeDeleted,
  withRangeTimeTyped,
  withWeekStart,
  withWeekdayToggled,
} from './calendar-draft'
export {
  NO_ROW_CHECKED,
  SEARCH_WINDOW_TEXT_SIZE_ROWS,
  VISIBILITY_TABLES,
  armedOf,
  emptySearchWindowSession,
  isHelpStandingIn,
  isToolWindowOpenIn,
  tableViewOf,
  tableWindowOf,
} from './screen-values'
export type {
  CreatedSubject,
  FileFlowDocumentFormat,
  FileFlowImportAnswer,
  FileFlowOpenRoute,
  FileFlowOwedAction,
  FileFlowQuestion,
  FileFlowSkippedPredecessorLink,
  FileFlowSurfaceName,
  FileFlowWriteForm,
  FileOperationState,
} from './file-flow-values'
export type { PressedOn } from './gesture-values'
export type { NotificationReason, StandingNotification } from './notification-values'
export { NOTIFICATION_DISPLAY_OF_REASON, NOTIFICATION_MANNER_OF_REASON, NOTIFICATION_WORDS_ROW_OF_REASON } from './notification-values'
export type { TableViewChanges, TableViewsHeld } from './schedule-filter'
export {
  appliedTablesOf,
  shownTaskUidsOf,
  isFilteredByChecks,
  jumpViewChangesOf,
  searchViewWithCreated,
  tableViewWriteParts,
  taskUidsOf,
  viewWithFilterOff,
} from './schedule-filter'
export {
  DIFFERENCE_REVIEW_ROW,
  NO_OBJECTS_SELECTED,
  OPEN_CHOOSER_ROW,
  dualCursorDatesIn,
  dualCursorFollowingIn,
  fieldFocusWantedIn,
  fileOperationKindIn,
  importReportLinesIn,
  isAgentApiEnabledIn,
  isAnySurfaceStanding,
  isChangingDocumentIn,
  isDeliveringNoticesIn,
  isEditingFieldIn,
  isFlowSurface,
  isQuestionAskedIn,
  isRecordingInteractionsIn,
  landedLinkIn,
  mergeReviewIn,
  openSurfaceNameIn,
  panelShowingIn,
  questionIn,
  selectedObjectsIn,
  standingNotificationsIn,
} from './session-readings'
export type { ConfirmationQuestion, ImportRefusalRow, StartupNotificationReason } from './outcome-notification-reasons'
export {
  CONFIRMATION_MANNER,
  COPY_REFUSED_REASON,
  HEIGHT_CEILING_REASON,
  NOTHING_TO_DO_REASON,
  PICTURE_COPIED_REASON,
  PROMPT_COPIED_REASON,
  ACTUAL_TO_PLANNED_DURATION_CHANGED_REASON,
  SEAM_ABSENT_REASON,
  STACK_SAFETY_CAP_REASON,
  WORKING_TIMES_UNLIKE_DAY_REASON,
  discardQuestionOf,
  grsResetEntryPressedOf,
  noWorkingWeekdayReason,
  notificationCountsOfImportRefusals,
  notificationReasonOfRefusals,
  reasonOfImportRefusal,
  reasonOfWriteRefusal,
} from './outcome-notification-reasons'

export interface ScreenSession {
  readonly screen: ScreenValues
  readonly notifications: NotificationValues
  readonly gesture: GestureValues
  readonly fileFlow: FileFlowValues
  readonly fieldEntry: FieldEntryValues
  readonly selection: SelectionValues
  readonly interactionRecord: InteractionRecordValues
  readonly agentApi: AgentApiValues
}

export type SessionEvent =
  | ScreenValuesEvent
  | NotificationValuesEvent
  | GestureValuesEvent
  | FileFlowValuesEvent
  | FieldEntryValuesEvent
  | SelectionValuesEvent
  | InteractionRecordValuesEvent
  | AgentApiValuesEvent

export type SessionEffect =
  | ScreenValuesEffect
  | NotificationValuesEffect
  | GestureValuesEffect
  | FileFlowValuesEffect
  | FieldEntryValuesEffect
  | SelectionValuesEffect
  | InteractionRecordValuesEffect
  | AgentApiValuesEffect

export const emptyScreenSession: ScreenSession = {
  screen: emptyScreenValues,
  notifications: emptyNotificationValues,
  gesture: emptyGestureValues,
  fileFlow: emptyFileFlowValues,
  fieldEntry: emptyFieldEntryValues,
  selection: emptySelectionValues,
  interactionRecord: emptyInteractionRecordValues,
  agentApi: emptyAgentApiValues,
}

// Why: a Record per region fails to compile on a missing event; the rest are screen events.
const IS_NOTIFICATION_EVENT: { readonly [T in NotificationValuesEvent['type']]: true } = {
  notificationRaised: true,
  notificationTimeElapsed: true,
  newestNotificationDismissAsked: true,
  notificationDismissPressed: true,
  documentReplaced: true,
  changeDelivered: true,
}

const IS_GESTURE_EVENT: { readonly [T in GestureValuesEvent['type']]: true } = {
  pointerPressed: true,
  pointerReleased: true,
  pressInterrupted: true,
  taskGroupGrabTravelPassed: true,
  entryRepeatTimeElapsed: true,
}

const IS_FILE_FLOW_EVENT: { readonly [T in FileFlowValuesEvent['type']]: true } = {
  documentOpenAsked: true,
  agentDocumentHanded: true,
  agentReopenAsked: true,
  documentFileWriteAsked: true,
  openChoiceAnswered: true,
  mergeMappingAnswered: true,
  confirmationAnswered: true,
  changeQuestionRaised: true,
  newDocumentEntryPressed: true,
  grsResetEntryPressed: true,
  flowSurfaceClosed: true,
  documentFileRead: true,
  limitationsAccepted: true,
  baselineQuestionRaised: true,
  missingReferenceQuestionRaised: true,
  documentOpenFailed: true,
  mergeMappingAsked: true,
  brokenSpotsAsked: true,
  brokenSpotsAccepted: true,
  documentOpenApplied: true,
  overwriteQuestionRaised: true,
  documentFileSaved: true,
  diagnosticFixBackupSaved: true,
  documentFileWriteEnded: true,
  documentEditApplied: true,
  newDocumentApplied: true,
  startupDocumentHeld: true,
}

const IS_FIELD_ENTRY_EVENT: { readonly [T in FieldEntryValuesEvent['type']]: true } = {
  fieldFocusAsked: true,
  creationApplied: true,
  fieldFocusWithdrawn: true,
  fieldEditBegan: true,
  fieldEditEnded: true,
  choiceMoved: true,
}

const IS_SELECTION_EVENT: { readonly [T in SelectionValuesEvent['type']]: true } = {
  objectsPicked: true,
  emptyAreaClicked: true,
  selectionEscapePressed: true,
  selectionSettleKeyPressed: true,
  selectionCleared: true,
  selectionPruned: true,
  createdTaskSelected: true,
  createdCommentBoxSelected: true,
  taskGroupsPicked: true,
  createdTaskGroupSelected: true,
  resourcesPicked: true,
  copyTaken: true,
}

const IS_INTERACTION_RECORD_EVENT: { readonly [T in InteractionRecordValuesEvent['type']]: true } = {
  interactionRecordToggled: true,
  interactionRecordHandOutFailed: true,
}

const IS_AGENT_API_EVENT: { readonly [T in AgentApiValuesEvent['type']]: true } = {
  agentApiEntryPressed: true,
  rememberedEnablingLoaded: true,
  relayLinkOpenAsked: true,
  relayLinkCloseAsked: true,
  relayLinkOpened: true,
  relayLinkAdmitted: true,
  relayLinkClosed: true,
  relayRetryDelayPassed: true,
}

/** @purity pure */
function isNotificationEvent(event: SessionEvent): event is NotificationValuesEvent {
  return Object.hasOwn(IS_NOTIFICATION_EVENT, event.type)
}

/** @purity pure */
function isGestureEvent(event: SessionEvent): event is GestureValuesEvent {
  return Object.hasOwn(IS_GESTURE_EVENT, event.type)
}

/** @purity pure */
function isFileFlowEvent(event: SessionEvent): event is FileFlowValuesEvent {
  return Object.hasOwn(IS_FILE_FLOW_EVENT, event.type)
}

/** @purity pure */
function isFieldEntryEvent(event: SessionEvent): event is FieldEntryValuesEvent {
  return Object.hasOwn(IS_FIELD_ENTRY_EVENT, event.type)
}

/** @purity pure */
function isSelectionEvent(event: SessionEvent): event is SelectionValuesEvent {
  return Object.hasOwn(IS_SELECTION_EVENT, event.type)
}

/** @purity pure */
function isInteractionRecordEvent(event: SessionEvent): event is InteractionRecordValuesEvent {
  return Object.hasOwn(IS_INTERACTION_RECORD_EVENT, event.type)
}

/** @purity pure */
function isAgentApiEvent(event: SessionEvent): event is AgentApiValuesEvent {
  return Object.hasOwn(IS_AGENT_API_EVENT, event.type)
}

/** @purity pure */
function composed<K extends keyof ScreenSession>(
  session: ScreenSession,
  region: K,
  step: Step<ScreenSession[K], SessionEffect>,
): Step<ScreenSession, SessionEffect> {
  if (step.state !== session[region]) {
    return { state: { ...session, [region]: step.state }, effects: step.effects }
  }
  if (step.effects.length === 0) return unchanged(session)
  return { state: session, effects: step.effects }
}

// Spec: SF-2, SF-3, SF-8, SS-5
/** @purity pure */
export function advanceScreenSession(
  session: ScreenSession,
  event: SessionEvent,
): Step<ScreenSession, SessionEffect> {
  if (isNotificationEvent(event)) return composed(session, 'notifications', stepNotificationValues(session.notifications, event))
  if (isGestureEvent(event)) return composed(session, 'gesture', stepGestureValues(session.gesture, event))
  if (isFileFlowEvent(event)) return composed(session, 'fileFlow', stepFileFlowValues(session.fileFlow, event))
  if (isFieldEntryEvent(event)) return composed(session, 'fieldEntry', stepFieldEntryValues(session.fieldEntry, event))
  if (isSelectionEvent(event)) return composed(session, 'selection', stepSelectionValues(session.selection, event))
  if (isInteractionRecordEvent(event)) {
    return composed(session, 'interactionRecord', stepInteractionRecordValues(session.interactionRecord, event))
  }
  if (isAgentApiEvent(event)) return composed(session, 'agentApi', stepAgentApiValues(session.agentApi, event))
  return composed(session, 'screen', stepScreenValues(session.screen, event))
}

// Spec: FR-081
// Why: the choice stays within the document (CP-32); a resource the write took away is dropped from the chosen ones.
/** @purity pure */
export function chosenResourcePruningOf(session: ScreenSession, schedule: ScheduleData): readonly SessionEvent[] {
  const chosen = session.selection.chosenResources
  const kept = chosen.filter((uid) => listsOf(schedule).resources.some((one) => one.uid === uid))
  return kept.length === chosen.length ? [] : [{ type: 'resourcesPicked', chosenResources: kept }]
}

const UNSAVED_MARK_DROPPING_EVENTS: ReadonlySet<SessionEvent['type']> = new Set([
  'documentFileSaved',
  'documentOpenApplied',
  'newDocumentApplied',
  'startupDocumentHeld',
])

// Spec: IMPS-979
// Why: the document held when the unsaved mark drops becomes the saved one; any other event keeps the one already kept.
/** @purity pure */
export function savedDocumentAfter<TDocument>(
  event: SessionEvent,
  after: ScreenSession,
  held: TDocument,
  kept: TDocument,
): TDocument {
  if (!UNSAVED_MARK_DROPPING_EVENTS.has(event.type)) return kept
  return after.fileFlow.currentUnsavedEditsState.kind === 'nothingUnsaved' ? held : kept
}
