// File: codex-uat-a-an-edit-that-breaks-an-invariant-is-refused.contract.test: Regression (UAT before beta, root A): an edit whose result breaks IV-10, IV-12 or IV-19 is refused, so a saved file always opens again.

import { expect, it } from 'vitest'

import { jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import { notificationReasonOfRefusals } from '../../src/use-case/advance-screen-session/outcome-notification-reasons'
import { planDocumentChange } from '../../src/use-case/apply-document-change/document-change-plan'
import { replaceDocument } from '../../src/use-case/apply-document-change/apply-document-change'
import { BOX_ID, CALM, checkOpen, documentWithGroups, EMPTY_HISTORY, GROUP_A, GROUP_B, readJson as readCodecJson, SAVED_AT } from './codex-uat-codec-stage'
import { apply, applyBatch, audience, documentOf, FINISH, hold, HISTORY_LIMITS, MONDAY, reopenVerdict, rowIdOf, SHORTER_HOURS, STAMP, STANDARD_HOURS, START, WRITE } from './codex-uat-stage'

// Spec: WH-4, WH-6, WH-8, IV-12
it('UAT slope F1: whole-schedule shift refuses a task span shorter than its slope', () => {
  const document = documentOf('Weekend shift', {
    uid: 10, start: '2026-12-04T08:00:00', finish: FINISH, startSlopeElapsedMinutes: 2880,
  })
  expect(reopenVerdict(document)).toEqual({ ok: true })
  const holder = hold(document)

  const result = apply(holder, { type: 'shiftScheduleToStartDay', newStartDay: MONDAY })

  expect(result.ok).toBe(false)
  expect(holder.read().document).toBe(document)
})

// Spec: FR-012, IV-10
it('UAT slope F2: editTask refuses a finish before the start on the same day', () => {
  const document = documentOf('Same-day edit', {
    uid: 10, start: START, finish: FINISH, startSlopeElapsedMinutes: 60,
  })
  expect(reopenVerdict(document)).toEqual({ ok: true })
  const holder = hold(document)

  const result = apply(holder, {
    type: 'editTask', taskUid: 10, set: { finish: `${MONDAY}T07:00:00` },
  })

  expect(result).toMatchObject({ ok: false, refusal: { refusals: [{ command: 'CM-105', rule: 'FR-012', what: 'finish is before start' }] } })
  expect(holder.read().document).toBe(document)
})

// Spec: IMPS-767, IV-12
it('UAT slope F3: editCalendar refuses working hours that invalidate a date-only slope', () => {
  const document = documentOf('Date-only task', {
    uid: 10, start: MONDAY, finish: MONDAY, startSlopeElapsedMinutes: 540,
  })
  expect(document.scheduleData.tasks?.[0]).toMatchObject({ start: MONDAY, finish: MONDAY })
  expect(reopenVerdict(document)).toEqual({ ok: true })
  const holder = hold(document)

  const result = apply(holder, { type: 'replaceCalendarRules', workingTimes: SHORTER_HOURS })

  expect(result.ok).toBe(false)
  expect(holder.read().document).toBe(document)
})

// Spec: MG-4, IV-12
it('UAT slope F4: a merge whose kept calendar shrinks a task below its slope is refused', () => {
  const current = documentOf('Current schedule', {
    uid: 10, start: `${MONDAY}T09:00:00`, finish: FINISH,
  }, SHORTER_HOURS)
  const incoming = documentOf('Incoming schedule', {
    uid: 20, start: MONDAY, finish: MONDAY, startSlopeElapsedMinutes: 540,
  }, STANDARD_HOURS, 11)
  expect(reopenVerdict(current)).toEqual({ ok: true })
  expect(reopenVerdict(incoming)).toEqual({ ok: true })
  const holder = hold(current)

  const result = replaceDocument({
    ...WRITE,
    expectedStamp: current.documentStamp,
    call: {
      row: 'RD-3',
      ...STAMP,
      historyLimits: HISTORY_LIMITS,
      importing: {
        incoming,
        format: 'grsJson',
        choice: 'merge',
        isValidationPassed: true,
        isAnotherOpenInProgress: false,
        isUnsavedEditsDiscardConfirmed: true,
        merge: { mapping: { kind: 'allDifferent' } },
        defaultSettings: {},
        importSessionId: rowIdOf(998),
      },
    },
  }, holder, audience)

  expect(result).toMatchObject({ ok: false, refusal: { step: 'WS-3', refusals: [{ rule: 'IV-12' }] } })
  expect(holder.read().document).toBe(current)
})

// Spec: IV-19, FR-024
it('UAT saveload F4: reordering siblings that turns a highlight box upside down is refused', () => {
  const source = documentWithGroups([GROUP_A, GROUP_B])
  const box = {
    id: BOX_ID, style: { fill: { color: { type: 'theme' as const } } },
    firstDay: '2026-12-01', lastDay: '2026-12-02',
    firstTaskGroupId: GROUP_A.id, lastTaskGroupId: GROUP_B.id,
  }
  const originalText = jsonFromDocument({
    ...source, scheduleData: { ...source.scheduleData, highlightBoxes: [box] },
  })
  const document = readCodecJson(originalText)
  expect(checkOpen(document, originalText)).toEqual({ ok: true })

  const plan = planDocumentChange({
    document, expectedStamp: document.documentStamp, moment: CALM, history: EMPTY_HISTORY,
    commands: [{ type: 'reorderTaskGroupSiblings', orderedTaskGroupIds: [GROUP_B.id, GROUP_A.id] }],
    defaultTaskGroupName: 'Untitled', newTaskGroupId: BOX_ID,
    historyLimits: { maxSteps: 50, maxTotalSizeBytes: 64 * 1024 * 1024 },
    settingsLimits: { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 },
    editedBy: 'user', updatedAt: `${SAVED_AT}Z`,
  })
  expect(plan).toMatchObject({ ok: false, refusal: { step: 'WS-3', refusals: [{ rule: 'IV-19' }] } })
})

// Spec: WS-3, IV-12
it('UAT root A contrast: an edit on a valid document is still accepted', () => {
  const document = documentOf('Valid', { uid: 10, start: START, finish: FINISH, startSlopeElapsedMinutes: 60 })
  const holder = hold(document)
  expect(apply(holder, { type: 'editTask', taskUid: 10, set: { finish: `${MONDAY}T16:00:00` } }).ok).toBe(true)
  expect(apply(holder, { type: 'replaceCalendarRules', workingTimes: STANDARD_HOURS }).ok).toBe(true)
  expect(apply(holder, { type: 'shiftScheduleToStartDay', newStartDay: '2026-12-08' }).ok).toBe(true)
  expect(reopenVerdict(holder.read().document)).toEqual({ ok: true })
})

// Spec: WS-3, IV-12
it('UAT root A contrast: a breach held before the batch does not block an unrelated edit', () => {
  const broken = documentOf('Broken', { uid: 10, start: START, finish: `${MONDAY}T09:00:00` })
  const task = broken.scheduleData.tasks![0]!
  const held = { ...broken, scheduleData: { ...broken.scheduleData, tasks: [{ ...task, grs: { ...task.grs, startSlopeElapsedMinutes: 120 } }] } }
  const holder = hold(held)
  expect(apply(holder, { type: 'editProject', set: { title: 'Renamed' } }).ok).toBe(true)
})

// Spec: IMPS-2122, IV-12
it('UAT root A: an IV-12 refusal from the final schedule names the task length for RS-86', () => {
  const document = documentOf('Date-only task', { uid: 10, start: MONDAY, finish: MONDAY, startSlopeElapsedMinutes: 540 })
  const result = apply(hold(document), { type: 'replaceCalendarRules', workingTimes: SHORTER_HOURS })
  expect(result).toMatchObject({ ok: false, refusal: { refusals: [{ rule: 'IV-12', slopeLimitMinutes: 480 }] } })
})

// Spec: WS-3, AV-22
it('UAT root A: a later refused command does not hide an IV-12 breach of an earlier one', () => {
  const document = documentOf('Date-only task', { uid: 10, start: MONDAY, finish: MONDAY, startSlopeElapsedMinutes: 540 })
  const holder = hold(document)
  const result = applyBatch(holder, [
    { type: 'replaceCalendarRules', workingTimes: SHORTER_HOURS },
    { type: 'editTask', taskUid: 999, set: { name: 'nobody' } },
  ])
  expect(result).toMatchObject({ ok: false, refusal: { refusals: expect.arrayContaining([expect.objectContaining({ rule: 'IV-12', commandIndex: 0 })]) } })
})

// Spec: RS-58, IV-10
it('UAT root A: an IV-10 breach found in the final schedule is told with RS-58', () => {
  expect(notificationReasonOfRefusals([{ rule: 'IV-10', at: '/scheduleData/tasks/0', what: 'Task uid 10 finishes before it starts' }])).toBe('RS-58')
})
