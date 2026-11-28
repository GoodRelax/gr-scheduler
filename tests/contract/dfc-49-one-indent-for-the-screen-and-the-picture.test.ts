// DFC-49 of `docs/development-records/defects.md` -- the row that read

import { describe, expect, it } from 'vitest'

import { exportSvg, type ExportScene } from '../../src/adapter/image-exporter/image-exporter'
import { taskGroupPanelFromSchedule } from '../../src/adapter/screen-renderer/task-group-panel'
import { themeHueDegreesOf } from '../../src/adapter/svg-renderer/svg-renderer'
import type {
  TaskGroupTitle,
  TaskGroupPanel,
  ScreenView,
  ScreenViewReadings,
} from '../../src/adapter/screen-renderer/screen-renderer'
import {
  emptyScreenSession,
  type ScreenSession,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import {
  SETTINGS_CONSTANTS,
  SETTINGS_DEFAULTS,
  type DocumentSettings,
} from '../../src/entity/document-model/document-settings/document-settings'
import type { ScheduleData, TaskGroup } from '../../src/entity/document-model/schedule/schedule'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import {
  drawnSettingsOf,
  rulerHeightPxOf,
  type ScreenRect,
  type ScreenRegions,
} from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { specTable } from './spec-table'
import { taskGroupNameFont, taskGroupNameFontPx } from '../fixtures/task-group-name-font'
import {
  DEFAULT_DISPLAY_RATIO,
  DEFAULT_DISPLAY_SCALE,
  S_235,
} from '../fixtures/display-scale'


const rowOf = (table: string, id: string) => {
  const found = specTable(table).rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table} has no row ${id}`)
  return found
}

const numberIn = (cell: string, what: string): number => {
  const found = /-?\d+(?:\.\d+)?/.exec(cell.replace(/`/g, ''))
  const value = Number(found?.[0] ?? '')
  if (!Number.isFinite(value)) {
    throw new Error(`${what} states no number this file can read: ${JSON.stringify(cell)}`)
  }
  return value
}

const DEFAULT_COLUMN = String.fromCharCode(0x65e2, 0x5b9a)

const settingOf = (table: string, id: string): number =>
  numberIn(rowOf(table, id).by[DEFAULT_COLUMN] ?? '', `table ${table} row ${id}`)

const S_140 = settingOf('T-206', 'S-140')
const S_138 = settingOf('T-206', 'S-138')
const S_218 = settingOf('T-206', 'S-218')
// Why: S-73 holds the name of the theme hue (table T-202); the readings carry the angle GRS gives that name.
const THEME_HUE_NAME = (rowOf('T-202', 'S-73').by[DEFAULT_COLUMN] ?? '').replace(/[`']/g, '')
const THEME_HUE = themeHueDegreesOf({ themeHue: THEME_HUE_NAME as NonNullable<DocumentSettings['themeHue']> })


const settingsOf = (part: Record<string, unknown>): DocumentSettings =>
  ({ ...SETTINGS_DEFAULTS, ...part }) as unknown as DocumentSettings

const PANEL = settingsOf({
  displayScaleRatio: DEFAULT_DISPLAY_SCALE,
  taskGroupPanelWidthPx: 400, // Spec: S-79
  pinnedTaskGroupIds: [], // Spec: S-126
})

// Why: S-30, S-36, S-37, S-38 and S-125 are constants now; a document cannot carry them.
const keyOf = (settings: DocumentSettings, key: string): number =>
  (Object.hasOwn(SETTINGS_CONSTANTS, key) ? SETTINGS_CONSTANTS : settings)[key as never] as number

// Spec: FR-039, T-252
// Why: the beta taskGroupPanelWidthPx is screen px at display scale 1, drawn x the display scale alone with no S-236
// factor (fix-3: frame-drags.ts and screen-regions.ts drawnTaskGroupPanelWidthPx agree on it).
const drawnPanelOf = (settings: DocumentSettings): number =>
  Math.max(
    keyOf(settings, 'taskGroupPanelWidthPx') * DEFAULT_DISPLAY_SCALE,
    keyOf(settings, 'taskGroupTitleIndent') * DEFAULT_DISPLAY_RATIO * keyOf(settings, 'maxGroupDepth') +
      S_138 * S_235 +
      26 * S_235 * 4,
  )

// Spec: FR-093, FR-039
const drawnPerCharacterOf = (settings: DocumentSettings, depth: number): number =>
  taskGroupNameFontPx(depth) * keyOf(settings, 'labelCoef') * DEFAULT_DISPLAY_RATIO

// Spec: FR-029, T-252
const DRAWN_GRAB_STRIP = S_138 * S_235 + S_218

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
  iconUnderPointer: null,
  themePreference: 'light',
  themeHue: THEME_HUE,
  selectedTaskGroupIds: [],
  selectedResourceUids: [],
  notices: [],
  confirmation: null,
  taskGroupBoxes: [],
  scrollExtent: { contentWidth: 0, contentHeight: 0, visibleHeight: 0 },
}

const groupOf = (part: Record<string, unknown>): TaskGroup =>
  ({
    siblingIndex: 0,
    ...part,
  }) as unknown as TaskGroup

const scheduleOf = (groups: readonly TaskGroup[]): ScheduleData => ({
  scheduleDataTimeZone: { utcOffset: '+00:00' },
  highestIssuedUid: 0,
  project: {},
  taskGroups: groups,
})

const boxAt = (index: number): ScreenRect => ({ x: 0, y: index * 24, width: 400, height: 24 })

/** @purity pure */
const titlesOfChain = (
  depth: number,
  label: string,
  settings: DocumentSettings,
): readonly TaskGroupTitle[] => {
  const ids = Array.from({ length: depth }, (_unused, index) => `g${index + 1}`)
  const groups = ids.map((id, index) =>
    groupOf({ id, ...(index === 0 ? {} : { parentTaskGroupId: `g${index}` }), name: label, siblingIndex: index }),
  )
  const panel: TaskGroupPanel = taskGroupPanelFromSchedule(
    scheduleOf(groups),
    settings,
    emptySelection(),
    ROOT,
    { ...READINGS, taskGroupBoxes: ids.map((taskGroupId, index) => ({ taskGroupId, box: boxAt(index) })) },
  )
  return [...panel.pinnedTitles, ...panel.titles]
}

const deepestTitle = (depth: number, label: string, settings: DocumentSettings): TaskGroupTitle => {
  const found = titlesOfChain(depth, label, settings).filter((one) => one.taskGroupId === `g${depth}`)
  expect(found.length, `exactly one title for g${depth}`).toBe(1)
  return found[0] as TaskGroupTitle
}

/** @purity pure */
const keptOf = (settings: DocumentSettings, depth: number): number => {
  for (let length = 1; length <= 400; length += 1) {
    if (deepestTitle(depth, 'x'.repeat(length), settings).isLabelTruncated) return length - 1
  }
  throw new Error('no half-width name of any length was cut by this panel')
}

const DEPTHS = [1, 2, 3, 4, 5] as const


describe('DFC-49 / FR-085 -- the task group panel works the indent out once', () => {
  it.each(DEPTHS)(
    'gives a depth %i task group `indentPx` of depth x `S-37`, and no other number',
    (depth) => {
      const indent = keyOf(PANEL, 'taskGroupTitleIndent')
      expect(
        deepestTitle(depth, 'a task group', PANEL).indentPx,
        'FR-039 の 表 T-252 の DS-1: 描く字下げは S-37 に描く比を掛けた値',
      ).toBe(depth * indent * DEFAULT_DISPLAY_RATIO)
    },
  )

  it('sets each tier of a chain exactly one `S-37` further in than its parent', () => {
    const indent = keyOf(PANEL, 'taskGroupTitleIndent')
    const byDepth = [...titlesOfChain(DEPTHS.length, 'a task group', PANEL)].sort(
      (one, two) => one.depth - two.depth,
    )
    const steps = byDepth
      .slice(1)
      .map((one, index) => one.indentPx - (byDepth[index] as TaskGroupTitle).indentPx)
    expect(steps).toEqual(
      byDepth
        .slice(1)
        .map(
          (_one, index) =>
            (index + 2) * indent * DEFAULT_DISPLAY_RATIO -
            (index + 1) * indent * DEFAULT_DISPLAY_RATIO,
        ),
    )
  })

  // Spec: IMPS-1964, IMPS-1967, IMPS-1970
  it.each(DEPTHS)(
    'cuts a depth %i name at the room `indentPx`, `S-140`, `S-138` and `S-218` leave',
    (depth) => {
      const perCharacter = drawnPerCharacterOf(PANEL, depth)
      const room =
        drawnPanelOf(PANEL) -
        deepestTitle(depth, 'a task group', PANEL).indentPx -
        S_140 -
        DRAWN_GRAB_STRIP
      expect(
        keptOf(PANEL, depth),
        'FR-085: 描いたパネルの幅から、描いた字下げと S-140 と S-138 x S-235 と S-218 を引いた残り',
      ).toBe(Math.floor(room / perCharacter))
    },
  )
})


const nestedFrom = (flat: Readonly<Record<string, unknown>>): Record<string, unknown> => {
  const built: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(flat)) {
    const dot = key.indexOf('.')
    if (dot < 0) {
      built[key] = value
      continue
    }
    const head = key.slice(0, dot)
    const existing = built[head]
    const group = (typeof existing === 'object' && existing !== null ? existing : {}) as Record<
      string,
      unknown
    >
    group[key.slice(dot + 1)] = value
    built[head] = group
  }
  return built
}

const EXPORT_SETTINGS = nestedFrom(SETTINGS_DEFAULTS) as unknown as DocumentSettings

// Why: the panel width has a default (S-79), so the defaults always hold it.
const EXPORT_PANEL_WIDTH: number = ((): number => {
  const width = EXPORT_SETTINGS['taskGroupPanelWidthPx']
  if (width === undefined) throw new Error('premise: the defaults hold no taskGroupPanelWidthPx (S-79)')
  return width
})()

// Why: the ruler height is worked out from the font size preset (FR-039); the document no longer carries it.
const EXPORT_RULER_HEIGHT = rulerHeightPxOf(drawnSettingsOf(EXPORT_SETTINGS))

const EXPORT_SCREEN = { width: 1000, height: 800, appHeaderHeight: 56 } as const

const EXPORT_REGIONS: ScreenRegions = (() => {
  const canvasHeight = EXPORT_SCREEN.height - EXPORT_SCREEN.appHeaderHeight
  const taskGroupAreaWidth =
    EXPORT_SCREEN.width - SETTINGS_CONSTANTS.canvasPadding - EXPORT_PANEL_WIDTH
  return {
    appHeader: { x: 0, y: 0, width: EXPORT_SCREEN.width, height: EXPORT_SCREEN.appHeaderHeight },
    scheduleCanvas: {
      x: 0,
      y: EXPORT_SCREEN.appHeaderHeight,
      width: EXPORT_SCREEN.width,
      height: canvasHeight,
    },
    taskGroupPanel: {
      x: 0,
      y: EXPORT_SCREEN.appHeaderHeight,
      width: EXPORT_PANEL_WIDTH,
      height: canvasHeight,
    },
    timeRuler: {
      x: EXPORT_PANEL_WIDTH,
      y: EXPORT_SCREEN.appHeaderHeight,
      width: taskGroupAreaWidth,
      height: EXPORT_RULER_HEIGHT,
    },
    propertiesPanel: {
      x: EXPORT_SCREEN.width,
      y: EXPORT_SCREEN.appHeaderHeight,
      width: 0,
      height: canvasHeight,
    },
    taskGroupArea: {
      x: EXPORT_PANEL_WIDTH,
      y: EXPORT_SCREEN.appHeaderHeight + EXPORT_RULER_HEIGHT,
      width: taskGroupAreaWidth,
      height: canvasHeight - EXPORT_RULER_HEIGHT - SETTINGS_CONSTANTS.canvasPadding,
    },
  }
})()

const PICTURE_TASK_GROUP_NAME = 'a row that reaches the picture'

const sceneIndentedBy = (indentPx: number): ExportScene => {
  const view: ScreenView = {
    language: 'ja',
    frame: { isFullScreen: false, dividers: [], scrollbars: [] },
    appHeaderItems: {
      documentTitle: 'a document on its way to a picture',
      openedFileName: null,
      fileSavedAt: null,
      fileSavedByteLength: null,
      fileNeverSavedText: '',
      commands: [],
      language: 'ja',
    },
    taskGroupPanel: {
      pinnedTitles: [],
      titles: [
        {
          taskGroupId: 'g1',
          depth: 1,
          ...taskGroupNameFont(1),
          indentPx,
          box: {
            x: 0,
            y: 120,
            width: EXPORT_PANEL_WIDTH,
            height: 60,
          },
          label: PICTURE_TASK_GROUP_NAME,
          wholeLabel: PICTURE_TASK_GROUP_NAME,
          isLabelTruncated: false,
          expander: { canOpen: true, canClose: true, canCloseBelow: false },
          isPinned: false,
          isSelected: false,
        },
      ],
    },
    propertiesPanel: null,
    commandPalette: null,
    openModal: null,
    notices: [],
    confirmation: null,
    tooltips: [],
  }
  return {
    svg: '<svg xmlns="http://www.w3.org/2000/svg" data-from="svg-renderer"><circle cx="7" cy="11" r="3"/></svg>',
    regions: EXPORT_REGIONS,
    screenView: view,
    settings: EXPORT_SETTINGS,
    themePreference: 'light',
    themeHue: THEME_HUE,
  }
}

/** @purity pure */
const nameDrawnAt = (svg: string): number => {
  const found = new RegExp(`<text([^<>]*)>${PICTURE_TASK_GROUP_NAME}</text>`).exec(svg)
  if (found === null) {
    throw new Error('the picture drew no element carrying the task group name this scene handed it')
  }
  const x = Number.parseFloat(/\bx="([^"]*)"/.exec(found[1] ?? '')?.[1] ?? 'NaN')
  if (!Number.isFinite(x)) throw new Error('the task group name the picture drew states no x')
  return x
}

const pictureOf = (scene: ExportScene): string => {
  const answer = exportSvg(scene)
  if (!answer.ok) {
    throw new Error('exportSvg refused a picture this fixture is nowhere near the ceiling of')
  }
  return answer.svg
}

describe('DFC-49 -- the picture sets a task group in by the `indentPx` it was handed', () => {
  const PICTURE_SCALE = SETTINGS_CONSTANTS.exportCanvas.width / EXPORT_SCREEN.width

  it.each([8, 40])('moves the drawn name by the `indentPx` it is given (+%i)', (extra) => {
    const base = nameDrawnAt(pictureOf(sceneIndentedBy(0)))
    expect(nameDrawnAt(pictureOf(sceneIndentedBy(extra))) - base).toBeCloseTo(extra * PICTURE_SCALE)
  })
})
