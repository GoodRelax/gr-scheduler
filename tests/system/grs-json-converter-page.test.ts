// File: grs-json-converter-page.test: the GRS JSON Version Converter page, opened as a black box against section 4 of its spec.

import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { expect, test, type Locator, type Page } from '@playwright/test'

import { ALPHA_SCHEMA_VERSION, convertAlphaToBeta } from '../../tools/grs-json-converter/alpha-to-beta.mjs'
import { convertEarlyBetaToSemver } from '../../tools/grs-json-converter/early-beta-to-semver.mjs'
import { relocateSettingsInSemver2 } from '../../tools/grs-json-converter/relocate-settings-in-2.mjs'
import { convertSemver1ToSemver2 } from '../../tools/grs-json-converter/semver-1-to-2.mjs'

type Obj = Record<string, any>
type Lang = 'en' | 'ja'
const LANGS: readonly Lang[] = ['en', 'ja']

const ROOT = process.cwd()
const TOOL_DIR = join(ROOT, 'tools', 'grs-json-converter')
const SPEC_LINES = readFileSync(join(TOOL_DIR, 'spec', 'grs-json-converter-spec-ja.md'), 'utf8').replace(/\r\n/g, '\n').split('\n')
const PAGE_FILE = join(ROOT, 'docs', 'grs-json-converter', 'index.html')
const PAGE_URL = pathToFileURL(PAGE_FILE).href
const QUIET_MS = 2_000

const readText = (path: string): string => readFileSync(path, 'utf8').replace(/^﻿/, '')
const CHANGES: Obj[] = JSON.parse(readText(join(ROOT, 'docs', 'spec', '_source', 'grs-document.schema.json')))['x-grsChanges'] ?? []
// Why: JCV-2 is the one ledger row in the instant form; JCV-3 is the first ledger row in the semver form (JCR-3, CR-906).
const INSTANT_ROWS: Obj[] = CHANGES.filter((row: Obj) => typeof row.grsJsonVersion === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(row.grsJsonVersion))
// Why: JCV-4 is the first ledger row whose major is 2 (CR-943).
const MAJOR_2_VERSION: string = CHANGES.find((row: Obj) => typeof row.grsJsonVersion === 'string' && /^2\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(row.grsJsonVersion))?.grsJsonVersion ?? 'no x-grsChanges row of major 2'
const BETA_VERSION: string = INSTANT_ROWS.length === 1 ? INSTANT_ROWS[0]?.grsJsonVersion : 'not exactly one x-grsChanges row in the UTC instant form'
const SEMVER_VERSION: string = CHANGES.find((row: Obj) => typeof row.grsJsonVersion === 'string' && /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(row.grsJsonVersion))?.grsJsonVersion ?? 'no x-grsChanges row in the semver form'

const ALPHA_SAMPLE = join(ROOT, 'studies', '85-grs-json-converter-page', 'alpha-sample.json')
const ALPHA_WITH_NOTES = join(ROOT, 'tests', 'fixtures', 'alpha', 'sample-small-website-renewal.ja.json')

// Section: spec words read at test time

const specLineOf = (needle: string): string => {
  const found = SPEC_LINES.find((line) => line.includes(needle))
  if (found === undefined) throw new Error(`the specification has no line with ${JSON.stringify(needle)}`)
  return found
}
const cellsOf = (line: string): string[] => line.split('|').slice(1, -1).map((cell) => cell.trim())
const tick = (cell: string): string => /`([^`]+)`/.exec(cell)?.[1] ?? cell

const WORDS = new Map<string, Record<Lang, string>>(
  SPEC_LINES.filter((line) => /^\| `JCW-\d+` \|/.test(line)).map((line) => {
    const [id = '', en = '', ja = ''] = cellsOf(line)
    const plain = (text: string): string => text.replace(/\*\*/g, '')
    return [tick(id), { en: plain(en), ja: plain(ja) }]
  }),
)
const word = (id: string, lang: Lang, fill: Record<string, string> = {}): string => {
  const found = WORDS.get(id)?.[lang]
  if (found === undefined) throw new Error(`table 4 has no ${id}`)
  return found.replace(/\{([^}]+)\}/g, (hole, name: string) => fill[name] ?? hole)
}
const wordHead = (id: string, lang: Lang): string => word(id, lang).split('{')[0] ?? ''

type VersionRow = { id: string; name: string; screen: Record<Lang, string>; key: string; value: string }
const TABLE_1: VersionRow[] = SPEC_LINES.filter((line) => /^\| `JCV-\d+` \|/.test(line)).map((line) => {
  const cells = cellsOf(line)
  const id = tick(cells[0] ?? '')
  return {
    id, name: tick(cells[1] ?? ''), screen: { en: cells[2] ?? '', ja: cells[3] ?? '' }, key: tick(cells[4] ?? ''),
    value: id === 'JCV-2' ? BETA_VERSION : id === 'JCV-3' ? SEMVER_VERSION : id === 'JCV-4' ? MAJOR_2_VERSION : tick(cells[5] ?? ''),
  }
})
// Why: JCP-5; a version recognized by grsJsonVersion shows JCW-18 (the file's own value), any other JCW-15.
const versionWord = (row: VersionRow, lang: Lang, fileValue?: string): string =>
  row.key === 'grsJsonVersion'
    ? word('JCW-18', lang, { 'ファイルの grsJsonVersion の値': fileValue ?? row.value })
    : word('JCW-15', lang, { [lang === 'en' ? '画面の名（英）' : '画面の名（日）']: row.screen[lang], 判じるキー: row.key, 判じる値: row.value })
const ALPHA_ROW = TABLE_1[0] as VersionRow
const EARLY_BETA_ROW = TABLE_1[1] as VersionRow
const BETA_ROW = TABLE_1[TABLE_1.length - 1] as VersionRow
const outName = (name: string): string => `${name.replace(/\.json$/i, '')}.${BETA_ROW.name}.json`

const TAB: Record<Lang, string> = (() => {
  const m = /言語のタブ「([^」]+)」「([^」]+)」/.exec(specLineOf('`JCP-1`'))
  return { en: m?.[1] ?? 'English', ja: m?.[2] ?? '日本語' }
})()
const LANG_KEY = /`localStorage` の鍵 `([^`]+)`/.exec(specLineOf('- `JCR-16`'))?.[1] ?? ''
const README_URL = /README\.md（`(https:[^`]+)`）/.exec(specLineOf('`JCP-7`'))?.[1] ?? ''
const FOLDER_URL = /フォルダ（`(https:[^`]+)`）/.exec(specLineOf('`JCP-7`'))?.[1] ?? ''
const COMMAND_EXAMPLE = /コマンドの例 `([^`]+)`/.exec(specLineOf('`JCP-8`'))?.[1] ?? ''
const NODE_URL = /`(https:\/\/nodejs\.org\/)`/.exec(specLineOf('`JCW-34` の「Node.js」'))?.[1] ?? ''

const NAME_EXAMPLES: { from: string; out: string }[] = (() => {
  const at = SPEC_LINES.findIndex((line) => line.includes('`JCR-8`'))
  const end = SPEC_LINES.findIndex((line) => line.includes('`JCR-9`'))
  return SPEC_LINES.slice(at + 1, end).flatMap((line) => {
    const m = /^\s*\| `([^`]*)` \| `([^`]*)` \| `([^`]*)`[^|]*\|\s*$/.exec(line)
    return m ? [{ from: m[1] ?? '', out: m[3] ?? '' }] : []
  })
})()

const STATIC_IDS = ['JCW-1', 'JCW-2', 'JCW-3', 'JCW-4', 'JCW-5', 'JCW-6', 'JCW-7', 'JCW-8', 'JCW-9', 'JCW-10', 'JCW-14', 'JCW-16',
  'JCW-30', 'JCW-31', 'JCW-32', 'JCW-33', 'JCW-34', 'JCW-35', 'JCW-36', 'JCW-37', 'JCW-38', 'JCW-39']

// Section: expected conversions

const earlyBetaOf = (doc: unknown): { doc: Obj; notes: string[] } => {
  const result = convertAlphaToBeta(doc, BETA_VERSION)
  if (!result.ok) throw new Error(`JCS-1 refuses the sample: ${result.message}`)
  return { doc: result.beta, notes: result.notes }
}
const semverBytesOf = (earlyBeta: unknown): Buffer => {
  const result = convertEarlyBetaToSemver(earlyBeta, BETA_VERSION, SEMVER_VERSION)
  if (!result.ok) throw new Error(`JCS-2 refuses the sample: ${result.message}`)
  return Buffer.from(`${JSON.stringify(result.doc, null, 2)}\n`, 'utf8')
}
const beforeRelocationOf = (earlyBeta: unknown): { doc: Obj; notes: string[] } => {
  const result = convertSemver1ToSemver2(JSON.parse(semverBytesOf(earlyBeta).toString('utf8')), MAJOR_2_VERSION)
  if (!result.ok) throw new Error(`JCS-3 refuses the sample: ${result.message}`)
  return { doc: result.doc, notes: result.notes }
}
const newestOf = (earlyBeta: unknown): { bytes: Buffer; notes: string[] } => {
  const before = beforeRelocationOf(earlyBeta)
  const result = relocateSettingsInSemver2(before.doc)
  if (!result.ok) throw new Error(`JCS-4 refuses the sample: ${result.message}`)
  return { bytes: Buffer.from(`${JSON.stringify(result.doc, null, 2)}\n`, 'utf8'), notes: [...before.notes, ...result.notes] }
}
const expectedOf = (doc: unknown): { bytes: Buffer; notes: string[] } => {
  const early = earlyBetaOf(doc)
  const newest = newestOf(early.doc)
  return { bytes: newest.bytes, notes: [...early.notes, ...newest.notes] }
}
const ALPHA_TEXT = readText(ALPHA_SAMPLE)
const NOTES_TEXT = readText(ALPHA_WITH_NOTES)
const BETA_TEXT = expectedOf(JSON.parse(ALPHA_TEXT)).bytes.toString('utf8')
const EARLY_BETA_TEXT = `${JSON.stringify(earlyBetaOf(JSON.parse(ALPHA_TEXT)).doc, null, 2)}\n`
const REFUSED_TEXT = (() => {
  // Why: the alpha GRS refused a task that is its own parent too (IV-4), so JCS-1 still refuses it (DFC-4029).
  const doc = JSON.parse(ALPHA_TEXT)
  doc.schedule.tasks[0].parentTaskUid = doc.schedule.tasks[0].uid
  return JSON.stringify(doc)
})()
const REFUSED_MESSAGE = (() => {
  const r = convertAlphaToBeta(JSON.parse(REFUSED_TEXT), BETA_VERSION)
  return r.ok ? 'precondition: JCS-1 must refuse a task that is its own parent' : r.message
})()

const batchOutput = (name: string, text: string): Buffer => {
  const folder = mkdtempSync(join(tmpdir(), 'grs-converter-page-'))
  try {
    writeFileSync(join(folder, name), text)
    const done = spawnSync(process.execPath, [join(TOOL_DIR, 'grs-json-convert.mjs'), '--out', 'out', name], { cwd: folder, encoding: 'utf8' })
    if (done.status !== 0) throw new Error(`the batch command failed: ${done.stdout}${done.stderr}`)
    return readFileSync(join(folder, 'out', outName(name)))
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

// Section: driving the page

type FileSpec = { name: string; text: string }
const normalized = (text: string): string => text.replace(/\s+/g, ' ').trim()
const shownText = async (page: Page): Promise<string> => normalized(await page.evaluate(() => document.body.innerText))
// Why: the spec does not promise the page reacts in the same instant as a pick, drop or click (files are
// read asynchronously), so wait for the wanted words; NOT-shown checks then read the returned text.
const shownWith = async (page: Page, ...wanted: string[]): Promise<string> => {
  await expect.poll(async () => {
    const text = await shownText(page)
    return wanted.filter((one) => !text.includes(one))
  }, { message: 'words still missing from the page' }).toEqual([])
  return shownText(page)
}
const optionsOf = (page: Page): Promise<{ options: string[]; selected: number }> =>
  page.getByRole('combobox').evaluate((el) => {
    const s = el as HTMLSelectElement
    return { options: [...s.options].map((o) => o.text), selected: s.selectedIndex }
  })

const open = async (page: Page, lang: Lang | null = null, query = ''): Promise<void> => {
  await page.goto(PAGE_URL + query)
  if (lang !== null) await page.getByRole('button', { name: TAB[lang], exact: true }).click()
}
const load = (page: Page, file: FileSpec): Promise<void> =>
  page.locator('input[type=file]').setInputFiles({ name: file.name, mimeType: 'application/json', buffer: Buffer.from(file.text, 'utf8') })
const convertButton = (page: Page, lang: Lang): Locator => page.getByRole('button', { name: word('JCW-16', lang), exact: true })

const downloadOf = async (page: Page, lang: Lang): Promise<{ name: string; bytes: Buffer } | null> => {
  const arriving = page.waitForEvent('download', { timeout: QUIET_MS }).then((one) => one, () => null)
  await convertButton(page, lang).click()
  const download = await arriving
  if (download === null) return null
  const path = await download.path()
  return { name: download.suggestedFilename(), bytes: readFileSync(path) }
}

const dropOn = (target: Locator, files: FileSpec[]): Promise<{ over: boolean; drop: boolean }> =>
  target.evaluate((el, given) => {
    const data = new DataTransfer()
    for (const one of given) data.items.add(new File([one.text], one.name, { type: 'application/json' }))
    const init = { bubbles: true, cancelable: true, dataTransfer: data }
    el.dispatchEvent(new DragEvent('dragenter', init))
    const over = new DragEvent('dragover', init)
    el.dispatchEvent(over)
    const drop = new DragEvent('drop', init)
    el.dispatchEvent(drop)
    return { over: over.defaultPrevented, drop: drop.defaultPrevented }
  }, files)

const stepHeading = (page: Page, id: string, lang: Lang): Locator =>
  page.getByRole('heading').filter({ hasText: word(id, lang) }).first()
// Why: "looks disabled" has no fixed form in the spec, so the look is everything that can dim a heading.
const lookOf = (heading: Locator): Promise<string> =>
  heading.evaluate((el) => {
    let opacity = 1
    const filters: string[] = []
    for (let at: Element | null = el; at; at = at.parentElement) {
      const style = getComputedStyle(at)
      opacity *= Number(style.opacity)
      if (style.filter !== 'none') filters.push(style.filter)
    }
    return JSON.stringify({ opacity: opacity.toFixed(2), color: getComputedStyle(el).color, filters })
  })

const CJK = /[぀-ヿ㐀-鿿＀-￯αβ]/g

// Section: cases

// Spec: T-220, IV-4
test.describe('the spec clauses these cases read', () => {
  test('JCW / JCV / JCP / JCR-8 rows are present', () => {
    expect(WORDS.size).toBeGreaterThanOrEqual(36)
    expect(TABLE_1.map((row) => row.name)).toEqual(['alpha', 'beta', '1.0.0', '2.0.0'])
    expect(SEMVER_VERSION).toBe('1.0.0')
    expect(MAJOR_2_VERSION).toBe('2.0.0')
    expect(ALPHA_ROW.value).toBe(ALPHA_SCHEMA_VERSION)
    expect(BETA_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/)
    expect(TAB).toEqual({ en: 'English', ja: '日本語' })
    expect(LANG_KEY).toBe('grs-converter-lang')
    expect(README_URL).toMatch(/README\.md$/)
    expect(FOLDER_URL).toMatch(/tools\/grs-json-converter$/)
    expect(COMMAND_EXAMPLE).toContain('grs-json-convert.mjs')
    expect(NODE_URL).toBe('https://nodejs.org/')
    expect(NAME_EXAMPLES).toHaveLength(4)
    expect(REFUSED_MESSAGE).not.toContain('precondition')
  })
})

test.describe('JCR-16 language', () => {
  test('JCR-16: a fresh page opens in English, with the title JCW-2', async ({ page }) => {
    await open(page)
    await expect(page).toHaveTitle(word('JCW-2', 'en'))
    const text = (await shownWith(page, normalized(word('JCW-3', 'en')))).replace(TAB.ja, '')
    expect(text.match(CJK) ?? [], 'no Japanese on the English page').toEqual([])
  })

  for (const lang of LANGS) {
    test(`JCP-1..JCP-9 / JCW: every word shown before a file is the ${lang} word of table 4`, async ({ page }) => {
      await open(page, lang)
      const text = await shownWith(page, ...STATIC_IDS.map((id) => normalized(word(id, lang))), 'GoodRelax Scheduler', COMMAND_EXAMPLE)
      await expect(page).toHaveTitle(word('JCW-2', lang))
      const other: Lang = lang === 'en' ? 'ja' : 'en'
      for (const id of STATIC_IDS) {
        if (word(id, other) !== word(id, lang)) expect(text, `${id} (${other}) is gone`).not.toContain(normalized(word(id, other)))
      }
    })
  }

  test('JCR-16: the choice is kept under localStorage grs-converter-lang; ?lang= wins over it', async ({ page }) => {
    await open(page, 'ja')
    await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), LANG_KEY)).not.toBeNull()
    await page.goto(PAGE_URL)
    await expect(page, 'the remembered language').toHaveTitle(word('JCW-2', 'ja'))
    await page.goto(`${PAGE_URL}?lang=en`)
    await expect(page, '?lang=en wins over the remembered ja').toHaveTitle(word('JCW-2', 'en'))
    await open(page, 'en')
    await expect(page).toHaveTitle(word('JCW-2', 'en'))
    await page.goto(`${PAGE_URL}?lang=ja`)
    await expect(page).toHaveTitle(word('JCW-2', 'ja'))
    await shownWith(page, word('JCW-3', 'ja'))
  })

  test('JCR-16: with storage that throws, the page still switches and converts', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError') } })
    })
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await open(page)
    await expect(page).toHaveTitle(word('JCW-2', 'en'))
    await page.getByRole('button', { name: TAB.ja, exact: true }).click()
    await expect(page).toHaveTitle(word('JCW-2', 'ja'))
    await load(page, { name: 'plan.json', text: ALPHA_TEXT })
    const got = await downloadOf(page, 'ja')
    expect(got?.name).toBe('plan.2.0.0.json')
    expect(errors).toEqual([])
  })

  test('JCR-16: switching after a file is read changes the step 2 and step 3 words too', async ({ page }) => {
    await open(page)
    await load(page, { name: 'renewal.json', text: NOTES_TEXT })
    const { notes } = expectedOf(JSON.parse(NOTES_TEXT))
    expect(await downloadOf(page, 'en')).not.toBeNull()
    for (const lang of ['ja', 'en'] as const) {
      await page.getByRole('button', { name: TAB[lang], exact: true }).click()
      const text = await shownWith(page, ...['JCW-11', 'JCW-12', 'JCW-13', 'JCW-17', 'JCW-25'].map((id) => word(id, lang)),
        versionWord(ALPHA_ROW, lang), word('JCW-27', lang, { 件数: String(notes.length) }))
      const other: Lang = lang === 'en' ? 'ja' : 'en'
      for (const id of ['JCW-12', 'JCW-25']) expect(text, `${id} (${other}) is gone`).not.toContain(word(id, other))
      expect(text).not.toContain(versionWord(ALPHA_ROW, other))
      await expect.poll(async () => (await optionsOf(page)).options.map(normalized)).toEqual([versionWord(BETA_ROW, lang)].map(normalized))
    }
  })

  test('JCR-16: a refusal word switches language too', async ({ page }) => {
    await open(page)
    await load(page, { name: 'new.json', text: BETA_TEXT })
    await shownWith(page, word('JCW-20', 'en'))
    await page.getByRole('button', { name: TAB.ja, exact: true }).click()
    const text = await shownWith(page, word('JCW-20', 'ja'))
    expect(text).not.toContain(word('JCW-20', 'en'))
  })
})

test.describe('JCP-5 / JCP-6 / JCR-17..JCR-19 converting one file (file://, JCR-13)', () => {
  test('JCR-17: before a convertible file, steps 2 and 3 look disabled and the button is disabled', async ({ page }) => {
    await open(page)
    const step1 = await lookOf(stepHeading(page, 'JCW-6', 'en'))
    const step2Before = await lookOf(stepHeading(page, 'JCW-9', 'en'))
    const step3Before = await lookOf(stepHeading(page, 'JCW-14', 'en'))
    await expect(convertButton(page, 'en')).toBeDisabled()
    expect(step2Before, 'step 2 does not look like the live step 1').not.toBe(step1)
    expect(step3Before, 'step 3 does not look like the live step 1').not.toBe(step1)
    await load(page, { name: 'plan.json', text: ALPHA_TEXT })
    await expect(convertButton(page, 'en')).toBeEnabled()
    await expect.poll(() => lookOf(stepHeading(page, 'JCW-9', 'en')), { message: 'step 2 looks live after a convertible file' }).not.toBe(step2Before)
    await expect.poll(() => lookOf(stepHeading(page, 'JCW-14', 'en')), { message: 'step 3 looks live after a convertible file' }).not.toBe(step3Before)
  })

  test('JCP-4: the pick button chooses .json files', async ({ page }) => {
    await open(page)
    const accept = (await page.locator('input[type=file]').getAttribute('accept')) ?? ''
    expect(accept.split(',').map((one) => one.trim().toLowerCase())).toContain('.json')
    await expect(page.getByRole('button', { name: word('JCW-8', 'en'), exact: true })).toBeVisible()
  })

  for (const lang of LANGS) {
    test(`JCP-5 / JCR-7: an alpha file shows its name and version; only the newest version is offered and chosen (${lang})`, async ({ page }) => {
      await open(page, lang)
      await load(page, { name: 'plan.json', text: ALPHA_TEXT })
      const text = await shownWith(page, ...['JCW-11', 'JCW-12', 'JCW-13'].map((id) => word(id, lang)), 'plan.json',
        versionWord(ALPHA_ROW, lang), `${word('JCW-17', lang)} plan.2.0.0.json`)
      expect(text, 'JCW-10 is gone once a file is read').not.toContain(word('JCW-10', lang))
      const newer = [BETA_ROW]
      expect(newer.map((row) => row.name), 'JCR-7: only the newest version is a target').toEqual(['2.0.0'])
      await expect.poll(async () => (await optionsOf(page)).options.map(normalized)).toEqual(newer.map((row) => normalized(versionWord(row, lang))))
      expect((await optionsOf(page)).selected, 'the newest version is the default').toBe(newer.length - 1)
    })
  }

  for (const lang of LANGS) {
    test(`JCP-5 / JCR-29: an early beta file shows its version, GRS JSON 2.0.0 is the only target, the download is JCS-2, JCS-3 and JCS-4 (${lang})`, async ({ page }) => {
      await open(page, lang)
      // Why: JCR-8 drops the trailing version name of table 1 ('.beta') before it adds the target's name.
      await load(page, { name: 'plan.beta.json', text: EARLY_BETA_TEXT })
      await shownWith(page, versionWord(EARLY_BETA_ROW, lang), `${word('JCW-17', lang)} plan.2.0.0.json`)
      await expect.poll(async () => (await optionsOf(page)).options.map(normalized)).toEqual([normalized(word('JCW-18', lang, { 'ファイルの grsJsonVersion の値': '2.0.0' }))])
      const got = await downloadOf(page, lang)
      expect(got?.name).toBe('plan.2.0.0.json')
      expect(got?.bytes.equals(newestOf(JSON.parse(EARLY_BETA_TEXT)).bytes), 'JCR-9 bytes').toBe(true)
      await shownWith(page, word('JCW-25', lang), word('JCW-28', lang))
    })

    for (const value of ['2.0.0', '2.10.0']) {
      test(`JCW-18 / JCR-28: a file of grsJsonVersion ${value} shows GRS JSON ${value} and needs no conversion (${lang})`, async ({ page }) => {
        await open(page, lang)
        await load(page, { name: 'new.json', text: JSON.stringify({ ...JSON.parse(BETA_TEXT), grsJsonVersion: value }) })
        const text = await shownWith(page, normalized(`GRS JSON ${value}`), word('JCW-20', lang))
        expect(text, 'JCW-18 shows the value once, without the key').not.toContain(`grsJsonVersion ${value}`)
        await expect(convertButton(page, lang)).toBeDisabled()
      })
    }

    // Spec: SCN-990, JCR-54
    for (const value of ['2.0.0', '2.10.0']) {
      test(`SCN-990: a ${value} file with the places before the release is converted to GRS JSON 2.0.0 (${lang})`, async ({ page }) => {
        const before = { ...beforeRelocationOf(JSON.parse(EARLY_BETA_TEXT)).doc, grsJsonVersion: value }
        await open(page, lang)
        await load(page, { name: 'plan.json', text: JSON.stringify(before) })
        const text = await shownWith(page, normalized(`GRS JSON ${value}`), `${word('JCW-17', lang)} plan.2.0.0.json`)
        expect(text).not.toContain(word('JCW-20', lang))
        await expect.poll(async () => (await optionsOf(page)).options.map(normalized)).toEqual([normalized(versionWord(BETA_ROW, lang))])
        const got = await downloadOf(page, lang)
        expect(JSON.parse(got?.bytes.toString('utf8') ?? 'null')).toEqual({ ...JSON.parse(BETA_TEXT), grsJsonVersion: value })
        await shownWith(page, word('JCW-25', lang), word('JCW-28', lang))
      })
    }

    // Spec: SCN-992, JCR-55
    test(`SCN-992: a file whose task groups form no tree is refused with the id of the task group, and nothing is downloaded (${lang})`, async ({ page }) => {
      const before = beforeRelocationOf(JSON.parse(EARLY_BETA_TEXT)).doc
      const [first] = before.scheduleData.taskGroups
      first.parentTaskGroupId = '00000000-0000-4000-8000-000000000000'
      await open(page, lang)
      await load(page, { name: 'plan.json', text: JSON.stringify(before) })
      expect(await downloadOf(page, lang)).toBeNull()
      await shownWith(page, `The parent of the task group ${first.id} does not exist.`)
    })

    for (const value of ['1.0.0', '1.10.0']) {
      test(`JCR-28 / JCR-7: a file of grsJsonVersion ${value} shows its value and converts to GRS JSON 2.0.0 (${lang})`, async ({ page }) => {
        await open(page, lang)
        await load(page, { name: 'old.json', text: JSON.stringify({ ...JSON.parse(BETA_TEXT), grsJsonVersion: value }) })
        await shownWith(page, normalized(`GRS JSON ${value}`), `${word('JCW-17', lang)} old.2.0.0.json`)
        await expect.poll(async () => (await optionsOf(page)).options.map(normalized)).toEqual([normalized(versionWord(BETA_ROW, lang))])
        await expect(convertButton(page, lang)).toBeEnabled()
      })
    }
  }

  test('JCR-18 / JCR-9 / JCR-19: download name and bytes, JCW-25, and JCW-28 for no notes', async ({ page }) => {
    await open(page)
    await load(page, { name: 'plan.json', text: ALPHA_TEXT })
    const got = await downloadOf(page, 'en')
    expect(got?.name).toBe('plan.2.0.0.json')
    expect(got?.bytes.equals(expectedOf(JSON.parse(ALPHA_TEXT)).bytes), 'JCR-9 bytes').toBe(true)
    expect(got?.bytes[0], 'no BOM').not.toBe(0xef)
    const text = await shownWith(page, word('JCW-25', 'en'), word('JCW-28', 'en'))
    expect(text).not.toContain(wordHead('JCW-27', 'en'))
  })

  for (const lang of LANGS) {
    test(`JCR-19: notes in English, in a list headed JCW-27 with the count, closed at first (${lang})`, async ({ page }) => {
      await open(page, lang)
      await load(page, { name: 'renewal.json', text: NOTES_TEXT })
      const { notes, bytes } = expectedOf(JSON.parse(NOTES_TEXT))
      expect(notes.length).toBeGreaterThan(0)
      const got = await downloadOf(page, lang)
      expect(got?.bytes.equals(bytes)).toBe(true)
      const heading = word('JCW-27', lang, { 件数: String(notes.length) })
      const closed = await shownWith(page, word('JCW-25', lang), heading)
      for (const note of notes) expect(closed, 'the list starts closed').not.toContain(normalized(note))
      expect(closed).not.toContain(word('JCW-28', lang))
      // Step: open the list by its heading.
      await page.getByText(heading, { exact: true }).click()
      await shownWith(page, ...notes.map(normalized))
    })
  }

  test('JCR-20: a new file clears the state of the previous one', async ({ page }) => {
    await open(page)
    await load(page, { name: 'renewal.json', text: NOTES_TEXT })
    expect(await downloadOf(page, 'en')).not.toBeNull()
    await load(page, { name: 'second.json', text: ALPHA_TEXT })
    let text = await shownWith(page, 'second.json', `${word('JCW-17', 'en')} second.2.0.0.json`)
    expect(text).not.toContain('renewal.json')
    expect(text).not.toContain('renewal.2.0.0.json')
    expect(text, 'the result word is gone').not.toContain(word('JCW-25', 'en'))
    expect(text, 'the notes are gone').not.toContain(wordHead('JCW-27', 'en'))
    expect(text).not.toContain(word('JCW-28', 'en'))
    await load(page, { name: 'third.json', text: BETA_TEXT })
    text = await shownWith(page, word('JCW-20', 'en'))
    expect(text).not.toContain('second.json')
    expect(text).not.toContain('second.2.0.0.json')
    expect(text).not.toContain(versionWord(ALPHA_ROW, 'en'))
    await expect(convertButton(page, 'en')).toBeDisabled()
    await load(page, { name: 'fourth.json', text: ALPHA_TEXT })
    text = await shownWith(page, 'fourth.json', `${word('JCW-17', 'en')} fourth.2.0.0.json`)
    expect(text).not.toContain(word('JCW-20', 'en'))
    await expect(convertButton(page, 'en')).toBeEnabled()
  })

  test('JCR-20: a file that is read slowly does not take the place of the file chosen after it', async ({ page }) => {
    await open(page)
    await page.evaluate(() => {
      const readNow = File.prototype.text
      const held: (() => void)[] = []
      Object.assign(window, { releaseSlowFiles: () => held.forEach((go) => go()) })
      File.prototype.text = function (this: File) {
        return this.name.startsWith('slow') ? new Promise<void>((go) => held.push(go)).then(() => (this.name.includes('broken') ? Promise.reject(new Error('unreadable')) : readNow.call(this))) : readNow.call(this)
      }
    })
    await load(page, { name: 'slow.json', text: BETA_TEXT })
    await load(page, { name: 'slow-broken.json', text: BETA_TEXT })
    await load(page, { name: 'chosen.json', text: ALPHA_TEXT })
    await shownWith(page, 'chosen.json', 'chosen.2.0.0.json')
    await page.evaluate(async () => {
      (window as unknown as { releaseSlowFiles: () => void }).releaseSlowFiles()
      // Why: a macrotask after the release lets every read that was held end.
      await new Promise((go) => setTimeout(go, 200))
    })
    expect(await shownText(page)).not.toContain('slow')
    await expect(convertButton(page, 'en')).toBeEnabled()
    expect((await downloadOf(page, 'en'))?.name).toBe('chosen.2.0.0.json')
  })

  test('JCR-8: the output names of the example table, on the page and in the download', async ({ page }) => {
    await open(page)
    for (const { from, out } of NAME_EXAMPLES) {
      await load(page, { name: from, text: ALPHA_TEXT })
      await shownWith(page, `${word('JCW-17', 'en')} ${out}`)
      const got = await downloadOf(page, 'en')
      expect(got?.name, from).toBe(out)
    }
  })
})

test.describe('JCW-20..JCW-26 refusals', () => {
  const cases: { name: string; file: FileSpec; expected: (lang: Lang) => string }[] = [
    { name: 'JCW-20 a file already at the newest version', file: { name: 'new.json', text: BETA_TEXT }, expected: (lang) => word('JCW-20', lang) },
    {
      name: 'JCW-21 an unknown schemaVersion', file: { name: 'u.json', text: '{"schemaVersion":"2020-01-01T00:00:00Z"}' },
      expected: (lang) => word('JCW-21', lang, { キー: 'schemaVersion', 値: '2020-01-01T00:00:00Z' }),
    },
    {
      name: 'JCW-21 both keys unknown: schemaVersionUtc is named', file: { name: 'u2.json', text: '{"schemaVersion":"x1","schemaVersionUtc":"2099-01-01T00:00:00Z"}' },
      expected: (lang) => word('JCW-21', lang, { キー: 'schemaVersionUtc', 値: '2099-01-01T00:00:00Z' }),
    },
    { name: 'JCW-22 an array (not an object)', file: { name: 'a.json', text: '[1, 2]' }, expected: (lang) => word('JCW-22', lang) },
    { name: 'JCW-22 an object without any of the three keys', file: { name: 'o.json', text: '{"name":"x"}' }, expected: (lang) => word('JCW-22', lang) },
    ...['3.0.0', '1.0', '01.0.0', '1.0.0-beta', '2026-12-20T00:00:00Z'].map((value) => ({
      name: `JCW-21 an unknown grsJsonVersion ${value} (JCR-28 does not apply)`, file: { name: 'g.json', text: JSON.stringify({ grsJsonVersion: value }) },
      expected: (lang: Lang) => word('JCW-21', lang, { キー: 'grsJsonVersion', 値: value }),
    })),
    {
      name: 'JCW-21 all three keys unknown: grsJsonVersion is named', file: { name: 'u3.json', text: '{"schemaVersion":"x1","schemaVersionUtc":"x2","grsJsonVersion":"9.0.0"}' },
      expected: (lang) => word('JCW-21', lang, { キー: 'grsJsonVersion', 値: '9.0.0' }),
    },
    { name: 'JCW-23 not JSON', file: { name: 'b.json', text: '{ "schemaVersion": ' }, expected: (lang) => wordHead('JCW-23', lang) },
  ]
  for (const lang of LANGS) {
    for (const one of cases) {
      test(`JCR-4 / JCP-5: ${one.name} (${lang})`, async ({ page }) => {
        await open(page, lang)
        await load(page, one.file)
        const expected = normalized(one.expected(lang))
        await shownWith(page, expected)
        if (one.name.startsWith('JCW-23')) {
          await expect.poll(async () => {
            const text = await shownText(page)
            return text.slice(text.indexOf(expected) + expected.length).trim().length
          }, { message: 'the browser reason follows' }).toBeGreaterThan(0)
        }
        await expect(convertButton(page, lang)).toBeDisabled()
      })
    }
  }

  for (const lang of LANGS) {
    test(`JCR-18 / JCR-6: a stage refusal downloads nothing and shows JCW-26 with the stage reason (${lang})`, async ({ page }) => {
      await open(page, lang)
      await load(page, { name: 'refused.json', text: REFUSED_TEXT })
      await expect(convertButton(page, lang)).toBeEnabled()
      expect(await downloadOf(page, lang)).toBeNull()
      const text = await shownWith(page, normalized(word('JCW-26', lang, { 理由: REFUSED_MESSAGE })))
      expect(text).not.toContain(word('JCW-25', lang))
    })
  }
})

test.describe('JCR-14 one file at a time, drops', () => {
  test('JCR-14: several files dropped: only the first is read', async ({ page }) => {
    await open(page)
    const zone = page.getByText(word('JCW-7', 'en'), { exact: true })
    await dropOn(zone, [{ name: 'first.json', text: ALPHA_TEXT }, { name: 'second.json', text: BETA_TEXT }])
    const text = await shownWith(page, 'first.json', 'first.2.0.0.json')
    expect(text).not.toContain('second.json')
    expect(text).not.toContain(word('JCW-20', 'en'))
    const got = await downloadOf(page, 'en')
    expect(got?.name).toBe('first.2.0.0.json')
  })

  test('JCR-14: a file dropped outside the drop zone does not make the browser leave the page', async ({ page }) => {
    await open(page)
    for (const target of [stepHeading(page, 'JCW-2', 'en'), page.getByText(word('JCW-39', 'en'), { exact: true }), page.locator('body')]) {
      const done = await dropOn(target, [{ name: 'outside.json', text: ALPHA_TEXT }])
      expect(done, 'dragover and drop are cancelled, so the browser opens nothing').toEqual({ over: true, drop: true })
    }
    expect(page.url()).toBe(PAGE_URL)
  })
})

test.describe('JCR-12 / JCR-13 no traffic, self-contained', () => {
  test('JCR-12: a whole session (open, switch, read, convert, download) asks for nothing but the page itself', async ({ page }) => {
    const requests: string[] = []
    page.on('request', (asked) => requests.push(asked.url()))
    const violations: string[] = []
    page.on('console', (message) => { if (/Content Security Policy/i.test(message.text())) violations.push(message.text()) })
    await page.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', (event) => console.error(`Content Security Policy violation: ${event.violatedDirective} ${event.blockedURI}`))
    })
    await open(page, 'ja')
    await page.getByRole('button', { name: TAB.en, exact: true }).click()
    await load(page, { name: 'renewal.json', text: NOTES_TEXT })
    expect(await downloadOf(page, 'en')).not.toBeNull()
    await page.getByText(word('JCW-27', 'en', { 件数: String(expectedOf(JSON.parse(NOTES_TEXT)).notes.length) }), { exact: true }).click()
    await page.waitForTimeout(500)
    const foreign = requests.filter((url) => url.split(/[?#]/)[0] !== PAGE_URL && !url.startsWith('blob:') && !url.startsWith('data:'))
    expect(foreign).toEqual([])
    expect(violations).toEqual([])
  })

  test('JCR-12: the CSP is default-src none, hashes only for the own style and script, base-uri and form-action none', async ({ page }) => {
    await open(page)
    const found = await page.evaluate(() => ({
      csp: document.querySelector('meta[http-equiv="Content-Security-Policy" i]')?.getAttribute('content') ?? '',
      scripts: [...document.querySelectorAll('script')].map((s) => ({ src: s.getAttribute('src'), text: s.textContent ?? '' })),
      styles: [...document.querySelectorAll('style')].map((s) => s.textContent ?? ''),
      sheets: [...document.querySelectorAll('link')].map((l) => l.outerHTML),
      sources: [...document.querySelectorAll('[src]')].map((e) => e.getAttribute('src') ?? ''),
    }))
    const directives = new Map(found.csp.split(';').map((part) => part.trim()).filter(Boolean).map((part) => {
      const [name = '', ...values] = part.split(/\s+/)
      return [name.toLowerCase(), values] as const
    }))
    expect(directives.get('default-src')).toEqual(["'none'"])
    expect(directives.get('base-uri')).toEqual(["'none'"])
    expect(directives.get('form-action')).toEqual(["'none'"])
    const hash = (text: string): string => `'sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}'`
    expect(found.scripts.every((s) => s.src === null), 'no outside script').toBe(true)
    expect([...(directives.get('script-src') ?? [])].sort()).toEqual([...new Set(found.scripts.map((s) => hash(s.text)))].sort())
    expect([...(directives.get('style-src') ?? [])].sort()).toEqual([...new Set(found.styles.map(hash))].sort())
    for (const name of [...directives.keys()].filter((one) => !['default-src', 'base-uri', 'form-action', 'script-src', 'style-src'].includes(one))) {
      expect(directives.get(name), `${name} opens nothing`).toEqual(["'none'"])
    }
    expect(found.sheets, 'no outside stylesheet or font').toEqual([])
    expect(found.sources, 'no outside image or script').toEqual([])
  })

  test('JCR-12 / JCP-7 / JCP-8: the GitHub and Node.js guides are plain links in a new tab with rel noreferrer noopener', async ({ page }) => {
    await open(page)
    const links = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => ({
      href: (a as HTMLAnchorElement).href, target: a.getAttribute('target'), rel: (a.getAttribute('rel') ?? '').split(/\s+/), text: (a as HTMLElement).innerText,
    })))
    const hrefs = links.map((one) => one.href)
    for (const url of [README_URL, FOLDER_URL, NODE_URL]) expect(hrefs).toContain(url)
    expect(links.find((one) => one.href === NODE_URL)?.text).toBe('Node.js')
    expect(links.filter((one) => one.href === README_URL).map((one) => one.text)).toContain('README.md')
    for (const one of links.filter((link) => /^https?:/.test(link.href))) {
      expect(one.target, one.href).toBe('_blank')
      expect(one.rel, one.href).toEqual(expect.arrayContaining(['noreferrer', 'noopener']))
    }
  })

  test('JCR-11 / JCR-13: the page is the one file docs/grs-json-converter/index.html and works over http as over file://', async ({ page }) => {
    const { createServer } = await import('node:http')
    const body = readFileSync(PAGE_FILE)
    const server = createServer((_asked, answer) => {
      answer.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      answer.end(body)
    })
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
    try {
      const address = server.address()
      const port = typeof address === 'object' && address ? address.port : 0
      await page.goto(`http://127.0.0.1:${String(port)}/grs-json-converter/`)
      await load(page, { name: 'renewal.json', text: NOTES_TEXT })
      const overHttp = await downloadOf(page, 'en')
      await page.goto(PAGE_URL)
      await load(page, { name: 'renewal.json', text: NOTES_TEXT })
      const overFile = await downloadOf(page, 'en')
      expect(overHttp?.name).toBe('renewal.2.0.0.json')
      expect(overFile?.name).toBe(overHttp?.name)
      expect(overFile?.bytes.equals(overHttp?.bytes ?? Buffer.alloc(0))).toBe(true)
    } finally {
      server.close()
    }
  })
})

test.describe('JCR-1 the page and the command make the same bytes', () => {
  for (const sample of [{ name: 'plan.json', text: ALPHA_TEXT }, { name: 'renewal.json', text: NOTES_TEXT }]) {
    test(`JCR-1: ${sample.name}`, async ({ page }) => {
      await open(page)
      await load(page, sample)
      const got = await downloadOf(page, 'en')
      expect(got).not.toBeNull()
      expect(got?.bytes.equals(batchOutput(sample.name, sample.text))).toBe(true)
    })
  }
})

test.describe('JCR-15 / table 3 layout', () => {
  for (const lang of LANGS) {
    test(`JCR-15: body 16px / 1.7, no text under 12px, with a file read and the notes open (${lang})`, async ({ page }) => {
      await open(page, lang)
      await load(page, { name: 'renewal.json', text: NOTES_TEXT })
      expect(await downloadOf(page, lang)).not.toBeNull()
      await shownWith(page, word('JCW-25', lang), word('JCW-27', lang, { 件数: String(expectedOf(JSON.parse(NOTES_TEXT)).notes.length) }))
      await page.evaluate(() => { for (const one of document.querySelectorAll('details')) one.open = true })
      const found = await page.evaluate(() => {
        const body = getComputedStyle(document.body)
        const small = [...document.querySelectorAll('body *')]
          .filter((el) => el.checkVisibility() && [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim() !== ''))
          .map((el) => ({ tag: el.tagName, size: parseFloat(getComputedStyle(el).fontSize), text: (el.textContent ?? '').trim().slice(0, 40) }))
          .filter((one) => one.size < 12)
        return { size: body.fontSize, lineHeight: body.lineHeight, small }
      })
      expect(found.size).toBe('16px')
      expect(parseFloat(found.lineHeight) / 16).toBeCloseTo(1.7, 2)
      expect(found.small).toEqual([])
    })
  }

  test('JCR-15: light and dark colour schemes differ', async ({ page }) => {
    const colours = async (scheme: 'light' | 'dark'): Promise<string> => {
      await page.emulateMedia({ colorScheme: scheme })
      await open(page)
      return page.evaluate(() => {
        const style = getComputedStyle(document.body)
        const main = getComputedStyle(document.querySelector('main') ?? document.body)
        return JSON.stringify([style.backgroundColor, style.color, main.backgroundColor, main.color])
      })
    }
    expect(await colours('dark')).not.toBe(await colours('light'))
  })

  test('JCP-1..JCP-9: the parts stand in the order of table 3; the language tabs are at the top right', async ({ page }) => {
    await open(page)
    await page.setViewportSize({ width: 1280, height: 800 })
    const topOf = (text: string): Promise<number> =>
      page.getByText(text, { exact: false }).first().evaluate((el) => el.getBoundingClientRect().top + window.scrollY)
    const order = ['JCW-2', 'JCW-3', 'JCW-5', 'JCW-6', 'JCW-9', 'JCW-14', 'JCW-30', 'JCW-32', 'JCW-39']
    const tops: number[] = []
    for (const id of order) tops.push(await topOf(word(id, 'en').slice(0, 30)))
    expect(tops, order.join(' < ')).toEqual([...tops].sort((a, b) => a - b))
    for (const lang of LANGS) {
      const box = await page.getByRole('button', { name: TAB[lang], exact: true }).boundingBox()
      expect(box?.x ?? 0, `${TAB[lang]} is on the right`).toBeGreaterThan(640)
      expect(box?.y ?? 999, `${TAB[lang]} is at the top`).toBeLessThan(tops[0] ?? 0)
    }
  })

  test('JCP-3: the not-uploaded words JCW-5 sit in a frame that stands out', async ({ page }) => {
    await open(page)
    const framed = await page.getByText(word('JCW-5', 'en').slice(0, 26)).first().evaluate((el) => {
      const bodyBackground = getComputedStyle(document.body).backgroundColor
      for (let at: Element | null = el; at && at !== document.body; at = at.parentElement) {
        const style = getComputedStyle(at)
        const border = ['Top', 'Right', 'Bottom', 'Left'].some((side) => parseFloat(style.getPropertyValue(`border-${side.toLowerCase()}-width`)) > 0)
        const filled = style.backgroundColor !== 'rgba(0, 0, 0, 0)' && style.backgroundColor !== bodyBackground
        if (border || filled) return true
      }
      return false
    })
    expect(framed).toBe(true)
  })
})
