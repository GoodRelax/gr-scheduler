// File: Difference Review: exercise merge and broken-file questions on the shipped page.

import { expect, test, type Locator, type Page } from '@playwright/test'
import { join } from 'node:path'
import { readRepoFile } from '../spec-files'
import { settingNumber } from '../fixtures/setting-number'
import {
  drag, enableAgentApi, icon, launch, nextPaint, openByDrop, openThroughIc1, press,
  readDocument, settle, type GrsDocument,
} from '../use-case/uc-harness'
import { taskGroupsDocument } from './w3-t1-stage'

type Language = 'ja' | 'en'
type Words = Record<Language, string>
const words = JSON.parse(readRepoFile(join(process.cwd(), 'docs/spec/_source/display-words.json'), 'utf8')) as {
  icons: { specTableRowId: string; label: Words; hint: Words }[]
  differenceReview: { part: string; text: Words }[]
}
const choice = (id: string) => words.icons.find((entry) => entry.specTableRowId === id)!
const part = (name: string) => words.differenceReview.find((entry) => entry.part === name)!.text

const REVIEW = '[data-role="Difference Review Dialog"]'
const LIST = REVIEW + ' [data-review-list]'
const HEADINGS = LIST + ' [data-review-column-headings]'
const PALETTE = '[data-role="Command Palette"]'
const PANEL = '[data-role="Properties Panel"]'
const MERGE = ['IC-96', 'IC-95', 'IC-97']
const GAP_PX = settingNumber('S-671')
const MIN_WIDTH_PX = settingNumber('S-670')
const MIN_ROWS = settingNumber('S-672')
const CANDIDATES = 300
const CURRENT = '\u4f01\u753b\u30d5\u30a7\u30fc\u30ba'
const RESEARCH = '\u5e02\u5834\u8abf\u67fb'
const OTHER = '\u4f1a\u54e1\u30b5\u30a4\u30c8'
const LONG_NAME = 'A long task name with words that cannot fit in the remaining space'
const STANDARD = { width: 1280, height: 720 }

test.use({ viewport: STANDARD, locale: 'ja-JP' })

/** @purity non-pure */
function fileText(names: string[]) {
  const plan = JSON.parse(taskGroupsDocument({ rows: names.length })) as GrsDocument
  delete plan.scheduleData.project.uid
  for (const [index, name] of names.entries()) plan.scheduleData.tasks[index]!.name = name
  return JSON.stringify(plan)
}

/** @purity pure */
function taskNames(first: string, count: number) {
  return Array.from({ length: count }, (_, index) => index === 0 ? first : first + ' ' + (index + 1))
}

/** @purity non-pure */
async function openPlan(page: Page, names: string[], language: Language = 'ja') {
  await launch(page)
  await enableAgentApi(page)
  if (language === 'en') await press(page, 'IC-21')
  await expect(page.locator(icon('IC-21'))).toHaveAttribute('data-language', language)
  await openByDrop(page, 'plan.json', fileText(names))
}

/** @purity non-pure */
async function merge(page: Page, names: string[]) {
  await openThroughIc1(page, 'other.json', fileText(names), 'IC-72')
  await expect(page.locator(REVIEW)).toBeVisible()
  await expect(page.locator(LIST + ' [data-uid]')).toHaveCount(names.length)
}

/** @purity non-pure */
async function openMany(page: Page) {
  await openPlan(page, taskNames(CURRENT, CANDIDATES))
  await merge(page, taskNames(OTHER, CANDIDATES))
}

/** @purity semi-pure-mutable */
async function boxOf(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('Expected a visible element at ' + locator)
  return box
}

/** @purity non-pure */
async function moveToCenter(page: Page, locator: Locator) {
  const box = await boxOf(locator)
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
}

/** @purity non-pure */
async function expectButtons(page: Page, ids: string[], language: Language) {
  const buttons = page.locator(REVIEW + ' button')
  await expect(buttons).toHaveText(ids.map((id) => choice(id).label[language]))
  const first = await boxOf(buttons.first())
  let previousRight = first.x
  for (const id of ids) {
    const button = page.locator(icon(id, REVIEW))
    const box = await boxOf(button)
    expect(box.y).toBe(first.y)
    expect(box.x).toBeGreaterThanOrEqual(previousRight)
    previousRight = box.x + box.width
    const glyph = await boxOf(button.locator('svg'))
    const label = await boxOf(button.locator('span'))
    expect(label.x).toBeGreaterThanOrEqual(glyph.x + glyph.width)
    await expect(page.locator(REVIEW)).not.toContainText(choice(id).hint[language])
  }
}

// Spec: IMPS-2381, IMPS-901, MG-10
for (const language of ['ja', 'en'] as const) {
  test('SCN-753 SCN-756 SCN-757 visible choices and named columns in ' + language, async ({ page }) => {
    await openPlan(page, taskNames(CURRENT, 6), language)
    await merge(page, taskNames(OTHER, 6))
    await expectButtons(page, MERGE, language)
    const note = page.locator(REVIEW + ' [data-separate-note]')
    await expect(note).toHaveText(part('separateNote')[language])
    await expect(note).toContainText(choice('IC-96').label[language])
    const title = await boxOf(page.locator(REVIEW + ' h2'))
    const warning = await boxOf(note)
    const buttons = await boxOf(page.locator(REVIEW + ' button').first())
    expect(title.y + title.height).toBeLessThanOrEqual(warning.y)
    expect(warning.y + warning.height).toBeLessThanOrEqual(buttons.y)
    const headings = page.locator(HEADINGS + ' span')
    expect(buttons.y + buttons.height).toBeLessThanOrEqual((await boxOf(headings.nth(1))).y)
    for (const [index, side, name, heading] of [
      [1, 'current', CURRENT, 'currentDocumentColumn'], [2, 'incoming', OTHER, 'openedFileColumn'],
    ] as const) {
      const cell = page.locator(LIST + ' [data-side="' + side + '"]').first()
      await expect(cell).toHaveText(name)
      await expect(headings.nth(index)).toHaveText(part(heading)[language])
      expect((await boxOf(cell)).x).toBe((await boxOf(headings.nth(index))).x)
    }
  })
}

// Spec: IMPS-2381, EZ-2
test('SCN-754 each glyph and name starts the full hint and crossing the button keeps it', async ({ page }) => {
  await openPlan(page, [CURRENT])
  await merge(page, [OTHER])
  for (const id of MERGE) {
    const button = page.locator(icon(id, REVIEW))
    const hint = page.locator('[role="tooltip"][data-anchor="icon ' + id + '"]')
    for (const [from, to] of [['svg', 'span'], ['span', 'svg']] as const) {
      await page.locator(REVIEW + ' h2').hover()
      await expect(hint).toHaveCount(0)
      await moveToCenter(page, button.locator(from))
      await expect(hint).toHaveText(choice(id).hint.ja)
      const before = await boxOf(hint)
      await moveToCenter(page, button.locator(to))
      await nextPaint(page)
      expect(await hint.count()).toBe(1)
      expect(await hint.textContent()).toBe(choice(id).hint.ja)
      expect(await boxOf(hint)).toEqual(before)
    }
  }
})

// Spec: MM-1, MM-2, MM-4, IMPS-2381
for (const [scene, id, names] of [
  ['SCN-759', 'IC-96', [CURRENT, RESEARCH, OTHER]],
  ['SCN-759', 'IC-95', [OTHER, RESEARCH]],
  ['SCN-764', 'IC-97', [CURRENT]],
] as const) {
  test(scene + ' click the name of ' + id + ' and read the document', async ({ page }) => {
    await openPlan(page, id === 'IC-97' ? [CURRENT] : [CURRENT, RESEARCH])
    const before = await readDocument(page)
    await merge(page, [OTHER])
    await page.locator(icon(id, REVIEW) + ' span').click()
    await expect(page.locator(REVIEW)).toHaveCount(0)
    await settle(page)
    const after = await readDocument(page)
    expect(after.scheduleData.tasks.map((task) => task.name).sort()).toEqual([...names].sort())
    if (id === 'IC-97') expect(after).toEqual(before)
  })
}

/** @purity non-pure */
async function wheelToEnd(page: Page, last: Locator) {
  const list = page.locator(LIST)
  const fixed = page.locator(REVIEW + ' > :first-child > *, ' + HEADINGS)
  const before = await fixed.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().top))
  await list.hover()
  await page.mouse.wheel(0, await list.evaluate((node) => node.scrollHeight))
  await expect(last).toBeInViewport({ ratio: 0.99 })
  expect(await list.evaluate((node) => node.scrollTop)).toBeGreaterThan(0)
  expect(await fixed.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().top))).toEqual(before)
  for (const line of await fixed.all()) await expect(line).toBeInViewport({ ratio: 0.99 })
}

// Spec: IMPS-2382, IMPS-901
for (const [width, height] of [[1920, 1080], [1280, 720], [800, 600]] as const) {
  test('SCN-755 wheel through every candidate at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await openMany(page)
    const rows = page.locator(LIST + ' [data-uid]')
    expect(await rows.evaluateAll((nodes) => nodes.map((node) => Number(node.getAttribute('data-uid')))))
      .toEqual(Array.from({ length: CANDIDATES }, (_, index) => index + 1))
    await wheelToEnd(page, rows.last())
    await expect(rows.last()).toHaveAttribute('data-uid', String(CANDIDATES))
    await expect(page.locator(REVIEW + ' h2')).toBeInViewport()
    await expect(page.locator(REVIEW + ' [data-separate-note]')).toBeInViewport()
    await expect(page.locator(HEADINGS)).toBeInViewport()
    await expectButtons(page, MERGE, 'ja')
  })
}

// Spec: IMPS-2382, IMPS-1269
test('SCN-760 Tab shows focus and six keys scroll the list', async ({ page }) => {
  await openMany(page)
  const list = page.locator(LIST)
  await page.locator(icon('IC-97', REVIEW)).focus()
  await page.keyboard.press('Tab')
  await expect(list).toBeFocused()
  expect(await list.evaluate((node) => {
    const { outlineStyle, outlineWidth } = getComputedStyle(node)
    return { isFocusShown: node.matches(':focus-visible'), outlineStyle, isOutlineWide: parseFloat(outlineWidth) > 0 }
  })).toEqual({ isFocusShown: true, outlineStyle: 'solid', isOutlineWide: true })
  const top = () => list.evaluate((node) => node.scrollTop)
  for (const key of ['ArrowDown', 'PageDown', 'End', 'ArrowUp', 'PageUp', 'Home']) {
    const isDown = ['ArrowDown', 'PageDown', 'End'].includes(key)
    await list.evaluate((node, fromStart) => { node.scrollTop = fromStart ? 0 : node.scrollHeight }, isDown)
    const before = await top()
    await page.keyboard.press(key)
    if (isDown) await expect.poll(top).toBeGreaterThan(before)
    else await expect.poll(top).toBeLessThan(before)
    if (key === 'End') await expect(list.locator('[data-uid]').last()).toBeInViewport({ ratio: 0.99 })
    if (key === 'Home') await expect.poll(top).toBe(0)
    await expect(list).toBeFocused()
  }
})

// Spec: IMPS-2382, S-672
test('SCN-761 only the list at three rows, only the dialog one pixel below', async ({ page }) => {
  await openMany(page)
  const list = page.locator(LIST)
  const row = await boxOf(list.locator('[data-uid]').first())
  const available = (await boxOf(list)).height - (await boxOf(page.locator(HEADINGS))).height
  const threshold = Math.ceil(STANDARD.height - available + MIN_ROWS * row.height)
  const scrolls = (locator: Locator) => locator.evaluate((node) =>
    node.scrollHeight > node.clientHeight && ['auto', 'scroll'].includes(getComputedStyle(node).overflowY))
  for (const shortage of [0, 1]) {
    await page.setViewportSize({ ...STANDARD, height: threshold - shortage })
    await settle(page)
    await expect.poll(() => scrolls(list)).toBe(shortage === 0)
    expect(await scrolls(page.locator(REVIEW))).toBe(shortage === 1)
    await list.locator('[data-uid]').first().hover()
    await page.mouse.wheel(0, row.height)
    const target = shortage ? page.locator(REVIEW) : list
    await expect.poll(() => target.evaluate((node) => node.scrollTop)).toBeGreaterThan(0)
  }
})

// Spec: IMPS-2382, IMPS-2014, IMPS-2020
test('SCN-763 scroll 100 unknown columns and keep both instructions and choices', async ({ page }) => {
  await launch(page)
  const broken = JSON.parse(fileText([CURRENT])) as GrsDocument
  const names = Array.from({ length: 100 }, (_, index) => 'unknown' + String(index + 1).padStart(3, '0'))
  for (const name of names) broken.scheduleData[name] = true
  await openByDrop(page, 'broken.json', JSON.stringify(broken))
  const columns = page.locator(LIST + ' [data-unread-column]')
  await expect(columns).toHaveText(names)
  await wheelToEnd(page, columns.last())
  await expectButtons(page, ['IC-170', 'IC-97'], 'ja')
  await expect(page.locator(REVIEW + ' [data-separate-note]')).toHaveCount(0)
  expect(await page.locator(REVIEW + ' > :first-child > div').allTextContents()).toEqual([
    '\u5dee\u5206\u78ba\u8a8d', part('brokenSpotsText').ja, part('brokenSpotsNextStep').ja,
    choice('IC-170').label.ja + choice('IC-97').label.ja,
  ])
})

type Panel = 'hidden' | 'task' | 'settings'

/** @purity non-pure */
async function showPanel(page: Page, panel: Panel) {
  if (panel === 'settings') await press(page, 'IC-17')
  if (panel === 'task') {
    const plan = await boxOf(page.locator('[data-figure="task-1-plan"]').first())
    await page.mouse.dblclick(plan.x + plan.width / 2, plan.y + plan.height / 2)
    await settle(page)
  }
  if (panel === 'hidden') await expect(page.locator(PANEL)).toBeHidden()
  else expect((await boxOf(page.locator(PANEL))).width).toBeCloseTo(settingNumber(panel === 'task' ? 'S-602' : 'S-171'), 0)
}

/** @purity non-pure */
async function expandPalette(page: Page) {
  const toggle = page.locator(icon('IC-75', PALETTE))
  if (await toggle.getAttribute('aria-pressed') === 'true') {
    await toggle.click()
    await settle(page)
  }
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
}

/** @purity non-pure */
async function naturalWidthPx(dialog: Locator) {
  return dialog.evaluate((node) => {
    const copy = node.cloneNode(true) as HTMLElement
    Object.assign(copy.style, { visibility: 'hidden', width: 'max-content', maxWidth: 'none', minWidth: '0', left: '0' })
    node.parentElement!.append(copy)
    const width = copy.getBoundingClientRect().width
    copy.remove()
    return width
  })
}

// Spec: IMPS-2383, IMPS-2381, S-535
for (const language of ['ja', 'en'] as const) {
  for (const panel of ['hidden', 'task', 'settings'] as const) {
    test('SCN-758 ' + language + ' palette clearance with panel ' + panel, async ({ page }) => {
      await openPlan(page, taskNames(CURRENT, CANDIDATES), language)
      await expandPalette(page)
      await showPanel(page, panel)
      await merge(page, taskNames(OTHER, CANDIDATES))
      await expect(page.locator(icon('IC-75', PALETTE))).toHaveAttribute('aria-pressed', 'false')
      const dialog = page.locator(REVIEW)
      for (const [width, height] of [[1280, 720], [1920, 1080], [1024, 720], [960, 720], [800, 600], [640, 600]] as const) {
        await page.setViewportSize({ width, height })
        await settle(page)
        if (panel !== 'hidden') await expect(page.locator(PANEL)).toBeVisible()
        const box = await boxOf(dialog)
        const left = (await boxOf(page.locator(PALETTE))).x
        const room = left - 2 * GAP_PX
        const natural = await naturalWidthPx(dialog)
        expect(box.width).toBeCloseTo(Math.max(MIN_WIDTH_PX, Math.min(natural, room)), 1)
        expect(box.x).toBeCloseTo(Math.max(GAP_PX, Math.min((width - box.width) / 2, left - GAP_PX - box.width)), 1)
        expect(box.y).toBeCloseTo(GAP_PX, 1)
        expect(box.height).toBeCloseTo(height - 2 * GAP_PX, 1)
        if (room >= MIN_WIDTH_PX) expect(left - box.x - box.width).toBeGreaterThanOrEqual(GAP_PX)
        for (const label of await dialog.locator('button span').all()) {
          expect(await label.evaluate((node) => {
            const range = document.createRange()
            range.selectNodeContents(node)
            return new Set(Array.from(range.getClientRects(), (rect) => rect.top)).size
          })).toBe(1)
        }
      }
    })
  }
}

// Spec: IMPS-2383, S-535
test('IMPS-2383 a palette dragged off its default corner leaves the review at the middle', async ({ page }) => {
  const width = 1000
  await page.setViewportSize({ width, height: STANDARD.height })
  await openPlan(page, [CURRENT], 'en')
  await expandPalette(page)
  const corner = await boxOf(page.locator(PALETTE))
  const grip = await boxOf(page.locator(icon('IC-53', PALETTE)))
  const from = { x: grip.x + grip.width / 4, y: grip.y + grip.height / 2 }
  await drag(page, from, { x: from.x - 60, y: from.y + 80 })
  expect((await boxOf(page.locator(PALETTE))).x).toBeCloseTo(corner.x - 60, 0)
  await merge(page, [OTHER])
  const box = await boxOf(page.locator(REVIEW))
  const middle = (width - box.width) / 2
  expect(middle + box.width).toBeGreaterThan(corner.x - GAP_PX)
  expect(box.width).toBeCloseTo(await naturalWidthPx(page.locator(REVIEW)), 1)
  expect(box.x).toBeCloseTo(middle, 1)
})

/** @purity semi-pure-mutable */
async function readColumnWidths(page: Page) {
  return page.locator(LIST).evaluate((list) => {
    const uids = Array.from(list.querySelectorAll('[data-uid] > :first-child'))
    const textWidths = uids.map((node) => {
      const range = document.createRange()
      range.selectNodeContents(node)
      return range.getBoundingClientRect().width
    })
    return { uidPx: uids[0]!.getBoundingClientRect().width, widestUidPx: Math.max(...textWidths), isSpilling: list.scrollWidth > list.clientWidth }
  })
}

/** @purity non-pure */
async function mergeCrossedByOrigin(page: Page, name: string) {
  const incoming = JSON.parse(fileText([name, OTHER])) as GrsDocument
  incoming.scheduleData.project.uid = 'P979'
  const current = JSON.parse(fileText([name])) as GrsDocument
  current.scheduleData.documentMergeCount = 1
  Object.assign(current.scheduleData.tasks[0]!.grs!, { importOrigin: {
    sourceProjectUid: 'P979', sourceTaskUid: 2, importSessionId: '5c000000-0000-4000-8000-000000000979', documentMergeCountWhenLastIncluded: 1,
  } })
  await openByDrop(page, 'plan.json', JSON.stringify(current))
  await openThroughIc1(page, 'other.json', JSON.stringify(incoming), 'IC-72')
  await expect(page.locator(LIST + ' [data-origin-match-note]')).toHaveCount(1)
}

// Spec: IMPS-901, MG-3, S-670
for (const [kind, name] of [['short', CURRENT], ['long', LONG_NAME]] as const) {
  test('IMPS-901 the UID column is as wide as its widest UID beside ' + kind + ' names', async ({ page }) => {
    await launch(page)
    await enableAgentApi(page)
    await mergeCrossedByOrigin(page, name)
    for (const width of [STANDARD.width, MIN_WIDTH_PX + 2 * GAP_PX]) {
      await page.setViewportSize({ width, height: STANDARD.height })
      await settle(page)
      const { uidPx, widestUidPx, isSpilling } = await readColumnWidths(page)
      expect(uidPx).toBeCloseTo(widestUidPx, 0)
      expect(isSpilling).toBe(false)
    }
  })
}

// Spec: IMPS-2383, S-670
test('SCN-762 preserve the minimum and wrap the entire long name', async ({ page }) => {
  const names = taskNames(CURRENT, CANDIDATES)
  names[0] = LONG_NAME
  await openPlan(page, names)
  await expandPalette(page)
  await showPanel(page, 'settings')
  await page.setViewportSize({ width: 800, height: 600 })
  await settle(page)
  await merge(page, taskNames(OTHER, CANDIDATES))
  expect((await boxOf(page.locator(PALETTE))).x - 2 * GAP_PX).toBeLessThan(MIN_WIDTH_PX)
  expect(await boxOf(page.locator(REVIEW))).toMatchObject({ x: GAP_PX, width: MIN_WIDTH_PX })
  const cell = page.locator(LIST + ' [data-side="current"]').first()
  await expect(cell).toHaveText(LONG_NAME)
  expect(await cell.evaluate((node) => {
    const range = document.createRange()
    range.selectNodeContents(node)
    return range.getClientRects().length > 1 && node.scrollWidth <= node.clientWidth
  })).toBe(true)
})

// Spec: IMPS-2383
test('SCN-765 give up the left margin, right margin and width in order', async ({ page }) => {
  await openPlan(page, [CURRENT])
  await merge(page, [OTHER])
  for (const [width, left, across, right] of [[256, 8, 240, 8], [250, 2, 240, 8], [244, 0, 240, 4], [230, 0, 230, 0]] as const) {
    await page.setViewportSize({ width, height: STANDARD.height })
    await settle(page)
    const box = await boxOf(page.locator(REVIEW))
    expect([box.x, box.width, width - box.x - box.width]).toEqual([left, across, right])
  }
})

// Spec: IMPS-2383, GR-19
test('SCN-766 returning, minimizing and restoring the palette leaves the review in place', async ({ page }) => {
  await openPlan(page, taskNames(CURRENT, CANDIDATES))
  await expandPalette(page)
  const grip = page.locator(icon('IC-53', PALETTE))
  const initial = await boxOf(grip)
  const corner = { x: initial.x + initial.width / 4, y: initial.y + initial.height / 2 }
  const away = { x: corner.x - 160, y: corner.y + 80 }
  await drag(page, corner, away)
  expect((await boxOf(grip)).x).toBeLessThan(initial.x)
  await merge(page, taskNames(OTHER, CANDIDATES))
  const before = await boxOf(page.locator(REVIEW))
  await drag(page, away, corner)
  expect((await boxOf(grip)).x).toBeCloseTo(initial.x, 0)
  expect((await boxOf(grip)).y).toBeCloseTo(initial.y, 0)
  expect(await boxOf(page.locator(REVIEW))).toEqual(before)
  const toggle = page.locator(icon('IC-75', PALETTE))
  for (const state of ['true', 'false']) {
    await toggle.click()
    await settle(page)
    await expect(toggle).toHaveAttribute('aria-pressed', state)
    expect(await boxOf(page.locator(REVIEW))).toEqual(before)
  }
})
