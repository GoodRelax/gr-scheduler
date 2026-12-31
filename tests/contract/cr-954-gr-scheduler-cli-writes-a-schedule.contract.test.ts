// File: cr-954-gr-scheduler-cli-writes-a-schedule.contract.test: CR-954: SCN-432 to SCN-439, 446 to 448 and 454, GoodRelax Scheduler Command Line Interface edits the schedule file.

import { chmodSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { convertAlphaToBeta } from '../../tools/grs-json-converter/alpha-to-beta.mjs'
import { convertEarlyBetaToSemver } from '../../tools/grs-json-converter/early-beta-to-semver.mjs'
import {
  CURRENT_VERSION, DESIGN, JOINT_TEST, PLAN, UNIT_TEST, answerOf, apply, documentIn, documentOf, fakeClock, fileText, folderOf,
  linkSchedule, linkTargetOf, makeFolder, platformMode, refusalOf, removeFolders, renameOf, requestOf, runCli, stampOfFile,
  taskIn, taskOf, textOf, type Loose, bakOf,
} from './cr-954-gr-scheduler-cli-fixtures'

const refusedDestination = vi.hoisted(() => ({ path: '', namesAtRefusal: [] as string[] }))
const refusedDatedBackup = vi.hoisted(() => ({ isOn: false, attempts: 0 }))
// Why: a staged file may carry the dated name inside a longer name, so only the final name is matched.
const DATED_FILE = vi.hoisted(() => /-auto-bak-\d{8}-\d{6}\.json$/)

vi.mock('node:fs',
  /** @purity non-pure */
  async (importOriginal) => {
    const fs = await importOriginal<typeof import('node:fs')>()
    /** @purity non-pure */
    const refuseDatedName = (path: string): void => {
      if (!refusedDatedBackup.isOn || !path.includes('-auto-bak-')) return
      refusedDatedBackup.attempts += 1
      throw Object.assign(new Error('refused by the test'), { code: 'EACCES' })
    }
    return {
      ...fs,
      /** @purity non-pure */
      renameSync: (from: string, to: string) => {
        if (resolve(to) === refusedDestination.path) {
          refusedDestination.namesAtRefusal = fs.readdirSync(dirname(to))
          throw Object.assign(new Error('refused by the test'), { code: 'EPERM' })
        }
        fs.renameSync(from, to)
      },
      /** @purity non-pure */
      linkSync: (from: string, to: string) => { refuseDatedName(to); fs.linkSync(from, to) },
      /** @purity non-pure */
      openSync: (path: string, flags: string | number, mode?: number) => {
        if (flags === 'wx' && DATED_FILE.test(path)) refuseDatedName(path)
        return fs.openSync(path, flags, mode)
      },
    }
  },
)

afterEach(() => {
  refusedDestination.path = ''
  refusedDestination.namesAtRefusal = []
  refusedDatedBackup.isOn = false
  refusedDatedBackup.attempts = 0
  removeFolders()
})

const NEW_NAME = 'Acceptance'
const DATED = '\u8a08\u753b-auto-bak-20261230-235100.json'
const DATED_NEXT = '\u8a08\u753b-auto-bak-20261230-235101.json'
const BOM = '\uFEFF'
const OPEN_WARNING = /(cannot|can't|can not|unable to) open/i
const CURRENT = textOf(documentOf())
const VERSION_1 = textOf({ ...documentOf(), grsJsonVersion: '1.0.0' })
const EARLY_BETA_STAMP = '2026-11-29T06:07:34Z'
const ALPHA = readFileSync('tests/fixtures/alpha/sample-small-website-renewal.ja.json', 'utf8')
// Why: the converter returns a result object, and only its converted document is a file of that form.
const EARLY_BETA = (convertAlphaToBeta(JSON.parse(ALPHA.replace(/^\uFEFF/, '')), EARLY_BETA_STAMP) as Loose)['beta'] as Loose

/** @purity non-pure */
async function firstTaskUidOf(folder: string): Promise<number> {
  return answerOf(await runCli(folder, ['readDocument', PLAN]))['scheduleData'].tasks[0].uid as number
}

describe('GoodRelax Scheduler Command Line Interface replaces the file and keeps the earlier content (FR-397)', () => {
  it('SCN-432 an edit writes the file, keeps the previous bytes in plain backup and stamps the writer', async () => {
    const text = textOf(documentOf(), '\t').replace(/\n/g, '\r\n')
    const folder = makeFolder({ [PLAN]: text, [bakOf(PLAN)]: 'an older backup', [`${PLAN}.bak`]: 'kept by a person' })
    const ran = await apply(folder, [renameOf(2, NEW_NAME)])
    expect(ran.code).toBe(0)
    expect(readFileSync(join(folder, `${PLAN}.bak`), 'utf8')).toBe('kept by a person')
    expect(taskIn(folder, 2)['name']).toBe(NEW_NAME)
    expect(readFileSync(join(folder, bakOf(PLAN)), 'utf8')).toBe(text)
    const stamp = documentIn(folder)['documentStamp']
    expect(new Date(stamp.fileSavedAt).getTime()).toBe(new Date(2026, 11, 30, 23, 51, 0).getTime())
    expect(stamp.lastEditedBy).toEqual({ type: 'agent', name: 'gr-scheduler-cli' })
    expect(documentIn(folder)).not.toHaveProperty('writerBuiltAt')
    const written = fileText(folder)
    expect(written).toContain('\r\n\t"grsJsonVersion"')
    expect(written.split('\r\n').join('')).not.toContain('\n')
    expect(Object.keys(folderOf(folder))).toEqual([DATED, PLAN, bakOf(PLAN), `${PLAN}.bak`].sort())
    expect(readFileSync(join(folder, DATED), 'utf8')).toBe(text)
    expect(ran.stderr).toContain(DATED)
  })

  it('IMPS-2248 --writerName names the writer of the stamp', async () => {
    const folder = makeFolder({ [PLAN]: CURRENT })
    const ran = await apply(folder, [renameOf(2, NEW_NAME)], {}, PLAN, ['--writerName', 'night agent'])
    expect(ran.code).toBe(0)
    expect(documentIn(folder)['documentStamp'].lastEditedBy).toEqual({ type: 'agent', name: 'night agent' })
  })

  // Spec: IMPS-2263, IMPS-2265, IMPS-2269
  it.each(['user', '', 'x'.repeat(5000)])('IMPS-2248 --writerName of %j is a usage error that reads nothing', async (writerName) => {
    const folder = makeFolder()
    const ran = await runCli(folder, ['applyCommands', PLAN, '--request', '-', '--writerName', writerName], {
      stdin: () => { throw new Error('standard input was read') },
    })
    expect(ran.code).toBe(2)
    expect(refusalOf(ran)).toMatchObject({ refusedBy: 'relay', member: 'applyCommands', reason: 'malformedRequest' })
    expect(ran.stderr).not.toBe('')
    expect(folderOf(folder)).toEqual({})
  })

  it.each([
    { given: 'no stamp', reason: 'malformedRequest' },
    { given: 'the stamp from before the person saved', reason: 'staleStamp' },
  ])('SCN-433 a write with $given is refused as $reason', async ({ given, reason }) => {
    const folder = makeFolder({ [PLAN]: CURRENT })
    const stale = await stampOfFile(folder)
    const saved = documentOf()
    saved['documentStamp'].documentUpdatedAt = '2026-09-01T00:00:00Z'
    writeFileSync(join(folder, PLAN), textOf(saved))
    const before = folderOf(folder)
    const request = requestOf([renameOf(2, NEW_NAME)], given === 'no stamp' ? undefined : stale)
    const ran = await runCli(folder, ['applyCommands', PLAN, '--request', request])
    expect(ran.code).toBe(1)
    expect(refusalOf(ran)['reason']).toBe(reason)
    if (reason === 'staleStamp') expect(ran.stdout).toContain('2026-09-01T00:00:00Z')
    expect(folderOf(folder)).toEqual(before)
  })

  it('IMPS-2240 a file without a stamp takes the default stamp that readStamp returns', async () => {
    const document = documentOf()
    delete document['documentStamp']
    const folder = makeFolder({ [PLAN]: textOf(document) })
    const ran = await apply(folder, [renameOf(2, NEW_NAME)])
    expect(ran.code).toBe(0)
    expect(taskIn(folder, 2)['name']).toBe(NEW_NAME)
  })

  it('SCN-434 --dryRun returns the differences and the file stamp and writes nothing', async () => {
    const folder = makeFolder({ [PLAN]: CURRENT })
    const before = folderOf(folder)
    const command = { type: 'editTask', taskUid: 2, set: { finish: '2027-05-18T17:00:00' } }
    const ran = await runCli(folder, ['applyCommands', PLAN, '--request', requestOf([command]), '--dryRun'])
    expect(ran.code).toBe(0)
    const answer = answerOf(ran)
    expect(answer['outcome'].isAccepted).toBe(true)
    expect(answer['changedTasks']).toContainEqual({
      taskUid: 2, field: 'finish', before: '2027-05-14T17:00:00', after: '2027-05-18T17:00:00',
    })
    expect(answer['expectedStamp']).toEqual(documentOf()['documentStamp'])
    expect(folderOf(folder)).toEqual(before)
  })

  it('IMPS-2241 changedTasks of an older file holds only what the command changed', async () => {
    const folder = makeFolder({ [PLAN]: VERSION_1 })
    const ran = await runCli(folder, ['applyCommands', PLAN, '--request', requestOf([renameOf(2, NEW_NAME)]), '--dryRun'])
    expect(answerOf(ran)['changedTasks']).toEqual([{ taskUid: 2, field: 'name', before: JOINT_TEST, after: NEW_NAME }])
    expect(answerOf(ran)).toHaveProperty('changedTasksOnOpen')
  })

  it.each([
    { label: 'a task', command: renameOf(2, NEW_NAME), parts: [] as string[] },
    { label: 'the project', command: { type: 'setStatusDateToNow' }, parts: ['scheduleData.project'] },
  ])('IMPS-2251 changedParts of an edit of $label is $parts', async ({ command, parts }) => {
    const folder = makeFolder({ [PLAN]: CURRENT })
    const dry = await runCli(folder, ['applyCommands', PLAN, '--request', requestOf([command]), '--dryRun'])
    expect(answerOf(dry)['changedParts']).toEqual(parts)
    const written = await apply(folder, [command])
    expect(written.code).toBe(0)
    expect(answerOf(written)['changedParts']).toEqual(parts)
  })
})

describe('GoodRelax Scheduler Command Line Interface converts an older file and keeps the content from before (FR-397)', () => {
  it.each([
    { form: 'alpha', text: ALPHA, version: undefined },
    { form: 'early beta', text: textOf(EARLY_BETA), version: undefined },
    { form: 'GRS JSON 1.0.0', text: textOf((convertEarlyBetaToSemver(EARLY_BETA, EARLY_BETA_STAMP, '1.0.0') as Loose)['doc']), version: '1.0.0' },
  ])('SCN-435 two edits of an $form file keep the unconverted bytes in one dated file', async ({ text, version }) => {
    const folder = makeFolder({ [PLAN]: text })
    const uid = await firstTaskUidOf(folder)
    const clock = fakeClock()
    const first = await apply(folder, [renameOf(uid, NEW_NAME)], { clock })
    expect(first.code).toBe(0)
    const firstWritten = readFileSync(join(folder, PLAN), 'utf8')
    const second = await apply(folder, [renameOf(uid, `${NEW_NAME} 2`)], { clock })
    expect(second.code).toBe(0)
    expect(documentIn(folder)['grsJsonVersion']).toBe(CURRENT_VERSION)
    expect(Object.keys(folderOf(folder))).toEqual([DATED, PLAN, bakOf(PLAN)].sort())
    expect(readFileSync(join(folder, DATED), 'utf8')).toBe(text)
    expect(readFileSync(join(folder, bakOf(PLAN)), 'utf8')).toBe(firstWritten)
    expect(first.stderr).toContain(DATED)
    expect(first.stderr).toMatch(OPEN_WARNING)
    expect(answerOf(first)['grsJsonVersion'].after).toBe(CURRENT_VERSION)
    if (version !== undefined) expect(answerOf(first)['grsJsonVersion'].before).toBe(version)
  })

  // Spec: IMPS-2269
  it('IMPS-2269 an alpha file with a bad third baseline row after a dropped one is refused at the row as given', async () => {
    const alpha = JSON.parse(ALPHA.replace(/^\uFEFF/, '')) as Loose
    const [first, second] = alpha['schedule'].tasks as Loose[]
    const row = (uid: number, start: string): Loose => ({ uid, name: 'B', start, finish: '2026-12-02T17:00:00', milestone: false, carry: {}, carryElements: [] })
    alpha['schedule'].baselineTasks = [
      row(first?.['uid'] as number, '2026-12-01T08:00:00'),
      row(first?.['uid'] as number, '2026-12-01T08:00:00'),
      row(second?.['uid'] as number, 'no date'),
    ]
    const folder = makeFolder({ [PLAN]: textOf(alpha) })
    const before = folderOf(folder)
    const ran = await apply(folder, [renameOf(first?.['uid'] as number, NEW_NAME)], {}, PLAN)
    expect(ran.code).toBe(1)
    const pointer = String(refusalOf(ran)['documentFaults']?.[0]?.jsonPointer)
    expect(pointer.replace(/\/start$/, '')).toBe('/schedule/baselineTasks/2')
    expect(folderOf(folder)).toEqual(before)
  })

  it('IMPS-2244 a minor version rise is told in the answer, with no cannot-open warning and no conversion backup', async () => {
    const recent = '\u8a08\u753b-auto-bak-20261230-235000.json'
    const folder = makeFolder({ [PLAN]: textOf({ ...documentOf(), grsJsonVersion: '2.0.0' }), [recent]: CURRENT })
    const ran = await apply(folder, [renameOf(2, NEW_NAME)])
    expect(ran.code).toBe(0)
    expect(answerOf(ran)['grsJsonVersion']).toEqual({ before: '2.0.0', after: CURRENT_VERSION })
    expect(ran.stderr).toContain(CURRENT_VERSION)
    expect(ran.stderr).not.toMatch(OPEN_WARNING)
    expect(Object.keys(folderOf(folder))).toEqual([recent, PLAN, bakOf(PLAN)].sort())
  })

  it.each(['file', 'folder'])('SCN-436 a %s that already has the dated name stays and the next second is used', async (kind) => {
    const folder = makeFolder({ [PLAN]: VERSION_1 })
    if (kind === 'file') writeFileSync(join(folder, DATED), 'an earlier conversion backup')
    else mkdirSync(join(folder, DATED))
    const earlier = folderOf(folder)[DATED]
    const ran = await apply(folder, [renameOf(2, NEW_NAME)])
    expect(ran.code).toBe(0)
    expect(folderOf(folder)[DATED]).toBe(earlier)
    expect(readFileSync(join(folder, DATED_NEXT), 'utf8')).toBe(VERSION_1)
  })

  it('IMPS-2252 a file name without an extension takes the date at its end', async () => {
    const folder = makeFolder({ plan: VERSION_1 })
    expect((await apply(folder, [renameOf(2, NEW_NAME)], {}, 'plan')).code).toBe(0)
    expect(readFileSync(join(folder, 'plan-auto-bak-20261230-235100'), 'utf8')).toBe(VERSION_1)
  })
})

describe('GoodRelax Scheduler Command Line Interface refuses or does nothing and leaves the folder as it was (FR-397)', () => {
  // Spec: IMPS-2245
  it.each(['content', 'file entity', 'permission'])('SCN-437 a change of the %s after the open is refused as fileChanged', async (what) => {
    const folder = makeFolder({ [PLAN]: CURRENT })
    const path = join(folder, PLAN)
    const theirs = what === 'content' ? textOf(documentOf([taskOf(1, 'theirs')])) : CURRENT
    let after: Record<string, string> = {}
    const ran = await apply(folder, [renameOf(2, NEW_NAME)], {
      wrap: (real) => ({
        /** @purity non-pure */
        writeFileIfUnchanged: (...args) => {
          if (what === 'content') writeFileSync(path, theirs)
          if (what === 'file entity') {
            writeFileSync(`${path}.theirs`, theirs)
            renameSync(`${path}.theirs`, path)
          }
          if (what === 'permission') chmodSync(path, 0o444)
          after = folderOf(folder)
          return real.writeFileIfUnchanged(...args)
        },
      }),
    })
    expect(ran.code).toBe(1)
    expect(refusalOf(ran)['reason']).toBe('fileChanged')
    expect(readFileSync(path, 'utf8')).toBe(theirs)
    expect(folderOf(folder)).toEqual(after)
  })

  // Spec: IMPS-2249
  it('SCN-438 a command that changes nothing writes nothing', async () => {
    const folder = makeFolder({ [PLAN]: CURRENT })
    const before = folderOf(folder)
    const ran = await apply(folder, [renameOf(2, JOINT_TEST)])
    expect(ran.code).toBe(0)
    expect(folderOf(folder)).toEqual(before)
  })

  it.each([
    { form: 'current', text: CURRENT, backup: true },
    { form: 'current', text: CURRENT, backup: false },
    { form: 'GRS JSON 1.0.0', text: VERSION_1, backup: true },
    { form: 'GRS JSON 1.0.0', text: VERSION_1, backup: false },
  ])('SCN-439 a refused replacement of a $form file (.bak before: $backup) restores the folder', async ({ text, backup }) => {
    const folder = makeFolder(backup ? { [PLAN]: text, [bakOf(PLAN)]: 'the earlier backup' } : { [PLAN]: text })
    const before = folderOf(folder)
    refusedDestination.path = join(folder, PLAN)
    const refused = await apply(folder, [renameOf(2, NEW_NAME)])
    expect(refused.code).toBe(1)
    expect(refusalOf(refused)['reason']).toBe('saveFolderUnavailable')
    expect(refusedDestination.namesAtRefusal).toContain(DATED)
    expect(folderOf(folder)).toEqual(before)
    refusedDestination.path = ''
    expect((await apply(folder, [renameOf(2, NEW_NAME)])).code).toBe(0)
    expect(taskIn(folder, 2)['name']).toBe(NEW_NAME)
  })

  // Spec: IMPS-2250
  it.each([
    { form: 'current', text: CURRENT },
    { form: 'GRS JSON 1.0.0', text: VERSION_1 },
  ])('IMPS-2252 a dated backup of a $form file that cannot be written refuses and restores the folder', async ({ text }) => {
    const folder = makeFolder({ [PLAN]: text, [bakOf(PLAN)]: 'the earlier backup' })
    const before = folderOf(folder)
    refusedDatedBackup.isOn = true
    const ran = await apply(folder, [renameOf(2, NEW_NAME)])
    expect(refusedDatedBackup.attempts).toBeGreaterThan(0)
    expect(ran.code).toBe(1)
    expect(refusalOf(ran)['reason']).toBe('saveFolderUnavailable')
    expect(folderOf(folder)).toEqual(before)
  })

  // Spec: IMPS-2246
  it.each([
    { state: 'the file is read-only', text: CURRENT },
    { state: 'a folder has the plain backup name', text: CURRENT },
    { state: 'a folder has the plain backup name of an older file', text: VERSION_1 },
  ])('SCN-446 $state: refused with exit 1 and nothing changes', async ({ state, text }) => {
    const folder = makeFolder({ [PLAN]: text })
    if (state === 'the file is read-only') chmodSync(join(folder, PLAN), 0o444)
    else mkdirSync(join(folder, bakOf(PLAN)))
    const before = folderOf(folder)
    const ran = await apply(folder, [renameOf(2, NEW_NAME)])
    expect(ran.code).toBe(1)
    expect(refusalOf(ran)['reason']).toBe('saveFolderUnavailable')
    expect(folderOf(folder)).toEqual(before)
  })

  // Spec: IMPS-2246
  it('SCN-447 a symbolic link stays a link, and its target is edited with the backup beside it', async () => {
    const other = makeFolder({ [PLAN]: CURRENT })
    const folder = makeFolder()
    const link = linkSchedule(join(other, PLAN), folder, 'link.json')
    expect((await apply(folder, [renameOf(2, NEW_NAME)], {}, link.given)).code).toBe(0)
    expect(taskIn(other, 2)['name']).toBe(NEW_NAME)
    expect(readFileSync(join(other, bakOf(PLAN)), 'utf8')).toBe(CURRENT)
    expect(readFileSync(join(other, DATED), 'utf8')).toBe(CURRENT)
    expect(lstatSync(join(folder, link.entry)).isSymbolicLink()).toBe(true)
    expect(linkTargetOf(join(folder, link.entry))).toBe(resolve(link.pointsTo))
    expect(Object.keys(folderOf(folder))).toEqual([link.entry])
  })

  it('SCN-448 the byte order mark, the missing final line end and the permission are kept', async () => {
    const folder = makeFolder({ [PLAN]: BOM + CURRENT.trimEnd() })
    chmodSync(join(folder, PLAN), 0o640)
    expect((await apply(folder, [renameOf(2, NEW_NAME)])).code).toBe(0)
    const written = readFileSync(join(folder, PLAN), 'utf8')
    expect(written.startsWith(BOM)).toBe(true)
    expect(written.endsWith('}')).toBe(true)
    expect(statSync(join(folder, PLAN)).mode & 0o777).toBe(platformMode(0o640))
    expect(statSync(join(folder, bakOf(PLAN))).mode & 0o777).toBe(platformMode(0o640))
  })

  it('SCN-454 a schedule with a date that does not exist is not written until the date is fixed', async () => {
    const tasks = [taskOf(1, DESIGN), taskOf(2, JOINT_TEST, { start: '2027-02-30T08:00:00' }), taskOf(3, UNIT_TEST)]
    const folder = makeFolder({ [PLAN]: textOf(documentOf(tasks)) })
    const before = folderOf(folder)
    const refused = await apply(folder, [renameOf(3, NEW_NAME)])
    expect(refused.code).toBe(1)
    expect(refusalOf(refused)['reason']).toBe('documentInvalid')
    expect(refused.stdout).toContain('"/scheduleData/tasks/1/start"')
    expect(folderOf(folder)).toEqual(before)
    const fixed = await apply(folder, [{ type: 'editTask', taskUid: 2, set: { start: '2027-03-01T08:00:00' } }])
    expect(fixed.code).toBe(0)
    expect(taskIn(folder, 2)['start']).toBe('2027-03-01T08:00:00')
  })

  it.each([
    {
      fault: 'a parent that no task has',
      document: documentOf([taskOf(1, DESIGN), taskOf(2, JOINT_TEST, { parentTaskUid: 999 })]),
    },
    {
      fault: 'a project calendar without a working weekday',
      document: ((made: Loose) => {
        for (const calendar of made['scheduleData'].calendars) {
          for (const day of calendar.weekDays) {
            day.dayWorking = false
            delete day.workingTimes
          }
          delete calendar.exceptions
        }
        return made
      })(documentOf()),
    },
  ])('IMPS-2242 $fault: the schedule is not written', async ({ document }) => {
    const folder = makeFolder({ [PLAN]: textOf(document) })
    const before = folderOf(folder)
    const request = requestOf([renameOf(1, NEW_NAME)], document['documentStamp'])
    const ran = await runCli(folder, ['applyCommands', PLAN, '--request', request])
    expect(ran.code).toBe(1)
    expect(refusalOf(ran)['reason']).toBe('documentInvalid')
    expect(folderOf(folder)).toEqual(before)
  })
})

describe('GoodRelax Scheduler Command Line Interface works in a folder and on a file with Japanese names (FR-397, FR-398)', () => {
  // Spec: IMPS-2243, IMPS-2250, IMPS-2252, IMPS-2254, IMPS-2257
  it('IMPS-2250 edits, the cleanup and exports leave exactly the expected names and no temporary file', async () => {
    const folder = join(makeFolder(), '\u57fa\u672c\u8a2d\u8a08')
    mkdirSync(folder)
    writeFileSync(join(folder, PLAN), CURRENT)
    const bak = bakOf(PLAN)
    const made = '\u8a08\u753b-auto-bak-20261230-100000.json'
    const old = '\u8a08\u753b-auto-bak-20261101-100000.json'
    const newer = Array.from({ length: 9 }, (_, at) => `\u8a08\u753b-auto-bak-202612${String(20 + at)}-100000.json`)
    const names = (): string[] => readdirSync(folder).sort()
    const at = (minute: number) => ({ clock: fakeClock(new Date(2026, 11, 30, 10, minute, 0)) })

    expect((await apply(folder, [renameOf(2, NEW_NAME)], at(0))).code).toBe(0)
    expect(names()).toEqual([PLAN, bak, made].sort())
    expect((await apply(folder, [renameOf(2, `${NEW_NAME} 2`)], at(5))).code).toBe(0)
    expect(names()).toEqual([PLAN, bak, made].sort())

    for (const name of [old, ...newer]) writeFileSync(join(folder, name), CURRENT)
    expect((await apply(folder, [renameOf(2, `${NEW_NAME} 3`)], at(6))).code).toBe(0)
    expect(names()).toEqual([PLAN, bak, made, ...newer].sort())
    expect(taskIn(folder, 2)['name']).toBe(`${NEW_NAME} 3`)

    const out = '\u66f8\u304d\u51fa\u3057.xml'
    const exported = ['exportMspdi', PLAN, '--fileName', out]
    expect((await runCli(folder, exported)).code).toBe(0)
    expect(names()).toEqual([PLAN, bak, made, ...newer, out].sort())
    const first = readFileSync(join(folder, out), 'utf8')
    expect((await runCli(folder, [...exported, '--canOverwrite', 'true'])).code).toBe(0)
    expect(names()).toEqual([PLAN, bak, made, ...newer, out, bakOf(out)].sort())
    expect(readFileSync(join(folder, bakOf(out)), 'utf8')).toBe(first)
  })
})

describe('GoodRelax Scheduler Command Line Interface writes no fix without the stamp of the caller (FR-397)', () => {
  const PARENT_FINISH = '2027-05-21T17:00:00'
  /** @purity pure */
  function planWithFixes(): Loose {
    const spans = [
      taskOf(1, DESIGN, { finish: PARENT_FINISH }),
      taskOf(2, JOINT_TEST, { parentTaskUid: 1 }),
      taskOf(3, UNIT_TEST, { parentTaskUid: 1, start: '2027-05-17T08:00:00', finish: '2027-05-26T17:00:00' }),
    ]
    const plan = documentOf(spans)
    plan['scheduleData'].project.statusDate = '2027-05-01T00:00:00'
    for (const group of plan['scheduleData'].taskGroups.slice(1)) {
      Object.assign(group, { parentTaskGroupId: plan['scheduleData'].taskGroups[0].id, showMode: 'shown' })
    }
    return plan
  }

  /** @purity pure */
  function planWithoutFixes(): Loose {
    const plan = documentOf()
    plan['scheduleData'].project.statusDate = '2027-05-01T00:00:00'
    return plan
  }

  it.each([
    { which: 'with fixes', plan: planWithFixes(), hasFixes: true },
    { which: 'without fixes', plan: planWithoutFixes(), hasFixes: false },
  ])('IMPS-2240 applyFixProposals without expectedStamp on a schedule $which is refused as malformedRequest', async ({ plan, hasFixes }) => {
    const folder = makeFolder({ [PLAN]: textOf(plan) })
    const found = answerOf(await runCli(folder, ['readDelayDiagnosis', PLAN, '--parts', 'fixProposals']))
    expect(found['fixProposals'].length > 0).toBe(hasFixes)
    const before = folderOf(folder)
    const ran = await runCli(folder, ['applyFixProposals', PLAN, '--fixProposalKeys', '[]'])
    expect(ran.code).toBe(1)
    expect(refusalOf(ran)).toMatchObject({ refusedBy: 'page', member: 'applyFixProposals', reason: 'malformedRequest' })
    expect(folderOf(folder)).toEqual(before)
  })
})

describe('GoodRelax Scheduler Command Line Interface never writes the same update time twice (FR-063, FR-064)', () => {
  const NOW = '2026-12-30T10:00:00Z'
  const NEXT_SECOND = '2026-12-30T10:00:01Z'

  /** @purity pure */
  function planStamped(times: Loose): string {
    const plan = documentOf()
    Object.assign(plan['documentStamp'], times)
    return textOf(plan)
  }

  // Why: the fake clock moves only on a wait, so every call of one test reads the same second.
  /** @purity non-pure */
  function stoppedClock(): { clock: ReturnType<typeof fakeClock> } {
    return { clock: fakeClock(new Date(NOW)) }
  }

  // Spec: IMPS-2260
  it('SCN-488 after two edits in the same second, the stamp of the first edit is refused as staleStamp', async () => {
    const folder = makeFolder({ [PLAN]: planStamped({ documentUpdatedAt: '2026-12-30T09:00:00Z' }) })
    const at = stoppedClock()
    expect((await apply(folder, [renameOf(2, NEW_NAME)], at)).code).toBe(0)
    const afterFirst = await stampOfFile(folder)
    const request = requestOf([renameOf(2, `${NEW_NAME} 2`)], afterFirst)
    const second = await runCli(folder, ['applyCommands', PLAN, '--request', request], at)
    expect(second.code, second.stderr).toBe(0)
    expect(documentIn(folder)['documentStamp'].documentUpdatedAt).toBe(NEXT_SECOND)
    const before = folderOf(folder)
    const late = requestOf([renameOf(2, `${NEW_NAME} 3`)], afterFirst)
    const third = await runCli(folder, ['applyCommands', PLAN, '--request', late], at)
    expect(third.code).toBe(1)
    expect(refusalOf(third)['reason']).toBe('staleStamp')
    expect(taskIn(folder, 2)['name']).toBe(`${NEW_NAME} 2`)
    expect(folderOf(folder)).toEqual(before)
  })

  // Spec: IMPS-2260
  it.each([
    { earlier: '2026-12-30T10:00:05Z', written: '2026-12-30T10:00:06Z' },
    { earlier: '2026-12-31T10:00:00Z', written: '2026-12-31T10:00:01Z' },
    { earlier: '2030-01-01T00:00:00Z', written: NOW },
  ])('SCN-490 an edit of a file stamped $earlier writes documentUpdatedAt $written', async ({ earlier, written }) => {
    const folder = makeFolder({ [PLAN]: planStamped({ documentUpdatedAt: earlier }) })
    const ran = await apply(folder, [renameOf(2, NEW_NAME)], stoppedClock())
    expect(ran.code, ran.stderr).toBe(0)
    expect(documentIn(folder)['documentStamp'].documentUpdatedAt).toBe(written)
  })

  // Spec: IMPS-2260
  it.each([
    { label: 'exactly now', times: { documentUpdatedAt: NOW }, written: NEXT_SECOND },
    { label: 'one second before now', times: { documentUpdatedAt: '2026-12-30T09:59:59Z' }, written: NOW },
    { label: 'exactly now plus 1 day', times: { documentUpdatedAt: '2026-12-31T10:00:00Z' }, written: '2026-12-31T10:00:01Z' },
    { label: 'now plus 1 day and 1 second', times: { documentUpdatedAt: '2026-12-31T10:00:01Z' }, written: NOW },
    {
      label: 'a scheduleDataUpdatedAt later than its documentUpdatedAt',
      times: { documentUpdatedAt: '2026-12-30T09:00:00Z', scheduleDataUpdatedAt: '2026-12-30T10:00:05Z' },
      written: '2026-12-30T10:00:06Z',
    },
  ])('IMPS-2260 a file stamped with $label is written with $written', async ({ times, written }) => {
    const folder = makeFolder({ [PLAN]: planStamped(times) })
    const ran = await apply(folder, [renameOf(2, NEW_NAME)], stoppedClock())
    expect(ran.code, ran.stderr).toBe(0)
    expect(documentIn(folder)['documentStamp']).toMatchObject({ documentUpdatedAt: written, scheduleDataUpdatedAt: written })
  })
})

describe('GoodRelax Scheduler Command Line Interface deletes an old backup of the same major version with a newer minor version (FR-397)', () => {
  // Spec: IMPS-2254
  it('IMPS-2254 condition 4: a newer minor version of the same major is deleted, and another major stays', async () => {
    const [major, minor] = CURRENT_VERSION.split('.').map(Number) as [number, number]
    const newerMinor = '\u8a08\u753b-auto-bak-20261101-100000.json'
    const otherMajor = '\u8a08\u753b-auto-bak-20261102-100000.json'
    const older = '\u8a08\u753b-auto-bak-20261103-100000.json'
    const newest = Array.from({ length: 10 }, (_, at) => `\u8a08\u753b-auto-bak-202612${String(20 + at)}-100000.json`)
    const folder = makeFolder({
      [PLAN]: CURRENT,
      [newerMinor]: textOf({ ...documentOf(), grsJsonVersion: `${major}.${minor + 1}.0` }),
      [otherMajor]: textOf({ ...documentOf(), grsJsonVersion: `${major + 1}.0.0` }),
      [older]: CURRENT,
      ...Object.fromEntries(newest.map((name) => [name, CURRENT])),
    })
    const ran = await apply(folder, [renameOf(2, NEW_NAME)])
    expect(ran.code, ran.stderr).toBe(0)
    const left = readdirSync(folder)
    expect(left).not.toContain(newerMinor)
    expect(left).not.toContain(older)
    expect(left).toContain(otherMajor)
    expect(ran.stderr).toContain(newerMinor)
    expect(ran.stderr).not.toContain(otherMajor)
  })
})

// Spec: IMPS-2243, IMPS-2257
describe('GoodRelax Scheduler Command Line Interface names its backup with -auto-bak before the extension (IMPS-2243, IMPS-2257)', () => {
  const PERSONS = 'kept by a person'

  it.each([
    { name: 'plan.json', backup: 'plan-auto-bak.json' },
    { name: 'plan.xml', backup: 'plan-auto-bak.xml' },
    { name: 'plan', backup: 'plan-auto-bak' },
    { name: 'plan.v2.json', backup: 'plan.v2-auto-bak.json' },
  ])('IMPS-2243 an edit of $name keeps the replaced bytes in $backup and leaves a person\'s $name.bak', async ({ name, backup }) => {
    const folder = makeFolder({ [name]: CURRENT, [`${name}.bak`]: PERSONS })
    const ran = await apply(folder, [renameOf(2, 'Acceptance')], {}, name)
    expect(ran.code, `${ran.stdout}\n${ran.stderr}`).toBe(0)
    expect(readFileSync(join(folder, backup), 'utf8')).toBe(CURRENT)
    expect(readFileSync(join(folder, `${name}.bak`), 'utf8')).toBe(PERSONS)
  })

  it.each(['read-only', 'a folder'])('IMPS-2243 an edit succeeds beside a <file>.bak that is %s and leaves it', async (state) => {
    const folder = makeFolder({ [PLAN]: CURRENT })
    const theirs = join(folder, `${PLAN}.bak`)
    if (state === 'a folder') mkdirSync(theirs)
    else {
      writeFileSync(theirs, PERSONS)
      chmodSync(theirs, 0o444)
    }
    const before = folderOf(folder)[`${PLAN}.bak`]
    const ran = await apply(folder, [renameOf(2, 'Acceptance')])
    expect(ran.code, `${ran.stdout}\n${ran.stderr}`).toBe(0)
    expect(folderOf(folder)[`${PLAN}.bak`]).toBe(before)
    expect(readFileSync(join(folder, bakOf(PLAN)), 'utf8')).toBe(CURRENT)
  })

  it.each([
    { command: 'exportJson', name: 'out.json', backup: 'out-auto-bak.json' },
    { command: 'exportMspdi', name: 'plan.xml', backup: 'plan-auto-bak.xml' },
  ])('IMPS-2257 an overwriting $command of $name leaves a person\'s $name.bak byte for byte', async ({ command, name, backup }) => {
    const folder = makeFolder({ [PLAN]: CURRENT, [name]: 'the earlier export', [`${name}.bak`]: PERSONS })
    const ran = await runCli(folder, [command, PLAN, '--fileName', name, '--canOverwrite', 'true'])
    expect(ran.code, `${ran.stdout}\n${ran.stderr}`).toBe(0)
    expect(answerOf(ran)['backupFilePath']).toBe(join(folder, backup))
    expect(readFileSync(join(folder, backup), 'utf8')).toBe('the earlier export')
    expect(readFileSync(join(folder, `${name}.bak`), 'utf8')).toBe(PERSONS)
  })
})
