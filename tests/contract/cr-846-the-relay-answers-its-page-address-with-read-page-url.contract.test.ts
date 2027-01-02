// File: cr-846-the-relay-answers-its-page-address-with-read-page-url.contract.test: CR-846 tests: the relay answers readPageUrl itself with pageUrl and isPageConnected (AG-12 (4), AM-36, AV-23).

import { createHash, randomBytes } from 'node:crypto'
import { connect, type Socket } from 'node:net'
import { PassThrough } from 'node:stream'

import { afterEach, describe, expect, it } from 'vitest'

import { installAgentApi, type AgentApiWiring } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { mcpInstructions, mcpToolList } from '../../src/adapter/mcp-tool-translator/mcp-tool-translator'
import { startMcpRelay, type McpRelay } from '../../src/framework/mcp-relay-server/mcp-relay-server'
import { RELAY_PAGE_VERSIONS } from './relay-page-versions'

type Json = Record<string, unknown>

const WAIT_MS = 2000
const POLL_MS = 20
const WEBSOCKET_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'
const PAGE_HTML = new Uint8Array(Buffer.from('<!doctype html><title>t</title>\n', 'utf8'))
const DOCUMENT_SCHEMA = '{"title":"test schema"}\n'
const COMMANDS_SCHEMA = '{"title":"test commands schema"}'

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

async function until<T>(read: () => T | undefined, what: string, ms: number = WAIT_MS): Promise<T> {
  const deadline = Date.now() + ms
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
  readonly unparsed: string[] = []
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
          this.unparsed.push(line)
        }
      }
    })
  }

  newId(): number {
    return this.nextId++
  }

  send(message: Json): void {
    this.input.write(`${JSON.stringify(message)}\n`)
  }

  answerTo(id: number, ms: number = WAIT_MS): Promise<Json> {
    return until(() => this.messages.find((one) => one['id'] === id), `the answer to request ${String(id)}`, ms)
  }

  async callTool(name: string, args?: Json, ms: number = WAIT_MS): Promise<Json> {
    const id = this.newId()
    this.send({ jsonrpc: '2.0', id, method: 'tools/call', params: args === undefined ? { name } : { name, arguments: args } })
    const answer = await this.answerTo(id, ms)
    if (answer['result'] === undefined) throw new Error(`tools/call ${name} answered ${JSON.stringify(answer)}`)
    return answer['result'] as Json
  }

  countOf(id: number): number {
    return this.messages.filter((one) => one['id'] === id).length
  }
}

type Answerer = (call: Json, page: FakePage) => Json | null

class FakePage {
  readonly received: Json[] = []
  closed = false
  private frames = Buffer.alloc(0)

  constructor(
    readonly socket: Socket,
    private readonly answerer: Answerer,
  ) {
    socket.on('close', () => {
      this.closed = true
    })
    socket.on('error', () => {
      this.closed = true
    })
  }

  feed(bytes: Buffer): void {
    this.frames = Buffer.concat([this.frames, bytes])
    for (;;) {
      const bytesNow = this.frames
      if (bytesNow.length < 2) return
      let length = (bytesNow[1] ?? 0) & 0x7f
      let at = 2
      if (length === 126) {
        if (bytesNow.length < 4) return
        length = bytesNow.readUInt16BE(2)
        at = 4
      }
      const masked = ((bytesNow[1] ?? 0) & 0x80) !== 0
      const mask = masked ? bytesNow.subarray(at, at + 4) : null
      if (masked) at += 4
      if (bytesNow.length < at + length) return
      const payload = Buffer.from(bytesNow.subarray(at, at + length))
      if (mask !== null) for (let i = 0; i < payload.length; i++) payload[i] = (payload[i] ?? 0) ^ (mask[i % 4] ?? 0)
      const opcode = (bytesNow[0] ?? 0) & 0x0f
      this.frames = bytesNow.subarray(at + length)
      this.take(opcode, payload)
    }
  }

  private take(opcode: number, payload: Buffer): void {
    if (opcode === 0x8) {
      this.closed = true
      this.socket.end()
      return
    }
    if (opcode === 0x9) {
      this.sendFrame(0xa, payload)
      return
    }
    if (opcode !== 0x1) return
    const message = JSON.parse(payload.toString('utf8')) as Json
    this.received.push(message)
    if (typeof message['method'] === 'string' && message['id'] !== undefined) {
      const answer = this.answerer(message, this)
      if (answer !== null) this.send({ jsonrpc: '2.0', id: message['id'], ...answer })
    }
  }

  private sendFrame(opcode: number, payload: Buffer): void {
    if (this.closed || this.socket.destroyed) return
    const mask = randomBytes(4)
    const length = payload.length
    const head =
      length < 126
        ? Buffer.from([0x80 | opcode, 0x80 | length])
        : Buffer.from([0x80 | opcode, 0x80 | 126, length >> 8, length & 0xff])
    const body = Buffer.from(payload)
    for (let i = 0; i < body.length; i++) body[i] = (body[i] ?? 0) ^ (mask[i % 4] ?? 0)
    this.socket.write(Buffer.concat([head, mask, body]))
  }

  send(message: Json): void {
    this.sendFrame(0x1, Buffer.from(JSON.stringify(message), 'utf8'))
  }

  presentKey(key: string): void {
    this.send({ jsonrpc: '2.0', method: 'relayKeyPresented', params: { key, ...RELAY_PAGE_VERSIONS } })
  }

  callsOf(method: string): Json[] {
    return this.received.filter((one) => one['method'] === method)
  }

  drop(): void {
    this.closed = true
    this.socket.destroy()
  }
}

const sockets: Socket[] = []
const relays: McpRelay[] = []
const clients: StdioClient[] = []

function openSocket(port: number, answerer: Answerer): Promise<FakePage> {
  return new Promise((resolve, reject) => {
    const socket = connect(port, '127.0.0.1')
    sockets.push(socket)
    const key = randomBytes(16).toString('base64')
    let held = Buffer.alloc(0)
    const timer = setTimeout(() => reject(new Error('the upgrade timed out')), WAIT_MS)
    const onData = (chunk: Buffer): void => {
      held = Buffer.concat([held, chunk])
      const end = held.indexOf('\r\n\r\n')
      if (end < 0) return
      socket.off('data', onData)
      clearTimeout(timer)
      const status = Number(/^HTTP\/1\.1 (\d{3})/.exec(held.toString('latin1'))?.[1] ?? '0')
      const accept = createHash('sha1').update(key + WEBSOCKET_GUID).digest('base64')
      if (status !== 101 || !held.toString('latin1').includes(accept)) {
        reject(new Error(`the upgrade was refused: HTTP ${String(status)}`))
        return
      }
      const page = new FakePage(socket, answerer)
      socket.on('data', (bytes: Buffer) => page.feed(bytes))
      page.feed(held.subarray(end + 4))
      resolve(page)
    }
    socket.on('data', onData)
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

interface Started {
  readonly relay: McpRelay
  readonly client: StdioClient
}

async function startRelay(options: Json = {}): Promise<Started> {
  const client = new StdioClient()
  clients.push(client)
  const relay = await startMcpRelay({
    input: client.input,
    output: client.output,
    log: () => undefined,
    pageHtml: PAGE_HTML,
    documentSchema: DOCUMENT_SCHEMA,
    commandsSchema: COMMANDS_SCHEMA,
    ...options,
  } as Parameters<typeof startMcpRelay>[0])
  relays.push(relay)
  return { relay, client }
}

const keyOf = (pageUrl: string): string => pageUrl.slice(pageUrl.indexOf('#') + 1)

const refusalOf = (result: Json): Json | undefined =>
  (result['structuredContent'] as { refusal?: Json } | undefined)?.refusal

const reasonOf = (result: Json): unknown => refusalOf(result)?.['reason']

const READ_PAGE_URL = 'readPageUrl'
const PAGE_URL_FORM = /^http:\/\/127\.0\.0\.1:\d+\/#.+$/

const structuredOf = (result: Json): Json => result['structuredContent'] as Json

afterEach(async () => {
  for (const socket of sockets.splice(0)) socket.destroy()
  for (const relay of relays.splice(0)) await Promise.race([relay.close(), sleep(WAIT_MS)])
  for (const client of clients.splice(0)) client.input.end()
})

async function readPageUrl(client: StdioClient): Promise<Json> {
  const result = await client.callTool(READ_PAGE_URL)
  expect(result['isError']).not.toBe(true)
  expect(refusalOf(result)).toBeUndefined()
  return structuredOf(result)
}

// Why: readPageUrl itself says when the relay has taken the page, so the wait asks the page nothing.
async function waitUntilConnected(client: StdioClient, isConnected: boolean): Promise<Json> {
  const deadline = Date.now() + WAIT_MS
  for (;;) {
    const answer = await readPageUrl(client)
    if (answer['isPageConnected'] === isConnected) return answer
    if (Date.now() > deadline) throw new Error(`isPageConnected never became ${String(isConnected)}`)
    await sleep(POLL_MS)
  }
}

async function connectPage({ relay, client }: Started, answerer: Answerer): Promise<FakePage> {
  const page = await openSocket(relay.port, answerer)
  page.presentKey(keyOf(relay.pageUrl))
  await waitUntilConnected(client, true)
  return page
}

const answerEverything: Answerer = () => ({ result: '1.0-fake' })

// Spec: AG-12, AM-36, AV-23
describe('CR-846 AM-36 readPageUrl: the relay answers the page address itself', () => {
  it('the AI asks for the page address before any page is connected', async () => {
    const { relay, client } = await startRelay()
    const answer = await readPageUrl(client)
    // Why: no refusal stands, so connectionRefusalReason is not written (JDG-4717).
    expect(Object.keys(answer).sort()).toEqual(['isPageConnected', 'isPageUpdateRecommended', 'isRelayUpdateRecommended', 'pageUrl'])
    expect(answer['pageUrl']).toMatch(PAGE_URL_FORM)
    expect(answer['pageUrl']).toBe(relay.pageUrl)
    expect(answer['isPageConnected']).toBe(false)
  })

  it('the AI asks for the page address while a page is connected, and the page receives no call', async () => {
    const started = await startRelay()
    const before = await readPageUrl(started.client)
    const page = await connectPage(started, answerEverything)
    const received = page.received.length
    const answer = await readPageUrl(started.client)
    expect(answer['pageUrl']).toBe(before['pageUrl'])
    expect(answer['isPageConnected']).toBe(true)
    expect(page.callsOf(READ_PAGE_URL)).toHaveLength(0)
    expect(page.received).toHaveLength(received)
  })

  it('the address readPageUrl gives is the address the refusal pageNotConnected gives', async () => {
    const { client } = await startRelay()
    const answer = await readPageUrl(client)
    const stamp = await client.callTool('readStamp')
    expect(reasonOf(stamp)).toBe('pageNotConnected')
    expect(refusalOf(stamp)?.['pageUrl']).toBe(answer['pageUrl'])
  })

  it('the page is reconnecting: isPageConnected is false and the answer is not a refusal', async () => {
    const started = await startRelay()
    const page = await connectPage(started, answerEverything)
    page.drop()
    const answer = await waitUntilConnected(started.client, false)
    expect(answer['pageUrl']).toBe(started.relay.pageUrl)
  })

  it('tools/list holds readPageUrl with an empty input, and the page AgentApi has no readPageUrl member', async () => {
    const { client } = await startRelay()
    const id = client.newId()
    client.send({ jsonrpc: '2.0', id, method: 'tools/list', params: {} })
    const tools = ((await client.answerTo(id))['result'] as Json)['tools'] as Json[]
    const tool = tools.find((one) => one['name'] === READ_PAGE_URL)
    expect(tool?.['inputSchema']).toEqual({ type: 'object', properties: {} })
    const api = installAgentApi({ schemaVersion: 'x' } as unknown as AgentApiWiring) as unknown as Record<string, unknown>
    expect(Object.keys(api)).not.toContain(READ_PAGE_URL)
  })
})

// Spec: AG-12, AM-36
describe('CR-846 AG-12 (8): the first line of the instructions names readPageUrl', () => {
  it('the MCP client initializes the relay and the first line of the instructions names readPageUrl', async () => {
    const { client } = await startRelay()
    const id = client.newId()
    client.send({ jsonrpc: '2.0', id, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {} } })
    const instructions = String(((await client.answerTo(id))['result'] as Json)['instructions'])
    expect(instructions).toBe(mcpInstructions())
    expect(instructions.split('\n')[0]).toContain(READ_PAGE_URL)
  })

  it.each(['address', 'URL', 'connect', 'open'])('the description of the tool readPageUrl holds the word %s', (word) => {
    const tool = mcpToolList().find((one) => one.name === READ_PAGE_URL)
    expect(tool?.description).toContain(word)
  })
})

const CLOSE_REFUSED_FOR_RELAY_VERSION = 4000
const CLOSE_REFUSED_FOR_PAGE_VERSION = 4001

function closeCodeOf(page: FakePage): Promise<number | null> {
  const socket = page.socket
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), WAIT_MS)
    socket.on('data', (bytes: Buffer) => {
      if (((bytes[0] ?? 0) & 0x0f) !== 0x8 || bytes.length < 4) return
      clearTimeout(timer)
      resolve(bytes.readUInt16BE(2))
    })
  })
}

async function presentVersions({ relay }: Started, versions: Json): Promise<FakePage> {
  const page = await openSocket(relay.port, answerEverything)
  page.send({ jsonrpc: '2.0', method: 'relayKeyPresented', params: { key: keyOf(relay.pageUrl), ...RELAY_PAGE_VERSIONS, ...versions } })
  return page
}

// Spec: AG-12, AM-36, AV-23, SCN-152, SCN-155, SCN-157
describe('CR-905 AG-12 (7) / AV-23: readPageUrl tells why GoodRelax Scheduler Relay refused the last page for its version', () => {
  it('SCN-152 / SCN-157: a page that needs a newer GoodRelax Scheduler Relay is closed with 4000 and the reason is relayAgentApiVersionTooOld', async () => {
    const started = await startRelay()
    for (const versions of [{ minimumRelayAgentApiVersion: '9.0.0', recommendedRelayAgentApiVersion: '9.0.0' },
      { pageAgentApiVersion: '0.9.0', minimumRelayAgentApiVersion: '9.0.0', recommendedRelayAgentApiVersion: '9.0.0' }]) {
      const page = await presentVersions(started, versions)
      expect(await closeCodeOf(page)).toBe(CLOSE_REFUSED_FOR_RELAY_VERSION)
      const answer = await readPageUrl(started.client)
      expect(answer['connectionRefusalReason']).toBe('relayAgentApiVersionTooOld')
      expect(answer['isPageConnected']).toBe(false)
    }
  })

  it('a page below the relay\'s minimum is closed with 4001 and the reason is pageAgentApiVersionTooOld', async () => {
    const started = await startRelay()
    const page = await presentVersions(started, { pageAgentApiVersion: '0.9.0' })
    expect(await closeCodeOf(page)).toBe(CLOSE_REFUSED_FOR_PAGE_VERSION)
    expect((await readPageUrl(started.client))['connectionRefusalReason']).toBe('pageAgentApiVersionTooOld')
  })

  it('SCN-155: a page before CR-905 is closed with 4000, never 4001, and the reason is pageAgentApiVersionTooOld', async () => {
    const started = await startRelay()
    const page = await openSocket(started.relay.port, answerEverything)
    page.send({ jsonrpc: '2.0', method: 'relayKeyPresented', params: { key: keyOf(started.relay.pageUrl), agentApiVersionUtc: '2026-12-01T00:00:00Z' } })
    expect(await closeCodeOf(page)).toBe(CLOSE_REFUSED_FOR_RELAY_VERSION)
    expect((await readPageUrl(started.client))['connectionRefusalReason']).toBe('pageAgentApiVersionTooOld')
  })

  it('a page GoodRelax Scheduler Relay takes after a refusal clears connectionRefusalReason', async () => {
    const started = await startRelay()
    const refused = await presentVersions(started, { pageAgentApiVersion: '0.9.0' })
    expect(await closeCodeOf(refused)).toBe(CLOSE_REFUSED_FOR_PAGE_VERSION)
    await connectPage(started, answerEverything)
    const answer = await readPageUrl(started.client)
    expect(answer['isPageConnected']).toBe(true)
    expect(Object.keys(answer)).not.toContain('connectionRefusalReason')
  })

  it('a wrong key after a version refusal keeps connectionRefusalReason: a wrong key says nothing of a version', async () => {
    const started = await startRelay()
    const refused = await presentVersions(started, { pageAgentApiVersion: '0.9.0' })
    expect(await closeCodeOf(refused)).toBe(CLOSE_REFUSED_FOR_PAGE_VERSION)
    const stranger = await openSocket(started.relay.port, answerEverything)
    stranger.send({ jsonrpc: '2.0', method: 'relayKeyPresented', params: { key: 'wrong', ...RELAY_PAGE_VERSIONS } })
    expect(await closeCodeOf(stranger)).toBe(1008)
    expect((await readPageUrl(started.client))['connectionRefusalReason']).toBe('pageAgentApiVersionTooOld')
  })

  it('an older second page refused while a page is connected writes no connectionRefusalReason', async () => {
    const started = await startRelay()
    await connectPage(started, answerEverything)
    const second = await presentVersions(started, { pageAgentApiVersion: '0.9.0' })
    expect(await closeCodeOf(second)).toBe(CLOSE_REFUSED_FOR_PAGE_VERSION)
    const answer = await readPageUrl(started.client)
    expect(answer['isPageConnected']).toBe(true)
    expect(Object.keys(answer)).not.toContain('connectionRefusalReason')
  })

  it('a wrong key leaves no connectionRefusalReason: the key is not a version', async () => {
    const started = await startRelay()
    const page = await openSocket(started.relay.port, answerEverything)
    page.send({ jsonrpc: '2.0', method: 'relayKeyPresented', params: { key: 'wrong', ...RELAY_PAGE_VERSIONS } })
    expect(await closeCodeOf(page)).toBe(1008)
    expect(Object.keys(await readPageUrl(started.client))).not.toContain('connectionRefusalReason')
  })
})

// Spec: AG-12, AM-36, AV-23, SCN-154
describe('CR-905 AG-12 (7) / AV-23 / SCN-154: GoodRelax Scheduler Relay hands its recommendations to the page and to the AI', () => {
  it('a page that recommends a newer GoodRelax Scheduler Relay is taken; the admission and readPageUrl say isRelayUpdateRecommended', async () => {
    const started = await startRelay()
    const page = await presentVersions(started, { recommendedRelayAgentApiVersion: '9.0.0' })
    const answer = await waitUntilConnected(started.client, true)
    expect(answer['isRelayUpdateRecommended']).toBe(true)
    expect(answer['isPageUpdateRecommended']).toBe(false)
    const admitted = await until(() => page.callsOf('relayPageAdmitted')[0], 'the admission message')
    expect(admitted['params']).toEqual({
      relayAgentApiVersion: RELAY_PAGE_VERSIONS.pageAgentApiVersion,
      relayBuiltAt: null,
      isRelayUpdateRecommended: true,
      isPageUpdateRecommended: false,
    })
  })

  it('while no page holds a connection, both recommendations read false', async () => {
    const started = await startRelay()
    const page = await presentVersions(started, { recommendedRelayAgentApiVersion: '9.0.0' })
    await waitUntilConnected(started.client, true)
    page.drop()
    const answer = await waitUntilConnected(started.client, false)
    expect(answer['isRelayUpdateRecommended']).toBe(false)
    expect(answer['isPageUpdateRecommended']).toBe(false)
  })
})
