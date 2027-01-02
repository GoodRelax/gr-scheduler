// File: cr-810-a-row-with-no-parent-task-and-a-milestone-heading-its-row.contract.test: CR-810 (spec-only): a row with no parent task above makes roots (IP-5, VO-4, FA-25), and a milestone heading its row is an origin (DW-3, FR-136).

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import {
  delayFixCommands,
  diagnoseDelay,
  proposeDelayFixes,
  workingCalendarOf,
  type DelayDiagnosisReport,
  type DelayFixCheck,
  type FixProposalRow as DelayFixRow,
} from '../../src/entity/document-model/schedule/schedule'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'
import { BUILT_VERSION, TEMPLATE } from './cr-731-stage'
import { causeRowOfName, findingReasonRowOfName, markRowOfName } from './cr-919-rows-of-names'

type Loose = Record<string, unknown>

const STATUS_DATE_BEFORE_ALL = '2027-05-01T00:00:00'

interface GroupSpec {
  readonly key: string
  readonly parent: string | null
  readonly name: string | null
}

interface TaskSpec {
  readonly uid: number
  readonly group: string
  readonly start: string
  readonly finish: string
  readonly milestone?: boolean
  readonly name?: string
}

const idOfGroupAt = (index: number): string => `dddddddd-0000-4000-8000-${String(index + 1).padStart(12, '0')}`

function documentOf(groups: readonly GroupSpec[], tasks: readonly TaskSpec[]): Document {
  const idOf = (key: string): string => {
    const at = groups.findIndex((one) => one.key === key)
    if (at < 0) throw new Error(`no group ${key}`)
    return idOfGroupAt(at)
  }
  const byUid = [...tasks].sort((a, b) => a.uid - b.uid)
  const taskText = (one: TaskSpec): Loose => ({
    uid: one.uid,
    siblingIndex: byUid.indexOf(one),
    name: one.name ?? `Task ${String(one.uid)}`,
    start: `${one.start}T08:00:00`,
    finish: one.milestone === true ? `${one.start}T08:00:00` : `${one.finish}T17:00:00`,
    milestone: one.milestone === true,
    grs: {
      style: {
        ...(one.milestone === true ? { milestoneShape: 'diamond' } : { taskShape: 'rectangle' }),
        fill: { color: { type: 'theme' }, opacityPercent: 100 },
        stroke: { color: { type: 'theme' }, opacityPercent: 100, widthPx: 1 },
      },
      taskGroupId: idOf(one.group),
    },
  })
  const siblingIndexOf = (one: GroupSpec): number => groups.filter((other) => other.parent === one.parent).indexOf(one)
  const raw: Loose = {
    $schema: TEMPLATE['$schema'],
    grsJsonVersion: TEMPLATE['grsJsonVersion'],
    documentStamp: structuredClone(TEMPLATE['documentStamp']),
    documentSettings: {
      ...structuredClone(TEMPLATE['documentSettings']),
      verticalZoom: { ratio: 1 },
      scrollPosition: {
        type: 'fixed',
        leftEdgeDay: '2027-05-01',
        topEdgeTaskGroupId: idOfGroupAt(0),
        topEdgeTaskGroupOffsetPercent: 0,
      },
    },
    scheduleData: {
      ...structuredClone(TEMPLATE['scheduleData']),
      highestIssuedUid: 1000,
      project: {
        ...structuredClone(TEMPLATE['scheduleData'].project),
        statusDate: STATUS_DATE_BEFORE_ALL,
      },
      calendars: structuredClone(TEMPLATE['scheduleData'].calendars),
      tasks: tasks.map(taskText),
      resources: undefined,
      assignments: undefined,
      taskGroups: groups.map((one, index) => ({
        id: idOfGroupAt(index),
        ...(one.parent === null ? {} : { parentTaskGroupId: idOf(one.parent) }),
        ...(one.name === null ? {} : { name: one.name }),
        siblingIndex: siblingIndexOf(one),
        style: { color: { type: 'theme' } },
        ...(one.parent === null ? {} : { showMode: 'shown' }),
      })),
      commentBoxes: undefined,
      highlightBoxes: undefined,
      baselineTasks: undefined,
    },
  }
  const opened = documentFromJson(JSON.stringify(grsJsonFileOf(raw)), BUILT_VERSION)
  if (!opened.ok) throw new Error(`the bench document is refused: ${JSON.stringify(opened.faults)}`)
  return opened.document
}

const diagnose = (document: Document): DelayDiagnosisReport => diagnoseDelay(document, workingCalendarOf(document.scheduleData))

const proposalsOf = (document: Document, checks: readonly DelayFixCheck[] = []): readonly DelayFixRow[] =>
  proposeDelayFixes(document, diagnose(document), checks)

const wallsOf = (report: DelayDiagnosisReport, row: string) => report.diagnosisBlockers.filter((one) => causeRowOfName(one.causeType) === row)
const markerOf = (report: DelayDiagnosisReport, uid: number) => ((mark) => (mark === undefined ? null : markRowOfName(mark)))(report.diagnosisMarks.find((one) => one.taskUid === uid)?.diagnosisMark)
const findingsOf = (report: DelayDiagnosisReport, row: string, uid?: number) =>
  report.findings.filter((one) => findingReasonRowOfName(one.findingReason) === row && (uid === undefined || one.taskUid === uid))
const fixRowsOf = (rows: readonly DelayFixRow[], findingReason: string) => rows.filter((one) => one.findingReason === findingReason)

// Spec: DW-3, FR-136, DG-1, MP-1, MP-2
describe('CR-810 DW-3 / FR-136 -- a milestone heading its row is an origin, not a wall', () => {
  const TOP: readonly GroupSpec[] = [{ key: 'row', parent: null, name: 'Row one' }]

  it('DW-3: a lone milestone with no predecessor and no earlier Task on its row gets no DW-3 wall and is not DG-1', () => {
    const document = documentOf(TOP, [{ uid: 1, group: 'row', start: '2027-05-12', finish: '2027-05-12', milestone: true }])
    const report = diagnose(document)
    expect(report.isDiagnosed).toBe(true)
    expect(wallsOf(report, 'DW-3').filter((one) => one.causeTaskUid === 1)).toEqual([])
    expect(markerOf(report, 1)).not.toBe('DG-1')
  })

  it('DW-3: a Task on the same row that starts the same day (not before) leaves the milestone an origin', () => {
    // Why: the Task finishes after the milestone, so MP-1 derives no predecessor.
    const document = documentOf(TOP, [
      { uid: 1, group: 'row', start: '2027-05-12', finish: '2027-05-12', milestone: true },
      { uid: 2, group: 'row', start: '2027-05-12', finish: '2027-05-14' },
    ])
    const report = diagnose(document)
    expect(wallsOf(report, 'DW-3').filter((one) => one.causeTaskUid === 1)).toEqual([])
    expect(markerOf(report, 1)).not.toBe('DG-1')
  })

  it('DW-3: a Task on the same row that starts a later day leaves the milestone an origin', () => {
    const document = documentOf(TOP, [
      { uid: 1, group: 'row', start: '2027-05-12', finish: '2027-05-12', milestone: true },
      { uid: 2, group: 'row', start: '2027-05-13', finish: '2027-05-17' },
    ])
    const report = diagnose(document)
    expect(wallsOf(report, 'DW-3').filter((one) => one.causeTaskUid === 1)).toEqual([])
    expect(markerOf(report, 1)).not.toBe('DG-1')
  })

  it('DW-3: two milestones on the same first day of a row are both origins', () => {
    const document = documentOf(TOP, [
      { uid: 1, group: 'row', start: '2027-05-12', finish: '2027-05-12', milestone: true },
      { uid: 2, group: 'row', start: '2027-05-12', finish: '2027-05-12', milestone: true },
    ])
    const report = diagnose(document)
    expect(wallsOf(report, 'DW-3')).toEqual([])
    expect(markerOf(report, 1)).not.toBe('DG-1')
    expect(markerOf(report, 2)).not.toBe('DG-1')
  })

  const NOT_AN_ORIGIN: readonly TaskSpec[] = [
    // Why: the Task starts on an earlier day and finishes after the milestone, so MP-1 and MP-2 derive no predecessor and only DW-3 can speak.
    { uid: 1, group: 'row', start: '2027-05-14', finish: '2027-05-14', milestone: true },
    { uid: 2, group: 'row', start: '2027-05-12', finish: '2027-05-18' },
  ]

  it('DW-3: a milestone with no predecessor and a Task on its own row starting an earlier day gets a DW-3 wall and is DG-1', () => {
    const report = diagnose(documentOf(TOP, NOT_AN_ORIGIN))
    expect(wallsOf(report, 'DW-3').map((one) => one.causeTaskUid)).toEqual([1])
    expect(markerOf(report, 1)).toBe('DG-1')
  })

  it('DW-3: the head is decided by date, not by the order the Tasks are drawn in', () => {
    const reversed = [...NOT_AN_ORIGIN].reverse()
    const report = diagnose(documentOf(TOP, reversed))
    expect(wallsOf(report, 'DW-3').map((one) => one.causeTaskUid)).toEqual([1])
    expect(markerOf(report, 1)).toBe('DG-1')
  })

  it('DW-3: only the milestone own task group counts -- a Task of a child task group starting earlier does not stop it being an origin', () => {
    // Why: the child Task finishes after the milestone, so MP-2 derives no predecessor either.
    const document = documentOf(
      [
        { key: 'row', parent: null, name: 'Row one' },
        { key: 'child', parent: 'row', name: 'Child row' },
      ],
      [
        { uid: 1, group: 'row', start: '2027-05-14', finish: '2027-05-14', milestone: true },
        { uid: 2, group: 'child', start: '2027-05-10', finish: '2027-05-18' },
      ],
    )
    const report = diagnose(document)
    expect(wallsOf(report, 'DW-3').filter((one) => one.causeTaskUid === 1)).toEqual([])
    expect(markerOf(report, 1)).not.toBe('DG-1')
  })
})


// Spec: VO-4, IP-5, FA-25, DG-1, T-316, DW-2, IP-2
describe('CR-810 / CR-863 VO-4 -- a Task whose parent task group draws no span bar is a root (IP-5), not a VO-4', () => {
  const NESTED: readonly GroupSpec[] = [
    { key: 'top', parent: null, name: 'Summary row' },
    { key: 'child', parent: 'top', name: 'Detail row' },
  ]

  it('IP-5: a Task of a child task group whose parent task group draws nothing gets no VO-4 and no FA-25 row', () => {
    const document = documentOf(NESTED, [{ uid: 5, group: 'child', start: '2027-05-10', finish: '2027-05-14' }])
    expect(findingsOf(diagnose(document), 'VO-4', 5)).toEqual([])
    expect(fixRowsOf(proposalsOf(document), 'derivedParentUndetermined')).toEqual([])
  })

  it('IP-5: a parent task group that draws only milestones still draws no span bar -- no VO-4', () => {
    const document = documentOf(NESTED, [
      { uid: 4, group: 'top', start: '2027-05-10', finish: '2027-05-10', milestone: true },
      { uid: 5, group: 'child', start: '2027-05-10', finish: '2027-05-14' },
    ])
    expect(findingsOf(diagnose(document), 'VO-4', 5)).toEqual([])
    expect(fixRowsOf(proposalsOf(document), 'derivedParentUndetermined')).toEqual([])
  })

  it('VO-4: a span bar above that does not enclose the Task (candidates 0) keeps the finding, with no taskGroupAboveWithoutSpanBar', () => {
    const document = documentOf(NESTED, [
      { uid: 4, group: 'top', start: '2027-01-04', finish: '2027-01-08' },
      { uid: 5, group: 'child', start: '2027-05-10', finish: '2027-05-14' },
    ])
    const found = findingsOf(diagnose(document), 'VO-4', 5)
    expect(found).toHaveLength(1)
    expect(Object.keys(found[0]?.values as Loose)).not.toContain('taskGroupAboveWithoutSpanBar')
  })

  it('VO-4 is not DG-1 (T-316 DW-2): the Task left with no candidate is not painted unreliable', () => {
    const document = documentOf(NESTED, [
      { uid: 4, group: 'top', start: '2027-01-04', finish: '2027-01-08' },
      { uid: 5, group: 'child', start: '2027-05-10', finish: '2027-05-14' },
    ])
    expect(markerOf(diagnose(document), 5)).not.toBe('DG-1')
  })

  it('IP-2: a span bar above that encloses the Task derives the one parent -- no VO-4 at all', () => {
    const document = documentOf(NESTED, [
      { uid: 4, group: 'top', start: '2027-05-03', finish: '2027-05-28' },
      { uid: 5, group: 'child', start: '2027-05-10', finish: '2027-05-14' },
    ])
    expect(findingsOf(diagnose(document), 'VO-4', 5)).toEqual([])
  })

  it('IP-5: a Task of a top-level task group is a root -- no VO-4 and no FA-25 row, whatever its neighbours', () => {
    const document = documentOf(
      [{ key: 'top', parent: null, name: 'Summary row' }],
      [
        { uid: 1, group: 'top', start: '2027-05-10', finish: '2027-05-14' },
        { uid: 2, group: 'top', start: '2027-05-17', finish: '2027-05-19' },
      ],
    )
    const report = diagnose(document)
    expect(findingsOf(report, 'VO-4')).toEqual([])
    const rows = proposalsOf(document)
    expect(fixRowsOf(rows, 'derivedParentUndetermined')).toEqual([])
    expect(rows.flatMap((one) => one.choices).filter((one) => (one.action as string) === 'makeParentTaskFromTaskGroup')).toEqual([])
  })
})


// Spec: FA-25, IP-5, VO-4, IMPS-1400
describe('CR-810 / CR-863 FA-25 -- by hand only: rows with no parent task above are offered no parent', () => {
  const GROUPS: readonly GroupSpec[] = [
    { key: 'top', parent: null, name: 'Summary row' },
    { key: 'a', parent: 'top', name: 'Phase A' },
    { key: 'b', parent: 'top', name: 'Phase B' },
  ]
  const TASKS: readonly TaskSpec[] = [
    { uid: 13, group: 'a', start: '2027-05-12', finish: '2027-05-14' },
    { uid: 11, group: 'a', start: '2027-05-10', finish: '2027-05-11' },
    { uid: 21, group: 'b', start: '2027-06-01', finish: '2027-06-03' },
  ]

  it('IP-5: the Tasks of the rows are roots -- no VO-4 names any of them', () => {
    const report = diagnose(documentOf(GROUPS, TASKS))
    for (const uid of [11, 13, 21]) expect(findingsOf(report, 'VO-4', uid), `task ${String(uid)}`).toEqual([])
  })

  it('FA-25: no row, no choose row and no makeParentTaskFromTaskGroup choice', () => {
    const rows = proposalsOf(documentOf(GROUPS, TASKS))
    expect(fixRowsOf(rows, 'derivedParentUndetermined')).toEqual([])
    expect(rows.filter((one) => one.fixType === 'choose' && one.findingReason === 'derivedParentUndetermined')).toEqual([])
    expect(rows.flatMap((one) => one.choices).filter((one) => (one.action as string) === 'makeParentTaskFromTaskGroup')).toEqual([])
  })

  it('IMPS-1400: checking every row issues no createTask and writes no parentTaskUid', () => {
    const document = documentOf(GROUPS, TASKS)
    const checks = proposalsOf(document).map((one) => ({ key: one.key, checked: true, choice: null, date: null }))
    const commands = delayFixCommands(proposalsOf(document, checks))
    expect(commands.filter((one) => (one.type as string) === 'createTask')).toEqual([])
    expect(commands.filter((one) => one.type === 'editTask' && 'parentTaskUid' in one.set)).toEqual([])
  })
})


// Spec: FA-25, VO-4, PR-15
describe('CR-810 / CR-863 FA-25 -- a VO-4 that remains gets one by-hand row that opens PR-15', () => {
  const GROUPS: readonly GroupSpec[] = [
    { key: 'top', parent: null, name: 'Summary row' },
    { key: 'phase', parent: 'top', name: 'Phase A' },
  ]
  // Why: the bar above ends months before both Tasks, so the parent row draws a span bar that encloses neither.
  const TASKS: readonly TaskSpec[] = [
    { uid: 4, group: 'top', start: '2027-01-04', finish: '2027-01-08' },
    { uid: 12, group: 'phase', start: '2027-05-17', finish: '2027-05-19' },
    { uid: 11, group: 'phase', start: '2027-05-10', finish: '2027-05-11' },
  ]

  it('VO-4: each Task of the row has the finding', () => {
    const report = diagnose(documentOf(GROUPS, TASKS))
    for (const uid of [11, 12]) expect(findingsOf(report, 'VO-4', uid), `task ${String(uid)}`).toHaveLength(1)
  })

  it('FA-25: one by-hand row per VO-4, with no choice, opening PR-15 of its Task', () => {
    const rows = fixRowsOf(proposalsOf(documentOf(GROUPS, TASKS)), 'derivedParentUndetermined')
    expect(rows.map((one) => one.taskUid).sort()).toEqual([11, 12])
    for (const one of rows) {
      expect(one.findingReason).toBe('derivedParentUndetermined')
      expect(one.fixType).toBe('byHand')
      expect(one.choices).toEqual([])
      expect(one.manualEditTarget).toEqual({ taskUid: one.taskUid, propertyField: 'parentTaskField' })
    }
  })

  it('FA-25: a by-hand row cannot be checked into a bundle', () => {
    const document = documentOf(GROUPS, TASKS)
    const keys = fixRowsOf(proposalsOf(document), 'derivedParentUndetermined').map((one) => ({ key: one.key, checked: true, choice: null, date: null }))
    expect(delayFixCommands(proposalsOf(document, keys))).toEqual([])
  })
})
