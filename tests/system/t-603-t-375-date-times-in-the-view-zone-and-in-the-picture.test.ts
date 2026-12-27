// File: t-603-t-375-date-times-in-the-view-zone-and-in-the-picture.test: Spec-only cases of T-603 IMPS-734 and T-375 TX-9 on the shipped build: date-times read in the view base zone, and the picture writes them as the screen does.

import { expect, test, type Page } from '@playwright/test'

import { applied, opened } from './manual-scenarios-stage'
import { figureBox, openByDrop, press, settle, VIEWPORT } from '../use-case/uc-harness'
import { scenarioDocument } from '../use-case/uc-scenario-document'

// Why: the data zone of the template is +00:00, so a start of 08:00 reads 17:00 at +09:00.
// Why: 450 px a day is the width where IMPS-712 prints every hour (18.75 px an hour against the 16.88 px of a two-digit label).
const DOCUMENT = scenarioDocument({
  groups: ['Lane'],
  leftEdgeDay: '2026-12-07',
  dayWidthPx: 450,
  canvas: { isPlanDatesVisible: true },
  tasks: [{ uid: 1, name: 'Basic design', group: 'Lane', start: '2026-12-07', finish: '2026-12-08' }],
})

async function openedWithDocument(page: Page): Promise<void> {
  await page.setViewportSize(VIEWPORT)
  await opened(page)
  await openByDrop(page, 'zones.json', DOCUMENT)
}

// Why: the hour the ruler prints at the left end of the plan bar, read from the hour tick at that x.
async function hourAtPlanStart(page: Page): Promise<string | null> {
  const left = (await figureBox(page, 'task-1-plan'))!.x
  return page.evaluate((left) => {
    for (const tick of document.querySelectorAll('[data-figure^="ruler-hour-tick-"]')) {
      if (Math.abs(tick.getBoundingClientRect().x - left) > 2) continue
      const serial = (tick.getAttribute('data-figure') ?? '').slice('ruler-hour-tick-'.length)
      return document.querySelector(`[data-figure="ruler-hour-label-${serial}"]`)?.textContent ?? null
    }
    return null
  }, left)
}

// Why: the Search Panel lists the task with its start as a date-time (TX-4: yyyy/mm/dd H:MM) while the time of day is shown.
async function searchWindowText(page: Page): Promise<string> {
  if ((await page.locator('[data-icon="IC-117"][data-pressed="true"]').count()) === 0) await press(page, 'IC-117')
  return page.evaluate(() => document.body.innerText)
}

test.describe('T-603 / T-375 -- shown date-times on the shipped build', () => {
  test.setTimeout(120_000)

  // Spec: IMPS-734
  test('IMPS-734: the ticks and the shown start read in the view base zone, and in the data zone while the base is unset', async ({ page }) => {
    await openedWithDocument(page)
    await applied(page, [{ type: 'editDocumentSettings', set: { isTimeOfDayVisible: true, viewTimeZone: { type: 'sameAsScheduleData' } } }], 'time of day in the data zone')
    expect(await hourAtPlanStart(page), 'the tick at the start reads 8 in the data zone').toBe('8')
    expect(await searchWindowText(page)).toContain('2026/12/07 8:00')
    await applied(page, [{ type: 'editDocumentSettings', set: { viewTimeZone: { type: 'fixed', utcOffset: '+09:00' } } }], 'the view base is +09:00')
    await page.evaluate(() => (window as any).grSchedulerAgentApi.focusTask(1))
    await settle(page)
    expect(await hourAtPlanStart(page), 'the tick at the start reads 17 at +09:00').toBe('17')
    const shown = await searchWindowText(page)
    expect(shown).toContain('2026/12/07 17:00')
    expect(shown).not.toContain('2026/12/07 8:00')
  })

  // Spec: TX-9
  test('TX-9: the exported picture writes the plan dates and the ruler labels in the forms the screen shows, with and without time', async ({ page }) => {
    await openedWithDocument(page)
    for (const isTimeOfDayVisible of [false, true]) {
      await applied(page, [{ type: 'editDocumentSettings', set: { isTimeOfDayVisible, dayWidthPx: isTimeOfDayVisible ? 400 : 40 } }], `time of day ${isTimeOfDayVisible}`)
      await settle(page)
      const compared = await page.evaluate(() => {
        const exported = (window as any).grSchedulerAgentApi.exportSvg()
        if (!exported.isAccepted) return { error: JSON.stringify(exported.refusal) }
        const picture = new DOMParser().parseFromString(exported.exportedContent, 'image/svg+xml')
        const shape = (text: string): string => text.replace(/\d+/g, '9')
        const pictureTexts = [...picture.querySelectorAll('text')].map((one) => one.textContent ?? '')
        const screenLabel = document.querySelector('[data-figure="task-1-label"]')?.textContent ?? ''
        const rulerShapes = [...new Set([...document.querySelectorAll('[data-figure^="ruler-"][data-figure*="-label-"]')].map((one) => shape(one.textContent ?? '')))]
        return {
          screenLabel,
          labelInPicture: pictureTexts.includes(screenLabel),
          missingRulerShapes: rulerShapes.filter((one) => !pictureTexts.some((text) => shape(text) === one)),
        }
      })
      expect(compared.error, 'premise: the picture is exported').toBeUndefined()
      expect(compared.screenLabel, 'premise: the name label shows the plan dates').toMatch(/\d+\/\d+/)
      expect(compared.labelInPicture, `the picture writes the label "${compared.screenLabel}" as the screen does`).toBe(true)
      expect(compared.missingRulerShapes, 'every ruler label form of the screen is in the picture').toEqual([])
    }
  })
})
