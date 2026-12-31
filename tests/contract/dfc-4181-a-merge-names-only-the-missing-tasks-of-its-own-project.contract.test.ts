// File: dfc-4181-a-merge-names-only-the-missing-tasks-of-its-own-project.contract.test: DFC-4181: a merge names as missing only the tasks that came from the project of the merged file (MG-11, MG-13).

import { describe, expect, it } from 'vitest'

import { documentFromMspdi, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { SETTINGS_DEFAULTS, type DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import { importDocument, type ImportRequest } from '../../src/use-case/import-document/import-document'
import { missingTaskNamesOf } from '../../src/use-case/merge-schedules/merge-schedules'
import { documentOf, taskOf } from './cr-606-stage'

const LAST_SAVED_AT = '2026-12-31T09:00:00'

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

interface GivenFile {
  readonly projectUid: string | null
  readonly tasks: Readonly<Record<number, string>>
}

const MASTER_A: GivenFile = { projectUid: 'MASTER-A', tasks: { 1: 'A design', 2: 'A build', 3: 'A test' } }
const MASTER_B: GivenFile = { projectUid: 'MASTER-B', tasks: { 11: 'B design', 12: 'B build' } }

const without = (file: GivenFile, ...uids: readonly number[]): GivenFile => ({
  ...file,
  tasks: Object.fromEntries(Object.entries(file.tasks).filter(([uid]) => !uids.includes(Number(uid)))),
})

const unidentified = (file: GivenFile): GivenFile => ({ ...file, projectUid: null })

const documentHolding = (file: GivenFile): Document => {
  const built = documentOf({
    tasks: Object.entries(file.tasks).map(([uid, name]) =>
      taskOf(Number(uid), { name, start: '2027-01-04T08:00:00', finish: '2027-01-08T17:00:00' })),
  })
  const project = { ...built.scheduleData.project, ...(file.projectUid === null ? {} : { uid: file.projectUid }) }
  return { ...built, scheduleData: { ...built.scheduleData, project } }
}

const START = documentHolding({ projectUid: null, tasks: { 90: 'Own task' } })

const readFrom = (file: GivenFile, format: ImportRequest['format'], current: Document): Document => {
  if (format === 'grsJson') return documentHolding(file)
  const read = documentFromMspdi(mspdiFromDocument(documentHolding(file), LAST_SAVED_AT).text, current)
  if (!read.ok) throw new Error(`premise: the MSPDI decodes, was ${JSON.stringify(read).slice(0, 300)}`)
  return read.document
}

const missingNamesAfterEach = (
  files: readonly GivenFile[],
  format: ImportRequest['format'] = 'mspdi',
): readonly (readonly (string | null)[])[] => {
  let current = START
  return files.map((file, at) => {
    const outcome = importDocument({
      current,
      incoming: readFrom(file, format, current),
      format,
      choice: 'merge',
      isValidationPassed: true,
      isAnotherOpenInProgress: false,
      isUnsavedEditsDiscardConfirmed: true,
      merge: { mapping: { kind: 'allSame' } },
      defaultSettings: structuredClone(DEFAULTS),
      importSessionId: `dfc-4181-${at}`,
    })
    if (!outcome.ok) throw new Error(`premise: merge ${at} is accepted, was ${JSON.stringify(outcome.refusal).slice(0, 300)}`)
    current = outcome.document
    return missingTaskNamesOf(current, outcome.report)
  })
}

// Spec: MG-11, MG-13, RS-73
describe.each(['mspdi', 'grsJson'] as const)('MG-11 -- a merge of %s names only the missing tasks of its own project', (format) => {
  it('SCN-675 Given project A was merged, When project B is merged, Then no task of A is named as missing @UC-014.OK', () => {
    expect(missingNamesAfterEach([MASTER_A, MASTER_B], format)).toEqual([[], []])
  })

  it('SCN-676 Given A then B were merged, When A comes again without one task, Then that task alone is named @UC-014.OK', () => {
    expect(missingNamesAfterEach([MASTER_A, MASTER_B, without(MASTER_A, 3)], format)).toEqual([[], [], ['A test']])
  })

  it('Given A came again without one task and that task was named, When A comes once more without it, Then it is not named again', () => {
    const less = without(MASTER_A, 3)
    expect(missingNamesAfterEach([MASTER_A, less, MASTER_B, less], format)).toEqual([[], ['A test'], [], []])
  })

  it('SCN-677 Given a merged file, When a file without a Project UID is merged, Then nothing is named as missing @UC-014.OK', () => {
    const noUid = unidentified(MASTER_A)
    expect(missingNamesAfterEach([MASTER_A, unidentified(MASTER_B)], format), 'an unidentified file after A').toEqual([[], []])
    expect(missingNamesAfterEach([noUid, unidentified(MASTER_B)], format), 'two unidentified files').toEqual([[], []])
    expect(missingNamesAfterEach([noUid, without(noUid, 3)], format), 'an unidentified file again').toEqual([[], []])
    expect(missingNamesAfterEach([noUid, MASTER_B], format), 'B after an unidentified file').toEqual([[], []])
  })

  it('SCN-57 Given A was merged, When A comes again without one task, Then that task is named @UC-014.OK', () => {
    expect(missingNamesAfterEach([MASTER_A, without(MASTER_A, 2)], format)).toEqual([[], ['A build']])
  })
})

describe('MG-11 -- an MSPDI file whose Project UID element is empty', () => {
  it('counts as a file without a Project UID, so nothing is named as missing', () => {
    const empty = (file: GivenFile): GivenFile => ({ ...file, projectUid: '' })
    expect(missingNamesAfterEach([empty(MASTER_A), empty(MASTER_B)])).toEqual([[], []])
  })
})
