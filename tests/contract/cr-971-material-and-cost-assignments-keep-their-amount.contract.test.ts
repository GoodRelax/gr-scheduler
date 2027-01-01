// File: cr-971-material-and-cost-assignments-keep-their-amount.contract.test: CR-971: MSPDI export writes the amount of a material or cost resource back and shares 100 % among the work resources alone (EX-14, EX-38, EX-39, EX-41, EX-53, SCN-706, SCN-707, SCN-709, SCN-714, SCN-715, SCN-716, SCN-717, SCN-718, SCN-719) and tells the limits before the export (IMPS-1033, SCN-295).

import { describe, expect, it } from 'vitest'

import { documentFromMspdi, MSPDI_NAMESPACE, mspdiFromDocument } from '../../src/adapter/document-codec/mspdi-codec'
import DISPLAY_WORDS from '../../src/adapter/screen-renderer/display-words.json'
import type { Document } from '../../src/entity/document-model/document/document'
import type { Passthrough } from '../../src/entity/document-model/schedule/schedule'
import { editDocument, NOT_STORED_ZOOM_BOUNDS, type SettingsLimits } from '../../src/use-case/edit-document/edit-document'
import { elementTexts, taskElementOf } from '../unit/cr-646-stage'
import { EXPORT_LIMITATIONS, here, shellStage } from './cr-610-file-flow-stage'

const LAST_SAVED = '2027-01-05T12:34:56'
const LIMITS: SettingsLimits = {
  zoomMin: NOT_STORED_ZOOM_BOUNDS['S-97'],
  zoomMax: NOT_STORED_ZOOM_BOUNDS['S-98'],
  taskGroupLanesWidthWithoutTaskGroupPanel: 982,
}
const CURRENT: Document = { grsJsonVersion: '2.0.0', scheduleData: { scheduleDataTimeZone: { utcOffset: '+00:00' } } }
const TASK_UID = 1
const SATO = 6
const SUZUKI = 7
const CONCRETE = 8
const TRAVEL = 9
const NO_ROW = { Row: ['none'] }

const DAY_HOURS = '<WorkingTimes><WorkingTime><FromTime>08:00:00</FromTime><ToTime>12:00:00</ToTime></WorkingTime>'
  + '<WorkingTime><FromTime>13:00:00</FromTime><ToTime>17:00:00</ToTime></WorkingTime></WorkingTimes>'
const WEEK_DAYS = [1, 2, 3, 4, 5, 6, 7].map((dayType) => (dayType === 1 || dayType === 7
  ? `<WeekDay><DayType>${dayType}</DayType><DayWorking>0</DayWorking></WeekDay>`
  : `<WeekDay><DayType>${dayType}</DayType><DayWorking>1</DayWorking>${DAY_HOURS}</WeekDay>`)).join('')
const RESOURCES = [
  `<Resource><UID>${SATO}</UID><ID>1</ID><Name>Sato</Name><Type>1</Type></Resource>`,
  `<Resource><UID>${SUZUKI}</UID><ID>2</ID><Name>Suzuki</Name><Type>1</Type></Resource>`,
  `<Resource><UID>${CONCRETE}</UID><ID>3</ID><Name>Concrete</Name><Type>0</Type><MaterialLabel>m3</MaterialLabel></Resource>`,
  `<Resource><UID>${TRAVEL}</UID><ID>4</ID><Name>Travel</Name><Type>0</Type><IsCostResource>1</IsCostResource></Resource>`,
].join('')

/** @purity pure */
function assignmentText(uid: number, resourceUid: number, units: string, work: string, rate = ''): string {
  return `<Assignment><UID>${uid}</UID><TaskUID>${TASK_UID}</TaskUID><ResourceUID>${resourceUid}</ResourceUID>`
    + `<Finish>2027-01-08T17:00:00</Finish>${rate}<RemainingWork>${work}</RemainingWork><Start>2027-01-04T08:00:00</Start><Units>${units}</Units><Work>${work}</Work></Assignment>`
}

/** @purity pure */
function imported(assignments: readonly string[]): Document {
  const xml = `<?xml version="1.0" encoding="UTF-8"?><Project xmlns="${MSPDI_NAMESPACE}"><SaveVersion>12</SaveVersion>`
    + `<Name>master</Name><CalendarUID>1</CalendarUID><Calendars><Calendar><UID>1</UID><Name>Standard</Name>`
    + `<IsBaseCalendar>1</IsBaseCalendar><WeekDays>${WEEK_DAYS}</WeekDays></Calendar></Calendars>`
    + `<Tasks><Task><UID>${TASK_UID}</UID><ID>1</ID><Name>Base</Name><OutlineNumber>1</OutlineNumber><OutlineLevel>1</OutlineLevel>`
    + `<Start>2027-01-04T08:00:00</Start><Finish>2027-01-08T17:00:00</Finish><Duration>PT40H0M0S</Duration><PercentComplete>0</PercentComplete></Task></Tasks>`
    + `<Resources>${RESOURCES}</Resources><Assignments>${assignments.join('')}</Assignments></Project>`
  const read = documentFromMspdi(xml, CURRENT)
  if (!read.ok) throw new Error(JSON.stringify(read.faults))
  return read.document
}

/** @purity pure */
function writtenOf(document: Document, resourceUid: number): Readonly<Record<string, readonly string[]>> {
  const rows = mspdiFromDocument(document, LAST_SAVED).text.match(/<Assignment>[\s\S]*?<\/Assignment>/g) ?? []
  const row = rows.find((one) => one.includes(`<ResourceUID>${resourceUid}</ResourceUID>`))
  if (row === undefined) return NO_ROW
  return Object.fromEntries(['Units', 'Work', 'ActualWork', 'RemainingWork'].map((name) => [name, elementTexts(row, name)]))
}

/** @purity pure */
function datesOf(document: Document, resourceUid: number): readonly (readonly string[])[] {
  const row = (mspdiFromDocument(document, LAST_SAVED).text.match(/<Assignment>[\s\S]*?<\/Assignment>/g) ?? [])
    .find((one) => one.includes(`<ResourceUID>${resourceUid}</ResourceUID>`)) ?? ''
  return ['Stop', 'Resume'].map((name) => elementTexts(row, name))
}

/** @purity pure */
function progressed(document: Document, actualStop: string): Document {
  const result = editDocument(document, {
    type: 'setTaskProgressStatus', taskUid: TASK_UID, progressStatus: 'inProgress', actualStart: '2027-01-04T08:00:00', actualStop,
  }, LIMITS, 'fixture task group')
  if (!result.ok) throw new Error(JSON.stringify(result.refusals))
  return result.document
}

/** @purity pure */
function finished(document: Document, actualFinish = '2027-01-07T17:00:00'): Document {
  const result = editDocument(document, {
    type: 'setTaskProgressStatus', taskUid: TASK_UID, progressStatus: 'finished',
    actualStart: '2027-01-04T08:00:00', actualFinish,
  }, LIMITS, 'fixture task group')
  if (!result.ok) throw new Error(JSON.stringify(result.refusals))
  return result.document
}

/** @purity pure */
function milestone(document: Document): Document {
  const tasks = (document.scheduleData.tasks ?? []).map((task) => ({ ...task, milestone: true, finish: task.start }))
  return { ...document, scheduleData: { ...document.scheduleData, tasks } }
}

/** @purity pure */
function finishedMilestone(document: Document): Document {
  const tasks = (milestone(document).scheduleData.tasks ?? []).map((task) => ({ ...task, actualStart: task.start, actualFinish: task.start }))
  return { ...document, scheduleData: { ...document.scheduleData, tasks } }
}

/** @purity pure */
function taskTexts(document: Document, name: string): readonly string[] {
  return elementTexts(taskElementOf(mspdiFromDocument(document, LAST_SAVED).text, TASK_UID), name)
}

/** @purity pure */
function withChild(document: Document): Document {
  const tasks = (document.scheduleData.tasks ?? []).flatMap((task) => [task, { ...task, uid: 2, name: 'Child', parentTaskUid: task.uid }])
  return { ...document, scheduleData: { ...document.scheduleData, tasks } }
}

/** @purity pure */
function withOriginals(passthrough: Passthrough, resourceUid = CONCRETE): Document {
  const document = imported([])
  const assignments = [{ uid: 11, taskUid: TASK_UID, resourceUid, grs: { passthrough } }]
  return { ...document, scheduleData: { ...document.scheduleData, assignments } }
}

const HALF = '2027-01-06T12:00:00'
const SATO_ROW = assignmentText(12, SATO, '1', 'PT40H0M0S')
const TRAVEL_ROW = assignmentText(13, TRAVEL, '2.5', 'PT5H0M0S')
const CONCRETE_10 = assignmentText(11, CONCRETE, '10', 'PT10H0M0S')

// Spec: EX-14, EX-38, EX-41, EX-53, IMPS-878
describe('CR-971: a material or cost assignment keeps its amount', () => {
  it('SCN-706 a progress of half the duration splits the amount of the material and changes neither Units nor Work', () => {
    const document = imported([CONCRETE_10])
    expect(writtenOf(document, CONCRETE)).toEqual({ Units: ['10'], Work: ['PT10H0M0S'], ActualWork: ['PT0H0M0S'], RemainingWork: ['PT10H0M0S'] })
    const half = progressed(document, HALF)
    expect(taskTexts(half, 'PercentComplete')).toEqual(['50'])
    expect(writtenOf(half, CONCRETE)).toEqual({ Units: ['10'], Work: ['PT10H0M0S'], ActualWork: ['PT5H0M0S'], RemainingWork: ['PT5H0M0S'] })
    expect(datesOf(half, CONCRETE)).toEqual([[HALF], ['2027-01-06T13:00:00']])
  })

  it.each([
    ['in the middle of the work', '2027-01-06T10:00:00', '2027-01-06T10:00:00'],
    ['in the middle of a minute of the work', '2027-01-06T10:00:30', '2027-01-06T10:00:30'],
    ['at the end of a Wednesday', '2027-01-06T17:00:00', '2027-01-07T08:00:00'],
    ['at the end of the Friday', '2027-01-08T17:00:00', '2027-01-11T08:00:00'],
  ])('EX-39 a stop %s resumes at the next working time', (_label, actualStop, resume) => {
    expect(datesOf(progressed(imported([CONCRETE_10]), actualStop), CONCRETE)).toEqual([[actualStop], [resume]])
  })

  it('EX-39 a stop whose next working day is past the last date resumes at the stop', () => {
    const document = withOriginals({ Units: '10', Work: 'PT10H0M0S' })
    const lastDaysOff = { name: 'Last days', fromDate: '2149-12-31T00:00:00', toDate: '2149-12-31T23:59:00', dayWorking: false, type: 1 as const }
    const calendars = (document.scheduleData.calendars ?? []).map((calendar) => ({ ...calendar, exceptions: [lastDaysOff] }))
    const dates = { start: '2149-12-29T08:00:00', finish: '2149-12-30T17:00:00', actualStart: '2149-12-29T08:00:00', actualStop: '2149-12-30T17:00:00' }
    const tasks = (document.scheduleData.tasks ?? []).map((task) => ({ ...task, ...dates }))
    expect(datesOf({ ...document, scheduleData: { ...document.scheduleData, calendars, tasks } }, CONCRETE)).toEqual([[dates.actualStop], [dates.actualStop]])
  })

  it('EX-39 a task not started has neither Stop nor Resume on the material', () => {
    expect(datesOf(imported([CONCRETE_10]), CONCRETE)).toEqual([[], []])
  })

  it('EX-38 a finished task of a person uses the whole amount of the material beside the person', () => {
    const document = finished(imported([CONCRETE_10, SATO_ROW]))
    expect(writtenOf(document, CONCRETE)).toEqual({ Units: ['10'], Work: ['PT10H0M0S'], ActualWork: ['PT10H0M0S'], RemainingWork: ['PT0H0M0S'] })
    expect(datesOf(document, CONCRETE)).toEqual([['2027-01-07T17:00:00'], ['2027-01-07T17:00:00']])
  })

  it('SCN-709 a finished task of a material alone goes out as fixed duration with the amount', () => {
    const document = imported([CONCRETE_10])
    expect(taskTexts(document, 'Type')).toEqual([])
    const done = finished(document)
    expect(writtenOf(done, CONCRETE)).toEqual({ Units: ['10'], Work: ['PT10H0M0S'], ActualWork: ['PT10H0M0S'], RemainingWork: ['PT0H0M0S'] })
    expect(['PercentComplete', 'Finish', 'Type'].map((name) => taskTexts(done, name))).toEqual([['100'], ['2027-01-07T17:00:00'], ['1']])
    const onTime = finished(document, '2027-01-08T17:00:00')
    expect(['PercentComplete', 'Finish', 'Duration', 'Type'].map((name) => taskTexts(onTime, name))).toEqual([['100'], ['2027-01-08T17:00:00'], ['PT40H0M0S'], ['1']])
    expect(writtenOf(onTime, CONCRETE)).toEqual(writtenOf(done, CONCRETE))
  })

  it.each([
    ['a finished task of a material and a cost', (document: Document) => finished(document), [CONCRETE_10, TRAVEL_ROW], ['1']],
    ['a finished task of a person and a material', (document: Document) => finished(document), [CONCRETE_10, SATO_ROW], ['0']],
    ['a finished task of a cost alone', (document: Document) => finished(document), [TRAVEL_ROW], ['0']],
    ['a started task of a material alone', (document: Document) => progressed(document, HALF), [CONCRETE_10], ['0']],
    ['a finished parent task of a material alone', (document: Document) => finished(withChild(document)), [CONCRETE_10], ['0']],
    ['a finished milestone of a material alone', (document: Document) => finishedMilestone(document), [CONCRETE_10], ['0']],
  ])('EX-53 %s keeps or changes the original type', (_label, change, rows, type) => {
    const document = imported(rows)
    const tasks = (document.scheduleData.tasks ?? []).map((task) => ({ ...task, grs: { ...task.grs, passthrough: { ...task.grs.passthrough, Type: '0' } } }))
    expect(taskTexts(change({ ...document, scheduleData: { ...document.scheduleData, tasks } }), 'Type')).toEqual(type)
  })

  it('EX-41 a started task of a material and a cost writes both', () => {
    const half = progressed(imported([CONCRETE_10, TRAVEL_ROW]), HALF)
    expect([writtenOf(half, CONCRETE)['Work'], writtenOf(half, TRAVEL)['Work']]).toEqual([['PT10H0M0S'], ['PT5H0M0S']])
  })

  it('SCN-714 a material whose amount follows the duration goes out with the amount of the new duration', () => {
    const perDay = assignmentText(11, CONCRETE, '1.25', 'PT50H0M0S', '<HasFixedRateUnits>0</HasFixedRateUnits>')
    expect(writtenOf(imported([perDay]), CONCRETE)).toMatchObject({ Units: ['1.25'], Work: ['PT50H0M0S'] })
    const document = finished(imported([perDay]))
    expect(taskTexts(document, 'Duration')).toEqual(['PT32H0M0S'])
    expect(writtenOf(document, CONCRETE)).toEqual({ Units: ['1.25'], Work: ['PT40H0M0S'], ActualWork: ['PT40H0M0S'], RemainingWork: ['PT0H0M0S'] })
  })

  it.each<[string, Passthrough, string, string[]]>([
    ['SCN-718 neither Units nor Work, though the amount follows the duration', { HasFixedRateUnits: '0' }, '1', ['PT1H0M0S', 'PT1H0M0S', 'PT0H0M0S']],
    ['no Units, though the amount follows the duration', { HasFixedRateUnits: '0', Work: 'PT50H0M0S' }, '1', ['PT50H0M0S', 'PT50H0M0S', 'PT0H0M0S']],
    ['a rate written as false', { HasFixedRateUnits: 'false', Units: '1.25', Work: 'PT50H0M0S' }, '1.25', ['PT40H0M0S', 'PT40H0M0S', 'PT0H0M0S']],
    ['a rate with spaces', { HasFixedRateUnits: ' 0 ', Units: '1.25', Work: 'PT50H0M0S' }, '1.25', ['PT40H0M0S', 'PT40H0M0S', 'PT0H0M0S']],
    ['Units that are no number, beside a rate', { HasFixedRateUnits: '0', Units: 'abc', Work: 'PT50H0M0S' }, 'abc', ['PT50H0M0S', 'PT50H0M0S', 'PT0H0M0S']],
    ['zero years and months', { Units: '10', Work: 'P0Y0M0DT10H0M0S' }, '10', ['P0Y0M0DT10H0M0S', 'PT10H0M0S', 'PT0H0M0S']],
    ['empty Units', { Units: '', Work: 'PT10H0M0S' }, '1', ['PT10H0M0S', 'PT10H0M0S', 'PT0H0M0S']],
    ['empty Units and no Work', { Units: '' }, '1', ['PT1H0M0S', 'PT1H0M0S', 'PT0H0M0S']],
    ['a part of a second', { Units: '1', Work: 'PT1.5S' }, '1', ['PT1.5S', 'PT0H0M1.5S', 'PT0H0M0S']],
    ['two values of one name', { Units: ['10', '3'], Work: ['PT10H0M0S', 'PT3H0M0S'] }, '10', ['PT10H0M0S', 'PT10H0M0S', 'PT0H0M0S']],
  ])('EX-38 a finished task of a material with %s keeps the amount', (_label, passthrough, units, [work, actual, remaining]) => {
    expect(writtenOf(finished(withOriginals(passthrough)), CONCRETE))
      .toEqual({ Units: [units], Work: [work], ActualWork: [actual], RemainingWork: [remaining] })
  })

  it.each([
    ['a material whose Work holds a month', CONCRETE, 'P1M'],
    ['a material whose Work is negative', CONCRETE, '-PT5H0M0S'],
    ['a cost whose Work is no length', TRAVEL, 'five'],
  ])('EX-38 %s goes out with the original Work and no split', (_label, resourceUid, Work) => {
    expect(writtenOf(withOriginals({ Units: '10', Work }, resourceUid), resourceUid)).toEqual({ Units: ['10'], Work: [Work], ActualWork: [], RemainingWork: [] })
  })

  it('EX-38 the two parts of an amount with a part of a second add up to the amount', () => {
    expect(writtenOf(progressed(withOriginals({ Units: '1', Work: 'PT3.5S' }), HALF), CONCRETE))
      .toMatchObject({ Work: ['PT3.5S'], ActualWork: ['PT0H0M2S'], RemainingWork: ['PT0H0M1.5S'] })
  })

  it('EX-38 a task whose duration cannot be measured keeps the original Work of the material', () => {
    const document = withOriginals({ Units: '10', Work: 'PT10H0M0S' })
    const tasks = (document.scheduleData.tasks ?? []).map((task) => ({ ...task, start: 'no date' }))
    expect(writtenOf({ ...document, scheduleData: { ...document.scheduleData, tasks } }, CONCRETE)).toMatchObject({ Units: ['10'], Work: ['PT10H0M0S'] })
  })

  it('SCN-715 a milestone not started of a material alone goes out without the assignment, and the document keeps it', () => {
    const document = milestone(imported([CONCRETE_10]))
    expect(taskTexts(document, 'Duration')).toEqual(['PT0H0M0S'])
    expect(writtenOf(document, CONCRETE)).toEqual(NO_ROW)
    expect(document.scheduleData.assignments).toMatchObject([{ resourceUid: CONCRETE, grs: { passthrough: { Work: 'PT10H0M0S' } } }])
    expect(writtenOf(finishedMilestone(imported([CONCRETE_10])), CONCRETE)).toEqual(NO_ROW)
    expect(writtenOf(milestone(imported([TRAVEL_ROW])), TRAVEL)).toEqual(NO_ROW)
  })

  it('SCN-719 a task only on non-working days goes out with the material only when those days are working days', () => {
    const document = imported([CONCRETE_10])
    const tasks = (document.scheduleData.tasks ?? []).map((task) => ({ ...task, start: '2027-01-09T08:00:00', finish: '2027-01-10T17:00:00' }))
    const weekend: Document = { ...document, scheduleData: { ...document.scheduleData, tasks } }
    expect(taskTexts(weekend, 'Duration')).toEqual(['PT0H0M0S'])
    expect(writtenOf(weekend, CONCRETE)).toEqual(NO_ROW)
    expect(weekend.scheduleData.assignments).toMatchObject([{ resourceUid: CONCRETE, grs: { passthrough: { Work: 'PT10H0M0S' } } }])
    const exceptions = [{ fromDate: '2027-01-09T00:00:00', toDate: '2027-01-10T23:59:00', dayWorking: true, type: 1 as const }]
    const opened = editDocument(weekend, { type: 'replaceCalendarRules', exceptions }, LIMITS, 'fixture task group')
    if (!opened.ok) throw new Error(JSON.stringify(opened))
    expect(taskTexts(opened.document, 'Duration')).toEqual(['PT16H0M0S'])
    expect(writtenOf(opened.document, CONCRETE)).toMatchObject({ Units: ['10'], Work: ['PT10H0M0S'] })
  })

  it('SCN-716 a milestone of a person and a material goes out with the person alone', () => {
    const document = milestone(imported([CONCRETE_10, SATO_ROW]))
    expect(writtenOf(document, SATO)).toMatchObject({ Units: ['1'], Work: ['PT0H0M0S'] })
    expect(writtenOf(document, CONCRETE)).toEqual(NO_ROW)
  })

  it('SCN-717 a started task of a cost alone goes out without the assignment, and the document keeps it', () => {
    const document = imported([TRAVEL_ROW])
    expect(writtenOf(document, TRAVEL)).toMatchObject({ Units: ['2.5'], Work: ['PT5H0M0S'] })
    const half = progressed(document, HALF)
    expect([writtenOf(half, TRAVEL), writtenOf(finished(document), TRAVEL)]).toEqual([NO_ROW, NO_ROW])
    expect(taskTexts(half, 'PercentComplete')).toEqual(['50'])
    expect(half.scheduleData.assignments).toMatchObject([{ resourceUid: TRAVEL, grs: { passthrough: { Work: 'PT5H0M0S' } } }])
  })

  it('EX-41 a started task of a person writes the cost beside the person', () => {
    expect(writtenOf(progressed(imported([SATO_ROW, TRAVEL_ROW]), HALF), TRAVEL)).toMatchObject({ Units: ['2.5'], ActualWork: ['PT2H30M0S'] })
  })

  it('SCN-707 the work resource beside a material and a cost keeps 100 % and all the hours of the task', () => {
    const document = imported([CONCRETE_10, assignmentText(12, SATO, '1', 'PT40H0M0S'), assignmentText(13, TRAVEL, '2.5', 'PT0H0M0S')])
    expect(writtenOf(document, SATO)).toMatchObject({ Units: ['1'], Work: ['PT40H0M0S'] })
    expect(writtenOf(document, TRAVEL)).toMatchObject({ Units: ['2.5'], Work: ['PT0H0M0S'] })
  })

  it('EX-14 two work resources share 100 % and the first of them takes the remainder, though a material comes first', () => {
    const third = assignmentText(14, 5, '1', 'PT40H0M0S')
    const document = imported([CONCRETE_10, assignmentText(12, SATO, '1', 'PT40H0M0S'), assignmentText(13, SUZUKI, '1', 'PT40H0M0S'), third])
    const people = [...(document.scheduleData.resources ?? []), { uid: 5, name: 'Tanaka', type: 1 as const }]
    const withThree: Document = { ...document, scheduleData: { ...document.scheduleData, resources: people } }
    expect([SATO, SUZUKI, 5].map((uid) => writtenOf(withThree, uid)['Units'])).toEqual([['0.34'], ['0.33'], ['0.33']])
  })

  it.each([
    ['SCN-718 a material', CONCRETE, { Units: ['1'], Work: ['PT1H0M0S'], ActualWork: ['PT0H0M0S'], RemainingWork: ['PT1H0M0S'] }],
    ['EX-38 a cost', TRAVEL, { Units: ['1'], Work: [], ActualWork: [], RemainingWork: [] }],
  ])('%s given in GRS has no original value to write back', (_label, resourceUid, written) => {
    const document = imported([])
    const assignments = [{ uid: 11, taskUid: TASK_UID, resourceUid }]
    const assigned: Document = { ...document, scheduleData: { ...document.scheduleData, assignments } }
    expect(writtenOf(assigned, resourceUid)).toEqual(written)
  })

  it('IMPS-878 the document keeps Units and Work of the material alone', () => {
    const document = imported([CONCRETE_10, assignmentText(12, SATO, '1', 'PT40H0M0S')])
    expect(document.scheduleData.assignments?.map((row) => row.grs?.passthrough)).toEqual([{ Units: '10', Work: 'PT10H0M0S' }, undefined])
  })
})

// Spec: FR-096, IMPS-1033, U-73
describe('CR-971: the surface before an MSPDI export tells what becomes of materials and costs', () => {
  it('SCN-295 eleven limitations stand, the materials and the task type right after the work time', async () => {
    const built = await shellStage({ document: here() })
    await built.exportAs('IO-1', built.file('out.xml', new Uint8Array(0)), { isLimitationsLeftOpen: true })
    const modal = built.last().openModal
    if (modal === null || !('limitations' in modal)) throw new Error('U-73 does not stand')
    expect(modal.surface).toBe(EXPORT_LIMITATIONS())
    expect(modal.limitations).toHaveLength(11)
    const added = DISPLAY_WORDS.mspdiExportLimitations.slice(4, 6)
    expect(added).toEqual([
      {
        part: 'materialsAndCosts',
        text: {
          ja: '稼働時間が 0 のタスク（マイルストーンや、休日だけのタスク）では、材料と費用の割り当てを出力しません。費用だけを割り当てたタスクに実績開始日がある場合は、費用の割り当てを出力しません。どちらの割り当ても、GRS の文書には残ります。',
          en: 'Material and cost assignments are not exported for a task with no working time, such as a milestone or a task only on non-working days. For a task with only costs assigned and an Actual Start, the cost assignments are not exported. The GRS document keeps the omitted assignments.',
        },
      },
      {
        part: 'taskType',
        text: {
          ja: '材料があり、人を割り当てていない完了したタスク（稼働時間が 0 のタスクを除く）は、タスクの種類を「期間固定」に変更して出力します。',
          en: 'For a finished task (except a task with no working time) with materials and no person assigned, the task type is exported as Fixed Duration.',
        },
      },
    ])
    expect(modal.limitations[3]).toMatch(/^作業時間は、/)
    expect(modal.limitations.slice(4, 6)).toEqual(added.map(({ text }) => text.ja))
    const workingHours = DISPLAY_WORDS.mspdiExportLimitations[10]
    expect(workingHours).toEqual({
      part: 'workingHours',
      text: {
        ja: '休日や勤務時間の外に始まる、または終わるタスクの日付は、他のソフトの自動スケジュール機能で、勤務時間の中に移動する場合があります。休日に働くタスクは、「休日設定」で働く日を稼働日にしてから出力してください。休日のままだと、他のソフトで、終了日が早まる場合や、作業が残っているタスクが完了になる場合があります。',
        en: 'Automatic scheduling in other software may move task dates that fall on non-working days or outside working hours into working hours. If a task includes work on non-working days, set the days with work as working days in Working Time before you export. Otherwise, other software may move the finish date earlier or show a task with remaining work as complete.',
      },
    })
    expect(modal.limitations[10]).toBe(workingHours?.text.ja)
  })
})
