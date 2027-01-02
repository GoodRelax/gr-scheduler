// File: dfc-1720-a-task-group-control-tip-sits-under-its-task-group.test: DFC-1720: a task group control's tooltip is anchored to the control of the task group the pointer is on, never to the top task group's.

import { describe, expect, it } from 'vitest'

import type { TaskGroupTitle, TaskGroupPanel, Tooltip } from '../../src/adapter/screen-renderer/screen-renderer'
import { fillTaskGroupTitleTree, taskGroupTitleTreeHoldsOf } from '../../src/framework/dom-screen-surface/task-group-panel-drawing'
import { tooltipAnchorTable, tooltipElement, tooltipMarksOf } from '../../src/framework/dom-screen-surface/tooltips-drawing'
import { descendants, stage, type FakeElement } from '../fixtures/fake-browser'

const TASK_GROUP_CONTROLS = ['IC-58', 'IC-59', 'IC-77', 'IC-60'] as const

const taskGroupTitle = (taskGroupId: string, y: number): TaskGroupTitle => ({
  taskGroupId,
  depth: 0,
  box: { x: 0, y, width: 300, height: 24 },
  indentPx: 0,
  fontPx: 14,
  label: taskGroupId,
  wholeLabel: taskGroupId,
  isLabelTruncated: false,
  taskGroupButtons: { canOpen: true, canClose: true, canCloseBelow: true },
  isPinned: false,
  isSelected: false,
})

const PANEL = {
  pinnedTitles: [],
  titles: [taskGroupTitle('top', 0), taskGroupTitle('lower', 400)],
} as unknown as TaskGroupPanel

const drawnTree = () => {
  const built = stage()
  const root = built.host.createElement('div') as unknown as FakeElement
  const tree = built.host.createElement('div') as unknown as FakeElement
  root.append(tree)
  const table = tooltipAnchorTable(root as unknown as HTMLElement)
  fillTaskGroupTitleTree(built.host, tree as unknown as HTMLElement, PANEL, table.anchorsOf('Task Group Title Tree'), taskGroupTitleTreeHoldsOf())
  const controlOf = (taskGroupId: string, icon: string): FakeElement => {
    const row = tree.children.find((one) => one.getAttribute('data-group-id') === taskGroupId)
    const found = row === undefined ? undefined : descendants(row).find((one) => one.getAttribute('data-icon') === icon)
    if (found === undefined) throw new Error(`premise: task group ${taskGroupId} draws ${icon}`)
    return found
  }
  return { built, table, controlOf }
}

const placedAt = (element: FakeElement, top: number, left: number): void => {
  const rect = { x: left, y: top, width: 16, height: 16, top, left, right: left + 16, bottom: top + 16 }
  element.getBoundingClientRect = () => rect
}

const styleNumber = (element: HTMLElement, name: string): number =>
  Number(new RegExp(`(?:^|;)${name}:(-?[\\d.]+)(?:px)?;`).exec(element.getAttribute('style') ?? '')?.[1])

// Spec: IN-3, UF-112
describe('DFC-1720 -- IN-3 / UF-112: the tip stands under the control the pointer is on', () => {
  for (const icon of TASK_GROUP_CONTROLS) {
    it(`${icon} on the lower task group: the tip's top is that task group's control's bottom, not the top task group's`, () => {
      const { built, table, controlOf } = drawnTree()
      placedAt(controlOf('top', icon), 0, 280)
      placedAt(controlOf('lower', icon), 400, 280)
      const tip: Tooltip = { anchor: { kind: 'icon', icon, taskGroupId: 'lower' }, text: icon, assignment: null }
      const drawn = tooltipElement(built.host, tip, table.anchorFor, tooltipMarksOf())
      expect(styleNumber(drawn, 'top')).toBe(416)
      expect(styleNumber(drawn, 'left')).toBe(280)
    })
  }

  it('a task group the tree does not hold finds no control, rather than the first one in the tree', () => {
    const { built, table, controlOf } = drawnTree()
    placedAt(controlOf('top', 'IC-58'), 50, 280)
    const tip: Tooltip = { anchor: { kind: 'icon', icon: 'IC-58', taskGroupId: 'gone' }, text: 'IC-58', assignment: null }
    expect(styleNumber(tooltipElement(built.host, tip, table.anchorFor, tooltipMarksOf()), 'top')).toBe(0)
  })
})
