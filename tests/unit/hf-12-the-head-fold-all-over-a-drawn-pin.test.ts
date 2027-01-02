// File: hf-12-the-head-fold-all-over-a-drawn-pin.test: HF-12 / IMPS-1112: after the head's Collapse Below a pinned top level stays drawn, and a second press writes nothing.

import { afterEach, describe, expect, it } from 'vitest'

import { shell, taskGroupDocument, type ShellBench } from './cr-541-stage'

const PANEL = 'Task Group Panel'

const HEAD_COLLAPSE_BELOW = 'IC-78'

const PINNED_TOP_LEVEL = 'g1'

// Why: g1 and g3 are top level; g2 sits under g1. A pin on g1 draws it through its own hide (CR-862).
const TREE = [
  { id: 'g1', parentId: null },
  { id: 'g2', parentId: 'g1' },
  { id: 'g3', parentId: null },
] as const

const benches: ShellBench[] = []
afterEach(() => {
  for (const bench of benches.splice(0, benches.length)) bench.restore()
})

const pinnedBench = (): ShellBench => {
  const bench = shell(taskGroupDocument(TREE, { pinnedTaskGroupIds: [PINNED_TOP_LEVEL] }))
  benches.push(bench)
  return bench
}

const modesOf = (bench: ShellBench): Record<string, string> =>
  Object.fromEntries((bench.groups() ?? []).map((group: any) => [group.id, group.showMode ?? 'automatic']))

const drawnPinnedIds = (bench: ShellBench): readonly string[] =>
  bench.last().taskGroupPanel.pinnedTitles.map((title: any) => title.taskGroupId)

// Spec: HF-12, IMPS-1108, IMPS-1109, IMPS-1112, T-328
describe('HF-12 -- the head fold-all over a drawn pin', () => {
  it('the first press folds every task group, the pinned top level stays drawn', () => {
    const bench = pinnedBench()
    expect(bench.last().taskGroupPanel.canCloseEveryTaskGroup, 'premise: something is open to fold').toBe(true)
    bench.press(PANEL, HEAD_COLLAPSE_BELOW, null)
    expect(modesOf(bench)).toEqual({ g1: 'hiddenUntilZoomIn', g2: 'hiddenUntilZoomIn', g3: 'hiddenUntilZoomIn' })
    expect(drawnPinnedIds(bench), 'the pin wins over its own hide (CR-862)').toEqual([PINNED_TOP_LEVEL])
  })

  it('a second press writes nothing and puts no notification up (RS-32 is not shown)', () => {
    const bench = pinnedBench()
    bench.press(PANEL, HEAD_COLLAPSE_BELOW, null)
    const before = JSON.stringify(bench.loop.document())
    bench.press(PANEL, HEAD_COLLAPSE_BELOW, null)
    expect(JSON.stringify(bench.loop.document())).toBe(before)
    expect(bench.notifications()).toEqual([])
    expect(drawnPinnedIds(bench)).toEqual([PINNED_TOP_LEVEL])
  })
})
