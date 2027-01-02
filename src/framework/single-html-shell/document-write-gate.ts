// File: SingleHtmlShell frame loop: carries document writes and replacements through the write gate (WS-2, WS-6, WS-7, table T-230) -- holds the held document, tells the gate's refusal (table T-233), puts the view place write (OP-10) through the same gate, fits the choice and the preview to the document after a write, and delivers the change to the watchers (HS-12).
// @unit      UF-239  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import { taskByUid, taskGroupNameOf } from '../../entity/document-model/schedule/schedule'
import { emptySelection, selectionWithinSchedule, type Selection } from '../../entity/document-model/selection/selection'
import {
  emptyHistory,
  NOT_STORED_LIMITS,
  type EditHistory,
  type HistoryLimits,
} from '../../entity/document-model/edit-history/edit-history'
import { drawnTipLanePercentsOf } from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import {
  applyDocumentChange,
  replaceDocument,
  type ChangeAudience,
  type DocumentCommand,
  type DocumentHolder,
  type BatchRefusal,
  type HeldDocument,
  type ChangeRefusal,
  type ReplacementCall,
  type ReplacementRefusal,
  type ReplaceOutcome,
  type WriteReadiness,
} from '../../use-case/apply-document-change/apply-document-change'
import { listsOf, type SettingsLimits } from '../../use-case/edit-document/edit-document'
import {
  chosenResourcePruningOf,
  isChangingDocumentIn,
  isDeliveringNoticesIn,
  isEditingFieldIn,
  isQuestionAskedIn,
  selectedObjectsIn,
  standingNotificationsIn,
  type ScreenSession,
  type SessionEvent,
  ACTUAL_TO_PLANNED_DURATION_CHANGED_REASON,
  reasonOfWriteRefusal,
  type NotificationReason,
} from '../../use-case/advance-screen-session/advance-screen-session'
import { notifyChangeWatchers } from '../../use-case/notify-change-watchers/notify-change-watchers'
import { documentStampedAt } from '../../use-case/save-document/save-document'
import { DEFAULT_TASK_GROUP_NAME, type ScreenViewReadings } from '../../adapter/screen-renderer/screen-renderer'
import { drainFieldEditPhaseChanges, noteChoiceMoved } from './field-entry'
import { readInstantOfWrite } from './clock-readers'
import { resetDelayDiagnosisForReplacedDocument, showDelayDiagnosis } from './delay-diagnosis-hold'
import { LANDING_MARK_CLEAR_ASKED } from './input-reception'
import { PANEL_CLOSE_ASKED } from './shell-answers-on-entry-release'
import { zoomStepAndBounds, type ScrollPlace } from './view-place'
import type { AgentApiWiring, FrameLoopHands, FrameLoopParts, FrameValues } from './frame-loop'

const BYTES_PER_MEGABYTE = 1024 * 1024

export const HISTORY_LIMITS: HistoryLimits = {
  maxSteps: NOT_STORED_LIMITS['S-94'],
  // Trap: S-95 is in megabytes; read as bytes, every write collapses the history to one step.
  maxTotalSizeBytes: NOT_STORED_LIMITS['S-95'] * BYTES_PER_MEGABYTE,
}

/** @purity pure */
export function undoneStepCount<TStep>(history: EditHistory<TStep>): number {
  return history.undone.length
}

const DOCUMENT_REPLACED: SessionEvent = { type: 'documentReplaced' }
// Why: only an open that replaces and a fresh start drop the screen drafts; undo, merge and writes keep them (T-280).
const DOCUMENT_REPLACED_BY_OPEN_OR_NEW: SessionEvent = { type: 'documentReplacedByOpenOrNew' }
const DOCUMENT_REPLACED_BY_ANOTHER: SessionEvent = { type: 'documentReplacedByAnother' }
const OPEN_OR_NEW_ROWS: ReadonlySet<ReplacementCall['row']> = new Set(['RD-4', 'RD-7'])
export const DOCUMENT_EDIT_APPLIED: SessionEvent = { type: 'documentEditApplied', isBackToSavedDocument: false }
const DOCUMENT_BACK_TO_SAVED: SessionEvent = { type: 'documentEditApplied', isBackToSavedDocument: true }
// Why: null for the open road's rows, which land as documentOpenApplied with the choice they carry.
const APPLIED_EVENT_OF_REPLACEMENT_ROW: Readonly<Record<ReplacementCall['row'], SessionEvent | null>> = {
  'RD-1': DOCUMENT_EDIT_APPLIED,
  'RD-2': DOCUMENT_EDIT_APPLIED,
  'RD-3': null,
  'RD-4': null,
  'RD-6': { type: 'startupDocumentHeld' },
  'RD-7': { type: 'newDocumentApplied' },
}

/** @purity pure */
function appliedEventOfReplacement(row: ReplacementCall['row'], isBackToSavedDocument: boolean): SessionEvent | null {
  const appliedEvent = APPLIED_EVENT_OF_REPLACEMENT_ROW[row]
  return appliedEvent === DOCUMENT_EDIT_APPLIED && isBackToSavedDocument ? DOCUMENT_BACK_TO_SAVED : appliedEvent
}

/** @purity pure */
export function historyStepsOf(
  replaceAt: (call: ReplacementCall, expectedStamp: Document['documentStamp']) => ReplaceOutcome,
): NonNullable<AgentApiWiring['historySteps']> {
  return {
    /** @purity non-pure */
    undoStep: (expectedStamp, writer) => replaceAt({ row: 'RD-1', writer }, expectedStamp),
    /** @purity non-pure */
    redoStep: (expectedStamp, writer) => replaceAt({ row: 'RD-2', writer }, expectedStamp),
  }
}

// Why: an Agent API write lands through the holder only; the screen's own writes send the event in writeDocument (FR-100).
/** @purity pure */
export function agentHolderOf(holder: DocumentHolder, onApplied: () => void): DocumentHolder {
  return {
    /** @purity semi-pure-mutable */
    read(): HeldDocument {
      return holder.read()
    },
    /** @purity non-pure */
    replace(next: HeldDocument): void {
      const before = holder.read().document
      holder.replace(next)
      // Why: a write that left the document as it was raises no unsaved edits (FR-100, JDG-2421).
      if (next.document !== before) onApplied()
    },
  }
}

// Spec: IMPS-1958
/** @purity pure */
function taskGroupsWithinSchedule(session: ScreenSession, schedule: Document['scheduleData']): readonly string[] {
  const chosenTaskGroups = session.selection.chosenTaskGroups
  const kept = chosenTaskGroups.filter((taskGroupId) => listsOf(schedule).taskGroups.some((one) => one.id === taskGroupId))
  return kept.length === chosenTaskGroups.length ? chosenTaskGroups : kept
}

// Spec: HF-15, HF-17, OP-10
// Trap: the place the view is drawn from, never the stored one; an 'automatic' place has no day and CM-111 refuses the write.
/** @purity pure */
export function placeWithTop(drawnFrom: ScrollPlace, top: Pick<ScrollPlace, 'topEdgeTaskGroupId' | 'topEdgeTaskGroupOffsetPercent'>): ScrollPlace {
  return { ...drawnFrom, topEdgeTaskGroupId: top.topEdgeTaskGroupId, topEdgeTaskGroupOffsetPercent: top.topEdgeTaskGroupOffsetPercent }
}

// Spec: HF-15, HF-17, OP-10, OP-21, CM-111, CM-120
/** @purity non-pure */
export function writeScrollPlace(hands: Pick<FrameLoopHands, 'writeDocument'>, place: ScrollPlace, frame: FrameValues): void {
  hands.writeDocument(scrollPlaceWrites(place, frame.unstoredZoom), frame)
}

/** @purity pure */
export function scrollPlaceWrites(place: ScrollPlace, zoom: FrameValues['unstoredZoom']): readonly DocumentCommand[] {
  if (zoom === null) return [{ type: 'editDocumentSettings', set: { scrollPosition: place } }]
  const scroll: DocumentCommand = { type: 'editDocumentSettings', set: { dayWidthPx: zoom.dayWidthPx, scrollPosition: place } }
  const vertical: DocumentCommand = { type: 'editVerticalZoom', set: { verticalZoom: zoom.verticalZoom } }
  return [scroll, vertical]
}

/** @purity non-pure */
export function documentHolderOf(first: Document, partsOf: () => FrameLoopParts, stampWatermark: () => void): DocumentHolder {
  let held: HeldDocument = { document: first, history: emptyHistory() }
  return {
    /** @purity semi-pure-mutable */
    read(): HeldDocument {
      return held
    },
    // Spec: IMPS-871
    /** @purity non-pure */
    replace(next: HeldDocument): void {
      if (next.document !== held.document) {
        stampWatermark()
      }
      held = next
      const parts = partsOf()
      const session = parts.readSession()
      const schedule = held.document.scheduleData
      pruneChoiceTo(parts, selectionWithinSchedule(selectedObjectsIn(session), schedule), taskGroupsWithinSchedule(session, schedule))
      for (const pruned of chosenResourcePruningOf(parts.readSession(), held.document.scheduleData)) parts.sendToSession(pruned, null)
      // Trap: Agent API writes reach only this door; without this ask they are never painted.
      if (parts.isSizeSettled()) parts.ask()
    },
  }
}

// Why: the delivery window is changeDeliveryStateMachine.delivering; RS-23 returns from its exit.
/** @purity pure */
export function changeAudienceOf(partsOf: () => FrameLoopParts, changeWatchers: Parameters<typeof notifyChangeWatchers>[0]): ChangeAudience {
  return {
    /** @purity non-pure */
    deliver(document: Document, isScheduleDataUpdated: boolean): void {
      const parts = partsOf()
      parts.sendToSession(DOCUMENT_REPLACED, null)
      try {
        // Why: the AI writes back against the saved file, so the notification carries the lower line's AT-140, not the held one (HS-12).
        const handed = documentStampedAt(document, parts.documentFileFlow.readFileSaved().fileSavedAt)
        const outcome = notifyChangeWatchers(changeWatchers, { document: handed, isScheduleDataUpdated })
        parts.sendToSession({ type: 'changeDelivered', silentWatchers: outcome.failures.length }, null)
      } catch (fault) {
        // Trap: the window must close on a throw too, or WS-2 refuses every later write.
        parts.sendToSession({ type: 'changeDelivered', silentWatchers: 0 }, null)
        throw fault
      }
    },
  }
}

// Spec: IMPS-2122
// Why: a raised notification carries a reason and a count only, so the limit stands here for the words to read.
/** @purity non-pure */
export function refusedSlopeLimitHoldOf() {
  let minutes: number | null = null
  return {
    /** @purity semi-pure-mutable */
    read: (): number | null => minutes,
    /** @purity non-pure */
    note: (limit: number | null): void => void (minutes = limit),
  }
}

type RefusedMergeItems = NonNullable<ScreenViewReadings['refusedMergeItems']>

// Spec: MG-21, RS-147
/** @purity non-pure */
export function refusedMergeItemsHoldOf() {
  let items: RefusedMergeItems | null = null
  return {
    /** @purity semi-pure-mutable */
    read: (): RefusedMergeItems | null => items,
    /** @purity non-pure */
    note: (refused: RefusedMergeItems): void => void (items = refused),
  }
}

type TooDeepTaskGroup = NonNullable<ScreenViewReadings['tooDeepTaskGroup']>

// Spec: MG-23, RS-149
/** @purity non-pure */
export function tooDeepTaskGroupHoldOf() {
  let taskGroup: TooDeepTaskGroup | null = null
  return {
    /** @purity semi-pure-mutable */
    read: (): TooDeepTaskGroup | null => taskGroup,
    /** @purity non-pure */
    note: (refused: TooDeepTaskGroup): void => void (taskGroup = refused),
  }
}

/** @purity pure */
function tooDeepTaskGroupOf(refusal: ChangeRefusal | ReplacementRefusal): TooDeepTaskGroup | null {
  if (refusal.step !== 'WS-3' || refusal.reason !== 'importRefused') return null
  return refusal.refusal.reason === 'taskGroupTreeTooDeep' ? { name: refusal.refusal.taskGroupName } : null
}

const KEPT_PARENT_TASK_REASON: NotificationReason = 'RS-150'

type KeptParentTaskMoves = Parameters<NonNullable<AgentApiWiring['tellKeptParentTasks']>>[0]

type KeptParentTasks = NonNullable<ScreenViewReadings['keptParentTasks']>

// Spec: HM-13, RS-150
// Why: a raised notification carries a reason and a count only, so the tasks it tells stand here for the words to read.
/** @purity non-pure */
export function keptParentTasksHoldOf() {
  let tasks: KeptParentTasks = []
  let isOfReplacedDocument = false
  return {
    /** @purity semi-pure-mutable */
    read: (): KeptParentTasks => tasks,
    // Why: a card that outlives its document keeps its words, and the next document counts from none (its uids are others).
    /** @purity semi-pure-mutable */
    readOfHeldDocument: (): KeptParentTasks => (isOfReplacedDocument ? [] : tasks),
    /** @purity non-pure */
    note: (told: KeptParentTasks): void => {
      tasks = told
      isOfReplacedDocument = false
    },
    /** @purity non-pure */
    noteDocumentReplaced: (): void => void (isOfReplacedDocument = true),
  }
}

/** @purity pure */
function keptParentTasksOf(moves: KeptParentTaskMoves, schedule: Document['scheduleData']): KeptParentTasks {
  return moves.flatMap(/** @purity pure */ ({ taskUid, taskGroupId }) => {
    const task = taskByUid(schedule, taskUid)
    // Why: a later command of the same batch can have deleted the task.
    if (task === null) return []
    const parent = task.parentTaskUid === undefined ? null : taskByUid(schedule, task.parentTaskUid)
    return [{
      taskUid,
      taskName: task.name ?? null,
      taskGroupName: taskGroupNameOf(schedule, taskGroupId),
      parentTask: parent === null ? null : { name: parent.name ?? null },
    }]
  })
}

// Spec: HM-13, RS-150, NT-3
/** @purity non-pure */
export function tellKeptParentTasks(
  hands: Pick<FrameLoopParts, 'raiseNotification' | 'keptParentTasks' | 'readSession'>,
  moves: KeptParentTaskMoves,
  schedule: Document['scheduleData'],
): void {
  const moved = keptParentTasksOf(moves, schedule)
  if (moved.length === 0) return
  const movedUids = new Set(moved.map((one) => one.taskUid))
  const isStanding = standingNotificationsIn(hands.readSession()).some((one) => one.reason === KEPT_PARENT_TASK_REASON)
  const earlier = isStanding ? hands.keptParentTasks.readOfHeldDocument().filter((one) => !movedUids.has(one.taskUid)) : []
  const told = [...earlier, ...moved]
  hands.keptParentTasks.note(told)
  hands.raiseNotification(KEPT_PARENT_TASK_REASON, told.length)
}

/** @purity pure */
function mergeItemsToDeleteOf(refusal: ChangeRefusal | ReplacementRefusal): RefusedMergeItems | null {
  if (refusal.step !== 'WS-3' || refusal.reason !== 'importRefused') return null
  return refusal.refusal.reason === 'mergeIntoReadOnlyTaskGroup' ? refusal.refusal.itemsToDelete : null
}

// Spec: IMPS-2122
/** @purity pure */
function slopeLimitOf(refusal: ChangeRefusal | ReplacementRefusal): number | null {
  if (refusal.step !== 'WS-3' || refusal.reason !== 'refused') return null
  const limits = refusal.refusals.flatMap((one) => one.slopeLimitMinutes ?? [])
  return limits.length === 0 ? null : Math.min(...limits)
}

// Spec: IMPS-2122, MG-21, MG-23
/** @purity non-pure */
function raiseWriteRefusal(hands: Pick<FrameLoopParts, 'raiseNotification' | 'refusedSlopeLimit' | 'refusedMergeItems' | 'tooDeepTaskGroup' | 'readSession'>, refusal: ChangeRefusal | ReplacementRefusal): void {
  const reason = reasonOfWriteRefusal(refusal)
  if (reason === null) return
  const limit = slopeLimitOf(refusal)
  const isLimitStanding = standingNotificationsIn(hands.readSession()).some((one) => one.reason === 'RS-86')
  if (limit !== null || !isLimitStanding) hands.refusedSlopeLimit.note(limit)
  const items = mergeItemsToDeleteOf(refusal)
  if (items !== null) hands.refusedMergeItems.note(items)
  const tooDeep = tooDeepTaskGroupOf(refusal)
  if (tooDeep !== null) hands.tooDeepTaskGroup.note(tooDeep)
  hands.raiseNotification(reason, null)
}

// Spec: IMPS-1780
/** @purity semi-pure-mutable */
export function settingsLimitsOf(frame: FrameValues | null): SettingsLimits {
  const { zoomMin, zoomMax } = zoomStepAndBounds()
  return {
    zoomMin,
    zoomMax,
    taskGroupLanesWidthWithoutTaskGroupPanel:
      frame === null
        ? 0
        // Trap: the frame's DRAWN panel widths, as the regions are: a stored one drifts the sum by a held divider's
      // travel, and FR-039 scales S-79 on the way into a drawing, so it would not add back up to the canvas.
      : frame.regions.taskGroupLanes.width + frame.regions.taskGroupPanel.width,
  }
}

/** @purity non-pure */
export function pruneChoiceTo(hands: Pick<FrameLoopHands, 'readSession' | 'sendToSession'>, remainingObjects: Selection, chosenTaskGroups = hands.readSession().selection.chosenTaskGroups): Selection {
  const session = hands.readSession()
  if (remainingObjects !== selectedObjectsIn(session) || chosenTaskGroups !== session.selection.chosenTaskGroups) {
    hands.sendToSession({ type: 'selectionPruned', remainingObjects, chosenTaskGroups }, null)
    noteChoiceMoved(hands, null)
  }
  return selectedObjectsIn(hands.readSession())
}

// Spec: IMPS-2375, IMPS-2376, IMPS-2377, IMPS-2378, IMPS-2379, EL-17
/** @purity non-pure */
export function forgetReplacedDocument(hands: Pick<FrameLoopHands, 'readSession' | 'sendToSession'>): void {
  const { selection, screen } = hands.readSession()
  if (selectedObjectsIn(hands.readSession()).items.length > 0 || selection.chosenTaskGroups.length > 0) pruneChoiceTo(hands, emptySelection(), [])
  if (selection.chosenResources.length > 0) hands.sendToSession({ type: 'resourcesPicked', chosenResources: [] }, null)
  if (selection.copiedForPaste !== null) hands.sendToSession({ type: 'copyTaken', copiedForPaste: null }, null)
  hands.sendToSession(LANDING_MARK_CLEAR_ASKED, null)
  hands.sendToSession(DOCUMENT_REPLACED_BY_ANOTHER, null)
  if (screen.currentPropertiesPanelContentState.kind === 'selectionDisplayed') hands.sendToSession(PANEL_CLOSE_ASKED, null)
}

// Spec: WS-2, AG-9
/** @purity non-pure */
function collectWriteReadiness(hands: Pick<FrameLoopHands, 'readSession' | 'readValues' | 'screen' | 'sendToSession'>, isSettlingFieldCommit = false): WriteReadiness {
  if (!isSettlingFieldCommit) drainFieldEditPhaseChanges(hands, hands.readValues())
  const session = hands.readSession()
  return {
    isGestureInFlight: isChangingDocumentIn(session),
    isEditingInPlace: !isSettlingFieldCommit && isEditingFieldIn(session),
    isQuestionAsked: isQuestionAskedIn(session),
    isDeliveringNotices: isDeliveringNoticesIn(session),
  }
}

// Trap: HF-15 is the screen's only moveTaskGroup, and its bundle names the carried one last, after the lifts (QN-16).
/** @purity pure */
function carriedTaskGroupIdOf(commands: readonly DocumentCommand[]): string | null {
  const moves = commands.flatMap((one) => (one.type === 'moveTaskGroup' ? [one.taskGroupId] : []))
  return moves[moves.length - 1] ?? null
}

// Spec: IMPS-465, RW-17
// Why: a refused fix bundle is told in its own window, never in a notification (RW-17), so its refusals go back to the caller.
/** @purity non-pure */
export function writeDocument(
  parts: FrameLoopParts,
  commands: readonly DocumentCommand[],
  frame: FrameValues,
  isSettlingFieldCommit = false,
  isDelayFix = false,
): readonly BatchRefusal[] | null {
  const settingsLimits = settingsLimitsOf(frame)
  const documentBefore = parts.readHeld().document
  const outcome = applyDocumentChange(
    {
      commands,
      expectedStamp: parts.readHeld().document.documentStamp,
      moment: collectWriteReadiness(parts, isSettlingFieldCommit),
      historyLimits: HISTORY_LIMITS,
      settingsLimits,
      defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME,
      newTaskGroupId: crypto.randomUUID(),
      editedBy: EDITED_BY_SCREEN,
      isAgentWrite: false,
      updatedAt: readInstantOfWrite(),
      drawnTipLanePercents: drawnTipLanePercentsOf(documentBefore.scheduleData, frame.layout, frame.geometry.commentBoxes),
      isDelayFix,
    },
    parts.documentHolder,
    parts.changeAudience,
  )
  if (outcome.ok) {
    if (parts.readHeld().document !== documentBefore) parts.sendToSession(DOCUMENT_EDIT_APPLIED, frame)
    const carriedTaskGroupId = carriedTaskGroupIdOf(commands)
    if (carriedTaskGroupId !== null) parts.owedOnNextFrame.oweSight(carriedTaskGroupId)
    parts.shownTasks.holdCreatedTasks(documentBefore.scheduleData, parts.readHeld().document.scheduleData)
    const recounted = outcome.report.recountedTaskUids.length
    if (recounted > 0) parts.raiseNotification(ACTUAL_TO_PLANNED_DURATION_CHANGED_REASON, recounted)
    tellKeptParentTasks(parts, outcome.report.keptParentTaskMoves, outcome.document.scheduleData)
    return null
  }
  if (isDelayFix && outcome.refusal.reason === 'refused') return outcome.refusal.refusals
  raiseWriteRefusal(parts, outcome.refusal)
  return null
}

/** @purity non-pure */
export function replaceHeldDocument(parts: FrameLoopParts, call: ReplacementCall, onReplaced?: () => void): boolean {
  // Trap: the held stamp, not the incoming one, which would refuse every replacement.
  const outcome = replaceHeldDocumentAt(parts, call, parts.readHeld().document.documentStamp, onReplaced)
  if (!outcome.ok) raiseWriteRefusal(parts, outcome.refusal)
  return outcome.ok
}

// Spec: OP-20
/** @purity non-pure */
export function replaceHeldDocumentAt(
  parts: FrameLoopParts,
  call: ReplacementCall,
  expectedStamp: Document['documentStamp'],
  onReplaced?: () => void,
): ReplaceOutcome {
  const holder: DocumentHolder = onReplaced === undefined ? parts.documentHolder : {
    read: () => parts.documentHolder.read(),
    /** @purity non-pure */
    replace: (next) => {
      parts.documentHolder.replace(next)
      onReplaced()
    },
  }
  const outcome = replaceDocument(
    {
      expectedStamp,
      moment: collectWriteReadiness(parts),
      call,
      defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME,
      newTaskGroupId: crypto.randomUUID(),
    },
    holder,
    parts.changeAudience,
  )
  if (!outcome.ok) return outcome
  // Trap: roads outside a happening reach here, and nothing else clears the preview for them.
  parts.pointerPress.forgetPreview()
  if (call.row === 'RD-1') parts.documentFileFlow.forgetUndoneFixTelling()
  const appliedEvent = appliedEventOfReplacement(call.row, parts.readHeld().document === parts.readSavedDocument())
  if (appliedEvent !== null) parts.sendToSession(appliedEvent, parts.readValues())
  if (OPEN_OR_NEW_ROWS.has(call.row)) parts.heldViewPlace.leaveStartupTemplate()
  if (OPEN_OR_NEW_ROWS.has(call.row)) parts.sendToSession(DOCUMENT_REPLACED_BY_OPEN_OR_NEW, parts.readValues())
  if (call.row === 'RD-7') parts.documentFileFlow.forgetOpenedFile()
  // Trap: the rows that make it another document, or an arriving document is drawn at the fit the one before it was given.
  if (call.row === 'RD-4' || call.row === 'RD-6' || call.row === 'RD-7') {
    parts.heldViewPlace.forgetFitForNoPlace()
    parts.keptParentTasks.noteDocumentReplaced()
    parts.frameValues.noteDocumentReplaced()
    parts.shownTasks.noteDocumentReplaced(() => showDelayDiagnosis(parts, false))
    resetDelayDiagnosisForReplacedDocument(parts)
  }
  if (parts.isSizeSettled()) parts.ask()
  return outcome
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/01-04-requirements.md (table T-229)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-229, ED-1
export const EDITED_BY_SCREEN = 'user'
// </generated>
