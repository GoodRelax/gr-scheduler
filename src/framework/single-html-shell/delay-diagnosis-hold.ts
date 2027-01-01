// File: SingleHtmlShell frame loop: holds the delay diagnostics result (FR-130), diagnosed once per held document, and shows or hides it (S-445, its machine of T-280) on the entries: drops a task whose marker was operated, points at the window's row (RW-19) and leaves out the fix proposals issued after the run (RW-16, FR-155).
// @unit      UF-233  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import {
  delayDiagnosisReportRows,
  diagnosisStatusesOf,
  diagnosedMarkerRowsOf,
  type DelayDiagnosisReport,
  type LastDiagnosis,
  type FixLogRow,
} from '../../entity/document-model/schedule/schedule'
import type { geometryFromLayout } from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import { isSameValue, settingsOf } from '../../use-case/edit-document/edit-document'
import { tableViewOf, type ScreenValuesEvent } from '../../use-case/advance-screen-session/advance-screen-session'
import { delayDiagnosisOf, lastDiagnosisOf } from '../../use-case/diagnose-delay/diagnose-delay'
import {
  DELAY_DIAGNOSIS_REPORT_SURFACE,
  delayDiagnosisReportShowingRow,
  displayLanguageOf,
  type DelayDiagnosisReportWindow,
  type DisplayLanguage,
  type IconId,
} from '../../adapter/screen-renderer/screen-renderer'
import type { DelayFixTables, DelayFixTelling } from './delay-diagnosis-report-window'
import type { FrameLoopParts, ScreenLink } from './frame-loop'

const DELAY_DIAGNOSIS_ENTRY: IconId = 'IC-107'
const RE_DIAGNOSE_ENTRY: IconId = 'IC-168'

const DELAY_DIAGNOSIS_RUN_ASKED: ScreenValuesEvent = { type: 'delayDiagnosisRunAsked' }
const DELAY_DIAGNOSIS_ENDED: ScreenValuesEvent = { type: 'delayDiagnosisEnded' }

export type DelayDiagnosisDrawing = NonNullable<Parameters<typeof geometryFromLayout>[6]>

export interface HeldDelayDiagnosis {
  readonly of: Document
  readonly report: DelayDiagnosisReport
  readonly toldReport: Parameters<typeof delayDiagnosisReportRows>[0]
  readonly drawing: DelayDiagnosisDrawing
  readonly diagnosisStatuses: LastDiagnosis['diagnosisStatuses']
  readonly reportTaskUids: ReadonlySet<number>
  readonly markedTaskUids: ReadonlySet<number>
  readonly fixLogAtRun: ReadonlySet<FixLogRow>
}

// Spec: FR-130, FR-133, PE-8, T-315, S-3, IMPS-545, IMPS-549, IMPS-556
// Why: made only on a run (IC-107, IC-168), never on an edit.
/** @purity pure */
function heldDelayDiagnosisOf(document: Document, fixLogAtRun: ReadonlySet<FixLogRow>): HeldDelayDiagnosis {
  const report = delayDiagnosisOf(document)
  const toldReport = { ...report, diagnosedSchedule: document.scheduleData }
  const symbolByUid = new Map(diagnosedMarkerRowsOf(report, document.scheduleData))
  const diagnosisStatuses = diagnosisStatusesOf(report)
  const reportTaskUids = new Set(diagnosisStatuses.keys())
  return { of: document, diagnosisStatuses, report, toldReport, drawing: { isShown: true, symbolByUid }, reportTaskUids, markedTaskUids: new Set(symbolByUid.keys()), fixLogAtRun }
}

// Spec: IMPS-560
/** @purity pure */
function heldAfterMarkerOperated(held: HeldDelayDiagnosis | null, taskUid: number | null): HeldDelayDiagnosis | null {
  if (held === null || taskUid === null || !held.markedTaskUids.has(taskUid)) return held
  const symbolByUid = new Map(held.drawing.symbolByUid)
  symbolByUid.delete(taskUid)
  return { ...held, drawing: { ...held.drawing, symbolByUid }, markedTaskUids: new Set(symbolByUid.keys()) }
}

type DelayFixSubjectKey = Pick<FixLogRow, 'findingReason' | 'taskUid' | 'propertyField'>

// Spec: RW-16, FR-130, FR-155
/** @purity pure */
export function proposalsNotIssuedSinceRun<R extends DelayFixSubjectKey>(proposals: readonly R[], log: readonly FixLogRow[], logAtRun: ReadonlySet<FixLogRow>): readonly R[] {
  const issued = log.filter((one) => !logAtRun.has(one))
  if (issued.length === 0) return proposals
  const isIssued = (row: R): boolean =>
    issued.some((one) => one.findingReason === row.findingReason && one.taskUid === row.taskUid && one.propertyField === row.propertyField)
  return proposals.filter((row) => !isIssued(row))
}

// Spec: RW-1, S-451
/** @purity pure */
export function isDelayDiagnosisReportOpen(isDelayDiagnosisShown: boolean, report: DelayDiagnosisReportWindow | null): boolean {
  return isDelayDiagnosisShown && report !== null
}

interface DelayDiagnosisPress {
  readonly isReportOpen: boolean
  readonly show: (isShown: boolean) => void
  readonly closeReport: () => boolean
}

// Spec: FR-130, RW-1, RW-3, IC-52, IC-168, IMPS-546, IMPS-551, IMPS-552, IMPS-553, IMPS-555, IMPS-557
// Why: null is an entry of neither; an open window (minimized included) closes as its IC-52 does and the marks stay.
/** @purity non-pure */
export function answerDelayDiagnosisEntry(entry: IconId, surface: string | null, press: DelayDiagnosisPress): boolean | null {
  if (entry === RE_DIAGNOSE_ENTRY && surface === DELAY_DIAGNOSIS_REPORT_SURFACE) {
    press.show(true)
    return true
  }
  if (entry !== DELAY_DIAGNOSIS_ENTRY) return null
  if (press.isReportOpen) return press.closeReport()
  press.show(true)
  return true
}

// Spec: FR-134, RW-6, RW-7
/** @purity pure */
function reportHeldOf(
  window: DelayDiagnosisReportWindow | null,
  diagnostics: Pick<HeldDelayDiagnosis, 'toldReport'> | null,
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
  return { window, view, report: diagnostics.toldReport, schedule: document.scheduleData, documentName, language, isTimeOfDayVisible, viewTimeZone, ...(fixTables === undefined ? {} : { fixTables }) }
}

export interface FixLogSource {
  readonly readDelayFixLog?: () => readonly FixLogRow[]
  readonly readDelayFixTelling?: () => DelayFixTelling | null
}

/** @purity non-pure */
export function delayDiagnosisHoldOf(screen: ScreenLink) {
  let delayDiagnosisHeld: HeldDelayDiagnosis | null = null
  return {
    /** @purity semi-pure-mutable */
    readLastDiagnosis: (document: Document): LastDiagnosis | null =>
      lastDiagnosisOf(document, delayDiagnosisHeld?.report.isDiagnosed ? delayDiagnosisHeld : null, isSameValue),
    /** @purity semi-pure-mutable */
    isShown: (): boolean => screen.read().currentDelayDiagnosisDisplayState.kind === 'shown',
    /** @purity non-pure */
    heldOrDiagnosed: (diagnose: () => HeldDelayDiagnosis): HeldDelayDiagnosis => (delayDiagnosisHeld ??= diagnose()),
    /** @purity non-pure */
    holdShown(isShown: boolean): void {
      screen.send(isShown ? DELAY_DIAGNOSIS_RUN_ASKED : DELAY_DIAGNOSIS_ENDED)
    },
    /** @purity non-pure */
    forgetDiagnosis(): void {
      delayDiagnosisHeld = null
    },
    /** @purity non-pure */
    dropDiagnosedTaskWithOperatedMarker(taskUid: number | null): void {
      delayDiagnosisHeld = heldAfterMarkerOperated(delayDiagnosisHeld, taskUid)
    },
  }
}

export type DelayDiagnosisHold = ReturnType<typeof delayDiagnosisHoldOf>

type DiagnosticsParts = Pick<FrameLoopParts, 'delayDiagnosis' | 'windows' | 'documentFileFlow' | 'readHeld'>

// Spec: IMPS-556
/** @purity non-pure */
export function delayDiagnosisNow(parts: DiagnosticsParts): HeldDelayDiagnosis | null {
  const hold = parts.delayDiagnosis
  return hold.isShown()
    ? hold.heldOrDiagnosed(() => parts.windows.keepMarkWithin(heldDelayDiagnosisOf(parts.readHeld().document, new Set(parts.documentFileFlow.readDelayFixLog?.() ?? []))))
    : null
}

// Spec: OP-18, IMPS-2401
/** @purity non-pure */
export function resetDelayDiagnosisForReplacedDocument(parts: DiagnosticsParts): void {
  const { document } = parts.readHeld()
  const search = document.documentSettings?.tableWindows?.searchWindow
  parts.delayDiagnosis.forgetDiagnosis()
  const isDiagnosisColumnUsed = search?.columnSort?.column === 'diagnosisStatus'
    || search?.columnFilters?.some((filter) => filter.column === 'diagnosisStatus') === true
  if (isDiagnosisColumnUsed) parts.delayDiagnosis.heldOrDiagnosed(() => heldDelayDiagnosisOf(document, new Set()))
}

// Spec: RW-1, S-451, FR-130, IMPS-612, IMPS-552, IMPS-554, IMPS-555, IMPS-557, IMPS-558, IMPS-559
/** @purity non-pure */
export function showDelayDiagnosis(parts: DiagnosticsParts, isShown: boolean): void {
  const { delayDiagnosis, windows } = parts
  const isRunAgain = isShown && delayDiagnosis.isShown()
  delayDiagnosis.holdShown(isShown)
  if (isShown) {
    delayDiagnosis.forgetDiagnosis()
    delayDiagnosisNow(parts)
  }
  if (!isShown) parts.documentFileFlow.forgetDelayFixLog()
  windows.holdReport(isRunAgain ? windows.shownReport() : isShown ? windows.reopenedReport() : null)
}

// Trap: a thunk, so the fix tables are read after the diagnostics are made, never before.
/** @purity non-pure */
export function reportHeldNow(
  parts: DiagnosticsParts & Pick<FrameLoopParts, 'readSession'>,
  window: DelayDiagnosisReportWindow | null,
  fixTablesOf: () => DelayFixTables | undefined,
) {
  return reportHeldOf(window, delayDiagnosisNow(parts), parts.readHeld().document, displayLanguageOf(parts.readSession()), fixTablesOf())
}

// Spec: RW-19
/** @purity non-pure */
export function showDiagnosisRow(parts: DiagnosticsParts & Pick<FrameLoopParts, 'readSession' | 'shownTasks'>, taskUid: number): void {
  const reportHeld = reportHeldNow(parts, parts.windows.shownReport(), () => undefined)
  const shown = reportHeld === null ? null : delayDiagnosisReportShowingRow(reportHeld.window, reportHeld.view, taskUid, reportHeld)
  if (shown === null) return
  parts.shownTasks.writeViews({ delayDiagnosisReportWindow: shown.view })
  parts.windows.holdReport(shown.window)
}
