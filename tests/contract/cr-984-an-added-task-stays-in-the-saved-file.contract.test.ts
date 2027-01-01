// File: cr-984-an-added-task-stays-in-the-saved-file.contract.test: CR-984: a row added to a file whose highestIssuedUid is too low stays in the saved file (SCN-810 to SCN-819).

import { afterEach, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { documentFromJson, jsonFromDocument, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import type { ScheduleData } from '../../src/entity/document-model/schedule/schedule'
import { startedDocumentOf } from '../../src/framework/single-html-shell/action-carry-out'
import emptyDocument from '../../src/framework/single-html-shell/empty-document.json'
import { editDocument, type DocumentCommand } from '../../src/use-case/edit-document/edit-document'
import { importDocument } from '../../src/use-case/import-document/import-document'
import { validateImportedDocument } from '../../src/use-case/validate-imported-document/validate-imported-document'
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
  return JSON.stringify({ ...TEMPLATE, scheduleData })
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
    ok: true, clampedCount: 0, isUidLimitReached: expected === MAX_UID, document: { scheduleData: { highestIssuedUid: expected } },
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
  ['new assignee', SMALL, [ADD_RESOURCE, { ...ASSIGN, resourceUid: 6 }], { resources: 1, assignments: 1 }],
  ['assignment', SMALL, [ASSIGN], { assignments: 1 }],
  ['calendar', SMALL, [CHANGE_DAYS], { calendars: 1 }],
  ['template draw', LOW, [DRAW], { tasks: 1 }],
  ['template paste', NUMBERED, [PASTE], { tasks: 1, assignments: 1 }],
  ['template group', NUMBERED, [groupCopy(GROUP_WITH_FIFTEEN_TASKS)], { tasks: 15, taskGroups: 1, assignments: 15 }],
  ['template resource', NUMBERED, [ADD_RESOURCE], { resources: 1 }],
  ['template assignment', NUMBERED, [ASSIGN], { assignments: 1 }],
  ['template calendar', FALLBACK, [CHANGE_DAYS], { calendars: 1 }],
]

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
    expect(originals.map((row) => byUid.get(row.uid))).toEqual(originals)
    expect(after.scheduleData[key]!.map((row) => byUid.get(row.uid))).toEqual(after.scheduleData[key])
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
function applyAsAgent(highestIssuedUid: number, command: DocumentCommand, schedule = SCHEDULE) {
  const { loop } = exportStage({ ...TEMPLATE, scheduleData: { ...schedule, highestIssuedUid } })
  const api = installAgentApi({ ...loop.agentApiSeams(), writerName: 'Agent', schemaVersion: TEMPLATE.grsJsonVersion })
  const before = structuredClone(loop.document())
  const expectedStamp = api.readStamp()
  const outcome = api.applyCommands({ commands: [command], expectedStamp })
  return { before, expectedStamp, outcome, after: loop.document(), stamp: api.readStamp() }
}

// Spec: FR-028, FR-064, FR-001
it('SCN-817 should accept a task and assignment that use the last two uids', () => {
  const { outcome, after } = applyAsAgent(MAX_UID - 2, PASTE)
  expect(outcome).toMatchObject({ isAccepted: true })
  expect(after.scheduleData.highestIssuedUid).toBe(MAX_UID)
  expect(after.scheduleData.tasks).toHaveLength(1001)
  expect(after.scheduleData.assignments).toHaveLength(947)
  expect(after.scheduleData.tasks!.at(-1)!.uid).toBe(MAX_UID - 1)
  expect(after.scheduleData.assignments!.at(-1)).toMatchObject({ uid: MAX_UID, taskUid: MAX_UID - 1 })
})

// Spec: FR-028, FR-064, FR-001
it.each([MAX_UID - 1, MAX_UID])('SCN-813 should refuse a two-uid paste at %i without changing the document or stamp', (uid) => {
  const { before, expectedStamp, outcome, after, stamp } = applyAsAgent(uid, PASTE)
  expect(outcome).toMatchObject({ isAccepted: false, refusal: { commandRefusals: [{ reason: 'uidLimitReached' }] } })
  expect(after).toEqual(before)
  expect(stamp).toEqual(expectedStamp)
})

// Spec: FR-028, FR-064, FR-001, IMPS-2392
it.each([scheduleOf(5), SCHEDULE])('SCN-814 should refuse a duplicate task key and keep the document and stamp (case %#)', (schedule) => {
  const { before, expectedStamp, outcome, after, stamp } = applyAsAgent(1, DRAW, schedule)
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
function threeCopies<Row>(row: Row): readonly Row[] {
  return [row, structuredClone(row), row]
}

// Spec: FR-024, IMPS-2390
it('SCN-815 should write all three rows in each of the twelve schedule arrays unchanged', () => {
  const boxes = documentWith([commentRow()], [highlightRow()]).scheduleData
  const rows = {
    tasks: threeCopies(SCHEDULE.tasks![0]!), taskGroups: threeCopies(GROUP),
    resources: threeCopies(SCHEDULE.resources![0]!), assignments: threeCopies(SCHEDULE.assignments![0]!),
    calendars: threeCopies(SCHEDULE.calendars![0]!), baselineTasks: threeCopies({ uid: 1, ...PLAN }),
    highlightBoxes: threeCopies(boxes.highlightBoxes![0]!), commentBoxes: threeCopies(boxes.commentBoxes![0]!),
    passthroughTasks: threeCopies(carried('5')), passthroughResources: threeCopies(carried('6')),
    passthroughAssignments: threeCopies(carried('7')), passthroughCalendars: threeCopies(carried('8')),
  }
  const scheduleData: ScheduleData = { ...SCHEDULE, ...rows }
  const text = jsonFromDocument({ ...TEMPLATE, scheduleData })
  const saved = JSON.parse(text)
  expect(saved.scheduleData).toEqual(scheduleData)
  expect(() => opened(text)).toThrow('IV-1')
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
it('SCN-819 should issue uid 1 for the first task in a newly started document', () => {
  const bundled = documentFromJson(JSON.stringify(emptyDocument))
  if (!bundled.ok) throw new Error(JSON.stringify(bundled.faults))
  const fresh = startedDocumentOf(bundled.document, PLAN.start, 'UTC+00:00')
  expect(fresh.scheduleData.highestIssuedUid).toBe(0)
  expect(edited(fresh, DRAW).scheduleData.tasks).toMatchObject([{ uid: 1 }])
})
