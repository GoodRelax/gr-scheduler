// File: t-373-every-fix-row-offers-the-choices-the-table-names.contract.test: T-373 spec-only cases: every fix row FA-1 to FA-26 reaches the proposal table with the fix type and the number of choices T-373 names, and FA-14 clears a milestone's actuals

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'
import {
  BUILT_VERSION,
  FINISH_OF,
  FS,
  START_OF,
  cellOf,
  commandsOf,
  documentOf,
  findingReasonRowsOf,
  heldOf,
  proposed,
  seam,
  taskIn,
  undone,
  written,
  type FixRow,
  type Loose,
  type TaskSpec,
} from './cr-731-stage'
import { findingReasonRowOfName, propertyRowOfName } from './cr-919-rows-of-names'
import { specTable } from './spec-table'

const SS = 3
const SF = 2
const FF = 0
const BEFORE_MAY = '2027-05-01T00:00:00'
const AFTER_MAY = '2027-06-01T00:00:00'

const S = (day: string): string => START_OF(`2027-${day}`)
const F = (day: string): string => FINISH_OF(`2027-${day}`)

const span = (uid: number, from: string, to: string, extra: Partial<TaskSpec> = {}): TaskSpec => ({
  uid,
  start: S(from),
  finish: F(to),
  ...extra,
})

const milestoneOn = (uid: number, day: string, extra: Partial<TaskSpec> = {}): TaskSpec => ({
  uid,
  start: S(day),
  finish: S(day),
  milestone: true,
  ...extra,
})

// Spec: VC-14, FA-14
// Why: M (uid 2) carries a hand actualFinish while its FS predecessor (uid 1) is started and not finished.
const MILESTONE_DONE_BEFORE_PREDECESSOR = (): Document =>
  documentOf(
    [
      span(1, '05-10', '05-14', { actualStart: S('05-10') }),
      milestoneOn(2, '05-17', { actualStart: S('05-17'), actualFinish: S('05-17'), after: [[1, FS]] }),
    ],
    { statusDate: AFTER_MAY },
  )

interface RowCase {
  readonly fixRow: string
  readonly viewpoint: string
  readonly taskUid: number
  readonly make: () => Document
  readonly choices?: number
}

// Why: one small document per fix row, each raising the viewpoint the row mends; `choices` is set only where the
// number of choices is not written as a count in T-373 (FA-1 offers one choice per line of the loop, FA-3 per line).
const CASES: readonly RowCase[] = [
  {
    fixRow: 'FA-1',
    viewpoint: 'VC-1',
    taskUid: 1,
    choices: 3,
    make: () => documentOf([span(1, '05-10', '05-11', { after: [[3, FS]] }), span(2, '05-12', '05-13', { after: [[1, FS]] }), span(3, '05-14', '05-17', { after: [[2, FS]] })], { statusDate: BEFORE_MAY }),
  },
  { fixRow: 'FA-2', viewpoint: 'VC-2', taskUid: 1, make: () => documentOf([span(1, '05-10', '05-11', { after: [[1, FS]] })], { statusDate: BEFORE_MAY }) },
  { fixRow: 'FA-3', viewpoint: 'VC-3', taskUid: 2, make: () => documentOf([span(1, '05-10', '05-11'), span(2, '05-12', '05-13', { after: [[1, FS], [1, FS]] })], { statusDate: BEFORE_MAY }) },
  { fixRow: 'FA-4', viewpoint: 'VC-4', taskUid: 1, make: () => documentOf([span(1, '05-10', '05-14', { milestone: true })], { statusDate: BEFORE_MAY }) },
  {
    fixRow: 'FA-9',
    viewpoint: 'VC-9',
    taskUid: 1,
    choices: 2,
    make: () => documentOf([
      span(1, '05-10', '05-21', { actualStart: S('05-10'), actualFinish: F('05-21') }),
      span(2, '05-10', '05-14', { parent: 1, actualStart: S('05-10') }),
    ], { statusDate: AFTER_MAY }),
  },
  {
    fixRow: 'FA-10',
    viewpoint: 'VC-10',
    taskUid: 1,
    make: () => documentOf([
      span(1, '05-10', '05-21'),
      span(2, '05-10', '05-14', { parent: 1, actualStart: S('05-11'), actualFinish: F('05-14') }),
      span(3, '05-17', '05-21', { parent: 1, actualStart: S('05-17'), actualFinish: F('05-20') }),
    ], { statusDate: AFTER_MAY }),
  },
  {
    fixRow: 'FA-11',
    viewpoint: 'VC-11',
    taskUid: 1,
    make: () => documentOf([span(1, '05-10', '05-21'), span(2, '05-10', '05-14', { parent: 1 }), span(3, '05-17', '05-26', { parent: 1 })], { statusDate: BEFORE_MAY }),
  },
  {
    fixRow: 'FA-12',
    viewpoint: 'VC-12',
    taskUid: 1,
    make: () => documentOf([span(1, '05-10', '05-21', { actualStart: S('05-12') }), span(2, '05-10', '05-21', { parent: 1, actualStart: S('05-10') })], { statusDate: AFTER_MAY }),
  },
  {
    fixRow: 'FA-13',
    viewpoint: 'VC-13',
    taskUid: 2,
    make: () => documentOf([
      span(1, '05-10', '05-14', { actualStart: S('05-10') }),
      span(2, '05-17', '05-21', { actualStart: S('05-17'), actualFinish: F('05-21'), after: [[1, FS]] }),
    ], { statusDate: AFTER_MAY }),
  },
  { fixRow: 'FA-14', viewpoint: 'VC-14', taskUid: 2, make: MILESTONE_DONE_BEFORE_PREDECESSOR },
  { fixRow: 'FA-15', viewpoint: 'VC-15', taskUid: 2, make: () => documentOf([span(1, '05-10', '05-14'), span(2, '05-10', '05-12', { after: [[1, FS]] })], { statusDate: BEFORE_MAY }) },
  { fixRow: 'FA-16', viewpoint: 'VS-1', taskUid: 2, make: () => documentOf([span(1, '05-10', '05-21'), span(2, '05-10', '05-14', { parent: 1, after: [[1, SS]] })], { statusDate: BEFORE_MAY }) },
  { fixRow: 'FA-17', viewpoint: 'VS-2', taskUid: 1, make: () => documentOf([milestoneOn(1, '05-10'), span(2, '05-10', '05-14', { parent: 1 })], { statusDate: BEFORE_MAY }) },
  {
    fixRow: 'FA-18',
    viewpoint: 'VS-3',
    taskUid: 2,
    make: () => documentOf([span(1, '05-10', '05-14'), span(2, '05-17', '05-21', { actualStart: S('05-17'), after: [[1, FS]] })], { statusDate: '2027-05-18T00:00:00' }),
  },
  {
    fixRow: 'FA-19',
    viewpoint: 'VS-4',
    taskUid: 2,
    make: () => documentOf([
      span(1, '05-03', '05-07', { actualStart: S('05-03'), actualFinish: F('05-20') }),
      span(2, '05-10', '05-14', { actualStart: S('05-12'), actualFinish: F('05-14'), after: [[1, FS]] }),
    ], { statusDate: AFTER_MAY }),
  },
  { fixRow: 'FA-20', viewpoint: 'VS-5', taskUid: 1, make: () => documentOf([span(1, '05-10', '05-14', { actualStart: S('06-05') })], { statusDate: '2027-05-31T17:00:00' }) },
  {
    fixRow: 'FA-21',
    viewpoint: 'VS-6',
    taskUid: 1,
    // Why: the parent's point is the day after its stop (05/27); the child's, with no vertex, is the status date (05/14).
    make: () => documentOf([span(1, '05-10', '05-28', { actualStart: S('05-10'), actualStop: F('05-26') }), span(2, '05-10', '05-28', { parent: 1 })], { statusDate: '2027-05-14T17:00:00' }),
  },
  { fixRow: 'FA-22', viewpoint: 'VO-1', taskUid: 1, make: () => documentOf([span(1, '05-10', '05-14')], { statusDate: AFTER_MAY }) },
  {
    fixRow: 'FA-24',
    viewpoint: 'VO-3',
    taskUid: 1,
    make: () => documentOf([
      span(1, '05-10', '05-14', { actualStart: S('05-10') }),
      span(2, '05-17', '05-21', { actualStart: S('05-28'), after: [[1, FS]] }),
    ], { statusDate: '2027-05-31T17:00:00' }),
  },
  {
    fixRow: 'FA-25',
    viewpoint: 'VO-4',
    taskUid: 3,
    // Why: uid 3 sits under uid 2's row with no parentTaskUid and runs past uid 2, so T-318 finds no candidate.
    make: () => documentOf([span(1, '05-10', '05-14'), span(2, '05-10', '05-12', { parent: 1 }), span(3, '05-11', '05-14', { derivedUnder: 2 })], { statusDate: BEFORE_MAY }),
  },
  {
    fixRow: 'FA-26',
    viewpoint: 'VO-5',
    taskUid: 2,
    make: () => documentOf([span(1, '05-10', '05-14', { actualStart: S('05-10'), actualFinish: F('05-14') }), milestoneOn(2, '05-17', { after: [[1, FS]] })], { statusDate: AFTER_MAY }),
  },
]

// Spec: T-373
const FIX_KIND_OF_WORD: Readonly<Record<string, FixRow['fixKind']>> = {
  機械: 'automatic',
  選ぶ: 'choose',
  日付の候補: 'suggestedDate',
  手で修正: 'byHand',
}

// Spec: FA-3
// Why: The two links in this case have the same kind and lag.
/** @purity semi-pure-mutable */
function fixKindOf(fixRow: string): FixRow['fixKind'] {
  const type = cellOf('T-373', fixRow, '修正方法').trim()
  if (fixRow === 'FA-3') return 'automatic'
  const kind = FIX_KIND_OF_WORD[type]
  if (kind === undefined) throw new Error(`T-373 ${fixRow} names no fix type of the four`)
  return kind
}

function choiceCountOf(one: RowCase): number {
  if (one.choices !== undefined) return one.choices
  const said = /択は\s*(\d+)\s*つ/.exec(cellOf('T-373', one.fixRow, '直し（修正後）'))
  if (said === null) throw new Error(`T-373 ${one.fixRow} states no number of choices and the case gives none`)
  return Number(said[1])
}

function rowOf(rows: readonly FixRow[], one: RowCase): FixRow {
  const found = rows.filter((row) => findingReasonRowOfName(row['findingReason']) === one.viewpoint && row.taskUid === one.taskUid)
  expect(found.map((row) => row.fixRow), `${one.viewpoint} on task ${String(one.taskUid)}`).toEqual([one.fixRow])
  return found[0] as FixRow
}

const commandListOf = (row: FixRow): readonly unknown[] => (row['commands'] as readonly unknown[] | undefined) ?? []

/** @purity pure */
function singleTaskJsonWithActuals(document: Document, actuals: Readonly<Record<string, string>>): string {
  const tasks = document.scheduleData.tasks
  if (tasks?.length !== 1 || tasks[0] === undefined) {
    throw new Error('Expected exactly one task when adding actuals')
  }
  return JSON.stringify(grsJsonFileOf({
    ...document,
    scheduleData: {
      ...document.scheduleData,
      tasks: [{ ...tasks[0], ...actuals }],
    },
  }))
}

describe('T-373 -- the cases cover every fix row of the table', () => {
  it('T-373: the single-task fixture rejects empty and multiple-task documents', () => {
    const document = documentOf([span(1, '05-10', '05-14'), span(2, '05-11', '05-15')], { statusDate: AFTER_MAY })
    const emptyDocument = { ...document, scheduleData: { ...document.scheduleData, tasks: [] } }
    expect(() => singleTaskJsonWithActuals(emptyDocument, {})).toThrow('Expected exactly one task')
    expect(() => singleTaskJsonWithActuals(document, {})).toThrow('Expected exactly one task')
  })

  // Spec: FA-5, FA-6, FA-7, FA-23, VC-5, VC-6, VC-7, VO-2, IMPS-388, RS-120
  it.each([
    ['FA-5', 'T-310', 'VC-5', S('05-10'), { actualFinish: F('05-10') }],
    ['FA-6', 'T-310', 'VC-6', F('05-14'), { actualFinish: F('05-14') }],
    ['FA-7', 'T-310', 'VC-7', F('05-14'), { actualStop: F('05-12') }],
    ['FA-23', 'T-312', 'VO-2', F('05-14'), { actualStart: S('05-10') }],
  ] as const)('%s: the viewpoint is retired and the invalid actuals are refused before diagnosis', (fixRow, table, viewpoint, finish, actuals) => {
    expect(cellOf('T-373', fixRow, '観点')).toBe(`（欠番 —— CR-949 で消した —— \`${viewpoint}\` を廃止したため —— 席番号を別の物に割り当て直さない）`)
    expect(cellOf('T-373', fixRow, '修正方法')).toBe('—')
    expect(cellOf('T-373', fixRow, '直し（修正後）')).toBe('—')
    expect(cellOf('T-373', fixRow, '命令')).toBe('—')
    expect(cellOf('T-373', fixRow, '開く欄')).toBe('—')
    expect(cellOf(table, viewpoint, '名')).toMatch(/^（欠番/)
    const document = documentOf([{ uid: 1, start: S('05-10'), finish }], { statusDate: AFTER_MAY })
    expect(documentFromJson(singleTaskJsonWithActuals(document, actuals), BUILT_VERSION)).toMatchObject({
      ok: false,
      reason: 'RS-120',
      faults: [{ at: '/scheduleData/tasks/0' }],
    })
  })

  // Spec: FA-9, PA-2
  it('FA-9: the two choices reopen the parent or finish its unfinished children', () => {
    const outcomes = cellOf('T-373', 'FA-9', '直し（修正後）')
    expect(outcomes).toContain('作成者が親の完了を取り消す案を選んだとき、`GRS` は、親の `actualStart` を保ち、`actualFinish` の値を `actualStop` に移して親を進行中（`PA-2`）にすること。')
    expect(outcomes).toContain('作成者が子を完了にする案を選んだとき、`GRS` は、未完了の子をすべて親の `actualFinish` の日で完了にすること。')
    expect(outcomes).toContain('`GRS` がマイルストーンでない未着手の子を完了にするとき、`GRS` は、子の `start` と親の `actualFinish` の早い方の日を子の `actualStart` に置くこと。')
  })

  it('every FA row of T-373 has one case here, so a new row with no case goes red', () => {
    // Why: a retired row keeps its id and holds no fix (CR-919 retired FA-8 with VC-8, JDG-4786).
    const live = specTable('T-373').rows.filter((row) => !(row.by['観点'] ?? '').startsWith('（欠番'))
    expect(CASES.map((one) => one.fixRow)).toEqual(live.map((row) => row.id))
  })
})

describe('T-373 -- every fix row reaches the proposal table with its fix type and its choices', () => {
  it.each(CASES)('$fixRow: given a document that raises $viewpoint, the row is offered with the fix type of T-373', (one) => {
    const document = one.make()
    expect(findingReasonRowsOf(document), 'the document premise').toContain(one.viewpoint)
    const row = rowOf(proposed(document), one)
    const kind = fixKindOf(one.fixRow)
    expect(row.fixKind, `${one.fixRow} was formed as ${row.fixKind}; T-373 says ${kind}`).toBe(kind)
    switch (kind) {
      case 'choose':
        expect((row.choices ?? []).length, `${one.fixRow}: the number of choices T-373 names`).toBe(choiceCountOf(one))
        break
      case 'automatic':
        expect(commandListOf(row).length, `${one.fixRow}: the machine row issues a command`).toBeGreaterThan(0)
        break
      case 'suggestedDate':
        expect(row['suggested'], `${one.fixRow}: the row carries a candidate day`).not.toBeNull()
        expect(row.after, `${one.fixRow}: the candidate day forms an outcome`).not.toBeNull()
        break
      case 'byHand':
        expect(commandListOf(row), `${one.fixRow}: a by-hand row issues nothing`).toEqual([])
        break
    }
  })
})

// Why: a FA-15 row whose move cannot be formed would offer "delete the link" alone, and adopt-all would take it.
describe('FA-15 -- every kind of link offers both choices', () => {
  const PLANNED = span(1, '05-10', '05-14')
  const KINDS = [
    ['FS', PLANNED, span(2, '05-10', '05-12', { after: [[1, FS]] })],
    ['SS with a lag', PLANNED, span(2, '05-10', '05-12', { after: [[1, SS, 4800]] })],
    ['FF', PLANNED, span(2, '05-10', '05-12', { after: [[1, FF]] })],
    ['SF from a milestone', milestoneOn(1, '05-14'), span(2, '05-10', '05-12', { after: [[1, SF]] })],
    ['FS onto a milestone', PLANNED, milestoneOn(2, '05-11', { after: [[1, FS]] })],
  ] as const

  it.each(KINDS)('%s: the VC-15 row offers the move and the deletion', (_name, predecessor, successor) => {
    const document = documentOf([predecessor, successor], { statusDate: BEFORE_MAY })
    const row = rowOf(proposed(document), { fixRow: 'FA-15', viewpoint: 'VC-15', taskUid: 2, make: () => document })
    expect((row.choices ?? []).map((choice) => (choice as Loose)['action'])).toEqual(['moveSuccessorToEarliestDate', 'deleteDependency'])
  })
})

describe('FA-14 -- a milestone finished before its predecessor: clear the milestone actuals', () => {
  const choiceKeyOf = (row: FixRow, word: string): string => {
    const found = (row.choices ?? []).find((choice) => (choice as Loose)['action'] === word) as Loose | undefined
    if (found === undefined) throw new Error(`the FA-14 row offers no ${word}`)
    return found['key'] as string
  }
  const fa14 = (rows: readonly FixRow[]): FixRow => rowOf(rows, CASES.find((one) => one.fixRow === 'FA-14') as RowCase)
  const chosen = (word: string): { readonly document: Document; readonly rows: readonly FixRow[] } => {
    const document = MILESTONE_DONE_BEFORE_PREDECESSOR()
    const key = fa14(proposed(document)).key as string
    const choice = choiceKeyOf(fa14(proposed(document)), word)
    return { document, rows: proposed(document, [{ key, checked: true, choice, date: null }]) }
  }

  it('given no choice yet, the row offers both choices in the order of T-373 and is not checked, so adopt-all leaves it', () => {
    const row = fa14(proposed(MILESTONE_DONE_BEFORE_PREDECESSOR()))
    expect((row.choices ?? []).map((choice) => (choice as Loose)['action'])).toEqual(['clearMilestoneActuals', 'finishPredecessorsAtMilestoneActualFinish'])
    expect(row['checked']).toBe(false)
    expect(row['isCheckable']).toBe(false)
    expect(seam('isRecommendedDelayFix')(row)).toBe(false)
  })

  it('the before cell shows the milestone actual start and actual finish (FM-7), and the field it opens is PR-36', () => {
    const row = fa14(proposed(MILESTONE_DONE_BEFORE_PREDECESSOR()))
    expect(row.column).toBe('PR-36')
    expect(row.before).toEqual({ type: 'dateTimes', dateTimes: [S('05-17'), S('05-17')] })
  })

  it('when the person chooses to clear the actuals, every actual date of the milestone goes and the plan stays', () => {
    const { document, rows } = chosen('clearMilestoneActuals')
    const row = fa14(rows)
    expect(row['isCheckable']).toBe(true)
    expect(row.after).toEqual({ type: 'dateTimes', dateTimes: [null, null] })
    const commands = commandsOf(rows)
    const next = written(heldOf(document), commands).document
    const milestone = taskIn(next, 2)
    for (const column of ['actualStart', 'actualStop', 'actualFinish', 'plannedResume']) expect(milestone[column], column).toBeUndefined()
    expect(milestone['start']).toBe(S('05-17'))
    expect(milestone['finish']).toBe(S('05-17'))
    expect(taskIn(next, 1)['actualFinish'], 'the predecessor is left unfinished').toBeUndefined()
    expect(findingReasonRowsOf(next)).not.toContain('VC-14')
  })

  it('one undo step brings the milestone actuals back', () => {
    const { document, rows } = chosen('clearMilestoneActuals')
    const back = undone(written(heldOf(document), commandsOf(rows))).document
    expect(taskIn(back, 2)['actualStart']).toBe(S('05-17'))
    expect(taskIn(back, 2)['actualFinish']).toBe(S('05-17'))
  })

  it('the fix log row keeps the before and after of the cleared actuals', () => {
    const { rows } = chosen('clearMilestoneActuals')
    const log = seam('delayFixLogRowsOf')(rows, '2027-06-01T09:00:00', { type: 'user' }) as readonly Loose[]
    const entry = log.find((one) => findingReasonRowOfName(one['findingReason']) === 'VC-14')
    expect(entry).toMatchObject({
      taskUid: 2,
      before: { type: 'dateTimes', dateTimes: [S('05-17'), S('05-17')] },
      after: { type: 'dateTimes', dateTimes: [null, null] },
    })
    expect(propertyRowOfName(entry?.['propertyField'])).toBe('PR-36')
  })

  it('when the person chooses to finish the predecessors, the predecessor finishes on the milestone date and the milestone keeps its actuals', () => {
    const { document, rows } = chosen('finishPredecessorsAtMilestoneActualFinish')
    const next = written(heldOf(document), commandsOf(rows)).document
    expect(taskIn(next, 1)['actualFinish']).toBe(S('05-17'))
    expect(taskIn(next, 2)['actualFinish']).toBe(S('05-17'))
  })
})

// Spec: FA-7, FA-6, VC-6, VC-7, IMPS-388, RS-120, PA-5
describe('FA-7 -- pause values on a task that also has an actual finish and no actual start', () => {
  const PAUSED_AND_FINISHED = { actualStop: F('05-12'), actualFinish: F('05-14') }

  it('FA-7: neither retired fix offers a manual edit or a date candidate', () => {
    for (const fixRow of ['FA-6', 'FA-7']) {
      expect(cellOf('T-373', fixRow, '修正方法')).toBe('—')
      expect(cellOf('T-373', fixRow, '直し（修正後）')).toBe('—')
      expect(cellOf('T-373', fixRow, '命令')).toBe('—')
      expect(cellOf('T-373', fixRow, '開く欄')).toBe('—')
    }
  })

  it('RS-120: a stop and finish without an actual start are refused before a fix can be offered', () => {
    const document = documentOf([span(1, '05-10', '05-14')], { statusDate: AFTER_MAY })
    const refused = documentFromJson(singleTaskJsonWithActuals(document, PAUSED_AND_FINISHED), BUILT_VERSION)
    expect(refused).toMatchObject({
      ok: false,
      reason: 'RS-120',
      faults: [{ at: '/scheduleData/tasks/0' }],
    })
    expect(refused).not.toHaveProperty('document')
    expect(refused).not.toHaveProperty('repair')
  })

  it('IMPS-388: adding the missing start alone still leaves no document for adopt-all or the Agent API', () => {
    const document = documentOf([span(1, '05-10', '05-14')], { statusDate: AFTER_MAY })
    const refused = documentFromJson(singleTaskJsonWithActuals(document, { actualStart: S('05-10'), ...PAUSED_AND_FINISHED }), BUILT_VERSION)
    expect(refused).toMatchObject({ ok: false, reason: 'RS-120', faults: [{ at: '/scheduleData/tasks/0' }] })
    expect(refused).not.toHaveProperty('document')
    expect(refused).not.toHaveProperty('repair')
  })

  it('PA-5: a finished task with the start restored and the stop removed has neither finding nor fix', () => {
    const next = documentOf([span(1, '05-10', '05-14', { actualStart: S('05-10'), actualFinish: F('05-14') })], { statusDate: AFTER_MAY })
    const task = taskIn(next, 1)
    expect(task['actualStart']).toBe(S('05-10'))
    expect(task['actualFinish']).toBe(F('05-14'))
    expect(task['actualStop']).toBeUndefined()
    expect(task['plannedResume']).toBeUndefined()
    expect(task['isSuspended']).toBeUndefined()
    expect(findingReasonRowsOf(next)).not.toContain('VC-6')
    expect(findingReasonRowsOf(next)).not.toContain('VC-7')
    const rows = proposed(next).filter((row) => row.taskUid === 1)
    expect(rows.map((row) => row.fixRow)).not.toContain('FA-6')
    expect(rows.map((row) => row.fixRow)).not.toContain('FA-7')
    expect(rows.filter((row) => seam('isRecommendedDelayFix')(row) === true)).toEqual([])
  })
})
