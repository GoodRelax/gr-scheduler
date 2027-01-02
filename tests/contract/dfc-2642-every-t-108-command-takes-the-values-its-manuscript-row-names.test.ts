// File: dfc-2642-every-t-108-command-takes-the-values-its-manuscript-row-names.test: DFC-2642 spec-only cases: every command of table T-108 is taken in the shape its manuscript row names -- the values it carries, no more and no fewer -- by PI-20 commandShapeFaults and by applyCommands (AM-7).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { installAgentApi, type AgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { commandShapeFaults } from '../../src/adapter/document-codec/document-codec'
import { shell, taskGroupDocument, TEMPLATE, type ShellBench } from '../unit/cr-541-stage'
import { specTable, unbroken } from './spec-table'

const SPEC = join(process.cwd(), 'docs', 'spec')
const readJson = (...parts: string[]): any => JSON.parse(readRepoFile(join(SPEC, ...parts), 'utf8'))
const readText = (...parts: string[]): string => unbroken(readRepoFile(join(SPEC, ...parts), 'utf8').replace(/\r\n/g, '\n'))

const MANUSCRIPT = readJson('_source', 'document-commands.json')
const DOCUMENT_SCHEMA = readJson('_source', 'grs-document.schema.json')
const SETTINGS = readJson('_source', 'settings.json')

// Spec: T-108, PI-20, AV-4, AG-3
const T_108_HOLDS_THE_VALUES = '⭐ **命令が運ぶ値（名・型・意味）は本表が持つ**'
const T_108_COLUMN_RULES = '文書の列を書く値は、その列（表 T-058 の `AT-` の行、見せ方の群は 表 T-202 ・表 T-203 の `S-` の行）を指し、型と上下限はその行に従う。'
const T_108_OPTIONAL_WORD = '省いてよい'
// Spec: PI-20, AG-9a
const PI_20_SHAPE = 'GRS は命令の種類、引数の過不足、値の型を表 T-108 の公開範囲に照らして調べる。'
const PI_20_USE = '`applyCommands` は画面専用の命令や引数を含むバッチを `malformedRequest` で断る（`FR-028`、`AG-9a`）。'
const AV_4_MALFORMED = "`'malformedRequest'` —— 呼び方・命令の形がスキーマに合わない（`FR-028`）"
const AG_3_ATOMIC = 'もし一括の書き込みの途中で 1 つでも拒否された場合、`GRS` は、全部を元に戻すこと —— 半端に適用された文書を残さない'
const UNIMPLEMENTED_WORD = '⚠️ まだ実装していない —— 受けても断る'

// Why: a value name no row of the manuscript carries (asserted below), so adding it is a value the command may not have.
const NOT_CARRIED = 'notCarriedByT108'
const GROUP = 'aaaaaaaa-0000-4000-8000-000000000001'
const DATE_TIME = '2026-04-06T08:00:00'
const DAY = '2026-04-06'
const TIME = '08:00:00'

interface ManuscriptValue {
  readonly name?: string
  readonly column?: string | readonly string[]
  readonly key?: string
  readonly type?: string
  readonly null?: boolean
  readonly list?: boolean
  readonly optional?: boolean
  readonly values?: readonly string[]
  readonly valuesOf?: readonly string[]
  readonly oneOf?: readonly string[]
}

interface ManuscriptRow {
  readonly id: string
  readonly name: string
  readonly union: string
  readonly agent?: boolean
  readonly values?: readonly ManuscriptValue[]
  readonly edit?: { readonly set: readonly string[]; readonly clear: readonly string[] }
}

interface ManuscriptShape {
  readonly name: string
  readonly fields?: readonly ManuscriptValue[]
  readonly discriminant?: string
  readonly variants?: readonly { readonly tag: string; readonly row?: string; readonly fields: readonly ManuscriptValue[] }[]
}

const ROWS: readonly ManuscriptRow[] = MANUSCRIPT.rows
const SHAPES: readonly ManuscriptShape[] = MANUSCRIPT.shapes
const EXTERNAL_TYPES = new Set(Object.keys(MANUSCRIPT.externalTypes))
const shapeNamed = (name: string): ManuscriptShape | undefined => SHAPES.find((shape) => shape.name === name)
const isUnimplemented = (row: ManuscriptRow): boolean => row.union === 'UnimplementedDocumentCommand'
// Why: a row whose manuscript says agent: false (CM-120) is a screen-only command; the AI never sends it (CR-919).
const isScreenOnly = (row: ManuscriptRow): boolean => row.agent === false
const SCREEN_ONLY = ROWS.filter(isScreenOnly)
const IMPLEMENTED = ROWS.filter((row) => !isUnimplemented(row) && !isScreenOnly(row))

// Spec: T-058
// Why: the AT- row id gives the entity and the column; the document schema generated from erd.json holds the column's shape.
const COLUMN_OF_AT = new Map<string, { entity: string; column: string }>(
  specTable('T-058').rows.map((row) => [
    row.id,
    { entity: (row.by['エンティティ'] ?? '').replace(/`/g, ''), column: (row.by['列'] ?? '').replace(/`/g, '') },
  ]),
)

// Why: ScheduleData is the root key scheduleData; every other entity is a $defs entry of its own name.
const entityNode = (entity: string): any =>
  entity === 'ScheduleData' ? DOCUMENT_SCHEMA.properties.scheduleData : DOCUMENT_SCHEMA.$defs?.[entity]

const resolved = (node: any): any => {
  let at = node
  while (typeof at?.$ref === 'string') {
    at = (at.$ref as string)
      .replace(/^#\//, '')
      .split('/')
      .reduce((held: any, part: string) => held?.[part], DOCUMENT_SCHEMA)
  }
  return at
}

// Spec: IMPS-2435, IMPS-2436
// Why: a column whose onlyIn is memory is absent from the document schema, so erd.json alone holds its shape.
const COLUMNS_ONLY_IN_MEMORY = new Map<string, any>(
  (JSON.parse(readRepoFile(join(SPEC, '_source', 'erd.json'), 'utf8')).entities as any[]).flatMap((entity) =>
    ((entity.columns ?? []) as any[]).filter((one) => one.onlyIn === 'memory').map((one) => [`${entity.name}.${one.name}`, one.schema] as const),
  ),
)

const schemaOfAt = (id: string): any => {
  const where = COLUMN_OF_AT.get(id)
  if (where === undefined) throw new Error(`table T-058 has no row ${id}`)
  const onlyInMemory = COLUMNS_ONLY_IN_MEMORY.get(`${where.entity}.${where.column}`)
  if (onlyInMemory !== undefined) return onlyInMemory
  const column = where.column
    .split('.')
    .reduce((held: any, part: string) => resolved(held)?.properties?.[part], entityNode(where.entity))
  if (column === undefined) throw new Error(`grs-document.schema.json has no column ${where.entity}.${where.column} (${id})`)
  return column
}

// Spec: T-202, T-203
// Why: every S- row of settings.json, wherever its block nests it.
const SETTING_ROWS = new Map<string, any>()
const collectSettings = (node: unknown): void => {
  if (Array.isArray(node)) {
    node.forEach(collectSettings)
    return
  }
  if (node === null || typeof node !== 'object') return
  const one = node as Record<string, unknown>
  if (typeof one['id'] === 'string' && /^S-\d+$/.test(one['id'] as string)) SETTING_ROWS.set(one['id'] as string, one)
  Object.values(one).forEach(collectSettings)
}
collectSettings(SETTINGS)

// Spec: T-376
// Why: the standard-time keys a time-zone column takes.
const STANDARD_ZONE = specTable('T-376').rows.find((row) => (row.by['種'] ?? '').includes('標準時'))?.by['鍵']?.replace(/`/g, '')

// Why: a default is by definition a value the setting takes (T-202 / T-203 default column).
const valueOfSetting = (id: string): unknown => {
  const row = SETTING_ROWS.get(id)
  if (row === undefined) throw new Error(`settings.json has no row ${id}`)
  const fallback = row.default
  if (typeof fallback?.num === 'string') return Number(fallback.num)
  if (typeof fallback?.lit === 'string') return JSON.parse(fallback.lit.replace(/'/g, '"'))
  throw new Error(`settings.json row ${id} has no literal default`)
}

const settingKey = (id: string): string => String(SETTING_ROWS.get(id)?.key ?? '').replace(/`/g, '')

const UNSYNTHESIZABLE = Symbol('unsynthesizable')

// Why: the first candidate a string node admits; a uuid, a date-time, a day and a time cover the document's patterns.
const STRING_CANDIDATES = [GROUP, DATE_TIME, DAY, TIME, 'x']
const stringOf = (node: any): unknown =>
  STRING_CANDIDATES.find((one) => typeof node.pattern !== 'string' || new RegExp(node.pattern as string).test(one)) ??
  UNSYNTHESIZABLE

// Why: an object takes its required keys, and the keys an if/then of its allOf requires for the values built.
const objectOfSchema = (node: any): unknown => {
  const properties = (node.properties ?? {}) as Record<string, any>
  const out: Record<string, unknown> = {}
  const fill = (names: readonly string[]): boolean => {
    for (const name of names) {
      if (name in out) continue
      const one = valueOfSchema(properties[name])
      if (one === UNSYNTHESIZABLE) return false
      out[name] = one
    }
    return true
  }
  if (!fill((node.required ?? []) as string[])) return UNSYNTHESIZABLE
  for (const rule of (node.allOf ?? []) as any[]) {
    const wanted = Object.entries((rule.if?.properties ?? {}) as Record<string, any>)
    const isMet = wanted.length > 0 && wanted.every(([name, cond]) => out[name] === cond.const)
    if (isMet && !fill((rule.then?.required ?? []) as string[])) return UNSYNTHESIZABLE
  }
  return out
}

const valueOfSchema = (given: any): unknown => {
  const node = resolved(given)
  if (node === undefined || node === null || typeof node !== 'object') return UNSYNTHESIZABLE
  if ('const' in node) return node.const
  if (Array.isArray(node.enum)) return node.enum[0]
  const alternatives = (node.oneOf ?? node.anyOf) as any[] | undefined
  if (alternatives !== undefined && node.type === undefined) return valueOfSchema(alternatives[0])
  const type = Array.isArray(node.type) ? node.type[0] : node.type
  switch (type) {
    case 'string':
      return stringOf(node)
    case 'integer':
    case 'number':
      return typeof node.minimum === 'number' ? node.minimum : 1
    case 'boolean':
      return true
    case 'array': {
      if ((node.minItems ?? 0) === 0) return []
      const item = valueOfSchema(node.items)
      return item === UNSYNTHESIZABLE ? UNSYNTHESIZABLE : [item]
    }
    case 'object':
      return objectOfSchema(node)
    default:
      return UNSYNTHESIZABLE
  }
}

const valueOfColumnId = (id: string): unknown => (id.startsWith('S-') ? valueOfSetting(id) : valueOfSchema(schemaOfAt(id)))

const valueOfType = (value: ManuscriptValue): unknown => {
  const type = value.type ?? ''
  if (type === 'string') {
    // Why: a typed string that also points at an enum column (viewTimeZone, S-574) takes that column's value.
    if (typeof value.column === 'string' && value.column.startsWith('S-') && SETTING_ROWS.get(value.column)?.json?.kind === 'enum') {
      return value.null === true ? null : STANDARD_ZONE
    }
    return DATE_TIME
  }
  if (type === 'integer' || type === 'number') return 1
  if (type === 'boolean') return true
  if (type === 'map') return {}
  if (type === 'enum') {
    if (value.values !== undefined) return value.values[0]
    if (value.valuesOf !== undefined) return settingKey(value.valuesOf[0] ?? '')
    return UNSYNTHESIZABLE
  }
  // Why: an external type the document schema defines (ProgressStatus, IMPS-2400) takes that definition's value.
  if (EXTERNAL_TYPES.has(type)) return value.null === true ? null : valueOfSchema(DOCUMENT_SCHEMA.$defs?.[type])
  const shape = shapeNamed(type)
  if (shape !== undefined) return objectOfShape(shape)
  return UNSYNTHESIZABLE
}

const singleValueOf = (value: ManuscriptValue): unknown => {
  if (value.type !== undefined) return valueOfType(value)
  if (value.key !== undefined) return valueOfColumnId(value.key)
  if (typeof value.column === 'string') return valueOfColumnId(value.column)
  return UNSYNTHESIZABLE
}

const valueOf = (value: ManuscriptValue): unknown => {
  // Why: an external type carried as a list (TableView.columnFilters) is an empty list -- no element to build.
  if (value.list === true && value.type !== undefined && EXTERNAL_TYPES.has(value.type)) return []
  const one = singleValueOf(value)
  if (one === UNSYNTHESIZABLE) return UNSYNTHESIZABLE
  return value.list === true ? [one] : one
}

const objectOf = (values: readonly ManuscriptValue[], withOptional: boolean): Record<string, unknown> => {
  const out: Record<string, unknown> = {}
  for (const value of values) {
    if (value.oneOf !== undefined) {
      const first = shapeNamed(value.oneOf[0] ?? '')
      if (first === undefined) throw new Error(`no shape ${value.oneOf[0]}`)
      Object.assign(out, objectOf(first.fields ?? [], withOptional))
      continue
    }
    if (value.name === undefined) throw new Error('a carried value without a name or a choice')
    if (value.optional === true && !withOptional) continue
    const built = valueOf(value)
    if (built === UNSYNTHESIZABLE) {
      if (value.optional === true) continue
      throw new Error(`cannot build the required value ${value.name}`)
    }
    out[value.name] = built
  }
  return out
}

function objectOfShape(shape: ManuscriptShape): Record<string, unknown> {
  if (shape.discriminant !== undefined) {
    const first = shape.variants?.[0]
    if (first === undefined) throw new Error(`shape ${shape.name} has no variant`)
    return { [shape.discriminant]: first.tag, ...objectOf(first.fields, false) }
  }
  return objectOf(shape.fields ?? [], false)
}

// Why: an edit command carries set or clear (T-108 words set / clear); the first property it may clear is the least it can carry.
const editPartOf = (row: ManuscriptRow): Record<string, unknown> =>
  row.edit === undefined ? {} : { clear: [row.edit.clear[0]] }

const minimalCommand = (row: ManuscriptRow): Record<string, unknown> => ({
  type: row.name,
  ...objectOf(row.values ?? [], false),
  ...editPartOf(row),
})

// Spec: T-108
// Why: a value the row prints without the optional word must be there.
const requiredNames = (row: ManuscriptRow): readonly string[] =>
  (row.values ?? []).filter((value) => value.name !== undefined && value.optional !== true).map((value) => value.name as string)

const optionalValues = (row: ManuscriptRow): readonly ManuscriptValue[] =>
  (row.values ?? []).filter((value) => value.optional === true && valueOf(value) !== UNSYNTHESIZABLE)

const allValueNames = (): ReadonlySet<string> => {
  const names = new Set<string>()
  const walk = (values: readonly ManuscriptValue[] | undefined): void => {
    for (const value of values ?? []) if (value.name !== undefined) names.add(value.name)
  }
  ROWS.forEach((row) => walk(row.values))
  SHAPES.forEach((shape) => {
    walk(shape.fields)
    shape.variants?.forEach((variant) => walk(variant.fields))
  })
  return names
}

const benches: ShellBench[] = []
afterEach(() => {
  for (const one of benches.splice(0)) one.restore()
})

function stage(): { api: AgentApi; bench: ShellBench } {
  const bench = shell(taskGroupDocument([{ id: GROUP, parentId: null }]))
  benches.push(bench)
  const api = installAgentApi({
    ...bench.loop.agentApiSeams(),
    writerName: 'dfc-2642 tester',
    '$schema': TEMPLATE['$schema'],
    schemaVersion: TEMPLATE.grsJsonVersion,
  } as never)
  return { api, bench }
}

const write = (api: AgentApi, commands: readonly unknown[]) =>
  api.applyCommands({ expectedStamp: api.readStamp(), commands: commands as never })

describe('DFC-2642 -- the specification these cases are driven by', () => {
  const COMMANDS_TEXT = readText('_assets', 'tbl-document-commands.md')
  const PUBLISHED_TEXT = readText('_assets', 'tbl-published-entries.md')
  const MEMBERS_TEXT = readText('_assets', 'tbl-agent-api-members.md')
  const REQUIREMENTS_TEXT = readText('01-04-requirements.md')

  it('T-108 still says it holds the values each command carries, pointing a column value at its T-058 / S- row', () => {
    expect(COMMANDS_TEXT).toContain(T_108_HOLDS_THE_VALUES)
    expect(COMMANDS_TEXT).toContain(T_108_COLUMN_RULES)
    expect(MANUSCRIPT.words.optional.ja).toBe(T_108_OPTIONAL_WORD)
    expect(MANUSCRIPT.words.unimplemented.ja).toBe(UNIMPLEMENTED_WORD)
  })

  it('PI-20 still publishes commandShapeFaults for the shape of one T-108 command, AV-4 names malformedRequest, AG-3 is atomic', () => {
    expect(PUBLISHED_TEXT).toContain(PI_20_SHAPE)
    expect(PUBLISHED_TEXT).toContain(PI_20_USE)
    expect(MEMBERS_TEXT).toContain(AV_4_MALFORMED)
    expect(REQUIREMENTS_TEXT).toContain(AG_3_ATOMIC)
  })

  it('T-108: all 57 commands are implemented and none carries a value named notCarriedByT108', () => {
    expect(ROWS).toHaveLength(57)
    expect(ROWS.filter(isUnimplemented).map((row) => row.id)).toEqual([])
    expect(allValueNames().has(NOT_CARRIED)).toBe(false)
  })

  it('every implemented command can be built from its row: every required value has a value', () => {
    for (const row of IMPLEMENTED) {
      const built = minimalCommand(row)
      for (const name of requiredNames(row)) expect(Object.keys(built), `${row.id} ${row.name}`).toContain(name)
    }
  })
})

// Spec: CM-14, CM-15, CM-120, PI-20
describe('the screen-only rows are never taken from the AI (CR-919)', () => {
  it('CM-15: the screen-only commands are CM-14, CM-15 and CM-120', () => {
    expect(SCREEN_ONLY.map((row) => [row.id, row.name])).toEqual([
      ['CM-14', 'beginTaskActual'],
      ['CM-15', 'switchTaskToNextProgressStatus'],
      ['CM-120', 'editVerticalZoom'],
    ])
  })

  it.each(SCREEN_ONLY.map((row) => [row.id, row.name, row] as const))(
    '%s: PI-20 reports a fault at /type for the screen-only command %s',
    (_id, _name, row) => {
      const faults = commandShapeFaults(minimalCommand(row))
      expect(faults.map((fault) => fault.at)).toContain('/type')
    },
  )

  it.each(SCREEN_ONLY.map((row) => [row.id, row.name, row] as const))(
    '%s: applyCommands refuses the screen-only command %s as malformedRequest and preserves the document',
    (_id, _name, row) => {
      const { api, bench } = stage()
      const documentBefore = JSON.stringify(bench.loop.document())
      const outcome = write(api, [minimalCommand(row)])
      expect(outcome.isAccepted ? null : outcome.refusal.reason).toBe('malformedRequest')
      expect(JSON.stringify(bench.loop.document())).toBe(documentBefore)
    },
  )
})

describe('PI-20 commandShapeFaults, T-108 row by row', () => {
  it.each(IMPLEMENTED.map((row) => [row.id, row.name, row] as const))(
    '%s %s (T-108): the command its row prints, required values only, has no fault',
    (_id, _name, row) => {
      expect(commandShapeFaults(minimalCommand(row))).toEqual([])
    },
  )

  it.each(IMPLEMENTED.map((row) => [row.id, row.name, row] as const))(
    '%s %s (T-108, PI-20 "持てない値"): one value the row does not print is a fault',
    (_id, _name, row) => {
      expect(commandShapeFaults({ ...minimalCommand(row), [NOT_CARRIED]: 1 }).length).toBeGreaterThan(0)
    },
  )

  const required = IMPLEMENTED.flatMap((row) => requiredNames(row).map((name) => [row.id, row.name, name, row] as const))
  it.each(required)('%s %s (T-108, PI-20 "要る値"): leaving out %s is a fault', (_id, _name, name, row) => {
    const command = minimalCommand(row)
    delete command[name]
    expect(commandShapeFaults(command).length).toBeGreaterThan(0)
  })

  const optional = IMPLEMENTED.flatMap((row) => optionalValues(row).map((value) => [row.id, row.name, value.name ?? '', row, value] as const))
  it.each(optional)('%s %s (T-108 "省いてよい"): %s may also be carried', (_id, _name, name, row, value) => {
    expect(commandShapeFaults({ ...minimalCommand(row), [name]: valueOf(value) })).toEqual([])
  })

  it('CM-13: the command accepts each progress status named in T-019', () => {
    const row = ROWS.find((one) => one.id === 'CM-13')
    const status = row?.values?.find((value) => value.name === 'progressStatus')
    if (row === undefined || status === undefined) throw new Error('CM-13 or its progressStatus is gone')
    expect(status.type).toBe('ProgressStatus')
    const names = DOCUMENT_SCHEMA.$defs.ProgressStatus.enum as readonly string[]
    expect([...names].sort()).toEqual(['finished', 'inProgress', 'notStarted', 'suspendedWithResumeDate', 'suspendedWithoutResumeDate'])
    for (const progressStatus of names) {
      expect(commandShapeFaults({ ...minimalCommand(row), progressStatus }), progressStatus).toEqual([])
    }
  })

  it('CM-38 (T-108): each of the two lag shapes the row offers is taken', () => {
    const row = ROWS.find((one) => one.id === 'CM-38')
    const lag = shapeNamed(row?.values?.find((value) => value.name === 'lag')?.type ?? '')
    if (lag?.variants === undefined || lag.discriminant === undefined) throw new Error('CM-38 or its lag shape is gone')
    expect(lag.variants.map((variant) => variant.tag)).toEqual(['workingDays', 'duration'])
    const keys = Object.fromEntries(
      (row?.values ?? []).filter((value) => value.name !== undefined && value.name !== 'lag').map((value) => [value.name, valueOf(value)]),
    )
    for (const variant of lag.variants) {
      const shaped = { [lag.discriminant]: variant.tag, ...objectOf(variant.fields, false) }
      expect(commandShapeFaults({ type: 'setDependencyLag', ...keys, lag: shaped }), variant.tag).toEqual([])
    }
  })
})

describe('AM-7 applyCommands, T-108 row by row (AG-9a, AG-3, FR-028)', () => {
  const TAKEN_ALONE = IMPLEMENTED.filter((row) => row.id !== 'CM-72')
  it.each(TAKEN_ALONE.map((row) => [row.id, row.name, row] as const))(
    '%s %s (T-108, AV-4): the command its row prints is never refused as malformedRequest',
    (_id, _name, row) => {
      const { api } = stage()
      const outcome = write(api, [minimalCommand(row)])
      const reason = outcome.isAccepted ? null : outcome.refusal.reason
      expect(reason).not.toBe('malformedRequest')
    },
  )

  it.each(IMPLEMENTED.map((row) => [row.id, row.name, row] as const))(
    '%s %s (T-108, AV-4, AG-3): with one value the row does not print it is refused as malformedRequest and nothing changes',
    (_id, _name, row) => {
      const { api, bench } = stage()
      const documentBefore = JSON.stringify(bench.loop.document())
      const stampBefore = JSON.stringify(api.readStamp())
      const outcome = write(api, [{ ...minimalCommand(row), [NOT_CARRIED]: 1 }])
      expect(outcome.isAccepted).toBe(false)
      if (outcome.isAccepted) return
      expect(outcome.refusal.reason).toBe('malformedRequest')
      expect(JSON.stringify(bench.loop.document())).toBe(documentBefore)
      expect(JSON.stringify(api.readStamp())).toBe(stampBefore)
    },
  )

  it('CM-107 /allowedEditorIds (T-108 "受けても断る"): clearing allowedEditorIds through applyCommands is refused and nothing changes', () => {
    const row = ROWS.find((one) => one.id === 'CM-107')
    if (row === undefined) throw new Error('CM-107 is gone')
    const { api, bench } = stage()
    const documentBefore = JSON.stringify(bench.loop.document())
    const outcome = write(api, [{ type: row.name, taskGroupId: GROUP, clear: ['/allowedEditorIds'] }])
    expect(outcome.isAccepted).toBe(false)
    expect(JSON.stringify(bench.loop.document())).toBe(documentBefore)
  })
})
