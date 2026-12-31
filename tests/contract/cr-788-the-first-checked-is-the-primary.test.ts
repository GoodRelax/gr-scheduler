// File: cr-788-the-first-checked-is-the-primary.test: CR-788 (spec-only): AS-13 -- the first seated assignment is the primary; the order is kept by every write and by MSPDI.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/json-codec'

import { documentFromMspdi, mspdiFromDocument } from '../../src/adapter/document-codec/mspdi-codec'
import { ASSIGNEE_LIST_SEPARATOR, type FieldCommit } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { MORE_ASSIGNEES_MARK, labeledAssigneeUidOf } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { editDocument, type DocumentCommand } from '../../src/use-case/edit-document/edit-document'
import type { SettingsLimits } from '../../src/use-case/edit-document/edit-document-settings'
import { commandsOf, documentOf, fieldOf, panelOf, personOf, REQUIREMENTS, seatOf, taskItem, taskOf } from './cr-606-stage'
import { bare, specTable } from './spec-table'

// Spec: AS-13
const AS_13_PRIMARY =
  '`GRS` は、タスクの割当（`Assignment`）を文書の割当の並びの順に読み、先頭の割当の担当を主担当とすること。'
const AS_13_NO_COLUMN = '`GRS` は、割当の並びを主担当の印とすること（主担当のための列を持たない）。'
const AS_13_ORDER_KEPT =
  '割当を就けるとき、`GRS` は、割当を並びの末尾に足すこと。割当を解くとき、`GRS` は、割当を並びから除くだけとすること（残る割当の順は変わらない）。'
const AS_13_REPLACE_PRIMARY = '主担当を替えるときは、`IC-126` で全員のチェックを外し、新しい主担当から付け直す（利用者の判断）。'
const AS_13_MSPDI = '`GRS` は、MSPDI へ割当を並びの順に書くこと。MSPDI を読むとき、`GRS` は、書いてある順を割当の並びとすること。'
const AS_13_LABEL = '`GRS` は、担当ラベル（`FR-059`）に、並びで先頭の、ラベルに出せる担当の名を出すこと。'
// Spec: AS-12, AS-3, AS-1, AS-5
const AS_12_AT_THE_TAIL = '⭐ 就けた割当は、タスクの割当の並びの末尾に入る（`AS-13`） —— 先に就いていた人の順も主担当も変わらない'
const AS_3_ONLY_THAT_ONE = 'チェックを外したとき、`GRS` は、チェックを外した担当の割当のほかの割当を解かないこと。'
const AS_1_FILTER = '担当ラベルをダブルクリックしたとき、`GRS` は、担当の欄の一覧を開くこと。担当ラベルをダブルクリックしたとき、`GRS` は、一覧の上の絞り込みの欄に焦点を置くこと。'
const AS_5_ENTER =
  '打った字と等しい名の担当（等しい名が 2 つ以上なら `AS-8`）が就いていない間、絞り込みの欄で `Enter` を押したとき、`GRS` は、等しい名の担当を就けること。打った字と等しい名の担当がいない間、絞り込みの欄で `Enter` を押したとき、`GRS` は、何も書かないこと。'
const AS_5_TYPING_KEEPS_CHECKS = '`GRS` は、絞り込みの欄に打った字でチェックを変えないこと。'
const AS_5_ALL_AND_NONE =
  '`IC-125` を押したとき、`GRS` は、一覧にいま出ている担当のうち就いていない人を、一覧の順に就けること。`IC-126` を押したとき、`GRS` は、一覧にいま出ている担当のうち就いている人を解くこと。`IC-125` か `IC-126` を押したとき、`GRS` は、1 回の書き込みとすること'
const AS_5_UNLISTED_KEPT = '`IC-125` か `IC-126` を押したとき、`GRS` は、一覧に出ていない担当のチェックを変えないこと'
const AS_5_HEIGHT = '`GRS` は、担当の一覧の高さを、タイムゾーンの一覧（`FR-156`）と等しく、2 行の選択肢 `_assets/tbl-settings.md` の 表 T-206 の `S-607` 個ぶんとすること。`GRS` は、一覧の高さに入らない担当を、一覧の中で縦に送ること。'
const AS_5_STAYS_OPEN = '`GRS` は、書いた後も担当の一覧を開いたままとすること。`GRS` は、書いた後も絞り込みの欄に打った字を残すこと。'
const AS_5_FILTER_TAKES_ITS_KEYS =
  '絞り込みの欄に焦点がある間、`GRS` は、打ったキーを文字入力の欄である絞り込みの欄に取らせること（単独のキーの割当（表 T-036）も `Backspace` の削除（`SK-3`）も働かない）。'
// Spec: T-225, FR-059, TL-7
const T_225_ONE_CALL =
  '`GRS` は、`AS-5` の `IC-125` と `IC-126` が書く、一覧に出ている人の数だけの `CM-44` か `CM-45` を、1 回の呼び出しで走らせること。'
const FR_059_MARK =
  '複数が割り当てられているとき、`GRS` は、担当ラベルに、主担当の名に、半角コンマ・半角空白・三点リーダーの印「, …」を続けて示すこと（利用者の判断）'
// Spec: IMPS-917
const FR_059_NO_COUNT = '`GRS` は、担当ラベルに残りの人数を出さないこと。'
const TL_7_ORDER = '割当の並びの順（主担当が先頭、`FR-008` の 表 T-225 の `AS-13`）に、`,` と半角空白 1 つで繋いだものとする'

// Spec: IN-5a, IN-6
const IN_5A_SHIFTED =
  '`GRS` は、`Shift` だけを添えて打つ 1 字（大文字、`+`・`_` など）も単文字キーに数えること —— 鍵盤によって `+` は `Shift` を要し、数えないと `SK-16`・`SK-16b` に取られて欄に届かない。'
const IN_6_KEYED_DATE =
  '日付・日時の欄に鍵盤で打っている間、`GRS` は、打っている途中の値を書かないこと —— 宿主の日付の欄は年を 1 字打つたびに値が変わり（`2` は 0002 年）、途中の値が範囲の外の知らせを出し、文書に書かれる。日付・日時の欄で `Enter` が押されたとき、欄の外が押されたとき、または焦点が欄を離れたとき、`GRS` は、その欄の値を確定すること。'
const IN_6_CALENDAR = '人が宿主のカレンダーで日付を選んだとき、`GRS` は、選んだ日付をそのときに確定すること —— 選んだ値は途中の値ではない。'

describe('DFC-3102 / DFC-3103 -- the key clauses tests/unit/dfc-3102-dfc-3103 presses', () => {
  it.each([
    ['IN-5a (MUST) -- a Shift-only character is a single key', IN_5A_SHIFTED],
    ['IN-6 (MUST) -- a keyed date settles on Enter, a press outside or the focus leaving', IN_6_KEYED_DATE],
    ['IN-6 -- a calendar pick settles at once', IN_6_CALENDAR],
  ])('01-04 still says it, word for word: %s', (_name, clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

describe('CR-788 -- the manuscript these cases are driven by', () => {
  it.each([
    ['AS-13 (MUST) -- the primary is the first assignment', AS_13_PRIMARY],
    ['AS-13 -- no column for the primary', AS_13_NO_COLUMN],
    ['AS-13 (MUST NOT) -- the order is never rearranged', AS_13_ORDER_KEPT],
    ['AS-13 -- replacing the primary', AS_13_REPLACE_PRIMARY],
    ['AS-13 (MUST) -- MSPDI keeps the order', AS_13_MSPDI],
    ['AS-13 -- the label names the first labelable person', AS_13_LABEL],
    ['AS-12 -- a new seat goes to the tail', AS_12_AT_THE_TAIL],
    ['AS-3 (MUST NOT) -- only the unchecked person is released', AS_3_ONLY_THAT_ONE],
    ['AS-1 (MUST) -- the list opens with the focus in its filter', AS_1_FILTER],
    ['AS-5 (MUST) -- Enter in the filter', AS_5_ENTER],
    ['AS-5 (MUST NOT) -- typing never changes a check', AS_5_TYPING_KEEPS_CHECKS],
    ['AS-5 (MUST) -- IC-125 / IC-126 are one write each', AS_5_ALL_AND_NONE],
    ['AS-5 -- unlisted people keep their checks', AS_5_UNLISTED_KEPT],
    ['AS-5 -- the list height is S-607 choices', AS_5_HEIGHT],
    ['AS-5 -- the list stays open after a write', AS_5_STAYS_OPEN],
    ['AS-5 (MUST) -- the filter takes its own keys (DFC-3100)', AS_5_FILTER_TAKES_ITS_KEYS],
    ['T-225 (MUST) -- IC-125 / IC-126 run in one call', T_225_ONE_CALL],
    ['FR-059 -- the primary and the mark', FR_059_MARK],
    ['FR-059 -- no count of the others', FR_059_NO_COUNT],
    ['TL-7 -- the assignment order', TL_7_ORDER],
  ])('01-04 still says it, word for word: %s', (_name, clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })

  it('T-225 holds AS-13 as its last row', () => {
    expect(specTable('T-225').rows.map((one) => one.id).at(-1)).toBe('AS-13')
  })

  it('T-206 S-607 states a whole count of choices', () => {
    const cell = bare(specTable('T-206').rows.find((one) => one.id === 'S-607')?.by['既定'] ?? '')
    expect(Number.isInteger(Number(/\d+/.exec(cell)?.[0]))).toBe(true)
  })
})

// Spec: T-109, IC-123, IC-124, IC-125, IC-126
describe('T-109 -- IC-123..IC-126 stand on the Properties Panel too, in the assignee list', () => {
  const rowOf = (id: string) => {
    const found = specTable('T-109').rows.find((one) => one.id === id)
    if (found === undefined) throw new Error(`table T-109 has no row ${id}`)
    return found
  }

  it.each(['IC-123', 'IC-124', 'IC-125', 'IC-126'])('%s names Properties Panel among its surfaces and points at FR-008', (id) => {
    expect(rowOf(id).by['面'] ?? '').toContain('Properties Panel')
    expect(rowOf(id).by['正'] ?? '').toContain('FR-008')
  })

  it.each([
    ['IC-123', '担当の欄の一覧を名の昇順に並べる'],
    ['IC-124', '担当の欄の一覧を名の降順に並べる'],
    ['IC-125', '担当の欄の一覧に出ている、就いていない担当をすべて就ける'],
    ['IC-126', '担当の欄の一覧に出ている、就いている担当をすべて外す'],
  ])('%s says what it does in the assignee list', (id, words) => {
    expect(rowOf(id).cells.join(' ')).toContain(words)
  })
})

const LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }
const ASSIGNEE_ROW = 'PR-16'
const ALPHA = { uid: 1, name: 'Alpha' }
const BRAVO = { uid: 2, name: 'Bravo' }
const CHARLIE = { uid: 3, name: 'Charlie' }
const DELTA = { uid: 4, name: 'Delta' }
const ROSTER = [ALPHA, BRAVO, CHARLIE, DELTA]
const TASK = 20

const startOf = (): Document =>
  documentOf({
    tasks: [taskOf(TASK)],
    resources: ROSTER.map((one) => personOf(one.uid, one.name)),
    assignments: [seatOf(30, TASK, BRAVO.uid)],
  })

/** @purity pure */
function applied(document: Document, commands: readonly DocumentCommand[]): Document {
  let at = document
  for (const command of commands) {
    const result = editDocument(at, command, LIMITS, 'row')
    if (!result.ok) throw new Error(`refused: ${JSON.stringify(result.refusals)}`)
    at = result.document
  }
  return at
}

const commit = (resourceUid: number | null, text: string, pick?: FieldCommit['pick']): FieldCommit => ({
  row: ASSIGNEE_ROW,
  key: { holder: 'assignment', taskUid: TASK, resourceUid, column: 'resourceUid' },
  text,
  ...(pick === undefined ? {} : { pick }),
})

const checked = (document: Document, uid: number): Document => applied(document, commandsOf(document, commit(null, String(uid), 'candidate')))
const unchecked = (document: Document, uid: number): Document => applied(document, commandsOf(document, commit(uid, '-')))
const listed = (...people: readonly { readonly uid: number }[]): string => people.map((one) => String(one.uid)).join(ASSIGNEE_LIST_SEPARATOR)

const orderOf = (document: Document): readonly number[] =>
  (document.scheduleData.assignments ?? []).filter((one) => one.taskUid === TASK).map((one) => one.resourceUid as number)

const fieldWordOf = (document: Document): string => fieldOf(panelOf(document, taskItem(TASK)), ASSIGNEE_ROW).controls[0]?.assignee?.fieldWord ?? ''

describe(`AS-13 -- ${AS_13_ORDER_KEPT}`, () => {
  it('AS-12 / AS-13: checking adds at the tail; the primary stays the first', () => {
    const once = checked(startOf(), CHARLIE.uid)
    expect(orderOf(once)).toEqual([BRAVO.uid, CHARLIE.uid])
    const twice = checked(once, ALPHA.uid)
    expect(orderOf(twice)).toEqual([BRAVO.uid, CHARLIE.uid, ALPHA.uid])
    expect(fieldWordOf(twice)).toBe(`Bravo${MORE_ASSIGNEES_MARK}`)
    expect(labeledAssigneeUidOf(twice.scheduleData, TASK)).toBe(BRAVO.uid)
  })

  it('AS-3 / AS-13: unchecking removes that person only and keeps the rest in their order', () => {
    const three = checked(checked(startOf(), CHARLIE.uid), ALPHA.uid)
    const middleOut = unchecked(three, CHARLIE.uid)
    expect(orderOf(middleOut)).toEqual([BRAVO.uid, ALPHA.uid])
    const primaryOut = unchecked(three, BRAVO.uid)
    expect(orderOf(primaryOut)).toEqual([CHARLIE.uid, ALPHA.uid])
    expect(fieldWordOf(primaryOut)).toBe(`Charlie${MORE_ASSIGNEES_MARK}`)
  })

  it(`AS-13: ${AS_13_REPLACE_PRIMARY}`, () => {
    const three = checked(checked(startOf(), CHARLIE.uid), ALPHA.uid)
    const cleared = applied(three, commandsOf(three, commit(null, listed(ALPHA, BRAVO, CHARLIE, DELTA), 'none')))
    expect(orderOf(cleared)).toEqual([])
    expect(fieldWordOf(cleared)).toBe('')
    const fresh = checked(checked(cleared, DELTA.uid), BRAVO.uid)
    expect(orderOf(fresh)).toEqual([DELTA.uid, BRAVO.uid])
    expect(fieldWordOf(fresh)).toBe(`Delta${MORE_ASSIGNEES_MARK}`)
  })

  it('AS-5 / T-225: IC-125 seats the listed unseated people at the tail in the list order, in one bundle', () => {
    const start = startOf()
    const commands = commandsOf(start, commit(null, listed(ALPHA, BRAVO, CHARLIE), 'all'))
    expect(commands.map((one) => (one as unknown as Record<string, unknown>)['type'])).toEqual(['createAssignment', 'createAssignment'])
    expect(orderOf(applied(start, commands))).toEqual([BRAVO.uid, ALPHA.uid, CHARLIE.uid])
  })

  it('AS-5: IC-126 listing part of the seated people leaves the unlisted one seated', () => {
    const three = checked(checked(startOf(), CHARLIE.uid), ALPHA.uid)
    const after = applied(three, commandsOf(three, commit(null, listed(ALPHA, CHARLIE), 'none')))
    expect(orderOf(after)).toEqual([BRAVO.uid])
  })
})

// Spec: AS-13
// Why: the startup template read as the GRS document an MSPDI write starts from (cr-429 does the same, without its XSD).
function currentDocument(): Document {
  const parsed = JSON.parse(
    readFileSync(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
  ) as { scheduleData: Record<string, unknown> }
  parsed.scheduleData['sourceFormat'] ??= 'grs'
  const read = documentFromJson(JSON.stringify(parsed))
  if (!read.ok) throw new Error('the bundled template was refused')
  return read.document
}

describe(`AS-13 -- ${AS_13_MSPDI}`, () => {
  const LAST_SAVED = '2026-10-17T00:00:00'

  /** @purity pure */
  function withOrder(document: Document, taskUid: number, people: readonly number[]): Document {
    const others = (document.scheduleData.assignments ?? []).filter((one) => one.taskUid !== taskUid)
    const mark = document.scheduleData.highestIssuedUid ?? 0
    const seats = people.map((resourceUid, at) => ({ uid: mark + people.length - at, taskUid, resourceUid }))
    return {
      ...document,
      scheduleData: {
        ...document.scheduleData,
        highestIssuedUid: mark + people.length,
        assignments: [...others, ...seats],
      },
    } as unknown as Document
  }

  it('a task whose seats are written high uid first reads back in the same order, so the primary does not move', () => {
    const base = currentDocument()
    const people = (base.scheduleData.resources ?? []).slice(0, 3).map((one) => one.uid)
    expect(people, 'premise: the startup document holds three resources').toHaveLength(3)
    const tasks = base.scheduleData.tasks ?? []
    // Why: EX-41 writes Assignment rows only for a Task with no child, so the case takes the first leaf.
    const taskUid = tasks.find((task) => !tasks.some((child) => child.parentTaskUid === task.uid))?.uid as number
    const ordered = withOrder(base, taskUid, [people[2] as number, people[0] as number, people[1] as number])
    const text = mspdiFromDocument(ordered, LAST_SAVED).text
    const read = documentFromMspdi(text, base)
    expect(read.ok).toBe(true)
    if (!read.ok) return
    const back = (read.document.scheduleData.assignments ?? []).filter((one) => one.taskUid === taskUid).map((one) => one.resourceUid)
    expect(back).toEqual([people[2], people[0], people[1]])
  })
})
