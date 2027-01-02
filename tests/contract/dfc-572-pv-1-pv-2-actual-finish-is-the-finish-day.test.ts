// File: dfc-572-pv-1-pv-2-actual-finish-is-the-finish-day.test: DFC-572: PV-1 and PV-2 write actualFinish as the last actual day, not the right end (FR-011).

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
  DEFAULT_CALENDAR_VALUES,
  dayOf,
  blankTaskStyle,
  progressStatus,
  type ScheduleData,
  type Task,
  type TaskGroup,
} from '../../src/entity/document-model/schedule/schedule'
import { editTask, type EditResult } from '../../src/use-case/edit-document/edit-document'
import { specTable, unbroken } from './spec-table'

const DEFAULT_TASK_GROUP_NAME_FIXTURE = 'fixture default task group name'

const REQUIREMENTS = unbroken(
  readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'),
)

// Why: CR-710 rewrote this clause (FR-054 reads instants and counts working time in minutes).
const FR_011_SAME_DAY_IS_ONE_DAY =
  '実績の開始と終わりが同じ日の 08:00 〜 17:00 であるとき、`GRS` は、実績を 480 分（1d）とすること（`IMPS-412` の数え方、既定の時間帯のカレンダー）。'

const FR_011_RIGHT_END_IS_A_POSITION =
  '`GRS` は、実績の終了日を、実績の最後の日そのものにすること（実績バーの右端は位置であって終了日ではなく、`GRS` は右端を終了日と読まない）。'

const FR_011_DO_NOT_READ_RIGHT_END_AS_FINISH =
  '`IMPS-408` —— 「右端」を終了日と読むと「開始日 ＝ 終了日 ⟺ 長さ 0」になり、同じ日の実績に長さを与える `IMPS-412` の数え方に反する。'

const FR_011_MILESTONE =
  '`GRS` は、マイルストーンの実績の終了日を、`actualStart` と同じ日にすること（`IMPS-407`・`IMPS-408` の読みをマイルストーンに当てない）。'

// Spec: PV-1
const PV_1_ACTUAL_STOP =
  '`ScreenState` に実績がなく `GRS` が時刻を表示しない間、`GRS` は `actualStart` に `start` の日と表 T-350 の既定の開始時刻を置くこと（仮の決め `OPQ-22`）。' +
  '`ScreenState` に実績がなく `GRS` が時刻を表示しない間、`GRS` は `actualStop` に `FR-011` の床の日を置くこと。'

const PV_1_OWN_READING =
  '`ScreenState` が `PV-4` で外した実績を覚えている間、`GRS` は `actualToRestore` から `actualStart` と `actualStop` を戻すこと。'

// Spec: PV-2
const PV_2_CELL =
  '`GRS` は、`actualStart` を保ち、変更前の `actualStop` を `actualFinish` とする `PA-5` の組み合わせを 1 回の置き換えで記録すること。' +
  '`GRS` は実績バーの両端を動かさないこと。'

const T_021A = specTable('T-021a')

const cellOfRow = (specTableRowId: string): string => {
  const row = T_021A.rows.find((one) => one.id === specTableRowId)
  if (row === undefined) throw new Error(`table T-021a has no row ${specTableRowId}`)
  const cell = row.by['置く値']
  if (cell === undefined) throw new Error(`table T-021a has no column; it has ${Object.keys(row.by).join(', ')}`)
  return cell
}

const S_106 = specTable('T-209').rows.find((one) => one.id === 'S-106')
const S_107 = specTable('T-209').rows.find((one) => one.id === 'S-107')

const isWorkedDay = (iso: string): boolean => {
  const weekday = new Date(`${iso}T00:00:00Z`).getUTCDay()
  return weekday !== 0 && weekday !== 6
}

const dayAfter = (iso: string): string => {
  const next = new Date(`${iso}T00:00:00Z`)
  next.setUTCDate(next.getUTCDate() + 1)
  return next.toISOString().slice(0, 10)
}

// Spec: FR-011, RV-1
const rightEndOf = (lastDay: string): string => dayAfter(lastDay)

// Spec: FR-011
const lengthOf = (start: string, last: string): number => {
  let count = 0
  for (let at = start; at <= last; at = dayAfter(at)) {
    if (at === start || at === last || isWorkedDay(at)) count += 1
  }
  return count
}

const ymd = (dayOfMonth: number): string => `2026-01-${String(dayOfMonth).padStart(2, '0')}`

// Spec: EX-7
const stored = (iso: string): string => `${iso}T00:00:00`

// Why: stop is on the finish side of T-350; the project leaves defaultFinishTime empty, so S-483 stands.
const finishSide = (iso: string): string => `${iso}T${DEFAULT_CALENDAR_VALUES['S-483']}`

// Why: PV-1 / PV-5 write actualStart as a column of their own, so it takes the T-350 start side (WT-3), S-482 here.
const startSide = (iso: string): string => `${iso}T${DEFAULT_CALENDAR_VALUES['S-482']}`

const dayPart = (value: string | undefined): string => {
  if (value === undefined) throw new Error('the column this case reads holds nothing')
  return value.slice(0, 10)
}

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

// Why: the one task stands in task group g1 with the default style of its kind (a milestone or a bar).
const taskOf = (part: Record<string, unknown>): Task =>
  ({
    uid: 1,
    name: 'Design',
    ...part,
    grs: { style: blankTaskStyle(part['milestone'] === true), taskGroupId: 'g1' },
  }) as unknown as Task

const groupOf = (): TaskGroup => ({
  id: 'g1',
  name: 'task group',
  siblingIndex: 0,
  style: { color: { type: 'theme' } },
})

const documentWith = (task: Task): Document => ({
  grsJsonVersion: '2026-11-29T06:07:34Z',
  documentStamp: {
    scheduleDataUpdatedAt: '2026-09-14T00:00:00Z',
    documentUpdatedAt: '2026-09-14T00:00:00Z',
    lastEditedBy: { type: 'user' },
  },
  documentSettings: settingsOf(),
  scheduleData: {
    scheduleDataTimeZone: { utcOffset: '+00:00' },
    documentMergeCount: 0,
    highestIssuedUid: 10,
    project: { title: 'DFC-572', revision: 1 },
    tasks: [task],
    taskGroups: [groupOf()],
  } as ScheduleData,
})

const accepted = (result: EditResult): Document => {
  expect(result.ok).toBe(true)
  if (!result.ok) throw new Error(result.refusals.map((one) => `${one.rule}: ${one.what}`).join('; '))
  return result.document
}

const pressed = (document: Document): Task => {
  const next = accepted(editTask(document, { type: 'switchTaskToNextProgressStatus', taskUid: 1 }, DEFAULT_TASK_GROUP_NAME_FIXTURE))
  const found = (next.scheduleData.tasks ?? []).find((one) => one.uid === 1)
  if (found === undefined) throw new Error('Task 1 left the document')
  return found
}

const numberSetting = (key: keyof typeof SETTINGS_CONSTANTS): number => {
  const value = SETTINGS_CONSTANTS[key]
  if (typeof value !== 'number') throw new Error(`SETTINGS_CONSTANTS.${key} is not a number`)
  return value
}

const ACTUAL_INITIAL_WORKING_DAYS = numberSetting('actualInitialWorkingDays')
const MILESTONE_ACTUAL_WORKING_DAYS = numberSetting('milestoneActualWorkingDays')

describe('DFC-572 premises: the clauses and the calendar still read this way', () => {
  it('FR-011 still holds the last-day reading and the milestone exception verbatim', () => {
    expect(REQUIREMENTS).toContain(FR_011_SAME_DAY_IS_ONE_DAY)
    expect(REQUIREMENTS).toContain(FR_011_RIGHT_END_IS_A_POSITION)
    expect(REQUIREMENTS).toContain(FR_011_DO_NOT_READ_RIGHT_END_AS_FINISH)
    expect(REQUIREMENTS).toContain(FR_011_MILESTONE)
  })

  it('table T-021a PV-1 and PV-2 still name the last day, not the right end', () => {
    // Spec: PV-1, PV-2, IMPS-400, IMPS-395
    expect(cellOfRow('PV-1')).toContain(PV_1_ACTUAL_STOP)
    expect(cellOfRow('PV-1')).toContain(PV_1_OWN_READING)
    expect(REQUIREMENTS).toContain('`GRS` は、`actualStart` の後に来る稼働日を `_assets/tbl-settings.md` の表 T-201 の `S-129` − 1 個数えた日を床の日とすること。')
    expect(REQUIREMENTS).toContain('タスクが完了している間、`GRS` は実績の最後の日に `actualFinish` を使うこと。')
    expect(cellOfRow('PV-2')).toBe(PV_2_CELL)
  })

  it('the default calendar is Monday to Friday with no exceptions, and S-129 is 1, S-130 is 0', () => {
    const worked = S_106?.by['値'] ?? ''
    for (const weekday of ['月', '火', '水', '木', '金']) expect(worked).toContain(weekday)
    for (const weekend of ['土', '日']) expect(worked).not.toContain(weekend)
    expect(S_107?.by['値'] ?? '').toContain('無し')
    expect(ACTUAL_INITIAL_WORKING_DAYS).toBe(1)
    expect(MILESTONE_ACTUAL_WORKING_DAYS).toBe(0)
    expect(isWorkedDay(ymd(9))).toBe(true)
    expect(isWorkedDay(ymd(10))).toBe(false)
  })
})

describe('DFC-572 table T-021a PV-1: not started -> in progress writes the floor day', () => {
  // Spec: PV-1, IMPS-400, IMPS-407, IMPS-433, IMPS-452
  it('PV-1 on a Monday writes actualStop on the day of actualStart', () => {
    const task = pressed(documentWith(taskOf({ start: stored(ymd(5)), finish: stored(ymd(9)) })))
    expect(task.actualStart).toBe(startSide(ymd(5)))
    expect(task.actualFinish, 'PV-1: actualFinish stays empty until PV-2').toBeUndefined()
    expect(task.actualStop, 'PV-1 floor day').toBe(finishSide(ymd(5)))
    // Why: the two ends sit on different sides of T-350, so FR-054 compares the day parts.
    expect(dayOf(task.actualStop), 'FR-011 last day of a 1-day actual is its start').toEqual(dayOf(task.actualStart))
    expect(task.actualStop, 'MUST NOT: the right end').not.toBe(stored(rightEndOf(ymd(5))))
    expect(progressStatus(task)).toBe('inProgress')
  })

  it('PV-1 on a Friday still stops that Friday, not on the Saturday right end nor the next worked day', () => {
    const task = pressed(documentWith(taskOf({ start: stored(ymd(9)), finish: stored(ymd(23)) })))
    expect(task.actualStart).toBe(startSide(ymd(9)))
    expect(task.actualStop, 'PV-1 floor day').toBe(finishSide(ymd(9)))
    expect(rightEndOf(ymd(9))).toBe(ymd(10))
    expect(task.actualStop, 'MUST NOT: the next worked day (Monday)').not.toBe(stored(ymd(12)))
    expect(task.actualStop, 'MUST NOT: the right end (Saturday)').not.toBe(stored(ymd(10)))
  })

  // Spec: PV-5, IMPS-409
  it('PV-5 on a milestone places actualStart and actualFinish on the same day', () => {
    const task = pressed(
      // Why: a milestone's start and finish are finish-side date-times (WT-5, CR-940); 00:00:00 would be the end of the 8th.
      documentWith(taskOf({ name: 'Ship', start: finishSide(ymd(9)), finish: finishSide(ymd(9)), milestone: true })),
    )
    expect(task.actualStop, 'PV-1: stop stays empty').toBeUndefined()
    expect(task.actualStart, 'T-350 WT-5: a milestone start side takes the finish time').toBe(finishSide(ymd(9)))
    expect(task.actualFinish, 'FR-011: a milestone finishes on its actualStart').toBe(task.actualStart)
    expect(progressStatus(task)).toBe('finished')
  })
})

describe('DFC-572 table T-021a PV-2: in progress -> finished moves stop to actualFinish', () => {
  const inProgress = (start: string, last: string): Document =>
    documentWith(
      taskOf({ start: stored(ymd(5)), finish: stored(ymd(23)), actualStart: stored(start), actualStop: stored(last) }))

  it('PV-2 within one week: three worked days from Monday finish on Wednesday, not on the Thursday right end', () => {
    const task = pressed(inProgress(ymd(5), ymd(7)))
    expect(task.actualFinish, 'PV-2: actualFinish = stop').toBe(stored(ymd(7)))
    expect(lengthOf(ymd(5), dayPart(task.actualFinish))).toBe(3)
    expect(task.actualFinish, 'MUST NOT: the right end').not.toBe(stored(rightEndOf(ymd(7))))
    expect(task.actualStart).toBe(stored(ymd(5)))
    expect(task.actualStop, 'PV-2: stop = empty').toBeUndefined()
    expect(task.isSuspended).toBeUndefined()
    expect(progressStatus(task)).toBe('finished')
  })

  it('PV-2 across a weekend: three worked days from Thursday finish on Monday, not on the Tuesday right end', () => {
    const task = pressed(inProgress(ymd(8), ymd(12)))
    expect(lengthOf(ymd(8), ymd(12))).toBe(3)
    expect(rightEndOf(ymd(12))).toBe(ymd(13))
    expect(task.actualFinish, 'PV-2: actualFinish = stop').toBe(stored(ymd(12)))
    expect(task.actualFinish, 'MUST NOT: the right end').not.toBe(stored(ymd(13)))
    expect(task.actualStart).toBe(stored(ymd(8)))
    expect(task.actualStop, 'PV-2: stop = empty').toBeUndefined()
  })

  it('PV-2 on a one-day actual standing on a Friday finishes that Friday, not on the Saturday right end', () => {
    const task = pressed(inProgress(ymd(9), ymd(9)))
    expect(task.actualFinish, 'FR-011 same-day actual is one day').toBe(stored(ymd(9)))
    expect(task.actualFinish, 'MUST NOT: the right end').not.toBe(stored(ymd(10)))
  })

  it('PV-2 on an actual whose last day is a Saturday finishes on that Saturday, not on a worked day', () => {
    const task = pressed(inProgress(ymd(9), ymd(10)))
    expect(isWorkedDay(ymd(10)), 'premise: a rest day').toBe(false)
    expect(task.actualFinish, 'PV-2: actualFinish = stop, even on a rest day').toBe(stored(ymd(10)))
    expect(task.actualFinish, 'not the worked day before').not.toBe(stored(ymd(9)))
    expect(task.actualFinish, 'not the worked day after').not.toBe(stored(ymd(12)))
    expect(task.actualStop).toBeUndefined()
  })

  it('PV-5 on a milestone carrying an actual takes it back to not started', () => {
    const task = pressed(
      documentWith(
        taskOf({
          name: 'Ship',
          start: stored(ymd(7)),
          finish: stored(ymd(7)),
          milestone: true,
          actualStart: finishSide(ymd(9)),
          actualFinish: finishSide(ymd(9)),
        })),
    )
    // Why: CR-430 gives a milestone two states, one of them carrying an actual,
    // so this press takes the actual off and `ScreenState` alone remembers it.
    expect(task.actualFinish, 'PV-5: the actual comes off').toBeUndefined()
    expect(task.actualStart, 'PV-5: the actual comes off').toBeUndefined()
    expect(task.actualStop, 'PV-5: the actual comes off').toBeUndefined()
  })
})
