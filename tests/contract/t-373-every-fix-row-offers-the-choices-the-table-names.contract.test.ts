// File: t-373-every-fix-row-offers-the-choices-the-table-names.contract.test: T-373 spec-only cases: every fix row FA-1 to FA-26 reaches the proposal table with the fix type and the number of choices T-373 names, and FA-14 clears a milestone's actuals

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import {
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
      span(1, '05-10', '05-14', { actualStart: S('05-10'), percentComplete: 40 }),
      milestoneOn(2, '05-17', { actualStart: S('05-17'), actualFinish: S('05-17'), percentComplete: 100, after: [[1, FS]] }),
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
    fixRow: 'FA-5',
    viewpoint: 'VC-5',
    taskUid: 1,
    // Why: a GRS JSON read recounts percentComplete (FR-012), so VC-5 stands on a zero-length task only (T-310).
    make: () => documentOf([{ uid: 1, start: S('05-10'), finish: S('05-10'), actualFinish: F('05-10'), percentComplete: 100 }], { statusDate: AFTER_MAY }),
  },
  { fixRow: 'FA-6', viewpoint: 'VC-6', taskUid: 1, make: () => documentOf([span(1, '05-10', '05-14', { actualFinish: F('05-14'), percentComplete: 100 })], { statusDate: AFTER_MAY }) },
  { fixRow: 'FA-7', viewpoint: 'VC-7', taskUid: 1, make: () => documentOf([span(1, '05-10', '05-14', { stop: F('05-12') })], { statusDate: AFTER_MAY }) },
  {
    fixRow: 'FA-9',
    viewpoint: 'VC-9',
    taskUid: 1,
    make: () => documentOf([
      span(1, '05-10', '05-21', { actualStart: S('05-10'), actualFinish: F('05-21'), percentComplete: 100 }),
      span(2, '05-10', '05-14', { parent: 1, actualStart: S('05-10'), percentComplete: 40 }),
    ], { statusDate: AFTER_MAY }),
  },
  {
    fixRow: 'FA-10',
    viewpoint: 'VC-10',
    taskUid: 1,
    make: () => documentOf([
      span(1, '05-10', '05-21'),
      span(2, '05-10', '05-14', { parent: 1, actualStart: S('05-11'), actualFinish: F('05-14'), percentComplete: 100 }),
      span(3, '05-17', '05-21', { parent: 1, actualStart: S('05-17'), actualFinish: F('05-20'), percentComplete: 100 }),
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
      span(1, '05-10', '05-14', { actualStart: S('05-10'), percentComplete: 40 }),
      span(2, '05-17', '05-21', { actualStart: S('05-17'), actualFinish: F('05-21'), percentComplete: 100, after: [[1, FS]] }),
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
    make: () => documentOf([span(1, '05-10', '05-14'), span(2, '05-17', '05-21', { actualStart: S('05-17'), percentComplete: 20, after: [[1, FS]] })], { statusDate: '2027-05-18T00:00:00' }),
  },
  {
    fixRow: 'FA-19',
    viewpoint: 'VS-4',
    taskUid: 2,
    make: () => documentOf([
      span(1, '05-03', '05-07', { actualStart: S('05-03'), actualFinish: F('05-20'), percentComplete: 100 }),
      span(2, '05-10', '05-14', { actualStart: S('05-12'), actualFinish: F('05-14'), percentComplete: 100, after: [[1, FS]] }),
    ], { statusDate: AFTER_MAY }),
  },
  { fixRow: 'FA-20', viewpoint: 'VS-5', taskUid: 1, make: () => documentOf([span(1, '05-10', '05-14', { actualStart: S('06-05'), percentComplete: 10 })], { statusDate: '2027-05-31T17:00:00' }) },
  {
    fixRow: 'FA-21',
    viewpoint: 'VS-6',
    taskUid: 1,
    // Why: the parent's point is the day after its stop (05/27); the child's, with no vertex, is the status date (05/14).
    make: () => documentOf([span(1, '05-10', '05-28', { actualStart: S('05-10'), stop: F('05-26') }), span(2, '05-10', '05-28', { parent: 1 })], { statusDate: '2027-05-14T17:00:00' }),
  },
  { fixRow: 'FA-22', viewpoint: 'VO-1', taskUid: 1, make: () => documentOf([span(1, '05-10', '05-14')], { statusDate: AFTER_MAY }) },
  { fixRow: 'FA-23', viewpoint: 'VO-2', taskUid: 1, make: () => documentOf([span(1, '05-10', '05-14', { actualStart: S('05-10'), percentComplete: 50 })], { statusDate: AFTER_MAY }) },
  {
    fixRow: 'FA-24',
    viewpoint: 'VO-3',
    taskUid: 1,
    make: () => documentOf([
      span(1, '05-10', '05-14', { actualStart: S('05-10'), percentComplete: 50 }),
      span(2, '05-17', '05-21', { actualStart: S('05-28'), percentComplete: 30, after: [[1, FS]] }),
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
    make: () => documentOf([span(1, '05-10', '05-14', { actualStart: S('05-10'), actualFinish: F('05-14'), percentComplete: 100 }), milestoneOn(2, '05-17', { after: [[1, FS]] })], { statusDate: AFTER_MAY }),
  },
]

// Spec: T-373
const FIX_KIND_OF_WORD: Readonly<Record<string, FixRow['fixKind']>> = {
  機械: 'automatic',
  選ぶ: 'choose',
  日付の候補: 'suggestedDate',
  手で修正: 'byHand',
}

// Spec: FA-3, FA-7
// Why: FA-3 and FA-7 name their type by their content. The case of FA-3 has two lines of the same kind and lag, so the
// machine mends it; the case of FA-7 raises no VC-6, so the person chooses (BGQA98 question 1 a).
function fixKindOf(fixRow: string): FixRow['fixKind'] {
  const type = cellOf('T-373', fixRow, '修正方法').trim()
  if (fixRow === 'FA-3') return 'automatic'
  if (fixRow === 'FA-7') {
    expect(type, 'T-373 FA-7 names both types').toMatch(/VC-6.*選ぶ.*手で修正/)
    return 'choose'
  }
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

describe('T-373 -- the cases cover every fix row of the table', () => {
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
    for (const column of ['actualStart', 'stop', 'actualFinish', 'resume']) expect(milestone[column], column).toBeUndefined()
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

// Spec: FA-7, FA-6, VC-6, VC-7, IMPS-665
// Why: BGQA98 question 1 a -- with VC-6 standing too, "clear the pause values" would leave actualFinish without
// actualStart, which no T-019 state holds, and "mark as started" alone would count as recommended.
describe('FA-7 -- pause values on a task that also has an actual finish and no actual start', () => {
  const PAUSED_AND_FINISHED = (): Document =>
    documentOf([span(1, '05-10', '05-14', { stop: F('05-12'), actualFinish: F('05-14') })], { statusDate: AFTER_MAY })
  const FA_7: RowCase = { fixRow: 'FA-7', viewpoint: 'VC-7', taskUid: 1, make: PAUSED_AND_FINISHED }

  it('T-373 FA-7 makes the row by hand while VC-6 stands on the same task', () => {
    expect(cellOf('T-373', 'FA-7', '修正方法')).toMatch(/VC-6.*手で修正/)
  })

  it('given VC-6 and VC-7 on one task, the FA-7 row is by hand: no choice, no command, no box, and it opens PR-4', () => {
    const document = PAUSED_AND_FINISHED()
    expect(findingReasonRowsOf(document), 'the document premise').toEqual(expect.arrayContaining(['VC-6', 'VC-7']))
    const row = rowOf(proposed(document), FA_7)
    expect(row.fixKind).toBe('byHand')
    expect(row.choices ?? []).toEqual([])
    expect(commandListOf(row)).toEqual([])
    expect(row['isCheckable']).toBe(false)
    expect(row['manualEditTarget']).toEqual({ taskUid: 1, propertyField: 'actualStartField' })
    expect(row.before).toEqual({ type: 'dateTimes', dateTimes: [F('05-12'), null] })
  })

  it('adopt-all and the Agent API default take no row of the task: FA-7 is by hand and FA-6 is a date candidate', () => {
    const rows = proposed(PAUSED_AND_FINISHED()).filter((row) => row.taskUid === 1)
    expect(rows.filter((row) => seam('isRecommendedDelayFix')(row) === true)).toEqual([])
  })

  it('when the person checks the FA-6 row, the task finishes on its actual finish, the stop goes, and VC-6 and VC-7 are gone', () => {
    const document = PAUSED_AND_FINISHED()
    const key = rowOf(proposed(document), { fixRow: 'FA-6', viewpoint: 'VC-6', taskUid: 1, make: PAUSED_AND_FINISHED }).key as string
    const rows = proposed(document, [{ key, checked: true, choice: null, date: null }])
    const next = written(heldOf(document), commandsOf(rows)).document
    const task = taskIn(next, 1)
    expect(task['actualStart']).toBe(S('05-10'))
    expect(task['actualFinish']).toBe(F('05-14'))
    expect(task['stop']).toBeUndefined()
    expect(findingReasonRowsOf(next)).not.toEqual(expect.arrayContaining(['VC-6']))
    expect(findingReasonRowsOf(next)).not.toContain('VC-7')
  })
})
