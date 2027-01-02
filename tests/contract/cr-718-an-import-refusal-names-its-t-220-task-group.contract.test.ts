// File: cr-718-an-import-refusal-names-its-t-220-task-group.contract.test: CR-718 spec-only cases: the import validation refuses under the table T-220 row that holds (IV-10, IV-14), not under a setting or a requirement (FR-076, FR-023).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import { blankTaskStyle, type Project, type Task } from '../../src/entity/document-model/schedule/schedule'
import {
  validateImportedDocument,
  type ImportCandidate,
  type ImportVerdict,
} from '../../src/use-case/validate-imported-document/validate-imported-document'
import { specTable, unbroken } from './spec-table'

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

// Spec: IMPS-1134
const AN_IMPORT_REFUSAL_CARRIES_ITS_T_220_ROW =
  '`GRS` が `FR-023` の検証で表 T-220 の違反を理由に文書を断るとき、`GRS` は、`NT-1` の通知と `Agent API` の拒否（表 T-035 の `AG-9a`）に違反した行の ID を使うこと。'
const NO_FALL_TO_A_T_233_ROW =
  '`GRS` は、表 T-220 の行 ID で `FR-038` の辞書から理由と次の一手を取り、表 T-233 の行に振り替えないこと。'
const A_REFUSAL_VALUE_CARRIES_THE_ROW_ID =
  'インポートの検証（`FR-023`）が拒んだとき、`GRS` は、理由の区分を、拒んだ `05-07-design.md` の 表 T-220 の行の行 ID とすること'
const IV_10 = '`start` と `finish` がともに非 `null` の `Task` で、`finish` が `start` より前でないこと'
// Why: CR-710 rewrote this clause (FR-054 reads instants and counts working time in minutes).
const IV_14 = '日付と日時の列が、日時として読め（時刻は 1 分の単位）、受け入れる日付の範囲に収まること。'

const t220Row = (specTableRowId: string) => {
  const found = specTable('T-220').rows.find((one) => one.id === specTableRowId)
  if (found === undefined) throw new Error(`table T-220 has no row ${specTableRowId}`)
  return found
}

describe('FR-076 / AG-9a / T-220 -- the clauses this file is driven by still stand', () => {
  it.each([AN_IMPORT_REFUSAL_CARRIES_ITS_T_220_ROW, NO_FALL_TO_A_T_233_ROW, A_REFUSAL_VALUE_CARRIES_THE_ROW_ID])('%s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })

  it('table T-220 rows IV-10 and IV-14 say what they refuse', () => {
    expect(t220Row('IV-10').cells.join(' ')).toContain(IV_10)
    expect(t220Row('IV-14').cells.join(' ')).toContain(IV_14)
  })
})

// Spec: S-119, T-214
// Why: the first day the import accepts is read off the table, never typed here.
const IMPORT_MIN_DATE = ((): string => {
  const found = /\d{4}-\d{2}-\d{2}/.exec(specTable('T-214').rows.find((one) => one.id === 'S-119')?.cells.join(' ') ?? '')
  if (found === null) throw new Error('table T-214 S-119 states no date')
  return found[0]
})()

const BEFORE_MIN_DATE = `${Number(IMPORT_MIN_DATE.slice(0, 4)) - 1}-12-31`

const GROUP = '11111111-0000-4000-8000-000000000001'

const taskOf = (part: Partial<Task> & { readonly uid: number }): Task =>
  ({
    grs: { style: blankTaskStyle(part.milestone === true), taskGroupId: GROUP },
    ...part,
  }) as Task

const projectOf = (part: Partial<Project> = {}): Project => ({
  title: 'A',
  ...part,
})

const documentOf = (tasks: readonly Task[], project: Project = projectOf()): Document =>
  ({
    grsJsonVersion: '2026-11-29T06:07:34Z',
    scheduleData: {
      scheduleDataTimeZone: { utcOffset: '+00:00' },
      sourceFormat: 'grs',
      importedTopTaskOutlineLevel: 1,
      documentMergeCount: 0,
      highestIssuedUid: 0,
      project,
      // Why: the open path judges every row of table T-220 (FR-023), so the document holds the one calendar IV-7 asks for.
      calendars: [{ uid: 1 }],
      tasks,
      taskGroups: [{ id: GROUP, siblingIndex: 0 }],
    },
    documentSettings: { themeHue: 'blue', delayDiagnosisSettings: { parentChildTaskProgressGapTolerance: { workingDays: 1, minutes: 0 } } },
    documentStamp: {
      scheduleDataUpdatedAt: '2026-08-17T00:00:00Z',
      documentUpdatedAt: '2026-08-17T00:00:00Z',
      lastEditedBy: { type: 'user' },
    },
  }) as unknown as Document

const SMALL = 1024

const verdictOf = (document: Document): ImportVerdict =>
  validateImportedDocument({ document, byteLength: SMALL, emptyRowTaskUids: [], fileFormat: 'grsJson' } as ImportCandidate)

const rulesOf = (verdict: ImportVerdict): readonly string[] => (verdict.ok ? [] : verdict.refusals.map((one) => one.rule))

const IN_RANGE = { start: '2026-01-05T08:00:00', finish: '2026-01-09T17:00:00' } as const

describe('IV-10 -- a Task that finishes before it starts is refused under IV-10', () => {
  // Spec: IMPS-481, IMPS-483
  it(`${AN_IMPORT_REFUSAL_CARRIES_ITS_T_220_ROW} -- finish before start`, () => {
    const verdict = verdictOf(documentOf([taskOf({ uid: 1, name: 't1', start: '2026-01-09T08:00:00', finish: '2026-01-05T17:00:00' })]))
    expect(verdict.ok).toBe(false)
    const rules = rulesOf(verdict)
    expect(rules, JSON.stringify(rules)).toContain('IV-10')
    expect(rules, 'FR-012 is a requirement, not a row of T-220').not.toContain('FR-012')
    expect(rules, 'a refusal never falls to a row of T-233').not.toContain('RS-15')
    expect(!verdict.ok && verdict.refusals.find((one) => one.rule === 'IV-10')?.notification).toBe('NT-1')
  })

  it('a control: finish on the start day is accepted', () => {
    expect(verdictOf(documentOf([taskOf({ uid: 1, name: 't1', start: '2026-01-05T08:00:00', finish: '2026-01-05T17:00:00' })]))).toEqual({ ok: true })
  })
})

describe(`IV-14 -- a date before importMinDate (${IMPORT_MIN_DATE}) is refused under IV-14, not under the setting`, () => {
  it.each(['creationDate', 'startDate', 'statusDate'] as const)(`${NO_FALL_TO_A_T_233_ROW} -- Project.%s`, (column) => {
    const verdict = verdictOf(documentOf([taskOf({ uid: 1, name: 't1', ...IN_RANGE })], projectOf({ [column]: `${BEFORE_MIN_DATE}T00:00:00` })))
    expect(verdict.ok).toBe(false)
    const rules = rulesOf(verdict)
    expect(rules, JSON.stringify(rules)).toContain('IV-14')
    expect(rules, 'S-119 is a setting, not a row of T-220').not.toContain('S-119')
    expect(rules, 'S-120 is a setting, not a row of T-220').not.toContain('S-120')
    expect(rules, 'a refusal never falls to a row of T-233').not.toContain('RS-15')
  })

  it('a Task date before importMinDate is refused under IV-14 as well', () => {
    const verdict = verdictOf(documentOf([taskOf({ uid: 1, name: 't1', start: `${BEFORE_MIN_DATE}T08:00:00`, finish: '2026-01-09T17:00:00' })]))
    expect(rulesOf(verdict)).toContain('IV-14')
    expect(rulesOf(verdict)).not.toContain('S-119')
  })

  it('a control: a Project date on importMinDate is accepted', () => {
    expect(verdictOf(documentOf([taskOf({ uid: 1, name: 't1', ...IN_RANGE })], projectOf({ creationDate: `${IMPORT_MIN_DATE}T00:00:00` })))).toEqual({ ok: true })
  })
})

// Spec: IMPS-1135, IMPS-478, RS-81
const AN_UNOWNED_IMPORT_REFUSAL_CARRIES_ITS_T_233_ROW =
  '`GRS JSON` の表示対象のタスクが `start` か `finish` を欠くとき、`GRS` は、`IMPS-478` に従い、`RS-81` で文書を断ること。'

describe('FR-076 (CR-719) -- a Task with no start is refused under the T-233 row whose 正 names FR-012', () => {
  it(AN_UNOWNED_IMPORT_REFUSAL_CARRIES_ITS_T_233_ROW, () => {
    expect(REQUIREMENTS).toContain(AN_UNOWNED_IMPORT_REFUSAL_CARRIES_ITS_T_233_ROW)
    const owner = specTable('T-233').rows.find((one) => one.id === 'RS-81')
    expect(owner, 'table T-233 has RS-81').toBeDefined()
    expect(owner?.by['正']?.trim()).toBe('`FR-012`')
    const rules = rulesOf(verdictOf(documentOf([taskOf({ uid: 1, name: 't1', finish: '2026-01-09T17:00:00' })])))
    expect(rules, JSON.stringify(rules)).toContain(owner?.id)
    expect(rules).not.toContain('FR-012')
    expect(rules).not.toContain('RS-15')
  })
})
