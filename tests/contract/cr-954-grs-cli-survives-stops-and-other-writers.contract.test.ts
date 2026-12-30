// File: cr-954-grs-cli-survives-stops-and-other-writers.contract.test: CR-954: GRS CLI beside another writer, stopped at any file change, and without hard links.

import { spawnSync } from 'node:child_process'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import {
  PLAN, answerOf, apply, documentIn, documentOf, fakeClock, folderOf, loadTool, makeFolder, refusalOf, removeFolders, renameOf,
  requestOf, runCli, stampOfFile, taskIn, textOf, type Loose, type Ran,
} from './cr-954-grs-cli-fixtures'

const hooks = vi.hoisted(() => ({
  before: undefined as ((call: string, to: string) => void) | undefined,
  after: undefined as ((call: string, to: string) => void) | undefined,
  refusesLinks: false,
  refusedLinks: 0,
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
          throw Object.assign(new Error('this file system has no hard links'), { code: 'EPERM' })
        }
        hooks.before?.('place', to)
        fs.linkSync(from, to)
        hooks.after?.('place', to)
      },
      /** @purity non-pure */
      openSync: (path: string, flags: string | number, mode?: number) => {
        hooks.before?.(flags === 'wx' ? 'place' : 'look', path)
        const descriptor = fs.openSync(path, flags, mode)
        if (flags === 'wx') hooks.after?.('place', path)
        return descriptor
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
      renameSync: (from: string, to: string) => {
        hooks.before?.('rename', to)
        fs.renameSync(from, to)
      },
    }
  },
)

const STOP_EXIT_CODE = 99
const MOST_CALLS = 80
const STOPS_TIMEOUT_MS = 240_000
const BAK = `${PLAN}.bak`
const OUT = '\u66f8\u304d\u51fa\u3057.json'
const CURRENT = textOf(documentOf())
const EARLIER_BAK = 'the earlier backup'
const EARLIER_EXPORT = 'the earlier export'
const DATED_MARK = '-auto-bak-'

// Why: a stop is a process that ends between two file changes, so no handler of GRS CLI runs after it.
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
  const { bundleCli } = await loadTool('grs-cli/build-standalone.mjs')
  const tools = makeFolder()
  bundlePath = join(tools, 'grs-cli.mjs')
  writeFileSync(bundlePath, await bundleCli({ isStandalone: true, version: { semver: '2026.1230.110413', builtAt: '2026-12-30T11:04:13Z' } }))
  writeFileSync(join(tools, 'stop.mjs'), PRELOAD)
  preloadUrl = pathToFileURL(join(tools, 'stop.mjs')).href
}, STOPS_TIMEOUT_MS)

afterEach(() => { Object.assign(hooks, { before: undefined, after: undefined, refusesLinks: false, refusedLinks: 0 }) })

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

describe('GRS CLI beside another writer (IMPS-2245, IMPS-2250)', () => {
  const FIRST = 'by the first writer'
  const SECOND = 'by the second writer'

  // Spec: IMPS-2243, IMPS-2245, IMPS-2250
  it.each([
    { moment: 'just before the first places .bak', at: 'before', call: 'place', name: BAK, once: undefined },
    { moment: 'just after the first placed .bak', at: 'after', call: 'place', name: BAK, once: undefined },
    { moment: 'when the first next looks at the schedule after placing .bak', at: 'before', call: 'look', name: PLAN, once: BAK },
  ].flatMap((row) => [{ ...row, hasEarlier: true }, { ...row, hasEarlier: false }]))(
    'IMPS-2245 a second edit $moment (earlier .bak: $hasEarlier): one succeeds, the other is fileChanged',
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
        expect(entry.endsWith('.tmp.bak'), entry).toBe(true)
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
): Promise<number> {
  for (let at = 1; at <= MOST_CALLS; at += 1) {
    const folder = makeFolder(files)
    const args = await argsOf(folder)
    const ran = child(folder, args, { GRS_STOP_AT: String(at), GRS_STOP_HALF: isHalf ? '1' : '0' }, true)
    if (ran.code !== STOP_EXIT_CODE) {
      expect(ran.code, ran.stderr).toBe(0)
      return at - 1
    }
    await check(folder)
  }
  throw new Error('the run never completed')
}

describe('GRS CLI stopped at any file change (IMPS-2250, IMPS-2252, IMPS-2258)', () => {
  const NEW_NAME = 'Acceptance'
  const AFTER = 'after the stop'
  const STOPS = [
    { how: 'before a file change', isHalf: false },
    { how: 'halfway through a write', isHalf: true },
  ]

  it.each(STOPS.flatMap((stop) => [{ ...stop, hasEarlier: true }, { ...stop, hasEarlier: false }]))(
    'IMPS-2250 an edit stopped $how (earlier .bak: $hasEarlier) leaves a whole schedule and whole dated backups',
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
      { [PLAN]: CURRENT, [OUT]: EARLIER_EXPORT, [`${OUT}.bak`]: 'older still' },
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

describe('GRS CLI on a file system without hard links (IMPS-2243, IMPS-2252, IMPS-2257)', () => {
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

  it.each([true, false])('IMPS-2243 an edit with linkSync refused (earlier .bak: %s) keeps the same backups', async (hasEarlier) => {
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

  it.each([true, false])('IMPS-2257 an overwriting export with linkSync refused (earlier .bak: %s) keeps the old export in .bak', async (hasEarlier) => {
    const files: Record<string, string> = { [PLAN]: CURRENT, [OUT]: EARLIER_EXPORT }
    if (hasEarlier) files[`${OUT}.bak`] = 'older still'
    let written = ''
    const ran = await sameWithAndWithoutLinks(files, async (folder) => {
      const answered = await runCli(folder, ['exportJson', PLAN, '--fileName', OUT, '--canOverwrite', 'true'])
      written = folder
      return answered
    })
    expect(ran.code).toBe(0)
    expect(hooks.refusedLinks).toBeGreaterThan(0)
    expect(bytesIn(written, `${OUT}.bak`)).toBe(EARLIER_EXPORT)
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
