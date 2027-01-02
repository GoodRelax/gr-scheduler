// File: gr-scheduler-cli-rows-checks-and-differences.test: CR-946: the row, check and difference tools, the notes edit and the status date on GRS JSON files.

import { describe, expect, it } from 'vitest'

import sampleSchedule from '../../../sample-schedule/Three-Year Product Plan.json'
import { stampOf } from '../../../src/adapter/agent-api-endpoint/agent-api-answers'
import type { Document } from '../../../src/entity/document-model/document/document'
import { main, type CliIo } from '../../../tools/gr-scheduler-cli/gr-scheduler-cli-core'

const PLAN = 'Plan.json'
const EARLIER = 'Earlier.json'
const REQUEST = 'changes.json'
const NOW = '2028-09-19T10:00:42.765Z'
const TASK_UID = 2
const LINKED_UID = 47
const GONE_UID = 2147483647
const SAMPLE = JSON.stringify(sampleSchedule)
// Spec: IMPS-2175
// Why: the CR-949 manuscript words (actualStop, isSuspended); each sentence is printed once in a help text.
const EXPECTED_PERCENT_COMPLETE_SENTENCES = [
  'A task reaches completion only when `actualStart` and `actualFinish` have values.',
  '`actualStop` marks the last instant of actual work on an unfinished task.',
  'Only a suspended task has `isSuspended` set to true.',
  'When planned duration is zero, a finished task has a value of 100 and an unfinished task has a value of 0.',
]
const EXPECTED_READ_TASKS_SENTENCE = 'In the answer of `readTasks`, `progressStatus` is `finished` for a finished task.'

type Loose = Record<string, unknown>
type Task = NonNullable<Document['scheduleData']['tasks']>[number]

/** @purity pure */
function withTasks(change: (tasks: readonly Task[]) => readonly Task[]): string {
  const document = JSON.parse(SAMPLE) as Document
  return JSON.stringify({ ...document, scheduleData: { ...document.scheduleData, tasks: change(document.scheduleData.tasks ?? []) } })
}

/** @purity pure */
function withTask(uid: number, patch: (task: Task) => Task): string {
  return withTasks((tasks) => tasks.map((task) => task.uid === uid ? patch(task) : task))
}

/** @purity non-pure */
function cliOver(texts: Readonly<Record<string, string>>) {
  const files = new Map(Object.entries({ [PLAN]: SAMPLE, ...texts }))
  const stdout: string[] = []
  const stderr: string[] = []
  const io: CliIo = {
    resolveFilePath: (path) => path,
    readStdin: () => '',
    /** @purity semi-pure-mutable */
    readFile(path) {
      const text = files.get(path)
      if (text === undefined) throw new Error(`missing ${path}`)
      return text
    },
    /** @purity semi-pure-mutable */
    readScheduleSnapshot(path) {
      return {
        bytes: Buffer.from(io.readFile(path)),
        identity: { device: 1n, inode: 1n },
        owner: { uid: 0, gid: 0 },
        mode: 0o644,
      }
    },
    /** @purity non-pure */
    writeFileIfUnchanged({ path, snapshot }, replacement) {
      if (files.get(path) !== snapshot.bytes.toString('utf8')) return { kind: 'fileChanged' }
      files.set(path, replacement)
      return { kind: 'published' }
    },
    deleteOldAutoBackups: () => ({ deletedNames: [], undeletedNames: [] }),
    /** @purity pure */
    writeExport() {
      throw new Error('unexpected export')
    },
    writeStdout: (line) => { stdout.push(line) },
    writeStderr: (line) => { stderr.push(line) },
    readCurrentTime: () => new Date(NOW),
  }
  return {
    files, stdout, stderr,
    run: (...args: readonly string[]) => main(args, io),
    answer: () => JSON.parse(stdout.join('\n')) as Loose,
  }
}

const request = (...commands: readonly Loose[]) => ({
  [REQUEST]: JSON.stringify({ expectedStamp: stampOf(JSON.parse(SAMPLE) as Document), commands }),
})
const taskIn = (text: string | undefined, uid: number) =>
  (JSON.parse(text ?? '{}') as Document).scheduleData.tasks?.find((task) => task.uid === uid)

describe('readTasks on a file (FR-388)', () => {
  it('SCN-254 returns the chosen columns of the named tasks and leaves the file alone', async () => {
    const cli = cliOver({ [PLAN]: withTask(TASK_UID, (task) => ({ ...task, notes: 'Held' })) })
    const before = cli.files.get(PLAN)
    expect(await cli.run('readTasks', PLAN, '--taskUids', `${TASK_UID},${GONE_UID}`, '--columnKeys', 'notes')).toBe(0)
    expect(cli.answer()).toMatchObject({ tasks: [{ taskUid: TASK_UID, notes: 'Held' }], matchingTaskCount: 1, missingTaskUids: [GONE_UID] })
    expect(cli.files.get(PLAN)).toBe(before)
  })

  it('takes the range as inline JSON and refuses an unknown column as a usage error', async () => {
    const cli = cliOver({})
    expect(await cli.run('readTasks', PLAN, '--overlapsRange', '{"start":"1990-01-01T00:00:00","finish":"1990-01-02T00:00:00"}')).toBe(0)
    expect(cli.answer()).toMatchObject({ tasks: [], matchingTaskCount: 0 })
    expect(await cliOver({}).run('readTasks', PLAN, '--columnKeys', 'nope')).toBe(2)
  })
})

describe('validateDocument on a file (FR-389)', () => {
  it('SCN-258 counts every schema fault, not the first five, and says the other checks did not run', async () => {
    const broken = withTasks((tasks) => tasks.map((task, index) => index < 7 ? { ...task, start: 7 } as unknown as Task : task))
    const cli = cliOver({ [PLAN]: broken })
    expect(await cli.run('validateDocument', PLAN)).toBe(0)
    const [schemaViolation, ...others] = cli.answer()['checks'] as readonly Loose[]
    expect(schemaViolation).toMatchObject({ checkKind: 'schemaViolation', hasRun: true, problemCount: 7 })
    expect(others).toHaveLength(6)
    for (const check of others) expect(check).toMatchObject({ hasRun: false, problemCount: null, problemTaskUids: [] })
    expect(cli.stderr).toHaveLength(7)
  })

  it('compares an actual date with the clock, not with the status date', async () => {
    // Why: a started Task holds actualStop beside actualStart (T-019 PA-2), so the future start comes with its last actual day.
    const cli = cliOver({ [PLAN]: withTask(TASK_UID, ({ actualFinish: _finish, ...task }) => ({ ...task, actualStart: '2028-09-25T08:00:00', actualStop: '2028-09-25T17:00:00' })) })
    expect(await cli.run('validateDocument', PLAN, '--checkKinds', 'actualDateAfterNow')).toBe(0)
    const [check] = cli.answer()['checks'] as readonly Loose[]
    expect(check?.['problemTaskUids']).toContain(TASK_UID)
  })
})

// Spec: IMPS-2170, IMPS-2171, IMPS-2172, IMPS-2173, IMPS-2174, IMPS-2178
// Spec: SCN-506, IMPS-2163, IMPS-2166, IMPS-2168, IMPS-2169, IMPS-2177
describe('validateDocument on a file with a state conflict (FR-389)', () => {
  const TESTED = '\u8a66\u9a13'
  const ACTUAL_KEYS = ['actualStart', 'actualStop', 'isSuspended', 'plannedResume', 'actualFinish']
  const FINISH_ALONE: Loose = { actualFinish: '2027-05-14T17:00:00' }
  const SUSPENDED_ALONE: Loose = { isSuspended: true }
  const SUSPENDED_FALSE: Loose = { actualStart: '2027-05-10T08:00:00', actualStop: '2027-05-14T17:00:00', isSuspended: false }

  /** @purity pure */
  function withActualKeys(keys: ReadonlyMap<number, Loose>, extra: Loose = {}): string {
    return withTasks((tasks) => tasks.map((task) => {
      const held = keys.get(task.uid)
      if (held === undefined) return task
      const bare = Object.fromEntries(Object.entries(task).filter(([key]) => !ACTUAL_KEYS.includes(key)))
      return { ...bare, name: TESTED, ...held, ...extra } as unknown as Task
    }))
  }

  /** @purity non-pure */
  async function checksOf(text: string, ...args: readonly string[]): Promise<readonly Loose[]> {
    const cli = cliOver({ [PLAN]: text })
    expect(await cli.run('validateDocument', PLAN, ...args)).toBe(0)
    expect(cli.answer()).not.toHaveProperty('refusal')
    expect(cli.files.get(PLAN)).toBe(text)
    return cli.answer()['checks'] as readonly Loose[]
  }

  const checkOf = (checks: readonly Loose[], checkKind: string) => checks.find((check) => check['checkKind'] === checkKind)

  it('SCN-506 counts an actualFinish without actualStart and does not refuse the file', async () => {
    const checks = await checksOf(withActualKeys(new Map([[TASK_UID, FINISH_ALONE]])))
    expect(checks).toHaveLength(7)
    expect(checkOf(checks, 'schemaViolation')).toMatchObject({ hasRun: true, problemCount: 0 })
    expect(checkOf(checks, 'documentInvalid')).toMatchObject({ hasRun: true, problemCount: 1, problemTaskUids: [TASK_UID] })
    expect(checkOf(checks, 'actualFinishWithoutActualStart')?.['problemTaskUids']).toContain(TASK_UID)
  })

  it('IMPS-2166: the dependency check runs on the sound file and not once documentInvalid is above 0', async () => {
    const sound = await checksOf(SAMPLE)
    expect(checkOf(sound, 'documentInvalid')).toMatchObject({ problemCount: 0 })
    expect(checkOf(sound, 'plannedStartBeforePredecessorFinish')).toMatchObject({ hasRun: true })
    const checks = await checksOf(withActualKeys(new Map([[TASK_UID, FINISH_ALONE]])))
    expect(checkOf(checks, 'plannedStartBeforePredecessorFinish')).toMatchObject({ hasRun: false, problemCount: null, problemTaskUids: [] })
  })

  it('IMPS-2177: two unmatched tasks count as 2', async () => {
    const checks = await checksOf(withActualKeys(new Map([[TASK_UID, FINISH_ALONE], [LINKED_UID, SUSPENDED_ALONE]])))
    const invalid = checkOf(checks, 'documentInvalid')
    expect(invalid).toMatchObject({ hasRun: true, problemCount: 2 })
    expect([...invalid?.['problemTaskUids'] as number[]].sort((left, right) => left - right)).toEqual([TASK_UID, LINKED_UID])
  })

  it('IMPS-2177: a task with isSuspended and no actualStart counts', async () => {
    const checks = await checksOf(withActualKeys(new Map([[TASK_UID, SUSPENDED_ALONE]])))
    expect(checkOf(checks, 'schemaViolation')).toMatchObject({ problemCount: 0 })
    expect(checkOf(checks, 'documentInvalid')).toMatchObject({ problemCount: 1, problemTaskUids: [TASK_UID] })
  })

  it('IMPS-2168: with an unknown key beside the state conflict only the schema places are counted', async () => {
    const [schema, ...others] = await checksOf(withActualKeys(new Map([[TASK_UID, FINISH_ALONE]]), { noSuchKey: 1 }))
    expect(schema).toMatchObject({ checkKind: 'schemaViolation', hasRun: true, problemCount: 1, problemTaskUids: [] })
    expect(others).toHaveLength(6)
    for (const check of others) expect(check).toMatchObject({ hasRun: false, problemCount: null, problemTaskUids: [] })
  })

  // Spec: IMPS-2163, IMPS-2168
  it.each([
    { faults: 'a text uid', count: 1, broken: [{ uid: String(TASK_UID) }] },
    { faults: 'a text uid and an unknown key', count: 2, broken: [{ uid: String(TASK_UID) }, { noSuchKey: 1 }] },
  ])('IMPS-2163: $faults in other tasks beside a state conflict is a schemaViolation of $count', async ({ count, broken }) => {
    const conflicted = JSON.parse(withActualKeys(new Map([[LINKED_UID, FINISH_ALONE]]))) as Document
    const tasks = conflicted.scheduleData.tasks ?? []
    const places = [TASK_UID, tasks.find((task) => task.uid !== TASK_UID && task.uid !== LINKED_UID)?.uid]
    const text = JSON.stringify({ ...conflicted, scheduleData: {
      ...conflicted.scheduleData,
      tasks: tasks.map((task) => ({ ...task, ...broken[places.indexOf(task.uid)] })),
    } })
    const [schema, ...others] = await checksOf(text)
    expect(schema).toMatchObject({ checkKind: 'schemaViolation', hasRun: true, problemCount: count, problemTaskUids: [] })
    expect(others).toHaveLength(6)
    for (const check of others) expect(check).toMatchObject({ hasRun: false, problemCount: null, problemTaskUids: [] })
  })

  // Spec: SCN-525, IMPS-388, IMPS-2163, IMPS-2166, IMPS-2168, IMPS-2177
  it('IMPS-2177: a task with isSuspended false is a state conflict, not a schema fault, and the other checks run', async () => {
    const checks = await checksOf(withActualKeys(new Map([[TASK_UID, SUSPENDED_FALSE]])))
    expect(checks).toHaveLength(7)
    expect(checkOf(checks, 'schemaViolation')).toMatchObject({ hasRun: true, problemCount: 0 })
    expect(checkOf(checks, 'documentInvalid')).toMatchObject({ hasRun: true, problemCount: 1, problemTaskUids: [TASK_UID] })
    expect(checkOf(checks, 'plannedStartBeforePredecessorFinish')).toMatchObject({ hasRun: false, problemCount: null })
    const others = checks.filter((check) => check['checkKind'] !== 'plannedStartBeforePredecessorFinish')
    for (const check of others) expect(check).toMatchObject({ hasRun: true })
  })

  // Spec: IMPS-388, IMPS-2163, IMPS-2168
  it('IMPS-2163: a text uid beside a task with isSuspended false is a schemaViolation of 1 and no other check runs', async () => {
    const conflicted = JSON.parse(withActualKeys(new Map([[LINKED_UID, SUSPENDED_FALSE]]))) as Document
    const tasks = (conflicted.scheduleData.tasks ?? []).map((task) => task.uid === TASK_UID ? { ...task, uid: String(TASK_UID) } : task)
    const [schema, ...others] = await checksOf(JSON.stringify({ ...conflicted, scheduleData: { ...conflicted.scheduleData, tasks } }))
    expect(schema).toMatchObject({ checkKind: 'schemaViolation', hasRun: true, problemCount: 1, problemTaskUids: [] })
    expect(others).toHaveLength(6)
    for (const check of others) expect(check).toMatchObject({ hasRun: false, problemCount: null, problemTaskUids: [] })
  })

  // Spec: IMPS-388, IMPS-2177
  it('IMPS-2177: a task with isSuspended false and an actualFinish without actualStart counts once', async () => {
    const both: Loose = { ...FINISH_ALONE, isSuspended: false }
    const checks = await checksOf(withActualKeys(new Map([[TASK_UID, both]])))
    expect(checkOf(checks, 'schemaViolation')).toMatchObject({ hasRun: true, problemCount: 0 })
    expect(checkOf(checks, 'documentInvalid')).toMatchObject({ hasRun: true, problemCount: 1, problemTaskUids: [TASK_UID] })
  })

  it('IMPS-2169: checkKinds narrows the answer for a file with a state conflict', async () => {
    const checks = await checksOf(withActualKeys(new Map([[TASK_UID, FINISH_ALONE]])), '--checkKinds', 'documentInvalid')
    expect(checks).toEqual([{ checkKind: 'documentInvalid', hasRun: true, problemCount: 1, problemTaskUids: [TASK_UID] }])
  })
})

describe('readDocumentDifferences compares two files (FR-390)', () => {
  it('finds nothing between a file and the same file in another key order and layout', async () => {
    const { scheduleData, ...rest } = JSON.parse(SAMPLE) as Document
    const cli = cliOver({ [EARLIER]: `\uFEFF${JSON.stringify({ scheduleData, ...rest }, null, 4)}` })
    expect(await cli.run('readDocumentDifferences', PLAN, '--beforeDocument', EARLIER)).toBe(0)
    expect(cli.answer()).toEqual({
      addedTasks: [], deletedTasks: [], changedTasks: [], addedDependencies: [], deletedDependencies: [], changedDependencies: [], changedProjectFields: [],
    })
  })

  it('counts a dropped assignment, a moved sibling and a changed status date, and the dependencies of a deleted task', async () => {
    const document = JSON.parse(SAMPLE) as Document
    const { scheduleData } = document
    const assignment = scheduleData.assignments?.[0]
    const now = JSON.stringify({ ...document, scheduleData: {
      ...scheduleData,
      project: { ...scheduleData.project, statusDate: '2028-01-05T09:00:00' },
      assignments: scheduleData.assignments?.slice(1),
      tasks: scheduleData.tasks?.filter((task) => task.uid !== LINKED_UID),
    } })
    const cli = cliOver({ [PLAN]: now, [EARLIER]: SAMPLE })
    expect(await cli.run('readDocumentDifferences', PLAN, '--beforeDocument', EARLIER)).toBe(0)
    const answer = cli.answer() as Record<string, readonly Loose[]>
    expect(answer['changedProjectFields']).toEqual([
      { field: 'statusDate', before: scheduleData.project?.statusDate, after: '2028-01-05T09:00:00' },
    ])
    expect(answer['changedTasks']?.map((change) => [change['taskUid'], change['field']])).toContainEqual([assignment?.taskUid, 'resourceNames'])
    expect(answer['deletedTasks']).toEqual([{ taskUid: LINKED_UID, taskName: taskIn(SAMPLE, LINKED_UID)?.name }])
    expect(answer['deletedDependencies']?.map((link) => link['successorUid'])).toContain(LINKED_UID)
  })

  it('SCN-259 returns the changed field and the added dependency alone, and writes neither file', async () => {
    const [link] = taskIn(SAMPLE, LINKED_UID)?.predecessorLinks ?? []
    const name = taskIn(SAMPLE, LINKED_UID)?.name
    const earlier = withTask(LINKED_UID, ({ predecessorLinks: _links, ...task }) => ({ ...task, name: 'Earlier name' }))
    const cli = cliOver({ [EARLIER]: earlier })
    expect(await cli.run('readDocumentDifferences', PLAN, '--beforeDocument', EARLIER)).toBe(0)
    expect(cli.answer()).toMatchObject({
      addedTasks: [], deletedTasks: [], deletedDependencies: [], changedDependencies: [],
      changedTasks: [{ taskUid: LINKED_UID, field: 'name', before: 'Earlier name', after: name }],
      addedDependencies: [{ predecessorUid: link?.predecessorUid, successorUid: LINKED_UID, type: link?.type }],
    })
    expect([cli.files.get(PLAN), cli.files.get(EARLIER)]).toEqual([SAMPLE, earlier])
  })

  // Spec: SCN-350
  it('SCN-350 tells sibling tasks written in another order as a changed siblingIndex', async () => {
    const tasks = (JSON.parse(SAMPLE) as Document).scheduleData.tasks ?? []
    const [first, second] = tasks.filter((task) => task.parentTaskUid === taskIn(SAMPLE, LINKED_UID)?.parentTaskUid)
    if (first === undefined || second === undefined) throw new Error('premise: the sample holds two sibling tasks')
    const swapped = withTasks((all) => all.map((task) => task.uid === first.uid ? second : task.uid === second.uid ? first : task))
    const cli = cliOver({ [EARLIER]: SAMPLE, [PLAN]: swapped })
    expect(await cli.run('readDocumentDifferences', PLAN, '--beforeDocument', EARLIER)).toBe(0)
    expect(cli.answer()['changedTasks']).toHaveLength(2)
    expect(cli.answer()['changedTasks']).toEqual(expect.arrayContaining([
      { taskUid: first.uid, field: 'siblingIndex', before: 0, after: 1 },
      { taskUid: second.uid, field: 'siblingIndex', before: 1, after: 0 },
    ]))
  })

  it('IMPS-2173, IMPS-2269: refuses an earlier file it cannot read, and never answers it as an empty document', async () => {
    const cli = cliOver({ [EARLIER]: '{"grsJsonVersion":"2.0.0"}' })
    expect(await cli.run('readDocumentDifferences', PLAN, '--beforeDocument', EARLIER)).toBe(1)
    expect(cli.answer()).toMatchObject({
      isAccepted: false, refusal: { refusedBy: 'page', member: 'readDocumentDifferences', reason: 'schemaViolation' },
    })
    expect(Object.keys(cli.answer()).sort()).toEqual(['isAccepted', 'refusal'])
    expect(cli.stderr.join('\n')).toContain('beforeDocument')
  })

  it('needs beforeDocument', async () => {
    expect(await cliOver({}).run('readDocumentDifferences', PLAN)).toBe(2)
  })
})

describe('the two commands of applyCommands on a file', () => {
  it('SCN-250 adds text before the notes and keeps the rest of the file', async () => {
    const cli = cliOver({
      [PLAN]: withTask(TASK_UID, (task) => ({ ...task, notes: 'Held' })),
      ...request({ type: 'editTaskNotes', taskUid: TASK_UID, prependedText: '[12-29 PMO] done' }),
    })
    expect(await cli.run('applyCommands', PLAN, '--request', REQUEST)).toBe(0)
    expect(taskIn(cli.files.get(PLAN), TASK_UID)?.notes).toBe('[12-29 PMO] done\nHeld')
  })

  // Spec: AT-244, CM-105, IMPS-2197
  it('writes, compares, refuses past 1024 characters and clears the AI Usage Note', async () => {
    const note = 'Estimate 5%\n\u5B9F\u7E3E 7%'
    const edit = { type: 'editTask', taskUid: TASK_UID }
    const written = cliOver(request({ ...edit, set: { grs: { aiUsageNote: note } } }))
    expect(await written.run('applyCommands', PLAN, '--request', REQUEST)).toBe(0)
    const noted = written.files.get(PLAN) ?? ''
    expect(taskIn(noted, TASK_UID)?.grs.aiUsageNote).toBe(note)

    const compared = cliOver({ [PLAN]: noted, [EARLIER]: SAMPLE })
    expect(await compared.run('readDocumentDifferences', PLAN, '--beforeDocument', EARLIER)).toBe(0)
    expect(JSON.parse(compared.stdout.join('\n')).changedTasks).toMatchObject([
      { taskUid: TASK_UID, field: 'grs', after: { aiUsageNote: note } },
    ])

    const held = withTask(TASK_UID, (task) => ({ ...task, grs: { ...task.grs, aiUsageNote: note } }))
    const refused = cliOver({ [PLAN]: held, ...request({ ...edit, set: { grs: { aiUsageNote: 'x'.repeat(1025) } } }) })
    expect(await refused.run('applyCommands', PLAN, '--request', REQUEST)).toBe(1)
    expect(refused.stdout.join('\n')).toContain('grs.aiUsageNote must hold 1 to 1024 characters')
    expect(refused.files.get(PLAN)).toBe(held)

    const cleared = cliOver({ [PLAN]: held, ...request({ ...edit, clear: ['/grs/aiUsageNote'] }) })
    expect(await cleared.run('applyCommands', PLAN, '--request', REQUEST)).toBe(0)
    expect(taskIn(cleared.files.get(PLAN), TASK_UID)?.grs).not.toHaveProperty('aiUsageNote')
  })

  it('SCN-253 sets the status date to the clock in the zone of the document, cut to the minute', async () => {
    const document = JSON.parse(SAMPLE) as Document
    const zoned = JSON.stringify({ ...document, scheduleData: { ...document.scheduleData, scheduleDataTimeZone: { utcOffset: '+09:00' } } })
    const cli = cliOver({ [PLAN]: zoned, ...request({ type: 'setStatusDateToNow' }) })
    expect(await cli.run('applyCommands', PLAN, '--request', REQUEST)).toBe(0)
    const written = JSON.parse(cli.files.get(PLAN) ?? '{}') as Document
    expect(written.scheduleData.project?.statusDate).toBe('2028-09-19T19:00:00')
  })
})

// Spec: IMPS-2175
describe('the explanation of actualToPlannedDurationPercent (IMPS-2175)', () => {
  it.each([['--help'], ['readTasks', '--help'], ['readSearchRows', '--help']])('is in %s %s', async (...args) => {
    const cli = cliOver({})
    expect(await cli.run(...args)).toBe(0)
    const helpText = cli.stdout.join('\n')
    expect(helpText.split('GRS calculates `actualToPlannedDurationPercent`')).toHaveLength(2)
    for (const sentence of EXPECTED_PERCENT_COMPLETE_SENTENCES) {
      expect(helpText.split(sentence), sentence).toHaveLength(2)
    }
  })

  it.each([['--help'], ['readTasks', '--help']])('explains the finished status in %s %s', async (...args) => {
    const cli = cliOver({})
    expect(await cli.run(...args)).toBe(0)
    expect(cli.stdout.join('\n').split(EXPECTED_READ_TASKS_SENTENCE)).toHaveLength(2)
  })
})
