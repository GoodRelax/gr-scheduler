// File: cr-849-hyperlink-gaps-from-the-spec.test: CR-849 spec-only cases on the shipped build: SCN-110 / IV-25 on open, RS-98 after an MSPDI import, PR-53 to PR-56, and the hyperlink marks in the exported picture.

import { expect, test, type Page } from '@playwright/test'
import { readRepoFile } from '../spec-files'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { bare, specTable, unbroken } from '../contract/spec-table'
import { VIEWPORT, enableAgentApi, idOfTaskGroupNamed, launch, nextPaint, passImportLimitations, press, readDocument, savedFiles, settle, type GrsDocument } from '../use-case/uc-harness'
import { rowOf } from './sws-case'
import { rowIdOf, taskGroupsDocument } from './w3-t1-stage'

test.use({ viewport: VIEWPORT, locale: 'en-US' })
test.setTimeout(120_000)

const SPEC = join(process.cwd(), 'docs', 'spec')

interface Words {
  readonly ja: string
  readonly en: string
}
interface Said {
  readonly specTableRowId: string
  readonly text: Words
  readonly nextStep?: Partial<Words>
}

const WORDS = JSON.parse(readRepoFile(join(SPEC, '_source', 'display-words.json'), 'utf8')) as {
  readonly reasons: readonly Said[]
  readonly invariants: readonly Said[]
}

// Why: each constant is a clause of the specification; the first case fails when a clause no longer reads this way.
const IV_25 = '| IV-25 | `hyperlinkAddress` が、閲覧環境と同じ読み方（前後の空白と制御文字を除き、途中のタブと改行を除き、大文字と小文字を区別しない）で `javascript:`・`vbscript:`・`data:` のどれかで始まらないこと。'
const IV_25_ENTITIES = '`Task`・`TaskGroup`・`CommentBox` の `hyperlinkAddress`'
const IMPS_2033 = '外したハイパーリンクが 1 つ以上あるとき、`GRS` は、インポートの後に、その数を 表 T-233 の `RS-98` で知らせること。'
const IMPS_2030_PLACE = '名称ラベルの右肩の上（名前の右上に小さく添える位置）にハイパーリンクのアイコン'
const IMPS_2030_TITLE_ONLY = '`hyperlink`（`AT-206`、題）だけを持つときも描かない。'
const IMPS_2030_EXPORT = '`GRS` は、画像のエクスポートにも、ハイパーリンクのアイコンを画面と同じ置き場に描くこと。'
const IMPS_2032 = 'コメントボックスが `hyperlinkAddress`（`_assets/fig-erd-detail.md` の `AT-221`）を持つとき、`GRS` は、本文の箱の右肩の上にハイパーリンクのアイコンを描くこと。'
const HF_21_EXPORT = '`GRS` は、画像のエクスポートにも、ハイパーリンクを持つタスクグループの名前を同じ青い字と下線で描くこと。'
const HF_21_NO_MARK = '`GRS` は、ハイパーリンクを持つタスクグループにハイパーリンクのアイコンを描かないこと。'
const PR_EMPTY = '空にして確定するとプロパティを除く'
const PR_PASTE = 'HTML に `<a href>` があれば、最初の `<a href>` の URL をこの欄に、その文字（ページ名）を同じ実体の `hyperlink` の欄に入れる —— `hyperlink` の欄に既に字があるときは題を上書きしない。'
const PR_PLAIN = 'HTML が無ければ貼った文字だけをこの欄に入れる'
const IN_4_TAKE_BACK = '`Esc` でその場の編集を取り消したとき、`GRS` は、編集を始める前の値へ戻すこと。'
const SK_19 = '出ている通知が無い間、 `Enter` を押したとき、`GRS` は、その場の編集（名称・担当名・タスクグループ名・文書名・プロパティの入力）を確定すること。'

const PANEL = '[data-role="Properties Panel"]'
const NOTIFICATION_AREA = '[data-role="Notification Area"]'
const COMMENT = '5c000000-0000-4000-8000-849000000001'
const SAFE = 'https://example.com/spec'

// Spec: S-503
/** @purity pure */
function linkColors(): readonly string[] {
  const row = rowOf(specTable('T-236'), 'S-503')
  return row.cells.slice(1).map((cell) => bare(cell)).filter((cell) => /^#[0-9a-f]{6}$/i.test(cell)).map((cell) => cell.toLowerCase())
}

/** @purity pure */
function said(group: 'reasons' | 'invariants', id: string): Said {
  const found = WORDS[group].find((one) => one.specTableRowId === id)
  if (found === undefined) throw new Error(`the dictionary holds no ${id}`)
  return found
}

/** @purity pure */
function anyOf(text: string, words: Partial<Words> | undefined, fill: (s: string) => string = (s) => s): boolean {
  return [words?.ja, words?.en].some((one) => one !== undefined && one !== '' && text.includes(fill(one)))
}

/** @purity semi-pure-mutable */
async function notificationsOf(page: Page): Promise<string> {
  return page.evaluate((area: string) => Array.from(document.querySelectorAll(area)).map((one) => one.textContent ?? '').join(' | '), NOTIFICATION_AREA)
}

// Why: RS-98 is an NT-5 notification that leaves by itself, so every text the area shows is kept from before the import.
/** @purity non-pure */
async function watchNotifications(page: Page): Promise<void> {
  await page.evaluate((area: string) => {
    const seen: string[] = []
    ;(window as unknown as { __grsTold: string[] }).__grsTold = seen
    const take = (): void => {
      for (const one of Array.from(document.querySelectorAll(area))) seen.push(one.textContent ?? '')
    }
    new MutationObserver(take).observe(document.body, { childList: true, subtree: true, characterData: true })
  }, NOTIFICATION_AREA)
}

/** @purity semi-pure-mutable */
async function everTold(page: Page): Promise<string> {
  return page.evaluate(() => (window as unknown as { __grsTold: string[] }).__grsTold.join(' | '))
}

// Why: a comment box on row 3, so the task group names, the task names and the box sit apart in one picture.
/** @purity pure */
function linkedDocument(change: (doc: any) => void = () => undefined): string {
  const doc = JSON.parse(taskGroupsDocument({ rows: 4, title: 'Kept plan' }))
  doc.scheduleData.commentBoxes = [
    {
      id: COMMENT,
      text: 'Review point',
      style: { fill: { color: { type: 'theme' } }, stroke: { color: { type: 'theme' }, widthPx: 1 }, font: { color: { type: 'theme' }, sizePx: 12 } },
      leaderTarget: { type: 'freePoint', dateTime: '2026-03-25T08:00:00', taskGroupId: rowIdOf(2), taskGroupTopOffsetPercent: 50 },
      bodyOffsetPx: { dx: 60, dy: 20 },
    },
  ]
  change(doc)
  return JSON.stringify(doc)
}

// Spec: OP-3, IC-1, IC-71
// Why: a file refused by its check is told before U-56 asks replace or merge, so the wait is for either one.
/** @purity non-pure */
async function openFile(page: Page, name: string, text: string): Promise<void> {
  await page.evaluate((given: { name: string; text: string }) => {
    ;(window as unknown as { __grsNextOpen: unknown }).__grsNextOpen = given
  }, { name, text })
  const toldBefore = await notificationsOf(page)
  await press(page, 'IC-1')
  if (name.endsWith('.xml')) await passImportLimitations(page)
  await expect
    .poll(async () => (await page.locator('[data-role="Open As Dialog"]').count()) > 0 || (await notificationsOf(page)) !== toldBefore, { timeout: 10_000 })
    .toBe(true)
  if ((await page.locator('[data-role="Open As Dialog"]').count()) === 0) return
  await page.click('[data-role="Open As Dialog"] [data-icon="IC-71"]')
  await page.waitForFunction(
    () => document.querySelector('[data-role="Open As Dialog"]') === null || document.querySelector('[data-role="Confirmation Message"] [data-confirmation-answer="proceed"]') !== null,
  )
  await nextPaint(page)
  const proceed = page.locator('[data-role="Confirmation Message"] [data-confirmation-answer="proceed"]')
  if (await proceed.count()) {
    await proceed.click()
  }
  await settle(page)
}

/** @purity non-pure */
async function opened(page: Page, text: string): Promise<void> {
  await launch(page)
  await enableAgentApi(page)
  await openFile(page, 'base.json', text)
  expect((await readDocument(page)).scheduleData.project['title'], 'premise: the base document is open').toBe('Kept plan')
}

test.describe('CR-849 the manuscript these cases are driven by', () => {
  test('IV-25, IMPS-2030, IMPS-2032, IMPS-2033, HF-21, PR-53 to PR-56 and SK-19 still read this way', () => {
    const all = ['spec-ch4-02.md', 'spec-ch4-09.md', 'spec-ch4-11.md', 'spec-ch4-13.md', 'spec-ch4-15.md', 'spec-ch4-17.md', 'spec-ch6-7.md', '_assets/tbl-property-items.md']
      .map((name) => unbroken(readRepoFile(join(SPEC, name), 'utf8')))
      .join('\n')
    for (const clause of [IV_25, IV_25_ENTITIES, IMPS_2033, IMPS_2030_PLACE, IMPS_2030_TITLE_ONLY, IMPS_2030_EXPORT, IMPS_2032, HF_21_EXPORT, HF_21_NO_MARK, SK_19, IN_4_TAKE_BACK]) {
      expect(all, clause).toContain(clause)
    }
    const properties = readRepoFile(join(SPEC, '_assets', 'tbl-property-items.md'), 'utf8')
    for (const id of ['PR-53', 'PR-55']) {
      const line = properties.split('\n').find((one) => one.startsWith(`| ${id} |`)) ?? ''
      for (const clause of [PR_EMPTY, PR_PASTE, PR_PLAIN]) expect(line, `${id}: ${clause}`).toContain(clause)
    }
    for (const id of ['PR-54', 'PR-56']) {
      expect(properties.split('\n').find((one) => one.startsWith(`| ${id} |`)) ?? '', `${id}: ${PR_EMPTY}`).toContain(PR_EMPTY)
    }
    expect(linkColors(), 'premise: S-503 holds a light and a dark color').toHaveLength(2)
  })
})

type Holder = 'task' | 'taskGroup' | 'commentBox'

/** @purity pure */
function withAddress(holder: Holder, address: string): string {
  return linkedDocument((doc) => {
    if (holder === 'task') doc.scheduleData.tasks[0].hyperlinkAddress = address
    if (holder === 'taskGroup') doc.scheduleData.taskGroups[1].hyperlinkAddress = address
    if (holder === 'commentBox') doc.scheduleData.commentBoxes[0].hyperlinkAddress = address
    doc.scheduleData.project.title = 'Shared plan'
  })
}

test.describe('SCN-110 IV-25: a GRS JSON carrying a running hyperlink is not opened @UC-018.RJ1 @FR-023', () => {
  test('SCN-110: shared.json whose task holds " JavaScript:alert(1)" is not opened, the open document stays, and IV-25 is told with its next step', async ({ page }) => {
    await opened(page, linkedDocument())
    const before = await readDocument(page)
    await openFile(page, 'shared.json', withAddress('task', ' JavaScript:alert(1)'))
    const iv25 = said('invariants', 'IV-25')
    await expect.poll(async () => anyOf(await notificationsOf(page), iv25.text), { message: 'IV-25 words are told', timeout: 5_000 }).toBe(true)
    expect(anyOf(await notificationsOf(page), iv25.nextStep), 'IV-25: the next step (http or https in the original file) is told').toBe(true)
    const after = await readDocument(page)
    expect(after.scheduleData, 'SCN-110: the open document stays as it was').toEqual(before.scheduleData)
  })

  const SPELLINGS: readonly [Holder, string][] = [
    ['task', 'java\tscript:alert(1)'],
    ['task', '\u0001VBScript:msgbox(1)'],
    ['taskGroup', ' JavaScript:alert(1)'],
    ['taskGroup', 'DATA:text/html,<b>x</b>'],
    ['commentBox', 'java\nscript:alert(1) '],
    ['commentBox', 'vbscript:msgbox(1)'],
  ]
  for (const [holder, address] of SPELLINGS) {
    test(`IV-25 (MUST): a ${holder} holding ${JSON.stringify(address)} is read as the browser reads it, and the file is not opened`, async ({ page }) => {
      await opened(page, linkedDocument())
      const before = await readDocument(page)
      await openFile(page, 'shared.json', withAddress(holder, address))
      await expect.poll(async () => anyOf(await notificationsOf(page), said('invariants', 'IV-25').text), { message: 'IV-25 words are told', timeout: 5_000 }).toBe(true)
      expect((await readDocument(page)).scheduleData, 'the open document stays as it was').toEqual(before.scheduleData)
    })
  }

  test('IV-25 (premise of the cases above): the same file with an https address on all three is opened', async ({ page }) => {
    await opened(page, linkedDocument())
    const sound = linkedDocument((doc) => {
      doc.scheduleData.tasks[0].hyperlinkAddress = SAFE
      doc.scheduleData.taskGroups[1].hyperlinkAddress = SAFE
      doc.scheduleData.commentBoxes[0].hyperlinkAddress = SAFE
      doc.scheduleData.project.title = 'Shared plan'
    })
    await openFile(page, 'shared.json', sound)
    const after = await readDocument(page)
    expect(after.scheduleData.project['title']).toBe('Shared plan')
    expect(after.scheduleData.tasks[0]?.['hyperlinkAddress']).toBe(SAFE)
    expect(after.scheduleData.taskGroups[1]?.['hyperlinkAddress']).toBe(SAFE)
    expect(after.scheduleData.commentBoxes?.[0]?.['hyperlinkAddress']).toBe(SAFE)
    expect(anyOf(await notificationsOf(page), said('invariants', 'IV-25').text), 'no IV-25 words for a sound file').toBe(false)
  })
})

const MSPDI = readFileSync(resolve('sample-schedule', 'sample-small-website-renewal.en.xml'), 'utf8')

// Why: the MSPDI child order puts Hyperlink and HyperlinkAddress before every child listed here.
const FOLLOWERS = ['IgnoreResourceCalendar', 'Notes', 'HideBar', 'Rollup', 'BCWS', 'BCWP', 'PhysicalPercentComplete', 'EarnedValueMethod', 'PredecessorLink', 'ExtendedAttribute', 'Baseline']

/** @purity pure */
function mspdiWithLinks(links: Readonly<Record<string, { address: string; title?: string }>>): string {
  let text = MSPDI
  for (const [name, link] of Object.entries(links)) {
    const at = text.indexOf(`<Name>${name}</Name>`)
    if (at < 0) throw new Error(`the sample has no task named ${name}`)
    const end = text.indexOf('</Task>', at)
    const before = Math.min(...FOLLOWERS.map((child) => text.indexOf(`<${child}>`, at)).filter((index) => index >= 0 && index < end))
    if (!Number.isFinite(before)) throw new Error(`the task ${name} has no child that follows HyperlinkSubAddress`)
    const inserted = (link.title === undefined ? '' : `<Hyperlink>${link.title}</Hyperlink>`) + `<HyperlinkAddress>${link.address.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</HyperlinkAddress>`
    text = text.slice(0, before) + inserted + text.slice(before)
  }
  return text
}

/** @purity pure */
function taskNamed(doc: GrsDocument, name: string): Record<string, any> {
  const found = doc.scheduleData.tasks.find((one) => one['name'] === name)
  if (found === undefined) throw new Error(`no task named ${name} was imported`)
  return found
}

test.describe('RS-98 IMPS-2033: the number of dropped hyperlinks is told after an MSPDI import @UC-010.OK @FR-087 @FR-023', () => {
  test('SCN-109 (RS-98 line): one running address is dropped with its title, the sound one stays, and RS-98 tells 1', async ({ page }) => {
    await launch(page)
    await enableAgentApi(page)
    await watchNotifications(page)
    const xml = mspdiWithLinks({ 'Kickoff Meeting': { address: 'javascript:alert(1)', title: 'Run me' }, 'Current Site Analysis': { address: SAFE, title: 'Spec' } })
    await openFile(page, 'master.xml', xml)
    const doc = await readDocument(page)
    const dropped = taskNamed(doc, 'Kickoff Meeting')
    expect(dropped['hyperlinkAddress'], 'IMPS-2033: the breaking address is dropped').toBeUndefined()
    expect(dropped['hyperlink'], 'IMPS-2033: its title is dropped with it').toBeUndefined()
    expect(taskNamed(doc, 'Current Site Analysis')['hyperlinkAddress'], 'IMPS-2033: the other task keeps its link').toBe(SAFE)
    expect(taskNamed(doc, 'Current Site Analysis')['hyperlink']).toBe('Spec')
    const rs98 = said('reasons', 'RS-98')
    const count = (n: number) => (words: string) => words.replace('{count}', String(n))
    await expect.poll(async () => anyOf(await everTold(page), rs98.text, count(1)), { message: 'RS-98 tells the number 1', timeout: 5_000 }).toBe(true)
    expect(anyOf(await everTold(page), rs98.nextStep), 'RS-98: the next step is told').toBe(true)
  })

  test('IMPS-2033: two running addresses, in two spellings, are told as 2', async ({ page }) => {
    await launch(page)
    await enableAgentApi(page)
    await watchNotifications(page)
    const xml = mspdiWithLinks({ 'Kickoff Meeting': { address: ' JavaScript:alert(1)' }, 'Competitor Benchmarking': { address: 'data:text/html,x' } })
    await openFile(page, 'master.xml', xml)
    const doc = await readDocument(page)
    expect(taskNamed(doc, 'Kickoff Meeting')['hyperlinkAddress']).toBeUndefined()
    expect(taskNamed(doc, 'Competitor Benchmarking')['hyperlinkAddress']).toBeUndefined()
    const rs98 = said('reasons', 'RS-98')
    await expect.poll(async () => anyOf(await everTold(page), rs98.text, (w) => w.replace('{count}', '2')), { message: 'RS-98 tells the number 2', timeout: 5_000 }).toBe(true)
  })

  test('IMPS-2033: an MSPDI file with only sound hyperlinks raises no RS-98', async ({ page }) => {
    await launch(page)
    await enableAgentApi(page)
    await watchNotifications(page)
    await openFile(page, 'master.xml', mspdiWithLinks({ 'Kickoff Meeting': { address: SAFE } }))
    expect(taskNamed(await readDocument(page), 'Kickoff Meeting')['hyperlinkAddress']).toBe(SAFE)
    await page.waitForTimeout(1_000)
    const rs98 = said('reasons', 'RS-98')
    const words = [rs98.text.ja, rs98.text.en].map((one) => one.split('{count}')[1] ?? one)
    const told = await everTold(page)
    expect(words.some((one) => told.includes(one)), 'no RS-98 when nothing was dropped').toBe(false)
  })
})

/** @purity pure */
function fieldOf(row: string): string {
  return `${PANEL} :is(input,textarea)[data-field-row="${row}"], ${PANEL} [data-field-row="${row}"] :is(input,textarea)`
}

/** @purity non-pure */
async function commitField(page: Page, row: string, value: string): Promise<void> {
  const field = page.locator(fieldOf(row)).first()
  await field.click()
  await field.fill(value)
  await page.keyboard.press('Enter')
  await settle(page)
}

// Spec: CHN-9
// Why: the one paste a person makes into the URL field carries text and HTML.
/** @purity non-pure */
async function pasteInto(page: Page, row: string, plain: string, html: string | null): Promise<void> {
  const field = page.locator(fieldOf(row)).first()
  await field.click()
  await field.fill('')
  await field.evaluate(
    (element: HTMLElement, given: { plain: string; html: string | null }) => {
      const data = new DataTransfer()
      data.setData('text/plain', given.plain)
      if (given.html !== null) data.setData('text/html', given.html)
      const event = new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })
      const taken = element.dispatchEvent(event)
      // Why: a field that does not take the paste itself gets the plain text, as a browser would insert it.
      if (taken) {
        const input = element as HTMLInputElement
        input.setRangeText(given.plain, input.selectionStart ?? 0, input.selectionEnd ?? 0, 'end')
        input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste', data: given.plain }))
      }
    },
    { plain, html },
  )
  await nextPaint(page)
}

interface Holding {
  readonly url: string
  readonly title: string
  readonly clearLink: Record<string, unknown>
  read(doc: GrsDocument): Record<string, any>
  open(page: Page): Promise<void>
}

const COMMENT_BOX: Holding = {
  url: 'PR-53',
  title: 'PR-54',
  clearLink: { type: 'editCommentBox', commentBoxId: COMMENT, clear: ['/hyperlink', '/hyperlinkAddress'] },
  read: (doc) => (doc.scheduleData.commentBoxes ?? []).find((one) => one['id'] === COMMENT) ?? {},
  // Spec: MK-13
  async open(page) {
    const box = await page.locator(`[data-role="Schedule Canvas"] [data-figure="comment-${COMMENT}"]`).first().boundingBox()
    expect(box, 'premise: the comment box body is drawn').not.toBeNull()
    await page.mouse.dblclick(box!.x + box!.width / 2, box!.y + box!.height / 2)
    await settle(page)
    await page.keyboard.press('Escape')
    await settle(page)
  },
}

const TASK_GROUP: Holding = {
  url: 'PR-55',
  title: 'PR-56',
  clearLink: { type: 'editTaskGroup', taskGroupId: rowIdOf(1), clear: ['/hyperlink', '/hyperlinkAddress'] },
  read: (doc) => doc.scheduleData.taskGroups.find((one) => one['id'] === rowIdOf(1)) ?? {},
  // Spec: MK-13
  async open(page) {
    const id = await idOfTaskGroupNamed(page, 'Row 02')
    expect(id, 'premise: the task group Row 02 is drawn').not.toBeNull()
    await page.locator(`[data-role="Task Group Title Tree"] [data-group-id="${id}"]`).getByText('Row 02', { exact: true }).first().dblclick()
    await settle(page)
    await page.keyboard.press('Escape')
    await settle(page)
  },
}

for (const [label, holding] of [['comment box (PR-53, PR-54)', COMMENT_BOX], ['task group (PR-55, PR-56)', TASK_GROUP]] as const) {
  test(`${label}: set, empty, refuse, and paste a hyperlink through the properties panel @FR-023 @CHN-9`, async ({ page }) => {
    await opened(page, linkedDocument())
    await holding.open(page)
    await expect(page.locator(fieldOf(holding.url)).first(), `premise: ${holding.url} is in the properties panel`).toBeVisible()
    await expect(page.locator(fieldOf(holding.title)).first(), `premise: ${holding.title} is in the properties panel`).toBeVisible()

    await test.step('set: the URL and the title are written to the document', async () => {
      await commitField(page, holding.url, 'https://example.com/a')
      await commitField(page, holding.title, 'Spec')
      const now = holding.read(await readDocument(page))
      expect(now['hyperlinkAddress']).toBe('https://example.com/a')
      expect(now['hyperlink']).toBe('Spec')
    })

    await test.step(`${PR_EMPTY} -- the title, then the URL`, async () => {
      await commitField(page, holding.title, '')
      expect(Object.keys(holding.read(await readDocument(page))), `${holding.title}: an emptied title removes the property`).not.toContain('hyperlink')
      await commitField(page, holding.url, '')
      expect(Object.keys(holding.read(await readDocument(page))), `${holding.url}: an emptied URL removes the property`).not.toContain('hyperlinkAddress')
    })

    await test.step('IV-25 / RS-97: a running address is not set, and RS-97 is told', async () => {
      await commitField(page, holding.url, SAFE)
      await commitField(page, holding.url, ' JavaScript:alert(1)')
      expect(holding.read(await readDocument(page))['hyperlinkAddress'], 'the running address is not set').toBe(SAFE)
      await expect.poll(async () => anyOf(await notificationsOf(page), said('reasons', 'RS-97').text), { message: 'RS-97 is told', timeout: 5_000 }).toBe(true)
      await page.keyboard.press('Escape')
      await settle(page)
      await commitField(page, holding.url, '')
    })

    await test.step(`${IN_4_TAKE_BACK} -- Esc after the paste takes back the title the same paste filled (DFC-4031)`, async () => {
      await pasteInto(page, holding.url, 'https://example.com/page', '<a href="https://example.com/page">Page name</a>')
      await expect(page.locator(fieldOf(holding.title)).first(), 'premise: the paste filled the empty title').toHaveValue('Page name')
      await page.keyboard.press('Escape')
      await settle(page)
      await expect(page.locator(fieldOf(holding.url)).first(), 'the URL is back to the value before the paste').toHaveValue('')
      await expect(page.locator(fieldOf(holding.title)).first(), 'the title is back to the value before the paste').toHaveValue('')
      const now = holding.read(await readDocument(page))
      expect(Object.keys(now), 'neither the URL nor the title reached the document').not.toContain('hyperlinkAddress')
      expect(Object.keys(now)).not.toContain('hyperlink')
    })

    await test.step(`${PR_PASTE} -- the next press goes to the title field, then Enter: both are written (DFC-4031)`, async () => {
      await pasteInto(page, holding.url, 'https://example.com/q', '<a href="https://example.com/q">Q name</a>')
      await expect(page.locator(fieldOf(holding.title)).first(), 'premise: the paste filled the empty title').toHaveValue('Q name')
      await page.locator(fieldOf(holding.title)).first().click()
      await page.keyboard.press('Enter')
      await settle(page)
      const now = holding.read(await readDocument(page))
      expect(now['hyperlinkAddress']).toBe('https://example.com/q')
      expect(now['hyperlink'], 'the title the paste filled is written').toBe('Q name')
      // Why: Enter with nothing left to settle puts the panel away (SK-19); the link is cleared without the panel.
      const cleared = await page.evaluate((command) => {
        const api = (window as any).grSchedulerAgentApi
        return api.applyCommands({ expectedStamp: api.readStamp(), commands: [command] }).isAccepted
      }, holding.clearLink)
      expect(cleared, 'premise: the link is cleared for the next step').toBe(true)
      await settle(page)
      await holding.open(page)
    })

    await test.step(`${PR_PASTE} -- empty title`, async () => {
      await pasteInto(page, holding.url, 'https://example.com/page', '<meta charset="utf-8"><a href="https://example.com/page">Page name</a> and <a href="https://example.com/second">Second</a>')
      await expect(page.locator(fieldOf(holding.url)).first()).toHaveValue('https://example.com/page')
      await expect(page.locator(fieldOf(holding.title)).first(), 'the page name of the first <a href> goes to the title field').toHaveValue('Page name')
      await page.locator(fieldOf(holding.url)).first().focus()
      await page.keyboard.press('Enter')
      await settle(page)
      const now = holding.read(await readDocument(page))
      expect(now['hyperlinkAddress']).toBe('https://example.com/page')
      expect(now['hyperlink']).toBe('Page name')
    })

    await test.step(`${PR_PASTE} -- a written title is kept`, async () => {
      await commitField(page, holding.title, 'Kept')
      await pasteInto(page, holding.url, 'https://example.com/other', '<a href="https://example.com/other">Other page</a>')
      await expect(page.locator(fieldOf(holding.title)).first(), 'the written title is not overwritten').toHaveValue('Kept')
      await page.locator(fieldOf(holding.url)).first().focus()
      await page.keyboard.press('Enter')
      await settle(page)
      const now = holding.read(await readDocument(page))
      expect(now['hyperlinkAddress']).toBe('https://example.com/other')
      expect(now['hyperlink']).toBe('Kept')
    })

    await test.step(`${PR_PLAIN} -- no HTML, so the title stays empty`, async () => {
      await commitField(page, holding.title, '')
      await commitField(page, holding.url, '')
      await pasteInto(page, holding.url, 'https://example.com/plain', null)
      await expect(page.locator(fieldOf(holding.url)).first()).toHaveValue('https://example.com/plain')
      await expect(page.locator(fieldOf(holding.title)).first()).toHaveValue('')
      await page.locator(fieldOf(holding.url)).first().focus()
      await page.keyboard.press('Enter')
      await settle(page)
      const now = holding.read(await readDocument(page))
      expect(now['hyperlinkAddress']).toBe('https://example.com/plain')
      expect(Object.keys(now)).not.toContain('hyperlink')
    })
  })
}

// Spec: IC-2, IO-3
/** @purity non-pure */
async function exportSvg(page: Page): Promise<string> {
  const before = (await savedFiles(page)).length
  await press(page, 'IC-2')
  await page.click('[data-role="Save As Dialog"] [data-format="IO-3"]')
  await expect.poll(async () => (await savedFiles(page)).length, { message: 'IO-3 wrote an SVG', timeout: 10_000 }).toBe(before + 1)
  await settle(page)
  return (await savedFiles(page))[before]!.text
}

interface Drawn {
  readonly key: string
  readonly tag: string
  readonly box: { x: number; y: number; w: number; h: number }
  readonly fill: string
  readonly decoration: string
  readonly text: string
  readonly figure: string
}

// Why: the watermark carries the clock and clip paths carry a fresh id per drawing; neither is the picture.
// The picture is put into a blank page so the boxes are measured by the browser, not guessed from the markup.
/** @purity non-pure */
async function drawnIn(page: Page, svg: string): Promise<Drawn[]> {
  return page.evaluate((markup: string) => {
    const holder = document.createElement('div')
    holder.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden'
    // Why: the picture is read as the XML it is saved as; the HTML parser leaves an SVG at IX-18's <meta> and drops the rest out of it.
    holder.appendChild(document.importNode(new DOMParser().parseFromString(markup, 'image/svg+xml').documentElement, true))
    document.body.appendChild(holder)
    const root = holder.querySelector('svg') as SVGSVGElement
    const clock = /[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z?/g
    const freshId = new RegExp('(grs-[a-z-]+?)-[0-9a-z]{4,}(?=[")])', 'g')
    const normalize = (s: string): string => s.replace(clock, 'T').replace(freshId, '$1')
    const out = Array.from(root.querySelectorAll('*'))
      .filter((one) => one.children.length === 0 && !['title', 'desc', 'stop', 'style', 'clipPath', 'defs'].includes(one.tagName) && one.closest('defs,clipPath') === null)
      .map((one) => {
        const graphic = one as SVGGraphicsElement
        let box = { x: 0, y: 0, w: 0, h: 0 }
        try {
          const r = graphic.getBoundingClientRect()
          const o = root.getBoundingClientRect()
          box = { x: r.x - o.x, y: r.y - o.y, w: r.width, h: r.height }
        } catch {
          box = { x: 0, y: 0, w: 0, h: 0 }
        }
        const style = getComputedStyle(one)
        return {
          key: normalize(one.outerHTML),
          tag: one.tagName.toLowerCase(),
          box,
          fill: (one.getAttribute('fill') ?? style.fill ?? '').toLowerCase(),
          decoration: `${one.getAttribute('text-decoration') ?? ''} ${style.textDecorationLine ?? ''} ${(one.parentElement?.getAttribute('text-decoration') ?? '')}`,
          text: one.textContent ?? '',
          figure: one.getAttribute('data-figure') ?? one.closest('[data-figure]')?.getAttribute('data-figure') ?? '',
        }
      })
    holder.remove()
    return out
  }, svg)
}

/** @purity pure */
function onlyIn(next: readonly Drawn[], base: readonly Drawn[]): Drawn[] {
  const left = new Map<string, number>()
  for (const one of base) left.set(one.key, (left.get(one.key) ?? 0) + 1)
  return next.filter((one) => {
    const n = left.get(one.key) ?? 0
    if (n > 0) {
      left.set(one.key, n - 1)
      return false
    }
    return true
  })
}

/** @purity pure */
function union(list: readonly Drawn[]): { x: number; y: number; w: number; h: number } {
  const xs = list.flatMap((one) => [one.box.x, one.box.x + one.box.w])
  const ys = list.flatMap((one) => [one.box.y, one.box.y + one.box.h])
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }
}

/** @purity pure */
function textNamed(list: readonly Drawn[], text: string): Drawn {
  const found = list.find((one) => one.tag === 'text' || one.tag === 'tspan' ? one.text === text : false)
  if (found === undefined) throw new Error(`the picture holds no text ${text}`)
  return found
}

/** @purity pure */
function hexOf(color: string): string {
  const rgb = /rgb\((\d+),\s*(\d+),\s*(\d+)\)/.exec(color)
  if (rgb === null) return color.toLowerCase()
  return '#' + rgb.slice(1, 4).map((n) => Number(n).toString(16).padStart(2, '0')).join('')
}

test.describe('the hyperlink marks in the exported picture @UC-017.OK @FR-025', () => {
  test('IMPS-2030 (MUST): the exported picture draws the mark on the top right of the task name, and none for a title alone', async ({ page }) => {
    await opened(page, linkedDocument())
    const base = await drawnIn(page, await exportSvg(page))
    await openFile(page, 'title-only.json', linkedDocument((doc) => (doc.scheduleData.tasks[0].hyperlink = 'Spec')))
    const titleOnly = await drawnIn(page, await exportSvg(page))
    expect(onlyIn(titleOnly, base).map((one) => one.tag), IMPS_2030_TITLE_ONLY).toEqual([])
    await openFile(page, 'linked.json', linkedDocument((doc) => (doc.scheduleData.tasks[0].hyperlinkAddress = SAFE)))
    const linked = await drawnIn(page, await exportSvg(page))
    const mark = onlyIn(linked, base)
    expect(mark.length, IMPS_2030_EXPORT).toBeGreaterThan(0)
    const name = textNamed(linked, 'Task 01').box
    const at = union(mark)
    expect(at.x + at.w / 2, `${IMPS_2030_PLACE}: the mark stands right of the name's middle`).toBeGreaterThan(name.x + name.w / 2)
    expect(at.x, 'IMPS-2030: the mark is not set beside the name on its line, it starts near its right end').toBeGreaterThanOrEqual(name.x + name.w * 0.75)
    expect(at.y + at.h / 2, `${IMPS_2030_PLACE}: the mark's middle stands above the name's middle`).toBeLessThan(name.y + name.h / 2)
  })

  test('IMPS-2032 (MUST): the exported picture draws the mark on the top right of the comment box body', async ({ page }) => {
    await opened(page, linkedDocument())
    const base = await drawnIn(page, await exportSvg(page))
    await openFile(page, 'linked.json', linkedDocument((doc) => (doc.scheduleData.commentBoxes[0].hyperlinkAddress = SAFE)))
    const linked = await drawnIn(page, await exportSvg(page))
    const mark = onlyIn(linked, base)
    expect(mark.length, 'IMPS-2032 with IMPS-2030: the comment box mark is in the exported picture').toBeGreaterThan(0)
    const body = union(linked.filter((one) => one.figure === `comment-${COMMENT}` && one.tag !== 'text' && one.tag !== 'tspan'))
    expect(body.w, `premise: the comment box body is in the picture as comment-${COMMENT}`).toBeGreaterThan(0)
    const at = union(mark)
    expect(at.x + at.w / 2, `${IMPS_2032}: right half of the body`).toBeGreaterThan(body.x + body.w / 2)
    expect(at.y + at.h / 2, `${IMPS_2032}: on or above the top edge, not inside the body's lower part`).toBeLessThan(body.y + body.h / 2)
  })

  test('HF-21 (MUST): the exported picture draws a linked task group name in the S-503 blue with an underline, and no mark', async ({ page }) => {
    await opened(page, linkedDocument())
    const base = await drawnIn(page, await exportSvg(page))
    const plain = textNamed(base, 'Row 02')
    expect(linkColors(), 'premise: an unlinked name is not drawn in the link blue').not.toContain(hexOf(plain.fill))
    await openFile(page, 'linked.json', linkedDocument((doc) => (doc.scheduleData.taskGroups[1].hyperlinkAddress = SAFE)))
    const linked = await drawnIn(page, await exportSvg(page))
    const name = textNamed(linked, 'Row 02')
    expect(linkColors(), `${HF_21_EXPORT}: the name is drawn in S-503`).toContain(hexOf(name.fill))
    const added = onlyIn(linked, base).filter((one) => !(one.tag === 'text' || one.tag === 'tspan'))
    const underlined = /underline/.test(name.decoration)
    const underline = added.filter((one) => ['line', 'path', 'rect', 'polyline'].includes(one.tag) && one.box.y >= name.box.y + name.box.h * 0.5 && one.box.y <= name.box.y + name.box.h * 1.3 && one.box.w >= name.box.w * 0.8)
    expect(underlined || underline.length > 0, `${HF_21_EXPORT}: the name carries an underline`).toBe(true)
    const marks = added.filter((one) => !underline.includes(one))
    expect(marks.map((one) => one.tag), HF_21_NO_MARK).toEqual([])
  })
})
