// Spec-only cases of table T-425 on the shipped build: a folded ancestor keeps the bottleneck path mark, and the search status reads the drawn mark.

import { expect, test, type Page } from '@playwright/test'

import { applied, opened } from './manual-scenarios-stage'
import { figureBox, openByDrop, press, settle, VIEWPORT } from '../use-case/uc-harness'
import { groupIdFor, lightColorOf, markerFills, scenarioDocument } from '../use-case/uc-scenario-document'

async function openedWith(page: Page, json: string): Promise<void> {
  await page.setViewportSize(VIEWPORT)
  await opened(page)
  await openByDrop(page, 'diagnosis.json', json)
}

test.describe('T-425 -- the marks of the delay diagnosis on the shipped build', () => {
  test.setTimeout(120_000)

  // Spec: IMPS-609
  test('IMPS-609: the parent task drawn on a task group whose children are folded keeps the DG-3 mark of its bottleneck child', async ({ page }) => {
    // Why: the child C started, stopped early and runs past its finish, so it is the bottleneck; P is its stated parent, one group up.
    const json = scenarioDocument({
      groups: ['Design', 'Basic design'],
      statusDate: '2026-12-09',
      leftEdgeDay: '2026-11-30',
      dayWidthPx: 40,
      tasks: [
        { uid: 1, name: 'Design', group: 'Design', start: '2026-12-01', finish: '2026-12-04', actualStart: '2026-12-01', stop: '2026-12-02' },
        { uid: 2, name: 'Basic design', group: 'Basic design', start: '2026-12-01', finish: '2026-12-04', actualStart: '2026-12-01', stop: '2026-12-02', parent: 1 },
      ],
      extra: (scheduleData) => {
        ;(scheduleData['taskGroups'] as Array<Record<string, unknown>>)[1]!['parentTaskGroupId'] = groupIdFor(0)
      },
    })
    await openedWith(page, json)
    await press(page, 'IC-107')
    expect(await markerFills(page, 2), 'premise: the child is the bottleneck (DG-2)').toContain(lightColorOf('S-387'))
    expect(await markerFills(page, 1), 'premise: the parent shows the bottleneck path (DG-3)').toContain(lightColorOf('S-385'))
    await applied(page, [{ type: 'collapseBelow', pressedTarget: { type: 'taskGroup', taskGroupId: groupIdFor(0) } }], 'the children of Design are folded')
    await settle(page)
    expect(await figureBox(page, `task-group-${groupIdFor(1)}-band`), 'premise: the child group is folded away').toBeNull()
    expect(await markerFills(page, 1)).toContain(lightColorOf('S-385'))
  })

  // Spec: IMPS-622
  test('IMPS-622: the search status of a not-yet-due task downstream of a contradiction reads its drawn not-started mark, not DG-1', async ({ page }) => {
    // Why: A holds an actual finish with no actual start (VC-6, DW-1), so its FS successor B is DG-1 in the diagnosis; B starts after the status date.
    const json = scenarioDocument({
      groups: ['Lane'],
      statusDate: '2026-12-09',
      leftEdgeDay: '2026-11-30',
      dayWidthPx: 40,
      tasks: [
        { uid: 1, name: 'Basic design', group: 'Lane', start: '2026-12-01', finish: '2026-12-04', actualFinish: '2026-12-04' },
        { uid: 2, name: 'Integration test', group: 'Lane', start: '2026-12-14', finish: '2026-12-18', predecessors: [1] },
      ],
    })
    await openedWith(page, json)
    await press(page, 'IC-107')
    const report = await page.evaluate(() => JSON.stringify((window as any).grSchedulerAgentApi.readTableRows('delayDiagnosisReport', '', false, 0, 50)))
    expect(report, 'premise: the report counts B as unreliable (IMPS-621)').toContain('Integration test')
    expect(await markerFills(page, 2), 'premise: B is not drawn with the DG-1 ground (IMPS-615)').not.toContain(lightColorOf('S-389'))
    const rows = await page.evaluate(() => (window as any).grSchedulerAgentApi.readSearchRows('', false, 0, 50))
    const found: Array<Record<string, unknown>> = []
    const walk = (node: unknown): void => {
      if (Array.isArray(node)) node.forEach(walk)
      else if (node !== null && typeof node === 'object') {
        if ((node as Record<string, unknown>)['taskUid'] === 2 && 'progressStatusMark' in (node as object)) found.push(node as Record<string, unknown>)
        Object.values(node).forEach(walk)
      }
    }
    walk(rows)
    expect(found.length, 'premise: the search reads B').toBe(1)
    expect(found[0]!['progressStatusMark']).toBe('notStarted')
  })
})
