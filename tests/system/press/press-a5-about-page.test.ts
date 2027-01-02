// File: PressA5AboutPage: presses a ledger row of the overview page docs/about/index.html waiting for a hand check
import { expect, test, type Page } from '@playwright/test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const ABOUT_URL = pathToFileURL(resolve('docs/about/index.html')).href
const FEATURES_HEADING = '\u7279\u5FB4'
const TOC_SUBTITLE = '\u3067\u304D\u308B\u3053\u3068\u3068\u30013 \u3064\u306E\u7279\u5FB4'
const GROUP_6_ITEMS = ['SVG\u30FBPNG\u30FB\u5358\u4E00 HTML \u3092\u30A8\u30AF\u30B9\u30DD\u30FC\u30C8\u3059\u308B', 'Agent \u7528 API \u3092\u63D0\u4F9B\u3057\u3001MCP \u3067\u9023\u643A\u3059\u308B \u203B']
const SIZES = [
  { width: 1920, height: 1080 },
  { width: 1536, height: 864 },
  { width: 1366, height: 768 },
  { width: 1280, height: 720 },
]

const openFeatures = async (page: Page): Promise<void> => {
  await page.click('#tab-features')
  await expect(page.locator('#features')).toBeVisible()
}

// Spec: S-583, FR-036
test.describe.configure({ mode: 'serial' })
let page: Page
test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: SIZES[0]! })
  await page.goto(`${ABOUT_URL}?lang=ja`)
})
test.afterAll(async () => {
  await page.close()
})

test('DFC-3110: the features tab shows a Features heading and three accent-framed cards under the six groups, and fits one screen in ja/en, light/dark', async () => {
  const toc = await page.locator('[data-go="features"] > span:last-child').textContent()
  await openFeatures(page)
  const read = await page.evaluate(() => {
    const panel = document.querySelector('#features') as HTMLElement
    const groups = panel.querySelector('.groups') as HTMLElement
    const head = panel.querySelector('.feats-head') as HTMLElement | null
    const cards = [...panel.querySelectorAll('.feats .feat')] as HTMLElement[]
    const counts = panel.querySelector('.counts') as HTMLElement | null
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()
    const probe = document.createElement('span')
    probe.style.color = accent
    document.body.appendChild(probe)
    const accentRgb = getComputedStyle(probe).color
    probe.remove()
    const lastGroupItems = [...panel.querySelectorAll('.groups .group:last-child li')].map((li) => ({ text: (li.textContent ?? '').trim(), bold: li.querySelector('b, strong') !== null || Number(getComputedStyle(li).fontWeight) >= 600 }))
    return {
      heading: head?.querySelector('h3')?.textContent ?? null,
      headBelowGroups: head !== null && head.getBoundingClientRect().top >= groups.getBoundingClientRect().bottom - 0.5,
      paragraphsUnderHeading: [...(head?.parentElement?.children ?? [])].filter((one) => one.previousElementSibling === head && one.tagName === 'P').length,
      cards: cards.map((card) => ({ border: getComputedStyle(card).borderTopColor, width: getComputedStyle(card).borderTopWidth })),
      accentRgb,
      countsBelowCards: counts !== null && cards.length > 0 && counts.getBoundingClientRect().top >= cards[0]!.getBoundingClientRect().bottom - 0.5,
      lastGroupItems,
    }
  })
  test.info().annotations.push({ type: 'measured', description: `toc ${JSON.stringify(toc)}; ${JSON.stringify(read)}` })
  expect(toc).toBe(TOC_SUBTITLE)
  expect(read.heading).toBe(FEATURES_HEADING)
  expect(read.headBelowGroups).toBe(true)
  expect(read.paragraphsUnderHeading, 'no explanation paragraph under the heading').toBe(0)
  expect(read.cards.length).toBe(3)
  for (const card of read.cards) expect(card.border, 'each card is framed in the accent colour').toBe(read.accentRgb)
  expect(read.countsBelowCards).toBe(true)
  for (const item of GROUP_6_ITEMS) expect(read.lastGroupItems, `group 6 holds ${item} in plain weight`).toContainEqual({ text: item, bold: false })
  const fits: string[] = []
  const bad: string[] = []
  for (const lang of ['ja', 'en'] as const) {
    await page.click(`.lang button[data-lang="${lang}"]`)
    for (const theme of ['light', 'dark'] as const) {
      if ((await page.evaluate(() => (document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'))) !== theme) await page.click('#theme')
      for (const size of SIZES) {
        await page.setViewportSize(size)
        await page.waitForTimeout(150)
        const m = await page.evaluate(() => {
          const panel = (document.querySelector('#features') as HTMLElement).getBoundingClientRect()
          const s = document.scrollingElement as HTMLElement
          return { bottom: panel.bottom, right: panel.right, down: s.scrollHeight - s.clientHeight, sideways: s.scrollWidth - s.clientWidth, cards: document.querySelectorAll('#features .feats .feat').length }
        })
        fits.push(`${lang}/${theme} ${size.width}x${size.height}: panel bottom ${m.bottom.toFixed(0)}, page overflow ${m.down}/${m.sideways}`)
        if (m.bottom > size.height + 0.5 || m.down > 0 || m.sideways > 0 || m.cards !== 3) bad.push(`${lang}/${theme} ${size.width}x${size.height}`)
      }
    }
  }
  test.info().annotations.push({ type: 'measured', description: fits.join('; ') })
  expect(bad).toEqual([])
})
