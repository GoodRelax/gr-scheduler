// File: cr-984-an-added-task-stays-in-the-saved-file.contract.test: CR-984: a row added to a file whose highestIssuedUid is too low stays in the saved file (SCN-810 to SCN-819, SCN-844 to SCN-850).

import { afterEach, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { documentFromJson, jsonFromDocument, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import type { ScheduleData } from '../../src/entity/document-model/schedule/schedule'
import { editDocument, withTaskSubtreesDropped, type DocumentCommand } from '../../src/use-case/edit-document/edit-document'
import { importDocument, type ImportOutcome } from '../../src/use-case/import-document/import-document'
import { validateImportedDocument } from '../../src/use-case/validate-imported-document/validate-imported-document'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'
import { commandsOf } from './cr-606-stage'
import { closeImportReport, keyOfRow, OPEN_CHOOSER, partName, reasonWords, replaceWith, shellStage, surfaceOfEntrance } from './cr-610-file-flow-stage'
import { commentRow, documentWith, highlightRow, LIMITS } from './cr-777-stage'
import { answerOf, apply, fileText, makeFolder, removeFolders } from './cr-954-gr-scheduler-cli-fixtures'
import { exportStage, restoreAnimationFrames, templateDocument } from './w3-t3-frame-stage'

afterEach(restoreAnimationFrames)
afterEach(removeFolders)

const MAX_UID = 2147483647
const TEMPLATE = templateDocument()
const SCHEDULE = TEMPLATE.scheduleData
const GROUP = SCHEDULE.taskGroups![0]!
const DESIGN = SCHEDULE.taskGroups![1]!
const COPY_ID = 'cccccccc-0000-4000-8000-000000000009'
const PLAN = { start: '2027-05-10T08:00:00', finish: '2027-05-14T17:00:00' }
const DRAW = { type: 'createTask', taskShape: 'rectangle', taskGroupId: GROUP.id, ...PLAN } as const
const ADD_RESOURCE = { type: 'createResource', name: 'Tanaka' } as const
const ASSIGN = { type: 'createAssignment', taskUid: 3, resourceUid: 1 } as const
const CHANGE_DAYS = { type: 'replaceCalendarRules', workingDayTypes: [2, 3, 4, 5] } as const
const UID_LISTS = ['tasks', 'resources', 'assignments', 'calendars'] as const

/** @purity pure */
function opened(text: string): Document {
  const read = documentFromJson(text)
  if (!read.ok) throw new Error(JSON.stringify(read.faults.slice(0, 3)))
  const verdict = validateImportedDocument({
    document: read.document, byteLength: Buffer.byteLength(text), fileFormat: 'grsJson', emptyRowTaskUids: [],
  })
  if (!verdict.ok) throw new Error(JSON.stringify(verdict.refusals.slice(0, 3)))
  return read.document
}

/** @purity pure */
function fileOf(scheduleData: ScheduleData): string {
  return JSON.stringify(grsJsonFileOf({ ...TEMPLATE, scheduleData }))
}

/** @purity pure */
function edited(document: Document, command: DocumentCommand): Document {
  const result = editDocument(document, command, LIMITS, 'Group')
  if (!result.ok) throw new Error(JSON.stringify(result.refusals))
  return result.document
}

/** @purity pure */
function scheduleOf(count: number, prefix = 'Task'): ScheduleData {
  const tasks = Array.from({ length: count }, (_, index) => ({
    uid: index + 1, name: prefix + (index + 1), siblingIndex: index, ...PLAN,
    grs: { ...SCHEDULE.tasks![0]!.grs, taskGroupId: index < 2 ? GROUP.id : DESIGN.id },
  }))
  return {
    scheduleDataTimeZone: SCHEDULE.scheduleDataTimeZone, calendars: SCHEDULE.calendars!,
    tasks, taskGroups: [GROUP, { ...DESIGN, name: 'Design' }],
  }
}

/** @purity pure */
function carried(UID: string) {
  return { mspdiElement: { UID, ID: '0', IsNull: '1' } }
}

/** @purity pure */
function taskUidsInXml(document: Document): number[] {
  const { text } = mspdiFromDocument(document, PLAN.finish)
  return Array.from(text.matchAll(/<Task>\s*<UID>(\d+)<\/UID>/g), (match) => Number(match[1]))
}

// Spec: FR-001, FR-023, IMPS-2391
it.each([
  [9, undefined, undefined, 3, 9],
  [9, 10, undefined, 3, 10],
  [9, undefined, 12, 3, 12],
  [9, 10, 12, undefined, 12],
  [9, 10, 12, 20, 20],
  [MAX_UID, undefined, undefined, 3, MAX_UID],
] as const)('SCN-810 should open rows up to %s, baseline %s, carried %s and counter %s at %s', (uid, baseline, passthrough, counter, expected) => {
  const text = fileOf({
    ...scheduleOf(5), resources: [{ uid, name: 'Planner' }],
    ...counter === undefined ? {} : { highestIssuedUid: counter },
    ...baseline === undefined ? {} : { baselineTasks: [{ uid: baseline, ...PLAN }] },
    ...passthrough === undefined ? {} : { passthroughTasks: [carried(String(passthrough))] },
  })
  expect(documentFromJson(text)).toMatchObject({
    ok: true, clampedCount: 0, document: { scheduleData: { highestIssuedUid: expected } },
  })
  expect(opened(text).scheduleData.highestIssuedUid).toBe(expected)
})

// Spec: IMPS-2391
it.each(['passthroughTasks', 'passthroughResources', 'passthroughAssignments', 'passthroughCalendars'])(
  'should count only valid carried UIDs in %s', (key) => {
    const rows = [' 12 ', '-1', '0', '14.5', '15x', String(MAX_UID + 1)].map(carried)
    expect(opened(fileOf({ ...scheduleOf(5), [key]: rows })).scheduleData.highestIssuedUid).toBe(12)
  },
)

// Spec: IMPS-2391
it.each(['passthroughTasks', 'passthroughResources', 'passthroughAssignments', 'passthroughCalendars'])(
  'should count every UID of a list of values carried in %s', (key) => {
    const rows = [{ mspdiElement: { UID: ['6', ['11', '7']], ID: '0', IsNull: '1' } }]
    expect(opened(fileOf({ ...scheduleOf(5), highestIssuedUid: 1, [key]: rows })).scheduleData.highestIssuedUid).toBe(11)
  },
)

// Spec: FR-001, FR-023, IMPS-2391
it.each([
  ['TaskUID', '6', DRAW, 7],
  ['ResourceUID', '6', ADD_RESOURCE, 7],
  ['TaskUID', ['6', '8'], DRAW, 9],
  ['ResourceUID', '-65535', ADD_RESOURCE, 6],
] as const)('SCN-848 should count the %s %j of a carried assignment (case %#)', (element, value, command, expected) => {
  const passthroughAssignments = [{ mspdiElement: { [element]: value } }]
  const before = opened(fileOf({ ...scheduleOf(5), passthroughAssignments }))
  const { tasks, resources } = edited(before, command).scheduleData
  const added = command.type === 'createTask' ? tasks : resources
  expect(added!.at(-1)!.uid).toBe(expected)
})

// Spec: IMPS-2391, IMPS-2015
it('SCN-849 should leave the uid of a dropped task above the ceiling out of the counter, then add a task and open the saved file', () => {
  const { tasks, ...schedule } = scheduleOf(5)
  const broken = { ...tasks![0]!, uid: MAX_UID + 1, name: 'Broken', siblingIndex: 5 }
  const read = documentFromJson(fileOf({ ...schedule, tasks: [...tasks!, broken], highestIssuedUid: 5 }), TEMPLATE.grsJsonVersion)
  if (read.ok || read.repair === undefined || !read.repair.reading.ok) throw new Error('the file offers no repair')
  const seeds = new Set(read.repair.brokenTaskUids)
  const { document } = withTaskSubtreesDropped(read.repair.reading.document, seeds, LIMITS, 'Group')
  expect(document.scheduleData).toMatchObject({ highestIssuedUid: 5, tasks: tasks!.map(({ uid, name }) => ({ uid, name })) })
  const saved = opened(jsonFromDocument(edited(document, DRAW))).scheduleData
  expect(saved.tasks!.map((task) => task.uid).sort()).toEqual([1, 2, 3, 4, 5, 6])
  expect(saved.highestIssuedUid).toBe(6)
})

// Spec: IMPS-2391, EX-61
it('should keep a carried task and a newly drawn task separate in MSPDI', () => {
  const { highestIssuedUid: _counter, ...schedule } = SCHEDULE
  const before = opened(fileOf({ ...schedule, passthroughTasks: [carried('1961')] }))
  expect(before.scheduleData.highestIssuedUid).toBe(1961)
  const uids = taskUidsInXml(edited(before, DRAW))
  expect(uids.filter((uid) => uid >= 1961).sort()).toEqual([1961, 1962])
})

// Spec: IMPS-2391, TC-2
it('should reserve a deleted task uid while its baseline remains', () => {
  const { resources: _resources, assignments: _assignments, ...schedule } = SCHEDULE
  const copied = edited(opened(fileOf(schedule)), { type: 'copyPlanToBaselineTasks' })
  const deleted = edited(copied, { type: 'deleteTask', taskUid: 1000 })
  const { highestIssuedUid: _counter, ...remaining } = deleted.scheduleData
  const before = opened(fileOf(remaining))
  expect(before.scheduleData.highestIssuedUid).toBe(1000)
  const after = edited(before, DRAW).scheduleData
  expect(after.tasks!.at(-1)!.uid).toBe(1001)
  expect(after.baselineTasks!.map((row) => row.uid)).toContain(1000)
})

// Spec: IMPS-2391, TC-2
it('should count the assignment at the uid ceiling', () => {
  const assignments = SCHEDULE.assignments!.map((row, index) => index === 0 ? { ...row, uid: MAX_UID } : row)
  const before = opened(fileOf({ ...SCHEDULE, assignments, highestIssuedUid: 3 }))
  expect(before.scheduleData.highestIssuedUid).toBe(MAX_UID)
  expect(editDocument(before, DRAW, LIMITS, 'Group')).toMatchObject({ ok: false, refusals: [{ reasonCategory: 'uidLimitReached' }] })
})

/** @purity pure */
function withoutBaseCalendar(schedule: ScheduleData): ScheduleData {
  const { calendarUid: _calendarUid, ...project } = schedule.project ?? {}
  return { ...schedule, project, calendars: schedule.calendars!.map((row) => ({ ...row, isBaseCalendar: false })) }
}

/** @purity pure */
function numberedLists(): ScheduleData {
  const resources = SCHEDULE.resources!.map((row, index) => ({ ...row, uid: index + 1 }))
  const resourceUids = new Map(SCHEDULE.resources!.map((row, index) => [row.uid, index + 1]))
  const assignments = SCHEDULE.assignments!.map((row, index) => ({
    ...row, uid: index + 1, resourceUid: resourceUids.get(row.resourceUid!)!,
  }))
  return { ...SCHEDULE, resources, assignments, highestIssuedUid: 1 }
}

/** @purity pure */
function fiveRowsPerList(): ScheduleData {
  const uids = [1, 2, 3, 4, 5]
  return withoutBaseCalendar({
    ...scheduleOf(5), highestIssuedUid: 1,
    resources: uids.map((uid) => ({ uid, name: 'Resource ' + uid })),
    assignments: uids.map((uid) => ({ uid, taskUid: uid === 1 ? 1 : 2, resourceUid: uid })),
    calendars: uids.map((uid) => ({ ...SCHEDULE.calendars![0]!, uid })),
  })
}

/** @purity pure */
function groupCopy(sourceTaskGroupId: string): DocumentCommand {
  return { type: 'pasteTaskGroupSubtree', sourceTaskGroupId, newTaskGroupIdBySourceTaskGroupId: { [sourceTaskGroupId]: COPY_ID } }
}

/** @purity pure */
function newAssigneeCommands(document: Document): readonly DocumentCommand[] {
  const key = { holder: 'assignment', taskUid: 3, resourceUid: null, column: 'resourceUid' } as const
  return commandsOf(document, { row: 'PR-16', key, text: 'Tanaka', pick: 'add' })
}

const SMALL = fiveRowsPerList()
const LOW = { ...SCHEDULE, highestIssuedUid: 1 }
const NUMBERED = numberedLists()
const FALLBACK = withoutBaseCalendar({ ...SCHEDULE, highestIssuedUid: 0 })
const GROUP_WITH_FIFTEEN_TASKS = 'f9be7e39-9063-590f-be3c-d76a8500279a'
const PASTE = { type: 'pasteTasks', sourceTaskUids: [16] } as const
const ADDITIONS: readonly [
  string, ScheduleData, readonly DocumentCommand[], Partial<Record<typeof UID_LISTS[number] | 'taskGroups', number>>,
][] = [
  ['draw', SMALL, [DRAW], { tasks: 1 }],
  ['paste', SMALL, [{ type: 'pasteTasks', sourceTaskUids: [1] }], { tasks: 1, assignments: 1 }],
  ['group', SMALL, [groupCopy(DESIGN.id)], { tasks: 3, taskGroups: 1 }],
  ['new assignee', SMALL, newAssigneeCommands(opened(fileOf(SMALL))), { resources: 1, assignments: 1 }],
  ['assignment', SMALL, [ASSIGN], { assignments: 1 }],
  ['calendar', SMALL, [CHANGE_DAYS], { calendars: 1 }],
  ['template draw', LOW, [DRAW], { tasks: 1 }],
  ['template paste', NUMBERED, [PASTE], { tasks: 1, assignments: 1 }],
  ['template group', NUMBERED, [groupCopy(GROUP_WITH_FIFTEEN_TASKS)], { tasks: 15, taskGroups: 1, assignments: 15 }],
  ['template resource', NUMBERED, [ADD_RESOURCE], { resources: 1 }],
  ['template assignment', NUMBERED, [ASSIGN], { assignments: 1 }],
  ['template calendar', FALLBACK, [CHANGE_DAYS], { calendars: 1 }],
]

/**
 * Replaces each siblingIndex by the place among the given siblings: a file writes the order, not the number (IMPS-2435).
 * Equal numbers keep the order of the list, and a task without a number comes last.
 * @purity pure
 */
function inSiblingOrder(rows: readonly object[]): readonly object[] {
  const held = rows.map((row, at) => ({ at, ...row })) as readonly { readonly at: number; readonly parentTaskUid?: number; readonly siblingIndex?: number }[]
  const placeOf = (one: typeof held[number]): number => one.siblingIndex ?? held.length
  return held.map(({ at, ...row }) => ({
    ...row,
    siblingIndex: held.filter((one) => one.parentTaskUid === row.parentTaskUid
      && (placeOf(one) < placeOf({ at, ...row }) || (placeOf(one) === placeOf({ at, ...row }) && one.at < at))).length,
  }))
}

// Spec: FR-001, FR-008, FR-024, FR-033, FR-088
it.each(ADDITIONS)('SCN-811 should preserve old and new rows after %s', (_, schedule, commands, counts) => {
  const before = opened(fileOf(schedule))
  const after = commands.reduce(edited, before)
  const saved = opened(jsonFromDocument(after)).scheduleData
  for (const key of UID_LISTS) {
    const originals = before.scheduleData[key]!
    const rows = saved[key]!
    const byUid = new Map<number, unknown>(rows.map((row) => [row.uid, row]))
    expect(rows).toHaveLength(originals.length + (counts[key] ?? 0))
    expect(byUid.size).toBe(rows.length)
    const edits = after.scheduleData[key]!
    const savedOf = (held: readonly { readonly uid: number }[]) => held.map((row) => byUid.get(row.uid) as typeof held[number])
    const inOrder = key === 'tasks' ? inSiblingOrder : (held: readonly object[]) => held
    expect(inOrder(savedOf(originals))).toEqual(inOrder(originals))
    expect(inOrder(savedOf(edits))).toEqual(inOrder(edits))
  }
  expect(saved.taskGroups).toHaveLength(schedule.taskGroups!.length + (counts.taskGroups ?? 0))
  expect(saved.taskGroups!.map((group) => group.id)).toEqual(expect.arrayContaining(schedule.taskGroups!.map((group) => group.id)))
  if (counts.taskGroups) expect(saved.tasks!.filter((task) => task.grs.taskGroupId === COPY_ID)).toHaveLength(counts.tasks!)
  if (counts.calendars) expect(saved.project!.calendarUid).toBe(saved.highestIssuedUid)
  if (counts.tasks) expect(taskUidsInXml(after).sort()).toEqual(saved.tasks!.map((task) => task.uid).sort())
})

// Spec: FR-397, FR-001
it.each([[SMALL, 6, 6], [LOW, 1961, 1001]] as const)(
  'SCN-812 should write the uid reported by applyCommands to plan.json (case %#)', async (schedule, uid, count) => {
    const file = 'plan.json'
    const folder = makeFolder({ [file]: fileOf(schedule) })
    const ran = await apply(folder, [DRAW], {}, file)
    expect(ran.code, ran.stderr || ran.stdout).toBe(0)
    expect(answerOf(ran)).toMatchObject({ isAccepted: true, createdUids: [uid] })
    const saved = opened(fileText(folder, file))
    expect(saved.scheduleData.tasks).toHaveLength(count)
    expect(saved.scheduleData.tasks!.find((row) => row.uid === uid)).toMatchObject(PLAN)
  },
)

/** @purity non-pure */
function applyAsAgent(highestIssuedUid: number, commands: readonly DocumentCommand[], schedule = SCHEDULE) {
  const { loop } = exportStage({ ...TEMPLATE, scheduleData: { ...schedule, highestIssuedUid } })
  const api = installAgentApi({ ...loop.agentApiSeams(), writerName: 'Agent', schemaVersion: TEMPLATE.grsJsonVersion })
  const before = structuredClone(loop.document())
  const expectedStamp = api.readStamp()
  const outcome = api.applyCommands({ commands, expectedStamp })
  return { before, expectedStamp, outcome, after: loop.document(), stamp: api.readStamp() }
}

// Spec: FR-028, FR-064, FR-001
it('SCN-817 should accept a task and assignment that use the last two uids', () => {
  const { outcome, after } = applyAsAgent(MAX_UID - 2, [PASTE])
  expect(outcome).toMatchObject({ isAccepted: true })
  expect(after.scheduleData.highestIssuedUid).toBe(MAX_UID)
  expect(after.scheduleData.tasks).toHaveLength(1001)
  expect(after.scheduleData.assignments).toHaveLength(947)
  expect(after.scheduleData.tasks!.at(-1)!.uid).toBe(MAX_UID - 1)
  expect(after.scheduleData.assignments!.at(-1)).toMatchObject({ uid: MAX_UID, taskUid: MAX_UID - 1 })
})

// Spec: FR-028, FR-064, FR-001
it.each([
  [MAX_UID - 1, 'the document has 1 uid(s) left'],
  [MAX_UID, 'the document has 0 uid(s) left'],
])('SCN-813 should refuse a two-uid paste at %i without changing the document or stamp', (uid, left) => {
  const { before, expectedStamp, outcome, after, stamp } = applyAsAgent(uid, [PASTE])
  const message = expect.stringContaining(left)
  expect(outcome).toMatchObject({ isAccepted: false, refusal: { commandRefusals: [{ reason: 'uidLimitReached', message }] } })
  expect(after).toEqual(before)
  expect(stamp).toEqual(expectedStamp)
})

// Spec: FR-008, TC-2
it('should add neither the assignee nor the assignment when one uid is left', () => {
  const commands = newAssigneeCommands({ ...TEMPLATE, scheduleData: { ...SCHEDULE, highestIssuedUid: MAX_UID - 1 } })
  const { before, outcome, after } = applyAsAgent(MAX_UID - 1, commands)
  expect(commands.map((command) => command.type)).toEqual(['createResource', 'createAssignment'])
  expect(outcome).toMatchObject({ isAccepted: false, refusal: { commandRefusals: [{ commandIndex: 1, reason: 'uidLimitReached' }] } })
  expect(after).toEqual(before)
})

// Spec: FR-028, FR-064, FR-001, IMPS-2392
it.each([scheduleOf(5), SCHEDULE])('SCN-814 should refuse a duplicate task key and keep the document and stamp (case %#)', (schedule) => {
  const { before, expectedStamp, outcome, after, stamp } = applyAsAgent(1, [DRAW], schedule)
  expect(outcome).toMatchObject({ isAccepted: false, refusal: { commandRefusals: [{ reason: 'duplicateKey' }] } })
  expect(after).toEqual(before)
  expect(stamp).toEqual(expectedStamp)
})

// Spec: IMPS-2392, IV-1
it.each([
  [DRAW, LOW], [ADD_RESOURCE, NUMBERED], [ASSIGN, NUMBERED], [CHANGE_DAYS, FALLBACK],
  [PASTE, { ...SCHEDULE, highestIssuedUid: 1013 }],
] as const)('should reject a reused uid in the destination of %s', (command, scheduleData) => {
  const result = editDocument({ ...TEMPLATE, scheduleData }, command, LIMITS, 'Group')
  expect(result).toMatchObject({ ok: false, refusals: [{ rule: 'IV-1', command: command.type }] })
})

/** @purity pure */
function threeRows<Row extends object>(row: Row, second: Partial<Row>, third: Partial<Row>): readonly Row[] {
  return [row, { ...row, ...second }, { ...row, ...third }]
}

/** @purity pure */
function carriedRowsSharing(UID: string) {
  return ['First', 'Second', 'Third'].map((Name) => ({ mspdiElement: { UID, ID: '0', IsNull: '1', Name } }))
}

/** @purity pure */
function rowsSharingEveryKey(): ScheduleData {
  const boxes = documentWith([commentRow()], [highlightRow()]).scheduleData
  return {
    ...SCHEDULE,
    tasks: threeRows(SCHEDULE.tasks![0]!, { name: 'Second' }, { name: 'Third' }),
    taskGroups: threeRows(GROUP, { name: 'Second' }, { name: 'Third' }),
    resources: threeRows(SCHEDULE.resources![0]!, { name: 'Second' }, { name: 'Third' }),
    assignments: threeRows(SCHEDULE.assignments![0]!, { taskUid: 2 }, { taskUid: 3 }),
    calendars: threeRows(SCHEDULE.calendars![0]!, { name: 'Second' }, { name: 'Third' }),
    baselineTasks: threeRows({ uid: 1, ...PLAN }, { finish: '2027-05-15T17:00:00' }, { finish: '2027-05-16T17:00:00' }),
    highlightBoxes: threeRows(boxes.highlightBoxes![0]!, { lastDay: '2027-05-15' }, { lastDay: '2027-05-16' }),
    commentBoxes: threeRows(boxes.commentBoxes![0]!, { text: 'Second' }, { text: 'Third' }),
    passthroughTasks: carriedRowsSharing('5'), passthroughResources: carriedRowsSharing('6'),
    passthroughAssignments: carriedRowsSharing('7'), passthroughCalendars: carriedRowsSharing('8'),
  }
}

// Spec: FR-024, IMPS-2390
it('SCN-815 should write three different rows that share a key in each of the twelve schedule arrays unchanged', () => {
  const scheduleData = rowsSharingEveryKey()
  const text = jsonFromDocument({ ...TEMPLATE, scheduleData })
  // Why: a file names each task group row once in the tree, so the rows are compared with one named group first and then with their own three.
  const { taskGroups, ...rest } = grsJsonFileOf({ ...TEMPLATE, scheduleData: { ...scheduleData, taskGroups: [GROUP] } })['scheduleData']
  const threeGroups = threeRows(taskGroups[0], { name: 'Second' }, { name: 'Third' })
  const threeNodes = threeGroups.map((group) => ({ taskGroupId: group.id }))
  expect(JSON.parse(text).scheduleData).toEqual({ ...rest, taskGroups: threeGroups, taskGroupTree: threeNodes })
  // Spec: IV-27, IV-1
  // Why: the tree is checked before the rows, so the repeated task group is told first, and the other repeated rows without it.
  expect(documentFromJson(text)).toMatchObject({ ok: false, reason: 'IV-27' })
  expect(() => opened(fileOf({ ...scheduleData, taskGroups: [GROUP] }))).toThrow('IV-1')
})

// Spec: FR-024, IMPS-2390
it('should write one row object held three times three times', () => {
  const tasks = [SCHEDULE.tasks![0]!, SCHEDULE.tasks![0]!, SCHEDULE.tasks![0]!]
  const saved = JSON.parse(jsonFromDocument({ ...TEMPLATE, scheduleData: { ...SCHEDULE, tasks } }))
  expect(saved.scheduleData.tasks).toEqual(grsJsonFileOf({ ...TEMPLATE, scheduleData: { ...SCHEDULE, tasks } })['scheduleData'].tasks)
})

// Spec: FR-057, EX-61
it('SCN-818 should export both names once for two tasks with the same uid', () => {
  const tasks = ['Design', 'Additional work'].map((name) => ({ ...SCHEDULE.tasks![0]!, name, uid: 2 }))
  const { text } = mspdiFromDocument({ ...TEMPLATE, scheduleData: { ...scheduleOf(5), tasks } }, PLAN.finish)
  const names = Array.from(text.matchAll(/<Task>([\s\S]*?)<\/Task>/g), (match) => match[1]!)
    .filter((task) => task.includes('<UID>2</UID>'))
    .map((task) => task.match(/<Name>([^<]+)<\/Name>/)?.[1])
  expect(names).toEqual(['Design', 'Additional work'])
})

// Spec: FR-057, EX-61
it('SCN-850 should write a carried row once, between the two tasks that share the uid it follows', () => {
  const tasks = ['Design', 'Additional work'].map((name) => ({ ...SCHEDULE.tasks![0]!, name, uid: 2 }))
  const passthroughTasks = [{ precedingTaskUid: 2, mspdiElement: { UID: '9', ID: '0', IsNull: '1', Name: 'Carried' } }]
  const { text } = mspdiFromDocument({ ...TEMPLATE, scheduleData: { ...scheduleOf(5), tasks, passthroughTasks } }, PLAN.finish)
  const rows = Array.from(text.matchAll(/<Task>([\s\S]*?)<\/Task>/g), ([, row]) => [row!.match(/<UID>(\d+)</)?.[1], row!.match(/<Name>([^<]+)</)?.[1]])
  expect(rows.filter(([, name]) => name !== undefined)).toEqual([['2', 'Design'], ['9', 'Carried'], ['2', 'Additional work']])
})

// Spec: EX-61
it('should write a carried row once, after the first of two tasks that share the uid it follows', () => {
  const tasks = ['Design', 'Additional work'].map((name) => ({ ...SCHEDULE.tasks![0]!, name, uid: 2 }))
  const passthroughTasks = [{ precedingTaskUid: 2, ...carried('9') }, { precedingTaskUid: 2, ...carried('10') }]
  expect(taskUidsInXml({ ...TEMPLATE, scheduleData: { ...scheduleOf(5), tasks, passthroughTasks } })).toEqual([2, 9, 10, 2])
})

// Spec: FR-001, FR-056, IMPS-2391
it('SCN-816 should keep all tasks as distinct rows and preserve the current counter on merge', () => {
  const current = opened(fileOf({ ...scheduleOf(5, 'A'), highestIssuedUid: 20 }))
  const incoming = opened(fileOf({ ...scheduleOf(7, 'B'), highestIssuedUid: 2 }))
  expect(incoming.scheduleData.highestIssuedUid).toBe(7)
  const result = importDocument({
    current, incoming, format: 'grsJson', choice: 'merge', isValidationPassed: true,
    isAnotherOpenInProgress: false, isUnsavedEditsDiscardConfirmed: true, defaultSettings: {},
    importSessionId: COPY_ID, merge: { mapping: { kind: 'allDifferent' } },
  })
  if (!result.ok) throw new Error(JSON.stringify(result.refusal))
  const saved = opened(jsonFromDocument(result.document)).scheduleData
  expect(saved.tasks!.map((row) => row.name).sort()).toEqual(['A1', 'A2', 'A3', 'A4', 'A5', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7'])
  expect(new Set(saved.tasks!.map((row) => row.uid)).size).toBe(12)
  expect(result.document.scheduleData.highestIssuedUid).toBeGreaterThanOrEqual(20)
  for (const key of UID_LISTS) {
    for (const row of saved[key] ?? []) expect(result.document.scheduleData.highestIssuedUid).toBeGreaterThanOrEqual(row.uid)
  }
})

// Spec: IMPS-2391
it('should keep the current counter when a file with a higher uid is overlaid as the baseline', () => {
  const current = opened(fileOf({ ...scheduleOf(5), highestIssuedUid: 20 }))
  const incoming = opened(fileOf({ ...scheduleOf(5), resources: [{ uid: 30, name: 'Planner' }], highestIssuedUid: 2 }))
  const result = importDocument({
    current, incoming, format: 'grsJson', choice: 'baseline', isValidationPassed: true,
    isAnotherOpenInProgress: false, isUnsavedEditsDiscardConfirmed: true, defaultSettings: {}, importSessionId: COPY_ID, merge: null,
  })
  if (!result.ok) throw new Error(JSON.stringify(result.refusal))
  expect(result.document.scheduleData.highestIssuedUid).toBe(20)
  expect(result.document.scheduleData.baselineTasks).toHaveLength(5)
})

// Spec: FR-001, FR-095, BK-4
it('SCN-819 should issue uid 1 for the first task after the author starts anew', async () => {
  const built = await shellStage()
  await built.press(surfaceOfEntrance('IC-98'), 'IC-98')
  const fresh = built.loop.document()
  expect(fresh.scheduleData).toMatchObject({ highestIssuedUid: 0 })
  expect(fresh.scheduleData.tasks ?? []).toEqual([])
  const api = installAgentApi({ ...built.loop.agentApiSeams(), writerName: 'Agent', schemaVersion: TEMPLATE.grsJsonVersion })
  const taskGroupId = fresh.scheduleData.taskGroups![0]!.id
  expect(api.applyCommands({ commands: [{ ...DRAW, taskGroupId }], expectedStamp: api.readStamp() })).toMatchObject({ isAccepted: true, createdUids: [1] })
  expect(built.loop.document().scheduleData.tasks).toMatchObject([{ uid: 1 }])
})

// Spec: IMPS-2391
it.each([undefined, 1])('SCN-810 should tell nothing on the screen when it raises the counter %s', async (counter) => {
  const built = await shellStage()
  const schedule = { ...scheduleOf(5), ...counter === undefined ? {} : { highestIssuedUid: counter } }
  await replaceWith(built, built.file('plan.json', new TextEncoder().encode(fileOf(schedule))))
  expect(built.loop.document().scheduleData).toMatchObject({ highestIssuedUid: 5 })
  expect(built.last().notifications).toEqual([])
  expect(built.last().confirmation).toBeNull()
})

/** @purity pure */
function mergedWith(current: Document, incoming: Document): ImportOutcome {
  return importDocument({
    current, incoming, format: 'grsJson', choice: 'merge', isValidationPassed: true,
    isAnotherOpenInProgress: false, isUnsavedEditsDiscardConfirmed: true, defaultSettings: {},
    importSessionId: COPY_ID, merge: { mapping: { kind: 'allDifferent' } },
  })
}

/** @purity pure */
function acceptedMerge(current: Document, incoming: Document): Document {
  const result = mergedWith(current, incoming)
  if (!result.ok) throw new Error(JSON.stringify(result.refusal))
  opened(jsonFromDocument(result.document))
  return result.document
}

const UID_LIMIT_WORDS = {
  text: {
    ja: 'UID が上限を超えるので、ファイルを合流していません。文書は変わっていません',
    en: 'GRS did not merge the file, because the merge needs a UID above the limit. The document is unchanged.',
  },
  nextStep: {
    ja: 'UID の大きいファイルの UID を 1 から付け直してから、もう一度合流させてください',
    en: 'Renumber the UIDs from 1 in the file with the large UIDs, then merge the file again.',
  },
}
const FILE_TO_MERGE = fileOf({ ...scheduleOf(5, 'B'), highestIssuedUid: 5 })

// Spec: FR-056, FR-001, MG-19
it('SCN-844 should refuse a merge that needs five uids when four are left', () => {
  const current = opened(fileOf({ ...scheduleOf(5, 'A'), highestIssuedUid: MAX_UID - 4 }))
  const what = `the merge needs 5 uid(s), but 4 uid(s) are left, because the last uid is ${MAX_UID}`
  expect(mergedWith(current, opened(FILE_TO_MERGE))).toEqual({ ok: false, refusal: { reason: 'uidLimitReached', rule: 'MG-19', what } })
})

// Spec: FR-056, FR-001, MG-19, OP-20, RS-146, NT-6
it.each([0, 1])('SCN-844 should tell RS-146 once and keep the document, stamp, history and save target after %s edits', async (edits) => {
  const built = await shellStage()
  const plan = built.file('plan.json', new TextEncoder().encode(fileOf({ ...scheduleOf(5, 'A'), highestIssuedUid: MAX_UID - 4 })))
  await replaceWith(built, plan)
  const opening = built.loop.document()
  const api = installAgentApi({ ...built.loop.agentApiSeams(), writerName: 'Agent', schemaVersion: TEMPLATE.grsJsonVersion })
  for (const name of ['First', 'Second'].slice(0, edits * 2)) {
    const command = { type: 'editTask', taskUid: 1, set: { name } } as const
    expect(api.applyCommands({ commands: [command], expectedStamp: api.readStamp() })).toMatchObject({ isAccepted: true })
  }
  if (edits > 0) await built.key(keyOfRow('SK-6'))
  const before = built.loop.document()
  const stamp = api.readStamp()
  expect(built.loop.hasUnsavedEdits()).toBe(edits > 0)

  await built.open(built.file('other.json', new TextEncoder().encode(FILE_TO_MERGE)))
  await built.press(OPEN_CHOOSER(), 'IC-72')
  await built.press(partName('U-61'), 'IC-96')
  await closeImportReport(built)

  expect(built.last().notifications.flatMap((one) => one.raisedNotifications.map(({ reason }) => reason))).toEqual(['RS-146'])
  expect(reasonWords('RS-146')).toMatchObject(UID_LIMIT_WORDS)
  expect(JSON.stringify(built.last().notifications)).toContain(UID_LIMIT_WORDS.text.ja)
  expect(JSON.stringify(built.last().notifications)).toContain(UID_LIMIT_WORDS.nextStep.ja)
  expect(built.loop.document()).toEqual(before)
  expect(built.loop.document().scheduleData.highestIssuedUid).toBe(MAX_UID - 4)
  expect(api.readStamp()).toEqual(stamp)
  expect(built.loop.hasUnsavedEdits()).toBe(edits > 0)
  if (edits > 0) {
    await built.key(keyOfRow('SK-7'))
    expect(built.loop.document().scheduleData.tasks![0]!.name).toBe('Second')
    await built.key(keyOfRow('SK-6'))
    await built.key(keyOfRow('SK-6'))
  }
  expect(built.loop.document().scheduleData).toEqual(opening.scheduleData)
  await built.save()
  expect(built.written).toEqual(['plan.json'])
})

// Spec: FR-056, FR-001, MG-19, MG-20
it('SCN-845 should accept a merge that uses exactly the uids left', () => {
  const current = opened(fileOf({ ...scheduleOf(5, 'A'), highestIssuedUid: MAX_UID - 5 }))
  const { tasks, highestIssuedUid } = acceptedMerge(current, opened(FILE_TO_MERGE)).scheduleData
  expect(tasks!.map((row) => row.name).sort()).toEqual(['A1', 'A2', 'A3', 'A4', 'A5', 'B1', 'B2', 'B3', 'B4', 'B5'])
  expect(highestIssuedUid).toBe(MAX_UID)
})

/** @purity pure */
function fileWithB7(list: 'tasks' | 'resources' | 'assignments' | 'calendars'): Document {
  const { tasks = [], ...schedule } = scheduleOf(5)
  const rows = {
    tasks: { tasks: [{ ...tasks[0]!, uid: 7, name: 'B7' }] },
    resources: { tasks, resources: [{ uid: 7, name: 'B7' }] },
    assignments: { tasks, assignments: [{ uid: 7, taskUid: 1 }] },
    calendars: { tasks, calendars: [...SCHEDULE.calendars!, { ...SCHEDULE.calendars![0]!, uid: 7, name: 'B7' }] },
  }
  return opened(fileOf({ ...schedule, ...rows[list], highestIssuedUid: 7 }))
}

// Spec: FR-056, FR-022, MG-20
it.each([
  ['passthroughTasks', 'UID', 'tasks'],
  ['passthroughAssignments', 'TaskUID', 'tasks'],
  ['passthroughResources', 'UID', 'resources'],
  ['passthroughAssignments', 'ResourceUID', 'resources'],
  ['passthroughCalendars', 'UID', 'calendars'],
  ['passthroughAssignments', 'UID', 'assignments'],
] as const)('SCN-846 should give a new uid to an added row that meets a row of %s with the %s 7 in %s', (key, element, list) => {
  const current = opened(fileOf({ ...scheduleOf(5), [key]: [{ mspdiElement: { [element]: '7' } }], highestIssuedUid: 7 }))
  const held = new Set((current.scheduleData[list] ?? []).map((row) => row.uid))
  const merged = acceptedMerge(current, fileWithB7(list)).scheduleData
  const added = merged[list]!.filter((row) => !held.has(row.uid))
  expect(added).toHaveLength(1)
  expect(added[0]!.uid).toBeGreaterThan(7)
  expect(merged.highestIssuedUid).toBeGreaterThanOrEqual(added[0]!.uid)
  expect(merged[key]).toEqual(current.scheduleData[key])
})

// Spec: MG-20
it.each([
  ['passthroughResources', 'UID', 'tasks'], ['passthroughAssignments', 'ResourceUID', 'tasks'],
  ['passthroughTasks', 'UID', 'resources'], ['passthroughAssignments', 'TaskUID', 'resources'],
] as const)('should keep the uid 7 of an added row when only a row of another kind holds it: %s %s, %s', (key, element, list) => {
  const current = opened(fileOf({ ...scheduleOf(5), [key]: [{ mspdiElement: { [element]: '7' } }], highestIssuedUid: 7 }))
  expect(acceptedMerge(current, fileWithB7(list)).scheduleData[list]!.map((row) => row.uid)).toContain(7)
})

// Spec: FR-056, FR-015, MG-20
it.each([
  ['Design', 'Trial', false], ['Design', 'Design', true], [undefined, undefined, true], ['Design', undefined, false], [undefined, 'Trial', false],
] as const)('SCN-847 should keep the baseline of the deleted task %s for the added task %s: %s', (deletedName, addedName, isKept) => {
  const { tasks, ...schedule } = scheduleOf(5)
  const { name: _name, ...fifth } = tasks![4]!
  const named = (name: string | undefined) => name === undefined ? fifth : { ...fifth, name }
  const before = opened(fileOf({ ...schedule, tasks: [...tasks!.slice(0, 4), named(deletedName)] }))
  const current = edited(edited(before, { type: 'copyPlanToBaselineTasks' }), { type: 'deleteTask', taskUid: 5 })
  const merged = acceptedMerge(current, opened(fileOf({ ...schedule, tasks: [named(addedName)] }))).scheduleData
  const added = merged.tasks!.at(-1)!
  expect(added.name).toBe(addedName)
  expect(added.uid).toBe(isKept ? 5 : 6)
  expect(merged.baselineTasks).toEqual(current.scheduleData.baselineTasks)
  expect(merged.baselineTasks!.some((row) => row.uid === added.uid)).toBe(isKept)
})
