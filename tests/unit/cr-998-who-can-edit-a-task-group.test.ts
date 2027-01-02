// File: cr-998-who-can-edit-a-task-group.test: CR-998: who can edit a task group is a list of IDs (allowedEditorIds), from the file to the notice (SCN-956 to SCN-962).
import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'
import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/json-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { notificationElement } from '../../src/framework/dom-screen-surface/notifications-drawing'
import { editDocument, type DocumentCommand } from '../../src/use-case/edit-document/edit-document'
import { importDocument } from '../../src/use-case/import-document/import-document'
import { convertSemver1ToSemver2 } from '../../tools/grs-json-converter/semver-1-to-2.mjs'
import { relocateSettingsInSemver2 } from '../../tools/grs-json-converter/relocate-settings-in-2.mjs'
import { GROUP_ID, documentOf, panelOf, taskOf } from '../contract/cr-606-stage'
import { OPEN_CHOOSER, closeImportReport, here, jsonBytes, partName, reasonWords, replaceWith, shellStage } from '../contract/cr-610-file-flow-stage'
import { exportStage, restoreAnimationFrames } from '../contract/w3-t3-frame-stage'
import { stage as browserStage, styleMap, type FakeElement } from '../fixtures/fake-browser'
import { heldDocumentOf } from '../fixtures/grs-json-file-document'
import { betaOpenRefusals } from './grs-json-converter/beta-opens'

afterEach(restoreAnimationFrames)

const LIMITS = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }
const ALLOWED = ['taro@example.com']
const OPEN_GROUP_ID = 'open'
const SYSTEM_ID = 'aaaaaaaa-0000-4000-8000-000000000001'
const UI_ID = 'aaaaaaaa-0000-4000-8000-000000000002'
const OPERATIONS_ID = 'aaaaaaaa-0000-4000-8000-000000000003'
const OTHER_ID = 'aaaaaaaa-0000-4000-8000-000000000004'
const NAMES: Readonly<Record<string, string>> = { [SYSTEM_ID]: 'System design', [UI_ID]: 'UI design', [OPERATIONS_ID]: 'Operations design', [OTHER_ID]: 'Other' }

const open = documentOf({ tasks: [taskOf(1, { name: 'Design' })] })
const openGroup = open.scheduleData.taskGroups![0]!
const restricted: Document = { ...open, scheduleData: { ...open.scheduleData, taskGroups: [
  { ...openGroup, name: 'Plan', allowedEditorIds: ALLOWED },
  { ...openGroup, id: OPEN_GROUP_ID, name: 'Work', siblingIndex: 1 },
] } }

const resultOf = (document: Document, command: DocumentCommand): Document => {
  const result = editDocument(document, command, LIMITS, 'Task group')
  if (!result.ok) throw new Error(JSON.stringify(result.refusals))
  return result.document
}

// Spec: FR-111, GP-1, IMPS-287, RS-61
it('SCN-956: the next step of RS-61 ends in an edited copy of the task, and the source stays', () => {
  const placement = { taskGroupIdBySourceTaskUid: { 1: OPEN_GROUP_ID }, shiftElapsedMinutes: 0 }
  const pasted = resultOf(restricted, { type: 'pasteTasks', sourceTaskUids: [1], placement })
  const copy = pasted.scheduleData.tasks!.find((one) => one.uid !== 1)!
  const edited = resultOf(pasted, { type: 'editTask', taskUid: copy.uid, set: { name: 'Detailed design' } })
  expect(edited.scheduleData.tasks!.map((one) => [one.name, one.grs.taskGroupId])).toEqual(
    expect.arrayContaining([['Design', GROUP_ID], ['Detailed design', OPEN_GROUP_ID]]))
})

// Spec: FR-006, GP-1
it('SCN-957: the Properties Panel of the task group shows no field of the allowed editors', () => {
  const panel = JSON.stringify(panelOf(restricted, null, [GROUP_ID]))
  expect(panel).toContain('"row":"PR-20"')
  expect(panel).not.toContain('taro@example.com')
  expect(panel).not.toContain('allowedEditor')
  expect(panel).not.toContain('\u7de8\u96c6\u3067\u304d\u308b')
})

// Spec: FR-111, GP-1, AV-4
describe('SCN-958: an agent cannot write or clear allowedEditorIds', () => {
  const write = { type: 'editTaskGroup', taskGroupId: GROUP_ID, set: { allowedEditorIds: ['hanako@example.com'] } } as const
  const clear = { type: 'editTaskGroup', taskGroupId: GROUP_ID, clear: ['/allowedEditorIds'] } as const
  it.each([
    ['holds', 'write', restricted, write, 'userNotConfirmedAsAllowedEditor'],
    ['holds', 'clear', restricted, clear, 'userNotConfirmedAsAllowedEditor'],
    ['lacks', 'write', open, write, 'notImplemented'],
    ['lacks', 'clear', open, clear, 'notImplemented'],
  ] as const)('a task group that %s the list: %s is refused', (_held, _how, document, command, reason) => {
    const stage = exportStage(document)
    const api = installAgentApi({ ...stage.loop.agentApiSeams(), writerName: 'test agent', schemaVersion: '2026-01-01T00:00:00Z' } as never)
    const before = structuredClone(stage.loop.document())
    expect(api.applyCommands({ expectedStamp: api.readStamp(), commands: [command] })).toMatchObject({
      isAccepted: false, refusal: { commandRefusals: [{ commandType: 'editTaskGroup', reason }] },
    })
    expect(stage.loop.document()).toEqual(before)
  })
  it('the height of a restricted task group stays free', () => {
    expect(resultOf(restricted, { type: 'editTaskGroup', taskGroupId: GROUP_ID, set: { minHeightPx: 80 } }).scheduleData.taskGroups![0]!.minHeightPx).toBe(80)
  })
})

/** @purity pure */
function planOf(groupIds: readonly string[], name: string, restrictedIds: readonly string[] = []): Document {
  const base = here()
  const task = base.scheduleData.tasks![0]!
  const group = base.scheduleData.taskGroups![0]!
  return { ...base, scheduleData: {
    ...base.scheduleData,
    tasks: groupIds.map((id, index) => ({ ...task, uid: index + 1, name: `${name} ${index + 1}`, siblingIndex: index, grs: { ...task.grs, taskGroupId: id } })),
    taskGroups: groupIds.map((id, index) => ({
      ...group, id, name: NAMES[id]!, siblingIndex: index, ...(restrictedIds.includes(id) ? { allowedEditorIds: ALLOWED } : {}),
    })),
  } }
}

const wordsOfRefusedMerge = JSON.parse(readFileSync('docs/spec/_source/display-words.json', 'utf8')).reasons
  .find((one: { readonly specTableRowId: string }) => one.specTableRowId === 'RS-147') as Readonly<Record<'line' | 'lineTask' | 'lineMore', { readonly ja: string }>>
const groupLine = (name: string): string => wordsOfRefusedMerge.line.ja.replace('{taskGroupName}', name)
const taskLine = (name: string, group: string): string => wordsOfRefusedMerge.lineTask.ja.replace('{taskName}', name).replace('{taskGroupName}', group)

// Spec: MG-21, RS-147
it('SCN-959: RS-147 lists every task group to delete from the copy, in the order of the file, and no other', async () => {
  const built = await shellStage()
  const ids = [SYSTEM_ID, UI_ID, OPERATIONS_ID]
  await replaceWith(built, built.file('plan.json', jsonBytes(planOf(ids, 'Old', ids))))
  const before = built.loop.document()
  const whole = planOf(ids, 'New')
  const incoming = { ...whole, scheduleData: { ...whole.scheduleData,
    tasks: whole.scheduleData.tasks!.filter((one) => one.grs.taskGroupId !== UI_ID),
    taskGroups: whole.scheduleData.taskGroups!.filter((one) => one.id !== UI_ID),
  } }
  await built.open(built.file('other.json', jsonBytes(incoming)))
  await built.press(OPEN_CHOOSER(), 'IC-72')
  await built.press(partName('U-61'), 'IC-95')
  await closeImportReport(built)
  const told = built.last().notifications
  expect(told.flatMap((one) => one.raisedNotifications.map(({ reason }) => reason))).toEqual(['RS-147'])
  expect(told[0]!.text).toBe(reasonWords('RS-147').text.ja)
  expect(told[0]!.nextSteps.slice(0, -1)).toEqual([groupLine('System design'), groupLine('Operations design')])
  // Spec: NT-9
  const box = notificationElement(browserStage().host as never, told[0]!) as unknown as FakeElement
  expect(styleMap(box).get('display')).toBe('grid')
  const below = box.children.filter((one) => styleMap(one).get('grid-column') === '1/-1')
  expect(below.map((one) => one.textContent)).toEqual(told[0]!.nextSteps)
  expect(built.loop.document()).toEqual(before)
})

const mergeOf = (current: Document, incoming: Document) => importDocument({
  current, incoming, choice: 'merge', format: 'grsJson', merge: { mapping: { kind: 'allSame' } },
  isValidationPassed: true, isAnotherOpenInProgress: false, isUnsavedEditsDiscardConfirmed: true,
  defaultSettings: {}, importSessionId: 'merge-session',
})

// Spec: MG-21, GP-7, RS-147
it('SCN-960: after the named task groups are deleted from a copy of the file, the copy merges and the restricted tasks stay', () => {
  const current = planOf([SYSTEM_ID], 'Old', [SYSTEM_ID])
  const incoming = planOf([SYSTEM_ID, OTHER_ID], 'New', [SYSTEM_ID])
  expect(mergeOf(current, incoming)).toMatchObject({ ok: false, refusal: { rule: 'MG-21', itemsToDelete: [{ kind: 'taskGroup', taskGroupName: 'System design' }] } })
  const copy = resultOf(incoming, { type: 'deleteTaskGroup', taskGroupId: SYSTEM_ID })
  const merged = mergeOf(current, copy)
  if (!merged.ok) throw new Error(JSON.stringify(merged.refusal))
  const { tasks, taskGroups } = merged.document.scheduleData
  expect(tasks!.map((one) => [one.name, one.grs.taskGroupId])).toEqual([['Old 1', SYSTEM_ID], ['New 2', OTHER_ID]])
  expect(taskGroups!.find((one) => one.id === SYSTEM_ID)).toEqual(current.scheduleData.taskGroups![0])
})

type Row = { readonly uid: number; readonly name?: string; readonly group: string; readonly parent?: number }

/** @purity pure */
function planWith(groups: readonly { readonly id: string; readonly parent?: string; readonly isRestricted?: boolean }[], rows: readonly Row[]): Document {
  const base = here()
  const task = base.scheduleData.tasks![0]!
  return { ...base, scheduleData: {
    ...base.scheduleData,
    tasks: rows.map(({ uid, name, group, parent }, index) => ({
      ...task, uid, name: name ?? `Task ${uid}`, siblingIndex: index, grs: { ...task.grs, taskGroupId: group }, ...(parent === undefined ? {} : { parentTaskUid: parent }),
    })),
    taskGroups: groups.map(({ id, parent, isRestricted }, index) => ({
      ...base.scheduleData.taskGroups![0]!, id, name: NAMES[id]!, siblingIndex: index,
      ...(parent === undefined ? {} : { parentTaskGroupId: parent }), ...(isRestricted === true ? { allowedEditorIds: ALLOWED } : {}),
    })),
  } }
}

const itemsOf = (current: Document, incoming: Document) => {
  const merged = mergeOf(current, incoming)
  if (merged.ok || merged.refusal.reason !== 'mergeIntoReadOnlyTaskGroup') return []
  return merged.refusal.itemsToDelete
}

/** @purity pure */
function copyAfter(copy: Document, items: ReturnType<typeof itemsOf>): Document {
  const groupIdOf = (name: string | null): string => copy.scheduleData.taskGroups!.find((one) => one.name === name)!.id
  return items.reduce((document, item) => {
    const taskGroupId = groupIdOf(item.taskGroupName)
    if (item.kind === 'taskGroup') return resultOf(document, { type: 'deleteTaskGroup', taskGroupId })
    const task = document.scheduleData.tasks!.find((one) => one.name === item.taskName && one.grs.taskGroupId === taskGroupId)!
    return resultOf(document, { type: 'deleteTask', taskUid: task.uid })
  }, copy)
}

// Spec: MG-21, GP-1, RS-147
it('SCN-963: a task that the file holds in another task group is named alone, and the copy without the task merges', () => {
  const current = planWith([{ id: SYSTEM_ID, isRestricted: true }], [{ uid: 1, name: 'Basic design', group: SYSTEM_ID }])
  const incoming = planWith([{ id: OTHER_ID }], [{ uid: 1, name: 'Basic design', group: OTHER_ID }, { uid: 2, name: 'Mockup', group: OTHER_ID }])
  const items = itemsOf(current, incoming)
  expect(items).toEqual([{ kind: 'task', taskName: 'Basic design', taskGroupName: 'Other' }])
  const merged = mergeOf(current, copyAfter(incoming, items))
  if (!merged.ok) throw new Error(JSON.stringify(merged.refusal))
  expect(merged.document.scheduleData.tasks!.map((one) => one.name)).toEqual(['Basic design', 'Mockup'])
  expect(merged.document.scheduleData.tasks![0]).toEqual(current.scheduleData.tasks![0])
})

// Spec: MG-21, GP-7
it('MG-21: a task in a task group that the file restricts leaves the copy with its task group, which the copy lets a person delete', () => {
  const current = planWith([{ id: SYSTEM_ID, isRestricted: true }], [{ uid: 1, group: SYSTEM_ID }])
  const incoming = planWith([{ id: OTHER_ID, isRestricted: true }, { id: UI_ID }], [
    { uid: 1, group: OTHER_ID }, { uid: 2, group: OTHER_ID }, { uid: 3, group: UI_ID, parent: 1 }, { uid: 4, group: UI_ID },
  ])
  const items = itemsOf(current, incoming)
  expect(items).toEqual([{ kind: 'taskGroup', taskGroupName: 'Other' }])
  const copy = copyAfter(incoming, items)
  expect(copy.scheduleData.tasks!.map((one) => one.uid)).toEqual([4])
  expect(mergeOf(current, copy).ok).toBe(true)
})

// Spec: MG-21
it('MG-21: a nested task group or a child task that leaves with another item is not listed', () => {
  const current = planWith([{ id: SYSTEM_ID, isRestricted: true }], [1, 2, 3, 4].map((uid) => ({ uid, group: SYSTEM_ID })))
  const incoming = planWith([{ id: OTHER_ID }, { id: UI_ID, parent: OTHER_ID }, { id: OPERATIONS_ID }], [
    { uid: 1, group: OTHER_ID }, { uid: 2, group: UI_ID }, { uid: 3, group: OPERATIONS_ID }, { uid: 4, group: OPERATIONS_ID, parent: 3 }, { uid: 5, group: OPERATIONS_ID },
  ])
  const items = itemsOf(current, incoming)
  expect(items).toEqual([{ kind: 'taskGroup', taskGroupName: 'Other' }, { kind: 'task', taskName: 'Task 3', taskGroupName: 'Operations design' }])
  expect(mergeOf(current, copyAfter(incoming, items)).ok).toBe(true)
})

// Spec: MG-21, GP-1, GP-7
// Why: the answer is checked against the real deletions over every placement of three tasks, so no case relies on a hand-picked tree.
it('MG-21: for every placement of three tasks, a person can make the listed deletions, and the copy then merges', () => {
  const ids = [SYSTEM_ID, UI_ID, OTHER_ID]
  const current = planWith([{ id: SYSTEM_ID, isRestricted: true }, { id: UI_ID }], [{ uid: 1, group: SYSTEM_ID }, { uid: 2, group: UI_ID }, { uid: 3, group: SYSTEM_ID }])
  let refusedCount = 0
  for (let code = 0; code < 27 * 6 * 2 * 8; code += 1) {
    const [place, rest] = [code % 27, Math.floor(code / 27)]
    const [parents, more] = [rest % 6, Math.floor(rest / 6)]
    const [isNested, restricted] = [more % 2 === 1, Math.floor(more / 2)]
    const groupAt = (index: number): string => ids[Math.floor(place / 3 ** index) % 3]!
    const incoming = planWith(
      ids.map((id, index) => ({ id, isRestricted: ((restricted >> index) & 1) === 1, ...(isNested && index === 2 ? { parent: UI_ID } : {}) })),
      [
        { uid: 1, group: groupAt(0) },
        { uid: 2, group: groupAt(1), ...(parents % 2 === 1 ? { parent: 1 } : {}) },
        { uid: 3, group: groupAt(2), ...(parents >= 2 ? { parent: parents >= 4 ? 2 : 1 } : {}) },
      ])
    const items = itemsOf(current, incoming)
    if (items.length === 0) continue
    refusedCount += 1
    const merged = mergeOf(current, copyAfter(incoming, items))
    if (!merged.ok) throw new Error(`${code}: ${JSON.stringify(merged.refusal)}`)
  }
  expect(refusedCount).toBe(27 * 6 * 2 * 8)
})

// Spec: MG-21, RS-147
it('SCN-964: RS-147 shows ten items and the count of the rest, and the copy merges after the second round', async () => {
  const uids = Array.from({ length: 12 }, (_one, index) => index + 1)
  const current = planWith([{ id: SYSTEM_ID, isRestricted: true }], uids.map((uid) => ({ uid, group: SYSTEM_ID })))
  const incoming = planWith([{ id: OTHER_ID }], [...uids, 13].map((uid) => ({ uid, group: OTHER_ID })))
  const built = await shellStage()
  await replaceWith(built, built.file('plan.json', jsonBytes(current)))
  const linesOnMerging = async (copy: Document): Promise<readonly string[]> => {
    await built.open(built.file('copy.json', jsonBytes(copy)))
    await built.press(OPEN_CHOOSER(), 'IC-72')
    await built.press(partName('U-61'), 'IC-95')
    await closeImportReport(built)
    return built.last().notifications.flatMap((one) => one.raisedNotifications.some(({ reason }) => reason === 'RS-147') ? one.nextSteps.slice(0, -1) : [])
  }
  const all = itemsOf(current, incoming)
  expect(await linesOnMerging(incoming)).toEqual([...uids.slice(0, 10).map((uid) => taskLine(`Task ${uid}`, 'Other')), wordsOfRefusedMerge.lineMore.ja.replace('{count}', '2')])
  const second = copyAfter(incoming, all.slice(0, 10))
  expect(itemsOf(current, second)).toEqual(all.slice(10))
  expect(mergeOf(current, copyAfter(second, all.slice(10))).ok).toBe(true)
})

// Spec: MG-21, MG-8
it('MG-21: an MSPDI file names the task, because the overwrite keeps the restricted task group', () => {
  const current = planWith([{ id: SYSTEM_ID, isRestricted: true }], [{ uid: 1, group: SYSTEM_ID }])
  const incoming = planWith([{ id: OTHER_ID }], [{ uid: 1, group: OTHER_ID }, { uid: 2, group: OTHER_ID }])
  const mspdi = (copy: Document) => importDocument({
    current, incoming: copy, choice: 'merge', format: 'mspdi', merge: { mapping: { kind: 'allSame' } },
    isValidationPassed: true, isAnotherOpenInProgress: false, isUnsavedEditsDiscardConfirmed: true, defaultSettings: {}, importSessionId: 'merge-session',
  })
  expect(mspdi(incoming)).toMatchObject({ ok: false, refusal: { itemsToDelete: [{ kind: 'task', taskName: 'Task 1', taskGroupName: 'Other' }] } })
  expect(mspdi(resultOf(incoming, { type: 'deleteTask', taskUid: 1 })).ok).toBe(true)
})

const GROUP_NAME_NOTE = 'DATA LOSS: The converter dropped TaskGroup.allowedEditorGroupName. Everyone can edit the task groups that had an allowedEditorGroupName'

// Spec: JCR-51, FR-073
it('SCN-961: the converter drops the group name of a 1.x file, tells it once, makes no ID from it, and GRS opens the result', () => {
  // Why: a 1.x file holds the rows in the shape GRS holds today (CR-1003).
  const plan = heldDocumentOf(JSON.parse(jsonFromDocument(planOf([SYSTEM_ID, OTHER_ID], 'Old'))))
  const former = { ...plan, grsJsonVersion: '1.1.0', scheduleData: { ...plan.scheduleData,
    taskGroups: plan.scheduleData.taskGroups.map((one: object) => ({ ...one, allowedEditorGroupName: 'Plan editors' })),
  } }
  const result = convertSemver1ToSemver2(former, '2.0.0')
  if (!result.ok) throw new Error(result.message)
  const relocated = relocateSettingsInSemver2(result.doc)
  if (!relocated.ok) throw new Error(relocated.message)
  const text = JSON.stringify(relocated.doc)
  expect(text).not.toContain('allowedEditor')
  expect(text).not.toContain('Plan editors')
  expect(result.notes.filter((one) => one.includes('allowedEditor'))).toEqual([GROUP_NAME_NOTE])
  expect(betaOpenRefusals(relocated.doc)).toEqual([])
  const without = convertSemver1ToSemver2({ ...plan, grsJsonVersion: '1.1.0' }, '2.0.0')
  expect(without.ok && without.notes.filter((one) => one.includes('allowedEditor'))).toEqual([])
})

// Spec: IMPS-1992, FR-111
describe('SCN-962: the file holds a list of one ID or more', () => {
  const textWith = (allowedEditorIds: unknown): string => {
    const plan = JSON.parse(jsonFromDocument(planOf([SYSTEM_ID], 'Old')))
    plan.scheduleData.taskGroups[0].allowedEditorIds = allowedEditorIds
    return JSON.stringify(plan)
  }
  it.each([[[]], [['']], ['taro@example.com'], [null]])('%j is refused', (held) => {
    expect(documentFromJson(textWith(held)).ok).toBe(false)
  })
  it('a list of a user and a group opens and is saved as written', () => {
    const held = ['taro@example.com', 'design-team@example.com']
    const read = documentFromJson(textWith(held))
    if (!read.ok) throw new Error(JSON.stringify(read.faults))
    expect(JSON.parse(jsonFromDocument(read.document)).scheduleData.taskGroups[0].allowedEditorIds).toEqual(held)
  })
  it.each([
    ['one ID of 513 characters', ['x'.repeat(513)]],
    ['two IDs with the same first 512 characters', [`${'x'.repeat(512)}@a`, `${'x'.repeat(512)}@b`]],
  ])('SCN-965: %s refuses the document whole, with no question that cuts the ID', (_case, held) => {
    const read = documentFromJson(textWith(held), '2.0.0')
    expect(read.ok).toBe(false)
    expect((read as { readonly repair?: unknown }).repair).toBeUndefined()
  })
  it('an ID of 512 characters opens whole', () => {
    expect(documentFromJson(textWith(['x'.repeat(512)]), '2.0.0').ok).toBe(true)
  })
  it('the former key is refused in a 2.0.0 file', () => {
    const plan = JSON.parse(jsonFromDocument(planOf([SYSTEM_ID], 'Old')))
    plan.scheduleData.taskGroups[0].allowedEditorGroupName = 'Plan editors'
    expect(documentFromJson(JSON.stringify(plan)).ok).toBe(false)
  })
})
