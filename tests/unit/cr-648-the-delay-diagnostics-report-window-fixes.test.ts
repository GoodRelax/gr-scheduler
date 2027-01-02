// File: cr-648-the-delay-diagnostics-report-window-fixes.test: CR-648: the Delay Diagnosis Report window fixes -- DT-1 order, the dictionary words, no legend, RW-10, T-333 steps, T-352 names.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import {
  OPENED_DELAY_DIAGNOSIS_REPORT,
  delayDiagnosisReportFileNameOf,
  delayDiagnosisReportMarkdownOf,
  exportFileNameOf,
} from '../../src/adapter/screen-renderer/screen-renderer'
import { delayDiagnosisReportFromWindow } from '../../src/adapter/screen-renderer/delay-diagnosis-report'
import {
  DELAY_REPORT_STATUSES,
  delayDiagnosisReportRows,
  type DelayDiagnosisReport,
  type ScheduleData as Schedule,
} from '../../src/entity/document-model/schedule/schedule'
import {
  NO_ROW_CHECKED,
  emptySearchWindowSession,
  type ScreenSession,
  type TableView,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import { NOT_STORED_SEARCH_WINDOW_FONT_SIZES } from '../../src/framework/dom-screen-surface/dom-screen-surface'
import { bare, specTable } from '../contract/spec-table'

type Word = { readonly ja: string; readonly en: string }
type Entry = Readonly<Record<string, unknown>> & { readonly text?: Word; readonly label?: Word }

const MANUSCRIPT = JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf-8')) as Record<
  string,
  readonly Entry[]
>

const wordIn = (section: string, keyField: string, key: string): Word => {
  const found = MANUSCRIPT[section]?.find((entry) => entry[keyField] === key)
  if (found?.text === undefined) throw new Error(`the dictionary has no ${section}/${key}`)
  return found.text
}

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
    task(2, 'Bravo', '2026-01-05'),
    task(3, 'Milestone', '2026-02-02', { milestone: true }),
    task(4, 'Delta', '2026-01-01'),
  ],
  // Why: CR-710 shows the T-314 quantities through 1d = Project.minutesPerDay (empty, so S-128 = 480 minutes, TX-8).
  project: {},
} as unknown as Schedule

// Why: CR-710 holds the quantities in working minutes (T-314); 480 is one working day of the fixture (S-128).
const QUANTITIES = { dependencyDelayMinutes: 480, internalDelayMinutes: 960, delayContributionMinutes: 2400, reachedEndTaskCount: 3 }

const REPORT: DelayDiagnosisReport = {
  isDiagnosed: true,
  statusDate: '2027-06-04T17:00:00',
  findings: [
    { findingReason: 'dependencyBetweenParentAndChild', findingType: 'suspicion', fixStageIndex: 0, taskUid: 2, taskName: 'Bravo', values: { percentComplete: 0 }, suggestedActualFinish: null },
    { findingReason: 'milestoneAchievedWithoutActualFinish', findingType: 'omission', fixStageIndex: 0, taskUid: 3, taskName: 'Milestone', values: {}, suggestedActualFinish: '2027-05-07T17:00:00' },
  ],
  bottlenecks: [{ taskUid: 2, taskName: 'Bravo', ...QUANTITIES, bottleneckAncestorTaskUids: [2] }, { taskUid: 1, taskName: 'Alpha', ...QUANTITIES, bottleneckAncestorTaskUids: [1] }],
  endTaskDelays: [],
  diagnosisBlockers: [],
  unreliableTaskCount: 0,
  diagnosisMarks: [
    { taskUid: 1, diagnosisMark: 'bottleneck' },
    { taskUid: 2, diagnosisMark: 'bottleneck' },
    { taskUid: 3, diagnosisMark: 'unreliable' },
    { taskUid: 4, diagnosisMark: 'delay' },
  ],
  finishedDelayContributions: [],
  derivedParentTasks: [],
  delays: [],
}

// Why: the table's view is handed in beside the window; none is set here.
const NO_VIEW: TableView = NO_ROW_CHECKED

const sessionIn = (language: 'ja' | 'en') => ({ screen: { screenLanguage: language } }) as unknown as ScreenSession

const viewIn = (language: 'ja' | 'en') =>
  delayDiagnosisReportFromWindow(sessionIn(language), 'Control', OPENED_DELAY_DIAGNOSIS_REPORT, NO_VIEW, REPORT, SCHEDULE, {
    canvas: { x: 0, y: 40, width: 1000, height: 600 },
    textSizeStep: 0,
  })

const STAMP = { documentName: 'Plan', madeAt: '2027/06/04 10:00' }

describe('CR-648 DT-1 -- the status order and the precedence', () => {
  it('DT-1: DG-1, suspicion (DK-1), omission (DK-2), DG-2, DG-3, DG-4, then the settled', () => {
    expect(DELAY_REPORT_STATUSES).toEqual(['DG-1', 'suspicion', 'omission', 'DG-2', 'DG-3', 'DG-4', 'settled'])
  })

  it('DT-1: a bottleneck with a T-311 finding is shown as suspicion (DK-1), and the summary does not count it a bottleneck', () => {
    const rows = delayDiagnosisReportRows(REPORT, SCHEDULE)
    expect(rows.find((one) => one.taskUid === 2)?.status).toBe('suspicion')
    const bottleneck = wordIn('delayReportStatuses', 'specTableRowId', 'DG-2').ja
    const counted = viewIn('ja')?.summary.find((one) => one.status === 'DG-2')?.text ?? ''
    expect(counted).toContain(bottleneck)
    expect(counted).toContain(' 1 ')
  })

  // Spec: DK-1, DK-2
  it('DT-1: a task with only a T-312 finding and no DG-1 is shown as omission (DK-2), in its own word', () => {
    const omitted: DelayDiagnosisReport = { ...REPORT, diagnosisMarks: REPORT.diagnosisMarks.filter((one) => one.taskUid !== 3) }
    expect(delayDiagnosisReportRows(omitted, SCHEDULE).find((one) => one.taskUid === 3)?.status).toBe('omission')
    expect(wordIn('delayReportStatuses', 'specTableRowId', 'DK-2')).toEqual({ ja: '記載漏れ', en: 'Omission' })
    expect(wordIn('delayReportStatuses', 'specTableRowId', 'DK-1')).toEqual({ ja: '疑義', en: 'Suspicion' })
  })

  // Spec: DK-2
  it('DT-1: a task with both a T-311 and a T-312 finding is shown as suspicion (DK-1); a DG-1 task stays DG-1', () => {
    const both: DelayDiagnosisReport = {
      ...REPORT,
      findings: [...REPORT.findings, { ...REPORT.findings[1]!, taskUid: 2, taskName: 'Bravo' }],
    }
    const rows = delayDiagnosisReportRows(both, SCHEDULE)
    expect(rows.find((one) => one.taskUid === 2)?.status).toBe('suspicion')
    expect(rows.find((one) => one.taskUid === 3)?.status).toBe('DG-1')
  })
})

// Why: the reason cell is found by the row order of T-347, not by a fixed index, so a column added before it moves it.
const DT_7_AT = specTable('T-347').rows.map((one) => one.id).indexOf('DT-7')

describe('CR-648 FR-038 -- the report prints the dictionary words, in ja and en', () => {
  it('T-347: the column headings are the dictionary words of DT-1 .. DT-7, in the table order', () => {
    const rows = specTable('T-347').rows.map((one) => one.id)
    for (const language of ['ja', 'en'] as const) {
      expect(viewIn(language)?.columns.map((one) => one.heading)).toEqual(rows.map((row) => wordIn('delayReportColumns', 'specTableRowId', row)[language]))
    }
  })

  it('DT-1 / T-315: the DG-1 status word is the one table T-315 names', () => {
    const named = (specTable('T-315').rows.find((one) => one.id === 'DG-1')?.by['状態'] ?? '').split(' / ')[0]?.trim()
    expect(wordIn('delayReportStatuses', 'specTableRowId', 'DG-1').ja).toBe(named)
  })

  it('DT-7 / T-312 / VO-5: the milestone finding prints the question and the candidate achieved date', () => {
    const milestone = viewIn('ja')?.rows.find((one) => one.target.kind === 'task' && one.target.taskUid === 3)
    expect(milestone?.cells[DT_7_AT]).toBe(`${wordIn('delayReportReasons', 'part', 'milestoneAchieved').ja}（達成日の候補: 2027/05/07）`)
  })

  it('DT-7 / T-311 / VS-6: the dictionary holds the told words of table T-311, its slots named in ASCII', () => {
    const told = specTable('T-311').rows.find((one) => one.id === 'VS-6')?.by['告げる語'] ?? ''
    const slotted = told
      .replace(/^「|」$/g, '')
      .replace('{親の点}', '{parent}')
      .replace('{最も左}', '{leftmost}')
      .replace('{最も右}', '{rightmost}')
      .replace('{日数}', '{days}')
      .replace('{許す量}', '{tolerance}')
    expect(wordIn('delayReportReasons', 'part', 'parentProgressOutside').ja).toBe(slotted)
  })

  it('DT-7 / T-311 / VS-6: the parent-progress doubt prints its told words, filled with the points, the days and the tolerance', () => {
    const values = {
      parentPointDay: '2027-05-03T08:00:00',
      leftmostPointDay: '2027-05-10T08:00:00',
      leftmostTaskUid: 1,
      rightmostPointDay: '2027-05-12T08:00:00',
      rightmostTaskUid: 2,
      // Why: CR-710 holds the VS-6 distance in working minutes; 5 working days of 480 minutes read back as 5 (TX-8).
      outsideMinutes: 2400,
      parentChildTaskProgressGapTolerance: { workingDays: 1, minutes: 123 },
    }
    const report: DelayDiagnosisReport = {
      ...REPORT,
      findings: [{ findingReason: 'parentProgressPointOutsideLeafDescendants', findingType: 'suspicion', fixStageIndex: 3, taskUid: 4, taskName: 'Delta', values, suggestedActualFinish: null }],
    }
    const slots = { parent: '2027/05/03', leftmost: '2027/05/10', rightmost: '2027/05/12', days: '5', tolerance: '1d 2h 3m' }
    for (const language of ['ja', 'en'] as const) {
      const view = delayDiagnosisReportFromWindow(sessionIn(language), 'Control', OPENED_DELAY_DIAGNOSIS_REPORT, NO_VIEW, report, SCHEDULE, {
        canvas: { x: 0, y: 40, width: 1000, height: 600 },
        textSizeStep: 0,
      })
      const delta = view?.rows.find((one) => one.target.kind === 'task' && one.target.taskUid === 4)
      const expected = Object.entries(slots).reduce(
        (text, [slot, value]) => text.replace(`{${slot}}`, value),
        wordIn('delayReportReasons', 'part', 'parentProgressOutside')[language],
      )
      expect(expected).not.toContain('{')
      expect(delta?.cells[DT_7_AT]).toBe(expected)
    }
  })

  it('DT-7: a bottleneck reason fills the pattern with DQ-4, DQ-2, DQ-3 and the end tasks reached', () => {
    const alpha = viewIn('en')?.rows.find((one) => one.target.kind === 'task' && one.target.taskUid === 1)
    expect(alpha?.cells[DT_7_AT]).toBe('Delaying the whole schedule by 5 working days (inherited 1, own 2; reaches 3 end tasks)')
  })

  it('IC-108: the ja label is Copy', () => {
    const copy = MANUSCRIPT['icons']?.find((entry) => entry['specTableRowId'] === 'IC-108')
    expect(copy?.label).toEqual({ ja: 'Copy', en: 'Copy' })
  })
})

describe('CR-648 RW-4 / RW-6 / RW-10 -- the summary line, no legend, the flame, the fixed columns', () => {
  const lines = delayDiagnosisReportMarkdownOf(OPENED_DELAY_DIAGNOSIS_REPORT, NO_VIEW, REPORT, SCHEDULE, 'ja', STAMP).split('\n')

  it('RW-6: the Markdown holds one summary line and no legend section', () => {
    const summary = lines.filter((line) => line.startsWith(wordIn('delayReportSummary', 'part', 'statusDate').ja.replace(' {date}', '')))
    expect(summary).toHaveLength(1)
    // Why: CR-731 RW-6 -- the only second-level sections are the fix tables, under the words of IC-155 and IC-156.
    const fixHeadings = ['IC-155', 'IC-156'].map((icon) => `## ${MANUSCRIPT['icons']?.find((entry) => entry['specTableRowId'] === icon)?.label?.ja ?? icon}`)
    expect(lines.filter((line) => line.startsWith('## ') && !fixHeadings.includes(line))).toEqual([])
  })

  it('RW-6: DG-2 is written with the flame U+1F525 before its word', () => {
    expect(lines.some((line) => line.includes(`\u{1F525} ${wordIn('delayReportStatuses', 'specTableRowId', 'DG-2').ja}`))).toBe(true)
  })

  it('RW-4: the view holds no legend', () => {
    expect(viewIn('ja')).not.toHaveProperty('legend')
  })

  it('RW-10: DT-8, DT-1, DT-11, DT-3, DT-9 and DT-4 are fixed and DT-2, DT-5, DT-6, DT-10 and DT-7 scroll under them (CR-722, CR-760, CR-856)', () => {
    const columns = viewIn('ja')?.columns ?? []
    expect(columns.filter((one) => one.isFixed).map((one) => one.column)).toEqual(['DT-8', 'DT-1', 'DT-11', 'DT-3', 'DT-9', 'DT-4'])
    expect(columns.filter((one) => !one.isFixed).map((one) => one.column)).toEqual(['DT-2', 'DT-5', 'DT-6', 'DT-10', 'DT-7'])
  })
})

describe('CR-648 T-333 / S-429 -- three text steps, the first is the default', () => {
  it('T-333: the steps are the table rows in order', () => {
    const steps = specTable('T-333').rows.map((one) => Number(bare(one.by['値'] ?? '').replace(/\D+$/, '')))
    expect(Object.values(NOT_STORED_SEARCH_WINDOW_FONT_SIZES)).toEqual(steps)
    expect(steps).toHaveLength(3)
  })

  it('S-429: a panel opens at the first step (S-430)', () => {
    expect(emptySearchWindowSession.textSizeStep).toBe(Object.keys(NOT_STORED_SEARCH_WINDOW_FONT_SIZES).indexOf('S-430'))
  })
})

describe('CR-648 T-352 / FR-096 / RW-7 -- one rule shapes every suggested name', () => {
  it('FN-1 .. FN-4: spaces and OS-forbidden characters become _, non-ASCII drops, runs fold, ends trim', () => {
    expect(exportFileNameOf('Sample Project - Press N to start a new one', '.json')).toBe('Sample_Project_-_Press_N_to_start_a_new_one.json')
    expect(exportFileNameOf('a/b\\c:d*e?f"g<h>i|j', '.svg')).toBe('a_b_c_d_e_f_g_h_i_j.svg')
    expect(exportFileNameOf('新製品 v2', '.png')).toBe('v2.png')
    expect(exportFileNameOf('  .plan__x.  ', '.html')).toBe('plan_x.html')
  })

  it('FN-5: a name with nothing left is schedule for FR-096', () => {
    expect(exportFileNameOf('新製品の日程', '.json')).toBe('schedule.json')
    expect(exportFileNameOf('', '.xml')).toBe('schedule.xml')
  })

  // Spec: IMPS-1051
  it('RW-7 / FN-5: the report name is the shaped title, delay-diagnostics and the status date; an empty title is left out', () => {
    expect(delayDiagnosisReportFileNameOf('Sample Project - Press N to start a new one', REPORT.statusDate)).toBe(
      'Sample_Project_-_Press_N_to_start_a_new_one_delay-diagnostics_2027-06-04.md',
    )
    expect(delayDiagnosisReportFileNameOf('新製品の日程', REPORT.statusDate)).toBe('delay-diagnostics_2027-06-04.md')
  })
})

const actualStart = '2026-01-02T08:00:00'
const suspended = { actualStart, isSuspended: true }
const progressSchedule = {
  ...SCHEDULE,
  tasks: [
    task(1, 'Alpha', '2026-01-01', { actualStart }),
    task(2, 'Bravo', '2026-01-01', suspended),
    task(3, 'Milestone', '2026-01-01'),
    task(4, 'Delta', '2026-01-01', { ...suspended, plannedResume: '2027-05-03T08:00:00' }),
    task(5, 'Echo', '2026-01-01', { actualStart, actualFinish: '2026-01-03T17:00:00' }),
    task(6, 'Foxtrot', '2026-01-01', { actualStart }),
    task(7, 'Golf', '2026-01-01'),
  ],
} as unknown as Schedule

const allStatusesReport: DelayDiagnosisReport = {
  ...REPORT,
  diagnosisMarks: [
    { taskUid: 1, diagnosisMark: 'bottleneck' },
    { taskUid: 4, diagnosisMark: 'delay' },
    { taskUid: 6, diagnosisMark: 'bottleneckPath' },
    { taskUid: 7, diagnosisMark: 'unreliable' },
  ],
  finishedDelayContributions: [{ taskUid: 5, taskName: 'Echo', ...QUANTITIES }],
}

const progressView = (language: 'ja' | 'en', view = NO_VIEW, word = '') =>
  delayDiagnosisReportFromWindow(sessionIn(language), 'Control', {
    ...OPENED_DELAY_DIAGNOSIS_REPORT, panel: { ...emptySearchWindowSession, word },
  }, view, allStatusesReport, progressSchedule, { canvas: { x: 0, y: 0, width: 960, height: 600 }, textSizeStep: 0 })!

const progressMarks = [
  ['PM-1a', 'PS-1', '\u{1F518}'],
  ['PM-1', 'PS-5', '\u27A1\uFE0F'],
  ['PM-2', 'PS-2', '\u2705'],
  ['PM-3', 'PS-4', '\u23F8\uFE0F'],
  ['PM-3', 'PS-3', '\u{1F4A4}'],
] as const

const diagnosisMarks = [
  ['DG-1', 'DG-1', '\u{1F7E3}'],
  ['suspicion', 'DK-1', '\u{1F50D}'],
  ['omission', 'DK-2', '\u{1F4DD}'],
  ['DG-2', 'DG-2', '\u{1F525}'],
  ['DG-3', 'DG-3', '\u203C\uFE0F'],
  ['PM-4', 'DG-4', '\u2757'],
  ['settled', 'DX-9', '\u{1F622}'],
] as const

// Spec: DT-1, DT-11, RW-3, RW-6, IMPS-642, T-774, RM-1, RM-2, RM-3, RM-4, RM-5, RM-6, RM-7, RM-8, RM-9, RM-10, RM-11, RM-12
describe.each(['en', 'ja'] as const)('CR-980 report in %s', (language) => {
  const progressWords = progressMarks.map(([, id]) => wordIn('progressStatuses', 'specTableRowId', id)[language])
  it('SCN-770 and SCN-774 keep ordinary progress marks alongside diagnosis marks', () => {
    const view = progressView(language)
    expect(view.columns.slice(0, 4).map((one) => one.column)).toEqual(['DT-8', 'DT-1', 'DT-11', 'DT-3'])
    expect(view.columns[2]?.widthSamples?.slice().sort()).toEqual([...progressWords].sort())
    expect(view.rows.map((row) => row.glyph)).toEqual(diagnosisMarks.map(([glyph]) => glyph))
    expect(view.rows.map((row) => row.progressGlyph)).toEqual(['PM-1a', 'PM-3', 'PM-1a', 'PM-1', 'PM-1', 'PM-3', 'PM-2'])
    expect(view.summary.filter((one) => one.status !== null).map((one) => one.glyph)).toEqual(diagnosisMarks.map(([glyph]) => glyph))
    expect(progressView(language, NO_VIEW, progressWords[4]).rows.map((row) => row.cells[5])).toEqual(['Bravo'])
  })

  it.each(['ascending', 'descending'] as const)('SCN-771 sorts by ordinary progress %s', (direction) => {
    const view = progressView(language, { ...NO_VIEW, columnSort: { column: 'progressStatus', direction } })
    const unique = [...new Set(view.rows.map((row) => row.cells[2]))]
    expect(unique).toEqual(direction === 'ascending' ? progressWords : [...progressWords].reverse())
  })

  it('SCN-773 and SCN-798 use the twelve exact emoji and words in the shared Markdown', () => {
    const markdown = delayDiagnosisReportMarkdownOf(OPENED_DELAY_DIAGNOSIS_REPORT, NO_VIEW, allStatusesReport, progressSchedule, language, STAMP)
    for (const [, id, emoji] of diagnosisMarks) {
      const text = emoji + ' ' + wordIn('delayReportStatuses', 'specTableRowId', id)[language]
      expect(markdown.split(text)).toHaveLength(3)
      expect(markdown).toContain('| ' + text + ' |')
    }
    for (const [, id, emoji] of progressMarks) {
      expect(markdown).toContain('| ' + emoji + ' ' + wordIn('progressStatuses', 'specTableRowId', id)[language] + ' |')
    }
  })

  it('IMPS-636 keeps diagnostic values in progress filters from hiding any row', () => {
    const view = progressView(language, {
      ...NO_VIEW, columnFilters: [{ type: 'values', column: 'progressStatus', hiddenValues: ['bottleneck', 'delay', 'finished'], isBlankHidden: false }],
    })
    expect(view.rows.map((row) => row.glyph)).toEqual(diagnosisMarks.slice(0, -1).map(([glyph]) => glyph))
  })
})
