// File: cr-987-modifier-keys.test: The key names and the modifier keys on a page that a Mac, Windows, Linux or unnamed computer opens, in Chromium and WebKit (SCN-890 to SCN-899).
import { existsSync, readFileSync } from 'node:fs'

import { chromium, expect, test, webkit, type Locator, type Page } from '@playwright/test'
import { HOST_STUB, VIEWPORT, drag, enableAgentApi, openThroughIc1, press, readDocument, savedFiles, settle } from '../use-case/uc-harness'
import { taskGroupsDocument } from './w3-t1-stage'

type Language = 'ja' | 'en'
// Why: the words every place showed before CR-987, as SCN-894 compares them.
const before = JSON.parse(readFileSync('tests/unit/cr-987-before.json', 'utf8')) as Readonly<
  Record<Language, { readonly assignments: Readonly<Record<string, string>>; readonly reset: string; readonly fixed: string }>
>
type Computer = 'Mac' | 'Windows' | 'Linux' | 'unnamed'
const LANGUAGES = ['ja', 'en'] as const
const HELP = '[data-role="Help Window"]'
const CANVAS = '[data-role="Schedule Canvas"]'
const COMMANDS = '[data-role="Header Commands"]'
const LIST = '[data-holiday-list]'
const WHEEL_PX = 120
const WHEEL_MARK = '{IC-102}'

// Why: the three readings of one computer agree, as a real host's do; WebKit has no userAgentData, so it answers by platform alone.
const HOST_OF: Readonly<Record<Computer, { readonly hint: string; readonly platform: string; readonly system: string }>> = {
  Mac: { hint: 'macOS', platform: 'MacIntel', system: 'Macintosh; Intel Mac OS X 10_15_7' },
  Windows: { hint: 'Windows', platform: 'Win32', system: 'Windows NT 10.0; Win64; x64' },
  Linux: { hint: 'Linux', platform: 'Linux x86_64', system: 'X11; Linux x86_64' },
  unnamed: { hint: '', platform: '', system: '' },
}

// Spec: IMPS-2420
// Why: each later reading answers another computer, so a second place that reads it, or a later reading, changes the page.
async function openPage(page: Page, computer: Computer, language: Language, isHinted: boolean): Promise<void> {
  await page.addInitScript(HOST_STUB)
  await page.addInitScript(
    ({ host, language, isHinted }) => {
      localStorage.setItem('grs.screenLanguage', language)
      let reads = 0
      const answer = (value: string) => () => {
        reads += value === '' ? 0 : 1
        return reads > 1 ? 'another computer' : value
      }
      Object.defineProperties(navigator, {
        platform: { get: answer(host.platform) },
        userAgent: { value: `Mozilla/5.0 (${host.system})` },
        userAgentData: { value: isHinted ? Object.defineProperty({}, 'platform', { get: answer(host.hint) }) : undefined },
      })
      Object.defineProperty(window, 'computerReads', { get: () => reads })
    },
    { host: HOST_OF[computer], language, isHinted },
  )
  await page.goto('/')
  await page.waitForSelector(CANVAS)
  await settle(page)
}

/** @purity pure */
const namedOn = (computer: Computer, words: string): string =>
  computer === 'Mac' ? words.replaceAll('Ctrl+F5', 'Cmd+Shift+R').replaceAll('Ctrl', 'Cmd').replaceAll('Alt', 'Option') : words

async function expectHelp(page: Page, language: Language, computer: Computer): Promise<void> {
  await press(page, 'IC-22')
  const help = page.locator(HELP)
  await expect(help).toBeVisible()
  for (const [row, recorded] of Object.entries(before[language].assignments)) {
    const cell = help.locator(`[data-row="${row}"] > span:last-child`)
    const expected = namedOn(computer, recorded)
    expect(await cell.textContent(), row).toBe(expected.replace(WHEEL_MARK, ''))
    await expect(cell.locator('svg')).toHaveCount(expected.includes(WHEEL_MARK) ? 1 : 0)
  }
  expect(await help.innerText()).not.toMatch(computer === 'Mac' ? /\b(?:Ctrl|Alt)\b/ : /\b(?:Cmd|Option)\b/)
  await press(page, 'IC-52', HELP)
}

async function expectTooltips(page: Page, language: Language, computer: Computer): Promise<void> {
  for (const [row, recorded] of Object.entries(before[language].assignments)) {
    if (!row.startsWith('IC-')) continue
    const icon = page.locator(`[data-icon="${row}"]`).first()
    if (row === 'IC-44' && !(await icon.isVisible())) await press(page, 'IC-7')
    await page.mouse.move(1, VIEWPORT.height / 2)
    await icon.hover()
    const hint = page.locator('[data-role="Tooltip"] [role="tooltip"]').first()
    await expect(hint, row).toContainText(namedOn(computer, recorded).replace(WHEEL_MARK, ''))
  }
}

async function expectReset(page: Page, language: Language, computer: Computer): Promise<void> {
  if (!(await page.locator('[data-showing="documentSettings"]').isVisible())) await press(page, 'IC-17')
  await press(page, 'IC-139')
  const question = page.locator('[data-role="Confirmation Message"]')
  await expect(question).toContainText(namedOn(computer, before[language].reset))
  await question.locator('[data-confirmation-answer="cancel"]').click()
  await settle(page)
}

async function expectFix(page: Page, language: Language, computer: Computer): Promise<void> {
  const schedule = JSON.parse(taskGroupsDocument({ rows: 2, parentTaskOf: { 2: 1 } }))
  schedule.scheduleData.project.statusDate = '2026-02-20T00:00:00'
  schedule.scheduleData.tasks[1].start = schedule.scheduleData.tasks[0].start
  await openThroughIc1(page, 'one-parent.json', JSON.stringify(schedule))
  await press(page, 'IC-107')
  await press(page, 'IC-155')
  await expect(page.locator('[data-role="Delay Fix Proposals"] input[type="checkbox"]:checked:not([data-search-shown-all])')).toHaveCount(1)
  await press(page, 'IC-157')
  await expect(page.locator('[data-role="Delay Fix Telling"]')).toHaveText(namedOn(computer, before[language].fixed))
}

async function turnWheel(page: Page, target: Locator, deltaY: number, keys: readonly string[]): Promise<void> {
  const box = await target.boundingBox()
  if (!box) throw new Error('the wheel has nothing to turn over')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  for (const key of keys) await page.keyboard.down(key)
  // Why: a browser also scrolls sideways by itself on Shift and the wheel, so only a stopped default shows that GRS answered.
  await page.evaluate(() => window.addEventListener('wheel', (event) => Reflect.set(window, 'lastWheel', event), { capture: true, once: true }))
  await page.mouse.wheel(0, deltaY)
  await settle(page)
  expect(await page.evaluate(() => (Reflect.get(window, 'lastWheel') as WheelEvent | undefined)?.defaultPrevented)).toBe(true)
  for (const key of keys) await page.keyboard.up(key)
}

const scrolledPx = (target: Locator): Promise<number> => target.evaluate((element) => element.scrollLeft)
const drawingOf = (page: Page): Promise<string> => page.locator(`${CANVAS} svg`).first().innerHTML()

for (const engine of [chromium, webkit]) {
  const isHinted = engine === chromium
  const onEngine = test.extend<{ screen: Page }>({
    screen: async ({ baseURL }, use) => {
      if (!baseURL) throw new Error('Missing dev server URL')
      const browser = await engine.launch({ headless: true })
      try {
        await use(await browser.newPage({ baseURL, viewport: VIEWPORT }))
      } finally {
        await browser.close()
      }
    },
  })

  onEngine.describe(engine.name(), () => {
    onEngine.skip(!existsSync(engine.executablePath()), `${engine.name()} is not installed here: ${engine.executablePath()}`)

    for (const language of LANGUAGES) {
      // Spec: UC-018, FR-036, FR-038, IMPS-2420, IMPS-2421
      onEngine(`SCN-890 the help of a Mac names Cmd and Option in ${language}`, async ({ screen }) => {
        await openPage(screen, 'Mac', language, isHinted)
        await expectHelp(screen, language, 'Mac')
        expect(await screen.evaluate(() => Reflect.get(window, 'computerReads'))).toBe(1)
      })

      // Spec: UC-018, FR-036, FR-038, FR-092, EZ-2, IMPS-2421
      onEngine(`SCN-891 the icon tooltips of a Mac name the same keys as the help in ${language}`, async ({ screen }) => {
        await openPage(screen, 'Mac', language, isHinted)
        await expectTooltips(screen, language, 'Mac')
      })

      // Spec: UC-018, FR-153, FR-038, QN-11, IMPS-2422
      onEngine(`SCN-892 the reset question of a Mac names Cmd+Shift+R in ${language}`, async ({ screen }) => {
        await openPage(screen, 'Mac', language, isHinted)
        await expectReset(screen, language, 'Mac')
      })

      // Spec: UC-015, FR-134, FR-038, RW-17, IMPS-2421
      onEngine(`SCN-893 the telling of the fixes names Cmd+S on a Mac in ${language}`, async ({ screen }) => {
        await openPage(screen, 'Mac', language, isHinted)
        await expectFix(screen, language, 'Mac')
      })

      for (const computer of ['Windows', 'Linux'] as const) {
        // Spec: UC-018, FR-036, FR-038, FR-092, FR-134, FR-153, IMPS-2421, IMPS-2422
        onEngine(`SCN-894 ${computer} keeps every word recorded before CR-987 in ${language}`, async ({ screen }) => {
          await openPage(screen, computer, language, isHinted)
          await expectHelp(screen, language, computer)
          await expectTooltips(screen, language, computer)
          await expectReset(screen, language, computer)
          await expectFix(screen, language, computer)
        })
      }
    }

    // Spec: UC-018, FR-038, IMPS-2420
    onEngine('SCN-899 a browser that names no computer writes Ctrl and Alt', async ({ screen }) => {
      await openPage(screen, 'unnamed', 'en', isHinted)
      await expectHelp(screen, 'en', 'unnamed')
    })

    for (const key of ['Meta', 'Control']) {
      // Spec: UC-011, FR-016, FR-060, FR-070, SK-11, SK-24, IMPS-2424
      onEngine(`SCN-895 a Mac saves over the opened file and searches with ${key}`, async ({ screen }) => {
        await openPage(screen, 'Mac', 'en', isHinted)
        await openThroughIc1(screen, 'opened.json', taskGroupsDocument({ rows: 2 }))
        const savedBefore = (await savedFiles(screen)).length
        await screen.keyboard.press(`${key}+s`)
        await expect.poll(async () => (await savedFiles(screen)).length).toBe(savedBefore + 1)
        expect((await savedFiles(screen)).at(-1)?.name).toBe('opened.json')
        await settle(screen)
        await screen.keyboard.press(`${key}+f`)
        await expect(screen.locator('[data-role="Search Window"]')).toBeVisible()
        await expect(screen.locator('[data-role="Search Window"] input:focus')).toHaveCount(1)
      })

      // Spec: UC-007, FR-016, MK-2, IMPS-2424
      onEngine(`SCN-896 ${key} and the wheel zoom both axes on a Mac`, async ({ screen }) => {
        await openPage(screen, 'Mac', 'en', isHinted)
        await enableAgentApi(screen)
        await openThroughIc1(screen, 'zoom.json', taskGroupsDocument({ rows: 5, settings: { dayWidthPx: 20, verticalZoom: { ratio: 1 } } }))
        const opened = (await readDocument(screen)).documentSettings
        await turnWheel(screen, screen.locator(CANVAS), -WHEEL_PX, [key])
        await expect.poll(async () => (await readDocument(screen)).documentSettings.dayWidthPx).toBeGreaterThan(opened.dayWidthPx)
        expect((await readDocument(screen)).documentSettings.verticalZoom.ratio).toBeGreaterThan(opened.verticalZoom.ratio)
      })

      // Spec: UC-007, FR-016, FR-051, MK-5, IMPS-2093, IMPS-2424
      onEngine(`SCN-897 ${key}, Shift and the wheel send the header commands sideways on a Mac`, async ({ screen }) => {
        await screen.setViewportSize({ width: 760, height: VIEWPORT.height })
        await openPage(screen, 'Mac', 'en', isHinted)
        const commands = screen.locator(COMMANDS)
        await commands.evaluate((element) => (element.scrollLeft = 0))
        const drawn = await drawingOf(screen)
        await turnWheel(screen, commands, WHEEL_PX, [key, 'Shift'])
        await expect.poll(() => scrolledPx(commands)).toBeGreaterThan(0)
        expect(await drawingOf(screen)).toBe(drawn)
      })

      // Spec: UC-007, FR-016, FR-088, MK-5, RR-3, IMPS-2424
      onEngine(`SCN-898 ${key}, Shift and the wheel send the holiday list alone sideways on a Mac`, async ({ screen }) => {
        await openPage(screen, 'Mac', 'en', isHinted)
        await press(screen, 'IC-132')
        const box = await screen.locator('[data-role="Holiday Settings"]').boundingBox()
        if (!box) throw new Error('Holiday Settings did not open')
        const edge = { x: box.x + box.width - 2, y: box.y + box.height / 2 }
        await drag(screen, edge, { ...edge, x: edge.x - 350 })
        const list = screen.locator(LIST)
        const drawn = await drawingOf(screen)
        await turnWheel(screen, list, WHEEL_PX, [key, 'Shift'])
        await expect.poll(() => scrolledPx(list)).toBeGreaterThan(0)
        expect(await drawingOf(screen)).toBe(drawn)
      })
    }
  })
}
