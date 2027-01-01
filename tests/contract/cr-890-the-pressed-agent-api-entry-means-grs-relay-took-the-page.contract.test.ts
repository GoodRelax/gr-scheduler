// File: cr-890-the-pressed-agent-api-entry-means-grs-relay-took-the-page.contract.test: CR-890 / JDG-4646: the pressed Agent API entry (IC-20) means GoodRelax Scheduler Relay took the page (AG-12 (2), IMPS-1068, EN-9).

import { randomBytes } from 'node:crypto'
import { connect, type Socket } from 'node:net'
import { PassThrough } from 'node:stream'

import { afterEach, describe, expect, it } from 'vitest'

import { startMcpRelay, type McpRelay } from '../../src/framework/mcp-relay-server/mcp-relay-server'
import {
  agentApiRelayLinkOf,
  relayDialogOf,
  relayLinkSlotOf,
  type AgentApiOfCaller,
  type RelayLinkEvent,
} from '../../src/framework/single-html-shell/agent-api-relay-link'
import { appHeaderItemsFromDocument } from '../../src/adapter/screen-renderer/app-header-items'
import type { CommandItem, ScreenViewReadings } from '../../src/adapter/screen-renderer/screen-renderer'
import { PAINT, chromeScaledPx, commandEntry, entranceBorderPx } from '../../src/framework/dom-screen-surface/dom-screen-surface'
import { fillAppHeader } from '../../src/framework/dom-screen-surface/app-header-drawing'
import { SETTINGS_DEFAULTS, type DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import {
  advanceScreenSession,
  emptyScreenSession,
  type ScreenSession,
  type SessionEvent,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import type { AgentApiRelayLinkState } from '../../src/use-case/advance-screen-session/agent-api-values'
import { descendants, iconEntry, stage, styleMap, type FakeElement } from '../fixtures/fake-browser'
import { DEFAULT_DISPLAY_SCALE } from '../fixtures/display-scale'
import { settingDefaultOf } from '../fixtures/setting-default'
import { readRepoFile } from '../spec-files'
import { unbroken } from './spec-table'
import { templateDocument } from './w3-t3-frame-stage'
import { RELAY_PAGE_VERSIONS } from './relay-page-versions'

const AGENT_API_ENTRY = 'IC-20'
const PAGE_ADMITTED = 'relayPageAdmitted'
const CLOSE_REFUSED_BY_RELAY = 1008
const CLOSE_REFUSED_FOR_PAGE_VERSION = 4001
const WAIT_MS = 1500
const DOCUMENT_SCHEMA = JSON.stringify({ title: 'test schema', 'x-grsChanges': [{ grsJsonVersion: '1.0.0' }] })

const REQUIREMENTS = unbroken(readRepoFile('docs/spec/spec-ch4-15.md', 'utf8'))
const RELAY_DESIGN = unbroken(readRepoFile('docs/spec/_assets/design-mcp-relay.md', 'utf8'))
// Spec: S-647
// Why: read off the manuscript, so the case does not lean on the generated copy it checks.
const S_647_PX = Number(
  (JSON.parse(readRepoFile('docs/spec/_source/settings.json', 'utf8')) as { blocks: { rows?: { id: string; default?: { num?: string } }[] }[] }).blocks
    .flatMap((block) => block.rows ?? [])
    .find((row) => row.id === 'S-647')?.default?.num,
)

// Spec: AG-12, IMPS-1068
describe('CR-890 -- the manuscript these cases are driven by', () => {
  it.each([
    '`GRS` は、`IC-20` の押された見た目で、ページが取次に繋がっていることを示すこと',
    '`Agent API` が有効でページが取次に繋がっていない間、`GRS` は、`IC-20` を塗らずに描き',
    '`GRS` は、点の中心を、入口の枠の外形の右上の頂点から左へ点の径の半分、下へ点の径の半分だけ入れた所に置くこと',
    '`Agent API` が無効の間、`GRS` は、点を描かないこと。',
  ])('spec-ch4-15 still says: %s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })

  it('the relay design still names the word relayPageAdmitted', () => {
    expect(RELAY_DESIGN).toContain(PAGE_ADMITTED)
  })
})

const relays: McpRelay[] = []
const sockets: Socket[] = []

afterEach(async () => {
  for (const socket of sockets.splice(0)) socket.destroy()
  for (const relay of relays.splice(0)) await relay.close()
})

/** @purity non-pure */
async function startRelay(): Promise<McpRelay> {
  const relay = await startMcpRelay({
    input: new PassThrough(),
    output: new PassThrough(),
    log: () => undefined,
    pageHtml: new TextEncoder().encode('<!doctype html><title>page</title>'),
    documentSchema: DOCUMENT_SCHEMA,
    commandsSchema: '{}',
  })
  relays.push(relay)
  return relay
}

/** @purity pure */
function maskedText(text: string): Buffer {
  const payload = Buffer.from(text, 'utf8')
  const mask = randomBytes(4)
  const header = payload.length < 126 ? Buffer.from([0x81, 0x80 | payload.length]) : Buffer.from([0x81, 0x80 | 126, payload.length >> 8, payload.length & 0xff])
  const masked = Buffer.from(payload.map((byte, at) => byte ^ (mask[at % 4] ?? 0)))
  return Buffer.concat([header, mask, masked])
}

interface PageEnd {
  send(message: object): void
  // Why: every text frame and the close code the relay sent within the wait, in order.
  settled(): Promise<{ readonly texts: readonly unknown[]; readonly closeCode: number | null }>
}

/** @purity non-pure */
function pageEnd(port: number): Promise<PageEnd> {
  return new Promise((resolve, reject) => {
    const socket = connect(port, '127.0.0.1')
    sockets.push(socket)
    const texts: unknown[] = []
    let closeCode: number | null = null
    let buffered = Buffer.alloc(0)
    let isUpgraded = false
    socket.on('error', reject)
    socket.on('data', (chunk: Buffer) => {
      buffered = Buffer.concat([buffered, chunk])
      if (!isUpgraded) {
        const end = buffered.indexOf('\r\n\r\n')
        if (end < 0) return
        isUpgraded = true
        buffered = buffered.subarray(end + 4)
        resolve({
          send: (message) => socket.write(maskedText(JSON.stringify(message))),
          settled: () => new Promise((settle) => setTimeout(() => settle({ texts, closeCode }), WAIT_MS)),
        })
      }
      // Why: the relay's frames are unmasked and short here: one byte of opcode, one of length (or 126 and two).
      while (buffered.length >= 2) {
        const opcode = buffered[0]! & 0x0f
        const short = buffered[1]! & 0x7f
        const headerBytes = short === 126 ? 4 : 2
        const length = short === 126 ? buffered.readUInt16BE(2) : short
        if (buffered.length < headerBytes + length) return
        const payload = buffered.subarray(headerBytes, headerBytes + length)
        if (opcode === 0x1) texts.push(JSON.parse(payload.toString('utf8')))
        if (opcode === 0x8 && closeCode === null) closeCode = payload.readUInt16BE(0)
        // Why: a browser answers a ping itself, and GoodRelax Scheduler Relay asks the held page so before it decides (CR-916).
        if (opcode === 0x9) socket.write(Buffer.concat([Buffer.from([0x8a, 0x80]), randomBytes(4)]))
        buffered = buffered.subarray(headerBytes + length)
      }
    })
    socket.write(
      `GET / HTTP/1.1\r\nHost: 127.0.0.1:${String(port)}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n` +
        `Sec-WebSocket-Key: ${randomBytes(16).toString('base64')}\r\nSec-WebSocket-Version: 13\r\nOrigin: null\r\n\r\n`,
    )
  })
}

const keyOf = (pageUrl: string): string => pageUrl.slice(pageUrl.indexOf('#') + 1)
const isAdmission = (text: unknown): boolean => typeof text === 'object' && text !== null && (text as Record<string, unknown>)['method'] === PAGE_ADMITTED

// Spec: AG-12
describe('design-mcp-relay.md 3.2 / 4: GoodRelax Scheduler Relay tells the page it admits, and no page it refuses', () => {
  // Why: wave 3 of CR-905 fills the params: the relay's version and build time and the two recommendations (JDG-4718).
  it('the right key and the Agent API version: the relay sends relayPageAdmitted, with no id, its version and the two recommendations, and stays open', async () => {
    const relay = await startRelay()
    const page = await pageEnd(relay.port)
    page.send({ jsonrpc: '2.0', method: 'relayKeyPresented', params: { key: keyOf(relay.pageUrl), ...RELAY_PAGE_VERSIONS } })
    const { texts, closeCode } = await page.settled()
    expect(texts).toEqual([{
      jsonrpc: '2.0',
      method: PAGE_ADMITTED,
      params: { relayAgentApiVersion: RELAY_PAGE_VERSIONS.pageAgentApiVersion, relayBuiltAt: null, isRelayUpdateRecommended: false, isPageUpdateRecommended: false },
    }])
    expect(closeCode).toBeNull()
  })

  it('a wrong key is closed with 1008 and never admitted', async () => {
    const relay = await startRelay()
    const page = await pageEnd(relay.port)
    page.send({ jsonrpc: '2.0', method: 'relayKeyPresented', params: { key: 'wrong', ...RELAY_PAGE_VERSIONS } })
    const { texts, closeCode } = await page.settled()
    expect(texts.filter(isAdmission)).toEqual([])
    expect(closeCode).toBe(CLOSE_REFUSED_BY_RELAY)
  })

  it('a pageAgentApiVersion below the relay\'s minimum is closed with 4001 and never admitted', async () => {
    const relay = await startRelay()
    const page = await pageEnd(relay.port)
    page.send({ jsonrpc: '2.0', method: 'relayKeyPresented', params: { key: keyOf(relay.pageUrl), ...RELAY_PAGE_VERSIONS, pageAgentApiVersion: '0.9.0' } })
    const { texts, closeCode } = await page.settled()
    expect(texts.filter(isAdmission)).toEqual([])
    expect(closeCode).toBe(CLOSE_REFUSED_FOR_PAGE_VERSION)
  })

  it('a second page with the right key is closed with 1008 and never admitted; the first keeps its one admission', async () => {
    const relay = await startRelay()
    const first = await pageEnd(relay.port)
    const presented = { jsonrpc: '2.0', method: 'relayKeyPresented', params: { key: keyOf(relay.pageUrl), ...RELAY_PAGE_VERSIONS } }
    first.send(presented)
    await new Promise((settle) => setTimeout(settle, 200))
    const second = await pageEnd(relay.port)
    second.send(presented)
    const [one, two] = await Promise.all([first.settled(), second.settled()])
    expect(one.texts.filter(isAdmission)).toHaveLength(1)
    expect(one.closeCode).toBeNull()
    expect(two.texts.filter(isAdmission)).toEqual([])
    expect(two.closeCode).toBe(CLOSE_REFUSED_BY_RELAY)
  })
})

class FakeSocket {
  readonly OPEN = 1
  readyState = 0
  readonly sent: unknown[] = []
  private readonly listeners = new Map<string, ((event: unknown) => void)[]>()
  constructor(readonly address: string) {}
  addEventListener(type: string, listener: (event: unknown) => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener])
  }
  send(text: string): void {
    this.sent.push(JSON.parse(text))
  }
  close(): void {
    this.emit('close', { code: 1000 })
  }
  emit(type: string, event: unknown = {}): void {
    if (type === 'open') this.readyState = this.OPEN
    for (const listener of this.listeners.get(type) ?? []) listener(event)
  }
}

const PAGE_VERSIONS = RELAY_PAGE_VERSIONS
const pageApiOf: AgentApiOfCaller = () => PAGE_VERSIONS as unknown as ReturnType<AgentApiOfCaller>
const KEY = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_AbCdE'
const ADMITTED_WORD = JSON.stringify({ jsonrpc: '2.0', method: PAGE_ADMITTED, params: {} })

/** @purity non-pure */
function relayPageLink(): { link: ReturnType<typeof agentApiRelayLinkOf>; sockets: FakeSocket[]; told: RelayLinkEvent[] } {
  const made: FakeSocket[] = []
  const told: RelayLinkEvent[] = []
  const link = agentApiRelayLinkOf(
    { hash: `#${KEY}`, host: '127.0.0.1:52011' },
    (address) => {
      const socket = new FakeSocket(address)
      made.push(socket)
      return socket as unknown as WebSocket
    },
    (event) => void told.push(event),
    () => undefined,
    null,
  )
  link.aimAt(pageApiOf)
  return { link, sockets: made, told }
}

// Spec: AG-12, T-296
describe('the page sends relayLinkAdmitted when GoodRelax Scheduler Relay admits the WebSocket of the moment', () => {
  it('relayPageAdmitted on the open socket is told as relayLinkAdmitted, after relayLinkOpened', () => {
    const { link, sockets: made, told } = relayPageLink()
    link.hands.openRelaySocket()
    made[0]?.emit('open')
    made[0]?.emit('message', { data: ADMITTED_WORD })
    expect(told).toEqual([{ type: 'relayLinkOpened' }, { type: 'relayLinkAdmitted' }])
  })

  it('a word on a socket the page has dropped is not told', () => {
    const { link, sockets: made, told } = relayPageLink()
    link.hands.openRelaySocket()
    made[0]?.emit('open')
    link.hands.closeRelayLink()
    made[0]?.emit('message', { data: ADMITTED_WORD })
    expect(told.filter((event) => event.type === 'relayLinkAdmitted')).toEqual([])
  })

  it('other words, a call with an id and text that is not JSON are not admission', () => {
    const { link, sockets: made, told } = relayPageLink()
    link.hands.openRelaySocket()
    made[0]?.emit('open')
    for (const data of [
      JSON.stringify({ jsonrpc: '2.0', method: 'changeNoticed', params: {} }),
      JSON.stringify({ jsonrpc: '2.0', id: 7, method: PAGE_ADMITTED, params: {} }),
      'not json',
    ]) {
      made[0]?.emit('message', { data })
    }
    expect(told.filter((event) => event.type === 'relayLinkAdmitted')).toEqual([])
  })
})

const SETTINGS = ((): DocumentSettings => {
  const heads = new Set(Object.keys(SETTINGS_DEFAULTS).map((key) => key.split('.')[0] as string))
  const built: Record<string, unknown> = {}
  for (const head of heads) built[head] = settingDefaultOf(head)
  built['displayScaleRatio'] = DEFAULT_DISPLAY_SCALE
  return built as unknown as DocumentSettings
})()

const READINGS: ScreenViewReadings = {
  openedFileName: null,
  fileSavedAt: null,
  fileSavedByteLength: null,
  isAgentApiEnabled: false,
  pointer: null,
  pointerRestedMs: 0,
  hintTargetDwellMs: 0,
  commandPaletteAt: { x: 0, y: 0 },
  isCommandPaletteAtDefaultCorner: true,
  iconUnderPointer: null,
  themePreference: 'light',
  themeHue: 214,
  selectedTaskGroupIds: [],
  selectedResourceUids: [],
  notifications: [],
  confirmation: null,
  taskGroupBoxes: [],
  scrollExtent: { contentWidth: 0, contentHeight: 0, visibleHeight: 0 },
}

/** @purity pure */
function sessionWith(enabled: boolean, link: AgentApiRelayLinkState): ScreenSession {
  return {
    ...emptyScreenSession,
    agentApi: {
      currentAgentApiEnablingState: { kind: enabled ? 'enabled' : 'disabled' },
      currentAgentApiRelayLinkState: link,
    },
  }
}

/** @purity pure */
function headerEntry(enabled: boolean, link: AgentApiRelayLinkState): CommandItem {
  const items = appHeaderItemsFromDocument(templateDocument().scheduleData, SETTINGS, sessionWith(enabled, link), { ...READINGS, isAgentApiEnabled: enabled })
  const entry = items.commands.find((one) => one.icon === AGENT_API_ENTRY)
  if (entry === undefined) throw new Error('the App Header holds no IC-20')
  return entry
}

// Spec: IMPS-1068, AG-12, EN-9
describe('IMPS-1068: the App Header fills IC-20 in three looks', () => {
  it('disabled: not pressed, off, whatever the link', () => {
    for (const link of [{ kind: 'unlinked' }, { kind: 'admitted' }] as const) {
      const entry = headerEntry(false, link)
      expect([entry.isPressed, entry.agentApiLink], link.kind).toEqual([false, 'off'])
    }
  })

  it.each([
    ['unlinked', { kind: 'unlinked' }],
    ['opening', { kind: 'opening', isAimedByDialog: false }],
    ['linked (the WebSocket is open, the relay has not admitted it yet)', { kind: 'linked' }],
    ['waitingToRetry', { kind: 'waitingToRetry', triesMade: 0 }],
    ['retrying', { kind: 'retrying', triesMade: 1 }],
    ['relinked', { kind: 'relinked', triesMade: 1 }],
  ] as const)('enabled and %s: not pressed, unlinked (the dot)', (_, link) => {
    const entry = headerEntry(true, link)
    expect([entry.isPressed, entry.agentApiLink]).toEqual([false, 'unlinked'])
  })

  it('enabled and admitted: pressed, linked', () => {
    const entry = headerEntry(true, { kind: 'admitted' })
    expect([entry.isPressed, entry.agentApiLink]).toEqual([true, 'linked'])
  })

  it('no other App Header entry carries agentApiLink', () => {
    const items = appHeaderItemsFromDocument(templateDocument().scheduleData, SETTINGS, sessionWith(true, { kind: 'admitted' }), { ...READINGS, isAgentApiEnabled: true })
    expect(items.commands.filter((one) => one.agentApiLink !== undefined).map((one) => one.icon)).toEqual([AGENT_API_ENTRY])
  })
})

const ITEM: CommandItem = { icon: AGENT_API_ENTRY, isEnabled: true, isPressed: false, isArmed: false, isChosen: false, label: 'Agent API' }

/** @purity non-pure */
function drawn(enabled: boolean, link: AgentApiRelayLinkState): FakeElement {
  const built = stage()
  const header = built.host.createElement('div') as unknown as FakeElement
  const items = appHeaderItemsFromDocument(templateDocument().scheduleData, SETTINGS, sessionWith(enabled, link), { ...READINGS, isAgentApiEnabled: enabled })
  fillAppHeader(built.host, header as unknown as HTMLElement, items, new Map())
  return iconEntry(header, AGENT_API_ENTRY)
}

const dotsOf = (entry: FakeElement): FakeElement[] => descendants(entry).filter((one) => one.getAttribute('data-agent-api-unlinked-dot') === 'true')

// Spec: IMPS-1068, IMPS-1105, IMPS-1119, EN-9, S-647, S-153
describe('IMPS-1068 / EN-9: the App Header draws the three looks of IC-20', () => {
  it('linked: filled with S-183 (EN-9), aria-pressed true, no dot', () => {
    const entry = drawn(true, { kind: 'admitted' })
    expect(styleMap(entry).get('background')).toBe(PAINT.pressed)
    expect(entry.getAttribute('aria-pressed')).toBe('true')
    expect(entry.getAttribute('data-pressed')).toBe('true')
    expect(dotsOf(entry)).toEqual([])
  })

  it('unlinked: not filled, aria-pressed false (BGQA65), one dot in S-153 of S-647 x S-235, its box on the outer top right corner', () => {
    const entry = drawn(true, { kind: 'linked' })
    expect(styleMap(entry).get('background')).not.toBe(PAINT.pressed)
    expect(entry.getAttribute('aria-pressed')).toBe('false')
    expect(entry.getAttribute('data-pressed')).toBe('false')
    expect(entry.hasAttribute('aria-description')).toBe(false)
    expect(styleMap(entry).get('position')).toBe('relative')
    const dots = dotsOf(entry)
    expect(dots).toHaveLength(1)
    const dot = styleMap(dots[0]!)
    const across = `${String(chromeScaledPx(S_647_PX))}px`
    const corner = `${String(-entranceBorderPx())}px`
    expect([dot.get('position'), dot.get('width'), dot.get('height'), dot.get('top'), dot.get('right')]).toEqual(['absolute', across, across, corner, corner])
    expect(dot.get('border-radius')).toBe('50%')
    expect(dot.get('background')).toBe(PAINT.caution)
    expect(dots[0]!.getAttribute('aria-hidden')).toBe('true')
  })

  it('S-647 is 6 px and draws at 4 px under the default S-235', () => {
    expect(S_647_PX).toBe(6)
    expect(chromeScaledPx(S_647_PX)).toBeCloseTo(4, 3)
  })

  it('off: not filled, aria-pressed false, no dot', () => {
    const entry = drawn(false, { kind: 'unlinked' })
    expect(styleMap(entry).get('background')).not.toBe(PAINT.pressed)
    expect(entry.getAttribute('aria-pressed')).toBe('false')
    expect(dotsOf(entry)).toEqual([])
  })

  it('commandEntry fills a linked IC-20 with EN-9 and keeps EN-2 for an entry with no agentApiLink', () => {
    const host = stage().host
    expect(styleMap(commandEntry(host, { ...ITEM, isPressed: true, agentApiLink: 'linked' }) as unknown as FakeElement).get('background')).toBe(PAINT.pressed)
    const other = commandEntry(host, { ...ITEM, icon: 'IC-11', isPressed: true }) as unknown as FakeElement
    expect(styleMap(other).get('background')).toBe(PAINT.pressed)
    expect(other.getAttribute('aria-pressed')).toBe('true')
    expect(commandEntry(host, { ...ITEM, icon: 'IC-11' }).getAttribute('aria-pressed')).toBeNull()
  })
})

// Spec: IMPS-1068
describe('a change of admitted owes a frame, so IC-20 changes look without waiting for another input', () => {
  /** @purity non-pure */
  function wired(start: ScreenSession): { send: (event: RelayLinkEvent) => void; asks: () => number } {
    let session = start
    let asked = 0
    const { loopMembers } = relayDialogOf(
      {
        screen: undefined,
        readSession: () => session,
        sendToSession: (event: SessionEvent) => void (session = advanceScreenSession(session, event).state),
        ask: () => void (asked += 1),
      } as unknown as Parameters<typeof relayDialogOf>[0],
      relayLinkSlotOf(),
    )
    return { send: loopMembers.sendRelayLinkEvent, asks: () => asked }
  }

  it('linked x relayLinkAdmitted asks once; admitted x relayLinkClosed asks once; relayLinkOpened asks nothing', () => {
    const page = wired(sessionWith(true, { kind: 'opening', isAimedByDialog: false }))
    page.send({ type: 'relayLinkOpened' })
    expect(page.asks()).toBe(0)
    page.send({ type: 'relayLinkAdmitted' })
    expect(page.asks()).toBe(1)
    page.send({ type: 'relayLinkClosed', isRefusedByRelay: false, isRefusedForVersion: false, isRefusedForPageVersion: false })
    expect(page.asks()).toBe(2)
  })
})
