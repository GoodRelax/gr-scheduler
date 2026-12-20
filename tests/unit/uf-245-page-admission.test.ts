// UF-245 page-admission: whether GRS Relay takes a page that connects (AG-12 (7), design-mcp-relay.md 3.2).

import { describe, expect, it } from 'vitest'

import {
  isPlainRecord,
  isTakenOrigin,
  pageAdmissionOf,
  parsedJsonOf,
  presentedKeyOf,
} from '../../src/framework/mcp-relay-server/page-admission'

const KEY = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_AbCdE'
const VERSIONS = { pageAgentApiVersion: '1.0.0' }
const RELAY_ORIGIN = 'http://127.0.0.1:52011'

/** @purity pure */
function presented(params: Record<string, unknown>): string {
  return JSON.stringify({ jsonrpc: '2.0', method: 'relayKeyPresented', params })
}

// Spec: AG-12
describe('isTakenOrigin', () => {
  it.each([
    [RELAY_ORIGIN, true],
    ['https://goodrelax.github.io', true],
    ['null', true],
    ['https://example.com', false],
    ['http://localhost:52011', false],
    [undefined, false],
  ] as const)('%s -> %s', (origin, isTaken) => {
    expect(isTakenOrigin(RELAY_ORIGIN, origin)).toBe(isTaken)
  })
})

// Spec: AG-12
describe('presentedKeyOf', () => {
  it('reads the key and the Agent API version of relayKeyPresented', () => {
    expect(presentedKeyOf(presented({ key: KEY, ...VERSIONS }))).toEqual({ key: KEY, ...VERSIONS })
  })

  // Why: CR-905 took the GRS JSON version out of the first message; a page built before CR-905 still sends one.
  it('leaves out a grsJsonVersion that an older page still sends', () => {
    expect(presentedKeyOf(presented({ key: KEY, ...VERSIONS, grsJsonVersion: '2026-11-29T06:07:34Z' }))).toEqual({ key: KEY, ...VERSIONS })
  })

  it.each([
    ['not JSON', '{'],
    ['another method', JSON.stringify({ method: 'changeNoticed', params: { key: KEY } })],
    ['no key', presented({ ...VERSIONS })],
    ['a key that is not a string', presented({ key: 1 })],
  ])('%s -> null', (_, text) => {
    expect(presentedKeyOf(text)).toBeNull()
  })
})

// Spec: AG-12, AM-1, AM-2
describe('pageAdmissionOf', () => {
  it('the right key with the relay versions is taken', () => {
    expect(pageAdmissionOf(KEY, { key: KEY, ...VERSIONS }, VERSIONS)).toBe('taken')
  })

  it.each([
    ['no first message', null],
    ['a wrong key', { key: 'wrong', ...VERSIONS }],
    ['a wrong key with another version: the key is checked first', { key: 'wrong', ...VERSIONS, pageAgentApiVersion: 'x' }],
  ] as const)('%s -> wrongKey', (_, page) => {
    expect(pageAdmissionOf(KEY, page, VERSIONS)).toBe('wrongKey')
  })

  it.each([
    ['another pageAgentApiVersion', { pageAgentApiVersion: 'x' }],
    ['no version', { pageAgentApiVersion: undefined }],
  ] as const)('the right key with %s -> otherVersion', (_, patch) => {
    expect(pageAdmissionOf(KEY, { key: KEY, ...VERSIONS, ...patch }, VERSIONS)).toBe('otherVersion')
  })

  // Why: until wave 3 of CR-905 the versions still compare for equality (AG-12 (7)); a newer minor is another version.
  it('the right key with a newer minor of pageAgentApiVersion is still another version until wave 3', () => {
    expect(pageAdmissionOf(KEY, { key: KEY, pageAgentApiVersion: '1.1.0' }, VERSIONS)).toBe('otherVersion')
  })
})

describe('parsedJsonOf and isPlainRecord', () => {
  it('parse JSON and tell an object from an array, or answer undefined for a broken text', () => {
    expect(parsedJsonOf('{"a":1}')).toEqual({ a: 1 })
    expect(parsedJsonOf('{')).toBeUndefined()
    expect(isPlainRecord({})).toBe(true)
    expect(isPlainRecord([])).toBe(false)
    expect(isPlainRecord('a')).toBe(false)
  })
})
