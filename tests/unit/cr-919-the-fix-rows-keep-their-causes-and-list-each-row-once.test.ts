// File: cr-919-the-fix-rows-keep-their-causes-and-list-each-row-once.test: CR-919: the fix proposal rows over the CR-893 seeds -- causes read by the renamed keys, and each row listed once.

import { describe, expect, it } from 'vitest'

import { diagnoseDelay } from '../../src/entity/document-model/schedule/delay-diagnosis'
import { delayFixProposalRows } from '../../src/entity/document-model/schedule/delay-diagnosis-report-table'
import { proposeDelayFixes, type FixProposalRow } from '../../src/entity/document-model/schedule/delay-fixes'
import { workingCalendarOf } from '../../src/entity/document-model/schedule/working-calendar'
import { seededDocument } from '../fixtures/delay-diagnosis-documents'

// Why: the CR-893 seeds whose rows share a key and name that key as their cause; each one overflowed the stack (Verifier P-1).
const SEEDS_WITH_SELF_CAUSED_ROWS: readonly number[] = [
  893000, 893001, 893004, 893015, 893018, 893023, 893024, 893031, 893034, 893035, 893041, 893044, 893045, 893046, 893047,
  893049, 893053, 893055, 893056, 893058, 893059, 893060, 893061, 893065, 893072, 893074, 893075, 893082, 893085, 893086,
  893096, 893098, 893099, 893102, 893106, 893107, 893108, 893109, 893111, 893112, 893114, 893116, 893121, 893128, 893129,
  893134, 893143, 893144, 893145, 893148, 893150, 893153, 893156, 893159, 893160, 893162, 893164, 893165, 893167, 893168,
  893170, 893172, 893174, 893176, 893177, 893184, 893187, 893189, 893191, 893193, 893194, 893195, 893198,
]

const SEED_WITH_A_CHILD_CAUSE = 893125

const proposalsOf = (seed: number): { readonly rows: readonly FixProposalRow[]; readonly schedule: ReturnType<typeof seededDocument>['scheduleData'] } => {
  const document = seededDocument(seed)
  const report = diagnoseDelay(document, workingCalendarOf(document.scheduleData))
  return { rows: proposeDelayFixes(document, report, []), schedule: document.scheduleData }
}

// Spec: IMPS-645, IMPS-674
describe('CR-919 -- a chain row names its cause by the childTaskUids of its finding (Verifier H-2)', () => {
  it(`seed ${SEED_WITH_A_CHILD_CAUSE}: the finished-children row is raised by the milestone of Task 8, not by Task 2 itself`, () => {
    const chained = proposalsOf(SEED_WITH_A_CHILD_CAUSE).rows.find((one) => one.key === 'childrenFinishedParentUnfinished:2:actualFinishField:-')
    expect(chained?.causedBy).toBe('milestoneAchievedWithoutActualFinish:8:actualDateField:-')
  })
})

// Spec: T-374, IMPS-645, IMPS-683
describe('CR-919 T-374 -- every fix proposal row is listed once (Verifier P-1)', () => {
  it('premise: 73 of the 200 CR-893 seeds hold rows that share a key and name it as their cause', () => {
    expect(SEEDS_WITH_SELF_CAUSED_ROWS).toHaveLength(73)
  })

  it.each(SEEDS_WITH_SELF_CAUSED_ROWS)('seed %i: the rows come back in order, each one once', (seed) => {
    const { rows, schedule } = proposalsOf(seed)
    const keys = rows.map((one) => one.key)
    expect(rows.some((one) => one.causedBy !== null && keys.filter((key) => key === one.causedBy).length > 1), 'premise').toBe(true)
    const ordered = delayFixProposalRows(rows, schedule)
    expect(ordered).toHaveLength(rows.length)
    expect(new Set(ordered).size).toBe(rows.length)
  })

  it('a loop of causes with no root still lists both rows, and a chain row stays under its cause', () => {
    const [first] = proposalsOf(SEEDS_WITH_SELF_CAUSED_ROWS[0] ?? 0).rows
    if (first === undefined) throw new Error('premise: the seed proposes a row')
    const a = { ...first, key: 'a', causedBy: 'b' }
    const b = { ...first, key: 'b', causedBy: 'a' }
    const root = { ...first, key: 'root', causedBy: null }
    const chain = { ...first, key: 'chain', causedBy: 'root' }
    const ordered = delayFixProposalRows([a, chain, b, root], { tasks: [] } as never).map((one) => one.key)
    expect(ordered.slice(0, 2)).toEqual(['root', 'chain'])
    expect([...ordered].sort()).toEqual(['a', 'b', 'chain', 'root'])
  })
})
