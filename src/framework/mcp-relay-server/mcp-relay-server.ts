// File: McpRelayServer: carries MCP tool calls to the GRS page it serves on 127.0.0.1 (AG-12).
// @unit      UF-187   (docs/spec/05-07-design.md, table T-075)
// @component McpRelayServer, layer Framework (table T-062)
// @purity    non-pure
// @publishes table T-064 row PI-41
// Generated region: the members AG-12 (4) answers, the member and key (5) waits on and the keys (9) saves by, from
// docs/spec/_source/agent-api-members.json (table T-107). Do not edit by hand; npm run gen.

import { createHash, randomBytes } from 'node:crypto'
import { lstat, mkdir, realpath, rename, unlink, writeFile } from 'node:fs/promises'
import { createServer, STATUS_CODES, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo, Socket } from 'node:net'
import { homedir } from 'node:os'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'

import {
  mcpInstructions,
  mcpToolList,
  mcpToolResultOf,
  pageNotConnectedResult,
  pageReconnectedNote,
  relayedCallOf,
  relayRefusalResult,
  relayTimedOutResult,
  schemaNotes,
} from '../../adapter/mcp-tool-translator/mcp-tool-translator'
import { openPageResultOf, type DefaultBrowserOptions } from './default-browser'
import { isPlainRecord, isTakenOrigin, pageAdmissionOf, parsedJsonOf, presentedKeyOf, grsJsonVersionOf, requestedVersionReading, versionNoteContent, FIRST_ADMISSION_MEMORY, admissionMemoryAfter, admittedParamsOf, connectionStatusOf, localIsoTimeOf, refusalLogLineOf, type AdmissionMemory, type PageAdmission, type PresentedKey, type RelayVersions } from './page-admission'

export interface McpRelayOptions extends DefaultBrowserOptions {
  readonly input: NodeJS.ReadableStream
  readonly output: NodeJS.WritableStream
  readonly pageHtml: Uint8Array
  readonly documentSchema: string
  readonly commandsSchema: string
  readonly callDeadlineMs?: number
  readonly firstMessageDeadlineMs?: number
  readonly pageLivenessIntervalMs?: number
  readonly heldPageProbeMs?: number
  readonly now?: () => Date
  readonly saveFolder?: string
  readonly confirmsBeforeOverwrite?: boolean
}

export interface McpRelay {
  readonly port: number
  readonly pageUrl: string
  /** @purity non-pure */
  close(): Promise<void>
}

type RelayedAnswer = Parameters<typeof mcpToolResultOf>[1]
type RelayedCall = NonNullable<ReturnType<typeof relayedCallOf>>
type McpToolResult = ReturnType<typeof mcpToolResultOf>

// Why: the version is grsRelay's in tools/artifact-versions.json, defined by the relay build (vite.relay.config.ts);
// a run from source (a test) has no build, so it says so instead.
declare const __GRS_RELAY_VERSION__: string
const RELAY_VERSION =
  typeof __GRS_RELAY_VERSION__ === 'string' ? __GRS_RELAY_VERSION__ : 'unbuilt'

const RELAY_NAME = 'grs-relay'
const LOOPBACK = '127.0.0.1'
const ANY_FREE_PORT = 0
const KEY_BYTES = 32
const PAGE_PATH = '/'
const HTML_CONTENT_TYPE = 'text/html; charset=utf-8'
const HTTP_SWITCHING_PROTOCOLS = 101
const HTTP_OK = 200
const HTTP_BAD_REQUEST = 400
const HTTP_FORBIDDEN = 403
const HTTP_NOT_FOUND = 404
const HTTP_METHOD_NOT_ALLOWED = 405

const JSON_RPC_VERSION = '2.0'
const DEFAULT_PROTOCOL_VERSION = '2025-06-18'
// Why: maxLength of name in the Editor of grs-document.schema.json; a longer name could not be stamped (ED-2).
const CALLER_NAME_MAX_LENGTH = 512
const PARSE_ERROR = -32700
const INVALID_REQUEST = -32600
const METHOD_NOT_FOUND = -32601
const INVALID_PARAMS = -32602
const INTERNAL_ERROR = -32603
const RESOURCE_NOT_FOUND = -32002
const SCHEMA_MIME_TYPE = 'application/schema+json'
// Why: the two resources of design-mcp-relay.md 3.1, the document's first; `text` names the option holding the bytes.
interface SchemaResource {
  readonly uri: string
  readonly name: string
  readonly title: string
  readonly description: string
  readonly text: 'documentSchema' | 'commandsSchema'
}
const SCHEMA_RESOURCES: readonly SchemaResource[] = [
  {
    uri: 'grs-relay://grs-document.schema.json',
    name: 'grs-document.schema.json',
    title: 'GRS JSON document schema',
    description: 'The JSON Schema of the GRS JSON document, the same version as the page the relay serves.',
    text: 'documentSchema',
  },
  {
    uri: 'grs-relay://grs-commands.schema.json',
    name: 'grs-commands.schema.json',
    title: 'GRS document commands schema',
    description: 'The JSON Schema of the commands applyCommands takes: every command kind with the fields of each command kind.',
    text: 'commandsSchema',
  },
]
const SCHEMA_TEXT_OF: Readonly<Record<string, SchemaResource['text']>> = {
  document: 'documentSchema',
  commands: 'commandsSchema',
}
const NOTES = 'notes'
const DEF_REFERENCE = /"#\/\$defs\/([^"/]+)"/g
const CHANGE_NOTICED = 'changeNoticed'
// Why: the page shows the pressed Agent API entry only after this word (AG-12 (2), CR-890).
const PAGE_ADMITTED = 'relayPageAdmitted'
const CANCELED = 'notifications/cancelled'
const LONGEST_TIMER_MS = 2 ** 31 - 1
// Why: shorter than the MCP client's request timeout, which restarts the relay and drops the page (DFC-3252).
const DEFAULT_CALL_DEADLINE_MS = 45_000
// Why: shorter than the call deadline, so a watch never runs into the client's timeout itself.
const LONGEST_WATCH_WAIT_MS = 40_000
// Why: a socket that never presents the key is closed, so a stray page cannot hold the slot (design-mcp-relay.md 3.2).
const FIRST_MESSAGE_DEADLINE_MS = 10_000
// Why: a page whose browser vanished without a close frame would hold the slot until the relay restarts; a ping every
// 15 s, two unanswered in a row, lets the page go, and a second page waits 5 s on one ping (AG-12 (3), CR-916).
const PAGE_LIVENESS_INTERVAL_MS = 15_000
const UNANSWERED_PINGS_TO_DROP = 2
const HELD_PAGE_PROBE_MS = 5_000

// <generated -- do not edit by hand>
// From docs/spec/_source/agent-api-members.json (table T-107, the members AM-36, AM-37, AM-30 the relay answers, the MCP-only keys of AM-17 and AM-11, AM-12, AM-13, AM-14, AM-15, AM-34).
// Spec: AM-36, AM-37, AM-30, AG-12
// Why: the relay answers the members named below from what it carries, so the members work before a page is connected (AG-12 (4)).
const READ_PAGE_URL = 'readPageUrl'
const OPEN_PAGE_IN_BROWSER = 'openPageInBrowser'
const READ_SCHEMA = 'readSchema'
// Spec: AM-17, AG-12
const WATCH_CHANGES = 'watchChanges'
const WAIT_MS_KEY = 'waitMilliseconds'
// Spec: AM-11, AM-12, AM-13, AM-14, AM-15, AM-34, AG-12
const FILE_NAME_KEY = 'fileName'
const OVERWRITE_KEY = 'canOverwrite'
const SAVED_EXTENSION_OF: Readonly<Record<string, string>> = {
  exportJson: '.json',
  exportMspdi: '.xml',
  exportSvg: '.svg',
  exportPng: '.png',
  exportEmbeddedHtml: '.html',
  exportFixLogTsv: '.tsv',
}
// Spec: AM-1, AG-1, AG-12
// Why: the relay compares its own version with the page's lower bounds, and the page's version with the two below (AG-12 (7)).
const AGENT_API_VERSION = '1.0.0'
const MINIMUM_PAGE_AGENT_API_VERSION = '1.0.0'
const RECOMMENDED_PAGE_AGENT_API_VERSION = '1.0.0'
// </generated>

const WEBSOCKET_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'
const WEBSOCKET_VERSION = '13'
const FIN_BIT = 0x80
const RSV_BITS = 0x70
const OPCODE_BITS = 0x0f
const MASK_BIT = 0x80
const LENGTH_BITS = 0x7f
const LENGTH_16_MARK = 126
const LENGTH_64_MARK = 127
const BASE_HEADER_BYTES = 2
const LENGTH_16_BYTES = 2
const LENGTH_64_BYTES = 8
const MASK_KEY_BYTES = 4
const LONGEST_16_LENGTH = 0xffff
const LONGEST_CONTROL_PAYLOAD = 125
const CLOSE_CODE_BYTES = 2
const OPCODE_CONTINUATION = 0x0
const OPCODE_TEXT = 0x1
const OPCODE_BINARY = 0x2
const OPCODE_CLOSE = 0x8
const OPCODE_PING = 0x9
const OPCODE_PONG = 0xa
const CLOSE_NORMAL = 1000
const CLOSE_GOING_AWAY = 1001
const CLOSE_PROTOCOL_ERROR = 1002
const CLOSE_UNSUPPORTED_DATA = 1003
const CLOSE_INVALID_PAYLOAD = 1007
const CLOSE_POLICY_VIOLATION = 1008
const CLOSE_MESSAGE_TOO_BIG = 1009
// Why: the largest answer a page sends is exportEmbeddedHtml -- the 2 MB page plus the document -- or a PNG;
// 64 MiB holds either many times over and still stops a page from filling the relay's memory (RVF-70).
const LONGEST_PAGE_MESSAGE_BYTES = 64 * 1024 * 1024
// Why: notices wait only until the next watchChanges; a client that never watches must not grow the list for ever.
const MOST_HELD_NOTICES = 1000

interface Frame {
  readonly fin: boolean
  readonly opcode: number
  readonly payload: Buffer
}

type FrameRead = { readonly frame: Frame; readonly used: number } | 'incomplete' | 'protocolError' | 'tooBig'

interface WebSocketLink {
  readonly socket: Socket
  readonly onText: (text: string) => void
  buffered: Buffer
  fragments: Buffer[] | null
  isClosing: boolean
  // Why: a pong or any other frame says the page lives; the count is compared before and after a ping (CR-916).
  heardChunks: number
  readonly heardWaiters: Set<() => void>
}

interface PageLiveness {
  readonly timer: ReturnType<typeof setInterval>
  heardAtPing: number | null
  unansweredPings: number
}

interface RelayState {
  readonly options: McpRelayOptions
  readonly key: string
  readonly host: string
  readonly origin: string
  readonly pageUrl: string
  page: WebSocketLink | null
  admissions: AdmissionMemory
  // Why: the name the MCP client gave in initialize (clientInfo.name); the page writes under it (ED-2).
  callerName: string | null
  liveness: PageLiveness | null
  readonly probeTimers: Set<ReturnType<typeof setTimeout>>
  // Why: a page taken after an earlier one in the same run is a reconnect; the next tool answer tells the AI (CR-916).
  hasTakenPage: boolean
  pageReconnectedAt: Date | null
  nextPageCallId: number
  readonly pageCalls: Map<number, (answer: RelayedAnswer | null) => void>
  isWatchSubscribed: boolean
  notices: unknown[]
  isDroppingNotices: boolean
  readonly noticeWaiters: Set<() => void>
  readonly sockets: Set<Socket>
  readonly mcpCancels: Map<string, () => void>
}

// Why: an MCP reply has the same JSON-RPC result-or-error shape as a relayed answer.
type McpReply = RelayedAnswer

/** @purity pure */
function payloadLengthOf(buffer: Buffer): { length: number; offset: number } | 'incomplete' | 'protocolError' {
  const mark = buffer[1]! & LENGTH_BITS
  if (mark < LENGTH_16_MARK) return { length: mark, offset: BASE_HEADER_BYTES }
  if (mark === LENGTH_16_MARK) {
    if (buffer.length < BASE_HEADER_BYTES + LENGTH_16_BYTES) return 'incomplete'
    return { length: buffer.readUInt16BE(BASE_HEADER_BYTES), offset: BASE_HEADER_BYTES + LENGTH_16_BYTES }
  }
  if (buffer.length < BASE_HEADER_BYTES + LENGTH_64_BYTES) return 'incomplete'
  const length = buffer.readBigUInt64BE(BASE_HEADER_BYTES)
  if (length > BigInt(Number.MAX_SAFE_INTEGER)) return 'protocolError'
  return { length: Number(length), offset: BASE_HEADER_BYTES + LENGTH_64_BYTES }
}

/** @purity pure */
function frameOf(buffer: Buffer): FrameRead {
  if (buffer.length < BASE_HEADER_BYTES) return 'incomplete'
  const first = buffer[0]!
  if ((first & RSV_BITS) !== 0 || (buffer[1]! & MASK_BIT) === 0) return 'protocolError'
  const measured = payloadLengthOf(buffer)
  if (typeof measured === 'string') return measured
  if (measured.length > LONGEST_PAGE_MESSAGE_BYTES) return 'tooBig'
  const payloadStart = measured.offset + MASK_KEY_BYTES
  const used = payloadStart + measured.length
  if (buffer.length < used) return 'incomplete'
  const mask = buffer.subarray(measured.offset, payloadStart)
  const payload = Buffer.alloc(measured.length)
  for (let index = 0; index < measured.length; index += 1) {
    payload[index] = buffer[payloadStart + index]! ^ mask[index % MASK_KEY_BYTES]!
  }
  return { frame: { fin: (first & FIN_BIT) !== 0, opcode: first & OPCODE_BITS, payload }, used }
}

/** @purity pure */
function encodedFrameOf(opcode: number, payload: Buffer): Buffer {
  const length = payload.length
  const extendedBytes =
    length < LENGTH_16_MARK ? 0 : length <= LONGEST_16_LENGTH ? LENGTH_16_BYTES : LENGTH_64_BYTES
  const header = Buffer.alloc(BASE_HEADER_BYTES + extendedBytes)
  header[0] = FIN_BIT | opcode
  if (extendedBytes === 0) {
    header[1] = length
  } else if (extendedBytes === LENGTH_16_BYTES) {
    header[1] = LENGTH_16_MARK
    header.writeUInt16BE(length, BASE_HEADER_BYTES)
  } else {
    header[1] = LENGTH_64_MARK
    header.writeBigUInt64BE(BigInt(length), BASE_HEADER_BYTES)
  }
  return Buffer.concat([header, payload])
}

/** @purity non-pure */
function sendText(link: WebSocketLink, text: string): void {
  if (link.isClosing) return
  link.socket.write(encodedFrameOf(OPCODE_TEXT, Buffer.from(text, 'utf8')))
}

/** @purity non-pure */
function closeWebSocket(link: WebSocketLink, code: number): void {
  if (link.isClosing) return
  link.isClosing = true
  const payload = Buffer.alloc(CLOSE_CODE_BYTES)
  payload.writeUInt16BE(code)
  link.socket.end(encodedFrameOf(OPCODE_CLOSE, payload))
}

/** @purity non-pure */
function deliverMessage(link: WebSocketLink, bytes: Buffer): void {
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    closeWebSocket(link, CLOSE_INVALID_PAYLOAD)
    return
  }
  link.onText(text)
}

/** @purity non-pure */
function handleControlFrame(link: WebSocketLink, frame: Frame): void {
  if (!frame.fin || frame.payload.length > LONGEST_CONTROL_PAYLOAD) {
    closeWebSocket(link, CLOSE_PROTOCOL_ERROR)
  } else if (frame.opcode === OPCODE_PING) {
    link.socket.write(encodedFrameOf(OPCODE_PONG, frame.payload))
  } else if (frame.opcode === OPCODE_CLOSE) {
    const code = frame.payload.length >= CLOSE_CODE_BYTES ? frame.payload.readUInt16BE(0) : CLOSE_NORMAL
    closeWebSocket(link, code)
  } else if (frame.opcode !== OPCODE_PONG) {
    closeWebSocket(link, CLOSE_PROTOCOL_ERROR)
  }
}

/** @purity non-pure */
function handleDataFrame(link: WebSocketLink, frame: Frame): void {
  if (frame.opcode === OPCODE_BINARY) {
    closeWebSocket(link, CLOSE_UNSUPPORTED_DATA)
    return
  }
  const starts = frame.opcode === OPCODE_TEXT
  const continues = frame.opcode === OPCODE_CONTINUATION
  if ((starts && link.fragments !== null) || (continues && link.fragments === null) || (!starts && !continues)) {
    closeWebSocket(link, CLOSE_PROTOCOL_ERROR)
    return
  }
  const fragments = [...(link.fragments ?? []), frame.payload]
  if (fragments.reduce((bytes, one) => bytes + one.length, 0) > LONGEST_PAGE_MESSAGE_BYTES) {
    closeWebSocket(link, CLOSE_MESSAGE_TOO_BIG)
    return
  }
  link.fragments = frame.fin ? null : fragments
  if (frame.fin) deliverMessage(link, Buffer.concat(fragments))
}

/** @purity non-pure */
function receiveChunk(link: WebSocketLink, chunk: Buffer): void {
  link.buffered = link.buffered.length === 0 ? chunk : Buffer.concat([link.buffered, chunk])
  while (!link.isClosing) {
    const read = frameOf(link.buffered)
    if (read === 'incomplete') return
    if (read === 'protocolError' || read === 'tooBig') {
      closeWebSocket(link, read === 'tooBig' ? CLOSE_MESSAGE_TOO_BIG : CLOSE_PROTOCOL_ERROR)
      return
    }
    link.buffered = link.buffered.subarray(read.used)
    if (read.frame.opcode >= OPCODE_CLOSE) handleControlFrame(link, read.frame)
    else handleDataFrame(link, read.frame)
  }
}

/** @purity non-pure */
function openWebSocket(socket: Socket, onText: (text: string) => void, onClosed: () => void): WebSocketLink {
  const link: WebSocketLink = {
    socket, onText, buffered: Buffer.alloc(0), fragments: null, isClosing: false, heardChunks: 0, heardWaiters: new Set(),
  }
  socket.setNoDelay(true)
  socket.on('data', /** @purity non-pure */ (chunk: Buffer) => {
    link.heardChunks += 1
    for (const heard of [...link.heardWaiters]) heard()
    receiveChunk(link, chunk)
  })
  // Trap: the http server keeps its sockets half-open, so without this a page that goes
  // away with no close frame never fires 'close' and stays the connected page.
  socket.on('end', () => socket.destroy())
  socket.on('error', () => socket.destroy())
  socket.on('close', onClosed)
  return link
}

type RelayLogLevel = 'error' | 'warn' | 'info'

// Why: one stderr channel carries all three levels (design-mcp-relay 3.1), so the level leads the line.
/** @purity non-pure */
function logAt(state: RelayState, level: RelayLogLevel, text: string): void {
  state.options.log(`GRS Relay [${level}]: ${text}`)
}

/** @purity non-pure */
function writeMcp(state: RelayState, message: Record<string, unknown>): void {
  state.options.output.write(`${JSON.stringify({ jsonrpc: JSON_RPC_VERSION, ...message })}\n`)
}

/** @purity pure */
function relayedAnswerOf(message: Record<string, unknown>): RelayedAnswer {
  const { error } = message
  if (!isPlainRecord(error)) return { result: message['result'] }
  return {
    error: {
      code: typeof error['code'] === 'number' ? error['code'] : INTERNAL_ERROR,
      message: typeof error['message'] === 'string' ? error['message'] : '',
    },
  }
}

/** @purity non-pure */
function wakeNoticeWaiters(state: RelayState): void {
  for (const wake of [...state.noticeWaiters]) wake()
}

/** @purity non-pure */
function dropOldestNotice(state: RelayState): void {
  if (!state.isDroppingNotices) {
    logAt(state, 'warn', `${String(MOST_HELD_NOTICES)} change notices wait for watchChanges; the oldest are dropped`)
  }
  state.isDroppingNotices = true
  state.notices = state.notices.slice(1)
}

/** @purity non-pure */
function handlePageMessage(state: RelayState, text: string): void {
  const message = parsedJsonOf(text)
  if (!isPlainRecord(message)) return
  if (message['method'] === CHANGE_NOTICED) {
    if (state.notices.length >= MOST_HELD_NOTICES) dropOldestNotice(state)
    state.notices.push(message['params'])
    wakeNoticeWaiters(state)
    return
  }
  const id = message['id']
  if (typeof id !== 'number') return
  const settle = state.pageCalls.get(id)
  if (settle === undefined) return
  state.pageCalls.delete(id)
  settle(relayedAnswerOf(message))
}

type TakenAdmission = Extract<PageAdmission, { readonly kind: 'taken' }>

// Spec: AG-12
/** @purity non-pure */
function presentKey(state: RelayState, link: WebSocketLink, text: string): void {
  const presented = presentedKeyOf(text)
  const versions = { relayAgentApiVersion: AGENT_API_VERSION, minimumPageAgentApiVersion: MINIMUM_PAGE_AGENT_API_VERSION, recommendedPageAgentApiVersion: RECOMMENDED_PAGE_AGENT_API_VERSION }
  const admission = pageAdmissionOf(state.key, presented, versions)
  if (admission.kind === 'wrongKey' || presented === null) {
    logAt(state, 'warn', 'refused a page link without the right key')
    closeWebSocket(link, CLOSE_POLICY_VIOLATION)
  } else if (admission.kind === 'refusedForVersion') {
    state.admissions = admissionMemoryAfter(state.admissions, admission, state.page !== null)
    logAt(state, 'warn', refusalLogLineOf(admission, presented, versions))
    closeWebSocket(link, admission.closeCode)
  } else if (state.page !== null) {
    probeHeldPage(state, state.page, link, admission, presented, versions)
  } else {
    takePage(state, link, admission, presented, versions)
  }
}

// Spec: AG-12, ED-2, RS-106
/** @purity non-pure */
function takePage(state: RelayState, link: WebSocketLink, admission: TakenAdmission, presented: PresentedKey, versions: RelayVersions): void {
  state.admissions = admissionMemoryAfter(state.admissions, admission, false)
  state.page = link
  if (state.hasTakenPage) state.pageReconnectedAt = (state.options.now ?? (() => new Date()))()
  state.hasTakenPage = true
  const params = admittedParamsOf(admission, versions, state.callerName)
  sendText(link, JSON.stringify({ jsonrpc: JSON_RPC_VERSION, method: PAGE_ADMITTED, params }))
  watchPageLiveness(state, link)
  logAt(state, 'info', `a page connected (pageAgentApiVersion ${String(presented.pageAgentApiVersion)}, pageBuiltAt ${String(presented.pageBuiltAt)})`)
}

/** @purity non-pure */
function sendPing(link: WebSocketLink): void {
  if (link.isClosing || link.socket.destroyed) return
  link.socket.write(encodedFrameOf(OPCODE_PING, Buffer.alloc(0)))
}

// Spec: AG-12
// Why: a page that answers nothing is gone; its socket is cut at once, since a vanished browser never ends it (CR-916).
/** @purity non-pure */
function dropSilentPage(state: RelayState, link: WebSocketLink, why: string): void {
  logAt(state, 'warn', why)
  closeWebSocket(link, CLOSE_GOING_AWAY)
  link.socket.destroy()
  dropPage(state, link)
}

// Spec: AG-12
// Why: the browser answers a ping itself, so the page's script adds no word to the link (design-mcp-relay.md 5, CR-916).
/** @purity non-pure */
function watchPageLiveness(state: RelayState, link: WebSocketLink): void {
  const liveness: PageLiveness = {
    timer: setInterval(/** @purity non-pure */ () => {
      if (state.page !== link) return
      const isUnanswered = liveness.heardAtPing !== null && link.heardChunks === liveness.heardAtPing
      liveness.unansweredPings = isUnanswered ? liveness.unansweredPings + 1 : 0
      if (liveness.unansweredPings >= UNANSWERED_PINGS_TO_DROP) {
        dropSilentPage(state, link, `the page answered no ping ${String(UNANSWERED_PINGS_TO_DROP)} times in a row; the page is let go`)
        return
      }
      liveness.heardAtPing = link.heardChunks
      sendPing(link)
    }, state.options.pageLivenessIntervalMs ?? PAGE_LIVENESS_INTERVAL_MS),
    heardAtPing: null,
    unansweredPings: 0,
  }
  state.liveness = liveness
}

// Spec: AG-12
// Why: a second page with the right key and version asks first whether the held page lives: a tab that is open
// answers and the second page is refused as before; a page that vanished answers nothing and the second one is taken.
/** @purity non-pure */
function probeHeldPage(
  state: RelayState,
  held: WebSocketLink,
  link: WebSocketLink,
  admission: TakenAdmission,
  presented: PresentedKey,
  versions: RelayVersions,
): void {
  /** @purity non-pure */
  const decide = (isHeard: boolean): void => {
    clearTimeout(timer)
    state.probeTimers.delete(timer)
    held.heardWaiters.delete(onHeard)
    if (link.isClosing || link.socket.destroyed) return
    if (!isHeard && state.page === held) {
      dropSilentPage(state, held, 'the connected page answered no ping while a second page asked to connect; the second page is taken')
    }
    if (state.page === null) {
      takePage(state, link, admission, presented, versions)
      return
    }
    logAt(state, 'warn', 'refused a second page; the first one stays connected')
    closeWebSocket(link, CLOSE_POLICY_VIOLATION)
  }
  const onHeard = (): void => decide(true)
  const timer = setTimeout(() => decide(false), state.options.heldPageProbeMs ?? HELD_PAGE_PROBE_MS)
  state.probeTimers.add(timer)
  held.heardWaiters.add(onHeard)
  sendPing(held)
}

/** @purity non-pure */
function dropPage(state: RelayState, link: WebSocketLink): void {
  if (state.page !== link) return
  if (state.liveness !== null) clearInterval(state.liveness.timer)
  state.liveness = null
  state.page = null
  state.isWatchSubscribed = false
  state.notices = []
  const settles = [...state.pageCalls.values()]
  state.pageCalls.clear()
  for (const settle of settles) settle(null)
  wakeNoticeWaiters(state)
  logAt(state, 'info', 'the page disconnected')
}

/** @purity pure */
function upgradeRefusalOf(state: RelayState, request: IncomingMessage): number | null {
  const { headers } = request
  const status = httpStatusOf(state, request)
  if (status !== HTTP_OK) return status
  if (!isTakenOrigin(state.origin, headers.origin)) return HTTP_FORBIDDEN
  const upgradesToWebSocket = headers.upgrade?.toLowerCase() === 'websocket'
  const versionMatches = headers['sec-websocket-version'] === WEBSOCKET_VERSION
  if (!upgradesToWebSocket || !versionMatches || headers['sec-websocket-key'] === undefined) {
    return HTTP_BAD_REQUEST
  }
  return null
}

/** @purity non-pure */
function refuseHttp(socket: Socket, status: number): void {
  socket.end(
    `HTTP/1.1 ${status} ${STATUS_CODES[status] ?? ''}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`,
  )
}

// Spec: AG-12
/** @purity non-pure */
function acceptUpgrade(state: RelayState, request: IncomingMessage, socket: Socket, head: Buffer): void {
  const refusal = upgradeRefusalOf(state, request)
  if (refusal !== null) {
    refuseHttp(socket, refusal)
    return
  }
  const accept = createHash('sha1')
    .update(`${request.headers['sec-websocket-key'] ?? ''}${WEBSOCKET_GUID}`)
    .digest('base64')
  socket.write(
    `HTTP/1.1 ${HTTP_SWITCHING_PROTOCOLS} ${STATUS_CODES[HTTP_SWITCHING_PROTOCOLS] ?? ''}\r\n` +
      `Upgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
  )
  let hasPresentedKey = false
  const link = openWebSocket(
    socket,
    /** @purity non-pure */ (text) => {
      if (hasPresentedKey) {
        if (state.page === link) handlePageMessage(state, text)
        return
      }
      hasPresentedKey = true
      clearTimeout(deadline)
      presentKey(state, link, text)
    },
    /** @purity non-pure */ () => {
      clearTimeout(deadline)
      dropPage(state, link)
    },
  )
  const deadline = setTimeout(/** @purity non-pure */ () => {
    logAt(state, 'warn', 'refused a page link that presented no key in time')
    closeWebSocket(link, CLOSE_POLICY_VIOLATION)
  }, state.options.firstMessageDeadlineMs ?? FIRST_MESSAGE_DEADLINE_MS)
  if (head.length > 0) receiveChunk(link, head)
}

/** @purity pure */
function httpStatusOf(state: RelayState, request: IncomingMessage): number {
  if (request.headers.host !== state.host) return HTTP_FORBIDDEN
  if (request.url !== PAGE_PATH) return HTTP_NOT_FOUND
  if (request.method !== 'GET') return HTTP_METHOD_NOT_ALLOWED
  return HTTP_OK
}

// Spec: AG-12
/** @purity non-pure */
function answerHttp(state: RelayState, request: IncomingMessage, response: ServerResponse): void {
  const status = httpStatusOf(state, request)
  if (status !== HTTP_OK) {
    const allow = status === HTTP_METHOD_NOT_ALLOWED ? { allow: 'GET' } : {}
    response.writeHead(status, { ...allow, 'content-length': '0', connection: 'close' })
    response.end()
    return
  }
  const { pageHtml } = state.options
  response.writeHead(HTTP_OK, {
    'content-type': HTML_CONTENT_TYPE,
    'content-length': String(pageHtml.byteLength),
    'cache-control': 'no-store',
  })
  response.end(pageHtml)
}

// Spec: AG-12
// Trap: the id leaves pageCalls at the deadline, so a late answer finds no one and is dropped.
/** @purity non-pure */
function pageAnswerOf(
  state: RelayState,
  callId: number,
  deadlineMs: number,
  canceled: Promise<null>,
): Promise<RelayedAnswer | null | 'timedOut'> {
  return new Promise(/** @purity non-pure */ (resolve) => {
    const timer = setTimeout(/** @purity non-pure */ () => {
      state.pageCalls.delete(callId)
      resolve('timedOut')
    }, Math.min(deadlineMs, LONGEST_TIMER_MS))
    state.pageCalls.set(callId, /** @purity non-pure */ (received) => {
      clearTimeout(timer)
      resolve(received)
    })
    void canceled.then(/** @purity non-pure */ () => {
      clearTimeout(timer)
      state.pageCalls.delete(callId)
    })
  })
}

type PageReply = { readonly answer: RelayedAnswer } | { readonly unanswered: McpToolResult }

/** @purity non-pure */
function pageReplyOf(state: RelayState, call: RelayedCall, canceled: Promise<null>): Promise<PageReply> {
  const page = state.page
  if (page === null) return Promise.resolve({ unanswered: pageNotConnectedResult(state.pageUrl) })
  const callId = state.nextPageCallId
  state.nextPageCallId += 1
  const deadlineMs = state.options.callDeadlineMs ?? DEFAULT_CALL_DEADLINE_MS
  const answer = pageAnswerOf(state, callId, deadlineMs, canceled)
  const caller = state.callerName === null ? {} : { callerName: state.callerName }
  sendText(page, JSON.stringify({ jsonrpc: JSON_RPC_VERSION, id: callId, method: call.member, params: call.params, ...caller }))
  return answer.then(/** @purity non-pure */ (received): PageReply => {
    if (received === 'timedOut') return { unanswered: relayTimedOutResult(call.member, deadlineMs) }
    if (received === null) return { unanswered: pageNotConnectedResult(state.pageUrl) }
    if ('error' in received) logAt(state, 'error', `${call.member} failed in the page: ${received.error.message}`)
    return { answer: received }
  })
}

/** @purity non-pure */
async function pageResultOf(state: RelayState, call: RelayedCall, canceled: Promise<null>): Promise<McpToolResult> {
  const reply = await pageReplyOf(state, call, canceled)
  return 'unanswered' in reply ? reply.unanswered : mcpToolResultOf(call.member, reply.answer)
}

// Why: Windows opens these as devices whatever extension follows; `:` would open an alternate data stream.
const DEVICE_NAME = /^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³]|conin\$|conout\$)$/i
const FORBIDDEN_CHARACTERS = /[<>:"|?*\u0000-\u001f]/
const PATH_SEPARATORS = /[\\/]/
const LONGEST_NAME_PART = 255
const BAK_SUFFIX = '.bak'
const TEMP_NAME_BYTES = 6
// Why: the page hands a PNG over as base64 (AM-14 in relayed-call.ts); every other format is text.
const BASE64_EXTENSION = '.png'

/** @purity pure */
function namePartProblemOf(part: string): string | null {
  if (part === '' || part === '.' || part === '..') return 'must not hold an empty part, "." or ".."'
  if (part.length > LONGEST_NAME_PART) return `must not hold a part longer than ${LONGEST_NAME_PART} characters`
  if (/[. ]$/.test(part)) return 'must not hold a part ending in a dot or a space'
  if (DEVICE_NAME.test(part.split('.')[0]!.trimEnd())) return `must not name the device "${part}"`
  return null
}

// Spec: AG-12
/** @purity pure */
function saveNameProblemOf(fileName: unknown, extension: string): string | null {
  if (typeof fileName !== 'string' || fileName === '') return 'fileName must be a non-empty string'
  if (FORBIDDEN_CHARACTERS.test(fileName) || PATH_SEPARATORS.test(fileName[0]!)) {
    return 'fileName must be relative to the save folder: no drive, no leading slash, no ":" and none of < > " | ? *'
  }
  for (const part of fileName.split(PATH_SEPARATORS)) {
    const problem = namePartProblemOf(part)
    if (problem !== null) return `fileName ${problem}`
  }
  return fileName.toLowerCase().endsWith(extension) ? null : `fileName must end in ${extension}`
}

/** @purity pure */
function isInside(folder: string, path: string): boolean {
  const way = relative(folder, path)
  return way !== '' && !way.startsWith(`..${sep}`) && way !== '..' && !isAbsolute(way)
}

// Why: `path` is absolute and is what the AI is told (AV-21 savedFilePath), so it can tell the person where the file is.
interface SaveTarget {
  readonly path: string
  readonly isExisting: boolean
}

/** @purity non-pure */
async function realFolderOf(folder: string): Promise<string | McpToolResult> {
  try {
    await mkdir(folder, { recursive: true })
    return await realpath(folder)
  } catch (error) {
    return relayRefusalResult('saveFolderUnavailable', `The save folder ${folder} cannot be made or read: ${String(error)}`)
  }
}

// Spec: AG-12
// Trap: the real path is checked, not the name: a link or junction inside the folder can lead out of it.
/** @purity non-pure */
async function saveTargetOf(options: McpRelayOptions, fileName: string): Promise<SaveTarget | McpToolResult> {
  const folder = await realFolderOf(resolve(options.saveFolder || join(homedir(), 'Documents', 'GRS')))
  if (typeof folder !== 'string') return folder
  const named = resolve(folder, fileName)
  const leadsOut = relayRefusalResult('badFileName', `fileName ${fileName} leads out of the save folder`)
  if (!isInside(folder, named)) return leadsOut
  const parent = await realFolderOf(dirname(named))
  if (typeof parent !== 'string') return parent
  const path = join(parent, basename(named))
  if (!isInside(folder, path)) return leadsOut
  const held = await lstatOrAbsent(path)
  if (held !== null && !held.isFile()) {
    return relayRefusalResult('badFileName', `fileName ${fileName} names a folder or a link, not a file`)
  }
  return { path, isExisting: held !== null }
}

/** @purity pure */
function fileExistsResult(target: SaveTarget): McpToolResult {
  return relayRefusalResult(
    'fileExists',
    `${target.path} already exists. Ask the person whether to replace the file, ` +
      'then call again with canOverwrite true; the old file is kept as .bak.',
  )
}

// Why: only a missing file is "absent"; any other failure (no permission, a broken disk) is the caller's error.
/** @purity non-pure */
async function lstatOrAbsent(path: string): Promise<Awaited<ReturnType<typeof lstat>> | null> {
  try {
    return await lstat(path)
  } catch (error) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') return null
    throw error
  }
}

// Spec: AG-12, AV-21
// Why: the new bytes go to a temporary file first, so a write that stops half way leaves the old file whole.
/** @purity non-pure */
async function writeSaveTarget(target: SaveTarget, bytes: Buffer): Promise<McpToolResult> {
  const temporary = join(dirname(target.path), `.${basename(target.path)}.${randomBytes(TEMP_NAME_BYTES).toString('hex')}.tmp`)
  try {
    await writeFile(temporary, bytes, { flag: 'wx' })
    if (target.isExisting) await rename(target.path, `${target.path}${BAK_SUFFIX}`)
    await rename(temporary, target.path)
  } catch (error) {
    // Why: the write's own error is the one told; a temporary that was never made has nothing to remove.
    await unlink(temporary).catch(() => undefined)
    return relayRefusalResult('saveFolderUnavailable', `${target.path} could not be written: ${String(error)}`)
  }
  const saved = { isAccepted: true, savedFilePath: target.path, bytes: bytes.length, backupFilePath: target.isExisting ? `${target.path}${BAK_SUFFIX}` : null }
  return { content: [{ type: 'text', text: JSON.stringify(saved) }], structuredContent: saved }
}

// Spec: AG-12, AM-11, AM-12, AM-13, AM-14, AM-15
// Trap: the target is judged again after the page answers; a file may have appeared in the meantime.
/** @purity non-pure */
async function saveResultOf(
  state: RelayState,
  call: RelayedCall,
  toolArguments: Record<string, unknown>,
  canceled: Promise<null>,
): Promise<McpToolResult> {
  const extension = SAVED_EXTENSION_OF[call.member]!
  const fileName = toolArguments[FILE_NAME_KEY]
  const problem = saveNameProblemOf(fileName, extension)
  if (problem !== null) return relayRefusalResult('badFileName', problem)
  const mayReplace = toolArguments[OVERWRITE_KEY] === true || state.options.confirmsBeforeOverwrite === false
  /** @purity non-pure */
  const judged = async (): Promise<SaveTarget | McpToolResult> => {
    const target = await saveTargetOf(state.options, fileName as string)
    return 'path' in target && target.isExisting && !mayReplace ? fileExistsResult(target) : target
  }
  const before = await judged()
  if (!('path' in before)) return before
  const reply = await pageReplyOf(state, call, canceled)
  if ('unanswered' in reply) return reply.unanswered
  const exported = 'result' in reply.answer && isPlainRecord(reply.answer.result) ? reply.answer.result : {}
  const value = exported['value']
  if (exported['isAccepted'] !== true || typeof value !== 'string') return mcpToolResultOf(call.member, reply.answer)
  const target = await judged()
  if (!('path' in target)) return target
  return writeSaveTarget(target, Buffer.from(value, extension === BASE64_EXTENSION ? 'base64' : 'utf8'))
}

/** @purity non-pure */
function noticeOrTimeout(state: RelayState, waitMilliseconds: number, canceled: Promise<null>): Promise<void> {
  return new Promise(/** @purity non-pure */ (resolve) => {
    /** @purity non-pure */
    const done = (): void => {
      clearTimeout(timer)
      state.noticeWaiters.delete(done)
      resolve()
    }
    const timer = setTimeout(done, Math.min(waitMilliseconds, LONGEST_TIMER_MS))
    state.noticeWaiters.add(done)
    void canceled.then(done)
  })
}

/** @purity pure */
function waitMillisecondsOf(toolArguments: unknown): number {
  const wait = isPlainRecord(toolArguments) ? toolArguments[WAIT_MS_KEY] : undefined
  return typeof wait === 'number' && Number.isFinite(wait) && wait > 0 ? Math.min(wait, LONGEST_WATCH_WAIT_MS) : 0
}

// Spec: AG-12, AG-6
/** @purity non-pure */
async function watchResultOf(
  state: RelayState,
  call: RelayedCall,
  waitMilliseconds: number,
  canceled: Promise<null>,
): Promise<McpToolResult> {
  const page = state.page
  if (page === null) return pageNotConnectedResult(state.pageUrl)
  if (!state.isWatchSubscribed) {
    state.isWatchSubscribed = true
    const subscribed = await pageResultOf(state, call, canceled)
    if (state.page !== page) return pageNotConnectedResult(state.pageUrl)
    if (subscribed.isError === true || subscribed.structuredContent?.['isAccepted'] === false) {
      state.isWatchSubscribed = false
      return subscribed
    }
  }
  if (state.notices.length === 0 && waitMilliseconds > 0) await noticeOrTimeout(state, waitMilliseconds, canceled)
  if (state.page !== page) return pageNotConnectedResult(state.pageUrl)
  const notices = state.notices
  state.notices = []
  state.isDroppingNotices = false
  return mcpToolResultOf(WATCH_CHANGES, { result: { notices } })
}

/** @purity non-pure */
async function toolCallReplyOf(state: RelayState, id: unknown, params: unknown): Promise<McpReply | null> {
  const name = isPlainRecord(params) ? params['name'] : undefined
  const toolArguments = isPlainRecord(params) ? params['arguments'] : undefined
  if (typeof name !== 'string') return { error: { code: INVALID_PARAMS, message: 'tools/call needs a tool name' } }
  if (name === READ_SCHEMA) return { result: schemaToolResultOf(state.options, toolArguments) }
  if (name === READ_PAGE_URL) return { result: mcpToolResultOf(name, { result: { pageUrl: state.pageUrl, ...connectionStatusOf(state.admissions, state.page !== null) } }) }
  if (name === OPEN_PAGE_IN_BROWSER) return { result: await openPageResultOf(state, OPEN_PAGE_IN_BROWSER, () => connectionStatusOf(state.admissions, state.page !== null)) }
  const isSaving = Object.prototype.hasOwnProperty.call(SAVED_EXTENSION_OF, name)
  // Why: the save keys are the relay's own (AG-12 (9)); the page is never handed them.
  const call = relayedCallOf(isPlainRecord(toolArguments) && !isSaving ? { name, arguments: toolArguments } : { name })
  if (call === null) return { error: { code: INVALID_PARAMS, message: `Unknown tool: ${name}` } }
  const saves = isSaving && isPlainRecord(toolArguments) && toolArguments[FILE_NAME_KEY] !== undefined
  const cancelKey = JSON.stringify(id)
  let cancel = (): void => undefined
  const canceled = new Promise<null>(/** @purity non-pure */ (resolve) => {
    cancel = () => resolve(null)
  })
  state.mcpCancels.set(cancelKey, cancel)
  const work =
    call.member === WATCH_CHANGES
      ? watchResultOf(state, call, waitMillisecondsOf(toolArguments), canceled)
      : saves
        ? saveResultOf(state, call, toolArguments, canceled)
        : pageResultOf(state, call, canceled)
  try {
    const result = await Promise.race([work, canceled])
    return result === null ? null : { result }
  } finally {
    state.mcpCancels.delete(cancelKey)
  }
}

// Spec: ED-2, AG-12
// Why: the writer name the AI gave when it connected; a blank name, or one longer than the stamp's Editor name may
// be, is no name, so the page writes as the unnamed agent writer.
/** @purity pure */
function clientNameOf(params: unknown): string | null {
  const info = isPlainRecord(params) ? params['clientInfo'] : undefined
  const name = isPlainRecord(info) ? info['name'] : undefined
  if (typeof name !== 'string') return null
  const trimmed = name.trim()
  return trimmed === '' || trimmed.length > CALLER_NAME_MAX_LENGTH ? null : trimmed
}

/** @purity pure */
function initializeResultOf(params: unknown): Record<string, unknown> {
  const requested = isPlainRecord(params) ? params['protocolVersion'] : undefined
  return {
    protocolVersion: typeof requested === 'string' ? requested : DEFAULT_PROTOCOL_VERSION,
    capabilities: { tools: {}, resources: {} },
    serverInfo: { name: RELAY_NAME, version: RELAY_VERSION },
    instructions: mcpInstructions(),
  }
}

// Spec: AG-12
/** @purity pure */
function schemaResourceOf(resource: SchemaResource, options: McpRelayOptions): Record<string, unknown> {
  return {
    uri: resource.uri,
    name: resource.name,
    title: resource.title,
    description: resource.description,
    mimeType: SCHEMA_MIME_TYPE,
    size: Buffer.byteLength(options[resource.text], 'utf8'),
  }
}

// Why: one line per definition is enough to choose from; the whole description stays in the definition.
/** @purity pure */
function aboutOf(definition: unknown): string {
  const text = isPlainRecord(definition) && typeof definition['description'] === 'string' ? definition['description'] : ''
  const end = text.search(/\.(\s|$)/)
  return end < 0 ? text : text.slice(0, end + 1)
}

/** @purity pure */
function recordAt(value: unknown, key: string): Record<string, unknown> {
  const held = isPlainRecord(value) ? value[key] : undefined
  return isPlainRecord(held) ? held : {}
}

// Why: the page the relay serves is built with these schemas, so the version printed here is the page's (CR-802).
/** @purity pure */
function schemaPartOf(options: McpRelayOptions, part: string, defs: readonly string[] | undefined, note: string | null): string {
  const schema = parsedJsonOf(options[SCHEMA_TEXT_OF[part]!])
  const all = recordAt(schema, '$defs')
  const head = { part, grsJsonVersion: grsJsonVersionOf(options.documentSchema), ...(note === null ? {} : { note }) }
  if (defs === undefined) {
    return JSON.stringify({
      ...head,
      topLevelKeys: Object.keys(recordAt(schema, 'properties')),
      defs: Object.entries(all).map(([name, definition]) => ({ name, about: aboutOf(definition) })),
      next: 'Call readSchema again with defs naming the definitions you need, or with returnsWholeSchema true for the whole text.',
    })
  }
  const picked = Object.fromEntries(defs.filter((name) => Object.hasOwn(all, name)).map((name) => [name, all[name]]))
  const named = new Set(Array.from(JSON.stringify(picked).matchAll(DEF_REFERENCE), (found) => found[1]!))
  return JSON.stringify({
    ...head,
    defs: picked,
    refersTo: [...named].filter((name) => !Object.hasOwn(picked, name)),
    unknown: defs.filter((name) => !Object.hasOwn(all, name)),
  })
}

/** @purity pure */
function isStringList(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every((one) => typeof one === 'string')
}

/** @purity pure */
function schemaToolResultOf(options: McpRelayOptions, toolArguments: unknown): McpToolResult {
  const given = isPlainRecord(toolArguments) ? toolArguments : {}
  const { part, defs, returnsWholeSchema, requestedGrsJsonVersion } = given
  const isSchema = typeof part === 'string' && Object.hasOwn(SCHEMA_TEXT_OF, part)
  if (!isSchema && part !== NOTES) {
    return relayRefusalResult('malformedRequest', "readSchema takes part: 'document', 'commands' or 'notes'")
  }
  if ((defs !== undefined && !isStringList(defs)) || (returnsWholeSchema !== undefined && typeof returnsWholeSchema !== 'boolean')) {
    return relayRefusalResult('malformedRequest', 'readSchema takes defs as a list of names and returnsWholeSchema as true or false')
  }
  const requested = requestedVersionReading(grsJsonVersionOf(options.documentSchema), requestedGrsJsonVersion)
  if (requested.kind === 'refused') return requested.result
  const noted = versionNoteContent(requested.note)
  if (!isSchema) return { content: [{ type: 'text', text: schemaNotes() }, ...noted] }
  if (returnsWholeSchema === true) return { content: [{ type: 'text', text: options[SCHEMA_TEXT_OF[part]!] }, ...noted] }
  return { content: [{ type: 'text', text: schemaPartOf(options, part, defs, requested.note) }] }
}

// Spec: AG-12
/** @purity pure */
function resourceReadReplyOf(options: McpRelayOptions, params: unknown): McpReply {
  const uri = isPlainRecord(params) ? params['uri'] : undefined
  if (typeof uri !== 'string') return { error: { code: INVALID_PARAMS, message: 'resources/read needs a uri' } }
  const resource = SCHEMA_RESOURCES.find((one) => one.uri === uri)
  if (resource === undefined) return { error: { code: RESOURCE_NOT_FOUND, message: `Resource not found: ${uri}` } }
  return { result: { contents: [{ uri, mimeType: SCHEMA_MIME_TYPE, text: options[resource.text] }] } }
}

/** @purity non-pure */
function mcpReplyOf(state: RelayState, id: unknown, method: string, params: unknown): McpReply | Promise<McpReply | null> {
  switch (method) {
    case 'initialize':
      state.callerName = clientNameOf(params)
      return { result: initializeResultOf(params) }
    case 'ping':
      return { result: {} }
    case 'tools/list':
      return { result: { tools: mcpToolList() } }
    case 'tools/call':
      return toolCallReplyOf(state, id, params).then((reply) => withReconnectNote(state, reply))
    case 'resources/list':
      return { result: { resources: SCHEMA_RESOURCES.map((one) => schemaResourceOf(one, state.options)) } }
    case 'resources/templates/list':
      return { result: { resourceTemplates: [] } }
    case 'resources/read':
      return resourceReadReplyOf(state.options, params)
    default:
      return { error: { code: METHOD_NOT_FOUND, message: `Unknown method: ${method}` } }
  }
}

// Spec: AG-12
// Why: GRS Relay cannot write in the person's chat, so the first tool answer after a reconnect asks the AI to say so,
// once; the address leaves out the key, which would stay in the chat (design-mcp-relay.md 3.1, CR-916).
/** @purity non-pure */
function withReconnectNote(state: RelayState, reply: McpReply | null): McpReply | null {
  const reconnectedAt = state.pageReconnectedAt
  if (reconnectedAt === null || reply === null || !('result' in reply) || !isPlainRecord(reply.result)) return reply
  const result = reply.result as unknown as McpToolResult
  if (!Array.isArray(result.content)) return reply
  state.pageReconnectedAt = null
  const note = pageReconnectedNote(localIsoTimeOf(reconnectedAt), `${state.origin}/`)
  return { result: { ...result, content: [...result.content, { type: 'text', text: note }] } }
}

/** @purity non-pure */
async function answerMcpRequest(state: RelayState, id: unknown, method: string, params: unknown): Promise<void> {
  const reply = await mcpReplyOf(state, id, method, params)
  if (reply !== null) writeMcp(state, { id, ...reply })
}

/** @purity non-pure */
function handleMcpNotification(state: RelayState, method: string, params: unknown): void {
  if (method !== CANCELED || !isPlainRecord(params)) return
  state.mcpCancels.get(JSON.stringify(params['requestId']))?.()
}

// Spec: AG-12
/** @purity non-pure */
function handleMcpLine(state: RelayState, line: string): void {
  const message = parsedJsonOf(line)
  if (message === undefined) {
    writeMcp(state, { id: null, error: { code: PARSE_ERROR, message: 'Parse error' } })
    return
  }
  if (!isPlainRecord(message)) {
    writeMcp(state, { id: null, error: { code: INVALID_REQUEST, message: 'Invalid request' } })
    return
  }
  const { id, method, params } = message
  if (typeof method !== 'string') return
  if (id === undefined) {
    handleMcpNotification(state, method, params)
    return
  }
  answerMcpRequest(state, id, method, params).catch(/** @purity non-pure */ (error: unknown) => {
    logAt(state, 'error', `${method} failed: ${String(error)}`)
    writeMcp(state, { id, error: { code: INTERNAL_ERROR, message: String(error) } })
  })
}

/** @purity non-pure */
function readMcpInput(state: RelayState): () => void {
  const { input } = state.options
  let unread = ''
  /** @purity non-pure */
  const onData = (chunk: string | Buffer): void => {
    unread += typeof chunk === 'string' ? chunk : chunk.toString('utf8')
    let newline = unread.indexOf('\n')
    while (newline >= 0) {
      const line = unread.slice(0, newline).replace(/\r$/, '')
      unread = unread.slice(newline + 1)
      if (line.trim() !== '') handleMcpLine(state, line)
      newline = unread.indexOf('\n')
    }
  }
  input.setEncoding('utf8')
  input.on('data', onData)
  return /** @purity non-pure */ () => {
    input.removeListener('data', onData)
  }
}

/** @purity non-pure */
function listenOnLoopback(server: Server): Promise<number> {
  return new Promise(/** @purity non-pure */ (resolve, reject) => {
    server.once('error', reject)
    server.listen(ANY_FREE_PORT, LOOPBACK, /** @purity non-pure */ () => {
      server.removeListener('error', reject)
      resolve((server.address() as AddressInfo).port)
    })
  })
}

/** @purity non-pure */
function closeRelay(state: RelayState, server: Server, stopReading: () => void): Promise<void> {
  stopReading()
  for (const timer of state.probeTimers) clearTimeout(timer)
  state.probeTimers.clear()
  const page = state.page
  if (page !== null) {
    closeWebSocket(page, CLOSE_GOING_AWAY)
    dropPage(state, page)
  }
  for (const socket of state.sockets) socket.destroy()
  return new Promise((resolve) => server.close(() => resolve()))
}

// Spec: AG-12, FR-150
/** @purity non-pure */
export async function startMcpRelay(options: McpRelayOptions): Promise<McpRelay> {
  const server = createServer()
  const port = await listenOnLoopback(server)
  const host = `${LOOPBACK}:${port}`
  const key = randomBytes(KEY_BYTES).toString('base64url')
  const state: RelayState = {
    options,
    key,
    host,
    origin: `http://${host}`,
    pageUrl: `http://${host}/#${key}`,
    page: null,
    admissions: FIRST_ADMISSION_MEMORY,
    callerName: null,
    liveness: null,
    probeTimers: new Set(),
    hasTakenPage: false,
    pageReconnectedAt: null,
    nextPageCallId: 1,
    pageCalls: new Map(),
    isWatchSubscribed: false,
    notices: [],
    isDroppingNotices: false,
    noticeWaiters: new Set(),
    sockets: new Set(),
    mcpCancels: new Map(),
  }
  server.on('connection', /** @purity non-pure */ (socket: Socket) => {
    state.sockets.add(socket)
    socket.on('close', () => state.sockets.delete(socket))
  })
  server.on('request', (request, response) => answerHttp(state, request, response))
  server.on('upgrade', (request, socket, head) => acceptUpgrade(state, request, socket as Socket, head))
  server.on('error', (error) => logAt(state, 'error', String(error)))
  const stopReading = readMcpInput(state)
  // Why: an MCP host keeps a server's stderr in its log files, so the key is cut here; readPageUrl hands the whole address (RVF-64).
  logAt(state, 'info', `open http://${host}/#... (readPageUrl answers the whole address)`)
  return { port, pageUrl: state.pageUrl, close: () => closeRelay(state, server, stopReading) }
}
