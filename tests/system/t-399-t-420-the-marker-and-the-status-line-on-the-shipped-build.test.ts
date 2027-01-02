// File: t-399-t-420-the-marker-and-the-status-line-on-the-shipped-build.test: Spec-only cases of T-399 and T-420 on the shipped build: how the progress status mark is inked, placed and pressed, and when the status line is drawn.

import { expect, test, type Page } from '@playwright/test'

import { applied, middle, opened, pressAt } from './manual-scenarios-stage'
import { figureBox, openByDrop, readDocument, settle, VIEWPORT } from '../use-case/uc-harness'
import { scenarioDocument } from '../use-case/uc-scenario-document'

// Why: one task in each state of T-021 under a status date of 12-09: in progress, finished, suspended, not started, late.
const DOCUMENT = scenarioDocument({
  groups: ['Lane'],
  statusDate: '2026-12-09',
  leftEdgeDay: '2026-11-30',
  dayWidthPx: 40,
  tasks: [
    { uid: 1, name: 'Run', group: 'Lane', start: '2026-12-07', finish: '2026-12-18', actualStart: '2026-12-07', actualStop: '2026-12-09' },
    { uid: 2, name: 'Done', group: 'Lane', start: '2026-12-01', finish: '2026-12-04', actualStart: '2026-12-01', actualFinish: '2026-12-04' },
    { uid: 3, name: 'Wait', group: 'Lane', start: '2026-12-14', finish: '2026-12-18' },
    { uid: 4, name: 'Late', group: 'Lane', start: '2026-12-02', finish: '2026-12-04' },
    { uid: 5, name: 'Held', group: 'Lane', start: '2026-12-07', finish: '2026-12-18', actualStart: '2026-12-07', actualStop: '2026-12-08' },
  ],
  extra: (scheduleData) => {
    const held = (scheduleData['tasks'] as Array<Record<string, unknown>>)[4]!
    held['plannedResume'] = '2026-12-14T08:00:00'
    held['isSuspended'] = true
  },
})

const RUN = 1
const DONE = 2
const WAIT = 3
const LATE = 4
const HELD = 5

async function openedWithDocument(page: Page): Promise<void> {
  await page.setViewportSize(VIEWPORT)
  await opened(page)
  await openByDrop(page, 'marks.json', DOCUMENT)
}

// Why: the opacity a drawn part of the mark is seen with -- its own and every enclosing group's -- for the parts that show.
function inkOpacities(page: Page, figure: string): Promise<number[]> {
  return page.evaluate((figure) => {
    const seen = new Set<number>()
    for (const one of document.querySelectorAll(`[data-figure="${figure}"]`)) {
      if (one.tagName === 'g') continue
      let opacity = 1
      for (let at: Element | null = one; at !== null && at.tagName !== 'svg'; at = at.parentElement) {
        const style = getComputedStyle(at)
        if (style.display === 'none' || style.visibility === 'hidden') opacity = 0
        opacity *= Number(style.opacity)
      }
      if (opacity > 0) seen.add(Math.round(opacity * 100) / 100)
    }
    return [...seen].sort()
  }, figure)
}

const markerOpacities = (page: Page, uid: number): Promise<number[]> => inkOpacities(page, `task-${uid}-marker`)

const markerCenter = async (page: Page, uid: number): Promise<{ x: number; y: number }> => middle((await figureBox(page, `task-${uid}-marker`))!)

test.describe('T-399 -- the progress status mark on the shipped build', () => {
  test.setTimeout(120_000)

  // Spec: IMPS-492
  test('IMPS-492: the pointer on a not-started mark, or on its dummy, draws that one dark; leaving restores S-131', async ({ page }) => {
    await openedWithDocument(page)
    const dummy = `task-${WAIT}-dummies`
    const resting = { mark: await markerOpacities(page, WAIT), dummy: await inkOpacities(page, dummy) }
    expect(resting.mark, 'premise: at rest the not-started mark is S-131 faint').toEqual([0.2])
    await page.mouse.move((await markerCenter(page, WAIT)).x, (await markerCenter(page, WAIT)).y)
    await settle(page)
    expect(await markerOpacities(page, WAIT)).toEqual([1])
    const onDummy = middle((await figureBox(page, dummy))!)
    await page.mouse.move(onDummy.x, onDummy.y)
    await settle(page)
    expect(Math.max(...(await inkOpacities(page, dummy))), `the dummy under the pointer is drawn darker than ${resting.dummy}`).toBeGreaterThan(Math.max(...resting.dummy))
    await page.mouse.move(5, VIEWPORT.height - 5)
    await settle(page)
    expect({ mark: await markerOpacities(page, WAIT), dummy: await inkOpacities(page, dummy) }).toEqual(resting)
  })

  // Spec: IMPS-502
  test('IMPS-502: finished and suspended marks are as opaque as the in-progress mark', async ({ page }) => {
    await openedWithDocument(page)
    const inProgress = await markerOpacities(page, RUN)
    expect(inProgress, 'premise: the in-progress mark is fully inked').toEqual([1])
    expect(await markerOpacities(page, DONE)).toEqual(inProgress)
    expect(await markerOpacities(page, HELD)).toEqual(inProgress)
  })

  // Spec: IMPS-503, IMPS-504
  test('IMPS-503 / IMPS-504: a late not-started task shows (!) unsloped at the very place its not-started mark stands', async ({ page }) => {
    await openedWithDocument(page)
    const late = { opacity: await markerOpacities(page, LATE), center: await markerCenter(page, LATE) }
    await applied(page, [{ type: 'editProject', clear: ['/statusDate'] }], 'the status date is cleared')
    const notStarted = { opacity: await markerOpacities(page, LATE), center: await markerCenter(page, LATE) }
    expect(notStarted.opacity, 'premise: without a status date the task shows the faint not-started mark').toEqual([0.2])
    expect(late.opacity).toEqual([1])
    expect(late.center).toEqual(notStarted.center)
  })

  // Spec: IMPS-509, IMPS-510
  test('IMPS-509 / IMPS-510: the actual set by pressing a not-started mark stays put when the plan is moved and the status date moves', async ({ page }) => {
    await openedWithDocument(page)
    await pressAt(page, await markerCenter(page, WAIT))
    const pressed = (await readDocument(page)).scheduleData.tasks.find((task) => task['uid'] === WAIT)!
    expect(pressed['actualStart'], 'premise: the press set the actual start (PV-1)').toBe('2026-12-14T08:00:00')
    expect(typeof pressed['actualStop'], 'premise: the press set the last day of the actual').toBe('string')
    await applied(page, [{ type: 'editTask', taskUid: WAIT, set: { start: '2026-12-16T08:00:00', finish: '2026-12-22T17:00:00' } }], 'the plan moves two days later')
    await applied(page, [{ type: 'editProject', set: { statusDate: '2026-12-21T17:00:00' } }], 'the status date moves')
    const after = (await readDocument(page)).scheduleData.tasks.find((task) => task['uid'] === WAIT)!
    expect({ actualStart: after['actualStart'], actualStop: after['actualStop'] }).toEqual({ actualStart: pressed['actualStart'], actualStop: pressed['actualStop'] })
  })
})

test.describe('T-420 -- the status date line on the shipped build', () => {
  test.setTimeout(120_000)

  // Spec: IMPS-525, IMPS-526
  test('IMPS-526: the status line is drawn exactly while statusDate holds a value', async ({ page }) => {
    await openedWithDocument(page)
    const line = page.locator('[data-figure="status-line"]')
    await expect(line).toHaveCount(1)
    await applied(page, [{ type: 'editProject', clear: ['/statusDate'] }], 'the status date is cleared')
    expect((await readDocument(page)).scheduleData.project['statusDate']).toBeUndefined()
    await expect(line).toHaveCount(0)
    await applied(page, [{ type: 'editProject', set: { statusDate: '2026-12-11T17:00:00' } }], 'the status date is set again')
    await expect(line).toHaveCount(1)
  })
})
