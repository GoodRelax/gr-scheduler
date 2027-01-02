// File: cr-956-a-run-of-presses-on-the-progress-marker.contract.test: CR-956 spec-only contract over the shell: a run of presses that began on the progress marker moves the state once, and pulls nothing after its first press.

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import type { Task } from '../../src/entity/document-model/schedule/schedule'
import { pointerOf } from '../unit/cr-541-stage'
import { FINISH_OF, START_OF, documentOf } from './cr-731-stage'
import { windowStage, type WindowStage } from './cr-760-stage'

const UID = 7
const OTHER = 8
const PULL_PX = 90
const BLANK_BELOW_PX = 200

interface Point {
  readonly x: number
  readonly y: number
}

const staged = async (): Promise<WindowStage> => {
  const made = documentOf([
    { uid: UID, name: 'Design', start: START_OF('2027-06-07'), finish: FINISH_OF('2027-06-18') },
    { uid: OTHER, name: 'Other', start: START_OF('2027-06-07'), finish: FINISH_OF('2027-06-18') },
  ], { statusDate: null })
  const top = { topEdgeTaskGroupId: made.scheduleData.taskGroups?.[0]?.id ?? '', topEdgeTaskGroupOffsetPercent: 0 }
  const scrollPosition = { type: 'fixed', leftEdgeDay: '2027-05-31', leftEdgeDayOffsetPercent: 0, ...top } as const
  return windowStage({ ...made, documentSettings: { ...made.documentSettings, scrollPosition } } as Document)
}

const drawnOf = (stage: WindowStage, uid: number) => {
  const drawn = stage.loop.current()?.geometry.tasks.find((one) => one.taskUid === uid)
  if (drawn === undefined) throw new Error(`premise: Task ${String(uid)} is drawn`)
  return drawn
}
const markerOf = (stage: WindowStage, uid = UID): Point => {
  const marker = drawnOf(stage, uid).marker
  if (marker === null) throw new Error(`premise: Task ${String(uid)} draws a progress marker`)
  // Why: right of the middle, where the marker answers and the dummy beside it does not.
  return { x: marker.center.x + marker.radius / 2, y: marker.center.y }
}
const taskOf = (stage: WindowStage, uid = UID): Task => {
  const found = (stage.loop.document().scheduleData.tasks ?? []).find((one) => one.uid === uid)
  if (found === undefined) throw new Error(`Task ${String(uid)} left the document`)
  return found
}
const stateOf = (task: Task): string => (task.actualStart === undefined ? 'notStarted' : task.actualFinish === undefined ? 'inProgress' : 'done')
const selectedUids = (stage: WindowStage): readonly number[] =>
  ((stage.loop.agentApiSeams().source.readSnapshot().selection as unknown as { items?: { uid: number }[] }).items ?? []).map((one) => one.uid)

const send = async (stage: WindowStage, phase: 'down' | 'move' | 'up', at: Point, clickCount: number, mods = {}): Promise<void> => {
  await stage.key({ ...pointerOf(phase, at.x, at.y, mods), clickCount } as never)
}
const press = async (stage: WindowStage, at: Point, clickCount: number, mods = {}): Promise<void> => {
  await send(stage, 'down', at, clickCount, mods)
  await send(stage, 'up', at, clickCount, mods)
}

// Spec: IMPS-2340, PE-8, PE-10
describe('IMPS-2340 -- a run of presses on the progress marker', () => {
  it('moves the state at the first release and not at the second or the third', async () => {
    const stage = await staged()
    const at = markerOf(stage)
    await press(stage, at, 1)
    const once = taskOf(stage)
    expect(stateOf(once), 'the first release does not wait for a second press').toBe('inProgress')
    await press(stage, at, 2)
    await press(stage, at, 3)
    expect(taskOf(stage)).toEqual(once)
    expect(stage.last().propertiesPanel, 'the marker moved off the point, and the bar under it opens no panel').toBeNull()
  })

  it('does nothing on a second press where the marker still stands', async () => {
    const stage = await staged()
    await press(stage, markerOf(stage), 1)
    const once = taskOf(stage)
    await press(stage, markerOf(stage), 2)
    expect(taskOf(stage)).toEqual(once)
  })

  it('leaves the selection as the first press made it', async () => {
    const stage = await staged()
    const at = markerOf(stage)
    await press(stage, at, 1)
    expect(selectedUids(stage), 'premise: the first press picks the task').toEqual([UID])
    await press(stage, at, 2, { isShiftPressed: true })
    expect(selectedUids(stage)).toEqual([UID])
  })

  it('moves the state twice when the two presses are two runs', async () => {
    const stage = await staged()
    await press(stage, markerOf(stage), 1)
    await press(stage, markerOf(stage), 1)
    expect(stateOf(taskOf(stage))).toBe('done')
  })

  // Spec: MK-13
  it('forgets the run: a double click on the body of another bar still opens its panel', async () => {
    const stage = await staged()
    await press(stage, markerOf(stage), 1)
    const plan = drawnOf(stage, OTHER).plan
    if (plan === null || plan.form === 'line') throw new Error('premise: the other bar is drawn as a rectangle')
    const right = Math.max(...plan.points.map((one) => one.x))
    const body = { x: right - (right - markerOf(stage, OTHER).x) / 4, y: markerOf(stage, OTHER).y }
    await press(stage, body, 1)
    await press(stage, body, 2)
    expect(selectedUids(stage)).toEqual([OTHER])
    expect(stage.last().propertiesPanel).not.toBeNull()
    expect(stateOf(taskOf(stage, OTHER))).toBe('notStarted')
  })
})

const pull = async (stage: WindowStage, from: Point, clickCount: number, whileHeld: () => void = () => undefined): Promise<void> => {
  await send(stage, 'down', from, clickCount)
  await send(stage, 'move', { x: from.x + PULL_PX / 2, y: from.y }, clickCount)
  await send(stage, 'move', { x: from.x + PULL_PX, y: from.y }, clickCount)
  whileHeld()
  await send(stage, 'up', { x: from.x + PULL_PX, y: from.y }, clickCount)
}

// Spec: IMPS-2340, PE-1, PE-8, T-270
describe('IMPS-2340 -- a pulled second press', () => {
  it.each(['the same point', 'the marker where it stands now'])('does nothing in a run begun on the marker, pulled from %s, not even while held', async (place) => {
    const stage = await staged()
    const first = markerOf(stage)
    await press(stage, first, 1)
    const once = taskOf(stage)
    const drawnOnce = drawnOf(stage, UID)
    const from = place === 'the same point' ? first : markerOf(stage)
    await pull(stage, from, 2, () => {
      expect({ plan: drawnOf(stage, UID).plan, actual: drawnOf(stage, UID).actual }).toEqual({ plan: drawnOnce.plan, actual: drawnOnce.actual })
    })
    expect(taskOf(stage)).toEqual(once)
    expect(selectedUids(stage)).toEqual([UID])
  })

  it('pulls from the same point again once the run is over', async () => {
    const stage = await staged()
    const first = markerOf(stage)
    await press(stage, first, 1)
    const once = taskOf(stage)
    await press(stage, first, 2)
    await pull(stage, first, 1)
    expect(taskOf(stage), 'a new run pulls what now stands at the point').not.toEqual(once)
  })

  it('pulls the marker, and does nothing let go in place, when the run began on something else', async () => {
    for (const isPulled of [true, false]) {
      const stage = await staged()
      await press(stage, markerOf(stage), 1)
      const once = taskOf(stage)
      await press(stage, { x: markerOf(stage).x, y: markerOf(stage).y + BLANK_BELOW_PX }, 1)
      if (isPulled) await pull(stage, markerOf(stage), 2)
      else await press(stage, markerOf(stage), 2)
      const after = taskOf(stage)
      if (isPulled) expect(Date.parse(String(after.actualStop)), 'the actual end moved right').toBeGreaterThan(Date.parse(String(once.actualStop)))
      else expect(after).toEqual(once)
    }
  })
})
