// File: press-a1-panel-items.test: Press (prebeta 2026-12): A1 ledger rows on the Properties Panel items, pressed on the shipped build dist/index.html. Spec-only.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { bare, specTable } from '../../contract/spec-table'
import { validateDocument } from '../../fixtures/grs-document'
import { VIEWPORT, countedPercentOf, enableAgentApi, launch, openByDrop, press, readDocument, settle, type GrsDocument } from '../../use-case/uc-harness'

test.describe.configure({ mode: 'serial' })
test.use({ locale: 'ja-JP' })

type Words = { ja: string; en: string }
type Lang = keyof Words
const DICTIONARY = JSON.parse(readFileSync(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as Record<string, any>
// Why: a vertical bar in a dictionary word is a break mark, not a character that is drawn on screen.
const unmarked = (word: string): string => word.replace(/\|/g, '')
const propertyWords = (id: string, milestone = false): Words => {
  const found = (DICTIONARY['properties'] as Array<{ specTableRowId: string; label: Words; milestoneLabel?: Words }>).find((one) => one.specTableRowId === id)
  if (found === undefined) throw new Error(`no words for ${id}`)
  const words = milestone && found.milestoneLabel !== undefined ? found.milestoneLabel : found.label
  return { ja: unmarked(words.ja), en: unmarked(words.en) }
}
const fieldPart = (name: string): Words => {
  const found = (DICTIONARY['propertyField'] as Array<{ part: string; text: Words }>).find((one) => one.part === name)
  if (found === undefined) throw new Error(`no propertyField part ${name}`)
  return found.text
}
const fill = (template: string, values: Record<string, string>): string => template.replace(/\{(\w+)\}/g, (_all, key: string) => values[key] ?? '')

const T016 = specTable('T-016')
const rowsOf = (target: string, kind?: 'task' | 'milestone'): string[] =>
  T016.rows.filter((one) => bare(one.cells[2] ?? '') === target && (kind === undefined || ['both', kind].includes(bare(one.cells[3] ?? '')))).map((one) => one.id)
const settingValue = (id: string, table = 'T-206'): number => Number(/([\d.]+)/.exec(specTable(table).rows.find((one) => one.id === id)?.cells[1] ?? '')?.[1] ?? 'NaN')
const S_589 = settingValue('S-589')
const S_590 = settingValue('S-590')
const S_248 = settingValue('S-248')
const S_128 = settingValue('S-128', 'T-209')
const S_503 = (specTable('T-236').rows.find((one) => one.id === 'S-503')?.cells ?? []).map((cell) => bare(cell).toLowerCase()).filter((cell) => /^#[0-9a-f]{6}$/.test(cell))

const PANEL = '[data-role="Properties Panel"]'
const ROW = (id: string): string => `${PANEL} div[data-field-row="${id}"]`

let page: Page
let template: GrsDocument

const groupId = (n: number): string => `a1a1a100-0000-4000-8000-${String(n).padStart(12, '0')}`
const G_TOP = groupId(1)
const G_CHILD = groupId(2)
const PARENT_NAME = 'Parent task of the mobile client workstream and its integration wave'
const LONG_PERSON = 'Integration test coordinator for the second delivery wave of the product'
const NAMES: Record<number, string> = {
  101: 'Forty Day Task',
  102: 'Two Day Task',
  103: 'Milestone M',
  104: 'Explicit Child',
  105: PARENT_NAME,
  106: 'Start Start Task',
  107: 'Hour Lag Task',
  108: 'Derived Child',
  109: 'Undecided Child',
  110: 'Minute Lag Task',
}
const MAIN_GROUP: Record<number, number> = { 101: 10, 102: 11, 106: 12, 107: 13, 110: 14, 103: 15 }

const fixtureText = (): string => {
  const style = (template.scheduleData.tasks[0]?.['grs'] as { style: Record<string, unknown> }).style
  const { taskShape: _shape, ...plain } = style as Record<string, unknown> & { taskShape?: unknown }
  const task = (uid: number, group: string, start: string, finish: string, more: Record<string, unknown> = {}): Record<string, unknown> => ({
    uid,
    name: NAMES[uid],
    start,
    finish,
    milestone: false,
    siblingIndex: 0,
    grs: { style, taskGroupId: group },
    ...more,
  })
  const tasks = [
    task(101, groupId(10), '2027-03-01T08:00:00', '2027-04-23T17:00:00', { actualStart: '2027-03-01T08:00:00', actualFinish: '2027-03-31T17:00:00' }),
    task(102, groupId(11), '2027-05-03T08:00:00', '2027-05-04T17:00:00', {
      actualStart: '2027-05-03T08:00:00',
      actualFinish: '2027-05-04T17:00:00',
      predecessorLinks: [{ predecessorUid: 101, type: 1, linkLag: 0, lagFormat: 7 }],
    }),
    task(106, groupId(12), '2027-05-05T08:00:00', '2027-05-11T17:00:00', { predecessorLinks: [{ predecessorUid: 102, type: 3, linkLag: 2 * S_128 * 10, lagFormat: 7 }] }),
    task(107, groupId(13), '2027-05-10T08:00:00', '2027-05-11T17:00:00', { predecessorLinks: [{ predecessorUid: 106, type: 0, linkLag: 3 * 60 * 10, lagFormat: 5 }] }),
    task(110, groupId(14), '2027-05-17T08:00:00', '2027-05-19T17:00:00', { predecessorLinks: [{ predecessorUid: 107, type: 1, linkLag: 30 * 10, lagFormat: 3 }] }),
    {
      ...task(103, groupId(15), '2027-03-10T17:00:00', '2027-03-10T17:00:00'),
      milestone: true,
      grs: { style: { ...plain, milestoneShape: 'diamond' }, taskGroupId: groupId(15) },
    },
    task(105, G_TOP, '2027-03-01T08:00:00', '2027-06-30T17:00:00'),
    task(104, G_CHILD, '2027-03-08T08:00:00', '2027-03-12T17:00:00', { parentTaskUid: 105, siblingIndex: 0 }),
    task(108, G_CHILD, '2027-03-15T08:00:00', '2027-03-19T17:00:00', { siblingIndex: 1 }),
    // Why: past the parent's finish, so no bar of the parent row holds it and the parent stays undecided.
    task(109, G_CHILD, '2027-07-05T08:00:00', '2027-07-09T17:00:00', { siblingIndex: 2 }),
  ]
  const theme = { color: { type: 'theme' } }
  const taskGroups = [
    { id: G_TOP, name: 'Parent Row', siblingIndex: 0, style: theme },
    { id: G_CHILD, name: 'Child Row', parentTaskGroupId: G_TOP, siblingIndex: 0, style: theme, showMode: 'shown' },
    ...Object.entries(MAIN_GROUP).map(([uid, n], i) => ({ id: groupId(n), name: `Row of ${NAMES[Number(uid)]}`, siblingIndex: i + 1, style: theme })),
  ]
  const { scrollPosition: _s, ...documentSettings } = template.documentSettings as Record<string, unknown>
  const doc = {
    $schema: (template as unknown as { $schema?: string }).$schema,
    grsJsonVersion: (template as unknown as { grsJsonVersion: string }).grsJsonVersion,
    documentStamp: template.documentStamp,
    documentSettings: {
      ...documentSettings,
      isTimeOfDayVisible: false,
      dayWidthPx: 8,
      scrollPosition: { type: 'fixed', leftEdgeDay: '2027-02-22', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: G_TOP, topEdgeTaskGroupOffsetPercent: 0 },
    },
    scheduleData: {
      ...template.scheduleData,
      highestIssuedUid: 5000,
      tasks,
      taskGroups,
      resources: [{ uid: 2001, name: LONG_PERSON, type: 1, isCostResource: false }],
      assignments: [{ uid: 2101, taskUid: 104, resourceUid: 2001 }],
    },
  }
  if (doc.$schema === undefined) delete (doc as { $schema?: string }).$schema
  expect(validateDocument(doc).errors, 'premise: the fixture is a document the schema accepts').toEqual([])
  return JSON.stringify(doc)
}

type Box = { x: number; y: number; w: number; h: number; right: number; bottom: number }
const boxOf = (selector: string): Promise<Box | null> =>
  page.evaluate((s) => {
    const r = document.querySelector(s)?.getBoundingClientRect()
    return r === undefined || r.width === 0 ? null : { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom }
  }, selector)

const blur = (): Promise<void> => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())

const apply = async (commands: unknown[]): Promise<boolean> => {
  await blur()
  const accepted = await page.evaluate((commands) => {
    const api = (window as any).grSchedulerAgentApi
    return api.applyCommands({ expectedStamp: api.readStamp(), commands }).isAccepted as boolean
  }, commands)
  await settle(page)
  return accepted
}

const showing = (): Promise<string> =>
  page.evaluate((panel) => {
    const one = document.querySelector(panel)
    if (one === null || getComputedStyle(one).display === 'none' || one.getBoundingClientRect().width === 0) return 'hidden'
    return one.getAttribute('data-showing') ?? 'shown'
  }, PANEL)

const panelRows = (): Promise<string[]> =>
  page.evaluate((panel) => Array.from(document.querySelectorAll(`${panel} div[data-field-row]`)).filter((one) => one.parentElement?.closest('div[data-field-row]') == null).map((one) => one.getAttribute('data-field-row') ?? ''), PANEL)

type RowRead = { name: string; values: string[]; text: string; editable: string | null; controls: number }
const readRow = (id: string): Promise<RowRead | null> =>
  page.evaluate(
    ({ panel, id }) => {
      const row = document.querySelector(`${panel} div[data-field-row="${id}"]`)
      if (row === null) return null
      const values = Array.from(row.querySelectorAll('input, textarea, select')).map((one) => {
        const entry = one as HTMLInputElement
        return entry.type === 'checkbox' ? String(entry.checked) : entry.value
      })
      const controls = Array.from(row.querySelectorAll('input, textarea, select, button')).filter((one) => !(one as HTMLInputElement).disabled && !(one as HTMLInputElement).readOnly).length
      return {
        name: (row.firstElementChild?.textContent ?? '').trim(),
        values,
        text: Array.from(row.children).slice(1).map((one) => (one as HTMLElement).innerText ?? one.textContent ?? '').join(' ').trim(),
        editable: row.getAttribute('data-editable'),
        controls,
      }
    },
    { panel: PANEL, id },
  )

const centerOf = async (figure: string): Promise<{ x: number; y: number }> => {
  const box = await boxOf(`[data-figure="${figure}"]`)
  if (box === null) throw new Error(`${figure} is not drawn`)
  return { x: box.x + box.w / 2, y: box.y + box.h / 2 }
}

const openTask = async (uid: number): Promise<void> => {
  await dismissNotifications()
  await blur()
  const at = await centerOf(`task-${uid}-plan`)
  await page.mouse.dblclick(at.x, at.y)
  await settle(page)
  await page.waitForSelector(`${PANEL}[data-showing="selection"]`)
  expect((await selection()).ids, `premise: task ${uid} is opened`).toEqual([String(uid)])
}

const selection = (): Promise<{ kinds: string[]; ids: string[] }> =>
  page.evaluate(() => {
    const held = (window as any).grSchedulerAgentApi.readSelection()
    const items = (held.selectedItems ?? []) as Array<Record<string, unknown>>
    return { kinds: items.map((one) => String(one['type'])), ids: items.map((one) => String(one['taskUid'] ?? one['commentBoxId'] ?? one['highlightBoxId'] ?? '')) }
  })

// Why: the line is pressed with the panel already shown, so the panel follows the selection rather than opening on it.
const openDependency = async (from: number, to: number): Promise<void> => {
  await openTask(to)
  const at = await page.evaluate((figure) => {
    const line = document.querySelector(`[data-figure="${figure}"]`) as SVGPolylineElement | null
    if (line === null) return null
    const matrix = line.getScreenCTM()
    const raw = (line.getAttribute('points') ?? '').trim().split(/\s+/).map((pair) => pair.split(',').map(Number) as [number, number])
    let best: { x: number; y: number; length: number } | null = null
    for (let i = 1; i < raw.length; i += 1) {
      const [a, b] = [raw[i - 1]!, raw[i]!]
      const length = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (best === null || length > best.length) best = { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, length }
    }
    if (best === null || matrix === null) return null
    return { x: matrix.a * best.x + matrix.c * best.y + matrix.e, y: matrix.b * best.x + matrix.d * best.y + matrix.f }
  }, `dep-${from}-${to}`)
  if (at === null) throw new Error(`dep-${from}-${to} is not drawn`)
  await page.mouse.click(at.x, at.y)
  await settle(page)
}

const openFixture = async (): Promise<void> => {
  await blur()
  await page.keyboard.press('Escape')
  await openByDrop(page, 'press-a1-items.json', fixtureText())
  await dismissNotifications()
}

const dismissNotifications = async (): Promise<void> => {
  for (let i = 0; i < 5; i += 1) {
    const button = page.locator('[data-role="Notification Area"] button[data-notification]')
    if ((await button.count()) === 0) return
    await button.first().click()
    await settle(page)
  }
}

const language = async (): Promise<Lang> => {
  const name = (await readRow('PR-1'))?.name ?? ''
  return name === propertyWords('PR-1').en || name === propertyWords('PR-1', true).en ? 'en' : 'ja'
}

const taskOf = async (uid: number): Promise<Record<string, any>> => {
  const found = (await readDocument(page)).scheduleData.tasks.find((one) => one['uid'] === uid)
  if (found === undefined) throw new Error(`task ${uid} is not in the document`)
  return found
}

// Why: a copy at width auto is the width the host draws the entry whole at, so a clipped entry shows up.
const entryWidths = (id: string): Promise<Array<{ type: string; value: string; width: number; natural: number; font: number }>> =>
  page.evaluate(
    ({ panel, id }) =>
      Array.from(document.querySelectorAll(`${panel} input[data-field-row="${id}"], ${panel} div[data-field-row="${id}"] input`))
        .filter((one, i, all) => all.indexOf(one) === i)
        .map((one) => {
          const entry = one as HTMLInputElement
          const copy = entry.cloneNode(true) as HTMLInputElement
          copy.style.width = 'auto'
          copy.style.minWidth = '0'
          copy.style.maxWidth = 'none'
          copy.style.flex = 'none'
          copy.style.position = 'absolute'
          copy.style.visibility = 'hidden'
          copy.value = entry.value
          entry.parentElement?.appendChild(copy)
          const natural = copy.getBoundingClientRect().width
          copy.remove()
          return { type: entry.type, value: entry.value, width: entry.getBoundingClientRect().width, natural, font: parseFloat(getComputedStyle(entry).fontSize) }
        }),
    { panel: PANEL, id },
  )

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT, locale: 'ja-JP' })
  await launch(page)
  await enableAgentApi(page)
  template = await readDocument(page)
  await openFixture()
})
test.afterAll(async () => {
  await page.close()
})

// Spec: FR-012, IMPS-460, IMPS-462, IMPS-468
test('DFC-682: 23 of 40 working days (57.5) is counted and shown as 58, the round() of FR-012', async () => {
  expect(await taskOf(101), 'FR-012: the document stores no Actual to Planned Duration').not.toHaveProperty('actualToPlannedDurationPercent')
  const stored = await countedPercentOf(page, 101)
  await openTask(101)
  const shown = await readRow('PR-9')
  test.info().annotations.push({ type: 'measured', description: `task 101 planned Mon 2027-03-01..Fri 04-23 (40 working days), actual 03-01..03-31 (23): counted actualToPlannedDurationPercent ${stored}; PR-9 shows values ${JSON.stringify(shown?.values)} text "${shown?.text}"` })
  expect(stored).toBe(58)
  expect([...(shown?.values ?? []), shown?.text ?? ''].join(' ')).toMatch(/(^|\D)58(\D|$)/)
})

// Spec: FR-012, IMPS-460
test('DFC-2067: a two-day task done exactly as planned reads 100, not 200', async () => {
  expect(await taskOf(102), 'FR-012: the document stores no Actual to Planned Duration').not.toHaveProperty('actualToPlannedDurationPercent')
  const stored = await countedPercentOf(page, 102)
  await openTask(102)
  const shown = await readRow('PR-9')
  test.info().annotations.push({ type: 'measured', description: `task 102 planned and done Mon 2027-05-03..Tue 05-04: counted actualToPlannedDurationPercent ${stored}; PR-9 shows ${JSON.stringify(shown?.values)} "${shown?.text}"` })
  expect(stored).toBe(100)
  expect([...(shown?.values ?? []), shown?.text ?? ''].join(' ')).toMatch(/(^|\D)100(\D|$)/)
})

// Spec: FR-006, IMPS-16, T-016, PR-34
test('DFC-1330: the name row is named by the kind (task name / milestone name) and a read-only UID row shows the uid', async () => {
  await openTask(101)
  const lang = await language()
  const taskName = await readRow('PR-1')
  const uid = await readRow('PR-34')
  await openTask(103)
  const milestoneName = await readRow('PR-1')
  test.info().annotations.push({ type: 'measured', description: `lang ${lang}; task PR-1 name "${taskName?.name}"; milestone PR-1 name "${milestoneName?.name}"; PR-34 name "${uid?.name}" values ${JSON.stringify(uid?.values)} text "${uid?.text}" controls ${uid?.controls}` })
  expect(taskName?.name).toBe(propertyWords('PR-1')[lang])
  expect(milestoneName?.name).toBe(propertyWords('PR-1', true)[lang])
  expect(uid?.name).toBe(propertyWords('PR-34')[lang])
  expect([...(uid?.values ?? []), uid?.text ?? ''].join(' ')).toContain('101')
  expect(uid?.controls, 'the UID row is read-only').toBe(0)
})

// Spec: FR-006, IMPS-21, IMPS-22, T-016
test('DFC-1332: a milestone shows only the milestone/both rows and a task only the task/both rows', async () => {
  await openTask(103)
  const milestoneRows = await panelRows()
  await openTask(101)
  const taskRows = await panelRows()
  test.info().annotations.push({ type: 'measured', description: `milestone rows ${milestoneRows.join(',')}; task rows ${taskRows.join(',')}` })
  expect(milestoneRows).toEqual(rowsOf('Task', 'milestone'))
  expect(taskRows).toEqual(rowsOf('Task', 'task'))
})

// Spec: FR-006, IMPS-26, IMPS-53, T-016
test('DFC-2182: the task rows stand in the T-016 order and the actual duration entry is as wide as the date entries', async () => {
  await openTask(101)
  const order = await panelRows()
  const length = await entryWidths('PR-5')
  const date = await entryWidths('PR-4')
  test.info().annotations.push({ type: 'measured', description: `rows ${order.join(',')}; PR-5 entry width ${length.map((one) => one.width.toFixed(1)).join('/')}; PR-4 entry width ${date.map((one) => one.width.toFixed(1)).join('/')}` })
  expect(order).toEqual(rowsOf('Task', 'task'))
  expect(length.length, 'premise: PR-5 draws one entry').toBe(1)
  expect(Math.abs((length[0]?.width ?? 0) - (date[0]?.width ?? -99))).toBeLessThanOrEqual(1)
})

// Spec: FR-006, IMPS-24, IMPS-25, IMPS-6
test('DFC-2169: a task shows only task rows, its look rows last; a task group shows only its own rows', async () => {
  await openTask(101)
  const taskRows = await panelRows()
  const groupRows = [...rowsOf('TaskGroup'), 'AT-53']
  const looks = ['PR-40', 'PR-39', 'PR-12']
  await blur()
  const name = page.locator(`[data-role="Task Group Title Tree"] [data-group-id="${groupId(10)}"] > span`).first()
  await name.click()
  await settle(page)
  const shownForGroup = await panelRows()
  test.info().annotations.push({ type: 'measured', description: `task rows ${taskRows.join(',')}; after pressing the task group name: ${await showing()} rows ${shownForGroup.join(',')}` })
  expect(taskRows.filter((one) => groupRows.includes(one) || /^MH-/.test(one)), 'no task group row on a task').toEqual([])
  expect(taskRows.slice(-looks.length), 'the look rows close the list').toEqual(looks)
  expect(shownForGroup.length, 'premise: the task group panel shows rows').toBeGreaterThan(0)
  expect(shownForGroup.filter((one) => !groupRows.includes(one) && !/^MH-/.test(one)), 'only task group rows').toEqual([])
})

// Spec: T-016, PR-3, PR-47
test('DFC-2179: the planned start and the planned finish stand on two rows, one date entry each', async () => {
  await openTask(101)
  const start = await boxOf(ROW('PR-3'))
  const finish = await boxOf(ROW('PR-47'))
  const startEntries = (await readRow('PR-3'))?.values ?? []
  const finishEntries = (await readRow('PR-47'))?.values ?? []
  test.info().annotations.push({ type: 'measured', description: `PR-3 row y ${start?.y.toFixed(1)}..${start?.bottom.toFixed(1)} entries ${JSON.stringify(startEntries)}; PR-47 row y ${finish?.y.toFixed(1)} entries ${JSON.stringify(finishEntries)}` })
  expect(startEntries).toEqual(['2027-03-01'])
  expect(finishEntries).toEqual(['2027-04-23'])
  expect(finish?.y ?? 0).toBeGreaterThanOrEqual((start?.bottom ?? Infinity) - 0.5)
})

// Spec: T-016, PR-8, FR-038
test('DFC-2184: the isSuspended row carries the PR-8 words and stands right after the plannedResume date', async () => {
  await openTask(101)
  const lang = await language()
  const order = await panelRows()
  const name = (await readRow('PR-8'))?.name
  test.info().annotations.push({ type: 'measured', description: `lang ${lang}; PR-8 name "${name}"; rows ${order.join(',')}` })
  expect(name).toBe(propertyWords('PR-8')[lang])
  expect(order.indexOf('PR-8')).toBe(order.indexOf('PR-7') + 1)
})

// Spec: FR-006, IMPS-35
test('DFC-2180: the check box of PR-8 starts at the left edge of the value column, like the date entry', async () => {
  await openTask(101)
  const check = await boxOf(`${PANEL} div[data-field-row="PR-8"] input[type="checkbox"]`)
  const date = await boxOf(`${PANEL} div[data-field-row="PR-3"] input`)
  test.info().annotations.push({ type: 'measured', description: `PR-8 check left ${check?.x.toFixed(2)}; PR-3 entry left ${date?.x.toFixed(2)}` })
  expect(check).not.toBeNull()
  expect(Math.abs((check?.x ?? 0) - (date?.x ?? 99))).toBeLessThanOrEqual(1)
})

// Spec: FR-006, IMPS-32, IMPS-33, IMPS-34, S-189, S-189a, S-190
// Why: BGQA83 Q10 (a) narrowed the color row's name column (S-189a); the names no longer share one right edge.
test('DFC-2038: the color row name is right-aligned in the IMPS-33 column, the other names keep S-189, and the swatches start at the value column', async () => {
  await openTask(101)
  const measured = await page.evaluate((panel) => {
    const row = (id: string): Element | null => document.querySelector(`${panel} div[data-field-row="${id}"]`)
    const range = document.createRange()
    const textRightOf = (element: Element | null | undefined): number => {
      if (!element) return NaN
      range.selectNodeContents(element)
      return range.getBoundingClientRect().right
    }
    const color = row('PR-12')
    const other = row('PR-3')
    const tier = color?.querySelector('[data-color-palette] > div')?.getBoundingClientRect().width ?? NaN
    return {
      rowLeft: color?.getBoundingClientRect().left ?? NaN,
      rowWidth: color?.getBoundingClientRect().width ?? NaN,
      tier,
      colorName: color?.firstElementChild?.getBoundingClientRect().right ?? NaN,
      colorText: textRightOf(color?.firstElementChild),
      otherLeft: other?.getBoundingClientRect().left ?? NaN,
      otherWidth: other?.getBoundingClientRect().width ?? NaN,
      otherName: other?.firstElementChild?.getBoundingClientRect().right ?? NaN,
      firstSwatch: color?.querySelector('[data-color-choice]')?.getBoundingClientRect().left ?? NaN,
    }
  }, PANEL)
  const s189 = settingValue('S-189')
  const s189a = settingValue('S-189a')
  const s190 = settingValue('S-190')
  const colorColumn = Math.max(0, Math.min((measured.rowWidth * s189a) / 100, measured.rowWidth - measured.tier - s190))
  test.info().annotations.push({ type: 'measured', description: JSON.stringify({ ...measured, s189, s189a, s190, colorColumn }) })
  expect([s189, s189a, s190].every(Number.isFinite), 'premise: S-189, S-189a and S-190 state numbers').toBe(true)
  expect(Math.abs(measured.colorName - measured.rowLeft - colorColumn), 'IMPS-33: the color name column is S-189a of the row, or narrower to keep the first tier in').toBeLessThanOrEqual(1.5)
  expect(Math.abs(measured.colorText - measured.colorName), 'IMPS-32: the color name is right-aligned in its column').toBeLessThanOrEqual(1.5)
  expect(Math.abs(measured.otherName - measured.otherLeft - (measured.otherWidth * s189) / 100), 'IMPS-33: a row that is not a color row keeps the S-189 column').toBeLessThanOrEqual(1.5)
  expect(Math.abs(measured.firstSwatch - (measured.colorName + s190)), 'IMPS-34: the swatches start at the value column').toBeLessThanOrEqual(1.5)
})

// Spec: T-016, PR-40, PR-39, PR-12, AT-104, FR-006, IMPS-8
test('DFC-1333: stroke width, stroke color and fill color are three rows; the stroke width takes whole px 1..10', async () => {
  await openTask(101)
  const rows = await panelRows()
  const colorsPerRow = await page.evaluate((panel) => ['PR-39', 'PR-12'].map((id) => document.querySelectorAll(`${panel} div[data-field-row="${id}"] [data-color-palette]`).length || (document.querySelector(`${panel} div[data-field-row="${id}"] [data-color-choice]`) ? 1 : 0)), PANEL)
  const entry = page.locator(`${PANEL} div[data-field-row="PR-40"] input`).first()
  await entry.fill('10')
  await entry.press('Enter')
  await settle(page)
  const atTen = ((await taskOf(101))['grs'] as any).style.stroke.widthPx
  await openTask(101)
  await page.locator(`${PANEL} div[data-field-row="PR-40"] input`).first().fill('11')
  await page.locator(`${PANEL} div[data-field-row="PR-40"] input`).first().press('Enter')
  await settle(page)
  await dismissNotifications()
  const atEleven = ((await taskOf(101))['grs'] as any).style.stroke.widthPx
  test.info().annotations.push({ type: 'measured', description: `look rows ${rows.slice(-3).join(',')}; color controls per color row ${JSON.stringify(colorsPerRow)}; typed 10 -> widthPx ${atTen}; typed 11 -> widthPx ${atEleven}` })
  expect(rows.slice(-3)).toEqual(['PR-40', 'PR-39', 'PR-12'])
  expect(colorsPerRow).toEqual([1, 1])
  expect(atTen).toBe(10)
  expect(atEleven, 'a width over 10 is not written').toBe(10)
})

// Spec: CV-9, S-338, S-530
test('DFC-2170: a color field is two rows of five swatches, T after the first, checker and O after the second; the chosen swatch has a thick frame', async () => {
  await openTask(101)
  const read = (): Promise<{ rows: Array<Array<{ kind: string; text: string }>>; chosen: Array<{ outline: number; border: number; shadow: string }> }> =>
    page.evaluate((panel) => {
      const field = document.querySelector(`${panel} div[data-field-row="PR-12"]`) as HTMLElement
      const entries = Array.from(field.querySelectorAll('[data-color-choice], [data-color-theme-entry], [data-color-custom-entry], [data-color-transparent-slot]'))
        .filter((one) => one.getBoundingClientRect().width > 0)
        .filter((one) => !Array.from(one.querySelectorAll('[data-color-choice], [data-color-theme-entry], [data-color-custom-entry], [data-color-transparent-slot]')).some((inner) => inner !== one))
      const kindOf = (one: Element): string =>
        one.hasAttribute('data-color-theme-entry') ? 'T' : one.hasAttribute('data-color-custom-entry') ? 'O' : one.hasAttribute('data-color-transparent-slot') || one.getAttribute('data-color-choice') === 'transparent' ? 'transparent' : 'swatch'
      const tops = [...new Set(entries.map((one) => Math.round(one.getBoundingClientRect().top)))].sort((a, b) => a - b)
      const rows = tops.map((top) =>
        entries
          .filter((one) => Math.round(one.getBoundingClientRect().top) === top)
          .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)
          .map((one) => ({ kind: kindOf(one), text: (one.textContent ?? '').trim() })),
      )
      const chosen = Array.from(field.querySelectorAll('[data-color-chosen]')).map((one) => {
        const style = getComputedStyle(one)
        return { outline: parseFloat(style.outlineWidth) || 0, border: parseFloat(style.borderTopWidth) || 0, shadow: style.boxShadow }
      })
      return { rows, chosen }
    }, PANEL)
  await page.locator(`${PANEL} div[data-field-row="PR-12"] [data-color-choice]`).first().click()
  await settle(page)
  await openTask(101)
  const seen = await read()
  test.info().annotations.push({ type: 'measured', description: `rows ${JSON.stringify(seen.rows.map((r) => r.map((e) => (e.kind === 'swatch' ? 's' : e.kind + (e.text ? '(' + e.text + ')' : ''))).join(' ')))}; chosen frames ${JSON.stringify(seen.chosen)}` })
  expect(seen.rows.map((r) => r.map((e) => e.kind))).toEqual([
    ['swatch', 'swatch', 'swatch', 'swatch', 'swatch', 'T'],
    ['swatch', 'swatch', 'swatch', 'swatch', 'swatch', 'transparent', 'O'],
  ])
  expect(seen.rows[0]?.[5]?.text).toBe('T')
  expect(seen.rows[1]?.[6]?.text).toBe('O')
  expect(seen.chosen.length, 'one chosen swatch is marked').toBe(1)
  expect(Math.max(seen.chosen[0]?.outline ?? 0, seen.chosen[0]?.border ?? 0, /\b2px\b/.test(seen.chosen[0]?.shadow ?? '') ? 2 : 0), 'the chosen frame is S-530 (2 px)').toBe(2)
  await page.keyboard.press('Control+z')
  await settle(page)
})

// Spec: FR-038, FR-006, IMPS-12, UC-003
test('DFC-1022: the item names follow the screen language (ja, then en after IC-21)', async () => {
  await openTask(101)
  const ids = rowsOf('Task', 'task').filter((one) => one !== 'PR-1')
  const readNames = async (): Promise<string[]> => Promise.all(ids.map(async (id) => (await readRow(id))?.name ?? ''))
  const ja = await readNames()
  await press(page, 'IC-21')
  await openTask(101)
  const en = await readNames()
  await press(page, 'IC-21')
  test.info().annotations.push({ type: 'measured', description: `ja names ${ja.join(' | ')}; en names ${en.join(' | ')}` })
  expect(ja).toEqual(ids.map((id) => propertyWords(id).ja))
  expect(en).toEqual(ids.map((id) => propertyWords(id).en))
})

// Spec: FR-038, FR-006, IMPS-76
test('DFC-2186: in English the item names are words, not column names', async () => {
  await press(page, 'IC-21')
  await openTask(101)
  const names = await Promise.all(rowsOf('Task', 'task').map(async (id) => ({ id, name: (await readRow(id))?.name ?? '' })))
  await press(page, 'IC-21')
  const columnLike = names.filter((one) => /[a-z][A-Z]/.test(one.name))
  test.info().annotations.push({ type: 'measured', description: names.map((one) => `${one.id} "${one.name}"`).join('; ') })
  expect(names.find((one) => one.id === 'PR-4')?.name).toBe(propertyWords('PR-4').en)
  expect(columnLike).toEqual([])
})

// Spec: FR-009, IMPS-366, IMPS-367, T-016, PR-41, PR-44
test('DFC-565: a selected dependency shows the four PredecessorLink rows and only the lag is editable', async () => {
  await openDependency(101, 102)
  const kinds = (await selection()).kinds
  const rows = await panelRows()
  const reads = await Promise.all(rows.map(async (id) => ({ id, row: await readRow(id) })))
  test.info().annotations.push({ type: 'measured', description: `selection ${kinds.join(',')}; rows ${reads.map((one) => `${one.id} editable=${one.row?.editable} controls=${one.row?.controls}`).join('; ')}` })
  expect(kinds).toEqual(['dependency'])
  expect(rows).toEqual(rowsOf('PredecessorLink'))
  expect(reads.filter((one) => (one.row?.controls ?? 0) > 0).map((one) => one.id)).toEqual(['PR-42'])
})

// Spec: FR-009, IMPS-317, IMPS-318, IMPS-368, T-018
test('DFC-1012: the dependency type is shown as FS / SS / FF and never as the stored number', async () => {
  const seen: string[] = []
  for (const [from, to, want] of [[101, 102, 'FS'], [102, 106, 'SS'], [106, 107, 'FF']] as const) {
    await openDependency(from, to)
    const row = await readRow('PR-41')
    const shown = [...(row?.values ?? []), row?.text ?? ''].join(' ').trim()
    seen.push(`${from}->${to}: "${shown}" controls ${row?.controls}`)
    expect(shown, `${from}->${to}`).toBe(want)
    expect(row?.controls, `${from}->${to}: the type is read-only`).toBe(0)
  }
  test.info().annotations.push({ type: 'measured', description: seen.join('; ') })
})

// Spec: FR-009, IMPS-369, T-016, PR-37, PR-38, PR-43, PR-44
test('DFC-1329: a task shows its predecessors and successors by name; the dependency shows both ends as name (UID n)', async () => {
  await openTask(102)
  const lang = await language()
  const predecessors = await readRow('PR-37')
  const successors = await readRow('PR-38')
  await openDependency(101, 102)
  const from = await readRow('PR-43')
  const to = await readRow('PR-44')
  const end = (uid: number): string => fill(fieldPart('dependencyEnd')[lang], { name: NAMES[uid] ?? '', uid: String(uid) })
  test.info().annotations.push({ type: 'measured', description: `task 102 PR-37 "${predecessors?.text}", PR-38 "${successors?.text}"; dependency PR-43 "${from?.text}", PR-44 "${to?.text}"` })
  expect(predecessors?.text).toContain(NAMES[101])
  expect(successors?.text).toContain(NAMES[106])
  expect(from?.text).toBe(end(101))
  expect(to?.text).toBe(end(102))
})

// Spec: T-016, PR-37, PR-38, T-018, FR-038
test('DFC-2183: one line per link; a type badge only when not FS, the lag only when not 0', async () => {
  await openTask(106)
  const lang = await language()
  const lines = (id: string): Promise<string[]> =>
    page.evaluate(({ panel, id }) => Array.from(document.querySelectorAll(`${panel} div[data-field-row="${id}"] [data-link-task-uid]`)).map((one) => (one.parentElement as HTMLElement).innerText.trim()), { panel: PANEL, id })
  const ssLine = await lines('PR-37')
  const ffLine = await lines('PR-38')
  await openTask(102)
  const fsLine = await lines('PR-37')
  const lag = fill(fieldPart('lagDays')[lang], { lag: '2' })
  test.info().annotations.push({ type: 'measured', description: `task 106 predecessors ${JSON.stringify(ssLine)}, successors ${JSON.stringify(ffLine)}; task 102 predecessors ${JSON.stringify(fsLine)}; lag words "${lag}"` })
  expect(ssLine.length).toBe(1)
  expect(ssLine[0]).toContain(NAMES[102])
  expect(ssLine[0]).toContain('SS')
  expect(ssLine[0]).toContain(lag)
  expect(ffLine[0]).toContain('FF')
  expect(fsLine.length).toBe(1)
  expect(fsLine[0]).toContain(NAMES[101])
  expect(fsLine[0]).not.toContain('FS')
  expect(fsLine[0]?.replace(NAMES[101] ?? '', '').trim()).toBe('')
})

// Spec: FR-009, IMPS-350, IMPS-351, IMPS-353, IMPS-354, IMPS-355, S-118
test('DFC-1798: the lag is shown and typed in working days and stored in tenths of a minute (format 7)', async () => {
  await openDependency(102, 106)
  const before = await readRow('PR-42')
  const entry = page.locator(`${PANEL} div[data-field-row="PR-42"] input, ${PANEL} div[data-field-row="PR-42"] textarea`).first()
  const kind = await entry.evaluate((one) => `${one.tagName} ${(one as HTMLInputElement).type} "${(one as HTMLInputElement).value}"`)
  await entry.fill('3')
  const filled = await entry.inputValue()
  await entry.press('Enter')
  await settle(page)
  const link = ((await taskOf(106))['predecessorLinks'] as Array<Record<string, number>>)[0]
  const minutesPerDay = Number((await readDocument(page)).scheduleData.project['minutesPerDay'] ?? S_128)
  test.info().annotations.push({ type: 'measured', description: `PR-42 entry ${kind}, filled "${filled}", showed ${JSON.stringify(before?.values)} for linkLag ${2 * S_128 * 10}; typed 3 -> linkLag ${link?.['linkLag']} lagFormat ${link?.['lagFormat']} (minutesPerDay ${minutesPerDay})` })
  expect(before?.values).toEqual(['2'])
  expect(link?.['linkLag']).toBe(3 * minutesPerDay * 10)
  expect(link?.['lagFormat']).toBe(7)
  await blur()
  await page.keyboard.press('Control+z')
  await settle(page)
})

const lagEntry = (): Promise<string> =>
  page.evaluate((panel) => {
    const entry = document.querySelector(`${panel} div[data-field-row="PR-42"] input`) as HTMLInputElement | null
    return entry === null ? 'no entry' : `entry type ${entry.type} value "${entry.value}" placeholder "${entry.placeholder}" shown text "${(entry.parentElement as HTMLElement).innerText.trim()}"`
  }, PANEL)

// Spec: FR-009, IMPS-350, IMPS-361
test('DFC-2465: in a document without the time of day, an hour lag reads 3h and a minute lag 30m', async () => {
  await openDependency(106, 107)
  const hours = await readRow('PR-42')
  const hourEntry = await lagEntry()
  await openDependency(107, 110)
  const minutes = await readRow('PR-42')
  const minuteEntry = await lagEntry()
  test.info().annotations.push({ type: 'measured', description: `format 5 linkLag 1800 shows ${JSON.stringify(hours?.values)} "${hours?.text}" (${hourEntry}); format 3 linkLag 300 shows ${JSON.stringify(minutes?.values)} "${minutes?.text}" (${minuteEntry})"` })
  expect([...(hours?.values ?? []), hours?.text ?? ''].join(' ').trim()).toBe('3h')
  expect([...(minutes?.values ?? []), minutes?.text ?? ''].join(' ').trim()).toBe('30m')
})

// Spec: FR-009, IMPS-352, IMPS-356
test('DFC-2466: with the time of day shown, a lag typed as "1d 2h" is written in the finest unit (format 5)', async () => {
  expect(await apply([{ type: 'editDocumentSettings', set: { isTimeOfDayVisible: true } }]), 'premise: the time of day is shown').toBe(true)
  await openDependency(102, 106)
  const entry = page.locator(`${PANEL} div[data-field-row="PR-42"] input, ${PANEL} div[data-field-row="PR-42"] textarea`).first()
  await entry.fill('1d 2h')
  await entry.press('Enter')
  await settle(page)
  const link = ((await taskOf(106))['predecessorLinks'] as Array<Record<string, number>>)[0]
  const minutesPerDay = Number((await readDocument(page)).scheduleData.project['minutesPerDay'] ?? S_128)
  test.info().annotations.push({ type: 'measured', description: `typed "1d 2h" -> linkLag ${link?.['linkLag']} lagFormat ${link?.['lagFormat']} (minutesPerDay ${minutesPerDay})` })
  await blur()
  await page.keyboard.press('Control+z')
  await settle(page)
  expect(await apply([{ type: 'editDocumentSettings', set: { isTimeOfDayVisible: false } }])).toBe(true)
  expect(link?.['lagFormat']).toBe(5)
  expect(link?.['linkLag']).toBe((minutesPerDay + 120) * 10)
})

// Spec: PTL-15, PTL-16, PTL-17, S-503
test('DFC-1850: an explicit parent is a blue underlined link with an x; the link jumps to the parent, the x removes it and one undo brings it back', async () => {
  await openTask(104)
  const look = await page.evaluate((panel) => {
    const row = document.querySelector(`${panel} div[data-field-row="PR-15"]`)
    const link = row?.querySelector('[data-link-task-uid]') as HTMLElement | null
    const style = link ? getComputedStyle(link) : null
    const hex = (rgb: string): string => '#' + (rgb.match(/\d+/g) ?? []).slice(0, 3).map((n) => Number(n).toString(16).padStart(2, '0')).join('')
    const buttons = Array.from(row?.querySelectorAll('button, [role="button"]') ?? []).filter((one) => !one.hasAttribute('data-link-task-uid'))
    return { uid: link?.getAttribute('data-link-task-uid') ?? null, text: link?.innerText ?? '', color: style ? hex(style.color) : '', underline: style?.textDecorationLine ?? '', buttons: buttons.map((one) => (one as HTMLElement).innerText || one.getAttribute('aria-label') || one.getAttribute('data-icon') || '?') }
  }, PANEL)
  await page.locator(`${PANEL} div[data-field-row="PR-15"] [data-link-task-uid]`).first().click()
  await settle(page)
  const jumped = (await selection()).ids
  const panelName = (await readRow('PR-1'))?.values
  await openFixture()
  // Why: the reopen's Escape closes the panel now that IMPS-468 shows no RS-52 to take it, and a double click on task 104
  // opens no closed panel, so task 101 opens the panel first and the panel then follows the selection to 104.
  await openTask(101)
  await openTask(104)
  const cross = page.locator(`${PANEL} div[data-field-row="PR-15"] button:not([data-link-task-uid])`).first()
  await cross.click()
  await settle(page)
  const removed = (await taskOf(104))['parentTaskUid']
  const afterRemove = (await readRow('PR-15'))?.text
  await blur()
  await page.keyboard.press('Control+z')
  await settle(page)
  const restored = (await taskOf(104))['parentTaskUid']
  test.info().annotations.push({ type: 'measured', description: `link uid ${look.uid} text "${look.text}" color ${look.color} underline ${look.underline} buttons ${JSON.stringify(look.buttons)}; after the press selection ${jumped.join(',')} panel name ${JSON.stringify(panelName)}; after x parentTaskUid ${removed} field "${afterRemove}"; after one undo ${restored}` })
  expect(look.uid).toBe('105')
  expect(S_503).toContain(look.color)
  expect(look.underline).toContain('underline')
  expect(look.buttons.length, 'one x beside the explicit parent').toBe(1)
  expect(jumped).toEqual(['105'])
  expect(panelName).toEqual([PARENT_NAME])
  expect(removed ?? null).toBeNull()
  expect(restored).toBe(105)
})

// Spec: PTL-15, FR-038
test('DFC-2192: the parent field says "(inferred)" for a derived parent, "undecided (n candidates)" and "none" in the screen language', async () => {
  await openTask(108)
  const lang = await language()
  const derived = await page.evaluate((panel) => {
    const row = document.querySelector(`${panel} div[data-field-row="PR-15"]`)
    return { text: (row?.lastElementChild as HTMLElement | null)?.innerText.trim() ?? '', link: row?.querySelector('[data-link-task-uid]')?.getAttribute('data-link-task-uid') ?? null, buttons: Array.from(row?.querySelectorAll('button') ?? []).filter((one) => !one.hasAttribute('data-link-task-uid')).length }
  }, PANEL)
  await openTask(109)
  const undecided = (await readRow('PR-15'))?.text
  await openTask(105)
  const root = (await readRow('PR-15'))?.text
  test.info().annotations.push({ type: 'measured', description: `lang ${lang}; derived "${derived.text}" link ${derived.link} x-buttons ${derived.buttons}; undecided "${undecided}"; root "${root}"` })
  expect(derived.text).toContain(fill(fieldPart('derivedParent')[lang], { name: '' }).trim())
  expect(derived.link).toBe('105')
  expect(derived.buttons, 'no x on a derived parent').toBe(0)
  expect(undecided).toBe(fill(fieldPart('undecidedParent')[lang], { n: '0' }))
  expect(root).toBe(fieldPart('noParent')[lang])
})

// Spec: FR-006, IMPS-61, IMPS-62, IMPS-63
test('DFC-2062: at the default width the parent and assignee fields stay inside the panel and a long name ends in an ellipsis', async () => {
  await openTask(104)
  const measured = await page.evaluate((panel) => {
    const p = document.querySelector(panel)?.getBoundingClientRect()
    const rightOf = (id: string): number => Math.max(...Array.from(document.querySelectorAll(`${panel} div[data-field-row="${id}"] *`)).map((one) => one.getBoundingClientRect().right))
    const link = document.querySelector(`${panel} div[data-field-row="PR-15"] [data-link-task-uid]`) as HTMLElement | null
    const style = link ? getComputedStyle(link) : null
    return { panelRight: p?.right ?? NaN, panelWidth: p?.width ?? NaN, parent: rightOf('PR-15'), assignee: rightOf('PR-16'), text: link?.innerText ?? '', overflow: style?.textOverflow ?? '', clipped: link ? link.scrollWidth > link.clientWidth : false }
  }, PANEL)
  test.info().annotations.push({ type: 'measured', description: JSON.stringify(measured) })
  expect(measured.parent).toBeLessThanOrEqual(measured.panelRight + 0.5)
  expect(measured.assignee).toBeLessThanOrEqual(measured.panelRight + 0.5)
  expect(measured.text.endsWith('\u2026') || (measured.overflow === 'ellipsis' && measured.clipped), 'the cut name shows the ellipsis').toBe(true)
})

// Spec: FR-052, IMPS-1790, S-606
test('DFC-2962: when the panel moves from a task to a dependency it goes back to the dependency default width', async () => {
  await openFixture()
  await openTask(102)
  const task = await boxOf(PANEL)
  await openDependency(101, 102)
  const held = await page.evaluate(() => (window as any).grSchedulerAgentApi.readSelection())
  const dependency = await boxOf(PANEL)
  const rows = await panelRows()
  const S_606 = settingValue('S-606')
  test.info().annotations.push({ type: 'measured', description: `task panel ${task?.w.toFixed(1)}px; after pressing the line: selection ${JSON.stringify(held)}, rows ${rows.join(',')}, panel ${dependency?.w.toFixed(1)}px (S-606 ${S_606})` })
  expect(rows).toEqual(rowsOf('PredecessorLink'))
  expect(Math.abs((dependency?.w ?? 0) - S_606)).toBeLessThanOrEqual(1)
})

// Spec: FR-006, IMPS-43, IMPS-44, IMPS-46, IMPS-48, S-589
test('DFC-2518: every date entry, empty or filled, is at least S-589 x its font and not narrower than the host draws it whole', async () => {
  await openTask(101)
  const seen: string[] = []
  const check = (where: string, all: Awaited<ReturnType<typeof entryWidths>>): void => {
    for (const one of all.filter((e) => e.type === 'date')) {
      seen.push(`${where} "${one.value}" ${one.width.toFixed(1)}px (font ${one.font}, S-589 ${(S_589 * one.font).toFixed(1)}, whole ${one.natural.toFixed(1)})`)
      expect(one.width, `${where}: S-589 x font`).toBeGreaterThanOrEqual(S_589 * one.font - 0.5)
      expect(one.width, `${where}: the host draws it whole`).toBeGreaterThanOrEqual(one.natural - 0.5)
    }
  }
  for (const id of ['PR-3', 'PR-47', 'PR-4', 'PR-6', 'PR-7', 'PR-10']) check(id, await entryWidths(id))
  await press(page, 'IC-17')
  await page.waitForSelector(`${PANEL}[data-showing="documentSettings"]`)
  for (const id of ['K-141', 'IC-44']) check(id, await entryWidths(id))
  test.info().annotations.push({ type: 'measured', description: seen.join('; ') })
  expect(seen.filter((one) => one.startsWith('PR-7') || one.startsWith('PR-10')).some((one) => one.includes('""')), 'premise: an empty date entry is measured').toBe(true)
  expect(seen.some((one) => one.startsWith('K-141')), 'premise: the fit span dates are measured').toBe(true)
  await press(page, 'IC-17')
})

// Spec: FR-006, IMPS-45, IMPS-46, TX-3, S-590
test('DFC-2525: with the time of day shown, the empty resume date and deadline are date-and-time entries as wide as S-590 x font and shown whole', async () => {
  expect(await apply([{ type: 'editDocumentSettings', set: { isTimeOfDayVisible: true } }]), 'premise: the time of day is shown').toBe(true)
  const seen: string[] = []
  try {
    await openTask(101)
    for (const id of ['PR-7', 'PR-10', 'PR-3']) {
      const all = await entryWidths(id)
      for (const one of all) {
        seen.push(`${id} ${one.type} "${one.value}" ${one.width.toFixed(1)}px (font ${one.font}, S-590 ${(S_590 * one.font).toFixed(1)}, whole ${one.natural.toFixed(1)})`)
        expect(one.type, `${id} is a date and time entry`).toBe('datetime-local')
        expect(one.width, `${id}: S-590 x font`).toBeGreaterThanOrEqual(S_590 * one.font - 0.5)
        expect(one.width, `${id}: drawn whole`).toBeGreaterThanOrEqual(one.natural - 0.5)
      }
    }
  } finally {
    test.info().annotations.push({ type: 'measured', description: seen.join('; ') })
    await apply([{ type: 'editDocumentSettings', set: { isTimeOfDayVisible: false } }])
  }
})

// Spec: FR-006, IMPS-53, S-589, S-590
test('DFC-2870: the actual duration entry is as wide as the actual date entries, with the time of day shown and hidden', async () => {
  const seen: string[] = []
  for (const shown of [true, false]) {
    expect(await apply([{ type: 'editDocumentSettings', set: { isTimeOfDayVisible: shown } }])).toBe(true)
    await openTask(101)
    const length = await entryWidths('PR-5')
    const start = await entryWidths('PR-4')
    seen.push(`time ${shown ? 'shown' : 'hidden'}: PR-5 ${length.map((one) => one.width.toFixed(1)).join('/')} PR-4 ${start.map((one) => `${one.type} ${one.width.toFixed(1)}`).join('/')}`)
    expect(length.length, 'premise: one PR-5 entry').toBe(1)
    expect(Math.abs((length[0]?.width ?? 0) - (start[0]?.width ?? -99)), `time ${shown ? 'shown' : 'hidden'}`).toBeLessThanOrEqual(1)
  }
  test.info().annotations.push({ type: 'measured', description: seen.join('; ') })
})

// Spec: FR-054, IV-14
test('DFC-3489: a date and time typed with the year 0075 is not read as 1975; it is refused and nothing is written', async () => {
  expect(await apply([{ type: 'editDocumentSettings', set: { isTimeOfDayVisible: true } }])).toBe(true)
  let after = ''
  try {
    await openTask(101)
    const before = String((await taskOf(101))['start'])
    const entry = page.locator(`${PANEL} div[data-field-row="PR-3"] input`).first()
    await entry.fill('0075-03-03T10:00')
    await entry.press('Enter')
    await settle(page)
    after = String((await taskOf(101))['start'])
    test.info().annotations.push({ type: 'measured', description: `PR-3 typed 0075-03-03 10:00: start before ${before}, after ${after}; notifications "${(await page.locator('[data-role="Notification Area"]').innerText()).replace(/\s+/g, ' ').slice(0, 160)}"` })
    expect(after.startsWith('1975'), 'the year is not moved into the 1900s').toBe(false)
    expect(after).toBe(before)
  } finally {
    await dismissNotifications()
    await apply([{ type: 'editDocumentSettings', set: { isTimeOfDayVisible: false } }])
  }
})

// Spec: FR-054, T-350
test('DFC-2470: a date written without a time is read on its side: the start at 08:00, the finish at 17:00', async () => {
  const doc = JSON.parse(fixtureText()) as { documentSettings: Record<string, unknown>; scheduleData: { tasks: Array<Record<string, unknown>> } }
  const one = doc.scheduleData.tasks.find((t) => t['uid'] === 101)!
  one['start'] = '2027-03-01'
  one['finish'] = '2027-03-03'
  delete one['actualStart']
  delete one['actualFinish']
  doc.documentSettings['isTimeOfDayVisible'] = true
  await blur()
  await openByDrop(page, 'press-a1-date-only.json', JSON.stringify(doc))
  await dismissNotifications()
  try {
    await openTask(101)
    const start = (await readRow('PR-3'))?.values ?? []
    const finish = (await readRow('PR-47'))?.values ?? []
    test.info().annotations.push({ type: 'measured', description: `start "2027-03-01" -> PR-3 ${JSON.stringify(start)}; finish "2027-03-03" -> PR-47 ${JSON.stringify(finish)}` })
    expect(start).toEqual(['2027-03-01T08:00'])
    expect(finish).toEqual(['2027-03-03T17:00'])
  } finally {
    await openFixture()
  }
})

// Spec: FR-006, IMPS-61, IMPS-62, S-248
test('DFC-646: in a 1600 x 900 window, at the default and the narrowest panel, the parent and assignee fields do not run past the panel right edge', async () => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await settle(page)
  const seen: string[] = []
  try {
    await openTask(104)
    for (const when of ['default', 'narrowest']) {
      if (when === 'narrowest') {
        const p = await boxOf(PANEL)
        await page.mouse.move((p?.x ?? 0) + 1, 450)
        await page.mouse.down()
        await page.mouse.move(1595, 450, { steps: 10 })
        await page.mouse.up()
        await settle(page)
      }
      const measured = await page.evaluate((panel) => {
        const p = document.querySelector(panel)?.getBoundingClientRect()
        const rightOf = (id: string): number => Math.max(...Array.from(document.querySelectorAll(`${panel} div[data-field-row="${id}"] *`)).filter((one) => one.getBoundingClientRect().width > 0).map((one) => one.getBoundingClientRect().right))
        return { right: p?.right ?? NaN, width: p?.width ?? NaN, parent: rightOf('PR-15'), assignee: rightOf('PR-16') }
      }, PANEL)
      seen.push(`${when}: panel width ${measured.width.toFixed(1)} right ${measured.right.toFixed(1)}; PR-15 right ${measured.parent.toFixed(1)}; PR-16 right ${measured.assignee.toFixed(1)}`)
      expect(measured.parent, `${when}: PR-15`).toBeLessThanOrEqual(measured.right + 0.5)
      expect(measured.assignee, `${when}: PR-16`).toBeLessThanOrEqual(measured.right + 0.5)
      if (when === 'narrowest') expect(measured.width, 'premise: the panel stops at S-248').toBeLessThanOrEqual(S_248 + 1)
    }
  } finally {
    test.info().annotations.push({ type: 'measured', description: seen.join('; ') })
    await page.setViewportSize(VIEWPORT)
    await openFixture()
  }
})
