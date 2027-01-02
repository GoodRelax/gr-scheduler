// File: cr-1003-a-merge-keeps-the-task-groups-of-another-plan-apart.contract.test: CR-1003 part A: a merge tells the task groups of two plans apart, refuses a tree that gets too deep, and adds no display settings (MG-22 to MG-24, SCN-985 to SCN-988).
import { describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { jsonFromDocument } from '../../src/adapter/document-codec/json-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import type { ScheduleData, TaskGroup } from '../../src/entity/document-model/schedule/schedule'
import { importDocument, type ImportFormat, type ImportOutcome, type MergeMapping } from '../../src/use-case/import-document/import-document'
import { betaOpenRefusals } from '../unit/grs-json-converter/beta-opens'
import { OPEN_CHOOSER, closeImportReport, here, jsonBytes, partName, reasonWords, replaceWith, settingNumber, shellStage } from './cr-610-file-flow-stage'

const ID = (digit: string): string => `cccccccc-0000-4000-8000-00000000000${digit}`
const [A, B, C, D, E, TOP] = [ID('a'), ID('b'), ID('c'), ID('d'), ID('e'), ID('0')] as const
const SESSION = 'dddddddd-1111-4222-8333-444444444444'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const MAX_DEPTH = settingNumber('S-125')

type GroupRow = Partial<TaskGroup> & { readonly id: string }
interface TaskRow { readonly uid: number; readonly name?: string; readonly group: string }

/** @purity pure */
function planOf(groups: readonly GroupRow[], tasks: readonly TaskRow[], more: Partial<ScheduleData> = {}): Document {
  const base = here()
  const task = base.scheduleData.tasks![0]!
  return { ...base, scheduleData: {
    ...base.scheduleData,
    tasks: tasks.map(({ uid, name, group }, index) => ({ ...task, uid, name: name ?? `Task ${uid}`, siblingIndex: index, grs: { ...task.grs, taskGroupId: group } })),
    taskGroups: groups.map((group, index) => ({ siblingIndex: index, ...group })),
    ...more,
  } }
}

/** @purity pure */
function mergeOf(current: Document, incoming: Document, kind: 'allSame' | 'allDifferent', format: ImportFormat = 'grsJson', importSessionId = SESSION): ImportOutcome {
  const mapping: MergeMapping = { kind }
  return importDocument({
    current, incoming, choice: 'merge', format, merge: { mapping },
    isValidationPassed: true, isAnotherOpenInProgress: false, isUnsavedEditsDiscardConfirmed: true, defaultSettings: {}, importSessionId,
  })
}

/** @purity pure */
function mergedOf(...given: Parameters<typeof mergeOf>): Document {
  const outcome = mergeOf(...given)
  if (!outcome.ok) throw new Error(JSON.stringify(outcome.refusal))
  expect(betaOpenRefusals(JSON.parse(jsonFromDocument(outcome.document))), 'the saved file opens again').toEqual([])
  return outcome.document
}

const groupsOf = (document: Document): readonly TaskGroup[] => document.scheduleData.taskGroups ?? []
const groupNamed = (document: Document, name: string): TaskGroup => {
  const found = groupsOf(document).filter((one) => one.name === name)
  if (found.length !== 1) throw new Error(`${found.length} task groups are named ${name}`)
  return found[0]!
}
const groupNameOfTask = (document: Document, name: string): string | undefined => {
  const task = document.scheduleData.tasks!.find((one) => one.name === name)!
  return groupsOf(document).find((one) => one.id === task.grs.taskGroupId)?.name
}

// Spec: FR-056, MG-12, MG-22
describe('SCN-985: a task group of another plan is added as another task group although its id is the same', () => {
  const site = planOf([{ id: A, name: 'Screens' }], [{ uid: 1, name: 'Login', group: A }])
  const box = {
    style: {}, firstDay: '2026-04-06', lastDay: '2026-04-10', firstTaskGroupId: A, lastTaskGroupId: B,
  }
  const warehouse = planOf(
    [{ id: A, name: 'Stock', representativeTaskUid: 1 }, { id: B, name: 'Receiving', parentTaskGroupId: A }],
    [{ uid: 1, name: 'Stocktaking', group: A }],
    {
      highlightBoxes: [{ id: ID('1'), ...box }] as never,
      commentBoxes: [{ id: ID('2'), text: 'Note', leaderTarget: { type: 'freePoint', dateTime: '2026-04-06T08:00:00', taskGroupId: A, taskGroupTopOffsetPercent: 50 }, bodyOffsetPx: { dx: 10, dy: 10 }, style: {} }] as never,
    })

  it('keeps the task group of the open plan and adds the other under a new id that no task group holds', () => {
    const merged = mergeOf(site, warehouse, 'allDifferent')
    if (!merged.ok) throw new Error(JSON.stringify(merged.refusal))
    const { document } = merged
    expect(groupsOf(document)[0]).toEqual(site.scheduleData.taskGroups![0])
    expect(groupsOf(document)).toHaveLength(3)
    const stock = groupNamed(document, 'Stock')
    expect(stock.id).toMatch(UUID)
    expect([A, B]).not.toContain(stock.id)
    expect(groupNameOfTask(document, 'Login')).toBe('Screens')
    expect(groupNameOfTask(document, 'Stocktaking')).toBe('Stock')
    expect(groupNamed(document, 'Receiving')).toMatchObject({ id: B, parentTaskGroupId: stock.id })
    expect(stock.representativeTaskUid).toBe(document.scheduleData.tasks!.find((one) => one.name === 'Stocktaking')!.uid)
  })

  it('moves the annotations of the other plan with the new id', () => {
    const merged = mergeOf(site, warehouse, 'allDifferent')
    if (!merged.ok) throw new Error(JSON.stringify(merged.refusal))
    const { commentBoxes, highlightBoxes } = merged.document.scheduleData
    const stockId = groupNamed(merged.document, 'Stock').id
    expect(highlightBoxes![0]).toMatchObject({ firstTaskGroupId: stockId, lastTaskGroupId: B })
    expect(commentBoxes![0]!.leaderTarget).toMatchObject({ type: 'freePoint', taskGroupId: stockId })
    expect(merged.report.droppedReferences).toEqual([])
  })

  it('moves both ends of a highlight box when both of its task groups get a new id', () => {
    const current = planOf([{ id: A, name: 'Screens' }, { id: B, name: 'Server' }], [{ uid: 1, name: 'Login', group: A }])
    const incoming = planOf([{ id: A, name: 'Stock' }, { id: B, name: 'Shelves' }], [{ uid: 1, name: 'Stocktaking', group: A }], { highlightBoxes: [{ id: ID('1'), ...box }] as never })
    const merged = mergeOf(current, incoming, 'allDifferent')
    if (!merged.ok) throw new Error(JSON.stringify(merged.refusal))
    const [stockId, shelvesId] = [groupNamed(merged.document, 'Stock').id, groupNamed(merged.document, 'Shelves').id]
    expect([A, B]).not.toContain(shelvesId)
    expect(merged.document.scheduleData.highlightBoxes).toMatchObject([{ firstTaskGroupId: stockId, lastTaskGroupId: shelvesId }])
  })

  it('gives every task group of its own a new id, and never one that either plan holds', () => {
    const first = mergeOf(site, planOf([{ id: A, name: 'Stock' }], [{ uid: 1, group: A }]), 'allDifferent')
    if (!first.ok) throw new Error(JSON.stringify(first.refusal))
    const minted = groupNamed(first.document, 'Stock').id
    const current = planOf([{ id: A, name: 'Screens' }, { id: B, name: 'Server' }], [{ uid: 1, group: A }])
    const incoming = planOf([{ id: A, name: 'Stock' }, { id: B, name: 'Shelves' }, { id: minted, name: 'Receiving' }], [{ uid: 1, group: A }, { uid: 2, group: B }])
    const merged = mergedOf(current, incoming, 'allDifferent')
    const ids = groupsOf(merged).map((one) => one.id)
    expect(ids).toHaveLength(5)
    expect(new Set(ids).size).toBe(5)
    for (const id of ids) expect(id).toMatch(UUID)
    expect(groupNamed(merged, 'Receiving').id).toBe(minted)
  })
})

// Spec: FR-056, MG-12, MG-22
it('SCN-986: a task group renamed in a copy stays one task group, and keeps the name of the open document', () => {
  const current = planOf([{ id: A, name: 'Design' }], [{ uid: 1, name: 'Draft of screens', group: A }])
  const copy = planOf([{ id: A, name: 'Basic design' }], [{ uid: 1, name: 'Draft of screens', group: A }])
  const merged = mergedOf(current, copy, 'allSame')
  expect(groupsOf(merged)).toEqual(current.scheduleData.taskGroups)
})

describe('MG-22: two task groups with one id are the same when one of the four conditions holds', () => {
  const LOGIN = { uid: 1, name: 'Login' }

  it('condition 1 fails when the overwritten task lies in another task group of the open document', () => {
    const current = planOf([{ id: A, name: 'Screens' }, { id: B, name: 'Server' }], [{ ...LOGIN, group: B }])
    const merged = mergedOf(current, planOf([{ id: A, name: 'Stock' }], [{ ...LOGIN, group: A }]), 'allSame')
    expect(groupsOf(merged).map((one) => one.name)).toEqual(['Screens', 'Server', 'Stock'])
    expect(groupNameOfTask(merged, 'Login')).toBe('Stock')
  })

  it('condition 2: the representative task overwrites the representative task', () => {
    const current = planOf([{ id: A, name: 'Design', representativeTaskUid: 1 }, { id: B, name: 'Server' }], [{ ...LOGIN, group: B }])
    const copy = planOf([{ id: A, name: 'Basic design', representativeTaskUid: 1 }, { id: B, name: 'Server' }], [{ ...LOGIN, group: B }])
    expect(groupsOf(mergedOf(current, copy, 'allSame'))).toEqual(current.scheduleData.taskGroups)
  })

  it('condition 3: the names are the same, and both stand at the top or under the same task group', () => {
    const current = planOf([{ id: A, name: 'Design' }, { id: B, name: 'Screens', parentTaskGroupId: A }], [{ ...LOGIN, group: A }])
    const copy = planOf([{ id: A, name: 'Design' }, { id: B, name: 'Screens', parentTaskGroupId: A }], [{ uid: 2, group: B }])
    const merged = mergedOf(current, copy, 'allSame')
    expect(groupsOf(merged)).toEqual(current.scheduleData.taskGroups)
    expect(groupNameOfTask(merged, 'Task 2')).toBe('Screens')
  })

  it('condition 3 fails below task groups that differ, and when one of the two stands at the top', () => {
    const current = planOf([{ id: A, name: 'Design' }, { id: B, name: 'Screens', parentTaskGroupId: A }], [{ ...LOGIN, group: A }])
    const other = planOf([{ id: A, name: 'Stock' }, { id: B, name: 'Screens', parentTaskGroupId: A }], [{ uid: 2, group: B }])
    expect(groupsOf(mergedOf(current, other, 'allSame'))).toHaveLength(4)
    const atTop = planOf([{ id: B, name: 'Screens' }], [{ uid: 2, group: B }])
    expect(groupsOf(mergedOf(current, atTop, 'allSame'))).toHaveLength(3)
  })

  it('condition 3 takes two missing names as one name, and a missing name and a name as two (MG-3)', () => {
    const unnamed = planOf([{ id: A }], [{ ...LOGIN, group: A }])
    expect(groupsOf(mergedOf(unnamed, planOf([{ id: A }], [{ uid: 2, group: A }]), 'allSame'))).toHaveLength(1)
    expect(groupsOf(mergedOf(unnamed, planOf([{ id: A, name: 'Stock' }], [{ uid: 2, group: A }]), 'allSame'))).toHaveLength(2)
  })

  it('condition 4: a task group below is the same, and it makes its renamed ancestors the same', () => {
    const current = planOf([{ id: A, name: 'Design' }, { id: B, name: 'Screens', parentTaskGroupId: A }, { id: C, name: 'Notes', parentTaskGroupId: A }], [{ ...LOGIN, group: B }])
    const copy = planOf(
      [{ id: A, name: 'Basic design' }, { id: D, name: 'New level', parentTaskGroupId: A }, { id: B, name: 'Screens', parentTaskGroupId: D }, { id: C, name: 'Notes', parentTaskGroupId: A }],
      [{ ...LOGIN, group: B }, { uid: 2, group: C }])
    const merged = mergedOf(current, copy, 'allSame')
    expect(groupsOf(merged).slice(0, 3)).toEqual(current.scheduleData.taskGroups)
    expect(groupsOf(merged).slice(3).map((one) => [one.name, one.parentTaskGroupId])).toEqual([['New level', A]])
    expect(groupNameOfTask(merged, 'Task 2'), 'condition 3 follows from condition 4').toBe('Notes')
  })

  it('condition 4 fails when the task group is not below the one of the same id in the open document', () => {
    const current = planOf([{ id: A, name: 'Design' }, { id: B, name: 'Screens' }], [{ ...LOGIN, group: B }])
    const other = planOf([{ id: A, name: 'Stock' }, { id: B, name: 'Screens', parentTaskGroupId: A }], [{ ...LOGIN, group: B }])
    expect(groupsOf(mergedOf(current, other, 'allSame')).map((one) => one.name)).toEqual(['Design', 'Screens', 'Stock'])
  })

  it('MG-21 is judged by the new id: a task of another plan does not enter the restricted task group', () => {
    const current = planOf([{ id: A, name: 'Screens', allowedEditorIds: ['taro@example.com'] }], [{ ...LOGIN, group: A }])
    const merged = mergedOf(current, planOf([{ id: A, name: 'Stock' }], [{ uid: 2, name: 'Stocktaking', group: A }]), 'allDifferent')
    expect(groupNameOfTask(merged, 'Stocktaking')).toBe('Stock')
    expect(groupsOf(merged)[0]).toEqual(current.scheduleData.taskGroups![0])
  })
})

/** @purity pure */
function chainOf(ids: readonly string[], names: readonly string[]): readonly GroupRow[] {
  return ids.map((id, index) => ({ id, name: names[index]!, siblingIndex: 0, ...(index === 0 ? {} : { parentTaskGroupId: ids[index - 1]! }) }))
}

const AT_LEVEL_TWO = planOf(chainOf([TOP, A], ['Top', 'A']), [{ uid: 1, name: 'Base', group: A }])
const FIVE_LEVELS = planOf(chainOf([A, B, C, D, E], ['A', 'B', 'C', 'D', 'E']), [{ uid: 1, name: 'Base', group: A }, { uid: 2, name: 'Deep', group: E }])

// Spec: FR-056, MG-23, OP-20, RS-149
describe('SCN-987: GRS refuses the whole merge when the task group tree gets deeper than S-125', () => {
  it('tells RS-149 with the task group and the limit, and keeps the document, the stamp, the history and the save target', async () => {
    const built = await shellStage()
    await replaceWith(built, built.file('plan.json', jsonBytes(AT_LEVEL_TWO)))
    const before = built.loop.document()
    const api = installAgentApi({ ...built.loop.agentApiSeams(), writerName: 'Agent', schemaVersion: before.grsJsonVersion } as never)
    const stamp = api.readStamp()
    await built.open(built.file('other.json', jsonBytes(FIVE_LEVELS)))
    await built.press(OPEN_CHOOSER(), 'IC-72')
    await built.press(partName('U-61'), 'IC-95')
    await closeImportReport(built)
    const told = built.last().notifications
    expect(told.flatMap((one) => one.raisedNotifications.map(({ reason }) => reason))).toEqual(['RS-149'])
    const filled = (word: string): string => word.replaceAll('{taskGroupName}', 'E').replaceAll('{maxDepth}', String(MAX_DEPTH))
    const words = reasonWords('RS-149') as ReturnType<typeof reasonWords> & { readonly nextStep: { readonly ja: string } }
    expect(told[0]!.text).toBe(filled(words.text.ja))
    expect(told[0]!.nextSteps).toEqual([filled(words.nextStep.ja)])
    expect(built.loop.document()).toEqual(before)
    expect(api.readStamp()).toEqual(stamp)
    expect(built.loop.hasUnsavedEdits()).toBe(false)
  })

  it('MG-23: a tree that ends at the limit merges', () => {
    const atTop = planOf(chainOf([A], ['A']), [{ uid: 1, name: 'Base', group: A }])
    expect(groupsOf(mergedOf(atTop, FIVE_LEVELS, 'allSame'))).toHaveLength(MAX_DEPTH)
  })

  it('MG-23: names the first task group past the limit from the top of the tree, not the first in the file', () => {
    const late = { id: ID('1'), name: 'Late', parentTaskGroupId: D, siblingIndex: 1 }
    const unnamed = { id: E, parentTaskGroupId: D, siblingIndex: 0 }
    const incoming = planOf([...chainOf([A, B, C, D], ['A', 'B', 'C', 'D']), late, unnamed], [{ uid: 1, name: 'Base', group: A }])
    expect(mergeOf(AT_LEVEL_TWO, incoming, 'allSame')).toMatchObject({ ok: false, refusal: { reason: 'taskGroupTreeTooDeep', rule: 'MG-23', taskGroupName: null } })
  })

  it('MG-23: a merge of an MSPDI is refused by the same limit', () => {
    const incoming = planOf(
      chainOf([A, B, C, D, E], ['A', 'B', 'C', 'D', 'E']).map((group, index) => ({ ...group, representativeTaskUid: index + 1 })),
      [A, B, C, D, E].map((group, index) => ({ uid: index + 1, group })))
    const current = planOf(chainOf([TOP, A], ['Top', 'A']).map((group) => (group.id === A ? { ...group, representativeTaskUid: 1 } : group)), [{ uid: 1, group: A }])
    expect(mergeOf(current, incoming, 'allSame', 'mspdi')).toMatchObject({ ok: false, refusal: { rule: 'MG-23', taskGroupName: 'E' } })
  })

  it('MG-23: of MG-19, MG-21 and MG-23, only the first by row number is told', () => {
    const restricted: Document = { ...AT_LEVEL_TWO, scheduleData: { ...AT_LEVEL_TWO.scheduleData,
      taskGroups: AT_LEVEL_TWO.scheduleData.taskGroups!.map((one) => ({ ...one, allowedEditorIds: ['taro@example.com'] })) } }
    expect(mergeOf(restricted, FIVE_LEVELS, 'allSame')).toMatchObject({ ok: false, refusal: { rule: 'MG-21' } })
    const full: Document = { ...restricted, scheduleData: { ...restricted.scheduleData, highestIssuedUid: 2147483647 } }
    const other = planOf(FIVE_LEVELS.scheduleData.taskGroups!, [{ uid: 1, name: 'Other', group: A }, { uid: 2, group: E }, { uid: 3, group: TOP }])
    const withTop = { ...other, scheduleData: { ...other.scheduleData, taskGroups: [...other.scheduleData.taskGroups!, { id: TOP, name: 'Top', siblingIndex: 1 }] } }
    expect(mergeOf(full, withTop, 'allDifferent')).toMatchObject({ ok: false, refusal: { rule: 'MG-19' } })
  })
})

// Spec: FR-056, MG-24, S-126
it('SCN-988: a task group that a merge adds starts with no display settings, and the open document keeps its own', () => {
  const start = planOf([{ id: A, name: 'Design', showMode: 'shown' }, { id: C, name: 'Build' }], [{ uid: 1, group: A }])
  const current: Document = { ...start, documentSettings: { ...start.documentSettings, pinnedTaskGroupIds: [A] } }
  const file = planOf(
    [{ id: A, name: 'Design', showMode: 'hidden', minHeightPx: 60 }, { id: B, name: 'Checks', showMode: 'hidden', minHeightPx: 80 }, { id: C, name: 'Build', showMode: 'hidden', minHeightPx: 70 }],
    [{ uid: 1, group: A }, { uid: 2, group: B }])
  const incoming: Document = { ...file, documentSettings: { ...file.documentSettings, pinnedTaskGroupIds: [B] } }
  const merged = mergedOf(current, incoming, 'allSame')
  expect(groupsOf(merged).slice(0, 2)).toEqual(current.scheduleData.taskGroups)
  expect(groupNamed(merged, 'Checks')).toEqual({ id: B, name: 'Checks', siblingIndex: 1 })
  expect(merged.documentSettings?.pinnedTaskGroupIds).toEqual([A])
})
