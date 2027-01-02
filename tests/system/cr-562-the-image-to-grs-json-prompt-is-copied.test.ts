// File: cr-562-the-image-to-grs-json-prompt-is-copied.test: CR-562 on the shipped build: IC-115 copies the image-to-GRS-JSON prompt, and IC-20 turns the Agent API on.

import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { readRepoFile } from '../spec-files'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { bare, specTable } from '../contract/spec-table'
import { validateDocument } from '../fixtures/grs-document'
import { heldDocumentOf } from '../fixtures/grs-json-file-document'
import { CLEARING_UP_MS, launchReferenceBrowser, readSettledDrawnSvg } from './live-app'
import {
  BASE_SCREEN,
  REQUIREMENTS,
  SHIPPED_BUILD,
  openDocument,
  openStage,
  pressEntrance,
  settle,
  toldReason,
} from './cr-570-tree-state-stage'
import { rowOf } from './sws-case'

const ROOT = process.cwd()
const NOTIFICATION_ROSTER = readRepoFile(join(ROOT, 'docs', 'spec', '_assets', 'tbl-notification-reasons.md'), 'utf8')

// Why: CR-827 (JDG-3086) took the schema out of the copy; it goes to the download as IO-10 instead.
const FR_068_ORDER =
  '`GRS` は、コピーするプロンプトを、(1) 画面の言語の原稿、(2) バージョンの 1 行（`grsJsonVersion:` と 1 字の空白に、初期テンプレート（`FR-027`）の `grsJsonVersion` の値を続けたもの）、(3) 土台の文書、の 3 つを (1)・(2)・(3) の順に空行で区切って連ねた 1 つの文字列とすること。'
// Spec: IMPS-1079
const FR_068_ONE_LINE = '`GRS` は、(3) を空白を除いた 1 行の JSON にすること。`GRS` は、(3) を `json` の囲みに入れること。'
// Why: CR-687 named the language the prompt follows the screen language (S-99), not the help's.
const FR_068_LANGUAGE =
  '`GRS` は、コピーした瞬間の画面の言語（`FR-038` の `S-99`、`screenLanguage`）の原稿から、プロンプトを作ること'
const FR_068_BASE =
  '`GRS` は、土台の文書を、初期テンプレートと同じバージョンと同じ `documentSettings` を持ち、タスクを 1 つも持たない `GRS JSON` とすること。`GRS` は、土台の文書を、初期テンプレートと同じ生成器で同じ回に起こすこと'
// Spec: IMPS-1076
const FR_068_OPENED_BY_OP_2 = '`GRS` は、AI から返った文書を、表 T-024a の `OP-2` の「開く」1 つから受けること。'
// Spec: IMPS-1084
// Why: CR-827 added the schema file to the same press and to what the notification tells next.
const FR_068_NO_SURFACE =
  '`GRS` は、プロンプトをコピーする入口を、表 T-109 の `IC-115` とすること。作成者が `IC-115` を押したとき、`GRS` は、面を開かずにプロンプトをコピーすること（スキーマのファイルは `FR-367`）。'
const FR_068_TELL =
  '`GRS` がプロンプトをコピーし、スキーマのファイル（表 T-024 の `IO-10`）をダウンロードに渡したとき、`GRS` は、2 つを済ませたことと次に行う 3 つの手順（プロンプト・スキーマのファイル・スケジュールの画像を AI に渡す、AI の返事の JSON だけをファイルに保存する、保存したファイルをスケジュールキャンバスにドロップする）を通知で告げ（運ぶ理由は 表 T-233 の `RS-65`）、作成者が 表 T-037 の `NT-8` で消すまで通知を残すこと。'
const FR_065_REMEMBERED = '`GRS` は、`Agent API` の有効化を、ブラウザー（オリジン）ごとに記憶すること'
const RS_15_ROW = '| RS-15 | この理由にまだ行が無い |'

const CLAUSES: readonly string[] = [
  FR_068_ORDER,
  FR_068_ONE_LINE,
  FR_068_LANGUAGE,
  FR_068_BASE,
  FR_068_OPENED_BY_OP_2,
  FR_068_NO_SURFACE,
  FR_068_TELL,
  FR_065_REMEMBERED,
]

const T_103 = specTable('T-103')
const T_109 = specTable('T-109')

const roleName = (id: string): string => bare(rowOf(T_103, id).by['確定名（英）'] ?? '')
const roleOf = (id: string): string => `[data-role="${roleName(id)}"]`

const APP_HEADER = roleOf('U-31')
const NOT_A_SURFACE = new Set([roleName('U-57'), roleName('U-53')])

const COPY_PROMPT = rowOf(T_109, 'IC-115').id
const AGENT_API = rowOf(T_109, 'IC-20').id
const SCREEN_LANGUAGE = rowOf(T_109, 'IC-21').id

// Spec: T-109
const AI_GROUP: readonly string[] = T_109.rows
  .filter((row) => (row.by['面'] ?? '').trim() === `\`${roleName('U-31')}\`` && (row.by['群'] ?? '').trim() === 'AI')
  .map((row) => row.id)

type Language = 'ja' | 'en'

interface PromptParts {
  readonly ja: string
  readonly en: string
  readonly schemaVersion: string
  readonly schema: string
  readonly emptyDocument: string
}

// Why: the generated seam file CR-562 section 5 names; it is a spec artifact, not a body.
const PROMPT = JSON.parse(
  readRepoFile(join(ROOT, 'src', 'use-case', 'import-schedule-from-image', 'image-to-grs-json-prompt.json'), 'utf8'),
) as PromptParts

const TEMPLATE = heldDocumentOf(JSON.parse(
  readRepoFile(join(ROOT, 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
)) as { readonly grsJsonVersion: string; readonly documentSettings: unknown }

const SCHEMA_TEXT = JSON.stringify(
  JSON.parse(readRepoFile(join(ROOT, 'docs', 'spec', '_source', 'grs-document.schema.json'), 'utf8')),
)

interface SettingsBlock {
  readonly id?: string
  readonly rows?: readonly { readonly id?: string; readonly value?: { readonly num?: string; readonly lit?: string } }[]
}

// Spec: T-209
const T_209_ROWS = (
  JSON.parse(readRepoFile(join(ROOT, 'docs', 'spec', '_source', 'settings.json'), 'utf8')) as {
    readonly blocks: readonly SettingsBlock[]
  }
).blocks.find((block) => block.id === 'T-209')?.rows ?? []

// Why: the manuscript names a T-209 value as `{{S-128}}` and the prompt carries what the row states (CR-644);
// a literal row (S-482 / S-483, CR-646) is carried as its own text.
/** @purity pure */
function t209Value(id: string): string {
  const found = T_209_ROWS.filter((row) => row.id === id)
  const literal = found.length === 1 ? found[0]?.value?.lit : undefined
  if (typeof literal === 'string') return literal
  const value = Number(found.length === 1 ? found[0]?.value?.num : NaN)
  if (!Number.isFinite(value)) throw new Error(`table T-209 states no single plain value for ${id}`)
  return String(value)
}

// Why: the manuscript's first line is its own role line and not part of the prompt (CR-562 section 5).
/** @purity non-pure */
function manuscriptOf(language: Language): string {
  const text = readRepoFile(join(ROOT, 'docs', 'spec', '_source', `image-to-grs-json-prompt.${language}.md`), 'utf8')
  const body = text.replace(/\r\n/g, '\n').split('\n').slice(1).join('\n').replace(/\s+$/, '')
  const printed = body.replace(/\{\{(S-[0-9]+[a-z]?)\}\}/g, (_token, id: string) => t209Value(id))
  if (printed.includes('{{') || printed.includes('}}')) throw new Error(`${language}: a {{...}} token names no row of T-209`)
  return printed
}

const FENCE = '```'

/** @purity non-pure */
function expectedCopy(language: Language): string {
  return (
    `${manuscriptOf(language)}\n\ngrsJsonVersion: ${TEMPLATE.grsJsonVersion}` +
    `\n\n${FENCE}json\n${PROMPT.emptyDocument}\n${FENCE}\n`
  )
}

// Why: a stand-in in front of navigator.clipboard sees exactly what the page handed over, whatever the host allows.
const CLIPBOARD_SPY = (refuse: boolean): void => {
  const seen: (string | null)[] = []
  ;(window as unknown as Record<string, unknown>)['cr562Copied'] = seen
  const board = navigator.clipboard as unknown as Record<string, unknown> | undefined
  if (board === undefined) return
  const wrap = (member: string, take: (...args: unknown[]) => Promise<string | null>): void => {
    const inner = board[member]
    if (typeof inner !== 'function') return
    board[member] = async (...args: unknown[]): Promise<unknown> => {
      try {
        seen.push(await take(...args))
      } catch {
        seen.push(null)
      }
      if (refuse) throw new DOMException('refused by the test', 'NotAllowedError')
      return (inner as (...given: unknown[]) => Promise<unknown>).apply(board, args)
    }
  }
  wrap('writeText', async (text) => String(text))
  wrap('write', async (items) => {
    for (const item of items as ClipboardItem[]) {
      if (item.types.includes('text/plain')) return (await item.getType('text/plain')).text()
    }
    return null
  })
}

interface Visit {
  readonly context: BrowserContext
  readonly page: Page
}

let browser: Browser | null = null

test.beforeAll(async () => {
  browser = await launchReferenceBrowser()
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

// Why: not openStage -- that one presses IC-20 first, and the entrances are judged here from a disabled Agent API.
/** @purity non-pure */
async function visit(refuseCopy = false): Promise<Visit> {
  if (browser === null) throw new Error('no browser')
  const context = await browser.newContext({ viewport: BASE_SCREEN })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await context.addInitScript(CLIPBOARD_SPY, refuseCopy)
  const page = await context.newPage()
  await page.goto(pathToFileURL(SHIPPED_BUILD).href)
  await readSettledDrawnSvg(page)
  return { context, page }
}

/** @purity semi-pure-mutable */
async function copies(page: Page): Promise<readonly (string | null)[]> {
  return page.evaluate(() => ((window as unknown as Record<string, (string | null)[]>)['cr562Copied'] ?? []).slice())
}

/** @purity non-pure */
async function pressAndWaitForCopy(page: Page): Promise<string | null> {
  const before = (await copies(page)).length
  expect(await pressEntrance(page, COPY_PROMPT), `${COPY_PROMPT} is on the screen`).toBe(true)
  await expect
    .poll(async () => (await copies(page)).length, {
      timeout: 5_000,
      message: `${COPY_PROMPT} was pressed and nothing was handed to the clipboard`,
    })
    .toBeGreaterThan(before)
  const seen = await copies(page)
  return seen[seen.length - 1] ?? null
}

// Why: the host clipboard is read back as well when the browser allows it; null when it does not.
/** @purity semi-pure-mutable */
async function hostClipboard(page: Page): Promise<string | null> {
  return page.evaluate(async () => {
    try {
      return await navigator.clipboard.readText()
    } catch {
      return null
    }
  })
}

/** @purity semi-pure-mutable */
async function screenLanguage(page: Page): Promise<Language> {
  const said = await page.evaluate(() => document.documentElement.getAttribute('lang') ?? '')
  const code = said.slice(0, 2)
  if (code !== 'ja' && code !== 'en') throw new Error(`the document names the language ${JSON.stringify(said)}`)
  return code
}

/** @purity semi-pure-mutable */
async function roles(page: Page): Promise<readonly string[]> {
  return page.evaluate(() =>
    [...new Set(Array.from(document.querySelectorAll('[data-role]')).map((one) => one.getAttribute('data-role') ?? ''))].sort(),
  )
}

test.describe('CR-562 -- the clauses and the generated seam these cases are driven by', () => {
  test('FR-068, FR-065 and RS-15 still read this way', () => {
    for (const clause of CLAUSES) expect(REQUIREMENTS, clause).toContain(clause)
    expect(NOTIFICATION_ROSTER, RS_15_ROW).toContain(RS_15_ROW)
  })

  test(`表 T-109 puts exactly two entrances in the App Header's group AI, IC-115 and IC-20, and has no IC-19`, () => {
    expect(AI_GROUP).toHaveLength(2)
    expect(AI_GROUP).toContain(COPY_PROMPT)
    expect(AI_GROUP).toContain(AGENT_API)
    expect(T_109.rows.map((row) => row.id)).not.toContain('IC-19')
    expect(roleName('U-30'), '表 T-103 U-30 names the Help Window only').toBe('Help Window')
  })

  // Spec: IMPS-1357, IMPS-1359, IMPS-1360
  test(`${FR_068_ONE_LINE} -- the seam file holds the manuscripts, the minified schema and the version`, () => {
    expect(PROMPT.ja).toBe(manuscriptOf('ja'))
    expect(PROMPT.en).toBe(manuscriptOf('en'))
    expect(PROMPT.ja, 'premise: the two manuscripts differ').not.toBe(PROMPT.en)
    expect(PROMPT.schema).toBe(SCHEMA_TEXT)
    expect(PROMPT.schemaVersion).toBe(TEMPLATE.grsJsonVersion)
    expect(PROMPT.emptyDocument).toBe(JSON.stringify(JSON.parse(PROMPT.emptyDocument)))
  })

  // Spec: IMPS-1082
  test(FR_068_BASE, () => {
    const base = JSON.parse(PROMPT.emptyDocument) as {
      grsJsonVersion: string
      scheduleData: { tasks?: unknown[] }
      documentSettings: unknown
    }
    const report = validateDocument(base)
    expect(report.errors).toEqual([])
    expect(base.grsJsonVersion).toBe(TEMPLATE.grsJsonVersion)
    // Trap: TEMPLATE is in the shape GRS holds, so this compares delayDiagnosisSettings too, which a file keeps in scheduleData (IMPS-2439).
    expect(heldDocumentOf(base).documentSettings).toEqual(TEMPLATE.documentSettings)
    // Why: beta omits an empty array (the schema's tasks has minItems 1).
    expect(base.scheduleData.tasks ?? []).toEqual([])
  })
})

// Spec: CP-64
test.describe(`IC-115 -- ${FR_068_NO_SURFACE}`, () => {
  test(`SCN-44 ${FR_068_ORDER} -- the copied string is the seam, byte for byte, in the screen language @UC-022.OK`, async () => {
    const one = await visit()
    try {
      const language = await screenLanguage(one.page)
      const copied = await pressAndWaitForCopy(one.page)
      expect(copied).toBe(expectedCopy(language))
      const host = await hostClipboard(one.page)
      test.info().annotations.push({ type: 'host clipboard', description: host === null ? 'not readable' : 'read back' })
      // Why: the Windows clipboard hands text back with CRLF line ends (measured); the page wrote LF, as the spy shows.
      if (host !== null) expect(host.replace(/\r\n/g, '\n')).toBe(expectedCopy(language))
    } finally {
      await one.context.close()
    }
  })

  test(`${FR_068_LANGUAGE} -- after IC-21 the other manuscript is copied`, async () => {
    const one = await visit()
    try {
      const first = await screenLanguage(one.page)
      expect(await pressAndWaitForCopy(one.page)).toBe(expectedCopy(first))
      expect(await pressEntrance(one.page, SCREEN_LANGUAGE), `${SCREEN_LANGUAGE} is on the screen`).toBe(true)
      const second = await screenLanguage(one.page)
      expect(second, `premise: ${SCREEN_LANGUAGE} changed the screen language`).not.toBe(first)
      expect(await pressAndWaitForCopy(one.page)).toBe(expectedCopy(second))
    } finally {
      await one.context.close()
    }
  })

  // Spec: FR-368
  test(`SCN-44 ${FR_068_TELL} -- and no surface is opened @UC-022.OK`, async () => {
    const one = await visit()
    try {
      expect(await toldReason(one.page, 'RS-65'), 'premise: nothing is told before the press').toBe(false)
      const before = await roles(one.page)
      await pressAndWaitForCopy(one.page)
      await settle(one.page)
      const opened = (await roles(one.page)).filter((role) => !before.includes(role) && !NOT_A_SURFACE.has(role))
      expect(opened, FR_068_NO_SURFACE).toEqual([])
      expect(await toldReason(one.page, 'RS-65'), FR_068_TELL).toBe(true)
      expect(await toldReason(one.page, 'RS-15')).toBe(false)
    } finally {
      await one.context.close()
    }
  })

  test(`a copy the host refuses is told with ${RS_15_ROW} and never with RS-65`, async () => {
    const one = await visit(true)
    try {
      await pressAndWaitForCopy(one.page)
      await settle(one.page)
      expect(await toldReason(one.page, 'RS-65'), FR_068_TELL).toBe(false)
      expect(await toldReason(one.page, 'RS-15')).toBe(true)
    } finally {
      await one.context.close()
    }
  })

  test(`${FR_068_OPENED_BY_OP_2} -- the base document the prompt carries opens through OP-2`, async () => {
    if (browser === null) throw new Error('no browser')
    const stage = await openStage(browser)
    try {
      await openDocument(stage.page, 'base.json', PROMPT.emptyDocument)
      const held = await stage.page.evaluate(() => {
        const api = (globalThis as unknown as { grSchedulerAgentApi: { readDocument(): unknown } }).grSchedulerAgentApi
        return api.readDocument() as { grsJsonVersion: string; scheduleData: { tasks?: unknown[]; taskGroups?: { id: string }[] } }
      })
      const base = JSON.parse(PROMPT.emptyDocument) as { scheduleData: { taskGroups?: { id: string }[] } }
      expect(held.scheduleData.tasks ?? []).toEqual([])
      expect((held.scheduleData.taskGroups ?? []).map((row) => row.id)).toEqual((base.scheduleData.taskGroups ?? []).map((row) => row.id))
      expect(held.grsJsonVersion).toBe(TEMPLATE.grsJsonVersion)
    } finally {
      await stage.close()
    }
  })
})

test.describe('the App Header -- group AI', () => {
  test('draws the two entrances of group AI, and no IC-19, and no AI Export Modal is ever named', async () => {
    const one = await visit()
    try {
      const drawn = await one.page.evaluate(
        (header: string) =>
          Array.from(document.querySelectorAll(`${header} [data-icon]`)).map((entry) => entry.getAttribute('data-icon') ?? ''),
        APP_HEADER,
      )
      const known = new Set(T_109.rows.map((row) => row.id))
      expect(drawn.filter((icon) => !known.has(icon)), 'the header draws an entrance 表 T-109 does not hold').toEqual([])
      expect([...new Set(drawn.filter((icon) => AI_GROUP.includes(icon)))].sort()).toEqual([...AI_GROUP].sort())
      expect(await one.page.$('[data-icon="IC-19"]')).toBeNull()
      expect(await roles(one.page)).not.toContain('AI Export Modal')
    } finally {
      await one.context.close()
    }
  })
})
