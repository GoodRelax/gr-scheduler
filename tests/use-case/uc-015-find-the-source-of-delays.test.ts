// File: uc-015-find-the-source-of-delays.test: Use-case test for UC-015 (find the source of delays), table T-334 row VT-1: the scenarios SCN-58 .. SCN-63.
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { VIEWPORT, enableAgentApi, figureBox, launch, openByDrop, press } from './uc-harness'
import { NAME, allMarkerFills, lightColorOf, markerFills, roleOf, scenarioDocument, type ScenarioDocument } from './uc-scenario-document'

test.use({ viewport: VIEWPORT, locale: 'en-US', colorScheme: 'light' })

const NOW = new Date('2027-01-08T10:00:00')
const STATUS_DATE = '2027-01-08'
const REPORT = roleOf('U-66')
const UNRELIABLE = lightColorOf('S-389')
const BOTTLENECK = lightColorOf('S-387')
const BOTTLENECK_PATH = lightColorOf('S-385')
const DELAY = lightColorOf('S-326')
const DIAGNOSIS_ONLY = [UNRELIABLE, BOTTLENECK, BOTTLENECK_PATH]
const MINUTES_PER_DAY = 480

type Words = { ja: string; en: string }
const WORDS = JSON.parse(readFileSync(resolve('docs', 'spec', '_source', 'display-words.json'), 'utf8')) as Record<string, unknown>
const wordOf = (group: string, key: string): Words => {
  const found = (WORDS[group] as Array<{ part?: string; specTableRowId?: string; text?: Words }>).find((one) => one.part === key || one.specTableRowId === key)
  if (found?.text === undefined) throw new Error('the dictionary has no ' + group + '/' + key)
  return found.text
}
const findWord = (key: string): Words => {
  for (const group of Object.values(WORDS)) {
    if (!Array.isArray(group)) continue
    const found = (group as Array<{ specTableRowId?: string; text?: Words; heading?: Words }>).find((one) => one.specTableRowId === key)
    const words = found?.text ?? found?.heading
    if (words !== undefined) return words
  }
  throw new Error('the dictionary has no ' + key)
}

const BASIC = 1
const DETAILED = 2
const INTEGRATION_DESIGN = 3
const TEST_PARENT = 10
const INTEGRATION_TEST = 11
const SYSTEM_TEST = 12

// Why: the loop of VC-1 between Basic and Detailed design; Integration test, not started since 2027-01-01, ends five
// working days late (BD-1) and the System test right after it is the terminal it pushes (BD-4), with the Test task above both.
const LOOP_AND_BOTTLENECK: ScenarioDocument = {
  groups: [NAME.design, NAME.test],
  statusDate: STATUS_DATE,
  leftEdgeDay: '2026-12-28',
  dayWidthPx: 40,
  tasks: [
    { uid: BASIC, name: NAME.basicDesign, group: NAME.design, start: '2027-01-04', finish: '2027-01-05', predecessors: [DETAILED] },
    { uid: DETAILED, name: NAME.detailedDesign, group: NAME.design, start: '2027-01-06', finish: '2027-01-07', predecessors: [BASIC] },
    { uid: TEST_PARENT, name: NAME.test, group: NAME.test, start: '2027-01-01', finish: '2027-01-14' },
    { uid: INTEGRATION_TEST, name: NAME.integrationTest, group: NAME.test, start: '2027-01-01', finish: '2027-01-07', parent: TEST_PARENT },
    { uid: SYSTEM_TEST, name: NAME.systemTest, group: NAME.test, start: '2027-01-08', finish: '2027-01-14', parent: TEST_PARENT, predecessors: [INTEGRATION_TEST] },
  ],
}

const open = async (page: Page, given: ScenarioDocument): Promise<void> => {
  await page.clock.setFixedTime(NOW)
  await launch(page)
  await openByDrop(page, 'scenario.json', scenarioDocument(given))
}

type Report = {
  isDiagnosed: boolean
  statusDate: string | null
  unreliableTaskCount: number
  diagnosisStatuses: Array<{ taskUid: number; diagnosisStatus: string }>
  bottlenecks: Array<{ taskUid: number; delayContributionMinutes: number }>
  diagnosisBlockers: Array<{ causeType: string; stoppedTaskUids: number[] }>
}
// Spec: AM-19
const readReport = async (page: Page): Promise<Report> => {
  return (await page.evaluate(() => (window as any).grSchedulerAgentApi.readDelayDiagnosis())) as Report
}

const reportColumn = async (page: Page, heading: Words, name: string): Promise<string | null> =>
  page.evaluate(
    ({ report, heading, name }) => {
      const headings = [...document.querySelectorAll(report + ' thead th')].map((th) => (th.textContent ?? '').trim())
      const at = headings.findIndex((text) => text.startsWith(heading.en) || text.startsWith(heading.ja))
      if (at < 0) return null
      const lines = [...document.querySelectorAll(report + ' tbody tr')]
      const rows = [...new Set(lines.map((tr) => tr.getAttribute('data-row-at')))].map((rowAt) => lines.filter((tr) => tr.getAttribute('data-row-at') === rowAt))
      const row = rows.find((one) => one.map((tr) => tr.textContent ?? '').join('').includes(name))
      return row ? (row.flatMap((tr) => [...tr.querySelectorAll('td')])[at]?.textContent ?? '').trim() : null
    },
    { report: REPORT, heading, name },
  )

// Spec: FR-130, FR-131, FR-132, FR-133
test('SCN-58 UC-015 the viewer finds the untrustworthy numbers and the bottleneck with the delay diagnosis @UC-015.OK', async ({ page }) => {
  await open(page, LOOP_AND_BOTTLENECK)
  await enableAgentApi(page)
  await press(page, 'IC-107')
  const pushed = (await readReport(page)).bottlenecks.find((one) => one.taskUid === INTEGRATION_TEST)
  expect(Math.ceil((pushed?.delayContributionMinutes ?? 0) / MINUTES_PER_DAY), 'premise: Integration test pushes its successor out 5 working days').toBe(5)
  expect(await markerFills(page, BASIC), 'Basic design is drawn purple (?)').toContain(UNRELIABLE)
  expect(await markerFills(page, INTEGRATION_TEST), 'Integration test is drawn red (flame)').toContain(BOTTLENECK)
  expect(await markerFills(page, TEST_PARENT), 'the ancestor carries the bottleneck path mark (!!)').toContain(BOTTLENECK_PATH)
  await expect(page.locator(REPORT)).toHaveCount(1)
})

// Spec: FR-130
test('SCN-59 UC-015 GRS does not diagnose while no status date is placed @UC-015.RJ1', async ({ page }) => {
  const { statusDate: _statusDate, ...withoutStatusDate } = LOOP_AND_BOTTLENECK
  await open(page, withoutStatusDate)
  await press(page, 'IC-107')
  const drawn = await allMarkerFills(page)
  for (const color of DIAGNOSIS_ONLY) expect(drawn, 'no diagnosis mark is drawn').not.toContain(color)
  await expect(page.locator(REPORT + ' tbody tr')).toHaveCount(0)
  // Why: CR-870 (RW-4, IMPS-548) -- the summary says the run did not diagnose, with no date and no count.
  const notDiagnosed = wordOf('delayReportSummary', 'notDiagnosed')
  const unreliable = wordOf('delayReportSummary', 'unreliable')
  const summary = (await page.locator(REPORT).innerText()).replace(/\s+/g, ' ')
  expect([notDiagnosed.en, notDiagnosed.ja].some((said) => summary.includes(said)), 'the summary says no diagnosis was made').toBe(true)
  expect([unreliable.en, unreliable.ja].some((said) => summary.includes(said.replace('{count}', '0'))), 'no count beside it').toBe(false)
  const count = wordOf('delayReportSummary', 'count')
  const statuses = WORDS['delayReportStatuses'] as Array<{ text: Words }>
  for (const status of statuses) {
    for (const language of ['en', 'ja'] as const) {
      const said = count[language].replace('{status}', status.text[language]).replace('{count}', '0')
      expect(summary.includes(said), `no status count (${said})`).toBe(false)
    }
  }
})

// Spec: FR-131, FR-155
test('SCN-60 UC-015 nothing past the contradicting task is analyzed and the report shows the untrustworthy count @UC-015.OK', async ({ page }) => {
  await open(page, {
    ...LOOP_AND_BOTTLENECK,
    tasks: [
      ...LOOP_AND_BOTTLENECK.tasks.filter((task) => task.group === NAME.design),
      { uid: INTEGRATION_DESIGN, name: NAME.integrationDesign, group: NAME.design, start: '2027-01-08', finish: '2027-01-12', predecessors: [DETAILED] },
    ],
  })
  await press(page, 'IC-107')
  for (const uid of [BASIC, DETAILED, INTEGRATION_DESIGN]) expect(await markerFills(page, uid), 'task ' + uid + ' past the loop is purple').toContain(UNRELIABLE)
  expect(await reportColumn(page, findWord('DT-10'), NAME.integrationDesign), 'no estimated finish is placed past the loop (DT-10)').toBe('')
  const unreliable = wordOf('delayReportSummary', 'unreliable')
  const summary = (await page.locator(REPORT).innerText()).replace(/\s+/g, ' ')
  expect([unreliable.en, unreliable.ja].some((said) => summary.includes(said.replace('{count}', '3'))), 'the report shows 3 untrustworthy tasks').toBe(true)
})

// Spec: FR-132
test('SCN-61 UC-015 no red is drawn while every delay fits in the float of its successors @UC-015.OK', async ({ page }) => {
  await open(page, {
    groups: [NAME.design],
    statusDate: STATUS_DATE,
    leftEdgeDay: '2026-12-28',
    dayWidthPx: 40,
    tasks: [
      { uid: 1, name: NAME.basicDesign, group: NAME.design, start: '2027-01-05', finish: '2027-01-06' },
      { uid: 2, name: NAME.detailedDesign, group: NAME.design, start: '2027-01-25', finish: '2027-01-29', predecessors: [1] },
      { uid: 3, name: NAME.screenDesign, group: NAME.design, start: '2027-01-04', finish: '2027-01-06', actualStart: '2027-01-04', actualStop: '2027-01-05' },
      { uid: 4, name: NAME.integrationDesign, group: NAME.design, start: '2027-01-25', finish: '2027-01-27', predecessors: [3] },
    ],
  })
  await press(page, 'IC-107')
  await expect(page.locator(REPORT)).toHaveCount(1)
  expect(await allMarkerFills(page), 'no task is drawn red (flame)').not.toContain(BOTTLENECK)
  for (const uid of [1, 3]) expect(await markerFills(page, uid), 'the delay of task ' + uid + ' is drawn yellow (!)').toContain(DELAY)
})

// Spec: FR-134
test('SCN-62 UC-015 the diagnosis runs over the whole document without a Fit @UC-015.OK', async ({ page }) => {
  await open(page, {
    groups: [NAME.design],
    statusDate: STATUS_DATE,
    leftEdgeDay: '2026-12-28',
    dayWidthPx: 40,
    tasks: [
      { uid: 1, name: NAME.migrationPlan, group: NAME.design, start: '2026-10-05', finish: '2026-10-06' },
      { uid: 2, name: NAME.screenDesign, group: NAME.design, start: '2027-01-05', finish: '2027-01-06' },
    ],
  })
  const canvas = (await page.locator('[data-role="Schedule Canvas"]').boundingBox())!
  const away = await figureBox(page, 'task-1-plan')
  expect(away === null || away.x + away.w <= canvas.x || away.x >= canvas.x + canvas.width, 'premise: the migration plan lies outside the shown period').toBe(true)
  await press(page, 'IC-107')
  const rows = page.locator(REPORT + ' [data-table-pane="rows"]')
  await expect(rows).toContainText(NAME.migrationPlan)
  await expect(rows).toContainText(NAME.screenDesign)
})

// Spec: FR-134
test('SCN-63 UC-015 an AI reads the report as a value without the screen steps @UC-015.OK', async ({ page }) => {
  await open(page, LOOP_AND_BOTTLENECK)
  await enableAgentApi(page)
  const report = await readReport(page)
  expect(report.isDiagnosed).toBe(true)
  expect(report.statusDate?.slice(0, 10)).toBe(STATUS_DATE)
  const stateOf = (uid: number): string | undefined => report.diagnosisStatuses.find((one) => one.taskUid === uid)?.diagnosisStatus
  // Why: both tests are past their start without an actual start, and DT-1 puts an omission before a bottleneck.
  expect([stateOf(BASIC), stateOf(INTEGRATION_TEST), stateOf(TEST_PARENT)]).toEqual(['unreliable', 'omission', 'omission'])
  expect(report.bottlenecks.map((one) => one.taskUid), 'the bottleneck itself stays in its own list').toContain(INTEGRATION_TEST)
  await expect(page.locator(REPORT)).toHaveCount(0)
  await expect(page.locator('[data-icon="IC-107"]').first()).not.toHaveAttribute('data-pressed', 'true')
  const drawn = await allMarkerFills(page)
  for (const color of DIAGNOSIS_ONLY) expect(drawn, 'the screen draws no diagnosis mark').not.toContain(color)
})
