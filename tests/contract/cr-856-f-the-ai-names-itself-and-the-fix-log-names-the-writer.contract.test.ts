// File: cr-856-f-the-ai-names-itself-and-the-fix-log-names-the-writer.contract.test: CR-856 spec-only contract: the AI writes under the name it gave in initialize (ED-2), and each Fix Log row names its writer (DX-12, FM-10).

import { createHash, randomBytes } from 'node:crypto'
import { connect, type Socket } from 'node:net'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { installAgentApi, type AgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { startMcpRelay, type McpRelay } from '../../src/framework/mcp-relay-server/mcp-relay-server'
import { openRelayLinkThroughSession } from './relay-link-harness'
import type { Document } from '../../src/entity/document-model/document/document'
import { readRepoFile } from '../spec-files'
import { ONE_PARENT } from './cr-731-documents'
import { BUILT_VERSION } from './cr-731-stage'
import { windowStage, type WindowStage } from './cr-731-window-stage'
import { specTable } from './spec-table'
import { PAGE_AGENT_API_VERSION, grsJsonVersionOfSchema } from './relay-page-versions'

type Json = Record<string, unknown>

const SPEC = join(process.cwd(), 'docs', 'spec')
const CH4_15 = readRepoFile(join(SPEC, 'spec-ch4-15.md'), 'utf8').replace(/\r\n/g, '\n')
const CH4_07 = readRepoFile(join(SPEC, 'spec-ch4-07.md'), 'utf8').replace(/\r\n/g, '\n')
const MEMBERS_JSON = JSON.parse(readRepoFile(join(SPEC, '_source', 'agent-api-members.json'), 'utf8')) as Json

// Why: the rows quoted byte for byte from the manuscripts.
const ED_2_ROW =
  '| ED-2 | `Agent API` の呼び手 | MCP の取次がつないだ AI の名（MCP の `initialize` の `clientInfo.name`）。<br>名が無いとき（名を送らない呼び手・ページの上のスクリプト）は `agent` —— GRS JSON の `Editor` は、`agent` に名を求める。<br>`GRS` は、呼び手が `AG-6` の監視で名乗る名と同じ語を書くこと。 | FR-063 |'
const DX_12_ROW =
  '| DX-12 | 修正の記録 | 行ごとに: 日時、書いた者（`FR-155` の 表 T-374 の `FM-10` —— 人か AI か、AI が名乗った名）、表 T-373 の行 ID、観点の行 ID、`Task` の `uid` と名前、列、修正前、修正後 —— `FR-155` | FR-134 |'
const FIX_LOG_FIELD_JA = '修正の記録の行（`DX-12`） —— `fixedBy` は、その行を当てた書き手（人か AI か、AI が名乗った名）'
const READ_DIAGNOSIS_EN =
  'The delay diagnosis report as a frozen value: findings, unreliable values, bottlenecks and bottleneck paths, with the proposed fixes and the fix log; each fix log row says who made the fix (fixedBy: the person, or the AI and the name the AI gave when the AI connected).'
// Why: the Agent API version this tree raised from (the version before CR-856 gave FixLogRow its writer).
const VERSION_BEFORE = '2026-11-29T06:07:34Z'

const AI_NAME = 'cr-856-ai'
const UNNAMED = 'agent'

interface MemberRow {
  readonly name?: string
  readonly carries?: { readonly en?: readonly string[] }
}
interface ValueRow {
  readonly name?: string
  readonly fields?: readonly { readonly name?: string; readonly meaning?: { readonly ja?: string } }[]
}

const memberRows = (): readonly MemberRow[] => ((MEMBERS_JSON['members'] as Json)['rows'] as readonly MemberRow[]) ?? []
const valueRows = (): readonly ValueRow[] => ((MEMBERS_JSON['values'] as Json)['rows'] as readonly ValueRow[]) ?? []

// Spec: ED-2, DX-12, AV-9, AM-19
describe('the manuscript these cases read', () => {
  it('table T-229 row ED-2 names the AI by MCP initialize clientInfo.name and falls back to agent', () => {
    expect(CH4_15).toContain(ED_2_ROW)
    const row = specTable('T-229').rows.find((one) => one.id === 'ED-2')
    expect(row?.cells.join('|')).toContain('clientInfo.name')
  })

  it('table T-317 row DX-12 puts the writer (FM-10) right after the date of each Fix Log row', () => {
    expect(CH4_07).toContain(DX_12_ROW)
    expect(specTable('T-317').rows.map((one) => one.id)).toContain('DX-12')
  })

  it('the fixLogEntries field of DelayDiagnosisReport says each row carries fixedBy, the writer', () => {
    const report = valueRows().find((one) => one.name === 'DelayDiagnosisReport')
    const field = report?.fields?.find((one) => one.name === 'fixLogEntries')
    expect(field?.meaning?.ja).toBe(FIX_LOG_FIELD_JA)
  })

  it('readDelayDiagnosis says in English that each fix log row says who fixed it, and the version was raised', () => {
    const member = memberRows().find((one) => one.name === 'readDelayDiagnosis')
    expect(member?.carries?.en?.[0]).toBe(READ_DIAGNOSIS_EN)
    // Why: CR-905 moved the Agent API version from instants to semver, which comes after every instant (JDG-4698).
    const version = String(MEMBERS_JSON['version'])
    const isSemver = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)
    expect(isSemver || version > VERSION_BEFORE).toBe(true)
  })
})

// Why: a fake Agent API per caller name: every member of table T-107 records the name it answered for.

const MEMBER_NAMES: readonly string[] = specTable('T-107').rows.map((row) => (row.cells[1] ?? '').replace(/`/g, ''))
const RELAY_DOCUMENT_SCHEMA = '{"title":"test schema"}\n'

const PROPERTIES = new Set(['pageAgentApiVersion', 'newestKnownGrsJsonVersion'])

interface Answered {
  readonly caller: string | null
  readonly member: string
}

function namedFakeApi(caller: string | null, answered: Answered[]): AgentApi {
  const api: Record<string, unknown> = {}
  for (const member of MEMBER_NAMES) {
    // Why: the relay takes only a page of its own Agent API version (AG-12 (7), CR-882, CR-905).
    if (member === 'newestKnownGrsJsonVersion') {
      api[member] = grsJsonVersionOfSchema(RELAY_DOCUMENT_SCHEMA)
      continue
    }
    if (PROPERTIES.has(member)) {
      api[member] = member === 'pageAgentApiVersion' ? PAGE_AGENT_API_VERSION : 1
      continue
    }
    api[member] = (): unknown => {
      answered.push({ caller, member })
      if (member === 'watchChanges') return { isEarlierWatchReplaced: false }
      return { isAccepted: true, stamp: 'stamp-1', value: { caller } }
    }
  }
  return api as unknown as AgentApi
}

type Listener = (event: unknown) => void

// Why: the socket the page link opens; what it sends goes to `onSend`, what it receives comes through `deliver`.
class LinkSocket {
  onopen: Listener | null = null
  onmessage: Listener | null = null
  onclose: Listener | null = null
  onerror: Listener | null = null
  readonly sent: Json[] = []
  private readonly listeners = new Map<string, Listener[]>()

  constructor(private readonly onSend: (message: Json) => void = () => undefined) {}

  addEventListener(type: string, listener: Listener): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener])
  }

  removeEventListener(type: string, listener: Listener): void {
    this.listeners.set(type, (this.listeners.get(type) ?? []).filter((one) => one !== listener))
  }

  send(data: string): void {
    const message = JSON.parse(data) as Json
    this.sent.push(message)
    this.onSend(message)
  }

  close(): void {
    this.emit('close')
  }

  emit(type: 'open' | 'message' | 'close' | 'error', event: unknown = {}): void {
    for (const listener of this.listeners.get(type) ?? []) listener(event)
    const property = this[`on${type}`]
    if (property !== null) property(event)
  }

  deliver(message: Json): void {
    this.emit('message', { data: JSON.stringify(message) })
  }
}

const settle = async (): Promise<void> => {
  for (let i = 0; i < 20; i++) await Promise.resolve()
  await new Promise((resolve) => setTimeout(resolve, 0))
}

interface Linked {
  readonly socket: LinkSocket
  readonly asked: (string | null)[]
  readonly answered: Answered[]
}

function linkWith(hash: string, host: string, onSend?: (message: Json) => void): Linked {
  const asked: (string | null)[] = []
  const answered: Answered[] = []
  let socket: LinkSocket | null = null
  openRelayLinkThroughSession(
    (caller) => {
      asked.push(caller)
      return namedFakeApi(caller, answered)
    },
    { hash, host },
    () => {
      socket = new LinkSocket(onSend)
      return socket as unknown as WebSocket
    },
  )
  if (socket === null) throw new Error('the page link opened no socket')
  return { socket, asked, answered }
}

// Spec: ED-2, AG-6
describe('the page link answers each relayed request with the Agent API of its caller name', () => {
  it('a request carrying callerName is answered by the Agent API of that name', async () => {
    const { socket, asked, answered } = linkWith('#a-key-for-the-page-link-0123456789', '127.0.0.1:1')
    socket.emit('open')
    socket.deliver({ jsonrpc: '2.0', id: 5, method: 'readStamp', params: {}, callerName: AI_NAME })
    await settle()
    expect(asked).toContain(AI_NAME)
    expect(answered).toEqual([{ caller: AI_NAME, member: 'readStamp' }])
    expect(socket.sent.find((one) => one['id'] === 5)?.['result']).toEqual({
      isAccepted: true,
      stamp: 'stamp-1',
      value: { caller: AI_NAME },
    })
  })

  it('a request without callerName is answered by the Agent API for no name (null)', async () => {
    const { socket, asked, answered } = linkWith('#a-key-for-the-page-link-0123456789', '127.0.0.1:1')
    socket.emit('open')
    // Why: on open the page reads its two versions off the Agent API for no name (AG-12 (7), CR-882).
    expect(asked).toEqual([null])
    socket.deliver({ jsonrpc: '2.0', id: 6, method: 'readStamp', params: {} })
    await settle()
    expect(asked).toEqual([null, null])
    expect(answered).toEqual([{ caller: null, member: 'readStamp' }])
  })

  it('the watch is taken on the Agent API of the caller name, the same word the writes carry', async () => {
    const { socket, answered } = linkWith('#a-key-for-the-page-link-0123456789', '127.0.0.1:1')
    socket.emit('open')
    socket.deliver({ jsonrpc: '2.0', id: 7, method: 'watchChanges', params: {}, callerName: AI_NAME })
    socket.deliver({ jsonrpc: '2.0', id: 8, method: 'applyCommands', params: { request: {} }, callerName: AI_NAME })
    await settle()
    expect(answered).toEqual([
      { caller: AI_NAME, member: 'watchChanges' },
      { caller: AI_NAME, member: 'applyCommands' },
    ])
  })
})

// Why: the relay runs over real sockets on 127.0.0.1, with the real page link bridged onto its WebSocket.

const WAIT_MS = 2000
const POLL_MS = 20
const WEBSOCKET_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'
const PAGE_HTML = new Uint8Array(Buffer.from('<!doctype html><title>t</title>\n', 'utf8'))

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

async function until<T>(read: () => T | undefined, what: string): Promise<T> {
  const deadline = Date.now() + WAIT_MS
  for (;;) {
    const got = read()
    if (got !== undefined) return got
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`)
    await sleep(POLL_MS)
  }
}

class StdioClient {
  readonly input = new PassThrough()
  readonly output = new PassThrough()
  readonly messages: Json[] = []
  private nextId = 1
  private held = ''

  constructor() {
    this.output.on('data', (chunk: Buffer) => {
      this.held += chunk.toString('utf8')
      for (let at = this.held.indexOf('\n'); at >= 0; at = this.held.indexOf('\n')) {
        const line = this.held.slice(0, at)
        this.held = this.held.slice(at + 1)
        try {
          this.messages.push(JSON.parse(line) as Json)
        } catch {
          // Why: a line that is not JSON is not an answer this file waits for.
        }
      }
    })
  }

  async request(method: string, params: Json): Promise<Json> {
    const id = this.nextId++
    this.input.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`)
    return until(() => this.messages.find((one) => one['id'] === id), `the answer to ${method}`)
  }

  async callTool(name: string, args: Json = {}): Promise<Json> {
    const answer = await this.request('tools/call', { name, arguments: args })
    if (answer['result'] === undefined) throw new Error(`tools/call ${name} answered ${JSON.stringify(answer)}`)
    return answer['result'] as Json
  }
}

const isPageNotConnected = (result: Json): boolean =>
  (result['structuredContent'] as { refusal?: { reason?: string } } | undefined)?.refusal?.reason === 'pageNotConnected'

// Why: the browser side of the page socket -- masked frames out, unmasked text frames in.
class Wire {
  private frames = Buffer.alloc(0)

  constructor(
    private readonly socket: Socket,
    private readonly onText: (message: Json) => void,
  ) {}

  feed(bytes: Buffer): void {
    this.frames = Buffer.concat([this.frames, bytes])
    for (;;) {
      const bytesNow = this.frames
      if (bytesNow.length < 2) return
      const opcode = (bytesNow[0] ?? 0) & 0x0f
      let length = (bytesNow[1] ?? 0) & 0x7f
      let at = 2
      if (length === 126) {
        if (bytesNow.length < 4) return
        length = bytesNow.readUInt16BE(2)
        at = 4
      } else if (length === 127) {
        if (bytesNow.length < 10) return
        length = Number(bytesNow.readBigUInt64BE(2))
        at = 10
      }
      if (bytesNow.length < at + length) return
      const payload = bytesNow.subarray(at, at + length)
      this.frames = bytesNow.subarray(at + length)
      if (opcode === 0x1) this.onText(JSON.parse(payload.toString('utf8')) as Json)
    }
  }

  send(message: Json): void {
    if (this.socket.destroyed) return
    const body = Buffer.from(JSON.stringify(message), 'utf8')
    const mask = randomBytes(4)
    const length = body.length
    const head =
      length < 126
        ? Buffer.from([0x81, 0x80 | length])
        : length < 65536
          ? Buffer.from([0x81, 0x80 | 126, length >> 8, length & 0xff])
          : ((): Buffer => {
              const big = Buffer.alloc(10)
              big[0] = 0x81
              big[1] = 0x80 | 127
              big.writeBigUInt64BE(BigInt(length), 2)
              return big
            })()
    for (let i = 0; i < body.length; i++) body[i] = (body[i] ?? 0) ^ (mask[i % 4] ?? 0)
    this.socket.write(Buffer.concat([head, mask, body]))
  }
}

interface Bridged {
  readonly relayed: Json[]
  readonly link: Linked
}

const sockets: Socket[] = []

// Why: the real page link speaks through a socket the relay accepts; each relayed request is kept as it came.
function bridgePage(relayInUse: McpRelay): Promise<Bridged> {
  return new Promise((resolve, reject) => {
    const port = relayInUse.port
    const socket = connect(port, '127.0.0.1')
    sockets.push(socket)
    const key = randomBytes(16).toString('base64')
    const relayed: Json[] = []
    let wire: Wire | null = null
    let held = Buffer.alloc(0)
    const hash = relayInUse.pageUrl.slice(relayInUse.pageUrl.indexOf('#'))
    const link = linkWith(hash, `127.0.0.1:${String(port)}`, (message) => wire?.send(message))
    const onHead = (chunk: Buffer): void => {
      held = Buffer.concat([held, chunk])
      const end = held.indexOf('\r\n\r\n')
      if (end < 0) return
      socket.off('data', onHead)
      const head = held.subarray(0, end).toString('latin1')
      const accept = createHash('sha1').update(key + WEBSOCKET_GUID).digest('base64')
      if (!head.startsWith('HTTP/1.1 101') || !head.includes(accept)) {
        reject(new Error(`the relay refused the page socket: ${head.split('\r\n')[0] ?? ''}`))
        return
      }
      wire = new Wire(socket, (message) => {
        if (typeof message['method'] === 'string' && message['id'] !== undefined) relayed.push(message)
        link.socket.deliver(message)
      })
      socket.on('data', (bytes: Buffer) => wire?.feed(bytes))
      wire.feed(held.subarray(end + 4))
      link.socket.emit('open')
      resolve({ relayed, link })
    }
    socket.on('data', onHead)
    socket.on('error', reject)
    socket.write(
      [
        'GET / HTTP/1.1',
        `Host: 127.0.0.1:${String(port)}`,
        `Origin: http://127.0.0.1:${String(port)}`,
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Key: ${key}`,
        'Sec-WebSocket-Version: 13',
        '',
        '',
      ].join('\r\n'),
    )
  })
}

let relay: McpRelay | null = null
let client = new StdioClient()

const theRelay = (): McpRelay => {
  if (relay === null) throw new Error('the relay did not start')
  return relay
}

async function connected(): Promise<Bridged> {
  const bridged = await bridgePage(theRelay())
  const deadline = Date.now() + WAIT_MS
  for (;;) {
    if (!isPageNotConnected(await client.callTool('pageAgentApiVersion'))) return bridged
    if (Date.now() > deadline) throw new Error('the relay never took the page')
    await sleep(POLL_MS)
  }
}

const relayedReadStamps = (bridged: Bridged): Json[] => bridged.relayed.filter((one) => one['method'] === 'readStamp')

// Spec: ED-2
describe('the relay carries the name the MCP client gave in initialize to the page', () => {
  beforeEach(async () => {
    client = new StdioClient()
    relay = await startMcpRelay({
      input: client.input,
      output: client.output,
      log: () => undefined,
      pageHtml: PAGE_HTML,
      documentSchema: RELAY_DOCUMENT_SCHEMA,
      commandsSchema: '{"title":"test commands schema"}',
    })
  })

  afterEach(async () => {
    for (const socket of sockets.splice(0)) socket.destroy()
    const closing = relay
    relay = null
    if (closing !== null) await Promise.race([closing.close(), sleep(WAIT_MS)])
    client.input.end()
  })

  it('after initialize with clientInfo.name, a tools/call reaches the Agent API of that name', async () => {
    await client.request('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: AI_NAME, version: '1' } })
    const bridged = await connected()
    const result = await client.callTool('readStamp')
    expect(isPageNotConnected(result)).toBe(false)
    const calls = relayedReadStamps(bridged)
    expect(calls).toHaveLength(1)
    expect(calls[0]?.['callerName']).toBe(AI_NAME)
    expect(bridged.link.answered.filter((one) => one.member === 'readStamp')).toEqual([{ caller: AI_NAME, member: 'readStamp' }])
  })

  it('with no clientInfo.name nothing is added, and the page answers for no name', async () => {
    await client.request('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { version: '1' } })
    const bridged = await connected()
    await client.callTool('readStamp')
    const calls = relayedReadStamps(bridged)
    expect(calls).toHaveLength(1)
    expect(Object.keys(calls[0] ?? {})).not.toContain('callerName')
    expect(bridged.link.answered.filter((one) => one.member === 'readStamp')).toEqual([{ caller: null, member: 'readStamp' }])
  })

  it('with no initialize at all nothing is added either', async () => {
    const bridged = await connected()
    await client.callTool('readStamp')
    expect(Object.keys(relayedReadStamps(bridged)[0] ?? {})).not.toContain('callerName')
  })
})


interface FixApi {
  readDelayDiagnosis(parts: readonly string[], limit: number): Json
  applyFixProposals(expectedStamp: unknown, fixProposalKeys: unknown): { readonly isAccepted: boolean }
  readStamp(): unknown
}

const apiOf = (stage: WindowStage, writerName: string): FixApi =>
  installAgentApi({ ...stage.loop.agentApiSeams(), writerName, schemaVersion: BUILT_VERSION } as never) as AgentApi as unknown as FixApi

async function fixedOnTheScreen(document: Document = ONE_PARENT()): Promise<WindowStage> {
  const stage = await windowStage(document)
  await stage.press('IC-107')
  await stage.press('IC-155')
  stage.browser.toSave.push(stage.file('chosen.json', new Uint8Array(0)))
  await stage.press('IC-157')
  return stage
}

async function fixedByTheAgent(writerName: string, document: Document = ONE_PARENT()): Promise<WindowStage> {
  const stage = await windowStage(document)
  await stage.press('IC-107')
  const api = apiOf(stage, writerName)
  const outcome = api.applyFixProposals(api.readStamp(), [])
  expect(outcome.isAccepted, 'premise: the recommended fixes land through the Agent API').toBe(true)
  return stage
}

const fixLogOf = (stage: WindowStage, reader: string): readonly Json[] =>
  (apiOf(stage, reader).readDelayDiagnosis([], 0)['fixLogEntries'] as readonly Json[] | undefined) ?? []

// Spec: DX-12, FM-10, ED-2, AV-9
describe('each Fix Log row of readDelayDiagnosis carries fixedBy, the writer', () => {
  it('rows the Agent API applied carry fixedBy { type: agent, name: the writer name }', async () => {
    const rows = fixLogOf(await fixedByTheAgent(AI_NAME), 'some-other-reader')
    expect(rows.length, 'premise: the log holds the mended rows').toBeGreaterThan(0)
    for (const row of rows) expect(row['fixedBy']).toEqual({ type: 'agent', name: AI_NAME })
  })

  it('rows fixed from the screen carry fixedBy { type: user }, with no name', async () => {
    const rows = fixLogOf(await fixedOnTheScreen(), AI_NAME)
    expect(rows.length, 'premise: the log holds the mended rows').toBeGreaterThan(0)
    for (const row of rows) expect(row['fixedBy']).toEqual({ type: 'user' })
  })

  it('the document stamp lastEditedBy carries the same name the Fix Log rows carry', async () => {
    const stage = await fixedByTheAgent(AI_NAME)
    const stamp = apiOf(stage, 'some-other-reader').readStamp() as { readonly lastEditedBy?: unknown }
    expect(stamp.lastEditedBy).toEqual({ type: 'agent', name: AI_NAME })
    for (const row of fixLogOf(stage, 'some-other-reader')) expect(row['fixedBy']).toEqual(stamp.lastEditedBy)
  })

  it('a caller with no name writes as agent: both the stamp and the rows say { type: agent, name: agent }', async () => {
    const stage = await fixedByTheAgent(UNNAMED)
    const stamp = apiOf(stage, UNNAMED).readStamp() as { readonly lastEditedBy?: unknown }
    expect(stamp.lastEditedBy).toEqual({ type: 'agent', name: UNNAMED })
    const rows = fixLogOf(stage, UNNAMED)
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) expect(row['fixedBy']).toEqual({ type: 'agent', name: UNNAMED })
  })
})
