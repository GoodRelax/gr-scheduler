// File: cr-617-the-delay-diagnostics-report-window.test: CR-617 / CR-639 / DFC-1711 / CR-648: the report window -- T-347 rows, the T-346 window, and the one Markdown string of IC-108 and IC-140.

import { describe, expect, it } from 'vitest'

import type { FileFlowWriteForm } from '../../src/use-case/advance-screen-session/file-flow-values'
import type { Clipboard, ClipboardContent } from '../../src/adapter/clipboard-gateway/clipboard-gateway'
import {
  OPENED_DELAY_DIAGNOSIS_REPORT,
  delayDiagnosisReportAfterEntry,
  delayDiagnosisReportFileNameOf,
  delayDiagnosisReportMarkdownOf,
  delayDiagnosisReportWithColumnWidth,
  delayDiagnosisReportWithFilterClosed,
  type DelayDiagnosisReportWindow,
} from '../../src/adapter/screen-renderer/screen-renderer'
import { delayDiagnosisReportFromWindow } from '../../src/adapter/screen-renderer/delay-diagnosis-report'
import {
  delayDiagnosisReportMarkdown,
  delayDiagnosisReportRows,
  type DelayDiagnosisReport,
  type ScheduleData as Schedule,
} from '../../src/entity/document-model/schedule/schedule'
import {
  NO_ROW_CHECKED,
  type ScreenSession,
  type TableView,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import { NOT_STORED_SEARCH_WINDOW_SIZES } from '../../src/framework/dom-screen-surface/dom-screen-surface'
import { columnWidthPx, unmeasuredSizing } from '../../src/framework/dom-screen-surface/search-window-drawing'
import { answerDelayDiagnosisReportEntry } from '../../src/framework/single-html-shell/delay-diagnosis-report-window'

const task = (uid: number, name: string, start: string, extra: Record<string, unknown> = {}) => ({
  uid,
  name,
  start: `${start}T08:00:00`,
  finish: `${start}T17:00:00`,
  milestone: false,
  ...extra,
})

const SCHEDULE = {
  tasks: [
    task(1, 'Alpha', '2026-03-02'),
    // Why: 192 of the 480 planned minutes are worked, so UF-75 counts 40 (DT-3).
    task(2, 'Bravo', '2026-01-05', { actualStart: '2026-01-05T08:00:00', actualStop: '2026-01-05T11:12:00' }),
    task(3, 'Charlie', '2026-02-02'),
    task(4, 'Delta', '2026-01-01'),
    task(5, 'Echo', '2026-01-01', { actualStart: '2026-01-01T08:00:00', actualFinish: '2026-01-09T17:00:00' }),
    task(6, 'Foxtrot|Pipe', '2026-04-01'),
    task(7, 'Golf', '2026-05-01'),
  ],
  // Why: CR-710 shows the T-314 quantities through 1d = Project.minutesPerDay (empty, so S-128 = 480 minutes, TX-8).
  project: {},
  resources: [{ uid: 10, name: 'Ann' }],
  assignments: [{ uid: 100, taskUid: 2, resourceUid: 10 }],
} as unknown as Schedule

// Why: CR-710 holds the quantities in working minutes (T-314); 480 is one working day of the fixture (S-128).
const QUANTITIES = { dependencyDelayMinutes: 480, internalDelayMinutes: 960, delayContributionMinutes: 2400, reachedEndTaskCount: 2 }

const REPORT: DelayDiagnosisReport = {
  isDiagnosed: true,
  statusDate: '2026-01-02T17:00:00',
  findings: [
    { findingReason: 'duplicateDependency', findingType: 'contradiction', fixStageIndex: 0, taskUid: 1, taskName: 'Alpha', values: { start: '2026-03-02' }, suggestedActualFinish: null },
    { findingReason: 'dependencyBetweenParentAndChild', findingType: 'suspicion', fixStageIndex: 0, taskUid: 6, taskName: 'Foxtrot|Pipe', values: { percentComplete: 0 }, suggestedActualFinish: null },
  ],
  bottlenecks: [{ taskUid: 2, taskName: 'Bravo', ...QUANTITIES, bottleneckAncestorTaskUids: [3, 2] }],
  endTaskDelays: [],
  diagnosisBlockers: [],
  unreliableTaskCount: 1,
  diagnosisMarks: [
    { taskUid: 1, diagnosisMark: 'unreliable' },
    { taskUid: 2, diagnosisMark: 'bottleneck' },
    { taskUid: 3, diagnosisMark: 'bottleneckPath' },
    { taskUid: 4, diagnosisMark: 'delay' },
    { taskUid: 2, diagnosisMark: 'delay' },
  ],
  finishedDelayContributions: [{ taskUid: 5, taskName: 'Echo', ...QUANTITIES }],
  derivedParentTasks: [],
  delays: [],
}

const SESSION = { screen: { screenLanguage: 'ja' } } as unknown as ScreenSession

const CANVAS = { x: 0, y: 40, width: 1000, height: 600 }

// Why: the table's view is handed in beside the window,
// and the steps that change it answer it back.
const NO_VIEW: TableView = NO_ROW_CHECKED

const viewOf = (window: DelayDiagnosisReportWindow, view: TableView = NO_VIEW) =>
  delayDiagnosisReportFromWindow(SESSION, 'Control', window, view, REPORT, SCHEDULE, { canvas: CANVAS, textSizeStep: 1 })

const withWord = (word: string): DelayDiagnosisReportWindow => ({
  ...OPENED_DELAY_DIAGNOSIS_REPORT,
  panel: { ...OPENED_DELAY_DIAGNOSIS_REPORT.panel, word },
})


// Spec: T-347, DT-8
const REPORT_ORDER: readonly string[] = ['DT-8', 'DT-1', 'DT-11', 'DT-3', 'DT-9', 'DT-4', 'DT-2', 'DT-5', 'DT-6', 'DT-10', 'DT-7']

describe('T-347 -- the rows of the report table (FR-134, DT-1)', () => {
  const rows = delayDiagnosisReportRows(REPORT, SCHEDULE)

  // Spec: IMPS-631, IMPS-638
  it('holds one row per Task, under the first status of DT-1 it holds', () => {
    expect(rows.map((one) => [one.taskUid, one.status])).toEqual([
      [1, 'DG-1'],
      [6, 'suspicion'],
      [2, 'DG-2'],
      [3, 'DG-3'],
      [4, 'DG-4'],
      [5, 'settled'],
    ])
  })

  it('leaves out a Task with no status (T-347 lists only marked, found or settled Tasks)', () => {
    expect(rows.map((one) => one.taskUid)).not.toContain(7)
  })

  it('carries DT-2 as SQ-2 does, and the reason of DT-7 by status', () => {
    expect(rows.find((one) => one.taskUid === 2)?.assigneeNames).toEqual(['Ann'])
    expect(rows.find((one) => one.taskUid === 3)?.reason).toEqual({ kind: 'bottleneckPath', bottleneckNames: ['Bravo'] })
    expect(rows.find((one) => one.taskUid === 1)?.reason.kind).toBe('unreliable')
  })

  // Spec: IMPS-640
  it('orders a status by the oldest Task.start, then by Task.uid (the suspicion before DG-4, CR-648)', () => {
    const tied: DelayDiagnosisReport = { ...REPORT, diagnosisMarks: [1, 3, 4].map((uid) => ({ taskUid: uid, diagnosisMark: 'delay' as const })) }
    expect(delayDiagnosisReportRows(tied, SCHEDULE).map((one) => one.taskUid)).toEqual([1, 6, 4, 3, 5])
  })
})

describe('T-346 -- the report window (RW-2, RW-3, RW-4, RW-9)', () => {
  const view = viewOf(OPENED_DELAY_DIAGNOSIS_REPORT)

  it('RW-2: the title row holds IC-153 and IC-143 by the name, then IC-127, IC-129, IC-130 and IC-52, and no IC-118 or IC-119', () => {
    expect(view?.titleEntries.map((one) => one.icon)).toEqual(['IC-127', 'IC-129', 'IC-130', 'IC-52'])
    expect(view?.tableEntries.map((one) => one.icon)).toEqual(['IC-153', 'IC-143'])
    expect(view?.tableEntries[0]?.isEnabled).toBe(false)
  })

  // Why: CR-797 puts IC-168 at the left end of the RW-3 line.
  it('RW-3: the line under the title holds IC-168, IC-140 then IC-108, before the word field', () => {
    expect(view?.toolEntries.map((one) => one.icon)).toEqual(['IC-168', 'IC-140', 'IC-108'])
  })

  // Why: the base date, the seven DT-1 statuses (suspicion and omission counted apart, CR-919), then DX-7.
  it('RW-4: the summary counts every status and DX-7, and the view holds no legend (CR-648)', () => {
    expect(view).not.toHaveProperty('legend')
    expect(view?.summary.at(-1)?.text).toContain('1')
    expect(view?.summary).toHaveLength(9)
  })

  // Spec: IMPS-629, IMPS-639
  it('T-347: the columns are DT-8, DT-1, DT-11, DT-3, DT-9, DT-4, DT-2, DT-5, DT-6, DT-10, DT-7, and the name cell DT-4 is the one a press jumps from', () => {
    expect(view?.columns.map((one) => one.column)).toEqual(REPORT_ORDER)
    expect(view?.jumpAt).toBe(REPORT_ORDER.indexOf('DT-4'))
  })

  it('RW-9 / CR-721: DT-2, DT-4 and DT-7 start at S-476, S-478 and S-481, the measured ones unmeasured at the floor, and a held width replaces it', () => {
    const columns = view?.columns ?? []
    const sizing = unmeasuredSizing(16)
    expect(columns.map((one) => columnWidthPx(one, sizing))).toEqual(
      ['S-496', null, null, null, null, 'S-478', 'S-476', null, null, null, 'S-481'].map((row) =>
        row === null ? sizing.floor : NOT_STORED_SEARCH_WINDOW_SIZES[row as keyof typeof NOT_STORED_SEARCH_WINDOW_SIZES],
      ),
    )
    expect(columns.filter((one) => one.widthSamples !== null).map((one) => one.column)).toEqual(['DT-1', 'DT-11', 'DT-3', 'DT-9', 'DT-5', 'DT-6', 'DT-10'])
    const widened = delayDiagnosisReportWithColumnWidth(OPENED_DELAY_DIAGNOSIS_REPORT, 'DT-4', 333)
    expect(viewOf(widened)?.columns[REPORT_ORDER.indexOf('DT-4')]?.width).toBe(333)
  })

  it('DT-3, DT-5 and DT-6 write 40%, yyyy/mm/dd and an open actual range', () => {
    const bravo = view?.rows.find((one) => one.target.kind === 'task' && one.target.taskUid === 2)
    expect(bravo?.cells[REPORT_ORDER.indexOf('DT-3')]).toBe('40%')
    expect(bravo?.cells[REPORT_ORDER.indexOf('DT-5')]).toBe('2026/01/05')
    expect(bravo?.cells[REPORT_ORDER.indexOf('DT-6')]).toBe('2026/01/05 -')
  })

  it('RW-3: the word keeps the rows whose DT-1 through DT-5 or DT-11 hold it', () => {
    expect(viewOf(withWord('ann'))?.rows.map((one) => one.status)).toEqual(['DG-2'])
  })

  it('draws nothing while no window or no report is held (RW-1)', () => {
    expect(delayDiagnosisReportFromWindow(SESSION, 'Control', null, NO_VIEW, REPORT, SCHEDULE, { canvas: CANVAS, textSizeStep: 1 })).toBeNull()
  })
})

describe('T-346 / T-335 -- the window entries (WB-2, WB-3, WB-5, SV-7, SV-8, SV-14)', () => {
  const rows = { report: REPORT, schedule: SCHEDULE, language: 'ja' as const }
  const after = (window: DelayDiagnosisReportWindow, entry: string, column: string | null = null, view: TableView = NO_VIEW) =>
    delayDiagnosisReportAfterEntry(window, view, entry, column, rows)

  it('IC-129 minimizes and restores; IC-130 maximizes and IC-131 restores', () => {
    const minimized = after(OPENED_DELAY_DIAGNOSIS_REPORT, 'IC-129')?.window
    expect(minimized?.shown).toBe('minimized')
    expect(after(minimized as DelayDiagnosisReportWindow, 'IC-129')?.window?.shown).toBe('normal')
    const maximized = after(OPENED_DELAY_DIAGNOSIS_REPORT, 'IC-130')?.window
    expect(maximized?.shown).toBe('maximized')
    expect(after(maximized as DelayDiagnosisReportWindow, 'IC-131')?.window?.shown).toBe('normal')
  })

  it('IC-52 closes the window alone (RW-1)', () => {
    expect(after(OPENED_DELAY_DIAGNOSIS_REPORT, 'IC-52')).toEqual({ window: null, view: NO_VIEW })
  })

  // Spec: IMPS-627, IMPS-641
  it('IC-122 opens a column filter, IC-124 sorts it, and Esc closes the filter first', () => {
    const opened = after(OPENED_DELAY_DIAGNOSIS_REPORT, 'IC-122', 'DT-4') as { window: DelayDiagnosisReportWindow; view: TableView }
    expect(opened.window.panel.filters.open).toBe('DT-4')
    const sorted = after(opened.window, 'IC-124', null, opened.view) as { window: DelayDiagnosisReportWindow; view: TableView }
    expect(sorted.view.columnSort).toEqual({ column: 'taskName', direction: 'descending' })
    expect(viewOf(sorted.window, sorted.view)?.rows.map((one) => one.cells[REPORT_ORDER.indexOf('DT-4')])).toEqual(['Foxtrot|Pipe', 'Echo', 'Delta', 'Charlie', 'Bravo', 'Alpha'])
    expect(delayDiagnosisReportWithFilterClosed(sorted.window, sorted.view)?.panel.filters.open).toBeNull()
    expect(delayDiagnosisReportWithFilterClosed(OPENED_DELAY_DIAGNOSIS_REPORT, NO_VIEW)).toBeNull()
  })

  it('an entry the window does not hold is not answered', () => {
    expect(after(OPENED_DELAY_DIAGNOSIS_REPORT, 'IC-1')).toBeNull()
  })
})

describe('RW-6 / RW-7 -- the Markdown string and the file name', () => {
  const stamp = { documentName: 'Plan', madeAt: '2026/10/03 10:00' }
  const text = delayDiagnosisReportMarkdownOf(OPENED_DELAY_DIAGNOSIS_REPORT, NO_VIEW, REPORT, SCHEDULE, 'ja', stamp)
  const lines = text.split('\n')
  // Why: CR-731 RW-6 writes the fix proposals (and the log) as sections after the diagnosis table; these cases read the diagnosis table.
  const diagnosisTableOf = (all: readonly string[]): readonly string[] => {
    const fixes = all.findIndex((line) => line.startsWith('## '))
    return (fixes < 0 ? all : all.slice(0, fixes)).filter((line) => line.startsWith('| '))
  }

  it('opens with the heading, then the document name, the status date and the moment it was made', () => {
    expect(lines[0]).toMatch(/^# /)
    expect(lines.slice(2, 5)).toEqual(['- 文書名: Plan', '- 基準日 2026/01/02', '- 作った日時: 2026/10/03 10:00'])
  })

  it('writes the table rows in the window order, with a cell pipe escaped', () => {
    const table = diagnosisTableOf(lines)
    expect(table).toHaveLength(2 + 6)
    expect(table.some((line) => line.includes('Foxtrot\\|Pipe'))).toBe(true)
  })

  it('is the same string for the same window, so IC-108 and IC-140 never differ', () => {
    expect(delayDiagnosisReportMarkdownOf(OPENED_DELAY_DIAGNOSIS_REPORT, NO_VIEW, REPORT, SCHEDULE, 'ja', stamp)).toBe(text)
  })

  it('names the filter that stands, and the rows it keeps', () => {
    const filtered = delayDiagnosisReportMarkdownOf(withWord('Bravo'), NO_VIEW, REPORT, SCHEDULE, 'ja', stamp)
    expect(filtered).toContain('- フィルター: Bravo')
    expect(diagnosisTableOf(filtered.split('\n'))).toHaveLength(3)
  })

  it('delayDiagnosisReportMarkdown writes the summary line it is handed, and no legend (CR-648)', () => {
    const words = {
      heading: 'H',
      documentName: 'Doc',
      madeAt: 'Made',
      filter: 'Filter',
      none: 'none',
      columns: ['a', 'b'],
      statuses: Object.fromEntries(
        ['DG-1', 'suspicion', 'omission', 'DG-2', 'DG-3', 'DG-4', 'settled'].map((status) => [status, { symbol: '', word: status }]),
      ) as never,
    }
    const dates = { documentName: 'D', statusDateLine: 'S', madeAt: 'M', summaryLine: 'ONE LINE' }
    const written = delayDiagnosisReportMarkdown([], { word: '', columns: [] }, words, dates)
    expect(written).toContain('- Filter: none')
    expect(written.split('\n').filter((line) => line === 'ONE LINE')).toHaveLength(1)
    expect(written).not.toMatch(/^## /m)
  })

  it('RW-7: the name is the document name, delay-diagnostics and the status date, whatever the language (CR-648)', () => {
    expect(delayDiagnosisReportFileNameOf('Plan', REPORT.statusDate)).toBe('Plan_delay-diagnostics_2026-01-02.md')
  })
})

describe('IC-108 / IC-140 -- the shell hands the string out', () => {
  const held = { window: OPENED_DELAY_DIAGNOSIS_REPORT, view: NO_VIEW, report: REPORT, schedule: SCHEDULE, documentName: 'Plan', language: 'ja' as const }

  const outletsOf = (copied: ClipboardContent[], written: FileFlowWriteForm[], kept: (DelayDiagnosisReportWindow | null)[]) => ({
    clipboard: {
      writeClipboardContent: async (content: ClipboardContent) => {
        copied.push(content)
        return { ok: true as const }
      },
    } satisfies Clipboard,
    askFileWrite: (writeForm: FileFlowWriteForm) => void written.push(writeForm),
    raiseCopyRefused: () => undefined,
    holdWindow: (window: DelayDiagnosisReportWindow | null) => void kept.push(window),
    writeView: () => undefined,
  })

  // Spec: IMPS-633
  it('IC-108 copies the Markdown string as a document text', async () => {
    const copied: ClipboardContent[] = []
    expect(answerDelayDiagnosisReportEntry('IC-108', null, held, outletsOf(copied, [], []))).toBe(true)
    await Promise.resolve()
    expect(copied[0]?.kind).toBe('document')
    expect(copied[0]?.kind === 'document' ? copied[0].text : '').toMatch(/^# /)
  })

  // Spec: IMPS-634, T-290
  // Why: CR-915 moves the write onto documentFileWriteAsked; the .md, the never-opened file and QN-20 are tested
  // where the write runs (cr-915-qn-20-...test.ts).
  it('IC-140 hands the session the Markdown string under the RW-7 name, taken at the press', () => {
    const written: FileFlowWriteForm[] = []
    expect(answerDelayDiagnosisReportEntry('IC-140', null, held, outletsOf([], written, []))).toBe(true)
    expect(written).toHaveLength(1)
    expect(written[0]?.kind).toBe('delayReportExport')
    expect(written[0]?.kind === 'delayReportExport' ? written[0].suggestedFileName : '').toBe('Plan_delay-diagnostics_2026-01-02.md')
    expect(written[0]?.kind === 'delayReportExport' ? written[0].text : '').toMatch(/^# /)
  })

  it('IC-52 hands the shell no window, and nothing is answered while no report is held', () => {
    const kept: (DelayDiagnosisReportWindow | null)[] = []
    expect(answerDelayDiagnosisReportEntry('IC-52', null, held, outletsOf([], [], kept))).toBe(true)
    expect(kept).toEqual([null])
    expect(answerDelayDiagnosisReportEntry('IC-52', null, null, outletsOf([], [], kept))).toBe(false)
  })
})
