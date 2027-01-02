// File: dfc-507-go-3-go-4-a-finished-actual-finish-follows-the-grab.test: DFC-507: GO-3 and GO-4 of table T-245 (FR-103) move actualFinish on a finished Task or milestone.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import {
  commandFromFieldCommit,
  type HumanInput,
  type InputContext,
  type InputModifiers,
  type PointerInput,
  type PointerPhase,
} from '../../src/adapter/input-command-translator/input-command-translator'
import type {
  FieldCommit,
  ScreenPart,
  ScreenSurface,
} from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { blankTaskStyle, textOfDay, type Task } from '../../src/entity/document-model/schedule/schedule'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { emptyScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { settingNumber } from '../fixtures/setting-number'
import type {
  BarGeometry,
  Point,
  TaskGeometry,
} from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { dateAtX } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import {
  frameLoop,
  type FrameEnvironment,
  type FrameLoop,
  type ScreenWiring,
} from '../../src/framework/single-html-shell/frame-loop'
import {
  NOT_STORED_ZOOM_BOUNDS,
  editTask,
  type DocumentCommand,
  type TaskCommand,
} from '../../src/use-case/edit-document/edit-document'
import { bare, specTable, unbroken } from './spec-table'
import { validateDocument } from '../fixtures/grs-document'
import { DEFAULT_DISPLAY_RATIO } from '../fixtures/display-scale'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'
import { SETTINGS_CONSTANTS, SETTINGS_DEFAULTS } from '../../src/entity/document-model/document-settings/document-settings'

const DEFAULT_TASK_GROUP_NAME_FIXTURE = 'fixture default task group name'

const REQUIREMENTS = unbroken(
  readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'),
)

const FR_011_RIGHT_END_IS_A_POSITION =
  '時刻を表示しない（`FR-158`）間、`GRS` は、実績バーの右端を、実績の終わりの日時の印の位置（`FR-054` の 表 T-606 の `IMPS-2360`）にすること。'

const FR_011_MILESTONE_READING =
  '`GRS` は、マイルストーンの実績の終了日を、`actualStart` と同じ日にすること（`IMPS-407`・`IMPS-408` の読みをマイルストーンに当てない）。'

const FR_011_NOT_THE_FINISH_DAY = '`GRS` は、実績の終了日を、実績の最後の日そのものにすること（実績バーの右端は位置であって終了日ではなく、`GRS` は右端を終了日と読まない）。'

const FR_011_PANEL_IS_ANOTHER_FACE =
  '`GRS` は、画面上で直接掴んで実績の日付を書き込む経路（全数は表 T-023d が持つ）のほかの直接操作で、実績の日付を変えないこと（プロパティパネル（`FR-006` の 表 T-016）と `Agent API`（`FR-028`）は値として編集する別の面であり、`IMPS-429` の対象ではない）。'

const FR_006_STATEMENT =
  'プロパティパネルが選択を出している間、`GRS` は、表 T-016 の項目のうち表 T-016 が読み取り専用と記した項目を除く項目を、プロパティパネルで編集できるようにすること。'

// Spec: GO-3
const GO_3_WHICH_COLUMN =
  '作成者が実績の終了を離したとき、`GRS` は、離した位置の日時を、完了（`PA-5`）なら `actualFinish` に、進行中または中断中（`PA-2` 〜 `PA-4`）なら `actualStop` に置くこと。'

// Spec: GO-4
const GO_4_LAST_DAY = '作成者が実績のマイルストーンを離したとき、`GRS` は、離した位置の同じ日時を `actualStart` と `actualFinish` に置くこと（`PA-5`、`S-130`）。'

const T_245 = specTable('T-245')
const T_021A = specTable('T-021a')
const T_016 = specTable('T-016')

const rowCells = (table: ReturnType<typeof specTable>, id: string): string => {
  const found = table.rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table.id} has no row ${id}`)
  return found.cells.join(' | ')
}

const TEMPLATE = JSON.parse(
  readRepoFile(
    join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'),
    'utf8',
  ),
) as Record<string, unknown>

const TASK_GROUP_A = '5b000000-0000-4000-8000-000000000001'
const TASK_GROUP_B = '5b000000-0000-4000-8000-000000000002'
const TASK_GROUP_C = '5b000000-0000-4000-8000-000000000003'

const FINISHED_UID = 1
const FINISHED_MILESTONE_UID = 2
const RUNNING_UID = 3

const day = (d: number): string => `2026-04-${String(d).padStart(2, '0')}T00:00:00`
// Why: an end is written at the day's close (WT-2, WT-4); at 00:00 FR-054 reads it as the day before (RV-1, RV-6).
const endOfDay = (d: number): string => `2026-04-${String(d).padStart(2, '0')}T17:00:00`

const dayPart = (value: string | null | undefined): string => {
  if (value === null || value === undefined) throw new Error('the column this case reads holds nothing')
  return value.slice(0, 10)
}

const S_91 = settingNumber('S-257')

// Why: a fixture task is a root task with the default style of its kind, in the task group it names.
function task(over: Omit<Partial<Task>, 'grs'> & { readonly uid: number }, taskGroupId: string): Task {
  return {
    siblingIndex: over.uid - 1,
    milestone: false,
    ...over,
    grs: { style: blankTaskStyle(over.milestone === true), taskGroupId },
  } as Task
}

const group = (id: string, order: number, label: string): unknown => ({
  id,
  name: label,
  siblingIndex: order,
  style: { color: { type: 'theme' } },
})

function fixtureDocument(): Document {
  const template = structuredClone(TEMPLATE) as any
  const { statusDate: _statusDate, ...project } = template.scheduleData.project
  return {
    '$schema': template['$schema'],
    grsJsonVersion: template.grsJsonVersion,
    documentStamp: structuredClone(template.documentStamp),
    documentSettings: {
      ...structuredClone(template.documentSettings),
      dayWidthPx: (SETTINGS_DEFAULTS['dayWidthPx'] as number) * (20 / DEFAULT_DISPLAY_RATIO / SETTINGS_CONSTANTS.pxPerDayAt1x),
      scrollPosition: {
        type: 'fixed',
        leftEdgeDay: day(1).slice(0, 10),
        leftEdgeDayOffsetPercent: 0,
        topEdgeTaskGroupId: TASK_GROUP_A,
        topEdgeTaskGroupOffsetPercent: 0,
      },
    },
    scheduleData: {
      scheduleDataTimeZone: structuredClone(template.scheduleData.scheduleDataTimeZone),
      highestIssuedUid: 100,
      project,
      calendars: structuredClone(template.scheduleData.calendars),
      tasks: [
        task(
          {
            uid: FINISHED_UID,
            name: 'Alpha',
            start: day(6),
            finish: endOfDay(24),
            actualStart: day(9),
            actualFinish: endOfDay(14),
          },
          TASK_GROUP_A,
        ),
        task(
          {
            uid: FINISHED_MILESTONE_UID,
            name: 'Beta',
            // Why: a milestone's start side is its finish side (WT-5, CR-940), so its days are held at the day's close.
            start: endOfDay(13),
            finish: endOfDay(13),
            milestone: true,
            actualStart: endOfDay(17),
            actualFinish: endOfDay(17),
          },
          TASK_GROUP_B,
        ),
        task(
          {
            uid: RUNNING_UID,
            name: 'Gamma',
            start: day(6),
            finish: endOfDay(24),
            actualStart: day(9),
            actualStop: endOfDay(14),
          },
          TASK_GROUP_C,
        ),
      ],
      taskGroups: [group(TASK_GROUP_A, 0, 'A'), group(TASK_GROUP_B, 1, 'B'), group(TASK_GROUP_C, 2, 'C')],
    },
  } as unknown as Document
}

// Spec: FR-011, T-019
function lastDayOf(one: Task): string {
  return dayPart(one.actualFinish ?? one.actualStop)
}

const SCREEN: FrameEnvironment = { width: 1200, height: 700, appHeaderHeight: 0, scrollbarThickness: 0 }

const realRaf = (globalThis as any).requestAnimationFrame

function host(): { readonly surface: { showBeneathPicture(picture: unknown, shift: unknown): void }; runAnimationFrames(): void } {
  const waiting: ((time: number) => void)[] = []
  let handle = 0
  ;(globalThis as any).requestAnimationFrame = (callback: (time: number) => void): number => {
    waiting.push(callback)
    return ++handle
  }
  return {
    surface: { showBeneathPicture: () => undefined },
    runAnimationFrames: () => {
      for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
        for (const callback of waiting.splice(0, waiting.length)) callback(turn)
      }
      expect(waiting.length, 'the loop kept asking for animation frames').toBe(0)
    },
  }
}

function screenPane(): ScreenWiring {
  const surface: ScreenSurface = {
    showScreenView: () => undefined,
    readFieldCommit: () => null,
    readScreenPartAt: (): ScreenPart | null => null,
  }
  return { surface, language: 'en' }
}

afterEach(() => {
  if (realRaf === undefined) delete (globalThis as any).requestAnimationFrame
  else (globalThis as any).requestAnimationFrame = realRaf
})

const NO_MODIFIERS: InputModifiers = { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false }

const pointer = (phase: PointerPhase, x: number, y: number): PointerInput => ({
  kind: 'pointer',
  phase,
  button: 'left',
  x,
  y,
  modifiers: { ...NO_MODIFIERS },
  clickCount: 1,
})

interface Stage {
  readonly loop: FrameLoop
  send(input: HumanInput): void
}

function stage(): Stage {
  const pen = host()
  const loop = frameLoop(pen.surface as any, fixtureDocument(), SCREEN, screenPane())
  const send = (input: HumanInput): void => {
    loop.receiveInput(input)
    pen.runAnimationFrames()
  }
  pen.runAnimationFrames()
  return { loop, send }
}

const frameOf = (loop: FrameLoop) => {
  const values = loop.current()
  if (values === null) throw new Error('the loop has run no frame')
  return values
}

const taskOf = (loop: FrameLoop, uid: number): Task => {
  const found = (loop.document().scheduleData.tasks ?? []).find((one) => one.uid === uid)
  if (found === undefined) throw new Error(`the document has no Task ${uid}`)
  return found
}

const pxPerDay = (loop: FrameLoop): number => frameOf(loop).layout.pxPerDay

const drawnTask = (loop: FrameLoop, uid: number): TaskGeometry => {
  const found = frameOf(loop).geometry.tasks.find((one) => one.taskUid === uid)
  if (found === undefined) throw new Error(`Task ${uid} is not in this frame`)
  return found
}

interface Box {
  readonly x0: number
  readonly x1: number
  readonly y0: number
  readonly y1: number
}

function actualBox(loop: FrameLoop, uid: number): Box {
  const bar: BarGeometry | null = drawnTask(loop, uid).actual
  if (bar === null) throw new Error(`Task ${uid}'s actual figure is not drawn`)
  const points: readonly Point[] =
    bar.form === 'outline'
      ? bar.points
      : [bar.from, bar.to, ...(bar.head ?? []), ...bar.dots.map((one) => one.at)]
  const xs = points.map((one) => one.x)
  const ys = points.map((one) => one.y)
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }
}

const midY = (box: Box): number => (box.y0 + box.y1) / 2
const midX = (box: Box): number => (box.x0 + box.x1) / 2

const dayUnder = (loop: FrameLoop, x: number): string => {
  const found = dateAtX(frameOf(loop).layout, x)
  if (found === null) throw new Error('the frame drew no time axis under that point')
  return dayPart(textOfDay(found))
}

function grab(built: Stage, at: Point, releaseX: number): void {
  built.send(pointer('down', at.x, at.y))
  built.send(pointer('move', releaseX, at.y))
  built.send(pointer('up', releaseX, at.y))
}

// Spec: GA-4
function actualEndReleasedAt(uid: number, k: number): { readonly released: string; readonly before: Task; readonly after: Task } {
  const built = stage()
  const before = structuredClone(taskOf(built.loop, uid))
  const actual = actualBox(built.loop, uid)
  const releaseX = actual.x1 + (k + 0.5) * pxPerDay(built.loop)
  const released = dayUnder(built.loop, releaseX)
  grab(built, { x: actual.x1 - S_91 / 2, y: midY(actual) }, releaseX)
  return { released, before, after: taskOf(built.loop, uid) }
}

// Spec: GA-3
function actualStartReleasedAt(uid: number, k: number): { readonly before: Task; readonly after: Task } {
  const built = stage()
  const before = structuredClone(taskOf(built.loop, uid))
  const actual = actualBox(built.loop, uid)
  const releaseX = actual.x0 + (k + 0.5) * pxPerDay(built.loop)
  grab(built, { x: actual.x0 + S_91 / 2, y: midY(actual) }, releaseX)
  return { before, after: taskOf(built.loop, uid) }
}

// Spec: GA-16
function milestoneReleasedAt(k: number): { readonly released: string; readonly before: Task; readonly after: Task } {
  const built = stage()
  const before = structuredClone(taskOf(built.loop, FINISHED_MILESTONE_UID))
  const figure = actualBox(built.loop, FINISHED_MILESTONE_UID)
  const releaseX = midX(figure) + (k + 0.25) * pxPerDay(built.loop)
  const released = dayUnder(built.loop, releaseX)
  grab(built, { x: midX(figure), y: midY(figure) }, releaseX)
  return { released, before, after: taskOf(built.loop, FINISHED_MILESTONE_UID) }
}

describe('DFC-507 -- the manuscript this file is driven by', () => {
  it('GO-3: the released instant goes to actualFinish or actualStop according to the state', () => {
    const go3 = rowCells(T_245, 'GO-3')
    expect(go3).toContain(GO_3_WHICH_COLUMN)
    expect(go3).toContain('作成者が非稼働日に実績の終了を置いたときも、`GRS` は、離した日を実績の最後の日とすること。')
    expect(go3).toContain('時刻を表示しない間、`GRS` は、実績バーの右端を `IMPS-396` に従って描くこと。')
    expect(go3).toContain('`GRS` は、実績の長さと床を `FR-011` に従って求めること。')
  })

  it('GO-4: a milestone moves actualStart and actualFinish to the same instant', () => {
    expect(rowCells(T_245, 'GO-4')).toContain(GO_4_LAST_DAY)
  })

  it('PV-2 and FR-011 still read actualFinish as the last day, not the right end, and a milestone finish as its start', () => {
    // Spec: PV-2, IMPS-395, IMPS-408
    expect(rowCells(T_021A, 'PV-2')).toContain('`GRS` は、`actualStart` を保ち、変更前の `actualStop` を `actualFinish` とする `PA-5` の組み合わせを 1 回の置き換えで記録すること。')
    expect(rowCells(T_021A, 'PV-2')).toContain('`GRS` は実績バーの両端を動かさないこと。')
    expect(REQUIREMENTS).toContain('タスクが完了している間、`GRS` は実績の最後の日に `actualFinish` を使うこと。')
    expect(REQUIREMENTS).toContain(FR_011_RIGHT_END_IS_A_POSITION)
    expect(REQUIREMENTS).toContain(FR_011_MILESTONE_READING)
    expect(REQUIREMENTS).toContain(FR_011_NOT_THE_FINISH_DAY)
  })

  it('FR-006 and PR-6 still let a person type `actualFinish`, and FR-011 still exempts that face', () => {
    expect(REQUIREMENTS).toContain(FR_006_STATEMENT)
    expect(REQUIREMENTS).toContain(FR_011_PANEL_IS_ANOTHER_FACE)
    const pr6 = T_016.rows.find((one) => one.id === 'PR-6')
    expect(pr6?.cells.map(bare)).toContain('actualFinish')
    expect(pr6?.cells.some((cell) => cell.includes('読み取り専用'))).toBe(false)
  })
})

describe('the fixture these cases stand on', () => {
  it('is a `GRS JSON` document', () => {
    expect(validateDocument(grsJsonFileOf(fixtureDocument())).errors).toEqual([])
  })

  it('holds the finished last days in actualFinish (Tue 14; the milestone Fri 17) and the running one in stop', () => {
    const built = stage()
    const finished = taskOf(built.loop, FINISHED_UID)
    const milestone = taskOf(built.loop, FINISHED_MILESTONE_UID)
    expect(lastDayOf(finished)).toBe('2026-04-14')
    expect(finished.actualStop).toBeUndefined()
    expect(dayPart(milestone.actualFinish)).toBe(dayPart(milestone.actualStart))
    expect(taskOf(built.loop, RUNNING_UID).actualFinish).toBeUndefined()
  })
})

describe('table T-245 GO-3 -- a finished Task, its actual end grabbed', () => {
  it('lengthened: `actualFinish` is the released day', () => {
    const { released, before, after } = actualEndReleasedAt(FINISHED_UID, 5)
    expect(released, 'premise').toBe('2026-04-20')
    expect(after.actualStop, 'GO-3: a finished Task holds its last day in actualFinish, not stop').toBeUndefined()
    expect(dayPart(after.actualFinish), GO_3_WHICH_COLUMN).toBe(released)
    expect(dayPart(after.actualFinish)).not.toBe(dayPart(before.actualFinish))
  })

  it('shortened: `actualFinish` is the released day', () => {
    const { released, before, after } = actualEndReleasedAt(FINISHED_UID, -2)
    expect(released, 'premise').toBe('2026-04-13')
    expect(dayPart(after.actualFinish) < dayPart(before.actualFinish), 'premise: the grab did land').toBe(true)
    expect(dayPart(after.actualFinish), GO_3_WHICH_COLUMN).toBe(released)
  })

  it('stays finished: `actualStart` stands, `actualFinish` is not emptied, `isSuspended` stays absent', () => {
    const { before, after } = actualEndReleasedAt(FINISHED_UID, 5)
    expect(after.actualStart, 'GO-3 据え置く値: `actualStart`').toBe(before.actualStart)
    expect(after.actualFinish).not.toBeUndefined()
    expect(after.isSuspended).toBeUndefined()
  })

  it('control, GO-3 on a running Task: the released day goes to `actualStop` and `actualFinish` stays empty', () => {
    const { released, after } = actualEndReleasedAt(RUNNING_UID, 5)
    expect(dayPart(after.actualStop), GO_3_WHICH_COLUMN).toBe(released)
    expect(after.actualFinish).toBeUndefined()
  })

  it('control, GA-3 on the finished Task: the last day stands in `actualFinish`', () => {
    const { before, after } = actualStartReleasedAt(FINISHED_UID, -1)
    expect(after.actualStart, 'premise: the grab did land').not.toBe(before.actualStart)
    expect(dayPart(after.actualFinish)).toBe(dayPart(before.actualFinish))
    expect(after.actualStop).toBeUndefined()
  })
})

describe('table T-245 GO-4 -- a finished milestone, its actual figure grabbed', () => {
  it('moved later: `actualFinish` is the placed `actualStart`', () => {
    const { released, after } = milestoneReleasedAt(3)
    // Why: IMPS-2360 (CR-958): the figure of 17:00 stands on the right line of its day, so the pull starts one column later.
    expect(released, 'premise').toBe('2026-04-21')
    expect(dayPart(after.actualStart), 'GO-4: `actualStart` ＝ 離した日').toBe(released)
    expect(dayPart(after.actualFinish), GO_4_LAST_DAY).toBe(
      dayPart(after.actualStart),
    )
    expect(after.actualStop, 'GO-4: the held last day is actualFinish, so stop stays empty').toBeUndefined()
  })

  it('moved earlier: `actualFinish` is the placed `actualStart`', () => {
    const { released, after } = milestoneReleasedAt(-2)
    // Why: IMPS-2360 (CR-958): the figure of 17:00 stands on the right line of its day, so the pull starts one column later.
    expect(released, 'premise').toBe('2026-04-16')
    expect(dayPart(after.actualFinish), GO_4_LAST_DAY).toBe(dayPart(after.actualStart))
    expect(after.isSuspended).toBeUndefined()
  })
})

describe('FR-006 / PR-6 -- a finished Task whose actual finish is typed in the panel', () => {
  it('control: keeps the typed `actualFinish` -- 値を明示して入れる操作ではない (FR-011 exempts the panel from the grab rules)', () => {
    const built = stage()
    const values = frameOf(built.loop)
    const document = built.loop.document()
    const context = {
      document,
      layout: values.layout,
      geometry: values.geometry,
      regions: values.regions,
      screen: emptyScreenSession.screen,
      selection: emptySelection(),
      zoomStep: 3,
      zoomMin: NOT_STORED_ZOOM_BOUNDS['S-97'],
      zoomMax: NOT_STORED_ZOOM_BOUNDS['S-98'],
      pressed: null,
      isTextEntryUnsettled: false,
      isSurfaceStanding: false,
      dualCursorFollowing: null,
      today: '2026-04-30T00:00:00',
      newTaskGroupId: 'task-group-minted-outside',
      newCommentBoxId: 'comment-box-minted-outside',
      newHighlightBoxId: 'highlight-box-minted-outside',
    } as unknown as InputContext
    const typed = '2026-04-16'
    expect(typed, 'premise: differs from the last day the fixture holds').not.toBe(
      lastDayOf(taskOf(built.loop, FINISHED_UID)),
    )
    const commit = {
      row: 'PR-6',
      key: { holder: 'task', uid: FINISHED_UID, column: 'actualFinish' },
      text: typed,
    } as unknown as FieldCommit

    const commands: readonly DocumentCommand[] = commandFromFieldCommit(commit, context)
    expect(commands.length, 'premise: the settled value became a command').toBeGreaterThan(0)
    let after = document
    for (const command of commands) {
      const result = editTask(after, command as TaskCommand, DEFAULT_TASK_GROUP_NAME_FIXTURE)
      if (!result.ok) throw new Error(`the typed value was refused: ${JSON.stringify(result.refusals)}`)
      after = result.document
    }

    const finished = (after.scheduleData.tasks ?? []).find((one) => one.uid === FINISHED_UID) as Task
    expect(dayPart(finished.actualFinish), 'FR-006: 同表が読み取り専用と記した項目を除いて編集できるようにすること').toBe(typed)
  })
})
