// File: EditDocument: the ChangeLogEntry command of table T-108.
// @unit      UF-314  (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import { TEXT_COLUMN_LENGTHS, codePointCountOf, type Document } from '../../entity/document-model/document/document'
import type { ChangeLogEntry } from '../../entity/document-model/document-stamp/document-stamp'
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

// Spec: IMPS-2125, IMPS-2220
type ChangeLogText = Exclude<keyof ChangeLogCommand, 'type'>

// Why: each text the command carries writes the ChangeLogEntry column of its own name.
/** @purity pure */
function columnOf(text: ChangeLogText): keyof typeof TEXT_COLUMN_LENGTHS {
  return `ChangeLogEntry.${text}` as const
}

/** @purity pure */
function isWithinLength(text: string, value: string | undefined): boolean {
  if (value === undefined || !Object.hasOwn(TEXT_COLUMN_LENGTHS, `ChangeLogEntry.${text}`)) return true
  const { min, max } = TEXT_COLUMN_LENGTHS[columnOf(text as ChangeLogText)]
  const length = codePointCountOf(value)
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
  const misfit = (Object.keys(texts) as ChangeLogText[]).find((text) => !isWithinLength(text, texts[text]))
  if (misfit !== undefined) {
    const { min, max } = TEXT_COLUMN_LENGTHS[columnOf(misfit)]
    return refusedEdit([reject(type, 'IMPS-2125', `${misfit} must hold ${min} to ${max} characters`, 'malformedRequest')])
  }
  const entry: ChangeLogEntry = { ...authorship, ...texts }
  return acceptedEdit({ ...document, changeLogEntries: [...(document.changeLogEntries ?? []), entry] })
}
