// File: cr-880-the-relay-opens-the-grs-page-in-the-default-browser.contract.test: CR-880 tests: the relay opens its pageUrl in the default browser with openPageInBrowser (AG-12 (4), AM-37, AV-24).

import type { ChildProcess, SpawnOptions } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { EventEmitter } from 'node:events'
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

const structuredOf = (result: Json): Json => result['structuredContent'] as Json

// Why: the tool names are the generated constants' values; a rename of AM-37 (BGQA43 question 1) changes them here.
const OPEN_PAGE_IN_BROWSER = 'openPageInBrowser'
const READ_PAGE_URL = 'readPageUrl'
const BROWSER_NOT_OPENED = 'browserNotOpened'
const ANSWER_WITHIN_MS = 1_000

// Why: the fake browser tool records each start and ends as the scenario says, so no browser starts.
type ToolEnd = { readonly exitCode: number } | 'startError' | 'throws' | 'keepsRunning'

interface ToolStart {
  readonly command: string
  readonly args: readonly string[]
  readonly options: SpawnOptions
  isUnref: boolean
}

function fakeStarter(end: ToolEnd): { starts: ToolStart[]; startProcess: (command: string, args: readonly string[], options: SpawnOptions) => ChildProcess } {
  const starts: ToolStart[] = []
  const startProcess = (command: string, args: readonly string[], options: SpawnOptions): ChildProcess => {
    if (end === 'throws') throw new Error('spawn EACCES')
    const start: ToolStart = { command, args: [...args], options, isUnref: false }
    starts.push(start)
    const child = new EventEmitter() as EventEmitter & { unref: () => void }
    child.unref = () => {
      start.isUnref = true
    }
    if (end === 'startError') {
      setTimeout(() => child.emit('error', new Error('spawn xdg-open ENOENT')), 10)
      return child as unknown as ChildProcess
    }
    setTimeout(() => child.emit('spawn'), 10)
    if (end !== 'keepsRunning') setTimeout(() => child.emit('exit', end.exitCode, null), 20)
    return child as unknown as ChildProcess
  }
  return { starts, startProcess }
}

async function startRelayWith(end: ToolEnd, platform: NodeJS.Platform = 'linux'): Promise<Started & { starts: ToolStart[] }> {
  const { starts, startProcess } = fakeStarter(end)
  const started = await startRelay({ platform, startProcess })
  return { ...started, starts }
}

async function answerOf(client: StdioClient, name: string, ms?: number): Promise<Json> {
  return structuredOf(await client.callTool(name, undefined, ms))
}

async function connectPage({ relay, client }: Started): Promise<FakePage> {
  const page = await openSocket(relay.port, () => ({ result: '1.0-fake' }))
  page.presentKey(keyOf(relay.pageUrl))
  const deadline = Date.now() + WAIT_MS
  for (;;) {
    const answer = await answerOf(client, READ_PAGE_URL)
    if (answer['isPageConnected'] === true) return page
    if (Date.now() > deadline) throw new Error('the page never connected')
    await sleep(POLL_MS)
  }
}

afterEach(async () => {
  for (const socket of sockets.splice(0)) socket.destroy()
  for (const relay of relays.splice(0)) await Promise.race([relay.close(), sleep(WAIT_MS)])
  for (const client of clients.splice(0)) client.input.end()
})

// Spec: AG-12, AM-37, AV-24
describe('CR-880 AM-37 openPageInBrowser: the relay opens the GRS page in the default browser', () => {
  it('the AI opens the page before any page is connected', async () => {
    const { relay, client, starts } = await startRelayWith({ exitCode: 0 })
    const address = await answerOf(client, READ_PAGE_URL)
    const answer = await answerOf(client, OPEN_PAGE_IN_BROWSER)
    expect(starts).toHaveLength(1)
    expect(starts[0]?.args).toEqual([relay.pageUrl])
    expect(starts[0]?.args).toContain(address['pageUrl'])
    expect(starts[0]?.options.shell).toBe(false)
    expect(answer).toEqual({ isAccepted: true, pageUrl: address['pageUrl'], isPageConnected: false, isRelayUpdateRecommended: false, isPageUpdateRecommended: false })
  })

  it('a page is already connected: the relay starts no program and the page receives no call', async () => {
    const started = await startRelayWith({ exitCode: 0 })
    const page = await connectPage(started)
    const received = page.received.length
    const answer = await answerOf(started.client, OPEN_PAGE_IN_BROWSER)
    expect(started.starts).toHaveLength(0)
    expect(answer).toEqual({ isAccepted: true, pageUrl: started.relay.pageUrl, isPageConnected: true, isRelayUpdateRecommended: false, isPageUpdateRecommended: false })
    expect(page.callsOf(OPEN_PAGE_IN_BROWSER)).toHaveLength(0)
    expect(page.received).toHaveLength(received)
  })

  it('after GoodRelax Scheduler Relay refuses a page for its version, the accepted answer carries connectionRefusalReason', async () => {
    const started = await startRelayWith({ exitCode: 0 })
    const page = await openSocket(started.relay.port, () => ({ result: '1.0-fake' }))
    page.send({ jsonrpc: '2.0', method: 'relayKeyPresented', params: { key: keyOf(started.relay.pageUrl), ...RELAY_PAGE_VERSIONS, pageAgentApiVersion: '0.9.0' } })
    const deadline = Date.now() + WAIT_MS
    while ((await answerOf(started.client, READ_PAGE_URL))['connectionRefusalReason'] === undefined) {
      if (Date.now() > deadline) throw new Error('the refusal never stood')
      await sleep(POLL_MS)
    }
    const answer = await answerOf(started.client, OPEN_PAGE_IN_BROWSER)
    expect(answer).toEqual({
      isAccepted: true,
      pageUrl: started.relay.pageUrl,
      isPageConnected: false,
      isRelayUpdateRecommended: false,
      isPageUpdateRecommended: false,
      connectionRefusalReason: 'pageAgentApiVersionTooOld',
    })
  })

  it.each<[string, ToolEnd]>([
    ['the tool is missing', 'startError'],
    ['the start throws', 'throws'],
  ])('the relay cannot start the default browser (%s): browserNotOpened with pageUrl', async (_what, end) => {
    const { relay, client } = await startRelayWith(end)
    const address = await answerOf(client, READ_PAGE_URL)
    const result = await client.callTool(OPEN_PAGE_IN_BROWSER)
    const answer = structuredOf(result)
    expect(result['isError']).not.toBe(true)
    expect(answer['isAccepted']).toBe(false)
    const refusal = refusalOf(result)
    expect(refusal?.['refusedBy']).toBe('relay')
    expect(refusal?.['reason']).toBe(BROWSER_NOT_OPENED)
    expect(refusal?.['member']).toBe(OPEN_PAGE_IN_BROWSER)
    expect(refusal?.['pageUrl']).toBe(address['pageUrl'])
    expect(String(refusal?.['message'])).toContain(relay.pageUrl)
    expect(String(refusal?.['message'])).not.toMatch(/\{[A-Za-z]+\}/)
  })

  it('the browser tool starts and exits with code 1: the answer is accepted, the exit code decides nothing', async () => {
    const { client, starts } = await startRelayWith({ exitCode: 1 })
    const answer = await answerOf(client, OPEN_PAGE_IN_BROWSER)
    expect(starts).toHaveLength(1)
    expect(answer['isAccepted']).toBe(true)
    expect(answer['isPageConnected']).toBe(false)
  })

  it('the browser tool starts and keeps running: the relay answers without waiting for the tool to exit', async () => {
    const { client, starts } = await startRelayWith('keepsRunning')
    const began = Date.now()
    const answer = await answerOf(client, OPEN_PAGE_IN_BROWSER, ANSWER_WITHIN_MS)
    expect(Date.now() - began).toBeLessThan(ANSWER_WITHIN_MS)
    expect(answer['isAccepted']).toBe(true)
    expect(answer['isPageConnected']).toBe(false)
    expect(starts[0]?.isUnref).toBe(true)
  })

  it('the AI is told to call openPageInBrowser once and to call readPageUrl while waiting', () => {
    const description = String(mcpToolList().find((one) => one.name === OPEN_PAGE_IN_BROWSER)?.description)
    const third = mcpInstructions().split('\n')[2] ?? ''
    for (const text of [description, third]) {
      expect(text).toContain(`${OPEN_PAGE_IN_BROWSER} once`)
      expect(text).toMatch(/[Ww]hile you wait for the person, call readPageUrl/)
    }
  })

  it('opening the page does not enable the Agent API: readPageUrl still answers isPageConnected false', async () => {
    const { client } = await startRelayWith({ exitCode: 0 })
    await answerOf(client, OPEN_PAGE_IN_BROWSER)
    await sleep(POLL_MS * 5)
    expect((await answerOf(client, READ_PAGE_URL))['isPageConnected']).toBe(false)
  })

  it('the key never reaches the log', async () => {
    const lines: string[] = []
    const { startProcess } = fakeStarter('startError')
    const { relay, client } = await startRelay({ platform: 'linux', startProcess, log: (line: string) => lines.push(line) })
    await client.callTool(OPEN_PAGE_IN_BROWSER)
    expect(lines.join('\n')).not.toContain(keyOf(relay.pageUrl))
  })

  it('tools/list holds openPageInBrowser with an empty input, and the page AgentApi has no openPageInBrowser member', async () => {
    const { client } = await startRelayWith({ exitCode: 0 })
    const id = client.newId()
    client.send({ jsonrpc: '2.0', id, method: 'tools/list', params: {} })
    const tools = ((await client.answerTo(id))['result'] as Json)['tools'] as Json[]
    expect(tools.find((one) => one['name'] === OPEN_PAGE_IN_BROWSER)?.['inputSchema']).toEqual({ type: 'object', properties: {} })
    const api = installAgentApi({ schemaVersion: 'x' } as unknown as AgentApiWiring) as unknown as Record<string, unknown>
    expect(Object.keys(api)).not.toContain(OPEN_PAGE_IN_BROWSER)
  })

  it('an argument the AI sends does not change what opens', async () => {
    const { relay, client, starts } = await startRelayWith({ exitCode: 0 })
    await client.callTool(OPEN_PAGE_IN_BROWSER, { url: 'https://example.com/' })
    expect(starts[0]?.args).toEqual([relay.pageUrl])
  })

  it('the instructions and the tool description name openPageInBrowser', () => {
    expect(mcpInstructions()).toContain(OPEN_PAGE_IN_BROWSER)
    expect(mcpToolList().some((one) => one.name === OPEN_PAGE_IN_BROWSER)).toBe(true)
  })

  it('Windows without SystemRoot: the answer is browserNotOpened and no program starts', async () => {
    const saved = process.env['SystemRoot']
    delete process.env['SystemRoot']
    try {
      const { client, starts } = await startRelayWith({ exitCode: 0 }, 'win32')
      expect(refusalOf(await client.callTool(OPEN_PAGE_IN_BROWSER))?.['reason']).toBe(BROWSER_NOT_OPENED)
      expect(starts).toHaveLength(0)
    } finally {
      if (saved !== undefined) process.env['SystemRoot'] = saved
    }
  })
})
