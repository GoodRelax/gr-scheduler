// File: cr-649-exception-times-duration-and-the-open-chooser-words.test: CR-649: CM-39 stamps exception-day times, DV-8 counts the finish day, the Open As Dialog takes its new words.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromMspdi, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import type { Exception } from '../../src/entity/document-model/schedule/schedule'
import { editDocument, type SettingsLimits } from '../../src/use-case/edit-document/edit-document'
import { specTable } from '../contract/spec-table'
import {
  DAY_END,
  DAY_START,
  ERD_DETAIL,
  REQUIREMENTS,
  S_482,
  S_483,
  april,
  asDocument,
  documentObject,
  elementTexts,
  mspdiTask,
  mspdiText,
  taskElementOf,
  taskOf,
  taskRow,
  timeOf,
} from './cr-646-stage'

const LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }
const A_MOMENT = '2026-10-04T09:00:00'

// Spec: FR-057, CM-39
const FR_057_STAMPS =
  '`CM-39`（`_assets/tbl-document-commands.md` の 表 T-108）を受けて文書へ書くとき、`GRS` は、例外日の `fromDate` ／ `toDate` のうち、足した行と日の動いた列だけを `WT-6` ／ `WT-7` の時刻で書くこと。'
// Spec: IMPS-910
// Why: CR-931 matches a command row to a held row by its days, not its place, so a deleted row moves no other row's time.
const FR_057_KEEPS =
  '`GRS` は、引き合わせた元の行と日で比べて同じ列では、元の行の字面を保つこと（`WT-10`）。'
const FR_057_MATCHES =
  '`CM-39` を受けて文書へ書くとき、`GRS` は、命令の例外日を、元の行（`_assets/fig-erd-detail.md` の `AT-71` の並び）と 4 回で引き合わせること'
const FR_057_TEXT_FIRST = '1 回目の条件は、命令の `fromDate` と元の行の `fromDate`、命令の `toDate` と元の行の `toDate` の両方で字が同じことである。'
const FR_057_MOVED = '`GRS` は、引き合わせた元の行と日で比べて違う列を、日の動いた列として扱うこと。'
const FR_057_ADDED = '`GRS` は、引き合わせる元の行が無い命令の例外日を、足した行として扱うこと。'
const FR_057_UNREADABLE = '2 つの字の片方でも日として読めないとき、`GRS` は、2 つの字が同じときだけ日で比べて同じと見ること。'
const CM_39_POINTS = '例外日の `fromDate` ／ `toDate` の時刻は、本命令を受けて文書へ書く側が揃える'
// Spec: DV-8, EX-9
const DV_8_COUNTS =
  'GRS は `EX-12` に従って `ActualDuration` と `RemainingDuration` の和を書く（`FR-054`）。'
const DV_8_MILESTONES = '未着手のマイルストーンでは和が 0 分になる。完了したマイルストーンでは、同じ日の実績開始から実績終了までの稼働時間が和になる（`IMPS-409`）。着手して終わっていないマイルストーンでは、出力する `Finish` までの残りが和に入る。GRS は `EX-9` の書式を使う。'
// Spec: EX-12, EX-32, EX-33
const EX_12_REBUILDS = '`GRS` は、`Duration` に `EX-32` と `EX-33` の稼働時間の和を書くこと。作成者がカレンダーだけを編集したときも、`GRS` は、変更後の稼働時間を使うこと。'
// Spec: EX-11
const EX_11_TASKS = '`GRS` は、`ScheduleData.sourceFormat` が `grs` の文書の全タスク、追加したタスク（貼り付けを含む）、日付を編集したタスク、表 T-764 の `Start` か `Finish` がインポート元の日時と異なるタスクに開始の制約を書くこと。'

// Why: April 2026 starts on a Wednesday, so the 6th is a Monday; the template calendar works Monday to Friday
// and holds no exception in April 2026, and the template leaves minutesPerDay empty (S-128 answers).
const MONDAY = 6
const WEDNESDAY = 8
const THURSDAY = 9
const FRIDAY = 10
const NEXT_MONDAY = 13

/** @purity pure */
function cellsOf(table: string, id: string): string {
  const row = specTable(table).rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`premise: table ${table} has no row ${id}`)
  return row.cells.join(' | ').replace(/<br\s*\/?>/gi, '')
}

/** @purity pure */
function exceptionRow(part: Partial<Exception> & { ordinal: number }): Exception {
  const { ordinal, ...rest } = part
  return {
    name: `x${ordinal}`,
    fromDate: april(20),
    toDate: april(20),
    dayWorking: false,
    type: 9,
    ...rest,
  }
}

// Why: an imported row whose times are none of WT-6 / WT-7, so a kept spelling and a stamped one differ.
const IMPORTED_TASK_GROUP = exceptionRow({
  ordinal: 0,
  name: 'imported',
  fromDate: '2026-05-04T08:00:00',
  toDate: '2026-05-05T17:00:00',
})

/** @purity pure */
function documentHolding(exceptions: readonly Exception[]): Document {
  const object = documentObject()
  object['scheduleData']['calendars'][0]['exceptions'] = exceptions
  return object as unknown as Document
}

/** @purity pure */
function exceptionsAfter(document: Document, exceptions: readonly Exception[]): readonly Exception[] {
  const result = editDocument(document, { type: 'replaceCalendarRules', exceptions }, LIMITS, 'Task group')
  if (!result.ok) throw new Error(`premise: CM-39 was refused: ${JSON.stringify(result.refusals)}`)
  const calendar = result.document.scheduleData.calendars?.[0]
  if (calendar === undefined) throw new Error('premise: the document lost its calendar')
  return calendar.exceptions ?? []
}

/** @purity pure */
function writtenDuration(task: Record<string, unknown>, project: Record<string, unknown> = {}): string[] {
  const document = asDocument({ tasks: [task], project })
  return elementTexts(taskElementOf(mspdiFromDocument(document, A_MOMENT).text, 1), 'Duration')
}

describe('CR-649 the manuscript as these cases read it', () => {
  it('FR-057 / CM-39 (T-108): the writer stamps added rows and moved columns, and keeps a same-day column', () => {
    expect(REQUIREMENTS).toContain(FR_057_STAMPS)
    expect(REQUIREMENTS).toContain(FR_057_KEEPS)
    expect(REQUIREMENTS).toContain(FR_057_MATCHES)
    expect(REQUIREMENTS).toContain(FR_057_TEXT_FIRST)
    expect(REQUIREMENTS).toContain(FR_057_MOVED)
    expect(REQUIREMENTS).toContain(FR_057_ADDED)
    expect(REQUIREMENTS).toContain(FR_057_UNREADABLE)
    expect(cellsOf('T-108', 'CM-39')).toContain(CM_39_POINTS)
  })

  // Spec: DV-8, EX-9, EX-32, EX-33, T-764
  it('DV-8 (T-059): Duration combines actual and remaining work, with zero for an unstarted milestone', () => {
    expect(REQUIREMENTS).toContain('`GRS` は、各タスクと `TaskUID` がタスクの `UID` に一致する割り当てに、表 T-764 の各要素の規則を適用すること。')
    expect(ERD_DETAIL).toContain(DV_8_COUNTS)
    expect(ERD_DETAIL).toContain(DV_8_MILESTONES)
    expect(cellsOf('T-764', 'EX-32')).toContain('`GRS` は、着手前のタスクに 0 分を書くこと。')
    expect(cellsOf('T-764', 'EX-33')).toContain('`GRS` は、着手前のタスクに、出力する `Start` から `Finish` までのプロジェクトカレンダーの稼働時間を書くこと（マイルストーンは 0 分 —— `IMPS-461`）。')
    expect(cellsOf('T-033', 'EX-9')).toContain('`GRS` が期間や作業時間を計算したとき、`GRS` は、時・分・秒をすべて含む `PTnHnMnS` の形で時間の量を書くこと（`EX-12` の `ManualDuration` を除く）。')
  })

  // Spec: EX-11, EX-12, DV-8
  it('EX-12 (T-033): an edited task and a GRS-made task both write Duration by DV-8', () => {
    const cells = cellsOf('T-033', 'EX-12')
    expect(cells).toContain(EX_12_REBUILDS)
    expect(cellsOf('T-033', 'EX-11')).toContain(EX_11_TASKS)
    expect(cells).toContain('`EX-11` の対象のタスクが `ManualStart`・`ManualFinish`・`ManualDuration` のうち 1 つ以上を持つとき、`GRS` は、元からある各要素に、出力する `Start`・`Finish`・`Duration` に対応する値を元の書式で書くこと。')
  })

  it('WT-6 / WT-7 (T-350): the whole-day range runs from 00:00:00 to 23:59:00', () => {
    expect(cellsOf('T-350', 'WT-6')).toContain(`\`${DAY_START}\``)
    expect(cellsOf('T-350', 'WT-7')).toContain(`\`${DAY_END}\``)
    expect(REQUIREMENTS).toContain('**表 T-350 — `GRS` が書く日時の時刻**')
  })
})

describe('CM-39 / WT-6 / WT-7: the calendar edit stamps the times of the exception days it writes', () => {
  it('CM-39 + WT-6 / WT-7: an added row gets 00:00:00 on fromDate and 23:59:00 on toDate', () => {
    const added = exceptionRow({ ordinal: 1, fromDate: april(20, '09:30:00'), toDate: april(21) })
    // Spec: IMPS-2116
    const [written] = exceptionsAfter(documentHolding([IMPORTED_TASK_GROUP]), [IMPORTED_TASK_GROUP, added])
    expect(written?.fromDate).toBe(april(20, DAY_START))
    expect(written?.toDate).toBe(april(21, DAY_END))
  })

  it('CM-39 + WT-6 / WT-7: a row carried by a date only (no time) is written with both times', () => {
    const added = exceptionRow({ ordinal: 1, fromDate: '2026-04-20', toDate: '2026-04-22' })
    const [written] = exceptionsAfter(documentHolding([]), [IMPORTED_TASK_GROUP, added])
    expect([written?.fromDate, written?.toDate]).toEqual([april(20, DAY_START), april(22, DAY_END)])
  })

  it('CM-39 + WT-7: a moved toDate is re-stamped at 23:59:00', () => {
    const moved = { ...IMPORTED_TASK_GROUP, toDate: '2026-05-07T00:00:00' }
    const [written] = exceptionsAfter(documentHolding([IMPORTED_TASK_GROUP]), [moved])
    expect(written?.toDate).toBe(`2026-05-07T${DAY_END}`)
  })

  it('CM-39 + WT-10: the fromDate of that row did not move by day, so it keeps its imported T08:00:00', () => {
    const moved = { ...IMPORTED_TASK_GROUP, fromDate: '2026-05-04T00:00:00', toDate: '2026-05-07T00:00:00' }
    const [written] = exceptionsAfter(documentHolding([IMPORTED_TASK_GROUP]), [moved])
    expect(written?.fromDate).toBe(IMPORTED_TASK_GROUP.fromDate)
  })

  it('CM-39 + WT-10: a row unchanged by day keeps both imported spellings while another row is added', () => {
    const added = exceptionRow({ ordinal: 1 })
    const [, kept] = exceptionsAfter(documentHolding([IMPORTED_TASK_GROUP]), [IMPORTED_TASK_GROUP, added])
    expect([timeOf(kept?.fromDate), timeOf(kept?.toDate)]).toEqual(['08:00:00', '17:00:00'])
  })

  it('CM-39 + WT-6: a row at a new array place is an added row even when an old row held the same day', () => {
    const sameDay = { ...IMPORTED_TASK_GROUP }
    const [kept, written] = exceptionsAfter(documentHolding([IMPORTED_TASK_GROUP]), [IMPORTED_TASK_GROUP, sameDay])
    expect(kept?.fromDate, 'premise: the held row stays as imported').toBe(IMPORTED_TASK_GROUP.fromDate)
    expect(timeOf(written?.fromDate)).toBe(DAY_START)
  })

  it('control -- CM-39: a list equal by day to the held one changes nothing (the same document comes back)', () => {
    const document = documentHolding([IMPORTED_TASK_GROUP])
    const sameDays = { ...IMPORTED_TASK_GROUP, fromDate: '2026-05-04T00:00:00', toDate: '2026-05-05T23:59:00' }
    const result = editDocument(document, { type: 'replaceCalendarRules', exceptions: [sameDays] }, LIMITS, 'Task group')
    if (!result.ok) throw new Error('premise: CM-39 was refused')
    expect(result.document).toBe(document)
  })
})

describe('DV-8 / EX-12: Task/Duration counts the finish day', () => {
  it('DV-8: a task on one day, 08:00:00 to 17:00:00, writes PT8H0M0S (one working day of S-128 minutes)', () => {
    const task = taskRow(1, { start: april(MONDAY, S_482), finish: april(MONDAY, S_483) })
    expect(writtenDuration(task)).toEqual(['PT8H0M0S'])
  })

  it('DV-8: Monday to Friday writes PT40H0M0S', () => {
    const task = taskRow(1, { start: april(MONDAY, S_482), finish: april(FRIDAY, S_483) })
    expect(writtenDuration(task)).toEqual(['PT40H0M0S'])
  })

  it("DV-8: the partner's own example -- Wednesday to Thursday writes PT16H0M0S", () => {
    const task = taskRow(1, { start: april(WEDNESDAY, S_482), finish: april(THURSDAY, S_483) })
    expect(writtenDuration(task)).toEqual(['PT16H0M0S'])
  })

  it('DV-8: Friday to Monday counts two working days; the weekend between is not worked', () => {
    const task = taskRow(1, { start: april(FRIDAY, S_482), finish: april(NEXT_MONDAY, S_483) })
    expect(writtenDuration(task)).toEqual(['PT16H0M0S'])
  })

  it('DV-8: a milestone writes PT0H0M0S', () => {
    const task = taskRow(1, { start: april(MONDAY, S_482), finish: april(MONDAY, S_482), milestone: true })
    expect(writtenDuration(task)).toEqual(['PT0H0M0S'])
  })

  // Why: CR-710 made DV-8 the working time of the calendar's spans, so minutesPerDay no longer scales it.
  it('DV-8: Project.minutesPerDay does not scale the count -- 420 minutes a day still writes PT16H0M0S', () => {
    const task = taskRow(1, { start: april(WEDNESDAY, S_482), finish: april(THURSDAY, S_483) })
    expect(writtenDuration(task, { minutesPerDay: 420 })).toEqual(['PT16H0M0S'])
  })

  it('EX-12 + DV-8: a date-edited imported task carries Duration and ManualDuration counted with the finish day', () => {
    const read = documentFromMspdi(
      mspdiText({
        tasks: mspdiTask(
          1,
          '2026-04-06T08:00:00',
          '2026-04-10T17:00:00',
          '<Manual>1</Manual><ManualStart>2026-04-06T08:00:00</ManualStart><ManualFinish>2026-04-10T17:00:00</ManualFinish><ManualDuration>PT40H0M0S</ManualDuration>',
        ),
      }),
      asDocument(),
    )
    if (!read.ok) throw new Error('premise: the MSPDI was refused')
    // Why: Tuesday the 7th to Tuesday the 14th holds six working days; the half-open count would say five.
    const result = editDocument(
      read.document,
      { type: 'editTask', taskUid: 1, set: { start: april(7, S_482), finish: april(14, S_483) } },
      LIMITS,
      'Task group',
    )
    if (!result.ok) throw new Error('premise: the date edit was refused')
    const carry = taskOf(result.document, 1).grs.passthrough ?? {}
    expect([carry['Duration'], carry['ManualDuration']]).toEqual(['PT48H0M0S', 'PT48H0M0S'])
  })
})

describe('JDG-1164 / JDG-1223: the Open As Dialog (U-56) heading and the three descriptions (IC-71 to IC-73)', () => {
  const MANUSCRIPT = JSON.parse(
    readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8'),
  ) as Record<string, any>
  const SHIPPED = JSON.parse(
    readRepoFile(join(process.cwd(), 'src', 'adapter', 'screen-renderer', 'display-words.json'), 'utf8'),
  ) as Record<string, any>

  /** @purity pure */
  function headingOf(words: Record<string, any>): unknown {
    const surface = (words['surfaces'] as Record<string, any>[]).find((one) => one['name'] === 'Open As Dialog')
    return surface?.['heading']
  }

  /** @purity pure */
  function hintOf(words: Record<string, any>, specTableRowId: string): unknown {
    const entry = Object.values(words)
      .filter((one): one is Record<string, any>[] => Array.isArray(one))
      .flat()
      .find((one) => one?.['specTableRowId'] === specTableRowId && one?.['hint'] !== undefined)
    return entry?.['hint']
  }

  it('U-56: the heading is ja 「開き方を選ぶ」 / en "Open As"', () => {
    expect(headingOf(MANUSCRIPT)).toEqual({ ja: '開き方を選ぶ', en: 'Open As' })
  })

  it('IC-71 / IC-72 / IC-73: the descriptions are the three sentences of JDG-1164', () => {
    expect([hintOf(MANUSCRIPT, 'IC-71'), hintOf(MANUSCRIPT, 'IC-72'), hintOf(MANUSCRIPT, 'IC-73')].map((one) => (one as { ja: string }).ja)).toEqual([
      '開くファイルで現在の文書を置き換える',
      '開くファイルの内容を現在の文書に追加する',
      '開くファイルの内容を前回予定として重ねる',
    ])
  })

  it('FR-038: the shipped dictionary carries the same heading and descriptions as the manuscript', () => {
    expect(headingOf(SHIPPED)).toEqual(headingOf(MANUSCRIPT))
    for (const specTableRowId of ['IC-71', 'IC-72', 'IC-73']) expect(hintOf(SHIPPED, specTableRowId)).toEqual(hintOf(MANUSCRIPT, specTableRowId))
  })
})
