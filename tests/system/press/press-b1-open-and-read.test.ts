// File: press-b1-open-and-read.test: Press batch B1 on the shipped dist/index.html: opening and reading GRS JSON, MSPDI and single .html files, spec-only.
import { expect, test, type Page } from '@playwright/test'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readRepoFile } from '../../spec-files'
import { validateDocument } from '../../fixtures/grs-document'
import {
  APP_URL,
  HOST_STUB,
  VIEWPORT,
  answerConfirmation,
  enableAgentApi,
  icon,
  press,
  readDocument,
  readSample,
  savedFiles,
  settle,
  type GrsDocument,
} from '../../use-case/uc-harness'
import { minorAfter } from '../../fixtures/grs-json-version'

// Why: the version this build knows rides in the bundled startup template (FR-027); a newer minor is read by content.
const KNOWN_VERSION = String(JSON.parse(readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8')).grsJsonVersion)

type Words = { specTableRowId: string; text: { ja: string; en: string }; nextStep: { ja: string; en: string } }
const DICTIONARY = JSON.parse(readRepoFile(resolve('docs/spec/_source/display-words.json'), 'utf8')) as {
  reasons: Words[]
  invariants: Words[]
  holidaySettings: { part: string; text: { en: string } }[]
  differenceReview: { part: string; text: { en: string } }[]
}
const SCHEMA = JSON.parse(readRepoFile(resolve('docs/spec/_source/grs-document.schema.json'), 'utf8')) as {
  'x-grsChanges': { grsJsonVersion: string }[]
  properties: { documentSettings: { properties: Record<string, { default?: unknown }> } }
}
const PROMPT_EN = readRepoFile(resolve('docs/spec/_source/image-to-grs-json-prompt.en.md'), 'utf8')

// Spec: T-233, FR-038
const reason = (id: string): Words => {
  const found = DICTIONARY.reasons.find((one) => one.specTableRowId === id)
  if (found === undefined) throw new Error('the dictionary holds no ' + id)
  return found
}
// Spec: IMPS-1134
const invariant = (id: string): Words => {
  const found = DICTIONARY.invariants.find((one) => one.specTableRowId === id)
  if (found === undefined) throw new Error('the dictionary holds no ' + id)
  return found
}

const NOTIFICATIONS = '[data-role="Notification Area"]'
const IMPORT_REPORT = '[data-role="Import Report Dialog"]'
const OPEN_AS = '[data-role="Open As Dialog"]'
const CONFIRM = '[data-role="Confirmation Message"] [data-confirmation-answer="proceed"]'
const REVIEW = '[data-role="Difference Review Dialog"]'
const HOLIDAYS = '[data-role="Holiday Settings"]'

let page: Page
let base: GrsDocument
let groupId: string

// Why: some notifications leave by themselves (NT-5 "time"), so every text the two surfaces show is recorded as it appears.
const RECORDER = `(() => {
  window.__grsSeen = []
  const look = () => {
    for (const selector of ['[data-role="Notification Area"]', '[data-role="Import Report Dialog"]']) {
      const text = document.querySelector(selector)?.textContent ?? ''
      if (text !== '' && !window.__grsSeen.includes(text)) window.__grsSeen.push(text)
    }
  }
  new MutationObserver(look).observe(document.body, { childList: true, subtree: true, characterData: true })
})()`

const startRecorder = (): Promise<void> => page.evaluate(RECORDER)
const resetSeen = async (): Promise<void> => {
  if (!(await page.evaluate(() => Array.isArray((window as any).__grsSeen)))) await startRecorder()
  await page.evaluate(() => void ((window as any).__grsSeen.length = 0))
}
const seen = (): Promise<string> => page.evaluate(() => ((window as any).__grsSeen as string[]).join(' | '))
const shownNow = (): Promise<string> =>
  page.evaluate((selectors: string[]) => selectors.map((one) => document.querySelector(one)?.textContent ?? '').join(' | '), [NOTIFICATIONS, IMPORT_REPORT])

// Spec: NT-8
const dismissAll = async (): Promise<void> => {
  for (let i = 0; i < 12; i++) {
    const buttons = page.locator(`${NOTIFICATIONS} button[data-notification], ${IMPORT_REPORT} button`)
    if ((await buttons.count()) === 0) break
    await buttons.first().click()
    await settle(page)
  }
}

// Spec: IC-1, OP-3, OP-4
const openFile = async (name: string, text: string, choice: 'IC-71' | 'IC-72' = 'IC-71'): Promise<void> => {
  await page.evaluate((given) => void ((window as any).__grsNextOpen = given), { name, text })
  await press(page, 'IC-1')
  await page.waitForSelector(OPEN_AS, { timeout: 1_500 }).catch(() => undefined)
  if (await page.locator(OPEN_AS).count()) {
    await page.click(icon(choice, OPEN_AS))
    await page.waitForFunction((s) => document.querySelector(s.open) === null || document.querySelector(s.confirm) !== null, { open: OPEN_AS, confirm: CONFIRM })
  }
  if (await page.locator(CONFIRM).count()) await answerConfirmation(page, 'proceed')
  await settle(page)
}

// Spec: IC-2, T-024
const writeOut = async (format: string): Promise<{ name: string; text: string }> => {
  const before = (await savedFiles(page)).length
  await press(page, 'IC-2')
  await page.click('[data-role="Save As Dialog"] [data-format="' + format + '"]')
  await expect.poll(async () => (await savedFiles(page)).length).toBe(before + 1)
  await settle(page)
  return (await savedFiles(page))[before]!
}

// Why: after a page load the Agent API may already stand, and pressing IC-20 again would turn it off.
const ensureAgentApi = async (): Promise<void> => {
  if ((await page.evaluate(() => typeof (window as any).grSchedulerAgentApi)) !== 'object') await enableAgentApi(page)
}

const documentText = async (): Promise<string> => JSON.stringify(await readDocument(page))
const taskNames = async (): Promise<string[]> => ((await readDocument(page)).scheduleData.tasks ?? []).map((one) => String(one['name']))

// Spec: T-058, AT-157
const task = (uid: number, name: string, start: string, finish: string, more: Record<string, unknown> = {}): Record<string, unknown> => ({
  uid,
  name,
  start,
  finish,
  grs: { style: { taskShape: 'rectangle', fill: { color: { type: 'theme' } }, stroke: { color: { type: 'theme' }, widthPx: 1 } }, taskGroupId: groupId },
  ...more,
})

const documentWith = (tasks: Record<string, unknown>[], edit?: (d: any) => void): any => {
  const d = structuredClone(base) as any
  d.scheduleData.tasks = tasks
  d.scheduleData.highestIssuedUid = 1000
  edit?.(d)
  return d
}

// Why: a premise, not a check -- a document this test means to be conforming must pass the published schema.
const conforming = (d: unknown): string => {
  const checked = validateDocument(d)
  if (!checked.valid) throw new Error('premise: the built document breaks the schema: ' + checked.errors.slice(0, 5).join('; '))
  return JSON.stringify(d)
}

const MSPDI_NS = 'http://schemas.microsoft.com/project'
const CALENDAR =
  '<Calendars><Calendar><UID>1</UID><Name>Standard</Name><IsBaseCalendar>1</IsBaseCalendar><WeekDays>' +
  [1, 2, 3, 4, 5, 6, 7].map((day) => `<WeekDay><DayType>${day}</DayType><DayWorking>${day === 1 || day === 7 ? 0 : 1}</DayWorking></WeekDay>`).join('') +
  '</WeekDays></Calendar></Calendars>'
const mspdi = (tasks: string, given: { projectUid?: string; extra?: string; after?: string } = {}): string =>
  [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    `<Project xmlns="${MSPDI_NS}">`,
    '<SaveVersion>12</SaveVersion>',
    given.projectUid === undefined ? '' : `<UID>${given.projectUid}</UID>`,
    '<Name>Press plan</Name>',
    '<StartDate>2026-04-06T08:00:00</StartDate>',
    '<MinutesPerDay>480</MinutesPerDay>',
    '<CalendarUID>1</CalendarUID>',
    given.extra ?? '',
    CALENDAR,
    `<Tasks>${tasks}</Tasks>`,
    given.after ?? '',
    '</Project>',
  ].join('\n')
const mspdiTask = (uid: number, name: string, body = '<Start>2026-04-06T08:00:00</Start><Finish>2026-04-10T17:00:00</Finish><Duration>PT40H0M0S</Duration><DurationFormat>7</DurationFormat>'): string =>
  `<Task><UID>${uid}</UID><ID>${uid}</ID><Name>${name}</Name><OutlineNumber>${uid}</OutlineNumber><OutlineLevel>1</OutlineLevel>${body}<Milestone>0</Milestone><Summary>0</Summary></Task>`

// Spec: FR-067, IO-7
const withEmbedded = (html: string, content: string): string =>
  html.replace(/(<script[^>]*id="embedded-document"[^>]*>)[\s\S]*?(<\/script>)/, (_all, open: string, close: string) => open + content.replace(/<\//g, '<\\/') + close)

// Why: 'default' keeps one page per worker, yet a red row does not skip the rows after it as 'serial' would.
test.describe.configure({ mode: 'default' })

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000)
  page = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US' })
  await page.addInitScript(HOST_STUB)
  await page.goto(APP_URL)
  await page.waitForSelector('[data-role="Schedule Canvas"]')
  await settle(page)
  await startRecorder()
  await enableAgentApi(page)
  // Why: the empty document (SK-25, T-342) gives a small conforming GRS JSON to build the cases on.
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
  await page.keyboard.press('n')
  await settle(page)
  if (await page.locator(CONFIRM).count()) await answerConfirmation(page, 'proceed')
  base = JSON.parse((await writeOut('IO-2')).text) as GrsDocument
  groupId = String(base.scheduleData.taskGroups[0]!['id'])
})

test.afterAll(async () => {
  await page?.close()
})

test.beforeEach(async () => {
  test.setTimeout(90_000)
  await dismissAll()
  await resetSeen()
})

// Spec: FR-101, HS-6, U-58
test('DFC-574: the header names the file just opened, and after another file was written the next opened file replaces that name', async () => {
  await openFile('press-574-first.json', conforming(documentWith([task(1, 'First of 574', '2026-04-06T08:00:00', '2026-04-10T17:00:00')])))
  await expect(page.locator('[data-role="Opened File Name"]'), 'HS-6: the upper line does not name the opened file').toHaveText('press-574-first.json')
  const written = await writeOut('IO-2')
  await expect(page.locator('[data-role="Opened File Name"]'), 'SX-1: premise -- the written file is named').toHaveText(written.name)
  await openFile('press-574-second.json', conforming(documentWith([task(2, 'Second of 574', '2026-04-06T08:00:00', '2026-04-10T17:00:00')])))
  await expect(page.locator('[data-role="Opened File Name"]'), 'HS-6: the name of the written file stayed after another file was opened').toHaveText('press-574-second.json')
})

// Spec: OP-5, FR-023, NT-1, RS-25
test('DFC-656: a broken {"x": and an off-shape {"x":1} .json through IC-1 tell RS-25 with its next step and leave the document', async () => {
  for (const text of ['{"x":', '{"x":1}']) {
    await dismissAll()
    const before = await documentText()
    await openFile('press-656.json', text)
    const told = await shownNow()
    expect(told, `RS-25 is not told for ${text}; shown: ${told.slice(0, 300)}`).toContain(reason('RS-25').text.en)
    expect(told, `RS-25 has no next step for ${text}`).toContain(reason('RS-25').nextStep.en)
    expect(await documentText(), `the refused ${text} changed the document`).toBe(before)
  }
})

// Spec: FR-076, NT-1, RS-25
test('DFC-1261: a GRS JSON whose schedule data breaks the schema tells RS-25 with its next step and leaves the document', async () => {
  const before = await documentText()
  const offShape = documentWith([task(1, 'Uid as a word', '2026-04-06T08:00:00', '2026-04-10T17:00:00')], (d) => {
    d.scheduleData.tasks[0].uid = 'one'
  })
  await openFile('press-1261.json', JSON.stringify(offShape))
  const told = await shownNow()
  expect(told, `RS-25 is not told; shown: ${told.slice(0, 300)}`).toContain(reason('RS-25').text.en)
  expect(told, 'RS-25 has no next step').toContain(reason('RS-25').nextStep.en)
  expect(await documentText(), 'the refused file changed the document').toBe(before)
})

// Spec: FR-076, RS-25
test('DFC-2309: an off-shape GRS JSON {"x":1} opened through IC-1 tells RS-25 with its next step and leaves the document', async () => {
  const before = await documentText()
  await openFile('press-2309.json', '{"x":1}')
  const told = await shownNow()
  expect(told, `RS-25 is not told; shown: ${told.slice(0, 300)}`).toContain(reason('RS-25').text.en)
  expect(told, 'RS-25 has no next step').toContain(reason('RS-25').nextStep.en)
  expect(await documentText(), 'the refused file changed the document').toBe(before)
})

// Spec: FR-023, T-220, IMPS-1134, OP-5
test('DFC-922: a GRS JSON with a repeated task uid, or a reference to no task group, is refused with the words of the broken T-220 row', async () => {
  const scenes = [
    { row: 'IV-1', d: documentWith([task(1, 'Twin A', '2026-04-06T08:00:00', '2026-04-10T17:00:00'), task(1, 'Twin B', '2026-04-13T08:00:00', '2026-04-17T17:00:00')]) },
    {
      row: 'IV-2',
      d: documentWith([task(1, 'Points nowhere', '2026-04-06T08:00:00', '2026-04-10T17:00:00')], (d) => {
        d.scheduleData.tasks[0].grs.taskGroupId = '5c000000-0000-4000-8000-00000000dead'
      }),
    },
  ]
  for (const { row, d } of scenes) {
    await dismissAll()
    const before = await documentText()
    await openFile(`press-922-${row}.json`, JSON.stringify(d))
    const told = await shownNow()
    expect(told, `${row}: the broken row is not told; shown: ${told.slice(0, 300)}`).toContain(invariant(row).text.en)
    expect(told, `${row}: no next step`).toContain(invariant(row).nextStep.en)
    expect(told, `${row}: the refusal was folded into RS-15`).not.toContain(reason('RS-15').text.en)
    expect(await documentText(), `${row}: the refused file opened`).toBe(before)
  }
})

// Spec: FR-073, IMPS-1003, RS-63
test('DFC-842: a GRS JSON of a newer format version with nothing unread opens and tells RS-63', async () => {
  const newer = documentWith([task(1, 'From a newer build', '2026-04-06T08:00:00', '2026-04-10T17:00:00')], (d) => {
    d.grsJsonVersion = minorAfter(KNOWN_VERSION)
  })
  await openFile('press-842.json', JSON.stringify(newer))
  expect(await taskNames(), 'IMPS-1002: the newer document did not open').toEqual(['From a newer build'])
  await expect.poll(seen, { timeout: 5_000, message: 'IMPS-1003: the newer document opened silently (no RS-63)' }).toContain(reason('RS-63').text.en)
})

// Spec: OP-6, IX-3, FR-024, IMPS-1314
test('DFC-841: unknown and missing documentSettings keys do not refuse the open, and the written GRS JSON keeps to its own schema', async () => {
  const d = documentWith([task(1, 'Settings of 841', '2026-04-06T08:00:00', '2026-04-10T17:00:00')], (d) => {
    d.documentSettings = { ...d.documentSettings, taskLevelOfDetailReadablePx: 12 }
    delete d.documentSettings.dayWidthPx
  })
  await openFile('press-841.json', JSON.stringify(d))
  expect(await taskNames(), 'IMPS-1314: the document was refused for its documentSettings keys').toEqual(['Settings of 841'])
  const written = JSON.parse((await writeOut('IO-2')).text) as GrsDocument
  expect(Object.keys(written.documentSettings ?? {}), 'OP-6: the unknown key was written back').not.toContain('taskLevelOfDetailReadablePx')
  expect(validateDocument(written).errors, 'FR-024: the written GRS JSON breaks its own schema').toEqual([])
  const fallback = SCHEMA.properties.documentSettings.properties['dayWidthPx']?.default
  const read = (await readDocument(page)).documentSettings['dayWidthPx']
  expect(read, 'OP-6: the missing key was not filled with its default').toBe(fallback)
})

// Spec: FR-068, IMPS-1306
test('DFC-920: a GRS JSON in the free colour mode the image prompt allows opens through IC-1 and draws the bar in that colour', async () => {
  expect(PROMPT_EN, 'premise: the prompt allows the custom colour form').toContain('{"type": "custom", "light": {"hexColor": "#rrggbb"} }')
  const custom = (hex: string): unknown => ({ type: 'custom', light: { hexColor: hex } })
  const d = documentWith([task(1, 'Free colour', '2026-04-06T08:00:00', '2026-04-10T17:00:00')], (d) => {
    d.scheduleData.tasks[0].grs.style = { taskShape: 'rectangle', fill: { color: custom('#ff8800') }, stroke: { color: { type: 'palette', name: 'blue' }, widthPx: 1 } }
    d.scheduleData.taskGroups[0].style = { color: custom('#3366cc') }
  })
  await openFile('press-920.json', conforming(d))
  const told = await shownNow()
  expect(told, 'the free colour was refused').not.toContain(reason('RS-25').text.en)
  expect(await taskNames(), 'the free colour document did not open').toEqual(['Free colour'])
  const fills = await page.evaluate(() => {
    const out: string[] = []
    for (const root of document.querySelectorAll('[data-figure="task-1-plan"]')) for (const one of [root, ...root.querySelectorAll('*')]) out.push(getComputedStyle(one).fill)
    return out
  })
  expect(fills, 'the bar is not drawn in the colour the file gave').toContain('rgb(255, 136, 0)')
})

// Spec: OP-12, FR-087
test('DFC-3772: a file named plan.JSON (upper-case extension) opens as GRS JSON and is not refused with RS-11', async () => {
  await openFile('plan-3772.JSON', conforming(documentWith([task(1, 'Upper case extension', '2026-04-06T08:00:00', '2026-04-10T17:00:00')])))
  const told = await shownNow()
  expect(told, 'OP-12: the upper-case extension was refused').not.toContain(reason('RS-11').text.en)
  expect(await taskNames(), 'OP-12: plan.JSON did not open').toEqual(['Upper case extension'])
})

// Spec: FR-341, IMPS-934, IMPS-937, RS-50
test('DFC-1795: a task whose start is an empty string is dropped, the rest is taken in and the Import Report Dialog names it', async () => {
  const d = documentWith([task(1, 'Empty start', '', '2026-04-10T17:00:00'), task(2, 'Kept task', '2026-04-06T08:00:00', '2026-04-10T17:00:00')])
  await openFile('press-1795.json', JSON.stringify(d))
  expect(await taskNames(), 'FR-341: the document was not taken in without the dropped row').toEqual(['Kept task'])
  const report = await page.locator(IMPORT_REPORT).innerText().catch(() => '')
  expect(report, `IMPS-937: the Import Report Dialog does not tell RS-50; shown: ${report.slice(0, 300)}`).toContain(reason('RS-50').text.en)
  expect(report, 'IMPS-937: the dropped task is not named').toContain('Empty start')
})

// Spec: FR-341, IMPS-1317, IV-14, T-214
test('DFC-3491: a task dated far outside the accepted range is dropped and named, and the open does not stop on a failure', async () => {
  const d = documentWith([task(1, 'Year 75 start', '0075-03-03T08:00:00', '2026-04-10T17:00:00'), task(2, 'In range', '2026-04-06T08:00:00', '2026-04-10T17:00:00')])
  await openFile('press-3491.json', JSON.stringify(d))
  const told = await shownNow()
  expect(told, 'the open stopped on an unexpected failure (RS-75)').not.toContain(reason('RS-75').text.en)
  expect(told, 'the open stopped on an unexpected failure (RS-15)').not.toContain(reason('RS-15').text.en)
  expect(await taskNames(), 'FR-341: the out-of-range row was not dropped with the rest taken in').toEqual(['In range'])
  const report = await page.locator(IMPORT_REPORT).innerText().catch(() => '')
  expect(report, `IMPS-937: the dropped task is not told; shown: ${report.slice(0, 300)}`).toContain(reason('RS-50').text.en)
  expect(report, 'IMPS-937: the dropped task is not named').toContain('Year 75 start')
})

// Spec: FR-076, IMPS-1135, RS-81, FR-012
test('DFC-2310: a file holding a task with no start and no finish tells RS-81 with its next step until OK, not RS-15, and leaves the document', async () => {
  const before = await documentText()
  const noDates = mspdiTask(52, 'No dates', '<Duration>PT40H0M0S</Duration><DurationFormat>7</DurationFormat>')
  await openFile('press-2310.xml', mspdi(mspdiTask(51, 'Has dates') + noDates))
  // Why: NT-1 "show" stays until OK; a notification that leaves by time would be gone after this wait.
  await page.waitForTimeout(6_000)
  const told = await shownNow()
  expect(told, `RS-81 is not standing; shown: ${told.slice(0, 300)}`).toContain(reason('RS-81').text.en)
  expect(told, 'RS-81 has no next step').toContain(reason('RS-81').nextStep.en)
  expect(told, 'the refusal was folded into RS-15').not.toContain(reason('RS-15').text.en)
  expect(await documentText(), 'the refused file changed the document').toBe(before)
})

// Spec: FR-054, IMPS-765, IV-14, EX-4
test('DFC-2453: a time with seconds opens without refusal, and an unedited save keeps the original string', async () => {
  const d = documentWith([task(1, 'Seconds of 2453', '2026-01-05T08:00:30', '2026-01-09T17:00:00')])
  await openFile('press-2453.json', JSON.stringify(d))
  const told = await shownNow()
  expect(told, 'IMPS-765: the time with seconds was refused').not.toContain(reason('RS-25').text.en)
  expect(told, 'IMPS-765: the time with seconds was refused as IV-14').not.toContain(invariant('IV-14').text.en)
  expect(await taskNames(), 'IMPS-765: the document did not open').toEqual(['Seconds of 2453'])
  const written = JSON.parse((await writeOut('IO-2')).text) as GrsDocument
  expect(written.scheduleData.tasks[0]?.['start'], 'IMPS-765: the unedited value lost its original string').toBe('2026-01-05T08:00:30')
})

// Spec: FR-054, IMPS-767, FR-012, EX-9
test('DFC-2455: date-only strings read as the first and last working moments, so three weekdays are 3 days long and 100 percent done', async () => {
  const d = documentWith([task(1, 'Dates only', '2026-01-05', '2026-01-07', { actualStart: '2026-01-05', actualFinish: '2026-01-07' })])
  await openFile('press-2455.json', JSON.stringify(d))
  const read = await readDocument(page)
  expect(read.scheduleData.tasks.map((one) => one['name']), 'premise: the date-only document opened').toEqual(['Dates only'])
  expect(read.scheduleData.tasks[0]?.['percentComplete'], 'FR-012 / IMPS-767: the percent complete is not 100').toBe(100)
  const xml = (await writeOut('IO-1')).text
  const block = /<Task>(?:(?!<\/Task>)[\s\S])*?<Name>Dates only<\/Name>[\s\S]*?<\/Task>/.exec(xml)?.[0] ?? ''
  expect(/<Duration>([^<]*)<\/Duration>/.exec(block)?.[1], 'IMPS-767: the plan is not three working days (PT24H0M0S)').toBe('PT24H0M0S')
  expect(/<ActualDuration>([^<]*)<\/ActualDuration>/.exec(block)?.[1], 'IMPS-767: the actual is not three working days (PT24H0M0S)').toBe('PT24H0M0S')
})

// Spec: FX-1, S-518, S-519
test('DFC-2190: a document whose fit span is reversed opens with the last day moved to the first day', async () => {
  const d = documentWith([task(1, 'Reversed span', '2026-04-06T08:00:00', '2026-04-10T17:00:00')], (d) => {
    d.documentSettings = { ...d.documentSettings, fitDayRange: { type: 'fixed', firstDay: '2026-04-10', lastDay: '2026-04-02' } }
  })
  await openFile('press-2190.json', JSON.stringify(d))
  const read = await readDocument(page)
  expect(read.scheduleData.tasks.map((one) => one['name']), 'FX-1: the reversed span refused the document').toEqual(['Reversed span'])
  expect(read.documentSettings['fitDayRange'], 'FX-1: the reversed span was not brought to one day').toEqual({ type: 'fixed', firstDay: '2026-04-10', lastDay: '2026-04-10' })
})

// Spec: OP-6, S-518, S-519
test('DFC-2228: a GRS JSON without the fit span key opens and reads the span as having no days', async () => {
  const d = documentWith([task(1, 'No span key', '2026-04-06T08:00:00', '2026-04-10T17:00:00')], (d) => {
    delete d.documentSettings.fitDayRange
  })
  await openFile('press-2228.json', JSON.stringify(d))
  const read = await readDocument(page)
  expect(read.scheduleData.tasks.map((one) => one['name']), 'OP-6: the document without the key did not open').toEqual(['No span key'])
  const span = (read.documentSettings['fitDayRange'] ?? {}) as Record<string, unknown>
  expect([span['firstDay'], span['lastDay']], 'OP-6: the missing span was not left without days').toEqual([undefined, undefined])
})

// Spec: FR-027, OP-1
test('DFC-2880: the shipped sample Three-Year Product Plan.json opens through IC-1 without RS-25 and shows its title and rows', async () => {
  await openFile('Three-Year Product Plan.json', readSample('Three-Year Product Plan.json'))
  const told = await shownNow()
  expect(told, 'the shipped sample was refused').not.toContain(reason('RS-25').text.en)
  await expect(page.locator('[data-role="Project Title"]'), 'the sample title is not shown').toContainText('Three-Year Product Plan')
  expect((await readDocument(page)).scheduleData.tasks.length, 'the sample rows did not come in').toBeGreaterThan(0)
})

// Spec: FR-073, DR-4, FR-024
test('DFC-2950: a GRS JSON written by this build carries the version of the last row of the schema change ledger', async () => {
  const ledger = SCHEMA['x-grsChanges']
  const last = ledger[ledger.length - 1]!.grsJsonVersion
  expect(last, 'premise: the last ledger row holds a semver version (CR-905), newer than every pre-release instant').toMatch(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/)
  const written = JSON.parse((await writeOut('IO-2')).text) as { grsJsonVersion: string }
  expect(written.grsJsonVersion, 'DR-4: the written version is not the last ledger row').toBe(last)
})

// Spec: FR-057, EX-4, AT-1
test('DFC-1055: an MSPDI whose Project UID is nine emoji opens, saves as GRS JSON, and that GRS JSON opens again without RS-25', async () => {
  const emoji = '\u{1F600}'.repeat(9)
  await openFile('press-1055.xml', mspdi(mspdiTask(51, 'Emoji project'), { projectUid: emoji }))
  expect(await taskNames(), 'premise: the MSPDI opened').toEqual(['Emoji project'])
  const saved = await writeOut('IO-2')
  await dismissAll()
  await openFile('press-1055-again.json', saved.text)
  const told = await shownNow()
  expect(told, 'AT-1: the saved GRS JSON was refused').not.toContain(reason('RS-25').text.en)
  const read = await readDocument(page)
  expect(read.scheduleData.project['uid'], 'AT-1: the reopened project id differs').toBe(emoji)
  expect(read.scheduleData.tasks.map((one) => one['name'])).toEqual(['Emoji project'])
})

// Spec: SK-11, FR-060, SX-2, FR-096
test('DFC-720: Ctrl+S on a document opened from MSPDI writes GRS JSON and never writes back to the .xml', async () => {
  await openFile('press-720.xml', mspdi(mspdiTask(51, 'From MSPDI 720')))
  expect(await taskNames(), 'premise: the MSPDI opened').toEqual(['From MSPDI 720'])
  const renamed = await page.evaluate(() => {
    const api = (window as any).grSchedulerAgentApi
    return api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'editTask', taskUid: 51, set: { name: 'Edited 720' } }] }).isAccepted
  })
  expect(renamed, 'premise: the edit was accepted').toBe(true)
  const before = (await savedFiles(page)).length
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
  await page.keyboard.press('Control+s')
  await expect.poll(async () => (await savedFiles(page)).length, { message: 'SK-11 wrote nothing' }).toBeGreaterThan(before)
  const written = (await savedFiles(page)).slice(before)
  expect(written.map((one) => one.name), 'SK-11 wrote back to the opened .xml').not.toContain('press-720.xml')
  for (const one of written) {
    expect(one.text.trimStart().startsWith('{'), `SK-11 wrote ${one.name} in a format that is not GRS JSON`).toBe(true)
    expect(JSON.parse(one.text).scheduleData.tasks.map((t: any) => t.name)).toContain('Edited 720')
  }
})

// Spec: EX-3, EX-6, RS-77, RS-15, RS-96, IMPS-2022, SCN-76, IMPS-1126
test('DFC-557: MSPDI reading and writing tell what the reader and writer report -- an unreadable file (RS-96), a progress edit on a file with work (RS-77), no free slope frame (RS-15)', async () => {
  const before = await documentText()
  await openFile('press-557-broken.xml', '<?xml version="1.0"?><Project xmlns="http://schemas.microsoft.com/project"><Tasks><Task></Project>')
  const toldBroken = await shownNow()
  // Why: IMPS-2022 tells a file that is not closed XML with RS-96 and the schema names, and SCN-76 says RS-15 is not shown.
  expect(toldBroken, `the unreadable MSPDI was not told with RS-96; shown: ${toldBroken.slice(0, 300)}`).toContain(reason('RS-96').text.en)
  expect(toldBroken, 'IMPS-2022: RS-96 names the MSPDI schemas GRS reads').toContain(reason('RS-96').nextStep.en)
  expect(toldBroken, 'SCN-76: the unreadable MSPDI is not told with RS-15').not.toContain(reason('RS-15').text.en)
  expect(await documentText(), 'the unreadable file changed the document').toBe(before)
  await dismissAll()
  const withWork = mspdiTask(51, 'Work task', '<Start>2026-04-06T08:00:00</Start><Finish>2026-04-10T17:00:00</Finish><Duration>PT40H0M0S</Duration><DurationFormat>7</DurationFormat><Work>PT40H0M0S</Work>')
  await openFile('press-557-work.xml', mspdi(withWork))
  expect(await taskNames(), 'premise: the MSPDI with work opened').toEqual(['Work task'])
  const progressed = await page.evaluate(() => {
    const api = (window as any).grSchedulerAgentApi
    return JSON.stringify(api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'setTaskProgressStatus', taskUid: 51, progressStatus: 'finished', actualStart: '2026-04-06T08:00:00', actualFinish: '2026-04-10T17:00:00' }] }))
  })
  expect(progressed, 'premise: the progress edit was accepted').toContain('"isAccepted":true')
  await dismissAll()
  await resetSeen()
  const workXml = (await writeOut('IO-1')).text
  expect(/<Work>PT40H0M0S<\/Work>/.test(workXml), 'EX-3: the work was not kept as imported').toBe(true)
  await expect.poll(seen, { timeout: 5_000, message: 'EX-3: RS-77 was not told after the write' }).toContain(reason('RS-77').text.en)
  await dismissAll()
  const frame = (fieldId: number, name: string, alias: string): string =>
    `<ExtendedAttribute><FieldID>${fieldId}</FieldID><FieldName>${name}</FieldName><ElemType>20</ElemType><CFType>5</CFType><Alias>${alias}</Alias></ExtendedAttribute>`
  const held = `<ExtendedAttributes>${frame(188743767, 'Number1', 'theirOne')}${frame(188743768, 'Number2', 'theirTwo')}</ExtendedAttributes>`
  await openFile('press-557-frames.xml', mspdi(mspdiTask(51, 'Slope task'), { extra: held }))
  expect(await taskNames(), 'premise: the MSPDI with held frames opened').toEqual(['Slope task'])
  const sloped = await page.evaluate(() => {
    const api = (window as any).grSchedulerAgentApi
    return api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'editTask', taskUid: 51, set: { grs: { startSlopeElapsedMinutes: 2880 } } }] }).isAccepted
  })
  expect(sloped, 'premise: the slope edit was accepted').toBe(true)
  await dismissAll()
  await resetSeen()
  const frameXml = (await writeOut('IO-1')).text
  expect(frameXml, 'EX-6: the frames of the import source were overwritten').toContain('theirOne')
  expect(frameXml, 'EX-6: the frames of the import source were overwritten').toContain('theirTwo')
  expect(frameXml, 'EX-6: no free frame, yet the slope was written').not.toContain('startSlopeElapsedMinutes')
  await expect.poll(seen, { timeout: 5_000, message: 'EX-6: the slope that was not written was not told (RS-15)' }).toContain(reason('RS-15').text.en)
})

// Spec: AT-82, WC-4, WC-5, FR-088
test('DFC-1961: the shipped MSPDI sample opens with its one-off exception days editable in the Holiday Settings and no repeat notification', async () => {
  const xml = readSample('sample-small-website-renewal.en.xml')
  await openFile('sample-small-website-renewal.en.xml', xml)
  const told = await shownNow()
  expect(told, `a notification was raised on reading the sample; shown: ${told.slice(0, 300)}`).not.toContain(reason('RS-15').text.en)
  await dismissAll()
  await press(page, 'IC-132')
  await expect(page.locator(HOLIDAYS), 'premise: the Holiday Settings did not open').toHaveCount(1)
  const repeating = DICTIONARY.holidaySettings.find((one) => one.part === 'repeating')!.text.en
  const shown = await page.locator(HOLIDAYS).innerText()
  expect(shown, 'AT-82 / WC-5: a one-off exception day of the sample is shown as repeating').not.toContain(repeating)
  const exceptions = (xml.match(/<Exception>/g) ?? []).length
  const editable = await page.locator(`${HOLIDAYS} input[type="date"], ${HOLIDAYS} [data-holiday-list] input`).count()
  expect(editable, `WC-4: the ${exceptions} exception days have no editable fields`).toBeGreaterThanOrEqual(exceptions)
  await page.keyboard.press('Escape')
  await settle(page)
})

// Spec: MG-3, U-61, FR-056
test('DFC-3773: a merge whose two incoming tasks land on one current task, one by origin and one by UID, stops and asks with the origin note', async () => {
  const origin = { sourceProjectUid: 'P3773', sourceTaskUid: 7, importSessionId: '5c000000-0000-4000-8000-000000003773', mspdiImportCountWhenLastIncluded: 1 }
  const current = documentWith([task(10, 'Alpha', '2026-04-06T08:00:00', '2026-04-10T17:00:00')], (d) => {
    d.scheduleData.tasks[0].grs.importOrigin = origin
    d.scheduleData.mspdiImportCount = 1
    d.scheduleData.lastMspdiImport = { importedAt: '2026-04-01T00:00:00Z', fileName: 'wbs-3773.xml' }
  })
  await openFile('press-3773-current.json', conforming(current))
  expect(await taskNames(), 'premise: the current document opened').toEqual(['Alpha'])
  const before = await documentText()
  await openFile('wbs-3773.xml', mspdi(mspdiTask(7, 'Seven') + mspdiTask(10, 'Ten'), { projectUid: 'P3773' }), 'IC-72')
  await expect(page.locator(REVIEW), 'MG-3: the merge did not stop to ask').toHaveCount(1)
  const note = DICTIONARY.differenceReview.find((one) => one.part === 'originMatchNote')!.text.en
  const [head, tail] = note.split('{name}') as [string, string]
  const review = await page.locator(REVIEW).innerText()
  expect(review.includes(head) && review.includes(tail), `MG-3: the origin note is not shown; shown: ${review.slice(0, 400)}`).toBe(true)
  expect(await documentText(), 'MG-3: the merge changed the document before the answer').toBe(before)
  await page.keyboard.press('Escape')
  await settle(page)
})

// Spec: FR-067, IMPS-1074, IMPS-1075, RS-67
test('DFC-1358: a single .html written through IO-7 opens through IC-1, and an .html with no container is refused with RS-67', async () => {
  await openFile('press-1358.json', conforming(documentWith([task(1, 'Rides in html', '2026-04-06T08:00:00', '2026-04-10T17:00:00'), task(2, 'Second rider', '2026-04-13T08:00:00', '2026-04-17T17:00:00')])))
  const html = await writeOut('IO-7')
  await openFile('press-1358-empty.json', conforming(documentWith([task(3, 'Placeholder', '2026-04-06T08:00:00', '2026-04-10T17:00:00')])))
  await openFile(html.name, html.text)
  expect(await taskNames(), 'IMPS-1074: the written .html did not open through IC-1').toEqual(['Rides in html', 'Second rider'])
  await dismissAll()
  const before = await documentText()
  await openFile('press-1358-other.html', '<!doctype html><html><body><p>not GRS</p></body></html>')
  const told = await shownNow()
  expect(told, `IMPS-1075: RS-67 is not told; shown: ${told.slice(0, 300)}`).toContain(reason('RS-67').text.en)
  expect(await documentText(), 'IMPS-1075: the .html without containers changed the document').toBe(before)
})

// Spec: FR-067, IMPS-1071, RS-67, BT-1
test('DFC-1425: an .html with two document containers tells RS-67, not RS-15, through IC-1 and at start-up', async () => {
  const html = await writeOut('IO-7')
  const container = /<script[^>]*id="embedded-document"[^>]*>[\s\S]*?<\/script>/.exec(html.text)?.[0] ?? ''
  expect(container, 'premise: the written .html holds no document container').not.toBe('')
  const twice = html.text.replace('</body>', container + '</body>')
  await openFile('press-1425.html', twice)
  const told = await shownNow()
  expect(told, `IMPS-1071: RS-67 is not told through IC-1; shown: ${told.slice(0, 300)}`).toContain(reason('RS-67').text.en)
  expect(told, 'IMPS-1071: RS-15 was told').not.toContain(reason('RS-15').text.en)
  const path = join(mkdtempSync(join(tmpdir(), 'grs-press-b1-')), 'press-1425.html')
  writeFileSync(path, twice)
  await page.goto(pathToFileURL(path).href)
  await page.waitForSelector('[data-role="Schedule Canvas"]')
  await settle(page)
  const atStart = await shownNow()
  expect(atStart, `IMPS-1071: RS-67 is not told at start-up; shown: ${atStart.slice(0, 300)}`).toContain(reason('RS-67').text.en)
  expect(atStart, 'IMPS-1071: RS-15 was told at start-up').not.toContain(reason('RS-15').text.en)
})

// Spec: FR-023, BT-1, IMPS-1134, T-220
test('DFC-3631: a single .html that embeds a document breaking T-220 is checked at start-up and refused with the words of the broken row', async () => {
  await page.goto(APP_URL)
  await page.waitForSelector('[data-role="Schedule Canvas"]')
  await settle(page)
  const html = await writeOut('IO-7')
  const folder = mkdtempSync(join(tmpdir(), 'grs-press-b1-'))
  // Why: the same document with distinct uids is the control -- it must open, so a refusal below is the broken row alone.
  const sound = documentWith([task(1, 'Embedded sound A', '2026-04-06T08:00:00', '2026-04-10T17:00:00'), task(2, 'Embedded sound B', '2026-04-13T08:00:00', '2026-04-17T17:00:00')])
  writeFileSync(join(folder, 'press-3631-sound.html'), withEmbedded(html.text, conforming(sound)))
  await page.goto(pathToFileURL(join(folder, 'press-3631-sound.html')).href)
  await page.waitForSelector('[data-role="Schedule Canvas"]')
  await settle(page)
  await ensureAgentApi()
  expect(await taskNames(), 'premise: the control .html did not open its embedded document').toEqual(['Embedded sound A', 'Embedded sound B'])
  const broken = documentWith([task(1, 'Embedded twin A', '2026-04-06T08:00:00', '2026-04-10T17:00:00'), task(1, 'Embedded twin B', '2026-04-13T08:00:00', '2026-04-17T17:00:00')])
  const path = join(folder, 'press-3631.html')
  writeFileSync(path, withEmbedded(html.text, JSON.stringify(broken)))
  await page.goto(pathToFileURL(path).href)
  await page.waitForSelector('[data-role="Schedule Canvas"]')
  await settle(page)
  const told = await shownNow()
  expect(told, `BT-1 / IMPS-1134: the broken row IV-1 is not told at start-up; shown: ${told.slice(0, 300)}`).toContain(invariant('IV-1').text.en)
  await ensureAgentApi()
  const names = await taskNames()
  expect(names, 'FR-023: the embedded document that breaks IV-1 was opened').not.toContain('Embedded twin A')
})
