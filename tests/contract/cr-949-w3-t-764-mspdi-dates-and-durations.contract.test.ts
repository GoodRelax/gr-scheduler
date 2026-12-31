// File: MSPDI export: Verifies progress dates, working durations and completion percentages.

import { describe, expect, it } from 'vitest'
import { mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import { actualToPlannedDurationPercent } from '../../src/use-case/edit-document/edit-document'
import { workingCalendarOf, workingTimeCounterOf, type Calendar } from '../../src/entity/document-model/schedule/schedule'
import {
  april,
  asDocument,
  elementTexts,
  projectLevelOf,
  taskElementOf,
  taskOf,
  taskRow,
  type DocumentParts,
} from '../unit/cr-646-stage'

const LAST_SAVED = april(1)
const MONDAY_START = april(6, '08:00:00')
const MONDAY_FINISH = april(6, '17:00:00')
const TUESDAY_START = april(7, '08:00:00')
const TUESDAY_NOON = april(7, '12:00:00')
const TUESDAY_FINISH = april(7, '17:00:00')
const WEDNESDAY_FINISH = april(8, '17:00:00')
const FRIDAY_FINISH = april(10, '17:00:00')
const NEXT_MONDAY_FINISH = april(13, '17:00:00')
const LIMIT_START = '2149-12-31T08:00:00'
const LIMIT_FINISH = '2149-12-31T17:00:00'
const LIMIT_MIDNIGHT = '2150-01-01T00:00:00'
const ZERO_DURATION = 'PT0H0M0S'

const TWO_ASSIGNEES = {
  resources: [{ uid: 11, name: 'Ada' }, { uid: 12, name: 'Ben' }],
  assignments: [{ uid: 21, taskUid: 1, resourceUid: 11 }, { uid: 22, taskUid: 1, resourceUid: 12 }],
}

/** @purity pure */
function exportOf(parts: DocumentParts, calendars?: readonly Calendar[]): string {
  const document = asDocument(parts)
  const scheduleData = calendars === undefined ? document.scheduleData : { ...document.scheduleData, calendars }
  return mspdiFromDocument({ ...document, scheduleData }, LAST_SAVED).text
}

/** @purity pure */
function taskXmlOf(columns: Record<string, unknown>, parts: DocumentParts = {}, calendars?: readonly Calendar[]): string {
  return taskElementOf(exportOf({ ...parts, tasks: [taskRow(1, columns)] }, calendars), 1)
}

/** @purity non-pure */
function expectDates(xml: string, start: string, finish: string): void {
  expect(elementTexts(xml, 'Start')).toEqual([start])
  expect(elementTexts(xml, 'Finish')).toEqual([finish])
}

/** @purity non-pure */
function expectDurations(xml: string, actual: string, remaining: string, duration: string, percent: number): void {
  expect(elementTexts(xml, 'ActualDuration')).toEqual([actual])
  expect(elementTexts(xml, 'RemainingDuration')).toEqual([remaining])
  expect(elementTexts(xml, 'Duration')).toEqual([duration])
  expect(elementTexts(xml, 'PercentComplete')).toEqual([String(percent)])
}

/** @purity non-pure */
function expectDefaultCalendar(xml: string, uid: string): void {
  const calendars = xml.match(/<Calendar>[\s\S]*?<\/Calendar>/g) ?? []
  const generated = calendars.filter((calendar) => elementTexts(calendar, 'UID').includes(uid))
  expect(generated).toHaveLength(1)
  const calendar = generated[0] ?? ''
  expect(elementTexts(calendar, 'UID')).toEqual([uid])
  expect(elementTexts(calendar, 'IsBaseCalendar')).toEqual(['1'])
  const weekDays = (calendar.match(/<WeekDay>[\s\S]*?<\/WeekDay>/g) ?? []).map((weekDay) =>
    ['DayType', 'DayWorking', 'FromTime', 'ToTime'].map((name) => elementTexts(weekDay, name)))
  expect(weekDays).toEqual(['1', '2', '3', '4', '5', '6', '7'].map((dayType) => dayType === '1' || dayType === '7'
    ? [[dayType], ['0'], [], []]
    : [[dayType], ['1'], ['08:00:00', '13:00:00'], ['12:00:00', '17:00:00']]))
}

/** @purity pure */
function limitCalendar(toTime: string): Calendar {
  return {
    uid: 1,
    isBaseCalendar: true,
    exceptions: [{
      fromDate: '2149-12-31T00:00:00',
      toDate: '2149-12-31T23:59:00',
      dayWorking: true,
      workingTimes: [{ fromTime: '08:00:00', toTime }],
    }],
  }
}

// Spec: EX-2, EX-3, EX-7, EX-11, EX-12, EX-26, EX-27, EX-28, EX-29, EX-30, EX-44, EX-45, EX-46, EX-47, EX-48, EX-49, GK-2, IMPS-766
describe('MSPDI dates and project calendar', () => {
  it('E-1 should retain both planned dates before work starts', () => {
    const xml = taskXmlOf({
      grs: { passthrough: { ActualStart: TUESDAY_START, ActualFinish: FRIDAY_FINISH, Stop: TUESDAY_NOON } },
    })
    expectDates(xml, MONDAY_START, FRIDAY_FINISH)
    expect(elementTexts(xml, 'ActualStart')).toEqual([])
    expect(elementTexts(xml, 'ActualFinish')).toEqual([])
    expect(elementTexts(xml, 'Stop')).toEqual([])
    expect(elementTexts(xml, 'IgnoreResourceCalendar')).toEqual(['1'])
  })

  // Spec: IMPS-907, EX-44
  it('E-1b should write a copy held only in memory without its missing date, and not throw', () => {
    const xml = taskXmlOf({ start: undefined })
    expect(elementTexts(xml, 'Start')).toEqual([])
    expect(elementTexts(xml, 'Finish')).toEqual([FRIDAY_FINISH])
  })

  // Spec: IMPS-907, EX-11, EX-12
  it('E-1c should keep the manual dates of a copy held only in memory without its start, and not throw', () => {
    const xml = taskXmlOf({ start: undefined, grs: { passthrough: { ManualStart: MONDAY_START, ManualFinish: FRIDAY_FINISH } } })
    expect(elementTexts(xml, 'Start')).toEqual([])
    expect(elementTexts(xml, 'ManualStart')).toEqual([MONDAY_START])
  })

  it('E-2 should place both ends of an unstarted milestone at the finish time', () => {
    const xml = taskXmlOf({ milestone: true, start: '2026-04-06', finish: '2026-04-06' })
    expectDates(xml, MONDAY_FINISH, MONDAY_FINISH)
  })

  it('E-3 should substitute the actual start and keep a later planned finish', () => {
    const xml = taskXmlOf({
      actualStart: TUESDAY_START,
      actualStop: TUESDAY_NOON,
      grs: {
        passthrough: {
          '#StopCountedFrom': 'PT4H0M0S',
          ActualDuration: 'PT4H0M0S',
          ConstraintType: '3',
          ConstraintDate: MONDAY_START,
          ManualStart: MONDAY_START,
          ManualFinish: FRIDAY_FINISH,
          ManualDuration: 'PT2400M',
          FreeSlack: '1',
          TotalSlack: '2',
          StartSlack: '3',
          FinishSlack: '4',
        },
      },
    }, { scheduleData: { sourceFormat: 'mspdi15' } })
    expectDates(xml, TUESDAY_START, FRIDAY_FINISH)
    expect(elementTexts(xml, 'ActualStart')).toEqual([TUESDAY_START])
    expect(elementTexts(xml, 'Stop')).toEqual([TUESDAY_NOON])
    expect(elementTexts(xml, 'ActualFinish')).toEqual([])
    expect(elementTexts(xml, 'ConstraintType')).toEqual(['2'])
    expect(elementTexts(xml, 'ConstraintDate')).toEqual([TUESDAY_START])
    expect(elementTexts(xml, 'ManualStart')).toEqual([TUESDAY_START])
    expect(elementTexts(xml, 'ManualFinish')).toEqual([FRIDAY_FINISH])
    expect(elementTexts(xml, 'ManualDuration')).toEqual(['PT1920M'])
    expect(xml).not.toMatch(/<(?:Free|Total|Start|Finish)Slack>/)
    expect(xml).not.toContain('#StopCountedFrom')
  })

  // Spec: EX-4, EX-12
  it('EX-12 should retain every original manual duration component that can express the new value', () => {
    const cases = [
      { original: 'PT60M0S', finish: april(6, '09:30:00'), expected: 'PT90M0S' },
      { original: 'PT1H0S', finish: april(6, '09:30:00'), expected: 'PT1H1800S' },
      { original: 'P2D', finish: WEDNESDAY_FINISH, expected: 'P1D' },
      { original: 'P1DT0M', finish: april(6, '09:30:00'), expected: 'P0DT90M' },
      { original: 'P0DT8H0M0S', finish: april(9, '09:30:00'), expected: 'P1DT1H30M0S' },
    ]
    for (const { original, finish, expected } of cases) {
      const xml = taskXmlOf({ finish, grs: { passthrough: { ManualDuration: original } } })
      expect(elementTexts(xml, 'ManualDuration')).toEqual([expected])
    }
  })

  // Spec: EX-12
  it('EX-12 should add the hour, minute or second units a value needs below the smallest original unit', () => {
    const cases = [
      { original: 'PT40H', finish: april(6, '09:30:00'), expected: 'PT1H30M' },
      { original: 'P1D', finish: april(6, '09:30:00'), expected: 'P0DT1H30M' },
      { original: 'P1D', finish: april(6, '08:30:00'), expected: 'P0DT30M' },
    ]
    for (const { original, finish, expected } of cases) {
      const xml = taskXmlOf({ finish, grs: { passthrough: { ManualDuration: original } } })
      expect(elementTexts(xml, 'ManualDuration'), original).toEqual([expected])
    }
  })

  it('E-4 should omit resume elements for either suspended status', () => {
    for (const resume of [{ plannedResume: april(9, '08:00:00') }, {}]) {
      const xml = taskXmlOf({
        actualStart: TUESDAY_START,
        actualStop: TUESDAY_NOON,
        isSuspended: true,
        ...resume,
        grs: { passthrough: { Resume: MONDAY_FINISH, ResumeValid: '1' } },
      })
      expectDates(xml, TUESDAY_START, FRIDAY_FINISH)
      expect(elementTexts(xml, 'Stop')).toEqual([TUESDAY_NOON])
      expect(elementTexts(xml, 'Resume')).toEqual([])
      expect(elementTexts(xml, 'ResumeValid')).toEqual([])
    }
  })

  it('E-5 should extend same-day and overdue stops to the next working end', () => {
    for (const suspension of [{}, { isSuspended: true }, { isSuspended: true, plannedResume: april(14) }]) {
      for (const finish of [FRIDAY_FINISH, WEDNESDAY_FINISH]) {
        const xml = taskXmlOf({
          start: MONDAY_START,
          finish,
          actualStart: TUESDAY_START,
          actualStop: april(10, '12:00:00'),
          ...suspension,
        })
        expectDates(xml, TUESDAY_START, NEXT_MONDAY_FINISH)
      }
    }
    const calendar: Calendar = {
      uid: 8,
      isBaseCalendar: true,
      weekDays: [{ dayType: 2, dayWorking: true }, { dayType: 3, dayWorking: true }],
      exceptions: [
        { fromDate: april(13), toDate: april(13), dayWorking: false },
        {
          fromDate: april(14),
          toDate: april(14),
          dayWorking: true,
          workingTimes: [{ fromTime: '09:00:00', toTime: '15:30:00' }],
        },
      ],
    }
    const xml = taskXmlOf({
      start: MONDAY_START,
      finish: WEDNESDAY_FINISH,
      actualStart: TUESDAY_START,
      actualStop: FRIDAY_FINISH,
      calendarUid: 99,
    }, {}, [calendar])
    expectDates(xml, TUESDAY_START, april(14, '15:30:00'))
    expect(elementTexts(xml, 'CalendarUID')).toEqual(['8'])
  })

  it('E-6 should use the stop when no later working day fits the date limit', () => {
    const xml = taskXmlOf({
      start: '2149-12-30T08:00:00',
      finish: '2149-12-31T12:00:00',
      actualStart: LIMIT_START,
      actualStop: LIMIT_FINISH,
    }, {}, [limitCalendar('17:00:00')])
    expectDates(xml, LIMIT_START, LIMIT_FINISH)
    expect(elementTexts(xml, 'Stop')).toEqual([LIMIT_FINISH])
  })

  it('E-7 should export both actual instants for a finished task', () => {
    const xml = taskXmlOf({
      actualStart: TUESDAY_START,
      actualFinish: WEDNESDAY_FINISH,
      grs: { passthrough: { Stop: TUESDAY_NOON, Resume: FRIDAY_FINISH, ResumeValid: '1' } },
    })
    expectDates(xml, TUESDAY_START, WEDNESDAY_FINISH)
    expect(elementTexts(xml, 'ActualStart')).toEqual([TUESDAY_START])
    expect(elementTexts(xml, 'ActualFinish')).toEqual([WEDNESDAY_FINISH])
    expect(xml).not.toMatch(/<(?:Stop|Resume|ResumeValid)>/)
  })

  it('E-8 should write midnight once and compare stops on their finish-side days', () => {
    const midnight = april(7)
    const project = { defaultFinishTime: '00:00:00' }
    const calendars: readonly Calendar[] = [{
      uid: 1,
      isBaseCalendar: true,
      weekDays: [{
        dayType: 2, dayWorking: true, workingTimes: [{ fromTime: '08:00:00', toTime: '00:00:00' }],
      }],
    }]
    // Why: IMPS-767 (BGQA148 question 2 = a, CR-958): a date-only finish reads at the default finish time, 00:00:00 of that day.
    expectDates(taskXmlOf({ finish: '2026-04-07' }, { project }, calendars), MONDAY_START, midnight)
    expectDates(taskXmlOf({ finish: midnight }, { project }), MONDAY_START, midnight)
    expectDates(taskXmlOf({
      milestone: true, start: '2026-04-07', finish: '2026-04-07',
    }, { project }, calendars), midnight, midnight)
    const xml = taskXmlOf({ finish: TUESDAY_FINISH, actualStart: MONDAY_START, actualStop: midnight })
    expectDates(xml, MONDAY_START, TUESDAY_FINISH)
    expect(elementTexts(xml, 'Stop')).toEqual([midnight])
    const extended = taskXmlOf({ finish: midnight, actualStart: MONDAY_START, actualStop: MONDAY_FINISH })
    expectDates(extended, MONDAY_START, TUESDAY_FINISH)
  })

  it('E-9 should write the midnight closing the last accepted day in the next year', () => {
    const project = { defaultFinishTime: '00:00:00' }
    // Why: IMPS-767 (CR-958): the last accepted day written as a date only is its own 00:00:00; the midnight closing it is written with its time.
    expectDates(taskXmlOf({ start: LIMIT_START, finish: '2149-12-31' }, { project }, [limitCalendar('00:00:00')]), LIMIT_START, '2149-12-31T00:00:00')
    expectDates(taskXmlOf({ start: LIMIT_START, finish: LIMIT_MIDNIGHT }, { project }, [limitCalendar('00:00:00')]), LIMIT_START, LIMIT_MIDNIGHT)
    expectDates(taskXmlOf({ start: LIMIT_START, finish: LIMIT_MIDNIGHT }), LIMIT_START, LIMIT_MIDNIGHT)
  })

  it('E-10 should derive project finish from the latest exported task finish', () => {
    const xml = exportOf({
      project: { grs: { passthrough: { FinishDate: MONDAY_FINISH } } },
      tasks: [
        taskRow(1, { finish: april(15, '17:00:00'), actualStart: TUESDAY_START, actualFinish: WEDNESDAY_FINISH }),
        taskRow(2, { actualStart: MONDAY_START, actualStop: FRIDAY_FINISH }),
        taskRow(3),
      ],
    })
    expect(elementTexts(projectLevelOf(xml), 'FinishDate')).toEqual([NEXT_MONDAY_FINISH])
    expect(elementTexts(taskElementOf(xml, 1), 'Finish')).toEqual([WEDNESDAY_FINISH])
    expect(elementTexts(taskElementOf(xml, 2), 'Finish')).toEqual([NEXT_MONDAY_FINISH])
    expect(elementTexts(taskElementOf(xml, 3), 'Finish')).toEqual([FRIDAY_FINISH])
  })

  it('E-11 should extend an unfinished milestone from its actual start', () => {
    const xml = taskXmlOf({
      milestone: true,
      start: MONDAY_FINISH,
      finish: MONDAY_FINISH,
      actualStart: TUESDAY_FINISH,
      actualStop: TUESDAY_FINISH,
    })
    expectDates(xml, TUESDAY_FINISH, WEDNESDAY_FINISH)
    expect(elementTexts(xml, 'Stop')).toEqual([TUESDAY_FINISH])
    const earlier = taskXmlOf({
      milestone: true,
      start: FRIDAY_FINISH,
      finish: FRIDAY_FINISH,
      actualStart: TUESDAY_FINISH,
      actualStop: TUESDAY_FINISH,
    })
    expectDates(earlier, TUESDAY_FINISH, FRIDAY_FINISH)
  })

  it('E-12 should write the default week with the smallest unused positive calendar UID', () => {
    const tasks = [
      taskRow(1, { calendarUid: 97, grs: { passthrough: { IgnoreResourceCalendar: '0' } } }),
      taskRow(2, { calendarUid: 98 }),
    ]
    const xml = exportOf({ project: { calendarUid: null }, tasks }, [])
    expect(xml.match(/<Calendar>/g)).toHaveLength(1)
    expect(elementTexts(projectLevelOf(xml), 'CalendarUID')).toEqual(['1'])
    expectDefaultCalendar(xml, '1')
    for (const uid of [1, 2]) {
      expect(elementTexts(taskElementOf(xml, uid), 'CalendarUID')).toEqual(['1'])
      expect(elementTexts(taskElementOf(xml, uid), 'IgnoreResourceCalendar')).toEqual(['1'])
    }
    const occupied = exportOf({
      project: { calendarUid: null },
      tasks,
      scheduleData: { passthroughCalendars: [{ mspdiElement: { UID: '2', Name: 'Carried' } }] },
    }, [{ uid: 1, isBaseCalendar: false }, { uid: 4, isBaseCalendar: false }])
    expect(elementTexts(projectLevelOf(occupied), 'CalendarUID')).toEqual(['3'])
    expect(elementTexts(taskElementOf(occupied, 1), 'CalendarUID')).toEqual(['3'])
    expect(elementTexts(taskElementOf(occupied, 2), 'CalendarUID')).toEqual(['3'])
    const calendars = occupied.match(/<Calendar>[\s\S]*?<\/Calendar>/g) ?? []
    expect(calendars).toHaveLength(4)
    expect(calendars.flatMap((calendar) => elementTexts(calendar, 'UID')).sort()).toEqual(['1', '2', '3', '4'])
    expectDefaultCalendar(occupied, '3')
  })

  it('E-13 should reject an extension whose working end prints beyond the limit', () => {
    const stop = '2149-12-30T17:00:00'
    const start = '2149-12-30T08:00:00'
    const columns = {
      start: '2149-12-29T08:00:00',
      finish: '2149-12-30T12:00:00',
      actualStart: start,
      actualStop: stop,
    }
    expectDates(taskXmlOf(columns, {}, [limitCalendar('00:00:00')]), start, stop)
    expectDates(taskXmlOf(columns, {}, [limitCalendar('17:00:00')]), start, LIMIT_FINISH)
  })
})

// Spec: EX-9, EX-12, EX-14, EX-31, EX-32, EX-33, EX-38, DV-8, DV-11, IMPS-412, IMPS-460, IMPS-461, LM-22
describe('MSPDI working durations and completion', () => {
  // Spec: IMPS-767, EX-31, EX-32, EX-33, EX-38
  it('IMPS-767 should count duration and work from the exported project calendar instants', () => {
    const workingTimes = [{ fromTime: '06:00:00', toTime: '14:00:00' }]
    const calendar: Calendar = {
      uid: 8,
      isBaseCalendar: true,
      weekDays: [
        { dayType: 2, dayWorking: true, workingTimes },
        { dayType: 3, dayWorking: true, workingTimes },
      ],
    }
    const project = {
      calendarUid: 8,
      defaultStartTime: '08:00:00',
      defaultFinishTime: '17:00:00',
      startDate: '2026-04-06',
      statusDate: '2026-04-07',
    }
    const xml = exportOf({
      project,
      tasks: [taskRow(1, {
        start: '2026-04-06',
        finish: '2026-04-07',
        actualStart: '2026-04-06',
        actualStop: april(6, '07:00:00'),
        deadline: '2026-04-07',
      })],
      scheduleData: TWO_ASSIGNEES,
    }, [calendar])
    const task = taskElementOf(xml, 1)
    // Why: IMPS-767 (BGQA148 question 2 = a, CR-958): the finish side reads at the default finish time, 17:00, though the last span ends at 14:00.
    expectDates(task, april(6, '06:00:00'), april(7, '17:00:00'))
    expect(elementTexts(task, 'ActualStart')).toEqual([april(6, '06:00:00')])
    expect(elementTexts(task, 'Stop')).toEqual([april(6, '07:00:00')])
    expect(elementTexts(task, 'Deadline')).toEqual([april(7, '17:00:00')])
    expect(elementTexts(projectLevelOf(xml), 'StartDate')).toEqual([april(6, '06:00:00')])
    expect(elementTexts(projectLevelOf(xml), 'StatusDate')).toEqual([april(7, '17:00:00')])
    expectDurations(task, 'PT1H0M0S', 'PT15H0M0S', 'PT16H0M0S', 6)
    expect(elementTexts(xml, 'ActualWork')).toEqual(['PT0H30M0S', 'PT0H30M0S'])
    expect(elementTexts(xml, 'RemainingWork')).toEqual(['PT7H30M0S', 'PT7H30M0S'])
    expect(elementTexts(xml, 'Work')).toEqual(['PT8H0M0S', 'PT8H0M0S'])
    const finished = taskXmlOf({
      actualStart: '2026-04-06', actualFinish: '2026-04-06',
    }, { project }, [calendar])
    expectDates(finished, april(6, '06:00:00'), april(6, '17:00:00'))
    expectDurations(finished, 'PT8H0M0S', ZERO_DURATION, 'PT8H0M0S', 100)
    const milestone = taskXmlOf({
      milestone: true, start: '2026-04-06', finish: '2026-04-06',
    }, { project }, [calendar])
    expectDates(milestone, april(6, '17:00:00'), april(6, '17:00:00'))
    const reversed = taskXmlOf({
      actualStart: april(6, '08:00:00'), actualStop: april(6, '07:00:00'), finish: '2026-04-07',
    }, { project }, [calendar])
    expectDurations(reversed, ZERO_DURATION, 'PT15H0M0S', 'PT15H0M0S', 0)
  })

  it('should recalculate the entire remaining plan before work starts', () => {
    const xml = taskXmlOf({
      grs: { passthrough: {
        Duration: 'PT1H', ActualDuration: 'PT2H', RemainingDuration: 'PT3H', PercentComplete: '77',
      } },
    })
    expectDurations(xml, ZERO_DURATION, 'PT40H0M0S', 'PT40H0M0S', 0)
    const calendar: Calendar = {
      uid: 1,
      isBaseCalendar: true,
      weekDays: [{ dayType: 2, dayWorking: true, workingTimes: [{ fromTime: '09:00:00', toTime: '11:00:00' }] }],
    }
    const edited = taskXmlOf({
      grs: { passthrough: { Duration: 'PT40H0M0S', ConstraintType: '3', TotalSlack: '7' } },
    }, { scheduleData: { sourceFormat: 'mspdi12' } }, [calendar])
    expectDurations(edited, ZERO_DURATION, 'PT2H0M0S', 'PT2H0M0S', 0)
    expect(elementTexts(edited, 'ConstraintType')).toEqual(['3'])
    expect(elementTexts(edited, 'TotalSlack')).toEqual(['7'])
  })

  it('should write zero durations and percent for an unstarted milestone', () => {
    const xml = taskXmlOf({ milestone: true, start: MONDAY_START, finish: MONDAY_FINISH })
    expectDates(xml, MONDAY_START, MONDAY_FINISH)
    expectDurations(xml, ZERO_DURATION, ZERO_DURATION, ZERO_DURATION, 0)
  })

  it('should count working time through a suspension and round the completion ratio', () => {
    for (const suspension of [{}, { isSuspended: true }, { isSuspended: true, plannedResume: FRIDAY_FINISH }]) {
      const xml = taskXmlOf({ actualStart: MONDAY_START, actualStop: TUESDAY_NOON, ...suspension })
      expectDurations(xml, 'PT12H0M0S', 'PT28H0M0S', 'PT40H0M0S', 30)
    }
    const rounded = taskXmlOf({
      actualStart: MONDAY_START, actualStop: april(6, '08:23:00'), finish: april(7, '08:17:00'),
    }, {}, [{
      uid: 1,
      isBaseCalendar: true,
      weekDays: [
        { dayType: 2, dayWorking: true, workingTimes: [{ fromTime: '08:00:00', toTime: '08:23:00' }] },
        { dayType: 3, dayWorking: true, workingTimes: [{ fromTime: '08:00:00', toTime: '08:17:00' }] },
      ],
    }])
    expectDurations(rounded, 'PT0H23M0S', 'PT0H17M0S', 'PT0H40M0S', 58)
  })

  it('should leave all working time remaining at the instant work starts', () => {
    const xml = taskXmlOf({ actualStart: TUESDAY_START, actualStop: TUESDAY_START })
    expectDurations(xml, ZERO_DURATION, 'PT32H0M0S', 'PT32H0M0S', 0)
  })

  it('should include the extension through the next working day', () => {
    for (const suspension of [{}, { isSuspended: true }, { isSuspended: true, plannedResume: april(14) }]) {
      const xml = taskXmlOf({ actualStart: MONDAY_START, actualStop: FRIDAY_FINISH, ...suspension })
      expectDurations(xml, 'PT40H0M0S', 'PT8H0M0S', 'PT48H0M0S', 83)
    }
  })

  it('should cap unfinished work at 99 percent when the date limit leaves no remainder', () => {
    const columns = { start: LIMIT_START, finish: LIMIT_FINISH, actualStop: LIMIT_FINISH }
    const calendars = [limitCalendar('17:00:00')]
    expectDurations(taskXmlOf({ ...columns, actualStart: LIMIT_START }, {}, calendars),
      'PT9H0M0S', ZERO_DURATION, 'PT9H0M0S', 99)
    expectDurations(taskXmlOf({ ...columns, actualStart: LIMIT_FINISH }, {}, calendars),
      ZERO_DURATION, ZERO_DURATION, ZERO_DURATION, 0)
  })

  it('should cap completion when the remaining days are all nonworking', () => {
    const xml = taskXmlOf({ finish: april(12, '17:00:00'), actualStart: MONDAY_START, actualStop: FRIDAY_FINISH })
    expectDurations(xml, 'PT40H0M0S', ZERO_DURATION, 'PT40H0M0S', 99)
  })

  it('should write full completion even when a finished milestone has zero duration', () => {
    const xml = taskXmlOf({ actualStart: TUESDAY_START, actualFinish: WEDNESDAY_FINISH })
    expectDurations(xml, 'PT16H0M0S', ZERO_DURATION, 'PT16H0M0S', 100)
    const milestone = { milestone: true, start: MONDAY_FINISH, finish: MONDAY_FINISH, actualFinish: MONDAY_FINISH }
    expectDurations(taskXmlOf({ ...milestone, actualStart: MONDAY_FINISH }),
      ZERO_DURATION, ZERO_DURATION, ZERO_DURATION, 100)
    expectDurations(taskXmlOf({ ...milestone, actualStart: MONDAY_START }),
      'PT8H0M0S', ZERO_DURATION, 'PT8H0M0S', 100)
  })

  it('should exclude nonworking edge days from actual and remaining durations', () => {
    const saturday = april(4, '08:00:00')
    const sunday = april(12, '17:00:00')
    const xml = taskXmlOf({ start: saturday, finish: sunday, actualStart: saturday, actualStop: TUESDAY_FINISH })
    expectDurations(xml, 'PT16H0M0S', 'PT24H0M0S', 'PT40H0M0S', 40)
    expectDurations(taskXmlOf({ start: saturday, finish: MONDAY_FINISH }),
      ZERO_DURATION, 'PT8H0M0S', 'PT8H0M0S', 0)
  })

  it('should distribute both durations over the current assignments', () => {
    const xml = exportOf({
      tasks: [taskRow(1, { actualStart: MONDAY_START, actualStop: TUESDAY_NOON })],
      scheduleData: TWO_ASSIGNEES,
    })
    expect(elementTexts(xml, 'Units')).toEqual(['0.5', '0.5'])
    expect(elementTexts(xml, 'ActualWork')).toEqual(['PT6H0M0S', 'PT6H0M0S'])
    expect(elementTexts(xml, 'RemainingWork')).toEqual(['PT14H0M0S', 'PT14H0M0S'])
    expect(elementTexts(xml, 'Work')).toEqual(['PT20H0M0S', 'PT20H0M0S'])
  })

  it('should keep the uncapped actual-to-planned percentage separate from MSPDI completion', () => {
    const document = asDocument({
      tasks: [taskRow(1, { finish: MONDAY_FINISH, actualStart: april(4, '08:00:00'), actualStop: TUESDAY_FINISH })],
    })
    const xml = taskElementOf(mspdiFromDocument(document, LAST_SAVED).text, 1)
    expectDurations(xml, 'PT16H0M0S', 'PT8H0M0S', 'PT24H0M0S', 67)
    expect(actualToPlannedDurationPercent(workingCalendarOf(document.scheduleData), taskOf(document, 1))).toBe(300)
  })

  it('should exclude the nonworking actual edge counted by the screen', () => {
    const document = asDocument({
      tasks: [taskRow(1, { actualStart: april(4, '08:00:00'), actualStop: MONDAY_FINISH })],
    })
    const xml = taskElementOf(mspdiFromDocument(document, LAST_SAVED).text, 1)
    expectDurations(xml, 'PT8H0M0S', 'PT32H0M0S', 'PT40H0M0S', 20)
    const counter = workingTimeCounterOf(workingCalendarOf(document.scheduleData))
    expect(counter.actualLengthMinutes(taskOf(document, 1))).toBe(960)
  })

  // Spec: EX-32, EX-33, EX-38, MR-14
  it('should write the actual working time of an unfinished milestone, so the reread keeps it', () => {
    const milestone = { milestone: true, start: MONDAY_FINISH, finish: MONDAY_FINISH, actualStop: MONDAY_FINISH }
    expectDurations(taskXmlOf({ ...milestone, actualStart: MONDAY_FINISH }), ZERO_DURATION, 'PT8H0M0S', 'PT8H0M0S', 0)
    const worked = taskXmlOf({ ...milestone, actualStart: MONDAY_START })
    expectDurations(worked, 'PT8H0M0S', 'PT8H0M0S', 'PT16H0M0S', 50)
  })
})
