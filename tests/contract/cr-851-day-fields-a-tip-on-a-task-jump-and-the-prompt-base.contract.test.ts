// File: cr-851-day-fields-a-tip-on-a-task-jump-and-the-prompt-base.contract.test: CR-851 spec-only cases: Day fields written as days, a jump to a task-tipped Comment Box, the image prompt's base document.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { Ajv2020 } from 'ajv/dist/2020.js'
import { afterEach, describe, expect, it } from 'vitest'

import { installAgentApi, type AgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import type { Clipboard, ClipboardContent } from '../../src/adapter/clipboard-gateway/clipboard-gateway'
import { documentFromJson } from '../../src/adapter/document-codec/document-codec'
import type { FileStore } from '../../src/adapter/file-gateway/file-store'
import type { HumanInput, InputModifiers, PointerPhase } from '../../src/adapter/input-command-translator/input-command-translator'
import type { ScreenPart, ScreenSurface } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { frameLoop, type FrameEnvironment, type FrameLoop, type ScreenWiring } from '../../src/framework/single-html-shell/frame-loop'
import { REQUIREMENTS, TEMPLATE, numberIn, rowOf, taskGroupDocument, taskOf } from '../unit/cr-541-stage'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'
import { specTable, unbroken } from './spec-table'
import { exportStage, restoreAnimationFrames, SMALL_SCREEN, surfaceOfEntry, templateDocument } from './w3-t3-frame-stage'

afterEach(restoreAnimationFrames)

type Loose = Record<string, any>

const ROOT = process.cwd()
// Spec: JDG-3807
const SCHEMA = JSON.parse(readRepoFile(join(ROOT, 'docs', 'spec', '_source', 'grs-document.schema.json'), 'utf8')) as Loose
const validate = new Ajv2020({ allErrors: true, strict: false, logger: false }).compile(SCHEMA)
const schemaErrorsOf = (document: unknown): string => (validate(document) ? '' : JSON.stringify((validate.errors ?? []).slice(0, 5)))

// Spec: S-77
const DAY = new RegExp(String((SCHEMA['$defs'] as Loose)['Day']['pattern']))

// Why: every place the frozen schema types as Day, read off the schema itself so a new Day field is not missed.
const DAY_PATHS: readonly string[] = (() => {
  const found: string[] = []
  const walk = (node: unknown, path: string): void => {
    if (Array.isArray(node)) node.forEach((one, at) => walk(one, `${path}/${String(at)}`))
    else if (node !== null && typeof node === 'object') {
      if ((node as Loose)['$ref'] === '#/$defs/Day') found.push(path)
      for (const [key, value] of Object.entries(node as Loose)) walk(value, `${path}/${key}`)
    }
  }
  walk(SCHEMA, '')
  return found
})()

// Spec: SK-18, IC-10, IC-115, MK-1, MK-5
const FIT = 'IC-10'
const COPY_PROMPT = 'IC-115'

// Spec: S-554
const S_554 = numberIn(rowOf('T-206', 'S-554').by['既定'] ?? '')

const NO_MODS: InputModifiers = { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false }

const uuidOf = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`


interface Stage {
  readonly loop: FrameLoop
  readonly clipped: ClipboardContent[]
  send(input: HumanInput): Promise<void>
  pressPart(part: Partial<ScreenPart>): Promise<void>
  take(entry: string): Promise<void>
  drag(fromX: number, fromY: number, dx: number, dy: number): Promise<void>
  api(): AgentApi
}

const pointerAt = (phase: PointerPhase, x: number, y: number): HumanInput =>
  ({ kind: 'pointer', phase, button: 'left', x, y, modifiers: NO_MODS, clickCount: 1 }) as HumanInput

const PLAIN_PART: ScreenPart = {
  part: 'Search Window',
  entry: null,
  format: null,
  taskGroupId: null,
  resourceUid: null,
  dividerPanel: null,
  notificationDismissKey: null,
}

async function settle(): Promise<void> {
  for (let turn = 0; turn < 16; turn += 1) await Promise.resolve()
  await new Promise((resolve) => setTimeout(resolve, 0))
}

function stageOf(document: Document, screen: FrameEnvironment = SMALL_SCREEN): Stage {
  const waiting: ((time: number) => void)[] = []
  ;(globalThis as Loose)['requestAnimationFrame'] = (callback: (time: number) => void): number => waiting.push(callback)
  const runFrames = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
      for (const callback of waiting.splice(0, waiting.length)) callback(turn)
    }
  }
  let drawnPart: ScreenPart | null = null
  const surface = {
    showScreenView: () => undefined,
    readFieldCommit: () => null,
    readFieldEditPhaseChanges: () => [],
    readScreenPartAt: () => drawnPart,
  } as unknown as ScreenSurface
  const store = {
    readFileToOpen: () => new Promise(() => undefined),
    readOpenedFileState: async () => ({ kind: 'none' }),
    restoreOpenedFilePermission: async () => ({ kind: 'none' }),
    overwriteOpenedFile: async () => ({ ok: false, fault: { reason: 'noOpenedFile', what: 'never in a file' } }),
    writeChosenFile: async () => ({ ok: true, openedFile: { kind: 'writable', fileName: 'x.grs.json' } }),
    downloadFile: () => undefined,
  } as unknown as FileStore
  const clipped: ClipboardContent[] = []
  const clipboard: Clipboard = {
    writeClipboardContent: (content) => {
      clipped.push(content)
      return Promise.resolve({ ok: true })
    },
  }
  const loop = frameLoop(
    { showMarqueeOverlaySvg: () => undefined, showBeneathPicture: () => undefined },
    document,
    screen,
    { surface, language: 'en' } as unknown as ScreenWiring,
    store,
    undefined,
    clipboard,
  )
  runFrames()
  const send = async (input: HumanInput): Promise<void> => {
    loop.receiveInput(input)
    runFrames()
    await settle()
    runFrames()
  }
  const pressPart = async (part: Partial<ScreenPart>): Promise<void> => {
    drawnPart = { ...PLAIN_PART, ...part }
    loop.receiveInput(pointerAt('down', 2, 2))
    runFrames()
    loop.receiveInput(pointerAt('up', 2, 2))
    drawnPart = null
    runFrames()
    await settle()
    runFrames()
  }
  return {
    loop,
    clipped,
    send,
    pressPart,
    take: (entry) => pressPart({ part: surfaceOfEntry(entry), entry: entry as ScreenPart['entry'] }),
    drag: async (fromX, fromY, dx, dy) => {
      await send(pointerAt('down', fromX, fromY))
      await send(pointerAt('move', fromX + dx / 2, fromY + dy / 2))
      await send(pointerAt('move', fromX + dx, fromY + dy))
      await send(pointerAt('up', fromX + dx, fromY + dy))
    },
    api: () =>
      installAgentApi({
        ...loop.agentApiSeams(),
        writerName: 'cr-851 spec tester 4',
        '$schema': TEMPLATE['$schema'],
        schemaVersion: TEMPLATE.grsJsonVersion,
      } as never),
  }
}

const decoded = (json: Loose): Document => {
  const read = documentFromJson(JSON.stringify(grsJsonFileOf(json)))
  if (!read.ok) throw new Error(`premise: the scene is GRS JSON, was ${JSON.stringify(read.faults).slice(0, 400)}`)
  return read.document
}

// Spec: AG-7
const writtenOf = (stage: Stage): Loose => {
  const outcome = stage.api().exportJson()
  if (!outcome.isAccepted) throw new Error('premise: exportJson is accepted')
  return JSON.parse(outcome.exportedContent) as Loose
}

const settingsOf = (stage: Stage): Loose => stage.loop.document().documentSettings as unknown as Loose

// Why: every value at a Day place of the schema, as written (the array steps of the schema path are walked over the arrays of the file).
function dayValuesIn(file: Loose): readonly { readonly path: string; readonly value: unknown }[] {
  const out: { path: string; value: unknown }[] = []
  for (const schemaPath of DAY_PATHS) {
    const steps = schemaPath.split('/').filter((one) => one !== '' && one !== 'properties')
    const defsAt = steps.indexOf('$defs')
    // Why: a $defs place is reached by every value of that type anywhere in the file; collect them by key name below.
    if (defsAt >= 0) continue
    let nodes: { path: string; node: unknown }[] = [{ path: '', node: file }]
    for (const step of steps) {
      nodes = nodes.flatMap(({ path, node }) => {
        if (node === null || typeof node !== 'object') return []
        const next = (node as Loose)[step]
        return next === undefined ? [] : [{ path: `${path}/${step}`, node: next }]
      })
    }
    for (const one of nodes) out.push({ path: one.path, value: one.node })
  }
  const data = (file['scheduleData'] ?? {}) as Loose
  for (const box of (data['highlightBoxes'] ?? []) as Loose[]) {
    out.push({ path: `/highlightBoxes/${String(box['id'])}/firstDay`, value: box['firstDay'] })
    out.push({ path: `/highlightBoxes/${String(box['id'])}/lastDay`, value: box['lastDay'] })
  }
  for (const [name, window] of Object.entries((file['documentSettings']?.['tableWindows'] ?? {}) as Loose)) {
    for (const filter of ((window as Loose)['columnFilters'] ?? []) as Loose[]) {
      if (filter['firstDay'] !== undefined) out.push({ path: `/tableWindows/${name}/firstDay`, value: filter['firstDay'] })
      if (filter['lastDay'] !== undefined) out.push({ path: `/tableWindows/${name}/lastDay`, value: filter['lastDay'] })
    }
  }
  return out
}

const notADay = (file: Loose): readonly string[] =>
  dayValuesIn(file)
    .filter((one) => typeof one.value !== 'string' || !DAY.test(one.value))
    .map((one) => `${one.path}=${JSON.stringify(one.value)}`)


// Why: thirty top-level task groups, one task each, a week apart, so a far target is off the screen on both axes.
const GROUPS = Array.from({ length: 30 }, (_, at) => ({ id: uuidOf(at + 1), parentId: null }))
const dayOf = (offset: number): string => new Date(Date.UTC(2026, 3, 6) + offset * 86_400_000).toISOString().slice(0, 10)

const flatTasks = (): Loose[] =>
  GROUPS.map((group, at) =>
    taskOf(at + 1, {
      start: `${dayOf(at * 7)}T08:00:00`,
      finish: `${dayOf(at * 7 + 3)}T17:00:00`,
      grs: { taskGroupId: group.id },
    }),
  )

const TARGET_UID = 18
const TARGET_GROUP = uuidOf(TARGET_UID)
const BOX_ID = uuidOf(900)

const commentBoxOf = (leaderTarget: Loose): Loose => ({
  id: BOX_ID,
  text: 'note',
  style: { fill: { color: { type: 'theme' }, opacityPercent: 100 }, font: { color: { type: 'theme' }, sizePx: 10 } },
  leaderTarget,
  bodyOffsetPx: { dx: 0, dy: -6 },
})

// Spec: AT-114
const TIP_ON_TASK: Loose = { type: 'task', taskUid: TARGET_UID, snapPart: 'planBar', snapPoint: 'topMiddle' }

const FAR_PLACE: Loose = {
  type: 'fixed',
  leftEdgeDay: '2026-01-05',
  leftEdgeDayOffsetPercent: 0,
  topEdgeTaskGroupId: GROUPS[0]?.id,
  topEdgeTaskGroupOffsetPercent: 0,
}

const jumpScene = (scrollPosition: Loose, leaderTarget: Loose = TIP_ON_TASK, settings: Loose = {}): Document =>
  decoded(
    taskGroupDocument(GROUPS, { verticalZoom: { ratio: 1, automaticallyShownDepth: 1 }, scrollPosition, ...settings }, {
      tasks: flatTasks(),
      commentBoxes: [commentBoxOf(leaderTarget)],
    }),
  )

const BOX_ROW = { searchJumpTarget: { kind: 'commentBox', commentBoxId: BOX_ID } } as unknown as Partial<ScreenPart>
const TASK_ROW = (taskUid: number) => ({ searchJumpTarget: { kind: 'task', taskUid } }) as unknown as Partial<ScreenPart>


// Spec: S-77, SJ-2, SJ-5, SJ-6, AT-114, IMPS-1082, TP-9
const S_77_DAY = '表示の左端の日。'
const SJ_2_TARGET = '`GRS` は、飛ぶ先のタスクグループ（タスクは `AT-61`、コメントボックスは `AT-114`）の `showMode` を `shown` にすること。'
const SJ_5_MIDDLE = '`GRS` は、飛ぶ先の予定の形（タスクは描いた予定の図形、コメントボックスは箱）の縦の中点が'
// Spec: SJ-6
const SJ_6_MIDDLE = '飛ぶ先に日付があり、予定の形の幅が `Task Group Lanes` の幅から `S-428` の 2 つ分を引いた幅以下のとき、`GRS` は、形の横の中点が `Task Group Lanes` の横の中点に来るように `S-77` と `S-177` を置くこと。'
const AT_114_SNAPPED = '線先の自由点のタスクグループ（freePoint）。type が "freePoint" のときだけ書く'
const IMPS_1082 = '`GRS` は、土台の文書を、初期テンプレートと同じバージョンと同じ `documentSettings` を持ち、タスクを 1 つも持たない `GRS JSON` とすること。'
const IMPS_1079_NO_SCHEMA = '`GRS` は、コピーするプロンプトを、(1) 画面の言語の原稿、(2) バージョンの 1 行（`grsJsonVersion:` と 1 字の空白に、初期テンプレート（`FR-027`）の `grsJsonVersion` の値を続けたもの）、(3) 土台の文書、の 3 つを (1)・(2)・(3) の順に空行で区切って連ねた 1 つの文字列とすること。'
const TP_9 = '`GRS` は、縦のズームに、表示する深さ `automaticallyShownDepth`（`S-629`）を保存すること'

const cellOf = (table: string, id: string): string => unbroken((specTable(table).rows.find((one) => one.id === id)?.cells ?? []).join(' '))

describe('CR-851 premise -- the clauses and the schema these cases read', () => {
  it('the frozen schema types seven places as Day, scrollPosition.leftEdgeDay among them', () => {
    expect(DAY_PATHS).toContain('/properties/documentSettings/properties/scrollPosition/properties/leftEdgeDay')
    expect(DAY_PATHS.length).toBeGreaterThanOrEqual(7)
    expect(DAY.test('2026-04-06')).toBe(true)
    expect(DAY.test('2026-04-06T00:00:00')).toBe(false)
  })

  it('S-77, SJ-2, SJ-5, SJ-6, AT-114, IMPS-1082, IMPS-1079 and TP-9 read as quoted', () => {
    expect(cellOf('T-202', 'S-77') + cellOf('T-203', 'S-77')).toContain(S_77_DAY)
    expect(cellOf('T-332', 'SJ-2')).toContain(SJ_2_TARGET)
    expect(cellOf('T-332', 'SJ-5')).toContain(SJ_5_MIDDLE)
    expect(cellOf('T-332', 'SJ-6')).toContain(SJ_6_MIDDLE)
    expect(unbroken(readRepoFile(join(ROOT, 'docs', 'spec', '_assets', 'fig-erd-detail.md'), 'utf8'))).toContain(AT_114_SNAPPED)
    expect(REQUIREMENTS).toContain(IMPS_1082)
    expect(REQUIREMENTS).toContain(IMPS_1079_NO_SCHEMA)
    expect(cellOf('T-226', 'TP-9')).toContain(TP_9)
  })

  it('the scenes are GRS JSON the frozen schema takes', () => {
    expect(schemaErrorsOf(grsJsonFileOf(taskGroupDocument(GROUPS, { scrollPosition: FAR_PLACE }, { tasks: flatTasks(), commentBoxes: [commentBoxOf(TIP_ON_TASK)] })))).toBe('')
  })
})


describe('Day -- every Day field the page writes is YYYY-MM-DD, and the written file validates (S-77, $defs/Day)', () => {
  it('the startup template opened as it ships: the written file holds days and validates', () => {
    const stage = stageOf(templateDocument())
    const file = writtenOf(stage)
    expect(notADay(file)).toEqual([])
    expect(schemaErrorsOf(file)).toBe('')
  })

  // Spec: IMPS-220, IMPS-221, CM-111
  it('after Zoom to Fit (IC-10): scrollPosition.leftEdgeDay is a day and the written file validates', async () => {
    const stage = stageOf(jumpScene(FAR_PLACE))
    await stage.take(FIT)
    const place = settingsOf(stage)['scrollPosition'] ?? {}
    expect(place['type'], 'premise: the fit sets a place').toBe('fixed')
    expect(place['leftEdgeDay']).toMatch(DAY)
    const file = writtenOf(stage)
    expect(notADay(file)).toEqual([])
    expect(schemaErrorsOf(file)).toBe('')
  })

  it('after Zoom to Fit on the startup template: the written file holds days and validates', async () => {
    const stage = stageOf(templateDocument())
    await stage.take(FIT)
    const file = writtenOf(stage)
    expect(notADay(file)).toEqual([])
    expect(schemaErrorsOf(file)).toBe('')
  })

  it('after Zoom to Fit with a fixed fit span (fitDayRange): firstDay and lastDay stay days', async () => {
    const stage = stageOf(
      jumpScene(FAR_PLACE, TIP_ON_TASK, { fitDayRange: { type: 'fixed', firstDay: '2026-04-06', lastDay: '2026-06-30' } }),
    )
    await stage.take(FIT)
    const file = writtenOf(stage)
    expect(file['documentSettings']['fitDayRange']).toEqual({ type: 'fixed', firstDay: '2026-04-06', lastDay: '2026-06-30' })
    expect(notADay(file)).toEqual([])
    expect(schemaErrorsOf(file)).toBe('')
  })

  // Spec: MK-1, MK-5, FR-016
  it.each([
    ['MK-1 (wheel, down)', { ...NO_MODS }, { x: 0, y: 300 }],
    ['MK-5 (Ctrl+Shift+wheel, sideways)', { ...NO_MODS, isCtrlPressed: true, isShiftPressed: true }, { x: 0, y: 300 }],
  ] as const)('after a scroll by %s: the written file holds days and validates', async (_name, modifiers, scrollPx) => {
    const stage = stageOf(jumpScene(FAR_PLACE))
    const area = stage.loop.current()?.regions.taskGroupLanes
    if (area === undefined) throw new Error('premise: a frame is drawn')
    const before = JSON.stringify(settingsOf(stage)['scrollPosition'])
    for (let turn = 0; turn < 3; turn += 1) {
      await stage.send({ kind: 'wheel', x: area.x + area.width / 2, y: area.y + area.height / 2, modifiers, notches: 1, scrollPx } as HumanInput)
    }
    const file = writtenOf(stage)
    expect(JSON.stringify(file['documentSettings']['scrollPosition']), 'premise: the scroll moved the place').not.toBe(before)
    expect(notADay(file)).toEqual([])
    expect(schemaErrorsOf(file)).toBe('')
  })

  // Spec: SJ-6, S-77
  it('after a search jump to a far task: scrollPosition.leftEdgeDay is a day and the written file validates', async () => {
    const stage = stageOf(jumpScene(FAR_PLACE))
    await stage.pressPart(TASK_ROW(TARGET_UID))
    const place = settingsOf(stage)['scrollPosition'] ?? {}
    expect(place['type']).toBe('fixed')
    expect(place['leftEdgeDay']).toMatch(DAY)
    expect(place['leftEdgeDay'], 'premise: the jump moved across').not.toBe(FAR_PLACE['leftEdgeDay'])
    const file = writtenOf(stage)
    expect(notADay(file)).toEqual([])
    expect(schemaErrorsOf(file)).toBe('')
  })

  it('after a search jump to a Comment Box whose tip is on a task: scrollPosition.leftEdgeDay is a day and the file validates', async () => {
    const stage = stageOf(jumpScene(FAR_PLACE))
    await stage.pressPart(BOX_ROW)
    const place = settingsOf(stage)['scrollPosition'] ?? {}
    expect(place['leftEdgeDay']).toMatch(DAY)
    const file = writtenOf(stage)
    expect(notADay(file)).toEqual([])
    expect(schemaErrorsOf(file)).toBe('')
  })

    it('after a Highlight Box is dragged two days along: firstDay and lastDay are days and the file validates', async () => {
    const box = {
      id: uuidOf(800),
      style: { fill: { color: { type: 'palette', name: 'yellow' }, opacityPercent: 30 }, stroke: { color: { type: 'theme' }, widthPx: 2 } },
      firstDay: '2026-04-20',
      lastDay: '2026-04-30',
      firstTaskGroupId: uuidOf(2),
      lastTaskGroupId: uuidOf(4),
    }
    const place = { ...FAR_PLACE, leftEdgeDay: '2026-04-01' }
    const stage = stageOf(
      decoded(taskGroupDocument(GROUPS, { scrollPosition: place, dayWidthPx: 20 }, { tasks: flatTasks(), highlightBoxes: [box] })),
    )
    const frame = stage.loop.current() as unknown as Loose
    const drawn = (frame['geometry']['highlightBoxes'] as Loose[]).find((one) => one['id'] === box.id)
    if (drawn === undefined) throw new Error('premise: the frame draws the highlight box')
    const rect = drawn['box'] as { x: number; y: number; width: number; height: number }
    const pxPerDay = frame['layout']['pxPerDay'] as number
    await stage.drag(rect.x + rect.width / 4, rect.y, 2 * pxPerDay, 0)
    const stored = ((stage.loop.document().scheduleData.highlightBoxes ?? []) as unknown as Loose[]).find((one) => one['id'] === box.id)
    expect(stored?.['firstDay'], 'premise: the drag moved the box').not.toBe(box.firstDay)
    expect(stored?.['firstDay']).toMatch(DAY)
    expect(stored?.['lastDay']).toMatch(DAY)
    const file = writtenOf(stage)
    expect(notADay(file)).toEqual([])
    expect(schemaErrorsOf(file)).toBe('')
  })
})


interface Landing {
  readonly place: Loose
  readonly boxMiddle: { readonly x: number; readonly y: number }
  readonly lanes: { readonly x: number; readonly y: number; readonly width: number; readonly height: number }
  readonly pinnedBandHeight: number
}

const landedBox = (stage: Stage): Landing => {
  const frame = stage.loop.current() as unknown as Loose
  const body = ((frame['geometry']['commentBoxes'] ?? []) as Loose[]).find((one) => one['id'] === BOX_ID)?.['body']
  if (body === undefined) throw new Error('the frame after the jump draws no comment box body')
  return {
    place: settingsOf(stage)['scrollPosition'] ?? {},
    boxMiddle: { x: body.x + body.width / 2, y: body.y + body.height / 2 },
    lanes: frame['regions']['taskGroupLanes'],
    pinnedBandHeight: Number(frame['layout']['pinnedBandHeight'] ?? 0),
  }
}

describe(`SJ-5 / SJ-6 / AT-114 -- a jump to a Comment Box whose tip is on a task keeps both edges of the place`, () => {
  const PX_EPS = 2

  it.each([
    ['from a fixed place far above and to the left', FAR_PLACE],
    ['from a place nobody has chosen yet (automatic)', { type: 'automatic' }],
  ] as const)('%s: the jump writes a fixed place with both the left edge day and the top edge task group', async (_name, start) => {
    const stage = stageOf(jumpScene(start))
    await stage.pressPart(BOX_ROW)
    const { place } = landedBox(stage)
    expect(place['type']).toBe('fixed')
    expect(place['leftEdgeDay']).toMatch(DAY)
    expect(typeof place['leftEdgeDayOffsetPercent']).toBe('number')
    expect(typeof place['topEdgeTaskGroupId']).toBe('string')
    expect(typeof place['topEdgeTaskGroupOffsetPercent']).toBe('number')
  })

  it.each([
    ['from a fixed place far above and to the left', FAR_PLACE],
    ['from a place nobody has chosen yet (automatic)', { type: 'automatic' }],
  ] as const)('%s: SJ-5 -- the box middle stands S-554 down the Task Group Lanes below the pinned band', async (_name, start) => {
    const stage = stageOf(jumpScene(start))
    await stage.pressPart(BOX_ROW)
    const { boxMiddle, lanes, pinnedBandHeight } = landedBox(stage)
    const roomTop = lanes.y + pinnedBandHeight
    const roomHeight = lanes.height - pinnedBandHeight
    expect(Math.abs(boxMiddle.y - (roomTop + roomHeight * S_554))).toBeLessThanOrEqual(PX_EPS)
  })

  it.each([
    ['from a fixed place far above and to the left', FAR_PLACE],
    ['from a place nobody has chosen yet (automatic)', { type: 'automatic' }],
  ] as const)('%s: SJ-6 -- a box narrower than the lanes is centred across', async (_name, start) => {
    const stage = stageOf(jumpScene(start))
    await stage.pressPart(BOX_ROW)
    const { boxMiddle, lanes } = landedBox(stage)
    expect(Math.abs(boxMiddle.x - (lanes.x + lanes.width / 2))).toBeLessThanOrEqual(PX_EPS)
  })

  it('SJ-6 -- the jump keeps the day width (the zoom is not changed)', async () => {
    const stage = stageOf(jumpScene(FAR_PLACE))
    const before = settingsOf(stage)['dayWidthPx']
    await stage.pressPart(BOX_ROW)
    expect(settingsOf(stage)['dayWidthPx']).toBe(before)
  })

  // Spec: SJ-2, T-328
  it('SJ-2 / AT-114 -- the task group revealed is the snapped task\'s band: it turns shown and its hidden-until-zoom-in parent automatic', async () => {
    const PARENT = uuidOf(100)
    const CHILD = uuidOf(101)
    const groups = [
      ...GROUPS.slice(0, 5),
      { id: PARENT, parentId: null, showMode: 'hiddenUntilZoomIn' as const },
      { id: CHILD, parentId: PARENT },
    ]
    const tasks = [
      ...flatTasks().slice(0, 5),
      taskOf(TARGET_UID, { start: '2026-06-01T08:00:00', finish: '2026-06-05T17:00:00', grs: { taskGroupId: CHILD } }),
    ]
    const stage = stageOf(
      decoded(
        taskGroupDocument(groups, { verticalZoom: { ratio: 1, automaticallyShownDepth: 1 }, scrollPosition: FAR_PLACE }, {
          tasks,
          commentBoxes: [commentBoxOf(TIP_ON_TASK)],
        }),
      ),
    )
    await stage.pressPart(BOX_ROW)
    const modeOf = (id: string): unknown =>
      ((stage.loop.document().scheduleData.taskGroups ?? []) as unknown as Loose[]).find((one) => one['id'] === id)?.['showMode'] ?? 'automatic'
    expect(modeOf(CHILD)).toBe('shown')
    expect(modeOf(PARENT)).toBe('automatic')
    const { place } = landedBox(stage)
    expect(place['type']).toBe('fixed')
    expect(place['leftEdgeDay']).toMatch(DAY)
    expect(typeof place['topEdgeTaskGroupId']).toBe('string')
  })

  it('control: a jump to the free-tip box in the same band lands the box the same way (the cases can tell a missed jump)', async () => {
    const free = { type: 'freePoint', dateTime: '2026-08-10T12:00:00', taskGroupId: TARGET_GROUP, taskGroupTopOffsetPercent: 50 }
    const stage = stageOf(jumpScene(FAR_PLACE, free))
    const before = landedBox(stage).boxMiddle
    await stage.pressPart(BOX_ROW)
    const { place, boxMiddle } = landedBox(stage)
    expect(place['type']).toBe('fixed')
    expect(boxMiddle).not.toEqual(before)
  })
})


const FENCED_JSON = /```json\s*\n([\s\S]*?)\n```/

const baseDocumentOf = (text: string): Loose => {
  const found = FENCED_JSON.exec(text.replace(/\r\n/g, '\n'))
  if (found === null) throw new Error('the copied prompt holds no json fence')
  return JSON.parse(found[1] ?? 'null') as Loose
}

describe(`IMPS-1082 / TP-9 -- ${IMPS_1082}`, () => {
  const copied = async (language: 'ja' | 'en'): Promise<string> => {
    const stage = exportStage(templateDocument(), SMALL_SCREEN, language)
    await stage.take(COPY_PROMPT)
    const last = stage.clipped[stage.clipped.length - 1]
    if (last === undefined || last.kind !== 'document') throw new Error(`${COPY_PROMPT} copied no text`)
    return last.text
  }

  it.each(['ja', 'en'] as const)('%s: the base document carries the template\'s documentSettings, the startup depth among them', async (language) => {
    const base = baseDocumentOf(await copied(language))
    expect(base['documentSettings']).toEqual(TEMPLATE['documentSettings'])
    expect(base['documentSettings']?.['verticalZoom']?.['automaticallyShownDepth']).toBe(
      TEMPLATE['documentSettings']['verticalZoom']['automaticallyShownDepth'],
    )
  })

  it('premise: the template holds a startup depth (TP-9)', () => {
    expect(Number.isInteger(TEMPLATE['documentSettings']?.['verticalZoom']?.['automaticallyShownDepth'])).toBe(true)
  })

  it('the base document holds the template\'s version and no task, and the frozen schema takes it', async () => {
    const base = baseDocumentOf(await copied('en'))
    expect(base['grsJsonVersion']).toBe(TEMPLATE['grsJsonVersion'])
    expect((base['scheduleData']?.['tasks'] ?? []) as unknown[]).toHaveLength(0)
    expect(schemaErrorsOf(base)).toBe('')
  })

  it(`${IMPS_1079_NO_SCHEMA} -- the copied text holds no schema`, async () => {
    const text = await copied('en')
    expect(text).not.toContain('"$defs"')
    expect(text).not.toContain('json-schema.org/draft/2020-12/schema')
  })
})
