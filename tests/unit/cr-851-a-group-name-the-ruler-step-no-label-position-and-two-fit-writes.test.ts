// File: cr-851-a-group-name-the-ruler-step-no-label-position-and-two-fit-writes.test: CR-851 spec-only cases for rows no test named after the beta reshape: IMPS-176, IMPS-704, IMPS-1925, IMPS-220.

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/json-codec'
import { commandFromInput } from '../../src/adapter/input-command-translator/input-command-translator'
import type { Document } from '../../src/entity/document-model/document/document'
import type { DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import { rulerTierOf } from '../../src/entity/layout-engine/schedule-layout/time-axis'
import {
  commandsOf,
  contextOf,
  documentOf,
  fieldOf,
  GROUP_ID,
  panelOf,
  recordOf,
  taskItem,
  taskOf as panelTaskOf,
} from '../contract/cr-606-stage'
import { unbroken } from '../contract/spec-table'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'
import { REQUIREMENTS, numberIn, rowOf, taskGroupDocument, taskOf as fileTaskOf } from './cr-541-stage'

// Spec: IMPS-176, IMPS-704, IMPS-706, IMPS-1925, IMPS-220
const IMPS_176 = '`GRS` は、タスクグループ名（`_assets/fig-erd-detail.md` の `AT-53`）もプロパティパネルで編集できるようにすること。'
const IMPS_704 = 'ラベルが 1 刻みに収まらない倍率の間、`GRS` は段階そのものを 1 つ粗いほうへ置くこと。'
const IMPS_706 = '判定式は `pxPerDay ÷ (実効フォントサイズ ÷ `S-8`) ≧ しきい値` とする。'
const IMPS_706_DRAWN = '⚠️ 1 日あたりの表示幅と実効フォントサイズは、どちらも `FR-039` の表示の倍率の描く比を掛けたあとの値である'
const IMPS_1925 = '`GRS` は、名称ラベルの位置を人が指定する手段を持たないこと。'
const IMPS_220 = '全体表示を 1 回押したとき、`GRS` は、押下を 2 つの書き込みに分けて行うこと。'
// Spec: CM-107
const CM_107_NAME = '`set`（書けるプロパティ）: `/name`（`AT-53`）'

describe('CR-851 rows premise -- the clauses these cases quote still stand', () => {
  it.each([
    ['IMPS-176', IMPS_176],
    ['IMPS-704', IMPS_704],
    ['IMPS-706', IMPS_706],
    ['IMPS-706 drawn', IMPS_706_DRAWN],
    ['IMPS-1925', IMPS_1925],
    ['IMPS-220', IMPS_220],
  ])('%s reads as quoted', (_id, clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })

  it('T-108 CM-107 editTaskGroup writes /name (AT-53)', () => {
    expect(Object.values(rowOf('T-108', 'CM-107').by).some((cell) => unbroken(cell).includes(CM_107_NAME))).toBe(true)
  })
})

describe(`IMPS-176 -- ${IMPS_176}`, () => {
  const document = documentOf({ tasks: [panelTaskOf(1)] })
  const nameFieldOf = (doc: Document) => fieldOf(panelOf(doc, null, [GROUP_ID]), 'AT-53')

  it('the task group panel shows the name of the task group in an editable field', () => {
    const name = document.scheduleData.taskGroups?.find((one) => one.id === GROUP_ID)?.name
    const field = nameFieldOf(document)
    expect(field.isEditable).toBe(true)
    expect(field.controls).toHaveLength(1)
    expect(field.controls[0]?.text).toBe(name)
  })

  it('a typed name becomes one editTaskGroup command that sets /name of that task group', () => {
    const control = nameFieldOf(document).controls[0]
    if (control === undefined) throw new Error('premise: the name field takes text')
    const commands = commandsOf(document, { row: 'AT-53', key: control.key, text: 'Renamed group' })
    expect(commands).toHaveLength(1)
    const command = recordOf(commands[0]!)
    expect(command['type']).toBe('editTaskGroup')
    expect(command['taskGroupId']).toBe(GROUP_ID)
    expect(JSON.stringify(command['set'])).toContain('Renamed group')
  })
})

// Spec: S-8, S-3, S-83, S-84, S-85, S-577
const S_8 = numberIn(rowOf('T-201', 'S-8').by['既定値'] ?? '')
const thresholdOf = (id: string): number => numberIn(rowOf('T-205', id).by['既定'] ?? '')
// Why: S-3 is derived, not stored (its row sits in the not-stored table T-201); its value cell spells the three steps "S = 11.25 / M = 13.125 / L = 15".
const rulerFontOf = (step: 'S' | 'M' | 'L'): number => {
  const cell = Object.values(rowOf('T-201', 'S-3').by).map(unbroken).find((one) => one.includes('M = '))
  const found = new RegExp(`${step} = (\\d+(?:\\.\\d+)?)`).exec(cell ?? '')
  if (found === null) throw new Error(`premise: S-3 spells the ${step} ruler font`)
  return Number(found[1])
}
const PRESET_OF_STEP = { S: 'small', M: 'medium', L: 'large' } as const

const settingsAt = (step: 'S' | 'M' | 'L', isTimeOfDayVisible: boolean): DocumentSettings => {
  const base = documentOf({ tasks: [panelTaskOf(1)] }).documentSettings as DocumentSettings
  return { ...base, displayScaleRatio: 1, fontSizePreset: PRESET_OF_STEP[step], isTimeOfDayVisible } as DocumentSettings
}

type Tier = ReturnType<typeof rulerTierOf>
// Spec: TM-1, TM-2, TM-3, TM-4, TM-5
const STEPS: readonly { readonly threshold: string; readonly coarser: Tier; readonly finer: Tier; readonly timed: boolean }[] = [
  { threshold: 'S-83', coarser: 'year', finer: 'yearMonth', timed: false },
  { threshold: 'S-84', coarser: 'yearMonth', finer: 'yearMonthWeek', timed: false },
  { threshold: 'S-85', coarser: 'yearMonthWeek', finer: 'yearMonthDayWeekday', timed: false },
  { threshold: 'S-577', coarser: 'yearMonthDayWeekday', finer: 'dayHour', timed: true },
]
const JUST_BELOW = 0.999
// Why: the border is worked out here in floating point, one rounding away from the one the ruler works out.
const ON_THE_BORDER = 1 + 1e-12

describe(`IMPS-704 / IMPS-706 -- ${IMPS_704}`, () => {
  it('premise: S-8 is 7.5px and the ruler fonts are 11.25 / 13.125 / 15', () => {
    expect(S_8).toBe(7.5)
    expect([rulerFontOf('S'), rulerFontOf('M'), rulerFontOf('L')]).toEqual([11.25, 13.125, 15])
  })

  for (const step of ['S', 'M', 'L'] as const) {
    describe(`font step ${step}`, () => {
      it.each(STEPS)('at $threshold the labels fit and the ruler is $finer; just below it is one step coarser, $coarser', (row) => {
        const settings = settingsAt(step, row.timed)
        const border = thresholdOf(row.threshold) * (rulerFontOf(step) / S_8)
        expect(rulerTierOf(border * ON_THE_BORDER, settings)).toBe(row.finer)
        expect(rulerTierOf(border * JUST_BELOW, settings)).toBe(row.coarser)
      })
    })
  }

  // Spec: FR-017, S-577
  it('with the time of day hidden there is no hour step: far above S-577 the ruler stays on the day step', () => {
    const settings = settingsAt('M', false)
    expect(rulerTierOf(thresholdOf('S-577') * 4, settings)).toBe('yearMonthDayWeekday')
  })
})

// Why: no T-016 row and no CM row writes a label position; FR-109 alone places the label.
const LABEL_POSITION = /label/i

describe(`IMPS-1925 -- ${IMPS_1925}`, () => {
  const document = documentOf({ tasks: [panelTaskOf(1), panelTaskOf(2, { milestone: true })] })

  it.each([
    ['a task', 1],
    ['a milestone', 2],
  ])('the Properties Panel of %s offers no field that places the name label', (_name, uid) => {
    const columns = panelOf(document, taskItem(uid)).fields.flatMap((field) =>
      field.controls.map((control) => String((control.key as { readonly column?: string }).column ?? '')))
    expect(columns.filter((column) => LABEL_POSITION.test(column))).toEqual([])
  })

  // Why: the file ids must be uuids (T-052), which the panel stage's 'g1' is not.
  const FILE_GROUP = '00000000-0000-4000-8000-000000000001'
  const fileOf = (): any => {
    const raw = taskGroupDocument([{ id: FILE_GROUP, parentId: null }]) as any
    raw.scheduleData.tasks = [fileTaskOf(1, { grs: { taskGroupId: FILE_GROUP } })]
    return raw
  }

  it('premise: the same file without the extra key opens', () => {
    expect(documentFromJson(JSON.stringify(grsJsonFileOf(fileOf()))).ok).toBe(true)
  })

  it.each([
    ['grs', { labelPosition: 'left' }],
    ['grs.style', { labelPosition: 'left' }],
  ])('a GRS JSON file whose task holds a label position under %s does not open', (where, extra) => {
    const raw = fileOf()
    const task = raw.scheduleData.tasks[0]
    if (where === 'grs') Object.assign(task.grs, extra)
    else task.grs.style = { ...(task.grs.style ?? {}), ...extra }
    expect(documentFromJson(JSON.stringify(grsJsonFileOf(raw))).ok).toBe(false)
  })
})

const NO_MODS = { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false }

describe(`IMPS-220 / SK-18 -- ${IMPS_220}`, () => {
  it('pressing F (the Fit entrance IC-10) is one document change made of two writes', () => {
    const document = documentOf({ tasks: [panelTaskOf(1)] })
    const action = commandFromInput({ kind: 'key', key: 'F', modifiers: NO_MODS } as never, contextOf(document)).action as any
    expect(action?.kind).toBe('changeDocument')
    expect(action.writes).toHaveLength(2)
  })
})
