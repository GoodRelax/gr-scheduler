// File: cr-943-slope-panel-and-refusal.contract.test: CR-943 spec-only cases: the two slope fields, the limit of a slope and the refusal told with that limit (SCN-190, SCN-192, SCN-193, SCN-196, SCN-197, SCN-198).

import { afterEach, describe, expect, it } from 'vitest'

import type { DisplayLanguage, PropertyFieldKey } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { writeDocument, refusedMergeItemsHoldOf, refusedSlopeLimitHoldOf, tooDeepTaskGroupHoldOf } from '../../src/framework/single-html-shell/document-write-gate'
import type { FrameLoopParts } from '../../src/framework/single-html-shell/frame-loop'
import { advanceScreenSession, emptyScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import type { DocumentCommand } from '../../src/use-case/edit-document/edit-document'
import { drawnTask, restoreAnimationFrames as restore430, stage } from '../unit/cr-430-stage'
import { asDocument, taskOf, taskRow, visualOf } from '../unit/cr-646-stage'
import { fieldOf, panelOf, taskItem } from './cr-606-stage'
import { SPEC_WORDS } from './cr-610-file-flow-stage'
import { keyOf, restoreAnimationFrames, shiftStage, type ShiftStage } from './cr-757-stage'

afterEach(() => {
  restoreAnimationFrames()
  restore430()
})

const UID = 1
const START = '2026-12-07T08:00:00'
const FINISH = '2026-12-09T17:00:00'
const PX_PER_DAY = 100

type Slopes = { startSlopeElapsedMinutes?: number; finishSlopeElapsedMinutes?: number }

interface Case {
  readonly start?: string
  readonly finish?: string
  readonly slopes?: Slopes
  readonly isTimeShown?: boolean
  readonly shape?: 'chevron'
}

const documentWith = ({ start = START, finish = FINISH, slopes = {}, isTimeShown = true, shape }: Case = {}): Document =>
  asDocument({
    tasks: [
      taskRow(UID, {
        start,
        finish,
        grs: { ...slopes, ...(shape === undefined ? {} : { style: visualOf(false, { taskShape: shape }) }) },
      }),
    ],
    settings: {
      isTimeOfDayVisible: isTimeShown,
      dayWidthPx: PX_PER_DAY,
      scrollPosition: {
        type: 'fixed', leftEdgeDay: '2026-12-06', leftEdgeDayOffsetPercent: 0,
        topEdgeTaskGroupId: '64600000-0000-4000-8000-000000000001', topEdgeTaskGroupOffsetPercent: 0,
      },
    },
  })

const slopesIn = (document: Document, uid = UID) => {
  const { grs } = taskOf(document, uid)
  return { start: grs.startSlopeElapsedMinutes, finish: grs.finishSlopeElapsedMinutes }
}

const fieldIn = (document: Document, row: string, uid = UID) => fieldOf(panelOf(document, taskItem(uid)), row)

const textIn = (document: Document, row: string, uid = UID): string | undefined => fieldIn(document, row, uid).controls[0]?.text

const keyIn = (document: Document, row: string, column: string, uid = UID): PropertyFieldKey => {
  const found = fieldIn(document, row, uid).controls.find((one) => (one.key as { column: string }).column === column)
  if (found === undefined) throw new Error(`premise: row ${row} draws no entry of ${column}`)
  return found.key
}

// Spec: IMPS-2119
const type = (on: ShiftStage, row: 'PR-14' | 'PR-57', text: string, uid = UID): Promise<void> => {
  const column = row === 'PR-14' ? 'grs.startSlopeElapsedMinutes' : 'grs.finishSlopeElapsedMinutes'
  return on.commitField(row, keyIn(on.loop.document(), row, column, uid) as never, text)
}

const wordOf = (part: string, language: DisplayLanguage): string =>
  (SPEC_WORDS['propertyField'] as { part: string; text: Record<DisplayLanguage, string> }[]).find((one) => one.part === part)!.text[language]

const RS_86 =
  (SPEC_WORDS['reasons'] as { specTableRowId: string; text: Record<DisplayLanguage, string>; nextStep: Record<DisplayLanguage, string> }[])
    .find((one) => one.specTableRowId === 'RS-86')!

const told = (on: ShiftStage) =>
  on.lastView().notifications.filter((one) => one.raisedNotifications.some((two) => two.reason === 'RS-86'))

// Spec: IMPS-2122, TX-13
const expectToldWithLimit = (on: ShiftStage, limit: string, language: DisplayLanguage = 'ja'): void => {
  const notice = told(on)
  expect(notice).toHaveLength(1)
  expect(notice[0]?.text).toBe(RS_86.text[language])
  expect(notice[0]?.nextSteps).toEqual([wordOf('slopeLimit', language).replace('{limit}', limit), RS_86.nextStep[language]])
}

const pointsOf = (document: Document) => {
  const bar = drawnTask(stage(document).loop, UID).plan
  if (bar === null || bar.form !== 'outline') throw new Error('premise: the plan is an outline')
  return bar.points
}

const edgesOf = (points: readonly { x: number; y: number }[]) => ({
  left: Math.min(...points.map((one) => one.x)),
  top: Math.min(...points.map((one) => one.y)),
  bottom: Math.max(...points.map((one) => one.y)),
})

// Spec: IMPS-2118, IMPS-2119, FD-4, FD-5
describe('SCN-190 -- a start slope typed in days, hours and minutes', () => {
  it('SCN-190: the row holds one empty entry; 1d 2h 30m writes 1590, the left side slants to 1590 minutes, one undo unsets it', async () => {
    const on = await shiftStage(documentWith())
    expect(fieldIn(on.loop.document(), 'PR-14').controls.map((one) => [one.kind, one.text])).toEqual([['text', '']])
    await type(on, 'PR-14', '1d 2h 30m')
    expect(slopesIn(on.loop.document()).start).toBe(1590)
    const typed = on.loop.document()
    await on.press(keyOf('SK-6'))
    expect(slopesIn(on.loop.document()).start).toBeUndefined()
    const points = pointsOf(typed)
    const { left, top, bottom } = edgesOf(points)
    const topXs = points.filter((one) => Math.abs(one.y - top) < 0.01).map((one) => one.x)
    expect(Math.min(...topXs) - left).toBeCloseTo((1590 / 1440) * PX_PER_DAY, 1)
    expect(points.some((one) => Math.abs(one.x - left) < 0.01 && Math.abs(one.y - bottom) < 0.01)).toBe(true)
  })

  it('SCN-190: 30h is written back as 1d 6h', async () => {
    const on = await shiftStage(documentWith())
    await type(on, 'PR-14', '30h')
    expect(slopesIn(on.loop.document()).start).toBe(1800)
    expect(textIn(on.loop.document(), 'PR-14')).toBe('1d 6h')
  })
})

// Spec: IMPS-1907, IMPS-1908, IMPS-2119, FD-5
describe('SCN-192 -- an emptied field is unset, and 0 is not unset', () => {
  const startSide = (document: Document): number[] => {
    const points = pointsOf(document)
    const { left } = edgesOf(points)
    const half = left + (Math.max(...points.map((one) => one.x)) - left) / 2
    return points.filter((one) => one.x < half).map((one) => Math.round((one.x - left) * 100) / 100)
  }

  it('SCN-192: an unreadable text stays, an emptied field draws the default depth, 0m draws flat', async () => {
    const on = await shiftStage(documentWith({ slopes: { startSlopeElapsedMinutes: 1590 }, shape: 'chevron' }))
    await type(on, 'PR-14', '1d 2x')
    expect(slopesIn(on.loop.document()).start).toBe(1590)
    expect(textIn(on.loop.document(), 'PR-14')).toBe('1d 2h 30m')
    await type(on, 'PR-14', '-1h')
    expect(slopesIn(on.loop.document()).start).toBe(1590)
    await type(on, 'PR-14', '')
    expect('startSlopeElapsedMinutes' in taskOf(on.loop.document(), UID).grs).toBe(false)
    const unset = on.loop.document()
    await type(on, 'PR-14', '0m')
    expect(slopesIn(on.loop.document()).start).toBe(0)
    // Why: the drawing stage takes over the animation frames, so every field is typed before a picture is drawn.
    const unsetSide = startSide(unset)
    expect(unsetSide).toEqual(startSide(documentWith({ shape: 'chevron' })))
    expect(Math.max(...unsetSide)).toBeGreaterThan(0)
    expect(Math.max(...startSide(on.loop.document()))).toBe(0)
  })
})

// Spec: IV-12, FD-6, IMPS-2122, RS-86, TX-13
describe('SCN-193 -- a slope longer than start to finish is refused and the limit is told', () => {
  it.each(['ja', 'en'] as const)('SCN-193: 1d 9h lands (3420 in all), 1d 9h 1m is refused and 2d 9h is told (%s)', async (language) => {
    const on = await shiftStage(documentWith({ slopes: { finishSlopeElapsedMinutes: 1440 } }), language)
    await type(on, 'PR-14', '1d 9h')
    expect(slopesIn(on.loop.document()).start).toBe(1980)
    expect(told(on)).toHaveLength(0)
    await type(on, 'PR-14', '1d 9h 1m')
    expect(slopesIn(on.loop.document())).toEqual({ start: 1980, finish: 1440 })
    expectToldWithLimit(on, '2d 9h', language)
  })
})

// Spec: IV-12, FD-6, IMPS-2122, FR-023
describe('SCN-196 -- a finish brought earlier than the slopes allow is refused', () => {
  const bringFinish = (on: ShiftStage): Promise<void> =>
    on.commitField('PR-47', keyIn(on.loop.document(), 'PR-47', 'finish') as never, '2026-12-09 16:45')

  it('SCN-196: the finish stays and 2d 8h 45m is told; with the start slope at 1965 the finish moves and the slopes stay', async () => {
    const slopes = { startSlopeElapsedMinutes: 1980, finishSlopeElapsedMinutes: 1440 }
    const refused = await shiftStage(documentWith({ slopes }))
    await bringFinish(refused)
    expect(taskOf(refused.loop.document(), UID).finish).toBe(FINISH)
    expectToldWithLimit(refused, '2d 8h 45m')

    const on = await shiftStage(documentWith({ slopes }))
    await type(on, 'PR-14', '1d 8h 45m')
    expect(slopesIn(on.loop.document()).start).toBe(1965)
    await bringFinish(on)
    expect(taskOf(on.loop.document(), UID).finish).toBe('2026-12-09T16:45:00')
    expect(slopesIn(on.loop.document())).toEqual({ start: 1965, finish: 1440 })
    expect(told(on)).toHaveLength(0)
  })
})

// Spec: FD-6, IV-12
describe('SCN-197 -- the limit is the minutes from the start to the finish', () => {
  it('SCN-197: 08:00 to 17:00 takes 9h (540), and 1m at the other end is then refused', async () => {
    const on = await shiftStage(documentWith({ finish: '2026-12-07T17:00:00' }))
    await type(on, 'PR-14', '9h')
    expect(slopesIn(on.loop.document()).start).toBe(540)
    await type(on, 'PR-57', '1m')
    expect(slopesIn(on.loop.document()).finish).toBeUndefined()
    expectToldWithLimit(on, '9h')
  })

  it('SCN-197: three whole days that end at 00:00 take 3d (4320)', async () => {
    const on = await shiftStage(documentWith({ start: '2026-12-07T00:00:00', finish: '2026-12-10T00:00:00' }))
    await type(on, 'PR-14', '3d')
    expect(slopesIn(on.loop.document()).start).toBe(4320)
    expect(told(on)).toHaveLength(0)
  })
})

// Spec: IMPS-2120, IMPS-2122, TX-13
describe('SCN-198 -- with the time of day hidden, the limit is still spelled in hours', () => {
  it.each(['ja', 'en'] as const)('SCN-198: 1 day typed on a 9 hour task writes nothing and 9h is told (%s)', async (language) => {
    const on = await shiftStage(documentWith({ finish: '2026-12-07T17:00:00', isTimeShown: false }), language)
    await type(on, 'PR-14', '1')
    expect(slopesIn(on.loop.document()).start).toBeUndefined()
    expectToldWithLimit(on, '9h', language)
  })

  // Why: RS-86 without a limit is a replacement whose document breaks IV-12.
  it.each([[true, 540], [false, null]])('SCN-198: a refusal without a limit, with the told one standing %s, leaves the limit %j', (isStanding, expected) => {
    const document = asDocument({ tasks: [taskRow(UID, { start: START, finish: '2026-12-07T17:00:00' })] })
    const hold = refusedSlopeLimitHoldOf()
    hold.note(540)
    const raising = { type: 'notificationRaised', reason: 'RS-86', affectedCount: null, callerName: null, fieldName: null, characterLimit: null } as const
    const session = isStanding ? advanceScreenSession(emptyScreenSession, raising).state : emptyScreenSession
    const held = { document, history: { done: [], undone: [] } }
    const raised: string[] = []
    const parts = {
      readSession: () => session,
      readHeld: () => held,
      documentHolder: { read: () => held, replace: () => undefined },
      changeAudience: { deliver: () => undefined },
      refusedSlopeLimit: hold,
      refusedMergeItems: refusedMergeItemsHoldOf(),
      tooDeepTaskGroup: tooDeepTaskGroupHoldOf(),
      raiseNotification: (reason: string) => void raised.push(reason),
    } as unknown as FrameLoopParts
    const missing = { type: 'editTask', taskUid: 999, set: { name: 'x' } } as unknown as DocumentCommand
    writeDocument(parts, [missing], stage(document).loop.current()!, true)
    expect(raised).toHaveLength(1)
    expect(hold.read()).toBe(expected)
  })

  // Why: the smallest span is told whichever refused task comes first.
  it.each([[[1, 2]], [[2, 1]]])('SCN-198: two refused tasks tell the shorter span, written in the order %j', (order) => {
    const document = asDocument({
      tasks: [taskRow(1, { start: START, finish: FINISH }), taskRow(2, { start: START, finish: '2026-12-07T17:00:00' })],
    })
    const frame = stage(document).loop.current()!
    const hold = refusedSlopeLimitHoldOf()
    const raised: string[] = []
    let held = { document, history: { done: [], undone: [] } }
    const parts = {
      readSession: () => emptyScreenSession,
      readHeld: () => held,
      documentHolder: { read: () => held, replace: (next: typeof held) => void (held = next) },
      changeAudience: { deliver: () => undefined },
      refusedSlopeLimit: hold,
      refusedMergeItems: refusedMergeItemsHoldOf(),
      tooDeepTaskGroup: tooDeepTaskGroupHoldOf(),
      raiseNotification: (reason: string) => void raised.push(reason),
    } as unknown as FrameLoopParts
    const commands = order.map((taskUid) => ({ type: 'editTask', taskUid, set: { grs: { startSlopeElapsedMinutes: 5000 } } }) as unknown as DocumentCommand)
    writeDocument(parts, commands, frame, true)
    expect(raised).toEqual(['RS-86'])
    expect(hold.read()).toBe(540)
  })
})
