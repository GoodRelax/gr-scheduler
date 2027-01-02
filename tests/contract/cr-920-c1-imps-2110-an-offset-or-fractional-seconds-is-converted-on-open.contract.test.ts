// File: cr-920-c1-imps-2110-an-offset-or-fractional-seconds-is-converted-on-open.contract.test: CR-920 C1 (IMPS-764, IMPS-2110, IV-14, FR-341, RS-112, BGQA111): an offset or fractional seconds in an opened file is converted to the document's time zone and told.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import { documentFromMspdi } from '../../src/adapter/document-codec/mspdi-codec'
import type { FileReading, FileStore } from '../../src/adapter/file-gateway/file-gateway'
import type { InputModifiers, KeyInput, PointerInput, PointerPhase } from '../../src/adapter/input-command-translator/input-command-translator'
import { datePlaceText, offsetDateLineNamed } from '../../src/adapter/screen-renderer/notifications'
import type { DisplayLanguage, ScreenPart, ScreenSurface, ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { instantOf, minuteOfClockText } from '../../src/entity/document-model/schedule/calendar-day'
import { scheduleDataZoneKeyOf, workingCalendarOf, workingSpansReader, zoneClockOf } from '../../src/entity/document-model/schedule/schedule'
import { withDateTimesConverted } from '../../src/framework/single-html-shell/document-open-flow'
import { frameLoop, type FrameEnvironment, type FrameLoop, type ScreenWiring } from '../../src/framework/single-html-shell/frame-loop'
import { GROUP_ID, documentOf, taskOf, visualOf } from './cr-606-stage'
import { bare, specTable } from './spec-table'
import { mspdiTask, mspdiText } from '../unit/cr-646-stage'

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

describe('the rows these cases are built from still read as quoted', () => {
  it('table T-233 holds RS-112 and RS-113 and the dictionary holds their slots', () => {
    const rows = specTable('T-233').rows.map((one) => one.id)
    expect(rows).toEqual(expect.arrayContaining(['RS-112', 'RS-113']))
    for (const slot of ['{count}', '{zone}', '{place}', '{value}', '{converted}']) expect(wordsOf('RS-112').text.en).toContain(slot)
    for (const slot of ['{fromZone}', '{zone}']) expect(wordsOf('RS-113').text.ja).toContain(slot)
  })
})

describe('IV-14: the strict reader names no instant for an unconverted text; a time-only column reads as before', () => {
  it.each(['2027-01-04T09:00:00+09:00', '2027-01-04T09:00:00Z', '2027-01-04T09:00:00.500', '2027-01-04T09:00+09:00'])('%s', (text) => {
    expect(instantOf(text)).toBeNull()
  })

  it('a working time 08:00:00+09:00 still reads as 08:00 (Reviewer F3)', () => {
    expect(minuteOfClockText('08:00:00+09:00')).toBe(480)
    expect(minuteOfClockText('17:00:00')).toBe(1020)
  })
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
  readonly calendarName?: string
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
    schedule.tasks = seed.tasks.map((one) => ({ ...template, ...one }))
  }
  if (seed.commentBoxes !== undefined) schedule.commentBoxes = seed.commentBoxes
  if (seed.highlightBoxes !== undefined) schedule.highlightBoxes = seed.highlightBoxes
  if (seed.baselineTasks !== undefined) schedule.baselineTasks = seed.baselineTasks
  if (seed.exceptions !== undefined) schedule.calendars[0] = { ...schedule.calendars[0], name: seed.calendarName ?? '標準', exceptions: seed.exceptions }
  if (seed.taskGroupNames !== undefined) {
    schedule.taskGroups = seed.taskGroupNames.map((name, index) => ({ ...schedule.taskGroups[0], id: `group-${index + 1}`, name }))
    schedule.taskGroupTree = schedule.taskGroups.map(({ id }: { id: string }) => ({ taskGroupId: id }))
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
  ({ uid: 12, name: 'Design', start, finish: '2027-01-29T17:00:00', ...extra })

// Why: an opened file is the document it lands in, so its values convert to its own time zone (IMPS-764).
/** @purity pure */
function openedAsItself(document: Document): ReturnType<typeof withDateTimesConverted> {
  const zone = scheduleDataZoneKeyOf(document.scheduleData)
  return withDateTimesConverted(document, zone, zoneClockOf(zone).offsetMinutes)
}

const convertedOf = (seed: FileSeed) => openedAsItself(fileDocument(seed) as unknown as Document)

/** @purity pure */
function toldOf(seed: FileSeed) {
  const told = convertedOf(seed).told
  if (told?.place == null) throw new Error('premise: the file holds a value to convert')
  return { ...told, place: told.place }
}

describe('IMPS-764 on open: every date and date-time column is converted to the time zone of the document', () => {
  it.each([
    ['+09:00', '2027-01-12T09:00:00-08:00', '2027-01-13T02:00:00'],
    ['+09:00', '2027-01-04T09:00:00+05:30', '2027-01-04T12:30:00'],
    ['+09:00', '2027-01-04T09:00:00Z', '2027-01-04T18:00:00'],
    ['+09:00', '2027-01-04T09:00:00+09:00', '2027-01-04T09:00:00'],
    ['+09:00', '2027-01-04T09:00:00+0900', '2027-01-04T09:00:00'],
    ['+09:00', '2027-01-04T09:00:00.500', '2027-01-04T09:00:00'],
    ['+09:00', '2027-01-04T09:00:00.500+05:30', '2027-01-04T12:30:00'],
    ['+05:30', '2027-01-04T09:00:00+09:00', '2027-01-04T05:30:00'],
    ['+05:30', '2027-01-04T09:00:00+0530', '2027-01-04T09:00:00'],
    ['+05:30', '2027-01-04T09:00:00.250Z', '2027-01-04T14:30:00'],
    ['-08:00', '2027-01-13T02:00:00+09:00', '2027-01-12T09:00:00'],
    ['-08:00', '2027-01-12T09:00:00-08:00', '2027-01-12T09:00:00'],
  ])('a document of UTC%s opens a start of %s as %s', (zone, value, converted) => {
    const read = convertedOf({ zone, tasks: [designWith(value)] })
    expect(read.document.scheduleData.tasks?.[0]?.start).toBe(converted)
    expect(read.count).toBe(1)
    expect(read.told).toMatchObject({ value, converted, zone: `UTC${zone}`, place: { entity: 'task', uid: 12, column: 'start' } })
  })

  it('every converted value is counted, and the first one of the input is the example', () => {
    const read = convertedOf({
      zone: '+09:00', project: { startDate: '2027-01-04T08:00:00Z' },
      tasks: [{ ...designWith('2027-01-05T09:00:00'), uid: 13, name: 'Fix', finish: '2027-01-13T18:00:00+05:30' }],
    })
    expect(read.document.scheduleData.project?.startDate).toBe('2027-01-04T17:00:00')
    expect(read.document.scheduleData.tasks?.[0]?.finish).toBe('2027-01-13T21:30:00')
    expect(read.count).toBe(2)
    expect(read.told).toMatchObject({ value: '2027-01-04T08:00:00Z', converted: '2027-01-04T17:00:00', place: { entity: 'project', column: 'startDate' } })
  })

  it('a date and an exception day keep their day', () => {
    const read = convertedOf({
      zone: '+09:00', calendarName: 'Standard', taskGroupNames: ['Design', 'Test'],
      highlightBoxes: [{ id: 'h1', style: {}, firstDay: '2027-01-12-08:00', lastDay: '2027-01-15', firstTaskGroupId: 'group-1', lastTaskGroupId: 'group-2' }],
      exceptions: [{ name: 'MLK Day', fromDate: '2027-01-18T00:00:00-08:00', toDate: '2027-01-18T23:59:00-08:00', dayWorking: false, type: 1 }],
    })
    expect(read.document.scheduleData.highlightBoxes?.[0]?.firstDay).toBe('2027-01-12')
    const exception = read.document.scheduleData.calendars?.[0]?.exceptions?.[0]
    expect([exception?.fromDate, exception?.toDate]).toEqual(['2027-01-18T00:00:00', '2027-01-18T23:59:00'])
    expect(read.count).toBe(3)
  })

  it('a value no conversion reads stays for IV-14, and a file with nothing to convert comes back as it is', () => {
    for (const value of ['2027-01-04T09:00:00+25:00', '2027-01-04T09:00:00z', '2027-01-04T09:00+09:00', '2026-01-05T8:00:00Z']) {
      const read = convertedOf({ zone: '+09:00', tasks: [designWith(value)] })
      expect([read.count, read.told, read.document.scheduleData.tasks?.[0]?.start]).toEqual([0, null, value])
    }
    const plain = fileDocument({ zone: '+09:00', tasks: [designWith('2027-01-04T09:00:00')] }) as unknown as Document
    expect(openedAsItself(plain).document).toBe(plain)
  })

  it('a working time with an offset is no date-time column and stays as written', () => {
    const read = convertedOf({ zone: '+09:00', workingTimes: [{ fromTime: '08:00:00+09:00', toTime: '17:00:00' }] })
    expect(read.count).toBe(0)
    const schedule = read.document.scheduleData
    const monday = Math.floor((instantOf('2027-01-04') ?? 0) / 1440)
    expect(workingSpansReader(workingCalendarOf(schedule))(monday)).toEqual([{ from: 480, to: 1020 }])
  })

  it('the file read is left as it was', () => {
    const file = fileDocument({ zone: '+09:00', tasks: [designWith('2027-01-12T09:00:00-08:00')] }) as unknown as Document
    const before = structuredClone(file)
    openedAsItself(file)
    expect(file).toEqual(before)
  })
})

describe('IMPS-2110: the place of the first converted value is told in words the person finds in the file', () => {
  it('a task: タスク「基本設計」（UID 12）の予定開始日 / the Planned Start of the task "Basic Design" (UID 12)', () => {
    const told = toldOf({ zone: '+09:00', tasks: [{ ...designWith('2027-01-04T09:00:00+09:00'), name: '基本設計' }] })
    expect(datePlaceText(told!.place, 'ja')).toBe('タスク「基本設計」（UID 12）の予定開始日')
    const english = toldOf({ zone: '+09:00', tasks: [{ ...designWith('2027-01-04T09:00:00+09:00'), name: 'Basic Design' }] })
    expect(datePlaceText(english!.place, 'en')).toBe('the Planned Start of the task "Basic Design" (UID 12)')
  })

  it('a project: プロジェクトの開始日 / the start date of the project', () => {
    const told = toldOf({ zone: '+09:00', project: { startDate: '2027-01-04T08:00:00Z' } })
    expect(datePlaceText(told!.place, 'ja')).toBe('プロジェクトの開始日')
    expect(datePlaceText(told!.place, 'en')).toBe('the start date of the project')
  })

  it('a comment box: コメントボックス「レビュー待ち」の線先の日時 / the Leader Target date of the Comment Box "Waiting for review"', () => {
    const box = (text: string) => ({
      id: 'c1', text, style: {}, bodyOffsetPx: { x: 0, y: 0 },
      leaderTarget: { type: 'freePoint', dateTime: '2027-01-04T09:00:00+09:00', taskGroupId: FILE_GROUP_ID, taskGroupTopOffsetPercent: 50 },
    })
    const ja = toldOf({ zone: '+09:00', commentBoxes: [box('レビュー待ち')] })
    expect(datePlaceText(ja!.place, 'ja')).toBe('コメントボックス「レビュー待ち」の線先の日時')
    const en = toldOf({ zone: '+09:00', commentBoxes: [box('Waiting for review')] })
    expect(datePlaceText(en!.place, 'en')).toBe('the Leader Target date of the Comment Box "Waiting for review"')
    const long = toldOf({ zone: '+09:00', commentBoxes: [box('一二三四五六七八九十一二三四五六七八九十あいう')] })
    expect(long!.place.name).toBe('一二三四五六七八九十一二三四五六七八九十')
  })

  it('the project status date and creation date (BGQA111)', () => {
    const status = toldOf({ zone: '+09:00', project: { statusDate: '2027-01-15T17:00:00+09:00' } })
    expect(datePlaceText(status!.place, 'ja')).toBe('プロジェクトの基準日')
    expect(datePlaceText(status!.place, 'en')).toBe('the Status Date of the project')
    const created = toldOf({ zone: '+09:00', project: { creationDate: '2027-01-01T10:00:00.5' } })
    expect(datePlaceText(created!.place, 'ja')).toBe('プロジェクトの作成日')
    expect(datePlaceText(created!.place, 'en')).toBe('the creation date of the project')
  })

  it('a task stop (BGQA111): 実績最終日 / the Actual Stop', () => {
    const told = toldOf({ zone: '+09:00', tasks: [{ ...designWith('2027-01-04T09:00:00'), name: 'Basic Design', actualStop: '2027-01-06T17:00:00Z' }] })
    expect(datePlaceText(told!.place, 'en')).toBe('the Actual Stop of the task "Basic Design" (UID 12)')
    expect(datePlaceText(told!.place, 'ja')).toBe('タスク「Basic Design」（UID 12）の実績最終日')
  })

  it('a baseline task: 前回予定のタスク「基本設計」（UID 12）の予定開始日 / the Planned Finish of the Baseline task', () => {
    const start = toldOf({ zone: '+09:00', baselineTasks: [{ uid: 12, name: '基本設計', start: '2027-01-04T09:00:00+09:00', finish: '2027-01-08T17:00:00' }] })
    expect(datePlaceText(start!.place, 'ja')).toBe('前回予定のタスク「基本設計」（UID 12）の予定開始日')
    const finish = toldOf({ zone: '+09:00', baselineTasks: [{ uid: 12, name: 'Basic Design', start: '2027-01-04T09:00:00', finish: '2027-01-08T17:00:00Z' }] })
    expect(datePlaceText(finish!.place, 'en')).toBe('the Planned Finish of the Baseline task "Basic Design" (UID 12)')
  })

  it('an exception day with a name, and one without a name told by its order in the calendar (BGQA111)', () => {
    const named = toldOf({ zone: '+09:00', exceptions: [{ name: '年末年始', fromDate: '2027-12-29T00:00:00+09:00', toDate: '2028-01-03T23:59:00', dayWorking: false, type: 1 }] })
    expect(datePlaceText(named!.place, 'ja')).toBe('カレンダー「標準」（UID 1）の例外日「年末年始」の始まりの日')
    const english = toldOf({ zone: '+09:00', exceptions: [{ name: 'New Year', fromDate: '2027-12-29T00:00:00', toDate: '2028-01-03T23:59:00Z', dayWorking: false, type: 1 }] })
    expect(datePlaceText(english!.place, 'en')).toBe('the Finish of the Exception Day "New Year" in the calendar "標準" (UID 1)')
    expect(datePlaceText(english!.place, 'ja')).toBe('カレンダー「標準」（UID 1）の例外日「New Year」の終わりの日')
    const plain = { fromDate: '2027-05-03T00:00:00', toDate: '2027-05-03T23:59:00', dayWorking: false, type: 1 }
    const third = toldOf({ zone: '+09:00', exceptions: [plain, { ...plain, fromDate: '2027-05-04T00:00:00', toDate: '2027-05-04T23:59:00' }, { ...plain, fromDate: '2027-05-05T00:00:00Z', toDate: '2027-05-05T23:59:00' }] })
    expect(datePlaceText(third!.place, 'ja')).toBe('カレンダー「標準」（UID 1）の 3 番目の例外日の始まりの日')
    expect(datePlaceText(third!.place, 'en')).toBe('the Start of Exception Day 3 in the calendar "標準" (UID 1)')
    const thirdFinish = toldOf({ zone: '+09:00', exceptions: [plain, plain, { ...plain, toDate: '2027-05-05T23:59:00-08:00' }] })
    expect(datePlaceText(thirdFinish!.place, 'ja')).toBe('カレンダー「標準」（UID 1）の 3 番目の例外日の終わりの日')
    expect(datePlaceText(thirdFinish!.place, 'en')).toBe('the Finish of Exception Day 3 in the calendar "標準" (UID 1)')
  })

  it('a highlight box is told by the task groups it covers (BGQA111)', () => {
    const box = (first: string, last: string, firstDay: string, lastDay: string) => ({
      id: 'h1', style: {}, firstDay, lastDay, firstTaskGroupId: first, lastTaskGroupId: last,
    })
    const groups = { taskGroupNames: ['設計', '試験'] }
    const range = toldOf({ zone: '+09:00', ...groups, highlightBoxes: [box('group-1', 'group-2', '2027-01-04+09:00', '2027-01-08')] })
    expect(datePlaceText(range!.place, 'ja')).toBe('タスクグループ「設計」から「試験」までを覆うハイライトボックスの最初の日')
    expect(datePlaceText(range!.place, 'en')).toBe('the First Day of the Highlight Box over the task groups "設計" to "試験"')
    const one = toldOf({ zone: '+09:00', ...groups, highlightBoxes: [box('group-1', 'group-1', '2027-01-04', '2027-01-08Z')] })
    expect(datePlaceText(one!.place, 'ja')).toBe('タスクグループ「設計」を覆うハイライトボックスの最後の日')
    expect(datePlaceText(one!.place, 'en')).toBe('the Last Day of the Highlight Box over the task group "設計"')
  })

  it('a milestone is named by the one date field its properties panel shows', () => {
    const told = toldOf({ zone: '+09:00', tasks: [{ ...designWith('2027-01-04T09:00:00Z'), finish: '2027-01-04T09:00:00', milestone: true }] })
    expect(datePlaceText(told!.place, 'ja')).toBe('タスク「Design」（UID 12）の予定日')
  })

  it('the words of RS-112 tell the count, the zone, the place, the value and the converted value; a brace in a name is no slot', () => {
    const read = convertedOf({ zone: '+09:00', tasks: [{ ...designWith('2027-01-12T09:00:00-08:00'), name: '結合テスト' }] })
    expect(notification(read, 'ja').text).toBe(
      '時差か小数秒の付いた日時 1 個を、文書のタイムゾーン（UTC+09:00）の時刻に直しました。例: タスク「結合テスト」（UID 12）の予定開始日 2027-01-12T09:00:00-08:00 → 2027-01-13T02:00:00',
    )
    expect(notification(read, 'ja').nextSteps).toEqual(['保存すると、直した時刻を時差なしで書きます。元のファイルは変わりません'])
    const braced = convertedOf({ zone: '+09:00', tasks: [{ ...designWith('2027-01-04T09:00:00.500'), name: '{value}' }] })
    expect(notification(braced, 'en').text).toBe(
      'GRS converted 1 date-times with a time zone offset or fractional seconds to the time zone of the document (UTC+09:00). Example: the Planned Start of the task "{value}" (UID 12) 2027-01-04T09:00:00.500 → 2027-01-04T09:00:00',
    )
  })
})

// Why: RS-112 is a line of the Import Report Dialog (NT-5), filled from the values its count carries (insertedValues).
/** @purity pure */
function notification(read: ReturnType<typeof withDateTimesConverted>, language: DisplayLanguage): { readonly text: string; readonly nextSteps: readonly string[] } {
  const words = wordsOf('RS-112')
  const line = offsetDateLineNamed({ reason: 'RS-112', count: read.count, text: words.text[language] }, read.told, language)
  return { text: line.text, nextSteps: [words.nextStep[language]] }
}

const SCREEN: FrameEnvironment = { width: 1000, height: 700, appHeaderHeight: 56, scrollbarThickness: 8 }
const T_103 = specTable('T-103')
const T_036 = specTable('T-036')
const partNameOf = (id: string): string => bare(T_103.rows.find((one) => one.id === id)?.by['確定名（英）'] ?? '')
const OPEN_CHOOSER = partNameOf('U-56')
const CONFIRMATION = partNameOf('U-55')
const IMPORT_LIMITATIONS = partNameOf('U-72')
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
    part: part['part'], entry: part['entry'] ?? null, format: null, taskGroupId: null, resourceUid: null, dividerPanel: null, notificationDismissKey: null,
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
  if (stage.last().openModal?.surface === IMPORT_LIMITATIONS) {
    press(stage, { part: IMPORT_LIMITATIONS, confirmationAnswer: 'proceed' })
    await settle()
    stage.runFrames()
  }
  press(stage, { part: OPEN_CHOOSER, entry: 'IC-71' })
  await settle()
  stage.runFrames()
  press(stage, { part: CONFIRMATION, confirmationAnswer: 'proceed' })
  await settle()
  stage.runFrames()
}

// Why: RS-112 is an Import Report Dialog line (NT-5, U-62) once the file has landed, and a notification before.
const toldTexts = (view: ScreenView): string => {
  const lines: string[] = view.notifications.map((one) => [one.text, ...one.nextSteps].join('\n'))
  const walk = (value: unknown): void => {
    if (value === null || typeof value !== 'object') return
    const row = value as Record<string, unknown>
    if (Array.isArray(row['reportLines'])) for (const line of row['reportLines'] as { text: string; nextStep: string }[]) lines.push(line.text, line.nextStep)
    for (const inner of Object.values(row)) walk(inner)
  }
  walk(view)
  return lines.join('\n')
}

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

const taskNamed = (stage: Stage, name: string) => stage.loop.document().scheduleData.tasks?.find((one) => one.name === name)

const rs112 = (place: string, value: string, converted: string, count = 1): string =>
  `GRS converted ${count} date-times with a time zone offset or fractional seconds to the time zone of the document (UTC+09:00). Example: ${place} ${value} → ${converted}`

/** @purity non-pure */
async function opened(seed: FileSeed, language: DisplayLanguage = 'en'): Promise<Stage> {
  const stage = stageOf(language)
  await handOverFile(stage, fileText(seed), 'incoming.json')
  await openThrough(stage)
  return stage
}

describe('IMPS-2110 end to end: GRS opens a GRS JSON with the values converted and tells RS-112', () => {
  it.each([
    ['2027-01-12T09:00:00-08:00', '2027-01-13T02:00:00'],
    ['2027-01-04T09:00:00+05:30', '2027-01-04T12:30:00'],
    ['2027-01-04T09:00:00Z', '2027-01-04T18:00:00'],
    ['2027-01-04T09:00:00+09:00', '2027-01-04T09:00:00'],
    ['2027-01-04T09:00:00+0900', '2027-01-04T09:00:00'],
    ['2027-01-04T09:00:00.500', '2027-01-04T09:00:00'],
    ['2027-01-04T09:00:00.500+05:30', '2027-01-04T12:30:00'],
  ])('a start of %s opens as %s', async (value, converted) => {
    const stage = await opened({ zone: '+09:00', tasks: [{ ...designWith(value), name: 'Integration Test' }] })
    expect(taskNamed(stage, 'Integration Test')?.start).toBe(converted)
    expect(toldTexts(stage.last())).toContain(rs112('the Planned Start of the task "Integration Test" (UID 12)', value, converted))
  })

  it('two converted values are counted, and the project start date is the example', async () => {
    const stage = await opened({
      zone: '+09:00', project: { startDate: '2027-01-04T08:00:00Z' },
      tasks: [{ ...designWith('2027-01-05T09:00:00'), uid: 13, name: 'Fix', finish: '2027-01-13T18:00:00+05:30' }],
    })
    expect(stage.loop.document().scheduleData.project?.startDate).toBe('2027-01-04T17:00:00')
    expect(taskNamed(stage, 'Fix')?.finish).toBe('2027-01-13T21:30:00')
    expect(toldTexts(stage.last())).toContain(rs112('the start date of the project', '2027-01-04T08:00:00Z', '2027-01-04T17:00:00', 2))
  })

  it('the Japanese words', async () => {
    const stage = await opened({ zone: '+09:00', tasks: [{ ...designWith('2027-01-12T09:00:00-08:00'), name: '結合テスト' }] }, 'ja')
    expect(toldTexts(stage.last())).toContain('例: タスク「結合テスト」（UID 12）の予定開始日 2027-01-12T09:00:00-08:00 → 2027-01-13T02:00:00')
    expect(toldTexts(stage.last())).toContain('保存すると、直した時刻を時差なしで書きます。元のファイルは変わりません')
  })

  it('a document of UTC+05:30 (India) and one of UTC-08:00 (the United States) convert to their own time zone', async () => {
    const india = await opened({ zone: '+05:30', tasks: [designWith('2027-01-13T09:00:00+09:00')] })
    expect(taskNamed(india, 'Design')?.start).toBe('2027-01-13T05:30:00')
    expect(toldTexts(india.last())).toContain('to the time zone of the document (UTC+05:30)')
    const states = await opened({ zone: '-08:00', tasks: [designWith('2027-01-13T02:00:00+09:00')] })
    expect(taskNamed(states, 'Design')?.start).toBe('2027-01-12T09:00:00')
  })

  it.each([
    '2027-01-04T09:00:00+25:00', '2027-01-04T09:00:00+09:60', '2027-01-04T09:00:00+14:30', '2027-01-04T09:00:00z',
    '2027-01-04T09:00+09:00', '2026-01-05T8:00:00Z', 'next Monday',
  ])('a start of %s is no value, so the task drops under RS-50 and RS-112 is not told', async (start) => {
    const stage = await opened({ zone: '+09:00', tasks: [designWith(start), { ...designWith('2027-01-04T09:00:00'), uid: 13, name: 'Build' }] })
    expect(stage.loop.document().scheduleData.tasks?.map((one) => one.name)).toEqual(['Build'])
    expect(namesUnderRs50(stage.last())).toContain('Design')
    expect(stage.last().notifications.some((one) => one.raisedNotifications.some((raised) => raised.reason === 'RS-112'))).toBe(false)
  })
})

describe('IMPS-764 for MSPDI: the codec keeps the text as written and the opening converts it', () => {
  // Why: an opened MSPDI takes the system time zone (FR-156, IMPS-745), so the machine stands in UTC+09:00 here.
  beforeEach(() => void vi.spyOn(Date.prototype, 'getTimezoneOffset').mockReturnValue(-540))
  afterEach(() => vi.restoreAllMocks())

  const xml = mspdiText({ tasks: mspdiTask(12, '2027-01-04T09:00:00+05:30', '2027-01-04T18:00:00.000') })

  it('documentFromMspdi holds the start and the finish as the file writes them', () => {
    const read = documentFromMspdi(xml, currentDocument())
    const task = read.ok ? read.document.scheduleData.tasks?.find((one) => one.uid === 12) : undefined
    expect([task?.start, task?.finish]).toEqual(['2027-01-04T09:00:00+05:30', '2027-01-04T18:00:00.000'])
  })

  it('the opened task starts at 12:30 and finishes at 18:00, and RS-112 counts 2 with the value as written', async () => {
    const stage = stageOf('en')
    await handOverFile(stage, xml, 'master.xml')
    await openThrough(stage)
    const task = stage.loop.document().scheduleData.tasks?.find((one) => one.uid === 12)
    expect([task?.start, task?.finish]).toEqual(['2027-01-04T12:30:00', '2027-01-04T18:00:00'])
    expect(toldTexts(stage.last())).toContain(rs112('the Planned Start of the task "M12" (UID 12)', '2027-01-04T09:00:00+05:30', '2027-01-04T12:30:00', 2))
  })
})
