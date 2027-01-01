// File: SingleHtmlShell: hands each effect the state machine returned to the runner of its kind, and builds which hand runs each.
// @unit      UF-123  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import {
  NO_OBJECTS_SELECTED,
  calendarCommandOf,
  isFlowSurface,
  selectedObjectsIn,
  type FileFlowImportAnswer,
  type FileFlowOpenRoute,
  type FileFlowOwedAction,
  type FileFlowSurfaceName,
  type FileFlowWriteForm,
  type NotificationReason,
  type SessionEffect,
  type SessionEvent,
  type VisibilityTable,
} from '../../use-case/advance-screen-session/advance-screen-session'
import type { Document } from '../../entity/document-model/document/document'
import type { DocumentCommand } from '../../use-case/apply-document-change/apply-document-change'
import { writePageLog } from './page-log'
import type { DisplayLanguage } from '../../adapter/screen-renderer/screen-renderer'
import type { FrameLoopParts, FrameValues } from './frame-loop'
import { writeBrowserStored } from './browser-stored-values'
import type { CarriedFixBundle } from './delay-diagnosis-report-window'
import { askTimeShift, askWholeScheduleShift, issueCalendarCommand, noteChoiceMoved } from './field-entry'
import { baseChangeCommandsOfDraft } from '../../use-case/define-calendar/define-calendar'
import { matchWatermarkUnlock } from './watermark-unlock'
import { BROWSER_STORAGE_REFUSED_REASON, PAGE_VERSION_QUESTION_ASKED, RELAY_VERSION_QUESTION_ASKED } from './outcome-notifications-and-questions'
import { SELECTION_CLEARED, carryOutAction, carryOutOwedAction, repeatHeldEntry } from './action-carry-out'
import { writeDocument } from './document-write-gate'

export type EffectRunner<E> = (effect: E, frame: FrameValues | null) => void

export type EffectRunners<E extends { readonly type: string }> = {
  readonly [T in E['type']]: EffectRunner<Extract<E, { readonly type: T }>>
}

// Spec: SF-11, UF-123
// Why: these hands send events and then read what those events left (a write's change delivery, the selection a
// created object lands, the frame a raised notification asks for); queued as a turn, each runs as an outside sender.
const TURN_TAKING_EFFECTS: ReadonlySet<SessionEffect['type']> = new Set<SessionEffect['type']>([
  'raiseNotification',
  'storeScreenLanguage',
  'askBrowserForFullScreen',
  'readDocumentFile',
  'writeDocumentFile',
  'handInteractionRecordToClipboard',
  'storeAgentApiEnabling',
  'checkRelayAddress',
  'raiseRelayVersionQuestion',
  'raisePageVersionQuestion',
  'repeatHeldEntry',
  'writeProgressStep',
  'carryOutOwedAction',
  'issueDelayFixBundle',
  'issueBaseChangeCommand',
  'issueCalendarCommand',
  'letDelayDiagnosisReportScheduleFilterGo',
  'letResourceListScheduleFilterGo',
])

/** @purity non-pure */
function runAtOnce(work: () => void): void {
  work()
}

// Spec: SF-6, SF-11, UF-123
/** @purity non-pure */
export function runSessionEffects(
  effects: readonly SessionEffect[],
  runners: EffectRunners<SessionEffect>,
  frame: FrameValues | null,
  queueTurn: (work: () => void) => void = runAtOnce,
): void {
  for (const effect of effects) {
    const run = runners[effect.type] as EffectRunner<SessionEffect>
    if (TURN_TAKING_EFFECTS.has(effect.type)) queueTurn(() => run(effect, frame))
    else run(effect, frame)
  }
}

// Spec: SF-11
// Why: a queue this long is effects and events feeding each other in a loop, not a burst of input.
const MOST_QUEUED_SESSION_TURNS = 64

type SessionTurn =
  | { readonly event: SessionEvent; readonly frame: FrameValues | null; readonly held: Document }
  | { readonly work: () => void }

type SessionStepper = (event: SessionEvent, frame: FrameValues | null, held: Document) => void

// Spec: SF-11, UF-48
// Why: run to completion; a queued work runs at its turn as an outside sender, so its events finish their round
// before it reads on. The frame and the held document ride as they were when sent.
/** @purity non-pure */
export function sessionQueueOf(stepOne: SessionStepper, readHeld: () => Document) {
  let waiting: SessionTurn[] | null = null
  /** @purity non-pure */
  function queueBehind(queue: SessionTurn[], turn: SessionTurn): void {
    if (queue.length < MOST_QUEUED_SESSION_TURNS) return void queue.push(turn)
    const dropped = 'event' in turn ? `the event ${turn.event.type}` : 'a queued work'
    writePageLog('error', `the session queue already holds ${String(MOST_QUEUED_SESSION_TURNS)} turns; dropped ${dropped} (SF-11)`)
  }
  /** @purity non-pure */
  function dispatch(first: SessionTurn): void {
    const queue: SessionTurn[] = [first]
    try {
      for (let turn = queue.shift(); turn !== undefined; turn = queue.shift()) {
        waiting = 'event' in turn ? queue : null
        if ('event' in turn) stepOne(turn.event, turn.frame, turn.held)
        else turn.work()
      }
    } finally {
      waiting = null
    }
  }
  return {
    /** @purity non-pure */
    // Why: a caller may name the document the event stands for; a save names the one it wrote (CS-4, DFC-782).
    send(event: SessionEvent, frame: FrameValues | null, held: Document = readHeld()): void {
      const turn = { event, frame, held }
      if (waiting === null) dispatch(turn)
      else queueBehind(waiting, turn)
    },
    /** @purity non-pure */
    queueTurn(work: () => void): void {
      if (waiting === null) work()
      else queueBehind(waiting, { work })
    },
  }
}

// Spec: UF-123
// Trap: never reached while the shell sends no event of that region; reaching it is a wiring bug.
/** @purity pure */
export function unwiredEffect(effect: { readonly type: string }): never {
  throw new Error(`no runner is wired yet for the session effect ${effect.type}`)
}

type EntryOwnedHandName =
  | 'askBrowserForFullScreen' | 'storeAgentApiEnabling' | 'startScaleMessageTimer' | 'startEntryRepeat'
  | 'openRelaySocket' | 'startRelayRetryTimer' | 'closeRelayLink' | 'checkRelayAddress'

export interface ScreenEffectHands {
  readonly raiseNotification: (reason: NotificationReason) => void
  readonly storeScreenLanguage: (language: DisplayLanguage) => void
  readonly askBrowserForFullScreen: () => void
  readonly matchWatermarkUnlock: () => void
  readonly checkRelayAddress: () => void
  readonly clearSelection: () => void
  readonly startScaleMessageTimer: () => void
  readonly startEntryRepeat: () => void
  readonly repeatHeldEntry: () => void
  readonly restorePaletteCorner: () => void
  readonly raiseFlowSurface: (surfaceName: FileFlowSurfaceName) => void
  readonly tellFlowSurfaceClosed: (surfaceName: string, frame: FrameValues | null) => void
  readonly writeProgressStep: (writes: readonly DocumentCommand[], frame: FrameValues | null) => void
  readonly readDocumentFile: (openRoute: FileFlowOpenRoute) => void
  readonly writeDocumentFile: (writeForm: FileFlowWriteForm) => void
  readonly importIncomingDocument: (answer: FileFlowImportAnswer) => void
  readonly discardIncomingDocument: () => void
  readonly answerOverwriteQuestion: (isProceeding: boolean) => void
  readonly answerBaselineQuestion: (isProceeding: boolean) => void
  readonly answerMissingReferenceQuestion: (isProceeding: boolean) => void
  readonly carryOutOwedAction: (owedAction: FileFlowOwedAction, frame: FrameValues | null) => void
  readonly issueDelayFixBundle: (fixBundle: CarriedFixBundle, frame: FrameValues | null) => void
  readonly bringCreatedTaskGroupIntoSight: (taskGroupId: string) => void
  readonly beginInteractionRecord: () => void
  readonly handInteractionRecordToClipboard: () => void
  readonly storeAgentApiEnabling: () => void
  readonly openRelaySocket: () => void
  readonly startRelayRetryTimer: (delayMs: number) => void
  readonly closeRelayLink: () => void
  readonly raiseRelayVersionQuestion: (frame: FrameValues | null) => void
  readonly raisePageVersionQuestion: (frame: FrameValues | null) => void
  readonly focusSearchWord: () => void
  readonly raiseSearchWindow: () => void
  readonly issueBaseChangeCommand: (effect: Extract<SessionEffect, { readonly type: 'issueBaseChangeCommand' }>, frame: FrameValues | null) => void
  readonly raiseTimeShiftQuestion: (shiftMinutes: number, frame: FrameValues | null) => void
  readonly raiseWholeScheduleShiftQuestion: (newStartDate: string, frame: FrameValues | null) => void
  readonly issueCalendarCommand: (effect: Extract<SessionEffect, { readonly type: 'issueCalendarCommand' }>, frame: FrameValues | null) => void
  readonly letScheduleFilterGo: (table: VisibilityTable, frame: FrameValues | null) => void
}

type FileQuestionEffectName = 'answerOverwriteQuestion' | 'answerBaselineQuestion' | 'answerMissingReferenceQuestion'

// Spec: T-290
/** @purity pure */
function fileQuestionRunnersOf(hands: ScreenEffectHands): Pick<EffectRunners<SessionEffect>, FileQuestionEffectName> {
  return {
    /** @purity non-pure */
    answerOverwriteQuestion: (effect) => hands.answerOverwriteQuestion(effect.isProceeding),
    /** @purity non-pure */
    answerBaselineQuestion: (effect) => hands.answerBaselineQuestion(effect.isProceeding),
    /** @purity non-pure */
    answerMissingReferenceQuestion: (effect) => hands.answerMissingReferenceQuestion(effect.isProceeding),
  }
}

// Spec: IMPS-1208, IMPS-1792, IMPS-1796
/** @purity pure */
export function effectRunnersOf(hands: ScreenEffectHands): EffectRunners<SessionEffect> {
  return {
    raiseNotification: (effect) => hands.raiseNotification(effect.reason),

    storeScreenLanguage: (effect) => hands.storeScreenLanguage(effect.screenLanguage),
    // Why: the step already holds these in the screen values; FR-039, FR-048, FR-052 and DC-1 keep them nowhere else.
    writeHelpLanguage: () => undefined,
    storeThemePreference: () => undefined,
    storeGuideCursorMode: () => undefined,
    storePropertiesPanelWidthPx: () => undefined,
    storePlacedDualCursorClearingGuide: () => undefined,
    storeFixedCursorADate: () => undefined,
    storeFixedCursorBDate: () => undefined,
    storeClearedDualCursor: () => undefined,
    seedHelpLanguage: () => undefined,
    /** @purity non-pure */
    focusSearchWord: () => {
      hands.raiseSearchWindow()
      hands.focusSearchWord()
    },
    writeProgressStep: (effect, frame) => hands.writeProgressStep(effect.writes, frame),
    askBrowserForFullScreen: () => hands.askBrowserForFullScreen(),
    tellFlowSurfaceClosed: (effect, frame) => hands.tellFlowSurfaceClosed(effect.surfaceName, frame),
    matchWatermarkUnlock: () => hands.matchWatermarkUnlock(),
    checkRelayAddress: () => hands.checkRelayAddress(),
    clearSelection: () => hands.clearSelection(),
    startScaleMessageTimer: () => hands.startScaleMessageTimer(),
    restartScaleMessageTimer: () => hands.startScaleMessageTimer(),
    startEntryRepeat: () => hands.startEntryRepeat(),
    restorePaletteCorner: () => hands.restorePaletteCorner(),
    repeatHeldEntry: () => hands.repeatHeldEntry(),

    raiseFlowSurface: (effect) => hands.raiseFlowSurface(effect.surfaceName),
    readDocumentFile: (effect) => hands.readDocumentFile(effect.openRoute),
    writeDocumentFile: (effect) => hands.writeDocumentFile(effect.writeForm),
    importIncomingDocument: (effect) => hands.importIncomingDocument(effect.answer),
    discardIncomingDocument: () => hands.discardIncomingDocument(),
    ...fileQuestionRunnersOf(hands),
    carryOutOwedAction: (effect, frame) => hands.carryOutOwedAction(effect.owedAction, frame),
    issueDelayFixBundle: (effect, frame) => hands.issueDelayFixBundle(effect.fixBundle, frame),
    bringCreatedTaskGroupIntoSight: (effect) => hands.bringCreatedTaskGroupIntoSight(effect.taskGroupId),

    beginInteractionRecord: () => hands.beginInteractionRecord(),
    handInteractionRecordToClipboard: () => hands.handInteractionRecordToClipboard(),
    storeAgentApiEnabling: () => hands.storeAgentApiEnabling(),
    ...relayLinkRunnersOf(hands),
    ...screenDraftRunnersOf(hands),
    ...tableWindowExitRunnersOf(hands),
  }
}

type RelayLinkEffectName = 'openRelaySocket' | 'startRelayRetryTimer' | 'closeRelayLink' | 'raiseRelayVersionQuestion'

// Spec: AG-12, T-296
/** @purity pure */
function relayLinkRunnersOf(hands: ScreenEffectHands): Pick<EffectRunners<SessionEffect>, RelayLinkEffectName | 'raisePageVersionQuestion'> {
  return {
    openRelaySocket: () => hands.openRelaySocket(),
    startRelayRetryTimer: (effect) => hands.startRelayRetryTimer(effect.delayMs),
    closeRelayLink: () => hands.closeRelayLink(),
    raiseRelayVersionQuestion: (_effect, frame) => hands.raiseRelayVersionQuestion(frame),
    raisePageVersionQuestion: (_effect, frame) => hands.raisePageVersionQuestion(frame),
  }
}

type TableWindowExitEffectName = 'letDelayDiagnosisReportScheduleFilterGo' | 'letResourceListScheduleFilterGo'

// Spec: TV-8, UN-20, RW-1, RO-1
/** @purity pure */
function tableWindowExitRunnersOf(hands: ScreenEffectHands): Pick<EffectRunners<SessionEffect>, TableWindowExitEffectName> {
  return {
    letDelayDiagnosisReportScheduleFilterGo: (_effect, frame) => hands.letScheduleFilterGo('delayDiagnosisReportWindow', frame),
    letResourceListScheduleFilterGo: (_effect, frame) => hands.letScheduleFilterGo('resourceListWindow', frame),
  }
}

type ScreenDraftEffectName = 'issueBaseChangeCommand' | 'raiseTimeShiftQuestion' | 'raiseWholeScheduleShiftQuestion' | 'issueCalendarCommand'

/** @purity pure */
function screenDraftRunnersOf(hands: ScreenEffectHands): Pick<EffectRunners<SessionEffect>, ScreenDraftEffectName> {
  return {
    issueBaseChangeCommand: (effect, frame) => hands.issueBaseChangeCommand(effect, frame),
    raiseTimeShiftQuestion: (effect, frame) => hands.raiseTimeShiftQuestion(effect.shiftMinutes, frame),
    raiseWholeScheduleShiftQuestion: (effect, frame) => hands.raiseWholeScheduleShiftQuestion(effect.newStartDate, frame),
    issueCalendarCommand: (effect, frame) => hands.issueCalendarCommand(effect, frame),
  }
}

// Spec: AG-12, QN-18, QN-19
// Why: a socket's close, not a press, sends this, so nothing else asks for the frame that shows the question.
/** @purity non-pure */
function raiseVersionQuestion(parts: FrameLoopParts, asked: SessionEvent, frame: FrameValues | null): void {
  parts.sendToSession(asked, frame)
  parts.ask()
}

// Spec: UF-123, SF-6, SF-7
// Why: built once with the entry's wiring; making it calls no hand, and the entry-owned hands come in beside the parts.
/** @purity non-pure */
export function screenEffectHandsOf(
  parts: FrameLoopParts,
  entry: Pick<ScreenEffectHands, EntryOwnedHandName>,
): ScreenEffectHands {
  return {
    ...entry,
    raiseNotification: (reason) => parts.raiseNotification(reason, null),
    storeScreenLanguage: (language) =>
      writeBrowserStored('S-99', language, () => parts.raiseNotification(BROWSER_STORAGE_REFUSED_REASON, null)),
    matchWatermarkUnlock: () => void matchWatermarkUnlock(parts, parts.screen?.readWatermarkUnlockAnswer?.() ?? ''),
    /** @purity non-pure */
    clearSelection: () => {
      if (selectedObjectsIn(parts.readSession()) === NO_OBJECTS_SELECTED) return
      parts.sendToSession(SELECTION_CLEARED, parts.frameValues.read())
      noteChoiceMoved(parts, parts.frameValues.read())
    },
    repeatHeldEntry: () => repeatHeldEntry(parts),
    restorePaletteCorner: parts.palettePlace.restoreCornerAtPress,
    raiseFlowSurface: (surfaceName) => parts.sendToSession({ type: 'surfaceRaisedByFlow', surfaceName }, parts.frameValues.read()),
    /** @purity non-pure */
    tellFlowSurfaceClosed: (surfaceName, frame) => {
      if (isFlowSurface(surfaceName)) parts.sendToSession({ type: 'flowSurfaceClosed', surfaceName }, frame)
    },
    /** @purity non-pure */
    writeProgressStep: (writes, frame) => {
      if (frame !== null) carryOutAction(parts, { kind: 'changeDocument', writes: [writes] }, frame)
    },
    readDocumentFile: parts.documentFileFlow.beginReadingDocumentFile,
    writeDocumentFile: parts.documentFileFlow.beginWritingDocumentFile,
    importIncomingDocument: parts.documentFileFlow.settleIncomingDocument,
    discardIncomingDocument: () => parts.documentFileFlow.settleIncomingDocument(null),
    answerOverwriteQuestion: parts.documentFileFlow.answerOverwriteQuestion,
    answerBaselineQuestion: parts.documentFileFlow.answerBaselineQuestion,
    answerMissingReferenceQuestion: parts.documentFileFlow.answerMissingReferenceQuestion,
    carryOutOwedAction: (owedAction, frame) => carryOutOwedAction(parts, owedAction, frame),
    raiseRelayVersionQuestion: (frame) => raiseVersionQuestion(parts, RELAY_VERSION_QUESTION_ASKED, frame),
    raisePageVersionQuestion: (frame) => raiseVersionQuestion(parts, PAGE_VERSION_QUESTION_ASKED, frame),
    issueDelayFixBundle: parts.documentFileFlow.issueDelayFixBundle,
    bringCreatedTaskGroupIntoSight: parts.owedOnNextFrame.oweSight,
    beginInteractionRecord: parts.interactionRecorder.beginInteractionRecord,
    handInteractionRecordToClipboard: parts.interactionRecorder.handInteractionRecordToClipboard,
    focusSearchWord: parts.owedOnNextFrame.oweSearchWordFocus,
    raiseSearchWindow: parts.windows.raiseSearchWindow,
    /** @purity non-pure */
    issueBaseChangeCommand: (effect, frame) => {
      const commands = baseChangeCommandsOfDraft(effect, parts.documentHolder.read().document)
      if (frame !== null && commands.length > 0) writeDocument(parts, commands, frame)
    },
    raiseTimeShiftQuestion: (shiftMinutes, frame) => frame !== null && askTimeShift(parts, frame, shiftMinutes),
    raiseWholeScheduleShiftQuestion: (newStartDate, frame) => frame !== null && askWholeScheduleShift(parts, frame, newStartDate),
    issueCalendarCommand: (effect, frame) => frame !== null && issueCalendarCommand(parts, calendarCommandOf(effect.calendarDraft, parts.documentHolder.read().document.scheduleData), frame),
    letScheduleFilterGo: (table, frame) => parts.shownTasks.letScheduleFilterGo(table, frame),
  }
}
