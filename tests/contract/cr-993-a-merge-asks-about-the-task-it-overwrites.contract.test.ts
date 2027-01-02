// File: cr-993-a-merge-asks-about-the-task-it-overwrites.contract.test: the task shown in the Difference Review Dialog is the task the merge overwrites, when the file is in another time zone or its baseline is declined.

import { expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { documentFromMspdi, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { blankTaskStyle, type Task } from '../../src/entity/document-model/schedule/schedule'
import displayWords from '../../docs/spec/_source/display-words.json'
import { HERE_TASK_GROUP, OPEN_CHOOSER, UTF8, closeImportReport, here, jsonBytes, keyOfRow, oneTaskGroupDocument, shellStage } from './cr-610-file-flow-stage'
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

// Spec: UC-014, FR-056, FR-022, FR-076, FR-031, MG-14, RS-148, U-62
it.each(['ja', 'en'] as const)('SCN-939 Given two plans a day apart, when a third date returns, then the %s report tells why the task was added and one undo takes it back @UC-014.OK', async (language) => {
  const [own, added, returned] = ['2027-01-15', '2027-01-16', '2027-01-17'].map((day) => designIn('+09:00', '2027-01-12T09:00:00', `${day}T18:00:00`))
  const built = await shellStage({ document: own!, language })
  const tasks = (): readonly Task[] => built.loop.document().scheduleData.tasks ?? []
  const linesTold = () => {
    const modal = built.last().openModal
    return modal && 'reportLines' in modal ? modal.reportLines.filter((line) => line.reason === 'RS-148') : []
  }
  await built.open(built.file('added.json', jsonBytes(added!)))
  await built.press(OPEN_CHOOSER(), 'IC-72')
  await built.press(REVIEW, 'IC-96')
  expect(linesTold()).toEqual([])
  await closeImportReport(built)
  const before = tasks()
  await built.open(built.file('returned.json', jsonBytes(returned!)))
  await built.press(OPEN_CHOOSER(), 'IC-72')
  const words = displayWords.reasons.find((row) => row.specTableRowId === 'RS-148')!
  expect(linesTold()).toMatchObject([{ count: null, text: words.text[language], nextStep: words.nextStep![language] }])
  expect(tasks()).toHaveLength(before.length + 1)
  expect(tasks().slice(0, before.length)).toEqual(before)
  await closeImportReport(built)
  await built.key(keyOfRow('SK-6'))
  expect(tasks()).toEqual(before)
})

// Spec: UC-014, FR-056, FR-022, FR-076, FR-031, MG-3, MG-14, RS-148
it('SCN-971 Given two plans alike in all but the days, when the MSPDI export returns with the added one moved, then the report tells the added task and one undo takes it back @UC-014.OK', async () => {
  const [own, added] = ['2027-01-15', '2027-01-19'].map((day) => designIn('+09:00', '2027-01-12T09:00:00', `${day}T18:00:00`))
  const built = await shellStage({ document: own! })
  const tasks = (): readonly Task[] => built.loop.document().scheduleData.tasks ?? []
  await built.open(built.file('added.json', jsonBytes(added!)))
  await built.press(OPEN_CHOOSER(), 'IC-72')
  await built.press(REVIEW, 'IC-96')
  await closeImportReport(built)
  const [before, held] = [tasks(), built.loop.document()]
  const delayed = before.map((task, at) => at === 0 ? task : { ...task, start: '2027-01-13T09:00:00', finish: '2027-01-20T18:00:00' })
  const file = { ...held, scheduleData: { ...held.scheduleData, tasks: delayed } } as Document
  await built.open(built.file('returned.xml', UTF8.encode(mspdiFromDocument(file, '2027-01-01T09:00:00').text)))
  await built.press(OPEN_CHOOSER(), 'IC-72')
  await built.press(REVIEW, 'IC-95')
  const modal = built.last().openModal
  expect(modal && 'reportLines' in modal ? modal.reportLines.filter((line) => line.reason === 'RS-148') : []).toHaveLength(1)
  expect(tasks().map((task) => task.finish)).toEqual(['2027-01-15T18:00:00', '2027-01-19T18:00:00', '2027-01-20T18:00:00'])
  await closeImportReport(built)
  await built.key(keyOfRow('SK-6'))
  expect(tasks()).toEqual(before)
})

// Spec: UC-014, FR-056, MG-3
it('Given a plan kept apart from its equal, when an agent changes its note while the review is open, then the answer adds nothing and keeps the note', async () => {
  const plan = designIn('+09:00', '2027-01-12T09:00:00', '2027-01-15T18:00:00')
  const built = await shellStage({ document: plan })
  const tasks = (): readonly Task[] => built.loop.document().scheduleData.tasks ?? []
  for (const answer of ['IC-96', 'IC-95'] as const) {
    await built.open(built.file('same.json', jsonBytes(plan)))
    await built.press(OPEN_CHOOSER(), 'IC-72')
    expect(built.last().openModal?.surface).toBe(REVIEW)
    if (answer === 'IC-95') {
      const api = installAgentApi({ ...built.loop.agentApiSeams(), writerName: 'tester', schemaVersion: plan.grsJsonVersion } as never)
      const commands = [{ type: 'editTask', taskUid: tasks()[1]!.uid, set: { notes: 'Changed by an agent' } }] as never
      expect(api.applyCommands({ expectedStamp: api.readStamp(), commands }).isAccepted).toBe(true)
    }
    await built.press(REVIEW, answer)
    await closeImportReport(built)
  }
  expect(tasks()).toHaveLength(2)
  expect(tasks()[1]?.notes).toBe('Changed by an agent')
})
