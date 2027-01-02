// File: merge-again-stage: files merged one after another into one document, and what each merge asks and leaves behind.

import { documentFromMspdi, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { SETTINGS_DEFAULTS, type DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import { importDocument, type ImportOutcome, type ImportRequest, type MergeMapping } from '../../src/use-case/import-document/import-document'
import { documentWithIdsRenewed } from '../../src/use-case/open-document/open-document'
import { documentOf, taskOf } from './cr-606-stage'

const LAST_SAVED_AT = '2027-01-01T09:00:00'

const DEFAULTS = ((): DocumentSettings => {
  const out: Record<string, any> = {}
  for (const [key, value] of Object.entries(SETTINGS_DEFAULTS)) {
    const parts = key.split('.')
    let at = out
    for (const part of parts.slice(0, -1)) at = at[part] ??= {}
    at[parts[parts.length - 1]!] = structuredClone(value)
  }
  return out as unknown as DocumentSettings
})()

interface GivenTask {
  readonly name: string
  readonly parent?: number
  readonly finish?: string
  readonly after?: number
  readonly by?: string
}

export interface GivenFile {
  readonly projectUid?: string
  readonly tasks: Readonly<Record<number, GivenTask>>
}

export const LATER = '2027-01-15T17:00:00'

export const withTasks = (file: GivenFile, tasks: Readonly<Record<number, GivenTask>>): GivenFile => ({ ...file, tasks: { ...file.tasks, ...tasks } })

export const without = (file: GivenFile, ...uids: readonly number[]): GivenFile => ({
  ...file,
  tasks: Object.fromEntries(Object.entries(file.tasks).filter(([uid]) => !uids.includes(Number(uid)))),
})

export const documentHolding = (file: GivenFile): Document => {
  const people = [...new Set(Object.values(file.tasks).flatMap((task) => task.by ?? []))]
  const built = documentOf({
    resources: people.map((name, at) => ({ uid: 51 + at, name })),
    assignments: Object.entries(file.tasks).flatMap(([uid, { by }], at) =>
      by === undefined ? [] : [{ uid: 71 + at, taskUid: Number(uid), resourceUid: 51 + people.indexOf(by) }]),
    tasks: Object.entries(file.tasks).map(([uid, { name, parent, finish, after }]) =>
      taskOf(Number(uid), {
        name, start: '2027-01-04T08:00:00', finish: finish ?? '2027-01-08T17:00:00',
        ...(parent === undefined ? {} : { parentTaskUid: parent }),
        ...(after === undefined ? {} : { predecessorLinks: [{ predecessorUid: after, type: 1, linkLag: 0, lagFormat: 7 }] }),
      })),
  })
  const project = { ...built.scheduleData.project, ...(file.projectUid === undefined ? {} : { uid: file.projectUid }) }
  return { ...built, scheduleData: { ...built.scheduleData, project } }
}

type Format = ImportRequest['format']

export const readFrom = (file: GivenFile, format: Format, current: Document): Document => {
  if (format === 'grsJson') return documentHolding(file)
  const read = documentFromMspdi(mspdiFromDocument(documentHolding(file), LAST_SAVED_AT).text, current)
  if (!read.ok) throw new Error(`premise: the MSPDI decodes, was ${JSON.stringify(read).slice(0, 300)}`)
  // Spec: IMPS-2450
  // Why: the shell gives every task group read from an MSPDI a random id, so a merge in the product never meets the id of the codec.
  const ids = (read.document.scheduleData.taskGroups ?? []).map((group) => [group.id, crypto.randomUUID()] as const)
  return documentWithIdsRenewed(read.document, new Map(ids))
}

export const ALL_SAME: MergeMapping = { kind: 'allSame' }
export const ALL_DIFFERENT: MergeMapping = { kind: 'allDifferent' }

const sessionIdOf = (at: number): string => `${String(at).padStart(8, 'a')}-1111-4222-8333-444444444444`

export const merge = (current: Document, file: GivenFile | Document, format: Format, mapping: MergeMapping | null): ImportOutcome =>
  importDocument({
    current,
    incoming: 'scheduleData' in file ? file : readFrom(file, format, current),
    format,
    choice: 'merge',
    isValidationPassed: true,
    isAnotherOpenInProgress: false,
    isUnsavedEditsDiscardConfirmed: true,
    merge: { mapping },
    defaultSettings: structuredClone(DEFAULTS),
    importSessionId: sessionIdOf((current.scheduleData.documentMergeCount ?? 0) + 1),
  })

export const accepted = (outcome: ImportOutcome): Extract<ImportOutcome, { readonly ok: true }> => {
  if (!outcome.ok) throw new Error(`premise: the merge is accepted, was ${JSON.stringify(outcome.refusal).slice(0, 300)}`)
  return outcome
}

export const mergedInTurn = (start: Document, steps: readonly (readonly [GivenFile, MergeMapping])[], format: Format): Document =>
  steps.reduce((current, [file, mapping]) => accepted(merge(current, file, format, mapping)).document, start)

export const pairsAskedOf = (current: Document, file: GivenFile | Document, format: Format): readonly (readonly [string | null, string | null])[] => {
  const outcome = merge(current, file, format, null)
  if (outcome.ok || outcome.refusal.reason !== 'mappingNotChosen') return []
  return outcome.refusal.candidates.map((one) => [one.incomingTaskName, one.currentTaskName] as const)
}

export const tasksOf = (document: Document) => document.scheduleData.tasks ?? []
export const namesOf = (document: Document): readonly (string | undefined)[] => tasksOf(document).map((task) => task.name)
export const finishesOf = (document: Document, name: string): readonly unknown[] => tasksOf(document).filter((task) => task.name === name).map((task) => task.finish)
export const FORMATS = ['mspdi', 'grsJson'] as const
