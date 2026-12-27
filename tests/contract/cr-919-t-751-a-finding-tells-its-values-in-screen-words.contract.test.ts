// File: cr-919-t-751-a-finding-tells-its-values-in-screen-words.contract.test: Contract tests for table T-751: a finding of the Delay Diagnosis Report tells its values in screen words, in all four places it is read.

import { describe, expect, it } from 'vitest'

import {
  OPENED_DELAY_DIAGNOSIS_REPORT,
  delayDiagnosisReportFromWindow,
  delayDiagnosisReportMarkdownOf,
  delayFixLogTsvOf,
} from '../../src/adapter/screen-renderer/delay-diagnosis-report'
import { NO_DELAY_FIX_VALUES, type DelayFixTables } from '../../src/adapter/screen-renderer/delay-fix-tables'
import displayWords from '../../src/adapter/screen-renderer/display-words.json'
import { findingReasonsInRowOrder, findingReasonRowOf, type FindingReason, type FindingValues } from '../../src/entity/document-model/schedule/delay-diagnosis'
import { diagnoseDelay, proposeDelayFixes, workingCalendarOf, type DelayDiagnosisReport, type ScheduleData } from '../../src/entity/document-model/schedule/schedule'
import { NO_ROW_CHECKED, type ScreenSession, type TableView } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { SEEDS, seededDocument } from '../fixtures/delay-diagnosis-documents'
import { FINISH_OF, FS, START_OF, diagnosed, documentOf } from './cr-731-stage'
import { specTable } from './spec-table'

type Language = 'ja' | 'en'
const LANGUAGES: readonly Language[] = ['ja', 'en']

const SS = 3
const TWO_DAYS = 9600
const NO_VIEW: TableView = { ...NO_ROW_CHECKED }
const LAYOUT = { canvas: { x: 0, y: 40, width: 1000, height: 600 }, textSizeStep: 0 }
const REASON_AT = displayWords.delayReportColumns.findIndex((one) => one.specTableRowId === 'DT-7')

// Why: these two speak in their own told words (DT-7), so table T-751 does not shape them.
const TOLD_IN_OWN_WORDS: readonly FindingReason[] = ['parentProgressPointOutsideLeafDescendants', 'milestoneAchievedWithoutActualFinish']

const S = (day: string): string => START_OF(`2027-${day}`)
const F = (day: string): string => FINISH_OF(`2027-${day}`)
const sessionIn = (language: Language): ScreenSession => ({ screen: { screenLanguage: language } }) as unknown as ScreenSession

interface Told {
  readonly findingReason: FindingReason
  readonly values: FindingValues
  readonly ja: string
  readonly en: string
}

// Why: the finished sentences the owner accepted (BGQA104 table C, the omission aspects by BGQA106), one per finding reason that shows values.
const TOLD: readonly Told[] = [
  {
    findingReason: 'dependencyCycle',
    values: { predecessorUids: [5, 8] },
    ja: '依存が循環している（先行タスク: 実装（UID 5）、試験（UID 8））',
    en: 'The dependencies form a loop (Predecessor Tasks: Implement (UID 5), Test (UID 8))',
  },
  {
    findingReason: 'selfDependency',
    values: { predecessorUid: 5 },
    ja: '同じタスクを先行と後続にする依存（自己依存）（先行: 実装（UID 5））',
    en: 'A dependency links a task to the same task (Predecessor: Implement (UID 5))',
  },
  {
    findingReason: 'duplicateDependency',
    values: { predecessorUid: 3 },
    ja: '同じ先行から同じ後続へ依存が 2 本以上ある（先行: 設計（UID 3））',
    en: 'Two or more dependencies run from the same predecessor to the same successor (Predecessor: Design (UID 3))',
  },
  {
    findingReason: 'milestoneStartDiffersFromFinish',
    values: { milestone: true, start: S('03-01'), finish: F('03-03') },
    ja: 'マイルストーンなのに開始と終了が違う（予定開始日: 2027/03/01、予定終了日: 2027/03/03）',
    en: 'A milestone whose start and finish differ (Planned Start: 2027/03/01; Planned Finish: 2027/03/03)',
  },
  {
    findingReason: 'percentCompleteWithoutActualStart',
    values: { percentComplete: 30, actualStart: null },
    ja: '完了率が 0 より大きいのに実績開始が無い（完了率: 30%、実績開始日: （空白））',
    en: 'Progress above 0 but no actual start (% Complete: 30%; Actual Start: (Blanks))',
  },
  {
    findingReason: 'actualFinishWithoutActualStart',
    values: { actualFinish: F('03-10'), actualStart: null },
    ja: '実績終了があるのに実績開始が無い（実績終了日: 2027/03/10、実績開始日: （空白））',
    en: 'An actual finish but no actual start (Actual Finish: 2027/03/10; Actual Start: (Blanks))',
  },
  {
    findingReason: 'stopOrResumeWithoutActualStart',
    values: { percentComplete: 0, actualStart: null, stop: null, resume: S('03-15') },
    ja: '未着手なのに中断または再開の日を持つ（完了率: 0%、実績開始日: （空白）、中断日: （空白）、再開予定日: 2027/03/15）',
    en: 'Not started but has a stop or resume date (% Complete: 0%; Actual Start: (Blanks); Stop Date: (Blanks); Resume Date: 2027/03/15)',
  },
  {
    findingReason: 'parentFinishedChildUnfinished',
    values: { actualFinish: F('03-20'), childTaskUids: [5, 8] },
    ja: '親が完了なのに、子に未完了がある（実績終了日: 2027/03/20、子タスク: 実装（UID 5）、試験（UID 8））',
    en: 'The parent is finished but a child is not (Actual Finish: 2027/03/20; Child Tasks: Implement (UID 5), Test (UID 8))',
  },
  {
    findingReason: 'childrenFinishedParentUnfinished',
    values: { actualFinish: null, childTaskUids: [3, 5, 8] },
    ja: '子が全部完了なのに、親が未完了（実績終了日: （空白）、子タスク: 設計（UID 3）、実装（UID 5）、試験（UID 8））',
    en: 'Every child is finished but the parent is not (Actual Finish: (Blanks); Child Tasks: Design (UID 3), Implement (UID 5), Test (UID 8))',
  },
  {
    findingReason: 'parentPlanDatesDifferFromChildren',
    values: { start: S('03-01'), finish: F('03-20'), childStart: S('03-02'), childFinish: F('03-25') },
    ja: '親の予定の両端が、子の両端と違う（予定開始日: 2027/03/01、予定終了日: 2027/03/20、子タスクの最も早い予定開始日: 2027/03/02、子タスクの最も遅い予定終了日: 2027/03/25）',
    en: 'The planned ends of the parent differ from the planned ends of the children (Planned Start: 2027/03/01; Planned Finish: 2027/03/20; Earliest Planned Start of the Child Tasks: 2027/03/02; Latest Planned Finish of the Child Tasks: 2027/03/25)',
  },
  {
    findingReason: 'parentActualDatesDifferFromChildren',
    values: { actualStart: S('03-01'), actualFinish: null, childActualStart: S('03-02'), childActualFinish: null },
    ja: '親の実績の両端が、子の両端と違う（実績開始日: 2027/03/01、実績終了日: （空白）、子タスクの最も早い実績開始日: 2027/03/02、子タスクの最も遅い実績終了日: （空白））',
    en: 'The actual ends of the parent differ from the actual ends of the children (Actual Start: 2027/03/01; Actual Finish: (Blanks); Earliest Actual Start of the Child Tasks: 2027/03/02; Latest Actual Finish of the Child Tasks: (Blanks))',
  },
  {
    findingReason: 'successorFinishedPredecessorUnfinished',
    values: { predecessorUid: 5, linkType: FS, predecessorActualStart: S('03-05'), predecessorActualFinish: null, actualFinish: F('03-12') },
    ja: '後続が完了しているのに、依存が縛る先行の端がまだ起きていない（先行: 実装（UID 5）、種別: FS、先行の実績開始日: 2027/03/05、先行の実績終了日: （空白）、実績終了日: 2027/03/12）',
    en: "The successor is finished but the predecessor end the successor waits for has not happened (Predecessor: Implement (UID 5); Type: FS; Predecessor's Actual Start: 2027/03/05; Predecessor's Actual Finish: (Blanks); Actual Finish: 2027/03/12)",
  },
  {
    findingReason: 'successorFinishedPredecessorNotStarted',
    values: { predecessorUid: 5, linkType: SS, predecessorActualStart: null, predecessorActualFinish: null, actualFinish: F('03-12') },
    ja: '後続が完了しているのに、依存が縛る先行の端がまだ起きていない（先行: 実装（UID 5）、種別: SS、先行の実績開始日: （空白）、先行の実績終了日: （空白）、実績終了日: 2027/03/12）',
    en: "The successor is finished but the predecessor end the successor waits for has not happened (Predecessor: Implement (UID 5); Type: SS; Predecessor's Actual Start: (Blanks); Predecessor's Actual Finish: (Blanks); Actual Finish: 2027/03/12)",
  },
  {
    findingReason: 'milestoneFinishedPredecessorUnfinished',
    values: { actualFinish: F('03-31'), predecessorUids: [8] },
    ja: '手で完了にしたマイルストーンの先行に、未完了がある（実績終了日: 2027/03/31、先行タスク: 試験（UID 8））',
    en: 'A milestone finished by hand has an unfinished predecessor (Actual Finish: 2027/03/31; Predecessor Tasks: Test (UID 8))',
  },
  {
    findingReason: 'planDatesViolateDependency',
    values: { predecessorUid: 3, linkType: FS, linkLag: TWO_DAYS, start: S('03-04'), finish: F('03-10'), predecessorStart: S('03-01'), predecessorFinish: F('03-05') },
    ja: '予定の日付が依存の向きに反する（先行: 設計（UID 3）、種別: FS、ラグ: 2日、予定開始日: 2027/03/04、予定終了日: 2027/03/10、先行の予定開始日: 2027/03/01、先行の予定終了日: 2027/03/05）',
    en: "The planned dates go against a dependency (Predecessor: Design (UID 3); Type: FS; Lag: 2d; Planned Start: 2027/03/04; Planned Finish: 2027/03/10; Predecessor's Planned Start: 2027/03/01; Predecessor's Planned Finish: 2027/03/05)",
  },
  {
    findingReason: 'dependencyBetweenParentAndChild',
    values: { predecessorUid: 2, parentTaskUid: 2 },
    ja: '親タスクと子タスクの関係にある 2 つのタスクの間に依存がある（先行: 開発（UID 2）、親タスク: 開発（UID 2））',
    en: 'A dependency joins a parent and a child of the parent (Predecessor: Development (UID 2); Parent Task: Development (UID 2))',
  },
  {
    findingReason: 'milestoneHasChildren',
    values: { milestone: true, childTaskUids: [3] },
    ja: 'このタスクを束ねる上位タスクが無い（子タスク: 設計（UID 3））',
    en: 'No summary task holds the task (Child Tasks: Design (UID 3))',
  },
  {
    findingReason: 'successorStartedPredecessorNotStarted',
    values: { predecessorUid: 3, actualStart: S('03-02') },
    ja: '先行が未着手なのに、後続が着手済み（先行: 設計（UID 3）、実績開始日: 2027/03/02）',
    en: 'The predecessor has not started but the successor has (Predecessor: Design (UID 3); Actual Start: 2027/03/02)',
  },
  {
    findingReason: 'actualDatesViolateDependency',
    values: { predecessorUid: 3, linkType: FS, actualStart: S('03-02'), actualFinish: null, predecessorActualStart: S('03-01'), predecessorActualFinish: F('03-05') },
    ja: '実績の日付が依存の向きに反する（先行: 設計（UID 3）、種別: FS、実績開始日: 2027/03/02、実績終了日: （空白）、先行の実績開始日: 2027/03/01、先行の実績終了日: 2027/03/05）',
    en: "The actual dates go against a dependency (Predecessor: Design (UID 3); Type: FS; Actual Start: 2027/03/02; Actual Finish: (Blanks); Predecessor's Actual Start: 2027/03/01; Predecessor's Actual Finish: 2027/03/05)",
  },
  {
    findingReason: 'actualDateAfterStatusDate',
    values: { actualStart: S('04-02'), stop: null, actualFinish: null },
    ja: '実績の日付が基準日より後（実績開始日: 2027/04/02、中断日: （空白）、実績終了日: （空白））',
    en: 'An actual date is after the status date (Actual Start: 2027/04/02; Stop Date: (Blanks); Actual Finish: (Blanks))',
  },
  {
    findingReason: 'actualStartMissing',
    values: { start: S('03-01'), actualStart: null },
    ja: '実績開始が入力されていない（予定開始日: 2027/03/01、実績開始日: （空白））',
    en: 'Actual start not entered (Planned Start: 2027/03/01; Actual Start: (Blanks))',
  },
  {
    findingReason: 'finishPassedWithoutActualFinishOrStop',
    values: { finish: F('03-10'), actualStart: S('03-02'), actualFinish: null, stop: null },
    ja: '予定終了日を過ぎたのに、実績終了も中断も入力されていない（予定終了日: 2027/03/10、実績開始日: 2027/03/02、実績終了日: （空白）、中断日: （空白））',
    en: 'Past the planned finish but no actual finish or stop entered (Planned Finish: 2027/03/10; Actual Start: 2027/03/02; Actual Finish: (Blanks); Stop Date: (Blanks))',
  },
  {
    findingReason: 'successorStartedPredecessorUnfinished',
    values: { actualFinish: null, successorUid: 8 },
    ja: '後続が着手しているのに、実績終了が入力されていない（実績終了日: （空白）、後続: 試験（UID 8））',
    en: 'A successor has started but no actual finish entered (Actual Finish: (Blanks); Successor: Test (UID 8))',
  },
  {
    findingReason: 'derivedParentUndetermined',
    values: { parentTaskUid: null, candidateParentTaskUids: [2, 4] },
    ja: '親タスクが 1 つに決まらない（親タスク: （空白）、親タスクの候補: 開発（UID 2）、運用（UID 4））',
    en: 'The parent task cannot be determined (Parent Task: (Blanks); Parent Task Candidates: Development (UID 2), Operation (UID 4))',
  },
]

const NAMES: Readonly<Record<Language, readonly (readonly [number, string])[]>> = {
  ja: [[2, '開発'], [3, '設計'], [4, '運用'], [5, '実装'], [8, '試験'], [9, 'リリース']],
  en: [[2, 'Development'], [3, 'Design'], [4, 'Operation'], [5, 'Implement'], [8, 'Test'], [9, 'Release']],
}

const SUBJECT = 9

const lagLink = (linkLag: number | null, lagFormat: number) => ({ predecessorUid: 3, type: FS, ...(linkLag === null ? {} : { linkLag }), lagFormat })

function scheduleIn(language: Language, link = lagLink(TWO_DAYS, 7), renamed: Readonly<Record<number, string>> = {}, otherLinks: readonly object[] = []): ScheduleData {
  return {
    scheduleDataTimeZone: { utcOffset: '+00:00' },
    project: { minutesPerDay: 480, minutesPerWeek: 2400 },
    tasks: NAMES[language].map(([uid, name]) => ({
      uid,
      name: renamed[uid] ?? name,
      start: S('03-01'),
      finish: F('03-31'),
      milestone: false,
      ...(uid === SUBJECT ? { predecessorLinks: [...otherLinks, link] } : {}),
    })),
  } as unknown as ScheduleData
}

const reportOf = (one: Pick<Told, 'findingReason' | 'values'>): DelayDiagnosisReport => ({
  isDiagnosed: true,
  statusDate: F('03-31'),
  findings: [{ ...one, findingType: findingReasonRowOf(one.findingReason).startsWith('VO') ? 'omission' : 'suspicion', fixStageIndex: 0, taskUid: SUBJECT, taskName: '', suggestedActualFinish: null }],
  bottlenecks: [],
  endTaskDelays: [],
  diagnosisBlockers: [],
  unreliableTaskCount: 0,
  diagnosisMarks: [],
  finishedDelayContributions: [],
  derivedParentTasks: [],
  delays: [],
})

function reasonsOf(language: Language, report: DelayDiagnosisReport, schedule: ScheduleData, isTimeOfDayVisible = false): readonly string[] {
  const view = delayDiagnosisReportFromWindow(
    sessionIn(language), OPENED_DELAY_DIAGNOSIS_REPORT, NO_VIEW, report, schedule, LAYOUT, undefined, isTimeOfDayVisible,
  )
  return (view?.rows ?? []).map((row) => row.cells[REASON_AT] ?? '')
}

const toldOf = (reason: FindingReason): Told => {
  const found = TOLD.find((one) => one.findingReason === reason)
  if (found === undefined) throw new Error(`no sentence for ${reason}`)
  return found
}

// Spec: T-751, DT-7, FV-1, FV-2, FV-3, FV-4, FV-5, FV-6, FV-7, FV-8, FV-9, FV-10, FV-11, FV-12, FV-13, FV-14, FV-15, FV-16, FV-17, FV-18
describe('T-751 -- every finding with values reads as the sentence the owner accepted', () => {
  it('the sentences cover every finding reason but the two told in their own words', () => {
    const covered = [...TOLD.map((one) => one.findingReason), ...TOLD_IN_OWN_WORDS]
    expect([...covered].sort()).toEqual([...findingReasonsInRowOrder()].sort())
  })

  for (const language of LANGUAGES) {
    it.each(TOLD.map((one) => [one.findingReason, one] as const))(`${language}: %s`, (_reason, one) => {
      expect(reasonsOf(language, reportOf(one), scheduleIn(language))).toEqual([one[language]])
    })
  }
})

// Spec: T-751, FV-16, IMPS-350, IMPS-352, IMPS-360, IMPS-361, TX-3, TX-7, TX-10, SQ-1
describe('T-751 -- the kinds of value', () => {
  const lagged = toldOf('planDatesViolateDependency')
  const told = (language: Language, link: ReturnType<typeof lagLink>, isTimeOfDayVisible = false): string =>
    reasonsOf(language, reportOf({ ...lagged, values: { ...lagged.values, linkLag: link.linkLag ?? null } }), scheduleIn(language, link), isTimeOfDayVisible)[0] ?? ''

  it.each([
    ['a lag in days', lagLink(TWO_DAYS, 7), 'ラグ: 2日、', 'Lag: 2d;'],
    ['a lead', lagLink(-TWO_DAYS, 7), 'ラグ: -2日、', 'Lag: -2d;'],
    ['a zero lag', lagLink(0, 7), 'ラグ: 0日、', 'Lag: 0d;'],
    ['a zero lag typed in hours', lagLink(0, 5), 'ラグ: 0日、', 'Lag: 0d;'],
    ['an empty lag', lagLink(null, 7), 'ラグ: 0日、', 'Lag: 0d;'],
    ['a lag in hours', lagLink(1800, 5), 'ラグ: 3h、', 'Lag: 3h;'],
    ['a lag in minutes', lagLink(300, 3), 'ラグ: 30m、', 'Lag: 30m;'],
    ['a lag in elapsed days', lagLink(28800, 8), 'ラグ: 2ed、', 'Lag: 2ed;'],
    ['a lag in weeks', lagLink(24000, 9), 'ラグ: 1w、', 'Lag: 1w;'],
  ] as const)('%s in a document that shows no time of day', (_name, link, ja, en) => {
    expect(told('ja', link)).toContain(ja)
    expect(told('en', link)).toContain(en)
  })

  it.each([
    ['whole days', lagLink(TWO_DAYS, 7), '2d'],
    ['days and hours', lagLink(6000, 7), '1d 2h'],
    ['a zero lag', lagLink(0, 7), '0h'],
    ['an empty lag', lagLink(null, 7), '0h'],
  ] as const)('%s in a document that shows the time of day is spelled as TX-10 in both languages', (_name, link, spelled) => {
    expect(told('ja', link, true)).toContain(`ラグ: ${spelled}、`)
    expect(told('en', link, true)).toContain(`Lag: ${spelled};`)
  })

  it.each([
    ['another type', { predecessorUid: 3, type: SS, linkLag: TWO_DAYS, lagFormat: 5 }],
    ['another lag', { predecessorUid: 3, type: FS, linkLag: 1800, lagFormat: 5 }],
    ['another predecessor', { predecessorUid: 5, type: FS, linkLag: TWO_DAYS, lagFormat: 5 }],
  ] as const)('a dependency of %s standing first does not lend its lag format', (_name, other) => {
    const schedule = scheduleIn('en', lagLink(TWO_DAYS, 7), {}, [other])
    expect(reasonsOf('en', reportOf(lagged), schedule)).toEqual([lagged.en])
  })

  it('a document that shows the time of day tells the time of each date', () => {
    const text = told('en', lagLink(TWO_DAYS, 7), true)
    expect(text).toContain('Planned Start: 2027/03/04 8:00;')
    expect(text).toContain('Planned Finish: 2027/03/10 17:00;')
  })

  it('a task with no name is told as (No name) with its UID, and a $ in a name is kept as it is', () => {
    const cycle = toldOf('dependencyCycle')
    const named = (language: Language) => reasonsOf(language, reportOf(cycle), scheduleIn(language, undefined, { 5: '', 8: "A$&B$'" }))[0]
    expect(named('ja')).toBe("依存が循環している（先行タスク: （名前なし）（UID 5）、A$&B$'（UID 8））")
    expect(named('en')).toBe("The dependencies form a loop (Predecessor Tasks: (No name) (UID 5), A$&B$' (UID 8))")
  })

  it('an empty list of tasks is told as blank, and a task the document does not hold as (No name) with its UID', () => {
    const undetermined = reportOf({ findingReason: 'derivedParentUndetermined', values: { parentTaskUid: null, candidateParentTaskUids: [] } })
    expect(reasonsOf('ja', undetermined, scheduleIn('ja'))).toEqual(['親タスクが 1 つに決まらない（親タスク: （空白）、親タスクの候補: （空白））'])
    expect(reasonsOf('en', undetermined, scheduleIn('en'))).toEqual(['The parent task cannot be determined (Parent Task: (Blanks); Parent Task Candidates: (Blanks))'])
    const dangling = reportOf({ findingReason: 'duplicateDependency', values: { predecessorUid: 77 } })
    expect(reasonsOf('en', dangling, scheduleIn('en'))[0]).toContain('(Predecessor: (No name) (UID 77))')
  })

  it.each(LANGUAGES)('%s: a finding with no value is the aspect word alone, with no brackets', (language) => {
    const one = toldOf('selfDependency')
    const aspect = one[language].slice(0, one[language].lastIndexOf(language === 'ja' ? '（先行' : ' (Predecessor'))
    expect(reasonsOf(language, reportOf({ ...one, values: {} }), scheduleIn(language))).toEqual([aspect])
  })

  it('a value with no item name in the table is left out instead of showing its key', () => {
    const one = toldOf('selfDependency')
    expect(reasonsOf('en', reportOf({ ...one, values: { ...one.values, notInTheTable: 1 } }), scheduleIn('en'))).toEqual([one.en])
  })
})

const tableKeys = (): readonly string[] =>
  specTable('T-751').rows.flatMap((row) => [...(row.by['値の鍵'] ?? '').matchAll(/`([^`]+)`/g)].map((found) => found[1] ?? ''))

const codesIn = (cell: string): readonly string[] => [...cell.matchAll(/`([^`]+)`/g)].map((found) => found[1] ?? '')

// Spec: T-752, FK-1, FK-2, FK-3, FK-4, FK-5, FK-6, FK-7, FK-8, FK-9, FK-10, FK-11, FK-12, FK-13, FK-14, FK-15, FK-16, FK-17, FK-18, FK-19, FK-20, FK-21
describe('T-752 -- the order of the items', () => {
  const orders = specTable('T-752').rows.flatMap((row) =>
    codesIn(row.by['観点'] ?? '').map((aspectRow) => ({ aspectRow, keys: codesIn((row.by['項目の並び（値の鍵、左から）'] ?? '').split('（')[0] ?? '') })))

  it('the table orders every finding reason the sentences cover', () => {
    expect([...new Set(orders.map((one) => one.aspectRow))].sort()).toEqual([...new Set(TOLD.map((one) => findingReasonRowOf(one.findingReason)))].sort())
  })

  it.each(TOLD.map((one) => [one.findingReason, one] as const))('%s tells its items in the order of the table', (reason, one) => {
    const keys = orders.find((order) => order.aspectRow === findingReasonRowOf(reason))?.keys
    expect(Object.keys(one.values).filter((key) => key !== 'milestone')).toEqual(keys)
  })
})

// Spec: T-751, T-752, AV-9, AV-25
describe('T-751 -- the documents the diagnosis is measured on', () => {
  const reports = SEEDS.map((seed) => {
    const { scheduleData, documentSettings } = seededDocument(seed)
    return { scheduleData, diagnose: () => diagnoseDelay({ scheduleData, documentSettings } as never, workingCalendarOf(scheduleData)) }
  }).flatMap(({ scheduleData, diagnose }) => {
    // Why: a few seeds stop the diagnosis on purpose (no working day, too wide a span).
    try {
      return [{ scheduleData, report: diagnose() }]
    } catch {
      return []
    }
  })
  const findings = reports.flatMap((one) => one.report.findings)

  it('the values a finding answers the Agent API with keep their keys, in the order the sentences tell them', () => {
    const shaped = findings.filter((one) => !TOLD_IN_OWN_WORDS.includes(one.findingReason))
    expect(new Set(shaped.map((one) => one.findingReason)).size, 'premise: the seeds raise most of the reasons').toBeGreaterThan(TOLD.length / 2)
    for (const one of shaped) expect(Object.keys(one.values), one.findingReason).toEqual(Object.keys(toldOf(one.findingReason).values))
  })

  it('no reason cell holds a value key, a stored date-time or a stored empty value', () => {
    const inner = new RegExp(`\\b(${tableKeys().filter((key) => /[A-Z]/.test(key)).join('|')})\\b|=|\\bnull\\b|\\d{4}-\\d{2}-\\d{2}`)
    const cells = LANGUAGES.flatMap((language) => reports.flatMap((one) => reasonsOf(language, one.report, one.scheduleData)))
    expect(cells.length).toBeGreaterThan(0)
    expect(cells.filter((cell) => inner.test(cell))).toEqual([])
  })
})

// Spec: DT-7, FM-4, RW-6, RW-17, RW-20
describe('T-751 -- the four places read the same sentence', () => {
  const NAME_OF: Readonly<Record<Language, string>> = { ja: '実装', en: 'Implement' }
  const SENTENCE: Readonly<Record<Language, string>> = {
    ja: '親が完了なのに、子に未完了がある（実績終了日: 2027/05/21、子タスク: 実装（UID 5））',
    en: 'The parent is finished but a child is not (Actual Finish: 2027/05/21; Child Tasks: Implement (UID 5))',
  }

  it.each(LANGUAGES)('%s: the reason, the finding of a fix proposal and of the fix log, the refusal notification, the copy and the .tsv', (language) => {
    const document = documentOf(
      [
        { uid: 2, name: 'P', start: S('05-10'), finish: F('05-21'), actualStart: S('05-10'), actualFinish: F('05-21'), percentComplete: 100 },
        { uid: 5, name: NAME_OF[language], start: S('05-10'), finish: F('05-21'), actualStart: S('05-10'), percentComplete: 50, parent: 2 },
      ],
      { statusDate: F('05-31') },
    )
    const schedule = document.scheduleData
    const report = diagnosed(document)
    const proposals = proposeDelayFixes(document, report, [])
    const row = proposals.find((one) => one.findingReason === 'parentFinishedChildUnfinished')
    if (row === undefined) throw new Error('premise: a fix is proposed for the finding')
    const tables: DelayFixTables = {
      proposals,
      log: [{
        findingReason: row.findingReason, taskUid: row.taskUid, taskName: row.taskName, propertyField: row.propertyField, before: row.before, after: row.after ?? { type: 'empty' },
        fixedDateTime: F('05-31'), fixedBy: { type: 'user' }, applyIndex: 0, isCascade: false,
      }],
      telling: { kind: 'refused', row, reason: 'RS-1' },
    }
    const sentence = SENTENCE[language]
    const windowOn = (table: 'proposals' | 'log') => ({ ...OPENED_DELAY_DIAGNOSIS_REPORT, fixes: { ...NO_DELAY_FIX_VALUES, table } })
    const viewOn = (table: 'proposals' | 'log') =>
      delayDiagnosisReportFromWindow(sessionIn(language), windowOn(table), NO_VIEW, report, schedule, LAYOUT, tables)

    expect(reasonsOf(language, report, schedule).some((cell) => cell.includes(sentence)), 'the reason').toBe(true)
    expect(viewOn('proposals')?.rows.some((one) => one.cells.includes(sentence)), 'the fix proposal').toBe(true)
    expect(viewOn('log')?.rows.some((one) => one.cells.includes(sentence)), 'the fix log').toBe(true)
    expect(JSON.stringify(viewOn('proposals')), 'the refusal notification').toContain(`${sentence} / P`)
    const markdown = delayDiagnosisReportMarkdownOf(windowOn('proposals'), NO_VIEW, report, schedule, language, { documentName: 'D', madeAt: '' }, tables)
    expect(markdown.split(sentence).length - 1, 'the copy and the export: the reason and the two fix tables').toBe(3)
    expect(delayFixLogTsvOf(windowOn('log'), report, schedule, language, tables), 'the .tsv').toContain(sentence)
  })
})
