// File: dfc-4181-a-merge-names-only-the-missing-tasks-of-its-own-project.contract.test: DFC-4181: a merge names as missing only the tasks that came from the project of the merged file (MG-11, MG-13).

import { describe, expect, it } from 'vitest'

import { documentFromMspdi, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { SETTINGS_DEFAULTS, type DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import { importDocument, type ImportRequest, type MergeMapping } from '../../src/use-case/import-document/import-document'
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

const ALL_SAME: MergeMapping = { kind: 'allSame' }
const ALL_DIFFERENT: MergeMapping = { kind: 'allDifferent' }

const requestOf = (current: Document, file: GivenFile, format: ImportRequest['format'], mapping: MergeMapping | null): ImportRequest => ({
  current,
  incoming: readFrom(file, format, current),
  format,
  choice: 'merge',
  isValidationPassed: true,
  isAnotherOpenInProgress: false,
  isUnsavedEditsDiscardConfirmed: true,
  merge: { mapping },
  defaultSettings: structuredClone(DEFAULTS),
  importSessionId: 'dfc-4181-session',
})

const missingNamesAfterEach = (
  files: readonly GivenFile[],
  format: ImportRequest['format'] = 'mspdi',
  answers: readonly MergeMapping[] = [],
): readonly (readonly (string | null)[])[] => {
  let current = START
  return files.map((file, at) => {
    const outcome = importDocument(requestOf(current, file, format, answers[at] ?? ALL_SAME))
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

  it('SCN-677 Given a merged file, When an unrelated file without a Project UID is merged, Then nothing is named as missing @UC-014.OK', () => {
    const noUid = unidentified(MASTER_A)
    expect(missingNamesAfterEach([MASTER_A, unidentified(MASTER_B)], format), 'an unidentified file after A').toEqual([[], []])
    expect(missingNamesAfterEach([noUid, unidentified(MASTER_B)], format), 'two unidentified files').toEqual([[], []])
    expect(missingNamesAfterEach([noUid, MASTER_B], format), 'B after an unidentified file').toEqual([[], []])
  })

  it('SCN-678 Given a file without a Project UID was merged, When it comes again without one task and its tasks are answered as the same, Then that task is named @UC-014.OK', () => {
    const noUid = unidentified(MASTER_A)
    expect(missingNamesAfterEach([noUid, without(noUid, 3)], format), 'at once').toEqual([[], ['A test']])
    expect(missingNamesAfterEach([noUid, unidentified(MASTER_B), without(noUid, 3)], format), 'after an unidentified B').toEqual([[], [], ['A test']])
    expect(missingNamesAfterEach([noUid, MASTER_B, without(noUid, 3)], format), 'after an identified B').toEqual([[], [], ['A test']])
    expect(missingNamesAfterEach([noUid, without(noUid, 3), without(noUid, 3)], format), 'named once only').toEqual([[], ['A test'], []])
  })

  it('SCN-679 Given a file without a Project UID was merged, When a file whose equal numbers are answered as different is merged, Then nothing is named as missing @UC-014.OK', () => {
    const noUid = unidentified(MASTER_A)
    const other: GivenFile = { projectUid: null, tasks: { 1: 'C design', 2: 'C build' } }
    const oneSame: MergeMapping = { kind: 'eachCandidate', decisions: [{ incomingTaskUid: 1, mapping: 'same' }], rest: 'different' }
    expect(missingNamesAfterEach([noUid, other], format, [ALL_SAME, ALL_DIFFERENT]), 'all different').toEqual([[], []])
    expect(missingNamesAfterEach([noUid, other], format, [ALL_SAME, oneSame]), 'one the same, one different').toEqual([[], []])
  })

  it('SCN-681 Given a file without a Project UID whose tasks were added as different, When it comes again, Then no older copy of a task that came is named @UC-014.OK', () => {
    const master: GivenFile = { projectUid: 'MASTER-M', tasks: { 1: 'M one', 2: 'M two' } }
    const file: GivenFile = { projectUid: null, tasks: { 1: 'E one', 2: 'E two', 3: 'E three' } }
    const lastSame: MergeMapping = { kind: 'eachCandidate', decisions: [{ incomingTaskUid: 3, mapping: 'same' }], rest: 'different' }
    const answers = [ALL_SAME, ALL_DIFFERENT, lastSame]
    expect(missingNamesAfterEach([master, file, file], format, answers), 'the same file again').toEqual([[], [], []])
    expect(missingNamesAfterEach([master, file, without(file, 2)], format, [ALL_SAME, ALL_DIFFERENT, ALL_SAME]), 'without one task').toEqual([[], [], ['E two']])
    expect(missingNamesAfterEach([master, file, without(file, 2)], format, answers), 'a task of the last import answered as different').toEqual([[], [], []])
  })

  it('Given the tasks of a file were added as different, When it comes again with every name changed, Then no older copy of a task that came is named (SCN-681, MG-11)', () => {
    const master: GivenFile = { projectUid: 'MASTER-M', tasks: { 1: 'M one', 2: 'M two' } }
    const file: GivenFile = { projectUid: null, tasks: { 1: 'E one', 2: 'E two', 3: 'E three' } }
    const renamed: GivenFile = { projectUid: null, tasks: { 1: 'F one', 2: 'F two', 3: 'F three' } }
    const lastSame: MergeMapping = { kind: 'eachCandidate', decisions: [{ incomingTaskUid: 3, mapping: 'same' }], rest: 'different' }
    expect(missingNamesAfterEach([master, file, renamed], format, [ALL_SAME, ALL_DIFFERENT, lastSame])).toEqual([[], [], []])
  })

  it('Given two files without a Project UID were merged, When the first comes again with a new task on a number of the second, Then only the task missing from the first is named', () => {
    const first = unidentified(MASTER_A)
    const second: GivenFile = { projectUid: null, tasks: { 4: 'D design', 5: 'D build' } }
    const again: GivenFile = { projectUid: null, tasks: { 1: 'A design', 2: 'A build', 4: 'A release' } }
    expect(missingNamesAfterEach([first, second, again], format)).toEqual([[], [], ['A test']])
  })

  it('Given a dropped task returns while another goes, When the file has no Project UID, Then the one that went is named', () => {
    const file: GivenFile = { projectUid: null, tasks: { 1: 'A design', 2: 'A build', 3: 'A test', 4: 'A release' } }
    expect(missingNamesAfterEach([file, without(file, 4), without(file, 3)], format)).toEqual([[], ['A release'], ['A test']])
  })

  it('Given the overwritten tasks came equally often from two imports, When the file has no Project UID, Then nothing is named', () => {
    const file = unidentified(MASTER_A)
    expect(missingNamesAfterEach([file, without(file, 2), without(file, 3)], format)).toEqual([[], ['A build'], []])
  })

  it('Given a new task takes a number of another file, When its previous version is known, Then the tasks missing since that version are named (CR-963)', () => {
    const second: GivenFile = { projectUid: null, tasks: { 4: 'D design', 5: 'D build' } }
    const again: GivenFile = { projectUid: null, tasks: { 1: 'A design', 4: 'A release' } }
    expect(missingNamesAfterEach([unidentified(MASTER_A), second, again], format)).toEqual([[], [], ['A build', 'A test']])
  })

  it('SCN-57 Given A was merged, When A comes again without one task, Then that task is named @UC-014.OK', () => {
    expect(missingNamesAfterEach([MASTER_A, without(MASTER_A, 2)], format)).toEqual([[], ['A build']])
  })
})

// Spec: MG-1, MG-11
describe.each(['mspdi', 'grsJson'] as const)('MG-1 -- a %s file whose Project UID is empty counts as a file without one', (format) => {
  const empty = (file: GivenFile): GivenFile => ({ ...file, projectUid: '' })

  it('names nothing of an unrelated file, and names the task missing from the same file', () => {
    expect(missingNamesAfterEach([empty(MASTER_A), empty(MASTER_B)], format)).toEqual([[], []])
    expect(missingNamesAfterEach([empty(MASTER_A), without(unidentified(MASTER_A), 3)], format)).toEqual([[], ['A test']])
  })

  it('SCN-680 Given one was merged, When another shares only a task number, Then its task is added without a review and the first stays @UC-014.OK', () => {
    const first = importDocument(requestOf(START, empty(MASTER_A), format, ALL_SAME))
    if (!first.ok) throw new Error('premise: the first merge is accepted')
    const other: GivenFile = { projectUid: '', tasks: { 1: 'C design' } }
    const second = importDocument(requestOf(first.document, other, format, null))
    if (!second.ok) throw new Error(`the merge asks or refuses: ${second.refusal.reason}`)
    const held = first.document.scheduleData.tasks ?? []
    expect(second.report.unidentifiedTaskCount).toBe(1)
    expect(second.document.scheduleData.tasks).toEqual([...held, expect.objectContaining({ name: 'C design', uid: second.report.addedTaskUids[0] })])
  })
})
