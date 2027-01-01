// File: cr-654-at-82-fr-054-ex-13-ex-14-the-one-off-exception-and-assignment-units.test: CR-654: one non-recurring predicate (AT-82) read, counted and written; the reader shapes EX-13 and EX-14.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromMspdi, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import {
  DAILY_RECURRENCE_KIND,
  isNonRecurringException,
  isWorkingDay,
  workingCalendarOf,
  type Exception,
} from '../../src/entity/document-model/schedule/schedule'
import { specTable } from '../contract/spec-table'
import { ERD_DETAIL, REQUIREMENTS, asDocument, documentObject, elementTexts, mspdiText, taskRow } from './cr-646-stage'

const A_MOMENT = '2026-10-04T09:00:00'
const RECURRING_NOTICE = 'repeats, and repeating exception days are not spread over real dates'

// Spec: AT-82, T-058
const AT_82_PREDICATE = 'GRS は一度きりの例外だけで稼働日を数える: type 9、type なし、または period が 1 か period なしの type 1'
const AT_82_ADDED = '新しい例外は 1 を取る'
// Spec: FR-054
const FR_054_NOT_COUNTED = '`GRS` は、例外日のうち、繰り返しの無い例外日（`_assets/fig-erd-detail.md` の `AT-82`）だけを稼働日の数えに使うこと。'
// Spec: WC-6, T-344
const WC_6_KIND = '休みとし、`AT-82` を `1` とする'
// Spec: EX-13, EX-14, T-033
const EX_13_SHAPE = '`Type` 1・`Occurrences` 1・`EnteredByOccurrences` 0 でエクスポートすること'
const EX_13_ONLY_WHEN_ABSENT = '`GRS` は、`Occurrences` と `EnteredByOccurrences` を、行の `passthrough` に無いときだけ足すこと'
// Spec: EX-14, EX-41
const EX_14_UNITS = '`GRS` は、`EX-41` のタスクごとに、100 を作業資源の担当の人数で割って小数部を切り捨てた整数を、作業資源の各担当の百分率とすること。`GRS` は、材料資源（`AT-87` が 0 で、`AT-88` が真でない資源）の担当と費用資源（`AT-88` が真）の担当を人数に数えないこと。`GRS` は、100 から全員分の整数の合計を引いた差を、割当の並びで先頭の作業資源の担当の百分率に足すこと。`GRS` は、作業資源の各担当の `Assignment/Units` に、配分後の百分率を 100 で割った値を書くこと。`GRS` は、材料資源と費用資源の担当の `Assignment/Units` に原値を書き、原値が無いときは 1 を書くこと。'

/** @purity pure */
function cellsOf(table: string, id: string): string {
  const row = specTable(table).rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`premise: table ${table} has no row ${id}`)
  return row.cells.join(' | ').replace(/<br\s*\/?>/gi, '')
}

/** @purity pure */
function exceptionRow(part: Partial<Exception>): Exception {
  return {
    name: 'x',
    fromDate: '2026-04-20T00:00:00',
    toDate: '2026-04-20T23:59:00',
    dayWorking: false,
    type: DAILY_RECURRENCE_KIND,
    ...part,
  }
}

/** @purity pure */
function documentHolding(exceptions: readonly Exception[], assignments: readonly Record<string, unknown>[] = []): Document {
  const object = documentObject()
  object['scheduleData']['calendars'][0]['exceptions'] = exceptions
  if (assignments.length > 0) object['scheduleData']['assignments'] = assignments
  return object as unknown as Document
}

/** @purity pure */
function writtenElements(document: Document, name: string): readonly string[] {
  const text = mspdiFromDocument(document, A_MOMENT).text
  return [...text.matchAll(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`, 'g'))].map((one) => one[1] ?? '')
}

/** @purity pure */
function childNames(element: string): readonly string[] {
  return [...element.matchAll(/<([A-Za-z]+)>/g)].map((one) => one[1] ?? '')
}

/** @purity pure */
function recurringNoticesOf(xml: string): number {
  const read = documentFromMspdi(xml, asDocument())
  if (!read.ok) throw new Error(`premise: the MSPDI was refused: ${JSON.stringify(read.faults)}`)
  return read.notices.filter((one) => one.what === RECURRING_NOTICE).length
}

/** @purity pure */
function calendarExceptionXml(exception: string): string {
  return mspdiText({ tasks: '' }).replace('</WeekDays>', `</WeekDays><Exceptions>${exception}</Exceptions>`)
}

describe('CR-654 the manuscript as these cases read it', () => {
  it('AT-82 (T-058): names the non-recurring predicate and the kind GRS adds', () => {
    expect(cellsOf('T-058', 'AT-82')).toContain(AT_82_PREDICATE)
    expect(cellsOf('T-058', 'AT-82')).toContain(AT_82_ADDED)
  })

  it('FR-054, WC-6 (T-344): a recurring exception is not counted; an added row is kind 1', () => {
    expect(REQUIREMENTS).toContain(FR_054_NOT_COUNTED)
    expect(cellsOf('T-344', 'WC-6')).toContain(WC_6_KIND)
  })

  it('EX-13, EX-14 (T-033): the shapes another reader needs', () => {
    expect(cellsOf('T-033', 'EX-13')).toContain(EX_13_SHAPE)
    expect(cellsOf('T-033', 'EX-13')).toContain(EX_13_ONLY_WHEN_ABSENT)
    expect(cellsOf('T-033', 'EX-14')).toContain(EX_14_UNITS)
    expect(REQUIREMENTS).toContain('`GRS` は、子が無く担当がいるタスクだけに、現在の担当 1 人につき 1 件の `Assignment` を割当の並びの順に書くこと（`AS-13`・`EX-14`）。')
    expect(ERD_DETAIL).toContain('| DV-15 | `Assignment` | `units` | `Assignment/Units` | GRS は 100 を作業資源の担当の数で割った商の整数部分を各担当の百分率とし、余りを先頭の作業資源の担当に加える（`EX-14`）。GRS は各担当の百分率を 100 で割って Units を求める。材料資源と費用資源の担当では、GRS は原値の Units を書く。')
  })
})

describe('AT-82: isNonRecurringException', () => {
  it.each([
    ['kind 9 is a one-off', { type: 9 }, true],
    ['an empty kind is a one-off', { type: undefined }, true],
    ['kind 1 with no Period is a one-off', { type: 1 }, true],
    ['kind 1 with Period 1 is a one-off', { type: 1, period: 1 }, true],
    ['kind 1 with Period 2 repeats', { type: 1, period: 2 }, false],
    ['kind 2 (yearly) repeats', { type: 2 }, false],
    ['kind 6 (weekly) repeats', { type: 6 }, false],
  ] as const)('AT-82: %s', (_label, part, expected) => {
    const { type, ...rest } = part as Partial<Exception>
    const row = exceptionRow(rest)
    const { type: _defaultType, ...untyped } = row
    expect(isNonRecurringException(type === undefined ? untyped : { ...row, type })).toBe(expected)
  })
})

describe('AT-82 / DFC-1961: the reader tells only a recurring exception', () => {
  it('AT-82: Type 1 with Occurrences 1 (the official one-off shape) draws no recurring notice', () => {
    const one = '<Exception><EnteredByOccurrences>0</EnteredByOccurrences><TimePeriod><FromDate>2026-04-20T00:00:00</FromDate><ToDate>2026-04-20T23:59:00</ToDate></TimePeriod><Occurrences>1</Occurrences><Name>one</Name><Type>1</Type><DayWorking>0</DayWorking></Exception>'
    expect(recurringNoticesOf(calendarExceptionXml(one))).toBe(0)
  })

  it('AT-82: Type 1 every second day, and Type 2, each draw the notice', () => {
    const everySecond = '<Exception><TimePeriod><FromDate>2026-04-20T00:00:00</FromDate><ToDate>2026-04-30T23:59:00</ToDate></TimePeriod><Name>a</Name><Type>1</Type><Period>2</Period><DayWorking>0</DayWorking></Exception>'
    const yearly = '<Exception><TimePeriod><FromDate>2026-01-01T00:00:00</FromDate><ToDate>2030-01-01T23:59:00</ToDate></TimePeriod><Name>b</Name><Type>2</Type><DayWorking>0</DayWorking></Exception>'
    expect(recurringNoticesOf(calendarExceptionXml(everySecond))).toBe(1)
    expect(recurringNoticesOf(calendarExceptionXml(yearly))).toBe(1)
  })

  it('DFC-1961: the small sample another reader wrote reads with no recurring notice', () => {
    const sample = readFileSync(join(process.cwd(), 'sample-schedule', 'sample-small-website-renewal.en.xml'), 'utf8')
    expect(recurringNoticesOf(sample)).toBe(0)
  })
})

describe('FR-054 / DFC-1964: a recurring exception is not counted as days off', () => {
  // Why: 2010-06-15 is a Tuesday; the template works Monday to Friday.
  const tuesday = { year: 2010, month: 6, day: 15 }

  it('FR-054: a yearly exception over 2007..2026 leaves a Tuesday in that range working', () => {
    const yearly = exceptionRow({ type: 2, fromDate: '2007-01-01T00:00:00', toDate: '2026-01-01T23:59:00' })
    expect(isWorkingDay(workingCalendarOf(documentHolding([yearly]).scheduleData), tuesday)).toBe(true)
  })

  it('FR-054: the same range as a non-recurring exception makes that Tuesday a day off', () => {
    const once = exceptionRow({ fromDate: '2007-01-01T00:00:00', toDate: '2026-01-01T23:59:00' })
    expect(isWorkingDay(workingCalendarOf(documentHolding([once]).scheduleData), tuesday)).toBe(false)
  })
})

describe('EX-13 / DFC-1960: an added exception goes out in the official one-off shape', () => {
  it('EX-13: kind 1 with an empty carry writes Type 1, Occurrences 1, EnteredByOccurrences 0 in schema order', () => {
    const [written] = writtenElements(documentHolding([exceptionRow({})]), 'Exception')
    expect(written).toBeDefined()
    expect(elementTexts(written ?? '', 'Type')).toEqual(['1'])
    expect(elementTexts(written ?? '', 'Occurrences')).toEqual(['1'])
    expect(elementTexts(written ?? '', 'EnteredByOccurrences')).toEqual(['0'])
    expect(childNames(written ?? '').filter((name) => name !== 'FromDate' && name !== 'ToDate')).toEqual([
      'EnteredByOccurrences', 'TimePeriod', 'Occurrences', 'Name', 'Type', 'DayWorking',
    ])
  })

  it('EX-13: a carried Occurrences and EnteredByOccurrences go back as read', () => {
    const carried = exceptionRow({ grs: { passthrough: { Occurrences: '2', EnteredByOccurrences: '1' } } })
    const [written] = writtenElements(documentHolding([carried]), 'Exception')
    expect(elementTexts(written ?? '', 'Occurrences')).toEqual(['2'])
    expect(elementTexts(written ?? '', 'EnteredByOccurrences')).toEqual(['1'])
  })

  it('EX-13: a kind 9 row goes back as 9 and gains nothing', () => {
    const [written] = writtenElements(documentHolding([exceptionRow({ type: 9 })]), 'Exception')
    expect(elementTexts(written ?? '', 'Type')).toEqual(['9'])
    expect(elementTexts(written ?? '', 'Occurrences')).toEqual([])
    expect(elementTexts(written ?? '', 'EnteredByOccurrences')).toEqual([])
  })

  it('EX-13: a recurring kind 1 row (Period 2) gains nothing', () => {
    const [written] = writtenElements(documentHolding([exceptionRow({ period: 2 })]), 'Exception')
    expect(elementTexts(written ?? '', 'Occurrences')).toEqual([])
  })
})

// Spec: EX-14, EX-41, AS-13
describe('EX-14 / DFC-1962: an assignment goes out with Units', () => {
  const PEOPLE = [{ uid: 11, name: 'Ann' }, { uid: 12, name: 'Bob' }, { uid: 13, name: 'Cy' }]
  const assigned = (count: number, carry: Record<string, string> = {}): Document => asDocument({
    tasks: [taskRow(1)],
    scheduleData: {
      resources: PEOPLE,
      assignments: PEOPLE.slice(0, count).map((person, at) => ({
        uid: 21 + at, taskUid: 1, resourceUid: person.uid,
        ...(Object.keys(carry).length === 0 ? {} : { grs: { passthrough: carry } }),
      })),
    },
  })

  it('EX-14: the sole assignee of a Task writes Units 1', () => {
    expect(writtenElements(assigned(1), 'Assignment').map((one) => elementTexts(one, 'Units'))).toEqual([['1']])
  })

  it('EX-14: a carried Units is not written back -- the share is counted from the current assignees', () => {
    expect(writtenElements(assigned(1, { Units: '0.5' }), 'Assignment').map((one) => elementTexts(one, 'Units'))).toEqual([['1']])
  })

  it('EX-14: three assignees share 100 as 34, 33 and 33, the remainder going to the primary (AS-13)', () => {
    expect(writtenElements(assigned(3), 'Assignment').map((one) => elementTexts(one, 'Units'))).toEqual([['0.34'], ['0.33'], ['0.33']])
  })
})
