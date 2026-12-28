// File: AgentApiEndpoint: the batch applyCommands plans, with zoomToFit and the vertical zoom expanded by the page.
// @unit      UF-297  (docs/spec/05-07-design.md, table T-075)
// @component AgentApiEndpoint, layer Adapter (table T-062)
// @purity    semi-pure-mutable

import type { DocumentCommand } from '../../use-case/apply-document-change/apply-document-change'

// Why: the batch the caller sent and, for each planned command, its place in it: withPageExpansions expands zoomToFit
// and the vertical zoom, and AV-22 names the command the caller sent (its index and type), not a part of the expansion.
export interface PlannedBatch {
  readonly sent: readonly DocumentCommand[]
  readonly planned: readonly DocumentCommand[]
  readonly sentIndexOfPlanned: readonly number[]
}

export type VerticalZoomCommand = Extract<DocumentCommand, { readonly type: 'verticalZoomIn' | 'verticalZoomOut' | 'verticalZoomTo' }>

// Spec: CM-102, CM-117, CM-118, CM-119
export interface PageExpansions {
  readonly pageFitWrites?: (() => readonly DocumentCommand[] | null) | undefined
  readonly pageVerticalZoomWrites?: ((command: VerticalZoomCommand) => readonly DocumentCommand[] | null) | undefined
  // Spec: OP-21
  readonly pageDrawnViewWrites?: (() => readonly DocumentCommand[] | null) | undefined
}

export type ExpandedBatch = { readonly ok: true; readonly batch: PlannedBatch } | { readonly ok: false; readonly undrawnIndex: number }

/** @purity pure */
export function plannedAsSent(commands: readonly DocumentCommand[]): PlannedBatch {
  return { sent: commands, planned: commands, sentIndexOfPlanned: commands.map((_command, at) => at) }
}

// Spec: OP-21, CM-111
/** @purity pure */
function isZoomNamingWrite(command: DocumentCommand): boolean {
  return command.type === 'editDocumentSettings' && command.set?.dayWidthPx !== undefined
}

/** @purity pure */
function isVerticalZoomCommand(command: DocumentCommand): command is VerticalZoomCommand {
  return command.type === 'verticalZoomIn' || command.type === 'verticalZoomOut' || command.type === 'verticalZoomTo'
}

// Spec: CM-102, FR-055, CM-117, CM-118, CM-119, ZE-12
// Why: each expansion counts from the screen drawn before the batch, so of two vertical zooms the later one stands.
/** @purity semi-pure-mutable */
export function withPageExpansions(page: PageExpansions, commands: readonly DocumentCommand[]): ExpandedBatch {
  const expanded = withZoomExpansions(page, commands)
  return expanded.ok ? { ok: true, batch: withDrawnViewAhead(page, expanded.batch) } : expanded
}

// Spec: OP-21
// Why: ahead of the batch, so the named axis and a place the batch writes itself still win over the drawn ones.
/** @purity semi-pure-mutable */
function withDrawnViewAhead(page: PageExpansions, batch: PlannedBatch): PlannedBatch {
  const at = batch.sent.findIndex(isZoomNamingWrite)
  const ahead = at < 0 ? [] : (page.pageDrawnViewWrites?.() ?? [])
  if (ahead.length === 0) return batch
  return { sent: batch.sent, planned: [...ahead, ...batch.planned], sentIndexOfPlanned: [...ahead.map(() => at), ...batch.sentIndexOfPlanned] }
}

/** @purity semi-pure-mutable */
function withZoomExpansions(page: PageExpansions, commands: readonly DocumentCommand[]): ExpandedBatch {
  if (!commands.some((command) => command.type === 'zoomToFit' || isVerticalZoomCommand(command))) return { ok: true, batch: plannedAsSent(commands) }
  const fit = commands.some((command) => command.type === 'zoomToFit') ? (page.pageFitWrites?.() ?? null) : null
  const planned: DocumentCommand[] = []
  const sentIndexOfPlanned: number[] = []
  for (const [at, command] of commands.entries()) {
    const parts = isVerticalZoomCommand(command) ? (page.pageVerticalZoomWrites?.(command) ?? null) : command.type === 'zoomToFit' ? (fit ?? [command]) : [command]
    if (parts === null) return { ok: false, undrawnIndex: at }
    for (const part of parts) {
      planned.push(part)
      sentIndexOfPlanned.push(at)
    }
  }
  return { ok: true, batch: { sent: commands, planned, sentIndexOfPlanned } }
}
