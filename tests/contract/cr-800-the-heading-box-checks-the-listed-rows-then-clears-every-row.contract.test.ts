// CR-800 / CR-801 spec-only contract: the heading cell of the check column holds a box and no funnel (SQ-10, SV-7); the box is checked while any row of the table is checked, listed or kept out of view, and empty when none is (empty at first); pressing it while empty checks the listed rows and leaves the rows kept out of view as they were, and pressing it while checked clears every row of the table, the unlisted ones and the (Unassigned) row included (SQ-10, DT-8, RQ-1); the eye is off only while no row is checked (TV-5, IC-143, JDG-2820, JDG-2825); one press is one view change (TV-6, UN-20).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/document-codec'
import {
  OPENED_DELAY_DIAGNOSTICS_REPORT,
  delayDiagnosticsReportAfterEntry,
  delayDiagnosticsReportAfterFilterChange,
  delayDiagnosticsReportFromWindow,
  type DelayDiagnosticsReportView,
  type DelayDiagnosticsReportWindow,
} from '../../src/adapter/screen-renderer/delay-diagnostics-report'
import type { DisplayLanguage, SearchFilterChange, SearchPanelView } from '../../src/adapter/screen-renderer/screen-renderer'
import { searchPanelAfterFilterChange, searchPanelFromSession, searchPanelWithFilterOpened } from '../../src/adapter/screen-renderer/search-panel'
import {
  OPENED_RESOURCE_LIST,
  resourceListAfterEntry,
  resourceListAfterFilterChange,
  resourceListFromWindow,
  type ResourceListView,
} from '../../src/adapter/screen-renderer/resource-list'
import type { DelayDiagnosticsReport, ScheduleData } from '../../src/entity/document-model/schedule/schedule'
import type { Document } from '../../src/entity/document-model/document/document'
import type { ScreenRect } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import startupTemplate from '../../src/framework/single-html-shell/startup-template.json'
import {
  NO_ROW_CHECKED,
  advanceScreenSession,
  emptyScreenSession,
  emptySearchPanelSession,
  type ScreenSession,
  type SearchPanelSession,
  type SessionEvent,
  type TableView,
  tableViewOf,
} from '../../src/use-case/advance-screen-session/advance-screen-session'

import { ALPHA, BRAVO, CHARLIE, DELTA, ECHO, IDLE, SATO, TANAKA, documentText } from './cr-723-fixture'
import { specTable, unbroken } from './spec-table'

type Loose = Record<string, unknown>
// Why: the beta table window is flat -- its check columns sit beside columnFilters and columnSort (RN-078, RN-081, RN-082).
type TableName = 'searchWindow' | 'delayDiagnosisReportWindow' | 'resourceListWindow'
type Visibility = TableView
type Key = number | 'unassigned'
type Heading = 'checked' | 'empty'

const SPEC = join(process.cwd(), 'docs', 'spec')
const read = (...parts: string[]): string => unbroken(readRepoFile(join(SPEC, ...parts), 'utf8'))
const REQUIREMENTS = read('01-04-requirements.md')
const GLOSSARY = read('_assets', 'tbl-glossary.md')
const DISPLAY_WORDS = readRepoFile(join(SPEC, '_source', 'display-words.json'), 'utf8')

const cellOf = (table: string, id: string, heading: string): string => {
  const row = specTable(table).rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table ${table} has no row ${id}`)
  return unbroken(row.by[heading] ?? '')
}

const glossaryRow = (id: string): string => GLOSSARY.split('\n').find((line) => line.startsWith(`| ${id} |`)) ?? ''

const found = <T>(value: T | undefined | null, what: string): T => {
  if (value === undefined || value === null) throw new Error(`missing: ${what}`)
  return value
}

const SQ_10_STATES = '`GRS` は、`SQ-10` の見出しのセルに、入っている・空 の 2 つの状態のチェックボックスだけを置くこと。'
const SQ_10_ANY_ROW = 'タスクの表の行のどれか 1 つにでもチェックが入っている間、`GRS` は、チェックの入った行が一覧に出ていても出ていなくても、`SQ-10` の見出しのチェックボックスを入っている状態にすること。'
const SQ_10_FIRST = '初めは空'
const SQ_10_ADD = '`SQ-10` の見出しのチェックボックスが空の間、見出しのチェックボックスを押したとき、`GRS` は、一覧に出ているすべての行にだけチェックを入れること（一覧に出ていない行は変えない）。'
const SQ_10_CLEAR = '`SQ-10` の見出しのチェックボックスが入っている間、見出しのチェックボックスを押したとき、`GRS` は、表のすべての行（語や列のフィルタで一覧に出ていない行を含む）のチェックを外すこと。'
const SQ_10_RETIRED_THREE_STATES = '3 つの状態'
const SQ_10_NO_FUNNEL = '持たない（表 T-330 の `SV-7`）'
const SQ_10_RETIRED = '一覧に出ている行だけをすべて入れる（すべて入っていればすべて外す）'
const SV_7_EXCEPT = '`GRS` は、[表示] の列（表 T-331 の `SQ-10`）を除く、どの列の見出しにも `IC-122` を置くこと。'
const SV_7_BOX_ONLY = '`GRS` は、[表示] の列の見出しに、`IC-122` を置かずに、見出しのチェックボックスだけを置くこと（`SQ-10`）。'
const SV_7_RETIRED_DROPDOWN = '`IC-122` は、本段の操作の段と値の一覧の代わりに、`IC-125` と `IC-126` の 2 つの行だけを持つドロップダウンを開く'
const SV_7_RETIRED_EVERY_ROW = 'そこでの `IC-125`・`IC-126` は'
const TV_5_NONE = '表で日程抽出しておらず、表にチェックの入った行が 1 つも無い間、`GRS` は、`IC-143` を効かなくすること（`FR-092`）。'
const TV_5_STAYS_ON = '表で日程抽出している間、行をすべて「表示」にしたときも、すべての行のチェックを外したときも、`GRS` は、日程抽出したままにすること（すべて外せば日程表に何も描かない）。'
const TV_5_RETIRED = '掛けても描くものが'
const TV_6_ONE_STEP = '`GRS` は、1 回の入れ（見出しのチェックボックスの 1 回を含む）の展開を、表示の列の値の変更（`UN-20`）と合わせて 1 段とすること。'
const UN_20_ONE_STEP = '行の「表示」／「非表示」の 1 回（見出しのチェックボックスの 1 回を含む'

describe('CR-800 the manuscript these cases are driven by', () => {
  it('SQ-10 says the box reads any row of the table, adds to the listed rows while empty, and clears every row while checked', () => {
    const cell = cellOf('T-331', 'SQ-10', '書き方')
    expect(cell).toContain(SQ_10_STATES)
    expect(cell).toContain(SQ_10_ANY_ROW)
    expect(cell).not.toContain(SQ_10_RETIRED_THREE_STATES)
    expect(cell).toContain(SQ_10_FIRST)
    expect(cell).toContain(SQ_10_ADD)
    expect(cell).toContain(SQ_10_CLEAR)
    expect(cell).not.toContain(SQ_10_RETIRED)
    const lastCell = specTable('T-331').rows.find((one) => one.id === 'SQ-10')?.cells.at(-2) ?? ''
    expect(unbroken(lastCell)).toContain(SQ_10_NO_FUNNEL)
  })

  it('DT-8 and RQ-1 point at SQ-10 and say nothing of their own', () => {
    expect(REQUIREMENTS).toContain('| DT-8 | 表示 |')
    expect(cellOf('T-347', 'DT-8', '書き方')).toContain('表 T-331 の `SQ-10` と同じ')
    expect(cellOf('T-371', 'RQ-1', '書き方')).toContain('`DT-8` と同じ')
  })

  it('SV-7 leaves the check column out of the funnel; the retired two-entry dropdown is gone', () => {
    const cell = cellOf('T-330', 'SV-7', '定め')
    expect(cell).toContain(SV_7_EXCEPT)
    expect(cell).toContain(SV_7_BOX_ONLY)
    expect(cell).not.toContain(SV_7_RETIRED_DROPDOWN)
  })

  // Why: a funnel that is gone cannot still carry IC-125 / IC-126 for the check column; SV-7 keeps a sentence that says it does.
  it('SV-7 no longer says IC-125 / IC-126 act on every row of the check column (CR-800 section 3: the funnel retires)', () => {
    expect(cellOf('T-330', 'SV-7', '定め')).not.toContain(SV_7_RETIRED_EVERY_ROW)
  })

  it('TV-5 disables the eye for an empty check list only; the "draws nothing new" half is retired', () => {
    const cell = cellOf('T-353', 'TV-5', '定め')
    expect(cell).toContain(TV_5_NONE)
    expect(cell).toContain(TV_5_STAYS_ON)
    expect(cell).not.toContain(TV_5_RETIRED)
  })

  it('TV-6 and UN-20 count one heading press as one step', () => {
    expect(cellOf('T-353', 'TV-6', '定め')).toContain(TV_6_ONE_STEP)
    expect(REQUIREMENTS).toContain(UN_20_ONE_STEP)
  })

  it('IC-122, IC-143 and the words: no funnel in the check column, eye off for an empty list only, nothingHidden gone', () => {
    expect(glossaryRow('IC-122')).toContain('[表示] の列と、修正案の表の `FM-1` には置かない')
    expect(glossaryRow('IC-143')).toContain('チェックの入った行が 1 つも無いときは効かない')
    expect(glossaryRow('IC-143')).not.toContain('描くものが')
    expect(DISPLAY_WORDS).toContain('"part": "nothingChecked"')
    expect(DISPLAY_WORDS).not.toContain('nothingHidden')
  })
})

const TEMPLATE_VERSION = (startupTemplate as { schemaVersionUtc: string }).schemaVersionUtc
const CANVAS: ScreenRect = { x: 0, y: 56, width: 1000, height: 600 }
const LAYOUT = { canvas: CANVAS, textSizeStep: 1 }
const UNASSIGNED = 'unassigned'

function openedFrom(text: string): Document {
  const opened = documentFromJson(text, TEMPLATE_VERSION)
  if (!opened.ok) throw new Error(`refused: ${JSON.stringify(opened.faults)}`)
  return opened.document
}

// Why: Alpha and Charlie are Sato's, Bravo and Delta Tanaka's, Echo is nobody's and Idle carries no task (cr-723-fixture).
const DOCUMENT = openedFrom(documentText({ tableWindows: undefined }))
const SCHEDULE: ScheduleData = DOCUMENT.scheduleData

const startOf = (table: TableName): TableView => tableViewOf(DOCUMENT.documentSettings ?? {}, table)
const viewWith = (view: TableView, part: Partial<Visibility>): TableView => ({ ...view, ...part } as TableView)
const CHECK_KEYS = ['checkedTaskUids', 'checkedResourceUids', 'isUnassignedChecked'] as const
const fieldOf = (view: Visibility, key: string): unknown => (view as Loose)[key]
const taskUidsOf = (view: Visibility): readonly number[] => (fieldOf(view, 'checkedTaskUids') as readonly number[] | undefined) ?? []
const resourceUidsOf = (view: Visibility): readonly number[] => (fieldOf(view, 'checkedResourceUids') as readonly number[] | undefined) ?? []
// Why: a beta view leaves out a false isUnassignedChecked, which reads as its schema default false (SCH ResourceTableWindow).
const unassignedCheckedOf = (view: Visibility): unknown => fieldOf(view, 'isUnassignedChecked') ?? false
// Why: the check columns of a view apart from the rest, as the alpha view held them in visibility.
const checksAndRest = (view: Visibility): readonly [Loose, Loose] => {
  const checks: Loose = {}
  const rest: Loose = { ...(view as Loose) }
  for (const key of CHECK_KEYS) {
    if (key in rest) checks[key] = rest[key]
    delete rest[key]
  }
  return [checks, rest]
}
const sortedKeys = (keys: readonly Key[]): readonly Key[] => [...keys].sort((a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b))))

const step = (session: ScreenSession, type: string): ScreenSession => advanceScreenSession(session, { type } as unknown as SessionEvent).state

function sessionIn(language: DisplayLanguage = 'ja'): ScreenSession {
  const shown = step(emptyScreenSession, 'searchEntryPressed')
  return { ...shown, screen: { ...shown.screen, screenLanguage: language, helpLanguage: language } } as unknown as ScreenSession
}

const reportTask = (uid: number, name: string, start: string, extra: Loose = {}): Loose => ({
  uid,
  name,
  start: `${start}T08:00:00`,
  finish: `${start}T17:00:00`,
  milestone: false,
  percentComplete: 0,
  ...extra,
})

const REPORT_SCHEDULE = {
  tasks: [
    reportTask(ALPHA, 'Alpha', '2026-03-02'),
    reportTask(BRAVO, 'Bravo', '2026-01-05', { percentComplete: 40, actualStart: '2026-01-05T08:00:00' }),
    reportTask(CHARLIE, 'Charlie', '2026-02-02'),
  ],
  project: {},
} as unknown as ScheduleData

const REPORT = {
  outcome: 'diagnosed',
  statusDate: '2026-01-02T00:00:00',
  findings: [{ row: 'VC-3', kind: 'contradiction', layer: 1, uid: ALPHA, name: 'Alpha', values: { start: '2026-03-02' }, proposedActualFinish: null }],
  bottlenecks: [
    { uid: BRAVO, name: 'Bravo', inheritedDelayMinutes: 480, selfDelayMinutes: 960, pushOutMinutes: 2400, terminalsReached: 2, path: [CHARLIE, BRAVO] },
  ],
  terminalPushOuts: [],
  walls: [],
  unreliableCount: 0,
  markerStates: [
    { uid: ALPHA, row: 'DG-1' },
    { uid: BRAVO, row: 'DG-2' },
  ],
  settledPushOuts: [],
  derivedParentTasks: [],
  lateDays: [],
} as unknown as DelayDiagnosticsReport

// Why: the three tables answer the same questions from their own views, so one adapter per table lets one case table walk all three.
interface Probe {
  readonly name: TableName
  readonly column: string
  // Why: every row key of the table, the rows no word lists included.
  readonly everyKey: readonly Key[]
  // Why: a word that keeps at least one row out of view and lists at least one.
  readonly narrowWord: string
  // Why: a word that lists no row.
  readonly emptyWord: string
  readonly checkedOf: (visibility: Visibility) => readonly Key[]
  readonly visibilityOf: (keys: readonly Key[]) => Partial<Visibility>
  readonly listed: (visibility: Visibility, word: string) => readonly Key[]
  readonly heading: (visibility: Visibility, word: string) => Heading | undefined
  readonly eye: (part: Partial<Visibility>, word: string) => EyeReading
  readonly press: (part: Partial<Visibility>, word: string, change: Omit<ShownChange, 'column'>) => TableView
  readonly base: TableView
}

type ShownChange = Extract<SearchFilterChange, { readonly kind: 'shown' }>

interface EyeReading {
  readonly isEnabled: boolean
  readonly refusals: readonly { readonly icon: string; readonly reason: string }[]
}

function eyeOf(view: { readonly titleEntries: SearchPanelView['titleEntries']; readonly tableEntries?: SearchPanelView['tableEntries']; readonly entryRefusals?: SearchPanelView['entryRefusals'] }): EyeReading {
  const entry = [...view.titleEntries, ...(view.tableEntries ?? [])].find((one) => one.icon === 'IC-143')
  return { isEnabled: found(entry, 'the eye IC-143 among the title bar entries').isEnabled, refusals: (view.entryRefusals ?? []).filter((one) => one.icon === 'IC-143') }
}

const searchPanelOf = (word: string): SearchPanelSession => ({ ...emptySearchPanelSession, table: 'tasks', word })
const searchViewOf = (visibility: Visibility, word: string): SearchPanelView =>
  found(searchPanelFromSession(sessionIn(), searchPanelOf(word), viewWith(startOf('searchWindow'), visibility), SCHEDULE, CANVAS), 'a view of the shown Search Panel')

const reportWindowOf = (word: string): DelayDiagnosticsReportWindow => ({ ...OPENED_DELAY_DIAGNOSTICS_REPORT, panel: { ...OPENED_DELAY_DIAGNOSTICS_REPORT.panel, word } })
const reportViewOf = (visibility: Visibility, word: string): DelayDiagnosticsReportView =>
  found(
    delayDiagnosticsReportFromWindow({ screen: { screenLanguage: 'ja' } } as unknown as ScreenSession, reportWindowOf(word), viewWith(startOf('delayDiagnosisReportWindow'), visibility), REPORT, REPORT_SCHEDULE, LAYOUT),
    'a view of the report window',
  )

const listWindowOf = (word: string): typeof OPENED_RESOURCE_LIST => ({ ...OPENED_RESOURCE_LIST, panel: { ...OPENED_RESOURCE_LIST.panel, word } })
const listViewOf = (visibility: Visibility, word: string): ResourceListView =>
  found(resourceListFromWindow(sessionIn(), listWindowOf(word), viewWith(startOf('resourceListWindow'), visibility), SCHEDULE, [], LAYOUT), 'a view of the Resource List')

const taskKeyOf = (row: { readonly target: { readonly kind: string; readonly taskUid?: number } }): Key => (row.target.kind === 'task' ? (row.target.taskUid as number) : -1)
const unique = (keys: readonly Key[]): readonly Key[] => [...new Set(keys)]

const SEARCH: Probe = {
  name: 'searchWindow',
  column: 'SQ-10',
  everyKey: [ALPHA, BRAVO, CHARLIE, DELTA, ECHO],
  narrowWord: 'alpha',
  emptyWord: 'zzz-no-such-row',
  checkedOf: (v) => sortedKeys(taskUidsOf(v)),
  visibilityOf: (keys) => ({ checkedTaskUids: keys.filter((one): one is number => typeof one === 'number') }),
  listed: (v, word) => unique(searchViewOf(v, word).rows.map(taskKeyOf)),
  heading: (v, word) => searchViewOf(v, word).showHeading,
  eye: (part, word) => eyeOf(searchViewOf(viewWith(startOf('searchWindow'), part), word)),
  press: (part, word, change) =>
    found(
      searchPanelAfterFilterChange(sessionIn(), searchPanelOf(word), viewWith(startOf('searchWindow'), part), { ...change, column: 'SQ-10' } as SearchFilterChange),
      'the view after the heading press',
    ),
  base: startOf('searchWindow'),
}

const REPORT_KEYS = unique(reportViewOf(NO_ROW_CHECKED, '').rows.map(taskKeyOf))
const REPORT_PROBE: Probe = {
  name: 'delayDiagnosisReportWindow',
  column: 'DT-8',
  everyKey: REPORT_KEYS,
  narrowWord: 'alpha',
  emptyWord: 'zzz-no-such-row',
  checkedOf: (v) => sortedKeys(taskUidsOf(v)),
  visibilityOf: (keys) => ({ checkedTaskUids: keys.filter((one): one is number => typeof one === 'number') }),
  listed: (v, word) => unique(reportViewOf(v, word).rows.map(taskKeyOf)),
  heading: (v, word) => reportViewOf(v, word).showHeading,
  eye: (part, word) => eyeOf(reportViewOf(viewWith(startOf('delayDiagnosisReportWindow'), part), word)),
  press: (part, word, change) =>
    delayDiagnosticsReportAfterFilterChange(reportWindowOf(word), viewWith(startOf('delayDiagnosisReportWindow'), part), { ...change, column: 'DT-8' } as SearchFilterChange),
  base: startOf('delayDiagnosisReportWindow'),
}

const LIST_PROBE: Probe = {
  name: 'resourceListWindow',
  column: 'RQ-1',
  everyKey: [SATO, TANAKA, IDLE, UNASSIGNED],
  narrowWord: 'Sato',
  emptyWord: 'zzz-no-such-row',
  checkedOf: (v) => sortedKeys([...resourceUidsOf(v), ...(fieldOf(v, 'isUnassignedChecked') === true ? [UNASSIGNED as Key] : [])]),
  visibilityOf: (keys) => ({ checkedResourceUids: keys.filter((one): one is number => typeof one === 'number'), isUnassignedChecked: keys.includes(UNASSIGNED) }),
  listed: (v, word) => listViewOf(v, word).rows.map((one) => one.key as Key),
  heading: (v, word) => listViewOf(v, word).showHeading,
  eye: (part, word) => eyeOf(listViewOf(viewWith(startOf('resourceListWindow'), part), word)),
  press: (part, word, change) =>
    resourceListAfterFilterChange(listWindowOf(word), viewWith(startOf('resourceListWindow'), part), { ...change, column: 'RQ-1' } as SearchFilterChange),
  base: startOf('resourceListWindow'),
}

const PROBES: readonly Probe[] = [SEARCH, REPORT_PROBE, LIST_PROBE]

// Why: the box raises isHeading with the listed rows as its keys; isShown is the box's new state.
const headingPress = (probe: Probe, part: Partial<Visibility>, word: string, isShown: boolean): TableView => {
  const keys = probe.listed(viewWith(probe.base, part), word)
  return probe.press(part, word, { kind: 'shown', keys, isShown, isHeading: true })
}

// Why: CR-801 -- the host raises isShown true from an empty box and false from a checked one, so a case presses by the state the box reads.
const derivedPress = (probe: Probe, part: Partial<Visibility>, word: string): TableView =>
  headingPress(probe, part, word, probe.heading(viewWith(probe.base, part), word) === 'empty')

describe.each(PROBES)('premises of $name', (probe) => {
  it('the table lists more than one row, a word keeps some out, and another word keeps all out', () => {
    expect(probe.everyKey.length).toBeGreaterThan(1)
    expect(probe.listed(NO_ROW_CHECKED, '')).toEqual(probe.everyKey)
    const narrowed = probe.listed(NO_ROW_CHECKED, probe.narrowWord)
    expect(narrowed.length).toBeGreaterThan(0)
    expect(narrowed.length).toBeLessThan(probe.everyKey.length)
    expect(probe.listed(NO_ROW_CHECKED, probe.emptyWord)).toEqual([])
  })
})

describe.each(PROBES)('FR-151 T-331 SQ-10 / T-347 DT-8 / T-371 RQ-1 ($name) -- 表の行のどれか 1 つにでもチェックが入っていれば入っている、初めは空', (probe) => {
  it('SQ-10 first: nothing checked, the box reads empty', () => {
    expect(probe.checkedOf(probe.base)).toEqual([])
    expect(probe.heading(NO_ROW_CHECKED, '')).toBe('empty')
  })

  it('SQ-10: one of the listed rows checked reads checked', () => {
    const first = probe.everyKey[0] as Key
    expect(probe.heading(viewWith(NO_ROW_CHECKED, probe.visibilityOf([first])), '')).toBe('checked')
  })

  it('SQ-10: every listed row checked reads checked', () => {
    expect(probe.heading(viewWith(NO_ROW_CHECKED, probe.visibilityOf(probe.everyKey)), '')).toBe('checked')
  })

  it('SQ-10: every row the word lists checked reads checked, whatever stands unchecked out of view', () => {
    const listed = probe.listed(NO_ROW_CHECKED, probe.narrowWord)
    expect(probe.heading(viewWith(NO_ROW_CHECKED, probe.visibilityOf(listed)), probe.narrowWord)).toBe('checked')
  })

  // Why: CR-801 -- the state is read over the whole table, so a row the word keeps out of the list still makes the box checked.
  it('SQ-10: only rows out of view checked reads checked', () => {
    const listed = probe.listed(NO_ROW_CHECKED, probe.narrowWord)
    const outOfView = probe.everyKey.filter((one) => !listed.includes(one))
    expect(probe.heading(viewWith(NO_ROW_CHECKED, probe.visibilityOf(outOfView)), probe.narrowWord)).toBe('checked')
    expect(probe.heading(viewWith(NO_ROW_CHECKED, probe.visibilityOf(outOfView.slice(0, 1))), probe.narrowWord)).toBe('checked')
  })

  it('SQ-10: no row listed, rows checked out of view: the box reads checked', () => {
    expect(probe.heading(viewWith(NO_ROW_CHECKED, probe.visibilityOf(probe.everyKey)), probe.emptyWord)).toBe('checked')
  })

  it('SQ-10: no row listed, nothing checked: the box reads empty', () => {
    expect(probe.heading(NO_ROW_CHECKED, probe.emptyWord)).toBe('empty')
  })
})

describe.each(PROBES)('FR-151 T-331 SQ-10 ($name) -- 空のときに押すと、一覧に出ている行をすべて入れ、一覧に出ていない行は変えない', (probe) => {
  it('SQ-10: with nothing checked, the heading press checks every listed row and the box reads checked', () => {
    const after = derivedPress(probe, {}, '')
    expect(probe.checkedOf(after)).toEqual(sortedKeys(probe.everyKey))
    expect(probe.heading(after, '')).toBe('checked')
  })

  it('SQ-10: with a word, the heading press checks the listed rows and the rows out of view stay unchecked', () => {
    const listed = probe.listed(NO_ROW_CHECKED, probe.narrowWord)
    expect(probe.heading(NO_ROW_CHECKED, probe.narrowWord), 'premise: the box is empty').toBe('empty')
    const after = derivedPress(probe, {}, probe.narrowWord)
    expect(probe.checkedOf(after)).toEqual(sortedKeys(listed))
  })

  it('SQ-10: no row listed, the heading press adds nothing and changes no row', () => {
    const after = derivedPress(probe, {}, probe.emptyWord)
    expect(probe.checkedOf(after)).toEqual([])
  })

  it('SQ-10: the press leaves the Schedule Filter, the column filters and the sort as they were', () => {
    const after = derivedPress(probe, { isScheduleFilteredByChecks: true }, '')
    expect(fieldOf(after, 'isScheduleFilteredByChecks')).toBe(true)
    expect(after.columnFilters).toEqual(probe.base.columnFilters)
    expect(after.columnSort).toEqual(probe.base.columnSort)
  })
})

describe.each(PROBES)('FR-151 T-331 SQ-10 ($name) -- 入っているときに押すと、表のすべての行（語や列のフィルタで一覧に出ていない行も）のチェックを外す', (probe) => {
  const ALL = (): Partial<Visibility> => probe.visibilityOf(probe.everyKey)

  it('SQ-10: with every row checked and listed, the heading press clears every row', () => {
    const after = headingPress(probe, ALL(), '', false)
    expect(probe.checkedOf(after)).toEqual([])
  })

  it('SQ-10: with a word, every row checked, the heading press clears the rows out of view as well', () => {
    const after = headingPress(probe, ALL(), probe.narrowWord, false)
    expect(probe.checkedOf(after)).toEqual([])
  })

  it('SQ-10: with a word, only the listed rows checked, the heading press clears them', () => {
    const listed = probe.listed(NO_ROW_CHECKED, probe.narrowWord)
    const after = headingPress(probe, probe.visibilityOf(listed), probe.narrowWord, false)
    expect(probe.checkedOf(after)).toEqual([])
  })

  it('SQ-10: the press leaves the Schedule Filter, the column filters and the sort as they were', () => {
    const after = headingPress(probe, { ...ALL(), isScheduleFilteredByChecks: true }, '', false)
    expect(fieldOf(after, 'isScheduleFilteredByChecks')).toBe(true)
    expect(after.columnFilters).toEqual(probe.base.columnFilters)
    expect(after.columnSort).toEqual(probe.base.columnSort)
  })

  it('SQ-10: press then press brings the table back to nothing checked (add, then clear)', () => {
    const added = derivedPress(probe, {}, '')
    const cleared = derivedPress(probe, { ...added }, '')
    expect(probe.checkedOf(cleared)).toEqual([])
    expect(probe.heading(cleared, '')).toBe('empty')
  })

  // Why: CR-801 -- a checked box clears whatever is checked, so a press never adds on top of rows checked out of view.
  it('SQ-10: one listed row checked, the heading press clears every row', () => {
    const first = probe.everyKey[0] as Key
    const part = probe.visibilityOf([first])
    expect(probe.heading(viewWith(probe.base, part), '')).toBe('checked')
    const after = derivedPress(probe, part, '')
    expect(probe.checkedOf(after)).toEqual([])
    expect(probe.heading(after, '')).toBe('empty')
  })

  it('SQ-10: with a word, only rows out of view checked, the heading press clears them', () => {
    const listed = probe.listed(NO_ROW_CHECKED, probe.narrowWord)
    const outOfView = probe.everyKey.filter((one) => !listed.includes(one))
    const part = probe.visibilityOf(outOfView)
    expect(probe.heading(viewWith(probe.base, part), probe.narrowWord)).toBe('checked')
    const after = derivedPress(probe, part, probe.narrowWord)
    expect(probe.checkedOf(after)).toEqual([])
  })

  it('SQ-10: with a word, a listed row and a row out of view checked, the heading press clears both', () => {
    const listed = probe.listed(NO_ROW_CHECKED, probe.narrowWord)
    const outOfView = probe.everyKey.filter((one) => !listed.includes(one))
    const part = probe.visibilityOf([...outOfView.slice(0, 1), ...listed.slice(0, 1)])
    expect(probe.heading(viewWith(probe.base, part), probe.narrowWord)).toBe('checked')
    const after = derivedPress(probe, part, probe.narrowWord)
    expect(probe.checkedOf(after)).toEqual([])
  })

  it('SQ-10: with a word, press then press empties the table and the second press checks the listed rows only', () => {
    const listed = probe.listed(NO_ROW_CHECKED, probe.narrowWord)
    const outOfView = probe.everyKey.filter((one) => !listed.includes(one))
    const cleared = derivedPress(probe, probe.visibilityOf(outOfView), probe.narrowWord)
    expect(probe.checkedOf(cleared)).toEqual([])
    const added = derivedPress(probe, { ...cleared }, probe.narrowWord)
    expect(probe.checkedOf(added)).toEqual(sortedKeys(listed))
  })

  it('SQ-10: a row box of its own (not the heading) clears only its own row, however many rows are checked', () => {
    const first = probe.everyKey[0] as Key
    const after = probe.press(ALL(), '', { kind: 'shown', keys: [first], isShown: false })
    expect(probe.checkedOf(after)).toEqual(sortedKeys(probe.everyKey.slice(1)))
  })

  it('SQ-10: a row box of its own checks only its own row', () => {
    const first = probe.everyKey[0] as Key
    const after = probe.press({}, '', { kind: 'shown', keys: [first], isShown: true })
    expect(probe.checkedOf(after)).toEqual([first])
  })
})

describe('FR-099 T-371 RQ-1 -- 担当の行と（担当なし）の行', () => {
  it('RQ-1: the heading press checks the (Unassigned) row with the resources', () => {
    const after = headingPress(LIST_PROBE, {}, '', true)
    expect(fieldOf(after, 'isUnassignedChecked')).toBe(true)
    expect([...resourceUidsOf(after)].sort((a, b) => a - b)).toEqual([SATO, TANAKA, IDLE])
  })

  it('RQ-1: the heading press with a word that lists no (Unassigned) row leaves that row unchecked', () => {
    const listed = LIST_PROBE.listed(NO_ROW_CHECKED, LIST_PROBE.narrowWord)
    expect(listed, 'premise: the word does not list the (Unassigned) row').not.toContain(UNASSIGNED)
    const stayed = derivedPress(LIST_PROBE, {}, LIST_PROBE.narrowWord)
    expect(unassignedCheckedOf(stayed)).toBe(false)
  })

  // Why: CR-801 -- the (Unassigned) row alone checked makes the box checked, so the press clears it though the word does not list it.
  it('RQ-1: the (Unassigned) row checked out of view, the heading press clears it', () => {
    const part = { isUnassignedChecked: true }
    expect(LIST_PROBE.heading(viewWith(LIST_PROBE.base, part), LIST_PROBE.narrowWord)).toBe('checked')
    const cleared = derivedPress(LIST_PROBE, part, LIST_PROBE.narrowWord)
    expect(unassignedCheckedOf(cleared)).toBe(false)
  })

  it('RQ-1: the clearing press clears the (Unassigned) row, though the word does not list it', () => {
    const listed = LIST_PROBE.listed(NO_ROW_CHECKED, LIST_PROBE.narrowWord)
    expect(listed, 'premise: the word does not list the (Unassigned) row').not.toContain(UNASSIGNED)
    const all = LIST_PROBE.visibilityOf(listed)
    const after = headingPress(LIST_PROBE, { ...all, isUnassignedChecked: true }, LIST_PROBE.narrowWord, false)
    expect(unassignedCheckedOf(after)).toBe(false)
    // Why: an empty list is not written in beta (MAPPING.md R1), so no list and an empty list both say no row is checked.
    expect(resourceUidsOf(after)).toEqual([])
  })

  it('RQ-1: the (Unassigned) row alone checked makes the box read checked', () => {
    expect(LIST_PROBE.heading(viewWith(NO_ROW_CHECKED, { isUnassignedChecked: true }), '')).toBe('checked')
  })
})

describe('FR-151 T-330 SV-7 / T-331 SQ-10 -- 見出しに IC-122 を置かない（持たない）', () => {
  const closedPanel = (): SearchPanelSession => searchPanelOf('')

  it('SQ-10: the Search Panel opens no filter on the check column', () => {
    expect(searchPanelWithFilterOpened(sessionIn(), closedPanel(), SEARCH.base, 'SQ-10')).toBeNull()
  })

  it('SQ-10: another column keeps its IC-122 and still opens its filter', () => {
    const column = found(searchViewOf(NO_ROW_CHECKED, '').columns.find((one) => one.column === 'SQ-1'), 'the SQ-1 column view')
    expect(column.filterEntry.icon).toBe('IC-122')
    expect(column.filterEntry.isEnabled).toBe(true)
    const opened = found(searchPanelWithFilterOpened(sessionIn(), closedPanel(), SEARCH.base, 'SQ-1'), 'the panel after IC-122 on SQ-1')
    expect(found(searchPanelFromSession(sessionIn(), opened, SEARCH.base, SCHEDULE, CANVAS), 'a view').filterMenu).not.toBeNull()
  })

  it('DT-8: IC-122 on the check column of the report opens no filter', () => {
    const after = delayDiagnosticsReportAfterEntry(reportWindowOf(''), REPORT_PROBE.base, 'IC-122' as never, 'DT-8', { report: REPORT, schedule: REPORT_SCHEDULE, language: 'ja' })
    if (after === null) return
    const window = (after.window ?? reportWindowOf('')) as DelayDiagnosticsReportWindow
    const view = found(
      delayDiagnosticsReportFromWindow({ screen: { screenLanguage: 'ja' } } as unknown as ScreenSession, window, after.view, REPORT, REPORT_SCHEDULE, LAYOUT),
      'a view of the report window',
    )
    expect(view.filterMenu).toBeNull()
  })

  it('RQ-1: IC-122 on the check column of the Resource List opens no filter', () => {
    const after = resourceListAfterEntry(listWindowOf(''), LIST_PROBE.base, 'IC-122' as never, 'RQ-1', { schedule: SCHEDULE, chosenResourceUids: [], language: 'ja' })
    if (after === null) return
    const window = after.window ?? listWindowOf('')
    const view = found(resourceListFromWindow(sessionIn(), window, after.view, SCHEDULE, [], LAYOUT), 'a view of the Resource List')
    expect(view.filterMenu).toBeNull()
  })
})

describe.each(PROBES)('FR-151 T-353 TV-5 / IC-143 / JDG-2820 / JDG-2825 ($name) -- チェックの入った行が 1 つも無いときだけ IC-143 を効かなくする', (probe) => {
  it('not applied, no row checked: IC-143 is disabled and one refusal gives the reason (FR-092)', () => {
    const eye = probe.eye({}, '')
    expect(eye.isEnabled).toBe(false)
    expect(eye.refusals.length).toBe(1)
    expect(eye.refusals[0]?.reason.trim().length).toBeGreaterThan(0)
  })

  it('not applied, one row checked: IC-143 is enabled and no refusal names it', () => {
    const eye = probe.eye(probe.visibilityOf(probe.everyKey.slice(0, 1)), '')
    expect(eye.isEnabled).toBe(true)
    expect(eye.refusals).toEqual([])
  })

  it('JDG-2825: not applied, EVERY row checked: IC-143 is enabled and no refusal names it', () => {
    const eye = probe.eye(probe.visibilityOf(probe.everyKey), '')
    expect(eye.isEnabled).toBe(true)
    expect(eye.refusals).toEqual([])
  })

  it('JDG-2825: not applied, every row checked, a word lists some: IC-143 stays enabled', () => {
    const eye = probe.eye(probe.visibilityOf(probe.everyKey), probe.narrowWord)
    expect(eye.isEnabled).toBe(true)
    expect(eye.refusals).toEqual([])
  })

  it('not applied, a row checked that the word keeps out of view: IC-143 is enabled (the table holds a checked row)', () => {
    const listed = probe.listed(NO_ROW_CHECKED, probe.narrowWord)
    const outOfView = probe.everyKey.filter((one) => !listed.includes(one))
    const eye = probe.eye(probe.visibilityOf(outOfView.slice(0, 1)), probe.narrowWord)
    expect(eye.isEnabled).toBe(true)
    expect(eye.refusals).toEqual([])
  })

  it('applied, every row checked: IC-143 is enabled, so pressing releases', () => {
    const eye = probe.eye({ ...probe.visibilityOf(probe.everyKey), isScheduleFilteredByChecks: true }, '')
    expect(eye.isEnabled).toBe(true)
    expect(eye.refusals).toEqual([])
  })

  it('applied, no row checked: IC-143 stays enabled, so pressing releases (TV-5: 掛けたまま)', () => {
    const eye = probe.eye({ isScheduleFilteredByChecks: true }, '')
    expect(eye.isEnabled).toBe(true)
    expect(eye.refusals).toEqual([])
  })

  it('after the clearing heading press the table holds no checked row and the eye is off again', () => {
    const cleared = headingPress(probe, probe.visibilityOf(probe.everyKey), '', false)
    const eye = probe.eye(cleared, '')
    expect(eye.isEnabled).toBe(false)
    expect(eye.refusals.length).toBe(1)
  })

  it('after the adding heading press the eye is enabled', () => {
    const added = derivedPress(probe, {}, '')
    expect(probe.eye(added, '').isEnabled).toBe(true)
  })
})

describe.each(PROBES)('FR-151 T-353 TV-6 / T-027 UN-20 ($name) -- 見出しのチェックボックスの 1 回は表の見え方の変更の 1 回である', (probe) => {
  it('one heading press hands back one TableView that holds the whole change, with no second press needed', () => {
    const after = derivedPress(probe, {}, '')
    expect(Array.isArray(after)).toBe(false)
    expect(probe.checkedOf(after)).toEqual(sortedKeys(probe.everyKey))
  })

  it('one clearing heading press hands back one TableView that holds the whole change', () => {
    const after = headingPress(probe, probe.visibilityOf(probe.everyKey), probe.narrowWord, false)
    expect(Array.isArray(after)).toBe(false)
    expect(probe.checkedOf(after)).toEqual([])
  })

  it('the press changes the check list and nothing else of the view (the same single step as a row box)', () => {
    const held = viewWith(probe.base, {})
    const after = derivedPress(probe, {}, '')
    const [ignoredBefore, restBefore] = checksAndRest(held)
    const [ignoredAfter, restAfter] = checksAndRest(after)
    expect(ignoredBefore).not.toEqual(ignoredAfter)
    expect(restAfter).toEqual(restBefore)
  })

  it('a press that changes nothing (clearing an empty table) returns the view as it was', () => {
    const view = viewWith(probe.base, {})
    const after = probe.press({}, '', { kind: 'shown', keys: [], isShown: false, isHeading: true })
    expect(after).toEqual(view)
  })

  it('the press does not touch the view it was given', () => {
    const part = probe.visibilityOf(probe.everyKey.slice(0, 1))
    const given = viewWith(probe.base, part)
    const snapshot = JSON.parse(JSON.stringify(given)) as TableView
    derivedPress(probe, part, '')
    expect(JSON.parse(JSON.stringify(given))).toEqual(snapshot)
  })
})
