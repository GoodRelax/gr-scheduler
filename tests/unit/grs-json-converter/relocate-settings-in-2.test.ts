// File: relocate-settings-in-2.test: step JCS-4 of the GRS JSON Version Converter (JCR-54 to JCR-58, IMPS-2434, SCN-989 to SCN-993), from the spec.

import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Ajv2020 } from 'ajv/dist/2020.js'
import { afterEach, describe, expect, it } from 'vitest'

import grsDocumentSchema from '../../../docs/spec/_source/grs-document.schema.json'
import versionTable from '../../../tools/grs-json-converter/grs-json-versions.json'
// @ts-expect-error -- The version router is a JavaScript module without declarations.
import { checkVersionTable, convertBetween, detectVersion, newestIndex, targetIndexes } from '../../../tools/grs-json-converter/grs-json-versions.mjs'
import { isBeforeRelocation, relocateSettingsInSemver2 } from '../../../tools/grs-json-converter/relocate-settings-in-2.mjs'

type Obj = Record<string, any>

const VERSIONS = checkVersionTable(versionTable)
const NEWEST = newestIndex(VERSIONS)
const COMMAND = join(process.cwd(), 'tools', 'grs-json-converter', 'grs-json-convert.mjs')

const group = (id: string, extra: Obj = {}): Obj => ({ id, name: id, ...extra })
const child = (id: string, parent: string, extra: Obj = {}): Obj => group(id, { parentTaskGroupId: parent, ...extra })
const task = (uid: number, extra: Obj = {}): Obj => ({ uid, name: `t${uid}`, start: '2026-12-01T08:00:00', finish: '2026-12-04T17:00:00', ...extra })
const documentOf = (scheduleData: Obj, documentSettings: Obj = {}, version = '2.0.0'): Obj => ({ grsJsonVersion: version, scheduleData, documentSettings })

const relocated = (document: Obj): { doc: Obj; notes: string[] } => {
  const before = JSON.stringify(document)
  const result = relocateSettingsInSemver2(document)
  expect(JSON.stringify(document), 'JCR-54: the argument is not changed').toBe(before)
  if (!result.ok) throw new Error(`JCS-4 refuses: ${result.message}`)
  return { doc: result.doc as Obj, notes: result.notes }
}
const converted = (document: Obj): { doc: Obj; notes: string[] } => {
  const source = detectVersion(VERSIONS, document)
  if (source.kind !== 'version') throw new Error(`not a known version: ${source.kind}`)
  const result = convertBetween(VERSIONS, document, source.index, NEWEST)
  if (!result.ok) throw new Error(result.message)
  return { doc: result.doc as Obj, notes: result.notes }
}
const node = (id: string, ...children: Obj[]): Obj => (children.length === 0 ? { taskGroupId: id } : { taskGroupId: id, children })
const uidsOf = (doc: Obj): number[] => doc.scheduleData.tasks.map((one: Obj) => one.uid)

// Spec: SCN-989, SCN-991, SCN-993
describe('SCN-989 to SCN-993', () => {
  it.each(['1.1.0', '2.0.0'])('SCN-989: from %s the tree comes from parent ids and sibling numbers; taskGroups keeps its order', (version) => {
    const groups = [group('test', { siblingIndex: 1 }), group('design', { siblingIndex: 0 }), child('screen', 'design')]
    const { doc, notes } = converted(documentOf({ taskGroups: groups }, {}, version))
    expect(doc.scheduleData.taskGroupTree).toEqual([node('design', node('screen')), node('test')])
    expect(doc.scheduleData.taskGroups).toEqual([group('test'), group('design'), group('screen')])
    expect(doc.grsJsonVersion).toBe('2.0.0')
    expect(notes).toEqual([])
  })

  it.each(['1.1.0', '2.0.0'])('SCN-991: from %s showMode and minHeightPx move into one row, automatic is not written, no note', (version) => {
    const groups = [group('design', { showMode: 'hidden', minHeightPx: 80 }), group('test', { showMode: 'automatic' })]
    const { doc, notes } = converted(documentOf({ taskGroups: groups }, {}, version))
    expect(doc.documentSettings.taskGroupDisplaySettings).toEqual([{ taskGroupId: 'design', showMode: 'hidden', minHeightPx: 80 }])
    expect(doc.scheduleData.taskGroups).toEqual([group('design'), group('test')])
    expect(notes).toEqual([])
  })

  it('SCN-992: a parent id that is not in taskGroups refuses the conversion and names the child', () => {
    const result = convertBetween(VERSIONS, documentOf({ taskGroups: [child('screen', 'nowhere')] }), NEWEST, NEWEST)
    expect(result).toMatchObject({ ok: false, message: 'The parent of the task group screen does not exist.' })
    expect(result).not.toHaveProperty('doc')
  })

  it.each(['1.1.0', '2.0.0'])('SCN-993: from %s tasks are reordered, lose siblingIndex, and the delay settings move', (version) => {
    const tasks = [task(1, { siblingIndex: 1 }), task(2, { siblingIndex: 0 }), task(3, { parentTaskUid: 2 })]
    const settings = { delayDiagnosisSettings: { parentTaskProgressToleranceWorkingDays: 3 } }
    const { doc } = converted(documentOf({ tasks, taskGroups: [group('g')] }, settings, version))
    expect(uidsOf(doc)).toEqual([2, 3, 1])
    expect(doc.scheduleData.tasks.some((one: Obj) => 'siblingIndex' in one)).toBe(false)
    expect(doc.scheduleData.delayDiagnosisSettings).toEqual({ parentChildTaskProgressGapTolerance: { workingDays: 3, minutes: 0 } })
    expect(doc.documentSettings).not.toHaveProperty('delayDiagnosisSettings')
  })
})

// Spec: JCR-54, JCR-28
describe('JCR-54 the step', () => {
  const old = (version = '2.0.0'): Obj => documentOf({ taskGroups: [group('g')] }, {}, version)

  it.each(['2.0.0', '2.1.0'])('JCR-54: a %s file with taskGroups and no taskGroupTree is before relocation, targets itself and keeps its version', (version) => {
    const source = detectVersion(VERSIONS, old(version))
    expect(source).toMatchObject({ kind: 'version', index: NEWEST, value: version, isBeforeRelocation: true })
    expect(targetIndexes(VERSIONS, NEWEST, true)).toEqual([NEWEST])
    const { doc } = converted(old(version))
    expect(doc.grsJsonVersion).toBe(version)
    expect(doc.scheduleData.taskGroupTree).toEqual([node('g')])
  })

  it.each([
    ['a relocated document', documentOf({ taskGroupTree: [node('g')], taskGroups: [group('g')] })],
    ['a document without taskGroups', documentOf({ tasks: [] })],
    ['a 1.x document', old('1.1.0')],
  ])('JCR-54: %s is not flagged as before relocation', (_name, document) => {
    expect(detectVersion(VERSIONS, document)).not.toHaveProperty('isBeforeRelocation')
  })

  it('JCR-54: a converted document is the newest one with nothing to change', () => {
    const { doc } = converted(old())
    expect(detectVersion(VERSIONS, doc)).toMatchObject({ kind: 'version', index: NEWEST })
    expect(detectVersion(VERSIONS, doc)).not.toHaveProperty('isBeforeRelocation')
    expect(targetIndexes(VERSIONS, NEWEST)).toEqual([])
  })

  it('JCR-54: other keys keep name, value and order, importOrigin is untouched, taskGroupTree stands right before taskGroups, no note', () => {
    const grs = { taskGroupId: 'g', importOrigin: { sourceFile: 'a.xml', siblingIndex: 7, showMode: 'x' } }
    const groups = [{ id: 'g', siblingIndex: 0, name: 'g', minHeightPx: 30, style: { a: 1 }, showMode: 'shown', allowedEditorIds: ['u'] }]
    const input = {
      $schema: 'https://example.invalid/s.json',
      grsJsonVersion: '2.0.0',
      scheduleData: { project: { name: 'p' }, tasks: [{ uid: 1, siblingIndex: 0, name: 't', grs, '#future': 1 }], taskGroups: groups, resources: [{ uid: 2 }] },
      documentSettings: { a: 1, pinnedTaskGroupIds: ['g'], b: { minHeightPx: 'keep' } },
      extra: [1],
    }
    const { doc, notes } = relocated(input)
    expect(notes).toEqual([])
    expect(Object.keys(doc)).toEqual(Object.keys(input))
    expect([doc.$schema, doc.grsJsonVersion, doc.extra]).toEqual([input.$schema, '2.0.0', [1]])
    expect(Object.keys(doc.scheduleData)).toEqual(['project', 'tasks', 'taskGroupTree', 'taskGroups', 'resources'])
    expect([doc.scheduleData.project, doc.scheduleData.resources]).toEqual([{ name: 'p' }, [{ uid: 2 }]])
    expect(JSON.stringify(doc.scheduleData.tasks)).toBe(JSON.stringify([{ uid: 1, name: 't', grs, '#future': 1 }]))
    expect(JSON.stringify(doc.scheduleData.taskGroups)).toBe('[{"id":"g","name":"g","style":{"a":1},"allowedEditorIds":["u"]}]')
    expect(Object.keys(doc.documentSettings).filter((key) => key !== 'taskGroupDisplaySettings')).toEqual(['a', 'pinnedTaskGroupIds', 'b'])
    expect([doc.documentSettings.a, doc.documentSettings.pinnedTaskGroupIds, doc.documentSettings.b]).toEqual([1, ['g'], { minHeightPx: 'keep' }])
  })

  it('JCR-54: a taskGroupTree of null is a held key, so the file is not before relocation and its schedule data stays', () => {
    const input = documentOf({ tasks: [task(1, { siblingIndex: 0 })], taskGroupTree: null, taskGroups: [group('g', { siblingIndex: 0, showMode: 'hidden' })] })
    expect(isBeforeRelocation(input)).toBe(false)
    expect(detectVersion(VERSIONS, input)).not.toHaveProperty('isBeforeRelocation')
    expect(relocated(input).doc.scheduleData).toStrictEqual(input.scheduleData)
  })

  it('JCR-54: old keys whose value is null are treated as missing', () => {
    const groups = [group('a', { parentTaskGroupId: null, siblingIndex: null, minHeightPx: null, showMode: null }), group('b', { siblingIndex: 5 })]
    const tasks = [task(1, { siblingIndex: null }), task(2, { siblingIndex: 5 })]
    const { doc, notes } = relocated(documentOf({ tasks, taskGroups: groups }, { delayDiagnosisSettings: null, pinnedTaskGroupIds: null }))
    expect(doc.scheduleData.taskGroupTree).toEqual([node('b'), node('a')])
    expect(doc.scheduleData.taskGroups).toEqual([group('a'), group('b')])
    expect(uidsOf(doc)).toEqual([2, 1])
    expect(doc.scheduleData).not.toHaveProperty('delayDiagnosisSettings')
    expect(doc.documentSettings).not.toHaveProperty('taskGroupDisplaySettings')
    expect(notes).toEqual([])
  })

  it('JCR-54: lastMspdiImport is dropped by this step with one note', () => {
    const { doc, notes } = converted(documentOf({ lastMspdiImport: { a: 1 }, taskGroups: [group('g')] }))
    expect(doc.scheduleData).not.toHaveProperty('lastMspdiImport')
    expect(notes).toEqual(['DATA LOSS: The converter dropped ScheduleData.lastMspdiImport'])
  })
})

// Spec: JCR-55
describe('JCR-55 the tree of task groups', () => {
  it('JCR-55: siblings go by siblingIndex, equal numbers in array order, missing numbers last in array order, at every level', () => {
    const groups = [
      group('n1'), child('c-none', 'p'), group('two', { siblingIndex: 2 }), group('p', { siblingIndex: 1 }), group('same', { siblingIndex: 2 }),
      group('n2'), child('c-9', 'p', { siblingIndex: 9 }), child('c-0', 'p', { siblingIndex: 0 }), child('leaf', 'c-0'),
    ]
    const { doc } = relocated(documentOf({ taskGroups: groups }))
    expect(doc.scheduleData.taskGroupTree).toStrictEqual([
      node('p', node('c-0', node('leaf')), node('c-9'), node('c-none')), node('two'), node('same'), node('n1'), node('n2'),
    ])
    expect(doc.scheduleData.taskGroups).toEqual(groups.map((one) => group(one.id)))
  })

  it.each([[[]], [undefined]])('JCR-55: taskGroups %j writes no taskGroupTree', (taskGroups) => {
    const { doc } = relocated(documentOf(taskGroups === undefined ? { tasks: [] } : { tasks: [], taskGroups }))
    expect(doc.scheduleData).not.toHaveProperty('taskGroupTree')
  })

  const chain = (length: number): Obj[] => Array.from({ length }, (_, i) => (i === 0 ? group('g1') : child(`g${i + 1}`, `g${i}`)))

  it('JCR-55: five levels are accepted', () => {
    const { doc } = relocated(documentOf({ taskGroups: chain(5).reverse() }))
    expect(doc.scheduleData.taskGroupTree).toEqual([node('g1', node('g2', node('g3', node('g4', node('g5')))))])
  })

  const same = (id: string): string => `Two task groups have the same id: ${id}.`
  const orphan = (id: string): string => `The parent of the task group ${id} does not exist.`
  const loop = (id: string): string => `The parents of the task group ${id} lead back to the task group ${id}.`
  const deep = (id: string): string => `The task group ${id} is deeper than level 5.`
  const cycle = [child('x', 'y'), child('y', 'x')]

  it.each<[string, Obj[], string]>([
    ['a duplicate id', [group('a'), group('b'), group('a')], same('a')],
    ['a missing parent', [group('a'), child('b', 'gone'), child('c', 'gone2')], orphan('b')],
    ['a cycle, naming the first group inside it', [child('tail', 'x'), ...cycle], loop('x')],
    ['a group that is its own parent', [group('a'), child('s', 's')], loop('s')],
    ['a sixth level', chain(6).reverse(), deep('g6')],
    ['duplicate before missing parent', [child('b', 'gone'), group('a'), group('a')], same('a')],
    ['missing parent before cycle', [...cycle, child('b', 'gone')], orphan('b')],
    ['cycle before depth', [...chain(6), ...cycle], loop('x')],
    ['missing parent before depth', [...chain(6), child('b', 'gone')], orphan('b')],
  ])('JCR-55: refuses %s with its sentence', (_name, taskGroups, message) => {
    const input = documentOf({ taskGroups })
    const before = JSON.stringify(input)
    const result = relocateSettingsInSemver2(input)
    expect(result).toMatchObject({ ok: false, message })
    expect(result).not.toHaveProperty('doc')
    expect(JSON.stringify(input)).toBe(before)
  })
})

// Spec: JCR-56
describe('JCR-56 the order of tasks', () => {
  it('JCR-56: a pre-order walk; equal numbers keep the array order, missing numbers come last', () => {
    const tasks = [
      task(1), task(2, { parentTaskUid: 4 }), task(3, { siblingIndex: 2 }), task(4, { siblingIndex: 1 }), task(5, { siblingIndex: 2 }),
      task(6), task(7, { parentTaskUid: 4, siblingIndex: 0 }), task(8, { parentTaskUid: 7 }),
    ]
    const { doc, notes } = relocated(documentOf({ tasks, taskGroups: [group('g')] }))
    expect(uidsOf(doc)).toEqual([4, 7, 8, 2, 3, 5, 1, 6])
    const withoutNumber = tasks.map(({ siblingIndex: _dropped, ...rest }) => rest)
    expect(doc.scheduleData.tasks).toEqual([3, 6, 7, 1, 2, 4, 0, 5].map((at) => withoutNumber[at]))
    expect(notes).toEqual([])
  })

  it('JCR-56: a task whose parentTaskUid names no task stands among the top-level tasks by siblingIndex, children after it', () => {
    const tasks = [
      task(1, { siblingIndex: 2 }), task(2, { parentTaskUid: 99, siblingIndex: 1 }), task(3, { parentTaskUid: 2 }),
      task(4, { siblingIndex: 0 }), task(5, { parentTaskUid: 98 }), task(6), task(7, { parentTaskUid: 97, siblingIndex: 2 }),
    ]
    const { doc, notes } = relocated(documentOf({ tasks, taskGroups: [group('g')] }))
    expect(uidsOf(doc)).toEqual([4, 2, 3, 1, 7, 5, 6])
    expect(doc.scheduleData.tasks.map((one: Obj) => one.parentTaskUid)).toEqual([undefined, 99, 2, undefined, 97, 98, undefined])
    expect(notes).toEqual([])
  })

  it('JCR-56: tasks on a ring and their descendants go to the end in the original order with parentTaskUid kept', () => {
    const tasks = [
      task(1, { parentTaskUid: 2, siblingIndex: 5 }), task(2, { parentTaskUid: 1, siblingIndex: 0 }),
      task(3, { parentTaskUid: 1, siblingIndex: 0 }), task(4, { siblingIndex: 1 }), task(5, { parentTaskUid: 5 }),
      task(6, { parentTaskUid: 99, siblingIndex: 0 }), task(7, { parentTaskUid: 6 }),
    ]
    const { doc } = relocated(documentOf({ tasks, taskGroups: [group('g')] }))
    expect(uidsOf(doc)).toEqual([6, 7, 4, 1, 2, 3, 5])
    expect(doc.scheduleData.tasks.map((one: Obj) => one.parentTaskUid)).toEqual([99, 6, undefined, 2, 1, 1, 5])
  })

  it('JCR-56: a very deep chain of tasks listed bottom up is reordered', () => {
    const tasks = Array.from({ length: 20_000 }, (_, i) => task(i + 1, i === 0 ? {} : { parentTaskUid: i })).reverse()
    const { doc } = relocated(documentOf({ tasks, taskGroups: [group('g')] }))
    expect(uidsOf(doc)).toEqual(Array.from({ length: 20_000 }, (_, i) => i + 1))
  })

  const badSibling = (subject: string): string => `DATA LOSS: The converter dropped siblingIndex of ${subject}, because the value was not valid`

  it.each<[unknown]>([['0'], [-1], [1.5], [true]])('JCR-55: a siblingIndex of %j on a task group counts as none and gives one note', (value) => {
    const groups = [group('bad', { siblingIndex: value }), group('none'), group('one', { siblingIndex: 1 })]
    const { doc, notes } = relocated(documentOf({ taskGroups: groups }))
    expect(doc.scheduleData.taskGroupTree).toEqual([node('one'), node('bad'), node('none')])
    expect(doc.scheduleData.taskGroups).toEqual([group('bad'), group('none'), group('one')])
    expect(notes).toEqual([badSibling('the task group bad')])
  })

  it.each<[unknown]>([['0'], [-1], [1.5], [true]])('JCR-56: a siblingIndex of %j on a task counts as none and gives one note', (value) => {
    const tasks = [task(1, { siblingIndex: value }), task(2), task(3, { siblingIndex: 1 })]
    const { doc, notes } = relocated(documentOf({ tasks, taskGroups: [group('g')] }))
    expect(uidsOf(doc)).toEqual([3, 1, 2])
    expect(doc.scheduleData.tasks.some((one: Obj) => 'siblingIndex' in one)).toBe(false)
    expect(notes).toEqual([badSibling('the task 1')])
  })

  it('JCR-56: notes of task groups come first in tree order, then notes of tasks in their new order, ring tasks included', () => {
    const groups = [
      group('x', { siblingIndex: '0' }), child('kid', 'y', { siblingIndex: 1.5 }), group('y', { siblingIndex: 0 }),
      group('z', { siblingIndex: -1 }), group('n', { siblingIndex: null }),
    ]
    const tasks = [
      task(1, { siblingIndex: true }), task(2, { siblingIndex: 0 }), task(3, { parentTaskUid: 2, siblingIndex: -1 }),
      task(4, { parentTaskUid: 5, siblingIndex: '0' }), task(5, { parentTaskUid: 4, siblingIndex: 0 }), task(6, { siblingIndex: 1 }),
      task(7, { siblingIndex: null }),
    ]
    const { doc, notes } = relocated(documentOf({ tasks, taskGroups: groups }))
    expect(uidsOf(doc)).toEqual([2, 3, 6, 1, 7, 4, 5])
    expect(notes).toEqual([
      badSibling('the task group kid'), badSibling('the task group x'), badSibling('the task group z'),
      badSibling('the task 3'), badSibling('the task 1'), badSibling('the task 4'),
    ])
  })
})

// Spec: JCR-57
describe('JCR-57 row display and pins', () => {
  const droppedNote = (key: string, id: string): string => `DATA LOSS: The converter dropped ${key} of the task group ${id}, because the value was not valid`

  it('JCR-57: rows follow the tree from the top and only groups with a value get one', () => {
    const groups = [
      group('last', { siblingIndex: 2, showMode: 'shown' }), child('kid', 'first', { minHeightPx: 1 }), group('none', { siblingIndex: 1 }),
      group('first', { siblingIndex: 0, showMode: 'hiddenUntilZoomIn' }),
    ]
    const { doc, notes } = relocated(documentOf({ taskGroups: groups }))
    expect(doc.documentSettings.taskGroupDisplaySettings).toEqual([
      { taskGroupId: 'first', showMode: 'hiddenUntilZoomIn' }, { taskGroupId: 'kid', minHeightPx: 1 }, { taskGroupId: 'last', showMode: 'shown' },
    ])
    expect(notes).toEqual([])
  })

  it.each<[string, unknown]>([
    ['minHeightPx', 0], ['minHeightPx', -4], ['minHeightPx', 1.5], ['minHeightPx', '80'], ['showMode', 'visible'], ['showMode', 3],
  ])('JCR-57: an invalid %s (%j) is dropped with the note and leaves no row', (key, value) => {
    const { doc, notes } = relocated(documentOf({ taskGroups: [group('g', { [key]: value })] }))
    expect(doc.scheduleData.taskGroups).toEqual([group('g')])
    expect(doc.documentSettings).not.toHaveProperty('taskGroupDisplaySettings')
    expect(notes).toEqual([droppedNote(key, 'g')])
  })

  it('JCR-57: one note per invalid value, and a valid value beside an invalid one still moves', () => {
    const groups = [group('a', { showMode: 'x', minHeightPx: 0 }), group('b', { showMode: 'hidden', minHeightPx: 0 })]
    const { doc, notes } = relocated(documentOf({ taskGroups: groups }))
    expect(doc.documentSettings.taskGroupDisplaySettings).toEqual([{ taskGroupId: 'b', showMode: 'hidden' }])
    expect([...notes].sort()).toEqual([droppedNote('minHeightPx', 'a'), droppedNote('minHeightPx', 'b'), droppedNote('showMode', 'a')])
  })

  it('JCR-57: only automatic or no values at all writes no taskGroupDisplaySettings', () => {
    const { doc, notes } = relocated(documentOf({ taskGroups: [group('a', { showMode: 'automatic' }), group('b')] }))
    expect(doc.documentSettings).not.toHaveProperty('taskGroupDisplaySettings')
    expect(doc.scheduleData.taskGroups).toEqual([group('a'), group('b')])
    expect(notes).toEqual([])
  })

  it('JCR-57: a repeated pinned id is removed from its second occurrence and the order stays', () => {
    const { doc, notes } = relocated(documentOf({ taskGroups: [group('a'), group('b'), group('c')] }, { pinnedTaskGroupIds: ['b', 'a', 'b', 'c', 'a'] }))
    expect(doc.documentSettings.pinnedTaskGroupIds).toEqual(['b', 'a', 'c'])
    expect(notes).toEqual([])
  })

  it.each<[string, Obj[], Obj[]]>([
    ['adds only the groups without a held row, after the held rows', [group('a', { showMode: 'shown' }), group('b', { minHeightPx: 40 }), group('c', { showMode: 'hidden' })],
      [{ taskGroupId: 'b', showMode: 'hidden' }, { taskGroupId: 'a', showMode: 'hidden' }, { taskGroupId: 'c', showMode: 'hidden' }]],
    ['keeps the held rows unchanged with nothing to add', [group('a'), group('b', { minHeightPx: 40 }), group('c', { showMode: 'automatic' })],
      [{ taskGroupId: 'b', showMode: 'hidden' }, { taskGroupId: 'a', showMode: 'hidden' }]],
  ])('JCR-57: %s', (_name, taskGroups, expected) => {
    const held = [{ taskGroupId: 'b', showMode: 'hidden' }, { taskGroupId: 'a', showMode: 'hidden' }]
    const { doc, notes } = relocated(documentOf({ taskGroups }, { taskGroupDisplaySettings: held }))
    expect(doc.documentSettings.taskGroupDisplaySettings).toStrictEqual(expected)
    expect(doc.scheduleData.taskGroups).toEqual([group('a'), group('b'), group('c')])
    expect(notes).toEqual([])
  })

  it.each<[unknown]>([[null], [{}], ['rows'], [5]])('JCR-57: a held taskGroupDisplaySettings of %j is replaced by the moved rows', (held) => {
    const { doc } = relocated(documentOf({ taskGroups: [group('a', { showMode: 'hidden' })] }, { taskGroupDisplaySettings: held }))
    expect(doc.documentSettings.taskGroupDisplaySettings).toEqual([{ taskGroupId: 'a', showMode: 'hidden' }])
  })
})

// Spec: JCR-58
describe('JCR-58 delay diagnosis settings', () => {
  const key = 'parentTaskProgressToleranceWorkingDays'
  const newKey = 'parentChildTaskProgressGapTolerance'
  const moved = (settings: Obj, scheduleExtra: Obj = {}): Obj => {
    const { doc, notes } = relocated(documentOf({ ...scheduleExtra, taskGroups: [group('g')] }, { delayDiagnosisSettings: settings }))
    expect(doc.documentSettings).not.toHaveProperty('delayDiagnosisSettings')
    expect(notes).toEqual([])
    return doc.scheduleData
  }

  it.each([[0, 0], [1, 1], [7, 7], [-1, 0], [-30, 0]])('JCR-58: a tolerance of %d is written as %d working days and 0 minutes with the other values', (value, written) => {
    expect(moved({ [key]: value, other: 'x' }).delayDiagnosisSettings).toStrictEqual({ [newKey]: { workingDays: written, minutes: 0 }, other: 'x' })
  })

  it.each<[Obj]>([[{ [key]: 1.5 }], [{ [key]: -1.5 }], [{ [key]: '3' }], [{ [key]: null }], [{}], [{ other: 'x' }]])(
    'JCR-58: %j writes no scheduleData.delayDiagnosisSettings',
    (settings) => {
      expect(moved(settings)).not.toHaveProperty('delayDiagnosisSettings')
    },
  )

  it('JCR-58: a value already in scheduleData is kept and the documentSettings one is removed', () => {
    const schedule = moved({ [key]: 3 }, { delayDiagnosisSettings: { [newKey]: { workingDays: 5, minutes: 30 } } })
    expect(schedule.delayDiagnosisSettings).toEqual({ [newKey]: { workingDays: 5, minutes: 30 } })
  })
})

// Spec: JCR-54, JCR-55, SCN-990, SCN-992
describe('JCR-54 in the command', () => {
  const made: string[] = []
  afterEach(() => {
    for (const folder of made.splice(0)) rmSync(folder, { recursive: true, force: true })
  })
  const runWith = (document: Obj): { cwd: string; run: (folder: string, input: string) => { status: number | null; stdout: string } } => {
    const cwd = mkdtempSync(join(tmpdir(), 'grs-relocate-'))
    made.push(cwd)
    writeFileSync(join(cwd, 'plan.json'), JSON.stringify(document))
    const run = (folder: string, input: string) => {
      const done = spawnSync(process.execPath, [COMMAND, '--out', folder, input], { cwd, encoding: 'utf8', timeout: 60_000 })
      if (done.error) throw done.error
      return { status: done.status, stdout: done.stdout }
    }
    return { cwd, run }
  }

  it.each(['2.0.0', '2.1.0'])('SCN-990: a %s file of the old shape is converted, not skipped; its output run again is skipped', (version) => {
    const groups = [group('a', { siblingIndex: 1 }), group('b', { siblingIndex: 0 })]
    const { cwd, run } = runWith(documentOf({ taskGroups: groups }, {}, version))
    const first = run('out', 'plan.json')
    expect(first.status).toBe(0)
    expect(first.stdout).toMatch(/^converted +plan\.json -> .*plan\.2\.0\.0\.json \(0 notes\)/)
    const written = join(cwd, 'out', 'plan.2.0.0.json')
    const doc = JSON.parse(readFileSync(written, 'utf8'))
    expect(doc.grsJsonVersion).toBe(version)
    expect(doc.scheduleData.taskGroupTree).toEqual([node('b'), node('a')])
    const second = run('again', written)
    expect(second.status).toBe(0)
    expect(second.stdout).toMatch(/^skipped /)
    expect(second.stdout).toContain(`already ${version}`)
    expect(existsSync(join(cwd, 'again')) ? readdirSync(join(cwd, 'again')) : []).toEqual([])
  })

  it('SCN-992: the command fails with the id of the task group and writes no file', () => {
    const { cwd, run } = runWith(documentOf({ taskGroups: [child('screen', 'nowhere')] }))
    const done = run('out', 'plan.json')
    expect(done.status).toBe(1)
    expect(done.stdout).toContain('The parent of the task group screen does not exist.')
    expect(existsSync(join(cwd, 'out')) ? readdirSync(join(cwd, 'out')) : []).toEqual([])
  })
})

// Spec: IMPS-2434, JCR-54
describe('the converted document fits the published schema', () => {
  const fitsSchema = new Ajv2020({ allErrors: true, strict: false, logger: false }).compile(grsDocumentSchema)
  const idOf = (number: number): string => `00000000-0000-4000-8000-00000000000${number}`
  const grsOf = (number: number): Obj => ({
    style: { taskShape: 'rectangle', fill: { color: { type: 'theme' }, opacityPercent: 100 }, stroke: { color: { type: 'theme' }, opacityPercent: 100, widthPx: 1 } },
    taskGroupId: idOf(number),
  })
  const oldShape = (version: string): Obj => documentOf({
    scheduleDataTimeZone: { utcOffset: '+09:00' },
    highestIssuedUid: 3,
    project: { name: 'plan' },
    calendars: [{ uid: 1, name: 'Standard', isBaseCalendar: true }],
    tasks: [
      task(1, { siblingIndex: 1, grs: grsOf(3) }), task(2, { siblingIndex: 0, grs: grsOf(1) }),
      task(3, { parentTaskUid: 2, siblingIndex: 0, grs: grsOf(2) }),
    ],
    taskGroups: [
      group(idOf(1), { siblingIndex: 1, showMode: 'hidden', minHeightPx: 80 }), child(idOf(2), idOf(1), { siblingIndex: 0, showMode: 'automatic' }),
      group(idOf(3), { siblingIndex: 0, showMode: 'hiddenUntilZoomIn' }),
    ],
  }, {
    pinnedTaskGroupIds: [idOf(3), idOf(1), idOf(3)], taskPlacementDirection: 'topToBottom',
    delayDiagnosisSettings: { parentTaskProgressToleranceWorkingDays: -2 },
  }, version)

  it.each(['1.1.0', '2.0.0'])('IMPS-2434: a %s document with every key the step moves fits the schema, and the input does not', (version) => {
    const source = oldShape(version)
    expect(fitsSchema({ ...source, grsJsonVersion: '2.0.0' })).toBe(false)
    const { doc, notes } = converted(source)
    expect(fitsSchema(doc), JSON.stringify(fitsSchema.errors)).toBe(true)
    expect(notes).toEqual([])
    expect(Object.keys(doc.scheduleData)).toEqual(Object.keys(grsDocumentSchema.properties.scheduleData.properties).filter((key) => key in doc.scheduleData))
    expect(Object.keys(doc.documentSettings)).toEqual(Object.keys(grsDocumentSchema.properties.documentSettings.properties).filter((key) => key in doc.documentSettings))
  })

  it.each([
    'tests/fixtures/measuring-document.json', 'sample-schedule/Three-Year Product Plan.json', 'plan/gr-scheduler-plan.json',
    'tests/fixtures/alpha/sample-small-website-renewal.ja.json',
  ])('IMPS-2434: %s fits the schema when it is converted or already the newest', (path) => {
    const source = JSON.parse(readFileSync(join(process.cwd(), path), 'utf8'))
    const found = detectVersion(VERSIONS, source)
    const doc = found.index === NEWEST && found.isBeforeRelocation !== true ? source : converted(source).doc
    expect(fitsSchema(doc), JSON.stringify(fitsSchema.errors?.slice(0, 3))).toBe(true)
  })
})
