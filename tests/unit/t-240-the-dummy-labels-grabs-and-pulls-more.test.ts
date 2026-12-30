// File: t-240-the-dummy-labels-grabs-and-pulls-more.test: FR-043 table T-240: an unstarted Task's dummy is the label basis (T-272 RF-1), answers its own grab areas (T-266) and is pulled as T-270 says.

import { afterEach, describe, expect, it } from 'vitest'

import { bare, specTable } from '../contract/spec-table'
import { grabSizesOf, itemAtPointer } from '../../src/entity/layout-engine/item-hit-area/item-hit-area'
import { pointAnswering, scanGrabAreas } from './cr-430-bench'
import {
  FRESH_UID,
  benchDocument,
  dayPart,
  dragTo,
  drawnTask,
  frameOf,
  pressAndRelease,
  restoreAnimationFrames,
  stage,
  taskIn,
  xOfDay,
} from './cr-430-stage'

afterEach(restoreAnimationFrames)

const MARK = { scheduleCanvasElements: { isProgressStatusMarkVisible: true } }

// Spec: S-584, S-32
const setting = (id: string): number => {
  const row = specTable('T-201').rows.find((one) => one.id === id)
  const found = /\d+(?:\.\d+)?/.exec(bare(row?.by['\u65e2\u5b9a\u5024'] ?? ''))
  if (found === null) throw new Error(`table T-201 gives no default for ${id}: ${JSON.stringify(row?.cells)}`)
  return Number(found[0])
}

describe('T-240 the dummy of an unstarted Task', () => {
  // Spec: IMPS-437
  it('stands as the label basis: the narrow dummy does not hold the mark, so the mark stands right of the dummy, not inside the plan', () => {
    const one = stage(benchDocument(MARK))
    const drawn = drawnTask(one.loop, FRESH_UID)
    const dummy = drawn.dummies[0]?.ink
    expect(dummy, 'premise: the unstarted Task draws a dummy').toBeDefined()
    expect(drawn.marker, 'premise: the status mark is drawn').not.toBeNull()
    expect(drawn.label, 'premise: the name label is drawn').not.toBeNull()
    const dummyEnd = dummy!.x + dummy!.width
    const markLeft = drawn.marker!.center.x - drawn.marker!.radius
    const markRight = drawn.marker!.center.x + drawn.marker!.radius
    const markGap = markLeft - dummyEnd
    const labelGapPx = drawn.label!.x - markRight
    expect(markGap, 'the mark stands off the dummy end (LP-2 on the dummy basis)').toBeGreaterThan(0)
    expect(markGap / labelGapPx).toBeCloseTo(setting('S-584') / setting('S-32'), 2)
  })

  // Spec: IMPS-437
  it('answers its own grab areas at its drawn ink, and a press there selects the Task', () => {
    const one = stage(benchDocument(MARK))
    const ink = drawnTask(one.loop, FRESH_UID).dummies[0]!.ink
    const at = { x: ink.x + ink.width / 2, y: ink.y + ink.height / 2 }
    const hit = itemAtPointer(frameOf(one.loop).geometry, at.x, at.y, grabSizesOf())
    expect(hit?.item).toEqual({ kind: 'task', taskUid: FRESH_UID })
    expect(['GA-5', 'GA-6']).toContain(hit?.grab)
    pressAndRelease(one, at)
    const selected = (one.loop.agentApiSeams().source.readSnapshot().selection as unknown as { items: { kind: string; uid?: number }[] }).items
    expect(selected).toEqual([{ kind: 'task', uid: FRESH_UID }])
  })

  // Spec: IMPS-437
  it('pulled by its end, it places an actual from the plan start to the released day (PE-3, GO-7)', () => {
    const one = stage(benchDocument(MARK))
    const frame = frameOf(one.loop)
    const end = pointAnswering(scanGrabAreas(frame.geometry, FRESH_UID, frame.taskGroupLanes), 'GA-6')
    dragTo(one, end, xOfDay(one.loop, '2026-04-14'))
    const task = taskIn(one.loop, FRESH_UID)
    expect(dayPart(task.actualStart)).toBe(dayPart(task.start))
    expect(dayPart(task.actualStop ?? task.actualFinish)).toBe('2026-04-14')
    expect(task.isSuspended).toBeUndefined()
  })
})
