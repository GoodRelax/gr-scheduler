// File: uf-290-relay-page-admission.test: UF-290 relay-page-admission: whether GoodRelax Scheduler Relay takes a page that connects (AG-12 (7), design-mcp-relay.md 3.2).

import { describe, expect, it } from 'vitest'

import {
  isOlder,
  isPlainRecord,
  isTakenOrigin,
  pageAdmissionOf,
  parsedJsonOf,
  presentedKeyOf,
  semverNumbersOf,
} from '../../src/adapter/mcp-tool-translator/relay-page-admission'

const KEY = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_AbCdE'
const PAGE = {
  pageAgentApiVersion: '1.0.0',
  minimumRelayAgentApiVersion: '1.0.0',
  recommendedRelayAgentApiVersion: '1.0.0',
  pageBuiltAt: '2026-12-20T00:00:00Z',
}
const VERSIONS = { relayAgentApiVersion: '1.0.0', minimumPageAgentApiVersion: '1.0.0', recommendedPageAgentApiVersion: '1.0.0' }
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
  it('reads the key, the Agent API version, the two lower bounds and the build time of relayKeyPresented', () => {
    expect(presentedKeyOf(presented({ key: KEY, ...PAGE }))).toEqual({ key: KEY, ...PAGE })
  })

  // Why: CR-905 took the GRS JSON version out of the first message; a page built before CR-905 still sends one.
  it('leaves out a grsJsonVersion that an older page still sends', () => {
    expect(presentedKeyOf(presented({ key: KEY, ...PAGE, grsJsonVersion: '2026-11-29T06:07:34Z' }))).toEqual({ key: KEY, ...PAGE })
  })

  it.each([
    ['not JSON', '{'],
    ['another method', JSON.stringify({ method: 'changeNoticed', params: { key: KEY } })],
    ['no key', presented({ ...PAGE })],
    ['a key that is not a string', presented({ key: 1 })],
  ])('%s -> null', (_, text) => {
    expect(presentedKeyOf(text)).toBeNull()
  })
})

const RELAY_OLDER = { kind: 'refusedForVersion', closeCode: 4000, connectionRefusalReason: 'relayAgentApiVersionTooOld' }
const PAGE_OLDER = { kind: 'refusedForVersion', closeCode: 4001, connectionRefusalReason: 'pageAgentApiVersionTooOld' }
const PAGE_BEFORE_CR_905 = { kind: 'refusedForVersion', closeCode: 4000, connectionRefusalReason: 'pageAgentApiVersionTooOld' }

/** @purity pure */
function relayOf(relay: string, minimumPage: string, recommendedPage = minimumPage): typeof VERSIONS {
  return { relayAgentApiVersion: relay, minimumPageAgentApiVersion: minimumPage, recommendedPageAgentApiVersion: recommendedPage }
}

/** @purity pure */
function pageOf(page: string, minimumRelay: string, recommendedRelay = minimumRelay): typeof PAGE & { key: string } {
  return { ...PAGE, key: KEY, pageAgentApiVersion: page, minimumRelayAgentApiVersion: minimumRelay, recommendedRelayAgentApiVersion: recommendedRelay }
}

// Why: GoodRelax Scheduler Relay compares the key itself and hands in whether it matched (CR-921); a plain compare stands in here.
/** @purity pure */
function admissionOf(presented: Parameters<typeof pageAdmissionOf>[1], versions: typeof VERSIONS): ReturnType<typeof pageAdmissionOf> {
  return pageAdmissionOf(presented !== null && presented.key === KEY, presented, versions)
}

// Spec: AG-12, AM-1, AM-2, IMPS-1012
describe('pageAdmissionOf: GoodRelax Scheduler Relay judges both directions (AG-12 (7), CR-905)', () => {
  it('the right key with versions at every lower bound is taken with nothing recommended', () => {
    expect(admissionOf({ key: KEY, ...PAGE }, VERSIONS))
      .toEqual({ kind: 'taken', isRelayUpdateRecommended: false, isPageUpdateRecommended: false })
  })

  it.each([
    ['no first message', null],
    ['a wrong key', { key: 'wrong', ...PAGE }],
    ['a wrong key with an older version: the key is checked first', { ...PAGE, key: 'wrong', pageAgentApiVersion: '0.1.0' }],
  ] as const)('%s -> wrongKey', (_, page) => {
    expect(admissionOf(page, VERSIONS)).toEqual({ kind: 'wrongKey' })
  })

  it('SCN-152: GoodRelax Scheduler Relay below the page\'s minimum -> 4000, relayAgentApiVersionTooOld', () => {
    expect(admissionOf(pageOf('1.3.0', '1.2.0'), relayOf('1.1.0', '1.0.0'))).toEqual(RELAY_OLDER)
  })

  it('SCN-153: the page below GoodRelax Scheduler Relay\'s minimum -> 4001, pageAgentApiVersionTooOld', () => {
    expect(admissionOf(pageOf('1.1.0', '1.0.0'), relayOf('1.3.0', '1.2.0'))).toEqual(PAGE_OLDER)
  })

  it('SCN-154: GoodRelax Scheduler Relay below the page\'s recommended version only -> taken, isRelayUpdateRecommended', () => {
    expect(admissionOf(pageOf('1.3.0', '1.0.0', '1.3.0'), relayOf('1.2.0', '1.0.0')))
      .toEqual({ kind: 'taken', isRelayUpdateRecommended: true, isPageUpdateRecommended: false })
  })

  it('SCN-156: the page below GoodRelax Scheduler Relay\'s recommended version only -> taken, isPageUpdateRecommended', () => {
    expect(admissionOf(pageOf('1.2.0', '1.0.0'), relayOf('1.3.0', '1.0.0', '1.3.0')))
      .toEqual({ kind: 'taken', isRelayUpdateRecommended: false, isPageUpdateRecommended: true })
  })

  it('SCN-157: both below the other\'s minimum -> 4000: the page GoodRelax Scheduler Relay serves connects once GoodRelax Scheduler Relay is newer', () => {
    expect(admissionOf(pageOf('1.1.0', '1.3.0'), relayOf('1.2.0', '1.2.0'))).toEqual(RELAY_OLDER)
  })

  it.each([
    ['no pageAgentApiVersion (a page before CR-905)', { pageAgentApiVersion: undefined }],
    ['no minimumRelayAgentApiVersion', { minimumRelayAgentApiVersion: undefined }],
    ['no recommendedRelayAgentApiVersion', { recommendedRelayAgentApiVersion: undefined }],
    ['a UTC time for a version', { pageAgentApiVersion: '2026-11-29T06:07:34Z' }],
    ['a version with a leading zero', { minimumRelayAgentApiVersion: '01.0.0' }],
    ['a pre-release version', { recommendedRelayAgentApiVersion: '1.0.0-beta' }],
  ] as const)('SCN-155: the right key with %s -> 4000 with the reason pageAgentApiVersionTooOld, never 4001', (_, patch) => {
    expect(admissionOf({ key: KEY, ...PAGE, ...patch }, VERSIONS)).toEqual(PAGE_BEFORE_CR_905)
  })

  // Why: the three numbers compare as integers; as strings 1.10.0 would sort before 1.9.0.
  it('compares the versions as integers: 1.10.0 reaches a minimum of 1.9.0', () => {
    expect(admissionOf(pageOf('1.10.0', '1.0.0'), relayOf('1.10.0', '1.9.0')).kind).toBe('taken')
    expect(admissionOf(pageOf('1.9.0', '1.0.0'), relayOf('1.10.0', '1.10.0'))).toEqual(PAGE_OLDER)
  })

  it('a newer page and a newer GoodRelax Scheduler Relay than the other\'s bounds are taken (no longer an equality, CR-905)', () => {
    expect(admissionOf(pageOf('1.1.0', '1.0.0'), relayOf('1.0.0', '1.0.0')))
      .toEqual({ kind: 'taken', isRelayUpdateRecommended: false, isPageUpdateRecommended: false })
  })
})

// Spec: IMPS-1012
describe('isOlder and semverNumbersOf', () => {
  it.each([
    ['1.9.0', '1.10.0', true],
    ['1.10.0', '1.9.0', false],
    ['1.0.0', '1.0.0', false],
    ['1.0.9', '1.1.0', true],
    ['2.0.0', '1.99.99', false],
  ] as const)('%s older than %s -> %s', (version, bound, isOlderThan) => {
    const numbers = semverNumbersOf(version)
    const boundNumbers = semverNumbersOf(bound)
    expect(numbers === null || boundNumbers === null ? null : isOlder(numbers, boundNumbers)).toBe(isOlderThan)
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
