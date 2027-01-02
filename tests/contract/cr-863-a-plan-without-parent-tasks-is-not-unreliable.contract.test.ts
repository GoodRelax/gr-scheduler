// File: CR-863 contract: a plan without parent tasks is not unreliable (T-318 IP-1, IP-4, IP-5; T-316 DW-2).

import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/json-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import * as scheduleEntry from '../../src/entity/document-model/schedule/schedule'
import type { DelayDiagnosisReport } from '../../src/entity/document-model/schedule/schedule'
import { readRepoFile } from '../spec-files'
import { specTable, unbroken } from './spec-table'
import { taskGroupDocument, taskOf } from '../unit/cr-541-stage'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'
import { findingReasonRowOfName, markRowOfName } from './cr-919-rows-of-names'

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

function cellOf(table: string, id: string, heading: string): string {
  const row = specTable(table).rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table ${table} has no row ${id}`)
  const cell = row.by[heading]
  if (cell === undefined) throw new Error(`table ${table} has no column ${heading}`)
  return unbroken(cell)
}

const RULE = '規則'
const PURPLE = '紫（表 T-315 の `DG-1`）を付けるタスク'
const STOPS = '止まる範囲'

// Spec: IP-5
const IP_5_ROW_ONLY =
  '② その `Task` を描くタスクグループの親のタスクグループ（`parentTaskGroupId` が指すタスクグループ）に、期間を持つバー（マイルストーンでない `Task`）が 1 つも描かれていない `Task`。'
const IP_5_NOT_UNDECIDED =
  '⭐ ② は、行（タスクグループ）だけで組み、親タスクを置かない計画である —— 根であって、親が決まらないのではない（利用者が定めた）。'
const IP_5_NO_VO_4 = '`GRS` は、`IP-5` の根を 表 T-312 の `VO-4` にしないこと。'
// Spec: IP-1
const IP_1_OWN_ROW =
  '`GRS` は、候補を、その `Task` を描くタスクグループの親のタスクグループに描かれたバーのうち、期間を持ち（マイルストーンでない）、子を両端で包含するもの（親の `start` ≤ 子の `start` かつ 子の `finish` ≤ 親の `finish`）とすること。'
const IP_1_NOT_OTHER_BRANCH =
  '`GRS` は、同じ深さのほかのタスクグループ（よその枝）に描かれたバーを、`IP-1` の候補にしないこと（利用者が定めた）。'
// Spec: IP-4
const IP_4_ORDER =
  '`GRS` は、親の決まらない子の候補（`FR-135` の番号の枠）を、① 子を両端で包含するバー → ② 子と一部でも重なるバー → ③ 端（子の `start` と親の `finish`、子の `finish` と親の `start`）が近い順に並べること。'
const IP_4_TARGET = '対象は、`IP-1` と同じく、その `Task` を描くタスクグループの親のタスクグループに描かれた、期間を持つバー。'
// Spec: DW-2
const DW_2_NO_PURPLE = '付けない —— 原因の `Task` にも、候補の親にも付けない（利用者が定めた）。'
const DW_2_STOPPED =
  '⭐ 止まる範囲は、原因の `Task` と候補の親すべてとして、診断阻害の行（`stoppedTaskUids`）に数える —— 候補のどれが本当の親でも、その親は子の遅れを受け取っていない。'
const DW_2_ZERO = '候補が 0 のときは原因だけ'
const DW_2_NOT_UP = '遅延寄与とボトルネック経路の印（`DG-3`）が、その `Task` から祖先へ上がらない。'
const DW_2_OWN = '⭐ その `Task` 自身の遅れと依存の遅延寄与は計算できる'
// Spec: T-316, T-318
const DW_2_REASON =
  '⭐ `DW-2` で紫を付けないのは、その `Task` 自身の遅れと依存の遅延寄与が計算でき、紫がそれを隠すからである（利用者が定めた） —— 親が決まらないことは、記載漏れ（表 T-312 の `VO-4`）の指摘と、家族として描くときの `?` と候補の枠（`FR-135` の `IMPS-1416`）が告げる。'
const IP_5_REASON =
  '`IP-5` —— ⭐ 親の行に親タスクを置くかも作成者が決める —— 行だけで組んだ計画で、タスクのすべてを「親が決まらない」と告げない（利用者が定めた）。'
const IP_1_REASON =
  '`IP-1` —— ⭐ よその枝のバーは、日付が子を包んでも子の行と関係が無い —— 候補に混ぜると、親の決まる子まで「候補 2 以上」になる（利用者が定めた）。'
// Spec: DG-1, VO-4
const DG_1_BY_T_316 = 'または 表 T-316 が紫とする'
const VO_4_NOT_ROOT = '`IP-5` の根を除く'

describe('CR-863 -- the clauses these cases are driven by', () => {
  it.each([
    ['T-318', 'IP-5', RULE, IP_5_ROW_ONLY],
    ['T-318', 'IP-5', RULE, IP_5_NOT_UNDECIDED],
    ['T-318', 'IP-5', RULE, IP_5_NO_VO_4],
    ['T-318', 'IP-1', RULE, IP_1_OWN_ROW],
    ['T-318', 'IP-1', RULE, IP_1_NOT_OTHER_BRANCH],
    ['T-318', 'IP-4', RULE, IP_4_ORDER],
    ['T-318', 'IP-4', RULE, IP_4_TARGET],
    ['T-316', 'DW-2', PURPLE, DW_2_NO_PURPLE],
    ['T-316', 'DW-2', PURPLE, DW_2_STOPPED],
    ['T-316', 'DW-2', PURPLE, DW_2_ZERO],
    ['T-316', 'DW-2', STOPS, DW_2_NOT_UP],
    ['T-316', 'DW-2', STOPS, DW_2_OWN],
    ['T-315', 'DG-1', '条件', DG_1_BY_T_316],
    ['T-312', 'VO-4', '観点', VO_4_NOT_ROOT],
  ] as const)('%s %s still says: %s', (table, id, heading, sentence) => {
    expect(cellOf(table, id, heading)).toContain(sentence)
  })

  it.each([DW_2_REASON, IP_5_REASON, IP_1_REASON])('the requirements still say: %s', (sentence) => {
    expect(REQUIREMENTS).toContain(sentence)
  })
})

// Why: 2026-04-06 is a Monday; every bar below starts and ends on a weekday.
const S = (day: number): string => `2026-04-${String(day).padStart(2, '0')}T08:00:00`
const F = (day: number): string => `2026-04-${String(day).padStart(2, '0')}T17:00:00`
const FS = 1
const after = (uid: number): Record<string, unknown> => ({ predecessorUid: uid, type: FS, linkLag: 0, lagFormat: 7 })

type Loose = Record<string, unknown>

interface Row {
  readonly id: string
  readonly parentId: string | null
  readonly tasks: readonly Loose[]
}

function documentOf(statusDate: string, rows: readonly Row[]): Document {
  const idOf = new Map(rows.map((row, index) => [row.id, `${String(index + 1).padStart(8, '0')}-0000-4000-8000-000000000000`]))
  const groupIdOf = (id: string): string => idOf.get(id) ?? id
  const raw = taskGroupDocument(
    rows.map((row) => ({ id: groupIdOf(row.id), parentId: row.parentId === null ? null : groupIdOf(row.parentId) })),
  )
  raw.scheduleData.project.statusDate = statusDate
  raw.scheduleData.highestIssuedUid = 1000
  raw.scheduleData.tasks = rows.flatMap((row) =>
    row.tasks.map((task) => ({ ...task, grs: { ...(task['grs'] as Loose), taskGroupId: groupIdOf(row.id) } })),
  )
  const decoded = documentFromJson(JSON.stringify(grsJsonFileOf(raw)))
  if (!decoded.ok) throw new Error(`the schedule does not decode: ${JSON.stringify(decoded.faults)}`)
  return decoded.document
}

type Diagnosed = Parameters<typeof scheduleEntry.diagnoseDelay>[0]

function diagnose(document: Document): DelayDiagnosisReport {
  return scheduleEntry.diagnoseDelay(document as unknown as Diagnosed, scheduleEntry.workingCalendarOf(document.scheduleData))
}

const resolutionsOf = (document: Document) =>
  scheduleEntry.statedOrDerivedParentsOf(document as unknown as Parameters<typeof scheduleEntry.statedOrDerivedParentsOf>[0])
const candidatesOf = (document: Document, uid: number): readonly number[] =>
  scheduleEntry.parentCandidatesOf(document as unknown as Parameters<typeof scheduleEntry.parentCandidatesOf>[0], uid)

const findingUids = (report: DelayDiagnosisReport, row: string): readonly number[] =>
  report.findings.filter((one) => findingReasonRowOfName(one.findingReason) === row).map((one) => one.taskUid)
const markOf = (report: DelayDiagnosisReport, uid: number): string | undefined =>
  ((mark) => (mark === undefined ? undefined : markRowOfName(mark)))(report.diagnosisMarks.find((one) => one.taskUid === uid)?.diagnosisMark)
const dw2WallsOf = (report: DelayDiagnosisReport) => report.diagnosisBlockers.filter((one) => one.causeType === 'derivedParentUndetermined')
const sorted = (uids: readonly number[]): number[] => [...uids].sort((a, b) => a - b)

const done = (from: number, to: number): Loose => ({
  start: S(from),
  finish: F(to),
  actualStart: S(from),
  actualFinish: F(to),
})

// Why: rows only, two levels deep: A1, A2 on r2 under the bare r1, B1, B2 on r1b; no row above a Task draws a bar.
// Why: every Task is done or not due yet, so nothing of T-310 or VO-3 / VO-5 could paint a mark.
const A1 = 401
const A2 = 402
const B1 = 403
const B2 = 404
const ROWS_ONLY = (): Document =>
  documentOf(F(15), [
    { id: 'r0', parentId: null, tasks: [] },
    { id: 'r1', parentId: 'r0', tasks: [] },
    {
      id: 'r1b',
      parentId: 'r0',
      tasks: [
        taskOf(B1, { name: 'Brief', ...done(6, 8) }),
        taskOf(B2, { name: 'Build', ...done(9, 10), predecessorLinks: [after(B1)] }),
      ],
    },
    {
      id: 'r2',
      parentId: 'r1',
      tasks: [
        taskOf(A1, { name: 'Assemble', start: S(16), finish: F(17), predecessorLinks: [after(B2)] }),
        taskOf(A2, { name: 'Audit', start: S(20), finish: F(24), predecessorLinks: [after(A1)] }),
      ],
    },
  ])

describe('CR-863 IP-5 (2) -- a plan of rows only, two levels deep, is not "unreliable"', () => {
  it('every Task resolves to a root (IP-5), none undecided', () => {
    const resolutions = resolutionsOf(ROWS_ONLY())
    for (const uid of [A1, A2, B1, B2]) {
      expect(resolutions.get(uid), `task ${String(uid)}`).toEqual({ kind: 'root' })
    }
  })

  it(`${IP_5_NO_VO_4} -- no VO-4 names any of them`, () => {
    expect(findingUids(diagnose(ROWS_ONLY()), 'VO-4')).toEqual([])
  })

  it('no DW-2 wall stands, and the report counts no unreliable Task (DX-7)', () => {
    const report = diagnose(ROWS_ONLY())
    expect(report.isDiagnosed).toBe(true)
    expect(dw2WallsOf(report)).toEqual([])
    expect(report.unreliableTaskCount).toBe(0)
    for (const uid of [A1, A2, B1, B2]) expect(markOf(report, uid), `task ${String(uid)}`).not.toBe('DG-1')
  })

  it('IP-5 roots are asked for no candidates: no derived parent is reported for them', () => {
    const report = diagnose(ROWS_ONLY())
    expect(report.derivedParentTasks.map((one) => one.taskUid)).toEqual([])
  })
})

// Why: r0 draws the milestone G0 alone (an origin, not DW-3), so no span bar; T on r1 is a root,
// and K on r2 is enclosed by T alone.
const G0 = 411
const T = 412
const K = 413
const MILESTONE_ROW = (): Document =>
  documentOf(F(15), [
    { id: 'r0', parentId: null, tasks: [taskOf(G0, { name: 'Gate', milestone: true, start: S(6), finish: S(6) })] },
    { id: 'r1', parentId: 'r0', tasks: [taskOf(T, { name: 'Track', start: S(16), finish: F(30) })] },
    { id: 'r2', parentId: 'r1', tasks: [taskOf(K, { name: 'Keel', start: S(17), finish: F(21) })] },
  ])

describe('CR-863 IP-5 (2) -- a parent row with only milestones draws no span bar', () => {
  it('T, below a row of a milestone alone, is a root (IP-5), not undecided', () => {
    expect(resolutionsOf(MILESTONE_ROW()).get(T)).toEqual({ kind: 'root' })
  })

  it('no VO-4 names T and no DW-2 wall stands on it', () => {
    const report = diagnose(MILESTONE_ROW())
    expect(findingUids(report, 'VO-4')).not.toContain(T)
    expect(dw2WallsOf(report).filter((one) => one.causeTaskUid === T)).toEqual([])
    expect(markOf(report, T)).not.toBe('DG-1')
  })

  it('the root T still is a parent: K below it, enclosed by T alone, derives T (IP-1, IP-2)', () => {
    expect(resolutionsOf(MILESTONE_ROW()).get(K)).toEqual({ kind: 'derived', parentUid: T })
    expect(diagnose(MILESTONE_ROW()).derivedParentTasks).toContainEqual({ taskUid: K, parentTaskUid: T })
  })

  it('the whole plan counts no unreliable Task', () => {
    expect(diagnose(MILESTONE_ROW()).unreliableTaskCount).toBe(0)
  })
})

// Why: siblings r1a, r1b, r1c under the bare r0; PB on r1b encloses every child. CA is enclosed by PA too,
// CO lies past PA, and CC sits under the bare r1c -- PB on the other branch must decide none of them.
const PA = 421
const PB = 422
const CA = 423
const CO = 424
const CC = 425
const BRANCHES = (): Document =>
  documentOf(F(3), [
    { id: 'r0', parentId: null, tasks: [] },
    { id: 'r1a', parentId: 'r0', tasks: [taskOf(PA, { name: 'Phase A', start: S(6), finish: F(10) })] },
    { id: 'r1b', parentId: 'r0', tasks: [taskOf(PB, { name: 'Phase B', start: S(6), finish: F(24) })] },
    { id: 'r1c', parentId: 'r0', tasks: [] },
    {
      id: 'r2a',
      parentId: 'r1a',
      tasks: [
        taskOf(CA, { name: 'Child A', start: S(7), finish: F(8) }),
        taskOf(CO, { name: 'Child over', start: S(14), finish: F(16) }),
      ],
    },
    { id: 'r2c', parentId: 'r1c', tasks: [taskOf(CC, { name: 'Child C', start: S(14), finish: F(16) })] },
  ])

describe(`CR-863 IP-1 -- ${IP_1_NOT_OTHER_BRANCH}`, () => {
  it('the premise: PB on the other branch encloses CA, CO and CC by date', () => {
    const document = BRANCHES()
    const startOf = (uid: number) => document.scheduleData.tasks?.find((one) => one.uid === uid)?.start ?? ''
    const finishOf = (uid: number) => document.scheduleData.tasks?.find((one) => one.uid === uid)?.finish ?? ''
    for (const uid of [CA, CO, CC]) {
      expect(startOf(PB) <= startOf(uid) && finishOf(uid) <= finishOf(PB), `task ${String(uid)}`).toBe(true)
    }
  })

  it('CA derives its parent from its own parent row: PA, the one bar there that encloses it (IP-2)', () => {
    expect(resolutionsOf(BRANCHES()).get(CA)).toEqual({ kind: 'derived', parentUid: PA })
  })

  it('CA is no VO-4 and stands no DW-2 wall', () => {
    const report = diagnose(BRANCHES())
    expect(findingUids(report, 'VO-4')).not.toContain(CA)
    expect(dw2WallsOf(report).filter((one) => one.causeTaskUid === CA)).toEqual([])
    expect(report.derivedParentTasks).toContainEqual({ taskUid: CA, parentTaskUid: PA })
  })

  it('CO, past PA, finds no candidate on its own row (VO-4), and PB is not one of its candidates', () => {
    const document = BRANCHES()
    const found = resolutionsOf(document).get(CO)
    expect(found?.kind).toBe('undecided')
    if (found?.kind !== 'undecided') return
    expect(found.enclosing, 'IP-1: no bar on r1a encloses CO').toBe(0)
    expect(found.candidates).not.toContain(PB)
    expect(findingUids(diagnose(document), 'VO-4')).toContain(CO)
  })

  it('CO\'s DW-2 wall, with no candidate, stops CO alone and names neither PA nor PB', () => {
    const walls = dw2WallsOf(diagnose(BRANCHES())).filter((one) => one.causeTaskUid === CO)
    expect(walls).toHaveLength(1)
    expect(sorted(walls[0]!.stoppedTaskUids)).toEqual([CO])
  })

  it('CC, whose parent row r1c draws no bar, is a root (IP-5 (2)) -- not derived from PB, and no VO-4', () => {
    const document = BRANCHES()
    expect(resolutionsOf(document).get(CC)).toEqual({ kind: 'root' })
    const report = diagnose(document)
    expect(findingUids(report, 'VO-4')).not.toContain(CC)
    expect(report.derivedParentTasks.map((one) => one.taskUid)).not.toContain(CC)
  })
})

// Why: Q (04-13 .. 04-15) on r2 under r1a. On r1a: E1 and E2 enclose Q (1), O1 overlaps it (2), N1 is 1 day off its
// finish and N2 10 days off its start (3). PB2 on the sibling row r1b encloses Q too, and must not be listed.
const E1 = 431
const E2 = 432
const O1 = 433
const N1 = 434
const N2 = 435
const PB2 = 436
const Q = 437
const ORDERED = (): Document =>
  documentOf(F(3), [
    { id: 'r0', parentId: null, tasks: [] },
    {
      id: 'r1a',
      parentId: 'r0',
      tasks: [
        taskOf(N2, { name: 'Near two', start: S(1), finish: F(3) }),
        taskOf(N1, { name: 'Near one', start: S(16), finish: F(17) }),
        taskOf(O1, { name: 'Overlap', start: S(14), finish: F(22) }),
        taskOf(E1, { name: 'Enclose one', start: S(6), finish: F(24) }),
        taskOf(E2, { name: 'Enclose two', start: S(9), finish: F(17) }),
      ],
    },
    { id: 'r1b', parentId: 'r0', tasks: [taskOf(PB2, { name: 'Other branch', start: S(6), finish: F(30) })] },
    { id: 'r2', parentId: 'r1a', tasks: [taskOf(Q, { name: 'Query', start: S(13), finish: F(15) })] },
  ])

describe(`CR-863 IP-4 -- ${IP_4_TARGET}`, () => {
  it('Q has two enclosing bars on its own row: undecided (IP-3), enclosing 2', () => {
    const found = resolutionsOf(ORDERED()).get(Q)
    expect(found?.kind).toBe('undecided')
    expect(found?.kind === 'undecided' ? found.enclosing : -1).toBe(2)
  })

  it('parentCandidatesOf lists the own row\'s bars in the IP-4 order and never the other branch\'s PB2', () => {
    const candidates = candidatesOf(ORDERED(), Q)
    expect(candidates).not.toContain(PB2)
    expect(candidates).toHaveLength(5)
    expect(sorted(candidates.slice(0, 2)), 'IP-4 (1): the enclosing bars first').toEqual([E1, E2])
    expect(candidates.slice(2), 'IP-4 (2) overlapping, then (3) nearest ends first').toEqual([O1, N1, N2])
  })

  it('the resolution carries the same order (the numbered frames of IMPS-1416)', () => {
    const found = resolutionsOf(ORDERED()).get(Q)
    expect(found?.kind === 'undecided' ? [...found.candidates] : []).toEqual([...candidatesOf(ORDERED(), Q)])
  })
})

// Why: X1 and X2 on r1 both enclose Y on r2; the calm status date is before every start, so nothing is late
// and nothing but DW-2 could paint DG-1.
const W = 441
const X1 = 442
const X2 = 443
const Y = 444
const twoEnclosing = (statusDate: string, child: Loose = {}): Document =>
  documentOf(statusDate, [
    { id: 'r0', parentId: null, tasks: [taskOf(W, { name: 'Wing', start: S(6), finish: F(30) })] },
    {
      id: 'r1',
      parentId: 'r0',
      tasks: [
        taskOf(X1, { name: 'Wide', parentTaskUid: W, start: S(6), finish: F(30) }),
        taskOf(X2, { name: 'Narrow', parentTaskUid: W, start: S(6), finish: F(29) }),
      ],
    },
    { id: 'r2', parentId: 'r1', tasks: [taskOf(Y, { name: 'Inner', start: S(7), finish: F(8), ...child })] },
  ])
const CALM = (): Document => twoEnclosing(F(3))

describe(`CR-863 DW-2 -- ${DW_2_NO_PURPLE}`, () => {
  it('VO-4 names Y, with both enclosing bars X1, X2 as its candidates', () => {
    const document = CALM()
    expect(findingUids(diagnose(document), 'VO-4')).toContain(Y)
    const found = resolutionsOf(document).get(Y)
    expect(found?.kind).toBe('undecided')
    if (found?.kind !== 'undecided') return
    expect(found.enclosing).toBe(2)
    expect(sorted(found.candidates)).toEqual([X1, X2])
  })

  it(`the DW-2 wall stays: it names Y as its cause and stops Y, X1 and X2 -- ${DW_2_STOPPED}`, () => {
    const walls = dw2WallsOf(diagnose(CALM())).filter((one) => one.causeTaskUid === Y)
    expect(walls).toHaveLength(1)
    expect(sorted(walls[0]!.stoppedTaskUids)).toEqual([X1, X2, Y])
    expect(walls[0]!.stoppedTaskCount).toBe(3)
  })

  it('none of Y, X1, X2 is DG-1, and the plan counts no unreliable Task', () => {
    const report = diagnose(CALM())
    for (const uid of [Y, X1, X2, W]) expect(markOf(report, uid), `task ${String(uid)}`).not.toBe('DG-1')
    expect(report.unreliableTaskCount).toBe(0)
  })

  it('the drawn marks carry no DG-1 for them either (FR-133)', () => {
    const document = CALM()
    const drawn = scheduleEntry.diagnosedMarkerRowsOf(diagnose(document), document.scheduleData)
    for (const uid of [Y, X1, X2]) expect(drawn.get(uid), `task ${String(uid)}`).not.toBe('DG-1')
  })
})

// Why: the DW-2 cause is itself late: Y starts 04-07 and is open at the status date 04-15, past its 04-08
// finish, so it pushes its own end.
const LATE = (): Document => twoEnclosing(F(15), { actualStart: S(7) })

describe(`CR-863 DW-2 -- ${DW_2_OWN}`, () => {
  it('the premise: Y still stands a DW-2 wall and a VO-4', () => {
    const report = diagnose(LATE())
    expect(findingUids(report, 'VO-4')).toContain(Y)
    expect(dw2WallsOf(report).some((one) => one.causeTaskUid === Y)).toBe(true)
  })

  it('Y is a bottleneck: DX-8 gives it DG-2 (its flame), not DG-1', () => {
    const report = diagnose(LATE())
    expect(report.bottlenecks.map((one) => one.taskUid)).toContain(Y)
    expect(markOf(report, Y)).toBe('DG-2')
  })

  it(`${DW_2_NOT_UP} -- Y's bottleneck path climbs to none of X1, X2, W`, () => {
    const report = diagnose(LATE())
    const path = report.bottlenecks.find((one) => one.taskUid === Y)?.bottleneckAncestorTaskUids ?? []
    for (const uid of [X1, X2, W]) expect(path, `task ${String(uid)}`).not.toContain(uid)
  })

  it('the candidate parents X1, X2 are not DG-1', () => {
    const report = diagnose(LATE())
    for (const uid of [X1, X2]) expect(markOf(report, uid), `task ${String(uid)}`).not.toBe('DG-1')
  })
})
