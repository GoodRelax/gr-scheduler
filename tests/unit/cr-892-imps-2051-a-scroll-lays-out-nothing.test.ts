// File: cr-892-imps-2051-a-scroll-lays-out-nothing.test: CR-892 / IMPS-2051, LC-3, CE-1: the layout does not read the view place; a scroll or a pan alone keeps the laid-out document and only moves it.

import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import type { DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import {
  documentLayoutOf,
  layoutFromSchedule,
  layoutInView,
  type LayoutInView,
} from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { drawnPictureHoldOf, type PictureInputs } from '../../src/framework/single-html-shell/drawn-picture-hold'
import { heldDocumentOf } from '../fixtures/grs-json-file-document'

const MEASURING = heldDocumentOf(JSON.parse(readFileSync('tests/fixtures/measuring-document.json', 'utf8'))) as Document
const SCHEDULE = MEASURING.scheduleData
const TASK_GROUP_IDS = (SCHEDULE.taskGroups ?? []).map((one) => one.id)
const FULL_HD = { width: 1920, height: 1080, appHeaderHeight: 56, scrollbarThickness: 17, propertiesPanelWidthPx: 0 }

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
const REGIONS = regionsFromScreen(FULL_HD, HERE, 0)

const NOTHING_CHOSEN = emptySelection()

const inputsAt = (settings: DocumentSettings): PictureInputs => ({
  schedule: SCHEDULE,
  settings,
  regions: regionsFromScreen(FULL_HD, settings, 0),
  taskGroupControlsHeightPx: undefined,
  selection: NOTHING_CHOSEN,
  dualCursor: null,
  delayDiagnosis: undefined,
  parentTaskFamilies: null,
  shownTaskUids: null,
})

// Why: a move adds the same amount to every x; the sum is not bit for bit the product a fresh layout takes.
const expectSameLayout = (moved: LayoutInView, fresh: LayoutInView): void => {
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

// Spec: SCN-117
describe('CE-1 / SCN-117 -- a frame that only scrolls keeps the laid-out document', () => {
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

  // Spec: SCN-927, UC-007, FR-016, FR-018, NFR-002, CE-1, TD-4
  it('CE-1: a deeper limit reveals automatic task groups and rebuilds the layout and shapes', () => {
    const drawnPictureAt = drawnPictureHoldOf()
    const first = drawnPictureAt(inputsAt({ ...HERE, verticalZoom: { ratio: 1, automaticallyShownDepth: 1 } }))
    const deeper = drawnPictureAt(inputsAt({ ...SCROLLED, verticalZoom: { ratio: 1, automaticallyShownDepth: 2 } }))
    expect(deeper.layout.taskGroups.length).toBeGreaterThan(first.layout.taskGroups.length)
    expect(deeper.documentLayout).not.toBe(first.documentLayout)
    expect(deeper.scheduleGeometry).not.toBe(first.scheduleGeometry)
  })

  // Spec: SCN-925, UC-007, FR-004, FR-016, FR-018, FR-055, NFR-002, NFR-003, CE-1, TD-6, IMPS-2051
  it('CE-1: only a change between explicit depths can leave the expanded layout and shapes intact', () => {
    const schedule = { ...SCHEDULE, taskGroups: SCHEDULE.taskGroups!.map(group => ({ ...group, showMode: 'shown' as const })) }
    const firstInputs = { ...inputsAt({ ...HERE, verticalZoom: { ratio: 1, automaticallyShownDepth: 1 } }), schedule }
    const moved = { ...SCROLLED, verticalZoom: { ratio: 1, automaticallyShownDepth: 2 } }
    const drawnPictureAt = drawnPictureHoldOf()
    const first = drawnPictureAt(firstInputs)
    const deeper = drawnPictureAt({ ...inputsAt(moved), schedule })
    expect(deeper.documentLayout).toBe(first.documentLayout)
    expect(deeper.scheduleGeometry).toBe(first.scheduleGeometry)
    expect(deeper.layout.taskGroups).toEqual(layoutFromSchedule(schedule, moved, REGIONS).taskGroups)
    const taller = { ...HERE, verticalZoom: { ratio: 2, automaticallyShownDepth: 1 } }
    const wider = { ...firstInputs.settings, dayWidthPx: moved.dayWidthPx! * 2 }
    const withoutDepth = { ...SCROLLED, verticalZoom: { ratio: 1 } }
    for (const settings of [taller, wider, withoutDepth]) {
      const before = drawnPictureAt({ ...inputsAt(moved), schedule })
      const changed = drawnPictureAt({ ...inputsAt(settings), schedule })
      expect(changed.documentLayout).not.toBe(before.documentLayout)
      expect(changed.scheduleGeometry).not.toBe(before.scheduleGeometry)
    }
  })

  // Spec: IMPS-2073, CE-1, CA-4
  it('a scroll and a pan keep the ScheduleGeometry too; a day width remakes it with the document layout', () => {
    const drawnPictureAt = drawnPictureHoldOf()
    const first = drawnPictureAt(inputsAt(HERE))
    const scrolled = drawnPictureAt(inputsAt(SCROLLED))
    const panned = drawnPictureAt(inputsAt({ ...SCROLLED, scrollPosition: { ...SCROLLED.scrollPosition!, leftEdgeDay: '2026-07-02' } as NonNullable<DocumentSettings['scrollPosition']> }))
    expect(scrolled.scheduleGeometry).toBe(first.scheduleGeometry)
    expect(panned.scheduleGeometry).toBe(first.scheduleGeometry)
    expect(panned.geometry).not.toBe(scrolled.geometry)
    const zoomed = drawnPictureAt(inputsAt({ ...HERE, dayWidthPx: (HERE.dayWidthPx ?? 4) * 2 }))
    expect(zoomed.scheduleGeometry).not.toBe(first.scheduleGeometry)
    expect(zoomed.documentLayout).not.toBe(first.documentLayout)
  })
})

// Why: off 3.75 px a day the x sums round, so two Tasks whose spans touch fell into a lane by where the view stood.
describe('IMPS-2051 -- at every day width the lanes do not depend on where the view stood when the document was laid out', () => {
  const PLACES: readonly (readonly [string, number, number])[] = [['2026-05-13', 37, 9], ['2027-01-07', 12.5, 30], ['2028-08-01', 50, 60], ['2026-04-02', 3, 1]]
  const widths = Array.from({ length: 19 }, (_unused, at) => 3.75 * 1.1 ** (at - 6))

  it.each(widths)('day width %f px: moved from the first place equals laid out fresh at each other place, lane for lane', (dayWidthPx) => {
    const first = { ...placedAt('2026-04-01', 0, 0, 0), dayWidthPx }
    const document = documentLayoutOf(SCHEDULE, first, REGIONS)
    for (const [day, percent, top] of PLACES) {
      const there = { ...placedAt(day, percent, top, 0), dayWidthPx }
      const moved = layoutInView(document, there, REGIONS)
      const fresh = layoutFromSchedule(SCHEDULE, there, REGIONS)
      const freshLane = new Map(fresh.placements.map((one) => [one.taskUid, one.stack]))
      expect(moved.placements.filter((one) => freshLane.get(one.taskUid) !== one.stack).map((one) => one.taskUid)).toEqual([])
      expectSameLayout(moved, fresh)
    }
  })
})

describe('IMPS-2051 -- a Task whose start is not read stands on the earliest start of the laid Tasks, wherever the view stands', () => {
  const broken = { ...SCHEDULE, tasks: (SCHEDULE.tasks ?? []).map((one, at) => (at === 0 ? { ...one, start: 'not a day' } : one)) }
  const edgelessUid = (SCHEDULE.tasks ?? [])[0]!.uid
  const firstStart = (SCHEDULE.tasks ?? []).slice(1).map((one) => one.start ?? '').sort()[0]!

  it('laid out unplaced and moved to a fixed place, the Task sits where a fresh layout puts it and the content does not widen', () => {
    const unplaced = { ...HERE, scrollPosition: { type: 'automatic' as const } }
    const moved = layoutInView(documentLayoutOf(broken, unplaced, REGIONS), SCROLLED, REGIONS)
    const fresh = layoutFromSchedule(broken, SCROLLED, REGIONS)
    const whole = layoutFromSchedule(SCHEDULE, SCROLLED, REGIONS)
    expectSameLayout(moved, fresh)
    const placed = moved.placements.find((one) => one.taskUid === edgelessUid)!
    const dated = moved.placements.find((one) => one.taskUid !== edgelessUid && (SCHEDULE.tasks ?? []).find((task) => task.uid === one.taskUid)?.start === firstStart)!
    expect(placed.x).toBeCloseTo(dated.x + (dated.shapeKind === 'milestone' ? dated.width / 2 : 0) - (placed.shapeKind === 'milestone' ? placed.width / 2 : 0), 6)
    expect(moved.contentWidth).toBeLessThan(whole.contentWidth + 1000)
  })
})
