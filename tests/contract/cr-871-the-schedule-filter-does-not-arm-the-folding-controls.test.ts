// CR-871 (BGQA17 5-3, scene 3) Feature: the schedule filter (TD-8) does not arm the folding controls; what appears collapsed (IMPS-1979) does.

import { describe, expect, it } from 'vitest'

import type { ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import { REQUIREMENTS, taskGroupDocument, type TaskGroupSeed } from '../unit/cr-541-stage'
import { paletteStage } from './wp-p1-palette-stage'

const TASK_GROUP_PANEL = 'Task Group Panel'
const HEAD_OPEN_ALL = 'IC-74'

const IMPS_1979_NOT_THE_FILTER =
  '`GRS` は、日程抽出（表 T-329 の `TD-8`）で描かないタスクグループと、スクロールで画面の外にあるだけのタスクグループを、折りたたまれて見えるものに数えないこと。'
const HF_10_FAINT = '`GRS` は、折りたたまれて見えるタスクグループ（`IMPS-1979`）が 1 つも無いときだけ、`HF-10` のボタンを `FR-029` に従って薄く描くこと。'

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
const drawnIds = (view: ScreenView): readonly string[] =>
  [...view.taskGroupPanel.pinnedTitles, ...view.taskGroupPanel.titles].map((one) => one.taskGroupId)

describe('CR-871 -- the manuscript these cases are driven by', () => {
  it('IMPS-1979: the schedule filter and the scroll do not make a task group appear collapsed', () => {
    expect(REQUIREMENTS).toContain(IMPS_1979_NOT_THE_FILTER)
  })

  it('HF-10: the head Expand Below is faint only while no task group appears collapsed', () => {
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
    const drawn = drawnIds(built.last())
    for (const id of [A, A1, A1A]) expect(drawn, id).not.toContain(id)
    for (const id of [B, B1]) expect(drawn, id).toContain(id)
  })

  it('Then IC-74 and the head Expand One Level (IC-92) are faint: none of them appears collapsed', async () => {
    const built = await expandedThenFiltered()
    expect(built.last().taskGroupPanel.canOpenEveryTaskGroup).toBe(false)
    expect(built.last().taskGroupPanel.canOpenLevelZero).toBe(false)
  })

  it("Then B's Expand Below (IC-58) and Expand One Level (IC-90) are faint", async () => {
    const built = await expandedThenFiltered()
    const b = titleOf(built.last(), B)
    expect(b?.expander.canOpen).toBe(false)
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
    expect(b?.expander.canOpen).toBe(true)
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
    expect(drawnIds(built.last()), 'precondition: the filter leaves A1 out').not.toContain(A1)
    expect(titleOf(built.last(), A)?.expander.canCloseBelow).toBe(true)
  })

  it("Then pressing A's IC-77 folds A1, though A1 is not drawn", async () => {
    const document = withFilter(taskGroupDocument(treeWith(allShown)), [A])
    const built = await paletteStage({ document: document as never })
    await built.press(TASK_GROUP_PANEL, 'IC-77', { taskGroupId: A })
    expect(showModeOf(built, A1)).toBe('hiddenUntilZoomIn')
  })
})

describe('Scenario: Given every task group automatic and drawn by the zoom, none appearing collapsed; When the schedule filter draws only the task of B1', () => {
  async function filteredToB1() {
    return paletteStage({ document: withFilter(taskGroupDocument(treeWith(), EVERY_LEVEL_DEEP), [B1]) as never })
  }

  it('Then pressing IC-74 writes nothing: the filter is no fold to open', async () => {
    const built = await filteredToB1()
    expect(drawnIds(built.last()), 'precondition: the filter leaves A out').not.toContain(A)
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
    expect(drawnIds(built.last()), 'precondition: the filter leaves B1 out').not.toContain(B1)
    const before = taskGroupsOf(built)
    await built.press(TASK_GROUP_PANEL, 'IC-90', { taskGroupId: B })
    expect(taskGroupsOf(built)).toBe(before)
  })
})
