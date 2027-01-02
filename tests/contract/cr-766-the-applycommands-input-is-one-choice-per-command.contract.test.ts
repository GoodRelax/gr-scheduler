// File: cr-766-the-applycommands-input-is-one-choice-per-command.contract.test: CR-766 / CR-796 spec-only tests: the commands of table T-108 are one closed choice each in the second relay resource, grs-commands.schema.json; the MCP input of applyCommands (AM-7) holds the stamp and, per command, only its kind.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { Ajv2020 } from 'ajv/dist/2020.js'
import { describe, expect, it } from 'vitest'

import { printedCommands, type PrintedCommand, type PrintedValue } from './cr-766-printed-commands'
import { commandEnglish } from './cr-796-manuscript-english'
import { specTable, unbroken } from './spec-table'

type Json = Record<string, unknown>

const ROOT = process.cwd()
const DESCRIPTIONS = JSON.parse(
  readRepoFile(join(ROOT, 'src', 'adapter', 'mcp-tool-translator', 'mcp-tool-descriptions.json'), 'utf8'),
) as { tools: { name: string; inputSchema: Json }[] }
const DOCUMENT_SCHEMA = JSON.parse(readRepoFile(join(ROOT, 'docs', 'spec', '_source', 'grs-document.schema.json'), 'utf8')) as {
  $defs: Record<string, Json>
  properties: { documentSettings: { properties: Record<string, Json> }; scheduleData: Json }
}
const RELAY_DESIGN = unbroken(readRepoFile(join(ROOT, 'docs', 'spec', '_assets', 'design-mcp-relay.md'), 'utf8'))

const COMMANDS_RESOURCE = JSON.parse(readRepoFile(join(ROOT, 'docs', 'spec', '_source', 'grs-commands.schema.json'), 'utf8')) as {
  oneOf: Json[]
  $defs: Record<string, Json>
}
// Why: the resource names each command's definition by $ref (CR-806); the cases read the definitions in that order.
const COMMANDS_SCHEMA = {
  oneOf: COMMANDS_RESOURCE.oneOf.map((one) => COMMANDS_RESOURCE.$defs[String(one['$ref']).replace('#/$defs/', '')] as Json),
}

// Spec: AM-7, AG-12
const REQUEST_IS_PRINTED = [
  '⭐ ただし `applyCommands`（`AM-7`）の `request` は、刻印と命令のバッチを鍵に持つオブジェクトとし、バッチの 1 つは鍵 `type`（`tbl-document-commands.md` の 表 T-108 の確定名を並べた `enum`）を必ず持つオブジェクトとする。',
  '命令ごとの鍵と型は道具の入力に刷らず、2 つ目の資源（下の「資源」）が持つ。',
  '鍵ごとの説明は引数の欄の意味である。',
]

// Why: the resource holds every row of table T-108 (setTaskGroupEditPermission too -- the Agent API refuses it at run time, the resource does not hide it).
const { commands } = printedCommands()
// Spec: CM-120, JDG-3671, JDG-3691
// Why: a row the manuscript marks agent: false is a command of the screen only and leaves every shape the AI sees.
const SCREEN_ONLY = new Set(
  (JSON.parse(readRepoFile(join(ROOT, 'docs', 'spec', '_source', 'document-commands.json'), 'utf8')) as { rows: { name: string; agent?: boolean }[] }).rows
    .filter((row) => row.agent === false)
    .map((row) => row.name),
)
const offered = commands.filter((command) => !SCREEN_ONLY.has(command.name))

const tool = DESCRIPTIONS.tools.find((one) => one.name === 'applyCommands')
const request = ((tool?.inputSchema['properties'] ?? {}) as Record<string, Json>)['request'] ?? {}
const requestProperties = (request['properties'] ?? {}) as Record<string, Json>
const items = (requestProperties['commands']?.['items'] ?? {}) as Json

const alternatives = COMMANDS_SCHEMA.oneOf.flatMap((branch): Json[] => {
  const ways = branch['oneOf'] as Json[] | undefined
  if (ways === undefined) return [branch]
  return ways.map((way) => ({
    ...way,
    description: branch['description'],
    properties: { ...(way['properties'] as Json), type: (branch['properties'] as Json)['type'] },
  }))
})

const kindOf = (alternative: Json): string =>
  String(((alternative['properties'] as Record<string, Json> | undefined)?.['type'] ?? {})['const'] ?? '')
const propertiesOf = (node: Json): Record<string, Json> => (node['properties'] ?? {}) as Record<string, Json>
const alternativesOf = (name: string): Json[] => alternatives.filter((alternative) => kindOf(alternative) === name)

// Why: the values one alternative carries -- the named values, and for a choice of shapes, one shape's fields.
const waysOf = (command: PrintedCommand): PrintedValue[][] =>
  command.choice === null
    ? [[...command.values]]
    : command.choice.shapes.map((shape) => [...command.values, ...shape.fields])

const ENTITY_DEFS = DOCUMENT_SCHEMA.$defs
const SETTING_DEFS = DOCUMENT_SCHEMA.properties.documentSettings.properties

const resolved = (node: Json): Json => {
  let at = node
  while (typeof at['$ref'] === 'string') at = ENTITY_DEFS[at['$ref'].split('/').pop() ?? ''] ?? {}
  return at
}

const SHAPE_WORDS = ['type', 'enum', 'const', 'minimum', 'maximum', 'pattern', 'format', 'maxItems'] as const

// Why: what a schema node admits, without its words for a reader (description, default) and with its references followed.
function essence(node: Json, withoutNull = false): Json {
  const at = resolved(node)
  const out: Json = {}
  for (const word of SHAPE_WORDS) {
    if (!(word in at)) continue
    let value = at[word]
    if (word === 'type') value = [value].flat().map(String).sort()
    if (withoutNull && word === 'type') value = (value as string[]).filter((one) => one !== 'null')
    if (withoutNull && word === 'enum') value = (value as unknown[]).filter((one) => one !== null)
    out[word] = value
  }
  if (at['items'] !== undefined) out['items'] = essence(at['items'] as Json)
  return out
}

// Spec: IMPS-764
// Why: a command reads a date-time and a day the way every entrance does -- a Z or an offset up to 14:00 and fractional seconds,
// which GRS converts and drops -- so the command schema widens the document's written form and nothing else.
const DOCUMENT_DATE_TIME = '^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}$'
const DOCUMENT_DAY = '^\\d{4}-\\d{2}-\\d{2}$'
const OFFSET = '(?:Z|[+-](?:(?:0\\d|1[0-3]):?[0-5]\\d|14:?00))'
const COMMAND_READS: Readonly<Record<string, string>> = {
  [DOCUMENT_DATE_TIME]: `^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d+)?${OFFSET}?$`,
  [DOCUMENT_DAY]: `^\\d{4}-\\d{2}-\\d{2}${OFFSET}?$`,
}

function asCommandReads(shape: Json): Json {
  const pattern = shape['pattern']
  if (typeof pattern !== 'string' || COMMAND_READS[pattern] === undefined) return shape
  return { ...shape, pattern: COMMAND_READS[pattern] }
}

// Spec: IMPS-2435, IMPS-2436
// Why: a column whose onlyIn is memory is absent from the document schema, so erd.json alone holds its shape.
const COLUMNS_ONLY_IN_MEMORY: ReadonlyMap<string, Json> = new Map(
  (JSON.parse(readRepoFile(join(ROOT, 'docs', 'spec', '_source', 'erd.json'), 'utf8')) as {
    entities: { name: string; columns?: { name: string; onlyIn?: string; schema?: Json }[] }[]
  }).entities.flatMap((entity) =>
    (entity.columns ?? []).filter((column) => column.onlyIn === 'memory').map((column) => [`${entity.name}.${column.name}`, column.schema ?? {}] as const),
  ),
)

function columnSchema(writes: string): Json {
  const onlyInMemory = COLUMNS_ONLY_IN_MEMORY.get(writes)
  if (onlyInMemory !== undefined) return onlyInMemory
  const [entity = '', ...path] = writes.split('.')
  if (path.length === 0) return SETTING_DEFS[writes] ?? {}
  let node: Json = entity === 'ScheduleData' ? DOCUMENT_SCHEMA.properties.scheduleData : (ENTITY_DEFS[entity] ?? {})
  for (const step of path) node = propertiesOf(resolved(node))[step] ?? {}
  return node
}

const ajv = new Ajv2020({ allErrors: true, strict: false })
const acceptsRequest = ajv.compile(request)
const acceptsCommand = ajv.compile(COMMANDS_SCHEMA)

const STAMP = { revision: 1 }

describe('the relay design says the request of applyCommands holds the kind, and the resource holds the shapes', () => {
  it.each(REQUEST_IS_PRINTED)('design-mcp-relay.md holds the sentence %#', (sentence) => {
    expect(RELAY_DESIGN).toContain(sentence)
  })
})

describe('AM-7: the request is the stamp and the bundle of commands', () => {
  it('request is an object with expectedStamp and commands, both required', () => {
    expect(tool).toBeDefined()
    expect(request['type']).toBe('object')
    expect(request['required']).toEqual(['expectedStamp', 'commands'])
    expect(Object.keys(requestProperties)).toEqual(['expectedStamp', 'commands'])
    expect(requestProperties['expectedStamp']?.['type']).toBe('object')
    expect(requestProperties['commands']?.['type']).toBe('array')
  })

  it('a bundle item is an object that must carry a type, and the types are the ones the commands resource holds', () => {
    expect(items['type']).toBe('object')
    expect(items['required']).toEqual(['type'])
    expect(items['oneOf']).toBeUndefined()
    expect(items['anyOf']).toBeUndefined()
    const kind = (propertiesOf(items)['type'] ?? {}) as Json
    expect(kind['type']).toBe('string')
    expect(kind['enum']).toEqual(COMMANDS_SCHEMA.oneOf.map(kindOf))
    expect(new Set(kind['enum'] as string[])).toEqual(new Set(alternatives.map(kindOf)))
  })

  // Spec: SCN-330
  it('the resource holds 56 alternatives -- one branch per command the AI takes, editTableWindow three times once its choice is opened', () => {
    expect([...SCREEN_ONLY]).toEqual(['beginTaskActual', 'switchTaskToNextProgressStatus', 'editVerticalZoom'])
    expect(COMMANDS_SCHEMA.oneOf).toHaveLength(54)
    expect(alternatives).toHaveLength(56)
  })
})

describe('one alternative per command the Agent API takes, in the order of table T-108', () => {
  it('the types are the 54 command names of the table the AI takes, editTableWindow holding a choice of its three windows', () => {
    const expected = offered.flatMap((command) => waysOf(command).map(() => command.name))
    expect(alternatives.map(kindOf)).toEqual(expected)
    expect(offered).toHaveLength(54)
    expect(alternatives.map(kindOf)).not.toContain('editVerticalZoom')
    expect(alternativesOf('editTableWindow')).toHaveLength(3)
    expect(COMMANDS_SCHEMA.oneOf.map(kindOf)).toEqual(offered.map((command) => command.name))
  })

  it.each(offered.map((command) => [command.id, command.name, command] as const))(
    '%s %s: the type is a const, the fields are the carried values, the required ones are those not optional, nothing else is taken',
    (_id, name, command) => {
      const ways = waysOf(command)
      const found = alternativesOf(name)
      expect(found).toHaveLength(ways.length)
      ways.forEach((values, at) => {
        const alternative = found[at] ?? {}
        expect(alternative['type']).toBe('object')
        expect(alternative['additionalProperties']).toBe(false)
        expect(propertiesOf(alternative)['type']).toEqual({ const: name })
        expect(Object.keys(propertiesOf(alternative))).toEqual(['type', ...values.map((value) => value.name)])
        expect(alternative['required']).toEqual(['type', ...values.filter((value) => !value.optional).map((value) => value.name)])
      })
    },
  )

  // Spec: AM-7
  // Why: the description is printed from the English of the row's "what it carries" cell in the manuscript, not from the Japanese table.
  it.each(offered.map((command) => [command.id, command.name] as const))(
    '%s %s: the alternative is described by what the row does',
    (_id, name) => {
      for (const alternative of alternativesOf(name)) expect(alternative['description']).toBe(commandEnglish(name))
    },
  )
})

describe('a shape a command carries is a closed object of the fields table T-108 prints under it', () => {
  const shaped = offered.flatMap((command) =>
    waysOf(command)
      .flat()
      .filter((value) => value.fields.length > 0)
      .map((value) => [command.name, value.name, value] as const),
  )

  // Why: CR-949 took CM-15 and its remembered actual off the AI's commands, so two shaped values are left.
  it('the table prints shapes with fields under two values the AI sends', () => {
    expect(shaped.length).toBe(2)
  })

  it.each(shaped)('%s.%s', (name, field, value) => {
    const held = propertiesOf(alternativesOf(name)[0] ?? {})[field] ?? {}
    // Why: a list of shapes holds the object under items.
    const node = (held['type'] === 'array' ? held['items'] : held) as typeof held
    expect(node['additionalProperties']).toBe(false)
    expect(Object.keys(propertiesOf(node))).toEqual(value.fields.map((one) => one.name))
    expect(node['required']).toEqual(value.fields.filter((one) => !one.optional).map((one) => one.name))
  })

  // Spec: IMPS-2400
  it('setTaskProgressStatus (CM-13) takes progressStatus as one name per T-019 row, the names of the schema definition the table prints, the dates beside it', () => {
    const printed = commands.find((command) => command.id === 'CM-13')
    const status = printed?.values.find((value) => value.name === 'progressStatus')
    const alternative = alternativesOf('setTaskProgressStatus')[0] ?? {}
    expect(status?.head).toContain('`ProgressStatus`')
    const names = (DOCUMENT_SCHEMA.$defs['ProgressStatus']?.['enum'] ?? []) as string[]
    expect(names).toHaveLength(specTable('T-019').rows.length)
    expect(propertiesOf(alternative)['progressStatus']?.['enum']).toEqual(names)
    expect(alternative['additionalProperties']).toBe(false)
    expect(Object.keys(propertiesOf(alternative))).toEqual(['type', ...(printed?.values.map((value) => value.name) ?? [])])
  })
})

describe('a value that writes a document column takes that column\'s shape in the document schema', () => {
  const pointing = offered.flatMap((command) =>
    waysOf(command).flatMap((values) =>
      values.flatMap((value) => {
        const own = value.role === 'column' && !value.many && value.writes !== null ? [[command.name, [value.name], value] as const] : []
        const nested = value.fields
          .filter((field) => field.role === 'column' && !field.many && field.writes !== null)
          .map((field) => [command.name, [value.name, field.name], field] as const)
        return [...own, ...nested]
      }),
    ),
  )

  it('more than 35 carried values write a column', () => {
    expect(pointing.length).toBeGreaterThan(35)
  })

  it.each(pointing.map(([name, path, value]) => [`${name}.${path.join('.')}`, value.writes, name, path, value] as const))(
    '%s takes the shape of %s',
    (_label, writes, name, path, value) => {
      expect(columnSchema(writes ?? ''), `premise: ${writes} has a shape`).not.toEqual({})
      let node: Json = alternativesOf(name)[0] ?? {}
      for (const step of path) node = propertiesOf(node)[step] ?? {}
      expect(essence(node)).toEqual(asCommandReads(essence(columnSchema(writes ?? ''), value.nonNull)))
    },
  )
})

// Spec: IMPS-764, IV-14
describe('a command date-time and day take what the conversion reads and refuse what it cannot read', () => {
  const dateTime = new RegExp(COMMAND_READS[DOCUMENT_DATE_TIME] ?? '')
  const day = new RegExp(COMMAND_READS[DOCUMENT_DAY] ?? '')

  it.each([
    '2027-01-04T09:00:00',
    '2027-01-04T09:00:00Z',
    '2027-01-04T09:00:00+05:30',
    '2027-01-04T09:00:00+0545',
    '2027-01-12T09:00:00-08:00',
    '2027-01-04T09:00:00.500',
    '2027-01-04T09:00:00.5+09:00',
    '2027-01-04T09:00:00+14:00',
  ])('a date-time %s is taken', (text) => {
    expect(dateTime.test(text)).toBe(true)
  })

  it.each([
    '2027-01-04T09:00:00+25:00',
    '2027-01-04T09:00:00+09:60',
    '2027-01-04T09:00:00+14:30',
    '2027-01-04T09:00:00z',
    '2027-01-04T09:00+09:00',
    '2027-01-04 09:00:00',
  ])('a date-time %s is refused', (text) => {
    expect(dateTime.test(text)).toBe(false)
  })

  it('a day takes a written day with or without an offset and refuses a time or a broken offset', () => {
    expect(['2027-01-18', '2027-01-18Z', '2027-01-18-08:00'].every((text) => day.test(text))).toBe(true)
    expect(['2027-01-18T00:00:00', '2027-01-18+25:00'].some((text) => day.test(text))).toBe(false)
  })

  it('every command date-time and day in the published schema is one of the two read forms', () => {
    const patterns = new Set([...JSON.stringify(COMMANDS_SCHEMA).matchAll(/"pattern":"(\^\\\\d\{4\}[^"]*)"/g)].map((one) => JSON.parse(`"${one[1]}"`) as string))
    expect([...patterns].sort()).toEqual(Object.values(COMMAND_READS).sort())
  })
})

describe('the published input refuses a command whose shape is off (schema level; the runtime refusal is DFC-2856)', () => {
  const startSlope = { type: 'editTask', taskUid: 12, set: { grs: { startSlopeElapsedMinutes: 3 } } }

  it('a well-formed bundle is accepted, by the tool input and by the commands resource', () => {
    expect(acceptsRequest({ expectedStamp: STAMP, commands: [startSlope] }), JSON.stringify(acceptsRequest.errors)).toBe(true)
    expect(acceptsCommand(startSlope), JSON.stringify(acceptsCommand.errors)).toBe(true)
  })

  it('the tool input refuses an item without a type or with a type table T-108 does not hold', () => {
    expect(acceptsRequest({ expectedStamp: STAMP, commands: [{ taskUid: 12 }] })).toBe(false)
    expect(acceptsRequest({ expectedStamp: STAMP, commands: [{ type: 'setTaskFadeDays' }] })).toBe(false)
  })

  it.each([
    ['startSlopeElapsedMinutes given as a string', { ...startSlope, set: { grs: { startSlopeElapsedMinutes: '3' } } }],
    ['a misspelt field', { type: 'editTask', taskUid: 12, set: { grs: { startSlopeMinute: 3 } } }],
    ['a field left out', { type: 'editTask', set: { grs: { startSlopeElapsedMinutes: 3 } } }],
    ['an extra field', { ...startSlope, days: 3 }],
    ['a type table T-108 does not hold', { type: 'setTaskFadeDays', uid: 12, fadeInDays: 3 }],
    ['both lag shapes at once', { type: 'setDependencyLag', predecessorUid: 1, successorUid: 2, lag: { type: 'workingDays', workingDays: 1, minutes: 60, displayUnit: 'hour' } }],
    ['a lag unit outside day, hour and minute', { type: 'setDependencyLag', predecessorUid: 1, successorUid: 2, lag: { type: 'duration', minutes: 60, displayUnit: 'week' } }],
    ['a null start where the table says null is not taken', { type: 'editTask', taskUid: 1, set: { start: null, finish: '2026-04-08T17:00:00' } }],
  ])('%s is refused', (_label, command) => {
    // Why: the tool input holds no keys of a command (AG-12 (8)); the shape is refused by the resource's schema only.
    expect(acceptsCommand(command)).toBe(false)
  })

  it('either lag shape alone is accepted', () => {
    expect(acceptsCommand({ type: 'setDependencyLag', predecessorUid: 1, successorUid: 2, lag: { type: 'workingDays', workingDays: 1 } })).toBe(true)
    expect(acceptsCommand({ type: 'setDependencyLag', predecessorUid: 1, successorUid: 2, lag: { type: 'duration', minutes: 60, displayUnit: 'hour' } })).toBe(true)
  })

  it('a request without its stamp, or with commands that are no list, is refused', () => {
    expect(acceptsRequest({ commands: [startSlope] })).toBe(false)
    expect(acceptsRequest({ expectedStamp: STAMP, commands: startSlope })).toBe(false)
  })
})
