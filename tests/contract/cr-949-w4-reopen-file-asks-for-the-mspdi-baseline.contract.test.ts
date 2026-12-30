// File: cr-949-w4-reopen-file-asks-for-the-mspdi-baseline.contract.test: CR-949 W4 -- reopenFile on an MSPDI with Baseline 0 needs appliesMspdiBaseline (OP-22, BGQA137 Q8).

import { describe, expect, it } from 'vitest'

import { mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { UTF8, benchWithOpenedPlan, planDocument, type Loose, type ReopenBench } from './cr-947-stage'
import { settle } from './cr-610-file-flow-stage'

const BEFORE = '2027-01-08T17:00:00'
const AFTER = '2027-01-15T17:00:00'

// Spec: MR-16
/** @purity pure */
function withBaselineZero(document: Document): Document {
  const task = document.scheduleData.tasks?.[0]
  if (task === undefined) throw new Error('the plan holds no Task')
  const baselineTasks = [{ uid: task.uid, name: task.name, start: task.start, finish: BEFORE, milestone: false }]
  return { ...document, scheduleData: { ...document.scheduleData, baselineTasks } } as Document
}

/** @purity pure */
function xmlOf(document: Document): Uint8Array {
  return UTF8.encode(mspdiFromDocument(document, '2026-12-20T09:00:00').text)
}

/** @purity non-pure */
function reopenWith(bench: ReopenBench, ...args: unknown[]): Promise<Loose> {
  const member = (bench.api as unknown as Loose)['reopenFile'] as (...given: unknown[]) => Promise<Loose>
  return member.call(bench.api, ...args)
}

/** @purity non-pure */
async function benchWithBaselineOnDisk(): Promise<ReopenBench> {
  const bench = await benchWithOpenedPlan(xmlOf(planDocument(BEFORE)), 'plan.xml')
  const changed = xmlOf(withBaselineZero(planDocument(AFTER)))
  expect(new TextDecoder().decode(changed), 'premise: the changed file holds Baseline 0').toContain('<Baseline>')
  bench.plan.set(changed)
  return bench
}

/** @purity pure */
function baselineCount(bench: ReopenBench): number {
  return bench.built.loop.document().scheduleData.baselineTasks?.length ?? 0
}

// Spec: OP-22, OP-4, AM-38
describe('OP-22 / OP-4 -- reopenFile on an MSPDI with Baseline 0', () => {
  it('with appliesMspdiBaseline left out, it refuses with importNotApplied and the cause mspdiBaselineChoiceNeeded', async () => {
    const bench = await benchWithBaselineOnDisk()
    const before = bench.built.loop.document()
    const outcome = await reopenWith(bench)
    await settle()
    expect(outcome['isAccepted']).toBe(false)
    expect(outcome['refusal']['reason']).toBe('importNotApplied')
    expect(outcome['refusal']['cause']).toBe('mspdiBaselineChoiceNeeded')
    expect(bench.built.loop.document()).toBe(before)
  })

  it('with appliesMspdiBaseline true, it replaces and keeps the baseline', async () => {
    const bench = await benchWithBaselineOnDisk()
    const outcome = await reopenWith(bench, undefined, undefined, true)
    await settle()
    expect(outcome['isAccepted']).toBe(true)
    expect(baselineCount(bench)).toBe(1)
    expect(bench.built.loop.document().scheduleData.tasks?.[0]?.finish).toBe(AFTER)
  })

  it('with appliesMspdiBaseline false, it replaces and drops the baseline', async () => {
    const bench = await benchWithBaselineOnDisk()
    const outcome = await reopenWith(bench, undefined, undefined, false)
    await settle()
    expect(outcome['isAccepted']).toBe(true)
    expect(baselineCount(bench)).toBe(0)
    expect(bench.built.loop.document().scheduleData.tasks?.[0]?.finish).toBe(AFTER)
  })

  it('an MSPDI without Baseline 0 reopens with appliesMspdiBaseline left out', async () => {
    const bench = await benchWithOpenedPlan(xmlOf(planDocument(BEFORE)), 'plan.xml')
    bench.plan.set(xmlOf(planDocument(AFTER)))
    const outcome = await reopenWith(bench)
    await settle()
    expect(outcome['isAccepted']).toBe(true)
  })

  it('a value of appliesMspdiBaseline that is not a boolean is refused as malformedRequest', async () => {
    const bench = await benchWithBaselineOnDisk()
    const outcome = await reopenWith(bench, undefined, undefined, 'yes')
    expect(outcome['isAccepted']).toBe(false)
    expect(outcome['refusal']['reason']).toBe('malformedRequest')
  })
})
