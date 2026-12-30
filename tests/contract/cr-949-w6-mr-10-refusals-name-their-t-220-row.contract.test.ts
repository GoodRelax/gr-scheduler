// File: cr-949-w6-mr-10-refusals-name-their-t-220-row.contract.test: CR-949 W6 -- an MSPDI refused by MR-10 or MR-15 is told by its table T-220 row, IV-1 or IV-2, not by RS-15 alone (SCN-285).

import { describe, expect, it } from 'vitest'

import { mspdiTask, mspdiText } from '../unit/cr-646-stage'
import { OPEN_CHOOSER, UTF8, shellStage } from './cr-610-file-flow-stage'

const START = '2027-01-04T08:00:00'
const FINISH = '2027-01-08T17:00:00'

/** @purity non-pure */
async function reasonsTold(tasks: string): Promise<{ readonly reasons: readonly string[]; readonly isUnchanged: boolean }> {
  const built = await shellStage()
  const before = built.loop.document()
  await built.open(built.file('master.xml', UTF8.encode(mspdiText({ tasks }))))
  const reasons = built.last().notifications.flatMap((one) => one.raisedNotifications.map((raised) => raised.reason))
  return { reasons, isUnchanged: built.loop.document() === before }
}

// Spec: MR-10, MR-15, SCN-285, FR-076, IV-1, IV-2
describe('MR-10 -- the refusal of a task structure tells its T-220 row', () => {
  // Spec: IMPS-2320, QN-30
  // Why: BGQA143 Q4-2 turned this case from an IV-2 refusal into the QN-30 question; cr-949-b14 follows the answers.
  it('SCN-285: a child whose parent lacks a planned start is not refused; QN-30 asks, and the document stays until the answer', async () => {
    const parent = mspdiTask(1, START, FINISH).replace(`<Start>${START}</Start>`, '').replace('<Summary>0</Summary>', '<Summary>1</Summary>')
    const child = mspdiTask(2, START, FINISH).replace('<OutlineNumber>2</OutlineNumber><OutlineLevel>1</OutlineLevel>', '<OutlineNumber>1.1</OutlineNumber><OutlineLevel>2</OutlineLevel>')
    const built = await shellStage()
    const before = built.loop.document()
    await built.open(built.file('master.xml', UTF8.encode(mspdiText({ tasks: parent + child }))))
    const reasons = built.last().notifications.flatMap((one) => one.raisedNotifications.map((raised) => raised.reason))
    expect(reasons).not.toContain('IV-2')
    expect(reasons).not.toContain('RS-15')
    await built.press(OPEN_CHOOSER(), 'IC-71')
    if (built.last().confirmation?.question === 'QN-5') await built.answer('proceed')
    expect(built.last().confirmation?.question).toBe('QN-30')
    expect(built.loop.document()).toBe(before)
  })

  it('two tasks with one UID are refused with IV-1, and the document stays', async () => {
    const told = await reasonsTold(mspdiTask(1, START, FINISH) + mspdiTask(1, START, FINISH))
    expect(told.reasons).toContain('IV-1')
    expect(told.reasons).not.toContain('RS-15')
    expect(told.isUnchanged).toBe(true)
  })

  // Spec: MR-10, RS-140, SCN-529
  // Why: BGQA143 Q4-1 gave the ring its own reason, so RS-15 no longer stands in for it.
  it('a ring of predecessor links is told by RS-140, not RS-15', async () => {
    const link = (uid: number): string => `<PredecessorLink><PredecessorUID>${String(uid)}</PredecessorUID><Type>1</Type></PredecessorLink>`
    const told = await reasonsTold(mspdiTask(1, START, FINISH, link(2)) + mspdiTask(2, START, FINISH, link(1)))
    expect(told.reasons).toEqual(['RS-140'])
    expect(told.isUnchanged).toBe(true)
  })
})
