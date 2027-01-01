// File: uf-233-delay-diagnosis-hold.test: UF-233 spec-only tests: the delay diagnostics held once per run (FR-130, S-445) -- the IC-107 / IC-168 entries, starting, running again and ending, and the window's row of a pressed marker (RW-19).

import { describe, expect, it } from 'vitest'

import {
  OPENED_DELAY_DIAGNOSIS_REPORT,
  type DelayDiagnosisReportWindow,
} from '../../src/adapter/screen-renderer/delay-diagnosis-report'
import type { Document } from '../../src/entity/document-model/document/document'
import type { FixLogRow } from '../../src/entity/document-model/schedule/schedule'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import {
  answerDelayDiagnosisEntry,
  delayDiagnosisHoldOf,
  delayDiagnosisNow,
  proposalsNotIssuedSinceRun,
  resetDelayDiagnosisForReplacedDocument,
  showDelayDiagnosis,
  showDiagnosisRow,
  type HeldDelayDiagnosis,
} from '../../src/framework/single-html-shell/delay-diagnosis-hold'
import { DELAY_DIAGNOSIS_REPORT_SURFACE } from '../../src/framework/single-html-shell/delay-diagnosis-report-window'
import type { ScreenLink } from '../../src/framework/single-html-shell/frame-loop'
import { advanceScreenSession, emptyScreenSession, type ScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { delayDiagnosisOf } from '../../src/use-case/diagnose-delay/diagnose-delay'
import { iso, sceneOf, scheduleOf, taskOf, type SceneSpec } from './cr-631-scene'

type Loose = Record<string, unknown>
type Parts = Parameters<typeof showDiagnosisRow>[0]
type Press = Parameters<typeof answerDelayDiagnosisEntry>[2]

const LATE_UID = 1
const AHEAD_UID = 2

// Why: S-445 and S-484 are machines of T-280 now; the hold reads and moves them through this link.
const screenLinkOf = (): ScreenLink => {
  let held = emptyScreenSession
  return { read: () => held.screen, send: (event) => void (held = advanceScreenSession(held, event).state) }
}

// Why: with the status date on day 10, the task of days 0-5 has not started (a delayed row and a marker); the task of days 20-25 is still ahead.
const SPEC: SceneSpec = {
  groups: [['top', null]],
  tasks: [
    [taskOf(LATE_UID, 0, 5, null), 'top'],
    [taskOf(AHEAD_UID, 20, 25, null), 'top'],
  ],
}

const BASE = sceneOf(null, emptySelection(), false, SPEC).context.document

const documentAt = (statusDay: number): Document =>
  ({ ...BASE, scheduleData: scheduleOf(SPEC, iso(statusDay)) }) as unknown as Document

const logRow = (propertyField: string, taskUid: number): FixLogRow =>
  ({ findingReason: 'actualStartMissing', taskUid, propertyField, fixedDateTime: '2026-02-12T00:00:00', fixedBy: 'person', applyIndex: 1, after: null, isCascade: false }) as unknown as FixLogRow

interface Rig {
  readonly parts: Parts
  readonly held: (DelayDiagnosisReportWindow | null)[]
  readonly kept: HeldDelayDiagnosis[]
  readonly viewWrites: Loose[]
  readonly forgottenLogs: number[]
  readonly reads: number[]
  setDocument(document: Document): void
  setLog(log: readonly FixLogRow[]): void
}

const SHOWN_REPORT: DelayDiagnosisReportWindow = { ...OPENED_DELAY_DIAGNOSIS_REPORT }
const REOPENED_REPORT: DelayDiagnosisReportWindow = { ...OPENED_DELAY_DIAGNOSIS_REPORT, shown: 'maximized' }

const rigOf = (options: { readonly shownReport?: DelayDiagnosisReportWindow; readonly withLog?: boolean } = {}): Rig => {
  let document = documentAt(10)
  let log: readonly FixLogRow[] = []
  const held: (DelayDiagnosisReportWindow | null)[] = []
  const kept: HeldDelayDiagnosis[] = []
  const viewWrites: Loose[] = []
  const forgottenLogs: number[] = []
  const reads: number[] = []
  const session = { ...emptyScreenSession, screen: { ...emptyScreenSession.screen, screenLanguage: 'en' } } as unknown as ScreenSession
  const parts = {
    delayDiagnosis: delayDiagnosisHoldOf(screenLinkOf()),
    windows: {
      holdReport: (report: DelayDiagnosisReportWindow | null) => void held.push(report),
      shownReport: () => options.shownReport ?? SHOWN_REPORT,
      reopenedReport: () => REOPENED_REPORT,
      keepMarkWithin: (diagnostics: HeldDelayDiagnosis) => (kept.push(diagnostics), diagnostics),
    },
    documentFileFlow: {
      ...(options.withLog === false ? {} : { readDelayFixLog: () => log }),
      forgetDelayFixLog: () => void forgottenLogs.push(1),
    },
    readHeld: () => (reads.push(1), { document, history: {} }),
    readSession: () => session,
    shownTasks: { writeViews: (views: Loose) => void viewWrites.push(views) },
  } as unknown as Parts
  return {
    parts,
    held,
    kept,
    viewWrites,
    forgottenLogs,
    reads,
    setDocument: (next) => void (document = next),
    setLog: (next) => void (log = next),
  }
}

interface PressSpy {
  readonly press: Press
  readonly shows: boolean[]
  readonly closes: number[]
}

const pressSpy = (isReportOpen: boolean, closeAnswer = true): PressSpy => {
  const shows: boolean[] = []
  const closes: number[] = []
  const press: Press = {
    isReportOpen,
    show: (isShown) => void shows.push(isShown),
    closeReport: () => (closes.push(1), closeAnswer),
  }
  return { press, shows, closes }
}

// Spec: FR-130, RW-1, RW-3, IMPS-546, IMPS-551, IMPS-552, IMPS-553, IMPS-555
describe('answerDelayDiagnosisEntry: the IC-107 and IC-168 entries (FR-130, RW-1, RW-3)', () => {
  it('IMPS-552: IC-107 while the window is closed runs the diagnosis and answers true', () => {
    const spy = pressSpy(false)
    expect(answerDelayDiagnosisEntry('IC-107', null, spy.press)).toBe(true)
    expect(spy.shows).toEqual([true])
    expect(spy.closes).toEqual([])
  })

  it('IMPS-551: IC-107 while the window is open closes only the window, as its IC-52 does, and keeps the marks shown', () => {
    const spy = pressSpy(true, true)
    expect(answerDelayDiagnosisEntry('IC-107', null, spy.press)).toBe(true)
    expect(spy.closes).toEqual([1])
    expect(spy.shows).toEqual([])
  })

  it('IMPS-551: IC-107 on an open window answers what the window close answered', () => {
    const spy = pressSpy(true, false)
    expect(answerDelayDiagnosisEntry('IC-107', null, spy.press)).toBe(false)
  })

  it('IMPS-555: IC-168 on the report window runs the diagnosis again with the window left open', () => {
    const spy = pressSpy(true)
    expect(answerDelayDiagnosisEntry('IC-168', DELAY_DIAGNOSIS_REPORT_SURFACE, spy.press)).toBe(true)
    expect(spy.shows).toEqual([true])
    expect(spy.closes).toEqual([])
  })

  it('RW-3: IC-168 pressed anywhere but the report window is not an entry of the delay diagnostics', () => {
    const spy = pressSpy(true)
    expect(answerDelayDiagnosisEntry('IC-168', null, spy.press)).toBeNull()
    expect([spy.shows, spy.closes]).toEqual([[], []])
  })

  it('FR-130: an entry other than IC-107 and IC-168 is left to others and touches nothing', () => {
    const spy = pressSpy(false)
    expect(answerDelayDiagnosisEntry('IC-40', DELAY_DIAGNOSIS_REPORT_SURFACE, spy.press)).toBeNull()
    expect([spy.shows, spy.closes]).toEqual([[], []])
  })
})

// Spec: S-445, FR-130, FR-133, IMPS-545, IMPS-556, IMPS-560, RW-16, FR-155
describe('delayDiagnosisNow: the diagnosis held while S-445 is true (FR-130, S-445)', () => {
  it('S-445: while the diagnostics are not shown there is no diagnosis, and the document is not read', () => {
    const rig = rigOf()
    expect(delayDiagnosisNow(rig.parts)).toBeNull()
    expect([rig.reads, rig.kept]).toEqual([[], []])
  })

  it('IMPS-545: once shown, the diagnosis is of the held document, with a report row and a marker for the late task only', () => {
    const rig = rigOf()
    const document = documentAt(10)
    rig.setDocument(document)
    showDelayDiagnosis(rig.parts, true)
    const held = delayDiagnosisNow(rig.parts)
    expect(held?.of).toBe(document)
    expect(held?.report).toEqual(delayDiagnosisOf(document))
    expect(held?.drawing.isShown).toBe(true)
    expect([...(held?.reportTaskUids ?? [])]).toEqual([LATE_UID])
    expect([...(held?.markedTaskUids ?? [])]).toEqual([LATE_UID])
  })

  it('RW-19: the diagnosis goes through the window hold, which keeps the marked row only while it is diagnosed', () => {
    const rig = rigOf()
    showDelayDiagnosis(rig.parts, true)
    const held = delayDiagnosisNow(rig.parts)
    expect(rig.kept).toHaveLength(1)
    expect(held).toBe(rig.kept[0])
  })

  it('IMPS-556: after the document changes, the diagnosis stays the one made at the run', () => {
    const rig = rigOf()
    showDelayDiagnosis(rig.parts, true)
    const first = delayDiagnosisNow(rig.parts)
    rig.setDocument(documentAt(30))
    const again = delayDiagnosisNow(rig.parts)
    expect(again).toBe(first)
    expect(rig.kept).toHaveLength(1)
  })

  it('IMPS-560: a task whose marker was operated loses its diagnosed mark until the next run, and keeps its report row', () => {
    const rig = rigOf()
    showDelayDiagnosis(rig.parts, true)
    delayDiagnosisNow(rig.parts)
    rig.parts.delayDiagnosis.dropDiagnosedTaskWithOperatedMarker(LATE_UID)
    const after = delayDiagnosisNow(rig.parts)
    expect(after?.markedTaskUids.has(LATE_UID)).toBe(false)
    expect(after?.reportTaskUids.has(LATE_UID)).toBe(true)
    showDelayDiagnosis(rig.parts, true)
    expect(delayDiagnosisNow(rig.parts)?.markedTaskUids.has(LATE_UID)).toBe(true)
  })

  it('RW-16: the fix log read at the run is remembered, so fixes issued after the run leave the proposals until the next diagnosis', () => {
    const rig = rigOf()
    const before = logRow('actualStartField', LATE_UID)
    rig.setLog([before])
    showDelayDiagnosis(rig.parts, true)
    const held = delayDiagnosisNow(rig.parts)
    expect([...(held?.fixLogAtRun ?? [])]).toEqual([before])
    const issued = logRow('actualFinishField', LATE_UID)
    rig.setLog([before, issued])
    const proposals = [
      { findingReason: 'actualStartMissing' as const, taskUid: LATE_UID, propertyField: 'actualStartField' as const },
      { findingReason: 'actualStartMissing' as const, taskUid: LATE_UID, propertyField: 'actualFinishField' as const },
    ]
    expect(proposalsNotIssuedSinceRun(proposals, [before, issued], held!.fixLogAtRun).map((one) => one.propertyField)).toEqual(['actualStartField'])
  })

  it('RW-16: a file flow that keeps no fix log runs with an empty log', () => {
    const rig = rigOf({ withLog: false })
    showDelayDiagnosis(rig.parts, true)
    expect(delayDiagnosisNow(rig.parts)?.fixLogAtRun.size).toBe(0)
  })
})

// Spec: OP-18, IMPS-2401
describe('resetDelayDiagnosisForReplacedDocument: the last result when another document takes the place (OP-18)', () => {
  const withSearchView = (view: Loose): Document =>
    ({ ...documentAt(10), documentSettings: { ...BASE.documentSettings, tableWindows: { searchWindow: view } } }) as unknown as Document

  it.each([
    ['sorts on the diagnosis', { columnSort: { column: 'diagnosisStatus', direction: 'ascending' } }, true],
    ['filters on the diagnosis', { columnFilters: [{ column: 'diagnosisStatus', type: 'values', hiddenValues: ['delay'], isBlankHidden: false }] }, true],
    ['uses the progress status alone', { columnSort: { column: 'progressStatus', direction: 'ascending' } }, false],
  ] as const)('OP-18: a document whose search window %s is diagnosed on the spot only for the diagnosis column', (_name, view, isDiagnosed) => {
    const rig = rigOf()
    showDelayDiagnosis(rig.parts, true)
    const opened = withSearchView(view)
    rig.setDocument(opened)
    resetDelayDiagnosisForReplacedDocument(rig.parts)
    expect(rig.parts.delayDiagnosis.readLastDiagnosis(opened) !== null).toBe(isDiagnosed)
  })
})

// Spec: RW-1, S-451, FR-130, IMPS-612, IMPS-552, IMPS-554, IMPS-555, IMPS-557, RW-16
describe('showDelayDiagnosis: starting, running again and ending the diagnostics (RW-1, FR-130)', () => {
  it('IMPS-612: starting sets S-445 and opens the window where it was closed (RW-1), with the fix log kept', () => {
    const rig = rigOf()
    showDelayDiagnosis(rig.parts, true)
    expect(rig.parts.delayDiagnosis.isShown()).toBe(true)
    expect(rig.held).toEqual([REOPENED_REPORT])
    expect(rig.held[0]).toBe(REOPENED_REPORT)
    expect(rig.forgottenLogs).toEqual([])
  })

  it('IMPS-555: running again while shown remakes the diagnosis on the current document', () => {
    const rig = rigOf()
    showDelayDiagnosis(rig.parts, true)
    const first = delayDiagnosisNow(rig.parts)
    const changed = documentAt(30)
    rig.setDocument(changed)
    showDelayDiagnosis(rig.parts, true)
    const again = delayDiagnosisNow(rig.parts)
    expect(again).not.toBe(first)
    expect(again?.of).toBe(changed)
  })

  it('RW-1: running again keeps the window as shown (place, size, word, filters) and keeps the fix log (RW-16)', () => {
    const rig = rigOf()
    showDelayDiagnosis(rig.parts, true)
    showDelayDiagnosis(rig.parts, true)
    expect(rig.held[1]).toBe(SHOWN_REPORT)
    expect(rig.forgottenLogs).toEqual([])
  })

  it('IMPS-554: ending clears S-445, closes the window and drops the marks (RW-1)', () => {
    const rig = rigOf()
    showDelayDiagnosis(rig.parts, true)
    delayDiagnosisNow(rig.parts)
    showDelayDiagnosis(rig.parts, false)
    expect(rig.parts.delayDiagnosis.isShown()).toBe(false)
    expect(rig.held.at(-1)).toBeNull()
    expect(delayDiagnosisNow(rig.parts)).toBeNull()
  })

  it('RW-16: ending the diagnostics throws the fix log away', () => {
    const rig = rigOf()
    showDelayDiagnosis(rig.parts, true)
    showDelayDiagnosis(rig.parts, false)
    expect(rig.forgottenLogs).toEqual([1])
  })

  it('IMPS-557: a start after an end diagnoses afresh, not the diagnosis held before the end', () => {
    const rig = rigOf()
    showDelayDiagnosis(rig.parts, true)
    const first = delayDiagnosisNow(rig.parts)
    showDelayDiagnosis(rig.parts, false)
    showDelayDiagnosis(rig.parts, true)
    expect(delayDiagnosisNow(rig.parts)).not.toBe(first)
    expect(rig.held.at(-1)).toBe(REOPENED_REPORT)
  })
})

// Spec: RW-19, RW-3, RW-11, RW-14
describe('showDiagnosisRow: the window row of a pressed diagnosis marker (RW-19)', () => {
  it('RW-19: with the diagnostics shown, the pressed task\'s row is marked as the current row and the table view is written', () => {
    const rig = rigOf()
    showDelayDiagnosis(rig.parts, true)
    showDiagnosisRow(rig.parts, LATE_UID)
    expect(rig.viewWrites).toHaveLength(1)
    expect(Object.keys(rig.viewWrites[0]!)).toEqual(['delayDiagnosisReportWindow'])
    expect(rig.held.at(-1)?.markedRow?.taskUid).toBe(LATE_UID)
  })

  it('RW-19: a word that hides the pressed row is emptied (step 3)', () => {
    const worded = { ...OPENED_DELAY_DIAGNOSIS_REPORT, panel: { ...OPENED_DELAY_DIAGNOSIS_REPORT.panel, word: 'no-such-word' } }
    const rig = rigOf({ shownReport: worded })
    showDelayDiagnosis(rig.parts, true)
    showDiagnosisRow(rig.parts, LATE_UID)
    expect(rig.held.at(-1)?.panel.word).toBe('')
  })

  it('RW-19: each press counts again, so the table moves to the row once per press', () => {
    const rig = rigOf({ shownReport: { ...OPENED_DELAY_DIAGNOSIS_REPORT, markedRow: { taskUid: LATE_UID, pressCount: 2 } } })
    showDelayDiagnosis(rig.parts, true)
    showDiagnosisRow(rig.parts, LATE_UID)
    expect(rig.held.at(-1)?.markedRow).toEqual({ taskUid: LATE_UID, pressCount: 3 })
  })

  it('RW-19: a task with no row in the report moves nothing and writes nothing', () => {
    const rig = rigOf()
    showDelayDiagnosis(rig.parts, true)
    const before = rig.held.length
    showDiagnosisRow(rig.parts, AHEAD_UID)
    expect(rig.viewWrites).toEqual([])
    expect(rig.held).toHaveLength(before)
  })

  it('RW-19: with the diagnostics not shown there is no row to point at, so nothing moves', () => {
    const rig = rigOf()
    showDiagnosisRow(rig.parts, LATE_UID)
    expect([rig.viewWrites, rig.held]).toEqual([[], []])
  })
})
