// File: w3-t3-enter-and-the-two-selections.test: W3 tester 3: Enter and the two selections (objects and task groups), and a task group selection that outlives its task group.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import type { HumanInput } from '../../src/adapter/input-command-translator/input-command-translator'
import type { FieldCommit } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { taskGroupDocument, taskOf } from '../unit/cr-541-stage'
import { bare, specTable, unbroken } from './spec-table'
import { exportStage, restoreAnimationFrames, type ExportStage } from './w3-t3-frame-stage'

afterEach(restoreAnimationFrames)

const REQUIREMENTS = unbroken(
  readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8').replace(/\r\n/g, '\n'),
)

const CLAUSE_BOTH_CLEARED =
  '`GRS` は、選択を解除するとき、表 T-023c の対象とタスクグループパネルのタスクグループ（`FR-085`）の両方の選択を解除すること。'
const CLAUSE_ONLY_JUST_CREATED = '`GRS` は、`IMPS-1911` の選択の解除を、作った直後の場面だけに当てること。'
const CLAUSE_TASK_GROUPS_IN_THE_DOCUMENT =
  '`GRS` は、タスクグループの選択に、文書に在るタスクグループだけを含めること。'

// Spec: T-103
const TASK_GROUP_PANEL = bare(specTable('T-103').rows.find((one) => one.id === 'U-22')?.by['確定名（英）'] ?? '')

// Spec: T-108
const commandNameOf = (id: string): string => bare(specTable('T-108').rows.find((one) => one.id === id)?.by['確定名'] ?? '')

const ENTER: HumanInput = { kind: 'key', key: 'Enter', modifiers: { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false } }

const TASK_GROUP_A = '7a000000-0000-4000-8000-00000000000a'
const TASK_GROUP_B = '7a000000-0000-4000-8000-00000000000b'
const TASK_GROUP_C = '7a000000-0000-4000-8000-00000000000c'

const TASK_GROUPS = [
  { id: TASK_GROUP_A, parentId: null },
  { id: TASK_GROUP_B, parentId: null },
  { id: TASK_GROUP_C, parentId: null },
]

// Why: a long plan, so the body center stands clear of the progress marker and dummy that answer first (T-266).
const LONG_PLAN = { start: '2026-04-06T08:00:00', finish: '2026-06-26T17:00:00' }

const documentWithTaskGroups = (): Document =>
  taskGroupDocument(TASK_GROUPS, {}, {
    tasks: TASK_GROUPS.map((one, index) => taskOf(index + 1, { ...LONG_PLAN, grs: { taskGroupId: one.id } })),
  }) as unknown as Document

const pickedItems = (stage: ExportStage): readonly unknown[] =>
  stage.loop.agentApiSeams().source.readSnapshot().selection.items

const chosenTaskGroups = (stage: ExportStage): string[] =>
  stage.lastView().taskGroupPanel.titles.filter((one) => one.isSelected).map((one) => one.taskGroupId)

async function clickTask(stage: ExportStage, uid: number, clicks = 1): Promise<void> {
  const placement = stage.loop.current()?.layout.placements.find((one) => one.taskUid === uid)
  if (placement === undefined) throw new Error(`premise: task ${uid} is laid out`)
  await stage.click(placement.x + placement.width / 2, placement.y + placement.height / 2, clicks)
}

describe('W3-T3 -- the manuscript still says what these cases read', () => {
  it.each([CLAUSE_BOTH_CLEARED, CLAUSE_ONLY_JUST_CREATED, CLAUSE_TASK_GROUPS_IN_THE_DOCUMENT])('%s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

// Why: IMPS-2044 lets only one of the two selections stand at a time, so each is cleared in its own scene.
describe('SK-19 -- Enter, once nothing else is left to it, clears both selections', () => {
  const scenes: readonly (readonly [string, (stage: ExportStage) => Promise<void>, readonly unknown[], readonly string[]])[] = [
    ['a picked task', (stage) => clickTask(stage, 1), [{ kind: 'task', uid: 1 }], []],
    ['a chosen task group', (stage) => stage.pressRow(TASK_GROUP_PANEL, null, TASK_GROUP_B), [], [TASK_GROUP_B]],
  ]
  it.each(scenes)(`"${CLAUSE_BOTH_CLEARED}" -- %s`, async (_, choose, picked, chosen) => {
    const stage = exportStage(documentWithTaskGroups())
    await choose(stage)
    expect(pickedItems(stage), 'premise: what is picked').toEqual(picked)
    expect(chosenTaskGroups(stage), 'premise: what is chosen').toEqual(chosen)
    for (let turn = 0; turn < 3 && stage.lastView().propertiesPanel !== null; turn += 1) await stage.press(ENTER)
    expect(stage.lastView().propertiesPanel, 'premise: Enter took the panel down first').toBeNull()
    expect(pickedItems(stage).length + chosenTaskGroups(stage).length, 'premise: the selection still stands').toBe(1)
    await stage.press(ENTER)
    expect(pickedItems(stage)).toEqual([])
    expect(chosenTaskGroups(stage)).toEqual([])
  })
})

describe('FR-091 -- one Enter closes and clears only for a name just created', () => {
  // Spec: IMPS-1912
  it(`"${CLAUSE_ONLY_JUST_CREATED}" -- renaming a task made earlier keeps it picked`, async () => {
    const stage = exportStage(documentWithTaskGroups())
    await clickTask(stage, 2, 2)
    const panel = stage.lastView().propertiesPanel
    const nameField = panel?.fields.find((one) => one.controls.some((control) => control.key.column === 'name'))
    const control = nameField?.controls.find((one) => one.key.column === 'name')
    expect(control, `premise: the panel shows the name field of the picked task: ${JSON.stringify(panel)} ${JSON.stringify(pickedItems(stage))} ${JSON.stringify(stage.lastView().notifications)}`).toBeDefined()
    stage.beginEditing(nameField?.row ?? '')
    await stage.press({ kind: 'key', key: 'x', modifiers: { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false } })
    stage.commitNext({ row: nameField?.row ?? '', key: control?.key, text: 'renamed later' } as unknown as FieldCommit)
    await stage.press(ENTER)
    const renamed = (stage.loop.document().scheduleData.tasks ?? []).find((one) => one.uid === 2)
    expect(renamed?.name, 'premise: Enter settled the name').toBe('renamed later')
    expect(pickedItems(stage)).toEqual([{ kind: 'task', uid: 2 }])
  })
})

describe('FR-085 -- a task group selection points only at task groups the document has', () => {
  it(`"${CLAUSE_TASK_GROUPS_IN_THE_DOCUMENT}" -- a chosen task group taken away by a write and given back by undo comes back unchosen`, async () => {
    const document = documentWithTaskGroups()
    const stage = exportStage(document)
    await stage.pressRow(TASK_GROUP_PANEL, null, TASK_GROUP_B)
    expect(chosenTaskGroups(stage), 'premise: the task group is chosen').toEqual([TASK_GROUP_B])
    const api = installAgentApi({
      ...stage.loop.agentApiSeams(),
      writerName: 'w3-t3-tester',
      schemaVersion: document.grsJsonVersion,
    } as never)
    const outcome = api.applyCommands({
      expectedStamp: api.readStamp(),
      commands: [{ type: commandNameOf('CM-27'), taskGroupId: TASK_GROUP_B }] as never,
    })
    await stage.pointAt(1, 1)
    expect(outcome.isAccepted, 'premise: the write took the task group away').toBe(true)
    expect((stage.loop.document().scheduleData.taskGroups ?? []).some((one) => one.id === TASK_GROUP_B)).toBe(false)
    await stage.take('IC-5')
    expect((stage.loop.document().scheduleData.taskGroups ?? []).some((one) => one.id === TASK_GROUP_B), 'premise: undo gave the task group back').toBe(true)
    expect(chosenTaskGroups(stage)).toEqual([])
  })
})
