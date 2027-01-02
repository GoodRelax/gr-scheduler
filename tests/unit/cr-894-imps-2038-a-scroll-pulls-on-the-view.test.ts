// File: cr-894-imps-2038-a-scroll-pulls-on-the-view.test: CR-894 / IMPS-2038, IMPS-2051, IMPS-2072, CE-1: a scroll keeps the laid document, moves it to the view, then pulls.

import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { screenPulledGeometryOf } from '../../src/adapter/svg-renderer/svg-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import type { DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { grabSizesOf, itemAtPointer } from '../../src/entity/layout-engine/item-hit-area/item-hit-area'
import { geometryFromLayout, type DrawnGeometry } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { layoutFromSchedule } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { drawnPictureHoldOf, type PictureInputs } from '../../src/framework/single-html-shell/drawn-picture-hold'
import { heldDocumentOf } from '../fixtures/grs-json-file-document'

const MEASURING = heldDocumentOf(JSON.parse(readFileSync('tests/fixtures/measuring-document.json', 'utf8'))) as Document
const SCHEDULE = MEASURING.scheduleData
const TASK_GROUP_IDS = (SCHEDULE.taskGroups ?? []).map((one) => one.id)
const FULL_HD = { width: 1920, height: 1080, appHeaderHeight: 56, scrollbarThickness: 17, propertiesPanelWidthPx: 0 }

const placedAt = (leftEdgeDay: string, leftEdgeDayOffsetPercent: number, topAt: number): DocumentSettings => ({
  ...MEASURING.documentSettings,
  scrollPosition: {
    type: 'fixed',
    leftEdgeDay,
    leftEdgeDayOffsetPercent,
    topEdgeTaskGroupId: TASK_GROUP_IDS[topAt] ?? '',
    topEdgeTaskGroupOffsetPercent: 0,
  },
})

const HERE = placedAt('2026-04-01', 0, 0)
const SCROLLED = placedAt('2026-05-13', 37, 9)

const inputsAt = (settings: DocumentSettings): PictureInputs => ({
  schedule: SCHEDULE,
  settings,
  regions: regionsFromScreen(FULL_HD, settings, 0),
  taskGroupControlsHeightPx: undefined,
  selection: emptySelection(),
  dualCursor: null,
  delayDiagnosis: undefined,
  parentTaskFamilies: null,
  shownTaskUids: null,
})

// Why: the picture a fresh layout at this view place draws, pulled the same way; the reference for the held frame.
const freshPulledAt = (settings: DocumentSettings): DrawnGeometry => {
  const regions = regionsFromScreen(FULL_HD, settings, 0)
  const layout = layoutFromSchedule(SCHEDULE, settings, regions)
  const laid = geometryFromLayout(SCHEDULE, settings, layout, regions, emptySelection(), null, undefined, null)
  return screenPulledGeometryOf(laid, layout, regions)
}

// Why: a move adds the same amount to every x; the sum is not bit for bit the product a fresh layout takes.
const near = (a: number | null | undefined, b: number | null | undefined): boolean =>
  a === b || (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) < 1e-6)

const pulledOf = (geometry: DrawnGeometry) => geometry.tasks.filter((one) => one.pulled !== undefined)

// Spec: CE-1, SCN-117
describe('IMPS-2038 -- a frame that only scrolls pulls the labels on the view, not on the document', () => {
  it('premise: the scroll keeps the document layout and the ScheduleGeometry, and some labels are pulled', () => {
    const drawnPictureAt = drawnPictureHoldOf()
    const first = drawnPictureAt(inputsAt(HERE))
    const scrolled = drawnPictureAt(inputsAt(SCROLLED))
    expect(scrolled.documentLayout).toBe(first.documentLayout)
    expect(scrolled.scheduleGeometry).toBe(first.scheduleGeometry)
    expect(pulledOf(scrolled.geometry).filter((one) => one.pulled?.isHidden === false).length).toBeGreaterThan(0)
  })

  it('the held document geometry carries the pull inputs and no pull', () => {
    const drawnPictureAt = drawnPictureHoldOf()
    const scrolled = drawnPictureAt(inputsAt(SCROLLED))
    expect(scrolled.scheduleGeometry.tasks.some((one) => one.labelPull != null)).toBe(true)
    expect(scrolled.scheduleGeometry.tasks.every((one) => one.pulled === undefined)).toBe(true)
  })

  it('the frame pulls to the view edge of the lanes', () => {
    const drawnPictureAt = drawnPictureHoldOf()
    drawnPictureAt(inputsAt(HERE))
    const scrolled = drawnPictureAt(inputsAt(SCROLLED))
    expect(scrolled.geometry.pulledTo).toBe(scrolled.inputs.regions.taskGroupLanes.x)
  })

  // Spec: SCN-117
  it('SCN-117 every pulled label of the scrolled frame stands where a fresh picture at that view place pulls it', () => {
    const drawnPictureAt = drawnPictureHoldOf()
    drawnPictureAt(inputsAt(HERE))
    const held = drawnPictureAt(inputsAt(SCROLLED)).geometry
    const fresh = freshPulledAt(SCROLLED)
    const freshOf = new Map(fresh.tasks.map((one) => [one.taskUid, one]))
    expect(pulledOf(held).map((one) => one.taskUid)).toEqual(pulledOf(fresh).map((one) => one.taskUid))
    const apart = held.tasks.filter((task) => {
      const other = freshOf.get(task.taskUid)
      if (other === undefined) return true
      return !(
        near(task.label?.x, other.label?.x) &&
        near(task.assigneeLabel?.x, other.assigneeLabel?.x) &&
        near(task.marker?.center.x, other.marker?.center.x) &&
        near(task.pulled?.markBox?.x, other.pulled?.markBox?.x) &&
        task.pulled?.isNamePulled === other.pulled?.isNamePulled &&
        task.pulled?.isAssigneePulled === other.pulled?.isAssigneePulled &&
        task.pulled?.isHidden === other.pulled?.isHidden
      )
    })
    expect(apart.map((one) => one.taskUid)).toEqual([])
  })

  it('a pulled name of the scrolled frame answers a press where it is drawn (IMPS-2072)', () => {
    const drawnPictureAt = drawnPictureHoldOf()
    drawnPictureAt(inputsAt(HERE))
    const held = drawnPictureAt(inputsAt(SCROLLED)).geometry
    const named = pulledOf(held).filter((one) => one.pulled?.isNamePulled === true && one.label !== null)
    expect(named.length).toBeGreaterThan(0)
    const answered = named.filter((task) => {
      const label = task.label!
      const hit = itemAtPointer(held, label.x + label.width / 2, label.y + label.height / 2, grabSizesOf())
      return hit !== null && hit.item.kind === 'task' && hit.item.taskUid === task.taskUid && hit.isPulled === true
    })
    expect(answered.length).toBeGreaterThan(0)
  })
})
