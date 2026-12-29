import { describe, expect, it } from 'vitest'

import { progressStatus } from '../../src/entity/document-model/schedule/schedule'
import { checkOpen, mspdiText, readMspdi, taskOf } from './codex-uat-codec-stage'

const START = '2026-04-06T08:00:00'
const FINISH = '2026-04-06T17:00:00'
const LATER_START = '2026-04-06T09:00:00'
const TEN = '2026-04-06T10:00:00'
const NOON = '2026-04-06T12:00:00'
const TWO = '2026-04-06T14:00:00'

const leaf = (name: string, text: string): string => `<${name}>${text}</${name}>`
const actualStart = (text = START): string => leaf('ActualStart', text)
const percent = (text: string | undefined): string => text === undefined ? '' : leaf('PercentComplete', text)
const duration = (text: string): string => leaf('ActualDuration', text)

function importedTask(leaves: string, start = START, finish = FINISH) {
  return taskOf(readMspdi(mspdiText(start, finish, 'PT8H', leaves)).document)
}

describe('CR-949 MSPDI actual dates', () => {
  // Spec: MR-5
  // Given the task has or lacks ActualStart and the file has zero, positive or absent PercentComplete.
  // When GRS imports the task.
  // Then actualStart follows the file value or the planned start under the filling rule.
  it.each([
    { writtenStart: LATER_START, filePercent: '0', expected: LATER_START },
    { writtenStart: LATER_START, filePercent: '1', expected: LATER_START },
    { writtenStart: LATER_START, filePercent: undefined, expected: LATER_START },
    { writtenStart: undefined, filePercent: '0', expected: undefined },
    { writtenStart: undefined, filePercent: '1', expected: START },
    { writtenStart: undefined, filePercent: undefined, expected: undefined },
  ])('reads ActualStart $writtenStart with PercentComplete $filePercent', ({ writtenStart, filePercent, expected }) => {
    const startLeaf = writtenStart === undefined ? '' : actualStart(writtenStart)
    expect(importedTask(startLeaf + percent(filePercent)).actualStart).toBe(expected)
  })

  // Spec: MR-6, MR-7
  // Given the file says 100 percent and has no ActualFinish.
  // When GRS imports the task.
  // Then the task stays in progress even when the filled stop equals the planned finish.
  it('leaves actualFinish absent at 100 percent', () => {
    const task = importedTask(percent('100'))
    expect(task.actualStart).toBe(START)
    expect(task.actualFinish).toBeUndefined()
    expect(task.stop).toBe(FINISH)
    expect(progressStatus(task)).toBe('inProgress')
  })

  // Spec: MR-6, MR-7
  // Given ActualFinish and a duration are present.
  // When GRS imports the task with or without an explicit Stop.
  // Then ActualFinish is kept and only an explicit Stop survives.
  it.each([
    { stopLeaf: '', expected: undefined },
    { stopLeaf: leaf('Stop', TEN), expected: TEN },
  ])('keeps ActualFinish and preserves Stop $expected', ({ stopLeaf, expected }) => {
    const task = importedTask(actualStart() + leaf('ActualFinish', NOON) + stopLeaf + duration('PT1H'))
    expect(task.actualFinish).toBe(NOON)
    expect(task.stop).toBe(expected)
    expect(task.percentComplete).toBe(50)
    expect(progressStatus(task)).toBe('finished')
  })

  // Spec: MR-7, IMPS-421
  // Given an open actual span has ActualDuration and the listed PercentComplete.
  // When GRS imports the task.
  // Then GRS advances by ActualDuration to the earliest working time boundary.
  it.each(['0', '50', '100', undefined])('advances by ActualDuration with PercentComplete %s', (filePercent) => {
    const task = importedTask(actualStart() + duration('PT4H') + percent(filePercent))
    expect(task.stop).toBe(NOON)
    expect(task.percentComplete).toBe(50)
  })

  // Spec: MR-7, IV-21
  // Given a duration of zero or less and no explicit Stop or ActualFinish.
  // When GRS decodes the MSPDI dates.
  // Then zero leaves the endpoint at the start and a negative duration walks back.
  it.each([
    { start: START, actualDuration: 'PT0M', stop: START, actualWorkingMinutes: 0 },
    { start: TWO, actualDuration: '-PT1H', stop: NOON, actualWorkingMinutes: -60 },
  ])('counts the signed duration $actualDuration', ({ start, actualDuration, stop, actualWorkingMinutes }) => {
    const text = mspdiText(START, FINISH, 'PT8H', actualStart(start) + duration(actualDuration))
    const { document } = readMspdi(text)
    const task = taskOf(document)
    expect(task.stop).toBe(stop)
    expect(task.grs.mspdiImport?.grsProgressAtImport.actualWorkingMinutes).toBe(actualWorkingMinutes)
    if (actualWorkingMinutes < 0) {
      const open = checkOpen(document, text, 'mspdi')
      expect(open.ok).toBe(false)
      if (!open.ok) expect(open.refusals).toEqual(expect.arrayContaining([expect.objectContaining({ rule: 'IV-21' })]))
    }
  })

  // Spec: MR-7, IMPS-460
  // Given a 450-minute plan and one percent without ActualDuration.
  // When GRS imports the task.
  // Then half a minute rounds up before GRS walks the calendar.
  it('rounds the planned percentage to whole minutes', () => {
    const task = importedTask(percent('1'), START, '2026-04-06T16:30:00')
    expect(task.stop).toBe('2026-04-06T08:05:00')
    expect(task.grs.mspdiImport?.grsProgressAtImport.actualWorkingMinutes).toBe(5)
  })

  // Spec: MR-7, IMPS-460
  // Given the plan starts on Saturday and finishes on Monday.
  // When GRS fills a stop from 50 percent.
  // Then Saturday counts as an endpoint and Sunday contributes no minutes.
  it('uses the planned span with nonworking endpoints', () => {
    const task = importedTask(percent('50'), '2026-04-11T08:00:00', '2026-04-13T17:00:00')
    expect(task.stop).toBe('2026-04-11T17:00:00')
    expect(task.percentComplete).toBe(50)
  })

  // Spec: MR-7, IMPS-461
  // Given a milestone and file progress without ActualDuration.
  // When GRS imports the task.
  // Then the planned span is zero and the stop equals the actual start.
  it('fills a milestone stop using a zero planned span', () => {
    const text = mspdiText(FINISH, FINISH, 'PT0M', percent('50')).replace('<Milestone>0', '<Milestone>1')
    const task = taskOf(readMspdi(text).document)
    expect(task.actualStart).toBe(FINISH)
    expect(task.stop).toBe(FINISH)
    expect(task.percentComplete).toBe(0)
  })

  // Spec: MR-5, MR-7
  // Given there is no usable basis to fill a stop or no stop is needed.
  // When GRS imports the task.
  // Then the stop stays absent.
  it.each([
    { leaves: '', expectedStart: undefined },
    { leaves: duration('PT4H'), expectedStart: undefined },
    { leaves: actualStart(), expectedStart: START },
    { leaves: actualStart() + percent('0'), expectedStart: START },
    { leaves: percent('50') + duration(''), expectedStart: START },
  ])('leaves Stop absent for $leaves', ({ leaves, expectedStart }) => {
    const task = importedTask(leaves)
    expect(task.actualStart).toBe(expectedStart)
    expect(task.stop).toBeUndefined()
    expect(task.grs.mspdiImport?.grsProgressAtImport).not.toHaveProperty('actualWorkingMinutes')
  })
})

describe('CR-949 MSPDI progress after date filling', () => {
  // Spec: FR-012, MR-7
  // Given a two-hour actual span on an eight-hour plan.
  // When GRS imports the same dates with different file percentages.
  // Then percent complete is 25 and the explicit stop takes precedence over ActualDuration.
  it.each(['0', '50', '100', undefined])('derives percent complete from dates with file PercentComplete %s', (filePercent) => {
    const task = importedTask(actualStart() + leaf('Stop', TEN) + duration('PT4H') + percent(filePercent))
    expect(task.stop).toBe(TEN)
    expect(task.percentComplete).toBe(25)
    expect(progressStatus(task)).toBe('inProgress')
  })

  // Spec: T-019a, MR-7
  // Given a task has actual work, a resume date, and the listed ResumeValid value.
  // When GRS fills the stop.
  // Then the resume fields decide the suspended status.
  it.each([
    { resumeValid: '1', status: 'suspendedWithResumeDate' },
    { resumeValid: '0', status: 'suspendedWithoutResumeDate' },
  ])('keeps suspension with ResumeValid $resumeValid', ({ resumeValid, status }) => {
    const task = importedTask(actualStart() + duration('PT4H') + leaf('Resume', TWO) + leaf('ResumeValid', resumeValid))
    expect(task.stop).toBe(NOON)
    expect(task.resume).toBe(TWO)
    expect(progressStatus(task)).toBe(status)
  })

  // Spec: T-762, T-763
  // Given an MSPDI task spells its progress values with whitespace, a sign and an offset.
  // When GRS imports that task.
  // Then the file record keeps the present text and the GRS record holds the interpreted values.
  it('captures the original text and the normalized progress snapshot', () => {
    const offsetStart = '2026-04-06T10:00:00+02:00'
    const task = importedTask(
      actualStart(offsetStart) + leaf('ActualFinish', NOON) + leaf('Stop', TEN) + leaf('Resume', TWO)
      + leaf('ResumeValid', ' 1 ') + percent(' +050 ') + duration(' PT2H0M0S '),
    )
    expect(task.grs.mspdiImport).toEqual({
      progressInMspdiFile: {
        ActualStart: offsetStart,
        ActualFinish: NOON,
        Stop: TEN,
        Resume: TWO,
        ResumeValid: ' 1 ',
        PercentComplete: ' +050 ',
        ActualDuration: ' PT2H0M0S ',
      },
      grsProgressAtImport: {
        start: START,
        finish: FINISH,
        milestone: false,
        actualStart: START,
        actualFinish: NOON,
        stop: TEN,
        resume: TWO,
        resumeValid: true,
        percentComplete: 50,
        actualWorkingMinutes: 240,
      },
    })
  })

  // Spec: T-762, T-763
  // Given only PercentComplete is present in the file.
  // When GRS imports the task.
  // Then the file record has one key and the snapshot holds the filled values.
  it('keeps absent elements absent in the file record', () => {
    const record = importedTask(percent('50')).grs.mspdiImport
    expect(record?.progressInMspdiFile).toEqual({ PercentComplete: '50' })
    expect(record?.grsProgressAtImport).toEqual({
      start: START,
      finish: FINISH,
      milestone: false,
      actualStart: START,
      stop: NOON,
      percentComplete: 50,
      actualWorkingMinutes: 240,
    })
    expect(importedTask('').grs.mspdiImport?.progressInMspdiFile).toEqual({})
  })
})
