// File: cr-892-imps-2058-the-task-group-title-tree-moves-its-rows.test: CR-892 IMPS-2058: fillTaskGroupTitleTree keys its rows by task group and moves a row whose content is unchanged.

import { describe, expect, it } from 'vitest'

import type { TaskGroupTitle, TaskGroupPanel } from '../../src/adapter/screen-renderer/screen-renderer'
import { fillTaskGroupTitleTree, taskGroupTitleTreeHoldsOf } from '../../src/framework/dom-screen-surface/task-group-panel-drawing'
import { stage, type FakeElement } from '../fixtures/fake-browser'

const taskGroupTitle = (taskGroupId: string, y: number, label = taskGroupId): TaskGroupTitle =>
  ({
    taskGroupId,
    depth: 0,
    box: { x: 0, y, width: 300, height: 24 },
    indentPx: 0,
    fontPx: 14,
    label,
    wholeLabel: label,
    isLabelTruncated: false,
    taskGroupButtons: { canOpen: true, canClose: false, canCloseBelow: false },
    isPinned: false,
    isSelected: false,
  }) as TaskGroupTitle

const panelOf = (titles: readonly TaskGroupTitle[]): TaskGroupPanel =>
  ({ pinnedTitles: [], titles, groupGridLines: titles.map((one) => ({ x: 0, y: one.box.y + 23, width: 300, height: 1 })) }) as unknown as TaskGroupPanel

const treeOf = () => {
  const built = stage()
  const tree = built.host.createElement('div') as unknown as FakeElement
  const holds = taskGroupTitleTreeHoldsOf()
  const draw = (panel: TaskGroupPanel) => {
    const anchors = new Map<string, HTMLElement>()
    fillTaskGroupTitleTree(built.host, tree as unknown as HTMLElement, panel, anchors, holds)
    return anchors
  }
  const rows = () => tree.children.filter((one) => one.getAttribute('data-group-id') !== null)
  return { draw, rows }
}

// Spec: IMPS-2058, U-23, NFR-002
describe('CR-892 IMPS-2058 the Task Group Title Tree moves its rows', () => {
  it('a frame that only scrolls reuses every row element and moves it to its new top', () => {
    const { draw, rows } = treeOf()
    draw(panelOf([taskGroupTitle('first', 0), taskGroupTitle('second', 24)]))
    const before = rows()

    draw(panelOf([taskGroupTitle('first', -40), taskGroupTitle('second', -16)]))
    const after = rows()

    expect(after).toHaveLength(2)
    expect(after[0]).toBe(before[0])
    expect(after[1]).toBe(before[1])
    expect(after[0]?.getAttribute('style')).toContain('top:-40px;')
    expect(after[1]?.getAttribute('style')).toContain('top:-16px;')
  })

  it('a changed name builds that row again and leaves the other row as it was', () => {
    const { draw, rows } = treeOf()
    draw(panelOf([taskGroupTitle('first', 0), taskGroupTitle('second', 24)]))
    const before = rows()

    draw(panelOf([taskGroupTitle('first', 0, 'renamed'), taskGroupTitle('second', 24)]))
    const after = rows()

    expect(after[0]).not.toBe(before[0])
    expect(after[0]?.textContent).toContain('renamed')
    expect(after[1]).toBe(before[1])
  })

  it('a reused row is anchored again, with its controls, in the fresh anchor map', () => {
    const { draw, rows } = treeOf()
    const first = draw(panelOf([taskGroupTitle('first', 0)]))

    const second = draw(panelOf([taskGroupTitle('first', 12)]))

    expect([...second.keys()]).toEqual([...first.keys()])
    expect(second.get('taskGroupTitle first')).toBe(rows()[0])
    expect(second.get('icon IC-58 first')).toBe(first.get('icon IC-58 first'))
  })

  it('a row that leaves the panel is dropped, and the order follows the panel', () => {
    const { draw, rows } = treeOf()
    draw(panelOf([taskGroupTitle('first', 0), taskGroupTitle('second', 24)]))
    const second = rows()[1]

    draw(panelOf([taskGroupTitle('second', 0)]))

    expect(rows()).toHaveLength(1)
    expect(rows()[0]).toBe(second)
  })
})
