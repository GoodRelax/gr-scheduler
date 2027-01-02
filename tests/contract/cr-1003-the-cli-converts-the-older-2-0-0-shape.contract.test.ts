// File: cr-1003-the-cli-converts-the-older-2-0-0-shape.contract.test: GoodRelax Scheduler Command Line Interface converts a 2.0.0 file without taskGroupTree (IMPS-2244, IMPS-2253, IMPS-2434).

import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import {
  PLAN, answerOf, apply, bakOf, documentIn, documentOf, folderOf, makeFolder, refusalOf, removeFolders, renameOf,
  requestOf, runCli, taskIn, taskOf, textOf, type Loose,
} from './cr-954-gr-scheduler-cli-fixtures'

afterEach(removeFolders)

const NEW_NAME = 'Acceptance'
// Why: the fake clock of the fixtures starts at 2026-12-30 23:51:00.
const DATED = '\u8a08\u753b-auto-bak-20261230-235100.json'
const FRESH = '\u8a08\u753b-auto-bak-20261230-235000.json'

const idOf = (uid: number): string => taskOf(uid, 'x')['grs'].taskGroupId as string

// Why: the rows are written here, so the shape stays the older one whatever shape the shared fixture takes.
/** @purity pure */
function oldShape(groupOf4: Loose = { minHeightPx: 80 }, parentOf3 = idOf(1)): Loose {
  const document = documentOf([taskOf(1, 'A'), taskOf(2, 'B'), taskOf(3, 'C'), taskOf(4, 'D')])
  const { taskGroupTree: _dropped, ...scheduleData } = document['scheduleData'] as Loose
  const tasks = (scheduleData['tasks'] as Loose[]).map((task) => ({ ...task, siblingIndex: 4 - task['uid'] }))
  const taskGroups = [
    { id: idOf(1), name: 'A', siblingIndex: 1, showMode: 'hidden' },
    { id: idOf(2), name: 'B', siblingIndex: 0, showMode: 'automatic' },
    { id: idOf(3), name: 'C', siblingIndex: 1, parentTaskGroupId: parentOf3 },
    { id: idOf(4), name: 'D', siblingIndex: 0, parentTaskGroupId: idOf(1), ...groupOf4 },
  ]
  return { ...document, scheduleData: { ...scheduleData, tasks, taskGroups } }
}

/** @purity pure */
function newShape(): Loose {
  const document = documentOf()
  const { tasks, ...scheduleData } = document['scheduleData'] as Loose
  const taskGroups = (tasks as Loose[]).map((task) => ({ id: idOf(task['uid']), name: task['name'] }))
  return {
    ...document,
    scheduleData: {
      ...scheduleData,
      tasks: (tasks as Loose[]).map(({ siblingIndex: _dropped, ...task }) => task),
      taskGroupTree: taskGroups.map(({ id }) => ({ taskGroupId: id })),
      taskGroups,
    },
  }
}

const OLD = textOf(oldShape())
const BAD_HEIGHT = textOf(oldShape({ minHeightPx: 0 }))
const HEIGHT_NOTE = `DATA LOSS: The converter dropped minHeightPx of the task group ${idOf(4)}, because the value was not valid`

const FROM_OLDER_SHAPE = 'converted 2.0.0 without taskGroupTree -> 2.0.0: '
const MADE_TREE_LINE = `${FROM_OLDER_SHAPE}The converter made taskGroupTree from parentTaskGroupId and siblingIndex of the task groups. `
  + 'A task group without parentTaskGroupId is at the top level'

/** @purity pure */
function conversionLinesOf(stderr: string): string[] {
  return stderr.split('\n').filter((line) => line.startsWith('converted '))
}

describe('GoodRelax Scheduler Command Line Interface and a 2.0.0 file without taskGroupTree (FR-397)', () => {
  it('IMPS-2244: a reading command answers in the new shape and does not change the folder', async () => {
    const folder = makeFolder({ [PLAN]: OLD })
    const before = folderOf(folder)
    const ran = await runCli(folder, ['readDocument', PLAN])
    expect(ran.code).toBe(0)
    expect(answerOf(ran)['scheduleData'].taskGroupTree).toHaveLength(2)
    expect(folderOf(folder)).toEqual(before)
  })

  it('IMPS-2244: an edit writes the file in the new shape with the edit applied', async () => {
    const folder = makeFolder({ [PLAN]: OLD })
    const ran = await apply(folder, [renameOf(2, NEW_NAME)])
    expect(ran.code).toBe(0)
    const { scheduleData, documentSettings, grsJsonVersion } = documentIn(folder)
    expect(grsJsonVersion).toBe('2.0.0')
    expect(scheduleData.taskGroupTree).toEqual([
      { taskGroupId: idOf(2) },
      { taskGroupId: idOf(1), children: [{ taskGroupId: idOf(4) }, { taskGroupId: idOf(3) }] },
    ])
    expect((scheduleData.tasks as Loose[]).map((task) => task['uid'])).toEqual([4, 3, 2, 1])
    for (const task of scheduleData.tasks as Loose[]) expect(task).not.toHaveProperty('siblingIndex')
    for (const group of scheduleData.taskGroups as Loose[]) {
      for (const key of ['siblingIndex', 'parentTaskGroupId', 'showMode', 'minHeightPx']) expect(group).not.toHaveProperty(key)
    }
    expect(documentSettings.taskGroupDisplaySettings).toEqual([
      { taskGroupId: idOf(1), showMode: 'hidden' }, { taskGroupId: idOf(4), minHeightPx: 80 },
    ])
    expect(taskIn(folder, 2)['name']).toBe(NEW_NAME)
    expect(answerOf(ran)).not.toHaveProperty('grsJsonVersion')
  })

  it('IMPS-2253: the converting edit keeps the original bytes although a dated backup is a minute old, the next edit does not', async () => {
    const folder = makeFolder({ [PLAN]: OLD, [FRESH]: 'a fresh dated backup' })
    const first = await apply(folder, [renameOf(2, NEW_NAME)])
    expect(first.code).toBe(0)
    expect(readFileSync(join(folder, DATED), 'utf8')).toBe(OLD)
    expect(first.stderr).toContain(DATED)
    const second = await apply(folder, [renameOf(2, `${NEW_NAME} 2`)])
    expect(second.code).toBe(0)
    expect(Object.keys(folderOf(folder))).toEqual([DATED, FRESH, PLAN, bakOf(PLAN)].sort())
    expect(readFileSync(join(folder, DATED), 'utf8')).toBe(OLD)
  })

  it('IMPS-2244: a note of the conversion goes to standard error and not to standard output', async () => {
    const folder = makeFolder({ [PLAN]: BAD_HEIGHT })
    const read = await runCli(folder, ['readTasks', PLAN])
    const written = await apply(folder, [renameOf(2, NEW_NAME)])
    for (const ran of [read, written]) {
      expect(ran.code).toBe(0)
      expect(ran.stderr).toContain(`converted 2.0.0 without taskGroupTree -> 2.0.0: ${HEIGHT_NOTE}`)
      expect(ran.stdout).not.toContain('DATA LOSS')
    }
  })

  it('IMPS-2241: --dryRun of an edit writes no file and no backup', async () => {
    const folder = makeFolder({ [PLAN]: OLD })
    const before = folderOf(folder)
    const ran = await runCli(folder, ['applyCommands', PLAN, '--request', requestOf([renameOf(2, NEW_NAME)]), '--dryRun'])
    expect(ran.code).toBe(0)
    expect(answerOf(ran)['outcome'].isAccepted).toBe(true)
    expect(answerOf(ran)).not.toHaveProperty('grsJsonVersion')
    expect(folderOf(folder)).toEqual(before)
  })

  it('IMPS-2434: a group whose parent does not exist is refused with exit code 1 and the folder stays', async () => {
    const text = textOf(oldShape({}, idOf(99)))
    const folder = makeFolder({ [PLAN]: text })
    const before = folderOf(folder)
    const request = requestOf([renameOf(2, NEW_NAME)], documentOf()['documentStamp'])
    const ran = await runCli(folder, ['applyCommands', PLAN, '--request', request])
    expect(ran.code).toBe(1)
    // Spec: IMPS-2269
    // Why: a refusal holds no value of the schedule, so the pointer names the group and the id stays out.
    expect((refusalOf(ran)['documentFaults'] as Loose[]).map((fault) => fault['jsonPointer'])).toEqual(['/scheduleData/taskGroups/2'])
    expect(`${ran.stdout}\n${ran.stderr}`).not.toContain(idOf(3))
    expect(folderOf(folder)).toEqual(before)
  })

  it.each([
    ['a whole tree', oldShape()],
    ['a group whose parent does not exist', oldShape({}, idOf(99))],
  ])('IMPS-2244: the old shape with grsJsonVersion 2.1.0 and %s is refused as grsJsonVersionTooNew and the folder stays', async (_name, document) => {
    const folder = makeFolder({ [PLAN]: textOf({ ...document, grsJsonVersion: '2.1.0' }) })
    const before = folderOf(folder)
    const request = requestOf([renameOf(2, NEW_NAME)], documentOf()['documentStamp'])
    const ran = await runCli(folder, ['applyCommands', PLAN, '--request', request])
    expect(ran.code).toBe(1)
    expect(refusalOf(ran)['reason']).toBe('grsJsonVersionTooNew')
    expect(folderOf(folder)).toEqual(before)
  })

  it('IMPS-2253: a 2.0.0 file with taskGroupTree gets no conversion note and no new dated backup beside a fresh one', async () => {
    const folder = makeFolder({ [PLAN]: textOf(newShape()) })
    writeFileSync(join(folder, FRESH), 'a fresh dated backup')
    const ran = await apply(folder, [renameOf(2, NEW_NAME)])
    expect(ran.code).toBe(0)
    expect(ran.stderr).toBe('')
    expect(Object.keys(folderOf(folder))).toEqual([FRESH, PLAN, bakOf(PLAN)].sort())
  })

  it.each([
    { file: 'no other note', text: OLD, others: [] as string[] },
    { file: 'one other note', text: BAD_HEIGHT, others: [`${FROM_OLDER_SHAPE}${HEIGHT_NOTE}`] },
  ])('SCN-1006 IMPS-2244: with $file the made tree is told first and once, on standard error only', async ({ text, others }) => {
    const folder = makeFolder({ [PLAN]: text })
    const read = await runCli(folder, ['readTasks', PLAN])
    const request = requestOf([renameOf(2, NEW_NAME)], documentOf()['documentStamp'])
    const written = await runCli(folder, ['applyCommands', PLAN, '--request', request])
    for (const ran of [read, written]) {
      expect(ran.code).toBe(0)
      expect(conversionLinesOf(ran.stderr)).toEqual([MADE_TREE_LINE, ...others])
      expect(ran.stdout).not.toContain('made taskGroupTree')
    }
  })

  it('SCN-1006 IMPS-2244: task groups without parentTaskGroupId stand at the top level, and the made tree is told', async () => {
    const document = oldShape()
    const taskGroups = [{ id: idOf(1), name: 'A' }, { id: idOf(2), name: 'B' }, { id: idOf(3), name: 'C' }, { id: idOf(4), name: 'D' }]
    const folder = makeFolder({ [PLAN]: textOf({ ...document, scheduleData: { ...(document['scheduleData'] as Loose), taskGroups } }) })
    const ran = await apply(folder, [renameOf(2, NEW_NAME)])
    expect(ran.code).toBe(0)
    expect(conversionLinesOf(ran.stderr)).toContain(MADE_TREE_LINE)
    expect(documentIn(folder)['scheduleData'].taskGroupTree).toEqual(taskGroups.map(({ id }) => ({ taskGroupId: id })))
  })

  it('IMPS-2244: a conversion from 1.x tells no made tree line', async () => {
    const folder = makeFolder({ [PLAN]: textOf({ ...oldShape(), grsJsonVersion: '1.0.0' }) })
    const ran = await runCli(folder, ['readTasks', PLAN])
    expect(ran.code).toBe(0)
    expect(ran.stderr).not.toContain('made taskGroupTree')
  })

  it.each([
    ['the older rows', oldShape()],
    ['the newer rows', newShape()],
  ])('SCN-1007 IMPS-2244: a file with taskGroupTree null and %s is not converted, and the edit is refused as schemaViolation', async (_name, document) => {
    const scheduleData = { ...(document['scheduleData'] as Loose), taskGroupTree: null }
    const folder = makeFolder({ [PLAN]: textOf({ ...document, scheduleData }) })
    const before = folderOf(folder)
    const request = requestOf([renameOf(2, NEW_NAME)], documentOf()['documentStamp'])
    const ran = await runCli(folder, ['applyCommands', PLAN, '--request', request])
    expect(ran.code).toBe(1)
    expect(refusalOf(ran)['reason']).toBe('schemaViolation')
    expect(conversionLinesOf(ran.stderr)).toEqual([])
    expect(folderOf(folder)).toEqual(before)
  })
})
