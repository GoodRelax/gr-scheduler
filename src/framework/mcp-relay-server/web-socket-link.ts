// File: WebSocketLink: one RFC 6455 WebSocket on a socket the relay upgraded: frames in and out, ping and close (AG-12).
// @unit      UF-257   (docs/spec/05-07-design.md, table T-075)
// @component McpRelayServer, layer Framework (table T-062)
// @purity    non-pure

import type { Socket } from 'node:net'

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
export const CLOSE_GOING_AWAY = 1001
const CLOSE_PROTOCOL_ERROR = 1002
const CLOSE_UNSUPPORTED_DATA = 1003
const CLOSE_INVALID_PAYLOAD = 1007
export const CLOSE_POLICY_VIOLATION = 1008
const CLOSE_MESSAGE_TOO_BIG = 1009

// Why: the largest answer a page sends is exportEmbeddedHtml -- the 2 MB page plus the document -- or a PNG;
// 64 MiB holds either many times over and still stops a page from filling the relay's memory (RVF-70).
const LONGEST_PAGE_MESSAGE_BYTES = 64 * 1024 * 1024

interface Frame {
  readonly fin: boolean
  readonly opcode: number
  readonly payload: Buffer
}

type FrameRead = { readonly frame: Frame; readonly used: number } | 'incomplete' | 'protocolError' | 'tooBig'

export interface WebSocketLink {
  readonly socket: Socket
  readonly onText: (text: string) => void
  buffered: Buffer
  fragments: Buffer[] | null
  isClosing: boolean
  // Why: a pong or any other frame says the page lives; the count is compared before and after a ping (CR-916).
  heardChunks: number
  readonly heardWaiters: Set<() => void>
}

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
export function sendText(link: WebSocketLink, text: string): void {
  if (link.isClosing) return
  link.socket.write(encodedFrameOf(OPCODE_TEXT, Buffer.from(text, 'utf8')))
}

/** @purity non-pure */
export function closeWebSocket(link: WebSocketLink, code: number): void {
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
export function receiveChunk(link: WebSocketLink, chunk: Buffer): void {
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
export function openWebSocket(socket: Socket, onText: (text: string) => void, onClosed: () => void): WebSocketLink {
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

/** @purity non-pure */
export function sendPing(link: WebSocketLink): void {
  if (link.isClosing || link.socket.destroyed) return
  link.socket.write(encodedFrameOf(OPCODE_PING, Buffer.alloc(0)))
}
