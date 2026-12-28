// File: DocumentStamp: the stamp a write advances and a writer is matched against.
// @unit      UF-3   (docs/spec/05-07-design.md, table T-075)
// @component DocumentStamp, layer documentModel (table T-062)
// @purity    pure
// @publishes table T-064 row PI-3

export {}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/erd.json
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
/** ET-16 of table T-056. */
export interface DocumentStamp {
  /** AT-127 */
  readonly scheduleDataUpdatedAt?: UtcInstant
  /** AT-129 */
  readonly documentUpdatedAt?: UtcInstant
  /** AT-140 */
  readonly fileSavedAt?: UtcInstant
  /** AT-128 */
  readonly lastEditedBy: Editor
}

/** ET-23 of table T-056. */
export type Editor =
  | {
      /** AT-224 */
      readonly type: 'user'
      /** AT-225 */
      readonly name?: string
    }
  | {
      /** AT-224 */
      readonly type: 'template'
    }
  | {
      /** AT-224 */
      readonly type: 'agent'
      /** AT-225 */
      readonly name: string
    }

/** ET-17 of table T-056. */
export interface ChangeLogEntry {
  /** AT-133 */
  readonly changedAt: UtcInstant
  /** AT-131 */
  readonly changedBy?: {
    /** AT-226 */
    readonly editorType: 'user' | 'agent'
    /** AT-227 */
    readonly name?: string
  }
  /** AT-228 */
  readonly affectedArea?: string
  /** AT-132 */
  readonly changeDescription?: string
  /** AT-229 */
  readonly reason?: string
  /** AT-230 */
  readonly remarks?: string
}

// Why: the same $defs rows Schedule prints, printed here again;
// a scalar is not imported across components.
/** ET-29 of table T-056. */
type UtcInstant = string

// Spec: IMPS-2125, AT-132, AT-228, AT-229, AT-230
export const CHANGE_LOG_TEXT_LENGTHS = {
  changeDescription: { min: 1, max: 65535 },
  affectedArea: { min: 1, max: 512 },
  reason: { min: 1, max: 65535 },
  remarks: { min: 1, max: 65535 },
} as const
// </generated>

// Spec: IMPS-1062, IMPS-1063
// Spec: AT-127, AT-128, AT-129, AT-140
// Why: a time the stamp does not hold yet stays absent (fileSavedAt before the first save).
/** @purity pure */
export function advancedStamp(
  stamp: DocumentStamp,
  editedBy: Editor,
  updatedAt: string,
  options: { readonly isScheduleDataUpdated: boolean },
): DocumentStamp {
  const scheduleDataUpdatedAt = options.isScheduleDataUpdated ? updatedAt : stamp.scheduleDataUpdatedAt
  return {
    ...(scheduleDataUpdatedAt === undefined ? {} : { scheduleDataUpdatedAt }),
    documentUpdatedAt: updatedAt,
    ...(stamp.fileSavedAt === undefined ? {} : { fileSavedAt: stamp.fileSavedAt }),
    lastEditedBy: editedBy,
  }
}

// Spec: IMPS-1067
// Spec: AT-224, AT-225
/** @purity pure */
function isSameEditor(left: Editor, right: Editor): boolean {
  if (left.type !== right.type) return false
  const leftName = 'name' in left ? left.name : undefined
  const rightName = 'name' in right ? right.name : undefined
  return leftName === rightName
}

/** @purity pure */
export function isStampMatched(read: DocumentStamp, current: DocumentStamp): boolean {
  return (
    read.scheduleDataUpdatedAt === current.scheduleDataUpdatedAt &&
    isSameEditor(read.lastEditedBy, current.lastEditedBy) &&
    read.documentUpdatedAt === current.documentUpdatedAt
  )
}
