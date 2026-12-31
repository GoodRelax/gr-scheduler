// File: dfc-3007-dfc-3008-the-download-and-overview-pages-point-at-each-other.test: DFC-3007, DFC-3008: the download page (S-350) and the overview page (S-583) point at each other, read from the committed pages. Step 5 follows the CR-823 wording (new conversation in Claude Code or Claude (chat)).

import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { expect, test } from '@playwright/test'

const DOWNLOAD = pathToFileURL(resolve('docs/download/index.html')).href
const ABOUT = pathToFileURL(resolve('docs/about/index.html')).href
const OVERVIEW_ADDRESS = /^https:\/\/goodrelax\.github\.io\/gr-scheduler\/about\//
const DOWNLOAD_ADDRESS = 'https://goodrelax.github.io/gr-scheduler/download/'

// Spec: S-350, S-583
test.describe('DFC-3007: the download page wording and the install steps (JDG-2507..2510, JDG-2513, JDG-2517, CR-823)', () => {
  test('the overview button replaces GitHub, Chat or Claude Code, drag and drop only, no coming soon', async ({ page }) => {
    await page.goto(DOWNLOAD)
    const text = await page.evaluate(() => document.body.textContent ?? '')
    const links = await page.evaluate(() => [...document.querySelectorAll('a')].map((a) => ({ text: (a.textContent ?? '').trim(), href: a.getAttribute('href') ?? '', target: a.target })))
    for (const word of ['技術紹介', 'GRS technical overview']) {
      const found = links.find((one) => one.text === word)
      expect(found?.href, `① [${word}] opens the overview page`).toMatch(OVERVIEW_ADDRESS)
      expect(found?.target, `① [${word}] opens a new tab`).toBe('_blank')
    }
    // Why: JDG-2507 replaced the GitHub link beside the download button; the GoodRelax Scheduler Relay check section links the source on purpose.
    const buttonRows = await page.evaluate(() => [...document.querySelectorAll('.cta a')].map((a) => a.getAttribute('href') ?? ''))
    expect(buttonRows.length, '① both languages hold the row of buttons').toBe(4)
    expect(buttonRows.some((href) => /github\.com/.test(href)), '① the GitHub link beside the download button is gone').toBe(false)
    // Why: the only GitHub links are the source, the build steps and the GitHub CLI of the GoodRelax Scheduler Relay check section, once per language.
    const gitHubLinks = await page.evaluate(() => [...document.querySelectorAll('a')].map((a) => ({ href: a.getAttribute('href') ?? '', section: a.closest('[data-lang]')?.getAttribute('data-lang') ?? '' })).filter((one) => /github\.com/.test(one.href)))
    const sourceAddresses = [
      'https://cli.github.com/',
      'https://github.com/GoodRelax/gr-scheduler',
      'https://github.com/GoodRelax/gr-scheduler/blob/main/.github/workflows/pages.yml',
      'https://github.com/GoodRelax/gr-scheduler/tree/main/src/framework/mcp-relay-server',
    ]
    for (const lang of ['en', 'ja']) {
      const hrefs = gitHubLinks.filter((one) => one.section === lang).map((one) => one.href).sort()
      expect(hrefs, `① ${lang}: each GitHub link is one the GoodRelax Scheduler Relay check section means, once`).toEqual(sourceAddresses)
    }
    expect(gitHubLinks.length, '① no GitHub link stands outside the two languages').toBe(sourceAddresses.length * 2)
    expect(text, '③ ja (JDG-2782)').toContain('Claude のデスクトップアプリの Claude（チャット）か Claude Code で使います。')
    expect(text, '③ en (JDG-2782)').toContain('Use Claude (chat) or Claude Code in the Claude desktop app.')
    expect(text, '④ drag and drop is the only way to install').not.toContain('Install Extension')
    expect(text, '⑤ ja (JDG-2781) names Claude（チャット）').toContain('Claude（チャット）')
    expect(text, '⑤ ja (JDG-2781, CR-823) starts a new conversation in Claude Code or Claude（チャット）').toContain('Claude Code（または Claude（チャット））で新しい会話を始め')
    expect(text, '⑤ en (JDG-2781, CR-823) starts a new conversation in Claude Code or Claude (chat)').toContain('start a new conversation in Claude Code (or Claude (chat))')
    expect(text, '③ ja (JDG-2780) no wording about not dragging and dropping').not.toContain('落とさない')
    expect(text, '⑥ ja').not.toContain('となる予定')
    expect(text.toLowerCase(), '⑥ en').not.toContain('coming soon')
    const headings = await page.evaluate(() => [...document.querySelectorAll('h2, h3, h4')].map((one) => (one.textContent ?? '').trim()))
    expect(headings, '⑤ the last section says it is for the command line (JDG-2513)').toEqual(expect.arrayContaining(['コマンドラインの Claude Code から使う', 'Use GoodRelax Scheduler Relay from Claude Code on the command line']))
  })
})

test.describe('DFC-3008: the overview cover holds a download button (JDG-2515, JDG-2516, JDG-2518)', () => {
  for (const viewport of [{ width: 1920, height: 1080 }, { width: 1454, height: 709 }]) {
    for (const language of ['ja', 'en'] as const) {
      for (const colorScheme of ['light', 'dark'] as const) {
        test(`${String(viewport.width)}x${String(viewport.height)} ${language} ${colorScheme}: the button stands right of the OSS line and the cover fits one screen`, async ({ browser }) => {
          const page = await browser.newPage({ viewport, colorScheme })
          await page.goto(`${ABOUT}?lang=${language}`)
          const seen = await page.evaluate((address) => {
            const button = [...document.querySelectorAll('a')].find((a) => a.getAttribute('href') === address)!
            const oss = button.previousElementSibling!
            const b = button.getBoundingClientRect()
            const o = oss.getBoundingClientRect()
            let clipped = 0
            for (const one of document.querySelectorAll('body *')) {
              const r = one.getBoundingClientRect()
              if (r.width > 0 && r.height > 0 && (one as HTMLElement).offsetParent !== null && r.bottom > innerHeight + 0.5) clipped += 1
            }
            return {
              text: (button.textContent ?? '').trim(),
              target: button.getAttribute('target'),
              rightOf: b.left > o.right,
              sameLine: Math.abs((b.top + b.bottom) / 2 - (o.top + o.bottom) / 2) < 12,
              oss: (oss.textContent ?? '').includes('Apache License 2.0'),
              clipped,
              scrolls: document.documentElement.scrollHeight > innerHeight,
            }
          }, DOWNLOAD_ADDRESS)
          expect(seen).toEqual({
            text: language === 'ja' ? 'GRS.htmlをダウンロード' : 'Download GRS.html',
            target: '_blank',
            rightOf: true,
            sameLine: true,
            oss: true,
            clipped: 0,
            scrolls: false,
          })
          await page.close()
        })
      }
    }
  }
})
