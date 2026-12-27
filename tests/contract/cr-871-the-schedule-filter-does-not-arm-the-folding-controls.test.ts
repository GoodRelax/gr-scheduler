// File: cr-871-the-schedule-filter-does-not-arm-the-folding-controls.test: CR-871 (BGQA17 5-3, scene 3) Feature: the schedule filter (TD-8) does not arm the folding controls; what is collapsed (IMPS-1979) does.

import { describe, expect, it } from 'vitest'

import type { ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import { REQUIREMENTS, taskGroupDocument, type TaskGroupSeed } from '../unit/cr-541-stage'
import { paletteStage } from './wp-p1-palette-stage'

const TASK_GROUP_PANEL = 'Task Group Panel'
const HEAD_OPEN_ALL = 'IC-74'

const IMPS_1979_NOT_THE_FILTER =
  '`GRS` は、日程抽出（表 T-329 の `TD-8`）で描かないタスクグループと、スクロールで画面の外にあるだけのタスクグループを、折りたたまれているものに数えないこと。'
const HF_10_FAINT = '`GRS` は、折りたたまれているタスクグループ（`IMPS-1979`）が 1 つも無いときだけ、`HF-10` のボタンを `FR-029` に従って薄く描くこと。'

const A = 'c8710000-0000-4000-8000-00000000000a'
const A1 = 'c8710000-0000-4000-8000-0000000000a1'
const A1A = 'c8710000-0000-4000-8000-000000000a1a'
const B = 'c8710000-0000-4000-8000-00000000000b'
const B1 = 'c8710000-0000-4000-8000-0000000000b1'
// Why: taskGroupDocument gives each row one task, uid = row index + 1.
const TASK_OF: Readonly<Record<string, number>> = { [A]: 1, [A1]: 2, [A1A]: 3, [B]: 4, [B1]: 5 }

type ShowMode = TaskGroupSeed['showMode']

function treeWith(showModes: Readonly<Record<string, ShowMode>> = {}): TaskGroupSeed[] {
  const seed = (id: string, parentId: string | null): TaskGroupSeed =>
    showModes[id] === undefined ? { id, parentId } : { id, parentId, showMode: showModes[id] }
  return [seed(A, null), seed(A1, A), seed(A1A, A1), seed(B, null), seed(B1, B)]
}

const ONE_LEVEL_DEEP = { verticalZoom: { ratio: 1, automaticallyShownDepth: 1 } }
const EVERY_LEVEL_DEEP = { verticalZoom: { ratio: 1, automaticallyShownDepth: 3 } }

const filteredTo = (taskGroupIds: readonly string[]) => ({
  searchWindow: { isScheduleFilteredByChecks: true, checkedTaskUids: taskGroupIds.map((id) => TASK_OF[id]) },
})

type DocumentJson = Record<string, any>

function withFilter(document: DocumentJson, taskGroupIds: readonly string[]): DocumentJson {
  const copy = structuredClone(document)
  copy.documentSettings = { ...copy.documentSettings, tableWindows: filteredTo(taskGroupIds) }
  return copy
}

type Stage = Awaited<ReturnType<typeof paletteStage>>
const taskGroupsOf = (built: Stage): string => JSON.stringify(built.loop.document().scheduleData.taskGroups)
const showModeOf = (built: Stage, id: string): string | undefined =>
  (built.loop.document().scheduleData.taskGroups ?? []).find((one) => one.id === id)?.showMode

const titleOf = (view: ScreenView, id: string) => view.taskGroupPanel.titles.find((one) => one.taskGroupId === id)
const onScreenIds = (view: ScreenView): readonly string[] =>
  [...view.taskGroupPanel.pinnedTitles, ...view.taskGroupPanel.titles].map((one) => one.taskGroupId)

describe('CR-871 -- the manuscript these cases are driven by', () => {
  it('IMPS-1979: the schedule filter and the scroll do not count a task group as collapsed', () => {
    expect(REQUIREMENTS).toContain(IMPS_1979_NOT_THE_FILTER)
  })

  it('HF-10: the head Expand Below is faint only while no task group is collapsed', () => {
    expect(REQUIREMENTS).toContain(HF_10_FAINT)
  })
})

describe('Scenario (BGQA17 scene 3): Given a tree A > A1 > A1a and B > B1 drawn one level deep, and IC-74 pressed; When the schedule filter draws only the task of B1', () => {
  async function expandedThenFiltered() {
    const folded = await paletteStage({ document: taskGroupDocument(treeWith(), ONE_LEVEL_DEEP) as never })
    expect(folded.last().taskGroupPanel.canOpenEveryTaskGroup, 'precondition: the zoom folds A1, A1a and B1').toBe(true)
    await folded.press(TASK_GROUP_PANEL, HEAD_OPEN_ALL)
    expect(folded.last().taskGroupPanel.canOpenEveryTaskGroup, 'precondition: IC-74 left nothing folded').toBe(false)
    const expanded = JSON.parse(JSON.stringify(folded.loop.document())) as DocumentJson
    return paletteStage({ document: withFilter(expanded, [B1]) as never })
  }

  it('Then A, A1 and A1a are not drawn', async () => {
    const built = await expandedThenFiltered()
    const drawn = onScreenIds(built.last())
    for (const id of [A, A1, A1A]) expect(drawn, id).not.toContain(id)
    for (const id of [B, B1]) expect(drawn, id).toContain(id)
  })

  it('Then IC-74 and the head Expand One Level (IC-92) are faint: none of them is collapsed', async () => {
    const built = await expandedThenFiltered()
    expect(built.last().taskGroupPanel.canOpenEveryTaskGroup).toBe(false)
    expect(built.last().taskGroupPanel.canOpenLevelZero).toBe(false)
  })

  it("Then B's Expand Below (IC-58) and Expand One Level (IC-90) are faint", async () => {
    const built = await expandedThenFiltered()
    const b = titleOf(built.last(), B)
    expect(b?.taskGroupButtons.canOpen).toBe(false)
    expect(b?.canOpenOneLevel).toBe(false)
  })

  it('Then pressing IC-74 writes nothing', async () => {
    const built = await expandedThenFiltered()
    const before = JSON.stringify(built.loop.document().scheduleData.taskGroups)
    await built.press(TASK_GROUP_PANEL, HEAD_OPEN_ALL)
    expect(JSON.stringify(built.loop.document().scheduleData.taskGroups)).toBe(before)
  })
})

describe("Scenario: Given every task group shown but B1 retracted into B by a person; When the schedule filter draws only the task of B", () => {
  const shownButB1Retracted = { [A]: 'shown', [A1]: 'shown', [A1A]: 'shown', [B]: 'shown', [B1]: 'hidden' } as const

  it("Then IC-74, B's IC-58 and B's IC-90 are armed", async () => {
    const document = withFilter(taskGroupDocument(treeWith(shownButB1Retracted)), [B])
    const built = await paletteStage({ document: document as never })
    expect(built.last().taskGroupPanel.canOpenEveryTaskGroup).toBe(true)
    const b = titleOf(built.last(), B)
    expect(b?.taskGroupButtons.canOpen).toBe(true)
    expect(b?.canOpenOneLevel).toBe(true)
  })

  it("Then pressing B's IC-90 brings B1 back", async () => {
    const document = withFilter(taskGroupDocument(treeWith(shownButB1Retracted)), [B])
    const built = await paletteStage({ document: document as never })
    await built.press(TASK_GROUP_PANEL, 'IC-90', { taskGroupId: B })
    expect(showModeOf(built, B1)).not.toBe('hidden')
  })

  it('Then pressing IC-74 brings B1 back', async () => {
    const document = withFilter(taskGroupDocument(treeWith(shownButB1Retracted)), [B])
    const built = await paletteStage({ document: document as never })
    await built.press(TASK_GROUP_PANEL, HEAD_OPEN_ALL)
    const b1 = (built.loop.document().scheduleData.taskGroups ?? []).find((one) => one.id === B1)
    expect(b1?.showMode).not.toBe('hidden')
  })
})

describe('Scenario: Given every task group shown; When the schedule filter draws only the task of A', () => {
  const allShown = { [A]: 'shown', [A1]: 'shown', [A1A]: 'shown', [B]: 'shown', [B1]: 'shown' } as const

  it("Then A's Collapse Below (IC-77) is armed, though A1 is not drawn", async () => {
    const document = withFilter(taskGroupDocument(treeWith(allShown)), [A])
    const built = await paletteStage({ document: document as never })
    expect(onScreenIds(built.last()), 'precondition: the filter leaves A1 out').not.toContain(A1)
    expect(titleOf(built.last(), A)?.taskGroupButtons.canCloseBelow).toBe(true)
  })

  it("Then pressing A's IC-77 folds A1, though A1 is not drawn", async () => {
    const document = withFilter(taskGroupDocument(treeWith(allShown)), [A])
    const built = await paletteStage({ document: document as never })
    await built.press(TASK_GROUP_PANEL, 'IC-77', { taskGroupId: A })
    expect(showModeOf(built, A1)).toBe('hiddenUntilZoomIn')
  })
})

describe('Scenario: Given every task group automatic and drawn by the zoom, none collapsed; When the schedule filter draws only the task of B1', () => {
  async function filteredToB1() {
    return paletteStage({ document: withFilter(taskGroupDocument(treeWith(), EVERY_LEVEL_DEEP), [B1]) as never })
  }

  it('Then pressing IC-74 writes nothing: the filter is no fold to open', async () => {
    const built = await filteredToB1()
    expect(onScreenIds(built.last()), 'precondition: the filter leaves A out').not.toContain(A)
    const before = taskGroupsOf(built)
    await built.press(TASK_GROUP_PANEL, HEAD_OPEN_ALL)
    expect(taskGroupsOf(built)).toBe(before)
  })

  it('Then pressing the head Expand One Level (IC-92) writes nothing', async () => {
    const built = await filteredToB1()
    const before = taskGroupsOf(built)
    await built.press(TASK_GROUP_PANEL, 'IC-92')
    expect(taskGroupsOf(built)).toBe(before)
  })
})

describe("Scenario: Given every task group automatic and drawn by the zoom; When the schedule filter draws only the task of B, so B1 is left out", () => {
  it("Then pressing B's Expand One Level (IC-90) writes nothing", async () => {
    const built = await paletteStage({ document: withFilter(taskGroupDocument(treeWith(), EVERY_LEVEL_DEEP), [B]) as never })
    expect(onScreenIds(built.last()), 'precondition: the filter leaves B1 out').not.toContain(B1)
    const before = taskGroupsOf(built)
    await built.press(TASK_GROUP_PANEL, 'IC-90', { taskGroupId: B })
    expect(taskGroupsOf(built)).toBe(before)
  })
})

describe('Scenario (HF-12): Given B retracted by a person; When the schedule filter leaves A out, so no task group is drawn', () => {
  const bRetracted = { [B]: 'hidden', [B1]: 'hidden' } as const
  const document = () => withFilter(taskGroupDocument(treeWith(bRetracted)), [B1])

  it('Then the head Collapse Below (IC-78) is armed: A is not collapsed, only filtered out', async () => {
    const built = await paletteStage({ document: document() as never })
    expect(onScreenIds(built.last()), 'precondition: nothing is drawn').toEqual([])
    expect(built.last().taskGroupPanel.canCloseEveryTaskGroup).toBe(true)
  })

  it('Then pressing IC-78 folds A', async () => {
    const built = await paletteStage({ document: document() as never })
    await built.press(TASK_GROUP_PANEL, 'IC-78')
    expect(showModeOf(built, A)).toBe('hiddenUntilZoomIn')
  })
})

describe('Scenario (TD-2, TD-5): Given A collapsed below by a person and A1 pinned', () => {
  const aCollapsedA1Pinned = () =>
    taskGroupDocument(treeWith({ [A1]: 'hiddenUntilZoomIn', [A1A]: 'hiddenUntilZoomIn' }), { pinnedTaskGroupIds: [A1] })

  it("Then A1 is drawn, so A's Expand One Level (IC-90) is faint, and A1A is collapsed, so A's Expand Below (IC-58) is armed", async () => {
    const built = await paletteStage({ document: aCollapsedA1Pinned() as never })
    expect(onScreenIds(built.last()), 'precondition: the pin draws A1').toContain(A1)
    const a = titleOf(built.last(), A)
    expect(a?.canOpenOneLevel).toBe(false)
    expect(a?.taskGroupButtons.canOpen).toBe(true)
  })

  it("Then A's Collapse Below (IC-77) is faint, and pressing it writes nothing: the pin keeps A1 drawn and A1A is collapsed already (HF-11)", async () => {
    const built = await paletteStage({ document: aCollapsedA1Pinned() as never })
    expect(titleOf(built.last(), A)?.taskGroupButtons.canCloseBelow).toBe(false)
    const before = taskGroupsOf(built)
    await built.press(TASK_GROUP_PANEL, 'IC-77', { taskGroupId: A })
    expect(taskGroupsOf(built)).toBe(before)
  })
})

const DEEP = Array.from({ length: 7 }, (_, index) => `c8710000-0000-4000-8000-0000000d000${index + 1}`)
const DEEP_TREE: readonly TaskGroupSeed[] = DEEP.map((id, index) => ({ id, parentId: index === 0 ? null : DEEP[index - 1]! }))
const deepDocument = () => taskGroupDocument(DEEP_TREE, { verticalZoom: { ratio: 1, automaticallyShownDepth: 5 } })

describe('Scenario (TD-4): Given a chain seven task groups deep and the zoom drawing five levels', () => {
  it('Then levels six and seven are collapsed: IC-74 and the level-five Expand One Level (IC-90) are armed', async () => {
    const built = await paletteStage({ document: deepDocument() as never })
    expect(onScreenIds(built.last()), 'precondition: five levels are drawn').toEqual(DEEP.slice(0, 5))
    expect(built.last().taskGroupPanel.canOpenEveryTaskGroup).toBe(true)
    expect(titleOf(built.last(), DEEP[4]!)?.canOpenOneLevel).toBe(true)
  })
})

type Press = { readonly entry: string; readonly taskGroupId?: string; readonly isArmed: boolean }

function pressesOf(view: ScreenView): readonly Press[] {
  const panel = view.taskGroupPanel
  const head: Press[] = [
    { entry: 'IC-74', isArmed: panel.canOpenEveryTaskGroup === true },
    { entry: 'IC-92', isArmed: panel.canOpenLevelZero === true },
    { entry: 'IC-78', isArmed: panel.canCloseEveryTaskGroup === true },
  ]
  const rows = [...panel.pinnedTitles, ...panel.titles].flatMap((title): Press[] => [
    { entry: 'IC-58', taskGroupId: title.taskGroupId, isArmed: title.taskGroupButtons.canOpen === true },
    { entry: 'IC-90', taskGroupId: title.taskGroupId, isArmed: title.canOpenOneLevel === true },
    { entry: 'IC-77', taskGroupId: title.taskGroupId, isArmed: title.taskGroupButtons.canCloseBelow === true },
  ])
  return [...head, ...rows]
}

const AGREEMENT_CASES: readonly (readonly [string, () => DocumentJson])[] = [
  ['the zoom draws one level', () => taskGroupDocument(treeWith(), ONE_LEVEL_DEEP)],
  ['a chain seven deep, the zoom draws five levels', deepDocument],
  ['every task group shown, the filter draws B1', () => withFilter(taskGroupDocument(treeWith({ [A]: 'shown', [A1]: 'shown', [A1A]: 'shown', [B]: 'shown', [B1]: 'shown' })), [B1])],
  ['the zoom draws every level, the filter draws B', () => withFilter(taskGroupDocument(treeWith(), EVERY_LEVEL_DEEP), [B])],
  ['B1 retracted, the filter draws B', () => withFilter(taskGroupDocument(treeWith({ [B1]: 'hidden' })), [B])],
  ['A collapsed below, A1 pinned', () => taskGroupDocument(treeWith({ [A1]: 'hiddenUntilZoomIn', [A1A]: 'hiddenUntilZoomIn' }), { pinnedTaskGroupIds: [A1] })],
  ['A collapsed below, A1 pinned, the zoom draws one level, the filter draws A1A', () =>
    withFilter(taskGroupDocument(treeWith({ [A1]: 'hiddenUntilZoomIn', [A1A]: 'hiddenUntilZoomIn' }), { ...ONE_LEVEL_DEEP, pinnedTaskGroupIds: [A1] }), [A1A])],
  ['B1 pinned and shown', () => taskGroupDocument(treeWith({ [B1]: 'shown' }), { pinnedTaskGroupIds: [B1] })],
]

async function expectDarkExactlyWhenItWrites(documentOf: () => DocumentJson): Promise<void> {
  const presses = pressesOf((await paletteStage({ document: documentOf() as never })).last())
  expect(presses.length, 'precondition: the panel draws controls').toBeGreaterThan(3)
  for (const press of presses) {
    const built = await paletteStage({ document: documentOf() as never })
    const before = taskGroupsOf(built)
    await built.press(TASK_GROUP_PANEL, press.entry, press.taskGroupId === undefined ? {} : { taskGroupId: press.taskGroupId })
    const wrote = taskGroupsOf(built) !== before
    expect(wrote, `${press.entry} ${press.taskGroupId ?? 'head'}: drawn ${press.isArmed ? 'dark' : 'faint'}`).toBe(press.isArmed)
  }
}

// Spec: HF-13, IMPS-1979, IMPS-1980, FR-029
describe('Scenario (HF-13): Given each document below; When each folding control the panel draws is pressed; Then it writes exactly when it is drawn dark', () => {
  it.each(AGREEMENT_CASES)('%s', async (_name, documentOf) => {
    await expectDarkExactlyWhenItWrites(documentOf)
  })
})
