// File: cr-994-read-only-task-groups.test: Exercises protected writes and the exceptions for people.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { grsJsonDocumentOf } from '../../src/adapter/document-codec/document-codec'
import { mcpToolResultOf } from '../../src/adapter/mcp-tool-translator/mcp-tool-translator'
import { reasonSurfaceWords } from '../../src/adapter/screen-renderer/notifications'
import type { FieldCommit } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { confirmationElement } from '../../src/framework/dom-screen-surface/notifications-drawing'
import { stage as browserStage } from '../fixtures/fake-browser'
import { notificationReasonOfRefusals, reasonOfImportRefusal } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { READ_ONLY_TASK_GROUP_REFUSAL } from '../../src/use-case/edit-document/edit-task-group'
import { editDocument, withTaskSubtreesDropped, type DocumentCommand } from '../../src/use-case/edit-document/edit-document'
import { importDocument } from '../../src/use-case/import-document/import-document'
import { commentRow, highlightRow } from '../contract/cr-777-stage'
import { documentOf, personOf, seatOf, taskOf } from '../contract/cr-606-stage'
import { exportStage, restoreAnimationFrames } from '../contract/w3-t3-frame-stage'
import { keyOf, shell } from './cr-541-stage'

afterEach(restoreAnimationFrames)

const LIMITS = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }
const TASK_UID = 1
const PARENT_UID = 2
const RESOURCE_UID = 3
const source = documentOf({ tasks: [taskOf(TASK_UID, { name: 'Design', finish: '2026-06-26T17:00:00' })] })
const group = source.scheduleData.taskGroups![0]!
const openGroup = { ...group, id: 'open', name: 'Planning', siblingIndex: 1 }
const protectedDocument: Document = {
  ...source,
  scheduleData: { ...source.scheduleData, taskGroups: [{ ...group, name: 'Engineering', allowedEditorIds: ['taro@example.com'] }] },
}
const parent = taskOf(PARENT_UID, { grs: { taskGroupId: openGroup.id }, finish: '2026-06-26T17:00:00' })
const family = documentOf({
  tasks: [parent, taskOf(TASK_UID, { parentTaskUid: PARENT_UID })],
  resources: [personOf(RESOURCE_UID, 'Anna')],
  assignments: [seatOf(4, TASK_UID, RESOURCE_UID)],
})
const mixedDocument: Document = {
  ...family,
  scheduleData: { ...family.scheduleData, taskGroups: [...protectedDocument.scheduleData.taskGroups!, openGroup] },
}

const resultOf = (command: DocumentCommand, document = protectedDocument) =>
  editDocument(document, command, LIMITS, 'Task group')

// Spec: GP-1, IMPS-1994
it.each<DocumentCommand>([
  { type: 'editTask', taskUid: TASK_UID, set: { name: 'Changed' } },
  { type: 'deleteTask', taskUid: TASK_UID },
])('GP-1: $type is refused only when the task group has allowedEditorIds', (command) => {
  expect(resultOf(command, source).ok).toBe(true)
  expect(resultOf(command)).toMatchObject({ ok: false, refusals: [{ rule: 'GP-1', reasonCategory: 'userNotConfirmedAsAllowedEditor' }] })
})

async function selectedTask(clicks: number) {
  const stage = exportStage(protectedDocument)
  const bar = stage.loop.current()!.layout.placements.find((one) => one.taskUid === TASK_UID)!
  await stage.click(bar.x + bar.width / 2, bar.y + bar.height / 2, clicks)
  expect(stage.loop.agentApiSeams().source.readSnapshot().selection.items).toEqual([{ kind: 'task', uid: TASK_UID }])
  return stage
}

// Spec: UC-003, FR-111
it('GP-1: the screen refuses a name commit', async () => {
  const stage = await selectedTask(2)
  const field = stage.lastView().propertiesPanel!.fields.find((one) => one.controls.some((control) => control.key.column === 'name'))!
  const control = field.controls.find((one) => one.key.column === 'name')!
  stage.beginEditing(field.row)
  await stage.press(keyOf('x'))
  stage.commitNext({ row: field.row, key: control.key, text: 'Detailed design' } as FieldCommit)
  await stage.press(keyOf('Enter'))
  expect(stage.loop.document().scheduleData.tasks![0]!.name).toBe('Design')
  expect(stage.lastView().notifications.map((one) => one.text)).toContain(reasonSurfaceWords('RS-61', 'ja').text)
})

// Spec: UC-001, FR-111, FR-032
it('GP-1: Delete leaves a protected leaf in place without confirmation', async () => {
  const stage = await selectedTask(1)
  await stage.press(keyOf('Delete'))
  expect(stage.lastView().confirmation).toBeNull()
  expect(stage.loop.document().scheduleData.tasks).toEqual(protectedDocument.scheduleData.tasks)
  expect(stage.lastView().notifications.map((one) => one.text)).toContain(reasonSurfaceWords('RS-61', 'ja').text)
})

function apiOf(document: Document, writerName = 'test agent') {
  const stage = exportStage(document)
  const api = installAgentApi({ ...stage.loop.agentApiSeams(), writerName, schemaVersion: '2026-01-01T00:00:00Z' } as never)
  return { api, stage }
}

// Spec: GP-7, IMPS-261, IMPS-262
it('IMPS-262: the person sees the protected child and its group and can cancel or confirm', async () => {
  const stage = exportStage(mixedDocument)
  const before = structuredClone(stage.loop.document())
  const bar = stage.loop.current()!.layout.placements.find((one) => one.taskUid === PARENT_UID)!
  await stage.click(bar.x + bar.width / 2, bar.y + bar.height / 2, 1)
  await stage.press(keyOf('Delete'))
  expect(stage.lastView().confirmation?.items).toContainEqual({
    name: 'Task1', taskGroupName: 'Engineering', isShownOnAnotherTaskGroup: true,
  })
  const confirmation = stage.lastView().confirmation!
  const dialog = confirmationElement(browserStage().host, confirmation)
  expect(dialog.textContent).toContain(`Task1${confirmation.shownOnAnotherTaskGroupMark} Engineering`)
  await stage.press(keyOf('N'))
  expect(stage.lastView().confirmation).toBeNull()
  expect(stage.loop.document()).toEqual(before)
  await stage.press(keyOf('Delete'))
  await stage.press(keyOf('Y'))
  expect(stage.loop.document().scheduleData.tasks ?? []).toEqual([])
})

// Spec: GP-7, AG-10, AM-9, AM-10
it('AG-10: an agent named user cannot undo or redo a person deleting a protected group', () => {
  const screen = shell({ ...mixedDocument })
  try {
    const api = installAgentApi({ ...screen.loop.agentApiSeams(), writerName: 'user', schemaVersion: '2026-01-01T00:00:00Z' } as never)
    const before = structuredClone(screen.loop.document())
    screen.press('Task Group Panel', 'IC-82', group.id)
    expect(screen.last().confirmation).not.toBeNull()
    screen.send(keyOf('Y'))
    const deleted = structuredClone(screen.loop.document())
    expect(deleted.scheduleData.taskGroups).toEqual([openGroup])
    const refused = { isAccepted: false, refusal: { reason: 'notOwnEdit' } }
    expect(api.undoEdit(api.readStamp())).toMatchObject(refused)
    expect(screen.loop.document()).toEqual(deleted)
    screen.send(keyOf('Z', { isCtrlPressed: true }))
    const restored = structuredClone(screen.loop.document())
    expect(restored.scheduleData).toEqual(before.scheduleData)
    expect(restored.documentStamp).toEqual(before.documentStamp)
    expect(api.redoEdit(api.readStamp())).toMatchObject(refused)
    expect(screen.loop.document()).toEqual(restored)
    screen.send(keyOf('Y', { isCtrlPressed: true }))
    expect(screen.loop.document()).toEqual(deleted)
  } finally {
    screen.restore()
  }
})

// Spec: AG-10
it('AG-10: an agent named user can undo and redo its own edit', () => {
  const { api } = apiOf(source, 'user')
  expect(api.applyCommands({ expectedStamp: api.readStamp(), commands: [
    { type: 'editTask', taskUid: TASK_UID, set: { name: 'Changed' } },
  ] }).isAccepted).toBe(true)
  expect(api.undoEdit(api.readStamp()).isAccepted).toBe(true)
  expect(api.redoEdit(api.readStamp()).isAccepted).toBe(true)
})

// Spec: UC-012, FR-111, FR-028, FR-150
it('SCN-922 GP-1: the batch is refused when an agent deletes one protected task by name, and MCP carries the same refusal', () => {
  const { api, stage } = apiOf(mixedDocument)
  const before = structuredClone(stage.loop.document())
  const expectedStamp = api.readStamp()
  const result = api.applyCommands({ expectedStamp, commands: [
    { type: 'editTask', taskUid: PARENT_UID, set: { name: 'Changed' } },
    { type: 'deleteTask', taskUid: TASK_UID },
  ] })
  expect(result).toMatchObject({ isAccepted: false, refusal: {
    reason: 'commandRefused', commandRefusals: [{
      commandIndex: 1, commandType: 'deleteTask', reason: 'userNotConfirmedAsAllowedEditor', message: READ_ONLY_TASK_GROUP_REFUSAL.what,
    }],
  } })
  expect(mcpToolResultOf('applyCommands', { result }).structuredContent).toEqual(result)
  expect(stage.loop.document()).toEqual(before)
  expect(api.readStamp()).toEqual(expectedStamp)
})

const mergeOf = (current: Document, incoming: Document, format: 'grsJson' | 'mspdi' = 'grsJson') => importDocument({
  current, incoming, choice: 'merge', format, merge: { mapping: { kind: 'allSame' } },
  isValidationPassed: true, isAnotherOpenInProgress: false, isUnsavedEditsDiscardConfirmed: true,
  defaultSettings: source.documentSettings!, importSessionId: 'merge-session',
})

// Spec: UC-014, FR-111, FR-056
it('FR-111: a protected overwrite blocks the entire merge', () => {
  const incoming = documentOf({ tasks: [taskOf(TASK_UID, { name: 'Changed' })] })
  const before = structuredClone(protectedDocument)
  const outcome = mergeOf(protectedDocument, incoming)
  expect(outcome.ok).toBe(false)
  if (!outcome.ok) expect(reasonOfImportRefusal(outcome.refusal)).toBe('RS-147')
  expect(protectedDocument).toEqual(before)
  const accepted = mergeOf(source, incoming)
  expect(accepted.ok && accepted.document.scheduleData.tasks![0]!.name).toBe('Changed')
})

// Spec: GP-1, HM-11, IMPS-1993
it.each<DocumentCommand>([
  { type: 'createTask', taskGroupId: group.id, start: '2026-04-06', finish: '2026-04-10' },
  { type: 'moveTaskToTaskGroup', taskUid: PARENT_UID, taskGroupId: group.id },
  { type: 'moveTaskToTaskGroup', taskUid: TASK_UID, taskGroupId: openGroup.id },
  { type: 'editTaskNotes', taskUid: TASK_UID, appendedText: 'note' },
  { type: 'editTaskStyle', taskUid: TASK_UID, set: { taskShape: 'arrow' } },
  { type: 'switchTaskToNextProgressStatus', taskUid: TASK_UID },
  { type: 'setTaskProgressStatus', taskUid: TASK_UID, progressStatus: 'notStarted' },
  { type: 'beginTaskActual', taskUid: TASK_UID, grabbedPoint: 'barDummyStart', snapMinutes: 15,
    releasedPlace: { start: '2026-04-06T08:00:00', finish: '2026-04-06T17:00:00' } },
  { type: 'createDependency', predecessorUid: PARENT_UID, successorUid: TASK_UID, predecessorSide: 'finish', successorSide: 'start' },
  { type: 'deleteDependency', predecessorUid: PARENT_UID, successorUid: TASK_UID },
  { type: 'deleteDependencyAt', predecessorUid: PARENT_UID, successorUid: TASK_UID, index: 0 },
  { type: 'setDependencyLag', predecessorUid: PARENT_UID, successorUid: TASK_UID, lag: { type: 'workingDays', workingDays: 1 } },
  { type: 'createAssignment', resourceUid: RESOURCE_UID, taskUid: TASK_UID },
  { type: 'deleteAssignment', resourceUid: RESOURCE_UID, taskUid: TASK_UID },
  { type: 'deleteResources', resourceUids: [RESOURCE_UID] },
  { type: 'shiftScheduleByElapsedMinutes', elapsedMinutes: 60 },
  { type: 'shiftScheduleToStartDay', newStartDay: '2026-05-11' },
  { type: 'editTaskGroup', taskGroupId: group.id, set: { name: 'new' } },
  { type: 'editTaskGroup', taskGroupId: group.id, clear: ['/style'] },
  { type: 'editTaskGroup', taskGroupId: group.id, set: { hyperlinkAddress: 'https://example.org' } },
  { type: 'editTaskGroup', taskGroupId: group.id, clear: ['/hyperlink'] },
])('GP-1: a protected target reports read-only for $type', (command) => {
  const result = resultOf(command, mixedDocument)
  expect(result.ok).toBe(false)
  if (!result.ok) expect(notificationReasonOfRefusals(result.refusals)).toBe('RS-61')
})

// Spec: GP-1, GP-7
it.each<DocumentCommand>([
  { type: 'deleteTaskGroup', taskGroupId: group.id },
  { type: 'deleteTask', taskUid: PARENT_UID },
  { type: 'deleteTaskGroup', taskGroupId: openGroup.id },
])('GP-7: a person and an agent may remove the protected task through $type, and both can take it back', async (command) => {
  const outcome = resultOf(command, mixedDocument)
  expect(outcome.ok).toBe(true)
  if (outcome.ok) expect(outcome.document.scheduleData.tasks ?? []).not.toContainEqual(expect.objectContaining({ uid: TASK_UID }))
  const { api, stage } = apiOf(mixedDocument, 'user')
  const before = structuredClone(stage.loop.document().scheduleData)
  const expectDeleted = () =>
    expect(stage.loop.document().scheduleData.tasks ?? []).not.toContainEqual(expect.objectContaining({ uid: TASK_UID }))
  expect(api.applyCommands({ expectedStamp: api.readStamp(), commands: [command] })).toMatchObject({ isAccepted: true })
  expectDeleted()
  expect(api.undoEdit(api.readStamp())).toMatchObject({ isAccepted: true })
  expect(stage.loop.document().scheduleData).toEqual(before)
  expect(api.redoEdit(api.readStamp())).toMatchObject({ isAccepted: true })
  expectDeleted()
  await stage.press(keyOf('Z', { isCtrlPressed: true }))
  expect(stage.loop.document().scheduleData).toEqual(before)
})

// Spec: GP-1, GP-2
it('GP-2: group height and edits in a child group without its own claim are allowed', () => {
  const child = { ...openGroup, parentTaskGroupId: group.id }
  const nested = { ...mixedDocument, scheduleData: { ...mixedDocument.scheduleData, taskGroups: [...protectedDocument.scheduleData.taskGroups!, child] } }
  expect(resultOf({ type: 'editTaskGroup', taskGroupId: group.id, set: { minHeightPx: 80 } }, nested).ok).toBe(true)
  expect(resultOf({ type: 'editTask', taskUid: PARENT_UID, set: { name: 'Changed' } }, nested).ok).toBe(true)
})

// Spec: GP-5
it('GP-5: the link disappears when a protected successor loses an editable predecessor', () => {
  const linked = documentOf({ tasks: [parent, taskOf(TASK_UID, { predecessorLinks: [{ predecessorUid: PARENT_UID, type: 1 }] })] })
  const document = { ...mixedDocument, scheduleData: { ...mixedDocument.scheduleData, tasks: linked.scheduleData.tasks! } }
  const result = resultOf({ type: 'deleteTask', taskUid: PARENT_UID }, document)
  expect(result.ok && result.document.scheduleData.tasks?.map((task) => [task.uid, task.predecessorLinks])).toEqual([[TASK_UID, undefined]])
})

// Spec: GP-1, GP-2, MG-2, MG-22
it('MG-2: a protected group may arrive with its tasks but cannot receive additions', () => {
  const addition = documentOf({ tasks: [taskOf(PARENT_UID)] })
  // Why: MG-22 takes a group of the same id for the protected one only when something ties them, here the name.
  const incoming = { ...addition, scheduleData: { ...addition.scheduleData, taskGroups: [{ ...group, name: 'Engineering' }] } }
  expect(mergeOf(protectedDocument, incoming)).toMatchObject({ ok: false, refusal: { rule: 'MG-21' } })
  const empty = documentOf({ tasks: [] })
  const current = { ...empty, scheduleData: { ...empty.scheduleData, taskGroups: [openGroup] } }
  const outcome = mergeOf(current, protectedDocument)
  expect(outcome.ok && outcome.document.scheduleData.tasks).toHaveLength(1)
})

// Spec: CD-1, IMPS-936
it('CD-1: invalid incoming rows can be pruned before opening a file', () => {
  const result = withTaskSubtreesDropped(protectedDocument, new Set([TASK_UID]), LIMITS, 'Task group')
  expect(result.document.scheduleData.tasks ?? []).toEqual([])
  expect(result.droppedNames).toEqual(['Design'])
})

// Spec: GP-1, MG-2
it.each(['grsJson', 'mspdi'] as const)('GP-1: a %s overwrite is refused even when the incoming task names an open group', (format) => {
  const incoming = documentOf({ tasks: [taskOf(TASK_UID, { grs: { taskGroupId: openGroup.id } })] })
  const moved = { ...incoming, scheduleData: { ...incoming.scheduleData, taskGroups: [openGroup] } }
  expect(mergeOf(protectedDocument, moved, format)).toMatchObject({ ok: false, refusal: { rule: 'MG-21' } })
})

// Spec: GP-7
it('GP-7: an agent can delete a parent group with an empty protected subgroup', () => {
  const empty = documentOf({ tasks: [] })
  const child = { ...openGroup, parentTaskGroupId: group.id, allowedEditorIds: ['taro@example.com'] }
  const document = { ...empty, scheduleData: { ...empty.scheduleData, taskGroups: [group, child] } }
  const { api, stage } = apiOf(document)
  expect(api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'deleteTaskGroup', taskGroupId: group.id }] }))
    .toMatchObject({ isAccepted: true })
  expect((stage.loop.document().scheduleData.taskGroups ?? []).map((one) => one.id)).not.toContain(child.id)
})

// Spec: GP-1, IMPS-286, IMPS-287
it.each<[string, DocumentCommand]>([
  ['back onto the read-only group of the source', { type: 'pasteTasks', sourceTaskUids: [TASK_UID] }],
  ['onto a read-only group named as the place', { type: 'pasteTasks', sourceTaskUids: [PARENT_UID],
    placement: { taskGroupIdBySourceTaskUid: { [PARENT_UID]: group.id }, shiftElapsedMinutes: 0 } }],
])('GP-1: a paste %s is refused and adds no task', (_place, command) => {
  expect(resultOf(command, mixedDocument)).toMatchObject({ ok: false, refusals: [{ rule: 'GP-1', reasonCategory: 'userNotConfirmedAsAllowedEditor' }] })
})

// Spec: GP-1, IMPS-287
it('GP-1: a read-only task can be copied onto an open group', () => {
  const placement = { taskGroupIdBySourceTaskUid: { [TASK_UID]: openGroup.id }, shiftElapsedMinutes: 0 }
  const result = resultOf({ type: 'pasteTasks', sourceTaskUids: [TASK_UID], placement }, mixedDocument)
  expect(result.ok && result.document.scheduleData.tasks!.map((one) => one.grs.taskGroupId)).toEqual([openGroup.id, group.id, openGroup.id])
})

const ALIAS_ID = 'a9940000-0000-4000-8000-000000000004'
const OTHER_PARENT_UID = 5
// Why: the alias is an open group that names the read-only task as its representative task.
const aliasedDocument: Document = { ...mixedDocument, scheduleData: {
  ...mixedDocument.scheduleData,
  tasks: [
    ...mixedDocument.scheduleData.tasks!,
    ...documentOf({ tasks: [taskOf(OTHER_PARENT_UID, { grs: { taskGroupId: 'other' }, finish: '2026-06-26T17:00:00' })] }).scheduleData.tasks!,
  ],
  taskGroups: [
    ...mixedDocument.scheduleData.taskGroups!,
    { ...openGroup, id: 'other', name: 'Other', siblingIndex: 2, representativeTaskUid: OTHER_PARENT_UID },
    { ...openGroup, id: ALIAS_ID, name: 'Alias', siblingIndex: 3, representativeTaskUid: TASK_UID },
  ],
} }
const MOVE_ALIAS = { type: 'moveTaskGroup', taskGroupId: ALIAS_ID, parentTaskGroupId: 'other', siblingIndex: 0 } as const
const parentUidOf = (document: Document) => document.scheduleData.tasks!.find((one) => one.uid === TASK_UID)!.parentTaskUid

// Spec: GP-1, HM-1, HM-12, FR-111
it('SCN-945 SCN-1008: a new group that stands for a read-only task moves, and the task keeps its parent, by an agent and by a person', () => {
  const { api, stage } = apiOf({ ...aliasedDocument, scheduleData: {
    ...aliasedDocument.scheduleData, taskGroups: aliasedDocument.scheduleData.taskGroups!.filter((one) => one.id !== ALIAS_ID),
  } }, 'user')
  expect(api.applyCommands({ expectedStamp: api.readStamp(), commands: [
    { type: 'createTaskGroup', id: ALIAS_ID, representativeTaskUid: TASK_UID, siblingIndex: 3 },
    MOVE_ALIAS,
  ] }).isAccepted).toBe(true)
  const byPerson = resultOf(MOVE_ALIAS, aliasedDocument)
  if (!byPerson.ok) throw new Error('the move by a person was refused')
  for (const document of [stage.loop.document(), byPerson.document]) {
    expect(document.scheduleData.taskGroups!.find((one) => one.id === ALIAS_ID)!.parentTaskGroupId).toBe('other')
    expect(parentUidOf(document)).toBe(PARENT_UID)
  }
})

// Spec: GP-8, HM-12, AT-153, FR-024
const ownGroup = { ...protectedDocument.scheduleData.taskGroups![0]!, representativeTaskUid: TASK_UID }
const ownDocument: Document = { ...aliasedDocument, scheduleData: {
  ...aliasedDocument.scheduleData, taskGroups: aliasedDocument.scheduleData.taskGroups!.map((one) => (one.id === group.id ? ownGroup : one)),
} }
const elementsIn = (document: Document) => {
  const { taskGroups, tasks } = grsJsonDocumentOf(document).scheduleData
  return [taskGroups!.find((one) => one.id === group.id), tasks!.find((one) => one.uid === TASK_UID)]
}

it.each<[string, DocumentCommand]>([
  ['moved under another task group', { type: 'moveTaskGroup', taskGroupId: group.id, parentTaskGroupId: 'other', siblingIndex: 0 }],
  ['moved to the top level', { type: 'moveTaskGroup', taskGroupId: group.id, siblingIndex: 0 }],
  ['folded', { type: 'setTaskGroupShowMode', taskGroupId: group.id, showMode: 'hiddenUntilZoomIn' }],
  ['given a least height', { type: 'editTaskGroup', taskGroupId: group.id, set: { minHeightPx: 80 } }],
  ['pinned', { type: 'pinTaskGroup', taskGroupId: group.id }],
])('SCN-1009 GP-8: a read-only task group %s keeps its element and its task in the file', (what, command) => {
  const held = what.includes('top level') ? resultOf({ type: 'moveTaskGroup', taskGroupId: group.id, parentTaskGroupId: 'other', siblingIndex: 0 }, ownDocument) : null
  const before = held?.ok === true ? held.document : ownDocument
  const result = resultOf(command, before)
  if (!result.ok) throw new Error(JSON.stringify(result.refusals))
  expect(grsJsonDocumentOf(result.document)).not.toEqual(grsJsonDocumentOf(before))
  expect(elementsIn(result.document)).toEqual(elementsIn(before))
})

// Spec: HM-12, GP-8
it('SCN-1010: moving an open task group that holds a read-only one changes the parent of the upper task alone', () => {
  const upper = { ...openGroup, representativeTaskUid: PARENT_UID }
  const nested = { ...ownDocument, scheduleData: { ...ownDocument.scheduleData, taskGroups: ownDocument.scheduleData.taskGroups!.map((one) =>
    one.id === openGroup.id ? upper : one.id === group.id ? { ...one, parentTaskGroupId: openGroup.id } : one) } }
  const result = resultOf({ type: 'moveTaskGroup', taskGroupId: openGroup.id, parentTaskGroupId: 'other', siblingIndex: 0 }, nested)
  if (!result.ok) throw new Error(JSON.stringify(result.refusals))
  expect(result.document.scheduleData.tasks!.find((one) => one.uid === PARENT_UID)!.parentTaskUid).toBe(OTHER_PARENT_UID)
  expect(parentUidOf(result.document)).toBe(PARENT_UID)
  expect(elementsIn(result.document)).toEqual(elementsIn(nested))
})

// Spec: HM-12, HM-4, GP-1
it('HM-12: a read-only task group moves under the task group of its own child task, which refuses an open one', () => {
  const childOf = (document: Document): Document => ({ ...document, scheduleData: { ...document.scheduleData,
    tasks: document.scheduleData.tasks!.map((one) => (one.uid === OTHER_PARENT_UID ? { ...one, parentTaskUid: TASK_UID } : one)) } })
  const move = { type: 'moveTaskGroup', taskGroupId: group.id, parentTaskGroupId: 'other', siblingIndex: 0 } as const
  const { allowedEditorIds: _ids, ...open } = ownGroup
  const openDocument = { ...ownDocument, scheduleData: { ...ownDocument.scheduleData, taskGroups: ownDocument.scheduleData.taskGroups!.map((one) => (one.id === group.id ? open : one)) } }
  expect(resultOf(move, childOf(openDocument))).toMatchObject({ ok: false, refusals: [{ rule: 'HM-4' }] })
  const result = resultOf(move, childOf(ownDocument))
  expect(result.ok && parentUidOf(result.document)).toBe(PARENT_UID)
})

// Spec: HM-12, GP-1
it.each([
  ['a read-only task group', ['taro@example.com'], PARENT_UID],
  ['a read-only task group that nobody may edit', [], PARENT_UID],
  ['an open task group', undefined, OTHER_PARENT_UID],
])('HM-12 GP-1: moving %s takes the task to the parent of the new place only when the task group is open', (_what, allowedEditorIds, parentUid) => {
  const taskGroups = aliasedDocument.scheduleData.taskGroups!.map((one) => {
    if (one.id !== group.id) return one
    const { allowedEditorIds: _ids, ...open } = one
    return { ...open, representativeTaskUid: TASK_UID, ...(allowedEditorIds === undefined ? {} : { allowedEditorIds }) }
  })
  const document = { ...aliasedDocument, scheduleData: { ...aliasedDocument.scheduleData, taskGroups } }
  const result = resultOf({ type: 'moveTaskGroup', taskGroupId: group.id, parentTaskGroupId: 'other', siblingIndex: 0 }, document)
  expect(result.ok && result.document.scheduleData.taskGroups!.find((one) => one.id === group.id)!.parentTaskGroupId).toBe('other')
  expect(result.ok && parentUidOf(result.document)).toBe(parentUid)
})

// Spec: GP-1, HM-1
it('GP-1: wrapping the read-only group in the new group changes no parent of the read-only task', () => {
  const { api, stage } = apiOf(aliasedDocument)
  expect(api.applyCommands({ expectedStamp: api.readStamp(), commands: [
    { type: 'moveTaskGroup', taskGroupId: group.id, parentTaskGroupId: ALIAS_ID, siblingIndex: 0 },
    MOVE_ALIAS,
  ] }).isAccepted).toBe(true)
  expect(parentUidOf(stage.loop.document())).toBe(PARENT_UID)
})

// Spec: GP-1
it('GP-1: an agent may move a group that changes the parent of no read-only task', () => {
  const { api, stage } = apiOf(aliasedDocument)
  expect(api.applyCommands({ expectedStamp: api.readStamp(), commands: [
    { type: 'moveTaskGroup', taskGroupId: 'other', parentTaskGroupId: openGroup.id, siblingIndex: 0 },
    { type: 'moveTaskGroup', taskGroupId: ALIAS_ID, siblingIndex: 0 },
  ] }).isAccepted).toBe(true)
  expect(parentUidOf(stage.loop.document())).toBe(PARENT_UID)
})

// Spec: FR-111, FR-385
it.each<[string, DocumentCommand]>([
  ['every task', { type: 'copyPlanToBaselineTasks' }],
  ['the named task', { type: 'copyPlanToBaselineTasks', taskUids: [TASK_UID] }],
])('SCN-946: an agent copies the plan of %s in a restricted task group to the baseline, as a person can', (_which, command) => {
  const { api, stage } = apiOf(aliasedDocument)
  const taskIn = (document: Document) => document.scheduleData.tasks!.find((one) => one.uid === TASK_UID)!
  const before = structuredClone(taskIn(stage.loop.document()))
  expect(api.applyCommands({ expectedStamp: api.readStamp(), commands: [command] }).isAccepted).toBe(true)
  const after = stage.loop.document()
  expect(taskIn(after)).toEqual(before)
  expect(after.scheduleData.baselineTasks!.find((one) => one.uid === TASK_UID)).toMatchObject({ start: before.start, finish: before.finish })
  const byPerson = resultOf({ type: 'copyPlanToBaselineTasks' }, aliasedDocument)
  expect(byPerson.ok && byPerson.document.scheduleData.baselineTasks!.map((one) => one.uid)).toContain(TASK_UID)
})

const ROSTER = JSON.parse(readFileSync(join(process.cwd(), 'docs/spec/_source/document-commands.json'), 'utf8')) as { rows: readonly { name: string }[] }
const GUARDED_COMMANDS: readonly DocumentCommand['type'][] = [
  'editTask', 'editTaskNotes', 'editTaskStyle', 'setTaskProgressStatus', 'beginTaskActual', 'switchTaskToNextProgressStatus',
  'createTask', 'pasteTasks', 'moveTaskToTaskGroup', 'createDependency', 'deleteDependency', 'deleteDependencyAt', 'setDependencyLag',
  'createAssignment', 'deleteAssignment', 'deleteResources', 'shiftScheduleByElapsedMinutes', 'shiftScheduleToStartDay',
  'editTaskGroup', 'deleteTask', 'deleteTaskGroup',
]
const COMMENT_ID = 'a9940000-0000-4000-8000-000000000001'
const HIGHLIGHT_ID = 'a9940000-0000-4000-8000-000000000002'
const NEW_ID = 'a9940000-0000-4000-8000-000000000003'
const BY_PERSON = { changedAt: '2026-06-20T00:00:00Z', changedBy: { editorType: 'user' } } as const
const ON_PROTECTED_GROUP = { type: 'taskGroup', taskGroupId: group.id } as const
const UNGUARDED_COMMANDS = [
  { type: 'editProject', set: { title: 'New title' } },
  { type: 'setStatusDateToNow' },
  { type: 'setScheduleDataTimeZone', scheduleDataTimeZone: { utcOffset: '+05:30' } },
  { type: 'createTaskGroup', id: NEW_ID, parentTaskGroupId: group.id, siblingIndex: 0 },
  { type: 'pasteTaskGroupSubtree', sourceTaskGroupId: group.id, newTaskGroupIdBySourceTaskGroupId: { [group.id]: NEW_ID } },
  { type: 'reorderTaskGroupSiblings', orderedTaskGroupIds: [openGroup.id, group.id, ALIAS_ID, 'other'] },
  { type: 'setTaskGroupShowMode', taskGroupId: group.id, showMode: 'hidden' },
  { type: 'expandOneLevel', pressedTarget: ON_PROTECTED_GROUP },
  { type: 'expandBelow', pressedTarget: ON_PROTECTED_GROUP },
  { type: 'collapseBelow', pressedTarget: ON_PROTECTED_GROUP },
  { type: 'retractIntoParent', pressedTarget: ON_PROTECTED_GROUP },
  { type: 'setTaskGroupShowModesToAutomaticExceptHidden' },
  { type: 'moveTaskGroup', taskGroupId: group.id, parentTaskGroupId: openGroup.id, siblingIndex: 0 },
  { type: 'copyPlanToBaselineTasks' },
  { type: 'replaceCalendarRules', workingDayTypes: [2, 3, 4, 5, 6, 7] },
  { type: 'createResource', name: 'Ben' },
  { type: 'editResource', resourceUid: RESOURCE_UID, set: { name: 'Beth' } },
  { type: 'deleteUnreferencedResources' },
  { type: 'createCommentBox', commentBoxId: NEW_ID, leaderTarget: { type: 'task', taskUid: TASK_UID, snapPart: 'planBar', snapPoint: 'topMiddle' } },
  { type: 'deleteCommentBox', commentBoxId: COMMENT_ID },
  { type: 'editCommentBox', commentBoxId: COMMENT_ID, set: { text: 'new' } },
  { type: 'bringCommentBoxToFront', commentBoxId: COMMENT_ID },
  { type: 'createHighlightBox', highlightBoxId: NEW_ID, firstDay: '2026-04-06', lastDay: '2026-04-10', firstTaskGroupId: group.id, lastTaskGroupId: group.id },
  { type: 'deleteHighlightBox', highlightBoxId: HIGHLIGHT_ID },
  { type: 'editHighlightBox', highlightBoxId: HIGHLIGHT_ID, set: { firstDay: '2026-04-07' } },
  { type: 'bringHighlightBoxToFront', highlightBoxId: HIGHLIGHT_ID },
  { type: 'editDocumentSettings', set: {} },
  { type: 'editTableWindow', tableWindow: 'searchWindow', set: { columnFilters: [] } },
  { type: 'pinTaskGroup', taskGroupId: group.id },
  { type: 'unpinTaskGroup', taskGroupId: group.id },
  { type: 'zoomToFit' },
  { type: 'verticalZoomIn' },
  { type: 'verticalZoomOut' },
  { type: 'verticalZoomTo', targetRatio: 1 },
  { type: 'editVerticalZoom', set: { verticalZoom: { ratio: 1.5 } } },
  { type: 'createChangeLogEntry', changeDescription: 'note' },
] as unknown as readonly DocumentCommand[]

// Spec: T-108, GP-1
it('GP-1: every command of the manuscript is either judged against the read-only groups or named as one that writes no task', () => {
  expect(GUARDED_COMMANDS).toHaveLength(21)
  expect([...GUARDED_COMMANDS, ...UNGUARDED_COMMANDS.map((one) => one.type)].sort()).toEqual(ROSTER.rows.map((one) => one.name).sort())
})

const BY_AGENT = { changedAt: '2026-06-20T00:00:00Z', changedBy: { editorType: 'agent', editorName: 'test agent' } } as const
const UNGUARDED_WRITES = [
  ...UNGUARDED_COMMANDS.map((command) => ({ type: command.type, command, by: BY_PERSON, writer: 'a person' })),
  ...UNGUARDED_COMMANDS.map((command) => ({ type: command.type, command, by: BY_AGENT, writer: 'an agent' })),
]

// Spec: GP-1, GP-6, GP-8
it.each(UNGUARDED_WRITES)('GP-1: $type by $writer is not refused as read-only and leaves the protected task as it was', ({ command, by }) => {
  const noted = { ...aliasedDocument, scheduleData: {
    ...aliasedDocument.scheduleData,
    commentBoxes: [commentRow({ id: COMMENT_ID })],
    highlightBoxes: [highlightRow({ id: HIGHLIGHT_ID, firstTaskGroupId: group.id, lastTaskGroupId: group.id })],
  } } as unknown as Document
  const held = (document: Document) => {
    const { tasks, assignments, taskGroups } = document.scheduleData
    const { name, style, hyperlinkAddress, hyperlink, allowedEditorIds } = taskGroups!.find((one) => one.id === group.id)!
    return [tasks!.find((one) => one.uid === TASK_UID), assignments!.filter((one) => one.taskUid === TASK_UID),
      { name, style, hyperlinkAddress, hyperlink, allowedEditorIds }, ...elementsIn(document)]
  }
  const result = editDocument(noted, command, LIMITS, 'Task group', undefined, by)
  const isZoomBeforeDrawing = !result.ok && result.refusals.every((one) => one.what.startsWith('the page has not drawn its screen yet'))
  expect(result.ok || isZoomBeforeDrawing).toBe(true)
  if (result.ok) expect(held(result.document)).toEqual(held(noted))
})
