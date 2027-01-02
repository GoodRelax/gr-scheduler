// File: DocumentCodec: the shape of a GRS JSON file where the file and the document GRS holds differ (table T-776).
// @unit      UF-326  (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import type { ScheduleData, Task, TaskGroup } from '../../entity/document-model/schedule/schedule'

// Spec: IV-5, IV-26, IV-27, IV-28
// Why: only the file can break these rows, so they are judged while the file is read, never by scheduleViolations.
export type FileRule = 'IV-5' | 'IV-26' | 'IV-27' | 'IV-28'

export interface FileRuleFault {
  readonly rule: FileRule
  readonly at: string
  readonly what: string
  // Why: the words of the refusal name the task group by this id.
  readonly taskGroupId: string
}

/** @purity pure */
export function withoutKeys<T extends object, K extends keyof T & string>(row: T, keys: readonly K[]): Omit<T, K> {
  const left: ReadonlySet<string> = new Set(keys)
  return Object.fromEntries(Object.entries(row).filter(([key]) => !left.has(key))) as unknown as Omit<T, K>
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/erd.json
//   docs/spec/_source/settings.json
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-776
// Why: a converter leaves these keys out of the file, so a key a manuscript marks memory never reaches a file.
export const MEMORY_ONLY_KEYS = {
  Task: ['siblingIndex'],
  TaskGroup: ['parentTaskGroupId', 'siblingIndex', 'minHeightPx', 'showMode'],
  DocumentSettings: ['delayDiagnosisSettings'],
} as const

// Spec: T-776
export interface TaskGroupTreeNode {
  readonly taskGroupId: Uuid
  readonly children?: readonly TaskGroupTreeNode[]
}

// Spec: T-776
export interface TaskGroupDisplaySettings {
  readonly taskGroupId: Uuid
  readonly showMode?: 'shown' | 'hidden' | 'hiddenUntilZoomIn'
  readonly minHeightPx?: number
}

export type FileTask = Omit<Task, 'siblingIndex'>

export type FileTaskGroup = Omit<TaskGroup, 'parentTaskGroupId' | 'siblingIndex' | 'minHeightPx' | 'showMode'>

export type FileDocumentSettings = Omit<DocumentSettings, 'delayDiagnosisSettings'> & {
  readonly taskGroupDisplaySettings?: readonly TaskGroupDisplaySettings[]
}

export type FileScheduleData = Omit<ScheduleData, 'tasks' | 'taskGroups'> & {
  readonly tasks?: readonly FileTask[]
  readonly taskGroups?: readonly FileTaskGroup[]
  readonly delayDiagnosisSettings?: NonNullable<DocumentSettings['delayDiagnosisSettings']>
  readonly taskGroupTree?: readonly TaskGroupTreeNode[]
}

export type GrsJsonDocument = Omit<Document, 'scheduleData' | 'documentSettings'> & {
  readonly documentSettings?: FileDocumentSettings
  readonly scheduleData: FileScheduleData
}

// Why: the same $defs rows Schedule prints, printed here again;
// a scalar is not imported across components.
/** ET-25 of table T-056. */
type Uuid = string
// </generated>
