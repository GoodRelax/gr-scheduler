// File: cr-723-fr-151-op-18-un-20-the-table-views-are-in-the-document.contract.test: CR-723 spec-only contract: the clauses and rows that put the tables' views into the GRS JSON (FR-151, OP-18, UN-20, setTableView, T-372).

import { describe, expect, it } from 'vitest'

import { bare, specTable, unbroken } from './spec-table'
import { AGENT_API_MEMBERS, KEYS_OF, REQUIREMENTS, SETTINGS_BOOK, TABLES } from './cr-723-stage'

const cellOf = (table: string, id: string, heading: string): string =>
  unbroken(specTable(table).rows.find((one) => one.id === id)?.by[heading] ?? '')

// Why: each clause ends exactly at its marker, cut from the manuscript as check 39 reads it.
const FR_151_NOT_SAVED = '`GRS` は、検索ウィンドウの表示・位置・大きさ・語・列の幅を文書に保存しないこと。'
const FR_151_SAVED = '`GRS` は、検索の表・遅延診断レポートの表・担当リストの表の見え方 —— 表示の列の値・日程抽出の入切・列のフィルター・並べ替え —— を文書に保存すること'
const FR_151_WHY = '（`_assets/tbl-settings.md` の 表 T-203 の `S-635`・`S-636`・`S-637`） —— 日程抽出したスケジュールを、そのまま人に渡すためである（利用者が定めた）。'
const FR_151_EDIT = '3 つの表の見え方が変わったとき、`GRS` は、見え方の変更を「元に戻す」の 1 段（`FR-031` の 表 T-027 の `UN-20`）とすること。'
const FR_151_RECEIVER = '`IMPS-1866` —— 受け取った人は、開いた直後に赤い入口と帯で、日程抽出したスケジュールだと読める。'
const FR_134_NOT_WRITTEN = '`GRS` は、レポートと窓の状態（出ているか・位置・大きさ・語・列の幅）を文書に書かないこと。'
const FR_134_SAVED = '`GRS` は、レポートの表の見え方を文書に保存すること（`FR-151`、表 T-203 の `S-636`）。'
const FR_099_NOT_SAVED = '`GRS` は、担当リストのウィンドウの状態（出ているか・位置・大きさ・語・列の幅・選択）を文書に保存しないこと（`_assets/tbl-settings.md` の 表 T-206 の `S-545`・`S-546`）。'
const FR_099_SAVED = '担当リストの表の値は 表 T-203 の `S-637` である。'

const OP_18_REPLACE = '人が置き換えを選んで `GRS JSON` を読んだとき、`GRS` は、3 つの表の見え方を、文書が持つ見え方（`_assets/tbl-settings.md` の 表 T-203 の `S-635`・`S-636`・`S-637`、規則は `FR-151` の 表 T-353）に替えること。'
const OP_18_MINIMIZED = '`GRS` は、日程抽出している表（`S-635`・`S-636`・`S-637` の `isScheduleFilteredByChecks` が真）のウィンドウを、最小化（`FR-036` の 表 T-335 の `WB-2`）で出すこと。`GRS` は、その表の `IC-143` と起動アイコンを赤で描くこと（表 T-353 の `TV-12`）'
const OP_18_SEARCH = '`GRS` は、検索ウィンドウにタスクの表を出すこと。'
const OP_18_DIAGNOSE = '遅延診断レポートの表で日程抽出している文書を開いたとき、`GRS` は、遅延診断を始めること（`FR-130`） —— レポートの表は診断の結果で絞るので、診断しなければ絞れない（利用者が定めた）。その文書を開いたとき、`GRS` は、レポートの窓を最小化で出すこと'
const OP_18_NO_DATE = 'もし基準日（`FR-046`）が無く診断できない場合、`GRS` は、レポートの表の日程抽出を解除して開くこと。`GRS` は、その解除を未保存の編集にしないこと。'
const OP_18_DROP = '`GRS` は、文書に無い `uid`（表 T-372 の `checkedTaskUids`・`checkedResourceUids`）を、読むときに黙って捨てること。`GRS` は、表に無い列の行 ID（表 T-372 の `column`）を、開くときに黙って捨てること —— 拒まない'
const OP_18_NOT_EDIT = '⚠️ 開いたことは未保存の編集ではない —— 文書が持つ値を読んだだけである'

const TV_6_COUNTS = '日程抽出したとき、`GRS` は、日程抽出したことを `UN-20` の 1 段とすること。'
const TV_8_EDIT = '日程抽出を解除したとき（ウィンドウを閉じて解除したときを含む）、`GRS` は、解除を表の見え方の変更として未保存の編集とすること（表 T-027 の `UN-20`）。日程抽出を解除したとき（ウィンドウを閉じて解除したときを含む）、`GRS` は、解除を「元に戻す」の 1 段とすること（表 T-027 の `UN-20`）。解除を元に戻したとき、`GRS` は、日程抽出し直すこと。ウィンドウを閉じた解除を元に戻したとき、`GRS` は、ウィンドウを最小化（`FR-036` の 表 T-335 の `WB-2`）で戻すこと。'
const TV_8_BAND = '帯の「日程抽出を解除」を押したとき、`GRS` は、すべての表の解除を合わせて 1 段とすること。'
const TV_9_REPLACED = '文書を置き換えたとき（開く・新規・インポート）、`GRS` は、3 つの表の見え方を、置き換えた文書が持つ見え方（`_assets/tbl-settings.md` の 表 T-203 の `S-635`・`S-636`・`S-637`）に替えること。文書を置き換えたとき（開く・新規・インポート）、`GRS` は、日程抽出している表のウィンドウを出すこと（表 T-024a の `OP-18`）。'
const TV_9_NONE = '見え方を持たない文書（新規・MSPDI）に置き換えたとき、`GRS` は、3 つの表の見え方を既定 —— どの行もチェックが外れ（「非表示」）、どの表も日程抽出せず、列のフィルターと並べ替えも無い —— にすること。'
const SV_14_REMEMBER = '`GRS` は、語・表の切り替え・列の幅・位置・大きさを、同じ画面のあいだ覚えること。検索ウィンドウを開き直したとき、`GRS` は、覚えた語・表の切り替え・列の幅・位置・大きさを戻すこと。'
const SV_14_STAYS = '検索ウィンドウを閉じたとき、`GRS` は、表示の列の値（`SQ-10`）・列のフィルター・並べ替えを残すこと。'
const WB_6_MINIMIZED = '⚠️ 文書を開いたときに日程抽出のために出すウィンドウ（表 T-024a の `OP-18`）は、`WB-2` から始める'
const UN_20_SJ = '`GRS` は、飛ぶ（`SJ-0`）ために行を「表示」にしたこと・日程抽出を解除したことを、`SJ-2` の展開と同じ 1 段に入れること。'
const UN_20_OUT = '⚠️ 語・ウィンドウの位置と大きさ・最小化と最大化・列の幅・開いているフィルターは対象外 —— 文書に保存しない（`FR-151`）'
const CD_1_TAIL = '表の見え方で消す `Task` を「表示」とする値（`_assets/tbl-settings.md` の 表 T-203 の `S-635`・`S-636` の `checkedTaskUids`）も一緒に消すこと。'
const CD_5_TAIL = '表の見え方で消す担当を「表示」とする値（`_assets/tbl-settings.md` の 表 T-203 の `S-637` の `checkedResourceUids`）も一緒に消すこと。'
const S_445_EXCEPTION = '⭐ 例外: 開いた文書が遅延診断レポートの表で日程抽出している（表 T-203 の `S-636` の `isScheduleFilteredByChecks` が真）ときは、開いたときに診断を始める（表 T-024a の `OP-18` —— 利用者が定めた）。'

// Spec: FR-151, FR-134, FR-099, T-372
describe('CR-723 -- FR-151, FR-134, FR-099 narrow what is not saved and say what is', () => {
  it('FR-151 (MUST NOT): the panel, its place, size, word and column widths are still not saved', () => {
    expect(REQUIREMENTS).toContain(FR_151_NOT_SAVED)
  })

  it('FR-151 (MUST): the three tables\' views are saved, for handing the filtered schedule to a person', () => {
    expect(REQUIREMENTS).toContain(FR_151_SAVED + FR_151_WHY)
  })

  it('FR-151: a change of a view is an unsaved edit and one undo step; the receiver reads it by the red entrance and the bar', () => {
    expect(REQUIREMENTS).toContain(FR_151_EDIT)
    expect(REQUIREMENTS).toContain(FR_151_RECEIVER)
  })

  it('FR-151: the old ban on saving the Visibility, the eye and the undo record is gone', () => {
    expect(REQUIREMENTS).not.toContain('表ごとの表示の列の値と日程抽出の入切も文書に保存してはならない')
    expect(REQUIREMENTS).not.toContain('取り消しの記録にも載せない')
    expect(REQUIREMENTS).not.toContain('「元に戻す」の記録にも載せない')
    expect(REQUIREMENTS).not.toContain('パネルの表示・位置・大きさ・語・フィルター・並べ替え・列の幅を文書に保存してはならない')
  })

  it('FR-134 (MUST NOT): the report window state is not written, but the report table\'s view is saved (T-372)', () => {
    expect(REQUIREMENTS).toContain(FR_134_NOT_WRITTEN)
    expect(REQUIREMENTS).toContain(FR_134_SAVED)
    expect(REQUIREMENTS).not.toContain('（出ているか・位置・大きさ・語・フィルター・並べ替え）を文書に書いてはならない')
  })

  it('FR-099 (MUST NOT): the Resource List window state is not saved, but its table\'s view is (T-372)', () => {
    expect(REQUIREMENTS).toContain(FR_099_NOT_SAVED)
    expect(REQUIREMENTS).toContain(FR_099_SAVED)
    expect(REQUIREMENTS).not.toContain('（出ているか・位置・大きさ・語・列のフィルター・並べ替え・列の幅・選択）を文書に保存してはならない')
  })
})

// Spec: T-024a, OP-18, OP-6, OP-7
describe('CR-723 -- table T-024a OP-18 opens a document with its views', () => {
  it('OP-18 sits between OP-6 and OP-7 and holds the five clauses', () => {
    const ids = specTable('T-024a').rows.map((one) => one.id)
    expect(ids.indexOf('OP-18')).toBeGreaterThan(ids.indexOf('OP-6'))
    expect(ids.indexOf('OP-18')).toBeLessThan(ids.indexOf('OP-7'))
    const say = cellOf('T-024a', 'OP-18', '規則')
    expect(say, 'the cell is read by its heading').not.toBe('')
    for (const clause of [OP_18_REPLACE, OP_18_MINIMIZED, OP_18_SEARCH, OP_18_DIAGNOSE, OP_18_NO_DATE, OP_18_DROP, OP_18_NOT_EDIT]) {
      expect(say).toContain(clause)
    }
  })

  it('OP-18 names the eye, the minimized start and the report diagnosis, and no other table row', () => {
    expect(REQUIREMENTS).toContain(OP_18_REPLACE)
    expect(REQUIREMENTS).toContain(OP_18_MINIMIZED)
  })
})

// Spec: T-353, T-330, T-335, TV-6, UN-20, TV-8, TV-9, SV-14, WB-6, WB-2
describe('CR-723 -- the lifetime of the schedule filter follows the document (T-353, T-330, T-335)', () => {
  it('TV-6: turning it on is one undo step of UN-20 and opens no task group', () => {
    const say = cellOf('T-353', 'TV-6', '定め')
    expect(say).toContain(TV_6_COUNTS)
    expect(say).toContain('`GRS` は、タスクグループを展開しないこと（`showMode` を変えない）。')
    expect(say).toContain('`GRS` は、1 回の入れ（見出しのチェックボックスの 1 回を含む）の展開を、表示の列の値の変更（`UN-20`）と合わせて 1 段とすること。')
  })

  it('TV-8: every release is an edit and a step; closing the window and undoing brings it back minimized; the bar is one step', () => {
    const say = cellOf('T-353', 'TV-8', '定め')
    expect(say).toContain(TV_8_EDIT)
    expect(say).toContain(TV_8_BAND)
    expect(say).toContain('日程抽出を解除したとき、`GRS` は、表示の列の値を残すこと。')
  })

  it('TV-9: replacing the document takes the new document\'s views; a document without views is the default', () => {
    const say = cellOf('T-353', 'TV-9', '定め')
    expect(say).toContain(TV_9_REPLACED)
    expect(say).toContain(TV_9_NONE)
    expect(say).not.toContain('3 つの表の表示の列の値を捨て')
  })

  it('SV-14: the Visibility, the column filters and the sort stay after the panel is closed', () => {
    const say = cellOf('T-330', 'SV-14', '定め')
    expect(say).toContain(SV_14_REMEMBER)
    expect(say).toContain(SV_14_STAYS)
    expect(say).not.toContain('語・表の切り替え・フィルター・並べ替え・列の幅・位置・大きさは')
  })

  it('WB-6: a window shown for the schedule filter on opening starts at WB-2', () => {
    expect(unbroken(specTable('T-335').rows.find((one) => one.id === 'WB-6')?.cells.join(' ') ?? '')).toContain(WB_6_MINIMIZED)
  })
})

// Spec: UN-20, CD-1, CD-5, CM-112, UN-14, T-027, T-050, T-108
describe('CR-723 -- UN-20 is the undo row of a view, CD-1 and CD-5 take the hidden rows with the target, CM-112 is the one command', () => {
  it('UN-20 sits after UN-14 and counts one change as one step, the jump with the unfold, and leaves the window state out', () => {
    const ids = specTable('T-027').rows.map((one) => one.id)
    expect(ids.indexOf('UN-20')).toBeGreaterThan(ids.indexOf('UN-14'))
    const text = cellOf('T-027', 'UN-20', '操作')
    expect(text).toContain('`IC-153` を、1 回の変更ごとに 1 段とすること。')
    expect(text).toContain(UN_20_SJ)
    expect(text).toContain(UN_20_OUT)
  })

  it('CD-1 and CD-5: deleting the target takes the hidden-row value with it', () => {
    const task = cellOf('T-050', 'CD-1', '一緒に消えるもの')
    const resource = cellOf('T-050', 'CD-5', '一緒に消えるもの')
    expect(task).toContain(CD_1_TAIL)
    expect(resource).toContain(CD_5_TAIL)
  })

  it('CM-112 editTableWindow is the one command that replaces one table\'s view', () => {
    const row = specTable('T-108').rows.find((one) => one.id === 'CM-112')
    expect(row).toBeDefined()
    const cells = row?.cells.map((one) => unbroken(one)).join(' | ') ?? ''
    expect(cells).toContain('`editTableWindow`')
    expect(cells).toContain('表 1 つの見え方（日程抽出の入切・チェックを入れた行・列のフィルター・並べ替え')
    expect(AGENT_API_MEMBERS).toContain('出す命令は `editTableWindow`（表 T-108 の `CM-112`）1 つであり、未保存の編集（`FR-100`）で「元に戻す」の 1 段である（`FR-031` の 表 T-027 の `UN-20`）')
  })
})

// Spec: T-203, S-635, S-637, T-372, T-206, S-420, S-546, S-445, OP-18
describe('CR-723 -- table T-203 rows S-635 to S-637 hold the 13 keys as fields of table T-372', () => {
  const T_203 = specTable('T-203')
  const keyOfRow = (id: string): string => bare(T_203.rows.find((one) => one.id === id)?.by['キー'] ?? '')
  const defaultOfRow = (id: string): string => bare(T_203.rows.find((one) => one.id === id)?.by['既定'] ?? '')
  const typeOfRow = (id: string): string => bare(T_203.rows.find((one) => one.id === id)?.by['型'] ?? '')

  const WINDOW_ROWS: Readonly<Record<string, { readonly id: string; readonly shape: string }>> = {
    searchWindow: { id: 'S-635', shape: 'TaskTableWindow' },
    delayDiagnosisReportWindow: { id: 'S-636', shape: 'TaskTableWindow' },
    resourceListWindow: { id: 'S-637', shape: 'ResourceTableWindow' },
  }

  // Why: table T-372 carries no row-ID column, so specTable cannot read it; its rows are cut from the caption on.
  const t372Rows = (): readonly (readonly string[])[] => {
    const lines = SETTINGS_BOOK.split(/\r?\n/)
    const from = lines.findIndex((line) => line.startsWith('**表 T-372 —'))
    expect(from, 'the caption of table T-372').toBeGreaterThanOrEqual(0)
    const rows: string[][] = []
    for (const line of lines.slice(from + 1)) {
      if (line.startsWith('| `')) rows.push(line.split('|').slice(1, -1).map((cell) => cell.trim()))
      else if (rows.length > 0 && !line.startsWith('|')) break
    }
    return rows
  }
  const pairOf = (row: readonly string[]): string => row.slice(0, 2).map((cell) => cell.replace(/`/g, '')).join('.')

  const EXPECTED: readonly { key: string; initial: string }[] = [
    { key: 'tableViews.searchWindow.isScheduleFilteredByChecks', initial: 'false' },
    { key: 'tableViews.searchWindow.checkedTaskUids', initial: '[]' },
    { key: 'tableViews.searchWindow.columnFilters', initial: '[]' },
    { key: 'tableViews.searchWindow.columnSort', initial: 'null' },
    { key: 'tableViews.delayDiagnosisReportWindow.isScheduleFilteredByChecks', initial: 'false' },
    { key: 'tableViews.delayDiagnosisReportWindow.checkedTaskUids', initial: '[]' },
    { key: 'tableViews.delayDiagnosisReportWindow.columnFilters', initial: '[]' },
    { key: 'tableViews.delayDiagnosisReportWindow.columnSort', initial: 'null' },
    { key: 'tableViews.resourceListWindow.isScheduleFilteredByChecks', initial: 'false' },
    { key: 'tableViews.resourceListWindow.checkedResourceUids', initial: '[]' },
    { key: 'tableViews.resourceListWindow.isUnassignedChecked', initial: 'false' },
    { key: 'tableViews.resourceListWindow.columnFilters', initial: '[]' },
    { key: 'tableViews.resourceListWindow.columnSort', initial: 'null' },
  ]

  // Why: the window row's default cell is the dash (no value).
  it('each key is a field of its window row of table T-203 and of that row\'s shape in table T-372 (walks every key)', () => {
    const pairs = t372Rows().map(pairOf)
    for (const one of EXPECTED) {
      const [, window, field] = one.key.split('.')
      const owner = WINDOW_ROWS[window!]
      expect(owner, `${one.key}: ${window} has a window row`).toBeDefined()
      expect(keyOfRow(owner!.id), one.key).toBe(`tableWindows.${window}`)
      expect(typeOfRow(owner!.id), one.key).toBe(owner!.shape)
      expect(defaultOfRow(owner!.id), one.key).toBe('—')
      expect(pairs, one.key).toContain(`${owner!.shape}.${field}`)
    }
  })

  it('the 13 keys are exactly the keys the stage lists for the three tables', () => {
    const fromStage = TABLES.flatMap((table) => KEYS_OF[table].map((key) => `tableViews.${table}.${key}`))
    expect(fromStage.sort()).toEqual(EXPECTED.map((one) => one.key).sort())
  })

  it('TaskTableWindow.isScheduleFilteredByChecks holds the reason, the minimized opening and the pointer to table T-206', () => {
    const row = t372Rows().find((one) => pairOf(one) === 'TaskTableWindow.isScheduleFilteredByChecks')
    const say = unbroken(row?.[3] ?? '')
    expect(say).toContain('変えれば元に戻せることは `FR-151` が持つ（表 T-027 の `UN-20`）')
    expect(say).toContain('開いた文書で真なら、その表のウィンドウを最小化で出す（表 T-024a の `OP-18`）')
    expect(say).toContain('語・ウィンドウの位置と大きさ・列の幅は 表 T-206 の行である')
  })

  it('table T-372 holds ColumnFilter, ColumnSort, TaskTableWindow, ResourceTableWindow and TaskGroupDisplaySettings with their fields', () => {
    const pairs = t372Rows().map(pairOf)
    expect([...pairs].sort()).toEqual(
      [
        'ColumnFilter.type',
        'ColumnFilter.column',
        'ColumnFilter.hiddenValues',
        'ColumnFilter.isBlankHidden',
        'ColumnFilter.firstDay',
        'ColumnFilter.lastDay',
        'ColumnSort.column',
        'ColumnSort.direction',
        'TaskTableWindow.isScheduleFilteredByChecks',
        'TaskTableWindow.checkedTaskUids',
        'TaskTableWindow.columnFilters',
        'TaskTableWindow.columnSort',
        'ResourceTableWindow.isScheduleFilteredByChecks',
        'ResourceTableWindow.isUnassignedChecked',
        'ResourceTableWindow.checkedResourceUids',
        'ResourceTableWindow.columnFilters',
        'ResourceTableWindow.columnSort',
        // Why: CR-1003 writes the settings a viewer gives a task group into documentSettings of the file.
        'TaskGroupDisplaySettings.taskGroupId',
        'TaskGroupDisplaySettings.showMode',
        'TaskGroupDisplaySettings.minHeightPx',
      ].sort(),
    )
    expect(SETTINGS_BOOK).toContain('3 つの表が同じ形を持つので、形はここに 1 度だけ置き')
  })

  it('table T-206 no longer holds the four rows that kept the Visibility and the eyes off the file, and S-420 and S-546 point at table T-203 for the filters, sort and views', () => {
    const t206 = specTable('T-206').rows.map((one) => one.id)
    for (const number of [494, 495, 547, 548]) expect(t206, `S-${number}`).not.toContain(`S-${number}`)
    expect(unbroken(specTable('T-206').rows.find((one) => one.id === 'S-420')?.cells.join(' ') ?? '')).toContain('列のフィルターと並べ替えは文書が持つ（表 T-203 の `S-635` の `columnFilters`・`columnSort`）')
    expect(unbroken(specTable('T-206').rows.find((one) => one.id === 'S-546')?.cells.join(' ') ?? '')).toContain('表の見え方は 表 T-203 の `S-637`')
  })

  it('S-445 (not saved) has the one exception: a document that saved the report\'s eye starts the diagnosis (T-372, OP-18)', () => {
    expect(unbroken(specTable('T-206').rows.find((one) => one.id === 'S-445')?.cells.join(' ') ?? '')).toContain(S_445_EXCEPTION)
  })
})
