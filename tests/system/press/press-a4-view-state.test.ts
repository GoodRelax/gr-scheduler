// File: press-a4-view-state.test: Press (prebeta 2026-12): ledger rows at jissoku-machi pressed on the shipped build dist/index.html. Spec-only.
import { expect, test, type Page } from '@playwright/test'
import { specTable } from '../../contract/spec-table'
import { VIEWPORT, answerConfirmation, dayAxis, dayNumber, enableAgentApi, launch, openThroughIc1, press, readDocument, savedFiles, settle } from '../../use-case/uc-harness'

test.describe.configure({ mode: 'serial' })

let page: Page

// Why: S-534 is stated as S-134 / 2 + S-268 / 2 with its sum written out; the sum in px is the number before "px".
const S_534_PX = Number(/(\d+)px/.exec(specTable('T-206').rows.find((one) => one.id === 'S-534')?.by['\u65e2\u5b9a'] ?? '')?.[1] ?? '')

type Picture = { dayWidthPx: unknown; verticalZoom: string; topGroup: string | null; xOfAnchor: number }

// Why: the anchor day is fixed once, so two pictures are compared at the same day rather than at whatever tick is first.
let anchorDay = 0

const picture = async (): Promise<Picture> => {
  const settings = (await readDocument(page)).documentSettings
  const axis = await dayAxis(page)
  const topGroup = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('[data-role="Task Group Title Tree"] [data-group-id]'))
      .map((one) => ({ id: one.getAttribute('data-group-id'), top: one.getBoundingClientRect().top }))
      .filter((one) => one.top >= 0)
      .sort((a, b) => a.top - b.top)
    return rows[0]?.id ?? null
  })
  return { dayWidthPx: settings['dayWidthPx'], verticalZoom: JSON.stringify(settings['verticalZoom'] ?? null), topGroup, xOfAnchor: axis.xOf(anchorDay) }
}

const saveJson = async (): Promise<{ name: string; text: string }> => {
  const before = (await savedFiles(page)).length
  await page.keyboard.press('Control+s')
  await settle(page)
  if ((await page.locator('[data-role="Save As Dialog"]').count()) > 0) await page.click('[data-role="Save As Dialog"] [data-format="IO-2"]')
  await expect.poll(async () => (await savedFiles(page)).length).toBe(before + 1)
  return (await savedFiles(page))[before]!
}

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT, locale: 'ja-JP' })
  await launch(page)
  await enableAgentApi(page)
})
test.afterAll(async () => {
  await page.close()
})

// Spec: OP-10, FR-024, BT-4, S-534
test('DFC-1018: the startup template saved untouched reopens as the same picture, and a moved view saved reopens where it was moved', async () => {
  test.setTimeout(120_000)
  const axis = await dayAxis(page)
  anchorDay = Math.round(axis.dayOf(VIEWPORT.width / 2))
  const opened = await readDocument(page)
  const firstDay = opened.scheduleData.tasks.flatMap((one) => [one['start'], one['actualStart']]).filter((one): one is string => typeof one === 'string').sort()[0]!.slice(0, 10)
  const lanesLeft = await page.locator('[data-role="Task Group Panel"]').evaluate((one) => one.getBoundingClientRect().right)
  const firstDayX = axis.xOf(dayNumber(firstDay))
  const shown = await picture()
  const saved = await saveJson()
  await openThroughIc1(page, saved.name, saved.text, 'IC-71')
  const reopened = await picture()
  await press(page, 'IC-13')
  const moved = await picture()
  const savedMoved = await saveJson()
  await openThroughIc1(page, savedMoved.name, savedMoved.text, 'IC-71')
  const reopenedMoved = await picture()
  test.info().annotations.push({ type: 'measured', description: `anchor day ${anchorDay}; startup ${JSON.stringify(shown)} (first day ${firstDay} at x ${firstDayX.toFixed(1)}, lanes left ${lanesLeft.toFixed(1)}, S-534 ${S_534_PX} px); saved untouched and reopened ${JSON.stringify(reopened)}; after IC-13 ${JSON.stringify(moved)}; saved and reopened ${JSON.stringify(reopenedMoved)}` })
  expect(Math.abs(firstDayX - lanesLeft - S_534_PX)).toBeLessThanOrEqual(1.5)
  expect(reopened.dayWidthPx).toBe(shown.dayWidthPx)
  expect(reopened.topGroup).toBe(shown.topGroup)
  expect(Math.abs(reopened.xOfAnchor - shown.xOfAnchor)).toBeLessThanOrEqual(1)
  expect(moved.dayWidthPx, 'premise: IC-13 moved the view').not.toBe(shown.dayWidthPx)
  expect(reopenedMoved.dayWidthPx).toBe(moved.dayWidthPx)
  expect(reopenedMoved.topGroup).toBe(moved.topGroup)
  expect(Math.abs(reopenedMoved.xOfAnchor - moved.xOfAnchor)).toBeLessThanOrEqual(1)
})

// Spec: HF-20, CD-6, QN-10, UN-14, T-050, AT-153, FR-095, BK-2, BK-5, OP-10
test('DFC-1323: deleting every task group leaves one drawn task group with zoom untouched and one undo restores; a new document shows its one task group by the fit', async () => {
  test.setTimeout(120_000)
  const readExportedDocument = (): ReturnType<typeof readDocument> =>
    page.evaluate(() => JSON.parse((window as any).grSchedulerAgentApi.exportJson().exportedContent))
  const before = await readExportedDocument()
  const groupsBefore = before.scheduleData.taskGroups.length
  await press(page, 'IC-106')
  const asked = await page.locator('[data-role="Confirmation Message"]').count()
  if (asked > 0) await answerConfirmation(page, 'proceed')
  const after = await readExportedDocument()
  const drawn = await page.locator('[data-role="Task Group Title Tree"] [data-group-id]').evaluateAll((all) => all.map((one) => one.getAttribute('data-group-id')))
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await page.keyboard.press('Control+z')
  await settle(page)
  const undone = (await readDocument(page)).scheduleData.taskGroups.length
  await press(page, 'IC-98')
  if ((await page.locator('[data-role="Confirmation Message"]').count()) > 0) await answerConfirmation(page, 'proceed')
  const fresh = await readDocument(page)
  const freshDrawn = await page.locator('[data-role="Task Group Title Tree"] [data-group-id]').evaluateAll((all) => all.map((one) => one.getAttribute('data-group-id')))
  test.info().annotations.push({ type: 'measured', description: `IC-106: question ${asked}; task groups ${groupsBefore} -> ${after.scheduleData.taskGroups.length}, drawn ${JSON.stringify(drawn)}; dayWidthPx ${String(before.documentSettings['dayWidthPx'])} -> ${String(after.documentSettings['dayWidthPx'])}, verticalZoom ${JSON.stringify(before.documentSettings['verticalZoom'])} -> ${JSON.stringify(after.documentSettings['verticalZoom'])}; Ctrl+Z -> ${undone} groups; IC-98: ${fresh.scheduleData.taskGroups.length} group, drawn ${JSON.stringify(freshDrawn)}, scrollPosition ${JSON.stringify(fresh.documentSettings['scrollPosition'] ?? null)}` })
  expect(asked).toBe(1)
  expect(after.scheduleData.taskGroups.length).toBe(1)
  expect(drawn).toEqual([after.scheduleData.taskGroups[0]!['id']])
  expect(after.documentSettings['dayWidthPx']).toBe(before.documentSettings['dayWidthPx'])
  expect(JSON.stringify(after.documentSettings['verticalZoom'])).toBe(JSON.stringify(before.documentSettings['verticalZoom']))
  expect(undone).toBe(groupsBefore)
  expect(fresh.scheduleData.taskGroups.length).toBe(1)
  expect(freshDrawn).toEqual([fresh.scheduleData.taskGroups[0]!['id']])
  expect((fresh.documentSettings['scrollPosition'] as Record<string, unknown> | undefined)?.['type'] ?? 'automatic').toBe('automatic')
})
