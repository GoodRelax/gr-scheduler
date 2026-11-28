// DFC-722: an empty or null comment body gives a box no smaller than its font size in width and height (FR-097).

import { describe, expect, it } from 'vitest'

import { cellOf, day, sceneOf, taskOf } from '../unit/cr-430-cross-section-scene'

const FONT_SIZE_OF = { S: 'S-121', M: 'S-122', L: 'S-123' } as const

const floorOf = (_scale: keyof typeof FONT_SIZE_OF): number => Number(cellOf('T-217', 'S-624', '既定').replace(/[^\d.]/g, ''))

// Why: fontSizeStep S/M/L is the beta fontSizePreset (RN-040).
const PRESET_OF = { S: 'small', M: 'medium', L: 'large' } as const

// Why: beta comment box (CR-851): no null is written (JDG-3309), so a null body is an absent text; the leader shape
// is gone (RN-056) and the anchor is a free point leaderTarget (RN-010, RN-014); style and bodyOffsetPx are required.
const box = (text: string | null) => ({
  id: 'c1',
  ...(text === null ? {} : { text }),
  style: {
    fill: { color: { type: 'theme' }, opacityPercent: 100 },
    stroke: { color: { type: 'theme' }, widthPx: 1 },
    font: { color: { type: 'theme' }, sizePx: 10 },
  },
  leaderTarget: { type: 'freePoint', dateTime: '2026-03-10', taskGroupId: 'g1', taskGroupTopOffsetPercent: 50 },
  bodyOffsetPx: { dx: 0, dy: 0 },
})

interface Body {
  readonly width: number
  readonly height: number
}

const bodyOf = (text: string | null, fontSizeStep: keyof typeof FONT_SIZE_OF): Body => {
  const scene = sceneOf({
    tasks: [taskOf({ uid: 1, name: 'only', start: day(2), finish: day(8) })],
    commentBoxes: [box(text)],
    settings: { fontSizePreset: PRESET_OF[fontSizeStep] },
  })
  const found = (scene.geometry as unknown as { commentBoxes: readonly { body: Body }[] }).commentBoxes[0]
  if (found === undefined) throw new Error('the comment box was not drawn')
  return found.body
}

describe('DFC-722: an empty or null body is no smaller than the font size (FR-097, S-624)', () => {
  for (const scale of ['S', 'M', 'L'] as const) {
    for (const [name, text] of [['empty', ''], ['null', null]] as const) {
      it(`FR-097 a ${name} body is at least the S-624 font size wide at fontSizeStep ${scale}`, () => {
        expect(bodyOf(text, scale).width).toBeGreaterThanOrEqual(floorOf(scale))
      })

      it(`FR-097 a ${name} body is at least the S-624 font size high at fontSizeStep ${scale}`, () => {
        expect(bodyOf(text, scale).height).toBeGreaterThanOrEqual(floorOf(scale))
      })
    }
  }

  for (const coefficient of [0.3, 1]) {
    it(`FR-097 the floor does not move with S-30 labelCoef ${coefficient} (MUST NOT use a full-width character)`, () => {
      const scene = sceneOf({
        tasks: [taskOf({ uid: 1, name: 'only', start: day(2), finish: day(8) })],
        commentBoxes: [box('')],
        settings: { labelCoef: coefficient },
      })
      const found = (scene.geometry as unknown as { commentBoxes: readonly { body: Body }[] }).commentBoxes[0]
      expect(found?.body.width).toBeGreaterThanOrEqual(floorOf('M'))
    })
  }
})
