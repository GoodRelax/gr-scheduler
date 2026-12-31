// File: cr-954-gr-scheduler-cli-refuses-in-the-relay-shape.contract.test: CR-954: SCN-480, 483 and 509, every refusal of GoodRelax Scheduler Command Line Interface has the shape of GoodRelax Scheduler Relay.

import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import {
  CURRENT_VERSION, DESIGN, JOINT_TEST, PLAN, UNIT_TEST, answerOf, documentOf, folderOf, makeFolder, refusalOf, removeFolders,
  renameOf, requestOf, runCli, stampOfFile, taskOf, textOf, type Loose, type Ran, type RunOptions, bakOf,
} from './cr-954-gr-scheduler-cli-fixtures'

afterEach(removeFolders)

const SECRET = 'planted-secret-task-name'
// Why: every specification ID and table number has this shape; UTF-8 has it too and names an encoding, not a row.
const SPEC_ID = /\b(?!UTF-)[A-Z]{1,4}-\d+\b/
const SHIFT_JIS_NAME = Buffer.from([0x8c, 0x9f, 0x8f, 0xd8])
const STAMP = documentOf()['documentStamp']
const [MAJOR, MINOR, PATCH] = CURRENT_VERSION.split('.').map(Number) as [number, number, number]
const BEFORE = 'earlier.json'

/** @purity pure */
function planOf(extra: Loose = {}, taskExtra: Loose = {}): Loose {
  const tasks = [taskOf(1, SECRET), taskOf(2, JOINT_TEST, taskExtra), taskOf(3, UNIT_TEST)]
  return { ...documentOf(tasks), ...extra }
}

const CURRENT = textOf(planOf())
const UNKNOWN_KEY = textOf(planOf({}, { noSuchKey: 1 }))
const NEWER_MAJOR = textOf(planOf({ grsJsonVersion: `${MAJOR + 1}.0.0` }))
const NEWER_MINOR = textOf(planOf({ grsJsonVersion: `${MAJOR}.${MINOR + 1}.${PATCH}` }))
const NEWER_PATCH = textOf(planOf({ grsJsonVersion: `${MAJOR}.${MINOR}.${PATCH + 1}` }))
const NO_SUCH_DATE = textOf(planOf({}, { start: '2027-02-30T08:00:00' }))
const FINISH_ALONE = { actualFinish: '2027-05-14T17:00:00' }
const CONFLICTED = textOf(planOf({}, FINISH_ALONE))
const NEWER_CONFLICTED = textOf(planOf({ grsJsonVersion: `${MAJOR}.${MINOR + 1}.${PATCH}` }, FINISH_ALONE))

/** @purity pure */
function withoutStatusDate(): Loose {
  const plan = planOf()
  delete plan['scheduleData'].project.statusDate
  return plan
}

/** @purity pure */
function applyOf(commands: Loose[] = [renameOf(3, DESIGN)], stamp: unknown = STAMP): string[] {
  return ['applyCommands', PLAN, '--request', requestOf(commands, stamp)]
}

/** @purity pure */
function exportOf(fileName: string): string[] {
  return ['exportJson', PLAN, '--fileName', fileName]
}

const STALE_STAMP = { ...STAMP, scheduleDataUpdatedAt: '2020-01-01T00:00:00Z' }

/** @purity pure */
function fixOf(keys: string, stamp: unknown): string[] {
  return ['applyFixProposals', PLAN, '--expectedStamp', JSON.stringify(stamp), '--fixProposalKeys', keys]
}

interface Case {
  readonly given: string
  readonly files?: Record<string, string | Buffer>
  readonly prepare?: (folder: string) => void
  readonly args: readonly string[]
  readonly refusedBy: 'page' | 'relay'
  readonly reason: string
  readonly code?: number
  readonly opened?: boolean
  readonly details?: (folder: string) => Loose
}

/** @purity pure */
function unopened(given: string, args: readonly string[], content?: string | Buffer, reason = 'openedFileUnreadable'): Case {
  const files: Record<string, string | Buffer> = content === undefined ? {} : { [PLAN]: content }
  return { given, files, args, refusedBy: 'page', reason, opened: false }
}

const CASES: readonly Case[] = [
  unopened('a missing schedule', ['readTasks', PLAN]),
  { ...unopened('a folder as the schedule', applyOf()), prepare: (folder) => mkdirSync(join(folder, PLAN)) },
  unopened('an empty schedule', ['readTasks', PLAN], ''),
  unopened('an empty schedule given to validateDocument', ['validateDocument', PLAN], ''),
  unopened('a schedule that is no JSON', exportOf('out.json'), CURRENT.slice(0, CURRENT.length - 20)),
  unopened('a schedule that is not UTF-8', applyOf(), Buffer.concat([Buffer.from(CURRENT), SHIFT_JIS_NAME])),
  {
    ...unopened('a key outside the schema', applyOf(), UNKNOWN_KEY, 'schemaViolation'),
    details: () => ({
      documentFaults: expect.arrayContaining([
        expect.objectContaining({ jsonPointer: expect.any(String), reason: expect.any(String), message: expect.any(String) }),
      ]),
    }),
  },
  ...[
    { part: 'major', content: NEWER_MAJOR },
    { part: 'minor', content: NEWER_MINOR },
    { part: 'patch', content: NEWER_PATCH },
  ].map(({ part, content }): Case => ({
    ...unopened(`a newer ${part} version`, applyOf(), content, 'grsJsonVersionTooNew'),
    details: () => ({ newestKnownGrsJsonVersion: CURRENT_VERSION }),
  })),
  {
    ...unopened('a missing --beforeDocument file', ['readDocumentDifferences', PLAN, '--beforeDocument', BEFORE]),
    files: { [PLAN]: CURRENT },
  },
  {
    given: 'a date that does not exist', files: { [PLAN]: NO_SUCH_DATE }, args: applyOf(), refusedBy: 'page',
    reason: 'documentInvalid', details: () => ({ documentFaults: expect.arrayContaining([expect.any(Object)]) }),
  },
  {
    given: 'a stale stamp', files: { [PLAN]: CURRENT }, args: applyOf(undefined, { ...STAMP, scheduleDataUpdatedAt: '2020-01-01T00:00:00Z' }),
    refusedBy: 'page', reason: 'staleStamp', details: () => ({ stamp: { scheduleDataUpdatedAt: STAMP.scheduleDataUpdatedAt, documentUpdatedAt: STAMP.documentUpdatedAt } }),
  },
  {
    given: 'a command on a task that does not exist', files: { [PLAN]: CURRENT }, args: applyOf([renameOf(99999, 'x')]),
    refusedBy: 'page', reason: 'commandRefused', details: () => ({ commandRefusals: expect.arrayContaining([expect.any(Object)]) }),
  },
  {
    given: 'isDelayedOnly without a status date',
    files: { [PLAN]: textOf(withoutStatusDate()) },
    args: ['readTasks', PLAN, '--isDelayedOnly', 'true'], refusedBy: 'page', reason: 'malformedRequest',
  },
  {
    given: 'an unknown argument', files: { [PLAN]: CURRENT }, args: ['readTasks', PLAN, '--noSuchArgument', '1'],
    refusedBy: 'relay', reason: 'malformedRequest', code: 2,
  },
  {
    given: 'a request that is no JSON', files: { [PLAN]: CURRENT, 'changes.json': '{' },
    args: ['applyCommands', PLAN, '--request', 'changes.json'], refusedBy: 'relay', reason: 'malformedRequest', code: 2,
  },
  {
    given: 'a name outside the folder', files: { [PLAN]: CURRENT }, args: exportOf('../out.json'), refusedBy: 'relay',
    reason: 'badFileName', details: () => ({ fileName: '../out.json' }),
  },
  {
    given: 'an existing export', files: { [PLAN]: CURRENT, 'out.json': 'earlier' }, args: exportOf('out.json'),
    refusedBy: 'relay', reason: 'fileExists', details: (folder) => ({ existingFilePath: join(folder, 'out.json') }),
  },
  {
    given: 'a read-only schedule', files: { [PLAN]: CURRENT }, prepare: (folder) => chmodSync(join(folder, PLAN), 0o444),
    args: applyOf(), refusedBy: 'relay', reason: 'saveFolderUnavailable', details: (folder) => ({ saveFolderPath: folder }),
  },
  {
    given: 'a read-only plain backup', files: { [PLAN]: CURRENT, [bakOf(PLAN)]: 'earlier' },
    prepare: (folder) => chmodSync(join(folder, bakOf(PLAN)), 0o444),
    args: applyOf(), refusedBy: 'relay', reason: 'saveFolderUnavailable', details: (folder) => ({ saveFolderPath: folder }),
  },
  ...['[]', 'no-such-key'].map((keys): Case => ({
    given: `a stale stamp beside the fix proposal keys ${keys}`, files: { [PLAN]: CURRENT },
    args: fixOf(keys, STALE_STAMP), refusedBy: 'page', reason: 'staleStamp',
    details: () => ({ stamp: { scheduleDataUpdatedAt: STAMP.scheduleDataUpdatedAt, documentUpdatedAt: STAMP.documentUpdatedAt } }),
  })),
  {
    given: 'a plain backup that cannot be written', files: { [PLAN]: CURRENT }, prepare: (folder) => mkdirSync(join(folder, bakOf(PLAN))),
    args: applyOf(), refusedBy: 'relay', reason: 'saveFolderUnavailable', details: (folder) => ({ saveFolderPath: folder }),
  },
]

/** @purity non-pure */
function arranged({ files = {}, prepare }: Case): string {
  const folder = makeFolder(files)
  prepare?.(folder)
  return folder
}

/** @purity pure */
function expectRefused(ran: Ran, member: string, refusedBy: string, reason: string, code: number): Loose {
  expect(ran.code).toBe(code)
  const refusal = refusalOf(ran)
  expect(answerOf(ran)).toMatchObject({ isAccepted: false })
  expect(refusal).toMatchObject({ refusedBy, member, reason })
  expect(refusal['message']).toEqual(expect.any(String))
  expect(refusal['message']).not.toMatch(SPEC_ID)
  expect(ran.stderr).not.toMatch(SPEC_ID)
  for (const fault of (refusal['documentFaults'] ?? []) as Loose[]) expect(fault['message']).not.toMatch(SPEC_ID)
  expect(ran.stdout).not.toContain(SECRET)
  return refusal
}

describe('GoodRelax Scheduler Command Line Interface refuses in the shape of GoodRelax Scheduler Relay (FR-399)', () => {
  // Spec: IMPS-2244, IMPS-2263, IMPS-2265, IMPS-2269, AV-3
  it.each(CASES)('IMPS-2269 $given is refused by $refusedBy as $reason', async (row) => {
    const folder = arranged(row)
    const before = folderOf(folder)
    const ran = await runCli(folder, row.args)
    const refusal = expectRefused(ran, row.args[0]!, row.refusedBy, row.reason, row.code ?? 1)
    if (row.details !== undefined) expect(refusal).toMatchObject(row.details(folder))
    if (row.refusedBy === 'relay' || row.opened === false) expect(refusal).not.toHaveProperty('stamp')
    expect(folderOf(folder)).toEqual(before)
  })

  // Spec: IMPS-2240, AG-2
  it.each(['[]', 'no-such-key'])('IMPS-2240 with the stamp of the file, the fix proposal keys %s are refused for themselves', async (keys) => {
    const ran = await runCli(makeFolder({ [PLAN]: CURRENT }), fixOf(keys, STAMP))
    expect(ran.code).toBe(1)
    expect(refusalOf(ran)['reason']).toEqual(expect.any(String))
    expect(refusalOf(ran)['reason']).not.toBe('staleStamp')
  })

  // Spec: IMPS-2240, IMPS-2269, AG-2
  it.each([
    { member: 'applyCommands', sent: 'an empty stamp', held: 'a', isStamped: true },
    { member: 'applyCommands', sent: 'an empty stamp', held: 'no', isStamped: false },
    { member: 'applyCommands', sent: 'a stamp without lastEditedBy', held: 'a', isStamped: true },
    { member: 'applyCommands', sent: 'a stamp without lastEditedBy', held: 'no', isStamped: false },
    { member: 'applyFixProposals', sent: 'an empty stamp', held: 'a', isStamped: true },
    { member: 'applyFixProposals', sent: 'an empty stamp', held: 'no', isStamped: false },
    { member: 'applyFixProposals', sent: 'a stamp without lastEditedBy', held: 'a', isStamped: true },
    { member: 'applyFixProposals', sent: 'a stamp without lastEditedBy', held: 'no', isStamped: false },
  ])('IMPS-2240 $member with $sent on a schedule with $held documentStamp is staleStamp with the stamp of the file',
    async ({ member, sent, isStamped }) => {
      const plan = planOf()
      if (!isStamped) delete plan['documentStamp']
      const folder = makeFolder({ [PLAN]: textOf(plan) })
      const before = folderOf(folder)
      const stamp = await stampOfFile(folder)
      const { lastEditedBy: _editor, ...times } = stamp
      const expected = sent === 'an empty stamp' ? {} : times
      const args = member === 'applyCommands' ? applyOf(undefined, expected) : fixOf('[]', expected)
      const refusal = expectRefused(await runCli(folder, args), member, 'page', 'staleStamp', 1)
      expect(refusal['stamp']).toEqual(stamp)
      expect(folderOf(folder)).toEqual(before)
    })

  // Spec: IMPS-2243, IMPS-2269
  it('IMPS-2243 the refusal about a read-only plain backup names the plain backup, not the schedule', async () => {
    const folder = makeFolder({ [PLAN]: CURRENT, [bakOf(PLAN)]: 'earlier' })
    chmodSync(join(folder, bakOf(PLAN)), 0o444)
    const ran = await runCli(folder, applyOf())
    expect(refusalOf(ran)['message']).toContain(bakOf(PLAN))
    expect(ran.stderr).toContain(bakOf(PLAN))
  })

  it('AV-3 a newer major version is refused without documentFaults', async () => {
    const ran = await runCli(makeFolder({ [PLAN]: NEWER_MAJOR }), ['readTasks', PLAN])
    expect(refusalOf(ran)).not.toHaveProperty('documentFaults')
  })

  it('IMPS-2269 a schedule changed after GoodRelax Scheduler Command Line Interface opened it is refused as fileChanged', async () => {
    const folder = makeFolder({ [PLAN]: CURRENT })
    let theirs: Record<string, string> = {}
    const options: RunOptions = {
      wrap: (real) => ({
        /** @purity non-pure */
        writeFileIfUnchanged: (...args) => {
          writeFileSync(join(folder, PLAN), `${CURRENT}\n`)
          theirs = folderOf(folder)
          return real.writeFileIfUnchanged(...args)
        },
      }),
    }
    const ran = await runCli(folder, applyOf(), options)
    expectRefused(ran, 'applyCommands', 'relay', 'fileChanged', 1)
    expect(refusalOf(ran)).not.toHaveProperty('stamp')
    expect(folderOf(folder)).toEqual(theirs)
  })

  it.each([
    { state: 'the schedule is missing', files: {}, refusedBy: 'page', reason: 'openedFileUnreadable' },
    { state: 'the schedule is empty', files: { [PLAN]: '' }, refusedBy: 'page', reason: 'openedFileUnreadable' },
    { state: 'the schedule has a key outside the schema', files: { [PLAN]: UNKNOWN_KEY }, refusedBy: 'page', reason: 'schemaViolation' },
    { state: 'a task has actualFinish without actualStart', files: { [PLAN]: CONFLICTED }, refusedBy: 'page', reason: 'documentInvalid' },
    {
      state: 'only the minor version is one newer and a task has actualFinish without actualStart', files: { [PLAN]: NEWER_CONFLICTED },
      refusedBy: 'page', reason: 'grsJsonVersionTooNew',
    },
    { state: 'the major version is one newer', files: { [PLAN]: NEWER_MAJOR }, refusedBy: 'page', reason: 'grsJsonVersionTooNew' },
    { state: 'only the minor version is one newer', files: { [PLAN]: NEWER_MINOR }, refusedBy: 'page', reason: 'grsJsonVersionTooNew' },
    { state: 'the schedule is read-only', files: { [PLAN]: CURRENT }, mode: 0o444, refusedBy: 'relay', reason: 'saveFolderUnavailable' },
  ])('SCN-480 when $state, applyCommands is refused by $refusedBy as $reason', async ({ files, mode, refusedBy, reason }) => {
    const folder = makeFolder(files as Record<string, string>)
    if (mode !== undefined) chmodSync(join(folder, PLAN), mode)
    expectRefused(await runCli(folder, applyOf()), 'applyCommands', refusedBy, reason, 1)
  })

  // Spec: SCN-480, IMPS-2269
  it('IMPS-2269 every documentFaults reason of a same-version state conflict is documentInvalid, with no schedule text', async () => {
    const ran = await runCli(makeFolder({ [PLAN]: CONFLICTED }), applyOf())
    const faults = expectRefused(ran, 'applyCommands', 'page', 'documentInvalid', 1)['documentFaults'] as Loose[]
    expect(faults).not.toEqual([])
    for (const fault of faults) expect(fault['reason']).toBe('documentInvalid')
    for (const name of [SECRET, JOINT_TEST, UNIT_TEST]) expect(ran.stdout).not.toContain(name)
  })

  // Spec: IMPS-2269, IMPS-388
  it.each([
    { fault: 'a text uid in another task', tasks: [taskOf(1, SECRET, { uid: '1' }), taskOf(2, JOINT_TEST, FINISH_ALONE)] },
    { fault: 'an unknown key in another task', tasks: [taskOf(1, SECRET, { noSuchKey: 1 }), taskOf(2, JOINT_TEST, FINISH_ALONE)] },
    { fault: 'a text uid in a later task', tasks: [taskOf(1, SECRET, FINISH_ALONE), taskOf(2, JOINT_TEST, { uid: '2' })] },
  ])('IMPS-2269 actualFinish without actualStart beside $fault of the current version is documentInvalid', async ({ tasks }) => {
    for (const args of [['readTasks', PLAN], applyOf()]) {
      const folder = makeFolder({ [PLAN]: textOf(documentOf(tasks)) })
      const before = folderOf(folder)
      expectRefused(await runCli(folder, args), args[0]!, 'page', 'documentInvalid', 1)
      expect(folderOf(folder)).toEqual(before)
    }
  })

  it.each([
    { version: '99.0.0', reason: 'grsJsonVersionTooNew', details: { newestKnownGrsJsonVersion: CURRENT_VERSION } },
    {
      version: '1.0.0', reason: 'grsJsonVersionTooOld',
      details: { oldestReadableGrsJsonVersion: `${MAJOR}.0.0`, converterUrl: expect.any(String) },
    },
  ])('SCN-483 readSchema of version $version is refused as $reason', async ({ version, reason, details }) => {
    const folder = makeFolder()
    const ran = await runCli(folder, ['readSchema', '--part', 'document', '--requestedGrsJsonVersion', version])
    const refusal = expectRefused(ran, 'readSchema', 'relay', reason, 1)
    expect(refusal).toMatchObject(details)
    expect(refusal).not.toHaveProperty('stamp')
  })

  it('IMPS-2269 validateDocument on a file outside the schema answers the faults and does not refuse', async () => {
    const folder = makeFolder({ [PLAN]: UNKNOWN_KEY })
    const before = folderOf(folder)
    const ran = await runCli(folder, ['validateDocument', PLAN, '--checkKinds', '["schemaViolation"]'])
    expect(ran.code).toBe(0)
    expect(answerOf(ran)).not.toHaveProperty('refusal')
    expect(ran.stdout).toMatch(/"problemCount":\s*[1-9]/)
    expect(ran.stdout).not.toContain(SECRET)
    expect(folderOf(folder)).toEqual(before)
  })
})

describe('GoodRelax Scheduler Command Line Interface answers in JSON when a read tool cannot answer (FR-399)', () => {
  /** @purity pure */
  function neverWorking(): string {
    const plan = documentOf()
    for (const calendar of plan['scheduleData'].calendars as Loose[]) {
      calendar['weekDays'] = (calendar['weekDays'] as Loose[]).map((day) => ({ ...day, dayWorking: false }))
    }
    return textOf(plan)
  }

  /** @purity pure */
  function expectNoWorkingDayFault(refusal: Loose): void {
    const faults = refusal['documentFaults'] as Loose[]
    expect(faults.filter((fault) => fault['reason'] === 'calendarWithoutWorkingDay')).toHaveLength(1)
  }

  // Spec: SCN-509, IMPS-2269
  it.each<{ call: string; member: string; args: (stamp: Loose) => string[] }>([
    { call: 'readDelayDiagnosis', member: 'readDelayDiagnosis', args: () => ['readDelayDiagnosis', PLAN] },
    ...['delayDiagnosisReport', 'fixProposals', 'fixLog'].map((table) => ({
      call: `readTableRows of ${table}`,
      member: 'readTableRows',
      /** @purity pure */
      args: () => ['readTableRows', PLAN, '--table', table],
    })),
    { call: 'applyFixProposals with the current stamp', member: 'applyFixProposals', args: (stamp) => fixOf('[]', stamp) },
  ])('SCN-509 $call on a plan with no working day is refused as documentInvalid with exit code 1', async ({ member, args }) => {
    const folder = makeFolder({ [PLAN]: neverWorking() })
    const before = folderOf(folder)
    const stamp = await stampOfFile(folder)
    expectNoWorkingDayFault(expectRefused(await runCli(folder, args(stamp)), member, 'page', 'documentInvalid', 1))
    expect(folderOf(folder)).toEqual(before)
  })

  // Spec: IMPS-2241, IMPS-2269
  it('IMPS-2241 applyFixProposals --dryRun on a plan with no working day answers the refusal as outcome and writes nothing', async () => {
    const folder = makeFolder({ [PLAN]: neverWorking() })
    const before = folderOf(folder)
    const ran = await runCli(folder, ['applyFixProposals', PLAN, '--fixProposalKeys', '[]', '--dryRun'])
    expect(ran.code, `${ran.stdout}\n${ran.stderr}`).toBe(1)
    const outcome = answerOf(ran)['outcome'] as Loose
    expect(outcome).toMatchObject({
      isAccepted: false, refusal: { refusedBy: 'page', member: 'applyFixProposals', reason: 'documentInvalid' },
    })
    expectNoWorkingDayFault(outcome['refusal'] as Loose)
    expect(folderOf(folder)).toEqual(before)
  })

  // Spec: IMPS-2269
  it.each(['readTasks', 'validateDocument'])('IMPS-2269 %s still answers a plan with no working day', async (member) => {
    const folder = makeFolder({ [PLAN]: neverWorking() })
    const before = folderOf(folder)
    const ran = await runCli(folder, [member, PLAN])
    expect(ran.code, `${ran.stdout}\n${ran.stderr}`).toBe(0)
    expect(answerOf(ran)).toMatchObject({ isAccepted: true })
    expect(folderOf(folder)).toEqual(before)
  })
})

describe('GoodRelax Scheduler Command Line Interface tells where a conversion refusal stands and quotes no value (FR-399)', () => {
  const ALPHA = readFileSync('tests/fixtures/alpha/sample-small-website-renewal.ja.json', 'utf8').replace(/^\uFEFF/, '')
  const BAD = 'planted-secret-bad-value'

  /** @purity pure */
  function valueAt(document: unknown, jsonPointer: string): unknown {
    return jsonPointer.split('/').slice(1).reduce<unknown>(
      /** @purity pure */
      (held, part) => (held as Loose | undefined)?.[part.replaceAll('~1', '/').replaceAll('~0', '~')],
      document,
    )
  }

  // Spec: IMPS-2269
  it.each<{ place: string; holder: string; plant: (alpha: Loose) => void }>([
    { place: 'schedule.project.startDate', holder: '/schedule/project', plant: (alpha) => { alpha['schedule'].project.startDate = BAD } },
    // Why: a text that is no UUID is replaced by the conversion, so the unusable id is a value that is no text.
    { place: 'a task group id', holder: '/schedule/taskGroups/0', plant: (alpha) => { alpha['schedule'].taskGroups[0].id = [BAD] } },
    {
      place: 'a changeLog changedAt', holder: '/changeLog/0',
      plant: (alpha) => { alpha['changeLog'] = [{ ordinal: 0, changedAt: BAD, editedBy: 'user', explanation: 'made' }] },
    },
    {
      place: 'a baseline start', holder: '/schedule/baselineTasks/0',
      plant: (alpha) => { alpha['schedule'].baselineTasks = [{ uid: 1, start: BAD, finish: '2026-06-24T17:00:00' }] },
    },
  ])('IMPS-2269 an alpha file with an unusable value in $place is refused with a pointer and without the value', async ({ holder, plant }) => {
    const alpha = JSON.parse(ALPHA) as Loose
    plant(alpha)
    const folder = makeFolder({ [PLAN]: textOf(alpha) })
    const before = folderOf(folder)
    const ran = await runCli(folder, ['readTasks', PLAN])
    const refusal = expectRefused(ran, 'readTasks', 'page', 'schemaViolation', 1)
    const faults = refusal['documentFaults'] as Loose[]
    expect(faults).not.toEqual([])
    for (const fault of faults) {
      expect(fault['message']).toEqual(expect.any(String))
      expect(fault['jsonPointer'].startsWith(holder), fault['jsonPointer']).toBe(true)
      expect(JSON.stringify(valueAt(alpha, fault['jsonPointer']))).toContain(BAD)
    }
    expect(ran.stdout).not.toContain(BAD)
    expect(folderOf(folder)).toEqual(before)
  })

  /** @purity pure */
  function unconvertible(): string {
    const alpha = JSON.parse(ALPHA) as Loose
    alpha['schedule'].baselineTasks = [{ uid: 1, start: BAD, finish: '2026-06-24T17:00:00' }]
    return textOf(alpha)
  }

  // Spec: IMPS-2163, IMPS-2168, IMPS-2269
  it('IMPS-2168 validateDocument answers an alpha file that cannot be converted as one schemaViolation', async () => {
    const folder = makeFolder({ [PLAN]: unconvertible() })
    const before = folderOf(folder)
    const ran = await runCli(folder, ['validateDocument', PLAN])
    expect(ran.code, `${ran.stdout}\n${ran.stderr}`).toBe(0)
    const answer = answerOf(ran)
    expect(answer['isAccepted']).toBe(true)
    const [schema, ...others] = answer['checks'] as Loose[]
    expect(schema).toMatchObject({ checkKind: 'schemaViolation', hasRun: true, problemCount: 1, problemTaskUids: [] })
    expect(others).toHaveLength(6)
    for (const check of others) expect(check).toMatchObject({ hasRun: false, problemCount: null, problemTaskUids: [] })
    expect(ran.stderr).toContain('/schedule/baselineTasks/0')
    expect(ran.stdout).not.toContain(BAD)
    expect(folderOf(folder)).toEqual(before)
  })

  // Spec: IMPS-2269
  it.each<{ member: string; args: string[] }>([
    { member: 'readTasks', args: ['readTasks', PLAN] },
    { member: 'readStamp', args: ['readStamp', PLAN] },
    { member: 'applyCommands', args: applyOf() },
    { member: 'exportJson', args: exportOf('out.json') },
  ])('IMPS-2269 $member still refuses an alpha file that cannot be converted', async ({ member, args }) => {
    const folder = makeFolder({ [PLAN]: unconvertible() })
    const before = folderOf(folder)
    const refusal = expectRefused(await runCli(folder, args), member, 'page', 'schemaViolation', 1)
    expect(refusal['documentFaults']).not.toEqual([])
    expect(folderOf(folder)).toEqual(before)
  })
})
