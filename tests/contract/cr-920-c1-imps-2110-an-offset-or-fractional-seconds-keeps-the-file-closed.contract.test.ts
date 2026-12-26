// CR-920 wave C1 (IV-14, FR-341, IMPS-2110, IMPS-764, RS-112, RS-113): a date with an offset or fractional seconds keeps the file closed and names the first such value.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import { documentFromMspdi, mspdiFromDocument } from '../../src/adapter/document-codec/mspdi-codec'
import type { FileReading, FileStore } from '../../src/adapter/file-gateway/file-gateway'
import type { InputModifiers, KeyInput, PointerInput, PointerPhase } from '../../src/adapter/input-command-translator/input-command-translator'
import { datePlaceText, offsetDateValueNamed } from '../../src/adapter/screen-renderer/notices'
import type { DisplayLanguage, Notice, ScreenPart, ScreenSurface, ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { instantOf, minuteOfClockText, offsetOrFractionTextOf } from '../../src/entity/document-model/schedule/calendar-day'
import { workingCalendarOf, workingSpansReader } from '../../src/entity/document-model/schedule/schedule'
import { offsetDateRefusalOf } from '../../src/framework/single-html-shell/document-intake'
import { frameLoop, type FrameEnvironment, type FrameLoop, type ScreenWiring } from '../../src/framework/single-html-shell/frame-loop'
import { GROUP_ID, documentOf, taskOf, visualOf } from './cr-606-stage'
import { bare, specTable } from './spec-table'

const SPEC = join(process.cwd(), 'docs', 'spec')

interface ReasonWords {
  readonly specTableRowId: string
  readonly text: Readonly<Record<DisplayLanguage, string>>
  readonly nextStep: Readonly<Record<DisplayLanguage, string>>
}
const WORDS = JSON.parse(readRepoFile(join(SPEC, '_source', 'display-words.json'), 'utf8')) as { readonly reasons: readonly ReasonWords[] }
const wordsOf = (row: string): ReasonWords => {
  const found = WORDS.reasons.find((one) => one.specTableRowId === row)
  if (found === undefined) throw new Error(`the dictionary holds no words for ${row}`)
  return found
}
const filled = (word: string, slots: Readonly<Record<string, string>>): string =>
  word.replace(/\{(\w+)\}/g, (whole, slot: string) => slots[slot] ?? whole)

describe('the rows these cases are built from still read as quoted', () => {
  it('table T-233 holds RS-112 and RS-113 and the dictionary holds their words', () => {
    const rows = specTable('T-233').rows.map((one) => one.id)
    expect(rows).toContain('RS-112')
    expect(rows).toContain('RS-113')
    expect(wordsOf('RS-112').nextStep.ja).toContain('{corrected}')
    expect(wordsOf('RS-113').nextStep.en).toContain('{zone}')
    expect(wordsOf('RS-113').nextStep.en).not.toContain('{corrected}')
  })
})


describe('IV-14: a date-time with an offset or fractional seconds names no instant; a time-only column reads as before', () => {
  it.each([
    '2027-01-04T09:00:00+09:00', '2027-01-04T09:00:00Z', '2027-01-04T09:00:00-05:00', '2027-01-04T09:00:00+0900',
    '2027-01-04T09:00:00.500', '2027-01-04T09:00+09:00', '2027-01-04T09:00:00z',
  ])('%s names no instant', (text) => {
    expect(instantOf(text)).toBeNull()
  })

  it('a date-time without either still names its instant', () => {
    expect(instantOf('2027-01-04T09:00:00')).not.toBeNull()
    expect(instantOf('2027-01-04')).not.toBeNull()
  })

  it('a working time 08:00:00+09:00 still reads as 08:00 (Reviewer F3)', () => {
    expect(minuteOfClockText('08:00:00+09:00')).toBe(480)
    expect(minuteOfClockText('17:00:00')).toBe(1020)
  })
})

describe('IMPS-2110: the value that reads once its offset and fractional seconds are taken off', () => {
  it.each([
    ['2027-01-04T09:00:00+09:00', '2027-01-04T09:00:00', '+09:00', 540],
    ['2027-01-04T09:00:00Z', '2027-01-04T09:00:00', 'Z', 0],
    ['2027-01-04T09:00:00-05:00', '2027-01-04T09:00:00', '-05:00', -300],
    ['2027-01-04T09:00:00+0900', '2027-01-04T09:00:00', '+0900', 540],
    ['2027-01-04T09:00:00+05:30', '2027-01-04T09:00:00', '+05:30', 330],
    ['2027-01-04T09:00:00.500', '2027-01-04T09:00:00', null, null],
    ['2027-01-04+09:00', '2027-01-04', '+09:00', 540],
    ['2027-01-04T09:00+09:00', '2027-01-04T09:00', '+09:00', 540],
  ])('%s reads as %s with the offset %s', (text, corrected, offset, offsetMinutes) => {
    expect(offsetOrFractionTextOf(text)).toEqual({ corrected, offset, offsetMinutes })
  })

  it.each(['2026-01-05T8:00:00Z', 'next Monday', '2027-01-04T09:00:00', '2027-02-30T09:00:00Z', '', '2027-01-04T09:00.5'])(
    '%s is no value of this row', (text) => {
      expect(offsetOrFractionTextOf(text)).toBeNull()
    },
  )
})


interface FileSeed {
  readonly zone?: string
  readonly tasks?: readonly Record<string, unknown>[]
  readonly project?: Record<string, unknown>
  readonly commentBoxes?: readonly Record<string, unknown>[]
  readonly workingTimes?: readonly Record<string, unknown>[]
  readonly exceptions?: readonly Record<string, unknown>[]
  readonly highlightBoxes?: readonly Record<string, unknown>[]
  readonly baselineTasks?: readonly Record<string, unknown>[]
  readonly taskGroupNames?: readonly string[]
}

const FILE_GROUP_ID = '7c2d9e41-5a3b-4f60-8d17-2e9b0c4a6f53'

const currentDocument = (): Document => documentOf({ tasks: [taskOf(1, { name: 'Kept' })], visuals: [visualOf(1)] })

// Why: the current document with its time zone, tasks and project changed as a file would hold them.
function fileDocument(seed: FileSeed): Record<string, unknown> {
  const base = JSON.parse(jsonFromDocument(currentDocument()).split(`"${GROUP_ID}"`).join(`"${FILE_GROUP_ID}"`)) as Record<string, any>
  const schedule = base['scheduleData']
  if (seed.zone !== undefined) schedule.scheduleDataTimeZone = { utcOffset: seed.zone }
  if (seed.project !== undefined) schedule.project = { ...schedule.project, ...seed.project }
  const template = schedule.tasks[0]
  if (seed.tasks !== undefined) {
    schedule.tasks = seed.tasks.map((one, index) => ({ ...template, siblingIndex: index, ...one }))
  }
  if (seed.commentBoxes !== undefined) schedule.commentBoxes = seed.commentBoxes
  if (seed.highlightBoxes !== undefined) schedule.highlightBoxes = seed.highlightBoxes
  if (seed.baselineTasks !== undefined) schedule.baselineTasks = seed.baselineTasks
  if (seed.exceptions !== undefined) schedule.calendars[0] = { ...schedule.calendars[0], name: '標準', exceptions: seed.exceptions }
  if (seed.taskGroupNames !== undefined) {
    schedule.taskGroups = seed.taskGroupNames.map((name, index) => ({ ...schedule.taskGroups[0], id: `group-${index + 1}`, name, siblingIndex: index }))
  }
  if (seed.workingTimes !== undefined) {
    const calendar = schedule.calendars[0]
    calendar.weekDays = calendar.weekDays.map((day: Record<string, unknown>) =>
      day['dayWorking'] === true ? { ...day, workingTimes: seed.workingTimes } : day)
  }
  return base
}
const fileText = (seed: FileSeed): string => JSON.stringify(fileDocument(seed))

const designWith = (start: string, extra: Record<string, unknown> = {}): Record<string, unknown> =>
  ({ uid: 12, name: 'Design', start, finish: '2027-01-08T17:00:00', ...extra })

describe('IMPS-2110: which row tells the value, against the schedule data time zone of the document (FR-156)', () => {
  const refusalOf = (seed: FileSeed) => offsetDateRefusalOf(fileDocument(seed) as unknown as Document, false)

  it.each([
    ['+09:00', '+09:00', 'RS-112'],
    ['+09:00', 'Z', 'RS-113'],
    ['+09:00', '-05:00', 'RS-113'],
    ['+09:00', '+0900', 'RS-112'],
    ['+09:00', '.500', 'RS-112'],
    ['+09:00', '+05:30', 'RS-113'],
    ['+05:30', '+05:30', 'RS-112'],
    ['+05:30', '+0530', 'RS-112'],
    ['+05:30', '+09:00', 'RS-113'],
    ['+05:30', '.250+05:30', 'RS-112'],
    ['+05:30', '.250Z', 'RS-113'],
    ['+00:00', 'Z', 'RS-112'],
    ['-05:00', '-04:00', 'RS-113'],
  ])('a document of UTC%s and a start ending in %s is told by %s', (zone, tail, row) => {
    const refusal = refusalOf({ zone, tasks: [designWith(`2027-01-04T09:00:00${tail}`)] })
    expect(refusal?.reason).toBe(row)
    expect(refusal?.told.zone).toBe(`UTC${zone}`)
  })

  it('a document of UTC+05:30 (India) told a value of +09:00 names its zone and the offset, and keeps the corrected text out', () => {
    const refusal = refusalOf({ zone: '+05:30', tasks: [designWith('2027-01-04T09:00:00+09:00')] })
    expect(refusal?.told).toMatchObject({ value: '2027-01-04T09:00:00+09:00', zone: 'UTC+05:30', offset: '+09:00' })
    const step = notice(refusal, 'en').nextSteps.join('\n')
    expect(step).toBe('Change the date and time to the time zone of the document (UTC+05:30), remove the offset (+09:00), then open the file again.')
    expect(step).not.toContain('2027-01-04T09:00:00')
  })

  it('a date-only text compares the offset of 00:00 on that day', () => {
    const refusal = refusalOf({ zone: '+09:00', tasks: [designWith('2027-01-04+09:00')] })
    expect(refusal?.reason).toBe('RS-112')
    expect(refusal?.told).toMatchObject({ corrected: '2027-01-04', place: { entity: 'task', uid: 12, column: 'start' } })
  })

  it('the first such value of the input is told, not a later one', () => {
    const refusal = refusalOf({
      zone: '+09:00',
      tasks: [designWith('2027-01-04T09:00:00', { finish: '2027-01-08T17:00:00Z' }), { ...designWith('2027-01-05T09:00:00+09:00'), uid: 13, name: 'Build' }],
    })
    expect(refusal?.told).toMatchObject({ value: '2027-01-08T17:00:00Z', place: { uid: 12, column: 'finish' } })
  })

  it('a corrected value outside the accepted days (table T-214) is no value of this row', () => {
    expect(refusalOf({ zone: '+09:00', tasks: [designWith('1900-01-04T09:00:00+09:00')] })).toBeNull()
  })

  it('a file without such a value is opened as before', () => {
    expect(refusalOf({ zone: '+09:00', tasks: [designWith('2027-01-04T09:00:00')] })).toBeNull()
    expect(refusalOf({ zone: '+09:00', tasks: [designWith('2026-01-05T8:00:00Z')] })).toBeNull()
  })

  // Why: no file brings such a working time this far (the GRS JSON schema refuses it, the MSPDI codec keeps it as read).
  it('a working time 08:00:00+09:00 to 17:00:00 is still read as 08:00 to 17:00 on a working weekday', () => {
    const schedule = (fileDocument({ zone: '+09:00', workingTimes: [{ fromTime: '08:00:00+09:00', toTime: '17:00:00' }] }) as unknown as Document).scheduleData
    const monday = Math.floor((instantOf('2027-01-04') ?? 0) / 1440)
    expect(workingSpansReader(workingCalendarOf(schedule))(monday)).toEqual([{ from: 480, to: 1020 }])
  })

  it('a working time with an offset is no value of this row', () => {
    expect(refusalOf({ zone: '+09:00', workingTimes: [{ fromTime: '08:00:00+09:00', toTime: '17:00:00' }] })).toBeNull()
  })
})


function notice(refusal: ReturnType<typeof offsetDateRefusalOf>, language: DisplayLanguage): Notice {
  if (refusal === null) throw new Error('premise: the file holds a value of IMPS-2110')
  const words = wordsOf(refusal.reason)
  const raw: Notice = {
    manner: 'NT-1', mannerText: '', text: words.text[language], nextSteps: [words.nextStep[language]], affectedCount: null,
    dismissText: '', dismissKey: '', raisedNotices: [{ manner: 'NT-1', reason: refusal.reason, affectedCount: null }],
  } as unknown as Notice
  const named = offsetDateValueNamed([raw], refusal.told, language)[0]
  if (named === undefined) throw new Error('premise: the notice stays')
  return named
}

describe('IMPS-2110: the place is told in words the person finds in the file', () => {
  const refusalOf = (seed: FileSeed) => offsetDateRefusalOf(fileDocument(seed) as unknown as Document, false)

  it('a task: タスク「基本設計」（UID 12）の予定開始日 / the Planned Start of the task "Basic Design" (UID 12)', () => {
    const refusal = refusalOf({ zone: '+09:00', tasks: [{ ...designWith('2027-01-04T09:00:00+09:00'), name: '基本設計' }] })
    expect(datePlaceText(refusal!.told.place, 'ja')).toBe('タスク「基本設計」（UID 12）の予定開始日')
    const english = refusalOf({ zone: '+09:00', tasks: [{ ...designWith('2027-01-04T09:00:00+09:00'), name: 'Basic Design' }] })
    expect(datePlaceText(english!.told.place, 'en')).toBe('the Planned Start of the task "Basic Design" (UID 12)')
  })

  it('a project: プロジェクトの開始日 / the start date of the project', () => {
    const refusal = refusalOf({ zone: '+09:00', project: { startDate: '2027-01-04T08:00:00Z' } })
    expect(refusal?.reason).toBe('RS-113')
    expect(datePlaceText(refusal!.told.place, 'ja')).toBe('プロジェクトの開始日')
    expect(datePlaceText(refusal!.told.place, 'en')).toBe('the start date of the project')
  })

  it('a comment box: コメントボックス「レビュー待ち」の線先の日時 / the Leader Target date of the Comment Box "Waiting for review"', () => {
    const box = (text: string) => ({
      id: 'c1', text, style: {}, bodyOffsetPx: { x: 0, y: 0 },
      leaderTarget: { type: 'freePoint', dateTime: '2027-01-04T09:00:00+09:00', taskGroupId: FILE_GROUP_ID, taskGroupTopOffsetPercent: 50 },
    })
    const ja = refusalOf({ zone: '+09:00', commentBoxes: [box('レビュー待ち')] })
    expect(datePlaceText(ja!.told.place, 'ja')).toBe('コメントボックス「レビュー待ち」の線先の日時')
    const en = refusalOf({ zone: '+09:00', commentBoxes: [box('Waiting for review')] })
    expect(datePlaceText(en!.told.place, 'en')).toBe('the Leader Target date of the Comment Box "Waiting for review"')
    const long = refusalOf({ zone: '+09:00', commentBoxes: [box('一二三四五六七八九十一二三四五六七八九十あいう')] })
    expect(long!.told.place.name).toBe('一二三四五六七八九十一二三四五六七八九十')
  })

  it('the project status date and creation date (OPQ-86)', () => {
    const status = refusalOf({ zone: '+09:00', project: { statusDate: '2027-01-15T17:00:00+09:00' } })
    expect(datePlaceText(status!.told.place, 'ja')).toBe('プロジェクトの基準日')
    expect(datePlaceText(status!.told.place, 'en')).toBe('the Status Date of the project')
    const created = refusalOf({ zone: '+09:00', project: { creationDate: '2027-01-01T10:00:00.5' } })
    expect(datePlaceText(created!.told.place, 'ja')).toBe('プロジェクトの作成日')
    expect(datePlaceText(created!.told.place, 'en')).toBe('the creation date of the project')
  })

  it('a task stop (OPQ-86): 実績最終日 / the Actual Stop', () => {
    const refusal = refusalOf({ zone: '+09:00', tasks: [{ ...designWith('2027-01-04T09:00:00'), name: 'Basic Design', stop: '2027-01-06T17:00:00Z' }] })
    expect(datePlaceText(refusal!.told.place, 'en')).toBe('the Actual Stop of the task "Basic Design" (UID 12)')
    expect(datePlaceText(refusal!.told.place, 'ja')).toBe('タスク「Basic Design」（UID 12）の実績最終日')
  })

  it('a baseline task: 前回予定のタスク「基本設計」（UID 12）の予定開始日 / the Planned Finish of the Baseline task', () => {
    const start = refusalOf({ zone: '+09:00', baselineTasks: [{ uid: 12, name: '基本設計', start: '2027-01-04T09:00:00+09:00', finish: '2027-01-08T17:00:00' }] })
    expect(datePlaceText(start!.told.place, 'ja')).toBe('前回予定のタスク「基本設計」（UID 12）の予定開始日')
    const finish = refusalOf({ zone: '+09:00', baselineTasks: [{ uid: 12, name: 'Basic Design', start: '2027-01-04T09:00:00', finish: '2027-01-08T17:00:00Z' }] })
    expect(datePlaceText(finish!.told.place, 'en')).toBe('the Planned Finish of the Baseline task "Basic Design" (UID 12)')
  })

  it('an exception day with a name, and one without a name told by its order in the calendar (OPQ-86)', () => {
    const named = refusalOf({ zone: '+09:00', exceptions: [{ name: '年末年始', fromDate: '2027-12-29T00:00:00+09:00', toDate: '2028-01-03T23:59:00', dayWorking: false, type: 1 }] })
    expect(datePlaceText(named!.told.place, 'ja')).toBe('カレンダー「標準」（UID 1）の例外日「年末年始」の始まりの日')
    const english = refusalOf({ zone: '+09:00', exceptions: [{ name: 'New Year', fromDate: '2027-12-29T00:00:00', toDate: '2028-01-03T23:59:00Z', dayWorking: false, type: 1 }] })
    expect(datePlaceText(english!.told.place, 'en')).toBe('the Finish of the Exception Day "New Year" in the calendar "標準" (UID 1)')
    expect(datePlaceText(english!.told.place, 'ja')).toBe('カレンダー「標準」（UID 1）の例外日「New Year」の終わりの日')
    const plain = { fromDate: '2027-05-03T00:00:00', toDate: '2027-05-03T23:59:00', dayWorking: false, type: 1 }
    const third = refusalOf({ zone: '+09:00', exceptions: [plain, { ...plain, fromDate: '2027-05-04T00:00:00', toDate: '2027-05-04T23:59:00' }, { ...plain, fromDate: '2027-05-05T00:00:00Z', toDate: '2027-05-05T23:59:00' }] })
    expect(datePlaceText(third!.told.place, 'ja')).toBe('カレンダー「標準」（UID 1）の 3 番目の例外日の始まりの日')
    expect(datePlaceText(third!.told.place, 'en')).toBe('the Start of Exception Day 3 in the calendar "標準" (UID 1)')
  })

  it('a highlight box is told by the task groups it covers (OPQ-86)', () => {
    const box = (first: string, last: string, firstDay: string, lastDay: string) => ({
      id: 'h1', style: {}, firstDay, lastDay, firstTaskGroupId: first, lastTaskGroupId: last,
    })
    const groups = { taskGroupNames: ['設計', '試験'] }
    const range = refusalOf({ zone: '+09:00', ...groups, highlightBoxes: [box('group-1', 'group-2', '2027-01-04+09:00', '2027-01-08')] })
    expect(datePlaceText(range!.told.place, 'ja')).toBe('タスクグループ「設計」から「試験」までを覆うハイライトボックスの最初の日')
    expect(datePlaceText(range!.told.place, 'en')).toBe('the First Day of the Highlight Box over the task groups "設計" to "試験"')
    const one = refusalOf({ zone: '+09:00', ...groups, highlightBoxes: [box('group-1', 'group-1', '2027-01-04', '2027-01-08Z')] })
    expect(datePlaceText(one!.told.place, 'ja')).toBe('タスクグループ「設計」を覆うハイライトボックスの最後の日')
    expect(datePlaceText(one!.told.place, 'en')).toBe('the Last Day of the Highlight Box over the task group "設計"')
  })

  it('a milestone is named by the one date field its properties panel shows', () => {
    const refusal = refusalOf({ zone: '+09:00', tasks: [{ ...designWith('2027-01-04T09:00:00Z'), finish: '2027-01-04T09:00:00', milestone: true }] })
    expect(datePlaceText(refusal!.told.place, 'ja')).toBe('タスク「Design」（UID 12）の予定日')
  })

  it('the words of RS-112 show the corrected value; a brace in a name is no slot', () => {
    const refusal = refusalOf({ zone: '+09:00', tasks: [{ ...designWith('2027-01-04T09:00:00+09:00'), name: '基本設計' }] })
    const told = notice(refusal, 'ja')
    expect(told.text).toBe('タスク「基本設計」（UID 12）の予定開始日 2027-01-04T09:00:00+09:00 には時差か小数秒が付いているので、このファイルを開けません')
    expect(told.nextSteps).toEqual(['その値を 2027-01-04T09:00:00 に直してから、もう一度開いてください'])
    const braced = refusalOf({ zone: '+09:00', tasks: [{ ...designWith('2027-01-04T09:00:00.500'), name: '{value}' }] })
    expect(notice(braced, 'en').text).toBe(
      'GRS cannot open this file because the Planned Start of the task "{value}" (UID 12), 2027-01-04T09:00:00.500, has a time zone offset or fractional seconds.',
    )
  })
})


const SCREEN: FrameEnvironment = { width: 1000, height: 700, appHeaderHeight: 56, scrollbarThickness: 8 }
const T_103 = specTable('T-103')
const T_036 = specTable('T-036')
const partNameOf = (id: string): string => bare(T_103.rows.find((one) => one.id === id)?.by['確定名（英）'] ?? '')
const OPEN_CHOOSER = partNameOf('U-56')
const CONFIRMATION = partNameOf('U-55')
const NO_MODIFIERS: InputModifiers = { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false }

function keyOf(id: string): KeyInput {
  const cell = T_036.rows.find((one) => one.id === id)?.by['割当'] ?? ''
  const parts = [...(cell.split('／')[0] ?? '').matchAll(/`([^`]+)`/g)].map((one) => one[1] ?? '')
  const last = parts[parts.length - 1]
  if (last === undefined) throw new Error(`table T-036 row ${id} states no assignment`)
  const named = (name: string): boolean => parts.slice(0, -1).includes(name)
  return { kind: 'key', key: last, modifiers: { isCtrlPressed: named('Ctrl'), isShiftPressed: named('Shift'), isAltPressed: named('Alt'), isMetaPressed: named('Cmd') } }
}
const SK_10 = keyOf('SK-10')

const realRaf = (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame
afterEach(() => {
  if (realRaf === undefined) delete (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame
  else (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame = realRaf
})

interface Stage {
  readonly loop: FrameLoop
  runFrames(): void
  drawAt(part: ScreenPart | null): void
  last(): ScreenView
  handOver(text: string, fileName: string): void
}

function stageOf(language: DisplayLanguage): Stage {
  const waiting: ((time: number) => void)[] = []
  ;(globalThis as unknown as { requestAnimationFrame: (callback: (time: number) => void) => number }).requestAnimationFrame = (callback) => {
    waiting.push(callback)
    return waiting.length
  }
  const views: ScreenView[] = []
  let part: ScreenPart | null = null
  const surface: ScreenSurface = { showScreenView: (view) => void views.push(view), readFieldCommit: () => null, readScreenPartAt: () => part }
  const reading: ((value: FileReading) => void)[] = []
  const store: FileStore = {
    readFileToOpen: () => new Promise<FileReading>((resolve) => void reading.push(resolve)),
    adoptFileReadToOpen: () => undefined,
    forgetOpenedFile: () => undefined,
    readOpenedFileState: async () => ({ kind: 'none' }),
    restoreOpenedFilePermission: async () => ({ kind: 'none' }),
    overwriteOpenedFile: async () => ({ ok: false, fault: { reason: 'noOpenedFile', what: 'this document has never been in a file' } }),
    writeChosenFile: async (write) => ({ ok: true, openedFile: { kind: 'writable', fileName: write.suggestedFileName } }),
  }
  const wiring: ScreenWiring = { surface, language }
  const loop = frameLoop({ showMarqueeOverlaySvg: () => undefined, showBeneathPicture: () => undefined }, currentDocument(), SCREEN, wiring, store)
  return {
    loop,
    runFrames: () => {
      for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) for (const callback of waiting.splice(0, waiting.length)) callback(turn)
    },
    drawAt: (next) => void (part = next),
    last: () => {
      const view = views[views.length - 1]
      if (view === undefined) throw new Error('the surface was given no description')
      return view
    },
    handOver: (text, fileName) => {
      const answer = reading.shift()
      if (answer === undefined) throw new Error('SK-10 asked the store for no file')
      answer({ ok: true, file: { bytes: new TextEncoder().encode(text), fileName } })
    },
  }
}

async function settle(): Promise<void> {
  for (let turn = 0; turn < 16; turn += 1) await Promise.resolve()
  await new Promise((resolve) => setTimeout(resolve, 0))
}

const pointer = (phase: PointerPhase): PointerInput =>
  ({ kind: 'pointer', phase, button: 'left', x: 500, y: 300, modifiers: NO_MODIFIERS, clickCount: 1 }) as PointerInput

function press(stage: Stage, part: Record<string, unknown>): void {
  stage.drawAt({
    part: part['part'], entry: part['entry'] ?? null, format: null, taskGroupId: null, resourceUid: null, dividerPanel: null, noticeDismissKey: null,
    ...(part['confirmationAnswer'] === undefined ? {} : { confirmationAnswer: part['confirmationAnswer'] }),
  } as unknown as ScreenPart)
  stage.loop.receiveInput(pointer('down'))
  stage.loop.receiveInput(pointer('up'))
  stage.drawAt(null)
}

async function handOverFile(stage: Stage, text: string, fileName: string): Promise<void> {
  stage.loop.receiveInput(SK_10)
  stage.runFrames()
  await settle()
  stage.handOver(text, fileName)
  await settle()
  stage.runFrames()
}

async function openThrough(stage: Stage): Promise<void> {
  press(stage, { part: OPEN_CHOOSER, entry: 'IC-71' })
  await settle()
  stage.runFrames()
  press(stage, { part: CONFIRMATION, confirmationAnswer: 'proceed' })
  await settle()
  stage.runFrames()
}

const toldTexts = (view: ScreenView): string => view.notices.map((one) => [one.text, ...one.nextSteps].join('\n')).join('\n')

const namesUnderRs50 = (view: ScreenView): readonly unknown[] => {
  const found: unknown[] = []
  const walk = (value: unknown): void => {
    if (value === null || typeof value !== 'object') return
    const row = value as Record<string, unknown>
    if (row['reason'] === 'RS-50' && Array.isArray(row['names'])) found.push(...row['names'])
    for (const inner of Object.values(row)) walk(inner)
  }
  walk(view)
  return found
}

describe('IMPS-2110 end to end: GRS does not open the file, keeps the open document and names the value', () => {
  it.each([
    ['+09:00', 'RS-112'],
    ['Z', 'RS-113'],
    ['-05:00', 'RS-113'],
    ['+0900', 'RS-112'],
    ['.500', 'RS-112'],
  ])('a start ending in %s on a document of UTC+09:00 is told by %s', async (tail, row) => {
    const stage = stageOf('en')
    const value = `2027-01-04T09:00:00${tail}`
    await handOverFile(stage, fileText({ zone: '+09:00', tasks: [designWith(value)] }), 'incoming.json')
    const place = 'the Planned Start of the task "Design" (UID 12)'
    const words = wordsOf(row)
    const slots = { place, value, corrected: '2027-01-04T09:00:00', zone: 'UTC+09:00', offset: tail.startsWith('.') ? '' : tail }
    expect(stage.last().notices.map((one) => one.text)).toContain(filled(words.text.en, slots))
    expect(toldTexts(stage.last())).toContain(filled(words.nextStep.en, slots))
    expect(stage.loop.document().scheduleData.tasks?.map((one) => one.name)).toEqual(['Kept'])
  })

  it('the Japanese words with the corrected value', async () => {
    const stage = stageOf('ja')
    await handOverFile(stage, fileText({ zone: '+09:00', tasks: [{ ...designWith('2027-01-04T09:00:00+09:00'), name: '基本設計' }] }), 'incoming.json')
    const texts = toldTexts(stage.last())
    expect(texts).toContain('タスク「基本設計」（UID 12）の予定開始日 2027-01-04T09:00:00+09:00 には時差か小数秒が付いているので、このファイルを開けません')
    expect(texts).toContain('その値を 2027-01-04T09:00:00 に直してから、もう一度開いてください')
  })

  it('an offset unlike the document tells how to convert, not the value', async () => {
    const stage = stageOf('en')
    await handOverFile(stage, fileText({ zone: '+09:00', tasks: [{ ...designWith('2027-01-04T09:00:00+05:30'), name: 'Basic Design' }] }), 'incoming.json')
    const steps = stage.last().notices.flatMap((one) => one.nextSteps)
    expect(steps).toContain('Change the date and time to the time zone of the document (UTC+09:00), remove the offset (+05:30), then open the file again.')
    expect(steps.join('\n')).not.toContain('2027-01-04T09:00:00 ')
  })

  it('a document of UTC+05:30 (India) holding a value of +05:30 shows the corrected value', async () => {
    const stage = stageOf('en')
    await handOverFile(stage, fileText({ zone: '+05:30', tasks: [designWith('2027-01-04T09:00:00+05:30')] }), 'incoming.json')
    expect(toldTexts(stage.last())).toContain('Change the value to 2027-01-04T09:00:00, then open the file again.')
  })

  it('a project start date with Z on a document of UTC+09:00 is told by RS-113', async () => {
    const stage = stageOf('en')
    await handOverFile(stage, fileText({ zone: '+09:00', project: { startDate: '2027-01-04T08:00:00Z' } }), 'incoming.json')
    expect(toldTexts(stage.last())).toContain(
      'GRS cannot open this file because the start date of the project, 2027-01-04T08:00:00Z, has a time zone offset or fractional seconds.',
    )
    expect(toldTexts(stage.last())).toContain('(UTC+09:00), remove the offset (Z)')
  })

  it('a date-only text with an offset keeps the file closed as well', async () => {
    const stage = stageOf('en')
    await handOverFile(stage, fileText({ zone: '+09:00', tasks: [designWith('2027-01-04+09:00')] }), 'incoming.json')
    expect(toldTexts(stage.last())).toContain('the Planned Start of the task "Design" (UID 12), 2027-01-04+09:00,')
    expect(toldTexts(stage.last())).toContain('Change the value to 2027-01-04, then open the file again.')
    expect(stage.loop.document().scheduleData.tasks?.map((one) => one.name)).toEqual(['Kept'])
  })

  it.each(['2026-01-05T8:00:00Z', 'next Monday'])('a start of %s still drops the task and lists it under RS-50', async (start) => {
    const stage = stageOf('en')
    await handOverFile(stage, fileText({ zone: '+09:00', tasks: [designWith(start), { ...designWith('2027-01-04T09:00:00'), uid: 13, name: 'Build' }] }), 'incoming.json')
    expect(stage.last().notices.some((one) => one.raisedNotices.some((raised) => raised.reason === 'RS-112' || raised.reason === 'RS-113'))).toBe(false)
    await openThrough(stage)
    expect(stage.loop.document().scheduleData.tasks?.map((one) => one.name)).toEqual(['Build'])
    expect(namesUnderRs50(stage.last())).toContain('Design')
  })

})


const mspdiOf = (start: string): string => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Project xmlns="http://schemas.microsoft.com/project">
  <Name>master.xml</Name>
  <CreationDate>2027-01-01T10:00:00</CreationDate>
  <StartDate>2027-01-04T08:00:00</StartDate>
  <CalendarUID>1</CalendarUID>
  <MinutesPerDay>480</MinutesPerDay>
  <Calendars>
    <Calendar>
      <UID>1</UID>
      <Name>Standard</Name>
      <IsBaseCalendar>1</IsBaseCalendar>
      <BaseCalendarUID>-1</BaseCalendarUID>
    </Calendar>
  </Calendars>
  <Tasks>
    <Task>
      <UID>7</UID>
      <ID>1</ID>
      <Name>Design</Name>
      <OutlineNumber>1</OutlineNumber>
      <OutlineLevel>1</OutlineLevel>
      <Start>${start}</Start>
      <Finish>2027-01-08T17:00:00</Finish>
    </Task>
  </Tasks>
</Project>
`

describe('IMPS-2110 for MSPDI: an offset outside xsd:dateTime or non-zero fractional seconds keeps the file closed', () => {
  // Why: an opened MSPDI takes the system time zone (FR-156), so the machine stands in UTC+09:00 here.
  beforeEach(() => void vi.spyOn(Date.prototype, 'getTimezoneOffset').mockReturnValue(-540))
  afterEach(() => vi.restoreAllMocks())

  // Why: IMPS-764 drops a well-formed zone only with no fraction left, so the third value is told as the file writes it.
  it.each([
    ['2027-01-04T09:00:00+0900', '2027-01-04T09:00:00+0900'],
    ['2027-01-04T09:00:00.500', '2027-01-04T09:00:00.500'],
    ['2027-01-04T09:00:00.500+09:00', '2027-01-04T09:00:00.500+09:00'],
  ])('a Start of %s names the place and the value %s, and shows the corrected value', async (start, told) => {
    const stage = stageOf('en')
    await handOverFile(stage, mspdiOf(start), 'master.xml')
    const texts = toldTexts(stage.last())
    expect(texts).toContain(`GRS cannot open this file because the Planned Start of the task "Design" (UID 7), ${told}, has a time zone offset or fractional seconds.`)
    expect(texts).toContain('Change the value to 2027-01-04T09:00:00, then open the file again.')
    expect(stage.loop.document().scheduleData.tasks?.map((one) => one.name)).toEqual(['Kept'])
  })

  // Why: IMPS-764 drops only a well-formed zone, so a malformed offset stays in the text to compare; a non-zero fraction keeps RS-112.
  it.each([
    ['2027-01-04T09:00:00-0500', 'RS-113'],
    ['2027-01-04T09:00:00.000-0500', 'RS-113'],
    ['2027-01-04T09:00:00+0900', 'RS-112'],
    ['2027-01-04T09:00:00.500-05:00', 'RS-112'],
    ['2027-01-04T09:00:00.500-0500', 'RS-112'],
  ])('an MSPDI value %s in a UTC+09:00 document is told by %s', (value, reason) => {
    const document = fileDocument({ zone: '+09:00', tasks: [designWith(value)] }) as unknown as Document
    expect(offsetDateRefusalOf(document, true)?.reason).toBe(reason)
  })

  it('an MSPDI offset unlike the document is told by RS-113 with no corrected value', async () => {
    const stage = stageOf('en')
    await handOverFile(stage, mspdiOf('2027-01-04T09:00:00-0500'), 'master.xml')
    const texts = toldTexts(stage.last())
    expect(texts).toContain('GRS cannot open this file because the Planned Start of the task "Design" (UID 7), 2027-01-04T09:00:00-0500, has a time zone offset or fractional seconds.')
    expect(texts).not.toContain('Change the value to 2027-01-04T09:00:00')
    expect(stage.last().notices.flatMap((one) => one.raisedNotices.map((raised) => raised.reason))).toContain('RS-113')
    expect(stage.loop.document().scheduleData.tasks?.map((one) => one.name)).toEqual(['Kept'])
  })

  it('zero fractional seconds are dropped on reading, the file opens, and an export writes no fraction (IMPS-764, EX-4)', () => {
    const read = documentFromMspdi(mspdiOf('2027-01-04T09:00:00.000'), currentDocument())
    if (!read.ok) throw new Error('premise: the file imports')
    const task = read.document.scheduleData.tasks?.find((one) => one.uid === 7)
    expect(task?.start).toBe('2027-01-04T09:00:00')
    expect(mspdiFromDocument(read.document, '2027-01-25T10:00:00').text).toContain('<Start>2027-01-04T09:00:00</Start>')
    expect(offsetDateRefusalOf(read.document, true)).toBeNull()
    const zoned = documentFromMspdi(mspdiOf('2027-01-04T09:00:00.000+09:00'), currentDocument())
    expect(zoned.ok ? zoned.document.scheduleData.tasks?.find((one) => one.uid === 7)?.start : null).toBe('2027-01-04T09:00:00')
  })
})
