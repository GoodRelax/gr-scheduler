// File: cr-1003-a-grs-json-file-holds-the-tree-and-the-row-settings.contract.test: the GRS JSON file shape of CR-1003 (SCN-994 to SCN-998, SCN-1000 to SCN-1005).

import { afterAll, afterEach, describe, expect, it } from 'vitest'

import { documentFromJson, grsJsonDocumentOf, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { SETTINGS_CONSTANTS } from '../../src/entity/document-model/document-settings/document-settings'
import { emptyHistory, NOT_STORED_LIMITS } from '../../src/entity/document-model/edit-history/edit-history'
import type { TaskGroup } from '../../src/entity/document-model/schedule/schedule'
import {
  applyDocumentChange,
  type ChangeStep,
  type DocumentCommand,
  type HeldDocument,
} from '../../src/use-case/apply-document-change/apply-document-change'
import { NOT_STORED_ZOOM_BOUNDS } from '../../src/use-case/edit-document/edit-document'
import { undoEdit } from '../../src/use-case/undo-edit/undo-edit'
import { validateImportedDocument } from '../../src/use-case/validate-imported-document/validate-imported-document'
import { CONVERTER_ADDRESS, CONVERTER_URL_SEAT } from '../fixtures/download-address'
import { validateDocument } from '../fixtures/grs-document'
import { asDocument, restoreAnimationFrames, rowIdOf, taskRow } from '../unit/cr-646-stage'
import { shellStage, UTF8 } from './cr-610-file-flow-stage'
import { agentApiOf, windowStage } from './cr-760-stage'
import { answerOf, apply, makeFolder, PLAN, refusalOf, removeFolders, renameOf, runCli, textOf } from './cr-954-gr-scheduler-cli-fixtures'

afterEach(restoreAnimationFrames)
afterAll(removeFolders)

const VERSION = '2.0.0'
const [DESIGN, SCREEN, TEST] = [rowIdOf(0), rowIdOf(1), rowIdOf(2)]
const UNKNOWN = rowIdOf(77)

const NAMES: Readonly<Record<string, string>> = { [DESIGN]: 'Design', [SCREEN]: 'Screen', [TEST]: 'Test' }

function heldWith(over: Readonly<Record<string, Partial<TaskGroup>>> = {}): Document {
  const document = asDocument({ tasks: [taskRow(1), taskRow(2), taskRow(3)] })
  const taskGroups = (document.scheduleData.taskGroups ?? []).map((group) => ({
    ...group,
    name: NAMES[group.id] ?? '',
    ...(group.id === SCREEN ? { parentTaskGroupId: DESIGN, siblingIndex: 0 } : {}),
    ...(group.id === TEST ? { siblingIndex: 1 } : {}),
    ...over[group.id],
  }))
  return { ...document, scheduleData: { ...document.scheduleData, taskGroups } }
}

// Why: read as plain JSON, so a case can write a shape the types forbid.
type FileObject = Record<string, any>

function fileOf(document: Document = heldWith()): FileObject {
  return JSON.parse(jsonFromDocument(document)) as FileObject
}

const read = (file: FileObject) => documentFromJson(JSON.stringify(file), VERSION)

function opened(file: FileObject): Document {
  const reading = read(file)
  if (!reading.ok) throw new Error(JSON.stringify(reading.faults))
  return reading.document
}

const groupIn = (document: Document, id: string): TaskGroup => {
  const found = document.scheduleData.taskGroups?.find((group) => group.id === id)
  if (found === undefined) throw new Error(`the document holds no task group ${id}`)
  return found
}

// Spec: SCN-994, IMPS-2435
describe('SCN-994: GRS reads and writes the order and the nesting of taskGroupTree', () => {
  const tree = [{ taskGroupId: DESIGN, children: [{ taskGroupId: SCREEN }] }, { taskGroupId: TEST }]

  it('reads the parents and the places from the tree, whatever the order of taskGroups', () => {
    const file = fileOf()
    file['scheduleData'].taskGroups.sort((a: TaskGroup, b: TaskGroup) => b.id.localeCompare(a.id))
    file['scheduleData'].taskGroupTree = tree
    const document = opened(file)
    expect(groupIn(document, DESIGN)).toMatchObject({ siblingIndex: 0 })
    expect(groupIn(document, DESIGN)).not.toHaveProperty('parentTaskGroupId')
    expect(groupIn(document, SCREEN)).toMatchObject({ parentTaskGroupId: DESIGN, siblingIndex: 0 })
    expect(groupIn(document, TEST)).toMatchObject({ siblingIndex: 1 })
  })

  it('writes the tree alone, in the same shape, and the file fits the published schema', () => {
    const file = fileOf()
    expect(file['scheduleData'].taskGroupTree).toEqual(tree)
    for (const row of [...file['scheduleData'].taskGroups, ...file['scheduleData'].tasks]) {
      expect(row).not.toHaveProperty('parentTaskGroupId')
      expect(row).not.toHaveProperty('siblingIndex')
    }
    expect(validateDocument(file).errors).toEqual([])
    expect(fileOf(opened(file))).toEqual(file)
  })

  it('reads the order of sibling tasks from the order of tasks, and writes the WBS from the top down', () => {
    const file = fileOf()
    const [first, second, third] = file['scheduleData'].tasks
    file['scheduleData'].tasks = [second, { ...third, parentTaskUid: first.uid }, first]
    const document = opened(file)
    expect(document.scheduleData.tasks?.map(({ uid, siblingIndex }) => [uid, siblingIndex])).toEqual([[2, 0], [3, 0], [1, 1]])
    expect(fileOf(document)['scheduleData'].tasks.map((task: { uid: number }) => task.uid)).toEqual([2, 1, 3])
  })
})

const MISMATCHES: readonly (readonly [string, string, string, (file: FileObject) => void])[] = [
  ['a task group is missing from the tree', 'IV-26', TEST, (file) => void file['scheduleData'].taskGroupTree.pop()],
  ['the tree names a task group twice', 'IV-27', DESIGN, (file) => void file['scheduleData'].taskGroupTree.push({ taskGroupId: DESIGN })],
  ['the tree names an unknown id', 'IV-27', UNKNOWN, (file) => void file['scheduleData'].taskGroupTree.push({ taskGroupId: UNKNOWN })],
  ['two elements set one row', 'IV-28', TEST, (file) =>
    void (file['documentSettings'].taskGroupDisplaySettings = [{ taskGroupId: TEST, minHeightPx: 80 }, { taskGroupId: TEST, showMode: 'hidden' }])],
  ['an element sets an unknown row', 'IV-28', UNKNOWN, (file) =>
    void (file['documentSettings'].taskGroupDisplaySettings = [{ taskGroupId: UNKNOWN, minHeightPx: 80 }])],
  ['an element names a row by no UUID', 'IV-28', 'desing', (file) =>
    void (file['documentSettings'].taskGroupDisplaySettings = [{ taskGroupId: TEST, showMode: 'hidden' }, { taskGroupId: 'desing', minHeightPx: 80 }])],
  ['an element names no row', 'IV-28', '#2', (file) =>
    void (file['documentSettings'].taskGroupDisplaySettings = [{ taskGroupId: TEST, showMode: 'hidden' }, { minHeightPx: 80 }])],
  ['an element is null', 'IV-28', '#1', (file) => void (file['documentSettings'].taskGroupDisplaySettings = [null])],
  ['a task group is pinned twice', 'IV-29', TEST, (file) => void (file['documentSettings'].pinnedTaskGroupIds = [TEST, DESIGN, TEST])],
]

// Spec: SCN-995, IV-26, IV-27, IV-28, IV-29
describe('SCN-995: GRS refuses a file whose tree and task groups do not match', () => {
  it.each(MISMATCHES)('%s: %s', async (_label, row, taskGroupId, bend) => {
    const file = fileOf()
    bend(file)
    const current = asDocument({ tasks: [taskRow(9)] })
    const on = await shellStage({ document: current })
    const before = jsonFromDocument(on.loop.document())
    await on.open(on.file('broken.json', UTF8.encode(JSON.stringify(file))))
    const told = on.last().notifications
    expect(told.map((one) => one.raisedNotifications[0]?.reason)).toEqual([row])
    expect(told[0]?.text).toContain(taskGroupId)
    expect(told[0]?.text).not.toContain('{')
    expect(jsonFromDocument(on.loop.document())).toBe(before)
  })

  it('tells the place of each fault and the task group at it', () => {
    const file = fileOf()
    file['scheduleData'].taskGroupTree = [{ taskGroupId: DESIGN, children: [{ taskGroupId: UNKNOWN }, { taskGroupId: DESIGN }] }, { taskGroupId: TEST }]
    const reading = read(file)
    expect(reading.ok === false && reading.ruleFaults?.map(({ rule, at, taskGroupId }) => [rule, at, taskGroupId])).toEqual([
      ['IV-26', `/scheduleData/taskGroups/${file['scheduleData'].taskGroups.findIndex((one: TaskGroup) => one.id === SCREEN)}`, SCREEN],
      ['IV-27', '/scheduleData/taskGroupTree/0/children/0', UNKNOWN],
      ['IV-27', '/scheduleData/taskGroupTree/0/children/1', DESIGN],
    ])
  })

  it('keeps the id of the first notification when another file is refused for another rule', async () => {
    const [twice, unplaced] = [fileOf(), fileOf()]
    twice['scheduleData'].taskGroupTree.push({ taskGroupId: DESIGN })
    unplaced['scheduleData'].taskGroupTree.pop()
    const on = await shellStage({ document: asDocument({ tasks: [taskRow(9)] }) })
    for (const file of [twice, unplaced]) await on.open(on.file('broken.json', UTF8.encode(JSON.stringify(file))))
    const told = new Map(on.last().notifications.map((one) => [one.raisedNotifications[0]?.reason, one.text]))
    expect(told.get('IV-27')).toContain(DESIGN)
    expect(told.get('IV-26')).toContain(TEST)
  })

  it('names one task group of several, and no bare count', async () => {
    const file = fileOf()
    delete file['scheduleData'].taskGroupTree
    const [told] = await openedBeside(file)
    expect(told).toMatchObject({ text: expect.stringContaining(file['scheduleData'].taskGroups[0].id), affectedCount: null })
  })

  it('refuses a newer file of that kind for its version, not for the tree', () => {
    const file = fileOf()
    file['grsJsonVersion'] = '2.9.0'
    file['scheduleData'].taskGroupTree.pop()
    expect(read(file)).toMatchObject({ ok: false, reason: 'RS-64' })
  })
})

const SHAPES_OF_NO_TREE: readonly (readonly [string, (file: FileObject) => void])[] = [
  ['an empty children', (file) => void (file['scheduleData'].taskGroupTree[1].children = [])],
  ['children null', (file) => void (file['scheduleData'].taskGroupTree[1].children = null)],
  ['six levels', (file) => void (file['scheduleData'].taskGroupTree = [DESIGN, SCREEN, TEST, UNKNOWN, rowIdOf(78), rowIdOf(79)]
    .reduceRight<FileObject[]>((children, taskGroupId) => [{ taskGroupId, ...(children.length === 0 ? {} : { children }) }], []))],
  ['a pin of an unknown id', (file) => void (file['documentSettings'].pinnedTaskGroupIds = [UNKNOWN])],
]

// Spec: IMPS-2435, AT-52, AT-55
// Why: the 2.0.0 shape before its release; it also holds a broken task, which alone would be asked about (FR-382).
function withTheOlderRows(file: FileObject): void {
  const { scheduleData } = file
  delete scheduleData.taskGroupTree
  scheduleData.taskGroups = scheduleData.taskGroups.map((group: FileObject, siblingIndex: number) => ({ ...group, siblingIndex, showMode: 'automatic' }))
  scheduleData.tasks[0].name = 5
}

async function openedBeside(file: FileObject) {
  const on = await shellStage({ document: asDocument({ tasks: [taskRow(9)] }) })
  const before = jsonFromDocument(on.loop.document())
  await on.open(on.file('broken.json', UTF8.encode(JSON.stringify(file))))
  expect(on.last().openModal).toBeNull()
  expect(jsonFromDocument(on.loop.document())).toBe(before)
  return on.last().notifications
}

// Spec: SCN-1001, IMPS-2013
describe('SCN-1001: GRS refuses a file whose tree has the wrong shape, and does not ask to open it anyway', () => {
  it.each(SHAPES_OF_NO_TREE)('%s', async (_label, bend) => {
    const file = fileOf()
    bend(file)
    expect(await openedBeside(file)).toHaveLength(1)
  })
})

// Spec: SCN-1002, IMPS-1317, IMPS-2012, IMPS-2440, IMPS-2380
describe('SCN-1002: GRS refuses the 2.0.0 shape before its release', () => {
  it('names the first task group and the converter page, and does not ask to open it anyway', async () => {
    const file = fileOf()
    withTheOlderRows(file)
    const [told] = await openedBeside(file)
    expect(told?.raisedNotifications[0]?.reason).toBe('IV-26')
    expect(JSON.stringify(told)).toContain(file['scheduleData'].taskGroups[0].id)
    expect(told?.nextStepLinks?.map((link) => link?.address)).toEqual([CONVERTER_ADDRESS])
    expect(JSON.stringify(told)).not.toContain(CONVERTER_URL_SEAT)
  })

  it('refuses it from the AI for the same reason', async () => {
    const file = fileOf()
    withTheOlderRows(file)
    const outcome = await agentApiOf(await windowStage(heldWith())).importDocument({ grsJsonText: JSON.stringify(file) })
    expect(outcome).toMatchObject({ isAccepted: false, refusal: { reason: 'documentInvalid', documentFaults: [{ jsonPointer: '/scheduleData/taskGroups/0' }, {}, {}] } })
  })
})

// Spec: IV-5, S-125
describe('IV-5: the nesting of taskGroupTree goes no deeper than maxGroupDepth', () => {
  function chainOf(depth: number): FileObject {
    const ids = Array.from({ length: depth }, (_unused, index) => rowIdOf(index))
    const file = fileOf(asDocument({ tasks: [taskRow(1)] }))
    file['scheduleData'].taskGroups = ids.map((id) => ({ ...file['scheduleData'].taskGroups[0], id }))
    file['scheduleData'].taskGroupTree = ids.reduceRight<FileObject[]>((children, taskGroupId) => [{ taskGroupId, ...(children.length === 0 ? {} : { children }) }], [])
    return file
  }

  it('opens the deepest tree and refuses one level more', () => {
    expect(read(chainOf(SETTINGS_CONSTANTS.maxGroupDepth)).ok).toBe(true)
    expect(read(chainOf(SETTINGS_CONSTANTS.maxGroupDepth + 1))).toMatchObject({ ok: false, reason: 'IV-5', ruleFaults: [{ taskGroupId: rowIdOf(SETTINGS_CONSTANTS.maxGroupDepth) }] })
  })

  it('tells an item without a taskGroupId by its depth alone', () => {
    const file = chainOf(SETTINGS_CONSTANTS.maxGroupDepth)
    let deepest = file['scheduleData'].taskGroupTree[0]
    while (deepest.children !== undefined) deepest = deepest.children[0]
    deepest.children = [{}]
    const reading = read(file)
    expect(reading.ok === false && reading.ruleFaults?.map(({ rule, what }) => [rule, what])).toEqual([['IV-5', expect.stringMatching(/^an item without a taskGroupId sits at depth 6/)]])
  })

  it('refuses a tree thousands of levels deep without breaking', () => {
    const file = fileOf()
    file['scheduleData'].taskGroupTree = 'the tree'
    const text = JSON.stringify(file).replace('"the tree"', `${`[{"taskGroupId":"${DESIGN}","children":`.repeat(3000)}[]${'}]'.repeat(3000)}`)
    const reading = documentFromJson(text, VERSION)
    expect(reading).toMatchObject({ ok: false, reason: 'IV-5' })
  })
})

const HISTORY = { maxSteps: NOT_STORED_LIMITS['S-94'], maxTotalSizeBytes: 50_000_000 }

const STAMPED = { lastEditedBy: { type: 'agent', name: 'before' }, documentUpdatedAt: '2027-01-01T00:00:00Z', scheduleDataUpdatedAt: '2027-01-01T00:00:00Z' } as const

function heldAfter(document: Document, command: DocumentCommand): HeldDocument {
  let held: HeldDocument = { document, history: emptyHistory<ChangeStep>() }
  const outcome = applyDocumentChange(
    {
      defaultTaskGroupName: 'group',
      newTaskGroupId: rowIdOf(50),
      expectedStamp: document.documentStamp,
      commands: [command],
      moment: { isGestureInFlight: false, isEditingInPlace: false, isQuestionAsked: false, isDeliveringNotices: false },
      historyLimits: HISTORY,
      settingsLimits: { zoomMin: NOT_STORED_ZOOM_BOUNDS['S-97'], zoomMax: NOT_STORED_ZOOM_BOUNDS['S-98'], taskGroupLanesWidthWithoutTaskGroupPanel: 982 },
      editedBy: 'after',
      updatedAt: '2027-01-02T00:00:00Z',
    },
    { read: () => held, replace: (next) => void (held = next) },
    { deliver: () => undefined },
  )
  expect(outcome.ok, JSON.stringify(outcome)).toBe(true)
  return held
}

const writtenTo = (document: Document, command: DocumentCommand): Document => heldAfter(document, command).document

// Spec: SCN-996, IMPS-2436
describe('SCN-996: a show mode set back to automatic is not written', () => {
  const document = heldWith({ [DESIGN]: { showMode: 'hidden' }, [TEST]: { minHeightPx: 80 } })

  it('writes only the rows that a setting is given for', () => {
    expect(fileOf(document)['documentSettings'].taskGroupDisplaySettings).toEqual([{ taskGroupId: DESIGN, showMode: 'hidden' }, { taskGroupId: TEST, minHeightPx: 80 }])
    const file = fileOf(writtenTo(document, { type: 'setTaskGroupShowMode', taskGroupId: DESIGN, showMode: 'automatic' }))
    expect(file['documentSettings'].taskGroupDisplaySettings).toEqual([{ taskGroupId: TEST, minHeightPx: 80 }])
    expect(JSON.stringify(file['scheduleData'])).not.toContain('showMode')
  })

  // Why: the commands clear the held value before the writer sees it, so only a document handed over as is reaches this rule.
  it('leaves out a show mode that GRS holds as automatic, and keeps the height of that row', () => {
    const file = fileOf(heldWith({ [DESIGN]: { showMode: 'automatic' }, [TEST]: { showMode: 'automatic', minHeightPx: 80 } }))
    expect(file['documentSettings'].taskGroupDisplaySettings).toEqual([{ taskGroupId: TEST, minHeightPx: 80 }])
  })

  it('writes no taskGroupDisplaySettings when no row has a setting', () => {
    expect(fileOf()['documentSettings']).not.toHaveProperty('taskGroupDisplaySettings')
  })

  it.each([
    ['moveTaskGroup', { type: 'moveTaskGroup', taskGroupId: DESIGN, siblingIndex: 1, showMode: 'automatic' }, DESIGN],
    ['createTaskGroup', { type: 'createTaskGroup', id: rowIdOf(60), siblingIndex: 0, showMode: 'automatic' }, rowIdOf(60)],
    ['pasteTaskGroupSubtree', { type: 'pasteTaskGroupSubtree', sourceTaskGroupId: DESIGN, newTaskGroupIdBySourceTaskGroupId: { [DESIGN]: rowIdOf(61), [SCREEN]: rowIdOf(62) }, showMode: 'automatic' }, rowIdOf(61)],
  ] as const)('%s with automatic leaves no show mode on the task group', (_label, command, id) => {
    expect(groupIn(writtenTo(document, command as DocumentCommand), id)).not.toHaveProperty('showMode')
  })

  it('changes nothing when a row without a show mode is set to automatic', () => {
    expect(writtenTo(document, { type: 'setTaskGroupShowMode', taskGroupId: TEST, showMode: 'automatic' })).toBe(document)
  })
})

// Spec: SCN-997, IMPS-2436, OP-6
describe('SCN-997: a setting that does not fit reads as absent, and the others stay', () => {
  function readWith(...settings: readonly FileObject[]) {
    const file = fileOf()
    file['documentSettings'].taskGroupDisplaySettings = settings
    const reading = read(file)
    if (!reading.ok) throw new Error(JSON.stringify(reading.faults))
    return reading
  }

  it('drops the misspelled show mode alone', () => {
    const { document } = readWith({ taskGroupId: DESIGN, showMode: 'hiden', minHeightPx: 80 }, { taskGroupId: TEST, showMode: 'hidden' })
    expect(groupIn(document, DESIGN)).not.toHaveProperty('showMode')
    expect(groupIn(document, DESIGN).minHeightPx).toBe(80)
    expect(groupIn(document, TEST).showMode).toBe('hidden')
  })

  it('drops a height that is no whole number, and lifts one below 1 to 1', () => {
    const { document, clampedCount } = readWith({ taskGroupId: DESIGN, showMode: 'hidden', minHeightPx: 80.5 }, { taskGroupId: TEST, minHeightPx: 0 })
    expect(groupIn(document, DESIGN)).not.toHaveProperty('minHeightPx')
    expect(groupIn(document, DESIGN).showMode).toBe('hidden')
    expect(groupIn(document, TEST).minHeightPx).toBe(1)
    expect(clampedCount).toBe(1)
  })
})

// Spec: SCN-998, IMPS-2437
describe('SCN-998: how the rows look moves documentUpdatedAt alone', () => {
  const document: Document = { ...heldWith(), documentStamp: STAMPED }

  it.each([
    ['folding', { type: 'setTaskGroupShowMode', taskGroupId: DESIGN, showMode: 'hidden' }],
    ['folding by its button', { type: 'collapseBelow', pressedTarget: { type: 'taskGroup', taskGroupId: DESIGN } }],
    ['pinning', { type: 'pinTaskGroup', taskGroupId: DESIGN }],
    ['changing the height', { type: 'editTaskGroup', taskGroupId: DESIGN, set: { minHeightPx: 80 } }],
  ] as const)('%s', (_label, command) => {
    const stamp = writtenTo(document, command as DocumentCommand).documentStamp
    expect(stamp?.documentUpdatedAt).toBe('2027-01-02T00:00:00Z')
    expect(stamp?.scheduleDataUpdatedAt).toBe(STAMPED.scheduleDataUpdatedAt)
  })

  it.each([
    ['renaming a task group', { type: 'editTaskGroup', taskGroupId: DESIGN, set: { name: 'Renamed', minHeightPx: 80 } }],
    ['moving a task group', { type: 'moveTaskGroup', taskGroupId: TEST, siblingIndex: 0, showMode: 'hidden' }],
  ] as const)('%s with such a change moves scheduleDataUpdatedAt too', (_label, command) => {
    expect(writtenTo(document, command as DocumentCommand).documentStamp?.scheduleDataUpdatedAt).toBe('2027-01-02T00:00:00Z')
  })
})

// Spec: SCN-1003, SCN-1004, IMPS-2436
describe('the settings of a row go and come with its task group', () => {
  const document = writtenTo(heldWith({ [DESIGN]: { minHeightPx: 80 } }), { type: 'pinTaskGroup', taskGroupId: DESIGN })
  const settingsIn = (one: Document): FileObject => fileOf(one)['documentSettings']

  it('SCN-1003: deleting drops the height and the pin from the file, and one undo brings both back', () => {
    const held = heldAfter(document, { type: 'deleteTaskGroup', taskGroupId: DESIGN })
    expect(settingsIn(held.document)).not.toHaveProperty('taskGroupDisplaySettings')
    expect(settingsIn(held.document)).not.toHaveProperty('pinnedTaskGroupIds')
    expect(settingsIn(undoEdit(held).next.document)).toMatchObject({ taskGroupDisplaySettings: [{ taskGroupId: DESIGN, minHeightPx: 80 }], pinnedTaskGroupIds: [DESIGN] })
  })

  it('SCN-1004: the copy of a task group holds the height too, and no pin', () => {
    const copied = writtenTo(document, { type: 'pasteTaskGroupSubtree', sourceTaskGroupId: DESIGN, newTaskGroupIdBySourceTaskGroupId: { [DESIGN]: rowIdOf(60), [SCREEN]: rowIdOf(61) } })
    const { taskGroupDisplaySettings, pinnedTaskGroupIds } = settingsIn(copied)
    expect(taskGroupDisplaySettings.filter((one: FileObject) => one['minHeightPx'] === 80).map((one: FileObject) => one['taskGroupId']).sort()).toEqual([DESIGN, rowIdOf(60)].sort())
    expect(pinnedTaskGroupIds).toEqual([DESIGN])
  })
})

// Spec: SCN-1005, IMPS-2435
it('SCN-1005: siblings of one place keep their order, and one without a place comes last, in the tree and in tasks', () => {
  const held = heldWith()
  const [first, second, third] = held.scheduleData.tasks ?? []
  const placed = new Map([[DESIGN, 0], [TEST, 0]])
  const taskGroups = [SCREEN, DESIGN, TEST].map((id) => {
    const { siblingIndex: _place, parentTaskGroupId: _parent, ...group } = groupIn(held, id)
    return { ...group, ...(placed.has(id) ? { siblingIndex: 0 } : {}) }
  })
  const { siblingIndex: _place, ...unplaced } = third!
  const written = fileOf({ ...held, scheduleData: { ...held.scheduleData, taskGroups, tasks: [unplaced, { ...second!, siblingIndex: 0 }, { ...first!, siblingIndex: 0 }] } })
  expect(written['scheduleData'].taskGroupTree).toEqual([{ taskGroupId: DESIGN }, { taskGroupId: TEST }, { taskGroupId: SCREEN }])
  expect(written['scheduleData'].tasks.map((task: FileObject) => task['uid'])).toEqual([second!.uid, first!.uid, third!.uid])
})

// Spec: SCN-1000, IMPS-2438
describe('SCN-1000: the AI reads and hands over the shape of the published schema', () => {
  it('readDocument answers a document that fits the schema, before and after a move', async () => {
    const api = agentApiOf(await windowStage(heldWith()))
    const answered = api.readDocument(true, [], [])
    expect(validateDocument(JSON.parse(JSON.stringify(answered))).errors).toEqual([])
    expect(answered.scheduleData.taskGroupTree).toEqual([{ taskGroupId: DESIGN, children: [{ taskGroupId: SCREEN }] }, { taskGroupId: TEST }])
    const outcome = api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'moveTaskGroup', taskGroupId: SCREEN, siblingIndex: 0 }] })
    expect(outcome).toMatchObject({ isAccepted: true })
    expect(api.readDocument(false, [], ['taskGroupTree']).scheduleData.taskGroupTree).toEqual([{ taskGroupId: SCREEN }, { taskGroupId: DESIGN }, { taskGroupId: TEST }])
  })

  it('importDocument refuses a tree that does not match, and names the place', async () => {
    const api = agentApiOf(await windowStage(heldWith()))
    const { taskGroupTree: _tree, ...scheduleData } = grsJsonDocumentOf(heldWith()).scheduleData
    const outcome = await api.importDocument({ document: { grsJsonVersion: VERSION, scheduleData: { ...scheduleData, taskGroupTree: [{ taskGroupId: DESIGN }, { taskGroupId: TEST }] } } })
    expect(outcome).toMatchObject({
      isAccepted: false,
      refusal: { reason: 'documentInvalid', documentFaults: [{ jsonPointer: '/scheduleData/taskGroups/1', reason: 'documentInvalid' }] },
    })
  })

  // Spec: IV-29, IV-1, AM-8, AV-3
  it.each<[string, object, (file: FileObject) => void]>([
    ['a pin held twice', { jsonPointer: '/documentSettings/pinnedTaskGroupIds/1', message: expect.stringContaining(TEST) }, (file) =>
      void (file['documentSettings'].pinnedTaskGroupIds = [TEST, TEST])],
    ['a uid held twice', { reason: 'duplicateKey' }, (file) => void (file['scheduleData'].tasks[1].uid = 1)],
  ])('importDocument refuses %s as documentInvalid, and names the place', async (_label, fault, bend) => {
    const file = fileOf()
    bend(file)
    const outcome = await agentApiOf(await windowStage(heldWith())).importDocument({ grsJsonText: JSON.stringify(file) })
    expect(outcome).toMatchObject({ isAccepted: false, refusal: { reason: 'documentInvalid', documentFaults: [fault] } })
  })
})

// Spec: IMPS-2177, IMPS-2269, IV-26
describe('GoodRelax Scheduler Command Line Interface tells a file whose tree does not match', () => {
  function folderWithUnplacedGroup(): string {
    const file = fileOf()
    file['scheduleData'].taskGroupTree.pop()
    return makeFolder({ [PLAN]: textOf(file) })
  }

  it('refuses to read it, and names the place', async () => {
    const refusal = refusalOf(await runCli(folderWithUnplacedGroup(), ['readTasks', PLAN]))
    expect(refusal).toMatchObject({ refusedBy: 'page', reason: 'documentInvalid' })
    expect(refusal['documentFaults']).toHaveLength(1)
    expect(refusal['documentFaults'][0]).toMatchObject({ reason: 'documentInvalid', message: expect.stringContaining(TEST) })
  })

  it('validateDocument counts it as documentInvalid and runs the other checks', async () => {
    const checks = answerOf(await runCli(folderWithUnplacedGroup(), ['validateDocument', PLAN]))['checks'] as FileObject[]
    const byKind = new Map(checks.map((check) => [check['checkKind'], check]))
    expect(byKind.get('schemaViolation')).toMatchObject({ hasRun: true, problemCount: 0 })
    expect(byKind.get('documentInvalid')).toMatchObject({ hasRun: true, problemCount: 1 })
    expect(byKind.get('actualFinishWithoutActualStart')).toMatchObject({ hasRun: true, problemCount: 0 })
  })
})

// Spec: IMPS-2242, IV-1
it('an edit of a file that holds one task group id twice is refused for the id, not for the tree', async () => {
  const file = fileOf()
  file['scheduleData'].taskGroups.push({ ...file['scheduleData'].taskGroups[0] })
  const refusal = refusalOf(await apply(makeFolder({ [PLAN]: textOf(file) }), [renameOf(2, 'Renamed')]))
  expect(JSON.stringify(refusal)).not.toContain('taskGroupTree')
  expect(refusal['documentFaults']).toMatchObject([{ jsonPointer: expect.stringContaining('/scheduleData/taskGroups/') }])
})

// Spec: SCN-350, IMPS-2170, IMPS-2241
describe('GoodRelax Scheduler Command Line Interface tells the order of sibling tasks', () => {
  function inOrder(uids: readonly number[]): string {
    const file = fileOf()
    const tasks = file['scheduleData'].tasks as FileObject[]
    file['scheduleData'].tasks = uids.map((uid) => tasks.find((task) => task['uid'] === uid))
    return textOf(file)
  }

  it('SCN-350: readDocumentDifferences tells two swapped siblings as siblingIndex alone', async () => {
    const folder = makeFolder({ [PLAN]: inOrder([2, 1, 3]), 'before.json': inOrder([1, 2, 3]) })
    const answer = answerOf(await runCli(folder, ['readDocumentDifferences', PLAN, '--beforeDocument', 'before.json']))
    expect(answer['changedTasks']).toEqual([
      { taskUid: 1, field: 'siblingIndex', before: 0, after: 1 },
      { taskUid: 2, field: 'siblingIndex', before: 1, after: 0 },
    ])
  })

  it('a dry run tells the renamed field, and no siblingIndex as changed on open', async () => {
    const ran = await apply(makeFolder({ [PLAN]: inOrder([1, 2, 3]) }), [renameOf(2, 'Renamed')], {}, PLAN, ['--dryRun'])
    expect(answerOf(ran)).toMatchObject({ changedTasks: [{ taskUid: 2, field: 'name', after: 'Renamed' }], changedTasksOnOpen: [] })
  })
})

// Spec: FR-095, T-342, IV-20
it('a file without taskGroups is told by IV-20, not by its tree', () => {
  const file = fileOf()
  delete file['scheduleData'].taskGroups
  delete file['scheduleData'].tasks
  const document = opened(file)
  const verdict = validateImportedDocument({ document, fileFormat: 'grsJson', byteLength: 1, emptyRowTaskUids: [] })
  expect(verdict.ok === false && verdict.refusals.map((one) => one.rule)).toContain('IV-20')
})
