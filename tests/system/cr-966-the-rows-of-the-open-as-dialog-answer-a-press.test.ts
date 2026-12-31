// File: cr-966-the-rows-of-the-open-as-dialog-answer-a-press.test: CR-966 on the shipped build: a press on the words or on the blank of a row of the Open As Dialog answers as its entrance does (OP-16), the words raise no EZ-2 hint, and a merge tells the kept tasks in one sentence (RS-72, MG-14).

import { expect, test, type Page } from '@playwright/test'
import { bare, specTable } from '../contract/spec-table'
import { VIEWPORT, enableAgentApi, icon, launch, openByDrop, openThroughIc1, proceedThroughQuestions, readDocument, settle } from '../use-case/uc-harness'
import { taskGroupsDocument } from './w3-t1-stage'

const OPEN_AS = '[data-role="Open As Dialog"]'
const IMPORT_REPORT = '[data-role="Import Report Dialog"]'
const REVIEW = '[data-role="Difference Review Dialog"]'
const TOOLTIP = '[data-role="Tooltip"] > *'

// Spec: S-124
const S_124_MS = Number(/\d+/.exec(bare(specTable('T-212').rows.find((row) => row.id === 'S-124')?.by['値'] ?? ''))?.[0] ?? NaN)
const SHOW_ALLOWANCE_MS = 1_500

const CHOICES = ['IC-71', 'IC-72', 'IC-73'] as const
type Row = (typeof CHOICES)[number] | 'cancel'
type Spot = 'figure' | 'words' | 'blank'

const CURRENT = taskGroupsDocument({ rows: 3 })
// Why: other names under the same UIDs, so each of the three ways of taking the file in leaves its own document.
const INCOMING = taskGroupsDocument({ rows: 2 }).replaceAll('Task 0', 'Other 0')

// Why: the rows stand in one column below the title band (OP-16); the last holds the cancel entrance.
/** @purity semi-pure-mutable */
async function pointOf(page: Page, row: Row, spot: Spot): Promise<{ x: number; y: number }> {
  return page.evaluate(({ surface, row, spot }) => {
    const band = document.querySelector(`${surface} [data-window-grab]`)
    const line = Array.from(band?.nextElementSibling?.children ?? []).filter((one) => one.querySelector('button') !== null)
      .find((one) => one.querySelector('button')?.getAttribute('data-icon') === (row === 'cancel' ? 'IC-52' : row))
    if (line === undefined) throw new Error(`the Open As Dialog holds no row for ${row}`)
    const words = line.querySelector('span')!.getBoundingClientRect()
    const box = line.getBoundingClientRect()
    const target = spot === 'figure' ? line.querySelector('button')!.getBoundingClientRect() : words
    if (spot === 'blank') return { x: box.right - 3, y: box.top + box.height / 2 }
    return { x: target.left + target.width / 2, y: target.top + target.height / 2 }
  }, { surface: OPEN_AS, row, spot })
}

/** @purity non-pure */
async function raiseOpenAs(page: Page): Promise<void> {
  await launch(page)
  // Why: the browser keeps the switch of the Agent API, so a second launch in one case finds the API on.
  if (await page.evaluate(() => typeof (window as unknown as { grSchedulerAgentApi?: unknown }).grSchedulerAgentApi === 'undefined')) await enableAgentApi(page)
  await openByDrop(page, 'current.json', CURRENT)
  await openThroughIc1(page, 'incoming.json', INCOMING, null)
  await expect(page.locator(OPEN_AS), 'premise: the Open As Dialog stands').toHaveCount(1)
}

/** @purity non-pure */
async function outcomeOf(page: Page, row: Row, spot: Spot): Promise<string> {
  await raiseOpenAs(page)
  const at = await pointOf(page, row, spot)
  await page.mouse.click(at.x, at.y)
  await settle(page)
  await expect(page.locator(OPEN_AS), `${row} by its ${spot} closes the dialog`).toHaveCount(0)
  await proceedThroughQuestions(page)
  await settle(page)
  const surfaces = await page.evaluate(() => Array.from(document.querySelectorAll('[data-role$="Dialog"]')).map((one) => (one as HTMLElement).innerText))
  return JSON.stringify([(await readDocument(page)).scheduleData['tasks'], surfaces])
}

test.use({ viewport: VIEWPORT, locale: 'ja-JP' })

test.describe('OP-16 (MUST): a press anywhere on a row of the Open As Dialog answers as the figure of the row does', () => {
  test.setTimeout(120_000)

  for (const row of [...CHOICES, 'cancel'] as const) {
    // Spec: OP-16, OP-3, IC-52
    test(`SCN-720 ${row}: the words and the blank after the words end as the figure ends @UC-018.OK`, async ({ page }) => {
      const byFigure = await outcomeOf(page, row, 'figure')
      expect(await outcomeOf(page, row, 'words'), 'the words').toBe(byFigure)
      expect(await outcomeOf(page, row, 'blank'), 'the blank').toBe(byFigure)
    })
  }

  // Spec: OP-16, EZ-2, S-124
  test('SCN-721 the words raise no hint, and the figure still does @UC-018.OK', async ({ page }) => {
    await raiseOpenAs(page)
    const words = await pointOf(page, 'IC-72', 'words')
    await page.mouse.move(words.x, words.y)
    await page.waitForTimeout(S_124_MS + SHOW_ALLOWANCE_MS)
    await expect(page.locator(TOOLTIP), 'the words are the EZ-2 words already').toHaveCount(0)
    const figure = await pointOf(page, 'IC-72', 'figure')
    await page.mouse.move(figure.x, figure.y)
    await expect(page.locator(TOOLTIP), 'EZ-2 over the figure').toHaveCount(1)
  })

  // Spec: OP-16, FR-029
  test('SCN-722 the keyboard and a screen reader still meet one button a row, named as before @UC-018.OK', async ({ page }) => {
    await raiseOpenAs(page)
    const names = await page.locator(OPEN_AS).getByRole('button').evaluateAll((all) => all.map((one) => `${one.getAttribute('data-icon') ?? ''} ${one.getAttribute('aria-label') ?? ''}`))
    expect(names.map((one) => one.split(' ')[0])).toEqual(['IC-52', ...CHOICES, 'IC-52'])
    for (const name of names) expect(name.split(' ')[1], name).not.toBe('')
    await page.locator(icon('IC-52', OPEN_AS)).first().focus()
    const met: string[] = []
    for (let step = 0; step < 4; step += 1) {
      await page.keyboard.press('Tab')
      met.push(await page.evaluate(() => `${document.activeElement?.tagName ?? ''} ${document.activeElement?.getAttribute('data-icon') ?? ''}`))
    }
    expect(met).toEqual([...CHOICES, 'IC-52'].map((id) => `BUTTON ${id}`))
  })
})

test.describe('MG-14 (MUST): a merge tells the kept tasks in one sentence with their count', () => {
  for (const { locale, said } of [
    { locale: 'ja-JP', said: '開いている文書だけにあるタスクは、変えずに残しました' },
    { locale: 'en-US', said: 'GRS kept the tasks found only in the open document unchanged.' },
  ]) {
    test.describe(locale, () => {
      test.use({ locale })

      // Spec: MG-14, RS-72, U-62
      test('SCN-723 the kept tasks are told with their count and with no next step @UC-014.OK', async ({ page }) => {
        await launch(page)
        await enableAgentApi(page)
        await openByDrop(page, 'current.json', CURRENT)
        await openThroughIc1(page, 'other.json', taskGroupsDocument({ rows: 1 }), 'IC-72')
        if (await page.locator(REVIEW).count()) {
          await page.click(icon('IC-95', REVIEW))
          await settle(page)
        }
        const line = page.locator(IMPORT_REPORT).getByText(said).locator('xpath=ancestor-or-self::*[@data-report-reason]')
        await expect(line).toHaveCount(1)
        expect((await line.innerText()).replace(/\s+/g, ' ')).toMatch(/ 2$/)
      })
    })
  }
})
