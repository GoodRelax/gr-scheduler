// File: dfc-577-iv-21-import-refuses-a-negative-actual.test: DFC-577: import refuses a Task whose actual length, counted from actualStart to its last day, is negative (IV-21, OP-5, FR-023).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import {
  blankTaskStyle,
  DEFAULT_CALENDAR_VALUES,
  type Task,
} from '../../src/entity/document-model/schedule/schedule'
import {
  validateImportedDocument,
  type ImportCandidate,
  type ImportVerdict,
} from '../../src/use-case/validate-imported-document/validate-imported-document'
import { specTable, unbroken } from './spec-table'

const SPEC = join(process.cwd(), 'docs', 'spec')
const REQUIREMENTS = unbroken(readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8'))

const cellOf = (tableId: string, specTableRowId: string, heading: string): string => {
  const row = specTable(tableId).rows.find((one) => one.id === specTableRowId)
  if (row === undefined) throw new Error(`table ${tableId} has no row ${specTableRowId}`)
  const cell = row.by[heading]
  if (cell === undefined) {
    throw new Error(
      `table ${tableId} has no ${heading} column; it has ${Object.keys(row.by).join(', ')}`,
    )
  }
  return cell
}

// Spec: IV-21
const IV_21_NOT_BELOW_ZERO =
  '`Task.actualStart` と実績の終わりがあるとき、`GRS` は、`FR-011` の `IMPS-412` に従って求めた実績の長さが 0 分以上であることを確かめること。' +
  '`GRS` は、完了したタスクでは `Task.actualFinish` を、進行中か中断中のタスクでは `Task.actualStop` を実績の終わりとすること。'

const IV_21_FLOOR_IS_NOT_ITS_CONCERN = '実績の長さの下限（`S-129`）は `FR-011` が定める。'

// Why: CR-710 rewrote this clause (FR-054 reads instants and counts working time in minutes).
const FR_011_NEGATIVE_LENGTH =
  '`GRS` は、終わりが `actualStart` より前のときの長さを、終わりから `actualStart` までの稼働時間の合計に負の符号を付けたものにすること。'

// Spec: OP-5
const OP_5_REGARDLESS_OF_PATH =
  '`GRS` は、`OP-3` の選択に先立って `FR-023` の検証を行うこと。' +
  '`GRS` は、選択を省く経路でも文書に反映する前に検証を終えること。'

// Spec: FR-023, IMPS-933
const FR_023_STATEMENT =
  '外部からファイルを開くとき、`GRS` は、入力を信頼せず、表 T-646 に従って検証すること。'

// Spec: IV-21, IMPS-415, OP-5, FR-023, IMPS-933
describe('DFC-577 premise -- the clauses this test is built from', () => {
  it('T-220 IV-21, FR-011, T-024a OP-5 and FR-023 still read as quoted here', () => {
    expect(cellOf('T-220', 'IV-21', '不変条件')).toContain(IV_21_NOT_BELOW_ZERO)
    expect(cellOf('T-220', 'IV-21', '不変条件')).toContain(IV_21_FLOOR_IS_NOT_ITS_CONCERN)
    expect(cellOf('T-220', 'IV-21', '不変条件')).toContain('MSPDI をインポートするとき、`GRS` は、表 T-762 に従って日付を補った後に、予定と実績の開始日時と終了日時を別々に比べること。')
    expect(cellOf('T-220', 'IV-21', '不変条件')).toContain('もし予定か実績の終了日時が開始日時より前の場合、`GRS` は、稼働時間が 0 分でも該当タスクを除いて一覧に出すこと。')
    expect(REQUIREMENTS).toContain(FR_011_NEGATIVE_LENGTH)
    expect(cellOf('T-024a', 'OP-5', '規則')).toContain(OP_5_REGARDLESS_OF_PATH)
    expect(REQUIREMENTS).toContain(FR_023_STATEMENT)
    expect(REQUIREMENTS).toContain('`GRS` は、`IMPS-1306` が定めるスキーマと表 T-220 の全行に照らして取り込み候補の文書を検証すること。')
  })
})

const TASK_GROUP_ID = '00000000-0000-4000-8000-000000000001'

const taskOf = (part: Omit<Task, 'grs'>): Task => ({
  ...part,
  grs: { style: blankTaskStyle(part.milestone === true), taskGroupId: TASK_GROUP_ID },
})

const documentOf = (tasks: readonly Task[]): Document => ({
  grsJsonVersion: '2026-11-29T06:07:34Z',
  documentStamp: {
    scheduleDataUpdatedAt: '2026-08-17T00:00:00Z',
    documentUpdatedAt: '2026-08-17T00:00:00Z',
    lastEditedBy: { type: 'user' },
  },
  documentSettings: {},
  scheduleData: {
    scheduleDataTimeZone: { utcOffset: '+00:00' },
    sourceFormat: 'grs',
    importedTopTaskOutlineLevel: 1,
    documentMergeCount: 0,
    highestIssuedUid: 1,
    project: { title: 'A' },
    // Why: the open path judges every row of table T-220 (FR-023), so the document holds the one calendar IV-7 asks for.
    calendars: [{ uid: 1 }],
    tasks,
    taskGroups: [{ id: TASK_GROUP_ID, name: 'g1', siblingIndex: 0, style: { color: { type: 'theme' } } }],
  },
})

const SMALL = 1024

const candidateOf = (document: Document): ImportCandidate => ({
  document,
  byteLength: SMALL,
  emptyRowTaskUids: [], fileFormat: 'grsJson',
})

const verdictOf = (document: Document): ImportVerdict =>
  validateImportedDocument(candidateOf(document))

const refusalsOf = (verdict: ImportVerdict) => (verdict.ok ? [] : verdict.refusals)

const startSide = (day: string): string => `${day}T${DEFAULT_CALENDAR_VALUES['S-482']}`
const finishSide = (day: string): string => `${day}T${DEFAULT_CALENDAR_VALUES['S-483']}`

const IN_RANGE = { start: startSide('2026-01-05'), finish: finishSide('2026-01-09') } as const

const runningUntil = (stop: string): Task =>
  taskOf({ uid: 1, name: 't1', ...IN_RANGE, actualStart: startSide('2026-01-05'), actualStop: finishSide(stop) })

const finishedOn = (actualFinish: string): Task =>
  taskOf({
    uid: 1,
    name: 't1',
    ...IN_RANGE,
    actualStart: startSide('2026-01-05'),
    actualFinish: finishSide(actualFinish),
  })

// Spec: UF-22, IV-21, FR-011
describe('ValidateImportedDocument (UF-22) -- DFC-577, IV-21 on the import path', () => {
  it('IV-21 refuses a running Task whose stop falls on the worked Thursday before its Monday actualStart, a worked Friday between (CR-741: a date-only Friday stop reads as 17:00 and counts zero)', () => {
    const verdict = verdictOf(documentOf([runningUntil('2026-01-01')]))
    expect(verdict.ok).toBe(false)
    const breach = refusalsOf(verdict).find((one) => one.rule === 'IV-21')
    expect(breach, JSON.stringify(refusalsOf(verdict))).toBeDefined()
    expect(breach?.notification).toBe('NT-1')
    expect(typeof breach?.what).toBe('string')
    expect(breach?.what.length).toBeGreaterThan(0)
  })

  it('IV-21 refuses a finished Task whose actualFinish falls before its actualStart with a worked day between', () => {
    const verdict = verdictOf(documentOf([finishedOn('2026-01-01')]))
    expect(verdict.ok).toBe(false)
    expect(refusalsOf(verdict).some((one) => one.rule === 'IV-21'), JSON.stringify(refusalsOf(verdict))).toBe(true)
  })

  it('a control document, identical except stop is after actualStart, is accepted', () => {
    const verdict = verdictOf(documentOf([runningUntil('2026-01-07')]))
    expect(verdict).toEqual({ ok: true })
  })

  it('a stop on the Sunday before actualStart counts zero, which IV-21 leaves to the FR-011 floor', () => {
    const verdict = verdictOf(documentOf([runningUntil('2026-01-04')]))
    expect(refusalsOf(verdict).some((one) => one.rule === 'IV-21'), JSON.stringify(refusalsOf(verdict))).toBe(false)
  })
})
