// File: dfc-975-a-pulled-dependency-edits-two-tasks.contract.test: Guard cases for DFC-975: each move of a pulled dependency line edits a two-Task copy, never the whole document.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import type {
  HumanInput,
  InputModifiers,
  PointerInput,
  PointerPhase,
} from '../../src/adapter/input-command-translator/input-command-translator'
import type { IconId, ScreenPart, ScreenSurface } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { blankTaskStyle, type Task } from '../../src/entity/document-model/schedule/schedule'
import type { Point } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import type { ScreenRect } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { frameLoop, type FrameEnvironment, type FrameLoop } from '../../src/framework/single-html-shell/frame-loop'
import { specTable } from './spec-table'

const edited = vi.hoisted(() => ({ taskCounts: [] as number[] }))

// Why: NFR-002 is about how much one move edits, which no picture shows;
// the createDependency edits are counted where they are made.
vi.mock('../../src/use-case/edit-document/edit-document', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../src/use-case/edit-document/edit-document')>()
  return {
    ...real,
    editDocument: (...given: Parameters<typeof real.editDocument>) => {
      if (given[1].type === 'createDependency') edited.taskCounts.push(given[0].scheduleData.tasks?.length ?? 0)
      return real.editDocument(...given)
    },
  }
})

const TEMPLATE = JSON.parse(
  readFileSync(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as Record<string, any>

// Spec: PTD-3, FR-009
const PAIR = 2
const OTHER_TASKS = 12
const UID_A = 1
const UID_B = 2
const PX_PER_DAY = 20
const DAYS_RIGHT_OF_B = 4
// Spec: AT-46
const FINISH_TO_START = 1

const rowIdOf = (uid: number): string => `task-group-${uid}`

// Why: each Task sits in a task group of its own; a Task with no predecessor holds no predecessorLinks key.
const task = (uid: number, start: string, finish: string, predecessorLinks: Task['predecessorLinks'] = []): Task => ({
  uid,
  name: `T${uid}`,
  start,
  finish,
  milestone: false,
  percentComplete: 0,
  siblingIndex: uid - 1,
  grs: { style: blankTaskStyle(false), taskGroupId: rowIdOf(uid) },
  ...(predecessorLinks.length === 0 ? {} : { predecessorLinks }),
})

// Why: the other Tasks sit below A and B and hold a dependency of their own,
// so a whole-document edit would carry more than the pair and more than one line.
const fixtureDocument = (): Document => {
  const template = structuredClone(TEMPLATE)
  const others = Array.from({ length: OTHER_TASKS }, (_one, at) => UID_B + 1 + at)
  const firstOther = others[0] as number
  const tasks = [
    task(UID_A, '2026-04-06T00:00:00', '2026-04-10T00:00:00'),
    task(UID_B, '2026-04-20T00:00:00', '2026-04-24T00:00:00'),
    ...others.map((uid) =>
      task(uid, '2026-04-06T00:00:00', '2026-04-10T00:00:00', uid === firstOther + 1 ? [{ predecessorUid: firstOther, type: FINISH_TO_START }] : []),
    ),
  ]
  const { statusDate: _statusDate, ...project } = template.scheduleData.project
  return {
    '$schema': template['$schema'],
    grsJsonVersion: template.grsJsonVersion,
    documentStamp: template.documentStamp,
    documentSettings: {
      ...template.documentSettings,
      dayWidthPx: PX_PER_DAY,
      scheduleCanvasElements: {
        ...template.documentSettings.scheduleCanvasElements,
        isDependencyLineVisible: true,
        isProgressLineVisible: false,
      },
    },
    scheduleData: {
      scheduleDataTimeZone: template.scheduleData.scheduleDataTimeZone,
      highestIssuedUid: 100,
      project,
      calendars: template.scheduleData.calendars,
      tasks,
      taskGroups: tasks.map((one, order) => ({ id: rowIdOf(one.uid), name: `task group ${order}`, siblingIndex: order })),
    },
  } as unknown as Document
}

// Spec: AR-4, T-109
const DEPENDENCY_ARMING_ENTRY: IconId = ((): string => {
  const found = specTable('T-109').rows.find((one) => (one.by['構えている図形'] ?? '').includes('AR-4'))
  if (found === undefined) throw new Error('table T-109 has no entry whose arming is AR-4')
  return found.id
})()

const SCREEN: FrameEnvironment = { width: 1200, height: 700, appHeaderHeight: 0, scrollbarThickness: 0 }
const PALETTE_BOX: ScreenRect = { x: 8, y: SCREEN.height - 56, width: 120, height: 48 }
const NO_MODIFIERS: InputModifiers = { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false }
const realRaf = (globalThis as Record<string, unknown>)['requestAnimationFrame']

afterEach(() => {
  if (realRaf === undefined) delete (globalThis as Record<string, unknown>)['requestAnimationFrame']
  else (globalThis as Record<string, unknown>)['requestAnimationFrame'] = realRaf
})

const inside = (box: ScreenRect, at: Point): boolean =>
  at.x >= box.x && at.x < box.x + box.width && at.y >= box.y && at.y < box.y + box.height

const pointer = (phase: PointerPhase, at: Point): PointerInput => ({
  kind: 'pointer', phase, button: 'left', x: at.x, y: at.y, modifiers: NO_MODIFIERS, clickCount: 1,
})

interface Stage {
  readonly loop: FrameLoop
  send(input: HumanInput): void
}

const stage = (): Stage => {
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
    readScreenPartAt: (x, y): ScreenPart | null =>
      inside(PALETTE_BOX, { x, y })
        ? ({
            part: 'Command Palette', entry: DEPENDENCY_ARMING_ENTRY, format: null, taskGroupId: null,
            resourceUid: null, dividerPanel: null, notificationDismissKey: null,
          } as ScreenPart)
        : null,
  }
  const loop = frameLoop({ showBeneathPicture: () => undefined } as never, fixtureDocument(), SCREEN, { surface, language: 'en' })
  drain()
  return {
    loop,
    send: (input) => {
      loop.receiveInput(input)
      drain()
    },
  }
}

const planBox = (loop: FrameLoop, uid: number): ScreenRect => {
  const plan = loop.current()?.geometry.tasks.find((one) => one.taskUid === uid)?.plan
  if (plan === null || plan === undefined) throw new Error(`Task ${uid} drew no plan bar`)
  const points = plan.form === 'outline' ? plan.points : [plan.from, plan.to]
  const xs = points.map((one) => one.x)
  const ys = points.map((one) => one.y)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
}

// Spec: FR-009
const finishHalf = (box: ScreenRect): Point => ({ x: box.x + box.width * 0.75, y: box.y + box.height / 2 })
const startHalf = (box: ScreenRect): Point => ({ x: box.x + box.width * 0.25, y: box.y + box.height / 2 })

const arm = (built: Stage): void => {
  const at = { x: PALETTE_BOX.x + PALETTE_BOX.width / 2, y: PALETTE_BOX.y + PALETTE_BOX.height / 2 }
  built.send(pointer('down', at))
  built.send(pointer('up', at))
}

describe('DFC-975 / NFR-002, FR-009, PTD-3 -- a pulled dependency line is drawn from a copy of two Tasks', () => {
  it('every move, over nothing and over a partner, edits a document of the pulled Task and one other', () => {
    const built = stage()
    arm(built)
    const b = planBox(built.loop, UID_B)
    const overNothing = { x: b.x + b.width + DAYS_RIGHT_OF_B * PX_PER_DAY, y: finishHalf(planBox(built.loop, UID_A)).y }
    // Step: press A's finish half, then move over nothing and over B's start half
    built.send(pointer('down', finishHalf(planBox(built.loop, UID_A))))
    edited.taskCounts.length = 0
    built.send(pointer('move', overNothing))
    built.send(pointer('move', startHalf(b)))
    expect(edited.taskCounts.length, 'premise: each move drew the draft line FR-009 asks for').toBeGreaterThan(0)
    expect(edited.taskCounts.every((count) => count === PAIR), `NFR-002: counts ${JSON.stringify(edited.taskCounts)}`)
      .toBe(true)
  })

  it('premise: the document behind the draft holds more Tasks than the pair', () => {
    expect(stage().loop.document().scheduleData.tasks?.length).toBeGreaterThan(PAIR)
  })
})
