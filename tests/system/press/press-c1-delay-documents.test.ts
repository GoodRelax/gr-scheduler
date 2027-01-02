// File: press-c1-delay-documents.test: Press (prebeta 2026-12): ledger rows at jissoku-machi pressed on the shipped build dist/index.html. Spec-only.

import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { VIEWPORT, enableAgentApi, launch, nextPaint, openByDrop, readDocument, readSample, settle } from '../../use-case/uc-harness'
import { bare, specTable } from '../../contract/spec-table'
import { grsJsonFileOf, heldDocumentOf } from '../../fixtures/grs-json-file-document'

test.describe.configure({ mode: 'serial', timeout: 180_000 })


const roleOf = (id: string): string => `[data-role="${bare(specTable('T-103').rows.find((one) => one.id === id)?.cells[0] ?? '')}"]`
const REPORT = roleOf('U-66')
const PANEL = roleOf('U-25')

type Words = { readonly ja: string; readonly en: string }
const WORDS = JSON.parse(readFileSync(resolve('docs/spec/_source/display-words.json'), 'utf8')) as Record<string, unknown>
const wordOf = (group: string, key: string): Words => {
  const list = WORDS[group] as readonly Record<string, any>[] | undefined
  const found = (list ?? []).find((one) => one['part'] === key || one['specTableRowId'] === key || one['line'] === key || one['name'] === key)
  const words = (found?.['text'] ?? found?.['label'] ?? found?.['heading']) as Words | undefined
  if (words === undefined) throw new Error(`the dictionary has no ${group}/${key}`)
  return words
}
const anyWordOf = (key: string): Words => {
  for (const group of Object.keys(WORDS)) {
    const list = WORDS[group]
    if (!Array.isArray(list)) continue
    const found = list.find((one: Record<string, any>) => one['part'] === key)
    if (found !== undefined) return (found['text'] ?? found['label']) as Words
  }
  throw new Error(`the dictionary has no part ${key}`)
}
const headOf = (pattern: string): string => pattern.split('{')[0] ?? pattern
const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// Why: a dictionary pattern with {slots} read back from the screen, each slot one lazy run.
const patternOf = (pattern: string): RegExp => new RegExp('^' + pattern.split(/\{[a-z]+\}/i).map(escaped).join('(.+?)') + '$')

const statusJa = (id: string): string => wordOf('delayReportStatuses', id).ja
const aspectJa = (id: string): string => wordOf('delayReportAspects', id).ja

// Spec: T-236
const lightColorOf = (id: string): string => {
  const row = specTable('T-236').rows.find((one) => one.id === id)
  const hex = /#([0-9a-f]{6})/i.exec(row?.by['\u660e\u308b\u3044\u30c6\u30fc\u30de'] ?? '')?.[1] ?? ''
  if (hex === '') throw new Error('T-236 has no light color for ' + id)
  const at = (from: number): number => parseInt(hex.slice(from, from + 2), 16)
  return `rgb(${at(0)}, ${at(2)}, ${at(4)})`
}


// Why: the sample GRS JSON gives the envelope; tasks, rows and the status date are each row's own.
const SAMPLE = heldDocumentOf(JSON.parse(readSample('Three-Year Product Plan.json'))) as Record<string, any>

interface Row {
  readonly name: string
  readonly parent?: string
}
interface Task {
  readonly uid: number
  readonly name: string
  readonly row: string
  readonly start: string
  readonly finish?: string
  readonly milestone?: boolean
  readonly actualStart?: string
  readonly actualFinish?: string
  readonly actualStop?: string
  readonly plannedResume?: string
  readonly parent?: number
  // Why: [predecessorUid, MSPDI link type (0 FF, 1 FS, 2 SF, 3 SS), linkLag in tenths of a minute]
  readonly links?: readonly (readonly [number, number?, number?])[]
}
interface Plan {
  readonly rows: readonly Row[]
  readonly tasks: readonly Task[]
  readonly statusDate: string
  readonly leftEdgeDay: string
  readonly timeShown?: boolean
}

const rowId = (index: number): string => `5c100000-0000-4000-8000-${String(900000 + index).padStart(12, '0')}`
// Why: a bare day opens at 08:00 and closes at 17:00 (T-350 WT-1 .. WT-4); a full stamp is kept as given.
const opening = (day: string): string => (day.includes('T') ? day : `${day}T08:00:00`)
const closing = (day: string): string => (day.includes('T') ? day : `${day}T17:00:00`)

const documentOf = (plan: Plan): string => {
  const theme = { type: 'theme' }
  const idOf = (name: string): string => rowId(plan.rows.findIndex((one) => one.name === name))
  const source = SAMPLE['scheduleData'] as Record<string, any>
  const { statusDate: _statusDate, ...project } = source['project'] as Record<string, unknown>
  const calendars = (source['calendars'] as Record<string, unknown>[]).map(({ exceptions: _exceptions, ...calendar }) => calendar)
  const tasks = plan.tasks.map((task) => {
    const milestone = task.milestone === true
    return {
      uid: task.uid,
      name: task.name,
      start: milestone ? closing(task.start) : opening(task.start),
      finish: milestone ? closing(task.start) : closing(task.finish ?? task.start),
      milestone,
      ...(task.actualStart === undefined ? {} : { actualStart: milestone ? closing(task.actualStart) : opening(task.actualStart) }),
      ...(task.actualFinish === undefined ? {} : { actualFinish: closing(task.actualFinish) }),
      ...(task.actualStop === undefined ? {} : { actualStop: closing(task.actualStop) }),
      // Why: T-019 gives a started, unfinished task its actualStop; a plan line without one has just started (PA-2).
      ...(task.actualStop !== undefined || task.actualStart === undefined || task.actualFinish !== undefined || milestone ? {} : { actualStop: opening(task.actualStart) }),
      ...(task.plannedResume === undefined ? {} : { plannedResume: opening(task.plannedResume), isSuspended: true }),
      ...(task.parent === undefined ? {} : { parentTaskUid: task.parent }),
      ...(task.links === undefined
        ? {}
        : {
            predecessorLinks: task.links.map(([predecessorUid, type = 1, lag = 0]) => (lag === 0 ? { predecessorUid, type } : { predecessorUid, type, linkLag: lag, lagFormat: 7 })),
          }),
      siblingIndex: plan.tasks.filter((other) => other.uid < task.uid && other.parent === task.parent).length,
      grs: {
        style: milestone
          ? { milestoneShape: 'diamond', fill: { color: theme, opacityPercent: 100 }, stroke: { color: theme, opacityPercent: 100, widthPx: 1 } }
          : { taskShape: 'rectangle', fill: { color: theme, opacityPercent: 100 }, stroke: { color: theme, opacityPercent: 100, widthPx: 1 } },
        taskGroupId: idOf(task.row),
      },
    }
  })
  const built = {
    $schema: SAMPLE['$schema'],
    grsJsonVersion: SAMPLE['grsJsonVersion'],
    documentStamp: SAMPLE['documentStamp'],
    documentSettings: {
      ...(SAMPLE['documentSettings'] as Record<string, unknown>),
      dayWidthPx: 40,
      isTimeOfDayVisible: plan.timeShown === true,
      scrollPosition: { type: 'fixed', leftEdgeDay: plan.leftEdgeDay, leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: rowId(0), topEdgeTaskGroupOffsetPercent: 0 },
    },
    scheduleData: {
      scheduleDataTimeZone: source['scheduleDataTimeZone'],
      sourceFormat: 'grs',
      importedTopTaskOutlineLevel: source['importedTopTaskOutlineLevel'],
      documentMergeCount: 0,
      highestIssuedUid: 5000,
      project: { ...project, title: 'Press C1 plan', startDate: opening('2027-04-01'), statusDate: closing(plan.statusDate) },
      calendars,
      tasks,
      taskGroups: plan.rows.map((row, index) => ({
        id: rowId(index),
        name: row.name,
        ...(row.parent === undefined ? {} : { parentTaskGroupId: idOf(row.parent) }),
        siblingIndex: plan.rows.filter((other, at) => at < index && other.parent === row.parent).length,
        style: { color: theme },
      })),
    },
  }
  return JSON.stringify(grsJsonFileOf(built))
}


let page: Page

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT, locale: 'ja-JP', colorScheme: 'light' })
  await launch(page)
})
test.afterAll(async () => {
  await page.close()
})

const boxOf = (selector: string): Promise<{ x: number; y: number; width: number; height: number } | null> =>
  page.evaluate((wanted: string) => {
    const element = document.querySelector(wanted)
    if (element === null || element.getClientRects().length === 0) return null
    const r = element.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  }, selector)

const pressAt = async (x: number, y: number): Promise<void> => {
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.up()
  await settle(page)
}

const pressSelector = async (selector: string): Promise<void> => {
  const box = await boxOf(selector)
  expect(box, `${selector} is on the screen`).not.toBeNull()
  if (box !== null) await pressAt(box.x + box.width / 2, box.y + box.height / 2)
}

const pressEntrance = async (id: string): Promise<void> => {
  await page.mouse.move(VIEWPORT.width / 2, 14)
  await nextPaint(page)
  await pressSelector(`[data-icon="${id}"]`)
}

const opened = async (name: string, plan: Plan): Promise<void> => {
  await openByDrop(page, name, documentOf(plan))
}

// Spec: FR-130, IMPS-552, IMPS-555, IC-107, IC-168
const diagnose = async (): Promise<void> => {
  if ((await page.locator(REPORT).count()) > 0) await pressSelector(`${REPORT} [data-icon="IC-168"]`)
  else await pressEntrance('IC-107')
  await expect(page.locator(REPORT)).toHaveCount(1)
  await settle(page)
}

const showTable = async (id: 'IC-154' | 'IC-155'): Promise<void> => {
  await pressSelector(`${REPORT} [data-icon="${id}"]`)
}

interface ShownRow {
  readonly uid: string
  readonly status: string
  readonly name: string
  readonly reason: string
  readonly estimate: string
}

const columnIndexes = (): Promise<Record<string, number>> =>
  page.evaluate((report: string) => {
    const out: Record<string, number> = {}
    Array.from(document.querySelectorAll(`${report} thead th`)).forEach((one, at) => (out[one.getAttribute('data-column') ?? ''] = at))
    return out
  }, REPORT)

// Spec: T-347, DT-4
const reportRows = async (): Promise<ShownRow[]> => {
  await showTable('IC-154')
  const at = await columnIndexes()
  return page.evaluate(
    ({ report, at }: { report: string; at: Record<string, number> }) =>
      ((lines: Element[]) => [...new Set(lines.map((one) => one.getAttribute('data-row-at')))].map((rowAt) => lines.filter((one) => one.getAttribute('data-row-at') === rowAt)).map((group) => ({ children: group.flatMap((one) => Array.from(one.children)), querySelector: (asked: string) => group.map((one) => one.querySelector(asked)).find((one) => one !== null) ?? null })))(Array.from(document.querySelectorAll(`${report} tbody tr`))).map((row) => {
        const cell = (id: string): string => ((row.children[at[id] ?? -1] as HTMLElement | undefined)?.textContent ?? '').trim()
        return {
          uid: row.querySelector('[data-search-task]')?.getAttribute('data-search-task') ?? '',
          status: cell('DT-1'),
          name: cell('DT-4'),
          reason: cell('DT-7'),
          estimate: cell('DT-10'),
        }
      }),
    { report: REPORT, at },
  )
}

const rowOfUid = (rows: readonly ShownRow[], uid: number): ShownRow | undefined => rows.find((one) => one.uid === String(uid))

// Why: the marker states of T-315 are told apart on the screen by the ground of each drawn marker.
const markerFills = (uid: number): Promise<string[]> =>
  page.evaluate((uid: number) => {
    const fills = new Set<string>()
    for (const marker of document.querySelectorAll(`[data-figure="task-${uid}-marker"]`)) {
      for (const one of [marker, ...marker.querySelectorAll('*')]) fills.add(getComputedStyle(one).fill)
    }
    return [...fills]
  }, uid)

const measured = (description: string): void => {
  test.info().annotations.push({ type: 'measured', description })
}

// Spec: FM-1, RW-12
interface FixRow {
  readonly finding: string
  readonly task: string
  readonly method: string
  readonly after: string
  readonly hasBox: boolean
  readonly checked: boolean
  readonly disabled: boolean
  readonly hasList: boolean
  readonly choices: boolean
}
const fixRows = async (): Promise<FixRow[]> => {
  const at = await columnIndexes()
  return page.evaluate(
    ({ report, at, placeholder }: { report: string; at: Record<string, number>; placeholder: string }) =>
      ((lines: Element[]) => [...new Set(lines.map((one) => one.getAttribute('data-row-at')))].map((rowAt) => lines.filter((one) => one.getAttribute('data-row-at') === rowAt)).map((group) => ({ children: group.flatMap((one) => Array.from(one.children)), querySelector: (asked: string) => group.map((one) => one.querySelector(asked)).find((one) => one !== null) ?? null })))(Array.from(document.querySelectorAll(`${report} tbody tr`))).map((row) => {
        const cell = (id: string): HTMLElement | undefined => row.children[at[id] ?? -1] as HTMLElement | undefined
        const box = cell('FM-1')?.querySelector('input[type="checkbox"]') as HTMLInputElement | null | undefined
        return {
          finding: (cell('FM-4')?.textContent ?? '').trim(),
          task: (cell('FM-5')?.textContent ?? '').trim(),
          method: (cell('FM-3')?.textContent ?? '').trim(),
          after: (cell('FM-8')?.textContent ?? '').trim(),
          hasBox: box !== null && box !== undefined,
          checked: box?.checked === true,
          disabled: box?.disabled === true,
          hasList: (cell('FM-8')?.querySelector('select, [role="listbox"], [role="combobox"]') ?? null) !== null,
          choices: (cell('FM-8')?.querySelector('select, [role="listbox"], [role="combobox"]') ?? null) !== null || (cell('FM-8')?.textContent ?? '').includes(placeholder),
        }
      }),
    { report: REPORT, at, placeholder: wordOf('delayFixes', 'choosePlaceholder').ja },
  )
}

const fixBoxSelector = async (finding: string, task = ''): Promise<string> => {
  const at = await columnIndexes()
  const index = await page.evaluate(
    ({ report, at, finding, task }: { report: string; at: Record<string, number>; finding: string; task: string }) =>
      ((lines: Element[]) => [...new Set(lines.map((one) => one.getAttribute('data-row-at')))].map((rowAt) => lines.filter((one) => one.getAttribute('data-row-at') === rowAt)).map((group) => ({ children: group.flatMap((one) => Array.from(one.children)), querySelector: (asked: string) => group.map((one) => one.querySelector(asked)).find((one) => one !== null) ?? null })))(Array.from(document.querySelectorAll(`${report} tbody tr`))).findIndex(
        (row) =>
          ((row.children[at['FM-4'] ?? -1] as HTMLElement | undefined)?.textContent ?? '').includes(finding) &&
          ((row.children[at['FM-5'] ?? -1] as HTMLElement | undefined)?.textContent ?? '').includes(task),
      ),
    { report: REPORT, at, finding, task },
  )
  expect(index, `a proposal row of ${finding} is listed`).toBeGreaterThanOrEqual(0)
  return `${REPORT} tbody tr:nth-child(${index + 1}) td:nth-child(${(at['FM-1'] ?? 0) + 1}) input[type="checkbox"]`
}

const footerText = (): Promise<string> =>
  page.evaluate((report: string) => {
    const strip = document.querySelector(`${report} [data-role="Delay Fix Footer"]`) ?? document.querySelector('[data-role="Delay Fix Footer"]')
    return (strip?.textContent ?? '').replace(/\s+/g, ' ')
  }, REPORT)

const fixCount = async (): Promise<number> => {
  const text = await footerText()
  const said = wordOf('delayFixes', 'fixCount')
  for (const pattern of [said.ja, said.en]) {
    const [head = '', tail = ''] = pattern.split('{n}')
    const found = new RegExp(`${escaped(head.trim())}\\s*(\\d+)\\s*${escaped(tail.trim())}`).exec(text)
    if (found !== null) return Number(found[1])
  }
  return -1
}

const apiDocument = async (): Promise<Record<string, any>> => {
  if ((await page.evaluate(() => typeof (window as any).grSchedulerAgentApi)) !== 'object') await enableAgentApi(page)
  return (await readDocument(page)) as unknown as Record<string, any>
}

const linksOf = async (uid: number): Promise<Record<string, unknown>[]> => {
  const doc = await apiDocument()
  const task = (doc['scheduleData']['tasks'] as Record<string, any>[]).find((one) => one['uid'] === uid)
  return (task?.['predecessorLinks'] ?? []) as Record<string, unknown>[]
}

// Spec: FR-155, IMPS-646, IMPS-647, IC-157
const applyFixes = async (): Promise<void> => {
  await pressSelector(`${REPORT} [data-icon="IC-157"]`)
  const proceed = page.locator('[data-role="Confirmation Message"] [data-confirmation-answer="proceed"]')
  if ((await proceed.count()) > 0) {
    await proceed.first().click()
    await settle(page)
  }
}


// Spec: FR-135, IMPS-697, IMPS-698, S-398, S-399, IC-141
test('DFC-1228: with Show Parent Tasks on, the pointed task draws its stated or derived parent name in S-398 and S-399, and nothing else', async () => {
  await opened('press-c1-1228.json', {
    statusDate: '2027-05-21',
    leftEdgeDay: '2027-05-28',
    rows: [{ name: 'Phase' }, { name: 'Work', parent: 'Phase' }],
    tasks: [
      { uid: 1, name: 'Stated parent', row: 'Phase', start: '2027-06-01', finish: '2027-06-04' },
      { uid: 2, name: 'Derived parent', row: 'Phase', start: '2027-06-08', finish: '2027-06-11' },
      { uid: 3, name: 'Other bar', row: 'Phase', start: '2027-06-15', finish: '2027-06-18' },
      { uid: 4, name: 'Child stated', row: 'Work', start: '2027-06-02', finish: '2027-06-03', parent: 1 },
      { uid: 5, name: 'Child derived', row: 'Work', start: '2027-06-09', finish: '2027-06-10' },
    ],
  })
  const red = lightColorOf('S-398')
  const weight = /\d+/.exec(bare(specTable('T-206').rows.find((one) => one.id === 'S-399')?.by['\u65e2\u5b9a'] ?? ''))?.[0] ?? 'missing'
  const labelLook = (uid: number): Promise<{ fills: string[]; weights: string[] }> =>
    page.evaluate((uid: number) => {
      const fills = new Set<string>()
      const weights = new Set<string>()
      for (const label of document.querySelectorAll(`[data-figure="task-${uid}-label"]`)) {
        for (const one of [label, ...label.querySelectorAll('*')]) {
          fills.add(getComputedStyle(one).fill)
          weights.add(getComputedStyle(one).fontWeight)
        }
      }
      return { fills: [...fills], weights: [...weights] }
    }, uid)
  const hoverPlan = async (uid: number): Promise<void> => {
    const box = await boxOf(`[data-figure="task-${uid}-plan"]`)
    expect(box, `task ${uid} is drawn`).not.toBeNull()
    if (box === null) return
    await page.mouse.move(box.x + box.width / 2 - 3, box.y + box.height / 2)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await settle(page)
  }
  await pressEntrance('IC-141')
  await hoverPlan(4)
  const stated = await labelLook(1)
  const otherWhileStated = await labelLook(3)
  await hoverPlan(5)
  const derived = await labelLook(2)
  const statedWhileDerived = await labelLook(1)
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height - 40)
  await settle(page)
  const afterLeave = await labelLook(2)
  await pressEntrance('IC-141')
  await hoverPlan(4)
  const offStated = await labelLook(1)
  measured(`S-398 ${red}; pointing child 4: parent 1 label ${stated.fills.join('/')} w${stated.weights.join('/')}, other bar 3 ${otherWhileStated.fills.join('/')}; pointing child 5: derived parent 2 ${derived.fills.join('/')} w${derived.weights.join('/')}, parent 1 ${statedWhileDerived.fills.join('/')}; pointer away: 2 ${afterLeave.fills.join('/')}; IC-141 off: 1 ${offStated.fills.join('/')}`)
  expect(stated.fills, 'the stated parent name is drawn in S-398').toContain(red)
  expect(stated.weights, 'the stated parent name is drawn in S-399').toContain(weight)
  expect(otherWhileStated.fills, 'another name keeps its color').not.toContain(red)
  expect(derived.fills, 'the derived parent name is drawn in S-398').toContain(red)
  expect(derived.weights).toContain(weight)
  expect(statedWhileDerived.fills, 'the parent of the task no longer pointed is back').not.toContain(red)
  expect(afterLeave.fills, 'with no task pointed no parent name is red').not.toContain(red)
  expect(offStated.fills, 'IMPS-698: with IC-141 off the parent name is not red').not.toContain(red)
})

// Spec: BD-2, VO-3, DG-1, DG-2
test('DFC-1631: a started task is not held by its unfinished predecessor -- the started task is the bottleneck', async () => {
  await opened('press-c1-1631.json', {
    statusDate: '2027-05-21',
    leftEdgeDay: '2027-04-30',
    rows: [{ name: 'Lane' }],
    tasks: [
      { uid: 1, name: 'Alpha', row: 'Lane', start: '2027-05-03', finish: '2027-05-07', actualStart: '2027-05-03', actualStop: '2027-05-05' },
      { uid: 2, name: 'Bravo', row: 'Lane', start: '2027-05-10', finish: '2027-05-14', actualStart: '2027-05-10', actualStop: '2027-05-12', links: [[1]] },
      { uid: 3, name: 'Charlie', row: 'Lane', start: '2027-05-17', finish: '2027-05-21', links: [[2]] },
    ],
  })
  await diagnose()
  const rows = await reportRows()
  const bravo = await markerFills(2)
  const alpha = await markerFills(1)
  measured(`Alpha: ${rowOfUid(rows, 1)?.status} / ${rowOfUid(rows, 1)?.reason}; Bravo: ${rowOfUid(rows, 2)?.status} / ${rowOfUid(rows, 2)?.reason}; Bravo marker ${bravo.join(',')}; Alpha marker ${alpha.join(',')}`)
  expect(rowOfUid(rows, 2)?.status, 'the started successor carries its own delay').toBe(statusJa('DG-2'))
  expect(bravo).toContain(lightColorOf('S-387'))
  expect(rowOfUid(rows, 1)?.status, 'the predecessor is not the bottleneck').not.toBe(statusJa('DG-2'))
  expect(alpha).not.toContain(lightColorOf('S-387'))
})

// Spec: BD-2, BD-1, DQ-3, FR-133, T-315, DG-2
test('DFC-1632: a task not started on its start date is the bottleneck that delays its chain', async () => {
  await opened('press-c1-1632.json', {
    statusDate: '2027-05-21',
    leftEdgeDay: '2027-04-30',
    rows: [{ name: 'Lane' }],
    tasks: [
      { uid: 1, name: 'Alpha', row: 'Lane', start: '2027-05-03', finish: '2027-05-07' },
      { uid: 2, name: 'Bravo', row: 'Lane', start: '2027-05-10', finish: '2027-05-14', links: [[1]] },
      { uid: 3, name: 'Charlie', row: 'Lane', start: '2027-05-17', finish: '2027-05-21', links: [[2]] },
    ],
  })
  await diagnose()
  const fills = { alpha: await markerFills(1), bravo: await markerFills(2), charlie: await markerFills(3) }
  const rows = await reportRows()
  measured(`markers: Alpha ${fills.alpha.join(',')}, Bravo ${fills.bravo.join(',')}, Charlie ${fills.charlie.join(',')}; rows ${rows.map((one) => `${one.uid}:${one.status}`).join(' ')}`)
  expect(fills.alpha, 'the first task that has not started is drawn as the bottleneck (DG-2)').toContain(lightColorOf('S-387'))
  expect(fills.bravo).not.toContain(lightColorOf('S-387'))
  expect(fills.charlie).not.toContain(lightColorOf('S-387'))
})

// Spec: VO-3, DG-1, DG-2, T-315, FR-133
test('DFC-1633: a predecessor whose finish the started successor says is missing (VO-3) gets the ? and no flame', async () => {
  await opened('press-c1-1633.json', {
    statusDate: '2027-05-21',
    leftEdgeDay: '2027-04-30',
    rows: [{ name: 'Lane' }, { name: 'Side' }],
    tasks: [
      { uid: 1, name: 'Alpha', row: 'Lane', start: '2027-05-03', finish: '2027-05-07', actualStart: '2027-05-03', actualStop: '2027-05-07' },
      { uid: 2, name: 'Bravo', row: 'Lane', start: '2027-05-10', finish: '2027-05-14', actualStart: '2027-05-10', actualStop: '2027-05-12', links: [[1]] },
      { uid: 3, name: 'Delta', row: 'Side', start: '2027-05-10', finish: '2027-05-14', links: [[1]] },
    ],
  })
  await diagnose()
  const rows = await reportRows()
  const alpha = await markerFills(1)
  measured(`Alpha row ${rowOfUid(rows, 1)?.status} / ${rowOfUid(rows, 1)?.reason}; Alpha marker ${alpha.join(',')}`)
  expect(rowOfUid(rows, 1)?.status).toBe(statusJa('DG-1'))
  expect(alpha, 'the ? ground').toContain(lightColorOf('S-389'))
  expect(alpha, 'no flame ground').not.toContain(lightColorOf('S-387'))
})

// Spec: VC-13, VS-3
test('DFC-1660: VC-13 and VS-3 look at the link type -- SS done after a started predecessor and FF started before it are not flagged', async () => {
  await opened('press-c1-1660.json', {
    statusDate: '2027-05-21',
    leftEdgeDay: '2027-04-30',
    rows: [{ name: 'Lane' }, { name: 'Pair' }, { name: 'Ward' }],
    tasks: [
      { uid: 1, name: 'Alpha', row: 'Lane', start: '2027-05-03', finish: '2027-05-14', actualStart: '2027-05-03', actualStop: '2027-05-12' },
      { uid: 2, name: 'Bravo', row: 'Lane', start: '2027-05-04', finish: '2027-05-07', actualStart: '2027-05-04', actualFinish: '2027-05-07', links: [[1, 3]] },
      { uid: 3, name: 'Charlie', row: 'Pair', start: '2027-05-10', finish: '2027-05-14' },
      { uid: 4, name: 'Echo', row: 'Pair', start: '2027-05-10', finish: '2027-05-14', actualStart: '2027-05-10', actualStop: '2027-05-12', links: [[3, 0]] },
      { uid: 5, name: 'Foxtrot', row: 'Ward', start: '2027-05-17', finish: '2027-05-21', actualStart: '2027-05-17', actualStop: '2027-05-19', links: [[3, 1]] },
    ],
  })
  await diagnose()
  const rows = await reportRows()
  measured(`Bravo (SS, done) ${rowOfUid(rows, 2)?.status ?? 'no row'} / ${rowOfUid(rows, 2)?.reason ?? ''}; Echo (FF, started) ${rowOfUid(rows, 4)?.reason ?? 'no row'}; Foxtrot (FS, started) ${rowOfUid(rows, 5)?.reason ?? 'no row'}`)
  expect(rows.filter((one) => one.reason.includes(aspectJa('VC-13'))), 'no VC-13 for an SS successor done after its started predecessor').toEqual([])
  expect(rowOfUid(rows, 4)?.reason ?? '', 'no VS-3 for an FF successor').not.toContain(aspectJa('VS-3'))
  expect(rowOfUid(rows, 5)?.reason ?? '', 'premise: VS-3 is told for an FS successor').toContain(aspectJa('VS-3'))
})

// Spec: BD-1, DT-10
test('DFC-1661: a paused task to resume after the status date is estimated to finish no earlier than the resume plus the remaining days', async () => {
  await opened('press-c1-1661.json', {
    statusDate: '2027-05-18',
    leftEdgeDay: '2027-05-03',
    rows: [{ name: 'Lane' }],
    tasks: [{ uid: 1, name: 'Paused', row: 'Lane', start: '2027-05-10', finish: '2027-05-14', actualStart: '2027-05-10', actualStop: '2027-05-11', plannedResume: '2027-05-24' }],
  })
  await diagnose()
  const rows = await reportRows()
  measured(`planned 5 wd, actual 2 wd, resume 2027-05-24, status date 2027-05-18: DT-10 ${rowOfUid(rows, 1)?.estimate ?? 'no row'}`)
  expect(rowOfUid(rows, 1)?.estimate, 'resume 05-24 plus 3 remaining working days').toBe('2027/05/26')
})

// Spec: VO-5, T-315, DG-1, IMPS-1436, IMPS-1437, MP-4
test('DFC-1662: a milestone whose predecessors are all done gets the ? and the question, not the ! of a delay', async () => {
  await opened('press-c1-1662.json', {
    statusDate: '2027-05-21',
    leftEdgeDay: '2027-04-30',
    rows: [{ name: 'Lane' }, { name: 'Gate' }],
    tasks: [
      { uid: 1, name: 'Prepare', row: 'Lane', start: '2027-05-03', finish: '2027-05-07', actualStart: '2027-05-03', actualFinish: '2027-05-07' },
      { uid: 2, name: 'Gate passed', row: 'Gate', start: '2027-05-07', milestone: true, links: [[1]] },
    ],
  })
  await diagnose()
  const rows = await reportRows()
  const gate = await markerFills(2)
  measured(`milestone row ${rowOfUid(rows, 2)?.status} / ${rowOfUid(rows, 2)?.reason}; marker ${gate.join(',')}`)
  expect(rowOfUid(rows, 2)?.status).toBe(statusJa('DG-1'))
  expect(rowOfUid(rows, 2)?.reason).toContain(anyWordOf('milestoneAchieved').ja)
  expect(gate).toContain(lightColorOf('S-389'))
  expect(gate, 'not the yellow of PM-4').not.toContain(lightColorOf('S-326'))
})

// Spec: BD-1, DT-10
test('DFC-1663: a started unfinished task is estimated to finish the remaining working days after the status date', async () => {
  await opened('press-c1-1663.json', {
    statusDate: '2027-05-21',
    leftEdgeDay: '2027-04-30',
    rows: [{ name: 'Lane' }],
    tasks: [{ uid: 1, name: 'Estimate', row: 'Lane', start: '2027-05-03', finish: '2027-05-19', actualStart: '2027-05-03', actualStop: '2027-05-12' }],
  })
  await diagnose()
  const rows = await reportRows()
  measured(`planned 13 wd, actual 8 wd, status date 2027-05-21: DT-10 ${rowOfUid(rows, 1)?.estimate ?? 'no row'}`)
  expect(rowOfUid(rows, 1)?.estimate, '2027-05-21 plus 5 working days').toBe('2027/05/28')
})

// Spec: BD-2, DQ-4, DX-9
test('DFC-1620: an FS chain that starts the next morning carries the whole delay -- 3 days late at the head is 3 days at the end', async () => {
  await opened('press-c1-1620.json', {
    statusDate: '2027-05-12',
    leftEdgeDay: '2027-04-30',
    rows: [{ name: 'Lane' }],
    tasks: [
      { uid: 1, name: 'Alpha', row: 'Lane', start: '2027-05-03', finish: '2027-05-07', actualStart: '2027-05-03', actualFinish: '2027-05-12' },
      { uid: 2, name: 'Bravo', row: 'Lane', start: '2027-05-10', finish: '2027-05-14', links: [[1]] },
      { uid: 3, name: 'Charlie', row: 'Lane', start: '2027-05-17', finish: '2027-05-21', links: [[2]] },
    ],
  })
  await diagnose()
  const rows = await reportRows()
  const settled = patternOf(wordOf('delayReportReasons', 'settled').ja)
  const days = settled.exec(rowOfUid(rows, 1)?.reason ?? '')?.[1]
  measured(`Alpha (finished 3 wd late) ${rowOfUid(rows, 1)?.status} / ${rowOfUid(rows, 1)?.reason}`)
  expect(rowOfUid(rows, 1)?.status).toBe(statusJa('DX-9'))
  expect(days, 'the head pushed the end out by the whole 3 days').toBe('3')
})

// Spec: T-318, IP-5, VO-4
test('DFC-1681: a task on a top-level row with no stated parent is a root and is not told as an undecided parent', async () => {
  await opened('press-c1-1681.json', {
    statusDate: '2027-05-21',
    leftEdgeDay: '2027-05-28',
    rows: [{ name: 'Top A' }, { name: 'Top B' }],
    tasks: [
      { uid: 1, name: 'Root one', row: 'Top A', start: '2027-06-01', finish: '2027-06-04' },
      { uid: 2, name: 'Root two', row: 'Top B', start: '2027-06-02', finish: '2027-06-03' },
    ],
  })
  await diagnose()
  const rows = await reportRows()
  measured(`report rows: ${rows.length} (${rows.map((one) => `${one.uid}:${one.status}:${one.reason}`).join(' | ')})`)
  expect(rows.filter((one) => one.uid === '1' || one.uid === '2'), 'no finding for the two roots').toEqual([])
})

// Spec: T-318, IP-5, VO-4, FA-25
test('DFC-3350: a plan built from rows only, with no parent task bars, gets no undecided-parent finding', async () => {
  await opened('press-c1-3350.json', {
    statusDate: '2027-05-21',
    leftEdgeDay: '2027-05-28',
    rows: [{ name: 'Program' }, { name: 'Stream A', parent: 'Program' }, { name: 'Stream B', parent: 'Program' }],
    tasks: [
      { uid: 1, name: 'Work A1', row: 'Stream A', start: '2027-06-01', finish: '2027-06-04' },
      { uid: 2, name: 'Work A2', row: 'Stream A', start: '2027-06-07', finish: '2027-06-09', links: [[1]] },
      { uid: 3, name: 'Work B1', row: 'Stream B', start: '2027-06-01', finish: '2027-06-03' },
    ],
  })
  await diagnose()
  const rows = await reportRows()
  measured(`report rows: ${rows.length} (${rows.map((one) => `${one.uid}:${one.status}:${one.reason}`).join(' | ')})`)
  expect(rows, 'no task of the rows-only plan is listed').toEqual([])
})

// Spec: T-316, DW-3, FR-136, IMPS-1433
test('DFC-3351: the kickoff milestone heading its row is not a milestone with no predecessor (no DW-3)', async () => {
  await opened('press-c1-3351.json', {
    statusDate: '2027-05-21',
    leftEdgeDay: '2027-05-28',
    rows: [{ name: 'Lane' }],
    tasks: [
      { uid: 1, name: 'Kickoff', row: 'Lane', start: '2027-06-01', milestone: true },
      { uid: 2, name: 'First work', row: 'Lane', start: '2027-06-02', finish: '2027-06-04', links: [[1]] },
    ],
  })
  await diagnose()
  const rows = await reportRows()
  const wall = wordOf('delayReportWalls', 'DW-3').ja
  measured(`report rows: ${rows.length} (${rows.map((one) => `${one.uid}:${one.status}:${one.reason}`).join(' | ')})`)
  expect(rowOfUid(rows, 1), 'the kickoff is not listed').toBeUndefined()
  expect(rows.filter((one) => one.reason.includes(wall))).toEqual([])
})

// Spec: T-347, DT-7, DX-6, T-316, DW-1
test('DFC-2088: a task downstream of a dependency loop shows the wall word and the cause name in its reason', async () => {
  await opened('press-c1-2088.json', {
    statusDate: '2027-05-21',
    leftEdgeDay: '2027-04-30',
    rows: [{ name: 'Lane' }],
    tasks: [
      { uid: 1, name: 'Loop one', row: 'Lane', start: '2027-05-03', finish: '2027-05-04', links: [[2]] },
      { uid: 2, name: 'Loop two', row: 'Lane', start: '2027-05-05', finish: '2027-05-06', links: [[1]] },
      { uid: 3, name: 'After the loop', row: 'Lane', start: '2027-05-07', finish: '2027-05-10', links: [[2]] },
    ],
  })
  await diagnose()
  const rows = await reportRows()
  const wall = wordOf('delayReportWalls', 'DW-1').ja
  const after = rowOfUid(rows, 3)
  measured(`downstream row: ${after?.status} / ${after?.reason}`)
  expect(after?.status).toBe(statusJa('DG-1'))
  expect(after?.reason ?? '').toContain(wall)
  expect(/Loop one|Loop two/.test(after?.reason ?? ''), 'the cause is named').toBe(true)
})

// Spec: FR-133, IMPS-615, IMPS-616, IMPS-620, IMPS-621
test('DFC-3390: an unstarted task that starts after the status date draws neither ? nor flame, yet the report still counts it', async () => {
  await opened('press-c1-3390.json', {
    statusDate: '2027-05-12',
    leftEdgeDay: '2027-04-30',
    rows: [{ name: 'Lane' }],
    tasks: [
      { uid: 1, name: 'Loop one', row: 'Lane', start: '2027-05-03', finish: '2027-05-04', links: [[2]] },
      { uid: 2, name: 'Loop two', row: 'Lane', start: '2027-05-05', finish: '2027-05-06', links: [[1]] },
      { uid: 3, name: 'Later work', row: 'Lane', start: '2027-05-17', finish: '2027-05-19', links: [[2]] },
    ],
  })
  await diagnose()
  const later = await markerFills(3)
  const loop = await markerFills(2)
  const rows = await reportRows()
  measured(`later task marker ${later.join(',')}; loop task marker ${loop.join(',')}; later row ${rowOfUid(rows, 3)?.status}`)
  expect(loop, 'premise: the loop is drawn with ?').toContain(lightColorOf('S-389'))
  expect(later, 'no ? ground').not.toContain(lightColorOf('S-389'))
  expect(later, 'no flame ground').not.toContain(lightColorOf('S-387'))
  expect(rowOfUid(rows, 3)?.status, 'IMPS-621: the report keeps it as DG-1').toBe(statusJa('DG-1'))
})

// Spec: T-310, VC-9, VC-12, FR-135, IMPS-692
test('DFC-2419: a derived parent whose ends differ from its child gets no VC-11; the same pair with a stated parent does', async () => {
  const plan = (stated: boolean): Plan => ({
    statusDate: '2027-05-21',
    leftEdgeDay: '2027-05-28',
    rows: [{ name: 'Phase' }, { name: 'Work', parent: 'Phase' }],
    tasks: [
      { uid: 1, name: 'Parent bar', row: 'Phase', start: '2027-06-01', finish: '2027-06-11' },
      { uid: 2, name: 'Child bar', row: 'Work', start: '2027-06-02', finish: '2027-06-04', ...(stated ? { parent: 1 } : {}) },
    ],
  })
  await opened('press-c1-2419-derived.json', plan(false))
  await diagnose()
  const derived = await reportRows()
  await opened('press-c1-2419-stated.json', plan(true))
  await diagnose()
  const stated = await reportRows()
  measured(`derived: ${derived.map((one) => `${one.uid}:${one.reason}`).join(' | ') || 'no rows'}; stated: ${stated.map((one) => `${one.uid}:${one.reason}`).join(' | ') || 'no rows'}`)
  expect(derived.filter((one) => one.reason.includes(aspectJa('VC-11')))).toEqual([])
  expect(stated.filter((one) => one.reason.includes(aspectJa('VC-11'))).length, 'premise: the stated pair is told').toBeGreaterThan(0)
})

// Spec: FR-054, IMPS-578, VC-4, VC-11, VC-12, FR-158
test('DFC-2460: with the time of day shown, a 17:00 milestone child under an 08:00 parent of the same day is no VC-11', async () => {
  await opened('press-c1-2460.json', {
    statusDate: '2027-05-21',
    leftEdgeDay: '2027-05-28',
    timeShown: true,
    rows: [{ name: 'Phase' }, { name: 'Work', parent: 'Phase' }],
    tasks: [
      { uid: 1, name: 'Parent', row: 'Phase', start: '2027-06-01T08:00:00', finish: '2027-06-04T17:00:00' },
      { uid: 2, name: 'Gate', row: 'Work', start: '2027-06-01T17:00:00', milestone: true, parent: 1 },
      { uid: 3, name: 'Build', row: 'Work', start: '2027-06-02T08:00:00', finish: '2027-06-04T17:00:00', parent: 1, links: [[2]] },
    ],
  })
  await diagnose()
  const rows = await reportRows()
  measured(`report rows: ${rows.map((one) => `${one.uid}:${one.status}:${one.reason}`).join(' | ') || 'none'}`)
  expect(rows.filter((one) => one.reason.includes(aspectJa('VC-11')))).toEqual([])
})

// Spec: T-347, DT-7, T-375, TX-8, FR-158
test('DFC-2459: with the time of day shown, the bottleneck reason uses the words without a day unit after the amount', async () => {
  await opened('press-c1-2459.json', {
    statusDate: '2027-05-21',
    leftEdgeDay: '2027-04-30',
    timeShown: true,
    rows: [{ name: 'Lane' }],
    tasks: [{ uid: 1, name: 'Late work', row: 'Lane', start: '2027-05-03', finish: '2027-05-07', actualStart: '2027-05-03', actualStop: '2027-05-05' }],
  })
  await diagnose()
  const rows = await reportRows()
  const reason = rowOfUid(rows, 1)?.reason ?? ''
  const timed = wordOf('delayReportReasons', 'bottleneckWhenTimeShown').ja
  const dayed = wordOf('delayReportReasons', 'bottleneck').ja
  measured(`bottleneck reason: ${reason}`)
  expect(rowOfUid(rows, 1)?.status).toBe(statusJa('DG-2'))
  expect(reason.startsWith(headOf(timed)), 'the time-shown words').toBe(true)
  expect(patternOf(timed).test(reason)).toBe(true)
  expect(patternOf(dayed).test(reason), 'not the working-day words').toBe(false)
})

// Spec: FR-132, DQ-4, S-397, IMPS-592, IMPS-601, DX-9
test('DFC-2458: a push-out of 30 minutes counts as one working day against S-397 = 1', async () => {
  await opened('press-c1-2458.json', {
    statusDate: '2027-05-21',
    leftEdgeDay: '2027-05-10',
    rows: [{ name: 'Lane' }],
    tasks: [{ uid: 1, name: 'Half hour late', row: 'Lane', start: '2027-05-17', finish: '2027-05-21T16:30:00', actualStart: '2027-05-17', actualFinish: '2027-05-21' }],
  })
  await diagnose()
  const rows = await reportRows()
  const row = rowOfUid(rows, 1)
  const days = patternOf(wordOf('delayReportReasons', 'settled').ja).exec(row?.reason ?? '')?.[1]
  measured(`finished 30 minutes after its finish: ${row?.status ?? 'no row'} / ${row?.reason ?? ''}`)
  expect(row?.status, 'listed as a settled push-out').toBe(statusJa('DX-9'))
  expect(days).toBe('1')
})

// Spec: FA-3, CM-93, VC-3, UN-21, FM-8, FM-1
test('DFC-2418: FA-3 keeps one of two equal lines by itself, undo brings both back, and lines that differ are chosen', async () => {
  const plan = (lag: number): Plan => ({
    statusDate: '2027-05-21',
    leftEdgeDay: '2027-05-28',
    rows: [{ name: 'Lane' }],
    tasks: [
      { uid: 1, name: 'Alpha', row: 'Lane', start: '2027-06-01', finish: '2027-06-02' },
      { uid: 2, name: 'Bravo', row: 'Lane', start: '2027-06-07', finish: '2027-06-08', links: [[1], [1, 1, lag]] },
    ],
  })
  await opened('press-c1-2418-same.json', plan(0))
  await diagnose()
  await showTable('IC-155')
  const same = (await fixRows()).filter((one) => one.finding.includes(aspectJa('VC-3')))
  await applyFixes()
  const afterFix = (await linksOf(2)).length
  await diagnose()
  const vc3After = (await reportRows()).filter((one) => one.reason.includes(aspectJa('VC-3'))).length
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await page.keyboard.press('Control+z')
  await settle(page)
  const afterUndo = (await linksOf(2)).length
  await opened('press-c1-2418-differ.json', plan(4800))
  await diagnose()
  await showTable('IC-155')
  const differ = (await fixRows()).filter((one) => one.finding.includes(aspectJa('VC-3')))
  measured(`equal lines: ${same.map((one) => `${one.method} checked=${one.checked}`).join(',')}; after IC-157 ${afterFix} line(s), VC-3 rows ${vc3After}; after undo ${afterUndo}; differing lag: ${differ.map((one) => `${one.method} choices=${one.choices} after "${one.after}" checked=${one.checked}`).join(',')}`)
  expect(same.length).toBe(1)
  expect(same[0]?.method).toBe(wordOf('delayFixes', 'automatic').ja)
  expect(same[0]?.checked, 'IMPS-662: the automatic row starts checked').toBe(true)
  expect(afterFix, 'one line is left').toBe(1)
  expect(vc3After, 'VC-3 is gone').toBe(0)
  expect(afterUndo, 'one undo brings the two lines back').toBe(2)
  expect(differ.length).toBe(1)
  expect(differ[0]?.method).toBe(wordOf('delayFixes', 'choose').ja)
  expect(differ[0]?.choices, 'two choices are listed').toBe(true)
  expect(differ[0]?.after).toContain(wordOf('delayFixes', 'keepDependencyDeleteDuplicates').ja)
  expect(differ[0]?.checked).toBe(false)
})

// Spec: T-310, VC-3, FA-3, VC-1
test('DFC-2425: lines both ways between two tasks are a loop (VC-1, no VC-3); a doubled same-way line is VC-3 once and its fix keeps the reverse line', async () => {
  const plan = (doubled: boolean): Plan => ({
    statusDate: '2027-05-21',
    leftEdgeDay: '2027-05-28',
    rows: [{ name: 'Lane' }],
    tasks: [
      { uid: 1, name: 'Alpha', row: 'Lane', start: '2027-06-01', finish: '2027-06-02', links: [[2]] },
      { uid: 2, name: 'Bravo', row: 'Lane', start: '2027-06-07', finish: '2027-06-08', links: doubled ? [[1], [1]] : [[1]] },
    ],
  })
  await opened('press-c1-2425-loop.json', plan(false))
  await diagnose()
  const loop = await reportRows()
  await opened('press-c1-2425-doubled.json', plan(true))
  await diagnose()
  const doubled = await reportRows()
  await showTable('IC-155')
  const fixes = (await fixRows()).filter((one) => one.finding.includes(aspectJa('VC-3')))
  if (fixes[0] !== undefined && !fixes[0].checked) await pressSelector(await fixBoxSelector(aspectJa('VC-3'), fixes[0].task))
  await applyFixes()
  const aToB = (await linksOf(2)).filter((one) => one['predecessorUid'] === 1).length
  const bToA = (await linksOf(1)).filter((one) => one['predecessorUid'] === 2).length
  const vc3 = (rows: readonly ShownRow[]): string[] => rows.filter((one) => one.reason.includes(aspectJa('VC-3'))).map((one) => one.uid)
  measured(`one line each way: VC-1 rows ${loop.filter((one) => one.reason.includes(aspectJa('VC-1'))).length}, VC-3 rows ${vc3(loop).length}; doubled A->B: VC-3 on ${vc3(doubled).join(',')}; FA-3 rows ${fixes.length}; after the fix A->B ${aToB}, B->A ${bToA}`)
  expect(loop.filter((one) => one.reason.includes(aspectJa('VC-1'))).length).toBeGreaterThan(0)
  expect(vc3(loop)).toEqual([])
  expect(vc3(doubled)).toEqual(['2'])
  expect(fixes.length).toBe(1)
  expect(aToB).toBe(1)
  expect(bToA, 'the reverse line stays').toBe(1)
})

// Why: A plan with one row of each fix method: FA-11 automatic, FA-20 one choice, FA-15 two choices, FA-22 suggested dates.
// CR-949 retired FA-23 with VO-2, so the two-choice row is a plan that starts before its FS predecessor ends (VC-15).
const FIX_PLAN: Plan = {
  statusDate: '2027-05-21',
  leftEdgeDay: '2027-04-30',
  rows: [{ name: 'Phase' }, { name: 'Work', parent: 'Phase' }, { name: 'Report' }, { name: 'Open' }],
  tasks: [
    { uid: 1, name: 'Parent', row: 'Phase', start: '2027-05-03', finish: '2027-05-14' },
    { uid: 2, name: 'Child', row: 'Work', start: '2027-05-04', finish: '2027-05-07', parent: 1 },
    { uid: 3, name: 'Reported late', row: 'Report', start: '2027-05-03', finish: '2027-05-07', actualStart: '2027-05-03', actualFinish: '2027-05-25' },
    { uid: 4, name: 'Ahead of its predecessor', row: 'Open', start: '2027-05-05', finish: '2027-05-07', links: [[2]] },
  ],
}

// Spec: RW-18, IC-166, FM-1, FM-8, IMPS-666, FA-15, FA-23
test('DFC-2603: Check All Recommended checks the automatic and one-choice rows only; a one-choice row shows its choice, not a list', async () => {
  await opened('press-c1-fixes.json', FIX_PLAN)
  await diagnose()
  await showTable('IC-155')
  const automatic = wordOf('delayFixes', 'automatic').ja
  const before = await fixRows()
  const automaticRow = before.find((one) => one.method === automatic)
  for (let i = 0; i < before.length; i++) {
    const index = (await fixRows()).findIndex((row) => row.checked && !row.disabled)
    if (index < 0) break
    const column = ((await columnIndexes())['FM-1'] ?? 0) + 1
    await pressSelector(`${REPORT} tbody tr:nth-child(${index + 1}) td:nth-child(${column}) input[type="checkbox"]`)
  }
  const unchecked = await fixRows()
  await pressSelector(`${REPORT} [data-icon="IC-166"]`)
  const after = await fixRows()
  const oneChoice = after.find((one) => one.finding.includes(aspectJa('VS-5')))
  const twoChoices = after.find((one) => one.choices)
  const suggested = after.filter((one) => one.method === wordOf('delayFixes', 'suggestedDate').ja)
  measured(`before: ${before.map((one) => `${one.method}:${one.checked}`).join(',')}; after unchecking ${unchecked.filter((one) => one.checked).length} checked; after IC-166: ${after.map((one) => `${one.method}:${one.checked}`).join(',')}; one-choice after cell "${oneChoice?.after}" choices=${oneChoice?.choices}`)
  expect(automaticRow, 'premise: an automatic row (FA-11)').toBeDefined()
  expect(unchecked.filter((one) => one.checked && !one.disabled).length, 'premise: nothing is checked').toBe(0)
  expect(after.find((one) => one.method === automatic)?.checked, 'the automatic row is checked').toBe(true)
  expect(oneChoice?.checked, 'the one-choice row is checked').toBe(true)
  expect(oneChoice?.choices, 'the one-choice row lists no choices').toBe(false)
  expect(oneChoice?.after).toContain(wordOf('delayFixes', 'moveStatusDateToActual').ja)
  expect(twoChoices?.checked, 'a row of two choices is untouched').toBe(false)
  expect(suggested.length, 'premise: suggested-date rows').toBeGreaterThan(0)
  expect(suggested.every((one) => !one.checked), 'suggested-date rows are untouched').toBe(true)
})

// Spec: FM-1, RW-12, FA-15
test('DFC-2612: pressing the box of a row of two choices before choosing leaves it unchecked and moves to its choice list', async () => {
  if ((await page.locator(REPORT).count()) === 0) {
    await opened('press-c1-fixes.json', FIX_PLAN)
    await diagnose()
  }
  await showTable('IC-155')
  const placeholder = wordOf('delayFixes', 'choosePlaceholder').ja
  const rows = await fixRows()
  const two = rows.find((one) => one.choices && !one.checked)
  expect(two, 'premise: a row of two choices (FA-15)').toBeDefined()
  const countBefore = await fixCount()
  await pressSelector(await fixBoxSelector(two?.finding ?? '\u0000', two?.task ?? ''))
  const after = (await fixRows()).find((one) => one.finding === two?.finding && one.task === two?.task)
  const focus = await page.evaluate((report: string) => {
    const active = document.activeElement
    const row = active?.closest(`${report} tbody tr`)
    const lines = Array.from(document.querySelectorAll(`${report} tbody tr[data-row-at="${row?.getAttribute('data-row-at') ?? ''}"]`))
    return { tag: active?.tagName ?? '', inRow: row !== null && row !== undefined, text: lines.map((one) => one.textContent ?? '').join('') }
  }, REPORT)
  const countAfter = await fixCount()
  measured(`row "${two?.finding}" (${placeholder}): checked after press ${after?.checked}; count ${countBefore} -> ${countAfter}; focus ${focus.tag} in a row: ${focus.inRow} (${focus.text.slice(0, 160)})`)
  expect(after?.checked, 'the box is not checked').toBe(false)
  expect(countAfter, 'the count does not move').toBe(countBefore)
  expect(focus.inRow && /SELECT|INPUT|BUTTON|LI|DIV/.test(focus.tag), 'the focus is on the row choice list').toBe(true)
  expect(focus.text).toContain(two?.task ?? '\u0000')
  await page.keyboard.press('Escape')
  await settle(page)
})

// Spec: FM-1, SQ-10, RW-12
test('DFC-3365: the Fix heading box checks every checkable listed row, and a second press unchecks every row', async () => {
  if ((await page.locator(REPORT).count()) === 0) {
    await opened('press-c1-fixes.json', FIX_PLAN)
    await diagnose()
  }
  await showTable('IC-155')
  const head = `${REPORT} thead th[data-column="FM-1"] input[type="checkbox"]`
  // Why: at the window's opening width IMPS-691 pins no column, so the choice list focused before this has scrolled the boxes out of sight.
  await page.evaluate((report: string) => document.querySelector(`${report} [data-table-box]`)?.scrollTo({ left: 0 }), REPORT)
  await settle(page)
  const headChecked = (): Promise<boolean> => page.evaluate((selector: string) => (document.querySelector(selector) as HTMLInputElement | null)?.checked === true, head)
  const first = { head: await headChecked(), count: await fixCount() }
  if (first.head) await pressSelector(head)
  const emptied = { head: await headChecked(), count: await fixCount(), checked: (await fixRows()).filter((one) => one.checked).length }
  await pressSelector(head)
  const filled = await fixRows()
  const filledCount = await fixCount()
  await pressSelector(head)
  const cleared = { head: await headChecked(), checked: (await fixRows()).filter((one) => one.checked).length, count: await fixCount() }
  const checkable = filled.filter((one) => one.hasBox && !one.disabled && !one.choices)
  measured(`start head=${first.head} n=${first.count}; empty head=${emptied.head} n=${emptied.count}; after press: ${filled.map((one) => `${one.method}:${one.checked}`).join(',')} n=${filledCount}; second press head=${cleared.head} checked=${cleared.checked} n=${cleared.count}`)
  expect(emptied.checked).toBe(0)
  expect(emptied.head).toBe(false)
  expect(checkable.length, 'premise: checkable rows').toBeGreaterThan(0)
  expect(checkable.every((one) => one.checked), 'every checkable row is checked').toBe(true)
  expect(filled.filter((one) => one.choices && !one.checked).length, 'the unchosen two-choice row stays unchecked').toBeGreaterThan(0)
  expect(filledCount).toBe(filled.filter((one) => one.checked).length)
  expect(cleared.checked, 'the second press unchecks every row').toBe(0)
  expect(cleared.head).toBe(false)
  expect(cleared.count).toBe(0)
})

// Spec: T-351, PTL-15
test('DFC-3357: the Properties Panel names a derived parent with the word (inferred)', async () => {
  await opened('press-c1-3357.json', {
    statusDate: '2027-05-21',
    leftEdgeDay: '2027-05-28',
    rows: [{ name: 'Phase' }, { name: 'Work', parent: 'Phase' }],
    tasks: [
      { uid: 1, name: 'Parent bar', row: 'Phase', start: '2027-06-01', finish: '2027-06-11' },
      { uid: 2, name: 'Child bar', row: 'Work', start: '2027-06-02', finish: '2027-06-04' },
    ],
  })
  const box = await boxOf('[data-figure="task-2-plan"]')
  expect(box, 'the child is drawn').not.toBeNull()
  if (box !== null) await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2)
  await settle(page)
  const want = anyWordOf('derivedParent').ja.replace('{name}', 'Parent bar')
  await expect.poll(() => page.locator(PANEL).innerText().catch(() => ''), { timeout: 5_000 }).toContain(want)
  const text = await page.locator(PANEL).innerText()
  measured(`panel parent field holds "${want}": ${text.includes(want)}`)
  expect(text).toContain(want)
})

// Spec: T-311, VS-6, T-315, DG-1, IMPS-579, DT-7, IC-40
test('DFC-2216: on the large sample the parent whose progress point leaves its work is ? in the schedule and in the report, and the ? goes with the diagnosis', async () => {
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
  for (let i = 0; i < 3 && ((await page.locator(PANEL).count()) > 0 || (await page.locator(REPORT).count()) > 0); i++) {
    await page.keyboard.press('Escape')
    await settle(page)
  }
  await openByDrop(page, 'sample-large-erp-program.ja.xml', readSample('sample-large-erp-program.ja.xml'))
  await diagnose()
  const state = async (): Promise<string> =>
    `report ${await page.locator(REPORT).count()}, rows ${(await reportRows()).length}, text ${(await page.locator(REPORT).innerText().catch(() => '')).slice(0, 120).replace(/\s+/g, ' ')}`
  await expect.poll(async () => (await reportRows()).length, { timeout: 10_000, message: `the report lists rows: ${await state()}` }).toBeGreaterThan(0)
  const rows = await reportRows()
  const said = anyWordOf('parentProgressOutside').ja
  const vs6 = rows.filter((one) => one.reason.includes(headOf(said)))
  const unreliable = rows.filter((one) => one.status === statusJa('DG-1')).map((one) => `${one.uid}: ${one.reason.slice(0, 60)}`)
  test.info().annotations.push({ type: 'premise', description: `DG-1 rows ${unreliable.join(' | ')}` })
  expect(vs6.length, `premise: the large sample has a VS-6 parent (DG-1 rows: ${unreliable.join(' | ')})`).toBeGreaterThan(0)
  const uid = Number(vs6[0]?.uid ?? '0')
  const at = await page.evaluate(({ report, uid }: { report: string; uid: number }) => {
    const cell = document.querySelector(`${report} tbody [data-search-task="${uid}"]`)
    const box = cell?.closest('[data-table-box]')
    if (cell !== null && cell !== undefined && box !== null && box !== undefined) box.scrollTop += cell.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 2
    const r = cell?.getBoundingClientRect()
    return r === undefined ? null : { x: r.x + Math.min(r.width / 2, 24), y: r.y + r.height / 2 }
  }, { report: REPORT, uid })
  if (at !== null) await pressAt(at.x, at.y)
  const during = await markerFills(uid)
  await pressEntrance('IC-40')
  const after = await markerFills(uid)
  measured(`VS-6 rows ${vs6.map((one) => `${one.uid}:${one.status}`).join(',')}; marker of ${uid} during ${during.join(',')}; after IC-40 ${after.join(',') || 'not drawn'}`)
  expect(vs6.every((one) => one.status === statusJa('DG-1'))).toBe(true)
  expect(during).toContain(lightColorOf('S-389'))
  expect(after).not.toContain(lightColorOf('S-389'))
})

// Spec: FA-12, FA-21
test('DFC-3150: the large sample shows 3 fix proposals, 2 automatic and 1 by hand, and 3 unreliable, in both languages', async () => {
  const counts: string[] = []
  const results: { proposals: number; automatic: number; byHand: number; unreliable: number }[] = []
  for (const name of ['sample-large-erp-program.ja.xml', 'sample-large-erp-program.en.xml']) {
    await openByDrop(page, name, readSample(name))
    await diagnose()
    const rows = await reportRows()
    await showTable('IC-155')
    const fixes = await fixRows()
    const label = (await page.locator(`${REPORT} [data-icon="IC-155"]`).innerText()).trim()
    const result = {
      proposals: Number(/\((\d+)\)/.exec(label)?.[1] ?? '-1'),
      automatic: fixes.filter((one) => one.method === wordOf('delayFixes', 'automatic').ja).length,
      byHand: fixes.filter((one) => one.method === wordOf('delayFixes', 'byHand').ja).length,
      unreliable: rows.filter((one) => one.status === statusJa('DG-1')).length,
    }
    results.push(result)
    counts.push(`${name}: IC-155 "${label}", automatic ${result.automatic}, by hand ${result.byHand}, DG-1 rows ${result.unreliable}`)
    await showTable('IC-154')
  }
  measured(counts.join('; '))
  for (const result of results) expect(result).toEqual({ proposals: 3, automatic: 2, byHand: 1, unreliable: 3 })
})
