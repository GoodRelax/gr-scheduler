// File: cr-610-file-flow-stage: CR-610 / CR-611 / CR-612 / CR-619: the shared bench the spec-only file-flow cases drive the shell through.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, expect } from 'vitest'

import type { Clipboard } from '../../src/adapter/clipboard-gateway/clipboard'
import { documentFromJson, jsonFromDocument, type AppShellSource } from '../../src/adapter/document-codec/document-codec'
import {
  EMBEDDED_DOCUMENT_ELEMENT_ID,
  STARTUP_TEMPLATE_ELEMENT_ID,
} from '../../src/framework/single-html-shell/document-file-flow'
import type { Rasterizer } from '../../src/adapter/image-exporter/rasterizer'
import type {
  HumanInput,
  InputModifiers,
  KeyInput,
} from '../../src/adapter/input-command-translator/input-command-translator'
import type {
  ScreenPart,
  ScreenSurface,
  ScreenView,
} from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import type { ScreenTheme } from '../../src/framework/dom-screen-surface/dom-screen-surface'
import {
  fileSystemAccessFileStore,
  type DropEvent,
  type DroppedItem,
  type FileHandle,
  type FileSystemAccessEnvironment,
  type ReadableFile,
  type WritableFileStream,
} from '../../src/framework/file-system-access-file-store/file-system-access-file-store'
import { frameLoop, type FrameLoop } from '../../src/framework/single-html-shell/frame-loop'
import { surfaceOf, wire, type FakeElement, type Stage as DomStage } from '../fixtures/fake-browser'
import { blankTaskStyle } from '../../src/entity/document-model/schedule/schedule'
import { pointerOf, SCREEN } from '../unit/cr-541-stage'
import { bare, specTable, unbroken, type SpecTable } from './spec-table'
import { readStateMachineView } from './state-machine-manuscript'

export const REQUIREMENTS = unbroken(
  readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'),
)
export const DESIGN = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '05-07-design.md'), 'utf8'))
export const STATE_MACHINES_SOURCE = readStateMachineView() as { readonly regions: readonly Record<string, any>[] }
export { SETTINGS_SOURCE, settingNumber, settingRow } from '../fixtures/setting-number'
export const SPEC_WORDS = JSON.parse(
  readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8'),
) as Record<string, any>
export const TEMPLATE_TEXT = readRepoFile(
  join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'),
  'utf8',
)
// Why: the shell hands the frame loop the bundled empty document for FR-095; the bench hands the same file.
const EMPTY_DOCUMENT_TEXT = readRepoFile(
  join(process.cwd(), 'src', 'framework', 'single-html-shell', 'empty-document.json'),
  'utf8',
)

export function cellOf(table: SpecTable, id: string, at: number): string {
  const cell = table.rows.find((one) => one.id === id)?.cells[at]
  if (cell === undefined) throw new Error(`table ${table.id} has no cell ${at} in row ${id}`)
  return cell
}

// Spec: T-036
export function keyOfRow(id: string): KeyInput {
  const parts = (cellOf(specTable('T-036'), id, 1).split(/[/／]/)[0] ?? '')
    .replace(/`/g, '')
    .replace(/＋/g, '+')
    .split('+')
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
  const last = parts[parts.length - 1]
  if (last === undefined) throw new Error(`table T-036 row ${id} states no assignment`)
  const named = (name: string): boolean => parts.slice(0, -1).includes(name)
  return {
    kind: 'key',
    key: last,
    modifiers: {
      isCtrlPressed: named('Ctrl'),
      isShiftPressed: named('Shift'),
      isAltPressed: named('Alt'),
      isMetaPressed: named('Cmd'),
    } satisfies InputModifiers,
  }
}

// Spec: T-103, W-4
export function partName(id: string): string {
  const row = specTable('T-103').rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table T-103 has no row ${id}`)
  return bare(row.cells[0] ?? '')
}

// Spec: T-109
export function surfaceOfEntrance(id: string): string {
  return bare(cellOf(specTable('T-109'), id, 0))
}

// Spec: T-233, FR-038
export function reasonWords(specTableRowId: string): { text: { ja: string; en: string } } {
  const found = (SPEC_WORDS['reasons'] as any[]).find((one) => one.specTableRowId === specTableRowId)
  if (found === undefined) throw new Error(`display-words.json has no reason ${specTableRowId}`)
  return found
}

export function templateDocument(): Document {
  const read = documentFromJson(TEMPLATE_TEXT)
  if (!read.ok) throw new Error(`the bundled template is not GRS JSON: ${JSON.stringify(read.faults)}`)
  return read.document
}

// Spec: FR-095, T-342
function shippedEmptyDocument(): Document {
  const read = documentFromJson(EMPTY_DOCUMENT_TEXT)
  if (!read.ok) throw new Error(`the bundled empty document is not GRS JSON: ${JSON.stringify(read.faults)}`)
  return read.document
}

// Spec: IF-8, IO-7, FR-067
// Why: stands in for the shell's own AppShellSource, so it names the containers the shell names.
export function shellAppSource(html: string): AppShellSource {
  return {
    readAppShell: async () => ({
      ok: true,
      appShell: {
        html,
        embeddedDocumentElementId: EMBEDDED_DOCUMENT_ELEMENT_ID,
        omittedElementIds: [STARTUP_TEMPLATE_ELEMENT_ID],
      },
    }),
  }
}

export function oneTaskGroupDocument(title: string, rowId: string, uid: number): Document {
  const template = JSON.parse(TEMPLATE_TEXT) as Record<string, any>
  const { statusDate: _statusDate, ...project } = structuredClone(template['scheduleData'].project) as Record<string, unknown>
  const draft = {
    '$schema': template['$schema'],
    grsJsonVersion: template['grsJsonVersion'],
    documentStamp: structuredClone(template['documentStamp']),
    documentSettings: structuredClone(template['documentSettings']),
    scheduleData: {
      scheduleDataTimeZone: structuredClone(template['scheduleData'].scheduleDataTimeZone),
      highestIssuedUid: 100,
      project: { ...project, title },
      calendars: structuredClone(template['scheduleData'].calendars),
      tasks: [
        {
          uid,
          name: `Task ${uid}`,
          start: '2026-04-06T08:00:00',
          finish: '2026-04-10T17:00:00',
          milestone: false,
          siblingIndex: 0,
          grs: { style: blankTaskStyle(false), taskGroupId: rowId },
        },
      ],
      taskGroups: [{ id: rowId, name: 'row 1', siblingIndex: 0, showMode: 'automatic' }],
    },
  }
  const read = documentFromJson(jsonFromDocument((draft) as never))
  if (!read.ok) throw new Error(`the bench document is not GRS JSON: ${JSON.stringify(read.faults)}`)
  return read.document
}

export const HERE_TASK_GROUP = 'aaaaaaaa-0000-4000-8000-00000000000a'
export const THERE_TASK_GROUP = 'bbbbbbbb-0000-4000-8000-00000000000b'
export const here = (): Document => oneTaskGroupDocument('Here', HERE_TASK_GROUP, 1)
export const there = (): Document => oneTaskGroupDocument('There', THERE_TASK_GROUP, 11)

export const UTF8 = new TextEncoder()
export const jsonBytes = (document: unknown): Uint8Array => UTF8.encode(jsonFromDocument(document as never))

const bufferOf = (bytes: Uint8Array): ArrayBuffer => {
  const copy = new ArrayBuffer(bytes.byteLength)
  new Uint8Array(copy).set(bytes)
  return copy
}

export interface StandInFile {
  readonly name: string
  readonly handle: FileHandle
  bytes(): Uint8Array
}

export type WriteLog = string[]

export function standInFile(name: string, initial: Uint8Array, log: WriteLog): StandInFile {
  let content = initial
  const readable = (): ReadableFile => {
    const at = content
    return { name, size: at.byteLength, arrayBuffer: () => Promise.resolve(bufferOf(at)) }
  }
  const handle: FileHandle = {
    kind: 'file',
    name,
    getFile: () => Promise.resolve(readable()),
    createWritable: (): Promise<WritableFileStream> => {
      const chunks: Uint8Array[] = []
      return Promise.resolve({
        write: (data: BufferSource) => {
          chunks.push(
            data instanceof ArrayBuffer
              ? new Uint8Array(data)
              : new Uint8Array(data.buffer, data.byteOffset, data.byteLength),
          )
          return Promise.resolve()
        },
        close: () => {
          const all = new Uint8Array(chunks.reduce((sum, one) => sum + one.byteLength, 0))
          let at = 0
          for (const one of chunks) {
            all.set(one, at)
            at += one.byteLength
          }
          content = all
          log.push(name)
          return Promise.resolve()
        },
        abort: () => Promise.resolve(),
      })
    },
    queryPermission: () => Promise.resolve('granted' as const),
    requestPermission: () => Promise.resolve('granted' as const),
  }
  return { name, handle, bytes: () => content }
}

export interface StandInBrowser {
  readonly environment: FileSystemAccessEnvironment
  readonly toOpen: (StandInFile | 'closed')[]
  readonly toSave: (StandInFile | 'closed')[]
  readonly openOptions: Record<string, unknown>[]
  readonly saveOptions: Record<string, unknown>[]
  saveQuestions(): number
  drop(file: StandInFile, withHandle?: boolean): void
}

export function standInBrowser(): StandInBrowser {
  const toOpen: (StandInFile | 'closed')[] = []
  const toSave: (StandInFile | 'closed')[] = []
  const openOptions: Record<string, unknown>[] = []
  const saveOptions: Record<string, unknown>[] = []
  const listeners: ((event: DropEvent) => void)[] = []
  const aborted = (): Promise<never> => Promise.reject(new DOMException('aborted', 'AbortError'))
  const environment: FileSystemAccessEnvironment = {
    openFilePicker: (options) => {
      openOptions.push({ ...(options as unknown as Record<string, unknown>) })
      const next = toOpen.shift()
      if (next === undefined || next === 'closed') return aborted()
      return Promise.resolve([next.handle])
    },
    saveFilePicker: (options) => {
      saveOptions.push({ ...(options as unknown as Record<string, unknown>) })
      const next = toSave.shift()
      if (next === undefined || next === 'closed') return aborted()
      return Promise.resolve(next.handle)
    },
    dropSurface: {
      addEventListener: (type, listener) => {
        if (type === 'drop') listeners.push(listener)
      },
    },
  }
  return {
    environment,
    toOpen,
    toSave,
    openOptions,
    saveOptions,
    saveQuestions: () => saveOptions.length,
    drop: (file, withHandle = true) => {
      const item: DroppedItem = {
        kind: 'file',
        getAsFile: () => ({
          name: file.name,
          size: file.bytes().byteLength,
          arrayBuffer: () => Promise.resolve(bufferOf(file.bytes())),
        }),
        getAsFileSystemHandle: () => Promise.resolve(withHandle ? file.handle : null),
      } as DroppedItem
      const event: DropEvent = {
        preventDefault: () => undefined,
        dataTransfer: { types: ['Files'], items: { length: 1, 0: item } },
      } as unknown as DropEvent
      for (const listener of listeners) listener(event)
    },
  }
}

const realRaf = (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame

afterEach(() => {
  const scope = globalThis as { requestAnimationFrame?: unknown }
  if (realRaf === undefined) delete scope.requestAnimationFrame
  else scope.requestAnimationFrame = realRaf
})

export async function settle(): Promise<void> {
  for (let turn = 0; turn < 16; turn += 1) await Promise.resolve()
  await new Promise((resolve) => setTimeout(resolve, 0))
}

export const OPEN_CHOOSER = (): string => partName('U-56')
export const EXPORT_CHOOSER = (): string => partName('U-54')
export const CONFIRMATION = (): string => partName('U-55')

export interface ShellStage {
  readonly loop: FrameLoop
  readonly browser: StandInBrowser
  readonly written: WriteLog
  readonly dom: DomStage | null
  file(name: string, bytes: Uint8Array): StandInFile
  // Why: OK on the MSPDI limitations surface (OP-24, IMPS-1033) unless isLimitationsLeftOpen; cr-949-w4 presses it itself.
  open(file: StandInFile | 'closed', how?: LimitationsHandling): Promise<void>
  drop(file: StandInFile, how?: LimitationsHandling): Promise<void>
  press(surface: string, entry: string | null, extra?: Record<string, unknown>): Promise<void>
  // Why: DFC-4164 -- the pointer goes down now and comes up when the answer is called, whatever stands by then.
  hold(surface: string, entry: string | null, extra?: Record<string, unknown>): Promise<() => Promise<void>>
  exportAs(format: string, destination: StandInFile | 'closed', how?: LimitationsHandling): Promise<void>
  answer(answer: 'proceed' | 'cancel'): Promise<void>
  key(input: KeyInput): Promise<void>
  save(): Promise<void>
  repaint(): Promise<void>
  last(): ScreenView
  domRoot(): FakeElement
}

export interface LimitationsHandling {
  readonly isLimitationsLeftOpen?: boolean
}

export const IMPORT_LIMITATIONS = (): string => partName('U-72')
export const EXPORT_LIMITATIONS = (): string => partName('U-73')

export interface StageOptions {
  readonly language?: 'ja' | 'en'
  readonly document?: Document
  readonly dom?: boolean
  readonly appShell?: AppShellSource
  readonly clipboard?: Clipboard
  readonly rasterizer?: Rasterizer
  // Why: a stand-in for the host's text entries (CR-882 reads the pasted relay address through it).
  readonly readPastedRelayAddress?: () => string
  readonly openInNewTab?: (address: string) => void
}

const THEME: ScreenTheme = { preference: 'light', hue: 214 }

export async function shellStage(options: StageOptions = {}): Promise<ShellStage> {
  const waiting: ((time: number) => void)[] = []
  ;(globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame = (
    callback: (time: number) => void,
  ): number => {
    waiting.push(callback)
    return waiting.length
  }
  const frames = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
      for (const callback of waiting.splice(0, waiting.length)) callback(turn)
    }
  }
  const views: ScreenView[] = []
  let part: ScreenPart | null = null
  const dom = options.dom === true ? wire(THEME, { 'App Header': 37 }) : null
  const drawn = dom === null ? null : surfaceOf(dom)
  const surface: ScreenSurface = {
    showScreenView: (view) => {
      views.push(view)
      drawn?.showScreenView(view)
    },
    readFieldCommit: () => null,
    readScreenPartAt: () => part,
  } as ScreenSurface
  const written: WriteLog = []
  const browser = standInBrowser()
  const store = fileSystemAccessFileStore(browser.environment)
  const loop = frameLoop(
    { showBeneathPicture: () => undefined } as any,
    options.document ?? here(),
    SCREEN,
    { surface, language: options.language ?? 'ja', ...(options.readPastedRelayAddress === undefined ? {} : { readPastedRelayAddress: options.readPastedRelayAddress }), ...(options.openInNewTab === undefined ? {} : { openInNewTab: options.openInNewTab }) },
    store,
    undefined,
    options.clipboard,
    undefined,
    options.rasterizer,
    options.appShell,
    shippedEmptyDocument(),
  )
  const turn = async (): Promise<void> => {
    frames()
    await settle()
    frames()
    await settle()
    frames()
  }
  const last = (): ScreenView => {
    const view = views[views.length - 1]
    if (view === undefined) throw new Error('the surface was given no description')
    return view
  }
  const partOf = (surfaceName: string, entry: string | null, extra: Record<string, unknown>): ScreenPart =>
    ({
      part: surfaceName,
      entry,
      format: null,
      taskGroupId: null,
      resourceUid: null,
      dividerPanel: null,
      notificationDismissKey: null,
      ...extra,
    }) as unknown as ScreenPart
  const press = async (surfaceName: string, entry: string | null, extra: Record<string, unknown> = {}): Promise<void> => {
    part = partOf(surfaceName, entry, extra)
    loop.receiveInput(pointerOf('down', 500, 300))
    frames()
    loop.receiveInput(pointerOf('up', 500, 300))
    frames()
    part = null
    await turn()
  }
  const hold = async (surfaceName: string, entry: string | null, extra: Record<string, unknown> = {}): Promise<() => Promise<void>> => {
    part = partOf(surfaceName, entry, extra)
    loop.receiveInput(pointerOf('down', 500, 300))
    await turn()
    part = null
    return async () => {
      loop.receiveInput(pointerOf('up', 500, 300))
      await turn()
    }
  }
  await turn()
  const acceptLimitations = async (surface: string, how: LimitationsHandling): Promise<void> => {
    if (how.isLimitationsLeftOpen === true || last().openModal?.surface !== surface) return
    await press(surface, null, { confirmationAnswer: 'proceed' })
    await turn()
  }
  const stage: ShellStage = {
    loop,
    browser,
    written,
    dom,
    file: (name, bytes) => standInFile(name, bytes, written),
    open: async (file, how = {}) => {
      browser.toOpen.push(file)
      loop.receiveInput(keyOfRow('SK-10'))
      await turn()
      await acceptLimitations(IMPORT_LIMITATIONS(), how)
    },
    drop: async (file, how = {}) => {
      browser.drop(file)
      loop.fileDropped()
      await turn()
      await acceptLimitations(IMPORT_LIMITATIONS(), how)
    },
    press,
    hold,
    exportAs: async (format, destination, how = {}) => {
      browser.toSave.push(destination)
      await press(surfaceOfEntrance('IC-2'), 'IC-2')
      expect(last().openModal, 'precondition: IC-2 did not raise U-54').not.toBeNull()
      await press(EXPORT_CHOOSER(), null, { format })
      await turn()
      await acceptLimitations(EXPORT_LIMITATIONS(), how)
    },
    answer: async (answer) => {
      await press(CONFIRMATION(), null, { confirmationAnswer: answer })
    },
    key: async (input) => {
      loop.receiveInput(input as HumanInput)
      await turn()
    },
    save: async () => {
      loop.receiveInput(keyOfRow('SK-11'))
      await turn()
    },
    repaint: async () => {
      loop.receiveInput(pointerOf('move', 3, 3))
      await turn()
    },
    last,
    domRoot: () => {
      if (dom === null) throw new Error('this stage was built without the DOM surface')
      return dom.root()
    },
  }
  return stage
}

// Spec: FR-060
export async function stageWithTarget(options: StageOptions = {}): Promise<{ built: ShellStage; mine: StandInFile }> {
  const built = await shellStage(options)
  const mine = built.file('mine.json', new Uint8Array(0))
  built.browser.toSave.push(mine)
  await built.save()
  expect(built.written, 'precondition: the first SK-11 did not write the chosen file').toEqual(['mine.json'])
  await built.save()
  expect(built.written, 'precondition: SK-11 did not write over the chosen file').toEqual([
    'mine.json',
    'mine.json',
  ])
  expect(built.browser.saveQuestions(), 'precondition: the overwrite asked').toBe(1)
  built.written.length = 0
  return { built, mine }
}

export async function closeImportReport(built: ShellStage): Promise<void> {
  if (built.last().openModal?.surface !== partName('U-62')) return
  await built.press(partName('U-62'), null, { isImportReportDismiss: true })
}

// Spec: IC-72, T-290
export async function mergeSomething(built: ShellStage): Promise<void> {
  const theirs = built.file('theirs.json', jsonBytes(there()))
  await built.open(theirs)
  expect(built.last().openModal, 'precondition: SK-10 raised no U-56').not.toBeNull()
  await built.press(OPEN_CHOOSER(), 'IC-72')
  await closeImportReport(built)
  expect(built.last().openModal, 'precondition: IC-72 did not land').toBeNull()
  expect(built.loop.hasUnsavedEdits(), 'precondition: a merge left nothing unsaved').toBe(true)
  built.written.length = 0
}

// Spec: IC-71, QN-5
export async function replaceWith(built: ShellStage, file: StandInFile): Promise<void> {
  await built.open(file)
  expect(built.last().openModal, `precondition: SK-10 raised no U-56 for ${file.name}`).not.toBeNull()
  await built.press(OPEN_CHOOSER(), 'IC-71')
  if (built.last().confirmation !== null) await built.answer('proceed')
  expect(built.last().openModal, 'precondition: IC-71 did not close U-56').toBeNull()
}

// Spec: HS-3
export function sizeSpelling(bytes: number): string {
  return `${(Math.floor((bytes + 50) / 100) / 10).toFixed(1)}[kB]`
}

// Spec: HS-2
export function stampSpelling(iso: string): string {
  const at = new Date(iso)
  const two = (one: number): string => String(one).padStart(2, '0')
  return (
    `${at.getFullYear()}/${two(at.getMonth() + 1)}/${two(at.getDate())} ` +
    `${two(at.getHours())}:${two(at.getMinutes())}:${two(at.getSeconds())}`
  )
}
