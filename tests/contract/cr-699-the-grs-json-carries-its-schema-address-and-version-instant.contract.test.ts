// File: cr-699-the-grs-json-carries-its-schema-address-and-version-instant.contract.test: CR-699: a written GRS JSON opens with "$schema", its version is semver (CR-905), the schema holds the ledger.

import { existsSync } from 'node:fs'
import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { specTable, unbroken } from './spec-table'

const DR_4_FIRST_KEY =
  '`$schema` / `grsJsonVersion` / `writerBuiltAt` / `documentStamp` / `changeLogEntries` の 5 つを置き、`$schema` を文書の先頭の鍵とすること（MUST）'
// Spec: IMPS-1012
const FR_073_FORM =
  '`GRS` は、形式のバージョン（`grsJsonVersion`）を semver の `MAJOR.MINOR.PATCH`（3 つの 10 進の整数をピリオドで区切り、0 のほかは頭に 0 を付けず、pre-release とビルドの印を付けない）で書くこと。'
const FR_073_NUMBER_ORDER = '`GRS` は、2 つのバージョンを、メジャー・マイナー・パッチの順に整数として比べること。'
const FR_073_NO_STRING_ORDER = '`GRS` は、バージョンを文字列の大小で比べないこと。'
// Spec: IMPS-1001
const FR_073_NEWER_UNREADABLE =
  '`GRS` は、メジャーが動いている `GRS` の造りの知る最大のバージョン（`newestKnownGrsJsonVersion`）と同じで、マイナーかパッチが大きいバージョンを、読めないバージョンとすること。'
// Spec: IMPS-1014
const FR_073_RAISE_ONE_PART =
  '文書の形（`_assets/fig-erd-detail.md` の 表 T-058 の列と、表 T-052 の鍵）か、刊行するスキーマの説明が変わったとき、`GRS` は、`IMPS-1013` の 3 つの数のうち当たる最も上の数を 1 つ上げ、上げた数より下の数を 0 にすること。'
// Spec: IMPS-1015
const FR_073_NO_LEDGER_ROW_BEFORE_USE = '⚠️ `S-541` が `null` の間も、変更の台帳の原稿（`05-07-design.md` の Chapter 6.2 の 表 T-738 の `IMPS-1387`）は、CR-851 が足した 1 行（α の文書を文書ごと拒む `refused` の行）から始まり、CR-851 の後に文書の形を変える変更が、変えた鍵 1 つにつき 1 行を足す —— `S-541` が `null` の間、`GRS` は台帳の行で古い形の文書を読み替えない（1 文目）。'
const CH_6_2_ID = '刊行するスキーマの `$id` は、`_assets/tbl-settings.md` の 表 T-206 の `S-540` の所とすること。'
// Spec: IMPS-1384
const CH_6_2_WRITTEN_FIRST =
  '`GRS JSON` をエクスポートするとき、`GRS` は、ルートの先頭の鍵に `"$schema"` を書くこと。`GRS` は、`"$schema"` の値を `S-540` の所とすること。'
const CH_6_2_ROOT_ACCEPTS = '刊行するスキーマのルートは、`"$schema"` を鍵として受けること。'
const CH_6_2_NOT_REFUSED_BY_VALUE = '`GRS JSON` を読むとき、`GRS` は、`"$schema"` の値を理由に文書を拒まないこと。'
const CH_6_2_LEDGER = '刊行するスキーマは、ルートの注釈の語 `x-grsChanges` に、変更の台帳を配列で持つこと。'
const CH_6_2_NO_LEDGER_WRITTEN = '`GRS JSON` をエクスポートするとき、`GRS` は、変更の台帳を載せないこと。'
const CH_6_2_SCHEMA_PLACE = '起こしたスキーマの置き場は、`_source/grs-document.schema.json` とすること。'

const SPEC_DIR = join(process.cwd(), 'docs', 'spec')
const read = (...parts: string[]): string => readRepoFile(join(...parts), 'utf8').replace(/\r\n/g, '\n')
const REQUIREMENTS = unbroken(read(SPEC_DIR, '01-04-requirements.md'))
const DESIGN = unbroken(read(SPEC_DIR, '05-07-design.md'))

const SCHEMA_PATH = join(SPEC_DIR, '_source', 'grs-document.schema.json')
const PUBLISHED_SCHEMA = JSON.parse(read(SCHEMA_PATH)) as Record<string, any>
const LEDGER_SOURCE = JSON.parse(read(SPEC_DIR, '_source', 'grs-json-changes.json')) as Record<string, any>

const TEMPLATE_TEXT = read(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json')
const TEMPLATE_ROOT = JSON.parse(TEMPLATE_TEXT) as Record<string, unknown>

// Spec: T-206
function settingDefault(id: string): string {
  const row = specTable('T-206').rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table T-206 has no row ${id}`)
  return (row.cells[1] ?? '').replace(/^`|`$/g, '')
}

const S_540 = settingDefault('S-540')
const S_541 = settingDefault('S-541')

// Why: FR-027's template carries the version this build knows; DR-4 names it as the one place.
const KNOWN_VERSION = String(TEMPLATE_ROOT['grsJsonVersion'])
const INSTANT_FORM = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/
const SEMVER_FORM = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/

function opened(root: Record<string, unknown>): ReturnType<typeof documentFromJson> {
  return documentFromJson(JSON.stringify(root), KNOWN_VERSION)
}

function templateDocument(): Document {
  const reading = documentFromJson(TEMPLATE_TEXT, KNOWN_VERSION)
  if (!reading.ok) throw new Error(`the startup template does not open: ${JSON.stringify(reading.faults)}`)
  return reading.document
}

function withoutKey(root: Record<string, unknown>, key: string): Record<string, unknown> {
  return Object.fromEntries(Object.entries(root).filter(([one]) => one !== key))
}

// Why: moves one part of the known version by a step, so the cases follow the version the build knows.
function versionMoved(version: string, part: 0 | 1 | 2, step: number): string {
  const found = SEMVER_FORM.exec(version)
  if (found === null) throw new Error(`${version} is not a semver version`)
  const parts = [Number(found[1]), Number(found[2]), Number(found[3])]
  parts[part] = (parts[part] ?? 0) + step
  return parts.join('.')
}

describe('CR-699 -- the clauses these cases hold are the manuscript words', () => {
  it('DR-4, FR-073 and Chapter 6.2 still say what the cases below press', () => {
    for (const clause of [
      DR_4_FIRST_KEY,
      FR_073_FORM,
      FR_073_NUMBER_ORDER,
      FR_073_NO_STRING_ORDER,
      FR_073_NEWER_UNREADABLE,
      FR_073_RAISE_ONE_PART,
      FR_073_NO_LEDGER_ROW_BEFORE_USE,
    ]) {
      expect(REQUIREMENTS.includes(clause), clause).toBe(true)
    }
    for (const clause of [
      CH_6_2_ID,
      CH_6_2_WRITTEN_FIRST,
      CH_6_2_ROOT_ACCEPTS,
      CH_6_2_NOT_REFUSED_BY_VALUE,
      CH_6_2_LEDGER,
      CH_6_2_NO_LEDGER_WRITTEN,
      CH_6_2_SCHEMA_PLACE,
    ]) {
      expect(DESIGN.includes(clause), clause).toBe(true)
    }
    expect(S_540.startsWith('https://'), 'S-540 states an address').toBe(true)
  })
})

describe(`表 T-052 DR-4 -- ${DR_4_FIRST_KEY}`, () => {
  // Spec: IMPS-1060
  it('DR-4 / S-540: the first key of a written GRS JSON is "$schema", holding the S-540 address', () => {
    const written = JSON.parse(jsonFromDocument(templateDocument())) as Record<string, unknown>
    expect(Object.keys(written)[0]).toBe('$schema')
    expect(written['$schema']).toBe(S_540)
    for (const key of ['grsJsonVersion', 'documentStamp']) {
      expect(Object.keys(written), key).toContain(key)
    }
    expect(TEMPLATE_ROOT['changeLogEntries'], 'premise: the template holds no change log entry').toBeUndefined()
    expect(Object.keys(written), 'changeLogEntries').not.toContain('changeLogEntries')
  })

  it('DR-4: a document without "$schema" opens', () => {
    const reading = opened(withoutKey(TEMPLATE_ROOT, '$schema'))
    expect(reading.ok, JSON.stringify(reading.ok ? null : reading.faults)).toBe(true)
  })
})

describe(`Chapter 6.2 -- ${CH_6_2_WRITTEN_FIRST}`, () => {
  it('S-540: re-writing a read document writes the current address, not the one it was read with', () => {
    const reading = opened({ ...TEMPLATE_ROOT, $schema: 'https://example.invalid/an-older-place.json' })
    expect(reading.ok).toBe(true)
    if (!reading.ok) return
    const written = JSON.parse(jsonFromDocument(reading.document)) as Record<string, unknown>
    expect(Object.keys(written)[0]).toBe('$schema')
    expect(written['$schema']).toBe(S_540)
  })
})

describe(`Chapter 6.2 -- ${CH_6_2_NOT_REFUSED_BY_VALUE}`, () => {
  for (const [what, value] of [
    ['a number', 42],
    ['another address', 'https://example.invalid/somewhere-else.schema.json'],
    ['an empty string', ''],
  ] as const) {
    // Spec: IMPS-1386
    it(`DR-4 / Chapter 6.2: a "$schema" holding ${what} is read`, () => {
      const reading = opened({ ...TEMPLATE_ROOT, $schema: value })
      expect(reading.ok, JSON.stringify(reading.ok ? null : reading.faults)).toBe(true)
    })
  }
})

describe(`Chapter 6.2 -- ${CH_6_2_ROOT_ACCEPTS}`, () => {
  // Spec: IMPS-1385
  it('the published root takes "$schema" as a string property, never a const, and does not require it', () => {
    expect(PUBLISHED_SCHEMA['required']).not.toContain('$schema')
    const own = PUBLISHED_SCHEMA['properties']?.['$schema'] as Record<string, unknown> | undefined
    expect(own, 'the root lists "$schema"').toBeDefined()
    expect(own?.['type']).toBe('string')
    expect(own !== undefined && 'const' in own).toBe(false)
  })
})

describe(`Chapter 6.2 -- ${CH_6_2_ID}`, () => {
  // Spec: IMPS-1383
  it('S-540: the published schema names the S-540 address as its $id', () => {
    expect(PUBLISHED_SCHEMA['$id']).toBe(S_540)
  })

  it(`Chapter 6.2 -- ${CH_6_2_SCHEMA_PLACE}`, () => {
    expect(existsSync(SCHEMA_PATH)).toBe(true)
    expect(S_540.endsWith('/_source/grs-document.schema.json')).toBe(true)
  })
})

describe(`Chapter 6.2 -- ${CH_6_2_LEDGER}`, () => {
  // Spec: IMPS-1390, IMPS-1016
  it('x-grsChanges is an array, and after the S-541 declaration it holds the CR-851 row and the rows of the known version', () => {
    expect(Array.isArray(PUBLISHED_SCHEMA['x-grsChanges'])).toBe(true)
    expect(S_541).toBe('1.0.0')
    const rows = PUBLISHED_SCHEMA['x-grsChanges'] as readonly { readonly grsJsonVersion: string }[]
    const versions = [...new Set(rows.map((one) => one.grsJsonVersion))]
    expect(versions).toHaveLength(5)
    expect(versions[0]).toMatch(INSTANT_FORM)
    expect(versions.slice(1)).toEqual(['1.0.0', '1.1.0', '2.0.0', KNOWN_VERSION])
  })

  it(`FR-073 -- the ledger source holds the versions of the published rows after the S-541 declaration (JDG-3262)`, () => {
    expect(S_541).toBe('1.0.0')
    const versionsOf = (rows: readonly { readonly grsJsonVersion: string }[]): string[] => [...new Set(rows.map((one) => one.grsJsonVersion))]
    expect(versionsOf(PUBLISHED_SCHEMA['x-grsChanges'])).toEqual(versionsOf(LEDGER_SOURCE['changes']))
    expect(PUBLISHED_SCHEMA['x-grsChanges']).toHaveLength(versionsOf(LEDGER_SOURCE['changes']).length)
  })

  // Spec: IMPS-1388
  it(`Chapter 6.2 -- ${CH_6_2_NO_LEDGER_WRITTEN}`, () => {
    const text = jsonFromDocument(templateDocument())
    expect(text.includes('x-grsChanges')).toBe(false)
  })
})

describe(`FR-073 -- ${FR_073_FORM}`, () => {
  it('FR-073 -- a written GRS JSON carries a semver version', () => {
    const written = JSON.parse(jsonFromDocument(templateDocument())) as Record<string, unknown>
    const version = String(written['grsJsonVersion'])
    expect(version).toMatch(SEMVER_FORM)
    expect(version).toBe(KNOWN_VERSION)
  })

  it(`FR-073 -- ${FR_073_RAISE_ONE_PART}`, () => {
    const changes = PUBLISHED_SCHEMA['x-grsChanges'] as readonly { readonly grsJsonVersion: string }[]
    const published = String(changes[changes.length - 1]?.grsJsonVersion)
    expect(published).toBe(KNOWN_VERSION)
    expect(published).toMatch(SEMVER_FORM)
  })
})

describe(`FR-073 -- ${FR_073_NEWER_UNREADABLE}`, () => {
  // Spec: IMPS-1001
  it.each([
    ['patch', 2],
    ['minor', 1],
  ] as const)(`FR-073 -- ${FR_073_NUMBER_ORDER}: one %s after the known version is newer`, (_part, part) => {
    const later = versionMoved(KNOWN_VERSION, part, 1)
    const reading = opened({ ...TEMPLATE_ROOT, grsJsonVersion: later })
    expect(reading.ok, later).toBe(true)
    if (reading.ok) expect(reading.formatVersion).toBe('newerThanKnown')
  })

  it(`FR-073 -- ${FR_073_NO_STRING_ORDER}: minor 10 is newer than minor 9, though it sorts lower as a string`, () => {
    // Why: from the known major with minor 9 and 10, so the premise holds whatever the known minor is (1.1.0 from CR-915).
    const major = KNOWN_VERSION.split('.')[0]
    const nine = `${major}.9.0`
    const ten = `${major}.10.0`
    expect(ten < nine, 'premise: minor 10 sorts lower as a string').toBe(true)
    const reading = documentFromJson(JSON.stringify({ ...TEMPLATE_ROOT, grsJsonVersion: ten }), nine)
    expect(reading.ok, ten).toBe(true)
    if (reading.ok) expect(reading.formatVersion).toBe('newerThanKnown')
  })

  it('FR-073: one major after the known version is refused as newer (RS-64)', () => {
    const later = versionMoved(KNOWN_VERSION, 0, 1)
    const reading = opened({ ...TEMPLATE_ROOT, grsJsonVersion: later })
    expect(reading.ok, later).toBe(false)
    if (!reading.ok) expect(reading.reason).toBe('RS-64')
  })

  it('FR-073: the known version itself opens and is not newer; one major before it is refused as too old, not as newer', () => {
    const known = opened({ ...TEMPLATE_ROOT, grsJsonVersion: KNOWN_VERSION })
    expect(known.ok, KNOWN_VERSION).toBe(true)
    if (known.ok) expect(known.formatVersion, KNOWN_VERSION).not.toBe('newerThanKnown')
    const before = versionMoved(KNOWN_VERSION, 0, -1)
    const older = opened({ ...TEMPLATE_ROOT, grsJsonVersion: before })
    expect(older.ok, before).toBe(false)
    if (!older.ok) expect(older.reason, before).toBe('RS-91')
  })
})
