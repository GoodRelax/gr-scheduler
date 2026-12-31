// File: cr-916-grs-relay-reconnects-within-a-minute-and-names-the-ai.contract.test: CR-916: GoodRelax Scheduler Relay decides a reconnect within a minute and names the AI on both sides (AG-12 (2) (3), RS-106, RS-107).

import { createHash, randomBytes } from 'node:crypto'
import { connect, type Socket } from 'node:net'
import { PassThrough } from 'node:stream'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { localIsoTimeOf, startMcpRelay, type McpRelay, type McpRelayOptions } from '../../src/framework/mcp-relay-server/mcp-relay-server'
import {
  relayDialogOf,
  relayLinkSlotOf,
  relayPageAdmittedOf,
  type RelayLinkEvent,
} from '../../src/framework/single-html-shell/agent-api-relay-link'
import {
  emptyAgentApiValues,
  stepAgentApiValues,
  type AgentApiValues,
  type AgentApiValuesEffect,
  type AgentApiValuesEvent,
} from '../../src/use-case/advance-screen-session/agent-api-values'
import { dismissKeyOf, notificationsFromSession } from '../../src/adapter/screen-renderer/notifications'
import { emptyNotificationValues, stepNotificationValues, type NotificationValues, type StandingNotification } from '../../src/use-case/advance-screen-session/notification-values'
import displayWords from '../../src/adapter/screen-renderer/display-words.json'
import { RELAY_PAGE_VERSIONS } from './relay-page-versions'

type Json = Record<string, unknown>

const WAIT_MS = 2000
const POLL_MS = 10
const WEBSOCKET_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'
const CALLER = 'claude-ai'
const CLOSE_GOING_AWAY = 1001
const CLOSE_REFUSED = 1008
// Why: short stand-ins for the 15 s ping and the 5 s wait (design-mcp-relay.md 5), so the cases run in a moment.
const LIVENESS_MS = 80
const PROBE_MS = 150
const RECONNECTED_AT = new Date(2026, 11, 26, 5, 0, 12)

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
  private nextId = 1
  private held = ''

  constructor() {
    this.output.on('data', (chunk: Buffer) => {
      this.held += chunk.toString('utf8')
      for (let at = this.held.indexOf('\n'); at >= 0; at = this.held.indexOf('\n')) {
        this.messages.push(JSON.parse(this.held.slice(0, at)) as Json)
        this.held = this.held.slice(at + 1)
      }
    })
  }

  async request(method: string, params: Json): Promise<Json> {
    const id = this.nextId++
    this.input.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`)
    return until(() => this.messages.find((one) => one['id'] === id), `the answer to ${method}`)
  }

  async callTool(name: string): Promise<{ readonly content: readonly Json[]; readonly structuredContent?: Json }> {
    const answer = await this.request('tools/call', { name })
    return answer['result'] as { readonly content: readonly Json[]; readonly structuredContent?: Json }
  }
}

// Why: a page end over a raw socket; a browser answers a ping itself, and isSilent stands for a browser that vanished.
class PageEnd {
  readonly texts: Json[] = []
  closeCode: number | null = null
  isClosed = false
  isSilent = false
  private frames = Buffer.alloc(0)

  constructor(readonly socket: Socket) {
    socket.on('close', () => void (this.isClosed = true))
    socket.on('error', () => void (this.isClosed = true))
  }

  feed(bytes: Buffer): void {
    this.frames = Buffer.concat([this.frames, bytes])
    while (this.frames.length >= 2) {
      const opcode = this.frames[0]! & 0x0f
      const short = this.frames[1]! & 0x7f
      const head = short === 126 ? 4 : short === 127 ? 10 : 2
      const length = short === 126 ? this.frames.readUInt16BE(2) : short === 127 ? Number(this.frames.readBigUInt64BE(2)) : short
      if (this.frames.length < head + length) return
      const payload = this.frames.subarray(head, head + length)
      this.frames = this.frames.subarray(head + length)
      if (opcode === 0x1) this.answer(JSON.parse(payload.toString('utf8')) as Json)
      if (opcode === 0x8 && this.closeCode === null) this.closeCode = payload.readUInt16BE(0)
      if (opcode === 0x9 && !this.isSilent) this.frame(0xa, Buffer.from(payload))
    }
  }

  private answer(message: Json): void {
    this.texts.push(message)
    if (this.isSilent || message['id'] === undefined) return
    this.send({ jsonrpc: '2.0', id: message['id'], result: { isAccepted: true, stamp: 'stamp-1' } })
  }

  frame(opcode: number, payload: Buffer): void {
    if (this.socket.destroyed) return
    const mask = randomBytes(4)
    const head = payload.length < 126 ? Buffer.from([0x80 | opcode, 0x80 | payload.length]) : Buffer.from([0x80 | opcode, 0x80 | 126, payload.length >> 8, payload.length & 0xff])
    this.socket.write(Buffer.concat([head, mask, Buffer.from(payload.map((byte, at) => byte ^ mask[at % 4]!))]))
  }

  send(message: Json): void {
    this.frame(0x1, Buffer.from(JSON.stringify(message), 'utf8'))
  }

  admissions(): Json[] {
    return this.texts.filter((one) => one['method'] === 'relayPageAdmitted')
  }
}

const sockets: Socket[] = []
const relays: McpRelay[] = []

afterEach(async () => {
  vi.useRealTimers()
  for (const socket of sockets.splice(0)) socket.destroy()
  for (const relay of relays.splice(0)) await relay.close()
})

async function relayWith(options: Partial<McpRelayOptions> = {}): Promise<{ relay: McpRelay; client: StdioClient; log: string[] }> {
  const client = new StdioClient()
  const log: string[] = []
  const relay = await startMcpRelay({
    input: client.input,
    output: client.output,
    log: (line) => void log.push(line),
    pageHtml: new Uint8Array(Buffer.from('<!doctype html><title>t</title>', 'utf8')),
    documentSchema: '{"title":"test schema"}',
    commandsSchema: '{"title":"test commands schema"}',
    pageLivenessIntervalMs: LIVENESS_MS,
    heldPageProbeMs: PROBE_MS,
    now: () => RECONNECTED_AT,
    ...options,
  })
  relays.push(relay)
  return { relay, client, log }
}

function openPage(relay: McpRelay): Promise<PageEnd> {
  return new Promise((resolve, reject) => {
    const socket = connect(relay.port, '127.0.0.1')
    sockets.push(socket)
    const key = randomBytes(16).toString('base64')
    let held = Buffer.alloc(0)
    const onData = (chunk: Buffer): void => {
      held = Buffer.concat([held, chunk])
      const end = held.indexOf('\r\n\r\n')
      if (end < 0) return
      socket.off('data', onData)
      const accept = createHash('sha1').update(key + WEBSOCKET_GUID).digest('base64')
      if (!held.subarray(0, end).toString('latin1').includes(accept)) {
        reject(new Error('the relay did not upgrade'))
        return
      }
      const page = new PageEnd(socket)
      socket.on('data', (bytes: Buffer) => page.feed(bytes))
      page.feed(held.subarray(end + 4))
      page.send({ jsonrpc: '2.0', method: 'relayKeyPresented', params: { key: relay.pageUrl.slice(relay.pageUrl.indexOf('#') + 1), ...RELAY_PAGE_VERSIONS } })
      resolve(page)
    }
    socket.on('data', onData)
    socket.on('error', reject)
    socket.write(
      `GET / HTTP/1.1\r\nHost: 127.0.0.1:${String(relay.port)}\r\nOrigin: http://127.0.0.1:${String(relay.port)}\r\n` +
        `Upgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n\r\n`,
    )
  })
}

async function admittedPage(relay: McpRelay): Promise<PageEnd> {
  const page = await openPage(relay)
  await until(() => (page.admissions().length > 0 ? true : undefined), 'the admission')
  return page
}

const textsOf = (result: { readonly content: readonly Json[] }): string[] => result.content.map((one) => String(one['text']))
const reconnectNotesOf = (result: { readonly content: readonly Json[] }): string[] =>
  textsOf(result).filter((text) => text.startsWith('The GRS page reconnected to GoodRelax Scheduler Relay'))

// Spec: AG-12, ED-2, RS-106
describe('Feature: GoodRelax Scheduler Relay の再接続を 1 分で決め、両側で告げる -- GoodRelax Scheduler Relay の側（CR-916）', () => {
  it('Scenario: 切れた後の繋ぎ直しで繋がる -- 受け入れの文が名 "claude-ai" を運び、次の道具の答えに鍵の無い注を 1 度だけ添える', async () => {
    const { relay, client } = await relayWith()
    await client.request('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: CALLER, version: '1' } })
    const first = await admittedPage(relay)
    expect(first.admissions()[0]?.['params']).toMatchObject({ callerName: CALLER })
    expect(reconnectNotesOf(await client.callTool('readPageUrl')), 'the first admission is no reconnect').toEqual([])
    first.socket.destroy()
    await sleep(50)
    const second = await admittedPage(relay)
    expect(second.admissions()[0]?.['params']).toMatchObject({ callerName: CALLER })
    const address = `http://127.0.0.1:${String(relay.port)}/`
    const noted = reconnectNotesOf(await client.callTool('readPageUrl'))
    expect(noted).toEqual([`The GRS page reconnected to GoodRelax Scheduler Relay at ${localIsoTimeOf(RECONNECTED_AT)}. Tell the person: "GRS reconnected to ${address}."`])
    const key = relay.pageUrl.slice(relay.pageUrl.indexOf('#') + 1)
    expect(noted[0]).not.toContain(key)
    expect(noted[0]).not.toContain('#')
    expect(reconnectNotesOf(await client.callTool('readPageUrl')), 'the note is added once').toEqual([])
  })

  it('the note rides on the first tool answer whatever the tool, a page call included, and not on the next', async () => {
    const { relay, client } = await relayWith()
    ;(await admittedPage(relay)).socket.destroy()
    await sleep(50)
    await admittedPage(relay)
    expect(reconnectNotesOf(await client.callTool('readStamp'))).toHaveLength(1)
    expect(reconnectNotesOf(await client.callTool('readStamp'))).toEqual([])
  })

  it('a reconnect before the note is told replaces the time and still adds one note', async () => {
    let at = new Date(2026, 11, 26, 5, 0, 12)
    const { relay, client } = await relayWith({ now: () => at })
    ;(await admittedPage(relay)).socket.destroy()
    await sleep(50)
    ;(await admittedPage(relay)).socket.destroy()
    at = new Date(2026, 11, 26, 5, 1, 30)
    await sleep(50)
    await admittedPage(relay)
    const noted = reconnectNotesOf(await client.callTool('readPageUrl'))
    expect(noted).toHaveLength(1)
    expect(noted[0]).toContain(localIsoTimeOf(at))
  })

  it('a relay with no caller name writes no callerName key in the admission', async () => {
    const { relay } = await relayWith()
    const page = await admittedPage(relay)
    expect(Object.keys(page.admissions()[0]?.['params'] as Json)).not.toContain('callerName')
  })

  it('Scenario: ブラウザーが黙って消えた後に開き直したページが繋がる（DFC-3342） -- ページ A に ping を送り、答えが無いので A を外して B を受け入れる', async () => {
    const { relay, client } = await relayWith({ pageLivenessIntervalMs: 60_000 })
    const pageA = await admittedPage(relay)
    pageA.isSilent = true
    const pageB = await openPage(relay)
    await sleep(PROBE_MS / 3)
    expect(pageB.admissions(), 'B waits for the probe').toEqual([])
    await until(() => (pageB.admissions().length > 0 ? true : undefined), 'B to be taken')
    expect(pageA.closeCode).toBe(CLOSE_GOING_AWAY)
    expect(pageB.closeCode).toBeNull()
    const answer = await client.callTool('readPageUrl')
    expect(answer.structuredContent).toMatchObject({ isPageConnected: true })
  })

  it('Scenario: 2 つ目のタブは今どおり断る -- タブ 1 のブラウザーが ping に答えるので、タブ 2 を 1008 で断る', async () => {
    const { relay } = await relayWith({ pageLivenessIntervalMs: 60_000, heldPageProbeMs: 1000 })
    const tab1 = await admittedPage(relay)
    const started = Date.now()
    const tab2 = await openPage(relay)
    await until(() => (tab2.closeCode !== null ? true : undefined), 'tab 2 to be refused')
    expect(tab2.closeCode).toBe(CLOSE_REFUSED)
    expect(Date.now() - started, 'the answer of tab 1 decides at once, not at the end of the wait').toBeLessThan(900)
    expect(tab2.admissions()).toEqual([])
    expect(tab1.closeCode).toBeNull()
    expect(tab1.isClosed).toBe(false)
  })

  it('AG-12 (3): a connected page that answers no ping twice in a row is let go with 1001; one that answers stays', async () => {
    const { relay, client } = await relayWith()
    const live = await admittedPage(relay)
    await sleep(LIVENESS_MS * 4)
    expect(live.closeCode).toBeNull()
    expect((await client.callTool('readPageUrl')).structuredContent).toMatchObject({ isPageConnected: true })
    live.isSilent = true
    await until(() => (live.closeCode !== null ? true : undefined), 'the silent page to be let go', LIVENESS_MS * 6)
    expect(live.closeCode).toBe(CLOSE_GOING_AWAY)
    expect((await client.callTool('readPageUrl')).structuredContent).toMatchObject({ isPageConnected: false })
  })

  it('AG-12 (3): one unanswered ping is not enough -- the page goes only after the second', async () => {
    const { relay } = await relayWith({ pageLivenessIntervalMs: 200 })
    const page = await admittedPage(relay)
    page.isSilent = true
    await sleep(200 * 2 + 60)
    expect(page.closeCode, 'two ticks: the first ping sent, one miss counted').toBeNull()
    await until(() => (page.closeCode !== null ? true : undefined), 'the page to be let go', 1000)
  })

  it('design 3.1: the time is the wall clock of the relay PC with its offset', () => {
    expect(localIsoTimeOf(RECONNECTED_AT)).toMatch(/^2026-12-26T05:00:12[+-][0-9]{2}:[0-9]{2}$/)
  })
})

type Loose = Record<string, unknown>

function runLink(events: readonly AgentApiValuesEvent[], start: AgentApiValues = emptyAgentApiValues): { values: AgentApiValues; effects: AgentApiValuesEffect[] } {
  let values = start
  const effects: AgentApiValuesEffect[] = []
  for (const event of events) {
    const step = stepAgentApiValues(values, event)
    values = step.state
    effects.push(...step.effects)
  }
  return { values, effects }
}

const OPEN_ASKED: AgentApiValuesEvent = { type: 'relayLinkOpenAsked', isAimedByDialog: false }
const OPENED: AgentApiValuesEvent = { type: 'relayLinkOpened' }
const ADMITTED: AgentApiValuesEvent = { type: 'relayLinkAdmitted' }
const DROPPED: AgentApiValuesEvent = { type: 'relayLinkClosed', isRefusedByRelay: false, isRefusedForVersion: false, isRefusedForPageVersion: false }
const WAITED: AgentApiValuesEvent = { type: 'relayRetryDelayPassed' }
const notificationsIn = (effects: readonly AgentApiValuesEffect[]): unknown[] => effects.filter((one) => one.type === 'raiseNotification').map((one) => (one as Loose)['reason'])
const waitsIn = (effects: readonly AgentApiValuesEffect[]): unknown[] => effects.filter((one) => one.type === 'startRelayRetryTimer').map((one) => (one as Loose)['delayMs'])

// Spec: AG-12, RS-90, RS-106
describe('Feature: GoodRelax Scheduler Relay の再接続を 1 分で決め、両側で告げる -- ページの側（CR-916）', () => {
  const admitted = runLink([OPEN_ASKED, OPENED, ADMITTED]).values

  it('Scenario: 切れた後の繋ぎ直しで繋がる -- 15 秒後に 1 回目を試み、受け入れられると RS-106 を告げ、RS-90 を告げない', () => {
    const run = runLink([DROPPED, WAITED, OPENED, ADMITTED], admitted)
    expect(waitsIn(run.effects)).toEqual([15_000])
    expect(notificationsIn(run.effects)).toEqual(['RS-106'])
    expect(run.values.currentAgentApiRelayLinkState).toEqual({ kind: 'admitted' })
  })

  it('Scenario: 4 回とも繋がらない -- 15 秒・30 秒・45 秒・60 秒に試み、60 秒の試みの後に RS-90 を告げ、5 回目を試みない', () => {
    const fail = [WAITED, DROPPED]
    const run = runLink([DROPPED, ...fail, ...fail, ...fail, ...fail], admitted)
    const waits = waitsIn(run.effects) as number[]
    expect(waits.map((_, at) => waits.slice(0, at + 1).reduce((sum, one) => sum + one, 0))).toEqual([15_000, 30_000, 45_000, 60_000])
    expect(run.effects.filter((one) => one.type === 'openRelaySocket')).toHaveLength(4)
    expect(notificationsIn(run.effects)).toEqual(['RS-90'])
    expect(runLink([WAITED, OPENED, ADMITTED], run.values).effects, 'no fifth try').toEqual([])
  })

  it('the first try the person pressed is admitted without RS-106 (only a reconnect tells it)', () => {
    expect(notificationsIn(runLink([OPEN_ASKED, OPENED, ADMITTED]).effects)).toEqual([])
  })

  it('the page reads callerName off relayPageAdmitted; a missing or blank name reads as none', () => {
    const word = (params: Json): string => JSON.stringify({ jsonrpc: '2.0', method: 'relayPageAdmitted', params })
    expect(relayPageAdmittedOf(word({ callerName: CALLER }))?.callerName).toBe(CALLER)
    expect(relayPageAdmittedOf(word({}))?.callerName).toBeNull()
    expect(relayPageAdmittedOf(word({ callerName: '  ' }))?.callerName).toBeNull()
  })
})

interface LoopStage {
  readonly members: ReturnType<typeof relayDialogOf>['loopMembers']
  readonly connection: ReturnType<typeof relayDialogOf>
  readonly raised: string[]
}

// Why: the session here is the Agent API region alone, which is all relayDialogOf reads of it.
function loopStage(): LoopStage {
  let agentApi: AgentApiValues = emptyAgentApiValues
  const raised: string[] = []
  const parts = {
    readSession: () => ({ agentApi }),
    sendToSession: (event: RelayLinkEvent) => {
      const step = stepAgentApiValues(agentApi, event as AgentApiValuesEvent)
      agentApi = step.state
      for (const effect of step.effects) if (effect.type === 'raiseNotification') raised.push(effect.reason)
    },
    ask: () => undefined,
    raiseNotification: (reason: string) => void raised.push(reason),
    screen: undefined,
  }
  const connection = relayDialogOf(parts as never, relayLinkSlotOf())
  return { members: connection.loopMembers, connection, raised }
}

// Spec: AG-12, RS-105, RS-107
describe('Scenario: 起動時に押さずに繋がる（BGQA84 の問 2） -- 初めの試みを取次が受け入れると RS-107 を告げる', () => {
  it('a startup enabling whose first try is admitted tells RS-107 once, with the caller name held', () => {
    const stage = loopStage()
    stage.members.expectStartupRelayAdmission()
    stage.members.sendRelayLinkEvent(OPEN_ASKED as RelayLinkEvent)
    stage.members.sendRelayLinkEvent(OPENED as RelayLinkEvent)
    stage.members.holdRelayCallerName(CALLER)
    stage.members.sendRelayLinkEvent(ADMITTED as RelayLinkEvent)
    expect(stage.raised).toEqual(['RS-107'])
    expect(stage.connection.readRelayCallerName()).toBe(CALLER)
    stage.members.sendRelayLinkEvent(DROPPED as RelayLinkEvent)
    stage.members.sendRelayLinkEvent(WAITED as RelayLinkEvent)
    stage.members.sendRelayLinkEvent(OPENED as RelayLinkEvent)
    stage.members.sendRelayLinkEvent(ADMITTED as RelayLinkEvent)
    expect(stage.raised, 'a later reconnect tells RS-106, not RS-107 again').toEqual(['RS-107', 'RS-106'])
  })

  it('a pressed enabling tells neither RS-107 nor RS-106 on its first admission', () => {
    const stage = loopStage()
    for (const event of [OPEN_ASKED, OPENED, ADMITTED]) stage.members.sendRelayLinkEvent(event as RelayLinkEvent)
    expect(stage.raised).toEqual([])
  })

  it('a startup first try that opens and drops before admission ends the wait: the retry that connects tells RS-106 only', () => {
    const stage = loopStage()
    stage.members.expectStartupRelayAdmission()
    for (const event of [OPEN_ASKED, OPENED, DROPPED, WAITED, OPENED, ADMITTED]) stage.members.sendRelayLinkEvent(event as RelayLinkEvent)
    expect(stage.raised).toEqual(['RS-106'])
  })
})

const LANGUAGE_OF = { ja: 'ja', en: 'en' } as const

function shownText(reason: string, callerName: string | null, language: 'ja' | 'en', affectedCount: number | null = null): { text: string; count: number | null } {
  const session = { screen: { screenLanguage: LANGUAGE_OF[language] } }
  const readings = { notifications: [{ manner: 'NT-5', reason, affectedCount, ...(callerName === null ? {} : { callerName }) }] }
  const [notification] = notificationsFromSession(session as never, readings as never)
  return { text: notification?.text ?? '', count: notification?.affectedCount ?? null }
}

// Spec: RS-106, RS-107, AG-12
describe('RS-106 / RS-107 words: {name} takes the caller name, or the dictionary word for a caller with no name (BGQA84 Q1)', () => {
  const unnamed = displayWords.defaultNames.find((one) => one.use === 'caller')?.text

  it('the dictionary holds the owner words AI and An AI for a caller with no name', () => {
    expect(unnamed).toEqual({ ja: 'AI', en: 'An AI' })
  })

  it.each([
    ['RS-106', CALLER, 'ja', 'claude-ai がこの GRS に再接続しました'],
    ['RS-106', CALLER, 'en', 'claude-ai reconnected to this GRS.'],
    ['RS-106', null, 'ja', 'AI がこの GRS に再接続しました'],
    ['RS-106', null, 'en', 'An AI reconnected to this GRS.'],
    ['RS-107', CALLER, 'ja', 'claude-ai がこの GRS に接続しました'],
    ['RS-107', null, 'en', 'An AI connected to this GRS.'],
  ] as const)('%s with %s in %s reads "%s"', (reason, callerName, language, text) => {
    expect(shownText(reason, callerName, language).text).toBe(text)
  })

  it('a gathered RS-106 keeps its words and shows its count (NT-3)', () => {
    expect(shownText('RS-106', CALLER, 'ja', 2)).toEqual({ text: 'claude-ai がこの GRS に再接続しました', count: 2 })
  })
})

/** @purity pure */
function standingAfter(...steps: readonly ({ readonly reason: string; readonly callerName: string | null; readonly isDismissed?: boolean })[]): readonly StandingNotification[] {
  let values: NotificationValues = emptyNotificationValues
  for (const one of steps) {
    const event = one.isDismissed === true
      ? { type: 'notificationDismissPressed' as const, reason: one.reason, callerName: one.callerName }
      : { type: 'notificationRaised' as const, reason: one.reason, affectedCount: null, callerName: one.callerName, fieldName: null, characterLimit: null }
    values = stepNotificationValues(values, event).state
  }
  return values.currentNotificationDisplayState.kind === 'shown' ? values.currentNotificationDisplayState.standing : []
}

// Spec: AG-12, NT-3, T-286
describe('AG-12 (2): a raised RS-106 / RS-107 keeps the caller name it was raised under (CR-916, PR 173 Q4)', () => {
  it('another reconnect under the same name gathers into the standing card and counts 2 (NT-3)', () => {
    expect(standingAfter({ reason: 'RS-106', callerName: CALLER }, { reason: 'RS-106', callerName: CALLER })).toEqual([
      { reason: 'RS-106', affectedCount: 2, callerName: CALLER },
    ])
  })

  it('a reconnect under another name stands a new card and leaves the first card and its name as they were', () => {
    expect(standingAfter({ reason: 'RS-106', callerName: CALLER }, { reason: 'RS-106', callerName: 'other-ai' })).toEqual([
      { reason: 'RS-106', affectedCount: null, callerName: CALLER },
      { reason: 'RS-106', affectedCount: null, callerName: 'other-ai' },
    ])
  })

  it('a caller with no name stands apart from a named one', () => {
    expect(standingAfter({ reason: 'RS-106', callerName: CALLER }, { reason: 'RS-106', callerName: null })).toHaveLength(2)
  })

  it('pressing OK on one card takes that pair of reason and name away and leaves the other card', () => {
    const left = standingAfter(
      { reason: 'RS-106', callerName: CALLER },
      { reason: 'RS-106', callerName: 'other-ai' },
      { reason: 'RS-106', callerName: CALLER, isDismissed: true },
    )
    expect(left).toEqual([{ reason: 'RS-106', affectedCount: null, callerName: 'other-ai' }])
  })

  it('the two cards are drawn with two names and two dismiss keys', () => {
    const session = { screen: { screenLanguage: 'ja' } }
    const notifications = [
      { manner: 'NT-5', reason: 'RS-106', affectedCount: null, callerName: CALLER },
      { manner: 'NT-5', reason: 'RS-106', affectedCount: null, callerName: 'other-ai' },
    ]
    const shown = notificationsFromSession(session as never, { notifications } as never)
    expect(shown.map((one) => one.text)).toEqual(['claude-ai がこの GRS に再接続しました', 'other-ai がこの GRS に再接続しました'])
    expect(new Set(notifications.map((one) => dismissKeyOf(one))).size).toBe(2)
  })
})
