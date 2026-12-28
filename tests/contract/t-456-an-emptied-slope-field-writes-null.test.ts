// File: t-456-an-emptied-slope-field-writes-null.test: DFC-3703 spec-only cases: FR-075 table T-456 (IMPS-1907, IMPS-1908, IMPS-2119, IMPS-2120) and SCN-190 to SCN-192 -- the PR-14 and PR-57 fields read and spell one length, and an emptied one sets the end back to unset.

import { describe, expect, it } from 'vitest'

import type { PropertyFieldKey } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Task } from '../../src/entity/document-model/schedule/schedule'
import { editTask } from '../../src/use-case/edit-document/edit-task'
import { commandsOf, controlsOf, documentOf, fieldOf, panelOf, taskItem, taskOf } from './cr-606-stage'

// Why: the name a task group made on the fly would get; no task group is made here.
const DEFAULT_TASK_GROUP_NAME = 'Task group'

const UID = 7
// Spec: TX-13
const DAY = 1440
const HOUR = 60
const SLOPED = documentOf({
  tasks: [
    taskOf(UID, {
      start: '2026-04-06T00:00:00',
      finish: '2026-04-24T00:00:00',
      grs: { startSlopeElapsedMinutes: DAY + 12 * HOUR, finishSlopeElapsedMinutes: DAY },
    }),
  ],
})

type SlopeRow = 'PR-14' | 'PR-57'

const slopeControls = (row: SlopeRow | 'PR-5', document = SLOPED) =>
  controlsOf({ ...panelOf(document, taskItem(UID)), fields: [fieldOf(panelOf(document, taskItem(UID)), row)] })

const slopeKeyOf = (row: SlopeRow): PropertyFieldKey | undefined => slopeControls(row)[0]?.key

// Why: the commit goes through the panel's translator and the edit, as a person's Enter does; the stored Task is read back.
const committed = (row: SlopeRow, text: string): Task => {
  const key = slopeKeyOf(row)
  if (key === undefined) throw new Error('premise: the entrance is drawn')
  let document = SLOPED
  for (const command of commandsOf(SLOPED, { row, key, text })) {
    const result = editTask(document, command as never, DEFAULT_TASK_GROUP_NAME)
    if (!result.ok) throw new Error(`the commit was refused: ${JSON.stringify(result.refusals)}`)
    document = result.document
  }
  const task = document.scheduleData.tasks?.find((one) => one.uid === UID)
  if (task === undefined) throw new Error('premise: the task stays')
  return task
}

const slopesOf = (task: Task) => ({ start: task.grs.startSlopeElapsedMinutes ?? null, finish: task.grs.finishSlopeElapsedMinutes ?? null })

const STOOD = { start: DAY + 12 * HOUR, finish: DAY }

describe('T-456 IMPS-1907 / IMPS-1908 -- a slope field emptied and committed writes null, not 0', () => {
  // Spec: IMPS-2119, IMPS-53
  it.each(['PR-14', 'PR-57'] as const)('IMPS-2119 / IMPS-53: %s shows one text entrance as wide as the actual duration', (row) => {
    expect(slopeControls(row).map((one) => one.kind)).toEqual(['text'])
    expect(slopeControls(row)[0]?.widthInFontSizes).toBe(slopeControls('PR-5')[0]?.widthInFontSizes)
  })

  // Spec: IMPS-1907, IMPS-1908
  it.each([
    ['PR-14', { ...STOOD, start: null }],
    ['PR-57', { ...STOOD, finish: null }],
  ] as const)('IMPS-1907 / IMPS-1908: %s emptied leaves its end unset (null), the other end as it was', (row, after) => {
    expect(slopesOf(committed(row, ''))).toEqual(after)
  })

  // Spec: IMPS-1908
  it.each(['0', '0m', '0h'])('IMPS-1908: a field committed as "%s" stores the explicit 0, unlike the emptied one', (text) => {
    expect(slopesOf(committed('PR-14', text))).toEqual({ ...STOOD, start: 0 })
  })
})

describe('T-456 IMPS-2119 / IMPS-2120 -- one length in the d / h / m spelling of TX-13', () => {
  // Spec: TX-13, IMPS-2119
  it.each([
    ['1d 2h 30m', DAY + 2 * HOUR + 30],
    ['30h', 30 * HOUR],
    ['2', 2 * DAY],
    ['2D', 2 * DAY],
  ])('IMPS-2119: "%s" is written in minutes', (text, minutes) => {
    expect(slopesOf(committed('PR-14', text))).toEqual({ ...STOOD, start: minutes })
  })

  // Spec: IMPS-2119
  it.each(['1d 2x', '1.5', '30min', '-1h', '1d 12h'])('IMPS-2119: "%s" writes nothing', (text) => {
    expect(commandsOf(SLOPED, { row: 'PR-14', key: slopeKeyOf('PR-14') as PropertyFieldKey, text })).toEqual([])
  })

  // Spec: IMPS-2120, SCN-191
  it('IMPS-2120: with the time of day hidden a fraction shows spelled, and whole days as a number with the unit word', () => {
    const shown = (row: SlopeRow) => ({ text: slopeControls(row)[0]?.text, unit: fieldOf(panelOf(SLOPED, taskItem(UID)), row).unit })
    expect(shown('PR-14')).toEqual({ text: '1d 12h', unit: undefined })
    expect(shown('PR-57')).toEqual({ text: '1', unit: '日' })
  })

  // Spec: TX-13
  it('TX-13: an unset slope shows an empty field, not 0h', () => {
    const unset = documentOf({ tasks: [taskOf(UID, { start: '2026-04-06T00:00:00', finish: '2026-04-24T00:00:00', grs: {} })] })
    expect(slopeControls('PR-14', unset).map((one) => one.text)).toEqual([''])
  })
})
