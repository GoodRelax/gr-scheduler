// File: t-373-date-candidate-and-by-hand-rows.contract.test: T-373 spec-only cases: the date-candidate rows FA-13, FA-18, the by-hand row FA-17 of the delay fix proposals, and the retired FA-5 and FA-6

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import {
  FINISH_OF,
  FS,
  START_OF,
  documentOf,
  findingReasonRowsOf,
  oneRow,
  proposed,
  type FixRow,
  type TaskSpec,
} from './cr-731-stage'
import { specTable, unbroken } from './spec-table'

const AFTER_MAY = '2027-06-01T00:00:00'
const SS = 3

const span = (uid: number, from: string, to: string, extra: Partial<TaskSpec> = {}): TaskSpec => ({
  uid,
  start: START_OF(`2027-${from}`),
  finish: FINISH_OF(`2027-${to}`),
  ...extra,
})

// Why: VC-5 and VC-6 stood on a finish without a start; table T-019 (PA-1 .. PA-5) now refuses that document as a whole
// (RS-120, IMPS-388), so the bench cannot lay it down and the fix rows FA-5 and FA-6 are retired.
const finishedWithoutStart = (actualFinishDay: string): Document =>
  documentOf([span(1, '05-10', '05-14', { actualFinish: FINISH_OF(actualFinishDay) })], {
    statusDate: AFTER_MAY,
  })

const zeroLengthFinishedWithoutStart = (actualFinishDay: string): Document =>
  documentOf(
    [
      {
        uid: 1,
        start: START_OF('2027-05-10'),
        finish: START_OF('2027-05-10'),
        actualFinish: FINISH_OF(actualFinishDay),
      },
    ],
    { statusDate: AFTER_MAY },
  )

const successorDoneBeforePredecessor = (predecessorFrom: string, linkType: number): Document =>
  documentOf(
    [
      span(1, predecessorFrom, '05-28'),
      span(2, '05-17', '05-21', {
        actualStart: START_OF('2027-05-18'),
        actualFinish: FINISH_OF('2027-05-21'),
        after: [[1, linkType]],
      }),
    ],
    { statusDate: AFTER_MAY },
  )

const successorStartedFirst = (predecessorFrom: string): Document =>
  documentOf(
    [
      span(1, predecessorFrom, '05-28'),
      span(2, '05-17', '05-21', { actualStart: START_OF('2027-05-18'), after: [[1, FS]] }),
    ],
    { statusDate: '2027-05-20T00:00:00' },
  )

const dayOfValue = (value: unknown): string | null => {
  const text = (value as { dateTime?: unknown } | null)?.dateTime
  return typeof text === 'string' ? text.slice(0, 10) : null
}

function placementOf(row: FixRow): Record<string, unknown> {
  const commands = row['commands'] as readonly Record<string, unknown>[]
  expect(commands, `the ${row.fixRow} row places one progress status`).toHaveLength(1)
  return commands[0] as Record<string, unknown>
}

const dayIn = (placement: Record<string, unknown>, field: string): string | null => {
  const value = placement[field]
  return typeof value === 'string' ? value.slice(0, 10) : null
}

// Spec: FA-5, FA-6, VC-5, VC-6, PA-5, RS-120, IMPS-388
describe('FA-5 / FA-6 -- retired by CR-949: a finish without a start never reaches the diagnosis', () => {
  it.each(['FA-5', 'FA-6'])('%s reads as a retired row of table T-373', (fixRow) => {
    expect(unbroken(specTable('T-373').rows.find((one) => one.id === fixRow)?.cells.join(' | ') ?? '')).toContain('（欠番 —— CR-949 で消した')
  })

  it.each(['VC-5', 'VC-6'])('%s reads as a retired row of table T-310', (retiredRow) => {
    expect(unbroken(specTable('T-310').rows.find((one) => one.id === retiredRow)?.cells.join(' | ') ?? '')).toContain('（欠番 —— CR-949 で消した')
  })

  it.each([
    ['a task with a planned span', () => finishedWithoutStart('2027-05-14')],
    ['a zero-length task', () => zeroLengthFinishedWithoutStart('2027-05-07')],
  ])('%s holding actualFinish without actualStart is refused by table T-019', (_name, laid) => {
    expect(laid).toThrow(/matches no row of table T-019/)
  })
})

describe('FA-13 -- VC-13: the binding end of the predecessor is raised on the day of the bound end', () => {
  // Spec: FA-13
  it('FS: the predecessor gets actualFinish on the successor actualStart day, and actualStart on its start', () => {
    const document = successorDoneBeforePredecessor('05-10', FS)
    expect(findingReasonRowsOf(document)).toContain('VC-13')
    const row = oneRow(proposed(document), 'VC-13', 2)
    expect(row.fixRow).toBe('FA-13')
    expect(row.fixKind).toBe('suggestedDate')
    expect(dayOfValue(row.after)).toBe('2027-05-18')
    expect(row['manualEditTargetRow']).toEqual({ taskUid: 1, field: 'PR-6' })
    const placement = placementOf(row)
    expect(placement['taskUid']).toBe(1)
    expect(dayIn(placement, 'actualFinish')).toBe('2027-05-18')
    expect(dayIn(placement, 'actualStart')).toBe('2027-05-10')
  })

  // Spec: FA-13
  it('FS with the predecessor start after the candidate: actualStart is the candidate day', () => {
    const placement = placementOf(oneRow(proposed(successorDoneBeforePredecessor('05-20', FS)), 'VC-13', 2))
    expect(dayIn(placement, 'actualFinish')).toBe('2027-05-18')
    expect(dayIn(placement, 'actualStart')).toBe('2027-05-18')
  })
})

describe('FA-17 -- VS-2: a milestone with a child is mended by hand on the child', () => {
  // Spec: FA-17
  it('the row is by hand, carries no command and opens PR-15 of the child', () => {
    const document = documentOf(
      [span(1, '05-10', '05-10', { milestone: true }), span(2, '05-10', '05-14', { parent: 1 })],
      { statusDate: '2027-05-01T00:00:00' },
    )
    const row = oneRow(proposed(document), 'VS-2', 1)
    expect(row.fixRow).toBe('FA-17')
    expect(row.fixKind).toBe('byHand')
    expect(row['commands']).toEqual([])
    expect(row['isCheckable']).toBe(false)
    expect(row['manualEditTargetRow']).toEqual({ taskUid: 2, field: 'PR-15' })
  })
})

describe('FA-18 -- VS-3: the predecessor actualStart, the successor actualStart or the earlier start', () => {
  // Spec: FA-18
  it('predecessor start before the successor actualStart: the candidate is the predecessor start', () => {
    const row = oneRow(proposed(successorStartedFirst('05-10')), 'VS-3', 2)
    expect(row.fixRow).toBe('FA-18')
    expect(row.fixKind).toBe('suggestedDate')
    expect(dayOfValue(row.after)).toBe('2027-05-10')
    expect(row['manualEditTargetRow']).toEqual({ taskUid: 1, field: 'PR-4' })
    expect(placementOf(row)['taskUid']).toBe(1)
  })

  // Spec: FA-18
  it('predecessor start after the successor actualStart: the candidate is the successor actualStart', () => {
    const row = oneRow(proposed(successorStartedFirst('05-20')), 'VS-3', 2)
    expect(dayOfValue(row.after)).toBe('2027-05-18')
    expect(dayIn(placementOf(row), 'actualStart')).toBe('2027-05-18')
  })
})

describe('FA-13 -- SS binds the start: the predecessor actualStart on the successor actualStart day', () => {
  // Spec: FA-13
  it('SS: the placement starts the predecessor on 05/18 and does not finish it', () => {
    const document = successorDoneBeforePredecessor('05-20', SS)
    expect(findingReasonRowsOf(document)).toContain('VC-13')
    const row = oneRow(proposed(document), 'VC-13', 2)
    expect(row['manualEditTargetRow']).toEqual({ taskUid: 1, field: 'PR-4' })
    const placement = placementOf(row)
    expect(dayIn(placement, 'actualStart')).toBe('2027-05-18')
    expect(placement['actualFinish']).toBeUndefined()
  })
})
