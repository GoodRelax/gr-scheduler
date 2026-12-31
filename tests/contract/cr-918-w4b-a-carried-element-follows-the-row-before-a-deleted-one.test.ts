// File: cr-918-w4b-a-carried-element-follows-the-row-before-a-deleted-one.test: CR-918 wave W4b (SCN-175, SCN-177 to SCN-180, SCN-182): a carried element's position key moves to the nearest row before a deleted one (CD-7, JDG-3613).

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import { MSPDI_NAMESPACE, documentFromMspdi, mspdiFromDocument } from '../../src/adapter/document-codec/mspdi-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { emptyHistory, NOT_STORED_LIMITS } from '../../src/entity/document-model/edit-history/edit-history'
import {
  applyDocumentChange,
  type ChangeStep,
  type DocumentCommand,
  type HeldDocument,
} from '../../src/use-case/apply-document-change/apply-document-change'
import {
  editDocument,
  NOT_STORED_ZOOM_BOUNDS,
  type SettingsLimits,
  withTaskSubtreesDropped,
} from '../../src/use-case/edit-document/edit-document'
import { undoEdit } from '../../src/use-case/undo-edit/undo-edit'
import { validateImportedDocument } from '../../src/use-case/validate-imported-document/validate-imported-document'
import { specTable } from './spec-table'

const CD_7 = (specTable('T-050').rows.find((row) => row.id === 'CD-7')?.cells ?? []).join(' ')

const CD_7_REWRITES =
  '`Task`・`Resource`・`Assignment`・`Calendar` を消すとき、`GRS` は、同じ命令の中で、消す実体の `uid` を持つ位置のキーを、MSPDI に書く順で消す実体より前にあって消えずに残る実体のうち、いちばん近い実体の `uid` に書き換えること。'
const CD_7_WRITE_ORDER = [
  '`GRS` は、MSPDI に書く順を、`Task` ではタスクの木の順（',
  '）とし、`Resource`・`Assignment`・`Calendar` では配列（`resources`・`assignments`・`calendars`）の順とすること',
]
const CD_7_NONE_BEFORE =
  '前に残る実体が無いとき、`GRS` は、消す実体の `uid` を持っていた持ち越しの要素から、位置のキーを消すこと —— 位置のキーの無い要素は、一覧の先頭に来る'
const CD_7_SAME_ROW =
  'キーを書き換えた結果、2 つ以上の持ち越しの要素が同じ実体を指すとき、`GRS` は、それらの要素を、書き換える前に MSPDI に書いた順のまま並べること'
const CD_7_MOVED = '⭐ 指す先の実体を動かしたとき、`GRS` は、位置のキーを書き換えないこと'

const TEMPLATE_READ = documentFromJson(
  readFileSync(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
)
if (!TEMPLATE_READ.ok) throw new Error('the bundled template is not a GRS JSON document')
const TEMPLATE = TEMPLATE_READ.document

const LIMITS: SettingsLimits = {
  zoomMin: NOT_STORED_ZOOM_BOUNDS['S-97'],
  zoomMax: NOT_STORED_ZOOM_BOUNDS['S-98'],
  taskGroupLanesWidthWithoutTaskGroupPanel: 982,
}
const DEFAULT_NAME = 'fixture default task group name'
const LAST_SAVED_AT = '2026-12-25T09:00:00'

const REQUIREMENTS_UID = 1
const BASIC_DESIGN_UID = 2
const DETAILED_DESIGN_UID = 3
const PERSON_UID = 1
const SATO_UID = 2
const A1_UID = 4
const A2_UID = 5
const A3_UID = 7

const WEEK_DAYS = [1, 2, 3, 4, 5, 6, 7]
  .map((dayType) => `<WeekDay><DayType>${dayType}</DayType><DayWorking>${dayType === 1 || dayType === 7 ? 0 : 1}</DayWorking></WeekDay>`)
  .join('')
const CALENDAR_XML = `<Calendar><UID>1</UID><Name>Standard</Name><IsBaseCalendar>1</IsBaseCalendar><BaseCalendarUID>-1</BaseCalendarUID><WeekDays>${WEEK_DAYS}</WeekDays></Calendar>`

const taskXml = (uid: number, name: string, week: number): string =>
  `<Task><UID>${uid}</UID><ID>${uid}</ID><Name>${name}</Name><OutlineNumber>${uid}</OutlineNumber><OutlineLevel>1</OutlineLevel>` +
  `<Start>2027-01-${String(4 + 7 * week).padStart(2, '0')}T08:00:00</Start><Finish>2027-01-${String(8 + 7 * week).padStart(2, '0')}T17:00:00</Finish>` +
  '<Milestone>0</Milestone><Summary>0</Summary></Task>'
const resourceXml = (uid: number, name: string): string => `<Resource><UID>${uid}</UID><ID>${uid}</ID><Name>${name}</Name><Type>1</Type></Resource>`
const assignmentXml = (uid: number, taskUid: number, resourceUid: number): string =>
  `<Assignment><UID>${uid}</UID><TaskUID>${taskUid}</TaskUID><ResourceUID>${resourceUid}</ResourceUID><Units>1</Units></Assignment>`

// Why: a null row is the element GRS makes no row of and carries in its place (DF-3); E is the null task.
const CARRIED_TASK_XML = '<Task><UID>9</UID><IsNull>1</IsNull></Task>'
const CARRIED_RESOURCE_XML = '<Resource><UID>8</UID><IsNull>1</IsNull></Resource>'
// Why: F, an assignment whose ResourceUID no resource can hold, is carried whole (MR-4) and written back; EX-41 leaves -65535 out.
const CARRIED_ASSIGNMENT_XML = assignmentXml(6, DETAILED_DESIGN_UID, -1)

const ASSIGNMENTS_XML =
  assignmentXml(A1_UID, REQUIREMENTS_UID, PERSON_UID) +
  assignmentXml(A2_UID, BASIC_DESIGN_UID, SATO_UID) +
  CARRIED_ASSIGNMENT_XML +
  assignmentXml(A3_UID, DETAILED_DESIGN_UID, PERSON_UID)

interface Places {
  readonly carriedTaskAfter: number | null
}

// Why: the three tasks in uid order; E stands right after the task named, or first when none is named.
function masterXml(places: Places = { carriedTaskAfter: BASIC_DESIGN_UID }): string {
  const tasks = [
    taskXml(REQUIREMENTS_UID, '要件', 0),
    taskXml(BASIC_DESIGN_UID, '基本設計', 1),
    taskXml(DETAILED_DESIGN_UID, '詳細設計', 2),
  ]
  const at = places.carriedTaskAfter === null ? 0 : places.carriedTaskAfter
  tasks.splice(at, 0, CARRIED_TASK_XML)
  return `<?xml version="1.0" encoding="UTF-8"?>
<Project xmlns="${MSPDI_NAMESPACE}"><SaveVersion>12</SaveVersion><Name>master</Name><CalendarUID>1</CalendarUID>
<Calendars>${CALENDAR_XML}</Calendars>
<Tasks>${tasks.join('')}</Tasks>
<Resources>${resourceXml(PERSON_UID, 'Person')}${resourceXml(SATO_UID, 'Sato')}${CARRIED_RESOURCE_XML}</Resources>
<Assignments>${ASSIGNMENTS_XML}</Assignments>
</Project>
`
}

function imported(text: string = masterXml()): Document {
  const read = documentFromMspdi(text, TEMPLATE)
  if (!read.ok) throw new Error(`master.xml was refused: ${JSON.stringify(read.faults)}`)
  return read.document
}

function edited(document: Document, ...commands: readonly DocumentCommand[]): Document {
  let held = document
  for (const command of commands) {
    const result = editDocument(held, command, LIMITS, DEFAULT_NAME)
    if (!result.ok) throw new Error(`${command.type} was refused: ${JSON.stringify(result.refusals)}`)
    held = result.document
  }
  return held
}

const keyOf = (document: Document, list: 'passthroughTasks' | 'passthroughResources' | 'passthroughAssignments'): unknown => {
  const key = { passthroughTasks: 'precedingTaskUid', passthroughResources: 'precedingResourceUid', passthroughAssignments: 'precedingAssignmentUid' }[list]
  const element = (document.scheduleData[list] ?? [])[0] as Readonly<Record<string, unknown>> | undefined
  if (element === undefined) throw new Error(`${list} holds no carried element`)
  return Object.hasOwn(element, key) ? element[key] : 'no key'
}

const taskOrderIn = (text: string): readonly string[] =>
  [...(/<Tasks>([\s\S]*?)<\/Tasks>/.exec(text)?.[1] ?? '').matchAll(/<Task>\s*<UID>(\d+)<\/UID>/g)].map((found) => found[1] ?? '')

const exported = (document: Document) => mspdiFromDocument(document, LAST_SAVED_AT)

const taskGroupIdOf = (document: Document, uid: number): string =>
  document.scheduleData.tasks?.find((task) => task.uid === uid)?.grs.taskGroupId ?? ''


const assignmentOrderIn = (text: string): readonly string[] =>
  [...(/<Assignments>([\s\S]*?)<\/Assignments>/.exec(text)?.[1] ?? '').matchAll(/<Assignment>\s*<UID>(\d+)<\/UID>/g)].map((found) => found[1] ?? '')

// Spec: FR-023
function passesTheValidator(document: Document): void {
  const taskGroupIds = new Set((document.scheduleData.taskGroups ?? []).map((taskGroup) => taskGroup.id))
  for (const task of document.scheduleData.tasks ?? []) expect(taskGroupIds.has(task.grs.taskGroupId), `task ${task.uid}`).toBe(true)
  const verdict = validateImportedDocument({ document, byteLength: 1024, emptyRowTaskUids: [], fileFormat: 'grsJson' })
  expect(verdict.ok ? [] : verdict.refusals).toEqual([])
}

describe('CR-918 W4b -- the manuscript these cases are driven by', () => {
  it.each([
    ['the rewrite to the nearest row before', CD_7_REWRITES],
    ['no row before: the key goes and the element goes first', CD_7_NONE_BEFORE],
    ['two elements on one row: the order written before', CD_7_SAME_ROW],
    ['a moved row: no rewrite', CD_7_MOVED],
  ])('CD-7 of table T-050 still says %s', (_what, clause) => {
    expect(CD_7).toContain(clause)
  })

  it('CD-7 of table T-050 still says the MSPDI write order: the task tree for tasks, the array for the other three', () => {
    for (const clause of CD_7_WRITE_ORDER) expect(CD_7).toContain(clause)
  })
})

// Spec: CD-7, SCN-175, FR-032
describe('Scenario: SCN-175 a carried element that follows a deleted task names the task left before it, in the same command', () => {
  const master = imported()

  it('Given master.xml imported with 要件, 基本設計, 詳細設計, Then E follows 基本設計 (precondition)', () => {
    expect(master.scheduleData.tasks?.map((task) => task.name)).toEqual(['要件', '基本設計', '詳細設計'])
    expect(keyOf(master, 'passthroughTasks')).toBe(BASIC_DESIGN_UID)
  })

  it('When 基本設計 is deleted, Then right after the delete the key of E is the uid of 要件', () => {
    expect(keyOf(edited(master, { type: 'deleteTask', taskUid: BASIC_DESIGN_UID }), 'passthroughTasks')).toBe(REQUIREMENTS_UID)
  })
})

// Spec: CD-7, SCN-177, FR-032, FR-021
describe('Scenario: SCN-177 a carried element whose key was rewritten is written back right after the task left before it', () => {
  it('Given 基本設計 deleted as in SCN-175, When the document is exported, Then E is written right after 要件 and no notification tells of a missing row', () => {
    const deleted = edited(imported(), { type: 'deleteTask', taskUid: BASIC_DESIGN_UID })
    expect(keyOf(deleted, 'passthroughTasks'), 'precondition').toBe(REQUIREMENTS_UID)
    const back = exported(deleted)
    expect(taskOrderIn(back.text)).toEqual(['1', '9', '3'])
    expect(JSON.stringify(back.notices)).not.toContain('no longer holds')
  })
})

// Spec: CD-7, SCN-178, AT-187
describe('Scenario: SCN-178 with no task left before it, a carried element loses its key and comes first', () => {
  const master = imported(masterXml({ carriedTaskAfter: REQUIREMENTS_UID }))

  it('Given E follows 要件 (precondition)', () => {
    expect(keyOf(master, 'passthroughTasks')).toBe(REQUIREMENTS_UID)
  })

  it('When 要件 is deleted, Then right after the delete E holds no precedingTaskUid', () => {
    expect(keyOf(edited(master, { type: 'deleteTask', taskUid: REQUIREMENTS_UID }), 'passthroughTasks')).toBe('no key')
  })

})

// Spec: CD-7, SCN-182, AT-187, FR-021
describe('Scenario: SCN-182 a carried element that lost its key is written back first in the task list', () => {
  it('Given 要件 deleted as in SCN-178, When the document is exported, Then E is written first in the task list', () => {
    const deleted = edited(imported(masterXml({ carriedTaskAfter: REQUIREMENTS_UID })), { type: 'deleteTask', taskUid: REQUIREMENTS_UID })
    expect(keyOf(deleted, 'passthroughTasks'), 'precondition').toBe('no key')
    const back = exported(deleted)
    expect(taskOrderIn(back.text)).toEqual(['9', '2', '3'])
    expect(JSON.stringify(back.notices)).not.toContain('no longer holds')
  })
})

// Spec: CD-7, SCN-179
describe('Scenario: SCN-179 moving the task a carried element follows leaves the key as it is', () => {
  it('Given E follows 基本設計, When 基本設計 is moved to another task group, Then the key of E is still the uid of 基本設計', () => {
    const master = imported()
    const document = edited(master, {
      type: 'moveTaskToTaskGroup',
      taskUid: BASIC_DESIGN_UID,
      taskGroupId: taskGroupIdOf(master, DETAILED_DESIGN_UID),
    })
    expect(taskGroupIdOf(document, BASIC_DESIGN_UID), 'precondition: the task moved').toBe(taskGroupIdOf(master, DETAILED_DESIGN_UID))
    expect(keyOf(document, 'passthroughTasks')).toBe(BASIC_DESIGN_UID)
    expect(taskOrderIn(exported(document).text)).toEqual(['1', '2', '9', '3'])
  })
})

// Spec: CD-7, SCN-180, CD-5, FR-023
describe('Scenario: SCN-180 deleting an assignee takes its assignment, and a carried assignment names the assignment left before it', () => {
  const master = imported()
  const deleted = edited(master, { type: 'deleteResources', resourceUids: [SATO_UID] })

  it('Given assignments A1, A2, A3 with A2 for Sato and F after A2 (precondition)', () => {
    expect(master.scheduleData.assignments?.map((assignment) => assignment.uid)).toEqual([A1_UID, A2_UID, A3_UID])
    expect(keyOf(master, 'passthroughAssignments')).toBe(A2_UID)
  })

  it('When Sato is deleted and A2 goes with Sato, Then right after the delete the key of F is the uid of A1', () => {
    expect(deleted.scheduleData.assignments?.map((assignment) => assignment.uid), 'precondition: CD-5 took A2').toEqual([A1_UID, A3_UID])
    expect(keyOf(deleted, 'passthroughAssignments')).toBe(A1_UID)
    expect(assignmentOrderIn(exported(deleted).text)).toEqual(['4', '6', '7'])
  })

  it('And the carried resource after Sato names Person, the resource left before it', () => {
    expect(keyOf(deleted, 'passthroughResources')).toBe(PERSON_UID)
  })

  it.each([
    ['before', master],
    ['after', deleted],
  ])('And in the document %s the delete, every task sits on a task group of the same document and the validator passes', (_when, document) => {
    passesTheValidator(document)
  })
})

// Spec: CD-7
describe('CD-7 -- the nearest row left before, not the first', () => {
  it('When 詳細設計, the task E follows, is deleted, Then the key becomes 基本設計, the nearer of the two tasks left before it', () => {
    const document = edited(imported(masterXml({ carriedTaskAfter: DETAILED_DESIGN_UID })), { type: 'deleteTask', taskUid: DETAILED_DESIGN_UID })
    expect(keyOf(document, 'passthroughTasks')).toBe(BASIC_DESIGN_UID)
    expect(taskOrderIn(exported(document).text)).toEqual(['1', '2', '9'])
  })

  it('When the two tasks before E are deleted in one bundle, Then the key ends removed', () => {
    const document = edited(imported(), { type: 'deleteTask', taskUid: BASIC_DESIGN_UID }, { type: 'deleteTask', taskUid: REQUIREMENTS_UID })
    expect(keyOf(document, 'passthroughTasks')).toBe('no key')
    expect(keyOf(document, 'passthroughAssignments')).toBe('no key')
  })

  it('When a task E does not follow is deleted, Then the key stays', () => {
    expect(keyOf(edited(imported(), { type: 'deleteTask', taskUid: DETAILED_DESIGN_UID }), 'passthroughTasks')).toBe(BASIC_DESIGN_UID)
  })
})

// Spec: CD-7, DV-4, FR-021
// Why: E follows task 2, then task 3 goes under task 1: the tasks array still reads 1, 2, 3 while MSPDI is written 1, 3, 2, E.
describe('CD-7 -- before a deleted task is read in the task tree order MSPDI is written in, not in the array order', () => {
  const underRequirements = edited(imported(), {
    type: 'editTask', taskUid: DETAILED_DESIGN_UID, set: { parentTaskUid: REQUIREMENTS_UID }, clear: [],
  })
  const reopened = (document: Document): Document => {
    const read = documentFromJson(jsonFromDocument(document))
    if (!read.ok) throw new Error('the saved document did not open')
    return read.document
  }
  const readBack = (document: Document): Document => imported(exported(document).text)
  const deleteBasicDesign: DocumentCommand = { type: 'deleteTask', taskUid: BASIC_DESIGN_UID }

  it('Given 詳細設計 moved under 要件, Then the array and the written order differ (precondition)', () => {
    expect(underRequirements.scheduleData.tasks?.map((task) => task.uid)).toEqual([1, 2, 3])
    expect(taskOrderIn(exported(underRequirements).text)).toEqual(['1', '3', '2', '9'])
  })

  it('When 基本設計 is deleted, Then E names 詳細設計, the task written right before 基本設計', () => {
    expect(keyOf(edited(underRequirements, deleteBasicDesign), 'passthroughTasks')).toBe(DETAILED_DESIGN_UID)
  })

  it('When the document is written to MSPDI and read back, Then the elements around the deleted task keep their order', () => {
    const deleted = edited(underRequirements, deleteBasicDesign)
    expect(taskOrderIn(exported(deleted).text)).toEqual(['1', '3', '9'])
    expect(keyOf(readBack(deleted), 'passthroughTasks')).toBe(DETAILED_DESIGN_UID)
    expect(taskOrderIn(exported(readBack(deleted)).text)).toEqual(['1', '3', '9'])
  })

  it('When the document is saved and opened before the delete, Then E is written at the same place', () => {
    const deleted = edited(reopened(underRequirements), deleteBasicDesign)
    expect(taskOrderIn(exported(deleted).text)).toEqual(['1', '3', '9'])
  })

  it('When 要件 goes with 詳細設計 under it, Then E keeps 基本設計 and comes last', () => {
    const deleted = edited(underRequirements, { type: 'deleteTask', taskUid: REQUIREMENTS_UID })
    expect(deleted.scheduleData.tasks?.map((task) => task.uid), 'precondition').toEqual([BASIC_DESIGN_UID])
    expect(keyOf(deleted, 'passthroughTasks')).toBe(BASIC_DESIGN_UID)
    expect(taskOrderIn(exported(readBack(deleted)).text)).toEqual(['2', '9'])
  })
})

// Spec: CD-7, AT-187, AT-191, FR-021
describe('CD-7 -- two carried elements that come to name one row keep the order they were written in', () => {
  const SECOND_CARRIED_TASK_XML = CARRIED_TASK_XML.replace('9', '10')
  const SECOND_CARRIED_RESOURCE_XML = CARRIED_RESOURCE_XML.replace('8', '9')
  const resourceOrderIn = (text: string): readonly string[] =>
    [...(/<Resources>([\s\S]*?)<\/Resources>/.exec(text)?.[1] ?? '').matchAll(/<Resource>\s*<UID>(\d+)<\/UID>/g)].map((found) => found[1] ?? '')
  const afterLastTask = `${taskXml(DETAILED_DESIGN_UID, '詳細設計', 2)}${SECOND_CARRIED_TASK_XML}`
  const twoCarried = imported(masterXml().replace(taskXml(DETAILED_DESIGN_UID, '詳細設計', 2), afterLastTask))
  const reparented = edited(twoCarried, {
    type: 'editTask', taskUid: DETAILED_DESIGN_UID, set: { parentTaskUid: REQUIREMENTS_UID }, clear: [],
  })

  it('Given the second element is written before the first after a re-parent (precondition)', () => {
    expect(taskOrderIn(exported(twoCarried).text)).toEqual(['1', '2', '9', '3', '10'])
    expect(taskOrderIn(exported(reparented).text)).toEqual(['1', '3', '10', '2', '9'])
  })

  it.each([
    ['基本設計', [BASIC_DESIGN_UID], ['1', '3', '10', '9']],
    ['詳細設計', [DETAILED_DESIGN_UID], ['1', '10', '2', '9']],
    ['基本設計, then 詳細設計', [BASIC_DESIGN_UID, DETAILED_DESIGN_UID], ['1', '10', '9']],
    ['要件 with 詳細設計 under it, then 基本設計', [REQUIREMENTS_UID, BASIC_DESIGN_UID], ['10', '9']],
  ])('When %s is deleted, Then the elements left keep their order, and so they do read back from MSPDI', (_what, uids, order) => {
    const deleted = edited(reparented, ...uids.map((taskUid): DocumentCommand => ({ type: 'deleteTask', taskUid })))
    const text = exported(deleted).text
    expect(taskOrderIn(text)).toEqual(order)
    expect(taskOrderIn(exported(imported(text)).text)).toEqual(order)
  })

  it('When Sato is deleted between two carried resources, Then both keep their order', () => {
    const between = masterXml().replace(resourceXml(SATO_UID, 'Sato'), `${SECOND_CARRIED_RESOURCE_XML}${resourceXml(SATO_UID, 'Sato')}`)
    const held = imported(between)
    expect(resourceOrderIn(exported(held).text), 'precondition').toEqual(['1', '9', '2', '8'])
    const deleted = edited(held, { type: 'deleteResources', resourceUids: [SATO_UID] })
    expect(resourceOrderIn(exported(deleted).text)).toEqual(['1', '9', '8'])
  })
})

// Spec: CD-7, CD-1, CD-2, CD-6
describe('CD-7 -- every other way a row is deleted rewrites the key', () => {
  it('deleteTaskGroup (CD-2): the task group of 基本設計 goes with 基本設計, and E follows 要件', () => {
    const master = imported()
    const document = edited(master, { type: 'deleteTaskGroup', taskGroupId: taskGroupIdOf(master, BASIC_DESIGN_UID) })
    expect(keyOf(document, 'passthroughTasks')).toBe(REQUIREMENTS_UID)
    expect(keyOf(document, 'passthroughAssignments')).toBe(A1_UID)
  })

  it('every task group deleted (CD-6, one bundle): no task is left, and the keys are removed', () => {
    const master = imported()
    const deletes = (master.scheduleData.taskGroups ?? [])
      .filter((taskGroup) => taskGroup.parentTaskGroupId === undefined)
      .map((taskGroup): DocumentCommand => ({ type: 'deleteTaskGroup', taskGroupId: taskGroup.id }))
    const document = edited(master, ...deletes)
    expect(document.scheduleData.tasks ?? [], 'precondition').toEqual([])
    expect(keyOf(document, 'passthroughTasks')).toBe('no key')
    expect(keyOf(document, 'passthroughAssignments')).toBe('no key')
  })

  it('deleteTask (CD-1): A2 goes with 基本設計, and F names A1', () => {
    expect(keyOf(edited(imported(), { type: 'deleteTask', taskUid: BASIC_DESIGN_UID }), 'passthroughAssignments')).toBe(A1_UID)
  })

  it('deleteAssignment: F names A1', () => {
    const document = edited(imported(), { type: 'deleteAssignment', taskUid: BASIC_DESIGN_UID, resourceUid: SATO_UID })
    expect(keyOf(document, 'passthroughAssignments')).toBe(A1_UID)
  })

  it('deleteUnreferencedResources after deleteAssignment: Sato goes, and the carried resource names Person', () => {
    const document = edited(imported(),
      { type: 'deleteAssignment', taskUid: BASIC_DESIGN_UID, resourceUid: SATO_UID },
      { type: 'deleteUnreferencedResources' })
    expect(document.scheduleData.resources?.map((resource) => resource.uid), 'precondition').toEqual([PERSON_UID])
    expect(keyOf(document, 'passthroughResources')).toBe(PERSON_UID)
  })

  it('a task dropped while a file opens (withTaskSubtreesDropped, CD-1) goes through deleteTask, so E follows 要件', () => {
    const dropped = withTaskSubtreesDropped(imported(), new Set([BASIC_DESIGN_UID]), LIMITS, DEFAULT_NAME)
    expect(keyOf(dropped.document, 'passthroughTasks')).toBe(REQUIREMENTS_UID)
  })
})

// Spec: CD-7, FR-031
describe('CD-7 -- one undo takes the key back with the task', () => {
  it('When 基本設計 is deleted and the delete is undone once, Then the key of E is the uid of 基本設計 again', () => {
    let held: HeldDocument = { document: imported(), history: emptyHistory<ChangeStep>() }
    const holder = { read: () => held, replace: (next: HeldDocument) => { held = next } }
    const outcome = applyDocumentChange(
      {
        defaultTaskGroupName: DEFAULT_NAME,
        newTaskGroupId: '00000000-0000-4000-8000-0000000000f1',
        expectedStamp: held.document.documentStamp,
        commands: [{ type: 'deleteTask', taskUid: BASIC_DESIGN_UID }],
        moment: { isGestureInFlight: false, isEditingInPlace: false, isQuestionAsked: false, isDeliveringNotices: false },
        historyLimits: { maxSteps: NOT_STORED_LIMITS['S-94'], maxTotalSizeBytes: Number.MAX_SAFE_INTEGER },
        settingsLimits: LIMITS,
        editedBy: 'the case at the keyboard',
        updatedAt: '2026-12-26T00:00:01Z',
      },
      holder,
      { deliver: () => {} },
    )
    expect(outcome.ok, 'precondition: the delete was taken').toBe(true)
    expect(keyOf(held.document, 'passthroughTasks')).toBe(REQUIREMENTS_UID)
    expect(keyOf(held.document, 'passthroughAssignments')).toBe(A1_UID)
    const undone = undoEdit(held)
    expect(undone.undone).toBe(true)
    expect(keyOf(undone.next.document, 'passthroughTasks')).toBe(BASIC_DESIGN_UID)
    expect(keyOf(undone.next.document, 'passthroughAssignments')).toBe(A2_UID)
    expect(undone.next.document.scheduleData.tasks?.map((task) => task.uid)).toEqual([1, 2, 3])
  })
})

// Spec: DF-3, MR-4
describe('DF-3 -- a carried element that follows a row the document does not hold is written last and told', () => {
  const MISSING_UID = 99

  it('Given E names a task uid no task holds, When the document is exported, Then E is written last and one notice says so', () => {
    const master = imported()
    const passthroughTasks = (master.scheduleData.passthroughTasks ?? []).map((row) => ({ ...row, precedingTaskUid: MISSING_UID }))
    const back = exported({ ...master, scheduleData: { ...master.scheduleData, passthroughTasks } })
    expect(taskOrderIn(back.text)).toEqual(['1', '2', '3', '9'])
    expect(back.notices).toEqual([{
      at: `/Project/Tasks/Task[preceding uid=${MISSING_UID}]`,
      what: 'follows a row the document no longer holds, so it is written last',
    }])
  })
})
