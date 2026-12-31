// File: cr-954-gr-scheduler-cli-keeps-and-deletes-dated-backups.contract.test: CR-954: SCN-457 to SCN-459, 478, 479, when GoodRelax Scheduler Command Line Interface keeps and deletes dated backups.

import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, utimesSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  CURRENT_VERSION, PLAN, answerOf, apply, documentOf, fakeClock, folderOf, linkFile, linkSchedule, makeFolder, removeFolders,
  renameOf, requestOf, runCli, taskIn, taskOf, textOf, type Loose, type Ran, bakOf,
} from './cr-954-gr-scheduler-cli-fixtures'

const deletion = vi.hoisted(() => ({ refusedPath: '', silentPath: '', unreadablePath: '', isArmed: false, attempts: 0 }))

vi.mock('node:fs',
  /** @purity non-pure */
  async (importOriginal) => {
    const fs = await importOriginal<typeof import('node:fs')>()
    /** @purity non-pure */
    const refuse = (path: unknown, refusedPath: string): void => {
      if (refusedPath === '' || resolve(String(path)) !== refusedPath) return
      deletion.attempts += 1
      throw Object.assign(new Error('refused by the test'), { code: 'EPERM' })
    }
    return {
      ...fs,
      /** @purity non-pure */
      unlinkSync: (path: string) => {
        refuse(path, deletion.refusedPath)
        if (deletion.silentPath !== '' && resolve(path) === deletion.silentPath) {
          deletion.attempts += 1
          return
        }
        fs.unlinkSync(path)
      },
      /** @purity non-pure */
      lstatSync: (...args: Parameters<typeof fs.lstatSync>) => {
        if (deletion.isArmed) refuse(args[0], deletion.unreadablePath)
        return fs.lstatSync(...args)
      },
    }
  },
)

const ZONE = process.env['TZ']

afterEach(() => {
  Object.assign(deletion, { refusedPath: '', silentPath: '', unreadablePath: '', isArmed: false, attempts: 0 })
  if (ZONE === undefined) delete process.env['TZ']
  else process.env['TZ'] = ZONE
  removeFolders()
})

const NEW_NAME = 'Acceptance'
const CURRENT = textOf(documentOf())
const VERSION_1 = textOf({ ...documentOf(), grsJsonVersion: '1.0.0' })
const NEXT_MAJOR = `${Number(CURRENT_VERSION.split('.')[0]) + 1}.0.0`

// Why: everything but the two bytes of the name is a valid schedule, so only the encoding is at fault.
/** @purity pure */
function notUtf8(): Buffer {
  const bytes = Buffer.from(textOf(documentOf([taskOf(1, 'QZ')])))
  bytes.set([0xff, 0xfe], bytes.indexOf('QZ'))
  return bytes
}

/** @purity pure */
function dated(time: string, stem = '\u8a08\u753b', extension = '.json'): string {
  return `${stem}-auto-bak-${time}${extension}`
}

/** @purity pure */
function daily(month: string, first: number, count: number, stem?: string, extension?: string): string[] {
  return Array.from({ length: count }, (_, index) =>
    dated(`2026${month}${String(first + index).padStart(2, '0')}-100000`, stem, extension))
}

/** @purity pure */
function filesOf(names: readonly string[], content: string | Buffer = CURRENT): Record<string, string | Buffer> {
  return Object.fromEntries(names.map((name) => [name, content]))
}

// Why: ten backups younger than 30 days push every older one out of the newest 10 and are never deleted themselves.
const RECENT = daily('12', 20, 10)
const CONTROL = dated('20261101-100000')
const CANDIDATE_TIME = '20261102-100000'
const CANDIDATE = dated(CANDIDATE_TIME)
const MADE = dated('20261230-100000')

/** @purity non-pure */
function crowded(extra: Record<string, string | Buffer> = {}): string {
  return makeFolder({ [PLAN]: CURRENT, ...filesOf(RECENT), [CONTROL]: CURRENT, ...extra })
}

/** @purity non-pure */
function clockAt(hour = 10, minute = 0, second = 0) {
  return fakeClock(new Date(2026, 11, 30, hour, minute, second))
}

/** @purity non-pure */
async function edit(folder: string, file = PLAN, clock = clockAt()): Promise<Ran> {
  const ran = await apply(folder, [renameOf(2, NEW_NAME)], { clock }, file)
  expect(ran.code).toBe(0)
  return ran
}

/** @purity semi-pure-mutable */
function entriesOf(folder: string): string[] {
  return readdirSync(folder).sort()
}

/** @purity semi-pure-mutable */
function expectOnlyDeleted(ran: Ran, folder: string, before: readonly string[], deleted: readonly string[]): void {
  const after = entriesOf(folder)
  expect(before.filter((name) => !after.includes(name)).sort()).toEqual([...deleted].sort())
  for (const name of deleted) expect(ran.stderr).toContain(name)
}

/** @purity non-pure */
async function expectKeptBesideControl(folder: string, name: string): Promise<void> {
  const kept = folderOf(folder)[name]
  expect(kept).toBeDefined()
  const before = entriesOf(folder)
  const ran = await edit(folder)
  expectOnlyDeleted(ran, folder, before, [CONTROL])
  expect(folderOf(folder)[name]).toBe(kept)
}

describe('IMPS-2254 only a file that meets all four conditions is deleted', () => {
  it('IMPS-2254 control: a backup that meets all four conditions is deleted and named on standard error', async () => {
    const folder = crowded({ [CANDIDATE]: CURRENT })
    const before = entriesOf(folder)
    const ran = await edit(folder)
    expectOnlyDeleted(ran, folder, before, [CONTROL, CANDIDATE])
    expect(taskIn(folder, 2)['name']).toBe(NEW_NAME)
  })

  it.each([
    `\u8a08\u753b-bak-${CANDIDATE_TIME}.json`,
    '\u8a08\u753b.json.bak.v1',
    `${CANDIDATE}.bak`,
    dated(CANDIDATE_TIME, '\u8a08\u753b', '.bak'),
    dated(CANDIDATE_TIME, '\u5225\u306e\u8a08\u753b'),
    dated(CANDIDATE_TIME, '\u8a08'),
    dated('20260231-100000'),
    dated('20261131-100000'),
    dated('20251301-100000'),
    dated('20261102-240000'),
    dated('20261102-106000'),
    dated(CANDIDATE_TIME, '\u8a08\u753b', ''),
    dated(CANDIDATE_TIME, '\u8a08\u753b', '.txt'),
    dated(CANDIDATE_TIME, '\u8a08\u753b', '.JSON'),
    dated(`${CANDIDATE_TIME} \u306e\u5199\u3057`),
    dated(`${CANDIDATE_TIME}-2`),
    dated('20261102'),
  ])('IMPS-2254 condition 1 only fails: the name %s is not of the form, so the file stays', async (name) => {
    await expectKeptBesideControl(crowded({ [name]: CURRENT }), name)
  })

  it('IMPS-2254 condition 1 only fails: a folder with a backup name stays with what it holds', async () => {
    const folder = crowded()
    mkdirSync(join(folder, CANDIDATE))
    writeFileSync(join(folder, CANDIDATE, CANDIDATE), CURRENT)
    await expectKeptBesideControl(folder, CANDIDATE)
  })

  it.each(['another folder', 'the same folder'])('IMPS-2254 condition 1 only fails: a symbolic link to %s with a backup name stays, and its target too', async (where) => {
    const folder = crowded()
    const other = where === 'the same folder' ? folder : makeFolder()
    const target = join(other, 'target.json')
    writeFileSync(target, CURRENT)
    linkFile(target, join(folder, CANDIDATE))
    await expectKeptBesideControl(folder, CANDIDATE)
    expect(lstatSync(join(folder, CANDIDATE)).isSymbolicLink()).toBe(true)
    expect(readFileSync(target, 'utf8')).toBe(CURRENT)
  })

  it.each([
    { age: 'exactly 30 days old', time: '20261130-100000' },
    { age: '29 days 23 hours 59 minutes 59 seconds old', time: '20261130-100001' },
    { age: 'dated in the future', time: '20270115-100000' },
  ])('IMPS-2254 condition 2 only fails: a backup $age stays', async ({ time }) => {
    await expectKeptBesideControl(crowded({ [dated(time)]: CURRENT }), dated(time))
  })

  it('IMPS-2254 condition 2 boundary: a backup one second older than 30 days is deleted', async () => {
    const name = dated('20261130-095959')
    const folder = crowded({ [name]: CURRENT })
    const before = entriesOf(folder)
    expectOnlyDeleted(await edit(folder), folder, before, [CONTROL, name])
  })

  it.each([
    { old: 9, deleted: 0 },
    { old: 10, deleted: 1 },
    { old: 11, deleted: 2 },
  ])('IMPS-2254 condition 3: of $old old backups and the new one, the $deleted oldest are deleted', async ({ old, deleted }) => {
    const names = daily('11', 1, old)
    const folder = makeFolder({ [PLAN]: CURRENT, ...filesOf(names) })
    const before = entriesOf(folder)
    expectOnlyDeleted(await edit(folder), folder, before, names.slice(0, deleted))
    expect(existsSync(join(folder, MADE))).toBe(true)
  })

  it('IMPS-2254 condition 3: the date in the name decides the newest 10, not the modification time', async () => {
    const names = daily('11', 1, 10)
    const folder = makeFolder({ [PLAN]: CURRENT, ...filesOf(names) })
    utimesSync(join(folder, names[0]!), new Date(2027, 0, 1), new Date(2027, 0, 1))
    utimesSync(join(folder, names[1]!), new Date(2020, 0, 1), new Date(2020, 0, 1))
    const before = entriesOf(folder)
    expectOnlyDeleted(await edit(folder), folder, before, [names[0]!])
  })

  it('IMPS-2254 condition 3: folders, links, impossible dates and other names take none of the 10 places', async () => {
    const names = daily('11', 1, 10)
    const folder = makeFolder({
      [PLAN]: CURRENT,
      ...filesOf(names),
      ...filesOf([dated('20261131-100000'), dated('20261225-250000'), '\u8a08\u753b-bak-20261225-100000.json',
        dated('20261225-100000', '\u5225\u306e\u8a08\u753b'), dated('20261225-100000 2')]),
    })
    mkdirSync(join(folder, dated('20261226-100000')))
    linkFile(join(folder, PLAN), join(folder, dated('20261227-100000')))
    const before = entriesOf(folder)
    expectOnlyDeleted(await edit(folder), folder, before, [names[0]!])
  })

  it.each([
    { content: 'GRS JSON 1.0.0', bytes: VERSION_1 },
    { content: 'GRS JSON without grsJsonVersion', bytes: textOf({ ...documentOf(), grsJsonVersion: undefined }) },
    { content: 'GRS JSON of the next major version', bytes: textOf({ ...documentOf(), grsJsonVersion: NEXT_MAJOR }) },
    { content: 'no JSON', bytes: 'not a schedule' },
    { content: 'cut off', bytes: CURRENT.slice(0, CURRENT.length / 2) },
    { content: 'empty', bytes: '' },
    { content: 'not UTF-8 inside a task name', bytes: notUtf8() },
    { content: 'an empty JSON object', bytes: '{}' },
    { content: 'only the current version', bytes: textOf({ grsJsonVersion: CURRENT_VERSION }) },
    { content: 'the current version with a key the schema does not have', bytes: textOf({ ...documentOf(), unknownKey: 1 }) },
  ])('IMPS-2254 condition 4 only fails: an old backup that is $content stays', async ({ bytes }) => {
    await expectKeptBesideControl(crowded({ [CANDIDATE]: bytes }), CANDIDATE)
  })

  it.each([
    { content: 'an older minor version', bytes: textOf({ ...documentOf(), grsJsonVersion: '2.0.0' }) },
    { content: 'saved with a byte order mark', bytes: `\uFEFF${CURRENT}` },
  ])('IMPS-2254 condition 4 holds: an old backup of the same major version, $content, is deleted', async ({ bytes }) => {
    const folder = crowded({ [CANDIDATE]: bytes })
    const before = entriesOf(folder)
    expectOnlyDeleted(await edit(folder), folder, before, [CONTROL, CANDIDATE])
  })
})

describe('GoodRelax Scheduler Command Line Interface deletes only the backups of the file it wrote (IMPS-2246, IMPS-2253, IMPS-2254)', () => {
  it('IMPS-2254 a plan opened through a symbolic link cleans the folder of the target, not of the link', async () => {
    const target = crowded()
    const aliasFolder = makeFolder({
      ...filesOf([...RECENT, CONTROL]),
      ...filesOf([...daily('12', 20, 10, 'link'), dated('20261101-100000', 'link')]),
    })
    const link = linkSchedule(join(target, PLAN), aliasFolder, 'link.json')
    writeFileSync(join(target, dated('20261101-100000', 'link')), CURRENT)
    const untouched = folderOf(aliasFolder)
    const before = entriesOf(target)
    expectOnlyDeleted(await edit(aliasFolder, link.given), target, before, [CONTROL])
    expect(existsSync(join(target, MADE))).toBe(true)
    expect(folderOf(aliasFolder)).toEqual(untouched)
  })

  it.each([
    { stem: 'plan (v1.2) [a+b]{2}', extension: '.json', others: ['plan (v1x2) [a+b]{2}', 'plan v1.2 a', 'plan (v1.2) [a+b]'] },
    { stem: 'a.b', extension: '.json', others: ['axb', 'a', 'b'] },
    { stem: '^x$.y+', extension: '.json', others: ['x', 'y', 'x$.y'] },
    { stem: 'a-auto-bak-b', extension: '.json', others: ['a', 'b', 'a-auto-bak'] },
    { stem: 'a', extension: '.json', others: ['a-auto-bak-b', 'aa', 'xa'] },
    { stem: 'plan', extension: '', others: ['plan.json'] },
  ])('IMPS-2254 the file $stem$extension deletes only its own backups', async ({ stem, extension, others }) => {
    const own = dated('20261101-100000', stem, extension)
    const foreign = others.map((other) => dated(CANDIDATE_TIME, other, extension))
    if (extension === '') foreign.push(dated(CANDIDATE_TIME, stem, '.json'))
    const folder = makeFolder({
      [`${stem}${extension}`]: CURRENT,
      ...filesOf([...daily('12', 20, 10, stem, extension), own, ...foreign]),
    })
    const before = entriesOf(folder)
    expectOnlyDeleted(await edit(folder, `${stem}${extension}`), folder, before, [own])
    expect(existsSync(join(folder, dated('20261230-100000', stem, extension)))).toBe(true)
  })

  it('IMPS-2252 the name and the age of a backup use the local time of the PC', async () => {
    process.env['TZ'] = 'Asia/Tokyo'
    const clock = fakeClock(new Date(Date.UTC(2026, 11, 30, 1, 0, 0)))
    expect(clock.readCurrentTime().getHours()).toBe(10)
    const older = dated('20261130-095959')
    const boundary = dated('20261130-100000')
    const folder = crowded({ [older]: CURRENT, [boundary]: CURRENT })
    const before = entriesOf(folder)
    expectOnlyDeleted(await edit(folder, PLAN, clock), folder, before, [CONTROL, older])
    expect(existsSync(join(folder, MADE))).toBe(true)
  })
})

describe('GoodRelax Scheduler Command Line Interface keeps a dated backup when none is younger than 15 minutes (FR-397)', () => {
  it.each([
    { earlier: false, at: [10, 0, 0], made: '100000' },
    { earlier: true, at: [10, 14, 59], made: undefined },
    { earlier: true, at: [10, 15, 0], made: '101500' },
    { earlier: true, at: [9, 30, 0], made: '093000' },
  ])('SCN-457 earlier backup $earlier, edit at $at: new backup $made', async ({ earlier, at, made }) => {
    const folder = makeFolder({ [PLAN]: CURRENT, ...(earlier ? { [MADE]: 'the earlier backup' } : {}) })
    const before = entriesOf(folder)
    await edit(folder, PLAN, clockAt(...at))
    const added = entriesOf(folder).filter((name) => !before.includes(name) && name !== bakOf(PLAN))
    expect(added).toEqual(made === undefined ? [] : [dated(`20261230-${made}`)])
    for (const name of added) expect(readFileSync(join(folder, name), 'utf8')).toBe(CURRENT)
    expect(readFileSync(join(folder, bakOf(PLAN)), 'utf8')).toBe(CURRENT)
    if (earlier) expect(readFileSync(join(folder, MADE), 'utf8')).toBe('the earlier backup')
  })

  it.each(['folder', 'symbolic link', 'impossible date', 'other plan'])('IMPS-2253 a recent %s does not count as a dated backup', async (kind) => {
    const folder = makeFolder({ [PLAN]: CURRENT })
    const recent = dated('20261230-095900')
    if (kind === 'folder') mkdirSync(join(folder, recent))
    if (kind === 'symbolic link') linkFile(join(folder, PLAN), join(folder, recent))
    if (kind === 'impossible date') writeFileSync(join(folder, dated('20261230-095960')), CURRENT)
    if (kind === 'other plan') writeFileSync(join(folder, dated('20261230-095900', 'other')), CURRENT)
    await edit(folder)
    expect(readFileSync(join(folder, MADE), 'utf8')).toBe(CURRENT)
  })

  it('IMPS-2253 an empty file with a dated name 5 minutes old is no backup, so a new one is kept', async () => {
    const empty = dated('20261230-095500')
    const folder = makeFolder({ [PLAN]: CURRENT, [empty]: '' })
    await edit(folder)
    expect(entriesOf(folder)).toContain(MADE)
    expect(readFileSync(join(folder, MADE), 'utf8')).toBe(CURRENT)
    expect(readFileSync(join(folder, empty), 'utf8')).toBe('')
  })

  it('IMPS-2253 a conversion keeps a dated backup although one is a minute old', async () => {
    const folder = makeFolder({ [PLAN]: VERSION_1, [dated('20261230-095900')]: CURRENT })
    const ran = await edit(folder)
    expect(readFileSync(join(folder, MADE), 'utf8')).toBe(VERSION_1)
    expect(ran.stderr).toContain(MADE)
  })
})

describe('GoodRelax Scheduler Command Line Interface cleans old dated backups (FR-397)', () => {
  it('SCN-458 the newest 10 and the content from before a conversion stay', async () => {
    const names = daily('11', 1, 12)
    const folder = makeFolder({ [PLAN]: CURRENT, ...filesOf(names), [names[0]!]: VERSION_1 })
    const before = entriesOf(folder)
    const ran = await edit(folder)
    expect(existsSync(join(folder, MADE))).toBe(true)
    expectOnlyDeleted(ran, folder, before, [names[1]!, names[2]!])
    for (const name of [names[0]!, ...names.slice(3)]) expect(ran.stderr).not.toContain(name)
  })

  it.each([
    '\u8a08\u753b-bak-20261101-100000.json',
    dated('20261101'),
    dated('20261101-100000 \u306e\u5199\u3057'),
    dated('20261340-100000'),
    '\u8a08\u753b.json.bak.v1',
    dated('20261101-100000', '\u5225\u306e\u8a08\u753b'),
  ])('SCN-459 %s made by a person or for another plan is not deleted', async (name) => {
    const names = daily('12', 1, 12)
    const folder = makeFolder({ [PLAN]: CURRENT, ...filesOf(names), [name]: CURRENT })
    utimesSync(join(folder, name), new Date(2026, 10, 1), new Date(2026, 10, 1))
    const before = entriesOf(folder)
    const kept = folderOf(folder)[name]
    expectOnlyDeleted(await edit(folder), folder, before, [])
    expect(folderOf(folder)[name]).toBe(kept)
  })

  it('SCN-478 a backup the OS will not delete is named, and the edit succeeds', async () => {
    const folder = crowded({ [CANDIDATE]: CURRENT })
    deletion.refusedPath = join(folder, CONTROL)
    const before = entriesOf(folder)
    const ran = await edit(folder)
    expect(deletion.attempts).toBeGreaterThan(0)
    expect(taskIn(folder, 2)['name']).toBe(NEW_NAME)
    expect(ran.stderr).toContain(CONTROL)
    expect(readFileSync(join(folder, CONTROL), 'utf8')).toBe(CURRENT)
    expectOnlyDeleted(ran, folder, before, [CANDIDATE])
  })

  // Why: with the new backup, 11 old ones give two deletions; a refused one among the newest leaves only one.
  it.each([
    { which: 'the oldest', at: 0, deleted: [1] },
    { which: 'the newest of the old ones', at: 10, deleted: [0] },
  ])('IMPS-2254 a backup whose entry the OS refuses to read after the write, $which, counts as no backup', async ({ at, deleted }) => {
    const names = daily('11', 1, 11)
    const folder = makeFolder({ [PLAN]: CURRENT, ...filesOf(names) })
    const refused = names[at]!
    deletion.unreadablePath = join(folder, refused)
    const before = entriesOf(folder)
    const ran = await apply(folder, [renameOf(2, NEW_NAME)], {
      clock: clockAt(),
      wrap: (real) => ({
        /** @purity non-pure */
        deleteOldAutoBackups: (...args) => {
          deletion.isArmed = true
          return real.deleteOldAutoBackups(...args)
        },
      }),
    })
    deletion.isArmed = false
    expect(deletion.attempts).toBeGreaterThan(0)
    expect(ran.code).toBe(0)
    expect(answerOf(ran)['isAccepted']).toBe(true)
    expect(taskIn(folder, 2)['name']).toBe(NEW_NAME)
    expect(readFileSync(join(folder, refused), 'utf8')).toBe(CURRENT)
    expectOnlyDeleted(ran, folder, before, deleted.map((index) => names[index]!))
  })

  it('IMPS-2254 a removal that silently removes nothing is told as not deleted, never as deleted', async () => {
    const folder = crowded({ [CANDIDATE]: CURRENT })
    deletion.silentPath = join(folder, CONTROL)
    const ran = await edit(folder)
    expect(deletion.attempts).toBeGreaterThan(0)
    expect(answerOf(ran)['isAccepted']).toBe(true)
    expect(readFileSync(join(folder, CONTROL), 'utf8')).toBe(CURRENT)
    const lines = ran.stderr.split('\n')
    const deletedLine = lines.find((line) => line.includes(CANDIDATE))!
    const aboutControl = lines.filter((line) => line.includes(CONTROL))
    expect(aboutControl).not.toEqual([])
    expect(aboutControl).not.toContain(deletedLine.replace(CANDIDATE, CONTROL))
    for (const line of aboutControl) expect(line).toMatch(/\bnot\b|cannot/i)
  })

  it.each(['a --dryRun call', 'a call with a stale stamp', 'a command that changes nothing'])(
    'SCN-479 %s makes no dated backup and deletes none', async (call) => {
      const folder = crowded()
      const before = folderOf(folder)
      const unchanged = documentOf()['scheduleData'].tasks[1].name as string
      const stale: Loose = { ...documentOf()['documentStamp'], documentUpdatedAt: '2020-01-01T00:00:00Z' }
      const clock = clockAt()
      const ran = call === 'a --dryRun call'
        ? await runCli(folder, ['applyCommands', PLAN, '--request', requestOf([renameOf(2, NEW_NAME)]), '--dryRun'], { clock })
        : call === 'a call with a stale stamp'
          ? await runCli(folder, ['applyCommands', PLAN, '--request', requestOf([renameOf(2, NEW_NAME)], stale)], { clock })
          : await apply(folder, [renameOf(2, unchanged)], { clock })
      expect(ran.code).toBe(call === 'a call with a stale stamp' ? 1 : 0)
      expect(folderOf(folder)).toEqual(before)
      const listed = entriesOf(folder)
      expectOnlyDeleted(await edit(folder), folder, listed, [CONTROL])
    })
})

// Spec: IMPS-2253, IMPS-2254
describe('GoodRelax Scheduler Command Line Interface never takes the plain backup for a dated backup (IMPS-2253, IMPS-2254)', () => {
  it('IMPS-2253 a plain backup written a moment ago is not counted, so the edit keeps a dated backup', async () => {
    const folder = makeFolder({ [PLAN]: CURRENT, [bakOf(PLAN)]: CURRENT })
    utimesSync(join(folder, bakOf(PLAN)), new Date(2026, 11, 30, 9, 59, 0), new Date(2026, 11, 30, 9, 59, 0))
    await edit(folder)
    expect(readFileSync(join(folder, MADE), 'utf8')).toBe(CURRENT)
  })

  it('IMPS-2254 old plain backups stay while the cleanup deletes old dated backups', async () => {
    const others = [bakOf('out.json'), bakOf('other.json')]
    const folder = crowded(filesOf([CANDIDATE, ...others]))
    const old = new Date(2026, 9, 1)
    for (const name of others) utimesSync(join(folder, name), old, old)
    const before = entriesOf(folder)
    const ran = await edit(folder)
    expectOnlyDeleted(ran, folder, before, [CONTROL, CANDIDATE])
    for (const name of [...others, bakOf(PLAN)]) {
      expect(readFileSync(join(folder, name), 'utf8'), name).toBe(CURRENT)
      expect(ran.stderr).not.toContain(name)
    }
  })
})
