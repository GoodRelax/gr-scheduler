// CR-892 / IMPS-2051, LC-3, CA-1: the layout does not read the view place; a scroll or a pan alone keeps the laid-out document and only moves it.

import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import type { DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import {
  documentLayoutOf,
  layoutFromSchedule,
  layoutInView,
  type ScheduleLayout,
} from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { drawnPictureHoldOf, type PictureInputs } from '../../src/framework/single-html-shell/drawn-picture-hold'

const MEASURING = JSON.parse(readFileSync('tests/fixtures/measuring-document.json', 'utf8')) as Document
const SCHEDULE = MEASURING.scheduleData
const TASK_GROUP_IDS = (SCHEDULE.taskGroups ?? []).map((one) => one.id)
const FULL_HD = { width: 1920, height: 1080, appHeaderHeight: 56, scrollbarThickness: 17, propertyPanelWidth: 0 }

const placedAt = (leftEdgeDay: string, leftEdgeDayOffsetPercent: number, topAt: number, topEdgeTaskGroupOffsetPercent: number): DocumentSettings => ({
  ...MEASURING.documentSettings,
  scrollPosition: {
    type: 'fixed',
    leftEdgeDay,
    leftEdgeDayOffsetPercent,
    topEdgeTaskGroupId: TASK_GROUP_IDS[topAt] ?? '',
    topEdgeTaskGroupOffsetPercent,
  },
})

const HERE = placedAt('2026-04-01', 0, 0, 0)
const SCROLLED = placedAt('2026-05-13', 37, 9, 41)
const REGIONS = regionsFromScreen(FULL_HD, HERE)

const NOTHING_CHOSEN = emptySelection()

const inputsAt = (settings: DocumentSettings): PictureInputs => ({
  schedule: SCHEDULE,
  settings,
  regions: regionsFromScreen(FULL_HD, settings),
  taskGroupControlsHeightPx: undefined,
  selection: NOTHING_CHOSEN,
  dualCursor: null,
  delayDiagnostics: undefined,
  parentTaskFamilies: null,
  shownTaskUids: null,
})

// Why: a move adds the same amount to every x; the sum is not bit for bit the product a fresh layout takes.
const expectSameLayout = (moved: ScheduleLayout, fresh: ScheduleLayout): void => {
  const close = (a: unknown, b: unknown, path: string): void => {
    if (typeof a === 'number' && typeof b === 'number') {
      expect(Math.abs(a - b), path).toBeLessThan(1e-6)
      return
    }
    if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object' || a instanceof Set || b instanceof Set) {
      expect(a, path).toEqual(b)
      return
    }
    expect(Object.keys(a).sort(), path).toEqual(Object.keys(b).sort())
    for (const key of Object.keys(a)) close((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key], `${path}.${key}`)
  }
  close(moved, fresh, 'layout')
}

describe('IMPS-2051 -- the layout is laid out in the document and the view place only moves it', () => {
  it('a document layout laid out at one view place and moved to another equals a fresh layout at the other', () => {
    const moved = layoutInView(documentLayoutOf(SCHEDULE, HERE, REGIONS), SCROLLED, REGIONS)
    const fresh = layoutFromSchedule(SCHEDULE, SCROLLED, REGIONS)
    expect(fresh.placements.length).toBeGreaterThan(900)
    expectSameLayout(moved, fresh)
  })

  it('the move reaches across and down: the first Task moves by whole days across and by the top edge down', () => {
    const here = layoutFromSchedule(SCHEDULE, HERE, REGIONS)
    const moved = layoutInView(documentLayoutOf(SCHEDULE, HERE, REGIONS), SCROLLED, REGIONS)
    const before = here.placements[0]
    const after = moved.placements.find((one) => one.taskUid === before?.taskUid)
    expect(after).toBeDefined()
    expect(after!.x).not.toBe(before!.x)
    expect(after!.y).not.toBe(before!.y)
    expect(after!.labelX - after!.x).toBeCloseTo(before!.labelX - before!.x, 9)
    expect(after!.width).toBe(before!.width)
  })
})

describe('CA-1 -- a frame that only scrolls keeps the laid-out document', () => {
  it('a scroll alone keeps the document layout and makes a new layout in view', () => {
    const drawnPictureAt = drawnPictureHoldOf()
    const first = drawnPictureAt(inputsAt(HERE))
    const scrolled = drawnPictureAt(inputsAt(SCROLLED))
    expect(scrolled.documentLayout).toBe(first.documentLayout)
    expect(scrolled.layout).not.toBe(first.layout)
    expectSameLayout(scrolled.layout, layoutFromSchedule(SCHEDULE, SCROLLED, REGIONS))
  })

  it('the same view place again keeps the layout itself', () => {
    const drawnPictureAt = drawnPictureHoldOf()
    const first = drawnPictureAt(inputsAt(SCROLLED))
    const again = drawnPictureAt(inputsAt(SCROLLED))
    expect(again.layout).toBe(first.layout)
  })

  it('a day width that changes lays the document out again', () => {
    const drawnPictureAt = drawnPictureHoldOf()
    const first = drawnPictureAt(inputsAt(HERE))
    const zoomed = drawnPictureAt(inputsAt({ ...HERE, dayWidthPx: (HERE.dayWidthPx ?? 4) * 2 }))
    expect(zoomed.documentLayout).not.toBe(first.documentLayout)
  })
})
