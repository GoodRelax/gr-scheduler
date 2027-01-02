// File: cr-922-w4-a-late-write-is-answered-and-its-resend-is-refused.contract.test: CR-922 W4: the relay answers a page that is late with a value and drops the late answer, and a resend under the same stamp is refused once the first write landed (NFR-017, IMPS-2114).

import { createHash, randomBytes } from 'node:crypto'
import { join } from 'node:path'
import { connect, type Socket } from 'node:net'
import { PassThrough } from 'node:stream'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { agentApiMembers, type AgentApiWiring } from '../../src/adapter/agent-api-endpoint/agent-api-members'
import type { AgentSnapshot } from '../../src/adapter/agent-api-endpoint/snapshot-source'
import { relayTimedOutResult } from '../../src/adapter/mcp-tool-translator/mcp-tool-translator'
import { DEFAULT_TASK_GROUP_NAME } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { NOT_STORED_LIMITS, stepCount, type EditHistory } from '../../src/entity/document-model/edit-history/edit-history'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import type { ChangeStep, DocumentCommand, SettingsLimits } from '../../src/use-case/apply-document-change/apply-document-change'
import { emptyChangeWatchers, notifyChangeWatchers } from '../../src/use-case/notify-change-watchers/notify-change-watchers'
import { startMcpRelay, type McpRelay } from '../../src/framework/mcp-relay-server/mcp-relay-server'
import { readRepoFile } from '../spec-files'
import { heldDocumentOf } from '../fixtures/grs-json-file-document'
import { RELAY_PAGE_VERSIONS } from './relay-page-versions'

type Json = Record<string, unknown>

const WAIT_MS = 2000
const POLL_MS = 20
const DEADLINE_MS = 200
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

// Why: the page answers everything except the members named in `silent`, which it never answers by itself.
function answererSilentOn(silent: readonly string[]): Answerer {
  return (call) => {
    const method = String(call['method'])
    if (silent.includes(method)) return null
    if (method === 'watchChanges') return { result: { isEarlierWatchReplaced: false } }
    if (method === 'pageAgentApiVersion') return { result: '1.0-fake' }
    return { result: { isAccepted: true, stamp: 'stamp-1', value: { method } } }
  }
}

async function connectPage({ relay, client }: Started, answerer: Answerer): Promise<FakePage> {
  const page = await openSocket(relay.port, answerer)
  page.presentKey(keyOf(relay.pageUrl))
  const deadline = Date.now() + WAIT_MS
  for (;;) {
    const result = await client.callTool('pageAgentApiVersion')
    if (reasonOf(result) !== 'pageNotConnected') return page
    if (Date.now() > deadline) throw new Error('the relay never took the page')
    await sleep(POLL_MS)
  }
}

afterEach(async () => {
  vi.restoreAllMocks()
  for (const socket of sockets.splice(0)) socket.destroy()
  for (const relay of relays.splice(0)) await Promise.race([relay.close(), sleep(WAIT_MS)])
  for (const client of clients.splice(0)) client.input.end()
})


const OPENED_STAMP = {
  scheduleDataUpdatedAt: '2026-03-04T05:06:07Z',
  documentUpdatedAt: '2026-03-04T05:06:07Z',
  lastEditedBy: { type: 'template' },
}
const HISTORY_LIMITS = {
  maxSteps: NOT_STORED_LIMITS['S-94'],
  maxTotalSizeBytes: NOT_STORED_LIMITS['S-95'] * 1024 * 1024,
}
const SETTINGS_LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }
const CHANGE_WATCHERS = emptyChangeWatchers()

type Loose = Record<string, unknown>

const TEMPLATE = heldDocumentOf(JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
)) as Loose & { readonly scheduleData: Loose }
const FIRST_UID = (TEMPLATE.scheduleData['tasks'] as readonly Loose[])[0]?.['uid'] as number

interface State {
  document: Document
  history: EditHistory<ChangeStep>
}

const startingState = (): State => ({
  document: { ...structuredClone(TEMPLATE), documentStamp: { ...OPENED_STAMP } } as unknown as Document,
  history: { done: [], undone: [] },
})

// Why: the page here is the real Agent API over a held document, so the stamp check that refuses a resend is GRS's own.
function pageApiOver(state: State): ReturnType<typeof agentApiMembers> {
  const readSnapshot = (): AgentSnapshot => ({
    defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME,
    document: state.document,
    documentAsWritten: state.document,
    selection: emptySelection(),
    frame: null,
    exportScene: null,
    isGestureInFlight: false,
    isEditingInPlace: false,
    isQuestionAsked: false,
    isDeliveringNotices: false,
    historyLimits: HISTORY_LIMITS,
    settingsLimits: SETTINGS_LIMITS,
    readAt: '2026-10-18T08:30:00Z',
    localReadAt: '2026-10-18T09:00:00',
  })
  const wiring: AgentApiWiring = {
    changeWatchers: CHANGE_WATCHERS,
    source: { readSnapshot },
    holder: {
      read: () => ({ document: state.document, history: state.history }),
      replace: (next) => {
        state.document = next.document
        state.history = next.history
      },
    },
    audience: { deliver: (document, isScheduleDataUpdated) => void notifyChangeWatchers(CHANGE_WATCHERS, { document, isScheduleDataUpdated }) },
    rasterizer: undefined,
    takeInDocument: undefined,
    shownTasks: undefined,
    readNewTaskGroupId: () => crypto.randomUUID(),
    appShell: undefined,
    writerName: 'cr-922 w4 agent',
    schemaVersion: String(TEMPLATE['grsJsonVersion']),
  }
  return agentApiMembers(wiring)
}

const rename = (name: string): DocumentCommand => ({ type: 'editTask', taskUid: FIRST_UID, set: { name } }) as unknown as DocumentCommand
const nameOfFirst = (state: State): unknown =>
  ((state.document.scheduleData.tasks as unknown as readonly Loose[]).find((one) => one['uid'] === FIRST_UID) ?? {})['name']

// Spec: NFR-017, IMPS-2114
describe('IMPS-2114: a write the page confirms after the relay gave up is not undone, and sending it again under the same stamp is refused', () => {
  it('the page: the same write under the stamp it read before the first one landed is refused as staleStamp and lands once', () => {
    const state = startingState()
    const api = pageApiOver(state)
    const stamp = structuredClone(api.readStamp())
    const first = api.applyCommands({ expectedStamp: stamp, commands: [rename('written once')] })
    expect(first.isAccepted, 'premise: the first write landed and moved the stamp').toBe(true)
    const landed = state.document
    const historyApplied = state.history

    const again = api.applyCommands({ expectedStamp: stamp, commands: [rename('written once')] })

    expect(again.isAccepted).toBe(false)
    expect((again as unknown as { refusal: Loose }).refusal['reason']).toBe('staleStamp')
    expect(state.document).toBe(landed)
    expect(state.history).toBe(historyApplied)
    expect(stepCount(state.history)).toBe(1)
    expect(nameOfFirst(state)).toBe('written once')
  })

  it('the page: the stamp the refusal hands back is the one the first write made, so a resend under it writes (the refusal is a stamp check, not a lock)', () => {
    const state = startingState()
    const api = pageApiOver(state)
    const stamp = structuredClone(api.readStamp())
    expect(api.applyCommands({ expectedStamp: stamp, commands: [rename('written once')] }).isAccepted).toBe(true)

    const resent = api.applyCommands({ expectedStamp: api.readStamp(), commands: [rename('written twice')] })

    expect(resent.isAccepted).toBe(true)
    expect(nameOfFirst(state)).toBe('written twice')
    expect(stepCount(state.history)).toBe(2)
  })

  it('the relay and the page together: a timed-out write is answered as relayTimedOut, its late answer is dropped, and the resend is refused as staleStamp with the write landed once', async () => {
    const state = startingState()
    const api = pageApiOver(state)
    const stamp = structuredClone(api.readStamp())
    const started = await startRelay({ callDeadlineMs: DEADLINE_MS })
    let applyCalls = 0
    const page = await connectPage(started, (call, fake) => {
      if (call['method'] !== 'applyCommands') return answererSilentOn([])(call, fake)
      applyCalls += 1
      const outcome = api.applyCommands(call['params'] as Parameters<typeof api.applyCommands>[0])
      // Why: the first answer is held back past the deadline, so the page confirmed the write and the relay already gave up.
      if (applyCalls === 1) {
        setTimeout(() => fake.send({ jsonrpc: '2.0', id: call['id'], result: outcome }), DEADLINE_MS + 150)
        return null
      }
      return { result: outcome }
    })
    const request = { expectedStamp: stamp, commands: [rename('written once')] }
    const id = started.client.newId()
    started.client.send({ jsonrpc: '2.0', id, method: 'tools/call', params: { name: 'applyCommands', arguments: request } })

    const first = await started.client.answerTo(id)
    expect(first['result']).toEqual(relayTimedOutResult('applyCommands', DEADLINE_MS))
    expect(nameOfFirst(state), 'premise: the page confirmed the write the relay gave up on').toBe('written once')

    await sleep(DEADLINE_MS + 400)
    expect(started.client.countOf(id), 'the late answer reached nobody').toBe(1)
    expect(page.callsOf('applyCommands'), 'the relay sent the write once and did not send it again by itself').toHaveLength(1)

    const resent = await started.client.callTool('applyCommands', request)
    expect(reasonOf(resent)).toBe('staleStamp')
    expect(page.callsOf('applyCommands')).toHaveLength(2)
    expect(stepCount(state.history), 'the write was applied once').toBe(1)
    expect(nameOfFirst(state)).toBe('written once')
  })
})
