// File: t-394-making-a-dependency-by-its-two-sides.test: T-394: the armed dependency line makes its kind from the two sides, and a refused line leaves the arm and the document as they were.

import { afterEach, describe, expect, it } from 'vitest'

import { bare, specTable } from '../contract/spec-table'
import {
  arrowedLines,
  day,
  documentOf,
  groupIdOf,
  leftHalf,
  linksOf,
  planBoxOf,
  restoreAnimationFrames,
  rightHalf,
  stage,
  type Stage,
} from './t-394-stage'

afterEach(restoreAnimationFrames)

type Side = 'start' | 'finish'

// Spec: T-018
const KIND_BY_SIDES: ReadonlyMap<string, number> = new Map(
  specTable('T-018').rows.map((row) => {
    const name = bare(row.by['名'] ?? '')
    const found = /（(開始|終了) → (開始|終了)）/.exec(name)
    if (found === null) throw new Error(`table T-018 names a kind this file cannot read: ${name}`)
    const sideOf = (word: string): Side => (word === '開始' ? 'start' : 'finish')
    return [`${sideOf(found[1] as string)}>${sideOf(found[2] as string)}`, Number(bare(row.by['`linkType`'] ?? row.by['linkType'] ?? ''))]
  }),
)

const PAIRS: readonly (readonly [number, number])[] = [
  [1, 2],
  [3, 4],
  [5, 6],
  [7, 8],
]

const HIGHLIGHT_ID = '39400000-0000-4000-8000-0000000000ff'

// Why: each pair stands in its own two rows, its successor well after its predecessor; a highlight box covers empty days.
const scene = (): Stage =>
  stage(
    documentOf(
      PAIRS.flatMap(([from, to]) => [
        { uid: from, part: { name: `Basic design ${from}`, start: day(6), finish: day(10) } },
        { uid: to, part: { name: `Detailed design ${to}`, start: day(14), finish: day(18) } },
      ]),
      {},
      (draft) => {
        draft['scheduleData'].highlightBoxes = [
          {
            id: HIGHLIGHT_ID,
            style: { fill: { color: { type: 'theme' }, opacityPercent: 50 }, stroke: { color: { type: 'theme' }, widthPx: 1 } },
            firstDay: '2026-04-24',
            lastDay: '2026-04-30',
            firstTaskGroupId: groupIdOf(1),
            lastTaskGroupId: groupIdOf(8),
          },
        ]
      },
    ),
  )

const halfOf = (built: Stage, uid: number, side: Side) =>
  side === 'start' ? leftHalf(planBoxOf(built.geometry(), uid)) : rightHalf(planBoxOf(built.geometry(), uid))

describe('T-394 -- the kind of a made dependency comes from the two sides alone', () => {
  // Spec: IMPS-341
  it('the four side pairs make the four kinds of table T-018, one each', () => {
    expect(KIND_BY_SIDES.size, 'premise: table T-018 holds four side pairs').toBe(4)
    const built = scene()
    built.arm()
    const pairs: readonly (readonly [Side, Side])[] = [
      ['finish', 'start'],
      ['start', 'finish'],
      ['finish', 'finish'],
      ['start', 'start'],
    ]
    pairs.forEach(([from, into], index) => {
      const [pred, succ] = PAIRS[index]!
      built.drag(halfOf(built, pred, from), halfOf(built, succ, into))
    })
    const made = linksOf(built.loop.document())
    expect(made).toHaveLength(4)
    pairs.forEach(([from, into], index) => {
      const [pred, succ] = PAIRS[index]!
      const one = made.find((l) => l.from === pred && l.to === succ)
      expect(one?.type, `${from} -> ${into}`).toBe(KIND_BY_SIDES.get(`${from}>${into}`))
    })
    expect(new Set(made.map((one) => one.type)).size).toBe(4)
  })
})

describe('T-394 -- the dependencies of table T-018b are not made, and a refusal keeps the arm', () => {
  // Spec: IMPS-337
  it('a line released on its own task, a second line between the same two tasks and a line released on a highlight box make nothing', () => {
    const built = scene()
    built.arm()
    built.drag(halfOf(built, 1, 'finish'), halfOf(built, 2, 'start'))
    expect(linksOf(built.loop.document()), 'premise: the first line is made').toHaveLength(1)
    built.drag(halfOf(built, 3, 'finish'), halfOf(built, 3, 'start'))
    built.drag(halfOf(built, 1, 'finish'), halfOf(built, 2, 'finish'))
    const box = built.geometry().highlightBoxes.find((one) => one.id === HIGHLIGHT_ID)
    expect(box, 'premise: the highlight box is drawn').toBeDefined()
    built.drag(halfOf(built, 5, 'finish'), { x: box!.box.x + box!.box.width / 2, y: box!.box.y + box!.box.height / 2 })
    expect(linksOf(built.loop.document()).map((one) => `${one.from}>${one.to}`)).toEqual(['1>2'])
  })

  // Spec: IMPS-339, IMPS-340, SCN-15
  it('SCN-15 after a refused line the document and the drawn lines are as before, and the next line is made without arming again', () => {
    const built = scene()
    built.arm()
    built.drag(halfOf(built, 1, 'finish'), halfOf(built, 2, 'start'))
    const before = JSON.stringify(built.loop.document())
    const drawnBefore = arrowedLines(built.svg())
    expect(drawnBefore, 'premise: the made line is drawn').toHaveLength(1)
    built.drag(halfOf(built, 1, 'finish'), halfOf(built, 2, 'start'))
    expect(JSON.stringify(built.loop.document())).toBe(before)
    expect(arrowedLines(built.svg())).toEqual(drawnBefore)
    built.drag(halfOf(built, 3, 'finish'), halfOf(built, 4, 'start'))
    expect(linksOf(built.loop.document()).map((one) => `${one.from}>${one.to}`)).toEqual(['1>2', '3>4'])
  })

  // Spec: SCN-15, DN-2, IMPS-337, IMPS-339, IMPS-340
  // Why: SCN-15 refuses every edge FR-009 refuses. Between two different tasks only DN-2 of table T-018b applies, and DN-2
  // refuses the same predecessor and successor whatever the kind, so a line of another kind is refused as the same line is.
  it('SCN-15 a line of another kind between the same two tasks makes nothing, leaves no drawn arrow and keeps the arm', () => {
    const built = scene()
    built.arm()
    built.drag(halfOf(built, 1, 'finish'), halfOf(built, 2, 'start'))
    const before = JSON.stringify(built.loop.document())
    const drawnBefore = arrowedLines(built.svg())
    expect(drawnBefore, 'premise: the made line is drawn').toHaveLength(1)
    const otherKinds: readonly (readonly [Side, Side])[] = [
      ['start', 'finish'],
      ['finish', 'finish'],
      ['start', 'start'],
    ]
    for (const [from, into] of otherKinds) {
      built.drag(halfOf(built, 1, from), halfOf(built, 2, into))
      expect(JSON.stringify(built.loop.document()), `DN-2: ${from} -> ${into} between 1 and 2 is not made`).toBe(before)
      expect(arrowedLines(built.svg()), `IMPS-339: ${from} -> ${into} leaves no drawn arrow`).toEqual(drawnBefore)
    }
    built.drag(halfOf(built, 3, 'finish'), halfOf(built, 4, 'start'))
    expect(linksOf(built.loop.document()).map((one) => `${one.from}>${one.to}`), 'IMPS-340: the arm stays after the refusals').toEqual(['1>2', '3>4'])
  })
})
