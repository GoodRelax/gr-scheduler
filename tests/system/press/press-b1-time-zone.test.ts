// File: press-b1-time-zone.test: Press batch B1 on the shipped dist/index.html: where the PC region becomes the schedule data time zone (FR-156), spec-only.
import { expect, test, type Page } from '@playwright/test'
import { resolve } from 'node:path'
import { readRepoFile } from '../../spec-files'
import { APP_URL, HOST_STUB, VIEWPORT, answerConfirmation, enableAgentApi, icon, passImportLimitations, press, proceedThroughQuestions, readDocument, savedFiles, settle, type GrsDocument } from '../../use-case/uc-harness'

const REQUIREMENTS = readRepoFile(resolve('docs/spec/spec-ch4-11.md'), 'utf8').replace(/\r\n/g, '\n')
// Why: the constant ends exactly where the clause this file presses ends.
const IMPS_745_NEAREST = '表 T-376 の標準時の行に同じ差が無いときは、差が最も近い標準時の行（同じ近さなら 表 T-376 の上の行）へ寄せる（例 UTC+05:45 は `ZN-57` の `UTC+05:30`）。'
const IMPS_745_SILENT = '`GRS` は、スケジュールデータのタイムゾーンを寄せたことも決めたことも告げないこと'
const IMPS_745_KEPT = 'MSPDI を合流・重ねで読むとき、`GRS` は、今の文書のスケジュールデータのタイムゾーンを変えないこと。'

// Why: Kathmandu stays at UTC+05:45 all year, an offset no standard row of table T-376 has.
const PC_REGION = 'Asia/Kathmandu'
const NEAREST = '+05:30'
const OTHER = '+09:00'

const NOTIFICATIONS = '[data-role="Notification Area"]'
const OPEN_AS = '[data-role="Open As Dialog"]'
const CONFIRM = '[data-role="Confirmation Message"] [data-confirmation-answer="proceed"]'
const REVIEW = '[data-role="Difference Review Dialog"]'

let page: Page

const zoneNow = async (): Promise<unknown> => ((await readDocument(page)).scheduleData['scheduleDataTimeZone'] as { utcOffset?: unknown } | undefined)?.utcOffset

const notificationText = async (): Promise<string> => (await page.locator(NOTIFICATIONS).textContent()) ?? ''

// Spec: IC-1, OP-3, OP-4
const openFile = async (name: string, text: string, choice: 'IC-71' | 'IC-72' | 'IC-73'): Promise<void> => {
  await page.evaluate((given) => void ((window as any).__grsNextOpen = given), { name, text })
  await press(page, 'IC-1')
  // Why: an MSPDI open shows U-72 before U-56 (OP-24), and QN-22 may come before QN-5 (OP-4).
  await passImportLimitations(page)
  await page.waitForSelector(OPEN_AS, { timeout: 1_500 }).catch(() => undefined)
  if (await page.locator(OPEN_AS).count()) {
    await page.click(icon(choice, OPEN_AS))
    await page.waitForFunction((s) => document.querySelector(s.open) === null || document.querySelector(s.confirm) !== null, { open: OPEN_AS, confirm: CONFIRM })
  }
  await proceedThroughQuestions(page)
  await settle(page)
  if (await page.locator(REVIEW).count()) {
    await page.click(icon('IC-96', REVIEW))
    await settle(page)
  }
}

const MSPDI = [
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
  '<Project xmlns="http://schemas.microsoft.com/project">',
  '<SaveVersion>12</SaveVersion><Name>Zone plan</Name><StartDate>2026-04-06T08:00:00</StartDate><MinutesPerDay>480</MinutesPerDay><CalendarUID>1</CalendarUID>',
  '<Calendars><Calendar><UID>1</UID><Name>Standard</Name><IsBaseCalendar>1</IsBaseCalendar><WeekDays>' +
    [1, 2, 3, 4, 5, 6, 7].map((day) => `<WeekDay><DayType>${day}</DayType><DayWorking>${day === 1 || day === 7 ? 0 : 1}</DayWorking></WeekDay>`).join('') +
    '</WeekDays></Calendar></Calendars>',
  '<Tasks><Task><UID>1</UID><ID>1</ID><Name>Zone task</Name><OutlineNumber>1</OutlineNumber><OutlineLevel>1</OutlineLevel>' +
    '<Start>2026-04-06T08:00:00</Start><Finish>2026-04-10T17:00:00</Finish><Duration>PT40H0M0S</Duration><DurationFormat>7</DurationFormat><Milestone>0</Milestone><Summary>0</Summary></Task></Tasks>',
  '</Project>',
].join('\n')

test.describe.configure({ mode: 'default' })

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000)
  page = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US', timezoneId: PC_REGION })
  await page.addInitScript(HOST_STUB)
  await page.goto(APP_URL)
  await page.waitForSelector('[data-role="Schedule Canvas"]')
  await settle(page)
  await enableAgentApi(page)
})

test.afterAll(async () => {
  await page?.close()
})

test('the clauses this file presses still stand', () => {
  expect(REQUIREMENTS).toContain(IMPS_745_NEAREST)
  expect(REQUIREMENTS).toContain(IMPS_745_SILENT)
  expect(REQUIREMENTS).toContain(IMPS_745_KEPT)
})

// Spec: FR-156, IMPS-745, AT-157, IC-98
test('DFC-2463: on a UTC+05:45 PC a new document and a replacing MSPDI take UTC+05:30 silently, and a merge or an overlay keeps the zone of the document', async () => {
  test.setTimeout(90_000)
  await press(page, 'IC-98')
  if (await page.locator(CONFIRM).count()) await answerConfirmation(page, 'proceed')
  expect(await zoneNow(), 'IMPS-745: a new document (IC-98) did not take the nearest standard row').toBe(NEAREST)
  expect(await notificationText(), 'IMPS-745: the zone of a new document was told').toBe('')

  // Why: a GRS JSON written by this page, carrying another zone, is the document the merge and the overlay read into.
  const before = (await savedFiles(page)).length
  await press(page, 'IC-2')
  await page.click('[data-role="Save As Dialog"] [data-format="IO-2"]')
  await expect.poll(async () => (await savedFiles(page)).length).toBe(before + 1)
  const written = JSON.parse((await savedFiles(page))[before]!.text) as GrsDocument
  ;(written.scheduleData as Record<string, unknown>)['scheduleDataTimeZone'] = { utcOffset: OTHER }
  await openFile('zone-other.json', JSON.stringify(written), 'IC-71')
  expect(await zoneNow(), 'premise: the GRS JSON did not keep its own zone').toBe(OTHER)
  await openFile('zone-merge.xml', MSPDI, 'IC-72')
  expect((await readDocument(page)).scheduleData.tasks.map((one) => one['name']), 'premise: the merge did not land').toContain('Zone task')
  expect(await zoneNow(), 'IMPS-745: a merged MSPDI changed the zone of the document').toBe(OTHER)
  await openFile('zone-overlay.xml', MSPDI, 'IC-73')
  expect(await zoneNow(), 'IMPS-745: an overlaid MSPDI changed the zone of the document').toBe(OTHER)

  for (const button of await page.locator(`${NOTIFICATIONS} button[data-notification]`).all()) await button.click()
  await settle(page)
  await openFile('zone-replace.xml', MSPDI, 'IC-71')
  expect((await readDocument(page)).scheduleData.tasks.map((one) => one['name']), 'premise: the replacing MSPDI did not open').toEqual(['Zone task'])
  expect(await zoneNow(), 'IMPS-745: a replacing MSPDI did not take the nearest standard row').toBe(NEAREST)
  expect(await notificationText(), 'IMPS-745: the zone of a replacing MSPDI was told').toBe('')
})
