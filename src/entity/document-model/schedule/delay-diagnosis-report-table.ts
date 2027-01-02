// File: Schedule: the rows of the Delay Diagnosis Report tables (T-347, T-374), and the report as one Markdown string (RW-6).
// @unit      UF-192  (docs/spec/05-07-design.md, table T-075)
// @component Schedule, layer documentModel (table T-062)
// @purity    pure

import { markerRowOf } from './task-delay'
import { dayOf, isSameDay } from './calendar-day'
import {
  estimatedFinishesOf,
  type DiagnosisBlocker,
  type DelayDiagnosisReport,
  type DelayFinding,
  type DelayMarkerRow,
  type DelayQuantities,
  type FindingReason,
} from './delay-diagnosis'
import { DELAY_FIX_KINDS, type FixLogRow, type FixLogWriter, type FixProposalRow } from './delay-fixes'
import { propertyRowOf, type DelayFixChoice, type DelayFixKind, type DelayFixLink, type DelayFixValue } from './delay-fix-methods'
import { DIAGNOSIS_STATUSES, type DiagnosisStatus, type ScheduleData, type Task } from './schedule-entities'
import { progressStatus, type ProgressStatus, type ActualToPlannedDurationPercentOf } from './progress-status'
import { assigneeNamesByTaskUid, compareInstants, plannedFinishOf, plannedStartInstantsOf } from './schedule-search'

// Spec: DT-1, DK-1, DK-2, DX-9
export type DelayReportStatus = DelayMarkerRow | 'suspicion' | 'omission' | 'settled'

// Spec: DT-1, IMPS-2400, ET-43
/** @purity pure */
export function delayReportStatusOf(status: DiagnosisStatus): DelayReportStatus {
  switch (status) {
    case 'suspicion':
    case 'omission':
      return status
    case 'finishedDelayContribution':
      return 'settled'
    default:
      return markerRowOf(status)
  }
}

export const DELAY_REPORT_STATUSES = Object.freeze(DIAGNOSIS_STATUSES.map(delayReportStatusOf))

export interface TaskDiagnosisStatus {
  readonly taskUid: number
  readonly diagnosisStatus: DiagnosisStatus
}

export interface DelayReportWall {
  readonly row: DiagnosisBlocker['causeType']
  readonly causeName: string
}

export type DelayReportReason =
  | { readonly kind: 'unreliable'; readonly findings: readonly DelayFinding[]; readonly walls: readonly DelayReportWall[] }
  | { readonly kind: 'bottleneck'; readonly quantities: DelayQuantities | null }
  | { readonly kind: 'bottleneckPath'; readonly bottleneckNames: readonly string[] }
  | { readonly kind: 'late'; readonly days: number | null }
  | { readonly kind: 'settled'; readonly quantities: DelayQuantities | null }

export interface DelayReportRow {
  readonly taskUid: number
  readonly status: DelayReportStatus
  readonly progressStatus: ProgressStatus
  readonly name: string
  readonly assigneeNames: readonly string[]
  readonly actualToPlannedDurationPercent: number | null
  readonly plannedStart: string | null
  readonly plannedFinish: string | null
  readonly actualStart: string | null
  readonly actualFinish: string | null
  // Why: DQ-1 as a data-wall text on the finish side; null for a Task the analysis gave no estimate (DT-10).
  readonly estimatedFinish: string | null
  readonly milestone: boolean
  readonly reason: DelayReportReason
}

export interface DelayReportTextRow {
  readonly status: DelayReportStatus
  readonly cells: readonly string[]
}

export interface DelayReportFilter {
  readonly word: string
  readonly columns: readonly { readonly heading: string; readonly condition: string }[]
}

export interface DelayReportWords {
  readonly heading: string
  readonly documentName: string
  readonly madeAt: string
  readonly filter: string
  readonly none: string
  readonly columns: readonly string[]
  readonly statuses: Readonly<Record<DelayReportStatus, { readonly symbol: string; readonly word: string }>>
}

// Why: statusDateLine is null for a run that did not diagnose, and that line is left out (RW-6, CR-870).
export interface DelayReportDates {
  readonly documentName: string
  readonly statusDateLine: string | null
  readonly madeAt: string
  readonly summaryLine: string
}

const MARKDOWN_LINE_BREAKS = /\r\n|\r|\n/g

const YEAR_DIGITS = 4

const MONTH_AND_DAY_DIGITS = 2

const STATUS_RANKS: ReadonlyMap<DelayReportStatus, number> = new Map(DELAY_REPORT_STATUSES.map((status, rank) => [status, rank]))

/** @purity pure */
function statusRank(status: DelayReportStatus): number {
  return STATUS_RANKS.get(status) ?? DELAY_REPORT_STATUSES.length
}

// Spec: DT-1, DK-1, DK-2, DX-8, DX-9, IMPS-631, IMPS-638, IMPS-2400
/** @purity pure */
export function diagnosisStatusesOf(report: DelayDiagnosisReport): ReadonlyMap<number, DiagnosisStatus> {
  const candidates: TaskDiagnosisStatus[] = []
  for (const { taskUid, diagnosisMark } of report.diagnosisMarks) candidates.push({ taskUid, diagnosisStatus: diagnosisMark })
  for (const { taskUid, findingType } of report.findings) {
    candidates.push({ taskUid, diagnosisStatus: findingType === 'omission' ? 'omission' : 'suspicion' })
  }
  for (const { taskUid } of report.finishedDelayContributions) candidates.push({ taskUid, diagnosisStatus: 'finishedDelayContribution' })
  const statuses = new Map<number, DiagnosisStatus>()
  for (const { taskUid, diagnosisStatus } of candidates) {
    const held = statuses.get(taskUid)
    if (held === undefined || DIAGNOSIS_STATUSES.indexOf(diagnosisStatus) < DIAGNOSIS_STATUSES.indexOf(held)) {
      statuses.set(taskUid, diagnosisStatus)
    }
  }
  return statuses
}

// Spec: DT-7, DX-4, DX-6
/** @purity pure */
function reasonOf(report: DelayDiagnosisReport, uid: number, status: DelayReportStatus, taskNames: ReadonlyMap<number, string>): DelayReportReason {
  switch (status) {
    case 'DG-1':
    case 'suspicion':
    case 'omission':
      return {
        kind: 'unreliable',
        findings: report.findings.filter((one) => one.taskUid === uid),
        walls: report.diagnosisBlockers
          .filter((one) => one.stoppedTaskUids.includes(uid))
          .map((one) => ({ row: one.causeType, causeName: taskNames.get(one.causeTaskUid) ?? '' })),
      }
    case 'DG-2':
      return { kind: 'bottleneck', quantities: report.bottlenecks.find((one) => one.taskUid === uid) ?? null }
    case 'DG-3': {
      const below = report.bottlenecks.filter((one) => one.taskUid !== uid && one.bottleneckAncestorTaskUids.includes(uid))
      return { kind: 'bottleneckPath', bottleneckNames: below.map((one) => one.taskName ?? '') }
    }
    case 'DG-4':
      return { kind: 'late', days: report.delays.find((one) => one.taskUid === uid)?.delayWorkingDays ?? null }
    case 'settled':
      return { kind: 'settled', quantities: report.finishedDelayContributions.find((one) => one.taskUid === uid) ?? null }
  }
}

interface RowFacts {
  readonly percentOf: ActualToPlannedDurationPercentOf | null
  readonly assignees: readonly string[]
  readonly tasks: ReadonlyMap<number, string>
  readonly estimatedFinishes: ReadonlyMap<number, string>
}

/** @purity pure */
function rowOf(task: Task, status: DelayReportStatus, report: DelayDiagnosisReport, facts: RowFacts): DelayReportRow {
  return {
    taskUid: task.uid,
    status,
    progressStatus: progressStatus(task),
    name: task.name ?? '',
    assigneeNames: facts.assignees,
    actualToPlannedDurationPercent: facts.percentOf === null ? null : facts.percentOf(task),
    plannedStart: task.start,
    plannedFinish: plannedFinishOf(task),
    actualStart: task.actualStart ?? null,
    actualFinish: task.actualFinish ?? null,
    estimatedFinish: facts.estimatedFinishes.get(task.uid) ?? null,
    milestone: task.milestone === true,
    reason: reasonOf(report, task.uid, status, facts.tasks),
  }
}

interface ReportAsHeld extends DelayDiagnosisReport {
  readonly diagnosedSchedule?: ScheduleData
}

// Spec: FR-134, T-347, DT-2, IMPS-556, IMPS-638, IMPS-640, TV-10
/** @purity pure */
export function delayDiagnosisReportRows(report: ReportAsHeld, schedule: ScheduleData,
                                         percentOf: ActualToPlannedDurationPercentOf | null = null): readonly DelayReportRow[] {
  const statuses = diagnosisStatusesOf(report)
  const assignees = assigneeNamesByTaskUid(schedule)
  const tasks = new Map(((report.diagnosedSchedule ?? schedule).tasks ?? []).map((task) => [task.uid, task.name ?? '']))
  const estimatedFinishes = estimatedFinishesOf(report)
  const rows = (schedule.tasks ?? []).flatMap(/** @purity pure */ (task) => {
    const status = statuses.get(task.uid)
    return status === undefined ? [] : [rowOf(task, delayReportStatusOf(status), report, { percentOf, assignees: assignees.get(task.uid) ?? [], tasks, estimatedFinishes })]
  })
  const startAt = plannedStartInstantsOf(schedule)
  const startOf = (row: DelayReportRow): number | null => startAt.get(row.taskUid) ?? null
  return rows.sort(
    (a, b) => statusRank(a.status) - statusRank(b.status) || compareInstants(startOf(a), startOf(b)) || a.taskUid - b.taskUid,
  )
}

// Spec: RW-6
/** @purity pure */
function markdownCell(text: string): string {
  return text.replace(MARKDOWN_LINE_BREAKS, ' ').replace(/\|/g, '\\|')
}

/** @purity pure */
function labeled(label: string, value: string): string {
  return label === '' ? `- ${value}` : `- ${label}: ${value}`
}

/** @purity pure */
function statusText(words: DelayReportWords, status: DelayReportStatus): string {
  const { symbol, word } = words.statuses[status]
  return symbol === '' ? word : `${symbol} ${word}`
}

/** @purity pure */
function filterText(filter: DelayReportFilter, none: string): string {
  const word = filter.word === '' ? [] : [filter.word]
  const columns = filter.columns.map((one) => `${one.heading} ${one.condition}`)
  const parts = [...word, ...columns]
  return parts.length === 0 ? none : parts.join(', ')
}

/** @purity pure */
function tableLines(rows: readonly DelayReportTextRow[], words: DelayReportWords): readonly string[] {
  const line = (cells: readonly string[]): string => `| ${cells.map(markdownCell).join(' | ')} |`
  return [
    line(words.columns),
    line(words.columns.map(() => '---')),
    ...rows.map((row) => line([statusText(words, row.status), ...row.cells.slice(1)])),
  ]
}

// Spec: FR-134, FR-155, RW-4, RW-6, IC-108, IC-140, IMPS-633, IMPS-634
// Why: the one string IC-108 copies and IC-140 writes, so the two never differ (CR-617 decision 5).
/** @purity pure */
export function delayDiagnosisReportMarkdown(
  rows: readonly DelayReportTextRow[],
  filter: DelayReportFilter,
  words: DelayReportWords,
  dates: DelayReportDates,
  fixes?: DelayFixMarkdown,
): string {
  return [
    `# ${words.heading}`,
    '',
    labeled(words.documentName, dates.documentName),
    ...(dates.statusDateLine === null ? [] : [labeled('', dates.statusDateLine)]),
    labeled(words.madeAt, dates.madeAt),
    labeled(words.filter, filterText(filter, words.none)),
    '',
    dates.summaryLine,
    '',
    ...tableLines(rows, words),
    ...fixMarkdownLines(fixes, words),
    '',
  ].join('\n')
}

type DelayFixTable = 'proposals' | 'log'

const LINK_ARROW = '\u2192'

const CHECK_MARK = '\u2713'

const DATES_JOIN = ' / '

const LINKS_JOIN = ', '

const MINUTE_OF_TEXT = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/

export interface DelayFixWords {
  readonly empty: string
  readonly suggested: string
  readonly choosePlaceholder: string
  readonly openPropertyRowHint: string
  readonly cascadePrefix: string
  readonly readOnlyReason: string
  readonly fixKindOf: (fixKind: DelayFixKind) => string
  readonly findingOf: (row: FixProposalRow | FixLogRow) => string
  readonly columnOf: (column: string) => string
  readonly choiceOf: (choice: DelayFixChoice, findingReason: FindingReason) => string
  readonly taskNameOf: (taskUid: number) => string
  readonly taskTypeWordOf: (taskUid: number) => string
  readonly linkTypeOf: (linkType: number) => string
  readonly fixedByOf: (writer: FixLogWriter) => string
}

export interface DelayFixMarkdownSection {
  readonly heading: string
  readonly filter: DelayReportFilter
  readonly columns: readonly string[]
  readonly rows: readonly (readonly string[])[]
}

// Why: log is null while the log holds no row, so no log section is written then.
export interface DelayFixMarkdown {
  readonly proposals: DelayFixMarkdownSection
  readonly log: DelayFixMarkdownSection | null
}

/** @purity pure */
function tableOfColumn(column: string): DelayFixTable | 'both' | null {
  switch (column) {
    case 'FM-1':
    case 'FM-3':
      return 'proposals'
    case 'FM-2':
    case 'FM-10':
      return 'log'
    case 'FM-4':
    case 'FM-9':
    case 'FM-5':
    case 'FM-6':
    case 'FM-7':
    case 'FM-8':
      return 'both'
    default:
      return null
  }
}

// Spec: T-374, IMPS-681
// Why: the caller hands the dictionary's column roster (delayFixColumns), so the order lives in one generated place.
/** @purity pure */
export function delayFixColumnsOf(table: DelayFixTable, columns: readonly string[]): readonly string[] {
  return columns.filter(/** @purity pure */ (column) => {
    const held = tableOfColumn(column)
    return held === table || held === 'both'
  })
}

/** @purity pure */
function fixKindRank(fixKind: DelayFixKind): number {
  return DELAY_FIX_KINDS.indexOf(fixKind)
}

// Spec: T-374, T-373, IMPS-682
/** @purity pure */
export function compareDelayFixRows(schedule: ScheduleData): (a: FixProposalRow, b: FixProposalRow) => number {
  const startOf = plannedStartInstantsOf(schedule)
  const layerOf = (row: FixProposalRow): number => row.fixStageIndex ?? Number.POSITIVE_INFINITY
  return (a, b) =>
    fixKindRank(a.fixType) - fixKindRank(b.fixType) ||
    layerOf(a) - layerOf(b) ||
    b.parentTaskDepth - a.parentTaskDepth ||
    compareInstants(startOf.get(a.taskUid) ?? null, startOf.get(b.taskUid) ?? null) ||
    a.taskUid - b.taskUid ||
    a.applyIndex - b.applyIndex
}

// Spec: T-374, IMPS-645, IMPS-674, IMPS-683, IMPS-684
// Why: a chain row stays right under the row that raised it, whatever order the person sorts by.
// Why: each row is listed once, even when two rows share a key or the causes run in a loop; a row no
// root reaches is listed after the rest, in the sort order. A stack in place of recursion keeps a long chain safe.
/** @purity pure */
export function delayFixRowsInOrder(
  rows: readonly FixProposalRow[],
  compare: (a: FixProposalRow, b: FixProposalRow) => number,
): readonly FixProposalRow[] {
  const keys = new Set(rows.map((row) => row.key))
  const chainsOf = new Map<string, FixProposalRow[]>()
  for (const row of rows) {
    if (row.causedBy !== null && keys.has(row.causedBy)) chainsOf.set(row.causedBy, [...(chainsOf.get(row.causedBy) ?? []), row])
  }
  const placed = new Set<FixProposalRow>()
  const ordered: FixProposalRow[] = []
  /** @purity pure */
  const place = (first: FixProposalRow): void => {
    const waiting = [first]
    while (waiting.length > 0) {
      const row = waiting.pop()
      if (row === undefined || placed.has(row)) continue
      placed.add(row)
      ordered.push(row)
      waiting.push(...(chainsOf.get(row.key) ?? []).filter((one) => !placed.has(one)).sort(compare).reverse())
    }
  }
  for (const row of rows.filter((one) => one.causedBy === null || !keys.has(one.causedBy)).sort(compare)) place(row)
  for (const row of [...rows].sort(compare)) place(row)
  return ordered
}

// Spec: T-374, DX-11
/** @purity pure */
export function delayFixProposalRows(rows: readonly FixProposalRow[], schedule: ScheduleData): readonly FixProposalRow[] {
  return delayFixRowsInOrder(rows, compareDelayFixRows(schedule))
}

// Spec: T-374, DX-12, IMPS-685
/** @purity pure */
export function delayFixLogRowsInOrder(rows: readonly FixLogRow[]): readonly FixLogRow[] {
  return [...rows].sort((a, b) => b.fixedDateTime.localeCompare(a.fixedDateTime) || a.applyIndex - b.applyIndex)
}

/** @purity pure */
function dateCellText(text: string | null, words: DelayFixWords): string {
  const day = dayOf(text)
  if (day === null) return words.empty
  return [String(day.year).padStart(YEAR_DIGITS, '0'), ...[day.month, day.day].map((one) => String(one).padStart(MONTH_AND_DAY_DIGITS, '0'))].join('/')
}

/** @purity pure */
function linkText(link: DelayFixLink, words: DelayFixWords): string {
  const ends = `${words.taskNameOf(link.predecessorUid)} ${LINK_ARROW} ${words.taskNameOf(link.successorUid)}`
  return `${ends} (${words.linkTypeOf(link.type)})`
}

// Spec: FM-7
/** @purity pure */
export function delayFixValueText(value: DelayFixValue, words: DelayFixWords): string {
  switch (value.type) {
    case 'empty':
      return words.empty
    case 'dateTime':
      return dateCellText(value.dateTime, words)
    case 'dateTimes':
      return value.dateTimes.map((text) => dateCellText(text, words)).join(DATES_JOIN)
    case 'flag':
      return value.isResumeDateConfirmed ? CHECK_MARK : ''
    case 'links':
      return value.links.length === 0 ? words.empty : value.links.map((link) => linkText(link, words)).join(LINKS_JOIN)
  }
}

// Spec: FM-8, IMPS-670, IMPS-678
/** @purity pure */
function proposalAfterText(row: FixProposalRow, words: DelayFixWords): string {
  const after = row.after === null ? '' : delayFixValueText(row.after, words)
  if (row.refusalReason === 'userNotConfirmedAsAllowedEditor') return words.readOnlyReason
  switch (row.fixType) {
    case 'byHand':
      return words.openPropertyRowHint
    case 'choose': {
      const chosen = row.choices.find((one) => one.key === row.chosenChoiceKey)
      return chosen === undefined ? words.choosePlaceholder : words.choiceOf(chosen, row.findingReason)
    }
    case 'suggestedDate':
      return row.after?.type === 'dateTime' && isSameDay(row.after.dateTime, row.suggestedDay) ? `${after} ${words.suggested}` : after
    case 'automatic':
      return after
  }
}

/** @purity pure */
function findingCellText(row: FixProposalRow | FixLogRow, isCascade: boolean, words: DelayFixWords): string {
  const finding = words.findingOf(row)
  return isCascade ? `${words.cascadePrefix} ${finding}` : finding
}

/** @purity pure */
function minuteText(fixedAt: string): string {
  const hit = MINUTE_OF_TEXT.exec(fixedAt)
  return hit === null ? fixedAt : `${hit[1]}/${hit[2]}/${hit[3]} ${hit[4]}:${hit[5]}`
}

/** @purity pure */
function sharedCellOf(column: string, row: FixProposalRow | FixLogRow, isCascade: boolean, words: DelayFixWords): string {
  switch (column) {
    case 'FM-4':
      return findingCellText(row, isCascade, words)
    case 'FM-9':
      return words.taskTypeWordOf(row.taskUid)
    case 'FM-5':
      return row.taskName ?? ''
    case 'FM-6':
      return row.propertyField === null ? '' : words.columnOf(propertyRowOf(row.propertyField))
    case 'FM-7':
      return delayFixValueText(row.before, words)
    default:
      return ''
  }
}

/** @purity pure */
function proposalCellOf(column: string, row: FixProposalRow, words: DelayFixWords): string {
  switch (column) {
    case 'FM-1':
      return row.isChecked ? CHECK_MARK : ''
    case 'FM-3':
      return words.fixKindOf(row.fixType)
    case 'FM-8':
      return proposalAfterText(row, words)
    default:
      return sharedCellOf(column, row, row.causedBy !== null, words)
  }
}

/** @purity pure */
function logCellOf(column: string, row: FixLogRow, words: DelayFixWords): string {
  switch (column) {
    case 'FM-2':
      return minuteText(row.fixedDateTime)
    case 'FM-10':
      return words.fixedByOf(row.fixedBy)
    case 'FM-8':
      return delayFixValueText(row.after, words)
    default:
      return sharedCellOf(column, row, row.isCascade, words)
  }
}

// Spec: T-374, RW-6
/** @purity pure */
export function delayFixProposalCells(row: FixProposalRow, words: DelayFixWords, columns: readonly string[]): readonly string[] {
  return delayFixColumnsOf('proposals', columns).map((column) => proposalCellOf(column, row, words))
}

// Spec: T-374, RW-6
/** @purity pure */
export function delayFixLogCells(row: FixLogRow, words: DelayFixWords, columns: readonly string[]): readonly string[] {
  return delayFixColumnsOf('log', columns).map((column) => logCellOf(column, row, words))
}

/** @purity pure */
function plainTableLines(columns: readonly string[], rows: readonly (readonly string[])[]): readonly string[] {
  const line = (cells: readonly string[]): string => `| ${cells.map(markdownCell).join(' | ')} |`
  return [line(columns), line(columns.map(() => '---')), ...rows.map(line)]
}

// Spec: RW-6
/** @purity pure */
function fixSectionLines(section: DelayFixMarkdownSection, words: DelayReportWords): readonly string[] {
  return [
    '',
    `## ${section.heading}`,
    '',
    labeled(words.filter, filterText(section.filter, words.none)),
    '',
    ...plainTableLines(section.columns, section.rows),
  ]
}

const TSV_BYTE_ORDER_MARK = '﻿'

const TSV_CELL_JOIN = '\t'

const TSV_LINE_JOIN = '\r\n'

const TSV_CELL_BREAK = /\r\n|[\t\r\n]/g

const TSV_CELL_BREAK_WORD = ' '

// Spec: RW-20, IO-9, IMPS-653
// Why: a tab or a line break inside a cell would split it, so each one becomes one space (RW-20).
/** @purity pure */
export function delayFixLogTsv(headings: readonly string[], rows: readonly (readonly string[])[]): string {
  const line = (cells: readonly string[]): string => cells.map((cell) => cell.replace(TSV_CELL_BREAK, TSV_CELL_BREAK_WORD)).join(TSV_CELL_JOIN)
  return TSV_BYTE_ORDER_MARK + [headings, ...rows].map(line).join(TSV_LINE_JOIN)
}

// Spec: RW-6
/** @purity pure */
function fixMarkdownLines(fixes: DelayFixMarkdown | undefined, words: DelayReportWords): readonly string[] {
  if (fixes === undefined) return []
  return [...fixSectionLines(fixes.proposals, words), ...(fixes.log === null ? [] : fixSectionLines(fixes.log, words))]
}
