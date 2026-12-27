// File: cr-541-wheel-escape-select-all-and-display-scale.test: CR-541: the plain wheel, the display-scale steps, Esc during a drag, and Ctrl+A in text entry.

import { afterEach, describe, expect, it } from 'vitest'

import type { HumanInput } from '../../src/adapter/input-command-translator/input-command-translator'
import { DEFAULT_DISPLAY_SCALE, DISPLAY_SCALE_STEPS } from '../fixtures/display-scale'
import {
  keyOf,
  NO_MODS,
  pointerOf,
  REQUIREMENTS,
  taskGroupDocument,
  shell,
  taskOf,
  type TaskGroupSeed,
  type ShellBench,
} from '../unit/cr-541-stage'

const Q19 = '`GRS` は、修飾なしのホイールの縦スクロール（表 T-023 の `MK-1`）で、入力装置が出した距離だけ `Task Group Lanes` を動かすこと'
const Q20 = '`GRS` は、1 つのタスクグループに満たない端数を `_assets/tbl-settings.md` の 表 T-203 の `S-176` に持つこと。'
const Q35 = '`IC-104` / `IC-105` と 表 T-036 の `SK-22` / `SK-23` が押されたとき、`GRS` は、押されるたびにメッセージを出すこと'
const Q36 = '押しても倍率が変わらなかったとき（いちばん大きい段で上げる側、いちばん小さい段で下げる側）も、`GRS` は、メッセージを出すこと'
const Q37 = '端の段で押して倍率が変わらなかったとき、`GRS` は、その入口（`SE-1` の後段と、縦軸のズームの 表 T-262 の `ZE-2` / `ZE-3`）に、`FR-029` の行えない理由の通知を出さないこと'
const Q39 = '⭐ プロパティパネルを進行中のドラッグより後に置くのは、ドラッグ中の `Esc` がほぼ「このドラッグをやめたい」という意味だからである —— ドラッグ中にパネルを先に閉じるとスケジュールが横に広がり'
const Q40 = '文字入力を確定していない間、`GRS` は、`SK-2`（`Ctrl+A`）を、ショートカットではなく欄の文字をすべて選ぶ操作としてブラウザーへ渡すこと'

describe('CR-541 -- the clauses still stand in the manuscript', () => {
  it.each([Q19, Q20, Q35, Q36, Q37, Q39, Q40])('%s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

const benches: ShellBench[] = []
const keep = (built: ShellBench): ShellBench => {
  benches.push(built)
  return built
}
afterEach(() => {
  for (const one of benches.splice(0)) one.restore()
})

const manyTaskGroups = (count: number): TaskGroupSeed[] =>
  Array.from({ length: count }, (_unused, index) => ({ id: `task-group-${String(index + 1).padStart(2, '0')}`, parentId: null }))

const wheelOf = (x: number, y: number, dy: number): HumanInput => ({
  kind: 'wheel',
  x,
  y,
  modifiers: NO_MODS,
  notches: 1,
  scrollPx: { x: 0, y: dy },
})

// Spec: FR-016, MK-1
describe('FR-016 -- MK-1 moves the chart by the distance the device gave', () => {
  const scrolled = (dy: number) => {
    const built = keep(shell(taskGroupDocument(manyTaskGroups(60))))
    const frame = built.loop.current()
    if (frame === null) throw new Error('premise: a frame was drawn')
    const area = frame.regions.taskGroupLanes
    const band = frame.layout.taskGroups[0]!.height
    const before = new Map(frame.layout.taskGroups.map((one) => [one.taskGroupId, one.y]))
    built.send(wheelOf(area.x + area.width / 2, area.y + area.height / 2, dy))
    const after = built.loop.current()!.layout.taskGroups
    const moved = after.filter((one) => before.has(one.taskGroupId)).map((one) => before.get(one.taskGroupId)! - one.y)
    return { built, band, moved }
  }

  it(Q19, () => {
    const { band, moved } = scrolled(10)
    expect(band, 'premise: a task group band is taller than the distance').toBeGreaterThan(10)
    expect(moved.length).toBeGreaterThan(0)
    for (const one of moved) expect(Math.abs(one), 'every task group moved by the distance').toBeCloseTo(10, 6)
  })

  it(Q20, () => {
    const { built, band } = scrolled(10)
    const position = built.loop.document().documentSettings?.scrollPosition
    const offset = Number(position?.type === 'fixed' ? position.topEdgeTaskGroupOffsetPercent : Number.NaN)
    expect(band).toBeGreaterThan(10)
    expect(offset, 'the part of a task group is held in S-176, not rounded away').toBeGreaterThan(0)
    expect(offset).toBeLessThan(100)
  })
})

const scaleBench = (displayScaleRatio: number, zoomY = 1): ShellBench =>
  keep(shell(taskGroupDocument(manyTaskGroups(4), { displayScaleRatio, verticalZoom: { ratio: zoomY } })))
const messageOf = (built: ShellBench): string | undefined => (built.last() as { scaleMessage?: string }).scaleMessage
const scaleOf = (built: ShellBench): number => Number(built.loop.document().documentSettings?.displayScaleRatio)
const percentOf = (ratio: number): number => Math.round(ratio * 100)
const HIGHEST = DISPLAY_SCALE_STEPS[DISPLAY_SCALE_STEPS.length - 1]!
const LOWEST = DISPLAY_SCALE_STEPS[0]!
const SK_22 = keyOf('+', { isCtrlPressed: true, isShiftPressed: true })
const SK_23 = keyOf('-', { isCtrlPressed: true, isShiftPressed: true })
const pressHeader = (built: ShellBench, icon: string): void => built.press('App Header', icon, null)

// Spec: SE-1, IC-105
describe('SE-1 -- a message on every press', () => {
  it.each([
    ['IC-105', null],
    ['IC-104', null],
    ['SK-22', SK_22],
    ['SK-23', SK_23],
  ] as const)(`${Q35} -- %s`, (name, input) => {
    const built = scaleBench(DEFAULT_DISPLAY_SCALE)
    expect(messageOf(built), 'premise: no message before a press').toBeUndefined()
    if (input === null) pressHeader(built, name)
    else built.send(input)
    expect(scaleOf(built), 'premise: the press moved the scale').not.toBe(DEFAULT_DISPLAY_SCALE)
    expect(messageOf(built) ?? '').toContain(`${percentOf(scaleOf(built))}%`)
  })

  it.each([
    ['IC-105 at the highest step', HIGHEST, 'IC-105'],
    ['SK-22 at the highest step', HIGHEST, SK_22],
    ['IC-104 at the lowest step', LOWEST, 'IC-104'],
    ['SK-23 at the lowest step', LOWEST, SK_23],
  ] as const)(`${Q36} -- %s`, (_name, start, press) => {
    const built = scaleBench(start)
    if (typeof press === 'string') pressHeader(built, press)
    else built.send(press)
    expect(scaleOf(built), 'premise: the press changed nothing').toBe(start)
    expect(messageOf(built) ?? '').toContain(`${percentOf(start)}%`)
  })
})

// Spec: SE-5, FR-029, IC-105, ZE-2
describe('SE-5 -- no FR-029 notification at an end', () => {
  it.each([
    ['IC-105 at the highest step', HIGHEST, 'IC-105'],
    ['SK-22 at the highest step', HIGHEST, SK_22],
    ['IC-104 at the lowest step', LOWEST, 'IC-104'],
    ['SK-23 at the lowest step', LOWEST, SK_23],
  ] as const)(`${Q37} -- display scale, %s`, (_name, start, press) => {
    const built = scaleBench(start)
    expect(built.notifications(), 'premise: no notification before the press').toEqual([])
    if (typeof press === 'string') pressHeader(built, press)
    else built.send(press)
    expect(scaleOf(built), 'premise: the press changed nothing').toBe(start)
    expect(built.notifications()).toEqual([])
  })

  it.each([
    ['ZE-2: Alt+- at the shrinking end', '-'],
    ['ZE-3: Alt++ at the growing end', '+'],
  ] as const)(`${Q37} -- vertical zoom, %s`, (_name, sign) => {
    const built = scaleBench(DEFAULT_DISPLAY_SCALE)
    const zoomY = (): number => Number(built.loop.document().documentSettings?.verticalZoom?.ratio)
    let previous = Number.NaN
    for (let step = 0; step < 80 && zoomY() !== previous; step += 1) {
      previous = zoomY()
      built.send(keyOf(sign, { isAltPressed: true }))
    }
    const atEnd = zoomY()
    // Why: the loop stops on the first press that changed nothing, which is already one end press.
    const notificationsBefore = built.notifications().length
    built.send(keyOf(sign, { isAltPressed: true }))
    expect(zoomY(), 'premise: at the end the press does not change zoomY').toBe(atEnd)
    expect(built.notifications().length, 'the end press raises no notification').toBe(notificationsBefore)
    expect(notificationsBefore, 'and none was standing from the presses that led there').toBe(0)
  })
})

// Spec: IN-4
describe('IN-4 -- Esc cancels the drag before the panel', () => {
  it(Q39, () => {
    const built = keep(
      shell(
        taskGroupDocument([{ id: 'task-group-1', parentId: null }, { id: 'task-group-2', parentId: null }], {
          scrollPosition: {
            type: 'fixed',
            leftEdgeDay: '2026-03-30',
            leftEdgeDayOffsetPercent: 0,
            topEdgeTaskGroupId: 'task-group-1',
            topEdgeTaskGroupOffsetPercent: 0,
          },
          dayWidthPx: 20,
        }, {
          tasks: [
            taskOf(1, { start: '2026-04-06T08:00:00', finish: '2026-04-17T17:00:00', grs: { taskGroupId: 'task-group-1' } }),
            taskOf(2, { grs: { taskGroupId: 'task-group-2' } }),
          ],
        }),
      ),
    )
    const shape = built.loop.current()!.geometry.tasks.find((one) => one.taskUid === 1)
    const plan = shape?.plan
    if (plan === null || plan === undefined || plan.form !== 'outline') throw new Error('premise: task 1 is drawn as an outline')
    const xs = plan.points.map((one) => one.x)
    const ys = plan.points.map((one) => one.y)
    const center = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }
    pressHeader(built, 'IC-17')
    expect(built.last().propertiesPanel, 'premise: IC-17 puts the properties panel out').not.toBeNull()
    const before = JSON.stringify((built.loop.document().scheduleData as any).tasks[0])
    built.send(pointerOf('down', center.x, center.y))
    built.send(pointerOf('move', center.x + 40, center.y))
    built.send(pointerOf('move', center.x + 80, center.y))
    built.send(keyOf('Esc'))
    expect(built.last().propertiesPanel, 'the first Esc leaves the panel out').not.toBeNull()
    built.send(pointerOf('up', center.x + 80, center.y))
    expect(JSON.stringify((built.loop.document().scheduleData as any).tasks[0]), 'the first Esc canceled the drag').toBe(before)
  })
})

// Spec: IN-5a, SK-2
describe('IN-5a -- Ctrl+A reaches the text field', () => {
  it(Q40, () => {
    const built = keep(shell(taskGroupDocument(manyTaskGroups(3)), { unsettledText: true }))
    const ctrlA = keyOf('A', { isCtrlPressed: true })
    expect(built.loop.isBrowserDefaultStopped(ctrlA), 'the browser keeps its select-all').toBe(false)
    built.send(ctrlA)
    const picked = built.loop.agentApiSeams().source.readSnapshot().selection
    expect(picked.items, 'SK-2 did not select the chart').toEqual([])
  })

  it(`${Q40} -- control: with no text entry, Ctrl+A is SK-2`, () => {
    const built = keep(shell(taskGroupDocument(manyTaskGroups(3))))
    const ctrlA = keyOf('A', { isCtrlPressed: true })
    built.send(ctrlA)
    const picked = built.loop.agentApiSeams().source.readSnapshot().selection
    expect(picked.items.length).toBeGreaterThan(0)
  })
})
