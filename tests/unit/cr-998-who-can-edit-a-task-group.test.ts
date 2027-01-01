// File: cr-998-who-can-edit-a-task-group.test: CR-998: who can edit a task group is a list of IDs (allowedEditorIds), from the file to the notice (SCN-956 to SCN-962).
import { afterEach, describe, expect, it } from 'vitest'
import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/json-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { notificationElement } from '../../src/framework/dom-screen-surface/notifications-drawing'
import { editDocument, type DocumentCommand } from '../../src/use-case/edit-document/edit-document'
import { importDocument } from '../../src/use-case/import-document/import-document'
import { convertSemver1ToSemver2 } from '../../tools/grs-json-converter/semver-1-to-2.mjs'
import { GROUP_ID, documentOf, panelOf, taskOf } from '../contract/cr-606-stage'
import { OPEN_CHOOSER, closeImportReport, here, jsonBytes, partName, reasonWords, replaceWith, shellStage } from '../contract/cr-610-file-flow-stage'
import { exportStage, restoreAnimationFrames } from '../contract/w3-t3-frame-stage'
import { stage as browserStage, styleMap, type FakeElement } from '../fixtures/fake-browser'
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
  const placement = { taskGroupIdBySourceTaskUid: { 1: OPEN_GROUP_ID }, shiftMinutes: 0 }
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

// Spec: MG-21, RS-147
it('SCN-959: RS-147 lists every restricted task group that the merge would write to, in document order, and no other', async () => {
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
  expect(told[0]!.nextSteps.slice(0, -1)).toEqual(['\u30fbSystem design', '\u30fbOperations design'])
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
  expect(mergeOf(current, incoming)).toMatchObject({ ok: false, refusal: { rule: 'MG-21', taskGroupNames: ['System design'] } })
  const copy = resultOf(incoming, { type: 'deleteTaskGroup', taskGroupId: SYSTEM_ID })
  const merged = mergeOf(current, copy)
  if (!merged.ok) throw new Error(JSON.stringify(merged.refusal))
  const { tasks, taskGroups } = merged.document.scheduleData
  expect(tasks!.map((one) => [one.name, one.grs.taskGroupId])).toEqual([['Old 1', SYSTEM_ID], ['New 2', OTHER_ID]])
  expect(taskGroups!.find((one) => one.id === SYSTEM_ID)).toEqual(current.scheduleData.taskGroups![0])
})

const GROUP_NAME_NOTE = 'DATA LOSS: The converter dropped TaskGroup.allowedEditorGroupName. Everyone can edit the task groups that had an allowedEditorGroupName'

// Spec: JCR-51, FR-073
it('SCN-961: the converter drops the group name of a 1.x file, tells it once, makes no ID from it, and GRS opens the result', () => {
  const plan = JSON.parse(jsonFromDocument(planOf([SYSTEM_ID, OTHER_ID], 'Old')))
  const former = { ...plan, grsJsonVersion: '1.1.0', scheduleData: { ...plan.scheduleData,
    taskGroups: plan.scheduleData.taskGroups.map((one: object) => ({ ...one, allowedEditorGroupName: 'Plan editors' })),
  } }
  const result = convertSemver1ToSemver2(former, '2.0.0')
  if (!result.ok) throw new Error(result.message)
  const text = JSON.stringify(result.doc)
  expect(text).not.toContain('allowedEditor')
  expect(text).not.toContain('Plan editors')
  expect(result.notes.filter((one) => one.includes('allowedEditor'))).toEqual([GROUP_NAME_NOTE])
  expect(betaOpenRefusals(result.doc)).toEqual([])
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
  it('the former key is refused in a 2.0.0 file', () => {
    const plan = JSON.parse(jsonFromDocument(planOf([SYSTEM_ID], 'Old')))
    plan.scheduleData.taskGroups[0].allowedEditorGroupName = 'Plan editors'
    expect(documentFromJson(JSON.stringify(plan)).ok).toBe(false)
  })
})
