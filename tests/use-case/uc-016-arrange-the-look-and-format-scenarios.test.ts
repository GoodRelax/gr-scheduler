// File: uc-016-arrange-the-look-and-format-scenarios.test: Use-case scenarios of UC-016 (arrange the look and format), table T-334 row VT-1, on the built dist/index.html.
import { expect, test, type Page } from '@playwright/test'
import { VIEWPORT, enableAgentApi, figureBox, launch, openByDrop, press, readDocument, settle } from './uc-harness'
import { NAME, scenarioDocument } from './uc-scenario-document'

test.use({ viewport: VIEWPORT, locale: 'en-US', colorScheme: 'light' })

const BASIC = 1
const PANEL = '[data-role="Properties Panel"] '

const fillOf = async (page: Page): Promise<unknown> =>
  (await readDocument(page)).scheduleData.tasks.find((task) => task.uid === BASIC)?.grs.style.fill?.color

const drawnFillOf = (page: Page): Promise<string | null> => page.locator('[data-figure="task-' + BASIC + '-plan"]').first().getAttribute('fill')

const groundOf = (page: Page): Promise<string | null> => page.locator('[data-figure="ruler-ground"]').first().getAttribute('fill')

const colorSchemeOf = (page: Page): Promise<string> =>
  page.evaluate(() => getComputedStyle(document.querySelector('[data-role="Schedule Canvas"]') as Element).colorScheme)

// Spec: SCN-82, FR-007, FR-041, FR-049, FR-039, PR-12, IC-16, S-72
test('SCN-82 UC-016 the author makes the fill of a task green and the theme dark: the green is recorded and the schedule is drawn again in the dark theme @UC-016.OK', async ({ page }) => {
  await launch(page)
  await enableAgentApi(page)
  await openByDrop(
    page,
    'scenario.json',
    scenarioDocument({
      groups: [NAME.design],
      leftEdgeDay: '2026-12-28',
      dayWidthPx: 40,
      tasks: [{ uid: BASIC, name: NAME.basicDesign, group: NAME.design, start: '2027-01-04', finish: '2027-01-08' }],
      extra: (scheduleData) => {
        const tasks = scheduleData['tasks'] as Array<Record<string, any>>
        tasks[0]!['grs'].style.fill = { color: { type: 'palette', name: 'blue' }, opacityPercent: 100 }
      },
    }),
  )
  expect(await fillOf(page), 'premise: the fill is blue').toEqual({ type: 'palette', name: 'blue' })
  expect(await colorSchemeOf(page), 'premise: GRS draws the schedule in the light theme').toBe('light')
  const blueDrawn = await drawnFillOf(page)
  const lightGround = await groundOf(page)

  await test.step('SCN-82: the author picks green for the fill of the task in the Properties Panel (PR-12)', async () => {
    const plan = (await figureBox(page, 'task-' + BASIC + '-plan'))!
    await page.mouse.dblclick(plan.x + plan.w / 2, plan.y + plan.h / 2)
    await settle(page)
    await page.click(PANEL + '[data-color-palette="PR-12"] >> nth=0 >> [data-color-choice="green"]')
    await settle(page)
  })

  await test.step('SCN-82: GRS records the green fill in the document and draws it', async () => {
    expect(await fillOf(page)).toEqual({ type: 'palette', name: 'green' })
    expect(await drawnFillOf(page), 'the drawn fill follows the recorded one').not.toBe(blueDrawn)
  })

  await test.step('SCN-82: the author turns the theme dark (IC-16), and GRS draws the schedule again in the dark theme', async () => {
    await press(page, 'IC-16')
    expect(await colorSchemeOf(page)).toBe('dark')
    expect(await groundOf(page), 'the ruler ground is drawn again in the dark colors').not.toBe(lightGround)
    expect(await fillOf(page), 'the theme leaves the recorded fill alone').toEqual({ type: 'palette', name: 'green' })
  })
})
