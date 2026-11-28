// CR-606 spec-only cases: TaskVisual.strokeWidthPx (AT-104, CL-2) is an integer 1..10 or null, drawn on

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/document-codec'
import { svgFromSchedule, themeHueDegreesOf } from '../../src/adapter/svg-renderer/svg-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import {
  SETTINGS_CONSTANTS,
  SETTINGS_DEFAULTS,
  type DocumentSettings,
} from '../../src/entity/document-model/document-settings/document-settings'
import type { ScheduleData as Schedule } from '../../src/entity/document-model/schedule/schedule'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { grabSizesOf, itemAtPointer } from '../../src/entity/layout-engine/item-hit-area/item-hit-area'
import { geometryFromLayout } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { layoutFromSchedule, taskPlacement } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
// Why: outlineWidthOf is not on the ScheduleLayout entry (T-064 does not publish it, check 26b).
import { outlineWidthOf } from '../../src/entity/layout-engine/schedule-layout/shape-cross-sections'
import {
  drawnSettingsOf,
  regionsFromScreen,
} from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { editDocument, type DocumentCommand, type EditResult } from '../../src/use-case/edit-document/edit-document'
import type { SettingsLimits } from '../../src/use-case/edit-document/edit-document-settings'
import { SCREEN, day, scheduleOf, stored, taskOf as sceneTaskOf } from '../unit/cr-430-cross-section-scene'
import { DESIGN, REQUIREMENTS, documentOf, highlightBoxOf, taskOf, visualOf } from './cr-606-stage'
import { bare, specTable, unbroken } from './spec-table'

// Spec: CL-2, AT-104, VG-5, BL-3
const CL_2_RANGE_AT_AT_104 = '受ける下限と上限は列の定義（`AT-104`）に書く。'
const CL_2_NULL_IS_S_39 = '線の太さが `null` のとき、`GRS` は、`_assets/tbl-settings.md` の 表 T-201 の `S-39` の太さで線を描くこと。'
// Why: the spec already holds the beta AT-104 (spec-rows-map :518); the case quotes its current words.
const AT_104_WIDTH = '太さ。横と縦のズームは、この太さを変えない'
const VG_5_OUTER_EDGE =
  '枠線（その形の枠線の太さの列 `AT-104` の値、`null` のときは `S-39` に、描く比を掛けた太さ）は形の端を中心に引くので、その半分が形の外へ出る。'
const BL_3_KEEPS_S_39 =
  '`GRS` は、輪郭の線の色を `_assets/tbl-settings.md` の 表 T-236 の `S-443`、太さを `_assets/tbl-settings.md` の 表 T-201 の `S-39`（枠線の太さを指定していない予定の輪郭と同じ太さ —— 今の予定の `AT-104` は継がない）、破線の刻みを `_assets/tbl-settings.md` の 表 T-206 の `S-444` とすること。'
// Spec: FR-019, HB-12, IV-9
const FR_019_NO_LINE = '`GRS` は、ハイライトボックスの枠の線にも、タスクと同じく透明（線なし）を選ばせること。'
// Spec: IMPS-848
const FR_019_NOT_BOTH = '`GRS` は、塗りと枠の線を同時に透明にすることを許さないこと。'
const FR_019_NULL_FILL =
  '塗りの色の列が `null` のとき、`GRS` は、テーマの色（`_assets/tbl-settings.md` の 表 T-236 の `S-155`）で塗ること。'
const FR_019_NULL_DEFAULTS = '線の太さと透過率の列が `null` のとき、`GRS` は、表 T-217 の同じ列の既定で描くこと。'
const FR_019_PLACED_UNFILLED =
  'ハイライトボックスを置くとき（表 T-108 の `CM-52`）、`GRS` は、塗りの色の列に 表 T-217 の `S-370`（透明）をコピーすること。'
const HB_12_SAME_BAND = '枠の線が透明（線なし）でも、`GRS` は、掴み代を同じ所に同じ幅で置くこと。'
const IV_9_BOTH_ENTITIES = '`TaskVisual` と `HighlightBox` のそれぞれで、`fillColor` と `strokeColor` が同時に透明でないこと'

const SPEC = join(process.cwd(), 'docs', 'spec')
const ERD_DETAIL = unbroken(readRepoFile(join(SPEC, '_assets', 'fig-erd-detail.md'), 'utf8').replace(/\r\n/g, '\n'))
const cellText = (table: string, id: string): string =>
  unbroken((specTable(table).rows.find((one) => one.id === id)?.cells ?? []).join(' '))

describe('CR-606 premise -- the clauses these cases quote still stand', () => {
  it.each([
    ['CL-2 range', 'T-017', 'CL-2', CL_2_RANGE_AT_AT_104],
    ['CL-2 null', 'T-017', 'CL-2', CL_2_NULL_IS_S_39],
    ['VG-5 outer edge', 'T-259', 'VG-5', VG_5_OUTER_EDGE],
    ['BL-3 keeps S-39', 'T-339', 'BL-3', BL_3_KEEPS_S_39],
    ['HB-12 same band', 'T-246', 'HB-12', HB_12_SAME_BAND],
    ['IV-9 both entities', 'T-220', 'IV-9', IV_9_BOTH_ENTITIES],
  ])('%s', (_name, table, id, clause) => {
    expect(cellText(table, id)).toContain(clause)
  })

  it.each([FR_019_NO_LINE, FR_019_NOT_BOTH, FR_019_NULL_FILL, FR_019_NULL_DEFAULTS, FR_019_PLACED_UNFILLED])(
    'FR-019 holds %s',
    (clause) => {
      expect(REQUIREMENTS).toContain(clause)
    },
  )

  it('AT-104 says the width is not changed by either zoom; IV-9 is read from 05-07-design', () => {
    expect(ERD_DETAIL).toContain(AT_104_WIDTH)
    expect(DESIGN).toContain(IV_9_BOTH_ENTITIES)
  })
})

interface ErdColumn {
  readonly seat: number
  readonly name: string
  readonly json?: { readonly kind?: string; readonly min?: number; readonly max?: number; readonly null?: boolean }
  readonly schema?: { readonly type?: string; readonly minimum?: number; readonly maximum?: number }
}
const ERD = JSON.parse(readRepoFile(join(SPEC, '_source', 'erd.json'), 'utf8')) as {
  readonly entities: readonly { readonly columns?: readonly ErdColumn[] }[]
}
const AT_104 = ERD.entities.flatMap((one) => one.columns ?? []).find((one) => one.seat === 104)
// Why: the beta manuscript states a column's bounds in its schema part (minimum, maximum).
const LOW = AT_104?.schema?.minimum ?? Number.NaN
const HIGH = AT_104?.schema?.maximum ?? Number.NaN
const S_39 = stored('S-39')

const LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupAreaWidthWithoutPanels: 982 }
const TASK = 1

// Why: beta keeps a task's outline width in grs.style.stroke.widthPx, which always holds a number; the alpha
// null (the S-39 default) is written as 1 in the beta (tools/grs-json-converter/MAPPING.md, TaskVisual/strokeWidthPx).
const ALPHA_NULL_WIDTH = 1
const betaWidth = (width: number | null): number => width ?? ALPHA_NULL_WIDTH
const THEME = { type: 'theme' } as const
const strokeOfWidth = (width: number | null) => ({ color: THEME, opacityPercent: 100, widthPx: betaWidth(width) })

// Why: beta draws a line at widthPx x displayScaleRatio, with no S-236 factor (JDG-3277, JDG-3308).
const displayRatioOf = (settings: DocumentSettings): number => settings.displayScaleRatio ?? 1

describe(`AT-104 -- ${CL_2_RANGE_AT_AT_104}`, () => {
  it('premise: AT-104 is strokeWidthPx, an integer column that takes null, 1..10', () => {
    expect(AT_104?.name).toBe('widthPx')
    expect(AT_104?.schema?.type).toBe('integer')
    // Why: CR-851 (JDG-3309) -- widthPx always holds a number; the alpha null (S-39) is written as 1 (MAPPING.md).
    expect((AT_104 as { readonly required?: boolean } | undefined)?.required).toBe(true)
    expect([LOW, HIGH]).toEqual([1, 10])
  })

  const plain = (): Document =>
    documentOf({ tasks: [taskOf(TASK)], visuals: [visualOf(TASK, { taskShape: 'rectangle' })] })

  const setWidth = (strokeWidthPx: number | null): EditResult =>
    editDocument(
      plain(),
      { type: 'editTaskStyle', taskUid: TASK, set: { stroke: strokeOfWidth(strokeWidthPx) } } as DocumentCommand,
      LIMITS,
      'row',
    )

  const storedWidth = (result: EditResult): unknown =>
    result.ok ? (result.document.scheduleData.tasks ?? []).find((one) => one.uid === TASK)?.grs.style.stroke?.widthPx : 'refused'

  it.each([[LOW], [2], [HIGH - 1], [HIGH], [null]])('CM-24 setTaskVisualStrokeWidthPx places %s', (value) => {
    const result = setWidth(value)
    expect(result.ok, JSON.stringify(result)).toBe(true)
    expect(storedWidth(result)).toBe(betaWidth(value))
  })

  it.each([[LOW - 1], [HIGH + 1], [2.5], [-3]])('CM-24 refuses %s, outside the integers 1..10', (value) => {
    expect(setWidth(value).ok).toBe(false)
  })

  const TEMPLATE_TEXT = readRepoFile(
    join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'),
    'utf8',
  )
  // Why: the beta look of the first task sits in tasks[0].grs.style; its outline width in stroke.widthPx.
  const templateWith = (width: number | null, look: Record<string, unknown> = {}): string => {
    const json = JSON.parse(TEMPLATE_TEXT) as Record<string, any>
    const tasks = json['scheduleData']['tasks'] as Record<string, any>[]
    const first = tasks[0]
    if (first === undefined) throw new Error('premise: the startup template holds a task with a style')
    const style = first['grs']['style'] as Record<string, unknown>
    first['grs']['style'] = { ...style, stroke: { ...(style['stroke'] as object), widthPx: betaWidth(width) }, ...look }
    return JSON.stringify(json)
  }

  it('the GRS JSON read takes a width inside the range', () => {
    for (const width of [LOW, HIGH, null]) {
      const read = documentFromJson(templateWith(width))
      expect(read.ok, `width ${String(width)}`).toBe(true)
    }
  })

  // Spec: IMPS-1306, IMPS-1307
  it('the GRS JSON read refuses a width outside the range (the schema the column definition makes)', () => {
    for (const width of [LOW - 1, HIGH + 1]) {
      expect(documentFromJson(templateWith(width)).ok, `width ${width}`).toBe(false)
    }
  })

  it('an old lineWeight is never converted into a width (JDG-864: no old-format reading)', () => {
    const read = documentFromJson(templateWith(null, { lineWeight: 'thick' }))
    if (!read.ok) return
    const visual = (read.document.scheduleData.tasks ?? [])[0]?.grs.style as unknown as Record<string, unknown>
    expect((visual['stroke'] as Record<string, unknown>)['widthPx']).toBe(ALPHA_NULL_WIDTH)
    expect('lineWeight' in visual).toBe(false)
  })
})

// Why: SETTINGS_DEFAULTS names nested settings by dotted keys; a beta DocumentSettings holds them nested.
const nestedOf = (flat: Readonly<Record<string, unknown>>): Record<string, unknown> => {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(flat)) {
    const dot = key.indexOf('.')
    if (dot < 0) {
      out[key] = value
      continue
    }
    const head = key.slice(0, dot)
    out[head] = { ...((out[head] as Record<string, unknown> | undefined) ?? {}), [key.slice(dot + 1)]: value }
  }
  return out
}

// Why: alpha zoomX 8, scrollDate day(1) and stackDirection down, in their beta keys.
const settingsOf = (part: Record<string, unknown> = {}): DocumentSettings =>
  nestedOf({
    ...SETTINGS_DEFAULTS,
    dayWidthPx: 8 * SETTINGS_CONSTANTS.pxPerDayAt1x,
    scrollPosition: {
      type: 'fixed',
      leftEdgeDay: day(1).slice(0, 10),
      leftEdgeDayOffsetPercent: 0,
      topEdgeTaskGroupId: 'g1',
      topEdgeTaskGroupOffsetPercent: 0,
    },
    taskPlacementDirection: 'topToBottom',
    ...part,
  }) as unknown as DocumentSettings

const withWidths = (schedule: Schedule, widths: Readonly<Record<number, number | null>>): Schedule =>
  ({
    ...schedule,
    tasks: (schedule.tasks ?? []).map((one) => ({
      ...one,
      grs: {
        ...one.grs,
        style: { ...one.grs.style, stroke: { ...strokeOfWidth(null), ...one.grs.style.stroke, widthPx: betaWidth(widths[one.uid] ?? null) } },
      },
    })),
  }) as unknown as Schedule

interface Drawn {
  readonly svg: string
  readonly layout: ReturnType<typeof layoutFromSchedule>
  readonly geometry: ReturnType<typeof geometryFromLayout>
}

const drawn = (schedule: Schedule, settings: DocumentSettings = settingsOf()): Drawn => {
  const regions = regionsFromScreen(SCREEN, settings)
  const layout = layoutFromSchedule(schedule, settings, regions)
  const selection = emptySelection()
  const geometry = geometryFromLayout(schedule, settings, layout, regions, selection, null)
  const svg = svgFromSchedule(schedule, settings, layout, geometry, regions, selection, 'screen', {
    themePreference: 'light',
    guideCursorMode: 'none',
  } as never)
  return { svg, layout, geometry }
}

const attrOf = (attrs: string, name: string): string | null => {
  const found = new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(attrs)
  if (found !== null) return found[1] as string
  const style = /(?:^|\s)style="([^"]*)"/.exec(attrs)?.[1] ?? ''
  const prop = new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`).exec(style)
  return prop === null ? null : (prop[1] as string).trim()
}

interface SvgElement {
  readonly tag: string
  readonly attrs: string
  readonly zo: readonly string[]
  readonly groupAttrs: readonly string[]
}

const elementsOf = (svg: string): readonly SvgElement[] => {
  const out: SvgElement[] = []
  const groups: string[] = []
  for (const match of svg.matchAll(/<(\/?)([a-zA-Z]+)((?:[^<>"]|"[^"]*")*?)(\/?)>/g)) {
    const [, closing, tag, attrs, selfClosing] = match
    if (tag === 'g') {
      if (closing === '/') groups.pop()
      else if (selfClosing !== '/') groups.push(attrs as string)
      continue
    }
    if (closing === '/') continue
    out.push({
      tag: tag as string,
      attrs: attrs as string,
      zo: groups.map((one) => attrOf(one, 'data-zo')).filter((one): one is string => one !== null),
      groupAttrs: [...groups],
    })
  }
  return out
}

// Why: a stroke width may sit on the nearest group rather than on the shape.
const painted = (element: SvgElement, name: string): string | null => {
  const own = attrOf(element.attrs, name)
  if (own !== null) return own
  for (let index = element.groupAttrs.length - 1; index >= 0; index -= 1) {
    const inherited = attrOf(element.groupAttrs[index] as string, name)
    if (inherited !== null) return inherited
  }
  return null
}

const figureOf = (svg: string, figure: string): SvgElement => {
  const found = elementsOf(svg).filter((one) => attrOf(one.attrs, 'data-figure') === figure)
  if (found.length === 0) throw new Error(`premise: the picture draws no ${figure}`)
  return found[0] as SvgElement
}

// Why: the SVG writes numbers to two decimals.
const EPS = 0.006

const PLAN_AND_ACTUAL = sceneTaskOf({
  uid: TASK,
  start: day(4),
  finish: day(12),
  actualStart: day(4),
  actualFinish: day(8),
  percentComplete: 100,
})

describe(`CL-2 / AT-104 -- ${AT_104_WIDTH}`, () => {
  const settings = settingsOf()
  const ratio = displayRatioOf(settings)

  it(`outlineWidthOf: null draws S-39 times the drawn ratio (${CL_2_NULL_IS_S_39})`, () => {
    expect(outlineWidthOf(strokeOfWidth(null), drawnSettingsOf(settings))).toBeCloseTo(S_39 * ratio, 9)
  })

  it.each([[1], [3], [10]])('outlineWidthOf: %s px draws that width times the drawn ratio (VG-5)', (width) => {
    expect(outlineWidthOf(strokeOfWidth(width), drawnSettingsOf(settings))).toBeCloseTo(width * ratio, 9)
  })

  it.each([[null], [1], [4], [10]])('width %s: the plan and the actual outline are both drawn at it', (width) => {
    const schedule = withWidths(scheduleOf({ tasks: [PLAN_AND_ACTUAL], taskShape: 'rectangle' }), { [TASK]: width })
    const { svg } = drawn(schedule, settings)
    const expected = (width ?? S_39) * ratio
    for (const part of ['plan', 'actual']) {
      const value = Number(painted(figureOf(svg, `task-${TASK}-${part}`), 'stroke-width'))
      expect(Math.abs(value - expected), `${part}: ${value} vs ${expected}`).toBeLessThanOrEqual(EPS)
    }
  })
})

describe(`VG-5 -- ${VG_5_OUTER_EDGE}`, () => {
  // Why: two tasks over the same days stack in the one task group; the gap is measured between the outer
  // edges, so the distance between the two shapes grows by one whole outline width (half from each).
  const BELOW = 2
  const stackedGap = (width: number | null): number => {
    const tasks = [
      sceneTaskOf({ uid: TASK, start: day(4), finish: day(12) }),
      sceneTaskOf({ uid: BELOW, start: day(4), finish: day(12) }),
    ]
    const schedule = withWidths(scheduleOf({ tasks, taskShape: 'rectangle' }), { [TASK]: width, [BELOW]: width })
    const { layout } = drawn(schedule)
    const one = taskPlacement(layout, TASK)
    const two = taskPlacement(layout, BELOW)
    if (one === null || two === null) throw new Error('premise: both tasks are placed')
    expect(one.stack, 'premise: the two tasks stack').not.toBe(two.stack)
    return Math.abs(two.y - one.y)
  }

  // Spec: ST-1
  it.each([[4], [10]])('both outlines at %s px push the stacked shapes apart by the difference from S-39', (width) => {
    const ratio = displayRatioOf(settingsOf())
    expect(stackedGap(width) - stackedGap(null)).toBeCloseTo((width - S_39) * ratio, 6)
  })
})

describe(`BL-3 -- ${BL_3_KEEPS_S_39}`, () => {
  const baselineKey = bare(specTable('T-202').rows.find((one) => one.id === 'S-69')?.by['キー'] ?? '').replace(/`/g, '')

  it('a task drawn at 6 px keeps its pre-change outline at S-39', () => {
    const settings = settingsOf({ [baselineKey]: true })
    const schedule = {
      ...withWidths(scheduleOf({ tasks: [sceneTaskOf({ uid: TASK, start: day(4), finish: day(10) })], taskShape: 'rectangle' }), {
        [TASK]: 6,
      }),
      baselineTasks: [{ uid: TASK, start: day(6), finish: day(14), milestone: false }],
    } as unknown as Schedule
    const { svg } = drawn(schedule, settings)
    const ratio = displayRatioOf(settings)
    const outlines = elementsOf(svg).filter(
      (one) => one.zo.includes('ZO-15') && ['rect', 'polygon', 'path', 'polyline'].includes(one.tag),
    )
    expect(outlines.length, 'premise: the pre-change outline is drawn (ZO-15)').toBeGreaterThan(0)
    for (const one of outlines) {
      expect(Math.abs(Number(painted(one, 'stroke-width')) - S_39 * ratio)).toBeLessThanOrEqual(EPS)
    }
    const plan = Number(painted(figureOf(svg, `task-${TASK}-plan`), 'stroke-width'))
    expect(Math.abs(plan - 6 * ratio), 'control: the plan itself is drawn at 6 px').toBeLessThanOrEqual(EPS)
  })
})

const BOX = 'h1'
const TRANSPARENT = 'transparent'

// Why: the alpha box colors in their beta style (MAPPING.md HighlightBox): a null fill is the theme at opacity 50,
// a transparent fill the theme at opacity 0, a null outline the theme at width 1, a transparent outline no stroke.
type AlphaBoxColors = {
  readonly fillColor?: string | null | undefined
  readonly strokeColor?: string | null | undefined
  readonly strokeWidthPx?: number
}
const betaColorOf = (name: string | null | undefined) =>
  name === null || name === undefined || name === TRANSPARENT ? THEME : { type: 'palette', name }
const boxStyleOf = (alpha: AlphaBoxColors): Record<string, unknown> => ({
  fill: { color: betaColorOf(alpha.fillColor), opacityPercent: alpha.fillColor === TRANSPARENT ? 0 : 50 },
  ...(alpha.strokeColor === TRANSPARENT
    ? {}
    : { stroke: { color: betaColorOf(alpha.strokeColor), widthPx: alpha.strokeWidthPx ?? 1 } }),
})
const boxPartOf = (alpha: AlphaBoxColors): Record<string, unknown> => ({ style: boxStyleOf(alpha) })
const NO_LINE = { clear: ['/style/stroke'] } as const
const TRANSPARENT_FILL = { set: { style: { fill: { color: THEME, opacityPercent: 0 } } } } as const

const boxDocument = (part: AlphaBoxColors): Document =>
  documentOf({ tasks: [taskOf(TASK)], highlightBoxes: [highlightBoxOf(BOX, boxPartOf(part))] })

const run = (document: Document, command: Record<string, unknown>): EditResult =>
  editDocument(document, command as unknown as DocumentCommand, LIMITS, 'row')

const isIv9 = (result: EditResult): boolean => !result.ok && result.refusals.some((one) => one.rule === 'IV-9')

describe(`FR-019 -- ${FR_019_NO_LINE}`, () => {
  // Spec: IMPS-136
  it('CM-55 places a transparent outline on a filled box', () => {
    const result = run(boxDocument({ fillColor: 'red' }), { type: 'editHighlightBox', highlightBoxId: BOX, ...NO_LINE })
    expect(result.ok, JSON.stringify(result)).toBe(true)
    if (result.ok) expect((result.document.scheduleData.highlightBoxes ?? [])[0]?.style.stroke).toBeUndefined()
  })

  it('CM-55 places a transparent outline on a box whose fill is null (the theme color, not transparent)', () => {
    expect(run(boxDocument({ fillColor: null }), { type: 'editHighlightBox', highlightBoxId: BOX, ...NO_LINE }).ok).toBe(true)
  })
})

describe(`FR-019 / IV-9 -- ${FR_019_NOT_BOTH}`, () => {
  // Spec: IMPS-123
  it('CM-55: a transparent outline on a transparent fill is refused by IV-9', () => {
    const result = run(boxDocument({ fillColor: TRANSPARENT }), {
      type: 'editHighlightBox',
      highlightBoxId: BOX,
      ...NO_LINE,
    })
    expect(isIv9(result), JSON.stringify(result)).toBe(true)
  })

  it('CM-78: a transparent fill under a transparent outline is refused by IV-9', () => {
    const result = run(boxDocument({ strokeColor: TRANSPARENT, fillColor: 'red' }), {
      type: 'editHighlightBox',
      highlightBoxId: BOX,
      ...TRANSPARENT_FILL,
    })
    expect(isIv9(result), JSON.stringify(result)).toBe(true)
  })

  it('control: a transparent fill under a colored outline is accepted', () => {
    expect(run(boxDocument({ strokeColor: 'red' }), { type: 'editHighlightBox', highlightBoxId: BOX, ...TRANSPARENT_FILL }).ok).toBe(true)
  })

  // Spec: IMPS-123
  it('IV-9 still refuses both transparent on a TaskVisual', () => {
    const document = documentOf({ tasks: [taskOf(TASK)], visuals: [visualOf(TASK, { taskShape: 'rectangle' })] })
    const result = run(document, { type: 'editTaskStyle', taskUid: TASK, clear: ['/fill', '/stroke'] })
    expect(result.ok).toBe(false)
  })
})

describe(`FR-019 -- ${FR_019_PLACED_UNFILLED}`, () => {
  it('CM-52 createHighlightBox stores S-370 in fillColor', () => {
    const s370 = /'([^']*)'/.exec(specTable('T-217').rows.find((one) => one.id === 'S-370')?.by['既定'] ?? '')?.[1]
    expect(s370).toBe(TRANSPARENT)
    const result = run(documentOf({ tasks: [taskOf(TASK)] }), {
      type: 'createHighlightBox',
      highlightBoxId: 'h-new',
      firstDay: '2026-04-06',
      lastDay: '2026-04-09',
      firstTaskGroupId: 'g1',
      lastTaskGroupId: 'g1',
    })
    expect(result.ok, JSON.stringify(result)).toBe(true)
    const stored = result.ok ? (result.document.scheduleData.highlightBoxes ?? []).find((one) => one.id === 'h-new')?.style.fill : undefined
    // Why: a transparent box fill is the theme color at opacity 0 in the beta (MAPPING.md HighlightBox/fillColor).
    if (result.ok) expect(stored).toEqual(boxStyleOf({ fillColor: s370 })['fill'])
  })
})

describe(`FR-019 -- ${FR_019_NULL_FILL}`, () => {
  const hue = themeHueDegreesOf(settingsOf())
  const s155 = bare(specTable('T-236').rows.find((one) => one.id === 'S-155')?.by['明るいテーマ'] ?? '').replace('H', String(hue))
  const s371 = Number(/\d+/.exec(specTable('T-217').rows.find((one) => one.id === 'S-371')?.by['既定'] ?? '')?.[0])

  const boxSvg = (part: AlphaBoxColors): string =>
    drawn(
      scheduleOf({
        tasks: [sceneTaskOf({ uid: TASK, start: day(4), finish: day(10) })],
        taskShape: 'rectangle',
        highlightBoxes: [{ ...highlightBoxOf(BOX, boxPartOf(part)), firstDay: day(3).slice(0, 10), lastDay: day(12).slice(0, 10) }],
      }),
    ).svg

  const fillOf = (svg: string): SvgElement | undefined =>
    elementsOf(svg).find((one) => attrOf(one.attrs, 'data-figure') === `box-${BOX}-fill`)

  const hslNumbers = (text: string): readonly number[] =>
    (text.replace(/\s+/g, ' ').match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number)

  it(`a null fill is painted with S-155 at ${FR_019_NULL_DEFAULTS}`, () => {
    const fill = fillOf(boxSvg({ fillColor: null }))
    expect(fill, 'a null fill is painted').toBeDefined()
    const color = painted(fill as SvgElement, 'fill') ?? ''
    expect(hslNumbers(color), `${color} vs ${s155}`).toEqual(hslNumbers(s155))
    expect(Number(painted(fill as SvgElement, 'fill-opacity'))).toBeCloseTo(1 - s371 / 100, 6)
  })

  it('control: a transparent fill paints nothing', () => {
    expect(fillOf(boxSvg({ fillColor: TRANSPARENT }))).toBeUndefined()
  })
})

describe(`HB-12 -- ${HB_12_SAME_BAND}`, () => {
  // Why: the alpha transparent line kept its width 3; the beta carrier of that is the same stroke at opacity 0.
  const geometryOf = (strokeColor: string | null) => {
    const part = boxPartOf({ strokeColor: 'red', fillColor: 'red', strokeWidthPx: 3 })
    const style = part['style'] as { readonly stroke: Record<string, unknown> }
    const look = strokeColor === TRANSPARENT ? { style: { ...style, stroke: { ...style.stroke, opacityPercent: 0 } } } : part
    const schedule = scheduleOf({
      tasks: [],
      highlightBoxes: [{ ...highlightBoxOf(BOX, look), firstDay: day(3).slice(0, 10), lastDay: day(12).slice(0, 10) }],
    })
    return drawn(schedule).geometry
  }

  it('the frame answers the same presses whether its line is colored or transparent', () => {
    const colored = geometryOf('red')
    const clear = geometryOf(TRANSPARENT)
    const box = colored.highlightBoxes.find((one) => one.id === BOX)?.box
    if (box === undefined) throw new Error('premise: the box is laid out')
    const sizes = grabSizesOf()
    const middle = box.y + box.height / 2
    const onTheLine = itemAtPointer(colored, box.x, middle, sizes)
    expect(onTheLine?.item, 'premise: a press on the left frame line takes the box').toEqual({ kind: 'highlightBox', id: BOX })
    for (let dx = -8; dx <= 8; dx += 1) {
      for (const [x, y] of [
        [box.x + dx, middle],
        [box.x + box.width + dx, middle],
        [box.x + box.width / 2, box.y + dx],
      ] as const) {
        expect(itemAtPointer(clear, x, y, sizes), `at (${x}, ${y})`).toEqual(itemAtPointer(colored, x, y, sizes))
      }
    }
  })
})
