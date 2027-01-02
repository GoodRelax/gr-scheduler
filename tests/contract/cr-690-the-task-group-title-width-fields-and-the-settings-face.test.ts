// File: cr-690-the-task-group-title-width-fields-and-the-settings-face.test: CR-690 spec-only cases: the task group panel width fields (table T-368), the settings face order (table T-369).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { commandFromFieldCommit } from '../../src/adapter/input-command-translator/input-command-translator'
import { themeHueDegreesOf } from '../../src/adapter/svg-renderer/svg-renderer'
import type {
  DisplayLanguage,
  FieldCommit,
  PropertyField,
  ScreenView,
} from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { descendants, oneByRole, styleMap, surfaceOf, wire, type FakeElement } from '../fixtures/fake-browser'
import { contextOf, documentOf, fieldOf as taskFieldOf, panelOf, taskItem, taskOf } from './cr-606-stage'
import { bare, specTable, unbroken } from './spec-table'
import { exportStage, restoreAnimationFrames, type ExportStage } from './w3-t3-frame-stage'

afterEach(restoreAnimationFrames)

const SPEC = join(process.cwd(), 'docs', 'spec')
const REQUIREMENTS = unbroken(readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8').replace(/\r\n/g, '\n'))

type Words = readonly { readonly part: string; readonly text: Record<DisplayLanguage, string> }[]

const withoutBreakMarks = (_key: string, value: unknown): unknown => (typeof value === 'string' ? value.replace(/\|/g, '') : value)
const WORDS = JSON.parse(readRepoFile(join(SPEC, '_source', 'display-words.json'), 'utf8'), withoutBreakMarks) as {
  readonly settings: readonly { readonly specTableRowId: string; readonly label: Record<DisplayLanguage, string> }[]
  readonly icons: readonly { readonly specTableRowId: string; readonly label: Record<DisplayLanguage, string> }[]
  readonly taskGroupPanelWidthField: Words
  readonly fitSpanField: Words
  readonly wholeScheduleShiftField: Words
  readonly documentInfoItems: readonly { readonly specTableRowId: string; readonly text: Record<DisplayLanguage, string> }[]
}

const WF_1 =
  '`GRS` は、幅を固定する入口の形を、`FR-055` の 表 T-367 の `FX-4` と同じ 1 つのチェックボックスにすること。'
const WF_2_NAME = '`GRS` は、幅の欄の名を、辞書が 表 T-104 の `K-71` に持つ語にすること。'
const WF_2_VALUE =
  '`GRS` は、幅の欄の入力に、`_assets/tbl-settings.md` の 表 T-203 の `S-79`（表示の倍率を掛ける前の px）を px の整数へ四捨五入した値を示すこと。'
const WF_2_UNFIXED =
  '幅を固定していない間、`GRS` は、幅の欄の入力に値を示したまま、書けないと示すこと。'
const WF_2_REFUSE = 'もし `S-79` の下限より小さい値か整数でない値を確定した場合、`GRS` は、命令を出さずに、入力を保存している値へ戻すこと。'
const WF_3_VALUE =
  '`GRS` は、現在の幅の値を、辞書の `taskGroupPanelWidthField` の `currentValue` の語とし、`currentValue` の語の数を、いま描いているタスクグループパネルの幅（`FR-039` の 表 T-252 の後の段の、`S-79` に描く比を掛けた値と床の大きい方）を px の整数へ四捨五入した値にすること。'
const WF_3_FOLLOW = '表示の倍率・幅・タスクグループの段が変わったとき、`GRS` は、現在の幅を次に描く絵で書き換えること（表 T-338 の `MH-4` と同じ）。'
const WF_3_NOT_INPUT = '`GRS` は、現在の幅を、入力の形で描かないこと。'
const WF_4_NO_BAND = '幅を固定している間、`GRS` は、タスクグループパネルの側の境界に、表 T-023d の `GR-22` のグリップを敷かないこと。'
const WF_4_SCALE =
  '表示の倍率を変えたとき、`GRS` は、幅を固定していても、`S-79` を書き換えないこと。'
const FR_052_T_368 =
  '`GRS` は、タスクグループパネルの幅の欄と、幅を固定しているあいだの境界を、表 T-368 に従わせること。'
const FR_052_HIDDEN = 'プロパティパネルを出していない間（`S-99h`）、`GRS` は、プロパティパネルの境界にグリップを敷かないこと。'
const FR_072_ORDER = '`GRS` は、文書設定の面の欄の並びと欄の名を 表 T-369 に従わせること。'
const FR_072_NO_ANCHOR = '⚠️ 本書は、欄を置く要求に、ほかの欄を錨にして置き場を言わせない'
const FR_041_RING =
  '`GRS` は、文書の `themeHue` と等しい行の見本を、`_assets/tbl-settings.md` の 表 T-206 の `S-530` の太さの縁で、`S-531` だけ隔てて囲むこと。'
const FR_131_FIELD =
  '`GRS` は、許す日数の欄を、文書設定の面（`FR-072`、面を出す入口は `_assets/tbl-glossary.md` の 表 T-109 の `IC-17`）の、`FR-072` の 表 T-369 の `FO-12` の場所に置くこと。'

const CLAUSES = [
  WF_1,
  WF_2_NAME,
  WF_2_VALUE,
  WF_2_UNFIXED,
  WF_2_REFUSE,
  WF_3_VALUE,
  WF_3_FOLLOW,
  WF_3_NOT_INPUT,
  WF_4_NO_BAND,
  WF_4_SCALE,
  FR_052_T_368,
  FR_052_HIDDEN,
  FR_072_ORDER,
  FR_072_NO_ANCHOR,
  FR_041_RING,
  FR_131_FIELD,
]

interface SettingRow {
  readonly id: string
  readonly default?: { readonly num?: string }
  readonly value?: { readonly num?: string }
}

const SETTING_ROWS: readonly SettingRow[] = (
  JSON.parse(readRepoFile(join(SPEC, '_source', 'settings.json'), 'utf8')) as { blocks: { rows?: SettingRow[] }[] }
).blocks.flatMap((block) => block.rows ?? [])

function setting(id: string): number {
  const row = SETTING_ROWS.find((one) => one.id === id)
  const value = Number(row?.default?.num ?? row?.value?.num ?? Number.NaN)
  if (!Number.isFinite(value)) throw new Error(`settings.json holds no number for ${id}`)
  return value
}

// Spec: S-79
const S_79_FLOOR = setting('S-37') * setting('S-125')

// Spec: T-206
const sizeOf = (id: string): number => Number.parseFloat(bare(specTable('T-206').rows.find((one) => one.id === id)?.by['既定'] ?? ''))
const S_530 = sizeOf('S-530')
const S_531 = sizeOf('S-531')

// Spec: T-108
const commandNameOf = (id: string): string => bare(specTable('T-108').rows.find((one) => one.id === id)?.by['確定名'] ?? '')
const CM_111 = commandNameOf('CM-111')
const CM_67 = `${CM_111} /taskGroupPanelWidthPx`
const CM_87 = `${CM_111} /delayDiagnosisSettings/parentTaskProgressToleranceWorkingDays`
const CM_91 = `${CM_111} /isTaskGroupPanelWidthFixed`

const K_60 = 'K-60'
const K_71 = 'K-71'
const K_125 = 'K-125'
const K_140 = 'K-140'
const K_143 = 'K-143'
const WF_3 = 'WF-3'

const partWordOf = (words: Words, part: string, language: DisplayLanguage): string =>
  words.find((one) => one.part === part)?.text[language] ?? `(no dictionary word for ${part})`
const settingsWordOf = (specTableRowId: string, language: DisplayLanguage): string =>
  WORDS.settings.find((one) => one.specTableRowId === specTableRowId)?.label[language] ?? `(no dictionary word for ${specTableRowId})`
const iconWordOf = (specTableRowId: string, language: DisplayLanguage): string =>
  WORDS.icons.find((one) => one.specTableRowId === specTableRowId)?.label[language] ?? `(no dictionary word for ${specTableRowId})`

const DOCUMENT = documentOf({ tasks: [taskOf(1), taskOf(2, { start: '2026-05-04T08:00:00', finish: '2026-05-15T17:00:00' })] })

const withWidth = (width: number, fixed: boolean): Document => ({
  ...DOCUMENT,
  documentSettings: { ...DOCUMENT.documentSettings, taskGroupPanelWidthPx: width, isTaskGroupPanelWidthFixed: fixed },
})

async function settingsStage(document: Document, language: DisplayLanguage = 'ja'): Promise<ExportStage> {
  const stage = exportStage(document, undefined, language)
  await stage.take('IC-17')
  return stage
}

const fieldOf = (view: ScreenView, row: string): PropertyField => {
  const found = view.propertiesPanel?.fields.filter((one) => one.row === row) ?? []
  if (found.length !== 1) throw new Error(`expected one field ${row} on the settings face, got ${found.length}`)
  return found[0] as PropertyField
}

const commitOf = (row: string, column: string, text: string, holder = 'documentSettings'): FieldCommit =>
  ({ row, key: { holder, column }, text }) as FieldCommit

async function commitOn(stage: ExportStage, commit: FieldCommit): Promise<void> {
  stage.commitNext(commit)
  await stage.pointAt(1, 1)
}

const setPointersOf = (value: unknown, at: string): readonly string[] =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? Object.entries(value).flatMap(([key, inner]) => setPointersOf(inner, `${at}/${key}`))
    : [at]

const kindsOf = (commands: readonly unknown[]): string[] =>
  commands.map((one) => {
    const command = one as { readonly type?: unknown; readonly set?: object }
    if (command.type !== CM_111 || command.set === undefined) return String(command.type)
    return [CM_111, ...setPointersOf(command.set, '')].join(' ')
  })

const settingsOf = (stage: ExportStage) => stage.loop.document().documentSettings ?? {}

const SCALE_150 = '1.5'

const dividersOf = (stage: ExportStage): string[] => stage.lastView().frame.dividers.map((one) => one.panel)

const drawnWidthOf = (stage: ExportStage): number => {
  const frame = stage.loop.current()
  if (frame === null) throw new Error('premise: a frame was drawn')
  return frame.regions.taskGroupPanel.width
}

const readoutOf = (px: number, language: DisplayLanguage = 'ja'): string =>
  partWordOf(WORDS.taskGroupPanelWidthField, 'currentValue', language).replace('{px}', String(Math.round(px)))

describe('CR-690 -- the manuscript still says what these cases press', () => {
  it.each(CLAUSES)('%s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })

  it('premise: the command rows and sizes these cases read exist', () => {
    expect([CM_67, CM_87, CM_91].every((one) => one !== '')).toBe(true)
    expect([S_79_FLOOR, S_530, S_531].every((one) => Number.isFinite(one) && one > 0)).toBe(true)
  })
})

describe('FR-052 T-368 WF-1 / WF-2 -- the fix check and the width input', () => {
  it.each(['ja', 'en'] as const)(`${WF_1} -- %s`, async (language) => {
    const field = fieldOf((await settingsStage(DOCUMENT, language)).lastView(), K_143)
    expect(field.name).toBe(settingsWordOf(K_143, language))
    expect(field.controls.map((one) => one.kind)).toEqual(['boolean'])
    const fix = commitOf(K_143, 'isTaskGroupPanelWidthFixed', 'true')
    expect(kindsOf(commandFromFieldCommit(fix, contextOf(DOCUMENT)))).toEqual([CM_91])
  })

  // Spec: IMPS-1797
  it.each(['ja', 'en'] as const)(`${WF_2_NAME} -- %s`, async (language) => {
    const field = fieldOf((await settingsStage(DOCUMENT, language)).lastView(), K_71)
    expect([field.name, field.unit]).toEqual([settingsWordOf(K_71, language), partWordOf(WORDS.taskGroupPanelWidthField, 'unit', language)])
    expect(field.controls.map((one) => one.kind)).toEqual(['number'])
  })

  it(`${WF_2_VALUE} -- the stored width rounded, and a whole width settles as one ${CM_67}`, async () => {
    const stage = await settingsStage(withWidth(250.6, true))
    expect(fieldOf(stage.lastView(), K_71).controls[0]?.text).toBe('251')
    const commit = commitOf(K_71, 'taskGroupPanelWidthPx', '260')
    expect(kindsOf(commandFromFieldCommit(commit, contextOf(withWidth(250.6, true))))).toEqual([CM_67])
    await commitOn(stage, commit)
    expect(settingsOf(stage).taskGroupPanelWidthPx).toBe(260)
  })

  it(`${WF_2_UNFIXED} -- unfixed it shows the value and cannot be written; fixed it can`, async () => {
    const unfixed = fieldOf((await settingsStage(withWidth(300, false))).lastView(), K_71).controls[0]
    expect([unfixed?.text, unfixed?.isDisabled === true]).toEqual(['300', true])
    const fixed = fieldOf((await settingsStage(withWidth(300, true))).lastView(), K_71).controls[0]
    expect(fixed?.isDisabled === true).toBe(false)
  })

  it.each([String(S_79_FLOOR - 1), '250.5', 'wide'])(`${WF_2_REFUSE} -- %s issues nothing and the input keeps the stored width`, async (text) => {
    const commit = commitOf(K_71, 'taskGroupPanelWidthPx', text)
    expect(commandFromFieldCommit(commit, contextOf(withWidth(300, true)))).toEqual([])
    const stage = await settingsStage(withWidth(300, true))
    await commitOn(stage, commit)
    expect(settingsOf(stage).taskGroupPanelWidthPx).toBe(300)
    expect(fieldOf(stage.lastView(), K_71).controls[0]?.text).toBe('300')
  })

  it(`${WF_2_REFUSE} -- the floor itself is taken`, () => {
    const commit = commitOf(K_71, 'taskGroupPanelWidthPx', String(S_79_FLOOR))
    expect(kindsOf(commandFromFieldCommit(commit, contextOf(withWidth(300, true))))).toEqual([CM_67])
  })
})

describe('FR-052 T-368 WF-3 -- the drawn width read-out', () => {
  it.each(['ja', 'en'] as const)(`${WF_3_VALUE} / ${WF_3_NOT_INPUT} -- %s`, async (language) => {
    const stage = await settingsStage(DOCUMENT, language)
    const field = fieldOf(stage.lastView(), WF_3)
    expect(field.name).toBe(partWordOf(WORDS.taskGroupPanelWidthField, 'currentName', language))
    expect(field.readout).toBe(readoutOf(drawnWidthOf(stage), language))
    expect([field.isEditable, field.controls]).toEqual([false, []])
  })

  it(`${WF_3_FOLLOW} -- a display scale and a width change rewrite it on the next picture`, async () => {
    const stage = await settingsStage(withWidth(300, true))
    const before = fieldOf(stage.lastView(), WF_3).readout
    await commitOn(stage, commitOf(K_125, 'displayScale', SCALE_150))
    const scaled = fieldOf(stage.lastView(), WF_3).readout
    expect(scaled).not.toBe(before)
    expect(scaled).toBe(readoutOf(drawnWidthOf(stage)))
    await commitOn(stage, commitOf(K_71, 'taskGroupPanelWidthPx', '250'))
    expect(fieldOf(stage.lastView(), WF_3).readout).toBe(readoutOf(drawnWidthOf(stage)))
    expect(fieldOf(stage.lastView(), WF_3).readout).not.toBe(scaled)
  })
})

describe('FR-052 T-368 WF-4 -- the boundary while the width is fixed', () => {
  // Spec: IMPS-1798
  it(`${FR_052_T_368} / ${WF_4_NO_BAND} -- no task group title band; the properties panel keeps its band`, async () => {
    expect(dividersOf(await settingsStage(withWidth(300, false)))).toEqual(['taskGroupPanel', 'propertiesPanel'])
    expect(dividersOf(await settingsStage(withWidth(300, true)))).toEqual(['propertiesPanel'])
  })

  // Spec: IMPS-1799
  it(FR_052_HIDDEN, () => {
    const stage = exportStage(withWidth(300, false))
    expect(stage.lastView().propertiesPanel, 'premise: the properties panel is not shown').toBeNull()
    expect(dividersOf(stage)).toEqual(['taskGroupPanel'])
  })

  it(`${WF_4_SCALE} -- S-79 stays, and the drawn width is the one the unfixed width draws`, async () => {
    const fixed = await settingsStage(withWidth(300, true))
    await commitOn(fixed, commitOf(K_125, 'displayScale', SCALE_150))
    const unfixed = await settingsStage(withWidth(300, false))
    await commitOn(unfixed, commitOf(K_125, 'displayScale', SCALE_150))
    expect(settingsOf(fixed).taskGroupPanelWidthPx).toBe(300)
    expect(drawnWidthOf(fixed)).toBe(drawnWidthOf(unfixed))
  })
})

// Spec: T-369
const nameCellIdOf = (cell: string): string | null => /(?:K|IC)-\d+/.exec(cell)?.[0] ?? null
const ruleRowOf = (cell: string): string => /(?:WF|FX)-\d+/.exec(cell)?.[0] ?? ''
const FACE_ROWS = specTable('T-369').rows.filter((row) => row.id !== 'FO-1')

// Spec: FO-17, FR-159
// Why: the Shift Whole Schedule row is named by its dictionary section and keyed by its own T-369 row (CR-757).
const WHOLE_SCHEDULE_SHIFT_SECTION = 'wholeScheduleShiftField'
const isWholeScheduleShiftRow = (row: (typeof FACE_ROWS)[number]): boolean => (row.by['名の語'] ?? '').includes(WHOLE_SCHEDULE_SHIFT_SECTION)

const faceRowOf = (row: (typeof FACE_ROWS)[number]): string =>
  nameCellIdOf(row.by['名の語'] ?? '') ?? (isWholeScheduleShiftRow(row) ? row.id : ruleRowOf(row.by['規則'] ?? ''))

const faceNameOf = (row: (typeof FACE_ROWS)[number], language: DisplayLanguage): string => {
  const id = nameCellIdOf(row.by['名の語'] ?? '')
  if (id?.startsWith('K-')) return settingsWordOf(id, language)
  if (id?.startsWith('IC-')) return iconWordOf(id, language)
  if (isWholeScheduleShiftRow(row)) return partWordOf(WORDS.wholeScheduleShiftField, 'name', language)
  const words = ruleRowOf(row.by['規則'] ?? '') === WF_3 ? WORDS.taskGroupPanelWidthField : WORDS.fitSpanField
  return partWordOf(words, 'currentName', language)
}

// Spec: FO-15, K-145
const NUMBERED_ROWS: Readonly<Record<string, number>> = { 'K-145': 4 }
const NUMBERED_EN_NAMES: Readonly<Record<string, string>> = { 'K-145': 'Additional Time Zone' }
const numberedOf = (row: string, name: string, language: DisplayLanguage): readonly { readonly row: string; readonly name: string }[] => {
  const count = NUMBERED_ROWS[row]
  if (count === undefined) return [{ row, name }]
  const base = language === 'en' ? (NUMBERED_EN_NAMES[row] ?? name) : name
  return Array.from({ length: count }, (_, at) => ({ row: `${row}:${at + 1}`, name: `${base} ${at + 1}` }))
}

// Spec: FO-18, IMPS-2009, T-224
const DOCUMENT_INFO_ROW = 'FO-18'
const documentInfoRowsOf = (language: DisplayLanguage): readonly { readonly row: string; readonly name: string }[] =>
  WORDS.documentInfoItems.map((one) => ({ row: one.specTableRowId, name: one.text[language] }))

describe('FR-072 T-369 -- the order and the names of the settings face', () => {
  // Spec: IMPS-101, IMPS-104
  it.each(['ja', 'en'] as const)(`${FR_072_ORDER} -- %s`, async (language) => {
    const fields = (await settingsStage(DOCUMENT, language)).lastView().propertiesPanel?.fields ?? []
    const rows = FACE_ROWS.flatMap((row) => (row.id === DOCUMENT_INFO_ROW ? documentInfoRowsOf(language) : numberedOf(faceRowOf(row), faceNameOf(row, language), language)))
    const placed = fields.slice(0, rows.length)
    expect(placed.map((one) => one.row)).toEqual(rows.map((one) => one.row))
    expect(placed.map((one) => one.name)).toEqual(rows.map((one) => one.name))
  })

  it(`${FR_072_NO_ANCHOR} -- each field another requirement places names its T-369 row`, () => {
    const placedElsewhere = FACE_ROWS.filter((row) => ruleRowOf(row.by['規則'] ?? '') === '')
    expect(placedElsewhere.length).toBeGreaterThan(0)
    for (const row of placedElsewhere) {
      expect(new RegExp(`\`${row.id}\` (の場所に置|とすること)`).test(REQUIREMENTS), row.id).toBe(true)
    }
    expect(/の欄の(下|上)に置|先頭の欄とすること/.test(REQUIREMENTS)).toBe(false)
  })

  // Spec: IMPS-574
  it(`${FR_131_FIELD} -- a whole number of working days settles as one ${CM_87}`, async () => {
    const field = fieldOf((await settingsStage(DOCUMENT)).lastView(), K_140)
    expect(field.controls.map((one) => one.kind)).toEqual(['number'])
    const commit = commitOf(K_140, 'parentTaskProgressToleranceWorkingDays', '3')
    const commands = commandFromFieldCommit(commit, contextOf(DOCUMENT))
    expect(kindsOf(commands)).toEqual([CM_87])
    const set = (commands[0] as unknown as { readonly set?: { readonly delayDiagnosisSettings?: Record<string, unknown> } }).set
    expect(Object.values(set?.delayDiagnosisSettings ?? {})).toContain(3)
  })

  it(`${FR_131_FIELD} -- T-369 FO-12: not on the panel of a chosen task`, () => {
    const panel = panelOf(DOCUMENT, taskItem(1))
    expect(panel.fields.length, 'premise: the task panel has fields').toBeGreaterThan(0)
    expect(panel.fields.map((one) => one.row)).not.toContain(K_140)
    expect(() => taskFieldOf(panel, K_140)).toThrow()
  })
})

// Spec: U-25
const U_25 = bare(specTable('T-103').rows.find((one) => one.id === 'U-25')?.by['確定名（英）'] ?? '')

const HEADER_HEIGHT = { 'App Header': 37 }

function hueButtonsOf(view: ScreenView, hue: number): FakeElement[] {
  const built = wire({ preference: 'light', hue }, HEADER_HEIGHT)
  surfaceOf(built).showScreenView(view)
  const panel = oneByRole(built.root(), U_25)
  const inHueField = (node: FakeElement): boolean => {
    for (let at: FakeElement | null = node; at !== null && at !== panel; at = at.parentNode) {
      if (at.getAttribute('data-field-row') === K_60) return true
    }
    return false
  }
  return descendants(panel).filter((one) => one.tagName === 'BUTTON' && one.getAttribute('data-icon') === null && inHueField(one))
}

describe('FR-041 -- the chosen theme hue swatch is ringed', () => {
  // Spec: IMPS-163
  it(`${FR_041_RING} -- the swatch equal to themeHue alone carries the S-530 outline at S-531`, async () => {
    const stage = await settingsStage(DOCUMENT)
    const hue = settingsOf(stage).themeHue ?? 'blue'
    const choiceValues = fieldOf(stage.lastView(), K_60).controls[0]?.choiceValues ?? []
    const buttons = hueButtonsOf(stage.lastView(), themeHueDegreesOf({ themeHue: hue }))
    expect(buttons).toHaveLength(choiceValues.length)
    const ringed = buttons.map((one) => (styleMap(one).get('outline') ?? '') !== '')
    expect(ringed).toEqual(choiceValues.map((value) => value === String(hue)))
    const chosen = buttons[choiceValues.indexOf(String(hue))]
    expect(styleMap(chosen as FakeElement).get('outline') ?? '').toContain(`${S_530}px`)
    expect(styleMap(chosen as FakeElement).get('outline-offset')).toBe(`${S_531}px`)
  })
})
