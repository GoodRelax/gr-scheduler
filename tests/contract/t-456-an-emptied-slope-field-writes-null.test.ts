// File: t-456-an-emptied-slope-field-writes-null.test: DFC-3703 spec-only cases: FR-075 table T-456 (IMPS-1907, IMPS-1908) -- emptying the PR-14 slope field sets the end back to unset.

import { describe, expect, it } from 'vitest'

import type { PropertyFieldKey } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Task } from '../../src/entity/document-model/schedule/schedule'
import { editTask } from '../../src/use-case/edit-document/edit-task'
import { commandsOf, controlsOf, documentOf, fieldOf, panelOf, taskItem, taskOf } from './cr-606-stage'

// Why: the name a task group made on the fly would get; no task group is made here.
const DEFAULT_TASK_GROUP_NAME = 'Task group'

const UID = 7
const SLOPED = documentOf({
  tasks: [
    taskOf(UID, {
      start: '2026-04-06T00:00:00',
      finish: '2026-04-24T00:00:00',
      grs: { startSlopeCalendarDays: 3, finishSlopeCalendarDays: 5 },
    }),
  ],
})

const slopeKeys = (): readonly PropertyFieldKey[] =>
  controlsOf({ ...panelOf(SLOPED, taskItem(UID)), fields: [fieldOf(panelOf(SLOPED, taskItem(UID)), 'PR-14')] }).map((one) => one.key)

// Why: the commit goes through the panel's translator and the edit, as a person's Enter does; the stored Task is read back.
const committed = (key: PropertyFieldKey | undefined, text: string): Task => {
  if (key === undefined) throw new Error('premise: the entrance is drawn')
  let document = SLOPED
  for (const command of commandsOf(SLOPED, { row: 'PR-14', key, text })) {
    const result = editTask(document, command as never, DEFAULT_TASK_GROUP_NAME)
    if (!result.ok) throw new Error(`the commit was refused: ${JSON.stringify(result.refusals)}`)
    document = result.document
  }
  const task = document.scheduleData.tasks?.find((one) => one.uid === UID)
  if (task === undefined) throw new Error('premise: the task stays')
  return task
}

describe('T-456 IMPS-1907 / IMPS-1908 -- the PR-14 field emptied and committed writes null, not 0', () => {
  it('premise: PR-14 shows two entrances, the fade in and the fade out', () => {
    expect(slopeKeys()).toHaveLength(2)
  })

  // Spec: IMPS-1907, IMPS-1908
  it.each([
    [0, 'startSlopeCalendarDays', 'finishSlopeCalendarDays', 5],
    [1, 'finishSlopeCalendarDays', 'startSlopeCalendarDays', 3],
  ] as const)('IMPS-1907 / IMPS-1908: entrance %i emptied leaves %s unset (null), the other end as it was', (index, emptied, kept, keptValue) => {
    const grs = committed(slopeKeys()[index], '').grs as unknown as Readonly<Record<string, unknown>>
    expect(grs[emptied] ?? null, `${emptied} reads null`).toBeNull()
    expect(grs[kept]).toBe(keptValue)
  })

  // Spec: IMPS-1908
  it('IMPS-1908: a field committed as "0" stores the explicit 0, unlike the emptied one', () => {
    const grs = committed(slopeKeys()[0], '0').grs as unknown as Readonly<Record<string, unknown>>
    expect(grs['startSlopeCalendarDays']).toBe(0)
  })
})
