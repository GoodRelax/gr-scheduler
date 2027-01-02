// File: uc-014-merge-schedules-into-one-scenarios.test: Use-case scenarios of UC-014 (merge several schedules into one) that uc-014-merge-schedules-into-one.test.ts does not name, table T-334 row VT-1.
import { expect, test } from '@playwright/test'
import { VIEWPORT, enableAgentApi, icon, launch, openByDrop, openThroughIc1, readDocument, settle } from './uc-harness'
import { NAME, scenarioDocument } from './uc-scenario-document'

test.use({ viewport: VIEWPORT, locale: 'en-US' })

const NOW = new Date('2027-01-08T10:00:00')
const REVIEW = '[data-role="Difference Review Dialog"]'
const NOTE = 'Review the interface list'
const ASSIGNEE = 'Planner B'

const CURRENT = scenarioDocument({
  groups: [NAME.manufacturing],
  tasks: [{ uid: 1, name: NAME.shipping, group: NAME.manufacturing, start: '2027-01-18', finish: '2027-01-22' }],
})

// Why: other.json holds a task group, a dependency, an annotation and an assignee of its own; its ids differ from the current document's.
const OTHER = scenarioDocument({
  groups: [NAME.design, NAME.test],
  groupIdBase: 50,
  tasks: [
    { uid: 101, name: NAME.basicDesign, group: NAME.design, start: '2027-01-04', finish: '2027-01-08' },
    { uid: 102, name: NAME.detailedDesign, group: NAME.design, start: '2027-01-11', finish: '2027-01-15', predecessors: [101] },
    { uid: 103, name: NAME.integrationTest, group: NAME.test, start: '2027-01-18', finish: '2027-01-22' },
  ],
  extra: (scheduleData, groupIdOf) => {
    scheduleData['resources'] = [{ uid: 201, name: ASSIGNEE, type: 1, isCostResource: false }]
    scheduleData['assignments'] = [{ uid: 301, taskUid: 101, resourceUid: 201 }]
    scheduleData['commentBoxes'] = [
      {
        id: '5c000000-0000-4000-8000-00000000c054',
        text: NOTE,
        style: { fill: { color: { type: 'theme' }, opacityPercent: 100 }, font: { color: { type: 'theme' }, sizePx: 12 } },
        leaderTarget: { type: 'freePoint', dateTime: '2027-01-06T12:00:00', taskGroupId: groupIdOf(NAME.design), taskGroupTopOffsetPercent: 50 },
        bodyOffsetPx: { dx: 40, dy: -40 },
      },
    ]
  },
})

// Spec: FR-056
test('SCN-54 UC-014 merging a GRS JSON adds its task groups, dependencies, annotations and assignees too @UC-014.OK', async ({ page }) => {
  await page.clock.setFixedTime(NOW)
  await launch(page)
  await enableAgentApi(page)
  await openByDrop(page, 'current.json', CURRENT)
  await openThroughIc1(page, 'other.json', OTHER, 'IC-72')
  if ((await page.locator(REVIEW).count()) > 0) {
    await page.click(icon('IC-96', REVIEW))
    await settle(page)
  }
  const merged = (await readDocument(page)).scheduleData
  expect(merged.taskGroups.map((group) => group.name).sort()).toEqual([NAME.design, NAME.manufacturing, NAME.test].sort())
  const uidOf = (name: string): number => merged.tasks.find((task) => task.name === name)?.uid as number
  for (const name of [NAME.shipping, NAME.basicDesign, NAME.detailedDesign, NAME.integrationTest]) expect(uidOf(name), name).toBeDefined()
  const designId = merged.taskGroups.find((group) => group.name === NAME.design)!.id
  expect(merged.tasks.find((task) => task.uid === uidOf(NAME.basicDesign))!.grs.taskGroupId).toBe(designId)
  const links = merged.tasks.find((task) => task.uid === uidOf(NAME.detailedDesign))!.predecessorLinks ?? []
  expect(links.map((link: { predecessorUid: number }) => link.predecessorUid)).toEqual([uidOf(NAME.basicDesign)])
  expect((merged.commentBoxes ?? []).map((box) => box.text)).toEqual([NOTE])
  const assignee = (merged.resources ?? []).find((resource) => resource.name === ASSIGNEE)
  expect(assignee).toBeDefined()
  const assigned = (merged.assignments ?? []).filter((one) => one.resourceUid === assignee!.uid).map((one) => one.taskUid)
  expect(assigned).toEqual([uidOf(NAME.basicDesign)])
})
