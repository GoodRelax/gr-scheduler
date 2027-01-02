// File: cr-954-the-relay-names-the-tool-in-its-refusals.contract.test: CR-954 spec-only tests: every refusal GoodRelax Scheduler Relay makes itself names the called tool in member (AV-3, SCN-482), over MCP stdio.

import { createHash, randomBytes } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { connect, type Socket } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'

import { afterEach, describe, expect, it } from 'vitest'

import { readRepoFile } from '../spec-files'

import { startMcpRelay, type McpRelay, type McpRelayOptions } from '../../src/framework/mcp-relay-server/mcp-relay-server'
import { RELAY_PAGE_VERSIONS } from './relay-page-versions'

type Json = Record<string, unknown>

const WAIT_MS = 2000
const POLL_MS = 20
const DEADLINE_MS = 100
const WEBSOCKET_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'
const PAGE_HTML = new Uint8Array(Buffer.from('<!doctype html><title>t</title>\n', 'utf8'))
const DOCUMENT_SCHEMA = readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'grs-document.schema.json'), 'utf8')
const COMMANDS_SCHEMA = '{"title":"test commands schema"}'
const SHORT_FRAME_LIMIT = 126

/** @purity non-pure */
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

/** @purity non-pure */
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
  private readonly messages: Json[] = []
  private nextId = 1
  private held = ''

  /** @purity non-pure */
  constructor() {
    this.output.on('data', (chunk: Buffer) => {
      this.held += chunk.toString('utf8')
      for (let at = this.held.indexOf('\n'); at >= 0; at = this.held.indexOf('\n')) {
        this.messages.push(JSON.parse(this.held.slice(0, at)) as Json)
        this.held = this.held.slice(at + 1)
      }
    })
  }

  /** @purity non-pure */
  async callTool(name: string, args?: Json): Promise<Json> {
    const id = this.nextId++
    const params = args === undefined ? { name } : { name, arguments: args }
    this.input.write(`${JSON.stringify({ jsonrpc: '2.0', id, method: 'tools/call', params })}\n`)
    const answer = await until(() => this.messages.find((one) => one['id'] === id), `the answer to ${name}`)
    if (answer['result'] === undefined) throw new Error(`tools/call ${name} answered ${JSON.stringify(answer)}`)
    return answer['result'] as Json
  }
}

/** @purity pure */
function textFrameOf(message: Json): Buffer {
  const body = Buffer.from(JSON.stringify(message), 'utf8')
  const length = body.length
  const head = length < SHORT_FRAME_LIMIT
    ? Buffer.from([0x81, 0x80 | length])
    : Buffer.from([0x81, 0x80 | SHORT_FRAME_LIMIT, length >> 8, length & 0xff])
  // Why: a client frame carries a mask; an all-zero mask leaves the body as written.
  return Buffer.concat([head, Buffer.alloc(4), body])
}

const sockets: Socket[] = []
const relays: McpRelay[] = []
const clients: StdioClient[] = []
const folders: string[] = []

afterEach(async () => {
  for (const socket of sockets.splice(0)) socket.destroy()
  for (const relay of relays.splice(0)) await Promise.race([relay.close(), sleep(WAIT_MS)])
  for (const client of clients.splice(0)) client.input.end()
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true })
})

/** @purity non-pure */
function temporaryFolder(): string {
  const folder = mkdtempSync(join(tmpdir(), 'grs-cr954-'))
  folders.push(folder)
  return folder
}

/** @purity non-pure */
async function startRelay(options: Partial<McpRelayOptions> = {}): Promise<{ relay: McpRelay; client: StdioClient }> {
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
  })
  relays.push(relay)
  return { relay, client }
}

// Why: the fake page answers every call but one for readDocument, which it leaves unanswered for the deadline case.
/** @purity non-pure */
async function connectPage(relay: McpRelay, client: StdioClient): Promise<void> {
  const socket = connect(relay.port, '127.0.0.1')
  sockets.push(socket)
  const key = randomBytes(16).toString('base64')
  let held = Buffer.alloc(0)
  let isUpgraded = false
  socket.on('error', () => undefined)
  socket.on('data', (chunk: Buffer) => {
    held = Buffer.concat([held, chunk])
    if (!isUpgraded) {
      const end = held.indexOf('\r\n\r\n')
      if (end < 0) return
      const accept = createHash('sha1').update(key + WEBSOCKET_GUID).digest('base64')
      if (!held.toString('latin1').includes(accept)) throw new Error('the upgrade was refused')
      held = held.subarray(end + 4)
      isUpgraded = true
      const pageKey = relay.pageUrl.slice(relay.pageUrl.indexOf('#') + 1)
      socket.write(textFrameOf({ jsonrpc: '2.0', method: 'relayKeyPresented', params: { key: pageKey, ...RELAY_PAGE_VERSIONS } }))
    }
    for (;;) {
      if (held.length < 2) return
      let length = (held[1] ?? 0) & 0x7f
      let at = 2
      if (length === SHORT_FRAME_LIMIT) {
        if (held.length < 4) return
        length = held.readUInt16BE(2)
        at = 4
      }
      if (held.length < at + length) return
      const opcode = (held[0] ?? 0) & 0x0f
      const text = held.subarray(at, at + length).toString('utf8')
      held = held.subarray(at + length)
      if (opcode !== 0x1) continue
      const message = JSON.parse(text) as Json
      if (typeof message['method'] !== 'string' || message['id'] === undefined) continue
      if (message['method'] === 'readDocument') continue
      const result = message['method'] === 'pageAgentApiVersion' ? '1.0-fake' : { isAccepted: true, exportedContent: '{}' }
      socket.write(textFrameOf({ jsonrpc: '2.0', id: message['id'], result }))
    }
  })
  socket.write(
    [
      'GET / HTTP/1.1',
      `Host: 127.0.0.1:${String(relay.port)}`,
      `Origin: http://127.0.0.1:${String(relay.port)}`,
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Key: ${key}`,
      'Sec-WebSocket-Version: 13',
      '',
      '',
    ].join('\r\n'),
  )
  const deadline = Date.now() + WAIT_MS
  for (;;) {
    if (refusalOf(await client.callTool('pageAgentApiVersion'))?.['reason'] !== 'pageNotConnected') return
    if (Date.now() > deadline) throw new Error('the relay never took the page')
    await sleep(POLL_MS)
  }
}

/** @purity pure */
function refusalOf(result: Json): Json | undefined {
  return (result['structuredContent'] as { refusal?: Json } | undefined)?.refusal
}

/** @purity pure */
function expectRefusalNaming(result: Json, member: string, reason: string): void {
  const structured = result['structuredContent'] as Json
  expect(structured['isAccepted']).toBe(false)
  expect(refusalOf(result)).toMatchObject({ refusedBy: 'relay', member, reason })
  expect(refusalOf(result)?.['member']).not.toBe('')
}

describe('SCN-482 the relay refuses with no page connected', () => {
  it('SCN-482 applyCommands with no page is refused pageNotConnected, and member is applyCommands', async () => {
    const { client } = await startRelay()
    expectRefusalNaming(await client.callTool('applyCommands', {}), 'applyCommands', 'pageNotConnected')
  })

  it.each([['readStamp'], ['readDocument'], ['exportJson'], ['watchChanges']])(
    'AV-3: %s with no page is refused pageNotConnected under its own name',
    async (tool) => {
      const { client } = await startRelay()
      expectRefusalNaming(await client.callTool(tool), tool, 'pageNotConnected')
    },
  )
})

describe('AV-3: each other refusal the relay makes names the called tool', () => {
  it.each([
    ['readHowToConvertScheduleToGrsJson', { noSuchArgument: 1 }],
    ['readSchema', { part: 'other' }],
    ['readSchema', {}],
    ['readSchema', { part: 'document', defs: 'Task' }],
    ['readSchema', { part: 'document', returnsWholeSchema: 'yes' }],
    ['readSchema', { part: 'document', requestedGrsJsonVersion: 'x' }],
  ])('AV-3: %s with %j is refused malformedRequest under its own name', async (tool, args) => {
    const { client } = await startRelay()
    expectRefusalNaming(await client.callTool(tool, args), tool, 'malformedRequest')
  })

  it.each([
    ['99.0.0', 'grsJsonVersionTooNew'],
    ['1.0.0', 'grsJsonVersionTooOld'],
  ])('AV-3: readSchema for version %s is refused %s under its own name', async (version, reason) => {
    const { client } = await startRelay()
    const result = await client.callTool('readSchema', { part: 'document', requestedGrsJsonVersion: version })
    expectRefusalNaming(result, 'readSchema', reason)
  })

  it.each([
    ['exportJson', '../plan.json'],
    ['exportMspdi', 'plan.json'],
  ])('AV-3: %s with the file name %s is refused badFileName under its own name', async (tool, fileName) => {
    const { relay, client } = await startRelay({ saveFolder: temporaryFolder() })
    await connectPage(relay, client)
    expectRefusalNaming(await client.callTool(tool, { fileName }), tool, 'badFileName')
  })

  it.each([
    ['exportJson', 'plan.json'],
    ['exportMspdi', 'plan.xml'],
  ])('AV-3: %s onto an existing %s is refused fileExists under its own name', async (tool, fileName) => {
    const saveFolder = temporaryFolder()
    writeFileSync(join(saveFolder, fileName), 'old', 'utf8')
    const { relay, client } = await startRelay({ saveFolder })
    await connectPage(relay, client)
    expectRefusalNaming(await client.callTool(tool, { fileName }), tool, 'fileExists')
  })

  it.each([
    ['exportJson', 'plan.json'],
    ['exportMspdi', 'plan.xml'],
  ])('AV-3: %s into a save folder that is a file is refused saveFolderUnavailable under its own name', async (tool, fileName) => {
    const saveFolder = join(temporaryFolder(), 'occupied')
    writeFileSync(saveFolder, 'a file', 'utf8')
    const { relay, client } = await startRelay({ saveFolder })
    await connectPage(relay, client)
    expectRefusalNaming(await client.callTool(tool, { fileName }), tool, 'saveFolderUnavailable')
  })

  it('AV-3: a file name in a sub-folder that is a file is refused saveFolderUnavailable under the tool name', async () => {
    const saveFolder = join(temporaryFolder(), 'save')
    mkdirSync(saveFolder)
    writeFileSync(join(saveFolder, 'sub'), 'a file', 'utf8')
    const { relay, client } = await startRelay({ saveFolder })
    await connectPage(relay, client)
    expectRefusalNaming(await client.callTool('exportJson', { fileName: 'sub/plan.json' }), 'exportJson', 'saveFolderUnavailable')
  })

  it('AV-3: a call the page leaves unanswered is refused relayTimedOut under its own name', async () => {
    const { relay, client } = await startRelay({ callDeadlineMs: DEADLINE_MS })
    await connectPage(relay, client)
    expectRefusalNaming(await client.callTool('readDocument'), 'readDocument', 'relayTimedOut')
  })

  it('AV-3: a browser that cannot be started is refused browserNotOpened under the tool name', async () => {
    const { client } = await startRelay({
      platform: 'linux',
      startProcess: () => {
        throw new Error('no launcher')
      },
    })
    expectRefusalNaming(await client.callTool('openPageInBrowser'), 'openPageInBrowser', 'browserNotOpened')
  })
})
