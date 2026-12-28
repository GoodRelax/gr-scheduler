// File: dfc-1051-a-fade-grab-is-never-refused-by-iv-12.test: DFC-1051 spec-only tests: FD-6 note -- the number of minutes a slope grab point (GA-7 / GA-8) lets one pull is a number IV-12 accepts.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import type { Task } from '../../src/entity/document-model/schedule/schedule'
import type { Point } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { pointAnswering, scanGrabAreas } from '../unit/cr-430-bench'
import {
  SLOPED_UID,
  april,
  benchDocument,
  dragTo,
  frameOf,
  pressAndRelease,
  restoreAnimationFrames,
  stage,
  taskIn,
  type Stage,
} from '../unit/cr-430-stage'
import { unbroken } from './spec-table'

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

// Why: each constant ends exactly at its marker, cut from the manuscript as check 39 reads it.
const FD_6_SAME_COUNT =
  '`GRS` は、表 T-012a の「期間」を、`Task` の `start` の瞬間から `finish` の瞬間までの夜も休日も含めた分で数えること'
const FD_6_IV_12_AGREES =
  '`GRS` は、表 T-220 の `IV-12` の期間も、`FD-6` と同じ分で数えること。'

afterEach(restoreAnimationFrames)

// Why: a task from Mon 6 April to Mon 16 April, both at 00:00:00, so the span is ten days of elapsed minutes;
// the other end already holds four days, so a pull of the first end past six days is more than the task can hold.
const DAY = 1440
const SPAN_MINUTES = (Date.parse(`${april(16)}Z`) - Date.parse(`${april(6)}Z`)) / 60_000
const KEPT_END_MINUTES = 4 * DAY

const documentWith = (startSlopeMinutes: number, finishSlopeMinutes: number): ReturnType<typeof benchDocument> => {
  const document = benchDocument({ isProgressMarkerVisible: true })
  const sloped = (document.scheduleData.tasks ?? []).find((one) => one.uid === SLOPED_UID) as Task
  Object.assign(sloped, {
    start: april(6),
    finish: april(16),
    grs: { ...sloped.grs, startSlopeElapsedMinutes: startSlopeMinutes, finishSlopeElapsedMinutes: finishSlopeMinutes },
  })
  return document
}

const handleAt = (one: Stage, grabArea: string): Point => {
  const frame = frameOf(one.loop)
  return pointAnswering(scanGrabAreas(frame.geometry, SLOPED_UID, frame.taskGroupLanes), grabArea)
}

const slopesOf = (one: Stage): { startSlope: number; finishSlope: number } => {
  const task = taskIn(one.loop, SLOPED_UID)
  return { startSlope: task.grs?.startSlopeElapsedMinutes ?? 0, finishSlope: task.grs?.finishSlopeElapsedMinutes ?? 0 }
}

function selectedTask(document: ReturnType<typeof benchDocument>): Stage {
  const one = stage(document)
  pressAndRelease(one, handleAt(one, 'GA-9'))
  expect(frameOf(one.loop).geometry.tasks.find((each) => each.taskUid === SLOPED_UID)?.slopeHandles.length, 'premise: FR-075 gives the selected Task its points').toBeGreaterThan(0)
  return one
}

describe('FD-6 -- the manuscript these cases are driven by', () => {
  it.each([FD_6_SAME_COUNT, FD_6_IV_12_AGREES])('01-04 still says: %s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

describe(`FD-6 -- ${FD_6_IV_12_AGREES.slice(-40)}`, () => {
  // Spec: IMPS-1586
  it('pulling the start-slope point (GA-7) as far as it goes lands, and the two slopes together still fit the span', () => {
    const one = selectedTask(documentWith(DAY, KEPT_END_MINUTES))
    expect(slopesOf(one), 'premise: the document starts in range').toEqual({ startSlope: DAY, finishSlope: KEPT_END_MINUTES })
    const handle = handleAt(one, 'GA-7')
    dragTo(one, handle, handle.x + frameOf(one.loop).pxPerDay * 9)
    const after = slopesOf(one)
    expect(after.startSlope, `${FD_6_IV_12_AGREES} -- the pull was refused, the start-slope did not move`).toBeGreaterThan(DAY)
    expect(after.startSlope + after.finishSlope, 'IV-12: a pull past the room is cut to the span, not snapped back (IMPS-1586)').toBe(SPAN_MINUTES)
  })

  it('pulling the finish-slope point (GA-8) as far as it goes lands, and the two slopes together still fit the span', () => {
    const one = selectedTask(documentWith(KEPT_END_MINUTES, DAY))
    expect(slopesOf(one), 'premise: the document starts in range').toEqual({ startSlope: KEPT_END_MINUTES, finishSlope: DAY })
    const handle = handleAt(one, 'GA-8')
    dragTo(one, handle, handle.x - frameOf(one.loop).pxPerDay * 9)
    const after = slopesOf(one)
    expect(after.finishSlope, `${FD_6_IV_12_AGREES} -- the pull was refused, the finish-slope did not move`).toBeGreaterThan(DAY)
    expect(after.startSlope + after.finishSlope, 'IV-12: a pull past the room is cut to the span, not snapped back (IMPS-1586)').toBe(SPAN_MINUTES)
  })

  it('a pull that stays inside what the span leaves lands at the day pulled to (control)', () => {
    const one = selectedTask(documentWith(DAY, KEPT_END_MINUTES))
    const handle = handleAt(one, 'GA-7')
    dragTo(one, handle, handle.x + frameOf(one.loop).pxPerDay * 2)
    expect(slopesOf(one).startSlope, 'control: two days further than the one it began with').toBe(3 * DAY)
  })
})
