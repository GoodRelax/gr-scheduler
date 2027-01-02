// File: uf-277-converted-within-range.test: UF-277 spec-only tests: a merge converts once, and a task pushed out of range drops under RS-50 (IMPS-764, FR-341).

import { describe, expect, it } from 'vitest'

// Trap: frame-loop.ts is evaluated before the shell parts; the other order leaves cycle constants undefined.
import '../../src/framework/single-html-shell/frame-loop'
import { convertedWithinRange } from '../../src/framework/single-html-shell/document-open-flow'
import { settingsLimitsOf } from '../../src/framework/single-html-shell/document-write-gate'
import type { Document } from '../../src/entity/document-model/document/document'
import { blankTaskStyle, type Task } from '../../src/entity/document-model/schedule/schedule'
import { HERE_TASK_GROUP, THERE_TASK_GROUP, oneTaskGroupDocument } from '../contract/cr-610-file-flow-stage'

/** @purity pure */
function documentIn(utcOffset: string, group: string, tasks: readonly Partial<Task>[]): Document {
  const base = oneTaskGroupDocument('Plan', group, 1)
  const held = (base.scheduleData.tasks ?? [])[0] as Task
  const rows = tasks.map((one, index) => ({ ...held, uid: index + 11, siblingIndex: index, ...one, grs: { ...held.grs, style: blankTaskStyle(false) } }))
  return { ...base, scheduleData: { ...base.scheduleData, scheduleDataTimeZone: { utcOffset }, tasks: rows, highestIssuedUid: 100 } } as Document
}

const HANDS = { settingsLimitsOf }
const SILENT = { raiseNotification: () => undefined, insertValues: () => undefined }
const PACIFIC = documentIn('+13:00', HERE_TASK_GROUP, [{ name: 'Fix', start: '2027-01-13T09:00:00', finish: '2027-01-15T18:00:00' }])

describe('convertedWithinRange: the merge converts to the current time zone and keeps the accepted range', () => {
  it('Late, which UTC+13:00 would end in 2150, drops by name, and Near lands converted from UTC-12:00', () => {
    const incoming = documentIn('-12:00', THERE_TASK_GROUP, [
      { name: 'Late', start: '2149-12-30T08:00:00', finish: '2149-12-31T20:00:00' },
      { name: 'Near', start: '2027-01-12T09:00:00', finish: '2027-01-12T17:00:00' },
    ])
    const within = convertedWithinRange(HANDS, SILENT, incoming, { current: PACIFIC, choice: 'merge', format: 'grsJson', byteLength: 1 })
    expect(within.refusals).toBeNull()
    expect(within.droppedNames).toEqual(['Late'])
    expect(within.document.scheduleData.tasks?.map((one) => [one.name, one.start])).toEqual([['Near', '2027-01-13T10:00:00']])
  })

  it('a file whose values all stay in range comes back converted, with nothing dropped', () => {
    const incoming = documentIn('-12:00', THERE_TASK_GROUP, [{ name: 'Near', start: '2027-01-12T09:00:00', finish: '2027-01-12T17:00:00' }])
    const within = convertedWithinRange(HANDS, SILENT, incoming, { current: PACIFIC, choice: 'baseline', format: 'grsJson', byteLength: 1 })
    expect([within.refusals, within.droppedNames]).toEqual([null, []])
    expect(within.document.scheduleData.tasks?.[0]?.finish).toBe('2027-01-13T18:00:00')
  })

  it('a project start date the conversion pushes out of range is no task row, so the file is refused, not dropped from', () => {
    const incoming = documentIn('-12:00', THERE_TASK_GROUP, [{ name: 'Near', start: '2027-01-12T09:00:00', finish: '2027-01-12T17:00:00' }])
    const startingOn = (startDate: string) => ({ ...incoming, scheduleData: { ...incoming.scheduleData, project: { ...incoming.scheduleData.project, startDate } } }) as Document
    const landing = { current: PACIFIC, choice: 'merge', format: 'grsJson', byteLength: 1 } as const
    expect(convertedWithinRange(HANDS, SILENT, startingOn('2027-01-12T08:00:00'), landing).refusals, 'in range').toBeNull()
    const within = convertedWithinRange(HANDS, SILENT, startingOn('2149-12-31T20:00:00'), landing)
    expect(within.refusals?.length ?? 0).toBeGreaterThan(0)
  })
})
