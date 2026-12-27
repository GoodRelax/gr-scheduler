// File: cr-919-imps-556-fm-4-a-held-reason-keeps-its-words-and-each-fix-row-tells-its-own-finding.contract.test: Contract tests: an edit after the diagnosis changes no reason of the open report (IMPS-556), and each fix row tells the finding it mends (FM-4).

import { describe, expect, it } from 'vitest'

import { OPENED_DELAY_DIAGNOSIS_REPORT, delayDiagnosisReportFromWindow } from '../../src/adapter/screen-renderer/delay-diagnosis-report'
import { NO_DELAY_FIX_VALUES, type DelayFixTables } from '../../src/adapter/screen-renderer/delay-fix-tables'
import displayWords from '../../src/adapter/screen-renderer/display-words.json'
import type { Document } from '../../src/entity/document-model/document/document'
import { delayFixLogRowsOf } from '../../src/entity/document-model/schedule/delay-fixes'
import { proposeDelayFixes, type FixProposalRow } from '../../src/entity/document-model/schedule/schedule'
import { NO_ROW_CHECKED, type ScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { pointerOf } from '../unit/cr-541-stage'
import { FINISH_OF, FS, START_OF, diagnosed, documentOf, type DocumentSpec, type TaskSpec } from './cr-731-stage'
import { windowStage, type WindowStage } from './cr-731-window-stage'
import { agentApiOf } from './cr-760-stage'

const REASON_AT = displayWords.delayReportColumns.findIndex((one) => one.specTableRowId === 'DT-7')
const STATUS: DocumentSpec = { statusDate: FINISH_OF('2027-05-01') }
const S = (day: string): string => START_OF(`2027-05-${day}`)
const F = (day: string): string => FINISH_OF(`2027-05-${day}`)

const [DESIGN, OPERATION, IMPLEMENT] = [3, 4, 5]
const TWO_DAYS = 9600

const PREDECESSORS: readonly TaskSpec[] = [
  { uid: DESIGN, name: '設計', start: S('10'), finish: F('14') },
  { uid: OPERATION, name: '運用', start: S('10'), finish: F('17') },
]

// Spec: IMPS-556, T-751, FV-16, DT-7
describe('IMPS-556 -- an edit after the diagnosis leaves the reasons of the open report as they were told', () => {
  const LAGGED = '予定の日付が依存の向きに反する（先行: 設計（UID 3）、種別: FS、ラグ: 2日、予定開始日: 2027/05/12、予定終了日: 2027/05/18、先行の予定開始日: 2027/05/10、先行の予定終了日: 2027/05/14）'
  const lagged = (): Document => documentOf(
    [PREDECESSORS[0] as TaskSpec, { uid: IMPLEMENT, name: '実装', start: S('12'), finish: F('18'), after: [[DESIGN, FS, TWO_DAYS]] }],
    STATUS,
  )
  const looped = (): Document => documentOf(
    [
      { uid: DESIGN, name: '設計', start: S('10'), finish: F('14'), after: [[OPERATION, FS]] },
      { uid: OPERATION, name: '運用', start: S('10'), finish: F('14'), after: [[DESIGN, FS]] },
      { uid: IMPLEMENT, name: '実装', start: S('17'), finish: F('18'), after: [[DESIGN, FS]] },
    ],
    STATUS,
  )

  const reasonsIn = (stage: WindowStage): readonly string[] => (stage.last().delayDiagnosisReport?.rows ?? []).map((row) => row.cells[REASON_AT] ?? '')

  async function reasonsAcross(document: Document, commands: readonly object[]): Promise<{ readonly before: readonly string[]; readonly after: readonly string[] }> {
    const stage = await windowStage(document)
    await stage.press('IC-107')
    const before = reasonsIn(stage)
    const api = agentApiOf(stage)
    expect(api.applyCommands({ expectedStamp: api.readStamp(), commands: commands as never }).isAccepted, 'premise: the write is accepted').toBe(true)
    await stage.key(pointerOf('move', 5, 5) as never)
    return { before, after: reasonsIn(stage) }
  }

  it.each([
    ['the lag is changed', { type: 'setDependencyLag', predecessorUid: DESIGN, successorUid: IMPLEMENT, lag: { type: 'workingDays', workingDays: 3 } }],
    ['the dependency is deleted', { type: 'deleteDependency', predecessorUid: DESIGN, successorUid: IMPLEMENT }],
    ['the predecessor is renamed', { type: 'editTask', taskUid: DESIGN, set: { name: '別の名' } }],
    ['the predecessor is deleted', { type: 'deleteTask', taskUid: DESIGN }],
  ] as const)('%s', async (_name, command) => {
    const { before, after } = await reasonsAcross(lagged(), [command])
    expect(before.some((one) => one.includes(LAGGED)), 'premise: the finding stands').toBe(true)
    expect(after.some((one) => one.includes(LAGGED))).toBe(true)
  })

  it('the cause a stopped task names keeps the name it was diagnosed with', async () => {
    const { before, after } = await reasonsAcross(looped(), [{ type: 'editTask', taskUid: DESIGN, set: { name: '別の名' } }])
    expect(before.join(), 'premise: a cause is named').toContain('設計')
    expect(after).toEqual(before)
  })
})

// Spec: FM-4, AV-34, RW-17, T-751
describe('FM-4 -- a fix row tells the finding it mends when its task holds two of one reason', () => {
  const twoLines = (): Document => documentOf(
    [...PREDECESSORS, { uid: IMPLEMENT, name: '実装', start: S('12'), finish: F('18'), after: [[DESIGN, FS], [OPERATION, FS]] }],
    STATUS,
  )
  const twoSuccessors = (): Document => documentOf(
    [
      { uid: DESIGN, name: '設計', start: S('10'), finish: F('14'), actualStart: S('10'), stop: F('12'), percentComplete: 50 },
      { uid: OPERATION, name: '運用', start: S('17'), finish: F('21'), actualStart: S('17'), after: [[DESIGN, FS]] },
      { uid: IMPLEMENT, name: '実装', start: S('17'), finish: F('21'), actualStart: S('17'), after: [[DESIGN, FS]] },
    ],
    { statusDate: FINISH_OF('2027-05-18') },
  )
  const session = { screen: { screenLanguage: 'ja' } } as unknown as ScreenSession
  const LAYOUT = { canvas: { x: 0, y: 40, width: 1000, height: 600 }, textSizeStep: 0 }

  function rowsOfReason(document: Document, reason: FixProposalRow['findingReason']): readonly FixProposalRow[] {
    const rows = proposeDelayFixes(document, diagnosed(document), []).filter((one) => one.findingReason === reason && one.causedBy === null)
    expect(rows.length, 'premise: two rows of one reason on one task').toBe(2)
    expect(new Set(rows.map((one) => one.taskUid)).size).toBe(1)
    return rows
  }

  function viewOf(document: Document, table: 'proposals' | 'log', tables: DelayFixTables) {
    const window = { ...OPENED_DELAY_DIAGNOSIS_REPORT, fixes: { ...NO_DELAY_FIX_VALUES, table } }
    return delayDiagnosisReportFromWindow(session, window, { ...NO_ROW_CHECKED }, diagnosed(document), document.scheduleData, LAYOUT, tables)
  }

  const textsOf = (view: ReturnType<typeof viewOf>): readonly string[] => (view?.rows ?? []).map((row) => row.cells.join(' | '))

  it.each([
    ['the predecessors', twoLines, 'planDatesViolateDependency', ['先行: 設計（UID 3）', '先行: 運用（UID 4）']],
    ['the successors', twoSuccessors, 'successorStartedPredecessorUnfinished', ['後続: 運用（UID 4）', '後続: 実装（UID 5）']],
  ] as const)('the proposals name %s one by one', (_name, make, reason, named) => {
    const document = make()
    const proposals = rowsOfReason(document, reason)
    const texts = textsOf(viewOf(document, 'proposals', { proposals, log: [] }))
    expect(named.map((one) => texts.filter((text) => text.includes(one)).length)).toEqual([1, 1])
  })

  it('the refusal telling names the predecessor of the refused row', () => {
    const document = twoLines()
    const row = rowsOfReason(document, 'planDatesViolateDependency').find((one) => one.relatedTaskUids.includes(OPERATION)) as FixProposalRow
    const view = viewOf(document, 'proposals', { proposals: [], log: [], telling: { kind: 'refused', row, reason: 'RS-1' } })
    expect(view?.fixFooter?.telling).toContain('先行: 運用（UID 4）')
  })

  const loggedTexts = (document: Document, rows: readonly FixProposalRow[]): readonly string[] => {
    const issued = rows.map((one) => ({ ...one, isChecked: true, isCheckable: true }))
    return textsOf(viewOf(document, 'log', { proposals: [], log: delayFixLogRowsOf(issued, F('31'), { type: 'user' }) }))
  }

  it('the fix log names the predecessor whose dependency was changed', () => {
    const document = twoLines()
    const texts = loggedTexts(document, rowsOfReason(document, 'planDatesViolateDependency'))
    expect(['先行: 設計（UID 3）', '先行: 運用（UID 4）'].map((one) => texts.filter((text) => text.includes(one)).length)).toEqual([1, 1])
  })

  it('a log row that keeps no other end, and fits two findings, names neither', () => {
    const document = twoSuccessors()
    const texts = loggedTexts(document, rowsOfReason(document, 'successorStartedPredecessorUnfinished'))
    expect(texts.length).toBe(2)
    for (const text of texts) {
      expect(text).toContain('後続が着手しているのに、実績終了が入力されていない')
      expect(text).not.toContain('後続: ')
    }
  })
})
