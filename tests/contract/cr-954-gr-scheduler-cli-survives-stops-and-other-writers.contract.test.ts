// File: cr-954-gr-scheduler-cli-survives-stops-and-other-writers.contract.test: CR-954: GoodRelax Scheduler Command Line Interface beside another writer, stopped at any file change, and without hard links.

import { spawnSync } from 'node:child_process'
import { chmodSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, utimesSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import {
  PLAN, answerOf, apply, bakOf, documentIn, documentOf, fakeClock, folderOf, loadTool, makeFolder, platformMode, refusalOf,
  removeFolders, renameOf, requestOf, runCli, stampOfFile, taskIn, taskOf, textOf, type Loose, type Ran,
} from './cr-954-gr-scheduler-cli-fixtures'

const hooks = vi.hoisted(() => ({
  before: undefined as ((call: string, to: string, from?: string) => void) | undefined,
  after: undefined as ((call: string, to: string) => void) | undefined,
  refusesLinks: false,
  refusedLinks: 0,
  opened: new Map<number, { path: string; isReservation: boolean }>(),
}))

vi.mock('node:fs',
  /** @purity non-pure */
  async (importOriginal) => {
    const fs = await importOriginal<typeof import('node:fs')>()
    return {
      ...fs,
      /** @purity non-pure */
      linkSync: (from: string, to: string) => {
        if (hooks.refusesLinks) {
          hooks.refusedLinks += 1
          hooks.before?.('refusedLink', to, from)
          throw Object.assign(new Error('this file system has no hard links'), { code: 'EPERM' })
        }
        hooks.before?.('place', to)
        fs.linkSync(from, to)
        hooks.after?.('place', to)
      },
      /** @purity non-pure */
      openSync: (path: string, flags: string | number, mode?: number) => {
        hooks.before?.(flags === 'wx' ? 'place' : 'look', path)
        if (flags !== 'wx') hooks.before?.('open', path)
        const descriptor = fs.openSync(path, flags, mode)
        hooks.opened.set(descriptor, { path: String(path), isReservation: flags === 'wx' })
        if (flags === 'wx') hooks.after?.('place', path)
        return descriptor
      },
      /** @purity non-pure */
      fstatSync: (descriptor: number, options?: Parameters<typeof fs.fstatSync>[1]) => {
        const opened = hooks.opened.get(descriptor)
        if (opened !== undefined) hooks.before?.(opened.isReservation ? 'fstatReserved' : 'fstat', opened.path)
        return fs.fstatSync(descriptor, options)
      },
      /** @purity non-pure */
      closeSync: (descriptor: number) => {
        const opened = hooks.opened.get(descriptor)
        hooks.opened.delete(descriptor)
        fs.closeSync(descriptor)
        if (opened !== undefined && !opened.isReservation) hooks.after?.('close', opened.path)
      },
      /** @purity non-pure */
      lstatSync: (path: string, options?: Parameters<typeof fs.lstatSync>[1]) => {
        hooks.before?.('look', path)
        return fs.lstatSync(path, options)
      },
      /** @purity non-pure */
      statSync: (path: string, options?: Parameters<typeof fs.statSync>[1]) => {
        hooks.before?.('look', path)
        return fs.statSync(path, options)
      },
      /** @purity non-pure */
      writeFileSync: (...args: Parameters<typeof fs.writeFileSync>) => {
        fs.writeFileSync(...args)
        hooks.after?.('write', String(args[0]))
      },
      /** @purity non-pure */
      renameSync: (from: string, to: string) => {
        hooks.before?.('rename', to, from)
        fs.renameSync(from, to)
        hooks.after?.('rename', to)
      },
    }
  },
)

const STOP_EXIT_CODE = 99
const MOST_CALLS = 80
const STOPS_TIMEOUT_MS = 240_000
const BAK = bakOf(PLAN)
const OUT = '\u66f8\u304d\u51fa\u3057.json'
const CURRENT = textOf(documentOf())
const EARLIER_BAK = 'the earlier backup'
const EARLIER_EXPORT = 'the earlier export'
const DATED_MARK = '-auto-bak-'

// Why: a stop is a process that ends between two file changes, so no handler of GoodRelax Scheduler Command Line Interface runs after it.
const PRELOAD = `
import fs from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'

const stopAt = Number(process.env.GRS_STOP_AT)
const isHalf = process.env.GRS_STOP_HALF === '1'
let calls = 0

/** @purity pure */
function opensForWriting([, flags]) {
  if (typeof flags === 'number') return (flags & (fs.constants.O_WRONLY | fs.constants.O_RDWR)) !== 0
  return flags !== undefined && flags !== 'r'
}

if (process.env.GRS_UMASK !== undefined) process.umask(Number(process.env.GRS_UMASK))

if (process.env.GRS_NO_LINKS === '1') {
  /** @purity non-pure */
  fs.linkSync = () => {
    fs.writeSync(2, 'linkSync refused\\n')
    throw Object.assign(new Error('this file system has no hard links'), { code: 'EPERM' })
  }
}

const names = isHalf
  ? ['writeFileSync']
  : ['openSync', 'writeFileSync', 'renameSync', 'linkSync', 'copyFileSync', 'unlinkSync', 'chmodSync']
for (const name of names) {
  const real = fs[name]
  /** @purity non-pure */
  fs[name] = (...args) => {
    if (name !== 'openSync' || opensForWriting(args)) {
      calls += 1
      if (calls === stopAt) {
        if (isHalf) {
          const bytes = Buffer.from(args[1])
          real(args[0], bytes.subarray(0, Math.floor(bytes.length / 2)))
        }
        process.exit(${STOP_EXIT_CODE})
      }
    }
    return real(...args)
  }
}
syncBuiltinESMExports()
`

let bundlePath = ''
let preloadUrl = ''

beforeAll(async () => {
  const { bundleCli } = await loadTool('gr-scheduler-cli/build-standalone.mjs')
  const tools = makeFolder()
  bundlePath = join(tools, 'gr-scheduler-cli.mjs')
  writeFileSync(bundlePath, await bundleCli({ isStandalone: true, version: { semver: '2026.1230.110413', builtAt: '2026-12-30T11:04:13Z' } }))
  writeFileSync(join(tools, 'stop.mjs'), PRELOAD)
  preloadUrl = pathToFileURL(join(tools, 'stop.mjs')).href
}, STOPS_TIMEOUT_MS)

afterEach(() => {
  Object.assign(hooks, { before: undefined, after: undefined, refusesLinks: false, refusedLinks: 0 })
  moved.length = 0
  hooks.opened.clear()
})

afterAll(removeFolders)

/** @purity non-pure */
function child(folder: string, args: readonly string[], environment: Record<string, string> = {}, preload = false): Ran {
  const nodeArgs = preload ? ['--import', preloadUrl, bundlePath] : [bundlePath]
  const ran = spawnSync(process.execPath, [...nodeArgs, ...args], {
    cwd: folder, encoding: 'utf8', env: { ...process.env, ...environment },
  })
  return { code: ran.status!, stdout: ran.stdout.trim(), stderr: ran.stderr }
}

/** @purity semi-pure-mutable */
function bytesIn(folder: string, name: string): string {
  return readFileSync(join(folder, name), 'utf8')
}

/** @purity pure */
function withoutStamp(text: string): unknown {
  const { documentStamp: _stamp, ...rest } = JSON.parse(text) as Loose
  return rest
}

describe('GoodRelax Scheduler Command Line Interface beside another writer (IMPS-2245, IMPS-2250)', () => {
  const FIRST = 'by the first writer'
  const SECOND = 'by the second writer'

  // Spec: IMPS-2243, IMPS-2245, IMPS-2250
  const OTHER = 'other.json'
  const OTHER_PLAN = textOf(documentOf([taskOf(1, 'from the second export')]))
  const OLDER_BAK = 'older still'

  /** @purity pure */
  function exportArgs(schedule: string, ...flags: string[]): string[] {
    return ['exportJson', schedule, '--fileName', OUT, ...flags]
  }

  /** @purity non-pure */
  async function twoExports(at: 'before' | 'after', call: string, name: string, once: string | undefined, hasEarlier: boolean) {
    const files: Record<string, string> = { [PLAN]: CURRENT, [OTHER]: OTHER_PLAN, [OUT]: EARLIER_EXPORT }
    if (hasEarlier) files[bakOf(OUT)] = OLDER_BAK
    const folder = makeFolder(files)
    let second: Ran | undefined
    let isArmed = once === undefined
    if (once !== undefined) {
      hooks.after = (made, to) => { if (made === 'place' && resolve(to) === join(folder, once)) isArmed = true }
    }
    const armed = hooks.after
    hooks[at] = (made, to) => {
      armed?.(made, to)
      if (!isArmed || second !== undefined || made !== call || resolve(to) !== join(folder, name)) return
      second = child(folder, exportArgs(OTHER, '--canOverwrite', 'true'))
    }
    const first = await runCli(folder, exportArgs(PLAN, '--canOverwrite', 'true'))
    expect(second, 'the chosen moment came').toBeDefined()
    return { folder, first, second: second! }
  }

  /** @purity non-pure */
  async function exportedFrom(schedule: string): Promise<unknown> {
    const folder = makeFolder({ [PLAN]: CURRENT, [OTHER]: OTHER_PLAN })
    expect((await runCli(folder, exportArgs(schedule))).code).toBe(0)
    return withoutStamp(bytesIn(folder, OUT))
  }

  // Spec: IMPS-2257, IMPS-2258, IMPS-2250
  it.each([
    { moment: 'just before the first places plain backup', at: 'before' as const, call: 'place', name: bakOf(OUT), once: undefined },
    { moment: 'just after the first placed plain backup', at: 'after' as const, call: 'place', name: bakOf(OUT), once: undefined },
    { moment: 'when the first next looks at the export after placing plain backup', at: 'before' as const, call: 'look', name: OUT, once: bakOf(OUT) },
  ].flatMap((row) => [{ ...row, hasEarlier: true }, { ...row, hasEarlier: false }]))(
    'IMPS-2257 a second overwriting export $moment (earlier backup: $hasEarlier): one wins and its plain backup stays',
    async ({ at, call, name, once, hasEarlier }) => {
      const { folder, first, second } = await twoExports(at, call, name, once, hasEarlier)
      const said = `${first.stderr}\n${second.stderr}`
      expect([first.code, second.code].sort(), said).toEqual([0, 1])
      const winner = first.code === 0 ? PLAN : OTHER
      const loser = first.code === 0 ? second : first
      expect(answerOf(loser)['isAccepted']).toBe(false)
      expect(refusalOf(loser)['reason']).toEqual(expect.any(String))
      expect(withoutStamp(bytesIn(folder, OUT))).toEqual(await exportedFrom(winner))
      expect(readdirSync(folder), said).toContain(bakOf(OUT))
      expect(bytesIn(folder, bakOf(OUT))).toBe(EARLIER_EXPORT)
      for (const entry of readdirSync(folder).filter((left) => ![PLAN, OTHER, OUT, bakOf(OUT)].includes(left))) {
        expect(said, entry).toContain(entry)
        expect([OLDER_BAK, EARLIER_EXPORT], entry).toContain(bytesIn(folder, entry))
      }
    })

  // Why: GoodRelax Scheduler Command Line Interface holds no lock between the last check and the rename, so only the plain backup of a successful export is demanded here.
  it.each([
    { moment: 'at the rename of the first', call: 'rename', name: OUT, once: undefined },
    { moment: 'at the last look of the first at the schedule', call: 'look', name: PLAN, once: bakOf(OUT) },
  ].flatMap((row) => [{ ...row, hasEarlier: true }, { ...row, hasEarlier: false }]))(
    'IMPS-2257 a second overwriting export $moment (earlier backup: $hasEarlier) loses no plain backup of a success',
    async ({ call, name, once, hasEarlier }) => {
      const { folder, first, second } = await twoExports('before', call, name, once, hasEarlier)
      expect([first.code, second.code], `${first.stderr}\n${second.stderr}`).toContain(0)
      expect(readdirSync(folder)).toContain(bakOf(OUT))
      expect(bytesIn(folder, bakOf(OUT))).toBe(EARLIER_EXPORT)
    })

  // Spec: IMPS-2256, IMPS-2250
  it.each([
    { form: 'an overwriting export (earlier backup: true)', earlier: { [OUT]: EARLIER_EXPORT, [bakOf(OUT)]: OLDER_BAK }, flags: ['--canOverwrite', 'true'], during: 'place' },
    { form: 'an overwriting export (earlier backup: false)', earlier: { [OUT]: EARLIER_EXPORT }, flags: ['--canOverwrite', 'true'], during: 'place' },
    { form: 'a new export', earlier: {}, flags: [], during: 'write' },
  ])('IMPS-2256 a schedule changed while $form is being prepared is fileChanged and nothing is exported', async ({ earlier, flags, during }) => {
    const folder = makeFolder({ [PLAN]: CURRENT, ...earlier as Record<string, string> })
    const before = folderOf(folder)
    let isChanged = false
    hooks.after = (made, to) => {
      // Why: an overwrite changes at its backup step; a new export has none and changes when its bytes are written.
      if (isChanged || made !== during || (during === 'place' && resolve(to) !== join(folder, bakOf(OUT)))) return
      isChanged = true
      writeFileSync(join(folder, PLAN), `${CURRENT}\n`)
    }
    const ran = await runCli(folder, exportArgs(PLAN, ...flags))
    expect(isChanged, 'the chosen moment came').toBe(true)
    expect(ran.code, ran.stderr).toBe(1)
    expect(refusalOf(ran)).toMatchObject({ refusedBy: 'relay', reason: 'fileChanged' })
    hooks.after = undefined
    const theirs = makeFolder({ [PLAN]: `${CURRENT}\n` })
    expect(folderOf(folder)).toEqual({ ...before, [PLAN]: folderOf(theirs)[PLAN] })
  })

  // Spec: IMPS-2253, IMPS-2250
  it.each([
    { moment: 'after our dated backup', isDated: true },
    { moment: 'after our plain backup', isDated: false },
  ])('IMPS-2253 another GoodRelax Scheduler Command Line Interface writes $moment: our fileChanged keeps our dated backup and names it', async ({ isDated }) => {
    const folder = makeFolder({ [PLAN]: CURRENT })
    const stamp = await stampOfFile(folder)
    let second: Ran | undefined
    hooks.after = (made, to) => {
      const isMoment = isDated ? to.includes(DATED_MARK) && to.endsWith('.json') : resolve(to) === join(folder, BAK)
      if (second !== undefined || made !== 'place' || !isMoment) return
      second = child(folder, ['applyCommands', PLAN, '--request', requestOf([renameOf(2, SECOND)], stamp)])
    }
    const first = await runCli(folder, ['applyCommands', PLAN, '--request', requestOf([renameOf(2, FIRST)], stamp)],
      { clock: fakeClock(new Date()) })
    expect(second, 'the chosen moment came').toBeDefined()
    expect(second!.code, second!.stderr).toBe(0)
    expect(first.code, first.stderr).toBe(1)
    expect(refusalOf(first)['reason']).toBe('fileChanged')
    expect(taskIn(folder, 2)['name']).toBe(SECOND)
    expect(bytesIn(folder, BAK)).toBe(CURRENT)
    const dated = readdirSync(folder).filter((entry) => entry.includes(DATED_MARK))
    expect(dated, 'the other GoodRelax Scheduler Command Line Interface counted our dated backup and made none').toHaveLength(1)
    expect(bytesIn(folder, dated[0]!)).toBe(CURRENT)
    expect(first.stderr).toContain(dated[0])
  })

  // Why: the fixed clock of runCli reads 2026-12-30 23:51:00, so the name of the dated backup is known.
  const OUR_DATED = PLAN.replace(/\.json$/, '-auto-bak-20261230-235100.json')

  // Spec: IMPS-2245, IMPS-2250, IMPS-2253
  it('SCN-492 another program that writes after our dated backup: fileChanged keeps the dated backup and names it', async () => {
    const folder = makeFolder({ [PLAN]: CURRENT })
    const stamp = await stampOfFile(folder)
    let isChanged = false
    hooks.after = (made, to) => {
      if (isChanged || made !== 'place' || resolve(to) !== join(folder, OUR_DATED)) return
      isChanged = true
      expect(bytesIn(folder, PLAN), 'the schedule is not replaced yet').toBe(CURRENT)
      writeFileSync(join(folder, PLAN), `${CURRENT}\n`)
    }
    const ran = await runCli(folder, ['applyCommands', PLAN, '--request', requestOf([renameOf(2, FIRST)], stamp)])
    expect(isChanged, 'the chosen moment came').toBe(true)
    expect(ran.code, ran.stderr).toBe(1)
    expect(refusalOf(ran)['reason']).toBe('fileChanged')
    expectRefusedSaying(ran, 'the file changed while editing')
    expect(readdirSync(folder).sort()).toEqual([PLAN, OUR_DATED].sort())
    expect(bytesIn(folder, OUR_DATED)).toBe(CURRENT)
    expect(ran.stderr).toContain(OUR_DATED)
    expect(bytesIn(folder, PLAN)).toBe(`${CURRENT}\n`)
  })

  // Spec: IMPS-2250
  it.each([true, false])(
    'IMPS-2250 a rename onto the schedule that fails after our dated backup removes it (earlier backup: %s)',
    async (hasEarlier) => {
      const folder = makeFolder(hasEarlier ? { [PLAN]: CURRENT, [BAK]: EARLIER_BAK } : { [PLAN]: CURRENT })
      const before = folderOf(folder)
      const stamp = await stampOfFile(folder)
      let hasFailed = false
      hooks.before = (made, to) => {
        if (hasFailed || made !== 'rename' || resolve(to) !== join(folder, PLAN)) return
        hasFailed = true
        expect(bytesIn(folder, OUR_DATED), 'the dated backup is made').toBe(CURRENT)
        throw Object.assign(new Error('EIO: refused by the test'), { code: 'EIO' })
      }
      const ran = await runCli(folder, ['applyCommands', PLAN, '--request', requestOf([renameOf(2, FIRST)], stamp)])
      expect(hasFailed, 'the chosen failure came').toBe(true)
      expect(ran.code, ran.stderr).toBe(1)
      expect(refusalOf(ran)['reason']).toBe('saveFolderUnavailable')
      expect(folderOf(folder)).toEqual(before)
    })

  it.each([
    { moment: 'just before the first places plain backup', at: 'before', call: 'place', name: BAK, once: undefined },
    { moment: 'just after the first placed plain backup', at: 'after', call: 'place', name: BAK, once: undefined },
    { moment: 'when the first next looks at the schedule after placing plain backup', at: 'before', call: 'look', name: PLAN, once: BAK },
  ].flatMap((row) => [{ ...row, hasEarlier: true }, { ...row, hasEarlier: false }]))(
    'IMPS-2245 a second edit $moment (earlier backup: $hasEarlier): one succeeds, the other is fileChanged',
    async ({ at, call, name, once, hasEarlier }) => {
      const folder = makeFolder(hasEarlier ? { [PLAN]: CURRENT, [BAK]: EARLIER_BAK } : { [PLAN]: CURRENT })
      const stamp = await stampOfFile(folder)
      let second: Ran | undefined
      let isArmed = once === undefined
      if (once !== undefined) {
        hooks.after = (made, to) => { if (made === 'place' && resolve(to) === join(folder, once)) isArmed = true }
      }
      hooks[at as 'before' | 'after'] = (made, to) => {
        if (!isArmed || second !== undefined || made !== call || resolve(to) !== join(folder, name)) return
        second = child(folder, ['applyCommands', PLAN, '--request', requestOf([renameOf(2, SECOND)], stamp)])
      }
      const first = await runCli(folder, ['applyCommands', PLAN, '--request', requestOf([renameOf(2, FIRST)], stamp)])
      expect(second, 'the chosen moment came').toBeDefined()
      const writers = [{ ran: first, wrote: FIRST }, { ran: second!, wrote: SECOND }]
      const winners = writers.filter(({ ran }) => ran.code === 0)
      expect(writers.map(({ ran }) => ran.code).sort(), `${first.stderr}\n${second!.stderr}`).toEqual([0, 1])
      expect(taskIn(folder, 2)['name']).toBe(winners[0]!.wrote)
      const loser = writers.find(({ ran }) => ran.code !== 0)!
      expect(refusalOf(loser.ran)['reason']).toBe('fileChanged')
      expect(bytesIn(folder, BAK)).toBe(CURRENT)
      const others = readdirSync(folder).filter((entry) => entry !== PLAN && entry !== BAK)
      // Spec: IMPS-2250
      for (const entry of others) {
        if (entry.includes(DATED_MARK) && entry.endsWith('.json')) {
          expect(bytesIn(folder, entry), entry).toBe(CURRENT)
          continue
        }
        expect(entry.endsWith('-auto-bak.tmp'), entry).toBe(true)
        expect(hasEarlier ? [EARLIER_BAK, CURRENT] : [CURRENT], entry).toContain(bytesIn(folder, entry))
        expect(`${first.stderr}\n${second!.stderr}`, entry).toContain(entry)
      }
    })
})

/** @purity non-pure */
async function stoppedEverywhere(
  files: Record<string, string>,
  argsOf: (folder: string) => Promise<string[]>,
  isHalf: boolean,
  check: (folder: string) => Promise<void>,
  environment: Record<string, string> = {},
  completed: (ran: Ran) => void = () => {},
): Promise<number> {
  for (let at = 1; at <= MOST_CALLS; at += 1) {
    const folder = makeFolder(files)
    const args = await argsOf(folder)
    const ran = child(folder, args, { ...environment, GRS_STOP_AT: String(at), GRS_STOP_HALF: isHalf ? '1' : '0' }, true)
    if (ran.code !== STOP_EXIT_CODE) {
      expect(ran.code, ran.stderr).toBe(0)
      completed(ran)
      return at - 1
    }
    await check(folder)
  }
  throw new Error('the run never completed')
}

describe('GoodRelax Scheduler Command Line Interface stopped at any file change (IMPS-2250, IMPS-2252, IMPS-2258)', () => {
  const NEW_NAME = 'Acceptance'
  const AFTER = 'after the stop'
  const STOPS = [
    { how: 'before a file change', isHalf: false },
    { how: 'halfway through a write', isHalf: true },
  ]

  it.each(STOPS.flatMap((stop) => [{ ...stop, hasEarlier: true }, { ...stop, hasEarlier: false }]))(
    'IMPS-2250 an edit stopped $how (earlier backup: $hasEarlier) leaves a whole schedule and whole dated backups',
    async ({ isHalf, hasEarlier }) => {
      const done = makeFolder({ [PLAN]: CURRENT })
      expect((await apply(done, [renameOf(2, NEW_NAME)])).code).toBe(0)
      const edited = withoutStamp(bytesIn(done, PLAN))
      const files: Record<string, string> = hasEarlier ? { [PLAN]: CURRENT, [BAK]: EARLIER_BAK } : { [PLAN]: CURRENT }

      const stops = await stoppedEverywhere(
        files,
        async (folder) => ['applyCommands', PLAN, '--request', requestOf([renameOf(2, NEW_NAME)], await stampOfFile(folder))],
        isHalf,
        async (folder) => {
          const left = readdirSync(folder)
          const where = `left: ${left.join(', ')}`
          expect(left, where).toContain(PLAN)
          const schedule = bytesIn(folder, PLAN)
          if (schedule !== CURRENT) {
            expect(withoutStamp(schedule), where).toEqual(edited)
            expect(bytesIn(folder, BAK), where).toBe(CURRENT)
          }
          for (const name of left.filter((entry) => entry.includes(DATED_MARK) && entry.endsWith('.json'))) {
            expect(bytesIn(folder, name), name).toBe(CURRENT)
          }
          if (hasEarlier) {
            const holdsEarlier = left.some((name) => bytesIn(folder, name) === EARLIER_BAK)
            expect(holdsEarlier || (left.includes(BAK) && bytesIn(folder, BAK) === CURRENT), where).toBe(true)
          }
          const next = await apply(folder, [renameOf(2, AFTER)], { clock: fakeClock(new Date()) })
          expect(next.code, next.stderr).toBe(0)
          expect(taskIn(folder, 2)['name']).toBe(AFTER)
          const dated = readdirSync(folder).filter((entry) => entry.includes(DATED_MARK) && entry.endsWith('.json'))
          expect(dated).not.toEqual([])
          for (const name of dated) {
            const held = bytesIn(folder, name)
            expect(held === CURRENT || held === schedule, name).toBe(true)
          }
        },
      )
      expect(stops).toBeGreaterThan(0)
    }, STOPS_TIMEOUT_MS)

  it.each(STOPS)('IMPS-2258 an overwriting export stopped $how leaves a whole export under its name', async ({ isHalf }) => {
    const exported = ['exportJson', PLAN, '--fileName', OUT, '--canOverwrite', 'true']
    const done = makeFolder({ [PLAN]: CURRENT })
    expect((await runCli(done, exported)).code).toBe(0)
    const whole = withoutStamp(bytesIn(done, OUT))

    const stops = await stoppedEverywhere(
      { [PLAN]: CURRENT, [OUT]: EARLIER_EXPORT, [bakOf(OUT)]: 'older still' },
      async () => exported,
      isHalf,
      async (folder) => {
        const left = readdirSync(folder)
        expect(left, `left: ${left.join(', ')}`).toContain(OUT)
        const held = bytesIn(folder, OUT)
        if (held !== EARLIER_EXPORT) expect(withoutStamp(held)).toEqual(whole)
        expect(bytesIn(folder, PLAN)).toBe(CURRENT)
        const next = await runCli(folder, exported)
        expect(next.code, next.stderr).toBe(0)
        expect(withoutStamp(bytesIn(folder, OUT))).toEqual(whole)
      },
    )
    expect(stops).toBeGreaterThan(0)
  }, STOPS_TIMEOUT_MS)
})

describe('GoodRelax Scheduler Command Line Interface stopped at any file change where hard links are refused (IMPS-2243, IMPS-2250, IMPS-2258)', () => {
  const NEW_NAME = 'Acceptance'
  const STOPS = [
    { how: 'before a file change', isHalf: false },
    { how: 'halfway through a write', isHalf: true },
  ]
  const NO_LINKS = { GRS_NO_LINKS: '1' }

  /** @purity non-pure */
  function linksWereRefused(ran: Ran): void {
    expect(ran.stderr, 'the run met the refused hard links').toContain('linkSync refused')
  }

  /** @purity semi-pure-mutable */
  function expectAbsentEmptyOrWhole(folder: string, name: string, wholes: readonly string[]): void {
    if (!readdirSync(folder).includes(name)) return
    expect(['', ...wholes], name).toContain(bytesIn(folder, name))
  }

  it.each(STOPS.flatMap((stop) => [{ ...stop, hasEarlier: true }, { ...stop, hasEarlier: false }]))(
    'IMPS-2243 an edit stopped $how (earlier backup: $hasEarlier) leaves every name absent, empty or whole',
    async ({ isHalf, hasEarlier }) => {
      const done = makeFolder({ [PLAN]: CURRENT })
      expect((await apply(done, [renameOf(2, NEW_NAME)])).code).toBe(0)
      const edited = withoutStamp(bytesIn(done, PLAN))
      const files: Record<string, string> = hasEarlier ? { [PLAN]: CURRENT, [BAK]: EARLIER_BAK } : { [PLAN]: CURRENT }

      const stops = await stoppedEverywhere(
        files,
        async (folder) => ['applyCommands', PLAN, '--request', requestOf([renameOf(2, NEW_NAME)], await stampOfFile(folder))],
        isHalf,
        async (folder) => {
          expect(readdirSync(folder)).toContain(PLAN)
          const schedule = bytesIn(folder, PLAN)
          if (schedule !== CURRENT) {
            expect(withoutStamp(schedule)).toEqual(edited)
            expect(bytesIn(folder, BAK)).toBe(CURRENT)
          }
          expectAbsentEmptyOrWhole(folder, BAK, [CURRENT, EARLIER_BAK])
          for (const name of readdirSync(folder).filter((entry) => entry.includes(DATED_MARK) && entry.endsWith('.json'))) {
            expectAbsentEmptyOrWhole(folder, name, [CURRENT])
          }
          if (hasEarlier) {
            const holdsEarlier = readdirSync(folder).some((name) => bytesIn(folder, name) === EARLIER_BAK)
            expect(holdsEarlier || bytesIn(folder, BAK) === CURRENT, readdirSync(folder).join(', ')).toBe(true)
          }
          const next = await apply(folder, [renameOf(2, 'after the stop')], { clock: fakeClock(new Date()) })
          expect(next.code, next.stderr).toBe(0)
          expect(taskIn(folder, 2)['name']).toBe('after the stop')
          expect(bytesIn(folder, BAK)).toBe(schedule)
        },
        NO_LINKS,
        linksWereRefused,
      )
      expect(stops).toBeGreaterThan(0)
    }, STOPS_TIMEOUT_MS)

  it.each(STOPS.flatMap((stop) => [{ ...stop, hasEarlier: true }, { ...stop, hasEarlier: false }]))(
    'IMPS-2258 an overwriting export stopped $how (earlier backup: $hasEarlier) leaves a whole export and no partial plain backup',
    async ({ isHalf, hasEarlier }) => {
      const exported = ['exportJson', PLAN, '--fileName', OUT, '--canOverwrite', 'true']
      const done = makeFolder({ [PLAN]: CURRENT })
      expect((await runCli(done, exported)).code).toBe(0)
      const whole = withoutStamp(bytesIn(done, OUT))
      const files: Record<string, string> = { [PLAN]: CURRENT, [OUT]: EARLIER_EXPORT }
      if (hasEarlier) files[bakOf(OUT)] = 'older still'

      const stops = await stoppedEverywhere(
        files,
        async () => exported,
        isHalf,
        async (folder) => {
          expect(readdirSync(folder)).toContain(OUT)
          const held = bytesIn(folder, OUT)
          if (held !== EARLIER_EXPORT) expect(withoutStamp(held)).toEqual(whole)
          expectAbsentEmptyOrWhole(folder, bakOf(OUT), [EARLIER_EXPORT, 'older still'])
          expect(bytesIn(folder, PLAN)).toBe(CURRENT)
          const next = await runCli(folder, exported)
          expect(next.code, next.stderr).toBe(0)
          expect(withoutStamp(bytesIn(folder, OUT))).toEqual(whole)
        },
        NO_LINKS,
        linksWereRefused,
      )
      expect(stops).toBeGreaterThan(0)
    }, STOPS_TIMEOUT_MS)

  it.each(STOPS)('IMPS-2258 a new export stopped $how leaves its name absent, empty or whole', async ({ isHalf }) => {
    const exported = ['exportJson', PLAN, '--fileName', OUT]
    const done = makeFolder({ [PLAN]: CURRENT })
    expect((await runCli(done, exported)).code).toBe(0)
    const whole = withoutStamp(bytesIn(done, OUT))

    const stops = await stoppedEverywhere(
      { [PLAN]: CURRENT },
      async () => exported,
      isHalf,
      async (folder) => {
        const isThere = readdirSync(folder).includes(OUT)
        const held = isThere ? bytesIn(folder, OUT) : ''
        if (held !== '') expect(withoutStamp(held)).toEqual(whole)
        expect(bytesIn(folder, PLAN)).toBe(CURRENT)
        // Why: a name the stop left behind is an existing file, so the next call needs the consent of IMPS-2257.
        const next = await runCli(folder, isThere ? [...exported, '--canOverwrite', 'true'] : exported)
        expect(next.code, next.stderr).toBe(0)
        expect(withoutStamp(bytesIn(folder, OUT))).toEqual(whole)
      },
      NO_LINKS,
      linksWereRefused,
    )
    expect(stops).toBeGreaterThan(0)
  }, STOPS_TIMEOUT_MS)

  // Spec: IMPS-2243, IMPS-2247
  it.each([
    { system: 'with hard links', environment: {} as Record<string, string> },
    { system: 'where hard links are refused', environment: NO_LINKS as Record<string, string> },
  ])('IMPS-2243 under umask 077 $system, the schedule and both backups keep the permission of a 664 schedule', async ({ environment }) => {
    const folder = makeFolder({ [PLAN]: CURRENT })
    chmodSync(join(folder, PLAN), 0o664)
    const stamp = await stampOfFile(folder)
    const ran = child(folder, ['applyCommands', PLAN, '--request', requestOf([renameOf(2, NEW_NAME)], stamp)],
      { ...environment, GRS_STOP_AT: '0', GRS_UMASK: String(0o077) }, true)
    expect(ran.code, ran.stderr).toBe(0)
    if ('GRS_NO_LINKS' in environment) linksWereRefused(ran)
    const written = readdirSync(folder).sort()
    expect(written).toHaveLength(3)
    for (const name of written) expect(platformMode(statSync(join(folder, name)).mode & 0o777), name).toBe(platformMode(0o664))
  })
})

describe('GoodRelax Scheduler Command Line Interface on a file system without hard links (IMPS-2243, IMPS-2252, IMPS-2257)', () => {
  /** @purity non-pure */
  async function sameWithAndWithoutLinks(files: Record<string, string>, call: (folder: string) => Promise<Ran>): Promise<Ran> {
    const linked = makeFolder(files)
    const expected = await call(linked)
    const folder = makeFolder(files)
    hooks.refusesLinks = true
    const ran = await call(folder)
    hooks.refusesLinks = false
    expect(ran.code, ran.stderr).toBe(expected.code)
    expect(folderOf(folder)).toEqual(folderOf(linked))
    return ran
  }

  it.each([true, false])('IMPS-2243 an edit with linkSync refused (earlier backup: %s) keeps the same backups', async (hasEarlier) => {
    const files: Record<string, string> = hasEarlier ? { [PLAN]: CURRENT, [BAK]: EARLIER_BAK } : { [PLAN]: CURRENT }
    const ran = await sameWithAndWithoutLinks(files, (folder) => apply(folder, [renameOf(2, 'Acceptance')]))
    expect(ran.code).toBe(0)
    expect(hooks.refusedLinks).toBeGreaterThan(0)
  })

  it('IMPS-2255 a new export with linkSync refused writes the same file', async () => {
    const ran = await sameWithAndWithoutLinks({ [PLAN]: CURRENT }, (folder) => runCli(folder, ['exportJson', PLAN, '--fileName', OUT]))
    expect(ran.code).toBe(0)
    expect(answerOf(ran)['isAccepted']).toBe(true)
  })

  it.each([true, false])('IMPS-2257 an overwriting export with linkSync refused (earlier backup: %s) keeps the old export in plain backup', async (hasEarlier) => {
    const files: Record<string, string> = { [PLAN]: CURRENT, [OUT]: EARLIER_EXPORT }
    if (hasEarlier) files[bakOf(OUT)] = 'older still'
    let written = ''
    const ran = await sameWithAndWithoutLinks(files, async (folder) => {
      const answered = await runCli(folder, ['exportJson', PLAN, '--fileName', OUT, '--canOverwrite', 'true'])
      written = folder
      return answered
    })
    expect(ran.code).toBe(0)
    expect(hooks.refusedLinks).toBeGreaterThan(0)
    expect(bytesIn(written, bakOf(OUT))).toBe(EARLIER_EXPORT)
    expect(documentIn(written, OUT)['scheduleData'].tasks).toHaveLength(3)
  })

  it('IMPS-2257 with linkSync refused an existing export without canOverwrite is still fileExists', async () => {
    const ran = await sameWithAndWithoutLinks(
      { [PLAN]: CURRENT, [OUT]: EARLIER_EXPORT },
      (folder) => runCli(folder, ['exportJson', PLAN, '--fileName', OUT]),
    )
    expect(ran.code).toBe(1)
    expect(refusalOf(ran)['reason']).toBe('fileExists')
  })
})

// Why: the fixed clock of runCli reads 2026-12-30 23:51:00, so these are the names of its dated backups.
const DATED_NOW = PLAN.replace(/\.json$/, '-auto-bak-20261230-235100.json')
const DATED_NEXT_SECOND = PLAN.replace(/\.json$/, '-auto-bak-20261230-235101.json')
const DATED_RECENT = PLAN.replace(/\.json$/, '-auto-bak-20261230-235000.json')
const THEIRS = 'written by another program'
const MOVED_AWAY = 'moved-away.part'
const moved: string[] = []
const WHOLE_SECOND = 1_700_000_000

/** @purity pure */
function editOf(stamp: Loose): string[] {
  return ['applyCommands', PLAN, '--request', requestOf([renameOf(2, 'by this call')], stamp)]
}

const OVERWRITE = ['exportJson', PLAN, '--fileName', OUT, '--canOverwrite', 'true']

// Why: the other file is made before it takes the name, so it never has the identity of the file it replaces.
/** @purity non-pure */
function replaceByAnother(folder: string, name: string, content: string, seconds?: number): void {
  const made = join(folder, 'theirs.part')
  writeFileSync(made, content)
  if (seconds !== undefined) utimesSync(made, seconds, seconds)
  // Trap: Windows refuses a rename over a file that GoodRelax Scheduler Command Line Interface holds open, and allows that file to be moved to a free name.
  const movedAway = join(folder, MOVED_AWAY)
  renameSync(join(folder, name), movedAway)
  renameSync(made, join(folder, name))
  moved.push(movedAway)
}

/** @purity non-pure */
function removeMovedAway(): void {
  for (const path of moved.splice(0)) unlinkSync(path)
}

/** @purity non-pure */
function once(folder: string, call: string, name: string, act: () => void): () => boolean {
  let isDone = false
  hooks.after = (made, to) => {
    if (isDone || made !== call || resolve(to) !== join(folder, name)) return
    isDone = true
    act()
  }
  return () => isDone
}

/** @purity semi-pure-mutable */
function expectKeptElsewhere(folder: string, ran: Ran, content: string): void {
  const holders = readdirSync(folder).filter((entry) => bytesIn(folder, entry) === content)
  expect(holders, `left: ${readdirSync(folder).join(', ')}`).toHaveLength(1)
  expect(ran.stderr).toContain(holders[0])
}

/** @purity pure */
function expectRefusedSaying(ran: Ran, message: string): void {
  expect(refusalOf(ran)['message']).toBe(message)
  expect(ran.stderr.split('\n')).toContain(`refused: ${message}`)
}

describe('GoodRelax Scheduler Command Line Interface never takes the file of another program for its own (IMPS-2243, IMPS-2250, IMPS-2257)', () => {
  // Spec: IMPS-2243, IMPS-2250, IMPS-2257
  it.each([
    { call: 'an edit', target: PLAN, kept: CURRENT, reason: 'fileChanged' },
    { call: 'an overwriting export', target: OUT, kept: EARLIER_EXPORT, reason: 'saveFolderUnavailable' },
  ])(
    'IMPS-2257 without hard links, $call keeps a plain backup of another program that has the size and time of its own plain backup',
    async ({ target, kept, reason }) => {
      const folder = makeFolder(target === OUT ? { [PLAN]: CURRENT, [OUT]: EARLIER_EXPORT } : { [PLAN]: CURRENT })
      const stamp = await stampOfFile(folder)
      const bak = bakOf(target)
      const theirs = 'x'.repeat(Buffer.byteLength(kept))
      hooks.refusesLinks = true
      hooks.before = (made, to, from) => {
        if (made === 'refusedLink' && resolve(to) === join(folder, bak)) utimesSync(from!, WHOLE_SECOND, WHOLE_SECOND)
      }
      const came = once(folder, 'rename', bak, () => replaceByAnother(folder, bak, theirs, WHOLE_SECOND))
      const ran = await runCli(folder, target === OUT ? OVERWRITE : editOf(stamp))
      expect(came(), 'the chosen moment came').toBe(true)
      removeMovedAway()
      expect(ran.code, ran.stderr).toBe(1)
      expect(refusalOf(ran)['reason']).toBe(reason)
      expect(readdirSync(folder), ran.stderr).toContain(bak)
      expect(bytesIn(folder, bak)).toBe(theirs)
      expect(bytesIn(folder, target)).toBe(kept)
    })

  // Spec: IMPS-2252
  it('IMPS-2252 without hard links, a reserved dated name that another program writes into keeps that content', async () => {
    const folder = makeFolder({ [PLAN]: CURRENT })
    const stamp = await stampOfFile(folder)
    hooks.refusesLinks = true
    const came = once(folder, 'place', DATED_NOW, () => writeFileSync(join(folder, DATED_NOW), THEIRS))
    const ran = await runCli(folder, editOf(stamp))
    expect(came(), 'the chosen moment came').toBe(true)
    expect(ran.code, ran.stderr).toBe(0)
    expect(readdirSync(folder).sort()).toEqual([PLAN, BAK, DATED_NOW, DATED_NEXT_SECOND].sort())
    expect(bytesIn(folder, DATED_NOW)).toBe(THEIRS)
    expect(bytesIn(folder, DATED_NEXT_SECOND)).toBe(CURRENT)
    expect(bytesIn(folder, BAK)).toBe(CURRENT)
    expect(ran.stderr).toContain(DATED_NEXT_SECOND)
  })

  // Spec: IMPS-2243, IMPS-2250
  it.each([true, false])(
    'IMPS-2243 without hard links, a reserved plain backup that another program writes into is fileChanged (earlier backup: %s)',
    async (hasEarlier) => {
      const folder = makeFolder(hasEarlier ? { [PLAN]: CURRENT, [BAK]: EARLIER_BAK } : { [PLAN]: CURRENT })
      const stamp = await stampOfFile(folder)
      hooks.refusesLinks = true
      const came = once(folder, 'place', BAK, () => writeFileSync(join(folder, BAK), THEIRS))
      const ran = await runCli(folder, editOf(stamp))
      expect(came(), 'the chosen moment came').toBe(true)
      expect(ran.code, ran.stderr).toBe(1)
      expect(refusalOf(ran)['reason']).toBe('fileChanged')
      expect(bytesIn(folder, PLAN)).toBe(CURRENT)
      expect(readdirSync(folder)).toContain(BAK)
      expect(bytesIn(folder, BAK)).toBe(THEIRS)
      if (hasEarlier) expectKeptElsewhere(folder, ran, EARLIER_BAK)
    })

  // Spec: IMPS-2258
  it('IMPS-2258 without hard links, a reserved export name that another program writes into is fileExists', async () => {
    const folder = makeFolder({ [PLAN]: CURRENT })
    hooks.refusesLinks = true
    const came = once(folder, 'place', OUT, () => writeFileSync(join(folder, OUT), THEIRS))
    const ran = await runCli(folder, ['exportJson', PLAN, '--fileName', OUT])
    expect(came(), 'the chosen moment came').toBe(true)
    expect(ran.code, ran.stderr).toBe(1)
    expect(refusalOf(ran)['reason']).toBe('fileExists')
    expect(readdirSync(folder).sort()).toEqual([PLAN, OUT].sort())
    expect(bytesIn(folder, OUT)).toBe(THEIRS)
  })

  const LOSSES = [
    { how: 'removed', isReplaced: false },
    { how: 'replaced', isReplaced: true },
  ].flatMap((row) => [{ ...row, hasEarlier: true }, { ...row, hasEarlier: false }])

  // Spec: IMPS-2243, IMPS-2245, IMPS-2250
  it.each(LOSSES)(
    'IMPS-2243 an edit whose new plain backup another program $how is fileChanged and keeps the schedule (earlier backup: $hasEarlier)',
    async ({ isReplaced, hasEarlier }) => {
      const folder = makeFolder(hasEarlier ? { [PLAN]: CURRENT, [BAK]: EARLIER_BAK } : { [PLAN]: CURRENT })
      const stamp = await stampOfFile(folder)
      const came = once(folder, 'place', BAK, () => {
        if (isReplaced) replaceByAnother(folder, BAK, THEIRS)
        else unlinkSync(join(folder, BAK))
      })
      const ran = await runCli(folder, editOf(stamp))
      expect(came(), 'the chosen moment came').toBe(true)
      removeMovedAway()
      expect(ran.code, ran.stderr).toBe(1)
      expect(refusalOf(ran)['reason']).toBe('fileChanged')
      // Spec: IMPS-2245, IMPS-2269
      expectRefusedSaying(ran, `another program changed ${BAK}`)
      expect(bytesIn(folder, PLAN)).toBe(CURRENT)
      expect(bytesIn(folder, DATED_NOW)).toBe(CURRENT)
      expect(ran.stderr).toContain(DATED_NOW)
      const expected = [PLAN, DATED_NOW, ...(isReplaced || hasEarlier ? [BAK] : [])]
      if (isReplaced) {
        expect(bytesIn(folder, BAK)).toBe(THEIRS)
        if (hasEarlier) expectKeptElsewhere(folder, ran, EARLIER_BAK)
        else expect(readdirSync(folder).sort()).toEqual(expected.sort())
      } else {
        expect(readdirSync(folder).sort()).toEqual(expected.sort())
        if (hasEarlier) expect(bytesIn(folder, BAK)).toBe(EARLIER_BAK)
      }
    })

  // Spec: IMPS-2243, IMPS-2245, IMPS-2250
  it.each([
    { how: 'writes into', isReplaced: false },
    { how: 'replaces', isReplaced: true },
  ].flatMap((row) => [{ ...row, hasEarlier: true }, { ...row, hasEarlier: false }]))(
    'IMPS-2245: an edit during which another program changes the schedule and $how the plain backup names the file (earlier backup: $hasEarlier)',
    async ({ isReplaced, hasEarlier }) => {
      const folder = makeFolder(hasEarlier ? { [PLAN]: CURRENT, [BAK]: EARLIER_BAK } : { [PLAN]: CURRENT })
      const stamp = await stampOfFile(folder)
      const came = once(folder, 'place', BAK, () => {
        expect(bytesIn(folder, PLAN), 'the schedule is not replaced yet').toBe(CURRENT)
        writeFileSync(join(folder, PLAN), `${CURRENT}\n`)
        if (isReplaced) replaceByAnother(folder, BAK, THEIRS)
        else writeFileSync(join(folder, BAK), THEIRS)
      })
      const ran = await runCli(folder, editOf(stamp))
      expect(came(), 'the chosen moment came').toBe(true)
      removeMovedAway()
      expect(ran.code, ran.stderr).toBe(1)
      expect(refusalOf(ran)['reason']).toBe('fileChanged')
      expectRefusedSaying(ran, 'the file changed while editing')
      expect(bytesIn(folder, PLAN)).toBe(`${CURRENT}\n`)
      // Why: only a backup that is another file is surely no longer the one this call made and may remove.
      if (isReplaced) expect(bytesIn(folder, BAK)).toBe(THEIRS)
    })

  // Spec: IMPS-2257, IMPS-2258, IMPS-2250
  it.each(LOSSES)(
    'IMPS-2257 an overwriting export whose new plain backup another program $how keeps the export (earlier backup: $hasEarlier)',
    async ({ isReplaced, hasEarlier }) => {
      const bak = bakOf(OUT)
      const folder = makeFolder(hasEarlier
        ? { [PLAN]: CURRENT, [OUT]: EARLIER_EXPORT, [bak]: EARLIER_BAK }
        : { [PLAN]: CURRENT, [OUT]: EARLIER_EXPORT })
      const came = once(folder, 'place', bak, () => {
        if (isReplaced) replaceByAnother(folder, bak, THEIRS)
        else unlinkSync(join(folder, bak))
      })
      const ran = await runCli(folder, OVERWRITE)
      expect(came(), 'the chosen moment came').toBe(true)
      removeMovedAway()
      expect(ran.code, ran.stderr).toBe(1)
      expect(refusalOf(ran)).toMatchObject({ refusedBy: 'relay', reason: 'saveFolderUnavailable' })
      expect(refusalOf(ran)['message']).toContain(`another program changed ${bak}`)
      expect(bytesIn(folder, OUT)).toBe(EARLIER_EXPORT)
      expect(bytesIn(folder, PLAN)).toBe(CURRENT)
      const expected = [PLAN, OUT, ...(isReplaced || hasEarlier ? [bak] : [])]
      if (isReplaced) {
        expect(bytesIn(folder, bak)).toBe(THEIRS)
        if (hasEarlier) expectKeptElsewhere(folder, ran, EARLIER_BAK)
        else expect(readdirSync(folder).sort()).toEqual(expected.sort())
      } else {
        expect(readdirSync(folder).sort()).toEqual(expected.sort())
        if (hasEarlier) expect(bytesIn(folder, bak)).toBe(EARLIER_BAK)
      }
    })
})

describe('GoodRelax Scheduler Command Line Interface checks the dated backups and the writers again before it answers (IMPS-2245, IMPS-2253)', () => {
  // Spec: IMPS-2253
  it.each([true, false])(
    'IMPS-2253 an edit whose counted dated backup is gone before the replacement makes its own (earlier backup: %s)',
    async (hasEarlier) => {
      const files: Record<string, string> = { [PLAN]: CURRENT, [DATED_RECENT]: 'the dated backup of another GoodRelax Scheduler Command Line Interface' }
      if (hasEarlier) files[BAK] = EARLIER_BAK
      const folder = makeFolder(files)
      const stamp = await stampOfFile(folder)
      const came = once(folder, 'place', BAK, () => unlinkSync(join(folder, DATED_RECENT)))
      const ran = await runCli(folder, editOf(stamp))
      expect(came(), 'the chosen moment came').toBe(true)
      expect(ran.code, `${ran.stdout}\n${ran.stderr}`).toBe(0)
      expect(readdirSync(folder).sort()).toEqual([PLAN, BAK, DATED_NOW].sort())
      expect(bytesIn(folder, DATED_NOW)).toBe(CURRENT)
      expect(bytesIn(folder, BAK)).toBe(CURRENT)
      expect(taskIn(folder, 2)['name']).toBe('by this call')
      expect(ran.stderr).toContain(DATED_NOW)
    })

  // Spec: IMPS-2245, IMPS-2250
  it.each([true, false])(
    'SCN-492 a failed rename after another program wrote the schedule is fileChanged and keeps the dated backup (earlier backup: %s)',
    async (hasEarlier) => {
      const folder = makeFolder(hasEarlier ? { [PLAN]: CURRENT, [BAK]: EARLIER_BAK } : { [PLAN]: CURRENT })
      const stamp = await stampOfFile(folder)
      let hasFailed = false
      hooks.before = (made, to) => {
        if (hasFailed || made !== 'rename' || resolve(to) !== join(folder, PLAN)) return
        hasFailed = true
        writeFileSync(join(folder, PLAN), `${CURRENT}\n`)
        throw Object.assign(new Error('EIO: refused by the test'), { code: 'EIO' })
      }
      const ran = await runCli(folder, editOf(stamp))
      expect(hasFailed, 'the chosen failure came').toBe(true)
      expect(ran.code, ran.stderr).toBe(1)
      expect(refusalOf(ran)['reason']).toBe('fileChanged')
      expect(bytesIn(folder, PLAN)).toBe(`${CURRENT}\n`)
      expect(readdirSync(folder).sort()).toEqual([PLAN, DATED_NOW, ...(hasEarlier ? [BAK] : [])].sort())
      expect(bytesIn(folder, DATED_NOW)).toBe(CURRENT)
      if (hasEarlier) expect(bytesIn(folder, BAK)).toBe(EARLIER_BAK)
      expect(ran.stderr).toContain(DATED_NOW)
    })
})

describe('GoodRelax Scheduler Command Line Interface names the file that the OS refuses during an export (IMPS-2269)', () => {
  // Spec: IMPS-2269
  it.each([
    { code: 'EBUSY', isOverwrite: false },
    { code: 'EBUSY', isOverwrite: true },
    { code: 'EACCES', isOverwrite: false },
    { code: 'EACCES', isOverwrite: true },
  ])('IMPS-2269 $code when the schedule is read again names the schedule (overwrite: $isOverwrite)', async ({ code, isOverwrite }) => {
    let failures = 0
    // Why: each later read of the schedule fails in its own run, until the call reads it fewer times than that.
    for (let nth = 1; nth <= MOST_CALLS; nth += 1) {
      const folder = makeFolder(isOverwrite ? { [PLAN]: CURRENT, [OUT]: EARLIER_EXPORT } : { [PLAN]: CURRENT })
      const before = folderOf(folder)
      let isStaged = false
      let opens = 0
      let hasFailed = false
      hooks.after = (made) => { if (made === 'write') isStaged = true }
      hooks.before = (made, to) => {
        if (!isStaged || made !== 'open' || resolve(to) !== join(folder, PLAN)) return
        opens += 1
        if (opens !== nth) return
        hasFailed = true
        throw Object.assign(new Error(`${code}: refused by the test`), { code })
      }
      const ran = await runCli(folder, isOverwrite ? OVERWRITE : ['exportJson', PLAN, '--fileName', OUT])
      hooks.before = undefined
      if (!hasFailed) {
        expect(ran.code, ran.stderr).toBe(0)
        break
      }
      failures += 1
      const where = `open ${nth} of the schedule after the staging began: ${ran.stderr}`
      expect(ran.code, where).toBe(1)
      const refusal = refusalOf(ran)
      // Spec: IMPS-2269, IMPS-2256
      expect(refusal, where).toMatchObject({ refusedBy: 'page', reason: 'openedFileUnreadable', member: 'exportJson' })
      expect(refusal, where).not.toHaveProperty('saveFolderPath')
      const message = String(refusal['message'])
      expect(message.startsWith(`${PLAN}: `), message).toBe(true)
      if (code === 'EBUSY') expect(message).toBe(`${PLAN}: in use by another program`)
      expect(folderOf(folder), where).toEqual(before)
    }
    expect(failures, 'the chosen failure came').toBeGreaterThanOrEqual(isOverwrite ? 1 : 2)
  })

  // Spec: IMPS-2269
  it('IMPS-2269 EBUSY when the export takes its name names the export', async () => {
    const folder = makeFolder({ [PLAN]: CURRENT, [OUT]: EARLIER_EXPORT })
    hooks.before = (made, to) => {
      if (made === 'rename' && resolve(to) === join(folder, OUT)) throw Object.assign(new Error('EBUSY: refused'), { code: 'EBUSY' })
    }
    const ran = await runCli(folder, OVERWRITE)
    expect(ran.code, ran.stderr).toBe(1)
    expect(refusalOf(ran)).toMatchObject({ refusedBy: 'relay', reason: 'saveFolderUnavailable', saveFolderPath: folder })
    const message = String(refusalOf(ran)['message'])
    expect(message.startsWith(`${OUT}: in use by another program`), message).toBe(true)
  })
})

// Spec: IMPS-2243, IMPS-2250, IMPS-2258
describe('GoodRelax Scheduler Command Line Interface after the rename that places a file where hard links are refused (IMPS-2250, IMPS-2258)', () => {
  /** @purity non-pure */
  function failOnSourceAfterRename(target: string, failing: 'fstat' | 'close'): () => boolean {
    let source: string | undefined
    let hasFailed = false
    /** @purity non-pure */
    const fail = (made: string, path: string): void => {
      if (hasFailed || made !== failing || source === undefined || resolve(path) !== source) return
      hasFailed = true
      throw Object.assign(new Error(`EIO: ${failing} refused by the test`), { code: 'EIO' })
    }
    hooks.before = (made, to, from) => {
      if (made === 'rename' && resolve(to) === target) source = resolve(from!)
      fail(made, to)
    }
    hooks.after = fail
    return () => hasFailed
  }

  it.each(['fstat', 'close'] as const)(
    'IMPS-2258 a new export whose %s of the source fails after the rename answers success with a whole file',
    async (failing) => {
      const done = makeFolder({ [PLAN]: CURRENT })
      expect((await runCli(done, ['exportJson', PLAN, '--fileName', OUT])).code).toBe(0)
      const folder = makeFolder({ [PLAN]: CURRENT })
      hooks.refusesLinks = true
      const failed = failOnSourceAfterRename(join(folder, OUT), failing)
      const ran = await runCli(folder, ['exportJson', PLAN, '--fileName', OUT])
      expect(failed(), 'the chosen failure came').toBe(true)
      expect(ran.code, ran.stderr).toBe(0)
      expect(answerOf(ran)['isAccepted']).toBe(true)
      expect(readdirSync(folder).sort()).toEqual([PLAN, OUT].sort())
      expect(withoutStamp(bytesIn(folder, OUT))).toEqual(withoutStamp(bytesIn(done, OUT)))
    })

  it.each([
    { failing: 'fstat' as const, placed: 'plain backup', name: BAK },
    { failing: 'close' as const, placed: 'plain backup', name: BAK },
    { failing: 'fstat' as const, placed: 'dated backup', name: DATED_NOW },
    { failing: 'close' as const, placed: 'dated backup', name: DATED_NOW },
  ])('IMPS-2250 an edit whose $failing of the source fails after the rename of the $placed succeeds',
    async ({ failing, name }) => {
      const folder = makeFolder({ [PLAN]: CURRENT, [BAK]: EARLIER_BAK })
      const stamp = await stampOfFile(folder)
      hooks.refusesLinks = true
      const failed = failOnSourceAfterRename(join(folder, name), failing)
      const ran = await runCli(folder, editOf(stamp))
      expect(failed(), 'the chosen failure came').toBe(true)
      expect(ran.code, `${ran.stdout}\n${ran.stderr}`).toBe(0)
      expect(readdirSync(folder).sort()).toEqual([PLAN, BAK, DATED_NOW].sort())
      expect(bytesIn(folder, BAK)).toBe(CURRENT)
      expect(bytesIn(folder, DATED_NOW)).toBe(CURRENT)
      expect(taskIn(folder, 2)['name']).toBe('by this call')
    })
})

describe('GoodRelax Scheduler Command Line Interface where the reserved empty name meets a failure or a change (IMPS-2250, IMPS-2256)', () => {
  // Spec: IMPS-2256
  it('IMPS-2256 without hard links, a schedule changed after the export name is reserved is fileChanged', async () => {
    const folder = makeFolder({ [PLAN]: CURRENT })
    hooks.refusesLinks = true
    const came = once(folder, 'place', OUT, () => writeFileSync(join(folder, PLAN), `${CURRENT}\n`))
    const ran = await runCli(folder, ['exportJson', PLAN, '--fileName', OUT])
    expect(came(), 'the chosen moment came').toBe(true)
    expect(ran.code, ran.stderr).toBe(1)
    expect(refusalOf(ran)).toMatchObject({ refusedBy: 'relay', reason: 'fileChanged' })
    expect(readdirSync(folder)).toEqual([PLAN])
    expect(bytesIn(folder, PLAN)).toBe(`${CURRENT}\n`)
  })

  // Spec: IMPS-2250, IMPS-2252
  it.each([
    { call: 'an edit', placed: 'plain backup', name: BAK, hasEarlier: false },
    { call: 'an edit', placed: 'plain backup', name: BAK, hasEarlier: true },
    { call: 'an edit', placed: 'dated backup', name: DATED_NOW, hasEarlier: false },
    { call: 'a new export', placed: 'export', name: OUT, hasEarlier: false },
  ].flatMap((row) => [{ ...row, content: '' }, { ...row, content: THEIRS }]))(
    'IMPS-2250 $call whose fstat of the reserved $placed fails refuses and keeps that file (earlier: $hasEarlier, content: "$content")',
    async ({ call, name, hasEarlier, content }) => {
      const folder = makeFolder(hasEarlier ? { [PLAN]: CURRENT, [BAK]: EARLIER_BAK } : { [PLAN]: CURRENT })
      const stamp = await stampOfFile(folder)
      hooks.refusesLinks = true
      let hasFailed = false
      hooks.before = (made, to) => {
        if (hasFailed || made !== 'fstatReserved' || resolve(to) !== join(folder, name)) return
        hasFailed = true
        if (content !== '') writeFileSync(join(folder, name), content)
        throw Object.assign(new Error('EIO: fstat refused by the test'), { code: 'EIO' })
      }
      const ran = await runCli(folder, call === 'a new export' ? ['exportJson', PLAN, '--fileName', OUT] : editOf(stamp))
      expect(hasFailed, 'the chosen failure came').toBe(true)
      expect(ran.code, ran.stderr).toBe(1)
      expect(refusalOf(ran)).toMatchObject({ refusedBy: 'relay', reason: 'saveFolderUnavailable' })
      expect(refusalOf(ran)['message']).toContain(name)
      expect(bytesIn(folder, PLAN)).toBe(CURRENT)
      expect(readdirSync(folder)).toContain(name)
      expect(bytesIn(folder, name)).toBe(content)
      if (hasEarlier) expectKeptElsewhere(folder, ran, EARLIER_BAK)
    })
})

describe('GoodRelax Scheduler Command Line Interface judges again at the replacement (IMPS-2243, IMPS-2245, IMPS-2253)', () => {
  // Spec: IMPS-2245, IMPS-2250
  it.each([
    { writer: 'another writer', reason: 'fileChanged', hasEarlier: true },
    { writer: 'another writer', reason: 'fileChanged', hasEarlier: false },
    { writer: 'no other writer', reason: 'saveFolderUnavailable', hasEarlier: true },
    { writer: 'no other writer', reason: 'saveFolderUnavailable', hasEarlier: false },
  ])('IMPS-2245 with a recent dated backup, EIO on the rename and $writer is $reason (earlier: $hasEarlier)',
    async ({ writer, reason, hasEarlier }) => {
      const files: Record<string, string> = { [PLAN]: CURRENT, [DATED_RECENT]: 'a recent dated backup' }
      if (hasEarlier) files[BAK] = EARLIER_BAK
      const folder = makeFolder(files)
      const before = folderOf(folder)
      const stamp = await stampOfFile(folder)
      const theirs = writer === 'another writer' ? `${CURRENT}\n` : CURRENT
      let hasFailed = false
      hooks.before = (made, to) => {
        if (hasFailed || made !== 'rename' || resolve(to) !== join(folder, PLAN)) return
        hasFailed = true
        if (theirs !== CURRENT) writeFileSync(join(folder, PLAN), theirs)
        throw Object.assign(new Error('EIO: refused by the test'), { code: 'EIO' })
      }
      const ran = await runCli(folder, editOf(stamp))
      expect(hasFailed, 'the chosen failure came').toBe(true)
      expect(ran.code, ran.stderr).toBe(1)
      expect(refusalOf(ran)['reason']).toBe(reason)
      expect(bytesIn(folder, PLAN)).toBe(theirs)
      expect(folderOf(folder)).toEqual({ ...before, [PLAN]: folderOf(folder)[PLAN] })
    })

  // Spec: IMPS-2253
  it.each([
    { age: '14 minutes 59 seconds', moved: 13 * 60_000 + 59_000 },
    { age: '15 minutes', moved: 14 * 60_000 },
    { age: '16 minutes', moved: 15 * 60_000 },
  ])('IMPS-2253 a counted dated backup that becomes $age old during the call still serves: the edit makes none',
    async ({ moved: milliseconds }) => {
      const folder = makeFolder({ [PLAN]: CURRENT, [DATED_RECENT]: 'recent at the start' })
      const stamp = await stampOfFile(folder)
      const clock = fakeClock()
      const came = once(folder, 'place', BAK, () => clock.wait(milliseconds))
      const ran = await runCli(folder, editOf(stamp), { clock })
      expect(came(), 'the chosen moment came').toBe(true)
      expect(ran.code, `${ran.stdout}\n${ran.stderr}`).toBe(0)
      expect(readdirSync(folder).sort()).toEqual([PLAN, BAK, DATED_RECENT].sort())
      expect(bytesIn(folder, DATED_RECENT)).toBe('recent at the start')
      expect(bytesIn(folder, BAK)).toBe(CURRENT)
      expect(taskIn(folder, 2)['name']).toBe('by this call')
    })

  // Spec: IMPS-2253
  it('IMPS-2253 a dated backup already 15 minutes old at the start does not count: the edit makes its own', async () => {
    const folder = makeFolder({ [PLAN]: CURRENT, [DATED_RECENT]: 'old at the start' })
    const stamp = await stampOfFile(folder)
    const made = PLAN.replace(/\.json$/, '-auto-bak-20261231-000500.json')
    const ran = await runCli(folder, editOf(stamp), { clock: fakeClock(new Date(2026, 11, 31, 0, 5, 0)) })
    expect(ran.code, `${ran.stdout}\n${ran.stderr}`).toBe(0)
    expect(readdirSync(folder).sort()).toEqual([PLAN, BAK, DATED_RECENT, made].sort())
    expect(bytesIn(folder, DATED_RECENT)).toBe('old at the start')
    expect(bytesIn(folder, made)).toBe(CURRENT)
    expect(bytesIn(folder, BAK)).toBe(CURRENT)
  })

  // Spec: IMPS-2243, IMPS-2245, IMPS-2250
  it.each([true, false])(
    'IMPS-2243 the plain backup removed during the last read of the schedule is fileChanged (earlier: %s)',
    async (hasEarlier) => {
      const files: Record<string, string> = hasEarlier ? { [PLAN]: CURRENT, [BAK]: EARLIER_BAK } : { [PLAN]: CURRENT }
      let reads = 0

      /** @purity non-pure */
      async function editWithReads(atRead: number, act: (folder: string) => void) {
        const folder = makeFolder(files)
        const stamp = await stampOfFile(folder)
        let isRenamed = false
        reads = 0
        hooks.before = (made, to) => {
          if (made === 'rename' && resolve(to) === join(folder, PLAN)) isRenamed = true
          if (isRenamed || made !== 'open' || resolve(to) !== join(folder, PLAN)) return
          reads += 1
          if (reads === atRead) act(folder)
        }
        const ran = await runCli(folder, editOf(stamp))
        hooks.before = undefined
        return { folder, ran }
      }

      expect((await editWithReads(0, () => {})).ran.code).toBe(0)
      const last = reads
      expect(last).toBeGreaterThan(0)
      let hasRemoved = false
      const { folder, ran } = await editWithReads(last, (at) => {
        unlinkSync(join(at, BAK))
        hasRemoved = true
      })
      expect(hasRemoved, 'the plain backup was placed and then removed').toBe(true)
      expect(ran.code, `${ran.stdout}\n${ran.stderr}`).toBe(1)
      expect(refusalOf(ran)['reason']).toBe('fileChanged')
      expect(bytesIn(folder, PLAN)).toBe(CURRENT)
      expect(readdirSync(folder).sort()).toEqual([PLAN, DATED_NOW, ...(hasEarlier ? [BAK] : [])].sort())
      if (hasEarlier) expect(bytesIn(folder, BAK)).toBe(EARLIER_BAK)
    })
})
