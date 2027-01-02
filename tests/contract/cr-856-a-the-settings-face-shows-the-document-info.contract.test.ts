// File: cr-856-a-the-settings-face-shows-the-document-info.contract.test: CR-856 item A (JDG-3355) spec-only contract: IC-17 shows the document information (table T-224) at the head of the settings face, and its fields commit CM-104 (FR-074 T-661 IMPS-2009 / IMPS-2010, T-369 FO-18, T-227 DI-1).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import type { DisplayLanguage, PropertiesPanel, PropertyField } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { templateDocument } from './cr-610-file-flow-stage'
import { keyOf, restoreAnimationFrames, shiftStage, type ShiftStage } from './cr-757-stage'
import { windowStage } from './cr-731-window-stage'
import { specTable } from './spec-table'

type Loose = Record<string, unknown>
type Words = Readonly<Record<DisplayLanguage, string>>

afterEach(restoreAnimationFrames)

const SPEC = join(process.cwd(), 'docs', 'spec')
const REQUIREMENTS = readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8').replace(/\r\n/g, '\n')
const WORDS = JSON.parse(readRepoFile(join(SPEC, '_source', 'display-words.json'), 'utf8')) as {
  readonly documentInfo: readonly { readonly part: string; readonly text: Words }[]
  readonly documentInfoItems: readonly { readonly specTableRowId: string; readonly text: Words }[]
  readonly settings: readonly { readonly specTableRowId: string; readonly label: Words }[]
  readonly icons: readonly { readonly specTableRowId: string; readonly label: Words }[]
}

const iconWordOf = (row: string): string => WORDS.icons.find((one) => one.specTableRowId === row)?.label.ja ?? `(no ${row} word)`
// Why: T-369 names FO-8 by the word of T-109 IC-44 (the status date field).
const FO_8_NAME = iconWordOf('IC-44')

// Why: the rows quoted byte for byte from docs/spec/spec-ch4-15.md and spec-ch4-03.md (CR-856 section 4).
const IMPS_2009_ROW =
  '| IMPS-2009 | 面と入口 | `GRS` は、基本情報の面を、プロパティパネルの文書設定の面（入口は `_assets/tbl-glossary.md` の 表 T-109 の `IC-17`）の 1 つの組とし、`FR-072` の 表 T-369 の `FO-18` の場所に置くこと。<br>`GRS` は、組の頭に、`FR-038` の辞書の `documentInfo` の `heading` の語の 1 行を置くこと。<br>`GRS` は、見出しの下に、表 T-224 の項目を 表 T-224 の行の順に並べ、項目の名を辞書の `documentInfoItems` が行 ID ごとに持つ語とすること。 | FR-074 |'
const IMPS_2010_ROW =
  '| IMPS-2010 | 欄と確定 | `GRS` は、`PF-1` 〜 `PF-7` を文字の欄とし、`PF-8` を基準日（表 T-369 の `FO-8`）と同じ日付の欄とすること。<br>`GRS` は、`PF-9` を読むだけの行とし、編集できると示さないこと。<br>作成者が欄を確定したとき、`GRS` は、表 T-108 の `CM-104` を 1 回発行すること。<br>作成者が文字の欄を空にして確定したとき、`GRS` は、その列を消す `CM-104` を発行すること。<br>作成者が `PF-8` の欄を空にして確定したとき、`GRS` は、欄を元の値に戻すこと。<br>`GRS` は、欄の確定を「元に戻す」の対象とすること（表 T-027 の `UN-13`）。 | FR-074 |'
const FO_18_ROW =
  '| FO-18 | 文書情報（見出しの 1 行と、表 T-224 の項目の欄 —— 1 つの組） | 辞書の `documentInfo` の `heading` | `FR-074` の 表 T-661 の `IMPS-2009`・`IMPS-2010` | FR-072 |'
const DI_1_NAME_AT_WRITE = '`GRS` は、比べる `Project.name` を、エクスポートする時点の文書の値とすること —— `FR-074` の欄で直したら、直した名で比べる。'

const T_224 = specTable('T-224').rows
const ITEM_IDS: readonly string[] = T_224.map((row) => row.id)
const TEXT_IDS = ['PF-1', 'PF-2', 'PF-3', 'PF-4', 'PF-5', 'PF-6', 'PF-7']
const LANGUAGES: readonly DisplayLanguage[] = ['ja', 'en']

const headingOf = (language: DisplayLanguage): string => {
  const found = WORDS.documentInfo.find((one) => one.part === 'heading')
  if (found === undefined) throw new Error('the dictionary documentInfo has no heading')
  return found.text[language]
}
const itemWordOf = (row: string, language: DisplayLanguage): string => {
  const found = WORDS.documentInfoItems.find((one) => one.specTableRowId === row)
  if (found === undefined) throw new Error(`the dictionary documentInfoItems has no ${row}`)
  return found.text[language]
}

// Spec: IMPS-2009, IMPS-2010, FO-18, DI-1, T-224
describe('CR-856 A -- the manuscript these cases read', () => {
  it('IMPS-2009, IMPS-2010, FO-18 and the DI-1 sentence stand byte for byte in the requirements', () => {
    for (const quoted of [IMPS_2009_ROW, IMPS_2010_ROW, FO_18_ROW, DI_1_NAME_AT_WRITE]) expect(REQUIREMENTS).toContain(quoted)
  })

  it('FO-18 stands right under FO-1 in table T-369, above FO-2 (FR-153 keeps the reset entrance at the head); FO-8 is named by IC-44', () => {
    expect(specTable('T-369').rows.map((one) => one.id).slice(0, 3)).toEqual(['FO-1', 'FO-18', 'FO-2'])
    expect(specTable('T-369').rows.find((one) => one.id === 'FO-8')?.by['名の語']).toContain('`IC-44`')
  })

  it('table T-224 holds PF-1 .. PF-9, editable but PF-9', () => {
    expect(ITEM_IDS).toEqual(['PF-1', 'PF-2', 'PF-3', 'PF-4', 'PF-5', 'PF-6', 'PF-7', 'PF-8', 'PF-9'])
    expect(T_224.filter((row) => row.by['編集'] === '不可').map((row) => row.id)).toEqual(['PF-9'])
  })

  it('the dictionary holds the heading and one word per T-224 row, in ja and en', () => {
    for (const language of LANGUAGES) {
      expect(headingOf(language).length, language).toBeGreaterThan(0)
      for (const row of ITEM_IDS) expect(itemWordOf(row, language).length, `${row} ${language}`).toBeGreaterThan(0)
    }
    expect(WORDS.documentInfoItems.map((one) => one.specTableRowId)).toEqual(ITEM_IDS)
  })
})

const panelOf = (stage: ShiftStage): PropertiesPanel => {
  const panel = stage.lastView().propertiesPanel
  if (panel === null || panel === undefined) throw new Error('IC-17 showed no properties panel')
  return panel
}

function itemFields(stage: ShiftStage, language: DisplayLanguage = 'ja'): readonly PropertyField[] {
  const fields = panelOf(stage).fields
  return ITEM_IDS.map((row) => {
    const found = fields.find((one) => one.name === itemWordOf(row, language))
    if (found === undefined) throw new Error(`the settings face holds no field named ${itemWordOf(row, language)} (${row})`)
    return found
  })
}

const itemField = (stage: ShiftStage, row: string): PropertyField => itemFields(stage)[ITEM_IDS.indexOf(row)]!

const projectOf = (stage: ShiftStage): Loose => stage.loop.document().scheduleData.project as unknown as Loose

async function committed(stage: ShiftStage, row: string, text: string): Promise<void> {
  const field = itemField(stage, row)
  const control = field.controls[0]
  if (control === undefined) throw new Error(`${row} has no control to commit`)
  await stage.commitField(field.row, control.key as unknown as Loose, text)
}

const opened = (document: Document = templateDocument(), language: DisplayLanguage = 'ja'): Promise<ShiftStage> =>
  shiftStage(document, language)

// Spec: IMPS-2009, FO-18
describe('IMPS-2009 -- IC-17 shows the document information at the head of the settings face', () => {
  it('the panel shows the document settings, and the nine items stand in the row order of table T-224', async () => {
    const stage = await opened()
    expect(panelOf(stage).showing).toBe('documentSettings')
    const fields = panelOf(stage).fields
    const at = itemFields(stage).map((one) => fields.indexOf(one))
    expect([...at].sort((a, b) => a - b)).toEqual(at)
    expect(new Set(at).size).toBe(ITEM_IDS.length)
  })

  it.each(LANGUAGES)('the item names are the documentInfoItems words of the display language (%s)', async (language) => {
    const stage = await opened(templateDocument(), language)
    expect(itemFields(stage, language).map((one) => one.name)).toEqual(ITEM_IDS.map((row) => itemWordOf(row, language)))
  })

  it('the group is the head of the face: every other field of the face comes after the nine items', async () => {
    const stage = await opened()
    const fields = panelOf(stage).fields
    const items = new Set(itemFields(stage))
    const lastItem = Math.max(...[...items].map((one) => fields.indexOf(one)))
    const others = fields.filter((one) => !items.has(one))
    expect(others.length, 'premise: the face holds its other fields').toBeGreaterThan(0)
    for (const one of others) expect(fields.indexOf(one), one.row).toBeGreaterThan(lastItem)
  })

  it('the drawn face reads the GRS reset entrance (FO-1), the heading line, the nine names in order, then the theme field (FO-2)', async () => {
    const stage = await windowStage(templateDocument())
    await stage.press('IC-17')
    const text = stage.built.root().textContent
    const theme = WORDS.settings.find((one) => one.specTableRowId === 'K-60')?.label.ja ?? '(no K-60 word)'
    const sequence = [iconWordOf('IC-139'), headingOf('ja'), ...ITEM_IDS.map((row) => itemWordOf(row, 'ja')), theme]
    let from = 0
    for (const word of sequence) {
      const at = text.indexOf(word, from)
      expect(at, `${word} after position ${String(from)}`).toBeGreaterThanOrEqual(0)
      from = at + word.length
    }
  })
})

// Spec: IMPS-2010, IMPS-1097, FO-8
describe('IMPS-2010 -- the kind of each field', () => {
  it('PF-1 .. PF-7 are editable text fields', async () => {
    const stage = await opened()
    for (const row of TEXT_IDS) {
      const field = itemField(stage, row)
      expect(field.isEditable, row).toBe(true)
      expect(field.controls.map((one) => one.kind), row).toContain('text')
    }
  })

  it('PF-8 is a date field of the same kind as the status date field FO-8', async () => {
    const stage = await opened()
    const statusDate = panelOf(stage).fields.find((one) => one.name === FO_8_NAME)
    expect(statusDate, 'premise: the face holds FO-8').toBeDefined()
    const field = itemField(stage, 'PF-8')
    expect(field.isEditable).toBe(true)
    expect(field.controls.map((one) => one.kind)).toEqual(statusDate!.controls.map((one) => one.kind))
  })

  it('PF-9 is a read-only row: not editable, and no control that takes a value', async () => {
    const field = itemField(await opened(), 'PF-9')
    expect(field.isEditable).toBe(false)
    expect(field.controls.filter((one) => one.isDisabled !== true)).toEqual([])
  })

  it('the fields show the values of the document (Project.name, subject, revision, creation date)', async () => {
    const stage = await opened()
    const project = projectOf(stage)
    const shown = (row: string): string => JSON.stringify(itemField(stage, row))
    expect(shown('PF-1')).toContain(String(project['name']))
    expect(shown('PF-2')).toContain(String(project['subject']))
    expect(shown('PF-7')).toContain(String(project['revision']))
    expect(shown('PF-9')).toContain(String(project['creationDate']).slice(0, 4))
  })
})

// Spec: IMPS-2010, CM-104, UN-13
describe('IMPS-2010 -- a commit writes CM-104 once, and is undone in one step', () => {
  const NEW_NAME = 'CR-856 product v2'

  it('a new Project Name is written to Project.name', async () => {
    const stage = await opened()
    await committed(stage, 'PF-1', NEW_NAME)
    expect(projectOf(stage)['name']).toBe(NEW_NAME)
  })

  it('one undo gives the old name back (UN-13)', async () => {
    const stage = await opened()
    const before = projectOf(stage)['name']
    await committed(stage, 'PF-1', NEW_NAME)
    await stage.press(keyOf('SK-6'))
    expect(projectOf(stage)['name']).toBe(before)
  })

  it('each commit is its own step: two commits, one undo takes back only the second', async () => {
    const stage = await opened()
    await committed(stage, 'PF-3', 'CR-856 category')
    await committed(stage, 'PF-4', 'CR-856 company')
    await stage.press(keyOf('SK-6'))
    expect(projectOf(stage)['category']).toBe('CR-856 category')
    expect(projectOf(stage)['company']).toBe((templateDocument().scheduleData.project as unknown as Loose)['company'])
  })

  it('the revision field writes the integer revision', async () => {
    const stage = await opened()
    await committed(stage, 'PF-7', '38')
    expect(projectOf(stage)['revision']).toBe(38)
  })

  it('a text field committed empty clears its column', async () => {
    const stage = await opened()
    expect(projectOf(stage)['subject'], 'premise: the template has a subject').toBeTruthy()
    await committed(stage, 'PF-2', '')
    expect(projectOf(stage)['subject'] ?? null).toBeNull()
  })

  it('PF-8 committed empty writes nothing and the field shows the old start date again', async () => {
    const stage = await opened()
    const before = projectOf(stage)['startDate']
    const shownBefore = JSON.stringify(itemField(stage, 'PF-8').controls.map((one) => one.text))
    await committed(stage, 'PF-8', '')
    expect(projectOf(stage)['startDate']).toBe(before)
    expect(JSON.stringify(itemField(stage, 'PF-8').controls.map((one) => one.text))).toBe(shownBefore)
  })
})
