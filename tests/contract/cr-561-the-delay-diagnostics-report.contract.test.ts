// File: cr-561-the-delay-diagnostics-report.contract.test: contract cases for the delay diagnostics report, driven by the manuscript clauses BD, DQ, DX and FR-130

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/json-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import * as scheduleEntry from '../../src/entity/document-model/schedule/schedule'
import { bare, specTable, unbroken } from './spec-table'
import { taskGroupDocument, taskOf } from '../unit/cr-541-stage'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

const FR_130_NO_STATUS = 'もし基準日（`Project.statusDate`）が `null` の場合、`GRS` は、診断を行わないこと。'
const FR_130_NO_WRITE = '`GRS` は、診断で文書を変えないこと —— タスク・依存・実績・`S-63` を書かない。'
const FR_130_NOT_KEPT = '`GRS` は、診断で導いた親タスクと子タスクの関係（`FR-135`）とマイルストーンの先行・達成（`FR-136`）を保存しないこと。'
const FR_131_ONE_EACH =
  '`GRS` は、表 T-310 〜 表 T-312 の観点に当たった 1 件ごとに、指摘を 1 つ作ること。'
const FR_132_BOTTLENECK =
  '`GRS` は、遅延寄与（`DQ-4`）を稼働日へ切り上げた数が `S-397` 以上で完了していない `Task` をボトルネックとすること。'
const FR_132_WORKING_DAYS =
  '`GRS` は、`S-397` と比べるときだけ、`Project.minutesPerDay` 分（空のときは `S-128`）を 1 日として稼働日へ切り上げること。'
const FR_132_NOT_DONE = '`GRS` は、完了（表 T-019a の `PS-2`）したタスクをボトルネックとしないこと。'
const FR_132_DX_9 =
  '`GRS` は、遅延寄与を `IMPS-592` と同じく切り上げた数が `S-397` 以上の完了したタスクを、レポートの 表 T-317 の `DX-9` に完了済みの遅延寄与として出すこと。'
const FR_133_PATH_MARK =
  '`GRS` は、ボトルネック経路の印（`DG-3`）を、ボトルネックの祖先タスク（`parentTaskUid` を遡る縦の道、`FR-135` で導いた親タスクを含む）にだけ付けること。'
const FR_133_NOT_DOWNSTREAM = '`GRS` は、ボトルネック経路の印を依存の下流に付けないこと。'
const FR_135_DERIVE = '`Task.parentTaskUid` が `null` の `Task` について、`GRS` は、表 T-318 の規則で親を導くこと。'
const FR_135_NOT_WRITTEN = '`GRS` は、導いた親タスクを文書へ書かないこと。'
const FR_135_NOT_NARROWER = 'もし候補が 2 つ以上の場合、`GRS` は、狭いほうを親と決めないこと。'
const FR_135_VO_4 = '`GRS` は、親を導けなかった `Task` を、進捗妥当性検査の指摘（表 T-312 の `VO-4`）として出すこと。'
// Spec: IMPS-1433
const FR_136_DW_3 = '`GRS` は、先行を 1 つも持たないマイルストーンのうち、行の先頭のマイルストーン（起点 —— 表 T-316 の `DW-3` の原因の欄）でないものを、`DW-3` とすること。'
// Spec: IMPS-1435
const FR_136_NO_WRITE =
  '`GRS` は、診断でマイルストーンの `actualFinish` を書かないこと。'
// Spec: IMPS-1437
const FR_136_VO_5 =
  '`GRS` は、導いた達成が成り立ち、手の `actualFinish` が無いマイルストーンについて、表 T-312 の `VO-5` として、完了にする提案（達成日の候補 ＝ `MP-4` の日）をレポートに出すこと。'

const CLAUSES = [
  FR_130_NO_STATUS,
  'もし基準日（`Project.statusDate`）が `null` の場合、`GRS` は、診断を行わなかったことを告げること。',
  FR_130_NO_WRITE,
  FR_130_NOT_KEPT,
  FR_131_ONE_EACH,
  '`GRS` は、開いている文書モデルを、矛盾（表 T-310）・疑義（表 T-311）・記載漏れ（表 T-312）の観点ですべて調べること。',
  FR_132_BOTTLENECK,
  '`GRS` は、表 T-313 の 4 つの段を `BD-1` から `BD-4` の順に行うこと。',
  FR_132_WORKING_DAYS,
  '`GRS` は、量をすべてプロジェクトカレンダーの稼働時間の分で数えること（表 T-314、カレンダーは `FR-054`）。',
  FR_132_NOT_DONE,
  FR_132_DX_9,
  FR_133_PATH_MARK,
  FR_133_NOT_DOWNSTREAM,
  FR_135_DERIVE,
  '`GRS` は、導いた親を診断の中でだけ使うこと。',
  FR_135_NOT_WRITTEN,
  FR_135_NOT_NARROWER,
  FR_135_VO_4,
  FR_136_DW_3,
  FR_136_NO_WRITE,
  FR_136_VO_5,
]

function cellOf(table: string, id: string, heading: string): string {
  const row = specTable(table).rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table ${table} has no row ${id}`)
  const cell = row.by[heading]
  if (cell === undefined) throw new Error(`table ${table} has no column ${heading}`)
  return unbroken(cell)
}

const numberIn = (cell: string): number => {
  const found = /-?\d+/.exec(bare(cell).replace(/`/g, ''))
  const value = Number(found?.[0] ?? '')
  if (!Number.isFinite(value)) throw new Error(`no number in ${JSON.stringify(cell)}`)
  return value
}

// Spec: S-397
const S_397 = numberIn(cellOf('T-206', 'S-397', '既定'))

type Report = unknown
type Diagnose = (document: Document, calendar: unknown) => Report

function diagnose(document: Document): Report {
  const seam = (scheduleEntry as unknown as { diagnoseDelay?: Diagnose }).diagnoseDelay
  if (typeof seam !== 'function') {
    throw new Error('S-1: the Schedule entry (schedule.ts) publishes no diagnoseDelay')
  }
  return seam(document, scheduleEntry.workingCalendarOf(document.scheduleData))
}

type Loose = Record<string, unknown>
const isPlain = (value: unknown): value is Loose =>
  value !== null && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Map) && !(value instanceof Set)

interface Placed {
  readonly node: unknown
  readonly container: unknown
}

function everything(root: unknown): readonly Placed[] {
  const out: Placed[] = []
  const seen = new Set<unknown>()
  const visit = (node: unknown, container: unknown): void => {
    out.push({ node, container })
    if (node === null || typeof node !== 'object' || seen.has(node)) return
    seen.add(node)
    if (node instanceof Map) {
      for (const [key, value] of node) {
        visit(key, node)
        visit(value, node)
      }
    } else if (node instanceof Set) {
      for (const value of node) visit(value, node)
    } else {
      for (const value of Object.values(node as Loose)) visit(value, node)
    }
  }
  visit(root, null)
  return out
}

const leavesOf = (root: unknown): readonly unknown[] =>
  everything(root)
    .map((one) => one.node)
    .filter((one) => one === null || typeof one !== 'object')

const holdsNumber = (root: unknown, value: number): boolean => leavesOf(root).includes(value)

function flat(record: Loose, depth = 0): Loose {
  const out: Loose = {}
  for (const [key, value] of Object.entries(record)) {
    if (isPlain(value) && depth < 2) Object.assign(out, flat(value, depth + 1))
    else if (value === null || typeof value !== 'object') out[key] = value
  }
  return out
}

const owns = (record: Loose, uid: number): boolean => Object.values(flat(record)).includes(uid)

// Spec: AV-25, AV-30, AV-31, JDG-3285
// Why: the answer names each mark, finding and wall (no row id); the cases still speak of the rows of the tables, so each row reads as the names the answer gives it, under the field that holds that name.
const ROW_OF_MARK: Readonly<Record<string, string>> = { unreliable: 'DG-1', bottleneck: 'DG-2', bottleneckPath: 'DG-3', delay: 'DG-4' }
const NAMES_OF_ROW: Readonly<Record<string, { readonly field: string; readonly names: readonly string[] }>> = {
  'VC-4': { field: 'findingReason', names: ['milestoneStartDiffersFromFinish'] },
  'VC-14': { field: 'findingReason', names: ['milestoneFinishedPredecessorUnfinished'] },
  'VS-1': { field: 'findingReason', names: ['dependencyBetweenParentAndChild'] },
  'VO-1': { field: 'findingReason', names: ['actualStartMissing'] },
  'VO-2': { field: 'findingReason', names: ['finishPassedWithoutActualFinishOrStop'] },
  'VO-4': { field: 'findingReason', names: ['derivedParentUndetermined'] },
  'VO-5': { field: 'findingReason', names: ['milestoneAchievedWithoutActualFinish'] },
  'DW-1': { field: 'causeType', names: ['contradiction'] },
  'DW-2': { field: 'causeType', names: ['derivedParentUndetermined'] },
  'DW-3': { field: 'causeType', names: ['milestoneWithoutPredecessor'] },
}

// Spec: T-317, DX-8
function marksOf(report: Report, uids: readonly number[]): ReadonlyMap<number, string> {
  const marks = new Map<number, string>()
  const known = new Set(uids)
  for (const { node } of everything(report)) {
    if (node instanceof Map) {
      for (const [key, value] of node) {
        if (typeof key === 'number' && typeof value === 'string' && Object.hasOwn(ROW_OF_MARK, value)) marks.set(key, ROW_OF_MARK[value] ?? value)
      }
    } else if (Array.isArray(node)) {
      if (node.length === 2 && typeof node[0] === 'number' && typeof node[1] === 'string' && Object.hasOwn(ROW_OF_MARK, node[1])) {
        marks.set(node[0], ROW_OF_MARK[node[1]] ?? node[1])
      }
    } else if (isPlain(node)) {
      const own = Object.entries(node)
      for (const [key, value] of own) {
        if (/^\d+$/.test(key) && typeof value === 'string' && Object.hasOwn(ROW_OF_MARK, value)) marks.set(Number(key), ROW_OF_MARK[value] ?? value)
      }
      const symbol = node['diagnosisMark']
      if (typeof symbol === 'string' && Object.hasOwn(ROW_OF_MARK, symbol)) {
        const uid = Object.values(flat(node)).find((value) => typeof value === 'number' && known.has(value))
        if (typeof uid === 'number' && !marks.has(uid)) marks.set(uid, ROW_OF_MARK[symbol] ?? symbol)
      }
    }
  }
  return marks
}

function heldBy(report: Report, specTableRowId: string): readonly unknown[] {
  const named = NAMES_OF_ROW[specTableRowId]
  if (named === undefined) throw new Error(`no name is listed for ${specTableRowId}`)
  const out: unknown[] = []
  for (const { node } of everything(report)) {
    if (isPlain(node) && named.names.includes(String(node[named.field]))) out.push(node)
  }
  return out
}

// Spec: T-317, DX-3, DX-6
const namesTask = (report: Report, specTableRowId: string, uid: number): unknown[] =>
  heldBy(report, specTableRowId).flatMap((part) => {
    if (Array.isArray(part)) return part.filter((one) => holdsNumber(one, uid))
    return holdsNumber(part, uid) ? [part] : []
  })

interface Pushed {
  readonly record: Loose
  readonly values: Loose
  readonly container: unknown
}

// Spec: T-317, DX-4, DX-9
function pushedOf(report: Report, uid: number): readonly Pushed[] {
  return everything(report)
    .filter((one) => one.container !== null && isPlain(one.node))
    .map((one) => ({ record: one.node as Loose, values: flat(one.node as Loose), container: one.container }))
    // Why: an end task's delayContributions entry also holds delayContributionMinutes (AV-29); the DQ entry alone holds DQ-3.
    .filter((one) => Object.hasOwn(one.values, 'delayContributionMinutes') && Object.hasOwn(one.values, 'internalDelayMinutes') && owns(one.record, uid))
}

function onePushed(report: Report, uid: number): Pushed {
  const found = pushedOf(report, uid)
  if (found.length === 0) throw new Error(`the report holds no delayContributionMinutes entry for task ${uid}`)
  return found[0] as Pushed
}

const ROW_ID_OF_A_FINDING = /^V[COS]-\d+$/

const S = (day: number): string => `2026-04-${String(day).padStart(2, '0')}T08:00:00`
const F = (day: number): string => `2026-04-${String(day).padStart(2, '0')}T17:00:00`
const FS = 1
const SS = 3
const after = (uid: number, linkType = FS): Loose => ({
  predecessorUid: uid,
  type: linkType,
  linkLag: 0,
  lagFormat: 7,
})

interface Row {
  readonly id: string
  readonly parentId: string | null
  readonly tasks: readonly Loose[]
}

const uuidOfRow = (id: string): string =>
  `00000000-0000-4000-8000-${[...id].map((one) => one.charCodeAt(0).toString(16)).join('').padStart(12, '0')}`

function documentOf(statusDate: string | null, rows: readonly Row[]): Document {
  const raw = taskGroupDocument(
    rows.map((row) => ({ id: uuidOfRow(row.id), parentId: row.parentId === null ? null : uuidOfRow(row.parentId) })),
  )
  if (statusDate === null) delete raw.scheduleData.project.statusDate
  else raw.scheduleData.project.statusDate = statusDate
  raw.scheduleData.highestIssuedUid = 1000
  raw.scheduleData.tasks = rows.flatMap((row) =>
    row.tasks.map((task) => ({ ...task, grs: { ...(task['grs'] as Loose), taskGroupId: uuidOfRow(row.id) } })),
  )
  const decoded = documentFromJson(JSON.stringify(grsJsonFileOf(raw)))
  if (!decoded.ok) throw new Error(`the schedule does not decode: ${JSON.stringify(decoded.faults)}`)
  return decoded.document
}

const STATUS = F(15)

// Why: CR-710 counts the T-314 quantities in working minutes; one working day here is S-128 = 480 minutes.
const DAY = 480

// Why: B, B2 start the morning after their predecessor ends (VC-15 by instants, CR-710). A counts 1 actual day
// (FR-011), so BD-1 ends it the 17th, 7 late, all reaching B's end; B2 keeps min(2, 4) and hands A2 min(2, 2) = 2.
const P = 100
const A = 101
const B = 102
const A2 = 111
const B2 = 112
const CHAIN_TASK_GROUPS = (statusDate: string | null): Document =>
  documentOf(statusDate, [
    {
      id: 'r0',
      parentId: null,
      tasks: [taskOf(P, { name: 'Program', start: S(6), finish: F(13), actualStart: S(6) })],
    },
    {
      id: 'r1',
      parentId: 'r0',
      tasks: [
        taskOf(A, { name: 'Design', parentTaskUid: P, start: S(6), finish: F(8), actualStart: S(6) }),
        taskOf(B, { name: 'Build', parentTaskUid: P, start: S(9), finish: F(13), predecessorLinks: [after(A)] }),
      ],
    },
    {
      id: 'r2',
      parentId: 'r0',
      tasks: [
        taskOf(A2, {
          name: 'Survey',
          parentTaskUid: P,
          start: S(6),
          finish: F(8),
          actualStart: S(6),
          actualFinish: F(10),
        }),
        taskOf(B2, {
          name: 'Report',
          parentTaskUid: P,
          start: S(9),
          finish: F(13),
          actualStart: S(13),
          predecessorLinks: [after(A2)],
        }),
      ],
    },
  ])

const R = 130
const C = 131
const D = 132
const E = 133
const FF = 134
const TRUST = (statusDate: string | null): Document =>
  documentOf(statusDate, [
    { id: 'r0', parentId: null, tasks: [taskOf(R, { name: 'Release', start: S(6), finish: F(14), actualStart: S(6), actualStop: F(8) })] },
    {
      id: 'r1',
      parentId: 'r0',
      tasks: [
        // Why: VC-5 is retired (CR-949); a milestone whose start differs from its finish is the layer-2 contradiction now (VC-4).
        taskOf(C, { name: 'Contract', parentTaskUid: R, start: S(6), finish: F(8), milestone: true }),
        taskOf(D, { name: 'Delivery', parentTaskUid: R, start: S(9), finish: F(10), predecessorLinks: [after(C)] }),
        taskOf(E, { name: 'Acceptance', parentTaskUid: R, start: S(13), finish: F(14), predecessorLinks: [after(D)] }),
        taskOf(FF, {
          name: 'Fitting',
          parentTaskUid: R,
          start: S(6),
          finish: F(8),
          actualStart: S(6),
          actualFinish: F(8),
        }),
      ],
    },
  ])

const K = 140
const L = 141
const M = 142
const DOUBT = documentOf(STATUS, [
  { id: 'r0', parentId: null, tasks: [taskOf(K, { name: 'Kickoff', start: S(6), finish: F(10) })] },
  {
    id: 'r1',
    parentId: 'r0',
    tasks: [
      taskOf(L, { name: 'Listing', parentTaskUid: K, start: S(6), finish: F(10), predecessorLinks: [after(K, SS)] }),
      taskOf(M, { name: 'Mockup', parentTaskUid: K, start: S(6), finish: F(8) }),
    ],
  },
])

const W = 150
const X = 151
const Y = 152
const Z = 153
const DERIVED = documentOf(STATUS, [
  { id: 'r0', parentId: null, tasks: [taskOf(W, { name: 'Workstream', start: S(6), finish: F(13), actualStart: S(6) })] },
  {
    id: 'r1',
    parentId: 'r0',
    tasks: [taskOf(X, { name: 'Excavation', parentTaskUid: W, start: S(6), finish: F(8), actualStart: S(6) })],
  },
  {
    id: 'r1b',
    parentId: 'r0',
    // Why: Z starts the morning after Y's finish (VC-15 by instants, CR-710), so Y's 7 days (BD-1, CR-633) reach Z's end whole.
    tasks: [taskOf(Z, { name: 'Zoning', parentTaskUid: W, start: S(9), finish: F(13), predecessorLinks: [after(Y)] })],
  },
  {
    id: 'r2',
    parentId: 'r1',
    tasks: [taskOf(Y, { name: 'Yard', start: S(6), finish: F(8), actualStart: S(6) })],
  },
])

const W2 = 160
const X1 = 161
const X2 = 162
const Y2 = 163
const TWO_CANDIDATES = documentOf(STATUS, [
  { id: 'r0', parentId: null, tasks: [taskOf(W2, { name: 'Wing', start: S(6), finish: F(10) })] },
  {
    id: 'r1',
    parentId: 'r0',
    tasks: [
      taskOf(X1, { name: 'Wide', parentTaskUid: W2, start: S(6), finish: F(10) }),
      taskOf(X2, { name: 'Narrow', parentTaskUid: W2, start: S(6), finish: F(9) }),
    ],
  },
  { id: 'r2', parentId: 'r1', tasks: [taskOf(Y2, { name: 'Inner', start: S(7), finish: F(8) })] },
])

const W3 = 170
const X3 = 171
const Y3 = 172
const NO_CANDIDATE = documentOf(STATUS, [
  { id: 'r0', parentId: null, tasks: [taskOf(W3, { name: 'Ward', start: S(6), finish: F(10) })] },
  { id: 'r1', parentId: 'r0', tasks: [taskOf(X3, { name: 'Early', parentTaskUid: W3, start: S(6), finish: F(8) })] },
  { id: 'r2', parentId: 'r1', tasks: [taskOf(Y3, { name: 'Overhang', start: S(7), finish: F(10) })] },
])

const W4 = 180
const M0 = 181
const T4 = 182
const LONE_MILESTONE = documentOf(STATUS, [
  { id: 'r0', parentId: null, tasks: [taskOf(W4, { name: 'Window', start: S(6), finish: F(10) })] },
  {
    id: 'r1',
    parentId: 'r0',
    tasks: [
      // Why: T4 starts on its row before M0, so M0 does not head its row and is no origin (DW-3, CR-810).
      taskOf(M0, { name: 'Gate zero', parentTaskUid: W4, milestone: true, start: S(7), finish: S(7) }),
      taskOf(T4, { name: 'Tooling', parentTaskUid: W4, start: S(6), finish: F(10) }),
    ],
  },
])

const W5 = 190
const T1 = 191
const T2 = 192
const M1 = 193
const ACHIEVED = documentOf(STATUS, [
  { id: 'r0', parentId: null, tasks: [taskOf(W5, { name: 'Wave', start: S(6), finish: F(10), actualStart: S(6) })] },
  {
    id: 'r1',
    parentId: 'r0',
    tasks: [
      taskOf(T1, {
        name: 'Trial one',
        parentTaskUid: W5,
        start: S(6),
        finish: F(8),
        actualStart: S(6),
        actualFinish: F(8),
      }),
      taskOf(T2, {
        name: 'Trial two',
        parentTaskUid: W5,
        start: S(6),
        finish: F(9),
        actualStart: S(6),
        actualFinish: F(9),
      }),
      taskOf(M1, { name: 'Gate one', parentTaskUid: W5, milestone: true, start: S(10), finish: S(10) }),
    ],
  },
])

const W6 = 200
const T3 = 201
const M2 = 202
const EARLY_GATE = documentOf(STATUS, [
  { id: 'r0', parentId: null, tasks: [taskOf(W6, { name: 'Wharf', start: S(6), finish: F(10), actualStart: S(10) })] },
  {
    id: 'r1',
    parentId: 'r0',
    tasks: [
      taskOf(T3, { name: 'Trench', parentTaskUid: W6, start: S(6), finish: F(8) }),
      taskOf(M2, {
        name: 'Gate two',
        parentTaskUid: W6,
        milestone: true,
        start: S(10),
        finish: S(10),
        actualStart: S(10),
        actualFinish: S(10),
      }),
    ],
  },
])

const ALL_UIDS = [P, A, B, A2, B2, R, C, D, E, FF, K, L, M, W, X, Y, Z, W2, X1, X2, Y2, W3, X3, Y3, W4, M0, T4, W5, T1, T2, M1, W6, T3, M2]
const markOf = (report: Report, uid: number): string | undefined => marksOf(report, ALL_UIDS).get(uid)
const PAINTED = ['DG-1', 'DG-2', 'DG-3']

const taskIn = (document: Document, uid: number): Loose => {
  const found = (document.scheduleData.tasks as unknown as readonly Loose[]).find((one) => one['uid'] === uid)
  if (found === undefined) throw new Error(`no task ${uid}`)
  return found
}

describe('CR-561 -- the clauses these cases are driven by', () => {
  it.each(CLAUSES)('the requirements still say: %s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })

  // Why: CR-731 added DX-11 (the fix proposals) and DX-12 (the fix log) after DX-10; the cases here read DX-1 .. DX-10,
  // and the cr-731 cases read the two new rows.
  it('T-313 BD-1 .. BD-4, T-314 DQ-1 .. DQ-4 and T-317 DX-1 .. DX-10 are still the rows read here, DX-11 and DX-12 after them', () => {
    expect(specTable('T-313').rows.map((row) => row.id)).toEqual(['BD-1', 'BD-2', 'BD-3', 'BD-4'])
    expect(specTable('T-314').rows.map((row) => bare(row.by['英（コード）'] ?? ''))).toEqual([
      'estimatedFinish',
      'dependencyDelayMinutes',
      'internalDelayMinutes',
      'delayContributionMinutes',
    ])
    expect(specTable('T-317').rows.map((row) => row.id)).toEqual([
      'DX-1',
      'DX-2',
      'DX-3',
      'DX-4',
      'DX-5',
      'DX-6',
      'DX-7',
      'DX-8',
      'DX-9',
      'DX-10',
      'DX-11',
      'DX-12',
    ])
    // Spec: BD-1
    expect(cellOf('T-313', 'BD-1', '何をするか')).toContain(
      'タスクが着手済みで未完了で、計画期間 − 実績の期間が 0 より大きい間、`GRS` は診断に使う残りの期間を `計画期間 − 実績の期間` とすること（計画期間は `FR-012` の `IMPS-460`・`IMPS-461` の予定の期間、実績の期間は `FR-011`、単位は稼働時間の分）。' +
      'タスクが着手済みで未完了で、計画期間 − 実績の期間が 0 以下の間、`GRS` は診断に使う残りの期間を `min(1d, 計画期間)` とすること（`FR-054` の `1d`）。' +
      'タスクが着手済みで未完了の間、`GRS` は計算の起点から残りの期間だけプロジェクトカレンダーの稼働時間を進めた瞬間と `finish` の遅い方を終了見込みとすること。' +
      '`GRS` は、計算の起点を基準日の瞬間（`Project.statusDate`）とすること。' +
      'タスクが中断中で `plannedResume` が基準日より後の間、`GRS` は計算の起点を `plannedResume` に替えること。',
    )
    expect(cellOf('T-313', 'BD-1', '何をするか')).toContain('`GRS` は、終了見込みの計算に予実期間比を使わないこと。')
    expect(cellOf('T-314', 'DQ-3', '定義')).toContain('max(0, `DQ-1` − (最早開始 ＋ 計画期間))')
    expect(cellOf('T-316', 'DW-1', '紫（表 T-315 の `DG-1`）を付けるタスク')).toBe('原因の `Task` と、その依存の下流すべて')
    expect(cellOf('T-316', 'DW-2', '紫（表 T-315 の `DG-1`）を付けるタスク')).toContain('候補が 0 のときは原因だけ')
    expect(cellOf('T-318', 'IP-1', '規則')).toContain('（親の `start` ≤ 子の `start` かつ 子の `finish` ≤ 親の `finish`）')
    expect(cellOf('T-319', 'MP-4', '規則')).toContain('もし先行が全部完了（`PS-2`）の場合、`GRS` は、達成とし、達成日を先行の最も遅い `actualFinish` とすること。')
    expect(S_397).toBe(1)
  })

  it('every schedule below decodes (the fixtures, not the seam)', () => {
    for (const one of [CHAIN_TASK_GROUPS(STATUS), TRUST(STATUS), DOUBT, DERIVED, TWO_CANDIDATES, NO_CANDIDATE]) {
      expect((one.scheduleData.tasks ?? []).length).toBeGreaterThan(0)
    }
    for (const one of [LONE_MILESTONE, ACHIEVED, EARLY_GATE]) expect((one.scheduleData.tasks ?? []).length).toBeGreaterThan(0)
  })
})

describe(`FR-130 -- ${FR_130_NO_STATUS}`, () => {
  // Spec: IMPS-547
  it('with no status date the report is returned, and nothing in it is a diagnosis (DX-1)', () => {
    const report = diagnose(TRUST(null))
    expect(report).toBeDefined()
    expect(report).not.toBeNull()
    expect(leavesOf(report).filter((one) => typeof one === 'string' && ROW_ID_OF_A_FINDING.test(one))).toEqual([])
    expect([...marksOf(report, ALL_UIDS).values()].filter((one) => PAINTED.includes(one))).toEqual([])
    expect(everything(report).some((one) => isPlain(one.node) && Object.hasOwn(one.node, 'delayContributionMinutes'))).toBe(false)
  })

  it('the not-diagnosed report is not the diagnosed one (DX-1 tells the two apart)', () => {
    expect(diagnose(CHAIN_TASK_GROUPS(null))).not.toEqual(diagnose(CHAIN_TASK_GROUPS(STATUS)))
  })

  it('DX-2: the report carries the status date it diagnosed at', () => {
    const document = CHAIN_TASK_GROUPS(STATUS)
    const statusDate = document.scheduleData.project?.statusDate
    expect(leavesOf(diagnose(document))).toContainEqual(statusDate)
  })
})

describe(`FR-130 -- ${FR_130_NO_WRITE}`, () => {
  const documents: readonly [string, () => Document][] = [
    ['no status date', () => CHAIN_TASK_GROUPS(null)],
    ['a delayed chain', () => CHAIN_TASK_GROUPS(STATUS)],
    ['a contradiction', () => TRUST(STATUS)],
    ['a derived parent', () => DERIVED],
    ['two candidate parents', () => TWO_CANDIDATES],
    ['an achieved milestone', () => ACHIEVED],
  ]

  it.each(documents)('%s: the document deep-equals itself after the call', (_name, make) => {
    const document = make()
    const before = structuredClone(document)
    diagnose(document)
    expect(document).toEqual(before)
  })

  it.each(documents)('%s: calling twice gives equal reports (pure)', (_name, make) => {
    const document = make()
    expect(diagnose(document)).toEqual(diagnose(document))
  })

  // Spec: IMPS-693
  it(`${FR_135_NOT_WRITTEN} -- Y keeps parentTaskUid absent`, () => {
    diagnose(DERIVED)
    expect(taskIn(DERIVED, Y)['parentTaskUid']).toBeUndefined()
  })

  it(`${FR_136_NO_WRITE} -- M1 keeps actualFinish absent`, () => {
    diagnose(ACHIEVED)
    expect(taskIn(ACHIEVED, M1)['actualFinish']).toBeUndefined()
  })
})

describe(`FR-132 -- ${FR_132_BOTTLENECK}`, () => {
  const report = (): Report => diagnose(CHAIN_TASK_GROUPS(STATUS))

  it('A, started and not done, is the bottleneck: DX-8 holds DG-2 for it', () => {
    expect(markOf(report(), A)).toBe('DG-2')
  })

  it('B, pushed by A and generating nothing itself, is not painted', () => {
    expect(PAINTED).not.toContain(markOf(report(), B))
  })

  // Spec: IMPS-590, IMPS-591
  it(`${FR_132_WORKING_DAYS} -- A: DQ-2 0, DQ-3 7, DQ-4 7 (T-313 BD-1, T-314, CR-633)`, () => {
    const entry = onePushed(report(), A)
    expect(entry.values['dependencyDelayMinutes']).toBe(0)
    expect(entry.values['internalDelayMinutes']).toBe(7 * DAY)
    expect(entry.values['delayContributionMinutes']).toBe(7 * DAY)
  })

  it('DX-4: the entry names A by uid and name, and says one terminal was reached', () => {
    const entry = onePushed(report(), A)
    expect(Object.values(entry.values)).toContain('Design')
    const others = Object.entries(entry.values).filter(
      ([key, value]) => typeof value === 'number' && value !== A && !['dependencyDelayMinutes', 'internalDelayMinutes', 'delayContributionMinutes'].includes(key),
    )
    expect(others.map(([, value]) => value)).toContain(1)
  })

  it('DX-5: terminal B carries its delay of 7 and hands it to A', () => {
    const terminals = everything(report())
      .filter((one) => one.container !== null && isPlain(one.node))
      .map((one) => one.node as Loose)
      .filter((one) => !Object.hasOwn(flat(one), 'delayContributionMinutes') && owns(one, B) && holdsNumber(one, A))
    expect(terminals.some((one) => Object.values(flat(one)).includes(7 * DAY) && holdsNumber(one, 7 * DAY))).toBe(true)
  })
})

describe(`FR-132 -- ${FR_132_NOT_DONE}`, () => {
  const report = (): Report => diagnose(CHAIN_TASK_GROUPS(STATUS))

  // Spec: IMPS-600, IMPS-565
  it('A2 is done (PS-2): DX-8 does not hold DG-2 for it', () => {
    expect(markOf(report(), A2)).not.toBe('DG-2')
  })

  // Spec: IMPS-601
  it(`${FR_132_DX_9} -- A2 pushed B2's end by 2 working days`, () => {
    const entry = onePushed(report(), A2)
    expect(entry.values['internalDelayMinutes']).toBe(2 * DAY)
    expect(entry.values['delayContributionMinutes']).toBe(2 * DAY)
    expect(entry.values['delayContributionMinutes']).toBeGreaterThanOrEqual(S_397 * DAY)
  })

  it('DX-9 is its own row: A2 (done) and A (not done) are not in the same list', () => {
    const one = report()
    expect(onePushed(one, A2).container).not.toBe(onePushed(one, A).container)
  })
})

describe(`FR-131 -- ${FR_131_ONE_EACH}`, () => {
  const report = (): Report => diagnose(TRUST(STATUS))

  // Spec: VC-4
  // Why: VC-5 is retired by CR-949.
  it('VC-4 (T-310): one finding names C by uid and name, at the layer T-310 gives', () => {
    const found = namesTask(report(), 'VC-4', C)
    expect(found.length).toBeGreaterThan(0)
    const layer = numberIn(cellOf('T-310', 'VC-4', '層'))
    expect(found.some((one) => leavesOf(one).includes('Contract'))).toBe(true)
    expect(found.some((one) => holdsNumber(one, layer - 1))).toBe(true)
  })

  // Spec: IMPS-599
  it('DW-1 (T-316): C and its dependency downstream D and E are DG-1; F, apart and done, is not', () => {
    const one = report()
    expect(markOf(one, C)).toBe('DG-1')
    expect(markOf(one, D)).toBe('DG-1')
    expect(markOf(one, E)).toBe('DG-1')
    expect(markOf(one, FF)).not.toBe('DG-1')
  })

  it('DX-6: a DW-1 wall names C as its cause', () => {
    expect(namesTask(report(), 'DW-1', C).length).toBeGreaterThan(0)
  })

  it('VS-1 (T-311): a dependency between parent K and child L is one finding naming them', () => {
    const found = [...namesTask(diagnose(DOUBT), 'VS-1', K), ...namesTask(diagnose(DOUBT), 'VS-1', L)]
    expect(found.length).toBeGreaterThan(0)
  })

  it('VO-1 (T-312): M was due to start and has no actualStart -- one finding names it', () => {
    expect(namesTask(diagnose(DOUBT), 'VO-1', M).length).toBeGreaterThan(0)
  })

  // Spec: VO-2, PA-2, IMPS-388
  it('VO-2 (T-312): the missing actual end finding is retired for a started task with actualStop', () => {
    expect(cellOf('T-312', 'VO-2', '名')).toBe(
      '（欠番 —— CR-949 で消した —— 表 T-019 の組により、着手済みのタスクは必ず実績最終日か実績終了日を持ち、実績の日付の記載漏れは起きない —— 席番号を別の物に割り当て直さない）',
    )
    expect(cellOf('T-312', 'VO-2', '観点')).toBe('—')
    const document = CHAIN_TASK_GROUPS(STATUS)
    expect(document.scheduleData.tasks?.find((task) => task.uid === A)).toMatchObject({ actualStart: S(6), actualStop: F(6) })
    expect(namesTask(diagnose(document), 'VO-2', A)).toHaveLength(0)
  })

  // Spec: IMPS-582
  it('a doubt and a VO-1 omission do not paint: DG-1 takes T-310, VO-3, VO-5 and T-316 only (T-315), so L and M are not DG-1', () => {
    const one = diagnose(DOUBT)
    expect(markOf(one, L)).not.toBe('DG-1')
    expect(markOf(one, M)).not.toBe('DG-1')
  })
})

describe(`FR-135 -- ${FR_135_DERIVE}`, () => {
  const report = (): Report => diagnose(DERIVED)

  it('IP-2: X is Y\'s one candidate, so Y is not a VO-4', () => {
    expect(namesTask(report(), 'VO-4', Y)).toEqual([])
  })

  it('Y, started and late, is the bottleneck (it pushes Z\'s end)', () => {
    expect(markOf(report(), Y)).toBe('DG-2')
    expect(onePushed(report(), Y).values['delayContributionMinutes']).toBe(7 * DAY)
  })

  // Spec: IMPS-607
  it(`${FR_133_PATH_MARK} -- X, the derived parent, is DG-3`, () => {
    expect(markOf(report(), X)).toBe('DG-3')
  })

  // Spec: IMPS-608
  it(`${FR_133_NOT_DOWNSTREAM} -- Z, downstream of Y, is not DG-3`, () => {
    expect(markOf(report(), Z)).not.toBe('DG-3')
  })

  it('DX-4: Y\'s path runs from the root W through the derived parent X', () => {
    const entry = onePushed(report(), Y)
    const paths = everything(entry.record)
      .map((one) => one.node)
      .filter((one): one is number[] => Array.isArray(one) && one.length > 0 && one.every((v) => typeof v === 'number'))
    expect(paths.some((path) => path[0] === W && path[1] === X && path.every((v) => [W, X, Y].includes(v)))).toBe(true)
  })
})

describe(`FR-135 -- ${FR_135_VO_4}`, () => {
  // Spec: IMPS-694
  it(`${FR_135_NOT_NARROWER} -- Y2 has two candidates (X1, X2): VO-4 names it`, () => {
    expect(namesTask(diagnose(TWO_CANDIDATES), 'VO-4', Y2).length).toBeGreaterThan(0)
  })

  it('DW-2: none of Y2 and its candidates X1, X2 is DG-1, and a DW-2 wall names Y2', () => {
    const one = diagnose(TWO_CANDIDATES)
    expect(markOf(one, Y2)).not.toBe('DG-1')
    expect(markOf(one, X1)).not.toBe('DG-1')
    expect(markOf(one, X2)).not.toBe('DG-1')
    expect(namesTask(one, 'DW-2', Y2).length).toBeGreaterThan(0)
  })

  // Spec: IMPS-699
  it('IP-1 (not by start alone): X3 starts before Y3 but ends before it -- no candidate, VO-4 names Y3', () => {
    expect(namesTask(diagnose(NO_CANDIDATE), 'VO-4', Y3).length).toBeGreaterThan(0)
  })

  it('DW-2 with no candidate: neither the cause Y3 nor X3 is DG-1, and a DW-2 wall names Y3', () => {
    const one = diagnose(NO_CANDIDATE)
    expect(markOf(one, Y3)).not.toBe('DG-1')
    expect(markOf(one, X3)).not.toBe('DG-1')
    expect(namesTask(one, 'DW-2', Y3).length).toBeGreaterThan(0)
  })
})

describe(`FR-136 -- ${FR_136_DW_3}`, () => {
  it('M0 has no predecessor by MP-1 .. MP-3: DG-1, and a DW-3 wall names it', () => {
    const one = diagnose(LONE_MILESTONE)
    expect(markOf(one, M0)).toBe('DG-1')
    expect(namesTask(one, 'DW-3', M0).length).toBeGreaterThan(0)
  })

  it('M1 has T1 and T2 by MP-1, so it is no DW-3; its VO-5 makes it DG-1, not a wall (T-315 DG-1, CR-633)', () => {
    const one = diagnose(ACHIEVED)
    expect(namesTask(one, 'DW-3', M1)).toEqual([])
    expect(markOf(one, M1)).toBe('DG-1')
  })
})

describe(`FR-136 -- ${FR_136_VO_5}`, () => {
  // Spec: IMPS-1429
  it('VO-5 names M1 and proposes the latest actualFinish of its predecessors, T2\'s (MP-4)', () => {
    const found = namesTask(diagnose(ACHIEVED), 'VO-5', M1)
    expect(found.length).toBeGreaterThan(0)
    const proposed = taskIn(ACHIEVED, T2)['actualFinish'] as string
    const leaves = found.flatMap((one) => leavesOf(one))
    expect(leaves.some((one) => one === proposed || (typeof one === 'string' && one.startsWith(proposed.slice(0, 10))))).toBe(
      true,
    )
  })

  it('VC-14 (T-310): M2 carries a hand actualFinish while its MP-1 predecessor T3 is not done', () => {
    const one = diagnose(EARLY_GATE)
    expect(namesTask(one, 'VC-14', M2).length).toBeGreaterThan(0)
    expect(markOf(one, M2)).toBe('DG-1')
  })
})
