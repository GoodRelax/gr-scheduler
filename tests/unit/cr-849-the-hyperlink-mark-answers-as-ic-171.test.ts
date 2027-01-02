// File: cr-849-the-hyperlink-mark-answers-as-ic-171.test: CR-849: the hyperlink mark answers as IC-171 (IMPS-2031, EZ-2); the task group link reads S-208 through the wiring (HF-21).

import { describe, expect, it } from 'vitest'

import { UI_PART_NAMES } from '../../src/adapter/screen-renderer/screen-renderer'
import { watchTaskGroupLinkDrags } from '../../src/framework/dom-screen-surface/task-group-panel-drawing'
import { hyperlinkMarkPartOf } from '../../src/framework/dom-screen-surface/tooltips-drawing'

interface FakeElement {
  readonly attributes: Readonly<Record<string, string>>
  readonly parent: FakeElement | null
}

/** @purity pure */
function asElement(node: FakeElement): Element {
  const matches = (one: FakeElement): boolean => one.attributes['data-grs-hyperlink'] === 'icon'
  return {
    getAttribute: (name: string) => node.attributes[name] ?? null,
    closest: (selector: string) => {
      expect(selector).toBe('[data-grs-hyperlink="icon"]')
      let walked: FakeElement | null = node
      while (walked !== null && !matches(walked)) walked = walked.parent
      return walked === null ? null : asElement(walked)
    },
  } as unknown as Element
}

const MARK: FakeElement = { attributes: { 'data-grs-hyperlink': 'icon', 'data-figure': 'task-7-hyperlink' }, parent: null }
const GLYPH: FakeElement = { attributes: {}, parent: { attributes: {}, parent: MARK } }

// Spec: IMPS-2031, EZ-2, U-32
describe('hyperlinkMarkPartOf', () => {
  it('answers a point on the mark as IC-171 on the Schedule Canvas, keyed by the mark\'s figure', () => {
    expect(hyperlinkMarkPartOf(asElement(GLYPH))).toEqual({
      part: UI_PART_NAMES['U-32'],
      entry: 'IC-171',
      format: null,
      taskGroupId: null,
      resourceUid: null,
      dividerPanel: null,
      notificationDismissKey: null,
      hyperlinkFigure: 'task-7-hyperlink',
    })
  })

  it('answers nothing off the mark, and nothing for no element', () => {
    expect(hyperlinkMarkPartOf(asElement({ attributes: { 'data-figure': 'task-7' }, parent: null }))).toBeNull()
    expect(hyperlinkMarkPartOf(null)).toBeNull()
  })
})

// Spec: HF-21, S-208
// Why: the press itself is driven on the shipped build (tests/system/cr-849-hyperlinks-on-the-shipped-build.test.ts);
// here only the wiring: a surface whose shell gives no reader keeps the one it had.
describe('watchTaskGroupLinkDrags', () => {
  it('takes the reader from the wiring, and a wiring without one changes nothing', () => {
    const asked: { x: number; y: number }[] = []
    expect(() => watchTaskGroupLinkDrags({ isPressDraggedPast: (at) => (asked.push(at), false) })).not.toThrow()
    expect(() => watchTaskGroupLinkDrags({})).not.toThrow()
    expect(asked).toEqual([])
  })
})
