// File: cr-849-hyperlinks-on-the-shipped-build.test: CR-849 on the shipped build: hyperlink marks (IMPS-2030 .. IMPS-2032), task group name links (HF-21), PR-51 paste, RS-97.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { expect, test, type Browser, type Page } from '@playwright/test'
import { bare, specTable } from '../contract/spec-table'
import { CLEARING_UP_MS, launchReferenceBrowser } from './live-app'
import { settle } from './cr-570-tree-state-stage'
import { readDocumentOf, rowIdOf } from './w3-t1-stage'
import { CANVAS_SVG, PROPERTIES, documentOf, figureBox, openWith } from './t-383-stage'

const COMMENT = 'aaaaaaaa-0000-4000-8000-000000000002'
const TASK_ADDRESS = 'https://example.com/spec'
const GROUP_ADDRESS = 'https://example.com/board'
const COMMENT_ADDRESS = 'https://example.com/note'

// Spec: S-124, T-212
const S_124_MS = Number(/\d+/.exec(bare(specTable('T-212').rows.find((row) => row.id === 'S-124')?.by['値'] ?? ''))?.[0])
// Spec: S-208, T-206
const S_208_PX = Number(/\d+/.exec(bare(specTable('T-206').rows.find((row) => row.id === 'S-208')?.by['既定'] ?? ''))?.[0])

// Spec: IC-171, FR-038
const IC_171_HINTS: readonly string[] = Object.values(
  (JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as {
    icons: { specTableRowId: string; hint?: Record<string, string> }[]
  }).icons.find((one) => one.specTableRowId === 'IC-171')?.hint ?? {},
)

// Spec: U-53
const TOOLTIP = `[data-role="${bare(specTable('T-103').rows.find((row) => row.id === 'U-53')?.cells[0] ?? '')}"] [role="tooltip"][data-anchor*="IC-171"]`

let browser: Browser | null = null

test.beforeAll(async () => {
  browser = await launchReferenceBrowser()
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

const need = (): Browser => {
  if (browser === null) throw new Error('no browser')
  return browser
}

/** @purity pure */
function linkedDocument(): string {
  return documentOf(4, (doc) => {
    doc.scheduleData.tasks[0].hyperlinkAddress = TASK_ADDRESS
    doc.scheduleData.tasks[0].hyperlink = 'Basic design'
    // Why: a title alone draws no mark (IMPS-2030).
    doc.scheduleData.tasks[1].hyperlink = 'Title only'
    const group = doc.scheduleData.taskGroups.find((one: { id: string }) => one.id === rowIdOf(2))
    group.hyperlinkAddress = GROUP_ADDRESS
    doc.scheduleData.commentBoxes = [
      {
        id: COMMENT,
        text: 'Review point',
        hyperlinkAddress: COMMENT_ADDRESS,
        style: { fill: { color: { type: 'theme' } }, stroke: { color: { type: 'theme' }, widthPx: 1 }, font: { color: { type: 'theme' }, sizePx: 12 } },
        leaderTarget: { type: 'freePoint', dateTime: '2026-04-01T08:00:00', taskGroupId: rowIdOf(3), taskGroupTopOffsetPercent: 50 },
        bodyOffsetPx: { dx: 40, dy: -40 },
      },
    ]
  })
}

/** @purity semi-pure-mutable */
async function centerOf(page: Page, selector: string): Promise<{ x: number; y: number } | null> {
  return page.evaluate((wanted: string) => {
    const box = document.querySelector(wanted)?.getBoundingClientRect()
    return box === undefined ? null : { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  }, selector)
}

// Why: a ceiling on the wait for a tab that should open, ten times the 900 ms the cases leave for one; not a pause.
const POPUP_CEILING_MS = 9_000

// Why: the target pages are answered here, so a run needs no network and the opened tab shows the address.
/** @purity non-pure */
async function answerTargets(page: Page): Promise<void> {
  await page.context().route('https://example.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<p>target</p>' }))
}

/** @purity non-pure */
async function popupAfter(page: Page, act: () => Promise<void>, waitMs: number, expected = 0): Promise<string[]> {
  const opened: string[] = []
  const take = (popup: Page): void => {
    opened.push(popup.url())
  }
  page.context().on('page', take)
  await act()
  // Trap: under load the HF-21 tab can open past a fixed waitMs (GT-2 46db53d14), so expected tabs come first.
  const deadline = Date.now() + POPUP_CEILING_MS
  while (opened.length < expected && Date.now() < deadline) await page.waitForTimeout(50)
  await page.waitForTimeout(waitMs)
  page.context().off('page', take)
  return opened
}

// Spec: IMPS-2030, IMPS-2031, SCN-105
test('SCN-105: a task with an address carries the mark, a press on it opens a new tab and leaves the task alone', async () => {
  const stage = await openWith(need(), linkedDocument())
  try {
    const { page } = stage
    await answerTargets(page)
    expect(await figureBox(page, 'task-1-hyperlink'), 'the task with an address carries the mark').not.toBeNull()
    expect(await figureBox(page, 'task-2-hyperlink'), 'a title alone draws no mark').toBeNull()
    const mark = await page.$eval(`${CANVAS_SVG} [data-figure="task-1-hyperlink"]`, (one) => ({
      href: one.getAttribute('href'),
      target: one.getAttribute('target'),
      rel: one.getAttribute('rel'),
      nativeHint: one.querySelector('title'),
      cursor: getComputedStyle(one).cursor,
    }))
    expect(mark).toEqual({ href: TASK_ADDRESS, target: '_blank', rel: 'noopener noreferrer', nativeHint: null, cursor: 'pointer' })

    const at = await centerOf(page, `${CANVAS_SVG} [data-figure="task-1-hyperlink"]`)
    expect(at).not.toBeNull()
    if (at === null) return
    const popup = page.context().waitForEvent('page')
    await page.mouse.click(at.x, at.y)
    const opened = await popup
    expect(opened.url()).toContain('example.com/spec')
    await opened.close()
    await settle(page)
    expect(await page.$(`${PROPERTIES}[data-showing="selection"]`), 'the press chose no task').toBeNull()
  } finally {
    await stage.close()
  }
})

/** @purity semi-pure-mutable */
async function tooltipLines(page: Page): Promise<string[] | null> {
  return page.evaluate((wanted: string) => {
    const tip = document.querySelector(wanted) as HTMLElement | null
    return tip === null ? null : tip.innerText.split('\n').map((line) => line.trim()).filter((line) => line !== '')
  }, TOOLTIP)
}

// Spec: IMPS-2031, EZ-2, S-124
for (const { figure, lines } of [
  { figure: 'task-1-hyperlink', lines: ['Basic design', TASK_ADDRESS] },
  { figure: `comment-${COMMENT}-hyperlink`, lines: [COMMENT_ADDRESS] },
]) test(`IMPS-2031: the mark's EZ-2 hint is the IC-171 words, then the title and the address (${figure})`, async () => {
  const stage = await openWith(need(), linkedDocument())
  try {
    const { page } = stage
    const at = await centerOf(page, `${CANVAS_SVG} [data-figure="${figure}"]`)
    expect(at).not.toBeNull()
    if (at === null) return
    await page.mouse.move(at.x, at.y)
    await page.waitForTimeout(S_124_MS / 2)
    expect(await tooltipLines(page), 'EZ-2: nothing before S-124').toBeNull()
    await expect.poll(() => tooltipLines(page), { timeout: 15_000 }).not.toBeNull()
    const shown = (await tooltipLines(page)) ?? []
    expect(IC_171_HINTS, 'the first line is the IC-171 words').toContain(shown[0])
    expect(shown.slice(1)).toEqual(lines)

    const placed = await page.$eval(TOOLTIP, (one) => one.getBoundingClientRect().top)
    await page.mouse.move(at.x + 1, at.y + 1)
    await settle(page)
    expect(await page.$eval(TOOLTIP, (one) => one.getBoundingClientRect().top), 'EZ-2: a move inside keeps it in place').toBe(placed)

    await page.mouse.move(at.x - 200, at.y + 200)
    await expect.poll(() => tooltipLines(page), { timeout: 10_000 }).toBeNull()
  } finally {
    await stage.close()
  }
})

// Spec: IMPS-2032
test('IMPS-2032: a comment box with an address carries the same mark on its top right', async () => {
  const stage = await openWith(need(), linkedDocument())
  try {
    const { page } = stage
    await answerTargets(page)
    const mark = await figureBox(page, `comment-${COMMENT}-hyperlink`)
    const body = await figureBox(page, `comment-${COMMENT}`)
    expect(mark).not.toBeNull()
    expect(body).not.toBeNull()
    if (mark === null || body === null) return
    expect(mark.x + mark.width / 2).toBeCloseTo(body.x + body.width, 0)
    expect(mark.y + mark.height / 2).toBeCloseTo(body.y, 0)
  } finally {
    await stage.close()
  }
})

// Why: the row's entry, not its wrapper, which carries the same row attribute.
const URL_ENTRY = `${PROPERTIES} [data-field-row="PR-51"][data-field-kind]`
const NOTIFICATION = '[data-manner]'

const GROUP_LINK = (index: number): string => `[data-group-id="${rowIdOf(index)}"] a[data-grs-hyperlink]`

// Spec: HF-21, MK-13, SCN-106
test('SCN-106: one press on a linked task group name opens it after the wait, a double click opens the name field instead', async () => {
  const stage = await openWith(need(), linkedDocument())
  try {
    const { page } = stage
    await answerTargets(page)
    const look = await page.$eval(GROUP_LINK(2), (one) => ({
      href: one.getAttribute('href'),
      underline: getComputedStyle(one).textDecorationLine,
    }))
    expect(look).toEqual({ href: GROUP_ADDRESS, underline: 'underline' })
    expect(await page.$(GROUP_LINK(1)), 'a task group with no address is no link').toBeNull()

    const at = await centerOf(page, GROUP_LINK(2))
    expect(at).not.toBeNull()
    if (at === null) return
    const single = await popupAfter(page, () => page.mouse.click(at.x, at.y), 900, 1)
    expect(single.length, 'one press opens the address after the wait').toBe(1)
    for (const extra of page.context().pages().slice(1)) await extra.close()

    const double = await popupAfter(page, () => page.mouse.dblclick(at.x, at.y), 900)
    expect(double, 'a double click opens no link').toEqual([])
    await page.waitForSelector(`${PROPERTIES}[data-showing="selection"]`, { timeout: 10_000 })
  } finally {
    await stage.close()
  }
})

// Spec: HF-21, S-208
for (const { name, dx, dy } of [
  { name: 'down', dx: 0, dy: 80 },
  { name: 'right', dx: 40, dy: 0 },
  { name: 'just past S-208', dx: 0, dy: S_208_PX + 2 },
]) test(`HF-21: a press on a linked task group name moved past S-208 opens no link (${name})`, async () => {
  const stage = await openWith(need(), linkedDocument())
  try {
    const { page } = stage
    await answerTargets(page)
    const at = await centerOf(page, GROUP_LINK(2))
    expect(at).not.toBeNull()
    if (at === null) return
    const opened = await popupAfter(page, async () => {
      await page.mouse.move(at.x, at.y)
      await page.mouse.down()
      await page.mouse.move(at.x + dx, at.y + dy, { steps: 8 })
      await page.mouse.up()
    }, 900)
    expect(opened, 'a press carried past S-208 is a drag, never the link').toEqual([])
  } finally {
    await stage.close()
  }
})

/** @purity non-pure */
async function openTaskOnePanel(page: Page): Promise<void> {
  const label = await figureBox(page, 'task-1-label')
  expect(label).not.toBeNull()
  if (label === null) return
  await page.mouse.dblclick(label.x + 4, label.y + label.height / 2)
  await page.waitForSelector(`${PROPERTIES}[data-showing="selection"]`)
  await settle(page)
}

/** @purity non-pure */
async function pasteLink(page: Page): Promise<void> {
  await page.click(URL_ENTRY)
  await page.evaluate((selector: string) => {
    const field = document.querySelector(selector) as HTMLInputElement
    const data = new DataTransfer()
    data.setData('text/html', '<meta charset="utf-8"><a href="https://example.com/page">Design   page</a>')
    data.setData('text/plain', 'https://example.com/page')
    field.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
  }, URL_ENTRY)
  await page.keyboard.press('Enter')
}

/** @purity non-pure */
async function taskOneLinkOf(page: Page): Promise<{ address: unknown; title: unknown }> {
  const doc = await readDocumentOf(page)
  const task = doc.scheduleData.tasks.find((one: { uid: number }) => one.uid === 1)
  return { address: task?.hyperlinkAddress, title: task?.hyperlink }
}

// Spec: PR-51, PR-52, CHN-9, JDG-3316
for (const { held, title } of [
  { held: undefined, title: 'Design page' },
  { held: 'Kept title', title: 'Kept title' },
]) test(`PR-51: a pasted page link fills the URL, and the title only while it is empty (${held ?? 'no title'})`, async () => {
  const stage = await openWith(need(), documentOf(4, (doc) => {
    if (held !== undefined) doc.scheduleData.tasks[0].hyperlink = held
  }))
  try {
    const { page } = stage
    await openTaskOnePanel(page)
    await pasteLink(page)
    await expect.poll(() => taskOneLinkOf(page), { timeout: 10_000 }).toEqual({ address: 'https://example.com/page', title })
  } finally {
    await stage.close()
  }
})

// Spec: SCN-107, PR-51, PR-52
test('SCN-107: a page link pasted into a URL field that holds an address replaces it and keeps the written title', async () => {
  const stage = await openWith(need(), documentOf(4, (doc) => {
    doc.scheduleData.tasks[0].hyperlinkAddress = 'https://example.com/old'
    doc.scheduleData.tasks[0].hyperlink = 'Kept title'
  }))
  try {
    const { page } = stage
    await openTaskOnePanel(page)
    await pasteLink(page)
    await expect.poll(() => taskOneLinkOf(page), { timeout: 10_000 }).toEqual({ address: 'https://example.com/page', title: 'Kept title' })
  } finally {
    await stage.close()
  }
})

// Spec: PR-51, IV-25, RS-97
test('RS-97: a running address typed into the URL row is not set', async () => {
  const stage = await openWith(need(), documentOf(4, () => undefined))
  try {
    const { page } = stage
    await openTaskOnePanel(page)
    const address = URL_ENTRY
    await page.click(address)
    await page.keyboard.type('javascript:alert(1)')
    await page.keyboard.press('Enter')
    await settle(page)
    await expect.poll(() => page.locator(NOTIFICATION).filter({ hasText: 'vbscript:' }).count(), { timeout: 10_000 }).toBeGreaterThan(0)
    const doc = await readDocumentOf(page)
    expect(doc.scheduleData.tasks.find((one: { uid: number }) => one.uid === 1)?.hyperlinkAddress).toBeUndefined()
  } finally {
    await stage.close()
  }
})

// Spec: RS-97, FR-038
const RS_97_WORDS = (JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as {
  reasons: { specTableRowId: string; text: { en: string }; nextStep: { en: string } }[]
}).reasons.find((one) => one.specTableRowId === 'RS-97')

// Spec: SCN-108, PR-51, IV-25, RS-97
test('SCN-108: a running address typed over a held address is not set, the held address stays and RS-97 tells why and what to use @UC-003.OK', async () => {
  const stage = await openWith(need(), documentOf(4, (doc) => {
    doc.scheduleData.tasks[0].hyperlinkAddress = TASK_ADDRESS
  }))
  try {
    const { page } = stage
    expect((await taskOneLinkOf(page)).address, 'premise: the task holds the address').toBe(TASK_ADDRESS)
    await openTaskOnePanel(page)
    await page.click(URL_ENTRY)
    await page.keyboard.press('Control+A')
    await page.keyboard.type('javascript:alert(1)')
    await page.keyboard.press('Enter')
    await settle(page)
    const told = page.locator(NOTIFICATION).filter({ hasText: RS_97_WORDS?.text.en ?? 'RS-97 has no words' })
    await expect.poll(() => told.count(), { timeout: 10_000 }).toBeGreaterThan(0)
    await expect(told.first(), 'RS-97 says to use an http or https hyperlink').toContainText(RS_97_WORDS?.nextStep.en ?? 'RS-97 has no next step')
    expect((await taskOneLinkOf(page)).address, 'the held address stays').toBe(TASK_ADDRESS)
  } finally {
    await stage.close()
  }
})
