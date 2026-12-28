// File: EditDocument: the partial edit of a task's notes (table T-756).
// @unit      UF-317  (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import { TASK_NOTES_MAX_LENGTH, type Task } from '../../entity/document-model/schedule/schedule'
import type { EditResult } from './edit-document'
import { acceptedEdit, refusedEdit, reject } from './edit-document'
import { withTask, type TaskCommandOf } from './edit-task'

type NotesCommand = TaskCommandOf<'editTaskNotes'>
type NotesReplacement = NonNullable<NotesCommand['replacements']>[number]
type NotesReading =
  | { readonly ok: true; readonly notes: string }
  | { readonly ok: false; readonly rule: string; readonly what: string }

const NO_REPLACEMENTS: readonly NotesReplacement[] = []

// Spec: IMPS-2154
/** @purity pure */
function emptyEditWhat({ replacements = NO_REPLACEMENTS, prependedText, appendedText }: NotesCommand): string | null {
  if (prependedText === '') return 'prependedText may not be empty'
  if (appendedText === '') return 'appendedText may not be empty'
  const isEmpty = replacements.length === 0 && prependedText === undefined && appendedText === undefined
  return isEmpty ? 'the command holds no replacement and no text to add' : null
}

// Why: an overlapping second place also leaves the reader unsure which one is meant, so the search restarts one unit later.
/** @purity pure */
function occurrenceCountOf(notes: string, text: string): number {
  let count = 0
  for (let at = notes.indexOf(text); at !== -1; at = notes.indexOf(text, at + 1)) count += 1
  return count
}

// Spec: IMPS-2151
/** @purity pure */
function notesReplaced(notes: string, { oldText, newText }: NotesReplacement, index: number): NotesReading {
  if (oldText === '') return { ok: false, rule: 'IMPS-2151', what: `replacements[${index}].oldText may not be empty` }
  const count = occurrenceCountOf(notes, oldText)
  if (count !== 1) {
    return { ok: false, rule: 'IMPS-2151', what: `replacements[${index}].oldText occurs ${count} times in the notes, not once` }
  }
  const at = notes.indexOf(oldText)
  return { ok: true, notes: notes.slice(0, at) + newText + notes.slice(at + oldText.length) }
}

// Spec: IMPS-2152
/** @purity pure */
function linesJoined(first: string, second: string, lineEnd: string): string {
  if (first === '' || second === '') return first + second
  return first.endsWith('\n') || second.startsWith('\n') ? first + second : first + lineEnd + second
}

// Spec: IMPS-2150, IMPS-2151, IMPS-2152
/** @purity pure */
function notesEdited(held: string, command: NotesCommand): NotesReading {
  let notes = held
  for (const [index, replacement] of (command.replacements ?? NO_REPLACEMENTS).entries()) {
    const replaced = notesReplaced(notes, replacement, index)
    if (!replaced.ok) return replaced
    notes = replaced.notes
  }
  // Why: notes from MSPDI may hold CR LF, and a mixed text would show a stray character elsewhere.
  const lineEnd = notes.includes('\r\n') ? '\r\n' : '\n'
  return { ok: true, notes: linesJoined(linesJoined(command.prependedText ?? '', notes, lineEnd), command.appendedText ?? '', lineEnd) }
}

// Spec: FR-386, CM-123, UN-24, IMPS-2153
/** @purity pure */
export function editTaskNotes(document: Document, command: NotesCommand, task: Task): EditResult {
  const empty = emptyEditWhat(command)
  if (empty !== null) return refusedEdit([reject('CM-123', 'IMPS-2154', empty, 'malformedRequest')])
  const edited = notesEdited(task.notes ?? '', command)
  if (!edited.ok) return refusedEdit([reject('CM-123', edited.rule, edited.what)])
  // Trap: count code points, as JSON Schema maxLength does; text.length counts UTF-16 units.
  const length = [...edited.notes].length
  if (length > TASK_NOTES_MAX_LENGTH) {
    return refusedEdit([reject('CM-123', 'IMPS-2153', `the notes would hold ${length} characters, over ${TASK_NOTES_MAX_LENGTH}`, 'outOfRange')])
  }
  const { notes: _held, ...rest } = task
  return acceptedEdit(withTask(document, edited.notes === '' ? rest : { ...rest, notes: edited.notes }))
}
