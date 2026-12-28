// File: cr-919-the-ai-reads-the-names-the-manuscript-gives.contract.test: CR-919: every name the AI reads is the manuscript's, one by one, and GRS Relay refuses part names outside the enum.

import { readRepoFile } from '../spec-files'
import { PassThrough } from 'node:stream'

import { afterEach, describe, expect, it } from 'vitest'

import { installAgentApi, type AgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { agentColumnKeyOf } from '../../src/adapter/agent-api-endpoint/search-answer'
import { searchAnswerOf } from '../../src/adapter/agent-api-endpoint/search-answer'
import { mcpToolList } from '../../src/adapter/mcp-tool-translator/mcp-tool-translator'
import { startMcpRelay, type McpRelay } from '../../src/framework/mcp-relay-server/mcp-relay-server'
import { COLUMN_KEY_OF_ROW, columnKeyOf } from './cr-919-column-keys'
import { specTable } from './spec-table'
import { exportStage, restoreAnimationFrames, templateDocument, type ExportStage } from './w3-t3-frame-stage'

type Loose = Record<string, unknown>

interface ManuscriptField {
  readonly name: string
}
interface ManuscriptValue {
  readonly id: string
  readonly name: string
  readonly fields?: readonly ManuscriptField[]
  readonly variants?: readonly { readonly type?: string; readonly fields?: readonly ManuscriptField[] }[]
}

const MEMBERS = JSON.parse(readRepoFile('docs/spec/_source/agent-api-members.json', 'utf8')) as {
  readonly version: string
  readonly values: { readonly rows: readonly ManuscriptValue[] }
}
const COMMANDS = JSON.parse(readRepoFile('docs/spec/_source/document-commands.json', 'utf8')) as {
  readonly rows: readonly { readonly id: string; readonly name: string; readonly agent?: boolean }[]
}

const valueRow = (id: string): ManuscriptValue => {
  const row = MEMBERS.values.rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table T-400 has no row ${id}`)
  return row
}
// Spec: T-400
const fieldsOf = (id: string): string[] => (valueRow(id).fields ?? []).map((one) => one.name).sort()
// Why: the accepted variant of an outcome union is the one whose isAccepted is true; it comes first in the manuscript.
const acceptedFieldsOf = (id: string): string[] => (valueRow(id).variants?.[0]?.fields ?? []).map((one) => one.name).sort()
const namesOfUnion = (id: string): string[] => (valueRow(id).variants ?? []).map((one) => String(one.type).replace(/'/g, ''))
const keysOf = (value: unknown): string[] => Object.keys(value as Loose).sort()

afterEach(restoreAnimationFrames)

let shared: { readonly stage: ExportStage; readonly api: AgentApi } | null = null
function staged(): { readonly stage: ExportStage; readonly api: AgentApi } {
  if (shared !== null) return shared
  const stage = exportStage(templateDocument())
  const api = installAgentApi({ ...stage.loop.agentApiSeams(), writerName: 'cr-919 names tester', schemaVersion: '2026-01-01T00:00:00Z' } as never)
  shared = { stage, api }
  return shared
}

// Spec: AV-17, AV-18, AV-19, AV-20
describe('readTableRows answers in the names of AV-17 to AV-20', () => {
  it('the answer, every column, every row and every cell carry exactly the manuscript fields', () => {
    const answer = staged().api.readTableRows('resourceList', '', false, 0, 100) as unknown as Loose
    expect(answer['isAccepted']).toBe(true)
    expect(keysOf(answer)).toEqual(acceptedFieldsOf('AV-18'))
    const columns = answer['columns'] as readonly Loose[]
    const rows = answer['rows'] as readonly Loose[]
    expect(rows.length, 'premise: the template has resources').toBeGreaterThan(0)
    for (const column of columns) expect(keysOf(column)).toEqual(fieldsOf('AV-17'))
    for (const row of rows) {
      expect(keysOf(row)).toEqual(fieldsOf('AV-19'))
      for (const cell of row['cells'] as readonly Loose[]) expect(keysOf(cell)).toEqual(fieldsOf('AV-20'))
    }
  })

  it('the column keys of the Resource List are the GRS JSON names of CR-919 section 5, in the row order of table T-371', () => {
    const answer = staged().api.readTableRows('resourceList', '', false, 0, 100) as unknown as Loose
    const keys = (answer['columns'] as readonly Loose[]).map((one) => one['columnKey'])
    expect(keys).toEqual(specTable('T-371').rows.map((row) => columnKeyOf(row.id)))
    for (const row of answer['rows'] as readonly Loose[]) {
      expect((row['cells'] as readonly Loose[]).map((one) => one['columnKey'])).toEqual(keys)
    }
  })

  it.each(Object.entries(COLUMN_KEY_OF_ROW))('the product names the column %s %s', (rowId, key) => {
    expect(agentColumnKeyOf(rowId)).toBe(key)
  })
})

// Spec: T-749
describe('table T-749 names the key of every column GRS JSON never stores, and the product answers it', () => {
  const rows = specTable('T-749').rows
  it('T-749 holds UK-1 to UK-13, each the change request table also names', () => {
    const ids = ['UK-1', 'UK-2', 'UK-3', 'UK-4', 'UK-5', 'UK-6', 'UK-7', 'UK-8', 'UK-9', 'UK-10', 'UK-11', 'UK-12', 'UK-13']
    expect(rows.map((row) => row.id)).toEqual(ids)
  })
  it.each(rows.map((row) => [row.id, row.by['列'] ?? '', row.by['列の鍵'] ?? ''] as const))('%s: %s answers %s', (_id, column, key) => {
    const rowId = /`([A-Z]+-\d+)`/.exec(column)?.[1] ?? ''
    const bare = key.replace(/`/g, '')
    expect(COLUMN_KEY_OF_ROW[rowId], 'the change request table agrees').toBe(bare)
    expect(agentColumnKeyOf(rowId)).toBe(bare)
  })
})

// Spec: AV-16, AV-17, AV-40, AV-41
describe('readSearchRows answers in the names of AV-16, AV-40 and AV-41', () => {
  it('the page and every task row carry exactly the manuscript fields, and no row id is a value of progressStatusMark', () => {
    const page = staged().api.readSearchRows('', false, 0, 100) as unknown as Loose
    expect(keysOf(page)).toEqual(fieldsOf('AV-16'))
    const rows = page['taskRows'] as readonly Loose[]
    expect(rows.length, 'premise: the template has tasks').toBeGreaterThan(0)
    for (const row of rows) {
      expect(keysOf(row)).toEqual(fieldsOf('AV-40'))
      expect(String(row['progressStatusMark'])).not.toMatch(/^[A-Z]{2,3}-\d+[a-z]?$/)
    }
  })

  it('the search columns are AV-17 columns keyed by the GRS JSON names of table T-331', () => {
    const page = staged().api.readSearchRows('', false, 0, 100) as unknown as Loose
    const columns = page['columns'] as readonly Loose[]
    expect(columns.length).toBeGreaterThan(0)
    for (const column of columns) {
      expect(keysOf(column)).toEqual(fieldsOf('AV-17'))
      expect(Object.values(COLUMN_KEY_OF_ROW)).toContain(column['columnKey'])
    }
  })

  it('a comment box row carries exactly the AV-41 fields', () => {
    const held = {
      taskRows: [],
      commentBoxRows: [{ commentBoxId: 'box-1', text: 'note', taskGroupName: 'Main', leaderTargetDay: null, taskGroupId: null }],
    }
    const answer = searchAnswerOf(held as never) as unknown as Loose
    for (const row of answer['commentBoxRows'] as readonly Loose[]) expect(keysOf(row)).toEqual(fieldsOf('AV-41'))
  })
})

// Spec: AV-39, AV-5, AV-2, AV-7, AV-3, AV-22
describe('the other answers the AI reads carry the manuscript names', () => {
  it('readSelection answers AV-39', () => {
    expect(keysOf(staged().api.readSelection())).toEqual(fieldsOf('AV-39'))
  })

  it.each(['exportJson', 'exportSvg'] as const)('%s answers the accepted AV-5 fields, exportedContent among them', (member) => {
    const answer = (staged().api[member] as () => unknown)() as Loose
    expect(answer['isAccepted']).toBe(true)
    expect(keysOf(answer)).toEqual(acceptedFieldsOf('AV-5'))
  })

  it('an accepted applyCommands answers the accepted AV-2 fields', () => {
    const { api } = staged()
    const answer = api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'editProject', set: { title: 'cr-919 names' } }] as never }) as unknown as Loose
    expect(answer['isAccepted']).toBe(true)
    expect(keysOf(answer)).toEqual(acceptedFieldsOf('AV-2'))
  })

  it('a shape refusal names the field in its message: editDocumentSettings with verticalZoom names /set/verticalZoom', () => {
    const { api } = staged()
    const answer = api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'editDocumentSettings', set: { verticalZoom: { ratio: 2 } } }] as never }) as unknown as Loose
    expect(answer['isAccepted']).toBe(false)
    const refusal = answer['refusal'] as Loose
    expect(refusal['reason']).toBe('malformedRequest')
    expect(String(refusal['message'])).toContain('/set/verticalZoom')
    for (const key of keysOf(refusal)) expect(fieldsOf('AV-3')).toContain(key)
  })

  it('a refused command answers AV-3 fields and AV-22 entries, with no retired name field', () => {
    const { api } = staged()
    const answer = api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'editTask', taskUid: 999999, set: { name: 'x' } }] as never }) as unknown as Loose
    expect(answer['isAccepted']).toBe(false)
    const refusal = answer['refusal'] as Loose
    for (const key of keysOf(refusal)) expect(fieldsOf('AV-3')).toContain(key)
    const entries = (refusal['commandRefusals'] ?? []) as readonly Loose[]
    expect(entries.length).toBeGreaterThan(0)
    for (const entry of entries) for (const key of keysOf(entry)) expect(fieldsOf('AV-22')).toContain(key)
  })

  it('importDocument takes the AV-7 string as grsJsonText; the 1.x name text is refused as malformedRequest', async () => {
    const { api } = staged()
    expect(namesOfUnion('AV-7').length).toBe(3)
    expect((valueRow('AV-7').variants?.[2]?.fields ?? []).map((one) => one.name)).toEqual(['grsJsonText'])
    const outcome = (await api.importDocument({ text: '{}' } as never)) as unknown as Loose
    expect(outcome['isAccepted']).toBe(false)
    expect((outcome['refusal'] as Loose)['reason']).toBe('malformedRequest')
  })

  // Why: CR-919 set 2.0.0; DFC-4099 narrowed closeWindow (AM-33), a major change, so the manuscript now gives 3.0.0.
  // Why: CR-945 adds two commands, a minor change (10-versions.md section 1): 4.1.0.
  it('the page tells the Agent API version the manuscript gives, 4.1.0', () => {
    expect(MEMBERS.version).toBe('4.1.0')
    expect((staged().api as unknown as Loose)['pageAgentApiVersion']).toBe(MEMBERS.version)
  })
})

// Spec: T-108, AG-12
describe('the command names the AI may send are the manuscript rows, one by one', () => {
  const AI_COMMANDS = COMMANDS.rows.filter((row) => row.agent !== false).map((row) => row.name)

  it('the applyCommands tool input lists exactly the T-108 names the AI may send, in manuscript order', () => {
    const tool = mcpToolList().find((one) => one.name === 'applyCommands')
    const request = (tool?.inputSchema.properties as Loose | undefined)?.['request'] as Loose | undefined
    const items = (((request?.['properties'] as Loose)['commands'] as Loose)['items'] as Loose)['properties'] as Loose
    expect((items['type'] as Loose)['enum']).toEqual(AI_COMMANDS)
  })

  it.each(['verticalZoomIn', 'verticalZoomOut', 'verticalZoomTo'])('%s is one of them', (name) => {
    expect(AI_COMMANDS).toContain(name)
  })

  it('editVerticalZoom is not one of them', () => {
    expect(AI_COMMANDS).not.toContain('editVerticalZoom')
  })
})

// Spec: AG-15, AV-42, AV-43, AM-3, AM-19
describe('GRS Relay closes the part names to the enum of the tool input', () => {
  it.each([
    ['readDelayDiagnosis', 'AV-43', 10],
    ['readDocument', 'AV-42', 19],
  ] as const)('the parts items of %s are the string enum of the %s names (%i)', (toolName, id, count) => {
    const tool = mcpToolList().find((one) => one.name === toolName)
    const parts = (tool?.inputSchema.properties as Loose | undefined)?.['parts'] as Loose | undefined
    expect(parts?.['type']).toBe('array')
    expect(parts?.['items']).toEqual({ type: 'string', enum: namesOfUnion(id) })
    expect(namesOfUnion(id)).toHaveLength(count)
  })

  const relays: McpRelay[] = []
  const inputs: PassThrough[] = []
  afterEach(async () => {
    for (const relay of relays.splice(0)) await relay.close()
    for (const input of inputs.splice(0)) input.end()
  })

  async function callOnRelay(name: string, args: Loose): Promise<Loose> {
    const input = new PassThrough()
    const output = new PassThrough()
    inputs.push(input)
    let held = ''
    const answers: Loose[] = []
    output.on('data', (chunk: Buffer) => {
      held += chunk.toString('utf8')
      for (let at = held.indexOf('\n'); at >= 0; at = held.indexOf('\n')) {
        answers.push(JSON.parse(held.slice(0, at)) as Loose)
        held = held.slice(at + 1)
      }
    })
    const relay = await startMcpRelay({
      input,
      output,
      log: () => undefined,
      pageHtml: new Uint8Array(Buffer.from('<!doctype html><title>t</title>\n', 'utf8')),
      documentSchema: readRepoFile('docs/spec/_source/grs-document.schema.json', 'utf8'),
      commandsSchema: readRepoFile('docs/spec/_source/grs-commands.schema.json', 'utf8'),
    } as Parameters<typeof startMcpRelay>[0])
    relays.push(relay)
    input.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } })}\n`)
    const deadline = Date.now() + 2000
    while (answers.find((one) => one['id'] === 1) === undefined) {
      if (Date.now() > deadline) throw new Error(`no answer to ${name}`)
      await new Promise((resolve) => setTimeout(resolve, 10))
    }
    const result = answers.find((one) => one['id'] === 1)?.['result'] as Loose
    return JSON.parse(((result['content'] as Loose[])[0] as Loose)['text'] as string) as Loose
  }

  const reasonOf = (answer: Loose): unknown => (answer['refusal'] as Loose | undefined)?.['reason']
  const messageOf = (answer: Loose): string => String((answer['refusal'] as Loose | undefined)?.['message'] ?? '')

  it('readDelayDiagnosis with the 1.x part name markerStates is refused as malformedRequest, naming markerStates', async () => {
    const answer = await callOnRelay('readDelayDiagnosis', { parts: ['markerStates'] })
    expect(reasonOf(answer)).toBe('malformedRequest')
    expect(messageOf(answer)).toContain('markerStates')
  })

  it('readDocument with tasks and taskVisuals is refused as malformedRequest, naming taskVisuals only', async () => {
    const answer = await callOnRelay('readDocument', { parts: ['tasks', 'taskVisuals'] })
    expect(reasonOf(answer)).toBe('malformedRequest')
    expect(messageOf(answer)).toContain('taskVisuals')
    expect(messageOf(answer)).not.toContain('"tasks"')
  })

  it.each(['markerStates', 'findings'])('readDelayDiagnosis with parts sent as the string %s, not a list, is refused as malformedRequest', async (parts) => {
    const answer = await callOnRelay('readDelayDiagnosis', { parts })
    expect(reasonOf(answer)).toBe('malformedRequest')
    expect(messageOf(answer)).toContain('not a list')
  })

  it('a call whose parts are all in the enum is not refused for its names; with no page it goes on to the page and is refused for that', async () => {
    const answer = await callOnRelay('readDocument', { parts: ['tasks'] })
    expect(reasonOf(answer)).not.toBe('malformedRequest')
  })
})
