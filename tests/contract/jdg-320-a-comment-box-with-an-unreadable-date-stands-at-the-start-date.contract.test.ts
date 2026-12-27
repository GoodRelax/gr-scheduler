// File: jdg-320-a-comment-box-with-an-unreadable-date-stands-at-the-start-date.contract.test: JDG-320 (IMPS-830): a free tip whose date-time cannot be read is drawn, and moved, from the start of the document's start date.

import { afterEach, describe, expect, it } from 'vitest'

import type { HumanInput, InputModifiers } from '../../src/adapter/input-command-translator/input-command-translator'
import type { Document } from '../../src/entity/document-model/document/document'
import { NO_MODIFIERS, REQUIREMENTS, restoreAnimationFrames } from '../unit/cr-646-stage'
import { boxOfBar } from '../unit/cr-430-bench'
import {
  COMMENT_ID,
  FREE_UID,
  OTHER_COMMENT_ID,
  april,
  columnLeft,
  commentDrawn,
  commentRow,
  commentStored,
  documentWith,
  freePoint,
  groupOf,
  stage,
  taskDrawn,
  tipOf,
  type Stage,
} from './cr-777-stage'

afterEach(restoreAnimationFrames)

// Spec: IMPS-830
const IMPS_830_DRAWN = '`GRS` は、留める日（`_assets/fig-erd-detail.md` の `AT-113`）が日時として読めない箱も描くこと'
const IMPS_830_GRABBED = '`GRS` は、留める日が読めない箱も掴めるようにすること。'
const IMPS_830_START_DATE =
  '`GRS` は、留める日が読めない箱の留めた点を、留めるタスクグループの、文書の開始日（`_assets/fig-erd-detail.md` の `AT-12`、`Project.startDate`）の位置とすること。'

// Why: the hour has one digit, so the date part reads (2026-04-09) while the date-time does not (IV-14, FR-054).
const UNREADABLE = '2026-04-09T8:00:00'
const START_DATE = april(2, '08:00:00')
const START_DAY = START_DATE.slice(0, 10)
const START_OF_START_DAY = april(2, '00:00:00')

/** @purity pure */
function withStartDate(document: Document, startDate: string | null): Document {
  const scheduleData = document.scheduleData
  const { startDate: _held, ...project } = scheduleData.project ?? {}
  return { ...document, scheduleData: { ...scheduleData, project: startDate === null ? project : { ...project, startDate } } } as Document
}

/** @purity pure */
function staged(startDate: string | null): Stage {
  return stage(withStartDate(documentWith([
    commentRow({ leaderTarget: freePoint(UNREADABLE, groupOf(FREE_UID), 50), bodyOffsetPx: { dx: 60, dy: 40 } }),
    commentRow({ id: OTHER_COMMENT_ID, leaderTarget: freePoint(START_OF_START_DAY, groupOf(FREE_UID), 50), bodyOffsetPx: { dx: 60, dy: 120 } }),
  ]), startDate))
}

/** @purity non-pure */
function sendAt(built: Stage, phases: readonly ('move' | 'down' | 'up')[], at: { x: number; y: number }, modifiers: Partial<InputModifiers> = {}): void {
  for (const phase of phases) {
    built.send({ kind: 'pointer', phase, button: 'left', x: at.x, y: at.y, modifiers: { ...NO_MODIFIERS, ...modifiers }, clickCount: 1 } as HumanInput)
  }
}

type SelectedItem = { readonly kind: string; readonly uid?: number; readonly id?: string }

/** @purity non-pure */
function selectedOf(built: Stage): readonly string[] {
  const items = (built.loop.agentApiSeams().source.readSnapshot().selection as unknown as { readonly items: readonly SelectedItem[] }).items
  return items.map((one) => (one.kind === 'task' ? `task:${String(one.uid)}` : `${one.kind}:${String(one.id)}`)).sort()
}

describe('JDG-320 -- the clauses these cases are driven by', () => {
  it('IMPS-830 still says the box is drawn, can be grabbed, and stands at the start date', () => {
    for (const clause of [IMPS_830_DRAWN, IMPS_830_GRABBED, IMPS_830_START_DATE]) expect(REQUIREMENTS, clause).toContain(clause)
  })
})

describe('IMPS-830: the drawing stands an unreadable free tip at the start of the start date', () => {
  it('draws the box, with its tip where a tip on the start of the start date stands', () => {
    const built = staged(START_DATE)
    expect(commentDrawn(built.loop), 'the box with the unreadable date-time is drawn').not.toBeNull()
    const tip = tipOf(built.loop)
    const control = tipOf(built.loop, OTHER_COMMENT_ID)
    expect(tip.x).toBeCloseTo(control.x, 6)
    expect(tip.y).toBeCloseTo(control.y, 6)
    expect(tip.x).toBeCloseTo(columnLeft(built.loop, START_DAY), 0)
  })

  it('does not stand the tip on the date part it could read (the 9th)', () => {
    const built = staged(START_DATE)
    expect(Math.abs(tipOf(built.loop).x - columnLeft(built.loop, UNREADABLE))).toBeGreaterThan(1)
  })
})

describe('IMPS-830: the drag moves an unreadable free tip from where it is drawn', () => {
  it('a body drag of the selection writes the start of the start date plus the days dragged', () => {
    const built = staged(START_DATE)
    const bar = boxOfBar(taskDrawn(built.loop, FREE_UID)?.plan ?? null, 'the plan bar')
    const from = { x: (bar.x0 + bar.x1) / 2, y: (bar.y0 + bar.y1) / 2 }
    const body = commentDrawn(built.loop)!.body
    sendAt(built, ['move', 'down', 'up'], from)
    sendAt(built, ['move', 'down', 'up'], { x: body.x + body.width / 2, y: body.y + body.height / 2 }, { isShiftPressed: true })
    expect(selectedOf(built), 'premise: the Selection holds the task and the box').toEqual([`commentBox:${COMMENT_ID}`, `task:${FREE_UID}`])
    // Why: a whole week, so the moved task ends on working days and no CR-668 question stops the release.
    const days = 7
    const step = columnLeft(built.loop, april(10)) - columnLeft(built.loop, april(9))
    sendAt(built, ['move', 'down'], from)
    sendAt(built, ['move', 'up'], { x: from.x + days * step, y: from.y })
    const leader = commentStored(built.loop).leaderTarget
    expect(leader.type).toBe('freePoint')
    expect(leader.type === 'freePoint' ? leader.dateTime : null).toBe(april(9, '00:00:00'))
    expect(tipOf(built.loop).x).toBeCloseTo(columnLeft(built.loop, april(9)), 0)
  })
})

describe('IMPS-830 with no start date: the box stands on the day an undated Task stands on (IMPS-2051)', () => {
  it('draws the tip at the start of the earliest start of the laid Tasks', () => {
    const built = staged(null)
    const earliest = (built.loop.document().scheduleData.tasks ?? []).map((one) => String(one.start).slice(0, 10)).sort()[0]!
    expect(commentDrawn(built.loop), 'the box is drawn').not.toBeNull()
    expect(tipOf(built.loop).x).toBeCloseTo(columnLeft(built.loop, earliest), 0)
  })

  it('draws no box when no laid Task has a start either, and keeps its date-time as held', () => {
    const document = withStartDate(documentWith([commentRow({ leaderTarget: freePoint(UNREADABLE, groupOf(FREE_UID), 50) })]), null)
    const undated = { ...document, scheduleData: { ...document.scheduleData, tasks: (document.scheduleData.tasks ?? []).map((one) => ({ ...one, start: 'none' })) } } as Document
    const built = stage(undated)
    expect(commentDrawn(built.loop)).toBeNull()
    expect(commentStored(built.loop).leaderTarget).toEqual(freePoint(UNREADABLE, groupOf(FREE_UID), 50))
  })
})

// Spec: SCN-32, IMPS-830
describe('SCN-32: the author can grab a comment box whose date-time cannot be read', () => {
  it('a pull on the body of the box moves only the box, and the unreadable date-time is kept as held', () => {
    const built = staged(START_DATE)
    const tasksBefore = built.loop.document().scheduleData.tasks
    const body = commentDrawn(built.loop)!.body
    const from = { x: body.x + body.width / 2, y: body.y + body.height / 2 }
    const pull = { dx: 30, dy: 10 }
    built.drag(from.x, from.y, from.x + pull.dx, from.y + pull.dy)
    expect(commentStored(built.loop).bodyOffsetPx).toEqual({ dx: 60 + pull.dx, dy: 40 + pull.dy })
    expect(commentStored(built.loop).leaderTarget).toEqual(freePoint(UNREADABLE, groupOf(FREE_UID), 50))
    expect(built.loop.document().scheduleData.tasks, 'no task moved').toEqual(tasksBefore)
  })
})
