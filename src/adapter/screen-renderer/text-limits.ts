// File: ScreenRenderer: the limit of the text column a screen field writes, and the item word the field is told by.
// @unit      UF-320  (docs/spec/05-07-design.md, table T-075)
// @component ScreenRenderer, layer Adapter (table T-062)
// @purity    pure

import { TEXT_COLUMN_LENGTHS, type TextColumn } from '../../entity/document-model/document/document'
import type { PropertiesPanel, PropertyControl, PropertyField, PropertyFieldKey } from './screen-renderer'

// Spec: IMPS-2222, IMPS-2223, IMPS-2224
// Why: the field name is the item word drawn beside the field, told in RS-130 to RS-132.
export interface TextLimit {
  readonly characterLimit: number
  readonly fieldName: string
  readonly isUrl: boolean
  // Why: a field of many lines keeps a line break as one character; a one-line field takes it out (IMPS-2221).
  readonly isMultiLine: boolean
}

// Spec: IMPS-2220, IMPS-2222
// Why: the entity whose text column a field writes; the assignee field adds a resource by its name.
const TEXT_ENTITY_OF_HOLDER: Readonly<Record<string, string>> = {
  task: 'Task',
  taskGroup: 'TaskGroup',
  commentBox: 'CommentBox',
  project: 'Project',
  assignment: 'Resource',
  calendarDraft: 'Exception',
}

/** @purity pure */
export function textLimitOf(key: PropertyFieldKey, fieldName: string, isMultiLine = false): TextLimit | undefined {
  const entity = TEXT_ENTITY_OF_HOLDER[key.holder]
  const column = `${entity ?? ''}.${key.holder === 'assignment' ? 'name' : key.column}`
  if (entity === undefined || !Object.hasOwn(TEXT_COLUMN_LENGTHS, column)) return undefined
  return { characterLimit: TEXT_COLUMN_LENGTHS[column as TextColumn].max, fieldName, isUrl: key.column === 'hyperlinkAddress', isMultiLine }
}

const TEXT_KINDS: ReadonlySet<PropertyControl['kind']> = new Set(['text', 'multiline'])

// Why: every typed text field of the panel learns its column's limit here, wherever its control was made.
/** @purity pure */
export function panelWithTextLimits(panel: PropertiesPanel | null): PropertiesPanel | null {
  return panel === null ? null : { ...panel, fields: withTextLimits(panel.fields) }
}

/** @purity pure */
function withTextLimits(fields: readonly PropertyField[]): readonly PropertyField[] {
  return fields.map(/** @purity pure */ (field) => ({
    ...field,
    controls: field.controls.map(/** @purity pure */ (control) => {
      const isTyped = (TEXT_KINDS.has(control.kind) && control.isSizedAsDate !== true) || control.assignee !== undefined
      const limit = isTyped ? textLimitOf(control.key, field.name, control.kind === 'multiline') : undefined
      return limit === undefined ? control : { ...control, textLimit: limit }
    }),
  }))
}
