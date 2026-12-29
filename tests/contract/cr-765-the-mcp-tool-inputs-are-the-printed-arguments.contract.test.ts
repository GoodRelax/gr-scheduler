// File: cr-765-the-mcp-tool-inputs-are-the-printed-arguments.contract.test: Contract tests: each MCP tool's input schema is derived from the argument column of table T-107.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { mcpToolList } from '../../src/adapter/mcp-tool-translator/mcp-tool-translator'
import { englishLinesOf, englishOf, keyMeaningEnglish, manuscriptCommands, manuscriptMember } from './cr-796-manuscript-english'
import { printedMembers, printedValueTypes, quotedReasonsOf, type PrintedArgument, type PrintedMember } from './cr-765-printed-tables'

const SPEC = join(process.cwd(), 'docs', 'spec')
const DESCRIPTIONS = join(process.cwd(), 'src', 'adapter', 'mcp-tool-translator', 'mcp-tool-descriptions.json')

const { members } = printedMembers()

const settled = (text: string): string => text.replace(/\s+/g, ' ')

const DESIGN = settled(readRepoFile(join(SPEC, '_assets', 'design-mcp-relay.md'), 'utf8'))

const RULE_OF_TYPES =
  "入力の型は TS の型から導く —— `string` は文字列、`number` は数、`boolean` は真偽、数の並びは数の並び、文字列の並びは文字列の並び（CR-802）、文字列の値の並び（`'a' | 'b'`）は文字列の `enum`、文字列の値の並びに付けた 表 T-400 の名の並び（`readonly DocumentPartName[]`・`readonly DelayDiagnosisPartName[]`）は文字列の `enum` の並び（`readDocument`・`readDelayDiagnosis` の `parts`。取次は列挙に無い名を `malformedRequest` で断る、`AG-15`、CR-919）、欄がどれも文字列・数・真偽である 表 T-400 の型（`readTasks` の `overlapsRange` の `ReadTaskPlanRange`）は、欄の名を `properties` と `required` に並べたオブジェクト（CR-946）、ほかの名の付いた型はオブジェクト（ただし文字列の値の並びに付けた名 `TableWindowName` は、`editTableWindow` の `tableWindow` の値を並べた文字列の `enum`）。"
const RULE_OF_MEANINGS = '鍵ごとの説明は引数の欄の意味である。'
const RULE_KEYS_ARE_ARGUMENT_NAMES = '1 つのオブジェクトとし、鍵はそのメンバの引数の名とする'
const RULE_NOT_BY_HAND =
  '道具の入力の形はその原稿から刷り、手で書かない'
const RULE_DESCRIPTION_FROM_TABLE = '道具の説明は同表の「何を担うか」の欄の英語（原稿の `en`）から刷り、手で書かない'
const RULE_EMPTY_OBJECT = '引数を持たないメンバとプロパティ（`pageAgentApiVersion` ・ `newestKnownGrsJsonVersion`）は空のオブジェクトを受ける'
const RULE_WAIT_KEY = '`watchChanges` だけは受け手の代わりに待つ長さ `waitMilliseconds` を受ける（`AG-12` の ⑤）'
const RULE_WAIT_IS_AM_17 = '表 T-107 の `AM-17` の MCP だけの鍵である'

interface Schema {
  readonly type?: unknown
  readonly items?: unknown
  readonly description?: unknown
  readonly enum?: unknown
  readonly properties?: Readonly<Record<string, unknown>>
  readonly required?: unknown
}

// Why: the request of AM-7 holds the keys of the write request and one choice per command of table T-108,
// so this one key carries more than a type and a description; the shape of its choices is pinned elsewhere.
const WRITE_REQUEST_TOOL = 'applyCommands'
const WRITE_REQUEST_KEYS = ['expectedStamp', 'commands']

const NUMBER_LIST = 'readonly number[]'
const STRING_LIST = 'readonly string[]'
const STRING_CHOICES = /^'[^']+'( \| '[^']+')*$/

// Spec: AM-33, PN-12
const enumValueOf = (command: string, value: string): readonly string[] => {
  const row = manuscriptCommands().find((one) => one.name === command) as
    | { readonly values?: readonly { readonly name: string; readonly type?: string; readonly values?: readonly string[] }[] }
    | undefined
  const found = row?.values?.find((one) => one.name === value && one.type === 'enum')?.values
  if (found === undefined) throw new Error(`premise: T-108 ${command} holds the enum value ${value}`)
  return found
}
const NAMED_STRING_UNIONS: Readonly<Record<string, () => readonly string[]>> = {
  TableWindowName: () => enumValueOf('editTableWindow', 'tableWindow'),
}

// Spec: AG-15, AV-42, AV-43
// Why: a list of a table T-400 union of string values is an array of its string enum (design 3.1, CR-919).
const NAMED_LIST = /^readonly ([A-Za-z_$][\w$]*)\[\]$/
const unionValuesOf = (typeName: string): readonly string[] | undefined => {
  const row = printedValueTypes().values.find((one) => one.bareName === typeName)
  const values = row === undefined ? [] : quotedReasonsOf(row.fieldsCell)
  return values.length > 0 ? values : undefined
}

// Spec: AG-12
// Why: the description of a key is the English (en) of the meaning in the manuscript; the printed table stays Japanese.
const schemaOf = (member: PrintedMember, argument: PrintedArgument): Schema => {
  const description = keyMeaningEnglish(member.name, argument.name)
  if (argument.typeText === 'string') return { type: 'string', description }
  if (argument.typeText === 'number') return { type: 'number', description }
  if (argument.typeText === 'boolean') return { type: 'boolean', description }
  if (argument.typeText === NUMBER_LIST) {
    return { type: 'array', items: { type: 'number' }, description }
  }
  if (argument.typeText === STRING_LIST) {
    return { type: 'array', items: { type: 'string' }, description }
  }
  // Why: a list of string values is a string enum (design 3.1) (see AM-25)
  if (STRING_CHOICES.test(argument.typeText)) {
    return { type: 'string', enum: argument.typeText.split(' | ').map((one) => one.slice(1, -1)), description }
  }
  const named = NAMED_STRING_UNIONS[argument.typeText]
  if (named !== undefined) return { type: 'string', enum: [...named()], description }
  const listed = NAMED_LIST.exec(argument.typeText)?.[1]
  const listedValues = listed === undefined ? undefined : unionValuesOf(listed)
  if (listedValues !== undefined) return { type: 'array', items: { type: 'string', enum: [...listedValues] }, description }
  // Why: a type whose fields are all primitives prints its fields, so an AI sends start and finish (AV-51).
  if (argument.typeText === 'ReadTaskPlanRange') {
    return { type: 'object', properties: { start: { type: 'string' }, finish: { type: 'string' } }, required: ['start', 'finish'], description }
  }
  return { type: 'object', description }
}

// Spec: AG-12
const keysOf = (member: PrintedMember): readonly PrintedArgument[] => {
  const mcpOnly = member.arguments.filter((argument) => argument.isMcpOnly)
  return mcpOnly.length > 0 ? mcpOnly : member.arguments
}

const toolNamed = (name: string) => {
  const found = mcpToolList().find((tool) => tool.name === name)
  if (found === undefined) throw new Error(`mcpToolList has no tool ${name}`)
  return found
}

interface DescriptionsFile {
  readonly tools: readonly {
    readonly name: string
    readonly description: string
    readonly inputSchema: { readonly type: string; readonly properties: Readonly<Record<string, Schema>> }
  }[]
}

const FILE = JSON.parse(readRepoFile(DESCRIPTIONS, 'utf8')) as DescriptionsFile

describe('design-mcp-relay.md 3.1 still says how an input is derived from table T-107', () => {
  it.each([
    RULE_OF_TYPES,
    RULE_OF_MEANINGS,
    RULE_KEYS_ARE_ARGUMENT_NAMES,
    RULE_NOT_BY_HAND,
    RULE_DESCRIPTION_FROM_TABLE,
    RULE_EMPTY_OBJECT,
    RULE_WAIT_KEY,
    RULE_WAIT_IS_AM_17,
  ])('%s', (sentence) => {
    expect(DESIGN).toContain(settled(sentence))
  })

})

describe('mcpToolList: one tool per row of T-107, with the input the argument column derives', () => {
  it('the tools are the rows of T-107, in the printed order, each named by its confirmed name', () => {
    expect(mcpToolList().map((tool) => tool.name)).toEqual(members.map((one) => one.name))
  })

  it('each description is the English of the "what it carries" cell, each line a newline', () => {
    expect(mcpToolList().map((tool) => tool.description)).toEqual(
      members.map((one) => englishOf(manuscriptMember(one.name).carries)),
    )
  })

  it.each(members.map((one) => [one.id, one.name] as const))('%s %s: the input is an object whose keys are its argument names', (_id, name) => {
    const member = members.find((one) => one.name === name)
    if (member === undefined) throw new Error(`no member ${name}`)
    const tool = toolNamed(name)
    expect(tool.inputSchema.type).toBe('object')
    expect(Object.keys(tool.inputSchema.properties)).toEqual(keysOf(member).map((argument) => argument.name))
  })

  it('every key has the type the rule derives from the TypeScript type, and the meaning as its description', () => {
    for (const member of members) {
      const properties = toolNamed(member.name).inputSchema.properties as Readonly<Record<string, Schema>>
      for (const argument of keysOf(member)) {
        const at = `${member.id} ${argument.name}`
        if (member.name === WRITE_REQUEST_TOOL) {
          expect(properties[argument.name], at).toMatchObject(schemaOf(member, argument))
          expect(Object.keys(properties[argument.name]?.properties ?? {}), at).toEqual(WRITE_REQUEST_KEYS)
        } else {
          expect(properties[argument.name], at).toEqual(schemaOf(member, argument))
        }
      }
    }
  })

  it('a member without an argument, and the two properties, take an empty object', () => {
    const empty = members.filter((one) => one.arguments.length === 0)
    expect(empty).toHaveLength(10)
    for (const member of empty) expect(toolNamed(member.name).inputSchema.properties, member.id).toEqual({})
    expect(empty.filter((one) => one.isProperty).map((one) => one.name)).toEqual(['pageAgentApiVersion', 'newestKnownGrsJsonVersion'])
  })

  it('the members with an argument or an MCP-only key give their keys the types the rule derives', () => {
    const typesOf = (name: string): unknown[] =>
      Object.values(toolNamed(name).inputSchema.properties as Readonly<Record<string, Schema>>).map((schema) => schema.type)
    expect(typesOf('readDocument')).toEqual(['boolean', 'array', 'array'])
    expect(typesOf('readDelayDiagnosis')).toEqual(['array', 'number'])
    expect(typesOf('applyFixProposals')).toEqual(['object', 'array'])
    expect(typesOf('runDelayDiagnosis')).toEqual([])
    expect(typesOf('closeWindow')).toEqual(['string'])
    expect(typesOf('readSearchRows')).toEqual(['string', 'boolean', 'number', 'number'])
    expect(typesOf('readTableRows')).toEqual(['string', 'string', 'boolean', 'number', 'number'])
    expect(typesOf('applyCommands')).toEqual(['object'])
    expect(typesOf('importDocument')).toEqual(['object'])
    expect(typesOf('undoEdit')).toEqual(['object'])
    expect(typesOf('redoEdit')).toEqual(['object'])
    expect(typesOf('focusTask')).toEqual(['number'])
    expect(typesOf('showOnlyTasks')).toEqual(['array'])
    expect(typesOf('watchChanges')).toEqual(['number'])
    for (const name of ['exportJson', 'exportMspdi', 'exportSvg', 'exportPng', 'exportEmbeddedHtml']) {
      expect(typesOf(name), name).toEqual(['string', 'boolean'])
    }
  })

  // Spec: AM-11, AM-12, AM-13, AM-14, AM-15
  it('the five export tools take { fileName, canOverwrite } and nothing else', () => {
    for (const name of ['exportJson', 'exportMspdi', 'exportSvg', 'exportPng', 'exportEmbeddedHtml']) {
      expect(Object.keys(toolNamed(name).inputSchema.properties), name).toEqual(['fileName', 'canOverwrite'])
    }
  })

  it('a number list gives the type of its items', () => {
    const properties = toolNamed('showOnlyTasks').inputSchema.properties as Readonly<Record<string, Schema>>
    expect(properties['taskUids']?.items).toEqual({ type: 'number' })
  })
})

describe('AM-17 and AG-12 (5): watchChanges takes waitMs and not its receiver', () => {
  it('the only key is waitMs, a number whose description says milliseconds and what an expired wait answers', () => {
    const properties = toolNamed('watchChanges').inputSchema.properties as Readonly<Record<string, Schema>>
    expect(Object.keys(properties)).toEqual(['waitMilliseconds'])
    expect(properties['waitMilliseconds']?.type).toBe('number')
    // Why: the milliseconds and the answer of an expired wait are said in the English of the manuscript
    expect(properties['waitMilliseconds']?.description).toBe(keyMeaningEnglish('watchChanges', 'waitMilliseconds'))
  })

  it('the receiver the TypeScript signature takes never reaches an MCP tool', () => {
    expect(Object.keys(toolNamed('watchChanges').inputSchema.properties)).not.toContain('receive')
  })
})

describe('mcp-tool-descriptions.json is what mcpToolList returns', () => {
  it('the file holds one entry per tool, with the same name, description and input properties', () => {
    expect(FILE.tools).toHaveLength(33)
    expect(
      FILE.tools.map((tool) => ({ name: tool.name, description: tool.description, properties: tool.inputSchema.properties })),
    ).toEqual(
      mcpToolList().map((tool) => ({ name: tool.name, description: tool.description, properties: tool.inputSchema.properties })),
    )
    for (const tool of FILE.tools) expect(tool.inputSchema.type, tool.name).toBe('object')
  })

  it('every property is a type, an optional items and a description, and nothing else', () => {
    for (const tool of FILE.tools) {
      for (const [key, schema] of Object.entries(tool.inputSchema.properties)) {
        const allowed = tool.name === WRITE_REQUEST_TOOL || key === 'overlapsRange' ? ['type', 'items', 'description', 'properties', 'required'] : ['type', 'items', 'enum', 'description']
        expect(Object.keys(schema).every((one) => allowed.includes(one)), `${tool.name} ${key}`).toBe(true)
        expect(typeof schema.description, `${tool.name} ${key}`).toBe('string')
      }
    }
  })
})

describe('AM-19 and AM-25: the sentences that divide the delay analysis reach the tool descriptions', () => {
  it('readSearchRows tells an AI that its status is not a diagnosis and where the diagnosis is', () => {
    const description = toolNamed('readSearchRows').description
    // Why: the English lines of the manuscript that divide the two, and the name of the tool that diagnoses
    const lines = englishLinesOf(manuscriptMember('readSearchRows').carries)
    expect(lines.length).toBeGreaterThan(0)
    expect(description).toContain(lines[lines.length - 1])
    expect(description).toContain('readDelayDiagnosis')
  })

  it('readDelayDiagnosis tells an AI that it returns the analysis and that the search status is only a comparison with the base date', () => {
    const description = toolNamed('readDelayDiagnosis').description
    // Why: the English lines of both tools -- this one returns the analysis, the search status only compares dates
    const own = englishLinesOf(manuscriptMember('readDelayDiagnosis').carries)
    expect(own.length).toBeGreaterThan(0)
    expect(description).toContain(own[own.length - 1])
    const search = englishLinesOf(manuscriptMember('readSearchRows').carries)
    expect(toolNamed('readSearchRows').description).toContain(search[search.length - 1])
  })
})
