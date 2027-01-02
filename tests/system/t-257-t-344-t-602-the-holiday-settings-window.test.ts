// File: t-257-t-344-t-602-the-holiday-settings-window.test: Spec-only cases of T-257, T-344 and T-602 on the shipped build: the Holiday Settings list scrolls alone, shows a repeating day as such, and tells RS-89 once.

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { expect, test, type Page } from '@playwright/test'

import { opened } from './manual-scenarios-stage'
import { drag, figureBox, openByDrop, press, readDocument, settle, VIEWPORT } from '../use-case/uc-harness'
import { scenarioDocument } from '../use-case/uc-scenario-document'

const WINDOW = '[data-role="Holiday Settings"]'
const LIST = `${WINDOW} [data-holiday-list]`
const REPEATING_NAME = 'Monthly stock-take'

// Why: forty one-off days off make the list longer than the window can show; one repeating day follows them.
const DOCUMENT = scenarioDocument({
  groups: ['Lane'],
  leftEdgeDay: '2026-11-30',
  dayWidthPx: 40,
  tasks: [{ uid: 1, name: 'Basic design', group: 'Lane', start: '2026-12-07', finish: '2026-12-11' }],
  extra: (scheduleData) => {
    const days = Array.from({ length: 40 }, (_, index) => {
      const day = new Date(Date.UTC(2027, 0, 4 + index * 7)).toISOString().slice(0, 10)
      return { name: `Day off ${String(index + 1).padStart(2, '0')} with a long name`, fromDate: `${day}T00:00:00`, toDate: `${day}T23:59:00`, dayWorking: false, type: 1 }
    })
    const repeating = { name: REPEATING_NAME, fromDate: '2027-01-05T00:00:00', toDate: '2027-01-05T23:59:00', dayWorking: false, type: 1, period: 2 }
    ;(scheduleData['calendars'] as Array<Record<string, unknown>>)[0]!['exceptions'] = [...days, repeating]
  },
})

const WORDS = JSON.parse(readFileSync(resolve('docs/spec/_source/display-words.json'), 'utf8')) as unknown

// Why: the dictionary word of a part; the shipped build shows English here.
function englishWord(part: string): string {
  const found: string[] = []
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) node.forEach(walk)
    else if (node !== null && typeof node === 'object') {
      const entry = node as Record<string, any>
      if (entry['part'] === part && typeof entry['text']?.en === 'string') found.push(entry['text'].en)
      Object.values(entry).forEach(walk)
    }
  }
  walk(WORDS)
  if (found.length !== 1) throw new Error(`the dictionary holds ${found.length} words of part ${part}`)
  return found[0]!
}

async function openedWindow(page: Page): Promise<void> {
  await page.setViewportSize(VIEWPORT)
  await opened(page)
  await openByDrop(page, 'holidays.json', DOCUMENT)
  await press(page, 'IC-132')
  await expect(page.locator(WINDOW)).toHaveCount(1)
}

const topOf = (page: Page, selector: string): Promise<number | null> =>
  page.evaluate((selector) => document.querySelector(selector)?.getBoundingClientRect().top ?? null, selector)

// Why: the element of the window that scrolls up and down, marked so the cases can scroll it.
async function markScroller(page: Page, axis: 'y' | 'x'): Promise<boolean> {
  return page.evaluate(({ selector, axis }) => {
    const all = [...(document.querySelector(selector)?.querySelectorAll('*') ?? [])]
    const one = all.find((element) => {
      const style = getComputedStyle(element)
      return axis === 'y'
        ? element.scrollHeight > element.clientHeight + 1 && /auto|scroll/.test(style.overflowY)
        : element.scrollWidth > element.clientWidth + 1 && /auto|scroll/.test(style.overflowX)
    })
    one?.setAttribute(`data-p8-scroll-${axis}`, '')
    return one !== undefined
  }, { selector: WINDOW, axis })
}

test.describe('T-257 / T-344 / T-602 -- the Holiday Settings window on the shipped build', () => {
  test.setTimeout(120_000)

  // Spec: RR-2
  test('RR-2: scrolling the list moves its rows only; the title bar, the weekday and hour rows, the headings and Apply stay', async ({ page }) => {
    await openedWindow(page)
    // Why: the heading cells are the first cells of the list's grid; the grid itself is what scrolls (DFC-3848).
    expect(await page.locator(`${LIST} > div > div:first-child`).innerText(), 'premise: the first cell of the list is a column heading').toContain('Name')
    expect(await markScroller(page, 'y'), 'premise: the list is longer than the window shows').toBe(true)
    const kept = [`${WINDOW} [data-window-grab]`, `${WINDOW} [data-icon="IC-52"]`, `${WINDOW} [data-icon="IC-133"]`, `${WINDOW} [data-field-row="WC-8"]`, `${LIST} > div > div:first-child`, `${WINDOW} [data-icon="IC-138"]`]
    const tops = async (): Promise<Record<string, number | null>> => Object.fromEntries(await Promise.all(kept.map(async (selector) => [selector, await topOf(page, selector)] as const)))
    const before = await tops()
    expect(Object.values(before).every((top) => top !== null), `premise: every kept part is drawn ${JSON.stringify(before)}`).toBe(true)
    const firstRow = `${LIST} [data-icon="IC-136"]`
    const rowBefore = (await topOf(page, firstRow))!
    await page.evaluate(() => { document.querySelector('[data-p8-scroll-y]')!.scrollTop += 300 })
    await settle(page)
    expect((await topOf(page, firstRow))!, 'premise: the rows moved').toBeLessThan(rowBefore - 100)
    expect(await tops()).toEqual(before)
  })

  // Spec: RR-3
  test('RR-3: Ctrl + Shift + wheel over the list sends the list sideways, stops the browser default and leaves the schedule', async ({ page }) => {
    await openedWindow(page)
    // Why: the window opens as wide as its content; pulling its right edge in (WB-9) makes the list wider than the window.
    const frame = (await page.locator(WINDOW).boundingBox())!
    await drag(page, { x: frame.x + frame.width - 2, y: frame.y + frame.height / 2 }, { x: frame.x + frame.width - 352, y: frame.y + frame.height / 2 })
    const narrowed = (await page.locator(WINDOW).boundingBox())!
    expect(narrowed.width, 'premise: the window was narrowed by its edge').toBeLessThan(frame.width - 100)
    expect(await markScroller(page, 'x'), `premise: the list is wider than the window shows (${frame.width} -> ${narrowed.width} px)`).toBe(true)
    const plan = (await figureBox(page, 'task-1-plan'))!
    const list = (await page.locator('[data-p8-scroll-x]').boundingBox())!
    const at = { x: list.x + list.width / 2, y: list.y + list.height / 2 }
    await page.mouse.move(at.x, at.y)
    const prevented = await page.evaluate((at) => {
      const target = document.elementFromPoint(at.x, at.y) ?? document.body
      const wheel = new WheelEvent('wheel', { deltaY: 120, deltaMode: 0, ctrlKey: true, shiftKey: true, clientX: at.x, clientY: at.y, bubbles: true, cancelable: true })
      target.dispatchEvent(wheel)
      return wheel.defaultPrevented
    }, at)
    await settle(page)
    expect(prevented).toBe(true)
    expect(await page.evaluate(() => document.querySelector('[data-p8-scroll-x]')!.scrollLeft)).toBeGreaterThan(0)
    expect((await figureBox(page, 'task-1-plan'))!.x).toBe(plan.x)
  })

  // Spec: WC-4, WC-6
  for (const locale of ['ja-JP', 'en-US']) {
    test(`WC-4: the start and end days of an opened exception day and of an added one stand in their fields (${locale})`, async ({ browser }) => {
      const page = await browser.newPage({ locale })
      await openedWindow(page)
      const dates = page.locator(`${LIST} input[type="date"]`)
      const shown = (): Promise<string[]> => dates.evaluateAll((all) => all.map((one) => (one as HTMLInputElement).value))
      const openedDays = await shown()
      expect(openedDays, 'forty one-off days with two fields each; the repeating day has none').toHaveLength(80)
      expect(openedDays.slice(0, 4)).toEqual(['2027-01-04', '2027-01-04', '2027-01-11', '2027-01-11'])
      expect(openedDays.filter((one) => one === '')).toEqual([])
      await page.locator(`${WINDOW} [data-icon="IC-135"]`).click()
      await settle(page)
      expect((await shown()).slice(0, 2), 'the added row stands first: today, the pinned clock').toEqual(['2026-12-03', '2026-12-03'])
      await page.close()
    })
  }

  // Spec: WC-5
  test('WC-5: a repeating day shows its name and the repeating word, and offers only the delete entry', async ({ page }) => {
    await openedWindow(page)
    // Why: the list lays its cells out on lines, so a row is every cell whose middle lies on the line of the repeating name.
    const row = await page.evaluate(({ list, name }) => {
      const cells = [...(document.querySelector(list)?.querySelectorAll('*') ?? [])]
      const named = cells.find((element) => element.children.length === 0 && ((element.textContent ?? '').includes(name) || (element as HTMLInputElement).value === name))
      if (named === undefined) return null
      const line = named.getBoundingClientRect()
      const onLine = (element: Element): boolean => {
        const box = element.getBoundingClientRect()
        const middle = box.top + box.height / 2
        return box.height > 0 && middle >= line.top - 2 && middle <= line.bottom + 2
      }
      const fields = cells.filter((element) => element.matches('input, textarea, select, button') && onLine(element))
      const live = fields.filter((field) => !(field as HTMLInputElement).disabled && field.getAttribute('data-enabled') !== 'false')
      const text = cells.filter((element) => element.children.length === 0 && onLine(element)).map((element) => element.textContent ?? '').join(' ')
      return { text, deletes: fields.filter((field) => field.getAttribute('data-icon') === 'IC-136').length, live: live.map((field) => field.getAttribute('data-icon') ?? field.tagName.toLowerCase()) }
    }, { list: LIST, name: REPEATING_NAME })
    expect(row, 'premise: the repeating day is listed').not.toBeNull()
    expect(row!.deletes, 'premise: the row found is one row').toBe(1)
    expect(row!.text).toContain(englishWord('repeating'))
    expect(row!.live).toEqual(['IC-136'])
  })

  // Spec: IMPS-732
  test('IMPS-732: applying hours whose sum differs from the minutes per day tells RS-89 once and asks nothing', async ({ page }) => {
    await openedWindow(page)
    const from = page.locator(`${WINDOW} [data-field-row="WC-8"]`).first()
    await from.click()
    await page.keyboard.press('Control+a')
    await page.keyboard.type('9:00')
    await page.keyboard.press('Enter')
    await settle(page)
    await expect(page.locator('[data-notification-box~="RS-89"]'), 'premise: nothing is told before Apply').toHaveCount(0)
    await page.locator(`${WINDOW} [data-icon="IC-138"]`).click()
    await settle(page)
    const spans = ((await readDocument(page)).scheduleData['calendars'] as Array<Record<string, any>>)[0]!['weekDays']
    expect(JSON.stringify(spans), 'premise: the 9:00 start was applied').toContain('09:00')
    await expect(page.locator('[data-notification-box~="RS-89"]')).toHaveCount(1)
    await expect(page.locator('[data-role="Confirmation Message"]')).toHaveCount(0)
    expect((await readDocument(page)).scheduleData.project['minutesPerDay']).toBeUndefined()
  })
})
