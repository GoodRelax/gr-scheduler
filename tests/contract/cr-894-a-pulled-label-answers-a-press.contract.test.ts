// File: cr-894-a-pulled-label-answers-a-press.contract.test: CR-894 (IMPS-2072): a label pulled to the left edge of the Task Group Lanes answers a press where it is drawn.

import { readFileSync } from 'node:fs'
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
import { progressStatus, type Task } from '../../src/entity/document-model/schedule/schedule'
import type { Selection } from '../../src/entity/document-model/selection/selection'
import {
  answersAtPointer,
  grabSizesOf,
  itemAtPointer,
  pointerWalkOf,
  type Hit,
} from '../../src/entity/layout-engine/item-hit-area/item-hit-area'
import type { Point } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { frameLoop, type FrameEnvironment, type FrameLoop } from '../../src/framework/single-html-shell/frame-loop'
import { pointerRowOf } from '../../src/framework/single-html-shell/pointer-shape'

const TEMPLATE = JSON.parse(
  readFileSync(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as Record<string, Record<string, unknown>>

const TASK_GROUP = '89400000-0000-4000-8000-00000000000a'
const UID = 1
const PLAN = { start: '2026-10-05T08:00:00', finish: '2026-10-30T17:00:00' }

// Spec: MK-13
// Why: the properties panel's own row for the task name (table T-022 PR-1), the field MK-13 opens.
const TASK_NAME_FIELD_ROW = 'PR-1'

const SCREEN: FrameEnvironment = { width: 1400, height: 700, appHeaderHeight: 0, scrollbarThickness: 0 }

interface Wish {
  readonly taskShape: 'rectangle' | 'arrow'
  readonly actualStart?: string
  readonly finish?: string
  readonly isAssigneeShown?: boolean
}

// Spec: MK-13, AS-1
// Why: the properties panel's own row for the assignee (table T-022 PR-16), the field MK-13 opens for an assignee label.
const ASSIGNEE_FIELD_ROW = 'PR-16'

// Why: the plan starts 2026-10-05 and the view's left edge stands on 2026-10-12, so the start is left of the lanes.
function documentOf(wish: Wish): Document {
  const template = structuredClone(TEMPLATE)
  const data = template['scheduleData'] as Record<string, unknown>
  const settings = template['documentSettings'] as Record<string, unknown>
  const task = {
    uid: UID,
    name: 'Development phase',
    ...PLAN,
    ...(wish.finish === undefined ? {} : { finish: wish.finish }),
    ...(wish.actualStart === undefined ? {} : { actualStart: wish.actualStart }),
    milestone: false,
    percentComplete: 0,
    siblingIndex: 0,
    grs: {
      style: {
        taskShape: wish.taskShape,
        fill: { color: { type: 'theme' }, opacityPercent: 100 },
        stroke: { color: { type: 'theme' }, opacityPercent: 100, widthPx: 1 },
      },
      taskGroupId: TASK_GROUP,
    },
  }
  const { statusDate: _statusDate, ...project } = data['project'] as Record<string, unknown>
  return {
    '$schema': template['$schema'],
    grsJsonVersion: template['grsJsonVersion'],
    documentStamp: template['documentStamp'],
    documentSettings: {
      ...settings,
      dayWidthPx: 30,
      scheduleCanvasElements: {
        ...(settings['scheduleCanvasElements'] as Record<string, unknown>),
        isAssigneeLabelVisible: wish.isAssigneeShown === true,
      },
      scrollPosition: {
        type: 'fixed',
        leftEdgeDay: '2026-10-12',
        leftEdgeDayOffsetPercent: 0,
        topEdgeTaskGroupId: TASK_GROUP,
        topEdgeTaskGroupOffsetPercent: 0,
      },
    },
    scheduleData: {
      scheduleDataTimeZone: data['scheduleDataTimeZone'],
      highestIssuedUid: 100,
      project: { ...project, startDate: '2026-10-01T08:00:00' },
      calendars: data['calendars'],
      tasks: [task],
      resources: [{ uid: 1001, name: 'Analyst A', type: 1, isCostResource: false }],
      assignments: [{ uid: 1015, taskUid: UID, resourceUid: 1001 }],
      taskGroups: [{ id: TASK_GROUP, name: 'task group', siblingIndex: 0, style: { color: { type: 'theme' } } }],
    },
  } as unknown as Document
}

const realRaf = (globalThis as Record<string, unknown>)['requestAnimationFrame']

afterEach(() => {
  if (realRaf === undefined) delete (globalThis as Record<string, unknown>)['requestAnimationFrame']
  else (globalThis as Record<string, unknown>)['requestAnimationFrame'] = realRaf
})

interface Stage {
  readonly loop: FrameLoop
  readonly asked: readonly string[]
  send(input: HumanInput): void
  selection(): Selection
  task(): Task
}

function stage(wish: Wish): Stage {
  const waiting: ((time: number) => void)[] = []
  ;(globalThis as Record<string, unknown>)['requestAnimationFrame'] = (callback: (time: number) => void): number =>
    waiting.push(callback)
  const drain = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
      for (const callback of waiting.splice(0, waiting.length)) callback(turn)
    }
  }
  const asked: string[] = []
  const surface: ScreenSurface = {
    showScreenView: () => undefined,
    readFieldCommit: () => null,
    readScreenPartAt: (): ScreenPart | null => null,
  }
  const focusPropertyField = (row: string): boolean => {
    asked.push(row)
    return true
  }
  const loop = frameLoop({ showBeneathPicture: () => undefined } as never, documentOf(wish), SCREEN,
    { surface, language: 'en', focusPropertyField } as never, undefined, () => undefined)
  drain()
  return {
    loop,
    asked,
    send: (input) => {
      loop.receiveInput(input)
      drain()
    },
    selection: () => loop.agentApiSeams().source.readSnapshot().selection as unknown as Selection,
    task: () => {
      const found = (loop.document().scheduleData.tasks ?? []).find((one) => one.uid === UID)
      if (found === undefined) throw new Error('the task is gone')
      return found
    },
  }
}

const NO_MODIFIERS: InputModifiers = { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false }

const pointer = (phase: PointerPhase, at: Point, clickCount = 1): PointerInput => ({
  kind: 'pointer', phase, button: 'left', x: at.x, y: at.y, modifiers: NO_MODIFIERS, clickCount,
})

const click = (built: Stage, at: Point): void => {
  built.send(pointer('down', at))
  built.send(pointer('up', at))
}

const drag = (built: Stage, at: Point, by: number): void => {
  const to = { x: at.x + by, y: at.y }
  built.send(pointer('down', at))
  built.send(pointer('move', { x: at.x + by / 2, y: at.y }))
  built.send(pointer('move', to))
  built.send(pointer('up', to))
}

const drawnTask = (built: Stage) => {
  const found = built.loop.current()?.geometry.tasks.find((one) => one.taskUid === UID)
  if (found === undefined) throw new Error('the loop drew no task')
  return found
}

const edgeOf = (built: Stage): number => {
  const values = built.loop.current()
  if (values === null) throw new Error('the loop has run no frame')
  return values.regions.taskGroupLanes.x
}

const middleOf = (box: { readonly x: number; readonly y: number; readonly width: number; readonly height: number } | null): Point => {
  if (box === null) throw new Error('nothing drawn there')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

const pulledName = (built: Stage): Point => middleOf(drawnTask(built).label)

const pulledMark = (built: Stage): Point => {
  const mark = drawnTask(built).pulled?.mark ?? null
  if (mark === null) throw new Error('no mark is drawn')
  return { x: (mark[0]!.x + mark[1]!.x) / 2, y: mark[0]!.y }
}

const pulledMarker = (built: Stage): Point => {
  const marker = drawnTask(built).marker
  if (marker === null) throw new Error('no marker is drawn')
  return marker.center
}

const hitAt = (built: Stage, at: Point): Hit | null => {
  const values = built.loop.current()
  if (values === null) throw new Error('the loop has run no frame')
  return itemAtPointer(values.geometry, at.x, at.y, grabSizesOf())
}

const selectedUids = (built: Stage): readonly number[] =>
  built.selection().items.flatMap((one) => (one.kind === 'task' ? [one.uid] : []))

const datesOf = (task: Task) => ({
  start: task.start, finish: task.finish, actualStart: task.actualStart, actualFinish: task.actualFinish,
})

// Spec: IMPS-2072, IMPS-2034, IMPS-2043, GR-10, GR-11, GA-18, PE-1, PE-8, PE-10, MK-13, PK-7, IMPS-1521
describe('CR-894 -- a pulled label answers a press where it is drawn (IMPS-2072)', () => {
  it('premise: the name, the marker and the mark stand pulled at the left edge', () => {
    const built = stage({ taskShape: 'rectangle' })
    const edge = edgeOf(built)
    const task = drawnTask(built)
    expect(task.pulled?.isHidden).toBe(false)
    expect(task.label!.x).toBeGreaterThan(edge)
    expect(task.pulled?.mark).not.toBeNull()
    expect(task.pulled?.isNamePulled).toBe(true)
    expect(pulledMarker(built).x).toBeGreaterThan(edge)
  })

  it('Scenario: pressing a pulled name selects the task', () => {
    for (const taskShape of ['arrow', 'rectangle'] as const) {
      const built = stage({ taskShape })
      const at = pulledName(built)
      expect(hitAt(built, at)).toEqual({ item: { kind: 'task', taskUid: UID }, grab: 'GR-10', isPulled: true })
      expect(selectedUids(built)).toEqual([])
      click(built, at)
      expect(selectedUids(built), taskShape).toEqual([UID])
    }
  })

  it('Scenario: pressing the mark of a pulled name selects the task', () => {
    const built = stage({ taskShape: 'rectangle' })
    const at = pulledMark(built)
    expect(hitAt(built, at)?.grab).toBe('GR-10')
    click(built, at)
    expect(selectedUids(built)).toEqual([UID])
  })

  it('Scenario: dragging a pulled name does not move the bar', () => {
    const built = stage({ taskShape: 'rectangle', actualStart: PLAN.start })
    const before = datesOf(built.task())
    drag(built, pulledName(built), 50)
    expect(datesOf(built.task())).toEqual(before)
  })

  it('Scenario: double-clicking a pulled name opens the name field', () => {
    const built = stage({ taskShape: 'rectangle' })
    const at = pulledName(built)
    click(built, at)
    built.send(pointer('down', at, 2))
    built.send(pointer('up', at, 2))
    expect(built.asked).toContain(TASK_NAME_FIELD_ROW)
  })

  it('Scenario: pressing a pulled marker advances the progress state', () => {
    const built = stage({ taskShape: 'rectangle' })
    const at = pulledMarker(built)
    expect(hitAt(built, at)).toEqual({ item: { kind: 'task', taskUid: UID }, grab: 'GA-18', isPulled: true })
    expect(progressStatus(built.task())).toBe('notStarted')
    click(built, at)
    expect(progressStatus(built.task())).not.toBe('notStarted')
  })

  it('Scenario: dragging a pulled marker does not move the actual end', () => {
    // Why: a Task not started yet stands its marker right of the dummy, the place PE-8 pulls an actual from.
    for (const actualStart of [undefined, PLAN.start]) {
      const built = stage({ taskShape: 'rectangle', ...(actualStart === undefined ? {} : { actualStart }) })
      const before = datesOf(built.task())
      drag(built, pulledMarker(built), 50)
      expect(datesOf(built.task()), `actual start ${actualStart ?? 'none'}`).toEqual(before)
    }
  })

  it('the pointer over a pulled label is the finger (PK-7)', () => {
    const built = stage({ taskShape: 'rectangle' })
    for (const at of [pulledName(built), pulledMark(built), pulledMarker(built)]) {
      expect(pointerRowOf(hitAt(built, at), false)).toBe('PK-7')
      expect(pointerRowOf(hitAt(built, at), true), 'the dependency tool held (IMPS-1644)').toBeNull()
    }
  })

  it('Scenario: a pulled label answers before the plan end beneath it', () => {
    const built = stage({ taskShape: 'rectangle', finish: '2026-10-14T17:00:00' })
    const plan = drawnTask(built).plan
    if (plan === null || plan.form !== 'outline') throw new Error('the plan is not drawn as an outline')
    const end = { x: Math.max(...plan.points.map((one) => one.x)) - 1, y: pulledName(built).y }
    const label = drawnTask(built).label!
    expect(end.x).toBeGreaterThan(label.x)
    expect(end.x).toBeLessThan(label.x + label.width)
    expect(hitAt(built, end)).toEqual({ item: { kind: 'task', taskUid: UID }, grab: 'GR-10', isPulled: true })
    const before = datesOf(built.task())
    drag(built, end, 50)
    expect(datesOf(built.task())).toEqual(before)
    expect(selectedUids(built)).toEqual([UID])
  })

  it('a resting pointer reads the hint through the pulled label (IMPS-1526)', () => {
    const built = stage({ taskShape: 'rectangle', finish: '2026-10-14T17:00:00' })
    const label = drawnTask(built).label!
    const at = { x: label.x + label.width - 2, y: label.y + label.height / 2 }
    const values = built.loop.current()!
    const answers = answersAtPointer(pointerWalkOf(values.geometry, grabSizesOf()), at.x, at.y)
    expect(answers.hit).toEqual({ item: { kind: 'task', taskUid: UID }, grab: 'GR-10', isPulled: true })
    expect(answers.hint).toBeNull()
  })

  it('Scenario: pressing a pulled assignee label selects the task', () => {
    const built = stage({ taskShape: 'rectangle', actualStart: PLAN.start, isAssigneeShown: true })
    const assignee = drawnTask(built).assigneeLabel
    expect(drawnTask(built).pulled?.isAssigneePulled).toBe(true)
    expect(assignee!.x).toBeGreaterThan(edgeOf(built))
    const at = middleOf(assignee)
    expect(hitAt(built, at)).toEqual({ item: { kind: 'task', taskUid: UID }, grab: 'GR-11', isPulled: true })
    click(built, at)
    expect(selectedUids(built)).toEqual([UID])
  })

  it('Scenario: double-clicking a pulled assignee label goes where the assignee label goes', () => {
    const built = stage({ taskShape: 'rectangle', actualStart: PLAN.start, isAssigneeShown: true })
    const at = middleOf(drawnTask(built).assigneeLabel)
    click(built, at)
    built.send(pointer('down', at, 2))
    built.send(pointer('up', at, 2))
    expect(built.asked).toContain(ASSIGNEE_FIELD_ROW)
    expect(built.asked).not.toContain(TASK_NAME_FIELD_ROW)
  })
})
