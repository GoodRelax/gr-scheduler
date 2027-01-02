// File: cr-924-a-merge-is-applied-and-tells-the-kept-profile.test: CR-924 on the shipped build: two documents made apart merge, keep the open document's profile and settings, tell RS-115, and Undo takes the merge back.

import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { VIEWPORT, enableAgentApi, icon, launch, openByDrop, openThroughIc1, readDocument, settle } from '../use-case/uc-harness'
import { dismissImportReport } from './import-report'
import { taskGroupsDocument } from './w3-t1-stage'

const WORDS = JSON.parse(readFileSync(join(process.cwd(), 'src', 'adapter', 'screen-renderer', 'display-words.json'), 'utf8')) as {
  readonly reasons: readonly { readonly specTableRowId: string; readonly text: { readonly ja: string; readonly en: string } }[]
}
const RS_115 = WORDS.reasons.find((one) => one.specTableRowId === 'RS-115')?.text ?? { ja: '', en: '' }

const REVIEW = '[data-role="Difference Review Dialog"]'
const OPEN_AS = '[data-role="Open As Dialog"]'
const IMPORT_REPORT = '[data-role="Import Report Dialog"]'

// Why: the Japan plan and the US plan share the start day; the US one has its own name, creation, time zone and day width.
/** @purity pure */
function planText(rows: number, project: Readonly<Record<string, unknown>>, utcOffset: string, settings: Readonly<Record<string, unknown>>): string {
  const built = JSON.parse(taskGroupsDocument({ rows, settings })) as { scheduleData: Record<string, any> }
  built.scheduleData['scheduleDataTimeZone'] = { utcOffset }
  built.scheduleData['project'] = { ...built.scheduleData['project'], startDate: '2027-01-04T00:00:00', ...project }
  return JSON.stringify(built)
}

const JAPAN = planText(2, { name: '東京移転', creationDate: '2026-12-01T10:00:00' }, '+09:00', { dayWidthPx: 30 })
const US = planText(3, { name: 'Seattle Launch', creationDate: '2026-12-20T08:00:00' }, '-08:00', { dayWidthPx: 60 })

const CASES = [
  { locale: 'ja-JP', said: RS_115.ja.replace('{items}', 'プロジェクト名') },
  { locale: 'en-US', said: RS_115.en.replace('{items}', 'Project Name') },
] as const

/** @purity non-pure */
async function treatedAllAsSame(page: Page): Promise<string> {
  if (await page.locator(REVIEW).count()) {
    await page.click(icon('IC-95', REVIEW))
    await settle(page)
  }
  return page.locator(IMPORT_REPORT).innerText()
}

/** @purity non-pure */
async function mergedUs(page: Page): Promise<string> {
  await launch(page)
  await enableAgentApi(page)
  await openByDrop(page, 'japan.json', JAPAN)
  await openThroughIc1(page, 'us.json', US, 'IC-72')
  return treatedAllAsSame(page)
}

for (const { locale, said } of CASES) {
  test.describe(`CR-924 MG-4, MG-12 and MG-14 in ${locale}`, () => {
    test.use({ viewport: VIEWPORT, locale })
    test.setTimeout(120_000)

    test('the US plan merges into the Japan plan, the Import Report Dialog tells RS-115 naming the project name, and Undo takes it back', async ({ page }) => {
      const before = await mergedUs(page).then(async (report) => {
        expect(report.replace(/\s+/g, ' '), 'RS-115 in the words of the language drawn').toContain(said)
        return report
      })
      expect(before).not.toBe('')
      await dismissImportReport(page)
      const merged = await readDocument(page)
      const project = merged.scheduleData['project'] as Record<string, unknown>
      expect((merged.scheduleData['tasks'] as unknown[]).length, 'task 3 entered').toBe(3)
      expect(project['name'], 'MG-4 keeps the open name').toBe('東京移転')
      expect(project['creationDate'], 'MG-4 keeps the open creation').toBe('2026-12-01T10:00:00')
      expect((merged as unknown as { documentSettings: Record<string, unknown> }).documentSettings['dayWidthPx'], 'MG-12 keeps the open day width').toBe(30)

      await page.keyboard.press('Control+z')
      await settle(page)
      const undone = await readDocument(page)
      expect((undone.scheduleData['tasks'] as unknown[]).length, 'Undo takes the merge back in one step (FR-031)').toBe(2)
    })
  })
}

test.describe('CR-924 S-7 in ja-JP: a document the AI hands over merges when the person chooses the merge (AM-8, OP-20)', () => {
  test.use({ viewport: VIEWPORT, locale: 'ja-JP' })
  test.setTimeout(120_000)

  test('importDocument answers pendingQuestion, IC-72 and IC-95 land the merge with RS-115, and readDocument shows task UID 3', async ({ page }) => {
    await launch(page)
    await enableAgentApi(page)
    await openByDrop(page, 'japan.json', JAPAN)
    await page.evaluate((text) => {
      ;(window as any).cr924Asked = (window as any).grSchedulerAgentApi.importDocument({ grsJsonText: text })
    }, US)
    await page.waitForSelector(OPEN_AS)
    await page.click(icon('IC-72', OPEN_AS))
    await settle(page)
    const report = await treatedAllAsSame(page)
    expect(report.replace(/\s+/g, ' '), 'RS-115 in the Import Report Dialog').toContain(RS_115.ja.replace('{items}', 'プロジェクト名'))
    const answer = (await page.evaluate(() => (window as any).cr924Asked)) as { isAccepted: boolean; pendingQuestion?: string }
    expect(answer, 'the AI is told only that the person is asked').toEqual(expect.objectContaining({ isAccepted: true, pendingQuestion: 'openAsQuestion' }))
    await dismissImportReport(page)
    const merged = await readDocument(page)
    expect((merged.scheduleData['tasks'] as { uid: number }[]).map((one) => one.uid), 'readDocument shows task UID 3').toContain(3)
  })
})
