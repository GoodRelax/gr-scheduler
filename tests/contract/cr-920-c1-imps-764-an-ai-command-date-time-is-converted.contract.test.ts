// File: cr-920-c1-imps-764-an-ai-command-date-time-is-converted.contract.test: CR-920 C1 (IMPS-764, IV-14): an AI command's offset or fraction is converted to the time zone of the document it lands in.

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import { planDocumentChange } from '../../src/use-case/apply-document-change/document-change-plan'
import type { DocumentCommand, SettingsLimits, WriteReadiness } from '../../src/use-case/apply-document-change/apply-document-change'
import { asDocument, rowIdOf, taskRow } from '../unit/cr-646-stage'

const LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }
const CALM: WriteReadiness = { isGestureInFlight: false, isEditingInPlace: false, isQuestionAsked: false, isDeliveringNotices: false }
const UID = 1
const GROUP = rowIdOf(0)

/** @purity pure */
function heldIn(utcOffset: string): Document {
  const document = asDocument({ tasks: [taskRow(UID, { name: 'Fix', start: '2027-01-13T09:00:00', finish: '2027-01-15T18:00:00' })] })
  return { ...document, scheduleData: { ...document.scheduleData, scheduleDataTimeZone: { utcOffset } } } as Document
}

/** @purity pure */
function applied(held: Document, commands: readonly unknown[]): Document {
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
    editedBy: 'agent',
    updatedAt: '2027-01-13T00:00:00Z',
  })
  if (!plan.ok) throw new Error(JSON.stringify(plan.refusal))
  return plan.document
}

const taskOf = (document: Document, uid = UID) => (document.scheduleData.tasks ?? []).find((one) => one.uid === uid)

describe('IMPS-764: the AI writes a date-time with an offset, and the document holds it in its own time zone', () => {
  it.each([
    ['+09:00', '2027-01-13T09:00:00.250+05:30', '2027-01-13T12:30:00'],
    ['+09:00', '2027-01-13T09:00:00Z', '2027-01-13T18:00:00'],
    ['+09:00', '2027-01-12T09:00:00-08:00', '2027-01-13T02:00:00'],
    ['+05:30', '2027-01-13T09:00:00+09:00', '2027-01-13T05:30:00'],
    ['-08:00', '2027-01-13T09:00:00+05:30', '2027-01-12T19:30:00'],
    ['+09:00', '2027-01-13T10:00:00.500', '2027-01-13T10:00:00'],
  ])('in a UTC%s document, editTask start %s is held as %s', (utcOffset, start, held) => {
    const after = applied(heldIn(utcOffset), [{ type: 'editTask', taskUid: UID, set: { start } }])
    expect(taskOf(after)?.start).toBe(held)
  })

  it('createTask Fix 09:00 to 18:00 at +05:30 lands 12:30 to 21:30 in a UTC+09:00 document', () => {
    const after = applied(heldIn('+09:00'), [
      { type: 'createTask', taskShape: 'rectangle', name: 'Fix', start: '2027-01-13T09:00:00+05:30', finish: '2027-01-13T18:00:00+05:30', taskGroupId: GROUP },
    ])
    const made = (after.scheduleData.tasks ?? []).at(-1)
    expect([made?.start, made?.finish]).toEqual(['2027-01-13T12:30:00', '2027-01-13T21:30:00'])
  })

  it('the time zone is the one the document has when the command lands, after an earlier command of the batch changed it', () => {
    const after = applied(heldIn('+09:00'), [
      { type: 'setScheduleDataTimeZone', scheduleDataTimeZone: { utcOffset: '+05:30' } },
      { type: 'editTask', taskUid: UID, set: { start: '2027-01-13T09:00:00+09:00' } },
    ])
    expect(taskOf(after)?.start).toBe('2027-01-13T05:30:00')
  })

  it('an exception day keeps its day: the offset and the fraction drop unconverted', () => {
    const after = applied(heldIn('+09:00'), [{
      type: 'replaceCalendarRules',
      exceptions: [{ name: 'MLK', fromDate: '2027-01-18T00:00:00-08:00', toDate: '2027-01-18T23:59:00.000Z', dayWorking: false }],
    }])
    const exception = after.scheduleData.calendars?.[0]?.exceptions?.find((one) => one.name === 'MLK')
    expect([exception?.fromDate, exception?.toDate]).toEqual(['2027-01-18T00:00:00', '2027-01-18T23:59:00'])
  })

  it('a text no conversion reads is still refused', () => {
    for (const start of ['2027-01-13T09:00:00+25:00', '2027-01-13T09:00+05:30', '2027-01-13T09:00:00z']) {
      expect(() => applied(heldIn('+09:00'), [{ type: 'editTask', taskUid: UID, set: { start } }]), start).toThrow(/unusableDate|is not a date/)
    }
  })
})
