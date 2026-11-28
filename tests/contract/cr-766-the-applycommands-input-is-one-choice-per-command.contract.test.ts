// CR-766 / CR-796 spec-only tests: the commands of table T-108 are one closed choice each in the second relay resource, grs-commands.schema.json; the MCP input of applyCommands (AM-7) holds the stamp and, per command, only its kind.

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
  '⭐ ただし `applyCommands`（`AM-7`）の `request` は、刻印と命令の束を鍵に持つオブジェクトとし、束の 1 つは鍵 `kind`（`tbl-document-commands.md` の 表 T-108 の確定名を並べた `enum`）を必ず持つオブジェクトとする。',
  '命令ごとの鍵と型は道具の入力に刷らず、2 つ目の資源（下の「資源」）が持つ。',
  '鍵ごとの説明は引数の欄の意味である。',
]

// Why: the resource holds every row of table T-108 (setTaskGroupEditPermission too -- the Agent API refuses it at run time, the resource does not hide it).
const { commands } = printedCommands()
const offered = commands

const tool = DESCRIPTIONS.tools.find((one) => one.name === 'applyCommands')
const request = ((tool?.inputSchema['properties'] ?? {}) as Record<string, Json>)['request'] ?? {}
const requestProperties = (request['properties'] ?? {}) as Record<string, Json>
const items = (requestProperties['commands']?.['items'] ?? {}) as Json

// Why: a command with a choice of shapes is one branch holding a oneOf of its ways; each way lists `type` as `true`, so the
// way is read as an alternative of its own with the branch's type and words, in the order of the table (AM-7, CM-112).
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

// Why: a beta column may sit below its entity (Task.grs.taskGroupId), and ScheduleData is the root's group, not a $defs row.
function columnSchema(writes: string): Json {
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

  it('the resource holds 51 alternatives -- one branch per command, editTableWindow three times once its choice is opened', () => {
    expect(COMMANDS_SCHEMA.oneOf).toHaveLength(49)
    expect(alternatives).toHaveLength(51)
  })
})

describe('one alternative per command the Agent API takes, in the order of table T-108', () => {
  it('the types are the 49 command names of the table, editTableWindow holding a choice of its three windows', () => {
    const expected = offered.flatMap((command) => waysOf(command).map(() => command.name))
    expect(alternatives.map(kindOf)).toEqual(expected)
    expect(offered).toHaveLength(49)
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

  // Why: recounted from the beta manuscript (CR-851): PasteLanding, ReleasedPlace and RememberedActual are the values
  // typed by a shape with fields; the edit rows carry set / clear instead of the alpha shapes.
  it('the table prints shapes with fields under three values', () => {
    expect(shaped.length).toBeGreaterThanOrEqual(3)
  })

  it.each(shaped)('%s.%s', (name, field, value) => {
    const node = propertiesOf(alternativesOf(name)[0] ?? {})[field] ?? {}
    expect(node['additionalProperties']).toBe(false)
    expect(Object.keys(propertiesOf(node))).toEqual(value.fields.map((one) => one.name))
    expect(node['required']).toEqual(value.fields.filter((one) => !one.optional).map((one) => one.name))
  })

  // Why: beta carries the state flat -- progressStatus names a T-019 row, the dates sit beside it (JDG-3789, CR-851).
  it('setTaskProgressStatus (CM-13) takes progressStatus as one name per T-019 row the table prints, in order, the dates beside it', () => {
    const printed = commands.find((command) => command.id === 'CM-13')
    const status = printed?.values.find((value) => value.name === 'progressStatus')
    const alternative = alternativesOf('setTaskProgressStatus')[0] ?? {}
    const names = [...(status?.head ?? '').matchAll(/`'([^']+)'`/g)].map((one) => one[1])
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

  // Why: recounted from the beta manuscript (CR-851): 38 values name one column; the edit rows' properties are set / clear pointers.
  it('more than 35 carried values write a column', () => {
    expect(pointing.length).toBeGreaterThan(35)
  })

  it.each(pointing.map(([name, path, value]) => [`${name}.${path.join('.')}`, value.writes, name, path, value] as const))(
    '%s takes the shape of %s',
    (_label, writes, name, path, value) => {
      let node: Json = alternativesOf(name)[0] ?? {}
      for (const step of path) node = propertiesOf(node)[step] ?? {}
      expect(essence(node)).toEqual(essence(columnSchema(writes ?? ''), value.nonNull))
    },
  )
})

describe('the published input refuses a command whose shape is off (schema level; the runtime refusal is DFC-2856)', () => {
  const fadeIn = { type: 'editTask', taskUid: 12, set: { grs: { startSlopeCalendarDays: 3 } } }

  it('a well-formed bundle is accepted, by the tool input and by the commands resource', () => {
    expect(acceptsRequest({ expectedStamp: STAMP, commands: [fadeIn] }), JSON.stringify(acceptsRequest.errors)).toBe(true)
    expect(acceptsCommand(fadeIn), JSON.stringify(acceptsCommand.errors)).toBe(true)
  })

  it('the tool input refuses an item without a type or with a type table T-108 does not hold', () => {
    expect(acceptsRequest({ expectedStamp: STAMP, commands: [{ taskUid: 12 }] })).toBe(false)
    expect(acceptsRequest({ expectedStamp: STAMP, commands: [{ type: 'setTaskFadeDays' }] })).toBe(false)
  })

  it.each([
    ['startSlopeCalendarDays given as a string', { ...fadeIn, set: { grs: { startSlopeCalendarDays: '3' } } }],
    ['a misspelt field', { type: 'editTask', taskUid: 12, set: { grs: { startSlopeCalendarDay: 3 } } }],
    ['a field left out', { type: 'editTask', set: { grs: { startSlopeCalendarDays: 3 } } }],
    ['an extra field', { ...fadeIn, days: 3 }],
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
    expect(acceptsRequest({ commands: [fadeIn] })).toBe(false)
    expect(acceptsRequest({ expectedStamp: STAMP, commands: fadeIn })).toBe(false)
  })
})
