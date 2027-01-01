// File: cr-993-a-merge-asks-about-the-task-it-overwrites.contract.test: the task shown in the Difference Review Dialog is the task the merge overwrites, when the file is in another time zone.

import { expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import { blankTaskStyle, type Task } from '../../src/entity/document-model/schedule/schedule'
import { HERE_TASK_GROUP, OPEN_CHOOSER, jsonBytes, oneTaskGroupDocument, shellStage } from './cr-610-file-flow-stage'

const REVIEW = 'Difference Review Dialog'

/** @purity pure */
function designIn(utcOffset: string, start: string, finish: string): Document {
  const base = oneTaskGroupDocument('Plan', HERE_TASK_GROUP, 1)
  const held = (base.scheduleData.tasks ?? [])[0] as Task
  const { uid: _uid, ...project } = base.scheduleData.project ?? {}
  const tasks = [{ ...held, name: 'Design', start, finish, grs: { ...held.grs, style: blankTaskStyle(false) } }]
  return { ...base, scheduleData: { ...base.scheduleData, scheduleDataTimeZone: { utcOffset }, project, tasks } } as Document
}

// Spec: UC-014, FR-056, FR-022, MG-3, MG-15
it('Given two plans a day apart, when a file from another time zone returns, then the review shows the task the merge overwrites', async () => {
  const built = await shellStage({ document: designIn('+09:00', '2027-01-12T09:00:00', '2027-01-15T18:00:00') })
  const tasks = (): readonly Task[] => built.loop.document().scheduleData.tasks ?? []
  await built.open(built.file('added.json', jsonBytes(designIn('+09:00', '2027-01-11T09:00:00', '2027-01-14T18:00:00'))))
  await built.press(OPEN_CHOOSER(), 'IC-72')
  await built.press(REVIEW, 'IC-96')
  const [own, added] = tasks()
  expect([own?.finish, added?.finish]).toEqual(['2027-01-15T18:00:00', '2027-01-14T18:00:00'])

  // Why: written in UTC-08:00 these are the days of the added task; converted to UTC+09:00 (MG-15) they are the days of the own task.
  await built.open(built.file('returned.json', jsonBytes(designIn('-08:00', '2027-01-11T18:00:00', '2027-01-14T18:00:00'))))
  await built.press(OPEN_CHOOSER(), 'IC-72')
  expect(built.last().openModal).toMatchObject({ surface: REVIEW, candidates: [{ currentUid: own?.uid }] })
  await built.press(REVIEW, 'IC-95')
  expect(tasks()).toHaveLength(2)
  expect(tasks()[0]?.finish).toBe('2027-01-15T11:00:00')
  expect(tasks()[1]).toEqual(added)
})
