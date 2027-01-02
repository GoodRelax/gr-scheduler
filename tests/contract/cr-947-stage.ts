// File: cr-947-stage: CR-947: the bench the reopen and the outside-change cases share -- a file another program writes, and the Agent API on the shell stage.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { expect } from 'vitest'

import { installAgentApi, type AgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import type {
  FileHandle,
  ReadableFile,
  WritableFileStream,
} from '../../src/framework/file-system-access-file-store/file-system-access-file-store'
import { closeImportReport, HERE_TASK_GROUP, oneTaskGroupDocument, replaceWith, settle, shellStage, type ShellStage, type StandInFile } from './cr-610-file-flow-stage'

export type Loose = Record<string, any>

const TEMPLATE = JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as Loose

export const UTF8 = new TextEncoder()
export const textOf = (bytes: Uint8Array): string => new TextDecoder().decode(bytes)

// Why: the plan other programs change: one task "Task 1" in one task group, with the finish and the stamp each case names.
/** @purity pure */
export function planDocument(finish: string, stampAt = '2026-12-20T09:00:00Z', taskName = 'Task 1'): Document {
  const base = oneTaskGroupDocument('Plan', HERE_TASK_GROUP, 1) as unknown as Loose
  const draft = {
    ...base,
    documentStamp: { scheduleDataUpdatedAt: stampAt, documentUpdatedAt: stampAt, fileSavedAt: stampAt, lastEditedBy: { type: 'user' } },
    scheduleData: {
      ...base['scheduleData'],
      // Why: a name and a uid, so the opened file and the screen document are one document by DI-1 (DI-2 sets a null uid apart).
      project: { ...base['scheduleData'].project, uid: '947' },
      tasks: (base['scheduleData'].tasks as Loose[]).map((task) => ({ ...task, name: taskName, finish })),
    },
  }
  const read = documentFromJson(jsonFromDocument(draft as never))
  if (!read.ok) throw new Error(`the plan is not GRS JSON: ${JSON.stringify(read.faults)}`)
  return read.document
}

/** @purity pure */
export const planBytes = (finish: string, stampAt?: string, taskName?: string): Uint8Array =>
  UTF8.encode(jsonFromDocument(planDocument(finish, stampAt, taskName) as never))

const bufferOf = (bytes: Uint8Array): ArrayBuffer => {
  const copy = new ArrayBuffer(bytes.byteLength)
  new Uint8Array(copy).set(bytes)
  return copy
}

const notFound = (): DOMException => new DOMException('A requested file or directory could not be found.', 'NotFoundError')

// Why: a file the page opened and another program keeps writing; each switch is one way the file can be when GRS comes to it.
export interface OutsideFile extends StandInFile {
  // Why: another program writes the file (a write in place, or a rename over it -- the handle reads the new content either way).
  set(bytes: Uint8Array): void
  // Why: another program moved the file away; the handle finds no file until set() puts one back.
  remove(): void
  // Why: another program holds the file, so a read is refused while held.
  holdReads(isHeld: boolean): void
  // Why: the next read waits until the returned release is called.
  gateNextRead(): () => void
  // Why: the next write waits until the returned release is called.
  gateNextWrite(): () => void
  // Why: only the next read fails, so the copy of IMPS-2144 is missing while later reads succeed.
  failNextRead(): void
  // Why: the reads that fail right after the save chooser hands the file back, as a file another program holds for a moment does.
  failReadsOnChoose: number
  failNextReads(count: number): void
  // Why: the save chooser empties the file it hands back, as a browser may.
  emptyOnChoose: boolean
  // Why: the write attempts that fail at close, counted from the next attempt (0 is the next); a failed write may leave the file empty.
  failWriteAttempts(...fromNext: number[]): void
  emptyOnFailedWrite: boolean
  readonly writes: Uint8Array[]
  readonly entry: object
}

/** @purity non-pure */
export function outsideFile(name: string, initial: Uint8Array, entry: object = {}): OutsideFile {
  let content: Uint8Array | null = initial
  let isHeld = false
  let failingReads = 0
  let readGate: Promise<void> | null = null
  let writeGate: Promise<void> | null = null
  const writes: Uint8Array[] = []
  let attempts = 0
  const failing = new Set<number>()
  const readable = (): ReadableFile => {
    const at = content ?? new Uint8Array(0)
    return { name, size: at.byteLength, arrayBuffer: () => Promise.resolve(bufferOf(at)) }
  }
  const file: OutsideFile = {
    name,
    entry,
    writes,
    emptyOnChoose: false,
    failWriteAttempts: (...fromNext) => {
      for (const one of fromNext) failing.add(attempts + one)
    },
    emptyOnFailedWrite: false,
    handle: null as unknown as FileHandle,
    bytes: () => content ?? new Uint8Array(0),
    set: (bytes) => void (content = bytes),
    remove: () => void (content = null),
    holdReads: (held) => void (isHeld = held),
    gateNextRead: () => {
      let release = (): void => undefined
      readGate = new Promise<void>((resolve) => (release = resolve))
      return release
    },
    failNextRead: () => void (failingReads = 1),
    failReadsOnChoose: 0,
    failNextReads: (count) => void (failingReads = count),
    gateNextWrite: () => {
      let release = (): void => undefined
      writeGate = new Promise<void>((resolve) => (release = resolve))
      return release
    },
  }
  const handle: FileHandle & { isSameEntry(other: FileHandle): Promise<boolean> } = {
    kind: 'file',
    name,
    getFile: async () => {
      const gate = readGate
      readGate = null
      if (gate !== null) await gate
      if (content === null) throw notFound()
      if (failingReads > 0) {
        failingReads -= 1
        throw new DOMException('The file is held by another program.', 'NotReadableError')
      }
      if (isHeld) throw new DOMException('The file is held by another program.', 'NotReadableError')
      return readable()
    },
    createWritable: async (): Promise<WritableFileStream> => {
      const gate = writeGate
      writeGate = null
      if (gate !== null) await gate
      const chunks: Uint8Array[] = []
      const attempt = attempts++
      return {
        write: (data: BufferSource) => {
          chunks.push(data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array(data.buffer, data.byteOffset, data.byteLength))
          return Promise.resolve()
        },
        close: () => {
          const all = new Uint8Array(chunks.reduce((sum, one) => sum + one.byteLength, 0))
          let at = 0
          for (const one of chunks) {
            all.set(one, at)
            at += one.byteLength
          }
          if (failing.has(attempt)) {
            if (file.emptyOnFailedWrite) content = new Uint8Array(0)
            return Promise.reject(new DOMException('The disk is full.', 'QuotaExceededError'))
          }
          content = all
          writes.push(all)
          return Promise.resolve()
        },
        abort: () => Promise.resolve(),
      }
    },
    queryPermission: () => Promise.resolve('granted' as const),
    requestPermission: () => Promise.resolve('granted' as const),
    isSameEntry: (other) => Promise.resolve((other as unknown as { entry?: object }).entry === entry),
  }
  ;(handle as unknown as { entry: object }).entry = entry
  ;(file as { handle: FileHandle }).handle = handle
  return file
}

// Why: the save chooser hands this file back, and may empty it before GRS sees it, as a browser may (IMPS-2144).
/** @purity non-pure */
export function chosenOnSave(file: OutsideFile): StandInFile {
  return {
    name: file.name,
    bytes: file.bytes,
    get handle(): FileHandle {
      if (file.emptyOnChoose) file.set(new Uint8Array(0))
      if (file.failReadsOnChoose > 0) file.failNextReads(file.failReadsOnChoose)
      return file.handle
    },
  }
}

export interface ReopenBench {
  readonly built: ShellStage
  readonly plan: OutsideFile
  readonly api: AgentApi
}

// Spec: OP-13, IC-71
/** @purity non-pure */
export async function benchWithOpenedPlan(initial: Uint8Array = planBytes('2027-01-08T17:00:00'), name = 'plan.json'): Promise<ReopenBench> {
  const built = await shellStage()
  const plan = outsideFile(name, initial)
  await replaceWith(built, plan)
  await closeImportReport(built)
  expect(built.loop.hasUnsavedEdits(), 'precondition: the opened plan has no unsaved edits').toBe(false)
  const api = installAgentApi({
    ...built.loop.agentApiSeams(),
    writerName: 'cr-947 tester',
    '$schema': TEMPLATE['$schema'],
    schemaVersion: TEMPLATE['grsJsonVersion'],
  } as never)
  return { built, plan, api }
}

/** @purity non-pure */
export function reopen(bench: ReopenBench, canDiscardUnsavedEdits?: unknown, expectedStamp?: unknown): Promise<Loose> {
  const member = (bench.api as unknown as Loose)['reopenFile'] as (...args: unknown[]) => Promise<Loose>
  return member.call(bench.api, canDiscardUnsavedEdits, expectedStamp)
}

// Why: an edit of the schedule, sent as the person's own edit would land: one step, the unsaved mark up.
/** @purity non-pure */
export async function renameTask(bench: ReopenBench, name: string): Promise<void> {
  const sent = bench.api.applyCommands({ expectedStamp: bench.api.readStamp(), commands: [{ type: 'editTask', taskUid: 1, set: { name } }] as never }) as unknown as Loose
  expect(sent['isAccepted'], `precondition: the rename to ${name} landed`).toBe(true)
  await settle()
}

/** @purity semi-pure-mutable */
export const taskOf = (bench: ReopenBench): Loose => (bench.built.loop.document().scheduleData.tasks as unknown as Loose[])[0] ?? {}

/** @purity semi-pure-mutable */
export const notificationsOf = (built: ShellStage): string[] => built.last().notifications.map((one) => JSON.stringify(one))
