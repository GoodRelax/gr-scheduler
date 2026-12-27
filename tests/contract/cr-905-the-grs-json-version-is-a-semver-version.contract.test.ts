// File: cr-905-the-grs-json-version-is-a-semver-version.contract.test: CR-905 contract: a GRS JSON file declares a semver grsJsonVersion, and GRS compares its major and minor first.

import { describe, expect, it } from 'vitest'

import {
  comparedGrsJsonVersions,
  documentFromJson,
  grsJsonVersionPartsOf,
  oldestReadableGrsJsonVersionOf,
} from '../../src/adapter/document-codec/json-codec'
import { TEMPLATE } from '../unit/cr-541-stage'

type Group = Record<string, unknown>

// Why: SCN-144 to SCN-148 are told for a build that knows 1.4.0, so the reading is asked with that version.
const KNOWN = '1.4.0'
const COLUMN_FROM_THE_FUTURE = 'aColumnNoBuildOfThisToolCanRead'

const rootAt = (version: string): Group => ({ ...(structuredClone(TEMPLATE) as Group), grsJsonVersion: version })
const read = (root: Group) => documentFromJson(JSON.stringify(root), KNOWN)
const withUnknownKey = (root: Group): Group => ({ ...root, [COLUMN_FROM_THE_FUTURE]: 1 })

// Spec: IMPS-1012
describe('IMPS-1012 grsJsonVersion is three decimal numbers compared as numbers', () => {
  it.each([
    ['1.0.0', { major: 1, minor: 0, patch: 0 }],
    ['0.0.0', { major: 0, minor: 0, patch: 0 }],
    ['12.345.6789', { major: 12, minor: 345, patch: 6789 }],
  ])('%s reads as its three numbers', (text, parts) => {
    expect(grsJsonVersionPartsOf(text)).toEqual(parts)
  })

  it.each(['1.0', '1.0.0.0', '01.0.0', '1.00.0', '1.0.0-beta', '1.0.0+build', 'v1.0.0', ' 1.0.0', '2026-11-29T06:07:34Z', ''])(
    '%j is out of form',
    (text) => {
      expect(grsJsonVersionPartsOf(text)).toBeNull()
    },
  )

  it.each([1, null, undefined, { major: 1 }])('a value that is not a string (%j) is out of form', (value) => {
    expect(grsJsonVersionPartsOf(value)).toBeNull()
  })

  it('1.10.0 is newer than 1.9.0, and 2.0.0 newer than 1.99.99', () => {
    const of = (text: string) => grsJsonVersionPartsOf(text)!
    expect(comparedGrsJsonVersions(of('1.10.0'), of('1.9.0'))).toBeGreaterThan(0)
    expect(comparedGrsJsonVersions(of('2.0.0'), of('1.99.99'))).toBeGreaterThan(0)
    expect(comparedGrsJsonVersions(of('1.4.1'), of('1.4.0'))).toBeGreaterThan(0)
    expect(comparedGrsJsonVersions(of('1.4.0'), of('1.4.0'))).toBe(0)
  })

  it('the oldest version a build reads is its own major with minor and patch 0', () => {
    expect(oldestReadableGrsJsonVersionOf('1.4.0')).toBe('1.0.0')
    expect(oldestReadableGrsJsonVersionOf('2.1.3')).toBe('2.0.0')
    expect(oldestReadableGrsJsonVersionOf('not a version')).toBeNull()
  })
})

// Spec: FR-073, IMPS-1001, IMPS-1013, IMPS-1014, RS-64, RS-91, RS-25
describe('FR-073 the version is judged before the contents', () => {
  it('the premise: the startup template opens at its own version', () => {
    const own = TEMPLATE['grsJsonVersion'] as string
    const decoded = documentFromJson(JSON.stringify(TEMPLATE), own)
    expect(decoded.ok).toBe(true)
    if (decoded.ok) expect(decoded.formatVersion).toBe('known')
  })

  it('SCN-144 (IMPS-2094): a greater major is refused with RS-64 unread, with no counted column', () => {
    const decoded = read(withUnknownKey(rootAt('2.0.0')))
    expect(decoded.ok).toBe(false)
    if (decoded.ok) return
    expect(decoded.reason).toBe('RS-64')
    expect(decoded.faults).toEqual([])
    expect(decoded.repair).toBeUndefined()
  })

  it('SCN-144 (IMPS-2094): a greater major is refused even when its contents are broken JSON shapes', () => {
    const decoded = read({ ...rootAt('2.0.0'), scheduleData: 'not a group' })
    expect(decoded.ok).toBe(false)
    if (!decoded.ok) expect(decoded.reason).toBe('RS-64')
  })

  it('SCN-145 (IMPS-2095): a pre-release document with schemaVersionUtc and no grsJsonVersion is refused with RS-91', () => {
    const { grsJsonVersion: _dropped, ...rest } = rootAt(KNOWN)
    const decoded = read({ ...rest, schemaVersionUtc: '2026-11-29T06:07:34Z' })
    expect(decoded.ok).toBe(false)
    if (decoded.ok) return
    expect(decoded.reason).toBe('RS-91')
    expect(decoded.faults.map((fault) => fault.at)).toEqual(['/schemaVersionUtc'])
  })

  it('an alpha document with schemaVersion and no grsJsonVersion is refused with RS-91', () => {
    const { grsJsonVersion: _dropped, ...rest } = rootAt(KNOWN)
    const decoded = read({ ...rest, schemaVersion: '2026-01-01T00:00:00Z' })
    expect(decoded.ok).toBe(false)
    if (!decoded.ok) expect(decoded.reason).toBe('RS-91')
  })

  it.each([
    ['a document with none of the three version marks', (rest: Record<string, unknown>) => rest],
    ['an off-shape JSON {"x":1}', () => ({ x: 1 })],
  ])('IMPS-2096: %s is refused with RS-25, not sent to the converter', (_scene, made) => {
    const { grsJsonVersion: _dropped, ...rest } = rootAt(KNOWN)
    const decoded = read(made(rest))
    expect(decoded.ok).toBe(false)
    if (decoded.ok) return
    expect(decoded.reason).toBe('RS-25')
    expect(decoded.faults.map((fault) => fault.at)).toEqual([''])
  })

  it('IMPS-2095: a smaller major is refused with RS-91 and names the oldest version the build reads', () => {
    const decoded = documentFromJson(JSON.stringify(rootAt('1.9.0')), '2.1.0')
    expect(decoded.ok).toBe(false)
    if (decoded.ok) return
    expect(decoded.reason).toBe('RS-91')
    expect(decoded.faults[0]?.what).toContain('2.0.0')
  })

  it.each(['1.0', '01.0.0', '1.0.0-beta', '2026-11-29T06:07:34Z'])('IMPS-2096: a grsJsonVersion out of form (%j) is refused with RS-25', (version) => {
    const decoded = read(rootAt(version))
    expect(decoded.ok).toBe(false)
    if (decoded.ok) return
    expect(decoded.reason).toBe('RS-25')
    expect(decoded.faults.map((fault) => fault.at)).toEqual(['/grsJsonVersion'])
    expect(decoded.repair).toBeUndefined()
  })

  it('SCN-146: a newer minor with no unknown key opens as newer than known (RS-63)', () => {
    const decoded = read(rootAt('1.5.0'))
    expect(decoded.ok).toBe(true)
    if (decoded.ok) expect(decoded.formatVersion).toBe('newerThanKnown')
  })

  it('a newer patch opens as newer than known as well', () => {
    const decoded = read(rootAt('1.4.1'))
    expect(decoded.ok).toBe(true)
    if (decoded.ok) expect(decoded.formatVersion).toBe('newerThanKnown')
  })

  it('SCN-147: a newer minor with one unknown key is refused with RS-64 and the key is not dropped to open', () => {
    const decoded = read(withUnknownKey(rootAt('1.5.0')))
    expect(decoded.ok).toBe(false)
    if (decoded.ok) return
    expect(decoded.reason).toBe('RS-64')
    expect(decoded.faults.length).toBeGreaterThan(0)
    expect(decoded.repair).toBeUndefined()
  })

  it('SCN-148 (IMPS-2097): an older minor opens the same as a same-version document', () => {
    const older = read(rootAt('1.2.0'))
    const same = read(rootAt(KNOWN))
    expect(older.ok).toBe(true)
    expect(same.ok).toBe(true)
    if (!older.ok || !same.ok) return
    expect(older.formatVersion).toBe('known')
    expect(older.document).toEqual(same.document)
  })

  it('SCN-148 (IMPS-2097): an older minor with an unknown key is refused as a same-version document is (RS-25, not RS-64)', () => {
    const older = read(withUnknownKey(rootAt('1.2.0')))
    const same = read(withUnknownKey(rootAt(KNOWN)))
    expect(older.ok).toBe(false)
    expect(same.ok).toBe(false)
    if (older.ok || same.ok) return
    expect(older.reason).toBe(same.reason)
    expect(older.reason).not.toBe('RS-64')
  })
})
