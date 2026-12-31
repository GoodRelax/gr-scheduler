// File: cr-949-w6-reopen-file-leaves-nothing-out.contract.test: CR-949 W6 -- reopenFile refuses an MSPDI it could open only by leaving a task out, and leaves out a reference only on removesMissingReferences (OP-22, MR-10, IMPS-2320).

import { describe, expect, it } from 'vitest'

import { mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import { UTF8, benchWithOpenedPlan, planDocument, type Loose, type ReopenBench } from './cr-947-stage'
import { settle } from './cr-610-file-flow-stage'

const BEFORE = '2027-01-08T17:00:00'
const MISSING_LINK = '<PredecessorLink><PredecessorUID>77</PredecessorUID><Type>1</Type></PredecessorLink>'
const AFTER = '2027-01-15T17:00:00'
// Why: every specification row ID and table number has this shape (AV-3).
const SPEC_ID = /\b(?!UTF-)[A-Z]{1,4}-\d+[a-z]?\b/

const INVERTED = '<ActualStart>2027-01-06T08:00:00</ActualStart><ActualFinish>2027-01-05T17:00:00</ActualFinish>'
const DATES_TEXT = 'GRS did not reopen the file: GRS cannot use the dates of 1 task(s): Inverted. Ask the person to correct the dates in the file.'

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
function reopen(bench: ReopenBench, removesMissingReferences?: boolean): Promise<Loose> {
  const member = (bench.api as unknown as Loose)['reopenFile'] as (...args: unknown[]) => Promise<Loose>
  return removesMissingReferences === undefined ? member.call(bench.api) : member.call(bench.api, undefined, undefined, undefined, removesMissingReferences)
}

/** @purity non-pure */
async function benchOn(changed: Uint8Array): Promise<ReopenBench> {
  const bench = await benchWithOpenedPlan(UTF8.encode(mspdiFromDocument(planDocument(BEFORE), '2026-12-20T09:00:00').text), 'plan.xml')
  bench.plan.set(changed)
  return bench
}

/** @purity non-pure */
async function refusalOf(changed: Uint8Array, removesMissingReferences?: boolean): Promise<Loose> {
  const bench = await benchOn(changed)
  const before = bench.built.loop.document()
  const outcome = await reopen(bench, removesMissingReferences)
  await settle()
  expect(outcome['isAccepted']).toBe(false)
  expect(bench.built.loop.document()).toBe(before)
  return outcome['refusal'] as Loose
}

// Spec: OP-22, RS-50, RS-121, MR-10, MR-14, MR-15, AV-3
describe('OP-22 9 -- reopenFile leaves out no task, and a reference only on removesMissingReferences', () => {
  it('Given an actual finish before the actual start, the reopen is refused as documentInvalid and names the task', async () => {
    const refusal = await refusalOf(changedFile(addedTask(2, 'Inverted', INVERTED)))
    expect(refusal['reason']).toBe('documentInvalid')
    expect(refusal['message']).toBe(DATES_TEXT)
    expect(refusal['message']).not.toMatch(SPEC_ID)
  })

  it('Given an actual start in 1900, the reopen is refused as documentInvalid and names the task', async () => {
    const refusal = await refusalOf(changedFile(addedTask(2, 'Old', '<ActualStart>1900-01-02T08:00:00</ActualStart>')))
    expect(refusal['reason']).toBe('documentInvalid')
    expect(refusal['message']).toContain('Old')
  })

  // Spec: IMPS-2320, SCN-520
  it('SCN-520: with no removesMissingReferences, a link to a missing task is refused as importNotApplied, missingReferenceChoiceNeeded', async () => {
    const refusal = await refusalOf(changedFile(addedTask(2, 'Follower', MISSING_LINK)))
    expect(refusal['reason']).toBe('importNotApplied')
    expect(refusal['cause']).toBe('missingReferenceChoiceNeeded')
    expect(refusal['message']).toContain('tasks refer to tasks that are not in the file: Follower <- UID 77')
    expect(refusal['message'], 'AV-3: the message holds no row ID of the specification').not.toMatch(SPEC_ID)
  })

  // Spec: IMPS-2320
  it('removesMissingReferences false refuses the reopen as documentInvalid', async () => {
    const refusal = await refusalOf(changedFile(addedTask(2, 'Follower', MISSING_LINK)), false)
    expect(refusal['reason']).toBe('documentInvalid')
    expect(refusal['cause']).toBeUndefined()
  })

  // Spec: IMPS-2320, MR-18, RS-121, SCN-530
  it('SCN-530: removesMissingReferences true reopens without the link, lists it under RS-121, and asks no QN-30', async () => {
    const bench = await benchOn(changedFile(addedTask(2, 'Follower', MISSING_LINK)))
    const outcome = await reopen(bench, true)
    await settle()
    expect(outcome['isAccepted']).toBe(true)
    const follower = bench.built.loop.document().scheduleData.tasks?.find((task) => task.uid === 2)
    expect(follower?.predecessorLinks ?? []).toEqual([])
    expect(bench.built.last().confirmation?.question).not.toBe('QN-30')
    await bench.built.repaint()
    const modal = bench.built.last().openModal as { readonly reportLines?: readonly { readonly reason: string; readonly names: readonly (string | null)[] }[] } | null
    expect(modal?.reportLines?.find((line) => line.reason === 'RS-121')?.names).toEqual(['Follower（先行の UID 77）'])
  })

  // Spec: IMPS-2320, RS-142
  it('Given a row two depths below the row before it, the reopen names the parent reference and waits for removesMissingReferences', async () => {
    const deep = addedTask(5, 'Deep', '').replace('<OutlineLevel>1</OutlineLevel>', '<OutlineLevel>3</OutlineLevel>')
    const refusal = await refusalOf(changedFile(deep))
    expect(refusal['cause']).toBe('missingReferenceChoiceNeeded')
    expect(refusal['message']).toContain('tasks refer to tasks that are not in the file: Deep -> no parent row')
    expect(refusal['message'], 'AV-3: the message holds no row ID of the specification').not.toMatch(SPEC_ID)
  })

  // Why: the person corrects the file first, so the references are asked about on the next reopen.
  it('Given unusable dates and a predecessor link to a missing task, the reopen tells the dates', async () => {
    const refusal = await refusalOf(changedFile(addedTask(2, 'Inverted', INVERTED), addedTask(3, 'Follower', MISSING_LINK)))
    expect(refusal['reason']).toBe('documentInvalid')
    expect(refusal['message']).toBe(DATES_TEXT)
  })

  it('Given two tasks with one UID, the reopen is refused as documentInvalid with the duplicate key of IV-1', async () => {
    const refusal = await refusalOf(changedFile(addedTask(1, 'Twin', '')))
    expect(refusal['reason']).toBe('documentInvalid')
    expect(refusal['documentFaults']).toEqual([
      { jsonPointer: '/Project/Tasks/Task[uid=1]', reason: 'duplicateKey', message: 'duplicate Task UID 1' },
    ])
  })
})
