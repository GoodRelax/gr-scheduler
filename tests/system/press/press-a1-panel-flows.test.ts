// File: press-a1-panel-flows.test: Press (prebeta 2026-12): A1 ledger rows on how the Properties Panel opens, follows and takes keys, pressed on the shipped build dist/index.html. Spec-only.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { bare, specTable } from '../../contract/spec-table'
import { VIEWPORT, enableAgentApi, launch, press, pressRowControl, readDocument, revealTaskGroup, settle } from '../../use-case/uc-harness'

test.describe.configure({ mode: 'serial' })
test.use({ locale: 'ja-JP' })

type Words = { ja: string; en: string }
const DICTIONARY = JSON.parse(readFileSync(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as Record<string, any>
const propertyWords = (id: string): Words => {
  const found = (DICTIONARY['properties'] as Array<{ specTableRowId: string; label: Words }>).find((one) => one.specTableRowId === id)
  if (found === undefined) throw new Error(`no words for ${id}`)
  return { ja: found.label.ja.replace(/\|/g, ''), en: found.label.en.replace(/\|/g, '') }
}
const T016 = specTable('T-016')
const inputTypeOf = (id: string): string => bare(T016.rows.find((one) => one.id === id)?.cells[1] ?? '')
const settingValue = (table: string, id: string, cell = 1): number => Number(/([\d.]+)/.exec(specTable(table).rows.find((one) => one.id === id)?.cells[cell] ?? '')?.[1] ?? 'NaN')
const S_171 = settingValue('T-206', 'S-171')
const S_248 = settingValue('T-206', 'S-248')
const S_602 = settingValue('T-206', 'S-602')
const S_603 = settingValue('T-206', 'S-603')
const S_604 = settingValue('T-206', 'S-604')
const S_605 = settingValue('T-206', 'S-605')
const FONT_SIZE = ((): { initial: number; min: number; max: number } => {
  const cells = specTable('T-217').rows.find((one) => one.id === 'S-624')?.cells.map((cell) => bare(cell)) ?? []
  const numbers = cells.filter((cell) => /^\d+$/.test(cell)).map(Number)
  return { initial: numbers[0] ?? NaN, min: numbers[1] ?? NaN, max: numbers[2] ?? NaN }
})()
const LOOK_ORDER = ['stroke.widthPx', 'stroke.color', 'fill.color', 'fill.opacityPercent', 'font.color']

const PANEL = '[data-role="Properties Panel"]'
const ROW = (id: string): string => `${PANEL} div[data-field-row="${id}"]`
const FIELD = '[data-assignee-field="PR-16"]'
const LIST = '[data-assignee-list="PR-16"]'

let page: Page

type Box = { x: number; y: number; w: number; h: number; right: number; bottom: number }
const boxOf = (selector: string): Promise<Box | null> =>
  page.evaluate((s) => {
    const r = document.querySelector(s)?.getBoundingClientRect()
    return r === undefined || r.width === 0 ? null : { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom }
  }, selector)

const blur = (): Promise<void> => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())

const pressAt = async (x: number, y: number): Promise<void> => {
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.up()
  await settle(page)
}

const showing = (): Promise<string> =>
  page.evaluate((panel) => {
    const one = document.querySelector(panel)
    if (one === null || getComputedStyle(one).display === 'none' || one.getBoundingClientRect().width === 0) return 'hidden'
    return one.getAttribute('data-showing') ?? 'shown'
  }, PANEL)

const panelWidth = (): Promise<{ width: number; left: number; sideScrolls: number }> =>
  page.evaluate((panel) => {
    const one = document.querySelector(panel) as HTMLElement | null
    const r = one?.getBoundingClientRect()
    const sideScrolls = one === null ? 0 : [one, ...one.querySelectorAll('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(e).overflowX)).length
    return { width: r?.width ?? 0, left: r?.x ?? 0, sideScrolls }
  }, PANEL)

const panelRows = (): Promise<string[]> =>
  page.evaluate((panel) => Array.from(document.querySelectorAll(`${panel} div[data-field-row]`)).filter((one) => one.parentElement?.closest('div[data-field-row]') == null).map((one) => one.getAttribute('data-field-row') ?? ''), PANEL)

const rowName = (id: string): Promise<string> => page.locator(ROW(id)).first().evaluate((one) => (one.firstElementChild?.textContent ?? '').trim())

const ensureHidden = async (): Promise<void> => {
  for (let i = 0; i < 4 && (await showing()) !== 'hidden'; i += 1) {
    await blur()
    await page.keyboard.press('Escape')
    await settle(page)
  }
}

const planCenter = async (uid: number): Promise<{ x: number; y: number }> => {
  const box = await boxOf(`[data-figure="task-${uid}-plan"]`)
  if (box === null) throw new Error(`task ${uid} is not drawn`)
  return { x: box.x + box.w / 2, y: box.y + box.h / 2 }
}

const dismissNotifications = async (): Promise<void> => {
  for (let i = 0; i < 5 && (await page.locator('[data-role="Notification Area"] button[data-notification]').count()) > 0; i += 1) {
    await page.locator('[data-role="Notification Area"] button[data-notification]').first().click()
    await settle(page)
  }
}

const openTask = async (uid: number): Promise<void> => {
  await dismissNotifications()
  await blur()
  const at = await planCenter(uid)
  await page.mouse.dblclick(at.x, at.y)
  await settle(page)
  await page.waitForSelector(`${PANEL}[data-showing="selection"]`)
}

const document_ = (): ReturnType<typeof readDocument> => readDocument(page)

const selection = (): Promise<{ kinds: string[]; ids: string[]; groups: string[] }> =>
  page.evaluate(() => {
    const held = (window as any).grSchedulerAgentApi.readSelection()
    const items = (held.selectedItems ?? []) as Array<Record<string, unknown>>
    return { kinds: items.map((one) => String(one['type'])), ids: items.map((one) => String(one['taskUid'] ?? one['commentBoxId'] ?? one['highlightBoxId'] ?? '')), groups: ((held.taskGroupIds ?? []) as string[]).map(String) }
  })

// Why: on-screen tasks whose bar is wide enough to press and lies inside the lanes, so presses do not land on a panel.
const visibleTasks = async (count: number): Promise<number[]> =>
  page.evaluate((count) => {
    const lanes = document.querySelector('[data-role="Schedule Canvas"]')?.getBoundingClientRect()
    const found: number[] = []
    for (const one of Array.from(document.querySelectorAll('[data-figure$="-plan"]'))) {
      const m = /^task-(\d+)-plan$/.exec(one.getAttribute('data-figure') ?? '')
      const r = one.getBoundingClientRect()
      if (!m || !lanes || r.width < 16 || r.x < lanes.x + 260 || r.right > lanes.right - 620 || r.y < lanes.y + 60 || r.bottom > lanes.bottom - 60) continue
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      if (top !== one && !one.contains(top) && !(top?.getAttribute('data-figure') ?? '').startsWith(`task-${m[1]}-`)) continue
      found.push(Number(m[1]))
      if (found.length >= count) break
    }
    return found
  }, count)

// Why: a run of bare band wide and tall enough to drag a new task or box on, away from both panels.
const freeRun = async (width: number, below = 0, tall = 12): Promise<{ x: number; y: number } | null> =>
  page.evaluate(
    ({ width, below, tall }) => {
      const isBand = (x: number, y: number): boolean => /-band$/.test(document.elementFromPoint(x, y)?.getAttribute('data-figure') ?? '')
      for (let y = Math.max(220, below); y < 900; y += 12)
        for (let x = 520; x < 1150; x += 20) {
          let ok = true
          for (let dx = 0; dx <= width && ok; dx += 10) for (let dy = -6; dy <= tall - 6 && ok; dy += 6) ok = isBand(x + dx, y + dy)
          if (ok) return { x, y }
        }
      return null
    },
    { width, below, tall },
  )

const createTask = async (at: { x: number; y: number }): Promise<void> => {
  if ((await page.getAttribute('[data-icon="IC-23"]', 'data-armed')) !== 'true') await press(page, 'IC-23')
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  for (let i = 1; i <= 6; i += 1) await page.mouse.move(at.x + (120 * i) / 6, at.y)
  await page.mouse.up()
}

const disarm = async (): Promise<void> => {
  if ((await page.getAttribute('[data-icon="IC-23"]', 'data-armed')) === 'true') await press(page, 'IC-23')
}

const placeCommentBox = async (at: { x: number; y: number }, text: string): Promise<string> => {
  const before = new Set(((await document_()).scheduleData.commentBoxes ?? []).map((one) => String(one['id'])))
  await dismissNotifications()
  await ensureHidden()
  for (let i = 0; i < 3 && ((await selection()).ids.length > 0 || (await selection()).groups.length > 0); i += 1) {
    await page.keyboard.press('Escape')
    await settle(page)
  }
  if ((await page.getAttribute('[data-icon="IC-35"]', 'data-armed')) === 'true') await press(page, 'IC-35')
  await press(page, 'IC-35')
  const armed = await page.getAttribute('[data-icon="IC-35"]', 'data-armed')
  const under = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.getAttribute('data-figure') ?? document.elementFromPoint(x, y)?.tagName ?? 'none', at)
  await pressAt(at.x, at.y)
  const afterPress = await page.evaluate(() => {
    const active = document.activeElement as HTMLElement | null
    return `active ${active?.tagName ?? ''} ${active?.getAttribute('data-field-row') ?? ''}; IC-35 ${document.querySelector('[data-icon="IC-35"]')?.getAttribute('data-armed')}; panel ${document.querySelector('[data-role="Properties Panel"]')?.getAttribute('data-showing') ?? ''}; selection ${JSON.stringify((window as any).grSchedulerAgentApi.readSelection())}`
  })
  await page.keyboard.type(text)
  await blur()
  await settle(page)
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await settle(page)
  const made = ((await document_()).scheduleData.commentBoxes ?? []).map((one) => String(one['id'])).find((id) => !before.has(id))
  if (made === undefined) throw new Error(`no comment box was made at ${JSON.stringify(at)} (IC-35 armed ${armed}, under the press ${under}; after the press ${afterPress})`)
  return made
}

const openFigure = async (figure: string): Promise<void> => {
  await dismissNotifications()
  const box = await boxOf(`[data-figure="${figure}"]`)
  if (box === null) throw new Error(`${figure} is not drawn`)
  await blur()
  await page.mouse.dblclick(box.x + box.w / 2, box.y + box.h / 2)
  await settle(page)
}

const notifications = (): Promise<string> => page.evaluate(() => Array.from(document.querySelectorAll('[data-role="Notification Area"]')).map((one) => (one as HTMLElement).innerText).join(' | '))

const assignedNames = async (uid: number): Promise<string[]> => {
  const schedule = (await document_()).scheduleData
  const named = new Map((schedule.resources ?? []).map((one) => [one['uid'], String(one['name'])]))
  return (schedule.assignments ?? []).filter((one) => one['taskUid'] === uid).map((one) => named.get(one['resourceUid']) ?? '?')
}

const openAssigneeList = async (uid: number): Promise<void> => {
  await openTask(uid)
  await page.locator(`${FIELD} > button[data-field-kind="choice"]`).click()
  await settle(page)
  await page.waitForSelector(LIST)
}

const pressInList = async (selector: string, uid: number, count: number): Promise<void> => {
  const at = await page.locator(selector).first().boundingBox()
  if (at === null) throw new Error(`${selector} is not drawn`)
  await pressAt(at.x + at.width / 2, at.y + at.height / 2)
  await expect.poll(async () => (await assignedNames(uid)).length, { timeout: 10_000 }).toBe(count)
}

const groupOf = async (): Promise<{ id: string; name: { x: number; y: number } }> => {
  const box = await page.locator('[data-role="Task Group Title Tree"] [data-group-id] > span').first().boundingBox()
  const id = await page.locator('[data-role="Task Group Title Tree"] [data-group-id]').first().getAttribute('data-group-id')
  if (box === null || id === null) throw new Error('no task group row is drawn')
  return { id, name: { x: box.x + Math.min(60, box.width / 2), y: box.y + box.height / 2 } }
}

const openGroup = async (): Promise<string> => {
  await blur()
  const group = await groupOf()
  await pressAt(group.name.x, group.name.y)
  return group.id
}

const bandHeight = (group: string): Promise<number> =>
  page.evaluate((id) => document.querySelector(`[data-figure="task-group-${id}-band"]`)?.getBoundingClientRect().height ?? NaN, group)
const readout = (): Promise<number> => page.evaluate((panel) => Number(/(\d+)/.exec((document.querySelector(`${panel} div[data-field-row="MH-3"]`) as HTMLElement | null)?.innerText ?? '')?.[1] ?? 'NaN'), PANEL)
const verticalRatio = async (): Promise<number> => Number(((await document_()).documentSettings['verticalZoom'] as { ratio?: number } | undefined)?.ratio ?? NaN)
// Why: the key table does not say which wheel direction zooms in, so the direction is found by trying one and reading the ratio.
const altWheel = async (notches: number, way: 'in' | 'out'): Promise<void> => {
  const canvas = await boxOf('[data-role="Schedule Canvas"]')
  await page.mouse.move((canvas?.x ?? 0) + (canvas?.w ?? 0) / 2, (canvas?.y ?? 0) + (canvas?.h ?? 0) / 2)
  const turn = async (dy: number, n: number): Promise<void> => {
    await page.keyboard.down('Alt')
    for (let i = 0; i < n; i += 1) await page.mouse.wheel(0, dy)
    await page.keyboard.up('Alt')
    await settle(page)
  }
  const before = await verticalRatio()
  await turn(way === 'out' ? 120 : -120, notches)
  const after = await verticalRatio()
  if ((way === 'out' && after > before) || (way === 'in' && after < before)) await turn(way === 'out' ? -120 : 120, notches * 2)
}

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT, locale: 'ja-JP' })
  await launch(page)
  await enableAgentApi(page)
})
test.afterAll(async () => {
  await page.close()
})

// Spec: FR-052, IMPS-1788, IMPS-1790, S-171, S-602, S-603, S-604, S-605
test('DFC-2962: the panel opens at the default width of its content (settings, task, comment box, highlight box, task group) with no side scroll bar', async () => {
  test.setTimeout(180_000)
  const seen: string[] = []
  const take = async (what: string, want: number): Promise<void> => {
    const shown = await panelWidth()
    seen.push(`${what} ${shown.width.toFixed(1)}px (want ${want}) side scrolls ${shown.sideScrolls}`)
    expect(Math.abs(shown.width - want), what).toBeLessThanOrEqual(1)
    expect(shown.sideScrolls, `${what}: no side scroll bar`).toBe(0)
  }
  try {
    const spot = await freeRun(160)
    expect(spot, 'premise: bare band for the boxes').not.toBeNull()
    const box = await placeCommentBox({ x: spot!.x, y: spot!.y }, 'Width box')
    await press(page, 'IC-17')
    await take('document settings', S_171)
    const [uid] = await visibleTasks(1)
    await openTask(uid!)
    await take('task', S_602)
    await openFigure(`comment-${box}`)
    await take('comment box', S_604)
    await ensureHidden()
    if ((await page.getAttribute('[data-icon="IC-36"]', 'data-armed')) !== 'true') await press(page, 'IC-36')
    const free = await freeRun(140, (spot?.y ?? 0) + 60, 60)
    expect(free, 'premise: bare band for a highlight box').not.toBeNull()
    await page.mouse.move(free!.x, free!.y - 4)
    await page.mouse.down()
    await page.mouse.move(free!.x + 60, free!.y + 20)
    await page.mouse.move(free!.x + 120, free!.y + 50)
    await page.mouse.up()
    await settle(page)
    await page.keyboard.press('Escape')
    await settle(page)
    const highlight = String(((await document_()).scheduleData.highlightBoxes ?? [])[0]?.['id'])
    const frame = await boxOf(`[data-figure="box-${highlight}"]`)
    await page.mouse.dblclick((frame?.x ?? 0) + 1, (frame?.y ?? 0) + (frame?.h ?? 0) / 2)
    await settle(page)
    await take('highlight box', S_605)
    await ensureHidden()
    await openGroup()
    if ((await showing()) === 'hidden') await openGroup()
    await take('task group', S_603)
  } finally {
    test.info().annotations.push({ type: 'measured', description: seen.join('; ') })
    await ensureHidden()
  }
})

// Spec: FR-006, IMPS-7, IMPS-8, IMPS-9, IMPS-10, T-016
test('DFC-1412 DFC-2171: the comment box and highlight box rows run stroke width, stroke color, fill color, fill opacity, font color, one color a row', async () => {
  const comment = String(((await document_()).scheduleData.commentBoxes ?? [])[0]?.['id'])
  const highlight = String(((await document_()).scheduleData.highlightBoxes ?? [])[0]?.['id'])
  const read = async (): Promise<{ rows: string[]; colors: Record<string, number> }> => {
    const rows = await panelRows()
    const colors = await page.evaluate((panel) => Object.fromEntries(Array.from(document.querySelectorAll(`${panel} div[data-field-row]`)).map((one) => [one.getAttribute('data-field-row') ?? '', one.querySelectorAll('[data-color-theme-entry]').length])), PANEL)
    return { rows, colors }
  }
  await openFigure(`comment-${comment}`)
  const forComment = await read()
  await ensureHidden()
  const frame = await boxOf(`[data-figure="box-${highlight}"]`)
  await page.mouse.dblclick((frame?.x ?? 0) + 1, (frame?.y ?? 0) + (frame?.h ?? 0) / 2)
  await settle(page)
  const forHighlight = await read()
  await ensureHidden()
  const looks = (target: string): string[] => {
    const all = T016.rows.filter((one) => bare(one.cells[2] ?? '') === target)
    return LOOK_ORDER.flatMap((column) => all.filter((one) => bare(one.cells[0] ?? '').endsWith(column)).map((one) => one.id))
  }
  test.info().annotations.push({ type: 'measured', description: `comment box rows ${forComment.rows.join(',')} colors per row ${JSON.stringify(forComment.colors)}; highlight box rows ${forHighlight.rows.join(',')} colors per row ${JSON.stringify(forHighlight.colors)}` })
  expect(forComment.rows.filter((id) => looks('CommentBox').includes(id))).toEqual(looks('CommentBox'))
  expect(forHighlight.rows.filter((id) => looks('HighlightBox').includes(id))).toEqual(looks('HighlightBox'))
  for (const [id, n] of [...Object.entries(forComment.colors), ...Object.entries(forHighlight.colors)]) expect(n, `${id}: at most one color field`).toBeLessThanOrEqual(1)
  for (const id of [...looks('CommentBox'), ...looks('HighlightBox')].filter((one) => inputTypeOf(one) === '\u8272')) {
    expect((forComment.colors[id] ?? forHighlight.colors[id]) ?? 0, `${id} holds one color field`).toBe(1)
  }
})

// Spec: FR-006, IMPS-28, T-016
test('DFC-1600: the comment box text is a multi-line entry and its three color rows are color fields', async () => {
  const comment = String(((await document_()).scheduleData.commentBoxes ?? [])[0]?.['id'])
  await openFigure(`comment-${comment}`)
  const kinds = await page.evaluate((panel) => {
    const of = (id: string): string => {
      const row = document.querySelector(`${panel} div[data-field-row="${id}"]`)
      if (row === null) return 'missing'
      if (row.querySelector('[data-color-theme-entry]')) return 'color'
      if (row.querySelector('textarea')) return 'multi-line'
      return row.querySelector('input')?.type ?? 'other'
    }
    return { 'PR-21': of('PR-21'), 'PR-28': of('PR-28'), 'PR-45': of('PR-45'), 'PR-46': of('PR-46') }
  }, PANEL)
  await ensureHidden()
  test.info().annotations.push({ type: 'measured', description: JSON.stringify(kinds) })
  expect(kinds).toEqual({ 'PR-21': 'multi-line', 'PR-28': 'color', 'PR-45': 'color', 'PR-46': 'color' })
})

// Spec: FR-006, IMPS-9, T-016
test('DFC-3348: the font size row stands right under the comment box text', async () => {
  const comment = String(((await document_()).scheduleData.commentBoxes ?? [])[0]?.['id'])
  await openFigure(`comment-${comment}`)
  const rows = await panelRows()
  const text = await boxOf(ROW('PR-21'))
  const size = await boxOf(ROW('PR-50'))
  await ensureHidden()
  test.info().annotations.push({ type: 'measured', description: `rows ${rows.join(',')}; PR-21 bottom ${text?.bottom.toFixed(1)}, PR-50 top ${size?.y.toFixed(1)}` })
  expect(rows.indexOf('PR-50')).toBe(rows.indexOf('PR-21') + 1)
  expect(size?.y ?? 0).toBeGreaterThanOrEqual((text?.bottom ?? Infinity) - 0.5)
})

// Spec: T-016, S-624, AT-168
test('DFC-3347: the comment box font size is named Font Size, shows 10 for a new box and takes 8..24 only', async () => {
  const comment = String(((await document_()).scheduleData.commentBoxes ?? [])[0]?.['id'])
  const sizeOf = async (): Promise<unknown> => ((await document_()).scheduleData.commentBoxes ?? []).find((one) => one['id'] === comment)?.['style']?.['font']?.['sizePx'] ?? null
  const initial = String(await sizeOf())
  await openFigure(`comment-${comment}`)
  const name = await rowName('PR-50')
  const shown = await page.locator(`${ROW('PR-50')} input`).first().inputValue()
  const typed: string[] = []
  for (const value of ['7', '8', '25']) {
    await openFigure(`comment-${comment}`)
    const entry = page.locator(`${ROW('PR-50')} input`).first()
    await entry.fill(value)
    await entry.press('Enter')
    await settle(page)
    typed.push(`${value} -> ${String(await sizeOf())}`)
  }
  await dismissNotifications()
  await ensureHidden()
  test.info().annotations.push({ type: 'measured', description: `name "${name}"; new box shows "${shown}"; typed ${typed.join(', ')}; S-624 ${JSON.stringify(FONT_SIZE)}` })
  expect([propertyWords('PR-50').ja, propertyWords('PR-50').en]).toContain(name)
  expect(shown).toBe(String(FONT_SIZE.initial))
  expect(typed).toEqual([`7 -> ${initial}`, `8 -> ${FONT_SIZE.min}`, `25 -> ${FONT_SIZE.min}`])
})

// Spec: AT-168, FR-019, T-016
test('DFC-3345: a comment box takes its own font size and draws its text at it', async () => {
  const comment = String(((await document_()).scheduleData.commentBoxes ?? [])[0]?.['id'])
  // Why: the box text may be drawn apart from the box figure and wrapped into lines, so every drawn piece of it is read.
  const drawnFont = (): Promise<number> =>
    page.evaluate(() => {
      const leaves = Array.from(document.querySelectorAll('[data-role="Schedule Canvas"] *')).filter((one) => {
        const text = (one.textContent ?? '').trim()
        return one.children.length === 0 && text !== '' && 'Width box'.includes(text) && one.getBoundingClientRect().width > 0
      })
      return Math.max(...leaves.map((one) => parseFloat(one.getAttribute('font-size') ?? getComputedStyle(one).fontSize)))
    })
  await openFigure(`comment-${comment}`)
  const entry = page.locator(`${ROW('PR-50')} input`).first()
  await entry.fill('10')
  await entry.press('Enter')
  await settle(page)
  const atTen = await drawnFont()
  await openFigure(`comment-${comment}`)
  await page.locator(`${ROW('PR-50')} input`).first().fill('20')
  await page.locator(`${ROW('PR-50')} input`).first().press('Enter')
  await settle(page)
  const atTwenty = await drawnFont()
  const stored = ((await document_()).scheduleData.commentBoxes ?? []).find((one) => one['id'] === comment)?.['style']?.['font']?.['sizePx']
  const others = ((await document_()).scheduleData.commentBoxes ?? []).filter((one) => one['id'] !== comment).map((one) => one['style']?.['font']?.['sizePx'] ?? null)
  await ensureHidden()
  test.info().annotations.push({ type: 'measured', description: `stored ${stored}; drawn text font ${atTen}px at 10, ${atTwenty}px at 20; other boxes ${JSON.stringify(others)}` })
  expect(stored).toBe(20)
  expect(atTwenty / atTen).toBeCloseTo(2, 1)
})

// Spec: PR-48, CM-100, ZO-9, FR-031
test('DFC-2973: [Bring to Front] moves the comment box last in the order, and one undo takes it back', async () => {
  // Why: a highlight box answers a press near its frame although the point reads as bare band, so both boxes go below it.
  const highlight = String(((await document_()).scheduleData.highlightBoxes ?? [])[0]?.['id'])
  const frame = await boxOf(`[data-figure="box-${highlight}"]`)
  const spot = await freeRun(200, (frame?.bottom ?? 0) + 40, 60)
  expect(spot, 'premise: bare band for two boxes').not.toBeNull()
  const first = await placeCommentBox({ x: spot!.x, y: spot!.y }, 'Back box AAAA')
  const second = await placeCommentBox({ x: spot!.x + 20, y: spot!.y + 6 }, 'Front box BBBB')
  const body = await boxOf(`[data-figure="comment-${first}"]`)
  const order = async (): Promise<string[]> => ((await document_()).scheduleData.commentBoxes ?? []).map((one) => String(one['id']))
  const before = await order()
  await page.mouse.click((body?.x ?? 0) + 3, (body?.y ?? 0) + 3)
  await settle(page)
  await page.mouse.dblclick((body?.x ?? 0) + 3, (body?.y ?? 0) + 3)
  await settle(page)
  await page.click(`${PANEL} [data-field-row="PR-48"]`)
  await settle(page)
  const brought = await order()
  await blur()
  await page.keyboard.press('Control+z')
  await settle(page)
  const undone = await order()
  await ensureHidden()
  test.info().annotations.push({ type: 'measured', description: `order before ${before.join(',')}; after PR-48 on ${first}: ${brought.join(',')}; after one undo ${undone.join(',')}` })
  expect(before.slice(-2)).toEqual([first, second])
  expect(brought.slice(-2)).toEqual([second, first])
  expect(undone).toEqual(before)
})

// Spec: FR-072, T-280
test('DFC-700: with the panel hidden, pressing one bar and then another does not open the panel', async () => {
  await ensureHidden()
  const [a, b] = await visibleTasks(2)
  const first = await planCenter(a!)
  await pressAt(first.x, first.y)
  const second = await planCenter(b!)
  await pressAt(second.x, second.y)
  const after = await showing()
  const selected = (await selection()).ids
  await page.mouse.dblclick(second.x, second.y)
  await settle(page)
  const opened = await showing()
  await ensureHidden()
  test.info().annotations.push({ type: 'measured', description: `pressed task ${a} then ${b}: panel ${after}, selection ${selected.join(',')}; double-click: panel ${opened}` })
  expect(selected).toEqual([String(b)])
  expect(after).toBe('hidden')
  expect(opened, 'premise: a double-click opens it').toBe('selection')
})

// Spec: FR-072, T-280
test('DFC-706: with the document settings shown, pressing a bar moves the panel to that task', async () => {
  await ensureHidden()
  await press(page, 'IC-17')
  const before = await showing()
  const [uid] = await visibleTasks(1)
  const at = await planCenter(uid!)
  await pressAt(at.x, at.y)
  const after = await showing()
  const name = await page.locator(`${ROW('PR-1')} input, ${ROW('PR-1')} textarea`).first().inputValue()
  const want = String((await document_()).scheduleData.tasks.find((one) => one['uid'] === uid)?.['name'])
  await ensureHidden()
  test.info().annotations.push({ type: 'measured', description: `before ${before}; pressed task ${uid}: panel ${after}, PR-1 "${name}" (task name "${want}")` })
  expect(before).toBe('documentSettings')
  expect(after).toBe('selection')
  expect(name).toBe(want)
})

// Spec: FR-072, T-280, IC-17
test('DFC-677: from a hidden panel, the settings entrance shows the settings and a second press hides the panel', async () => {
  await ensureHidden()
  await press(page, 'IC-17')
  const first = await showing()
  await press(page, 'IC-17')
  const second = await showing()
  test.info().annotations.push({ type: 'measured', description: `IC-17 from hidden: ${first}; IC-17 again: ${second}` })
  expect(first).toBe('documentSettings')
  expect(second).toBe('hidden')
})

// Spec: IMPS-1767, IMPS-1769
test('DFC-3842: with the panel shown, the vertical scroll bar touches the panel left edge with no gap', async () => {
  await press(page, 'IC-17')
  const bar = await boxOf('[data-role="Scrollbars"][data-axis="vertical"]')
  const panel = await boxOf(PANEL)
  await ensureHidden()
  test.info().annotations.push({ type: 'measured', description: `vertical bar right ${bar?.right}; panel left ${panel?.x}` })
  expect(Math.abs((bar?.right ?? 0) - (panel?.x ?? 99))).toBeLessThanOrEqual(0.5)
})

// Spec: IMPS-2004, MK-1
test('DFC-2172: a plain wheel over the panel scrolls the panel, not the schedule', async () => {
  await ensureHidden()
  await press(page, 'IC-17')
  const panel = await boxOf(PANEL)
  const readScroll = (): Promise<number> => page.evaluate((p) => Math.max(...[document.querySelector(p), ...Array.from(document.querySelector(p)?.querySelectorAll('*') ?? [])].map((one) => (one as HTMLElement | null)?.scrollTop ?? 0)), PANEL)
  const bandTop = (): Promise<number> => page.evaluate(() => document.querySelector('[data-role="Schedule Canvas"] [data-figure$="-band"]')?.getBoundingClientRect().top ?? NaN)
  const before = { panel: await readScroll(), band: await bandTop(), place: JSON.stringify((await document_()).documentSettings['scrollPosition'] ?? null) }
  await page.mouse.move((panel?.x ?? 0) + (panel?.w ?? 0) / 2, (panel?.y ?? 0) + (panel?.h ?? 0) / 2)
  for (let i = 0; i < 4; i += 1) await page.mouse.wheel(0, 200)
  await settle(page)
  const after = { panel: await readScroll(), band: await bandTop(), place: JSON.stringify((await document_()).documentSettings['scrollPosition'] ?? null) }
  await ensureHidden()
  test.info().annotations.push({ type: 'measured', description: `panel scrollTop ${before.panel} -> ${after.panel}; first band top ${before.band} -> ${after.band}; scrollPosition ${before.place} -> ${after.place}` })
  expect(after.panel).toBeGreaterThan(before.panel)
  expect(after.band).toBe(before.band)
  expect(after.place).toBe(before.place)
})

// Spec: T-016, FR-038
test('DFC-2173: a selected task group names its name row "task group name"', async () => {
  await ensureHidden()
  await openGroup()
  const name = await rowName((await panelRows()).find((one) => one === 'PR-18' || one === 'AT-53') ?? 'PR-18')
  await ensureHidden()
  test.info().annotations.push({ type: 'measured', description: `PR-18 name "${name}"` })
  expect([propertyWords('PR-18').ja, propertyWords('PR-18').en]).toContain(name)
})

// Spec: AS-3, CM-45
test('DFC-944: unchecking the seated person in the assignee list frees only that assignment and deletes nothing', async () => {
  await ensureHidden()
  const uid = 16
  const tasks = (await document_()).scheduleData.tasks.length
  const others = ((await document_()).scheduleData.assignments ?? []).filter((one) => one['taskUid'] !== uid).length
  const seated = await assignedNames(uid)
  await openAssigneeList(uid)
  const resource = ((await document_()).scheduleData.resources ?? []).find((one) => one['name'] === seated[0])?.['uid']
  await pressInList(`${LIST} [data-assignee-person="${String(resource)}"]`, uid, seated.length - 1)
  const after = { names: await assignedNames(uid), tasks: (await document_()).scheduleData.tasks.length, others: ((await document_()).scheduleData.assignments ?? []).filter((one) => one['taskUid'] !== uid).length }
  await page.keyboard.press('Escape')
  await blur()
  await page.keyboard.press('Control+z')
  await settle(page)
  await ensureHidden()
  test.info().annotations.push({ type: 'measured', description: `task ${uid} seated ${JSON.stringify(seated)} -> ${JSON.stringify(after.names)}; tasks ${tasks} -> ${after.tasks}; other assignments ${others} -> ${after.others}` })
  expect(seated.length, 'premise: task 16 has a seated person').toBeGreaterThan(0)
  expect(after.names).toEqual(seated.slice(1))
  expect(after.tasks).toBe(tasks)
  expect(after.others).toBe(others)
})

// Spec: AS-5, IN-5a, SK-3
test('DFC-945: Backspace and Delete in the assignee filter edit the filter and delete no task', async () => {
  await ensureHidden()
  const count = (await document_()).scheduleData.tasks.length
  await openAssigneeList(16)
  const filter = page.locator(`${LIST} input[data-assignee-filter]`)
  await filter.click()
  await page.keyboard.type('Writer', { delay: 30 })
  await page.keyboard.press('Backspace')
  const afterBackspace = await filter.inputValue()
  await page.keyboard.press('Home')
  await page.keyboard.press('Delete')
  const afterDelete = await filter.inputValue()
  const tasks = (await document_()).scheduleData.tasks.length
  await page.keyboard.press('Escape')
  await ensureHidden()
  test.info().annotations.push({ type: 'measured', description: `typed Writer; Backspace -> "${afterBackspace}"; Home, Delete -> "${afterDelete}"; tasks ${count} -> ${tasks}` })
  expect(afterBackspace).toBe('Write')
  expect(afterDelete).toBe('rite')
  expect(tasks).toBe(count)
})

// Spec: AS-5, AS-7, IC-123, IC-124, SV-4
test('DFC-1331: one assignee entry per task; its list narrows by part of a name, sorts up and down, and typed text alone makes no person', async () => {
  await ensureHidden()
  const people = ((await document_()).scheduleData.resources ?? []).length
  await openTask(16)
  const entries = await page.evaluate((panel) => {
    const row = document.querySelector(`${panel} div[data-field-row="PR-16"]`)
    return { fields: row?.querySelectorAll('[data-assignee-field]').length ?? 0, selects: row?.querySelectorAll('select').length ?? 0, datalists: row?.querySelectorAll('input[list]').length ?? 0 }
  }, PANEL)
  await page.locator(`${FIELD} > button[data-field-kind="choice"]`).click()
  await settle(page)
  const names = (): Promise<string[]> => page.evaluate((list) => Array.from(document.querySelectorAll(`${list} [data-assignee-person]`)).filter((one) => (one as HTMLElement).offsetParent !== null).map((one) => (one as HTMLElement).innerText.trim()), LIST)
  await page.click(`${LIST} [data-icon="IC-123"]`)
  await settle(page)
  const up = await names()
  await page.click(`${LIST} [data-icon="IC-124"]`)
  await settle(page)
  const down = await names()
  await page.click(`${LIST} input[data-assignee-filter]`)
  await page.keyboard.type('lyst', { delay: 30 })
  await settle(page)
  const narrowed = await names()
  await page.keyboard.press('Control+a')
  await page.keyboard.type('Nobody Here', { delay: 20 })
  await page.keyboard.press('Enter')
  await settle(page)
  const peopleAfter = ((await document_()).scheduleData.resources ?? []).length
  await page.keyboard.press('Escape')
  await ensureHidden()
  test.info().annotations.push({ type: 'measured', description: `entries ${JSON.stringify(entries)}; ascending ${up.slice(0, 4).join('/')}..; descending ${down.slice(0, 4).join('/')}..; filter "lyst" -> ${narrowed.join('/')}; typed unknown + Enter: people ${people} -> ${peopleAfter}` })
  expect(entries).toEqual({ fields: 1, selects: 0, datalists: 0 })
  expect(up).toEqual([...up].sort((a, b) => a.localeCompare(b)))
  expect(down).toEqual([...up].reverse())
  expect(narrowed.length).toBeGreaterThan(0)
  expect(narrowed.every((one) => one.toLowerCase().includes('lyst'))).toBe(true)
  expect(narrowed.length).toBeLessThan(up.length)
  expect(peopleAfter).toBe(people)
})

// Spec: AS-5, AS-13, FR-059
test('DFC-2972: the assignee list has the filter on top and the add item last; the first checked is the primary, shown as "primary, ..."', async () => {
  await ensureHidden()
  const uid = 16
  await openAssigneeList(uid)
  await page.click(`${LIST} input[data-assignee-filter]`)
  await page.keyboard.type('Zz Person', { delay: 20 })
  await settle(page)
  const layout = await page.evaluate((list) => {
    const top = (s: string): number => document.querySelector(`${list} ${s}`)?.getBoundingClientRect().top ?? NaN
    const persons = Array.from(document.querySelectorAll(`${list} [data-assignee-person]`)).map((one) => one.getBoundingClientRect().top)
    return { filter: top('input[data-assignee-filter]'), icons: top('[data-icon]'), lastPerson: persons.length ? Math.max(...persons) : -Infinity, add: top('[data-assignee-add]') }
  }, LIST)
  await page.keyboard.press('Control+a')
  await page.keyboard.press('Backspace')
  await settle(page)
  await pressInList(`${LIST} [data-icon="IC-126"]`, uid, 0)
  const uidOf = async (name: string): Promise<number> => Number(((await document_()).scheduleData.resources ?? []).find((one) => one['name'] === name)?.['uid'])
  await pressInList(`${LIST} [data-assignee-person="${String(await uidOf('Writer A'))}"]`, uid, 1)
  await pressInList(`${LIST} [data-assignee-person="${String(await uidOf('Analyst B'))}"]`, uid, 2)
  const order = await assignedNames(uid)
  await page.keyboard.press('Escape')
  await settle(page)
  const field = (await page.locator(`${FIELD} > button[data-field-kind="choice"] > span`).first().innerText()).trim()
  await ensureHidden()
  test.info().annotations.push({ type: 'measured', description: `list tops: filter ${layout.filter}, icons ${layout.icons}, last person ${layout.lastPerson}, add ${layout.add}; after uncheck all, Writer A, Analyst B: ${JSON.stringify(order)}; field "${field}"` })
  expect(layout.filter).toBeLessThan(layout.icons)
  expect(layout.icons).toBeLessThan(layout.add)
  expect(layout.add).toBeGreaterThan(layout.lastPerson)
  expect(order).toEqual(['Writer A', 'Analyst B'])
  expect(field).toBe('Writer A, \u2026')
})

// Spec: AS-5, IN-5a
test('DFC-3100: every letter typed into the assignee filter stays in it, Backspace deletes a letter, and the document does not change', async () => {
  await ensureHidden()
  await openAssigneeList(16)
  const before = JSON.stringify((await document_()).documentSettings)
  const count = (await document_()).scheduleData.tasks.length
  const filter = page.locator(`${LIST} input[data-assignee-filter]`)
  await filter.click()
  await page.keyboard.type('Developer fnpyFNPY', { delay: 30 })
  const typed = await filter.inputValue()
  await page.keyboard.press('Backspace')
  const erased = await filter.inputValue()
  const after = JSON.stringify((await document_()).documentSettings)
  const tasks = (await document_()).scheduleData.tasks.length
  await page.keyboard.press('Escape')
  await ensureHidden()
  test.info().annotations.push({ type: 'measured', description: `filter "${typed}" then Backspace "${erased}"; document settings changed ${before !== after}; tasks ${count} -> ${tasks}` })
  expect(typed).toBe('Developer fnpyFNPY')
  expect(erased).toBe('Developer fnpyFNP')
  expect(after).toBe(before)
  expect(tasks).toBe(count)
})

// Spec: AS-5, IN-5a, SK-25
test('DFC-3101: typing "Tony" into the assignee filter opens no question and keeps the document', async () => {
  await ensureHidden()
  await openAssigneeList(16)
  const count = (await document_()).scheduleData.tasks.length
  const filter = page.locator(`${LIST} input[data-assignee-filter]`)
  await filter.click()
  await page.keyboard.type('Tony', { delay: 40 })
  await settle(page)
  const typed = await filter.inputValue()
  const question = await page.locator('[data-role="Confirmation Message"]').count()
  const tasks = (await document_()).scheduleData.tasks.length
  await page.keyboard.press('Escape')
  await ensureHidden()
  test.info().annotations.push({ type: 'measured', description: `filter "${typed}"; confirmations on screen ${question}; tasks ${count} -> ${tasks}` })
  expect(typed).toBe('Tony')
  expect(question).toBe(0)
  expect(tasks).toBe(count)
})

// Spec: IN-6, SK-19
test('DFC-3103: typing a year into a date entry digit by digit tells nothing and writes nothing until it is settled', async () => {
  await ensureHidden()
  const uid = 16
  await openTask(uid)
  const before = String((await document_()).scheduleData.tasks.find((one) => one['uid'] === uid)?.['actualStart'])
  const notificationsBefore = await notifications()
  const entry = await page.locator(`${ROW('PR-4')} input`).first().boundingBox()
  await page.mouse.click((entry?.x ?? 0) + 8, (entry?.y ?? 0) + (entry?.height ?? 0) / 2)
  const steps: string[] = []
  for (const key of ['2', '0', '2', '7']) {
    await page.keyboard.press(key)
    await settle(page)
    const now = String((await document_()).scheduleData.tasks.find((one) => one['uid'] === uid)?.['actualStart'])
    const said = await notifications()
    steps.push(`${key}: actualStart ${now}, notifications changed ${said !== notificationsBefore}`)
  }
  await page.keyboard.press('Escape')
  await settle(page)
  const after = String((await document_()).scheduleData.tasks.find((one) => one['uid'] === uid)?.['actualStart'])
  if (after !== before) {
    await blur()
    await page.keyboard.press('Control+z')
    await settle(page)
  }
  await ensureHidden()
  test.info().annotations.push({ type: 'measured', description: `PR-4 of task ${uid} before ${before}; ${steps.join('; ')}` })
  expect(steps).toEqual(['2', '0', '2', '7'].map((key) => `${key}: actualStart ${before}, notifications changed false`))
})

// Spec: FR-042, MH-1, MH-2, MH-3, IMPS-17
test('DFC-2176: the minimum height is a check, a px entry and a read-only current height, with no word for "none"', async () => {
  await ensureHidden()
  const group = await openGroup()
  const layout = await page.evaluate((panel) => {
    const of = (id: string): { top: number; text: string; check: boolean; entry: { value: string; disabled: boolean } | null } | null => {
      const row = document.querySelector(`${panel} div[data-field-row="${id}"]`) as HTMLElement | null
      if (row === null) return null
      const entry = row.querySelector('input:not([type="checkbox"])') as HTMLInputElement | null
      return { top: row.getBoundingClientRect().top, text: row.innerText.trim(), check: row.querySelector('input[type="checkbox"]') !== null, entry: entry ? { value: entry.value, disabled: entry.disabled || entry.readOnly } : null }
    }
    return { mh2: of('MH-2'), pr20: of('PR-20'), mh3: of('MH-3') }
  }, PANEL)
  const minHeight = (await document_()).scheduleData.taskGroups.find((one) => one['id'] === group)?.['minHeightPx'] ?? null
  await ensureHidden()
  test.info().annotations.push({ type: 'measured', description: `minHeightPx ${minHeight}; ${JSON.stringify(layout)}` })
  expect(minHeight, 'premise: no minimum height on the first task group').toBeNull()
  expect(layout.mh2?.check, 'MH-2 is a check').toBe(true)
  expect(layout.pr20?.entry, 'PR-20 is an entry').not.toBeNull()
  expect(layout.pr20?.entry?.value, 'unchecked: the entry is empty').toBe('')
  expect(layout.pr20?.entry?.disabled, 'unchecked: the entry cannot be typed into').toBe(true)
  expect(layout.mh3?.text ?? '', 'MH-3 shows the current height').toMatch(/\d/)
  expect((layout.mh2?.top ?? 0) < (layout.pr20?.top ?? 0) && (layout.pr20?.top ?? 0) < (layout.mh3?.top ?? 0), 'check above the entry above the readout').toBe(true)
  expect([layout.mh2?.text, layout.pr20?.text, layout.mh3?.text].join(' '), 'no word for no minimum').not.toMatch(/\u306a\u3057|\bnone\b|\bnull\b/)
})

// Spec: FR-042, DS-13, MH-1
test('DFC-2177: the minimum height does not shrink with the vertical zoom', async () => {
  await ensureHidden()
  await altWheel(5, 'in')
  const ratioZoomedIn = await verticalRatio()
  const group = await openGroup()
  await page.locator(`${ROW('MH-2')} input[type="checkbox"]`).click()
  await settle(page)
  const natural = await bandHeight(group)
  const wanted = Math.round(natural) + 60
  const entry = page.locator(`${ROW('PR-20')} input:not([type="checkbox"])`).first()
  await entry.fill(String(wanted))
  await entry.press('Enter')
  await settle(page)
  const stored = (await document_()).scheduleData.taskGroups.find((one) => one['id'] === group)?.['minHeightPx']
  const ratioBefore = await verticalRatio()
  await altWheel(5, 'out')
  const ratioAfter = await verticalRatio()
  const height = await bandHeight(group)
  const shown = await readout()
  test.info().annotations.push({ type: 'measured', description: `natural band ${natural.toFixed(1)}px; minHeightPx ${stored}; vertical ratio zoomed in to ${ratioZoomedIn}, then ${ratioBefore} -> ${ratioAfter}; band ${height.toFixed(1)}px; MH-3 reads ${shown}` })
  expect(stored).toBe(wanted)
  expect(ratioAfter, 'premise: the vertical zoom went out').toBeLessThan(ratioBefore)
  expect(height).toBeGreaterThanOrEqual(wanted - 0.5)
  expect(shown).toBeGreaterThanOrEqual(wanted)
  await page.locator(`${ROW('MH-2')} input[type="checkbox"]`).click()
  await settle(page)
  await ensureHidden()
})

// Spec: MH-4, WS-2
test('DFC-1260: with a number half typed in the minimum height, Alt+wheel changes the vertical zoom, the current height follows and the typing and focus stay', async () => {
  await ensureHidden()
  const group = await openGroup()
  await page.locator(`${ROW('MH-2')} input[type="checkbox"]`).click()
  await settle(page)
  const entry = page.locator(`${ROW('PR-20')} input:not([type="checkbox"])`).first()
  await entry.click()
  await entry.press('Control+a')
  await page.keyboard.type('17')
  const ratioBefore = await verticalRatio()
  const shownBefore = await readout()
  await altWheel(3, 'in')
  const ratioAfter = await verticalRatio()
  const shownAfter = await readout()
  const value = await entry.inputValue()
  const focused = await entry.evaluate((one) => one === document.activeElement)
  test.info().annotations.push({ type: 'measured', description: `group ${group}; vertical ratio ${ratioBefore} -> ${ratioAfter}; MH-3 ${shownBefore} -> ${shownAfter}; entry "${value}" focused ${focused}` })
  await page.keyboard.press('Escape')
  await blur()
  await page.locator(`${ROW('MH-2')} input[type="checkbox"]`).click()
  await settle(page)
  await ensureHidden()
  expect(ratioAfter).not.toBe(ratioBefore)
  expect(shownAfter).not.toBe(shownBefore)
  expect(value).toBe('17')
  expect(focused).toBe(true)
})

// Spec: MH-4, IMPS-2004
test('DFC-2178: a plain wheel over the focused minimum height entry leaves the typed number and the focus alone', async () => {
  await ensureHidden()
  await openGroup()
  await page.locator(`${ROW('MH-2')} input[type="checkbox"]`).click()
  await settle(page)
  const entry = page.locator(`${ROW('PR-20')} input:not([type="checkbox"])`).first()
  await entry.click()
  await entry.press('Control+a')
  await page.keyboard.type('61')
  const box = await entry.boundingBox()
  await page.mouse.move((box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2)
  for (const dy of [-100, -100, -100, 100, 100]) await page.mouse.wheel(0, dy)
  await settle(page)
  const value = await entry.inputValue()
  const focused = await entry.evaluate((one) => one === document.activeElement)
  test.info().annotations.push({ type: 'measured', description: `typed 61, five plain wheel notches over the entry: value "${value}", focused ${focused}` })
  await page.keyboard.press('Escape')
  await blur()
  await page.locator(`${ROW('MH-2')} input[type="checkbox"]`).click()
  await settle(page)
  await ensureHidden()
  expect(value).toBe('61')
  expect(focused).toBe(true)
})

// Spec: IN-5a, IN-5b, FR-091
test('DFC-651: letters typed right after a task is drawn reach its name field, not the shortcuts', async () => {
  await ensureHidden()
  const before = (await document_()).documentSettings
  const count = (await document_()).scheduleData.tasks.length
  const uids = new Set((await document_()).scheduleData.tasks.map((one) => Number(one['uid'])))
  const spot = await freeRun(130)
  expect(spot, 'premise: bare band to draw on').not.toBeNull()
  await createTask(spot!)
  await page.keyboard.type('fnpy Task')
  await settle(page)
  await page.keyboard.press('Enter')
  await settle(page)
  const after = await document_()
  const made = after.scheduleData.tasks.find((one) => !uids.has(Number(one['uid'])))
  await disarm()
  await ensureHidden()
  test.info().annotations.push({ type: 'measured', description: `tasks ${count} -> ${after.scheduleData.tasks.length}; new task name "${made?.['name']}"; dayWidthPx ${before['dayWidthPx']} -> ${after.documentSettings['dayWidthPx']}` })
  expect(after.scheduleData.tasks.length).toBe(count + 1)
  expect(made?.['name']).toBe('fnpy Task')
  expect(after.documentSettings['dayWidthPx']).toBe(before['dayWidthPx'])
  expect(after.documentSettings['verticalZoom']).toEqual(before['verticalZoom'])
})

// Spec: FR-091, SK-19, T-292
test('DFC-701: right after drawing, Enter on the name closes the panel and drops the selection; Enter in another field does not; Esc then Enter on the name closes', async () => {
  test.setTimeout(120_000)
  const outcomes: string[] = []
  const draw = async (): Promise<void> => {
    await ensureHidden()
    const spot = await freeRun(130)
    expect(spot, 'premise: bare band to draw on').not.toBeNull()
    await createTask(spot!)
    await settle(page)
    await page.waitForSelector(`${PANEL}[data-showing="selection"]`)
  }
  await draw()
  await page.keyboard.type('Named')
  await page.keyboard.press('Enter')
  await settle(page)
  const one = { panel: await showing(), selected: (await selection()).ids.length }
  outcomes.push(`name+Enter: panel ${one.panel}, selected ${one.selected}`)
  await draw()
  const width = page.locator(`${ROW('PR-40')} input`).first()
  await width.click()
  await width.press('Control+a')
  await page.keyboard.type('2')
  await page.keyboard.press('Enter')
  await settle(page)
  const two = { panel: await showing(), selected: (await selection()).ids.length }
  outcomes.push(`stroke width+Enter: panel ${two.panel}, selected ${two.selected}`)
  await draw()
  await page.keyboard.type('Cancelled')
  await page.keyboard.press('Escape')
  await settle(page)
  await page.keyboard.press('Enter')
  await settle(page)
  const three = { panel: await showing(), selected: (await selection()).ids.length }
  outcomes.push(`name, Esc, Enter: panel ${three.panel}, selected ${three.selected}`)
  await disarm()
  await ensureHidden()
  test.info().annotations.push({ type: 'measured', description: outcomes.join('; ') })
  expect(one).toEqual({ panel: 'hidden', selected: 0 })
  expect(two.panel).toBe('selection')
  expect(three).toEqual({ panel: 'hidden', selected: 0 })
})

// Spec: FR-072, FR-091
test('DFC-2491: after naming a new task group and closing the panel with Esc, a task drawn in it opens the task panel and takes the typed name', async () => {
  test.setTimeout(120_000)
  await ensureHidden()
  const groupsBefore = new Set((await document_()).scheduleData.taskGroups.map((one) => String(one['id'])))
  // Why: earlier presses leave the tree scrolled, and a drawn row at the depth limit holds a faint IC-91 (HF-14).
  const host = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('[data-role="Task Group Title Tree"] [data-group-id]'))
    const open = rows.find((row) => row.querySelector('[data-icon="IC-91"]')?.getAttribute('aria-disabled') !== 'true')
    return open?.getAttribute('data-group-id') ?? null
  })
  expect(host, 'premise: a drawn task group can take a child').not.toBeNull()
  await pressRowControl(page, host!, 'IC-91')
  await page.keyboard.type('NewGroup')
  await page.keyboard.press('Enter')
  await settle(page)
  await page.keyboard.press('Escape')
  await settle(page)
  const added = (await document_()).scheduleData.taskGroups.find((one) => !groupsBefore.has(String(one['id'])))
  const afterEsc = { panel: await showing(), groups: (await selection()).groups }
  const uids = new Set((await document_()).scheduleData.tasks.map((one) => Number(one['uid'])))
  await revealTaskGroup(page, String(added?.['id']))
  const band = await boxOf(`[data-figure="task-group-${String(added?.['id'])}-band"]`)
  expect(band, 'premise: the new task group is drawn').not.toBeNull()
  await createTask({ x: (band?.x ?? 0) + 340, y: (band?.y ?? 0) + (band?.h ?? 0) / 2 })
  await settle(page)
  const rows = await panelRows()
  await page.keyboard.type('Made in group')
  await page.keyboard.press('Enter')
  await settle(page)
  const made = (await document_()).scheduleData.tasks.find((one) => !uids.has(Number(one['uid'])))
  await disarm()
  await ensureHidden()
  test.info().annotations.push({ type: 'measured', description: `new group ${String(added?.['name'])}; after Esc panel ${afterEsc.panel}, selected groups ${afterEsc.groups.length}; panel rows after drawing ${rows.join(',')}; new task "${made?.['name']}" in group ${String(made?.['grs']?.['taskGroupId'] === added?.['id'])}` })
  expect(added?.['name']).toBe('NewGroup')
  expect(afterEsc.panel).toBe('hidden')
  expect(rows[0]).toBe('PR-1')
  expect(rows).not.toContain('PR-18')
  expect(rows).not.toContain('AT-53')
  expect(made?.['name']).toBe('Made in group')
})

// Spec: FR-052, S-248, FR-072
test('DFC-650: the panel border stops at S-248 when pulled to the right edge, and after closing the settings entrance shows the settings', async () => {
  await ensureHidden()
  const [uid] = await visibleTasks(1)
  await openTask(uid!)
  const start = await panelWidth()
  await page.mouse.move(start.left + 1, 500)
  await page.mouse.down()
  await page.mouse.move(VIEWPORT.width - 2, 500, { steps: 12 })
  await page.mouse.up()
  await settle(page)
  const pulled = await panelWidth()
  await ensureHidden()
  await press(page, 'IC-17')
  const reopened = { showing: await showing(), width: (await panelWidth()).width }
  await ensureHidden()
  test.info().annotations.push({ type: 'measured', description: `task panel ${start.width.toFixed(1)}px; pulled to the right edge: ${pulled.width.toFixed(1)}px (S-248 ${S_248}); after Esc, IC-17: ${reopened.showing} at ${reopened.width.toFixed(1)}px` })
  expect(pulled.width).toBeGreaterThanOrEqual(S_248 - 0.5)
  expect(pulled.width).toBeLessThanOrEqual(S_248 + 1)
  expect(reopened.showing).toBe('documentSettings')
  expect(reopened.width).toBeGreaterThanOrEqual(S_248 - 0.5)
})
