// File: cr-826-no-question-mark-or-flame-on-a-task-not-due-yet.test: CR-826 (spec-only): a task not due yet is drawn without DG-1 or DG-2; the report still counts it (FR-133).

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import type { DelayDiagnosisReport } from '../../src/entity/document-model/schedule/schedule'
import { specTable } from '../contract/spec-table'
import { REQUIREMENTS, taskOf } from './cr-541-stage'
import {
  A0,
  F,
  NOT_DUE,
  NOT_DUE_PARENT,
  R0,
  R1,
  ROOT_CAUSE,
  S,
  SUSPENDED_CHILD,
  after,
  dg1Count,
  diagnose,
  documentOf,
  drawn,
  dw1Document,
  markOf,
  parentDocument,
  statusOf,
  vcFindingsOf,
} from './cr-826-stage'

// Spec: DG-1, DG-2
describe('CR-826 -- the sentences these cases are driven by', () => {
  it.each([
    '`GRS` は、予定の開始（`start`）の日が基準日より後で、まだ着手していない（`actualStart` が無い）`Task` に、`DG-1`（`?`）と `DG-2`（炎）を描かないこと。',
    '`GRS` は、`IMPS-615` の `Task` を、残る状態のうち優先順の最も高いもの（`DG-3`、`DG-3` が無いときは 表 T-021 の記号）で描くこと。',
    '`GRS` は、`IMPS-615` のマイルストーンも、予定の日（`start`）で比べること。',
    '`GRS` は、`IMPS-615` の日の比べ方を 表 T-312 の `VO-1` と同じとすること（`FR-054`）。',
    '`GRS` は、着手済みの `Task` を、開始が基準日より後でも今のまま描くこと。',
    '`GRS` は、`IMPS-615` で `Task Group Lanes` の印だけを外すこと。`GRS` は、`IMPS-615` で診断の結果を変えないこと。',
    // Spec: IMPS-583, VO-1
    '`GRS` は、表 T-312 の `VO-1` で予定開始日と基準日を日で比べること（`FR-054`）。',
    '⭐ 表 T-315 の条件は診断の結果であり、`Task Group Lanes` に描くかは `FR-133` の `IMPS-615` が決める',
    '⚠️ `Task Group Lanes` に描く印ではない —— 予定の開始が基準日より後で未着手の `Task` も、本行は 表 T-315 の行を持つ',
    '⚠️ 紫を `Task Group Lanes` に描くかは `FR-133` が決める —— 予定の開始が基準日より後で未着手の `Task` は、表 T-316 の範囲に数えるが、`Task Group Lanes` に紫を描かない（表 T-425 の `IMPS-615`）。',
  ])('the requirements still say: %s', (sentence) => {
    expect(REQUIREMENTS).toContain(sentence)
  })

  // Spec: VO-2
  it('VO-2: the retired viewpoint has no diagnosis condition', () => {
    const retiredViewpoint = specTable('T-312').rows.find((row) => row.id === 'VO-2')
    expect(retiredViewpoint?.cells).toEqual([
      '（欠番 —— CR-949 で消した —— 表 T-019 の組により、着手済みのタスクは必ず実績最終日か実績終了日を持ち、実績の日付の記載漏れは起きない —— 席番号を別の物に割り当て直さない）',
      '—',
      '—',
    ])
  })
})

const LONG = 200
const MILESTONE_LATE = 201
const MILESTONE_EARLY = 211
const MILESTONE_SAME = 221
const MILESTONE_DAY: ReadonlyMap<number, string> = new Map([
  [MILESTONE_LATE, F(6, 1)],
  [MILESTONE_EARLY, F(5, 14)],
  [MILESTONE_SAME, F(5, 21)],
])

// Why: one milestone per document (MP-1 and MP-3 read every task group of the same depth); the long task starts first,
// so the milestone does not head its row, and finishes 06-30, so it is no predecessor: DW-3.
const dw3Document = (milestone: number): Document =>
  documentOf([
    {
      id: R0,
      parentId: null,
      tasks: [
        taskOf(LONG, { name: 'Long', start: S(5, 3), finish: F(6, 30) }),
        taskOf(milestone, { name: 'Milestone', start: MILESTONE_DAY.get(milestone), finish: MILESTONE_DAY.get(milestone), milestone: true }),
      ],
    },
  ])

// Spec: FR-133, DW-3, DG-1, DX-8
describe('CR-826 FR-133 / DW-3 -- a milestone with no predecessor', () => {
  it('the premise: each milestone is a DW-3 wall and DG-1 in DX-8', () => {
    for (const uid of [MILESTONE_LATE, MILESTONE_EARLY, MILESTONE_SAME]) {
      const report = diagnose(dw3Document(uid))
      expect(report.diagnosisBlockers.some((one) => one.causeType === 'milestoneWithoutPredecessor' && one.causeTaskUid === uid), `DW-3 for ${uid}`).toBe(true)
      expect(markOf(report, uid), `DX-8 for ${uid}`).toBe('DG-1')
      expect(report.unreliableTaskCount).toBe(dg1Count(report))
    }
  })

  it('a DW-3 milestone dated after the status day has no drawn entry; the report still lists it as DG-1', () => {
    const document = dw3Document(MILESTONE_LATE)
    const report = diagnose(document)
    expect(drawn(document, report).has(MILESTONE_LATE)).toBe(false)
    expect(statusOf(document, report, MILESTONE_LATE)).toBe('DG-1')
  })

  it('a DW-3 milestone dated before the status day keeps DG-1', () => {
    const document = dw3Document(MILESTONE_EARLY)
    expect(drawn(document, diagnose(document)).get(MILESTONE_EARLY)).toBe('DG-1')
  })

  it('boundary: a DW-3 milestone dated on the status day keeps DG-1', () => {
    const document = dw3Document(MILESTONE_SAME)
    expect(drawn(document, diagnose(document)).get(MILESTONE_SAME)).toBe('DG-1')
  })
})

const PARENT = 300
const CHILD = 301
const LATE = 310
const ABSORBER = 311

// Why: CHILD is enclosed by PARENT one task group above (IP-1), runs past its plan with no successor (DG-2, PARENT DG-3);
// LATE is late (PM-4) but ABSORBER, starting 06-28, takes the delay, so no push: DG-4.
const dueDocument = (): Document =>
  documentOf([
    { id: R0, parentId: null, tasks: [taskOf(PARENT, { name: 'Parent', start: S(5, 3), finish: F(6, 30) })] },
    { id: R1, parentId: R0, tasks: [taskOf(CHILD, { name: 'Child', start: S(5, 3), finish: F(5, 14) })] },
    {
      id: A0,
      parentId: null,
      tasks: [
        taskOf(LATE, { name: 'Late', start: S(5, 3), finish: F(5, 7) }),
        taskOf(ABSORBER, { name: 'Absorber', start: S(6, 28), finish: F(6, 30), predecessorLinks: [after(LATE)] }),
      ],
    },
  ])

// Spec: T-315, DG-2, DG-3, DG-4, DX-8, DW-1, DW-3
describe('CR-826 T-315 -- DG-2, DG-3 on due tasks are kept; DG-4 is never a drawn diagnosis row', () => {
  it('the premise: DX-8 has DG-2 for the child, DG-3 for the parent and DG-4 for the late task', () => {
    const report = diagnose(dueDocument())
    expect([markOf(report, CHILD), markOf(report, PARENT), markOf(report, LATE)]).toEqual(['DG-2', 'DG-3', 'DG-4'])
  })

  it('a due DG-2 task and a due DG-3 task keep their rows', () => {
    const document = dueDocument()
    const marks = drawn(document, diagnose(document))
    expect(marks.get(CHILD)).toBe('DG-2')
    expect(marks.get(PARENT)).toBe('DG-3')
  })

  it('DG-4 never appears in the drawn rows', () => {
    const document = dueDocument()
    const marks = drawn(document, diagnose(document))
    expect(marks.has(LATE)).toBe(false)
    expect([...marks.values()]).not.toContain('DG-4')
  })

  it('DG-4 never appears in the drawn rows of the DW-1 and DW-3 cases either', () => {
    for (const document of [dw1Document(), dw3Document(MILESTONE_LATE), dw3Document(MILESTONE_EARLY)]) {
      expect([...drawn(document, diagnose(document)).values()]).not.toContain('DG-4')
    }
  })

  it('a report that says DG-2 for a not-due childless task draws nothing for it (no DG-2, no DG-3 left)', () => {
    const document = dw1Document()
    const report = diagnose(document)
    const rewritten: DelayDiagnosisReport = {
      ...report,
      diagnosisMarks: report.diagnosisMarks.map((one) => (one.taskUid === NOT_DUE ? { taskUid: one.taskUid, diagnosisMark: 'bottleneck' as const } : one)),
    }
    expect(drawn(document, rewritten).has(NOT_DUE)).toBe(false)
  })
})

// Spec: FR-133, DG-1, DG-3, DG-2, DX-8
describe('CR-826 FR-133 -- a not-due DG-1 parent of a bottleneck is drawn with DG-3', () => {
  it('the premise without the cause: the child is DG-2 and the not-due parent is DG-3', () => {
    const report = diagnose(parentDocument(false))
    expect([markOf(report, SUSPENDED_CHILD), markOf(report, NOT_DUE_PARENT)]).toEqual(['DG-2', 'DG-3'])
  })

  it('the premise with the cause: DX-8 says DG-1 for the parent (priority 1) and DG-2 for the child', () => {
    const report = diagnose(parentDocument(true))
    expect(vcFindingsOf(report, ROOT_CAUSE).length).toBeGreaterThan(0)
    expect([markOf(report, SUSPENDED_CHILD), markOf(report, NOT_DUE_PARENT)]).toEqual(['DG-2', 'DG-1'])
  })
})
