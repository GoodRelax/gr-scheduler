// Table T-388 (FR-081): the selection holds only drawn tasks, read from docs/spec only and pressed on the shell bench.

import { afterEach, describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import type { ScreenPart } from '../../src/adapter/screen-renderer/screen-renderer'
import { figuresKeyed } from '../fixtures/svg-selected-scene'
import { day, sceneOf, taskOf as sceneTaskOf } from './cr-430-cross-section-scene'
import { keyOf, rowOf, shell, taskGroupDocument, taskOf, TEMPLATE, type ShellBench, type TaskGroupSeed } from './cr-541-stage'

const benches: ShellBench[] = []
afterEach(() => {
  for (const one of benches.splice(0)) one.restore()
})

// Spec: HF-11, SK-2
const FOLD_ALL_BELOW = rowOf('T-109', 'IC-77').id
const SELECT_ALL = keyOf('A', { isCtrlPressed: true })

type Seat = { readonly uid: number; readonly on: string; readonly part?: Record<string, unknown> }

const benchOf = (groups: readonly TaskGroupSeed[], seats: readonly Seat[], settings: Record<string, unknown> = {}): ShellBench => {
  const built = shell(taskGroupDocument(groups, settings, { tasks: seats.map((one) => taskOf(one.uid, { ...(one.part ?? {}), grs: { taskGroupId: one.on } })) }))
  benches.push(built)
  return built
}

// Why: CR-919 answers the selection as AV-39: selectedItems of { type, taskUid } and isInSelectionOrder.
const selectionOf = (built: ShellBench): { selectedItems: { type: string; taskUid: number }[]; isInSelectionOrder: boolean } =>
  installAgentApi({ ...built.loop.agentApiSeams(), writerName: 't-388', schemaVersion: TEMPLATE.grsJsonVersion } as never).readSelection() as never
const selectedUids = (built: ShellBench): readonly number[] => selectionOf(built).selectedItems.filter((one) => one.type === 'task').map((one) => one.taskUid)

type Pt = { x: number; y: number }
const centerOf = (points: readonly Pt[]): Pt => {
  const xs = points.map((one) => one.x)
  const ys = points.map((one) => one.y)
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }
}
const barPoints = (bar: { points?: readonly Pt[]; from?: Pt; to?: Pt } | null | undefined): readonly Pt[] =>
  bar === null || bar === undefined ? [] : (bar.points ?? [bar.from, bar.to].filter((one): one is Pt => one !== undefined))

// Spec: SL-2, SL-4
const pickTask = (built: ShellBench, uid: number, shift = false): void => {
  const drawn = built.loop.current()?.geometry.tasks.find((one) => one.taskUid === uid) as { plan: never } | undefined
  const points = barPoints(drawn?.plan)
  if (points.length === 0) throw new Error(`Task ${uid} drew no plan bar to press`)
  const at = centerOf(points)
  built.click(at.x, at.y, { isShiftPressed: shift })
}

const fold = (built: ShellBench, taskGroupId: string): void => {
  built.aim({ part: 'Task Group Panel', entry: FOLD_ALL_BELOW, format: null, taskGroupId, resourceUid: null, dividerPanel: null, noticeDismissKey: null } as ScreenPart)
  built.click(80, 120)
  built.aim(null)
}

const drawnUids = (built: ShellBench): readonly number[] => (built.loop.current()?.geometry.tasks ?? []).map((one) => one.taskUid).sort((a, b) => a - b)

const TREE: readonly TaskGroupSeed[] = [
  { id: 'g1', parentId: null, showMode: 'shown' },
  { id: 'g1a', parentId: 'g1', showMode: 'shown' },
  { id: 'g2', parentId: null },
  { id: 'g3', parentId: null, showMode: 'hidden' },
]

describe('T-388 -- an undrawn task is never taken', () => {
  // Spec: IMPS-226, IMPS-227
  it('IMPS-226 / IMPS-227: select-all (SL-5) takes the drawn tasks and leaves the Task on a task group FR-018 does not draw', () => {
    const built = benchOf(TREE, [{ uid: 1, on: 'g1' }, { uid: 2, on: 'g1a' }, { uid: 3, on: 'g2' }, { uid: 4, on: 'g3' }])
    expect(drawnUids(built), 'premise: the hidden task group draws no Task').toEqual([1, 2, 3])
    built.send(SELECT_ALL)
    expect([...selectedUids(built)].sort((a, b) => a - b)).toEqual([1, 2, 3])
  })
})

describe('T-388 -- a task that stops being drawn leaves the selection', () => {
  // Spec: IMPS-228
  it('IMPS-228: folding the parent task group drops the Task of the folded child from the selection at once', () => {
    const built = benchOf(TREE, [{ uid: 1, on: 'g1' }, { uid: 2, on: 'g1a' }, { uid: 3, on: 'g2' }])
    built.send(SELECT_ALL)
    expect([...selectedUids(built)].sort((a, b) => a - b), 'premise').toEqual([1, 2, 3])
    fold(built, 'g1')
    expect(drawnUids(built), 'premise: the folded child draws no Task').not.toContain(2)
    expect([...selectedUids(built)].sort((a, b) => a - b)).toEqual([1, 3])
  })

  // Spec: IMPS-229
  it('IMPS-229: the dropped Task leaves the SL-7b order, and the others keep their picked order', () => {
    const built = benchOf(TREE, [{ uid: 1, on: 'g1' }, { uid: 2, on: 'g1a' }, { uid: 3, on: 'g2' }])
    pickTask(built, 3)
    pickTask(built, 2, true)
    pickTask(built, 1, true)
    expect(selectionOf(built), 'premise: an ordered pick 3, 2, 1').toEqual({ selectedItems: [3, 2, 1].map((taskUid) => ({ type: 'task', taskUid })), isInSelectionOrder: true })
    fold(built, 'g1')
    expect(selectionOf(built)).toEqual({ selectedItems: [3, 1].map((taskUid) => ({ type: 'task', taskUid })), isInSelectionOrder: true })
  })
})

describe('T-388 -- a task drawn by one figure only', () => {
  // Spec: IMPS-230
  it('IMPS-230: with the plan hidden, pressing the drawn actual selects the Task', () => {
    const built = benchOf(
      [{ id: 'g1', parentId: null }],
      [{ uid: 1, on: 'g1', part: { actualStart: '2026-04-06T08:00:00', actualFinish: '2026-04-10T17:00:00', percentComplete: 100 } }],
      { scheduleCanvasElements: { ...TEMPLATE.documentSettings.scheduleCanvasElements, isPlanBarVisible: false } },
    )
    const drawn = built.loop.current()?.geometry.tasks.find((one) => one.taskUid === 1) as { plan: never; actual: never } | undefined
    expect(barPoints(drawn?.plan), 'premise: no plan is drawn').toEqual([])
    const actual = barPoints(drawn?.actual)
    expect(actual.length, 'premise: the actual is drawn').toBeGreaterThan(0)
    const at = centerOf(actual)
    built.click(at.x, at.y)
    expect(selectedUids(built)).toEqual([1])
  })

  // Spec: IMPS-231
  it('IMPS-231: the SL-8 frame of a Task whose plan is hidden is built from the drawn actual, not from the hidden plan', () => {
    const task = sceneTaskOf({ uid: 1, name: 'Basic design', start: day(2), finish: day(20), actualStart: day(2), actualFinish: day(5), percentComplete: 100 })
    const shown = sceneOf({ tasks: [task], selectTaskUid: 1 })
    const hidden = sceneOf({ tasks: [task], selectTaskUid: 1, settings: { 'scheduleCanvasElements.isPlanBarVisible': false } })
    const widthOf = (svg: string): number => Number(figuresKeyed(svg, 'task-1-frame')[0]?.['width'] ?? NaN)
    const actualPoints = barPoints((hidden.taskOf(1) as unknown as { actual: never }).actual)
    expect(actualPoints.length, 'premise: the actual is drawn').toBeGreaterThan(0)
    const actualWidth = Math.max(...actualPoints.map((one) => one.x)) - Math.min(...actualPoints.map((one) => one.x))
    expect(widthOf(shown.svg()), 'premise: with the plan shown the frame spans the plan').toBeGreaterThan(actualWidth * 2)
    expect(widthOf(hidden.svg())).toBeLessThan(actualWidth * 2)
    expect(widthOf(hidden.svg())).toBeGreaterThanOrEqual(actualWidth)
  })
})
