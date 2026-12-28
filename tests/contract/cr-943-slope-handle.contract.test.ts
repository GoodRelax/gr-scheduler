// File: cr-943-slope-handle.contract.test: CR-943 spec-only cases: the slope handle snaps to the unit in effect, stops at the span and writes nothing when it is not moved (SCN-194); a held fraction and the limit are places it snaps to (SCN-201).

import { afterEach, describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import { SETTINGS_CONSTANTS, SETTINGS_DEFAULTS } from '../../src/entity/document-model/document-settings/document-settings'
import { snapMinutesOf } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { pointAnswering, scanGrabAreas } from '../unit/cr-430-bench'
import { dragTo, frameOf, planBox, pointer, pressAndRelease, restoreAnimationFrames, stage, taskIn, type Stage } from '../unit/cr-430-stage'
import { asDocument, stage as shownStage, taskRow } from '../unit/cr-646-stage'

afterEach(restoreAnimationFrames)

const UID = 1
const HELD = 2160

const documentWith = (pxPerDay: number, isTimeShown: boolean, startSlopeElapsedMinutes: number, finish = '2026-12-09T17:00:00'): Document =>
  asDocument({
    tasks: [taskRow(UID, { start: '2026-12-07T08:00:00', finish, grs: { startSlopeElapsedMinutes } })],
    settings: {
      isTimeOfDayVisible: isTimeShown,
      dayWidthPx: (SETTINGS_DEFAULTS['dayWidthPx'] as number) * (pxPerDay / SETTINGS_CONSTANTS.pxPerDayAt1x),
      scrollPosition: {
        type: 'fixed', leftEdgeDay: '2026-12-07', leftEdgeDayOffsetPercent: 0,
        topEdgeTaskGroupId: '64600000-0000-4000-8000-000000000001', topEdgeTaskGroupOffsetPercent: 0,
      },
    },
  })

const slopeOf = (on: Pick<Stage, 'loop'>): number | undefined => taskIn(on.loop, UID).grs.startSlopeElapsedMinutes

function selected<S extends Pick<Stage, 'loop' | 'send'>>(on: S) {
  const box = planBox(on.loop, UID)
  pressAndRelease(on as unknown as Stage, { x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 })
  const handle = () => pointAnswering(scanGrabAreas(frameOf(on.loop).geometry, UID, frameOf(on.loop).taskGroupLanes), 'GA-7')
  return { on, handle, left: () => planBox(on.loop, UID).x0 }
}

// Spec: IMPS-1585, IMPS-1586, IMPS-1587, IMPS-1588, FD-6, T-378
describe('SCN-194 -- the start slope handle', () => {
  it('SCN-194: pressed and released in place keeps 2160; one day column writes 1440; the right end of the bar writes 3420 and tells nothing', () => {
    const { on, handle, left } = selected(shownStage(documentWith(20, false, HELD)))
    pressAndRelease(on as unknown as Stage, handle())
    expect(slopeOf(on)).toBe(HELD)
    dragTo(on as unknown as Stage, handle(), left() + frameOf(on.loop).pxPerDay)
    expect(slopeOf(on)).toBe(1440)
    dragTo(on as unknown as Stage, handle(), planBox(on.loop, UID).x1)
    expect(slopeOf(on)).toBe(3420)
    expect(on.lastView()?.notifications).toEqual([])
  })

  it('SCN-194: a handle pulled away and released at the press position keeps 2160 with the time of day hidden', () => {
    const { on, handle } = selected(stage(documentWith(100, false, HELD)))
    const at = handle()
    on.send(pointer('down', at.x, at.y))
    on.send(pointer('move', at.x + 60, at.y))
    on.send(pointer('move', at.x, at.y))
    on.send(pointer('up', at.x, at.y))
    expect(slopeOf(on)).toBe(HELD)
  })

  it('SCN-194: with the time of day shown at the hour tier, 100 minutes from the left end writes 105', () => {
    const document = documentWith(600, true, 60)
    const { on, handle, left } = selected(stage(document))
    expect(snapMinutesOf(frameOf(on.loop).pxPerDay, document.documentSettings!)).toBe(15)
    dragTo(on as unknown as Stage, handle(), left() + (frameOf(on.loop).pxPerDay * 100) / 1440)
    expect(slopeOf(on)).toBe(105)
  })
})

// Spec: IMPS-1585, IMPS-1586, IMPS-1588
describe('SCN-201 -- the handle moves a slope that is no whole number of days, with the time of day hidden', () => {
  it('SCN-201: on a 540 minute task the handle goes from the limit to 0 and back', () => {
    const { on, handle, left } = selected(stage(documentWith(100, false, 540, '2026-12-07T17:00:00')))
    dragTo(on, handle(), left())
    expect(slopeOf(on)).toBe(0)
    dragTo(on, handle(), planBox(on.loop, UID).x1)
    expect(slopeOf(on)).toBe(540)
  })

  it('SCN-201: released one pixel off the press, the handle keeps 2160', () => {
    const { on, handle } = selected(stage(documentWith(100, false, HELD)))
    const at = handle()
    dragTo(on, at, at.x + 1)
    expect(slopeOf(on)).toBe(HELD)
  })

  it.each([
    [HELD, 2, 2880],
    [HELD, 0, 0],
    [3420, 2, 2880],
  ])('SCN-201: a start slope of %i pulled to day column %i holds %i', (held, column, expected) => {
    const { on, handle, left } = selected(stage(documentWith(100, false, held)))
    dragTo(on, handle(), left() + column * frameOf(on.loop).pxPerDay)
    expect(slopeOf(on)).toBe(expected)
  })
})
