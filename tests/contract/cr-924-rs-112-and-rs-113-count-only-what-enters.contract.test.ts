// File: cr-924-rs-112-and-rs-113-count-only-what-enters.contract.test: CR-924 (BGQA113 follow-up): RS-112 and RS-113 count, and RS-112 names, only the converted values that enter the document.

import { describe, expect, it } from 'vitest'

import type { DatePlace } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { blankTaskStyle, type ScheduleData, type Task } from '../../src/entity/document-model/schedule/schedule'
import { appliedPlacesOf, withDateTimesConverted } from '../../src/framework/single-html-shell/document-open-flow'
import { HERE_TASK_GROUP, OPEN_CHOOSER, closeImportReport, jsonBytes, oneTaskGroupDocument, partName, shellStage, type ShellStage } from './cr-610-file-flow-stage'

const COMMENT = 'c9240000-0000-4000-8000-000000000001'
const OTHER_COMMENT = 'c9240000-0000-4000-8000-000000000002'
const THEME = { type: 'theme' } as const

/** @purity pure */
function commentBox(id: string, dateTime: string): Record<string, unknown> {
  return {
    id, text: 'Waiting', style: { fill: { color: THEME }, font: { color: THEME, sizePx: 12 } },
    leaderTarget: { type: 'freePoint', dateTime, taskGroupId: HERE_TASK_GROUP, taskGroupTopOffsetPercent: 50 }, bodyOffsetPx: { dx: 10, dy: -10 },
  }
}

/** @purity pure */
function documentIn(utcOffset: string, project: Record<string, unknown>, tasks: readonly Partial<Task>[], commentBoxes: readonly Record<string, unknown>[] = []): Document {
  const base = oneTaskGroupDocument('Plan', HERE_TASK_GROUP, 1)
  const held = (base.scheduleData.tasks ?? [])[0] as Task
  const rows = tasks.map((one, index) => ({ ...held, siblingIndex: index, ...one, grs: { ...held.grs, style: blankTaskStyle(false) } }))
  const scheduleData = { ...base.scheduleData, scheduleDataTimeZone: { utcOffset }, project: { ...base.scheduleData.project, ...project }, tasks: rows, highestIssuedUid: 100 }
  return { ...base, scheduleData: commentBoxes.length === 0 ? scheduleData : { ...scheduleData, commentBoxes } } as Document
}

const JAPAN_TASKS: readonly Partial<Task>[] = [{ uid: 1, name: 'Fix', start: '2027-01-13T09:00:00', finish: '2027-01-15T18:00:00' }]
const japan = (commentBoxes: readonly Record<string, unknown>[] = []): Document =>
  documentIn('+09:00', { startDate: '2027-01-04T00:00:00', creationDate: '2026-12-01T10:00:00' }, JAPAN_TASKS, commentBoxes)

/** @purity pure */
// Why: RS-112 and RS-113 are lines of the Import Report Dialog (U-62), not notices; only the open U-62 is read.
function toldTexts(built: ShellStage): string {
  const modal = built.last().openModal as { readonly surface?: string } | null
  if (modal?.surface !== partName('U-62')) return ''
  const lines: string[] = []
  const walk = (value: unknown): void => {
    if (value === null || typeof value !== 'object') return
    const row = value as Record<string, unknown>
    if (Array.isArray(row['reportLines'])) for (const line of row['reportLines'] as { text: string }[]) lines.push(line.text)
    for (const inner of Object.values(row)) walk(inner)
  }
  walk(modal)
  return lines.join('\n')
}

/** @purity non-pure */
async function merged(built: ShellStage, file: Document, entry: 'IC-72' | 'IC-73' = 'IC-72'): Promise<string> {
  await built.open(built.file('incoming.json', jsonBytes(file)))
  await built.press(OPEN_CHOOSER(), entry)
  if ((built.last().openModal as { surface?: string } | null)?.surface === 'Difference Review Dialog') await built.press('Difference Review Dialog', 'IC-95')
  const told = toldTexts(built)
  await closeImportReport(built)
  return told
}

const RS_112 = (count: number): string => `時差か小数秒の付いた日時 ${String(count)} 個を`
const RS_113 = 'インポートした文書の時刻を'

describe('RS-112 and RS-113 on a merge: what the open document keeps is not counted', () => {
  it('S-12 the US start date with an offset is kept as Japan wrote it, so RS-112 counts 1 and names the start of task 3', async () => {
    const built = await shellStage({ document: japan() })
    const file = documentIn('+09:00', { startDate: '2027-01-04T00:00:00-08:00' }, [
      { uid: 3, name: 'Launch', start: '2027-03-02T09:00:00-08:00', finish: '2027-03-03T17:00:00' },
    ])
    const told = await merged(built, file)
    expect(built.loop.document().scheduleData.project?.startDate).toBe('2027-01-04T00:00:00')
    expect(told).toContain(RS_112(1))
    expect(told, 'the example is the task start, not the kept project date').toContain('2027-03-02T09:00:00-08:00')
  })

  it('S-13 a US document with no task, whose zone-converted values are the kept project dates and statusDate, tells no RS-113', async () => {
    const built = await shellStage({ document: japan() })
    const file = documentIn('-08:00', { startDate: '2027-01-04T00:00:00', creationDate: '2026-12-01T10:00:00', statusDate: '2027-02-01T17:00:00' }, [])
    const { tasks: _tasks, ...scheduleData } = file.scheduleData
    const told = await merged(built, { ...file, scheduleData } as Document)
    const project = built.loop.document().scheduleData.project
    expect([project?.startDate, project?.creationDate, project?.statusDate]).toEqual(['2027-01-04T00:00:00', '2026-12-01T10:00:00', japan().scheduleData.project?.statusDate])
    expect(told).not.toContain(RS_113)
  })

  it('a US document whose only zone-converted values are the kept project dates tells no RS-113, the task values all carrying offsets', async () => {
    const built = await shellStage({ document: japan() })
    const file = documentIn('-08:00', { startDate: '2027-01-04T00:00:00', creationDate: '2026-12-20T08:00:00' }, [
      { uid: 11, name: 'Probe', start: '2027-01-12T09:00:00+05:30', finish: '2027-01-12T17:00:00+05:30' },
    ])
    const told = await merged(built, file)
    expect(built.loop.document().scheduleData.tasks?.some((one) => one.name === 'Probe'), 'the merge landed').toBe(true)
    expect(told).not.toContain(RS_113)
  })

  it('a comment box of a shared id keeps the current one, so its offset date-time is not counted; a new id is', async () => {
    const built = await shellStage({ document: japan([commentBox(COMMENT, '2027-01-13T09:00:00')]) })
    const file = documentIn('+09:00', {}, JAPAN_TASKS, [commentBox(COMMENT, '2027-01-12T09:00:00-08:00'), commentBox(OTHER_COMMENT, '2027-01-12T10:00:00-08:00')])
    const told = await merged(built, file)
    expect(told).toContain(RS_112(1))
    expect(told).toContain('2027-01-12T10:00:00-08:00')
  })
})

describe('RS-112 and RS-113 on an overlay: only the start and finish of a task the document holds enter', () => {
  it('S-14 a baseline file whose tasks match no UID of the document leaves the overlay empty and tells neither RS-112 nor RS-113', async () => {
    const built = await shellStage({ document: japan() })
    const file = documentIn('-08:00', {}, [{ uid: 99, name: 'Elsewhere', start: '2027-01-12T09:00:00+05:30', finish: '2027-01-12T17:00:00' }])
    const told = await merged(built, file, 'IC-73')
    expect(built.loop.document().scheduleData.baselineTasks ?? []).toEqual([])
    expect(told).not.toContain('時差か小数秒の付いた日時')
    expect(told).not.toContain(RS_113)
  })

  it('S-15 a baseline file whose task 1 starts 2027-01-12T09:00:00 at UTC-08:00 overlays it from 2027-01-13T02:00:00 and tells RS-113', async () => {
    const built = await shellStage({ document: japan() })
    const file = documentIn('-08:00', {}, [{ uid: 1, name: 'Fix', start: '2027-01-12T09:00:00', finish: '2027-01-12T17:00:00' }])
    const told = await merged(built, file, 'IC-73')
    expect(built.loop.document().scheduleData.baselineTasks?.find((one) => one.uid === 1)?.start).toBe('2027-01-13T02:00:00')
    expect(told, 'RS-113 is a line of the Import Report Dialog (U-62)').toContain('インポートした文書の時刻を、UTC-08:00 から、開いている文書のタイムゾーン（UTC+09:00）の時刻に直しました')
  })
})

describe('appliedPlacesOf: the places each choice takes in', () => {
  const current = japan([commentBox(COMMENT, '2027-01-13T09:00:00')]).scheduleData
  const incoming = { ...current, commentBoxes: [commentBox(OTHER_COMMENT, '2027-01-12T10:00:00'), commentBox(COMMENT, '2027-01-12T09:00:00')] } as unknown as ScheduleData
  const place = (part: Partial<DatePlace>): DatePlace => ({ entity: 'task', name: null, uid: 1, column: 'start', at: '/scheduleData/tasks/0/start', ...part })

  it.each([
    ['replace takes every place', 'replace', place({ entity: 'baselineTask' }), true],
    ['a merge keeps the open start date', 'merge', place({ entity: 'project', column: 'startDate', at: '/scheduleData/project/startDate' }), false],
    ['a merge never takes the incoming statusDate', 'merge', place({ entity: 'project', column: 'statusDate', at: '/scheduleData/project/statusDate' }), false],
    ['a merge takes no incoming baseline', 'merge', place({ entity: 'baselineTask' }), false],
    ['a merge takes a task', 'merge', place({}), true],
    ['a merge takes a comment box of a new id', 'merge', place({ entity: 'commentBox', at: '/scheduleData/commentBoxes/0/leaderTarget/dateTime', column: 'dateTime' }), true],
    ['a merge keeps the comment box of a shared id', 'merge', place({ entity: 'commentBox', at: '/scheduleData/commentBoxes/1/leaderTarget/dateTime', column: 'dateTime' }), false],
    ['an overlay takes the start of a held task', 'baseline', place({}), true],
    ['an overlay takes no actual start', 'baseline', place({ column: 'actualStart' }), false],
    ['an overlay takes no task the document lacks', 'baseline', place({ uid: 99 }), false],
  ] as const)('%s', (_name, choice, where, isEntering) => {
    expect(appliedPlacesOf(current, choice)(where, incoming)).toBe(isEntering)
  })

  // Spec: OP-9, IMPS-2110, QN-22
  it.each([
    ['an MSPDI overlay takes the Baseline 0 of a held task', 'baseline', place({ entity: 'baselineTask' }), true],
    ['an MSPDI overlay takes no Baseline 0 of a task the document lacks', 'baseline', place({ entity: 'baselineTask', uid: 99 }), false],
    ['an MSPDI overlay takes no task start', 'baseline', place({}), false],
    ['an MSPDI merge takes the Baseline 0 left after a Yes to QN-22', 'merge', place({ entity: 'baselineTask' }), true],
    ['an MSPDI merge takes a task', 'merge', place({}), true],
  ] as const)('%s', (_name, choice, where, isEntering) => {
    expect(appliedPlacesOf(current, choice, 'mspdi')(where, incoming)).toBe(isEntering)
  })

  it('a merge into a document with no start date, or an empty one, takes the incoming one', () => {
    const { startDate: _start, ...project } = current.project ?? {}
    const startDate = place({ entity: 'project', column: 'startDate', at: '/scheduleData/project/startDate' })
    expect(appliedPlacesOf({ ...current, project }, 'merge')(startDate, incoming)).toBe(true)
    expect(appliedPlacesOf({ ...current, project: { ...project, startDate: '' } }, 'merge')(startDate, incoming)).toBe(true)
  })

  it('MG-4: a merge takes no comment box it drops, as the task its leader points at is in neither document (IV-2)', () => {
    const lost = { ...commentBox('cccccccc-0000-4000-8000-000000000404', '2027-01-12T10:00:00'), leaderTarget: { type: 'task', taskUid: 404, dateTime: '2027-01-12T10:00:00' } }
    const dropping = { ...incoming, commentBoxes: [lost] } as unknown as ScheduleData
    const box = place({ entity: 'commentBox', at: '/scheduleData/commentBoxes/0/leaderTarget/dateTime', column: 'dateTime' })
    expect(appliedPlacesOf(current, 'merge')(box, dropping)).toBe(false)
    expect(appliedPlacesOf(current, 'replace')(box, dropping), 'a replacement takes the file as it is').toBe(true)
  })

  it('MG-5: a merge takes no exception day of a calendar whose content the document already holds, and takes one of new content', () => {
    const calendar = { uid: 7, name: 'Plant', exceptions: [{ fromDate: '2027-01-11', toDate: '2027-01-11' }] }
    const held = { ...current, calendars: [...(current.calendars ?? []), { ...calendar, uid: 8 }] } as unknown as ScheduleData
    const day = place({ entity: 'exceptionDay', uid: null, column: 'fromDate', at: '/scheduleData/calendars/0/exceptions/0/fromDate' })
    const same = { ...incoming, calendars: [calendar] } as unknown as ScheduleData
    const other = { ...incoming, calendars: [{ ...calendar, exceptions: [{ fromDate: '2027-01-12', toDate: '2027-01-12' }] }] } as unknown as ScheduleData
    expect(appliedPlacesOf(held, 'merge')(day, same)).toBe(false)
    expect(appliedPlacesOf(held, 'merge')(day, other)).toBe(true)
  })

  it('withDateTimesConverted with no filter counts every converted value, as an opened file does', () => {
    const file = documentIn('+09:00', {}, [{ uid: 1, name: 'Fix', start: '2027-01-12T09:00:00+05:30', finish: '2027-01-12T17:00:00' }])
    expect(withDateTimesConverted(file, '+09:00', 540).count).toBe(1)
  })
})
