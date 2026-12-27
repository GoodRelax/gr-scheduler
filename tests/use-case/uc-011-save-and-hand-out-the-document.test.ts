// File: uc-011-save-and-hand-out-the-document.test: Use-case test for UC-011 (save the document and hand it out), table T-334 row VT-1.
import { expect, test, type Page } from '@playwright/test'
import { SETTINGS_CONSTANTS } from '../../src/entity/document-model/document-settings/document-settings'
import { VIEWPORT, answerConfirmation, drag, enableAgentApi, launch, openByDrop, press, readDocument, savedFiles, settle } from './uc-harness'

test.use({ viewport: VIEWPORT, locale: 'en-US' })

const STAMP = /\d{4}-\d\d-\d\dT\d{2}:\d{2}:\d{2}Z/g

const saveAs = async (page: Page, format: 'IO-2' | 'IO-3' | 'IO-4'): Promise<{ name: string; text: string }> => {
  const before = (await savedFiles(page)).length
  await press(page, 'IC-2')
  await page.click('[data-role="Save As Dialog"] [data-format="' + format + '"]')
  await expect.poll(async () => (await savedFiles(page)).length).toBe(before + 1)
  return (await savedFiles(page))[before]!
}

const exportSvg = (page: Page): Promise<string> => page.evaluate(() => (window as any).grSchedulerAgentApi.exportSvg().exportedContent)

// Spec: PTD-3, PTD-4
// Why: a press that hits an item acts on it (PTD-3); only empty ground creates (PTD-4), so the stretch is measured off
// the drawing: no item figure or text within a grab margin of the line, inside the Task Group Lanes.
const emptyStretch = (page: Page, length: number): Promise<{ from: { x: number; y: number }; to: { x: number; y: number } }> =>
  page.evaluate((asked: { length: number; margin: number }) => {
    const svg = document.querySelector('[data-role="Schedule Canvas"] svg')
    const ruler = svg?.querySelector('[data-figure="ruler-ground"]')?.getBoundingClientRect()
    if (svg === null || svg === undefined || ruler === undefined) throw new Error('no drawing with a ruler ground')
    const lanesBottom = svg.getBoundingClientRect().bottom
    const items = Array.from(svg.querySelectorAll('[data-figure], text'))
      .filter((one) => one.tagName === 'text' || /^(task-\d|box-|comment-|dep-)/.test(one.getAttribute('data-figure') ?? ''))
      .map((one) => one.getBoundingClientRect())
      .filter((box) => box.width > 0 || box.height > 0)
    const isClear = (x: number, y: number): boolean =>
      items.every((box) => y < box.top - asked.margin || y > box.bottom + asked.margin || x + asked.length < box.left - asked.margin || x > box.right + asked.margin)
    for (let y = ruler.bottom + 3 * asked.margin; y < lanesBottom - 3 * asked.margin; y += 10) {
      for (let x = ruler.left + 3 * asked.margin; x + asked.length < ruler.right - 3 * asked.margin; x += 20) {
        if (isClear(x, y)) return { from: { x, y }, to: { x: x + asked.length, y } }
      }
    }
    throw new Error('the drawing has no empty stretch of ' + String(asked.length) + 'px')
  }, { length, margin: 24 })

// Spec: T-231
const normalizedSvg = (svg: string): string => svg.replace(STAMP, 'STAMP').replace(/-?\d+\.\d+/g, (n) => Number(n).toFixed(2)).replace(/>\s+</g, '><')

test('SCN-40 SCN-42 SCN-43 SCN-188 UC-011 save the document and hand it out (FR-096, FR-024, FR-080, FR-025, T-204 S-81, FR-027, FR-095) @UC-011.OK @UC-017.OK @UC-018.OK', async ({ page }) => {
  test.setTimeout(120000)

  await test.step('SCN-42 UC-011.OK: with nothing of one\'s own yet, one starting template is shown (FR-027, BT-4)', async () => {
    await launch(page)
    await enableAgentApi(page)
    const doc = await readDocument(page)
    expect(doc.scheduleData.tasks.length).toBeGreaterThan(0)
    expect(doc.scheduleData.taskGroups.length).toBeGreaterThan(0)
  })

  let saved = { name: '', text: '' }
  await test.step('SCN-40 UC-011.OK: the author saves as JSON (IC-2, IO-2)', async () => {
    saved = await saveAs(page, 'IO-2')
    expect(saved.name.endsWith('.json')).toBe(true)
    expect(saved.text.trimStart().startsWith('{')).toBe(true)
  })

  await test.step('SCN-40 UC-011.OK: that JSON carries enough to draw the same picture again (FR-024, OP-6)', async () => {
    const pictureBefore = normalizedSvg(await exportSvg(page))
    const documentBefore = await readDocument(page)
    await openByDrop(page, saved.name, saved.text)
    const documentAfter = await readDocument(page)
    expect(documentAfter.scheduleData).toEqual(documentBefore.scheduleData)
    // Why: OP-10 puts the drawn place on the saved copy of the startup template; the open one keeps null.
    const placeless = (settings: Record<string, unknown>) => ({ ...settings, scrollPosition: undefined })
    expect(documentBefore.documentSettings.scrollPosition).toBeUndefined()
    expect(documentAfter.documentSettings.scrollPosition?.leftEdgeDay).toBeDefined()
    expect(documentAfter.documentSettings.scrollPosition?.topEdgeTaskGroupId).toBeDefined()
    expect(placeless(documentAfter.documentSettings)).toEqual(placeless(documentBefore.documentSettings))
    expect.soft(normalizedSvg(await exportSvg(page)) === pictureBefore).toBe(true)
    await press(page, 'IC-13')
    const viewSet = normalizedSvg(await exportSvg(page))
    saved = await saveAs(page, 'IO-2')
    await openByDrop(page, saved.name, saved.text)
    expect(normalizedSvg(await exportSvg(page)) === viewSet).toBe(true)
  })

  await test.step('SCN-40 UC-011.OK: the author writes the schedule out as images (IO-3, IO-4)', async () => {
    const svg = await saveAs(page, 'IO-3')
    expect(svg.name.endsWith('.svg')).toBe(true)
    expect(svg.text.startsWith('<svg')).toBe(true)
    const png = await saveAs(page, 'IO-4')
    expect(png.name.endsWith('.png')).toBe(true)
    expect(png.text.slice(1, 4)).toBe('PNG')
  })

  await test.step('SCN-40 UC-011.OK: the output size is a constant of the tool, the font size lives in the document, and the same document gives the same output (S-81, S-70, NS-5)', async () => {
    const settings = (await readDocument(page)).documentSettings
    const size = SETTINGS_CONSTANTS.exportCanvasSizePx
    const first = await saveAs(page, 'IO-3')
    const second = await saveAs(page, 'IO-3')
    expect(normalizedSvg(second.text)).toBe(normalizedSvg(first.text))
    expect(first.text).toContain('width="' + size.width + '"')
    expect(first.text).toContain('height="' + size.height + '"')
    expect(settings.fontSizePreset).toBeTruthy()
    const reopened = JSON.parse(saved.text)
    expect(Object.keys(reopened.documentSettings)).not.toContain('exportCanvasSizePx')
    expect(reopened.documentSettings.fontSizePreset).toBe(settings.fontSizePreset)
  })

  await test.step('SCN-43 UC-011.OK: starting anew asks first, then shows the empty document (FR-095, OP-4, T-342 BK-1 BK-2)', async () => {
    await press(page, 'IC-23')
    const stretch = await emptyStretch(page, 200)
    await drag(page, stretch.from, stretch.to)
    await page.keyboard.type('Unsaved work')
    await page.keyboard.press('Enter')
    await press(page, 'IC-23')
    expect((await readDocument(page)).scheduleData.tasks.some((t) => t.name === 'Unsaved work')).toBe(true)
    await press(page, 'IC-98')
    await expect(page.locator('[data-role="Confirmation Message"]')).toHaveCount(1)
    await answerConfirmation(page, 'proceed')
    await settle(page)
    const doc = await readDocument(page)
    expect((doc.scheduleData.tasks ?? []).some((t) => t.name === 'Unsaved work')).toBe(false)
    expect(doc.scheduleData.tasks ?? []).toHaveLength(0)
    expect(doc.scheduleData.taskGroups.length).toBe(1)
  })
})
