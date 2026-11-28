// DFC-1000 spec-only cases: T-051 HF-10 / CR-570 decision 15 -- the head open-all entrance (IC-74) is armed while any task group the picture has not drawn exists, a task group scrolled out of the window included; pressed, it opens that task group and tells nothing; with every task group drawn it is faint and a press tells RS-31.

import { describe, expect, it } from 'vitest'

import type { ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import { taskGroupDocument, type TaskGroupSeed } from '../unit/cr-541-stage'
import { REQUIREMENTS } from './cr-610-file-flow-stage'
import { specTable } from './spec-table'
import { paletteStage } from './wp-p1-palette-stage'

const HEAD_OPEN_ALL = 'IC-74'
const TASK_GROUP_PANEL = 'Task Group Panel'
const NOTHING_TO_OPEN = 'RS-31'

const HF_10_NOT_IN_HF_18 =
  '`GRS` は、押したタスクグループの配下に `FR-018` の 表 T-329 で描かれていないタスクグループが 1 つでもあるとき、`Expand Below Button` の押しが何かを変えると判ずること'
const FIRST = 'f0000000-0000-4000-8000-000000000000'
const FIRST_CHILD = 'f0000000-0000-4000-8000-0000000000c1'
const TASK_GROUPS = 40
const SCROLLED_TO = 25

const idOf = (index: number): string => `f0000000-0000-4000-8000-${String(index).padStart(12, '0')}`

// Why: a folded task group is, in beta, a parent whose children wait for a zoom in (alpha collapsed on the parent).
function documentWith(firstState: 'collapsed' | 'auto') {
  const rows: TaskGroupSeed[] = [
    { id: FIRST, parentId: null },
    firstState === 'collapsed' ? { id: FIRST_CHILD, parentId: FIRST, showMode: 'hiddenUntilZoomIn' } : { id: FIRST_CHILD, parentId: FIRST },
    ...Array.from({ length: TASK_GROUPS - 1 }, (_, index) => ({ id: idOf(index + 1), parentId: null })),
  ]
  return taskGroupDocument(rows, {
    // Why: alpha drew every placed task group of this two-level tree at its zoom; a beta document without a depth draws
    // depth 1 only (fix-4 probe), so the 'auto' tree holds the depth its picture drew (automaticallyShownDepth 2).
    ...(firstState === 'auto' ? { verticalZoom: { ratio: 1, automaticallyShownDepth: 2 } } : {}),
    scrollPosition: {
      type: 'fixed',
      leftEdgeDay: '2026-04-01',
      leftEdgeDayOffsetPercent: 0,
      topEdgeTaskGroupId: idOf(SCROLLED_TO),
      topEdgeTaskGroupOffsetPercent: 0,
    },
  })
}

const toldReasons = (view: ScreenView): readonly string[] =>
  view.notices.flatMap((one) => one.raisedNotices.map((two) => two.reason))

const showModeOf = (document: { scheduleData: { taskGroups: readonly { id: string; showMode?: string }[] } }, id: string): string =>
  document.scheduleData.taskGroups.find((one) => one.id === id)?.showMode ?? 'automatic'

describe('DFC-1000 -- the manuscript these cases are driven by', () => {
  it('HF-2 / HF-10: an open entrance is armed by task groups the picture has not drawn under it, not by what is folded by hand', () => {
    expect(REQUIREMENTS).toContain(HF_10_NOT_IN_HF_18)
  })

  it('T-109 IC-74 is the entrance of HF-10 on the Task Group Panel', () => {
    const row = specTable('T-109').rows.find((one) => one.id === HEAD_OPEN_ALL)
    expect(row?.cells.join(' ')).toContain('HF-10')
  })
})

describe('DFC-1000 -- HF-10 a folded task group scrolled out of the window still arms the head entrance', () => {
  it('precondition: the folded task group is not among the titles the window shows', async () => {
    const built = await paletteStage({ document: documentWith('collapsed') as never })
    expect(built.last().taskGroupPanel.titles.map((one) => one.taskGroupId)).not.toContain(FIRST)
    expect(built.last().taskGroupPanel.titles.length).toBeGreaterThan(0)
  })

  it('IC-74 is armed', async () => {
    const built = await paletteStage({ document: documentWith('collapsed') as never })
    expect(built.last().taskGroupPanel.canOpenEveryTaskGroup).toBe(true)
  })

  it('pressing IC-74 opens the folded task group and tells nothing', async () => {
    const built = await paletteStage({ document: documentWith('collapsed') as never })
    await built.press(TASK_GROUP_PANEL, HEAD_OPEN_ALL)
    expect(showModeOf(built.loop.document() as never, FIRST_CHILD)).not.toBe('hiddenUntilZoomIn')
    expect(toldReasons(built.last())).not.toContain(NOTHING_TO_OPEN)
  })
})

describe('DFC-1000 -- HF-10 with every task group drawn the head entrance has nothing to open', () => {
  it('IC-74 is faint', async () => {
    const built = await paletteStage({ document: documentWith('auto') as never })
    expect(built.last().taskGroupPanel.canOpenEveryTaskGroup).toBe(false)
  })

  it('pressing IC-74 carries RS-31 unseen (CR-712) and writes nothing', async () => {
    const built = await paletteStage({ document: documentWith('auto') as never })
    const before = JSON.stringify(built.loop.document().scheduleData.taskGroups)
    await built.press(TASK_GROUP_PANEL, HEAD_OPEN_ALL)
    expect(toldReasons(built.last())).not.toContain(NOTHING_TO_OPEN)
    expect(JSON.stringify(built.loop.document().scheduleData.taskGroups)).toBe(before)
  })
})

// Spec: HF-2
async function documentWithFoldedGrandchildBelowTheWindow() {
  const flat = await paletteStage({ document: taskGroupDocument(Array.from({ length: TASK_GROUPS }, (_, index) => ({ id: idOf(index), parentId: null }))) as never })
  const shown = flat.last().taskGroupPanel.titles
  const lastShown = shown[shown.length - 1]?.taskGroupId
  if (lastShown === undefined) throw new Error('the window shows no task group title')
  const at = Number(lastShown.slice(-12))
  const rows: TaskGroupSeed[] = Array.from({ length: TASK_GROUPS }, (_, index) => ({ id: idOf(index), parentId: null }))
  rows.splice(at + 1, 0, { id: FIRST_CHILD, parentId: lastShown }, { id: idOf(900), parentId: FIRST_CHILD })
  rows.splice(at + 3, 0, { id: idOf(901), parentId: idOf(900), showMode: 'hiddenUntilZoomIn' })
  return { lastShown, document: taskGroupDocument(rows) }
}

describe('DFC-1000 -- HF-2 the task group entrance counts the task groups under it that lie below the window', () => {
  it('the last task group the window shows has IC-58 armed when only a folded task group below the window is not drawn', async () => {
    const { lastShown, document } = await documentWithFoldedGrandchildBelowTheWindow()
    const built = await paletteStage({ document: document as never })
    const title = built.last().taskGroupPanel.titles.find((one) => one.taskGroupId === lastShown)
    expect(title, 'precondition: the task group is still the last one shown').toBeDefined()
    expect(built.last().taskGroupPanel.titles.map((one) => one.taskGroupId)).not.toContain(idOf(900))
    expect(title?.expander.canOpen).toBe(true)
  })

  it('pressing it opens the folded task group below the window and tells nothing', async () => {
    const { lastShown, document } = await documentWithFoldedGrandchildBelowTheWindow()
    const built = await paletteStage({ document: document as never })
    await built.press(TASK_GROUP_PANEL, 'IC-58', { taskGroupId: lastShown })
    expect(showModeOf(built.loop.document() as never, idOf(901))).not.toBe('hiddenUntilZoomIn')
    expect(toldReasons(built.last())).not.toContain('RS-28')
  })
})
