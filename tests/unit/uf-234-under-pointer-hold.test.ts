// File: uf-234-under-pointer-hold.test: UF-234 spec-only tests: what is under the pointer (EZ-2, IN-3) -- the walk that answers the grab and the hint (table T-023d, EZ-6), and the hint target the icon's wait follows.

import { describe, expect, it, vi } from 'vitest'

import type { PointerInput } from '../../src/adapter/input-command-translator/input-command-translator'
import type { ScreenPart } from '../../src/adapter/screen-renderer/screen-renderer'
import type { FrameLoopParts, FrameValues } from '../../src/framework/single-html-shell/frame-loop'
import {
  answersAtPointerOf,
  noteHintTarget,
  rereadPartAfterDraw,
  underPointerHoldOf,
  type HintHolder,
} from '../../src/framework/single-html-shell/under-pointer-hold'
import { regionAtPointer } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { emptyScreenSession, type ScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { G, MODS, barOf, centerOf, emptyPoint, sceneOf, type Loose, type Scene } from './cr-631-scene'

type AnswerParts = Pick<FrameLoopParts, 'readSession' | 'underPointer'>
type NoteParts = Pick<FrameLoopParts, 'underPointer' | 'beginHintTargetDwell' | 'sendToSession'>
type RereadParts = Pick<FrameLoopParts, 'underPointer' | 'pointerPress' | 'screen' | 'beginHintTargetDwell' | 'sendToSession'>

const SCENE: Scene = sceneOf(null)

const FRAME = {
  regions: SCENE.context.regions,
  layout: SCENE.context.layout,
  geometry: SCENE.geometry,
  settingsMeasuredWith: SCENE.settings,
  isPictureAtStoredZoom: true,
  unstoredZoom: null,
} as unknown as FrameValues

const sessionWith = (screen: Loose = {}): ScreenSession =>
  ({ ...emptyScreenSession, screen: { ...emptyScreenSession.screen, ...screen } }) as unknown as ScreenSession

const answerPartsOf = (session: ScreenSession = sessionWith()): AnswerParts => ({
  readSession: () => session,
  underPointer: underPointerHoldOf(),
})

const BAR = centerOf(barOf(SCENE, G))
const EMPTY = emptyPoint(SCENE)
const HEADER = { x: 10, y: 10 }

const partOf = (entry: string | null, extra: Loose = {}): ScreenPart =>
  ({ part: 'commandPalette', entry, format: null, taskGroupId: null, resourceUid: null, dividerPanel: null, notificationDismissKey: null, ...extra }) as unknown as ScreenPart

const moveAt = (x: number, y: number): PointerInput => ({
  kind: 'pointer',
  phase: 'move',
  button: 'left',
  x,
  y,
  modifiers: MODS,
  clickCount: 0,
})

// Spec: T-023d, EZ-6, GR-23, DC-1, DC-4
describe('answersAtPointerOf: one walk answers the grab and the hint under the pointer (table T-023d, EZ-6)', () => {
  it('EZ-6: over a task bar in the Task Group Lanes the walk answers that task as both the grab and the hint holder', () => {
    expect(regionAtPointer(FRAME.regions, BAR.x, BAR.y)).toBe('taskGroupLanes')
    const answers = answersAtPointerOf(answerPartsOf(), FRAME, BAR.x, BAR.y, null)
    expect(answers.hit?.item).toMatchObject({ kind: 'task', taskUid: G })
    expect(answers.hint).toEqual({ kind: 'task', taskUid: G })
  })

  it('T-023d: an empty point of the lanes answers no grab and no hint', () => {
    expect(answersAtPointerOf(answerPartsOf(), FRAME, EMPTY.x, EMPTY.y, null)).toEqual({ hit: null, hint: null })
  })

  it('T-023d: a UI part drawn over the bar takes the pointer, so the schedule answers nothing beneath it', () => {
    const answers = answersAtPointerOf(answerPartsOf(), FRAME, BAR.x, BAR.y, partOf('IC-12'))
    expect(answers).toEqual({ hit: null, hint: null })
  })

  it('T-023d: a point outside the Task Group Lanes answers no grab and no hint', () => {
    expect(regionAtPointer(FRAME.regions, HEADER.x, HEADER.y)).not.toBe('taskGroupLanes')
    expect(answersAtPointerOf(answerPartsOf(), FRAME, HEADER.x, HEADER.y, null)).toEqual({ hit: null, hint: null })
  })

  // Why: CR-870 (BGQA21 Q7 = a) -- the hint is answered in the mode too (EZ-6), the press still is not (PTD-2).
  it.each(['placingCursorA', 'placingCursorB'])(
    'EZ-6, PTD-2: in Dual Cursor mode (%s) a task bar answers its hint holder, but no grab',
    (child) => {
      const session = sessionWith({ currentDualCursorModeState: { kind: 'on', child: { kind: child } } })
      const answers = answersAtPointerOf(answerPartsOf(session), FRAME, BAR.x, BAR.y, null)
      expect(answers.hint, 'EZ-6: the hint is hit in the mode').toEqual({ kind: 'task', taskUid: G })
      expect(answers.hit, 'PTD-2: no press hit in the mode, so nothing is grabbed').toBeNull()
    },
  )

  it('T-023d: the walk of one drawn geometry is built once and answers every input over it', () => {
    const parts = answerPartsOf()
    const walkOver = vi.spyOn(parts.underPointer, 'walkOver')
    answersAtPointerOf(parts, FRAME, BAR.x, BAR.y, null)
    answersAtPointerOf(parts, FRAME, EMPTY.x, EMPTY.y, null)
    expect(walkOver).toHaveBeenCalledTimes(2)
    expect(walkOver.mock.results[0]?.value).toBe(walkOver.mock.results[1]?.value)
  })

  it('T-023d: the landed link of a shown landing mark is handed to the walk; a hidden mark hands none', () => {
    const landedLink = { predecessorUid: G, successorUid: 7 }
    const shown = sessionWith({
      currentLandingMarkDisplayState: { kind: 'shown', landedBy: null, landedLink, landedTarget: null, landedRelatedTasks: [] },
    })
    const shownParts = answerPartsOf(shown)
    const shownWalk = vi.spyOn(shownParts.underPointer, 'walkOver')
    answersAtPointerOf(shownParts, FRAME, BAR.x, BAR.y, null)
    expect(shownWalk).toHaveBeenCalledWith(FRAME.geometry, landedLink)

    const hiddenParts = answerPartsOf()
    const hiddenWalk = vi.spyOn(hiddenParts.underPointer, 'walkOver')
    answersAtPointerOf(hiddenParts, FRAME, BAR.x, BAR.y, null)
    expect(hiddenWalk).toHaveBeenCalledWith(FRAME.geometry, null)
  })
})

interface Noting {
  readonly parts: NoteParts
  readonly dwell: ReturnType<typeof vi.fn>
  readonly send: ReturnType<typeof vi.fn>
}

const notingOf = (): Noting => {
  const dwell = vi.fn()
  const send = vi.fn()
  return { parts: { underPointer: underPointerHoldOf(), beginHintTargetDwell: dwell, sendToSession: send }, dwell, send }
}

const overPart = (noting: Noting, part: ScreenPart | null): void => {
  noting.parts.underPointer.holdPart(part, moveAt(1, 1), false)
  noteHintTarget(noting.parts, FRAME)
}

const overHolder = (noting: Noting, hint: HintHolder | null, at = { x: 5, y: 5 }): void => {
  noting.parts.underPointer.holdPart(null, moveAt(at.x, at.y), false)
  noting.parts.underPointer.holdAnswers({ hit: null, hint }, FRAME, at)
  noteHintTarget(noting.parts, FRAME)
}

// Spec: EZ-2, IN-3, EZ-6, FR-037, IMPS-1182
describe('noteHintTarget: the icon wait and the dismissed tooltip follow the hint target, not the moves inside it (EZ-2, IN-3)', () => {
  it('EZ-2: with nothing under the pointer from the start, no target changes, so no wait starts and the session hears nothing', () => {
    const noting = notingOf()
    overPart(noting, null)
    expect(noting.dwell).not.toHaveBeenCalled()
    expect(noting.send).not.toHaveBeenCalled()
  })

  it('EZ-2: entering an icon starts the wait from that moment and tells the session the target changed', () => {
    const noting = notingOf()
    overPart(noting, partOf('IC-12'))
    expect(noting.dwell).toHaveBeenCalledTimes(1)
    expect(noting.send).toHaveBeenCalledTimes(1)
    expect(noting.send).toHaveBeenCalledWith({ type: 'hintTargetChanged' }, FRAME)
    expect(noting.parts.underPointer.hintTarget().icon).toBe('IC-12')
  })

  it('EZ-2: moving inside the same icon does not count the wait again', () => {
    const noting = notingOf()
    overPart(noting, partOf('IC-12'))
    overPart(noting, partOf('IC-12'))
    overPart(noting, partOf('IC-12'))
    expect(noting.dwell).toHaveBeenCalledTimes(1)
    expect(noting.send).toHaveBeenCalledTimes(1)
  })

  it('EZ-2: leaving the icon is a target change, and the next icon entered counts its wait anew', () => {
    const noting = notingOf()
    overPart(noting, partOf('IC-12'))
    overPart(noting, null)
    expect(noting.dwell).toHaveBeenCalledTimes(2)
    expect(noting.parts.underPointer.hintTarget().icon).toBeNull()
    overPart(noting, partOf('IC-13'))
    expect(noting.dwell).toHaveBeenCalledTimes(3)
    expect(noting.parts.underPointer.hintTarget().icon).toBe('IC-13')
  })

  it('EZ-2: moving straight from one icon to another counts the wait anew on the new icon', () => {
    const noting = notingOf()
    overPart(noting, partOf('IC-12'))
    overPart(noting, partOf('IC-13'))
    expect(noting.dwell).toHaveBeenCalledTimes(2)
    expect(noting.send).toHaveBeenCalledTimes(2)
  })

  // Spec: OP-16
  it('OP-16: beside the figure of a row there is no icon to hint, and coming onto the figure counts the wait anew', () => {
    const noting = notingOf()
    overPart(noting, partOf('IC-12'))
    overPart(noting, partOf('IC-71', { isBesideEntry: true }))
    expect(noting.parts.underPointer.hintTarget().icon).toBeNull()
    expect(noting.parts.underPointer.iconUnderPointer()).toBeNull()
    expect(noting.parts.underPointer.part()?.entry, 'the press still finds the entry').toBe('IC-71')
    overPart(noting, partOf('IC-71'))
    expect(noting.dwell).toHaveBeenCalledTimes(3)
    expect(noting.parts.underPointer.iconUnderPointer()).toBe('IC-71')
  })

  it('EZ-2: the same icon on another task group row is another target, so the wait counts anew', () => {
    const noting = notingOf()
    overPart(noting, partOf('IC-60', { part: 'taskGroupPanel', taskGroupId: 'top' }))
    overPart(noting, partOf('IC-60', { part: 'taskGroupPanel', taskGroupId: 'mid' }))
    expect(noting.dwell).toHaveBeenCalledTimes(2)
    expect(noting.parts.underPointer.hintTarget().iconRow).toBe('mid')
  })

  it('FR-037: moving from one scrollbar to the other is a target change', () => {
    const noting = notingOf()
    overPart(noting, partOf(null, { part: 'scrollbar', scrollbarAxis: 'horizontal' }))
    overPart(noting, partOf(null, { part: 'scrollbar', scrollbarAxis: 'vertical' }))
    expect(noting.dwell).toHaveBeenCalledTimes(2)
    expect(noting.parts.underPointer.hintTarget().scrollbarAxis).toBe('vertical')
  })

  it('IMPS-1182: leaving the scrollbar is a target change', () => {
    const noting = notingOf()
    overPart(noting, partOf(null, { part: 'scrollbar', scrollbarAxis: 'horizontal' }))
    overPart(noting, null)
    expect(noting.dwell).toHaveBeenCalledTimes(2)
    expect(noting.parts.underPointer.hintTarget().scrollbarAxis).toBeNull()
  })

  it('EZ-6: a task under the pointer is a hint target; moving along the same task is not a new one', () => {
    const noting = notingOf()
    overHolder(noting, { kind: 'task', taskUid: G }, { x: 5, y: 5 })
    expect(noting.dwell).toHaveBeenCalledTimes(1)
    expect(noting.parts.underPointer.hintTarget().hint).toEqual({ kind: 'task', taskUid: G })
    overHolder(noting, { kind: 'task', taskUid: G }, { x: 9, y: 5 })
    expect(noting.dwell).toHaveBeenCalledTimes(1)
    expect(noting.send).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['another task', { kind: 'task', taskUid: 2 }],
    ['the deadline mark of the same task', { kind: 'deadline', taskUid: G }],
    ['the baseline outline of the same task', { kind: 'baseline', taskUid: G }],
  ] as const)('EZ-6: moving from a task to %s is a new hint target', (_name, next) => {
    const noting = notingOf()
    overHolder(noting, { kind: 'task', taskUid: G })
    overHolder(noting, next, { x: 9, y: 5 })
    expect(noting.dwell).toHaveBeenCalledTimes(2)
    expect(noting.parts.underPointer.hintTarget().hint).toEqual(next)
  })

  it('EZ-6: leaving the task for an empty point is a target change', () => {
    const noting = notingOf()
    overHolder(noting, { kind: 'task', taskUid: G })
    overHolder(noting, null, { x: 9, y: 5 })
    expect(noting.dwell).toHaveBeenCalledTimes(2)
    expect(noting.parts.underPointer.hintTarget().hint).toBeNull()
  })
})

interface Rereading {
  readonly parts: RereadParts
  readonly read: ReturnType<typeof vi.fn>
  readonly dwell: ReturnType<typeof vi.fn>
  readonly send: ReturnType<typeof vi.fn>
}

const rereadingOf = (drawn: ScreenPart | null, pressed: unknown = null): Rereading => {
  const read = vi.fn(() => drawn)
  const dwell = vi.fn()
  const send = vi.fn()
  const parts = {
    underPointer: underPointerHoldOf(),
    pointerPress: { pressed: () => pressed },
    screen: { surface: { readScreenPartAt: read } },
    beginHintTargetDwell: dwell,
    sendToSession: send,
  } as unknown as RereadParts
  return { parts, read, dwell, send }
}

const restOver = (rereading: Rereading, part: ScreenPart | null): void => {
  rereading.parts.underPointer.pointTo({ x: 7, y: 9 })
  rereading.parts.underPointer.holdPart(part, moveAt(7, 9), false)
  noteHintTarget(rereading.parts, FRAME)
  rereading.dwell.mockClear()
  rereading.send.mockClear()
}

// Spec: IN-3, SV-14, EZ-2
describe('rereadPartAfterDraw: a draw that takes the part from under a still pointer moves the hint target (IN-3, SV-14)', () => {
  it('IN-3: before the pointer has come onto the page there is no point, so nothing is read and nothing is told', () => {
    const rereading = rereadingOf(partOf('IC-12'))
    rereadPartAfterDraw(rereading.parts, FRAME)
    expect(rereading.read).not.toHaveBeenCalled()
    expect(rereading.send).not.toHaveBeenCalled()
    expect(rereading.parts.underPointer.part()).toBeNull()
  })

  it('IN-3: while a press is held the drag reads its own parts, so the draw reads nothing', () => {
    const rereading = rereadingOf(null, { kind: 'held' })
    restOver(rereading, partOf('IC-127'))
    rereadPartAfterDraw(rereading.parts, FRAME)
    expect(rereading.read).not.toHaveBeenCalled()
    expect(rereading.parts.underPointer.part()?.entry).toBe('IC-127')
    expect(rereading.send).not.toHaveBeenCalled()
  })

  it('EZ-2: the same part still under the pointer after the draw starts no wait and tells the session nothing', () => {
    const rereading = rereadingOf(partOf('IC-127'))
    restOver(rereading, partOf('IC-127'))
    rereadPartAfterDraw(rereading.parts, FRAME)
    expect(rereading.read).toHaveBeenCalledWith(7, 9)
    expect(rereading.dwell).not.toHaveBeenCalled()
    expect(rereading.send).not.toHaveBeenCalled()
  })

  it('SV-14: Esc closing the Search Window leaves nothing under the still pointer, and the session hears the target changed', () => {
    const rereading = rereadingOf(null)
    restOver(rereading, partOf('IC-127'))
    rereadPartAfterDraw(rereading.parts, FRAME)
    expect(rereading.parts.underPointer.part()).toBeNull()
    expect(rereading.parts.underPointer.hintTarget().icon).toBeNull()
    expect(rereading.dwell).toHaveBeenCalledTimes(1)
    expect(rereading.send).toHaveBeenCalledWith({ type: 'hintTargetChanged' }, FRAME)
  })
})
