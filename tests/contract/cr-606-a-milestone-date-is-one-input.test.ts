// File: cr-606-a-milestone-date-is-one-input.test: CR-606 spec-only cases: a milestone's planned date and actual date are ONE input each (T-016 oneInput);

import { describe, expect, it } from 'vitest'

import type { PropertyControl } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { editDocument, type DocumentCommand } from '../../src/use-case/edit-document/edit-document'
import type { SettingsLimits } from '../../src/use-case/edit-document/edit-document-settings'
import {
  PROPERTY_ITEMS_TABLE,
  REQUIREMENTS,
  T_016,
  commandsOf,
  documentOf,
  fieldOf,
  panelOf,
  recordOf,
  taskItem,
  taskOf,
  visualOf,
} from './cr-606-stage'

// Spec: PR-35, PR-36
const PLANNED_ONE_INPUT = '1 つの入力で `start` と `finish` へ同じ日を書く（表 T-108 の `CM-105`）'
const ACTUAL_ONE_INPUT =
  '1 つの入力で `actualStart` と `actualFinish` へ同じ日を書き、表 T-019 の `PA-5`（完了）に置く。'
const ACTUAL_EMPTIED = '空にしたときは両方を空にして `PA-1`（未着手）に置く（どちらも 表 T-108 の `CM-13`）'
const PLANNED_EMPTIED = '空のまま確定したときの扱いは `FR-006` の `start` ／ `finish` の欄と同じ'
// Spec: FR-006
const FR_006_EMPTIED =
  '`start` か `finish` の欄を空のまま確定したとき、`GRS` は、値を書かないこと。`start` か `finish` の欄を空のまま確定したとき、`GRS` は、欄を元の値へ戻すこと。'

const DAY_KIND = '日時'

describe('CR-606 premise -- the clauses these cases quote still stand', () => {
  it.each([PLANNED_ONE_INPUT, ACTUAL_ONE_INPUT, ACTUAL_EMPTIED, PLANNED_EMPTIED])('table T-016 holds %s', (clause) => {
    expect(PROPERTY_ITEMS_TABLE).toContain(clause)
  })

  it('FR-006 holds the emptied-date rule', () => {
    expect(REQUIREMENTS).toContain(FR_006_EMPTIED)
  })
})

// Spec: T-016
const ONE_INPUT_ROWS = T_016.filter((one) => one.oneInput === true)
const rowOfColumns = (columns: readonly string[]): string => {
  const found = ONE_INPUT_ROWS.find((one) => one.columns.join(',') === columns.join(','))
  if (found === undefined) throw new Error(`T-016 has no oneInput row over ${columns.join(' / ')}`)
  return found.id
}
const PLANNED_ROW = rowOfColumns(['start', 'finish'])
const ACTUAL_ROW = rowOfColumns(['actualStart', 'actualFinish'])

const OPEN = 1
const DONE = 2
const SAME_DAY = '2026-04-08T08:00:00'

const MILESTONES = documentOf({
  tasks: [
    taskOf(OPEN, { milestone: true, start: SAME_DAY, finish: SAME_DAY }),
    taskOf(DONE, {
      milestone: true,
      start: SAME_DAY,
      finish: SAME_DAY,
      actualStart: SAME_DAY,
      actualFinish: SAME_DAY,
      percentComplete: 100,
    }),
  ],
  visuals: [
    visualOf(OPEN, { milestoneShape: 'diamond' }),
    visualOf(DONE, { milestoneShape: 'diamond' }),
  ],
})

const theOneInputOf = (document: Document, uid: number, row: string): PropertyControl => {
  const field = fieldOf(panelOf(document, taskItem(uid)), row)
  expect(field.controls, `${row} draws one input`).toHaveLength(1)
  return field.controls[0] as PropertyControl
}

const committed = (uid: number, row: string, text: string): readonly DocumentCommand[] => {
  const control = theOneInputOf(MILESTONES, uid, row)
  return commandsOf(MILESTONES, { row, key: control.key, text })
}

const dayPart = (value: unknown): string => String(value).slice(0, 10)

const LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }

describe('T-016 oneInput -- the manuscript rows', () => {
  it('two oneInput rows, each with exactly one input kind, a date, shown for milestones', () => {
    expect(ONE_INPUT_ROWS.map((one) => one.id).sort()).toEqual([PLANNED_ROW, ACTUAL_ROW].sort())
    for (const item of ONE_INPUT_ROWS) {
      expect(item.inputKinds, item.id).toEqual([DAY_KIND])
      expect(item.shownFor, item.id).toBe('milestone')
    }
  })

  // Spec: IMPS-28
  it.each([
    ['planned', PLANNED_ROW],
    ['actual', ACTUAL_ROW],
  ] as const)('the %s date of a milestone is one date input', (_name, row) => {
    expect(theOneInputOf(MILESTONES, OPEN, row).kind).toBe('date')
  })
})

describe(`T-016 ${PLANNED_ROW} -- ${PLANNED_ONE_INPUT}`, () => {
  const DAY = '2026-04-24'

  it('one CM-105 editTask with start = finish on the typed day', () => {
    const commands = committed(OPEN, PLANNED_ROW, DAY)
    expect(commands.map((one) => recordOf(one)['type'])).toEqual(['editTask'])
    const command = recordOf(commands[0] as DocumentCommand)
    expect(command['taskUid']).toBe(OPEN)
    const set = command['set'] as Readonly<Record<string, unknown>>
    expect(set['start']).toBe(set['finish'])
    expect(dayPart(set['start'])).toBe(DAY)
  })

  it('the command is accepted and leaves the milestone on one day', () => {
    const command = committed(OPEN, PLANNED_ROW, DAY)[0] as DocumentCommand
    const result = editDocument(MILESTONES, command, LIMITS, 'row')
    expect(result.ok, JSON.stringify(result)).toBe(true)
    if (!result.ok) return
    const task = (result.document.scheduleData.tasks ?? []).find((one) => one.uid === OPEN)
    expect(dayPart(task?.start)).toBe(DAY)
    expect(task?.start).toBe(task?.finish)
  })

  it(`${PLANNED_EMPTIED} -- ${FR_006_EMPTIED}: emptied, nothing is written`, () => {
    expect(committed(OPEN, PLANNED_ROW, '')).toEqual([])
  })
})

describe(`T-016 ${ACTUAL_ROW} -- ${ACTUAL_ONE_INPUT}`, () => {
  const DAY = '2026-04-15'

  it('one CM-13 setTaskProgressStatus at PA-5 with actualStart and actualFinish on the typed day', () => {
    const commands = committed(OPEN, ACTUAL_ROW, DAY)
    expect(commands.map((one) => recordOf(one)['type'])).toEqual(['setTaskProgressStatus'])
    const command = recordOf(commands[0] as DocumentCommand)
    expect(command['taskUid']).toBe(OPEN)
    const place = command
    expect(place['progressStatus']).toBe('finished')
    expect(dayPart(place['actualStart'])).toBe(DAY)
    expect(dayPart(place['actualFinish'])).toBe(DAY)
  })

  it('a milestone already done moves to the new day, still PA-5', () => {
    const commands = committed(DONE, ACTUAL_ROW, DAY)
    expect(commands.map((one) => recordOf(one)['type'])).toEqual(['setTaskProgressStatus'])
    const place = recordOf(commands[0] as DocumentCommand)
    expect(place['progressStatus']).toBe('finished')
    expect(dayPart(place['actualStart'])).toBe(DAY)
    expect(dayPart(place['actualFinish'])).toBe(DAY)
  })

  it(`${ACTUAL_EMPTIED} -- emptied on a done milestone: CM-13 at PA-1`, () => {
    const commands = committed(DONE, ACTUAL_ROW, '')
    expect(commands.map((one) => recordOf(one)['type'])).toEqual(['setTaskProgressStatus'])
    const command = recordOf(commands[0] as DocumentCommand)
    expect(command['taskUid']).toBe(DONE)
    expect(command['progressStatus']).toBe('notStarted')
  })

  // Spec: IMPS-387
  it('the PA-5 command is accepted and leaves actualStart and actualFinish on one day', () => {
    const command = committed(OPEN, ACTUAL_ROW, DAY)[0] as DocumentCommand
    const result = editDocument(MILESTONES, command, LIMITS, 'row')
    expect(result.ok, JSON.stringify(result)).toBe(true)
    if (!result.ok) return
    const task = (result.document.scheduleData.tasks ?? []).find((one) => one.uid === OPEN)
    expect(dayPart(task?.actualStart)).toBe(DAY)
    expect(dayPart(task?.actualFinish)).toBe(DAY)
  })
})
