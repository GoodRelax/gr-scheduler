// CR-873: WM-14 -- the watermark takes S-640 while the theme is dark and S-102 otherwise; S-221 sizes the text; WM-15 -- it takes no pointer events.

import { describe, expect, it } from 'vitest'

import { watermarkSvg } from '../../src/adapter/svg-renderer/schedule-overlays'
import { WATERMARK_MARKS, svgFromSchedule } from '../../src/adapter/svg-renderer/svg-renderer'
import { geometryFromLayout } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { layoutFromSchedule } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { SCREEN, day, sceneOf, scheduleOf, taskOf, type SceneWish } from './cr-430-cross-section-scene'

const AREA = { x: 188, y: 72, width: 1714, height: 990 }
const MARK = { openedBy: 'user', stampedAt: '2026-12-06T09:10:35Z' }
const WIDTH = 1920

const groupOf = (svg: string): string => svg.match(/<g data-role="Watermark"[^>]*>/)?.[0] ?? ''
const attributeOf = (group: string, name: string): string | undefined => group.match(new RegExp(` ${name}="([^"]+)"`))?.[1]

// Spec: WM-14, S-102, S-640, S-72
describe('WM-14 -- the opacity follows the light-and-dark theme', () => {
  it('Given the theme is dark, When the watermark is drawn, Then its opacity is S-640', () => {
    const group = groupOf(watermarkSvg(AREA, WIDTH, MARK, '#9aa1ab', 'clip', true))
    expect(attributeOf(group, 'opacity')).toBe(WATERMARK_MARKS['S-640'])
  })

  it('Given the theme is not dark, When the watermark is drawn, Then its opacity is S-102', () => {
    const group = groupOf(watermarkSvg(AREA, WIDTH, MARK, '#5b6068', 'clip', false))
    expect(attributeOf(group, 'opacity')).toBe(WATERMARK_MARKS['S-102'])
  })

  it('the dark theme is the darker of the two, so the dark ground keeps the contrast it had (CR-873)', () => {
    expect(Number(WATERMARK_MARKS['S-640'])).toBeGreaterThan(Number(WATERMARK_MARKS['S-102']))
  })
})

// Spec: WM-13, S-221, S-222
describe('WM-13 -- the text size is S-221 times the picture width, in both themes', () => {
  it.each([true, false])('Given the theme is dark = %s, When the watermark is drawn at width 1920, Then the text is S-221 x 1920', (isDarkTheme) => {
    const group = groupOf(watermarkSvg(AREA, WIDTH, MARK, '#5b6068', 'clip', isDarkTheme))
    expect(Number(attributeOf(group, 'font-size'))).toBeCloseTo(Number(WATERMARK_MARKS['S-221']) * WIDTH, 2)
  })
})

const WISH: SceneWish = { tasks: [taskOf({ uid: 1, name: 'one', start: day(2), finish: day(6) })] }

// Why: svgFromSchedule is where the viewer's theme preference becomes the dark flag, so drive the whole picture rather than watermarkSvg alone.
const pictureIn = (themePreference: 'light' | 'dark'): string => {
  const scene = sceneOf(WISH)
  const schedule = scheduleOf(WISH)
  const regions = regionsFromScreen(SCREEN, scene.settings)
  const layout = layoutFromSchedule(schedule, scene.settings, regions)
  const geometry = geometryFromLayout(schedule, scene.settings, layout, regions, scene.selection, null)
  return svgFromSchedule(
    schedule,
    scene.settings,
    layout,
    geometry,
    regions,
    scene.selection,
    'screen',
    { themePreference, guideCursorMode: 'none' },
    null,
    [],
    null,
    null,
    MARK,
    null,
  )
}

// Spec: WM-14, S-102, S-640, S-72
describe('WM-14 -- svgFromSchedule hands the viewer theme preference to the watermark', () => {
  it.each([
    ['dark', 'S-640'],
    ['light', 'S-102'],
  ] as const)('Given the viewer theme preference is %s, When the whole picture is drawn with a watermark, Then the watermark opacity is %s', (themePreference, row) => {
    const group = groupOf(pictureIn(themePreference))
    expect(group).not.toBe('')
    expect(attributeOf(group, 'opacity')).toBe(WATERMARK_MARKS[row])
  })
})

// Why: pointer-events is inherited in SVG, so the outer group decides for every text inside, unless a descendant sets its own.
const watermarkPartOf = (svg: string): string => svg.match(/<g data-role="Watermark"[\s\S]*?<\/g><\/g>/)?.[0] ?? ''

// Spec: WM-15
describe('WM-15 -- the watermark layer takes no pointer events', () => {
  it.each([true, false])('Given the theme is dark = %s, When the watermark is drawn, Then its group says pointer-events none and nothing inside says otherwise', (isDarkTheme) => {
    const part = watermarkSvg(AREA, WIDTH, MARK, '#5b6068', 'clip', isDarkTheme)
    expect(attributeOf(groupOf(part), 'pointer-events')).toBe('none')
    expect([...part.matchAll(/pointer-events="([^"]+)"/g)].map((one) => one[1])).toEqual(['none'])
  })

  it.each(['dark', 'light'] as const)('Given the viewer theme preference is %s, When the whole picture is drawn with a watermark, Then the watermark layer takes no pointer events', (themePreference) => {
    const part = watermarkPartOf(pictureIn(themePreference))
    expect(part).not.toBe('')
    expect(attributeOf(groupOf(part), 'pointer-events')).toBe('none')
    expect([...part.matchAll(/pointer-events="([^"]+)"/g)].map((one) => one[1])).toEqual(['none'])
  })
})
