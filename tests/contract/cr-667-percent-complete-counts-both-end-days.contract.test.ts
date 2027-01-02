// File: cr-667-percent-complete-counts-both-end-days.contract.test: Contract tests: FR-012 counts the plan by FR-011's rule (both end days, milestones 0) and EP-9 draws the Panel Divider in S-149.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/json-codec'
import { exportSvg, type ExportScene } from '../../src/adapter/image-exporter/image-exporter'
import { screenFrameFromRegions } from '../../src/adapter/screen-renderer/screen-frame'
import type { AppHeaderItems, TaskGroupPanel, ScreenFrame, ScreenView, ScreenViewReadings } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import {
  SETTINGS_CONSTANTS,
  SETTINGS_DEFAULTS,
  type DocumentSettings,
} from '../../src/entity/document-model/document-settings/document-settings'
import { blankTaskStyle, workingCalendarOf } from '../../src/entity/document-model/schedule/schedule'
import { actualToPlannedDurationPercent } from '../../src/use-case/edit-document/actual-to-planned-duration-percent'
import { regionsFromScreen, type ScreenEnvironment } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { emptyScreenSession, type ScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'

import { bare, specTable, unbroken } from './spec-table'

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

// Why: each constant ends exactly at its marker, cut from the manuscript as check 39 reads it.
const FR_012_PLAN_BY_FR_011 =
  '`GRS` は、予定の期間を、`start` から `finish` までを `FR-011` が実績の長さを数える規則で数えた稼働時間（分）とすること。'
const FR_012_MILESTONE_ZERO = '`GRS` は、マイルストーンの予定の期間を 0 とすること（`FR-011` と同じ扱い）。'
// Spec: IMPS-462
const FR_012_ON_PLAN_IS_100 =
  '`GRS` は、実績の期間（`FR-011`）と予定の期間（`IMPS-460`）を分で表すこと。予定の期間が正でタスクが着手済みの間、`GRS` は、`round(実績の期間 ÷ 予定の期間 × 100)` を予実期間比とすること。'
const FR_011_ENDS_COUNT =
  '`GRS` は、端（`actualStart` か終わり）を持つ日が非稼働日であるとき、端を持つ日を稼働日の時間帯（`FR-088` の 表 T-344 の `WC-8` の 1 組）で稼働したものとして数えること。'
const EP_9_S_149 =
  ' | 操作の入口としては描かない。境界の線を描く | 境界が消えるとタスクグループ見出しとスケジュールの境目が読めない。`GRS` は、境界に、`Task Group Grid Lines`（`U-18`）と同じ太さの線を 1 本、表 T-236 の `S-149`（罫の色）で引くこと'
const EP_9_NOT_S_165 = '⚠️ 色はタスクグループ罫線の `S-165` ではない'

const CLAUSES: readonly (readonly [string, string])[] = [
  ['FR-012 (MUST) the plan is counted by FR-011', FR_012_PLAN_BY_FR_011],
  ['FR-012 a milestone plan is 0', FR_012_MILESTONE_ZERO],
  ['IMPS-462: the ratio uses the actual and planned working minutes', FR_012_ON_PLAN_IS_100],
  // Spec: FR-012
  ['FR-012: an on-plan finish gives 100%', '作成者が予定どおりに作業を終えたとき、予実期間比は 100% になる。'],
  // Spec: IMPS-407
  ['FR-011 a full working day is 480 minutes', '実績の開始と終わりが同じ日の 08:00 〜 17:00 であるとき、`GRS` は、実績を 480 分（1d）とすること（`IMPS-412` の数え方、既定の時間帯のカレンダー）。'],
  ['FR-011 (MUST) both end days count', FR_011_ENDS_COUNT],
  ['EP-9 (MUST) one line, U-18 thick, S-149', EP_9_S_149],
  ['EP-9 the color is not S-165', EP_9_NOT_S_165],
]

describe('CR-667 the manuscript these cases are driven by', () => {
  it.each(CLAUSES)('01-04 still says it, word for word: %s', (_name, clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

// Spec: FR-012, OP-6
// Spec: IMPS-466, IMPS-468, UF-75
const TEMPLATE = JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as Record<string, any>

// Why: a Monday-to-Friday calendar and nothing else, so every count below is the weekdays alone.
const MON_TO_FRI_CALENDARS = (TEMPLATE['scheduleData']['calendars'] as Record<string, unknown>[]).map((one) => ({
  ...one,
  exceptions: undefined,
}))

// Why: January 2026 runs Mon 5, Tue 6, Wed 7, Thu 8, Fri 9, Sat 10, Sun 11, Mon 12.
// Why: the times GRS writes (T-350): a start side at 08:00 and a finish side at 17:00, so a day is a whole day (FR-054).
const day = (dayOfMonth: number): string => `2026-01-${String(dayOfMonth).padStart(2, '0')}T08:00:00`
const dayEnd = (dayOfMonth: number): string => `2026-01-${String(dayOfMonth).padStart(2, '0')}T17:00:00`

const TASK_GROUP = '5c000000-0000-4000-8000-000000000667'

const taskRow = (uid: number, part: Record<string, unknown>): Record<string, unknown> => ({
  uid,
  siblingIndex: uid,
  name: `T${uid}`,
  start: day(5),
  finish: dayEnd(6),
  milestone: false,
  ...part,
  grs: { style: blankTaskStyle(part['milestone'] === true), taskGroupId: TASK_GROUP },
})

const finished = (from: number, to: number): Record<string, unknown> => ({
  actualStart: day(from),
  actualFinish: dayEnd(to),
})

interface Case {
  readonly name: string
  readonly row: Record<string, unknown>
  readonly expected: number
}

const CASES: readonly Case[] = [
  { name: 'a Mon-Tue plan finished Mon-Tue reads 100', row: taskRow(1, { ...finished(5, 6) }), expected: 100 },
  {
    name: 'a start = finish plan finished in its one day reads 100',
    row: taskRow(2, { start: day(7), finish: dayEnd(7), ...finished(7, 7) }),
    expected: 100,
  },
  {
    name: 'a start = finish plan finished in two days reads 200',
    row: taskRow(3, { start: day(7), finish: dayEnd(7), ...finished(7, 8) }),
    expected: 200,
  },
  {
    name: 'a milestone with actualFinish reads 100',
    row: taskRow(4, { start: day(7), finish: dayEnd(7), milestone: true, ...finished(7, 7) }),
    expected: 100,
  },
  {
    name: 'a milestone without actualFinish reads 0',
    row: taskRow(5, { start: day(7), finish: dayEnd(7), milestone: true }),
    expected: 0,
  },
  {
    name: 'a plan ending on a Saturday, finished on plan, reads 100 (both end days count, FR-011)',
    row: taskRow(6, { start: day(5), finish: dayEnd(10), ...finished(5, 10) }),
    expected: 100,
  },
  {
    name: 'a Mon-Tue plan running one day (Mon) reads 50',
    row: taskRow(7, { actualStart: day(5), actualStop: dayEnd(5) }),
    expected: 50,
  },
  {
    name: 'a Mon-Fri plan finished the next Monday reads 120 (six worked days over five)',
    row: taskRow(8, { start: day(5), finish: dayEnd(9), ...finished(5, 12) }),
    expected: 120,
  },
]


const documentText = (tasks: readonly Record<string, unknown>[]): string =>
  JSON.stringify(grsJsonFileOf({
    '$schema': TEMPLATE['$schema'],
    grsJsonVersion: TEMPLATE['grsJsonVersion'],
    scheduleData: {
      scheduleDataTimeZone: TEMPLATE['scheduleData']['scheduleDataTimeZone'],
      highestIssuedUid: 100,
      project: { ...TEMPLATE['scheduleData']['project'], statusDate: undefined },
      calendars: MON_TO_FRI_CALENDARS,
      tasks,
      taskGroups: [{ id: TASK_GROUP, name: 'A', siblingIndex: 0, showMode: 'automatic' }],
    },
    documentSettings: TEMPLATE['documentSettings'],
    documentStamp: TEMPLATE['documentStamp'],
  }))

function readDocument(): Document {
  const read = documentFromJson(documentText(CASES.map((one) => one.row)), TEMPLATE['grsJsonVersion'] as string)
  if (!read.ok) throw new Error(`the fixture was refused: ${JSON.stringify(read.faults).slice(0, 400)}`)
  return read.document
}

describe(`FR-012 (MUST): ${FR_012_PLAN_BY_FR_011}`, () => {
  const document = readDocument()
  // Spec: IMPS-460, IMPS-461, IMPS-474, IMPS-485, IMPS-486
  it.each(CASES)('$name', ({ row, expected }) => {
    const task = document.scheduleData.tasks?.find((one) => one.uid === row['uid'])
    expect(task === undefined ? undefined : actualToPlannedDurationPercent(workingCalendarOf(document.scheduleData), task)).toBe(expected)
  })
})

// Spec: EP-9, T-236, WY-2
const T_236 = specTable('T-236')

const s236 = (id: string, theme: '明るいテーマ' | '暗いテーマ', hue: number): string => {
  const row = T_236.rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table T-236 has no ${id}`)
  return bare(row.by[theme] ?? '').replace(/\bH\b/g, String(hue))
}

const SETTINGS = { ...SETTINGS_DEFAULTS } as unknown as DocumentSettings

const ENV: ScreenEnvironment = {
  width: SETTINGS_CONSTANTS.exportCanvasSizePx.width,
  height: 800,
  appHeaderHeight: 56,
  scrollbarThickness: 8,
  propertiesPanelWidthPx: 0,
}

const REGIONS = regionsFromScreen(ENV, SETTINGS, 0)

const ROOT: ScreenSession = {
  ...emptyScreenSession,
  screen: { ...emptyScreenSession.screen, screenLanguage: 'ja', helpLanguage: 'ja' },
}

const READINGS: ScreenViewReadings = {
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
  themeHue: 0,
  selectedTaskGroupIds: [],
  selectedResourceUids: [],
  notifications: [],
  confirmation: null,
  taskGroupBoxes: [],
  scrollExtent: { contentWidth: 0, contentHeight: 0, visibleHeight: 0 },
}

const frame = (): ScreenFrame => screenFrameFromRegions(REGIONS, SETTINGS, ROOT, READINGS)

const VIEW = {
  language: 'ja',
  appHeaderItems: { documentTitle: null, commands: [], language: 'ja' } as unknown as AppHeaderItems,
  taskGroupPanel: { pinnedTitles: [], titles: [] } as unknown as TaskGroupPanel,
  propertiesPanel: null,
  commandPalette: null,
  openModal: null,
  notifications: [],
  confirmation: null,
  tooltips: [],
}

interface DrawnRect {
  readonly width: number
  readonly height: number
  readonly fill: string
}

function rectsOf(svg: string): DrawnRect[] {
  const found: DrawnRect[] = []
  const re = /<rect x="[^"]*" y="[^"]*" width="([^"]*)" height="([^"]*)" fill="([^"]*)"/g
  let one: RegExpExecArray | null
  while ((one = re.exec(svg)) !== null) found.push({ width: Number(one[1]), height: Number(one[2]), fill: one[3] ?? '' })
  return found
}

function dividerRectsExported(themePreference: 'light' | 'dark', themeHue: number): { lines: DrawnRect[]; frame: ScreenFrame } {
  const drawn = frame()
  const scene = {
    svg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
    regions: REGIONS,
    screenView: { ...VIEW, frame: drawn } as unknown as ScreenView,
    settings: SETTINGS,
    themePreference,
    themeHue,
  } as unknown as ExportScene
  const answer = exportSvg(scene)
  if (!answer.ok) throw new Error('the fixture is far under the height cap, so a refusal is the fixture')
  const rects = rectsOf(answer.svg)
  return { lines: rects.slice(-drawn.dividers.length), frame: drawn }
}

describe(`EP-9 (MUST): ${EP_9_S_149}`, () => {
  it('the frame carries at least the task group panel divider', () => {
    expect(frame().dividers.map((one) => one.panel)).toContain('taskGroupPanel')
  })

  it.each([
    ['light', '明るいテーマ', 214],
    ['dark', '暗いテーマ', 214],
    ['light', '明るいテーマ', 30],
  ] as const)('the export draws each divider line in S-149 (%s theme, column %s, hue %d)', (theme, column, hue) => {
    const { lines, frame: drawn } = dividerRectsExported(theme, hue)
    expect(lines).toHaveLength(drawn.dividers.length)
    for (const [at, line] of lines.entries()) {
      const divider = drawn.dividers[at]
      expect(line.fill, `${divider?.panel ?? at}`).toBe(s236('S-149', column, hue))
      expect(line.fill, `${EP_9_NOT_S_165} -- ${divider?.panel ?? at}`).not.toBe(s236('S-165', column, hue))
    }
  })

  it('the export draws each divider line at the width the frame gives it', () => {
    const { lines, frame: drawn } = dividerRectsExported('light', 214)
    for (const [at, line] of lines.entries()) {
      const divider = drawn.dividers[at]
      if (divider === undefined) throw new Error('no divider for an exported line')
      const thin = Math.min(divider.line.width, divider.line.height)
      expect(Math.min(line.width, line.height)).toBeCloseTo(thin, 5)
      expect(thin).toBeGreaterThan(0)
    }
  })
})

// Spec: FR-012
// Why: the Nth weekday counting from Monday 2026-01-05, so a "40 working day" plan needs no calendar arithmetic in the cases.
const weekday = (nth: number, time = '08:00:00'): string => {
  const date = new Date(Date.UTC(2026, 0, 5))
  let counted = 1
  while (counted < nth) {
    date.setUTCDate(date.getUTCDate() + 1)
    if (date.getUTCDay() !== 0 && date.getUTCDay() !== 6) counted += 1
  }
  return `${date.toISOString().slice(0, 10)}T${time}`
}

const roundingCase = (uid: number, name: string, planDays: number, actualDays: number, expected: number): Case => ({
  name,
  row: taskRow(uid, {
    start: weekday(1),
    finish: weekday(planDays, '17:00:00'),
    actualStart: weekday(1),
    actualFinish: weekday(actualDays, '17:00:00'),
  }),
  expected,
})

// Why: FR-012 names `round`, not floor or ceil: a ratio of exactly .5 goes up, and a ratio near but off .5 goes the near way.
const ROUNDING_CASES: readonly Case[] = [
  // Why: 23 / 40 is 57.5 exactly; the float product (23 / 40) * 100 is 57.49999999999999 and once read as 57.
  roundingCase(11, '23 of 40 working days (57.5) reads 58', 40, 23, 58),
  roundingCase(12, '3 of 40 working days (7.5) reads 8', 40, 3, 8),
  roundingCase(13, '7 of 40 working days (17.5) reads 18', 40, 7, 18),
  roundingCase(14, '15 of 40 working days (37.5) reads 38', 40, 15, 38),
  // Why: floor reads the first as 66 and ceil reads the second as 34; round gives 67 and 33.
  roundingCase(15, '20 of 30 working days (66.67) reads 67', 30, 20, 67),
  roundingCase(16, '10 of 30 working days (33.33) reads 33', 30, 10, 33),
]

describe('FR-012 (MUST): the actual to planned duration percent is round(actual / plan x 100), neither floor nor ceil (DFC-682)', () => {
  const read = documentFromJson(documentText(ROUNDING_CASES.map((one) => one.row)), TEMPLATE['grsJsonVersion'] as string)
  if (!read.ok) throw new Error(`the fixture was refused: ${JSON.stringify(read.faults).slice(0, 400)}`)
  // Spec: IMPS-473
  it.each(ROUNDING_CASES)('$name', ({ row, expected }) => {
    const task = read.document.scheduleData.tasks?.find((one) => one.uid === row['uid'])
    expect(task === undefined ? undefined : actualToPlannedDurationPercent(workingCalendarOf(read.document.scheduleData), task)).toBe(expected)
  })
})
