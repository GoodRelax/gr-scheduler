// File: codex-uat-stage: Shared stage for the UAT-before-beta regressions: documents, the change planner and an opened-file shell.

import { expect, vi } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { ScreenPart, ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { blankTaskStyle, type Task, type WorkingTime } from '../../src/entity/document-model/schedule/schedule'
import {
  fileSystemAccessFileStore,
  type FileHandle,
} from '../../src/framework/file-system-access-file-store/file-system-access-file-store'
import emptyDocumentJson from '../../src/framework/single-html-shell/empty-document.json'
import { frameLoop } from '../../src/framework/single-html-shell/frame-loop'
import {
  applyDocumentChange,
  type DocumentCommand,
  type HeldDocument,
} from '../../src/use-case/apply-document-change/apply-document-change'
import { validateImportedDocument } from '../../src/use-case/validate-imported-document/validate-imported-document'

export const MONDAY = '2026-12-07'
export const START = `${MONDAY}T08:00:00`
export const FINISH = `${MONDAY}T17:00:00`
export const STANDARD_HOURS = [
  { fromTime: '08:00:00', toTime: '12:00:00' },
  { fromTime: '13:00:00', toTime: '17:00:00' },
]
export const SHORTER_HOURS = [{ fromTime: '09:00:00', toTime: '17:00:00' }]

export function readJson(text: string): Document {
  const read = documentFromJson(text, emptyDocumentJson.grsJsonVersion)
  if (!read.ok) throw new Error(`GRS JSON refused: ${JSON.stringify(read.faults)}`)
  return read.document
}

export type TaskSeed = Pick<Task, 'uid' | 'start' | 'finish'> & { startSlopeElapsedMinutes?: number }

export const rowIdOf = (uid: number) => `64600000-0000-4000-8000-${String(uid).padStart(12, '0')}`

export function documentOf(title: string, seed: TaskSeed, hours: readonly WorkingTime[] = STANDARD_HOURS, calendarUid = 1): Document {
  const template = readJson(JSON.stringify(emptyDocumentJson))
  const { startSlopeElapsedMinutes, ...task } = seed
  const rowId = rowIdOf(task.uid)
  const draft: Document = {
    ...template,
    scheduleData: {
      ...template.scheduleData,
      highestIssuedUid: 100,
      project: { ...template.scheduleData.project, title, calendarUid },
      calendars: emptyDocumentJson.scheduleData.calendars.map((calendar) => ({
        ...calendar,
        uid: calendarUid,
        weekDays: calendar.weekDays.map((day) => ({
          dayType: day.dayType as 1 | 2 | 3 | 4 | 5 | 6 | 7,
          dayWorking: day.dayWorking,
          ...(day.dayWorking ? { workingTimes: hours } : {}),
        })),
      })),
      tasks: [{
        ...task,
        name: `Task ${task.uid}`,
        milestone: false,
        siblingIndex: 0,
        grs: {
          style: blankTaskStyle(false),
          taskGroupId: rowId,
          ...(startSlopeElapsedMinutes === undefined ? {} : { startSlopeElapsedMinutes }),
        },
      }],
      taskGroups: [{ id: rowId, name: 'Row', siblingIndex: 0, showMode: 'automatic' }],
    },
  }
  return readJson(jsonFromDocument(draft))
}

export function reopenVerdict(document: Document) {
  const text = jsonFromDocument(document)
  return validateImportedDocument({
    document: readJson(text),
    byteLength: new TextEncoder().encode(text).byteLength,
    emptyRowTaskUids: [], fileFormat: 'grsJson',
  })
}

export const CALM = {
  isGestureInFlight: false,
  isEditingInPlace: false,
  isQuestionAsked: false,
  isDeliveringNotices: false,
}
export const HISTORY_LIMITS = { maxSteps: 30, maxTotalSizeBytes: 1024 * 1024 }
export const WRITE = {
  defaultTaskGroupName: 'Row',
  newTaskGroupId: rowIdOf(999),
  moment: CALM,
}
export const STAMP = { editedBy: 'repro', updatedAt: '2026-12-28T08:30:00Z' }

export function hold(document: Document) {
  let held: HeldDocument = { document, history: { done: [], undone: [] } }
  return {
    read: () => held,
    replace: (next: HeldDocument) => { held = next },
  }
}

export const audience = { deliver: () => undefined }

export function apply(holder: ReturnType<typeof hold>, command: DocumentCommand) {
  return applyDocumentChange({
    ...WRITE,
    ...STAMP,
    expectedStamp: holder.read().document.documentStamp,
    commands: [command],
    historyLimits: HISTORY_LIMITS,
    settingsLimits: { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 },
  }, holder, audience)
}

export function applyBatch(holder: ReturnType<typeof hold>, commands: readonly DocumentCommand[]) {
  return applyDocumentChange({
    ...WRITE,
    ...STAMP,
    expectedStamp: holder.read().document.documentStamp,
    commands,
    historyLimits: HISTORY_LIMITS,
    settingsLimits: { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 },
  }, holder, audience)
}

export function standInFile(name: string, initialText: string, written: string[], beforeClose?: () => Promise<void>) {
  let text = initialText
  const handle: FileHandle = {
    kind: 'file',
    name,
    getFile: async () => {
      const bytes = new TextEncoder().encode(text)
      return { name, size: bytes.byteLength, arrayBuffer: async () => bytes.buffer }
    },
    queryPermission: async () => 'granted',
    requestPermission: async () => 'granted',
    createWritable: async () => {
      let next = ''
      return {
        write: async (bytes) => { next += new TextDecoder().decode(bytes) },
        close: async () => {
          await beforeClose?.()
          text = next
          written.push(name)
        },
        abort: async () => undefined,
      }
    },
  }
  return { handle, text: () => text }
}

export async function openedStage(destinationName: string, beforeClose?: () => Promise<void>) {
  const written: string[] = []
  const original = standInFile('A.json', jsonFromDocument(documentOf('A', {
    uid: 10, start: START, finish: FINISH,
  })), written, beforeClose)
  const destination = standInFile(destinationName, '', written)
  const savePicker = vi.fn(async () => destination.handle)
  const opens: FileHandle[] = []
  const store = fileSystemAccessFileStore({
    openFilePicker: async () => [opens.shift() ?? original.handle],
    saveFilePicker: savePicker,
    dropSurface: { addEventListener: () => undefined },
  })
  const waiting: FrameRequestCallback[] = []
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => waiting.push(callback))
  let view: ScreenView | undefined
  let part: ScreenPart | null = null
  const empty = readJson(JSON.stringify(emptyDocumentJson))
  const loop = frameLoop(
    { showBeneathPicture: () => undefined, showMarqueeOverlaySvg: () => undefined },
    structuredClone(empty),
    { width: 1400, height: 800, appHeaderHeight: 56, scrollbarThickness: 8 },
    {
      language: 'en',
      surface: {
        showScreenView: (next) => { view = next },
        readFieldCommit: () => null,
        readScreenPartAt: () => part,
      },
    },
    store, undefined, undefined, undefined, undefined, undefined, empty,
  )

  const frames = () => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
      for (const callback of waiting.splice(0)) callback(turn)
    }
  }
  const flush = async () => {
    frames()
    await new Promise<void>((resolve) => setTimeout(resolve, 0))
    frames()
    await new Promise<void>((resolve) => setTimeout(resolve, 0))
    frames()
  }
  const last = () => {
    if (view === undefined) throw new Error('No screen view was drawn')
    return view
  }
  const modifiers = { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false }
  const key = async (key: string, isCtrlPressed = false) => {
    loop.receiveInput({ kind: 'key', key, modifiers: { ...modifiers, isCtrlPressed } })
    await flush()
  }
  const press = async (name: string, entry: ScreenPart['entry'], answer?: string) => {
    part = {
      part: name, entry, format: null, taskGroupId: null, resourceUid: null,
      dividerPanel: null, notificationDismissKey: null,
      ...(answer === undefined ? {} : { confirmationAnswer: answer }),
    }
    for (const phase of ['down', 'up'] as const) {
      loop.receiveInput({ kind: 'pointer', phase, button: 'left', x: 500, y: 300, modifiers, clickCount: 1 })
      frames()
    }
    part = null
    await flush()
  }
  const replace = async () => {
    if (last().openModal?.surface === 'MSPDI Import Limitations Dialog') await press('MSPDI Import Limitations Dialog', null, 'proceed')
    expect(last().openModal?.surface).toBe('Open As Dialog')
    await press('Open As Dialog', 'IC-71')
    if (last().confirmation !== null) await press('Confirmation Message', null, 'proceed')
    expect(last().openModal).toBeNull()
  }

  await flush()
  await key('O', true)
  await replace()
  expect(loop.document().scheduleData.project?.title).toBe('A')
  expect(loop.hasUnsavedEdits()).toBe(false)
  expect(await store.readOpenedFileState()).toEqual({ kind: 'writable', fileName: 'A.json' })

  const api = installAgentApi({
    ...loop.agentApiSeams(), writerName: 'repro', schemaVersion: empty.grsJsonVersion,
  })
  return { api, loop, written, original, destination, savePicker, key, replace, flush, last, opens }
}
