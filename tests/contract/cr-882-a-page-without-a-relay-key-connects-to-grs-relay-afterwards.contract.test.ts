// File: cr-882-a-page-without-a-relay-key-connects-to-grs-relay-afterwards.contract.test: CR-882: a GRS page without a relay key connects to GRS Relay afterwards (AG-14, AG-12 (2) (7), PO-7).

import { randomBytes } from 'node:crypto'
import { connect, type Socket } from 'node:net'
import { PassThrough } from 'node:stream'

import { afterEach, describe, expect, it } from 'vitest'

import { startMcpRelay, type McpRelay } from '../../src/framework/mcp-relay-server/mcp-relay-server'
import {
  RELAY_LINK_OPEN_ASKED,
  RELAY_LINK_OPEN_ASKED_BY_DIALOG,
  agentApiRelayLinkOf,
  pastedRelayAddressOf,
  relayPageAddressOf,
  type AgentApiOfCaller,
  type RelayLinkEvent,
} from '../../src/framework/single-html-shell/agent-api-relay-link'
import {
  advanceScreenSession,
  emptyScreenSession,
  type ScreenSession,
  type SessionEvent,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import {
  emptyAgentApiValues,
  stepAgentApiValues,
  type AgentApiValues,
  type AgentApiValuesEvent,
} from '../../src/use-case/advance-screen-session/agent-api-values'
import { openModalFromSession } from '../../src/adapter/screen-renderer/open-modals'
import { downloadPageAddress } from '../../src/adapter/screen-renderer/notifications'
import type { OpenModal } from '../../src/adapter/screen-renderer/screen-renderer'
import displayWords from '../../src/adapter/screen-renderer/display-words.json'
import { readRepoFile } from '../spec-files'
import { nextStepElement } from '../../src/framework/dom-screen-surface/notifications-drawing'
import { stage, type FakeElement } from '../fixtures/fake-browser'
import { GREATEST_KNOWN_SCHEMA_VERSION } from '../../src/framework/single-html-shell/document-file-flow'
import { reasonWords, shellStage, surfaceOfEntrance } from './cr-610-file-flow-stage'
import { PAGE_AGENT_API_VERSION, RELAY_PAGE_VERSIONS, grsJsonVersionOfSchema } from './relay-page-versions'

const RELAY_CONNECTION_DIALOG = 'GRS Relay Connection Dialog'
const CONFIRMATION_SURFACE = 'Confirmation Message'
const questionWords = (row: string): string =>
  (displayWords as unknown as { questions: readonly { specTableRowId: string; text: { ja: string } }[] }).questions.find((one) => one.specTableRowId === row)?.text.ja ?? row
const DOCUMENT_SCHEMA = JSON.stringify({ title: 'test schema', 'x-grsChanges': [{ grsJsonVersion: '1.0.0' }] })
const CLOSE_REFUSED_BY_RELAY = 1008
const CLOSE_REFUSED_FOR_VERSION = 4000
const CLOSE_REFUSED_FOR_PAGE_VERSION = 4001
const WAIT_MS = 3000
// Why: the key shape of CR-882 section 6.3: 43 base64url characters, as the relay writes 32 bytes.
const KEY = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_AbCdE'


const AG_14_DIALOG = '`Agent API` が無効の間に人が `IC-20` を押したとき、`GRS` は、`Agent API` を有効にし（`FR-065`）、取次のアドレスを受ける窓'
const AG_14_SHAPE = '取次のアドレスの形（`http://127.0.0.1:<口>/#<鍵>`'
const AG_12_ORIGINS = '取次が配ったページの origin（`http://127.0.0.1:<口>`）、公開の `GRS` の origin（`https://goodrelax.github.io`）、手元のファイルのページの origin（`null`）'
const REQUIREMENTS = readRepoFile('docs/spec/spec-ch4-15.md', 'utf8')

// Spec: AG-14, AG-12
describe('CR-882 -- the manuscript these cases are driven by', () => {
  it.each([AG_14_DIALOG, AG_14_SHAPE, AG_12_ORIGINS])('spec-ch4-15 still says: %s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})


// Spec: AG-14
describe('AG-14 (3): the pasted text is checked against the relay address shape', () => {
  it('" http://127.0.0.1:52011/#<key> " aims ws://127.0.0.1:52011/ with that key (spaces around are dropped)', () => {
    expect(pastedRelayAddressOf(` http://127.0.0.1:52011/#${KEY} `)).toEqual({ address: 'ws://127.0.0.1:52011/', key: KEY })
  })

  it('the slash after the port may be left out; ports 1 and 65535 are taken', () => {
    expect(pastedRelayAddressOf(`http://127.0.0.1:52011#${KEY}`)).toEqual({ address: 'ws://127.0.0.1:52011/', key: KEY })
    expect(pastedRelayAddressOf(`http://127.0.0.1:1/#${KEY}`)?.address).toBe('ws://127.0.0.1:1/')
    expect(pastedRelayAddressOf(`http://127.0.0.1:65535/#${KEY}`)?.address).toBe('ws://127.0.0.1:65535/')
  })

  it.each([
    `http://localhost:52011/#${KEY}`,
    'http://127.0.0.1:52011/',
    'http://127.0.0.1:52011/#',
    'http://127.0.0.1:52011/#abc',
    `http://127.0.0.1:52011/#${KEY}A`,
    `http://127.0.0.1:52011/#${KEY.slice(1)}+`,
    `https://127.0.0.1:52011/#${KEY}`,
    `http://127.0.0.1:0/#${KEY}`,
    `http://127.0.0.1:65536/#${KEY}`,
    'readPageUrl',
    '',
  ])('"%s" is not a relay address', (text) => {
    expect(pastedRelayAddressOf(text)).toBeNull()
  })
})


/** @purity pure */
function stepped(session: ScreenSession, ...events: readonly SessionEvent[]): { session: ScreenSession; effects: unknown[] } {
  let held = session
  const effects: unknown[] = []
  for (const event of events) {
    const step = advanceScreenSession(held, event)
    held = step.state
    effects.push(...step.effects)
  }
  return { session: held, effects }
}

const openSurfaceOf = (session: ScreenSession): string | null =>
  session.screen.currentDialogDisplayState.kind === 'open' ? session.screen.currentDialogDisplayState.surfaceName : null

// Spec: AG-14, U-69, S-99g
describe('AG-14 (1)-(4) / T-280: dialogDisplayStateMachine raises and closes the GRS Relay Connection Dialog (U-69)', () => {
  it('relayConnectionAsked raises U-69 on a closed surface', () => {
    expect(openSurfaceOf(stepped(emptyScreenSession, { type: 'relayConnectionAsked' }).session)).toBe('U-69')
  })

  it('Cancel closes U-69 and asks nothing else', () => {
    const { session, effects } = stepped(emptyScreenSession, { type: 'relayConnectionAsked' }, { type: 'relayConnectionAnswered', isProceeding: false })
    expect(openSurfaceOf(session)).toBeNull()
    expect(effects).toEqual([])
  })

  it('Esc on the surface rung closes U-69', () => {
    const { session } = stepped(emptyScreenSession, { type: 'relayConnectionAsked' }, { type: 'escapePressed', rung: 'surface' })
    expect(openSurfaceOf(session)).toBeNull()
  })

  it('Connect asks the shell to check the address and keeps U-69 open', () => {
    const { session, effects } = stepped(emptyScreenSession, { type: 'relayConnectionAsked' }, { type: 'relayConnectionAnswered', isProceeding: true })
    expect(openSurfaceOf(session)).toBe('U-69')
    expect(effects).toEqual([{ type: 'checkRelayAddress' }])
  })

  it('a matched address closes U-69; a mismatched one keeps it open and tells RS-99', () => {
    const asked = stepped(emptyScreenSession, { type: 'relayConnectionAsked' }).session
    expect(openSurfaceOf(stepped(asked, { type: 'relayAddressMatched' }).session)).toBeNull()
    const mismatched = stepped(asked, { type: 'relayAddressMismatched' })
    expect(openSurfaceOf(mismatched.session)).toBe('U-69')
    expect(mismatched.effects).toEqual([{ type: 'raiseNotification', reason: 'RS-99' }])
  })

  it('U-69 replaces another surface (S-99g), and does not replace a flow surface awaiting its answer (RS-27)', () => {
    const exportChooser = stepped(emptyScreenSession, { type: 'surfaceEntryPressed', surfaceName: 'U-54' }).session
    const replaced = stepped(exportChooser, { type: 'relayConnectionAsked' })
    expect(openSurfaceOf(replaced.session)).toBe('U-69')
    const review = stepped(emptyScreenSession, { type: 'surfaceRaisedByFlow', surfaceName: 'U-61' }).session
    const kept = stepped(review, { type: 'relayConnectionAsked' })
    expect(openSurfaceOf(kept.session)).toBe('U-61')
    expect(kept.effects).toEqual([{ type: 'raiseNotification', reason: 'RS-27' }])
  })

  it('the answers and the check results do nothing while U-69 is not open', () => {
    for (const event of [
      { type: 'relayConnectionAnswered', isProceeding: true },
      { type: 'relayAddressMatched' },
      { type: 'relayAddressMismatched' },
    ] as const) {
      const step = advanceScreenSession(emptyScreenSession, event)
      expect(step.state, event.type).toBe(emptyScreenSession)
      expect(step.effects, event.type).toEqual([])
    }
  })
})


const DIALOG_WORDS = new Map(displayWords.relayConnectionDialog.map((entry) => [entry.part, entry.text]))

// Spec: AG-14, U-69
describe('AG-14 (2): the dialog carries the words of relayConnectionDialog and no T-109 row', () => {
  it.each(['ja', 'en'] as const)('in %s: title, the field\'s name, the hint, Connect and Cancel', (language) => {
    const session: ScreenSession = {
      ...stepped(emptyScreenSession, { type: 'relayConnectionAsked' }).session,
    }
    const languaged = { ...session, screen: { ...session.screen, screenLanguage: language } }
    const modal = openModalFromSession(languaged, {} as never, {} as never) as Extract<OpenModal, { readonly surface: 'GRS Relay Connection Dialog' }>
    expect(modal.surface).toBe(RELAY_CONNECTION_DIALOG)
    expect(modal.heading).toBe(DIALOG_WORDS.get('title')?.[language])
    expect(modal.addressLabel).toBe(DIALOG_WORDS.get('addressLabel')?.[language])
    expect(modal.addressHint).toBe(DIALOG_WORDS.get('addressHint')?.[language])
    expect(modal.answers).toEqual([
      { answer: 'proceed', text: DIALOG_WORDS.get('connect')?.[language], isKeyAnswered: false },
      { answer: 'cancel', text: DIALOG_WORDS.get('cancel')?.[language], isKeyAnswered: false },
    ])
    expect(modal.commands).toEqual([])
  })
})


/** @purity pure */
function agentSteps(...events: readonly AgentApiValuesEvent[]): { values: AgentApiValues; effects: unknown[] } {
  let values = emptyAgentApiValues
  const effects: unknown[] = []
  for (const event of events) {
    const step = stepAgentApiValues(values, event)
    values = step.state
    effects.push(...step.effects)
  }
  return { values, effects }
}

const CLOSED_BEFORE_OPEN: AgentApiValuesEvent = { type: 'relayLinkClosed', isRefusedByRelay: false, isRefusedForVersion: false, isRefusedForPageVersion: false }
const CLOSED_FOR_VERSION: AgentApiValuesEvent = { type: 'relayLinkClosed', isRefusedByRelay: false, isRefusedForVersion: true, isRefusedForPageVersion: false }

const ASK_QN18 = { type: 'raiseRelayVersionQuestion' }
const ENABLED_VALUES: AgentApiValues = stepAgentApiValues(emptyAgentApiValues, { type: 'agentApiEntryPressed' }).state

// Spec: AG-14, AG-12, RS-100, QN-18, T-296
describe('AG-14 (5) / AG-12 (2): agentApiRelayLinkStateMachine tells RS-100 and asks QN-18 without a second try', () => {
  it('the first try to a pasted address that closes before it opens tells RS-100 and leaves the Agent API enabled', () => {
    const opening = stepAgentApiValues(ENABLED_VALUES, RELAY_LINK_OPEN_ASKED_BY_DIALOG as AgentApiValuesEvent).state
    const closed = stepAgentApiValues(opening, CLOSED_BEFORE_OPEN)
    expect(closed.state.currentAgentApiRelayLinkState.kind).toBe('unlinked')
    expect(closed.state.currentAgentApiEnablingState.kind).toBe('enabled')
    expect(closed.effects).toEqual([{ type: 'raiseNotification', reason: 'RS-100' }])
  })

  it('the first try with the key of the URL still tells nothing and leaves the Agent API enabled (AG-12 (2), CR-796)', () => {
    const opening = stepAgentApiValues(ENABLED_VALUES, RELAY_LINK_OPEN_ASKED as AgentApiValuesEvent).state
    const closed = stepAgentApiValues(opening, CLOSED_BEFORE_OPEN)
    expect(closed.state.currentAgentApiRelayLinkState.kind).toBe('unlinked')
    expect(closed.state.currentAgentApiEnablingState.kind).toBe('enabled')
    expect(closed.effects).toEqual([])
  })

  it('a close with code 4000 on the first try asks QN-18, keeps the Agent API enabled and makes no second try', () => {
    const { values, effects } = agentSteps(RELAY_LINK_OPEN_ASKED_BY_DIALOG as AgentApiValuesEvent, CLOSED_FOR_VERSION)
    expect(values.currentAgentApiRelayLinkState.kind).toBe('unlinked')
    expect(effects).toEqual([{ type: 'openRelaySocket' }, ASK_QN18])
  })

  it('a close with code 4000 on a linked page asks QN-18 and makes no second try', () => {
    const { values, effects } = agentSteps(RELAY_LINK_OPEN_ASKED_BY_DIALOG as AgentApiValuesEvent, { type: 'relayLinkOpened' }, CLOSED_FOR_VERSION)
    expect(values.currentAgentApiRelayLinkState.kind).toBe('unlinked')
    expect(effects).toEqual([{ type: 'openRelaySocket' }, ASK_QN18])
  })

  it('a close with code 4000 while retrying or after a relink also asks QN-18 at once', () => {
    const lost = { type: 'relayLinkClosed', isRefusedByRelay: false, isRefusedForVersion: false, isRefusedForPageVersion: false } as const
    const retrying = agentSteps(RELAY_LINK_OPEN_ASKED as AgentApiValuesEvent, { type: 'relayLinkOpened' }, lost, { type: 'relayRetryDelayPassed' })
    expect(retrying.values.currentAgentApiRelayLinkState.kind).toBe('retrying')
    const fromRetrying = stepAgentApiValues(retrying.values, CLOSED_FOR_VERSION)
    expect(fromRetrying.state.currentAgentApiRelayLinkState.kind).toBe('unlinked')
    expect(fromRetrying.effects).toEqual([ASK_QN18])
    const relinked = stepAgentApiValues(retrying.values, { type: 'relayLinkOpened' }).state
    const fromRelinked = stepAgentApiValues(relinked, CLOSED_FOR_VERSION)
    expect(fromRelinked.state.currentAgentApiRelayLinkState.kind).toBe('unlinked')
    expect(fromRelinked.effects).toEqual([ASK_QN18])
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

const PAGE_VERSIONS = { pageAgentApiVersion: '1.0.0' }
const pageApiOf: AgentApiOfCaller = () => PAGE_VERSIONS as unknown as ReturnType<AgentApiOfCaller>

/** @purity non-pure */
function publicPageLink(): { link: ReturnType<typeof agentApiRelayLinkOf>; sockets: FakeSocket[]; told: RelayLinkEvent[] } {
  const sockets: FakeSocket[] = []
  const told: RelayLinkEvent[] = []
  const link = agentApiRelayLinkOf(
    { hash: '', host: 'goodrelax.github.io' },
    (address) => {
      const made = new FakeSocket(address)
      sockets.push(made)
      return made as unknown as WebSocket
    },
    (event) => void told.push(event),
    () => undefined,
    null,
  )
  return { link, sockets, told }
}

// Spec: AG-14, AG-12
describe('AG-14 (3) (6) / AG-12 (7): the relay link aims at the pasted address and presents the key with the Agent API version', () => {
  it('a page without a key aims at nothing until an address is pasted', () => {
    const { link } = publicPageLink()
    expect(link.aimAt(pageApiOf)).toBe(false)
  })

  it('the pasted address opens ws://127.0.0.1:<port>/ and the first message holds the key, the version, the two lower bounds and the build time (CR-905)', () => {
    const { link, sockets } = publicPageLink()
    link.aimAt(pageApiOf)
    expect(link.aimAtPasted(` http://127.0.0.1:52011/#${KEY} `)).toBe(true)
    link.hands.openRelaySocket()
    expect(sockets.map((one) => one.address)).toEqual(['ws://127.0.0.1:52011/'])
    sockets[0]?.emit('open')
    // Why: 4.0.0 refuses an older relay (CR-943, major); 4.1.0 only recommends the update (CR-945, minor).
    expect(sockets[0]?.sent[0]).toEqual({
      jsonrpc: '2.0',
      method: 'relayKeyPresented',
      params: { key: KEY, ...PAGE_VERSIONS, minimumRelayAgentApiVersion: '4.0.0', recommendedRelayAgentApiVersion: '4.1.0', pageBuiltAt: null },
    })
  })

  it('a text that is not a relay address aims at nothing', () => {
    const { link } = publicPageLink()
    link.aimAt(pageApiOf)
    expect(link.aimAtPasted(`http://localhost:52011/#${KEY}`)).toBe(false)
  })

  it('disabling the Agent API forgets the pasted address (AG-14 (6))', () => {
    const { link, sockets, told } = publicPageLink()
    link.aimAt(pageApiOf)
    link.aimAtPasted(`http://127.0.0.1:52011/#${KEY}`)
    link.aimAt(null)
    expect(link.aimAtPasted(`http://127.0.0.1:52011/#${KEY}`)).toBe(false)
    link.hands.openRelaySocket()
    expect(sockets).toEqual([])
    expect(told).toEqual([{ type: 'relayLinkClosed', isRefusedByRelay: false, isRefusedForVersion: false, isRefusedForPageVersion: false }])
  })

  it('a close with code 4000 or 4001 is told as refused for version, 4001 also for the page version; 1008 as refused by the relay', () => {
    for (const [code, isRefusedByRelay, isRefusedForVersion, isRefusedForPageVersion] of [
      [CLOSE_REFUSED_FOR_VERSION, false, true, false],
      [CLOSE_REFUSED_FOR_PAGE_VERSION, false, true, true],
      [CLOSE_REFUSED_BY_RELAY, true, false, false],
    ] as const) {
      const { link, sockets, told } = publicPageLink()
      link.aimAt(pageApiOf)
      link.aimAtPasted(`http://127.0.0.1:52011/#${KEY}`)
      link.hands.openRelaySocket()
      sockets[0]?.emit('open')
      sockets[0]?.emit('close', { code })
      expect(told.at(-1), String(code)).toEqual({ type: 'relayLinkClosed', isRefusedByRelay, isRefusedForVersion, isRefusedForPageVersion })
    }
  })
})


// Spec: AG-14, IC-20
describe('AG-14 (1) (3) (4): the frame loop raises U-69 on a press of IC-20 and routes the answers', () => {
  it('a press of IC-20 tells the watch it was pressed; a remembered enabling does not', async () => {
    const built = await shellStage()
    const told: [boolean, boolean][] = []
    built.loop.watchAgentApiEnabling((isEnabled, isPressed) => void told.push([isEnabled, isPressed]))
    await built.press(surfaceOfEntrance('IC-20'), 'IC-20')
    expect(told).toEqual([[true, true]])
    const remembered = await shellStage()
    const toldAtStart: [boolean, boolean][] = []
    remembered.loop.sendRelayLinkEvent({ type: 'rememberedEnablingLoaded', isRememberedEnabled: true } as never)
    remembered.loop.watchAgentApiEnabling((isEnabled, isPressed) => void toldAtStart.push([isEnabled, isPressed]))
    expect(toldAtStart).toEqual([[true, false]])
  })

  it('the raised dialog is drawn with its words; Cancel closes it and calls no aim', async () => {
    const built = await shellStage()
    const aimed: string[] = []
    built.loop.watchPastedRelayAddress((text) => (aimed.push(text), true))
    built.loop.raiseRelayConnectionDialog()
    await built.repaint()
    expect(built.last().openModal?.surface).toBe(RELAY_CONNECTION_DIALOG)
    await built.press(RELAY_CONNECTION_DIALOG, null, { confirmationAnswer: 'cancel' })
    expect(built.last().openModal).toBeNull()
    expect(aimed).toEqual([])
  })

  it('Connect hands the pasted text to the aim; a refused text keeps the dialog and tells RS-99', async () => {
    let pasted = 'readPageUrl'
    const built = await shellStage({ readPastedRelayAddress: () => pasted })
    const aimed: string[] = []
    built.loop.watchPastedRelayAddress((text) => (aimed.push(text), pastedRelayAddressOf(text) !== null))
    built.loop.raiseRelayConnectionDialog()
    await built.repaint()
    await built.press(RELAY_CONNECTION_DIALOG, null, { confirmationAnswer: 'proceed' })
    expect(aimed).toEqual(['readPageUrl'])
    expect(built.last().openModal?.surface).toBe(RELAY_CONNECTION_DIALOG)
    expect(built.last().notifications.map((one) => one.text)).toContain(reasonWords('RS-99').text.ja)

    pasted = `http://127.0.0.1:52011/#${KEY}`
    await built.press(RELAY_CONNECTION_DIALOG, null, { confirmationAnswer: 'proceed' })
    expect(aimed).toEqual(['readPageUrl', `http://127.0.0.1:52011/#${KEY}`])
    expect(built.last().openModal).toBeNull()
  })

  it('RS-100: a dialog try that closes before it opens opens the dialog again with the pasted address, and the Agent API stays on', async () => {
    const pasted = `http://127.0.0.1:52011/#${KEY}`
    const built = await shellStage({ readPastedRelayAddress: () => pasted })
    const told: boolean[] = []
    built.loop.watchAgentApiEnabling((isEnabled) => void told.push(isEnabled))
    await built.press(surfaceOfEntrance('IC-20'), 'IC-20')
    built.loop.watchPastedRelayAddress(() => true)
    built.loop.raiseRelayConnectionDialog()
    await built.repaint()
    expect(built.last().openModal?.surface).toBe(RELAY_CONNECTION_DIALOG)
    await built.press(RELAY_CONNECTION_DIALOG, null, { confirmationAnswer: 'proceed' })
    expect(built.last().openModal).toBeNull()
    built.loop.sendRelayLinkEvent(RELAY_LINK_OPEN_ASKED_BY_DIALOG as never)
    built.loop.sendRelayLinkEvent(CLOSED_BEFORE_OPEN as never)
    await built.repaint()
    const modal = built.last().openModal
    expect(modal?.surface).toBe(RELAY_CONNECTION_DIALOG)
    expect(modal !== null && 'address' in modal ? modal.address : null).toBe(pasted)
    expect(built.last().notifications.map((one) => one.text)).toContain(reasonWords('RS-100').text.ja)
    expect(told).toEqual([true])
  })
})


// Spec: AG-12, QN-18, S-350
describe('AG-12 (2) / QN-18: a close for another version asks to open the download page', () => {
  it.each([['proceed', [downloadPageAddress()]], ['cancel', []]] as const)('answering %s opens %j in a new tab', async (answer, opened) => {
    const tabs: string[] = []
    const built = await shellStage({ openInNewTab: (address) => void tabs.push(address) })
    built.loop.sendRelayLinkEvent(RELAY_LINK_OPEN_ASKED_BY_DIALOG as never)
    built.loop.sendRelayLinkEvent({ type: 'relayLinkOpened' } as never)
    built.loop.sendRelayLinkEvent(CLOSED_FOR_VERSION as never)
    await built.repaint()
    expect(built.last().confirmation?.question).toBe('QN-18')
    expect(built.last().confirmation?.text).toBe(questionWords('QN-18'))
    await built.press(CONFIRMATION_SURFACE, null, { confirmationAnswer: answer })
    expect(tabs).toEqual(opened)
  })
})

const relays: McpRelay[] = []
const sockets: Socket[] = []

afterEach(async () => {
  for (const socket of sockets.splice(0)) socket.destroy()
  for (const relay of relays.splice(0)) await relay.close()
})

/** @purity non-pure */
async function startRelay(firstMessageDeadlineMs?: number): Promise<McpRelay> {
  const relay = await startMcpRelay({
    ...(firstMessageDeadlineMs === undefined ? {} : { firstMessageDeadlineMs }),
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

interface Upgraded {
  readonly status: number
  // Why: the close code of the first close frame the relay sends, or null when the socket stays open past the wait.
  closeCode(): Promise<number | null>
  send(message: object): void
}

/** @purity non-pure */
function upgrade(port: number, origin: string): Promise<Upgraded> {
  return new Promise((resolve, reject) => {
    const socket = connect(port, '127.0.0.1')
    sockets.push(socket)
    const key = randomBytes(16).toString('base64')
    let buffered = Buffer.alloc(0)
    let status = 0
    let closeWaiter: ((code: number | null) => void) | null = null
    let closeCode: number | null | undefined
    const tellClose = (code: number | null): void => {
      if (closeCode !== undefined) return
      closeCode = code
      closeWaiter?.(code)
    }
    socket.on('error', reject)
    socket.on('close', () => tellClose(null))
    socket.on('data', (chunk: Buffer) => {
      buffered = Buffer.concat([buffered, chunk])
      if (status === 0) {
        const end = buffered.indexOf('\r\n\r\n')
        if (end < 0) return
        status = Number(/^HTTP\/1\.1 (\d{3})/.exec(buffered.subarray(0, end).toString('latin1'))?.[1] ?? 0)
        buffered = buffered.subarray(end + 4)
        resolve({
          status,
          closeCode: () =>
            new Promise((settle) => {
              if (closeCode !== undefined) return settle(closeCode)
              closeWaiter = settle
              setTimeout(() => settle(null), WAIT_MS)
            }),
          send: (message) => socket.write(maskedText(JSON.stringify(message))),
        })
      }
      if (buffered.length >= 4 && (buffered[0]! & 0x0f) === 0x8) tellClose(buffered.readUInt16BE(2))
    })
    socket.write(
      `GET / HTTP/1.1\r\nHost: 127.0.0.1:${String(port)}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n` +
        `Sec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\nOrigin: ${origin}\r\n\r\n`,
    )
  })
}

const keyOf = (pageUrl: string): string => pageUrl.slice(pageUrl.indexOf('#') + 1)

// Spec: EP-25, FR-080
describe('EP-25: the exported picture does not draw the GRS Relay Connection Dialog (U-69)', () => {
  it('with U-69 open, the export scene holds none of its words', async () => {
    const built = await shellStage()
    built.loop.raiseRelayConnectionDialog()
    await built.repaint()
    expect(built.last().openModal?.surface).toBe(RELAY_CONNECTION_DIALOG)
    const svg = built.loop.exportScene()?.svg ?? ''
    expect(svg.length).toBeGreaterThan(0)
    for (const part of ['title', 'addressLabel', 'addressHint', 'connect']) {
      expect(svg, part).not.toContain(DIALOG_WORDS.get(part)?.ja ?? '')
    }
  })
})

// Spec: AM-2, AG-12
describe('AM-2: the page and GRS Relay derive grsJsonVersion from sources that agree', () => {
  it('the page version (GREATEST_KNOWN_SCHEMA_VERSION) equals the last x-grsChanges version of the schema the relay serves', () => {
    const relaySchema = readRepoFile('docs/spec/_source/grs-document.schema.json', 'utf8')
    expect(grsJsonVersionOfSchema(relaySchema)).toBe(GREATEST_KNOWN_SCHEMA_VERSION)
  })
})

// Spec: AG-12
describe('AG-12 (7): GRS Relay takes three origins and refuses the rest', () => {
  it.each([
    ['the relay\'s own origin', 'own', 101],
    ['https://goodrelax.github.io', 'https://goodrelax.github.io', 101],
    ['null', 'null', 101],
    ['https://example.com', 'https://example.com', 403],
    ['http://localhost:<the port>', 'localhost', 403],
  ] as const)('%s -> %s', async (_name, origin, status) => {
    const relay = await startRelay()
    const sent = origin === 'own' ? `http://127.0.0.1:${String(relay.port)}` : origin === 'localhost' ? `http://localhost:${String(relay.port)}` : origin
    const opened = await upgrade(relay.port, sent)
    expect(opened.status).toBe(status)
  })
})

// Spec: AG-12
describe('AG-12 (7) / design 5: the key first, then the Agent API version', () => {
  it('a "null" origin with a wrong key is closed with 1008', async () => {
    const relay = await startRelay()
    const page = await upgrade(relay.port, 'null')
    page.send({ jsonrpc: '2.0', method: 'relayKeyPresented', params: { key: 'wrong', ...RELAY_PAGE_VERSIONS } })
    expect(await page.closeCode()).toBe(CLOSE_REFUSED_BY_RELAY)
  })

  it('a wrong key with another pageAgentApiVersion is closed with 1008: the key is checked first', async () => {
    const relay = await startRelay()
    const page = await upgrade(relay.port, 'https://goodrelax.github.io')
    page.send({ jsonrpc: '2.0', method: 'relayKeyPresented', params: { key: 'wrong', ...RELAY_PAGE_VERSIONS, pageAgentApiVersion: '0.9.0' } })
    expect(await page.closeCode()).toBe(CLOSE_REFUSED_BY_RELAY)
  })

  it('a connection that sends no first message before the deadline is closed with 1008', async () => {
    const relay = await startRelay(200)
    const page = await upgrade(relay.port, 'null')
    expect(await page.closeCode()).toBe(CLOSE_REFUSED_BY_RELAY)
  })

  // Why: wave 3 of CR-905: a page below the relay's minimum is refused with 4001, the code of an older page.
  it('the right key with a pageAgentApiVersion below the relay\'s minimum is closed with 4001', async () => {
    const relay = await startRelay()
    const page = await upgrade(relay.port, 'https://goodrelax.github.io')
    page.send({ jsonrpc: '2.0', method: 'relayKeyPresented', params: { key: keyOf(relay.pageUrl), ...RELAY_PAGE_VERSIONS, pageAgentApiVersion: '0.9.0' } })
    expect(await page.closeCode()).toBe(CLOSE_REFUSED_FOR_PAGE_VERSION)
  })

  // Why: CR-905 took the GRS JSON version out of the first message; a page built before CR-905 still sends one.
  it('the right key and the relay\'s versions beside another grsJsonVersion stays connected', async () => {
    const relay = await startRelay()
    const page = await upgrade(relay.port, 'null')
    page.send({ jsonrpc: '2.0', method: 'relayKeyPresented', params: { key: keyOf(relay.pageUrl), ...RELAY_PAGE_VERSIONS, grsJsonVersion: '2000-01-01T00:00:00Z' } })
    expect(await page.closeCode()).toBeNull()
  })

  // Why: a first message of the shape before CR-905 (no lower bounds) is a page before CR-905: 4000, never 4001 (AG-12 (7)).
  it('the right key and the relay\'s pageAgentApiVersion without the two lower bounds is closed with 4000', async () => {
    const relay = await startRelay()
    const page = await upgrade(relay.port, 'null')
    page.send({ jsonrpc: '2.0', method: 'relayKeyPresented', params: { key: keyOf(relay.pageUrl), pageAgentApiVersion: PAGE_AGENT_API_VERSION } })
    expect(await page.closeCode()).toBe(CLOSE_REFUSED_FOR_VERSION)
  })

  it('the right key without pageAgentApiVersion (a page built before CR-882) is closed with 4000', async () => {
    const relay = await startRelay()
    const page = await upgrade(relay.port, `http://127.0.0.1:${String(relay.port)}`)
    page.send({ jsonrpc: '2.0', method: 'relayKeyPresented', params: { key: keyOf(relay.pageUrl) } })
    expect(await page.closeCode()).toBe(CLOSE_REFUSED_FOR_VERSION)
  })

  it('the right key with the relay\'s versions stays connected', async () => {
    const relay = await startRelay()
    const page = await upgrade(relay.port, 'https://goodrelax.github.io')
    page.send({ jsonrpc: '2.0', method: 'relayKeyPresented', params: { key: keyOf(relay.pageUrl), ...RELAY_PAGE_VERSIONS } })
    expect(await page.closeCode()).toBeNull()
  })
})

// Spec: AG-14, RS-100, NT-1
describe('RS-100: the next steps stand as numbered lines', () => {
  it('the words hold one numbered step per line in ja and en', () => {
    for (const language of ['ja', 'en'] as const) {
      const entry = (Object.values(displayWords) as unknown[]).flat().find(
        (one) => typeof one === 'object' && one !== null && (one as { specTableRowId?: string }).specTableRowId === 'RS-100',
      ) as { nextStep: Record<'ja' | 'en', string> } | undefined
      expect(entry, 'RS-100 is in the display words').toBeDefined()
      const lines = (entry?.nextStep[language] ?? '').split('\n')
      expect(lines.length, `${language}: one step per line`).toBeGreaterThanOrEqual(3)
      lines.forEach((line, index) => expect(line.startsWith(`${String(index + 1)}. `), `${language}: line ${String(index + 1)}`).toBe(true))
    }
  })

  it('a next step line draws its line breaks, so each step stands on its own line', () => {
    const line = nextStepElement(stage().host as unknown as Document, '1. one\n2. two') as unknown as FakeElement
    expect(line.textContent).toBe('1. one\n2. two')
    expect(line.getAttribute('style') ?? '').toContain('white-space:pre-line')
  })
})

const PASTED = `http://127.0.0.1:52011/#${KEY}`
const RELAY_PAGE = `http://127.0.0.1:52011/#${KEY}`
const CLOSED_FOR_PAGE_VERSION: AgentApiValuesEvent = { type: 'relayLinkClosed', isRefusedByRelay: false, isRefusedForVersion: true, isRefusedForPageVersion: true }

/** @purity non-pure */
async function pastedPageStage(tabs: string[] = []): Promise<Awaited<ReturnType<typeof shellStage>>> {
  const built = await shellStage({ readPastedRelayAddress: () => PASTED, openInNewTab: (address) => void tabs.push(address) })
  await built.press(surfaceOfEntrance('IC-20'), 'IC-20')
  built.loop.watchPastedRelayAddress(() => true)
  built.loop.raiseRelayConnectionDialog()
  await built.repaint()
  await built.press(RELAY_CONNECTION_DIALOG, null, { confirmationAnswer: 'proceed' })
  built.loop.sendRelayLinkEvent(RELAY_LINK_OPEN_ASKED_BY_DIALOG as never)
  built.loop.sendRelayLinkEvent({ type: 'relayLinkOpened' } as never)
  return built
}

const reasonNextStep = (row: string): string =>
  ((Object.values(displayWords) as unknown[]).flat().find(
    (one) => typeof one === 'object' && one !== null && (one as { specTableRowId?: string }).specTableRowId === row,
  ) as { nextStep: { ja: string } } | undefined)?.nextStep.ja ?? row

// Spec: AG-14, QN-19, RS-103
describe('AG-14 (3) / QN-19: the page GRS Relay serves is the pasted address (CR-905)', () => {
  it.each([
    [`http://127.0.0.1:52011/#${KEY}`, RELAY_PAGE],
    [` http://127.0.0.1:52011#${KEY} `, RELAY_PAGE],
    ['', null],
    [`http://localhost:52011/#${KEY}`, null],
  ] as const)('the held address %j gives the relay page %j', (held, page) => {
    expect(relayPageAddressOf(held)).toBe(page)
  })
})

// Spec: AG-12, QN-19, SCN-153
describe('AG-12 (2) / QN-19 / SCN-153: a close with code 4001 asks to open the page GRS Relay serves (CR-905)', () => {
  it('a close with code 4001 on a linked page asks QN-19 and makes no second try', () => {
    const { values, effects } = agentSteps(RELAY_LINK_OPEN_ASKED_BY_DIALOG as AgentApiValuesEvent, { type: 'relayLinkOpened' }, CLOSED_FOR_PAGE_VERSION)
    expect(values.currentAgentApiRelayLinkState.kind).toBe('unlinked')
    expect(effects).toEqual([{ type: 'openRelaySocket' }, { type: 'raisePageVersionQuestion' }])
  })

  it.each([['proceed', [RELAY_PAGE]], ['cancel', []]] as const)('answering %s opens %j in a new tab', async (answer, opened) => {
    const tabs: string[] = []
    const built = await pastedPageStage(tabs)
    built.loop.sendRelayLinkEvent(CLOSED_FOR_PAGE_VERSION as never)
    await built.repaint()
    expect(built.last().confirmation?.question).toBe('QN-19')
    expect(built.last().confirmation?.text).toBe(questionWords('QN-19'))
    await built.press(CONFIRMATION_SURFACE, null, { confirmationAnswer: answer })
    expect(tabs).toEqual(opened)
  })

  it('a close with code 4000 still asks QN-18, not QN-19 (SCN-152)', async () => {
    const built = await pastedPageStage()
    built.loop.sendRelayLinkEvent(CLOSED_FOR_VERSION as never)
    await built.repaint()
    expect(built.last().confirmation?.question).toBe('QN-18')
  })
})

// Spec: AG-12, RS-102, RS-103, SCN-154, SCN-156
describe('AG-12 (2) / RS-102 / RS-103 / SCN-154 / SCN-156: an admitted page tells each recommendation once (CR-905)', () => {
  it('the admission message hands the two recommendations to the page after relayLinkAdmitted', () => {
    const recommended: unknown[] = []
    const sockets: FakeSocket[] = []
    const told: RelayLinkEvent[] = []
    const link = agentApiRelayLinkOf(
      { hash: '', host: 'goodrelax.github.io' },
      (address) => {
        const made = new FakeSocket(address)
        sockets.push(made)
        return made as unknown as WebSocket
      },
      (event) => void told.push(event),
      (recommendation) => void recommended.push(recommendation),
      null,
    )
    link.aimAt(pageApiOf)
    link.aimAtPasted(PASTED)
    link.hands.openRelaySocket()
    sockets[0]?.emit('open')
    const params = { relayAgentApiVersion: '1.2.0', relayBuiltAt: null, isRelayUpdateRecommended: true, isPageUpdateRecommended: false }
    sockets[0]?.emit('message', { data: JSON.stringify({ jsonrpc: '2.0', method: 'relayPageAdmitted', params }) })
    expect(told.at(-1)).toEqual({ type: 'relayLinkAdmitted' })
    expect(recommended).toEqual([{ isRelayUpdateRecommended: true, isPageUpdateRecommended: false, callerName: null }])
  })

  it('RS-102 and RS-103 stand once each, however often GRS Relay recommends; RS-103 names the pasted address', async () => {
    const built = await pastedPageStage()
    for (let time = 0; time < 3; time++) built.loop.recommendRelayUpdates({ isRelayUpdateRecommended: true, isPageUpdateRecommended: true })
    await built.repaint()
    const notifications = built.last().notifications
    const texts = notifications.map((one) => one.text)
    expect(texts.filter((text) => text === reasonWords('RS-102').text.ja)).toHaveLength(1)
    expect(texts.filter((text) => text === reasonWords('RS-103').text.ja)).toHaveLength(1)
    const steps = notifications.flatMap((one) => one.nextSteps)
    expect(steps).toContain(reasonNextStep('RS-103').replace('{relayPageUrl}', RELAY_PAGE))
    expect(steps.join('\n')).not.toContain('{relayPageUrl}')
  })

  it('RS-103 keeps the address of its telling when the dialog opens again while RS-103 stands', async () => {
    const built = await pastedPageStage()
    built.loop.recommendRelayUpdates({ isRelayUpdateRecommended: false, isPageUpdateRecommended: true })
    built.loop.raiseRelayConnectionDialog()
    await built.repaint()
    const steps = built.last().notifications.flatMap((one) => one.nextSteps)
    expect(steps).toContain(reasonNextStep('RS-103').replace('{relayPageUrl}', RELAY_PAGE))
    expect(steps.join('\n')).not.toContain('{relayPageUrl}')
  })

  it('no recommendation tells nothing', async () => {
    const built = await pastedPageStage()
    built.loop.recommendRelayUpdates({ isRelayUpdateRecommended: false, isPageUpdateRecommended: false })
    await built.repaint()
    const texts = built.last().notifications.map((one) => one.text)
    expect(texts).not.toContain(reasonWords('RS-102').text.ja)
    expect(texts).not.toContain(reasonWords('RS-103').text.ja)
  })
})
