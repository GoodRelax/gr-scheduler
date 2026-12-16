// Guard cases for CR-903: the Command Palette band and the Task Group Buttons grid height follow their boxes (IMPS-2085, IMPS-2086, IMPS-2055).

import { afterEach, describe, expect, it, vi } from 'vitest'

import type {
  CommandPalette,
  PaletteGroup,
  ScreenView,
  TaskGroupTitle,
} from '../../src/adapter/screen-renderer/screen-renderer'
import { SETTINGS_CONSTANTS } from '../../src/entity/document-model/document-settings/document-settings'
import { domScreenSurface, type ScreenTheme } from '../../src/framework/dom-screen-surface/dom-screen-surface'
import { paletteBandWatch } from '../../src/framework/dom-screen-surface/window-frame-drawing'
import { taskGroupControlsHeightWatch } from '../../src/framework/dom-screen-surface/task-group-panel-drawing'
import { stage, surfaceOf, wiringOf, type FakeElement, type Stage } from '../fixtures/fake-browser'
import { stubResizeObserver, type FakeResizeObservers } from '../fixtures/fake-resize-observer'
import { taskGroupNameFont } from '../fixtures/task-group-name-font'

const THEME: ScreenTheme = { preference: 'light', hue: 0 }
const GRID_PX = 24
const TALLER_GRID_PX = 31
const GRIP_ICON = 'IC-53'
const GRID_MARKS = ['data-row-folding-grid', 'data-task-group-control-pair']

const EMPTY_VIEW = {
  language: 'ja',
  frame: { isFullScreen: false, taskGroupPanel: { x: 0, y: 0, width: 0, height: 0 }, dividers: [], scrollbars: [] },
  appHeaderItems: { documentTitle: null, openedFileName: null, fileSavedAt: null, fileSavedByteLength: null, fileNeverSavedText: '', commands: [], language: 'ja' },
  taskGroupPanel: { pinnedTitles: [], titles: [] },
  propertiesPanel: null,
  commandPalette: null,
  openModal: null,
  notices: [],
  confirmation: null,
  tooltips: [],
} as unknown as ScreenView

const taskGroupTitle = (taskGroupId: string): TaskGroupTitle => ({
  taskGroupId,
  depth: 1,
  ...taskGroupNameFont(1),
  indentPx: SETTINGS_CONSTANTS['taskGroupTitleIndent'] as number,
  box: { x: 0, y: 40, width: 170, height: 29 },
  label: taskGroupId,
  wholeLabel: taskGroupId,
  isLabelTruncated: false,
  expander: { canOpen: true, canClose: true, canCloseBelow: true },
  isPinned: false,
  isSelected: false,
})

const PALETTE = {
  at: { x: 400, y: 300 },
  grabBandHeight: 12,
  minimize: { icon: 'IC-75', label: 'IC-75', isEnabled: true, isPressed: false, isArmed: false, isChosen: false },
  isMinimized: false,
  groups: [{ name: 'PaletteGroupWordHere', commands: [] } as unknown as PaletteGroup],
  armedText: 'ArmedWordHere',
} as unknown as CommandPalette

const withTaskGroups = (...ids: string[]): ScreenView => ({
  ...EMPTY_VIEW,
  taskGroupPanel: { pinnedTitles: [], titles: ids.map(taskGroupTitle) },
})

interface Wired {
  readonly built: Stage
  readonly gridHeights: number[]
  readonly bands: { readonly width: number; readonly height: number }[]
}

function wired(): Wired {
  const built = stage({ 'App Header': 37 })
  const gridHeights: number[] = []
  const bands: { readonly width: number; readonly height: number }[] = []
  built.surface = domScreenSurface({
    ...wiringOf(built, THEME),
    onTaskGroupControlsHeightMeasured: (heightPx) => gridHeights.push(heightPx),
    onCommandPaletteBandMeasured: (bandPx) => bands.push(bandPx),
  })
  return { built, gridHeights, bands }
}

const gridsOf = (built: Stage): FakeElement[] =>
  built.world.created.filter((one) => GRID_MARKS.some((mark) => one.getAttribute(mark) !== null))

const watchedNow = (observers: FakeResizeObservers, elements: readonly FakeElement[]): FakeElement[] =>
  elements.filter((one) => observers.watching().includes(one))

// Why: a box that answers a chosen rectangle, so the band is the corner-to-grip gap the unit computes.
function boxAt(left: number, top: number, right: number, bottom: number): HTMLElement {
  return { getBoundingClientRect: () => ({ left, top, right, bottom, x: left, y: top, width: right - left, height: bottom - top }) } as unknown as HTMLElement
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('CR-903 / IMPS-2086 -- the grid height follows the grid boxes', () => {
  // Spec: IMPS-2086, UF-105
  it('watches the border box of every grid drawn, and lets go of the grids taken off', () => {
    const observers = stubResizeObserver()
    const { built } = wired()
    surfaceOf(built).showScreenView(withTaskGroups('TaskGroupAlpha', 'TaskGroupBeta'))
    const first = watchedNow(observers, gridsOf(built))
    expect(first.length).toBeGreaterThan(0)
    expect(observers.watched.filter((one) => first.includes(one.target as FakeElement)).every((one) => one.box === 'border-box')).toBe(true)
    surfaceOf(built).showScreenView(EMPTY_VIEW)
    expect(watchedNow(observers, first)).toEqual([])
  })

  // Spec: IMPS-2086, NC-10, FT-3, SCN-138
  it('SCN-138: a grid box that grows without a redraw settles the grid height at the tallest box', () => {
    const observers = stubResizeObserver()
    const { built, gridHeights } = wired()
    surfaceOf(built).showScreenView(withTaskGroups('TaskGroupAlpha', 'TaskGroupBeta'))
    const grids = watchedNow(observers, gridsOf(built))
    for (const grid of grids) observers.notify(grid, GRID_PX)
    expect(gridHeights).toEqual([GRID_PX])
    observers.notify(grids[grids.length - 1], TALLER_GRID_PX)
    expect(gridHeights).toEqual([GRID_PX, TALLER_GRID_PX])
    // Step: the tall box shrinks back, so the tallest box is the old height again
    observers.notify(grids[grids.length - 1], GRID_PX)
    expect(gridHeights).toEqual([GRID_PX, TALLER_GRID_PX, GRID_PX])
  })

  // Spec: IMPS-2086, IMPS-2055, SCN-138
  it('SCN-138: draws after a lull read no grid box, and a notice of the same height raises nothing', () => {
    const observers = stubResizeObserver()
    const { built, gridHeights } = wired()
    surfaceOf(built).showScreenView(withTaskGroups('TaskGroupAlpha'))
    for (const grid of watchedNow(observers, gridsOf(built))) observers.notify(grid, GRID_PX)
    built.world.measured.length = 0
    built.clockMs += 60_000
    surfaceOf(built).showScreenView(withTaskGroups('TaskGroupAlpha', 'TaskGroupBeta'))
    built.clockMs += 60_000
    surfaceOf(built).showScreenView(withTaskGroups('TaskGroupAlpha'))
    expect(built.world.measured.filter((one) => gridsOf(built).includes(one))).toEqual([])
    for (const grid of watchedNow(observers, gridsOf(built))) observers.notify(grid, GRID_PX)
    expect(gridHeights).toEqual([GRID_PX])
  })

  // Spec: IMPS-2086, NC-10
  it('keeps the height held before while no grid is drawn', () => {
    const observers = stubResizeObserver()
    const heard: number[] = []
    const tree = stage().host.createElement('div') as unknown as FakeElement
    const rewatch = taskGroupControlsHeightWatch(tree as unknown as HTMLElement, { onTaskGroupControlsHeightMeasured: (px) => heard.push(px) })
    const grid = stage().host.createElement('div') as unknown as FakeElement
    grid.setAttribute('data-row-folding-grid', 'true')
    tree.appendChild(grid)
    rewatch()
    observers.notify(grid, GRID_PX)
    tree.removeChild(grid)
    rewatch()
    expect(observers.watching()).toEqual([])
    expect(heard).toEqual([GRID_PX])
  })
})

describe('CR-903 / IMPS-2085 -- the Command Palette band follows the palette and grip boxes', () => {
  // Spec: IMPS-2085, UF-71
  it('watches the drawn palette and its grip, and lets go of both when the palette is taken off', () => {
    const observers = stubResizeObserver()
    const { built, bands } = wired()
    surfaceOf(built).showScreenView({ ...EMPTY_VIEW, commandPalette: PALETTE })
    const grip = built.world.created.find((one) => one.getAttribute('data-icon') === GRIP_ICON)
    expect(grip).toBeDefined()
    const palette = built.world.created.find((one) => one.getAttribute('data-role') === 'Command Palette')
    const watchedPaletteBoxes = (): unknown[] => observers.watching().filter((one) => one === grip || one === palette)
    expect(watchedPaletteBoxes()).toHaveLength(2)
    surfaceOf(built).showScreenView(EMPTY_VIEW)
    expect(watchedPaletteBoxes()).toEqual([])
    expect(bands).toEqual([])
  })

  // Spec: IMPS-2085, IMPS-2055, NC-11, FT-3, SCN-137
  it('SCN-137: a notice reads the corner and the grip end at the next paint, then tells a changed band once', () => {
    const observers = stubResizeObserver()
    const paints: (() => void)[] = []
    vi.stubGlobal('requestAnimationFrame', (callback: () => void) => paints.push(callback))
    const bands: { readonly width: number; readonly height: number }[] = []
    const rewatch = paletteBandWatch((bandPx) => bands.push(bandPx))
    const palette = boxAt(400, 300, 590, 469)
    const grip = boxAt(400, 300, 589.75, 469)
    rewatch(palette, grip)
    observers.notify(palette, 169)
    observers.notify(grip, 12)
    expect(bands).toEqual([])
    expect(paints).toHaveLength(1)
    paints.shift()?.()
    expect(bands).toEqual([{ width: 189.75, height: 169 }])
    // Step: the same sizes come again: nothing is told
    observers.notify(palette, 169)
    paints.shift()?.()
    expect(bands).toHaveLength(1)
  })

  // Spec: IMPS-2085, NC-11
  it('a palette taken off tells a 0 x 0 band, so the regions are rebuilt without it', () => {
    const observers = stubResizeObserver()
    const bands: { readonly width: number; readonly height: number }[] = []
    const rewatch = paletteBandWatch((bandPx) => bands.push(bandPx))
    const palette = boxAt(0, 0, 211.75, 179)
    rewatch(palette, boxAt(0, 0, 211.75, 179))
    observers.notify(palette, 179)
    rewatch(null, null)
    expect(bands).toEqual([{ width: 211.75, height: 179 }, { width: 0, height: 0 }])
  })
})

describe('CR-903 / IMPS-2055 -- nothing is read in the pass that draws', () => {
  // Spec: IMPS-2055, IMPS-2085, IMPS-2086, SCN-139
  it('SCN-139: drawing the Task Group Title Tree and the Command Palette reads neither the grids nor the palette', () => {
    stubResizeObserver()
    const { built, gridHeights, bands } = wired()
    built.world.measured.length = 0
    surfaceOf(built).showScreenView({ ...withTaskGroups('TaskGroupAlpha', 'TaskGroupBeta'), commandPalette: PALETTE })
    surfaceOf(built).showScreenView({ ...withTaskGroups('TaskGroupAlpha'), commandPalette: { ...PALETTE, at: { x: 420, y: 310 } } })
    expect(built.world.measured).toEqual([])
    expect(gridHeights).toEqual([])
    expect(bands).toEqual([])
  })
})
