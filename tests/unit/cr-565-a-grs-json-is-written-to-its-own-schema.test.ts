// File: cr-565-a-grs-json-is-written-to-its-own-schema.test: CR-565: a GRS JSON is written to this build's own schema and read for what that schema knows (FR-024, OP-6, FR-073).

import { afterEach, describe, expect, it } from 'vitest'

import type { FileReading, FileStore } from '../../src/adapter/file-gateway/file-gateway'
import type {
  InputModifiers,
  KeyInput,
  PointerInput,
  PointerPhase,
} from '../../src/adapter/input-command-translator/input-command-translator'
import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Notification, ScreenPart, ScreenSurface, ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { frameLoop, type FrameLoop } from '../../src/framework/single-html-shell/frame-loop'
import startupTemplate from '../../src/framework/single-html-shell/startup-template.json'
import { bare, specTable } from '../contract/spec-table'
import { DOWNLOAD_ADDRESS, DOWNLOAD_URL_SEAT, withDownloadAddress } from '../fixtures/download-address'
import { validateDocument } from '../fixtures/grs-document'
import { comparedVersions, majorBefore, minorAfter } from '../fixtures/grs-json-version'
import { settingDefaultOf } from '../fixtures/setting-default'
import { DESIGN, DISPLAY_WORDS, REQUIREMENTS } from './cr-541-stage'

// Spec: FR-024
const FR_024_FITS_THE_SCHEMA =
  '`GRS` は、エクスポートする `GRS JSON` を、その造りが刊行するスキーマ（`_source/grs-document.schema.json`）に適合させること。'
// Spec: IMPS-944
const FR_024_NO_KEY_WRITTEN_BACK = '`GRS` は、読んだ文書が持っていた、スキーマに無い鍵を書き戻さないこと。'
// Spec: IMPS-943
const FR_024_OWN_VERSION = '`GRS` は、載せる形式のバージョンを、この造りのバージョンとすること。'
// Spec: OP-6
const OP_6_DROPPED_NOT_WRITTEN_BACK = 'もし設定値が範囲を外れる場合、`GRS` は、設定値を範囲内に収めること（`RS-51`）。`GRS` は、捨てたキーを出力から省くこと（`FR-024`）。'
// Spec: FR-073, IMPS-1002
const FR_073_NOT_REFUSED_FOR_BEING_NEWER = 'もし開いた文書の形式のバージョンが読めないバージョンであり、読めなかった列（`IMPS-1004`）が 1 つも無い場合、`GRS` は文書を受けて開くこと。'
const FR_073_NOT_OPENED_SILENTLY = '`GRS` は、読めないバージョンの文書を黙って開かないこと。'
// Spec: IMPS-1005, FR-360
const FR_073_NOT_OPENED_WITH_COLUMNS_DROPPED = '`GRS` は、読めないバージョンの文書の読めなかった列を捨てて文書を開かないこと。'
const FR_073_NOT_CARRIED = '`GRS` は、読めなかった列を持ち回って書き戻さないこと。'
// Spec: FR-360
const FR_360_REFUSED_WITH_RS_64 = 'もし開いた文書の形式のバージョンが読めないバージョン（表 T-660 の `IMPS-1001`）であり、読めなかった列（表 T-660 の `IMPS-1004`）が 1 つ以上ある場合、`GRS` は、文書を開かずに拒み、表 T-233 の `RS-64` を告げること。'
// Spec: IMPS-1008
const FR_073_RS_63 = 'もし読めないバージョンの文書に読めなかった列が 1 つも無い場合、`GRS` は、問わずに文書を開くこと。読めなかった列が 1 つも無い読めないバージョンの文書を開いたとき、`GRS` は、表 T-233 の `RS-63` を告げること。'
const FR_073_SCHEDULE_REFUSED_WHOLE =
  'もし文書のスケジュールデータの群が動いている造りのスキーマに合わない場合、`GRS` はバージョンによらず文書ごと拒むこと —— 例外は、バージョンが同じ文書の壊れた所（`FR-382`）だけである。'
const FR_073_LEAD_TO_THE_LATEST =
  '`GRS` が 表 T-233 の `RS-63`・`RS-64` のどの理由を告げるときも、`GRS` は、最新版を入手する所（`_assets/tbl-settings.md` の 表 T-206 の `S-350`）を案内すること。'
const FR_073_NOT_COPIED_INTO_WORDS = '`GRS` は、最新版を入手する所を、告げる語に書き写さないこと。'
const FR_073_A_LINK = '`GRS` は、差し込んだ所を、字を `S-350` の値そのものとした押せるリンクとして示すこと。'
const FR_073_NO_REFERENCE = '`GRS` は、開いた頁へ、`GRS` の頁への参照と参照元を渡さないこと。'
// Spec: T-220
const SCHEMA_STAYS_STRICT =
  '刊行するスキーマ（`_source/grs-document.schema.json`）は、`documentSettings` の群にも、欠けている鍵と知らない鍵を拒む条件と、鍵ごとの型・列挙・下限・上限を持たせたままとすること。'
const READER_DOES_NOT_REFUSE_SETTINGS =
  '`GRS JSON` を読むとき、`GRS` は、`documentSettings` の群の鍵を理由に文書を拒まないこと。'
const READER_LOOKS_AT_TYPE_AND_ENUM =
  '`GRS JSON` を読むとき、`GRS` は、`documentSettings` の群の値について、鍵ごとの型と、原稿が値を綴った列挙だけを見ること。'
const NO_LENIENCY_FOR_SCHEDULE = '`GRS` は、`IMPS-1314`・`IMPS-1315` の寛さをスケジュールデータの群に当てないこと。'

const REQUIREMENT_CLAUSES: readonly (readonly [string, string])[] = [
  ['FR-024 (MUST) the written document fits the published schema', FR_024_FITS_THE_SCHEMA],
  ['FR-024 (MUST NOT) no key outside the schema is written back', FR_024_NO_KEY_WRITTEN_BACK],
  ['FR-024 (MUST) the written version is this build s own', FR_024_OWN_VERSION],
  ['OP-6 (MUST NOT) a dropped key is not written back', OP_6_DROPPED_NOT_WRITTEN_BACK],
  ['FR-073 (MUST NOT) not refused for being newer', FR_073_NOT_REFUSED_FOR_BEING_NEWER],
  ['FR-073 (MUST NOT) not opened silently', FR_073_NOT_OPENED_SILENTLY],
  ['FR-073 (MUST NOT) the unread columns are not dropped to open', FR_073_NOT_OPENED_WITH_COLUMNS_DROPPED],
  ['FR-073 (MUST NOT) they are not carried and written back', FR_073_NOT_CARRIED],
  ['FR-360 (MUST) an unread column refuses the newer document with RS-64', FR_360_REFUSED_WITH_RS_64],
  ['FR-073 (MUST) nothing unread opens unasked and tells RS-63', FR_073_RS_63],
  ['FR-073 (MUST) schedule data of the wrong shape refuses the whole document', FR_073_SCHEDULE_REFUSED_WHOLE],
  ['FR-073 (MUST) both reasons lead to the latest version', FR_073_LEAD_TO_THE_LATEST],
  ['FR-073 (MUST NOT) the place is not copied into the words', FR_073_NOT_COPIED_INTO_WORDS],
  ['FR-073 (MUST) the place is shown as a link', FR_073_A_LINK],
  ['FR-073 (MUST NOT) the opened page gets no reference', FR_073_NO_REFERENCE],
]

const DESIGN_CLAUSES: readonly (readonly [string, string])[] = [
  ['Chapter 6.1 (MUST) the published schema stays strict', SCHEMA_STAYS_STRICT],
  ['Chapter 6.1 (MUST NOT) the reader refuses no document for a settings key', READER_DOES_NOT_REFUSE_SETTINGS],
  ['Chapter 6.1 (MUST) the reader looks at type and enum only', READER_LOOKS_AT_TYPE_AND_ENUM],
  ['Chapter 6.1 (MUST NOT) no leniency for the schedule data', NO_LENIENCY_FOR_SCHEDULE],
]

type Group = Record<string, unknown>

// Why: this build states its own version through the bundled template (AM-2);
// no table of the manuscript holds the value.
const THIS_BUILD: string = (startupTemplate as { grsJsonVersion: string }).grsJsonVersion
const NEWER = minorAfter(THIS_BUILD)
const OLDER = majorBefore(THIS_BUILD)
const UNKNOWN_KEY = 'keyFromALaterVersion'
const UNKNOWN_COLUMN = 'aColumnNoBuildOfThisToolCanRead'
// Why: a nested item the document held until CR-572 made it a tool constant (S-81); no stored item is nested now.
const RETIRED_NESTED_KEY = 'exportCanvasSizePx'

const templateCopy = (): Group => structuredClone(startupTemplate) as unknown as Group
const settingsOf = (root: Group): Group => root['documentSettings'] as Group
const firstTaskOf = (root: Group): Group => {
  const tasks = (root['scheduleData'] as { tasks: Group[] }).tasks
  const first = tasks[0]
  if (first === undefined) throw new Error('the startup template holds no task')
  return first
}

const handed = (version: string, change: (root: Group) => void = () => undefined): string => {
  const root = templateCopy()
  root['grsJsonVersion'] = version
  change(root)
  return JSON.stringify(root)
}

const opened = (text: string): Extract<ReturnType<typeof documentFromJson>, { ok: true }> => {
  const read = documentFromJson(text, THIS_BUILD)
  if (!read.ok) throw new Error(`refused: ${JSON.stringify(read.faults).slice(0, 300)}`)
  return read
}

const writtenOf = (document: Document): Group => JSON.parse(jsonFromDocument(document)) as Group

describe('CR-565 -- the manuscript these cases are driven by', () => {
  it.each(REQUIREMENT_CLAUSES)('01-04 still says it, word for word: %s', (_name, clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })

  it.each(DESIGN_CLAUSES)('05-07 still says it, word for word: %s', (_name, clause) => {
    expect(DESIGN).toContain(clause)
  })

  it('premise: the fixture versions order around this build s version', () => {
    expect(comparedVersions(NEWER, THIS_BUILD)).toBeGreaterThan(0)
    expect(comparedVersions(OLDER, THIS_BUILD)).toBeLessThan(0)
  })
})

describe('FR-024 (MUST) -- what is written fits this build s own schema, at this build s version', () => {
  // Spec: IMPS-940, IMPS-942, IMPS-945
  it.each([
    ['a newer document', NEWER],
  ])('%s, once written, carries this build s schemaVersion', (_name, version) => {
    const written = writtenOf(opened(handed(version)).document)
    expect(written['grsJsonVersion'], FR_024_OWN_VERSION).toBe(THIS_BUILD)
    expect(validateDocument(written).errors, FR_024_FITS_THE_SCHEMA).toEqual([])
  })

  // Spec: FR-382, IMPS-2015
  it('a document read with unknown, retired and wrong-typed settings and an unknown column it went on past writes strictly valid', () => {
    const text = handed(THIS_BUILD, (root) => {
      const settings = settingsOf(root)
      settings[UNKNOWN_KEY] = 7
      settings['exportPngScale'] = 2
      settings[RETIRED_NESTED_KEY] = { width: 1200, height: 800, laterWidth: 3 }
      settings['displayScaleRatio'] = 'not a step'
      firstTaskOf(root)[UNKNOWN_COLUMN] = 'from a later build'
    })
    const read = documentFromJson(text, THIS_BUILD)
    if (read.ok || read.repair === undefined) throw new Error('the broken spot was not offered to go on past (FR-382)')
    const out = jsonFromDocument(read.repair.reading.document)
    const written = JSON.parse(out) as Group
    expect(validateDocument(written).errors, FR_024_FITS_THE_SCHEMA).toEqual([])
    for (const key of [UNKNOWN_KEY, 'exportPngScale', RETIRED_NESTED_KEY, 'laterWidth', UNKNOWN_COLUMN]) {
      expect(out.includes(key), `${FR_024_NO_KEY_WRITTEN_BACK} -- ${key}`).toBe(false)
    }
  })
})

describe('OP-6 (MUST) -- documentSettings is read for what this build s schema knows', () => {
  it('an unknown key is dropped, not written back, and not told on a document that is not newer', () => {
    const read = opened(handed(THIS_BUILD, (root) => void (settingsOf(root)[UNKNOWN_KEY] = 7)))
    expect(Object.hasOwn(read.document.documentSettings ?? {}, UNKNOWN_KEY)).toBe(false)
    expect(read.formatVersion, 'OP-6: the document is not newer, so nothing about it is unread').toBe('known')
    expect(Object.hasOwn(settingsOf(writtenOf(read.document)), UNKNOWN_KEY), OP_6_DROPPED_NOT_WRITTEN_BACK).toBe(false)
  })

  it('a wrong-typed item falls back to its default, and every other item is kept', () => {
    const read = opened(
      handed(THIS_BUILD, (root) => {
        settingsOf(root)['displayScaleRatio'] = 'not a step'
        settingsOf(root)['fontSizePreset'] = 'large'
      }),
    )
    const settings = read.document.documentSettings as unknown as Group
    expect(settings['displayScaleRatio']).toEqual(settingDefaultOf('displayScaleRatio'))
    expect(settings['fontSizePreset']).toBe('large')
    expect(read.formatVersion, 'OP-6: the document is not newer, so nothing about it is unread').toBe('known')
  })

  it('a nested item that became a tool constant (CR-572) is dropped whole, like any unknown key', () => {
    const read = opened(
      handed(THIS_BUILD, (root) => {
        settingsOf(root)[RETIRED_NESTED_KEY] = { width: 1200, height: 800, laterWidth: 3 }
      }),
    )
    expect(Object.hasOwn(read.document.documentSettings ?? {}, RETIRED_NESTED_KEY)).toBe(false)
    expect(read.formatVersion, 'OP-6: the document is not newer, so nothing about it is unread').toBe('known')
  })

  // Spec: IMPS-1004, IMPS-1319, FR-360
  it('on a newer document, a key it would drop and a key it would put back to its default refuse it with RS-64 (FR-360)', () => {
    const read = documentFromJson(
      handed(NEWER, (root) => {
        settingsOf(root)[UNKNOWN_KEY] = 7
        settingsOf(root)['displayScaleRatio'] = 'not a step'
      }),
      THIS_BUILD,
    )
    expect(read.ok, FR_360_REFUSED_WITH_RS_64).toBe(false)
    if (read.ok) return
    expect(read.reason, FR_360_REFUSED_WITH_RS_64).toBe('RS-64')
    expect(read.faults.some((one) => one.at.includes(UNKNOWN_KEY)), FR_360_REFUSED_WITH_RS_64).toBe(true)
    expect(read.faults.some((one) => one.at.includes('displayScaleRatio')), FR_360_REFUSED_WITH_RS_64).toBe(true)
  })

  it('no settings key refuses the document, however many are wrong at once (Chapter 6.1, MUST NOT)', () => {
    const read = documentFromJson(
      handed(THIS_BUILD, (root) => {
        const settings = settingsOf(root)
        for (const key of Object.keys(settings).slice(0, 12)) settings[key] = { notThisShape: true }
        settings[UNKNOWN_KEY] = 7
      }),
      THIS_BUILD,
    )
    expect(read.ok, READER_DOES_NOT_REFUSE_SETTINGS).toBe(true)
  })
})

describe('FR-073 (MUST) -- schedule data of the wrong shape refuses the whole document', () => {
  const spoiled = (version: string): string => handed(version, (root) => void (firstTaskOf(root)['uid'] = 'not an integer'))

  it('a document this build knows is refused with RS-25', () => {
    const read = documentFromJson(spoiled(THIS_BUILD), THIS_BUILD)
    expect(read.ok, FR_073_SCHEDULE_REFUSED_WHOLE).toBe(false)
    if (!read.ok) expect(read.reason).toBe('RS-25')
  })

  it('a newer document is refused with RS-64', () => {
    const read = documentFromJson(spoiled(NEWER), THIS_BUILD)
    expect(read.ok, FR_073_SCHEDULE_REFUSED_WHOLE).toBe(false)
    if (!read.ok) expect(read.reason).toBe('RS-64')
  })

  // Spec: IMPS-1316, IMPS-1319, FR-382
  it('an unknown schedule column of a document that is not newer is not opened silently, and is offered to drop (Chapter 6.1, FR-382)', () => {
    const read = documentFromJson(handed(THIS_BUILD, (root) => void (firstTaskOf(root)[UNKNOWN_COLUMN] = 1)), THIS_BUILD)
    expect(read.ok, NO_LENIENCY_FOR_SCHEDULE).toBe(false)
    if (read.ok) return
    expect(read.reason).toBe('RS-25')
    expect(read.repair?.unknownColumns, 'FR-382: the column is listed before it is dropped').toEqual([UNKNOWN_COLUMN])
  })
})

describe('FR-073 -- the reason words name the place of the latest version by its seat', () => {
  const reasons = (DISPLAY_WORDS as { reasons: { specTableRowId: string; nextStep?: { ja: string; en: string } }[] }).reasons
  // Spec: IMPS-1009
  it.each(['RS-63', 'RS-64'])('%s holds the {downloadUrl} seat in both languages, and never S-350 itself', (row) => {
    const next = reasons.find((one) => one.specTableRowId === row)?.nextStep
    expect(next, `${row} has no next step`).toBeDefined()
    for (const said of [next?.ja ?? '', next?.en ?? '']) {
      expect(said, FR_073_LEAD_TO_THE_LATEST).toContain(DOWNLOAD_URL_SEAT)
      expect(said, FR_073_NOT_COPIED_INTO_WORDS).not.toContain(DOWNLOAD_ADDRESS)
    }
  })

  it('premise: S-350 holds an address', () => {
    expect(DOWNLOAD_ADDRESS).toMatch(/^https:\/\//)
  })
})

const T_036 = specTable('T-036')
const T_103 = specTable('T-103')

const keyOf = (id: string): KeyInput => {
  const cell = T_036.rows.find((one) => one.id === id)?.by['割当'] ?? ''
  const parts = [...cell.split('／')[0]!.matchAll(/`([^`]+)`/g)].map((span) => span[1] ?? '')
  const last = parts[parts.length - 1]
  if (last === undefined) throw new Error(`table T-036 row ${id} states no assignment`)
  const named = (name: string): boolean => parts.slice(0, -1).includes(name)
  return {
    kind: 'key',
    key: last,
    modifiers: { isCtrlPressed: named('Ctrl'), isShiftPressed: named('Shift'), isAltPressed: named('Alt'), isMetaPressed: named('Cmd') },
  }
}

const partNameOf = (id: string): string => {
  const name = bare(T_103.rows.find((one) => one.id === id)?.by['確定名（英）'] ?? '')
  if (name === '') throw new Error(`table T-103 row ${id} names no UI part`)
  return name
}

const NO_MODS: InputModifiers = { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false }
const pointer = (phase: PointerPhase): PointerInput => ({
  kind: 'pointer',
  phase,
  button: 'left',
  x: 500,
  y: 300,
  modifiers: NO_MODS,
  clickCount: 1,
})

const realRaf = (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame
afterEach(() => {
  if (realRaf === undefined) delete (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame
  else (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame = realRaf
})

async function settle(): Promise<void> {
  for (let turn = 0; turn < 16; turn += 1) await Promise.resolve()
  await new Promise((resolve) => setTimeout(resolve, 0))
}

interface Bench {
  readonly loop: FrameLoop
  readonly saved: Uint8Array[]
  last(): ScreenView
  openAndReplace(text: string): Promise<void>
  save(): Promise<void>
}

function bench(): Bench {
  const waiting: ((time: number) => void)[] = []
  ;(globalThis as unknown as { requestAnimationFrame: (callback: (time: number) => void) => number }).requestAnimationFrame =
    (callback) => waiting.push(callback)
  const frames = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
      for (const callback of waiting.splice(0, waiting.length)) callback(turn)
    }
  }
  const views: ScreenView[] = []
  let part: ScreenPart | null = null
  const surface: ScreenSurface = {
    showScreenView: (view) => void views.push(view),
    readFieldCommit: () => null,
    readScreenPartAt: () => part,
  }
  const answers: ((reading: FileReading) => void)[] = []
  const saved: Uint8Array[] = []
  const file = { kind: 'writable', fileName: 'incoming.json' } as const
  const store: FileStore = {
    readFileToOpen: () => new Promise<FileReading>((resolve) => void answers.push(resolve)),
    adoptFileReadToOpen: () => undefined,
    forgetOpenedFile: () => undefined,
    readOpenedFileState: async () => file,
    restoreOpenedFilePermission: async () => file,
    overwriteOpenedFile: async (bytes: Uint8Array) => {
      saved.push(bytes)
      return { ok: true, openedFile: file } as never
    },
    writeChosenFile: async (write) => {
      const bytes = (write as unknown as { bytes?: Uint8Array }).bytes
      if (bytes !== undefined) saved.push(bytes)
      return { ok: true, openedFile: { kind: 'writable', fileName: write.suggestedFileName } } as never
    },
  }
  const loop = frameLoop({ showMarqueeOverlaySvg: () => undefined, showBeneathPicture: () => undefined }, templateCopy() as unknown as Document, { width: 1000, height: 700, appHeaderHeight: 56, scrollbarThickness: 8 }, { surface, language: 'ja' }, store)
  frames()
  const pressOn = async (at: Partial<ScreenPart> & { part: string }): Promise<void> => {
    part = { entry: null, format: null, taskGroupId: null, resourceUid: null, dividerPanel: null, notificationDismissKey: null, ...at } as ScreenPart
    loop.receiveInput(pointer('down'))
    loop.receiveInput(pointer('up'))
    part = null
    await settle()
    frames()
  }
  return {
    loop,
    saved,
    last: () => {
      const view = views[views.length - 1]
      if (view === undefined) throw new Error('the surface was given no description')
      return view
    },
    openAndReplace: async (text) => {
      loop.receiveInput(keyOf('SK-10'))
      frames()
      await settle()
      const answer = answers.shift()
      if (answer === undefined) throw new Error('SK-10 asked the store for no file')
      answer({ ok: true, file: { bytes: new TextEncoder().encode(text), fileName: 'incoming.json' } })
      await settle()
      frames()
      await pressOn({ part: partNameOf('U-56'), entry: 'IC-71' })
      await pressOn({ part: partNameOf('U-55'), confirmationAnswer: 'proceed' } as never)
    },
    save: async () => {
      loop.receiveInput(keyOf('SK-11'))
      frames()
      await settle()
      frames()
    },
  }
}

const wordsOf = (row: string): { text: string; next: string } => {
  const entry = (DISPLAY_WORDS as { reasons: { specTableRowId: string; text: { ja: string }; nextStep?: { ja: string } }[] }).reasons.find(
    (one) => one.specTableRowId === row,
  )
  if (entry === undefined) throw new Error(`the dictionary holds no ${row}`)
  return { text: entry.text.ja, next: entry.nextStep?.ja ?? '' }
}

const HANDED_TITLE = 'Handed over'
const titled = (root: Group): void => {
  ;((root['scheduleData'] as Group)['project'] as Group)['title'] = HANDED_TITLE
}
const titleOf = (document: Document): unknown => (document.scheduleData.project as unknown as Group)['title']

const toldOf = (view: ScreenView, row: string): Notification | undefined =>
  view.notifications.find((one) => one.text === wordsOf(row).text)

describe('FR-073 through the shell -- a newer document opened and saved', () => {
  // Spec: IMPS-1000, IMPS-1003, FR-361
  it('a newer document with nothing unread opens unasked and tells RS-63, its next step naming S-350', async () => {
    const run = bench()
    await run.openAndReplace(handed(NEWER, titled))
    expect(titleOf(run.loop.document()), 'the handed document replaced the open one').toBe(HANDED_TITLE)
    const told = toldOf(run.last(), 'RS-63')
    expect(told, FR_073_RS_63).toBeDefined()
    expect(told?.manner).toBe(bare(specTable('T-233').rows.find((one) => one.id === 'RS-63')?.by['作法'] ?? ''))
    expect(told?.nextSteps, FR_073_LEAD_TO_THE_LATEST).toEqual([withDownloadAddress(wordsOf('RS-63').next)])
    expect(JSON.stringify(told), FR_073_NOT_COPIED_INTO_WORDS).not.toContain(DOWNLOAD_URL_SEAT)
    expect(run.last().openModal ?? null, 'RS-63: nothing is asked').toBeNull()
  })

  it('a document that is not newer tells no RS-63', async () => {
    const run = bench()
    await run.openAndReplace(handed(THIS_BUILD, titled))
    expect(titleOf(run.loop.document()), 'the handed document replaced the open one').toBe(HANDED_TITLE)
    expect(toldOf(run.last(), 'RS-63'), FR_073_NOT_OPENED_SILENTLY).toBeUndefined()
  })

  it('a newer document whose schedule data does not fit is refused and tells RS-64, its next step naming S-350', async () => {
    const run = bench()
    const before = JSON.stringify(run.loop.document())
    await run.openAndReplace(handed(NEWER, (root) => void (firstTaskOf(root)['uid'] = 'not an integer')))
    expect(JSON.stringify(run.loop.document()), FR_073_SCHEDULE_REFUSED_WHOLE).toBe(before)
    const told = toldOf(run.last(), 'RS-64')
    expect(told, 'FR-073: RS-64 is the reason a refused newer document carries').toBeDefined()
    expect(told?.nextSteps, FR_073_LEAD_TO_THE_LATEST).toEqual([withDownloadAddress(wordsOf('RS-64').next)])
  })

  // Spec: FR-360
  it('a newer document with an unread column is refused and tells RS-64, its next step naming S-350', async () => {
    const run = bench()
    const before = JSON.stringify(run.loop.document())
    await run.openAndReplace(
      handed(NEWER, (root) => {
        titled(root)
        settingsOf(root)[UNKNOWN_KEY] = 7
      }),
    )
    expect(JSON.stringify(run.loop.document()), FR_360_REFUSED_WITH_RS_64).toBe(before)
    const told = toldOf(run.last(), 'RS-64')
    expect(told, FR_360_REFUSED_WITH_RS_64).toBeDefined()
    expect(told?.nextSteps, FR_073_LEAD_TO_THE_LATEST).toEqual([withDownloadAddress(wordsOf('RS-64').next)])
    expect(run.last().openModal ?? null, 'IMPS-1005: nothing is asked').toBeNull()
  })

  it('a newer document, once saved, carries this build s schemaVersion and fits the schema', async () => {
    const run = bench()
    await run.openAndReplace(handed(NEWER, titled))
    expect(titleOf(run.loop.document()), 'the handed document replaced the open one').toBe(HANDED_TITLE)
    await run.save()
    const bytes = run.saved[run.saved.length - 1]
    expect(bytes, 'SK-11 wrote nothing').toBeDefined()
    const written = JSON.parse(new TextDecoder().decode(bytes)) as Group
    expect(written['grsJsonVersion'], FR_024_OWN_VERSION).toBe(THIS_BUILD)
    expect(validateDocument(written).errors, FR_024_FITS_THE_SCHEMA).toEqual([])
  })
})
