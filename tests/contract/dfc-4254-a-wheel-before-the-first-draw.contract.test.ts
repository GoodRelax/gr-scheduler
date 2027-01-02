// File: DFC-4254 (CR-999): a wheel turn that arrives before the first frame of a replaced document, or of the fit key's write, never carries the former picture's zoom or place into the document.

import { describe, expect, it } from 'vitest'
import { HERE_TASK_GROUP, closeImportReport, jsonBytes, keyOfRow, replaceWith, settle, shellStage, OPEN_CHOOSER, type ShellStage } from './cr-610-file-flow-stage'
import { NO_MODS, SCREEN, keyOf, pointerOf, taskGroupDocument, taskOf } from '../unit/cr-541-stage'
import type { HumanInput, InputModifiers, KeyInput } from '../../src/adapter/input-command-translator/input-command-translator'
import type { Document } from '../../src/entity/document-model/document/document'

const ROW_COUNT = 60
const SCROLL_PX = 70
const SHORT_START = '2026-04-06'
const LONG_START = '2024-02-05'
const ZOOM_IN_ACROSS = keyOf('+', { isShiftPressed: true }) as KeyInput
const DIFFERENCE_REVIEW = 'Difference Review Dialog'
const CTRL: InputModifiers = { ...NO_MODS, isCtrlPressed: true }
const rows = Array.from({ length: ROW_COUNT }, (_, index) => ({
  id: index === 0 ? HERE_TASK_GROUP : `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
  parentId: null,
  showMode: 'shown' as const,
}))

/** @purity pure */
function planFrom(startOf: (index: number) => string, finish: string): Document {
  const tasks = rows.map((row, index) => taskOf(index + 1, { start: `${startOf(index)}T08:00:00`, finish: `${finish}T17:00:00`, grs: { taskGroupId: row.id } }))
  return taskGroupDocument(rows, { dayWidthPx: 9, scrollPosition: { type: 'automatic' } }, { tasks }) as unknown as Document
}
const shortPlan = (): Document => planFrom(() => SHORT_START, '2026-04-10')
const longPlan = (): Document => planFrom(() => LONG_START, '2026-10-30')
// Why: deleting the top row shortens the plan, so the fits on the two sides of an undo differ.
const longTopPlan = (): Document => planFrom((index) => (index === 0 ? LONG_START : SHORT_START), '2026-04-10')

/** @purity pure */
function wheel(modifiers: InputModifiers): HumanInput {
  return { kind: 'wheel', modifiers, notches: modifiers.isCtrlPressed ? -1 : 1, scrollPx: { x: 0, y: SCROLL_PX }, x: SCREEN.width / 2, y: SCREEN.height / 2 }
}

/** @purity semi-pure-mutable */
function placeAndZoomOf(stage: ShellStage): unknown {
  const { dayWidthPx, verticalZoom, scrollPosition } = stage.loop.document().documentSettings ?? {}
  return { dayWidthPx, verticalZoom, scrollPosition }
}

/** @purity pure */
function leftEdgeOf(settings: NonNullable<Document['documentSettings']>): unknown {
  const place = settings.scrollPosition
  return place?.type === 'fixed' ? [place.leftEdgeDay, Math.round(place.leftEdgeDayOffsetPercent)] : null
}

type Turn = 'beforeTheFrame' | 'afterTheFrame'
type Road = (stage: ShellStage) => Promise<void>

// Why: a browser hands a wheel turn over at the start of a paint, ahead of the frame asked before it; this hands one over on
// either side of the first frame that follows the change the road makes.
/** @purity non-pure */
async function settingsAfterATurn(at: Turn, turned: HumanInput, first: Document, prepare: Road, change: Road): Promise<unknown> {
  const stage = await shellStage({ document: first })
  await prepare(stage)
  const former = stage.loop.document()
  const ask = globalThis.requestAnimationFrame
  let isTurned = false
  /** @purity non-pure */
  const turnOnce = (side: Turn): void => {
    if (isTurned || side !== at || stage.loop.document() === former) return
    isTurned = true
    stage.loop.receiveInput(turned)
  }
  globalThis.requestAnimationFrame = (callback) => ask((time) => {
    turnOnce('beforeTheFrame')
    callback(time)
    turnOnce('afterTheFrame')
  })
  await change(stage)
  await settle()
  await stage.repaint()
  expect(isTurned, 'precondition: no frame followed the change').toBe(true)
  return placeAndZoomOf(stage)
}

/** @purity pure */
const typeOfPlace = (written: unknown): string | undefined => (written as Document['documentSettings'])?.scrollPosition?.type

const nothing: Road = async () => undefined
const openLong: Road = (stage) => replaceWith(stage, stage.file('long.json', jsonBytes(longPlan())))
const openLongThenZoom: Road = async (stage) => {
  await openLong(stage)
  await stage.key(ZOOM_IN_ACROSS)
  await stage.key(ZOOM_IN_ACROSS)
}
const reopen: Road = async (stage) => {
  await stage.key(keyOfRow('SK-21'))
  if (stage.last().confirmation !== null) await stage.answer('proceed')
}
const deleteLongTop: Road = async (stage) => {
  await stage.press('Task Group Panel', 'IC-82', { taskGroupId: HERE_TASK_GROUP })
  if (stage.last().confirmation !== null) await stage.answer('proceed')
}
const undo: Road = (stage) => stage.key(keyOfRow('SK-6'))
const redo: Road = (stage) => stage.key(keyOf('Y', { isCtrlPressed: true }) as KeyInput)
const deleteLongTopThenUndo: Road = async (stage) => {
  await deleteLongTop(stage)
  await undo(stage)
}
const merge: Road = async (stage) => {
  await stage.open(stage.file('theirs.json', jsonBytes(longPlan())))
  await stage.press(OPEN_CHOOSER(), 'IC-72')
  if (stage.last().openModal?.surface === DIFFERENCE_REVIEW) await stage.press(DIFFERENCE_REVIEW, 'IC-96')
  await closeImportReport(stage)
}
const startAfresh: Road = async (stage) => {
  await stage.key(keyOfRow('SK-25'))
  if (stage.last().confirmation !== null) await stage.answer('proceed')
}

describe('a wheel turn before the first frame of a replaced document', () => {
  // Spec: SCN-947, UC-007, FR-016, FR-055, FR-087, T-230, OP-10
  it('SCN-947: a scroll writes the zoom and the left edge of the opened document, not the former one', async () => {
    const opened = await shellStage({ document: shortPlan() })
    const shortWidth = opened.loop.current()!.unstoredZoom!.dayWidthPx
    await openLong(opened)
    const fitted = opened.loop.current()!.unstoredZoom!
    expect(fitted.dayWidthPx).not.toBe(shortWidth)
    const after = (await settingsAfterATurn('beforeTheFrame', wheel(NO_MODS), shortPlan(), nothing, openLong)) as any
    expect(after.dayWidthPx).toBe(fitted.dayWidthPx)
    expect(after.verticalZoom.ratio).toBe(fitted.verticalZoom.ratio)
    expect(after.scrollPosition.type).toBe('fixed')
    expect(after.scrollPosition.leftEdgeDay.slice(0, 4)).not.toBe('2026')
  })

  // Spec: SCN-948, UC-007, T-230, RD-1, RD-2, RD-3, RD-4, RD-7, OP-10, IMPS-2080
  it.each<{ road: string; writes: 'fixed' | 'automatic'; first?: () => Document; turned: HumanInput; prepare: Road; change: Road }>([
    { road: 'opening another file', writes: 'fixed', turned: wheel(NO_MODS), prepare: nothing, change: openLong },
    { road: 'opening another file', writes: 'fixed', turned: wheel(CTRL), prepare: nothing, change: openLong },
    { road: 'reading the same file again', writes: 'fixed', turned: wheel(NO_MODS), prepare: openLongThenZoom, change: reopen },
    { road: 'reading the same file again', writes: 'fixed', turned: wheel(CTRL), prepare: openLongThenZoom, change: reopen },
    { road: 'opening another file', writes: 'fixed', turned: ZOOM_IN_ACROSS, prepare: nothing, change: openLong },
    // Why: undo and redo stay the same document and keep its fit; the report a merge leaves open, and an empty document, take no turn.
    { road: 'undo (turned down)', writes: 'fixed', turned: wheel(NO_MODS), first: longTopPlan, prepare: deleteLongTop, change: undo },
    { road: 'redo (turned down)', writes: 'fixed', turned: wheel(NO_MODS), first: longTopPlan, prepare: deleteLongTopThenUndo, change: redo },
    { road: 'a merge', writes: 'automatic', turned: wheel(NO_MODS), prepare: nothing, change: merge },
    { road: 'starting a new document', writes: 'automatic', turned: wheel(NO_MODS), prepare: nothing, change: startAfresh },
  ])('SCN-948: after $road a $turned.kind before the frame writes what the same one after it writes (Ctrl $turned.modifiers.isCtrlPressed)', async ({ turned, writes, first = shortPlan, prepare, change }) => {
    const before = await settingsAfterATurn('beforeTheFrame', turned, first(), prepare, change)
    const after = await settingsAfterATurn('afterTheFrame', turned, first(), prepare, change)
    expect(before).toEqual(after)
    expect(typeOfPlace(after), 'precondition: the turn scrolled or zoomed').toBe(writes)
  })
})

// Why: the fit key shows the hidden child again, whose task is later than the parent's, so it writes another zoom than the drawn one.
/** @purity pure */
function planWithHiddenLaterChild(): Document {
  const parent = rows[0]!.id
  const child = rows[1]!.id
  const tasks = [
    taskOf(1, { grs: { taskGroupId: parent } }),
    taskOf(2, { start: '2026-10-05T08:00:00', finish: '2026-10-09T17:00:00', grs: { taskGroupId: child } }),
  ]
  const family = [{ id: parent, parentId: null }, { id: child, parentId: parent, showMode: 'hiddenUntilZoomIn' as const }]
  return taskGroupDocument(family, { scrollPosition: { type: 'automatic' } }, { tasks }) as unknown as Document
}

describe('the frame drawn ahead of an input', () => {
  // Spec: T-230, IMPS-2080
  it('T-230: an unpressed move before the first frame of an opened document draws no frame of its own', async () => {
    const stage = await shellStage({ document: shortPlan() })
    const former = stage.loop.document()
    const ask = globalThis.requestAnimationFrame
    const drawn: boolean[] = []
    globalThis.requestAnimationFrame = (callback) => ask((time) => {
      if (stage.loop.document() !== former && drawn.length === 0) {
        for (const input of [pointerOf('move', 3, 3), wheel(NO_MODS)]) {
          const picture = stage.loop.current()
          stage.loop.receiveInput(input)
          drawn.push(stage.loop.current() !== picture)
        }
      }
      callback(time)
    })
    await openLong(stage)
    expect(drawn).toEqual([false, true])
  })

  // Spec: T-230, IMPS-2080
  it('T-230: a zoom notch held while the document is replaced zooms the picture of the new document', async () => {
    const stage = await shellStage({ document: shortPlan() })
    await openLong(stage)
    const fitted = stage.loop.current()!.unstoredZoom!.dayWidthPx
    const held = await shellStage({ document: shortPlan() })
    held.loop.receiveInput(wheel(CTRL))
    held.loop.holdDocument({ row: 'RD-6', document: longPlan() })
    await held.repaint()
    const zoomed = held.loop.document().documentSettings!.dayWidthPx!
    expect(zoomed).toBeGreaterThan(fitted)
    expect(zoomed).toBeLessThan(2 * fitted)
  })
})

describe('an Agent API call before the first frame of a replaced document', () => {
  // Spec: T-230, CM-117, ZE-12
  it('T-230: a vertical zoom asked before the frame writes the zoom and the place of the opened document', async () => {
    const stage = await shellStage({ document: shortPlan() })
    stage.loop.holdDocument({ row: 'RD-6', document: longPlan() })
    const seams = stage.loop.agentApiSeams()
    seams.source.readSnapshot()
    const early = seams.pageVerticalZoomWrites?.({ type: 'verticalZoomIn' })
    await stage.repaint()
    expect(early).toEqual(seams.pageVerticalZoomWrites?.({ type: 'verticalZoomIn' }))
    expect(early).not.toHaveLength(0)
  })
})

describe('a turn before the frame that follows a zoom away from the fit', () => {
  // Spec: SCN-949, UC-007, FR-016, FR-055, OP-10
  it('SCN-949: a scroll keeps the zoom, the depth and the left edge the fit key wrote', async () => {
    const stage = await shellStage({ document: planWithHiddenLaterChild() })
    const drawn = stage.loop.current()!.unstoredZoom!
    stage.loop.receiveInput(keyOfRow('SK-18'))
    const fitted = stage.loop.document().documentSettings!
    expect(fitted.scrollPosition?.type).toBe('fixed')
    expect(fitted.dayWidthPx, 'precondition: the fit key wrote the drawn zoom').not.toBe(drawn.dayWidthPx)
    stage.loop.receiveInput(wheel(NO_MODS))
    const turned = stage.loop.document().documentSettings!
    expect(turned.dayWidthPx).toBe(fitted.dayWidthPx)
    expect(turned.verticalZoom).toEqual(fitted.verticalZoom)
    expect(leftEdgeOf(turned)).toEqual(leftEdgeOf(fitted))
  })

  // Spec: OP-10, IMPS-2080
  it('OP-10: a scroll after a held zoom notch keeps the zoom the notch wrote', async () => {
    const stage = await shellStage({ document: longPlan() })
    const drawn = stage.loop.current()!.unstoredZoom!
    stage.loop.receiveInput(wheel(CTRL))
    stage.loop.receiveInput(wheel(NO_MODS))
    expect(stage.loop.document().documentSettings!.dayWidthPx).toBeGreaterThan(drawn.dayWidthPx)
  })
})
