// File: t-377-t-604-the-time-shift-on-the-shipped-build.test: Spec-only cases of tables T-377 and T-604 on the shipped build: what the Time Shift (CM-98) rewrites, keeps, asks and refuses.

import { expect, test, type Page } from '@playwright/test'

import { apply, applied, opened } from './manual-scenarios-stage'
import { answerConfirmation, notificationText, openByDrop, press, readDocument, settle, VIEWPORT, type GrsDocument } from '../use-case/uc-harness'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { scenarioDocument } from '../use-case/uc-scenario-document'

type Loose = Record<string, any>

const SHIFT_MINUTES = 90

// Why: the English question word of QN-14 (the shipped build shows English).
const QN_14 = (() => {
  const words = JSON.parse(readFileSync(resolve('docs/spec/_source/display-words.json'), 'utf8')) as unknown
  const found: string[] = []
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) node.forEach(walk)
    else if (node !== null && typeof node === 'object') {
      const entry = node as Record<string, any>
      if (entry['specTableRowId'] === 'QN-14' && typeof entry['text']?.en === 'string') found.push(entry['text'].en)
      Object.values(entry).forEach(walk)
    }
  }
  walk(words)
  return found[0] ?? 'QN-14 has no English word'
})()

// Spec: RS-87, FR-038
// Why: the English words of RS-87 (IV-14: a date outside the accepted days), read from the one dictionary.
const RS_87_TEXT = (JSON.parse(readFileSync(resolve('docs/spec/_source/display-words.json'), 'utf8')) as {
  reasons: { specTableRowId: string; text: { en: string } }[]
}).reasons.find((one) => one.specTableRowId === 'RS-87')?.text.en ?? 'RS-87 has no English words'

// Why: the task SCN-88 names, written as an escape to keep this file ASCII.
const MAINTENANCE = '\u4fdd\u5b88'

// Why: one task of each kind of BS-1 column (plan, actual, stop, resume, deadline, baseline) beside one whole-day range of each BS-2 kind.
const DOCUMENT = scenarioDocument({
  groups: ['Lane'],
  statusDate: '2026-12-09',
  leftEdgeDay: '2026-11-30',
  dayWidthPx: 40,
  tasks: [
    { uid: 1, name: 'Basic design', group: 'Lane', start: '2026-12-01', finish: '2026-12-04', actualStart: '2026-12-01', actualFinish: '2026-12-04' },
    { uid: 2, name: 'Detailed design', group: 'Lane', start: '2026-12-07', finish: '2026-12-11', actualStart: '2026-12-07', actualStop: '2026-12-08' },
    { uid: 3, name: 'Integration test', group: 'Lane', start: '2026-12-14', finish: '2026-12-18' },
  ],
  extra: (scheduleData, groupIdOf) => {
    const tasks = scheduleData['tasks'] as Loose[]
    tasks[1]!['plannedResume'] = '2026-12-10T08:00:00'
    tasks[1]!['isSuspended'] = true
    tasks[2]!['deadline'] = '2026-12-18T17:00:00'
    tasks[2]!['start'] = '2026-12-14T09:00:00'
    tasks[2]!['finish'] = '2026-12-18T11:00:00'
    scheduleData['baselineTasks'] = [{ uid: 3, start: '2026-12-11T08:00:00', finish: '2026-12-16T17:00:00' }]
    scheduleData['highlightBoxes'] = [
      { id: '5c0f0000-0000-4000-8000-000000000001', style: { fill: { color: { type: 'theme' }, opacityPercent: 30 } }, firstDay: '2026-12-07', lastDay: '2026-12-08', firstTaskGroupId: groupIdOf('Lane'), lastTaskGroupId: groupIdOf('Lane') },
    ]
    const calendars = scheduleData['calendars'] as Loose[]
    calendars[0]!['exceptions'] = [{ name: 'Shutdown', fromDate: '2026-12-21T00:00:00', toDate: '2026-12-22T23:59:00', dayWorking: false, type: 1 }]
  },
})

// Why: the date-times carry no zone; they move as wall-clock numbers, so the arithmetic is done on them as if UTC.
const shifted = (text: string, minutes: number): string =>
  new Date(Date.parse(text.slice(0, 19) + 'Z') + minutes * 60_000).toISOString().slice(0, 19)

// Spec: T-350
// Why: the columns WT-1 to WT-5 name (BS-1), read from one document as path -> value for those that hold a value.
function rewrittenColumns(document: GrsDocument): Record<string, string> {
  const out: Record<string, string> = {}
  for (const task of document.scheduleData.tasks) {
    for (const key of ['start', 'finish', 'actualStart', 'actualFinish', 'actualStop', 'plannedResume', 'deadline']) {
      if (typeof task[key] === 'string') out[`task ${task['uid']} ${key}`] = task[key]
    }
  }
  for (const baseline of (document.scheduleData['baselineTasks'] as Loose[] | undefined) ?? []) {
    out[`baseline ${baseline['uid']} start`] = baseline['start']
    out[`baseline ${baseline['uid']} finish`] = baseline['finish']
  }
  for (const key of ['startDate', 'statusDate']) {
    const value = document.scheduleData.project[key]
    if (typeof value === 'string') out[`project ${key}`] = value
  }
  return out
}

// Spec: T-350
const keptColumns = (document: GrsDocument): Loose => ({
  highlightBoxes: document.scheduleData.highlightBoxes,
  creationDate: document.scheduleData.project['creationDate'],
  calendars: document.scheduleData['calendars'],
})

async function openedWithDocument(page: Page): Promise<GrsDocument> {
  await page.setViewportSize(VIEWPORT)
  await opened(page)
  await openByDrop(page, 'time-shift.json', DOCUMENT)
  return readDocument(page)
}

test.describe('T-377 / T-604 -- the Time Shift through CM-98 on the shipped build', () => {
  test.setTimeout(120_000)

  // Spec: BS-1
  test('BS-1: every plan, actual, stop, resume, deadline, baseline, start and status date-time moves by the amount', async ({ page }) => {
    const before = await openedWithDocument(page)
    const columns = rewrittenColumns(before)
    expect(Object.keys(columns).length, 'premise: the document holds a value in every BS-1 column kind').toBe(16)
    await applied(page, [{ type: 'shiftScheduleByElapsedMinutes', elapsedMinutes: SHIFT_MINUTES }], 'the time shift is applied')
    const expected = Object.fromEntries(Object.entries(columns).map(([path, value]) => [path, shifted(value, SHIFT_MINUTES)]))
    expect(rewrittenColumns(await readDocument(page))).toEqual(expected)
  })

  // Spec: BS-2, IMPS-749
  test('BS-2 / IMPS-749: the whole-day ranges, the creation date and the calendar (spans and exceptions) stay', async ({ page }) => {
    const before = await openedWithDocument(page)
    await applied(page, [{ type: 'shiftScheduleByElapsedMinutes', elapsedMinutes: SHIFT_MINUTES }], 'the time shift is applied')
    const after = await readDocument(page)
    expect(rewrittenColumns(after)['task 3 start'], 'premise: the shift was made').toBe(shifted(rewrittenColumns(before)['task 3 start']!, SHIFT_MINUTES))
    expect(keptColumns(after)).toEqual(keptColumns(before))
  })

  // Spec: IMPS-748
  test('IMPS-748: one Undo brings every shifted date-time back at once', async ({ page }) => {
    const before = await openedWithDocument(page)
    await applied(page, [{ type: 'shiftScheduleByElapsedMinutes', elapsedMinutes: -SHIFT_MINUTES }], 'the time shift is applied')
    expect(rewrittenColumns(await readDocument(page))).not.toEqual(rewrittenColumns(before))
    await press(page, 'IC-5')
    expect(rewrittenColumns(await readDocument(page))).toEqual(rewrittenColumns(before))
    expect(keptColumns(await readDocument(page))).toEqual(keptColumns(before))
  })

  // Spec: BS-4
  test('BS-4: a shift that carries a date past T-214 (2149-12-31) moves nothing and carries IV-14', async ({ page }) => {
    const before = await openedWithDocument(page)
    const toTheEnd = Math.round((Date.parse('2150-01-02T00:00:00Z') - Date.parse('2026-12-01T00:00:00Z')) / 60_000)
    const outcome = await apply(page, [{ type: 'shiftScheduleByElapsedMinutes', elapsedMinutes: toTheEnd }])
    await settle(page)
    expect(outcome.isAccepted).toBe(false)
    // Why: AV-4 spells the IV-14 defect (a date unreadable or outside the accepted days) as unusableDate.
    expect((outcome.refusal as any)?.commandRefusals?.map((one: { reason: string }) => one.reason)).toEqual(['unusableDate'])
    expect(rewrittenColumns(await readDocument(page))).toEqual(rewrittenColumns(before))
  })

  // Spec: SCN-88, BS-4, IV-14, RS-87, IMPS-747
  test('SCN-88: a 48-hour Time Shift through IC-162 that carries a finish past T-214 moves nothing after "proceed" and tells RS-87 @UC-020.RJ1', async ({ page }) => {
    await page.setViewportSize(VIEWPORT)
    await opened(page)
    // Why: the last day T-214 accepts is 2149-12-31 (S-120); the finish stands one day before it, so 48 hours carry it past.
    await openByDrop(page, 'time-shift-at-the-end.json', scenarioDocument({
      groups: ['Lane'],
      leftEdgeDay: '2149-12-15',
      dayWidthPx: 40,
      tasks: [{ uid: 1, name: MAINTENANCE, group: 'Lane', start: '2149-12-22', finish: '2149-12-30' }],
    }))
    const before = await readDocument(page)
    expect(before.scheduleData.tasks.find((task) => task['uid'] === 1)?.['finish'], 'premise: the finish is one day before the last accepted day').toBe('2149-12-30T17:00:00')
    await press(page, 'IC-17')
    await page.locator('textarea[data-field-row="IC-162"]').fill('48:00')
    await page.locator('textarea[data-field-row="IC-162"]').press('Enter')
    await settle(page)
    await page.locator('button[data-field-row="IC-162"]').click()
    await settle(page)
    await expect(page.locator('[data-role="Confirmation Message"]'), 'IC-162 asks QN-14 first').toHaveCount(1)
    await answerConfirmation(page, 'proceed')
    expect(rewrittenColumns(await readDocument(page)), 'the shift moved nothing').toEqual(rewrittenColumns(before))
    await expect.poll(() => notificationText(page), { timeout: 10_000 }).toContain(RS_87_TEXT)
  })

  // Spec: IMPS-747, BS-3
  test('IMPS-747 / BS-3: IC-162 asks QN-14 and shows the amount, the task count, the count outside the hours and one example', async ({ page }) => {
    const before = await openedWithDocument(page)
    await press(page, 'IC-17')
    await page.locator('textarea[data-field-row="IC-162"]').fill('1:00')
    await page.locator('textarea[data-field-row="IC-162"]').press('Enter')
    await settle(page)
    await page.locator('button[data-field-row="IC-162"]').click()
    await settle(page)
    const question = page.locator('[data-role="Confirmation Message"]')
    await expect(question).toHaveCount(1)
    const text = await question.innerText()
    expect(rewrittenColumns(await readDocument(page)), 'nothing moves before the answer').toEqual(rewrittenColumns(before))
    expect(text).toContain(QN_14)
    expect(text, 'the amount').toMatch(/1:00|1h/)
    expect(text, 'three tasks are rewritten').toMatch(/(^|[^\d/:])3([^\d/:]|$)/)
    expect(text, 'two tasks leave the working hours (their 17:00 ends become 18:00)').toMatch(/(^|[^\d/:])2([^\d/:]|$)/)
    expect(['Basic design', 'Detailed design', 'Integration test'].some((name) => text.includes(name)), 'one example names its task').toBe(true)
    expect(text.match(/\d{4}\/\d{1,2}\/\d{1,2}[^\n]*?\d{1,2}:\d{2}/g)?.length ?? 0, 'the example shows its date-time before and after').toBeGreaterThanOrEqual(2)
    await answerConfirmation(page, 'proceed')
    expect(rewrittenColumns(await readDocument(page))['task 3 start']).toBe(shifted(rewrittenColumns(before)['task 3 start']!, 60))
  })
})
