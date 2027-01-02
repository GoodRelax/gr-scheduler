// File: cr-722-tv-5-tv-8-dt-8-each-table-holds-its-own-visibility.contract.test: CR-722 spec-only contract: each table holds its own Visibility, first unchecked (TV-2, T-372), the eye IC-143 turns that table's Schedule Filter on and off (TV-5), turning off keeps the values (TV-8), and the report leads with DT-8.

import { describe, expect, it } from 'vitest'

import { tableAfterVisibilityChange, tableWithScheduleFilterToggled } from '../../src/adapter/screen-renderer/table-window'
import { tableViewOf, type TableView } from '../../src/use-case/advance-screen-session/advance-screen-session'
import type { TaskTableWindow } from '../../src/entity/document-model/document-settings/document-settings'
import { NONE_CHECKED, ALPHA, BRAVO, CHARLIE, type TableRowVisibility } from './cr-722-stage'
import { OPENED_REPORT, TASK_PANEL, reportViewOf, viewOf, type Pane } from './cr-721-stage'
import { documentText, openedFrom } from './cr-723-stage'
import { specTable, unbroken } from './spec-table'

const cellOf = (table: string, id: string, heading: string): string =>
  unbroken(specTable(table).rows.find((one) => one.id === id)?.by[heading] ?? '')

const TV_5_ON_OFF = '表で日程抽出していない間、表のタイトルバーの `IC-143` を押したとき、`GRS` は、表で日程抽出すること。'
const TV_5_INDEPENDENT = '表の `IC-143` を押したとき、`GRS` は、ほかの表の日程抽出を変えないこと。'
const TV_5_STAYS_ON = '表で日程抽出している間、行をすべて「表示」にしたときも、すべての行のチェックを外したときも、`GRS` は、日程抽出したままにすること（すべて外せば `Task Group Lanes` に何も描かない）。'
const TV_8_VALUES_STAY = '日程抽出を解除したとき、`GRS` は、表示の列の値を残すこと。'
const TV_2_WORDS_KEEP = '`GRS` は、語・列のフィルター・並べ替え・表の切り替えで、表示の列の値を変えないこと（一覧に出ていない行の値も残す）。'
const DT_8_VALUE = 'この表でのそのタスクの行の値（`FR-151` の 表 T-353 の `TV-2`）'
// Spec: RW-10
const RW_10_FIXED = '`GRS` は、横は `DT-8`・`DT-1`・`DT-11`・`DT-3`・`DT-9`・`DT-4`（表示・診断結果・進捗ステータス・予実期間比・タスク種別・タスク —— 表 T-347 の並びで左の 6 列）を左に固定し、残りの列を固定した列の下に送ること（`SV-6` の形）。'

describe('CR-722 the manuscript these cases are driven by', () => {
  it('T-353, T-347 and T-346 still say it, word for word', () => {
    expect(cellOf('T-353', 'TV-5', '定め')).toContain(TV_5_ON_OFF)
    expect(cellOf('T-353', 'TV-5', '定め')).toContain(TV_5_INDEPENDENT)
    expect(cellOf('T-353', 'TV-5', '定め')).toContain(TV_5_STAYS_ON)
    expect(cellOf('T-353', 'TV-8', '定め')).toContain(TV_8_VALUES_STAY)
    expect(cellOf('T-353', 'TV-2', '定め')).toContain(TV_2_WORDS_KEEP)
    expect(cellOf('T-347', 'DT-8', '値')).toBe(DT_8_VALUE)
    expect(cellOf('T-346', 'RW-10', '定め')).toContain(RW_10_FIXED)
  })
})

// Spec: FR-151
// Why: the view IS the table window, and an absent key reads false or no row.
const visibilityOf = (view: TableView): TableRowVisibility => view
const checkedOf = (view: TableView): readonly number[] => [...((visibilityOf(view) as TaskTableWindow).checkedTaskUids ?? [])].sort((a, b) => a - b)
const startingViewOf = (table: 'searchWindow' | 'delayDiagnosisReportWindow'): TableView => tableViewOf(openedFrom(documentText()).documentSettings ?? {}, table)
const withView = (pane: Pane, view: TableView): Pane => ({ ...pane, view })

describe('FR-151 T-353 TV-2, T-372 -- every table starts with every row unchecked (Hide) and its Schedule Filter off', () => {
  it('the search table of a document holds a Visibility with no row checked and is off', () => {
    expect(visibilityOf(startingViewOf('searchWindow'))).toEqual(NONE_CHECKED)
  })

  it('the report table of a document holds its own Visibility with no row checked and is off', () => {
    expect(visibilityOf(startingViewOf('delayDiagnosisReportWindow'))).toEqual(NONE_CHECKED)
  })

  it('every search row reads Hide (unchecked) before anything is pressed', () => {
    const rows = viewOf(withView(TASK_PANEL, startingViewOf('searchWindow'))).rows
    expect(rows.length, 'premise: the stage lists tasks').toBeGreaterThan(0)
    expect(rows.every((one) => one.isShown === false)).toBe(true)
  })

  it('every report row reads Hide (unchecked) before anything is pressed', () => {
    const rows = reportViewOf({ ...OPENED_REPORT, view: startingViewOf('delayDiagnosisReportWindow') }).rows
    expect(rows.length, 'premise: the report lists tasks').toBeGreaterThan(0)
    expect(rows.every((one) => one.isShown === false)).toBe(true)
  })
})

describe(`FR-151 T-353 TV-6 / TV-2 -- tableAfterVisibilityChange puts rows in and out of the checked list`, () => {
  it('checking two rows makes them Show and leaves the Schedule Filter as it was', () => {
    const out = tableAfterVisibilityChange('searchWindow', TASK_PANEL.view, [ALPHA, BRAVO], true)
    expect(checkedOf(out)).toEqual([ALPHA, BRAVO])
    expect(visibilityOf(out).isScheduleFilteredByChecks ?? false).toBe(false)
  })

  it('unchecking one makes only that row Hide again', () => {
    const out = tableAfterVisibilityChange('searchWindow', tableAfterVisibilityChange('searchWindow', TASK_PANEL.view, [ALPHA, BRAVO], true), [ALPHA], false)
    expect(checkedOf(out)).toEqual([BRAVO])
  })

  it(`${TV_2_WORDS_KEEP.slice(0, 30)} -- the word does not touch the values`, () => {
    const out = tableAfterVisibilityChange('searchWindow', TASK_PANEL.view, [CHARLIE], true)
    const worded: Pane = { panel: { ...TASK_PANEL.panel, word: 'alpha' }, view: out }
    expect(checkedOf(worded.view)).toEqual([CHARLIE])
    expect(viewOf(worded).rows.every((one) => one.isShown === false), 'the listed row Alpha is still Hide, and Charlie out of the list stays checked').toBe(true)
  })

  it('a checked row reads Show in the search view, the others Hide', () => {
    const out = tableAfterVisibilityChange('searchWindow', TASK_PANEL.view, [BRAVO], true)
    const shown = viewOf(withView(TASK_PANEL, out)).rows.map((one) => one.isShown)
    expect(shown).toEqual([false, true, false])
  })
})

describe(`FR-151 T-353 TV-5 -- ${TV_5_ON_OFF.slice(0, 40)}`, () => {
  const checkedView = (): TableView => tableAfterVisibilityChange('searchWindow', TASK_PANEL.view, [ALPHA], true)

  it('IC-143 turns the Schedule Filter on, and again off', () => {
    const on = tableWithScheduleFilterToggled(checkedView())
    expect(visibilityOf(on).isScheduleFilteredByChecks ?? false).toBe(true)
    expect(visibilityOf(tableWithScheduleFilterToggled(on)).isScheduleFilteredByChecks ?? false).toBe(false)
  })

  it(`${TV_5_STAYS_ON.slice(0, 30)} -- unchecking every row keeps it on, and so does checking them all`, () => {
    const on = tableWithScheduleFilterToggled(checkedView())
    const none = tableAfterVisibilityChange('searchWindow', on, [ALPHA], false)
    expect(checkedOf(none)).toEqual([])
    expect(visibilityOf(none).isScheduleFilteredByChecks ?? false).toBe(true)
    const every = tableAfterVisibilityChange('searchWindow', on, [ALPHA, BRAVO, CHARLIE], true)
    expect(checkedOf(every)).toEqual([ALPHA, BRAVO, CHARLIE])
    expect(visibilityOf(every).isScheduleFilteredByChecks ?? false).toBe(true)
  })

  it(`TV-8: ${TV_8_VALUES_STAY} -- turning off keeps the checked rows`, () => {
    const off = tableWithScheduleFilterToggled(tableWithScheduleFilterToggled(checkedView()))
    expect(checkedOf(off)).toEqual([ALPHA])
  })

  it('the report table turns on and off by the same function, apart from the search table', () => {
    const report = tableWithScheduleFilterToggled(tableAfterVisibilityChange('delayDiagnosisReportWindow', OPENED_REPORT.view, [BRAVO], true))
    expect(visibilityOf(report).isScheduleFilteredByChecks ?? false).toBe(true)
    expect(visibilityOf(TASK_PANEL.view).isScheduleFilteredByChecks ?? false, TV_5_INDEPENDENT).toBe(false)
  })
})

describe(`FR-134 T-347 DT-8, T-346 RW-10 -- the report table leads with the Visibility column`, () => {
  it('DT-8 is the first column of the report and the first six columns are fixed', () => {
    const columns = reportViewOf(OPENED_REPORT).columns
    expect(columns.map((one) => one.column).slice(0, 6)).toEqual(['DT-8', 'DT-1', 'DT-11', 'DT-3', 'DT-9', 'DT-4'])
    expect(columns.slice(0, 6).every((one) => one.isFixed)).toBe(true)
    expect(columns.slice(6).some((one) => one.isFixed)).toBe(false)
  })

  it('a report row checked reads Show, the others Hide', () => {
    const pane = { ...OPENED_REPORT, view: tableAfterVisibilityChange('delayDiagnosisReportWindow', OPENED_REPORT.view, [BRAVO], true) }
    const rows = reportViewOf(pane).rows
    const of = (uid: number): boolean | undefined => rows.find((one) => one.target.kind === 'task' && one.target.taskUid === uid)?.isShown
    expect(of(BRAVO)).toBe(true)
    expect(of(ALPHA)).toBe(false)
  })
})
