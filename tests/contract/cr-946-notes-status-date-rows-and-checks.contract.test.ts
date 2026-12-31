// File: cr-946-notes-status-date-rows-and-checks.contract.test: CR-946: SCN-250 to SCN-257, editTaskNotes, setStatusDateToNow, readTasks and validateDocument through the Agent API of a page.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { documentChecksOf } from '../../src/adapter/agent-api-endpoint/task-rows-answer'
import { jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import type { Task } from '../../src/entity/document-model/schedule/schedule'
import { documentOf, readJson } from './codex-uat-stage'
import { exportStage, restoreAnimationFrames } from './w3-t3-frame-stage'

const NOW = '2026-12-29T20:15:42Z'
const NOW_IN_DOCUMENT = '2026-12-30T05:15:00'
const BASIC = 1
const TEST = 2
const GONE = 99
const FINISH_TO_START = 1
const NOTES_MAX_LENGTH = 65535
const BASIC_PLAN = { start: '2027-01-04T08:00:00', finish: '2027-01-08T17:00:00' }
const TEST_PLAN = { start: '2027-01-11T08:00:00', finish: '2027-01-12T17:00:00' }
const STATUS_DATE = '2027-01-02T17:00:00'

type Loose = Record<string, unknown>
type TaskPatch = Partial<Task>

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(NOW) })
})

afterEach(() => {
  vi.useRealTimers()
  restoreAnimationFrames()
})

interface Patches {
  readonly basic?: TaskPatch
  readonly test?: TaskPatch
  readonly statusDate?: string | null
}

// Why: table T-019 PA-2 gives a started, unfinished task its actualStop; the stop at the start adds no actual
// date after now, so each case keeps the dates it is about.
const withStopAtStart = (patch: Loose): Loose =>
  typeof patch['actualStart'] === 'string' && patch['actualFinish'] === undefined && patch['actualStop'] === undefined
    ? { ...patch, actualStop: patch['actualStart'] }
    : patch

function twoTasks({ basic = {}, test = {}, statusDate = STATUS_DATE }: Patches = {}): Document {
  const base = documentOf('CR-946', { uid: BASIC, ...BASIC_PLAN })
  const first = base.scheduleData.tasks?.[0] as Task
  const { statusDate: _held, ...project } = base.scheduleData.project ?? {}
  return readJson(jsonFromDocument({
    ...base,
    scheduleData: {
      ...base.scheduleData,
      scheduleDataTimeZone: { utcOffset: '+09:00' },
      project: statusDate === null ? project : { ...project, statusDate },
      tasks: [
        { ...first, name: 'Basic design', ...withStopAtStart(basic) },
        { ...first, uid: TEST, name: 'Integration test', siblingIndex: 1, ...TEST_PLAN, ...withStopAtStart(test) },
      ],
    },
  }))
}

// Why: GRS JSON refuses an actualFinish without actualStart (table T-019, RS-120), so the case lays it on a
// document already read; the check of IMPS-2164 still counts such a task held in memory.
function withActualFinishAlone(document: Document): Document {
  const [basic, ...rest] = document.scheduleData.tasks ?? []
  return { ...document, scheduleData: { ...document.scheduleData, tasks: [{ ...basic, actualFinish: '2026-12-20T17:00:00' } as Task, ...rest] } }
}

async function pageOf(document: Document) {
  const stage = exportStage(document)
  const api = installAgentApi({ ...stage.loop.agentApiSeams(), writerName: 'plan-assistant', schemaVersion: '2.0.0' } as never)
  await stage.pointAt(3, 3)
  return {
    api,
    document: () => stage.loop.document(),
    taskOf: (uid: number) => stage.loop.document().scheduleData.tasks?.find((task) => task.uid === uid),
    send: async (...commands: readonly Loose[]): Promise<Loose> => {
      const outcome = api.applyCommands({ expectedStamp: api.readStamp(), commands } as never) as Loose
      await stage.pointAt(3, 3)
      return outcome
    },
  }
}

const readTasksAnswerOf = (page: Awaited<ReturnType<typeof pageOf>>, conditions: Loose = {}, offset?: number, limit?: number): Loose =>
  page.api.readTasks(...([
    conditions['taskUids'], conditions['progressStatuses'], conditions['overlapsRange'], conditions['isDelayedOnly'], conditions['columnKeys'], offset, limit,
  ] as unknown as Parameters<typeof page.api.readTasks>)) as unknown as Loose

const taskUidsOf = (answer: Loose) => (answer['tasks'] as readonly Loose[]).map((task) => task['taskUid'])

const checksOf = (page: Awaited<ReturnType<typeof pageOf>>, checkKinds?: readonly string[]) =>
  (page.api.validateDocument(checkKinds as never) as unknown as { checks: readonly Loose[] }).checks

const checkOf = (page: Awaited<ReturnType<typeof pageOf>>, kind: string) =>
  checksOf(page).find((check) => check['checkKind'] === kind)

// Spec: IMPS-2150, IMPS-2151, IMPS-2152, IMPS-2153, IMPS-2154, UN-24, CM-123
describe('editTaskNotes edits a part of the notes (FR-386)', () => {
  it('SCN-250 replaces a part, then adds text before and after, and one undo takes it back', async () => {
    const page = await pageOf(twoTasks({ test: { notes: 'Owner: open' } }))
    const outcome = await page.send({
      type: 'editTaskNotes', taskUid: TEST,
      prependedText: '[12-29] checked', appendedText: 'Started',
      replacements: [{ oldText: 'open', newText: 'settled' }],
    })
    expect(outcome['isAccepted']).toBe(true)
    expect(page.taskOf(TEST)?.notes).toBe('[12-29] checked\nOwner: settled\nStarted')
    expect(page.api.undoEdit(page.api.readStamp()).isAccepted).toBe(true)
    expect(page.taskOf(TEST)?.notes).toBe('Owner: open')
  })

  it.each([
    ['SCN-251 a text that occurs twice', 'done, then done'],
    ['SCN-252 a text that does not occur', 'nothing yet'],
  ])('%s refuses the whole batch', async (_name, notes) => {
    const page = await pageOf(twoTasks({ test: { notes } }))
    const before = JSON.stringify(page.document())
    const outcome = await page.send(
      { type: 'editTask', taskUid: BASIC, set: { name: 'Renamed' } },
      { type: 'editTaskNotes', taskUid: TEST, replacements: [{ oldText: 'done', newText: 'open' }] },
    )
    expect(outcome['isAccepted']).toBe(false)
    expect(JSON.stringify(page.document())).toBe(before)
  })

  it('counts a place that overlaps the place before it as a second place', async () => {
    const page = await pageOf(twoTasks({ test: { notes: 'aaa' } }))
    expect((await page.send({ type: 'editTaskNotes', taskUid: TEST, replacements: [{ oldText: 'aa', newText: 'b' }] }))['isAccepted']).toBe(false)
  })

  it('applies each replacement to the result of the one before', async () => {
    const page = await pageOf(twoTasks({ test: { notes: 'one' } }))
    await page.send({ type: 'editTaskNotes', taskUid: TEST, replacements: [{ oldText: 'one', newText: 'two' }, { oldText: 'two', newText: 'three' }] })
    expect(page.taskOf(TEST)?.notes).toBe('three')
  })

  it.each([
    ['empty notes take the text alone', undefined, { appendedText: 'First' }, 'First'],
    ['a line break already there is not doubled', 'Held\n', { appendedText: 'Next' }, 'Held\nNext'],
    ['a line break in the added text is not doubled', 'Held', { prependedText: 'New\n' }, 'New\nHeld'],
    ['replaced notes that end empty leave the task', 'Held', { replacements: [{ oldText: 'Held', newText: '' }] }, undefined],
    ['a $ in the new text stays as written', 'Held', { replacements: [{ oldText: 'Held', newText: '$& $1' }] }, '$& $1'],
  ])('%s', async (_name, notes, edit, expected) => {
    const page = await pageOf(twoTasks({ test: notes === undefined ? {} : { notes } }))
    expect((await page.send({ type: 'editTaskNotes', taskUid: TEST, ...edit }))['isAccepted']).toBe(true)
    expect(page.taskOf(TEST)?.notes).toBe(expected)
  })

  it('joins with the line break the notes already use', async () => {
    const page = await pageOf(twoTasks({ test: { notes: 'One\r\nTwo' } }))
    await page.send({ type: 'editTaskNotes', taskUid: TEST, appendedText: 'Three' })
    expect(page.taskOf(TEST)?.notes).toBe('One\r\nTwo\r\nThree')
  })

  it.each([
    ['no edit', {}],
    ['an empty list of replacements', { replacements: [] }],
    ['an empty prependedText', { prependedText: '' }],
    ['an empty appendedText', { appendedText: '' }],
    ['an empty oldText', { replacements: [{ oldText: '', newText: 'a' }] }],
    ['notes past the length', { appendedText: 'a'.repeat(NOTES_MAX_LENGTH) }],
  ])('refuses %s', async (_name, edit) => {
    const page = await pageOf(twoTasks({ test: { notes: 'Held' } }))
    expect((await page.send({ type: 'editTaskNotes', taskUid: TEST, ...edit }))['isAccepted']).toBe(false)
    expect(page.taskOf(TEST)?.notes).toBe('Held')
  })
})

// Spec: IMPS-2155, IMPS-2156, UN-25, CM-124
describe('setStatusDateToNow writes the time of the write (FR-387)', () => {
  it.each([['a held status date', STATUS_DATE], ['no status date', null]])('SCN-253 Given %s, Then the status date is now in the zone of the document, cut to the minute', async (_name, statusDate) => {
    const page = await pageOf(twoTasks({ statusDate }))
    expect((await page.send({ type: 'setStatusDateToNow' }))['isAccepted']).toBe(true)
    expect(page.document().scheduleData.project?.statusDate).toBe(NOW_IN_DOCUMENT)
    expect(page.document().scheduleData.project?.title).toBe(twoTasks().scheduleData.project?.title)
    expect(page.api.undoEdit(page.api.readStamp()).isAccepted).toBe(true)
    expect(page.document().scheduleData.project?.statusDate).toBe(statusDate ?? undefined)
  })

  it('refuses a time outside the accepted days', async () => {
    const page = await pageOf(twoTasks())
    vi.setSystemTime(new Date('2300-01-01T00:00:00Z'))
    expect((await page.send({ type: 'setStatusDateToNow' }))['isAccepted']).toBe(false)
    expect(page.document().scheduleData.project?.statusDate).toBe(STATUS_DATE)
  })
})

// Spec: AM-39, AV-45, AV-46, IMPS-2157, IMPS-2158, IMPS-2159, IMPS-2160, IMPS-2161, IMPS-2162, IMPS-2176
describe('readTasks returns the tasks that meet every condition (FR-388)', () => {
  it('SCN-254 returns the chosen columns and names the uid of no task', async () => {
    const page = await pageOf(twoTasks({ test: { notes: 'Held' } }))
    const stamp = JSON.stringify(page.api.readStamp())
    const answer = readTasksAnswerOf(page, { taskUids: [TEST, GONE], columnKeys: ['notes'] })
    expect(answer).toMatchObject({ isAccepted: true, tasks: [{ taskUid: TEST, notes: 'Held' }], matchingTaskCount: 1, nextOffset: null, missingTaskUids: [GONE] })
    expect(Object.keys((answer['tasks'] as readonly Loose[])[0] ?? {})).toEqual(['taskUid', 'notes'])
    expect(JSON.stringify(page.api.readStamp())).toBe(stamp)
  })

  it('returns every task without a condition, and leaves the notes out unless they are named', async () => {
    const page = await pageOf(twoTasks({ test: { notes: 'Held' } }))
    const answer = readTasksAnswerOf(page)
    expect(taskUidsOf(answer)).toEqual([BASIC, TEST])
    expect((answer['tasks'] as readonly Loose[])[1]).not.toHaveProperty('notes')
    expect((answer['tasks'] as readonly Loose[])[1]).toMatchObject({ taskName: 'Integration test', ...TEST_PLAN, progressStatus: 'notStarted' })
  })

  it('counts every matching task across all pages', async () => {
    const page = await pageOf(twoTasks())
    expect(readTasksAnswerOf(page, {}, 0, 1)).toMatchObject({ matchingTaskCount: 2, offset: 0, nextOffset: 1 })
    expect(readTasksAnswerOf(page, {}, 1, 1)).toMatchObject({ matchingTaskCount: 2, offset: 1, nextOffset: null })
  })

  it('SCN-255 keeps a task that is past its planned start and not started', async () => {
    const page = await pageOf(twoTasks({ statusDate: '2027-01-06T17:00:00' }))
    expect(taskUidsOf(readTasksAnswerOf(page, { isDelayedOnly: true }))).toEqual([BASIC])
  })

  it('refuses isDelayedOnly without a status date', async () => {
    const page = await pageOf(twoTasks({ statusDate: null }))
    expect(readTasksAnswerOf(page, { isDelayedOnly: true })).toMatchObject({ isAccepted: false, refusal: { reason: 'malformedRequest', jsonPointer: '/isDelayedOnly' } })
  })

  it.each([
    ['on the start of the range', '2027-01-11T08:00:00', '2027-01-12T00:00:00', [TEST]],
    ['on the finish of the range', '2027-01-10T00:00:00', '2027-01-11T08:00:00', []],
  ])('keeps a milestone %s', async (_name, start, finish, expected) => {
    const moment = '2027-01-11T08:00:00'
    const { grs, ...held } = twoTasks().scheduleData.tasks?.[1] as Task
    const { taskShape: _shape, ...style } = grs.style as unknown as Loose
    const milestone = { ...held, milestone: true, start: moment, finish: moment, grs: { ...grs, style: { ...style, milestoneShape: 'diamond' } } } as unknown as TaskPatch
    const page = await pageOf(twoTasks({ test: milestone }))
    expect(taskUidsOf(readTasksAnswerOf(page, { overlapsRange: { start, finish } }))).toEqual(expected)
  })

  it('returns an empty task page past the last match', async () => {
    const page = await pageOf(twoTasks())
    expect(readTasksAnswerOf(page, {}, 5, 1)).toMatchObject({ tasks: [], matchingTaskCount: 2, nextOffset: null })
  })

  it.each([
    ['SCN-256 a task that starts as the range ends is out', { start: '2027-01-09T00:00:00', finish: '2027-01-11T08:00:00' }, []],
    ['a task that starts one minute before the range ends is in', { start: '2027-01-09T00:00:00', finish: '2027-01-11T08:01:00' }, [TEST]],
    ['a task that finishes as the range starts is out', { start: '2027-01-12T17:00:00', finish: '2027-01-20T00:00:00' }, []],
    ['a range inside a task keeps the task', { start: '2027-01-05T00:00:00', finish: '2027-01-06T00:00:00' }, [BASIC]],
  ])('%s', async (_name, overlapsRange, expected) => {
    const page = await pageOf(twoTasks())
    expect(taskUidsOf(readTasksAnswerOf(page, { overlapsRange }))).toEqual(expected)
  })

  it('joins the conditions with and, and the values of one condition with or', async () => {
    const page = await pageOf(twoTasks({ basic: { actualStart: '2027-01-04T08:00:00' } }))
    expect(taskUidsOf(readTasksAnswerOf(page, { progressStatuses: ['inProgress', 'notStarted'] }))).toEqual([BASIC, TEST])
    expect(taskUidsOf(readTasksAnswerOf(page, { progressStatuses: ['inProgress'], taskUids: [TEST] }))).toEqual([])
  })

  it.each([
    ['an unknown column', { columnKeys: ['nope'] }, '/columnKeys'],
    ['an unknown progress status', { progressStatuses: ['late'] }, '/progressStatuses'],
    ['a range that ends as it starts', { overlapsRange: { start: STATUS_DATE, finish: STATUS_DATE } }, '/overlapsRange'],
    ['a range that is no date-time', { overlapsRange: { start: 'soon', finish: STATUS_DATE } }, '/overlapsRange'],
    ['uids that are no list', { taskUids: TEST }, '/taskUids'],
  ])('refuses %s as malformed', async (_name, conditions, jsonPointer) => {
    const page = await pageOf(twoTasks())
    expect(readTasksAnswerOf(page, conditions)).toMatchObject({ isAccepted: false, refusal: { reason: 'malformedRequest', jsonPointer } })
  })
})

// Spec: AM-40, AV-48, AV-49, IMPS-2163, IMPS-2164, IMPS-2165, IMPS-2166, IMPS-2167, IMPS-2168, IMPS-2169, IMPS-2177
describe('validateDocument counts the problems of each check (FR-389)', () => {
  it('runs every check in one order and finds nothing in a sound document', async () => {
    const page = await pageOf(twoTasks())
    const stamp = JSON.stringify(page.api.readStamp())
    expect(checksOf(page)).toEqual([
      'schemaViolation', 'documentInvalid', 'actualFinishBeforeActualStart', 'actualFinishWithoutActualStart',
      'actualDateAfterNow', 'plannedStartBeforePredecessorFinish', 'plannedFinishPassedWithoutActualFinish',
    ].map((checkKind) => ({ checkKind, hasRun: true, problemCount: 0, problemTaskUids: [] })))
    expect(JSON.stringify(page.api.readStamp())).toBe(stamp)
  })

  it('SCN-257 finds an actual date after now, though the status date is later still', async () => {
    const page = await pageOf(twoTasks({ test: { actualStart: '2026-12-31T08:00:00' } }))
    expect(checkOf(page, 'actualDateAfterNow')).toMatchObject({ problemCount: 1, problemTaskUids: [TEST] })
  })

  it('compares days when the document hides the time of day, so a task finished today is no problem', async () => {
    const actualStart = '2026-12-30T08:00:00'
    const hidden = twoTasks({ basic: { actualStart, actualFinish: '2026-12-30T17:00:00' }, test: { actualStart: '2026-12-31T08:00:00' } })
    const page = await pageOf({ ...hidden, documentSettings: { ...hidden.documentSettings, isTimeOfDayVisible: false } })
    expect(checkOf(page, 'actualDateAfterNow')).toMatchObject({ problemTaskUids: [TEST] })
  })

  it('reads now in the zone of the document when the document shows the time: the minute of now is not after now', async () => {
    const shown = twoTasks({ basic: { actualStart: NOW_IN_DOCUMENT }, test: { actualStart: '2026-12-30T05:16:00' } })
    const page = await pageOf({ ...shown, documentSettings: { ...shown.documentSettings, isTimeOfDayVisible: true } })
    expect(checkOf(page, 'actualDateAfterNow')).toMatchObject({ problemTaskUids: [TEST] })
  })

  it('counts a broken rule of the document, stops only the check that follows dependencies, and still finds reversed actual dates', () => {
    const document = twoTasks({ basic: { actualStart: '2026-12-22T08:00:00' } })
    const [basic, test] = document.scheduleData.tasks ?? []
    const broken: Document = { ...document, scheduleData: { ...document.scheduleData, tasks: [
      { ...basic, actualFinish: '2026-12-15T17:00:00' } as Task,
      { ...test, predecessorLinks: [{ predecessorUid: GONE, type: FINISH_TO_START }] } as unknown as Task,
    ] } }
    const checks = new Map(documentChecksOf(broken, [], NOW).map((check) => [check.checkKind, check]))
    expect(checks.get('documentInvalid')?.problemTaskUids).toEqual([BASIC, TEST])
    expect(checks.get('actualFinishBeforeActualStart')).toMatchObject({ hasRun: true, problemTaskUids: [BASIC] })
    expect(checks.get('plannedStartBeforePredecessorFinish')).toMatchObject({ hasRun: false, problemCount: null, problemTaskUids: [] })
  })

  // Spec: IMPS-2164, IMPS-2165, IMPS-767
  it('reads the actual end of an unfinished task at actualStop, and a date alone at the time of its side', () => {
    const shown = twoTasks({
      basic: { actualStart: '2026-12-22T18:00:00', actualStop: '2026-12-22T17:30:00' },
      test: { actualStart: '2026-12-30' },
    })
    const document: Document = { ...shown, documentSettings: { ...shown.documentSettings, isTimeOfDayVisible: true } }
    const checks = new Map(documentChecksOf(document, [], NOW).map((check) => [check.checkKind, check]))
    expect(checks.get('actualFinishBeforeActualStart'), 'IMPS-2164: actualStop ends the actual of an unfinished task').toMatchObject({ problemTaskUids: [BASIC] })
    expect(checks.get('actualDateAfterNow'), 'IMPS-767: 30 December alone starts at 08:00, after 05:15').toMatchObject({ problemTaskUids: [TEST] })
    const dated = twoTasks({ basic: { actualStart: '2026-12-22T10:00:00', actualFinish: '2026-12-22' } })
    const finished = new Map(documentChecksOf(dated, ['actualFinishBeforeActualStart'], NOW).map((check) => [check.checkKind, check]))
    expect(finished.get('actualFinishBeforeActualStart'), 'IMPS-767: 22 December alone finishes at 17:00').toMatchObject({ problemCount: 0 })
  })

  it('counts a date-time that is no real date in documentInvalid and compares it in no other check', () => {
    const unreal = '2026-02-30T08:00:00'
    const document = twoTasks({ statusDate: '2027-06-01T17:00:00' })
    const [basic, test] = document.scheduleData.tasks ?? []
    const broken: Document = { ...document, scheduleData: { ...document.scheduleData, tasks: [
      { ...basic, actualStart: unreal, actualFinish: '2026-12-01T17:00:00' } as Task,
      { ...test, finish: unreal } as Task,
    ] } }
    const checks = new Map(documentChecksOf(broken, [], NOW).map((check) => [check.checkKind, check]))
    expect(checks.get('documentInvalid')?.problemTaskUids).toEqual([BASIC, TEST])
    expect(checks.get('actualFinishBeforeActualStart')).toMatchObject({ hasRun: true, problemCount: 0 })
    expect(checks.get('actualDateAfterNow')).toMatchObject({ hasRun: true, problemCount: 0 })
    expect(checks.get('plannedFinishPassedWithoutActualFinish')).toMatchObject({ hasRun: true, problemCount: 0 })
  })

  it('names a uid once when two tasks share the uid, and counts both tasks', () => {
    const document = withActualFinishAlone(twoTasks())
    const [basic] = document.scheduleData.tasks ?? []
    const doubled: Document = { ...document, scheduleData: { ...document.scheduleData, tasks: [basic as Task, basic as Task] } }
    const check = documentChecksOf(doubled, ['actualFinishWithoutActualStart'], NOW)[0]
    expect(check).toMatchObject({ problemCount: 2, problemTaskUids: [BASIC] })
  })

  it('finds an actual finish without an actual start', async () => {
    const page = await pageOf(withActualFinishAlone(twoTasks()))
    expect(checkOf(page, 'actualFinishWithoutActualStart')).toMatchObject({ problemTaskUids: [BASIC] })
  })

  it.each([
    ['a predecessor that finishes after the start', { start: '2027-01-08T08:00:00' }, {}, [TEST]],
    ['a predecessor that finishes before the start', {}, {}, []],
    ['a lag that pushes past the start', {}, { linkLag: 48000, lagFormat: 7 }, [TEST]],
    ['a started successor', { start: '2027-01-08T08:00:00', actualStart: '2026-12-28T08:00:00' }, {}, []],
  ])('judges %s', async (_name, test, link, expected) => {
    const predecessorLinks = [{ predecessorUid: BASIC, type: FINISH_TO_START, ...link }] as unknown as NonNullable<Task['predecessorLinks']>
    const page = await pageOf(twoTasks({ test: { ...test, predecessorLinks } }))
    expect(checkOf(page, 'plannedStartBeforePredecessorFinish')).toMatchObject({ problemTaskUids: expected })
  })

  it('finds a planned finish before the status date without an actual finish', async () => {
    const page = await pageOf(twoTasks({ statusDate: '2027-01-11T17:00:00' }))
    expect(checkOf(page, 'plannedFinishPassedWithoutActualFinish')).toMatchObject({ problemCount: 1, problemTaskUids: [BASIC] })
  })

  it('says the finish check did not run without a status date', async () => {
    const page = await pageOf(twoTasks({ statusDate: null }))
    expect(checkOf(page, 'plannedFinishPassedWithoutActualFinish')).toEqual({
      checkKind: 'plannedFinishPassedWithoutActualFinish', hasRun: false, problemCount: null, problemTaskUids: [],
    })
  })

  it('runs only the named checks and refuses an unknown one', async () => {
    const page = await pageOf(twoTasks())
    expect(checksOf(page, ['actualDateAfterNow']).map((check) => check['checkKind'])).toEqual(['actualDateAfterNow'])
    expect(page.api.validateDocument(['nope'] as never)).toMatchObject({ isAccepted: false, refusal: { reason: 'malformedRequest', jsonPointer: '/checkKinds' } })
  })
})
