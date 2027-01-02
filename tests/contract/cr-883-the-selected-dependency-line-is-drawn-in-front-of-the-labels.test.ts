// File: cr-883-the-selected-dependency-line-is-drawn-in-front-of-the-labels.test: CR-883 (FR-110, table T-020 ZO-10 and ZO-4, SCN-111): the selected dependency line is drawn in front of the labels.

import { describe, expect, it } from 'vitest'

import { svgFromSchedule } from '../../src/adapter/svg-renderer/svg-renderer'
import { emptySelection, selectionWith, type Selection } from '../../src/entity/document-model/selection/selection'
import { geometryFromLayout } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { layoutFromSchedule } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { readRepoFile } from '../spec-files'
import { unbroken } from './spec-table'
import { SCREEN, day, sceneOf, scheduleOf, taskOf, type SceneWish } from '../unit/cr-430-cross-section-scene'

const TESTS = unbroken(readRepoFile('docs/spec/08-10-test.md', 'utf8'))
const REQUIREMENTS = unbroken(readRepoFile('docs/spec/spec-ch4-09.md', 'utf8'))

const SCN_111 = 'Scenario: SCN-111 選んだ依存線は名称ラベルより手前に描き、名前の下でも切れずに見える（CR-883）'
const SCN_111_IN_FRONT = 'Then GRS は選んだ依存線を名称ラベル「設計」の字と地の色の縁より手前に描く'
const SCN_111_OTHERS_BEHIND = 'And GRS は選んでいない「試験」から「出荷」への依存線を、名称ラベル「試験」より奥に描く'
const SCN_111_HALO_STAYS = 'But GRS は選んだ依存線の地の色の縁で名称ラベル「設計」の字を消さない'
const ZO_10_THE_LINE =
  '`GRS` は、選んだ依存線（表 T-023c の `SL-8`）の線そのもの（本線・矢じり・続きマークの点）を、`ZO-4` ではなく本行に、依存線の端の `Task` の囲みより奥に描くこと。'
const ZO_10_THE_HALO = '`GRS` は、選んだ依存線の地の色の縁を `ZO-4` に描くこと。'
const ZO_10_THE_LANDING = '`GRS` は、送った先の線（`EL-16`）そのものを、`ZO-4` の中で描くこと。'

type Pt = { readonly x: number; readonly y: number }
type Box = { readonly x: number; readonly y: number; readonly width: number; readonly height: number }

// Why: each task starts with the one before it and finishes first, so each finish-to-start line turns back under a name:
// design to test under the design name (selected), test to ship under the test name (not selected).
const DESIGN = 1
const TEST = 2
const SHIP = 3
const WISH: SceneWish = {
  tasks: [
    taskOf({ uid: DESIGN, name: 'design', start: day(2), finish: day(8), actualStart: day(2), actualFinish: day(6) }),
    taskOf({ uid: TEST, name: 'test', start: day(2), finish: day(12), predecessorLinks: [{ predecessorUid: DESIGN, type: 1 }] }),
    taskOf({ uid: SHIP, name: 'ship', start: day(2), finish: day(14), predecessorLinks: [{ predecessorUid: TEST, type: 1 }] }),
  ],
  taskShape: 'arrow',
}
const SELECTED_KEY = `dep-${DESIGN}-${TEST}`
const OTHER_KEY = `dep-${TEST}-${SHIP}`

const pictureOf = (selection: Selection, picture: 'screen' | 'export' = 'screen'): string => {
  const scene = sceneOf(WISH)
  const schedule = scheduleOf(WISH)
  const regions = regionsFromScreen(SCREEN, scene.settings, 0)
  const layout = layoutFromSchedule(schedule, scene.settings, regions)
  const geometry = geometryFromLayout(schedule, scene.settings, layout, regions, selection, null)
  return svgFromSchedule(
    schedule, scene.settings, layout, geometry, regions, selection, picture,
    { themePreference: 'light', guideCursorMode: 'none' }, null as never, [], null as never, null, null as never, null as never,
  )
}

const SELECTED = selectionWith(emptySelection(), { kind: 'dependency', successorUid: TEST, ordinal: 0 })
const svg = pictureOf(SELECTED)

// Why: a layer holds nested groups (the scroll clip), so it runs to the next layer's opening, not to the first </g>.
const layerOf = (picture: string, row: string): string => {
  const at = picture.indexOf(`<g data-zo="${row}">`)
  if (at < 0) return ''
  const next = picture.indexOf('<g data-zo=', at + 1)
  return picture.slice(at, next < 0 ? picture.length : next)
}

const elementsOf = (layer: string, key: string): readonly string[] =>
  [...layer.matchAll(new RegExp(`<(?:polyline|circle)[^>]*data-figure="${key}"[^>]*/>`, 'g'))].map((one) => one[0])

const strokeOf = (element: string): string | null => / stroke="([^"]*)"/.exec(element)?.[1] ?? null
const HALO_STROKE = (() => {
  const halo = elementsOf(layerOf(pictureOf(emptySelection()), 'ZO-4'), SELECTED_KEY)[0] ?? ''
  return strokeOf(halo)
})()
const isHalo = (element: string): boolean => strokeOf(element) === HALO_STROKE && !element.includes('marker-end')

const isCrossing = (from: Pt, to: Pt, box: Box): boolean => {
  if (from.y !== to.y) return false
  const left = Math.min(from.x, to.x)
  const right = Math.max(from.x, to.x)
  return from.y > box.y && from.y < box.y + box.height && left < box.x && right > box.x + box.width
}

describe('CR-883 -- the wording the test stands on', () => {
  it.each([SCN_111, SCN_111_IN_FRONT, SCN_111_OTHERS_BEHIND, SCN_111_HALO_STAYS])('%s', (clause) => {
    expect(TESTS).toContain(clause)
  })

  it.each([ZO_10_THE_LINE, ZO_10_THE_HALO, ZO_10_THE_LANDING])('%s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

// Spec: SCN-111, ZO-10, ZO-4, ZO-5, SL-8, FR-110
describe(`${SCN_111}`, () => {
  it.each([
    ['the design name', DESIGN],
    ['the test name', TEST],
  ])('premise: the line from that task passes under %s above the arrow', (_, uid) => {
    const scene = sceneOf(WISH)
    const label = scene.taskOf(uid).label as unknown as Box
    const links = (scene.geometry as { dependencies: readonly { predecessorUid: number; drawnPoints: readonly Pt[] }[] }).dependencies
    const route = links.find((one) => one.predecessorUid === uid)?.drawnPoints ?? []
    expect(route.some((one, index) => index > 0 && isCrossing(route[index - 1] as Pt, one, label)), SCN_111).toBe(true)
    expect(HALO_STROKE, 'premise: the line halo has a stroke').not.toBeNull()
  })

  it(`${SCN_111_IN_FRONT} (${ZO_10_THE_LINE})`, () => {
    const inFront = elementsOf(layerOf(svg, 'ZO-10'), SELECTED_KEY)
    expect(inFront.length, ZO_10_THE_LINE).toBeGreaterThan(0)
    expect(inFront.some((one) => one.includes('marker-end')), `${ZO_10_THE_LINE} -- the arrow head`).toBe(true)
    expect(inFront.filter(isHalo), ZO_10_THE_HALO).toEqual([])
    expect(svg.indexOf('<g data-zo="ZO-10">'), SCN_111_IN_FRONT).toBeGreaterThan(svg.indexOf('<g data-zo="ZO-5">'))
    expect(svg.indexOf('<g data-zo="ZO-5">'), 'premise: the labels are drawn').toBeGreaterThanOrEqual(0)
  })

  it(`${ZO_10_THE_LINE} -- behind the end Task outline in ZO-10`, () => {
    const layer = layerOf(svg, 'ZO-10')
    const line = layer.indexOf(`data-figure="${SELECTED_KEY}"`)
    const outline = layer.indexOf('-end-outline"')
    expect(outline, 'premise: the end Task is outlined').toBeGreaterThanOrEqual(0)
    expect(line, ZO_10_THE_LINE).toBeLessThan(outline)
  })

  it(`${SCN_111_HALO_STAYS} (${ZO_10_THE_HALO})`, () => {
    const behind = elementsOf(layerOf(svg, 'ZO-4'), SELECTED_KEY)
    expect(behind.length, ZO_10_THE_HALO).toBe(1)
    expect(behind.every(isHalo), ZO_10_THE_HALO).toBe(true)
  })

  it(SCN_111_OTHERS_BEHIND, () => {
    expect(elementsOf(layerOf(svg, 'ZO-4'), OTHER_KEY).length, SCN_111_OTHERS_BEHIND).toBe(2)
    expect(elementsOf(layerOf(svg, 'ZO-10'), OTHER_KEY), SCN_111_OTHERS_BEHIND).toEqual([])
  })

  it(`${SCN_111_OTHERS_BEHIND} -- with nothing selected, every line stays in ZO-4`, () => {
    const plain = pictureOf(emptySelection())
    expect(elementsOf(layerOf(plain, 'ZO-4'), SELECTED_KEY).length).toBe(2)
    expect(layerOf(plain, 'ZO-10')).not.toContain('data-figure="dep-')
  })
})
