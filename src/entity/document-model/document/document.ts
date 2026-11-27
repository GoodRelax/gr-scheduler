// File: Document: the document root binding the three groups.
// @unit      UF-57   (docs/spec/05-07-design.md, table T-075)
// @component Document, layer documentModel (table T-062)
// @purity    pure
// @publishes table T-064 row PI-34

import type { DocumentSettings } from '../document-settings/document-settings'
import type { ChangeLogEntry, DocumentStamp } from '../document-stamp/document-stamp'
import type { ScheduleData } from '../schedule/schedule'

// Spec: DR-1, FR-024
// Why: in GRS the document in memory IS the GRS JSON shape (CR-851), so the type is the generated root.
export type Document = ScheduleDocument

export interface DocumentViolation {
  readonly row: string
  readonly at: string
  readonly what: string
}

type RequiredKeyOf<T> = { [K in keyof T]-?: object extends Pick<T, K> ? never : K }[keyof T]

// Spec: DR-4
// Why: the type guards both ways that these are exactly the root keys ScheduleDocument cannot leave out.
const REQUIRED_ROOT_KEYS = ['schemaVersionUtc', 'scheduleData'] as const satisfies readonly RequiredKeyOf<ScheduleDocument>[]

const EVERY_REQUIRED_ROOT_KEY_LISTED: Exclude<RequiredKeyOf<ScheduleDocument>, (typeof REQUIRED_ROOT_KEYS)[number]> extends never
  ? true
  : false = true

// Spec: DR-1, DR-4
/** @purity pure */
export function documentViolations(value: unknown): readonly DocumentViolation[] {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return [{ row: 'DR-1', at: '/', what: 'the root is not an object' }]
  }
  const root = value as Record<string, unknown>
  const found: DocumentViolation[] = []
  for (const key of Object.keys(root)) {
    if (!(ROOT_KEYS as readonly string[]).includes(key)) {
      found.push({
        row: 'DR-1',
        at: `/${key}`,
        what: 'sits on the root without belonging to one of the groups',
      })
    }
  }
  if (!EVERY_REQUIRED_ROOT_KEY_LISTED) return found
  for (const key of REQUIRED_ROOT_KEYS) {
    if (!(key in root)) found.push({ row: 'DR-4', at: `/${key}`, what: 'is missing from the root' })
  }
  return found
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/erd.json
//   docs/spec/_source/grs-document.schema.json (itself generated from erd.json and settings.json)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
/** ET-20 of table T-056. */
export interface ScheduleDocument {
  /** AT-169 */
  readonly $schema?: string
  /** AT-170 */
  readonly schemaVersionUtc: UtcInstant
  /** AT-171 */
  readonly buildVersionUtc?: UtcInstant
  /** AT-172 */
  readonly documentStamp?: DocumentStamp
  /** AT-173 */
  readonly documentSettings?: DocumentSettings
  /** AT-174 */
  readonly scheduleData: ScheduleData
  /** AT-175 */
  readonly changeLogEntries?: readonly ChangeLogEntry[]
}

// Why: the same $defs rows Schedule prints, printed here again;
// a scalar is not imported across components.
/** ET-29 of table T-056. */
type UtcInstant = string

// Spec: DR-1, DR-4
// Why: '$schema' (DR-4) stands in the written text only -- DocumentCodec writes it first and drops it on read.
const ROOT_KEYS = [
  '$schema',
  'schemaVersionUtc',
  'buildVersionUtc',
  'documentStamp',
  'documentSettings',
  'scheduleData',
  'changeLogEntries',
] as const
// </generated>
