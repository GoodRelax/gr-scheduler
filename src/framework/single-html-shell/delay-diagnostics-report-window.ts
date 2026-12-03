// File: SingleHtmlShell: answers the Delay Diagnosis Report window's entries: its tables and frame, IC-108, IC-140 and the fixes (IC-154 .. IC-160).
// @unit      UF-195  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import {
  delayFixProposalRows,
  proposeDelayFixes,
  type DelayDiagnosticsReport,
  type FixLogRow,
  type FixProposalRow,
  type ScheduleData,
} from '../../entity/document-model/schedule/schedule'
import { writeClipboard, type Clipboard } from '../../adapter/clipboard-gateway/clipboard-gateway'
import type { TableView } from '../../use-case/advance-screen-session/advance-screen-session'
import type { DocumentFileFault, FileStore } from '../../adapter/file-gateway/file-gateway'
import {
  DELAY_DIAGNOSTICS_REPORT_EXTENSION,
  DELAY_FIX_LOG_EXTENSION,
  delayDiagnosticsReportAfterEntry,
  delayDiagnosticsReportFileNameOf,
  delayDiagnosticsReportMarkdownOf,
  delayFixLogFileNameOf,
  delayFixLogTsvOf,
  type DelayDiagnosticsReportWindow,
  type DisplayLanguage,
  type IconId,
  type ScreenPart,
} from '../../adapter/screen-renderer/screen-renderer'
import { delayDiagnosticsNow, reportHeldNow } from './delay-diagnostics-hold'
import { COPY_REFUSED_REASON } from './outcome-notices-and-questions'
import { jumpToSearchHit } from './search-hit-jump'
import type { FrameLoopHands, FrameLoopParts } from './frame-loop'

export { DELAY_DIAGNOSTICS_REPORT_SURFACE } from './screen-session-queries'

const COPY_ENTRY: IconId = 'IC-108'
const EXPORT_ENTRY: IconId = 'IC-140'
const FIX_LOG_TSV_ENTRY: IconId = 'IC-169'

export interface ReportHeld {
  readonly window: DelayDiagnosticsReportWindow
  readonly view: TableView
  readonly report: DelayDiagnosticsReport
  readonly schedule: ScheduleData
  readonly documentName: string
  readonly language: DisplayLanguage
  readonly fixTables?: DelayFixTables
  readonly isTimeOfDayVisible?: boolean
  readonly viewTimeZone?: unknown
}

export type DelayFixTables = NonNullable<Parameters<typeof delayDiagnosticsReportAfterEntry>[4]['fixTables']>
export type DelayFixTelling = NonNullable<DelayFixTables['telling']>
type DelayReportAsk = NonNullable<NonNullable<ReturnType<typeof delayDiagnosticsReportAfterEntry>>['asked']>
type DelayFixWriteForm = Extract<DelayReportAsk, { readonly kind: 'fixWrite' }>['writeForm']
type FixJumpCell = Extract<DelayReportAsk, { readonly kind: 'fixJump' }>['target']

export interface ReportOutlets {
  readonly clipboard: Clipboard | undefined
  readonly files: FileStore | undefined
  readonly confirmOverwrite: () => Promise<boolean>
  readonly raiseCopyRefused: () => void
  readonly raiseFileFault: (fault: DocumentFileFault) => void
  readonly holdWindow: (window: DelayDiagnosticsReportWindow | null) => void
  readonly writeView: (view: TableView) => void
  readonly askFixWrite?: (writeForm: DelayFixWriteForm, fixBundle: readonly FixProposalRow[]) => void
  readonly jumpToFix?: (target: FixJumpCell) => void
}

// Spec: RW-6
/** @purity pure */
function madeAtText(now: Date): string {
  const two = (value: number): string => String(value).padStart(2, '0')
  return `${now.getFullYear()}/${two(now.getMonth() + 1)}/${two(now.getDate())} ${two(now.getHours())}:${two(now.getMinutes())}`
}

// Spec: RW-15, RW-20
/** @purity pure */
function localMomentOf(now: Date): string {
  const two = (value: number): string => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}T${two(now.getHours())}:${two(now.getMinutes())}`
}

// Spec: FR-134, RW-6, RW-7, T-227, IMPS-633, IMPS-634
// Why: a text that is no document: never the opened file (FR-096 holds one export entry), always asked before an occupied file.
// Trap: started inside the input's own call; deferred, the browser can refuse the clipboard write and the picker.
/** @purity non-pure */
function handOutMarkdown(entry: IconId, held: ReportHeld, outlets: ReportOutlets): void {
  const stamp = { documentName: held.documentName, madeAt: madeAtText(new Date()) }
  const text = delayDiagnosticsReportMarkdownOf(
    held.window, held.view, held.report, held.schedule, held.language, stamp, held.fixTables, held.isTimeOfDayVisible, held.viewTimeZone,
  )
  if (entry === COPY_ENTRY) {
    const seam = outlets.clipboard
    if (seam === undefined) return outlets.raiseCopyRefused()
    void writeClipboard(seam, { kind: 'document', text }).then((writing) => (writing.ok ? undefined : outlets.raiseCopyRefused()))
    return
  }
  const files = outlets.files
  if (files === undefined) return
  void files
    .writeChosenFile({
      bytes: new TextEncoder().encode(text),
      suggestedFileName: delayDiagnosticsReportFileNameOf(held.documentName, held.report.statusDate),
      extension: DELAY_DIAGNOSTICS_REPORT_EXTENSION,
      isBecomingOpenedFile: false,
      askToWriteOver: async (there) => !(there.kind === 'occupied' && there.bytes.byteLength > 0) || (await outlets.confirmOverwrite()),
    })
    .then((writing) => (writing.ok ? undefined : outlets.raiseFileFault(writing.fault)))
}

// Spec: RW-20, IO-9, IC-169
/** @purity non-pure */
function handOutFixLogTsv(held: ReportHeld, outlets: ReportOutlets): void {
  const files = outlets.files
  if (files === undefined) return
  const text = delayFixLogTsvOf(held.window, held.report, held.schedule, held.language, held.fixTables, held.isTimeOfDayVisible, held.viewTimeZone)
  void files
    .writeChosenFile({
      bytes: new TextEncoder().encode(text),
      suggestedFileName: delayFixLogFileNameOf(held.documentName, localMomentOf(new Date()), DELAY_FIX_LOG_EXTENSION),
      extension: DELAY_FIX_LOG_EXTENSION,
      isBecomingOpenedFile: false,
      askToWriteOver: async (there) => !(there.kind === 'occupied' && there.bytes.byteLength > 0) || (await outlets.confirmOverwrite()),
    })
    .then((writing) => (writing.ok ? undefined : outlets.raiseFileFault(writing.fault)))
}

// Spec: T-346, IC-108, IC-140, RW-1, TV-8, UN-20, IO-8
// Why: the view is written before the window is held, so a close that lifts the filter writes it once (CM-112).
/** @purity non-pure */
export function answerDelayDiagnosticsReportEntry(
  entry: IconId,
  filterColumn: string | null,
  held: ReportHeld | null,
  outlets: ReportOutlets,
  listed?: readonly string[] | null,
): boolean {
  if (held === null) return false
  if (entry === COPY_ENTRY || entry === EXPORT_ENTRY) {
    handOutMarkdown(entry, held, outlets)
    return true
  }
  if (entry === FIX_LOG_TSV_ENTRY) {
    handOutFixLogTsv(held, outlets)
    return true
  }
  const answer = delayDiagnosticsReportAfterEntry(held.window, held.view, entry, filterColumn, held, listed)
  return answer !== null && handOn(answer, outlets)
}

// Spec: RW-12, RW-14, FR-155
/** @purity non-pure */
function handOn(answer: NonNullable<ReturnType<typeof delayDiagnosticsReportAfterEntry>>, outlets: ReportOutlets): true {
  outlets.writeView(answer.view)
  outlets.holdWindow(answer.window)
  if (answer.asked?.kind === 'fixWrite') outlets.askFixWrite?.(answer.asked.writeForm, answer.asked.fixBundle)
  if (answer.asked?.kind === 'fixJump') outlets.jumpToFix?.(answer.asked.target)
  return true
}

/** @purity pure */
export function jumpLandingOf(cell: NonNullable<ScreenPart['searchJumpTarget']>) {
  if (cell.kind !== 'task') return { landedTarget: cell, landedRelatedTasks: [] }
  return { landedTarget: { kind: 'task' as const, taskUid: cell.taskUid }, landedRelatedTasks: cell.relatedTaskUids ?? [] }
}

/** @purity pure */
export function withoutDelayFixes(window: DelayDiagnosticsReportWindow): DelayDiagnosticsReportWindow {
  if (window.fixes === undefined) return window
  return { shown: window.shown, panel: window.panel, isInFront: window.isInFront }
}

const NO_PICKS: NonNullable<DelayDiagnosticsReportWindow['fixes']>['picks'] = {}

// Spec: RW-16, DX-11, DX-12, FR-155, T-374
// Why: the proposals are made again on each diagnosis (a new document) and each pick, never per frame (rule 04).
/** @purity non-pure */
export function delayFixTablesKeeper() {
  let made: { readonly of: Document; readonly report: DelayDiagnosticsReport; readonly picks: typeof NO_PICKS; readonly rows: readonly FixProposalRow[] } | null = null
  return /** @purity non-pure */ (diagnosis: { readonly of: Document; readonly report: DelayDiagnosticsReport }, window: DelayDiagnosticsReportWindow, log: readonly FixLogRow[]): DelayFixTables => {
    const picks = window.fixes?.picks ?? NO_PICKS
    const isFresh = made !== null && made.of === diagnosis.of && made.report === diagnosis.report && made.picks === picks
    if (made === null || !isFresh) {
      const proposed = proposeDelayFixes(diagnosis.of, diagnosis.report, Object.values(picks))
      made = { ...diagnosis, picks, rows: delayFixProposalRows(proposed, diagnosis.of.scheduleData) }
    }
    return { proposals: made.rows, log }
  }
}

type ReportEntryParts = FrameLoopHands & Pick<FrameLoopParts, 'windows' | 'delayDiagnostics' | 'documentFileFlow' | 'shownTasks' | 'owedJump' | 'openField'>

// Spec: FR-134, FR-155, T-346, RW-6, RW-7, RW-12, RW-14
/** @purity non-pure */
export function answerReportEntry(parts: ReportEntryParts, entry: IconId, filterColumn: string | null, listed?: readonly string[] | null): boolean {
  const { windows, documentFileFlow } = parts
  const reportHeld = reportHeldNow(parts, windows.report(), () => windows.fixTablesNow(delayDiagnosticsNow(parts), documentFileFlow))
  return answerDelayDiagnosticsReportEntry(entry, filterColumn, reportHeld, {
    clipboard: parts.clipboard, files: parts.files, raiseFileFault: parts.raiseFileFault, holdWindow: windows.holdReport,
    confirmOverwrite: documentFileFlow.askToWriteOverDestination,
    raiseCopyRefused: () => parts.raiseNotice(COPY_REFUSED_REASON, null),
    askFixWrite: (writeForm, fixBundle) => parts.sendToSession({ type: 'documentFileWriteAsked', writeForm: { kind: writeForm }, fixBundle }, parts.readValues()),
    /** @purity non-pure */
    jumpToFix: (cell) => {
      const frame = parts.readValues()
      if (frame !== null) jumpToSearchHit(parts, cell, frame, reportBeforeJumpOf(parts))
    },
    writeView: (view) => parts.shownTasks.writeViews({ delayDiagnosisReportWindow: view }),
  }, listed)
}

/** @purity semi-pure-mutable */
export function reportBeforeJumpOf(parts: ReportEntryParts) {
  return {
    windows: parts.windows,
    answerReportEntry: (entry: IconId, filterColumn: string | null): boolean => answerReportEntry(parts, entry, filterColumn),
    jumpViewWrites: parts.shownTasks.jumpViewWrites,
    oweLanding: parts.owedJump.owe,
    openField: parts.openField,
  }
}
