// File: cr-856-e-the-reasons-critical-path-is-out-of-scope.contract.test: CR-856 item E (JDG-3510) spec-only contract: table T-002 SO-10 writes why GRS does not compute a critical path, and table T-009 XO-5 points there.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { specTable } from './spec-table'

const SPEC = join(process.cwd(), 'docs', 'spec')
const REQUIREMENTS = readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8').replace(/\r\n/g, '\n')
const PART_ONE = readRepoFile(join(SPEC, 'spec-ch1-3.md'), 'utf8').replace(/\r\n/g, '\n')

// Why: the rows quoted byte for byte from docs/spec/spec-ch1-3.md (CR-856 section 4).
const SO_10_ROW =
  '| SO-10 | Out-of-scope | クリティカルパス計算とスケジューラ。<br>日付は人が決める。<br>クリティカルパスを計算しない理由は 3 つある —— 日付は人が決める・`GRS` は文書にカレンダーを 1 つだけ使い、担当ごとのカレンダーを使わない（`FR-054`）・工数を持たない（`SO-8`）。<br>この 3 つの下で計算したクリティカルパスは、本物のスケジュールの連なりとずれる。<br>遅れの元は、遅延診断のボトルネック経路（`FR-133`）で見る |'
const XO_5_ROW =
  '| XO-5 | 日付を自動で決める計算系 | 日付は人が決める。<br>クリティカルパス計算は範囲外であり（表 T-002 の `SO-10` —— 理由もそこに書く）、資源平準化も範囲外である（表 T-002 の `SO-9`） |'

const REASON_PEOPLE_DECIDE = '日付は人が決める'
const REASON_ONE_CALENDAR = '`GRS` は文書にカレンダーを 1 つだけ使い、担当ごとのカレンダーを使わない（`FR-054`）'
const REASON_NO_EFFORT = '工数を持たない（`SO-8`）'
const REASONS_LEAD = 'クリティカルパスを計算しない理由は 3 つある —— '
const WHERE_TO_LOOK = '遅れの元は、遅延診断のボトルネック経路（`FR-133`）で見る'
const XO_5_POINTER = '（表 T-002 の `SO-10` —— 理由もそこに書く）'

const rowOf = (table: string, id: string) => {
  const found = specTable(table).rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table} has no row ${id}`)
  return found
}

const UID_LINE = (uid: string): string => `**UID**: ${uid}`

// Spec: SO-10, XO-5
describe('CR-856 E -- the manuscript these cases read', () => {
  it('SO-10 and XO-5 stand byte for byte in the first part of the requirements', () => {
    expect(PART_ONE).toContain(SO_10_ROW)
    expect(PART_ONE).toContain(XO_5_ROW)
  })

  it('the whole requirements document holds the same two rows once each', () => {
    expect(REQUIREMENTS.split(SO_10_ROW)).toHaveLength(2)
    expect(REQUIREMENTS.split(XO_5_ROW)).toHaveLength(2)
  })
})

// Spec: SO-10
describe('SO-10 -- three reasons and the way to the source of a delay', () => {
  const cell = (): string => rowOf('T-002', 'SO-10').cells.join(' | ')

  it('SO-10 is a row of table T-002 and stays out of scope', () => {
    expect(rowOf('T-002', 'SO-10').cells).toContain('Out-of-scope')
  })

  it('the row says there are three reasons, then names each of them in turn', () => {
    const text = cell()
    const lead = text.indexOf(REASONS_LEAD)
    expect(lead, 'the lead of the reasons').toBeGreaterThanOrEqual(0)
    const at = [REASON_PEOPLE_DECIDE, REASON_ONE_CALENDAR, REASON_NO_EFFORT].map((one) => text.indexOf(one, lead))
    expect(at.every((one) => one > lead), JSON.stringify(at)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
  })

  it('the row says where the source of a delay is seen instead (the bottleneck path of FR-133)', () => {
    expect(cell()).toContain(WHERE_TO_LOOK)
  })

  it('the reasons point at rows that exist: FR-054 and FR-133 are requirements, SO-8 is a row of T-002', () => {
    expect(REQUIREMENTS).toContain(UID_LINE('FR-054'))
    expect(REQUIREMENTS).toContain(UID_LINE('FR-133'))
    expect(rowOf('T-002', 'SO-8').cells.join(' ')).toContain('工数')
  })
})

// Spec: XO-5
describe('XO-5 -- the out-of-scope calculation points at SO-10 for its reasons', () => {
  it('XO-5 names SO-10 and says the reasons are written there', () => {
    expect(rowOf('T-009', 'XO-5').cells.join(' | ')).toContain(XO_5_POINTER)
  })

  it('XO-5 writes no reason of its own: the three reasons stand in SO-10 only', () => {
    const xo5 = rowOf('T-009', 'XO-5').cells.join(' | ')
    expect(xo5).not.toContain(REASONS_LEAD)
    expect(xo5).not.toContain(REASON_ONE_CALENDAR)
    expect(xo5).not.toContain(REASON_NO_EFFORT)
  })
})

// Spec: SO-10
describe('SO-10 -- the glossary entry of the critical path gives the same three reasons', () => {
  type Entry = { readonly key: string; readonly definition: { readonly ja: string; readonly en: string } }
  const GLOSSARY = JSON.parse(readRepoFile(join(SPEC, '_source', 'glossary.json'), 'utf8')) as unknown
  const entries = (value: unknown): Entry[] =>
    Array.isArray(value)
      ? value.flatMap(entries)
      : value !== null && typeof value === 'object'
        ? 'key' in value && 'definition' in value
          ? [value as Entry]
          : Object.values(value).flatMap(entries)
        : []
  const criticalPath = (): Entry => {
    const found = entries(GLOSSARY).find((one) => one.key === 'criticalPath')
    if (found === undefined) throw new Error('glossary.json has no criticalPath entry')
    return found
  }

  it('the definition places the calculation out of scope for three reasons and sends the reader to the bottleneck path', () => {
    const ja = criticalPath().definition.ja
    expect(ja).toContain('理由は 3 つある')
    expect(ja).toContain('工数')
    expect(ja).toContain('ボトルネック経路')
  })
})
