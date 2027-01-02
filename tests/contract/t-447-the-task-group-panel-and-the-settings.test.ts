// File: t-447-the-task-group-panel-and-the-settings.test: FR-051 table T-447: the Task Group Panel stands left of the drawing area, and the settings hold no App Header height or Scrollbars thickness.

import { describe, expect, it } from 'vitest'

import { SETTINGS_DEFAULTS } from '../../src/entity/document-model/document-settings/document-settings'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { SCREEN, day, sceneOf, taskOf } from '../unit/cr-430-cross-section-scene'
import { specTable } from './spec-table'

describe('T-447 IMPS-1757', () => {
  // Spec: IMPS-1757
  it('puts the Task Group Panel left of the Task Group Lanes and the Time Ruler, on any screen width', () => {
    const scene = sceneOf({ tasks: [taskOf({ name: 'ab', start: day(2), finish: day(9) })] })
    for (const width of [800, 1280, 2400]) {
      const regions = regionsFromScreen({ ...SCREEN, width }, scene.settings, 0)
      const panel = regions.taskGroupPanel
      expect(panel.width, 'premise: the panel takes room').toBeGreaterThan(0)
      expect(panel.x + panel.width).toBeLessThanOrEqual(regions.taskGroupLanes.x + 1e-6)
      expect(panel.x + panel.width).toBeLessThanOrEqual(regions.timeRuler.x + 1e-6)
    }
  })
})

const HEADER_OR_BAR = /appHeader|header.?height|scrollbar/i

describe('T-447 IMPS-1760', () => {
  // Spec: IMPS-1760
  it('holds neither the App Header height nor the Scrollbars thickness among the document settings', () => {
    const keys = Object.keys(SETTINGS_DEFAULTS)
    expect(keys.length, 'premise: the settings are read').toBeGreaterThan(20)
    expect(keys.filter((key) => HEADER_OR_BAR.test(key))).toEqual([])
    for (const table of ['T-201', 'T-202']) {
      const named = specTable(table).rows.map((row) => row.cells.slice(0, 3).join(' ')).filter((text) => HEADER_OR_BAR.test(text))
      expect(named, `table ${table}`).toEqual([])
    }
  })
})
