// File: uc-004-show-dependencies-between-tasks-scenarios.test: Use-case scenarios of UC-004 (show dependencies between tasks) that uc-004-show-dependencies-between-tasks.test.ts does not name, table T-334 row VT-1.
import { expect, test } from '@playwright/test'
import { VIEWPORT, drag, enableAgentApi, figureBox, icon, launch, openByDrop, press, readDocument, type Box } from './uc-harness'
import { NAME, scenarioDocument } from './uc-scenario-document'

test.use({ viewport: VIEWPORT, locale: 'en-US' })

const NOW = new Date('2027-01-08T10:00:00')
const BASIC = 1
const DETAILED = 2

// Why: a segment crosses a shape when it runs through the inside of the shape's box, not along or onto its edge.
const crosses = (from: number[], to: number[], box: Box): boolean => {
  const inside = 0.5
  const [x1, y1] = [Math.min(from[0]!, to[0]!), Math.min(from[1]!, to[1]!)]
  const [x2, y2] = [Math.max(from[0]!, to[0]!), Math.max(from[1]!, to[1]!)]
  const overlapX = Math.min(x2, box.x + box.w - inside) - Math.max(x1, box.x + inside)
  const overlapY = Math.min(y2, box.y + box.h - inside) - Math.max(y1, box.y + inside)
  return overlapX >= 0 && overlapY >= 0 && (overlapX > 0 || overlapY > 0)
}

// Spec: FR-009
test('SCN-17 UC-004 the dependency between two tasks whose dates overlap takes more bends @UC-004.OK', async ({ page }) => {
  await page.clock.setFixedTime(NOW)
  await launch(page)
  await enableAgentApi(page)
  await openByDrop(
    page,
    'scenario.json',
    scenarioDocument({
      groups: [NAME.design],
      leftEdgeDay: '2026-12-28',
      dayWidthPx: 40,
      tasks: [
        { uid: BASIC, name: NAME.basicDesign, group: NAME.design, start: '2027-01-04', finish: '2027-01-08' },
        { uid: DETAILED, name: NAME.detailedDesign, group: NAME.design, start: '2027-01-06', finish: '2027-01-12' },
      ],
    }),
  )
  const from = (await figureBox(page, 'task-' + BASIC + '-plan'))!
  const to = (await figureBox(page, 'task-' + DETAILED + '-plan'))!
  await press(page, 'IC-61')
  await expect(page.locator(icon('IC-61'))).toHaveAttribute('data-armed', 'true')
  await drag(page, { x: from.x + from.w * 0.85, y: from.y + from.h / 2 }, { x: to.x + to.w * 0.15, y: to.y + to.h / 2 })
  const links = (await readDocument(page)).scheduleData.tasks.find((task) => task.uid === DETAILED)!.predecessorLinks ?? []
  expect(links.map((link: { predecessorUid: number; type: number }) => [link.predecessorUid, link.type])).toEqual([[BASIC, 1]])
  const raw = (await page.locator('[data-figure="dep-' + BASIC + '-' + DETAILED + '"]').first().getAttribute('points')) ?? ''
  const route = raw.trim().split(/\s+/).map((pair) => pair.split(',').map(Number))
  expect(route, 'four bends (T-018 DP-1, T-222 RP-4 / RP-5)').toHaveLength(6)
  const shapes = [['the predecessor', (await figureBox(page, 'task-' + BASIC + '-plan'))!], ['the successor', (await figureBox(page, 'task-' + DETAILED + '-plan'))!]] as const
  for (let i = 1; i < route.length; i++) {
    for (const [name, box] of shapes) {
      expect(crosses(route[i - 1]!, route[i]!, box), 'segment ' + i + ' does not cross ' + name).toBe(false)
    }
  }
})
