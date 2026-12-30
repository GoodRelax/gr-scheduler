// File: cr-949-w6-reopen-file-leaves-nothing-out.contract.test: CR-949 W6 -- reopenFile refuses an MSPDI it could open only by leaving a task or a link out, and names why (OP-22, MR-10).

import { describe, expect, it } from 'vitest'

import { mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import { UTF8, benchWithOpenedPlan, planDocument, type Loose, type ReopenBench } from './cr-947-stage'
import { settle } from './cr-610-file-flow-stage'

const BEFORE = '2027-01-08T17:00:00'
const AFTER = '2027-01-15T17:00:00'

/** @purity pure */
function addedTask(uid: number, name: string, extra: string): string {
  return [
    `<Task><UID>${String(uid)}</UID><ID>${String(uid)}</ID><Name>${name}</Name>`,
    `<OutlineNumber>${String(uid)}</OutlineNumber><OutlineLevel>1</OutlineLevel>`,
    '<Start>2027-01-04T08:00:00</Start><Finish>2027-01-08T17:00:00</Finish><Duration>PT40H0M0S</Duration>',
    `<Milestone>0</Milestone><Summary>0</Summary>${extra}</Task>`,
  ].join('')
}

/** @purity pure */
function changedFile(...tasks: string[]): Uint8Array {
  const text = mspdiFromDocument(planDocument(AFTER), '2026-12-20T09:00:00').text
  return UTF8.encode(text.replace('</Tasks>', `${tasks.join('')}</Tasks>`))
}

/** @purity non-pure */
function reopen(bench: ReopenBench): Promise<Loose> {
  const member = (bench.api as unknown as Loose)['reopenFile'] as () => Promise<Loose>
  return member.call(bench.api)
}

/** @purity non-pure */
async function refusalOf(changed: Uint8Array): Promise<Loose> {
  const bench = await benchWithOpenedPlan(UTF8.encode(mspdiFromDocument(planDocument(BEFORE), '2026-12-20T09:00:00').text), 'plan.xml')
  const before = bench.built.loop.document()
  bench.plan.set(changed)
  const outcome = await reopen(bench)
  await settle()
  expect(outcome['isAccepted']).toBe(false)
  expect(bench.built.loop.document()).toBe(before)
  return outcome['refusal'] as Loose
}

// Spec: OP-22, RS-50, RS-121, MR-10, MR-14, MR-15
describe('OP-22 9 -- reopenFile leaves out no task and no predecessor link', () => {
  it('Given an actual finish before the actual start, the reopen is refused as documentInvalid and names the task', async () => {
    const inverted = '<ActualStart>2027-01-06T08:00:00</ActualStart><ActualFinish>2027-01-05T17:00:00</ActualFinish>'
    const refusal = await refusalOf(changedFile(addedTask(2, 'Inverted', inverted)))
    expect(refusal['reason']).toBe('documentInvalid')
    expect(refusal['message']).toContain('Inverted')
    expect(refusal['message']).toContain('RS-50')
  })

  it('Given an actual start in 1900, the reopen is refused as documentInvalid and names the task', async () => {
    const refusal = await refusalOf(changedFile(addedTask(2, 'Old', '<ActualStart>1900-01-02T08:00:00</ActualStart>')))
    expect(refusal['reason']).toBe('documentInvalid')
    expect(refusal['message']).toContain('Old')
  })

  it('Given a predecessor link to a missing task, the reopen is refused as documentInvalid and names the link', async () => {
    const link = '<PredecessorLink><PredecessorUID>77</PredecessorUID><Type>1</Type></PredecessorLink>'
    const refusal = await refusalOf(changedFile(addedTask(2, 'Follower', link)))
    expect(refusal['reason']).toBe('documentInvalid')
    expect(refusal['message']).toContain('Follower <- UID 77')
    expect(refusal['message']).toContain('RS-121')
  })

  // Spec: IMPS-2320, RS-142, OPQ-91
  it('Given a row two depths below the row before it, the reopen is refused as documentInvalid and names the parent reference', async () => {
    const deep = addedTask(5, 'Deep', '').replace('<OutlineLevel>1</OutlineLevel>', '<OutlineLevel>3</OutlineLevel>')
    const refusal = await refusalOf(changedFile(deep))
    expect(refusal['reason']).toBe('documentInvalid')
    expect(refusal['message']).toContain('Deep -> no parent row')
    expect(refusal['message']).toContain('RS-142')
  })

  it('Given two tasks with one UID, the reopen is refused as documentInvalid with the duplicate key of IV-1', async () => {
    const refusal = await refusalOf(changedFile(addedTask(1, 'Twin', '')))
    expect(refusal['reason']).toBe('documentInvalid')
    expect(refusal['documentFaults']).toEqual([
      { jsonPointer: '/Project/Tasks/Task[uid=1]', reason: 'duplicateKey', message: 'duplicate Task UID 1' },
    ])
  })
})
