// File: cr-945-the-change-log-entry-and-the-plan-copy-commands.contract.test: CR-945: SCN-207 to SCN-215, createChangeLogEntry and copyPlanToBaselineTasks sent through the Agent API of a page.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import type { BaselineTask, Task } from '../../src/entity/document-model/schedule/schedule'
import { editDocument } from '../../src/use-case/edit-document/edit-document'
import { documentOf, readJson } from './codex-uat-stage'
import { exportStage, restoreAnimationFrames } from './w3-t3-frame-stage'

const BEFORE = '2026-12-28T00:00:00Z'
const NOW = '2026-12-29T01:00:00Z'
const WRITER = 'plan-assistant'
const BASIC = 1
const DETAIL = 2
const LIMITS = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }

type Loose = Record<string, unknown>

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(NOW) })
})

afterEach(() => {
  vi.useRealTimers()
  restoreAnimationFrames()
})

const PLAN = { start: '2027-01-04T08:00:00', finish: '2027-01-08T17:00:00' }
const MOVED = { start: '2027-01-06T08:00:00', finish: '2027-01-10T17:00:00' }
const TEST_PLAN = { start: '2027-01-11T08:00:00', finish: '2027-01-12T17:00:00' }

const rowOf = (uid: number, name: string, plan: typeof PLAN): BaselineTask => ({ uid, name, ...plan, milestone: false })

function twoTasks(plan: typeof PLAN, baselineTasks?: readonly BaselineTask[]): Document {
  const base = documentOf('CR-945', { uid: BASIC, ...plan })
  const first = base.scheduleData.tasks?.[0] as Task
  return readJson(jsonFromDocument({
    ...base,
    documentStamp: { scheduleDataUpdatedAt: BEFORE, documentUpdatedAt: BEFORE, lastEditedBy: { type: 'user' } },
    scheduleData: {
      ...base.scheduleData,
      tasks: [{ ...first, name: 'Basic design' }, { ...first, uid: DETAIL, name: 'Detail design', siblingIndex: 1 }],
      ...(baselineTasks === undefined ? {} : { baselineTasks }),
    },
  }))
}

const integrationTest = (): Document => documentOf('CR-945', { uid: BASIC, ...TEST_PLAN })

const withOneEntry = (document: Document): Document => ({
  ...document,
  changeLogEntries: [{ changedAt: BEFORE, changeDescription: 'Held entry' }],
})

async function pageOf(document: Document) {
  const stage = exportStage(document)
  const api = installAgentApi({ ...stage.loop.agentApiSeams(), writerName: WRITER, schemaVersion: BEFORE } as never)
  await stage.pointAt(3, 3)
  return {
    api,
    document: () => stage.loop.document(),
    baseline: () => stage.loop.document().scheduleData.baselineTasks,
    send: async (...commands: readonly Loose[]): Promise<Loose> => {
      const outcome = api.applyCommands({ expectedStamp: api.readStamp(), commands } as never) as Loose
      await stage.pointAt(3, 3)
      return outcome
    },
  }
}

const refusalsOf = (outcome: Loose) =>
  ((outcome['refusal'] as Loose)['commandRefusals'] as readonly Loose[]).map((one) => [one['commandType'], one['reason']])

describe('createChangeLogEntry adds one entry at the end of the Change Log (FR-384)', () => {
  it('SCN-207 Given one entry, When the AI sends an entry, Then GRS fills in the time and the editor', async () => {
    const page = await pageOf(withOneEntry(twoTasks(PLAN)))
    const changeDescription = 'Moved the integration test by 3 days'
    const reason = 'The equipment arrives late'
    const outcome = await page.send({ type: 'createChangeLogEntry', changeDescription, reason })
    expect(outcome['isAccepted']).toBe(true)
    const { changeLogEntries, documentStamp } = page.document()
    expect(changeLogEntries).toHaveLength(2)
    expect(changeLogEntries?.[0]).toEqual({ changedAt: BEFORE, changeDescription: 'Held entry' })
    expect(changeLogEntries?.[1]).toEqual({
      changedAt: documentStamp?.documentUpdatedAt,
      changedBy: { editorType: 'agent', name: WRITER },
      changeDescription,
      reason,
    })
    expect(Date.parse(documentStamp?.documentUpdatedAt ?? '')).toBe(Date.parse(NOW))
    expect(documentStamp?.lastEditedBy).toEqual({ type: 'agent', name: WRITER })
    expect(documentStamp?.scheduleDataUpdatedAt).toBe(BEFORE)
  })

  it('SCN-208 Given an edit and an entry in one batch, When one undo runs, Then both go back', async () => {
    const page = await pageOf(integrationTest())
    const finish = '2027-01-15T17:00:00'
    await page.send({ type: 'editTask', taskUid: BASIC, set: { finish } }, { type: 'createChangeLogEntry', changeDescription: 'Three more days' })
    expect(page.document().scheduleData.tasks?.[0]?.finish).toBe(finish)
    expect(page.document().changeLogEntries).toHaveLength(1)
    expect(page.api.undoEdit(page.api.readStamp()).isAccepted).toBe(true)
    expect(page.document().scheduleData.tasks?.[0]?.finish).toBe(TEST_PLAN.finish)
    expect(page.document()).not.toHaveProperty('changeLogEntries')
  })

  // Spec: UN-22
  it('Given an entry alone, When one undo runs, Then the held entry is the only one', async () => {
    const page = await pageOf(withOneEntry(twoTasks(PLAN)))
    await page.send({ type: 'createChangeLogEntry', changeDescription: 'a' })
    expect(page.document().changeLogEntries).toHaveLength(2)
    expect(page.api.undoEdit(page.api.readStamp()).isAccepted).toBe(true)
    expect(page.document().changeLogEntries).toEqual([{ changedAt: BEFORE, changeDescription: 'Held entry' }])
  })

  // Spec: IMPS-2125, AT-132, AT-228, AT-229, AT-230
  it.each([
    ['SCN-213 an empty changeDescription', { changeDescription: '' }],
    ['a changeDescription past its length', { changeDescription: 'a'.repeat(65536) }],
    ['an affectedArea past its length', { changeDescription: 'a', affectedArea: 'a'.repeat(513) }],
    ['an empty reason', { changeDescription: 'a', reason: '' }],
    ['a remarks past its length', { changeDescription: 'a', remarks: 'a'.repeat(65536) }],
  ])('%s is refused and the Change Log stays', async (_name, values) => {
    const page = await pageOf(withOneEntry(twoTasks(PLAN)))
    const before = JSON.stringify(page.document())
    const outcome = await page.send({ type: 'createChangeLogEntry', ...values })
    expect(outcome['isAccepted']).toBe(false)
    expect(refusalsOf(outcome)).toEqual([['createChangeLogEntry', 'malformedRequest']])
    expect(JSON.stringify(page.document())).toBe(before)
  })

  // Why: GRS JSON counts code points, so 512 characters outside the BMP are 1024 UTF-16 units and still fit.
  it('takes every value at its longest, and the document reads back', async () => {
    const page = await pageOf(twoTasks(PLAN))
    const values = { changeDescription: 'a'.repeat(65535), affectedArea: '\u{1F600}'.repeat(512), reason: 'r', remarks: 'm' }
    expect((await page.send({ type: 'createChangeLogEntry', ...values }))['isAccepted']).toBe(true)
    expect(readJson(jsonFromDocument(page.document())).changeLogEntries?.[0]).toMatchObject(values)
  })

  // Spec: IMPS-2126, IMPS-2127
  it('is refused when the caller of editDocument hands no time and editor', () => {
    const result = editDocument(twoTasks(PLAN), { type: 'createChangeLogEntry', changeDescription: 'a' }, LIMITS, 'Row')
    expect(result.ok).toBe(false)
  })
})

describe('copyPlanToBaselineTasks copies the current plan into baselineTasks (FR-385)', () => {
  const earlier = [rowOf(BASIC, 'Basic design', PLAN), rowOf(DETAIL, 'Detail design', PLAN)]

  it('SCN-209 Given a row of a task that is gone, When no taskUids is sent, Then every task replaces all rows', async () => {
    const page = await pageOf(twoTasks(PLAN, [rowOf(77, 'Gone', MOVED)]))
    const shown = page.document().documentSettings?.scheduleCanvasElements?.isBaselineOutlineVisible
    const tasks = page.document().scheduleData.tasks
    expect((await page.send({ type: 'copyPlanToBaselineTasks' }))['isAccepted']).toBe(true)
    expect(page.baseline()).toEqual(earlier)
    expect(page.document().documentSettings?.scheduleCanvasElements?.isBaselineOutlineVisible).toBe(shown)
    expect(page.document().scheduleData.tasks).toEqual(tasks)
  })

  it('SCN-210 Given taskUids names one task, twice, Then only its row is written, once', async () => {
    const page = await pageOf(twoTasks(MOVED, earlier))
    await page.send({ type: 'copyPlanToBaselineTasks', taskUids: [DETAIL, DETAIL] })
    expect(page.baseline()).toEqual([rowOf(BASIC, 'Basic design', PLAN), rowOf(DETAIL, 'Detail design', MOVED)])
  })

  // Spec: IMPS-2129
  it('writes the rows in uid order when the named task comes before the held row', async () => {
    const page = await pageOf(twoTasks(PLAN, [rowOf(DETAIL, 'Detail design', PLAN)]))
    await page.send({ type: 'copyPlanToBaselineTasks', taskUids: [BASIC] })
    expect(page.baseline()?.map((row) => row.uid)).toEqual([BASIC, DETAIL])
  })

  it.each([
    ['SCN-211 a uid that names no task', [BASIC, 999], 'notFound'],
    ['SCN-215 an empty taskUids', [], 'malformedRequest'],
  ])('%s is refused and baselineTasks stays', async (_name, taskUids, reason) => {
    const page = await pageOf(twoTasks(MOVED, earlier))
    const outcome = await page.send({ type: 'copyPlanToBaselineTasks', taskUids })
    expect(outcome['isAccepted']).toBe(false)
    expect(refusalsOf(outcome)).toEqual([['copyPlanToBaselineTasks', reason]])
    expect(page.baseline()).toEqual(earlier)
  })

  it('SCN-212 Given the copy stands before the edit, Then the plan from before the edit stays', async () => {
    const page = await pageOf(integrationTest())
    const finish = '2027-01-15T17:00:00'
    await page.send({ type: 'copyPlanToBaselineTasks' }, { type: 'editTask', taskUid: BASIC, set: { finish } })
    expect(page.baseline()?.[0]?.finish).toBe(TEST_PLAN.finish)
    expect(page.document().scheduleData.tasks?.[0]?.finish).toBe(finish)
  })

  // Spec: IMPS-2134
  it('Given the copy stands after the edit, Then the plan after the edit is copied', async () => {
    const page = await pageOf(integrationTest())
    const finish = '2027-01-15T17:00:00'
    await page.send({ type: 'editTask', taskUid: BASIC, set: { finish } }, { type: 'copyPlanToBaselineTasks' })
    expect(page.baseline()?.[0]?.finish).toBe(finish)
  })

  // Spec: UN-23
  it('Given a copy alone, When one undo runs, Then the held baseline comes back', async () => {
    const page = await pageOf(twoTasks(MOVED, earlier))
    await page.send({ type: 'copyPlanToBaselineTasks' })
    expect(page.baseline()?.[0]?.finish).toBe(MOVED.finish)
    expect(page.api.undoEdit(page.api.readStamp()).isAccepted).toBe(true)
    expect(page.baseline()).toEqual(earlier)
  })

  it('SCN-214 Given a shift after the copy, Then the baseline moves with the plan', async () => {
    const page = await pageOf(integrationTest())
    await page.send({ type: 'copyPlanToBaselineTasks' }, { type: 'shiftScheduleByElapsedMinutes', elapsedMinutes: 1440 })
    expect(page.document().scheduleData.tasks?.[0]?.finish).toBe('2027-01-13T17:00:00')
    expect(page.baseline()?.[0]?.finish).toBe('2027-01-13T17:00:00')
  })

  // Spec: IMPS-2130
  it('takes the baselineTasks key away when the document holds no task', () => {
    const base = twoTasks(PLAN, earlier)
    const { tasks: _tasks, ...scheduleData } = base.scheduleData
    const result = editDocument({ ...base, scheduleData }, { type: 'copyPlanToBaselineTasks' }, LIMITS, 'Row')
    expect(result.ok && !('baselineTasks' in result.document.scheduleData)).toBe(true)
  })

  // Spec: IMPS-1999
  it('hands back the very document when the copy changes nothing', () => {
    const base = twoTasks(PLAN, earlier)
    const result = editDocument(base, { type: 'copyPlanToBaselineTasks' }, LIMITS, 'Row')
    expect(result.ok && result.document === base).toBe(true)
  })

  // Spec: IMPS-2135, IV-14
  it.each([
    ['an unreadable date', 'someday'],
    ['a day the calendar does not hold', '2027-02-30T08:00:00'],
    ['a date before the accepted days', '1800-12-09T08:00:00'],
    ['a date after the accepted days', '2300-01-01T08:00:00'],
  ])('is refused when the copy brings %s into baselineTasks', async (_name, start) => {
    const base = twoTasks(PLAN)
    const tasks = (base.scheduleData.tasks ?? []).map((task) => (task.uid === DETAIL ? { ...task, start } : task))
    const page = await pageOf({ ...base, scheduleData: { ...base.scheduleData, tasks } })
    const before = JSON.stringify(page.document())
    const outcome = await page.send({ type: 'copyPlanToBaselineTasks' })
    expect(outcome['isAccepted']).toBe(false)
    expect(refusalsOf(outcome)).toEqual([['copyPlanToBaselineTasks', 'unusableDate']])
    expect(JSON.stringify(page.document())).toBe(before)
    expect((await page.send({ type: 'copyPlanToBaselineTasks', taskUids: [BASIC] }))['isAccepted']).toBe(true)
  })
})
