// File: dfc-554-gr-17-released-at-or-left-of-the-dummy-keeps-s-129.test: DFC-554: GA-6 released at or left of the dummy day keeps the FR-011 floor day, or is refused by IV-21.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import {
  SETTINGS_CONSTANTS,
  SETTINGS_DEFAULTS,
  type DocumentSettings,
} from '../../src/entity/document-model/document-settings/document-settings'
import {
  blankTaskStyle,
  DEFAULT_CALENDAR_VALUES,
  MINUTES_PER_CALENDAR_DAY,
  type ScheduleData,
  type Task,
  type TaskGroup,
} from '../../src/entity/document-model/schedule/schedule'
import { editTask, type EditResult } from '../../src/use-case/edit-document/edit-document'
import { specTable, unbroken } from './spec-table'
import { percentOfUid } from '../fixtures/actual-to-planned-duration-percent'

const DEFAULT_TASK_GROUP_NAME_FIXTURE = 'fixture default task group name'

const REQUIREMENTS = unbroken(
  readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'),
)

const TASK_COLUMNS = specTable('T-058').rows.filter((row) => row.by['エンティティ'] === '`Task`')

// Spec: IMPS-400
const FR_011_FLOOR =
  '作成者が実績の端を置くとき、`GRS` は実績の最後の日を床の日より前に置かないこと。'

const FR_011_ZERO_LIFTED =
  '`GRS` は、`IMPS-412` が数える長さが 0 になる置き方のうち、実績の終わりの瞬間が `actualStart` の瞬間と同じものを、床の日（時刻を表示している間は `IMPS-401` の床）へ持ち上げること。'

const FR_011_NOT_TO_ZERO =
  '`GRS` は、実績を掴んで 0 稼働日まで縮められるようにしないこと。'

const FR_043_ZERO_ACCEPTED =
  '終了点を開始点の位置まで動かして長さを 0 にしたとき、`GRS` は、長さ 0 の位置を受け入れること。'

const FR_043_ZERO_IS_A_POSITION =
  '`IMPS-450` —— ⚠️ 0 は位置の話である —— 開始日と終了日が同じ日の実績は 1 日であり、0 日ではない（`FR-011`）。'

// Spec: GO-7
const GO_7_PINS_THE_START =
  '作成者がダミーの終了を離したとき、`GRS` は、表 T-240 の `DM-1` の位置を `actualStart` に、離した位置を `actualStop` に一度に置くこと（進行中、`PA-2`、`FR-011`）。' +
  '時刻を表示しない間、`GRS` は、予定開始日の既定の開始時刻を `actualStart` とすること。' +
  '時刻を表示する間、`GRS` は、予定の開始の瞬間を `actualStart` とすること。'

const DM_1_THE_PLAN_START_DAY = '`GRS` は、ダミーを予定の開始日の位置に描くこと。'

// Spec: IMPS-462, IMPS-466
const DURATION_RATIO_FORMULA =
  '予定の期間が正でタスクが着手済みの間、`GRS` は、`round(実績の期間 ÷ 予定の期間 × 100)` を予実期間比とすること。'

// Spec: IV-21
const IV_21_NOT_BELOW_ZERO =
  '`Task.actualStart` と実績の終わりがあるとき、`GRS` は、`FR-011` の `IMPS-412` に従って求めた実績の長さが 0 分以上であることを確かめること。' +
  '`GRS` は、完了したタスクでは `Task.actualFinish` を、進行中か中断中のタスクでは `Task.actualStop` を実績の終わりとすること。'

const cellOf = (tableId: string, specTableRowId: string, heading: string): string => {
  const row = specTable(tableId).rows.find((one) => one.id === specTableRowId)
  if (row === undefined) throw new Error(`table ${tableId} has no row ${specTableRowId}`)
  const cell = row.by[heading]
  if (cell === undefined) throw new Error(`table ${tableId} has no ${heading} column; it has ${Object.keys(row.by).join(', ')}`)
  return cell
}

const isWorkedDay = (iso: string): boolean => {
  const weekday = new Date(`${iso}T00:00:00Z`).getUTCDay()
  return weekday !== 0 && weekday !== 6
}

const dayAfter = (iso: string): string => {
  const at = new Date(`${iso}T00:00:00Z`)
  at.setUTCDate(at.getUTCDate() + 1)
  return at.toISOString().slice(0, 10)
}

// Spec: FR-011
const signedLength = (startIso: string, lastIso: string): number => {
  let count = 0
  if (lastIso < startIso) {
    for (let at = lastIso; at < startIso; at = dayAfter(at)) if (isWorkedDay(at)) count -= 1
    return count
  }
  for (let at = startIso; at <= lastIso; at = dayAfter(at)) {
    if (at === startIso || at === lastIso || isWorkedDay(at)) count += 1
  }
  return count
}

const ymd = (dayOfMonth: number): string => `2026-01-${String(dayOfMonth).padStart(2, '0')}`

const stored = (iso: string): string => `${iso}T00:00:00`

// Why: T-350 writes each side at its own time; the project leaves both default times empty, so S-482 / S-483 stand.
const startSide = (iso: string): string => `${iso}T${DEFAULT_CALENDAR_VALUES['S-482']}`
const finishSide = (iso: string): string => `${iso}T${DEFAULT_CALENDAR_VALUES['S-483']}`

const PLAN_START = ymd(12)
const PLAN_FINISH = ymd(23)
const DUMMY_DAY = PLAN_START

const settingsOf = (): DocumentSettings => {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(SETTINGS_DEFAULTS)) {
    const dot = key.indexOf('.')
    if (dot < 0) {
      out[key] = value
      continue
    }
    const head = key.slice(0, dot)
    const nest = { ...((out[head] as Record<string, unknown>) ?? {}) }
    nest[key.slice(dot + 1)] = value
    out[head] = nest
  }
  return out as unknown as DocumentSettings
}

const notStarted = (): Document =>
  ({
    grsJsonVersion: '2026-11-29T06:07:34Z',
    documentStamp: {
      scheduleDataUpdatedAt: '2026-09-14T00:00:00Z',
      documentUpdatedAt: '2026-09-14T00:00:00Z',
      lastEditedBy: { type: 'user' },
    },
    documentSettings: settingsOf(),
    scheduleData: {
      scheduleDataTimeZone: { utcOffset: '+00:00' },
      mspdiImportCount: 0,
      highestIssuedUid: 10,
      project: { title: 'DFC-554', revision: 1 },
      tasks: [
        {
          uid: 1,
          name: 'Design',
          start: stored(PLAN_START),
          finish: stored(PLAN_FINISH),
          grs: { style: blankTaskStyle(false), taskGroupId: 'g1' },
        } as Task,
      ],
      taskGroups: [
        {
          id: 'g1',
          name: 'task group',
          siblingIndex: 0,
          style: { color: { type: 'theme' } },
        } as TaskGroup,
      ],
    } as ScheduleData,
  }) as Document

const releasedFromGr17 = (droppedIso: string): EditResult =>
  editTask(
    notStarted(),
    {
      type: 'beginTaskActual',
      taskUid: 1,
      grabbedPoint: 'barDummyFinish',
      // Why: the release writes each end on its own side, as releasedText does (textOfStartSide, textOfFinishSide);
      // a finish at 00:00:00 would be the end of the day before (FR-054, CR-940).
      releasedPlace: { start: startSide(droppedIso), finish: finishSide(droppedIso) },
      snapMinutes: MINUTES_PER_CALENDAR_DAY,
    },
    DEFAULT_TASK_GROUP_NAME_FIXTURE,
  )

const taskOf = (document: Document): Task => {
  const found = (document.scheduleData.tasks ?? []).find((one) => one.uid === 1)
  if (found === undefined) throw new Error('Task 1 left the document')
  return found
}

const numberSetting = (key: keyof typeof SETTINGS_CONSTANTS): number => {
  const value = SETTINGS_CONSTANTS[key]
  if (typeof value !== 'number') throw new Error(`SETTINGS_CONSTANTS.${key} is not a number`)
  return value
}

const ACTUAL_INITIAL_WORKING_DAYS = numberSetting('actualInitialWorkingDays')

describe('DFC-554 premises: the clauses and the fixture still read this way', () => {
  // Spec: IMPS-400, GO-7, IV-21, DM-1, IMPS-462, IMPS-466
  it('FR-011, FR-043, GA-6, IV-21 and DM-1 retain the floor and the ratio is derived', () => {
    expect(REQUIREMENTS).toContain(FR_011_FLOOR)
    expect(REQUIREMENTS).toContain(FR_011_ZERO_LIFTED)
    expect(REQUIREMENTS).toContain(FR_011_NOT_TO_ZERO)
    expect(REQUIREMENTS).toContain(FR_043_ZERO_ACCEPTED)
    expect(REQUIREMENTS).toContain(FR_043_ZERO_IS_A_POSITION)
    expect(REQUIREMENTS).toContain(GO_7_PINS_THE_START)
    expect(cellOf('T-220', 'IV-21', '不変条件')).toContain(IV_21_NOT_BELOW_ZERO)
    expect(cellOf('T-240', 'DM-1', '規則')).toContain(DM_1_THE_PLAN_START_DAY)
    // Spec: AT-34, AT-141, IMPS-466
    expect(TASK_COLUMNS.find((row) => row.id === 'AT-34')?.by['列']).toBe('`actualStart`')
    expect(TASK_COLUMNS.find((row) => row.id === 'AT-141')?.by['列']).toBe('`actualStop`')
    expect(specTable('T-058').rows.map((row) => row.id)).not.toContain('AT-39')
    expect(TASK_COLUMNS.map((row) => row.by['列'])).not.toContain('`percentComplete`')
    expect(REQUIREMENTS).toContain(DURATION_RATIO_FORMULA)
    expect(REQUIREMENTS).toContain('`GRS` は、タスクの予実期間比の値を `GRS JSON` に書かないこと。')
  })

  it('the plan starts on a Monday, so GA-5 day is that same Monday (DM-1), and S-129 is 1', () => {
    expect(isWorkedDay(PLAN_START)).toBe(true)
    expect(DUMMY_DAY).toBe(PLAN_START)
    expect(isWorkedDay(ymd(10))).toBe(false)
    expect(isWorkedDay(ymd(11))).toBe(false)
    expect(isWorkedDay(DUMMY_DAY)).toBe(true)
    expect(Number.isInteger(ACTUAL_INITIAL_WORKING_DAYS)).toBe(true)
    expect(ACTUAL_INITIAL_WORKING_DAYS).toBe(1)
  })
})

describe('DFC-554 table T-266 GA-6: released on the dummy day', () => {
  // Spec: IMPS-400
  it('GA-6 released on the GA-5 day is accepted as a one-day actual', () => {
    const result = releasedFromGr17(DUMMY_DAY)
    expect(result.ok, 'FR-043: moving the end point to the start point position is accepted').toBe(true)
    if (!result.ok) return
    const task = taskOf(result.document)
    expect(task.actualStart, 'T-245 GO-7: actualStart is the plan start day').toBe(startSide(DUMMY_DAY))
    expect(task.actualStop, 'FR-011 (MUST): stop is not before the floor day').toBe(finishSide(DUMMY_DAY))
    expect(signedLength(DUMMY_DAY, DUMMY_DAY), 'FR-043 / FR-011: same start and last day is one day, not zero').toBe(1)
    expect(task.isSuspended).toBeUndefined()
    // Spec: UF-75, IMPS-462, IMPS-466
    // Why: the percent is counted, never stored (CR-949).
    expect(task).not.toHaveProperty('percentComplete')
    expect(task).not.toHaveProperty('actualToPlannedDurationPercent')
    const percent = percentOfUid(result.document, task.uid)
    expect(percent, 'UF-75: integer, 0 or more').toBeGreaterThanOrEqual(0)
    expect(Number.isInteger(percent)).toBe(true)
  })
})

describe('DFC-554 table T-023d GA-6: released on a rest day left of the dummy day, zero by the FR-011 count', () => {
  for (const dropped of [ymd(11), ymd(10)]) {
    // Spec: IMPS-402, IMPS-403
    // Why: CR-915 (BGQA84 Q3): an end before the start is refused even at a zero length; only the same instant is lifted.
    it(`IMPS-403 -- GA-6 released on ${dropped}, a rest day before the start day, is refused and writes nothing`, () => {
      expect(signedLength(DUMMY_DAY, dropped), 'premise: zero by the FR-011 count').toBe(0)
      const result = releasedFromGr17(dropped)
      expect(result.ok, 'IMPS-403: an end before actualStart is refused, even at a zero length').toBe(false)
      if (result.ok) return
      expect(result.refusals[0]?.rule, 'IMPS-403 refuses by IV-21, which RS-88 tells').toBe('IV-21')
    })
  }
})

describe('DFC-554 table T-023d GA-6: released on a worked day left of the dummy day, negative by the FR-011 count', () => {
  for (const dropped of [ymd(9), ymd(7)]) {
    // Spec: IMPS-403
    it(`IV-21 -- GA-6 released on ${dropped} is refused and writes nothing`, () => {
      expect(signedLength(DUMMY_DAY, dropped), 'premise: below zero').toBeLessThan(0)
      const result = releasedFromGr17(dropped)
      expect(result.ok, IV_21_NOT_BELOW_ZERO).toBe(false)
      if (result.ok) return
      expect(result.refusals[0]?.rule, IV_21_NOT_BELOW_ZERO).toBe('IV-21')
    })
  }
})
