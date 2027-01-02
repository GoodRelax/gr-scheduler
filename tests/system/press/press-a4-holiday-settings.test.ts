// File: press-a4-holiday-settings.test: Press (prebeta 2026-12): ledger rows at jissoku-machi pressed on the shipped build dist/index.html. Spec-only.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { specTable } from '../../contract/spec-table'
import { taskBodyPoint } from '../live-app'
import { VIEWPORT, answerConfirmation, enableAgentApi, launch, openThroughIc1, press, readDocument, savedFiles, settle } from '../../use-case/uc-harness'

test.describe.configure({ mode: 'serial' })

type Words = { ja: string; en: string }
const DICTIONARY = JSON.parse(readFileSync(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as Record<string, any>
const holidayWord = (name: string): Words => (DICTIONARY['holidaySettings'] as Array<{ part: string; text: Words }>).find((one) => one.part === name)!.text
const settingNumber = (id: string): number => Number(/\d+(\.\d+)?/.exec(specTable('T-206').rows.find((one) => one.id === id)?.by['\u65e2\u5b9a'] ?? '')?.[0] ?? '')
const S_240 = settingNumber('S-240')
const S_241_PX = settingNumber('S-241')

const WINDOW = '[data-role="Holiday Settings"]'
const LIST = WINDOW + ' [data-holiday-list]'
const AREA = '[data-role="Notification Area"]'
const RANGE = WINDOW + ' textarea[data-field-row="WC-8"]'
const SATURDAY = WINDOW + ' [data-icon="IC-133"][data-holiday-target="7"]'

let page: Page

type Api = { readStamp(): unknown }
const stamp = (): Promise<string> => page.evaluate(() => JSON.stringify((window as unknown as { grSchedulerAgentApi: Api }).grSchedulerAgentApi.readStamp()))
const calendars = async (): Promise<string> => JSON.stringify((await readDocument(page)).scheduleData['calendars'] ?? null)
const blur = (): Promise<void> => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())

const saveJson = async (): Promise<{ name: string; text: string }> => {
  const before = (await savedFiles(page)).length
  await page.keyboard.press('Control+s')
  await settle(page)
  if ((await page.locator('[data-role="Save As Dialog"]').count()) > 0) await page.click('[data-role="Save As Dialog"] [data-format="IO-2"]')
  await expect.poll(async () => (await savedFiles(page)).length).toBe(before + 1)
  return (await savedFiles(page))[before]!
}

const openHolidaySettings = async (): Promise<void> => {
  if ((await page.locator(WINDOW).count()) === 0) await press(page, 'IC-132')
  await page.waitForSelector(WINDOW)
}
const closeHolidaySettings = async (): Promise<void> => {
  await page.click(WINDOW + ' [data-icon="IC-52"]')
  await settle(page)
}

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT, locale: 'ja-JP' })
  await launch(page)
  await enableAgentApi(page)
})
test.afterAll(async () => {
  await page.close()
})

// Spec: FR-088, WC-2, WC-7, WC-8, WC-10, IC-138, RS-89, UN-13
test('DFC-1671: the holiday settings hold a draft: Saturday and 7:00 change nothing until Apply, one undo takes Apply back, "8" is refused with Apply dim, and closing drops the draft', async () => {
  await openHolidaySettings()
  const before = await stamp()
  const calendarBefore = await calendars()
  await page.click(SATURDAY)
  await settle(page)
  const saturdayDrafted = await page.getAttribute(SATURDAY, 'aria-pressed')
  await page.locator(RANGE).nth(0).fill('7:00')
  await page.keyboard.press('Enter')
  await settle(page)
  const draftUntouched = (await stamp()) === before
  await page.click(WINDOW + ' [data-icon="IC-138"]')
  await settle(page)
  const calendarApplied = await calendars()
  const told = await page.locator(AREA + ' [data-notification-box~="RS-89"]').count()
  if (told > 0) await page.click(AREA + ' [data-notification-box~="RS-89"] button[data-notification]')
  await blur()
  await page.keyboard.press('Control+z')
  await settle(page)
  const calendarUndone = await calendars()
  // Why: NT-8 lets Enter dismiss a standing notification before anything else, so every notification is put away with its OK first.
  const standingAfterUndo = await page.locator(AREA + ' [data-notification-box]').evaluateAll((all) => all.map((one) => one.getAttribute('data-notification-box') ?? ''))
  while ((await page.locator(AREA + ' button[data-notification]').count()) > 0) {
    await page.locator(AREA + ' button[data-notification]').first().click()
    await settle(page)
  }
  await page.locator(RANGE).nth(0).fill('8')
  await page.keyboard.press('Enter')
  await settle(page)
  const refusal = holidayWord('timeNotReadable').ja.replace('{text}', '8')
  const windowText = await page.locator(WINDOW).innerText()
  const applyEnabled = await page.getAttribute(WINDOW + ' [data-icon="IC-138"]', 'data-enabled')
  const typedShown = await page.locator(RANGE).nth(0).inputValue()
  await closeHolidaySettings()
  await openHolidaySettings()
  const reopenedStart = await page.locator(RANGE).nth(0).inputValue()
  const reopenedSaturday = await page.getAttribute(SATURDAY, 'aria-pressed')
  await closeHolidaySettings()
  test.info().annotations.push({ type: 'measured', description: `Saturday pressed -> aria-pressed ${String(saturdayDrafted)}; draft wrote nothing ${draftUntouched}; Apply: calendar changed ${calendarApplied !== calendarBefore}, RS-89 boxes ${told}; Ctrl+Z: calendar back ${calendarUndone === calendarBefore}, notifications then ${JSON.stringify(standingAfterUndo)}; "8" + Enter: field shows "${typedShown}", refusal line shown ${windowText.includes(refusal)}, IC-138 data-enabled ${String(applyEnabled)}; closed and reopened: first range start "${reopenedStart}", Saturday aria-pressed ${String(reopenedSaturday)}` })
  expect(saturdayDrafted).toBe('true')
  expect(draftUntouched).toBe(true)
  expect(calendarApplied).not.toBe(calendarBefore)
  expect(told).toBe(1)
  expect(calendarUndone).toBe(calendarBefore)
  expect(windowText).toContain(refusal)
  expect(applyEnabled).toBe('false')
  expect(reopenedStart).toBe('8:00')
  expect(reopenedSaturday).not.toBe('true')
})

// Spec: NT-8, RS-89, RS-82
test('DFC-555: with two notifications standing, pressing the OK of the older one removes only that one', async () => {
  await openHolidaySettings()
  await page.click(SATURDAY)
  await page.locator(RANGE).nth(0).fill('7:00')
  await page.keyboard.press('Enter')
  await settle(page)
  await page.click(WINDOW + ' [data-icon="IC-138"]')
  await settle(page)
  await closeHolidaySettings()
  const at = await taskBodyPoint(page)
  expect(at, 'premise: a task body can be pressed').not.toBeNull()
  await page.mouse.click(at!.x, at!.y)
  await settle(page)
  await page.keyboard.press('Control+c')
  await page.keyboard.press('Delete')
  await settle(page)
  if ((await page.locator('[data-role="Confirmation Message"]').count()) > 0) await answerConfirmation(page, 'proceed')
  await page.keyboard.press('Control+v')
  await settle(page)
  const standing = await page.locator(AREA + ' [data-notification-box]').evaluateAll((all) => all.map((one) => one.getAttribute('data-notification-box') ?? ''))
  await page.click(AREA + ' [data-notification-box~="RS-89"] button[data-notification]')
  await settle(page)
  const left = await page.locator(AREA + ' [data-notification-box]').evaluateAll((all) => all.map((one) => one.getAttribute('data-notification-box') ?? ''))
  test.info().annotations.push({ type: 'measured', description: `standing ${JSON.stringify(standing)}; after the RS-89 OK: ${JSON.stringify(left)}` })
  expect(standing.indexOf('RS-89'), 'premise: RS-89 stands, older than RS-82').toBeLessThan(standing.indexOf('RS-82'))
  expect(standing.indexOf('RS-89')).toBeGreaterThanOrEqual(0)
  expect(left).toEqual(standing.filter((one) => one !== 'RS-89'))
})

// Spec: FR-088, T-257, RR-1, RR-2, RR-3, RR-4, RR-5, RR-6, S-240, S-241, MK-5
test('DFC-2318: the holiday list draws at S-240 of the ground size with S-241 rules, scrolls alone (title bar, ranges and Apply stay), slides sideways on Ctrl+Shift+wheel with the name column pinned', async () => {
  test.setTimeout(120_000)
  const saved = await saveJson()
  const opened = JSON.parse(saved.text) as { scheduleData: { project: { calendarUid?: number }; calendars?: Array<{ uid: number; exceptions?: unknown[] }> } }
  const calendar = opened.scheduleData.calendars?.find((one) => one.uid === opened.scheduleData.project.calendarUid) ?? opened.scheduleData.calendars?.[0]
  expect(calendar, 'premise: the document has a calendar').toBeDefined()
  // Why: thirty one-off days apart from each other, so the list overflows without any WC-10 refusal line.
  const added = Array.from({ length: 30 }, (_, i) => {
    const day = new Date(Date.UTC(2031, 0, 5 + 7 * i)).toISOString().slice(0, 10)
    return { name: 'Press exception day number ' + String(i + 1), fromDate: day + 'T00:00:00', toDate: day + 'T23:59:00', dayWorking: false, type: 1 }
  })
  calendar!.exceptions = [...(calendar!.exceptions ?? []), ...added]
  await openThroughIc1(page, 'press-a4-thirty-days.json', JSON.stringify(opened), 'IC-71')
  await openHolidaySettings()
  // Step: shrink the window from its right edge, then from its bottom edge (WB-9), so the list overflows both ways.
  for (const [dx, dy] of [[-240, 0], [0, -200]] as const) {
    const win = (await page.locator(WINDOW).boundingBox())!
    const from = dx !== 0 ? { x: win.x + win.width - 2, y: win.y + win.height / 2 } : { x: win.x + win.width / 2, y: win.y + win.height - 2 }
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    for (let i = 1; i <= 6; i += 1) await page.mouse.move(from.x + (dx * i) / 6, from.y + (dy * i) / 6)
    await page.mouse.up()
    await settle(page)
  }
  const fixedParts = (): Promise<Array<number | null>> =>
    page.evaluate((selectors) => selectors.map((one) => document.querySelector(one)?.getBoundingClientRect().top ?? null), [WINDOW + ' [data-icon="IC-52"]', WINDOW + ' textarea[data-field-row="WC-8"]', WINDOW + ' [data-icon="IC-138"]'])
  const read = (): Promise<{ font: number; ground: number; sh: number; ch: number; sw: number; cw: number; top: number; left: number; nameLeft: number; listLeft: number; rules: string[] }> =>
    page.evaluate((list) => {
      const one = document.querySelector(list) as HTMLElement
      const name = one.querySelector('textarea[data-field-row="WC-4"]')!.parentElement as HTMLElement
      const cells = Array.from(one.querySelectorAll('textarea[data-field-row="WC-4"], input[data-field-row="WC-4"]')).slice(0, 6).map((cell) => {
        const s = getComputedStyle(cell.parentElement as HTMLElement)
        return s.borderRightWidth + '/' + s.borderBottomWidth
      })
      return {
        font: Number.parseFloat(getComputedStyle(one.querySelector('textarea')!).fontSize),
        ground: Number.parseFloat(getComputedStyle(document.documentElement).fontSize),
        sh: one.scrollHeight,
        ch: one.clientHeight,
        sw: one.scrollWidth,
        cw: one.clientWidth,
        top: one.scrollTop,
        left: one.scrollLeft,
        nameLeft: name.getBoundingClientRect().left,
        listLeft: one.getBoundingClientRect().left,
        rules: cells,
      }
    }, LIST)
  const first = await read()
  const partsBefore = await fixedParts()
  const list = (await page.locator(LIST).boundingBox())!
  await page.mouse.move(list.x + list.width / 2, list.y + list.height / 2)
  await page.mouse.wheel(0, 400)
  await settle(page)
  const scrolled = await read()
  const partsAfter = await fixedParts()
  const canvasTick = (): Promise<string> => page.evaluate(() => JSON.stringify([...document.querySelectorAll('[data-figure*="-tick-"]')].slice(0, 3).map((one) => Math.round(one.getBoundingClientRect().x))))
  const viewBefore = JSON.stringify((await readDocument(page)).documentSettings['scrollPosition'] ?? null) + (await canvasTick())
  await page.keyboard.down('Control')
  await page.keyboard.down('Shift')
  await page.mouse.wheel(0, 300)
  await page.keyboard.up('Shift')
  await page.keyboard.up('Control')
  await settle(page)
  const slid = await read()
  const viewAfter = JSON.stringify((await readDocument(page)).documentSettings['scrollPosition'] ?? null) + (await canvasTick())
  const icons = await page.locator(WINDOW + ' [data-window-grab] [data-icon]').evaluateAll((all) => all.map((one) => one.getAttribute('data-icon')))
  test.info().annotations.push({ type: 'measured', description: `font ${first.font} px vs ground ${first.ground} x S-240 ${S_240}; rules ${JSON.stringify(first.rules)}; list ${first.sh}/${first.ch} tall, ${first.sw}/${first.cw} wide; wheel: scrollTop ${first.top} -> ${scrolled.top}, IC-52/WC-8/IC-138 tops ${JSON.stringify(partsBefore)} -> ${JSON.stringify(partsAfter)}; Ctrl+Shift+wheel: scrollLeft ${scrolled.left} -> ${slid.left}, name cell left ${slid.nameLeft.toFixed(1)} vs list left ${slid.listLeft.toFixed(1)}, canvas place unchanged ${viewAfter === viewBefore}; title bar icons ${JSON.stringify(icons)}` })
  expect(Math.abs(first.font - first.ground * S_240)).toBeLessThanOrEqual(0.5)
  for (const one of first.rules) expect(one).toBe(`${S_241_PX}px/${S_241_PX}px`)
  expect(first.sh, 'premise: 30 more rows overflow the list').toBeGreaterThan(first.ch)
  expect(scrolled.top).toBeGreaterThan(0)
  expect(partsAfter).toEqual(partsBefore)
  expect(slid.sw, 'premise: the narrowed window makes the list wider than its box').toBeGreaterThan(slid.cw)
  expect(slid.left).toBeGreaterThan(scrolled.left)
  expect(Math.abs(slid.nameLeft - slid.listLeft)).toBeLessThanOrEqual(1.5)
  expect(viewAfter).toBe(viewBefore)
  expect(icons[icons.length - 1]).toBe('IC-52')
})
