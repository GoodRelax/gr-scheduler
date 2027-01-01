// File: dfc-405-gr-21-the-grip-is-a-fraction-of-its-lane.test: Anchor for one ledger row about the LENGTH of GR-21's grip.


import { describe, expect, it } from 'vitest'

import { screenFrameFromRegions } from '../../src/adapter/screen-renderer/screen-frame'
import type { ScreenViewReadings } from '../../src/adapter/screen-renderer/screen-renderer'
import type { DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import type {
  ScreenRect,
  ScreenRegions,
} from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { emptyScreenSession, type ScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { bare, specTable, type SpecTable } from './spec-table'


const T_206: SpecTable = specTable('T-206')

function settingOf(id: string): number {
  const row = T_206.rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table T-206 has no row ${id}`)
  const spelled = bare(row.cells[1] ?? '')
  const figure = /-?\d+(?:\.\d+)?/.exec(spelled)
  if (figure === null) {
    throw new Error(`table T-206 row ${id} no longer states a number: ${spelled}`)
  }
  return Number(figure[0])
}

const GRIP_FLOOR_PX = settingOf('S-205')


const rect = (x: number, y: number, width: number, height: number): ScreenRect => ({
  x,
  y,
  width,
  height,
})

const LANE_THICKNESS = 10
const CANVAS_PADDING = 4
const TASK_GROUP_AREA = rect(200, 100, 800, 400)

const REGIONS: ScreenRegions = {
  appHeader: rect(0, 0, 1400, 40),
  taskGroupPanel: rect(20, 100, 180, 400),
  timeRuler: rect(200, 60, 800, 40),
  taskGroupLanes: TASK_GROUP_AREA,
  scheduleCanvas: rect(20, 60, 1180, 440),
  propertiesPanel: rect(
    TASK_GROUP_AREA.x + TASK_GROUP_AREA.width + LANE_THICKNESS + CANVAS_PADDING,
    100,
    186,
    400,
  ),
}

const SETTINGS = { canvasPaddingPx: CANVAS_PADDING } as unknown as DocumentSettings
const ROOT: ScreenSession = {
  ...emptyScreenSession,
  screen: { ...emptyScreenSession.screen, currentFullScreenModeState: { kind: 'normal' } },
}

const sessionWith = (extent: {
  contentWidth: number
  contentHeight: number
  visibleHeight: number
  offsetX?: number
  offsetY?: number
}): ScreenViewReadings => ({
  openedFileName: null,
  fileSavedAt: null,
  fileSavedByteLength: null,
  isAgentApiEnabled: false,
  pointer: null,
  pointerRestedMs: 0,
  hintTargetDwellMs: 0,
  commandPaletteAt: { x: 0, y: 0 },
  isCommandPaletteAtDefaultCorner: true,
  iconUnderPointer: null,
  themePreference: 'light',
  themeHue: 214,
  selectedTaskGroupIds: [],
  selectedResourceUids: [],
  notifications: [],
  confirmation: null,
  taskGroupBoxes: [],
  scrollExtent: extent,
})

const barOf = (readings: ScreenViewReadings, axis: 'horizontal' | 'vertical') => {
  const found = screenFrameFromRegions(REGIONS, SETTINGS, ROOT, readings).scrollbars.find(
    (one) => one.axis === axis,
  )
  if (found === undefined) throw new Error(`SC-4 of table T-031 draws no ${axis} bar`)
  return found
}


// Spec: S-205
describe('the row this file is driven by is still in the manuscript', () => {
  it('⭐ S-205 reaches the manuscript as a positive number of pixels', () => {
    expect(GRIP_FLOOR_PX).toBeGreaterThan(0)
  })

  it('⭐ the lane these cases cut is longer than that floor', () => {
    expect(TASK_GROUP_AREA.width).toBeGreaterThan(GRIP_FLOOR_PX)
    expect(TASK_GROUP_AREA.height).toBeGreaterThan(GRIP_FLOOR_PX)
  })
})


// Spec: GR-21, S-205
describe('DFC-405 / GR-21 (MUST): the grip is 見えている範囲 ÷ 全体 of its lane', () => {
  it('⭐⭐ ① an overflowing document gets a grip of exactly that fraction', () => {
    const session = sessionWith({
      contentWidth: TASK_GROUP_AREA.width * 4,
      contentHeight: TASK_GROUP_AREA.height * 4,
      visibleHeight: TASK_GROUP_AREA.height,
    })
    const sideways = barOf(session, 'horizontal')
    const downwards = barOf(session, 'vertical')

    expect(sideways.thumb.width).toBeCloseTo(sideways.track.width / 4, 6)
    expect(downwards.thumb.height).toBeCloseTo(downwards.track.height / 4, 6)
  })

  it('⭐⭐ ② a document of many task groups still gets a grip of at least S-205', () => {
    const session = sessionWith({
      contentWidth: TASK_GROUP_AREA.width,
      contentHeight: TASK_GROUP_AREA.height * 1000,
      visibleHeight: TASK_GROUP_AREA.height,
    })
    const downwards = barOf(session, 'vertical')

    expect(downwards.track.height * (1 / 1000)).toBeLessThan(GRIP_FLOOR_PX)
    expect(downwards.thumb.height).toBe(GRIP_FLOOR_PX)
  })

  it('⭐⭐ ③ pinning task groups does not GROW the downwards fraction', () => {
    const whole = TASK_GROUP_AREA.height * 4
    const nonePinned = barOf(
      sessionWith({
        contentWidth: TASK_GROUP_AREA.width,
        contentHeight: whole,
        visibleHeight: TASK_GROUP_AREA.height,
      }),
      'vertical',
    )
    const bandTakesHalf = barOf(
      sessionWith({
        contentWidth: TASK_GROUP_AREA.width,
        contentHeight: whole,
        visibleHeight: TASK_GROUP_AREA.height / 2,
      }),
      'vertical',
    )

    expect(bandTakesHalf.thumb.height).toBeLessThan(nonePinned.thumb.height)
    expect(bandTakesHalf.thumb.height).toBeCloseTo(nonePinned.thumb.height / 2, 6)
    expect(bandTakesHalf.track.height).toBe(nonePinned.track.height)
  })

  it('⛔ THE CONTROL: a document that fits gets the whole lane, and no more', () => {
    const session = sessionWith({
      contentWidth: TASK_GROUP_AREA.width,
      contentHeight: TASK_GROUP_AREA.height,
      visibleHeight: TASK_GROUP_AREA.height,
    })
    const sideways = barOf(session, 'horizontal')
    const downwards = barOf(session, 'vertical')

    expect(sideways.thumb.width).toBe(sideways.track.width)
    expect(downwards.thumb.height).toBe(downwards.track.height)
  })
})
