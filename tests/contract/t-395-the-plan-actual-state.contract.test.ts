// File: t-395-the-plan-actual-state.contract.test: T-395: the plan/actual state keeps to the five states of table T-019 -- a GRS JSON shape outside the table is refused (RS-120), no "cancelled", no "late".

import { describe, expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import { progressStatus, type Task } from '../../src/entity/document-model/schedule/schedule'
import { documentOf } from '../unit/t-394-stage'
import { specTable } from './spec-table'

const day = (dayOfMonth: number): string => `2026-04-${String(dayOfMonth).padStart(2, '0')}T17:00:00`

const taskWith = (actual: Record<string, unknown>, plan: { start: string; finish: string } = { start: day(6), finish: day(10) }): Task =>
  ({ uid: 1, name: 'Basic design', milestone: false, siblingIndex: 0, ...plan, ...actual, grs: {} }) as unknown as Task

// Spec: T-019
const STATE_COUNT = specTable('T-019').rows.length

describe('T-395 -- the five states', () => {
  // Spec: IMPS-388
  // Why: CR-949 turned this case round: a finish holds actualStart and actualFinish alone (PA-5), so a stop and a resume day
  // left beside the finish match no row of table T-019, and GRS JSON refuses the whole document (RS-120).
  it('a task finished after a stop with a resume day left behind is refused as a whole; the finish alone is read and judged finished', () => {
    const shape = { actualStart: day(6), actualStop: day(7), plannedResume: day(8), isSuspended: true, actualFinish: day(10) }
    expect(() => documentOf([{ uid: 1, part: { name: 'Basic design', start: day(6), finish: day(10), ...shape } }])).toThrow(/matches no progress status/)
    const finished = { actualStart: day(6), actualFinish: day(10) }
    const document = documentOf([{ uid: 1, part: { name: 'Basic design', start: day(6), finish: day(10), ...finished } }])
    const held = (document.scheduleData.tasks ?? [])[0]!
    expect(documentFromJson(jsonFromDocument(document)).ok).toBe(true)
    expect(progressStatus(held)).toBe('finished')
  })

  // Spec: IMPS-389
  it('every combination of the actual fields lands in one of the five states, and a stop with no resume day is the suspended-undecided state', () => {
    expect(STATE_COUNT, 'premise: table T-019 holds five states').toBe(5)
    const seen = new Set<string>()
    for (const actualStart of [undefined, day(6)])
      for (const actualFinish of [undefined, day(9)])
        for (const actualStop of [undefined, day(7)])
          for (const plannedResume of [undefined, day(8)])
            for (const isSuspended of [undefined, true]) {
              const fields = Object.fromEntries(
                Object.entries({ actualStart, actualFinish, actualStop, plannedResume, isSuspended }).filter(([, v]) => v !== undefined),
              )
              seen.add(progressStatus(taskWith(fields)))
            }
    expect(seen.size).toBe(STATE_COUNT)
    expect(progressStatus(taskWith({ actualStart: day(6), actualStop: day(7), isSuspended: true }))).toBe('suspendedWithoutResumeDate')
    expect([...seen].filter((one) => /cancel|abort|drop/i.test(one))).toEqual([])
  })

  // Spec: IMPS-390
  it('a task far behind its plan is in the same state as one well ahead of it: lateness is no state', () => {
    const actual = { actualStart: day(6), actualStop: day(7) }
    const late = progressStatus(taskWith(actual, { start: '2026-01-05T08:00:00', finish: '2026-01-09T17:00:00' }))
    const early = progressStatus(taskWith(actual, { start: '2026-12-07T08:00:00', finish: '2026-12-11T17:00:00' }))
    expect(late).toBe(early)
    expect(late).toBe('inProgress')
    expect(late).not.toMatch(/late|delay/i)
  })
})
