// File: cr-856-b-holiday-settings-is-a-tool-window.contract.test: CR-856 item B (JDG-3356) spec-only contract: Holiday Settings (U-65) is a tool window -- it stays open beside the schedule, and its draft is dropped only on close or on a replaced document (FR-088 IMPS-726 / IMPS-727, T-344 WC-1 / WC-11, T-257 RR-6, T-337 UZ-6 / UZ-13, T-335 WB-6 / WB-7 / WB-11, S-639, calendarDraftStateMachine).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import type { KeyInput } from '../../src/adapter/input-command-translator/input-command-translator'
import type { ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { selfAndDescendants } from '../fixtures/fake-browser'
import {
  EXPORT_CHOOSER,
  jsonBytes,
  keyOfRow,
  partName,
  replaceWith,
  shellStage,
  surfaceOfEntrance,
  templateDocument,
  type ShellStage,
} from './cr-610-file-flow-stage'
import { BUILT_VERSION } from './cr-731-stage'
import { specTable, unbroken } from './spec-table'

type Loose = Record<string, unknown>
type Words = { readonly ja: string; readonly en: string }

const SPEC = join(process.cwd(), 'docs', 'spec')
const REQUIREMENTS = readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8').replace(/\r\n/g, '\n')
const WORDS = JSON.parse(readRepoFile(join(SPEC, '_source', 'display-words.json'), 'utf8')) as Record<
  string,
  readonly { readonly part?: string; readonly text?: Words }[]
>
const STATE_MACHINES = JSON.parse(readRepoFile(join(SPEC, '_source', 'state-machines.json'), 'utf8')) as {
  readonly stateMachines: readonly Loose[]
}
const SETTINGS = JSON.parse(readRepoFile(join(SPEC, '_source', 'settings.json'), 'utf8')) as unknown

// Why: the rows quoted byte for byte from docs/spec/spec-ch4-11.md (CR-856 section 4).
const IMPS_726_ROW =
  '| IMPS-726 | ウィンドウと入口 | `GRS` は、カレンダーの編集を `Holiday Settings`（`_assets/tbl-glossary.md` の `U-65`）で行わせること。<br>`GRS` は、`Holiday Settings` をツールウィンドウとし、開いたままほかを操作できるようにすること —— 作りは 表 T-344 の `WC-11`。<br>`GRS` は、`Holiday Settings` の入口をコマンドパレットとすること（`_assets/tbl-glossary.md` の 表 T-109 の `IC-132`）。<br>`Holiday Settings` が出ている間、`IC-132` を押したとき、`GRS` は、`Holiday Settings` を前に出すこと（`FR-036` の 表 T-335 の `WB-11`）。<br>`Holiday Settings` を最小化している間、`IC-132` を押したとき、`GRS` は、`Holiday Settings` を通常に戻すこと（`FR-099` の 表 T-370 の `RO-1` と同じ）。<br>文書を置き換えたとき（開く・新しく始める）、`GRS` は、`Holiday Settings` を閉じずに、置き換えたプロジェクトカレンダーを見せること —— 下書きは捨てる（`IMPS-727`）。<br>`GRS` は、ウィンドウの欄と入口を 表 T-344 に、字の大きさ・スクロール・罫線・閉じる入口を 表 T-257 に従わせること。 | FR-088 |'
const IMPS_727_ROW =
  '| IMPS-727 | 下書き | `GRS` は、ウィンドウに下書きを持たせること。<br>作成者が当てる入口（`IC-138`）を押したときだけ、`GRS` は、表 T-108 の `CM-39` を 1 回発行すること。<br>`GRS` は、下書きを持つ所と、下書きを捨てる時を、表 T-280 の `calendarDraftStateMachine` に従わせること —— 捨てるのは、ウィンドウを閉じたとき（`IC-52`・`Esc`）と、文書を置き換えたとき（開く・新しく始める）だけである。<br>`GRS` は、ほかの面を開いたとき・ウィンドウを最小化したときに、下書きを捨てないこと。<br>下書きを持つ間にプロジェクトカレンダーがほかの道で変わったとき、`GRS` は、下書きを保つこと。<br>欄の確定は下書きを書き換えるだけであり、文書へ書くのは `IC-138` だけである —— 欄の種類・確定・断りは 表 T-344 の各行が持つ。 | FR-088 |'
const WC_1_TITLE =
  'ウィンドウのタイトルバーを 表 T-335 の `WB-7` の形とし、左端に題を、右端に `IC-129`・`IC-130`（`WB-3` のあいだは `IC-131`）・閉じる入口（`_assets/tbl-glossary.md` の 表 T-109 の `IC-52`）を置く（表 T-257 の `RR-6`）。題と `IC-129` のあいだには入口を置かない'
const WC_11_PLACE = '既定の位置は `Schedule Canvas`（`U-32`）の中央、既定の大きさは中身の大きさとし、中身が `Schedule Canvas` に入らなければ入る大きさとする。'
const WC_11_LIFE = '位置と大きさは同じ画面のあいだ覚え、開き直したときに戻す（`WB-6`）。'
const WC_11_LAYER = '重ね順は 表 T-337 の `UZ-6` の段とする。'
const RR_6_CLOSE = '`FR-036` の 表 T-335 の `WB-7` の並び（`IC-129`・`IC-130`・`IC-52`）であり、ウィンドウごとに閉じる入口の場所を探させない。'
const WB_6_REMEMBERED = '検索ウィンドウ・遅延診断レポートの窓・担当リストのウィンドウ・休日設定ウィンドウは同じ画面のあいだ覚えて、開き直したときに戻す'
const WB_7_NO_ENTRY = '休日設定ウィンドウは置かない —— 表 T-344 の `WC-1`'
const WB_11_LAYER = '表 T-337 の `UZ-6`（検索ウィンドウ・遅延診断レポートの窓・担当リストのウィンドウ・休日設定ウィンドウ）だけである'
const WB_11_IC_132 = '休日設定ウィンドウは `IC-132` でも（表 T-602 の `IMPS-726`）前に出す'

const cellOf = (table: string, id: string): string => {
  const row = specTable(table).rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table ${table} has no row ${id}`)
  return unbroken(row.cells.join(' | '))
}

function objectsOf(value: unknown): Loose[] {
  if (Array.isArray(value)) return value.flatMap(objectsOf)
  if (value !== null && typeof value === 'object') return [value as Loose, ...Object.values(value).flatMap(objectsOf)]
  return []
}

const machineOf = (name: string): Loose => {
  const found = STATE_MACHINES.stateMachines.find((one) => one['name'] === name)
  if (found === undefined) throw new Error(`state-machines.json has no ${name}`)
  return found
}

// Spec: IMPS-726, IMPS-727
describe('CR-856 B -- the manuscript these cases read (FR-088)', () => {
  it('IMPS-726 and IMPS-727 stand byte for byte in the requirements', () => {
    expect(REQUIREMENTS).toContain(IMPS_726_ROW)
    expect(REQUIREMENTS).toContain(IMPS_727_ROW)
  })

  it('T-344 WC-1 lays the title bar out as WB-7, and WC-11 makes the window a tool window of the UZ-6 layer', () => {
    expect(cellOf('T-344', 'WC-1')).toContain(WC_1_TITLE)
    for (const clause of [WC_11_PLACE, WC_11_LIFE, WC_11_LAYER]) expect(cellOf('T-344', 'WC-11')).toContain(clause)
  })

  it('T-257 RR-6 puts the close entrance where WB-7 puts it', () => {
    expect(cellOf('T-257', 'RR-6')).toContain(RR_6_CLOSE)
  })
})

// Spec: UZ-6, UZ-13, WB-6, WB-7, WB-11, S-639, S-99g
describe('CR-856 B -- the layers, the window rows and the settings rows', () => {
  it('T-337: Holiday Settings (U-65) stands in UZ-6 with the other tool windows and no longer in UZ-13', () => {
    expect(cellOf('T-337', 'UZ-6')).toContain('`Holiday Settings`（`U-65`）')
    expect(cellOf('T-337', 'UZ-13')).not.toContain('U-65')
  })

  it('T-335: WB-6 remembers its place, WB-7 gives it no own title entrance, WB-11 raises it with IC-132', () => {
    expect(cellOf('T-335', 'WB-6')).toContain(WB_6_REMEMBERED)
    expect(cellOf('T-335', 'WB-7')).toContain(WB_7_NO_ENTRY)
    expect(cellOf('T-335', 'WB-11')).toContain(WB_11_LAYER)
    expect(cellOf('T-335', 'WB-11')).toContain(WB_11_IC_132)
  })

  it('settings.json: S-639 holds the display state of the window, not shown by default; S-99g names no U-65', () => {
    const rows = objectsOf(SETTINGS).filter((one) => typeof one['id'] === 'string')
    const s639 = rows.find((one) => one['id'] === 'S-639')
    expect(s639, 'S-639').toBeDefined()
    expect(JSON.stringify(s639)).toContain('WC-11')
    expect((s639?.['default'] as Loose | undefined)?.['ja']).toBe('出していない')
    expect(JSON.stringify(rows.find((one) => one['id'] === 'S-99g'))).not.toContain('U-65')
  })
})

// Spec: T-280, IMPS-727, RG-16
describe('CR-856 B -- the state machines (T-280)', () => {
  const DRAFT = machineOf('calendarDraftStateMachine')
  const transitions = DRAFT['transitions'] as readonly Loose[]

  it('calendarDraftStateMachine drops a draft only on apply, on the window closed and on a replaced document', () => {
    const drops = transitions.filter((one) => one['source'] === 'drafted' && one['target'] === 'untouched').map((one) => one['trigger'])
    expect([...drops].sort()).toEqual(['calendarApplyEntryPressed', 'documentReplacedByOpenOrNew', 'holidaySettingsWindowClosed'])
  })

  it('no guard isLeavingHolidaySettings is left, and no transition of the draft reads the open surface', () => {
    const text = JSON.stringify(STATE_MACHINES)
    expect(text).not.toContain('isLeavingHolidaySettings')
    expect(JSON.stringify(DRAFT)).not.toContain('surfaceCloseAsked')
    expect(JSON.stringify(DRAFT)).not.toContain('surfaceEntryPressed')
  })

  it('the event holidaySettingsWindowClosed comes from IC-52 and from Esc on the open-window rung (IN-4)', () => {
    const event = objectsOf(STATE_MACHINES).find((one) => one['key'] === 'holidaySettingsWindowClosed')
    expect(event, 'the event is declared').toBeDefined()
    expect((event?.['source'] as Loose | undefined)?.['rows']).toEqual(['IC-52', 'IN-4'])
  })

  it('IC-132 no longer opens a surface: surfaceEntryPressed comes from IC-2 and SK-12 only', () => {
    const event = objectsOf(STATE_MACHINES).find((one) => one['key'] === 'surfaceEntryPressed')
    expect((event?.['source'] as Loose | undefined)?.['rows']).toEqual(['IC-2', 'SK-12'])
  })

  it('RG-16: Esc closes Holiday Settings on the open-window rung, and closing drops the draft', () => {
    const rung = objectsOf(STATE_MACHINES).find((one) => one['id'] === 'RG-16')
    const text = JSON.stringify(rung)
    expect(text).toContain('`holidaySettings`')
    expect(text).toContain('holidaySettingsWindowClosed')
    expect(text).toContain('WC-11')
  })
})

// Why: the shell over the real frame loop and DOM surface (CR-610); entrances are pressed as the drawn parts.
const HOLIDAY = partName('U-65')
// Why: T-036 SK-8 assigns Esc; its cell carries a note after the key, so the key is written out here.
const ESC: KeyInput = { kind: 'key', key: 'Esc', modifiers: { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false } }
const MONDAY = '2'
const FRIDAY = 6
const OTHER_NAME = 'CR-856 the other document'

const wordOf = (section: string, part: string): Words => {
  const found = WORDS[section]?.find((one) => one.part === part)?.text
  if (found === undefined) throw new Error(`the dictionary ${section} has no ${part}`)
  return found
}
// Why: a word only the content of the window shows (WC-2); a minimized window shows its title bar alone (WB-2).
const CONTENT_WORD = wordOf('holidaySettings', 'workingWeekdays').ja

// Why: what is drawn decides it -- the description keeps the content of a minimized window, the DOM draws its title bar only.
const isContentDrawn = (built: ShellStage): boolean => built.domRoot().textContent.includes(CONTENT_WORD)
const openSurfaceOf = (view: ScreenView): unknown => (view as unknown as { readonly openModal?: { readonly surface?: unknown } | null }).openModal?.surface ?? null

async function opened(document: Document = templateDocument()): Promise<ShellStage> {
  const built = await shellStage({ document, dom: true })
  await built.press(surfaceOfEntrance('IC-132'), 'IC-132')
  return built
}

const pressOnWindow = (built: ShellStage, entry: string, target?: string): Promise<void> =>
  built.press(HOLIDAY, entry, target === undefined ? {} : { holidaySettingsTarget: target })

async function mondayDrafted(document?: Document): Promise<ShellStage> {
  const built = await opened(document)
  await pressOnWindow(built, 'IC-133', MONDAY)
  return built
}

function workingDayTypes(document: Document): number[] {
  const project = document.scheduleData.project as unknown as Loose
  const calendars = (document.scheduleData as unknown as { readonly calendars?: readonly Loose[] }).calendars ?? []
  const calendar = calendars.find((one) => one['uid'] === project['calendarUid']) ?? calendars[0]
  const weekDays = (calendar?.['weekDays'] ?? []) as readonly Loose[]
  return weekDays
    .filter((one) => one['dayWorking'] === true)
    .map((one) => Number(one['dayType']))
    .sort((a, b) => a - b)
}

const isMondayWorking = (built: ShellStage): boolean => workingDayTypes(built.loop.document()).includes(Number(MONDAY))
const selectedCount = (built: ShellStage): number =>
  ((built.loop.agentApiSeams().source.readSnapshot().selection as unknown as { readonly items?: readonly unknown[] }).items ?? []).length

const iconCount = (built: ShellStage, icon: string): number =>
  selfAndDescendants(built.domRoot()).filter((one) => one.getAttribute('data-icon') === icon).length

// Spec: IMPS-726, WC-11, UZ-6
describe('IMPS-726 -- IC-132 opens Holiday Settings as a tool window, not as an open surface', () => {
  it('premise: the template calendar works Monday to Friday', () => {
    expect(workingDayTypes(templateDocument())).toEqual([2, 3, 4, 5, 6])
  })

  it('after IC-132 the window shows its content, and no open surface stands (UZ-13 no longer holds U-65)', async () => {
    const built = await opened()
    expect(isContentDrawn(built)).toBe(true)
    expect(openSurfaceOf(built.last())).not.toBe(HOLIDAY)
  })

  it('WC-1 / WB-7: the title bar carries IC-129, IC-130 and IC-52 of the window', async () => {
    const built = await shellStage({ document: templateDocument(), dom: true })
    const before = ['IC-129', 'IC-130', 'IC-52'].map((icon) => iconCount(built, icon))
    await built.press(surfaceOfEntrance('IC-132'), 'IC-132')
    const after = ['IC-129', 'IC-130', 'IC-52'].map((icon) => iconCount(built, icon))
    after.forEach((count, at) => expect(count, ['IC-129', 'IC-130', 'IC-52'][at]).toBeGreaterThan(before[at] ?? 0))
  })

  it('the schedule can be worked while it is open: Ctrl+A (SK-2) selects, and the window stays with its draft', async () => {
    const built = await mondayDrafted()
    expect(selectedCount(built), 'premise: nothing is selected').toBe(0)
    await built.key(keyOfRow('SK-2'))
    expect(selectedCount(built)).toBeGreaterThan(0)
    expect(isContentDrawn(built)).toBe(true)
    await pressOnWindow(built, 'IC-138')
    expect(isMondayWorking(built)).toBe(false)
  })

  it('IC-132 pressed while it is shown keeps it shown and keeps the draft (it brings the window to the front, WB-11)', async () => {
    const built = await mondayDrafted()
    await built.press(surfaceOfEntrance('IC-132'), 'IC-132')
    expect(isContentDrawn(built)).toBe(true)
    await pressOnWindow(built, 'IC-138')
    expect(isMondayWorking(built)).toBe(false)
  })
})

// Spec: IMPS-727, WC-7, CM-39
describe('IMPS-727 -- the draft lives in the window until the window closes', () => {
  it('premise: IC-133 changes the draft only; IC-138 writes it to the document', async () => {
    const built = await mondayDrafted()
    expect(isMondayWorking(built), 'the field changes the draft, not the document').toBe(true)
    await pressOnWindow(built, 'IC-138')
    expect(isMondayWorking(built)).toBe(false)
  })

  it('another surface (Save As, U-54) opens over it; the window stays, and after the surface closes the draft still applies', async () => {
    const built = await mondayDrafted()
    await built.press(surfaceOfEntrance('IC-2'), 'IC-2')
    expect(openSurfaceOf(built.last()), 'premise: IC-2 raised U-54').toBe(EXPORT_CHOOSER())
    expect(isContentDrawn(built), 'the window is still shown under the surface').toBe(true)
    await built.press(EXPORT_CHOOSER(), 'IC-52')
    expect(openSurfaceOf(built.last()), 'premise: U-54 closed').toBeNull()
    await pressOnWindow(built, 'IC-138')
    expect(isMondayWorking(built)).toBe(false)
  })

  it('minimized (IC-129) the window shows its title bar only; restored, it still holds the draft', async () => {
    const built = await mondayDrafted()
    await pressOnWindow(built, 'IC-129')
    expect(isContentDrawn(built), 'WB-2: the minimized window draws no content').toBe(false)
    await pressOnWindow(built, 'IC-129')
    expect(isContentDrawn(built), 'WB-5: IC-129 restores it').toBe(true)
    await pressOnWindow(built, 'IC-138')
    expect(isMondayWorking(built)).toBe(false)
  })

  // Spec: IMPS-726
  it('minimized (IC-129), IC-132 returns it to normal (RO-1 for IC-62)', async () => {
    const built = await opened()
    await pressOnWindow(built, 'IC-129')
    expect(isContentDrawn(built), 'premise: minimized, no content').toBe(false)
    await built.press(surfaceOfEntrance('IC-132'), 'IC-132')
    expect(isContentDrawn(built), 'IC-132 restores it to normal').toBe(true)
  })

  it('closed with IC-52 the window goes and the draft is dropped: reopened and applied, Monday still works', async () => {
    const built = await mondayDrafted()
    await pressOnWindow(built, 'IC-52')
    expect(isContentDrawn(built)).toBe(false)
    await built.press(surfaceOfEntrance('IC-132'), 'IC-132')
    await pressOnWindow(built, 'IC-138')
    expect(isMondayWorking(built)).toBe(true)
  })

  it('closed with Esc (SK-8, the open-window rung of IN-4) the window goes and the draft is dropped', async () => {
    const built = await mondayDrafted()
    await built.key(ESC)
    expect(isContentDrawn(built)).toBe(false)
    await built.press(surfaceOfEntrance('IC-132'), 'IC-132')
    await pressOnWindow(built, 'IC-138')
    expect(isMondayWorking(built)).toBe(true)
  })

  it('a document replaced by an open (SK-10, IC-71) drops the draft', async () => {
    const built = await mondayDrafted()
    const other = templateDocument()
    ;(other.scheduleData.project as unknown as Loose)['name'] = OTHER_NAME
    await replaceWith(built, built.file('other.json', jsonBytes(other)))
    expect((built.loop.document().scheduleData.project as unknown as Loose)['name'], 'premise: the document was replaced').toBe(OTHER_NAME)
    await built.press(surfaceOfEntrance('IC-132'), 'IC-132')
    await pressOnWindow(built, 'IC-138')
    expect(isMondayWorking(built)).toBe(true)
  })

  // Spec: IMPS-726, IMPS-727
  it('a document replaced by an open keeps Holiday Settings open on the replaced calendar, and the draft is dropped', async () => {
    const built = await mondayDrafted()
    const other = templateDocument()
    const project = other.scheduleData.project as unknown as Loose
    project['name'] = OTHER_NAME
    await replaceWith(built, built.file('other.json', jsonBytes(other)))
    expect((built.loop.document().scheduleData.project as unknown as Loose)['name'], 'premise: the document was replaced').toBe(OTHER_NAME)
    expect(isContentDrawn(built), 'the window stays open after the replace').toBe(true)
    await pressOnWindow(built, 'IC-138')
    expect(workingDayTypes(built.loop.document()), 'the replaced calendar, no stale draft').toEqual([2, 3, 4, 5, 6])
  })

  it('the calendar changed by another road (the Agent API) keeps the draft, and IC-138 then writes the draft', async () => {
    const built = await mondayDrafted()
    const api = installAgentApi({ ...built.loop.agentApiSeams(), writerName: 'cr-856-b', schemaVersion: BUILT_VERSION } as never)
    const outcome = api.applyCommands({
      expectedStamp: api.readStamp(),
      commands: [{ type: 'replaceCalendarRules', workingDayTypes: [2, 3, 4, 5] }] as never,
    })
    await built.repaint()
    expect(outcome.isAccepted, 'premise: the agent made Friday a day off').toBe(true)
    expect(workingDayTypes(built.loop.document()), 'premise: Friday is off in the document').toEqual([2, 3, 4, 5])
    expect(isContentDrawn(built)).toBe(true)
    await pressOnWindow(built, 'IC-138')
    expect(workingDayTypes(built.loop.document()), 'the draft: Monday off, Friday working').toEqual([3, 4, 5, FRIDAY])
  })

  it('one undo (SK-6) takes back what IC-138 wrote (UN-13)', async () => {
    const built = await mondayDrafted()
    await pressOnWindow(built, 'IC-138')
    expect(isMondayWorking(built), 'premise: the draft was applied').toBe(false)
    await built.key(keyOfRow('SK-6'))
    expect(isMondayWorking(built)).toBe(true)
  })
})
