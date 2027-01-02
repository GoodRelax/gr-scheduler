// File: cr-851-typed-lag-text-in-the-properties-panel.test: CR-851 spec-only cases: the lag text the Properties Panel shows, with the time of day shown and hidden (FR-009, TX-3, TX-10).

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import type { ItemRef } from '../../src/entity/document-model/selection/selection'
import { documentOf, fieldOf, panelOf, PROPERTY_ITEMS_TABLE, taskItem, taskOf as panelTaskOf } from '../contract/cr-606-stage'
import { unbroken } from '../contract/spec-table'
import { REQUIREMENTS, rowOf } from './cr-541-stage'

// Spec: FR-009, IMPS-350, IMPS-352, IMPS-359, IMPS-361, IMPS-364
const IMPS_350 =
  '文書が時刻を表示しない（`FR-158`）間、`GRS` は、プロパティパネルで、形式 `7` のラグを稼働日で、形式 `5`・`3` のラグを `IMPS-361` の字面（`3h`・`30m`）で見せること。'
const IMPS_352 = '文書が時刻を表示する間、`GRS` は、プロパティパネルで、ラグを `d` ／ `h` ／ `m` で見せて打たせること。'
const IMPS_353 = '`GRS` は、ラグの 1 稼働日（`1d`）を `Project.minutesPerDay` 分（空なら `S-128`）として換算すること。'
const IMPS_359 = '`GRS` は、`lagFormat` が `7`（稼働日）・`5`（時）・`3`（分）のラグを解すること（`AT-48`）。'
const IMPS_361 =
  '`GRS` は、ほかの形式のラグを、MS Project の字面 —— 形式の単位で表した数に、交換相手の XSD の記号を添えたもの（`2ed`・`1w`） —— で見せるだけにすること。'
const IMPS_364 = '`GRS` は、長さを決められない形式（百分率・経過の月・空の形式、長さを決める列が空のとき）のラグを、分の字面（`2880m`）で見せること。'
// Spec: IMPS-721
const IMPS_721_TRUE_VALUE = '長さの数を本当の値（例 `2h`）で見せること'
// Spec: TX-3, TX-10
const TX_3_LENGTH = '実績の長さ・ラグは `TX-10` で見せ、`d` ／ `h` ／ `m` で打たせる'
const TX_10_SPELLING = '`1d 2h`・`2h 30m`・`30m` —— `d` の長さは `FR-054` が持つ。'
const TX_10_ZERO = '0 は `0h`'
// Spec: PR-37
const PR_37_LAG = 'ラグ（`AT-47`）が 0 でないときだけその右にラグを置く。'

describe('CR-851 typed lag premise -- the clauses these cases quote still stand', () => {
  it.each([
    ['IMPS-350', IMPS_350],
    ['IMPS-352', IMPS_352],
    ['IMPS-353', IMPS_353],
    ['IMPS-359', IMPS_359],
    ['IMPS-361', IMPS_361],
    ['IMPS-364', IMPS_364],
    ['IMPS-721', IMPS_721_TRUE_VALUE],
  ])('%s reads as quoted', (_id, clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })

  it('T-375 TX-3 and TX-10 read as quoted', () => {
    const cellsOf = (id: string): string[] => Object.values(rowOf('T-375', id).by).map(unbroken)
    expect(cellsOf('TX-3').some((cell) => cell.includes(TX_3_LENGTH))).toBe(true)
    expect(cellsOf('TX-10').some((cell) => cell.includes(TX_10_SPELLING))).toBe(true)
    expect(cellsOf('TX-10').some((cell) => cell.includes(TX_10_ZERO))).toBe(true)
  })

  it('T-016 PR-37 reads as quoted', () => {
    expect(PROPERTY_ITEMS_TABLE).toContain(PR_37_LAG)
  })
})

// Spec: AT-47, AT-48
const TENTHS = 10
const MINUTES_PER_DAY = 480
const WORKING_DAYS = 7
const HOURS = 5
const MINUTES = 3
const ELAPSED_DAYS = 8
const DAYS_ESTIMATED = 39
const ELAPSED_MONTHS = 12
const PERCENT = 19
const tenthsOf = (minutes: number): number => minutes * TENTHS

const FROM = 1
const TO = 2
const LINE: ItemRef = { kind: 'dependency', successorUid: TO, ordinal: 0 }

function lineDocument(lagMinutes: number, lagFormat: number, isTimeOfDayVisible: boolean, minutesPerDay = MINUTES_PER_DAY): Document {
  const link = { predecessorUid: FROM, type: 1, linkLag: tenthsOf(lagMinutes), lagFormat }
  const built = documentOf({ tasks: [panelTaskOf(FROM), panelTaskOf(TO, { predecessorLinks: [link] })] })
  return {
    ...built,
    scheduleData: { ...built.scheduleData, project: { ...built.scheduleData.project, minutesPerDay } },
    documentSettings: { ...built.documentSettings, isTimeOfDayVisible },
  } as Document
}

const lagTextOf = (document: Document): string => fieldOf(panelOf(document, LINE), 'PR-42').text
const SHOWN = true
const HIDDEN = false

describe(`IMPS-352 / TX-10 -- ${IMPS_352}`, () => {
  it('premise: the document shows the time of day and a day is 480 minutes', () => {
    const document = lineDocument(0, WORKING_DAYS, SHOWN)
    expect(document.documentSettings?.isTimeOfDayVisible).toBe(true)
    expect(document.scheduleData.project?.minutesPerDay).toBe(MINUTES_PER_DAY)
  })

  // Spec: IMPS-352, IMPS-353, IMPS-359, TX-10
  it.each([
    ['format 7, 1 working day and 2 hours', 600, WORKING_DAYS, '1d 2h'],
    ['format 7, 3 working days', 3 * 480, WORKING_DAYS, '3d'],
    ['format 5, 2 hours 30 minutes', 150, HOURS, '2h 30m'],
    ['format 5, 3 hours', 180, HOURS, '3h'],
    ['format 3, 30 minutes', 30, MINUTES, '30m'],
    ['format 3, 600 minutes is 1d 2h (d is minutesPerDay)', 600, MINUTES, '1d 2h'],
    ['format 5, 30 minutes', 30, HOURS, '30m'],
  ])('%s is shown as %s', (_name, lagMinutes, lagFormat, shown) => {
    expect(lagTextOf(lineDocument(lagMinutes, lagFormat, SHOWN))).toBe(shown)
  })

  // Spec: IMPS-353, TX-10
  it('the d of the spelling is Project.minutesPerDay: 510 minutes with a 450-minute day is 1d 1h', () => {
    expect(lagTextOf(lineDocument(510, WORKING_DAYS, SHOWN, 450))).toBe('1d 1h')
  })

  // Spec: TX-10
  it.each([
    ['format 7', WORKING_DAYS],
    ['format 5', HOURS],
    ['format 3', MINUTES],
  ])('a zero lag in %s is shown as 0h', (_name, lagFormat) => {
    expect(lagTextOf(lineDocument(0, lagFormat, SHOWN))).toBe('0h')
  })

  // Spec: IMPS-721
  // Why: the spec spells no sign; IMPS-721 asks for the true value, so a lead of a day must not read as a lag of a day.
  it('a negative lag of one working day keeps its sign and is spelled in d', () => {
    const text = lagTextOf(lineDocument(-480, WORKING_DAYS, SHOWN))
    expect(text).not.toBe('1d')
    expect(text).toContain('-')
    expect(text).toContain('1d')
  })
})

describe(`IMPS-361 / IMPS-364 with the time of day shown -- formats GRS does not understand keep the FR-009 spelling`, () => {
  // Spec: IMPS-359, IMPS-361
  it.each([
    ['format 8, 2 elapsed days', 2 * 1440, ELAPSED_DAYS, '2ed'],
    ['format 39, 1 estimated day', 480, DAYS_ESTIMATED, '1d?'],
  ])('%s is shown as its literal %s, not as TX-10', (_name, lagMinutes, lagFormat, shown) => {
    expect(lagTextOf(lineDocument(lagMinutes, lagFormat, SHOWN))).toBe(shown)
  })

  // Spec: IMPS-364
  it.each([
    ['format 19 (percent)', PERCENT],
    ['format 12 (elapsed months)', ELAPSED_MONTHS],
  ])('%s cannot fix a length, so 2880 minutes is shown as 2880m', (_name, lagFormat) => {
    expect(lagTextOf(lineDocument(2880, lagFormat, SHOWN))).toBe('2880m')
  })
})

describe(`IMPS-350 -- ${IMPS_350}`, () => {
  // Spec: IMPS-350, IMPS-359
  it.each([
    ['format 7, 600 minutes is 1.25 working days', 600, WORKING_DAYS, '1.25'],
    ['format 5, 180 minutes', 180, HOURS, '3h'],
    ['format 5, 150 minutes', 150, HOURS, '2.5h'],
    ['format 3, 30 minutes', 30, MINUTES, '30m'],
  ])('%s is shown as %s', (_name, lagMinutes, lagFormat, shown) => {
    expect(lagTextOf(lineDocument(lagMinutes, lagFormat, HIDDEN))).toBe(shown)
  })

  // Spec: IMPS-364
  it.each([
    ['format 19 (percent)', PERCENT],
    ['format 12 (elapsed months)', ELAPSED_MONTHS],
  ])('%s is shown as 2880m with the time of day hidden too', (_name, lagFormat) => {
    expect(lagTextOf(lineDocument(2880, lagFormat, HIDDEN))).toBe('2880m')
  })
})

describe(`PR-37 / PR-38 -- the lag beside the linked end follows TX-3: ${PR_37_LAG}`, () => {
  // Why: one line per link; the lag the line carries beside the end's name is read with the line's own text.
  const endLinesOf = (document: Document, uid: number, row: string): string =>
    fieldOf(panelOf(document, taskItem(uid)), row)
      .controls.map((one) => `${one.text} ${(one as { readonly lag?: string }).lag ?? ''}`)
      .join(' | ')
  const predecessorsOf = (document: Document): string => endLinesOf(document, TO, 'PR-37')
  const successorsOf = (document: Document): string => endLinesOf(document, FROM, 'PR-38')

  it.each([
    ['format 7, 600 minutes', 600, WORKING_DAYS, '1d 2h'],
    ['format 5, 150 minutes', 150, HOURS, '2h 30m'],
  ])('time shown: %s puts %s beside the predecessor and beside the successor', (_name, lagMinutes, lagFormat, shown) => {
    const document = lineDocument(lagMinutes, lagFormat, SHOWN)
    expect(predecessorsOf(document)).toContain(shown)
    expect(successorsOf(document)).toContain(shown)
  })

  it('time hidden: format 7, 600 minutes puts 1.25 beside the ends, not the TX-10 spelling', () => {
    const document = lineDocument(600, WORKING_DAYS, HIDDEN)
    expect(predecessorsOf(document)).toContain('1.25')
    expect(predecessorsOf(document)).not.toContain('1d 2h')
  })

  it('a zero lag puts no lag beside the ends (not even 0h)', () => {
    const document = lineDocument(0, WORKING_DAYS, SHOWN)
    expect(predecessorsOf(document)).not.toContain('0h')
    expect(successorsOf(document)).not.toContain('0h')
  })
})
