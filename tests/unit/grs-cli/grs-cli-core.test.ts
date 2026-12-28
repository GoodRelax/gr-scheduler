// File: grs-cli-core.test: Exercises the headless GRS Relay tools and atomic file writes.

import {
  chmodSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it, vi } from 'vitest'

import documentSchema from '../../../docs/spec/_source/grs-document.schema.json'
import sampleSchedule from '../../../sample-schedule/Three-Year Product Plan.json'
import { searchPageOf } from '../../../src/adapter/agent-api-endpoint/agent-api-answers'
import { documentFromJson, jsonFromDocument } from '../../../src/adapter/document-codec/document-codec'
import relayDescriptions from '../../../src/adapter/mcp-tool-translator/mcp-tool-descriptions.json'
import { schemaNotes } from '../../../src/adapter/mcp-tool-translator/mcp-tool-translator'
import type { Document } from '../../../src/entity/document-model/document/document'
import startupTemplateManifest from '../../../src/framework/single-html-shell/startup-template-manifest.json'
import { HEADLESS_TOOLS, main, type CliIo } from '../../../tools/grs-cli/grs-cli-core'
import { nodeIo } from '../../../tools/grs-cli/node-io'
import { TOOL_NAME, TOOL_TITLE } from '../../../tools/grs-cli/tool-identity'

vi.mock('node:fs',
  /** @purity non-pure */
  async (importOriginal) => {
    const fs = await importOriginal<typeof import('node:fs')>()
    return { ...fs, renameSync: vi.fn(fs.renameSync) }
  },
)

const EXPECTED_HEADLESS_TOOLS = [
  'newestKnownGrsJsonVersion',
  'pageAgentApiVersion',
  'readSchema',
  'readDocument',
  'readStamp',
  'readSearchRows',
  'readTableRows',
  'readDelayDiagnosis',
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
const FINISHED_TASK_UID = 9
const STALE_PERCENT_COMPLETE = 40
const RUNNING_TASK_UID = 3
const LEAF_TASK_UID = 47
const READ_ONLY_MODE = 0o444
const WRITABLE_MODE = 0o644
const SHARED_MODE = 0o664
const PERMISSION_BITS = 0o777
const LEAF_TASK_NAME = 'Stage the avatar picker behind a flag'
const LEAF_TASK_PREDECESSOR_UID = 46
const RUNNING_TASK_LATER_FINISH = '2027-12-30T17:00:00'
const EARLIER_SAVED_AT = '2028-01-01T00:00:00Z'

type SearchPage = ReturnType<typeof searchPageOf>
type Task = NonNullable<Document['scheduleData']['tasks']>[number]

interface FixtureOptions {
  readonly schedule?: string
  readonly request?: string
  readonly now?: string
  readonly beforeCheck?: (files: Map<string, string>) => void
}

/** @purity pure */
function editNotesCommand(notes = FILE_NOTES, taskUid = TASK_UID) {
  return { type: 'editTask', taskUid, set: { notes } }
}

/** @purity pure */
function notesRequestOf(notes: string): string {
  return JSON.stringify({ commands: [editNotesCommand(notes)] })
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
  const readFile = vi.fn(
    /** @purity semi-pure-mutable */
    (path: string) => {
      const text = files.get(path)
      if (text === undefined) throw new Error(`missing ${path}`)
      return text
    },
  )
  const io: CliIo = {
    resolveFilePath, readFile, readStdin,
    /** @purity non-pure */
    writeFileIfUnchanged(path, original, replacement) {
      beforeCheck?.(files)
      if (files.get(path) !== original) return false
      writes.push(path)
      files.set(path, replacement)
      return true
    },
    /** @purity non-pure */
    writeExport(path, text, canOverwrite) {
      if (files.has(path)) {
        if (!canOverwrite) return false
        files.set(`${path}.bak`, files.get(path)!)
      }
      writes.push(path)
      files.set(path, text)
      return true
    },
    /** @purity pure */
    isSameFile: (fileName, otherPath) => fileName === otherPath,
    /** @purity non-pure */
    writeStdout: (line) => { stdout.push(line) },
    /** @purity non-pure */
    writeStderr: (line) => { stderr.push(line) },
    /** @purity pure */
    readCurrentTime: () => new Date(now),
  }
  return { files, stdout, stderr, writes, resolveFilePath, readFile, readStdin, run: (args: readonly string[]) => main(args, io) }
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
    ...span, siblingIndex, milestone: false, percentComplete: 0,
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

describe('Relay tools and usage',
  /** @purity non-pure */
  () => {
    it('lists the twelve headless tools and refuses a tool that needs the page',
      /** @purity non-pure */
      async () => {
        expect(HEADLESS_TOOLS).toEqual(EXPECTED_HEADLESS_TOOLS)
        const tools = relayDescriptions.tools.map((tool) => tool.name)
        for (const name of EXPECTED_HEADLESS_TOOLS) expect(tools).toContain(name)

        const cli = fixture()
        expect(await cli.run(['focusTask', PLAN, '--taskUid', String(TASK_UID)])).toBe(2)
        expect(cli.stderr.join('\n')).toContain('focusTask needs the GRS page')
        expect(cli.readFile).not.toHaveBeenCalled()
      },
    )

    it('prints the imported names and first lines for --help and no arguments',
      /** @purity non-pure */
      async () => {
        for (const args of [['--help'], []]) {
          const cli = fixture()
          expect(await cli.run(args)).toBe(0)
          const [heading, usage, blank, ...toolLines] = cli.stdout.join('\n').split('\n')
          expect(heading).toBe(TOOL_TITLE)
          expect(usage).toContain(`Usage: ${TOOL_NAME}`)
          expect(blank).toBe('')
          expect(toolLines).toEqual(EXPECTED_HEADLESS_TOOLS.map(
            /** @purity pure */
            (name) => {
              const tool = relayDescriptions.tools.find((definition) => definition.name === name)
              if (tool === undefined) throw new Error(`missing tool ${name}`)
              return `  ${name}  ${tool.description.split('\n', 1)[0]}`
            },
          ))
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
      { args: ['exportMspdi', PLAN, '--fileName', ''], message: '--fileName needs a value' },
    ])('reports a usage error before reading for $args',
      /** @purity non-pure */
      async ({ args, message }) => {
        const cli = fixture()
        expect(await cli.run(args)).toBe(2)
        expect(cli.stderr.join('\n')).toContain(message)
        expect(cli.stderr.join('\n')).toContain('Usage:')
        expect(cli.resolveFilePath).not.toHaveBeenCalled()
        expect(cli.readFile).not.toHaveBeenCalled()
        expect(cli.readStdin).not.toHaveBeenCalled()
        expect(cli.writes).toEqual([])
      },
    )

    it('reports invalid JSON from a request file as a runtime refusal',
      /** @purity non-pure */
      async () => {
        const cli = fixture({ request: '{' })
        expect(await cli.run(APPLY)).toBe(1)
        expect(cli.stderr).toEqual(['refused: --request needs valid JSON'])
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
          changedTasks: expect.arrayContaining([{ taskUid: TASK_UID, field: 'notes', after: FILE_NOTES }]),
        })
        expect(cli.files.get(PLAN)).toBe(SAMPLE)
        expect(cli.writes).toEqual([])
      },
    )

    it.each([[], ['--dryRun']])('refuses the edit when the exported stamp fails read-back with flags %j',
      /** @purity non-pure */
      async (...flags: string[]) => {
        const cli = fixture({ now: '+010000-01-02T10:00:00.000Z' })
        expect(await cli.run([...APPLY, ...flags])).toBe(1)
        expect(cli.stderr.join('\n')).toMatch(/written text fails the schema: .*\/documentStamp\//)
        expect(cli.stdout).toEqual([])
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

    it.each([
      ['applyCommands', PLAN],
      ['applyFixProposals', PLAN, '--expectedStamp', JSON.stringify(SAMPLE_DOCUMENT.documentStamp)],
    ])('lets the Agent API refuse missing edit arguments for %s',
      /** @purity non-pure */
      async (...args: string[]) => {
        const cli = fixture()
        expect(await cli.run(args)).toBe(1)
        expect(JSON.parse(cli.stdout.join('\n'))).toMatchObject({
          isAccepted: false, refusal: { reason: 'malformedRequest' },
        })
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
        const cli = fixture({ schedule: bom + savedLayoutOf(indent, lineEnd) + finalLineEnd })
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
        const cli = fixture({ schedule })
        expect(await cli.run(APPLY)).toBe(0)
        expect(decodedScheduleOf(cli.files.get(PLAN)).documentStamp?.fileSavedAt).toBe('2028-09-19T10:00:00Z')
        expect(JSON.parse(cli.stdout.join('\n')).stamp.fileSavedAt).toBe('2028-09-19T10:00:00Z')
        const dry = fixture({ schedule })
        expect(await dry.run([...APPLY, '--dryRun'])).toBe(0)
        expect(JSON.parse(dry.stdout.join('\n')).outcome.stamp.fileSavedAt).toBe(EARLIER_SAVED_AT)
        expect(dry.files.get(PLAN)).toBe(schedule)
      },
    )

    // Spec: RS-52
    it('tells the RS-52 recount and lists in a dry run the commands\' changes apart from the changes of opening the file',
      /** @purity non-pure */
      async () => {
        const tasks = SAMPLE_DOCUMENT.scheduleData.tasks?.map((task) => task.uid === FINISHED_TASK_UID
          ? { ...task, percentComplete: STALE_PERCENT_COMPLETE }
          : task)
        const cli = fixture({ schedule: JSON.stringify({ ...SAMPLE_DOCUMENT, scheduleData: { ...SAMPLE_DOCUMENT.scheduleData, tasks } }) })
        expect(await cli.run([...APPLY, '--dryRun'])).toBe(0)
        const answer = JSON.parse(cli.stdout.join('\n'))
        expect(answer.changedTasksOnOpen).toEqual([{
          taskUid: FINISHED_TASK_UID, field: 'percentComplete', before: STALE_PERCENT_COMPLETE, after: 100,
        }])
        expect(answer.changedTasks).toEqual([{ taskUid: TASK_UID, field: 'notes', after: FILE_NOTES }])
        expect(cli.stderr).toEqual(['RS-52: The percent complete was counted again from the dates. affectedCount 1'])
        const consistent = fixture()
        expect(await consistent.run([...APPLY, '--dryRun'])).toBe(0)
        expect(consistent.stderr).toEqual([])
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

    it('chains the two lists when opening and the commands change the same field of one task',
      /** @purity non-pure */
      async () => {
        const tasks = SAMPLE_DOCUMENT.scheduleData.tasks?.map((task) => task.uid === RUNNING_TASK_UID
          ? { ...task, percentComplete: STALE_PERCENT_COMPLETE }
          : task)
        const request = JSON.stringify({ commands: [{ type: 'editTask', taskUid: RUNNING_TASK_UID, set: { finish: RUNNING_TASK_LATER_FINISH } }] })
        const cli = fixture({ schedule: JSON.stringify({ ...SAMPLE_DOCUMENT, scheduleData: { ...SAMPLE_DOCUMENT.scheduleData, tasks } }), request })
        expect(await cli.run([...APPLY, '--dryRun'])).toBe(0)
        const answer = JSON.parse(cli.stdout.join('\n'))
        const percentOf = (changes: readonly { field?: string }[]) =>
          changes.find((change) => change.field === 'percentComplete') as { before: number; after: number } | undefined
        const opened = percentOf(answer.changedTasksOnOpen)
        const commanded = percentOf(answer.changedTasks)
        expect(opened?.before).toBe(STALE_PERCENT_COMPLETE)
        expect(commanded?.before).toBe(opened?.after)
        expect(commanded?.after).not.toBe(commanded?.before)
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
        const cli = fixture({ schedule: JSON.stringify(unstamped) })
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
        const cli = fixture({ request: JSON.stringify({ commands: [command] }) })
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
  },
)

describe('exports',
  /** @purity non-pure */
  () => {
    it('writes GRS JSON and requires permission to overwrite it',
      /** @purity non-pure */
      async () => {
        const cli = fixture()
        const fileName = 'out.json'
        const args = ['exportJson', PLAN, '--fileName', fileName]
        expect(await cli.run(args)).toBe(0)
        expect(JSON.parse(cli.stdout.join('\n'))).toEqual({ isAccepted: true, fileName })
        expect(decodedScheduleOf(cli.files.get(fileName)).grsJsonVersion).toBe(VERSION)

        cli.files.set(fileName, 'original export')
        cli.stdout.length = 0
        expect(await cli.run(args)).toBe(1)
        expect(JSON.parse(cli.stdout.join('\n'))).toMatchObject({
          isAccepted: false, refusal: { reason: 'fileExists', message: expect.stringContaining(fileName) },
        })
        expect(cli.files.get(fileName)).toBe('original export')

        cli.stdout.length = 0
        expect(await cli.run([...args, '--canOverwrite'])).toBe(0)
        expect(JSON.parse(cli.stdout.join('\n'))).toEqual({ isAccepted: true, fileName })
        expect(decodedScheduleOf(cli.files.get(fileName)).grsJsonVersion).toBe(VERSION)
        expect(cli.files.get(`${fileName}.bak`)).toBe('original export')
        expect(cli.files.get(PLAN)).toBe(SAMPLE)
      },
    )

    it.each([
      { args: ['exportMspdi', PLAN, '--fileName', PLAN, '--canOverwrite'], message: 'fileName must end in .xml' },
      { args: ['exportMspdi', PLAN, '--fileName', 'out.json'], message: 'fileName must end in .xml' },
      { args: ['exportJson', PLAN, '--fileName', 'out.xml'], message: 'fileName must end in .json' },
      { args: ['exportJson', PLAN, '--fileName', PLAN, '--canOverwrite'], message: 'fileName must not name the file being read' },
    ])('refuses $args.0 to $args.3 and leaves every file as it was',
      /** @purity non-pure */
      async ({ args, message }) => {
        const cli = fixture()
        const before = new Map(cli.files)
        expect(await cli.run(args)).toBe(1)
        expect(JSON.parse(cli.stdout.join('\n'))).toMatchObject({ isAccepted: false, refusal: { reason: 'badFileName', message } })
        expect(cli.writes).toEqual([])
        expect(cli.files).toEqual(before)
      },
    )

    it('writes MSPDI to the named file',
      /** @purity non-pure */
      async () => {
        const cli = fixture()
        const fileName = 'out.xml'
        expect(await cli.run(['exportMspdi', PLAN, '--fileName', fileName])).toBe(0)
        expect(JSON.parse(cli.stdout.join('\n'))).toEqual({ isAccepted: true, fileName })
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
        expect(cli.stderr[0]).toMatch(new RegExp(`^converted 1\\.0\\.0 -> ${VERSION.replaceAll('.', '\\.')}: `))
        expect((JSON.parse(cli.stdout.join('\n')) as SearchPage).taskRows.map((row) => row.taskUid)).toEqual([TASK_UID])
        expect(cli.files.get(PLAN)).toBe(original)
      },
    )

    it.each([
      ['invalid JSON', '{', 'RS-25'],
      ['a newer major version', JSON.stringify({ ...SAMPLE_DOCUMENT, grsJsonVersion: '99.0.0' }), 'RS-64'],
    ])('refuses %s',
      /** @purity non-pure */
      async (_label, schedule, reason) => {
        const cli = fixture({ schedule })
        expect(await cli.run(['readSearchRows', PLAN])).toBe(1)
        expect(cli.stderr[0]).toMatch(new RegExp(`^refused: ${reason}`))
        expect(cli.writes).toEqual([])
      },
    )
  },
)

describe('Node.js atomic writes',
  /** @purity non-pure */
  () => {
    it('replaces the target and cleans up temporary files after refusal or failure',
      /** @purity non-pure */
      () => {
        const directory = mkdtempSync(join(tmpdir(), 'grs-'))
        try {
          const path = join(directory, PLAN)
          const io = nodeIo()
          writeFileSync(path, 'old', 'utf8')
          expect(io.writeFileIfUnchanged(path, 'old', 'new')).toBe(true)
          expect(io.readFile(path)).toBe('new')
          expect(io.writeFileIfUnchanged(path, 'old', 'stale')).toBe(false)
          expect(() => io.writeFileIfUnchanged(join(directory, 'missing', PLAN), 'old', 'failed')).toThrow()
          expect(readdirSync(directory)).toEqual([PLAN])
          expect(io.readFile(path)).toBe('new')
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it('refuses to write a read-only schedule or overwrite a read-only export, byte for byte unchanged',
      /** @purity non-pure */
      () => {
        const directory = mkdtempSync(join(tmpdir(), 'grs-'))
        const path = join(directory, PLAN)
        const exportPath = join(directory, 'out.json')
        try {
          const io = nodeIo()
          writeFileSync(path, 'old', 'utf8')
          writeFileSync(exportPath, 'old export', 'utf8')
          chmodSync(path, READ_ONLY_MODE)
          chmodSync(exportPath, READ_ONLY_MODE)
          expect(() => io.writeFileIfUnchanged(path, 'old', 'new')).toThrow(/read-only/)
          expect(() => io.writeExport(exportPath, 'new export', true)).toThrow(/read-only/)
          expect(readFileSync(path, 'utf8')).toBe('old')
          expect(readFileSync(exportPath, 'utf8')).toBe('old export')
          expect(readdirSync(directory).sort()).toEqual(['out.json', PLAN].sort())
        } finally {
          chmodSync(path, WRITABLE_MODE)
          chmodSync(exportPath, WRITABLE_MODE)
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it('refuses through the command line an export onto the schedule it reads, under the same name or another',
      /** @purity non-pure */
      async () => {
        const directory = mkdtempSync(join(tmpdir(), 'grs-'))
        const path = join(directory, 'plan.json')
        try {
          writeFileSync(path, SAMPLE, 'utf8')
          const io = { ...nodeIo(), writeStdout: vi.fn(), writeStderr: vi.fn() }
          expect(await main(['exportMspdi', path, '--fileName', path, '--canOverwrite'], io)).toBe(1)
          expect(await main(['exportJson', path, '--fileName', path, '--canOverwrite'], io)).toBe(1)
          expect(readFileSync(path, 'utf8')).toBe(SAMPLE)
          expect(readdirSync(directory)).toEqual(['plan.json'])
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
          expect(nodeIo().writeFileIfUnchanged(path, 'old', 'new')).toBe(true)
          expect(statSync(path).mode & PERMISSION_BITS).toBe(SHARED_MODE)
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it('publishes exports atomically, refuses an unapproved overwrite, and replaces an older backup',
      /** @purity non-pure */
      () => {
        const directory = mkdtempSync(join(tmpdir(), 'grs-'))
        try {
          const path = join(directory, 'out.json')
          const io = nodeIo()
          expect(io.writeExport(path, 'first', true)).toBe(true)
          expect(readdirSync(directory)).toEqual(['out.json'])
          expect(io.writeExport(path, 'second', false)).toBe(false)
          expect(io.readFile(path)).toBe('first')
          writeFileSync(`${path}.bak`, 'older backup', 'utf8')
          expect(io.writeExport(path, 'second', true)).toBe(true)
          expect(io.readFile(path)).toBe('second')
          expect(io.readFile(`${path}.bak`)).toBe('first')
          expect(readdirSync(directory).sort()).toEqual(['out.json', 'out.json.bak'])
          expect(io.writeExport(join(directory, 'new.json'), 'new', false)).toBe(true)
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it('leaves an export destination directory and its contents in place after a failed publish',
      /** @purity non-pure */
      () => {
        const directory = mkdtempSync(join(tmpdir(), 'grs-'))
        try {
          const path = join(directory, 'out.json')
          mkdirSync(path)
          writeFileSync(join(path, 'keep'), 'directory contents', 'utf8')
          const io = nodeIo()
          expect(() => io.writeExport(path, 'replacement', true)).toThrow()
          expect(io.readFile(join(path, 'keep'))).toBe('directory contents')
          expect(readdirSync(directory)).toEqual(['out.json'])
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    it.each([{ isRestoreBlocked: false }, { isRestoreBlocked: true }])('cleans up after a backed-up export fails, with rollback blocked = $isRestoreBlocked',
      /** @purity non-pure */
      async ({ isRestoreBlocked }) => {
        const { renameSync: renameOnDisk } = await vi.importActual<typeof import('node:fs')>('node:fs')
        const directory = mkdtempSync(join(tmpdir(), 'grs-'))
        try {
          const path = join(directory, 'out.json')
          const backupPath = `${path}.bak`
          const blockedPath = join(directory, 'blocked')
          mkdirSync(blockedPath)
          writeFileSync(path, 'original export', 'utf8')
          const io = nodeIo()
          vi.mocked(renameSync).withImplementation(
            /** @purity non-pure */
            (from, to) => {
              const isRestoration = from === backupPath
              return renameOnDisk(from, to === path && (!isRestoration || isRestoreBlocked) ? blockedPath : to)
            },
            /** @purity non-pure */
            () => {
              if (isRestoreBlocked) {
                expect(() => io.writeExport(path, 'replacement', true)).toThrow(backupPath)
              } else {
                expect(() => io.writeExport(path, 'replacement', true)).toThrow()
              }
            },
          )
          expect(io.readFile(isRestoreBlocked ? backupPath : path)).toBe('original export')
          expect(readdirSync(directory).sort()).toEqual(['blocked', isRestoreBlocked ? 'out.json.bak' : 'out.json'])
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )

    // Why: creating a file symlink can require privileges on the test platform.
    it.skipIf(!canCreateFileSymlink())('edits the target and keeps the symbolic link',
      /** @purity non-pure */
      async () => {
        const directory = mkdtempSync(join(tmpdir(), 'grs-'))
        try {
          const path = join(directory, PLAN)
          const link = join(directory, 'link.json')
          writeFileSync(path, SAMPLE, 'utf8')
          symlinkSync(PLAN, link, 'file')
          const io = nodeIo()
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
          expect(lstatSync(link).isSymbolicLink()).toBe(true)
          const saved = decodedScheduleOf(io.readFile(path))
          expect(saved.scheduleData.tasks?.find((task: Task) => task.uid === TASK_UID)?.notes).toBe(INLINE_NOTES)
          expect(readdirSync(directory).sort()).toEqual([PLAN, 'link.json'].sort())
        } finally {
          rmSync(directory, { force: true, recursive: true })
        }
      },
    )
  },
)
