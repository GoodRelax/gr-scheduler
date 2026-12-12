// CR-883 (FR-110, table T-020 ZO-17, IMPS-2034, SCN-111): the label halo is drawn behind the dependency line.

import { describe, expect, it } from 'vitest'

import { readRepoFile } from '../spec-files'
import { unbroken } from './spec-table'
import { day, sceneOf, taskOf } from '../unit/cr-430-cross-section-scene'

const TESTS = unbroken(readRepoFile('docs/spec/08-10-test.md', 'utf8'))
const REQUIREMENTS = unbroken(readRepoFile('docs/spec/spec-ch4-09.md', 'utf8'))

const SCN_111 = 'Scenario: SCN-111 依存線は名称ラベルの下を通っても、名称ラベルの縁で切れない（CR-883）'
const SCN_111_GLYPHS = 'Then GRS は名称ラベル「設計」の字を依存線より手前に描く'
const SCN_111_HALO = 'And GRS は名称ラベル「設計」の地の色の縁を依存線より奥に描き、依存線を字のすき間で途切れさせない'
const SCN_111_OVER_THE_ACTUAL = 'But GRS は名称ラベル「設計」の地の色の縁を実績バーより手前に描く'
const IMPS_2034_HALO =
  '`GRS` は、名称ラベルと担当と進捗のラベルの地の色の縁（`_assets/tbl-settings.md` の `S-34`）を、字と別の層（表 T-020 の `ZO-17`）に、依存線より奥に描くこと。'
const IMPS_2034_GLYPHS = '`GRS` は、名称ラベルと担当と進捗のラベルの字を、依存線より手前（表 T-020 の `ZO-5`）に描くこと。'
const ZO_17_SAME_SHAPE = '`GRS` は、縁を、字と同じ形・同じ所に描くこと。'

type Pt = { readonly x: number; readonly y: number }
type Box = { readonly x: number; readonly y: number; readonly width: number; readonly height: number }

// Why: the design task starts with the test task and finishes first, so the finish-to-start line turns back under its name.
const DESIGN = 1
const TEST = 2
const scene = sceneOf({
  tasks: [
    taskOf({ uid: DESIGN, name: 'design', start: day(2), finish: day(8), actualStart: day(2), actualFinish: day(6) }),
    taskOf({ uid: TEST, name: 'test', start: day(2), finish: day(12), predecessorLinks: [{ predecessorUid: DESIGN, type: 1 }] }),
  ],
  taskShape: 'arrow',
  assignedTaskUids: [DESIGN],
  settings: { 'scheduleCanvasElements.isAssigneeLabelVisible': true },
})
const svg = scene.svg()

// Why: a layer holds nested groups (the scroll clip), so it runs to the next layer's opening, not to the first </g>.
const layerOf = (row: string): string => {
  const at = svg.indexOf(`<g data-zo="${row}">`)
  if (at < 0) throw new Error(`no layer ${row} is drawn`)
  const next = svg.indexOf('<g data-zo=', at + 1)
  return svg.slice(at, next < 0 ? svg.length : next)
}

const layerIndexOf = (row: string): number => svg.indexOf(`<g data-zo="${row}">`)

const textOf = (layer: string, figure: string): string => {
  const found = new RegExp(`<text [^>]*data-figure="${figure}"[^>]*>.*?</text>`, 's').exec(layer)
  if (found === null) throw new Error(`no text ${figure} in the layer`)
  return found[0]
}

const attributeOf = (element: string, name: string): string | null =>
  new RegExp(` ${name}="([^"]*)"`).exec(element)?.[1] ?? null

const wordsOf = (element: string): string => element.replace(/^<text[^>]*>/, '').replace(/<[^>]+>/g, '')

const isCrossing = (from: Pt, to: Pt, box: Box): boolean => {
  if (from.y !== to.y) return false
  const left = Math.min(from.x, to.x)
  const right = Math.max(from.x, to.x)
  return from.y > box.y && from.y < box.y + box.height && left < box.x && right > box.x + box.width
}

describe('CR-883 -- the wording the test stands on', () => {
  it.each([SCN_111, SCN_111_GLYPHS, SCN_111_HALO, SCN_111_OVER_THE_ACTUAL])('%s', (clause) => {
    expect(TESTS).toContain(clause)
  })

  it.each([IMPS_2034_HALO, IMPS_2034_GLYPHS, ZO_17_SAME_SHAPE])('%s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

// Spec: SCN-111, IMPS-2034, ZO-17, ZO-5, FR-110
describe(`${SCN_111}`, () => {
  it('premise: the line from the design task to the test task passes under the design name above the arrow', () => {
    const label = scene.taskOf(DESIGN).label as unknown as Box
    const links = (scene.geometry as { dependencies: readonly { predecessorUid: number; drawnPoints: readonly Pt[] }[] }).dependencies
    const route = links.find((one) => one.predecessorUid === DESIGN)?.drawnPoints ?? []
    const isUnder = route.some((one, index) => index > 0 && isCrossing(route[index - 1] as Pt, one, label))
    expect(isUnder, SCN_111).toBe(true)
  })

  it(`${SCN_111_GLYPHS} (${IMPS_2034_GLYPHS})`, () => {
    const glyphs = textOf(layerOf('ZO-5'), `task-${DESIGN}-label`)
    expect(attributeOf(glyphs, 'stroke'), IMPS_2034_GLYPHS).toBeNull()
    expect(attributeOf(glyphs, 'paint-order'), IMPS_2034_GLYPHS).toBeNull()
    expect(layerIndexOf('ZO-5'), IMPS_2034_GLYPHS).toBeGreaterThan(layerIndexOf('ZO-4'))
  })

  it(`${SCN_111_HALO} (${IMPS_2034_HALO})`, () => {
    const halo = textOf(layerOf('ZO-17'), `task-${DESIGN}-label-halo`)
    expect(attributeOf(halo, 'fill'), IMPS_2034_HALO).toBe('none')
    expect(Number(attributeOf(halo, 'stroke-width')), IMPS_2034_HALO).toBeGreaterThan(0)
    expect(attributeOf(halo, 'stroke-linejoin'), IMPS_2034_HALO).toBe('round')
    expect(layerIndexOf('ZO-17'), IMPS_2034_HALO).toBeGreaterThanOrEqual(0)
    expect(layerIndexOf('ZO-17'), IMPS_2034_HALO).toBeLessThan(layerIndexOf('ZO-4'))
    expect(layerOf('ZO-5'), IMPS_2034_HALO).not.toContain('-halo"')
  })

  it(SCN_111_OVER_THE_ACTUAL, () => {
    expect(layerIndexOf('ZO-2'), SCN_111_OVER_THE_ACTUAL).toBeGreaterThanOrEqual(0)
    expect(layerIndexOf('ZO-17'), SCN_111_OVER_THE_ACTUAL).toBeGreaterThan(layerIndexOf('ZO-2'))
  })

  it.each([
    ['the name label', `task-${DESIGN}-label`],
    ['the assignee and progress label', `task-${DESIGN}-oc2-label`],
  ])(`${ZO_17_SAME_SHAPE} -- %s`, (_, figure) => {
    const halo = textOf(layerOf('ZO-17'), `${figure}-halo`)
    const glyphs = textOf(layerOf('ZO-5'), figure)
    for (const name of ['x', 'y', 'font-size', 'font-family', 'font-weight', 'text-anchor']) {
      expect(attributeOf(halo, name), `${ZO_17_SAME_SHAPE} ${name}`).toBe(attributeOf(glyphs, name))
    }
    expect(wordsOf(halo), ZO_17_SAME_SHAPE).toBe(wordsOf(glyphs))
    expect(wordsOf(glyphs), ZO_17_SAME_SHAPE).not.toBe('')
  })
})
