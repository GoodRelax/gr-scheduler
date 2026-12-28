// File: EditDocument: the ChangeLogEntry command of table T-108.
// @unit      UF-314  (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import { CHANGE_LOG_TEXT_LENGTHS, type ChangeLogEntry } from '../../entity/document-model/document-stamp/document-stamp'
import type { EditResult } from './edit-document'
import { acceptedEdit, refusedEdit, reject } from './edit-document'

// <generated -- do not edit by hand>
// From docs/spec/_source/document-commands.json (table T-108, ChangeLogCommand).
// Spec: T-108
export type ChangeLogCommand =
  | {
      readonly type: 'createChangeLogEntry'
      readonly changeDescription: NonNullable<ChangeLogEntry['changeDescription']>
      readonly affectedArea?: NonNullable<ChangeLogEntry['affectedArea']>
      readonly reason?: NonNullable<ChangeLogEntry['reason']>
      readonly remarks?: NonNullable<ChangeLogEntry['remarks']>
    }
// </generated>

// Spec: IMPS-2126, IMPS-2127
// Why: the write hands over the time and the editor it writes into the stamp, so the entry and the stamp agree.
export type ChangeLogAuthorship = Required<Pick<ChangeLogEntry, 'changedAt' | 'changedBy'>>

type TextColumn = keyof typeof CHANGE_LOG_TEXT_LENGTHS

const TEXT_COLUMNS = Object.keys(CHANGE_LOG_TEXT_LENGTHS) as readonly TextColumn[]

// Trap: count code points, as JSON Schema maxLength does; text.length counts UTF-16 units.
/** @purity pure */
function isWithinLength(column: TextColumn, text: string): boolean {
  const { min, max } = CHANGE_LOG_TEXT_LENGTHS[column]
  const length = [...text].length
  return length >= min && length <= max
}

// Spec: FR-384, IMPS-2125
/** @purity pure */
export function editChangeLog(
  document: Document,
  command: ChangeLogCommand,
  authorship: ChangeLogAuthorship | undefined,
): EditResult {
  if (authorship === undefined) {
    return refusedEdit([reject(command.type, 'IMPS-2126', 'the write hands over no time and no editor for the entry')])
  }
  const { type, ...texts } = command
  const misfit = TEXT_COLUMNS.find((column) => {
    const text = texts[column]
    return text !== undefined && !isWithinLength(column, text)
  })
  if (misfit !== undefined) {
    const { min, max } = CHANGE_LOG_TEXT_LENGTHS[misfit]
    return refusedEdit([reject(type, 'IMPS-2125', `${misfit} must hold ${min} to ${max} characters`, 'malformedRequest')])
  }
  const entry: ChangeLogEntry = { ...authorship, ...texts }
  return acceptedEdit({ ...document, changeLogEntries: [...(document.changeLogEntries ?? []), entry] })
}
