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
const REQUIRED_ROOT_KEYS = ['grsJsonVersion', 'scheduleData'] as const satisfies readonly RequiredKeyOf<ScheduleDocument>[]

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
  readonly grsJsonVersion: string
  /** AT-171 */
  readonly writerBuiltAt?: UtcInstant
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

// Spec: IMPS-2220
// Why: the one place the screen, the commands and the reading road take a text column's limit from.
export const TEXT_COLUMN_LENGTHS = {
  'Editor.name': { min: 1, max: 512, places: ['/documentStamp/lastEditedBy/name'] },
  'ColumnFilter.hiddenValues': { min: 1, max: 65535, places: ['/documentSettings/tableWindows/searchWindow/columnFilters/*/hiddenValues/*', '/documentSettings/tableWindows/delayDiagnosisReportWindow/columnFilters/*/hiddenValues/*', '/documentSettings/tableWindows/resourceListWindow/columnFilters/*/hiddenValues/*'] },
  'ScheduleData.lastMspdiImport.fileName': { min: 1, max: 255, places: ['/scheduleData/lastMspdiImport/fileName'] },
  'Project.name': { min: 0, max: 255, places: ['/scheduleData/project/name'] },
  'Project.title': { min: 0, max: 512, places: ['/scheduleData/project/title'] },
  'Project.subject': { min: 0, max: 512, places: ['/scheduleData/project/subject'] },
  'Project.category': { min: 0, max: 512, places: ['/scheduleData/project/category'] },
  'Project.company': { min: 0, max: 512, places: ['/scheduleData/project/company'] },
  'Project.manager': { min: 0, max: 512, places: ['/scheduleData/project/manager'] },
  'Project.author': { min: 0, max: 512, places: ['/scheduleData/project/author'] },
  'Calendar.name': { min: 0, max: 512, places: ['/scheduleData/calendars/*/name'] },
  'Exception.name': { min: 0, max: 512, places: ['/scheduleData/calendars/*/exceptions/*/name'] },
  'Task.name': { min: 1, max: 512, places: ['/scheduleData/tasks/*/name'] },
  'Task.hyperlink': { min: 1, max: 512, places: ['/scheduleData/tasks/*/hyperlink'] },
  'Task.hyperlinkAddress': { min: 1, max: 2048, places: ['/scheduleData/tasks/*/hyperlinkAddress'] },
  'Task.notes': { min: 1, max: 65535, places: ['/scheduleData/tasks/*/notes'] },
  'Task.grs.aiUsageNote': { min: 1, max: 1024, places: ['/scheduleData/tasks/*/grs/aiUsageNote'] },
  'Resource.name': { min: 0, max: 512, places: ['/scheduleData/resources/*/name'] },
  'TaskGroup.name': { min: 1, max: 512, places: ['/scheduleData/taskGroups/*/name'] },
  'TaskGroup.hyperlinkAddress': { min: 1, max: 2048, places: ['/scheduleData/taskGroups/*/hyperlinkAddress'] },
  'TaskGroup.hyperlink': { min: 1, max: 512, places: ['/scheduleData/taskGroups/*/hyperlink'] },
  'TaskGroup.allowedEditorGroupName': { min: 1, max: 512, places: ['/scheduleData/taskGroups/*/allowedEditorGroupName'] },
  'BaselineTask.name': { min: 1, max: 512, places: ['/scheduleData/baselineTasks/*/name'] },
  'CommentBox.text': { min: 1, max: 65535, places: ['/scheduleData/commentBoxes/*/text'] },
  'CommentBox.hyperlinkAddress': { min: 1, max: 2048, places: ['/scheduleData/commentBoxes/*/hyperlinkAddress'] },
  'CommentBox.hyperlink': { min: 1, max: 512, places: ['/scheduleData/commentBoxes/*/hyperlink'] },
  'ChangeLogEntry.changedBy.name': { min: 1, max: 512, places: ['/changeLogEntries/*/changedBy/name'] },
  'ChangeLogEntry.affectedArea': { min: 1, max: 512, places: ['/changeLogEntries/*/affectedArea'] },
  'ChangeLogEntry.changeDescription': { min: 1, max: 65535, places: ['/changeLogEntries/*/changeDescription'] },
  'ChangeLogEntry.reason': { min: 1, max: 65535, places: ['/changeLogEntries/*/reason'] },
  'ChangeLogEntry.remarks': { min: 1, max: 65535, places: ['/changeLogEntries/*/remarks'] },
} as const

// Spec: DR-1, DR-4
// Why: '$schema' (DR-4) stands in the written text only -- DocumentCodec writes it first and drops it on read.
const ROOT_KEYS = [
  '$schema',
  'grsJsonVersion',
  'writerBuiltAt',
  'documentStamp',
  'documentSettings',
  'scheduleData',
  'changeLogEntries',
] as const
// </generated>

export type TextColumn = keyof typeof TEXT_COLUMN_LENGTHS

// Spec: IMPS-2221
// Trap: text.length counts UTF-16 units, so a character outside the BMP would count twice; JSON Schema maxLength counts code points.
/** @purity pure */
export function codePointCountOf(text: string): number {
  return [...text].length
}

const GRAPHEME_SEGMENTER = new Intl.Segmenter([], { granularity: 'grapheme' })

// Spec: IMPS-2221
// Why: the cut falls on the last grapheme boundary within the limit, so an emoji sequence, a flag or a combined letter is never split;
// a first grapheme longer than the limit is cut at the code point limit, so the text never becomes empty.
/** @purity pure */
export function firstCharactersWithin(text: string, limit: number): string {
  if (codePointCountOf(text) <= limit) return text
  let keptCount = 0
  let keptEnd = 0
  for (const { segment, index } of GRAPHEME_SEGMENTER.segment(text)) {
    const segmentCount = codePointCountOf(segment)
    if (keptCount + segmentCount > limit) break
    keptCount += segmentCount
    keptEnd = index + segment.length
  }
  return keptEnd === 0 ? [...text].slice(0, limit).join('') : text.slice(0, keptEnd)
}
