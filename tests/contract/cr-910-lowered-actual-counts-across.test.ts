// File: cr-910-lowered-actual-counts-across.test: CR-910 / OC-6, SCN-163 .. SCN-165: the part of a lowered actual that leaves its plan counts across in the stacking.

import { describe, expect, it } from 'vitest'

import { SETTINGS_DEFAULTS } from '../../src/entity/document-model/document-settings/document-settings'
import {
  crosses,
  crossingsOf,
  drawnOf,
  framedOf,
  partsOf,
  scheduleOf,
  settingsOf,
  type Drawn,
  type SceneTask,
} from './cr-909-name-overlap-stage'

const ACTUAL_OFF = { 'scheduleCanvasElements.isActualBarVisible': false }
// Why: the scenes zoom to four times the default day width (15 px): at the default the name width splits the stacks
// first, and the scenes would pass under the old OC-6 too (CR-910 section 2, the PR 150 review F1).
const DAY_WIDTH_PX = (SETTINGS_DEFAULTS['dayWidthPx'] as number) * 4

const finishedActual = (from: string, to: string): Readonly<Record<string, unknown>> => ({
  percentComplete: 100,
  actualStart: `${from}T00:00:00`,
  actualFinish: `${to}T17:00:00`,
})

const stackOf = (drawn: Drawn, uid: number): number | undefined => drawn.layout.placements.find((one) => one.taskUid === uid)?.stack

describe('SCN-163 -- an arrow whose actual ends late moves the next task of its stack to another stack', () => {
  const tasks: readonly SceneTask[] = [
    { uid: 1, name: 'データ移行 準備完了', start: '2026-04-20', finish: '2026-04-29', shape: 'arrow', extra: finishedActual('2026-04-22', '2026-05-02') },
    { uid: 2, name: 'System Integration Test', start: '2026-04-30', finish: '2026-05-01', shape: 'rectangle' },
  ]
  const drawnAt = (over: Readonly<Record<string, unknown>>): Drawn =>
    drawnOf(scheduleOf(tasks), settingsOf({ dayWidthPx: DAY_WIDTH_PX, ...over }, '2026-04-15'))

  // Spec: OC-6, OC-5, ST-3, FR-003
  it('OC-6: GRS places System Integration Test on another stack than the late arrow', () => {
    const drawn = drawnAt({})
    expect(stackOf(drawn, 2)).toBeDefined()
    expect(stackOf(drawn, 2)).not.toBe(stackOf(drawn, 1))
  })

  // Spec: FR-383, OC-6
  it('FR-383: the late actual line crosses neither the shape, the progress status mark nor the name of System Integration Test', () => {
    const drawn = drawnAt({})
    const arrow = drawn.geometry.tasks.find((one) => one.taskUid === 1)!
    const sit = drawn.geometry.tasks.find((one) => one.taskUid === 2)!
    const lowered = partsOf(arrow).filter((one) => one.part === 'lowered actual')
    expect(lowered).toHaveLength(1)
    const sitParts = partsOf(sit).filter((one) => one.part === 'shape' || one.part === 'marker' || one.part === 'name')
    expect(sitParts.map((one) => one.part)).toEqual(expect.arrayContaining(['shape', 'marker', 'name']))
    const found = sitParts.filter((one) => crosses(lowered[0]!.box, one.box)).map((one) => one.part)
    expect(found).toEqual([])
  })

  // Spec: IMPS-1949, OC-6, FR-049
  it('IMPS-1949: S-228 off leaves both tasks on their stacks', () => {
    const shown = drawnAt({})
    const hidden = drawnAt(ACTUAL_OFF)
    expect([stackOf(hidden, 1), stackOf(hidden, 2)]).toEqual([stackOf(shown, 1), stackOf(shown, 2)])
  })
})

describe('SCN-164 -- the name of an arrow pulled to the left edge keeps clear of the milestone past its actual', () => {
  const tasks: readonly SceneTask[] = [
    { uid: 1, name: '投入・検証 - 固定資産', start: '2026-04-01', finish: '2026-04-10', shape: 'arrow', extra: finishedActual('2026-04-03', '2026-04-13') },
    { uid: 2, name: 'リグレッションテスト', start: '2026-04-13', finish: '2026-04-13', shape: 'milestone' },
  ]
  const framed = (): Drawn => framedOf(scheduleOf(tasks), settingsOf({ dayWidthPx: DAY_WIDTH_PX }, '2026-04-13'))

  // Spec: OC-6, ST-3, FR-003
  it('OC-6: GRS places リグレッションテスト on another stack than the arrow', () => {
    const drawn = framed()
    expect(stackOf(drawn, 2)).toBeDefined()
    expect(stackOf(drawn, 2)).not.toBe(stackOf(drawn, 1))
  })

  // Spec: IMPS-2034, IMPS-2039, IMPS-2102
  it('IMPS-2034: GRS pulls the arrow\'s name to the left edge and draws it', () => {
    const arrow = framed().geometry.tasks.find((one) => one.taskUid === 1)
    expect(arrow?.pulled?.isNamePulled).toBe(true)
    expect(arrow?.pulled?.isHidden).toBe(false)
    expect(arrow?.label).not.toBeNull()
  })

  // Spec: FR-383, IMPS-2102, OC-6
  it('FR-383 / IMPS-2102: the pulled name crosses neither the name, the diamond nor the progress status mark of the milestone', () => {
    const found = crossingsOf(framed().geometry).filter((one) => one.nameUid === 1 && one.otherUid === 2)
    expect(found.filter((one) => one.part === 'name' || one.part === 'shape' || one.part === 'marker')).toEqual([])
  })
})

describe('SCN-165 -- an arrow whose actual starts early takes another stack than the task before it, with the actual hidden too', () => {
  const tasks: readonly SceneTask[] = [
    { uid: 1, name: '基本設計', start: '2026-04-01', finish: '2026-04-17', shape: 'rectangle' },
    { uid: 2, name: '詳細設計', start: '2026-04-20', finish: '2026-04-29', shape: 'arrow', extra: finishedActual('2026-04-15', '2026-04-25') },
  ]
  const drawnAt = (over: Readonly<Record<string, unknown>>): Drawn =>
    drawnOf(scheduleOf(tasks), settingsOf({ dayWidthPx: DAY_WIDTH_PX, ...over }, '2026-03-28'))

  // Spec: OC-6, OC-5, ST-3, FR-003
  it('OC-6: GRS places 詳細設計 on another stack than 基本設計', () => {
    const drawn = drawnAt({})
    expect(stackOf(drawn, 2)).toBeDefined()
    expect(stackOf(drawn, 2)).not.toBe(stackOf(drawn, 1))
  })

  // Spec: IMPS-1949, OC-6, FR-049
  it('IMPS-1949: S-228 off leaves 基本設計 and 詳細設計 on their stacks', () => {
    const shown = drawnAt({})
    const hidden = drawnAt(ACTUAL_OFF)
    expect([stackOf(hidden, 1), stackOf(hidden, 2)]).toEqual([stackOf(shown, 1), stackOf(shown, 2)])
  })
})
