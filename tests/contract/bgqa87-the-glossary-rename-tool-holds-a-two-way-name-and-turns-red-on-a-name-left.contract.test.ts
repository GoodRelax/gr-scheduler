// File: bgqa87-the-glossary-rename-tool-holds-a-two-way-name-and-turns-red-on-a-name-left.contract.test: BGQA87: tools/apply_glossary_renames.py applies the chosen renames, holds a former name that two renames send to two names, and --check turns red while a former name is left.

import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

const TOOL_RUN_TIMEOUT_MS = 20_000
vi.setConfig({ testTimeout: TOOL_RUN_TIMEOUT_MS })

const GLOSSARY = 'docs/spec/_source/glossary.json'
const SPEC_NOTE = 'docs/spec/notes.md'
const TEST_NOTE = 'tests/unit/quote.test.ts'
const KEEP_LIST = 'tools/rename/glossary-rename-keeps.tsv'
const RENAME_VERSION = 'BGQA87-FIXTURE'

interface Ran {
  readonly status: number | null
  readonly out: string
}

interface Rename {
  readonly from: string
  readonly version: string
  readonly xLanguage: string
  readonly xAppliedToSpec?: boolean
}

interface Term {
  readonly key: string
  readonly label: { readonly en: string; readonly ja: string }
  readonly xUses: readonly string[]
  readonly renames: readonly Rename[]
}

const pending = (from: string): Rename => ({ from, version: RENAME_VERSION, xLanguage: 'ja', xAppliedToSpec: false })

const term = (key: string, ja: string, from: string): Term => ({
  key,
  label: { en: key, ja },
  xUses: ['spec'],
  renames: [pending(from)],
})

const WINDOW = term('alphaWindow', 'アルファ窓', '古い窓')
const HOLLOW = term('hollowRing', '白い輪', '輪')
const FILLED = term('filledRing', '黒い輪', '輪')

const trees: string[] = []

const treeWith = (terms: readonly Term[], files: Readonly<Record<string, string>>): string => {
  const root = mkdtempSync(join(tmpdir(), 'bgqa87-rename-'))
  trees.push(root)
  const all: Record<string, string> = { ...files, [GLOSSARY]: `${JSON.stringify({ terms }, null, 1)}\n` }
  for (const [path, text] of Object.entries(all)) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text, 'utf8')
  }
  return root
}

const run = (root: string, ...argv: readonly string[]): Ran => {
  const body = [
    'import sys',
    "sys.path.insert(0, 'tools')",
    'import apply_glossary_renames as tool',
    'tool.set_root(sys.argv[1])',
    'sys.exit(tool.main(sys.argv[2:]))',
  ].join('\n')
  const ran = spawnSync('python', ['-c', body, root, ...argv], {
    cwd: process.cwd(),
    encoding: 'utf8',
    env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
  })
  expect(ran.error, 'python could not be started').toBeUndefined()
  return { status: ran.status, out: `${ran.stdout}${ran.stderr}` }
}

const read = (root: string, path: string): string => readFileSync(join(root, path), 'utf8')

const renamesOf = (root: string, key: string): readonly Rename[] =>
  (JSON.parse(read(root, GLOSSARY)) as { readonly terms: readonly Term[] }).terms.find((t) => t.key === key)?.renames ?? []

afterEach(() => {
  for (const root of trees.splice(0)) rmSync(root, { recursive: true, force: true })
})

describe('BGQA87: a former name left after a rename turns --check red', () => {
  it('green after apply, red again once a delimited former name is written back', () => {
    const root = treeWith([WINDOW], { [SPEC_NOTE]: '| A-1 | 古い窓 |\n本文の「古い窓」を開く。\n' })
    const before = run(root, '--check')
    expect(before.status, before.out).toBe(1)
    expect(before.out).toContain('left        2  docs/spec/notes.md')

    const applied = run(root, 'apply')
    expect(applied.status, applied.out).toBe(0)
    expect(read(root, SPEC_NOTE)).toBe('| A-1 | アルファ窓 |\n本文の「アルファ窓」を開く。\n')
    expect(renamesOf(root, 'alphaWindow')[0]?.xAppliedToSpec, 'the applied rename drops its pending mark').toBeUndefined()

    const green = run(root, '--check', '--version', RENAME_VERSION)
    expect(green.status, green.out).toBe(0)

    mkdirSync(dirname(join(root, TEST_NOTE)), { recursive: true })
    writeFileSync(join(root, TEST_NOTE), "expect(cell).toBe('古い窓')\n", 'utf8')
    const red = run(root, '--check', '--version', RENAME_VERSION, '--list')
    expect(red.status, red.out).toBe(1)
    expect(red.out).toContain(`left   ${TEST_NOTE}:1 古い窓`)
  })

  it('a former name written back after apply turns the plain --check red, with no --version', () => {
    const root = treeWith([WINDOW], { [SPEC_NOTE]: '| A-1 | 古い窓 |\n' })
    const applied = run(root, 'apply')
    expect(applied.status, applied.out).toBe(0)
    const green = run(root, '--check')
    expect(green.status, green.out).toBe(0)

    mkdirSync(dirname(join(root, TEST_NOTE)), { recursive: true })
    writeFileSync(join(root, TEST_NOTE), "expect(cell).toBe('古い窓')\n", 'utf8')
    const red = run(root, '--check', '--list')
    expect(red.status, red.out).toBe(1)
    expect(red.out).toContain(`left   ${TEST_NOTE}:1 古い窓`)
  })

  it('a row of the keep list keeps a quote that means something else, and a row whose line is gone is listed', () => {
    const quote = "expect(text).toContain('古い窓')"
    const root = treeWith([WINDOW], {
      [SPEC_NOTE]: '本文の「アルファ窓」を開く。\n',
      [TEST_NOTE]: `  ${quote}\n`,
      [KEEP_LIST]: `path\tname\tline\twhy\n${TEST_NOTE}\t古い窓\t${quote}\tthe name of a ruling text, not the window\n`,
    })
    const kept = run(root, '--check')
    expect(kept.status, kept.out).toBe(0)

    writeFileSync(join(root, TEST_NOTE), "  expect(text).toContain('古い窓').toBeTruthy()\n", 'utf8')
    const moved = run(root, '--check')
    expect(moved.status, 'the edited line is not kept any more').toBe(1)
    expect(moved.out).toContain(`stale  keep-list row whose line is gone: ${TEST_NOTE} 古い窓`)
  })
})

describe('BGQA87: apply judges only the chosen renames and holds a two-way former name', () => {
  const files = { [SPEC_NOTE]: '| A-1 | 古い窓 | 輪 |\n' }

  it('the two-way former name does not stop the other rename; its places are listed and stay as written', () => {
    const root = treeWith([WINDOW, HOLLOW, FILLED], files)
    const applied = run(root, 'apply')
    expect(applied.status, applied.out).toBe(0)
    expect(read(root, SPEC_NOTE)).toBe('| A-1 | アルファ窓 | 輪 |\n')
    expect(applied.out).toContain("HELD     輪 -> 白い輪  (hollowRing/ja): former name '輪' leads to '白い輪' and to '黒い輪'")
    expect(applied.out).toContain(`held   ${SPEC_NOTE}:1 delimited 輪`)
    expect(renamesOf(root, 'hollowRing')[0]?.xAppliedToSpec, 'a held rename stays pending').toBe(false)
    expect(renamesOf(root, 'filledRing')[0]?.xAppliedToSpec, 'a held rename stays pending').toBe(false)

    const check = run(root, '--check')
    expect(check.status, 'the held rename is still a former name left').toBe(1)
    expect(check.out).toContain('2 held')
  })

  it('apply --key on a held rename alone writes nothing and exits 1', () => {
    const root = treeWith([WINDOW, HOLLOW, FILLED], files)
    const refused = run(root, 'apply', '--key', 'hollowRing')
    expect(refused.status, refused.out).toBe(1)
    expect(refused.out).toContain('REFUSED  every chosen rename is held; nothing was written')
    expect(read(root, SPEC_NOTE)).toBe(files[SPEC_NOTE])
  })

  it('apply --key on the first of a chain (before -> middle, middle -> after) holds it, so one name never means two things', () => {
    const first = term('chainFirst', '中', '前')
    const second = term('chainSecond', '後', '中')
    const chain = { [SPEC_NOTE]: '| X | 前 | 中 |\n' }
    const root = treeWith([first, second], chain)
    const refused = run(root, 'apply', '--key', 'chainFirst')
    expect(refused.status, refused.out).toBe(1)
    expect(refused.out).toContain("the new name '中' is still the former name of the pending rename of chainSecond")
    expect(read(root, SPEC_NOTE)).toBe(chain[SPEC_NOTE])
    expect(renamesOf(root, 'chainFirst')[0]?.xAppliedToSpec).toBe(false)

    const both = run(root, 'apply', '--key', 'chainFirst', '--key', 'chainSecond')
    expect(both.status, both.out).toBe(0)
    expect(read(root, SPEC_NOTE), 'one pass: the two renames never chain').toBe('| X | 中 | 後 |\n')
    const green = run(root, '--check')
    expect(green.status, `the written middle is the new name of chainFirst, not a former name left\n${green.out}`).toBe(0)
  })

  it('while both renames of a chain are pending, the middle already written is a former name left', () => {
    const root = treeWith([term('chainFirst', '中', '前'), term('chainSecond', '後', '中')], { [SPEC_NOTE]: '| X | 中 |\n' })
    const red = run(root, '--check', '--list')
    expect(red.status, red.out).toBe(1)
    expect(red.out).toContain(`left   ${SPEC_NOTE}:1 中`)
  })

  it('apply with no --key applies a chain in one pass', () => {
    const root = treeWith([term('chainFirst', '中', '前'), term('chainSecond', '後', '中')], { [SPEC_NOTE]: '| X | 前 | 中 |\n' })
    const applied = run(root, 'apply')
    expect(applied.status, applied.out).toBe(0)
    expect(read(root, SPEC_NOTE)).toBe('| X | 中 | 後 |\n')
    const green = run(root, '--check')
    expect(green.status, green.out).toBe(0)
  })

  it('apply --key applies the chosen term only', () => {
    const other = term('betaWindow', 'ベータ窓', '別の窓')
    const root = treeWith([WINDOW, other, HOLLOW, FILLED], { [SPEC_NOTE]: '| A-1 | 古い窓 | 別の窓 | 輪 |\n' })
    const applied = run(root, 'apply', '--key', 'betaWindow')
    expect(applied.status, applied.out).toBe(0)
    expect(read(root, SPEC_NOTE)).toBe('| A-1 | 古い窓 | ベータ窓 | 輪 |\n')
    expect(renamesOf(root, 'alphaWindow')[0]?.xAppliedToSpec).toBe(false)
  })

  it('apply --dry-run writes nothing and counts what apply would do', () => {
    const root = treeWith([WINDOW, HOLLOW, FILLED], files)
    const glossary = read(root, GLOSSARY)
    const dry = run(root, 'apply', '--dry-run')
    expect(dry.status, dry.out).toBe(0)
    expect(read(root, SPEC_NOTE)).toBe(files[SPEC_NOTE])
    expect(read(root, GLOSSARY)).toBe(glossary)
    expect(dry.out).toContain('apply    古い窓 -> アルファ窓  (alphaWindow/ja): delimited 1 in 1 file(s)')
    expect(dry.out).toContain('SUMMARY  3 rename(s): apply would replace 1 delimited name(s); 2 held')
  })

  it('apply --dry-run --rows tries an unrecorded word rename and keeps the words it names', () => {
    const root = treeWith([], { [SPEC_NOTE]: '暦を選ぶ。暦日で数える。「暦」\n' })
    writeFileSync(join(root, 'rows.tsv'), 'key\tlanguage\tnew\told\tbasis\tkeep\n\tja\tカレンダー\t暦\tJDG-1\t暦日\n', 'utf8')
    const dry = run(root, 'apply', '--dry-run', '--rows', join(root, 'rows.tsv'))
    expect(dry.status, dry.out).toBe(0)
    expect(dry.out).toContain('apply    暦 -> カレンダー  ((word)/ja): delimited 1 in 1 file(s), loose 1 (1 inside kept words)')
    expect(read(root, SPEC_NOTE)).toBe('暦を選ぶ。暦日で数える。「暦」\n')
  })

  it('--rows without --dry-run is refused', () => {
    const root = treeWith([WINDOW], files)
    const refused = run(root, 'apply', '--rows', join(root, 'rows.tsv'))
    expect(refused.status, refused.out).toBe(2)
  })
})
