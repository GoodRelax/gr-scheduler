// File: cr-851-the-schema-holds-date-time-kinds-defaults-and-bounds.contract.test: CR-851 spec-only cases: the frozen schema holds the date-time kinds, the time definition, the defaults and bounds.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { NOT_STORED_LIMITS, emptyHistory, type HistoryLimits } from '../../src/entity/document-model/edit-history/edit-history'
import {
  applyDocumentChange,
  type ChangeAudience,
  type ChangeStep,
  type DocumentHolder,
  type HeldDocument,
  type SettingsLimits,
} from '../../src/use-case/apply-document-change/apply-document-change'
import { NOT_STORED_ZOOM_BOUNDS } from '../../src/use-case/edit-document/edit-document'
import { accepted, pj12Fixture, templateDocument, writtenText } from '../unit/cr-429-mspdi-fixtures'
import { inSchemaOrder, leaf, mspdiText, nodeAt, parseXml, textAt, withLeafAt } from '../unit/cr-429-mspdi-schema'
import { specTable } from './spec-table'

type Loose = Record<string, any>

const ROOT = process.cwd()
// Spec: JDG-3807
const SCHEMA = JSON.parse(readRepoFile(join(ROOT, 'docs', 'spec', '_source', 'grs-document.schema.json'), 'utf8')) as Loose
const DEFS = SCHEMA['$defs'] as Loose
// Spec: IMPS-1377
const SETTINGS = JSON.parse(readRepoFile(join(ROOT, 'docs', 'spec', '_source', 'settings.json'), 'utf8')) as Loose

const IMPLEMENTATION = '実装仕様'

function rowText(table: string, id: string): string {
  const row = specTable(table).rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table ${table} has no row ${id}`)
  return row.by[IMPLEMENTATION] ?? row.cells.join(' | ')
}

// Spec: IMPS-1375, IMPS-1376, IMPS-1380, IMPS-1382
const ROWS = 'T-737'


// Why: the headings of T-058 (fig-erd-detail.md) are Japanese words; matching them is this reading's job.
const ENTITY = 'エンティティ'
const COLUMN = '列'
const TYPE = '型'
const DATE_TIME_TYPE = '日時'
const TIME_TYPE = '時刻'
const UTC_TYPE = 'UTC の時刻'

interface Column {
  readonly id: string
  readonly entity: string
  readonly path: readonly string[]
}

const columnsTyped = (type: string): readonly Column[] =>
  specTable('T-058')
    .rows.filter((row) => (row.by[TYPE] ?? '').trim() === type)
    .map((row) => ({
      id: row.id,
      entity: (row.by[ENTITY] ?? '').replace(/`/g, '').trim(),
      path: (row.by[COLUMN] ?? '').replace(/`/g, '').trim().split('.'),
    }))

// Why: ScheduleDocument is the root and ScheduleData sits under it; every other entity is a $defs entry.
function entityNode(entity: string): Loose {
  if (entity === 'ScheduleDocument') return SCHEMA
  if (entity === 'ScheduleData') return SCHEMA['properties']['scheduleData']
  const found = DEFS[entity] as Loose | undefined
  if (found === undefined) throw new Error(`the frozen schema has no definition ${entity}`)
  return found
}

function propertyOf(column: Column): Loose | undefined {
  let at: Loose | undefined = entityNode(column.entity)
  for (const key of column.path) at = (at?.['properties'] as Loose | undefined)?.[key] as Loose | undefined
  return at
}

const refOf = (column: Column): unknown => propertyOf(column)?.['$ref']

// Why: the whole xsd:dateTime and xsd:time lexical forms (XML Schema 1.1 Part 2, 3.3.8 and 3.3.9).
const XSD_DATE_TIME =
  /^-?([1-9][0-9]{3,}|0[0-9]{3})-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])T(([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](\.[0-9]+)?|24:00:00(\.0+)?)(Z|[+-]((0[0-9]|1[0-3]):[0-5][0-9]|14:00))?$/
const XSD_TIME =
  /^(([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](\.[0-9]+)?|24:00:00(\.0+)?)(Z|[+-]((0[0-9]|1[0-3]):[0-5][0-9]|14:00))?$/

const patternOf = (definition: string): RegExp => new RegExp(String((DEFS[definition] as Loose)['pattern']))

describe('IMPS-1375, IMPS-1376, IMPS-1380, IMPS-1382 -- the rows these cases read', () => {
  it('IMPS-1375 still names the two definitions, the local plan times, the stamp and fileSavedAt', () => {
    const text = rowText(ROWS, 'IMPS-1375')
    for (const part of ['`DateTime`', '`UtcInstant`', '帯の無い現地時刻', '文書刻印', '`fileSavedAt`', '`LastSaved`']) {
      expect(text).toContain(part)
    }
  })

  it('IMPS-1376 still asks for the defaults and the bounds named by constants', () => {
    const text = rowText(ROWS, 'IMPS-1376')
    expect(text).toContain('既定値')
    expect(text).toContain('文書に保存しない定数の鍵を名指す上下限の数')
  })

  it('IMPS-1380 and IMPS-1382 still name xsd:dateTime and xsd:time', () => {
    expect(rowText(ROWS, 'IMPS-1380')).toContain('`xsd:dateTime`')
    expect(rowText(ROWS, 'IMPS-1382')).toContain('`xsd:time`')
  })

  it('T-058 still types columns as date-time, time and UTC instant', () => {
    expect(columnsTyped(DATE_TIME_TYPE).length).toBeGreaterThan(0)
    expect(columnsTyped(TIME_TYPE).length).toBeGreaterThan(0)
    expect(columnsTyped(UTC_TYPE).length).toBeGreaterThan(0)
  })
})

// Spec: IMPS-1380
describe('IMPS-1380 -- every date-time column points at one date-time definition, shaped as xsd:dateTime', () => {
  it.each(columnsTyped(DATE_TIME_TYPE).map((one) => [`${one.id} ${one.entity}.${one.path.join('.')}`, one] as const))(
    '%s is printed in the frozen schema and points at #/$defs/DateTime',
    (_name, column) => {
      expect(propertyOf(column)).toBeDefined()
      expect(refOf(column)).toBe('#/$defs/DateTime')
    },
  )

  it('the date-time columns point at exactly one definition', () => {
    expect(new Set(columnsTyped(DATE_TIME_TYPE).map(refOf))).toEqual(new Set(['#/$defs/DateTime']))
  })

  it('the definition says the form by a pattern', () => {
    expect(typeof (DEFS['DateTime'] as Loose)['pattern']).toBe('string')
  })

  it('the pattern refuses a date written alone (the reason IMPS-1380 gives)', () => {
    expect(patternOf('DateTime').test('2026-04-06')).toBe(false)
  })

  it.each(['2026-04-06T08:00:00', '2026-04-06T17:00:00', '2026-12-31T23:59:00', '2026-04-06T00:00:00'])(
    'the pattern accepts the date-time %s that GRS writes',
    (value) => {
      expect(patternOf('DateTime').test(value)).toBe(true)
    },
  )

  it.each(['2026-04-06', '2026-04-06T08:00', '06/04/2026 08:00:00', '2026-04-06 08:00:00', 'T08:00:00'])(
    'the pattern refuses %s, which is no xsd:dateTime lexical form',
    (value) => {
      expect(XSD_DATE_TIME.test(value)).toBe(false)
      expect(patternOf('DateTime').test(value)).toBe(false)
    },
  )
})

// Spec: IMPS-1382
describe('IMPS-1382 -- every time column of T-058 points at one time definition, shaped as xsd:time', () => {
  it.each(columnsTyped(TIME_TYPE).map((one) => [`${one.id} ${one.entity}.${one.path.join('.')}`, one] as const))(
    '%s is printed in the frozen schema and points at #/$defs/Time',
    (_name, column) => {
      expect(propertyOf(column)).toBeDefined()
      expect(refOf(column)).toBe('#/$defs/Time')
    },
  )

  it('the time columns point at exactly one definition', () => {
    expect(new Set(columnsTyped(TIME_TYPE).map(refOf))).toEqual(new Set(['#/$defs/Time']))
  })

  it.each(['08:00:00', '17:00:00', '00:00:00', '23:59:59'])('the pattern accepts the time %s', (value) => {
    expect(XSD_TIME.test(value)).toBe(true)
    expect(patternOf('Time').test(value)).toBe(true)
  })

  it.each(['8:00', '08:00', '0800', '2026-04-06T08:00:00', '08h00'])(
    'the pattern refuses %s, which is no xsd:time lexical form',
    (value) => {
      expect(XSD_TIME.test(value)).toBe(false)
      expect(patternOf('Time').test(value)).toBe(false)
    },
  )
})

// Spec: IMPS-1375
describe('IMPS-1375 -- the kinds of date-time are told apart by the definition names', () => {
  it('the frozen schema holds both definitions, DateTime and UtcInstant', () => {
    expect(DEFS['DateTime']).toBeDefined()
    expect(DEFS['UtcInstant']).toBeDefined()
  })

  it('a plan date-time is a local time with no zone: DateTime refuses Z and an offset', () => {
    const dateTime = patternOf('DateTime')
    expect(dateTime.test('2026-04-06T08:00:00')).toBe(true)
    expect(dateTime.test('2026-04-06T08:00:00Z')).toBe(false)
    expect(dateTime.test('2026-04-06T08:00:00+09:00')).toBe(false)
  })

  it('a record instant is UTC: UtcInstant holds the Z and refuses a local time', () => {
    const instant = patternOf('UtcInstant')
    expect(instant.test('2026-11-29T01:02:03Z')).toBe(true)
    expect(instant.test('2026-11-29T01:02:03')).toBe(false)
    expect(instant.test('2026-11-29T01:02:03+09:00')).toBe(false)
  })

  it.each(columnsTyped(UTC_TYPE).map((one) => [`${one.id} ${one.entity}.${one.path.join('.')}`, one] as const))(
    '%s (a UTC column of T-058) points at #/$defs/UtcInstant',
    (_name, column) => {
      expect(refOf(column)).toBe('#/$defs/UtcInstant')
    },
  )

  it('the three record instants sit in the document stamp, each a UtcInstant', () => {
    const stamp = (DEFS['DocumentStamp'] as Loose)['properties'] as Loose
    for (const key of ['scheduleDataUpdatedAt', 'documentUpdatedAt', 'fileSavedAt']) {
      expect(stamp[key]?.['$ref']).toBe('#/$defs/UtcInstant')
    }
  })

  it('the descriptions of the two definitions give no reason', () => {
    for (const name of ['DateTime', 'UtcInstant']) {
      const description = String((DEFS[name] as Loose)['description'] ?? '')
      expect(description).not.toMatch(/\bbecause\b|\bso that\b|\bin order to\b/i)
    }
  })

  it('the schema holds no key for the MSPDI LastSaved anywhere', () => {
    const names: string[] = []
    const walk = (node: unknown): void => {
      if (Array.isArray(node)) node.forEach(walk)
      else if (node !== null && typeof node === 'object') {
        const properties = (node as Loose)['properties'] as Loose | undefined
        if (properties !== undefined && typeof properties === 'object') names.push(...Object.keys(properties))
        Object.values(node as Loose).forEach(walk)
      }
    }
    walk(SCHEMA)
    expect(names.length).toBeGreaterThan(0)
    expect(names.filter((name) => name.toLowerCase() === 'lastsaved')).toEqual([])
  })
})

// Spec: IMPS-1375, DV-12, FR-101, FR-063
describe('IMPS-1375 -- fileSavedAt moves only on a file write; LastSaved is made at the MSPDI export', () => {
  const LAST_SAVED_IN = '2020-01-02T03:04:05'

  const mspdiWithLastSaved = (): string =>
    mspdiText(inSchemaOrder(withLeafAt(pj12Fixture(), 'Project', leaf('LastSaved', LAST_SAVED_IN))))

  it('an MSPDI file read with a LastSaved leaves no trace of it in the written GRS JSON', () => {
    const text = jsonFromDocument(accepted(mspdiWithLastSaved()).document)
    expect(text).not.toContain(LAST_SAVED_IN)
    expect(text.toLowerCase()).not.toContain('lastsaved')
  })

  it('the MSPDI export writes LastSaved from the moment of the export, not from the file read', () => {
    const document = accepted(mspdiWithLastSaved()).document
    const written = parseXml(writtenText(document))
    expect(nodeAt(written, 'LastSaved')).not.toBeNull()
    expect(textAt(written, 'LastSaved')).not.toBe(LAST_SAVED_IN)
    // Why: writtenText exports at 2026-10-03T09:00:00 (cr-429-mspdi-fixtures).
    expect(textAt(written, 'LastSaved')).toBe('2026-10-03T09:00:00')
  })

  const SAVED_AT = '2026-11-01T00:00:00Z'
  const EDITED_AT = '2026-11-29T00:00:07Z'

  const editedOnce = (): Document => {
    const start = templateDocument()
    const document = { ...start, documentStamp: { ...start.documentStamp, fileSavedAt: SAVED_AT } } as Document
    let held: HeldDocument = { document, history: emptyHistory<ChangeStep>() }
    const holder: DocumentHolder = { read: () => held, replace: (next) => void (held = next) }
    const audience: ChangeAudience = { deliver: () => {} }
    const settingsLimits: SettingsLimits = {
      zoomMin: NOT_STORED_ZOOM_BOUNDS['S-97'],
      zoomMax: NOT_STORED_ZOOM_BOUNDS['S-98'],
      taskGroupLanesWidthWithoutTaskGroupPanel: 982,
    }
    const bytes = Buffer.byteLength(JSON.stringify(document), 'utf8')
    const historyLimits: HistoryLimits = { maxSteps: NOT_STORED_LIMITS['S-94'], maxTotalSizeBytes: bytes * (NOT_STORED_LIMITS['S-94'] + 4) }
    const outcome = applyDocumentChange(
      {
        defaultTaskGroupName: 'fixture default task group name',
        newTaskGroupId: '00000000-0000-4000-8000-0000000000f1',
        expectedStamp: document.documentStamp,
        commands: [{ type: 'editDocumentSettings', set: { themeHue: 'green' } }] as never,
        moment: { isGestureInFlight: false, isEditingInPlace: false, isQuestionAsked: false, isDeliveringNotices: false },
        historyLimits,
        settingsLimits,
        editedBy: 'the case',
        updatedAt: EDITED_AT,
      } as never,
      holder,
      audience,
    )
    if (!outcome.ok) throw new Error(`the edit was refused: ${JSON.stringify(outcome.refusal)}`)
    return outcome.document
  }

  it('an edit moves the document time and leaves fileSavedAt where the last file write put it', () => {
    const edited = editedOnce()
    expect((edited.documentSettings as Loose)['themeHue']).toBe('green')
    const stamp = edited.documentStamp as Loose
    expect(stamp['documentUpdatedAt']).toBe(EDITED_AT)
    expect(stamp['fileSavedAt']).toBe(SAVED_AT)
  })
})

// Spec: IMPS-1376, IMPS-1377
// Why: each stored key of documentSettings names its settings row in settings.json (documentSettings.keys).

const settingsRows: Map<string, Loose> = (() => {
  const found = new Map<string, Loose>()
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) node.forEach(walk)
    else if (node !== null && typeof node === 'object') {
      const one = node as Loose
      if (typeof one['id'] === 'string' && /^S-\d+$/.test(one['id']) && ('key' in one || 'name' in one)) found.set(one['id'], one)
      Object.values(one).forEach(walk)
    }
  }
  walk(SETTINGS['blocks'])
  return found
})()

const unquoted = (cell: unknown): string => String(cell ?? '').replace(/`/g, '').trim()

// Why: a default cell is { num } for a number or { lit } for a literal ('medium', true, false), or a dash for none.
function defaultValueOf(cell: unknown): { readonly has: boolean; readonly value?: unknown } {
  if (cell === null || typeof cell !== 'object') return { has: false }
  const one = cell as Loose
  if (typeof one['num'] === 'string') return { has: true, value: Number(one['num']) }
  if (typeof one['lit'] === 'string') {
    const lit = one['lit'].trim()
    if (lit === 'true') return { has: true, value: true }
    if (lit === 'false') return { has: true, value: false }
    const quoted = /^'(.*)'$/.exec(lit)
    return { has: true, value: quoted === null ? lit : quoted[1] }
  }
  return { has: false }
}

const storedKeys: readonly { readonly id: string; readonly key: string; readonly row: Loose }[] = (
  SETTINGS['documentSettings']['keys'] as string[]
).map((id) => {
  const row = settingsRows.get(id)
  if (row === undefined) throw new Error(`settings.json has no row ${id}`)
  return { id, key: unquoted(row['key']), row }
})

function settingsProperty(dotted: string): Loose | undefined {
  let at: Loose | undefined = SCHEMA['properties']['documentSettings']
  for (const part of dotted.split('.')) at = (at?.['properties'] as Loose | undefined)?.[part] as Loose | undefined
  return at
}

// Why: a constant names the bound by its key in backticks; its number is the default cell of the not-stored row.
const constantByName: Map<string, number> = (() => {
  const found = new Map<string, number>()
  for (const row of settingsRows.values()) {
    const name = unquoted(row['name'] ?? row['key']).replace(/\s*⛔\s*$/, '')
    const value = defaultValueOf(row['default'] ?? row['value'])
    if (typeof value.value === 'number' && /^[A-Za-z][A-Za-z0-9]*$/.test(name)) found.set(name, value.value)
  }
  return found
})()

const storedKeyNames = new Set(storedKeys.map((one) => one.key.split('.').pop()))

function constantBoundOf(cell: unknown): string | null {
  if (typeof cell !== 'string') return null
  const named = /^`([A-Za-z][A-Za-z0-9]*)`$/.exec(cell.trim())
  if (named === null) return null
  return storedKeyNames.has(named[1]) ? null : (named[1] ?? null)
}

const withDefaults = storedKeys.filter((one) => defaultValueOf(one.row['default']).has)

interface ConstantBound {
  readonly id: string
  readonly key: string
  readonly side: 'min' | 'max'
  readonly constant: string
}

const constantBounds: readonly ConstantBound[] = storedKeys.flatMap((one) =>
  (['min', 'max'] as const).flatMap((side) => {
    const constant = constantBoundOf(one.row[side])
    return constant === null ? [] : [{ id: one.id, key: one.key, side, constant }]
  }),
)

function printedBound(key: string, side: 'min' | 'max'): unknown {
  const property = settingsProperty(key)
  if (property === undefined) return undefined
  if (property['type'] === 'array') return property[side === 'min' ? 'minItems' : 'maxItems']
  return property[side === 'min' ? 'minimum' : 'maximum']
}

describe('IMPS-1376 -- the schema prints each stored key`s default, read from settings.json', () => {
  it('settings.json names stored keys with a default', () => {
    expect(withDefaults.length).toBeGreaterThan(10)
  })

  it.each(withDefaults.map((one) => [`${one.id} ${one.key}`, one] as const))(
    '%s: the printed default equals the settings.json default cell',
    (_name, one) => {
      const property = settingsProperty(one.key)
      expect(property).toBeDefined()
      expect(property?.['default']).toEqual(defaultValueOf(one.row['default']).value)
    },
  )
})

describe('IMPS-1376 -- a bound that names a not-stored constant is printed as that constant`s number', () => {
  it('settings.json names such bounds (maxGroupDepth, pinnedTaskGroupMax)', () => {
    expect(constantBounds.map((one) => one.constant).sort()).toEqual(['maxGroupDepth', 'pinnedTaskGroupMax'])
  })

  // Spec: S-75, JDG-4933
  it('S-75: the printed ceiling of dayWidthPx is the number 1440 (24 hours of 60 px)', () => {
    expect(printedBound('dayWidthPx', 'max')).toBe(24 * 60)
  })

  // Spec: S-76
  it('S-76: the printed ceiling of verticalZoom.ratio is the number 240', () => {
    expect(printedBound('verticalZoom.ratio', 'max')).toBe(240)
  })

  it.each(constantBounds.map((one) => [`${one.id} ${one.key} ${one.side} = ${one.constant}`, one] as const))(
    '%s: the printed bound is the constant`s number',
    (_name, one) => {
      const number = constantByName.get(one.constant)
      expect(number).toBeTypeOf('number')
      expect(printedBound(one.key, one.side)).toBe(number)
    },
  )
})
