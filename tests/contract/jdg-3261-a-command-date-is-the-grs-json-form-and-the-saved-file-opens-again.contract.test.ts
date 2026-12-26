// JDG-3261 with IV-14: a command date takes the GRS JSON form only, and an accepted write saves a file that opens again.

import { describe, expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { planDocumentChange } from '../../src/use-case/apply-document-change/document-change-plan'
import type { DocumentCommand, SettingsLimits, WriteMoment } from '../../src/use-case/apply-document-change/apply-document-change'
import { commandRefusalOf, isCommandDateTime, isCommandDay, type Refusal } from '../../src/use-case/edit-document/edit-document'
import { validateImportedDocument } from '../../src/use-case/validate-imported-document/validate-imported-document'
import { asDocument, rowIdOf, taskRow } from '../unit/cr-646-stage'

const LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupAreaWidthWithoutTaskGroupPanel: 982 }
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
function written(commands: readonly unknown[]): Written {
  const held = heldDocument()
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
const REFUSED_DATE_TIMES = ['2026-12-09T8:00:00', '2026-12-09Tgarbage', '2026-12-09T08:00:00+09:00', '2026-12-09T08:00:00Z', '2026-12-09 08:00:00', 'garbage']
const REFUSED_DAYS = ['2026-12-09x', '2026-12-09T00:00:00', '2026-12-09+09:00', 'garbage']

interface Argument {
  readonly name: string
  readonly accepted: readonly string[]
  readonly refused: readonly string[]
  readonly commands: (value: string) => readonly unknown[]
}

const asTime = (value: string, from: string, to: string): string => value.replace(from, to)
const progress = (status: string, dates: Record<string, string>): unknown[] => [{ type: 'setTaskProgressStatus', taskUid: UID, progressStatus: status, ...dates }]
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
    refused: REFUSED_DATE_TIMES.map((v) => asTime(v, 'T08', 'T00')).filter((v) => v !== '2026-12-09 00:00:00'),
    commands: (v) => [{ type: 'replaceCalendarRules', exceptions: [{ name: 'x', fromDate: v, toDate: '2026-12-09T23:59:00', dayWorking: false }] }],
  },
  {
    name: 'replaceCalendarRules exceptions[].toDate',
    accepted: ['2026-12-09T23:59:00', DAY],
    refused: REFUSED_DATE_TIMES.map((v) => asTime(v, 'T08:00', 'T23:59')).filter((v) => v !== '2026-12-09 23:59:00'),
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
    name: 'editDocumentSettings set.scrollPosition.leftEdgeDay',
    accepted: [DAY],
    refused: REFUSED_DAYS,
    commands: (v) => [{
      type: 'editDocumentSettings',
      set: { scrollPosition: { type: 'fixed', leftEdgeDay: v, leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: GROUP, topEdgeTaskGroupOffsetPercent: 0 } },
    }],
  },
  { name: 'shiftScheduleToStartDay newStartDay', accepted: [DAY], refused: REFUSED_DAYS, commands: (v) => [{ type: 'shiftScheduleToStartDay', newStartDay: v }] },
]

// Why: a scroll position out of shape is refused whole by its own row (CM-111), before any of its days is read.
const REASON_OF: Readonly<Record<string, string>> = { 'editDocumentSettings set.scrollPosition.leftEdgeDay': 'commandRefused' }

describe('JDG-3261: the command date forms', () => {
  it('a date-time is the GRS JSON form with seconds and no zone, naming an instant', () => {
    expect(isCommandDateTime('2026-12-09T08:00:00')).toBe(true)
    for (const one of REFUSED_DATE_TIMES) expect(isCommandDateTime(one), one).toBe(false)
    expect(isCommandDateTime('2026-02-30T08:00:00')).toBe(false)
    expect(isCommandDateTime('2026-12-09T24:00:00')).toBe(false)
  })

  it('a day is the GRS JSON day form, naming a day', () => {
    expect(isCommandDay('2026-12-09')).toBe(true)
    for (const one of REFUSED_DAYS) expect(isCommandDay(one), one).toBe(false)
    expect(isCommandDay('2026-02-30')).toBe(false)
  })
})

describe('each date argument refuses a value the file could not hold, and the saved file opens again', () => {
  it('the list holds the 22 arguments', () => {
    expect(ARGUMENTS).toHaveLength(22)
  })

  for (const one of ARGUMENTS) {
    it.each(one.refused)(`${one.name} refuses %s as ${REASON_OF[one.name] ?? 'unusableDate'}`, (value) => {
      const outcome = written(one.commands(value))
      expect(outcome.isAccepted).toBe(false)
      expect(outcome.reasons).toContain(REASON_OF[one.name] ?? 'unusableDate')
    })

    it.each(one.accepted)(`${one.name} accepts %s, and the saved file opens again with every task`, (value) => {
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
    const plan = planDocumentChange({
      defaultTaskGroupName: 'Row',
      newTaskGroupId: '00000000-0000-4000-8000-0000000000f1',
      document: odd,
      expectedStamp: odd.documentStamp,
      commands: [{ type: 'editTask', taskUid: UID, set: { name: 'renamed' } }] as unknown as readonly DocumentCommand[],
      moment: CALM,
      history: { done: [], undone: [] },
      historyLimits: { maxSteps: 50, maxTotalSizeBytes: 64 * 1024 * 1024 },
      settingsLimits: LIMITS,
      editedBy: 'tester',
      updatedAt: '2026-12-26T00:00:00Z',
    })
    expect(plan.ok).toBe(true)
  })
})
