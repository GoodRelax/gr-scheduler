// CR-873: WM-14 -- the watermark takes S-640 while the theme is dark and S-102 otherwise; S-221 sizes the text.

import { describe, expect, it } from 'vitest'

import { watermarkSvg } from '../../src/adapter/svg-renderer/schedule-overlays'
import { WATERMARK_MARKS } from '../../src/adapter/svg-renderer/svg-renderer'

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
