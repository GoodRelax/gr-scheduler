// File: cr-931-a-refused-holiday-day-goes-back-to-the-held-day.test: Spec-only case of WC-4 on the shipped build: a day the Holiday Settings list refuses goes back to the day the field held, and RS-87 is told.

import { expect, test, type Page } from '@playwright/test'

import { opened } from './manual-scenarios-stage'
import { openByDrop, press, readDocument, settle, VIEWPORT } from '../use-case/uc-harness'

const WINDOW = '[data-role="Holiday Settings"]'
const DAY_FIELDS = `${WINDOW} [data-holiday-list] input[type="date"]`
const NAME_FIELDS = `${WINDOW} [data-holiday-list] [data-field-row]:not([type="date"])`

const WEEK_DAYS = [1, 2, 3, 4, 5, 6, 7].map((day) => `<WeekDay><DayType>${day}</DayType><DayWorking>${day > 1 && day < 7 ? 1 : 0}</DayWorking></WeekDay>`).join('')
const EXCEPTION = '<Exception><EnteredByOccurrences>0</EnteredByOccurrences><TimePeriod><FromDate>2027-02-11T08:00:00</FromDate><ToDate>2027-02-11T17:00:00</ToDate></TimePeriod>'
  + '<Occurrences>1</Occurrences><Name>Found</Name><Type>1</Type><DayWorking>0</DayWorking></Exception>'
const FILE = '<?xml version="1.0" encoding="UTF-8"?><Project xmlns="http://schemas.microsoft.com/project"><SaveVersion>12</SaveVersion><Name>p</Name>'
  + '<StartDate>2026-12-07T08:00:00</StartDate><CalendarUID>1</CalendarUID><Calendars><Calendar><UID>1</UID><Name>Std</Name><IsBaseCalendar>1</IsBaseCalendar>'
  + `<BaseCalendarUID>-1</BaseCalendarUID><WeekDays>${WEEK_DAYS}</WeekDays><Exceptions>${EXCEPTION}</Exceptions></Calendar></Calendars>`
  + '<Tasks><Task><UID>1</UID><ID>1</ID><Name>t</Name><OutlineNumber>1</OutlineNumber><OutlineLevel>1</OutlineLevel><Start>2026-12-07T08:00:00</Start>'
  + '<Finish>2026-12-11T17:00:00</Finish><Milestone>0</Milestone></Task></Tasks></Project>'

/** @purity non-pure */
async function shownDays(page: Page): Promise<readonly string[]> {
  return page.locator(DAY_FIELDS).evaluateAll((fields) => fields.map((one) => (one as HTMLInputElement).value))
}

/** @purity non-pure */
async function heldDates(page: Page): Promise<readonly string[]> {
  const document = (await readDocument(page)) as unknown as { scheduleData: { calendars: { exceptions?: { fromDate: string; toDate: string }[] }[] } }
  return (document.scheduleData.calendars[0]?.exceptions ?? []).flatMap((one) => [one.fromDate, one.toDate])
}

// Spec: WC-4, RS-87, IV-14, T-214, CE-22
test.describe('WC-4 -- a refused day goes back to the held day', () => {
  // Why: keys, not fill, as the date field settles what was keyed (Delete empties it); en-US keys month, day, year.
  for (const [typed, keys] of [['', ['Delete']], ['1900-01-01', ['0', '1', '0', '1', '1', '9', '0', '0']]] as const) {
    test(`WC-4: typing "${typed}" in the start day tells RS-87 and shows the held day again, also after applying`, async ({ browser }) => {
      const page = await browser.newPage({ locale: 'en-US' })
      await page.setViewportSize(VIEWPORT)
      await opened(page)
      await openByDrop(page, 'holiday.xml', FILE)
      await press(page, 'IC-132')
      expect(await shownDays(page)).toEqual(['2027-02-11', '2027-02-11'])
      const field = page.locator(DAY_FIELDS).first()
      await field.focus()
      await settle(page)
      for (const key of keys) await page.keyboard.press(key)
      await settle(page)
      await page.keyboard.press('Enter')
      await settle(page)
      // STEP: an emptied date is no day yet, so Enter keeps the field; the person leaves the field for the name beside it.
      if (typed === '') await page.locator(NAME_FIELDS).first().click()
      await settle(page)
      await expect(page.locator('[data-notification-box~="RS-87"]')).toHaveCount(1)
      expect(await shownDays(page)).toEqual(['2027-02-11', '2027-02-11'])
      await press(page, 'IC-138', WINDOW)
      expect(await shownDays(page)).toEqual(['2027-02-11', '2027-02-11'])
      expect(await heldDates(page)).toEqual(['2027-02-11T08:00:00', '2027-02-11T17:00:00'])
      await page.close()
    })
  }
})
