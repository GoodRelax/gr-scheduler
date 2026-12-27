// File: pi-2-pi-5-pi-9-pi-11-published-checks-and-the-history-step.test: PI-2 / PI-5 / PI-9 / PI-11 spec-only tests: isThemeHue, isThinLineShape, heightToNextTaskGroupOf, isDayType, takeHistoryStep.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import { isThemeHue } from '../../src/entity/document-model/document-settings/document-settings'
import {
  emptyHistory,
  historyWithStep,
  nextStep,
  previousStep,
  type EditHistory,
} from '../../src/entity/document-model/edit-history/edit-history'
import {
  heightToNextTaskGroupOf,
  isThinLineShape,
  type ShapeKind,
} from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { isDayType } from '../../src/use-case/edit-document/edit-document'
import { takeHistoryStep, type ChangeStep, type HeldDocument } from '../../src/use-case/undo-edit/undo-edit'
import { bare, specTable } from '../contract/spec-table'

const SPEC = join(process.cwd(), 'docs', 'spec')
const SETTINGS_TABLE = readRepoFile(join(SPEC, '_assets', 'tbl-settings.md'), 'utf8')
const ERD_DETAIL = readRepoFile(join(SPEC, '_assets', 'fig-erd-detail.md'), 'utf8')
const REQUIREMENTS = readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8')

interface PublishedRow {
  readonly id: string
  readonly members: readonly { readonly name?: string; readonly note?: { readonly ja?: readonly string[] } }[]
}

const PUBLISHED = JSON.parse(readRepoFile(join(SPEC, '_source', 'published-entries.json'), 'utf8')) as {
  readonly rows: readonly PublishedRow[]
}

/** @purity pure */
function noteOf(rowId: string, name: string): string {
  const member = PUBLISHED.rows.find((row) => row.id === rowId)?.members.find((one) => one.name === name)
  if (member === undefined) throw new Error(`premise: ${rowId} publishes ${name}`)
  return (member.note?.ja ?? []).join('')
}

// Spec: PI-2, PI-5, PI-9, PI-11, S-73, S-176, AT-73, FR-031, IMPS-204
const PI_2_THEME_HUE = '値がテーマ色相の名（`S-73`）か。'
const PI_5_THIN = '形が線だけの形（`--->` と端点スパン）か（表 T-012）。'
const PI_5_HEIGHT = 'タスクグループ 1 つ分の縦の長さ —— 次のタスクグループの上端まで、最後のものは自分の高さ。'
const PI_9_DAY_TYPE = '数が曜日の種類（1 〜 7、1 は日曜、`AT-73`）か。'
const PI_11_STEP = '編集の履歴を 1 歩、前か後ろへ動かす —— 動いた先の文書と、その歩みの命令。'
const PI_11_NONE = 'その向きに歩みが無ければ `null`。'
const S_176_PITCH = '次のタスクグループの上端までの距離であり、最後のタスクグループは自身の帯'
const AT_73_RANGE = '`1` が日曜で、土曜の `7` まで 1 ずつ増える'
const AT_73_NO_ZERO = 'は例外日を表すので本列は採らない'
const FR_031_UNDO = '作成者が「元に戻す」を求めたとき、`GRS` は、直前の編集を元に戻すこと。'
const IMPS_204_REDO = '`GRS` は、元に戻した編集をやり直せるようにすること。'

const THIN_NOTATIONS: readonly string[] = ['--->', '*----*']

/** @purity pure */
function themeHueNamesOfS73(): readonly string[] {
  const line = SETTINGS_TABLE.split('\n').find((one) => one.startsWith('| S-73 |'))
  if (line === undefined) throw new Error('premise: table T-203 holds S-73')
  const valueCell = line.split('|')[3] ?? ''
  return [...valueCell.matchAll(/'([A-Za-z]+)'/g)].map((found) => found[1] ?? '')
}

/** @purity pure */
function shapesOfT012(): readonly { readonly notation: string; readonly kind: ShapeKind }[] {
  return specTable('T-012').rows.map((row) => {
    const value = /'([A-Za-z]+)'/.exec(row.by['値'] ?? '')?.[1]
    return { notation: bare(row.by['表記'] ?? ''), kind: (value ?? 'milestone') as ShapeKind }
  })
}

describe('PI-2 / PI-5 / PI-9 / PI-11: the rows the specification states', () => {
  it('the published rows and the manuscripts hold the sentences these cases read', () => {
    expect(noteOf('PI-2', 'isThemeHue')).toContain(PI_2_THEME_HUE)
    expect(noteOf('PI-5', 'isThinLineShape')).toContain(PI_5_THIN)
    expect(noteOf('PI-5', 'heightToNextTaskGroupOf')).toContain(PI_5_HEIGHT)
    expect(noteOf('PI-9', 'isDayType')).toContain(PI_9_DAY_TYPE)
    expect(noteOf('PI-11', 'takeHistoryStep')).toContain(PI_11_STEP)
    expect(noteOf('PI-11', 'takeHistoryStep')).toContain(PI_11_NONE)
    expect(SETTINGS_TABLE).toContain(S_176_PITCH)
    expect(ERD_DETAIL).toContain(AT_73_RANGE)
    expect(ERD_DETAIL).toContain(AT_73_NO_ZERO)
    expect(REQUIREMENTS).toContain(FR_031_UNDO)
    expect(REQUIREMENTS).toContain(IMPS_204_REDO)
  })
})

// Spec: PI-2, S-73
describe('PI-2 isThemeHue: a value is a theme hue name of S-73', () => {
  it('takes each of the ten names S-73 lists', () => {
    const names = themeHueNamesOfS73()
    expect(names).toHaveLength(10)
    for (const name of names) expect(isThemeHue(name)).toBe(true)
  })

  it('refuses a name S-73 does not list, a case change, an empty string and a value that is not a string', () => {
    for (const value of ['teal', 'Blue', 'BLUE', ' blue', '', 'toString', 'constructor', '__proto__', 210, null, undefined, {}, ['blue']]) {
      expect(isThemeHue(value)).toBe(false)
    }
  })
})

// Spec: PI-5, T-012
describe('PI-5 isThinLineShape: the line-only shapes of table T-012 (`--->` and the end-point span)', () => {
  it('answers true for exactly the rows whose notation is a line, and false for the rest of T-012', () => {
    const shapes = shapesOfT012()
    expect(shapes.length).toBeGreaterThanOrEqual(5)
    for (const shape of shapes) expect(isThinLineShape(shape.kind)).toBe(THIN_NOTATIONS.includes(shape.notation))
  })

  it('names the two thin shapes and none of the others', () => {
    expect((['rectangle', 'chevron', 'arrow', 'dumbbell', 'milestone'] as const).filter((kind) => isThinLineShape(kind))).toEqual([
      'arrow',
      'dumbbell',
    ])
  })
})

// Spec: PI-5, S-176
describe('PI-5 heightToNextTaskGroupOf: to the next task group top, or the own band for the last', () => {
  it('measures to the top of the next task group, the gap below included', () => {
    const top = { taskGroupId: 'a', y: 100, height: 24 }
    expect(heightToNextTaskGroupOf(top, { taskGroupId: 'b', y: 130, height: 40 })).toBe(30)
    expect(heightToNextTaskGroupOf(top, { taskGroupId: 'b', y: 124, height: 40 })).toBe(24)
  })

  it('the last task group measures its own band', () => {
    expect(heightToNextTaskGroupOf({ taskGroupId: 'z', y: 300, height: 48 }, undefined)).toBe(48)
  })
})

// Spec: PI-9, AT-73
describe('PI-9 isDayType: a number is a day type of AT-73 (1 to 7, 1 is Sunday)', () => {
  it('takes every whole number from 1 to 7', () => {
    for (const dayType of [1, 2, 3, 4, 5, 6, 7]) expect(isDayType(dayType)).toBe(true)
  })

  it('refuses 0 (an exception day), numbers past either end, fractions and non-numbers', () => {
    for (const value of [0, 8, -1, 1.5, 6.999, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(isDayType(value)).toBe(false)
    }
  })
})

const LIMITS = { maxSteps: 10, maxTotalSizeBytes: 1_000_000 }

/** @purity pure */
function documentNamed(name: string): Document {
  return { name } as unknown as Document
}

const D0 = documentNamed('before both edits')
const D1 = documentNamed('after the first edit')
const D2 = documentNamed('after the second edit')

// Why: a step holds the document before its edit and the commands of the edit, as the edit road records it.
/** @purity pure */
function heldAfterTwoEdits(): HeldDocument {
  let history: EditHistory<ChangeStep> = emptyHistory()
  history = historyWithStep(history, { document: D0, commands: ['createTask'] }, 1, LIMITS)
  history = historyWithStep(history, { document: D1, commands: ['moveTask', 'setTaskName'] }, 1, LIMITS)
  return { document: D2, history }
}

// Spec: PI-11, PI-12, FR-031, IMPS-204
describe('PI-11 takeHistoryStep: one step of the edit history back or forward, or null when there is none', () => {
  it('a step back answers the document before the last edit and that edit\'s commands', () => {
    const stepped = takeHistoryStep(heldAfterTwoEdits(), previousStep)
    expect(stepped?.next.document).toBe(D1)
    expect(stepped?.commands).toEqual(['moveTask', 'setTaskName'])
  })

  it('a step forward after a step back answers the document the step back left, with the same commands', () => {
    const back = takeHistoryStep(heldAfterTwoEdits(), previousStep)
    if (back === null) throw new Error('premise: a step back exists')
    const forward = takeHistoryStep(back.next, nextStep)
    expect(forward?.next.document).toBe(D2)
    expect(forward?.commands).toEqual(['moveTask', 'setTaskName'])
  })

  it('two steps back reach the first document, and a third finds no step', () => {
    const first = takeHistoryStep(heldAfterTwoEdits(), previousStep)
    if (first === null) throw new Error('premise: a first step back exists')
    const second = takeHistoryStep(first.next, previousStep)
    expect(second?.next.document).toBe(D0)
    expect(second?.commands).toEqual(['createTask'])
    if (second === null) throw new Error('premise: a second step back exists')
    expect(takeHistoryStep(second.next, previousStep)).toBeNull()
  })

  it('answers null forward when nothing was stepped back, and both ways on an empty history', () => {
    expect(takeHistoryStep(heldAfterTwoEdits(), nextStep)).toBeNull()
    const empty: HeldDocument = { document: D0, history: emptyHistory() }
    expect(takeHistoryStep(empty, previousStep)).toBeNull()
    expect(takeHistoryStep(empty, nextStep)).toBeNull()
  })
})
