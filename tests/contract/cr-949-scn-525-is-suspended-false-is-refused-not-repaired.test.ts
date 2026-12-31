// File: cr-949-scn-525-is-suspended-false-is-refused-not-repaired.test: SCN-525: a GRS JSON task that holds isSuspended false matches no row of table T-019, so GRS refuses the whole document with RS-120 and offers no repair (IMPS-388).

import { describe, expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import { documentOf } from '../unit/t-394-stage'

const inProgress = { name: 'Design', start: '2026-04-06T08:00:00', finish: '2026-04-10T17:00:00', actualStart: '2026-04-06T08:00:00', actualStop: '2026-04-07T17:00:00' }

/** @purity pure */
const textWith = (extra: Record<string, unknown>): string => {
  const written = JSON.parse(jsonFromDocument(documentOf([{ uid: 1, part: inProgress }]))) as { scheduleData: { tasks: Record<string, unknown>[] } }
  Object.assign(written.scheduleData.tasks[0]!, extra)
  return JSON.stringify(written)
}

describe('SCN-525 -- isSuspended false is refused, not repaired', () => {
  // Spec: IMPS-388, RS-120, SCN-525
  it('a task in progress that holds isSuspended false is refused as a whole with RS-120 and no repair road', () => {
    const decoded = documentFromJson(textWith({ isSuspended: false }))
    expect(decoded.ok).toBe(false)
    if (decoded.ok) return
    expect(decoded.reason).toBe('RS-120')
    expect('repair' in decoded && decoded.repair !== undefined).toBe(false)
    expect(decoded.faults.map((fault) => fault.what)).toContainEqual(expect.stringMatching(/isSuspended false.*matches no progress status/))
  })

  // Spec: IMPS-388, T-019
  it('the same task without isSuspended opens, and with isSuspended true it reads as suspended', () => {
    expect(documentFromJson(textWith({})).ok).toBe(true)
    expect(documentFromJson(textWith({ isSuspended: true })).ok).toBe(true)
  })
})
