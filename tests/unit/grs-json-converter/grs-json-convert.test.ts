// File: grs-json-convert.test: the batch command of the GRS JSON Version Converter, spawned as a black box against its spec.

import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  chmodSync, chownSync, cpSync, existsSync, linkSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, toNamespacedPath } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import { ALPHA_SCHEMA_VERSION, convertAlphaToBeta } from '../../../tools/grs-json-converter/alpha-to-beta.mjs'
import { convertEarlyBetaToSemver } from '../../../tools/grs-json-converter/early-beta-to-semver.mjs'
import { relocateSettingsInSemver2 } from '../../../tools/grs-json-converter/relocate-settings-in-2.mjs'
import { convertSemver1ToSemver2 } from '../../../tools/grs-json-converter/semver-1-to-2.mjs'
import { betaOpenRefusals } from './beta-opens'

type Obj = Record<string, any>

const ROOT = process.cwd()
const TOOL_DIR = join(ROOT, 'tools', 'grs-json-converter')
const COMMAND = join(TOOL_DIR, 'grs-json-convert.mjs')
const SPEC_TEXT = readFileSync(join(TOOL_DIR, 'spec', 'grs-json-converter-spec-ja.md'), 'utf8').replace(/\r\n/g, '\n')
const SPEC_LINES = SPEC_TEXT.split('\n')

const readText = (path: string): string => readFileSync(path, 'utf8').replace(/^﻿/, '')
const readJson = (path: string): any => JSON.parse(readText(path))

const CHANGES: Obj[] = readJson(join(ROOT, 'docs', 'spec', '_source', 'grs-document.schema.json'))['x-grsChanges'] ?? []
// Why: JCV-2 is the one ledger row in the instant form; JCV-3 is the first ledger row in the semver form (JCR-3, CR-906), JCV-4 the first of major 2 (CR-943).
const INSTANT_ROWS: Obj[] = CHANGES.filter((row: Obj) => typeof row.grsJsonVersion === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(row.grsJsonVersion))
const BETA_VERSION: string = INSTANT_ROWS.length === 1 ? INSTANT_ROWS[0]?.grsJsonVersion : 'not exactly one x-grsChanges row in the UTC instant form'
const SEMVER_FORM = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
const SEMVER_VERSION: string = CHANGES.find((row: Obj) => typeof row.grsJsonVersion === 'string' && SEMVER_FORM.test(row.grsJsonVersion))?.grsJsonVersion ?? 'no x-grsChanges row in the semver form'
const NEWEST: string = CHANGES.find((row: Obj) => typeof row.grsJsonVersion === 'string' && SEMVER_FORM.test(row.grsJsonVersion) && row.grsJsonVersion.startsWith('2.'))?.grsJsonVersion ?? 'no x-grsChanges row of major 2'
const outName = (name: string): string => `${name.replace(/\.json$/i, '')}.${NEWEST}.json`

const ALPHA_SAMPLE = join(ROOT, 'studies', '85-grs-json-converter-page', 'alpha-sample.json')
const ALPHA_WITH_NOTES = join(ROOT, 'tests', 'fixtures', 'alpha', 'sample-small-website-renewal.ja.json')
const BETA_FIXTURE = join(ROOT, 'tests', 'fixtures', 'measuring-document.json')

const ALPHA_TEXT = readText(ALPHA_SAMPLE)
const ALPHA_DOC = JSON.parse(ALPHA_TEXT)

const earlyBetaOf = (alpha: unknown): { doc: Obj; notes: string[] } => {
  const result = convertAlphaToBeta(alpha, BETA_VERSION)
  if (!result.ok) throw new Error(`the sample is refused by JCS-1: ${result.message}`)
  return { doc: result.beta, notes: result.notes }
}
const semverOf = (earlyBeta: unknown): Obj => {
  const result = convertEarlyBetaToSemver(earlyBeta, BETA_VERSION, SEMVER_VERSION)
  if (!result.ok) throw new Error(`JCS-2 refuses: ${result.message}`)
  return result.doc
}
const newestOf = (semver: unknown): { doc: Obj; notes: string[] } => {
  const result = convertSemver1ToSemver2(semver, NEWEST)
  if (!result.ok) throw new Error(`JCS-3 refuses: ${result.message}`)
  const relocated = relocateSettingsInSemver2(result.doc)
  if (!relocated.ok) throw new Error(`JCS-4 refuses: ${relocated.message}`)
  return { doc: relocated.doc, notes: [...result.notes, ...relocated.notes] }
}
const textOf = (doc: unknown): string => `${JSON.stringify(doc, null, 2)}\n`
const expectedConversion = (alphaPath: string): { bytes: Buffer; notes: string[]; doc: Obj } => {
  const early = earlyBetaOf(readJson(alphaPath))
  const newest = newestOf(semverOf(early.doc))
  return { bytes: Buffer.from(textOf(newest.doc), 'utf8'), notes: [...early.notes, ...newest.notes], doc: newest.doc }
}
const EARLY_BETA_DOC = earlyBetaOf(ALPHA_DOC).doc
const EARLY_BETA_TEXT = textOf(EARLY_BETA_DOC)
const SEMVER_TEXT = textOf(semverOf(EARLY_BETA_DOC))
const NEWEST_TEXT = expectedConversion(ALPHA_SAMPLE).bytes.toString('utf8')

// Section: spec clauses read at test time

const specLineOf = (needle: string): string => {
  const found = SPEC_LINES.find((line) => line.includes(needle))
  if (found === undefined) throw new Error(`the specification has no line with ${JSON.stringify(needle)}`)
  return found
}

const shapeAfterJcr27 = (startsWith: string): string => {
  const at = SPEC_LINES.findIndex((line) => line.includes('`JCR-27`'))
  const found = SPEC_LINES.slice(at).find((line) => line.trim().startsWith(startsWith))
  if (found === undefined) throw new Error(`no line starting ${startsWith} under JCR-27`)
  return found.trim()
}
const SHAPE_CONVERTED = shapeAfterJcr27('converted ')
const SHAPE_SKIPPED = shapeAfterJcr27('skipped ')
const SHAPE_FAILED = shapeAfterJcr27('failed ')
const SHAPE_SUMMARY = shapeAfterJcr27('<n> converted')

const escapeRegex = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const shapeRegex = (shape: string): RegExp =>
  new RegExp(`^${shape.split(/(<[^>]+>)/).map((part) => (part.startsWith('<') ? '(.+?)' : escapeRegex(part))).join('')}$`)
const RE_CONVERTED = shapeRegex(SHAPE_CONVERTED)
const RE_SKIPPED = shapeRegex(SHAPE_SKIPPED)
const RE_FAILED = shapeRegex(SHAPE_FAILED)
const RE_SUMMARY = shapeRegex(SHAPE_SUMMARY)

const NAME_EXAMPLES: { from: string; to: string; out: string }[] = (() => {
  const at = SPEC_LINES.findIndex((line) => line.includes('`JCR-8`'))
  const rows: { from: string; to: string; out: string }[] = []
  for (const line of SPEC_LINES.slice(at + 1)) {
    if (line.includes('`JCR-9`')) break
    const cells = /^\s*\| `([^`]*)` \| `([^`]*)` \| `([^`]*)`[^|]*\|\s*$/.exec(line)
    if (cells) rows.push({ from: cells[1] ?? '', to: cells[2] ?? '', out: cells[3] ?? '' })
  }
  return rows
})()

type VersionRow = { id: string; name: string; screenEn: string; screenJa: string; key: string; value: string }
const TABLE_1: VersionRow[] = SPEC_LINES.filter((line) => /^\| `JCV-\d+` \|/.test(line)).map((line) => {
  const cells = line.split('|').slice(1, -1).map((cell) => cell.trim())
  const tick = (cell: string): string => /`([^`]+)`/.exec(cell)?.[1] ?? cell
  const id = tick(cells[0] ?? '')
  const key = tick(cells[4] ?? '')
  const value = id === 'JCV-2' ? BETA_VERSION : id === 'JCV-3' ? SEMVER_VERSION : id === 'JCV-4' ? NEWEST : tick(cells[5] ?? '')
  return { id, name: tick(cells[1] ?? ''), screenEn: cells[2] ?? '', screenJa: cells[3] ?? '', key, value }
})

// Section: running the command

const made: string[] = []
afterEach(() => {
  for (const folder of made.splice(0)) rmSync(folder, { recursive: true, force: true })
})
const freshFolder = (): string => {
  const folder = mkdtempSync(join(tmpdir(), 'grs-json-convert-'))
  made.push(folder)
  return folder
}

type Run = { status: number | null; stdout: string; stderr: string; lines: string[] }
const run = (args: string[], cwd: string, command = COMMAND, nodeArgs: string[] = []): Run => {
  const done = spawnSync(process.execPath, [...nodeArgs, command, ...args], { cwd, encoding: 'utf8', timeout: 60_000 })
  if (done.error) throw done.error
  const stdout = done.stdout ?? ''
  return { status: done.status, stdout, stderr: done.stderr ?? '', lines: stdout.replace(/\r\n/g, '\n').split('\n').filter((l) => l !== '') }
}

const write = (path: string, text: string | Buffer): string => {
  mkdirSync(resolve(path, '..'), { recursive: true })
  writeFileSync(path, text)
  return path
}
const hashOf = (path: string): string => createHash('sha256').update(readFileSync(path)).digest('hex')
const filesIn = (folder: string): string[] => (existsSync(folder) ? readdirSync(folder).sort() : [])
const same = (a: string, b: string, cwd: string): boolean => resolve(cwd, a).toLowerCase() === resolve(cwd, b).toLowerCase()

type Parsed = {
  converted: { input: string; output: string; count: number; notes: string[] }[]
  skipped: { input: string; version: string }[]
  failed: { input: string; reason: string }[]
  summary: { converted: number; skipped: number; failed: number } | null
  unknown: string[]
}
const parse = (lines: string[]): Parsed => {
  const out: Parsed = { converted: [], skipped: [], failed: [], summary: null, unknown: [] }
  for (const line of lines) {
    let m: RegExpExecArray | null
    if (line.startsWith('    ') && out.converted.length > 0 && out.summary === null) {
      out.converted[out.converted.length - 1]?.notes.push(line.slice(4))
    } else if ((m = RE_CONVERTED.exec(line))) {
      out.converted.push({ input: m[1] ?? '', output: m[2] ?? '', count: Number(m[3]), notes: [] })
    } else if ((m = RE_SKIPPED.exec(line))) {
      out.skipped.push({ input: m[1] ?? '', version: m[2] ?? '' })
    } else if ((m = RE_FAILED.exec(line))) {
      out.failed.push({ input: m[1] ?? '', reason: m[2] ?? '' })
    } else if ((m = RE_SUMMARY.exec(line))) {
      out.summary = { converted: Number(m[1]), skipped: Number(m[2]), failed: Number(m[3]) }
    } else {
      out.unknown.push(line)
    }
  }
  return out
}

const expectAscii = (r: Run): void => {
  const bad = `${r.stdout}${r.stderr}`.match(/[^\x09\x0a\x0d\x20-\x7e]/g) ?? []
  expect(bad, 'JCR-23: the screen text is ASCII only').toEqual([])
}

// Section: cases

// Spec: T-220, IV-4
describe('the specification clauses these cases read are still there', () => {
  it('JCR-27 line shapes, JCR-8 examples, table 1 rows', () => {
    expect(SHAPE_CONVERTED).toBe('converted <入力の道> -> <出力の道> (<注の件数> notes)')
    expect(SHAPE_SKIPPED).toBe('skipped   <入力の道>: already <版の名>')
    expect(SHAPE_FAILED).toBe('failed    <入力の道>: <英語の理由>')
    expect(SHAPE_SUMMARY).toBe('<n> converted, <n> skipped, <n> failed')
    expect(NAME_EXAMPLES).toHaveLength(4)
    expect(TABLE_1.map((row) => row.name)).toEqual(['alpha', 'beta', '1.0.0', '2.0.0'])
    expect(BETA_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/)
    expect(SEMVER_VERSION).toBe('1.0.0')
    expect(NEWEST).toBe('2.0.0')
    expect(TABLE_1.map((row) => row.key)).toEqual(['schemaVersion', 'schemaVersionUtc', 'grsJsonVersion', 'grsJsonVersion'])
    expect(TABLE_1[0]?.value).toBe(ALPHA_SCHEMA_VERSION)
  })
})

describe('JCB-5 --help', () => {
  it('JCB-5: --help prints the usage and exits 0', () => {
    const cwd = freshFolder()
    const r = run(['--help'], cwd)
    expect(r.status).toBe(0)
    const text = r.stdout + r.stderr
    for (const option of ['--to', '--out', '--overwrite', '--help']) expect(text).toContain(option)
    expectAscii(r)
    expect(filesIn(cwd)).toEqual([])
  })
  it('JCB-5: --help looks at no other option (an unknown option and a missing --out do not matter)', () => {
    const cwd = freshFolder()
    const r = run(['--bogus', '--to', 'gamma', '--help', 'no-such-input.json'], cwd)
    expect(r.status).toBe(0)
    expect(r.stdout + r.stderr).toContain('--out')
    expect(filesIn(cwd)).toEqual([])
  })
})

describe('JCR-24 / JCB-8 usage errors: exit 2, reason and usage on standard error, nothing written', () => {
  const setup = (): { cwd: string; input: string } => {
    const cwd = freshFolder()
    const input = write(join(cwd, 'in', 'plan.json'), ALPHA_TEXT)
    return { cwd, input }
  }
  const cases: { name: string; args: (input: string) => string[] }[] = [
    { name: '--out is missing', args: (input) => [input] },
    { name: 'no input', args: () => ['--out', 'out'] },
    { name: 'an unknown option', args: (input) => ['--out', 'out', '--frobnicate', input] },
    { name: 'a --to name that is not in table 1', args: (input) => ['--to', 'gamma', '--out', 'out', input] },
    { name: 'an input path that does not exist (given after a good one)', args: (input) => ['--out', 'out', input, join('in', 'missing.json')] },
  ]
  it.each(cases)('JCR-24 / JCB-8: $name', ({ args }) => {
    const { cwd, input } = setup()
    const before = hashOf(input)
    const r = run(args(input), cwd)
    expect(r.status).toBe(2)
    expect(r.stderr.trim().length, 'a reason on standard error').toBeGreaterThan(0)
    expect(r.stderr, 'the usage on standard error').toContain('--out')
    expect(r.stderr).toContain('grs-json-convert.mjs')
    expect(existsSync(join(cwd, 'out')), 'JCB-8: nothing written, not even the --out folder').toBe(false)
    expect(filesIn(join(cwd, 'in'))).toEqual(['plan.json'])
    expect(hashOf(input)).toBe(before)
    expectAscii(r)
  })
})

describe('JCR-25 / JCR-27 / JCB-6 converting one alpha file', () => {
  it('JCR-25, JCR-27, JCB-6, JCB-2: a converted line, the summary line, exit 0, --out created', () => {
    const cwd = freshFolder()
    const input = write(join(cwd, 'plan.json'), ALPHA_TEXT)
    const r = run(['--out', 'out', 'plan.json'], cwd)
    expect(r.status).toBe(0)
    const p = parse(r.lines)
    expect(p.unknown).toEqual([])
    expect(p.converted).toHaveLength(1)
    expect(same(p.converted[0]?.input ?? '', input, cwd)).toBe(true)
    expect(same(p.converted[0]?.output ?? '', join(cwd, 'out', outName('plan.json')), cwd)).toBe(true)
    expect(p.converted[0]?.count).toBe(0)
    expect(p.summary).toEqual({ converted: 1, skipped: 0, failed: 0 })
    expect(r.lines[r.lines.length - 1], 'JCR-27: the summary is the last line').toMatch(RE_SUMMARY)
    expect(filesIn(join(cwd, 'out'))).toEqual([outName('plan.json')])
    expectAscii(r)
  })

  it('JCR-9 / JCS-1: the output is JSON.stringify(doc, null, 2) + "\\n", UTF-8 without BOM', () => {
    const cwd = freshFolder()
    write(join(cwd, 'plan.json'), ALPHA_TEXT)
    run(['--out', 'out', 'plan.json'], cwd)
    const bytes = readFileSync(join(cwd, 'out', outName('plan.json')))
    expect(bytes[0], 'no BOM').not.toBe(0xef)
    expect(bytes.equals(expectedConversion(ALPHA_SAMPLE).bytes)).toBe(true)
  })

  it('JCV-4 / JCS-3: the converted file carries grsJsonVersion 2.0.0 and none of schemaVersionUtc, buildVersionUtc and writerBuiltAt', () => {
    const cwd = freshFolder()
    write(join(cwd, 'plan.json'), ALPHA_TEXT)
    run(['--out', 'out', 'plan.json'], cwd)
    const converted = readJson(join(cwd, 'out', outName('plan.json')))
    expect(converted.grsJsonVersion).toBe(NEWEST)
    for (const key of ['schemaVersionUtc', 'buildVersionUtc', 'writerBuiltAt']) expect(Object.hasOwn(converted, key), key).toBe(false)
    expect(Object.keys(converted).slice(0, 2)).toEqual(['$schema', 'grsJsonVersion'])
  })

  it('DFC-4029: the beta GRS opens the converted file (schema, table T-220 rows and IV-17)', () => {
    const cwd = freshFolder()
    write(join(cwd, 'plan.json'), ALPHA_TEXT)
    run(['--out', 'out', 'plan.json'], cwd)
    expect(betaOpenRefusals(readJson(join(cwd, 'out', outName('plan.json'))))).toEqual([])
  })

  it('JCR-10: the input file is never changed', () => {
    const cwd = freshFolder()
    const input = write(join(cwd, 'plan.json'), ALPHA_TEXT)
    const before = hashOf(input)
    run(['--out', 'out', 'plan.json'], cwd)
    run(['--out', 'out', '--overwrite', 'plan.json'], cwd)
    expect(hashOf(input)).toBe(before)
  })

  it('JCR-10: a BOM at the head of the input is removed before reading', () => {
    const cwd = freshFolder()
    const input = write(join(cwd, 'bom.json'), Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(ALPHA_TEXT, 'utf8')]))
    const before = hashOf(input)
    const r = run(['--out', 'out', 'bom.json'], cwd)
    expect(r.status).toBe(0)
    expect(parse(r.lines).summary).toEqual({ converted: 1, skipped: 0, failed: 0 })
    expect(readFileSync(join(cwd, 'out', outName('bom.json'))).equals(expectedConversion(ALPHA_SAMPLE).bytes)).toBe(true)
    expect(hashOf(input)).toBe(before)
  })

  it('JCR-27 / JCR-6: the notes follow the converted line, one per line, indented by 4 spaces, with the count', () => {
    const cwd = freshFolder()
    cpSync(ALPHA_WITH_NOTES, join(cwd, 'renewal.json'))
    const { notes, bytes } = expectedConversion(ALPHA_WITH_NOTES)
    expect(notes.length, 'precondition: this sample gives notes').toBeGreaterThan(0)
    const r = run(['--out', 'out', 'renewal.json'], cwd)
    expect(r.status).toBe(0)
    const at = r.lines.findIndex((line) => RE_CONVERTED.test(line))
    expect(r.lines[at]).toMatch(new RegExp(`\\(${String(notes.length)} notes\\)$`))
    expect(r.lines.slice(at + 1, at + 1 + notes.length)).toEqual(notes.map((note) => `    ${note}`))
    expect(r.lines[at + 1 + notes.length]).toMatch(RE_SUMMARY)
    expect(readFileSync(join(cwd, 'out', outName('renewal.json'))).equals(bytes)).toBe(true)
    expectAscii(r)
  })
})

describe('JCR-8 output names (the example table)', () => {
  it.each(NAME_EXAMPLES)('JCR-8: $from -> $out (--to $to)', ({ from, to, out }) => {
    const cwd = freshFolder()
    write(join(cwd, 'in', from), ALPHA_TEXT)
    const r = run(['--to', to, '--out', 'out', join('in', from)], cwd)
    expect(r.status).toBe(0)
    expect(filesIn(join(cwd, 'out'))).toEqual([out])
    const p = parse(r.lines)
    expect(p.converted.map((c) => resolve(cwd, c.output).split(/[\\/]/).pop())).toEqual([out])
  })
})

describe('JCR-26 / JCR-7 skipped', () => {
  it('JCR-26 / JCB-6: a file already at the newest version is skipped and not written', () => {
    const cwd = freshFolder()
    const input = write(join(cwd, 'new.json'), NEWEST_TEXT)
    const r = run(['--out', 'out', 'new.json'], cwd)
    expect(r.status).toBe(0)
    const p = parse(r.lines)
    expect(p.unknown).toEqual([])
    expect(p.skipped).toHaveLength(1)
    expect(same(p.skipped[0]?.input ?? '', input, cwd)).toBe(true)
    expect(p.skipped[0]?.version).toBe('2.0.0')
    expect(r.lines[0]).toBe(SHAPE_SKIPPED.replace('<入力の道>', p.skipped[0]?.input ?? '').replace('<版の名>', '2.0.0'))
    expect(p.summary).toEqual({ converted: 0, skipped: 1, failed: 0 })
    expect(filesIn(join(cwd, 'out'))).toEqual([])
  })

  it('JCR-26: the measuring fixture of the repository is skipped when its grsJsonVersion is the JCV-4 value', () => {
    const cwd = freshFolder()
    const fixture = readJson(BETA_FIXTURE)
    // Why: JCR-54; a file of the JCV-4 version is the newest one only with the places of CR-1003.
    const placed = relocateSettingsInSemver2(fixture)
    write(join(cwd, 'measuring.json'), textOf(placed.ok ? placed.doc : fixture))
    const fixtureVersion = readJson(BETA_FIXTURE).grsJsonVersion
    const r = run(['--out', 'out', 'measuring.json'], cwd)
    const p = parse(r.lines)
    if (fixtureVersion === NEWEST) {
      expect(p.skipped.map((s) => s.version)).toEqual(['2.0.0'])
      expect(r.status).toBe(0)
    } else if (/^2\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(String(fixtureVersion))) {
      // Why: JCR-28 / JCR-30; a newer minor or patch of the same major is skipped with its own value.
      expect(p.skipped.map((s) => s.version)).toEqual([fixtureVersion])
      expect(r.status).toBe(0)
    } else {
      // Why: JCR-4 step 4 makes a value no row of table 1 matches an unknown version, which fails.
      expect(p.failed).toHaveLength(1)
      expect(r.status).toBe(1)
    }
    expect(filesIn(join(cwd, 'out'))).toEqual([])
  })

  it.each(['2.10.0', '2.0.1'])('JCR-28 / JCR-30: a newer minor or patch of the same major (%s) is skipped with its own grsJsonVersion', (value) => {
    const cwd = freshFolder()
    const input = write(join(cwd, 'newer.json'), JSON.stringify({ ...JSON.parse(NEWEST_TEXT), grsJsonVersion: value }))
    const r = run(['--out', 'out', 'newer.json'], cwd)
    expect(r.status).toBe(0)
    const p = parse(r.lines)
    expect(p.unknown).toEqual([])
    expect(p.skipped.map((one) => one.version)).toEqual([value])
    expect(r.lines[0]).toBe(SHAPE_SKIPPED.replace('<入力の道>', p.skipped[0]?.input ?? '').replace('<版の名>', value))
    expect(same(p.skipped[0]?.input ?? '', input, cwd)).toBe(true)
    expect(filesIn(join(cwd, 'out'))).toEqual([])
  })

  it('JCB-1: --to omitted is the newest version; --to 2.0.0 writes the same bytes', () => {
    const cwd = freshFolder()
    write(join(cwd, 'plan.json'), ALPHA_TEXT)
    run(['--out', 'a', 'plan.json'], cwd)
    run(['--to', '2.0.0', '--out', 'b', 'plan.json'], cwd)
    expect(readFileSync(join(cwd, 'a', outName('plan.json'))).equals(readFileSync(join(cwd, 'b', outName('plan.json'))))).toBe(true)
  })
})

describe('JCR-29 / JCS-2 an early beta file', () => {
  it('JCR-29 / JCR-32: an early beta file goes through JCS-2 (grsJsonVersion where schemaVersionUtc stood, the other keys unchanged, no note) and JCS-3', () => {
    const cwd = freshFolder()
    const withBuild = { ...EARLY_BETA_DOC }
    const ordered: Obj = {}
    for (const [key, value] of Object.entries(withBuild)) {
      ordered[key] = value
      if (key === 'schemaVersionUtc') ordered.buildVersionUtc = '2026-12-01T00:00:00Z'
    }
    write(join(cwd, 'plan.beta.json'), textOf(ordered))
    const r = run(['--out', 'out', 'plan.beta.json'], cwd)
    expect(r.status).toBe(0)
    const p = parse(r.lines)
    expect(p.unknown).toEqual([])
    expect(p.converted.map((c) => c.count)).toEqual([0])
    expect(filesIn(join(cwd, 'out')), 'JCR-8: the .beta of an earlier converter page is replaced').toEqual(['plan.2.0.0.json'])
    const written = readJson(join(cwd, 'out', 'plan.2.0.0.json'))
    const stepTwo = convertEarlyBetaToSemver(ordered, BETA_VERSION, SEMVER_VERSION)
    if (!stepTwo.ok) throw new Error(`JCS-2 refuses: ${stepTwo.message}`)
    expect(stepTwo.notes).toEqual([])
    const converted = stepTwo.doc as Obj
    expect(written).toEqual(newestOf(converted).doc)
    const expectedKeys = Object.keys(ordered).filter((key) => key !== 'buildVersionUtc').map((key) => (key === 'schemaVersionUtc' ? 'grsJsonVersion' : key))
    expect(Object.keys(converted)).toEqual(expectedKeys)
    expect(converted.grsJsonVersion).toBe(SEMVER_VERSION)
    for (const key of ['schemaVersionUtc', 'buildVersionUtc', 'writerBuiltAt']) expect(Object.hasOwn(converted, key), key).toBe(false)
    for (const key of expectedKeys.filter((one) => one !== 'grsJsonVersion')) expect(converted[key], key).toEqual(ordered[key])
    expect(betaOpenRefusals(written), 'the GRS of version 2.0.0 opens the converted file').toEqual([])
  })
  it('JCR-6: an alpha file through JCS-1 to JCS-3 gives the same bytes as its early beta file through JCS-2 and JCS-3', () => {
    const cwd = freshFolder()
    write(join(cwd, 'a', 'plan.json'), ALPHA_TEXT)
    write(join(cwd, 'b', 'plan.json'), EARLY_BETA_TEXT)
    run(['--out', 'oa', join('a', 'plan.json')], cwd)
    run(['--out', 'ob', join('b', 'plan.json')], cwd)
    expect(readFileSync(join(cwd, 'oa', outName('plan.json'))).equals(readFileSync(join(cwd, 'ob', outName('plan.json'))))).toBe(true)
  })
  it('JCR-29: JCS-2 refuses a document whose schemaVersionUtc is not the JCV-2 value', () => {
    const result = convertEarlyBetaToSemver({ ...EARLY_BETA_DOC, schemaVersionUtc: '2026-12-01T00:00:00Z' }, BETA_VERSION, SEMVER_VERSION)
    expect(result).toEqual({ ok: false, message: `The file is not an early beta GRS JSON file: schemaVersionUtc is not ${BETA_VERSION}.` })
    for (const value of [null, [1], 'x', { grsJsonVersion: '1.0.0' }]) {
      expect(convertEarlyBetaToSemver(value, BETA_VERSION, SEMVER_VERSION).ok).toBe(false)
    }
  })
})

/** @purity non-pure */
function expectConvertedMergeCounters(versionFields: Readonly<Record<string, string>>): void {
  const cwd = freshFolder()
  const task = { uid: 2, start: '2026-12-01T08:00:00', finish: '2026-12-01T17:00:00' }
  const importSessionId = '96100000-0000-4000-8000-000000000005'

  write(join(cwd, 'legacy.json'), textOf({
    ...versionFields,
    scheduleData: {
      sourceFormat: 'grs',
      mspdiImportCount: 3,
      tasks: [{ ...task, grs: { importOrigin: {
        sourceTaskUid: 2,
        mspdiImportCountWhenLastIncluded: 2,
        importSessionId,
      } } }],
    },
  }))
  write(join(cwd, 'mixed.json'), textOf({
    ...versionFields,
    scheduleData: {
      mspdiImportCount: 5,
      sourceFormat: 'grs',
      documentMergeCount: 3,
      tasks: [{ ...task, grs: { importOrigin: {
        sourceTaskUid: 2,
        documentMergeCountWhenLastIncluded: 2,
        importSessionId,
        mspdiImportCountWhenLastIncluded: 4,
      } } }],
    },
  }))

  const result = run(['--out', 'out', 'legacy.json', 'mixed.json'], cwd)
  expect(result.status, result.stderr).toBe(0)
  const report = parse(result.lines)
  expect(report.unknown).toEqual([])
  expect(report.converted.map(({ count, notes }) => ({ count, notes }))).toEqual([
    { count: 0, notes: [] },
    { count: 0, notes: [] },
  ])
  const expected = textOf({
    grsJsonVersion: NEWEST,
    scheduleData: {
      sourceFormat: 'grs',
      documentMergeCount: 3,
      tasks: [{ ...task, grs: { importOrigin: {
        sourceTaskUid: 2,
        documentMergeCountWhenLastIncluded: 2,
        importSessionId,
      } } }],
    },
  })
  expect(readText(join(cwd, 'out', outName('legacy.json')))).toBe(expected)
  expect(readText(join(cwd, 'out', outName('mixed.json')))).toBe(expected)
}

// Spec: FR-073, JCR-32, SCN-688
it('SCN-688 converts 1.x merge counters in place and keeps existing new values without notes', /** @purity non-pure */ () => {
  expectConvertedMergeCounters({ grsJsonVersion: '1.1.0' })
})

// Spec: FR-073, JCR-29, JCR-32, SCN-689
it('SCN-689 converts early beta merge counters in place and keeps existing new values without notes', /** @purity non-pure */ () => {
  expectConvertedMergeCounters({ schemaVersionUtc: BETA_VERSION })
})

describe('JCR-31 / JCR-24 a version the converter only reads is no target', () => {
  it.each(['1.0.0', 'beta', 'alpha'])('JCR-31: --to %s writes nothing and exits 2 with the reason on standard error', (name) => {
    const cwd = freshFolder()
    const input = write(join(cwd, 'in', 'plan.json'), ALPHA_TEXT)
    const before = hashOf(input)
    const r = run(['--to', name, '--out', 'out', input], cwd)
    expect(r.status).toBe(2)
    const screen = TABLE_1.find((row) => row.name === name)?.screenEn ?? 'no row of table 1'
    expect(r.stderr).toContain(`--to ${name}: the converter only reads ${screen} files and writes no ${screen} files. Use --to 2.0.0.`)
    expect(r.stderr, 'the usage on standard error').toContain('grs-json-convert.mjs')
    expect(r.stdout).toBe('')
    expect(existsSync(join(cwd, 'out'))).toBe(false)
    expect(hashOf(input)).toBe(before)
    expectAscii(r)
  })
})

describe('JCR-25 / JCB-7 failed inputs: a failed line, nothing written for it, the next input still converted, exit 1', () => {
  const refusedAlpha = (): string => {
    // Why: the alpha GRS refused a task that is its own parent too (IV-4), so JCS-1 still refuses it (DFC-4029).
    const doc = structuredClone(ALPHA_DOC)
    doc.schedule.tasks[0].parentTaskUid = doc.schedule.tasks[0].uid
    return JSON.stringify(doc)
  }
  const cases: { name: string; file: string; text: () => string; args?: string[]; reasonHas?: () => string }[] = [
    { name: 'not JSON', file: 'broken.json', text: () => '{ "schemaVersion": ' },
    { name: 'a JSON array (not a GRS JSON: not an object)', file: 'array.json', text: () => '[1, 2]' },
    { name: 'an object with none of grsJsonVersion, schemaVersionUtc and schemaVersion', file: 'plain.json', text: () => '{"name":"x"}', reasonHas: () => 'none of grsJsonVersion, schemaVersionUtc, or schemaVersion' },
    { name: 'an unknown version (schemaVersion)', file: 'unknown.json', text: () => JSON.stringify({ ...ALPHA_DOC, schemaVersion: '2020-01-01T00:00:00Z' }), reasonHas: () => '2020-01-01T00:00:00Z' },
    { name: 'an unknown version (schemaVersionUtc)', file: 'future.json', text: () => JSON.stringify({ schemaVersionUtc: '2099-01-01T00:00:00Z' }), reasonHas: () => '2099-01-01T00:00:00Z' },
    ...['3.0.0', '1.0', '01.0.0', '1.0.0-beta', '2026-12-20T00:00:00Z'].map((value) => ({
      name: `an unknown version (grsJsonVersion ${value}, JCR-28 does not apply)`, file: 'unknown-semver.json',
      text: () => JSON.stringify({ ...JSON.parse(SEMVER_TEXT), grsJsonVersion: value }), reasonHas: () => `grsJsonVersion ${value}`,
    })),
    {
      name: 'a stage refuses (JCR-6: the reason of the stage is shown)', file: 'refused.json', text: refusedAlpha,
      reasonHas: () => {
        const r = convertAlphaToBeta(JSON.parse(refusedAlpha()), BETA_VERSION)
        if (r.ok) throw new Error('precondition: JCS-1 refuses a task that is its own parent')
        return r.message
      },
    },
  ]
  it.each(cases)('JCR-25: $name', ({ file, text, args, reasonHas }) => {
    const cwd = freshFolder()
    const bad = write(join(cwd, 'in', file), text())
    const good = write(join(cwd, 'in', 'zz-good.json'), ALPHA_TEXT)
    const before = hashOf(bad)
    const r = run([...(args ?? []), '--out', 'out', bad, good], cwd)
    expect(r.status, 'JCB-7').toBe(1)
    const p = parse(r.lines)
    expect(p.unknown).toEqual([])
    expect(p.failed).toHaveLength(1)
    expect(same(p.failed[0]?.input ?? '', bad, cwd)).toBe(true)
    expect(p.failed[0]?.reason.trim().length).toBeGreaterThan(0)
    if (reasonHas) expect(p.failed[0]?.reason).toContain(reasonHas())
    const goodShape = args ? p.skipped.length + p.converted.length : p.converted.length
    expect(goodShape, 'the other input is still processed').toBe(1)
    expect(p.summary?.failed).toBe(1)
    const written = filesIn(join(cwd, 'out'))
    expect(written.some((name) => name.startsWith(file.replace(/\.json$/i, '')))).toBe(false)
    if (!args) expect(written).toEqual([outName('zz-good.json')])
    expect(hashOf(bad)).toBe(before)
    expectAscii(r)
  })
})

describe('JCB-3 --overwrite', () => {
  it('JCB-3 / JCR-25: an existing output without --overwrite is kept and the input fails', () => {
    const cwd = freshFolder()
    write(join(cwd, 'plan.json'), ALPHA_TEXT)
    const existing = write(join(cwd, 'out', outName('plan.json')), 'keep me\n')
    const r = run(['--out', 'out', 'plan.json'], cwd)
    expect(r.status).toBe(1)
    const p = parse(r.lines)
    expect(p.failed).toHaveLength(1)
    expect(p.summary).toEqual({ converted: 0, skipped: 0, failed: 1 })
    expect(readFileSync(existing, 'utf8')).toBe('keep me\n')
  })
  it('JCB-3: with --overwrite the existing output is replaced', () => {
    const cwd = freshFolder()
    write(join(cwd, 'plan.json'), ALPHA_TEXT)
    const existing = write(join(cwd, 'out', outName('plan.json')), 'replace me\n')
    const r = run(['--out', 'out', '--overwrite', 'plan.json'], cwd)
    expect(r.status).toBe(0)
    expect(parse(r.lines).summary).toEqual({ converted: 1, skipped: 0, failed: 0 })
    expect(readFileSync(existing).equals(expectedConversion(ALPHA_SAMPLE).bytes)).toBe(true)
  })
})

// Section: the inputs and the previous outputs are kept (CR-989)

const IS_WINDOWS = process.platform === 'win32'
const IS_ROOT = process.getuid?.() === 0

type Two = { cwd: string; out: string; plan: string; later: string; output: string }
const twoInputs = (): Two => {
  const cwd = freshFolder()
  const out = join(cwd, 'out')
  mkdirSync(out)
  const plan = write(join(cwd, 'plan.json'), ALPHA_TEXT)
  const later = write(join(cwd, 'later.json'), SEMVER_TEXT)
  return { cwd, out, plan, later, output: join(out, outName('plan.json')) }
}
// Why: the command is a black box, so a fault of the disk is put in front of the command, into node:fs.
const fault = (cwd: string, body: string): string[] => {
  const path = write(join(cwd, 'fault.cjs'), `const fs = require('node:fs')
const refuse = (code) => { throw Object.assign(new Error(code + ' put in by the test'), { code }) }
${body}
require('node:module').syncBuiltinESMExports()
`)
  return ['--require', path]
}
const overwriteBoth = (two: Two, nodeArgs: string[] = []): Run => run(['--out', 'out', '--overwrite', 'plan.json', 'later.json'], two.cwd, COMMAND, nodeArgs)
const expectOnlyLaterConverted = (two: Two, r: Run, reason: string): void => {
  expect(r.status).toBe(1)
  const p = parse(r.lines)
  expect(p.failed).toEqual([{ input: 'plan.json', reason: expect.stringContaining(reason) }])
  expect(p.summary).toEqual({ converted: 1, skipped: 0, failed: 1 })
  expect(readFileSync(join(two.out, outName('later.json')), 'utf8')).toBe(NEWEST_TEXT)
  expectAscii(r)
}

describe('JCR-44 an output that is one of the inputs', () => {
  // Spec: JCR-10, JCR-44
  it.each([['SCN-900', 'plan'], ['SCN-901', 'later']] as const)('%s: should refuse an output that is a hard link to %s.json and keep that input', (_scenario, named) => {
    const two = twoInputs()
    const original = two[named]
    const before = hashOf(original)
    let nodeArgs: string[] = []
    try {
      linkSync(original, two.output)
    } catch (error) {
      if (!IS_WINDOWS || (error as NodeJS.ErrnoException).code !== 'EPERM') throw error
      // Why: a restricted Windows token may not make a hard link even on NTFS.
      cpSync(original, two.output)
      nodeArgs = fault(two.cwd, `const stat = fs.statSync
fs.statSync = (path, options) => stat(require('node:path').resolve(path) === ${JSON.stringify(two.output)} ? ${JSON.stringify(original)} : path, options)`)
    }
    const r = overwriteBoth(two, nodeArgs)
    expect(hashOf(original)).toBe(before)
    expect(hashOf(two.output)).toBe(before)
    expectOnlyLaterConverted(two, r, 'is one of the inputs')
  })

  const NO_FILE_NUMBERS = 'const stat = fs.statSync\nfs.statSync = (path, options) => { const found = stat(path, options); return found && Object.assign(found, { ino: 0n }) }'

  // Spec: JCR-10, JCR-44
  it.each([['with', ''], ['without', NO_FILE_NUMBERS]])('JCR-44: should refuse an output that a later input names by another path, %s file numbers', (_numbers, body) => {
    const cwd = freshFolder()
    write(join(cwd, 'plan.json'), ALPHA_TEXT)
    const original = write(join(cwd, 'out', outName('plan.json')), `${NEWEST_TEXT}\n`)
    const before = hashOf(original)
    let alias = toNamespacedPath(original)
    if (!IS_WINDOWS) {
      alias = join(cwd, 'alias.json')
      symlinkSync(original, alias)
    }
    const r = run(['--out', 'out', '--overwrite', 'plan.json', alias], cwd, COMMAND, fault(cwd, body))
    expect(hashOf(original)).toBe(before)
    expect(r.status).toBe(1)
    const p = parse(r.lines)
    expect(p.failed).toEqual([{ input: 'plan.json', reason: expect.stringContaining('is one of the inputs') }])
    expect(p.summary).toEqual({ converted: 0, skipped: 1, failed: 1 })
  })

  // Spec: JCR-44
  it('JCR-44: should replace an unrelated previous output where the file system gives no file numbers', () => {
    const two = twoInputs()
    write(two.output, 'the previous output\n')
    const r = overwriteBoth(two, fault(two.cwd, NO_FILE_NUMBERS))
    expect(r.status).toBe(0)
    expect(parse(r.lines).summary).toEqual({ converted: 2, skipped: 0, failed: 0 })
    expect(readFileSync(two.output, 'utf8')).toBe(NEWEST_TEXT)
  })

  // Spec: JCB-4, JCR-44
  it.skipIf(IS_WINDOWS)('JCB-4: two links to one input -> convert -> each name gets its own output', () => {
    const two = twoInputs()
    rmSync(two.later)
    linkSync(two.plan, two.later)
    const r = overwriteBoth(two)
    expect(r.status).toBe(0)
    expect(filesIn(two.out)).toEqual([outName('later.json'), outName('plan.json')])
  })

  // Spec: JCR-44
  it.skipIf(IS_WINDOWS)('JCR-44: should replace a link to an unrelated file and leave that file as it was', () => {
    const two = twoInputs()
    const unrelated = write(join(two.cwd, 'unrelated.txt'), 'keep me\n')
    symlinkSync(unrelated, two.output)
    expect(overwriteBoth(two).status).toBe(0)
    expect(readFileSync(unrelated, 'utf8')).toBe('keep me\n')
    expect(lstatSync(two.output).isSymbolicLink()).toBe(false)
    expect(readFileSync(two.output, 'utf8')).toBe(NEWEST_TEXT)
  })
})

// Why: the reason of a refusal depends on the operating system, so a scenario names the system the command sees.
const onPlatform = (platform: 'win32' | 'linux'): string => `Object.defineProperty(process, 'platform', { value: '${platform}' })`
const OWNER_REFUSED = `const fstat = fs.fstatSync
fs.fstatSync = (descriptor, options) => { const found = fstat(descriptor, options); found.uid += 1; return found }
fs.fchownSync = () => refuse('EPERM')`
const HELD_OPEN = 'could not be replaced; another program may have the file open. Close the file and run the command again. The previous output is unchanged.'
const OTHER_OWNER = 'could not be replaced; another user owns the file. Choose another folder with --out, or delete the file, then run the command again. The previous output is unchanged.'

describe('JCR-45 to JCR-53 replacing a previous output', () => {
  const PARTIAL_WRITE = `const writeFile = fs.writeFileSync
let isFirst = true
fs.writeFileSync = (file, text, options) => {
  if (!isFirst) return writeFile(file, text, options)
  isFirst = false
  writeFile(file, text.slice(0, 1), options)
  refuse('ENOSPC')
}`
  const renameRefused = (output: string): string => `const path = require('node:path')
const rename = fs.renameSync
fs.renameSync = (source, target) => {
  if (path.resolve(target) !== ${JSON.stringify(output)}) return rename(source, target)
  if (path.dirname(path.resolve(source)) !== path.dirname(path.resolve(target))) refuse('EXDEV')
  if (!fs.existsSync(target)) refuse('ENOENT')
  refuse('EBUSY')
}`

  // Spec: JCR-46, JCR-47
  it('SCN-902: should keep the previous output when the disk fills up in the middle of the write', () => {
    const two = twoInputs()
    write(two.output, 'the previous output\n')
    const r = overwriteBoth(two, fault(two.cwd, PARTIAL_WRITE))
    expectOnlyLaterConverted(two, r, 'could not be written: ENOSPC')
    expect(readFileSync(two.output, 'utf8')).toBe('the previous output\n')
    expect(filesIn(two.out)).toEqual([outName('later.json'), outName('plan.json')])
  })

  // Spec: JCR-47
  it('SCN-930: should leave no half-written output when the disk fills up without --overwrite', () => {
    const two = twoInputs()
    const r = run(['--out', 'out', 'plan.json', 'later.json'], two.cwd, COMMAND, fault(two.cwd, PARTIAL_WRITE))
    expectOnlyLaterConverted(two, r, 'could not be written: ENOSPC')
    expect(filesIn(two.out)).toEqual([outName('later.json')])
  })

  // Spec: JCR-46, JCR-47
  it('SCN-903: should keep the previous output and remove the temporary file when the rename is refused', () => {
    const two = twoInputs()
    write(two.output, 'the previous output\n')
    const r = overwriteBoth(two, fault(two.cwd, `${onPlatform('win32')}\n${renameRefused(two.output)}`))
    expectOnlyLaterConverted(two, r, `${HELD_OPEN} (EBUSY put in by the test)`)
    expect(readFileSync(two.output, 'utf8')).toBe('the previous output\n')
    expect(filesIn(two.out)).toEqual([outName('later.json'), outName('plan.json')])
  })

  // Spec: JCR-46, JCR-47
  it('JCR-46: should keep the previous output and remove the temporary file when closing that file fails', () => {
    const two = twoInputs()
    write(two.output, 'the previous output\n')
    const r = overwriteBoth(two, fault(two.cwd, `const open = fs.openSync
const close = fs.closeSync
let temporary
fs.openSync = (path, ...rest) => {
  const descriptor = open(path, ...rest)
  if (temporary === undefined && String(path).endsWith('.tmp')) temporary = descriptor
  return descriptor
}
fs.closeSync = (descriptor) => {
  close(descriptor)
  if (descriptor !== temporary) return
  temporary = -1
  refuse('EIO')
}`))
    expectOnlyLaterConverted(two, r, 'could not be written: EIO')
    expect(readFileSync(two.output, 'utf8')).toBe('the previous output\n')
    expect(filesIn(two.out)).toEqual([outName('later.json'), outName('plan.json')])
  })

  // Spec: JCR-50
  it('SCN-933: should refuse an output name that is a link to a folder and keep the link', () => {
    const two = twoInputs()
    const folder = join(two.cwd, 'folder')
    write(join(folder, 'later.json'), SEMVER_TEXT)
    symlinkSync(folder, two.output, 'junction')
    const later = join(two.output, 'later.json')
    const r = run(['--out', 'out', '--overwrite', 'plan.json', later], two.cwd)
    expectOnlyLaterConverted(two, r, 'could not be written: EISDIR')
    expect(lstatSync(two.output).isSymbolicLink()).toBe(true)
    expect(filesIn(folder)).toEqual(['later.json'])
    expect(filesIn(two.out)).toEqual([outName('later.json'), outName('plan.json')])
  })

  // Spec: JCR-46, JCR-47
  it('JCR-47: should tell both failures when the temporary file cannot be removed either', () => {
    const two = twoInputs()
    write(two.output, 'the previous output\n')
    const r = overwriteBoth(two, fault(two.cwd, `${renameRefused(two.output)}\nfs.unlinkSync = () => refuse('EPERM')`))
    expectOnlyLaterConverted(two, r, 'EBUSY put in by the test; EPERM put in by the test')
    expect(readFileSync(two.output, 'utf8')).toBe('the previous output\n')
  })

  // Spec: JCR-45, JCR-48
  it.each(['640', '666'])('SCN-904: should replace the previous output whole and keep its permissions (%s)', (octal) => {
    const two = twoInputs()
    write(two.output, 'the previous output\n')
    chmodSync(two.output, Number.parseInt(octal, 8))
    const before = statSync(two.output, { bigint: true })
    const r = overwriteBoth(two)
    expect(r.status).toBe(0)
    expect(readFileSync(two.output, 'utf8')).toBe(NEWEST_TEXT)
    const after = statSync(two.output, { bigint: true })
    expect(after.ino, 'a new file took the name').not.toBe(before.ino)
    expect(after.mode).toBe(before.mode)
    expect(filesIn(two.out)).toEqual([outName('later.json'), outName('plan.json')])
  })

  // Spec: JCR-45
  it('JCR-45: should give a first output under --overwrite the same permissions as one without it', () => {
    const two = twoInputs()
    expect(run(['--out', 'out', '--overwrite', 'plan.json'], two.cwd).status).toBe(0)
    expect(run(['--out', 'out', 'later.json'], two.cwd).status).toBe(0)
    expect(statSync(two.output).mode).toBe(statSync(join(two.out, outName('later.json'))).mode)
  })

  // Spec: JCR-48
  it.runIf(IS_ROOT)('JCR-48: should keep the owner and the group of the previous output', () => {
    const two = twoInputs()
    write(two.output, 'the previous output\n')
    chownSync(two.output, 12_345, 23_456)
    expect(overwriteBoth(two).status).toBe(0)
    const after = statSync(two.output)
    expect([after.uid, after.gid]).toEqual([12_345, 23_456])
  })

  // Spec: JCR-46, JCR-48
  it('SCN-931: should keep the previous output when its owner cannot be given to the new one', () => {
    const two = twoInputs()
    write(two.output, 'the previous output\n')
    const r = overwriteBoth(two, fault(two.cwd, `${onPlatform('linux')}\n${OWNER_REFUSED}`))
    expect(r.status).toBe(1)
    expect(parse(r.lines).failed[0]).toEqual({ input: 'plan.json', reason: expect.stringContaining(`${OTHER_OWNER} (EPERM put in by the test)`) })
    expect(readFileSync(two.output, 'utf8')).toBe('the previous output\n')
    expect(filesIn(two.out)).toEqual([outName('later.json'), outName('plan.json')])
  })

  // Spec: JCR-51
  it.each(['EPERM', 'EACCES', 'EBUSY'])('SCN-953: should tell to close the file when Windows refuses the rename with %s', (code) => {
    const two = twoInputs()
    write(two.output, 'the previous output\n')
    const r = overwriteBoth(two, fault(two.cwd, `${onPlatform('win32')}\n${renameRefused(two.output).replace("refuse('EBUSY')", `refuse('${code}')`)}`))
    expectOnlyLaterConverted(two, r, `the output ${join('out', outName('plan.json'))} ${HELD_OPEN} (${code} put in by the test)`)
    expect(readFileSync(two.output, 'utf8')).toBe('the previous output\n')
  })

  // Spec: JCR-52
  it('SCN-954: should tell to choose another folder or delete the file when another user owns the previous output', () => {
    const two = twoInputs()
    write(two.output, 'the previous output\n')
    const r = overwriteBoth(two, fault(two.cwd, `${onPlatform('linux')}\n${OWNER_REFUSED}`))
    expect(r.status).toBe(1)
    expect(parse(r.lines).failed[0]).toEqual({ input: 'plan.json', reason: expect.stringContaining(`the output ${join('out', outName('plan.json'))} ${OTHER_OWNER} (EPERM put in by the test)`) })
    expect(readFileSync(two.output, 'utf8')).toBe('the previous output\n')
    expect(filesIn(two.out)).toEqual([outName('later.json'), outName('plan.json')])
  })

  // Spec: JCR-53
  it.each([
    ['ENOSPC from the write', 'win32', PARTIAL_WRITE, 'ENOSPC'],
    ['EBUSY from the rename off Windows', 'linux', 'RENAME', 'EBUSY'],
    ['ENOENT from the rename on Windows', 'win32', 'RENAME', 'ENOENT'],
    ['EXDEV from the rename on Windows', 'win32', 'RENAME', 'EXDEV'],
    ['an owner refused with another code than EPERM', 'linux', `const fstat = fs.fstatSync
fs.fstatSync = (descriptor, options) => { const found = fstat(descriptor, options); found.uid += 1; return found }
fs.fchownSync = () => refuse('EIO')`, 'EIO'],
    ['a refused group on a file of the same user', 'linux', `const fstat = fs.fstatSync
fs.fstatSync = (descriptor, options) => { const found = fstat(descriptor, options); found.gid += 1; return found }
fs.fchownSync = () => refuse('EPERM')`, 'EPERM'],
  ] as const)('SCN-955: should keep the words of the other failures for %s', (_case, platform, body, code) => {
    const two = twoInputs()
    write(two.output, 'the previous output\n')
    const r = overwriteBoth(two, fault(two.cwd, `${onPlatform(platform)}\n${body === 'RENAME' ? renameRefused(two.output).replace("refuse('EBUSY')", `refuse('${code}')`) : body}`))
    expect(r.status).toBe(1)
    expect(parse(r.lines).failed[0]).toEqual({ input: 'plan.json', reason: expect.stringContaining(`could not be written: ${code} put in by the test`) })
    expect(readFileSync(two.output, 'utf8')).toBe('the previous output\n')
  })

  // Spec: JCR-51, JCR-53
  it('JCR-53: should not speak of a previous output where Windows refuses the rename and no previous output stands', () => {
    const two = twoInputs()
    const r = overwriteBoth(two, fault(two.cwd, `${onPlatform('win32')}
const path = require('node:path')
const rename = fs.renameSync
fs.renameSync = (source, target) => path.resolve(target) !== ${JSON.stringify(two.output)} ? rename(source, target) : refuse('EPERM')`))
    expectOnlyLaterConverted(two, r, 'could not be written: EPERM put in by the test')
    expect(filesIn(two.out)).toEqual([outName('later.json')])
  })

  // Spec: JCR-47, JCR-51
  it('JCR-51: should still tell to close the file when the temporary file cannot be removed either', () => {
    const two = twoInputs()
    write(two.output, 'the previous output\n')
    const r = overwriteBoth(two, fault(two.cwd, `${onPlatform('win32')}\n${renameRefused(two.output)}\nfs.unlinkSync = () => refuse('EPERM')`))
    expectOnlyLaterConverted(two, r, `${HELD_OPEN} (EBUSY put in by the test; EPERM put in by the test)`)
    expect(readFileSync(two.output, 'utf8')).toBe('the previous output\n')
  })

  // Spec: JCR-49
  it.skipIf(IS_ROOT)('SCN-932: should refuse to replace a read-only previous output', () => {
    const two = twoInputs()
    write(two.output, 'the previous output\n')
    chmodSync(two.output, 0o444)
    try {
      const r = overwriteBoth(two)
      expectOnlyLaterConverted(two, r, 'could not be written')
      expect(readFileSync(two.output, 'utf8')).toBe('the previous output\n')
      expect(filesIn(two.out)).toEqual([outName('later.json'), outName('plan.json')])
    } finally {
      chmodSync(two.output, 0o644)
    }
  })
})

describe('JCR-25 collisions', () => {
  it('JCR-25: two inputs that map to one output name: the first is converted, the other fails', () => {
    const cwd = freshFolder()
    const first = write(join(cwd, 'a', 'plan.json'), ALPHA_TEXT)
    const second = write(join(cwd, 'b', 'plan.json'), ALPHA_TEXT)
    const r = run(['--out', 'out', first, second], cwd)
    expect(r.status).toBe(1)
    const p = parse(r.lines)
    expect(p.converted.map((c) => same(c.input, first, cwd))).toEqual([true])
    expect(p.failed.map((f) => same(f.input, second, cwd))).toEqual([true])
    expect(p.summary).toEqual({ converted: 1, skipped: 0, failed: 1 })
    expect(filesIn(join(cwd, 'out'))).toEqual([outName('plan.json')])
  })
  it('JCR-25: two inputs mapping to one name fail even with --overwrite', () => {
    const cwd = freshFolder()
    const first = write(join(cwd, 'a', 'plan.json'), ALPHA_TEXT)
    const second = write(join(cwd, 'b', 'plan.json'), ALPHA_TEXT)
    const r = run(['--out', 'out', '--overwrite', first, second], cwd)
    expect(r.status).toBe(1)
    expect(parse(r.lines).summary).toEqual({ converted: 1, skipped: 0, failed: 1 })
  })
  it('JCR-25: an output path equal to one of the inputs fails and that input is not overwritten', () => {
    const cwd = freshFolder()
    const source = write(join(cwd, 'work', 'plan.json'), ALPHA_TEXT)
    // Why: the stale file under the output name is an input too; it is no GRS JSON, so it fails on its own.
    const target = write(join(cwd, 'work', outName('plan.json')), 'not json\n')
    const r = run(['--out', 'work', '--overwrite', source, target], cwd)
    expect(r.status).toBe(1)
    const p = parse(r.lines)
    expect(p.converted).toEqual([])
    expect(p.failed.map((f) => resolve(cwd, f.input).toLowerCase()).sort()).toEqual([source, target].map((x) => x.toLowerCase()).sort())
    expect(readFileSync(target, 'utf8')).toBe('not json\n')
  })
})

describe('JCB-4 inputs', () => {
  it('JCB-4: a folder gives its direct *.json files (any case), in name order, without subfolders or other files', () => {
    const cwd = freshFolder()
    for (const name of ['c.Json', 'A.JSON', 'b.json']) write(join(cwd, 'old', name), ALPHA_TEXT)
    write(join(cwd, 'old', 'readme.txt'), 'x')
    write(join(cwd, 'old', 'd.json.bak'), ALPHA_TEXT)
    write(join(cwd, 'old', 'sub', 'deep.json'), ALPHA_TEXT)
    const r = run(['--out', 'converted', 'old'], cwd)
    expect(r.status).toBe(0)
    const p = parse(r.lines)
    expect(p.unknown).toEqual([])
    expect(p.converted.map((c) => resolve(cwd, c.input).split(/[\\/]/).pop())).toEqual(['A.JSON', 'b.json', 'c.Json'])
    expect(filesIn(join(cwd, 'converted'))).toEqual(['A.JSON', 'b.json', 'c.Json'].map(outName))
    expect(p.summary).toEqual({ converted: 3, skipped: 0, failed: 0 })
  })
  it('JCB-4: inputs are processed in the order given', () => {
    const cwd = freshFolder()
    const z = write(join(cwd, 'z.json'), ALPHA_TEXT)
    const a = write(join(cwd, 'a.json'), ALPHA_TEXT)
    const r = run(['--out', 'out', z, a], cwd)
    expect(parse(r.lines).converted.map((c) => resolve(cwd, c.input).split(/[\\/]/).pop())).toEqual(['z.json', 'a.json'])
  })
  it('JCB-4: a file named twice (directly and through its folder) is processed once', () => {
    const cwd = freshFolder()
    const plan = write(join(cwd, 'old', 'plan.json'), ALPHA_TEXT)
    const r = run(['--out', 'out', plan, 'old', join('old', 'plan.json')], cwd)
    expect(r.status).toBe(0)
    const p = parse(r.lines)
    expect(p.unknown).toEqual([])
    expect(p.converted).toHaveLength(1)
    expect(p.failed).toEqual([])
    expect(p.summary).toEqual({ converted: 1, skipped: 0, failed: 0 })
  })
  it('JCB-4 / JCB-6: a mix of alpha, early beta, 1.0.0, 2.0.0 and a folder gives converted and skipped lines and exit 0', () => {
    const cwd = freshFolder()
    write(join(cwd, 'old', 'one.json'), ALPHA_TEXT)
    write(join(cwd, 'old', 'three.json'), SEMVER_TEXT)
    write(join(cwd, 'old', 'two.json'), EARLY_BETA_TEXT)
    write(join(cwd, 'old', 'four.json'), NEWEST_TEXT)
    const r = run(['--out', 'out', 'old'], cwd)
    expect(r.status).toBe(0)
    expect(parse(r.lines).summary).toEqual({ converted: 3, skipped: 1, failed: 0 })
    expect(filesIn(join(cwd, 'out'))).toEqual([outName('one.json'), outName('three.json'), outName('two.json')])
  })
})

describe('JCR-22 the command needs only its own folder', () => {
  it('JCR-22: the folder tools/grs-json-converter copied elsewhere converts the same bytes', () => {
    const cwd = freshFolder()
    const copy = join(cwd, 'only-the-folder', 'grs-json-converter')
    cpSync(TOOL_DIR, copy, { recursive: true })
    write(join(cwd, 'data', 'plan.json'), ALPHA_TEXT)
    const r = run(['--out', 'out', join('data', 'plan.json')], cwd, join(copy, 'grs-json-convert.mjs'))
    expect(r.stderr).toBe('')
    expect(r.status).toBe(0)
    expect(readFileSync(join(cwd, 'out', outName('plan.json'))).equals(expectedConversion(ALPHA_SAMPLE).bytes)).toBe(true)
  })
})

describe('JCR-3 grs-json-versions.json carries table 1', () => {
  const VERSIONS = readJson(join(TOOL_DIR, 'grs-json-versions.json'))
  const stringsOf = (value: unknown): string[] => {
    if (typeof value === 'string') return [value]
    if (Array.isArray(value)) return value.flatMap(stringsOf)
    if (value && typeof value === 'object') return Object.values(value).flatMap(stringsOf)
    return []
  }
  // Why: the spec fixes no shape for the copy, so the entries are found wherever they sit.
  const findRows = (value: unknown): unknown[] | undefined => {
    if (Array.isArray(value)) {
      if (TABLE_1.every((row) => value.some((item) => item && typeof item === 'object' && Object.values(item).includes(row.name)))) return value
      for (const item of value) { const found = findRows(item); if (found) return found }
    } else if (value && typeof value === 'object') {
      for (const item of Object.values(value)) { const found = findRows(item); if (found) return found }
    }
    return undefined
  }
  it('JCR-3 / JCR-2: one entry per row of table 1, oldest first, each with its name, screen names, key and value', () => {
    const rows = findRows(VERSIONS)
    expect(rows, 'an array of entries naming every version of table 1').toBeDefined()
    const entries = (rows ?? []).filter((item) => item && typeof item === 'object')
    const order = TABLE_1.map((row) => entries.findIndex((item) => Object.values(item as Obj).includes(row.name)))
    expect(order).toEqual([...order].sort((a, b) => a - b))
    for (const row of TABLE_1) {
      const entry = entries.find((item) => Object.values(item as Obj).includes(row.name))
      const strings = stringsOf(entry)
      for (const value of [row.name, row.screenEn, row.screenJa, row.key, row.value]) {
        expect(strings, `${row.id} carries ${value}`).toContain(value)
      }
    }
  })
  it('JCR-3: the JCV-2 value in the copy is the one UTC instant x-grsChanges row, the JCV-3 value the first semver row, the JCV-4 value the first of major 2', () => {
    expect(stringsOf(VERSIONS)).toContain(BETA_VERSION)
    expect(stringsOf(VERSIONS)).toContain(SEMVER_VERSION)
    expect(stringsOf(VERSIONS)).toContain(NEWEST)
  })
})

describe('JCR-21 build_converter_page.py --check', () => {
  const python = (args: string[], cwd: string): { status: number | null; out: string } => {
    const done = spawnSync('python', args, { cwd, encoding: 'utf8', timeout: 120_000 })
    if (done.error) throw done.error
    return { status: done.status, out: `${done.stdout ?? ''}${done.stderr ?? ''}` }
  }
  it('JCR-21: --check exits 0 on the committed tree', () => {
    const r = python([join(TOOL_DIR, 'build_converter_page.py'), '--check'], ROOT)
    expect(r.status, r.out).toBe(0)
  })

  // Why: the break cases damage a mirror in a temporary folder, never the real tree.
  const mirror = (): string => {
    const cwd = freshFolder()
    cpSync(TOOL_DIR, join(cwd, 'tools', 'grs-json-converter'), { recursive: true })
    cpSync(join(ROOT, 'docs', 'grs-json-converter'), join(cwd, 'docs', 'grs-json-converter'), { recursive: true })
    cpSync(join(ROOT, 'docs', 'spec', '_source', 'grs-document.schema.json'), join(cwd, 'docs', 'spec', '_source', 'grs-document.schema.json'))
    return cwd
  }
  const buildIn = (cwd: string, args: string[]): { status: number | null; out: string } =>
    python([join(cwd, 'tools', 'grs-json-converter', 'build_converter_page.py'), ...args], cwd)

  it('JCR-21: a page one byte off makes --check exit 1 and name the page', () => {
    const cwd = mirror()
    expect(buildIn(cwd, ['--check']).status, 'precondition: the untouched mirror is up to date').toBe(0)
    const page = join(cwd, 'docs', 'grs-json-converter', 'index.html')
    writeFileSync(page, Buffer.concat([readFileSync(page), Buffer.from(' ')]))
    const r = buildIn(cwd, ['--check'])
    expect(r.status).toBe(1)
    expect(r.out).toContain('index.html')
  })
  it('JCR-21 / JCR-3: a new value of the UTC instant x-grsChanges row makes grs-json-versions.json stale for --check', () => {
    const cwd = mirror()
    const schemaPath = join(cwd, 'docs', 'spec', '_source', 'grs-document.schema.json')
    const schema = readJson(schemaPath)
    schema['x-grsChanges'] = schema['x-grsChanges'].map((row: Obj) =>
      row.grsJsonVersion === BETA_VERSION ? { ...row, grsJsonVersion: '2099-12-31T23:59:59Z' } : row)
    writeFileSync(schemaPath, JSON.stringify(schema, null, 2))
    const r = buildIn(cwd, ['--check'])
    expect(r.status).toBe(1)
    expect(r.out).toContain('grs-json-versions.json')
  })
  it('JCR-3: a second x-grsChanges row in the UTC instant form stops the build with a reason and writes no copy', () => {
    const cwd = mirror()
    const schemaPath = join(cwd, 'docs', 'spec', '_source', 'grs-document.schema.json')
    const schema = readJson(schemaPath)
    schema['x-grsChanges'] = [...schema['x-grsChanges'], { ...schema['x-grsChanges'][0], grsJsonVersion: '2099-12-31T23:59:59Z' }]
    writeFileSync(schemaPath, JSON.stringify(schema, null, 2))
    const versions = join(cwd, 'tools', 'grs-json-converter', 'grs-json-versions.json')
    const before = hashOf(versions)
    const r = buildIn(cwd, [])
    expect(r.status).not.toBe(0)
    expect(r.out).toContain('exactly one')
    expect(hashOf(versions)).toBe(before)
  })
  const stopsWith = (change: (rows: Obj[]) => Obj[], reason: string): void => {
    const cwd = mirror()
    const schemaPath = join(cwd, 'docs', 'spec', '_source', 'grs-document.schema.json')
    const schema = readJson(schemaPath)
    schema['x-grsChanges'] = change(schema['x-grsChanges'])
    writeFileSync(schemaPath, JSON.stringify(schema, null, 2))
    const versions = join(cwd, 'tools', 'grs-json-converter', 'grs-json-versions.json')
    const page = join(cwd, 'docs', 'grs-json-converter', 'index.html')
    const before = [hashOf(versions), hashOf(page)]
    const r = buildIn(cwd, [])
    expect(r.status).not.toBe(0)
    expect(r.out).toContain(reason)
    expect([hashOf(versions), hashOf(page)]).toEqual(before)
  }
  it('JCR-3: no x-grsChanges row in the semver form stops the build with a reason and writes nothing', () => {
    stopsWith((rows) => rows.filter((row) => !SEMVER_FORM.test(String(row.grsJsonVersion))), 'semver')
  })
  it('JCR-3: a first semver row and a last semver row of other majors stop the build with a reason and write nothing', () => {
    stopsWith((rows) => [...rows, { ...rows[rows.length - 1], grsJsonVersion: '3.0.0' }], 'table 1')
  })
  it('JCR-3: an empty x-grsChanges stops the build with a reason and writes no copy', () => {
    const cwd = mirror()
    const schemaPath = join(cwd, 'docs', 'spec', '_source', 'grs-document.schema.json')
    const schema = readJson(schemaPath)
    schema['x-grsChanges'] = []
    writeFileSync(schemaPath, JSON.stringify(schema, null, 2))
    const versions = join(cwd, 'tools', 'grs-json-converter', 'grs-json-versions.json')
    const before = hashOf(versions)
    const r = buildIn(cwd, [])
    expect(r.status).not.toBe(0)
    expect(r.out.trim().length).toBeGreaterThan(0)
    expect(hashOf(versions)).toBe(before)
  })
})

describe('spec anchors', () => {
  it('JCR-9 / JCR-10 / JCR-22 / JCR-23 clauses are present', () => {
    expect(specLineOf('`JCR-9`')).toContain('JSON.stringify(doc, null, 2)')
    expect(specLineOf('`JCR-10`')).toContain('BOM')
    expect(specLineOf('`JCR-22`')).toContain('このフォルダだけを取り出して置いても動く')
    expect(specLineOf('`JCR-23`')).toContain('ASCII')
  })
})
