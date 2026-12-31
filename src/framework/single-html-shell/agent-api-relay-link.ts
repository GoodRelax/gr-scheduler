// File: SingleHtmlShell: the page's WebSocket link to the relay that served it (AG-12).
// @unit      UF-188   (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import { answerRelayedCall } from '../../adapter/agent-api-endpoint/agent-api-endpoint'
import { openSurfaceNameIn, type SessionEvent } from '../../use-case/advance-screen-session/advance-screen-session'
import type { FrameLoop, FrameLoopHands, FrameLoopParts } from './frame-loop'
import { TEXT_COLUMN_LENGTHS, codePointCountOf } from '../../entity/document-model/document/document'

// Why: read off answerRelayedCall, the name table T-064 PI-17 lists; importing the
// types by name would cross the folder with names the table does not hold (check 26b).
type AgentApi = Parameters<typeof answerRelayedCall>[0]
type RelayedCall = Parameters<typeof answerRelayedCall>[1]

export type RelayPlace = Pick<Location, 'hash' | 'host'>

// Spec: ED-2, AG-12
export type AgentApiOfCaller = (callerName: string | null) => AgentApi

export type RelayLinkEvent = Extract<
  SessionEvent,
  { readonly type: 'relayLinkOpenAsked' | 'relayLinkCloseAsked' | 'relayLinkOpened' | 'relayLinkAdmitted' | 'relayLinkClosed'
    | 'relayRetryDelayPassed' }
>

export interface RelayLinkHands {
  /** @purity non-pure */
  openRelaySocket(): void
  /** @purity non-pure */
  startRelayRetryTimer(delayMs: number): void
  /** @purity non-pure */
  closeRelayLink(): void
}

export interface AgentApiRelayLink {
  readonly hands: RelayLinkHands
  // Why: false when the URL holds no key or no host (AG-12 (7)); a pasted address is forgotten here (AG-14 (6)).
  /** @purity non-pure */
  aimAt(apiOf: AgentApiOfCaller | null): boolean
  /** @purity non-pure */
  aimAtPasted(text: string): boolean
}

const JSON_RPC_VERSION = '2.0'
const KEY_PRESENTED = 'relayKeyPresented'
const CHANGE_NOTICED = 'changeNoticed'
const PAGE_ADMITTED = 'relayPageAdmitted'
const INTERNAL_ERROR = -32603
const CLOSE_REFUSED_BY_RELAY = 1008
// Why: GoodRelax Scheduler Relay closes with 4000 when GoodRelax Scheduler Relay is older and with 4001 when the page is older (design-mcp-relay.md 5).
const CLOSE_REFUSED_FOR_RELAY_VERSION = 4000
const CLOSE_REFUSED_FOR_PAGE_VERSION = 4001

// <generated -- do not edit by hand>
// From docs/spec/_source/agent-api-members.json (the revision ledger agent-api-revisions.json, the lower bounds of AG-12 (7) the page holds).
// Spec: AG-1, AG-12
const MINIMUM_RELAY_AGENT_API_VERSION = '2.0.0'
const RECOMMENDED_RELAY_AGENT_API_VERSION = '2.0.0'
// </generated>
const LOOPBACK = '127.0.0.1'
const SOCKET_SCHEME = 'ws://'
const PAGE_SCHEME = 'http://'
const LOWEST_PORT = 1
const HIGHEST_PORT = 65535
// Why: no localhost: PO-7 allows only 127.0.0.1, and readPageUrl writes 127.0.0.1; the key is 32 bytes in base64url.
const RELAY_ADDRESS = /^http:\/\/127\.0\.0\.1:([0-9]{1,5})\/?#([A-Za-z0-9_-]{43})$/

interface RelayRequest {
  readonly id: number | string
  readonly method: unknown
  readonly params: unknown
  readonly callerName: string | null
}

/** @purity pure */
function relayKeyOf(hash: string): string | null {
  const key = hash.startsWith('#') ? hash.slice(1) : hash
  return key === '' ? null : key
}

// Spec: AG-14, QN-19, RS-103
// Why: the page GoodRelax Scheduler Relay serves is the address the person pasted, with the slash before # that AG-14 (3) lets
// the person leave out; a page that GoodRelax Scheduler Relay served itself is never older than GoodRelax Scheduler Relay, so it holds none.
/** @purity pure */
export function relayPageAddressOf(heldAddress: string): string | null {
  const pasted = pastedRelayAddressOf(heldAddress)
  return pasted === null ? null : `${pasted.address.replace(SOCKET_SCHEME, PAGE_SCHEME)}#${pasted.key}`
}

export interface PastedRelayAddress {
  readonly address: string
  readonly key: string
}

// Spec: AG-14
/** @purity pure */
export function pastedRelayAddressOf(text: string): PastedRelayAddress | null {
  const found = RELAY_ADDRESS.exec(text.trim())
  if (found === null) return null
  const [, portText = '', key = ''] = found
  const port = Number(portText)
  if (port < LOWEST_PORT || port > HIGHEST_PORT || String(port) !== portText) return null
  return { address: `${SOCKET_SCHEME}${LOOPBACK}:${port}/`, key }
}

// Spec: AG-12
export interface RelayUpdateRecommendation {
  readonly isRelayUpdateRecommended: boolean
  readonly isPageUpdateRecommended: boolean
}

// Spec: AG-12, ED-2, RS-106, RS-107
export interface RelayAdmission extends RelayUpdateRecommendation {
  readonly callerName: string | null
}

// Spec: AG-12
// Why: null when the text is not relayPageAdmitted; a recommendation or a caller name GoodRelax Scheduler Relay did not send reads as none.
/** @purity pure */
export function relayPageAdmittedOf(text: unknown): RelayAdmission | null {
  if (typeof text !== 'string') return null
  let read: unknown
  try {
    read = JSON.parse(text)
  } catch {
    return null
  }
  if (typeof read !== 'object' || read === null) return null
  const { method, id, params } = read as Record<string, unknown>
  if (method !== PAGE_ADMITTED || id !== undefined) return null
  const given = typeof params === 'object' && params !== null ? (params as Record<string, unknown>) : {}
  return {
    isRelayUpdateRecommended: given['isRelayUpdateRecommended'] === true,
    isPageUpdateRecommended: given['isPageUpdateRecommended'] === true,
    callerName: stampableCallerNameOf(given['callerName']),
  }
}

// Spec: ED-2, IMPS-2226
/** @purity pure */
function stampableCallerNameOf(callerName: unknown): string | null {
  if (typeof callerName !== 'string' || callerName.trim() === '') return null
  return codePointCountOf(callerName) > TEXT_COLUMN_LENGTHS['Editor.name'].max ? null : callerName
}

/** @purity pure */
function relayRequestOf(text: unknown): RelayRequest | null {
  if (typeof text !== 'string') return null
  let read: unknown
  try {
    read = JSON.parse(text)
  } catch {
    return null
  }
  if (typeof read !== 'object' || read === null) return null
  const { id, method, params, callerName } = read as Record<string, unknown>
  if (typeof id !== 'number' && typeof id !== 'string') return null
  return { id, method, params, callerName: stampableCallerNameOf(callerName) }
}

// Spec: AG-12
/** @purity non-pure */
function answerRelayRequests(apiOf: AgentApiOfCaller, socket: WebSocket, sendWhileOpen: (message: object) => void): void {
  socket.addEventListener('message', /** @purity non-pure */ (event: MessageEvent) => {
    const request = relayRequestOf(event.data)
    if (request === null) return
    const call = { member: request.method, params: request.params ?? {} } as RelayedCall
    void answerRelayedCall(apiOf(request.callerName), call, (notice) =>
      sendWhileOpen({ method: CHANGE_NOTICED, params: notice }),
    ).then(/** @purity non-pure */ (answer) => {
      try {
        sendWhileOpen({ id: request.id, ...answer })
      } catch (thrown) {
        // Why: a value JSON cannot carry would otherwise leave the relay waiting for this id forever.
        sendWhileOpen({ id: request.id, error: { code: INTERNAL_ERROR, message: String(thrown) } })
      }
    })
  })
}

/** @purity non-pure */
function sendingOn(socket: WebSocket): (message: object) => void {
  return /** @purity non-pure */ (message) => {
    if (socket.readyState !== socket.OPEN) return
    socket.send(JSON.stringify({ jsonrpc: JSON_RPC_VERSION, ...message }))
  }
}

// Why: a socket the browser refuses to make is a try that did not connect, as a close is.
/** @purity non-pure */
function socketOrNull(openSocket: (address: string) => WebSocket, address: string): WebSocket | null {
  try {
    return openSocket(address)
  } catch {
    return null
  }
}

interface RelayAim {
  readonly apiOf: AgentApiOfCaller
  readonly address: string
  readonly key: string
}

const RELAY_LINK_OPENED: RelayLinkEvent = { type: 'relayLinkOpened' }
const RELAY_LINK_ADMITTED: RelayLinkEvent = { type: 'relayLinkAdmitted' }
const RELAY_LINK_NOT_MADE: RelayLinkEvent = {
  type: 'relayLinkClosed', isRefusedByRelay: false, isRefusedForVersion: false, isRefusedForPageVersion: false,
}
const RELAY_RETRY_DELAY_PASSED: RelayLinkEvent = { type: 'relayRetryDelayPassed' }
export const RELAY_LINK_OPEN_ASKED: RelayLinkEvent = { type: 'relayLinkOpenAsked', isAimedByDialog: false }
export const RELAY_LINK_OPEN_ASKED_BY_DIALOG: RelayLinkEvent = { type: 'relayLinkOpenAsked', isAimedByDialog: true }
export const RELAY_LINK_CLOSE_ASKED: RelayLinkEvent = { type: 'relayLinkCloseAsked' }

interface RelaySockets {
  readonly openSocket: (address: string) => WebSocket
  readonly send: (event: RelayLinkEvent) => void
  readonly recommend: (recommendation: RelayUpdateRecommendation) => void
  readonly holdCallerName: (callerName: string | null) => void
  readonly pageBuiltAt: string | null
  aim: RelayAim | null
  apiOf: AgentApiOfCaller | null
  current: WebSocket | null
  retryTimer: ReturnType<typeof setTimeout> | null
}

/** @purity non-pure */
function watchRelaySocket(sockets: RelaySockets, opened: WebSocket, aimed: RelayAim): void {
  const sendWhileOpen = sendingOn(opened)
  opened.addEventListener('open', /** @purity non-pure */ () => {
    if (sockets.current !== opened) return
    const { pageAgentApiVersion } = aimed.apiOf(null)
    const params = {
      key: aimed.key,
      pageAgentApiVersion,
      minimumRelayAgentApiVersion: MINIMUM_RELAY_AGENT_API_VERSION,
      recommendedRelayAgentApiVersion: RECOMMENDED_RELAY_AGENT_API_VERSION,
      pageBuiltAt: sockets.pageBuiltAt,
    }
    sendWhileOpen({ method: KEY_PRESENTED, params })
    sockets.send(RELAY_LINK_OPENED)
  })
  // Why: a word on a socket the page has dropped is not the relay taking the try of the moment (CR-890).
  // The admission is held before the session hears of it, so RS-106 and RS-107 find the caller name (CR-916).
  opened.addEventListener('message', /** @purity non-pure */ (event: MessageEvent) => {
    const admission = sockets.current === opened ? relayPageAdmittedOf(event.data) : null
    if (admission === null) return
    sockets.holdCallerName(admission.callerName)
    sockets.send(RELAY_LINK_ADMITTED)
    sockets.recommend(admission)
  })
  opened.addEventListener('close', /** @purity non-pure */ (event: CloseEvent) => {
    // Why: one socket is one try: a repeated close, or the late close of a socket the page closed, counts nothing.
    if (sockets.current !== opened) return
    sockets.current = null
    sockets.send({
      type: 'relayLinkClosed',
      isRefusedByRelay: event.code === CLOSE_REFUSED_BY_RELAY,
      isRefusedForVersion: event.code === CLOSE_REFUSED_FOR_RELAY_VERSION || event.code === CLOSE_REFUSED_FOR_PAGE_VERSION,
      isRefusedForPageVersion: event.code === CLOSE_REFUSED_FOR_PAGE_VERSION,
    })
  })
  answerRelayRequests(aimed.apiOf, opened, sendWhileOpen)
}

/** @purity non-pure */
function relayLinkHandsOf(sockets: RelaySockets): RelayLinkHands {
  return {
    /** @purity non-pure */
    openRelaySocket(): void {
      const aimed = sockets.aim
      const opened = aimed === null ? null : socketOrNull(sockets.openSocket, aimed.address)
      if (aimed === null || opened === null) {
        sockets.send(RELAY_LINK_NOT_MADE)
        return
      }
      sockets.current = opened
      watchRelaySocket(sockets, opened, aimed)
    },
    /** @purity non-pure */
    startRelayRetryTimer(delayMs: number): void {
      sockets.retryTimer = setTimeout(/** @purity non-pure */ () => {
        sockets.retryTimer = null
        sockets.send(RELAY_RETRY_DELAY_PASSED)
      }, delayMs)
    },
    // Trap: forget the socket before closing it: close() may answer with its close event at once,
    // and that event must find a socket that is no longer the one of the moment.
    /** @purity non-pure */
    closeRelayLink(): void {
      if (sockets.retryTimer !== null) clearTimeout(sockets.retryTimer)
      sockets.retryTimer = null
      const closing = sockets.current
      sockets.current = null
      closing?.close()
    },
  }
}

// Spec: AG-12, T-296
// Why: the shell keeps only the socket and the timer of the moment; whether to connect, wait or
// give up is agentApiRelayLinkStateMachine's (table T-296), and each happening is sent to it.
/** @purity non-pure */
export function agentApiRelayLinkOf(
  place: RelayPlace,
  openSocket: (address: string) => WebSocket,
  send: (event: RelayLinkEvent) => void,
  recommend: (recommendation: RelayUpdateRecommendation) => void,
  pageBuiltAt: string | null,
  holdCallerName: (callerName: string | null) => void = () => undefined,
): AgentApiRelayLink {
  const sockets: RelaySockets = {
    openSocket, send, recommend, holdCallerName, pageBuiltAt, aim: null, apiOf: null, current: null, retryTimer: null,
  }
  return {
    hands: relayLinkHandsOf(sockets),
    /** @purity non-pure */
    aimAt(apiOf: AgentApiOfCaller | null): boolean {
      const key = relayKeyOf(place.hash)
      sockets.apiOf = apiOf
      sockets.aim = apiOf === null || key === null || place.host === '' ? null : { apiOf, address: `ws://${place.host}/`, key }
      return sockets.aim !== null
    },
    /** @purity non-pure */
    aimAtPasted(text: string): boolean {
      const pasted = pastedRelayAddressOf(text)
      if (pasted === null || sockets.apiOf === null) return false
      sockets.aim = { apiOf: sockets.apiOf, ...pasted }
      return true
    },
  }
}

const RELAY_DIALOG_ROW = 'U-69'
const RELAY_UPDATE_RECOMMENDED = 'RS-102'
const PAGE_UPDATE_RECOMMENDED = 'RS-103'
const STARTUP_LINK_ADMITTED = 'RS-107'

export type RelayDialogHands = Pick<FrameLoopHands, 'readSession' | 'readValues' | 'sendToSession' | 'ask'>

// Spec: AG-14, U-69
/** @purity non-pure */
export function answerRelayDialog(hands: RelayDialogHands, isProceeding: boolean): boolean {
  if (openSurfaceNameIn(hands.readSession()) !== RELAY_DIALOG_ROW) return false
  hands.sendToSession({ type: 'relayDialogAnswered', isProceeding }, hands.readValues())
  if (!isProceeding) hands.ask()
  return true
}

// Why: a late hold; the effect runners are built before the page has a relay link to hand them.
/** @purity non-pure */
export function relayLinkSlotOf(): { readonly hands: RelayLinkHands; hold(hands: RelayLinkHands): void } {
  let held: RelayLinkHands | null = null
  return {
    hands: {
      openRelaySocket: () => held?.openRelaySocket(),
      startRelayRetryTimer: (delayMs) => held?.startRelayRetryTimer(delayMs),
      closeRelayLink: () => held?.closeRelayLink(),
    },
    /** @purity non-pure */
    hold(hands: RelayLinkHands): void {
      held = hands
    },
  }
}

type RelayLoopMembers = Pick<
  FrameLoop, 'holdRelayLink' | 'sendRelayLinkEvent' | 'watchPastedRelayAddress' | 'raiseRelayDialog' | 'withdrawRelayDialog'
    | 'recommendRelayUpdates' | 'holdRelayCallerName' | 'expectStartupRelayAdmission'
>

// Spec: AG-14, RS-99, RS-100
// Why: the address lives in the relay link and here alone; neither the browser nor the document keeps it (AG-14 (3)).
/** @purity non-pure */
export function relayDialogOf(
  parts: Pick<FrameLoopParts, 'screen' | 'sendToSession' | 'ask' | 'readSession' | 'raiseNotification'>,
  slot: ReturnType<typeof relayLinkSlotOf>,
): {
  readonly checkRelayAddress: () => void; readonly readHeldAddress: () => string; readonly readRelayPageAddressTold: () => string | null
  readonly readRelayCallerName: () => string | null; readonly loopMembers: RelayLoopMembers
} {
  let aim: ((text: string) => boolean) | null = null
  let held = ''
  let relayPageAddressTold: string | null = null
  const admission = relayAdmissionTellerOf(parts)
  /** @purity non-pure */
  const raise = (): void => {
    parts.sendToSession({ type: 'relayDialogAsked' }, null)
    parts.ask()
  }
  /** @purity non-pure */
  const checkRelayAddress = (): void => {
    const pasted = parts.screen?.readPastedRelayAddress?.() ?? ''
    const isAimed = aim?.(pasted) ?? false
    if (isAimed) held = pasted
    parts.sendToSession({ type: isAimed ? 'relayAddressMatched' : 'relayAddressMismatched' }, null)
    parts.ask()
  }
  const loopMembers: RelayLoopMembers = {
    holdRelayLink: slot.hold,
    /** @purity non-pure */
    sendRelayLinkEvent: (event) => {
      const before = parts.readSession()
      const isDialogTryFailing = isDialogTryFailingOn(before, event)
      parts.sendToSession(event, null)
      const after = parts.readSession()
      admission.tell(before, after)
      if (isDialogTryFailing) raise()
      else if (isAdmittedIn(before) !== isAdmittedIn(after)) parts.ask()
    },
    watchPastedRelayAddress: (next) => void (aim = next),
    recommendRelayUpdates: relayUpdateTellerOf(parts, () => void (relayPageAddressTold = relayPageAddressOf(held))),
    holdRelayCallerName: admission.holdCallerName, expectStartupRelayAdmission: admission.expectStartup,
    /** @purity non-pure */
    raiseRelayDialog: () => {
      held = ''
      raise()
    },
    /** @purity non-pure */
    withdrawRelayDialog: () => {
      held = ''
      parts.sendToSession({ type: 'relayDialogWithdrawn' }, null)
      parts.ask()
    },
  }
  return {
    checkRelayAddress, readHeldAddress: () => held, readRelayPageAddressTold: () => relayPageAddressTold, readRelayCallerName: admission.readCallerName, loopMembers,
  }
}

// Spec: AG-12, RS-105, RS-107
// Why: the first try of an enabling the person did not press tells which AI took it (BGQA84 Q2); true while it may.
/** @purity non-pure */
function relayAdmissionTellerOf(parts: Pick<FrameLoopParts, 'raiseNotification'>) {
  type Session = ReturnType<FrameLoopParts['readSession']>
  let callerName: string | null = null
  let isStartupExpected = false
  return {
    holdCallerName: (name: string | null) => void (callerName = name),
    readCallerName: () => callerName,
    expectStartup: () => void (isStartupExpected = true),
    /** @purity non-pure */
    tell: (before: Session, after: Session): void => {
      if (!isStartupExpected) return
      const to = after.agentApi.currentAgentApiRelayLinkState.kind
      if (before.agentApi.currentAgentApiRelayLinkState.kind === 'linked' && to === 'admitted') parts.raiseNotification(STARTUP_LINK_ADMITTED, null)
      isStartupExpected = to === 'opening' || to === 'linked'
    },
  }
}

// Spec: AG-12, RS-102, RS-103
// Why: each recommendation is told once while the page stays open (AG-12 (2)); RS-103 keeps the address of its own
// telling, as the held address goes when the dialog opens again while RS-103 stands.
/** @purity non-pure */
function relayUpdateTellerOf(parts: Pick<FrameLoopParts, 'raiseNotification'>, keepRelayPageAddress: () => void): RelayLoopMembers['recommendRelayUpdates'] {
  let isRelayUpdateTold = false
  let isPageUpdateTold = false
  return /** @purity non-pure */ (recommendation) => {
    if (recommendation.isRelayUpdateRecommended && !isRelayUpdateTold) {
      isRelayUpdateTold = true
      parts.raiseNotification(RELAY_UPDATE_RECOMMENDED, null)
    }
    if (recommendation.isPageUpdateRecommended && !isPageUpdateTold) {
      isPageUpdateTold = true
      keepRelayPageAddress()
      parts.raiseNotification(PAGE_UPDATE_RECOMMENDED, null)
    }
  }
}

// Spec: IMPS-1068
// Why: IC-20's pressed look and its dot follow admitted (CR-890), so a change of it owes a frame.
/** @purity pure */
function isAdmittedIn(session: ReturnType<FrameLoopParts['readSession']>): boolean {
  return session.agentApi.currentAgentApiRelayLinkState.kind === 'admitted'
}

// Why: the cell of opening x relayLinkClosed that tells RS-100 keeps the Agent API on; the dialog then opens again (AG-14 (5)).
/** @purity pure */
function isDialogTryFailingOn(session: ReturnType<FrameLoopParts['readSession']>, event: RelayLinkEvent): boolean {
  const link = session.agentApi.currentAgentApiRelayLinkState
  return link.kind === 'opening' && link.isAimedByDialog && event.type === 'relayLinkClosed' && !event.isRefusedForVersion
}

type RelayWiringLoop = Pick<
  FrameLoop, 'sendRelayLinkEvent' | 'watchAgentApiEnabling' | 'watchPastedRelayAddress' | 'raiseRelayDialog' | 'withdrawRelayDialog'
    | 'expectStartupRelayAdmission'
>

// Why: the page's one global of the Agent API; publish(null) takes it away.
export interface AgentApiPublication {
  readonly apiOfNow: () => AgentApiOfCaller
  readonly publish: (api: AgentApi | null) => void
}

// Spec: T-077, FR-065, AG-12, AG-14, IMPS-1058
// Why: a page opened with a key connects at once; a page without one asks for the address only on a press (AG-14 (1)).
/** @purity non-pure */
export function wireAgentApiRelayLink(
  running: RelayWiringLoop,
  relayLink: Pick<AgentApiRelayLink, 'aimAt' | 'aimAtPasted'>,
  publication: AgentApiPublication,
): void {
  running.watchAgentApiEnabling(/** @purity non-pure */ (isEnabled, isPressed) => {
    running.sendRelayLinkEvent(RELAY_LINK_CLOSE_ASKED)
    if (!isEnabled) {
      publication.publish(null)
      relayLink.aimAt(null)
      running.withdrawRelayDialog()
      return
    }
    const apiOf = publication.apiOfNow()
    publication.publish(apiOf(null))
    if (relayLink.aimAt(apiOf)) {
      if (!isPressed) running.expectStartupRelayAdmission()
      running.sendRelayLinkEvent(RELAY_LINK_OPEN_ASKED)
    } else if (isPressed) running.raiseRelayDialog()
  })
  running.watchPastedRelayAddress(/** @purity non-pure */ (text) => {
    if (!relayLink.aimAtPasted(text)) return false
    running.sendRelayLinkEvent(RELAY_LINK_CLOSE_ASKED)
    running.sendRelayLinkEvent(RELAY_LINK_OPEN_ASKED_BY_DIALOG)
    return true
  })
}
