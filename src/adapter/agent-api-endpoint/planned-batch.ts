// File: AgentApiEndpoint: the batch applyCommands plans, with zoomToFit and the vertical zoom expanded by the page.
// @unit      UF-28   (docs/spec/05-07-design.md, table T-075)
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
}

export type ExpandedBatch = { readonly ok: true; readonly batch: PlannedBatch } | { readonly ok: false; readonly undrawnIndex: number }

/** @purity pure */
export function plannedAsSent(commands: readonly DocumentCommand[]): PlannedBatch {
  return { sent: commands, planned: commands, sentIndexOfPlanned: commands.map((_command, at) => at) }
}

/** @purity pure */
function isVerticalZoomCommand(command: DocumentCommand): command is VerticalZoomCommand {
  return command.type === 'verticalZoomIn' || command.type === 'verticalZoomOut' || command.type === 'verticalZoomTo'
}

// Spec: CM-102, FR-055, CM-117, CM-118, CM-119, ZE-12
// Why: each expansion counts from the screen drawn before the batch, so of two vertical zooms the later one stands.
/** @purity semi-pure-mutable */
export function withPageExpansions(page: PageExpansions, commands: readonly DocumentCommand[]): ExpandedBatch {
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
