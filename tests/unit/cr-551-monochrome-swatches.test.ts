// File: cr-551-monochrome-swatches.test: Unit tests: with monochrome on (S-74), the color field paints its swatches as the drawing paints them (E-48).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import type { ScreenPart, ScreenSurface, ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import { frameLoop, type FrameLoop } from '../../src/framework/single-html-shell/frame-loop'
import { bare, specTable, unbroken } from '../contract/spec-table'
import {
  byRole,
  selfAndDescendants,
  styleMap,
  surfaceOf,
  wire,
  type FakeElement,
  type Stage,
} from '../fixtures/fake-browser'
import { pointerOf, taskGroupDocument, taskOf, SCREEN } from './cr-541-stage'
import { shownAsSvg } from '../beneath-picture-svg'

const SPEC = join(process.cwd(), 'docs', 'spec')
const REQUIREMENTS = unbroken(readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8'))
const WORDS = JSON.parse(readRepoFile(join(SPEC, '_source', 'display-words.json'), 'utf8')) as {
  colorNames: { spelling: string; text: { ja: string } }[]
}

const verticalIn = (table: string, id: string) => {
  const found = specTable(table).rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table} has no row ${id}`)
  return found
}

const CV_9_MONO =
  '`FR-041` のモノクロ（`_assets/tbl-settings.md` の 表 T-203 の `S-74`）が入っている間、`GRS` は、名の見本と、テーマに戻す入口・カスタムカラーの入口の見本を、モノクロでないときに塗る色を `CV-7` で無彩色にした値で塗ること（透明の入口の市松を除く）。'
const CV_9_KEPT = '（透明の入口の市松を除く）'
const CV_7 = '`FR-041` のモノクロの間、`GRS` は、`CV-6` で決まった値を無彩色にして描くこと。'

// Spec: S-74
const MONO_KEY = bare(verticalIn('T-203', 'S-74').by['キー'] ?? '')
// Spec: T-294
const TRANSPARENT = bare(verticalIn('T-294', 'S-324').cells[1] ?? '')
const NAMED = specTable('T-294').rows.map((row) => bare(row.cells[1] ?? '')).filter((one) => one !== TRANSPARENT)
const RED = bare(verticalIn('T-294', 'S-318').cells[1] ?? '')
const colorWord = (spelling: string): string => WORDS.colorNames.find((one) => one.spelling === spelling)?.text.ja ?? ''
// Spec: T-016
// Why: the Task line and fill colors are two rows, found by the column each edits.
const taskRowOf = (column: string): string =>
  specTable('T-016').rows.find(
    (row) => bare(row.by['対象'] ?? '') === 'Task' && (row.by['列（`GRS JSON`）'] ?? '').includes(`\`${column}\``),
  )?.id ?? ''
const LINE_ROW = taskRowOf('grs.style.stroke.color')
const FILL_ROW = taskRowOf('grs.style.fill.color')
const PROPERTIES_PANEL = bare(verticalIn('T-103', 'U-25').by['確定名（英）'] ?? '')

const GLOBAL = globalThis as unknown as Record<string, unknown>
const realRaf = GLOBAL['requestAnimationFrame']
afterEach(() => {
  if (realRaf === undefined) delete GLOBAL['requestAnimationFrame']
  else GLOBAL['requestAnimationFrame'] = realRaf
})

type Side = 'light' | 'dark'

interface Bench {
  readonly loop: FrameLoop
  readonly built: Stage
  doubleClick(x: number, y: number): void
  press(part: string, entry: string): void
  view(): ScreenView
  svg(): string
}

function bench(document: Record<string, unknown>, side: Side): Bench {
  const waiting: ((time: number) => void)[] = []
  GLOBAL['requestAnimationFrame'] = (callback: (time: number) => void): number => waiting.push(callback)
  const drain = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) for (const run of waiting.splice(0)) run(turn)
  }
  const built = wire({ preference: side, hue: 214 }, { 'App Header': SCREEN.appHeaderHeight })
  const drawn = surfaceOf(built)
  const views: ScreenView[] = []
  const svgs: string[] = []
  let aimed: ScreenPart | null = null
  const surface = {
    showScreenView: (view: ScreenView) => {
      views.push(view)
      drawn.showScreenView(view)
    },
    readFieldCommit: () => drawn.readFieldCommit(),
    readFieldEditPhaseChanges: () => (drawn as unknown as { readFieldEditPhaseChanges?: () => unknown[] }).readFieldEditPhaseChanges?.() ?? [],
    readScreenPartAt: () => aimed,
  } as unknown as ScreenSurface
  // Why: S-72 is a screen value, so the side is the one the browser hands the start.
  const loop = frameLoop({ showBeneathPicture: shownAsSvg((svg: string) => svgs.push(svg)) } as never, document as never, SCREEN, {
    surface,
    language: 'ja',
    themePreference: side,
  })
  drain()
  const send = (input: Parameters<FrameLoop['receiveInput']>[0]): void => {
    loop.receiveInput(input)
    drain()
  }
  return {
    loop,
    built,
    doubleClick: (x, y) => {
      send(pointerOf('down', x, y))
      send(pointerOf('up', x, y))
      send({ ...pointerOf('down', x, y), clickCount: 2 } as never)
      send({ ...pointerOf('up', x, y), clickCount: 2 } as never)
    },
    press: (part, entry) => {
      aimed = { part, entry, format: null, taskGroupId: null, resourceUid: null, dividerPanel: null, notificationDismissKey: null } as unknown as ScreenPart
      send(pointerOf('down', 80, 120))
      send(pointerOf('up', 80, 120))
      aimed = null
    },
    view: () => views[views.length - 1] as ScreenView,
    svg: () => svgs[svgs.length - 1] ?? '',
  }
}

// Why: one task per palette name, each drawn in that name for its fill and its line, so the drawing itself
// says what each name is painted as; task 1 carries the color the field shows.
const PALETTE_NAME_OF: Readonly<Record<string, string>> = { dimgray: 'dimGray', lightgray: 'lightGray' }

/** @purity pure */
function paletteStyleOf(name: string): Record<string, unknown> {
  const color = { type: 'palette', name: PALETTE_NAME_OF[name] ?? name }
  return { taskShape: 'rectangle', fill: { color, opacityPercent: 100 }, stroke: { color, opacityPercent: 100, widthPx: 1 } }
}

// Why: `first` replaces parts of task 1's style; a part given as undefined is left out (no fill, or no line).
function documentOf(mono: boolean, first: Record<string, unknown> = {}) {
  const rows = NAMED.map((_name, index) => ({ id: `g${index + 1}`, parentId: null }))
  const document = taskGroupDocument(rows, { [MONO_KEY]: mono })
  document.documentSettings.scheduleCanvasElements = {
    ...document.documentSettings.scheduleCanvasElements,
    isProgressStatusMarkVisible: false,
  }
  document.scheduleData.tasks = NAMED.map((name, index) => {
    const style = Object.fromEntries(
      Object.entries({ ...paletteStyleOf(name), ...(index === 0 ? first : {}) }).filter(([, value]) => value !== undefined),
    )
    return taskOf(index + 1, {
      name: `T${index + 1}`,
      start: '2026-04-06T08:00:00',
      finish: '2026-04-30T17:00:00',
      grs: { style, taskGroupId: `g${index + 1}` },
    })
  })
  return document
}

function panelOnTask(document: Record<string, unknown>, side: Side): Bench {
  const built = bench(document, side)
  const placement = built.loop.current()?.layout.placements.find((one) => one.taskUid === 1)
  if (placement === undefined) throw new Error('the task is not drawn')
  built.doubleClick(placement.x + placement.width / 2, placement.y + placement.height / 2)
  if (built.view().propertiesPanel === null) throw new Error('MK-13 did not put the property panel up')
  return built
}

// Why: colors are compared as numbers, whatever notation each side writes them in.
function rgbOf(written: string): readonly [number, number, number] | null {
  const text = written.trim().toLowerCase()
  const hex = /^#([0-9a-f]{6})$/.exec(text)
  if (hex !== null) {
    const value = parseInt(hex[1] as string, 16)
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
  }
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(text)
  if (rgb !== null) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])]
  const hsl = /^hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%/.exec(text)
  if (hsl !== null) {
    const h = Number(hsl[1]) / 360
    const s = Number(hsl[2]) / 100
    const l = Number(hsl[3]) / 100
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s
    const p = 2 * l - q
    const channel = (t0: number): number => {
      const t = t0 < 0 ? t0 + 1 : t0 > 1 ? t0 - 1 : t0
      if (t < 1 / 6) return p + (q - p) * 6 * t
      if (t < 1 / 2) return q
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
      return p
    }
    return [channel(h + 1 / 3) * 255, channel(h) * 255, channel(h - 1 / 3) * 255]
  }
  return null
}

const sameColor = (a: string, b: string): boolean => {
  const x = rgbOf(a)
  const y = rgbOf(b)
  return x !== null && y !== null && x.every((one, index) => Math.abs(one - (y[index] as number)) <= 1.5)
}

// Spec: CV-6
function drawnPaint(built: Bench, uid: number, name: 'fill' | 'stroke'): string {
  const plan = new RegExp(`<[a-z]+\\b[^>]*data-figure="task-${uid}-plan"[^>]*>`).exec(built.svg())?.[0] ?? ''
  return new RegExp(`\\b${name}="([^"]+)"`).exec(plan)?.[1] ?? ''
}

const panelNodes = (built: Bench, row: string): FakeElement[] => {
  const panel = byRole(built.built.root(), PROPERTIES_PANEL)[0]
  if (panel === undefined) return []
  return [...new Set(selfAndDescendants(panel).filter((one) => one.getAttribute('data-field-row') === row).flatMap((one) => selfAndDescendants(one)))]
}
// Spec: T-016, CV-9
const palettes = (built: Bench, row: string): FakeElement[] =>
  panelNodes(built, row).filter((one) => /grid/.test(styleMap(one).get('display') ?? ''))
const groundOf = (node: FakeElement): string => styleMap(node).get('background-color') ?? styleMap(node).get('background') ?? ''
// Spec: CV-9
const cellOf = (built: Bench, row: string, attribute: string, value: string | null = null): FakeElement => {
  const found = (palettes(built, row)[0]?.children ?? []).find((one) =>
    value === null ? one.getAttribute(attribute) !== null : one.getAttribute(attribute) === value,
  )
  if (found === undefined) throw new Error(`the ${row} palette draws no cell ${attribute}`)
  return found
}

function namesPaintedAsDrawn(built: Bench): string[] {
  const [line] = palettes(built, LINE_ROW)
  const [fill] = palettes(built, FILL_ROW)
  if (line === undefined || fill === undefined) throw new Error('the line and fill color fields lay out no palette each')
  const wrong: string[] = []
  NAMED.forEach((name, index) => {
    for (const [grid, paint] of [
      [line, 'stroke'],
      [fill, 'fill'],
    ] as const) {
      const swatch = grid.children.find((one) => one.getAttribute('data-color-choice') === (PALETTE_NAME_OF[name] ?? name))
      const drawn = drawnPaint(built, index + 1, paint)
      if (swatch === undefined || !sameColor(groundOf(swatch), drawn)) {
        wrong.push(`${paint} ${name}: swatch ${swatch === undefined ? '(none)' : groundOf(swatch)} vs drawn ${drawn}`)
      }
    }
  })
  return wrong
}

const isGray = (written: string): boolean => {
  const rgb = rgbOf(written)
  return rgb !== null && Math.max(...rgb) - Math.min(...rgb) <= 1.5
}

describe('CV-9 E-48 -- the color field in monochrome', () => {
  it('CV-9 / CV-7 still say: 名の見本と、テーマに戻す入口・カスタムカラーの入口の見本を、CV-7 で無彩色にした値で塗る / 透明の市松はそのまま', () => {
    expect(REQUIREMENTS).toContain(CV_9_MONO)
    expect(REQUIREMENTS).toContain(CV_9_KEPT)
    expect(REQUIREMENTS).toContain(CV_7)
    expect(MONO_KEY).toBe('isThemeMonochrome')
  })

  it('CV-9 / CV-7: with S-74 on, every name swatch is painted as the drawing paints that name in monochrome', () => {
    // Spec: CV-9, CV-7, S-74
    const built = panelOnTask(documentOf(true), 'light')
    expect(isGray(drawnPaint(built, NAMED.indexOf(RED) + 1, 'fill')), 'premise: the drawing is monochrome').toBe(true)
    expect(namesPaintedAsDrawn(built)).toEqual([])
  })

  for (const side of ['light', 'dark'] as const) {
    it(`CV-9 / CV-7: with S-74 on, the theme entrance of an unset fill is the drawing's monochrome value (${side})`, () => {
      // Spec: CV-9, CV-7, S-74
      const built = panelOnTask(documentOf(true, { fill: { color: { type: 'theme' }, opacityPercent: 100 } }), side)
      const theme = groundOf(cellOf(built, FILL_ROW, 'data-color-theme-entry'))
      expect(isGray(theme), theme).toBe(true)
      expect(sameColor(theme, drawnPaint(built, 1, 'fill')), `${theme} vs ${drawnPaint(built, 1, 'fill')}`).toBe(true)
    })
  }

  it('CV-9 / CV-7: with S-74 on, a name swatch keeps its word as its tooltip', () => {
    const built = panelOnTask(documentOf(true), 'light')
    const name = NAMED[0] as string
    expect(cellOf(built, FILL_ROW, 'data-color-choice', name).getAttribute('title')).toBe(colorWord(name))
  })

  it('CV-9: with S-74 on, a custom color keeps its uppercase hex in the custom entrance tooltip while its swatch turns gray', () => {
    // Spec: CV-9, CV-7
    const built = panelOnTask(documentOf(true, { fill: { color: { type: 'custom', light: { hexColor: '#c0504d' } }, opacityPercent: 100 } }), 'light')
    const custom = cellOf(built, FILL_ROW, 'data-color-custom-entry')
    expect(custom.getAttribute('title') ?? '').toContain('#C0504D')
    expect(isGray(groundOf(custom)), groundOf(custom)).toBe(true)
    expect(sameColor(groundOf(custom), drawnPaint(built, 1, 'fill'))).toBe(true)
  })

  it('CV-9: turning S-74 off (IC-100) restores the colors the drawing paints', () => {
    // Spec: CV-9, S-74, IC-100
    const built = panelOnTask(documentOf(true), 'light')
    built.press('App Header', 'IC-100')
    expect(built.loop.document().documentSettings?.[MONO_KEY as 'isThemeMonochrome'], 'premise: IC-100 turned S-74 off').toBe(false)
    expect(isGray(drawnPaint(built, NAMED.indexOf(RED) + 1, 'fill')), 'premise: the drawing is in color').toBe(false)
    expect(namesPaintedAsDrawn(built)).toEqual([])
  })

  it(`CV-9: ${CV_9_KEPT} -- the transparent entrance is the same checkerboard with S-74 on as off`, () => {
    // Spec: CV-9
    const style = (mono: boolean): string[] => {
      const built = panelOnTask(documentOf(mono, { stroke: undefined }), 'light')
      return [LINE_ROW, FILL_ROW].map((row) => styleMap(cellOf(built, row, 'data-color-choice', TRANSPARENT)).get('background') ?? '')
    }
    const off = style(false)
    expect(off.every((one) => /gradient\(/.test(one)), 'premise: the transparent entrance shows a checkerboard').toBe(true)
    expect(style(true)).toEqual(off)
  })
})
