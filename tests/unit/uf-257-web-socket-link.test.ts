// File: uf-257-web-socket-link.test: UF-257 unit tests: one RFC 6455 link on an upgraded socket -- frames in and out, ping, pong and close (AG-12).

import { EventEmitter } from 'node:events'
import type { Socket } from 'node:net'

import { describe, expect, it } from 'vitest'

import {
  CLOSE_GOING_AWAY,
  CLOSE_POLICY_VIOLATION,
  closeWebSocket,
  openWebSocket,
  receiveChunk,
  sendPing,
  sendText,
} from '../../src/framework/mcp-relay-server/web-socket-link'

const OPCODE_TEXT = 0x1
const OPCODE_BINARY = 0x2
const OPCODE_CLOSE = 0x8
const OPCODE_PING = 0x9
const OPCODE_PONG = 0xa
const FIN = 0x80
const MASK = 0x80
const MASK_KEY = Buffer.from([1, 2, 3, 4])

interface FakeSocket {
  readonly socket: Socket
  readonly written: Buffer[]
  readonly ended: Buffer[]
  readonly emitter: EventEmitter
  isDestroyed: boolean
}

function fakeSocket(): FakeSocket {
  const emitter = new EventEmitter()
  const fake: FakeSocket = { socket: null as unknown as Socket, written: [], ended: [], emitter, isDestroyed: false }
  const socket = Object.assign(emitter, {
    write: (bytes: Buffer) => void fake.written.push(bytes),
    end: (bytes: Buffer) => void fake.ended.push(bytes),
    destroy: () => void (fake.isDestroyed = true),
    setNoDelay: () => undefined,
  })
  Object.defineProperty(socket, 'destroyed', { get: () => fake.isDestroyed })
  return Object.assign(fake, { socket: socket as unknown as Socket })
}

// Why: a browser masks every frame it sends (RFC 6455 5.3); the relay refuses one that is not masked.
function clientFrame(opcode: number, payload: Buffer, isFinal = true): Buffer {
  const masked = Buffer.from(payload.map((byte, at) => byte ^ MASK_KEY[at % 4]!))
  return Buffer.concat([Buffer.from([(isFinal ? FIN : 0) | opcode, MASK | payload.length]), MASK_KEY, masked])
}

function opcodeOf(frame: Buffer | undefined): number | undefined {
  return frame === undefined ? undefined : frame[0]! & 0x0f
}

function closeCodeOf(frame: Buffer | undefined): number | undefined {
  return frame === undefined ? undefined : frame.readUInt16BE(2)
}

function linkOn(fake: FakeSocket, texts: string[] = [], closes: string[] = []) {
  return openWebSocket(fake.socket, (text) => texts.push(text), () => closes.push('closed'))
}

// Spec: UF-257, AG-12
describe('UF-257 web-socket-link: frames out', () => {
  it('sendText writes one final text frame with the UTF-8 bytes, unmasked', () => {
    const fake = fakeSocket()
    sendText(linkOn(fake), 'GRS')
    expect([...fake.written[0]!]).toEqual([FIN | OPCODE_TEXT, 3, ...Buffer.from('GRS')])
  })

  it('closeWebSocket ends the socket with the close code once and sends nothing after it', () => {
    const fake = fakeSocket()
    const link = linkOn(fake)
    closeWebSocket(link, CLOSE_POLICY_VIOLATION)
    closeWebSocket(link, CLOSE_GOING_AWAY)
    sendText(link, 'late')
    expect(fake.ended).toHaveLength(1)
    expect(opcodeOf(fake.ended[0])).toBe(OPCODE_CLOSE)
    expect(closeCodeOf(fake.ended[0])).toBe(1008)
    expect(fake.written).toHaveLength(0)
  })

  it('sendPing writes an empty ping, and nothing once the link closes or the socket is gone', () => {
    const fake = fakeSocket()
    const link = linkOn(fake)
    sendPing(link)
    expect([...fake.written[0]!]).toEqual([FIN | OPCODE_PING, 0])
    fake.isDestroyed = true
    sendPing(link)
    expect(fake.written).toHaveLength(1)
  })

  it('the two close codes the relay reads are 1001 and 1008', () => {
    expect([CLOSE_GOING_AWAY, CLOSE_POLICY_VIOLATION]).toEqual([1001, 1008])
  })
})

describe('UF-257 web-socket-link: frames in', () => {
  it('receiveChunk hands a masked text frame to onText, and two frames in one chunk as two texts', () => {
    const fake = fakeSocket()
    const texts: string[] = []
    const link = linkOn(fake, texts)
    receiveChunk(link, Buffer.concat([clientFrame(OPCODE_TEXT, Buffer.from('a')), clientFrame(OPCODE_TEXT, Buffer.from('b'))]))
    expect(texts).toEqual(['a', 'b'])
  })

  it('a frame split over two chunks waits for its rest', () => {
    const fake = fakeSocket()
    const texts: string[] = []
    const link = linkOn(fake, texts)
    const frame = clientFrame(OPCODE_TEXT, Buffer.from('split'))
    receiveChunk(link, frame.subarray(0, 4))
    expect(texts).toEqual([])
    receiveChunk(link, frame.subarray(4))
    expect(texts).toEqual(['split'])
  })

  it('a ping is answered with a pong of the same payload', () => {
    const fake = fakeSocket()
    receiveChunk(linkOn(fake), clientFrame(OPCODE_PING, Buffer.from('p')))
    expect([...fake.written[0]!]).toEqual([FIN | OPCODE_PONG, 1, ...Buffer.from('p')])
  })

  it('a binary frame closes with 1003 and an unmasked frame with 1002', () => {
    const binary = fakeSocket()
    receiveChunk(linkOn(binary), clientFrame(OPCODE_BINARY, Buffer.from('x')))
    expect(closeCodeOf(binary.ended[0])).toBe(1003)
    const unmasked = fakeSocket()
    receiveChunk(linkOn(unmasked), Buffer.from([FIN | OPCODE_TEXT, 1, 0x61]))
    expect(closeCodeOf(unmasked.ended[0])).toBe(1002)
  })

  it('a text split into a fragment and a continuation arrives as one text', () => {
    const fake = fakeSocket()
    const texts: string[] = []
    const link = linkOn(fake, texts)
    receiveChunk(link, clientFrame(OPCODE_TEXT, Buffer.from('ab'), false))
    receiveChunk(link, clientFrame(0x0, Buffer.from('cd')))
    expect(texts).toEqual(['abcd'])
  })
})

describe('UF-257 web-socket-link: openWebSocket counts what it hears (CR-916)', () => {
  it('every chunk counts as heard and calls each waiter, before the frame is read', () => {
    const fake = fakeSocket()
    const link = linkOn(fake)
    const heard: number[] = []
    link.heardWaiters.add(() => heard.push(link.heardChunks))
    fake.emitter.emit('data', clientFrame(OPCODE_PONG, Buffer.alloc(0)))
    expect(link.heardChunks).toBe(1)
    expect(heard).toEqual([1])
  })

  it('an end or an error destroys the socket, and a close calls onClosed', () => {
    const fake = fakeSocket()
    const closes: string[] = []
    linkOn(fake, [], closes)
    fake.emitter.emit('end')
    expect(fake.isDestroyed).toBe(true)
    fake.emitter.emit('close')
    expect(closes).toEqual(['closed'])
  })
})
