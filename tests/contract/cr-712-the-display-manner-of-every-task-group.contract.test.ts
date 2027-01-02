// File: cr-712-the-display-manner-of-every-task-group.contract.test: CR-712 wave 2 spec-only cases: the display column of tables T-233 / T-234 decides how each reason and question shows.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { specTable, unbroken } from './spec-table'
import { NOTIFICATION_DISPLAY_OF_REASON } from '../../src/use-case/advance-screen-session/advance-screen-session'
import {
  emptyFileFlowValues,
  stepFileFlowValues,
  type FileFlowQuestion,
  type FileFlowValues,
  type FileFlowValuesEvent,
  type FileOperationState,
  type UnsavedEditsState,
} from '../../src/use-case/advance-screen-session/file-flow-values'

const SPEC = join(process.cwd(), 'docs', 'spec')

const REQUIREMENTS = unbroken(readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8'))

const PUBLISHED = readRepoFile(join(SPEC, '_assets', 'tbl-published-entries.md'), 'utf8')

type ReasonDisplay = 'show' | 'hide' | 'autoDismiss' | 'report'

type QuestionDisplay = 'ask' | 'askOnlyWithUnsavedEdits'

interface ReasonEntry {
  readonly id: string
  readonly scene: { readonly ja: string }
  readonly manner: string
  readonly source: { readonly ja: string }
  readonly display: ReasonDisplay
  readonly wordsOf?: string
}

interface QuestionEntry {
  readonly id: string
  readonly scene: { readonly ja: string }
  readonly display: QuestionDisplay
}

interface NotificationRoster {
  readonly reasons: readonly ReasonEntry[]
  readonly questions: readonly QuestionEntry[]
  readonly invariantRefusals: {
    readonly table: string
    readonly manner: string
    readonly display: ReasonDisplay
    readonly wordsOf?: Readonly<Record<string, string>>
  }
}

const ROSTER = JSON.parse(readRepoFile(join(SPEC, '_source', 'notification-reasons.json'), 'utf8')) as NotificationRoster

interface MachineEvent {
  readonly key: string
  readonly carries?: readonly { readonly name: string; readonly rows?: readonly string[] }[]
}

const FILE_FLOW_EVENTS = (
  JSON.parse(readRepoFile(join(SPEC, '_source', 'state-machines.json'), 'utf8')) as {
    readonly xRegions: readonly { readonly region: string; readonly events: readonly MachineEvent[] }[]
  }
).xRegions.find((one) => one.region === 'fileFlow')?.events ?? []

const INCOMING_FILE = { fileName: 'plan.xml', byteLength: 2048, documentTitle: 'Plan' }

/** @purity pure */
function questionOf(row: string): FileFlowQuestion {
  return { manner: 'NT-7', question: row as FileFlowQuestion['question'], items: [{ name: 'Task A', isShownOnAnotherTaskGroup: false }] }
}

/** @purity pure */
function askingStep(type: string, question: FileFlowQuestion): { readonly operation: FileOperationState; readonly event: FileFlowValuesEvent } {
  const idle = emptyFileFlowValues.currentFileOperationState
  switch (type) {
    case 'changeQuestionRaised':
      return { operation: idle, event: { type, question, owedAction: { kind: 'changeDocument', writes: [], created: null } } }
    // Spec: T-290, QN-22, QN-23, QN-30
    case 'missingReferenceQuestionRaised':
    case 'baselineQuestionRaised': {
      const baselineQuestionEvent: { readonly type: string; readonly question: FileFlowQuestion } = {
        type,
        question: { ...question, items: [] },
      }
      return { operation: { kind: 'importingDocument' }, event: baselineQuestionEvent as FileFlowValuesEvent }
    }
    case 'openChoiceAnswered':
      return { operation: { kind: 'awaitingOpenChoice', incomingFile: INCOMING_FILE }, event: { type, openChoice: 'replace', question } }
    case 'documentFileRead':
      return { operation: { kind: 'readingDocumentFile', openRoute: 'reopen' }, event: { type, question, incomingFile: INCOMING_FILE, isReplacePermitted: false, documentFormat: 'IO-2' } }
    case 'newDocumentEntryPressed':
    case 'grsResetEntryPressed':
    case 'overwriteQuestionRaised':
      return { operation: idle, event: { type, question } }
  }
  throw new Error(`no asking step is written for the file-flow event ${type}`)
}

/** @purity pure */
function isAskedBy(type: string, row: string, unsaved: UnsavedEditsState): boolean {
  const { operation, event } = askingStep(type, questionOf(row))
  const values: FileFlowValues = { ...emptyFileFlowValues, currentFileOperationState: operation, currentUnsavedEditsState: unsaved }
  const after = stepFileFlowValues(values, event).state.currentConfirmationState
  return after.kind === 'questionAsked' && after.question.question === row
}

// Why: the display a row gets from the table that decides it now (REGION_TABLE), read through each event whose question may be that row.
/** @purity pure */
function displaysByTable(): Readonly<Record<string, readonly string[]>> {
  const unsaved: UnsavedEditsState = { kind: 'editsUnsaved' }
  const shown: Record<string, string[]> = {}
  for (const event of FILE_FLOW_EVENTS) {
    for (const row of event.carries?.find((one) => one.name === 'question')?.rows ?? []) {
      const whenClean = isAskedBy(event.key, row, emptyFileFlowValues.currentUnsavedEditsState)
      const whenUnsaved = isAskedBy(event.key, row, unsaved)
      const display = whenClean && whenUnsaved ? 'ask' : whenUnsaved ? 'askOnlyWithUnsavedEdits' : 'never'
      shown[row] = [...new Set([...(shown[row] ?? []), display])]
    }
  }
  return shown
}

interface WordEntry {
  readonly specTableRowId: string
  readonly text: { readonly ja: string; readonly en: string }
  readonly nextStep?: { readonly ja: string; readonly en: string }
}

const WORDS = JSON.parse(readRepoFile(join(SPEC, '_source', 'display-words.json'), 'utf8')) as {
  readonly reasons: readonly WordEntry[]
  readonly invariants: readonly WordEntry[]
}

// Why: each constant ends exactly at its marker, cut from section 4 of CR-712 as check 39 reads it.
const FR_076_THE_COLUMN_HOLDS_IT = '`GRS` は、理由ごとに画面へどう出すかを、表 T-233 の「表示の仕方」の欄に従わせること'
// Spec: IMPS-1132
const FR_076_HIDE_IS_CARRIED =
  '表示の仕方が「出さない」の理由が上がったとき、`GRS` は通知の欄に 1 枚を立てないこと。`GRS` は、`Agent API` の拒否の値（表 T-035 の `AG-9a`）に、「出さない」の理由の行を運ぶこと。'
const FR_076_NOT_DECIDED_AGAIN = '⚠️ 要求の本文は、「告げる」と書いていても、理由を出すかどうかを本文で決め直さない'
const FR_076_A_NEW_ROW_HAS_WORDS = '⚠️ 表 T-233 に相乗り（表 T-233 のまとめ方の欄の「語は …」）を持たない行を足す者は、`FR-038` の辞書の原稿にも項を足す'
const FR_076_A_RIDING_ROW_HAS_NONE = '⚠️ `FR-038` の辞書は、相乗りする行の項を持たない'

// Why: the rows by display, copied from CR-712 section 3.2, so a row moved in the manuscript alone goes red.
const HIDDEN = [
  'RS-19', 'RS-22', 'RS-27', 'RS-28', 'RS-29', 'RS-30', 'RS-31', 'RS-32', 'RS-34',
  'RS-40', 'RS-44', 'RS-46', 'RS-49', 'RS-53', 'RS-55', 'RS-74',
] as const
const TIMED = [
  'RS-23', 'RS-33', 'RS-54', 'RS-56', 'RS-58', 'RS-59', 'RS-61', 'RS-63', 'RS-66', 'RS-68',
  'RS-70', 'RS-69',
  'RS-84', 'RS-85', 'RS-86', 'RS-87', 'RS-88', 'RS-92', 'RS-95', 'RS-98',
  'RS-108', 'RS-110', 'RS-116',
  'RS-130', 'RS-131',
  // Why: CR-958 (BGQA148 question 7) added RS-144, the refusal of a task of no length (IMPS-2363), and RS-145, the reversed fit range split off RS-58 (FX-1).
  'RS-144', 'RS-145',
] as const
// Why: CR-858 made RS-14 a refusal shown at once (OP-11, JDG-3584), so it left the reported rows.
const REPORTED = ['RS-16', 'RS-50', 'RS-51', 'RS-60', 'RS-71', 'RS-72', 'RS-73', 'RS-112', 'RS-113', 'RS-114', 'RS-115', 'RS-121', 'RS-141', 'RS-142'] as const
const RIDING: Readonly<Record<string, string>> = {
  'RS-7': 'RS-6',
  'RS-9': 'RS-6',
  'RS-12': 'RS-11',
  'RS-13': 'RS-11',
  'RS-42': 'RS-15',
}

// Spec: T-233
/** @purity pure */
function wantedDisplayOf(id: string): ReasonDisplay {
  if ((HIDDEN as readonly string[]).includes(id)) return 'hide'
  if ((TIMED as readonly string[]).includes(id)) return 'autoDismiss'
  if ((REPORTED as readonly string[]).includes(id)) return 'report'
  return 'show'
}

// Spec: T-233
const PRINTED_DISPLAY: Readonly<Record<ReasonDisplay, string>> = {
  show: '出す',
  hide: '出さない',
  autoDismiss: '時間で消す',
  report: '`U-62` に並べる',
}

// Spec: T-234
const PRINTED_ASKING: Readonly<Record<QuestionDisplay, string>> = {
  ask: '問う',
  askOnlyWithUnsavedEdits: '保存していない編集があるときだけ問う',
}

/** @purity pure */
function reasonRow(id: string): ReasonEntry {
  const found = ROSTER.reasons.find((one) => one.id === id)
  if (found === undefined) throw new Error(`notification-reasons.json has no reason ${id}`)
  return found
}

const INVARIANT_ROW = /^\| (IV-\d+) \|/

/** @purity semi-pure-mutable */
function invariantRows(): readonly string[] {
  const lines = readRepoFile(join(SPEC, '05-07-design.md'), 'utf8').replace(/\r\n/g, '\n').split('\n')
  const at = lines.findIndex((line) => line.startsWith('**表 T-220 —'))
  const out: string[] = []
  for (const line of lines.slice(at + 1)) {
    if (line.startsWith('**表 ')) break
    const hit = INVARIANT_ROW.exec(line)
    if (hit !== null) out.push(hit[1] as string)
  }
  return out
}


// Why: CR-949 retired the reason row that told the work written back; the cases pin that it stays retired.
const RETIRED_WORK_REASON = 'RS-77'

describe('FR-076: the display column is the one place that decides', () => {
  it('FR-076 reads as CR-712 E-02 and E-06 wrote it', () => {
    expect(REQUIREMENTS).toContain(FR_076_THE_COLUMN_HOLDS_IT)
    expect(REQUIREMENTS).toContain(FR_076_HIDE_IS_CARRIED)
    expect(REQUIREMENTS).toContain(FR_076_NOT_DECIDED_AGAIN)
    expect(REQUIREMENTS).toContain(FR_076_A_NEW_ROW_HAS_WORDS)
    expect(REQUIREMENTS).toContain(FR_076_A_RIDING_ROW_HAS_NONE)
  })
})

describe(`T-233 display column -- ${FR_076_THE_COLUMN_HOLDS_IT}`, () => {
  // Why: CR-755 retired the MSPDI time zone notification (an autoDismiss row): 85 -> 84; CR-772 retired four hidden rows: -> 80.
  // Why: CR-796 slice 1 added RS-90 (show): -> 81, show 36. CR-858 moved RS-14 from report to show: show 37, report 8.
  // Why: DFC-3740 added RS-92 (autoDismiss), a refused browser store: -> 83, autoDismiss 20.
  // Why: DFC-3844 added RS-95 (autoDismiss), a batch of children with one that would form a loop: -> 84, autoDismiss 21.
  // Why: CR-865 retired the show row for the unread columns of a newer document, which FR-360 now refuses: -> 83, show 37.
  // Why: CR-870 added RS-96 (show, NT-1), an MSPDI that does not conform to the schema: -> 84, show 38. CR-849 added RS-97 (show) and RS-98 (autoDismiss), hyperlinks: -> 86, show 39, autoDismiss 22.
  // Why: CR-882 added RS-99 and RS-100 (show), the GoodRelax Scheduler Relay Dialog: -> 88, show 41.
  // Why: CR-905 wave 3 added RS-102 and RS-103 (show), the two update recommendations: -> 90, show 43. CR-915 added RS-104 and RS-105 (show): -> 92, show 45.
  // Why: CR-915 (PR 169 final review M-1) added RS-108 (autoDismiss), characters and keys XML does not allow left out of an MSPDI export: -> 93, autoDismiss 23. CR-916 added RS-106 and RS-107 (show): -> 95, show 47.
  // Why: CR-920 added RS-109 (show, NT-1), an MSPDI value GRS cannot use, and RS-110 (autoDismiss, NT-5), leader lines removed: -> 97, show 48, autoDismiss 24.
  // Why: CR-923 added RS-114 (report, NT-5), exception days counted with the ranges of S-580: -> 98, report 9.
  // Why: CR-920 added RS-112 and RS-113 (report, NT-5): date-times converted to the document's time zone: -> 100, report 11.
  // Why: CR-924 added RS-115 (report, NT-5): the profile items of the open document a merge kept (MG-4): -> 101, report 12.
  // Why: CR-943 added RS-116 (autoDismiss, NT-5), slopes shortened on an old MSPDI import (EX-6): -> 102, autoDismiss 25.
  // Why: CR-947 added RS-117 (show, NT-3a), the earlier content handed to a download when the write-back failed (IMPS-2144): -> 103, show 49.
  // Why: CR-951 added RS-130 and RS-131 (autoDismiss) and RS-132 (show), a field over its column limit (IMPS-2222..2224).
  // Why: CR-949 and CR-951 together: -> 108, show 53, autoDismiss 26. BGQA143 added RS-140 (show), RS-141 and RS-142 (report): -> 111.
    // Why: CR-951 (BGQA146, BGQA147) added RS-143 (show), hyperlink URLs an MSPDI export left out (EX-60): -> 112, show 55.
    // Why: CR-958 (BGQA148 question 7) added RS-144 and RS-145 (autoDismiss): -> 114, autoDismiss 28.
    // Why: CR-980 (BGQA166 question 1) added RS-123 (show, NT-1), the opened file chosen for a backup: -> 115, show 56.
    // Why: CR-986 (BGQA169 question 1) keeps RS-65 until dismissed: show 57, autoDismiss 27.
    // Why: CR-984 (BGQA170 Q1) added RS-146 (show), a merge past the uid limit (MG-19): -> 116, show 58.
    // Why: CR-994 (BGQA171 Q6) added RS-147 (show), a merge into a read-only task group (MG-21): -> 117, show 59.
    // Why: CR-998 (BGQA177) removed one reason (hide): writing the allowed editors has no reason of its own: -> 116, hide 16.
    // Why: CR-1003 (BGQA185) added RS-149 (show), a merge whose task group tree gets too deep (MG-23): -> 117, show 60.
    // Why: CR-1003 (BGQA190) added RS-150 (show), a move that keeps the parent of a restricted task (HM-13): -> 118, show 61.
  it('the manuscript holds 118 reasons: show 61 (5 riding), autoDismiss 27, hide 16, report 14', () => {
    const count = (display: ReasonDisplay): number => ROSTER.reasons.filter((one) => one.display === display).length
    expect(ROSTER.reasons).toHaveLength(118)
    expect(count('show')).toBe(61)
    expect(count('autoDismiss')).toBe(27)
    expect(count('hide')).toBe(16)
    expect(count('report')).toBe(14)
    expect(ROSTER.reasons.filter((one) => one.wordsOf !== undefined)).toHaveLength(5)
  })

  it('every reason has the display the review decided for it', () => {
    const wanted: Record<string, ReasonDisplay> = {}
    const got: Record<string, ReasonDisplay> = {}
    for (const one of ROSTER.reasons) {
      wanted[one.id] = wantedDisplayOf(one.id)
      got[one.id] = one.display
    }
    expect(got).toEqual(wanted)
  })

  it('the five riding rows take the words of their head, and only they ride', () => {
    const riding: Record<string, string> = {}
    for (const one of ROSTER.reasons) if (one.wordsOf !== undefined) riding[one.id] = one.wordsOf
    expect(riding).toEqual(RIDING)
    for (const [rider, head] of Object.entries(RIDING)) {
      expect(reasonRow(rider).display, `${rider} shows as ${head} does`).toBe(reasonRow(head).display)
      expect(reasonRow(rider).manner, `${rider} has the manner of ${head}`).toBe(reasonRow(head).manner)
    }
  })

  // Spec: EX-3, IMPS-1033, T-233
  it(`${RETIRED_WORK_REASON} is retired from the reason roster and its dictionary`, () => {
    expect(ROSTER.reasons).not.toContainEqual(expect.objectContaining({ id: RETIRED_WORK_REASON }))
    expect(WORDS.reasons).not.toContainEqual(expect.objectContaining({ specTableRowId: RETIRED_WORK_REASON }))
    expect(specTable('T-233').rows).not.toContainEqual(expect.objectContaining({ id: RETIRED_WORK_REASON }))
  })

  // Spec: RS-52, RS-120, RS-121, RS-122
  it('calendar edits, invalid actuals, omitted predecessors and missing baselines use their own display manners', () => {
    expect(reasonRow('RS-52')).toMatchObject({ manner: 'NT-3', display: 'show', source: { ja: '`FR-012`' } })
    expect(reasonRow('RS-120')).toMatchObject({ manner: 'NT-1', display: 'show', source: { ja: '`FR-010` の `IMPS-388`' } })
    expect(reasonRow('RS-121')).toMatchObject({ manner: 'NT-5', display: 'report', source: { ja: '表 T-762 ／ 表 T-646 の `IMPS-2320`' } })
    expect(reasonRow('RS-122')).toMatchObject({ manner: 'NT-1', display: 'show', source: { ja: '表 T-024a の `OP-9`' } })
  })

  it('RS-69 says what its words say, and the long-vowel slip is gone', () => {
    const row = reasonRow('RS-69')
    expect(row.scene.ja).toContain('マイルストーンは期間を持たないので、親タスクにはできない')
    expect(row.scene.ja).not.toContain('開始ー終了')
  })

  // Spec: EX-3, IMPS-1033
  it('table T-033 EX-3 gives the work and cost limitations before export', () => {
    const ex3 = specTable('T-033').rows.find((one) => one.id === 'EX-3')
    expect(ex3, 'table T-033 has EX-3').toBeDefined()
    expect((ex3?.cells ?? []).join(' ')).toContain('`GRS` は、作業時間と費用の制限を実行前の一覧だけで知らせること（`IMPS-1033`）。')
    expect((ex3?.cells ?? []).join(' ')).not.toContain(RETIRED_WORK_REASON)
    expect(REQUIREMENTS).toContain('作成者が `IC-2` の選択面で `MSPDI XML`（`IO-1`）を選んだとき、`GRS` は、ファイルを書く前に制限事項の画面（`MSPDI Export Limitations Dialog`、`U-73`）を示すこと。')
  })

  it('a refusal of the import check rides as the manuscript says: T-220, NT-1, show, IV-17 on RS-21', () => {
    expect(ROSTER.invariantRefusals.table).toBe('T-220')
    expect(ROSTER.invariantRefusals.manner).toBe('NT-1')
    expect(ROSTER.invariantRefusals.display).toBe('show')
    expect(ROSTER.invariantRefusals.wordsOf).toEqual({ 'IV-17': 'RS-21' })
  })
})

describe('the printed tables carry the display column', () => {
  it('table T-233 prints its display and its riding for every row, in the manuscript order', () => {
    const table = specTable('T-233')
    expect(table.headings).toEqual(['行 ID', '場面', '作法', '表示の仕方', 'まとめ方', '正'])
    expect(table.rows.map((row) => row.id)).toEqual(ROSTER.reasons.map((one) => one.id))
    for (const one of ROSTER.reasons) {
      const row = table.rows.find((printed) => printed.id === one.id)
      expect(row?.by['表示の仕方'], `${one.id} prints its display`).toBe(PRINTED_DISPLAY[one.display])
      const riding = one.wordsOf === undefined ? '—' : `語は \`${one.wordsOf}\``
      expect(row?.by['まとめ方'], `${one.id} prints whose words it takes`).toBe(riding)
    }
  })

  it('table T-234 prints whether each question is asked', () => {
    const table = specTable('T-234')
    expect(table.headings).toContain('問うか')
    for (const one of ROSTER.questions) {
      const row = table.rows.find((printed) => printed.id === one.id)
      expect(row?.by['問うか'], `${one.id} prints whether it asks`).toBe(PRINTED_ASKING[one.display])
    }
  })
})

describe('the generated rosters src reads are the manuscript (PI-39)', () => {
  it('NOTIFICATION_DISPLAY_OF_REASON gives every reason its column, and every T-220 row the refusal display', () => {
    const wanted: Record<string, ReasonDisplay> = {}
    for (const one of ROSTER.reasons) wanted[one.id] = one.display
    for (const row of invariantRows()) wanted[row] = ROSTER.invariantRefusals.display
    expect({ ...NOTIFICATION_DISPLAY_OF_REASON }).toEqual(wanted)
  })

  // Spec: T-234, QN-5, QN-22, QN-23, QN-30
  it('notification-reasons.json gives every T-234 row its column: ask 20, askOnlyWithUnsavedEdits 1 (QN-5)', () => {
    const wanted: Record<string, QuestionDisplay> = {}
    for (const one of ROSTER.questions) wanted[one.id] = one.display
    expect(ROSTER.questions).toHaveLength(21)
    expect(ROSTER.questions.filter((one) => one.display === 'ask')).toHaveLength(20)
    expect(wanted['QN-5']).toBe('askOnlyWithUnsavedEdits')
    expect(wanted['QN-22']).toBe('ask')
    expect(wanted['QN-23']).toBe('ask')
    expect(wanted['QN-30']).toBe('ask')
  })

  // Spec: T-290, QN-5, QN-22, QN-23, QN-30
  it('REGION_TABLE asks every T-234 row a file-flow event carries by its column: ask 15, askOnlyWithUnsavedEdits 1 (QN-5)', () => {
    const shown = displaysByTable()
    const wanted: Record<string, readonly string[]> = {}
    for (const one of ROSTER.questions) if (one.id in shown) wanted[one.id] = [one.display]
    expect(shown).toEqual(wanted)
    expect(Object.keys(shown)).toHaveLength(16)
    expect(shown['QN-5']).toEqual(['askOnlyWithUnsavedEdits'])
    expect(shown['QN-22']).toEqual(['ask'])
    expect(shown['QN-23']).toEqual(['ask'])
    expect(shown['QN-30']).toEqual(['ask'])
  })

  // Why: the applied PI-39 lists NOTIFICATION_DISPLAY_OF_REASON only; the display of a question is decided inside the use case (REGION_TABLE of file-flow-values.ts), not by the shell.
  it('PI-39 publishes NOTIFICATION_DISPLAY_OF_REASON', () => {
    const pi39 = PUBLISHED.split('\n').find((line) => line.startsWith('| PI-39 |')) ?? ''
    expect(pi39).toContain('`NOTIFICATION_DISPLAY_OF_REASON`')
  })
})

describe(`the dictionary follows the riding -- ${FR_076_A_RIDING_ROW_HAS_NONE}`, () => {
  // Why: CR-870 added RS-96 with words of its own: 78 -> 79. CR-849 added RS-97 and RS-98: -> 81. CR-882 added RS-99 and RS-100: -> 83.
  // Why: CR-905 wave 3 added RS-102 and RS-103: -> 85. CR-915 added RS-104 and RS-105: -> 87, and RS-108: -> 88. CR-916 added RS-106 and RS-107: -> 90. CR-920 added RS-109 and RS-110: -> 92. CR-923 added RS-114: -> 93.
  // Why: CR-920 added RS-112 and RS-113 (BGQA111, BGQA112): -> 95.
  // Why: CR-924 added RS-115 with words of its own: -> 96.
  // Why: CR-943 added RS-116 with words of its own: -> 97.
  // Why: CR-947 added RS-117 with words of its own: -> 98.
  // Why: CR-951 added RS-130, RS-131 and RS-132 with words of their own; with CR-949's rows -> 103. BGQA143 added RS-140 .. RS-142: -> 106.
    // Why: CR-951 (BGQA146, BGQA147) added RS-143 with words of its own: -> 107.
    // Why: CR-958 added RS-144 and RS-145 with words of their own: -> 109.
    // Why: CR-980 added RS-123 with words of its own: -> 110.
    // Why: CR-984 (BGQA170 Q1) added RS-146 with words of its own: -> 111.
    // Why: CR-994 (BGQA171 Q6) added RS-147 with words of its own: -> 112.
    // Why: CR-1003 (BGQA185) added RS-149 with words of its own: -> 112, after CR-998 removed one.
    // Why: CR-1003 (BGQA190) added RS-150 with words of its own: -> 113.
  it('a riding row has no entry in reasons, and every other row of T-233 has one (113)', () => {
    const entries = WORDS.reasons.map((one) => one.specTableRowId)
    for (const rider of Object.keys(RIDING)) expect(entries, `${rider} rides and has no words of its own`).not.toContain(rider)
    const owners = ROSTER.reasons.filter((one) => one.wordsOf === undefined).map((one) => one.id)
    expect([...entries].sort()).toEqual([...owners].sort())
    expect(entries).toHaveLength(113)
  })

  it('a hidden row keeps its words (JDG-1759)', () => {
    const entries = WORDS.reasons.map((one) => one.specTableRowId)
    for (const id of HIDDEN) expect(entries, `${id} keeps its words`).toContain(id)
  })

  // Why: CR-1003 (BGQA185) added IV-26 to IV-29: 22 -> 26.
  it('invariants holds 26 rows with words in both languages, and IV-17 rides on RS-21', () => {
    const entries = WORDS.invariants.map((one) => one.specTableRowId)
    expect(entries).not.toContain('IV-17')
    expect(entries).toHaveLength(26)
    for (const one of WORDS.invariants) {
      expect(one.text.ja, `${one.specTableRowId} text ja`).not.toBe('')
      expect(one.text.en, `${one.specTableRowId} text en`).not.toBe('')
      expect(one.nextStep?.ja ?? '', `${one.specTableRowId} nextStep ja`).not.toBe('')
      expect(one.nextStep?.en ?? '', `${one.specTableRowId} nextStep en`).not.toBe('')
    }
  })
})
