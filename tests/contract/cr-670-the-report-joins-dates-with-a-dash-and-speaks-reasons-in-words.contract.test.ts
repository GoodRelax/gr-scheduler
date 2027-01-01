// File: cr-670-the-report-joins-dates-with-a-dash-and-speaks-reasons-in-words.contract.test: CR-670 spec-only cases: DT-5 / DT-6 date joins, DT-7 words (aspects, walls over DX-6), DX-10 late days, RW-4 glyph slots.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/json-codec'
import {
  OPENED_DELAY_DIAGNOSIS_REPORT,
  delayDiagnosisReportFromWindow,
} from '../../src/adapter/screen-renderer/delay-diagnosis-report'
import type { Document } from '../../src/entity/document-model/document/document'
import * as scheduleEntry from '../../src/entity/document-model/schedule/schedule'
import type { DelayDiagnosisReport, ScheduleData } from '../../src/entity/document-model/schedule/schedule'
import { searchWindowBoxOf, searchWindowElement } from '../../src/framework/dom-screen-surface/search-window-drawing'
import {
  NO_ROW_CHECKED,
  type ScreenSession,
  type TableView,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import { descendants, stage, styleMap, type FakeElement } from '../fixtures/fake-browser'
import { taskGroupDocument, taskOf } from '../unit/cr-541-stage'
import { bare, specTable, unbroken } from './spec-table'
import { findingReasonsInRowOrder, findingReasonRowOf } from '../../src/entity/document-model/schedule/delay-diagnosis'

const rowOf = (table: string, id: string) => {
  const found = specTable(table).rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table} has no row ${id}`)
  return found
}

const cellOf = (table: string, id: string, heading: string): string => unbroken(rowOf(table, id).by[heading] ?? '')

const DT_5_JOIN = 'yyyy/mm/dd - yyyy/mm/dd —— 2 つの日を、半角空白 1 つ、`-`、半角空白 1 つでつなぐ'
const DT_5_MILESTONE = 'マイルストーンは 1 つの日'
const DT_6_OPEN = 'タスクが進行中または中断中の間、`GRS` は、実績終了日を空欄にすること（例 `2027/03/10 -`）。'
const DT_6_BLANK = 'タスクが未着手の間、`GRS` は、欄全体を空にすること。'
const DT_7_ASPECT = '`DX-3` の観点の語（辞書の、表 T-310 ・ 表 T-311 ・ 表 T-312 の行ごとに 1 つの語 —— `VS-6` は 表 T-311 の自分の告げる語で、`VO-5` は 表 T-312 の問いの語で告げる）'
const DT_7_WALL = '表 T-316 の診断阻害の語（辞書の、行ごとに 1 つの語）と原因の `Task` の名前 —— 診断阻害の止まった範囲（`DX-6`）のどのタスクにも出す'
const DT_7_LATE = '`DG-4` は遅れの日数（`DX-10`）'
const DX_6_UIDS = '止まった範囲の件数と、範囲の `Task` の `uid` の列（原因を含む）'
const DX_10_DAYS = '表 T-021 の `PM-4` が成立する `Task` 1 件ごとに: `uid` と、表 T-021b の行と日数（稼働日）'
const RW_4_BLANK = '診断結果ごとに印（`DT-1` の窓の印と同じ —— 表 T-774）'

describe('CR-670 -- the cells these cases are driven by', () => {
  it('DT-5, DT-6, DT-7, DX-6, DX-10 and RW-4 still read this way', () => {
    expect(cellOf('T-347', 'DT-5', '書き方')).toContain(DT_5_JOIN)
    expect(cellOf('T-347', 'DT-5', '書き方')).toContain(DT_5_MILESTONE)
    expect(cellOf('T-347', 'DT-6', '書き方')).toContain(DT_6_OPEN)
    expect(cellOf('T-347', 'DT-6', '書き方')).toContain(DT_6_BLANK)
    expect(cellOf('T-347', 'DT-7', '値')).toContain(DT_7_ASPECT)
    expect(cellOf('T-347', 'DT-7', '値')).toContain(DT_7_WALL)
    expect(cellOf('T-347', 'DT-7', '値')).toContain(DT_7_LATE)
    expect(cellOf('T-317', 'DX-6', '中身')).toContain(DX_6_UIDS)
    expect(cellOf('T-317', 'DX-10', '中身')).toContain(DX_10_DAYS)
    expect(unbroken(rowOf('T-346', 'RW-4').cells.join(' '))).toContain(RW_4_BLANK)
  })
})

type Word = { readonly ja: string; readonly en: string }
type Entry = Readonly<Record<string, unknown>> & { readonly text?: Word }
type Language = 'ja' | 'en'
const LANGUAGES: readonly Language[] = ['ja', 'en']

const DICTIONARY = JSON.parse(
  readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf-8'),
) as Record<string, readonly Entry[]>

const wordIn = (section: string, keyField: string, key: string): Word => {
  const found = DICTIONARY[section]?.find((entry) => entry[keyField] === key)
  if (found?.text === undefined) throw new Error(`the dictionary has no ${section}/${key}`)
  return found.text
}

// Spec: T-310, T-311
// Why: a row the CR struck out (VC-8, by JDG-4786) has no finding and no word to print.
const ASPECT_ROWS = [...specTable('T-310').rows, ...specTable('T-311').rows]
  .filter((one) => !one.cells.some((cell) => cell.includes('欠番')))
  .map((one) => one.id)
  .filter((id) => id !== 'VS-6')
// Spec: AV-25
// Why: AV-25 names each finding (JDG-3285); VC-13 splits into two names that speak the one VC-13 word.
const ASPECT_REASONS = findingReasonsInRowOrder().filter((reason) => (ASPECT_ROWS as readonly string[]).includes(findingReasonRowOf(reason)))
// Spec: T-316
const WALL_ROWS = specTable('T-316').rows.map((one) => one.id)

const ROW_ID = /\b(?:VC|VS|VO|DW|DG|DL|DX|DT)-\d+\b/

const NO_VIEW: TableView = NO_ROW_CHECKED

const sessionIn = (language: Language) => ({ screen: { screenLanguage: language } }) as unknown as ScreenSession

const viewOf = (report: DelayDiagnosisReport, schedule: ScheduleData, language: Language) => {
  const view = delayDiagnosisReportFromWindow(sessionIn(language), OPENED_DELAY_DIAGNOSIS_REPORT, NO_VIEW, report, schedule, {
    canvas: { x: 0, y: 40, width: 1000, height: 600 },
    textSizeStep: 0,
  })
  if (view === null) throw new Error('the report window is not drawn')
  return view
}

const columnAt = (id: string): number => specTable('T-347').rows.map((one) => one.id).indexOf(id)

const cellFor = (view: ReturnType<typeof viewOf>, uid: number, column: string): string => {
  const found = view.rows.find((one) => one.target.kind === 'task' && one.target.taskUid === uid)
  if (found === undefined) throw new Error(`the report has no row for Task ${uid}`)
  return found.cells[columnAt(column)] ?? ''
}

const EMPTY_REPORT: DelayDiagnosisReport = {
  isDiagnosed: true,
  statusDate: '2027-06-04T00:00:00',
  findings: [],
  bottlenecks: [],
  endTaskDelays: [],
  diagnosisBlockers: [],
  unreliableTaskCount: 0,
  diagnosisMarks: [],
  finishedDelayContributions: [],
  derivedParentTasks: [],
  delays: [],
}

const TASK_GROUP = '5c000000-0000-4000-8000-000000000670'

const plainTask = (uid: number, name: string, extra: Record<string, unknown> = {}) => ({
  uid,
  name,
  start: '2027-05-03T08:00:00',
  finish: '2027-05-07T17:00:00',
  milestone: false,
  ...extra,
  grs: { style: scheduleEntry.blankTaskStyle(extra['milestone'] === true), taskGroupId: TASK_GROUP },
})

const scheduleOf = (tasks: readonly Record<string, unknown>[]): ScheduleData => ({ tasks }) as unknown as ScheduleData

// Spec: DT-5, DT-6
const slash = (iso: string): string => iso.slice(0, 10).replace(/-/g, '/')

describe(`CR-670 DT-5 / DT-6 "${DT_5_JOIN}"`, () => {
  const tasks = [
    plainTask(1, 'Range'),
    plainTask(2, 'Stone', { milestone: true, start: '2027-05-10T08:00:00', finish: '2027-05-10T08:00:00' }),
    plainTask(3, 'Going', { actualStart: '2027-05-03T08:00:00' }),
    plainTask(4, 'Done', { actualStart: '2027-05-03T08:00:00', actualFinish: '2027-05-06T17:00:00' }),
  ]
  const report: DelayDiagnosisReport = {
    ...EMPTY_REPORT,
    diagnosisMarks: tasks.map((one) => ({ taskUid: one.uid, diagnosisMark: 'delay' as const })),
  }
  const pattern = DT_5_JOIN.split(' —— ')[0] ?? ''
  const range = (from: string, to: string): string => pattern.replace('yyyy/mm/dd', slash(from)).replace('yyyy/mm/dd', slash(to))
  const open = /（例 `\d{4}\/\d{2}\/\d{2}( -)`）/.exec(DT_6_OPEN)?.[1] ?? ''

  for (const language of LANGUAGES) {
    it(`${language}: a planned range is "from - to", a milestone one date`, () => {
      const view = viewOf(report, scheduleOf(tasks), language)
      expect(cellFor(view, 1, 'DT-5')).toBe(range('2027-05-03', '2027-05-07'))
      expect(cellFor(view, 2, 'DT-5')).toBe(slash('2027-05-10'))
    })

    it(`${language}: an in-progress actual is "yyyy/mm/dd -", a finished one "from - to", an unstarted one blank`, () => {
      const view = viewOf(report, scheduleOf(tasks), language)
      expect(open, 'premise: DT-6 spells the open join').toBe(' -')
      expect(cellFor(view, 3, 'DT-6')).toBe(`${slash('2027-05-03')}${open}`)
      expect(cellFor(view, 4, 'DT-6')).toBe(range('2027-05-03', '2027-05-06'))
      expect(cellFor(view, 1, 'DT-6')).toBe('')
    })
  }
})

describe(`CR-670 DT-7 "${DT_7_ASPECT}"`, () => {
  it('the dictionary holds one aspect word per T-310 / T-311 row but VS-6, and one wall word per T-316 row', () => {
    expect(ASPECT_ROWS.length, 'premise: the tables have rows').toBeGreaterThan(0)
    for (const row of ASPECT_ROWS) {
      const word = wordIn('delayReportAspects', 'specTableRowId', row)
      expect(word.ja.trim(), `${row} ja`).not.toBe('')
      expect(word.en.trim(), `${row} en`).not.toBe('')
    }
    expect(DICTIONARY['delayReportAspects']?.some((one) => one['specTableRowId'] === 'VS-6'), 'VS-6 speaks its own told words').toBe(false)
    for (const row of WALL_ROWS) expect(wordIn('delayReportWalls', 'specTableRowId', row).ja.trim(), row).not.toBe('')
  })

  const tasks = ASPECT_REASONS.map((reason, index) => plainTask(100 + index, `Task ${reason}`))
  const findings: DelayDiagnosisReport['findings'] = ASPECT_REASONS.map((reason, index) => ({
    findingReason: reason,
    findingType: findingReasonRowOf(reason).startsWith('VC') ? 'contradiction' : 'suspicion',
    fixStageIndex: 0,
    taskUid: 100 + index,
    taskName: `Task ${reason}`,
    values: {},
    suggestedActualFinish: null,
  }))
  const report: DelayDiagnosisReport = {
    ...EMPTY_REPORT,
    findings,
    diagnosisMarks: findings.filter((one) => one.findingType === 'contradiction').map((one) => ({ taskUid: one.taskUid, diagnosisMark: 'unreliable' as const })),
  }

  for (const language of LANGUAGES) {
    it(`${language}: every T-310 / T-311 finding but VS-6 prints its aspect word and never a row id`, () => {
      const view = viewOf(report, scheduleOf(tasks), language)
      expect(new Set(ASPECT_REASONS.map(findingReasonRowOf)), 'premise: every T-310 / T-311 row but VS-6 has a name').toEqual(new Set(ASPECT_ROWS))
      ASPECT_REASONS.forEach((reason, index) => {
        const row = findingReasonRowOf(reason)
        const cell = cellFor(view, 100 + index, 'DT-7')
        expect(cell, `${row}`).toContain(wordIn('delayReportAspects', 'specTableRowId', row)[language])
        expect(cell, `${row} prints no row id`).not.toMatch(ROW_ID)
      })
    })
  }
})

const day = (month: number, date: number, hour: number): string =>
  `2027-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}T${String(hour).padStart(2, '0')}:00:00`
const S = (month: number, date: number): string => day(month, date, 8)
const F = (month: number, date: number): string => day(month, date, 17)

// Spec: AT-46
const FS = 1

const after = (uid: number): Record<string, unknown> => ({
  predecessorUid: uid,
  type: FS,
  linkLag: 0,
  lagFormat: 7,
})

function flatDocument(statusDate: string, tasks: readonly Record<string, unknown>[]): Document {
  const raw = taskGroupDocument([{ id: TASK_GROUP, parentId: null }])
  raw.scheduleData.project.statusDate = statusDate
  raw.scheduleData.highestIssuedUid = 1000
  raw.scheduleData.tasks = tasks.map((task) => ({ ...task, grs: { ...(task['grs'] as object), taskGroupId: TASK_GROUP } }))
  const decoded = documentFromJson(JSON.stringify(raw))
  if (!decoded.ok) throw new Error(`the schedule does not decode: ${JSON.stringify(decoded.faults)}`)
  return decoded.document
}

const diagnose = (document: Document): DelayDiagnosisReport =>
  scheduleEntry.diagnoseDelay(document, scheduleEntry.workingCalendarOf(document.scheduleData))

const STATUS = F(5, 21)
const CAUSE = 401
const NEXT = 402
const LAST = 403
const CAUSE_NAME = 'Cause milestone with two dates'

// Why: CAUSE carries a T-310 contradiction (VC-4, a milestone whose start differs from its finish); NEXT and LAST hang below it by FS.
const WALLED = flatDocument(STATUS, [
  taskOf(CAUSE, { name: CAUSE_NAME, start: S(5, 3), finish: F(5, 7), milestone: true }),
  taskOf(NEXT, { name: 'Next', start: S(5, 10), finish: F(5, 14), predecessorLinks: [after(CAUSE)] }),
  taskOf(LAST, { name: 'Last', start: S(5, 17), finish: F(5, 20), predecessorLinks: [after(NEXT)] }),
])

describe(`CR-670 DX-6 / DT-7 "${DT_7_WALL}"`, () => {
  const report = diagnose(WALLED)

  it('DX-6: the wall carries the uids it stopped, the cause among them', () => {
    const wall = report.diagnosisBlockers.find((one) => one.causeTaskUid === CAUSE)
    expect(wall?.causeType, 'premise: a contradiction makes a DW-1 wall').toBe('contradiction')
    expect([...(wall?.stoppedTaskUids ?? [])].sort((a, b) => a - b)).toEqual([CAUSE, NEXT, LAST])
    expect(wall?.stoppedTaskCount).toBe(3)
  })

  for (const language of LANGUAGES) {
    it(`${language}: every row the wall stopped prints the wall word and the cause's name`, () => {
      const view = viewOf(report, WALLED.scheduleData, language)
      const wallWord = wordIn('delayReportWalls', 'specTableRowId', 'DW-1')[language]
      for (const uid of [CAUSE, NEXT, LAST]) {
        const cell = cellFor(view, uid, 'DT-7')
        expect(cell, `Task ${uid}`).toContain(wallWord)
        expect(cell, `Task ${uid}`).toContain(CAUSE_NAME)
        expect(cell, `Task ${uid} prints no row id`).not.toMatch(ROW_ID)
      }
    })
  }
})

const EARLY = 501
const LATER = 502
const DAYS_BETWEEN = 5

// Why: two unstarted Tasks past their start (DL-2), one working week apart, nothing linking them.
const LATE = flatDocument(STATUS, [
  taskOf(EARLY, { name: 'Early', start: S(5, 3), finish: F(5, 28) }),
  taskOf(LATER, { name: 'Later', start: S(5, 10), finish: F(5, 28) }),
])

describe(`CR-670 DX-10 "${DX_10_DAYS}"`, () => {
  const report = diagnose(LATE)

  it('each PM-4 Task has one delays entry with its T-021b row and a count of working days', () => {
    const early = report.delays.find((one) => one.taskUid === EARLY)
    const later = report.delays.find((one) => one.taskUid === LATER)
    expect(early?.progressStatus).toBe('notStarted')
    expect(later?.progressStatus).toBe('notStarted')
    expect(Number.isInteger(early?.delayWorkingDays)).toBe(true)
    expect(later?.delayWorkingDays ?? 0).toBeGreaterThan(0)
    expect((early?.delayWorkingDays ?? 0) - (later?.delayWorkingDays ?? 0), 'one working week apart').toBe(DAYS_BETWEEN)
  })

  for (const language of LANGUAGES) {
    it(`${language}: a DG-4 row tells its days through the dictionary's late pattern`, () => {
      const handed: DelayDiagnosisReport = {
        ...EMPTY_REPORT,
        diagnosisMarks: [{ taskUid: EARLY, diagnosisMark: 'delay' }],
        delays: [{ taskUid: EARLY, progressStatus: 'notStarted', delayWorkingDays: 7 }],
      }
      const view = viewOf(handed, LATE.scheduleData, language)
      const pattern = (DICTIONARY['delayReportReasons']?.find((one) => one['part'] === 'late')?.text as Word)[language]
      expect(cellFor(view, EARLY, 'DT-7')).toBe(pattern.replace('{days}', '7'))
    })
  }
})

describe(`CR-670 RW-4 "${RW_4_BLANK}"`, () => {
  const tasks = [plainTask(1, 'One')]
  const report: DelayDiagnosisReport = { ...EMPTY_REPORT, diagnosisMarks: [{ taskUid: 1, diagnosisMark: 'delay' }] }

  it('the status items carry a picture slot (blank for suspicion, omission and the settled); the base date and not-analyzed items carry none', () => {
    const summary = viewOf(report, scheduleOf(tasks), 'ja').summary
    const first = summary[0]
    const last = summary[summary.length - 1]
    expect(first?.status ?? null).toBeNull()
    expect(last?.status ?? null).toBeNull()
    expect(first !== undefined && 'glyph' in first && first.glyph !== undefined, 'base date: no picture slot').toBe(false)
    expect(last !== undefined && 'glyph' in last && last.glyph !== undefined, 'not analyzed: no picture slot').toBe(false)
    const statuses = summary.slice(1, -1)
    // Why: RW-4 counts suspicion and omission apart (CR-919), so DT-1 has seven statuses.
    expect(statuses.length).toBe(7)
    for (const one of statuses) {
      if (one.status === 'suspicion' || one.status === 'omission' || one.status === 'settled') expect(one.glyph, `${one.status}`).toBeNull()
      else expect(one.glyph ?? null, `${String(one.status)}`).not.toBeNull()
    }
  })

  it('drawn: every status item leads with a 1em box (empty for suspicion, omission and the settled); the two other items are text only', () => {
    const view = viewOf(report, scheduleOf(tasks), 'ja')
    const built = stage()
    const box = searchWindowBoxOf(view as never, { width: 0.5, height: 0.5 })
    const panel = searchWindowElement(built.host, view as never, { box, fontPx: 16 }, new Map<string, HTMLElement>()) as unknown as FakeElement
    const all = descendants(panel)
    for (const item of view.summary) {
      const drawn = all.find((one) => one.tagName === 'SPAN' && one.textContent === item.text && one.children.length <= 1)
      expect(drawn, `the summary item "${item.text}" is drawn`).toBeDefined()
      const lead = drawn?.children[0]
      if (item.status === null) {
        expect(lead, `"${item.text}" has no picture slot`).toBeUndefined()
        continue
      }
      expect(lead, `"${item.text}" leads with a picture slot`).toBeDefined()
      expect(styleMap(lead as FakeElement).get('width')).toBe('1em')
      if (item.status === 'suspicion' || item.status === 'omission' || item.status === 'settled') {
        expect(lead?.children.length ?? 0, `${item.status}: the slot is empty`).toBe(0)
        expect(bare(lead?.textContent ?? ''), `${item.status}: the slot is empty`).toBe('')
      }
    }
  })
})
