// JDG-3261, IV-14, IMPS-764: a converted command date takes the GRS JSON form, and the saved file opens again.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import type { Task } from '../../src/entity/document-model/schedule/schedule'
import { planDocumentChange } from '../../src/use-case/apply-document-change/document-change-plan'
import type { DocumentCommand, SettingsLimits, WriteMoment } from '../../src/use-case/apply-document-change/apply-document-change'
import { commandRefusalOf, isCommandDateTime, isCommandDay, type Refusal } from '../../src/use-case/edit-document/edit-document'
import { validateImportedDocument } from '../../src/use-case/validate-imported-document/validate-imported-document'
import { asDocument, mspdiTask, mspdiText, restoreAnimationFrames, rowIdOf, stage, taskRow } from '../unit/cr-646-stage'
import { OPEN_CHOOSER, UTF8, here, jsonBytes, shellStage } from './cr-610-file-flow-stage'

const LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }
const CALM: WriteMoment = { isGestureInFlight: false, isEditingInPlace: false, isQuestionAsked: false, isDeliveringNotices: false }
const UID = 1
const GROUP = rowIdOf(0)
const COMMENT = 'a3261000-0000-4000-8000-000000000001'
const HIGHLIGHT = 'a3261000-0000-4000-8000-0000000000a1'
const THEME = { type: 'theme' } as const

/** @purity pure */
function heldDocument(): Document {
  const document = asDocument({
    tasks: [taskRow(UID, { start: '2026-12-07T08:00:00', finish: '2026-12-18T17:00:00' })],
    commentBoxes: [{
      id: COMMENT,
      style: { fill: { color: THEME }, font: { color: THEME, sizePx: 12 } },
      leaderTarget: { type: 'freePoint', dateTime: '2026-12-08T08:00:00', taskGroupId: GROUP, taskGroupTopOffsetPercent: 50 },
      bodyOffsetPx: { dx: 10, dy: -10 },
    }],
    highlightBoxes: [{
      id: HIGHLIGHT,
      style: { fill: { color: THEME, opacityPercent: 50 } },
      firstDay: '2026-12-08',
      lastDay: '2026-12-11',
      firstTaskGroupId: GROUP,
      lastTaskGroupId: GROUP,
    }],
  })
  return { ...document, scheduleData: { ...document.scheduleData, project: { ...document.scheduleData.project, startDate: '2026-12-07T08:00:00' } } }
}

interface Written {
  readonly isAccepted: boolean
  readonly reasons: readonly string[]
  readonly document: Document | null
}

/** @purity pure */
function written(commands: readonly unknown[], held: Document = heldDocument()): Written {
  const plan = planDocumentChange({
    defaultTaskGroupName: 'Row',
    newTaskGroupId: '00000000-0000-4000-8000-0000000000f1',
    document: held,
    expectedStamp: held.documentStamp,
    commands: commands as readonly DocumentCommand[],
    moment: CALM,
    history: { done: [], undone: [] },
    historyLimits: { maxSteps: 50, maxTotalSizeBytes: 64 * 1024 * 1024 },
    settingsLimits: LIMITS,
    editedBy: 'tester',
    updatedAt: '2026-12-26T00:00:00Z',
  })
  if (plan.ok) return { isAccepted: true, reasons: [], document: plan.document }
  const refusals = plan.refusal.step === 'WS-3' && plan.refusal.reason === 'refused' ? plan.refusal.refusals : []
  const reasons = refusals.map((one) => commandRefusalOf(one as Refusal, one.commandIndex, String((commands[one.commandIndex] as { type?: unknown })?.type)).reason)
  return { isAccepted: false, reasons, document: null }
}

// Why: the saved file is read back as the open does it: the codec, then the IV checks that refuse or drop rows.
/** @purity pure */
function reopened(document: Document): { readonly isOpened: boolean; readonly taskCount: number } {
  const text = jsonFromDocument(document)
  const read = documentFromJson(text)
  if (!read.ok) return { isOpened: false, taskCount: 0 }
  const verdict = validateImportedDocument({ document: read.document, byteLength: text.length, emptyRowTaskUids: [] })
  return { isOpened: verdict.ok, taskCount: (read.document.scheduleData.tasks ?? []).length }
}

const DATE_TIME = '2026-12-09T08:00:00'
const DAY = '2026-12-09'
const REFUSED_DATE_TIMES = [
  '2026-12-09T8:00:00',
  '2026-12-09Tgarbage',
  '2026-12-09T08:00:00+25:00',
  '2026-12-09T08:00:00z',
  '2026-12-09T08:00+09:00',
  '2026-12-09T08:00',
  '2026-12-09 08:00:00',
  '2026-12-09',
  '1800-12-09T08:00:00',
  'garbage',
]
const REFUSED_DAYS = ['2026-12-09x', '2026-12-09T00:00:00', '2026-12-09+25:00', '1800-12-09', 'garbage']

interface Argument {
  readonly name: string
  readonly accepted: readonly string[]
  readonly refused: readonly string[]
  readonly commands: (value: string) => readonly unknown[]
}

const asTime = (value: string, from: string, to: string): string => value.replace(from, to)
const progress = (status: string, dates: Record<string, string>): unknown[] => [{ type: 'setTaskProgressStatus', taskUid: UID, progressStatus: status, ...dates }]
const cycled = (removedActual: Record<string, string>): unknown[] => [{ type: 'cycleTaskProgressStatus', taskUid: UID, removedActual }]
const filtered = (filter: Record<string, string>): unknown[] => [
  { type: 'editTableWindow', tableWindow: 'searchWindow', set: { columnFilters: [{ column: 'start', type: 'dateRange', ...filter }] } },
]
const leader = (dateTime: string) => ({ type: 'freePoint', dateTime, taskGroupId: GROUP, taskGroupTopOffsetPercent: 50 })

// Spec: T-108, JDG-3261, IV-14
const ARGUMENTS: readonly Argument[] = [
  { name: 'editProject set.startDate', accepted: [DATE_TIME], refused: REFUSED_DATE_TIMES, commands: (v) => [{ type: 'editProject', set: { startDate: v } }] },
  { name: 'editProject set.statusDate', accepted: [DATE_TIME], refused: REFUSED_DATE_TIMES, commands: (v) => [{ type: 'editProject', set: { statusDate: v } }] },
  { name: 'createTask start', accepted: [DATE_TIME], refused: REFUSED_DATE_TIMES, commands: (v) => [{ type: 'createTask', taskShape: 'rectangle', start: v, finish: '2026-12-18T17:00:00', taskGroupId: GROUP }] },
  { name: 'createTask finish', accepted: [DATE_TIME], refused: REFUSED_DATE_TIMES, commands: (v) => [{ type: 'createTask', taskShape: 'rectangle', start: '2026-12-07T08:00:00', finish: v, taskGroupId: GROUP }] },
  { name: 'editTask set.start', accepted: [DATE_TIME], refused: REFUSED_DATE_TIMES, commands: (v) => [{ type: 'editTask', taskUid: UID, set: { start: v } }] },
  { name: 'editTask set.finish', accepted: [DATE_TIME], refused: REFUSED_DATE_TIMES, commands: (v) => [{ type: 'editTask', taskUid: UID, set: { finish: v } }] },
  { name: 'editTask set.deadline', accepted: [DATE_TIME], refused: REFUSED_DATE_TIMES, commands: (v) => [{ type: 'editTask', taskUid: UID, set: { deadline: v } }] },
  { name: 'setTaskProgressStatus actualStart', accepted: [DATE_TIME], refused: REFUSED_DATE_TIMES, commands: (v) => progress('inProgress', { actualStart: v, stop: '2026-12-10T17:00:00' }) },
  { name: 'setTaskProgressStatus stop', accepted: [DATE_TIME], refused: REFUSED_DATE_TIMES, commands: (v) => progress('inProgress', { actualStart: '2026-12-07T08:00:00', stop: v }) },
  {
    name: 'setTaskProgressStatus resume',
    accepted: ['2026-12-11T08:00:00'],
    refused: REFUSED_DATE_TIMES.map((v) => asTime(v, '12-09', '12-11')),
    commands: (v) => progress('suspendedWithResumeDate', { actualStart: '2026-12-07T08:00:00', stop: '2026-12-08T17:00:00', resume: v }),
  },
  { name: 'setTaskProgressStatus actualFinish', accepted: [DATE_TIME], refused: REFUSED_DATE_TIMES, commands: (v) => progress('finished', { actualStart: '2026-12-07T08:00:00', actualFinish: v }) },
  {
    name: 'replaceCalendarRules exceptions[].fromDate',
    accepted: ['2026-12-09T00:00:00', DAY],
    refused: REFUSED_DATE_TIMES.map((v) => asTime(v, 'T08', 'T00')).filter((v) => v !== '2026-12-09 00:00:00' && v !== DAY),
    commands: (v) => [{ type: 'replaceCalendarRules', exceptions: [{ name: 'x', fromDate: v, toDate: '2026-12-09T23:59:00', dayWorking: false }] }],
  },
  {
    name: 'replaceCalendarRules exceptions[].toDate',
    accepted: ['2026-12-09T23:59:00', DAY],
    refused: REFUSED_DATE_TIMES.map((v) => asTime(v, 'T08:00', 'T23:59')).filter((v) => v !== '2026-12-09 23:59:00' && v !== DAY),
    commands: (v) => [{ type: 'replaceCalendarRules', exceptions: [{ name: 'x', fromDate: '2026-12-09T00:00:00', toDate: v, dayWorking: false }] }],
  },
  {
    name: 'createCommentBox leaderTarget.dateTime',
    accepted: [DATE_TIME],
    refused: REFUSED_DATE_TIMES,
    commands: (v) => [{ type: 'createCommentBox', commentBoxId: 'a3261000-0000-4000-8000-000000000002', leaderTarget: leader(v) }],
  },
  { name: 'editCommentBox set.leaderTarget.dateTime', accepted: [DATE_TIME], refused: REFUSED_DATE_TIMES, commands: (v) => [{ type: 'editCommentBox', commentBoxId: COMMENT, set: { leaderTarget: leader(v) } }] },
  {
    name: 'createHighlightBox firstDay',
    accepted: [DAY],
    refused: REFUSED_DAYS,
    commands: (v) => [{ type: 'createHighlightBox', highlightBoxId: 'a3261000-0000-4000-8000-0000000000a2', firstDay: v, lastDay: '2026-12-11', firstTaskGroupId: GROUP, lastTaskGroupId: GROUP }],
  },
  {
    name: 'createHighlightBox lastDay',
    accepted: ['2026-12-11'],
    refused: REFUSED_DAYS.map((v) => asTime(v, '12-09', '12-11')),
    commands: (v) => [{ type: 'createHighlightBox', highlightBoxId: 'a3261000-0000-4000-8000-0000000000a2', firstDay: '2026-12-08', lastDay: v, firstTaskGroupId: GROUP, lastTaskGroupId: GROUP }],
  },
  { name: 'editHighlightBox set.firstDay', accepted: [DAY], refused: REFUSED_DAYS, commands: (v) => [{ type: 'editHighlightBox', highlightBoxId: HIGHLIGHT, set: { firstDay: v } }] },
  {
    name: 'editHighlightBox set.lastDay',
    accepted: ['2026-12-12'],
    refused: REFUSED_DAYS.map((v) => asTime(v, '12-09', '12-12')),
    commands: (v) => [{ type: 'editHighlightBox', highlightBoxId: HIGHLIGHT, set: { lastDay: v } }],
  },
  {
    name: 'editDocumentSettings set.fitDayRange.firstDay',
    accepted: [DAY],
    refused: REFUSED_DAYS,
    commands: (v) => [{ type: 'editDocumentSettings', set: { fitDayRange: { type: 'fixed', firstDay: v, lastDay: '2026-12-31' } } }],
  },
  {
    name: 'editDocumentSettings set.fitDayRange.lastDay',
    accepted: ['2026-12-31'],
    refused: REFUSED_DAYS.map((v) => asTime(v, '12-09', '12-31')),
    commands: (v) => [{ type: 'editDocumentSettings', set: { fitDayRange: { type: 'fixed', firstDay: '2026-12-01', lastDay: v } } }],
  },
  { name: 'editTableWindow columnFilters[].firstDay', accepted: [DAY], refused: REFUSED_DAYS, commands: (v) => filtered({ firstDay: v, lastDay: '2026-12-31' }) },
  { name: 'editTableWindow columnFilters[].lastDay', accepted: [DAY], refused: REFUSED_DAYS, commands: (v) => filtered({ firstDay: '2026-12-01', lastDay: v }) },
  {
    name: 'editDocumentSettings set.scrollPosition.leftEdgeDay',
    accepted: [DAY],
    refused: REFUSED_DAYS,
    commands: (v) => [{
      type: 'editDocumentSettings',
      set: { scrollPosition: { type: 'fixed', leftEdgeDay: v, leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: GROUP, topEdgeTaskGroupOffsetPercent: 0 } },
    }],
  },
  { name: 'cycleTaskProgressStatus removedActual.actualStart', accepted: [DATE_TIME], refused: REFUSED_DATE_TIMES, commands: (v) => cycled({ actualStart: v, stop: '2026-12-10T17:00:00' }) },
  { name: 'cycleTaskProgressStatus removedActual.stop', accepted: [DATE_TIME], refused: REFUSED_DATE_TIMES, commands: (v) => cycled({ actualStart: '2026-12-07T08:00:00', stop: v }) },
  {
    name: 'cycleTaskProgressStatus removedActual.actualFinish',
    accepted: [DATE_TIME],
    refused: REFUSED_DATE_TIMES,
    commands: (v) => cycled({ actualStart: '2026-12-07T08:00:00', actualFinish: v }),
  },
  { name: 'shiftScheduleToStartDay newStartDay', accepted: [DAY], refused: REFUSED_DAYS, commands: (v) => [{ type: 'shiftScheduleToStartDay', newStartDay: v }] },
]

// Spec: IMPS-764
// Why: an offset or a fraction on a date-time argument is converted to the time zone of the document (UTC+09:00 here); a day
// argument drops its offset and keeps its day.
/** @purity pure */
function convertedForms(accepted: string): readonly string[] {
  if (/T\d{2}:\d{2}:\d{2}$/.test(accepted)) return [`${accepted}+09:00`, `${accepted}.000`, `${accepted}.250+09:00`]
  return [`${accepted}+09:00`, `${accepted}-08:00`, `${accepted}Z`]
}

// Why: a scroll position out of shape is refused whole by its own row (CM-111), before any of its days is read.
const REASON_OF: Readonly<Record<string, string>> = { 'editDocumentSettings set.scrollPosition.leftEdgeDay': 'commandRefused' }

describe('JDG-3261: the command date forms', () => {
  it('a date-time is the GRS JSON form with seconds and no zone, naming an instant', () => {
    expect(isCommandDateTime('2026-12-09T08:00:00')).toBe(true)
    for (const one of ['2026-12-09T08:00:00+09:00', '2026-12-09T08:00:00Z', '2026-12-09T08:00:00.000']) expect(isCommandDateTime(one), one).toBe(false)
    // Why: the form names an instant; the accepted days (importMinDate) are judged by the rule that reads it.
    for (const one of REFUSED_DATE_TIMES.filter((v) => !v.startsWith('1800'))) expect(isCommandDateTime(one), one).toBe(false)
    expect(isCommandDateTime('1800-12-09T08:00:00')).toBe(true)
    expect(isCommandDateTime('2026-02-30T08:00:00')).toBe(false)
    expect(isCommandDateTime('2026-12-09T24:00:00')).toBe(false)
  })

  it('a day is the GRS JSON day form, naming a day', () => {
    expect(isCommandDay('2026-12-09')).toBe(true)
    for (const one of [...REFUSED_DAYS.filter((v) => !v.startsWith('1800')), '2026-12-09+09:00']) expect(isCommandDay(one), one).toBe(false)
    expect(isCommandDay('2026-02-30')).toBe(false)
  })
})

describe('each date argument refuses a value the file could not hold, and the saved file opens again', () => {
  it('the list holds the 28 arguments', () => {
    expect(ARGUMENTS).toHaveLength(28)
  })

  for (const one of ARGUMENTS) {
    it.each(one.refused)(`${one.name} refuses %s as ${REASON_OF[one.name] ?? 'unusableDate'}`, (value) => {
      const outcome = written(one.commands(value))
      expect(outcome.isAccepted).toBe(false)
      expect(outcome.reasons).toContain(REASON_OF[one.name] ?? 'unusableDate')
    })

    it.each([...one.accepted, ...one.accepted.flatMap(convertedForms)])(`${one.name} accepts %s, and the saved file opens again with every task`, (value) => {
      const outcome = written(one.commands(value))
      expect(outcome.isAccepted, outcome.reasons.join(', ')).toBe(true)
      const back = reopened(outcome.document!)
      expect(back.isOpened).toBe(true)
      expect(back.taskCount).toBe((outcome.document!.scheduleData.tasks ?? []).length)
    })
  }
})

describe('IV-14 behind the rules: a write never leaves a date the open refuses', () => {
  it('a date the held document did not have and IV-14 refuses is refused as unusableDate', () => {
    const outcome = written([{ type: 'editTask', taskUid: UID, set: { start: '1800-01-01T08:00:00' } }])
    expect(outcome.isAccepted).toBe(false)
    expect(outcome.reasons).toContain('unusableDate')
  })

  // Why: a copy shifted past importMaxDate has no date argument of its own for a rule to read; only the net sees it.
  it('a pasted copy shifted out of the accepted days is refused as unusableDate', () => {
    const centuries = 300 * 366 * 24 * 60
    const outcome = written([{ type: 'pasteTasks', sourceTaskUids: [UID], placement: { shiftMinutes: centuries, taskGroupIdBySourceTaskUid: { [String(UID)]: GROUP } } }])
    expect(outcome.isAccepted).toBe(false)
    expect(outcome.reasons).toContain('unusableDate')
  })

  it('a date the held document already held is not the write\'s, so an edit of another column goes through', () => {
    const held = heldDocument()
    const odd = { ...held, scheduleData: { ...held.scheduleData, tasks: (held.scheduleData.tasks ?? []).map((one) => ({ ...one, deadline: '2026-12-20T08:00:00+09:00' })) } } as Document
    expect(written([{ type: 'editTask', taskUid: UID, set: { name: 'renamed' } }], odd).isAccepted).toBe(true)
  })

  // Why: the held breaches are named by row uid or id, so a row that moves up the list is still the held one.
  it('deleting a task above a task that already held an unreadable date goes through', () => {
    const outcome = written([{ type: 'deleteTask', taskUid: UID }], withHeldBreaches())
    expect(outcome.isAccepted, outcome.reasons.join(', ')).toBe(true)
  })

  it('deleting a comment box above a box that already held an unreadable date goes through', () => {
    const outcome = written([{ type: 'deleteCommentBox', commentBoxId: COMMENT }], withHeldBreaches())
    expect(outcome.isAccepted, outcome.reasons.join(', ')).toBe(true)
  })

  // Why: an exception has no uid or id, so the held one is known by calendar, column and text, counted.
  it('renaming an exception that already held an unreadable date, or moving its other day, goes through', () => {
    const renamed = written([rules({ ...HELD_EXCEPTION, name: 'renamed' })], withHeldException())
    expect(renamed.isAccepted, renamed.reasons.join(', ')).toBe(true)
    const moved = written([rules({ ...HELD_EXCEPTION, toDate: '2026-12-21T23:59:00' })], withHeldException())
    expect(moved.isAccepted, moved.reasons.join(', ')).toBe(true)
  })

  // Why: the stamp aligns the times of an exception that is not held (WT-6, WT-7), so a copy comes in readable.
  it('a copy of an exception that already held an unreadable date adds no unreadable date', () => {
    for (const commands of [[rules(HELD_EXCEPTION, HELD_EXCEPTION)], [rules(HELD_EXCEPTION), rules(HELD_EXCEPTION, HELD_EXCEPTION)]]) {
      const outcome = written(commands, withHeldException())
      expect(outcome.isAccepted, outcome.reasons.join(', ')).toBe(true)
      const fromDates = (outcome.document!.scheduleData.calendars?.[0]?.exceptions ?? []).map((one) => one.fromDate)
      expect(fromDates).toEqual([HELD_UNREADABLE, '2026-12-20T00:00:00'])
    }
  })

  it('two exceptions that already held the same unreadable date can both be sent back', () => {
    const outcome = written([rules(HELD_EXCEPTION, HELD_EXCEPTION)], withHeldException(HELD_EXCEPTION, HELD_EXCEPTION))
    expect(outcome.isAccepted, outcome.reasons.join(', ')).toBe(true)
  })

  it('a held breach elsewhere does not let a new one through', () => {
    const centuries = 300 * 366 * 24 * 60
    const outcome = written(
      [{ type: 'pasteTasks', sourceTaskUids: [UID], placement: { shiftMinutes: centuries, taskGroupIdBySourceTaskUid: { [String(UID)]: GROUP } } }],
      withHeldBreaches(),
    )
    expect(outcome.isAccepted).toBe(false)
    expect(outcome.reasons).toContain('unusableDate')
  })
})

const HELD_UNREADABLE = '2026-12-20Tgarbage'

// Why: a file the open refused can still be held (a draft from before IV-14 was strict); the second rows break IV-14.
/** @purity pure */
function withHeldBreaches(): Document {
  const held = heldDocument()
  const tasks = held.scheduleData.tasks ?? []
  const boxes = held.scheduleData.commentBoxes ?? []
  const secondTask = { ...tasks[0], uid: UID + 1, deadline: HELD_UNREADABLE }
  const secondBox = { ...boxes[0], id: 'a3261000-0000-4000-8000-000000000003', leaderTarget: leader(HELD_UNREADABLE) }
  const scheduleData = { ...held.scheduleData, highestIssuedUid: 100, tasks: [...tasks, secondTask], commentBoxes: [...boxes, secondBox] }
  return { ...held, scheduleData } as Document
}

const HELD_EXCEPTION = { name: 'held', fromDate: HELD_UNREADABLE, toDate: '2026-12-20T23:59:00', dayWorking: false }
const rules = (...exceptions: readonly Record<string, unknown>[]): unknown => ({ type: 'replaceCalendarRules', exceptions })

/** @purity pure */
function withHeldException(...exceptions: readonly Record<string, unknown>[]): Document {
  const held = heldDocument()
  const [calendar, ...others] = held.scheduleData.calendars ?? []
  const calendars = [{ ...calendar, exceptions: exceptions.length === 0 ? [HELD_EXCEPTION] : exceptions }, ...others]
  return { ...held, scheduleData: { ...held.scheduleData, calendars } } as Document
}

afterEach(restoreAnimationFrames)

// Spec: PV-4, IMPS-1666, IMPS-764, IMPS-2110
describe('the screen sends a remembered actual back in the command form', () => {
  const IMPORTED = 7
  // Why: an opened MSPDI takes the PC's standard time (IMPS-745), so the machine stands in UTC+09:00 here.
  beforeEach(() => void vi.spyOn(Date.prototype, 'getTimezoneOffset').mockReturnValue(-540))
  afterEach(() => vi.restoreAllMocks())

  /** @purity non-pure */
  async function openedThenCycled(name: string, bytes: Uint8Array): Promise<Task | undefined> {
    const opening = await shellStage({ document: here() })
    await opening.open(opening.file(name, bytes))
    if (opening.last().openModal !== null) await opening.press(OPEN_CHOOSER(), 'IC-71')
    if (opening.last().confirmation !== null) await opening.answer('proceed')
    const opened = opening.loop.document()
    const imported = (opened.scheduleData.tasks ?? []).find((one) => one.uid === IMPORTED)
    const january = { type: 'fixed', leftEdgeDay: '2027-01-01', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: imported?.grs?.taskGroupId, topEdgeTaskGroupOffsetPercent: 0 }
    const built = stage({ ...opened, documentSettings: { ...opened.documentSettings, scrollPosition: january } } as Document)
    const pressMarker = (): void => {
      const marker = (built.loop.current()?.geometry.tasks ?? []).find((one) => one.taskUid === IMPORTED)?.marker
      if (marker === null || marker === undefined) throw new Error('the task has no progress marker drawn')
      built.click(marker.center.x, marker.center.y)
    }
    for (const _step of ['finished', 'suspended', 'notStarted', 'inProgress']) pressMarker()
    return (built.loop.document().scheduleData.tasks ?? []).find((one) => one.uid === IMPORTED)
  }

  it('a taken-off actual read from an MSPDI offset comes back in the command form', async () => {
    const zoned = '<ActualStart>2027-01-04T08:00:00+09:00</ActualStart><Stop>2027-01-06T17:00:00.000</Stop>'
    const xml = mspdiText({ tasks: mspdiTask(IMPORTED, '2027-01-04T08:00:00', '2027-01-15T17:00:00', zoned) })
    const back = await openedThenCycled('master.xml', UTF8.encode(xml))
    expect([back?.actualStart, back?.stop]).toEqual(['2027-01-04T08:00:00', '2027-01-06T17:00:00'])
  })

  it('a GRS JSON with a zoned actual opens with the actual converted, and the marker cycle keeps it', async () => {
    const zoned = { actualStart: '2027-01-04T08:00:00+05:30', stop: '2027-01-06T17:00:00+05:30' }
    const task = taskRow(IMPORTED, { name: 'Design', start: '2027-01-04T08:00:00', finish: '2027-01-15T17:00:00', ...zoned })
    const back = await openedThenCycled('zoned.json', jsonBytes(asDocument({ tasks: [task], scheduleData: { scheduleDataTimeZone: { utcOffset: '+09:00' } } })))
    expect([back?.actualStart, back?.stop]).toEqual(['2027-01-04T11:30:00', '2027-01-06T20:30:00'])
  })
})
