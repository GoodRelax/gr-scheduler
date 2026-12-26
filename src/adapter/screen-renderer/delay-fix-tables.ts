// File: ScreenRenderer: the window values of the Fix Proposals and Fix Log tables (FR-155, table T-374) and their picks.
// @unit      UF-258  (docs/spec/05-07-design.md, table T-075)
// @component ScreenRenderer, layer Adapter (table T-062)
// @purity    pure

import {
  isRecommendedDelayFix,
  type DelayFixCheck,
  type DelayFinding,
  type FixLogRow,
  type FixProposalRow,
} from '../../entity/document-model/schedule/schedule'
import type { TableView } from '../../use-case/advance-screen-session/advance-screen-session'
import type { CommandItem } from './screen-renderer'
import type { SearchRowView } from './search-panel'
import type { SearchFilterChange, WindowStep } from './table-window'

export const CHECK_MARK = '\u2713'

export const FIX_CHECK_COLUMN = 'FM-1'

export type DelayReportTable = 'diagnosis' | 'proposals' | 'log'

export type FixTable = Exclude<DelayReportTable, 'diagnosis'>

export type DelayFixWriteForm = 'beforeFixOverwrite' | 'beforeFixBackup'

// Why: never saved (FR-155 MUST NOT); each fix table keeps its own view, and picks are proposeDelayFixes' checks by row key.
export interface DelayFixWindowValues {
  readonly table: DelayReportTable
  readonly views: Readonly<Record<FixTable, TableView>>
  readonly picks: Readonly<Record<string, DelayFixCheck>>
  readonly at: string | null
}

export type DelayFixTelling =
  | { readonly kind: 'fixed'; readonly count: number }
  | { readonly kind: 'refused'; readonly row: FixProposalRow; readonly reason: string }

// Why: the proposals come in the default order of T-374; telling is what the last bundle came to, absent before any.
export interface DelayFixTables {
  readonly proposals: readonly FixProposalRow[]
  readonly log: readonly FixLogRow[]
  readonly telling?: DelayFixTelling | null
}

export const NO_DELAY_FIX_TABLES: DelayFixTables = { proposals: [], log: [] }

const NO_FIX_VIEW: TableView = {}

export const NO_DELAY_FIX_VALUES: DelayFixWindowValues = {
  table: 'diagnosis',
  views: { proposals: NO_FIX_VIEW, log: NO_FIX_VIEW },
  picks: {},
  at: null,
}

// Why: a choice answers by its key, never by its place; dateNote is the cell's text drawn after the date field (FM-8).
export interface DelayFixCellView {
  readonly key: string
  readonly check: 'on' | 'off' | 'held' | 'disabled' | 'none'
  readonly choices: readonly { readonly key: string; readonly label: string; readonly isChosen: boolean }[] | null
  readonly blankChoice: string
  readonly date: string | null
  readonly dateNote: string | null
  readonly isCurrent: boolean
}

export interface DelayFixRowView extends SearchRowView {
  readonly status: null
  readonly fix: DelayFixCellView | null
}

export interface DelayFixFooterView {
  readonly count: string
  readonly entries: readonly CommandItem[]
  readonly notice: string | null
}

// Why: a step that asks the shell for more than a window and a view: a save before a fix bundle, or a jump.
export type DelayReportAsk =
  | { readonly kind: 'fixWrite'; readonly writeForm: DelayFixWriteForm; readonly fixBundle: readonly FixProposalRow[] }
  | { readonly kind: 'fixJump'; readonly target: SearchRowView['target'] }

export interface DelayReportStep extends WindowStep {
  readonly asked?: DelayReportAsk
}

/** @purity pure */
export function delayFixValuesOf(window: DelayFixHoldingWindow): DelayFixWindowValues {
  return window.fixes ?? NO_DELAY_FIX_VALUES
}

/** @purity pure */
export function withFixValues<W extends DelayFixHoldingWindow>(window: W, changed: Partial<DelayFixWindowValues>): W {
  return { ...window, fixes: { ...delayFixValuesOf(window), ...changed } }
}

export interface DelayFixHoldingWindow {
  readonly fixes?: DelayFixWindowValues
}

// Spec: FM-4, AV-34
// Why: a log row keeps no other end but the dependencies it changed, so a row without them fits every finding of its reason.
/** @purity pure */
export function isFindingOfRow(one: DelayFinding, row: FixProposalRow | FixLogRow): boolean {
  if (one.findingReason !== row.findingReason || one.taskUid !== row.taskUid) return false
  const { predecessorUid, successorUid, linkType } = one.values
  const other = predecessorUid ?? successorUid
  if (typeof other !== 'number' || other === row.taskUid) return true
  if (row.before.type === 'links') return row.before.links.some((link) => link.predecessorUid === other && (linkType === undefined || link.type === linkType))
  return !('relatedTaskUids' in row) || row.relatedTaskUids.includes(other)
}

/** @purity pure */
export function isAdoptable(row: FixProposalRow): boolean {
  return isRecommendedDelayFix(row) && !row.isChecked
}

export type DelayFixPickChange = Extract<SearchFilterChange, { readonly kind: 'fixPick' }>

/** @purity pure */
function pickAfterChange(held: DelayFixCheck | undefined, change: DelayFixPickChange): DelayFixCheck {
  const pick = held ?? { key: change.key, checked: null, choice: null, date: null }
  if (change.part === 'check') return { ...pick, checked: change.value === CHECK_MARK }
  if (change.part === 'date') return { ...pick, date: change.value === '' ? null : change.value, checked: true }
  const choice = change.value === '' ? null : change.value
  return { ...pick, choice, checked: choice !== null }
}

// Spec: RW-16, FM-1, FM-8
/** @purity pure */
export function delayDiagnosticsReportWithPick<W extends DelayFixHoldingWindow>(window: W, change: DelayFixPickChange): W {
  const values = delayFixValuesOf(window)
  return withFixValues(window, { picks: { ...values.picks, [change.key]: pickAfterChange(values.picks[change.key], change) } })
}

// Spec: RW-18, RW-16, FM-1
/** @purity pure */
export function delayDiagnosticsReportWithAdoptAll<W extends DelayFixHoldingWindow>(window: W, tables: DelayFixTables): W {
  return tables.proposals.filter(isAdoptable).reduce(
    (held, row) => delayDiagnosticsReportWithPick(held, { kind: 'fixPick', column: FIX_CHECK_COLUMN, key: row.key, part: 'check', value: CHECK_MARK }),
    window,
  )
}

// Spec: FM-1, FR-155
// Why: empty, it checks every listed row that can take a check; checked, it clears every row, the unlisted ones included.
/** @purity pure */
export function delayDiagnosticsReportWithFixHeading<W extends DelayFixHoldingWindow>(
  window: W,
  tables: DelayFixTables,
  heading: { readonly isChecked: boolean; readonly listedKeys: readonly string[] },
): W {
  const listed = new Set(heading.listedKeys)
  const reached = heading.isChecked
    ? tables.proposals.filter((row) => listed.has(row.key) && row.isCheckable && !row.isChecked)
    : tables.proposals.filter((row) => row.isCheckable && row.isChecked)
  const value = heading.isChecked ? CHECK_MARK : ''
  return reached.reduce(
    (held, row) => delayDiagnosticsReportWithPick(held, { kind: 'fixPick', column: FIX_CHECK_COLUMN, key: row.key, part: 'check', value }),
    window,
  )
}
