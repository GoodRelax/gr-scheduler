// File: cr-963-a-merge-again-finds-the-tasks-it-added-before.contract.test: DFC-4183, DFC-4184: a file merged again meets the tasks its last merge added, and every merged MSPDI brings task groups of its own (MG-1, MG-3, MG-18).

import { describe, expect, it } from 'vitest'

import { documentFromMspdi, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { SETTINGS_DEFAULTS, type DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import { importDocument, type ImportOutcome, type ImportRequest, type MergeMapping } from '../../src/use-case/import-document/import-document'
import { missingTaskNamesOf } from '../../src/use-case/merge-schedules/merge-schedules'
import { documentOf, GROUP_ID, taskOf } from './cr-606-stage'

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
}

interface GivenFile {
  readonly projectUid?: string
  readonly tasks: Readonly<Record<number, GivenTask>>
}

const SITE: GivenFile = {
  tasks: { 1: { name: 'Site' }, 2: { name: 'Site design', parent: 1 }, 3: { name: 'Site build', parent: 1 }, 4: { name: 'Site mail', parent: 1 } },
}
const WAREHOUSE: GivenFile = {
  tasks: { 1: { name: 'Warehouse' }, 2: { name: 'Shelf survey', parent: 1 }, 3: { name: 'Terminal choice', parent: 1 } },
}
const OWN: GivenFile = {
  tasks: {
    1: { name: 'Own plan' }, 2: { name: 'Own research' }, 3: { name: 'Own review' },
    4: { name: 'Own launch' }, 5: { name: 'Own report' },
  },
}

const LATER = '2027-01-15T17:00:00'

const withTasks = (file: GivenFile, tasks: Readonly<Record<number, GivenTask>>): GivenFile => ({ ...file, tasks: { ...file.tasks, ...tasks } })

const without = (file: GivenFile, ...uids: readonly number[]): GivenFile => ({
  ...file,
  tasks: Object.fromEntries(Object.entries(file.tasks).filter(([uid]) => !uids.includes(Number(uid)))),
})

const documentHolding = (file: GivenFile): Document => {
  const built = documentOf({
    tasks: Object.entries(file.tasks).map(([uid, { name, parent, finish }]) =>
      taskOf(Number(uid), {
        name, start: '2027-01-04T08:00:00', finish: finish ?? '2027-01-08T17:00:00',
        ...(parent === undefined ? {} : { parentTaskUid: parent }),
      })),
  })
  const project = { ...built.scheduleData.project, ...(file.projectUid === undefined ? {} : { uid: file.projectUid }) }
  return { ...built, scheduleData: { ...built.scheduleData, project } }
}

type Format = ImportRequest['format']

const readFrom = (file: GivenFile, format: Format, current: Document): Document => {
  if (format === 'grsJson') return documentHolding(file)
  const read = documentFromMspdi(mspdiFromDocument(documentHolding(file), LAST_SAVED_AT).text, current)
  if (!read.ok) throw new Error(`premise: the MSPDI decodes, was ${JSON.stringify(read).slice(0, 300)}`)
  return read.document
}

const ALL_SAME: MergeMapping = { kind: 'allSame' }
const ALL_DIFFERENT: MergeMapping = { kind: 'allDifferent' }

const sessionIdOf = (at: number): string => `${String(at).padStart(8, 'a')}-1111-4222-8333-444444444444`

const merge = (current: Document, file: GivenFile | Document, format: Format, mapping: MergeMapping | null): ImportOutcome =>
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

const accepted = (outcome: ImportOutcome): Extract<ImportOutcome, { readonly ok: true }> => {
  if (!outcome.ok) throw new Error(`premise: the merge is accepted, was ${JSON.stringify(outcome.refusal).slice(0, 300)}`)
  return outcome
}

const mergedInTurn = (start: Document, steps: readonly (readonly [GivenFile, MergeMapping])[], format: Format): Document =>
  steps.reduce((current, [file, mapping]) => accepted(merge(current, file, format, mapping)).document, start)

const pairsAskedOf = (current: Document, file: GivenFile | Document, format: Format): readonly (readonly [string | null, string | null])[] => {
  const outcome = merge(current, file, format, null)
  if (outcome.ok || outcome.refusal.reason !== 'mappingNotChosen') return []
  return outcome.refusal.candidates.map((one) => [one.incomingTaskName, one.currentTaskName] as const)
}

const tasksOf = (document: Document) => document.scheduleData.tasks ?? []
const namesOf = (document: Document): readonly (string | undefined)[] => tasksOf(document).map((task) => task.name)
const finishesOf = (document: Document, name: string): readonly unknown[] => tasksOf(document).filter((task) => task.name === name).map((task) => task.finish)
const OWN_NAMES = Object.values(OWN.tasks).map((task) => task.name)
const START = documentHolding(OWN)
const FORMATS = ['mspdi', 'grsJson'] as const

// Spec: MG-1, MG-3, IMPS-903, FR-022
describe.each(FORMATS)('DFC-4183 -- a %s file without a Project UID that comes again meets the tasks it added before', (format) => {
  const added = mergedInTurn(START, [[SITE, ALL_DIFFERENT]], format)

  it('SCN-690 Given its tasks were added as different, When the updated file comes again, Then each is asked against the task added before and no own task is overwritten @UC-014.OK', () => {
    const updated = withTasks(SITE, { 3: { name: 'Site build', parent: 1, finish: LATER } })
    expect(pairsAskedOf(added, updated, format)).toEqual([
      ['Site', 'Site'], ['Site design', 'Site design'], ['Site build', 'Site build'], ['Site mail', 'Site mail'],
    ])
    const { document } = accepted(merge(added, updated, format, ALL_SAME))
    expect(namesOf(document)).toEqual([...OWN_NAMES, 'Site', 'Site design', 'Site build', 'Site mail'])
    expect(finishesOf(document, 'Site build')).toEqual([LATER])
  })

  it('names the task that did not come again, and no own task', () => {
    const outcome = accepted(merge(added, without(SITE, 4), format, ALL_SAME))
    expect(missingTaskNamesOf(outcome.document, outcome.report)).toEqual(['Site mail'])
  })

  it('SCN-691 Given its tasks were added as different, When it comes again with a new task on the number of an own task, Then the new task is added and the own task stays @UC-014.OK', () => {
    const longer = withTasks(SITE, { 5: { name: 'Site opening', parent: 1 } })
    expect(pairsAskedOf(added, longer, format).map(([incoming]) => incoming)).not.toContain('Site opening')
    const { document, report } = accepted(merge(added, longer, format, ALL_SAME))
    expect(namesOf(document)).toEqual([...OWN_NAMES, 'Site', 'Site design', 'Site build', 'Site mail', 'Site opening'])
    expect(report.addedTaskUids).toHaveLength(1)
    const uids = tasksOf(document).map((task) => task.uid)
    expect(new Set(uids).size).toBe(uids.length)
  })

  it('SCN-692 Given two unrelated files without a Project UID were added, When each comes again, Then each meets its own tasks @UC-014.OK', () => {
    const both = mergedInTurn(START, [[SITE, ALL_DIFFERENT], [WAREHOUSE, ALL_DIFFERENT]], format)
    for (const file of [SITE, WAREHOUSE]) {
      expect(pairsAskedOf(both, file, format)).toEqual(Object.values(file.tasks).map(({ name }) => [name, name]))
    }
  })

  it('SCN-700 Given two unrelated files were added, When one comes again with a new task whose number and name the other holds, Then the new task is added and the other keeps its task @UC-014.OK', () => {
    const first: GivenFile = { tasks: { 1: { name: 'Site' }, 2: { name: 'Design' }, 3: { name: 'Test' } } }
    const second: GivenFile = { tasks: { 1: { name: 'Ware' }, 2: { name: 'Shelf' } } }
    const both = mergedInTurn(START, [[first, ALL_DIFFERENT], [second, ALL_DIFFERENT]], format)
    const longer = withTasks(second, { 3: { name: 'Test', finish: LATER } })
    expect(pairsAskedOf(both, longer, format)).toEqual([['Ware', 'Ware'], ['Shelf', 'Shelf']])
    const { document } = accepted(merge(both, longer, format, ALL_SAME))
    expect(finishesOf(document, 'Test')).toEqual(['2027-01-08T17:00:00', LATER])
  })

  it('meets the task a shorter file had left behind when that task returns', () => {
    const shorter = mergedInTurn(added, [[without(SITE, 4), ALL_SAME]], format)
    const { document } = accepted(merge(shorter, SITE, format, ALL_SAME))
    expect(namesOf(document).filter((name) => name === 'Site mail')).toHaveLength(1)
  })

  it('meets the copies of the last merge when the same file was added twice', () => {
    const twice = mergedInTurn(added, [[SITE, ALL_DIFFERENT]], format)
    const outcome = merge(twice, SITE, format, null)
    if (outcome.ok || outcome.refusal.reason !== 'mappingNotChosen') throw new Error('premise: the merge asks')
    const lastCount = twice.scheduleData.documentMergeCount
    const countOf = (uid: number) => tasksOf(twice).find((task) => task.uid === uid)?.grs.importOrigin?.documentMergeCountWhenLastIncluded
    expect(outcome.refusal.candidates.map((one) => countOf(one.currentTaskUid))).toEqual([lastCount, lastCount, lastCount, lastCount])
  })

  it('SCN-693 Given the open document holds added tasks, When its own copy comes back, Then every task meets the task of its own number @UC-014.OK', () => {
    const copy = format === 'mspdi'
      ? readFrom({ tasks: Object.fromEntries(tasksOf(added).map((task) => [task.uid, { name: task.name ?? '' }])) }, format, added)
      : structuredClone(added)
    expect(pairsAskedOf(added, copy, format)).toEqual(namesOf(added).map((name) => [name, name]))
  })

  it('SCN-694 Given a file was added, When an unrelated file without a Project UID comes, Then the tasks are asked by their numbers @UC-014.OK', () => {
    expect(pairsAskedOf(added, WAREHOUSE, format)).toEqual([
      ['Warehouse', 'Own plan'], ['Shelf survey', 'Own research'], ['Terminal choice', 'Own review'],
    ])
  })
})

const groupsOf = (document: Document) => document.scheduleData.taskGroups ?? []

const groupNamesOfTasks = (document: Document): Readonly<Record<string, string | undefined>> =>
  Object.fromEntries(tasksOf(document).filter((task) => task.grs.taskGroupId !== GROUP_ID).map((task) =>
    [task.name ?? '', groupsOf(document).find((group) => group.id === task.grs.taskGroupId)?.name]))

const SITE_IDENTIFIED: GivenFile = { ...SITE, projectUid: 'SITE-01' }
const WAREHOUSE_IDENTIFIED: GivenFile = { ...WAREHOUSE, projectUid: 'WAREHOUSE-01' }

// Spec: MG-18, FR-058
describe.each([
  ['with a Project UID', SITE_IDENTIFIED, WAREHOUSE_IDENTIFIED],
  ['without a Project UID', SITE, WAREHOUSE],
] as const)('DFC-4184 -- each merged MSPDI %s brings task groups of its own', (_what, site, warehouse) => {
  const both = mergedInTurn(START, [[site, ALL_DIFFERENT], [warehouse, ALL_DIFFERENT]], 'mspdi')

  it('SCN-695 Given one MSPDI was added, When another project is added, Then its tasks lie in a task group of their own @UC-014.OK', () => {
    expect(groupsOf(both).filter((group) => group.id !== GROUP_ID).map((group) => group.name)).toEqual(['Site', 'Warehouse'])
    expect(groupNamesOfTasks(both)).toEqual({
      'Site': 'Site', 'Site design': 'Site', 'Site build': 'Site', 'Site mail': 'Site',
      'Warehouse': 'Warehouse', 'Shelf survey': 'Warehouse', 'Terminal choice': 'Warehouse',
    })
  })

  it('gives every task group an id of its own in the GRS JSON form', () => {
    const ids = groupsOf(both).map((group) => group.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids.filter((one) => one !== GROUP_ID)) {
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    }
  })

  it('names the task as the document holds it as the representative of the task group', () => {
    const uidOf = (name: string) => tasksOf(both).find((task) => task.name === name)?.uid
    expect(groupsOf(both).filter((group) => group.id !== GROUP_ID).map((group) => group.representativeTaskUid)).toEqual([uidOf('Site'), uidOf('Warehouse')])
  })

  it('SCN-696 Given two projects were added, When each comes again with a new task, Then no task group is added and the new task joins its project @UC-014.OK', () => {
    const again = mergedInTurn(both, [
      [withTasks(site, { 9: { name: 'Site opening', parent: 1 } }), ALL_SAME],
      [withTasks(warehouse, { 10: { name: 'Go live', parent: 1 } }), ALL_SAME],
    ], 'mspdi')
    expect(groupsOf(again)).toEqual(groupsOf(both))
    expect(groupNamesOfTasks(again)).toMatchObject({ 'Site opening': 'Site', 'Go live': 'Warehouse' })
  })

  it('makes a task group under the held one when a task gains tasks below it', () => {
    const deeper = mergedInTurn(both, [[withTasks(warehouse, { 9: { name: 'Shelf count', parent: 2 } }), ALL_SAME]], 'mspdi')
    const held = groupsOf(both).find((group) => group.name === 'Warehouse')
    expect(groupsOf(deeper).slice(groupsOf(both).length)).toMatchObject([{ name: 'Shelf survey', parentTaskGroupId: held?.id }])
    expect(groupNamesOfTasks(deeper)).toMatchObject({ 'Shelf count': 'Shelf survey', 'Shelf survey': 'Warehouse' })
  })

  it('keeps the tasks where the author moved them, and adds no empty task group', () => {
    const scheduleData = {
      ...both.scheduleData,
      tasks: tasksOf(both).map((task) => ({ ...task, grs: { ...task.grs, taskGroupId: GROUP_ID } })),
      taskGroups: groupsOf(both).filter((group) => group.id === GROUP_ID),
    }
    const again = mergedInTurn({ ...both, scheduleData }, [[site, ALL_SAME]], 'mspdi')
    expect(groupsOf(again).map((group) => group.id)).toEqual([GROUP_ID])
  })
})

// Spec: MG-18
describe('DFC-4184 -- a document saved before the fix', () => {
  it('finds the task group by the id an earlier GRS gave it, though its representative names another task', () => {
    const added = mergedInTurn(START, [[SITE, ALL_DIFFERENT]], 'mspdi')
    const taskGroups = groupsOf(added).map((group) => (group.id === GROUP_ID ? group : { ...group, representativeTaskUid: 1 }))
    const saved: Document = { ...added, scheduleData: { ...added.scheduleData, taskGroups } }
    const again = mergedInTurn(saved, [[withTasks(SITE, { 9: { name: 'Site opening', parent: 1 } }), ALL_SAME]], 'mspdi')
    expect(groupsOf(again)).toEqual(taskGroups)
    expect(groupNamesOfTasks(again)).toMatchObject({ 'Site opening': 'Site' })
  })

  it('gives the representative of a GRS JSON task group the number its task takes', () => {
    const file = documentHolding(SITE)
    const taskGroups = [{ id: 'other', name: 'Site', representativeTaskUid: 1 }]
    const tasks = tasksOf(file).map((task) => ({ ...task, grs: { ...task.grs, taskGroupId: 'other' } }))
    const { document } = accepted(merge(START, { ...file, scheduleData: { ...file.scheduleData, tasks, taskGroups } }, 'grsJson', ALL_DIFFERENT))
    const site = tasksOf(document).find((task) => task.name === 'Site')
    expect(groupsOf(document).find((group) => group.id === 'other')?.representativeTaskUid).toBe(site?.uid)
  })
})
