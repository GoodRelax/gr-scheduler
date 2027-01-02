// File: cr-827-the-image-prompt-hands-the-schema-as-a-file.test: CR-827 on the shipped build: IC-115 copies a prompt with no schema and downloads grs-document.schema.json.

import { expect, test, type Browser, type BrowserContext, type Download, type Page } from '@playwright/test'
import { readRepoFile } from '../spec-files'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { specTable } from '../contract/spec-table'
import { CLEARING_UP_MS, launchReferenceBrowser, readSettledDrawnSvg } from './live-app'
import { BASE_SCREEN, REQUIREMENTS, SHIPPED_BUILD, pressEntrance, reasonWords, settle, toldReason } from './cr-570-tree-state-stage'
import { rowOf } from './sws-case'

const ROOT = process.cwd()

// Spec: IMPS-1079
const FR_068_NO_SCHEMA =
  '`GRS` は、コピーするプロンプトを、(1) 画面の言語の原稿、(2) バージョンの 1 行（`grsJsonVersion:` と 1 字の空白に、初期テンプレート（`FR-027`）の `grsJsonVersion` の値を続けたもの）、(3) 土台の文書、の 3 つを (1)・(2)・(3) の順に空行で区切って連ねた 1 つの文字列とすること。'
const FR_068_DOWNLOAD =
  '作成者が 表 T-109 の `IC-115` を押したとき、`GRS` は、同じ押下で、`GRS JSON` のスキーマ（`05-07-design.md` の 6.2 が起こす `_source/grs-document.schema.json`）を 表 T-024 の `IO-10` のファイルとして、保存の選択面（`FR-096`）を開かずに、閲覧環境のダウンロードに渡すこと。'
// Spec: IMPS-1080
const FR_068_NAME = '`GRS` は、ダウンロードに渡すスキーマのファイルの名を `grs-document.schema.json` に固定すること。`GRS` は、ファイルの中身を、スキーマを空白を除いた 1 行の JSON にしたものとすること。'
const FR_068_TELL =
  '`GRS` がプロンプトをコピーし、スキーマのファイル（表 T-024 の `IO-10`）をダウンロードに渡したとき、`GRS` は、2 つを済ませたことと次に行う 3 つの手順（プロンプト・スキーマのファイル・スケジュールの画像を AI に渡す、AI の返事の JSON だけをファイルに保存する、保存したファイルをスケジュールキャンバスにドロップする）を通知で告げ（運ぶ理由は 表 T-233 の `RS-65`）、作成者が 表 T-037 の `NT-8` で消すまで通知を残すこと。'

const SCHEMA_FILE_NAME = 'grs-document.schema.json'
const SCHEMA = JSON.parse(readRepoFile(join(ROOT, 'docs', 'spec', '_source', SCHEMA_FILE_NAME), 'utf8')) as unknown
const SCHEMA_ONE_LINE = JSON.stringify(SCHEMA)
const METASCHEMA = 'https://json-schema.org/draft/2020-12/schema'
const JSON_FENCE = '```json\n'

const T_109 = specTable('T-109')
const COPY_PROMPT = rowOf(T_109, 'IC-115').id
const SCREEN_LANGUAGE = rowOf(T_109, 'IC-21').id

// Why: a stand-in in front of the clipboard sees what the page wrote; a counter on the save chooser proves it stayed shut.
const SPIES = (): void => {
  const seen: string[] = []
  const held = window as unknown as Record<string, unknown>
  held['cr827Copied'] = seen
  held['cr827Choosers'] = 0
  held['showSaveFilePicker'] = async (): Promise<never> => {
    held['cr827Choosers'] = Number(held['cr827Choosers']) + 1
    throw new DOMException('the test chooses nothing', 'AbortError')
  }
  const board = navigator.clipboard as unknown as Record<string, unknown> | undefined
  if (board === undefined) return
  const inner = board['writeText']
  if (typeof inner !== 'function') return
  board['writeText'] = async (text: unknown): Promise<unknown> => {
    seen.push(String(text))
    return (inner as (given: unknown) => Promise<unknown>).call(board, text)
  }
}

interface Visit {
  readonly context: BrowserContext
  readonly page: Page
  readonly downloads: Download[]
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
async function visit(): Promise<Visit> {
  if (browser === null) throw new Error('no browser')
  const context = await browser.newContext({ viewport: BASE_SCREEN, acceptDownloads: true })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await context.addInitScript(SPIES)
  const page = await context.newPage()
  const downloads: Download[] = []
  page.on('download', (one) => {
    downloads.push(one)
  })
  await page.goto(pathToFileURL(SHIPPED_BUILD).href)
  await readSettledDrawnSvg(page)
  return { context, page, downloads }
}

/** @purity semi-pure-mutable */
async function copied(page: Page): Promise<readonly string[]> {
  return page.evaluate(() => ((window as unknown as Record<string, string[]>)['cr827Copied'] ?? []).slice())
}

/** @purity non-pure */
async function press(one: Visit): Promise<{ text: string; download: Download }> {
  const before = (await copied(one.page)).length
  const downloaded = one.page.waitForEvent('download', { timeout: 8_000 })
  expect(await pressEntrance(one.page, COPY_PROMPT), `${COPY_PROMPT} is on the screen`).toBe(true)
  const download = await downloaded
  await expect.poll(async () => (await copied(one.page)).length, { timeout: 5_000 }).toBeGreaterThan(before)
  const all = await copied(one.page)
  return { text: all[all.length - 1] ?? '', download }
}

/** @purity non-pure */
async function contentOf(download: Download): Promise<string> {
  const path = await download.path()
  return readRepoFile(path, 'utf8')
}

test.describe('CR-827 -- the manuscript these cases are driven by', () => {
  for (const clause of [FR_068_NO_SCHEMA, FR_068_DOWNLOAD, FR_068_NAME, FR_068_TELL]) {
    test(`01-04 still says it: ${clause}`, () => {
      expect(REQUIREMENTS).toContain(clause)
    })
  }

  test('the RS-65 words name the schema file in both languages', () => {
    for (const words of reasonWords('RS-65')) expect(words).toContain(SCHEMA_FILE_NAME)
  })
})

test.describe(`IC-115 -- ${FR_068_DOWNLOAD}`, () => {
  test(`one press, one download named by FR-068, holding the spec's schema on one line; ${FR_068_NO_SCHEMA}`, async () => {
    const one = await visit()
    try {
      const { text, download } = await press(one)
      expect(download.suggestedFilename()).toBe(SCHEMA_FILE_NAME)
      const content = await contentOf(download)
      expect(JSON.parse(content)).toEqual(SCHEMA)
      // Why: one line of JSON may end with its line end; FR-068 fixes the one line, not whether it is terminated.
      expect(content.replace(/\n$/, '')).toBe(SCHEMA_ONE_LINE)
      // Why: FR-068 (one press hands one file) -- elapsed time is what this case tests: a second file would have come by now.
      await one.page.waitForTimeout(1_500)
      expect(one.downloads, 'one press hands one file').toHaveLength(1)
      expect(await one.page.evaluate(() => (window as unknown as Record<string, number>)['cr827Choosers']), 'no save chooser').toBe(0)
      expect(text).not.toContain(SCHEMA_ONE_LINE)
      expect(text).not.toContain(METASCHEMA)
      expect(text.split(JSON_FENCE), 'exactly one json fence').toHaveLength(2)
      expect(text).toContain(SCHEMA_FILE_NAME)
    } finally {
      await one.context.close()
    }
  })

  test(`${FR_068_TELL} -- the words of the screen language are shown`, async () => {
    const one = await visit()
    try {
      expect(await toldReason(one.page, 'RS-65'), 'premise: nothing is told before the press').toBe(false)
      await press(one)
      await settle(one.page)
      expect(await toldReason(one.page, 'RS-65'), FR_068_TELL).toBe(true)
    } finally {
      await one.context.close()
    }
  })

  test('after IC-21 the other language copies its own prompt and still downloads the same file', async () => {
    const one = await visit()
    try {
      const first = await press(one)
      expect(await pressEntrance(one.page, SCREEN_LANGUAGE), `${SCREEN_LANGUAGE} is on the screen`).toBe(true)
      const second = await press(one)
      expect(second.text, 'premise: the screen language changed the prompt').not.toBe(first.text)
      expect(second.text).not.toContain(METASCHEMA)
      expect(second.download.suggestedFilename()).toBe(SCHEMA_FILE_NAME)
      expect(JSON.parse(await contentOf(second.download))).toEqual(SCHEMA)
    } finally {
      await one.context.close()
    }
  })
})
