// File: First scroll after expand all: checks which parts of the drawn picture survive the first wheel turn.

import { expect, it, vi } from 'vitest'
import { keyOf, NO_MODS, SCREEN, shell, taskGroupDocument, taskOf, type ShellBench } from '../unit/cr-541-stage'
import { keyOfRow } from './cr-610-file-flow-stage'
import { exportStage, restoreAnimationFrames } from './w3-t3-frame-stage'
import type { HumanInput, InputModifiers } from '../../src/adapter/input-command-translator/input-command-translator'
import type { ScreenRect } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import type { Document } from '../../src/entity/document-model/document/document'
import * as layout from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import * as geometry from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'

const ROOT = 'root'
const CHILD_COUNT = 48
const STORED_RATIO = 2
const STORED_DEPTH = 4
const SCROLL_PX = 70
// Spec: MK-5
// Why: a fit leaves no row below to scroll to, so the first scroll after one goes sideways.
const SIDEWAYS: InputModifiers = { ...NO_MODS, isCtrlPressed: true, isShiftPressed: true }
const children = Array.from({ length: CHILD_COUNT }, (_, index) => ({
  id: `child-${index}`, parentId: ROOT, showMode: 'hiddenUntilZoomIn' as const,
}))
const rows = [{ id: ROOT, parentId: null }, ...children]
const tasks = rows.map((row, index) => taskOf(index + 1, {
  grs: { taskGroupId: row.id },
  ...(row.id === ROOT ? {} : { start: '2026-10-05T08:00:00', finish: '2026-10-09T17:00:00' }),
}))

/** @purity pure */
function wheelOver(lanes: ScreenRect, modifiers: InputModifiers): HumanInput {
  return {
    kind: 'wheel', modifiers, notches: 1, scrollPx: { x: 0, y: SCROLL_PX },
    x: lanes.x + lanes.width / 2, y: lanes.y + lanes.height / 2,
  }
}

/** @purity non-pure */
function scrollDown(bench: ShellBench): void {
  bench.send(wheelOver(bench.loop.current()!.regions.taskGroupLanes, NO_MODS))
}

/** @purity non-pure */
function expectFirstScrollToKeepExpandedPicture(verticalZoom: { ratio: number; automaticallyShownDepth?: number }): void {
  const bench = shell(taskGroupDocument(rows, { scrollPosition: { type: 'automatic' }, verticalZoom }, { tasks }))
  try {
    const opening = bench.loop.current()!
    expect(opening.layout.taskGroups).toHaveLength(1)
    expect(opening.unstoredZoom).not.toBeNull()
    const fits = vi.spyOn(layout, 'fitZoom')
    bench.press('Task Group Panel', 'IC-74', null)
    const expanded = bench.loop.current()!
    expect(expanded.layout.taskGroups).toHaveLength(rows.length)
    expect(expanded.unstoredZoom).toEqual(opening.unstoredZoom)
    expect(expanded.shownDepth).toBeLessThan(STORED_DEPTH)

    expect.soft(fits.mock.calls.length, 'fitZoom during expansion').toBe(0)
    fits.mockClear()
    const layouts = vi.spyOn(layout, 'documentLayoutOf')
    const shapes = vi.spyOn(geometry, 'scheduleGeometryOf')
    scrollDown(bench)
    const settings = bench.loop.document().documentSettings!
    expect.soft(settings.dayWidthPx).toBe(expanded.unstoredZoom!.dayWidthPx)
    expect.soft(settings.verticalZoom?.ratio).toBe(expanded.unstoredZoom!.verticalZoom.ratio)
    expect(settings.verticalZoom?.automaticallyShownDepth).toBe(verticalZoom.automaticallyShownDepth)
    expect(settings.scrollPosition?.type).toBe('fixed')
    const scrolled = bench.loop.current()!
    expect(scrolled.unstoredZoom).toBeNull()
    expect(scrolled.shownDepth).toBe(verticalZoom.automaticallyShownDepth ?? expanded.shownDepth)
    expect(scrolled.layout.taskGroups).toHaveLength(rows.length)
    expect(scrolled.layout.taskGroups[0]!.y).toBeLessThan(expanded.layout.taskGroups[0]!.y)
    expect.soft(fits.mock.calls.length, 'fitZoom').toBe(0)
    expect.soft(layouts.mock.calls.length, 'documentLayoutOf').toBe(0)
    expect.soft(shapes.mock.calls.length, 'scheduleGeometryOf').toBe(0)
  } finally {
    vi.restoreAllMocks()
    bench.restore()
  }
}

// Spec: SCN-925, UC-007, FR-004, FR-016, FR-018, FR-055, NFR-002, NFR-003
it('SCN-925: the first scroll keeps the expanded picture and the stored depth', () => {
  expectFirstScrollToKeepExpandedPicture({ ratio: STORED_RATIO, automaticallyShownDepth: STORED_DEPTH })
})

// Spec: SCN-926, UC-007, FR-004, FR-016, FR-055, NFR-002, NFR-003
it('SCN-926: the first scroll keeps the expanded picture without writing a depth', () => {
  expectFirstScrollToKeepExpandedPicture({ ratio: STORED_RATIO })
})

const PARENT = '00000000-0000-4000-8000-000000000001'
const CHILD = '00000000-0000-4000-8000-000000000002'
const SIBLING = '00000000-0000-4000-8000-000000000003'
const PARENT_DEPTH = 1
const CHILD_DEPTH = 2
const family = [{ id: PARENT, parentId: null }, { id: CHILD, parentId: PARENT }]

// Spec: SCN-927, UC-007, FR-016, FR-018, NFR-002, IC-15, CE-1
it('SCN-927: one vertical zoom step draws the automatic child at the same ratio', () => {
  const verticalZoom = { ratio: STORED_RATIO, automaticallyShownDepth: PARENT_DEPTH }
  const bench = shell(taskGroupDocument(family, { verticalZoom }))
  try {
    const opening = bench.loop.current()!
    expect(opening.settingsMeasuredWith.verticalZoom).toEqual(verticalZoom)
    expect(opening.shownDepth).toBe(PARENT_DEPTH)
    expect(opening.layout.taskGroups.map(group => group.taskGroupId)).toEqual([PARENT])
    const layouts = vi.spyOn(layout, 'documentLayoutOf')
    const shapes = vi.spyOn(geometry, 'scheduleGeometryOf')
    bench.press('App Header', 'IC-15', null)
    const deeper = bench.loop.current()!
    expect(bench.loop.document().documentSettings!.verticalZoom).toEqual({ ratio: STORED_RATIO, automaticallyShownDepth: CHILD_DEPTH })
    expect(deeper.shownDepth).toBe(CHILD_DEPTH)
    expect(deeper.layout.pxPerDay).toBe(opening.layout.pxPerDay)
    expect(deeper.layout.rectangleHeight).toBe(opening.layout.rectangleHeight)
    expect(deeper.layout.taskGroups.map(group => group.taskGroupId)).toEqual([PARENT, CHILD])
    expect(deeper.geometry.tasks.map(task => task.taskGroupId)).toContain(CHILD)
    expect(layouts.mock.calls.some(([, settings]) => settings.verticalZoom?.automaticallyShownDepth === CHILD_DEPTH)).toBe(true)
    expect(shapes.mock.calls.some(([, , placed]) => placed.taskGroups.some(group => group.taskGroupId === CHILD))).toBe(true)
  } finally {
    vi.restoreAllMocks()
    bench.restore()
  }
})

// Spec: CE-3, FR-016, FR-055, FR-031, S-629
it('undo and save keep the first depth after deleting the top group forces a shallower fit', async () => {
  const document = taskGroupDocument([...family, { id: SIBLING, parentId: null }])
  const stage = exportStage(document as unknown as Document)
  try {
    expect(stage.loop.current()!.shownDepth).toBe(CHILD_DEPTH)
    await stage.pressRow('Task Group Panel', 'IC-82', PARENT)
    expect(stage.lastView().confirmation?.question).toBe('QN-1')
    await stage.press(keyOf('Y'))
    expect(stage.loop.document().scheduleData.taskGroups?.map(group => group.id)).toEqual([SIBLING])
    expect(stage.loop.document().documentSettings!.scrollPosition?.type).toBe('automatic')
    const fitted = stage.loop.current()!
    expect(fitted.shownDepth).toBe(PARENT_DEPTH)
    await stage.press(wheelOver(fitted.regions.taskGroupLanes, SIDEWAYS))
    expect(stage.loop.document().documentSettings!.scrollPosition?.type).toBe('fixed')
    expect(stage.loop.document().documentSettings!.verticalZoom?.automaticallyShownDepth).toBeUndefined()
    await stage.take('IC-5')
    expect(stage.loop.document().documentSettings!.verticalZoom?.automaticallyShownDepth).toBeUndefined()
    expect(stage.loop.current()!.shownDepth).toBe(CHILD_DEPTH)
    expect(stage.loop.current()!.layout.taskGroups.map(group => group.taskGroupId)).toContain(CHILD)
    await stage.press(keyOfRow('SK-11'))
    expect(stage.written).toHaveLength(1)
    const saved = JSON.parse(new TextDecoder().decode(stage.written[0]!.bytes))
    expect(saved.documentSettings.verticalZoom.automaticallyShownDepth).toBe(CHILD_DEPTH)
  } finally {
    restoreAnimationFrames()
  }
})

const SHORT_SCREEN_PX = 300
const TALL_SCREEN_PX = 2400
const crowded = [
  { id: PARENT, parentId: null },
  ...Array.from({ length: 24 }, (_, index) => ({ id: `crowd-${index}`, parentId: PARENT })),
  { id: SIBLING, parentId: null },
  { id: CHILD, parentId: SIBLING },
]

/** @purity semi-pure-mutable */
function drawnRowsOf(bench: ShellBench): { readonly depth: number | undefined; readonly rows: readonly string[] } {
  const frame = bench.loop.current()!
  return { depth: frame.shownDepth, rows: frame.layout.taskGroups.map(group => group.taskGroupId) }
}

// Spec: CE-3, CE-2, FR-016, FR-055, OP-10, S-629
it.each([
  { from: TALL_SCREEN_PX, to: SHORT_SCREEN_PX, before: CHILD_DEPTH, after: PARENT_DEPTH },
  { from: SHORT_SCREEN_PX, to: TALL_SCREEN_PX, before: PARENT_DEPTH, after: CHILD_DEPTH },
])('the first scroll after the screen height goes from $from to $to keeps the rows the new fit drew', ({ from, to, before, after }) => {
  const bench = shell(taskGroupDocument(crowded, { scrollPosition: { type: 'automatic' } }))
  try {
    bench.loop.resize({ ...SCREEN, height: from })
    bench.send(keyOf('F13'))
    expect(drawnRowsOf(bench).depth).toBe(before)
    bench.loop.resize({ ...SCREEN, height: to })
    bench.send(keyOf('F13'))
    const fitted = drawnRowsOf(bench)
    expect(fitted.depth).toBe(after)
    bench.send(wheelOver(bench.loop.current()!.regions.taskGroupLanes, SIDEWAYS))
    expect(bench.loop.document().documentSettings!.scrollPosition?.type).toBe('fixed')
    expect(drawnRowsOf(bench)).toEqual(fitted)
  } finally {
    bench.restore()
  }
})

// Spec: CE-3, FR-016, FR-055, OP-10, S-629
it('the first scroll keeps the rows of a deeper fit made after the crowded top group is deleted', async () => {
  const stage = exportStage(taskGroupDocument(crowded, { scrollPosition: { type: 'automatic' } }) as unknown as Document)
  try {
    expect(stage.loop.current()!.shownDepth).toBe(PARENT_DEPTH)
    await stage.pressRow('Task Group Panel', 'IC-82', PARENT)
    await stage.press(keyOf('Y'))
    const fitted = stage.loop.current()!
    expect(fitted.shownDepth).toBe(CHILD_DEPTH)
    expect(fitted.layout.taskGroups.map(group => group.taskGroupId)).toEqual([SIBLING, CHILD])
    await stage.press(wheelOver(fitted.regions.taskGroupLanes, SIDEWAYS))
    expect(stage.loop.document().documentSettings!.scrollPosition?.type).toBe('fixed')
    expect(stage.loop.current()!.shownDepth).toBe(CHILD_DEPTH)
    expect(stage.loop.current()!.layout.taskGroups.map(group => group.taskGroupId)).toEqual([SIBLING, CHILD])
  } finally {
    restoreAnimationFrames()
  }
})
