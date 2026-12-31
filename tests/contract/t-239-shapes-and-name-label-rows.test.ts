// File: t-239-shapes-and-name-label-rows.test: DFC-3703 spec-only cases: FR-001 table T-239 and FR-078 table T-454 -- shapes, the name label's place, created tasks.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/document-codec'
import { taskShapeKindOf } from '../../src/adapter/input-command-translator/input-command-translator'
import type { Document } from '../../src/entity/document-model/document/document'
import type { Task } from '../../src/entity/document-model/schedule/schedule'
import type { BarGeometry, TaskGeometry } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { editTask } from '../../src/use-case/edit-document/edit-task'
import { bare, specTable } from './spec-table'
import { scheduleOf, settingNumber, stageOf, taskOf, type TaskSeed } from './t-038-layout-stage'

// Why: the name a task group made on the fly would get; TC-12 leaves it unnamed, so any word serves.
const DEFAULT_TASK_GROUP_NAME = 'Task group'

const templateDocument = (): Document => {
  const read = documentFromJson(readFileSync(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'))
  if (!read.ok) throw new Error('premise: the bundled template is read')
  return read.document
}

const T_012 = specTable('T-012')
// Why: SH-1 .. SH-4 hold the bar shapes; the value column is the 2nd after the row ID.
const BAR_SHAPES = T_012.rows
  .filter((row) => ['SH-1', 'SH-2', 'SH-3', 'SH-4'].includes(row.id))
  .map((row) => bare(row.cells[1] ?? '').replace(/'/g, ''))

const S_196 = settingNumber('T-206', 'S-196')
const S_32 = settingNumber('T-201', 'S-32')

const ofBar = (bar: BarGeometry | null, what: string): BarGeometry => {
  if (bar === null) throw new Error(`premise: the ${what} is drawn`)
  return bar
}
const ysOf = (bar: BarGeometry): readonly number[] =>
  bar.form === 'outline' ? bar.points.map((one) => one.y) : [bar.from.y - bar.strokeWidth / 2, bar.from.y + bar.strokeWidth / 2]
const labelOf = (drawn: TaskGeometry) => {
  if (drawn.label === null) throw new Error(`premise: task ${drawn.taskUid} draws its name label`)
  return drawn.label
}

describe('T-239 TC-4 -- the task shapes are the four bar shapes of T-012 and nothing else', () => {
  // Spec: TC-4
  it('TC-4: every SH-1 .. SH-4 value is a task shape; a name outside T-012 is none', () => {
    expect(BAR_SHAPES, 'premise: T-012 lists four bar shapes').toHaveLength(4)
    for (const shape of BAR_SHAPES) expect(taskShapeKindOf(shape), shape).toBe(shape)
    for (const stranger of ['ellipse', 'triangle', 'milestone', 'Rectangle', '']) {
      expect(taskShapeKindOf(stranger), `${JSON.stringify(stranger)} is not in T-012`).toBeNull()
    }
  })
})

describe('T-239 IMPS-1879 -- a short task is drawn in the shape its shapeKind names', () => {
  const short = stageOf(
    scheduleOf([
      { uid: 1, start: 5, finish: 5, shape: 'chevron' },
      { uid: 2, start: 7, finish: 7, shape: 'dumbbell' },
      { uid: 3, start: 9, finish: 9, shape: 'arrow' },
      { uid: 4, start: 11, finish: 11, shape: 'rectangle' },
    ]),
    { dayWidthPx: 1 },
  )

  // Spec: IMPS-1879
  it('IMPS-1879: a one-day chevron keeps its notch, an arrow its head, a dumbbell its end points, a rectangle its four corners', () => {
    const chevron = ofBar(short.drawn(1).plan, 'chevron')
    expect(chevron.form).toBe('outline')
    if (chevron.form === 'outline') {
      const xs = chevron.points.map((one) => one.x)
      const inner = chevron.points.filter((one) => one.x > Math.min(...xs) + 1e-6 && one.x < Math.max(...xs) - 1e-6)
      expect(inner.length, 'the chevron has a notch or tip point between its left and right edges').toBeGreaterThan(0)
    }
    const dumbbell = ofBar(short.drawn(2).plan, 'dumbbell')
    expect(dumbbell.form).toBe('line')
    if (dumbbell.form === 'line') expect(dumbbell.dots, 'the dumbbell keeps its two end points').toHaveLength(2)
    const arrow = ofBar(short.drawn(3).plan, 'arrow')
    expect(arrow.form).toBe('line')
    if (arrow.form === 'line') expect(arrow.head, 'the arrow keeps its head').not.toBeNull()
    const rectangle = ofBar(short.drawn(4).plan, 'rectangle')
    expect(rectangle.form).toBe('outline')
    if (rectangle.form === 'outline') expect(rectangle.points).toHaveLength(4)
    for (const [uid, shape] of [[1, 'chevron'], [2, 'dumbbell'], [3, 'arrow'], [4, 'rectangle']] as const) {
      expect(short.placed(uid).shapeKind, `task ${uid}`).toBe(shape)
    }
  })
})

describe('T-239 IMPS-1883 / IMPS-1884 / IMPS-1885 -- where the name label stands', () => {
  const seeds: readonly TaskSeed[] = [
    { uid: 1, start: 5, finish: 20, name: 'Basic design', shape: 'rectangle' },
    { uid: 2, start: 5, finish: 20, name: 'Detailed design', shape: 'chevron' },
    { uid: 3, start: 5, finish: 20, name: 'Integration test', shape: 'arrow' },
    { uid: 4, start: 5, finish: 20, name: 'System test', shape: 'dumbbell' },
    { uid: 5, start: 5, finish: 5, name: 'Review', milestone: true },
  ]
  const stage = stageOf(scheduleOf(seeds))

  // Spec: IMPS-1883
  it('IMPS-1883: SH-1, SH-2 and SH-5 center the label on the drawn height; SH-3 and SH-4 put it above the plan line', () => {
    for (const uid of [1, 2, 5]) {
      const drawn = stage.drawn(uid)
      const ys = ysOf(ofBar(drawn.plan, `task ${uid} plan`))
      const label = labelOf(drawn)
      expect(label.y + label.height / 2, `task ${uid}: the label center is the figure center`).toBeCloseTo(
        (Math.min(...ys) + Math.max(...ys)) / 2,
        6,
      )
    }
    for (const uid of [3, 4]) {
      const drawn = stage.drawn(uid)
      const ys = ysOf(ofBar(drawn.plan, `task ${uid} plan`))
      expect(labelOf(drawn).y + labelOf(drawn).height, `task ${uid}: the label stands above the plan line`).toBeLessThan(
        Math.min(...ys),
      )
    }
  })

  // Spec: IMPS-1884
  it('IMPS-1884: a lifted label ends S-196 (times the draw ratio, DS-3) above the top edge of the plan line', () => {
    for (const uid of [3, 4]) {
      const drawn = stage.drawn(uid)
      const ys = ysOf(ofBar(drawn.plan, `task ${uid} plan`))
      const label = labelOf(drawn)
      expect(label.height, `task ${uid}: the label is counted at its font size (OC-10)`).toBeCloseTo(stage.placed(uid).labelFontSize, 6)
      expect(Math.min(...ys) - (label.y + label.height), `task ${uid}: the gap is S-196`).toBeCloseTo(S_196, 6)
    }
  })

  // Spec: IMPS-1885
  it('IMPS-1885: a lifted label still starts where T-273 LP-5 puts it -- the marker right edge plus S-32', () => {
    for (const uid of [1, 3, 4]) {
      const drawn = stage.drawn(uid)
      if (drawn.marker === null) throw new Error(`premise: task ${uid} draws its marker`)
      expect(labelOf(drawn).x, `task ${uid}`).toBeCloseTo(drawn.marker.center.x + drawn.marker.radius + S_32, 6)
    }
  })
})

describe('T-239 TC-11 / IMPS-1886 / IMPS-2363 -- a created task is a root, a task of one day is accepted, and a task of no length is refused', () => {
  const day = (d: number, time = '00:00:00'): string => `2026-04-${String(d).padStart(2, '0')}T${time}`
  const createdIn = (start: string, finish: string): { readonly document: Document; readonly task: Task } => {
    const before = templateDocument()
    const held = new Set((before.scheduleData.tasks ?? []).map((one) => one.uid))
    const childGroup = (before.scheduleData.tasks ?? []).find((one) => one.parentTaskUid !== undefined && one.parentTaskUid !== null)
    const groupId = childGroup?.grs.taskGroupId ?? before.scheduleData.taskGroups?.[0]?.id
    if (groupId === undefined) throw new Error('premise: the template holds a task group')
    const result = editTask(before, { type: 'createTask', taskShape: 'rectangle', start, finish, taskGroupId: groupId }, DEFAULT_TASK_GROUP_NAME)
    if (!result.ok) throw new Error(`createTask was refused: ${JSON.stringify(result.refusals)}`)
    const task = (result.document.scheduleData.tasks ?? []).find((one) => !held.has(one.uid))
    if (task === undefined) throw new Error('createTask added no task')
    return { document: result.document, task }
  }

  // Spec: TC-11
  it('TC-11: the created task has no parent task, even in a task group whose tasks have one', () => {
    const { task } = createdIn(day(6), day(10))
    expect(task.parentTaskUid ?? null).toBeNull()
  })

  // Spec: IMPS-1886
  it('IMPS-1886: a task whose start and finish are the same day is created and keeps that one day', () => {
    const { task } = createdIn(day(6, '08:00:00'), day(6, '17:00:00'))
    expect(task.start.slice(0, 10)).toBe('2026-04-06')
    expect(task.finish.slice(0, 10), 'no floor pushes the finish to a later day').toBe('2026-04-06')
    expect(task.milestone === true, 'it stays a task, not a milestone').toBe(false)
  })

  // Spec: IMPS-2363, RS-144
  // Why: CR-958 (BGQA148 question 7): a start and a finish at one instant leave no length, so the task is refused, not drawn as a mark.
  it('IMPS-2363: a task whose start and finish are the same instant is refused', () => {
    expect(() => createdIn(day(6), day(6))).toThrow(/IMPS-2363/)
  })
})

describe('T-454 IMPS-1895 -- a milestone with no figure chosen is drawn in the AT-101 default', () => {
  // Why: the cell is read raw, because AT-101 also names `Task`, `allOf` and `BL-2`
  // in code spans (CR-920); the default is the one span that quotes a spelling.
  const at101 = specTable('T-058').rows.find((row) => row.id === 'AT-101')?.cells.at(-1) ?? ''
  const defaultGlyph = /`'([a-zA-Z]+)'`/.exec(at101)?.[1]

  const milestoneWithout = (): ReturnType<typeof taskOf> => {
    const task = taskOf({ uid: 1, start: 5, finish: 5, name: 'Review', milestone: true })
    const { milestoneShape: _dropped, ...style } = task.grs.style
    return { ...task, grs: { ...task.grs, style } } as Task
  }

  // Spec: IMPS-1895
  it('IMPS-1895: no milestoneShape is drawn as the default of AT-101, a four-cornered figure; a chosen one is kept', () => {
    expect(defaultGlyph, 'premise: AT-101 names its default spelling').toBeDefined()
    const schedule = { ...scheduleOf([]), tasks: [milestoneWithout()] }
    expect(schedule.tasks[0]?.grs.style.milestoneShape, 'premise: no figure is chosen').toBeUndefined()
    const stage = stageOf(schedule)
    expect(stage.placed(1).milestoneGlyph).toBe(defaultGlyph)
    const figure = ofBar(stage.drawn(1).milestoneFigure, 'milestone figure')
    expect(figure.form === 'outline' ? figure.points.length : 0, 'the diamond has four corners').toBe(4)
    const chosen = stageOf(scheduleOf([{ uid: 1, start: 5, finish: 5, milestone: true, milestoneShape: 'circle' }]))
    expect(chosen.placed(1).milestoneGlyph, 'premise: a chosen figure is not replaced').toBe('circle')
  })
})
