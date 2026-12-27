// File: uf-310-write-back-to-wbs-master.test: Unit test: UF-310 write-back-to-wbs-master (UC-023, CP-65, PI-65).

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import { holdsWorkValues } from '../../src/use-case/write-back-to-wbs-master/write-back-to-wbs-master'

const documentOf = (tasks: readonly unknown[] | undefined): Document =>
  ({ scheduleData: tasks === undefined ? {} : { tasks } }) as unknown as Document

// Spec: CP-65, EX-3, FR-057
describe('UF-310 -- a document holds work values when one of its tasks carries the Work column it was imported with', () => {
  it('answers true when one task of several carries Work', () => {
    const tasks = [{ uid: 1, grs: {} }, { uid: 2, grs: { passthrough: { Work: 'PT16H0M0S' } } }]
    expect(holdsWorkValues(documentOf(tasks))).toBe(true)
  })

  it('answers false when the tasks carry other columns but no Work', () => {
    const tasks = [{ uid: 1, grs: { passthrough: { Cost: '100' } } }, { uid: 2, grs: {} }]
    expect(holdsWorkValues(documentOf(tasks))).toBe(false)
  })

  it('answers false for a document with no tasks', () => {
    expect(holdsWorkValues(documentOf(undefined))).toBe(false)
    expect(holdsWorkValues(documentOf([]))).toBe(false)
  })
})
