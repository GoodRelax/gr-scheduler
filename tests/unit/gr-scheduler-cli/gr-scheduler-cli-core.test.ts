// File: gr-scheduler-cli-core.test: Exercises the headless GoodRelax Scheduler Relay tools and atomic file writes.

import {
  accessSync, chmodSync, chownSync, linkSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync,
  openSync, readdirSync, realpathSync, renameSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, parse, relative, resolve } from 'node:path'

import { describe, expect, it, vi } from 'vitest'

import documentSchema from '../../../docs/spec/_source/grs-document.schema.json'
import sampleSchedule from '../../../sample-schedule/Three-Year Product Plan.json'
import { searchPageOf, stampOf } from '../../../src/adapter/agent-api-endpoint/agent-api-answers'
import { documentFromJson, jsonFromDocument } from '../../../src/adapter/document-codec/document-codec'
import relayDescriptions from '../../../src/adapter/mcp-tool-translator/mcp-tool-descriptions.json'
import { schemaNotes } from '../../../src/adapter/mcp-tool-translator/mcp-tool-translator'
import type { Document } from '../../../src/entity/document-model/document/document'
import { saveNameProblemOf } from '../../../src/framework/mcp-relay-server/mcp-relay-server'
import startupTemplateManifest from '../../../src/framework/single-html-shell/startup-template-manifest.json'
import { HEADLESS_TOOLS, main, type CliIo } from '../../../tools/gr-scheduler-cli/gr-scheduler-cli-core'
import { CLI_TOOL_DESCRIPTIONS } from '../../../tools/gr-scheduler-cli/cli-help-text'
import { isSameFileOwner } from '../../../tools/gr-scheduler-cli/cli-io'
import convertedVersions from '../../../tools/grs-json-converter/grs-json-versions.json'
import { createNodeIo, hasWriteModeBits } from '../../../tools/gr-scheduler-cli/node-io'
import { TOOL_NAME, TOOL_TITLE } from '../../../tools/gr-scheduler-cli/tool-identity'

vi.mock('node:fs',
  /** @purity non-pure */
  async (importOriginal) => {
    const fs = await importOriginal<typeof import('node:fs')>()
    return {
      ...fs,
      accessSync: vi.fn(fs.accessSync),
      chownSync: vi.fn(fs.chownSync),
      linkSync: vi.fn(fs.linkSync),
      openSync: vi.fn(fs.openSync),
      readFileSync: vi.fn(fs.readFileSync),
      renameSync: vi.fn(fs.renameSync),
      statSync: vi.fn(fs.statSync),
      unlinkSync: vi.fn(fs.unlinkSync),
    }
  },
)

const EXPECTED_HEADLESS_TOOLS = [
  'newestKnownGrsJsonVersion',
  'pageAgentApiVersion',
  'readSchema',
  'readHowToConvertScheduleToGrsJson',
  'readDocument',
  'readStamp',
  'readSearchRows',
  'readTasks',
  'readTableRows',
  'readDelayDiagnosis',
  'validateDocument',
  'readDocumentDifferences',
  'applyCommands',
  'applyFixProposals',
  'exportJson',
  'exportMspdi',
] as const

const PLAN = 'Plan.json'
const REQUEST = 'changes.json'
const MISSING_REQUEST = 'missing-request.json'
const SAMPLE = JSON.stringify(sampleSchedule)
const SAMPLE_DOCUMENT = JSON.parse(SAMPLE) as Document
const VERSION = startupTemplateManifest.grsJsonVersion
// Why: a minor version needs no conversion, so the converter stops at the newest version of its own table.
const CONVERTED_VERSION = convertedVersions.versions.at(-1)!.value
const WORD = 'Survey phase'
const TASK_UID = 2
const FILE_NOTES = 'Notes from the request file'
const STDIN_NOTES = 'Notes from standard input'
const INLINE_NOTES = 'Notes from inline JSON'
const APPLY = ['applyCommands', PLAN, '--request', REQUEST] as const
const NOW = '2028-09-19T10:00:00.765Z'
const OVERLONG_WRITER_NAME = 'x'.repeat(documentSchema.$defs.Editor.properties.name.maxLength + 1)
const MINUTES_PER_DAY = 1440
const LEGACY_START_SLOPE_DAYS = 1000
const UNKNOWN_TASK_UID = 2147483647
const PARENT_UID = 1
const PARENT_FINISH_BEFORE = '2027-05-21T17:00:00'
const PARENT_FINISH_AFTER = '2027-05-26T17:00:00'
const MSPDI_PASSTHROUGH = { Contact: 'Planning desk' }
const LEAF_TASK_UID = 47
const READ_ONLY_MODE = 0o444
const WRITABLE_MODE = 0o644
const SHARED_MODE = 0o664
const PERMISSION_BITS = 0o777
const LEAF_TASK_NAME = 'Stage the avatar picker behind a flag'
const LEAF_TASK_PREDECESSOR_UID = 46
const EARLIER_SAVED_AT = '2028-01-01T00:00:00Z'
const OLDER_MINOR_VERSION = '2.0.0'
const DATED_BACKUP = 'Plan-auto-bak-20261230-235100.json'
const NEXT_DATED_BACKUP = 'Plan-auto-bak-20261230-235101.json'
const FREE_DATED_BACKUP = 'Plan-auto-bak-20261230-235102.json'
const RECENT_DATED_BACKUP = 'Plan-auto-bak-20261230-235000.json'
const DATED_BACKUP_PATTERN = /^Plan-auto-bak-\d{8}-\d{6}\.json$/
const HELP_DATED_BACKUP = 'plan-auto-bak-20261230-235100.json'
const FAKE_FOLDER = '/work'
const DELETED_BACKUPS = ['Plan-auto-bak-20280101-100000.json', 'Plan-auto-bak-20280102-100000.json']
const UNDELETED_BACKUP = 'Plan-auto-bak-20280103-100000.json'
const OLD_MAJOR_CANNOT_OPEN = 'knows only an older major version cannot open the saved file'
const MINUTE_MILLISECONDS = 60000

type SearchPage = ReturnType<typeof searchPageOf>
type Task = NonNullable<Document['scheduleData']['tasks']>[number]

interface FixtureOptions {
  readonly schedule?: string
  readonly request?: string
  readonly now?: string
  readonly beforeCheck?: (files: Map<string, string>) => void
}

// Spec: IMPS-2243
/** @purity pure */
function bakOf(path: string): string {
  const { ext } = parse(path)
  return `${path.slice(0, path.length - ext.length)}-auto-bak${ext}`
}

/** @purity pure */
function editNotesCommand(notes = FILE_NOTES, taskUid = TASK_UID) {
  return { type: 'editTask', taskUid, set: { notes } }
}

/** @purity pure */
function notesRequestOf(notes: string, expectedStamp = stampOf(SAMPLE_DOCUMENT)): string {
  return JSON.stringify({ expectedStamp, commands: [editNotesCommand(notes)] })
}

/** @purity non-pure */
function fixture({
  schedule = SAMPLE,
  request = notesRequestOf(FILE_NOTES),
  now = NOW,
  beforeCheck,
}: FixtureOptions = {}) {
  const files = new Map([[PLAN, schedule], [REQUEST, request]])
  const stdout: string[] = []
  const stderr: string[] = []
  const writes: string[] = []
  const resolveFilePath = vi.fn((path: string) => path)
  const readStdin = vi.fn(() => notesRequestOf(STDIN_NOTES))
  const deleteOldAutoBackups = vi.fn<CliIo['deleteOldAutoBackups']>(() => ({ deletedNames: [], undeletedNames: [] }))
  const readFile = vi.fn(
    /** @purity semi-pure-mutable */
    (path: string) => {
      const text = files.get(path)
      if (text === undefined) throw new Error(`missing ${path}`)
      return text
    },
  )
  const io: CliIo = {
    resolveFilePath, readFile, readStdin, deleteOldAutoBackups,
    /** @purity semi-pure-mutable */
    readScheduleSnapshot(path) {
      return {
        bytes: Buffer.from(readFile(path)),
        identity: { device: 1n, inode: 1n },
        owner: { uid: 0, gid: 0 },
        mode: WRITABLE_MODE,
      }
    },
    /** @purity non-pure */
    writeFileIfUnchanged({ path, snapshot }, replacement) {
      beforeCheck?.(files)
      const original = snapshot.bytes.toString('utf8')
      if (files.get(path) !== original) return { kind: 'fileChanged' }
      writes.push(path)
      files.set(bakOf(path), original)
      files.set(path, replacement)
      return { kind: 'published' }
    },
    /** @purity non-pure */
    writeExport(path, text, canOverwrite, source) {
      if (path === source.path || bakOf(path) === source.path) return { kind: 'sourceAlias' }
      let backupPath: string | null = null
      if (files.has(path)) {
        if (!canOverwrite) return { kind: 'fileExists', path: `${FAKE_FOLDER}/${path}` }
        files.set(bakOf(path), files.get(path)!)
        backupPath = `${FAKE_FOLDER}/${bakOf(path)}`
      }
      writes.push(path)
      files.set(path, text)
      return { kind: 'published', path: `${FAKE_FOLDER}/${path}`, backupPath }
    },
    /** @purity non-pure */
    writeStdout: (line) => { stdout.push(line) },
    /** @purity non-pure */
    writeStderr: (line) => { stderr.push(line) },
    /** @purity pure */
    readCurrentTime: () => new Date(now),
  }
  return {
    files, stdout, stderr, writes, resolveFilePath, readFile, readStdin, deleteOldAutoBackups,
    run: (args: readonly string[]) => main(args, io),
  }
}

/** @purity pure */
function writeRefusalOf(member: string, saveFolderPath: string) {
  return {
    isAccepted: false,
    refusal: { refusedBy: 'relay', member, reason: 'saveFolderUnavailable', message: expect.any(String), saveFolderPath },
  }
}

/** @purity pure */
function savedFileOf(savedFilePath: string, content: string, backupFilePath: string | null = null) {
  return { isAccepted: true, savedFilePath, savedFileBytes: Buffer.byteLength(content), backupFilePath }
}

// Why: a file in the order the GRS save writes, with notes on the edited task and a save time, laid out as given.
/** @purity pure */
function savedLayoutOf(indent: string, lineEnd: string): string {
  const tasks = SAMPLE_DOCUMENT.scheduleData.tasks?.map((task) => task.uid === TASK_UID ? { ...task, notes: 'Earlier notes' } : task)
  const stamp = { ...SAMPLE_DOCUMENT.documentStamp, fileSavedAt: EARLIER_SAVED_AT, lastEditedBy: { type: 'agent', name: 'Earlier agent' } }
  const document = { ...SAMPLE_DOCUMENT, documentStamp: stamp, scheduleData: { ...SAMPLE_DOCUMENT.scheduleData, tasks } } as Document
  const saved = JSON.parse(jsonFromDocument(decodedScheduleOf(JSON.stringify(document)), { grsJsonVersion: VERSION })) as unknown
  return JSON.stringify(saved, null, 1).split('\n')
    .map((line) => indent.repeat(line.length - line.trimStart().length) + line.trimStart())
    .join(lineEnd)
}

/** @purity pure */
function decodedScheduleOf(text: string | undefined): Document {
  if (text === undefined) throw new Error('missing schedule')
  const reading = documentFromJson(text, VERSION)
  if (!reading.ok) throw new Error(`schedule refused: ${JSON.stringify(reading.faults)}`)
  return reading.document
}

/** @purity pure */
function oldSchedule(): string {
  const tasks = SAMPLE_DOCUMENT.scheduleData.tasks?.map(
    /** @purity pure */
    (task) => {
      const { startSlopeElapsedMinutes, finishSlopeElapsedMinutes, ...grs } = task.grs
      const startSlopeCalendarDays = task.uid === TASK_UID ? LEGACY_START_SLOPE_DAYS
        : startSlopeElapsedMinutes === undefined ? undefined : startSlopeElapsedMinutes / MINUTES_PER_DAY
      return {
        ...task,
        grs: {
          ...grs,
          startSlopeCalendarDays,
          finishSlopeCalendarDays: finishSlopeElapsedMinutes === undefined ? undefined : finishSlopeElapsedMinutes / MINUTES_PER_DAY,
        },
      }
    },
  )
  return JSON.stringify({
    ...SAMPLE_DOCUMENT,
    grsJsonVersion: '1.0.0',
    scheduleData: { ...SAMPLE_DOCUMENT.scheduleData, tasks },
  })
}

/** @purity pure */
function delayTaskGroupIdOf(uid: number): string {
  return `cccccccc-0000-4000-8000-${String(uid).padStart(12, '0')}`
}

/** @purity pure */
function delaySchedule(): string {
  const { calendars, highestIssuedUid, project, scheduleDataTimeZone } = SAMPLE_DOCUMENT.scheduleData
  const sampleStyle = SAMPLE_DOCUMENT.scheduleData.tasks?.[0]?.grs.style
  if (sampleStyle === undefined) throw new Error('missing sample task style')
  const spans = [
    { uid: PARENT_UID, name: 'Survey', start: '2027-05-10T08:00:00', finish: PARENT_FINISH_BEFORE },
    { uid: 2, name: 'Site visit', start: '2027-05-10T08:00:00', finish: '2027-05-14T17:00:00', parentTaskUid: PARENT_UID },
    { uid: 3, name: 'Survey report', start: '2027-05-17T08:00:00', finish: PARENT_FINISH_AFTER, parentTaskUid: PARENT_UID },
  ]
  const tasks = spans.map((span, siblingIndex) => ({
    ...span, siblingIndex, milestone: false,
    grs: { style: sampleStyle, taskGroupId: delayTaskGroupIdOf(span.uid) },
  }))
  const taskGroups = spans.map((span, siblingIndex) => ({
    id: delayTaskGroupIdOf(span.uid), name: span.name, siblingIndex,
    ...(span.parentTaskUid === undefined ? {} : { parentTaskGroupId: delayTaskGroupIdOf(span.parentTaskUid), showMode: 'shown' }),
  }))
  return JSON.stringify({
    ...SAMPLE_DOCUMENT,
    scheduleData: {
      scheduleDataTimeZone, highestIssuedUid, calendars, tasks, taskGroups,
      project: { ...project, statusDate: '2027-05-01T00:00:00' },
    },
  })
}

/** @purity pure */
function scheduleWithPassthrough(): string {
  const tasks = SAMPLE_DOCUMENT.scheduleData.tasks?.map((task) => task.uid === TASK_UID
    ? { ...task, grs: { ...task.grs, passthrough: MSPDI_PASSTHROUGH } }
    : task)
  return JSON.stringify({ ...SAMPLE_DOCUMENT, scheduleData: { ...SAMPLE_DOCUMENT.scheduleData, tasks } })
}

/** @purity non-pure */
function canCreateFileSymlink(): boolean {
  const directory = mkdtempSync(join(tmpdir(), 'grs-'))
  try {
    writeFileSync(join(directory, PLAN), '', 'utf8')
    symlinkSync(PLAN, join(directory, 'link.json'), 'file')
    return true
  } catch (error) {
    if (error instanceof Error && 'code' in error
      && ['EPERM', 'EACCES', 'ENOSYS', 'ENOTSUP', 'EOPNOTSUPP'].includes(String(error.code))) return false
    throw error
  } finally {
    rmSync(directory, { force: true, recursive: true })
  }
}

// Why: a file symlink needs rights on Windows, so a path through a junction folder stands for the link there.
/** @purity non-pure */
function linkToFile(linkPath: string, targetPath: string): string {
  if (process.platform !== 'win32') {
    symlinkSync(targetPath, linkPath, 'file')
    return linkPath
  }
  symlinkSync(dirname(targetPath), linkPath, 'junction')
  return join(linkPath, basename(targetPath))
}

/** @purity non-pure */
function loopLink(linkPath: string): void {
  unlinkSync(linkPath)
  symlinkSync(linkPath, linkPath, process.platform === 'win32' ? 'junction' : 'file')
}

describe('Relay tools and usage',
  /** @purity non-pure */
  () => {
    it('lists the sixteen headless tools and refuses a tool that needs the page',
      /** @purity non-pure */
      async () => {
        expect(HEADLESS_TOOLS).toEqual(EXPECTED_HEADLESS_TOOLS)
        const tools = relayDescriptions.tools.map((tool) => tool.name)
        for (const name of EXPECTED_HEADLESS_TOOLS) expect(tools.includes(name)).toBe(name !== 'readDocumentDifferences')

        const cli = fixture()
        expect(await cli.run(['focusTask', PLAN, '--taskUid', String(TASK_UID)])).toBe(2)
        expect(cli.stderr.join('\n')).toContain('focusTask needs the GRS page')
        expect(cli.readFile).not.toHaveBeenCalled()
      },
    )

    it('IMPS-2263: ends a call with no tool name as a usage error with empty standard output',
      /** @purity non-pure */
      async () => {
        const cli = fixture()
        expect(await cli.run([])).toBe(2)
        expect(cli.stdout).toEqual([])
        expect(cli.stderr.join('\n')).toContain('Usage:')
        expect(cli.readFile).not.toHaveBeenCalled()
        expect(cli.writes).toEqual([])
      },
    )

    it.each([['fooBar', PLAN], ['exportPng', PLAN], ['focusTask', PLAN]])(
      'IMPS-2263: writes nothing to standard output for the unheld tool %s',
      /** @purity non-pure */
      async (...args) => {
        const cli = fixture()
        expect(await cli.run(args)).toBe(2)
        expect(cli.stdout).toEqual([])
        expect(cli.stderr.join('\n')).toContain(args[0])
        expect(cli.readFile).not.toHaveBeenCalled()
      },
    )

    it('IMPS-2266: prints the imported names and first lines for --help',
      /** @purity non-pure */
      async () => {
        for (const args of [['--help']]) {
          const cli = fixture()
          expect(await cli.run(args)).toBe(0)
          const [heading, usage, blank, ...lines] = cli.stdout.join('\n').split('\n')
          const toolLines = lines.slice(0, EXPECTED_HEADLESS_TOOLS.length)
          expect(heading).toBe(TOOL_TITLE)
          expect(usage).toContain(`Usage: ${TOOL_NAME}`)
          expect(blank).toBe('')
          const listedTools = toolLines.slice(0, EXPECTED_HEADLESS_TOOLS.length)
          expect(listedTools.map((line) => line.trimStart().split('  ', 1)[0])).toEqual(EXPECTED_HEADLESS_TOOLS)
          expect(listedTools.filter((line) => !Object.hasOwn(CLI_TOOL_DESCRIPTIONS, line.trimStart().split('  ', 1)[0]!)))
            .toEqual(EXPECTED_HEADLESS_TOOLS.filter((name) => !Object.hasOwn(CLI_TOOL_DESCRIPTIONS, name)).map(
            /** @purity pure */
            (name) => {
              if (name === 'readDocumentDifferences') return expect.stringMatching(/^ {2}readDocumentDifferences {2}\S/)
              const tool = relayDescriptions.tools.find((definition) => definition.name === name)
              if (tool === undefined) throw new Error(`missing tool ${name}`)
              return `  ${name}  ${tool.description.split('\n', 1)[0]}`
            },
          ))
          expect(listedTools.find((line) => line.startsWith('  applyCommands  '))).toContain('after a backup copy')
          const helpDetails = lines.slice(EXPECTED_HEADLESS_TOOLS.length).join('\n')
          // Spec: IMPS-2265
          expect(helpDetails).toContain(
            '0 success, 1 refusal or runtime error, 2 usage error (a missing or unknown command, or a wrong argument)',
          )
          expect(helpDetails).not.toContain('bundle failure')
          expect(helpDetails).toContain('--dryRun')
          expect(helpDetails).toContain('--writerName')
        }
      },
    )

    it('IMPS-2266: includes the stamp, dated backup, version upgrade and refusal rules in general help',
      /** @purity non-pure */
      async () => {
        const cli = fixture()
        expect(await cli.run(['--help'])).toBe(0)
        const help = cli.stdout.join('\n')
        expect(help).toContain('A write requires expectedStamp')
        expect(help).toContain(OLD_MAJOR_CANNOT_OPEN)
        expect(help).toContain(HELP_DATED_BACKUP)
        expect(help).toContain('--version')
        expect(help).not.toContain('.bak.v1')
        expect(help).toContain('A write reports the outcome and changedParts.')
        expect(help).toContain('A dry run reports the outcome, expectedStamp, the task, dependency and project field differences, changedTasksOnOpen, and changedParts.')
        expect(help).toContain('For an older file, the write and the dry run also report grsJsonVersion.')
        expect(help).toContain('newer than 15 minutes')
        expect(help).toContain('older than 30 days')
        expect(help).toContain('The 10 newest dated backups')
        expect(help).toContain('GoodRelax Scheduler Command Line Interface answers in the same shape as GoodRelax Scheduler Relay')
        expect(help).toContain('refusedBy page means that GoodRelax Scheduler Command Line Interface could not open the schedule file, or that the schedule or a command broke a rule.')
        expect(help).toContain('refusedBy relay means that an argument or a file name broke a rule, that another program changed the file, or that GoodRelax Scheduler Command Line Interface could not write a file.')
      },
    )

    it.each([['--help'], ['applyCommands', '--help'], ['applyFixProposals', '--help']])(
      'IMPS-2266: tells the dated backup of an older file in help for %j',
      /** @purity non-pure */
      async (...args) => {
        const cli = fixture()
        expect(await cli.run(args)).toBe(0)
        const help = cli.stdout.join('\n')
        expect(help).toContain(HELP_DATED_BACKUP)
        expect(help).toContain(OLD_MAJOR_CANNOT_OPEN)
        expect(help).not.toContain('.bak.v1')
      },
    )

    it('describes the read-only runtime and file requirements in general help', async () => {
      const cli = fixture()
      expect(await cli.run(['--help'])).toBe(0)
      const help = cli.stdout.join('\n')
      expect(help).toContain('GoodRelax Scheduler Command Line Interface needs Node.js 20.19 or later on the 20.x line, or Node.js 22.12 or later.')
      expect(help).toContain('readDocumentDifferences also reads the supplied comparison input')
      expect(help).toContain('Validation can use the system clock')
      expect(help).not.toContain('Rolldown')
      expect(help).not.toContain('source launcher')
      expect(cli.readFile).not.toHaveBeenCalled()
      expect(cli.resolveFilePath).not.toHaveBeenCalled()
    })

    it('includes the relative name and source protection rules in general help',
      /** @purity non-pure */
      async () => {
        const cli = fixture()
        expect(await cli.run(['--help'])).toBe(0)
        const help = cli.stdout.join('\n')
        expect(help).toContain('name relative to the current directory')
        expect(help).toContain('The export and backup names cannot point to the source file')
      },
    )

    it.each(['applyCommands', 'applyFixProposals', 'exportJson', 'exportMspdi', 'newestKnownGrsJsonVersion', 'pageAgentApiVersion'])(
      'describes the CLI behavior of %s',
      /** @purity non-pure */
      async (member) => {
        const cli = fixture()
        expect(await cli.run([member, '--help'])).toBe(0)
        const help = cli.stdout.join('\n')
        expect(help).not.toMatch(/undoEdit|runDelayDiagnosis|save folder|this page/i)
        expect(help).not.toContain('.bak.v1')
        if (member.startsWith('apply')) {
          expect(help).toContain('after a backup copy')
          expect(help).toContain('with -auto-bak added to the name (for example plan-auto-bak.json)')
          expect(help).toContain('requires expectedStamp')
          expect(help).toContain('returns the file stamp')
          expect(help).toContain(OLD_MAJOR_CANNOT_OPEN)
        } else if (member.startsWith('export')) {
          expect(help).toContain('relative to the current directory')
          expect(help).toContain(member === 'exportJson' ? 'ending in .json' : 'ending in .xml')
          expect(help).toContain('cannot point to the source file')
        } else {
          expect(help).toContain('as a JSON string')
        }
      },
    )

    it('prints the full description and argument descriptions from the Relay schema',
      /** @purity non-pure */
      async () => {
        const tool = relayDescriptions.tools.find(({ name }) => name === 'readSearchRows')
        if (tool === undefined) throw new Error('missing readSearchRows definition')
        const cli = fixture()
        expect(await cli.run([tool.name, '--help'])).toBe(0)
        const help = cli.stdout.join('\n')
        expect(help).toContain(tool.description)
        expect(Object.keys(tool.inputSchema.properties)).toEqual(['word', 'followsScreenFiltersAndSort', 'offset', 'limit'])
        for (const [name, shape] of Object.entries(tool.inputSchema.properties)) {
          expect(help).toContain(`--${name} (${shape.type}, optional)`)
          expect(help).toContain(shape.description)
        }
      },
    )

    it.each([
      ['readDocument', 'plan.json --taskUids 710 --parts tasks'],
      ['readSchema', '--part commands --defs createTask,editTask'],
      ['applyCommands', 'plan.json --request -'],
    ])('shows the %s example right under the usage line',
      /** @purity non-pure */
      async (tool, example) => {
        const cli = fixture()
        expect(await cli.run([tool, '--help'])).toBe(0)
        const lines = cli.stdout.join('\n').split('\n')
        expect(lines[1]).toBe('')
        expect(lines[2]).toBe('Examples:')
        expect(lines).toContain(`  ${TOOL_NAME} ${tool} ${example}`)
      },
    )

    it.each([
      ['--part', 'notes'],
      ['--part', 'commands', '--defs', 'createTask,editTask'],
      ['--part', 'document', '--defs', 'Task'],
    ])('answers the readSchema examples',
      /** @purity non-pure */
      async (...args: string[]) => {
        const cli = fixture()
        expect(await cli.run(['readSchema', ...args])).toBe(0)
        const text = cli.stdout.join('\n')
        expect(text).not.toMatch(/malformedRequest/)
        if (text.startsWith('{')) expect(JSON.parse(text).unknown ?? []).toEqual([])
      },
    )

    it.each([
      { args: ['readStamp'], message: 'needs a file' },
      { args: ['readSearchRows', PLAN, '--unknown'], message: 'unknown argument --unknown' },
      { args: ['readSearchRows', PLAN, '--limit', 'abc'], message: '--limit needs a number' },
      { args: ['readSearchRows', PLAN, '--limit'], message: '--limit needs a value' },
      { args: ['readDocument', PLAN, '--taskUids', '[1.5]'], message: 'array of integers' },
      { args: ['readDocument', PLAN, '--parts', 'nope'], message: '--parts takes' },
      { args: ['readTableRows', PLAN, '--table', 'nope'], message: '--table takes' },
      { args: ['readTableRows', PLAN], message: '--table' },
      { args: ['readSchema', '--part', 'bad'], message: '--part takes' },
      { args: ['readStamp', PLAN, '--dryRun'], message: 'unknown argument --dryRun' },
      { args: ['readStamp', PLAN, '--writerName', 'X'], message: 'unknown argument --writerName' },
      { args: ['applyCommands', PLAN, '--request', '{'], message: '--request needs valid JSON' },
      { args: ['applyCommands', PLAN, '--request', MISSING_REQUEST, '--unknown'], message: 'unknown argument --unknown' },
      { args: ['applyCommands', PLAN, '--request', '-', '--unknown'], message: 'unknown argument --unknown' },
      { args: ['applyCommands', PLAN, '--request', '-', '--writerName', 'user'], message: 'reserved for the person at the screen' },
      { args: ['applyCommands', PLAN, '--request', REQUEST, '--writerName', OVERLONG_WRITER_NAME], message: '--writerName allows at most' },
      { args: ['applyFixProposals', PLAN, '--fixProposalKeys', ' '], message: 'explicit JSON array []' },
      { args: ['applyFixProposals', PLAN, '--fixProposalKeys', ' , '], message: 'explicit JSON array []' },
      { args: ['exportJson', PLAN], message: 'needs --fileName' },
      { args: ['exportMspdi', PLAN, '--fileName'], message: '--fileName needs a value' },
    ])('reports a usage error before reading for $args',
      /** @purity non-pure */
      async ({ args, message }) => {
        const cli = fixture()
        expect(await cli.run(args)).toBe(2)
        // Spec: IMPS-2263, IMPS-2269
        expect(JSON.parse(cli.stdout.join('\n'))).toMatchObject({
          isAccepted: false, refusal: { refusedBy: 'relay', member: args[0], reason: 'malformedRequest' },
        })
        expect(cli.stderr.join('\n')).toContain(message)
        expect(cli.stderr.join('\n')).toContain('Usage:')
        expect(cli.resolveFilePath).not.toHaveBeenCalled()
        expect(cli.readFile).not.toHaveBeenCalled()
        expect(cli.readStdin).not.toHaveBeenCalled()
        expect(cli.writes).toEqual([])
      },
    )

    it('IMPS-2263: refuses invalid JSON from a request file as a usage error',
      /** @purity non-pure */
      async () => {
        const cli = fixture({ request: '{' })
        expect(await cli.run(APPLY)).toBe(2)
        expect(JSON.parse(cli.stdout.join('\n'))).toMatchObject({
          isAccepted: false, refusal: { refusedBy: 'relay', member: 'applyCommands', reason: 'malformedRequest' },
        })
        expect(cli.stderr.join('\n')).toContain('--request needs valid JSON')
        expect(cli.stderr.join('\n')).toContain('Usage:')
        expect(cli.readFile.mock.calls).toEqual([[REQUEST]])
        expect(cli.writes).toEqual([])
      },
    )
  },
)

describe('schedule and schema reads',
  /** @purity non-pure */
  () => {
    it('prints exactly the matching Agent API rows as indented JSON',
      /** @purity non-pure */
      async () => {
        const cli = fixture()
        expect(await cli.run(['readSearchRows', PLAN, '--word', WORD])).toBe(0)
        const page = JSON.parse(cli.stdout.join('\n')) as SearchPage
        expect(page.taskRows.map(({ taskUid, taskName }) => [taskUid, taskName])).toEqual([[TASK_UID, WORD]])
        expect(page.commentBoxRows).toEqual([])
        expect(cli.stdout).toEqual([JSON.stringify(page, null, 2)])
      },
    )

    it('returns the Agent API page and next offset for a limited search',
      /** @purity non-pure */
      async () => {
        const args = ['readSearchRows', PLAN, '--word', 'phase', '--limit', '1', '--followsScreenFiltersAndSort', 'false']
        const first = fixture()
        expect(await first.run([...args, '--offset', '0'])).toBe(0)
        const page = JSON.parse(first.stdout.join('\n')) as SearchPage
        expect(page).toEqual(searchPageOf(decodedScheduleOf(SAMPLE), 'phase', false, 0, 1))
        expect(page.taskRowCount).toBeGreaterThan(1)
        expect(page.taskRows).toHaveLength(1)
        expect(page.nextOffset).toBe(1)

        const second = fixture()
        expect(await second.run([...args, '--offset', '1'])).toBe(0)
        const next = JSON.parse(second.stdout.join('\n')) as SearchPage
        expect(next.offset).toBe(1)
        expect(next.taskRows).toHaveLength(1)
        expect(next.taskRows[0]?.taskUid).not.toBe(page.taskRows[0]?.taskUid)
      },
    )

    // Spec: AM-28
    it('reads the resource list with the requested word',
      /** @purity non-pure */
      async () => {
        const cli = fixture()
        expect(await cli.run(['readTableRows', PLAN, '--table', 'resourceList', '--word', 'Analyst A'])).toBe(0)
        expect(JSON.parse(cli.stdout.join('\n'))).toMatchObject({
          isAccepted: true, table: 'resourceList', rowCount: 1, nextOffset: null,
          rows: [{ rowKey: 1001, cells: expect.arrayContaining([expect.objectContaining({ text: 'Analyst A' })]) }],
        })
      },
    )

    // Spec: AM-3
    it.each([String(TASK_UID), JSON.stringify([TASK_UID])])('reads only the named task with --parts and --includesPassthrough for %s',
      /** @purity non-pure */
      async (uids) => {
        const schedule = scheduleWithPassthrough()
        const args = ['readDocument', PLAN, '--taskUids', uids]
        const full = fixture({ schedule })
        expect(await full.run(args)).toBe(0)
        const fullDocument = JSON.parse(full.stdout.join('\n')) as Document
        expect(fullDocument.scheduleData.resources?.length).toBeGreaterThan(0)
        expect(fullDocument.scheduleData.tasks?.map((task) => task.uid)).toEqual([TASK_UID])
        expect(fullDocument.scheduleData.tasks?.[0]?.grs).not.toHaveProperty('passthrough')

        const narrow = fixture({ schedule })
        expect(await narrow.run([...args, '--parts', 'tasks', '--includesPassthrough'])).toBe(0)
        const narrowDocument = JSON.parse(narrow.stdout.join('\n')) as Document
        expect(narrowDocument.scheduleData).not.toHaveProperty('resources')
        expect(narrowDocument).not.toHaveProperty('documentSettings')
        expect(narrowDocument.scheduleData.tasks?.map((task) => task.uid)).toEqual([TASK_UID])
        expect(narrowDocument.scheduleData.tasks?.[0]?.grs.passthrough).toEqual(MSPDI_PASSTHROUGH)
      },
    )

    it('prints the Relay notes, named definitions, and schema refusals',
      /** @purity non-pure */
      async () => {
        const notes = fixture()
        expect(await notes.run(['readSchema', '--part', 'notes'])).toBe(0)
        expect(notes.stdout).toEqual([schemaNotes()])

        const document = fixture()
        expect(await document.run(['readSchema', '--part', 'document', '--defs', 'Task'])).toBe(0)
        expect(JSON.parse(document.stdout.join('\n'))).toHaveProperty('defs.Task')

        const newer = fixture()
        expect(await newer.run(['readSchema', '--part', 'document', '--requestedGrsJsonVersion', '99.0.0'])).toBe(1)
        expect(JSON.parse(newer.stdout.join('\n'))).toMatchObject({
          isAccepted: false, refusal: { reason: 'grsJsonVersionTooNew' },
        })
      },
    )

    it('prints the stamp and the version answers',
      /** @purity non-pure */
      async () => {
        const stamp = fixture()
        expect(await stamp.run(['readStamp', PLAN])).toBe(0)
        expect(JSON.parse(stamp.stdout.join('\n'))).toEqual(SAMPLE_DOCUMENT.documentStamp)

        const version = fixture()
        expect(await version.run(['newestKnownGrsJsonVersion'])).toBe(0)
        expect(JSON.parse(version.stdout.join('\n'))).toBe(VERSION)

        const apiVersion = fixture()
        expect(await apiVersion.run(['pageAgentApiVersion'])).toBe(0)
        expect(JSON.parse(apiVersion.stdout.join('\n'))).toMatch(/^\d+\.\d+\.\d+$/)
      },
    )
  },
)

describe('schedule writes',
  /** @purity non-pure */
  () => {
    it('prints the notes change in a dry run and preserves the file text',
      /** @purity non-pure */
      async () => {
        const cli = fixture()
        expect(await cli.run([...APPLY, '--dryRun'])).toBe(0)
        expect(JSON.parse(cli.stdout.join('\n'))).toMatchObject({
          outcome: { isAccepted: true },
          changedParts: [],
          changedTasks: expect.arrayContaining([{ taskUid: TASK_UID, field: 'notes', after: FILE_NOTES }]),
        })
        expect(cli.files.get(PLAN)).toBe(SAMPLE)
        expect(cli.files.has(bakOf(PLAN))).toBe(false)
        expect(cli.writes).toEqual([])
      },
    )

    it.each([[], ['--dryRun']])('IMPS-2242, IMPS-2269: refuses the edit when the exported stamp fails read-back with flags %j',
      /** @purity non-pure */
      async (...flags: string[]) => {
        const cli = fixture({ now: '+010000-01-02T10:00:00.000Z' })
        expect(await cli.run([...APPLY, ...flags])).toBe(1)
        const answer = JSON.parse(cli.stdout.join('\n'))
        const outcome = flags.includes('--dryRun') ? answer.outcome : answer
        expect(outcome).toMatchObject({
          isAccepted: false, refusal: { refusedBy: 'page', member: 'applyCommands', reason: 'documentInvalid' },
        })
        const faults = outcome.refusal.documentFaults as readonly { readonly jsonPointer: string }[]
        expect(faults.length).toBeGreaterThan(0)
        for (const fault of faults) expect(fault.jsonPointer).toMatch(/^\/documentStamp\//)
        expect(cli.files.get(PLAN)).toBe(SAMPLE)
        expect(cli.writes).toEqual([])
      },
    )

    it.each([
      { input: REQUEST, notes: FILE_NOTES, writerArgs: ['--writerName', 'X'], writer: 'X', fileReads: [[REQUEST], [PLAN]], stdinReads: 0 },
      { input: '-', notes: STDIN_NOTES, writerArgs: [], writer: TOOL_NAME, fileReads: [[PLAN]], stdinReads: 1 },
      { input: notesRequestOf(INLINE_NOTES), notes: INLINE_NOTES, writerArgs: [], writer: TOOL_NAME, fileReads: [[PLAN]], stdinReads: 0 },
    ])('writes the notes from $input',
      /** @purity non-pure */
      async ({ input, notes, writerArgs, writer, fileReads, stdinReads }) => {
        const cli = fixture()
        expect(await cli.run(['applyCommands', PLAN, '--request', input, ...writerArgs])).toBe(0)
        expect(JSON.parse(cli.stdout.join('\n'))).toMatchObject({ isAccepted: true })
        expect(cli.resolveFilePath.mock.calls).toEqual([[PLAN]])
        expect(cli.readFile.mock.calls).toEqual(fileReads)
        expect(cli.readStdin).toHaveBeenCalledTimes(stdinReads)
        expect(cli.writes).toEqual([PLAN])
        const document = decodedScheduleOf(cli.files.get(PLAN))
        expect(document.scheduleData.tasks?.find((task) => task.uid === TASK_UID)?.notes).toBe(notes)
        expect(document.documentStamp?.lastEditedBy).toEqual({ type: 'agent', name: writer })
        expect(document.documentStamp?.documentUpdatedAt).toBe('2028-09-19T10:00:00Z')
      },
    )

    it('IMPS-2263: refuses applyCommands without --request as a usage error before reading',
      /** @purity non-pure */
      async () => {
        const cli = fixture()
        expect(await cli.run(['applyCommands', PLAN])).toBe(2)
        expect(JSON.parse(cli.stdout.join('\n'))).toMatchObject({
          isAccepted: false, refusal: { refusedBy: 'relay', member: 'applyCommands', reason: 'malformedRequest' },
        })
        expect(cli.readFile).not.toHaveBeenCalled()
        expect(cli.writes).toEqual([])
      },
    )

    it.each([
      ['applyFixProposals', PLAN, '--expectedStamp', JSON.stringify(SAMPLE_DOCUMENT.documentStamp)],
    ])('IMPS-2263: refuses missing edit arguments before reading for %s',
      /** @purity non-pure */
      async (...args: string[]) => {
        const cli = fixture()
        expect(await cli.run(args)).toBe(2)
        expect(JSON.parse(cli.stdout.join('\n'))).toMatchObject({
          isAccepted: false, refusal: { refusedBy: 'relay', member: args[0], reason: 'malformedRequest' },
        })
        expect(cli.stderr.join('\n')).toContain('--fixProposalKeys')
        expect(cli.readFile).not.toHaveBeenCalled()
        expect(cli.writes).toEqual([])
      },
    )

    it.each([
      { label: 'two spaces, CRLF, final line end', bom: '', indent: '  ', lineEnd: '\r\n', finalLineEnd: '\r\n' },
      { label: 'a tab, LF, no final line end', bom: '', indent: '\t', lineEnd: '\n', finalLineEnd: '' },
      { label: 'twelve spaces and a byte order mark', bom: '\uFEFF', indent: ' '.repeat(12), lineEnd: '\n', finalLineEnd: '\n' },
    ])('writes back in the layout of the file ($label) so that only the changed lines differ, in place',
      /** @purity non-pure */
      async ({ bom, indent, lineEnd, finalLineEnd }) => {
        const schedule = bom + savedLayoutOf(indent, lineEnd) + finalLineEnd
        const cli = fixture({ schedule, request: notesRequestOf(FILE_NOTES, stampOf(decodedScheduleOf(schedule))) })
        const original = cli.files.get(PLAN) ?? ''
        expect(await cli.run(APPLY)).toBe(0)
        const written = cli.files.get(PLAN) ?? ''
        expect(written.startsWith(bom + '{' + lineEnd)).toBe(true)
        expect(written.endsWith('}' + finalLineEnd)).toBe(true)
        const before = original.split(lineEnd)
        const after = written.split(lineEnd)
        // Why: the file already holds notes and a save time, so no line is added and a moved row or key shows at its index.
        expect(after).toHaveLength(before.length)
        const changed = after.flatMap((line, index) => line === before[index] ? [] : [line.trim().split('"')[1]])
        expect(changed.sort()).toEqual(['documentUpdatedAt', 'fileSavedAt', 'name', 'notes', 'scheduleDataUpdatedAt'])
      },
    )

    // Spec: FR-101
    it('stamps the save time as fileSavedAt on a write, in the file and the answer, and keeps it on a dry run',
      /** @purity non-pure */
      async () => {
        const schedule = savedLayoutOf(' ', '\n')
        const request = notesRequestOf(FILE_NOTES, stampOf(decodedScheduleOf(schedule)))
        const cli = fixture({ schedule, request })
        expect(await cli.run(APPLY)).toBe(0)
        expect(decodedScheduleOf(cli.files.get(PLAN)).documentStamp?.fileSavedAt).toBe('2028-09-19T10:00:00Z')
        expect(JSON.parse(cli.stdout.join('\n')).stamp.fileSavedAt).toBe('2028-09-19T10:00:00Z')
        const dry = fixture({ schedule, request })
        expect(await dry.run([...APPLY, '--dryRun'])).toBe(0)
        expect(JSON.parse(dry.stdout.join('\n')).outcome.stamp.fileSavedAt).toBe(EARLIER_SAVED_AT)
        expect(dry.files.get(PLAN)).toBe(schedule)
      },
    )

    // Spec: RS-52
    // Spec: IMPS-468, FR-012
    // Why: CR-949 took percentComplete out of GRS JSON, so opening a current file changes nothing and tells no RS-52.
    it('opens a current file with no change and no RS-52, and lists in a dry run only the commands\' changes',
      /** @purity non-pure */
      async () => {
        const cli = fixture()
        expect(await cli.run([...APPLY, '--dryRun'])).toBe(0)
        const answer = JSON.parse(cli.stdout.join('\n'))
        expect(answer.changedTasksOnOpen).toEqual([])
        expect(answer.changedTasks).toEqual([{ taskUid: TASK_UID, field: 'notes', after: FILE_NOTES }])
        expect(cli.stderr).toEqual([])
      },
    )

    it('keeps the conversion of an older file apart from the commands\' changes in a dry run',
      /** @purity non-pure */
      async () => {
        const cli = fixture({ schedule: oldSchedule() })
        expect(await cli.run([...APPLY, '--dryRun'])).toBe(0)
        const answer = JSON.parse(cli.stdout.join('\n'))
        expect(answer.changedTasks).toEqual([{ taskUid: TASK_UID, field: 'notes', after: FILE_NOTES }])
        expect(answer.changedTasksOnOpen).toContainEqual(expect.objectContaining({ taskUid: TASK_UID, field: 'grs' }))
      },
    )

    // Why: the conversion of an older file stands in for the retired percentComplete recount as the change of opening.
    it('chains the two lists when opening and the commands change the same field of one task',
      /** @purity non-pure */
      async () => {
        const request = JSON.stringify({ commands: [{ type: 'editTask', taskUid: TASK_UID, set: { grs: { startSlopeElapsedMinutes: MINUTES_PER_DAY } } }] })
        const cli = fixture({ schedule: oldSchedule(), request })
        expect(await cli.run([...APPLY, '--dryRun'])).toBe(0)
        const answer = JSON.parse(cli.stdout.join('\n'))
        const grsOf = (changes: readonly { taskUid?: number; field?: string }[]) =>
          changes.find((change) => change.taskUid === TASK_UID && change.field === 'grs') as { before: unknown; after: unknown } | undefined
        const opened = grsOf(answer.changedTasksOnOpen)
        const commanded = grsOf(answer.changedTasks)
        expect(opened, 'premise: opening the older file converted the grs of the task').toBeDefined()
        expect(commanded?.before).toEqual(opened?.after)
        expect(commanded?.after).not.toEqual(commanded?.before)
      },
    )

    it('lists a deleted task and its dependency apart from the field changes in a dry run',
      /** @purity non-pure */
      async () => {
        const cli = fixture({ request: JSON.stringify({ commands: [{ type: 'deleteTask', taskUid: LEAF_TASK_UID }] }) })
        expect(await cli.run([...APPLY, '--dryRun'])).toBe(0)
        const answer = JSON.parse(cli.stdout.join('\n'))
        expect(answer.deletedTasks).toEqual([{ taskUid: LEAF_TASK_UID, taskName: LEAF_TASK_NAME }])
        expect(answer.addedTasks).toEqual([])
        expect(answer.deletedDependencies).toEqual([{ predecessorUid: LEAF_TASK_PREDECESSOR_UID, successorUid: LEAF_TASK_UID, type: 1 }])
        expect(answer.changedTasks).not.toContainEqual(expect.objectContaining({ taskUid: LEAF_TASK_UID }))
        expect(answer.changedTasks).not.toContainEqual(expect.objectContaining({ field: 'predecessorLinks' }))
        expect(cli.files.get(PLAN)).toBe(SAMPLE)
      },
    )

    it('writes a valid file that started without a stamp',
      /** @purity non-pure */
      async () => {
        const { documentStamp: _stamp, ...unstamped } = SAMPLE_DOCUMENT
        const cli = fixture({
          schedule: JSON.stringify(unstamped),
          request: notesRequestOf(FILE_NOTES, stampOf(unstamped)),
        })
        expect(await cli.run(APPLY)).toBe(0)
        expect(decodedScheduleOf(cli.files.get(PLAN)).documentStamp?.lastEditedBy).toEqual({ type: 'agent', name: TOOL_NAME })
      },
    )

    it.each([
      { label: 'unknown set field', command: { ...editNotesCommand(), set: { unknownField: 'x' } } },
      { label: 'missing task', command: editNotesCommand(FILE_NOTES, UNKNOWN_TASK_UID) },
    ])('prints the refusal for $label without writing',
      /** @purity non-pure */
      async ({ command }) => {
        const cli = fixture({ request: JSON.stringify({ expectedStamp: stampOf(SAMPLE_DOCUMENT), commands: [command] }) })
        expect(await cli.run(APPLY)).toBe(1)
        expect(JSON.parse(cli.stdout.join('\n'))).toMatchObject({ isAccepted: false })
        expect(cli.files.get(PLAN)).toBe(SAMPLE)
        expect(cli.writes).toEqual([])
      },
    )

    it('prints the stale stamp refusal and leaves the file alone',
      /** @purity non-pure */
      async () => {
        const expectedStamp = { ...SAMPLE_DOCUMENT.documentStamp, documentUpdatedAt: '2000-01-01T00:00:00Z' }
        const cli = fixture({ request: JSON.stringify({ expectedStamp, commands: [editNotesCommand()] }) })
        expect(await cli.run(APPLY)).toBe(1)
        expect(JSON.parse(cli.stdout.join('\n'))).toMatchObject({
          isAccepted: false, refusal: { reason: 'staleStamp' },
        })
        expect(cli.files.get(PLAN)).toBe(SAMPLE)
        expect(cli.writes).toEqual([])
      },
    )

    it('requires a caller stamp for a write and returns the stamp for a dry run',
      /** @purity non-pure */
      async () => {
        const request = { commands: [editNotesCommand()] }
        const refused = fixture({ request: JSON.stringify(request) })
        expect(await refused.run(APPLY)).toBe(1)
        expect(JSON.parse(refused.stdout.join('\n'))).toMatchObject({
          isAccepted: false,
          refusal: { member: 'applyCommands', reason: 'malformedRequest' },
        })
        expect(refused.files.get(PLAN)).toBe(SAMPLE)
        expect(refused.files.has(bakOf(PLAN))).toBe(false)

        const dry = fixture({ request: JSON.stringify(request) })
        expect(await dry.run([...APPLY, '--dryRun'])).toBe(0)
        const { expectedStamp } = JSON.parse(dry.stdout.join('\n'))
        expect(expectedStamp).toEqual(SAMPLE_DOCUMENT.documentStamp)
        expect(dry.files.has(bakOf(PLAN))).toBe(false)

        const accepted = fixture({ request: JSON.stringify({ ...request, expectedStamp }) })
        expect(await accepted.run(APPLY)).toBe(0)
        expect(accepted.files.get(bakOf(PLAN))).toBe(SAMPLE)
      },
    )

    it('accepts an empty command batch without writing a stamp or a backup',
      /** @purity non-pure */
      async () => {
        const cli = fixture({ request: JSON.stringify({ commands: [], expectedStamp: stampOf(SAMPLE_DOCUMENT) }) })
        const before = new Map(cli.files)
        expect(await cli.run(APPLY)).toBe(0)
        expect(JSON.parse(cli.stdout.join('\n'))).toMatchObject({ isAccepted: true, changedParts: [] })
        expect(cli.files).toEqual(before)
        expect(cli.writes).toEqual([])
      },
    )

    it('returns a reusable file stamp after cancelling edits to an unstamped schedule',
      /** @purity non-pure */
      async () => {
        const { documentStamp: _stamp, ...unstamped } = SAMPLE_DOCUMENT
        const projectName = unstamped.scheduleData.project?.name
        if (projectName === undefined) throw new Error('the sample needs a project name')
        const cli = fixture({
          schedule: JSON.stringify(unstamped),
          request: JSON.stringify({
            expectedStamp: stampOf(unstamped),
            commands: [
              { type: 'editProject', set: { name: 'Revised project name' } },
              { type: 'editProject', set: { name: projectName } },
            ],
          }),
        })
        const before = new Map(cli.files)
        expect(await cli.run(APPLY)).toBe(0)
        const { stamp } = JSON.parse(cli.stdout.join('\n'))
        expect(stamp).toEqual(stampOf(unstamped))
        expect(cli.files).toEqual(before)
        expect(cli.writes).toEqual([])
        cli.files.set(REQUEST, notesRequestOf(FILE_NOTES, stamp))
        expect(await cli.run(APPLY)).toBe(0)
        expect(cli.writes).toEqual([PLAN])
      },
    )

    it('reports a changed project part in a dry run and in the write answer',
      /** @purity non-pure */
      async () => {
        const request = JSON.stringify({
          expectedStamp: stampOf(SAMPLE_DOCUMENT),
          commands: [{ type: 'editProject', set: { name: 'Revised project name' } }],
        })
        const dry = fixture({ request })
        const write = fixture({ request })
        expect(await dry.run([...APPLY, '--dryRun'])).toBe(0)
        expect(await write.run(APPLY)).toBe(0)
        expect(JSON.parse(dry.stdout.join('\n')).changedParts).toEqual(['scheduleData.project'])
        expect(JSON.parse(write.stdout.join('\n')).changedParts).toEqual(['scheduleData.project'])
        expect(dry.files.has(bakOf(PLAN))).toBe(false)
      },
    )

    it('reports a missing highestIssuedUid filled in during opening', async () => {
      const canonical = JSON.parse(jsonFromDocument(decodedScheduleOf(SAMPLE))) as Document
      const { highestIssuedUid: _issuedUid, ...scheduleData } = canonical.scheduleData
      const schedule = JSON.stringify({ ...canonical, scheduleData })
      const dry = fixture({ schedule })
      const write = fixture({ schedule })
      expect(await dry.run([...APPLY, '--dryRun'])).toBe(0)
      expect(await write.run(APPLY)).toBe(0)
      expect(JSON.parse(dry.stdout.join('\n')).changedParts).toEqual(['scheduleData.highestIssuedUid'])
      expect(JSON.parse(write.stdout.join('\n')).changedParts).toEqual(['scheduleData.highestIssuedUid'])
      expect(dry.files.get(PLAN)).toBe(schedule)
      expect(JSON.parse(write.files.get(PLAN)!).scheduleData.highestIssuedUid).toBeGreaterThan(0)
    })

    it('reports a project alias converted during opening even for a notes-only edit', async () => {
      const legacy = JSON.parse(oldSchedule()) as Document
      const project = {
        ...legacy.scheduleData.project,
        grs: {
          passthrough: {
            ExtendedAttributes: {
              ExtendedAttribute: { FieldID: '188743767', Alias: 'startSlopeCalendarDays' },
            },
          },
        },
      }
      const cli = fixture({ schedule: JSON.stringify({ ...legacy, scheduleData: { ...legacy.scheduleData, project } }) })
      expect(await cli.run(APPLY)).toBe(0)
      expect(JSON.parse(cli.stdout.join('\n')).changedParts).toContain('scheduleData.project')
      expect(JSON.parse(cli.files.get(PLAN)!).scheduleData.project.grs.passthrough.ExtendedAttributes.ExtendedAttribute.Alias)
        .toBe('startSlopeElapsedMinutes')
    })

    it('drops the earlier writer build time from the saved schedule',
      /** @purity non-pure */
      async () => {
        const schedule = JSON.stringify({ ...SAMPLE_DOCUMENT, writerBuiltAt: EARLIER_SAVED_AT })
        const cli = fixture({ schedule })
        expect(await cli.run(APPLY)).toBe(0)
        expect(JSON.parse(cli.files.get(PLAN)!)).not.toHaveProperty('writerBuiltAt')
        expect(JSON.parse(cli.stdout.join('\n')).changedParts).toEqual([])
        expect(cli.files.get(bakOf(PLAN))).toBe(schedule)
      },
    )

    it('IMPS-2254: deletes the old dated backups once after a published write',
      /** @purity non-pure */
      async () => {
        const cli = fixture()
        expect(await cli.run(APPLY)).toBe(0)
        expect(cli.deleteOldAutoBackups).toHaveBeenCalledTimes(1)
        expect(cli.deleteOldAutoBackups.mock.calls[0]![0].path).toBe(PLAN)
        expect(cli.writes).toEqual([PLAN])
      },
    )

    it.each([
      { label: 'a dry run', args: [...APPLY, '--dryRun'], request: notesRequestOf(FILE_NOTES), exitCode: 0 },
      {
        label: 'a stale stamp refusal', args: APPLY, exitCode: 1,
        request: notesRequestOf(FILE_NOTES, { ...stampOf(SAMPLE_DOCUMENT), documentUpdatedAt: '2000-01-01T00:00:00Z' }),
      },
      {
        label: 'an unchanged edit', args: APPLY, exitCode: 0,
        request: JSON.stringify({ expectedStamp: stampOf(SAMPLE_DOCUMENT), commands: [] }),
      },
    ])('IMPS-2254: deletes no dated backup on $label',
      /** @purity non-pure */
      async ({ args, request, exitCode }) => {
        const cli = fixture({ request })
        expect(await cli.run(args)).toBe(exitCode)
        expect(cli.deleteOldAutoBackups).not.toHaveBeenCalled()
        expect(cli.writes).toEqual([])
      },
    )

    it.each([
      { label: 'deleted', cleanup: { deletedNames: DELETED_BACKUPS, undeletedNames: [] } },
      { label: 'could not delete', cleanup: { deletedNames: [], undeletedNames: [UNDELETED_BACKUP] } },
    ])('IMPS-2254: names on standard error the dated backups it $label and still succeeds',
      /** @purity non-pure */
      async ({ cleanup }) => {
        const cli = fixture()
        cli.deleteOldAutoBackups.mockReturnValue(cleanup)
        expect(await cli.run(APPLY)).toBe(0)
        expect(JSON.parse(cli.stdout.join('\n'))).toMatchObject({ isAccepted: true })
        for (const name of [...cleanup.deletedNames, ...cleanup.undeletedNames]) expect(cli.stderr.join('\n')).toContain(name)
        expect(cli.writes).toEqual([PLAN])
      },
    )

    it('refuses a concurrent edit during the write check',
      /** @purity non-pure */
      async () => {
        const changed = `${SAMPLE}\n`
        const cli = fixture({
          /** @purity non-pure */
          beforeCheck: (files) => { files.set(PLAN, changed) },
        })
        expect(await cli.run(APPLY)).toBe(1)
        expect(cli.stderr).toEqual(['refused: the file changed while editing'])
        expect(JSON.parse(cli.stdout.join('\n'))).toEqual({
          isAccepted: false,
          refusal: { refusedBy: 'relay', member: 'applyCommands', reason: 'fileChanged', message: 'the file changed while editing' },
        })
        expect(cli.files.has(bakOf(PLAN))).toBe(false)
        expect(cli.files.get(PLAN)).toBe(changed)
        expect(cli.writes).toEqual([])
      },
    )
  },
)

describe('delay diagnosis and fixes',
  /** @purity non-pure */
  () => {
    // Spec: AM-19
    it('reads the parent task finding and an issued proposal key',
      /** @purity non-pure */
      async () => {
        const cli = fixture({ schedule: delaySchedule() })
        expect(await cli.run(['readDelayDiagnosis', PLAN])).toBe(0)
        expect(JSON.parse(cli.stdout.join('\n'))).toMatchObject({
          isDiagnosed: true,
          findings: expect.arrayContaining([expect.objectContaining({
            taskUid: PARENT_UID, findingReason: 'parentPlanDatesDifferFromChildren',
          })]),
          fixProposals: expect.arrayContaining([expect.objectContaining({ key: expect.any(String) })]),
        })
        expect(cli.writes).toEqual([])
      },
    )

    // Spec: AM-32
    it.each([
      { label: 'the recommended fixes', usesRecommended: true, isDryRun: false },
      { label: 'a key read from the diagnosis', usesRecommended: false, isDryRun: false },
      { label: 'a key read from the diagnosis in a dry run', usesRecommended: false, isDryRun: true },
    ])('applies $label',
      /** @purity non-pure */
      async ({ usesRecommended, isDryRun }) => {
        const schedule = delaySchedule()
        const document = decodedScheduleOf(schedule)
        expect(document.scheduleData.tasks?.find((task) => task.uid === PARENT_UID)?.finish).toBe(PARENT_FINISH_BEFORE)
        const diagnosis = fixture({ schedule })
        expect(await diagnosis.run(['readDelayDiagnosis', PLAN, '--parts', 'fixProposals'])).toBe(0)
        const { fixProposals } = JSON.parse(diagnosis.stdout.join('\n')) as {
          fixProposals: { key: string }[]
        }
        const selectedKey = fixProposals[0]?.key
        if (selectedKey === undefined) throw new Error('missing proposal for the parent task')

        const cli = fixture({ schedule })
        expect(await cli.run([
          'applyFixProposals', PLAN, '--expectedStamp', JSON.stringify(document.documentStamp),
          '--fixProposalKeys', usesRecommended ? '[]' : selectedKey,
          ...(isDryRun ? ['--dryRun'] : []),
        ])).toBe(0)

        const answer: unknown = JSON.parse(cli.stdout.join('\n'))
        if (isDryRun) {
          expect(answer).toMatchObject({
            outcome: { isAccepted: true },
            changedTasks: expect.arrayContaining([{
              taskUid: PARENT_UID, field: 'finish', before: PARENT_FINISH_BEFORE, after: PARENT_FINISH_AFTER,
            }]),
          })
          expect(cli.files.get(PLAN)).toBe(schedule)
          expect(cli.writes).toEqual([])
        } else {
          expect(answer).toMatchObject({ isAccepted: true, isScheduleDataUpdated: true })
          expect(cli.writes).toEqual([PLAN])
          const saved = decodedScheduleOf(cli.files.get(PLAN))
          expect(saved.scheduleData.tasks?.find((task) => task.uid === PARENT_UID)?.finish).toBe(PARENT_FINISH_AFTER)
        }
      },
    )

    it('requires a caller stamp for a fix write and supplies a stamp for a fix dry run',
      /** @purity non-pure */
      async () => {
        const schedule = delaySchedule()
        const args = ['applyFixProposals', PLAN, '--fixProposalKeys', '[]']
        // Spec: IMPS-2240
        for (const held of [schedule, SAMPLE]) {
          const refused = fixture({ schedule: held })
          expect(await refused.run(args)).toBe(1)
          expect(JSON.parse(refused.stdout.join('\n'))).toMatchObject({
            isAccepted: false,
            refusal: { refusedBy: 'page', member: 'applyFixProposals', reason: 'malformedRequest' },
          })
          expect(refused.files.get(PLAN)).toBe(held)
          expect(refused.files.has(bakOf(PLAN))).toBe(false)
          expect(refused.writes).toEqual([])
        }

        const dry = fixture({ schedule })
        expect(await dry.run([...args, '--dryRun'])).toBe(0)
        expect(JSON.parse(dry.stdout.join('\n'))).toMatchObject({
          outcome: { isAccepted: true },
          expectedStamp: stampOf(decodedScheduleOf(schedule)),
          changedParts: expect.any(Array),
        })
        expect(dry.files.has(bakOf(PLAN))).toBe(false)
      },
    )
  },
)

describe('exports',
  /** @purity non-pure */
  () => {
    it('IMPS-2259, IMPS-2257: writes GRS JSON and requires permission to overwrite it',
      /** @purity non-pure */
      async () => {
        const cli = fixture()
        const fileName = 'out.json'
        const args = ['exportJson', PLAN, '--fileName', fileName]
        expect(await cli.run(args)).toBe(0)
        expect(JSON.parse(cli.stdout.join('\n'))).toEqual(savedFileOf(`${FAKE_FOLDER}/${fileName}`, cli.files.get(fileName)!))
        expect(decodedScheduleOf(cli.files.get(fileName)).grsJsonVersion).toBe(VERSION)

        cli.files.set(fileName, 'original export')
        cli.stdout.length = 0
        expect(await cli.run(args)).toBe(1)
        expect(JSON.parse(cli.stdout.join('\n'))).toMatchObject({
          isAccepted: false,
          refusal: {
            refusedBy: 'relay', member: 'exportJson', reason: 'fileExists',
            message: `${FAKE_FOLDER}/${fileName} already exists. Ask the person whether to replace the file, then call again with canOverwrite true; the old file is kept in the same folder with -auto-bak added to the name (for example plan-auto-bak.json).`,
            existingFilePath: `${FAKE_FOLDER}/${fileName}`,
          },
        })
        expect(cli.files.get(fileName)).toBe('original export')

        cli.stdout.length = 0
        expect(await cli.run([...args, '--canOverwrite'])).toBe(0)
        expect(JSON.parse(cli.stdout.join('\n'))).toEqual(savedFileOf(
          `${FAKE_FOLDER}/${fileName}`, cli.files.get(fileName)!, `${FAKE_FOLDER}/${bakOf(fileName)}`,
        ))
        expect(decodedScheduleOf(cli.files.get(fileName)).grsJsonVersion).toBe(VERSION)
        expect(cli.files.get(bakOf(fileName))).toBe('original export')
        expect(cli.files.get(PLAN)).toBe(SAMPLE)
      },
    )

    it.each([
      { args: ['exportMspdi', PLAN, '--fileName', PLAN, '--canOverwrite'], message: 'fileName must end in .xml' },
      { args: ['exportMspdi', PLAN, '--fileName', 'out.json'], message: 'fileName must end in .xml' },
      { args: ['exportJson', PLAN, '--fileName', 'out.xml'], message: 'fileName must end in .json' },
      { args: ['exportJson', PLAN, '--fileName', PLAN, '--canOverwrite'], message: 'fileName must not name the file being read' },
      { args: ['exportJson', PLAN, '--fileName', '../x.json'], message: 'fileName must not hold an empty part, "." or ".."' },
      { args: ['exportJson', PLAN, '--fileName', 'plan.json:stream.json'], message: expect.stringContaining('relative to the current directory') },
      { args: ['exportJson', PLAN, '--fileName', 'a\u0001b.json'], message: expect.any(String) },
      { args: ['exportJson', PLAN, '--fileName', 'a\u202Eb.json'], message: expect.any(String) },
      { args: ['exportJson', PLAN, '--fileName', 'reports/a:b.json'], message: expect.any(String) },
      { args: ['exportJson', PLAN, '--fileName', 'nul.json'], message: 'fileName must not name the device "nul.json"' },
      { args: ['exportJson', PLAN, '--fileName', ''], message: 'fileName must be a non-empty string' },
    ])('refuses export name $args.3 and preserves every file',
      /** @purity non-pure */
      async ({ args, message }) => {
        const cli = fixture()
        const before = new Map(cli.files)
        expect(await cli.run(args)).toBe(1)
        expect(JSON.parse(cli.stdout.join('\n'))).toEqual({
          isAccepted: false,
          refusal: { refusedBy: 'relay', member: args[0], reason: 'badFileName', message, fileName: args[3] },
        })
        expect(cli.writes).toEqual([])
        expect(cli.files).toEqual(before)
      },
    )

    it('IMPS-2255: accepts a full path as fileName',
      /** @purity non-pure */
      async () => {
        const cli = fixture()
        const fileName = '/reports/out.json'
        expect(await cli.run(['exportJson', PLAN, '--fileName', fileName])).toBe(0)
        expect(JSON.parse(cli.stdout.join('\n'))).toMatchObject({ isAccepted: true })
        expect(cli.writes).toEqual([fileName])
        expect(decodedScheduleOf(cli.files.get(fileName)).grsJsonVersion).toBe(VERSION)
      },
    )

    it.each([
      { platform: 'win32', fileName: '/reports/out.json' },
      { platform: 'win32', fileName: '\\reports\\out.json' },
      { platform: 'win32', fileName: '\\\\computer\\shared\\out.json' },
    ] as const)('IMPS-2255: on $platform takes the full path $fileName',
      /** @purity non-pure */
      ({ platform, fileName }) => {
        expect(saveNameProblemOf(fileName, '.json', platform)).toBeNull()
      },
    )

    const windowsOnlyNames = [
      '\\reports\\out.json',
      ['C:', 'plans', 'out.json'].join('\\'),
      ['c:', 'plans', 'out.json'].join('/'),
    ]

    it.each((['linux', 'darwin'] as const).flatMap((platform) => windowsOnlyNames.map((fileName) => ({ platform, fileName }))))(
      'IMPS-2255: on $platform refuses the name $fileName',
      /** @purity non-pure */
      ({ platform, fileName }) => {
        expect(saveNameProblemOf(fileName, '.json', platform)).toEqual(expect.any(String))
      },
    )

    it.skipIf(process.platform === 'win32').each(windowsOnlyNames)(
      'SCN-440 on a system other than Windows exportJson refuses %s with badFileName and makes no file',
      /** @purity non-pure */
      async (fileName) => {
        const cli = fixture()
        const before = new Map(cli.files)
        expect(await cli.run(['exportJson', PLAN, '--fileName', fileName])).toBe(1)
        expect(JSON.parse(cli.stdout.join('\n'))).toMatchObject({
          isAccepted: false,
          refusal: { member: 'exportJson', reason: 'badFileName', fileName },
        })
        expect(cli.writes).toEqual([])
        expect(cli.files).toEqual(before)
      },
    )

    it.each(['a\u200b.json', 'a\u2060.json', 'a\ufeff.json', 'a\u200bb/out.json', 'a\u2060b/out.json', 'a\ufeffb/out.json'])(
      'SCN-440 exportJson refuses the unseen character in %j with badFileName and makes no file',
      /** @purity non-pure */
      async (fileName) => {
        const cli = fixture()
        const before = new Map(cli.files)
        expect(await cli.run(['exportJson', PLAN, '--fileName', fileName])).toBe(1)
        expect(JSON.parse(cli.stdout.join('\n'))).toMatchObject({ isAccepted: false, refusal: { reason: 'badFileName', fileName } })
        expect(cli.writes).toEqual([])
        expect(cli.files).toEqual(before)
      },
    )

    it('SCN-440 exportJson refuses the full path of the current folder followed by /../ with badFileName',
      /** @purity non-pure */
      async () => {
        const cli = fixture()
        const before = new Map(cli.files)
        expect(await cli.run(['exportJson', PLAN, '--fileName', `${FAKE_FOLDER}/../${PLAN}`, '--canOverwrite'])).toBe(1)
        expect(JSON.parse(cli.stdout.join('\n'))).toMatchObject({ isAccepted: false, refusal: { reason: 'badFileName' } })
        expect(cli.writes).toEqual([])
        expect(cli.files).toEqual(before)
      },
    )

    it('IMPS-2259: writes MSPDI to the named file',
      /** @purity non-pure */
      async () => {
        const cli = fixture()
        const fileName = 'out.xml'
        expect(await cli.run(['exportMspdi', PLAN, '--fileName', fileName])).toBe(0)
        expect(JSON.parse(cli.stdout.join('\n'))).toEqual(savedFileOf(`${FAKE_FOLDER}/${fileName}`, cli.files.get(fileName)!))
        expect(cli.files.get(fileName)).toContain('<Project')
        expect(cli.writes).toEqual([fileName])
      },
    )
  },
)

describe('file versions and codec refusals',
  /** @purity non-pure */
  () => {
    it('converts an older file in memory and prints the converter note',
      /** @purity non-pure */
      async () => {
        const original = oldSchedule()
        const cli = fixture({ schedule: original })
        expect(await cli.run(['readSearchRows', PLAN, '--word', WORD])).toBe(0)
        expect(cli.stderr[0]).toMatch(new RegExp(`^converted 1\\.0\\.0 -> ${CONVERTED_VERSION.replaceAll('.', '\\.')}: `))
        expect((JSON.parse(cli.stdout.join('\n')) as SearchPage).taskRows.map((row) => row.taskUid)).toEqual([TASK_UID])
        expect(cli.files.get(PLAN)).toBe(original)
      },
    )

    it('reports the version upgrade for a write and a dry run',
      /** @purity non-pure */
      async () => {
        const schedule = oldSchedule()
        const upgrade = `GoodRelax Scheduler Command Line Interface saves ${PLAN} as GRS JSON ${VERSION}; a GRS that knows only GRS JSON 1.x cannot open the file.`
        const write = fixture({ schedule })
        const dry = fixture({ schedule })
        expect(await write.run(APPLY)).toBe(0)
        expect(await dry.run([...APPLY, '--dryRun'])).toBe(0)
        for (const cli of [write, dry]) {
          expect(JSON.parse(cli.stdout.join('\n')).grsJsonVersion).toEqual({ before: '1.0.0', after: VERSION })
        }
        expect(write.stderr.filter((line) => line.startsWith('GoodRelax Scheduler Command Line Interface saves'))).toEqual([upgrade])
        expect(dry.stderr).not.toContain(upgrade)
        expect(write.files.get(bakOf(PLAN))).toBe(schedule)
        expect(dry.files.has(bakOf(PLAN))).toBe(false)
        expect(decodedScheduleOf(write.files.get(PLAN)).grsJsonVersion).toBe(VERSION)
      },
    )

    it('IMPS-2244, IMPS-2253: tells a minor version rise without the major version warning and keeps no dated backup beside a recent one',
      /** @purity non-pure */
      async () => {
        const directory = mkdtempSync(join(tmpdir(), 'grs-'))
        try {
          const schedule = JSON.stringify({ ...SAMPLE_DOCUMENT, grsJsonVersion: OLDER_MINOR_VERSION })
          writeFileSync(join(directory, PLAN), schedule, 'utf8')
          writeFileSync(join(directory, RECENT_DATED_BACKUP), 'recent dated backup', 'utf8')
          const io = recordedNodeIo(directory, fakeClock())
          expect(await main(['applyCommands', PLAN, '--request', notesRequestOf(FILE_NOTES)], io)).toBe(0)
          expect(JSON.parse(io.writeStdout.mock.calls[0]![0]).grsJsonVersion)
            .toEqual({ before: OLDER_MINOR_VERSION, after: VERSION })
          expect(io.writeStderr.mock.calls).toEqual([[`GoodRelax Scheduler Command Line Interface saves ${PLAN} as GRS JSON ${VERSION}.`]])
          expect(io.readFile(bakOf(PLAN))).toBe(schedule)
          expect(readdirSync(directory).sort()).toEqual([PLAN, bakOf(PLAN), RECENT_DATED_BACKUP].sort())
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it('omits upgrade information for the newest version',
      /** @purity non-pure */
      async () => {
        for (const args of [APPLY, [...APPLY, '--dryRun']]) {
          const cli = fixture()
          expect(await cli.run(args)).toBe(0)
          expect(JSON.parse(cli.stdout.join('\n'))).not.toHaveProperty('grsJsonVersion')
          expect(cli.stderr).toEqual([])
        }
      },
    )

    it.each([
      ['invalid JSON', '{', 'openedFileUnreadable', 'is not JSON'],
      ['a newer major version', JSON.stringify({ ...SAMPLE_DOCUMENT, grsJsonVersion: '99.0.0' }),
        'grsJsonVersionTooNew', 'newer format'],
    ])('IMPS-2269, IMPS-2244: refuses %s',
      /** @purity non-pure */
      async (_label, schedule, reason, words) => {
        const cli = fixture({ schedule })
        expect(await cli.run(['readSearchRows', PLAN])).toBe(1)
        const answer = JSON.parse(cli.stdout.join('\n'))
        expect(answer).toMatchObject({ isAccepted: false, refusal: { refusedBy: 'page', member: 'readSearchRows', reason } })
        expect(answer.refusal).not.toHaveProperty('stamp')
        if (reason === 'grsJsonVersionTooNew') expect(answer.refusal.newestKnownGrsJsonVersion).toBe(VERSION)
        expect(cli.stderr[0]).toMatch(/^refused: /)
        expect(cli.stderr[0]).toContain(words)
        expect(cli.writes).toEqual([])
      },
    )
  },
)

/** @purity semi-pure-mutable */
function readScheduleFile(io: CliIo, givenName: string) {
  const path = io.resolveFilePath(givenName)
  return { path, givenName, snapshot: io.readScheduleSnapshot(path) }
}

// Trap: wait must move the time on, or a writer that waits for a free second never ends.
/** @purity non-pure */
function fakeClock() {
  let now = new Date(2026, 11, 30, 23, 51, 0).getTime()
  return {
    /** @purity semi-pure-mutable */
    readCurrentTime: () => new Date(now),
    /** @purity non-pure */
    wait: (milliseconds: number) => { now += milliseconds },
  }
}

/** @purity non-pure */
function recordedNodeIo(directory: string, clock?: ReturnType<typeof fakeClock>) {
  return { ...createNodeIo(directory, clock), writeStdout: vi.fn<CliIo['writeStdout']>(), writeStderr: vi.fn<CliIo['writeStderr']>() }
}

/** @purity non-pure */
async function blockRetainedBackupCleanup(run: () => Promise<void>): Promise<void> {
  const { unlinkSync: unlinkOnDisk } = await vi.importActual<typeof import('node:fs')>('node:fs')
  await vi.mocked(unlinkSync).withImplementation(
    /** @purity non-pure */
    (path) => {
      if (typeof path === 'string' && path.endsWith('-auto-bak.tmp')) throw new Error('backup cleanup failed')
      unlinkOnDisk(path)
    },
    run,
  )
}

/** @purity non-pure */
async function simulateInheritedStagedGroup(run: () => Promise<void>): Promise<void> {
  const { statSync: statOnDisk } = await vi.importActual<typeof import('node:fs')>('node:fs')
  await vi.mocked(statSync).withImplementation(
    /** @purity semi-pure-mutable */
    (...args) => {
      const [path] = args
      const entry = statOnDisk(...args)
      if (typeof path === 'string' && path.endsWith('.tmp') && typeof entry?.gid === 'number') {
        entry.gid += 1
      }
      return entry
    },
    run,
  )
}

/** @purity non-pure */
function keptDatedBackupIn(folder: string, pattern: RegExp = DATED_BACKUP_PATTERN): string {
  const names = readdirSync(folder).filter((name) => pattern.test(name))
  expect(names).toHaveLength(1)
  expect(readFileSync(join(folder, names[0]!), 'utf8')).toBe(SAMPLE)
  return names[0]!
}

describe('Node.js atomic writes',
  /** @purity non-pure */
  () => {
    it('replaces the target and cleans up temporary files after refusal or failure',
      /** @purity non-pure */
      () => {
        const directory = mkdtempSync(join(tmpdir(), 'grs-'))
        try {
          const path = join(directory, PLAN)
          const io = createNodeIo(directory)
          const original = Buffer.from([0x6f, 0x6c, 0x64, 0xff])
          writeFileSync(path, original)
          const opened = readScheduleFile(io, PLAN)
          // Spec: IMPS-2243, IMPS-2253
          const outcome = io.writeFileIfUnchanged(opened, 'new')
          expect(outcome).toEqual({ kind: 'published', autoBackupName: expect.stringMatching(DATED_BACKUP_PATTERN) })
          const datedName = (outcome as { readonly autoBackupName: string }).autoBackupName
          expect(readFileSync(join(directory, datedName))).toEqual(original)
          expect(io.readFile(path)).toBe('new')
          expect(io.writeFileIfUnchanged(opened, 'stale')).toEqual({ kind: 'fileChanged' })
          expect(readdirSync(directory).sort()).toEqual([PLAN, bakOf(PLAN), datedName].sort())
          expect(readFileSync(bakOf(path))).toEqual(original)
          expect(io.readFile(path)).toBe('new')
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it('refuses a read-only schedule, export, or export backup and preserves the bytes',
      /** @purity non-pure */
      async () => {
        const directory = mkdtempSync(join(tmpdir(), 'grs-'))
        const path = join(directory, PLAN)
        const exportName = 'out.json'
        const exportPath = join(directory, exportName)
        const backupPath = bakOf(exportPath)
        try {
          const io = recordedNodeIo(directory)
          writeFileSync(path, SAMPLE, 'utf8')
          writeFileSync(exportPath, 'old export', 'utf8')
          writeFileSync(backupPath, 'older export', 'utf8')
          chmodSync(path, READ_ONLY_MODE)
          chmodSync(exportPath, READ_ONLY_MODE)
          chmodSync(backupPath, READ_ONLY_MODE)
          expect(await main(['applyCommands', PLAN, '--request', notesRequestOf(FILE_NOTES)], io)).toBe(1)
          expect(io.writeStderr).toHaveBeenLastCalledWith(`refused: ${PLAN} is read-only`)
          const exportArgs = ['exportJson', PLAN, '--fileName', exportName, '--canOverwrite']
          expect(await main(exportArgs, io)).toBe(1)
          expect(io.writeStderr).toHaveBeenLastCalledWith(`refused: ${exportName} is read-only`)
          chmodSync(exportPath, WRITABLE_MODE)
          expect(await main(exportArgs, io)).toBe(1)
          expect(io.writeStderr).toHaveBeenLastCalledWith(`refused: ${bakOf(exportName)} is read-only`)
          expect(readFileSync(path, 'utf8')).toBe(SAMPLE)
          expect(readFileSync(exportPath, 'utf8')).toBe('old export')
          expect(readFileSync(backupPath, 'utf8')).toBe('older export')
          expect(readdirSync(directory).sort()).toEqual([PLAN, exportName, bakOf(exportName)].sort())
        } finally {
          for (const file of [path, exportPath, backupPath]) chmodSync(file, WRITABLE_MODE)
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it('recognizes mode bits without an access check and compares both owner and group',
      /** @purity non-pure */
      () => {
        expect(hasWriteModeBits(READ_ONLY_MODE)).toBe(false)
        expect(hasWriteModeBits(SHARED_MODE)).toBe(true)
        const original = { uid: 1000, gid: 1000 }
        const alternateId = 1001
        expect(isSameFileOwner(original, { ...original })).toBe(true)
        expect(isSameFileOwner(original, { ...original, uid: alternateId })).toBe(false)
        expect(isSameFileOwner(original, { ...original, gid: alternateId })).toBe(false)
      },
    )

    it('compares owner and group from bigint file entries',
      /** @purity non-pure */
      () => {
        const entry = statSync(tmpdir(), { bigint: true })
        const { uid, gid } = entry
        expect(isSameFileOwner(entry, { uid, gid })).toBe(true)
        expect(isSameFileOwner(entry, { uid: uid + 1n, gid })).toBe(false)
        expect(isSameFileOwner(entry, { uid, gid: gid + 1n })).toBe(false)
      },
    )

    it('refuses through the command line an export onto the schedule it reads, under the same name or another',
      /** @purity non-pure */
      async () => {
        const directory = mkdtempSync(join(tmpdir(), 'grs-'))
        const path = join(directory, 'plan.json')
        try {
          writeFileSync(path, SAMPLE, 'utf8')
          const io = recordedNodeIo(directory)
          expect(await main(['exportMspdi', 'plan.json', '--fileName', 'plan.json', '--canOverwrite'], io)).toBe(1)
          expect(await main(['exportJson', 'plan.json', '--fileName', 'plan.json', '--canOverwrite'], io)).toBe(1)
          expect(io.writeStdout.mock.calls.flat().join('\n')).not.toContain(directory)
          expect(readFileSync(path, 'utf8')).toBe(SAMPLE)
          expect(readdirSync(directory)).toEqual(['plan.json'])
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it.skipIf(process.platform === 'win32')('gives a new export the mode of a plain new file and keeps the mode of an export it replaces',
      /** @purity non-pure */
      () => {
        const directory = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
        try {
          writeFileSync(join(directory, PLAN), SAMPLE, 'utf8')
          writeFileSync(join(directory, 'plain.txt'), '', 'utf8')
          const plainMode = statSync(join(directory, 'plain.txt')).mode & PERMISSION_BITS
          const io = createNodeIo(directory)
          const file = readScheduleFile(io, PLAN)
          const exportPath = join(directory, 'out.json')
          expect(io.writeExport('out.json', 'first', false, file)).toEqual({ kind: 'published', path: exportPath, backupPath: null })
          expect(statSync(join(directory, 'out.json')).mode & PERMISSION_BITS).toBe(plainMode)
          chmodSync(join(directory, 'out.json'), SHARED_MODE)
          expect(io.writeExport('out.json', 'second', true, file))
            .toEqual({ kind: 'published', path: exportPath, backupPath: bakOf(exportPath) })
          expect(readFileSync(join(directory, 'out.json'), 'utf8')).toBe('second')
          expect(statSync(join(directory, 'out.json')).mode & PERMISSION_BITS).toBe(SHARED_MODE)
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it.skipIf(process.platform === 'win32')('keeps the permissions of the schedule it rewrites',
      /** @purity non-pure */
      () => {
        const directory = mkdtempSync(join(tmpdir(), 'grs-'))
        try {
          const path = join(directory, PLAN)
          writeFileSync(path, 'old', 'utf8')
          chmodSync(path, SHARED_MODE)
          const io = createNodeIo(directory)
          expect(io.writeFileIfUnchanged(readScheduleFile(io, PLAN), 'new'))
            .toEqual({ kind: 'published', autoBackupName: expect.stringMatching(DATED_BACKUP_PATTERN) })
          expect(statSync(path).mode & PERMISSION_BITS).toBe(SHARED_MODE)
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it.skipIf(process.platform === 'win32').each([false, true])(
      'corrects an inherited staged group or refuses the edit when chown is blocked (%s)',
      /** @purity non-pure */
      async (isChownBlocked) => {
        const directory = mkdtempSync(join(tmpdir(), 'grs-'))
        try {
          const path = join(directory, PLAN)
          writeFileSync(path, 'original schedule', 'utf8')
          writeFileSync(bakOf(path), 'previous backup', 'utf8')
          writeFileSync(join(directory, RECENT_DATED_BACKUP), 'recent dated backup', 'utf8')
          const io = createNodeIo(directory, fakeClock())
          const file = readScheduleFile(io, PLAN)
          const { uid, gid } = file.snapshot.owner
          const chown = vi.mocked(chownSync).mockClear()
          await simulateInheritedStagedGroup(
            /** @purity non-pure */
            async () => {
              chown.withImplementation(
                /** @purity non-pure */
                () => { if (isChownBlocked) throw new Error('chown failed') },
                /** @purity non-pure */
                () => {
                  if (isChownBlocked) {
                    expect(() => io.writeFileIfUnchanged(file, 'replacement')).toThrow(`cannot keep the owner of ${PLAN}`)
                  } else {
                    expect(io.writeFileIfUnchanged(file, 'replacement')).toEqual({ kind: 'published' })
                  }
                },
              )
            },
          )
          // Spec: IMPS-2243, IMPS-2247
          const stagedCall = [expect.stringMatching(/\.tmp$/), uid, gid]
          expect(chown.mock.calls).toEqual(isChownBlocked ? [stagedCall] : [stagedCall, stagedCall])
          expect(io.readFile(PLAN)).toBe(isChownBlocked ? 'original schedule' : 'replacement')
          expect(io.readFile(bakOf(PLAN))).toBe(isChownBlocked ? 'previous backup' : 'original schedule')
          expect(readdirSync(directory).sort()).toEqual([PLAN, bakOf(PLAN), RECENT_DATED_BACKUP].sort())
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it('publishes exports atomically, refuses an unapproved overwrite, and replaces an older backup',
      /** @purity non-pure */
      () => {
        const directory = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
        try {
          const fileName = 'out.json'
          const path = join(directory, fileName)
          const io = createNodeIo(directory)
          writeFileSync(join(directory, PLAN), SAMPLE, 'utf8')
          const source = readScheduleFile(io, PLAN)
          expect(io.writeExport(fileName, 'first', true, source)).toEqual({ kind: 'published', path, backupPath: null })
          expect(readdirSync(directory).sort()).toEqual([PLAN, fileName].sort())
          expect(io.writeExport(fileName, 'second', false, source)).toEqual({ kind: 'fileExists', path })
          expect(io.readFile(fileName)).toBe('first')
          writeFileSync(bakOf(path), 'older backup', 'utf8')
          expect(io.writeExport(fileName, 'second', true, source))
            .toEqual({ kind: 'published', path, backupPath: bakOf(path) })
          expect(io.readFile(fileName)).toBe('second')
          expect(io.readFile(bakOf(fileName))).toBe('first')
          expect(readdirSync(directory).sort()).toEqual([PLAN, fileName, bakOf(fileName)].sort())
          expect(io.writeExport('new.json', 'new', false, source))
            .toEqual({ kind: 'published', path: join(directory, 'new.json'), backupPath: null })
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it.skipIf(!canCreateFileSymlink())('refuses an export destination linked to its own backup',
      /** @purity non-pure */
      async () => {
        const directory = mkdtempSync(join(tmpdir(), 'grs-'))
        try {
          const fileName = 'out.json'
          const path = join(directory, fileName)
          const backupName = bakOf(fileName)
          writeFileSync(join(directory, PLAN), SAMPLE, 'utf8')
          writeFileSync(join(directory, backupName), 'original export', 'utf8')
          symlinkSync(backupName, path, 'file')
          const originalLink = readlinkSync(path)
          const io = recordedNodeIo(directory)
          expect(await main(['exportJson', PLAN, '--fileName', fileName, '--canOverwrite'], io)).toBe(1)
          expect(JSON.parse(io.writeStdout.mock.calls[0]![0])).toMatchObject({
            isAccepted: false, refusal: { reason: 'badFileName', fileName },
          })
          expect(readlinkSync(path)).toBe(originalLink)
          expect(io.readFile(fileName)).toBe('original export')
          expect(io.readFile(backupName)).toBe('original export')
          expect(io.readFile(PLAN)).toBe(SAMPLE)
          expect(readdirSync(directory).sort()).toEqual([PLAN, fileName, backupName].sort())
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it('checks export identity again after the final writable check',
      /** @purity non-pure */
      async () => {
        const { accessSync: accessOnDisk } = await vi.importActual<typeof import('node:fs')>('node:fs')
        const directory = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
        try {
          const fileName = 'out.json'
          const backupName = bakOf(fileName)
          const backupPath = join(directory, backupName)
          const linkPath = join(directory, 'source.json')
          const sourcePath = join(directory, 'plans', fileName)
          mkdirSync(join(directory, 'plans'))
          writeFileSync(sourcePath, SAMPLE, 'utf8')
          writeFileSync(join(directory, fileName), 'original export', 'utf8')
          writeFileSync(backupPath, 'previous backup', 'utf8')
          const linkName = linkToFile(linkPath, sourcePath)
          const io = recordedNodeIo(directory)
          await vi.mocked(accessSync).withImplementation(
            /** @purity non-pure */
            (path, mode) => {
              accessOnDisk(path, mode)
              if (path === backupPath) {
                unlinkSync(linkPath)
                linkToFile(linkPath, join(directory, fileName))
              }
            },
            /** @purity non-pure */
            async () => {
              expect(await main(['exportJson', linkName, '--fileName', fileName, '--canOverwrite'], io)).toBe(1)
            },
          )
          // Spec: IMPS-2256
          const answer = JSON.parse(io.writeStdout.mock.calls[0]![0])
          expect(answer).toMatchObject({ isAccepted: false, refusal: { reason: 'fileChanged' } })
          expect(answer.refusal).not.toHaveProperty('fileName')
          expect(io.readFile(linkName)).toBe('original export')
          expect(io.readFile(backupName)).toBe('previous backup')
          expect(io.readFile(sourcePath)).toBe(SAMPLE)
          expect(readdirSync(directory).sort()).toEqual(['plans', fileName, backupName, basename(linkPath)].sort())
          expect(readdirSync(join(directory, 'plans'))).toEqual([fileName])
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it('refuses an overwrite when the backup appears during the writable check', async () => {
      const { accessSync: accessOnDisk } = await vi.importActual<typeof import('node:fs')>('node:fs')
      const directory = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
      const fileName = 'out.json'
      const path = join(directory, fileName)
      const backupPath = bakOf(path)
      try {
        writeFileSync(join(directory, PLAN), SAMPLE, 'utf8')
        writeFileSync(path, 'original export', 'utf8')
        const io = recordedNodeIo(directory)
        await vi.mocked(accessSync).withImplementation((checkedPath, mode) => {
          accessOnDisk(checkedPath, mode)
          if (checkedPath === path) writeFileSync(backupPath, 'concurrent backup', { mode: READ_ONLY_MODE })
        }, async () => {
          expect(await main(['exportJson', PLAN, '--fileName', fileName, '--canOverwrite'], io)).toBe(1)
        })
        expect(io.writeStderr).toHaveBeenLastCalledWith(`refused: ${fileName}: export destination or backup changed during writable checks`)
        expect(io.readFile(fileName)).toBe('original export')
        expect(readFileSync(backupPath, 'utf8')).toBe('concurrent backup')
        expect(readdirSync(directory).sort()).toEqual([PLAN, fileName, bakOf(fileName)].sort())
      } finally {
        if (lstatSync(backupPath, { throwIfNoEntry: false }) !== undefined) chmodSync(backupPath, WRITABLE_MODE)
        rmSync(directory, { force: true, recursive: true })
      }
    })

    it('refuses an export through an intermediate link outside the current directory', async () => {
      const root = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
      try {
        const directory = join(root, 'working')
        const outside = join(root, 'outside')
        mkdirSync(directory)
        mkdirSync(outside)
        writeFileSync(join(directory, PLAN), SAMPLE, 'utf8')
        writeFileSync(join(outside, 'out.json'), 'outside contents', 'utf8')
        symlinkSync(outside, join(directory, 'reports'), 'junction')
        const fileName = 'reports/out.json'
        const io = recordedNodeIo(directory)
        expect(await main(['exportJson', PLAN, '--fileName', fileName, '--canOverwrite'], io)).toBe(1)
        expect(JSON.parse(io.writeStdout.mock.calls[0]![0])).toMatchObject({
          isAccepted: false, refusal: { reason: 'badFileName', fileName },
        })
        expect(readFileSync(join(outside, 'out.json'), 'utf8')).toBe('outside contents')
        expect(readdirSync(outside)).toEqual(['out.json'])
      } finally {
        rmSync(root, { force: true, recursive: true })
      }
    })

    it.skipIf(process.platform === 'win32')('preserves a literal backslash in a POSIX export name', async () => {
      const directory = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
      try {
        const fileName = 'reports\\out.json'
        const nested = join(directory, 'reports', 'out.json')
        mkdirSync(join(directory, 'reports'))
        writeFileSync(join(directory, PLAN), SAMPLE, 'utf8')
        writeFileSync(join(directory, fileName), 'original export', 'utf8')
        writeFileSync(nested, 'nested export', 'utf8')
        const io = recordedNodeIo(directory)
        expect(await main(['exportJson', PLAN, '--fileName', fileName, '--canOverwrite'], io)).toBe(0)
        expect(JSON.parse(io.writeStdout.mock.calls[0]![0])).toEqual(savedFileOf(
          join(directory, fileName), io.readFile(fileName), join(directory, bakOf(fileName)),
        ))
        expect(decodedScheduleOf(io.readFile(fileName)).grsJsonVersion).toBe(VERSION)
        expect(io.readFile(bakOf(fileName))).toBe('original export')
        expect(readFileSync(nested, 'utf8')).toBe('nested export')
      } finally {
        rmSync(directory, { force: true, recursive: true })
      }
    })

    it.each([false, true])('preserves the export result when staging cleanup fails and recovery is blocked = %s', async (isRecoveryBlocked) => {
      const fs = await vi.importActual<typeof import('node:fs')>('node:fs')
      const directory = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
      try {
        const fileName = 'out.json'
        const path = join(directory, fileName)
        writeFileSync(join(directory, PLAN), SAMPLE, 'utf8')
        if (isRecoveryBlocked) writeFileSync(path, 'original export', 'utf8')
        const io = recordedNodeIo(directory)
        await vi.mocked(renameSync).withImplementation((from, to) => {
          if (to === path) throw new Error('publication blocked')
          fs.renameSync(from, to)
        }, async () => {
          await vi.mocked(unlinkSync).withImplementation((name) => {
            if (String(name).endsWith('.tmp')) throw new Error('staging cleanup blocked')
            if (name === bakOf(path)) throw new Error('new backup removal blocked')
            fs.unlinkSync(name)
          }, async () => {
            expect(await main(['exportJson', PLAN, '--fileName', fileName, '--canOverwrite'], io)).toBe(isRecoveryBlocked ? 1 : 0)
          })
        })
        const stagedNames = readdirSync(directory).filter((name) => name.endsWith('.tmp'))
        // Why: a replacement stages the new export and the own copy of the replaced one; a new export stages one file.
        expect(stagedNames).toHaveLength(isRecoveryBlocked ? 2 : 1)
        if (isRecoveryBlocked) {
          // Spec: IMPS-2258, IMPS-2269
          expect(JSON.parse(io.writeStdout.mock.calls[0]![0])).toEqual(writeRefusalOf('exportJson', directory))
          const said = io.writeStderr.mock.calls.at(-1)![0]
          expect(said.startsWith(
            `refused: publication blocked. Backup recovery failed. Backup content remains at ${bakOf(fileName)}. Cleanup failed. Files remain at `,
          ), said).toBe(true)
          for (const name of stagedNames) expect(said).toContain(name)
          expect(io.readFile(bakOf(fileName))).toBe('original export')
          expect(io.readFile(fileName)).toBe('original export')
        } else {
          expect(JSON.parse(io.writeStdout.mock.calls[0]![0])).toEqual(savedFileOf(path, io.readFile(fileName)))
          expect(io.writeStderr).toHaveBeenLastCalledWith(`warning: ${stagedNames[0]} was left in place`)
          expect(decodedScheduleOf(io.readFile(fileName)).grsJsonVersion).toBe(VERSION)
        }
      } finally {
        rmSync(directory, { force: true, recursive: true })
      }
    })

    it('reports a committed export when its kept backup cannot be removed',
      /** @purity non-pure */
      async () => {
        const directory = mkdtempSync(join(tmpdir(), 'grs-'))
        try {
          const fileName = 'out.json'
          const backupName = bakOf(fileName)
          writeFileSync(join(directory, PLAN), SAMPLE, 'utf8')
          writeFileSync(join(directory, fileName), 'original export', 'utf8')
          writeFileSync(join(directory, backupName), 'previous backup', 'utf8')
          const io = recordedNodeIo(directory)
          await blockRetainedBackupCleanup(
            /** @purity non-pure */
            async () => {
              expect(await main(['exportJson', PLAN, '--fileName', fileName, '--canOverwrite'], io)).toBe(0)
            },
          )
          const keptNames = readdirSync(directory).filter((name) => name.endsWith('-auto-bak.tmp'))
          expect(keptNames).toHaveLength(1)
          const savedPath = io.resolveFilePath(fileName)
          expect(JSON.parse(io.writeStdout.mock.calls[0]![0]))
            .toEqual(savedFileOf(savedPath, io.readFile(fileName), bakOf(savedPath)))
          expect(io.writeStderr.mock.calls).toEqual([[`warning: ${keptNames[0]} was left in place`]])
          expect(decodedScheduleOf(io.readFile(fileName)).grsJsonVersion).toBe(VERSION)
          expect(io.readFile(backupName)).toBe('original export')
          expect(io.readFile(keptNames[0]!)).toBe('previous backup')
          expect(io.readFile(PLAN)).toBe(SAMPLE)
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it('IMPS-2257: leaves an export destination directory and its contents in place after a refused publish',
      /** @purity non-pure */
      () => {
        const directory = mkdtempSync(join(tmpdir(), 'grs-'))
        try {
          const path = join(directory, 'out.json')
          mkdirSync(path)
          writeFileSync(join(path, 'keep'), 'directory contents', 'utf8')
          const io = createNodeIo(directory)
          writeFileSync(join(directory, PLAN), SAMPLE, 'utf8')
          const source = readScheduleFile(io, PLAN)
          // Spec: IMPS-2257
          expect(io.writeExport('out.json', 'replacement', true, source)).toEqual({ kind: 'destinationNotFile' })
          expect(io.readFile(join(path, 'keep'))).toBe('directory contents')
          expect(readdirSync(directory).sort()).toEqual([PLAN, 'out.json'].sort())
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it.each([{ isRestoreBlocked: false }, { isRestoreBlocked: true }])('cleans up after a backed-up export fails, with rollback blocked = $isRestoreBlocked',
      /** @purity non-pure */
      async ({ isRestoreBlocked }) => {
        const { renameSync: renameOnDisk, unlinkSync: unlinkOnDisk } = await vi.importActual<typeof import('node:fs')>('node:fs')
        const directory = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
        try {
          const path = join(directory, 'out.json')
          const backupPath = bakOf(path)
          const blockedPath = join(directory, 'blocked')
          mkdirSync(blockedPath)
          writeFileSync(path, 'original export', 'utf8')
          writeFileSync(join(directory, PLAN), SAMPLE, 'utf8')
          if (!isRestoreBlocked) writeFileSync(backupPath, 'older export', 'utf8')
          const io = createNodeIo(directory)
          const source = readScheduleFile(io, PLAN)
          vi.mocked(renameSync).withImplementation(
            /** @purity non-pure */
            (from, to) => renameOnDisk(from, to === path ? blockedPath : to),
            /** @purity non-pure */
            () => {
              vi.mocked(unlinkSync).withImplementation(
                /** @purity non-pure */
                (name) => {
                  if (isRestoreBlocked && name === backupPath) throw new Error('new backup removal blocked')
                  unlinkOnDisk(name)
                },
                /** @purity non-pure */
                () => {
                  if (isRestoreBlocked) {
                    expect(() => io.writeExport('out.json', 'replacement', true, source)).toThrow(/remains at out-auto-bak\.json/)
                  } else {
                    expect(() => io.writeExport('out.json', 'replacement', true, source)).toThrow()
                  }
                },
              )
            },
          )
          // Spec: IMPS-2250, IMPS-2258
          expect(io.readFile(path)).toBe('original export')
          expect(io.readFile('out-auto-bak.json')).toBe(isRestoreBlocked ? 'original export' : 'older export')
          expect(readdirSync(directory).sort()).toEqual([PLAN, 'blocked', 'out.json', 'out-auto-bak.json'].sort())
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it.each([
      { sourceName: PLAN, exportName: 'alias.xml', isHardLink: true },
      { sourceName: 'out-auto-bak.xml', exportName: 'out.xml', isHardLink: false },
    ])('refuses a source alias when publishing $exportName',
      /** @purity non-pure */
      async ({ sourceName, exportName, isHardLink }) => {
        const directory = mkdtempSync(join(tmpdir(), 'grs-'))
        try {
          const sourcePath = join(directory, sourceName)
          const exportPath = join(directory, exportName)
          writeFileSync(sourcePath, SAMPLE, 'utf8')
          if (isHardLink) linkSync(sourcePath, exportPath)
          else writeFileSync(exportPath, 'original export', 'utf8')

          const io = recordedNodeIo(directory)
          expect(await main(['exportMspdi', sourceName, '--fileName', exportName, '--canOverwrite'], io)).toBe(1)
          expect(JSON.parse(io.writeStdout.mock.calls[0]![0])).toMatchObject({
            isAccepted: false,
            refusal: { refusedBy: 'relay', member: 'exportMspdi', reason: 'badFileName', fileName: exportName },
          })
          expect(readFileSync(sourcePath, 'utf8')).toBe(SAMPLE)
          expect(readFileSync(exportPath, 'utf8')).toBe(isHardLink ? SAMPLE : 'original export')
          if (isHardLink) expect(statSync(sourcePath, { bigint: true }).ino).toBe(statSync(exportPath, { bigint: true }).ino)
          expect(readdirSync(directory).sort()).toEqual([sourceName, exportName].sort())
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it('refuses export publication after the source identity changes with identical bytes',
      /** @purity non-pure */
      async () => {
        const directory = mkdtempSync(join(tmpdir(), 'grs-'))
        try {
          const path = join(directory, PLAN)
          const replacementPath = join(directory, 'replacement.json')
          writeFileSync(path, SAMPLE, 'utf8')
          writeFileSync(replacementPath, SAMPLE, 'utf8')
          const io = recordedNodeIo(directory)
          expect(await main(['exportJson', PLAN, '--fileName', 'out.json', '--canOverwrite'], {
            ...io,
            /** @purity non-pure */
            readScheduleSnapshot(schedulePath) {
              const snapshot = io.readScheduleSnapshot(schedulePath)
              renameSync(replacementPath, path)
              return snapshot
            },
          })).toBe(1)
          // Spec: IMPS-2256
          const answer = JSON.parse(io.writeStdout.mock.calls[0]![0])
          expect(answer).toMatchObject({
            isAccepted: false, refusal: { refusedBy: 'relay', member: 'exportJson', reason: 'fileChanged' },
          })
          expect(answer.refusal).not.toHaveProperty('fileName')
          expect(readFileSync(path, 'utf8')).toBe(SAMPLE)
          expect(readdirSync(directory)).toEqual([PLAN])
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it('IMPS-2256: refuses as fileChanged an export whose source bytes changed after opening',
      /** @purity non-pure */
      async () => {
        const directory = mkdtempSync(join(tmpdir(), 'grs-'))
        try {
          const path = join(directory, PLAN)
          const changed = `${SAMPLE}\n`
          writeFileSync(path, SAMPLE, 'utf8')
          const io = recordedNodeIo(directory)
          expect(await main(['exportJson', PLAN, '--fileName', 'out.json'], {
            ...io,
            /** @purity non-pure */
            readScheduleSnapshot(schedulePath) {
              const snapshot = io.readScheduleSnapshot(schedulePath)
              writeFileSync(path, changed, 'utf8')
              return snapshot
            },
          })).toBe(1)
          const answer = JSON.parse(io.writeStdout.mock.calls[0]![0])
          expect(answer).toMatchObject({ isAccepted: false, refusal: { reason: 'fileChanged' } })
          expect(answer.refusal).not.toHaveProperty('fileName')
          expect(readFileSync(path, 'utf8')).toBe(changed)
          expect(readdirSync(directory)).toEqual([PLAN])
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it('reports a missing schedule by the name passed on the command line',
      /** @purity non-pure */
      async () => {
        const directory = mkdtempSync(join(tmpdir(), 'grs-'))
        try {
          const io = recordedNodeIo(directory)
          expect(await main(['readStamp', 'nofile.json'], io)).toBe(1)
          expect(io.writeStderr.mock.calls).toEqual([['refused: GoodRelax Scheduler Command Line Interface cannot read a schedule: nofile.json: no such file.']])
          // Spec: IMPS-2269
          expect(JSON.parse(io.writeStdout.mock.calls[0]![0])).toEqual({
            isAccepted: false,
            refusal: {
              refusedBy: 'page', member: 'readStamp', reason: 'openedFileUnreadable',
              message: 'GoodRelax Scheduler Command Line Interface cannot read a schedule: nofile.json: no such file.',
            },
          })
          expect(io.writeStdout.mock.calls[0]![0]).not.toContain(directory)
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it.each([false, true])('IMPS-2252, IMPS-2253: replaces the ordinary backup and keeps the dated copy when upgrading = %s', async (isUpgrade) => {
      const directory = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
      try {
        const path = join(directory, PLAN)
        const datedPath = join(directory, DATED_BACKUP)
        const original = isUpgrade ? oldSchedule() : SAMPLE
        writeFileSync(path, original, 'utf8')
        writeFileSync(bakOf(path), 'previous backup', 'utf8')
        const clock = fakeClock()
        const io = recordedNodeIo(directory, clock)
        expect(await main(['applyCommands', PLAN, '--request', notesRequestOf(FILE_NOTES)], io)).toBe(0)
        const firstSave = readFileSync(path, 'utf8')
        expect(readFileSync(bakOf(path), 'utf8')).toBe(original)
        expect(decodedScheduleOf(firstSave).grsJsonVersion).toBe(VERSION)
        expect(readFileSync(datedPath, 'utf8')).toBe(original)
        expect(io.writeStderr.mock.calls.flat().some((line) => line.includes(DATED_BACKUP))).toBe(true)

        clock.wait(MINUTE_MILLISECONDS)
        const secondRequest = notesRequestOf(INLINE_NOTES, stampOf(decodedScheduleOf(firstSave)))
        expect(await main(['applyCommands', PLAN, '--request', secondRequest], io)).toBe(0)
        expect(readFileSync(bakOf(path), 'utf8')).toBe(firstSave)
        expect(decodedScheduleOf(io.readFile(PLAN)).scheduleData.tasks?.find((task) => task.uid === TASK_UID)?.notes)
          .toBe(INLINE_NOTES)
        expect(readFileSync(datedPath, 'utf8')).toBe(original)
        expect(readdirSync(directory).sort()).toEqual([PLAN, bakOf(PLAN), DATED_BACKUP].sort())
      } finally {
        rmSync(directory, { force: true, recursive: true })
      }
    })

    it('IMPS-2252: keeps the dated backup after editing a schedule with a .v1 name',
      /** @purity non-pure */
      async () => {
        const directory = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
        try {
          const original = oldSchedule()
          const otherScheduleName = `${PLAN}.v1`
          writeFileSync(join(directory, PLAN), original, 'utf8')
          writeFileSync(join(directory, otherScheduleName), SAMPLE, 'utf8')
          const io = recordedNodeIo(directory, fakeClock())
          expect(await main(['applyCommands', PLAN, '--request', notesRequestOf(FILE_NOTES)], io)).toBe(0)
          expect(await main(['applyCommands', otherScheduleName, '--request', notesRequestOf(INLINE_NOTES)], io)).toBe(0)
          expect(io.readFile(bakOf(PLAN))).toBe(original)
          expect(io.readFile(DATED_BACKUP)).toBe(original)
          expect(io.readFile(bakOf(otherScheduleName))).toBe(SAMPLE)
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it('IMPS-2252: leaves an occupied dated name alone and writes the backup under the next free second', async () => {
      const directory = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
      try {
        const path = join(directory, PLAN)
        const original = oldSchedule()
        writeFileSync(path, original, 'utf8')
        writeFileSync(bakOf(path), 'ordinary backup', 'utf8')
        writeFileSync(join(directory, DATED_BACKUP), 'occupying file', 'utf8')
        mkdirSync(join(directory, NEXT_DATED_BACKUP))
        const io = recordedNodeIo(directory, fakeClock())
        expect(await main(['applyCommands', PLAN, '--request', notesRequestOf(FILE_NOTES)], io)).toBe(0)
        expect(decodedScheduleOf(io.readFile(PLAN)).grsJsonVersion).toBe(VERSION)
        expect(io.readFile(bakOf(PLAN))).toBe(original)
        expect(io.readFile(DATED_BACKUP)).toBe('occupying file')
        expect(readdirSync(join(directory, NEXT_DATED_BACKUP))).toEqual([])
        expect(io.readFile(FREE_DATED_BACKUP)).toBe(original)
        expect(io.writeStderr.mock.calls.flat().some((line) => line.includes(FREE_DATED_BACKUP))).toBe(true)
        expect(readdirSync(directory).sort())
          .toEqual([PLAN, bakOf(PLAN), DATED_BACKUP, NEXT_DATED_BACKUP, FREE_DATED_BACKUP].sort())
      } finally {
        rmSync(directory, { force: true, recursive: true })
      }
    })

    it('reports a committed upgrade when its kept backup cannot be removed',
      /** @purity non-pure */
      async () => {
        const directory = mkdtempSync(join(tmpdir(), 'grs-'))
        try {
          const schedule = oldSchedule()
          writeFileSync(join(directory, PLAN), schedule, 'utf8')
          writeFileSync(join(directory, bakOf(PLAN)), 'previous backup', 'utf8')
          const io = recordedNodeIo(directory, fakeClock())
          await blockRetainedBackupCleanup(
            /** @purity non-pure */
            async () => {
              expect(await main(['applyCommands', PLAN, '--request', notesRequestOf(FILE_NOTES)], io)).toBe(0)
            },
          )
          const keptNames = readdirSync(directory).filter((name) => name.endsWith('-auto-bak.tmp'))
          expect(keptNames).toHaveLength(1)
          const stdout = io.writeStdout.mock.calls.flat()
          expect(stdout).toHaveLength(1)
          expect(JSON.parse(stdout[0]!)).toMatchObject({
            isAccepted: true, grsJsonVersion: { before: '1.0.0', after: VERSION },
          })
          const stderr = io.writeStderr.mock.calls.flat()
          expect(stderr.filter((line) => /^(warning:|refused:|GoodRelax Scheduler Command Line Interface saves)/.test(line))).toEqual([
            `GoodRelax Scheduler Command Line Interface saves ${PLAN} as GRS JSON ${VERSION}; a GRS that knows only GRS JSON 1.x cannot open the file.`,
            `warning: ${keptNames[0]} was left in place`,
          ])
          expect(io.writeStderr.mock.invocationCallOrder[io.writeStderr.mock.calls.findIndex(([line]) => line.startsWith('GoodRelax Scheduler Command Line Interface saves'))])
            .toBeLessThan(io.writeStdout.mock.invocationCallOrder[0]!)
          expect(io.writeStderr.mock.invocationCallOrder.at(-1)).toBeGreaterThan(io.writeStdout.mock.invocationCallOrder[0]!)
          expect(decodedScheduleOf(io.readFile(PLAN)).grsJsonVersion).toBe(VERSION)
          expect(io.readFile(bakOf(PLAN))).toBe(schedule)
          expect(io.readFile(DATED_BACKUP)).toBe(schedule)
          expect(io.readFile(keptNames[0]!)).toBe('previous backup')
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it.each([false, true])('IMPS-2250: recovers the previous backup after failed upgrade publication with dated removal blocked = %s',
      /** @purity non-pure */
      async (isDatedRemovalBlocked) => {
        const fs = await vi.importActual<typeof import('node:fs')>('node:fs')
        const directory = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
        try {
          const path = join(directory, PLAN)
          const original = oldSchedule()
          const backupName = bakOf(PLAN)
          const datedPath = join(directory, DATED_BACKUP)
          writeFileSync(path, original, 'utf8')
          writeFileSync(join(directory, backupName), 'previous backup', 'utf8')
          const io = recordedNodeIo(directory, fakeClock())
          await vi.mocked(renameSync).withImplementation(
            /** @purity non-pure */
            (from, to) => {
              if (to === path) throw new Error('schedule publication blocked')
              fs.renameSync(from, to)
            },
            /** @purity non-pure */
            async () => {
              await vi.mocked(unlinkSync).withImplementation(
                /** @purity non-pure */
                (name) => {
                  if (isDatedRemovalBlocked && name === datedPath) throw new Error('dated removal blocked')
                  fs.unlinkSync(name)
                },
                /** @purity non-pure */
                async () => {
                  expect(await main(['applyCommands', PLAN, '--request', notesRequestOf(FILE_NOTES)], io)).toBe(1)
                },
              )
            },
          )
          expect(io.readFile(PLAN)).toBe(original)
          expect(io.readFile(backupName)).toBe('previous backup')
          expect(JSON.parse(io.writeStdout.mock.calls[0]![0])).toEqual(writeRefusalOf('applyCommands', directory))
          const retainedNames = [PLAN, backupName]
          if (isDatedRemovalBlocked) {
            retainedNames.push(DATED_BACKUP)
            expect(io.readFile(DATED_BACKUP)).toBe(original)
            expect(io.writeStderr.mock.calls.at(-1)![0]).toContain(DATED_BACKUP)
          } else {
            expect(io.writeStderr).toHaveBeenLastCalledWith('refused: schedule publication blocked')
          }
          expect(readdirSync(directory).sort()).toEqual(retainedNames.sort())
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it('refuses a schedule write when the backup cannot be published and masks resolved paths',
      /** @purity non-pure */
      async () => {
        const fs = await vi.importActual<typeof import('node:fs')>('node:fs')
        const directory = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
        try {
          const path = join(directory, PLAN)
          const backupPath = bakOf(path)
          writeFileSync(path, SAMPLE, 'utf8')
          const io = recordedNodeIo(directory)
          let linkedFrom = ''
          await vi.mocked(linkSync).withImplementation(
            /** @purity non-pure */
            (from, to) => {
              if (to === backupPath) {
                linkedFrom = String(from)
                throw new Error(`backup link failed from ${String(from)} to ${String(to)}`)
              }
              fs.linkSync(from, to)
            },
            /** @purity non-pure */
            async () => {
              await vi.mocked(openSync).withImplementation(
                /** @purity non-pure */
                (name, flags, mode) => {
                  if (name === backupPath && flags === 'wx') {
                    throw new Error(`backup create failed from ${linkedFrom} to ${String(name)}`)
                  }
                  return fs.openSync(name, flags, mode)
                },
                /** @purity non-pure */
                async () => {
                  expect(await main(['applyCommands', PLAN, '--request', notesRequestOf(FILE_NOTES)], io)).toBe(1)
                },
              )
            },
          )
          expect(io.writeStderr.mock.calls).toEqual([[`refused: backup create failed from ${PLAN} to ${bakOf(PLAN)}`]])
          // Spec: IMPS-2250, IMPS-2269
          expect(JSON.parse(io.writeStdout.mock.calls[0]![0])).toEqual(writeRefusalOf('applyCommands', realpathSync(directory)))
          expect(readFileSync(path, 'utf8')).toBe(SAMPLE)
          expect(readdirSync(directory)).toEqual([PLAN])
          expect(lstatSync(backupPath, { throwIfNoEntry: false })).toBeUndefined()
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    // Spec: IMPS-2252
    it.each([
      { code: 'EIO', isOccupied: false, hasLinks: true },
      { code: 'EIO', isOccupied: true, hasLinks: true },
      { code: 'EACCES', isOccupied: false, hasLinks: true },
      { code: 'EACCES', isOccupied: true, hasLinks: true },
      { code: 'ENOSPC', isOccupied: false, hasLinks: false },
      { code: 'ENOSPC', isOccupied: true, hasLinks: false },
    ])('IMPS-2252: a dated backup failing with $code (name occupied: $isOccupied, hard links: $hasLinks) is refused at once',
      /** @purity non-pure */
      async ({ code, isOccupied, hasLinks }) => {
        const fs = await vi.importActual<typeof import('node:fs')>('node:fs')
        const directory = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
        try {
          const path = join(directory, PLAN)
          const datedPath = join(directory, DATED_BACKUP)
          // Why: an older file is written with a dated backup whatever the age of the last one (IMPS-2253).
          const original = oldSchedule()
          writeFileSync(path, original, 'utf8')
          writeFileSync(bakOf(path), 'previous backup', 'utf8')
          if (isOccupied) writeFileSync(datedPath, 'occupying file', 'utf8')
          const before = readdirSync(directory).sort()
          const clock = fakeClock()
          const wait = vi.fn(clock.wait)
          const io = recordedNodeIo(directory, { ...clock, wait })
          const triedNames = new Set<string>()
          /** @purity pure */
          const isFailing = (name: unknown): boolean => typeof name === 'string' && DATED_BACKUP_PATTERN.test(basename(name))
            && !(isOccupied && name === datedPath)
          /** @purity non-pure */
          const fail = (failed: string, name: unknown): never => {
            triedNames.add(basename(String(name)))
            throw Object.assign(new Error(`${failed}: refused by the test`), { code: failed })
          }
          await vi.mocked(linkSync).withImplementation(
            /** @purity non-pure */
            (from, to) => {
              if (isFailing(to)) {
                if (hasLinks) fail(code, to)
                throw Object.assign(new Error('no hard links'), { code: 'EPERM' })
              }
              fs.linkSync(from, to)
            },
            /** @purity non-pure */
            async () => {
              await vi.mocked(openSync).withImplementation(
                /** @purity non-pure */
                (name, flags, mode) => {
                  if (isFailing(name) && flags === 'wx') fail(code, name)
                  return fs.openSync(name, flags, mode)
                },
                /** @purity non-pure */
                async () => {
                  expect(await main(['applyCommands', PLAN, '--request', notesRequestOf(FILE_NOTES)], io)).toBe(1)
                },
              )
            },
          )
          // Why: only an occupied name is waited past; the first name that fails otherwise is the last one tried.
          expect([...triedNames]).toEqual([isOccupied ? NEXT_DATED_BACKUP : DATED_BACKUP])
          if (!isOccupied) expect(wait).not.toHaveBeenCalled()
          expect(JSON.parse(io.writeStdout.mock.calls[0]![0])).toEqual(writeRefusalOf('applyCommands', directory))
          expect(readdirSync(directory).sort()).toEqual(before)
          expect(readFileSync(path, 'utf8')).toBe(original)
          expect(readFileSync(bakOf(path), 'utf8')).toBe('previous backup')
          if (isOccupied) expect(readFileSync(datedPath, 'utf8')).toBe('occupying file')
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    // Spec: IMPS-2250, IMPS-2252
    it('IMPS-2252: without hard links, an occupied dated name whose creation fails with EACCES is refused at once',
      /** @purity non-pure */
      async () => {
        const fs = await vi.importActual<typeof import('node:fs')>('node:fs')
        const directory = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
        try {
          const path = join(directory, PLAN)
          const datedPath = join(directory, DATED_BACKUP)
          // Why: an older file is written with a dated backup whatever the age of the last one (IMPS-2253).
          const original = oldSchedule()
          writeFileSync(path, original, 'utf8')
          writeFileSync(datedPath, 'occupying file', 'utf8')
          const before = readdirSync(directory).sort()
          const clock = fakeClock()
          const wait = vi.fn(clock.wait)
          const io = recordedNodeIo(directory, { ...clock, wait })
          let failures = 0
          await vi.mocked(linkSync).withImplementation(
            /** @purity non-pure */
            () => { throw Object.assign(new Error('no hard links'), { code: 'EPERM' }) },
            /** @purity non-pure */
            async () => {
              await vi.mocked(openSync).withImplementation(
                /** @purity non-pure */
                (name, flags, mode) => {
                  if (name === datedPath && flags === 'wx') {
                    failures += 1
                    throw Object.assign(new Error('EACCES: refused by the test'), { code: 'EACCES' })
                  }
                  return fs.openSync(name, flags, mode)
                },
                /** @purity non-pure */
                async () => {
                  expect(await main(['applyCommands', PLAN, '--request', notesRequestOf(FILE_NOTES)], io)).toBe(1)
                },
              )
            },
          )
          expect(failures, 'the chosen failure came').toBe(1)
          expect(wait).not.toHaveBeenCalled()
          expect(JSON.parse(io.writeStdout.mock.calls[0]![0])).toEqual(writeRefusalOf('applyCommands', directory))
          expect(readdirSync(directory).sort()).toEqual(before)
          expect(readFileSync(path, 'utf8')).toBe(original)
          expect(readFileSync(datedPath, 'utf8')).toBe('occupying file')
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    // Spec: IMPS-2250, IMPS-2258
    it.each([
      { call: 'an edit', reason: 'fileChanged' },
      { call: 'a new export', reason: 'fileExists' },
    ])('IMPS-2250: without hard links, $call replaces no file that another program put under the reserved name ($reason)',
      /** @purity non-pure */
      async ({ call, reason }) => {
        const fs = await vi.importActual<typeof import('node:fs')>('node:fs')
        const directory = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
        try {
          const isEdit = call === 'an edit'
          const reservedName = isEdit ? bakOf(PLAN) : 'out.json'
          const reservedPath = join(directory, reservedName)
          writeFileSync(join(directory, PLAN), SAMPLE, 'utf8')
          const io = recordedNodeIo(directory)
          const args = isEdit
            ? ['applyCommands', PLAN, '--request', notesRequestOf(FILE_NOTES)]
            : ['exportJson', PLAN, '--fileName', reservedName]
          let isReplaced = false
          await vi.mocked(linkSync).withImplementation(
            /** @purity non-pure */
            () => { throw Object.assign(new Error('no hard links'), { code: 'EPERM' }) },
            /** @purity non-pure */
            async () => {
              await vi.mocked(openSync).withImplementation(
                /** @purity non-pure */
                (name, flags, mode) => {
                  const descriptor = fs.openSync(name, flags, mode)
                  // Why: the descriptor stays on the reserved empty file, while its name now holds the other file.
                  if (!isReplaced && name === reservedPath && flags === 'wx') {
                    isReplaced = true
                    fs.unlinkSync(reservedPath)
                    fs.writeFileSync(reservedPath, 'made by another program')
                  }
                  return descriptor
                },
                /** @purity non-pure */
                async () => { expect(await main(args, io)).toBe(1) },
              )
            },
          )
          expect(isReplaced, 'the chosen moment came').toBe(true)
          expect(JSON.parse(io.writeStdout.mock.calls[0]![0])).toMatchObject({ isAccepted: false, refusal: { reason } })
          expect(readFileSync(reservedPath, 'utf8')).toBe('made by another program')
          expect(readFileSync(join(directory, PLAN), 'utf8')).toBe(SAMPLE)
          // Spec: IMPS-2250
          if (isEdit) {
            const dated = keptDatedBackupIn(directory)
            expect(io.writeStderr.mock.calls.flat().join('\n')).toContain(dated)
            expect(readdirSync(directory).sort()).toEqual([PLAN, reservedName, dated].sort())
          } else {
            expect(readdirSync(directory).sort()).toEqual([PLAN, reservedName].sort())
          }
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    // Spec: IMPS-2250, IMPS-2258
    it.each([
      { file: 'the plain backup of an edit', reservedName: bakOf(PLAN), isRemovalBlocked: false },
      { file: 'the dated backup of an edit', reservedName: DATED_BACKUP, isRemovalBlocked: false },
      { file: 'a new export', reservedName: 'out.json', isRemovalBlocked: false },
      { file: 'the plain backup of an edit', reservedName: bakOf(PLAN), isRemovalBlocked: true },
      { file: 'the dated backup of an edit', reservedName: DATED_BACKUP, isRemovalBlocked: true },
      { file: 'a new export', reservedName: 'out.json', isRemovalBlocked: true },
    ])('IMPS-2250: without hard links, a failed rename onto the reserved name of $file leaves no empty file untold (removal refused: $isRemovalBlocked)',
      /** @purity non-pure */
      async ({ file, reservedName, isRemovalBlocked }) => {
        const fs = await vi.importActual<typeof import('node:fs')>('node:fs')
        const directory = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
        try {
          const reservedPath = join(directory, reservedName)
          // Why: only an older file makes this edit write a dated backup (IMPS-2253).
          const original = reservedName === DATED_BACKUP ? oldSchedule() : SAMPLE
          writeFileSync(join(directory, PLAN), original, 'utf8')
          const io = recordedNodeIo(directory, fakeClock())
          const args = file === 'a new export'
            ? ['exportJson', PLAN, '--fileName', reservedName]
            : ['applyCommands', PLAN, '--request', notesRequestOf(FILE_NOTES)]
          let isReserved = false
          let hasFailed = false
          await vi.mocked(linkSync).withImplementation(
            /** @purity non-pure */
            () => { throw Object.assign(new Error('no hard links'), { code: 'EPERM' }) },
            /** @purity non-pure */
            async () => {
              await vi.mocked(openSync).withImplementation(
                /** @purity non-pure */
                (name, flags, mode) => {
                  const descriptor = fs.openSync(name, flags, mode)
                  if (name === reservedPath && flags === 'wx') isReserved = true
                  return descriptor
                },
                /** @purity non-pure */
                async () => {
                  await vi.mocked(renameSync).withImplementation(
                    /** @purity non-pure */
                    (from, to) => {
                      if (isReserved && to === reservedPath) {
                        hasFailed = true
                        throw Object.assign(new Error('EIO: refused by the test'), { code: 'EIO' })
                      }
                      fs.renameSync(from, to)
                    },
                    /** @purity non-pure */
                    async () => {
                      await vi.mocked(unlinkSync).withImplementation(
                        /** @purity non-pure */
                        (name) => {
                          if (isRemovalBlocked && name === reservedPath) {
                            throw Object.assign(new Error('EPERM: refused by the test'), { code: 'EPERM' })
                          }
                          fs.unlinkSync(name)
                        },
                        /** @purity non-pure */
                        async () => { expect(await main(args, io)).toBe(1) },
                      )
                    },
                  )
                },
              )
            },
          )
          expect(hasFailed, 'the chosen failure came').toBe(true)
          expect(JSON.parse(io.writeStdout.mock.calls[0]![0])).toMatchObject({
            isAccepted: false, refusal: { reason: 'saveFolderUnavailable' },
          })
          expect(readFileSync(join(directory, PLAN), 'utf8')).toBe(original)
          if (isRemovalBlocked) {
            expect(readdirSync(directory).sort()).toEqual([PLAN, reservedName].sort())
            expect(readFileSync(reservedPath, 'utf8')).toBe('')
            const told = io.writeStderr.mock.calls.flat().join('\n')
            expect(told).toContain(reservedName)
            expect(told).not.toContain(directory)
          } else {
            expect(readdirSync(directory)).toEqual([PLAN])
          }
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    // Spec: IMPS-2250, IMPS-2258
    it.each([
      { call: 'an edit', hasLinks: true },
      { call: 'an edit', hasLinks: false },
      { call: 'an export', hasLinks: true },
      { call: 'an export', hasLinks: false },
    ])('IMPS-2250: putting the previous plain backup back after $call failed (hard links: $hasLinks) replaces no file made meanwhile',
      /** @purity non-pure */
      async ({ call, hasLinks }) => {
        const fs = await vi.importActual<typeof import('node:fs')>('node:fs')
        const directory = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
        try {
          const isEdit = call === 'an edit'
          const targetName = isEdit ? PLAN : 'out.json'
          const target = join(directory, targetName)
          const backupPath = bakOf(target)
          writeFileSync(join(directory, PLAN), SAMPLE, 'utf8')
          if (!isEdit) writeFileSync(target, 'original export', 'utf8')
          writeFileSync(backupPath, 'previous backup', 'utf8')
          const original = readFileSync(target, 'utf8')
          const io = recordedNodeIo(directory)
          const args = isEdit
            ? ['applyCommands', PLAN, '--request', notesRequestOf(FILE_NOTES)]
            : ['exportJson', PLAN, '--fileName', targetName, '--canOverwrite']
          let hasFailed = false
          let isMade = false
          await vi.mocked(linkSync).withImplementation(
            /** @purity non-pure */
            (from, to) => {
              if (!hasLinks) throw Object.assign(new Error('no hard links'), { code: 'EPERM' })
              fs.linkSync(from, to)
            },
            /** @purity non-pure */
            async () => {
              await vi.mocked(renameSync).withImplementation(
                /** @purity non-pure */
                (from, to) => {
                  if (to === target) {
                    hasFailed = true
                    throw new Error('publication blocked')
                  }
                  fs.renameSync(from, to)
                },
                /** @purity non-pure */
                async () => {
                  await vi.mocked(unlinkSync).withImplementation(
                    /** @purity non-pure */
                    (name) => {
                      fs.unlinkSync(name)
                      if (hasFailed && !isMade && name === backupPath) {
                        isMade = true
                        fs.writeFileSync(backupPath, 'made by another program')
                      }
                    },
                    /** @purity non-pure */
                    async () => { expect(await main(args, io)).toBe(1) },
                  )
                },
              )
            },
          )
          expect(isMade, 'the chosen moment came').toBe(true)
          expect(readFileSync(backupPath, 'utf8')).toBe('made by another program')
          expect(readFileSync(target, 'utf8')).toBe(original)
          const kept = readdirSync(directory).filter((name) => readFileSync(join(directory, name), 'utf8') === 'previous backup')
          expect(kept).toHaveLength(1)
          expect(io.writeStderr.mock.calls.flat().join('\n')).toContain(kept[0])
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    // Spec: IMPS-2250, IMPS-2269
    it.each([
      { call: 'an edit', code: 'EBUSY', step: 'placing the new plain backup' },
      { call: 'an edit', code: 'EBUSY', step: 'moving the previous plain backup aside' },
      { call: 'an edit', code: 'EIO', step: 'placing the new plain backup' },
      { call: 'an edit', code: 'EIO', step: 'moving the previous plain backup aside' },
      { call: 'an export', code: 'EBUSY', step: 'placing the new plain backup' },
      { call: 'an export', code: 'EBUSY', step: 'moving the previous plain backup aside' },
      { call: 'an export', code: 'EIO', step: 'placing the new plain backup' },
      { call: 'an export', code: 'EIO', step: 'moving the previous plain backup aside' },
    ])('IMPS-2269: $code while $step in $call names <the plain backup> in the refusal',
      /** @purity non-pure */
      async ({ call, code, step }) => {
        const fs = await vi.importActual<typeof import('node:fs')>('node:fs')
        const directory = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
        try {
          const isEdit = call === 'an edit'
          const targetName = isEdit ? PLAN : 'out.json'
          const backupPath = join(directory, bakOf(targetName))
          const isMovingAside = step === 'moving the previous plain backup aside'
          writeFileSync(join(directory, PLAN), SAMPLE, 'utf8')
          if (!isEdit) writeFileSync(join(directory, targetName), 'original export', 'utf8')
          if (isMovingAside) writeFileSync(backupPath, 'previous backup', 'utf8')
          const before = readdirSync(directory).sort()
          const io = recordedNodeIo(directory)
          const args = isEdit
            ? ['applyCommands', PLAN, '--request', notesRequestOf(FILE_NOTES)]
            : ['exportJson', PLAN, '--fileName', targetName, '--canOverwrite']
          let failures = 0
          // Why: the shape of an OS error of Node.js, whose path is the source and dest the target of the step.
          /** @purity non-pure */
          const failOn = (from: unknown, to: unknown): void => {
            if ((isMovingAside ? from : to) !== backupPath || failures > 0) return
            failures += 1
            throw Object.assign(new Error(`${code}: refused by the test, rename '${String(from)}' -> '${String(to)}'`),
              { code, path: String(from), dest: String(to) })
          }
          await vi.mocked(linkSync).withImplementation(
            /** @purity non-pure */
            (from, to) => {
              failOn(from, to)
              fs.linkSync(from, to)
            },
            /** @purity non-pure */
            async () => {
              await vi.mocked(renameSync).withImplementation(
                /** @purity non-pure */
                (from, to) => {
                  failOn(from, to)
                  fs.renameSync(from, to)
                },
                /** @purity non-pure */
                async () => {
                  await vi.mocked(openSync).withImplementation(
                    /** @purity non-pure */
                    (name, flags, mode) => {
                      if (!isMovingAside && name === backupPath && flags === 'wx') {
                        throw Object.assign(new Error(`${code}: refused by the test, open '${name}'`), { code, path: name })
                      }
                      return fs.openSync(name, flags, mode)
                    },
                    /** @purity non-pure */
                    async () => { expect(await main(args, io)).toBe(1) },
                  )
                },
              )
            },
          )
          expect(failures, 'the chosen failure came').toBe(1)
          const { refusal } = JSON.parse(io.writeStdout.mock.calls[0]![0]) as { refusal: { reason: string; message: string } }
          expect(refusal.reason).toBe('saveFolderUnavailable')
          const said = io.writeStderr.mock.calls.flat().join('\n')
          for (const text of [refusal.message, said]) {
            if (code === 'EBUSY') expect(text).toContain(`${bakOf(targetName)}: in use by another program`)
            else expect(text).toContain(bakOf(targetName))
            expect(text).not.toContain(directory)
          }
          expect(readdirSync(directory).sort()).toEqual(before)
          if (isMovingAside) expect(readFileSync(backupPath, 'utf8')).toBe('previous backup')
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it('checks file content again after publishing the backup and restores the older backup on refusal',
      /** @purity non-pure */
      async () => {
        const { linkSync: linkOnDisk } = await vi.importActual<typeof import('node:fs')>('node:fs')
        const directory = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
        try {
          const path = join(directory, PLAN)
          const backupPath = bakOf(path)
          const changed = `${SAMPLE}\n`
          writeFileSync(path, SAMPLE, 'utf8')
          writeFileSync(backupPath, 'previous schedule backup', 'utf8')
          const io = recordedNodeIo(directory)
          await vi.mocked(linkSync).withImplementation(
            /** @purity non-pure */
            (from, to) => {
              linkOnDisk(from, to)
              if (to === backupPath) writeFileSync(path, changed, 'utf8')
            },
            /** @purity non-pure */
            async () => {
              expect(await main(['applyCommands', PLAN, '--request', notesRequestOf(FILE_NOTES)], io)).toBe(1)
            },
          )
          expect(JSON.parse(io.writeStdout.mock.calls[0]![0])).toMatchObject({ refusal: { reason: 'fileChanged' } })
          // Spec: IMPS-2250
          const dated = keptDatedBackupIn(directory)
          expect(io.writeStderr.mock.calls.flat())
            .toEqual(['refused: the file changed while editing', expect.stringContaining(dated)])
          expect(readFileSync(path, 'utf8')).toBe(changed)
          expect(readFileSync(backupPath, 'utf8')).toBe('previous schedule backup')
          expect(readdirSync(directory).sort()).toEqual([PLAN, bakOf(PLAN), dated].sort())
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it.each([false, true])('keeps a successful second writer backup when the first writer refuses, previous backup = %s', async (hasPreviousBackup) => {
      const fs = await vi.importActual<typeof import('node:fs')>('node:fs')
      const directory = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
      try {
        const path = join(directory, PLAN)
        const backupPath = bakOf(path)
        const secondOriginal = `${SAMPLE}\n`
        writeFileSync(path, SAMPLE, 'utf8')
        if (hasPreviousBackup) writeFileSync(backupPath, 'previous backup', 'utf8')
        const clock = fakeClock()
        const firstWriter = recordedNodeIo(directory, clock)
        const secondWriter = createNodeIo(directory, clock)
        let hasRunSecondWriter = false
        let secondOutcome: ReturnType<typeof secondWriter.writeFileIfUnchanged> | undefined
        // Spec: IMPS-2243, IMPS-2245, IMPS-2250, IMPS-2253
        await vi.mocked(openSync).withImplementation(
          /** @purity non-pure */
          (name, flags, mode) => {
            if (
              name === path && flags === 'r' && !hasRunSecondWriter
              && fs.existsSync(backupPath) && fs.readFileSync(backupPath, 'utf8') === SAMPLE
            ) {
              hasRunSecondWriter = true
              fs.writeFileSync(path, secondOriginal, 'utf8')
              const opened = readScheduleFile(secondWriter, PLAN)
              secondOutcome = secondWriter.writeFileIfUnchanged(opened, 'second writer save')
            }
            return fs.openSync(name, flags, mode)
          },
          /** @purity non-pure */
          async () => {
            expect(await main(['applyCommands', PLAN, '--request', notesRequestOf(FILE_NOTES)], firstWriter)).toBe(1)
          },
        )
        expect(hasRunSecondWriter).toBe(true)
        expect(secondOutcome).toEqual({ kind: 'published' })
        expect(readFileSync(join(directory, DATED_BACKUP), 'utf8')).toBe(SAMPLE)
        expect(firstWriter.writeStderr.mock.calls.flat().join('\n')).toContain(DATED_BACKUP)
        expect(JSON.parse(firstWriter.writeStdout.mock.calls[0]![0])).toMatchObject({ refusal: { reason: 'fileChanged' } })
        expect(readFileSync(path, 'utf8')).toBe('second writer save')
        expect(readFileSync(backupPath, 'utf8')).toBe(secondOriginal)
        const keptNames = readdirSync(directory).filter((name) => name.endsWith('-auto-bak.tmp'))
        expect(keptNames).toHaveLength(hasPreviousBackup ? 1 : 0)
        if (hasPreviousBackup) expect(firstWriter.readFile(keptNames[0]!)).toBe('previous backup')
      } finally {
        rmSync(directory, { force: true, recursive: true })
      }
    })

    it('refuses a replacement installed during the final descriptor read', async () => {
      const fs = await vi.importActual<typeof import('node:fs')>('node:fs')
      const directory = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
      try {
        const path = join(directory, PLAN)
        const replacementPath = join(directory, 'replacement.json')
        const movedScheduleName = 'moved.json'
        const movedSchedulePath = join(directory, movedScheduleName)
        const replacement = `${SAMPLE}\n`
        writeFileSync(path, SAMPLE, 'utf8')
        writeFileSync(replacementPath, replacement, 'utf8')
        const io = recordedNodeIo(directory)
        let hasReplacedSchedule = false
        await vi.mocked(readFileSync).withImplementation(
          /** @purity non-pure */
          (...args) => {
            const contents = fs.readFileSync(...args)
            if (typeof args[0] === 'number' && !hasReplacedSchedule && fs.existsSync(bakOf(path))) {
              fs.renameSync(path, movedSchedulePath)
              fs.renameSync(replacementPath, path)
              hasReplacedSchedule = true
            }
            return contents
          },
          /** @purity non-pure */
          async () => {
            expect(await main(['applyCommands', PLAN, '--request', notesRequestOf(FILE_NOTES)], io)).toBe(1)
          },
        )
        expect(hasReplacedSchedule).toBe(true)
        expect(JSON.parse(io.writeStdout.mock.calls[0]![0])).toMatchObject({ refusal: { reason: 'fileChanged' } })
        expect(readFileSync(path, 'utf8')).toBe(replacement)
        expect(readFileSync(movedSchedulePath, 'utf8')).toBe(SAMPLE)
        // Spec: IMPS-2250
        const dated = keptDatedBackupIn(directory)
        expect(io.writeStderr.mock.calls.flat().join('\n')).toContain(dated)
        expect(readdirSync(directory).sort()).toEqual([PLAN, movedScheduleName, dated].sort())
      } finally {
        rmSync(directory, { force: true, recursive: true })
      }
    })

    it('reports fileChanged and retained backups when concurrent change recovery fails', async () => {
      const fs = await vi.importActual<typeof import('node:fs')>('node:fs')
      const directory = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
      try {
        const path = join(directory, PLAN)
        const backupPath = bakOf(path)
        const changed = `${SAMPLE}\n`
        writeFileSync(path, SAMPLE, 'utf8')
        writeFileSync(backupPath, 'previous backup', 'utf8')
        const io = recordedNodeIo(directory)
        await vi.mocked(linkSync).withImplementation((from, to) => {
          fs.linkSync(from, to)
          if (to === backupPath) writeFileSync(path, changed, 'utf8')
        }, async () => {
          await vi.mocked(unlinkSync).withImplementation((name) => {
            if (name === backupPath) throw new Error('backup removal blocked')
            fs.unlinkSync(name)
          }, async () => {
            expect(await main(['applyCommands', PLAN, '--request', notesRequestOf(FILE_NOTES)], io)).toBe(1)
          })
        })
        const keptNames = readdirSync(directory).filter((name) => name.endsWith('-auto-bak.tmp'))
        expect(keptNames).toHaveLength(1)
        expect(JSON.parse(io.writeStdout.mock.calls[0]![0])).toMatchObject({ refusal: { reason: 'fileChanged' } })
        // Spec: IMPS-2250
        const dated = keptDatedBackupIn(directory)
        expect(io.writeStderr.mock.calls).toEqual([
          ['refused: the file changed while editing'],
          [`warning: Backup recovery failed. Backup content remains at ${bakOf(PLAN)} and ${keptNames[0]}.`],
          [expect.stringContaining(dated)],
        ])
        expect(io.readFile(PLAN)).toBe(changed)
        expect(io.readFile(bakOf(PLAN))).toBe(SAMPLE)
        expect(io.readFile(keptNames[0]!)).toBe('previous backup')
      } finally {
        rmSync(directory, { force: true, recursive: true })
      }
    })

    it.each([false, true])(
      'reports fileChanged for a symbolic link loop after backup publication with recovery blocked = %s',
      /** @purity non-pure */
      async (isRecoveryBlocked) => {
        const fs = await vi.importActual<typeof import('node:fs')>('node:fs')
        const directory = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
        try {
          const targetName = join('plans', 'target.json')
          const targetPath = join(directory, targetName)
          const linkPath = join(directory, 'linked')
          mkdirSync(join(directory, 'plans'))
          const backupName = bakOf(targetName)
          const backupPath = join(directory, backupName)
          writeFileSync(targetPath, SAMPLE, 'utf8')
          writeFileSync(backupPath, 'previous backup', 'utf8')
          const namedPath = linkToFile(linkPath, targetPath)
          const givenName = relative(directory, namedPath)
          const io = recordedNodeIo(directory)
          await vi.mocked(linkSync).withImplementation(
            /** @purity non-pure */
            (from, to) => {
              fs.linkSync(from, to)
              if (to === backupPath) loopLink(linkPath)
            },
            /** @purity non-pure */
            async () => {
              await vi.mocked(unlinkSync).withImplementation(
                /** @purity non-pure */
                (name) => {
                  if (isRecoveryBlocked && name === backupPath) throw new Error('backup removal blocked')
                  fs.unlinkSync(name)
                },
                /** @purity non-pure */
                async () => {
                  expect(await main(['applyCommands', givenName, '--request', notesRequestOf(FILE_NOTES)], io)).toBe(1)
                },
              )
            },
          )
          expect(JSON.parse(io.writeStdout.mock.calls[0]![0])).toMatchObject({
            refusal: { reason: 'fileChanged', message: 'the file changed while editing' },
          })
          expect(resolve(dirname(linkPath), readlinkSync(linkPath))).toBe(linkPath)
          expect(io.readFile(targetName)).toBe(SAMPLE)
          const keptNames = readdirSync(join(directory, 'plans')).filter((name) => name.endsWith('-auto-bak.tmp'))
            .map((name) => join('plans', name))
          expect(keptNames).toHaveLength(isRecoveryBlocked ? 1 : 0)
          expect(io.readFile(backupName)).toBe(isRecoveryBlocked ? SAMPLE : 'previous backup')
          const stderr = ['refused: the file changed while editing']
          if (isRecoveryBlocked) {
            expect(io.readFile(keptNames[0]!)).toBe('previous backup')
            stderr.push(`warning: Backup recovery failed. Backup content remains at ${backupName} and ${keptNames[0]}.`)
          }
          // Spec: IMPS-2250
          const dated = keptDatedBackupIn(join(directory, 'plans'), /^target-auto-bak-\d{8}-\d{6}\.json$/)
          stderr.push(expect.stringContaining(dated) as string)
          expect(io.writeStderr.mock.calls.flat()).toEqual(stderr)
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it('reports fileChanged when a directory replaces the schedule before the final check',
      /** @purity non-pure */
      async () => {
        const { linkSync: linkOnDisk, renameSync: renameOnDisk } = await vi.importActual<typeof import('node:fs')>('node:fs')
        const directory = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
        try {
          const path = join(directory, PLAN)
          const movedPath = join(directory, 'moved.json')
          writeFileSync(path, SAMPLE, 'utf8')
          const io = recordedNodeIo(directory)
          await vi.mocked(linkSync).withImplementation(
            /** @purity non-pure */
            (from, to) => {
              linkOnDisk(from, to)
              if (to === bakOf(path)) {
                renameOnDisk(path, movedPath)
                mkdirSync(path)
                writeFileSync(join(path, 'keep'), 'directory contents', 'utf8')
              }
            },
            /** @purity non-pure */
            async () => {
              expect(await main(['applyCommands', PLAN, '--request', notesRequestOf(FILE_NOTES)], io)).toBe(1)
            },
          )
          expect(JSON.parse(io.writeStdout.mock.calls[0]![0])).toMatchObject({ refusal: { reason: 'fileChanged' } })
          // Spec: IMPS-2250
          const dated = keptDatedBackupIn(directory)
          expect(io.writeStderr.mock.calls.flat())
            .toEqual(['refused: the file changed while editing', expect.stringContaining(dated)])
          expect(readFileSync(join(path, 'keep'), 'utf8')).toBe('directory contents')
          expect(readFileSync(movedPath, 'utf8')).toBe(SAMPLE)
          expect(readdirSync(directory).sort()).toEqual([PLAN, 'moved.json', dated].sort())
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it('reports fileChanged when the schedule becomes read-only before the final check',
      /** @purity non-pure */
      async () => {
        const { linkSync: linkOnDisk } = await vi.importActual<typeof import('node:fs')>('node:fs')
        const directory = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
        try {
          const path = join(directory, PLAN)
          writeFileSync(path, SAMPLE, 'utf8')
          chmodSync(path, WRITABLE_MODE)
          const io = recordedNodeIo(directory)
          await vi.mocked(linkSync).withImplementation(
            /** @purity non-pure */
            (from, to) => {
              linkOnDisk(from, to)
              if (to === bakOf(path)) chmodSync(path, READ_ONLY_MODE)
            },
            /** @purity non-pure */
            async () => {
              expect(await main(['applyCommands', PLAN, '--request', notesRequestOf(FILE_NOTES)], io)).toBe(1)
            },
          )
          expect(JSON.parse(io.writeStdout.mock.calls[0]![0])).toMatchObject({ refusal: { reason: 'fileChanged' } })
          // Spec: IMPS-2250
          const dated = keptDatedBackupIn(directory)
          expect(io.writeStderr.mock.calls.flat())
            .toEqual(['refused: the file changed while editing', expect.stringContaining(dated)])
          expect(readFileSync(path, 'utf8')).toBe(SAMPLE)
          expect(statSync(path).mode & PERMISSION_BITS).toBe(READ_ONLY_MODE)
          expect(readdirSync(directory).sort()).toEqual([PLAN, dated].sort())
        } finally {
          chmodSync(join(directory, PLAN), WRITABLE_MODE)
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it('reports retained backups beside the resolved schedule after failed recovery',
      /** @purity non-pure */
      async () => {
        const fs = await vi.importActual<typeof import('node:fs')>('node:fs')
        const directory = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
        try {
          const actualName = join('plans', 'actual.json')
          const actualPath = join(directory, actualName)
          mkdirSync(join(directory, 'links'))
          mkdirSync(join(directory, 'plans'))
          writeFileSync(actualPath, SAMPLE, 'utf8')
          const givenName = relative(directory, linkToFile(join(directory, 'links', 'linked'), actualPath))
          const io = recordedNodeIo(directory)
          const resolvedPath = io.resolveFilePath(givenName)
          const backupPath = bakOf(resolvedPath)
          writeFileSync(backupPath, 'previous backup', 'utf8')
          await vi.mocked(renameSync).withImplementation(
            /** @purity non-pure */
            (from, to) => {
              if (to === resolvedPath) throw new Error('schedule publication failed')
              fs.renameSync(from, to)
            },
            /** @purity non-pure */
            async () => {
              await vi.mocked(unlinkSync).withImplementation(
                /** @purity non-pure */
                (path) => {
                  if (path === backupPath) throw new Error('backup recovery failed')
                  fs.unlinkSync(path)
                },
                /** @purity non-pure */
                async () => {
                  expect(await main(['applyCommands', givenName, '--request', notesRequestOf(FILE_NOTES)], io)).toBe(1)
                },
              )
            },
          )
          const keptNames = readdirSync(join(directory, 'plans')).filter((name) => name.endsWith('-auto-bak.tmp'))
          expect(keptNames).toHaveLength(1)
          const keptName = join('plans', keptNames[0]!)
          expect(io.writeStderr).toHaveBeenLastCalledWith(
            `refused: schedule publication failed. Backup recovery failed. Backup content remains at ${bakOf(actualName)} and ${keptName}.`,
          )
          expect(JSON.parse(io.writeStdout.mock.calls[0]![0])).toEqual(writeRefusalOf('applyCommands', dirname(resolvedPath)))
          expect(io.readFile(givenName)).toBe(SAMPLE)
          expect(io.readFile(bakOf(actualName))).toBe(SAMPLE)
          expect(io.readFile(keptName)).toBe('previous backup')
          expect(readdirSync(join(directory, 'links'))).toEqual(['linked'])
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    // Spec: IMPS-2246
    it('edits the target and keeps the symbolic link',
      /** @purity non-pure */
      async () => {
        const directory = mkdtempSync(join(tmpdir(), 'grs-'))
        try {
          const targetFolder = join(directory, 'plans')
          const path = join(targetFolder, PLAN)
          const linkPath = join(directory, 'linked')
          mkdirSync(targetFolder)
          writeFileSync(path, SAMPLE, 'utf8')
          const link = linkToFile(linkPath, path)
          const io = createNodeIo()
          const resolveFilePath = vi.fn(io.resolveFilePath)
          expect(await main(['applyCommands', link, '--request', notesRequestOf(INLINE_NOTES)], {
            ...io,
            resolveFilePath,
            /** @purity pure */
            writeStdout() {},
            /** @purity pure */
            writeStderr() {},
          })).toBe(0)
          expect(resolveFilePath.mock.calls).toEqual([[link]])
          expect(lstatSync(linkPath).isSymbolicLink()).toBe(true)
          const saved = decodedScheduleOf(io.readFile(path))
          expect(saved.scheduleData.tasks?.find((task: Task) => task.uid === TASK_UID)?.notes).toBe(INLINE_NOTES)
          expect(readFileSync(bakOf(path), 'utf8')).toBe(SAMPLE)
          // Spec: IMPS-2246, IMPS-2253
          const datedNames = readdirSync(targetFolder).filter((name) => DATED_BACKUP_PATTERN.test(name))
          expect(datedNames).toHaveLength(1)
          expect(readFileSync(join(targetFolder, datedNames[0]!), 'utf8')).toBe(SAMPLE)
          expect(readdirSync(targetFolder).sort()).toEqual([PLAN, bakOf(PLAN), datedNames[0]].sort())
          expect(readdirSync(directory).sort()).toEqual(['linked', 'plans'])
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )
  },
)
