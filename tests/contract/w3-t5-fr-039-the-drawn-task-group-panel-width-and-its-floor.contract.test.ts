// W3 spec-only tester 5: FR-039 -- the drawn Task Group Panel width is the larger of S-79 times the drawn ratio and the floor.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/document-codec'
import type { DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import {
  displayRatioOf,
  displayScaleFractionOf,
  regionsFromScreen,
  type ScreenEnvironment,
} from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { bare, specTable, unbroken } from './spec-table'

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

// Spec: FR-039
const FR_039_LARGER_OF_THE_TWO = '`GRS` は、描くタスクグループパネルの幅を、`S-79` に描く比を掛けた値と、床（`IMPS-1253`）の大きい方とすること。'
const FR_039_THE_FLOOR =
  '`GRS` は、タスクグループパネルの幅の床を、`S-37` × 描く比 × `_assets/tbl-settings.md` の 表 T-211 の `S-125` ＋ タスクグループの掴み代の幅（`S-138` × `S-235`）＋ `Task Group Buttons` の 4 列（表 T-051 の `HF-4`）ぶんの入口の外形の幅（`FR-029` が定める外形の幅 × `S-235`）とすること。'
const FR_039_THE_OUTER_WIDTH = '53.336 は `S-138` 16 ＋ `S-243` 1 × 2 ＋ `S-237` 1 × 2 ＝ 20px の 4 列に'

/** @purity pure */
function numberIn(cell: string, what: string): number {
  const found = /-?\d+(?:\.\d+)?/.exec(cell.replace(/`/g, ''))
  const value = Number(found?.[0] ?? '')
  if (found === null || !Number.isFinite(value)) throw new Error(`${what} states no number: ${JSON.stringify(cell)}`)
  return value
}

/** @purity pure */
function cellOf(table: string, id: string, column: string): string {
  const row = specTable(table).rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table ${table} has no row ${id}`)
  return row.by[column] ?? ''
}

const S_37 = numberIn(cellOf('T-201', 'S-37', '既定値'), 'S-37')
const S_125 = numberIn(cellOf('T-211', 'S-125', '値'), 'S-125')
const S_138 = numberIn(cellOf('T-206', 'S-138', '既定'), 'S-138')
const S_235 = numberIn(cellOf('T-206', 'S-235', '既定'), 'S-235')
const S_243 = numberIn(cellOf('T-206', 'S-243', '既定'), 'S-243')
const S_237 = numberIn(cellOf('T-206', 'S-237', '既定'), 'S-237')
const S_313 = numberIn(cellOf('T-206', 'S-313', '既定'), 'S-313')
const S_652 = numberIn(cellOf('T-206', 'S-652', '既定'), 'S-652')
const S_653 = numberIn(cellOf('T-206', 'S-653', '既定'), 'S-653')
const PANEL_WIDTH_KEY = bare(cellOf('T-203', 'S-79', 'キー'))
const DISPLAY_SCALE_KEY = bare(cellOf('T-202', 'S-234', 'キー'))

// Spec: HF-4, FR-029
const ROW_CONTROL_COLUMNS = 4
const OUTER_WIDTH = S_138 + S_243 * 2 + S_237 * 2

// Spec: HF-10, IMPS-1253 -- collapse all, open one level, open all, close all one level, open all one level, add, delete all.
const HEAD_RUN_ENTRANCES = 7

// Spec: IMPS-1253 -- the head count is drawn and estimated at 0.75 of S-138.
const HEAD_COUNT_FONT_PX = S_138 * 0.75

/** @purity pure */
function foldedCountWidth(taskGroupCount: number): number {
  let width = 0
  for (const character of `\u25be ${taskGroupCount}`) width += HEAD_COUNT_FONT_PX * (character.charCodeAt(0) < 0x100 ? S_652 : S_653)
  return width
}

/** @purity pure */
function floorAt(ratio: number, taskGroupCount: number): number {
  const rows = S_37 * ratio * S_125 + S_138 * S_235 + ROW_CONTROL_COLUMNS * OUTER_WIDTH * S_235
  const headRun = HEAD_RUN_ENTRANCES * OUTER_WIDTH * S_235 + S_313 + foldedCountWidth(taskGroupCount)
  return Math.max(rows, headRun)
}

const TEMPLATE_TEXT = readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8')

/** @purity pure */
function settingsWith(panelWidth: number, displayScaleRatio: number): DocumentSettings {
  const read = documentFromJson(TEMPLATE_TEXT)
  if (!read.ok) throw new Error('the bundled template was refused')
  return { ...read.document.documentSettings, [PANEL_WIDTH_KEY]: panelWidth, [DISPLAY_SCALE_KEY]: displayScaleRatio } as DocumentSettings
}

const TEMPLATE_READ = documentFromJson(TEMPLATE_TEXT)
const TEMPLATE_TASK_GROUPS = TEMPLATE_READ.ok ? (TEMPLATE_READ.document.scheduleData.taskGroups ?? []).length : 0

// Why: wide enough that the Task Group Lanes bound of FR-052 never binds.
const ENV: ScreenEnvironment = { width: 3000, height: 1200, appHeaderHeight: 40, scrollbarThickness: 8, propertyPanelWidth: 0 }

// Why: half a hundredth of a px is float noise, not a different rule.
const CLOSE = 2

describe('W3-T5 -- the manuscript these cases are driven by', () => {
  it.each([FR_039_LARGER_OF_THE_TWO, FR_039_THE_FLOOR, FR_039_THE_OUTER_WIDTH])('01-04 FR-039 still says: %s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })

  it('the outer width of one entrance is the 20px the note adds up', () => {
    expect(OUTER_WIDTH).toBe(20)
  })

  it('the keys are read from the settings tables', () => {
    expect([PANEL_WIDTH_KEY, DISPLAY_SCALE_KEY]).toEqual(['taskGroupPanelWidthPx', 'displayScaleRatio'])
  })
})

describe(`FR-039 "${FR_039_LARGER_OF_THE_TWO}"`, () => {
  // Spec: IMPS-1252
  it.each([
    [100, 0.5],
    [100, 2],
    [300, 1],
    [300, 2],
  ])('S-79 %d at display scale %s draws max(S-79 x ratio, floor)', (panelWidth, displayScaleRatio) => {
    const settings = settingsWith(panelWidth, displayScaleRatio)
    const ratio = displayRatioOf(settings)
    const expected = Math.max(panelWidth * displayScaleFractionOf(settings), floorAt(ratio, TEMPLATE_TASK_GROUPS))
    expect(regionsFromScreen(ENV, settings, TEMPLATE_TASK_GROUPS).taskGroupPanel.width, FR_039_LARGER_OF_THE_TWO).toBeCloseTo(expected, CLOSE)
  })

  it('premise: the cases above reach both sides of the floor', () => {
    const under = settingsWith(100, 0.5)
    const over = settingsWith(300, 1)
    expect(100 * displayRatioOf(under)).toBeLessThan(floorAt(displayRatioOf(under), TEMPLATE_TASK_GROUPS))
    expect(300 * displayRatioOf(over)).toBeGreaterThan(floorAt(displayRatioOf(over), TEMPLATE_TASK_GROUPS))
  })
})
