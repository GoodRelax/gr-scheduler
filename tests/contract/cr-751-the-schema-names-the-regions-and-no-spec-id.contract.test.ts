// CR-751 (spec-only): the generated schema states the T-376 regions as enums, the S-582 span limit as maxItems, the minute-level reading, and names no specification ID (Chapter 6.2, JDG-2039).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { settingNumber } from '../fixtures/setting-number'
import { bare, specTable } from './spec-table'

type Json = Record<string, any>

const SOURCE = join(process.cwd(), 'docs', 'spec', '_source')
const SCHEMA = JSON.parse(readRepoFile(join(SOURCE, 'grs-document.schema.json'), 'utf8')) as Json
const DEFS = SCHEMA['$defs'] as Json
const SETTINGS = SCHEMA['properties']['documentSettings']['properties'] as Json

// Spec: T-376
// Why: CR-755 -- the values are the table's keys; the base keys take the standard-time rows only.
const T376 = specTable('T-376')
const REGIONS: readonly string[] = T376.rows.map((row) => bare(row.by['鍵'] ?? ''))
const STANDARD_KEYS: readonly string[] = T376.rows.filter((row) => row.by['種'] === '標準時').map((row) => bare(row.by['鍵'] ?? ''))
// Why: beta writes a zone as its UTC offset -- the alpha key `UTC+09:00` is `+09:00` (MAPPING.md, JDG-3644).
const STANDARD_OFFSETS: readonly string[] = STANDARD_KEYS.map((key) => key.replace(/^UTC/, ''))
// Why: a daylight row `UTC-04:00 DST` is `{utcOffset: "-04:00", zoneNameType: daylight}` and lives only in
// additionalTimeZones (MAPPING.md, JDG-3645).
const DAYLIGHT_OFFSETS: readonly string[] = T376.rows
  .filter((row) => row.by['種'] === '夏時間')
  .map((row) => bare(row.by['鍵'] ?? '').replace(/^UTC/, '').replace(/ DST$/, ''))

/** Follows one local $ref of the schema. */
const resolved = (node: Json | undefined): Json | undefined =>
  typeof node?.['$ref'] === 'string' ? (DEFS[String(node['$ref']).split('/').pop() as string] as Json) : node

// Why: beta moved the schedule data zone to scheduleData.scheduleDataTimeZone.utcOffset, the view base to
// documentSettings.viewTimeZone.utcOffset, and the clocks to documentSettings.additionalTimeZones (renames.tsv).
const SCHEDULE_DATA_ZONE = resolved(SCHEMA['properties']['scheduleData']['properties']['scheduleDataTimeZone']['properties']['utcOffset']) as Json

// Why: a clock's offsets are enumerated per zoneNameType, in the if/then branches of the item.
function clockOffsets(zoneNameType: 'standard' | 'daylight'): Json {
  const branches = (SETTINGS['additionalTimeZones']?.['items']?.['allOf'] ?? []) as Json[]
  const found = branches.find((one) => one['if']?.['properties']?.['zoneNameType']?.['const'] === zoneNameType)
  return (found?.['then']?.['properties']?.['utcOffset'] ?? {}) as Json
}

// Spec: FR-156, S-574, S-575
const REGION_KEYS: readonly (readonly [string, Json, readonly string[]])[] = [
  ['scheduleData.scheduleDataTimeZone.utcOffset', SCHEDULE_DATA_ZONE, STANDARD_OFFSETS],
  ['documentSettings.viewTimeZone.utcOffset', resolved(SETTINGS['viewTimeZone']?.['properties']?.['utcOffset']) ?? {}, STANDARD_OFFSETS],
  ['documentSettings.additionalTimeZones items (standard)', clockOffsets('standard'), STANDARD_OFFSETS],
  ['documentSettings.additionalTimeZones items (daylight)', clockOffsets('daylight'), DAYLIGHT_OFFSETS],
]

const PREFIX_SOURCE = JSON.parse(readRepoFile(join(SOURCE, 'row-id-prefixes.json'), 'utf8')) as Json
const REQUIREMENT_AND_TABLE_PREFIXES = ['FR', 'NFR', 'UC', 'T', 'F', 'DOC']
const PREFIXES: readonly string[] = [
  ...(PREFIX_SOURCE['prefixes'] as Json[]).map((one) => String(one['prefix'])),
  ...REQUIREMENT_AND_TABLE_PREFIXES,
]
const SPEC_ID = new RegExp(`\\b(?:${PREFIXES.join('|')})-\\d+[a-z]?\\b`)

function descriptionsOf(node: unknown, at: string, out: (readonly [string, string])[]): (readonly [string, string])[] {
  if (Array.isArray(node)) {
    node.forEach((one, i) => descriptionsOf(one, `${at}/${i}`, out))
  } else if (node !== null && typeof node === 'object') {
    for (const [key, value] of Object.entries(node as Json)) {
      if (key === 'description' && typeof value === 'string') out.push([at, value])
      else descriptionsOf(value, `${at}/${key}`, out)
    }
  }
  return out
}

describe('premise', () => {
  it('T-376 names 39 keys, 27 of them standard time (CR-755); the schema root has a description', () => {
    expect(REGIONS).toHaveLength(39)
    expect(STANDARD_KEYS).toHaveLength(27)
    expect(typeof SCHEMA['description']).toBe('string')
  })

  it('the ID pattern catches the IDs it must refuse', () => {
    for (const id of ['FR-156', 'T-376', 'S-128', 'RS-25', 'IV-24', 'ZN-47', 'AT-157', 'OP-6', 'S-582']) {
      expect(SPEC_ID.test(`see ${id} here`), id).toBe(true)
    }
  })
})

// Spec: FR-156, T-376, S-574, S-575
describe('JDG-2039 / Chapter 6.2: the region keys enumerate the T-376 regions in table order', () => {
  it.each(REGION_KEYS.map(([name, node, keys]) => [name, node, keys] as const))('%s enumerates exactly its T-376 keys, in order', (_name, node, keys) => {
    const values = (node['enum'] ?? []) as unknown[]
    expect(values.filter((one) => one !== null)).toEqual(keys)
  })

  it('scheduleData.scheduleDataTimeZone takes no null (FR-156: a value outside T-376 is refused)', () => {
    const node = SCHEDULE_DATA_ZONE
    expect(node['enum']).not.toContain(null)
    expect([node['type']].flat()).not.toContain('null')
  })

  it('documentSettings.viewTimeZone also takes null (S-574: a region or null), defaulting to null', () => {
    expect(SETTINGS['viewTimeZone']['enum']).toContain(null)
    expect(SETTINGS['viewTimeZone']['default']).toBe(null)
  })

  it('documentSettings.additionalTimeZones is an array of at most 4 regions, defaulting to [] (S-575: 0 to 4)', () => {
    expect(SETTINGS['additionalTimeZones']['type']).toBe('array')
    expect(SETTINGS['additionalTimeZones']['maxItems']).toBe(4)
    expect(SETTINGS['additionalTimeZones']['default']).toEqual([])
  })

  it('the $comment no longer lists viewTimeZone among the keys left unconstrained (Chapter 6.2: the generated file says what it widened)', () => {
    expect(String(SCHEMA['$comment'])).not.toMatch(/unconstrained[^.]*viewTimeZone/)
  })
})

// Spec: S-582, IV-24
describe('S-582: the span limit is printed as maxItems on both workingTimes arrays', () => {
  const S_582 = settingNumber('S-582')
  it.each([
    ['WeekDay.workingTimes', DEFS['WeekDay']['properties']['workingTimes']],
    ['Exception.workingTimes', DEFS['Exception']['properties']['workingTimes']],
  ])('%s has maxItems equal to S-582', (_name, node) => {
    expect(node['type']).toBe('array')
    expect(node['maxItems']).toBe(S_582)
  })
})

// Spec: FR-054, FR-024
describe('Chapter 6.2: the root description states the minute-level reading, not the day-only one', () => {
  const root = String(SCHEMA['description'])

  it('it no longer says GRS uses only the day, nor that a last day is included', () => {
    expect(root).not.toMatch(/only their day/i)
    expect(root).not.toMatch(/last day \([^)]*\) is included/i)
  })

  it('it names the schedule data time zone, minute reading, no offset shift, and UTC for record instants (Chapter 6.2: says why the kinds of time differ)', () => {
    expect(root).toContain('scheduleDataTimeZone')
    expect(root).toMatch(/minute/i)
    expect(root).toMatch(/offset/i)
    expect(root).toMatch(/UTC/)
  })
})

describe('Chapter 6.2: no description in the schema names a specification ID', () => {
  const found = descriptionsOf(SCHEMA, '', []).filter(([, text]) => SPEC_ID.test(text))

  it('there are descriptions to look at', () => {
    expect(descriptionsOf(SCHEMA, '', []).length).toBeGreaterThan(10)
  })

  it('no description holds an ID of a registered prefix, a requirement or a table', () => {
    expect(found.map(([at, text]) => `${at}: ${text.match(SPEC_ID)?.[0]}`)).toEqual([])
  })
})
