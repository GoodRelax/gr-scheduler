// File: SingleHtmlShell: answers the Delay Diagnosis Report window's entries: its tables and frame, IC-108, IC-140 and the fixes (IC-154 .. IC-160).
// @unit      UF-195  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import { stepStandingOf, type EditHistory } from '../../entity/document-model/edit-history/edit-history'
import {
  delayFixCommands,
  delayFixLogRowsOf,
  delayFixProposalRows,
  proposeDelayFixes,
  type DelayDiagnosisReport,
  type DelayFixCheck,
  type FixLogRow,
  type FixProposalRow,
  type ScheduleData,
} from '../../entity/document-model/schedule/schedule'
import { writeClipboard, type Clipboard } from '../../adapter/clipboard-gateway/clipboard-gateway'
import { type FileFlowWriteForm, type SessionEffect, type TableView, COPY_REFUSED_REASON, notificationReasonOfRefusals } from '../../use-case/advance-screen-session/advance-screen-session'
import type { BatchRefusal } from '../../use-case/apply-document-change/apply-document-change'
import { delayDiagnosisOf } from '../../use-case/diagnose-delay/diagnose-delay'
import { isSameValue } from '../../use-case/edit-document/edit-document'
import {
  DELAY_FIX_LOG_EXTENSION,
  delayDiagnosisReportAfterEntry,
  delayDiagnosisReportFileNameOf,
  delayDiagnosisReportMarkdownOf,
  delayFixLogFileNameOf,
  delayFixLogTsvOf,
  type DelayDiagnosisReportWindow,
  type DisplayLanguage,
  type IconId,
} from '../../adapter/screen-renderer/screen-renderer'
import { readLocalMoment } from './clock-readers'
import { delayDiagnosisNow, reportHeldNow } from './delay-diagnosis-hold'
import { jumpToSearchHit } from './search-hit-jump'
import type { FrameLoopHands, FrameLoopParts, FrameValues } from './frame-loop'

export { DELAY_DIAGNOSIS_REPORT_SURFACE } from '../../adapter/screen-renderer/screen-renderer'

const COPY_ENTRY: IconId = 'IC-108'
const EXPORT_ENTRY: IconId = 'IC-140'
const FIX_LOG_TSV_ENTRY: IconId = 'IC-169'

export interface ReportHeld {
  readonly window: DelayDiagnosisReportWindow
  readonly view: TableView
  readonly report: DelayDiagnosisReport
  readonly schedule: ScheduleData
  readonly documentName: string
  readonly language: DisplayLanguage
  readonly fixTables?: DelayFixTables
  readonly isTimeOfDayVisible?: boolean
  readonly viewTimeZone?: unknown
}

export type DelayFixTables = NonNullable<Parameters<typeof delayDiagnosisReportAfterEntry>[4]['fixTables']>
export type DelayFixTelling = NonNullable<DelayFixTables['telling']>
type DelayReportAsk = NonNullable<NonNullable<ReturnType<typeof delayDiagnosisReportAfterEntry>>['asked']>
type DelayFixWriteForm = Extract<DelayReportAsk, { readonly kind: 'fixWrite' }>['writeForm']
type FixJumpCell = Extract<DelayReportAsk, { readonly kind: 'fixJump' }>['target']

export interface ReportOutlets {
  readonly clipboard: Clipboard | undefined
  readonly askFileWrite: (writeForm: FileFlowWriteForm) => void
  readonly raiseCopyRefused: () => void
  readonly holdWindow: (window: DelayDiagnosisReportWindow | null) => void
  readonly writeView: (view: TableView) => void
  readonly applyFixes?: (fixBundle: readonly FixProposalRow[]) => void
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

// Spec: FR-134, RW-6, RW-7, T-227, T-290, IMPS-633, IMPS-634
// Why: the file goes through documentFileWriteAsked like a save, so QN-20's answer reaches the write (DI-4).
// Trap: started inside the input's own call; deferred, the browser can refuse the clipboard write and the picker.
/** @purity non-pure */
function handOutMarkdown(entry: IconId, held: ReportHeld, outlets: ReportOutlets): void {
  const stamp = { documentName: held.documentName, madeAt: madeAtText(new Date()) }
  const text = delayDiagnosisReportMarkdownOf(
    held.window, held.view, held.report, held.schedule, held.language, stamp, held.fixTables, held.isTimeOfDayVisible, held.viewTimeZone,
  )
  if (entry === COPY_ENTRY) {
    const seam = outlets.clipboard
    if (seam === undefined) return outlets.raiseCopyRefused()
    void writeClipboard(seam, { kind: 'document', text }).then((writing) => (writing.ok ? undefined : outlets.raiseCopyRefused()))
    return
  }
  const suggestedFileName = delayDiagnosisReportFileNameOf(held.documentName, held.report.statusDate)
  outlets.askFileWrite({ kind: 'delayReportExport', text, suggestedFileName })
}

// Spec: RW-20, IO-9, IC-169, T-290
/** @purity non-pure */
function handOutFixLogTsv(held: ReportHeld, outlets: ReportOutlets): void {
  const text = delayFixLogTsvOf(held.window, held.report, held.schedule, held.language, held.fixTables, held.isTimeOfDayVisible, held.viewTimeZone)
  const suggestedFileName = delayFixLogFileNameOf(held.documentName, localMomentOf(new Date()), DELAY_FIX_LOG_EXTENSION)
  outlets.askFileWrite({ kind: 'delayFixRecordExport', text, suggestedFileName })
}

// Spec: T-346, IC-108, IC-140, RW-1, TV-8, UN-20, IO-8
// Why: the view is written before the window is held, so a close that lifts the filter writes it once (CM-112).
/** @purity non-pure */
export function answerDelayDiagnosisReportEntry(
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
  const answer = delayDiagnosisReportAfterEntry(held.window, held.view, entry, filterColumn, held, listed)
  return answer !== null && handOn(answer, outlets)
}

// Spec: RW-12, RW-14, FR-155
/** @purity non-pure */
function handOn(answer: NonNullable<ReturnType<typeof delayDiagnosisReportAfterEntry>>, outlets: ReportOutlets): true {
  outlets.writeView(answer.view)
  outlets.holdWindow(answer.window)
  if (answer.asked?.kind === 'applyFixes') outlets.applyFixes?.(answer.asked.fixBundle)
  if (answer.asked?.kind === 'fixWrite') outlets.askFixWrite?.(answer.asked.writeForm, answer.asked.fixBundle)
  if (answer.asked?.kind === 'fixJump') outlets.jumpToFix?.(answer.asked.target)
  return true
}

/** @purity pure */
export function withoutDelayFixes(window: DelayDiagnosisReportWindow): DelayDiagnosisReportWindow {
  if (window.fixes === undefined) return window
  return { shown: window.shown, panel: window.panel, isInFront: window.isInFront }
}

const NO_PICKS: NonNullable<DelayDiagnosisReportWindow['fixes']>['picks'] = {}

// Spec: RW-16, DX-11, DX-12, FR-155, T-374
// Why: the proposals are made again on each diagnosis (a new document) and each pick, never per frame (rule 04).
/** @purity non-pure */
export function delayFixTablesKeeper() {
  let made: { readonly of: Document; readonly report: DelayDiagnosisReport; readonly picks: typeof NO_PICKS; readonly rows: readonly FixProposalRow[] } | null = null
  return /** @purity non-pure */ (diagnosis: { readonly of: Document; readonly report: DelayDiagnosisReport }, window: DelayDiagnosisReportWindow, log: readonly FixLogRow[]): DelayFixTables => {
    const picks = window.fixes?.picks ?? NO_PICKS
    const isFresh = made !== null && made.of === diagnosis.of && made.report === diagnosis.report && made.picks === picks
    if (made === null || !isFresh) {
      const proposed = proposeDelayFixes(diagnosis.of, diagnosis.report, Object.values(picks))
      made = { ...diagnosis, picks, rows: delayFixProposalRows(proposed, diagnosis.of.scheduleData) }
    }
    return { proposals: made.rows, log }
  }
}

type ReportEntryParts = Pick<FrameLoopHands, 'readSession' | 'readHeld' | 'readValues' | 'sendToSession' | 'writeDocument' | 'raiseNotification' | 'clipboard'>
  & Pick<FrameLoopParts, 'windows' | 'delayDiagnosis' | 'documentFileFlow' | 'shownTasks' | 'owedJump' | 'openPropertyRow'>

// Spec: FR-134, FR-155, T-346, RW-6, RW-7, RW-12, RW-14
/** @purity non-pure */
export function answerReportEntry(parts: ReportEntryParts, entry: IconId, filterColumn: string | null, listed?: readonly string[] | null): boolean {
  const { windows, documentFileFlow } = parts
  const reportHeld = reportHeldNow(parts, windows.report(), () => windows.fixTablesNow(delayDiagnosisNow(parts), documentFileFlow))
  return answerDelayDiagnosisReportEntry(entry, filterColumn, reportHeld, {
    clipboard: parts.clipboard, holdWindow: windows.holdReport,
    askFileWrite: (writeForm) => parts.sendToSession({ type: 'documentFileWriteAsked', writeForm, fixBundle: null }, parts.readValues()),
    raiseCopyRefused: () => parts.raiseNotification(COPY_REFUSED_REASON, null),
    /** @purity non-pure */
    applyFixes: (fixBundle) => {
      const session = parts.readSession()
      const frame = parts.readValues()
      if (session.fileFlow.currentFileOperationState.kind !== 'idle') return void parts.raiseNotification('RS-27', null)
      if (frame === null) return
      const checks = Object.values(windows.report()?.fixes?.picks ?? NO_PICKS)
      documentFileFlow.applyCheckedFixes({ rows: fixBundle, checks, madeOf: delayDiagnosisNow(parts)?.of ?? null }, frame)
    },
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
    openPropertyRow: parts.openPropertyRow,
  }
}

// Trap: the session carries the rows opaquely; they are the very FixProposalRow values the report window handed in.
type CheckedFixRows = readonly FixProposalRow[]

export type CarriedFixBundle = Extract<SessionEffect, { readonly type: 'issueDelayFixBundle' }>['fixBundle']

// Spec: FM-10
// Why: derived from delayFixLogRowsOf, so the writer's shape has one source (delay-fixes.ts FixLogWriter).
type FixLogWriter = NonNullable<Parameters<typeof delayFixLogRowsOf>[2]>

type FixHoldHands = Pick<FrameLoopHands, 'readHeld' | 'writeDocument'>

// Trap: a step is known by its own list of command names; every view change outside the history replaces its document (UN-8).
interface AppliedFixBundle {
  readonly logRows: readonly FixLogRow[]
  readonly stepCommands: readonly string[]
}

// Spec: RW-16
/** @purity pure */
function bundleStandingOf(history: EditHistory<{ readonly commands: readonly string[] }>, bundle: AppliedFixBundle) {
  return stepStandingOf(history, (step) => step.commands === bundle.stepCommands)
}

// Spec: IMPS-647
interface AskedFixes {
  readonly rows: CheckedFixRows
  readonly checks: readonly DelayFixCheck[]
  readonly madeOf: Document | null
}

type RefusedFixTelling = Extract<DelayFixTelling, { readonly kind: 'refused' }>

// Spec: IMPS-650
// Why: a refusal names the place of its command in the bundle, and the commands stand in the order the rows apply.
/** @purity pure */
function refusedFixOf(rows: CheckedFixRows, refusals: readonly BatchRefusal[]): RefusedFixTelling | null {
  const rowOfCommand = [...rows].sort((a, b) => a.applyIndex - b.applyIndex).flatMap((row) => delayFixCommands([row]).map(() => row))
  const first = refusals[0]
  const row = first === undefined ? undefined : rowOfCommand[first.commandIndex]
  if (first === undefined || row === undefined) return null
  return { kind: 'refused', row, reason: notificationReasonOfRefusals(refusals.filter((one) => one.commandIndex === first.commandIndex)) }
}

// Spec: IMPS-646, IMPS-647
// Why: only the rows asked for are applied in the making, or a fix found since would put its value into their commands.
/** @purity pure */
function matchingFixesOf(document: Document, asked: AskedFixes): { readonly kind: 'matched'; readonly rows: CheckedFixRows } | RefusedFixTelling {
  if (asked.madeOf === document) return { kind: 'matched', rows: asked.rows }
  const dates = new Map(asked.checks.map((one) => [one.key, one.date]))
  const checks = asked.rows.map((row) => ({ key: row.key, checked: true, choice: row.chosenChoiceKey, date: dates.get(row.key) ?? null }))
  const byKey = new Map(proposeDelayFixes(document, delayDiagnosisOf(document), checks, true).map((row) => [row.key, row]))
  const matches: FixProposalRow[] = []
  for (const row of asked.rows) {
    const current = byKey.get(row.key)
    if (!current?.isChecked || !current.isCheckable || !isSameValue(row.before, current.before) || !isSameValue(row.after, current.after)) {
      return { kind: 'refused', row, reason: current?.refusalReason === 'userNotConfirmedAsAllowedEditor' ? 'RS-61' : 'RS-10' }
    }
    matches.push(current)
  }
  return { kind: 'matched', rows: matches }
}

// Spec: IMPS-646, IMPS-649, IMPS-650, IMPS-651, IMPS-652, RW-17
/** @purity non-pure */
function appliedFixHoldOf(hands: FixHoldHands, screenWriter: FixLogWriter['type']) {
  let applied: readonly AppliedFixBundle[] = []
  let telling: DelayFixTelling | null = null
  /** @purity non-pure */
  function noteApplied(rows: CheckedFixRows, fixedBy: FixLogWriter): void {
    const { history } = hands.readHeld()
    const step = history.done.at(-1)?.step
    if (step === undefined) return
    const kept = applied.filter((one) => bundleStandingOf(history, one) !== 'gone')
    applied = [...kept, { logRows: delayFixLogRowsOf(rows, readLocalMoment(), fixedBy), stepCommands: step.commands }]
    telling = { kind: 'fixed', count: rows.length }
  }
  return {
    /** @purity non-pure */
    applyCheckedFixes(asked: AskedFixes, frame: FrameValues): void {
      const before = hands.readHeld().document
      const made = matchingFixesOf(before, asked)
      telling = made.kind === 'refused' ? made : null
      if (made.kind === 'refused') return
      telling = refusedFixOf(made.rows, hands.writeDocument(delayFixCommands(made.rows), frame, false, true) ?? [])
      if (hands.readHeld().document !== before) noteApplied(made.rows, { type: screenWriter })
    },
    // Why: the Agent API writes the bundle itself (its own step, no save first); the log kept here names the Agent API's writer (FM-10).
    /** @purity non-pure */
    applyDelayFixes(rows: CheckedFixRows, before: Document, after: Document, fixedBy: FixLogWriter): void {
      if (rows.length > 0 && after !== before) noteApplied(rows, fixedBy)
    },
    // Why: asked when a save begins, so the message of a fix applied while the file is written stays.
    /** @purity semi-pure-mutable */
    fixTellingForgetterOnSave(): () => void {
      const begun = telling
      return /** @purity non-pure */ () => {
        if (telling?.kind === 'fixed' && telling === begun) telling = null
      }
    },
    /** @purity non-pure */
    forgetUndoneFixTelling(): void {
      const latest = applied.at(-1)
      if (telling?.kind === 'fixed' && latest && bundleStandingOf(hands.readHeld().history, latest) !== 'done') telling = null
    },
    /** @purity semi-pure-mutable */
    readDelayFixLog(): readonly FixLogRow[] {
      const { history } = hands.readHeld()
      return applied.filter((one) => bundleStandingOf(history, one) === 'done').flatMap((one) => one.logRows)
    },
    /** @purity semi-pure-mutable */
    readDelayFixTelling: (): DelayFixTelling | null => telling,
    /** @purity non-pure */
    forgetAppliedFixes(): void {
      applied = []
      telling = null
    },
  }
}

// Spec: FR-155, IMPS-647, FM-10, RW-12
// Why: the screen's fix entrance writes as the person, so the caller hands in the stamp's own screen writer (lastEditedBy).
/** @purity non-pure */
export function delayFixBundleHoldOf(hands: FixHoldHands, screenWriter: FixLogWriter['type']) {
  const fixes = appliedFixHoldOf(hands, screenWriter)
  let backupChecks: readonly DelayFixCheck[] | null = null
  return {
    ...fixes,
    /** @purity non-pure */
    holdBackupChecks(checks: readonly DelayFixCheck[]): void {
      backupChecks = checks
    },
    /** @purity non-pure */
    issueDelayFixBundle(carried: CarriedFixBundle, frame: FrameValues | null): void {
      const checks = backupChecks
      backupChecks = null
      if (frame === null || checks === null || !carried?.length) return
      fixes.applyCheckedFixes({ rows: carried as CheckedFixRows, checks, madeOf: null }, frame)
    },
    /** @purity non-pure */
    forgetDelayFixLog(): void {
      backupChecks = null
      fixes.forgetAppliedFixes()
    },
  }
}
