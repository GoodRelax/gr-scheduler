// File: cr-969-a-redrawn-search-table-counts-the-percent-with-little-work.test: CR-969 (DFC-4189): a column border drag redraws the search table on every frame, so the percent of every Task is counted without a Date per walked day and with one read of each date text. The test counts calls, never time.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { searchWindowFromSession } from '../../src/adapter/screen-renderer/search-window'
import { instantOf, workingCalendarOf, workingTimeCounterOf, type ScheduleData, type Task } from '../../src/entity/document-model/schedule/schedule'
import {
  NO_ROW_CHECKED,
  advanceScreenSession,
  emptyScreenSession,
  emptySearchWindowSession,
  type SessionEvent,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import { actualToPlannedDurationPercentCounterOf } from '../../src/use-case/edit-document/edit-document'
import { heldDocumentOf } from '../fixtures/grs-json-file-document'

const TEMPLATE = (heldDocumentOf(JSON.parse(
  readFileSync(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
)) as { readonly scheduleData: ScheduleData }).scheduleData

const TASK_COUNT = 50
const CANVAS = { x: 0, y: 56, width: 1000, height: 600 }
const SHOWN = advanceScreenSession(emptyScreenSession, { type: 'searchEntryPressed' } as SessionEvent).state

const SHORT = { start: '2026-01-05T08:00:00', finish: '2026-01-09T17:00:00', actualStart: '2026-01-06T08:00:00', actualFinish: '2026-01-12T17:00:00' }
const LONG = { start: '2026-01-05T08:00:00', finish: '2027-12-10T17:00:00', actualStart: '2026-01-06T08:00:00', actualFinish: '2028-01-14T17:00:00' }

/** @purity pure */
function scheduleOf(dates: typeof SHORT): ScheduleData {
  const { actualStop: _stop, plannedResume: _resume, isSuspended: _suspended, predecessorLinks: _links, ...kept } = (TEMPLATE.tasks ?? [])[0] as Task
  const tasks = Array.from({ length: TASK_COUNT }, (_unused, at): Task => ({ ...kept, ...dates, uid: at + 1, siblingIndex: at, milestone: false }))
  return { ...TEMPLATE, tasks, assignments: [], commentBoxes: [] }
}

interface DateCalls {
  made: number
  utc: number
}

// Why: a stand-in Date that counts; the code under test looks Date up at each call, so the stand-in is the one it takes.
/** @purity non-pure */
function dateCallsDuring(act: () => void): DateCalls {
  const calls: DateCalls = { made: 0, utc: 0 }
  const RealDate = Date
  vi.stubGlobal('Date', class extends RealDate {
    constructor(...given: readonly unknown[]) {
      super(...(given as [number]))
      calls.made += 1
    }

    static override UTC(...given: Parameters<typeof RealDate.UTC>): number {
      calls.utc += 1
      return RealDate.UTC(...given)
    }
  })
  try {
    act()
  } finally {
    vi.unstubAllGlobals()
  }
  return calls
}

/** @purity non-pure */
function matchesDuring(act: () => void): number {
  const matched = vi.spyOn(RegExp.prototype, 'exec')
  try {
    act()
    return matched.mock.calls.length
  } finally {
    matched.mockRestore()
  }
}

/** @purity pure */
function drawSearchTable(schedule: ScheduleData): number {
  return searchWindowFromSession(SHOWN, emptySearchWindowSession, NO_ROW_CHECKED, schedule, CANVAS)?.rows.length ?? 0
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

// Spec: NFR-002, MC-8, GR-28, SQ-11, FR-012
describe('CR-969 the work of one redraw of the search table', () => {
  it('SQ-11: a table of two-year Tasks asks the Date for no more than a table of one-week Tasks', () => {
    const short = scheduleOf(SHORT)
    const long = scheduleOf(LONG)
    expect(drawSearchTable(long)).toBe(TASK_COUNT)
    expect(dateCallsDuring(() => drawSearchTable(long))).toEqual(dateCallsDuring(() => drawSearchTable(short)))
  })

  it('FR-012: counting the percent of started Tasks makes no Date object', () => {
    const schedule = scheduleOf(LONG)
    const percentOf = actualToPlannedDurationPercentCounterOf(schedule)
    const calls = dateCallsDuring(() => (schedule.tasks ?? []).forEach((task) => percentOf(task)))
    expect(calls.made).toBe(0)
    expect(calls.utc).toBeGreaterThan(0)
  })

  it('IMPS-767: the planned and actual lengths match each of the four date texts no more often than one read of the text does', () => {
    const task = (scheduleOf(LONG).tasks ?? [])[0] as Task
    const counter = workingTimeCounterOf(workingCalendarOf(TEMPLATE))
    const once = matchesDuring(() => Object.values(LONG).forEach((text) => instantOf(text)))
    const counted = matchesDuring(() => {
      counter.plannedLengthMinutes(task)
      counter.actualLengthMinutes(task)
    })
    expect(once).toBeGreaterThan(0)
    expect(counted).toBe(once)
  })
})
