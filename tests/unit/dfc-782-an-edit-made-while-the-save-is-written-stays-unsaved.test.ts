// File: dfc-782-an-edit-made-while-the-save-is-written-stays-unsaved.test: Unit tests: DFC-782 -- an edit that lands while a save is still being written stays unsaved.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { specTable } from '../contract/spec-table'
import type {
  FileStore,
  FileWriting,
  OpenedFileState,
} from '../../src/adapter/file-gateway/file-gateway'
import type {
  InputModifiers,
  KeyInput,
} from '../../src/adapter/input-command-translator/input-command-translator'
import type {
  DisplayLanguage,
  ScreenPart,
  ScreenSurface,
  ScreenView,
} from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import {
  frameLoop,
  type FrameEnvironment,
  type FrameLoop,
  type ScreenWiring,
} from '../../src/framework/single-html-shell/frame-loop'
import { heldDocumentOf } from '../fixtures/grs-json-file-document'

const T_036 = specTable('T-036')
const T_036_ASSIGNMENT = 1

const cellOf = (table: { rows: readonly { id: string; cells: readonly string[] }[] }, id: string, at: number): string => {
  const row = table.rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`no row ${id}`)
  const cell = row.cells[at]
  if (cell === undefined) throw new Error(`row ${id} has no cell ${at}`)
  return cell
}

const keyOf = (id: string): KeyInput => {
  const parts = (cellOf(T_036, id, T_036_ASSIGNMENT).split(/[\/\uff0f]/)[0] ?? '')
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

const SK_6 = keyOf('SK-6')
const SK_7 = keyOf('SK-7')
const SK_11 = keyOf('SK-11')

const TEMPLATE = heldDocumentOf(JSON.parse(
  readRepoFile(
    join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'),
    'utf8',
  ),
)) as Record<string, unknown>

const templateDocument = (): Document => structuredClone(TEMPLATE) as unknown as Document

const firstTaskUid = (document: Document): number => {
  const uid = (document as unknown as { scheduleData: { tasks: { uid: number }[] } }).scheduleData.tasks[0]
    ?.uid
  if (uid === undefined) throw new Error('FR-027 template carries no Task to edit')
  return uid
}

const firstTaskName = (document: Document): string =>
  String(
    (document as unknown as { scheduleData: { tasks: { name: unknown }[] } }).scheduleData.tasks[0]?.name,
  )

const SCREEN: FrameEnvironment = {
  width: 1400,
  height: 800,
  appHeaderHeight: 56,
  scrollbarThickness: 8,
}

const realRaf = (globalThis as unknown as { requestAnimationFrame?: unknown })
  .requestAnimationFrame

interface Host {
  readonly surface: { showBeneathPicture(picture: unknown, shift: unknown): void; showMarqueeOverlaySvg(svg: string): void }
  runAnimationFrames(): void
}

function host(): Host {
  const waiting: ((time: number) => void)[] = []
  ;(globalThis as unknown as { requestAnimationFrame: unknown }).requestAnimationFrame = (
    callback: (time: number) => void,
  ): number => {
    waiting.push(callback)
    return waiting.length
  }
  return {
    surface: { showMarqueeOverlaySvg: () => undefined, showBeneathPicture: () => undefined },
    runAnimationFrames: () => {
      for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
        for (const callback of waiting.splice(0, waiting.length)) callback(turn)
      }
    },
  }
}

interface ScreenPane {
  readonly wiring: ScreenWiring
  drawAt(part: ScreenPart | null): void
  commitField(value: unknown): void
  last(): ScreenView
}

function screenPane(language: DisplayLanguage = 'ja'): ScreenPane {
  const views: ScreenView[] = []
  let part: ScreenPart | null = null
  let commit: unknown = null
  const surface: ScreenSurface = {
    showScreenView: (view) => {
      views.push(view)
    },
    readFieldCommit: () => {
      const one = commit
      commit = null
      return one as never
    },
    readScreenPartAt: () => part,
  }
  return {
    wiring: { surface, language },
    drawAt: (next) => {
      part = next
    },
    commitField: (value) => {
      commit = value
    },
    last: () => {
      const view = views[views.length - 1]
      if (view === undefined) throw new Error('the surface was given no description')
      return view
    },
  }
}

interface WriteSeen {
  readonly road: 'overwriteOpenedFile' | 'writeChosenFile'
  readonly text: string
  finish(): void
  fail(): void
}

interface StoreProbe {
  readonly store: FileStore
  readonly writes: WriteSeen[]
}

// Why: a write answers only when the case says so, so an edit can land between SK-11 and its end.
function fileStore(opened: OpenedFileState): StoreProbe {
  const writes: WriteSeen[] = []
  const held = (road: WriteSeen['road'], bytes: Uint8Array, fileName: string): Promise<FileWriting> =>
    new Promise<FileWriting>((resolve) => {
      writes.push({
        road,
        text: new TextDecoder().decode(bytes),
        finish: () => resolve({ ok: true, openedFile: { kind: 'writable', fileName } }),
        fail: () => resolve({ ok: false, fault: { reason: 'noOpenedFile', what: 'this case fails the write' } }),
      })
    })
  const store: FileStore = {
    readFileToOpen: async () => ({
      ok: false,
      fault: { reason: 'noOpenedFile', what: 'these cases open nothing' },
    }),
    adoptFileReadToOpen: () => undefined,
    forgetOpenedFile: () => undefined,
    readOpenedFileState: async () => opened,
    restoreOpenedFilePermission: async () => opened,
    overwriteOpenedFile: (bytes) =>
      held('overwriteOpenedFile', bytes, opened.kind === 'none' ? 'unopened' : opened.fileName),
    writeChosenFile: (write) => held('writeChosenFile', write.bytes, write.suggestedFileName),
  }
  return { store, writes }
}

async function settle(): Promise<void> {
  for (let turn = 0; turn < 16; turn += 1) await Promise.resolve()
  await new Promise((resolve) => setTimeout(resolve, 0))
}

const NO_MODIFIERS: InputModifiers = { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false }

const ENTER: KeyInput = { kind: 'key', key: 'Enter', modifiers: { ...NO_MODIFIERS } }

interface Stage {
  readonly loop: FrameLoop
  readonly files: StoreProbe
  press(key: KeyInput): Promise<void>
  rename(text: string): Promise<void>
  finishWrite(): Promise<void>
  failWrite(): Promise<void>
}

interface Origin {
  readonly isStartedFromTemplate?: boolean
  prepare?(document: Document): void
}

async function stage(opened: OpenedFileState, origin: Origin = {}): Promise<Stage> {
  const pane = host()
  const screen = screenPane()
  const files = fileStore(opened)
  const document = templateDocument()
  const uid = firstTaskUid(document)
  origin.prepare?.(document)
  const loop = frameLoop(
    pane.surface,
    document,
    SCREEN,
    screen.wiring,
    files.store,
    undefined,
    undefined,
    origin.isStartedFromTemplate,
  )
  const turn = async (): Promise<void> => {
    await settle()
    pane.runAnimationFrames()
  }
  pane.runAnimationFrames()
  await turn()

  const press = async (key: KeyInput): Promise<void> => {
    loop.receiveInput(key as never)
    pane.runAnimationFrames()
    await turn()
  }
  return {
    loop,
    files,
    press,
    rename: async (text) => {
      screen.commitField({ row: 'PR-1', key: { holder: 'task', uid, column: 'name' }, text })
      await press(ENTER)
    },
    finishWrite: async () => {
      const write = files.writes[files.writes.length - 1]
      if (write === undefined) throw new Error('the store was asked to write nothing')
      write.finish()
      await turn()
    },
    failWrite: async () => {
      const write = files.writes[files.writes.length - 1]
      if (write === undefined) throw new Error('the store was asked to write nothing')
      write.fail()
      await turn()
    },
  }
}

afterEach(() => {
  if (realRaf === undefined) {
    delete (globalThis as unknown as { requestAnimationFrame?: unknown }).requestAnimationFrame
  } else {
    ;(globalThis as unknown as { requestAnimationFrame: unknown }).requestAnimationFrame = realRaf
  }
})

const NAME_A = 'Name standing when the save began'
const NAME_B = 'Name typed while the save was written'

// Why: A is named before SK-11 and B while the write waits, so the written text tells them apart.
async function editedDuringTheWrite(opened: OpenedFileState, origin: Origin = {}): Promise<Stage> {
  const built = await stage(opened, origin)
  await built.rename(NAME_A)
  await built.press(SK_11)
  expect(built.files.writes.length, 'SK-11 did not reach the file store').toBe(1)
  await built.rename(NAME_B)
  expect(firstTaskName(built.loop.document()), 'the edit during the write was blocked').toBe(NAME_B)
  await built.finishWrite()
  return built
}

const OPENED: OpenedFileState = { kind: 'writable', fileName: 'plan-a.json' }

// Spec: FR-100, IMPS-979, IMPS-981, CS-4, SX-1, T-290
describe('DFC-782 -- the unsaved mark when an edit lands while the save is written', () => {
  it('SX-1: a save with no edit in between clears the unsaved mark after one write', async () => {
    const built = await stage(OPENED)
    await built.rename(NAME_A)
    expect(built.loop.hasUnsavedEdits()).toBe(true)

    await built.press(SK_11)
    await built.finishWrite()

    expect(built.files.writes.map((one) => one.road)).toEqual(['overwriteOpenedFile'])
    expect(built.loop.hasUnsavedEdits()).toBe(false)
  })

  it('CS-4: an edit during the write is not in the written file and stays unsaved', async () => {
    const built = await editedDuringTheWrite(OPENED)

    expect(built.files.writes.length).toBe(1)
    expect(built.files.writes[0]?.text).toContain(NAME_A)
    expect(built.files.writes[0]?.text).not.toContain(NAME_B)
    expect(firstTaskName(built.loop.document())).toBe(NAME_B)
    expect(built.loop.hasUnsavedEdits()).toBe(true)
  })

  it('IMPS-979: undo back to the written document clears the mark and redo raises it', async () => {
    const built = await editedDuringTheWrite(OPENED)

    await built.press(SK_6)
    expect(firstTaskName(built.loop.document()), 'undo did not return to A').toBe(NAME_A)
    expect(built.loop.hasUnsavedEdits(), 'the document is again the one in the file').toBe(false)

    await built.press(SK_7)
    expect(firstTaskName(built.loop.document()), 'redo did not return to B').toBe(NAME_B)
    expect(built.loop.hasUnsavedEdits()).toBe(true)
  })

  it('CS-4: with no file opened, an edit during the chosen-file write stays unsaved', async () => {
    const built = await editedDuringTheWrite({ kind: 'none' })

    expect(built.files.writes.map((one) => one.road)).toEqual(['writeChosenFile'])
    expect(built.files.writes[0]?.text).toContain(NAME_A)
    expect(built.files.writes[0]?.text).not.toContain(NAME_B)
    expect(firstTaskName(built.loop.document())).toBe(NAME_B)
    expect(built.loop.hasUnsavedEdits()).toBe(true)
  })
})

// Spec: FR-100, CS-4, IMPS-979, DFC-782
describe('DFC-782 -- more roads of an edit during the write', () => {
  it('FR-100: a failed write keeps the unsaved mark whether or not an edit landed during it', async () => {
    const built = await stage(OPENED)
    await built.rename(NAME_A)
    await built.press(SK_11)
    await built.rename(NAME_B)
    await built.failWrite()

    expect(built.loop.hasUnsavedEdits()).toBe(true)
    expect(firstTaskName(built.loop.document())).toBe(NAME_B)
  })

  it('CS-4: two edits during the write stay unsaved and only the first name is in the file', async () => {
    const built = await stage(OPENED)
    await built.rename(NAME_A)
    await built.press(SK_11)
    await built.rename(NAME_B)
    await built.rename('Second name typed while the save was written')
    await built.finishWrite()

    expect(built.files.writes[0]?.text).toContain(NAME_A)
    expect(built.files.writes[0]?.text).not.toContain('Second name')
    expect(built.loop.hasUnsavedEdits()).toBe(true)

    await built.press(SK_6)
    await built.press(SK_6)
    expect(firstTaskName(built.loop.document())).toBe(NAME_A)
    expect(built.loop.hasUnsavedEdits(), 'undo to the written document clears the mark').toBe(false)
  })
})

interface WrittenSettings {
  readonly scrollPosition?: { readonly type?: string }
  readonly verticalZoom?: { readonly automaticallyShownDepth?: number }
}

const writtenSettings = (text: string): WrittenSettings =>
  (JSON.parse(text) as { documentSettings: WrittenSettings }).documentSettings

const heldSettings = (built: Stage): WrittenSettings =>
  (built.loop.document() as unknown as { documentSettings: WrittenSettings }).documentSettings

interface Situation {
  readonly title: string
  readonly opened: OpenedFileState
  readonly origin: Origin
  // Why: proves the stage really makes the written document differ from the held one.
  expectWrittenApartFromHeld(built: Stage, text: string): void
}

const SITUATIONS: readonly Situation[] = [
  {
    title: 'OP-10: a document started from the startup template',
    opened: { kind: 'none' },
    origin: { isStartedFromTemplate: true },
    expectWrittenApartFromHeld: (built, text) => {
      expect(writtenSettings(text).scrollPosition?.type, 'the written copy has no place').toBe('fixed')
      expect(heldSettings(built).scrollPosition?.type, 'the held document took the place').not.toBe(
        'fixed',
      )
    },
  },
  {
    title: 'JDG-3669: a document with no automaticallyShownDepth',
    opened: OPENED,
    origin: {
      prepare: (document) => {
        const zoom = (document as unknown as { documentSettings: WrittenSettings }).documentSettings
          .verticalZoom as { automaticallyShownDepth?: number }
        delete zoom.automaticallyShownDepth
      },
    },
    expectWrittenApartFromHeld: (built, text) => {
      expect(writtenSettings(text).verticalZoom?.automaticallyShownDepth).toBeGreaterThanOrEqual(1)
      expect(heldSettings(built).verticalZoom?.automaticallyShownDepth).toBeUndefined()
    },
  },
]

// Spec: OP-10, JDG-3669, IMPS-977, IMPS-979, SX-1, SK-11, DFC-782
describe.each(SITUATIONS)('DFC-782 -- $title', ({ opened, origin, expectWrittenApartFromHeld }) => {
  const save = async (built: Stage): Promise<void> => {
    const before = built.files.writes.length
    await built.press(SK_11)
    expect(built.files.writes.length, 'SK-11 did not reach the file store').toBe(before + 1)
    await built.finishWrite()
  }

  it('SX-1: a save with no edit in between clears the unsaved mark', async () => {
    const built = await stage(opened, origin)
    await built.rename(NAME_A)
    expect(built.loop.hasUnsavedEdits()).toBe(true)

    await save(built)

    expectWrittenApartFromHeld(built, built.files.writes[0]?.text ?? '')
    expect(built.loop.hasUnsavedEdits()).toBe(false)
  })

  it('IMPS-977: a second save with no edit leaves nothing unsaved', async () => {
    const built = await stage(opened, origin)
    await built.rename(NAME_A)
    await save(built)

    await save(built)

    expect(built.loop.hasUnsavedEdits()).toBe(false)
  })

  it('IMPS-979: undo back to the saved document clears the mark and redo raises it', async () => {
    const built = await stage(opened, origin)
    await built.rename(NAME_A)
    await save(built)
    await built.rename(NAME_B)
    expect(built.loop.hasUnsavedEdits()).toBe(true)

    await built.press(SK_6)
    expect(firstTaskName(built.loop.document()), 'undo did not return to A').toBe(NAME_A)
    expect(built.loop.hasUnsavedEdits(), 'the document is again the saved one').toBe(false)

    await built.press(SK_7)
    expect(firstTaskName(built.loop.document()), 'redo did not return to B').toBe(NAME_B)
    expect(built.loop.hasUnsavedEdits()).toBe(true)
  })

  it('DFC-782: an edit made while the write waits stays unsaved', async () => {
    const built = await editedDuringTheWrite(opened, origin)

    expect(built.files.writes[0]?.text).toContain(NAME_A)
    expect(built.files.writes[0]?.text).not.toContain(NAME_B)
    expect(firstTaskName(built.loop.document())).toBe(NAME_B)
    expect(built.loop.hasUnsavedEdits()).toBe(true)
  })
})
