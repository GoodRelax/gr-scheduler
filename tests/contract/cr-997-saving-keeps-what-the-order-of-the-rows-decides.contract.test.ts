// File: cr-997-saving-keeps-what-the-order-of-the-rows-decides.contract.test: CR-997: a saved file keeps the order of calendars, resources and baselineTasks, so what the order decides stays the same (SCN-940 to SCN-944).

import { expect, it } from 'vitest'

import { jsonFromDocument, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import { resourceListTableRows } from '../../src/adapter/screen-renderer/resource-list'
import type { Document } from '../../src/entity/document-model/document/document'
import {
  workingCalendarOf, type BaselineTask, type Calendar, type Resource, type ScheduleData,
} from '../../src/entity/document-model/schedule/schedule'
import { grabSizesOf, itemAtPointer } from '../../src/entity/layout-engine/item-hit-area/item-hit-area'
import { editDocument } from '../../src/use-case/edit-document/edit-document'
import { importDocument } from '../../src/use-case/import-document/import-document'
import { documentDifferencesOf } from '../../tools/gr-scheduler-cli/document-differences'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'
import { LIMITS } from './cr-777-stage'
import { drawnOf } from './cr-909-name-overlap-stage'
import { checkOpen, readJson, readMspdi, SAVED_AT, taskOf, withTask } from './codex-uat-codec-stage'

const STANDARD: Calendar = { uid: 20, name: 'Standard', isBaseCalendar: true, weekDays: weekDaysOf([2, 3, 4, 5, 6]) }
const EVERY_DAY: Calendar = { uid: 10, name: 'Every day', isBaseCalendar: true, weekDays: weekDaysOf([1, 2, 3, 4, 5, 6, 7]) }
const RIN: Resource = { uid: 20, name: 'Rin', type: 1 }
const KAI: Resource = { uid: 10, name: 'Kai', type: 1 }
const TEST = 3
const DESIGN = 2
const THREE_LISTS = ['calendars', 'resources', 'baselineTasks'] as const

/** @purity pure */
function weekDaysOf(workingDayTypes: readonly number[]): NonNullable<Calendar['weekDays']> {
  return ([1, 2, 3, 4, 5, 6, 7] as const).map((dayType) => ({ dayType, dayWorking: workingDayTypes.includes(dayType) }))
}

/** @purity pure */
function baselineOf(uid: number, name: string): BaselineTask {
  return { uid, name, milestone: false, start: '2026-12-25T08:00:00', finish: '2026-12-27T17:00:00' }
}

/** @purity pure */
function documentHolding(lists: Partial<ScheduleData>): Document {
  const document = withTask({ name: 'Design', start: '2026-04-10T08:00:00', finish: '2026-04-14T17:00:00' })
  const { calendarUid: _named, ...project } = document.scheduleData.project ?? {}
  return readJson(JSON.stringify(grsJsonFileOf({
    ...document, scheduleData: { ...document.scheduleData, highestIssuedUid: 20, project, calendars: [STANDARD, EVERY_DAY], ...lists },
  })))
}

/** @purity pure */
function baselineDocument(): Document {
  const document = documentHolding({ baselineTasks: [baselineOf(TEST, 'Test'), baselineOf(DESIGN, 'Design')] })
  const first = taskOf(document)
  const settings = document.documentSettings!
  return {
    ...document,
    documentSettings: { ...settings, scheduleCanvasElements: { ...settings.scheduleCanvasElements, isBaselineOutlineVisible: true } },
    scheduleData: {
      ...document.scheduleData,
      tasks: [
        { ...first, uid: DESIGN, name: 'Design', start: '2026-12-01T08:00:00', finish: '2026-12-02T17:00:00' },
        { ...first, uid: TEST, name: 'Test', siblingIndex: 1, start: '2027-02-01T08:00:00', finish: '2027-02-02T17:00:00' },
      ],
    },
  }
}

/** @purity pure */
function reopened(document: Document): Document {
  const text = jsonFromDocument(document)
  const opened = readJson(text)
  const check = checkOpen(opened, text)
  if (!check.ok) throw new Error(JSON.stringify(check))
  return opened
}

/** @purity pure */
function mergedMspdi(current: Document, incoming: Document): Document {
  const result = importDocument({
    current, incoming, format: 'mspdi', choice: 'merge', isValidationPassed: true,
    isAnotherOpenInProgress: false, isUnsavedEditsDiscardConfirmed: true, defaultSettings: {},
    importSessionId: 'cccccccc-0000-4000-8000-000000000997', merge: { mapping: { kind: 'allDifferent' } },
  })
  if (!result.ok) throw new Error(JSON.stringify(result.refusal))
  return result.document
}

/** @purity pure */
function uidsOf({ scheduleData }: Document, list: (typeof THREE_LISTS)[number]): readonly number[] {
  return (scheduleData[list] ?? []).map((row) => row.uid)
}

/** @purity pure */
function shiftedFinishOf(document: Document): string | undefined {
  const result = editDocument(document, { type: 'shiftScheduleToStartDay', newStartDay: '2026-04-15' }, LIMITS, 'Row')
  if (!result.ok) throw new Error(JSON.stringify(result.refusals))
  return taskOf(result.document).finish
}

/** @purity pure */
function resourceRowsOf({ scheduleData, documentSettings }: Document): readonly string[] {
  return resourceListTableRows(scheduleData, documentSettings!, [], { word: '', isAsShown: true, language: 'en' }).map((row) => String(row.key))
}

/** @purity pure */
function writtenUidsOf(document: Document, element: 'Calendar' | 'Resource'): readonly number[] {
  const { text } = mspdiFromDocument(document, SAVED_AT)
  return Array.from(text.matchAll(new RegExp(`<${element}>\\s*<UID>(\\d+)</UID>`, 'g')), (match) => Number(match[1]))
}

/** @purity pure */
function withoutCalendarUid(text: string): string {
  return text.replace(/^\s*<CalendarUID>\d+<\/CalendarUID>\n?/m, '')
}

// Spec: FR-024, FR-054, IMPS-762
it('SCN-940 UC-011: the saved file opens with the same project calendar, and the shifted schedule ends on the same day @UC-011.OK', () => {
  const document = documentHolding({})
  expect(workingCalendarOf(document.scheduleData).calendar.name).toBe('Standard')
  expect(shiftedFinishOf(document)).toBe('2026-04-17T17:00:00')
  const opened = reopened(document)
  expect.soft(opened.scheduleData.project?.calendarUid).toBeUndefined()
  expect.soft(workingCalendarOf(opened.scheduleData).calendar.name).toBe('Standard')
  expect(shiftedFinishOf(opened)).toBe('2026-04-17T17:00:00')
})

// Spec: FR-024, FR-099, RO-4
it('SCN-941 UC-011: the resource list keeps its default order after reopening @UC-011.OK', () => {
  const document = documentHolding({ resources: [RIN, KAI] })
  const shown = resourceRowsOf(document)
  expect(shown.slice(0, 2)).toEqual(['20', '10'])
  expect(shown).toHaveLength(3)
  expect(resourceRowsOf(reopened(document))).toEqual(shown)
})

// Spec: FR-024, FR-057, RO-4, CD-7
it('SCN-942 UC-011: the exported MSPDI lists the resources in the order of the imported MSPDI after a GRS JSON save @UC-011.OK', () => {
  const imported = readMspdi(mspdiFromDocument(documentHolding({ resources: [RIN, KAI] }), SAVED_AT).text).document
  expect(uidsOf(imported, 'resources')).toEqual([20, 10])
  expect(writtenUidsOf(reopened(imported), 'Resource')).toEqual([20, 10])
})

// Spec: FR-024, FR-015, BL-5, GR-27, TL-3
it('SCN-943 UC-011: two baseline outlines on one place tell of the same task after reopening @UC-011.OK', () => {
  const document = baselineDocument()
  const { box } = drawnOf(document.scheduleData, document.documentSettings!).geometry.baselineOutlines[0]!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  /** @purity pure */
  const hintOf = ({ scheduleData, documentSettings }: Document): unknown =>
    itemAtPointer(drawnOf(scheduleData, documentSettings!).geometry, x, y, grabSizesOf(), 'hint')
  /** @purity pure */
  const withOutlineOnly = (held: Document, uid: number): Document => ({
    ...held, scheduleData: { ...held.scheduleData, baselineTasks: held.scheduleData.baselineTasks!.filter((row) => row.uid === uid) },
  })
  // Why: each outline alone answers at the point, so the two do overlap there.
  expect(hintOf(withOutlineOnly(document, DESIGN))).toEqual({ kind: 'baseline', taskUid: DESIGN })
  expect(hintOf(document)).toEqual({ kind: 'baseline', taskUid: TEST })
  expect(hintOf(reopened(document))).toEqual({ kind: 'baseline', taskUid: TEST })
})

// Spec: FR-056, FR-024, FR-054, IMPS-762
it('SCN-944 UC-014: a base calendar a merge adds does not become the project calendar after reopening @UC-014.OK', () => {
  const current = documentHolding({ calendars: [STANDARD] })
  const incoming = readMspdi(withoutCalendarUid(mspdiFromDocument(documentHolding({ calendars: [EVERY_DAY] }), SAVED_AT).text)).document
  expect(incoming.scheduleData.project?.calendarUid).toBeUndefined()
  const merged = mergedMspdi(current, incoming)
  expect(uidsOf(merged, 'calendars')).toEqual([20, 10])
  expect(workingCalendarOf(reopened(merged).scheduleData).calendar.name).toBe('Standard')
})

// Spec: FR-024, IMPS-762, RO-4, BL-5
it.each(THREE_LISTS)('FR-024: %s in neither rising nor falling uid order stays in that order in the file and the opened document', (list) => {
  const rows = {
    calendars: [STANDARD, EVERY_DAY, { ...STANDARD, uid: 15 }],
    resources: [RIN, KAI, { ...KAI, uid: 15, name: 'Mio' }],
    baselineTasks: [baselineOf(20, 'A'), baselineOf(10, 'B'), baselineOf(15, 'C')],
  }
  const document = documentHolding({ [list]: rows[list] })
  expect.soft(uidsOf(JSON.parse(jsonFromDocument(document)) as Document, list)).toEqual([20, 10, 15])
  expect(uidsOf(reopened(document), list)).toEqual([20, 10, 15])
})

// Spec: FR-024, IMPS-762, RO-4, BL-5
it.each([
  ['the document order', (lists: Partial<ScheduleData>) => lists],
  ['the uid order an earlier version saved', (lists: Partial<ScheduleData>) => Object.fromEntries(
    Object.entries(lists).map(([key, rows]) => [key, [...(rows as { uid: number }[])].sort((a, b) => a.uid - b.uid)]))],
])('FR-024: a file in %s opens in the order of the file, and two more saves write the same bytes', (_name, arranged) => {
  const document = documentHolding(arranged({
    calendars: [STANDARD, EVERY_DAY], resources: [RIN, KAI], baselineTasks: [baselineOf(TEST, 'Test'), baselineOf(DESIGN, 'Design')],
  }))
  const text = jsonFromDocument(document)
  const opened = reopened(document)
  for (const list of THREE_LISTS) expect(uidsOf(opened, list)).toEqual(uidsOf(document, list))
  expect(jsonFromDocument(opened)).toBe(text)
  expect(jsonFromDocument(reopened(opened))).toBe(text)
})

// Spec: FR-057, EX-48, CD-7
it('FR-057: the exported MSPDI names the same project calendar and keeps the calendar order after a GRS JSON save', () => {
  const document = documentHolding({ resources: [RIN, KAI] })
  const exported = mspdiFromDocument(document, SAVED_AT).text
  expect(exported).toContain('<CalendarUID>20</CalendarUID>')
  expect(writtenUidsOf(document, 'Calendar')).toEqual([20, 10])
  expect(mspdiFromDocument(reopened(document), SAVED_AT).text).toBe(exported)
})

// Spec: FR-390, IMPS-2170
it('FR-390: a difference in the order of the three lists is no difference, before and after a save', () => {
  const document = documentHolding({ resources: [RIN, KAI] })
  const turned = documentHolding({ calendars: [EVERY_DAY, STANDARD], resources: [KAI, RIN] })
  const same = documentDifferencesOf(document.scheduleData, document.scheduleData)
  expect(documentDifferencesOf(document.scheduleData, reopened(document).scheduleData)).toEqual(same)
  expect(documentDifferencesOf(document.scheduleData, reopened(turned).scheduleData)).toEqual(same)
})
