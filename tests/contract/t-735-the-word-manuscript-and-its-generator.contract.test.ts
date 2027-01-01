// File: t-735-the-word-manuscript-and-its-generator.contract.test: Table T-735 (FR-038): the word manuscript holds words only, the roster is raised from the requirements, and the words reach one src file.

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { pathToFileURL } from 'node:url'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { copyTree, type TreeCopy } from './t-735-tree-copy'

// Why: IDs no table holds, built at run time so check 44 does not count them as references.
const UNKNOWN_IC = ['IC', '999'].join('-')
const UNKNOWN_QN = ['QN', '999'].join('-')
const WORDS_SOURCE = join('docs', 'spec', '_source', 'display-words.json')
const NOTIFICATION_SOURCE = join('docs', 'spec', '_source', 'notification-reasons.json')
const GLOSSARY_TABLES = join('docs', 'spec', '_assets', 'tbl-glossary.md')
const CODE_CHECK = join('.claude', 'skills', 'spec-graph-check', 'check-screen-words-in-code.mjs')
const WORDS_GENERATOR = join('tools', 'generate_display_words.py')

const MANUSCRIPT = JSON.parse(readFileSync(join(process.cwd(), WORDS_SOURCE), 'utf8')) as Record<string, unknown>

interface CodeCheck {
  findingsOf(file: string, text: string, labels: ReadonlyMap<string, string>): readonly { readonly term: string }[]
}

let copy: TreeCopy | null = null
beforeAll(() => {
  copy = copyTree()
}, 120_000)
afterAll(() => copy?.remove())

const tree = (): TreeCopy => {
  if (copy === null) throw new Error('the tree copy was not made')
  return copy
}

/** @purity pure */
function holdsAWord(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(holdsAWord)
  if (value === null || typeof value !== 'object') return false
  const keys = Object.keys(value)
  return keys.includes('ja') || keys.includes('en') || Object.values(value).some(holdsAWord)
}

/** @purity semi-pure-mutable */
function filesUnder(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name)
    return statSync(path).isDirectory() ? filesUnder(path) : [path]
  })
}

describe('T-735 -- the manuscript holds words and no roster', () => {
  // Spec: IMPS-1352
  it('IMPS-1352: every entry of the manuscript carries a word, and the generator raises the roster from the tables -- a T-109 row the manuscript lacks stops it', () => {
    for (const [section, entries] of Object.entries(MANUSCRIPT)) {
      if (section === '$comment' || !Array.isArray(entries)) continue
      const bare = entries.filter((one) => !holdsAWord(one))
      expect(bare, `section ${section}: an entry without a word is a roster line`).toEqual([])
    }
    expect(tree().check(WORDS_GENERATOR).status, 'premise: the untouched copy passes').toBe(0)
    const tables = tree().read(GLOSSARY_TABLES)
    const row = tables.split('\n').find((line) => line.startsWith('| IC-14 |'))
    expect(row, 'premise: table T-109 holds IC-14').toBeDefined()
    tree().write(GLOSSARY_TABLES, tables.replace(`${row}\n`, `${row}\n${(row ?? '').replace('| IC-14 |', `| ${UNKNOWN_IC} |`)}\n`))
    const run = tree().check(WORDS_GENERATOR)
    tree().write(GLOSSARY_TABLES, tables)
    expect(run.status).not.toBe(0)
    expect(run.said).toContain(UNKNOWN_IC)
  }, 120_000)
})

describe('T-735 -- where the words go', () => {
  // Spec: IMPS-1354
  it('IMPS-1354: the reason words of the manuscript reach exactly one file of src', () => {
    const reasons = (MANUSCRIPT['reasons'] as { text: { en: string } }[]).map((one) => one.text.en).filter((one) => one.length > 24)
    expect(reasons.length, 'premise: long enough words to look for').toBeGreaterThan(10)
    const src = join(process.cwd(), 'src')
    const carrying = filesUnder(src).filter((path) => {
      const text = readFileSync(path, 'utf8')
      return reasons.filter((word) => text.includes(JSON.stringify(word).slice(1, -1))).length > reasons.length / 2
    })
    expect(carrying.map((path) => relative(src, path).replace(/\\/g, '/'))).toEqual(['adapter/screen-renderer/display-words.json'])
  })

  // Spec: IMPS-1356
  it('IMPS-1356: the generator raises the reason and question roster from notification-reasons.json -- a question added there and not to the words stops it', () => {
    const notifications = tree().read(NOTIFICATION_SOURCE)
    const parsed = JSON.parse(notifications) as { questions: { id: string }[] }
    const fallback = parsed.questions.find((one) => one.id === 'QN-8')
    expect(fallback, 'premise: QN-8 is in the manuscript').toBeDefined()
    parsed.questions.push({ ...(fallback as { id: string }), id: UNKNOWN_QN })
    tree().write(NOTIFICATION_SOURCE, JSON.stringify(parsed, null, 2))
    const run = tree().check(WORDS_GENERATOR)
    tree().write(NOTIFICATION_SOURCE, notifications)
    expect(run.status).not.toBe(0)
    expect(run.said).toContain(UNKNOWN_QN)
  }, 120_000)
})

// Spec: IMPS-2423
// Why: Japanese prose touches the key name, as escapes: "Ctrl wo osu", "sentaku-chuu no Ctrl", "Option wo osu".
const KEY_NAMES_IN_PROSE: readonly (readonly [string, string])[] = [
  ['Ctrl followed by Japanese', 'Ctrl\u3092\u62bc\u3059'],
  ['Ctrl between Japanese', '\u9078\u629e\u4e2d\u306eCtrl\u30ad\u30fc'],
  ['Cmd between Japanese', '\u9078\u629e\u4e2d\u306eCmd\u30ad\u30fc'],
  ['Alt followed by Japanese', 'Alt\u3092\u62bc\u3059'],
  ['Option followed by Japanese', 'Option\u3092\u62bc\u3059'],
  ['Option alone', 'Hold Option and drag'],
  ['Control before a plus, after Japanese', '\u9078\u629e\u4e2d\u306eControl+P'],
  ['Ctrl in an English sentence', 'Press Ctrl+P to print'],
]

/** @purity non-pure */
function expectTheGeneratorStops(section: string, field: string, language: 'ja' | 'en', added: string): void {
  const words = tree().read(WORDS_SOURCE)
  const parsed = JSON.parse(words) as Record<string, Record<string, unknown>[]>
  const entry = (parsed[section] ?? []).find((one) => one[field] !== undefined)
  if (entry === undefined) throw new Error(`premise: ${section} holds a ${field}`)
  const held = entry[field] as Readonly<Record<'ja' | 'en', string>>
  entry[field] = { ...held, [language]: `${held[language]}${added}` }
  tree().write(WORDS_SOURCE, JSON.stringify(parsed, null, 1))
  const run = tree().check(WORDS_GENERATOR)
  tree().write(WORDS_SOURCE, words)
  expect(run.status).not.toBe(0)
  expect(run.said).toContain(`${section}/${String(entry['specTableRowId'])}/${field}`)
  expect(run.said).toContain('IMPS-2423')
}

describe('IMPS-2423 -- a key name that changes with the primary modifier is written in keyNotation alone', () => {
  it.each([
    ['a hint that spells Ctrl', 'icons', 'hint', ' (Ctrl+P)'],
    ['a hint that spells Cmd', 'icons', 'hint', ' (Cmd+P)'],
    ['a hint that spells Alt', 'icons', 'hint', ' (Alt+P)'],
    ['a hint that holds a mark no reader replaces', 'icons', 'hint', ' ({primaryModifier}+P)'],
    ['a mouse press that spells Ctrl', 'assignments', 'press', ' Ctrl+P'],
    ['a question that spells the reload keys', 'questions', 'text', ' Ctrl+F5'],
  ])('IMPS-2423: %s stops the generator, which names the section and the row', (_case, section, field, added) => {
    expectTheGeneratorStops(section, field, 'en', added)
  }, 120_000)

  it.each(KEY_NAMES_IN_PROSE)('IMPS-2423: %s in a Japanese hint stops the generator', (_case, added) => {
    expectTheGeneratorStops('icons', 'hint', 'ja', added)
  }, 120_000)

  it.each(KEY_NAMES_IN_PROSE)('IMPS-2423: %s in a string or a template of src/ is a finding of check 98', async (_case, spelled) => {
    const check = (await import(pathToFileURL(join(process.cwd(), CODE_CHECK)).href)) as CodeCheck
    for (const literal of [JSON.stringify(spelled), `\`${spelled} \${1}\``]) {
      const found = check.findingsOf('src/one.ts', `export const text = ${literal}\n`, new Map())
      expect(found.map((one) => one.term), literal).toEqual(['key-name-literal'])
    }
  })

  it('IMPS-2423: check 98 leaves the marks, the word Command Palette and longer words alone', async () => {
    const check = (await import(pathToFileURL(join(process.cwd(), CODE_CHECK)).href)) as CodeCheck
    const text = "export const texts = ['{primaryModifier}+P', 'Command Palette', 'Alternative', 'Options', 'isCtrlPressed']\n"
    expect(check.findingsOf('src/one.ts', text, new Map())).toEqual([])
  })
})
