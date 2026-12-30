// File: cr-954-an-opened-mspdi-file-takes-a-new-time.contract.test: CR-954: the page stamps an opened MSPDI file with the time of reading, and never repeats a time it already holds (AT-172, IMPS-1067, IMPS-2260).

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { jsonFromDocument, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'

const NOW = '2026-12-30T10:00:00Z'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(NOW) })
  // Why: IMPS-2260 counts the times the page wrote since it started, so each case starts a page of its own.
  vi.resetModules()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

// Why: a GRS JSON file whose stamp carries the named time becomes the open document; an MSPDI file, which carries no stamp, is opened over it.
/** @purity non-pure */
async function mspdiOpenedOver(heldAt: string): Promise<Document | null> {
  const { documentOf, FINISH, openedStage, standInFile, START } = await import('./codex-uat-stage')
  const { mspdiText } = await import('./codex-uat-codec-stage')
  const stage = await openedStage('B.json')
  const held: Document = {
    ...documentOf('Held', { uid: 20, start: START, finish: FINISH }),
    documentStamp: { scheduleDataUpdatedAt: heldAt, documentUpdatedAt: heldAt, lastEditedBy: { type: 'user' } },
  }
  stage.opens.push(standInFile('Held.json', jsonFromDocument(held), []).handle)
  await stage.key('O', true)
  await stage.replace()
  expect(stage.loop.document().documentStamp?.documentUpdatedAt, 'premise: the page holds the named time').toBe(heldAt)

  const xml = mspdiText('2026-04-08T08:00:00', '2026-04-08T17:00:00', 'PT8H0M0S', '')
  stage.opens.push(standInFile('plan.xml', xml, []).handle)
  await stage.key('O', true)
  await stage.replace()
  expect(stage.loop.document().scheduleData.sourceFormat, 'premise: the MSPDI file was opened').toMatch(/^mspdi/)
  return stage.loop.document()
}

// Spec: AT-172, IMPS-1067, IMPS-2260
describe('IMPS-2260: the time an opened MSPDI file is stamped with', () => {
  it.each([
    ['the time of reading itself', NOW, '2026-12-30T10:00:01Z'],
    ['5 seconds after the time of reading', '2026-12-30T10:00:05Z', '2026-12-30T10:00:06Z'],
    ['exactly 1 day after the time of reading', '2026-12-31T10:00:00Z', '2026-12-31T10:00:01Z'],
    ['1 day and 1 second after the time of reading', '2026-12-31T10:00:01Z', NOW],
    ['years after the time of reading', '2030-01-01T00:00:00Z', NOW],
  ])('IMPS-2260: the open document is stamped %s (%s) -- the opened MSPDI document takes %s', async (_name, heldAt, expected) => {
    const opened = await mspdiOpenedOver(heldAt)

    expect(opened?.documentStamp?.documentUpdatedAt).toBe(expected)
  })

  it('IMPS-2260: an MSPDI file read again three times in one second takes three times, each 1 second after the one before', async () => {
    const { settle } = await import('./cr-610-file-flow-stage')
    const { benchWithOpenedPlan, planDocument, reopen, UTF8 } = await import('./cr-947-stage')
    const xml = UTF8.encode(mspdiFromDocument(planDocument('2027-01-08T17:00:00'), '2026-12-20T09:00:00').text)
    const bench = await benchWithOpenedPlan(xml, 'plan.xml')
    const times = [bench.api.readStamp().documentUpdatedAt as string]

    for (let turn = 0; turn < 3; turn += 1) {
      const outcome = await reopen(bench)
      await settle()
      expect(outcome['isAccepted'], `premise: reopen ${turn + 1} replaced`).toBe(true)
      times.push(bench.api.readStamp().documentUpdatedAt as string)
    }

    const first = Date.parse(times[0] as string)
    expect(times.map((one) => (Date.parse(one) - first) / 1000)).toEqual([0, 1, 2, 3])
    expect(new Date().toISOString(), 'premise: the page clock never moved').toBe('2026-12-30T10:00:00.000Z')
  })
})

// Why: an opened JSON plan stamped before the page clock; the person edits it with the keys of table T-036.
/** @purity non-pure */
async function personAtAnOpenedPlan() {
  const flow = await import('./cr-610-file-flow-stage')
  const shared = await import('./cr-947-stage')
  const bench = await shared.benchWithOpenedPlan()
  const timeHeld = (): string => bench.api.readStamp().documentUpdatedAt as string
  return {
    bench,
    timeHeld,
    // Spec: SK-20
    toggleStatusDate: () => bench.built.key(flow.keyOfRow('SK-20')),
    // Spec: SK-6
    undo: () => bench.built.key(flow.keyOfRow('SK-6')),
    openMspdi: async () => {
      const xml = shared.UTF8.encode(mspdiFromDocument(shared.planDocument('2027-01-15T17:00:00'), '2026-12-20T09:00:00').text)
      await flow.replaceWith(bench.built, bench.built.file('plan.xml', xml))
      await flow.closeImportReport(bench.built)
      const opened = bench.built.loop.document()
      expect(opened.scheduleData.sourceFormat, 'premise: the MSPDI file was opened').toMatch(/^mspdi/)
      return opened
    },
  }
}

// Spec: AG-2, IMPS-1067, IMPS-2260
describe('IMPS-2260: the person edits and opens an MSPDI file in one second', () => {
  it('SCN-491 a writer holding the stamp read after the first edit is refused as staleStamp, and the opened document stays', async () => {
    const person = await personAtAnOpenedPlan()
    await person.toggleStatusDate()
    expect(person.timeHeld(), 'premise: the first edit was written').toBe(NOW)
    const read = structuredClone(person.bench.api.readStamp())
    await person.toggleStatusDate()
    expect(person.timeHeld(), 'premise: the second edit was written').toBe('2026-12-30T10:00:01Z')

    const opened = structuredClone(await person.openMspdi())
    const outcome = person.bench.api.applyCommands({
      expectedStamp: read,
      commands: [{ type: 'editTask', taskUid: 1, set: { name: 'written late' } }] as never,
    }) as unknown as { isAccepted: boolean; refusal?: { reason: string } }
    await person.bench.built.repaint()

    expect(outcome.isAccepted).toBe(false)
    expect(outcome.refusal?.reason).toBe('staleStamp')
    expect(person.bench.built.loop.document()).toEqual(opened)
    expect(opened.documentStamp?.documentUpdatedAt).toBe('2026-12-30T10:00:02Z')
  })

  it('IMPS-2260: edit, undo, open an MSPDI file -- the opened document takes 1 second after the undone edit', async () => {
    const person = await personAtAnOpenedPlan()
    const before = person.timeHeld()
    await person.toggleStatusDate()
    expect(person.timeHeld(), 'premise: the edit was written').toBe(NOW)
    await person.undo()
    expect(person.timeHeld(), 'premise: the edit was taken back').toBe(before)

    const opened = await person.openMspdi()

    expect(opened.documentStamp?.documentUpdatedAt).toBe('2026-12-30T10:00:01Z')
  })

  it('IMPS-2260: open an MSPDI file, then edit -- the edit takes 1 second after the opened document', async () => {
    const person = await personAtAnOpenedPlan()
    const opened = await person.openMspdi()
    expect(opened.documentStamp?.documentUpdatedAt, 'premise: the opened document takes the time of reading').toBe(NOW)

    await person.toggleStatusDate()

    expect(person.timeHeld()).toBe('2026-12-30T10:00:01Z')
  })
})
