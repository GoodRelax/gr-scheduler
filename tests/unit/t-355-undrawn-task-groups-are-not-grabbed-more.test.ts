// File: t-355-undrawn-task-groups-are-not-grabbed-more.test: FR-108 table T-355: a Task and the boxes of a task group that group LOD, a fold or storing leaves undrawn cannot be grabbed.

import { afterEach, describe, expect, it } from 'vitest'

import type { Point } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { day, documentOf, groupIdOf, pointer, restoreAnimationFrames, stage, type Stage } from './t-394-stage'

afterEach(restoreAnimationFrames)

type ShowMode = 'automatic' | 'shown' | 'hiddenUntilZoomIn' | 'hidden'

const COMMENT_ID = '35500000-0000-4000-8000-0000000000c1'
const HIGHLIGHT_ID = '35500000-0000-4000-8000-0000000000c2'
const CHILD_UID = 2

// Why: task group 2 is the child of task group 1 and the last row, so hiding it leaves its place empty rather than moving another row there.
const scene = (childShowMode: ShowMode): Stage =>
  stage(
    documentOf(
      [
        { uid: 1, part: { name: 'Basic design', start: day(6), finish: day(10) } },
        { uid: CHILD_UID, part: { name: 'Detailed design', start: day(13), finish: day(20) } },
      ],
      { verticalZoom: { ratio: 1, automaticallyShownDepth: 1 } },
      (draft) => {
        const child = draft['scheduleData'].taskGroups[1]
        child.parentTaskGroupId = groupIdOf(1)
        child.siblingIndex = 0
        if (childShowMode !== 'automatic') child.showMode = childShowMode
        draft['scheduleData'].commentBoxes = [
          {
            id: COMMENT_ID,
            text: 'note',
            style: {
              fill: { color: { type: 'theme' }, opacityPercent: 100 },
              stroke: { color: { type: 'theme' }, opacityPercent: 100, widthPx: 1 },
              font: { color: { type: 'theme' }, sizePx: 10 },
            },
            leaderTarget: { type: 'freePoint', dateTime: day(25), taskGroupId: groupIdOf(2), taskGroupTopOffsetPercent: 50 },
            bodyOffsetPx: { dx: 0, dy: 0 },
          },
        ]
        draft['scheduleData'].highlightBoxes = [
          {
            id: HIGHLIGHT_ID,
            style: { fill: { color: { type: 'theme' }, opacityPercent: 50 }, stroke: { color: { type: 'theme' }, widthPx: 1 } },
            firstDay: '2026-05-04',
            lastDay: '2026-05-12',
            firstTaskGroupId: groupIdOf(2),
            lastTaskGroupId: groupIdOf(2),
          },
        ]
      },
    ),
  )

const picked = (one: Stage): readonly string[] =>
  (one.loop.agentApiSeams().source.readSnapshot().selection as unknown as { items: { kind: string; uid?: number; id?: string }[] }).items.map(
    (item) => `${item.kind}:${item.uid ?? item.id ?? ''}`,
  )

const press = (one: Stage, at: Point): readonly string[] => {
  one.send(pointer('down', at))
  one.send(pointer('up', at))
  return picked(one)
}

// Why: the three places are read off the scene where task group 2 is drawn; a highlight box is grabbed by its frame (T-246 HB-12).
const placesOf = (): { task: Point; comment: Point; highlight: Point } => {
  const shown = scene('shown')
  const geometry = shown.geometry()
  const plan = geometry.tasks.find((t) => t.taskUid === CHILD_UID)?.plan
  const comment = geometry.commentBoxes.find((c) => c.id === COMMENT_ID)
  const highlight = geometry.highlightBoxes.find((h) => h.id === HIGHLIGHT_ID)
  expect(plan, 'premise: the Task of task group 2 is drawn when it is shown').toBeDefined()
  expect(comment, 'premise: the comment box is drawn when its task group is shown').toBeDefined()
  expect(highlight, 'premise: the highlight box is drawn when its task group is shown').toBeDefined()
  const points = plan!.form === 'outline' ? plan!.points : [plan!.from, plan!.to]
  const places = {
    task: { x: points.reduce((s, p) => s + p.x, 0) / points.length, y: points.reduce((s, p) => s + p.y, 0) / points.length },
    comment: { x: comment!.body.x + comment!.body.width / 2, y: comment!.body.y + comment!.body.height / 2 },
    highlight: { x: highlight!.box.x + highlight!.box.width / 4, y: highlight!.box.y },
  }
  expect(press(shown, places.task), 'premise: a press there grabs the Task').toEqual([`task:${CHILD_UID}`])
  expect(press(shown, places.comment), 'premise: a press there grabs the comment box').toEqual([`commentBox:${COMMENT_ID}`])
  expect(press(shown, places.highlight), 'premise: a press there grabs the highlight box').toEqual([`highlightBox:${HIGHLIGHT_ID}`])
  restoreAnimationFrames()
  return places
}

describe('T-355 a task group left undrawn holds nothing a press can grab', () => {
  // Spec: NG-6
  it('while group LOD leaves the deeper task group undrawn, its Task and its comment and highlight boxes are not grabbed', () => {
    const places = placesOf()
    const lod = scene('automatic')
    expect(lod.geometry().tasks.map((t) => t.taskUid), 'premise: group LOD draws only the shallow task group').toEqual([1])
    expect(press(lod, places.task)).toEqual([])
    expect(press(lod, places.comment)).toEqual([])
    expect(press(lod, places.highlight)).toEqual([])
  })

  // Spec: NG-7
  it('while the task group they point at is folded away, the comment box and the highlight box are not grabbed', () => {
    const places = placesOf()
    const folded = scene('hiddenUntilZoomIn')
    expect(folded.geometry().tasks.map((t) => t.taskUid), 'premise: the folded task group is not drawn').toEqual([1])
    expect(press(folded, places.comment)).toEqual([])
    expect(press(folded, places.highlight)).toEqual([])
  })

  // Spec: NG-8
  it('while the task group is stored in its parent, its Task and its comment and highlight boxes are not grabbed', () => {
    const places = placesOf()
    const stored = scene('hidden')
    expect(stored.geometry().tasks.map((t) => t.taskUid), 'premise: the stored task group is not drawn').toEqual([1])
    expect(press(stored, places.task)).toEqual([])
    expect(press(stored, places.comment)).toEqual([])
    expect(press(stored, places.highlight)).toEqual([])
  })
})
