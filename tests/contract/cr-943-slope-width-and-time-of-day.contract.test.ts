// File: cr-943-slope-width-and-time-of-day.contract.test: CR-943 spec-only cases: hiding the time of day changes neither a slope nor the width one day of it is drawn with (SCN-191).

import { afterEach, describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import { frameOf, restoreAnimationFrames as restore430, stage } from '../unit/cr-430-stage'
import { asDocument, taskOf, taskRow } from '../unit/cr-646-stage'
import { fieldOf, panelOf, taskItem } from './cr-606-stage'
import { restoreAnimationFrames, shiftStage } from './cr-757-stage'

afterEach(() => {
  restoreAnimationFrames()
  restore430()
})

const UID = 1
const DOCUMENT = asDocument({
  tasks: [
    taskRow(UID, {
      start: '2026-12-07T08:00:00',
      finish: '2026-12-10T17:00:00',
      grs: { startSlopeElapsedMinutes: 2160, finishSlopeElapsedMinutes: 1440 },
    }),
  ],
  settings: {
    isTimeOfDayVisible: true,
    dayWidthPx: 100,
    scrollPosition: {
      type: 'fixed', leftEdgeDay: '2026-12-06', leftEdgeDayOffsetPercent: 0,
      topEdgeTaskGroupId: '64600000-0000-4000-8000-000000000001', topEdgeTaskGroupOffsetPercent: 0,
    },
  },
})

const shownOf = (document: Document, row: 'PR-14' | 'PR-57') => {
  const field = fieldOf(panelOf(document, taskItem(UID)), row)
  return { text: field.controls[0]?.text, unit: field.unit }
}

const drawnOf = (document: Document) => {
  const { loop } = stage(document)
  const bar = frameOf(loop).geometry.tasks.find((one) => one.taskUid === UID)?.plan
  if (bar === null || bar === undefined || bar.form !== 'outline') throw new Error('premise: the plan is an outline')
  const top = Math.min(...bar.points.map((one) => one.y))
  const bottom = Math.max(...bar.points.map((one) => one.y))
  const xs = (y: number) => bar.points.filter((one) => Math.abs(one.y - y) < 0.01).map((one) => one.x)
  return {
    pxPerDay: frameOf(loop).pxPerDay,
    startSlopePx: Math.min(...xs(top)) - Math.min(...xs(bottom)),
    finishSlopePx: Math.max(...xs(top)) - Math.max(...xs(bottom)),
  }
}

// Spec: IMPS-2118, IMPS-2120, FR-158, TX-13
describe('SCN-191 -- the time of day switched off', () => {
  it('SCN-191: the values stay, a fraction shows spelled, whole days show as a number with the unit, and 1440 minutes is one day column', async () => {
    const on = await shiftStage(DOCUMENT)
    await on.commitField('FO-13', { holder: 'documentSettings', column: 'isTimeOfDayVisible' }, 'false')
    const hidden = on.loop.document()
    expect(hidden.documentSettings?.isTimeOfDayVisible).toBe(false)
    expect(taskOf(hidden, UID).grs).toMatchObject({ startSlopeElapsedMinutes: 2160, finishSlopeElapsedMinutes: 1440 })
    expect(shownOf(hidden, 'PR-14')).toEqual({ text: '1d 12h', unit: undefined })
    expect(shownOf(hidden, 'PR-57')).toEqual({ text: '1', unit: '日' })
    for (const document of [DOCUMENT, hidden]) {
      const drawn = drawnOf(document)
      expect(Math.abs(drawn.finishSlopePx)).toBeCloseTo(drawn.pxPerDay, 1)
      expect(Math.abs(drawn.startSlopePx)).toBeCloseTo(drawn.pxPerDay * 1.5, 1)
    }
  })
})
