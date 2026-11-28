// CR-430: one document and one frame loop the press-and-drag cases drive.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import type {
  HumanInput,
  InputModifiers,
  PointerButton,
  PointerInput,
  PointerPhase,
} from '../../src/adapter/input-command-translator/input-command-translator'
import type { ScreenPart, ScreenSurface } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { blankTaskStyle, dayOf, textOfDay, type Task } from '../../src/entity/document-model/schedule/schedule'
import { SETTINGS_CONSTANTS, SETTINGS_DEFAULTS } from '../../src/entity/document-model/document-settings/document-settings'
import type { Point, ScheduleGeometry, TaskGeometry } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { dateAtX, type ScheduleLayout } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import {
  frameLoop,
  type FrameEnvironment,
  type FrameLoop,
  type ScreenWiring,
} from '../../src/framework/single-html-shell/frame-loop'
import { boxOfBar, midY, type Box } from './cr-430-bench'

const TEMPLATE = JSON.parse(
  readFileSync(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as Record<string, unknown>

export const BAR_UID = 1
export const MILESTONE_UID = 2
export const FRESH_UID = 3
export const FRESH_MILESTONE_UID = 4
export const PAUSED_UID = 5
export const DONE_UID = 6
export const ARROW_UID = 7
export const FADED_UID = 8
export const WIDE_UID = 9
export const FRESH_ARROW_UID = 10

export const PX_PER_DAY_AT_1X = 20

/** @purity pure */
export function april(dayOfMonth: number): string {
  return `2026-04-${String(dayOfMonth).padStart(2, '0')}T00:00:00`
}

/** @purity pure */
export function dayPart(value: string | null | undefined): string | null {
  return value === null || value === undefined ? null : value.slice(0, 10)
}

// Why: a bench task is a root task in its own task group; `over` may name grs keys apart from the task group.
/** @purity pure */
function task(over: Omit<Partial<Task>, 'grs'> & { readonly uid: number; readonly grs?: Partial<Task['grs']> }): Task {
  const { grs, ...rest } = over
  const shape = SHAPES[over.uid]
  const style = shape === undefined ? blankTaskStyle(over.milestone === true) : { ...blankTaskStyle(false), taskShape: shape }
  return {
    siblingIndex: over.uid - 1,
    milestone: false,
    percentComplete: 0,
    ...rest,
    grs: { style, taskGroupId: taskGroupIdOf(over.uid), ...grs },
  } as Task
}

/** @purity pure */
function taskGroupIdOf(uid: number): string {
  return `5a000000-0000-4000-8000-${String(uid).padStart(12, '0')}`
}

/** @purity pure */
function group(id: string, order: number): unknown {
  return {
    id,
    name: `task group ${String(order)}`,
    siblingIndex: order,
    style: { color: { type: 'theme' } },
  }
}

const SHAPES: Readonly<Record<number, 'arrow'>> = {
  [ARROW_UID]: 'arrow',
  [FRESH_ARROW_UID]: 'arrow',
}

const LONG_NAME = 'Alpha that will not fit inside its own actual'

// Spec: T-019
/** @purity pure */
function benchTasks(): readonly Task[] {
  return [
    task({ uid: BAR_UID, name: LONG_NAME, start: april(6), finish: april(24), actualStart: april(8), stop: april(10), resumeValid: true, percentComplete: 29 }),
    task({ uid: MILESTONE_UID, name: 'B', start: april(13), finish: april(13), milestone: true, actualStart: april(17), stop: april(17), resumeValid: true }),
    task({ uid: FRESH_UID, name: LONG_NAME, start: april(6), finish: april(24), predecessorLinks: [{ predecessorUid: BAR_UID, type: 1, linkLag: 0, lagFormat: 7 }] }),
    task({ uid: FRESH_MILESTONE_UID, name: 'D', start: april(13), finish: april(13), milestone: true }),
    task({ uid: PAUSED_UID, name: LONG_NAME, start: april(6), finish: april(24), actualStart: april(8), stop: april(10), resume: april(20), resumeValid: true }),
    task({ uid: DONE_UID, name: 'F', start: april(6), finish: april(24), actualStart: april(8), actualFinish: april(14), resumeValid: false }),
    task({ uid: ARROW_UID, name: 'G', start: april(6), finish: april(24), actualStart: april(8), stop: april(14), resumeValid: true }),
    task({ uid: FADED_UID, name: 'H', start: april(6), finish: april(24), grs: { startSlopeCalendarDays: 3, finishSlopeCalendarDays: 3 } }),
    task({ uid: WIDE_UID, name: 'I', start: april(2), finish: april(28), actualStart: april(3), stop: april(26), resumeValid: true }),
    task({ uid: FRESH_ARROW_UID, name: 'J', start: april(6), finish: april(24) }),
  ]
}

/** @purity pure */
export function benchDocument(settings: Record<string, unknown> = {}): Document {
  const template = structuredClone(TEMPLATE) as Record<string, any>
  const tasks = benchTasks()
  const rows = tasks.map((one) => taskGroupIdOf(one.uid))
  return {
    '$schema': template['$schema'],
    schemaVersionUtc: template['schemaVersionUtc'],
    documentStamp: structuredClone(template['documentStamp']),
    documentSettings: {
      ...structuredClone(template['documentSettings']),
      scrollPosition: {
        type: 'fixed',
        leftEdgeDay: dayPart(april(1)),
        leftEdgeDayOffsetPercent: 0,
        topEdgeTaskGroupId: rows[0],
        topEdgeTaskGroupOffsetPercent: 0,
      },
      // Why: S-1 is a constant (CR-572); the stored dayWidthPx (S-75) carries the day width this bench draws at:
      // the alpha zoomX PX_PER_DAY_AT_1X / S-1 at the S-75 day of zoomX 1 (JDG-3292).
      dayWidthPx: (SETTINGS_DEFAULTS['dayWidthPx'] as number) * (PX_PER_DAY_AT_1X / SETTINGS_CONSTANTS.pxPerDayAt1x),
      ...settings,
    },
    scheduleData: {
      scheduleDataTimeZone: structuredClone(template['scheduleData'].scheduleDataTimeZone),
      highestIssuedUid: 100,
      project: withoutStatusDate(template['scheduleData'].project),
      calendars: structuredClone(template['scheduleData'].calendars),
      tasks,
      taskGroups: rows.map((id, index) => group(id, index)),
    },
  } as unknown as Document
}

/** @purity pure */
function withoutStatusDate(project: Record<string, unknown>): Record<string, unknown> {
  const { statusDate: _statusDate, ...rest } = structuredClone(project)
  return rest
}

const SCREEN: FrameEnvironment = { width: 1400, height: 900, appHeaderHeight: 0, scrollbarThickness: 0 }

const REAL_RAF = (globalThis as Record<string, unknown>)['requestAnimationFrame']

/** @purity non-pure */
export function restoreAnimationFrames(): void {
  if (REAL_RAF === undefined) delete (globalThis as Record<string, unknown>)['requestAnimationFrame']
  else (globalThis as Record<string, unknown>)['requestAnimationFrame'] = REAL_RAF
}

export const NO_MODIFIERS: InputModifiers = { ctrl: false, shift: false, alt: false, meta: false }

/** @purity pure */
export function pointer(
  phase: PointerPhase,
  x: number,
  y: number,
  modifiers: InputModifiers = NO_MODIFIERS,
  button: PointerButton = 'left',
): PointerInput {
  return { kind: 'pointer', phase, button, x, y, modifiers: { ...modifiers }, clickCount: 1 }
}

export interface Stage {
  readonly loop: FrameLoop
  send(input: HumanInput): void
  shown(): readonly string[]
}

/** @purity non-pure */
export function stage(document: Document): Stage {
  const waiting: ((time: number) => void)[] = []
  let handle = 0
  ;(globalThis as Record<string, unknown>)['requestAnimationFrame'] = (callback: (time: number) => void): number => {
    waiting.push(callback)
    handle += 1
    return handle
  }
  const drain = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
      for (const callback of waiting.splice(0, waiting.length)) callback(turn)
    }
  }
  const shapes: string[] = []
  const surface: ScreenSurface = {
    showScreenView: () => undefined,
    readFieldCommit: () => null,
    readScreenPartAt: (): ScreenPart | null => null,
  }
  const wiring: ScreenWiring = { surface, language: 'en' }
  const loop = frameLoop(
    { showSvg: () => undefined } as never,
    document,
    SCREEN,
    wiring,
    undefined,
    ((shape: unknown) => void shapes.push(typeof shape === 'string' ? shape : String(shape))) as never,
  )
  drain()
  return {
    loop,
    send: (input) => {
      loop.receiveInput(input)
      drain()
    },
    shown: () => shapes,
  }
}

/** @purity pure */
export function frameOf(loop: FrameLoop): { geometry: ScheduleGeometry; pxPerDay: number; taskGroupArea: Box; ruler: Box } {
  const values = loop.current()
  if (values === null) throw new Error('the loop has run no frame')
  const boxOf = (rect: { x: number; y: number; width: number; height: number }): Box => ({
    x0: rect.x,
    x1: rect.x + rect.width,
    y0: rect.y,
    y1: rect.y + rect.height,
  })
  return {
    geometry: values.geometry,
    pxPerDay: values.layout.pxPerDay,
    taskGroupArea: boxOf(values.regions.taskGroupArea),
    ruler: boxOf(values.regions.timeRuler),
  }
}

/** @purity pure */
export function taskIn(loop: FrameLoop, uid: number): Task {
  const found = (loop.document().scheduleData.tasks ?? []).find((one) => one.uid === uid)
  if (found === undefined) throw new Error(`the document has no Task ${String(uid)}`)
  return found
}

/** @purity pure */
export function drawnTask(loop: FrameLoop, uid: number): TaskGeometry {
  const found = frameOf(loop).geometry.tasks.find((one) => one.taskUid === uid)
  if (found === undefined) throw new Error(`Task ${String(uid)} is not in this frame`)
  return found
}

/** @purity pure */
export function planBox(loop: FrameLoop, uid: number): Box {
  return boxOfBar(drawnTask(loop, uid).plan, `Task ${String(uid)} plan`)
}

/** @purity pure */
export function actualBox(loop: FrameLoop, uid: number): Box {
  return boxOfBar(drawnTask(loop, uid).actual, `Task ${String(uid)} actual`)
}

/** @purity pure */
function layoutOf(loop: FrameLoop): ScheduleLayout {
  const values = loop.current()
  if (values === null) throw new Error('the loop has run no frame')
  return values.layout
}

/** @purity pure */
export function dayUnder(loop: FrameLoop, x: number): string {
  const found = dateAtX(layoutOf(loop), x)
  if (found === null) throw new Error('the frame drew no time axis under that point')
  const text = dayPart(textOfDay(found))
  if (text === null) throw new Error('the day under that point has no text')
  return text
}

// Why: the middle of the day column, so a released point cannot fall into the
// Why: next day when the column edge moves with the zoom.
/** @purity pure */
export function xOfDay(loop: FrameLoop, isoDay: string): number {
  if (dayOf(isoDay) === null) throw new Error(`${isoDay} is not a day`)
  const wanted = isoDay.slice(0, 10)
  const { taskGroupArea, pxPerDay } = frameOf(loop)
  const step = Math.max(pxPerDay / 16, 0.25)
  let first: number | null = null
  let last: number | null = null
  for (let x = taskGroupArea.x0 + step; x <= taskGroupArea.x1; x += step) {
    if (dayUnder(loop, x) !== wanted) continue
    if (first === null) first = x
    last = x
  }
  if (first === null || last === null) throw new Error(`${isoDay} is not on the screen`)
  return (first + last) / 2
}

/** @purity non-pure */
export function pressAndRelease(built: Stage, at: Point): void {
  built.send(pointer('down', at.x, at.y))
  built.send(pointer('up', at.x, at.y))
}

// Spec: IN-1
/** @purity non-pure */
export function dragTo(built: Stage, at: Point, toX: number, toY: number = at.y): void {
  built.send(pointer('down', at.x, at.y))
  built.send(pointer('move', toX, toY))
  built.send(pointer('up', toX, toY))
}

export { midY }
