// File: cr-722-the-eyes-the-red-and-the-resource-list-on-the-shipped-build.test: CR-722 on the shipped build: the Resource List window, each eye IC-143, the product drawn, the red (TV-12), the bar (TV-11), closing (TV-8), the jump (SJ-0) and AM-26 / AM-27.

import { expect, test, type Browser, type Page } from '@playwright/test'
import { readRepoFile } from '../spec-files'
import { join } from 'node:path'
import { bare, specTable, unbroken } from '../contract/spec-table'
import { validateDocument } from '../fixtures/grs-document'
import { grsJsonFileOf, heldDocumentOf } from '../fixtures/grs-json-file-document'
import { CLEARING_UP_MS, launchReferenceBrowser, readSettledDrawnSvg } from './live-app'
import { keyOf, openDocument, openStage, pressEntrance, saveDocument, settle, type Stage } from './cr-570-tree-state-stage'
import { rowOf } from './sws-case'

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

const TV_12_RED =
  '`GRS` は、日程抽出している表の `IC-143` と、表を開く起動アイコン（検索ウィンドウは `IC-117`、遅延診断レポートは `IC-107`、担当リストはコマンドパレットの `IC-62`）を、`FR-029` の 表 T-237 の `EN-8` で描くこと。'
const TV_12_NOT_RED = '`GRS` は、日程抽出していない表の入口を赤くしないこと。'
const FR_099_NOT_SAVED = '`GRS` は、担当リストのウィンドウの状態（出ているか・位置・大きさ・語・列の幅・選択）を文書に保存しないこと'
const FR_099_SAVED = '`IMPS-282` —— 保存する側の値は `FR-151` が持つ。担当リストの表の値は 表 T-203 の `S-637` である。'
const EN_8_ROW = 'その入口の表で日程抽出している（`FR-151` の 表 T-353 の `TV-12` —— その表の `IC-143` と起動アイコン）'
// Spec: IMPS-1119
const EN_TOP_WINS = '1 つの入口に 表 T-237 の行が 2 つ同時に当たるとき、`GRS` は 表 T-237 で上に並ぶ行を勝たせること。'
const SJ_0_ONLY_THAT_ROW = '`GRS` は、日程抽出していて飛ぶ先のタスクを「表示」としない検索の表とレポートの表で、飛ぶ先のタスクの行だけを「表示」にすること（チェックを入れる）。担当リストの表が飛ぶ先のタスクを「表示」としない間、描いていないタスクへ飛ぶとき、`GRS` は、担当リストの表の日程抽出を解除すること。`GRS` は、`SJ-0` の「表示」と解除を、`SJ-2` 以降より先に行うこと。'
const SJ_0_KEEPS_HIDE = '描いていないタスクへ飛ぶとき、`GRS` は、担当の行の表示の列の値を変えないこと。'
const TV_8_CLOSE = '表の `IC-143` をもう一度押したとき・表のウィンドウを閉じたとき（検索ウィンドウは 表 T-330 の `SV-14`、遅延診断レポートの窓は 表 T-346 の `RW-1`、担当リストのウィンドウは 表 T-370 の `RO-1`）、`GRS` は、表の日程抽出を解除すること。'

const CLAUSES = [TV_12_RED, TV_12_NOT_RED, FR_099_NOT_SAVED, FR_099_SAVED, EN_TOP_WINS, SJ_0_ONLY_THAT_ROW, SJ_0_KEEPS_HIDE, TV_8_CLOSE]

test.describe('CR-722 the manuscript these cases are driven by', () => {
  for (const clause of CLAUSES) {
    test(`01-04 still says: ${clause.slice(-40)}`, () => {
      expect(REQUIREMENTS).toContain(clause)
    })
  }
  test('T-237 leads with EN-8, above EN-5', () => {
    const t237 = specTable('T-237')
    expect(t237.rows[0]?.id).toBe('EN-8')
    expect(unbroken(rowOf(t237, 'EN-8').cells[0] ?? '')).toBe(EN_8_ROW)
    expect(t237.rows.findIndex((one) => one.id === 'EN-8')).toBeLessThan(t237.rows.findIndex((one) => one.id === 'EN-5'))
  })
})

const roleOf = (id: string): string => `[data-role="${bare(rowOf(specTable('T-103'), id).cells[0] ?? '')}"]`
const PANEL = roleOf('U-64')
const RESOURCE_LIST = roleOf('U-49')
const BAND = roleOf('U-67')
const ICON = (id: string): string => rowOf(specTable('T-109'), id).id
const EYE = ICON('IC-143')
const OPEN_RESOURCE_LIST = ICON('IC-62')
const OPEN_SEARCH_ICON = ICON('IC-117')
const DIAGNOSE = ICON('IC-107')
const MINIMIZE = ICON('IC-129')
const CLOSE = ICON('IC-52')
const SELECT_ALL = ICON('IC-63')
const OPEN_SEARCH = keyOf('SK-24')

// Spec: S-543, S-544
const colorOf = (id: string, theme: '明るいテーマ' | '暗いテーマ'): string => {
  const hex = /#([0-9a-f]{6})/i.exec(rowOf(specTable('T-236'), id).by[theme] ?? '')?.[1] ?? ''
  const at = (from: number): number => parseInt(hex.slice(from, from + 2), 16)
  return `rgb(${String(at(0))}, ${String(at(2))}, ${String(at(4))})`
}
const RED_LIGHT = colorOf('S-543', '明るいテーマ')
const RED_DARK = colorOf('S-543', '暗いテーマ')
const GLYPH_DARK = colorOf('S-544', '暗いテーマ')

type Words = Record<'ja' | 'en', string>
const WORDS = JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as Record<
  string,
  readonly { readonly part?: string; readonly specTableRowId?: string; readonly name?: string; readonly text?: Words; readonly heading?: Words }[]
>
const wordOf = (group: string, key: string): Words => {
  const found = (WORDS[group] ?? []).find((one) => one.part === key || one.specTableRowId === key || one.name === key)
  const words = found?.text ?? found?.heading
  if (words === undefined) throw new Error(`the dictionary has no ${group}/${key}`)
  return words
}

const TEMPLATE = heldDocumentOf(JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
)) as { $schema: string; grsJsonVersion: string; scheduleData: Record<string, any>; documentSettings: Record<string, unknown>; documentStamp: unknown }

// Why: beta reads T00:00:00 as the end of the day before (JDG-3342), so a day runs from its 08:00 to its 17:00.
const day = (dayOfMonth: number, time = '08:00:00'): string => `2026-01-${String(dayOfMonth).padStart(2, '0')}T${time}`
const CLEAR_OF_THE_PALETTE = '2025-12-20'
const TASK_GROUP = '5c000000-0000-4000-8000-000000007220'
const ALPHA = 1
const BRAVO = 2
const CHARLIE = 3
const DELTA = 4
const ECHO = 5
const ALL = [ALPHA, BRAVO, CHARLIE, DELTA, ECHO]
const NAMES: Readonly<Record<number, string>> = { [ALPHA]: 'Alpha', [BRAVO]: 'Bravo', [CHARLIE]: 'Charlie', [DELTA]: 'Delta', [ECHO]: 'Echo' }
const SATO = 'Sato Hanako'
const TANAKA = 'Tanaka Jiro'
const THEME = { type: 'theme' }

const taskRow = (uid: number, from: number, to: number): Record<string, unknown> => ({
  uid,
  name: NAMES[uid],
  start: day(from),
  finish: day(to, '17:00:00'),
  milestone: false,
  siblingIndex: uid - 1,
  grs: {
    style: { taskShape: 'rectangle', fill: { color: THEME, opacityPercent: 100 }, stroke: { color: THEME, opacityPercent: 100, widthPx: 1 } },
    taskGroupId: TASK_GROUP,
  },
})

// Why: Sato carries Alpha and Charlie, Tanaka Bravo and Delta, and Echo has nobody (the (Unassigned) row holds one task).
/** @purity pure */
function fixture(): string {
  const tasks = [taskRow(ALPHA, 5, 9), taskRow(BRAVO, 6, 8), taskRow(CHARLIE, 12, 14), taskRow(DELTA, 13, 16), taskRow(ECHO, 15, 17)]
  const pairs = [
    [ALPHA, 2001],
    [BRAVO, 2002],
    [CHARLIE, 2001],
    [DELTA, 2002],
  ]
  const built = {
    '$schema': TEMPLATE['$schema'],
    grsJsonVersion: TEMPLATE.grsJsonVersion,
    documentStamp: TEMPLATE.documentStamp,
    documentSettings: {
      ...TEMPLATE.documentSettings,
      dayWidthPx: 22.5,
      scrollPosition: { type: 'fixed', leftEdgeDay: CLEAR_OF_THE_PALETTE, leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: TASK_GROUP, topEdgeTaskGroupOffsetPercent: 0 },
    },
    scheduleData: {
      scheduleDataTimeZone: TEMPLATE.scheduleData['scheduleDataTimeZone'],
      sourceFormat: 'grs',
      highestIssuedUid: 3000,
      project: { ...TEMPLATE.scheduleData['project'], statusDate: '2026-01-20T17:00:00' },
      calendars: TEMPLATE.scheduleData['calendars'],
      tasks,
      resources: [
        { uid: 2001, name: SATO, type: 1, isCostResource: false },
        { uid: 2002, name: TANAKA, type: 1, isCostResource: false },
      ],
      assignments: pairs.map(([taskUid, resourceUid], at) => ({ uid: 2101 + at, taskUid, resourceUid })),
      taskGroups: [{ id: TASK_GROUP, name: 'Row', siblingIndex: 0, style: { color: THEME } }],
    },
  }
  const checked = validateDocument(grsJsonFileOf(built))
  expect(checked.errors, 'the fixture is a document the schema accepts').toEqual([])
  return JSON.stringify(grsJsonFileOf(built))
}

interface Shown {
  readonly drawnTaskUids: readonly number[] | null
  readonly filteringTables: readonly string[]
}

// Spec: AM-26
/** @purity semi-pure-mutable */
async function readShown(page: Page): Promise<Shown> {
  const shown = await page.evaluate(() => {
    const api = (window as unknown as { grSchedulerAgentApi: { readDrawnTasks(): { drawnTaskUids?: readonly number[]; filteringTableWindows: readonly string[] } } }).grSchedulerAgentApi
    // Why: beta AV-8 omits drawnTaskUids while no table narrows and names the table windows (T-353).
    const drawn = api.readDrawnTasks()
    return { drawnTaskUids: drawn.drawnTaskUids ?? null, filteringTables: drawn.filteringTableWindows }
  })
  return { drawnTaskUids: shown.drawnTaskUids === null ? null : [...shown.drawnTaskUids].sort((a, b) => a - b), filteringTables: [...shown.filteringTables] }
}

// Spec: AM-27
/** @purity non-pure */
async function showOnly(page: Page, taskUids: readonly number[] | null): Promise<void> {
  await page.evaluate((asked: readonly number[] | null) => {
    const api = (window as unknown as { grSchedulerAgentApi: { showOnlyTasks(taskUids: readonly number[] | null): unknown } }).grSchedulerAgentApi
    api.showOnlyTasks(asked)
  }, taskUids)
  await settle(page)
}

/** @purity semi-pure-mutable */
async function drawnTaskUids(page: Page): Promise<number[]> {
  const keys = await page.evaluate(() => Array.from(document.querySelectorAll('[data-figure^="task-"]')).map((one) => one.getAttribute('data-figure') ?? ''))
  return [...new Set(keys.map((key) => Number(/^task-(\d+)-/.exec(key)?.[1] ?? NaN)).filter((uid) => Number.isInteger(uid)))].sort((a, b) => a - b)
}

/** @purity non-pure */
async function press(page: Page, selector: string): Promise<void> {
  const box = await page.evaluate((wanted: string) => {
    const r = document.querySelector(wanted)?.getBoundingClientRect()
    return r === undefined ? null : { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  }, selector)
  if (box === null) throw new Error(`${selector} is not on the screen`)
  await page.mouse.move(box.x, box.y)
  await page.mouse.down()
  await page.mouse.up()
  await settle(page)
}

/** @purity semi-pure-mutable */
async function textOf(page: Page, selector: string): Promise<string | null> {
  return page.evaluate((wanted: string) => document.querySelector(wanted)?.textContent ?? null, selector)
}

// Why: the spec says the box is filled and the glyph drawn, not which element carries which; every color in the entrance is read.
/** @purity semi-pure-mutable */
async function paintsOf(page: Page, selector: string): Promise<{ readonly fills: readonly string[]; readonly inks: readonly string[] }> {
  return page.evaluate((wanted: string) => {
    const top = document.querySelector(wanted)
    if (top === null) return { fills: [], inks: [] }
    const all = [top, ...Array.from(top.querySelectorAll('*'))]
    const fills = all.flatMap((one) => [getComputedStyle(one).backgroundColor, getComputedStyle(one).fill])
    const inks = all.flatMap((one) => [getComputedStyle(one).color, getComputedStyle(one).fill, getComputedStyle(one).stroke])
    return { fills, inks }
  }, selector)
}

const isRed = async (page: Page, selector: string, red: string = RED_LIGHT): Promise<boolean> => (await paintsOf(page, selector)).fills.includes(red)

// Why: every row starts unchecked (TV-2, CR-798); the word narrows the list (SV-4), the heading box then checks every listed row (SQ-10).
/** @purity non-pure */
async function checkListedIn(page: Page, window: string, word: string): Promise<void> {
  await press(page, `${window} input`)
  await page.keyboard.press('Control+a')
  await page.keyboard.type(word)
  await settle(page)
  await press(page, `${window} [data-search-shown-all]`)
  await press(page, `${window} input`)
  await page.keyboard.press('Control+a')
  await page.keyboard.press('Backspace')
  await settle(page)
}

// Why: once any row is checked the heading box clears every row (SQ-10, CR-801), so a second word is checked row by row.
/** @purity non-pure */
async function checkRowIn(page: Page, window: string, word: string): Promise<void> {
  await press(page, `${window} input`)
  await page.keyboard.press('Control+a')
  await page.keyboard.type(word)
  await settle(page)
  await press(page, `${window} [data-visibility-key]`)
  await press(page, `${window} input`)
  await page.keyboard.press('Control+a')
  await page.keyboard.press('Backspace')
  await settle(page)
}

/** @purity non-pure */
async function openSearch(page: Page): Promise<void> {
  await page.keyboard.press(OPEN_SEARCH)
  await settle(page)
}

/** @purity non-pure */
async function openResourceList(page: Page): Promise<void> {
  expect(await pressEntrance(page, OPEN_RESOURCE_LIST), 'IC-62 is on the screen').toBe(true)
  await expect(page.locator(RESOURCE_LIST)).toBeVisible()
}

/** @purity semi-pure-mutable */
async function columnTexts(page: Page, window: string, column: string): Promise<string[]> {
  return page.evaluate(
    (asked: { window: string; column: string }) => {
      const headings = Array.from(document.querySelectorAll(`${asked.window} thead th`)).map((one) => one.getAttribute('data-column'))
      const at = headings.indexOf(asked.column)
      const lines = Array.from(document.querySelectorAll(`${asked.window} tbody tr`))
      const rows = [...new Set(lines.map((one) => one.getAttribute('data-row-at')))].map((rowAt) =>
        lines.filter((one) => one.getAttribute('data-row-at') === rowAt).flatMap((one) => Array.from(one.children)))
      return rows.map((row) => (row[at]?.textContent ?? '').trim())
    },
    { window, column },
  )
}

let browser: Browser | null = null

test.beforeAll(async () => {
  browser = await launchReferenceBrowser()
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

/** @purity non-pure */
async function opened(scheme: 'light' | 'dark' = 'light'): Promise<Stage> {
  if (browser === null) throw new Error('no browser')
  const stage = await openStage(browser)
  if (scheme === 'dark') {
    await stage.page.emulateMedia({ colorScheme: 'dark' })
    await stage.page.reload()
    await readSettledDrawnSvg(stage.page)
  }
  await openDocument(stage.page, 'cr-722.json', fixture())
  return stage
}

const sentencesOf = (names: readonly string[], total: number, shown: number): readonly string[] =>
  (['ja', 'en'] as const).map((language) =>
    wordOf('searchWindow', 'scheduleFilterBar')
      [language].replace('{tables}', names.map((name) => wordOf('surfaces', name)[language]).join(wordOf('searchWindow', 'tableNameSeparator')[language]))
      .replace('{total}', String(total))
      .replace('{shown}', String(shown)),
  )

test.describe('CR-722 / FR-151 T-353 / FR-099 T-370 on the shipped build', () => {
  test.setTimeout(180_000)

  // Spec: IMPS-268
  test('FR-099 (MUST): IC-62 opens the Resource List as a table window with the T-371 columns and the (Unassigned) row last', async () => {
    const stage = await opened()
    try {
      const { page } = stage
      await openResourceList(page)
      for (const icon of ['IC-153', 'IC-143', 'IC-127', 'IC-129', 'IC-130', 'IC-52']) {
        expect(await page.locator(`${RESOURCE_LIST} [data-icon="${ICON(icon)}"]`).count(), `RO-2: the title bar carries ${icon}`).toBeGreaterThan(0)
      }
      const headings = await page.evaluate((window: string) => Array.from(document.querySelectorAll(`${window} thead th`)).map((one) => one.getAttribute('data-column')), RESOURCE_LIST)
      expect(headings).toEqual(specTable('T-371').rows.map((one) => one.id))
      const names = await columnTexts(page, RESOURCE_LIST, 'RQ-2')
      expect(names).toEqual([SATO, TANAKA, expect.stringMatching(/./)])
      expect([wordOf('resourceList', 'unassigned').ja, wordOf('resourceList', 'unassigned').en]).toContain(names[2])
      expect(await columnTexts(page, RESOURCE_LIST, 'RQ-4'), 'RQ-4: two tasks each, one with nobody').toEqual(['2', '2', '1'])
      expect((await columnTexts(page, RESOURCE_LIST, 'RQ-5'))[2], 'RQ-5 of (Unassigned) is Echo').toContain(NAMES[ECHO])
      await press(page, `${RESOURCE_LIST} [data-icon="${SELECT_ALL}"]`)
      const marks = await page.evaluate(
        (window: string) => {
          const lines = Array.from(document.querySelectorAll(`${window} tbody tr`))
          const rowsAt = [...new Set(lines.map((one) => one.getAttribute('data-row-at')))]
          return rowsAt.map((rowAt) => lines.filter((one) => one.getAttribute('data-row-at') === rowAt).reduce((sum, one) => sum + one.querySelectorAll('[data-icon="IC-67"], [data-icon="IC-68"]').length, 0))
        },
        RESOURCE_LIST,
      )
      expect(marks, 'RO-5: the (Unassigned) row has an empty RQ-3 and IC-63 does not choose it').toEqual([1, 1, 0])
    } finally {
      await stage.close()
    }
  })

  test(`FR-099 (MUST NOT): ${FR_099_NOT_SAVED.slice(-30)} -- only the Resource List's checked rows and eye are saved (${FR_099_SAVED.slice(-24)})`, async () => {
    const stage = await opened()
    try {
      const { page } = stage
      const before = JSON.parse(await saveDocument(page)) as Record<string, unknown>
      await openResourceList(page)
      await checkListedIn(page, RESOURCE_LIST, TANAKA)
      await press(page, `${RESOURCE_LIST} [data-icon="${EYE}"]`)
      expect((await readShown(page)).filteringTables, 'premise: the eye is on').toEqual(['resourceListWindow'])
      const during = JSON.parse(await saveDocument(page)) as Record<string, unknown>
      expect(during['scheduleData']).toEqual(before['scheduleData'])
      const settingsOf = (saved: Record<string, unknown>): Record<string, unknown> => saved['documentSettings'] as Record<string, unknown>
      expect(settingsOf(during)['tableWindows']).toMatchObject({ resourceListWindow: { isScheduleFilteredByChecks: true, checkedResourceUids: [2002] } })
      expect({ ...settingsOf(during), tableWindows: null }, 'S-546: nothing else of the window is saved').toEqual({ ...settingsOf(before), tableWindows: null })
      expect(JSON.stringify(during)).not.toMatch(/Resource List|hiddenKeys|"visibility"/i)
    } finally {
      await stage.close()
    }
  })

  test(`TV-12 (MUST): ${TV_12_RED.slice(-30)} -- the search eye and IC-117 turn red, nothing else does`, async () => {
    const stage = await opened()
    try {
      const { page } = stage
      await openSearch(page)
      expect(await isRed(page, `[data-icon="${OPEN_SEARCH_ICON}"]`), 'not red before the eye').toBe(false)
      await checkListedIn(page, PANEL, SATO)
      await press(page, `${PANEL} [data-icon="${EYE}"]`)
      expect(await readShown(page)).toEqual({ drawnTaskUids: [ALPHA, CHARLIE], filteringTables: ['searchWindow'] })
      expect(await drawnTaskUids(page)).toEqual([ALPHA, CHARLIE])
      expect(await isRed(page, `${PANEL} [data-icon="${EYE}"]`), 'EN-8 on the eye').toBe(true)
      expect(await isRed(page, `[data-icon="${OPEN_SEARCH_ICON}"]`), 'EN-8 above EN-5 on IC-117').toBe(true)
      expect(await isRed(page, `[data-icon="${DIAGNOSE}"]`), TV_12_NOT_RED).toBe(false)
      expect(await isRed(page, `[data-icon="${OPEN_RESOURCE_LIST}"]`), TV_12_NOT_RED).toBe(false)
    } finally {
      await stage.close()
    }
  })

  test(`TV-12 (MUST NOT): ${TV_12_NOT_RED.slice(-30)} -- the Resource List eye reddens IC-62 and leaves IC-117 as it was; dark theme`, async () => {
    const stage = await opened('dark')
    try {
      const { page } = stage
      await openSearch(page)
      await openResourceList(page)
      await checkListedIn(page, RESOURCE_LIST, SATO)
      await press(page, `${RESOURCE_LIST} [data-icon="${EYE}"]`)
      expect(await readShown(page)).toEqual({ drawnTaskUids: [ALPHA, CHARLIE], filteringTables: ['resourceListWindow'] })
      expect(await isRed(page, `[data-icon="${OPEN_RESOURCE_LIST}"]`, RED_DARK), 'EN-8 on IC-62').toBe(true)
      expect((await paintsOf(page, `${RESOURCE_LIST} [data-icon="${EYE}"]`)).inks, 'S-544: the glyph is drawn in white').toContain(GLYPH_DARK)
      expect(await isRed(page, `[data-icon="${OPEN_SEARCH_ICON}"]`, RED_DARK), TV_12_NOT_RED).toBe(false)
      expect(await isRed(page, `${PANEL} [data-icon="${EYE}"]`, RED_DARK), TV_12_NOT_RED).toBe(false)
    } finally {
      await stage.close()
    }
  })

  test('TV-11: the Schedule Filter Bar names the tables that are on, counts N and M, and its word entrance turns every eye off', async () => {
    const stage = await opened()
    try {
      const { page } = stage
      expect(await textOf(page, BAND), 'no bar before an eye').toBeNull()
      await openSearch(page)
      await checkListedIn(page, PANEL, NAMES[DELTA] ?? '')
      await checkRowIn(page, PANEL, NAMES[ECHO] ?? '')
      await press(page, `${PANEL} [data-icon="${EYE}"]`)
      const one = (await textOf(page, BAND)) ?? ''
      expect(sentencesOf(['Search Window'], ALL.length, 2).some((sentence) => one.includes(sentence)), `the bar reads ${one}`).toBe(true)
      await openResourceList(page)
      await checkListedIn(page, RESOURCE_LIST, TANAKA)
      await press(page, `${RESOURCE_LIST} [data-icon="${EYE}"]`)
      expect(await readShown(page)).toEqual({ drawnTaskUids: [DELTA], filteringTables: ['searchWindow', 'resourceListWindow'] })
      const two = (await textOf(page, BAND)) ?? ''
      expect(sentencesOf(['Search Window', 'Resource List'], ALL.length, 1).some((sentence) => two.includes(sentence)), `the bar reads ${two}`).toBe(true)
      const off = wordOf('searchWindow', 'scheduleFilterOff')
      await page.locator(BAND).getByText(new RegExp(`^(${off.ja}|${off.en})$`)).click()
      await settle(page)
      expect(await readShown(page)).toEqual({ drawnTaskUids: null, filteringTables: [] })
      expect(await textOf(page, BAND)).toBeNull()
      expect(await drawnTaskUids(page)).toEqual(ALL)
      expect(await isRed(page, `[data-icon="${OPEN_SEARCH_ICON}"]`)).toBe(false)
      expect(await isRed(page, `[data-icon="${OPEN_RESOURCE_LIST}"]`)).toBe(false)
    } finally {
      await stage.close()
    }
  })

  test(`TV-8: ${TV_8_CLOSE.slice(0, 20)} -- minimizing keeps the Resource List eye, closing drops it, reopening keeps the checked rows`, async () => {
    const stage = await opened()
    try {
      const { page } = stage
      await openResourceList(page)
      await press(page, `${RESOURCE_LIST} [data-icon="${EYE}"]`)
      expect(await readShown(page), 'TV-5: with no row checked the eye does not turn on').toEqual({ drawnTaskUids: null, filteringTables: [] })
      await checkListedIn(page, RESOURCE_LIST, SATO)
      await press(page, `${RESOURCE_LIST} [data-icon="${EYE}"]`)
      expect((await readShown(page)).drawnTaskUids).toEqual([ALPHA, CHARLIE])
      await press(page, `${RESOURCE_LIST} [data-icon="${MINIMIZE}"]`)
      expect((await readShown(page)).filteringTables, 'SV-12: minimizing keeps the eye').toEqual(['resourceListWindow'])
      expect(await textOf(page, BAND)).not.toBeNull()
      await openResourceList(page)
      await press(page, `${RESOURCE_LIST} [data-icon="${CLOSE}"]`)
      expect(await readShown(page), 'RO-1: closing drops the eye').toEqual({ drawnTaskUids: null, filteringTables: [] })
      expect(await textOf(page, BAND)).toBeNull()
      expect(await drawnTaskUids(page)).toEqual(ALL)
      await openResourceList(page)
      await press(page, `${RESOURCE_LIST} [data-icon="${EYE}"]`)
      expect((await readShown(page)).drawnTaskUids, 'the checked row of Sato stayed').toEqual([ALPHA, CHARLIE])
    } finally {
      await stage.close()
    }
  })

  test(`SJ-0 / JDG-1774: ${SJ_0_ONLY_THAT_ROW.slice(-30)} -- only the jumped-to row is checked in the search table`, async () => {
    const stage = await opened()
    try {
      const { page } = stage
      await openSearch(page)
      await checkListedIn(page, PANEL, SATO)
      await checkRowIn(page, PANEL, NAMES[ECHO] ?? '')
      await press(page, `${PANEL} [data-icon="${EYE}"]`)
      expect((await readShown(page)).drawnTaskUids).toEqual([ALPHA, CHARLIE, ECHO])
      await press(page, `${PANEL} [data-search-task="${String(BRAVO)}"]`)
      expect(await readShown(page)).toEqual({ drawnTaskUids: [ALPHA, BRAVO, CHARLIE, ECHO], filteringTables: ['searchWindow'] })
      expect(await drawnTaskUids(page)).toContain(BRAVO)
      expect(await drawnTaskUids(page), 'Delta stays unchecked').not.toContain(DELTA)
    } finally {
      await stage.close()
    }
  })

  test(`SJ-0 / JDG-1774: ${SJ_0_KEEPS_HIDE.slice(0, 30)} -- the jump turns the Resource List eye off and leaves Tanaka unchecked`, async () => {
    const stage = await opened()
    try {
      const { page } = stage
      await openResourceList(page)
      await checkListedIn(page, RESOURCE_LIST, SATO)
      await press(page, `${RESOURCE_LIST} [data-icon="${EYE}"]`)
      expect((await readShown(page)).drawnTaskUids).toEqual([ALPHA, CHARLIE])
      await openSearch(page)
      await press(page, `${PANEL} [data-search-task="${String(BRAVO)}"]`)
      expect(await readShown(page), 'the Resource List eye is off, so nothing narrows').toEqual({ drawnTaskUids: null, filteringTables: [] })
      expect(await drawnTaskUids(page)).toContain(BRAVO)
      // Why: RO-6 puts the Resource List where SV-9 puts the search panel, and the later one stands in front; close the panel to reach the eye.
      await press(page, `${PANEL} [data-icon="${ICON('IC-52')}"]`)
      await press(page, `${RESOURCE_LIST} [data-icon="${EYE}"]`)
      expect((await readShown(page)).drawnTaskUids, 'Tanaka is still unchecked: Bravo and Delta go again').toEqual([ALPHA, CHARLIE])
    } finally {
      await stage.close()
    }
  })

  test('AM-26 / AM-27: showOnlyTasks puts the search table on with those tasks; readDrawnTasks reads the product and the tables', async () => {
    const stage = await opened()
    try {
      const { page } = stage
      expect(await readShown(page)).toEqual({ drawnTaskUids: null, filteringTables: [] })
      await showOnly(page, [ALPHA, CHARLIE])
      expect(await readShown(page)).toEqual({ drawnTaskUids: [ALPHA, CHARLIE], filteringTables: ['searchWindow'] })
      expect(await drawnTaskUids(page)).toEqual([ALPHA, CHARLIE])
      expect(await textOf(page, BAND)).not.toBeNull()
      expect(await isRed(page, `[data-icon="${OPEN_SEARCH_ICON}"]`), 'TV-12 on IC-117').toBe(true)
      await showOnly(page, [])
      expect(await readShown(page)).toEqual({ drawnTaskUids: null, filteringTables: [] })
      expect(await textOf(page, BAND)).toBeNull()
      expect(await drawnTaskUids(page)).toEqual(ALL)
    } finally {
      await stage.close()
    }
  })
})
