// File: cr-765-t-107-the-printed-call-shapes.contract.test: CR-765 spec-only tests: table T-107 as _assets/tbl-agent-api-members.md prints it, with its argument and return columns.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  PRINTED_TEXT,
  T_107_HEADINGS,
  printedMembers,
  type PrintedMember,
} from './cr-765-printed-tables'
import { specTable, unbroken } from './spec-table'

const SPEC = join(process.cwd(), 'docs', 'spec')

const { caption, headings, members } = printedMembers()

const memberNamed = (name: string): PrintedMember => {
  const found = members.find((one) => one.name === name)
  if (found === undefined) throw new Error(`T-107 has no member ${name}`)
  return found
}

const GLOSSARY = unbroken(readRepoFile(join(SPEC, '_assets', 'tbl-glossary.md'), 'utf8'))

const GLOSSARY_POINTER = '表 T-107（`Agent API` のメンバ）と、その呼び方（引数・型・戻り値）は `_assets/tbl-agent-api-members.md` が持つ'
const VERSION_SENTENCE = '\u3044\u307e\u306e\u7248\u306f `2.0.0` \u3067\u3042\u308b\uff08`AM-1` \u304c\u8fd4\u3059\u5024\uff09\u3002'
// Why: CR-822 (JDG-2985) keeps the promise here; when and how the version is raised is docs/development-rules/10-versions.md.
const CHANGE_RAISES_VERSION =
  '版は、文書の形式の版（`FR-073`）と同じ書式の semver（`MAJOR.MINOR.PATCH`）である —— 呼び方が変われば、版はそれまでのどの版よりも大きくなる（表 T-035 の `AG-1`）。'
const TWENTY_TWO = '**`Agent API` は 1 つの面に 34 のメンバをフラットに並べる。**'
const CALL_SHAPES_ARE_GENERATED =
  '呼び方（引数の名・型・意味と戻り値）は本表と 表 T-400 が持つ** —— コードの `AgentApi` の型と、MCP の道具の入力の形は本表の原稿から生成し、手で書かない'

// Spec: AM-25, AV-40
const AM_25_STATUS = 'ステータスの列（`SQ-5`）は、遅延診断を出していないときの値（行の `progressStatus` と `progressStatusMark` —— `AV-40`）で返す'
const AM_25_DIAGNOSIS_ELSEWHERE = '診断の値（表 T-315 の `DG-1` 〜 `DG-3`）は `AM-19` の 表 T-317 の `DX-8` が返す'
const AM_25_NO_DIAGNOSIS = '遅延診断はしない'
const AM_25_POINTS_AT_19 = '正確な遅延の解析には遅延診断（`readDelayDiagnosis`、`AM-19`）が要る'
const AM_19_RETURNS_ANALYSIS = '正確な遅延の解析（信用できない値・ボトルネック・ボトルネック経路）はこの命令が返す。'
const AM_19_POINTS_AT_25 = '`readSearchRows`（`AM-25`）の遅れは基準日との比べだけである'

// Spec: T-107
const EXPECTED_ROWS: readonly (readonly [string, string, readonly string[], string])[] = [
  ['AM-1', 'pageAgentApiVersion', [], 'string'],
  ['AM-2', 'newestKnownGrsJsonVersion', [], 'string'],
  ['AM-36', 'readPageUrl', [], 'PageConnection'],
  ['AM-37', 'openPageInBrowser', [], 'PageOpeningOutcome'],
  ['AM-30', 'readSchema', ["part: 'document' | 'commands' | 'notes'", 'defs: readonly string[]', 'returnsWholeSchema: boolean', 'requestedGrsJsonVersion: string'], 'string'],
  ['AM-42', 'readHowToConvertScheduleToGrsJson', [], 'string'],
  ['AM-3', 'readDocument', ['includesPassthrough: boolean', 'taskUids: readonly number[]', 'parts: readonly DocumentPartName[]'], 'ScheduleDocument'],
  ['AM-4', 'readStamp', [], 'DocumentStamp'],
  ['AM-5', 'readSelection', [], 'Selection'],
  ['AM-25', 'readSearchRows', ['word: string', 'followsScreenFiltersAndSort: boolean', 'offset: number', 'limit: number'], 'SearchWindowPage'],
  [
    'AM-39',
    'readTasks',
    [
      'taskUids: readonly number[]',
      'progressStatuses: readonly ReadTaskProgressStatus[]',
      'overlapsRange: ReadTaskPlanRange',
      'isDelayedOnly: boolean',
      'columnKeys: readonly ReadTaskColumnKey[]',
      'offset: number',
      'limit: number',
    ],
    'ReadTasksAnswer',
  ],
  ['AM-40', 'validateDocument', ['checkKinds: readonly CheckKind[]'], 'ValidationOutcome'],
  [
    'AM-28',
    'readTableRows',
    [
      "table: 'delayDiagnosisReport' | 'resourceList' | 'fixProposals' | 'fixLog'",
      'word: string',
      'followsScreenFiltersAndSort: boolean',
      'offset: number',
      'limit: number',
    ],
    'TableRowsOutcome',
  ],
  ['AM-26', 'readDrawnTasks', [], 'DrawnTasks'],
  ['AM-19', 'readDelayDiagnosis', ['parts: readonly DelayDiagnosisPartName[]', 'limit: number'], 'DelayDiagnosisReport'],
  ['AM-7', 'applyCommands', ['request: WriteRequest'], 'WriteOutcome'],
  ['AM-8', 'importDocument', ['source: ImportSource'], 'Promise<ImportOutcome>'],
  ['AM-29', 'requestOpenFile', [], 'ImportOutcome'],
  // Spec: AM-38
  ['AM-38', 'reopenFile', ['canDiscardUnsavedEdits: boolean', 'expectedStamp: DocumentStamp', 'appliesMspdiBaseline: boolean', 'removesMissingReferences: boolean'], 'Promise<ReopenOutcome>'],
  ['AM-32', 'applyFixProposals', ['expectedStamp: DocumentStamp', 'fixProposalKeys: readonly string[]'], 'WriteOutcome'],
  ['AM-9', 'undoEdit', ['expectedStamp: DocumentStamp'], 'WriteOutcome'],
  ['AM-10', 'redoEdit', ['expectedStamp: DocumentStamp'], 'WriteOutcome'],
  ['AM-11', 'exportJson', [], 'ExportOutcome<string>'],
  ['AM-12', 'exportMspdi', [], 'ExportOutcome<string>'],
  ['AM-13', 'exportSvg', [], 'ExportOutcome<string>'],
  ['AM-14', 'exportPng', [], 'Promise<ExportOutcome<Uint8Array>>'],
  ['AM-15', 'exportEmbeddedHtml', [], 'Promise<ExportOutcome<string>>'],
  ['AM-34', 'exportFixLogTsv', [], 'ExportOutcome<string>'],
  ['AM-16', 'focusTask', ['taskUid: number'], 'FocusOutcome'],
  ['AM-27', 'showOnlyTasks', ['taskUids: readonly number[]'], 'WriteOutcome'],
  ['AM-31', 'runDelayDiagnosis', [], 'WriteOutcome'],
  ["AM-33", 'closeWindow', ["tableWindow: 'delayDiagnosisReportWindow'"], 'WriteOutcome'],
  ['AM-35', 'closePropertiesPanel', [], 'WriteOutcome'],
  ['AM-17', 'watchChanges', ['receive: ChangeReceiver'], 'WatchOutcome'],
]

describe('T-107 is printed in one place, with the two columns CR-765 adds', () => {
  it('the shared table reader finds T-107 in tbl-agent-api-members.md and nowhere in the glossary', () => {
    expect(specTable('T-107').file).toBe(join('_assets', 'tbl-agent-api-members.md'))
    expect(GLOSSARY).not.toContain('**表 T-107 —')
    expect(GLOSSARY).toContain(GLOSSARY_POINTER)
  })

  it('the columns are the row id, group, confirmed name, kind and purity, arguments, return value, what it carries, source', () => {
    expect(headings).toEqual([...T_107_HEADINGS])
    expect(caption).toContain('表 T-107 — `Agent API` のメンバ')
  })

  it('the prose above the table says 34 members on one flat surface, the version is semver and a change of call shape raises it', () => {
    const prose = unbroken(PRINTED_TEXT)
    expect(prose).toContain(TWENTY_TWO)
    expect(prose).toContain(VERSION_SENTENCE)
    expect(prose).toContain(CHANGE_RAISES_VERSION)
    expect(prose).toContain(CALL_SHAPES_ARE_GENERATED)
  })

  it('34 rows, each a distinct row id AM-n and a distinct confirmed name, in the printed order', () => {
    expect(members).toHaveLength(34)
    expect(new Set(members.map((one) => one.id)).size).toBe(34)
    expect(new Set(members.map((one) => one.name)).size).toBe(34)
    expect(members.map((one) => one.id)).toEqual(EXPECTED_ROWS.map(([id]) => id))
    expect(members.map((one) => one.name)).toEqual(EXPECTED_ROWS.map(([, name]) => name))
  })

  it('the shared reader and this reader agree on the ids and names', () => {
    const shared = specTable('T-107').rows
    expect(shared.map((row) => row.id)).toEqual(members.map((one) => one.id))
    expect(shared.map((row) => (row.cells[1] ?? '').replace(/`/g, ''))).toEqual(members.map((one) => one.name))
  })
})

describe('T-107 arguments and return values, row by row', () => {
  it.each(EXPECTED_ROWS)('%s %s takes %j and returns %s', (id, name, argumentsTyped, returns) => {
    const one = memberNamed(name)
    expect(one.id).toBe(id)
    expect(one.arguments.filter((argument) => !argument.isMcpOnly).map((a) => `${a.name}: ${a.typeText}`)).toEqual(
      argumentsTyped,
    )
    expect(one.returnsType).toBe(returns)
  })

  it('a property takes no argument, a method line is written name: type -- meaning with a meaning that is not empty', () => {
    for (const one of members) {
      if (one.isProperty) {
        expect(one.argumentsCell, one.id).toBe('—')
        expect(one.arguments, one.id).toEqual([])
      }
      for (const argument of one.arguments) {
        expect(argument.typeText.length, `${one.id} ${argument.name}`).toBeGreaterThan(0)
        expect(argument.meaning.trim().length, `${one.id} ${argument.name}`).toBeGreaterThan(0)
      }
      expect(new Set(one.arguments.map((argument) => argument.name)).size, one.id).toBe(one.arguments.length)
    }
  })

  it('exactly the first two rows are properties; every other row is a verb plus object', () => {
    expect(members.filter((one) => one.isProperty).map((one) => one.name)).toEqual(['pageAgentApiVersion', 'newestKnownGrsJsonVersion'])
    expect(members.filter((one) => !one.isProperty).every((one) => one.kindCell.startsWith('動詞＋目的語'))).toBe(true)
  })

  it('every row has one of the three purities the table names and a source', () => {
    for (const one of members) {
      expect(['semi-pure-immutable', 'semi-pure-mutable', 'non-pure'], one.id).toContain(one.purity)
      expect(one.sourceCell.length, one.id).toBeGreaterThan(0)
      expect(one.carries.length, one.id).toBeGreaterThan(0)
    }
  })

  // Spec: AM-3, AM-25
  it('the argument columns name seventeen members that take an argument; the rest print a dash', () => {
    const taking = members.filter((one) => one.arguments.some((argument) => !argument.isMcpOnly)).map((one) => one.name)
    expect(taking).toEqual([
      'readSchema',
      'readDocument',
      'readSearchRows',
      'readTasks',
      'validateDocument',
      'readTableRows',
      'readDelayDiagnosis',
      'applyCommands',
      'importDocument',
      'reopenFile',
      'applyFixProposals',
      'undoEdit',
      'redoEdit',
      'focusTask',
      'showOnlyTasks',
      'closeWindow',
      'watchChanges',
    ])
    expect(members.filter((one) => one.arguments.length === 0).every((one) => one.argumentsCell === '—')).toBe(true)
    expect(members.filter((one) => one.arguments.length > 0).length).toBe(23)
  })
})

describe('AM-17 and AM-11 to AM-15: the keys only the MCP tool takes', () => {
  it('watchChanges prints its receiver and then waitMs, a number of milliseconds, marked as an MCP-only key', () => {
    const watch = memberNamed('watchChanges')
    expect(watch.id).toBe('AM-17')
    expect(watch.arguments.map((argument) => [argument.name, argument.typeText, argument.isMcpOnly])).toEqual([
      ['receive', 'ChangeReceiver', false],
      ['waitMilliseconds', 'number', true],
    ])
    const waitMs = watch.arguments[1]
    expect(waitMs?.meaning).toContain('待つ長さ（ミリ秒）')
    expect(waitMs?.meaning).toContain('切れたら「まだ無い」を値で返す（`AG-12` の ⑤）')
  })

  // Spec: AM-11, AM-12, AM-13, AM-14, AM-15, AV-21
  it('the six export rows print fileName and canOverwrite as MCP-only keys', () => {
    for (const name of ['exportJson', 'exportMspdi', 'exportSvg', 'exportPng', 'exportEmbeddedHtml', 'exportFixLogTsv']) {
      const one = memberNamed(name)
      expect(one.arguments.map((argument) => [argument.name, argument.typeText, argument.isMcpOnly]), name).toEqual([
        ['fileName', 'string', true],
        ['canOverwrite', 'boolean', true],
      ])
      expect(one.arguments[0]?.meaning, name).toContain('SavedFile')
    }
  })

  it('no other row prints an MCP-only key', () => {
    const marked = members.flatMap((one) => one.arguments.filter((argument) => argument.isMcpOnly).map(() => one.name))
    expect(marked).toEqual([
      'exportJson',
      'exportJson',
      'exportMspdi',
      'exportMspdi',
      'exportSvg',
      'exportSvg',
      'exportPng',
      'exportPng',
      'exportEmbeddedHtml',
      'exportEmbeddedHtml',
      'exportFixLogTsv',
      'exportFixLogTsv',
      'watchChanges',
    ])
  })

  it('AG-12 (5) says the wait is the caller\'s argument and an expired wait answers a value', () => {
    const requirements = unbroken(readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8'))
    expect(requirements).toContain('`GRS` は、待つ長さを、呼ぶ側が道具の引数で渡せるようにすること。待つ長さが切れたとき、`GRS` は、取次で「まだ無い」を値で返すこと。')
  })
})

describe('AM-25 and AM-19 divide the delay analysis between them, and say so in their own sentences', () => {
  it('AM-25 returns the status without a diagnosis and points at AM-19 for the exact analysis', () => {
    const search = memberNamed('readSearchRows')
    expect(search.id).toBe('AM-25')
    for (const sentence of [AM_25_STATUS, AM_25_DIAGNOSIS_ELSEWHERE, AM_25_NO_DIAGNOSIS, AM_25_POINTS_AT_19]) {
      expect(search.carries, sentence).toContain(sentence)
    }
  })

  it('AM-19 returns the exact analysis and points back at AM-25 for the lateness by base date only', () => {
    const diagnostics = memberNamed('readDelayDiagnosis')
    expect(diagnostics.id).toBe('AM-19')
    for (const sentence of [AM_19_RETURNS_ANALYSIS, AM_19_POINTS_AT_25]) {
      expect(diagnostics.carries, sentence).toContain(sentence)
    }
  })

  it('each row id a "what it carries" cell writes after a member name belongs to that member', () => {
    const pair = /`([A-Za-z]+)`[（(，、]*(?:`[A-Za-z]+`、)?`(AM-\d+)`/g
    let checked = 0
    for (const one of members) {
      for (const found of one.carries.matchAll(pair)) {
        const named = members.find((other) => other.id === found[2])
        expect(named?.name, `${one.id} writes ${found[0]}`).toBe(found[1])
        checked += 1
      }
    }
    // Why: CR-879 adds two pairs to AM-19 (readTableRows AM-28, readDocument AM-3), so the six become eight.
    expect(checked).toBe(8)
  })
})
