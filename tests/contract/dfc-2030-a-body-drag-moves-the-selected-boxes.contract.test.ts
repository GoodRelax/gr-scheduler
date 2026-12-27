// File: dfc-2030-a-body-drag-moves-the-selected-boxes.contract.test: DFC-2030 spec-only cases: a task body drag moves the highlight and comment boxes the Selection holds (T-270, SL-1, SL-7, CY-4, FR-031).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import type {
  HumanInput,
  InputModifiers,
  PointerInput,
  PointerPhase,
} from '../../src/adapter/input-command-translator/input-command-translator'
import type { ScreenPart, ScreenSurface } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { SETTINGS_CONSTANTS, SETTINGS_DEFAULTS } from '../../src/entity/document-model/document-settings/document-settings'
import { blankTaskStyle, type Task } from '../../src/entity/document-model/schedule/schedule'
import { grabSizesOf, itemAtPointer, type Hit } from '../../src/entity/layout-engine/item-hit-area/item-hit-area'
import type { BarGeometry, Point } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import type { TaskGroupPlacement } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { frameLoop, type FrameEnvironment, type FrameLoop, type ScreenWiring } from '../../src/framework/single-html-shell/frame-loop'
import { specTable, unbroken } from './spec-table'

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

const rowText = (table: string, id: string): string => {
  const found = specTable(table).rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table} has no row ${id}`)
  return unbroken(found.cells.join(' | '))
}

// Why: each constant ends exactly at its marker, cut from the manuscript as check 39 reads it.
const T_270_WHOLE =
  '選択に含まれるものの本体を引いたとき、`GRS` は、選択の全部を、横は同じ日数、縦は同じ数のタスクグループぶん動かすこと。'
const T_270_KEPT = '`GRS` は、離した後も全部を選んだままにすること。'
const T_270_STOP =
  '`IMPS-1648` で動かす選択に、最初のタスクグループより上か最後のタスクグループより下へ出るものがあれば、`GRS` は全体をそこで止めること。'
const T_270_SHIFT =
  '`Shift` だけを伴って本体（`PE-1` ・ `PE-6`）を引いたとき、`GRS` は、横の成分を当てず、縦だけを当てること —— 選択の全部を、横は 0 日、縦は同じ数のタスクグループぶんだけ動かし、予定も実績も日付を変えない（表 T-023 の `MK-16`）。'
const SL_7 = '| SL-7 | まとめて動かす | 選択に含まれる対象の本体をドラッグしたとき、`GRS` は、選択している全部を動かすこと。'
const SL_1_TARGETS = '`GRS` は、選択の対象を、タスク・依存線・ハイライトボックス・コメントボックス・基準日線とすること。'
const CY_4_TASKS_ONLY = '`GRS` は、ハイライトボックス・コメントボックス（`FR-033` の「注記を複製しない」）、選んだ依存線そのもの（部分木の外へ出る依存はコピーしない）、基準日線（1 本しかない —— 表 T-023c の `SL-1`）を、選択に混ざっていてもコピーしないこと。'

// Spec: T-270, SL-1, SL-7, CY-4
describe('DFC-2030 -- the clauses these cases are driven by', () => {
  it('T-270, SL-1, SL-7 and CY-4 still read this way', () => {
    for (const clause of [T_270_WHOLE, T_270_KEPT, T_270_STOP, T_270_SHIFT, SL_7]) expect(REQUIREMENTS, clause).toContain(clause)
    expect(rowText('T-023c', 'SL-1')).toContain(SL_1_TARGETS)
    expect(rowText('T-308', 'CY-4')).toContain(CY_4_TASKS_ONLY)
  })
})

const TASK_GROUPS = [0, 1, 2, 3, 4, 5].map((one) => `20300000-0000-4000-8000-00000000000${one}`)
const rowId = (index: number): string => TASK_GROUPS[index] as string

const SEL = 1
const OUT = 2
const HIGHLIGHT_ID = '20300000-0000-4000-8000-0000000000a1'
const COMMENT_ID = '20300000-0000-4000-8000-0000000000a2'

const realRaf = (globalThis as Record<string, unknown>)['requestAnimationFrame']

afterEach(() => {
  if (realRaf === undefined) delete (globalThis as Record<string, unknown>)['requestAnimationFrame']
  else (globalThis as Record<string, unknown>)['requestAnimationFrame'] = realRaf
})

const TEMPLATE = JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as Record<string, Record<string, unknown>>

const task = (uid: number, name: string, start: string, finish: string, taskGroupId: string): Task =>
  ({
    uid,
    name,
    start,
    finish,
    milestone: false,
    percentComplete: 0,
    siblingIndex: uid - 1,
    grs: { style: blankTaskStyle(false), taskGroupId },
  }) as unknown as Task

interface Layout {
  readonly highlightTaskGroups: readonly [number, number]
  readonly commentTaskGroup: number
}

// Why: SEL on task group 1 and OUT on task group 4 start on a Monday; OUT runs long so the opening Fit (OP-10) keeps the boxes in view.
function fixtureDocument(at: Layout): Document {
  const template = structuredClone(TEMPLATE)
  const { project, tasks: _tasks, resources: _resources, assignments: _assignments, taskGroups: _taskGroups, ...scheduleData } =
    template['scheduleData'] as Record<string, unknown>
  const { statusDate: _statusDate, ...undated } = project as Record<string, unknown>
  return {
    '$schema': template['$schema'],
    grsJsonVersion: template['grsJsonVersion'],
    documentStamp: template['documentStamp'],
    documentSettings: {
      ...(template['documentSettings'] as Record<string, unknown>),
      dayWidthPx: (SETTINGS_DEFAULTS['dayWidthPx'] as number) * (20 / SETTINGS_CONSTANTS.pxPerDayAt1x),
    },
    scheduleData: {
      ...scheduleData,
      highestIssuedUid: 100,
      project: undated,
      tasks: [task(SEL, 'Selected', '2026-04-06T08:00:00', '2026-04-10T17:00:00', rowId(1)),
        task(OUT, 'Outside', '2026-04-06T08:00:00', '2026-06-26T17:00:00', rowId(4)),
      ],
      taskGroups: TASK_GROUPS.map((id, order) => ({
        id,
        name: `row ${order}`,
        siblingIndex: order,
        style: { color: { type: 'theme' } },
      })),
      highlightBoxes: [
        {
          id: HIGHLIGHT_ID,
          style: { fill: { color: { type: 'theme' }, opacityPercent: 50 }, stroke: { color: { type: 'theme' }, widthPx: 1 } },
          firstDay: '2026-04-20',
          lastDay: '2026-04-24',
          firstTaskGroupId: rowId(at.highlightTaskGroups[0]),
          lastTaskGroupId: rowId(at.highlightTaskGroups[1]),
        },
      ],
      commentBoxes: [
        {
          id: COMMENT_ID,
          text: 'a note',
          style: {
            fill: { color: { type: 'theme' }, opacityPercent: 100 },
            stroke: { color: { type: 'theme' }, widthPx: 1 },
            font: { color: { type: 'theme' }, sizePx: 10 },
          },
          leaderTarget: {
            type: 'freePoint',
            dateTime: '2026-05-04T00:00:00',
            taskGroupId: rowId(at.commentTaskGroup),
            taskGroupTopOffsetPercent: 50,
          },
          bodyOffsetPx: { dx: 0, dy: 0 },
        },
      ],
    },
  } as unknown as Document
}

const SCREEN: FrameEnvironment = { width: 1400, height: 700, appHeaderHeight: 0, scrollbarThickness: 0 }

interface Bench {
  readonly loop: FrameLoop
  send(input: HumanInput): void
}

function bench(at: Layout): Bench {
  const waiting: ((time: number) => void)[] = []
  ;(globalThis as Record<string, unknown>)['requestAnimationFrame'] = (callback: (time: number) => void): number =>
    waiting.push(callback)
  const drain = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
      for (const callback of waiting.splice(0, waiting.length)) callback(turn)
    }
  }
  const surface: ScreenSurface = {
    showScreenView: () => undefined,
    readFieldCommit: () => null,
    readScreenPartAt: (): ScreenPart | null => null,
  }
  const wiring: ScreenWiring = { surface, language: 'en' }
  const loop = frameLoop({ showBeneathPicture: () => undefined } as never, fixtureDocument(at), SCREEN, wiring, undefined, () => undefined)
  drain()
  return {
    loop,
    send: (input) => {
      loop.receiveInput(input)
      drain()
    },
  }
}

const NO_MODIFIERS: InputModifiers = { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false }

const pointer = (phase: PointerPhase, at: Point, modifiers: Partial<InputModifiers> = {}): PointerInput => ({
  kind: 'pointer',
  phase,
  button: 'left',
  x: at.x,
  y: at.y,
  modifiers: { ...NO_MODIFIERS, ...modifiers },
  clickCount: 1,
})

const frameOf = (loop: FrameLoop) => {
  const values = loop.current()
  if (values === null) throw new Error('the loop has run no frame')
  return values
}

const hitAt = (loop: FrameLoop, at: Point): Hit | null => itemAtPointer(frameOf(loop).geometry, at.x, at.y, grabSizesOf())

const BODY_GRABS = ['GA-9', 'GA-14', 'GA-15']

function bodyOf(loop: FrameLoop, uid: number): Point {
  const bar = frameOf(loop).geometry.tasks.find((one) => one.taskUid === uid)?.plan as BarGeometry | null | undefined
  if (bar === null || bar === undefined) throw new Error(`Task ${uid} is not drawn`)
  const points: readonly Point[] = bar.form === 'outline' ? bar.points : [bar.from, bar.to]
  const xs = points.map((one) => one.x)
  const ys = points.map((one) => one.y)
  const at = { x: Math.min(...xs) + (Math.max(...xs) - Math.min(...xs)) * 0.6, y: (Math.min(...ys) + Math.max(...ys)) / 2 }
  const hit = hitAt(loop, at)
  expect(hit?.item.kind, `the body point of Task ${uid} hits a task`).toBe('task')
  expect(BODY_GRABS, `the body point of Task ${uid} is a body grab`).toContain(hit?.grab as string)
  return at
}

// Why: the place a box answers a press is the unit's own answer, so it is found by asking, not computed here.
function pointOnBox(loop: FrameLoop, kind: 'highlightBox' | 'commentBox'): Point {
  const area = frameOf(loop).regions.taskGroupLanes
  for (let y = area.y + 1; y < area.y + area.height; y += 2) {
    for (let x = area.x + 1; x < area.x + area.width; x += 2) {
      const hit = hitAt(loop, { x, y })
      if (hit?.item.kind === kind) return { x, y }
    }
  }
  throw new Error(`no point of the canvas answers a ${kind}`)
}

const drawnTaskGroup = (loop: FrameLoop, taskGroupId: string): TaskGroupPlacement => {
  const found = frameOf(loop).layout.taskGroups.find((one) => one.taskGroupId === taskGroupId)
  if (found === undefined) throw new Error(`the frame drew no task group ${taskGroupId}`)
  return found
}

const travel = (loop: FrameLoop, days: number, rows: number): Point => ({
  x: days * frameOf(loop).layout.pxPerDay,
  y: drawnTaskGroup(loop, rowId(1 + rows)).y - drawnTaskGroup(loop, rowId(1)).y,
})

const click = (built: Bench, at: Point, modifiers: Partial<InputModifiers> = {}): void => {
  built.send(pointer('move', at, modifiers))
  built.send(pointer('down', at, modifiers))
  built.send(pointer('up', at, modifiers))
}

function drag(built: Bench, from: Point, by: Point, modifiers: Partial<InputModifiers> = {}): void {
  const to = { x: from.x + by.x, y: from.y + by.y }
  built.send(pointer('move', from, modifiers))
  built.send(pointer('down', from, modifiers))
  built.send(pointer('move', to, modifiers))
  built.send(pointer('up', to, modifiers))
}

const undo = (built: Bench): void => built.send({ kind: 'key', key: 'Z', modifiers: { ...NO_MODIFIERS, isCtrlPressed: true } })

interface Seen {
  readonly selStart: string
  readonly selTaskGroup: number
  readonly outStart: string
  readonly outTaskGroup: number
  readonly highlight: { readonly start: string; readonly end: string; readonly top: number; readonly bottom: number }
  readonly comment: { readonly date: string; readonly row: number }
  readonly taskCount: number
  readonly boxCount: number
}

const day = (value: string | null | undefined): string => (value ?? '').slice(0, 10)

function seen(built: Bench): Seen {
  const schedule = built.loop.document().scheduleData
  const tasks = schedule.tasks ?? []
  const highlightBoxes = schedule.highlightBoxes ?? []
  const commentBoxes = schedule.commentBoxes ?? []
  const rowOf = (uid: number): number => TASK_GROUPS.indexOf(tasks.find((one) => one.uid === uid)?.grs.taskGroupId ?? '')
  const taskOf = (uid: number): Task => {
    const found = tasks.find((one) => one.uid === uid)
    if (found === undefined) throw new Error(`no Task ${uid}`)
    return found
  }
  const box = highlightBoxes.find((one) => one.id === HIGHLIGHT_ID)
  const note = commentBoxes.find((one) => one.id === COMMENT_ID)
  const tip = note?.leaderTarget.type === 'freePoint' ? note.leaderTarget : null
  return {
    selStart: day(taskOf(SEL).start),
    selTaskGroup: rowOf(SEL),
    outStart: day(taskOf(OUT).start),
    outTaskGroup: rowOf(OUT),
    highlight: {
      start: day(box?.firstDay),
      end: day(box?.lastDay),
      top: TASK_GROUPS.indexOf(box?.firstTaskGroupId ?? ''),
      bottom: TASK_GROUPS.indexOf(box?.lastTaskGroupId ?? ''),
    },
    comment: { date: day(tip?.dateTime), row: TASK_GROUPS.indexOf(tip?.taskGroupId ?? '') },
    taskCount: tasks.length,
    boxCount: highlightBoxes.length + commentBoxes.length,
  }
}

type SelectedItem = { readonly kind: string; readonly uid?: number; readonly id?: string }

const selectedOf = (built: Bench): readonly string[] =>
  (
    (built.loop.agentApiSeams().source.readSnapshot().selection as unknown as { readonly items: readonly SelectedItem[] })
      .items
  )
    .map((one) => (one.kind === 'task' ? `task:${String(one.uid)}` : `${one.kind}:${String(one.id)}`))
    .sort()

const WHOLE = [`commentBox:${COMMENT_ID}`, `highlightBox:${HIGHLIGHT_ID}`, `task:${SEL}`]

function selectAll(built: Bench): void {
  click(built, bodyOf(built.loop, SEL))
  click(built, pointOnBox(built.loop, 'highlightBox'), { isShiftPressed: true })
  click(built, pointOnBox(built.loop, 'commentBox'), { isShiftPressed: true })
  expect(selectedOf(built), 'premise: SL-4 builds a Selection of the task and both boxes').toEqual(WHOLE)
}

// Why: a whole week, so every moved end stays on a working day and no CR-668 question stops the release.
const WEEK = 7

const SPREAD: Layout = { highlightTaskGroups: [0, 1], commentTaskGroup: 2 }

const shifted = (date: string, days: number): string => {
  const at = new Date(`${date}T00:00:00Z`)
  at.setUTCDate(at.getUTCDate() + days)
  return at.toISOString().slice(0, 10)
}

// Spec: T-270, FR-031, CY-4
describe(`DFC-2030 T-270 "${T_270_WHOLE}"`, () => {
  it('a plain body drag moves the task, the highlight box and the comment box (by its anchor) by the same days and task groups', () => {
    const built = bench(SPREAD)
    const before = seen(built)
    selectAll(built)
    drag(built, bodyOf(built.loop, SEL), travel(built.loop, WEEK, 1))
    const after = seen(built)
    expect(after.selStart).toBe(shifted(before.selStart, WEEK))
    expect(after.selTaskGroup).toBe(before.selTaskGroup + 1)
    expect(after.highlight).toEqual({
      start: shifted(before.highlight.start, WEEK),
      end: shifted(before.highlight.end, WEEK),
      top: before.highlight.top + 1,
      bottom: before.highlight.bottom + 1,
    })
    expect(after.comment).toEqual({ date: shifted(before.comment.date, WEEK), row: before.comment.row + 1 })
    expect(selectedOf(built), 'T-270: all stay chosen after the release').toEqual(WHOLE)
  })

  it(`FR-031: one undo puts the task and both boxes back`, () => {
    const built = bench(SPREAD)
    const before = seen(built)
    selectAll(built)
    drag(built, bodyOf(built.loop, SEL), travel(built.loop, WEEK, 1))
    expect(seen(built)).not.toEqual(before)
    undo(built)
    expect(seen(built)).toEqual(before)
  })

  it(`${T_270_SHIFT} -- Shift moves the task groups of all three and no date`, () => {
    const built = bench(SPREAD)
    const before = seen(built)
    selectAll(built)
    drag(built, bodyOf(built.loop, SEL), travel(built.loop, WEEK, 1), { isShiftPressed: true })
    const after = seen(built)
    expect(after.selStart).toBe(before.selStart)
    expect(after.selTaskGroup).toBe(before.selTaskGroup + 1)
    expect(after.highlight).toEqual({ ...before.highlight, top: before.highlight.top + 1, bottom: before.highlight.bottom + 1 })
    expect(after.comment).toEqual({ ...before.comment, row: before.comment.row + 1 })
  })

  it.each([
    ['the highlight box bottom', { highlightTaskGroups: [0, 3], commentTaskGroup: 2 } as Layout, 2],
    ['the comment box anchor', { highlightTaskGroups: [0, 1], commentTaskGroup: 4 } as Layout, 1],
  ] as const)(`${T_270_STOP} -- %s reaching the last task group stops the whole Selection`, (_name, layout, allowed) => {
    const built = bench(layout)
    const before = seen(built)
    selectAll(built)
    drag(built, bodyOf(built.loop, SEL), travel(built.loop, 0, 4))
    const after = seen(built)
    expect(after.selTaskGroup, 'the task stops with the box').toBe(before.selTaskGroup + allowed)
    expect(after.highlight.top - before.highlight.top).toBe(allowed)
    expect(after.highlight.bottom - before.highlight.bottom).toBe(allowed)
    expect(after.comment.row - before.comment.row).toBe(allowed)
    expect(Math.max(after.highlight.bottom, after.comment.row, after.selTaskGroup), 'nothing leaves the last task group').toBe(TASK_GROUPS.length - 1)
  })

  it(`CY-4 "${CY_4_TASKS_ONLY}" -- Ctrl + Shift copies the task only; the boxes are neither copied nor moved`, () => {
    const built = bench(SPREAD)
    const before = seen(built)
    selectAll(built)
    drag(built, bodyOf(built.loop, SEL), travel(built.loop, WEEK, 1), { isCtrlPressed: true, isShiftPressed: true })
    const after = seen(built)
    expect(after.taskCount, 'one copy of the task').toBe(before.taskCount + 1)
    expect(after.boxCount, 'no box is copied').toBe(before.boxCount)
    expect(after.highlight).toEqual(before.highlight)
    expect(after.comment).toEqual(before.comment)
    expect(after.selStart).toBe(before.selStart)
    expect(after.selTaskGroup).toBe(before.selTaskGroup)
  })

  it('a plain drag of a task the Selection does not hold moves that task and leaves the boxes', () => {
    const built = bench(SPREAD)
    const before = seen(built)
    selectAll(built)
    drag(built, bodyOf(built.loop, OUT), travel(built.loop, WEEK, -1))
    const after = seen(built)
    expect(after.outStart).toBe(shifted(before.outStart, WEEK))
    expect(after.outTaskGroup).toBe(before.outTaskGroup - 1)
    expect(after.highlight).toEqual(before.highlight)
    expect(after.comment).toEqual(before.comment)
    expect(after.selStart).toBe(before.selStart)
    expect(after.selTaskGroup).toBe(before.selTaskGroup)
  })
})
