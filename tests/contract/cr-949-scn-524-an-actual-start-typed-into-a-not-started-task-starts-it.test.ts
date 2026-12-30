// File: cr-949-scn-524-an-actual-start-typed-into-a-not-started-task-starts-it.test: PR-4 finds actualStop by GO-6 and starts the task.

import { describe, expect, it } from 'vitest'
import { commandFromFieldCommit } from '../../src/adapter/input-command-translator/input-command-translator'
import type { FieldCommit } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { SETTINGS_CONSTANTS } from '../../src/entity/document-model/document-settings/document-settings'
import { progressStatus, type Task } from '../../src/entity/document-model/schedule/schedule'
import { editDocument, type SettingsLimits } from '../../src/use-case/edit-document/edit-document'
import { contextOf, documentOf } from './cr-606-stage'

const TASK_UID = 1
const LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }

/** @purity pure */
function designWith(isTimeOfDayVisible: boolean): Document {
  const document = documentOf({ tasks: [{ uid: TASK_UID, name: 'Design', start: '2027-01-04T08:00:00', finish: '2027-01-08T17:00:00' }], visuals: [{ taskUid: TASK_UID }] })
  return { ...document, documentSettings: { ...document.documentSettings, isTimeOfDayVisible } } as Document
}

/** @purity pure */
function typedActualStart(document: Document, text: string): { readonly commands: readonly unknown[]; readonly task: Task } {
  const commit = { row: 'PR-4', key: { holder: 'task', uid: TASK_UID, column: 'actualStart' }, text } as unknown as FieldCommit
  const commands = commandFromFieldCommit(commit, contextOf(document))
  const edited = commands.reduce<Document>((held, command) => {
    const result = editDocument(held, command, LIMITS, 'Task group')
    if (!result.ok) throw new Error(`refused: ${JSON.stringify(result.refusals)}`)
    return result.document
  }, document)
  return { commands, task: edited.scheduleData.tasks?.[0] as Task }
}

// Spec: SCN-524, PR-4, GO-6, CM-13, FR-011, S-129, S-585, PA-2
describe('SCN-524 -- an Actual Start typed into a not-started task starts the task', () => {
  it('with the time of day hidden and S-129 at 1, 5 January starts the task and ends its actual on 5 January', () => {
    expect(SETTINGS_CONSTANTS.actualInitialWorkingDays, 'premise: S-129 is 1').toBe(1)
    const typed = typedActualStart(designWith(false), '2027-01-05')
    expect(typed.commands.map((one) => (one as { type: string }).type), 'one CM-13').toEqual(['setTaskProgressStatus'])
    expect(progressStatus(typed.task)).toBe('inProgress')
    expect(typed.task.actualStart?.slice(0, 10), 'the typed Actual Start is kept').toBe('2027-01-05')
    expect(typed.task.actualStop?.slice(0, 10), 'FR-011: the floor day').toBe('2027-01-05')
  })

  it('with the time of day shown, the actual runs the S-585 working minutes from the typed instant', () => {
    const typed = typedActualStart(designWith(true), '2027-01-05 10:00')
    expect(progressStatus(typed.task)).toBe('inProgress')
    expect(typed.task.actualStart).toBe('2027-01-05T10:00:00')
    expect(typed.task.actualStop, 'GO-6: 60 working minutes on').toBe('2027-01-05T11:00:00')
  })
})
