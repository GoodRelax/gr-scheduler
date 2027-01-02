// File: t-394-the-route-the-front-and-the-halo.test: T-394: the route of a dependency line (lag, actuals, pan and zoom, manual moves), which line is in front, and the ground-colored halo.

import { afterEach, describe, expect, it } from 'vitest'

import type { Point } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { settingRow } from '../fixtures/setting-number'
import {
  day,
  dayWidthFor,
  documentOf,
  drawnTaskOf,
  elementsOf,
  leftHalf,
  link,
  linksOf,
  planBoxOf,
  pointer,
  pointsIn,
  restoreAnimationFrames,
  rightHalf,
  stage,
  type Stage,
  type SvgElement,
  type TaskSeed,
} from './t-394-stage'

afterEach(restoreAnimationFrames)

const FS = 1

const routeOf = (built: Stage, from: number, to: number): readonly Point[] => {
  const found = built.geometry().dependencies.find((one) => one.predecessorUid === from && one.successorUid === to)
  if (found === undefined) throw new Error(`no line ${from} -> ${to} in this frame`)
  return found.points
}

// Why: a line is drawn as a halo (the one with a mask) under its main stroke; both carry data-figure dep-<from>-<to>.
const partsOf = (svg: string, from: number, to: number): { halo: SvgElement; main: SvgElement } => {
  const mine = elementsOf(svg).filter((one) => one.tag === 'polyline' && one.attrs['data-figure'] === `dep-${from}-${to}`)
  const halo = mine.find((one) => one.attrs['mask'] !== undefined)
  const main = mine.find((one) => one.attrs['mask'] === undefined)
  if (halo === undefined || main === undefined) throw new Error(`line ${from} -> ${to} is not drawn as a halo and a main stroke`)
  return { halo, main }
}

interface Rect {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

const sparedOf = (svg: string, halo: SvgElement): readonly Rect[] => {
  const id = /url\(#([^)]+)\)/.exec(halo.attrs['mask'] ?? '')?.[1]
  const body = new RegExp(`<mask\\b[^>]*id="${id}"[^>]*>([\\s\\S]*?)</mask>`).exec(svg)?.[1] ?? ''
  return elementsOf(body)
    .filter((one) => one.tag === 'rect' && one.attrs['fill'] === 'black')
    .map((one) => ({ x: Number(one.attrs['x']), y: Number(one.attrs['y']), width: Number(one.attrs['width']), height: Number(one.attrs['height']) }))
}

const isIn = (at: Point, box: Rect): boolean => at.x >= box.x && at.x <= box.x + box.width && at.y >= box.y && at.y <= box.y + box.height

// Why: only axis-parallel runs are drawn, so a crossing is a vertical run of one line over a horizontal run of the other.
const crossingOf = (a: readonly Point[], b: readonly Point[]): Point | null => {
  for (let i = 1; i < a.length; i += 1) {
    for (let j = 1; j < b.length; j += 1) {
      const [p, q, r, s] = [a[i - 1]!, a[i]!, b[j - 1]!, b[j]!]
      const [vertical, horizontal] = p.x === q.x && r.y === s.y ? [[p, q], [r, s]] : r.x === s.x && p.y === q.y ? [[r, s], [p, q]] : [null, null]
      if (vertical === null || horizontal === null) continue
      const x = vertical[0]!.x
      const y = horizontal[0]!.y
      const inX = x > Math.min(horizontal[0]!.x, horizontal[1]!.x) && x < Math.max(horizontal[0]!.x, horizontal[1]!.x)
      const inY = y > Math.min(vertical[0]!.y, vertical[1]!.y) && y < Math.max(vertical[0]!.y, vertical[1]!.y)
      if (inX && inY) return { x, y }
    }
  }
  return null
}

// Why: line 2 -> 4 runs along under task 1's row band while line 1 -> 3 drops through it, so the two cross.
const CROSSING: readonly TaskSeed[] = [
  { uid: 1, part: { name: 'Basic design', start: day(6), finish: day(8) } },
  { uid: 2, part: { name: 'Requirements', start: day(3), finish: day(5) } },
  { uid: 3, part: { name: 'Detailed design', start: day(12), finish: day(14) } },
  { uid: 4, part: { name: 'Integration test', start: day(18), finish: day(20) } },
]

const linked = (seeds: readonly TaskSeed[], links: Readonly<Record<number, readonly Record<string, unknown>[]>>): readonly TaskSeed[] =>
  seeds.map((one) => (links[one.uid] === undefined ? one : { uid: one.uid, part: { ...one.part, predecessorLinks: links[one.uid] } }))

const paintIndexOf = (svg: string, from: number, to: number): number => partsOf(svg, from, to).main.at

describe('T-394 -- the route reads the plan and the document only', () => {
  // Spec: IMPS-371
  it('a lag of three working days draws the same route as no lag', () => {
    const lag = 3 * 480 * 10
    const plain = stage(documentOf(linked(CROSSING, { 3: [link(1, FS)] })))
    const lagged = stage(documentOf(linked(CROSSING, { 3: [link(1, FS, lag, 7)] })))
    expect(linksOf(lagged.loop.document())[0]?.linkLag, 'premise: the lag is held').toBe(lag)
    expect(routeOf(lagged, 1, 3)).toEqual(routeOf(plain, 1, 3))
  })

  // Spec: IMPS-373
  it('a line between two tasks whose actuals stand away from their plans starts and ends on the plan bars', () => {
    const built = stage(
      documentOf([
        { uid: 1, part: { name: 'Basic design', start: day(6), finish: day(8), actualStart: day(13), actualFinish: day(16) } },
        { uid: 2, part: { name: 'Detailed design', start: day(20), finish: day(22), actualStart: day(9), actualFinish: day(11), predecessorLinks: [link(1, FS)] } },
      ]),
    )
    const geometry = built.geometry()
    const from = planBoxOf(geometry, 1)
    const into = planBoxOf(geometry, 2)
    expect(drawnTaskOf(geometry, 1).actual, 'premise: the actual is drawn').not.toBeNull()
    const route = routeOf(built, 1, 2)
    expect(route[0]!.x).toBeCloseTo(from.x + from.width, 1)
    expect(route.at(-1)!.x).toBeCloseTo(into.x, 1)
  })

  // Spec: IMPS-374
  it('dragging the middle of a line unarmed moves no route and writes nothing', () => {
    const built = stage(documentOf(linked(CROSSING, { 3: [link(1, FS)] })))
    const route = routeOf(built, 1, 3)
    const before = JSON.stringify(built.loop.document())
    const at = { x: (route[2]!.x + route[3]!.x) / 2, y: route[2]!.y }
    built.drag(at, { x: at.x + 30, y: at.y + 40 })
    expect(routeOf(built, 1, 3)).toEqual(route)
    expect(JSON.stringify(built.loop.document())).toBe(before)
  })

  // Spec: IMPS-383
  it('panning three days moves every point by three day widths, and zooming keeps the pattern and the anchors', () => {
    const atFirst = stage(documentOf(linked(CROSSING, { 3: [link(1, FS)] })))
    const panned = stage(
      documentOf(linked(CROSSING, { 3: [link(1, FS)] }), {
        scrollPosition: { type: 'fixed', leftEdgeDay: '2026-03-29', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: '39400000-0000-4000-8000-000000000001', topEdgeTaskGroupOffsetPercent: 0 },
      }),
    )
    const step = 3 * (atFirst.loop.current()?.layout.pxPerDay ?? NaN)
    const shifted = routeOf(atFirst, 1, 3).map((one) => ({ x: one.x + step, y: one.y }))
    routeOf(panned, 1, 3).forEach((one, index) => {
      expect(one.x).toBeCloseTo(shifted[index]!.x, 1)
      expect(one.y).toBeCloseTo(shifted[index]!.y, 1)
    })
    const zoomed = stage(documentOf(linked(CROSSING, { 3: [link(1, FS)] }), { dayWidthPx: dayWidthFor(40) }))
    const before = atFirst.geometry().dependencies[0]!
    const after = zoomed.geometry().dependencies[0]!
    expect(after.pattern).toBe(before.pattern)
    expect(after.points).toHaveLength(before.points.length)
    const from = planBoxOf(zoomed.geometry(), 1)
    const into = planBoxOf(zoomed.geometry(), 3)
    expect(after.points[0]!.x).toBeCloseTo(from.x + from.width, 1)
    expect(after.points.at(-1)!.x).toBeCloseTo(into.x, 1)
  })

  // Spec: IMPS-385
  it('a line RT-4a drops is not shortened with a continuation mark either: no plan dates, or the plan hidden', () => {
    const farAway = (seeds: TaskSeed[]) => (draft: Record<string, any>) => {
      seeds.forEach((one, index) => {
        if (one.part['far'] !== true) return
        draft['scheduleData'].tasks[index].start = '2026-09-21T00:00:00'
        draft['scheduleData'].tasks[index].finish = '2026-09-23T00:00:00'
        delete draft['scheduleData'].tasks[index].far
      })
    }
    const seeds: TaskSeed[] = [
      { uid: 1, part: { name: 'No plan', start: null, finish: null, actualStart: day(6), actualFinish: day(8) } },
      { uid: 2, part: { name: 'Far one', far: true, predecessorLinks: [link(1, FS)] } },
      { uid: 3, part: { name: 'Planned', start: day(6), finish: day(8) } },
      { uid: 4, part: { name: 'Far two', far: true, predecessorLinks: [link(3, FS)] } },
    ]
    const built = stage(documentOf(seeds, {}, farAway(seeds)))
    const lines = built.geometry().dependencies
    expect(lines.find((one) => one.predecessorUid === 3)?.continuation, 'premise: a drawn line to a far end is shortened with a mark').not.toBeNull()
    expect(lines.filter((one) => one.predecessorUid === 1)).toEqual([])
    expect(built.svg()).not.toContain('data-figure="dep-1-2"')
    const planned: TaskSeed[] = seeds.slice(2)
    const hidden = stage(documentOf(planned, { scheduleCanvasElements: { isPlanBarVisible: false } }, farAway(planned)))
    expect(hidden.geometry().dependencies).toEqual([])
    expect(hidden.svg()).not.toContain('data-figure="dep-')
  })
})

describe('T-394 -- crossing lines read which is in front', () => {
  // Spec: IMPS-375
  it('at a crossing the line in front lays its ground-colored halo over the line behind, and the halo is not spared there', () => {
    const built = stage(documentOf(linked(CROSSING, { 3: [link(1, FS)], 4: [link(2, FS)] })))
    const at = crossingOf(routeOf(built, 1, 3), routeOf(built, 2, 4))
    expect(at, 'premise: the two lines cross').not.toBeNull()
    const svg = built.svg()
    const lines = [partsOf(svg, 1, 3), partsOf(svg, 2, 4)].sort((a, b) => a.main.at - b.main.at)
    const [behind, front] = [lines[0]!, lines[1]!]
    const ground = String(settingRow('S-146')['light']['color'])
    expect(front.halo.attrs['stroke']?.toLowerCase()).toBe(ground.toLowerCase())
    expect(Number(front.halo.attrs['stroke-width'])).toBeGreaterThan(Number(front.main.attrs['stroke-width']))
    expect(front.halo.at).toBeGreaterThan(behind.main.at)
    expect(front.halo.at).toBeLessThan(front.main.at)
    expect(pointsIn(front.halo.attrs['points'] ?? '').length).toBeGreaterThan(1)
    expect(sparedOf(svg, front.halo).filter((box) => isIn(at!, box))).toEqual([])
  })

  // Spec: IMPS-378
  it('of two lines made into one task, the one made later stands in front, in either order', () => {
    for (const order of [
      [[2, 3], [1, 3]],
      [[1, 3], [2, 3]],
    ] as const) {
      const built = stage(documentOf(CROSSING))
      built.arm()
      for (const [from, to] of order) built.drag(rightHalf(planBoxOf(built.geometry(), from)), leftHalf(planBoxOf(built.geometry(), to)))
      built.send({ kind: 'key', key: 'Escape', modifiers: { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false } } as never)
      const empty = { x: 1200, y: 600 }
      built.send(pointer('down', empty))
      built.send(pointer('up', empty))
      const svg = built.svg()
      const [first, second] = order
      expect(paintIndexOf(svg, second[0], second[1]), JSON.stringify(order)).toBeGreaterThan(paintIndexOf(svg, first[0], first[1]))
    }
  })

  // Spec: IMPS-378
  it('a selected line stands in front of the later-made line', () => {
    const built = stage(documentOf(linked(CROSSING, { 3: [link(1, FS)], 4: [link(2, FS)] })))
    expect(paintIndexOf(built.svg(), 2, 4), 'premise: unselected, 2 -> 4 is in front').toBeGreaterThan(paintIndexOf(built.svg(), 1, 3))
    const route = routeOf(built, 1, 3)
    const at = { x: (route[2]!.x + route[3]!.x) / 2, y: route[2]!.y }
    built.send(pointer('down', at))
    built.send(pointer('up', at))
    expect(paintIndexOf(built.svg(), 1, 3)).toBeGreaterThan(paintIndexOf(built.svg(), 2, 4))
  })

  // Spec: IMPS-378
  it('the line a pressed continuation mark sent the view along (EL-16) stands in front of every other line', () => {
    const seeds: TaskSeed[] = [
      { uid: 1, part: { name: 'Basic design', start: day(6), finish: day(8) } },
      { uid: 2, part: { name: 'Far design', start: day(6), finish: day(8), predecessorLinks: [link(1, FS)] } },
      { uid: 3, part: { name: 'Far test', start: day(6), finish: day(8), predecessorLinks: [link(2, FS)] } },
    ]
    const built = stage(
      documentOf(seeds, {}, (draft) => {
        draft['scheduleData'].tasks[1].start = '2026-09-21T00:00:00'
        draft['scheduleData'].tasks[1].finish = '2026-09-23T00:00:00'
        draft['scheduleData'].tasks[2].start = '2026-09-25T00:00:00'
        draft['scheduleData'].tasks[2].finish = '2026-09-28T00:00:00'
      }),
    )
    const mark = built.geometry().dependencies.find((one) => one.predecessorUid === 1)?.continuation
    expect(mark, 'premise: the line to the far end is shortened with a mark').toBeTruthy()
    const dot = mark!.dots[1]!
    built.send(pointer('down', dot))
    built.send(pointer('up', dot))
    const svg = built.svg()
    expect(svg, 'premise: after the send both far lines are drawn').toContain('data-figure="dep-2-3"')
    expect(paintIndexOf(svg, 1, 2)).toBeGreaterThan(paintIndexOf(svg, 2, 3))
  })
})

describe('T-394 -- the halo and the main stroke', () => {
  // Spec: IMPS-382
  it('the main stroke runs the whole route, also through the sections where the halo is spared', () => {
    const built = stage(documentOf(linked(CROSSING, { 3: [link(1, FS)] })))
    const svg = built.svg()
    const { halo, main } = partsOf(svg, 1, 3)
    const route = routeOf(built, 1, 3)
    const spared = sparedOf(svg, halo)
    expect(spared.some((box) => isIn(route[0]!, box)), 'premise: the halo is spared where the line leaves the bar').toBe(true)
    expect(main.attrs['mask']).toBeUndefined()
    const drawn = pointsIn(main.attrs['points'] ?? '')
    expect(drawn).toHaveLength(route.length)
    drawn.forEach((one, index) => {
      expect(one.x).toBeCloseTo(route[index]!.x, 1)
      expect(one.y).toBeCloseTo(route[index]!.y, 1)
    })
  })

  // Spec: IMPS-381
  it('over the part of a dummy that stands out of its plan bar, the halo is laid, not spared', () => {
    const built = stage(
      documentOf(
        [
          { uid: 1, part: { name: 'Basic design', start: day(6), finish: day(7) } },
          { uid: 2, part: { name: 'Detailed design', start: day(20), finish: day(24), predecessorLinks: [link(1, FS)] } },
        ],
        { dayWidthPx: dayWidthFor(4) },
      ),
    )
    const geometry = built.geometry()
    const bar = planBoxOf(geometry, 1)
    const dummy = drawnTaskOf(geometry, 1).dummies[0]?.ink
    expect(dummy, 'premise: the task has a dummy').toBeDefined()
    const stub: Rect = { x: bar.x + bar.width + 0.5, y: dummy!.y, width: dummy!.x + dummy!.width - (bar.x + bar.width) - 1, height: dummy!.height }
    expect(stub.width, 'premise: the dummy stands out right of the plan bar').toBeGreaterThan(0.5)
    const route = routeOf(built, 1, 2)
    const onStub = { x: stub.x + stub.width / 2, y: route[0]!.y }
    expect(isIn(onStub, stub) && route[0]!.y === route[1]!.y && route[1]!.x >= onStub.x, 'premise: the line leaves over the stub').toBe(true)
    const svg = built.svg()
    expect(sparedOf(svg, partsOf(svg, 1, 2).halo).filter((box) => isIn(onStub, box))).toEqual([])
  })
})
