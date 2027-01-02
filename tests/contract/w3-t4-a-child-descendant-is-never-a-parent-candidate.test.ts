// File: w3-t4-a-child-descendant-is-never-a-parent-candidate.test: W3 tester 4: FR-135 with table T-318 IP-4 -- the candidates that get a numbered frame never include the child's own descendants.

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import * as scheduleEntry from '../../src/entity/document-model/schedule/schedule'
import { taskGroupDocument, taskOf } from '../unit/cr-541-stage'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'
import { REQUIREMENTS } from './cr-610-file-flow-stage'

const FR_135_NO_DESCENDANT =
  '`GRS` は、番号の枠を付ける候補から、子の配下を除くこと。'
const IP_4_NO_DESCENDANT = '`GRS` は、`IP-4` に子の配下を並べないこと。'

// Why: two bars above that both enclose the child leave its parent undecided (IP-3), so the frames are numbered.
const ABOVE_ONE = 1
const CHILD = 2
const ABOVE_TWO = 3
const GRANDCHILD = 4
const GREAT_GRANDCHILD = 5

type Candidates = (document: Document, taskUid: number) => readonly number[]

// Spec: PI-1, IP-4
/** @purity pure */
function candidatesOf(document: Document, taskUid: number): readonly number[] {
  const seam = (scheduleEntry as unknown as { parentCandidatesOf?: Candidates }).parentCandidatesOf
  if (typeof seam !== 'function') throw new Error('the Schedule entry publishes no parentCandidatesOf')
  return seam(document, taskUid)
}

const TOP = '00000000-0000-4000-8000-0000000000a1'
const BELOW = '00000000-0000-4000-8000-0000000000a2'

// Spec: IP-1, IP-4
/** @purity pure */
function familyDocument(descendantsAbove: boolean): Document {
  const draft = taskGroupDocument([
    { id: TOP, parentId: null },
    { id: BELOW, parentId: TOP },
  ])
  const schedule = draft['scheduleData']
  const above = new Set(descendantsAbove ? [ABOVE_ONE, ABOVE_TWO, GRANDCHILD, GREAT_GRANDCHILD] : [ABOVE_ONE, ABOVE_TWO])
  const rowOf = (uid: number): string => (above.has(uid) ? TOP : BELOW)
  const placed = (uid: number, part: Record<string, unknown>): Record<string, unknown> =>
    taskOf(uid, { ...part, grs: { taskGroupId: rowOf(uid) } })
  const wide = { start: '2026-04-01T08:00:00', finish: '2026-04-30T17:00:00' }
  schedule.tasks = [
    placed(ABOVE_ONE, wide),
    placed(CHILD, { start: '2026-04-06T08:00:00', finish: '2026-04-10T17:00:00' }),
    placed(ABOVE_TWO, wide),
    placed(GRANDCHILD, { ...wide, parentTaskUid: CHILD, siblingIndex: 0 }),
    placed(GREAT_GRANDCHILD, { start: '2026-04-07T08:00:00', finish: '2026-04-08T17:00:00', parentTaskUid: GRANDCHILD, siblingIndex: 0 }),
  ]
  schedule.highestIssuedUid = 100
  const read = documentFromJson(JSON.stringify(grsJsonFileOf(draft)))
  if (!read.ok) throw new Error(`the bench document is not GRS JSON: ${JSON.stringify(read.faults)}`)
  return read.document
}

describe('FR-135 -- the manuscript these cases are driven by', () => {
  it.each([FR_135_NO_DESCENDANT, IP_4_NO_DESCENDANT])('01-04 still says: %s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

describe(`FR-135 -- ${FR_135_NO_DESCENDANT}`, () => {
  it('the control: with the descendants on the child task group, both enclosing bars above are numbered', () => {
    expect([...candidatesOf(familyDocument(false), CHILD)].sort()).toEqual([ABOVE_ONE, ABOVE_TWO])
  })

  // Spec: IMPS-1405
  it("a grandchild and a great-grandchild drawn on the task group above, enclosing the child, are not among its candidates", () => {
    const found = candidatesOf(familyDocument(true), CHILD)
    expect(found, IP_4_NO_DESCENDANT).toContain(ABOVE_ONE)
    expect(found, IP_4_NO_DESCENDANT).toContain(ABOVE_TWO)
    expect(found, FR_135_NO_DESCENDANT).not.toContain(GRANDCHILD)
    expect(found, FR_135_NO_DESCENDANT).not.toContain(GREAT_GRANDCHILD)
  })
})
