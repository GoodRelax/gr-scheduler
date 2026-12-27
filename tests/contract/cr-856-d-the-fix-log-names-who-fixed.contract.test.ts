// File: cr-856-d-the-fix-log-names-who-fixed.contract.test: CR-856 item D (JDG-3502) spec-only contract: the Fix Log gains the Fixed By column FM-10 after FM-2 -- a person for the screen, AI and its name for the Agent API (T-374, DX-12, RW-20, IMPS-681).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { installAgentApi, type AgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import type { Document } from '../../src/entity/document-model/document/document'
import { descendants } from '../fixtures/fake-browser'
import { LOG_ROLE, bodyRowsOf } from './cr-731-shell'
import { ONE_PARENT } from './cr-731-documents'
import { BUILT_VERSION } from './cr-731-stage'
import { windowStage, type WindowStage } from './cr-731-window-stage'
import { pointerOf } from '../unit/cr-541-stage'
import { specTable } from './spec-table'
import { columnKeyOf } from './cr-919-column-keys'

type Loose = Record<string, unknown>
type Words = { readonly ja: string; readonly en: string }
type Entry = { readonly part?: string; readonly specTableRowId?: string; readonly text: Words }

const SPEC = join(process.cwd(), 'docs', 'spec')
const REQUIREMENTS = readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8').replace(/\r\n/g, '\n')
const WORDS = JSON.parse(readRepoFile(join(SPEC, '_source', 'display-words.json'), 'utf8')) as Record<string, readonly Entry[]>

// Why: the rows quoted byte for byte from docs/spec/spec-ch4-07.md (CR-856 section 4). The DX-12 change is not in the tree
// (the Agent API row shape waits for the question 2 of CR-856 section 12), so no case here reads DX-12.
const FM_10_ROW =
  '| FM-10 | 修正の記録 | 修正者 | その行を当てたバッチの書き手 —— 画面の修正の入口（表 T-346 の `RW-12`）で当てた行は人、`Agent API` で当てた行は AI（文書刻印の `lastEditedBy` の書き手と同じ分け方）。<br>AI が名乗った名があれば添える。<br>⚠️ 人の名は出さない —— `GRS` は利用者アカウントを持たない（表 T-009 の `XO-2`） | 辞書の `delayFixes` の `fixedByPerson`・`fixedByAgent`・`fixedByNamedAgent` の語 | 値の一覧 | FR-155 |'
const IMPS_681_ROW = '| IMPS-681 | 表 T-374 の欄の順 | `GRS` は、表 T-374 の欄を 表 T-374 の行の順に左から並べること。 | FR-155 |'
const RW_20_ROWS_IN_ORDER = '`GRS` は、`.tsv` の 2 行目からに、エクスポートする時の並べ替えとフィルターを済ませた行を、表の欄の順に、表に出ているのと同じ字で書き'

const LOG_TABLE = '修正の記録'
const BOTH_TABLES = '両方'
const T_374 = specTable('T-374').rows
const LOG_IDS: readonly string[] = T_374.filter((row) => [LOG_TABLE, BOTH_TABLES].includes(row.by['表'] ?? '')).map((row) => row.id)
const PROPOSAL_IDS: readonly string[] = T_374.filter((row) => (row.by['表'] ?? '') !== LOG_TABLE).map((row) => row.id)

function wordOf(section: string, field: 'part' | 'specTableRowId', key: string): Words {
  const found = WORDS[section]?.find((one) => one[field] === key)
  if (found === undefined) throw new Error(`the dictionary ${section} has no ${key}`)
  return found.text
}
const columnWord = (row: string): Words => wordOf('delayFixColumns', 'specTableRowId', row)
const fixWord = (part: string): Words => wordOf('delayFixes', 'part', part)

const WRITER = 'cr-856-fixer'
const NAME_SLOT = '{name}'
const PERSON = fixWord('fixedByPerson')
const NAMED_AGENT: Words = {
  ja: fixWord('fixedByNamedAgent').ja.replace(NAME_SLOT, WRITER),
  en: fixWord('fixedByNamedAgent').en.replace(NAME_SLOT, WRITER),
}

// Spec: FM-10, IMPS-681, RW-20
describe('CR-856 D -- the manuscript these cases read', () => {
  it('FM-10 and IMPS-681 stand byte for byte in the requirements; RW-20 writes the rows in the column order', () => {
    expect(REQUIREMENTS).toContain(FM_10_ROW)
    expect(REQUIREMENTS).toContain(IMPS_681_ROW)
    expect(REQUIREMENTS).toContain(RW_20_ROWS_IN_ORDER)
  })

  it('table T-374 places FM-10 in the Fix Log only, right after FM-2', () => {
    const ids = T_374.map((row) => row.id)
    expect(ids.indexOf('FM-10')).toBe(ids.indexOf('FM-2') + 1)
    expect(T_374.find((row) => row.id === 'FM-10')?.by['表']).toBe(LOG_TABLE)
    expect(LOG_IDS).toEqual(['FM-2', 'FM-10', 'FM-4', 'FM-9', 'FM-5', 'FM-6', 'FM-7', 'FM-8'])
  })

  it('the dictionary holds the heading 修正者 / Fixed By after FM-2, and the three value words', () => {
    expect(columnWord('FM-10')).toEqual({ ja: '修正者', en: 'Fixed By' })
    const order = (WORDS['delayFixColumns'] ?? []).map((one) => one.specTableRowId)
    expect(order.indexOf('FM-10')).toBe(order.indexOf('FM-2') + 1)
    expect(PERSON).toEqual({ ja: '人', en: 'Person' })
    expect(fixWord('fixedByAgent')).toEqual({ ja: 'AI', en: 'AI' })
    expect(fixWord('fixedByNamedAgent').ja).toContain(NAME_SLOT)
    expect(fixWord('fixedByNamedAgent').en).toContain(NAME_SLOT)
  })
})

interface TablePage {
  readonly columns: readonly { readonly columnKey: string; readonly ja: string; readonly en: string }[]
  readonly rows: readonly {
    readonly rowKey: unknown
    readonly cells: readonly { readonly columnKey: string; readonly text: string }[]
  }[]
}
interface WideApi {
  readTableRows(table: string, word: string, followsScreenFiltersAndSort: boolean, offset: number, limit: number): TablePage
  exportFixLogTsv(): Loose
  applyFixProposals(expectedStamp: unknown, fixProposalKeys: unknown): { readonly isAccepted: boolean }
  readStamp(): unknown
}

const apiOf = (stage: WindowStage): WideApi =>
  installAgentApi({ ...stage.loop.agentApiSeams(), writerName: WRITER, schemaVersion: BUILT_VERSION } as never) as AgentApi as unknown as WideApi

async function fixedOnTheScreen(document: Document = ONE_PARENT()): Promise<WindowStage> {
  const stage = await windowStage(document)
  await stage.press('IC-107')
  await stage.press('IC-155')
  stage.browser.toSave.push(stage.file('chosen.json', new Uint8Array(0)))
  await stage.press('IC-157')
  return stage
}

async function fixedByTheAgent(document: Document = ONE_PARENT()): Promise<WindowStage> {
  const stage = await windowStage(document)
  await stage.press('IC-107')
  const api = apiOf(stage)
  const outcome = api.applyFixProposals(api.readStamp(), [])
  expect(outcome.isAccepted, 'premise: the recommended fixes land through AM-32').toBe(true)
  // Why: a pointer move asks one more frame, so the window draws the log the agent's bundle left.
  await stage.key(pointerOf('move', 3, 3) as never)
  return stage
}

const logOf = (stage: WindowStage): TablePage => apiOf(stage).readTableRows('fixLog', '', true, 0, 100)
const fixedByCells = (stage: WindowStage): string[] =>
  logOf(stage).rows.map((row) => row.cells.find((one) => one.columnKey === columnKeyOf('FM-10'))?.text ?? '(no FM-10 cell)')

const BOM = String.fromCharCode(0xfeff)
function tsvLines(stage: WindowStage): string[][] {
  const value = String(apiOf(stage).exportFixLogTsv()['exportedContent'] ?? '')
  const body = value.startsWith(BOM) ? value.slice(1) : value
  return body
    .split('\r\n')
    .filter((line) => line !== '')
    .map((line) => line.split('\t'))
}

// Spec: IMPS-681, T-374
describe('IMPS-681 -- the Fix Log lays its columns out in the row order of table T-374', () => {
  it('readTableRows(fixLog) lists FM-2, FM-10, FM-4, FM-9, FM-5, FM-6, FM-7, FM-8 with the dictionary words', async () => {
    const { columns } = logOf(await fixedOnTheScreen())
    expect(columns.map((one) => one.columnKey)).toEqual(LOG_IDS.map(columnKeyOf))
    expect(columns.find((one) => one.columnKey === columnKeyOf('FM-10'))?.ja).toBe(columnWord('FM-10').ja)
    expect(columns.find((one) => one.columnKey === columnKeyOf('FM-10'))?.en).toBe(columnWord('FM-10').en)
  })

  it('the proposals table has no Fixed By column: nobody has fixed a proposal yet', async () => {
    const stage = await windowStage(ONE_PARENT())
    await stage.press('IC-107')
    const keys = apiOf(stage).readTableRows('fixProposals', '', true, 0, 100).columns.map((one) => one.columnKey)
    expect(keys).not.toContain(columnKeyOf('FM-10'))
    expect(keys).toEqual(PROPOSAL_IDS.map(columnKeyOf))
  })
})

// Spec: FM-10, RW-12, XO-2
describe('FM-10 -- a row fixed through the entrance on the screen is fixed by a person', () => {
  it('the Fixed By cell of every row reads the fixedByPerson word, never a name', async () => {
    const cells = fixedByCells(await fixedOnTheScreen())
    expect(cells.length, 'premise: the log holds the mended row').toBeGreaterThan(0)
    for (const cell of cells) expect([PERSON.ja, PERSON.en]).toContain(cell)
  })

  it('the drawn Fix Log heads 修正者 right after 日時 and its row reads 人', async () => {
    const stage = await fixedOnTheScreen()
    await stage.press('IC-156')
    const container = stage.need(LOG_ROLE)
    const head = descendants(container)
      .filter((one) => one.tagName === 'THEAD')
      .map((one) => one.textContent)
      .join(' ')
    const at = ['FM-2', 'FM-10', 'FM-4'].map((row) => head.indexOf(columnWord(row).ja))
    expect(at.every((one) => one >= 0), JSON.stringify(at)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
    const rows = bodyRowsOf(container)
    expect(rows).toHaveLength(1)
    expect(rows[0]!.textContent).toContain(PERSON.ja)
    expect(rows[0]!.textContent).not.toContain(fixWord('fixedByAgent').ja)
  })
})

// Spec: FM-10
describe('FM-10 -- a row fixed through the Agent API is fixed by AI, with the name the AI gave', () => {
  it('premise: the stamp names the same writer (lastEditedBy is the agent with the writer name), the split FM-10 follows', async () => {
    const stamp = apiOf(await fixedByTheAgent()).readStamp() as { readonly lastEditedBy?: Loose }
    expect(stamp.lastEditedBy).toEqual({ type: 'agent', name: WRITER })
  })

  it('the Fixed By cell reads the fixedByNamedAgent word with the writer name put in', async () => {
    const cells = fixedByCells(await fixedByTheAgent())
    expect(cells.length, 'premise: the log holds the mended row').toBeGreaterThan(0)
    for (const cell of cells) expect([NAMED_AGENT.ja, NAMED_AGENT.en]).toContain(cell)
  })

  it('the drawn Fix Log row reads AI with the writer name', async () => {
    const stage = await fixedByTheAgent()
    await stage.press('IC-156')
    const rows = bodyRowsOf(stage.need(LOG_ROLE))
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) expect(row.textContent).toContain(NAMED_AGENT.ja)
  })

  it('the person row and the AI row of one log read different words (FM-10 splits the two writers)', async () => {
    const person = fixedByCells(await fixedOnTheScreen())
    const agent = fixedByCells(await fixedByTheAgent())
    expect(new Set([...person, ...agent]).size).toBe(2)
  })
})

// Spec: RW-20, FM-10
describe('RW-20 -- the .tsv of the Fix Log carries the Fixed By column in the table order', () => {
  it('the heading line puts the FM-10 word right after the FM-2 word', async () => {
    const heading = tsvLines(await fixedOnTheScreen())[0] ?? []
    const words = (language: 'ja' | 'en'): string[] => LOG_IDS.map((row) => columnWord(row)[language])
    const head = heading.slice(0, LOG_IDS.length)
    expect([words('ja'), words('en')]).toContainEqual(head)
  })

  it('each line holds the Fixed By word in the second cell, as the table shows it', async () => {
    const person = tsvLines(await fixedOnTheScreen()).slice(1)
    const agent = tsvLines(await fixedByTheAgent()).slice(1)
    expect(person.length).toBeGreaterThan(0)
    expect(agent.length).toBeGreaterThan(0)
    for (const line of person) expect([PERSON.ja, PERSON.en]).toContain(line[1])
    for (const line of agent) expect([NAMED_AGENT.ja, NAMED_AGENT.en]).toContain(line[1])
  })
})
