// File: press-b5-agent-api-in-page.test: Press batch B5 (plan 224): the in-page Agent API and the prompt entrance IC-115 on the shipped build.

import { expect, test, type Browser, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { APP_URL, HOST_STUB, VIEWPORT, openThroughIc1, press, readSample, savedFiles, settle } from '../../use-case/uc-harness'
import { cancelRelayDialog } from '../relay-dialog'
import { minorAfter } from '../../fixtures/grs-json-version'
import { heldDocumentOf } from '../../fixtures/grs-json-file-document'

type Outcome = {
  isAccepted: boolean
  stamp?: Record<string, unknown>
  createdUids?: number[]
  pendingQuestion?: string
  exportedContent?: unknown
  refusal?: { reason: string; stamp?: unknown; documentFaults?: unknown[]; commandRefusals?: Array<{ reason: string }> }
}
type Doc = { grsJsonVersion: string; documentSettings: Record<string, unknown>; documentStamp: Record<string, unknown>; scheduleData: Record<string, any> }

const SCHEMA_SOURCE = resolve('docs/spec/_source/grs-document.schema.json')
const PROMPT_SOURCE = { ja: resolve('docs/spec/_source/image-to-grs-json-prompt.ja.md'), en: resolve('docs/spec/_source/image-to-grs-json-prompt.en.md') }

// Why: the Agent API members take positional arguments in the order of table T-107 (AM-*).
const call = (page: Page, member: string, ...args: unknown[]): Promise<any> =>
  page.evaluate(async ({ member, args }) => {
    const api = (window as any).grSchedulerAgentApi
    const value = api[member]
    return typeof value === 'function' ? await value.apply(api, args) : value
  }, { member, args })

const readDoc = (page: Page, ...args: unknown[]): Promise<Doc> => call(page, 'readDocument', ...args)
const readStamp = (page: Page): Promise<Record<string, unknown>> => call(page, 'readStamp')
const apply = async (page: Page, commands: unknown[], expectedStamp?: unknown): Promise<Outcome> => {
  const stamp = expectedStamp ?? (await readStamp(page))
  const outcome = (await call(page, 'applyCommands', { expectedStamp: stamp, commands })) as Outcome
  await settle(page)
  return outcome
}

// Spec: IC-20, FR-065
const openPage = async (browser: Browser, extraInit = ''): Promise<Page> => {
  const page = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US', timezoneId: 'Asia/Tokyo' })
  await page.addInitScript(HOST_STUB)
  if (extraInit !== '') await page.addInitScript(extraInit)
  await page.goto(APP_URL)
  await page.waitForSelector('[data-role="Schedule Canvas"]')
  await settle(page)
  await page.click('[data-icon="IC-20"]')
  await cancelRelayDialog(page)
  await expect.poll(() => page.evaluate(() => typeof (window as any).grSchedulerAgentApi)).toBe('object')
  return page
}

// Why: a single .html carries the app's own code before the document; the document is the last stamp in the text.
const lastSavedAtOf = (text: string): string | null => {
  const all = [...text.matchAll(/"fileSavedAt"\s*:\s*(null|"(\d{4}-\d\d-\d\dT\d\d[:]\d\d[:]\d\d)[^"]*")/g)]
  const last = all[all.length - 1]
  return last === undefined ? 'absent' : (last[2] ?? null)
}

// Spec: HS-2
const shownSavedAtUtc = (page: Page): Promise<string | null> =>
  page.evaluate(() => {
    const said = document.querySelector('[data-role="File Saved At"]')?.textContent ?? ''
    const found = /(\d{4})\/(\d{2})\/(\d{2}) (\d{2}):(\d{2}):(\d{2})/.exec(said)
    if (found === null) return null
    const [, y, mo, d, h, mi, s] = found.map(Number) as number[]
    return new Date(y!, mo! - 1, d!, h!, mi!, s!).toISOString().slice(0, 19)
  })

const saveWithCtrlS = async (page: Page): Promise<{ name: string; text: string }> => {
  const before = (await savedFiles(page)).length
  await page.keyboard.press('Control+s')
  await settle(page)
  if (await page.locator('[data-role="Save As Dialog"]').count()) {
    await page.click('[data-role="Save As Dialog"] [data-format="IO-2"]')
    await settle(page)
  }
  const written = await savedFiles(page)
  expect(written.length, 'premise: Ctrl+S wrote a file').toBeGreaterThan(before)
  return written[written.length - 1]!
}

test.describe('B5 in-page Agent API on the template document', () => {
  test.describe.configure({ mode: 'default' })
  test.setTimeout(90_000)
  let page: Page

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000)
    page = await openPage(browser)
  })
  test.afterAll(async () => {
    await page?.close()
  })

  // Spec: FR-063, AG-2, WS-5
  test('DFC-3335: zooming and scrolling move no stamp, so a write with the stamp read before is not refused staleStamp', async () => {
    const before = await readStamp(page)
    await press(page, 'IC-13')
    await press(page, 'IC-15')
    await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
    await page.mouse.wheel(0, 400)
    await settle(page)
    await page.mouse.wheel(300, 0)
    await settle(page)
    expect(await readStamp(page), 'FR-063: the view-only writes leave the stamp as it was').toEqual(before)
    const outcome = await apply(page, [{ type: 'editTask', taskUid: 2, set: { name: 'Survey phase (press)' } }], before)
    expect(outcome.refusal?.reason, 'AG-2: no staleStamp after view-only moves').toBeUndefined()
    expect(outcome.isAccepted).toBe(true)
  })

  // Spec: CM-102, IC-10, FR-055
  test('DFC-3333: zoomToFit sent alone places the same zoom and position as the Zoom to Fit button IC-10', async () => {
    await press(page, 'IC-13')
    await press(page, 'IC-13')
    const outcome = await apply(page, [{ type: 'zoomToFit' }])
    expect(outcome.isAccepted, JSON.stringify(outcome.refusal ?? null)).toBe(true)
    const byCommand = await readDoc(page)
    await press(page, 'IC-13')
    await press(page, 'IC-13')
    await press(page, 'IC-10')
    const byButton = await readDoc(page)
    // Why: both paths compute the same fit; the last binary digits of a float may differ, so numbers are read to 9 digits.
    const rounded = (value: unknown): string => JSON.stringify(value, (_key, v) => (typeof v === 'number' ? Number(v.toPrecision(9)) : v))
    expect(rounded(byCommand.documentSettings)).toBe(rounded(byButton.documentSettings))
    const modes = (d: Doc): unknown[] => (heldDocumentOf(d).scheduleData.taskGroups as Array<Record<string, unknown>>).map((g) => [g.id, g.showMode])
    expect(modes(byCommand)).toEqual(modes(byButton))
  })

  // Spec: FR-028, AG-9a, AM-7
  test('DFC-2856: a batch with a misspelled key or a missing key is refused malformedRequest and the document is untouched', async () => {
    const stamp = await readStamp(page)
    const nameBefore = (await readDoc(page)).scheduleData.tasks.find((t: any) => t.uid === 2)?.name
    const misspelled = await apply(page, [{ type: 'editTask', taskUid: 2, set: { nmae: 'misspelled' } }], stamp)
    expect(misspelled.isAccepted).toBe(false)
    expect(misspelled.refusal?.reason).toBe('malformedRequest')
    const missing = await apply(page, [{ type: 'editTask', set: { name: 'no task uid' } }], stamp)
    expect(missing.isAccepted).toBe(false)
    expect(missing.refusal?.reason).toBe('malformedRequest')
    expect(await readStamp(page)).toEqual(stamp)
    expect((await readDoc(page)).scheduleData.tasks.find((t: any) => t.uid === 2)?.name).toBe(nameBefore)
  })

  // Spec: CM-104, IV-14, T-214, S-119, S-120
  test('DFC-3488: a status date outside the accepted range of table T-214 is refused and does not enter the document', async () => {
    const before = (await readDoc(page)).scheduleData.project.statusDate
    for (const outside of ['2300-03-03T17:00:00', '0075-03-03T17:00:00']) {
      const outcome = await apply(page, [{ type: 'editProject', set: { statusDate: outside } }])
      expect(outcome.isAccepted, outside).toBe(false)
      expect((await readDoc(page)).scheduleData.project.statusDate, outside).toBe(before)
    }
  })

  // Spec: CM-39, IMPS-910, WT-6, WT-7, WT-10, FR-057
  test('DFC-1836: an exception day added through replaceCalendarRules is written to GRS JSON from T00:00:00 to T23:59:00', async () => {
    const doc = await readDoc(page)
    const calendarUid = doc.scheduleData.project.calendarUid
    const calendar = (doc.scheduleData.calendars as any[]).find((c) => c.uid === calendarUid)
    const keep = ['name', 'fromDate', 'toDate', 'dayWorking', 'type', 'period', 'workingTimes']
    const existing = (calendar.exceptions as any[]).map((e) => Object.fromEntries(Object.entries(e).filter(([k]) => keep.includes(k))))
    const added = { name: 'Press B5 exception', fromDate: '2027-03-03T09:30:00', toDate: '2027-03-04T10:15:00', dayWorking: false, type: 1 }
    const outcome = await apply(page, [{ type: 'replaceCalendarRules', exceptions: [...existing, added] }])
    expect(outcome.isAccepted, JSON.stringify(outcome.refusal ?? null)).toBe(true)
    const exported = (await call(page, 'exportJson')) as Outcome
    expect(exported.isAccepted).toBe(true)
    const written = JSON.parse(String(exported.exportedContent))
    const writtenCalendar = (written.scheduleData.calendars as any[]).find((c) => c.uid === calendarUid)
    const row = (writtenCalendar.exceptions as any[]).find((e) => e.name === added.name)
    expect(row?.fromDate).toBe('2027-03-03T00:00:00')
    expect(row?.toDate).toBe('2027-03-04T23:59:00')
    for (const old of calendar.exceptions as any[]) {
      const same = (writtenCalendar.exceptions as any[]).find((e) => e.name === old.name)
      expect([same?.fromDate, same?.toDate], 'WT-10: an unmoved row keeps its text').toEqual([old.fromDate, old.toDate])
    }
  })

  // Spec: HM-3a, S-125, AG-3, AG-5, FR-004
  test('DFC-2909: a batch whose first move passes the depth cap S-125 is refused even though its last move comes back inside', async () => {
    const id = (n: number): string => '0b5e0000-0000-4000-8000-' + String(n).padStart(12, '0')
    const [a1, a2, a3, a4, x, y] = [1, 2, 3, 4, 5, 6].map(id) as [string, string, string, string, string, string]
    const built = await apply(page, [
      { type: 'createTaskGroup', id: a1, siblingIndex: 900, name: 'Press A1' },
      { type: 'createTaskGroup', id: a2, parentTaskGroupId: a1, siblingIndex: 0, name: 'Press A2' },
      { type: 'createTaskGroup', id: a3, parentTaskGroupId: a2, siblingIndex: 0, name: 'Press A3' },
      { type: 'createTaskGroup', id: a4, parentTaskGroupId: a3, siblingIndex: 0, name: 'Press A4' },
      { type: 'createTaskGroup', id: x, siblingIndex: 901, name: 'Press X' },
      { type: 'createTaskGroup', id: y, parentTaskGroupId: x, siblingIndex: 0, name: 'Press Y' },
    ])
    expect(built.isAccepted, 'premise: the groups are built ' + JSON.stringify(built.refusal ?? null)).toBe(true)
    const stamp = await readStamp(page)
    const passingFirst = await apply(page, [
      { type: 'moveTaskGroup', taskGroupId: x, parentTaskGroupId: a4, siblingIndex: 0 },
      { type: 'moveTaskGroup', taskGroupId: y, siblingIndex: 902 },
    ], stamp)
    expect(passingFirst.isAccepted, 'HM-3a is measured at each command').toBe(false)
    expect(await readStamp(page), 'AG-3: nothing of the refused batch stays').toEqual(stamp)
    const liftingFirst = await apply(page, [
      { type: 'moveTaskGroup', taskGroupId: y, siblingIndex: 902 },
      { type: 'moveTaskGroup', taskGroupId: x, parentTaskGroupId: a4, siblingIndex: 0 },
    ], stamp)
    expect(liftingFirst.isAccepted, 'contrast: the same moves, lift first, stay inside the cap').toBe(true)
  })

  // Spec: AM-27, TV-8, AM-26, AV-8
  test('DFC-3251: showOnlyTasks with an empty list clears the Search Window schedule filter', async () => {
    const on = (await call(page, 'showOnlyTasks', [1, 2])) as Outcome
    await settle(page)
    expect(on.isAccepted, JSON.stringify(on.refusal ?? null)).toBe(true)
    expect(((await call(page, 'readDrawnTasks')) as any).filteringTableWindows).toContain('searchWindow')
    const off = (await call(page, 'showOnlyTasks', [])) as Outcome
    await settle(page)
    expect(off.isAccepted, JSON.stringify(off.refusal ?? null)).toBe(true)
    expect(((await call(page, 'readDrawnTasks')) as any).filteringTableWindows).not.toContain('searchWindow')
  })

  // Spec: AM-25, AM-28, AV-16, AV-17, AV-18, T-331, T-347, T-371
  // Why: Agent API 2.0.0 (CR-919, JDG-3285) answers each column with the name GRS JSON stores it under, not the row id.
  test('DFC-3255: the three tables answer their columns with the stored column name, the on-screen names and the value type', async () => {
    const search = (await call(page, 'readSearchRows', '', true, 0, 1)) as { columns: Array<Record<string, string>> }
    const report = (await call(page, 'readTableRows', 'delayDiagnosisReport', '', true, 0, 1)) as { columns: Array<Record<string, string>> }
    const resources = (await call(page, 'readTableRows', 'resourceList', '', true, 0, 1)) as { columns: Array<Record<string, string>> }
    const storedNames = {
      search: ['taskName', 'resourceNames', 'start', 'finish', 'progressStatus', 'taskGroupPath', 'isChecked', 'actualToPlannedDurationPercent', 'actualStart', 'actualFinish', 'taskType', 'diagnosisStatus'],
      report: ['diagnosisStatus', 'progressStatus', 'resourceNames', 'actualToPlannedDurationPercent', 'taskName', 'planDates', 'actualDates', 'diagnosisReason', 'isChecked', 'taskType', 'estimatedFinish'],
      resources: ['isChecked', 'resourceName', 'resourceSelectionStatus', 'assignedTaskCount', 'assignedTaskNames'],
    }
    for (const [table, columns] of [['search', search.columns], ['report', report.columns], ['resources', resources.columns]] as const) {
      expect(columns.length, table).toBeGreaterThan(0)
      for (const column of columns) {
        expect(storedNames[table], table).toContain(column.columnKey)
        expect(column.ja?.length ?? 0, table + ' ' + column.columnKey).toBeGreaterThan(0)
        expect(column.en?.length ?? 0, table + ' ' + column.columnKey).toBeGreaterThan(0)
        expect(['text', 'date'], table + ' ' + column.columnKey).toContain(column.valueType)
      }
    }
    const dateKeys = search.columns.filter((c) => c.valueType === 'date').map((c) => c.columnKey).sort()
    expect(dateKeys).toEqual(['actualFinish', 'actualStart', 'finish', 'start'])
  })

  // Spec: AM-28, AV-18, AV-19, AV-20, T-371, CM-112
  test('DFC-3256: readTableRows reads the Resource List rows with the screen columns and the screen column filter', async () => {
    const all = (await call(page, 'readTableRows', 'resourceList', '', true, 0, 100)) as any
    expect(all.isAccepted).toBe(true)
    expect(all.table).toBe('resourceList')
    const keys = (all.columns as any[]).map((c) => c.columnKey)
    expect(all.rows.length).toBeGreaterThan(1)
    for (const row of all.rows as any[]) {
      expect(typeof row.rowKey === 'number' || row.rowKey === 'unassigned', String(row.rowKey)).toBe(true)
      expect((row.cells as any[]).map((c) => c.columnKey)).toEqual(keys)
    }
    const nameColumn = (all.columns as any[]).find((c) => c.en === 'Resource')?.columnKey ?? 'resourceName'
    const nameOf = (row: any): string => (row.cells as any[]).find((c) => c.columnKey === nameColumn)?.text
    const hidden = nameOf((all.rows as any[]).find((r) => typeof r.rowKey === 'number'))
    const outcome = await apply(page, [{ type: 'editTableWindow', tableWindow: 'resourceListWindow', set: { columnFilters: [{ type: 'values', column: 'resourceName', hiddenValues: [hidden], isBlankHidden: false }] } }])
    expect(outcome.isAccepted, JSON.stringify(outcome.refusal ?? null)).toBe(true)
    const filtered = (await call(page, 'readTableRows', 'resourceList', '', true, 0, 100)) as any
    expect((filtered.rows as any[]).map(nameOf)).not.toContain(hidden)
    expect(filtered.rowCount).toBe(all.rowCount - 1)
    const unfollowed = (await call(page, 'readTableRows', 'resourceList', '', false, 0, 100)) as any
    expect((unfollowed.rows as any[]).map(nameOf)).toContain(hidden)
  })

  // Spec: AM-25, AM-28, AV-16, S-635, CM-112
  test('DFC-3254: readSearchRows returns the task rows with the column filter and sort set on the Search Window', async () => {
    const unfiltered = (await call(page, 'readSearchRows', '', false, 0, 100)) as any
    const outcome = await apply(page, [{
      type: 'editTableWindow',
      tableWindow: 'searchWindow',
      set: { columnFilters: [{ type: 'dateRange', column: 'start', firstDay: '2027-01-01', lastDay: '2027-03-31' }], columnSort: { column: 'start', direction: 'descending' } },
    }])
    expect(outcome.isAccepted, JSON.stringify(outcome.refusal ?? null)).toBe(true)
    const rows = (await call(page, 'readSearchRows', '', true, 0, 100)) as any
    expect(rows.taskRowCount).toBeGreaterThan(0)
    expect(rows.taskRowCount).toBeLessThan(unfiltered.taskRowCount)
    const days = (rows.taskRows as any[]).map((r) => String(r.start).slice(0, 10))
    for (const day of days) expect(day >= '2027-01-01' && day <= '2027-03-31', day).toBe(true)
    const starts = (rows.taskRows as any[]).map((r) => String(r.start))
    expect(starts).toEqual([...starts].sort().reverse())
  })

  // Spec: AM-8, AV-7, CV-1, CV-2, RS-25, AV-3
  test('DFC-911: importDocument with { document } holding a colour outside the saved spellings is refused with the codec reason', async () => {
    const doc = await readDoc(page)
    const taskUid = (doc.scheduleData.tasks as any[])[1].uid
    const changed = JSON.parse(JSON.stringify(doc))
    const task = (changed.scheduleData.tasks as any[]).find((t) => t.uid === taskUid)
    task.grs = { ...(task.grs ?? {}), style: { ...(task.grs?.style ?? {}), fill: { color: { type: 'custom', light: { hexColor: 'rgb(255,0,0)' } } } } }
    const stamp = await readStamp(page)
    const outcome = (await call(page, 'importDocument', { document: changed })) as Outcome
    await settle(page)
    expect(outcome.isAccepted).toBe(false)
    expect(['schemaViolation', 'documentInvalid']).toContain(outcome.refusal?.reason)
    expect(JSON.stringify(outcome.refusal), 'JDG-525: the refusal carries the codec reason for the colour').toMatch(/hexColor|\/fill/)
    await expect(page.locator('[data-role="Open As Dialog"]')).toHaveCount(0)
    expect(await readStamp(page)).toEqual(stamp)
    expect(JSON.stringify(await readDoc(page))).not.toContain('rgb(255,0,0)')
  })

  // Spec: AM-8, OP-3, OP-16, FR-022, IMPS-905, AG-12, AV-15, U-56, U-61
  test('DFC-614: importDocument from the Agent API asks the three choices, and merge raises the Difference Review Dialog', async () => {
    const exported = (await call(page, 'importDocument', { grsJsonText: String(((await call(page, 'exportJson')) as Outcome).exportedContent) }).then(
      (v) => v,
      (e) => ({ isAccepted: false, refusal: { reason: String(e) } }),
    )) as Outcome
    expect(exported.isAccepted, 'AV-15: the asked outcome comes back ' + JSON.stringify(exported.refusal ?? null)).toBe(true)
    expect(typeof exported.pendingQuestion).toBe('string')
    await page.waitForSelector('[data-role="Open As Dialog"]')
    for (const choice of ['IC-71', 'IC-72', 'IC-73']) await expect(page.locator('[data-role="Open As Dialog"] [data-icon="' + choice + '"]')).toHaveCount(1)
    const stamp = await readStamp(page)
    await page.click('[data-role="Open As Dialog"] [data-icon="IC-72"]')
    await page.waitForSelector('[data-role="Difference Review Dialog"]')
    for (const choice of ['IC-95', 'IC-96', 'IC-97']) await expect(page.locator('[data-role="Difference Review Dialog"] [data-icon="' + choice + '"]')).toHaveCount(1)
    await page.click('[data-role="Difference Review Dialog"] [data-icon="IC-97"]')
    await settle(page)
    await expect(page.locator('[data-role="Difference Review Dialog"]')).toHaveCount(0)
    expect(await readStamp(page), 'MM-4 returns to the state before the import').toEqual(stamp)
  })

  // Spec: FR-024, FR-087, FR-101
  test('DFC-3478: a task the Agent API creates with a zone-less time keeps its dates through save and reopen', async () => {
    const group = (await readDoc(page)).scheduleData.taskGroups[0].id as string
    const outcome = await apply(page, [{ type: 'createTask', taskShape: 'rectangle', start: '2026-08-10T08:00:00', finish: '2026-08-17T17:00:00', taskGroupId: group }])
    expect(outcome.isAccepted, JSON.stringify(outcome.refusal ?? null)).toBe(true)
    const uid = outcome.createdUids?.[0]
    const datesOf = async (): Promise<unknown[]> => {
      const task = (await readDoc(page)).scheduleData.tasks.find((t: any) => t.uid === uid)
      return [task?.start, task?.finish]
    }
    expect(await datesOf()).toEqual(['2026-08-10T08:00:00', '2026-08-17T17:00:00'])
    const saved = await saveWithCtrlS(page)
    await openThroughIc1(page, saved.name.endsWith('.json') ? saved.name : 'press-b5-saved.json', saved.text, 'IC-71')
    expect(await datesOf()).toEqual(['2026-08-10T08:00:00', '2026-08-17T17:00:00'])
  })

  // Spec: HS-11, AM-15, IO-7, AT-140
  test('DFC-2202: after Ctrl+S the single .html from exportEmbeddedHtml carries the time the lower line shows', async () => {
    // Why: HS-11 (the save writes its own time, past the opening second) -- elapsed time is what this case tests.
    await page.waitForTimeout(1_100)
    await saveWithCtrlS(page)
    const shown = await shownSavedAtUtc(page)
    expect(shown, 'premise: the lower line shows the save time').not.toBeNull()
    // Why: HS-11 (a later write carries the shown time, not its own second) -- elapsed time is what this case tests.
    await page.waitForTimeout(2_100)
    const answer = (await call(page, 'exportEmbeddedHtml')) as Outcome
    expect(answer.isAccepted).toBe(true)
    expect(lastSavedAtOf(String(answer.exportedContent))).toBe(shown)
  })

  // Spec: AM-3, AG-2, AV-3
  test('DFC-3253: readDocument leaves out the MSPDI pass-through by default, and a stale refusal carries no document', async () => {
    await openThroughIc1(page, 'sample-small-website-renewal.en.xml', readSample('sample-small-website-renewal.en.xml'), 'IC-71')
    const lean = JSON.stringify(await readDoc(page))
    const whole = JSON.stringify(await readDoc(page, true))
    const passThrough = /"passthrough(Tasks|Resources|Assignments|Calendars)?"\s*:/
    expect(whole, 'premise: the MSPDI sample carries pass-through fields').toMatch(passThrough)
    expect(lean).not.toMatch(passThrough)
    expect(lean.length).toBeLessThan(whole.length)
    const someUid = JSON.parse(lean).scheduleData.tasks[0].uid
    expect((await readDoc(page, false, [someUid])).scheduleData.tasks.map((t: any) => t.uid)).toEqual([someUid])
    const stale = { scheduleDataUpdatedAt: '2000-01-01T00:00:00Z', documentUpdatedAt: '2000-01-01T00:00:00Z', lastEditedBy: { type: 'template' } }
    const refused = await apply(page, [{ type: 'editTask', taskUid: someUid, set: { name: 'stale' } }], stale)
    expect(refused.isAccepted).toBe(false)
    expect(refused.refusal?.reason).toBe('staleStamp')
    expect(refused.refusal?.stamp).toBeDefined()
    const text = JSON.stringify(refused)
    expect(text).not.toContain('"scheduleData"')
    expect(text.length).toBeLessThan(4_000)
  })
})

test.describe('B5 an Agent API write and the host leave warning', () => {
  // Spec: FR-100, LM-11, AM-7
  test('DFC-781: after one Agent API write, leaving the tab asks the host for its leave warning', async ({ browser }) => {
    test.setTimeout(90_000)
    const page = await openPage(browser)
    // Why: headless Chromium draws no native leave dialog, so the case reads what the page tells the host on leaving.
    const asksHost = (): Promise<boolean> =>
      page.evaluate(() => {
        const leaving = new Event('beforeunload', { cancelable: true })
        window.dispatchEvent(leaving)
        return leaving.defaultPrevented
      })
    expect(await asksHost(), 'premise: no unsaved edit before the write').toBe(false)
    const outcome = await apply(page, [{ type: 'editTask', taskUid: 2, set: { name: 'Written by the Agent API' } }])
    expect(outcome.isAccepted, JSON.stringify(outcome.refusal ?? null)).toBe(true)
    expect(await asksHost(), 'FR-100: an unsaved edit by any writer asks for the warning').toBe(true)
    await page.close()
  })
})

// Why: the page writes the prompt through the asynchronous clipboard; a headless page has none to read back.
const CLIPBOARD_STUB = `(() => {
  const copied = []
  window.__grsCopied = copied
  const board = {
    writeText: async (text) => { copied.push(String(text)) },
    write: async (items) => { for (const item of items) for (const type of item.types) copied.push(await (await item.getType(type)).text()) },
    readText: async () => copied[copied.length - 1] ?? '',
  }
  Object.defineProperty(navigator, 'clipboard', { value: board, configurable: true })
})()`

test.describe('B5 the prompt entrance IC-115 and the schema file it hands over', () => {
  test.describe.configure({ mode: 'default' })
  test.setTimeout(60_000)
  let page: Page
  let copied = ''
  let schemaName = ''
  let schemaText = ''
  let templateVersion = ''

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000)
    page = await openPage(browser, CLIPBOARD_STUB)
    templateVersion = (await readDoc(page)).grsJsonVersion
    const download = page.waitForEvent('download', { timeout: 15_000 })
    await press(page, 'IC-115')
    const file = await download
    schemaName = file.suggestedFilename()
    schemaText = readFileSync((await file.path())!, 'utf8')
    copied = (await page.evaluate(() => (window as any).__grsCopied as string[])).join('\n')
  })
  test.afterAll(async () => {
    await page?.close()
  })

  // Spec: FR-068, FR-367, IMPS-1079, IMPS-1080, IMPS-1082, IMPS-1084, IO-10
  test('DFC-3392: IC-115 copies the prompt text without the schema and downloads grs-document.schema.json at once', async () => {
    expect(schemaName).toBe('grs-document.schema.json')
    expect(schemaText.trim().includes('\n'), 'IMPS-1080: one line').toBe(false)
    expect(JSON.parse(schemaText)).toEqual(JSON.parse(readFileSync(SCHEMA_SOURCE, 'utf8')))
    const firstPromptLine = (path: string): string => readFileSync(path, 'utf8').replace(/\r\n/g, '\n').split('\n')[1]!.trim()
    expect([firstPromptLine(PROMPT_SOURCE.ja), firstPromptLine(PROMPT_SOURCE.en)].some((line) => copied.includes(line)), 'IMPS-1079 (1): the manuscript').toBe(true)
    expect(copied).toContain('grsJsonVersion: ' + templateVersion)
    const block = /```json\s*\n([^\n]+)\n\s*```/.exec(copied)
    expect(block, 'IMPS-1079 (3): the base document in a json fence on one line').not.toBeNull()
    const base = JSON.parse(block![1]!)
    expect(base.grsJsonVersion).toBe(templateVersion)
    expect(base.scheduleData?.tasks ?? []).toEqual([])
    expect(copied, 'the schema is not pasted into the text').not.toContain('"$defs"')
    expect(copied, 'IMPS-1081: the prompt names the schema file').toContain('grs-document.schema.json')
  })

  // Spec: AT-47, S-128, FR-068
  test('DFC-1791: the prompt step and the schema teach linkLag in tenths of a minute, two days being 2 x 480 x 10', async () => {
    const teaches = copied.includes('linkLag の単位は、lagFormat が何であっても 0.1 分である') || copied.includes('linkLag is in tenths of a minute whatever lagFormat says')
    expect(teaches).toBe(true)
    expect(copied).toMatch(/2 × 480 × 10/)
    const lag = JSON.parse(schemaText).$defs.PredecessorLink.properties.linkLag
    expect(String(lag.description)).toContain('tenths of a minute')
  })

  // Spec: ET-11
  test('DFC-1792: the TaskStyle definition of the handed schema speaks of no key it does not hold', async () => {
    const defs = JSON.parse(schemaText).$defs
    expect(defs.TaskStyle, 'ET-11 is TaskStyle').toBeDefined()
    expect(defs.TaskVisual).toBeUndefined()
    const about = String(defs.TaskStyle.description ?? '')
    expect(about).not.toMatch(/where its name sits|name sits/i)
  })

  // Spec: IMPS-1380, IMPS-1317, IMPS-945, IV-14, FR-024, FR-023
  test('DFC-1793: the schema says the date-time pattern for Task.start, and a GRS JSON with a date-only start still opens', async () => {
    const schema = JSON.parse(schemaText)
    expect(schema.$defs.Task.properties.start.$ref).toBe('#/$defs/DateTime')
    expect(String(schema.$defs.DateTime.pattern)).toMatch(/^\^\\d\{4\}-\\d\{2\}-\\d\{2\}T/)
    const doc = await readDoc(page)
    const changed = JSON.parse(JSON.stringify(doc))
    const task = (changed.scheduleData.tasks as any[]).find((t) => t.uid === 2)
    task.start = String(task.start).slice(0, 10)
    changed.scheduleData.project.title = 'Press B5 date-only start'
    await openThroughIc1(page, 'press-b5-date-only.json', JSON.stringify(changed), 'IC-71')
    expect((await readDoc(page)).scheduleData.project.title).toBe('Press B5 date-only start')
  })

  // Spec: IMPS-1381, IMPS-1317, IMPS-1008, DR-4, FR-073
  test('DFC-1794: the schema leaves grsJsonVersion unbound by const, and a newer version alone does not refuse the document', async () => {
    const schema = JSON.parse(schemaText)
    const version = schema.properties.grsJsonVersion
    expect(version.const).toBeUndefined()
    expect(version.type).toBe('string')
    expect(version.pattern).toBe('^(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)$')
    const changed = JSON.parse(JSON.stringify(await readDoc(page)))
    changed.grsJsonVersion = minorAfter(changed.grsJsonVersion)
    changed.scheduleData.project.title = 'Press B5 newer version'
    await openThroughIc1(page, 'press-b5-newer.json', JSON.stringify(changed), 'IC-71')
    expect((await readDoc(page)).scheduleData.project.title).toBe('Press B5 newer version')
  })
})
