// File: cr-947-a-save-asks-before-writing-over-an-outside-change.contract.test: CR-947 spec-only tests: a write to the opened file asks QN-21 when the file changed outside GRS, and the save chooser never erases it -- SCN-238 to SCN-249 and SCN-262 to SCN-270 (IMPS-2140 to IMPS-2145, DI-5, RS-117).

import { describe, expect, it } from 'vitest'

import { mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import { diagnosisStarted, pressEntry } from './cr-731-shell'
import { ONE_PARENT } from './cr-731-documents'
import { closeImportReport, keyOfRow, OPEN_CHOOSER, reasonWords, settle, shellStage } from './cr-610-file-flow-stage'
import {
  benchWithOpenedPlan,
  chosenOnSave,
  notificationsOf,
  outsideFile,
  planBytes,
  planDocument,
  reopen,
  renameTask,
  textOf,
  UTF8,
  type ReopenBench,
} from './cr-947-stage'

const QN_21 = 'QN-21'
const QN_4 = 'QN-4'
const OUTSIDE = '2027-01-11T17:00:00'
const OUTSIDE_STAMP = '2026-12-27T10:00:00Z'
const WRITE_BROKE = JSON.stringify(reasonWords('RS-76').text.ja).slice(1, 12)

/** @purity semi-pure-mutable */
const questionOf = (bench: ReopenBench): unknown => bench.built.last().confirmation?.question ?? null

/** @purity semi-pure-mutable */
const isShownIn = (bench: ReopenBench, reason: string): boolean =>
  bench.built.last().notifications.some((one) => JSON.stringify(one).includes(reason))

// Why: another program changed the plan: "Task 1" now finishes on the 11th.
/** @purity non-pure */
function changedOutside(bench: ReopenBench, finish = OUTSIDE): Uint8Array {
  const bytes = planBytes(finish, OUTSIDE_STAMP)
  bench.plan.set(bytes)
  return bytes
}

/** @purity non-pure */
async function editedBench(): Promise<ReopenBench> {
  const bench = await benchWithOpenedPlan()
  await renameTask(bench, 'Task 1 b')
  return bench
}

// Spec: IMPS-2140, QN-21, DI-5
describe('SCN-238 -- a file changed outside the page is asked about before it is written over', () => {
  it('asks QN-21; No keeps the file and the edits; Yes writes; the next Ctrl+S asks nothing', async () => {
    const bench = await editedBench()
    const outside = changedOutside(bench)
    await bench.built.save()
    expect(questionOf(bench)).toBe(QN_21)
    await bench.built.answer('cancel')
    expect(bench.plan.bytes()).toEqual(outside)
    expect(bench.built.loop.hasUnsavedEdits()).toBe(true)
    await bench.built.save()
    expect(questionOf(bench)).toBe(QN_21)
    await bench.built.answer('proceed')
    expect(textOf(bench.plan.bytes())).toContain('Task 1 b')
    expect(bench.built.loop.hasUnsavedEdits()).toBe(false)
    await renameTask(bench, 'Task 1 c')
    await bench.built.save()
    expect(questionOf(bench)).toBeNull()
    expect(textOf(bench.plan.bytes())).toContain('Task 1 c')
  })
})

// Spec: DI-5, IMPS-2140
describe('SCN-239 to SCN-242 -- GRS asks only when the content differs from what GRS last read or wrote', () => {
  it('SCN-239: saving again over the file GRS saved asks nothing', async () => {
    const bench = await editedBench()
    await bench.built.save()
    expect(questionOf(bench)).toBeNull()
    await renameTask(bench, 'Task 1 c')
    await bench.built.save()
    expect(questionOf(bench)).toBeNull()
    expect(textOf(bench.plan.bytes())).toContain('Task 1 c')
  })

  it('SCN-240: a file replaced by one of the same content, its time changed, asks nothing', async () => {
    const bench = await editedBench()
    bench.plan.set(new Uint8Array(bench.plan.bytes()))
    await bench.built.save()
    expect(questionOf(bench)).toBeNull()
    expect(textOf(bench.plan.bytes())).toContain('Task 1 b')
  })

  it('SCN-241: a file replaced by one of other content asks QN-21', async () => {
    const bench = await editedBench()
    changedOutside(bench)
    await bench.built.save()
    expect(questionOf(bench)).toBe(QN_21)
  })

  it('SCN-242: after reopenFile read the file, Ctrl+S asks nothing', async () => {
    const bench = await benchWithOpenedPlan()
    changedOutside(bench)
    expect((await reopen(bench))['isAccepted']).toBe(true)
    await renameTask(bench, 'Task 1 c')
    await bench.built.save()
    expect(questionOf(bench)).toBeNull()
    expect(textOf(bench.plan.bytes())).toContain('Task 1 c')
  })
})

// Spec: IMPS-2141, QN-21, QN-4
describe('SCN-243 -- choosing the opened file in the save chooser asks once', () => {
  it('asks QN-21, and not QN-4', async () => {
    const bench = await editedBench()
    changedOutside(bench)
    await bench.built.exportAs('IO-2', chosenOnSave(bench.plan))
    expect(questionOf(bench)).toBe(QN_21)
    await bench.built.answer('proceed')
    expect(questionOf(bench)).not.toBe(QN_4)
    expect(questionOf(bench)).toBeNull()
    expect(textOf(bench.plan.bytes())).toContain('Task 1 b')
  })
})

// Spec: IMPS-2142, RS-76
describe('SCN-244 and SCN-249 -- a file GRS cannot read now, or that is gone, is not written', () => {
  it('SCN-244: a file held by another program is not written; the failure is told and the edits stay', async () => {
    const bench = await editedBench()
    const before = new Uint8Array(bench.plan.bytes())
    bench.plan.holdReads(true)
    await bench.built.save()
    expect(bench.plan.bytes()).toEqual(before)
    expect(isShownIn(bench, 'RS-76') || notificationsOf(bench.built).some((one) => one.includes(WRITE_BROKE))).toBe(true)
    expect(bench.built.loop.hasUnsavedEdits()).toBe(true)
  })

  it('SCN-249: with plan.json moved away, Ctrl+S makes no file and tells RS-76; once a new plan.json stands, Ctrl+S asks QN-21', async () => {
    const bench = await editedBench()
    bench.plan.remove()
    await bench.built.save()
    expect(bench.plan.writes).toHaveLength(0)
    expect(isShownIn(bench, 'RS-76') || notificationsOf(bench.built).some((one) => one.includes(WRITE_BROKE))).toBe(true)
    expect(bench.built.loop.hasUnsavedEdits()).toBe(true)
    changedOutside(bench)
    await bench.built.save()
    expect(questionOf(bench)).toBe(QN_21)
  })
})

// Spec: IMPS-2140, IC-157, FR-155
describe('SCN-245 -- the save after applying fixes asks about the outside change', () => {
  it('SCN-787 declining QN-21 on save leaves the applied fixes unsaved', async () => {
    const built = await shellStage({ document: ONE_PARENT(), dom: true })
    const plan = outsideFile('plan.json', new Uint8Array(0))
    built.browser.toSave.push(plan)
    await built.save()
    expect(plan.writes, 'precondition: the first Ctrl+S chose plan.json').toHaveLength(1)
    const bench = { built, plan } as unknown as ReopenBench
    await diagnosisStarted({ built, target: null })
    await pressEntry(built, 'IC-155')
    const outside = UTF8.encode(`${textOf(plan.bytes())} `)
    plan.set(outside)
    const scheduleBefore = JSON.stringify(built.loop.document().scheduleData)
    await pressEntry(built, 'IC-157')
    expect(questionOf(bench)).toBeNull()
    expect(plan.bytes()).toEqual(outside)
    const fixed = JSON.stringify(built.loop.document().scheduleData)
    expect(fixed).not.toBe(scheduleBefore)
    await built.save()
    expect(questionOf(bench)).toBe(QN_21)
    await built.answer('cancel')
    expect(plan.bytes()).toEqual(outside)
    expect(JSON.stringify(built.loop.document().scheduleData)).toBe(fixed)
    expect(built.loop.hasUnsavedEdits()).toBe(true)
  })
})

// Spec: SX-3, RW-15, IMPS-647, IMPS-648, IMPS-2144, RS-123
describe('SCN-799 and SCN-800 -- a backup is never written into the opened file', () => {
  it.each([false, true])('the opened file is refused with RS-123 and keeps its content (the chooser empties it: %s)', async (isEmptied) => {
    const built = await shellStage({ document: ONE_PARENT(), dom: true })
    const plan = outsideFile('plan.json', new Uint8Array(0))
    built.browser.toSave.push(plan)
    await built.save()
    const bench = { built, plan } as unknown as ReopenBench
    await diagnosisStarted({ built, target: null })
    await pressEntry(built, 'IC-155')
    const held = UTF8.encode(`${textOf(plan.bytes())} `)
    plan.set(held)
    const scheduleBefore = JSON.stringify(built.loop.document().scheduleData)
    plan.emptyOnChoose = isEmptied
    built.browser.toSave.push(chosenOnSave(plan))
    await pressEntry(built, 'IC-158')
    expect(questionOf(bench)).toBeNull()
    expect(isShownIn(bench, 'RS-123')).toBe(true)
    expect(plan.bytes()).toEqual(held)
    expect(JSON.stringify(built.loop.document().scheduleData)).toBe(scheduleBefore)
    expect(built.loop.hasUnsavedEdits()).toBe(false)
    const copy = outsideFile('backup.json', new Uint8Array(0))
    built.browser.toSave.push(copy)
    await pressEntry(built, 'IC-158')
    expect(copy.writes, 'the checks were kept, so the next press writes the backup').toHaveLength(1)
    expect(JSON.stringify(built.loop.document().scheduleData)).not.toBe(scheduleBefore)
    expect(plan.bytes()).toEqual(held)
    await built.save()
    expect(questionOf(bench), 'the put-back content is still an outside change to the next save').toBe(QN_21)
    expect(plan.bytes()).toEqual(held)
  })

  /** @purity non-pure */
  async function chosenUnreadable(failedReads: number) {
    const built = await shellStage({ document: ONE_PARENT(), dom: true })
    const plan = outsideFile('plan.json', new Uint8Array(0))
    built.browser.toSave.push(plan)
    await built.save()
    const bench = { built, plan } as unknown as ReopenBench
    await diagnosisStarted({ built, target: null })
    await pressEntry(built, 'IC-155')
    const outside = UTF8.encode(`${textOf(plan.bytes())} `)
    plan.set(outside)
    const downloads: [string, Uint8Array][] = []
    ;(built.browser.environment as { startDownload?: unknown }).startDownload = (name: string, bytes: Uint8Array) => void downloads.push([name, bytes])
    const scheduleBefore = JSON.stringify(built.loop.document().scheduleData)
    plan.emptyOnChoose = true
    plan.failReadsOnChoose = failedReads
    built.browser.toSave.push(chosenOnSave(plan))
    await pressEntry(built, 'IC-158')
    expect(JSON.stringify(built.loop.document().scheduleData)).toBe(scheduleBefore)
    return { bench, plan, outside, downloads }
  }

  it('IMPS-2144: an emptied file that cannot be read once gets the outside change back before RS-123', async () => {
    const { bench, plan, outside, downloads } = await chosenUnreadable(1)
    expect(isShownIn(bench, 'RS-123')).toBe(true)
    expect(plan.bytes()).toEqual(outside)
    expect(downloads).toEqual([])
  })

  it('IMPS-2144: an emptied file that stays unreadable hands the outside change to a download and tells RS-117', async () => {
    const { bench, plan, outside, downloads } = await chosenUnreadable(99)
    expect(downloads).toEqual([['plan.json', outside]])
    expect(isShownIn(bench, 'RS-117')).toBe(true)
    expect(plan.writes, 'nothing is written over a file nobody could read').toHaveLength(1)
  })

  it('IMPS-2144: a file the chooser emptied, with no copy read, gets the opened content back before RS-123', async () => {
    const built = await shellStage({ document: ONE_PARENT(), dom: true })
    const plan = outsideFile('plan.json', new Uint8Array(0))
    built.browser.toSave.push(plan)
    await built.save()
    const bench = { built, plan } as unknown as ReopenBench
    await diagnosisStarted({ built, target: null })
    await pressEntry(built, 'IC-155')
    const opened = new Uint8Array(plan.bytes())
    plan.emptyOnChoose = true
    plan.failNextRead()
    built.browser.toSave.push(chosenOnSave(plan))
    await pressEntry(built, 'IC-158')
    expect(isShownIn(bench, 'RS-123')).toBe(true)
    expect(plan.bytes()).toEqual(opened)
  })
})

// Spec: IMPS-2140, OP-22
describe('SCN-246 and SCN-247 -- a read that did not replace does not move what GRS remembers', () => {
  it('SCN-246: after reopenFile was refused as unsavedEditsExist, Ctrl+S asks QN-21', async () => {
    const bench = await editedBench()
    changedOutside(bench)
    expect((await reopen(bench))['refusal']?.['reason']).toBe('unsavedEditsExist')
    await bench.built.save()
    expect(questionOf(bench)).toBe(QN_21)
  })

  it('SCN-247: after Ctrl+R was answered No, and after the file was laid over as the baseline, Ctrl+S asks QN-21', async () => {
    const bench = await editedBench()
    changedOutside(bench)
    await bench.built.key(keyOfRow('SK-21'))
    expect(questionOf(bench), 'precondition: Ctrl+R asked QN-5').toBe('QN-5')
    await bench.built.answer('cancel')
    await bench.built.save()
    expect(questionOf(bench)).toBe(QN_21)
    await bench.built.answer('cancel')
    await bench.built.open(bench.plan)
    await bench.built.press(OPEN_CHOOSER(), 'IC-73')
    await closeImportReport(bench.built)
    await bench.built.save()
    expect(questionOf(bench)).toBe(QN_21)
  })
})

// Spec: IMPS-2140
describe('SCN-248 -- a file changed again while QN-21 waits is asked about again', () => {
  it('Yes after another outside write writes nothing and asks QN-21 again', async () => {
    const bench = await editedBench()
    changedOutside(bench)
    await bench.built.save()
    expect(questionOf(bench)).toBe(QN_21)
    const again = changedOutside(bench, '2027-01-15T17:00:00')
    await bench.built.answer('proceed')
    expect(bench.plan.bytes()).toEqual(again)
    expect(questionOf(bench)).toBe(QN_21)
    await bench.built.answer('proceed')
    expect(textOf(bench.plan.bytes())).toContain('Task 1 b')
  })
})

// Spec: IMPS-2144, IMPS-2141, QN-21, RS-117, RS-76
describe('SCN-262 to SCN-265 -- the save chooser that empties the file never loses its content', () => {
  it('SCN-262: GRS puts the content back before it asks; No keeps the outside content, and the next Ctrl+S asks again', async () => {
    const bench = await editedBench()
    const outside = changedOutside(bench)
    bench.plan.emptyOnChoose = true
    await bench.built.exportAs('IO-2', chosenOnSave(bench.plan))
    expect(questionOf(bench)).toBe(QN_21)
    expect(bench.plan.bytes(), 'while asked, plan.json holds the outside content').toEqual(outside)
    await bench.built.answer('cancel')
    expect(questionOf(bench)).toBeNull()
    expect(bench.plan.bytes()).toEqual(outside)
    expect(bench.built.loop.hasUnsavedEdits()).toBe(true)
    await bench.built.save()
    expect(questionOf(bench)).toBe(QN_21)
  })

  it('SCN-263: with no outside change GRS writes the screen document without asking', async () => {
    const bench = await editedBench()
    bench.plan.emptyOnChoose = true
    await bench.built.exportAs('IO-2', chosenOnSave(bench.plan))
    expect(questionOf(bench)).toBeNull()
    expect(textOf(bench.plan.bytes())).toContain('Task 1 b')
  })

  it('SCN-264: when the content cannot be put back, GRS hands it to a download named plan.json, tells RS-117, and asks nothing', async () => {
    const bench = await editedBench()
    const outside = changedOutside(bench)
    const downloads: [string, Uint8Array][] = []
    ;(bench.built.browser.environment as { startDownload?: unknown }).startDownload = (name: string, bytes: Uint8Array) => void downloads.push([name, bytes])
    bench.plan.emptyOnChoose = true
    bench.plan.failWriteAttempts(0, 1, 2)
    await bench.built.exportAs('IO-2', chosenOnSave(bench.plan))
    expect(downloads).toEqual([['plan.json', outside]])
    expect(isShownIn(bench, 'RS-117')).toBe(true)
    expect(questionOf(bench)).toBeNull()
    expect(bench.built.loop.hasUnsavedEdits()).toBe(true)
  })

  it('SCN-265: a write that fails partway after the choice puts the earlier content back and tells RS-76', async () => {
    const bench = await editedBench()
    const before = new Uint8Array(bench.plan.bytes())
    bench.plan.emptyOnChoose = true
    bench.plan.emptyOnFailedWrite = true
    bench.plan.failWriteAttempts(1)
    await bench.built.exportAs('IO-2', chosenOnSave(bench.plan))
    expect(bench.plan.bytes()).toEqual(before)
    expect(isShownIn(bench, 'RS-76') || notificationsOf(bench.built).some((one) => one.includes(WRITE_BROKE))).toBe(true)
    expect(isShownIn(bench, 'RS-117')).toBe(false)
  })
})

// Spec: IMPS-2140, IMPS-2145, DI-6
describe('SCN-266 to SCN-268 -- what GRS does not ask about', () => {
  it('SCN-266: saving through the chooser to plan.json, after Ctrl+S was refused for a missing file, asks nothing', async () => {
    const bench = await editedBench()
    bench.plan.remove()
    await bench.built.save()
    expect(bench.plan.writes, 'precondition: Ctrl+S was refused').toHaveLength(0)
    bench.plan.emptyOnChoose = true
    await bench.built.exportAs('IO-2', chosenOnSave(bench.plan))
    expect(questionOf(bench)).toBeNull()
    expect(textOf(bench.plan.bytes())).toContain('Task 1 b')
  })

  it('SCN-267: writing an MSPDI plan.xml again after GRS wrote it asks no QN-21', async () => {
    const xml = UTF8.encode(mspdiFromDocument(planDocument('2027-01-08T17:00:00'), '2026-12-20T09:00:00').text)
    const bench = await benchWithOpenedPlan(xml, 'plan.xml')
    await renameTask(bench, 'Task 1 b')
    await bench.built.exportAs('IO-1', chosenOnSave(bench.plan))
    if (questionOf(bench) === QN_4) await bench.built.answer('proceed')
    expect(questionOf(bench)).not.toBe(QN_21)
    await renameTask(bench, 'Task 1 c')
    await bench.built.exportAs('IO-1', chosenOnSave(bench.plan))
    if (questionOf(bench) === QN_4) await bench.built.answer('proceed')
    expect(questionOf(bench)).not.toBe(QN_21)
    expect(textOf(bench.plan.bytes())).toContain('Task 1 c')
  })

  it('SCN-268: another file emptied by the chooser is left to the chooser\'s question, and GRS writes it without asking', async () => {
    const bench = await editedBench()
    const other = outsideFile('other.json', planBytes('2027-03-01T17:00:00', OUTSIDE_STAMP, 'Other'))
    other.emptyOnChoose = true
    await bench.built.exportAs('IO-2', chosenOnSave(other))
    expect(questionOf(bench)).toBeNull()
    expect(textOf(other.bytes())).toContain('Task 1 b')
  })
})

// Spec: IMPS-2144, IMPS-2140
describe('SCN-269 and SCN-270 -- the copy taken in the press', () => {
  it('SCN-269: No does not erase what another program wrote while QN-21 waited', async () => {
    const bench = await editedBench()
    changedOutside(bench)
    bench.plan.emptyOnChoose = true
    await bench.built.exportAs('IO-2', chosenOnSave(bench.plan))
    expect(questionOf(bench)).toBe(QN_21)
    const latest = changedOutside(bench, '2027-01-15T17:00:00')
    await bench.built.answer('cancel')
    expect(bench.plan.bytes()).toEqual(latest)
  })

  it('SCN-270: with no copy read before the chooser, a file still holding its content is asked about', async () => {
    const bench = await editedBench()
    changedOutside(bench)
    const release = bench.plan.gateNextRead()
    await bench.built.exportAs('IO-2', chosenOnSave(bench.plan))
    await new Promise((resolve) => setTimeout(resolve, 2100))
    await bench.built.repaint()
    release()
    await settle()
    expect(questionOf(bench)).toBe(QN_21)
  }, 10_000)
})

// Spec: IMPS-2143
describe('SCN-266 -- the write permission is asked for before the content is compared', () => {
  it('the save asks the browser for the write permission before it reads the file to compare it', async () => {
    const bench = await editedBench()
    changedOutside(bench)
    const handle = bench.plan.handle
    const calls: string[] = []
    const asked = handle.requestPermission?.bind(handle)
    const read = handle.getFile.bind(handle)
    ;(handle as { requestPermission?: unknown }).requestPermission = (descriptor: { mode: 'readwrite' }) => {
      calls.push('permission')
      return asked === undefined ? Promise.resolve('granted' as const) : asked(descriptor)
    }
    ;(handle as { getFile: unknown }).getFile = () => {
      calls.push('read')
      return read()
    }
    await bench.built.save()
    expect(calls.length, 'the save touched the file').toBeGreaterThan(0)
    expect(calls.indexOf('permission'), 'the permission is asked for').toBeGreaterThanOrEqual(0)
    expect(calls.indexOf('permission'), 'before the first read').toBeLessThan(calls.indexOf('read'))
  })
})
