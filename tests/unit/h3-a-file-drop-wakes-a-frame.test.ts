// File: h3-a-file-drop-wakes-a-frame.test: H3 / Q17 / T-078 FT-1: a dropped file wakes one frame and opens through the drop route (OP-2, CS-4).

import { afterEach, describe, expect, it } from 'vitest'

import type {
  FileReading,
  FileStore,
  OpenRoute,
} from '../../src/adapter/file-gateway/file-gateway'
import type {
  ScreenPart,
  ScreenSurface,
  ScreenView,
} from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import {
  frameLoop,
  OPEN_ROUTE_FROM_DROP,
  type FrameLoop,
} from '../../src/framework/single-html-shell/frame-loop'
import { bare, specTable } from '../contract/spec-table'
import { validateDocument } from '../fixtures/grs-document'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'
import { DESIGN, REQUIREMENTS, taskGroupDocument, SCREEN } from './cr-541-stage'

// Spec: T-078
const FT_1_DROP = '人の入力（ポインターとキー）と、ファイルのドロップ（01-04 の 表 T-024a の `OP-2`）'
const FT_1_CONTINUATION = '⭐ **その入力の、待ち（表 T-066 の `CS-4`）をまたいだ続きを含む**'
const FT_1_SHELL_RAISES = '⚠️ **待ちをまたいだ続きを起こすのはシェル自身である**'
const T_078_MUST_NOT = '**本表に無い契機でフレームを起こしてはならない（MUST NOT）** —— これが `NFR-010` の具体である。'
// Spec: T-066
const CS_4_ROW = '**人の応答を待つ 1 回のファイル操作**（開く・エクスポートする）'
const CS_4_NO_REREAD = '待っているあいだ、現在値を読み直してはならない（MUST NOT）。'
const CS_4_WAIT_CHANGES_NOTHING = '⛔ **待つことそのものは画面を何も変えない** —— 表 T-078 に契機が無いからである。'
const CS_4_NO_WAITING_SIGN = '**待っていることを示す表示を出してはならない（MUST NOT）。**'
const CS_4_QUESTION_FRAME =
  '⭐ 待ちが終わって問いが立つときのフレームは 表 T-078 の `FT-1` である —— その押下の、遅れて来た残りだからである。'
// Spec: T-024a
const OP_2_ROUTES = '`GRS` は、開く経路を、ファイル選択とドラッグ＆ドロップ（表 T-008 の CHN-1）とすること。'
const OP_2_ONE_ENTRANCE = '`GRS` は、インポート（合流）の入口も本要求の「開く」1 つとすること'
// Spec: OP-3
const OP_3_ASK = '作成者が `IC-1` でファイルを選んだとき、または `GRS` が `AM-8` で文書を受け取ったとき、`GRS` は、置き換え、合流、重ねの 3 つから取り込み方法を選ぶ入口を示すこと。'
const OP_3_METHODS = '`GRS` は、置き換えでは現在の文書を入力の文書に替えること。`GRS` は、合流では `FR-022` と `FR-056` に従って入力を現在の文書に加えること。`GRS` は、重ねでは `OP-9` に従って前回予定を重ねること。'
const OP_3_DEFAULT_METHODS = '`GRS` は、読み直し（`OP-13`）とドロップ（`OP-19`）では置き換え、前回予定が無いときの `IC-4`（`OP-15`）では重ねを、取り込み方法の選択を省いて使うこと。'

const DESIGN_CLAUSES: readonly (readonly [string, string])[] = [
  ['T-078 FT-1 -- a file drop is an input that wakes a frame', FT_1_DROP],
  ['T-078 FT-1 -- the continuation across a CS-4 wait is included', FT_1_CONTINUATION],
  ['T-078 FT-1 -- the shell itself raises the continuation', FT_1_SHELL_RAISES],
  ['T-078 (MUST NOT) -- no frame on a trigger the table does not hold', T_078_MUST_NOT],
  ['T-066 CS-4 -- one file operation that waits for a person', CS_4_ROW],
  ['T-066 CS-4 (MUST NOT) -- the current value is not re-read while waiting', CS_4_NO_REREAD],
  ['T-066 CS-4 -- waiting itself changes nothing on screen', CS_4_WAIT_CHANGES_NOTHING],
  ['T-066 CS-4 (MUST NOT) -- no sign that it is waiting', CS_4_NO_WAITING_SIGN],
  ['T-066 CS-4 -- the frame the question stands in is FT-1', CS_4_QUESTION_FRAME],
]

const REQUIREMENT_CLAUSES: readonly (readonly [string, string])[] = [
  ['T-024a OP-2 -- the chooser and drag and drop are the routes', OP_2_ROUTES],
  ['T-024a OP-2 (MUST NOT) -- one entrance, no second one for a merge', OP_2_ONE_ENTRANCE],
  ['T-024a OP-3 (MUST) -- the person chooses what the read content becomes', OP_3_ASK],
  ['OP-3: replacement, merge and overlay each have a distinct effect', OP_3_METHODS],
  ['OP-3: a drop uses replacement without asking for an import method', OP_3_DEFAULT_METHODS],
  // Spec: OP-9
  ['OP-9: an overlay preserves the current plan and actuals', '作成者が `IC-73` または `OP-15` で重ねを選んだとき、`GRS` は、現在の予定と実績を保つこと。'],
]

// Spec: U-56
const OPEN_CHOOSER = ((): string => {
  const found = specTable('T-103').rows.find((one) => one.id === 'U-56')
  const name = bare(found?.cells[0] ?? '')
  if (name === '') throw new Error('table T-103 names no UI part U-56')
  return name
})()

const HERE_TASK_GROUP = 'aaaaaaaa-0000-4000-8000-00000000000a'
const THERE_TASK_GROUP = 'bbbbbbbb-0000-4000-8000-00000000000b'
const THERE_UID = 11

const here = (): Document => {
  const draft = taskGroupDocument([{ id: HERE_TASK_GROUP, parentId: null }])
  draft.scheduleData.project.title = 'Here'
  return draft as unknown as Document
}

// Why: no uid is shared with here(), so FR-022 has no merge candidate and OP-3
// is the only question the drop can raise.
const there = (): Document => {
  const draft = taskGroupDocument([{ id: THERE_TASK_GROUP, parentId: null }])
  draft.scheduleData.project.title = 'There'
  draft.scheduleData.tasks[0].uid = THERE_UID
  return draft as unknown as Document
}

const realRaf = (globalThis as any).requestAnimationFrame
afterEach(() => {
  if (realRaf === undefined) delete (globalThis as any).requestAnimationFrame
  else (globalThis as any).requestAnimationFrame = realRaf
})

async function settle(): Promise<void> {
  for (let turn = 0; turn < 16; turn += 1) await Promise.resolve()
  await new Promise((resolve) => setTimeout(resolve, 0))
}

interface Stage {
  readonly loop: FrameLoop
  readonly routes: OpenRoute[]
  framesAsked(): number
  runFrames(): void
  views(): number
  last(): ScreenView
  handOver(document: Document, fileName: string): void
  pendingReads(): number
}

// Spec: UF-48, IF-3
async function stage(): Promise<Stage> {
  const waiting: ((time: number) => void)[] = []
  let asked = 0
  ;(globalThis as any).requestAnimationFrame = (callback: (time: number) => void): number => {
    asked += 1
    waiting.push(callback)
    return asked
  }
  const runFrames = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
      for (const callback of waiting.splice(0, waiting.length)) callback(turn)
    }
    expect(waiting.length, 'the loop kept asking for frames with nothing to draw').toBe(0)
  }
  const shown: ScreenView[] = []
  const part: ScreenPart | null = null
  const surface: ScreenSurface = {
    showScreenView: (view) => void shown.push(view),
    readFieldCommit: () => null,
    readScreenPartAt: () => part,
  }
  const routes: OpenRoute[] = []
  const answers: ((reading: FileReading) => void)[] = []
  // Trap: the read never answers by itself, so a case can stand inside the
  // CS-4 wait; the file the drop left in the store is handed over by handOver.
  const store: FileStore = {
    readFileToOpen: (route) => {
      routes.push(route)
      return new Promise<FileReading>((resolve) => void answers.push(resolve))
    },
    adoptFileReadToOpen: () => undefined,
    forgetOpenedFile: () => undefined,
    readOpenedFileState: async () => ({ kind: 'none' }),
    restoreOpenedFilePermission: async () => ({ kind: 'none' }),
    overwriteOpenedFile: async () => ({
      ok: false,
      fault: { reason: 'noOpenedFile', what: 'never in a file' },
    }),
    writeChosenFile: async (write) => ({
      ok: true,
      openedFile: { kind: 'writable', fileName: write.suggestedFileName },
    }),
  }
  const loop = frameLoop({ showMarqueeOverlaySvg: () => undefined, showBeneathPicture: () => undefined }, here(), SCREEN, { surface, language: 'ja' }, store)
  runFrames()
  await settle()
  runFrames()
  return {
    loop,
    routes,
    framesAsked: () => asked,
    runFrames,
    views: () => shown.length,
    last: () => {
      const view = shown[shown.length - 1]
      if (view === undefined) throw new Error('the surface was given no description')
      return view
    },
    handOver: (document, fileName) => {
      const answer = answers.shift()
      if (answer === undefined) throw new Error('no read of a dropped file is waiting')
      answer({ ok: true, file: { bytes: new TextEncoder().encode(JSON.stringify(grsJsonFileOf(document))), fileName } })
    },
    pendingReads: () => answers.length,
  }
}

describe('H3 -- the manuscript these cases are driven by', () => {
  it.each(DESIGN_CLAUSES)('05-07 still says it, word for word: %s', (_name, clause) => {
    expect(DESIGN).toContain(clause)
  })

  it.each(REQUIREMENT_CLAUSES)('01-04 still says it, word for word: %s', (_name, clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })

  it('FT-1 of table T-078 names OP-2, and its authority is NFR-010', () => {
    const ft1 = specTable('T-078').rows.find((one) => one.id === 'FT-1')
    expect(ft1?.cells.join(' ')).toContain('`OP-2`')
    expect(ft1?.cells.join(' ')).toContain('`NFR-010`')
  })

  it('the drop route is the IF-3 route a drop is read through', () => {
    expect(OPEN_ROUTE_FROM_DROP).toBe('drop')
  })

  it('both documents are valid GRS JSON documents', () => {
    for (const document of [here(), there()]) expect(validateDocument(grsJsonFileOf(document)).errors).toEqual([])
  })
})

describe('T-078 FT-1 -- a file drop wakes a frame', () => {
  it('control: with no drop and no input the loop asks for no frame and reads no file', async () => {
    const run = await stage()
    const before = run.framesAsked()
    await settle()
    expect(run.framesAsked() - before, 'T-078 (MUST NOT): a frame with no trigger').toBe(0)
    expect(run.routes).toEqual([])
  })

  it('fileDropped asks for exactly one frame', async () => {
    const run = await stage()
    const before = run.framesAsked()
    run.loop.fileDropped()
    expect(run.framesAsked() - before, 'FT-1: a file drop is a trigger').toBe(1)
    run.runFrames()
  })

  it('the dropped file is read once, through the drop route (OP-2)', async () => {
    const run = await stage()
    run.loop.fileDropped()
    run.runFrames()
    await settle()
    run.runFrames()
    expect(run.routes).toEqual([OPEN_ROUTE_FROM_DROP])
  })

  // Why: a dropped GRS JSON opens as a replace without U-56 (OP-19); nothing is unsaved, so QN-5 stays down.
  it('OP-19: once the held GRS JSON is handed over, it replaces the document and no Open As Dialog stands', async () => {
    const run = await stage()
    const before = JSON.stringify(run.loop.document())
    run.loop.fileDropped()
    run.runFrames()
    await settle()
    run.handOver(there(), 'there.json')
    await settle()
    run.runFrames()
    expect(run.last().openModal?.surface, 'OP-19 (MUST): the dropped GRS JSON raised the Open As Dialog').not.toBe(OPEN_CHOOSER)
    expect(JSON.stringify(run.loop.document()), 'OP-19 (MUST): the dropped GRS JSON did not replace the document').not.toBe(before)
  })
})

describe('T-066 CS-4 -- the wait between the drop and the answer', () => {
  it('waiting for the store wakes no frame and draws nothing new', async () => {
    const run = await stage()
    const viewBefore = JSON.stringify(run.last())
    run.loop.fileDropped()
    run.runFrames()
    await settle()
    run.runFrames()
    expect(run.pendingReads(), 'the premise: the read is still waiting').toBe(1)
    const asked = run.framesAsked()
    const drawn = run.views()
    await settle()
    await settle()
    expect(run.framesAsked() - asked, 'CS-4: waiting itself wakes a frame').toBe(0)
    expect(run.views() - drawn).toBe(0)
    expect(JSON.stringify(run.last()), 'CS-4 (MUST NOT): a sign that it is waiting').toBe(viewBefore)
  })

  it('the answer arriving is the continuation of FT-1: the shell itself wakes a frame', async () => {
    const run = await stage()
    run.loop.fileDropped()
    run.runFrames()
    await settle()
    run.runFrames()
    const before = run.framesAsked()
    run.handOver(there(), 'there.json')
    await settle()
    expect(run.framesAsked() - before, 'FT-1: the continuation across the wait woke no frame').toBeGreaterThanOrEqual(1)
    run.runFrames()
    expect(run.last().openModal?.surface, 'OP-19: a dropped GRS JSON skips the Open As Dialog').not.toBe(OPEN_CHOOSER)
  })
})
