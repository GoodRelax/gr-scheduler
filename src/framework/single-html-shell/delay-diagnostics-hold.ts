// File: SingleHtmlShell frame loop: holds the delay diagnostics result (FR-130, S-445), diagnosed once per held document, and shows or hides it on the entries: drops a task whose marker was operated, points at the window's row (RW-19) and leaves out the fix proposals issued after the run (RW-16, FR-155).
// @unit      UF-233  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import {
  delayDiagnosticsReportRows,
  diagnosedMarkerRowsOf,
  type DelayDiagnosticsReport,
  type FixLogRow,
} from '../../entity/document-model/schedule/schedule'
import type { geometryFromLayout } from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import { settingsOf } from '../../use-case/edit-document/edit-document'
import { tableViewOf } from '../../use-case/advance-screen-session/advance-screen-session'
import { delayDiagnosisOf } from '../../use-case/run-delay-diagnostics/run-delay-diagnostics'
import {
  delayDiagnosticsReportShowingRow,
  type DelayDiagnosticsReportWindow,
  type DisplayLanguage,
  type IconId,
} from '../../adapter/screen-renderer/screen-renderer'
import {
  DELAY_DIAGNOSTICS_REPORT_SURFACE,
  type DelayFixTables,
  type DelayFixTelling,
} from './delay-diagnostics-report-window'
import { screenLanguageIn } from './screen-session-queries'
import type { FrameLoopParts } from './frame-loop'

const DELAY_DIAGNOSTICS_ENTRY: IconId = 'IC-107'
const RE_DIAGNOSE_ENTRY: IconId = 'IC-168'

export type DelayDiagnosticsDrawing = NonNullable<Parameters<typeof geometryFromLayout>[6]>

export interface HeldDelayDiagnostics {
  readonly of: Document
  readonly report: DelayDiagnosticsReport
  readonly drawing: DelayDiagnosticsDrawing
  readonly reportTaskUids: ReadonlySet<number>
  readonly markedTaskUids: ReadonlySet<number>
  readonly fixLogAtRun: ReadonlySet<FixLogRow>
}

// Spec: FR-130, FR-133, PE-8, T-315, S-3, IMPS-545, IMPS-549
// Why: made only on a run (IC-107, IC-168), never on an edit.
/** @purity pure */
function delayDiagnosticsOf(document: Document, fixLogAtRun: ReadonlySet<FixLogRow>): HeldDelayDiagnostics {
  const report = delayDiagnosisOf(document)
  const symbolByUid = new Map(diagnosedMarkerRowsOf(report, document.scheduleData))
  const reportTaskUids = new Set(delayDiagnosticsReportRows(report, document.scheduleData).map((row) => row.taskUid))
  return { of: document, report, drawing: { shown: true, symbolByUid }, reportTaskUids, markedTaskUids: new Set(symbolByUid.keys()), fixLogAtRun }
}

// Spec: IMPS-560
/** @purity pure */
function heldAfterMarkerOperated(held: HeldDelayDiagnostics | null, taskUid: number | null): HeldDelayDiagnostics | null {
  if (held === null || taskUid === null || !held.markedTaskUids.has(taskUid)) return held
  const symbolByUid = new Map(held.drawing.symbolByUid)
  symbolByUid.delete(taskUid)
  return { ...held, drawing: { ...held.drawing, symbolByUid }, markedTaskUids: new Set(symbolByUid.keys()) }
}

type DelayFixSubjectKey = Pick<FixLogRow, 'fixRow' | 'findingRow' | 'taskUid' | 'column'>

// Spec: RW-16, FR-130, FR-155
/** @purity pure */
export function proposalsNotIssuedSinceRun<R extends DelayFixSubjectKey>(proposals: readonly R[], log: readonly FixLogRow[], logAtRun: ReadonlySet<FixLogRow>): readonly R[] {
  const issued = log.filter((one) => !logAtRun.has(one))
  if (issued.length === 0) return proposals
  const isIssued = (row: R): boolean =>
    issued.some((one) => one.fixRow === row.fixRow && one.findingRow === row.findingRow && one.taskUid === row.taskUid && one.column === row.column)
  return proposals.filter((row) => !isIssued(row))
}

// Spec: RW-1, S-451
/** @purity pure */
export function isDelayDiagnosticsReportOpen(isDelayDiagnosticsShown: boolean, report: DelayDiagnosticsReportWindow | null): boolean {
  return isDelayDiagnosticsShown && report !== null
}

interface DelayDiagnosticsPress {
  readonly isReportOpen: boolean
  readonly show: (isShown: boolean) => void
  readonly closeReport: () => boolean
}

// Spec: FR-130, RW-1, RW-3, IC-52, IC-168, IMPS-546, IMPS-551, IMPS-552, IMPS-553, IMPS-555, IMPS-557
// Why: null is an entry of neither; an open window (minimized included) closes as its IC-52 does and the marks stay.
/** @purity non-pure */
export function answerDelayDiagnosticsEntry(entry: IconId, surface: string | null, press: DelayDiagnosticsPress): boolean | null {
  if (entry === RE_DIAGNOSE_ENTRY && surface === DELAY_DIAGNOSTICS_REPORT_SURFACE) {
    press.show(true)
    return true
  }
  if (entry !== DELAY_DIAGNOSTICS_ENTRY) return null
  if (press.isReportOpen) return press.closeReport()
  press.show(true)
  return true
}

// Spec: FR-134, RW-6, RW-7
/** @purity pure */
function reportHeldOf(
  window: DelayDiagnosticsReportWindow | null,
  diagnostics: { readonly report: DelayDiagnosticsReport } | null,
  document: Document,
  language: DisplayLanguage,
  fixTables?: DelayFixTables,
) {
  if (window === null || diagnostics === null) return null
  const documentName = document.scheduleData.project?.title ?? ''
  const settings = settingsOf(document)
  const view = tableViewOf(settings, 'delayDiagnosisReportWindow')
  const isTimeOfDayVisible = settings.isTimeOfDayVisible === true
  const viewTimeZone = settings.viewTimeZone
  return { window, view, report: diagnostics.report, schedule: document.scheduleData, documentName, language, isTimeOfDayVisible, viewTimeZone, ...(fixTables === undefined ? {} : { fixTables }) }
}

export interface FixLogSource {
  readonly readDelayFixLog?: () => readonly FixLogRow[]
  readonly readDelayFixTelling?: () => DelayFixTelling | null
}

/** @purity non-pure */
export function delayDiagnosticsHoldOf() {
  let delayDiagnosticsShown = false
  let delayDiagnosticsHeld: HeldDelayDiagnostics | null = null
  return {
    /** @purity semi-pure-mutable */
    isShown: (): boolean => delayDiagnosticsShown,
    /** @purity non-pure */
    heldOrDiagnosed: (diagnose: () => HeldDelayDiagnostics): HeldDelayDiagnostics => (delayDiagnosticsHeld ??= diagnose()),
    /** @purity non-pure */
    holdShown(isShown: boolean): void {
      delayDiagnosticsShown = isShown
    },
    /** @purity non-pure */
    forgetDiagnosis(): void {
      delayDiagnosticsHeld = null
    },
    /** @purity non-pure */
    dropDiagnosedTaskWithOperatedMarker(taskUid: number | null): void {
      delayDiagnosticsHeld = heldAfterMarkerOperated(delayDiagnosticsHeld, taskUid)
    },
  }
}

export type DelayDiagnosticsHold = ReturnType<typeof delayDiagnosticsHoldOf>

type DiagnosticsParts = Pick<FrameLoopParts, 'delayDiagnostics' | 'windows' | 'documentFileFlow' | 'readHeld'>

// Spec: IMPS-556
/** @purity non-pure */
export function delayDiagnosticsNow(parts: DiagnosticsParts): HeldDelayDiagnostics | null {
  const hold = parts.delayDiagnostics
  return hold.isShown()
    ? hold.heldOrDiagnosed(() => parts.windows.keepMarkWithin(delayDiagnosticsOf(parts.readHeld().document, new Set(parts.documentFileFlow.readDelayFixLog?.() ?? []))))
    : null
}

// Spec: RW-1, S-451, FR-130, IMPS-612, IMPS-552, IMPS-554, IMPS-555, IMPS-557, IMPS-558, IMPS-559
/** @purity non-pure */
export function showDelayDiagnostics(parts: DiagnosticsParts, isShown: boolean): void {
  const { delayDiagnostics, windows } = parts
  const isRunAgain = isShown && delayDiagnostics.isShown()
  delayDiagnostics.holdShown(isShown)
  if (!isShown || isRunAgain) delayDiagnostics.forgetDiagnosis()
  if (!isShown) parts.documentFileFlow.forgetDelayFixLog()
  windows.holdReport(isRunAgain ? windows.shownReport() : isShown ? windows.reopenedReport() : null)
}

// Trap: a thunk, so the fix tables are read after the diagnostics are made, never before.
/** @purity non-pure */
export function reportHeldNow(
  parts: DiagnosticsParts & Pick<FrameLoopParts, 'readSession'>,
  window: DelayDiagnosticsReportWindow | null,
  fixTablesOf: () => DelayFixTables | undefined,
) {
  return reportHeldOf(window, delayDiagnosticsNow(parts), parts.readHeld().document, screenLanguageIn(parts.readSession()), fixTablesOf())
}

// Spec: RW-19
/** @purity non-pure */
export function showDiagnosisRow(parts: DiagnosticsParts & Pick<FrameLoopParts, 'readSession' | 'shownTasks'>, taskUid: number): void {
  const reportHeld = reportHeldNow(parts, parts.windows.shownReport(), () => undefined)
  const shown = reportHeld === null ? null : delayDiagnosticsReportShowingRow(reportHeld.window, reportHeld.view, taskUid, reportHeld)
  if (shown === null) return
  parts.shownTasks.writeViews({ delayDiagnosisReportWindow: shown.view })
  parts.windows.holdReport(shown.window)
}
