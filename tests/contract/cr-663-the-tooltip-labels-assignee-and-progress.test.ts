// File: cr-663-the-tooltip-labels-assignee-and-progress.test: CR-663 (table T-348 TL-7 / TL-8, S-513, DT-2 / DT-3): the task tooltip's assignee and progress lines.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import type { ScreenView, ScreenViewReadings, Tooltip } from '../../src/adapter/screen-renderer/screen-renderer'
import { tooltipsFromScreenView } from '../../src/adapter/screen-renderer/tooltips'
import { themeHueDegreesOf } from '../../src/adapter/svg-renderer/svg-renderer'
import {
  SETTINGS_DEFAULTS,
  type DocumentSettings,
} from '../../src/entity/document-model/document-settings/document-settings'
import type { ScheduleData, Task } from '../../src/entity/document-model/schedule/schedule'
import {
  emptyScreenSession,
  type ScreenSession,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import { bare, specTable, unbroken } from './spec-table'
import { day, taskOf } from '../unit/cr-430-cross-section-scene'

type Language = 'ja' | 'en'

const TL_7_ONE_LINE =
  '`GRS` は、担当の語、`:`、半角空白 1 つ、名前の並び の順に、担当が何人でも 1 行で書くこと'
const TL_7_THE_WORD =
  '`GRS` は、担当の語を、遅延診断レポートの担当の欄の見出しと同じ語（`FR-038` の辞書の `delayReportColumns` の `DT-2` の語）とすること'
// Spec: AS-13
const TL_7_THE_ORDER =
  '名前の並びは、担当ラベルが対象にする担当（`FR-059` —— 作業資源で、名前が空でないもの）の名前を、割当の並びの順（主担当が先頭、`FR-008` の 表 T-225 の `AS-13`）に、`,` と半角空白 1 つで繋いだものとする'
const TL_7_CUT_AT_WHOLE_NAMES =
  '名前の並びが `_assets/tbl-settings.md` の 表 T-206 の `S-513` の字数を超えるとき、`GRS` は、先頭から名前を 1 人ずつ丸ごと残し、半角空白 1 つと `…` を続けて止めること'
const TL_7_AS_MANY_AS_FIT = '残す名前は、残した並び・半角空白・`…` を合わせて `S-513` を超えない限り多くとる。'
const TL_7_CUT_INSIDE =
  '先頭の名前 1 つでも収まらないときは、その名前を先頭から `S-513` より 1 少ない字数だけ残し、`…` を続ける。'
const TL_7_CODE_POINTS = '字数は、文字（Unicode の符号位置）1 つを 1 と数える。'
const TL_7_NONE = '対象が 1 人もいないとき、`GRS` は、担当の行を出さないこと。'
const TL_7_NO_COUNT_FORM =
  '`GRS` は、担当の行に、担当ラベルの `-`（表 T-225 の `AS-2`）も、先頭 1 名と残りの人数の形もコピーしないこと'
const TL_8_LINE =
  'タスクが `actualStart` を持つ間、`GRS` は、予実期間比の語、`:`、半角空白 1 つ、予実期間比の整数、`%`、半角空白 1 つ、`(`、状態の語、`)` の順に書くこと'
const TL_8_THE_WORD = '`GRS` は、`FR-038` の辞書の `delayReportColumns` の `DT-3` から予実期間比の語を取ること'
const TL_8_UNROUNDED =
  '`GRS` は、`FR-090` の `IMPS-921` と同じく、`FR-012` が定める `actualToPlannedDurationPercent` を再び丸めず、0% も 100% を超える値も示すこと'
const TL_8_NO_LINE = '`actualStart` が空の間、`GRS` は予実期間比の行を出さないこと'
const FR_059_WORK_ONLY =
  '担当ラベルを描くとき、`GRS` は、**作業資源だけ**を対象とし、材料資源・費用資源・名前が空の資源を出さないこと。'

const cellOf = (table: string, id: string, heading: string): string => {
  const found = specTable(table).rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table} has no row ${id}`)
  return found.by[heading] ?? ''
}

const TL_7_CELL = unbroken(cellOf('T-348', 'TL-7', '書き方'))
const TL_8_CELL = unbroken(cellOf('T-348', 'TL-8', '書き方'))

// Spec: S-513
const S_513 = ((): number => {
  const found = /(\d+)/.exec(bare(cellOf('T-206', 'S-513', '既定')))
  if (found === null) throw new Error('table T-206 row S-513 states no number')
  return Number(found[1])
})()

// Spec: S-439
const S_439_MS = ((): number => {
  const found = /(\d+(?:\.\d+)?)/.exec(bare(cellOf('T-212', 'S-439', '値')))
  if (found === null) throw new Error('table T-212 row S-439 states no number')
  return Number(found[1])
})()

const THEME_HUE = themeHueDegreesOf({
  themeHue: bare(cellOf('T-202', 'S-73', '既定')).replace(/['`]/g, '') as NonNullable<DocumentSettings['themeHue']>,
})

// Spec: DT-2, DT-3
const COLUMN_WORDS = (
  JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as {
    delayReportColumns: { specTableRowId: string; text: Readonly<Record<Language, string>> }[]
  }
).delayReportColumns

const columnWord = (row: string, language: Language): string => {
  const found = COLUMN_WORDS.find((one) => one.specTableRowId === row)?.text[language]
  if (found === undefined) throw new Error(`the dictionary's delayReportColumns has no ${row}`)
  return found
}

const ASSIGNEE = (language: Language): string => `${columnWord('DT-2', language)}: `
const PROGRESS = (language: Language): string => `${columnWord('DT-3', language)}: `

// Spec: PS-5, SQ-5
const IN_PROGRESS_WORD = (
  JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as {
    progressStatuses: { specTableRowId: string; text: Readonly<Record<Language, string>> }[]
  }
).progressStatuses
const stateWord = (language: Language): string => {
  const found = IN_PROGRESS_WORD.find((one) => one.specTableRowId === 'PS-5')?.text[language]
  if (found === undefined) throw new Error('the dictionary progressStatuses has no PS-5')
  return found
}
// Spec: TL-8
const PROGRESS_LINE = (language: Language, percent: number): string =>
  `${PROGRESS(language)}${percent}% (${stateWord(language)})`

const CUT_MARK = '…'
const codePoints = (text: string): number => Array.from(text).length

const VIEW: Omit<ScreenView, 'tooltips'> = {
  language: 'ja',
  frame: { isFullScreen: false, taskGroupPanel: { x: 0, y: 0, width: 0, height: 0 }, dividers: [], scrollbars: [] },
  appHeaderItems: {
    documentTitle: null,
    openedFileName: null,
    fileSavedAt: null,
    fileSavedByteLength: null,
    fileNeverSavedText: '',
    commands: [],
    language: 'ja',
  },
  taskGroupPanel: { pinnedTitles: [], titles: [] },
  propertiesPanel: null,
  commandPalette: null,
  openModal: null,
  notifications: [],
  confirmation: null,
} as unknown as Omit<ScreenView, 'tooltips'>

const sessionIn = (language: Language): ScreenSession => ({
  ...emptyScreenSession,
  screen: { ...emptyScreenSession.screen, screenLanguage: language, helpLanguage: language },
})

const restingOn = (task: Task): ScreenViewReadings =>
  ({
    openedFileName: null,
    fileSavedAt: null,
    fileSavedByteLength: null,
    isAgentApiEnabled: false,
    pointer: { x: 300, y: 200 },
    pointerRestedMs: S_439_MS + 1,
    hintTargetDwellMs: S_439_MS + 1,
    commandPaletteAt: { x: 0, y: 0 },
    iconUnderPointer: null,
    hintHolderUnderPointer: { kind: 'task', taskUid: task.uid },
    themePreference: 'light',
    themeHue: THEME_HUE,
    selectedTaskGroupIds: [],
    selectedResourceUids: [],
    notifications: [],
    confirmation: null,
    taskGroupBoxes: [],
    scrollExtent: { contentWidth: 0, contentHeight: 0, visibleHeight: 0 },
  }) as unknown as ScreenViewReadings

interface Person {
  readonly uid: number
  readonly name: string | null
  readonly kind?: number
  readonly cost?: boolean
}

const WORK = 1
const MATERIAL = 0

const THE_TASK = { uid: 3, name: 'a named task', start: day(2), finish: day(8) }

const tipOf = (over: Readonly<Record<string, unknown>>, people: readonly Person[], language: Language): string => {
  const task = taskOf({ ...THE_TASK, ...over })
  const schedule = {
    tasks: [task],
    resources: people.map((one) => ({
      uid: one.uid,
      ...(one.name === null ? {} : { name: one.name }),
      type: one.kind ?? WORK,
      isCostResource: one.cost ?? false,
    })),
    assignments: people.map((one, index) => ({
      uid: 500 + index,
      taskUid: task.uid,
      resourceUid: one.uid,
    })),
  } as unknown as ScheduleData
  const tips = tooltipsFromScreenView(
    { ...VIEW, language },
    SETTINGS_DEFAULTS as unknown as DocumentSettings,
    sessionIn(language),
    restingOn(task),
    schedule,
  ).filter((one) => one.anchor.kind === 'task')
  if (tips.length !== 1) throw new Error(`EZ-6: ${tips.length} task tooltips after resting S-439 on a task`)
  return (tips[0] as Tooltip).text
}

const linesOf = (text: string): readonly string[] => text.split('\n')

const assigneeLinesOf = (text: string, language: Language): readonly string[] =>
  linesOf(text).filter((one) => one.startsWith(ASSIGNEE(language)))

const progressLinesOf = (text: string, language: Language): readonly string[] =>
  linesOf(text).filter((one) => one.startsWith(PROGRESS(language)))

const namesPart = (line: string, language: Language): string => line.slice(ASSIGNEE(language).length)

// Why: a name of a given length in code points, built of one wide character so its count is plain.
const nameOf = (head: string, length: number): string => head + '鈴'.repeat(Math.max(0, length - codePoints(head)))

// Why: the plan runs day 2 to day 8; a stop at the end of 2026-03-04 is half of it (FR-012).
const HALF_STOP = '2026-03-04T17:00:00'
const STARTED = { actualStart: day(2), actualStop: HALF_STOP }

describe('CR-663 -- the words the cases below are written against', () => {
  it('TL-7 and TL-8 still say what the cases press', () => {
    for (const said of [
      TL_7_ONE_LINE,
      TL_7_THE_WORD,
      TL_7_THE_ORDER,
      TL_7_CUT_AT_WHOLE_NAMES,
      TL_7_AS_MANY_AS_FIT,
      TL_7_CUT_INSIDE,
      TL_7_CODE_POINTS,
      TL_7_NONE,
      TL_7_NO_COUNT_FORM,
    ]) {
      expect(TL_7_CELL, said).toContain(unbroken(said))
    }
    for (const said of [TL_8_LINE, TL_8_THE_WORD, TL_8_UNROUNDED, TL_8_NO_LINE]) {
      expect(TL_8_CELL, said).toContain(unbroken(said))
    }
    expect(S_513, 'S-513 states a positive count').toBeGreaterThan(1)
  })

  it('premise: the two languages print different words, so a fixed word fails one of them', () => {
    expect(columnWord('DT-2', 'ja')).not.toBe(columnWord('DT-2', 'en'))
    expect(columnWord('DT-3', 'ja')).not.toBe(columnWord('DT-3', 'en'))
  })
})

for (const language of ['ja', 'en'] as const) {
  describe(`CR-663 TL-7 -- the assignee line (${language})`, () => {
    it(`TL-7 「${TL_7_ONE_LINE}」 / 「${TL_7_THE_WORD}」: two assignees, one line`, () => {
      const tip = tipOf(STARTED, [
        { uid: 11, name: 'Bea' },
        { uid: 12, name: 'Ada' },
      ], language)
      expect(assigneeLinesOf(tip, language)).toEqual([`${ASSIGNEE(language)}Bea, Ada`])
      expect(linesOf(tip).filter((one) => one === 'Ada' || one === 'Bea'), 'no name stands on a line of its own').toEqual([])
    })

    it(`TL-7 「${TL_7_THE_ORDER}」 / FR-059 「${FR_059_WORK_ONLY}」`, () => {
      const tip = tipOf(STARTED, [
        { uid: 21, name: 'Cid' },
        { uid: 22, name: 'Ada' },
        { uid: 23, name: 'a material', kind: MATERIAL },
        { uid: 24, name: 'a cost', cost: true },
        { uid: 25, name: '' },
        { uid: 26, name: 'Bea' },
      ], language)
      expect(assigneeLinesOf(tip, language)).toEqual([`${ASSIGNEE(language)}Cid, Ada, Bea`])
    })

    it(`TL-7 「${TL_7_THE_ORDER}」: the assignment order, not the uid order`, () => {
      const tip = tipOf(STARTED, [
        { uid: 29, name: 'Ada' },
        { uid: 28, name: 'Bea' },
      ], language)
      expect(assigneeLinesOf(tip, language)).toEqual([`${ASSIGNEE(language)}Ada, Bea`])
    })

    it(`TL-7 「${TL_7_NONE}」`, () => {
      const nobody = tipOf(STARTED, [], language)
      expect(assigneeLinesOf(nobody, language)).toEqual([])
      const onlyMaterial = tipOf(STARTED, [{ uid: 31, name: 'a material', kind: MATERIAL }], language)
      expect(assigneeLinesOf(onlyMaterial, language), 'no work resource is no one').toEqual([])
      expect(linesOf(onlyMaterial).some((one) => one.trim() === '-'), 'TL-7: the AS-2 hyphen is not copied').toBe(false)
    })

    it(`TL-7 「${TL_7_NO_COUNT_FORM}」: every name that fits is written, never a count`, () => {
      const tip = tipOf(STARTED, [
        { uid: 41, name: 'Ada' },
        { uid: 42, name: 'Bea' },
        { uid: 43, name: 'Cid' },
      ], language)
      const line = assigneeLinesOf(tip, language)[0] ?? ''
      expect(namesPart(line, language)).toBe('Ada, Bea, Cid')
      expect(line).not.toMatch(/\+\s*\d/)
    })

    it(`TL-7 「${TL_7_CUT_AT_WHOLE_NAMES}」 / 「${TL_7_AS_MANY_AS_FIT}」`, () => {
      const third = Math.floor(S_513 / 3)
      const people = [
        { uid: 51, name: nameOf('A', third) },
        { uid: 52, name: nameOf('B', third) },
        { uid: 53, name: nameOf('C', third) },
        { uid: 54, name: nameOf('D', third) },
      ]
      const whole = people.map((one) => one.name).join(', ')
      expect(codePoints(whole), 'premise: the names together pass S-513').toBeGreaterThan(S_513)
      const line = assigneeLinesOf(tipOf(STARTED, people, language), language)
      expect(line).toHaveLength(1)
      const written = namesPart(line[0] ?? '', language)
      expect(written.endsWith(` ${CUT_MARK}`), `stopped with a half-width space and the mark: ${written}`).toBe(true)
      expect(codePoints(written), 'the kept names, the space and the mark stay within S-513').toBeLessThanOrEqual(S_513)
      const kept = written.slice(0, -2).split(', ')
      expect(kept, 'whole names from the head').toEqual(people.slice(0, kept.length).map((one) => one.name))
      const oneMore = [...kept, people[kept.length]?.name ?? ''].join(', ')
      expect(codePoints(`${oneMore} ${CUT_MARK}`), 'as many as fit: one more name would pass S-513').toBeGreaterThan(S_513)
    })

    it(`TL-7: names that fit S-513 exactly are written whole, with no mark`, () => {
      const head = nameOf('A', S_513 - 5)
      const people = [
        { uid: 61, name: head },
        { uid: 62, name: 'Bea' },
      ]
      expect(codePoints(`${head}, Bea`)).toBe(S_513)
      const written = namesPart(assigneeLinesOf(tipOf(STARTED, people, language), language)[0] ?? '', language)
      expect(written).toBe(`${head}, Bea`)
    })

    it(`TL-7 「${TL_7_CUT_INSIDE}」 / 「${TL_7_CODE_POINTS}」`, () => {
      const long = nameOf('A', S_513 + 10)
      const written = namesPart(
        assigneeLinesOf(tipOf(STARTED, [{ uid: 71, name: long }, { uid: 72, name: 'Bea' }], language), language)[0] ?? '',
        language,
      )
      expect(written).toBe(`${Array.from(long).slice(0, S_513 - 1).join('')}${CUT_MARK}`)
      expect(codePoints(written)).toBe(S_513)
    })

    it(`TL-7 「${TL_7_CODE_POINTS}」: a character outside the basic plane counts as one`, () => {
      const wide = '\u{20BB7}'
      const long = wide.repeat(S_513 + 3)
      const written = namesPart(assigneeLinesOf(tipOf(STARTED, [{ uid: 81, name: long }], language), language)[0] ?? '', language)
      expect(written).toBe(`${wide.repeat(S_513 - 1)}${CUT_MARK}`)
    })
  })

  describe(`CR-663 TL-8 -- the progress line (${language})`, () => {
    it(`TL-8 「${TL_8_LINE}」 / 「${TL_8_THE_WORD}」`, () => {
      const tip = tipOf(STARTED, [], language)
      expect(progressLinesOf(tip, language)).toEqual([PROGRESS_LINE(language, 50)])
      expect(linesOf(tip), 'the bare percent line is gone').not.toContain('50%')
    })

    // Why: a started task holds at least one working day, so the case presses the side past 100%; SCN-306 holds the 0%.
    it(`TL-8 「${TL_8_UNROUNDED}」: a started task past its plan writes more than 100%`, () => {
      const tip = tipOf({ actualStart: day(2), actualStop: '2026-03-10T17:00:00' }, [], language)
      expect(progressLinesOf(tip, language)).toEqual([PROGRESS_LINE(language, 117)])
    })

    it(`TL-8 「${TL_8_NO_LINE}」`, () => {
      const notStarted = tipOf({}, [], language)
      expect(progressLinesOf(notStarted, language)).toEqual([])
    })

    it('TL-1: the assignee line stands right above the progress line', () => {
      const lines = linesOf(tipOf(STARTED, [{ uid: 91, name: 'Ada' }], language))
      const assignee = lines.findIndex((one) => one.startsWith(ASSIGNEE(language)))
      expect(assignee).toBeGreaterThanOrEqual(0)
      expect(lines[assignee + 1]).toBe(PROGRESS_LINE(language, 50))
    })
  })
}

describe('CR-663 -- the English words', () => {
  it('en: "Assignee: " and "Actual to Planned Duration: "', () => {
    const tip = tipOf(STARTED, [{ uid: 95, name: 'Ada' }], 'en')
    expect(linesOf(tip)).toContain('Assignee: Ada')
    expect(linesOf(tip)).toContain('Actual to Planned Duration: 50% (In progress)')
  })
})
