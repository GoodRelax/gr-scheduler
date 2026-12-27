// File: cr-915-bgqa84-q4-a-color-chosen-after-transparent-shows.contract.test: CR-915 BGQA84 Q4: a color chosen on a box fill at opacity 0 brings the default opacity back, in one undoable edit.

import { afterEach, describe, expect, it } from 'vitest'

import type { FieldCommit, PropertyControl } from '../../src/adapter/screen-renderer/screen-renderer'
import { colorFieldElements, forgetCustomColor } from '../../src/framework/dom-screen-surface/color-field-drawing'
import { fieldMarksOf } from '../../src/framework/dom-screen-surface/field-editing'
import type { Document } from '../../src/entity/document-model/document/document'
import type { Paint } from '../../src/entity/document-model/schedule/schedule'
import { commandsOf, commentBoxOf, documentOf, highlightBoxOf, panelOf, recordOf } from './cr-606-stage'
import { bare, specTable, unbroken } from './spec-table'
import { exportStage, restoreAnimationFrames } from './w3-t3-frame-stage'
import { descendants, stage, type FakeElement } from '../fixtures/fake-browser'

afterEach(restoreAnimationFrames)

const CV_9 = unbroken(specTable('T-017b').rows.find((one) => one.id === 'CV-9')?.cells.join(' | ') ?? '')
const CLAUSE_PRESS = '透明の入口を押されたとき、色を残し、塗りの不透明度'
const CLAUSE_SHOWN = '塗りの不透明度が 0 の間、色の見本ではなく透明の入口を、欄の値を示す見本として囲むこと'
const CLAUSE_CHOSEN = 'またはテーマに戻す入口を押されたとき、`GRS` は、色を置き（テーマに戻す入口では欄を `null` へ戻し）、塗りの不透明度を、不透明度の欄の既定'
const CLAUSE_ONE_UNDO = '色と不透明度の 2 つの変更を 1 つの編集として扱い、1 回の元に戻すで 2 つとも戻すこと'

const t217Default = (id: string): number => Number(/\d+/.exec(bare(specTable('T-217').rows.find((one) => one.id === id)?.by['既定'] ?? ''))?.[0])
const S_371 = t217Default('S-371')
const S_375 = t217Default('S-375')

const BOX = 'q4-box'
const FILL = 'style.fill.color'
const RED = { type: 'palette', name: 'red' }
const TRANSPARENT = 'transparent'
const UNDO = { kind: 'key', key: 'Z', modifiers: { isCtrlPressed: true, isShiftPressed: false, isAltPressed: false, isMetaPressed: false } } as never

type Holder = 'highlightBox' | 'commentBox'
const HOLDERS: readonly (readonly [Holder, number])[] = [['highlightBox', S_371], ['commentBox', S_375]]

const fillOf = (opacityPercent: number) => ({ fill: { color: RED, opacityPercent } })

/** @purity pure */
function boxDocument(holder: Holder, opacityPercent: number): Document {
  if (holder === 'highlightBox') {
    const style = { ...(highlightBoxOf(BOX)['style'] as object), ...fillOf(opacityPercent) }
    return documentOf({ tasks: [], highlightBoxes: [highlightBoxOf(BOX, { style })] })
  }
  const style = { ...(commentBoxOf(BOX)['style'] as object), ...fillOf(opacityPercent) }
  return documentOf({ tasks: [], commentBoxes: [commentBoxOf(BOX, { style })] })
}

const commitOf = (holder: Holder, text: string): FieldCommit => ({ row: 'PR-fill', key: { holder, id: BOX, column: FILL }, text }) as unknown as FieldCommit

/** @purity pure */
function writtenFill(holder: Holder, opacityPercent: number, text: string): Paint | undefined {
  const commands = commandsOf(boxDocument(holder, opacityPercent), commitOf(holder, text))
  expect(commands, 'one press is one command, so one edit').toHaveLength(1)
  const set = recordOf(commands[0]!)['set'] as { readonly style?: { readonly fill?: Paint } } | undefined
  return set?.style?.fill
}

const fillControlOf = (holder: Holder, opacityPercent: number): PropertyControl | undefined =>
  panelOf(boxDocument(holder, opacityPercent), { kind: holder, id: BOX }).fields
    .flatMap((field) => field.controls)
    .find((control) => control.key.column === FILL)

/** @purity non-pure */
function chosenSwatches(control: PropertyControl): readonly string[] {
  forgetCustomColor()
  const built = stage()
  const drawn = colorFieldElements(built.host, 'PR-fill', control, null, fieldMarksOf()) as unknown as readonly FakeElement[]
  return drawn.flatMap((one) => descendants(one))
    .filter((one) => one.getAttribute('aria-pressed') === 'true')
    .map((one) => one.getAttribute('data-color-choice') ?? 'not a named swatch')
}

describe('CR-915 BGQA84 Q4 -- the manuscript these cases are driven by', () => {
  it('T-017b CV-9 still says what the cases press', () => {
    for (const clause of [CLAUSE_PRESS, CLAUSE_SHOWN, CLAUSE_CHOSEN, CLAUSE_ONE_UNDO]) expect(CV_9).toContain(clause)
  })
})

describe.each(HOLDERS)(`CV-9 on the %s fill (default opacity %i)`, (holder, restored) => {
  // Spec: CV-9
  it('the transparent entrance keeps the color and sets the opacity to 0', () => {
    expect(writtenFill(holder, restored, TRANSPARENT)).toEqual({ color: RED, opacityPercent: 0 })
  })

  // Spec: CV-9
  it('at opacity 0 the transparent entrance is the one swatch marked as the value; at any other opacity, the color', () => {
    const hidden = fillControlOf(holder, 0)
    const shown = fillControlOf(holder, 30)
    if (hidden === undefined || shown === undefined) throw new Error('premise: the panel draws the fill color field')
    expect(hidden.text).toBe(TRANSPARENT)
    expect(chosenSwatches(hidden)).toEqual([TRANSPARENT])
    expect(shown.text).toBe('red')
    expect(chosenSwatches(shown)).toEqual(['red'])
  })

  // Spec: CV-9, S-371, S-375
  it('at opacity 0 a named color, a custom color, or the theme entrance is written with the default opacity', () => {
    expect(writtenFill(holder, 0, 'blue')).toEqual({ color: { type: 'palette', name: 'blue' }, opacityPercent: restored })
    expect(writtenFill(holder, 0, 'red'), 'the kept color itself shows again').toEqual({ color: RED, opacityPercent: restored })
    expect(writtenFill(holder, 0, '#123456')?.opacityPercent).toBe(restored)
    expect(writtenFill(holder, 0, ''), 'the theme entrance puts the field back to null').toEqual({ color: { type: 'theme' }, opacityPercent: restored })
  })

  // Spec: CV-9
  it('a color, or the theme entrance, chosen at another opacity leaves the opacity as it is', () => {
    expect(writtenFill(holder, 30, 'blue')?.opacityPercent).toBe(30)
    expect(writtenFill(holder, 30, '')?.opacityPercent).toBe(30)
  })

  // Spec: CV-9, FR-031
  it.each([['blue', { type: 'palette', name: 'blue' }], ['', { type: 'theme' }]] as const)('one Ctrl+Z after "%s" takes back both the color and the opacity', async (text, written) => {
    const stage = exportStage(boxDocument(holder, 0))
    const fillNow = (): unknown => {
      const held = stage.loop.document().scheduleData
      const boxes = (holder === 'highlightBox' ? held.highlightBoxes : held.commentBoxes) ?? []
      return boxes.find((one) => one.id === BOX)?.style.fill
    }
    stage.commitNext(commitOf(holder, text))
    await stage.pointAt(1, 1)
    expect(fillNow(), 'premise: the press wrote both').toEqual({ color: written, opacityPercent: restored })
    await stage.press(UNDO)
    expect(fillNow()).toEqual({ color: RED, opacityPercent: 0 })
  })
})
