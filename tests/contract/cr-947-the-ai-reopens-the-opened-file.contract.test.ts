// File: cr-947-the-ai-reopens-the-opened-file.contract.test: CR-947 spec-only tests: the Agent API reopens the file the person opened -- reopenFile (AM-38, AV-44, OP-22, OP-23), SCN-220 to SCN-237, SCN-260 and SCN-261.

import { describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import { keyOfRow, settle, shellStage } from './cr-610-file-flow-stage'
import {
  benchWithOpenedPlan,
  notificationsOf,
  planBytes,
  planDocument,
  reopen,
  renameTask,
  taskOf,
  UTF8,
  type Loose,
  type ReopenBench,
} from './cr-947-stage'

const BEFORE = '2027-01-08T17:00:00'
const AFTER = '2027-01-11T17:00:00'
const OUTSIDE_STAMP = '2026-12-27T10:00:00Z'

// Why: what a refusal must leave as it was (OP-22 (11)): the document, the unsaved edits, the save target, and the screen.
interface Kept {
  readonly document: string
  readonly isUnsaved: boolean
  readonly notifications: readonly string[]
  readonly confirmation: unknown
}

/** @purity semi-pure-mutable */
const keptOf = (bench: ReopenBench): Kept => ({
  document: JSON.stringify(bench.built.loop.document()),
  isUnsaved: bench.built.loop.hasUnsavedEdits(),
  notifications: notificationsOf(bench.built),
  confirmation: bench.built.last().confirmation,
})

/** @purity non-pure */
async function expectNothingChanged(bench: ReopenBench, before: Kept): Promise<void> {
  await bench.built.repaint()
  expect(keptOf(bench)).toEqual(before)
}

// Why: the save target stays the opened file -- Ctrl+S writes it without the save chooser (OP-22 (12), FR-060).
/** @purity non-pure */
async function expectCtrlSWritesThePlan(bench: ReopenBench): Promise<void> {
  const chooser = bench.built.browser.saveQuestions()
  const written = bench.plan.writes.length
  await bench.built.save()
  expect(bench.built.last().confirmation, 'Ctrl+S asks nothing').toBeNull()
  expect(bench.built.browser.saveQuestions(), 'Ctrl+S opens no save chooser').toBe(chooser)
  expect(bench.plan.writes.length, 'Ctrl+S wrote plan.json').toBe(written + 1)
}

/** @purity semi-pure-mutable */
const settingsOf = (bench: ReopenBench): Loose => (bench.built.loop.document().documentSettings ?? {}) as Loose

/** @purity pure */
const refusalReasonOf = (outcome: Loose): unknown => (outcome['isAccepted'] === false ? outcome['refusal']?.reason : `accepted: ${JSON.stringify(outcome)}`)

// Spec: OP-22, AV-44, AM-38
describe('SCN-220 -- the page reads again the file another program changed, at the AI agent\'s request', () => {
  it('replaces the document without a question, answers the stamp the file holds and the file name, and Ctrl+S still writes plan.json', async () => {
    const bench = await benchWithOpenedPlan()
    bench.plan.set(planBytes(AFTER, OUTSIDE_STAMP))
    const outcome = await reopen(bench)
    await settle()
    expect(outcome).toEqual({ isAccepted: true, stamp: planDocument(AFTER, OUTSIDE_STAMP).documentStamp, openedFileName: 'plan.json' })
    expect(taskOf(bench)['finish']).toBe(AFTER)
    expect(bench.built.last().confirmation).toBeNull()
    expect(bench.built.last().openModal).toBeNull()
    await expectCtrlSWritesThePlan(bench)
  })
})

// Spec: OP-22
describe('SCN-221 -- with unsaved edits GRS refuses the reopen and keeps the edits', () => {
  it('answers unsavedEditsExist and changes nothing, with no question and no notification', async () => {
    const bench = await benchWithOpenedPlan()
    bench.plan.set(planBytes(AFTER, OUTSIDE_STAMP))
    await renameTask(bench, 'Task 1 b')
    const before = keptOf(bench)
    const outcome = await reopen(bench)
    expect(refusalReasonOf(outcome)).toBe('unsavedEditsExist')
    expect(outcome['refusal']['stamp']).toEqual(bench.api.readStamp())
    expect(taskOf(bench)['name']).toBe('Task 1 b')
    await expectNothingChanged(bench, before)
  })
})

// Spec: OP-22, OP-23
describe('SCN-222 -- after the person agrees in the chat, GRS discards the unsaved edits and reads again', () => {
  it('a call with the stamp of the refusal and canDiscardUnsavedEdits true replaces, though the person scrolled after answering', async () => {
    const bench = await benchWithOpenedPlan()
    bench.plan.set(planBytes(AFTER, OUTSIDE_STAMP))
    await renameTask(bench, 'Task 1 b')
    const refused = await reopen(bench)
    expect(refusalReasonOf(refused)).toBe('unsavedEditsExist')
    const sent = bench.api.applyCommands({ expectedStamp: bench.api.readStamp(), commands: [{ type: 'editDocumentSettings', set: { dayWidthPx: 31 } }] as never }) as unknown as Loose
    expect(sent['isAccepted'], 'precondition: the view write landed').toBe(true)
    const outcome = await reopen(bench, true, refused['refusal']['stamp'])
    await settle()
    expect(outcome['isAccepted']).toBe(true)
    expect(taskOf(bench)['finish']).toBe(AFTER)
    expect(taskOf(bench)['name']).toBe('Task 1')
    expect(bench.built.last().confirmation).toBeNull()
  })
})

// Spec: OP-22
describe('SCN-223 -- an edit added after the person answered is not discarded', () => {
  it('answers unsavedEditsExist again and keeps both edits', async () => {
    const bench = await benchWithOpenedPlan()
    bench.plan.set(planBytes(AFTER, OUTSIDE_STAMP))
    await renameTask(bench, 'Task 1 b')
    const refused = await reopen(bench)
    await renameTask(bench, 'Task 1 c')
    const before = keptOf(bench)
    const outcome = await reopen(bench, true, refused['refusal']['stamp'])
    expect(refusalReasonOf(outcome)).toBe('unsavedEditsExist')
    expect(taskOf(bench)['name']).toBe('Task 1 c')
    await expectNothingChanged(bench, before)
  })

  it('a stale stamp is never answered with staleStamp, which would let the AI discard without asking (OP-22 (6))', async () => {
    const bench = await benchWithOpenedPlan()
    await renameTask(bench, 'Task 1 b')
    const outcome = await reopen(bench, true, { ...bench.api.readStamp(), documentUpdatedAt: '2001-01-01T00:00:00Z' })
    expect(refusalReasonOf(outcome)).toBe('unsavedEditsExist')
  })
})

// Spec: OP-22, AV-4
describe('SCN-224 -- a call that says discard but carries no stamp is refused', () => {
  it('answers malformedRequest and changes nothing', async () => {
    const bench = await benchWithOpenedPlan()
    await renameTask(bench, 'Task 1 b')
    const before = keptOf(bench)
    const outcome = await reopen(bench, true)
    expect(refusalReasonOf(outcome)).toBe('malformedRequest')
    await expectNothingChanged(bench, before)
  })
})

// Spec: OP-22
describe('SCN-225 -- an edit made while GRS reads the file stops the replace', () => {
  it('answers unsavedEditsExist and keeps the edit', async () => {
    const bench = await benchWithOpenedPlan()
    bench.plan.set(planBytes(AFTER, OUTSIDE_STAMP))
    const release = bench.plan.gateNextRead()
    const asked = reopen(bench)
    await settle()
    await renameTask(bench, 'Task 1 b')
    release()
    const outcome = await asked
    expect(refusalReasonOf(outcome)).toBe('unsavedEditsExist')
    expect(taskOf(bench)['name']).toBe('Task 1 b')
    expect(taskOf(bench)['finish']).toBe(BEFORE)
  })
})

// Spec: OP-22
describe('SCN-226 to SCN-228, SCN-230 -- a file GRS cannot read whole is never shown', () => {
  it('SCN-226: a file written partway is refused as openedFileUnreadable; once written to the end, the next call reads it', async () => {
    const bench = await benchWithOpenedPlan()
    const whole = planBytes(AFTER, OUTSIDE_STAMP)
    bench.plan.set(whole.slice(0, Math.floor(whole.byteLength / 2)))
    const before = keptOf(bench)
    expect(refusalReasonOf(await reopen(bench))).toBe('openedFileUnreadable')
    await expectNothingChanged(bench, before)
    bench.plan.set(whole)
    expect((await reopen(bench))['isAccepted']).toBe(true)
    expect(taskOf(bench)['finish']).toBe(AFTER)
  })

  it('SCN-227: an empty file is refused as openedFileUnreadable', async () => {
    const bench = await benchWithOpenedPlan()
    bench.plan.set(new Uint8Array(0))
    const before = keptOf(bench)
    expect(refusalReasonOf(await reopen(bench))).toBe('openedFileUnreadable')
    await expectNothingChanged(bench, before)
  })

  it('SCN-228: a file with an FR-382 broken spot is refused as openedFileUnreadable, with no FR-382 question', async () => {
    const bench = await benchWithOpenedPlan()
    const broken = JSON.parse(new TextDecoder().decode(planBytes(AFTER, OUTSIDE_STAMP))) as Loose
    broken['scheduleData'].tasks[0].grs.style.fillColor = 'not a colour'
    bench.plan.set(UTF8.encode(JSON.stringify(broken)))
    const before = keptOf(bench)
    expect(refusalReasonOf(await reopen(bench))).toBe('openedFileUnreadable')
    expect(taskOf(bench)['name']).toBe('Task 1')
    await expectNothingChanged(bench, before)
  })

  it('SCN-230: a file moved away is refused as openedFileUnreadable', async () => {
    const bench = await benchWithOpenedPlan()
    bench.plan.remove()
    const before = keptOf(bench)
    expect(refusalReasonOf(await reopen(bench))).toBe('openedFileUnreadable')
    await expectNothingChanged(bench, before)
  })

  it('a file not UTF-8 is refused as openedFileUnreadable (OP-22 (8))', async () => {
    const bench = await benchWithOpenedPlan()
    bench.plan.set(new Uint8Array([0x7b, 0xff, 0xfe, 0x7d]))
    expect(refusalReasonOf(await reopen(bench))).toBe('openedFileUnreadable')
  })
})

// Spec: OP-22, IV-14
describe('SCN-229 -- a task with an unusable date is not left out to open the file', () => {
  it('answers documentInvalid and keeps the task on the screen', async () => {
    const bench = await benchWithOpenedPlan()
    const invalid = JSON.parse(new TextDecoder().decode(planBytes(AFTER, OUTSIDE_STAMP))) as Loose
    invalid['scheduleData'].tasks[0].start = '2027-02-30T08:00:00'
    bench.plan.set(UTF8.encode(JSON.stringify(invalid)))
    const before = keptOf(bench)
    const outcome = await reopen(bench)
    expect(refusalReasonOf(outcome)).toBe('documentInvalid')
    expect(taskOf(bench)['name']).toBe('Task 1')
    await expectNothingChanged(bench, before)
  })
})

// Spec: OP-22, FR-060
describe('SCN-231 and SCN-232 -- a file replaced by a rename is read, and the stamp tells another document apart', () => {
  it('SCN-231: the content written under another name and renamed over plan.json is read, and Ctrl+S writes plan.json', async () => {
    const bench = await benchWithOpenedPlan()
    bench.plan.set(planBytes(AFTER, OUTSIDE_STAMP))
    expect((await reopen(bench))['isAccepted']).toBe(true)
    expect(taskOf(bench)['finish']).toBe(AFTER)
    await expectCtrlSWritesThePlan(bench)
  })

  it('SCN-232: plan.json now holding another project answers that document\'s stamp, not the one the AI wrote', async () => {
    const bench = await benchWithOpenedPlan()
    const other = '2026-11-01T00:00:00Z'
    bench.plan.set(planBytes(AFTER, other, 'Another project task'))
    const outcome = await reopen(bench)
    expect(outcome['stamp']).toEqual(planDocument(AFTER, other).documentStamp)
    expect(outcome['stamp']).not.toEqual(planDocument(AFTER, OUTSIDE_STAMP).documentStamp)
  })
})

// Spec: OP-22
describe('SCN-233 -- with no opened file GRS refuses', () => {
  it('a document begun with New is refused as noOpenedFile', async () => {
    const bench = await benchWithOpenedPlan()
    const fresh = await shellStage()
    const api = installAgentApi({ ...fresh.loop.agentApiSeams(), writerName: 'cr-947 tester', schemaVersion: '1.0.0' } as never)
    const before = keptOf({ ...bench, built: fresh, api })
    const outcome = await reopen({ ...bench, built: fresh, api })
    expect(refusalReasonOf(outcome)).toBe('noOpenedFile')
    await expectNothingChanged({ ...bench, built: fresh, api }, before)
  })
})

// Spec: OP-22, AG-9
describe('SCN-234 -- during the person\'s gesture or another open or save, GRS does not reopen', () => {
  it('during a drag the reopen is refused as dragInProgress', async () => {
    const bench = await benchWithOpenedPlan()
    const seams = bench.built.loop.agentApiSeams() as unknown as Loose
    const api = installAgentApi({
      ...seams,
      source: { readSnapshot: () => ({ ...seams['source'].readSnapshot(), isGestureInFlight: true }) },
      writerName: 'cr-947 tester',
      schemaVersion: '1.0.0',
    } as never)
    expect(refusalReasonOf(await reopen({ ...bench, api }))).toBe('dragInProgress')
  })

  it('while Ctrl+S is writing the reopen is refused as importNotApplied, and the save still writes plan.json', async () => {
    const bench = await benchWithOpenedPlan()
    await renameTask(bench, 'Task 1 b')
    const release = bench.plan.gateNextWrite()
    bench.built.loop.receiveInput(keyOfRow('SK-11'))
    await settle()
    const outcome = await reopen(bench, true, bench.api.readStamp())
    expect(refusalReasonOf(outcome)).toBe('importNotApplied')
    release()
    await bench.built.repaint()
    expect(new TextDecoder().decode(bench.plan.bytes())).toContain('Task 1 b')
  })
})

// Spec: OP-22, RS-64
describe('SCN-235 -- a file of a format too new is not shown', () => {
  it('answers grsJsonVersionTooNew and changes nothing', async () => {
    const bench = await benchWithOpenedPlan()
    const newer = JSON.parse(new TextDecoder().decode(planBytes(AFTER, OUTSIDE_STAMP))) as Loose
    newer['grsJsonVersion'] = '999.0.0'
    bench.plan.set(UTF8.encode(JSON.stringify(newer)))
    const before = keptOf(bench)
    expect(refusalReasonOf(await reopen(bench))).toBe('grsJsonVersionTooNew')
    await expectNothingChanged(bench, before)
  })
})

// Spec: OP-22, IMPS-1057
describe('SCN-236 -- an unexpected failure before the replace is answered as a refusal value', () => {
  it('answers importNotApplied, throws nothing and changes nothing', async () => {
    const bench = await benchWithOpenedPlan()
    bench.plan.set(planBytes(AFTER, OUTSIDE_STAMP))
    const seams = bench.built.loop.agentApiSeams() as unknown as Loose
    const api = installAgentApi({
      ...seams,
      reopenOpenedFile: () => Promise.reject(new TypeError('an unexpected fault')),
      writerName: 'cr-947 tester',
      schemaVersion: '1.0.0',
    } as never)
    const before = keptOf(bench)
    const outcome = await reopen({ ...bench, api })
    expect(refusalReasonOf(outcome)).toBe('importNotApplied')
    await expectNothingChanged(bench, before)
  })
})

// Spec: OP-23
describe('SCN-237 and SCN-260 -- the view the person set is kept across the reopen', () => {
  it('SCN-237: the day width and the place are kept, and the next reopen is not refused as unsavedEditsExist', async () => {
    const bench = await benchWithOpenedPlan()
    const sent = bench.api.applyCommands({ expectedStamp: bench.api.readStamp(), commands: [{ type: 'editDocumentSettings', set: { dayWidthPx: 31 } }] as never }) as unknown as Loose
    expect(sent['isAccepted'], 'precondition: the view write landed').toBe(true)
    await settle()
    const place = settingsOf(bench).scrollPosition
    bench.plan.set(planBytes(AFTER, OUTSIDE_STAMP))
    expect((await reopen(bench))['isAccepted']).toBe(true)
    await settle()
    expect(taskOf(bench)['finish']).toBe(AFTER)
    expect(settingsOf(bench).dayWidthPx).toBe(31)
    expect(settingsOf(bench).scrollPosition).toEqual(place)
    bench.plan.set(planBytes('2027-01-12T17:00:00', '2026-12-27T11:00:00Z'))
    expect((await reopen(bench))['isAccepted']).toBe(true)
    expect(taskOf(bench)['finish']).toBe('2027-01-12T17:00:00')
  })

  it('SCN-260: the time-of-day switch and the task group panel width are kept', async () => {
    const bench = await benchWithOpenedPlan()
    const shown = settingsOf(bench).isTimeOfDayVisible
    const sent = bench.api.applyCommands({
      expectedStamp: bench.api.readStamp(),
      commands: [{ type: 'editDocumentSettings', set: { isTimeOfDayVisible: !shown, taskGroupPanelWidthPx: 333 } }] as never,
    }) as unknown as Loose
    expect(sent['isAccepted'], 'precondition: the view write landed').toBe(true)
    bench.plan.set(planBytes(AFTER, OUTSIDE_STAMP))
    expect((await reopen(bench))['isAccepted']).toBe(true)
    await settle()
    expect(taskOf(bench)['finish']).toBe(AFTER)
    expect(settingsOf(bench).isTimeOfDayVisible).toBe(!shown)
    expect(settingsOf(bench).taskGroupPanelWidthPx).toBe(333)
  })
})

// Spec: OP-22
describe('SCN-261 -- an MSPDI file read again answers the time GRS read it', () => {
  it('replaces with the changed plan.xml, and the stamp is the read time, the name plan.xml', async () => {
    const xml = (finish: string): Uint8Array => UTF8.encode(mspdiFromDocument(planDocument(finish), '2026-12-20T09:00:00').text)
    const bench = await benchWithOpenedPlan(xml(BEFORE), 'plan.xml')
    bench.plan.set(xml(AFTER))
    const stampBefore = bench.api.readStamp()
    const from = Date.now()
    const outcome = await reopen(bench)
    const to = Date.now()
    await settle()
    expect(outcome['isAccepted']).toBe(true)
    expect(outcome['openedFileName']).toBe('plan.xml')
    expect(taskOf(bench)['finish']).toBe(AFTER)
    const readAt = Date.parse(outcome['stamp']['documentUpdatedAt'])
    expect(readAt).toBeGreaterThanOrEqual(Math.floor(from / 1000) * 1000)
    // Why: a read in the same second as the stamp held moves one second on, so two reads never share a stamp (SK-21 does the same).
    expect(readAt).toBeLessThanOrEqual(to + 1000)
    expect(outcome['stamp']).not.toEqual(stampBefore)
  })
})
