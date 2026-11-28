// CR-699: a written GRS JSON opens with "$schema", its version is a UTC instant, the schema holds an empty ledger.

import { existsSync } from 'node:fs'
import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { specTable, unbroken } from './spec-table'

const DR_4_FIRST_KEY =
  '`$schema` / `schemaVersion` / `documentStamp` / `changeLog` の 4 つを置き、`$schema` を文書の先頭の鍵とすること（MUST）'
// Spec: IMPS-1012
const FR_073_FORM = '`GRS` は、形式の版を RFC 3339 の UTC の `YYYY-MM-DDTHH:MM:SSZ` の書式で書くこと。'
const FR_073_NO_FRACTION = '`GRS` は、形式の版に、小数秒と `Z` 以外の帯を書かないこと。'
const FR_073_STRING_ORDER = '`GRS` は、版の判別を文字列の大小で行うこと。'
const FR_073_NEWER_UNREADABLE = '`GRS` は、動いている `GRS` の造りが知る最大の版より新しい版を、読めない版とすること。'
// Why: CR-822 (JDG-2985) keeps the promise in FR-073; when the version is raised is docs/development-rules/10-versions.md.
const FR_073_RAISE_TO_INSTANT = '文書の形（`_assets/fig-erd-detail.md` の 表 T-058 の列と、表 T-052 の鍵）が変わったとき、形式の版は、それまでのどの版よりも新しい時刻になること。'
// Spec: IMPS-1015
const FR_073_NO_LEDGER_ROW_BEFORE_USE = '`S-541` が `null` の間、どの変更も、刊行するスキーマの変更の台帳（`05-07-design.md` の Chapter 6.2）に行を足さないこと。'
const CH_6_2_ID = '刊行するスキーマの `$id` は、`_assets/tbl-settings.md` の 表 T-206 の `S-540` の所とすること。'
// Spec: IMPS-1384
const CH_6_2_WRITTEN_FIRST =
  '`GRS JSON` を書き出すとき、`GRS` は、ルートの先頭の鍵に `"$schema"` を書くこと。`GRS` は、`"$schema"` の値を `S-540` の所とすること。'
const CH_6_2_ROOT_ACCEPTS = '刊行するスキーマのルートは、`"$schema"` を必須の鍵として受けること。'
const CH_6_2_NOT_REFUSED_BY_VALUE = '`GRS JSON` を読むとき、`GRS` は、`"$schema"` の値を理由に文書を拒まないこと。'
const CH_6_2_LEDGER = '刊行するスキーマは、ルートの注釈の語 `x-grsChanges` に、変更の台帳を配列で持つこと。'
const CH_6_2_NO_LEDGER_WRITTEN = '`GRS JSON` を書き出すとき、`GRS` は、変更の台帳を載せないこと。'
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
const KNOWN_VERSION = String(TEMPLATE_ROOT['schemaVersionUtc'])
const INSTANT_FORM = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/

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

function secondsMoved(instant: string, seconds: number): string {
  return new Date(Date.parse(instant) + seconds * 1000).toISOString().replace(/\.\d{3}Z$/, 'Z')
}

describe('CR-699 -- the clauses these cases hold are the manuscript words', () => {
  it('DR-4, FR-073 and Chapter 6.2 still say what the cases below press', () => {
    for (const clause of [
      DR_4_FIRST_KEY,
      FR_073_FORM,
      FR_073_NO_FRACTION,
      FR_073_STRING_ORDER,
      FR_073_NEWER_UNREADABLE,
      FR_073_RAISE_TO_INSTANT,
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
    for (const key of ['schemaVersionUtc', 'documentStamp']) {
      expect(Object.keys(written), key).toContain(key)
    }
    // Why: beta writes no empty array (JDG-3309) and changeLogEntries holds at least one entry (minItems 1).
    expect(TEMPLATE_ROOT['changeLogEntries'], 'premise: the template holds no change log entry').toBeUndefined()
    expect(Object.keys(written), 'changeLogEntries').not.toContain('changeLogEntries')
  })

  // Why: the frozen beta schema requires only schemaVersionUtc and scheduleData (JDG-3807); the writer still writes "$schema" first (JDG-3714).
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
  // Why: the frozen beta schema lists "$schema" as a property, typed string, with no const, and does not require it (JDG-3807).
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
  // Spec: IMPS-1390
  // Why: the ledger is written from CR-851 on (JDG-3262) while S-541 stays null; GRS does not read it, it refuses an
  // older version as formatTooOld (spec-rows-map :648).
  it('x-grsChanges is an array, and while S-541 is null it holds the CR-851 rows only', () => {
    expect(Array.isArray(PUBLISHED_SCHEMA['x-grsChanges'])).toBe(true)
    expect(S_541).toBe('null')
    const rows = PUBLISHED_SCHEMA['x-grsChanges'] as readonly { readonly version: string }[]
    expect(rows.length, 'the CR-851 rows').toBeGreaterThan(0)
    expect([...new Set(rows.map((one) => one.version))], 'every row is the CR-851 version').toEqual([KNOWN_VERSION])
  })

  it(`FR-073 -- the ledger source holds the same CR-851 rows while S-541 is null (JDG-3262)`, () => {
    expect(S_541).toBe('null')
    expect(LEDGER_SOURCE['changes']).toEqual(PUBLISHED_SCHEMA['x-grsChanges'])
  })

  // Spec: IMPS-1388
  it(`Chapter 6.2 -- ${CH_6_2_NO_LEDGER_WRITTEN}`, () => {
    const text = jsonFromDocument(templateDocument())
    expect(text.includes('x-grsChanges')).toBe(false)
  })
})

describe(`FR-073 -- ${FR_073_FORM}`, () => {
  it(`FR-073 -- ${FR_073_NO_FRACTION}`, () => {
    const written = JSON.parse(jsonFromDocument(templateDocument())) as Record<string, unknown>
    const version = String(written['schemaVersionUtc'])
    expect(version).toMatch(INSTANT_FORM)
    expect(version.length).toBe(20)
    expect(secondsMoved(version, 0)).toBe(version)
  })

  it(`FR-073 -- ${FR_073_RAISE_TO_INSTANT}`, () => {
    // Why: the beta schema binds no const on schemaVersionUtc; the version it publishes is its last x-grsChanges row
    // (tools/grs-json-converter/alpha-to-beta.d.mts names that row as the beta schema version).
    const changes = PUBLISHED_SCHEMA['x-grsChanges'] as readonly { readonly version: string }[]
    const published = String(changes[changes.length - 1]?.version)
    expect(published).toBe(KNOWN_VERSION)
    expect(published).toMatch(INSTANT_FORM)
  })
})

describe(`FR-073 -- ${FR_073_NEWER_UNREADABLE}`, () => {
  // Spec: IMPS-1001
  it(`FR-073 -- ${FR_073_STRING_ORDER}: one second after the known version is newer`, () => {
    const later = secondsMoved(KNOWN_VERSION, 1)
    expect(later > KNOWN_VERSION).toBe(true)
    const reading = opened({ ...TEMPLATE_ROOT, schemaVersionUtc: later })
    if (reading.ok) expect(reading.formatVersion).toBe('newerThanKnown')
    else expect(reading.reason).toBe('RS-64')
  })

  // Why: GRS reads no version older than the one it knows (JDG-3306): one second before is refused as formatTooOld
  // (RS-91, whose notice carries the converter address S-638), never as newer.
  it('FR-073: the known version itself opens and is not newer; one second before it is refused as too old, not as newer', () => {
    const known = opened({ ...TEMPLATE_ROOT, schemaVersionUtc: KNOWN_VERSION })
    expect(known.ok, KNOWN_VERSION).toBe(true)
    if (known.ok) expect(known.formatVersion, KNOWN_VERSION).not.toBe('newerThanKnown')
    const before = secondsMoved(KNOWN_VERSION, -1)
    const older = opened({ ...TEMPLATE_ROOT, schemaVersionUtc: before })
    expect(older.ok, before).toBe(false)
    if (!older.ok) expect(older.reason, before).toBe('RS-91')
  })
})
