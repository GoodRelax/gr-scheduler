// File: cr-954-grs-cli-exports-and-runs.contract.test: CR-954: SCN-430, 431, 440 to 442, 449 to 451, 453, 455 and 456, exports, usage and readTasks.

import { spawnSync } from 'node:child_process'
import { linkSync, mkdirSync, readFileSync, renameSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { readRepoFile } from '../spec-files'
import {
  CURRENT_VERSION, DESIGN, JOINT_TEST, PLAN, answerOf, documentOf, folderOf, loadTool, makeFolder, refusalOf, removeFolders,
  renameOf, requestOf, runCli, taskOf, textOf, type Loose,
} from './cr-954-grs-cli-fixtures'

const refusedDestination = vi.hoisted(() => ({ path: '', times: 0 }))

vi.mock('node:fs',
  /** @purity non-pure */
  async (importOriginal) => {
    const fs = await importOriginal<typeof import('node:fs')>()
    return {
      ...fs,
      /** @purity non-pure */
      renameSync: (from: string, to: string) => {
        if (to === refusedDestination.path && refusedDestination.times > 0) {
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
  const { bundleCli } = await loadTool('grs-cli/build-standalone.mjs')
  const folder = makeFolder()
  bundlePath = join(folder, 'grs-cli.mjs')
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

describe('readTasks of GRS CLI (FR-388)', () => {
  const NOTE = '\u5b9f\u7e3e 340,000 \u30c8\u30fc\u30af\u30f3'
  const TWO = textOf(documentOf([taskOf(1, DESIGN, { notes: 'n' }, { aiUsageNote: NOTE }), taskOf(2, JOINT_TEST)]))
  const columnRow = readRepoFile('docs/spec/_assets/tbl-agent-api-members.md', 'utf8').split('\n')
    .find((line) => line.startsWith('| AV-47 |'))!
  const COLUMNS = [...columnRow.split('|')[3]!.matchAll(/`'(\w+)'`/g)].map((found) => found[1]!)

  it('SCN-430 aiUsageNote is returned only when it is named', async () => {
    const folder = makeFolder({ [PLAN]: TWO })
    const named = answerOf(await runCli(folder, ['readTasks', PLAN, '--columnKeys', '["aiUsageNote"]']))
    expect(named['tasks']).toEqual([{ taskUid: 1, aiUsageNote: NOTE }, { taskUid: 2, aiUsageNote: null }])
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

describe('GRS CLI exports into the folder where GRS CLI was launched (FR-398)', () => {
  // Spec: IMPS-2255, IMPS-2256, IMPS-2257
  it.each([
    { tool: 'exportJson', name: `../${PLAN}`, reason: 'badFileName' },
    { tool: 'exportJson', name: '\u8a08\u753b.xml', reason: 'badFileName' },
    { tool: 'exportJson', name: PLAN, reason: 'badFileName' },
    { tool: 'exportMspdi', name: XML, reason: 'fileExists' },
    { tool: 'exportMspdi', name: 'out.json', reason: 'badFileName' },
    { tool: 'exportJson', name: '/tmp/grs-954-absolute.json', reason: 'badFileName' },
  ])('SCN-440 $tool to $name is refused as $reason', async ({ tool, name, reason }) => {
    const folder = launched({ [XML]: 'the earlier export' })
    const before = folderOf(folder)
    const ran = await runCli(folder, exportOf(tool, name))
    expect(ran.code).toBe(1)
    expect(refusalOf(ran)['reason']).toBe(reason)
    expect(folderOf(folder)).toEqual(before)
  })

  it.each(['a destination that is a symbolic link', 'a folder link that leads outside'])('IMPS-2255 %s is refused as badFileName', async (what) => {
    const outside = makeFolder({ 'far.json': 'far' })
    const folder = launched({ 'near.json': 'near' })
    const isLeaf = what === 'a destination that is a symbolic link'
    symlinkSync(isLeaf ? 'near.json' : outside, join(folder, isLeaf ? 'link.json' : 'out'))
    const before = [folderOf(folder), folderOf(outside)]
    const ran = await runCli(folder, exportOf('exportJson', isLeaf ? 'link.json' : 'out/far.json', '--canOverwrite', 'true'))
    expect(refusalOf(ran)['reason']).toBe('badFileName')
    expect([folderOf(folder), folderOf(outside)]).toEqual(before)
  })

  it('IMPS-2259 a written export answers isAccepted and fileName and leaves the schedule as it was', async () => {
    const folder = launched()
    const ran = await runCli(folder, exportOf('exportJson', COPY))
    expect(ran.code).toBe(0)
    expect(answerOf(ran)).toMatchObject({ isAccepted: true, fileName: COPY })
    expect(readFileSync(join(folder, PLAN), 'utf8')).toBe(CURRENT)
    expect(JSON.parse(readFileSync(join(folder, COPY), 'utf8')).grsJsonVersion).toBe(CURRENT_VERSION)
  })

  // Spec: IMPS-2257
  it('SCN-441 an allowed overwrite keeps the previous file in one .bak generation', async () => {
    const folder = launched({ [XML]: 'the earlier export', [`${XML}.bak`]: 'older still' })
    const ran = await runCli(folder, exportOf('exportMspdi', XML, '--canOverwrite', 'true'))
    expect(ran.code).toBe(0)
    const written = readFileSync(join(folder, XML), 'utf8')
    expect(written).toContain('<Project')
    expect(written).toContain(JOINT_TEST)
    expect(readFileSync(join(folder, `${XML}.bak`), 'utf8')).toBe('the earlier export')
    expect(Object.keys(folderOf(folder))).toEqual([PLAN, XML, `${XML}.bak`].sort())
  })

  it.each([true, false])('IMPS-2258 an export replacement refused once (earlier .bak: %s) restores the folder', async (backup) => {
    const earlier: Record<string, string> = backup ? { [XML]: 'previous', [`${XML}.bak`]: 'older' } : { [XML]: 'previous' }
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

  it.each([COPY, `${COPY}.bak`])('SCN-450 %s as a hard link of the schedule refuses the export', async (name) => {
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

describe('GRS CLI runs a tool without the page (FR-399)', () => {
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
    { call: 'exportPng', args: ['exportPng', PLAN] },
    { call: 'readTasks --noSuchArgument 1', args: ['readTasks', PLAN, '--noSuchArgument', '1'] },
    { call: 'readTasks --limit abc', args: ['readTasks', PLAN, '--limit', 'abc'] },
    { call: 'exportJson without --fileName', args: ['exportJson', PLAN] },
    { call: 'applyCommands --request - --noSuchArgument', args: ['applyCommands', PLAN, '--request', '-', '--noSuchArgument'] },
  ])('SCN-442 $call is a usage error before any read', async ({ args }) => {
    const folder = makeFolder()
    const ran = await runCli(folder, args, { stdin: () => { throw new Error('standard input was read') } })
    expect([ran.code, ran.stdout]).toEqual([2, ''])
    expect(ran.stderr).not.toBe('')
    expect(folderOf(folder)).toEqual({})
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
    for (const rule of [/expectedStamp/, /\.bak/, /version/i, /exit codes?/i]) expect(ran.stdout).toMatch(rule)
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
    expect(seen.code).toBe(1)
    expect(refusalOf(seen)['reason']).toBe('malformedRequest')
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
