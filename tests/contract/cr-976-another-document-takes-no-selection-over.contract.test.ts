// File: cr-976-another-document-takes-no-selection-over.contract.test: Checks selection and clipboard behavior across document changes.

import { afterEach, describe, expect, it, vi } from 'vitest'

import { mspdiText } from './codex-uat-codec-stage'
import type { KeyInput } from '../../src/adapter/input-command-translator/input-command-translator'
import type * as DocumentWriteGateModule from '../../src/framework/single-html-shell/document-write-gate'
import { benchWithOpenedPlan, planBytes, renameTask, reopen, textOf, UTF8, type ReopenBench } from './cr-947-stage'
import { closeImportReport, keyOfRow, mergeSomething, OPEN_CHOOSER, reasonWords, replaceWith, settle, surfaceOfEntrance } from './cr-610-file-flow-stage'
import { NO_MODS } from '../unit/cr-541-stage'

// Why: the remembered actuals have no reading outside the session, so the calls that forget them are counted (IMPS-2379).
const forgetting = vi.hoisted(() => ({ times: 0 }))

vi.mock('../../src/framework/single-html-shell/document-write-gate', async (importOriginal) => {
  const actual = await importOriginal<typeof DocumentWriteGateModule>()
  return {
    ...actual,
    forgetReplacedDocument: (...args: Parameters<typeof actual.forgetReplacedDocument>) => {
      forgetting.times += 1
      actual.forgetReplacedDocument(...args)
    },
  }
})

afterEach(() => {
  forgetting.times = 0
})

const PLAN_TASK = [{ type: 'task', taskUid: 1 }] as const
const PLAN_B = (): Uint8Array => planBytes('2027-02-05T17:00:00', '2026-12-21T09:00:00Z', 'Another Task 1')
const HTML_PLAN_B = (): Uint8Array =>
  UTF8.encode(`<!doctype html><html lang="en"><head><title>GRS</title></head><body><script type="application/json" id="embedded-document">${textOf(PLAN_B())}</script></body></html>`)
const MSPDI_PLAN_B = (): Uint8Array => UTF8.encode(mspdiText('2026-04-08T08:00:00', '2026-04-08T17:00:00', 'PT8H0M0S', ''))

const selectedIn = (bench: ReopenBench): unknown => bench.api.readSelection().selectedItems
const taskCountOf = (bench: ReopenBench): number => (bench.built.loop.document().scheduleData.tasks ?? []).length
const taskUidsOf = (bench: ReopenBench): readonly number[] => (bench.built.loop.document().scheduleData.tasks ?? []).map((one) => one.uid)
const taskNameOf = (bench: ReopenBench): unknown => bench.built.loop.document().scheduleData.tasks?.[0]?.name

/** @purity non-pure */
async function benchWithSelectedTask(): Promise<ReopenBench> {
  const bench = await benchWithOpenedPlan()
  await bench.built.key(keyOfRow('SK-2'))
  expect(selectedIn(bench), 'premise: the task of plan A is selected').toEqual(PLAN_TASK)
  forgetting.times = 0
  return bench
}

/** @purity non-pure */
async function handOver(bench: ReopenBench): Promise<void> {
  const answering = bench.api.importDocument({ grsJsonText: textOf(PLAN_B()) })
  await settle()
  await answering
  await bench.built.press(OPEN_CHOOSER(), 'IC-71')
  if (bench.built.last().confirmation !== null) await bench.built.answer('proceed')
  await settle()
  await bench.built.repaint()
}

/** @purity non-pure */
async function startAnew(bench: ReopenBench): Promise<void> {
  await bench.built.press(surfaceOfEntrance('IC-98'), 'IC-98')
  if (bench.built.last().confirmation !== null) await bench.built.answer('proceed')
}

type Road = readonly [road: string, replace: (bench: ReopenBench) => Promise<void>, hasSameUid: boolean]

const DELETE_INPUTS: readonly KeyInput[] = ['Delete', 'Backspace'].map((key) => ({
  kind: 'key',
  key,
  modifiers: NO_MODS,
}))

const ROADS: readonly Road[] = [
  ['IC-71 on a chosen GRS JSON (OP-3)', (bench) => replaceWith(bench.built, bench.built.file('b.json', PLAN_B())), true],
  ['one dropped GRS JSON (OP-19)', (bench) => bench.built.drop(bench.built.file('b.json', PLAN_B())), true],
  ['one dropped MSPDI (OP-19)', (bench) => bench.built.drop(bench.built.file('b.xml', MSPDI_PLAN_B())), true],
  ['one dropped GRS HTML (OP-19)', (bench) => bench.built.drop(bench.built.file('b.html', HTML_PLAN_B())), true],
  ['IC-71 on a document the AI handed (AM-8)', handOver, true],
  ['a fresh start (FR-095)', startAnew, false],
]

/** @purity non-pure */
async function benchWithCopiedTask(): Promise<ReopenBench> {
  const bench = await benchWithSelectedTask()
  await bench.built.key(keyOfRow('SK-4'))
  return bench
}

type ReopenRoute = 'SK-21' | 'reopenFile'
type FileContent = readonly [content: string, projectChanges: { readonly uid?: string | undefined; readonly name?: string | undefined } | null]

const FILE_CONTENTS: readonly FileContent[] = [
  ['the same content', null],
  ['another project UID', { uid: '948' }],
  ['another project name', { name: 'Other plan' }],
  ['a newer version of the same project', {}],
  ['no project UID', { uid: undefined }],
  ['no project name', { name: undefined }],
]

/** @purity non-pure */
async function expectReopenToClearSelectionAndCopy(route: ReopenRoute, projectChanges: FileContent[1]): Promise<void> {
  const bench = await benchWithCopiedTask()
  const { built, api, plan } = bench
  const opened = built.loop.document()
  if (projectChanges !== null) {
    const incoming = JSON.parse(textOf(PLAN_B()))
    Object.assign(incoming.scheduleData.project, projectChanges)
    plan.set(UTF8.encode(JSON.stringify(incoming)))
  }
  const selectionsWhenTold: unknown[] = []
  api.watchChanges(() => void selectionsWhenTold.push(selectedIn(bench)))
  if (route === 'SK-21') await built.key(keyOfRow(route))
  else expect((await reopen(bench))['isAccepted']).toBe(true)
  await settle()
  expect(built.loop.document(), 'premise: the file was read again').not.toBe(opened)
  expect(taskNameOf(bench)).toBe(projectChanges === null ? 'Task 1' : 'Another Task 1')
  expect(taskUidsOf(bench)).toEqual([1])
  expect(selectedIn(bench)).toEqual([])
  if (projectChanges !== null) expect(selectionsWhenTold).toEqual([[]])
  expect(forgetting.times).toBe(1)
  await closeImportReport(built)
  await built.key(keyOfRow('SK-3'))
  expect(taskUidsOf(bench)).toEqual([1])
  await built.key(keyOfRow('SK-5'))
  expect(taskUidsOf(bench)).toEqual([1])
}

// Spec: UC-018, FR-081, FR-087, OP-13, IMPS-2375, IMPS-2376, IMPS-2378
it.each(FILE_CONTENTS)('SCN-860: Ctrl+R on a file with %s clears the selection and the copy @UC-018.OK', (_content, projectChanges) =>
  expectReopenToClearSelectionAndCopy('SK-21', projectChanges))

// Spec: UC-012, FR-081, FR-087, OP-22, IMPS-2375, IMPS-2376, IMPS-2378
it.each(FILE_CONTENTS)('SCN-863: reopenFile on a file with %s clears the selection and the copy @UC-012.OK', (_content, projectChanges) =>
  expectReopenToClearSelectionAndCopy('reopenFile', projectChanges))

/** @purity non-pure */
async function expectSelectionAndPaste(bench: ReopenBench): Promise<void> {
  expect(selectedIn(bench)).toEqual(PLAN_TASK)
  expect(forgetting.times).toBe(0)
  const copiedName = taskNameOf(bench)
  await bench.built.key(keyOfRow('SK-5'))
  expect(bench.built.loop.document().scheduleData.tasks?.map((task) => task.name)).toEqual([copiedName, copiedName])
}

// Spec: UC-018, FR-081, FR-087, OP-13, IMPS-2375, RS-25
it('SCN-861: Ctrl+R reports invalid JSON and keeps the selection and copy @UC-018.RJ1', async () => {
  const bench = await benchWithCopiedTask()
  const before = bench.built.loop.document()
  bench.plan.set(UTF8.encode('{'))
  const refusal = reasonWords('RS-25').text.ja
  expect(bench.built.last().notifications).not.toContainEqual(expect.objectContaining({ text: refusal }))
  await bench.built.key(keyOfRow('SK-21'))
  expect(bench.built.last().notifications).toContainEqual(expect.objectContaining({ text: refusal }))
  expect(bench.built.loop.document()).toBe(before)
  await expectSelectionAndPaste(bench)
})

// Spec: UC-012, FR-081, FR-087, OP-22, IMPS-2375
it('SCN-862: reopenFile reports an unreadable file and keeps the selection and copy @UC-012.RJ1', async () => {
  const bench = await benchWithCopiedTask()
  const before = bench.built.loop.document()
  const stamp = bench.api.readStamp()
  bench.plan.set(UTF8.encode('{'))
  expect(await reopen(bench)).toMatchObject({ isAccepted: false, refusal: { reason: 'openedFileUnreadable', stamp } })
  expect(bench.built.loop.document()).toBe(before)
  await expectSelectionAndPaste(bench)
})

// Spec: IMPS-2375, IMPS-2376, OP-3, OP-19, AM-8, FR-095
describe('SCN-743: another document takes no selection over', () => {
  describe.each(DELETE_INPUTS)('SK-3: $key', (deleteInput) => {
    // Spec: SK-3
    it('SK-3: the key deletes the task selected again after replacement', async () => {
      const bench = await benchWithSelectedTask()
      await bench.built.drop(bench.built.file('b.json', PLAN_B()))
      expect(taskNameOf(bench), 'premise: plan B is open').toBe('Another Task 1')
      await bench.built.key(keyOfRow('SK-2'))
      expect(selectedIn(bench), 'premise: the task of plan B is selected').toEqual(PLAN_TASK)
      await bench.built.key(deleteInput)
      expect(taskUidsOf(bench)).toEqual([])
    })

    it.each(ROADS)('IMPS-2375: after %s nothing is selected, and the key deletes no task', async (_road, replace, hasSameUid) => {
      const bench = await benchWithSelectedTask()
      const before = bench.built.loop.document()
      await replace(bench)
      expect(bench.built.loop.document(), 'premise: the document was replaced').not.toBe(before)
      expect(taskUidsOf(bench).includes(PLAN_TASK[0].taskUid), 'premise: the other document holds the same UID').toBe(hasSameUid)
      expect(selectedIn(bench)).toEqual([])
      expect(forgetting.times).toBe(1)
      const tasks = taskCountOf(bench)
      await bench.built.key(deleteInput)
      expect(taskCountOf(bench)).toBe(tasks)
    })
  })

  it('IMPS-2376: the opened file itself, dropped again, is another document and ends the selection', async () => {
    const bench = await benchWithSelectedTask()
    await bench.built.drop(bench.plan)
    expect(taskUidsOf(bench)).toEqual([1])
    expect(selectedIn(bench)).toEqual([])
  })

  it('IMPS-2375: the change is told to the AI with nothing selected any more', async () => {
    const bench = await benchWithSelectedTask()
    const heard: unknown[] = []
    bench.api.watchChanges(() => void heard.push(selectedIn(bench)))
    await bench.built.drop(bench.built.file('b.json', PLAN_B()))
    expect(heard).toEqual([[]])
  })
})

// Spec: IMPS-2378, IMPS-2375, SK-4, SK-5
describe('SCN-747: another document takes no copy over', () => {
  it.each(ROADS)('IMPS-2378: after %s a paste adds no task', async (_road, replace) => {
    const bench = await benchWithSelectedTask()
    await bench.built.key(keyOfRow('SK-4'))
    await replace(bench)
    const tasks = taskCountOf(bench)
    await bench.built.key(keyOfRow('SK-5'))
    expect(taskCountOf(bench)).toBe(tasks)
  })
})

// Spec: IMPS-2376, IMPS-2379, IMPS-2000, IMPS-1958
describe('SCN-748: what is no replacing with another document keeps the selection', () => {
  const expectKept = (bench: ReopenBench): void => {
    expect(selectedIn(bench)).toEqual(PLAN_TASK)
    expect(forgetting.times).toBe(0)
  }

  // Spec: UC-018, IMPS-2375, OP-13, OP-4
  it('SCN-748: canceling Ctrl+R keeps the edit, selection and copy @UC-018.OK', async () => {
    const bench = await benchWithSelectedTask()
    await renameTask(bench, 'Edited here')
    await bench.built.key(keyOfRow('SK-4'))
    await bench.built.key(keyOfRow('SK-21'))
    expect(bench.built.last().confirmation).not.toBeNull()
    await bench.built.answer('cancel')
    expect(taskNameOf(bench)).toBe('Edited here')
    await expectSelectionAndPaste(bench)
  })

  it('OP-3: a canceled Open As Dialog keeps the selected task', async () => {
    const bench = await benchWithSelectedTask()
    await bench.built.open(bench.built.file('b.json', PLAN_B()))
    expect(bench.built.last().openModal?.surface, 'premise: the Open As Dialog stands').toBe(OPEN_CHOOSER())
    await bench.built.press(OPEN_CHOOSER(), 'IC-52')
    expect(bench.built.last().openModal, 'premise: the Open As Dialog closed').toBeNull()
    expectKept(bench)
  })

  it('IMPS-2376: a merge keeps the selected task', async () => {
    const bench = await benchWithSelectedTask()
    await mergeSomething(bench.built)
    expect(taskCountOf(bench), 'premise: the merge added a task').toBe(2)
    expectKept(bench)
  })

  it('IMPS-2376: an overlay keeps the selected task', async () => {
    const bench = await benchWithSelectedTask()
    const before = bench.built.loop.document()
    await bench.built.open(bench.built.file('b.json', PLAN_B()))
    await bench.built.press(OPEN_CHOOSER(), 'IC-73')
    expect(bench.built.loop.document(), 'premise: the overlay landed').not.toBe(before)
    expectKept(bench)
  })

  it('IMPS-2375: a refused drop keeps the selected task', async () => {
    const bench = await benchWithSelectedTask()
    const before = bench.built.loop.document()
    await bench.built.drop(bench.built.file('broken.json', UTF8.encode('{ "grsJsonVersion": ')))
    expect(bench.built.loop.document(), 'premise: the drop was refused').toBe(before)
    expectKept(bench)
  })

  it('IMPS-2375: No to QN-5 keeps the selected task', async () => {
    const bench = await benchWithSelectedTask()
    await renameTask(bench, 'Edited here')
    await bench.built.drop(bench.built.file('b.json', PLAN_B()))
    expect(bench.built.last().confirmation, 'premise: QN-5 stands').not.toBeNull()
    await bench.built.answer('cancel')
    expect(taskNameOf(bench), 'premise: plan A is kept').toBe('Edited here')
    expectKept(bench)
  })

  it('IMPS-2376: an undo and a redo keep the selected task', async () => {
    const bench = await benchWithSelectedTask()
    await renameTask(bench, 'Edited here')
    await bench.built.key(keyOfRow('SK-6'))
    expect(taskNameOf(bench), 'premise: the edit was undone').toBe('Task 1')
    expectKept(bench)
    await bench.built.key(keyOfRow('SK-7'))
    expect(taskNameOf(bench), 'premise: the edit was redone').toBe('Edited here')
    expectKept(bench)
  })
})
