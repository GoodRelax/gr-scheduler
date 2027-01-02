// File: cr-993-a-merge-asks-about-the-task-it-overwrites.contract.test: the task shown in the Difference Review Dialog is the task the merge overwrites, when the file is in another time zone or its baseline is declined.

import { expect, it } from 'vitest'

import { documentFromMspdi } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { blankTaskStyle, type Task } from '../../src/entity/document-model/schedule/schedule'
import { HERE_TASK_GROUP, OPEN_CHOOSER, UTF8, closeImportReport, here, jsonBytes, oneTaskGroupDocument, shellStage } from './cr-610-file-flow-stage'
import { mspdiTask, mspdiText } from '../unit/cr-646-stage'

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

const BASELINE_ZERO = '<Baseline><Number>0</Number><Start>2027-01-04T08:00:00</Start><Finish>2027-01-08T17:00:00</Finish></Baseline>'
const WITH_BASELINE = mspdiText({ tasks: [7, 8].map((uid) => mspdiTask(uid, '2027-01-11T08:00:00', '2027-01-15T17:00:00', BASELINE_ZERO)).join('') })
const BASELINE_ANSWERS = ['cancel', 'proceed'] as const
const THREE_ANSWERS = BASELINE_ANSWERS.flatMap((first) => BASELINE_ANSWERS.flatMap((second) => BASELINE_ANSWERS.map((third) => [first, second, third] as const)))

// Spec: UC-014, FR-056, MG-3, OP-4, QN-22
// Why: QN-22 is answered after the review, so the candidates may not depend on the baseline the file still holds at the review.
it.each(THREE_ANSWERS)('SCN-55 Given an MSPDI with a baseline kept apart, when it returns with the baseline answers %s, %s, %s, then every merge ends and adds nothing @UC-014.OK', async (...answers) => {
  const opened = documentFromMspdi(WITH_BASELINE, here())
  if (!opened.ok) throw new Error('premise: the MSPDI decodes')
  const built = await shellStage({ document: opened.document })
  const schedule = () => built.loop.document().scheduleData
  const ownTasks = schedule().tasks ?? []
  for (const [round, answer] of answers.entries()) {
    await built.open(built.file('theirs.xml', UTF8.encode(WITH_BASELINE)))
    await built.press(OPEN_CHOOSER(), 'IC-72')
    expect(built.last().openModal?.surface).toBe(REVIEW)
    await built.press(REVIEW, round === 0 ? 'IC-96' : 'IC-95')
    expect(built.last().confirmation?.question).toBe('QN-22')
    await built.answer(answer)
    expect(schedule().documentMergeCount).toBe(round + 1)
    expect(schedule().tasks).toHaveLength(4)
    expect(schedule().tasks?.slice(0, 2)).toEqual(ownTasks)
    await closeImportReport(built)
  }
})
