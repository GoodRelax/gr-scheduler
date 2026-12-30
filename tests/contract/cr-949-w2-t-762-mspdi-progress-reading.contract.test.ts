// File: cr-949-w2-t-762-mspdi-progress-reading.contract.test: Checks MSPDI progress and excluded references.

import { describe, expect, it } from 'vitest'
import { documentFromMspdi } from '../../src/adapter/document-codec/document-codec'
import {
  progressStatus,
  type ProgressStatus,
  type Task,
} from '../../src/entity/document-model/schedule/schedule'
import { importDocument } from '../../src/use-case/import-document/import-document'
import { asDocument, mspdiTask, mspdiText } from '../unit/cr-646-stage'

const TASK_UID = 1
const PLANNED_START = '2027-01-04T08:00:00'
const PLANNED_FINISH = '2027-01-05T17:00:00'
const ACTUAL_START = '2027-01-04T09:00:00'
const ACTUAL_STOP = '2027-01-04T11:00:00'
const ACTUAL_FINISH = '2027-01-05T16:00:00'
const PLANNED_RESUME = '2027-01-06T10:00:00'
const MILESTONE_DATE = '2027-01-04T17:00:00'
const START_LEAF = `<ActualStart>${ACTUAL_START}</ActualStart>`
const STOP_LEAF = `<Stop>${ACTUAL_STOP}</Stop>`
const FINISH_LEAF = `<ActualFinish>${ACTUAL_FINISH}</ActualFinish>`
const RESUME_LEAF = `<Resume>${PLANNED_RESUME}</Resume>`
const ZERO_DURATION = '<ActualDuration>PT0H0M0S</ActualDuration>'
const NEGATIVE_DURATION = '<ActualDuration>-PT1H</ActualDuration>'
const PROGRESS_KEYS = ['actualStart', 'actualStop', 'isSuspended', 'plannedResume', 'actualFinish'] as const
const HOST = asDocument()

type ExpectedProgress = Pick<Task, typeof PROGRESS_KEYS[number]>

// Spec: MR-12
/** @purity pure */
function completionLeaf(percent: string | number): string {
  return `<PercentComplete>${percent}</PercentComplete>`
}

// Spec: MR-11, MR-14
/** @purity pure */
function taskXml(extra: string, isMilestone = false): string {
  if (!isMilestone) return mspdiTask(TASK_UID, PLANNED_START, PLANNED_FINISH, extra)
  return mspdiTask(TASK_UID, MILESTONE_DATE, MILESTONE_DATE, extra)
    .replace('<Milestone>0</Milestone>', '<Milestone>1</Milestone>')
    .replace('<Duration>PT40H0M0S</Duration>', '<Duration>PT0M</Duration>')
}

// Spec: MR-9, MR-18
/** @purity pure */
function readingOf(tasks: string) {
  const reading = documentFromMspdi(mspdiText({ tasks }), HOST)
  if (!reading.ok) throw new Error(JSON.stringify(reading.faults))
  return reading
}

// Spec: MR-7, MR-13, IMPS-759
/** @purity pure */
function taskOnProjectCalendar(extra: string): Task {
  const exception = [
    '<Exceptions><Exception><TimePeriod>',
    '<FromDate>2027-01-05T00:00:00</FromDate><ToDate>2027-01-05T23:59:00</ToDate>',
    '</TimePeriod><Type>1</Type><Period>1</Period><DayWorking>1</DayWorking>',
    '<WorkingTimes><WorkingTime><FromTime>14:00:00</FromTime><ToTime>16:00:00</ToTime>',
    '</WorkingTime></WorkingTimes></Exception></Exceptions>',
  ].join('')
  const xml = mspdiText({ tasks: taskXml(extra) })
    .replaceAll('<FromTime>08:00:00</FromTime>', '<FromTime>10:00:00</FromTime>')
    .replaceAll('<ToTime>17:00:00</ToTime>', '<ToTime>15:00:00</ToTime>')
    .replace('</Calendar>', `${exception}</Calendar>`)
  const reading = documentFromMspdi(xml, HOST)
  if (!reading.ok) throw new Error(JSON.stringify(reading.faults))
  const task = reading.document.scheduleData.tasks?.[0]
  if (task === undefined) throw new Error('The task was excluded')
  return task
}

// Spec: T-019, T-019a, IMPS-392, IMPS-469
/** @purity non-pure */
function expectProgress(
  extra: string,
  status: ProgressStatus,
  expected: ExpectedProgress,
  isMilestone = false,
): Task {
  const reading = readingOf(taskXml(extra, isMilestone))
  const tasks = reading.document.scheduleData.tasks ?? []
  expect(tasks).toHaveLength(1)
  const task = tasks[0]
  if (task === undefined) throw new Error('The task was excluded')
  expect(progressStatus(task)).toBe(status)
  const progress = Object.fromEntries(PROGRESS_KEYS.filter((key) => Object.hasOwn(task, key)).map((key) => [key, task[key]]))
  expect(progress).toStrictEqual(expected)
  expect(task).not.toHaveProperty('percentComplete')
  expect(task).not.toHaveProperty('resumeValid')
  expect(task.grs.passthrough ?? {}).not.toHaveProperty('ActualDuration')
  expect(task.grs.passthrough ?? {}).not.toHaveProperty('PercentComplete')
  expect(task.grs.passthrough ?? {}).not.toHaveProperty('ResumeValid')
  expect(reading.droppedTaskNames).toEqual([])
  return task
}

// Spec: MR-11, MR-14, MR-18
/** @purity non-pure */
function expectExclusion(extra: string, isMilestone = false): void {
  const reading = readingOf(taskXml(extra, isMilestone))
  expect(reading.document.scheduleData.tasks ?? []).toEqual([])
  expect(reading.document.scheduleData.taskGroups ?? []).toEqual([])
  expect(reading.droppedTaskNames).toEqual(['M1'])
}

// Spec: MR-5, MR-6, MR-7, MR-12, MR-13, MR-14, T-019
describe('T-762 MSPDI progress reading', () => {
  it('I-1 should omit every actual key without start evidence', () => {
    for (const extra of ['', ZERO_DURATION, completionLeaf(0), ZERO_DURATION + completionLeaf(0)]) {
      expectProgress(extra, 'notStarted', {})
    }
  })

  it('I-2 should put the stop at the actual start without the edit floor', () => {
    expectProgress(START_LEAF, 'inProgress', { actualStart: ACTUAL_START, actualStop: ACTUAL_START })
  })

  it('I-3 should keep an explicit stop without a resume', () => {
    expectProgress(START_LEAF + STOP_LEAF, 'inProgress', {
      actualStart: ACTUAL_START, actualStop: ACTUAL_STOP,
    })
  })

  it('I-4 should suspend across working time on a later day', () => {
    expectProgress(START_LEAF + STOP_LEAF + completionLeaf(45) + RESUME_LEAF, 'suspendedWithResumeDate', {
      actualStart: ACTUAL_START, actualStop: ACTUAL_STOP, isSuspended: true, plannedResume: PLANNED_RESUME,
    })
  })

  // Spec: MR-13, IMPS-766, PA-3
  it('I-4b should suspend after a midnight stop and a resume that morning', () => {
    const stop = '2027-01-05T00:00:00'
    const resume = '2027-01-05T10:00:00'
    const extra = START_LEAF + `<Stop>${stop}</Stop><Resume>${resume}</Resume>` + completionLeaf(40)
    expectProgress(extra, 'suspendedWithResumeDate', {
      actualStart: ACTUAL_START, actualStop: stop, isSuspended: true, plannedResume: resume,
    })
  })

  it('I-5 should ignore a resume on the stop day', () => {
    expectProgress(START_LEAF + STOP_LEAF + '<Resume>2027-01-04T16:00:00</Resume>', 'inProgress', {
      actualStart: ACTUAL_START, actualStop: ACTUAL_STOP,
    })
  })

  it('I-6 should ignore a resume before or at the next working start', () => {
    const fridayEnd = '2027-01-08T17:00:00'
    for (const resume of ['2027-01-10T12:00:00', '2027-01-11T08:00:00']) {
      expectProgress(START_LEAF + `<Stop>${fridayEnd}</Stop><Resume>${resume}</Resume>`, 'inProgress', {
        actualStart: ACTUAL_START, actualStop: fridayEnd,
      })
    }
  })

  it('I-7 should ignore a resume at full completion without inferring a finish', () => {
    expectProgress(START_LEAF + STOP_LEAF + completionLeaf(100) + RESUME_LEAF, 'inProgress', {
      actualStart: ACTUAL_START, actualStop: ACTUAL_STOP,
    })
  })

  it('I-8 should allow suspension when completion is invalid', () => {
    for (const percent of ['100.0', '150', 'text', '-1']) {
      expectProgress(START_LEAF + STOP_LEAF + completionLeaf(percent) + RESUME_LEAF, 'suspendedWithResumeDate', {
        actualStart: ACTUAL_START, actualStop: ACTUAL_STOP, isSuspended: true, plannedResume: PLANNED_RESUME,
      })
    }
  })

  it('I-9 should keep only the actual start and finish when finished', () => {
    expectProgress(START_LEAF + FINISH_LEAF + STOP_LEAF + RESUME_LEAF + NEGATIVE_DURATION, 'finished', {
      actualStart: ACTUAL_START, actualFinish: ACTUAL_FINISH,
    })
  })

  it('I-10 should supply the planned start for a finish alone', () => {
    expectProgress(FINISH_LEAF, 'finished', { actualStart: PLANNED_START, actualFinish: ACTUAL_FINISH })
  })

  it('I-11 should exclude a finish before the supplied start', () => {
    expectExclusion('<ActualFinish>2027-01-03T17:00:00</ActualFinish>')
  })

  it('I-12 should supply the planned start and rounded working minutes', () => {
    expectProgress(completionLeaf(33), 'inProgress', {
      actualStart: PLANNED_START, actualStop: '2027-01-04T14:17:00',
    })
  })

  it('I-13 should use completion when the written actual duration is zero', () => {
    expectProgress(ZERO_DURATION + completionLeaf(33), 'inProgress', {
      actualStart: PLANNED_START, actualStop: '2027-01-04T14:17:00',
    })
  })

  it('I-14 should advance the full plan without an actual finish', () => {
    expectProgress(completionLeaf(100), 'inProgress', {
      actualStart: PLANNED_START, actualStop: PLANNED_FINISH,
    })
  })

  it('I-15 should suspend after a stop supplied from completion', () => {
    expectProgress(completionLeaf(50) + RESUME_LEAF, 'suspendedWithResumeDate', {
      actualStart: PLANNED_START, actualStop: '2027-01-04T17:00:00',
      isSuspended: true, plannedResume: PLANNED_RESUME,
    })
  })

  it('I-16 should advance from the explicit actual start using completion', () => {
    for (const duration of ['', ZERO_DURATION]) {
      expectProgress(START_LEAF + duration + completionLeaf(50), 'inProgress', {
        actualStart: ACTUAL_START, actualStop: '2027-01-05T09:00:00',
      })
    }
  })

  it('I-17 should prefer positive actual duration over completion', () => {
    expectProgress(START_LEAF + '<ActualDuration>PT4H</ActualDuration>' + completionLeaf(100), 'inProgress', {
      actualStart: ACTUAL_START, actualStop: '2027-01-04T14:00:00',
    })
  })

  it('I-18 should exclude negative duration after an explicit start', () => {
    expectExclusion(START_LEAF + NEGATIVE_DURATION)
  })

  it('I-19 should supply the planned start for positive duration', () => {
    expectProgress('<ActualDuration>PT4H</ActualDuration>', 'inProgress', {
      actualStart: PLANNED_START, actualStop: '2027-01-04T12:00:00',
    })
  })

  it('I-20 should ignore negative duration without start evidence', () => {
    expectProgress(NEGATIVE_DURATION, 'notStarted', {})
  })

  it('I-21 should supply the planned start for an explicit stop', () => {
    expectProgress(STOP_LEAF, 'inProgress', { actualStart: PLANNED_START, actualStop: ACTUAL_STOP })
    expectProgress(STOP_LEAF + RESUME_LEAF, 'suspendedWithResumeDate', {
      actualStart: PLANNED_START, actualStop: ACTUAL_STOP, isSuspended: true, plannedResume: PLANNED_RESUME,
    })
  })

  it('I-22 should ignore any resume without start evidence', () => {
    for (const percent of ['100.0', '150', 'text', '0']) {
      expectProgress(ZERO_DURATION + completionLeaf(percent) + '<Resume>unusable</Resume>', 'notStarted', {})
    }
  })

  it('I-23 should drop contradictory completion on a finished task', () => {
    expectProgress(START_LEAF + FINISH_LEAF + completionLeaf(30), 'finished', {
      actualStart: ACTUAL_START, actualFinish: ACTUAL_FINISH,
    })
  })

  it('I-24 should exclude a reversed actual stop or finish', () => {
    expectExclusion(START_LEAF + `<Stop>${PLANNED_START}</Stop>`)
    expectExclusion(START_LEAF + `<ActualFinish>${PLANNED_START}</ActualFinish>`)
  })

  it('I-25 should exclude actual dates outside the accepted range', () => {
    expectExclusion('<ActualStart>1983-12-31T08:00:00</ActualStart>')
    expectExclusion(START_LEAF + '<Stop>2150-01-01T08:00:00</Stop>')
    expectExclusion('<ActualStart>2149-12-31T17:00:00</ActualStart><ActualDuration>PT8H</ActualDuration>')
  })

  it('I-26 should keep future actuals without an assignee', () => {
    const futureStart = '2100-01-04T08:00:00'
    const futureStop = '2100-01-05T17:00:00'
    expectProgress(`<ActualStart>${futureStart}</ActualStart><Stop>${futureStop}</Stop>`, 'inProgress', {
      actualStart: futureStart, actualStop: futureStop,
    })
  })

  it('I-27 should keep a stop after the planned finish', () => {
    expectProgress(START_LEAF + `<Stop>${PLANNED_RESUME}</Stop>`, 'inProgress', {
      actualStart: ACTUAL_START, actualStop: PLANNED_RESUME,
    })
  })

  it('I-28 should keep an unstarted milestone', () => {
    expectProgress('', 'notStarted', {}, true)
  })

  it('I-29 should keep a finished milestone', () => {
    expectProgress(START_LEAF + `<ActualFinish>${MILESTONE_DATE}</ActualFinish>`, 'finished', {
      actualStart: ACTUAL_START, actualFinish: MILESTONE_DATE,
    }, true)
    expectProgress(FINISH_LEAF, 'finished', {
      actualStart: ACTUAL_FINISH, actualFinish: ACTUAL_FINISH,
    }, true)
  })

  it('I-30 should exclude an unfinished started milestone', () => {
    for (const extra of [START_LEAF, completionLeaf(40), completionLeaf(100)]) {
      expectExclusion(extra, true)
    }
  })

  it('I-31 should exclude a milestone with suspension evidence', () => {
    expectExclusion(START_LEAF + STOP_LEAF + RESUME_LEAF, true)
  })

  it('I-32 should produce identical readings for either ResumeValid value', () => {
    const extra = START_LEAF + STOP_LEAF + RESUME_LEAF
    const expected = readingOf(taskXml(extra))
    for (const value of ['0', '1', 'unusable']) {
      expect(readingOf(taskXml(extra + `<ResumeValid>${value}</ResumeValid>`))).toStrictEqual(expected)
    }
  })

  it('I-33 should align an absent or earlier milestone start with its finish', () => {
    for (const start of ['', START_LEAF]) {
      expectProgress(start + FINISH_LEAF, 'finished', {
        actualStart: ACTUAL_FINISH, actualFinish: ACTUAL_FINISH,
      }, true)
    }
    expectExclusion(`<ActualStart>${PLANNED_RESUME}</ActualStart>` + FINISH_LEAF, true)
  })

  // Spec: MR-6, IMPS-409, IMPS-766, WT-5
  it('I-33b should keep a milestone start on the day closed by a midnight finish', () => {
    const finish = '2027-01-05T00:00:00'
    expectProgress(START_LEAF + `<ActualFinish>${finish}</ActualFinish>`, 'finished', {
      actualStart: ACTUAL_START, actualFinish: finish,
    }, true)
  })

  // Spec: MR-6, IMPS-409, IMPS-766, WT-5
  it('I-33c should replace a midnight milestone start belonging to the preceding day', () => {
    const start = '2027-01-04T00:00:00'
    const extra = `<ActualStart>${start}</ActualStart><ActualFinish>${MILESTONE_DATE}</ActualFinish>`
    expectProgress(extra, 'finished', {
      actualStart: MILESTONE_DATE, actualFinish: MILESTONE_DATE,
    }, true)
  })

  // Spec: SCN-311, MR-6, MR-14
  it('I-33d should apply the milestone rules only to a Duration of 0 minutes, or to equal ends without a Duration', () => {
    const shipping = START_LEAF.replace(ACTUAL_START, MILESTONE_DATE)
    for (const duration of ['<Duration>PT0M</Duration>', '<Duration>PT0H0M30S</Duration>', '']) {
      const tasks = taskXml(shipping, true).replace('<Duration>PT0M</Duration>', duration)
      expect(readingOf(tasks).droppedTaskNames).toEqual(['M1'])
    }
    const spanned = (extra: string): string => mspdiTask(TASK_UID, '2027-01-04T08:00:00', '2027-01-08T17:00:00', extra)
      .replace('<Milestone>0</Milestone>', '<Milestone>1</Milestone>')
    for (const duration of ['<Duration>PT40H0M0S</Duration>', '']) {
      const started = spanned('<ActualStart>2027-01-05T08:00:00</ActualStart>').replace('<Duration>PT40H0M0S</Duration>', duration)
      const inspection = readingOf(started).document.scheduleData.tasks?.[0]
      expect(inspection === undefined ? undefined : progressStatus(inspection)).toBe('inProgress')
      expect(inspection).toMatchObject({ milestone: true, actualStart: '2027-01-05T08:00:00' })
    }
    const delivery = '<ActualStart>2027-01-04T08:00:00</ActualStart><ActualFinish>2027-01-08T17:00:00</ActualFinish>'
    const delivered = readingOf(spanned(delivery)).document.scheduleData.tasks?.[0]
    expect(delivered).toMatchObject({ milestone: true, actualStart: '2027-01-04T08:00:00', actualFinish: '2027-01-08T17:00:00' })
  })

  // Spec: MR-14, FR-303
  it('I-33l should keep a started milestone whose Duration this reader cannot measure, and tell the Duration', () => {
    const tasks = taskXml(START_LEAF.replace(ACTUAL_START, MILESTONE_DATE), true).replace('<Duration>PT0M</Duration>', '<Duration>P1M</Duration>')
    const reading = readingOf(tasks)
    expect(reading.droppedTaskNames, 'MR-14: P1M is a Duration, neither 0 minutes nor absent').toEqual([])
    expect(JSON.stringify(reading), 'FR-303').toContain('/Duration","what":"is not a length this reader measures: P1M')
  })

  // Spec: WT-5, IMPS-766, MR-7
  it('I-33h should count the stop of a dated milestone from the finish side of its date-only start', () => {
    const tasks = mspdiTask(TASK_UID, '2027-01-04T08:00:00', '2027-01-08T17:00:00', '<ActualStart>2027-01-04</ActualStart><ActualDuration>PT1H0M0S</ActualDuration>')
      .replace('<Milestone>0</Milestone>', '<Milestone>1</Milestone>')
    const task = readingOf(tasks).document.scheduleData.tasks?.[0]
    expect(task).toMatchObject({ milestone: true, actualStart: '2027-01-04', actualStop: '2027-01-05T09:00:00' })
  })

  // Spec: MR-13, WT-5, IMPS-766, IMPS-767, PA-2, PA-3
  it('I-33k should read the Resume of a dated milestone on the finish side, so a date-only Resume ends its day', () => {
    const suspendedBy = (stop: string, resume: string): Task | undefined => readingOf(
      mspdiTask(TASK_UID, '2027-01-04T08:00:00', '2027-01-08T17:00:00', `<ActualStart>2027-01-04T17:00:00</ActualStart><Stop>${stop}</Stop><Resume>${resume}</Resume>`)
        .replace('<Milestone>0</Milestone>', '<Milestone>1</Milestone>'),
    ).document.scheduleData.tasks?.[0]
    for (const resume of ['2027-01-06', '2027-01-06T17:00:00']) {
      const task = suspendedBy('2027-01-05T17:00:00', resume)
      expect(task === undefined ? undefined : progressStatus(task), `IMPS-767: ${resume} is the end of 6 January`).toBe('suspendedWithResumeDate')
      expect(task).toMatchObject({ milestone: true, isSuspended: true, plannedResume: resume })
    }
    const midnight = suspendedBy('2027-01-06T12:00:00', '2027-01-07T00:00:00')
    expect(midnight === undefined ? undefined : progressStatus(midnight), 'IMPS-766: the finish-side day of 7 January 00:00 is 6 January, the stop day').toBe('inProgress')
    expect(midnight?.plannedResume).toBeUndefined()
  })

  // Spec: MR-14, IMPS-764, SCN-521
  it('I-33g should judge equal ends without a Duration in the schedule zone and to the minute, not by the host clock', () => {
    const host = { ...HOST, scheduleData: { ...HOST.scheduleData, scheduleDataTimeZone: { utcOffset: '+09:00' } } } as typeof HOST
    const undated = (start: string, finish: string): string => mspdiTask(TASK_UID, start, finish, '<ActualStart>2027-01-08T09:00:00</ActualStart>')
      .replace('<Milestone>0</Milestone>', '<Milestone>1</Milestone>').replace('<Duration>PT40H0M0S</Duration>', '')
    const zoned = documentFromMspdi(mspdiText({ tasks: undated('2027-01-08T09:00:00', '2027-01-08T09:00:00Z') }), host)
    expect(zoned.ok && zoned.droppedTaskNames, 'a Finish of 18:00 in the schedule zone is no equal end').toEqual([])
    const seconds = documentFromMspdi(mspdiText({ tasks: undated('2027-01-08T17:00:00', '2027-01-08T17:00:30') }), host)
    expect(seconds.ok && seconds.droppedTaskNames, 'ends 30 seconds apart are one minute').toEqual(['M1'])
  })

  // Spec: MR-14, MR-6, SCN-523
  it('I-33i should keep a zero-Duration milestone whose Start and Finish differ as an in-progress task', () => {
    const across = mspdiTask(TASK_UID, '2027-01-08T17:00:00', '2027-01-11T08:00:00', '<ActualStart>2027-01-08</ActualStart>')
      .replace('<Milestone>0</Milestone>', '<Milestone>1</Milestone>').replace('<Duration>PT40H0M0S</Duration>', '<Duration>PT0H0M0S</Duration>')
    const opened = documentFromMspdi(mspdiText({ tasks: across }), HOST)
    expect(opened.ok && opened.droppedTaskNames, 'not left out (RS-50)').toEqual([])
    const task = opened.ok ? opened.document.scheduleData.tasks?.find((one) => one.name === 'M1') : undefined
    expect(task?.actualStart?.slice(0, 10)).toBe('2027-01-08')
    expect(task?.actualFinish).toBeUndefined()
  })

  // Spec: MR-14, MR-6
  it('I-33j should read a milestone whose Duration is negative as a task, not drop it as a zero-Duration milestone', () => {
    const negative = mspdiTask(TASK_UID, '2027-01-08T17:00:00', '2027-01-08T17:00:00', '<ActualStart>2027-01-08T17:00:00</ActualStart>')
      .replace('<Milestone>0</Milestone>', '<Milestone>1</Milestone>').replace('<Duration>PT40H0M0S</Duration>', '<Duration>-PT8H0M0S</Duration>')
    const opened = documentFromMspdi(mspdiText({ tasks: negative }), HOST)
    expect(opened.ok && opened.droppedTaskNames, 'MR-14: only a Duration of 0 minutes or none is a zero-Duration milestone').toEqual([])
  })

  // Spec: MR-7
  it('I-33e should never put the stop before an actual start that carries seconds', () => {
    const start = '2027-01-04T09:15:30'
    expectProgress(`<ActualStart>${start}</ActualStart>` + ZERO_DURATION, 'inProgress', { actualStart: start, actualStop: start })
  })

  // Spec: MR-7, IMPS-764
  it('I-33e2 should keep the seconds of a start written with a space between date and time', () => {
    const start = '2027-01-04 09:15:30'
    expectProgress(`<ActualStart>${start}</ActualStart>` + ZERO_DURATION, 'inProgress', { actualStart: start, actualStop: start })
  })

  // Spec: MR-7, IMPS-767, WT-4
  it('I-33f should put a zero-minute stop on the instant of a date-only start, not on its end of day', () => {
    expectProgress('<ActualStart>2027-01-04</ActualStart>' + ZERO_DURATION, 'inProgress', {
      actualStart: '2027-01-04', actualStop: '2027-01-04T08:00:00',
    })
  })

  it('I-34 should truncate actual duration seconds before testing for zero', () => {
    const seconds = '<ActualDuration>PT30S</ActualDuration>'
    expectProgress(START_LEAF + seconds, 'inProgress', {
      actualStart: ACTUAL_START, actualStop: ACTUAL_START,
    })
    expectProgress(seconds, 'notStarted', {})
    expectProgress(seconds + completionLeaf(50), 'inProgress', {
      actualStart: PLANNED_START, actualStop: '2027-01-04T17:00:00',
    })
  })

  it('I-35 should accept forty percent without actual dates', () => {
    expectProgress(completionLeaf(40), 'inProgress', {
      actualStart: PLANNED_START, actualStop: '2027-01-04T15:24:00',
    })
  })

  // Spec: MR-7, IMPS-421, IMPS-460, IMPS-473
  it('MR-7 should count and advance through project working hours and an exception', () => {
    const fromCompletion = taskOnProjectCalendar(completionLeaf(75))
    expect(fromCompletion).toMatchObject({
      actualStart: PLANNED_START, actualStop: '2027-01-05T14:30:00',
    })
    const fromDuration = taskOnProjectCalendar('<ActualDuration>PT5H</ActualDuration>')
    expect(fromDuration).toMatchObject({
      actualStart: PLANNED_START, actualStop: '2027-01-05T15:00:00',
    })
  })

  // Spec: MR-13, PA-2, PA-3, IMPS-759
  it('MR-13 should require working time after the project day ends and the exception begins', () => {
    const stop = '2027-01-04T15:00:00'
    const extra = START_LEAF + `<Stop>${stop}</Stop>` + completionLeaf(40)
    const atOpening = taskOnProjectCalendar(extra + '<Resume>2027-01-05T14:00:00</Resume>')
    expect(progressStatus(atOpening)).toBe('inProgress')
    expect(atOpening.actualStop).toBe(stop)
    expect(atOpening).not.toHaveProperty('isSuspended')
    expect(atOpening).not.toHaveProperty('plannedResume')
    const resume = '2027-01-05T14:01:00'
    const afterOpening = taskOnProjectCalendar(extra + `<Resume>${resume}</Resume>`)
    expect(progressStatus(afterOpening)).toBe('suspendedWithResumeDate')
    expect(afterOpening).toMatchObject({ actualStop: stop, isSuspended: true, plannedResume: resume })
  })
})

// Spec: MR-3, MR-4, MR-10, MR-15, MR-17, MR-18, RS-121
describe('T-762 references and task values', () => {
  it('MR-3 should take the first completion leaf in file order', () => {
    const reading = readingOf(taskXml(completionLeaf(0) + completionLeaf(100)))
    expect(reading.duplicateLeaves).toBe(1)
    expect(reading.document.scheduleData.tasks?.[0]).not.toHaveProperty('actualStart')
  })

  it('MR-10 should refuse duplicate task UIDs before exclusion', () => {
    const reading = documentFromMspdi(mspdiText({ tasks: taskXml('') + taskXml(START_LEAF + NEGATIVE_DURATION) }), HOST)
    expect(reading).toMatchObject({ ok: false, reason: 'duplicateTaskUid' })
  })

  it('MR-10 should refuse a ring of predecessor links, a link to the task itself included', () => {
    const link = (uid: number): string => `<PredecessorLink><PredecessorUID>${String(uid)}</PredecessorUID><Type>1</Type></PredecessorLink>`
    const rings = [
      mspdiTask(1, PLANNED_START, PLANNED_FINISH, link(3)) + mspdiTask(2, PLANNED_START, PLANNED_FINISH, link(1))
        + mspdiTask(3, PLANNED_START, PLANNED_FINISH, link(2)),
      mspdiTask(1, PLANNED_START, PLANNED_FINISH, link(1)),
    ]
    for (const tasks of rings) expect(documentFromMspdi(mspdiText({ tasks }), HOST)).toMatchObject({ ok: false, reason: 'predecessorCycle' })
  })

  it('MR-10 should refuse a ring that passes through a task MR-11 leaves out, judging the file before exclusion', () => {
    const link = (uid: number): string => `<PredecessorLink><PredecessorUID>${String(uid)}</PredecessorUID><Type>1</Type></PredecessorLink>`
    const tasks = mspdiTask(1, PLANNED_START, PLANNED_FINISH, link(2)) + mspdiTask(2, PLANNED_FINISH, PLANNED_START, link(1))
    expect(documentFromMspdi(mspdiText({ tasks }), HOST)).toMatchObject({ ok: false, reason: 'predecessorCycle' })
  })

  // Spec: MR-11, MR-18, IMPS-937, IMPS-2228
  it('MR-18 should list a left-out task by a name over the column limit, which the document keeps only in passthrough', () => {
    const overLimit = 'z'.repeat(513)
    const named = (start: string, finish: string): string => mspdiTask(1, start, finish).replace(/<Name>[^<]*<\/Name>/, `<Name>${overLimit}</Name>`)
    expect(readingOf(named(PLANNED_FINISH, PLANNED_START)).droppedTaskNames, 'a finish before the start').toEqual([overLimit])
    const dateless = named(PLANNED_START, PLANNED_FINISH).replace(/<Start>[^<]*<\/Start>/, '').replace(/<Finish>[^<]*<\/Finish>/, '')
    expect(readingOf(dateless).droppedTaskNames, 'a named row without dates is no empty row').toEqual([overLimit])
  })

  it('MR-10 should read a chain and a diamond of predecessor links, which close no ring', () => {
    const link = (uid: number): string => `<PredecessorLink><PredecessorUID>${String(uid)}</PredecessorUID><Type>1</Type></PredecessorLink>`
    const diamond = mspdiTask(1, PLANNED_START, PLANNED_FINISH) + mspdiTask(2, PLANNED_START, PLANNED_FINISH, link(1))
      + mspdiTask(3, PLANNED_START, PLANNED_FINISH, link(1)) + mspdiTask(4, PLANNED_START, PLANNED_FINISH, link(2) + link(3))
    expect(readingOf(diamond).document.scheduleData.tasks).toHaveLength(4)
  })

  // Spec: MR-15, IMPS-2320
  // Why: BGQA143 Q4-2 turned this case round: the child is kept, and its parent reference is listed for QN-30 and RS-142.
  it('MR-15 keeps a surviving child whose parent was excluded and lists the parent reference', () => {
    const child = mspdiTask(2, PLANNED_START, PLANNED_FINISH)
      .replace('<OutlineLevel>1</OutlineLevel>', '<OutlineLevel>2</OutlineLevel>')
    for (const parent of [
      taskXml('').replace(`<Start>${PLANNED_START}</Start>`, ''),
      taskXml(START_LEAF + NEGATIVE_DURATION),
    ]) {
      const reading = readingOf(parent + child)
      expect(reading.document.scheduleData.tasks?.map((task) => [task.uid, task.parentTaskUid])).toEqual([[2, undefined]])
      expect(reading.removedParentReferences).toEqual([{ childName: 'M2', parentUid: TASK_UID }])
    }
  })

  // Spec: MR-15, IMPS-2320
  it('IMPS-2320: an excluded parent hands its child to the nearest kept ancestor, and the child keeps its own children', () => {
    const level = (xml: string, depth: number): string => xml.replace('<OutlineLevel>1</OutlineLevel>', `<OutlineLevel>${String(depth)}</OutlineLevel>`)
    const top = mspdiTask(10, PLANNED_START, PLANNED_FINISH)
    const excluded = level(mspdiTask(11, PLANNED_START, PLANNED_FINISH).replace(`<Start>${PLANNED_START}</Start>`, ''), 2)
    const child = level(mspdiTask(12, PLANNED_START, PLANNED_FINISH), 3)
    const grandchild = level(mspdiTask(13, PLANNED_START, PLANNED_FINISH), 4)
    const reading = readingOf(top + excluded + child + grandchild)
    expect(reading.document.scheduleData.tasks?.map((task) => [task.uid, task.parentTaskUid])).toEqual([[10, undefined], [12, 10], [13, 12]])
    expect(reading.removedParentReferences).toEqual([{ childName: 'M12', parentUid: 11 }])
  })

  // Spec: MR-15, IMPS-2320, AT-25
  it('IMPS-2320: a row two depths below the row before it has no parent row; it goes under that row and names no parent UID', () => {
    const level = (xml: string, depth: number): string => xml.replace('<OutlineLevel>1</OutlineLevel>', `<OutlineLevel>${String(depth)}</OutlineLevel>`)
    const first = level(mspdiTask(20, PLANNED_START, PLANNED_FINISH), 2)
    const top = mspdiTask(21, PLANNED_START, PLANNED_FINISH)
    const deep = level(mspdiTask(22, PLANNED_START, PLANNED_FINISH), 3)
    const reading = readingOf(top + deep)
    expect(reading.document.scheduleData.tasks?.map((task) => [task.uid, task.parentTaskUid])).toEqual([[21, undefined], [22, 21]])
    expect(reading.removedParentReferences).toEqual([{ childName: 'M22', parentUid: null }])
    const leading = readingOf(first + top)
    expect(leading.document.scheduleData.tasks?.map((task) => [task.uid, task.parentTaskUid])).toEqual([[20, undefined], [21, undefined]])
    expect(leading.removedParentReferences).toEqual([{ childName: 'M20', parentUid: null }])
  })

  it('MR-15 should preserve valid links and report each missing predecessor in file order', () => {
    const excluded = taskXml(START_LEAF + NEGATIVE_DURATION)
    const successor = mspdiTask(2, PLANNED_START, PLANNED_FINISH, [
      '<PredecessorLink><PredecessorUID>1</PredecessorUID><Type>1</Type></PredecessorLink>',
      '<PredecessorLink><PredecessorUID>3</PredecessorUID><Type>1</Type></PredecessorLink>',
      '<PredecessorLink><PredecessorUID>99</PredecessorUID><Type>1</Type></PredecessorLink>',
    ].join(''))
    const predecessor = mspdiTask(3, PLANNED_START, PLANNED_FINISH)
    const reading = readingOf(excluded + successor + predecessor)
    expect(reading.droppedTaskNames).toEqual(['M1'])
    expect(reading.skippedPredecessorLinks).toEqual([
      { successorName: 'M2', predecessorUid: 1 },
      { successorName: 'M2', predecessorUid: 99 },
    ])
    expect(reading.document.scheduleData.tasks?.[0]?.predecessorLinks).toEqual([{ predecessorUid: 3, type: 1 }])
    expect(reading.document.scheduleData.tasks?.[0]?.siblingIndex).toBe(0)
    const outcome = importDocument({
      current: HOST,
      incoming: reading.document,
      format: 'mspdi',
      choice: 'replace',
      isValidationPassed: true,
      isAnotherOpenInProgress: false,
      isUnsavedEditsDiscardConfirmed: true,
      merge: null,
      defaultSettings: {},
      importSessionId: 'progress-reading',
      skippedPredecessorLinks: reading.skippedPredecessorLinks,
    })
    if (!outcome.ok) throw new Error(outcome.refusal.what)
    expect(outcome.report.skippedPredecessorLinks).toEqual(reading.skippedPredecessorLinks)
  })

  it('MR-4 should carry a summary link without reporting it as missing', () => {
    const summary = '<Task><UID>0</UID><OutlineLevel>0</OutlineLevel><Name>Project</Name></Task>'
    const link = '<PredecessorLink><PredecessorUID>0</PredecessorUID><Type>1</Type></PredecessorLink>'
    const reading = readingOf(summary + taskXml(link))
    expect(reading.skippedPredecessorLinks).toEqual([])
    expect(reading.document.scheduleData.tasks?.[0]?.grs.passthrough?.['PredecessorLink']).toEqual([
      { PredecessorUID: '0', Type: '1' },
    ])
  })

  it('MR-17 should keep work and cost out of task and assignee values', () => {
    const quantities = '<Work>PT8H</Work><ActualWork>PT4H</ActualWork><Cost>500</Cost><ActualCost>250</ActualCost>'
    const xml = mspdiText({ tasks: taskXml(quantities) }).replace('</Project>', [
      `<Resources><Resource><UID>2</UID><Name>Worker</Name>${quantities}</Resource></Resources>`,
      `<Assignments><Assignment><UID>3</UID><TaskUID>1</TaskUID><ResourceUID>2</ResourceUID>${quantities}</Assignment></Assignments>`,
      '</Project>',
    ].join(''))
    const reading = documentFromMspdi(xml, HOST)
    if (!reading.ok) throw new Error(JSON.stringify(reading.faults))
    const schedule = reading.document.scheduleData
    const task = schedule.tasks?.[0]
    expect(task).toBeDefined()
    expect(task?.actualStart).toBeUndefined()
    for (const row of [task, schedule.resources?.[0], schedule.assignments?.[0]]) {
      expect(row).toBeDefined()
      for (const key of ['work', 'actualWork', 'cost', 'actualCost']) {
        expect(row).not.toHaveProperty(key)
      }
    }
  })

  // Spec: AT-187, AT-195, IMPS-936
  it('AT-187 and AT-195 should position carried rows after the nearest surviving row', () => {
    const tasks = [
      taskXml(START_LEAF + NEGATIVE_DURATION),
      '<Task><UID>11</UID><IsNull>1</IsNull></Task>',
      mspdiTask(2, PLANNED_START, PLANNED_FINISH),
      mspdiTask(3, PLANNED_START, PLANNED_FINISH),
      mspdiTask(4, PLANNED_FINISH, PLANNED_START),
      mspdiTask(5, PLANNED_START, PLANNED_FINISH, START_LEAF + NEGATIVE_DURATION),
      '<Task><UID>12</UID><IsNull>1</IsNull></Task>',
    ].join('')
    const assignments = [
      '<Assignments>',
      '<Assignment><UID>21</UID><TaskUID>1</TaskUID></Assignment>',
      '<Assignment><UID>22</UID><TaskUID>2</TaskUID><ResourceUID>-65535</ResourceUID></Assignment>',
      '<Assignment><UID>23</UID><TaskUID>2</TaskUID></Assignment>',
      '<Assignment><UID>24</UID><TaskUID>3</TaskUID></Assignment>',
      '<Assignment><UID>25</UID><TaskUID>4</TaskUID></Assignment>',
      '<Assignment><UID>26</UID><TaskUID>5</TaskUID></Assignment>',
      '<Assignment><UID>27</UID><TaskUID>3</TaskUID><ResourceUID>-65535</ResourceUID></Assignment>',
      '<Assignment><UID>28</UID><TaskUID>5</TaskUID><ResourceUID>-65535</ResourceUID></Assignment>',
      '</Assignments>',
    ].join('')
    const xml = mspdiText({ tasks }).replace('</Project>', `${assignments}</Project>`)
    const reading = documentFromMspdi(xml, HOST)
    if (!reading.ok) throw new Error(JSON.stringify(reading.faults))
    const schedule = reading.document.scheduleData
    expect(schedule.tasks?.map((task) => task.uid)).toStrictEqual([2, 3])
    expect(schedule.assignments?.map((assignment) => assignment.uid)).toStrictEqual([23, 24])
    expect(schedule.passthroughTasks).toStrictEqual([
      { mspdiElement: { UID: '11', IsNull: '1' } },
      { precedingTaskUid: 3, mspdiElement: { UID: '12', IsNull: '1' } },
    ])
    expect(schedule.passthroughAssignments).toStrictEqual([
      { mspdiElement: { UID: '22', TaskUID: '2', ResourceUID: '-65535' } },
      { precedingAssignmentUid: 24, mspdiElement: { UID: '27', TaskUID: '3', ResourceUID: '-65535' } },
    ])
  })

  it('IMPS-936 should remove an assignment to an excluded task', () => {
    const xml = mspdiText({ tasks: taskXml(START_LEAF + NEGATIVE_DURATION) }).replace(
      '</Project>',
      '<Assignments><Assignment><UID>7</UID><TaskUID>1</TaskUID></Assignment></Assignments></Project>',
    )
    const reading = documentFromMspdi(xml, HOST)
    if (!reading.ok) throw new Error(JSON.stringify(reading.faults))
    expect(reading.document.scheduleData.assignments ?? []).toEqual([])
  })
})
