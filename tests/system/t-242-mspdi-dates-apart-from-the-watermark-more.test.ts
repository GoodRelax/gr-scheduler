// File: t-242-mspdi-dates-apart-from-the-watermark-more.test: FR-020 table T-242 on the shipped build: the MSPDI dates stay zone-less local times while the watermark stamps UTC.

import { expect, test, type Browser } from '@playwright/test'

import { VIEWPORT, enableAgentApi, launch, readDocument, settle } from '../use-case/uc-harness'
import { applied, newDocument, topGroupId } from './manual-scenarios-stage'

const INSTANT = new Date('2026-12-03T00:30:00Z')
const UTC_STAMP = '2026-12-03T00:30:00Z'
const START = '2026-12-07T08:00:00'
const FINISH = '2026-12-18T17:00:00'

type Reading = { readonly stamps: readonly string[]; readonly start: string | null; readonly finish: string | null; readonly zoned: readonly string[] }

// Why: one browser zone per reading; the same instant and the same Task are made in each.
const readIn = async (browser: Browser, timezoneId: string): Promise<Reading> => {
  const context = await browser.newContext({ viewport: VIEWPORT, locale: 'en-US', timezoneId })
  try {
    const page = await context.newPage()
    await page.clock.setFixedTime(INSTANT)
    await launch(page)
    await enableAgentApi(page)
    await newDocument(page)
    const groupId = await topGroupId(page)
    await applied(page, [{ type: 'createTask', taskShape: 'rectangle', start: START, finish: FINISH, taskGroupId: groupId }], 'the Task is made')
    await settle(page)
    expect((await readDocument(page)).scheduleData.tasks.length, 'premise: one Task').toBe(1)
    const stamps = await page.evaluate(() => [...document.querySelectorAll('[data-role="Watermark"] text')].map((one) => one.textContent ?? ''))
    const exported = (await page.evaluate(() => (window as any).grSchedulerAgentApi.exportMspdi())) as { isAccepted: boolean; exportedContent: string }
    expect(exported.isAccepted, 'premise: the MSPDI is exported').toBe(true)
    const task = /<Task>[\s\S]*?<\/Task>/.exec(exported.exportedContent.replace(/<Task>\s*<UID>0<\/UID>[\s\S]*?<\/Task>/, ''))?.[0] ?? ''
    return {
      stamps,
      start: /<Start>([^<]*)<\/Start>/.exec(task)?.[1] ?? null,
      finish: /<Finish>([^<]*)<\/Finish>/.exec(task)?.[1] ?? null,
      zoned: [...exported.exportedContent.matchAll(/>(\d{4}-\d\d-\d\dT(?:\d\d[:]){2}\d\d(?:Z|[+-]\d\d[:]\d\d))</g)].map((one) => one[1]!),
    }
  } finally {
    await context.close()
  }
}

// Spec: WM-5
test('WM-5: in two browser zones the watermark shows the same UTC stamp, and the MSPDI writes the same zone-less local dates', async ({ browser }) => {
  for (const zone of ['Asia/Tokyo', 'America/New_York']) {
    const read = await readIn(browser, zone)
    expect(read.stamps.length, `${zone}: premise: the watermark is drawn`).toBeGreaterThan(0)
    for (const stamp of read.stamps) expect(stamp.endsWith(' ' + UTC_STAMP), `${zone}: the watermark stamp is UTC (IMPS-870)`).toBe(true)
    expect(read.start, `${zone}: the MSPDI Start is the local time as placed`).toBe(START)
    expect(read.finish, `${zone}: the MSPDI Finish is the local time as placed`).toBe(FINISH)
    expect(read.zoned, `${zone}: no MSPDI date carries a zone`).toEqual([])
  }
})
