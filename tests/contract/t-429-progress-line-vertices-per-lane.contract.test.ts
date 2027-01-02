// File: t-429-progress-line-vertices-per-lane.contract.test: T-429 spec-only cases: the progress line puts its vertices lane by lane, not one per task group, and takes the leftmost of a lane

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/json-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { geometryFromLayout } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { layoutFromSchedule } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { regionsFromScreen, type ScreenEnvironment } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { taskGroupDocument, taskOf } from '../unit/cr-541-stage'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'

type Loose = Record<string, unknown>

const GROUP = 'a4290000-0000-4000-8000-000000000001'
const SCREEN: ScreenEnvironment = { width: 1400, height: 800, appHeaderHeight: 56, scrollbarThickness: 8, propertiesPanelWidthPx: 0 }
const S = (day: string): string => `2027-05-${day}T08:00:00`
const F = (day: string): string => `2027-05-${day}T17:00:00`

// Why: none of these tasks is started and every start is before the status date, so each places a vertex at its start (PL-4).
function documentWith(tasks: readonly Loose[]): Document {
  const raw = taskGroupDocument([{ id: GROUP, parentId: null }])
  raw.scheduleData.project.statusDate = '2027-06-25T17:00:00'
  raw.scheduleData.highestIssuedUid = 1000
  raw.scheduleData.tasks = tasks.map((one) => ({ ...one, grs: { ...(one['grs'] as Loose), taskGroupId: GROUP } }))
  raw.documentSettings.scheduleCanvasElements = { ...raw.documentSettings.scheduleCanvasElements, isProgressLineVisible: true }
  raw.documentSettings.scrollPosition = { ...raw.documentSettings.scrollPosition, leftEdgeDay: '2027-04-26' }
  const decoded = documentFromJson(JSON.stringify(grsJsonFileOf(raw)))
  if (!decoded.ok) throw new Error(`the schedule does not decode: ${JSON.stringify(decoded.faults)}`)
  return decoded.document
}

interface Drawn {
  readonly lanes: readonly number[]
  readonly vertices: readonly { readonly x: number; readonly y: number }[]
}

function drawn(document: Document): Drawn {
  const settings = document.documentSettings ?? {}
  const regions = regionsFromScreen(SCREEN, settings, 0)
  const layout = layoutFromSchedule(document.scheduleData, settings, regions)
  const geometry = geometryFromLayout(document.scheduleData, settings, layout, regions, emptySelection(), null)
  const half = layout.rectangleHeight / 2
  const lanes = layout.taskGroups.flatMap((taskGroup) => taskGroup.stackTops.map((top) => top + half))
  return { lanes, vertices: geometry.progressLine.slice(1, -1) }
}

const EARLY = taskOf(1, { start: S('03'), finish: F('05') })
const LATE = taskOf(2, { start: '2027-06-14T08:00:00', finish: '2027-06-16T17:00:00' })
const OVERLAPPING_LATE = taskOf(2, { start: S('04'), finish: F('12') })

describe('IMPS-1440 / IMPS-1441 -- one vertex per lane, so a task group of two lanes gets two', () => {
  // Spec: IMPS-1440, IMPS-1441
  it('two overlapping tasks stack in two lanes, and each lane carries its own vertex at its own day', () => {
    const picture = drawn(documentWith([EARLY, OVERLAPPING_LATE]))
    expect(picture.lanes, 'premise: the task group stacks two lanes').toHaveLength(2)
    expect(picture.vertices).toHaveLength(2)
    expect([...picture.vertices.map((one) => one.y)].sort((a, b) => a - b)).toEqual([...picture.lanes].sort((a, b) => a - b))
    const [first, second] = picture.vertices
    expect(first!.x).not.toBe(second!.x)
  })
})

describe('IMPS-1442 -- two tasks on one lane: the most delayed vertex, the leftmost, is taken', () => {
  // Spec: IMPS-1442
  it('the one vertex of the lane stands where the early task alone puts it, not where the late task alone puts it', () => {
    const both = drawn(documentWith([EARLY, LATE]))
    expect(both.lanes, 'premise: the two tasks share one lane').toHaveLength(1)
    expect(both.vertices).toHaveLength(1)
    const early = drawn(documentWith([EARLY])).vertices[0]!
    const late = drawn(documentWith([LATE])).vertices[0]!
    expect(early.x).toBeLessThan(late.x)
    expect(both.vertices[0]!.x).toBeCloseTo(early.x, 6)
  })
})
