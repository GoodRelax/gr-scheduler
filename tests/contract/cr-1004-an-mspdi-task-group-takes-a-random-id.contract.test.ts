// File: cr-1004-an-mspdi-task-group-takes-a-random-id.contract.test: CR-1004 cut B: every task group GRS makes from an MSPDI takes a new random id, and the merge finds its task group by the representative task (IMPS-2450, MG-18, OP-23, SCN-1030, SCN-1031).
import { describe, expect, it } from 'vitest'

import { MSPDI_NAMESPACE } from '../../src/adapter/document-codec/mspdi-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import type { TaskGroup } from '../../src/entity/document-model/schedule/schedule'
import { UTF8, closeImportReport, here, jsonBytes, OPEN_CHOOSER, partName, replaceWith, shellStage, type ShellStage } from './cr-610-file-flow-stage'
import { benchWithOpenedPlan, reopen } from './cr-947-stage'

const RANDOM_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const DAY = '<WorkingTimes><WorkingTime><FromTime>08:00:00</FromTime><ToTime>17:00:00</ToTime></WorkingTime></WorkingTimes>'
const WEEK = [2, 3, 4, 5, 6].map((day) => `<WeekDay><DayType>${day}</DayType><DayWorking>1</DayWorking>${DAY}</WeekDay>`).join('')

interface Row { readonly uid: number; readonly name: string; readonly level: number }

const SHIBUYA: readonly Row[] = [
  { uid: 3, name: 'Shibuya opening', level: 1 }, { uid: 4, name: 'Design', level: 2 }, { uid: 5, name: 'Floor plan', level: 3 },
  { uid: 6, name: 'Build', level: 2 }, { uid: 7, name: 'Shelves', level: 3 }, { uid: 8, name: 'Hiring', level: 1 },
]
const YOKOHAMA: readonly Row[] = [{ uid: 3, name: 'Yokohama refit', level: 1 }, { uid: 4, name: 'Survey', level: 2 }]

/** @purity pure */
function mspdiBytes(rows: readonly Row[]): Uint8Array {
  const tasks = rows.map(({ uid, name, level }, index) =>
    `<Task><UID>${uid}</UID><ID>${index + 1}</ID><Name>${name}</Name><OutlineLevel>${level}</OutlineLevel>`
    + '<Start>2027-01-04T08:00:00</Start><Finish>2027-01-05T17:00:00</Finish></Task>').join('')
  return UTF8.encode(`<Project xmlns="${MSPDI_NAMESPACE}"><CalendarUID>1</CalendarUID><Calendars><Calendar><UID>1</UID><Name>Standard</Name>`
    + `<IsBaseCalendar>1</IsBaseCalendar><WeekDays>${WEEK}</WeekDays></Calendar></Calendars><Tasks>${tasks}</Tasks></Project>`)
}

/** @purity non-pure */
async function openedOn(built: ShellStage, name: string, rows: readonly Row[]): Promise<Document> {
  await replaceWith(built, built.file(name, mspdiBytes(rows)))
  return built.loop.document()
}

/** @purity non-pure */
async function merge(built: ShellStage, name: string, bytes: Uint8Array, answer: string): Promise<void> {
  await built.open(built.file(name, bytes))
  await built.press(OPEN_CHOOSER(), 'IC-72')
  await built.press(partName('U-61'), answer)
  await closeImportReport(built)
}

const groupsOf = (document: Document): readonly TaskGroup[] => document.scheduleData.taskGroups ?? []
const idOfUid = (document: Document, uid: number): string => groupsOf(document).find((one) => one.representativeTaskUid === uid)!.id

/** @purity pure */
function expectWholeTree(document: Document): void {
  const ids = groupsOf(document).map((one) => one.id)
  expect(new Set(ids).size).toBe(ids.length)
  for (const { parentTaskGroupId } of groupsOf(document)) if (parentTaskGroupId !== undefined) expect(ids).toContain(parentTaskGroupId)
  for (const task of document.scheduleData.tasks ?? []) expect(ids).toContain(task.grs.taskGroupId)
}

// Spec: IMPS-2450, FR-058
describe('SCN-1030: the task groups of two MSPDI files have different ids although the UIDs are the same', () => {
  it('gives every task group a random UUID of version 4, and points the parents and the tasks at the new ids', async () => {
    const built = await shellStage()
    const shibuya = await openedOn(built, 'shibuya.xml', SHIBUYA)
    const yokohama = await openedOn(built, 'yokohama.xml', YOKOHAMA)
    expect(groupsOf(shibuya).map((one) => one.name)).toEqual(['Shibuya opening', 'Design', 'Build', 'Hiring'])
    for (const document of [shibuya, yokohama]) {
      expectWholeTree(document)
      for (const { id } of groupsOf(document)) expect(id).toMatch(RANDOM_UUID)
    }
    expect(groupsOf(shibuya).find((one) => one.name === 'Design')!.parentTaskGroupId).toBe(idOfUid(shibuya, 3))
    expect(shibuya.scheduleData.tasks!.find((one) => one.name === 'Floor plan')!.grs.taskGroupId).toBe(idOfUid(shibuya, 4))
    expect(idOfUid(yokohama, 3)).not.toBe(idOfUid(shibuya, 3))
  })

  it('gives new ids to the same file opened again', async () => {
    const built = await shellStage()
    const first = groupsOf(await openedOn(built, 'shibuya.xml', SHIBUYA)).map((one) => one.id)
    const second = groupsOf(await openedOn(built, 'shibuya.xml', SHIBUYA)).map((one) => one.id)
    expect(second).toHaveLength(first.length)
    expect(second.filter((id) => first.includes(id))).toEqual([])
  })
})

// Spec: MG-18, IMPS-2450, FR-058
describe('SCN-1031: merging the same MSPDI again adds no task group', () => {
  it('keeps the four task groups and their ids', async () => {
    const built = await shellStage()
    const before = await openedOn(built, 'shibuya.xml', SHIBUYA)
    await merge(built, 'shibuya.xml', mspdiBytes(SHIBUYA), 'IC-95')
    const after = built.loop.document()
    expect(after.scheduleData.documentMergeCount).toBe(1)
    expect(groupsOf(after)).toEqual(groupsOf(before))
    expect(groupsOf(after)).toHaveLength(4)
    expectWholeTree(after)
  })

  it('adds the task groups of another project with the ids the import made, and merges it again without a new one', async () => {
    const built = await shellStage()
    await replaceWith(built, built.file('here.json', jsonBytes(here())))
    await merge(built, 'shibuya.xml', mspdiBytes(SHIBUYA.map((row) => ({ ...row, uid: row.uid + 20 }))), 'IC-95')
    const once = built.loop.document()
    expect(groupsOf(once)).toHaveLength(5)
    expectWholeTree(once)
    for (const { id } of groupsOf(once)) expect(id).toMatch(RANDOM_UUID)
    await merge(built, 'shibuya.xml', mspdiBytes(SHIBUYA.map((row) => ({ ...row, uid: row.uid + 20 }))), 'IC-95')
    expect(groupsOf(built.loop.document())).toEqual(groupsOf(once))
  })
})

// Spec: OP-23, OP-10, IMPS-2450
describe('OP-23: the place the person chose stays when GRS reads an MSPDI file again, although every task group takes a new id', () => {
  /** @purity non-pure */
  async function placeAfterReadingAgain(rows: readonly Row[]) {
    const bench = await benchWithOpenedPlan(mspdiBytes(SHIBUYA), 'plan.xml')
    const held = () => bench.built.loop.document()
    const design = held().scheduleData.taskGroups?.find((group) => group.representativeTaskUid === 4)
    const seen = { type: 'fixed', leftEdgeDay: '2027-01-10', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: design?.id, topEdgeTaskGroupOffsetPercent: 0 }
    const commands = [{ type: 'editDocumentSettings', set: { dayWidthPx: 31, scrollPosition: seen } }]
    expect(bench.api.applyCommands({ expectedStamp: bench.api.readStamp(), commands } as never)).toMatchObject({ isAccepted: true })
    await bench.built.repaint()
    bench.plan.set(mspdiBytes(rows))
    expect(await reopen(bench)).toMatchObject({ isAccepted: true })
    return { seen, document: held() }
  }

  it('keeps the top edge on the task group of the same task, after a row came in above', async () => {
    const { seen, document } = await placeAfterReadingAgain([{ uid: 20, name: 'Permit', level: 1 }, ...SHIBUYA])
    const design = document.scheduleData.taskGroups?.find((group) => group.representativeTaskUid === 4)
    expect(design?.id).toMatch(RANDOM_UUID)
    expect(design?.id).not.toBe(seen.topEdgeTaskGroupId)
    expect(document.documentSettings?.scrollPosition).toEqual({ ...seen, topEdgeTaskGroupId: design?.id })
    expect(document.documentSettings?.dayWidthPx).toBe(31)
  })

  it('goes back to the fitted place when the file no longer holds the task', async () => {
    const { document } = await placeAfterReadingAgain(SHIBUYA.filter(({ uid }) => uid === 8))
    expect(document.documentSettings?.scrollPosition?.type ?? 'automatic').toBe('automatic')
  })
})
