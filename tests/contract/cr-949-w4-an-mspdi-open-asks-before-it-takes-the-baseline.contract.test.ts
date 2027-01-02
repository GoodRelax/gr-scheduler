// File: cr-949-w4-an-mspdi-open-asks-before-it-takes-the-baseline.contract.test: CR-949 W4 -- the MSPDI limitations dialogs (U-72, U-73) and the baseline questions of an MSPDI open (QN-22, QN-23, RS-122).

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import type { ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import {
  EXPORT_LIMITATIONS,
  IMPORT_LIMITATIONS,
  OPEN_CHOOSER,
  UTF8,
  closeImportReport,
  here,
  shellStage,
  type ShellStage,
} from './cr-610-file-flow-stage'
import { mspdiTask, mspdiText } from '../unit/cr-646-stage'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'

const PLANNED_START = '2027-01-11T08:00:00'
const PLANNED_FINISH = '2027-01-15T17:00:00'
// Why: a merge may ask its mapping question before QN-22 (MG-4).
const QUESTION_ROUNDS = 3
const BASELINE_ZERO = '<Baseline><Number>0</Number><Start>2027-01-04T08:00:00</Start><Finish>2027-01-08T17:00:00</Finish></Baseline>'

// Spec: MR-16
/** @purity pure */
function mspdiBytes(hasBaselineZero: boolean, uid = 7): Uint8Array {
  const tasks = mspdiTask(uid, PLANNED_START, PLANNED_FINISH, hasBaselineZero ? BASELINE_ZERO : '')
  return UTF8.encode(mspdiText({ tasks }))
}

/** @purity pure */
function baselineCount(document: Document): number {
  return document.scheduleData.baselineTasks?.length ?? 0
}

/** @purity pure */
function raisedReasons(view: ScreenView): readonly string[] {
  return view.notifications.flatMap((one) => one.raisedNotifications.map((raised) => raised.reason))
}

/** @purity non-pure */
async function openedToChooser(built: ShellStage, hasBaselineZero: boolean, uid = 7): Promise<void> {
  await built.open(built.file('theirs.xml', mspdiBytes(hasBaselineZero, uid)))
  expect(built.last().openModal?.surface, 'precondition: U-72 OK did not lead to U-56').toBe(OPEN_CHOOSER())
}

// Spec: OP-24, IMPS-1033, U-72
describe('OP-24 -- an MSPDI open shows U-72 before U-56', () => {
  it('SK-10 on an MSPDI file raises U-72 first', async () => {
    const built = await shellStage({ document: here() })
    await built.open(built.file('theirs.xml', mspdiBytes(false)), { isLimitationsLeftOpen: true })
    expect(built.last().openModal?.surface).toBe(IMPORT_LIMITATIONS())
  })

  it('OK on U-72 goes on to U-56', async () => {
    const built = await shellStage({ document: here() })
    await built.open(built.file('theirs.xml', mspdiBytes(false)), { isLimitationsLeftOpen: true })
    await built.press(IMPORT_LIMITATIONS(), null, { confirmationAnswer: 'proceed' })
    expect(built.last().openModal?.surface).toBe(OPEN_CHOOSER())
  })

  it('Cancel on U-72 closes the open and leaves the document as it was', async () => {
    const built = await shellStage({ document: here() })
    await built.open(built.file('theirs.xml', mspdiBytes(false)), { isLimitationsLeftOpen: true })
    await built.press(IMPORT_LIMITATIONS(), null, { confirmationAnswer: 'cancel' })
    expect(built.last().openModal).toBeNull()
    expect(built.loop.document().scheduleData.project?.title).toBe('Here')
    expect(built.loop.hasUnsavedEdits()).toBe(false)
  })

  it('a GRS JSON open raises no U-72', async () => {
    const built = await shellStage({ document: here() })
    await built.open(built.file('theirs.json', UTF8.encode(JSON.stringify(grsJsonFileOf(here())))), { isLimitationsLeftOpen: true })
    expect(built.last().openModal?.surface).toBe(OPEN_CHOOSER())
  })
})

// Spec: OP-24, IMPS-1033, U-73
describe('OP-24 -- an MSPDI export shows U-73 before it writes', () => {
  it('OK on U-73 writes the .xml', async () => {
    const built = await shellStage({ document: here() })
    await built.exportAs('IO-1', built.file('out.xml', new Uint8Array(0)), { isLimitationsLeftOpen: true })
    expect(built.last().openModal?.surface).toBe(EXPORT_LIMITATIONS())
    expect(built.written).toEqual([])
    await built.press(EXPORT_LIMITATIONS(), null, { confirmationAnswer: 'proceed' })
    expect(built.written).toEqual(['out.xml'])
  })

  it('Cancel on U-73 writes nothing', async () => {
    const built = await shellStage({ document: here() })
    await built.exportAs('IO-1', built.file('out.xml', new Uint8Array(0)), { isLimitationsLeftOpen: true })
    await built.press(EXPORT_LIMITATIONS(), null, { confirmationAnswer: 'cancel' })
    expect(built.last().openModal).toBeNull()
    expect(built.written).toEqual([])
  })

  // Spec: OP-24, T-290
  // Why: SWS-8 found the flow left waiting after a Cancel or a close, so the next open raised nothing.
  it('after Cancel or a close of U-73, the next open raises U-56', async () => {
    for (const close of [{ confirmationAnswer: 'cancel' }, null] as const) {
      const built = await shellStage({ document: here() })
      await built.exportAs('IO-1', built.file('out.xml', new Uint8Array(0)), { isLimitationsLeftOpen: true })
      if (close === null) await built.press(EXPORT_LIMITATIONS(), 'IC-52')
      else await built.press(EXPORT_LIMITATIONS(), null, close)
      expect(built.last().openModal, JSON.stringify(close)).toBeNull()
      await built.open(built.file('theirs.json', UTF8.encode(JSON.stringify(grsJsonFileOf(here())))))
      expect(built.last().openModal?.surface, JSON.stringify(close)).toBe(OPEN_CHOOSER())
    }
  })

  // Spec: OP-24, T-290
  it('after Cancel on U-72, the next open raises U-72 again', async () => {
    const built = await shellStage({ document: here() })
    await built.open(built.file('theirs.xml', mspdiBytes(false)), { isLimitationsLeftOpen: true })
    await built.press(IMPORT_LIMITATIONS(), null, { confirmationAnswer: 'cancel' })
    expect(built.last().openModal).toBeNull()
    await built.open(built.file('theirs.xml', mspdiBytes(false)), { isLimitationsLeftOpen: true })
    expect(built.last().openModal?.surface).toBe(IMPORT_LIMITATIONS())
  })
})

// Spec: OP-4, QN-22, MR-16
describe('QN-22 -- a replace of an MSPDI with Baseline 0 asks whether to take the baseline', () => {
  it('IC-71 asks QN-22, and Yes keeps the baseline', async () => {
    const built = await shellStage({ document: here() })
    await openedToChooser(built, true)
    await built.press(OPEN_CHOOSER(), 'IC-71')
    expect(built.last().confirmation?.question).toBe('QN-22')
    await built.answer('proceed')
    if (built.last().confirmation?.question === 'QN-5') await built.answer('proceed')
    await closeImportReport(built)
    expect(baselineCount(built.loop.document())).toBe(1)
  })

  it('No drops the baseline and the replace still lands', async () => {
    const built = await shellStage({ document: here() })
    await openedToChooser(built, true)
    await built.press(OPEN_CHOOSER(), 'IC-71')
    await built.answer('cancel')
    if (built.last().confirmation?.question === 'QN-5') await built.answer('proceed')
    await closeImportReport(built)
    expect(baselineCount(built.loop.document())).toBe(0)
    expect(built.loop.document().scheduleData.tasks?.map((task) => task.uid)).toEqual([7])
  })

  it('IC-72 asks QN-22 too, and Yes merges the tasks with the baseline of the merged task', async () => {
    const built = await shellStage({ document: here() })
    await openedToChooser(built, true)
    await built.press(OPEN_CHOOSER(), 'IC-72')
    for (let round = 0; round < QUESTION_ROUNDS && built.last().confirmation?.question !== 'QN-22'; round += 1) await built.answer('proceed')
    expect(built.last().confirmation?.question).toBe('QN-22')
    await built.answer('proceed')
    await closeImportReport(built)
    expect(built.loop.document().scheduleData.baselineTasks?.map((row) => row.uid)).toEqual([7])
  })

  it('IC-72 asks QN-22 too, and No merges the tasks without the baseline', async () => {
    const built = await shellStage({ document: here() })
    await openedToChooser(built, true)
    await built.press(OPEN_CHOOSER(), 'IC-72')
    for (let round = 0; round < QUESTION_ROUNDS && built.last().confirmation?.question !== 'QN-22'; round += 1) await built.answer('proceed')
    expect(built.last().confirmation?.question).toBe('QN-22')
    await built.answer('cancel')
    await closeImportReport(built)
    expect(baselineCount(built.loop.document())).toBe(0)
    expect(built.loop.document().scheduleData.tasks?.map((task) => task.uid)).toContain(CURRENT_TASK_UID)
  })

  it('an MSPDI without Baseline 0 asks no QN-22', async () => {
    const built = await shellStage({ document: here() })
    await openedToChooser(built, false)
    await built.press(OPEN_CHOOSER(), 'IC-71')
    expect(built.last().confirmation?.question ?? null).not.toBe('QN-22')
  })
})

// Why: an overlay matches a baseline task to a current Task by uid, and here() holds Task 1.
const CURRENT_TASK_UID = 1

// Spec: OP-9, RS-122, QN-23
describe('RS-122 / QN-23 -- an overlay of an MSPDI takes only its Baseline 0', () => {
  it('an MSPDI without Baseline 0 is refused with RS-122 and the document stays', async () => {
    const built = await shellStage({ document: here() })
    await openedToChooser(built, false)
    await built.press(OPEN_CHOOSER(), 'IC-73')
    expect(raisedReasons(built.last())).toContain('RS-122')
    expect(baselineCount(built.loop.document())).toBe(0)
    expect(built.loop.hasUnsavedEdits()).toBe(false)
  })

  it('an MSPDI with Baseline 0 lays it over the current plan', async () => {
    const built = await shellStage({ document: here() })
    await openedToChooser(built, true, CURRENT_TASK_UID)
    await built.press(OPEN_CHOOSER(), 'IC-73')
    if (built.last().confirmation !== null) await built.answer('proceed')
    await closeImportReport(built)
    expect(built.loop.document().scheduleData.project?.title).toBe('Here')
    expect(built.loop.document().scheduleData.tasks?.map((task) => task.uid)).toEqual([1])
    expect(built.loop.document().scheduleData.baselineTasks?.map((task) => task.start)).toEqual(['2027-01-04T08:00:00'])
  })

  it('a current document with a baseline asks QN-23, and No leaves the document as it was', async () => {
    const built = await shellStage({ document: here() })
    await openedToChooser(built, true, CURRENT_TASK_UID)
    await built.press(OPEN_CHOOSER(), 'IC-73')
    if (built.last().confirmation !== null) await built.answer('proceed')
    await closeImportReport(built)
    const laid = built.loop.document()
    await openedToChooser(built, true, CURRENT_TASK_UID)
    await built.press(OPEN_CHOOSER(), 'IC-73')
    expect(built.last().confirmation?.question).toBe('QN-23')
    await built.answer('cancel')
    expect(built.loop.document()).toBe(laid)
  })
})

// Spec: MR-15, MR-18, RS-121, U-62
// Why: the line takes the form of the RS-121 line of the dictionary (BGQA143 Q1).
describe('RS-121 -- a predecessor link to a Task the file does not hold is skipped and listed on U-62', () => {
  it('the replace lands with the Task, and U-62 lists the link by the successor name and the predecessor UID', async () => {
    const built = await shellStage({ document: here() })
    const link = '<PredecessorLink><PredecessorUID>99</PredecessorUID><Type>1</Type></PredecessorLink>'
    await built.open(built.file('theirs.xml', UTF8.encode(mspdiText({ tasks: mspdiTask(7, PLANNED_START, PLANNED_FINISH, link) }))))
    await built.press(OPEN_CHOOSER(), 'IC-71')
    if (built.last().confirmation?.question === 'QN-5') await built.answer('proceed')
    expect(built.last().confirmation?.question, 'IMPS-2320: QN-30 asks before the link is left out').toBe('QN-30')
    await built.answer('proceed')
    const modal = built.last().openModal as { readonly reportLines?: readonly { readonly reason: string; readonly names: readonly (string | null)[] }[] } | null
    expect(modal?.reportLines?.find((line) => line.reason === 'RS-121')?.names).toEqual(['M7（先行の UID 99）'])
    expect(built.loop.document().scheduleData.tasks?.map((task) => task.uid)).toEqual([7])
    expect(built.loop.document().scheduleData.tasks?.[0]?.predecessorLinks ?? []).toEqual([])
  })

  // Spec: MR-18, OP-9, IMPS-2320, RS-121
  // Why: an overlay reads no predecessor and asks no QN-30, so RS-121 and RS-142 list nothing for it.
  it('an overlay that lands asks no QN-30 and lists no skipped link on U-62', async () => {
    const built = await shellStage({ document: here() })
    const link = '<PredecessorLink><PredecessorUID>99</PredecessorUID><Type>1</Type></PredecessorLink>'
    const tasks = mspdiTask(CURRENT_TASK_UID, PLANNED_START, PLANNED_FINISH, BASELINE_ZERO + link)
    await built.open(built.file('theirs.xml', UTF8.encode(mspdiText({ tasks }))))
    await built.press(OPEN_CHOOSER(), 'IC-73')
    expect(built.last().confirmation?.question).not.toBe('QN-30')
    if (built.last().confirmation !== null) await built.answer('proceed')
    const modal = built.last().openModal as { readonly reportLines?: readonly { readonly reason: string; readonly names: readonly (string | null)[] }[] } | null
    expect(built.loop.document().scheduleData.baselineTasks?.length, 'premise: the overlay landed').toBe(1)
    expect(modal?.reportLines?.find((line) => line.reason === 'RS-121')).toBeUndefined()
    expect(modal?.reportLines?.find((line) => line.reason === 'RS-142')).toBeUndefined()
  })
})
