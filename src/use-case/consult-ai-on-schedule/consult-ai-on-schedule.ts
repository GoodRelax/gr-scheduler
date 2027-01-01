// File: ConsultAiOnSchedule: names the change an AI agent applied that the author's next undo would take back (UC-013).
// @unit      UF-222  (docs/spec/05-07-design.md, table T-075)
// @component ConsultAiOnSchedule, layer UseCase (table T-062)
// @purity    pure
// @publishes table T-064 row PI-56

import type { EditHistory } from '../../entity/document-model/edit-history/edit-history'

// Why: the writer name the screen gives its own steps; a step naming no writer is the person's too (AM-9, AM-10).
const PERSON_WRITER = 'user'

export interface AgentChangeUnderReview {
  readonly editedBy: string
  readonly commands: readonly string[]
}

// Why: only what a step of the undo history says about its writer; the whole step type stays UndoEdit's.
interface WrittenStep {
  readonly editedBy?: string
  readonly writerKind?: 'user' | 'agent'
  readonly commands: readonly string[]
}

// Spec: UC-013, FR-031, AM-9
// Why: the author confirms and cancels an agent's change by the one undo (RD-1); this reads which change that undo
// would take back, and answers null when the newest step is the person's own or there is none.
/** @purity pure */
export function agentChangeUnderReviewOf(history: EditHistory<WrittenStep>): AgentChangeUnderReview | null {
  const newest = history.done[history.done.length - 1]?.step
  if (newest?.editedBy === undefined) return null
  if (newest.writerKind === 'user' || (newest.writerKind === undefined && newest.editedBy === PERSON_WRITER)) return null
  return { editedBy: newest.editedBy, commands: newest.commands }
}
