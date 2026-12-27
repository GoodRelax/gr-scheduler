// File: cr-899-scn-129-the-pointer-searches-tasks-in-vertical-order.test: CR-899 / SCN-129, IMPS-2078: the pointer reads only the Tasks drawn near its height, with the answers the full walk gives.

import { describe, expect, it } from 'vitest'

import type { Selection } from '../../src/entity/document-model/selection/selection'
import { answersAtPointer, grabSizesOf, keptByVerticalNearness, pointerWalkOf, type Region } from '../../src/entity/layout-engine/item-hit-area/item-hit-area'
import { nearTasksOf, type TaskShape } from '../../src/entity/layout-engine/item-hit-area/task-grab-regions'
import type { DrawnGeometry } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { drawnPictureHoldOf } from '../../src/framework/single-html-shell/drawn-picture-hold'
import { SCENES, viewPlacesOf } from './cr-896-scene'

// Why: without the vertical order the search falls back to every Task, the walk IMPS-2078 replaces.
const withoutOrder = (geometry: DrawnGeometry): DrawnGeometry => {
  const { taskOrder: _dropped, ...rest } = geometry
  return rest
}

const withTaskReadsCounted = (geometry: DrawnGeometry): { readonly geometry: DrawnGeometry; readonly reads: Set<number> } => {
  const reads = new Set<number>()
  const tasks = new Proxy([...geometry.tasks], {
    get(target, key, receiver) {
      if (typeof key === 'string' && /^\d+$/.test(key)) reads.add(Number(key))
      return Reflect.get(target, key, receiver) as unknown
    },
  })
  return { geometry: { ...geometry, tasks }, reads }
}

const picturesOf = function* () {
  for (const scene of SCENES) {
    const selections: readonly Selection[] = [
      { items: [], isOrdered: true },
      { items: (scene.schedule.tasks ?? []).slice(0, 200).map((task) => ({ kind: 'task' as const, uid: task.uid })), isOrdered: true },
    ]
    for (const selection of selections) {
      const drawnPictureAt = drawnPictureHoldOf()
      for (const place of viewPlacesOf(scene).filter((_, at) => at % 12 === 0)) {
        const picture = drawnPictureAt({
          schedule: scene.schedule, settings: place.settings, regions: place.regions, taskGroupControlsHeightPx: undefined, selection,
          dualCursor: null, delayDiagnosis: undefined, parentTaskFamilies: null, shownTaskUids: scene.shownTaskUids, landedLink: null,
        })
        yield { name: `${scene.name} ${place.name} ${String(selection.items.length)}`, geometry: picture.geometry, area: place.regions.taskGroupLanes }
      }
    }
  }
}

// Spec: IMPS-2078, SCN-129, HT-2, T-266
describe('CR-899 / SCN-129 -- the pointer searches the Tasks in vertical order', () => {
  it('answers every seeded point as the walk over every Task answers', { timeout: 300_000 }, () => {
    const sizes = grabSizesOf()
    let points = 0
    let answered = 0
    for (const { name, geometry, area } of picturesOf()) {
      expect(geometry.taskOrder, `premise: ${name} carries the vertical order`).toBeDefined()
      const ordered = pointerWalkOf(geometry, sizes, null)
      const walked = pointerWalkOf(withoutOrder(geometry), sizes, null)
      let seed = 129 + points
      const next = (): number => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
      for (let k = 0; k < 400; k += 1) {
        const x = area.x - 20 + next() * (area.width + 40)
        const y = area.y - 20 + next() * (area.height + 40)
        const answer = answersAtPointer(ordered, x, y)
        expect(answer, `${name} at ${String(x)},${String(y)}`).toEqual(answersAtPointer(walked, x, y))
        points += 1
        if (answer.hit !== null || answer.hint !== null) answered += 1
      }
    }
    expect(answered, 'premise: some points land on something').toBeGreaterThan(points / 20)
  })

  it('reads only the Tasks drawn near the point, not every Task', () => {
    const sizes = grabSizesOf()
    const reach = Math.max(...Object.values(sizes))
    let checked = 0
    for (const { name, geometry, area } of picturesOf()) {
      if (geometry.tasks.length < 100) continue
      const counted = withTaskReadsCounted(geometry)
      nearTasksOf(counted.geometry, sizes, reach, area.x + area.width / 2, area.y + area.height / 2)
      expect(counted.reads.size, `${name}: ${String(counted.reads.size)} of ${String(geometry.tasks.length)} Tasks read`).toBeLessThan(geometry.tasks.length / 4)
      checked += 1
    }
    expect(checked, 'premise: the scenes draw many Tasks').toBeGreaterThan(0)
  })
})


const shapeAt = (taskUid: number, top: number) => ({ task: { taskUid }, drawn: [{ band: { x: 0, y: top, width: 100, height: 4 } }] }) as unknown as TaskShape
const claimOf = (taskUid: number) => ({ taskUid }) as unknown as Region

// Spec: HT-2, FR-098
describe('CR-899 / HT-2 -- a Task drawn twice is measured from its nearer shape', () => {
  it('keeps the Task whose nearer copy is closer than the other Task, whichever copy comes last', () => {
    const claims = [claimOf(1), claimOf(2), claimOf(1)]
    const y = 50
    const near = shapeAt(1, y - 5)
    const between = shapeAt(2, y + 2)
    const far = shapeAt(1, y + 3)
    for (const shapes of [[near, between, far], [far, between, near]]) {
      expect(keptByVerticalNearness(claims, shapes, y).map((one) => one.taskUid)).toEqual([1, 1])
    }
  })
})
