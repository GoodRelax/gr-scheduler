// File: UndoEdit: one step back through the edit history.
// @unit      UF-20  (docs/spec/05-07-design.md, table T-075)
// @component UndoEdit, layer UseCase (table T-062)
// @purity    pure
// @publishes table T-064 row PI-11

import type { Document } from '../../entity/document-model/document/document'
import { previousStep, type EditHistory } from '../../entity/document-model/edit-history/edit-history'

export interface ChangeStep {
  readonly document: Document
  readonly commands: readonly string[]
  // Why: optional so a step built before AM-9 still reads; a step naming no writer is nobody's own (AM-9, AM-10).
  readonly editedBy?: string
  readonly writerKind?: 'user' | 'agent'
}

export interface HeldDocument {
  readonly document: Document
  readonly history: EditHistory<ChangeStep>
  // Spec: IMPS-2260
  // Why: an undo restores an older stamp, so the stamp alone forgets a time that a writer has already read.
  readonly writtenUpdateTimes?: readonly string[]
}

export type UndoOutcome =
  | {
      readonly undone: false
      readonly next: HeldDocument
    }
  | {
      readonly undone: true
      readonly next: HeldDocument
      readonly commands: readonly string[]
    }

// Spec: FR-031, PI-11, PI-12
// Why: undo and redo are one step through the history, back or forward; the step left behind keeps the document
// it leaves, so the next move restores it. Null when there is no step that way.
/** @purity pure */
export function takeHistoryStep(
  held: HeldDocument,
  move: typeof previousStep,
): { readonly next: HeldDocument; readonly commands: readonly string[] } | null {
  const moved = move(held.history, (step) => ({ ...step, document: held.document }))
  if (moved.step === null) return null
  return { next: { document: moved.step.document, history: moved.history }, commands: moved.step.commands }
}

// Spec: FR-031, PI-11
/** @purity pure */
export function undoEdit(held: HeldDocument): UndoOutcome {
  const stepped = takeHistoryStep(held, previousStep)
  return stepped === null ? { undone: false, next: held } : { undone: true, ...stepped }
}
