// File: t-386-assignee-editing-rows.test: Table T-386 (FR-008): what an assignee edit may change, and what it leaves, read from docs/spec only (Agent API on the shell bench).

import { afterEach, describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { shell, taskGroupDocument, TEMPLATE, type ShellBench } from './cr-541-stage'

const benches: ShellBench[] = []
afterEach(() => {
  for (const one of benches.splice(0)) one.restore()
})

// Spec: AT-85, AT-86, AT-87, AT-88, AT-89
const person = (uid: number, name: string): Record<string, unknown> => ({ uid, name, type: 1, isCostResource: false })
const seat = (uid: number, taskUid: number, resourceUid: number): Record<string, unknown> => ({ uid, taskUid, resourceUid })

// Why: MSPDI's Resource/Type (AT-87) is 0 for a material resource and 1 for a work resource.
const WORK_RESOURCE = 1

const benchOf = (schedule: Record<string, unknown>) => {
  const built = shell(taskGroupDocument([{ id: 'g1', parentId: null }, { id: 'g2', parentId: null }], {}, schedule))
  benches.push(built)
  const api = installAgentApi({ ...built.loop.agentApiSeams(), writerName: 't-386', schemaVersion: TEMPLATE.grsJsonVersion } as never)
  const write = (...commands: Record<string, unknown>[]): { isAccepted: boolean; createdUids?: number[] } =>
    api.applyCommands({ expectedStamp: api.readStamp(), commands } as never) as never
  const data = () => built.loop.document().scheduleData as unknown as { resources?: Record<string, unknown>[]; assignments?: Record<string, unknown>[] }
  return { built, write, data }
}

describe('T-386 -- what an assignee edit may change', () => {
  // Spec: IMPS-193, IMPS-194
  it('IMPS-193 / IMPS-194: the name and the assignments are written; the kind, the cost flag and the calendar are refused and stay', () => {
    const { write, data } = benchOf({ resources: [person(41, 'Anna')] })
    expect(write({ type: 'editResource', resourceUid: 41, set: { name: 'Anna B' } }).isAccepted, 'IMPS-193: the name').toBe(true)
    expect(write({ type: 'createAssignment', taskUid: 1, resourceUid: 41 }).isAccepted, 'IMPS-193: the assignment target').toBe(true)
    expect(write({ type: 'deleteAssignment', taskUid: 1, resourceUid: 41 }).isAccepted).toBe(true)
    const before = JSON.stringify(data().resources)
    for (const set of [{ type: 0 }, { isCostResource: true }, { calendarUid: 1 }]) {
      expect(write({ type: 'editResource', resourceUid: 41, set }).isAccepted, `IMPS-194: ${JSON.stringify(set)}`).toBe(false)
    }
    expect(JSON.stringify(data().resources), 'IMPS-194: nothing of the resource moved').toBe(before)
    expect(data().resources?.[0]).toMatchObject({ name: 'Anna B', type: 1, isCostResource: false })
  })
})

describe('T-386 -- what an assignee edit leaves', () => {
  // Spec: IMPS-196
  it('IMPS-196: releasing the assignment keeps the assignee', () => {
    const { write, data } = benchOf({ resources: [person(41, 'Anna')], assignments: [seat(91, 1, 41)] })
    expect(write({ type: 'deleteAssignment', taskUid: 1, resourceUid: 41 }).isAccepted).toBe(true)
    expect(data().assignments ?? [], 'premise: the assignment went').toEqual([])
    expect((data().resources ?? []).map((one) => one['uid'])).toEqual([41])
  })

  // Spec: IMPS-197
  it('IMPS-197: an assignee no assignment points at any more is not deleted on its own -- not when its Task goes, not on later edits', () => {
    const { built, write, data } = benchOf({ resources: [person(41, 'Anna'), person(42, 'Boris')], assignments: [seat(91, 1, 41), seat(92, 2, 42)] })
    expect(write({ type: 'deleteTask', taskUid: 1 }).isAccepted).toBe(true)
    expect((data().assignments ?? []).map((one) => one['resourceUid']), 'premise: CD-1 took the assignment of Task 1').toEqual([42])
    expect(write({ type: 'editTask', taskUid: 2, set: { name: 'Integration test' } }).isAccepted).toBe(true)
    expect((data().resources ?? []).map((one) => one['uid']).sort()).toEqual([41, 42])
    expect(built.notifications(), 'nothing is told about Anna').toEqual([])
  })

  // Spec: IMPS-199
  it('IMPS-199: a new assignee is made a work resource', () => {
    const { write, data } = benchOf({})
    const made = write({ type: 'createResource', name: 'Newcomer' })
    expect(made.isAccepted).toBe(true)
    const created = (data().resources ?? []).find((one) => one['name'] === 'Newcomer')
    expect(created?.['type']).toBe(WORK_RESOURCE)
    expect(created?.['isCostResource'], 'a cost resource is not a work resource either').not.toBe(true)
  })
})
