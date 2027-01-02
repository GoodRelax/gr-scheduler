// File: cr-645-a-grs-json-read-recounts-the-percent-complete.test: CR-645 as CR-949 left it: GRS JSON holds no percent; reading counts the actual to planned duration percent from the dates and tells no RS-52 (FR-012, IMPS-468).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { documentFromEmbeddedHtml } from '../../src/adapter/document-codec/embedded-html-codec'
import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/json-codec'
import { documentFromMspdi, mspdiFromDocument } from '../../src/adapter/document-codec/mspdi-codec'
import type { ChosenFileWrite, FileReading, FileStore } from '../../src/adapter/file-gateway/file-gateway'
import type { InputModifiers, KeyInput, PointerInput, PointerPhase } from '../../src/adapter/input-command-translator/input-command-translator'
import type { Notification, ScreenPart, ScreenSurface, ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { blankTaskStyle, workingCalendarOf, type Task } from '../../src/entity/document-model/schedule/schedule'
import {
  actualToPlannedDurationPercent,
  actualToPlannedDurationPercentCounterOf,
} from '../../src/use-case/edit-document/actual-to-planned-duration-percent'
import {
  frameLoop,
  type FrameEnvironment,
  type FrameLoop,
  type ScreenWiring,
} from '../../src/framework/single-html-shell/frame-loop'
import { bare, specTable, type SpecRow, type SpecTable } from '../contract/spec-table'
import { grsJsonFileOf, heldDocumentOf } from '../fixtures/grs-json-file-document'

const LAST_SAVED_AT = '2026-10-03T09:00:00'


const TEMPLATE = heldDocumentOf(JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
)) as Record<string, any>

function rowOf(table: SpecTable, id: string): SpecRow {
  const found = table.rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table.id} has no row ${id}`)
  return found
}


// Why: the times GRS writes (T-350), so each day is whole under FR-054's instant reading (CR-710).
const stored = (dayOfMonth: number): string => `2026-01-${String(dayOfMonth).padStart(2, '0')}T08:00:00`
const storedEnd = (dayOfMonth: number): string => `2026-01-${String(dayOfMonth).padStart(2, '0')}T17:00:00`

const ROW = '5c000000-0000-4000-8000-000000000645'

const taskRow = (uid: number, part: Record<string, unknown>): Record<string, unknown> => ({
  uid,
  siblingIndex: uid,
  name: `T${uid}`,
  start: stored(5),
  finish: storedEnd(12),
  milestone: false,
  grs: { style: blankTaskStyle(false), taskGroupId: ROW },
  ...part,
})

const documentObject = (tasks: readonly Record<string, unknown>[]): Record<string, any> => {
  const template = structuredClone(TEMPLATE)
  const { statusDate: _statusDate, ...project } = template.scheduleData.project
  return {
    '$schema': template['$schema'],
    grsJsonVersion: template.grsJsonVersion,
    scheduleData: {
      scheduleDataTimeZone: template.scheduleData.scheduleDataTimeZone,
      sourceFormat: template.scheduleData.sourceFormat,
      importedTopTaskOutlineLevel: template.scheduleData.importedTopTaskOutlineLevel,
      documentMergeCount: template.scheduleData.documentMergeCount,
      highestIssuedUid: 100,
      project,
      calendars: template.scheduleData.calendars,
      tasks,
      taskGroups: [{ id: ROW, name: 'A', siblingIndex: 0, style: { color: { type: 'theme' } } }],
    },
    documentSettings: { ...template.documentSettings, scrollPosition: { type: 'automatic' } },
    documentStamp: template.documentStamp,
  }
}

// Why: Mon 5 Jan to Mon 12 Jan 2026 is a plan of 6 working days (FR-012 since CR-667: both end days count).
const UNSTARTED = taskRow(1, {})
// Why: begun Mon 5, stopped Tue 6 = 2 working days held (FR-011 counts both end days), so round(2 / 6 x 100) = 33.
const RUNNING_33 = taskRow(2, { actualStart: stored(5), actualStop: storedEnd(6) })
// Why: a one-day plan finished in its one day is 100 (FR-012, CR-667).
const POINT_FINISHED = taskRow(3, {
  start: stored(7),
  finish: storedEnd(7),
  actualStart: stored(7),
  actualFinish: storedEnd(7),
})
// Why: a plan Mon 5 .. Fri 9 of 5 working days, stopped Wed 7 = 3 days held, so 60.
const RUNNING_60 = taskRow(5, {
  finish: storedEnd(9),
  actualStart: stored(5),
  actualStop: storedEnd(7),
})

const datesOnlyText = (): string => JSON.stringify(grsJsonFileOf(documentObject([UNSTARTED, RUNNING_33, POINT_FINISHED, RUNNING_60])))

const taskOf = (document: Document, uid: number): Task => {
  const found = (document.scheduleData.tasks ?? []).find((one) => one.uid === uid)
  if (found === undefined) throw new Error(`no Task ${uid}`)
  return found
}

// Spec: UF-75
const percentOf = (document: Document, uid: number): number =>
  actualToPlannedDurationPercent(workingCalendarOf(document.scheduleData), taskOf(document, uid))

const greatest = (): string => TEMPLATE['grsJsonVersion'] as string

// Why: the document a test opens over; built from the bundled template so it is accepted as is.
function currentDocument(): Document {
  const parsed = structuredClone(TEMPLATE) as { scheduleData: Record<string, unknown> }
  parsed.scheduleData['sourceFormat'] ??= 'grs'
  const read = documentFromJson(jsonFromDocument((parsed) as never), greatest())
  if (!read.ok) throw new Error('the bundled template was refused')
  return read.document
}

describe('CR-645 the clauses as the manuscript holds them after CR-949', () => {
  // Spec: FR-012, IMPS-468
  it('IMPS-468: a GRS JSON read counts the percent from the dates and the calendar, and tells no RS-52', () => {
    const cells = rowOf(specTable('T-398'), 'IMPS-468').cells.join(' | ')
    expect(cells).toContain('`GRS` は文書の日付とプロジェクトカレンダーから予実期間比を求めること')
    expect(cells).toContain('`GRS` は、文書を開いたときの計算を `RS-52` で知らせないこと。')
  })

  // Spec: RS-52, IMPS-465
  it('RS-52 (NT-3): the reason names a calendar edit only, not a GRS JSON read', () => {
    const row = rowOf(specTable('T-233'), 'RS-52')
    expect(bare(row.by['作法'] ?? '')).toBe('NT-3')
    expect(row.cells.join(' | ')).toContain('プロジェクトカレンダーを編集して')
    expect(row.cells.join(' | ')).not.toContain('`GRS JSON` を読んだとき')
  })
})

describe('FR-012: documentFromJson gives a document whose percent is counted from the dates', () => {
  const read = documentFromJson(datesOnlyText(), greatest())
  if (!read.ok) throw new Error(`refused: ${JSON.stringify(read.faults).slice(0, 400)}`)

  // Spec: IMPS-459
  it('an unstarted Task reads as 0', () => {
    expect(percentOf(read.document, 1)).toBe(0)
  })

  // Spec: IMPS-468
  it('a running Task reads as its worked days over its plan, 33', () => {
    expect(percentOf(read.document, 2)).toBe(33)
  })

  it('a finished one-day Task reads as 100', () => {
    expect(percentOf(read.document, 3)).toBe(100)
  })

  it('a Task stopped after 3 of 5 planned days reads as 60', () => {
    expect(percentOf(read.document, 5)).toBe(60)
  })

  // Spec: FR-012, IMPS-459
  // Why: No percent is stored, so a write and a read give the same document.
  it('a document written and read again holds no percent key and counts the same percents', () => {
    const written = jsonFromDocument((read.document) as never)
    expect(written).not.toContain('percentComplete')
    expect(written).not.toContain('actualToPlannedDurationPercent')
    const again = documentFromJson(written, greatest())
    if (!again.ok) throw new Error('the written document was refused')
    expect([1, 2, 3, 5].map((uid) => percentOf(again.document, uid))).toEqual([0, 33, 100, 60])
  })

  // Spec: IMPS-475, IMPS-476
  // Why: the per-document counter the search and the report read is the same formula as the one-Task call.
  it('the counter of a whole document gives every Task the percent of the one-Task call', () => {
    const counted = actualToPlannedDurationPercentCounterOf(read.document.scheduleData)
    const uids = [1, 2, 3, 5]
    expect(uids.map((uid) => counted(taskOf(read.document, uid)))).toEqual(uids.map((uid) => percentOf(read.document, uid)))
  })
})

describe('FR-012 / IO-7: a GRS JSON embedded in a single .html counts the same percent', () => {
  // Spec: IMPS-468, IO-7
  it('the embedded document reads with the same percents', () => {
    const html = `<!doctype html><html><head></head><body><script type="application/json" id="grs-document">${datesOnlyText()}</script></body></html>`
    const read = documentFromEmbeddedHtml(html, ['grs-document'], greatest())
    if (!read.ok) throw new Error(`refused: ${JSON.stringify(read).slice(0, 400)}`)
    expect([1, 2, 3, 5].map((uid) => percentOf(read.document, uid))).toEqual([0, 33, 100, 60])
  })
})

describe('FR-012 / FR-021: an MSPDI read counts the percent from the dates it reads', () => {
  // Spec: IMPS-469
  it('an unstarted Task with no actuals reads as 0', () => {
    const source = documentObject([UNSTARTED]) as unknown as Document
    const text = mspdiFromDocument(source, LAST_SAVED_AT).text
    const read = documentFromMspdi(text, source)
    if (!read.ok) throw new Error(`refused: ${JSON.stringify(read.faults).slice(0, 400)}`)
    expect(percentOf(read.document, 1)).toBe(0)
  })
})

const T_036: SpecTable = specTable('T-036')
const T_103: SpecTable = specTable('T-103')

function keyOf(id: string): KeyInput {
  const cell = rowOf(T_036, id).by['割当'] ?? ''
  const first = cell.split('／')[0] ?? ''
  const parts = [...first.matchAll(/`([^`]+)`/g)].map((span) => span[1] ?? '')
  const last = parts[parts.length - 1]
  if (last === undefined) throw new Error(`table T-036 row ${id} states no assignment`)
  const named = (name: string): boolean => parts.slice(0, -1).includes(name)
  return {
    kind: 'key',
    key: last,
    modifiers: { isCtrlPressed: named('Ctrl'), isShiftPressed: named('Shift'), isAltPressed: named('Alt'), isMetaPressed: named('Cmd') } satisfies InputModifiers,
  }
}

function partNameOf(id: string): string {
  const name = bare(rowOf(T_103, id).by['確定名（英）'] ?? '')
  if (name === '') throw new Error(`table T-103 row ${id} names no UI part`)
  return name
}

interface ReasonEntry {
  readonly specTableRowId: string
  readonly text: { readonly ja: string; readonly en: string }
}

function reasonTextOf(specTableRowId: string): string {
  const path = join(process.cwd(), 'src', 'adapter', 'screen-renderer', 'display-words.json')
  const raw = JSON.parse(readRepoFile(path, 'utf8')) as { reasons: ReasonEntry[] }
  const found = raw.reasons.find((each) => each.specTableRowId === specTableRowId)
  if (found === undefined) throw new Error(`the dictionary holds no row ${specTableRowId}`)
  return found.text.ja
}

const SCREEN: FrameEnvironment = { width: 1000, height: 700, appHeaderHeight: 56, scrollbarThickness: 8 }
const NO_MODIFIERS: InputModifiers = { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false }
const realRaf = (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame

afterEach(() => {
  if (realRaf === undefined) {
    delete (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame
  } else {
    ;(globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame = realRaf
  }
})

function frames(): () => void {
  const waiting: ((time: number) => void)[] = []
  ;(globalThis as unknown as { requestAnimationFrame: (callback: (time: number) => void) => number }).requestAnimationFrame =
    (callback) => {
      waiting.push(callback)
      return waiting.length
    }
  return () => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
      for (const callback of waiting.splice(0, waiting.length)) callback(turn)
    }
  }
}

async function settle(): Promise<void> {
  for (let turn = 0; turn < 16; turn += 1) await Promise.resolve()
  await new Promise((resolve) => setTimeout(resolve, 0))
}

const pointer = (phase: PointerPhase): PointerInput => ({
  kind: 'pointer',
  phase,
  button: 'left',
  x: 500,
  y: 300,
  modifiers: NO_MODIFIERS,
  clickCount: 1,
})

interface Opened {
  readonly loop: FrameLoop
  readonly notifications: () => readonly Notification[]
  readonly reportLines: () => readonly { readonly reason: string; readonly count: number | null; readonly text: string }[]
}

// Spec: OP-3, OP-4
async function openedByReplacing(text: string, fileName: string): Promise<Opened> {
  const runFrames = frames()
  const views: ScreenView[] = []
  let part: ScreenPart | null = null
  const surface: ScreenSurface = {
    showScreenView: (view) => {
      views.push(view)
    },
    readFieldCommit: () => null,
    readScreenPartAt: () => part,
  }
  const wiring: ScreenWiring = { surface, language: 'ja' }
  const waiting: ((reading: FileReading) => void)[] = []
  const store: FileStore = {
    readFileToOpen: () => new Promise<FileReading>((resolve) => { waiting.push(resolve) }),
    adoptFileReadToOpen: () => undefined,
    forgetOpenedFile: () => undefined,
    readOpenedFileState: async () => ({ kind: 'none' }),
    restoreOpenedFilePermission: async () => ({ kind: 'none' }),
    overwriteOpenedFile: async () => ({ ok: false, fault: { reason: 'noOpenedFile', what: 'never in a file' } }),
    writeChosenFile: async (write: ChosenFileWrite) => ({ ok: true, openedFile: { kind: 'writable', fileName: write.suggestedFileName } }),
  }
  const loop = frameLoop({ showMarqueeOverlaySvg: () => undefined, showBeneathPicture: () => undefined }, currentDocument(), SCREEN, wiring, store)
  const press = (next: Record<string, unknown>): void => {
    part = {
      entry: null,
      format: null,
      taskGroupId: null,
      resourceUid: null,
      dividerPanel: null,
      notificationDismissKey: null,
      ...next,
    } as unknown as ScreenPart
    loop.receiveInput(pointer('down'))
    loop.receiveInput(pointer('up'))
    part = null
  }

  loop.receiveInput(keyOf('SK-10'))
  runFrames()
  await settle()
  const answer = waiting.shift()
  if (answer === undefined) throw new Error('SK-10 asked the store for no file')
  answer({ ok: true, file: { bytes: new TextEncoder().encode(text), fileName } })
  await settle()
  runFrames()
  if (views[views.length - 1]?.openModal?.surface === partNameOf('U-72')) {
    press({ part: partNameOf('U-72'), confirmationAnswer: 'proceed' })
    await settle()
    runFrames()
  }
  press({ part: partNameOf('U-56'), entry: 'IC-71' })
  await settle()
  runFrames()
  press({ part: partNameOf('U-55'), confirmationAnswer: 'proceed' })
  await settle()
  runFrames()

  return {
    loop,
    notifications: () => {
      const view = views[views.length - 1]
      if (view === undefined) throw new Error('the surface was given no description')
      return view.notifications
    },
    reportLines: () => {
      const view = views[views.length - 1] as { openModal?: { reportLines?: readonly { reason: string; count: number | null; text: string }[] } | null } | undefined
      return view?.openModal?.reportLines ?? []
    },
  }
}

describe('IMPS-468: opening a GRS JSON counts the percent and tells no RS-52 (CR-949)', () => {
  // Spec: IMPS-468, SCN-280
  it('SCN-280 GRS は日付から予実期間比を示す @UC-018.OK', async () => {
    const text = JSON.stringify(grsJsonFileOf(documentObject([RUNNING_60, UNSTARTED])))
    const { loop, notifications, reportLines } = await openedByReplacing(text, 'incoming.json')
    expect(percentOf(loop.document(), 5)).toBe(60)
    expect(percentOf(loop.document(), 1)).toBe(0)
    expect(notifications().find((one) => one.text === reasonTextOf('RS-52'))).toBeUndefined()
    expect(reportLines().find((one) => one.reason === 'RS-52')).toBeUndefined()
  })

  // Spec: IMPS-471, IMPS-472
  it('FR-012 / FR-100: counting the percent leaves no unsaved edits after a replacing open', async () => {
    const { loop } = await openedByReplacing(datesOnlyText(), 'incoming.json')
    expect(loop.hasUnsavedEdits()).toBe(false)
  })

  // Spec: IMPS-469
  it('FR-012 / FR-021: opening an MSPDI tells no RS-52 and counts 0 for an unstarted Task', async () => {
    const source = documentObject([UNSTARTED]) as unknown as Document
    const { loop, notifications, reportLines } = await openedByReplacing(mspdiFromDocument(source, LAST_SAVED_AT).text, 'incoming.xml')
    expect(percentOf(loop.document(), 1)).toBe(0)
    expect(notifications().find((one) => one.text === reasonTextOf('RS-52'))).toBeUndefined()
    expect(reportLines().find((one) => one.reason === 'RS-52')).toBeUndefined()
  })
})
