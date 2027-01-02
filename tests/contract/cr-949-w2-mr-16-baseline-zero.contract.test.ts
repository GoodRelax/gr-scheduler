// File: cr-949-w2-mr-16-baseline-zero.contract.test: Checks baseline selection and date interpretation.

import { describe, expect, it } from 'vitest'
import { documentFromMspdi } from '../../src/adapter/document-codec/document-codec'
import { asDocument, mspdiTask, mspdiText } from '../unit/cr-646-stage'

const TASK_UID = 7
const PLANNED_START = '2027-01-11T08:00:00'
const PLANNED_FINISH = '2027-01-15T17:00:00'
const BASELINE_START = '2027-01-04T08:00:00'
const BASELINE_FINISH = '2027-01-05T17:00:00'
const BASELINE_DAY = '2027-01-04'
const BASELINE_DAY_END = '2027-01-04T17:00:00'
const HOST = asDocument()

// Spec: MR-16
/** @purity pure */
function baselineXml(number: number | undefined, start?: string, finish?: string): string {
  return [
    '<Baseline>',
    number === undefined ? '' : `<Number>${number}</Number>`,
    start === undefined ? '' : `<Start>${start}</Start>`,
    finish === undefined ? '' : `<Finish>${finish}</Finish>`,
    '</Baseline>',
  ].join('')
}

// Spec: MR-16
/** @purity pure */
function scheduleOf(tasks: string) {
  const reading = documentFromMspdi(mspdiText({ tasks }), HOST)
  if (!reading.ok) throw new Error(JSON.stringify(reading.faults))
  return reading.document.scheduleData
}

// Spec: MR-16
/** @purity pure */
function taskWithBaselines(baselines: string): string {
  return mspdiTask(TASK_UID, PLANNED_START, PLANNED_FINISH, baselines)
}

// Spec: MR-16, AT-134, AT-135, AT-136, AT-137, AT-138, WT-5
describe('MR-16 MSPDI baseline zero', () => {
  it('B-1 should import baseline zero by task UID using its own dates', () => {
    const baseline = baselineXml(0, BASELINE_START, BASELINE_FINISH)
    const otherTask = mspdiTask(3, PLANNED_START, PLANNED_FINISH)
    const schedule = scheduleOf(otherTask + taskWithBaselines(baseline))
    expect(schedule.baselineTasks).toStrictEqual([{
      uid: TASK_UID,
      name: 'M7',
      start: BASELINE_START,
      finish: BASELINE_FINISH,
      milestone: false,
    }])
    expect(schedule.tasks?.[1]?.grs.passthrough ?? {}).not.toHaveProperty('Baseline')
  })

  it('B-2 should take the first zero in file order even when a later zero is complete', () => {
    const first = baselineXml(0, BASELINE_START, BASELINE_FINISH)
    const second = baselineXml(0, PLANNED_START, PLANNED_FINISH)
    const schedule = scheduleOf(taskWithBaselines(first + second))
    expect(schedule.baselineTasks).toHaveLength(1)
    expect(schedule.baselineTasks?.[0]).toMatchObject({ start: BASELINE_START, finish: BASELINE_FINISH })
    const incomplete = baselineXml(0, BASELINE_START)
    expect(scheduleOf(taskWithBaselines(incomplete + second))).not.toHaveProperty('baselineTasks')
  })

  it('B-3 should ignore an absent number or a missing endpoint', () => {
    for (const baseline of [
      baselineXml(undefined, BASELINE_START, BASELINE_FINISH),
      baselineXml(0, undefined, BASELINE_FINISH),
      baselineXml(0, BASELINE_START),
      baselineXml(0),
    ]) {
      const schedule = scheduleOf(taskWithBaselines(baseline))
      expect(schedule).not.toHaveProperty('baselineTasks')
      expect(schedule.tasks).toHaveLength(1)
      expect(schedule.tasks?.[0]?.grs.passthrough ?? {}).not.toHaveProperty('Baseline')
    }
  })

  it('B-4 should recognize equal instants and distinguish mixed date forms', () => {
    const equal = baselineXml(0, BASELINE_START, BASELINE_START)
    expect(scheduleOf(taskWithBaselines(equal)).baselineTasks?.[0]?.milestone).toBe(true)
    const equivalent = baselineXml(0, '2027-01-04T08:00:00+09:00', '2027-01-03T23:00:00Z')
    expect(scheduleOf(taskWithBaselines(equivalent)).baselineTasks?.[0]?.milestone).toBe(true)
    const mixed = baselineXml(0, BASELINE_DAY, BASELINE_START)
    expect(scheduleOf(taskWithBaselines(mixed)).baselineTasks?.[0]).toMatchObject({
      start: BASELINE_START, finish: BASELINE_START, milestone: false,
    })
  })

  it('B-5 should carry numbered baselines one through ten without importing them', () => {
    const numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
    const baselines = numbers.map((number) => baselineXml(number, BASELINE_START, BASELINE_FINISH)).join('')
    const schedule = scheduleOf(taskWithBaselines(baselines))
    expect(schedule).not.toHaveProperty('baselineTasks')
    expect(schedule.tasks?.[0]?.grs.passthrough?.['Baseline']).toStrictEqual(numbers.map((number) => ({
      Number: String(number), Start: BASELINE_START, Finish: BASELINE_FINISH,
    })))
  })

  it('B-6 should omit baselines of tasks excluded for plan or actual dates', () => {
    const baseline = baselineXml(0, BASELINE_START, BASELINE_FINISH)
    const missingPlan = taskWithBaselines(baseline).replace(`<Start>${PLANNED_START}</Start>`, '')
    const reversedPlan = mspdiTask(TASK_UID, PLANNED_FINISH, PLANNED_START, baseline)
    const reversedActual = taskWithBaselines(
      baseline + `<ActualStart>${PLANNED_FINISH}</ActualStart><Stop>${PLANNED_START}</Stop>`,
    )
    for (const tasks of [missingPlan, reversedPlan, reversedActual]) {
      const schedule = scheduleOf(tasks)
      expect(schedule.tasks ?? []).toEqual([])
      expect(schedule).not.toHaveProperty('baselineTasks')
    }
  })

  it('B-7 should identify equal date-only endpoints before applying the working-day end', () => {
    const baseline = baselineXml(0, BASELINE_DAY, BASELINE_DAY)
    expect(scheduleOf(taskWithBaselines(baseline)).baselineTasks).toStrictEqual([{
      uid: TASK_UID,
      name: 'M7',
      start: BASELINE_DAY_END,
      finish: BASELINE_DAY_END,
      milestone: true,
    }])
  })

  // Spec: MR-16, IMPS-759, IMPS-767, WT-5
  // Why: IMPS-767 (BGQA148 question 2 = a, CR-958): the finish side reads at the default finish time, 17:00, not at the last span's end.
  it('B-8 should resolve date-only baselines using the first span of the day and the default finish time', () => {
    const exceptionDay = '2027-01-05'
    const exception = [
      '<Exceptions><Exception><TimePeriod>',
      `<FromDate>${exceptionDay}T00:00:00</FromDate><ToDate>${exceptionDay}T23:59:00</ToDate>`,
      '</TimePeriod><Type>1</Type><Period>1</Period><DayWorking>1</DayWorking>',
      '<WorkingTimes><WorkingTime><FromTime>14:00:00</FromTime><ToTime>16:00:00</ToTime>',
      '</WorkingTime></WorkingTimes></Exception></Exceptions>',
    ].join('')
    const tasks = taskWithBaselines(baselineXml(0, BASELINE_DAY, exceptionDay))
      + mspdiTask(8, PLANNED_START, PLANNED_FINISH, baselineXml(0, exceptionDay, exceptionDay))
    const xml = mspdiText({ tasks })
      .replaceAll('<FromTime>08:00:00</FromTime>', '<FromTime>10:00:00</FromTime>')
      .replaceAll('<ToTime>17:00:00</ToTime>', '<ToTime>15:00:00</ToTime>')
      .replace('</Calendar>', `${exception}</Calendar>`)
    const reading = documentFromMspdi(xml, HOST)
    if (!reading.ok) throw new Error(JSON.stringify(reading.faults))
    expect(reading.document.scheduleData.baselineTasks).toStrictEqual([
      {
        uid: TASK_UID,
        name: 'M7',
        start: '2027-01-04T10:00:00',
        finish: '2027-01-05T17:00:00',
        milestone: false,
      },
      {
        uid: 8,
        name: 'M8',
        start: '2027-01-05T17:00:00',
        finish: '2027-01-05T17:00:00',
        milestone: true,
      },
    ])
  })
})
