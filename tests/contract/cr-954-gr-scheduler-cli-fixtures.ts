// File: cr-954-gr-scheduler-cli-fixtures: Real folders, a fake clock and a small schedule for the GoodRelax Scheduler Command Line Interface contract tests.

import {
  lstatSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, realpathSync, rmdirSync, symlinkSync, unlinkSync, writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, parse, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import sample from '../../sample-schedule/Three-Year Product Plan.json'
import { main, type CliIo } from '../../tools/gr-scheduler-cli/gr-scheduler-cli-core'
import { createNodeIo } from '../../tools/gr-scheduler-cli/node-io'
import type { Clock } from '../../tools/gr-scheduler-cli/cli-io'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'

export type Loose = Record<string, any>

export const PLAN = '\u8a08\u753b.json'
export const DESIGN = '\u57fa\u672c\u8a2d\u8a08'
export const JOINT_TEST = '\u7d50\u5408\u8a66\u9a13'
export const UNIT_TEST = '\u5358\u4f53\u8a66\u9a13'
export const CURRENT_VERSION: string = sample.grsJsonVersion

const folders: string[] = []

// Spec: IMPS-2243
/** @purity pure */
export function bakOf(path: string): string {
  const { ext } = parse(path)
  return `${path.slice(0, path.length - ext.length)}-auto-bak${ext}`
}

// Why: the build tools are plain JavaScript without type declarations, so they are loaded by path.
/** @purity non-pure */
export async function loadTool(name: string): Promise<Loose> {
  return await import(pathToFileURL(resolve('tools', name)).href) as Loose
}

/** @purity non-pure */
export function makeFolder(files: Record<string, string | Buffer> = {}): string {
  const folder = mkdtempSync(join(realpathSync(tmpdir()), 'grs-954-'))
  folders.push(folder)
  for (const [name, content] of Object.entries(files)) writeFileSync(join(folder, name), content)
  return folder
}

// Trap: rmSync of Node.js 24 on Windows stops the process or removes nothing for a path with Japanese text.
/** @purity non-pure */
function removeTree(path: string): void {
  if (lstatSync(path).isDirectory()) {
    for (const name of readdirSync(path)) removeTree(join(path, name))
    rmdirSync(path)
  } else unlinkSync(path)
}

/** @purity non-pure */
export function removeFolders(): void {
  for (const folder of folders.splice(0)) removeTree(folder)
}

export const IS_WINDOWS = process.platform === 'win32'

// Why: a symbolic link needs extra rights on Windows, and a junction to a folder needs none and is a link to lstat.
/** @purity non-pure */
export function linkFolder(target: string, path: string): void {
  if (IS_WINDOWS) symlinkSync(resolve(dirname(path), target), path, 'junction')
  else symlinkSync(target, path)
}

/** @purity non-pure */
export function linkFile(target: string, path: string): void {
  if (IS_WINDOWS) linkFolder(dirname(resolve(dirname(path), target)), path)
  else symlinkSync(target, path)
}

export interface LinkedSchedule {
  readonly given: string
  readonly entry: string
  readonly pointsTo: string
}

// Why: on Windows a schedule opened through a link is a path through a junction folder.
/** @purity non-pure */
export function linkSchedule(target: string, folder: string, name: string): LinkedSchedule {
  if (!IS_WINDOWS) {
    symlinkSync(target, join(folder, name))
    return { given: name, entry: name, pointsTo: target }
  }
  linkFolder(dirname(target), join(folder, 'via'))
  return { given: join('via', basename(target)), entry: 'via', pointsTo: dirname(target) }
}

/** @purity semi-pure-mutable */
export function linkTargetOf(path: string): string {
  return resolve(dirname(path), readlinkSync(path))
}

// Why: Windows keeps only the read-only bit of a mode.
/** @purity pure */
export function platformMode(mode: number): number {
  if (!IS_WINDOWS) return mode
  return (mode & 0o200) === 0 ? 0o444 : 0o666
}

/** @purity pure */
export function taskOf(uid: number, name: string, extra: Loose = {}, grs: Loose = {}): Loose {
  return {
    uid, name, siblingIndex: uid - 1, start: '2027-05-10T08:00:00', finish: '2027-05-14T17:00:00',
    milestone: false, ...extra,
    grs: { style: sample.scheduleData.tasks[0]!.grs.style, taskGroupId: groupIdOf(uid), ...grs },
  }
}

/** @purity pure */
function groupIdOf(uid: number): string {
  return `cccccccc-0000-4000-8000-${String(uid).padStart(12, '0')}`
}

/** @purity pure */
export function documentOf(tasks: Loose[] = [taskOf(1, DESIGN), taskOf(2, JOINT_TEST), taskOf(3, UNIT_TEST)]): Loose {
  const { calendars, highestIssuedUid, project, scheduleDataTimeZone } = sample.scheduleData
  const taskGroups = tasks.map((task, siblingIndex) => ({ id: groupIdOf(task['uid']), name: task['name'], siblingIndex }))
  return structuredClone(grsJsonFileOf({
    $schema: sample.$schema,
    grsJsonVersion: CURRENT_VERSION,
    documentStamp: { ...sample.documentStamp, fileSavedAt: '2026-08-20T00:00:00Z' },
    documentSettings: sample.documentSettings,
    scheduleData: { scheduleDataTimeZone, highestIssuedUid, project, calendars, tasks, taskGroups },
  }))
}

/** @purity pure */
export function textOf(document: object, indent: number | string = 1): string {
  return `${JSON.stringify(document, null, indent)}\n`
}

// Why: a wait that does not move the clock would never end a loop that waits for the next second.
/** @purity non-pure */
export function fakeClock(start = new Date(2026, 11, 30, 23, 51, 0)): Clock {
  let now = start.getTime()
  return {
    /** @purity semi-pure-mutable */
    readCurrentTime: () => new Date(now),
    /** @purity non-pure */
    wait: (milliseconds) => { now += Math.max(milliseconds, 1) },
  }
}

export interface Ran {
  readonly code: number
  readonly stdout: string
  readonly stderr: string
}

export interface RunOptions {
  readonly clock?: Clock
  readonly stdin?: () => string
  readonly wrap?: (io: CliIo) => Partial<CliIo>
}

/** @purity non-pure */
export async function runCli(folder: string, args: readonly string[], options: RunOptions = {}): Promise<Ran> {
  const stdout: string[] = []
  const stderr: string[] = []
  const real = createNodeIo(folder, options.clock ?? fakeClock())
  const io: CliIo = {
    ...real,
    ...options.wrap?.(real),
    /** @purity non-pure */
    writeStdout: (line) => { stdout.push(line) },
    /** @purity non-pure */
    writeStderr: (line) => { stderr.push(line) },
    ...(options.stdin === undefined ? {} : { readStdin: options.stdin }),
  }
  const code = await main(args, io)
  return { code, stdout: stdout.join('\n'), stderr: stderr.join('\n') }
}

/** @purity pure */
export function answerOf(ran: Ran): Loose {
  try {
    return JSON.parse(ran.stdout) as Loose
  } catch {
    throw new Error(`standard output is no JSON (exit ${ran.code}): ${ran.stdout.slice(0, 200)} / stderr: ${ran.stderr.slice(0, 400)}`)
  }
}

/** @purity pure */
export function refusalOf(ran: Ran): Loose {
  const answer = answerOf(ran)
  const outcome = answer['outcome'] ?? answer
  if (outcome.isAccepted !== false) throw new Error(`not refused: ${ran.stdout.slice(0, 300)}`)
  return outcome.refusal as Loose
}

/** @purity non-pure */
export async function stampOfFile(folder: string, file = PLAN): Promise<Loose> {
  return answerOf(await runCli(folder, ['readStamp', file]))
}

/** @purity pure */
export function renameOf(taskUid: number, name: string): Loose {
  return { type: 'editTask', taskUid, set: { name } }
}

/** @purity pure */
export function requestOf(commands: Loose[], expectedStamp?: unknown): string {
  return JSON.stringify({ commands, expectedStamp })
}

/** @purity non-pure */
export async function apply(folder: string, commands: Loose[], options: RunOptions = {}, file = PLAN, flags: string[] = []): Promise<Ran> {
  const request = requestOf(commands, await stampOfFile(folder, file))
  return runCli(folder, ['applyCommands', file, '--request', request, ...flags], options)
}

/** @purity semi-pure-mutable */
export function fileText(folder: string, name = PLAN): string {
  return readFileSync(join(folder, name), 'utf8').replace(/^\uFEFF/, '')
}

/** @purity semi-pure-mutable */
export function documentIn(folder: string, name = PLAN): Loose {
  return JSON.parse(fileText(folder, name)) as Loose
}

/** @purity semi-pure-mutable */
export function taskIn(folder: string, uid: number, name = PLAN): Loose {
  return documentIn(folder, name)['scheduleData'].tasks.find((task: Loose) => task['uid'] === uid) as Loose
}

/** @purity semi-pure-mutable */
export function folderOf(folder: string): Record<string, string> {
  const entries = readdirSync(folder).sort().map((name) => {
    const path = join(folder, name)
    const stats = lstatSync(path)
    if (stats.isSymbolicLink()) return [name, `link:${readlinkSync(path)}`]
    if (stats.isDirectory()) return [name, `folder:${JSON.stringify(folderOf(path))}`]
    return [name, `${(stats.mode & 0o777).toString(8)}:${readFileSync(path).toString('base64')}`]
  })
  return Object.fromEntries(entries) as Record<string, string>
}
