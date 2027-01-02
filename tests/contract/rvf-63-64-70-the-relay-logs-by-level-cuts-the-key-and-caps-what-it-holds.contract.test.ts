// File: rvf-63-64-70-the-relay-logs-by-level-cuts-the-key-and-caps-what-it-holds.contract.test: RVF-63/64/70 spec-only tests: startMcpRelay logs by level, never logs the key, caps held notices, and closes a too-big message with 1009.

import { createHash, randomBytes } from 'node:crypto'
import { connect, type Socket } from 'node:net'
import { PassThrough } from 'node:stream'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { startMcpRelay, type McpRelay } from '../../src/framework/mcp-relay-server/mcp-relay-server'
import { RELAY_PAGE_VERSIONS } from './relay-page-versions'

type Json = Record<string, unknown>

const WAIT_MS = 3000
const POLL_MS = 20
const WEBSOCKET_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'
const MOST_HELD = 1000
const LONGEST_MESSAGE_BYTES = 64 * 1024 * 1024
const CLOSE_TOO_BIG = 1009

const PAGE_HTML = new Uint8Array(Buffer.from('<!doctype html><html><head><title>t</title></head><body>page</body></html>\n'))
const DOCUMENT_SCHEMA = '{"$schema":"https://json-schema.org/draft/2020-12/schema","title":"test schema"}\n'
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
  readonly messages: (Json | undefined)[] = []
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
          this.messages.push(undefined)
        }
      }
    })
  }

  async callTool(name: string, args?: Json, ms: number = WAIT_MS): Promise<Json> {
    const id = this.nextId++
    const params = args === undefined ? { name } : { name, arguments: args }
    this.input.write(`${JSON.stringify({ jsonrpc: '2.0', id, method: 'tools/call', params })}\n`)
    const answer = await until(() => this.messages.find((one) => one?.['id'] === id), `the answer to ${name}`, ms)
    if (answer['result'] === undefined) throw new Error(`tools/call ${name} answered ${JSON.stringify(answer)}`)
    return answer['result'] as Json
  }
}

const isPageNotConnected = (result: Json): boolean => {
  const structured = result['structuredContent'] as { refusal?: { reason?: string } } | undefined
  return structured?.refusal?.reason === 'pageNotConnected'
}

type Answerer = (call: Json) => Json | null

class FakePage {
  readonly received: Json[] = []
  closed = false
  closeCode: number | null = null
  private frames = Buffer.alloc(0)
  private fragments: Buffer[] = []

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
      const frame = this.nextFrame()
      if (frame === null) return
      this.take(frame.opcode, frame.fin, frame.payload)
    }
  }

  private nextFrame(): { opcode: number; fin: boolean; payload: Buffer } | null {
    const bytes = this.frames
    if (bytes.length < 2) return null
    const first = bytes[0] ?? 0
    const second = bytes[1] ?? 0
    let length = second & 0x7f
    let at = 2
    if (length === 126) {
      if (bytes.length < 4) return null
      length = bytes.readUInt16BE(2)
      at = 4
    } else if (length === 127) {
      if (bytes.length < 10) return null
      length = Number(bytes.readBigUInt64BE(2))
      at = 10
    }
    const masked = (second & 0x80) !== 0
    const mask = masked ? bytes.subarray(at, at + 4) : null
    if (masked) at += 4
    if (bytes.length < at + length) return null
    const payload = Buffer.from(bytes.subarray(at, at + length))
    if (mask !== null) for (let i = 0; i < payload.length; i++) payload[i] = (payload[i] ?? 0) ^ (mask[i % 4] ?? 0)
    this.frames = bytes.subarray(at + length)
    return { opcode: first & 0x0f, fin: (first & 0x80) !== 0, payload }
  }

  private take(opcode: number, fin: boolean, payload: Buffer): void {
    if (opcode === 0x8) {
      if (payload.length >= 2) this.closeCode = payload.readUInt16BE(0)
      this.closed = true
      this.socket.end()
      return
    }
    if (opcode === 0x1 || opcode === 0x0) {
      this.fragments.push(payload)
      if (!fin) return
      const message = JSON.parse(Buffer.concat(this.fragments).toString('utf8')) as Json
      this.fragments = []
      this.received.push(message)
      if (typeof message['method'] === 'string' && message['id'] !== undefined) {
        const answer = this.answerer(message)
        if (answer !== null) this.send({ jsonrpc: '2.0', id: message['id'], ...answer })
      }
    }
  }

  sendFrame(opcode: number, payload: Buffer, fin = true): void {
    if (this.closed || this.socket.destroyed) return
    this.socket.write(Buffer.concat([frameHead(opcode, payload.length, fin), maskedBody(payload)]))
  }

  send(message: Json): void {
    this.sendFrame(0x1, Buffer.from(JSON.stringify(message), 'utf8'))
  }

  presentKey(key: string): void {
    this.send({ jsonrpc: '2.0', method: 'relayKeyPresented', params: { key, ...RELAY_PAGE_VERSIONS } })
  }

  notice(notice: unknown): void {
    this.send({ jsonrpc: '2.0', method: 'changeNoticed', params: notice })
  }

  drop(): void {
    this.closed = true
    this.socket.destroy()
  }

  async isClosedWithin(ms: number = WAIT_MS): Promise<boolean> {
    try {
      await until(() => (this.closed ? true : undefined), 'the socket to close', ms)
      return true
    } catch {
      return false
    }
  }
}

// Why: the head is built alone so a test can declare a payload longer than it ever sends.
function frameHead(opcode: number, length: number, fin: boolean): Buffer {
  const first = (fin ? 0x80 : 0x00) | opcode
  if (length < 126) return Buffer.from([first, 0x80 | length])
  if (length < 65536) return Buffer.from([first, 0x80 | 126, length >> 8, length & 0xff])
  const big = Buffer.alloc(10)
  big[0] = first
  big[1] = 0x80 | 127
  big.writeBigUInt64BE(BigInt(length), 2)
  return big
}

function maskedBody(payload: Buffer): Buffer {
  const mask = randomBytes(4)
  const body = Buffer.from(payload)
  for (let i = 0; i < body.length; i++) body[i] = (body[i] ?? 0) ^ (mask[i % 4] ?? 0)
  return Buffer.concat([mask, body])
}

const defaultAnswerer: Answerer = (call) => {
  const method = String(call['method'])
  if (method === 'pageAgentApiVersion') return { result: '1.0-fake' }
  if (method === 'watchChanges') return { result: { isEarlierWatchReplaced: false } }
  return { result: { isAccepted: true, stamp: 'stamp-1', value: { method } } }
}

const sockets: Socket[] = []

function openSocket(port: number, answerer: Answerer = defaultAnswerer): Promise<FakePage | null> {
  return new Promise((resolve) => {
    const socket = connect(port, '127.0.0.1')
    sockets.push(socket)
    const key = randomBytes(16).toString('base64')
    const lines = [
      'GET / HTTP/1.1',
      `Host: 127.0.0.1:${String(port)}`,
      `Origin: http://127.0.0.1:${String(port)}`,
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Key: ${key}`,
      'Sec-WebSocket-Version: 13',
    ]
    let held = Buffer.alloc(0)
    let settled = false
    const settle = (page: FakePage | null): void => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve(page)
    }
    const timer = setTimeout(() => {
      socket.destroy()
      settle(null)
    }, WAIT_MS)
    const onData = (chunk: Buffer): void => {
      held = Buffer.concat([held, chunk])
      const end = held.indexOf('\r\n\r\n')
      if (end < 0) return
      socket.off('data', onData)
      const head = held.subarray(0, end).toString('latin1')
      const accept = createHash('sha1').update(key + WEBSOCKET_GUID).digest('base64')
      if (!head.startsWith('HTTP/1.1 101') || !head.includes(accept)) {
        socket.destroy()
        settle(null)
        return
      }
      const page = new FakePage(socket, answerer)
      socket.on('data', (bytes: Buffer) => page.feed(bytes))
      page.feed(held.subarray(end + 4))
      settle(page)
    }
    socket.on('data', onData)
    socket.on('error', () => settle(null))
    socket.on('close', () => settle(null))
    socket.write(`${lines.join('\r\n')}\r\n\r\n`)
  })
}

let relay: McpRelay | null = null
let client = new StdioClient()
const logLines: string[] = []

const theRelay = (): McpRelay => {
  if (relay === null) throw new Error('the relay did not start')
  return relay
}

const keyOf = (pageUrl: string): string => pageUrl.slice(pageUrl.indexOf('#') + 1)

async function rawPage(answerer: Answerer = defaultAnswerer): Promise<FakePage> {
  const page = await openSocket(theRelay().port, answerer)
  if (page === null) throw new Error('the page could not open a socket')
  return page
}

async function connectPage(answerer: Answerer = defaultAnswerer): Promise<FakePage> {
  const page = await rawPage(answerer)
  page.presentKey(keyOf(theRelay().pageUrl))
  const deadline = Date.now() + WAIT_MS
  for (;;) {
    if (!isPageNotConnected(await client.callTool('pageAgentApiVersion'))) return page
    if (Date.now() > deadline) throw new Error('the relay never took the page')
    await sleep(POLL_MS)
  }
}

async function pageDropNoticed(): Promise<void> {
  const deadline = Date.now() + WAIT_MS
  for (;;) {
    if (isPageNotConnected(await client.callTool('readStamp'))) return
    if (Date.now() > deadline) throw new Error('the relay never noticed the page drop')
    await sleep(POLL_MS)
  }
}

const noticesOf = (result: Json): unknown[] =>
  ((result['structuredContent'] as { notices?: unknown[] } | undefined)?.notices ?? []) as unknown[]

const LEVEL = /^[^[]*\[(error|warn|info)\]/
const linesAt = (level: string): string[] => logLines.filter((line) => LEVEL.exec(line)?.[1] === level)

function floodNotices(page: FakePage, count: number, from: number): void {
  for (let n = from; n < from + count; n++) page.notice({ kind: 'scheduleChanged', stamp: `stamp-${String(n)}` })
}

beforeEach(async () => {
  client = new StdioClient()
  logLines.length = 0
  relay = await startMcpRelay({
    input: client.input,
    output: client.output,
    log: (line) => void logLines.push(line),
    pageHtml: PAGE_HTML,
    documentSchema: DOCUMENT_SCHEMA,
    commandsSchema: COMMANDS_SCHEMA,
  })
})

afterEach(async () => {
  for (const socket of sockets.splice(0)) socket.destroy()
  const closing = relay
  relay = null
  if (closing !== null) await Promise.race([closing.close(), sleep(WAIT_MS)])
  client.input.end()
})

// Spec: AG-12, FR-150
describe('design 3.1: each record line leads with its level', () => {
  it('RVF-63 / design 3.1: every record line leads with error, warn or info', async () => {
    const page = await connectPage()
    page.drop()
    await pageDropNoticed()
    expect(logLines.length).toBeGreaterThan(0)
    for (const line of logLines) expect(line, `a record line without a leading level: ${line}`).toMatch(LEVEL)
  })

  it('RVF-63 / design 3.1: refusing a page that presents no key is warn', async () => {
    const page = await rawPage()
    page.presentKey('')
    expect(await page.isClosedWithin()).toBe(true)
    await until(() => (linesAt('warn').length > 0 ? true : undefined), 'a warn line')
    expect(linesAt('warn').length).toBeGreaterThan(0)
  })

  it('RVF-63 / design 3.1: refusing a page whose first message is not the key is warn', async () => {
    const page = await rawPage()
    page.notice({ kind: 'scheduleChanged' })
    expect(await page.isClosedWithin()).toBe(true)
    await until(() => (linesAt('warn').length > 0 ? true : undefined), 'a warn line')
  })

  it('RVF-63 / design 3.1: refusing a page with the wrong key is warn', async () => {
    const page = await rawPage()
    page.presentKey(`${keyOf(theRelay().pageUrl)}x`)
    expect(await page.isClosedWithin()).toBe(true)
    await until(() => (linesAt('warn').length > 0 ? true : undefined), 'a warn line')
  })

  it('RVF-63 / design 3.1: a page connecting is info', async () => {
    const before = linesAt('info').length
    await connectPage()
    expect(linesAt('info').length).toBeGreaterThan(before)
  })

  it('RVF-63 / design 3.1: a page disconnecting is info', async () => {
    const page = await connectPage()
    const before = linesAt('info').length
    page.drop()
    await pageDropNoticed()
    await until(() => (linesAt('info').length > before ? true : undefined), 'an info line for the disconnect')
  })

  it('RVF-63 / AG-12 / design 3.1: a call the page could not make (an exception) is error', async () => {
    await connectPage((call) =>
      call['method'] === 'readDocument' ? { error: { code: -32603, message: 'the member threw' } } : defaultAnswerer(call),
    )
    const before = linesAt('error').length
    const result = await client.callTool('readDocument')
    expect(result['isError'], 'precondition: the failed call is not an MCP error').toBe(true)
    await until(() => (linesAt('error').length > before ? true : undefined), 'an error line for the failed call')
  })
})

// Spec: AG-12, FR-150
describe('design 4 step 1: the record carries the address with the key cut', () => {
  it('RVF-64 / design 4: the record holds http://127.0.0.1:<port>/#... with the key cut', () => {
    const { port } = theRelay()
    expect(logLines.some((line) => line.includes(`http://127.0.0.1:${String(port)}/#...`))).toBe(true)
  })

  it('RVF-64 / design 4: no record line ever holds the key -- start, refusal, connect, overflow and disconnect', async () => {
    const key = keyOf(theRelay().pageUrl)
    expect(key.length).toBeGreaterThan(0)
    const stranger = await rawPage()
    stranger.presentKey(`${key}x`)
    await stranger.isClosedWithin()
    const page = await connectPage()
    await client.callTool('watchChanges')
    floodNotices(page, MOST_HELD + 1, 0)
    await client.callTool('readStamp')
    page.drop()
    await pageDropNoticed()
    expect(logLines.length).toBeGreaterThan(0)
    for (const line of logLines) expect(line.includes(key), `a record line holds the key: ${line}`).toBe(false)
  })

  it('RVF-64 / design 4 and 5: the pageNotConnected answer carries the whole address, the key included', async () => {
    const result = await client.callTool('readStamp')
    expect(isPageNotConnected(result)).toBe(true)
    expect(JSON.stringify(result).includes(theRelay().pageUrl)).toBe(true)
  })
})

// Spec: AG-12, AG-6
describe('design 3.3: at most 1,000 change notices are held', () => {
  it('design 3.3: past 1,000 the oldest are dropped, and the newest 1,000 come back in order', async () => {
    const page = await connectPage()
    await client.callTool('watchChanges')
    floodNotices(page, MOST_HELD + 5, 0)
    await client.callTool('readStamp')
    const notices = noticesOf(await client.callTool('watchChanges'))
    expect(notices).toHaveLength(MOST_HELD)
    expect(notices[0]).toEqual({ kind: 'scheduleChanged', stamp: 'stamp-5' })
    expect(notices[MOST_HELD - 1]).toEqual({ kind: 'scheduleChanged', stamp: `stamp-${String(MOST_HELD + 4)}` })
  })

  it('design 3.3: overflowing writes ONE warn line, not one per dropped notice', async () => {
    const page = await connectPage()
    await client.callTool('watchChanges')
    const before = linesAt('warn').length
    floodNotices(page, MOST_HELD + 50, 0)
    await client.callTool('readStamp')
    expect(linesAt('warn').length - before).toBe(1)
  })

  it('design 3.3: exactly 1,000 held notices drop nothing and write no warn line', async () => {
    const page = await connectPage()
    await client.callTool('watchChanges')
    const before = linesAt('warn').length
    floodNotices(page, MOST_HELD, 0)
    await client.callTool('readStamp')
    expect(linesAt('warn').length - before).toBe(0)
    expect(noticesOf(await client.callTool('watchChanges'))).toHaveLength(MOST_HELD)
  })

  it('design 3.3: a watchChanges read ends the overflow, so a later overflow writes a new warn line', async () => {
    const page = await connectPage()
    await client.callTool('watchChanges')
    const before = linesAt('warn').length
    floodNotices(page, MOST_HELD + 1, 0)
    await client.callTool('readStamp')
    await client.callTool('watchChanges')
    floodNotices(page, MOST_HELD + 1, MOST_HELD + 1)
    await client.callTool('readStamp')
    expect(linesAt('warn').length - before).toBe(2)
  })
})

// Spec: AG-12
describe('design 5: a message over 64 MiB closes the WebSocket with 1009', () => {
  it('RVF-70 / design 5: a single frame declaring more than 64 MiB is closed with code 1009', async () => {
    const page = await connectPage()
    page.socket.write(Buffer.concat([frameHead(0x1, LONGEST_MESSAGE_BYTES + 1, true), randomBytes(4), Buffer.from('{"j')]))
    expect(await page.isClosedWithin()).toBe(true)
    expect(page.closeCode).toBe(CLOSE_TOO_BIG)
  })
})
