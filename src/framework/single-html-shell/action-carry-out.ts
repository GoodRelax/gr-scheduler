// File: SingleHtmlShell frame loop: carries out the action the translator returned (table T-036) -- hands document changes, undo, file asks, copies and the like to the gate, the flows and the effects, stands on what was created, and shows the choice on the properties panel (FR-072).
// @unit      UF-237  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import type { Selection } from '../../entity/document-model/selection/selection'
import { utcOffsetOfKey, type ScheduleData } from '../../entity/document-model/schedule/schedule'
import { stepCount } from '../../entity/document-model/edit-history/edit-history'
import type { ReplacementCall } from '../../use-case/apply-document-change/apply-document-change'
import { listsOf, settingsOf } from '../../use-case/edit-document/edit-document'
import {
  NO_OBJECTS_SELECTED,
  isAnySurfaceStanding,
  isEditingFieldIn,
  isQuestionAskedIn,
  selectedObjectsIn,
  type CreatedSubject,
  type FileFlowOwedAction,
  type FileFlowWriteForm,
  type PropertiesSubject,
  type ScreenSession,
  type SessionEvent,
} from '../../use-case/advance-screen-session/advance-screen-session'
import type { FileStore } from '../../adapter/file-gateway/file-gateway'
import {
  commandFromInput,
  type InputAction,
  type PointerInput,
  NOTIFICATION_REASON_OF_SPENT_ENTRANCE,
  changeQuestionRaisedBy,
} from '../../adapter/input-command-translator/input-command-translator'
import {
  displayLanguageOf,
  type DisplayLanguage,
} from '../../adapter/screen-renderer/screen-renderer'
import {
  imageToJsonPromptText,
  imageToJsonSchemaFile,
} from '../../use-case/import-schedule-from-image/import-schedule-from-image'
import { writeClipboard, type Clipboard } from '../../adapter/clipboard-gateway/clipboard-gateway'
import { clearBrowserStoredForReset } from './browser-stored-values'
import { copyForPaste, placeCopyDrag, pasteWhatWasCopied } from './copy-and-paste'
import {
  GREATEST_KNOWN_SCHEMA_VERSION,
  OPEN_ROUTE_FROM_CHOOSER,
  OPEN_ROUTE_REOPEN,
  pngOrNotification,
} from './document-file-flow'
import {
  drainFieldEditPhaseChanges,
  isCreatedNameEndedIn,
  isTimeShiftWrite,
  FIELD_FOCUS_WITHDRAWN,
  FIELD_ROW_OF_IN_PLACE_TARGET,
} from './field-entry'
import { isWholeScheduleShiftWrite } from '../../use-case/shift-whole-schedule/shift-whole-schedule'
import { repeatTimesOfHeldEntry } from './frame-clock-wakes'
import { logAgentChangeTakenBack } from './page-log'
import { readInstantOfWrite, readLocalMoment, readSystemStandardTimeZone } from './clock-readers'
import {
  COPY_REFUSED_REASON,
  NOTHING_TO_DO_REASON,
  PICTURE_COPIED_REASON,
  PROMPT_COPIED_REASON,
  SEAM_ABSENT_REASON,
  STACK_SAFETY_CAP_REASON,
  discardQuestionOf,
} from '../../use-case/advance-screen-session/advance-screen-session'
import type { FrameLoopParts, FrameValues } from './frame-loop'
import { downloadPageAddress } from '../../adapter/screen-renderer/screen-renderer'
import { relayPageAddressOf } from './agent-api-relay-link'
import { EDITED_BY_SCREEN, forgetReplacedDocument, undoneStepCount } from './document-write-gate'

const TIME_SHIFT_APPLIED: SessionEvent = { type: 'timeShiftApplied' }
const WHOLE_SCHEDULE_SHIFT_APPLIED: SessionEvent = { type: 'wholeScheduleShiftApplied' }
const TASK_GROUP_GRAB_TRAVEL_PASSED: SessionEvent = { type: 'taskGroupGrabTravelPassed' }
export const SELECTION_CLEARED: SessionEvent = { type: 'selectionCleared' }
const AGENT_API_ENTRY_PRESSED: SessionEvent = { type: 'agentApiEntryPressed' }
const SAVE_WRITE_FORM: FileFlowWriteForm = { kind: 'save' }

const PERCENT_PER_WHOLE = 100

// Spec: FR-035, S-234
// Why: the scale message names the display scale as a percent; the document holds it as a ratio (absent: 1).
/** @purity pure */
function displayScalePercentOf(settings: DocumentSettings): number {
  return Math.round((settings.displayScaleRatio ?? 1) * PERCENT_PER_WHOLE)
}

type PanelSubjectPick = 'objects' | 'taskGroups' | 'inferredFromShownPanel'

// Spec: IMPS-95
// Why: both selections stand at once (SK-19); a choice that moved the task groups alone was a task group pick, so the panel shows the task group.
/** @purity pure */
function subjectOfChoice(selection: Selection, taskGroupIds: readonly string[], session: ScreenSession, pick: PanelSubjectPick): PropertiesSubject | null {
  if (selection.items.length === 0 && taskGroupIds.length === 0) return null
  const content = session.screen.currentPropertiesPanelContentState
  const heldTaskGroups = content.kind === 'selectionDisplayed' ? content.subject.taskGroupIds : []
  const hasTaskGroupsMoved = heldTaskGroups.length !== taskGroupIds.length || heldTaskGroups.some((one, at) => one !== taskGroupIds[at])
  const isTaskGroupPick = taskGroupIds.length > 0 && (pick === 'taskGroups' || (pick === 'inferredFromShownPanel' && hasTaskGroupsMoved))
  return { selection: isTaskGroupPick ? NO_OBJECTS_SELECTED : selection, taskGroupIds }
}

// Spec: IMPS-1955, IMPS-1956
/** @purity pure */
function taskGroupsChosenWith(chosen: readonly string[], taskGroupId: string, isExtending: boolean): readonly string[] {
  if (!isExtending) return [taskGroupId]
  return chosen.includes(taskGroupId) ? chosen.filter((one) => one !== taskGroupId) : [...chosen, taskGroupId]
}

// Spec: IMPS-988, UN-19
// Trap: clear before the reload; the other way round the reloaded page starts with the old values.
/** @purity non-pure */
function resetGrs(pageReload: (() => void) | undefined): void {
  clearBrowserStoredForReset()
  pageReload?.()
}

/** @purity semi-pure-mutable */
function startingAfreshCall(emptyDocument: Document): ReplacementCall {
  const document = startedDocumentOf(emptyDocument, readLocalMoment(), readSystemStandardTimeZone())
  return { row: 'RD-7', document, editedBy: EDITED_BY_SCREEN, updatedAt: readInstantOfWrite() }
}

// Spec: BK-4, WT-9, FR-156
/** @purity pure */
export function startedDocumentOf(emptyDocument: Document, created: string, scheduleDataTimeZone: string): Document {
  const schedule = emptyDocument.scheduleData
  const utcOffset = utcOffsetOfKey(scheduleDataTimeZone) ?? schedule.scheduleDataTimeZone.utcOffset
  return {
    ...emptyDocument,
    scheduleData: {
      ...schedule,
      highestIssuedUid: 0,
      scheduleDataTimeZone: { utcOffset },
      project: { ...schedule.project, creationDate: created },
    },
  }
}

// Spec: FR-091, HF-14, FR-019, AR-5, IMPS-829
/** @purity pure */
function creationAppliedOf(
  schedule: ScheduleData,
  created: CreatedSubject,
): { readonly chosen: SessionEvent; readonly panel: PanelSubjectPick } | null {
  const lists = listsOf(schedule)
  switch (created.kind) {
    case 'task':
      if (!lists.tasks.some((one) => one.uid === created.uid)) return null
      return { chosen: { type: 'createdTaskSelected', createdTaskUid: created.uid }, panel: 'objects' }
    case 'taskGroup':
      if (!lists.taskGroups.some((one) => one.id === created.taskGroupId)) return null
      return { chosen: { type: 'createdTaskGroupSelected', createdTaskGroupId: created.taskGroupId }, panel: 'taskGroups' }
    case 'commentBox':
      if (!lists.commentBoxes.some((one) => one.id === created.id)) return null
      return { chosen: { type: 'createdCommentBoxSelected', createdCommentBoxId: created.id }, panel: 'objects' }
  }
}

// Spec: FR-068, IC-115, IO-10, IMPS-1084
// Why: the clipboard goes first: it needs the page focused, and the download's own display can take it.
/** @purity non-pure */
function copyPromptAndHandSchema(seam: Clipboard, files: FileStore | undefined, language: DisplayLanguage): Promise<boolean> {
  const text = imageToJsonPromptText(language, GREATEST_KNOWN_SCHEMA_VERSION)
  const copying = writeClipboard(seam, { kind: 'document', text })
  const schemaFile = imageToJsonSchemaFile()
  files?.downloadFile?.(schemaFile.fileName, new TextEncoder().encode(schemaFile.text))
  return copying.then((writing) => writing.ok)
}

// Spec: FR-039, SE-1, SE-2, SE-3, SE-4, SE-5, IMPS-1244
// Trap: kept apart from the notifications region, so notifications= and the Esc / Enter levels never see it.
// Trap: the number is the held value after the press was carried out, so a write refused (WS-2, a confirmation standing) shows the scale that really stands.
/** @purity non-pure */
export function showDisplayScaleMessage(parts: FrameLoopParts, shown: { readonly end: 'max' | 'min' | null }): void {
  const percent = displayScalePercentOf(settingsOf(parts.readHeld().document))
  parts.sendToSession({ type: 'displayScaleStepped', percent, end: shown.end }, parts.readValues())
}

// Spec: ZE-5, SE-3, SE-4, SE-5
// Why: the same one message as the display scale's, so a vertical-axis end and a scale press replace each other rather than stack; the number is zoomY as a rounded percent.
/** @purity non-pure */
export function showVerticalZoomEndMessage(parts: FrameLoopParts, shown: { readonly end: 'max' | 'min'; readonly zoomY: number }): void {
  const percent = Math.round(shown.zoomY * PERCENT_PER_WHOLE)
  parts.sendToSession({ type: 'verticalZoomEndReached', percent, end: shown.end }, parts.readValues())
}

// Spec: IMPS-774
// Trap: judge the press, not the pointer now, or a pixel of drift stops the repeat.
/** @purity non-pure */
export function repeatHeldEntry(parts: FrameLoopParts): void {
  const frame = parts.readValues()
  const press = parts.pointerPress.pressed()
  if (frame === null || press === null) return
  // Trap: phase must become up; a down answers nothing but the press question.
  const continuation: PointerInput = { ...press.at, phase: 'up' }
  const context = parts.collectInputContext(frame)
  carryOutAction(parts, commandFromInput(continuation, context).action, frame)
  parts.ask()
  parts.tickEntryRepeat(repeatTimesOfHeldEntry().intervalMs)
}

// Why: the person pressed yes, so the browser lets the tab open; the document stays here, as QN-19 says (AG-12 (2)).
/** @purity non-pure */
function openRelayPage(parts: FrameLoopParts): void {
  const address = relayPageAddressOf(parts.readRelayAddressHeld())
  if (address !== null) parts.screen?.openInNewTab?.(address)
}

/** @purity non-pure */
export function carryOutOwedAction(parts: FrameLoopParts, owedAction: FileFlowOwedAction, frame: FrameValues | null): void {
  if (owedAction.kind === 'startNewDocument') {
    // Trap: not RD-6, whose history cell differs.
    if (parts.emptyDocument !== undefined) parts.replaceHeldDocument(startingAfreshCall(parts.emptyDocument), /** @purity non-pure */ () => forgetReplacedDocument(parts))
    return
  }
  if (owedAction.kind === 'resetGrs') return resetGrs(parts.pageReload)
  if (owedAction.kind === 'openDocumentFile') {
    // Why: the person pressed go on, so the browser lets the file window open as IC-1 does.
    if (parts.files !== undefined) parts.sendToSession({ type: 'documentOpenAsked', openRoute: OPEN_ROUTE_FROM_CHOOSER }, frame)
    return
  }
  if (owedAction.kind === 'openDownloadPage') return parts.screen?.openInNewTab?.(downloadPageAddress())
  if (owedAction.kind === 'openRelayPage') return openRelayPage(parts)
  if (frame === null) return
  const before = parts.readHeld().document
  for (const bundle of owedAction.writes) parts.writeDocument(bundle, frame)
  if (parts.readHeld().document !== before && isTimeShiftWrite(owedAction.writes)) parts.sendToSession(TIME_SHIFT_APPLIED, frame)
  if (parts.readHeld().document !== before && isWholeScheduleShiftWrite(owedAction.writes)) parts.sendToSession(WHOLE_SCHEDULE_SHIFT_APPLIED, frame)
  if (owedAction.created !== null) standOnWhatWasCreated(parts, owedAction.created)
}

// Spec: FR-095, SK-25, IC-98
/** @purity non-pure */
export function askToStartNewDocument(parts: FrameLoopParts, frame: FrameValues | null): void {
  parts.sendToSession({ type: 'newDocumentEntryPressed', question: discardQuestionOf(parts.readHeld().document.scheduleData.project?.title ?? null) }, frame)
}

// Spec: IMPS-965, IMPS-966, IMPS-962, IMPS-963, IX-6, IMPS-1959, IMPS-1112, IMPS-1113, TC-8, IMPS-1810
/** @purity non-pure */
export function carryOutAction(parts: FrameLoopParts, action: InputAction | null, frame: FrameValues, hasSettledFieldEntry = false): void {
  if (action === null) return
  switch (action.kind) {
    case 'changeDocument':
      carryOutDocumentChange(parts, action, frame)
      return
    case 'undoEdit':
      undoLastEdit(parts)
      return
    case 'redoEdit':
      redoUndoneEdit(parts)
      return
    case 'copySelection':
      copyForPaste(parts)
      return
    case 'pasteClipboard':
      pasteWhatWasCopied(parts, frame)
      return
    case 'openDocumentFile':
      if (parts.files === undefined) return
      parts.sendToSession({ type: 'documentOpenAsked', openRoute: action.openRoute ?? OPEN_ROUTE_FROM_CHOOSER }, frame)
      return
    case 'copyPictureToClipboard':
      copyPictureToClipboard(parts)
      return
    case 'reopenDocumentFile':
      if (parts.files === undefined) return
      parts.sendToSession({ type: 'documentOpenAsked', openRoute: OPEN_ROUTE_REOPEN }, frame)
      return
    case 'startNewDocument':
      askToStartNewDocument(parts, frame)
      return
    case 'saveDocumentFile':
      if (parts.files === undefined) return
      parts.sendToSession({ type: 'documentFileWriteAsked', writeForm: SAVE_WRITE_FORM, fixBundle: null }, frame)
      return
    case 'dismissStandingNotification':
      // Why: spent at the head of receiveInput (spendNotificationRungFirst), before any other rung (NT-8).
      return
    case 'settleTextEntry':
      settleOnScreen(parts, frame, hasSettledFieldEntry)
      return
    case 'tellEntryHasNothingToDo':
      parts.raiseNotification(
        action.situation === null
          ? NOTHING_TO_DO_REASON
          : NOTIFICATION_REASON_OF_SPENT_ENTRANCE[action.situation],
        null,
      )
      return
    case 'editInPlace':
      if (action.target.kind !== 'documentTitle') showPropertiesOfChoice(parts, action.target.kind === 'taskGroupName' ? 'taskGroups' : 'objects')
      parts.fieldFocusRetries.wantFieldFocused(FIELD_ROW_OF_IN_PLACE_TARGET[action.target.kind])
      return
    case 'moveCommandPalette':
      parts.palettePlace.moveBy(action.by, frame.regions, parts.readEnvironment())
      parts.pointerPress.moveFollowedBy(action.by)
      return
    case 'followTaskGroupGrab':
      parts.pointerPress.markTaskGroupGrabCarried()
      parts.sendToSession(TASK_GROUP_GRAB_TRAVEL_PASSED, frame)
      return
    case 'scrollTaskGroupGrab':
      parts.grabCarry.scrollTo(action.to)
      return
    case 'chooseTaskGroup': {
      // Trap: read the held set, not the drawn task group; FR-048 may skip a paint, so a picture can be older.
      const chosenTaskGroups = taskGroupsChosenWith(parts.readSession().selection.chosenTaskGroups, action.taskGroupId, action.isExtending)
      parts.sendToSession({ type: 'taskGroupsPicked', chosenTaskGroups }, frame)
      showPropertiesOfChoice(parts, 'taskGroups')
      parts.sendToSession(FIELD_FOCUS_WITHDRAWN, frame)
      return
    }
    case 'chooseResources':
      parts.sendToSession({ type: 'resourcesPicked', chosenResources: action.uids }, frame)
      return
    case 'toggleChosenResource': {
      const chosenResources = resourcesToggledWith(parts.readSession().selection.chosenResources, action.uid)
      parts.sendToSession({ type: 'resourcesPicked', chosenResources }, frame)
      return
    }
    case 'toggleDocumentSettingsProperties':
      parts.sendToSession({ type: 'settingsEntryPressed' }, frame)
      return
    case 'toggleAgentApi':
      parts.sendToSession(AGENT_API_ENTRY_PRESSED, frame)
      return
    case 'copyImageToJsonPrompt':
      copyImageToJsonPrompt(parts)
      return
  }
}

/** @purity non-pure */
function carryOutDocumentChange(parts: FrameLoopParts, action: Extract<InputAction, { kind: 'changeDocument' }>, frame: FrameValues): void {
  // Why: a standing question is WS-2's to refuse (UN-8 passes); a second question is never raised.
  const raised = isQuestionAskedIn(parts.readSession()) ? null : changeQuestionRaisedBy(action, parts.readHeld().document)
  if (raised !== null) return parts.sendToSession(raised, frame)
  if (action.picked !== undefined) return placeCopyDrag(parts, action.writes.flat(), action.picked, frame)
  for (const bundle of action.writes) parts.writeDocument(bundle, frame)
  if (action.created !== undefined) standOnWhatWasCreated(parts, action.created)
}

/** @purity non-pure */
function undoLastEdit(parts: FrameLoopParts): void {
  if (stepCount(parts.readHeld().history) === 0) return void parts.raiseNotification(NOTHING_TO_DO_REASON, null)
  logAgentChangeTakenBack(parts.readHeld().history)
  parts.replaceHeldDocument({ row: 'RD-1' })
}

/** @purity non-pure */
function redoUndoneEdit(parts: FrameLoopParts): void {
  if (undoneStepCount(parts.readHeld().history) === 0) return void parts.raiseNotification(NOTHING_TO_DO_REASON, null)
  parts.replaceHeldDocument({ row: 'RD-2' })
}

/** @purity pure */
function resourcesToggledWith(chosen: readonly number[], uid: number): readonly number[] {
  return chosen.includes(uid) ? chosen.filter((one) => one !== uid) : [...chosen, uid]
}

// Spec: SK-19, FR-091, T-280, IMPS-1877, IMPS-1910, IMPS-1912
/** @purity non-pure */
function settleOnScreen(parts: FrameLoopParts, frame: FrameValues, hasSettledFieldEntry: boolean): void {
  if (isAnySurfaceStanding(parts.readSession())) return
  drainFieldEditPhaseChanges(parts, parts.readValues())
  const isNameEnded = isCreatedNameEndedIn(parts.readSession())
  // Trap: the naming answer first; the guard after it would leave the panel up (FR-091).
  const hasUnsettledEntry = !isNameEnded && (hasSettledFieldEntry || isEditingFieldIn(parts.readSession()))
  const settleKey = { type: 'settleKeyPressed', hasSurfaceOrConfirmation: false, hasUnsettledEntry } as const
  parts.sendToSession(isNameEnded ? { type: 'createdNameSettled' } : settleKey, frame)
}

/** @purity non-pure */
export function followChoiceOnPanel(parts: FrameLoopParts, frame: FrameValues): void {
  const session = parts.readSession()
  const subject = subjectOfChoice(selectedObjectsIn(session), session.selection.chosenTaskGroups, session, 'inferredFromShownPanel')
  if (subject !== null) parts.sendToSession({ type: 'selectionMoved', subject }, frame)
}

// Spec: FR-068, IC-115, RS-65, UF-237, IO-10, IMPS-1078, IMPS-1084, FR-368
/** @purity non-pure */
function copyImageToJsonPrompt(parts: FrameLoopParts): void {
  const seam = parts.clipboard
  if (seam === undefined) {
    parts.raiseNotification(COPY_REFUSED_REASON, null)
    return
  }
  // Trap: started inside the input's own call; deferred, the browser can refuse the write and the download.
  void copyPromptAndHandSchema(seam, parts.files, displayLanguageOf(parts.readSession())).then(/** @purity non-pure */ (isCopied) => {
    parts.raiseNotification(isCopied ? PROMPT_COPIED_REASON : COPY_REFUSED_REASON, null)
  })
}

/** @purity non-pure */
export function showPropertiesOfChoice(parts: FrameLoopParts, pick: PanelSubjectPick): void {
  const session = parts.readSession()
  const subject = subjectOfChoice(selectedObjectsIn(session), session.selection.chosenTaskGroups, session, pick)
  if (subject === null) return
  parts.sendToSession({ type: 'propertiesOfChoiceAsked', subject }, parts.readValues())
}

// Spec: FR-091, HF-14, HF-17, IMPS-1914, IMPS-829
/** @purity non-pure */
function standOnWhatWasCreated(parts: FrameLoopParts, created: CreatedSubject): void {
  const applied = creationAppliedOf(parts.readHeld().document.scheduleData, created)
  if (applied === null) return
  parts.sendToSession(applied.chosen, parts.readValues())
  showPropertiesOfChoice(parts, applied.panel)
  parts.fieldFocusRetries.resetFieldFocusRetries()
  if (created.kind === 'commentBox') parts.fieldFocusRetries.wantFieldFocused(FIELD_ROW_OF_IN_PLACE_TARGET.commentBoxText)
  else parts.sendToSession({ type: 'creationApplied', created }, parts.readValues())
}

// Spec: IO-6, RS-3, FR-025, IMPS-966
/** @purity non-pure */
function copyPictureToClipboard(parts: FrameLoopParts): void {
  const seam = parts.clipboard
  const paint = parts.rasterizer
  if (seam === undefined || paint === undefined) return void parts.raiseNotification(SEAM_ABSENT_REASON, null)
  const scene = parts.exportScene()
  if (scene === null) return
  const capStopInPicture = scene.capStopTaskGroupId
  // Trap: the PNG road of IO-4, never exportSvg (FR-025: one image/png); RS-68 only once the board took it; a host without a clipboard is RS-3, a refusal RS-15.
  void pngOrNotification(parts, paint, scene).then(/** @purity non-pure */ async (pngBytes) => {
    if (pngBytes === null) return
    const writing = await writeClipboard(seam, { kind: 'picture', pngBytes })
    if (!writing.ok) return void parts.raiseNotification(writing.fault === 'unsupported' ? SEAM_ABSENT_REASON : COPY_REFUSED_REASON, null)
    parts.raiseNotification(PICTURE_COPIED_REASON, null)
    if (capStopInPicture !== null) parts.raiseNotification(STACK_SAFETY_CAP_REASON, null)
  })
}
