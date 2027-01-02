// File: t-445-the-ruler-stays-in-its-band.test: FR-110 table T-445, row IMPS-1745: the ruler scale is drawn inside the ruler band.

import { describe, expect, it } from 'vitest'

import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { SCREEN, day, sceneOf, taskOf } from '../unit/cr-430-cross-section-scene'

const ys = (tag: string): readonly number[] => {
  const read = (name: string): number | null => {
    const found = new RegExp(` ${name}="(-?[\d.]+)"`).exec(tag)
    return found === null ? null : Number(found[1])
  }
  const y = read('y')
  const height = read('height')
  return [y, y !== null && height !== null ? y + height : null, read('y1'), read('y2')].filter((one): one is number => one !== null)
}

describe('T-445 IMPS-1745', () => {
  for (const settings of [{}, { dayWidthPx: 1 }, { dayWidthPx: 120 }, { isTimeOfDayVisible: true }]) {
    // Spec: IMPS-1745
    it(`draws every part of the ruler inside the ruler band (${JSON.stringify(settings)})`, () => {
      const scene = sceneOf({ tasks: [taskOf({ name: 'ab', start: day(2), finish: day(9) })], settings })
      const band = regionsFromScreen(SCREEN, scene.settings, 0).timeRuler
      const tags = scene.svg().match(/<(rect|line|text|path|polyline)\b[^>]*data-figure="ruler-[^"]*"[^>]*>/g) ?? []
      expect(tags.length, 'premise: the ruler is drawn').toBeGreaterThan(3)
      const outside = tags.filter((tag) => ys(tag).some((y) => y < band.y - 0.01 || y > band.y + band.height + 0.01))
      expect(outside).toEqual([])
    })
  }
})
