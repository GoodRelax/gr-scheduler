// File: w3-t4-a-same-day-finish-to-start-is-no-contradiction.test: W3 tester 4: FR-131 table T-310 VC-15 -- the finish day counted inclusive (ND-3) is not a one-day gap a Finish-to-Start link must leave.

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import * as scheduleEntry from '../../src/entity/document-model/schedule/schedule'
import { taskGroupDocument, taskOf } from '../unit/cr-541-stage'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'
import { REQUIREMENTS } from './cr-610-file-flow-stage'
import { ROW_OF_FINDING } from './cr-919-rows-of-names'

const VC_15_NOT_ND_3 = '`GRS` は、`ND-3` の「終了日はその日を含む」を、FS の 1 日の差に数えないこと。'
const VC_15_SAME_DAY = '同じ瞬間は反せず、1 分でも前なら反する'
const VC_15_FS = 'FS: 後続の `start` ≥ 先行の `finish` ＋ `linkLag`'

// Spec: AT-46
const FS = 1

type Diagnose = (document: Document, calendar: unknown) => unknown

// Spec: PI-1, AM-19
/** @purity pure */
function findingReasonRowsOf(document: Document): readonly string[] {
  const seam = (scheduleEntry as unknown as { diagnoseDelay?: Diagnose }).diagnoseDelay
  if (typeof seam !== 'function') throw new Error('the Schedule entry publishes no diagnoseDelay')
  const report = seam(document, scheduleEntry.workingCalendarOf(document.scheduleData))
  const rows: string[] = []
  const seen = new Set<unknown>()
  const visit = (node: unknown): void => {
    if (typeof node === 'string' && Object.hasOwn(ROW_OF_FINDING, node)) rows.push(ROW_OF_FINDING[node] as string)
    if (node === null || typeof node !== 'object' || seen.has(node)) return
    seen.add(node)
    const inside = node instanceof Map ? [...node.keys(), ...node.values()] : node instanceof Set ? [...node] : Object.values(node)
    for (const one of inside) visit(one)
  }
  visit(report)
  return rows
}

const PREDECESSOR = 1
const SUCCESSOR = 2
const GROUP_ONE = '00000000-0000-4000-8000-000000000001'
const GROUP_TWO = '00000000-0000-4000-8000-000000000002'

// Spec: VC-15
// Why: the predecessor runs 6 to 8 April and the successor is linked to it Finish-to-Start with lag 0.
/** @purity pure */
function linkedDocument(successorStart: string, successorFinish: string): Document {
  const draft = taskGroupDocument([
    { id: GROUP_ONE, parentId: null },
    { id: GROUP_TWO, parentId: null },
  ])
  draft['scheduleData'].project.statusDate = '2026-04-01T08:00:00'
  draft['scheduleData'].tasks[0] = taskOf(PREDECESSOR, {
    start: '2026-04-06T08:00:00',
    finish: '2026-04-08T17:00:00',
    grs: { taskGroupId: GROUP_ONE },
  })
  draft['scheduleData'].tasks[1] = taskOf(SUCCESSOR, {
    start: successorStart,
    finish: successorFinish,
    grs: { taskGroupId: GROUP_TWO },
    predecessorLinks: [{ predecessorUid: PREDECESSOR, type: FS, linkLag: 0, lagFormat: 7 }],
  })
  const read = documentFromJson(JSON.stringify(grsJsonFileOf(draft)))
  if (!read.ok) throw new Error(`the bench document is not GRS JSON: ${JSON.stringify(read.faults)}`)
  return read.document
}

describe('VC-15 -- the manuscript these cases are driven by', () => {
  it.each([VC_15_NOT_ND_3, VC_15_SAME_DAY, VC_15_FS])('01-04 still says: %s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

// Why: CR-710 compares instants in every document (FR-054, CR-710 section 11 question 9): the same instant holds, the same day earlier breaks.
describe(`VC-15 -- ${VC_15_NOT_ND_3}`, () => {
  it('a successor that starts at the moment its predecessor finishes, on that day, is not a contradiction', () => {
    const rows = findingReasonRowsOf(linkedDocument('2026-04-08T17:00:00', '2026-04-10T17:00:00'))
    expect(rows, `${VC_15_NOT_ND_3} -- ${VC_15_SAME_DAY}`).not.toContain('VC-15')
  })

  it('a successor that starts the next working morning is not a contradiction (no one-day gap is asked)', () => {
    const rows = findingReasonRowsOf(linkedDocument('2026-04-09T08:00:00', '2026-04-10T17:00:00'))
    expect(rows, VC_15_NOT_ND_3).not.toContain('VC-15')
  })

  it('a successor that starts at 08:00 on the day its predecessor finishes at 17:00 is VC-15', () => {
    const rows = findingReasonRowsOf(linkedDocument('2026-04-08T08:00:00', '2026-04-10T17:00:00'))
    expect(rows, VC_15_SAME_DAY).toContain('VC-15')
  })

  it('the control: a successor that starts the day before its predecessor finishes is VC-15', () => {
    const rows = findingReasonRowsOf(linkedDocument('2026-04-07T08:00:00', '2026-04-10T17:00:00'))
    expect(rows, VC_15_FS).toContain('VC-15')
  })
})
