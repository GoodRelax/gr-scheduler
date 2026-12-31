// File: cr-954-gr-scheduler-cli-exports-and-runs.contract.test: CR-954: SCN-430, 431, 440 to 442, 449 to 451, 453, 455, 456, 481 and 496, exports, usage and readTasks.

import { spawnSync } from 'node:child_process'
import { chmodSync, linkSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { readRepoFile } from '../spec-files'
import {
  CURRENT_VERSION, DESIGN, IS_WINDOWS, JOINT_TEST, PLAN, answerOf, documentOf, folderOf, linkFile, linkFolder, loadTool, makeFolder,
  refusalOf, removeFolders, renameOf, requestOf, runCli, taskOf, textOf, type Loose, bakOf,
} from './cr-954-gr-scheduler-cli-fixtures'

const refusedDestination = vi.hoisted(() => ({ path: '', times: 0 }))

vi.mock('node:fs',
  /** @purity non-pure */
  async (importOriginal) => {
    const fs = await importOriginal<typeof import('node:fs')>()
    return {
      ...fs,
      /** @purity non-pure */
      renameSync: (from: string, to: string) => {
        if (resolve(to) === refusedDestination.path && refusedDestination.times > 0) {
          refusedDestination.times -= 1
          throw Object.assign(new Error('refused by the test'), { code: 'EPERM' })
        }
        fs.renameSync(from, to)
      },
    }
  },
)

const BUILT_AT = '2026-12-30T11:04:13Z'
const SEMVER = '2026.1230.110413'
let bundlePath = ''

beforeAll(async () => {
  const { bundleCli } = await loadTool('gr-scheduler-cli/build-standalone.mjs')
  const folder = makeFolder()
  bundlePath = join(folder, 'gr-scheduler-cli.mjs')
  writeFileSync(bundlePath, await bundleCli({ isStandalone: true, version: { semver: SEMVER, builtAt: BUILT_AT } }))
})

afterEach(() => { refusedDestination.path = '' })
afterAll(removeFolders)

const XML = '\u524d\u306e\u66f8\u304d\u51fa\u3057.xml'
const COPY = '\u5199\u3057.json'
const CURRENT = textOf(documentOf())
const SHIFT_JIS_NAME = Buffer.from([0x8c, 0x9f, 0x8f, 0xd8])
const MARK = '@@name@@'

/** @purity pure */
function inShiftJis(text: string): Buffer {
  const [head, tail] = text.split(MARK) as [string, string]
  return Buffer.concat([Buffer.from(head), SHIFT_JIS_NAME, Buffer.from(tail)])
}

/** @purity non-pure */
function launched(files: Record<string, string | Buffer> = {}): string {
  return makeFolder({ [PLAN]: CURRENT, ...files })
}

/** @purity pure */
function exportOf(tool: string, fileName: string, ...flags: string[]): string[] {
  return [tool, PLAN, '--fileName', fileName, ...flags]
}

describe('readTasks of GoodRelax Scheduler Command Line Interface (FR-388)', () => {
  const NOTE = '\u5b9f\u7e3e 340,000 \u30c8\u30fc\u30af\u30f3'
  const TWO = textOf(documentOf([taskOf(1, DESIGN, { notes: 'n' }, { aiUsageNote: NOTE }), taskOf(2, JOINT_TEST)]))
  const columnRow = readRepoFile('docs/spec/_assets/tbl-agent-api-members.md', 'utf8').split('\n')
    .find((line) => line.startsWith('| AV-47 |'))!
  const COLUMNS = [...columnRow.split('|')[3]!.matchAll(/`'(\w+)'`/g)].map((found) => found[1]!)

  it('SCN-430 aiUsageNote is returned only when it is named', async () => {
    const folder = makeFolder({ [PLAN]: TWO })
    const named = answerOf(await runCli(folder, ['readTasks', PLAN, '--columnKeys', '["aiUsageNote"]']))
    expect(named['tasks']).toEqual([{ taskUid: 1, aiUsageNote: NOTE }, { taskUid: 2, aiUsageNote: null }])
    const combined = answerOf(await runCli(folder, ['readTasks', PLAN, '--columnKeys', '["actualToPlannedDurationPercent","aiUsageNote"]']))
    expect(combined['tasks']).toEqual([
      { taskUid: 1, actualToPlannedDurationPercent: 0, aiUsageNote: NOTE },
      { taskUid: 2, actualToPlannedDurationPercent: 0, aiUsageNote: null },
    ])
    const all = answerOf(await runCli(folder, ['readTasks', PLAN, '--columnKeys', '[]']))
    const expected = ['taskUid', ...COLUMNS.filter((name) => name !== 'notes' && name !== 'aiUsageNote')].sort()
    for (const task of all['tasks']) expect(Object.keys(task).sort()).toEqual(expected)
  })

  it.each(['--taskUids', '--progressStatuses'])('SCN-431 an empty %s does not narrow the tasks', async (name) => {
    const folder = makeFolder({ [PLAN]: TWO })
    const answer = answerOf(await runCli(folder, ['readTasks', PLAN, name, '[]']))
    expect(answer['tasks'].map((task: Loose) => task['taskUid'])).toEqual([1, 2])
    expect(answer['missingTaskUids']).toEqual([])
  })
})

/** @purity non-pure */
function launchedBelow(files: Record<string, string> = {}): { parent: string; folder: string } {
  const parent = makeFolder()
  const folder = join(parent, 'launch')
  mkdirSync(folder)
  for (const [name, content] of Object.entries({ [PLAN]: CURRENT, ...files })) writeFileSync(join(folder, name), content)
  return { parent, folder }
}

const MATTER = '\u6848\u4ef6A'
const FULL_XML = '\u8a08\u753b.xml'

describe('GoodRelax Scheduler Command Line Interface exports into the folder where GoodRelax Scheduler Command Line Interface was launched (FR-398)', () => {
  // Spec: IMPS-2255, IMPS-2256, IMPS-2257
  it.each([
    { tool: 'exportJson', name: `../${PLAN}`, reason: 'badFileName' },
    { tool: 'exportJson', name: '\u8a08\u753b.xml', reason: 'badFileName' },
    { tool: 'exportJson', name: PLAN, reason: 'badFileName' },
    { tool: 'exportMspdi', name: XML, reason: 'fileExists' },
    { tool: 'exportMspdi', name: 'out.json', reason: 'badFileName' },
    { tool: 'exportJson', name: `<launch folder>/../${PLAN}`, reason: 'badFileName' },
    // Why: on Windows a drive path is a full path that GoodRelax Scheduler Command Line Interface takes, so this example holds on the other systems only.
    ...(process.platform === 'win32' ? [] : [{ tool: 'exportJson', name: ['Q', `\\${PLAN}`].join(':'), reason: 'badFileName' }]),
  ])('SCN-440 $tool to $name is refused as $reason', async ({ tool, name, reason }) => {
    const { parent, folder } = launchedBelow({ [XML]: 'the earlier export' })
    const before = folderOf(parent)
    const ran = await runCli(folder, exportOf(tool, name.replace('<launch folder>', folder)))
    expect(ran.code).toBe(1)
    expect(refusalOf(ran)['reason']).toBe(reason)
    expect(folderOf(parent)).toEqual(before)
  })

  // Spec: IMPS-2255, IMPS-2259
  it('SCN-496 a full path writes the export outside the launch folder and leaves the launch folder as it was', async () => {
    const folder = launched()
    const outside = makeFolder()
    mkdirSync(join(outside, MATTER))
    const path = join(outside, MATTER, FULL_XML)
    const before = folderOf(folder)
    const ran = await runCli(folder, exportOf('exportMspdi', path))
    expect([ran.code, ran.stderr]).toEqual([0, ''])
    expect(answerOf(ran)).toEqual({
      isAccepted: true, savedFilePath: path, savedFileBytes: statSync(path).size, backupFilePath: null,
    })
    expect(readFileSync(path, 'utf8')).toContain(JOINT_TEST)
    expect(folderOf(folder)).toEqual(before)
  })

  it('IMPS-2255 a full path whose folder is missing makes the folder', async () => {
    const folder = launched()
    const path = join(makeFolder(), MATTER, 'new', 'out.json')
    const ran = await runCli(folder, exportOf('exportJson', path))
    expect(ran.code).toBe(0)
    expect(answerOf(ran)['savedFilePath']).toBe(path)
    expect(JSON.parse(readFileSync(path, 'utf8')).grsJsonVersion).toBe(CURRENT_VERSION)
  })

  // Spec: IMPS-2255, IMPS-2257
  it('IMPS-2257 canOverwrite with a full path keeps the -auto-bak backup beside the export', async () => {
    const folder = launched()
    const outside = makeFolder({ [XML]: 'the earlier export' })
    const path = join(outside, XML)
    const kept = folderOf(outside)
    const refused = await runCli(folder, exportOf('exportMspdi', path))
    expect(refusalOf(refused)).toMatchObject({ reason: 'fileExists', existingFilePath: path })
    expect(folderOf(outside)).toEqual(kept)
    const ran = await runCli(folder, exportOf('exportMspdi', path, '--canOverwrite', 'true'))
    expect(ran.code).toBe(0)
    expect(answerOf(ran)['backupFilePath']).toBe(join(outside, bakOf(XML)))
    expect(readFileSync(join(outside, bakOf(XML)), 'utf8')).toBe('the earlier export')
    expect(readFileSync(path, 'utf8')).toContain('<Project')
    expect(Object.keys(folderOf(outside))).toEqual([XML, bakOf(XML)].sort())
    expect(Object.keys(folderOf(folder))).toEqual([PLAN])
  })

  // Spec: IMPS-2255, IMPS-2256
  it.each([
    { what: 'the schedule', schedule: PLAN, target: PLAN },
    { what: 'an export whose backup is the schedule', schedule: bakOf(COPY), target: COPY },
  ])('IMPS-2256 a full path naming $what is refused as badFileName', async ({ schedule, target }) => {
    const folder = makeFolder({ [schedule]: CURRENT })
    const before = folderOf(folder)
    const ran = await runCli(folder, ['exportJson', schedule, '--fileName', join(folder, target), '--canOverwrite', 'true'])
    expect(ran.code).toBe(1)
    expect(refusalOf(ran)['reason']).toBe('badFileName')
    expect(folderOf(folder)).toEqual(before)
  })

  it('IMPS-2255 a full path through a folder link is written', async () => {
    const outside = makeFolder()
    const folder = launched()
    linkFolder(outside, join(folder, 'out'))
    const path = join(folder, 'out', 'far.json')
    const ran = await runCli(folder, exportOf('exportJson', path))
    expect(ran.code).toBe(0)
    expect(answerOf(ran)['isAccepted']).toBe(true)
    expect(JSON.parse(readFileSync(join(outside, 'far.json'), 'utf8')).grsJsonVersion).toBe(CURRENT_VERSION)
  })

  // Spec: IMPS-2255, AG-12
  it.each([
    { what: 'a ".." part', tail: 'held/../out.json' },
    { what: 'a control character', tail: 'a\u0001b.json' },
    { what: 'a direction character', tail: 'a\u202Eb.json' },
    { what: 'a ":" in the middle', tail: 'a:b.json' },
    { what: 'a device name', tail: 'nul.json' },
    { what: 'another extension', tail: 'out.xml' },
  ])('IMPS-2255 a full path holding $what is refused as badFileName and makes no file', async ({ tail }) => {
    const folder = launched()
    const outside = makeFolder()
    mkdirSync(join(outside, 'held'))
    const before = [folderOf(folder), folderOf(outside)]
    const ran = await runCli(folder, exportOf('exportJson', `${outside}/${tail}`))
    expect(ran.code).toBe(1)
    expect(refusalOf(ran)['reason']).toBe('badFileName')
    expect([folderOf(folder), folderOf(outside)]).toEqual(before)
  })

  // Why: on Windows a drive path and a network path are places of the computer, so these rows hold on Linux and macOS alone.
  it.skipIf(IS_WINDOWS).each([
    ['C:', 'grs-954', 'out.json'].join('\\'), ['C:', 'grs-954', 'out.json'].join('/'),
    '\\\\server\\share\\out.json', ['\\\\?', 'C:', 'out.json'].join('\\'),
  ])('IMPS-2255 the path %s of another system is refused as badFileName and makes no file', async (name) => {
    const folder = launched()
    const before = folderOf(folder)
    const ran = await runCli(folder, exportOf('exportJson', name))
    expect(ran.code).toBe(1)
    expect(refusalOf(ran)['reason']).toBe('badFileName')
    expect(folderOf(folder)).toEqual(before)
  })

  it('IMPS-2255 a full path whose folder cannot be made is refused as saveFolderUnavailable with saveFolderPath', async () => {
    const folder = launched()
    const outside = makeFolder({ blocker: 'a file where a folder is needed' })
    const before = [folderOf(folder), folderOf(outside)]
    const ran = await runCli(folder, exportOf('exportJson', join(outside, 'blocker', 'out.json')))
    expect(ran.code).toBe(1)
    expect(refusalOf(ran)).toMatchObject({ reason: 'saveFolderUnavailable', saveFolderPath: join(outside, 'blocker') })
    expect([folderOf(folder), folderOf(outside)]).toEqual(before)
  })

  it('IMPS-2258 a failed write to a full path is refused as saveFolderUnavailable with saveFolderPath', async () => {
    const folder = launched()
    const outside = makeFolder({ [XML]: 'previous' })
    const before = folderOf(outside)
    Object.assign(refusedDestination, { path: join(outside, XML), times: 1 })
    const ran = await runCli(folder, exportOf('exportMspdi', join(outside, XML), '--canOverwrite', 'true'))
    expect(ran.code).toBe(1)
    expect(refusalOf(ran)).toMatchObject({ reason: 'saveFolderUnavailable', saveFolderPath: outside })
    expect(folderOf(outside)).toEqual(before)
  })

  it.each(['a destination that is a symbolic link', 'a folder link that leads outside'])('IMPS-2255 %s is refused as badFileName', async (what) => {
    const outside = makeFolder({ 'far.json': 'far' })
    const folder = launched({ 'near.json': 'near' })
    const isLeaf = what === 'a destination that is a symbolic link'
    if (isLeaf) linkFile('near.json', join(folder, 'link.json'))
    else linkFolder(outside, join(folder, 'out'))
    const before = [folderOf(folder), folderOf(outside)]
    const ran = await runCli(folder, exportOf('exportJson', isLeaf ? 'link.json' : 'out/far.json', '--canOverwrite', 'true'))
    expect(refusalOf(ran)['reason']).toBe('badFileName')
    expect([folderOf(folder), folderOf(outside)]).toEqual(before)
  })

  it('IMPS-2255 a missing folder behind a link that leads outside is refused as badFileName and is not made', async () => {
    const outside = makeFolder({ 'far.json': 'far' })
    const folder = launched()
    linkFolder(outside, join(folder, 'link'))
    const before = [folderOf(folder), folderOf(outside)]
    const ran = await runCli(folder, exportOf('exportJson', 'link/new/out.json'))
    expect(ran.code).toBe(1)
    expect(refusalOf(ran)['reason']).toBe('badFileName')
    expect([folderOf(folder), folderOf(outside)]).toEqual(before)
  })

  it('IMPS-2255 a missing folder behind a link that stays inside the launch folder is made', async () => {
    const folder = launched()
    mkdirSync(join(folder, 'held'))
    linkFolder('held', join(folder, 'link'))
    const ran = await runCli(folder, exportOf('exportJson', 'link/new/out.json'))
    expect(ran.code).toBe(0)
    expect(answerOf(ran)['isAccepted']).toBe(true)
    expect(JSON.parse(readFileSync(join(folder, 'held', 'new', 'out.json'), 'utf8')).grsJsonVersion).toBe(CURRENT_VERSION)
  })

  it('IMPS-2257 a folder as the destination is refused as badFileName', async () => {
    const folder = launched()
    mkdirSync(join(folder, 'taken.json'))
    const before = folderOf(folder)
    const ran = await runCli(folder, exportOf('exportJson', 'taken.json', '--canOverwrite', 'true'))
    expect(ran.code).toBe(1)
    expect(refusalOf(ran)).toMatchObject({ reason: 'badFileName', fileName: 'taken.json' })
    expect(folderOf(folder)).toEqual(before)
  })

  it('IMPS-2255 a folder that cannot be made is refused as saveFolderUnavailable with its absolute path', async () => {
    const folder = launched({ blocker: 'a file where a folder is needed' })
    const before = folderOf(folder)
    const ran = await runCli(folder, exportOf('exportJson', 'blocker/out.json'))
    expect(ran.code).toBe(1)
    expect(refusalOf(ran)).toMatchObject({ reason: 'saveFolderUnavailable', saveFolderPath: join(folder, 'blocker') })
    expect(folderOf(folder)).toEqual(before)
  })

  it('IMPS-2257 a read-only existing export is not replaced even with canOverwrite', async () => {
    const folder = launched({ [XML]: 'the earlier export' })
    chmodSync(join(folder, XML), 0o444)
    const before = folderOf(folder)
    const ran = await runCli(folder, exportOf('exportMspdi', XML, '--canOverwrite', 'true'))
    expect(ran.code).toBe(1)
    expect(refusalOf(ran)).toMatchObject({ reason: 'saveFolderUnavailable', saveFolderPath: folder })
    expect(folderOf(folder)).toEqual(before)
  })

  // Spec: IMPS-2255, IMPS-2257, IMPS-2259
  it('SCN-481 a missing folder is made, the answer names the written file, and a second export is fileExists', async () => {
    const folder = launched()
    const name = '\u6708\u6b21/\u8a08\u753b.xml'
    const first = await runCli(folder, exportOf('exportMspdi', name))
    const path = join(folder, name)
    expect(first.code).toBe(0)
    expect(answerOf(first)).toEqual({
      isAccepted: true, savedFilePath: path, savedFileBytes: statSync(path).size, backupFilePath: null,
    })
    const second = await runCli(folder, exportOf('exportMspdi', name))
    expect(second.code).toBe(1)
    expect(refusalOf(second)).toMatchObject({ reason: 'fileExists', existingFilePath: path })
    expect(refusalOf(second)['message']).toBe(
      `${path} already exists. Ask the person whether to replace the file, then call again with canOverwrite true; the old file is kept in the same folder with -auto-bak added to the name (for example plan-auto-bak.json).`,
    )
  })

  it('IMPS-2259 a written export answers a SavedFile and leaves the schedule as it was', async () => {
    const folder = launched()
    const ran = await runCli(folder, exportOf('exportJson', COPY))
    expect(ran.code).toBe(0)
    expect(answerOf(ran)).toEqual({
      isAccepted: true, savedFilePath: join(folder, COPY), savedFileBytes: statSync(join(folder, COPY)).size, backupFilePath: null,
    })
    expect(readFileSync(join(folder, PLAN), 'utf8')).toBe(CURRENT)
    expect(JSON.parse(readFileSync(join(folder, COPY), 'utf8')).grsJsonVersion).toBe(CURRENT_VERSION)
  })

  // Spec: IMPS-2257
  it('SCN-441 an allowed overwrite keeps the previous file in one plain backup generation', async () => {
    const folder = launched({ [XML]: 'the earlier export', [bakOf(XML)]: 'older still' })
    const ran = await runCli(folder, exportOf('exportMspdi', XML, '--canOverwrite', 'true'))
    expect(ran.code).toBe(0)
    const written = readFileSync(join(folder, XML), 'utf8')
    expect(written).toContain('<Project')
    expect(written).toContain(JOINT_TEST)
    expect(readFileSync(join(folder, bakOf(XML)), 'utf8')).toBe('the earlier export')
    expect(answerOf(ran)['backupFilePath']).toBe(join(folder, bakOf(XML)))
    expect(Object.keys(folderOf(folder))).toEqual([PLAN, XML, bakOf(XML)].sort())
  })

  it.each([true, false])('IMPS-2258 an export replacement refused once (earlier backup: %s) restores the folder', async (backup) => {
    const earlier: Record<string, string> = backup ? { [XML]: 'previous', [bakOf(XML)]: 'older' } : { [XML]: 'previous' }
    const folder = launched(earlier)
    const before = folderOf(folder)
    Object.assign(refusedDestination, { path: join(folder, XML), times: 1 })
    expect((await runCli(folder, exportOf('exportMspdi', XML, '--canOverwrite', 'true'))).code).toBe(1)
    expect(folderOf(folder)).toEqual(before)
  })

  it('IMPS-2258 when the OS also refuses the restore, standard error names the file that holds the previous content', async () => {
    const folder = launched({ [XML]: 'previous' })
    Object.assign(refusedDestination, { path: join(folder, XML), times: Infinity })
    const ran = await runCli(folder, exportOf('exportMspdi', XML, '--canOverwrite', 'true'))
    expect(ran.code).toBe(1)
    const holders = Object.keys(folderOf(folder)).filter((name) => readFileSync(join(folder, name), 'utf8') === 'previous')
    expect(holders).not.toEqual([])
    expect(holders.some((name) => ran.stderr.includes(name))).toBe(true)
  })

  it.each([COPY, bakOf(COPY)])('SCN-450 %s as a hard link of the schedule refuses the export', async (name) => {
    const folder = launched(name === COPY ? {} : { [COPY]: 'previous' })
    linkSync(join(folder, PLAN), join(folder, name))
    const before = folderOf(folder)
    const ran = await runCli(folder, exportOf('exportJson', COPY, '--canOverwrite', 'true'))
    expect(refusalOf(ran)['reason']).toBe('badFileName')
    expect(folderOf(folder)).toEqual(before)
  })

  it.each(['content', 'file entity'])('SCN-451 a change of the schedule %s during an export is refused as fileChanged', async (what) => {
    const folder = launched()
    const path = join(folder, PLAN)
    const ran = await runCli(folder, exportOf('exportJson', COPY), {
      wrap: (real) => ({
        /** @purity non-pure */
        writeExport: (...args) => {
          if (what === 'content') writeFileSync(path, `${CURRENT}\n`)
          else {
            writeFileSync(`${path}.theirs`, CURRENT)
            renameSync(`${path}.theirs`, path)
          }
          return real.writeExport(...args)
        },
      }),
    })
    expect(ran.code).toBe(1)
    expect(refusalOf(ran)['reason']).toBe('fileChanged')
    expect(Object.keys(folderOf(folder))).toEqual([PLAN])
  })
})

describe('GoodRelax Scheduler Command Line Interface runs a tool without the page (FR-399)', () => {
  const toolRows = [...readRepoFile('docs/spec/_assets/tbl-agent-api-members.md', 'utf8')
    .matchAll(/^\| (AM-\d+) \| [^|]+ \| `(\w+)` \|/gm)].map((row) => ({ id: row[1]!, name: row[2]! }))
  const HELD = [1, 2, 3, 4, 7, 11, 12, 19, 25, 28, 30, 32, 39, 40, 42].map((number) => `AM-${number}`)
  const heldNames = [...toolRows.filter((row) => HELD.includes(row.id)).map((row) => row.name), 'readDocumentDifferences']

  it('IMPS-2262 holds the named tools and says that every other tool of T-107 needs the page', async () => {
    expect(heldNames).toHaveLength(HELD.length + 1)
    for (const name of heldNames) expect((await runCli(makeFolder(), [name, '--help'])).code, name).toBe(0)
    for (const { name } of toolRows.filter((row) => !HELD.includes(row.id))) {
      const ran = await runCli(makeFolder(), [name, PLAN])
      expect([ran.code, ran.stdout], name).toEqual([2, ''])
      expect(ran.stderr, name).toMatch(/page/i)
    }
  })

  it('IMPS-2262 an unknown tool name is a usage error that does not ask for the page', async () => {
    const ran = await runCli(makeFolder(), ['fooBar', PLAN])
    expect([ran.code, ran.stdout]).toEqual([2, ''])
    expect(ran.stderr).toContain('fooBar')
    expect(ran.stderr).not.toMatch(/needs the GRS page/i)
  })

  // Spec: IMPS-2263, IMPS-2265
  it.each([
    { call: 'exportPng', args: ['exportPng', PLAN], at: 'exportPng', member: null },
    { call: 'fooBar', args: ['fooBar', PLAN], at: 'fooBar', member: null },
    { call: 'readTasks --noSuchArgument 1', args: ['readTasks', PLAN, '--noSuchArgument', '1'], at: 'noSuchArgument', member: 'readTasks' },
    { call: 'readTasks --limit abc', args: ['readTasks', PLAN, '--limit', 'abc'], at: 'limit', member: 'readTasks' },
    { call: 'readTasks --columnKeys fooBar', args: ['readTasks', PLAN, '--columnKeys', 'fooBar'], at: 'columnKeys', member: 'readTasks' },
    { call: 'readTasks --columnKeys ["fooBar"]', args: ['readTasks', PLAN, '--columnKeys', '["fooBar"]'], at: 'columnKeys', member: 'readTasks' },
    { call: 'applyCommands with a missing request file', args: ['applyCommands', PLAN, '--request', '\u7121\u3044.json'], at: '\u7121\u3044.json', member: 'applyCommands' },
    { call: 'applyFixProposals without --fixProposalKeys', args: ['applyFixProposals', PLAN], at: 'fixProposalKeys', member: 'applyFixProposals' },
    { call: 'exportJson without --fileName', args: ['exportJson', PLAN], at: 'fileName', member: 'exportJson' },
    { call: 'applyCommands --request - --noSuchArgument', args: ['applyCommands', PLAN, '--request', '-', '--noSuchArgument'], at: 'noSuchArgument', member: 'applyCommands' },
  ])('SCN-442 $call is a usage error before any read', async ({ args, at, member }) => {
    const folder = makeFolder()
    const ran = await runCli(folder, args, { stdin: () => { throw new Error('standard input was read') } })
    expect(ran.code).toBe(2)
    expect(ran.stderr).toContain(at)
    if (member === null) expect(ran.stdout).toBe('')
    else expect(refusalOf(ran)).toMatchObject({ refusedBy: 'relay', member, reason: 'malformedRequest' })
    expect(folderOf(folder)).toEqual({})
  })

  it('IMPS-2263 readTableRows without --table is a usage error before the missing file is read', async () => {
    const folder = makeFolder()
    const ran = await runCli(folder, ['readTableRows', PLAN])
    expect(ran.code).toBe(2)
    expect(ran.stderr).toContain('table')
    expect(refusalOf(ran)).toMatchObject({ refusedBy: 'relay', member: 'readTableRows', reason: 'malformedRequest' })
    expect(folderOf(folder)).toEqual({})
  })

  it('SCN-442 applyFixProposals --help shows --fixProposalKeys as required', async () => {
    const ran = await runCli(makeFolder(), ['applyFixProposals', '--help'])
    expect(ran.code).toBe(0)
    expect(ran.stdout).toMatch(/--fixProposalKeys \([^)]*, required\)/)
  })

  // Spec: IMPS-2265, IMPS-2266
  it('IMPS-2266 --help tells the Node.js versions, the exit codes 0 to 2 and the two refusing sides', async () => {
    const help = (await runCli(makeFolder(), ['--help'])).stdout
    expect(help).toContain('GoodRelax Scheduler Command Line Interface needs Node.js 20.19 or later on the 20.x line, or Node.js 22.12 or later.')
    expect(help).not.toMatch(/rolldown|source launcher/i)
    const exitLines = help.split('\n').filter((line) => /exit codes?/i.test(line))
    expect(exitLines).toHaveLength(1)
    expect(exitLines[0]!.match(/\d+/g)).toEqual(['0', '1', '2'])
    expect(help).toMatch(/refusedBy page means/)
    expect(help).toMatch(/refusedBy relay means/)
  })

  it('IMPS-2264 an older file is answered as JSON on standard output, with the notes on standard error', async () => {
    const folder = makeFolder({ [PLAN]: readFileSync('tests/fixtures/alpha/sample-small-website-renewal.ja.json') })
    const ran = await runCli(folder, ['readTasks', PLAN])
    expect(ran.code).toBe(0)
    expect(answerOf(ran)['isAccepted']).toBe(true)
    expect(ran.stderr).not.toBe('')
  })

  // Spec: IMPS-2265
  it('SCN-449 a refused --dryRun exits with 1', async () => {
    const folder = launched()
    const ran = await runCli(folder, ['applyCommands', PLAN, '--request', requestOf([renameOf(99999, 'x')]), '--dryRun'])
    expect(answerOf(ran)['outcome'].isAccepted).toBe(false)
    expect(ran.code).toBe(1)
  })

  it('IMPS-2266 --help lists every tool, the write rules and the exit codes without reading a file', async () => {
    const folder = makeFolder()
    const ran = await runCli(folder, ['--help'])
    expect(ran.code).toBe(0)
    for (const name of heldNames) expect(ran.stdout).toContain(name)
    for (const rule of [/expectedStamp/, /-auto-bak added to the name/, /version/i, /exit codes?/i]) expect(ran.stdout).toMatch(rule)
    const own = await runCli(folder, ['readTasks', '--help'])
    for (const name of ['taskUids', 'progressStatuses', 'columnKeys', 'offset', 'limit']) expect(own.stdout).toContain(`--${name}`)
    expect(folderOf(folder)).toEqual({})
  })

  // Spec: IMPS-2267
  it.each(['readTasks', 'applyCommands'])('SCN-453 a schedule in Shift_JIS refuses %s as openedFileUnreadable', async (tool) => {
    const folder = makeFolder({ [PLAN]: inShiftJis(textOf(documentOf([taskOf(1, MARK)]))) })
    const before = folderOf(folder)
    const extra = tool === 'applyCommands' ? ['--request', requestOf([renameOf(1, 'x')], documentOf()['documentStamp'])] : []
    const ran = await runCli(folder, [tool, PLAN, ...extra])
    expect(ran.code).toBe(1)
    expect(refusalOf(ran)['reason']).toBe('openedFileUnreadable')
    expect(folderOf(folder)).toEqual(before)
  })

  // Spec: IMPS-2267
  it.each([
    { way: 'a --request file', request: 'changes.json' },
    { way: 'standard input', request: '-' },
  ])('SCN-456 a request in Shift_JIS given as $way is refused as malformedRequest', ({ request }) => {
    const bytes = inShiftJis(requestOf([renameOf(3, MARK)], documentOf()['documentStamp']))
    const folder = launched(request === '-' ? {} : { [request]: bytes })
    const before = folderOf(folder)
    const ran = spawnSync(process.execPath, [bundlePath, 'applyCommands', PLAN, '--request', request], { cwd: folder, input: bytes })
    const seen = { code: ran.status!, stdout: ran.stdout.toString('utf8').trim(), stderr: ran.stderr.toString('utf8') }
    expect(seen.code).toBe(2)
    expect(refusalOf(seen)).toMatchObject({ refusedBy: 'relay', member: 'applyCommands', reason: 'malformedRequest' })
    expect(folderOf(folder)).toEqual(before)
  })

  // Spec: IMPS-2268
  it('SCN-455 --version prints the build version in one line and reads no file', () => {
    const folder = makeFolder()
    mkdirSync(join(folder, 'empty'))
    const ran = spawnSync(process.execPath, [bundlePath, '--version'], { cwd: join(folder, 'empty'), encoding: 'utf8' })
    expect(ran.status).toBe(0)
    expect(ran.stdout).toBe(`${SEMVER} (built ${BUILT_AT})\n`)
  })
})
