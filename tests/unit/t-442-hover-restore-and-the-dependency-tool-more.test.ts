// FR-107 table T-442: a highlight box in a stopped move, what a hover darkens, a ring-restored actual, and where the armed dependency tool answers.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/json-codec'
import { documentFromMspdi, mspdiFromDocument } from '../../src/adapter/document-codec/mspdi-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { grabSizesOf, itemAtPointer } from '../../src/entity/layout-engine/item-hit-area/item-hit-area'
import type { Point, ScheduleGeometry } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { boxOfRect, markerBoxOf, midX, midY, pointAnswering, resumeBoxOf, scanGrabAreas, type Box } from './cr-430-bench'
import * as bench from './cr-430-stage'
import {
  BAR_UID,
  DONE_UID,
  FADED_UID,
  FRESH_ARROW_UID,
  FRESH_MILESTONE_UID,
  FRESH_UID,
  MILESTONE_UID,
  PAUSED_UID,
  WIDE_UID,
  benchDocument,
  xOfDay,
} from './cr-430-stage'
import { day, documentOf, linksOf, pointer, restoreAnimationFrames, stage, type Stage } from './t-394-stage'

afterEach(() => {
  restoreAnimationFrames()
  bench.restoreAnimationFrames()
})

const TEMPLATE = readFileSync(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8')
const ELEMENTS = (JSON.parse(TEMPLATE) as Record<string, any>)['documentSettings']['scheduleCanvasElements'] as Record<string, unknown>
const shown = (over: Record<string, unknown> = {}) => ({
  scheduleCanvasElements: { ...ELEMENTS, isProgressStatusMarkVisible: true, isDependencyLineVisible: true, isPercentCompleteLabelVisible: true, ...over },
})

const boxCenter = (box: Box | null, what: string): Point => {
  expect(box, `premise: ${what} is drawn`).not.toBeNull()
  return { x: midX(box as Box), y: midY(box as Box) }
}

const areaOf = (one: { loop: { current(): any } }): Box => {
  const rect = one.loop.current().regions.taskGroupArea
  return { x0: rect.x, x1: rect.x + rect.width, y0: rect.y, y1: rect.y + rect.height }
}

const HIGHLIGHT_ID = '5a000000-0000-4000-8000-0000000000ff'
const groupIdOfBench = (uid: number): string => `5a000000-0000-4000-8000-${String(uid).padStart(12, '0')}`

const withHighlight = (firstUid: number, lastUid: number): Document => {
  const document = benchDocument(shown()) as unknown as Record<string, any>
  document['scheduleData'].highlightBoxes = [
    {
      id: HIGHLIGHT_ID,
      style: { fill: { color: { type: 'theme' }, opacityPercent: 50 }, stroke: { color: { type: 'theme' }, widthPx: 1 } },
      firstDay: '2026-05-04',
      lastDay: '2026-05-08',
      firstTaskGroupId: groupIdOfBench(firstUid),
      lastTaskGroupId: groupIdOfBench(lastUid),
    },
  ]
  return document as unknown as Document
}

describe('T-442 a highlight box in a selection moved past the last task group', () => {
  const orderOf = (one: bench.Stage): readonly string[] =>
    [...(one.loop.document().scheduleData.taskGroups ?? [])].sort((a, b) => (a.siblingIndex ?? 0) - (b.siblingIndex ?? 0)).map((group) => group.id)
  const boxRows = (one: bench.Stage): readonly number[] => {
    const box = (one.loop.document().scheduleData.highlightBoxes ?? [])[0] as unknown as Record<string, string>
    const order = orderOf(one)
    return [order.indexOf(box['firstTaskGroupId'] as string), order.indexOf(box['lastTaskGroupId'] as string)]
  }
  const groupIndex = (one: bench.Stage, uid: number): number => orderOf(one).indexOf(bench.taskIn(one.loop, uid).grs.taskGroupId)

  // Why: select the upper Task, Shift-add the highlight box, then Shift-drag the lower Task three task groups down.
  const moveDown = (one: bench.Stage, upper: number, lower: number): void => {
    const frame = bench.frameOf(one.loop)
    const at = (uid: number) => pointAnswering(scanGrabAreas(frame.geometry, uid, frame.taskGroupArea), 'GA-9')
    bench.pressAndRelease(one, at(upper))
    const drawn = frame.geometry.highlightBoxes.find((h) => h.id === HIGHLIGHT_ID)
    expect(drawn, 'premise: the highlight box is drawn').toBeDefined()
    const shift = { ...bench.NO_MODIFIERS, shift: true }
    // Why: a highlight box is grabbed by its frame, not its body (T-246 HB-12); a quarter along the top edge is clear of the handles.
    const inBox = { x: drawn!.box.x + drawn!.box.width / 4, y: drawn!.box.y }
    one.send(bench.pointer('down', inBox.x, inBox.y, shift))
    one.send(bench.pointer('up', inBox.x, inBox.y, shift))
    const picked = (one.loop.agentApiSeams().source.readSnapshot().selection as unknown as { items: { kind: string }[] }).items.map((item) => item.kind)
    expect(picked, 'premise: the Task and the highlight box are selected').toEqual(expect.arrayContaining(['task', 'highlightBox']))
    const from = at(lower)
    const pitch = midY(bench.planBox(one.loop, FRESH_ARROW_UID)) - midY(bench.planBox(one.loop, lower))
    one.send(bench.pointer('down', from.x, from.y, shift))
    one.send(bench.pointer('move', from.x, from.y + pitch * 3, shift))
    one.send(bench.pointer('up', from.x, from.y + pitch * 3, shift))
  }

  // Spec: IMPS-1651
  it('the whole selection, the highlight box included, moves only as far as the lowest Task can go', () => {
    const one = bench.stage(withHighlight(MILESTONE_UID, FRESH_UID))
    const last = orderOf(one).length - 1
    expect(last - groupIndex(one, WIDE_UID), 'premise: one task group below the lower Task').toBe(1)
    const boxBefore = boxRows(one)
    const upperBefore = groupIndex(one, DONE_UID)
    moveDown(one, DONE_UID, WIDE_UID)
    expect(groupIndex(one, WIDE_UID)).toBe(last)
    expect(groupIndex(one, DONE_UID)).toBe(upperBefore + 1)
    expect(boxRows(one)).toEqual(boxBefore.map((row) => row + 1))
  })

  // Spec: IMPS-1651
  it('a highlight box already reaching the last task group holds the whole selection where it is', () => {
    const one = bench.stage(withHighlight(FADED_UID, FRESH_ARROW_UID))
    const boxBefore = boxRows(one)
    expect(boxBefore[1], 'premise: the box reaches the last task group').toBe(orderOf(one).length - 1)
    const lowerBefore = groupIndex(one, PAUSED_UID)
    const upperBefore = groupIndex(one, BAR_UID)
    moveDown(one, BAR_UID, PAUSED_UID)
    expect(boxRows(one)).toEqual(boxBefore)
    expect(groupIndex(one, PAUSED_UID)).toBe(lowerBefore)
    expect(groupIndex(one, BAR_UID)).toBe(upperBefore)
  })
})

const DUMMY_GRABS = new Set(['GA-5', 'GA-6', 'GA-17', 'GA-21', 'GA-22'])
const UNSTARTED = [FRESH_UID, FRESH_MILESTONE_UID, FRESH_ARROW_UID]

const darkened = (svg: string, uid: number): string =>
  [...svg.matchAll(new RegExp(`<g opacity="1" data-figure="task-${uid}-(marker|dummies)"`, 'g'))]
    .map((hit) => hit[1])
    .sort()
    .join('+')

const expectedDark = (geometry: ScheduleGeometry, uid: number, at: Point): string => {
  const hit = itemAtPointer(geometry, at.x, at.y, grabSizesOf())
  if (hit === null || hit.item.kind !== 'task' || (hit.item as { taskUid: number }).taskUid !== uid) return ''
  if (hit.grab === 'GA-18') return 'marker'
  return DUMMY_GRABS.has(hit.grab) ? 'dummies' : ''
}

const sweep = (one: Stage, uid: number): readonly string[] => {
  const geometry = one.geometry()
  const center = geometry.tasks.find((t) => t.taskUid === uid)!.marker!.center
  const misses: string[] = []
  for (let y = center.y - 12; y <= center.y + 12; y += 2) {
    for (let x = center.x - 24; x <= center.x + 24; x += 2) {
      one.send(pointer('move', { x, y }))
      const want = expectedDark(geometry, uid, { x, y })
      const got = darkened(one.svg(), uid)
      if (got !== want) misses.push(`Task ${uid} at ${x},${y}: answers ${want || 'neither'}, darkened ${got || 'nothing'}`)
    }
  }
  return misses
}

describe('T-442 what a hover darkens', () => {
  // Spec: IMPS-1660
  it('off every figure nothing darkens, and where only the marker answers the marker darkens', () => {
    const one = stage(benchDocument(shown()))
    const geometry = one.geometry()
    const drawn = geometry.tasks.find((t) => t.taskUid === FRESH_MILESTONE_UID)!
    const scan = scanGrabAreas(geometry, FRESH_MILESTONE_UID, areaOf(one))
    const onMarker = pointAnswering(scan, 'GA-18')
    one.send(pointer('move', onMarker))
    expect(darkened(one.svg(), FRESH_MILESTONE_UID)).toBe('marker')
    one.send(pointer('move', { x: drawn.marker!.center.x, y: drawn.marker!.center.y - 30 }))
    expect(darkened(one.svg(), FRESH_MILESTONE_UID)).toBe('')
  })

  // Temporary: DFC-3850 -- the dummy darkens where the marker answers, and not where a dummy end answers. Until: DFC-3850 is fixed.
  // Spec: IMPS-1660
  it.fails('DFC-3850: at every point near an unstarted Task only the figure of the answering grab area darkens', () => {
    const one = stage(benchDocument(shown()))
    expect(UNSTARTED.flatMap((uid) => sweep(one, uid))).toEqual([])
  })
})

const IMPORTED = `<?xml version="1.0" encoding="UTF-8"?>
<Project xmlns="http://schemas.microsoft.com/project/2007">
  <Name>Sample</Name>
  <StartDate>2026-04-01T08:00:00</StartDate>
  <CalendarUID>1</CalendarUID>
  <MinutesPerDay>480</MinutesPerDay>
  <Calendars>
    <Calendar><UID>1</UID><Name>Standard</Name><IsBaseCalendar>1</IsBaseCalendar><BaseCalendarUID>-1</BaseCalendarUID>
      <WeekDays>
${[1, 2, 3, 4, 5, 6, 7]
  .map((type) =>
    type === 1 || type === 7
      ? `        <WeekDay><DayType>${type}</DayType><DayWorking>0</DayWorking></WeekDay>`
      : `        <WeekDay><DayType>${type}</DayType><DayWorking>1</DayWorking><WorkingTimes><WorkingTime><FromTime>08:00:00</FromTime><ToTime>12:00:00</ToTime></WorkingTime><WorkingTime><FromTime>13:00:00</FromTime><ToTime>17:00:00</ToTime></WorkingTime></WorkingTimes></WeekDay>`,
  )
  .join('\n')}
      </WeekDays>
    </Calendar>
  </Calendars>
  <Tasks>
    <Task>
      <UID>1</UID><ID>1</ID><Name>Basic design</Name>
      <OutlineNumber>1</OutlineNumber><OutlineLevel>1</OutlineLevel>
      <Start>2026-04-06T08:00:00</Start><Finish>2026-04-24T17:00:00</Finish>
      <Resume>2026-04-20T08:00:00</Resume><ResumeValid>1</ResumeValid>
      <ActualStart>2026-04-07T08:00:00</ActualStart>
      <ActualDuration>PT24H0M0S</ActualDuration>
    </Task>
  </Tasks>
</Project>
`

const importedStage = (): Stage => {
  const template = documentFromJson(TEMPLATE)
  if (!template.ok) throw new Error('the bundled template is not GRS JSON')
  const read = documentFromMspdi(IMPORTED, template.document)
  if (!read.ok) throw new Error(`premise: the MSPDI is read (${JSON.stringify(read.faults)})`)
  const document = read.document
  const top = document.scheduleData.taskGroups?.[0]?.id
  return stage({
    ...document,
    documentSettings: {
      ...document.documentSettings,
      scrollPosition: { type: 'fixed', leftEdgeDay: '2026-04-01', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: top, topEdgeTaskGroupOffsetPercent: 0 },
    },
  } as Document)
}

const stopWritten = (one: Stage): string | null =>
  /<Stop>([^<]*)<\/Stop>/.exec(mspdiFromDocument(one.loop.document(), '2026-12-01T00:00:00').text)?.[1] ?? null

const actualOf = (one: Stage) => {
  const task = (one.loop.document().scheduleData.tasks ?? []).find((t) => t.uid === 1)!
  return { start: task.actualStart ?? null, finish: task.actualFinish ?? null, stop: task.stop ?? null }
}

const pressMarker = (one: Stage): void => {
  const geometry = one.geometry()
  const at = pointAnswering(scanGrabAreas(geometry, 1, areaOf(one)), 'GA-18')
  one.send(pointer('down', at))
  one.send(pointer('up', at))
}

describe('T-442 an actual taken off and given back by the press ring', () => {
  // Spec: IMPS-1671
  it('an imported actual taken off and given back unchanged counts as unedited: the export still writes no Stop', () => {
    const one = importedStage()
    expect(stopWritten(one), 'premise: the import brought no Stop, and none is written while unedited').toBeNull()
    const before = actualOf(one)
    expect(before.start, 'premise: the Task has started').not.toBeNull()
    pressMarker(one)
    expect(actualOf(one).start, 'premise: the ring took the actual off').toBeNull()
    pressMarker(one)
    expect(actualOf(one), 'premise: the ring gave the same actual back').toEqual(before)
    expect(stopWritten(one)).toBeNull()
  })

  // Spec: IMPS-1670
  it('an actual a person placed, taken off and given back, is still a placed value: the export writes its Stop', () => {
    const one = importedStage()
    const geometry = one.geometry()
    const end = pointAnswering(scanGrabAreas(geometry, 1, areaOf(one)), 'GA-4')
    const toX = xOfDay(one.loop, '2026-04-14')
    one.send(pointer('down', end))
    one.send(pointer('move', { x: toX, y: end.y }))
    one.send(pointer('up', { x: toX, y: end.y }))
    const placed = actualOf(one)
    expect(placed.stop?.slice(0, 10), 'premise: the person moved the last actual day').toBe('2026-04-14')
    pressMarker(one)
    expect(actualOf(one).start, 'premise: the ring took the actual off').toBeNull()
    pressMarker(one)
    expect(actualOf(one), 'premise: the ring gave the placed actual back').toEqual(placed)
    expect(stopWritten(one)?.slice(0, 10)).toBe('2026-04-14')
  })
})

describe('T-442 where the armed dependency tool answers', () => {
  const linked = (one: Stage): readonly string[] => linksOf(one.loop.document()).map((l) => `${l.from}>${l.to}`)

  const scene = () => {
    const one = stage(benchDocument(shown()))
    const geometry = one.geometry()
    const task = (uid: number) => geometry.tasks.find((t) => t.taskUid === uid)!
    const actualMiddle = (uid: number): Point => {
      const bar = task(uid).actual!
      const points = bar.form === 'outline' ? bar.points : [bar.from, bar.to]
      const xs = points.map((p) => p.x)
      const ys = points.map((p) => p.y)
      return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }
    }
    const progressLabel = (uid: number): Point => boxCenter(boxOfRect(task(uid).assigneeLabel), `the progress label of Task ${uid}`)
    one.arm()
    return { one, task, actualMiddle, progressLabel }
  }

  // Spec: IMPS-1672
  it('the drawn bars, the status mark box, the resume mark box and the name label each start and end a line; a progress label ends one', () => {
    const { one, task, actualMiddle, progressLabel } = scene()
    const pairs: readonly (readonly [string, Point, Point, string])[] = [
      ['actual bar', actualMiddle(DONE_UID), actualMiddle(WIDE_UID), `${DONE_UID}>${WIDE_UID}`],
      ['status mark', boxCenter(markerBoxOf(task(FRESH_UID)), 'the mark of Task 3'), boxCenter(markerBoxOf(task(FRESH_MILESTONE_UID)), 'the mark of Task 4'), `${FRESH_UID}>${FRESH_MILESTONE_UID}`],
      ['resume mark as the start', boxCenter(resumeBoxOf(task(PAUSED_UID)), 'the resume mark'), actualMiddle(BAR_UID), `${PAUSED_UID}>${BAR_UID}`],
      ['resume mark as the end', actualMiddle(DONE_UID), boxCenter(resumeBoxOf(task(PAUSED_UID)), 'the resume mark'), `${DONE_UID}>${PAUSED_UID}`],
      ['name label', boxCenter(boxOfRect(task(BAR_UID).label), 'the name label of Task 1'), boxCenter(boxOfRect(task(FRESH_ARROW_UID).label), 'the name label of Task 10'), `${BAR_UID}>${FRESH_ARROW_UID}`],
      ['progress label as the end', boxCenter(markerBoxOf(task(FADED_UID)), 'the mark of Task 8'), progressLabel(MILESTONE_UID), `${FADED_UID}>${MILESTONE_UID}`],
    ]
    for (const [what, from, to, made] of pairs) {
      one.drag(from, to)
      expect(linked(one), what).toContain(made)
    }
  })

  // Temporary: DFC-3850 -- a press on a progress label left of its bar starts no line. Until: DFC-3850 is fixed.
  // Spec: IMPS-1672
  it.fails('DFC-3850: a progress label starts a line', () => {
    const { one, task, progressLabel } = scene()
    one.drag(progressLabel(BAR_UID), boxCenter(markerBoxOf(task(MILESTONE_UID)), 'the mark of Task 2'))
    one.drag(progressLabel(PAUSED_UID), boxCenter(markerBoxOf(task(FADED_UID)), 'the mark of Task 8'))
    expect(linked(one)).toEqual(expect.arrayContaining([`${BAR_UID}>${MILESTONE_UID}`, `${PAUSED_UID}>${FADED_UID}`]))
  })

  // Spec: IMPS-1674
  it('while the plan is hidden, a line pulled from one drawn actual to another makes no dependency', () => {
    const one = stage(benchDocument(shown({ isPlanBarVisible: false })))
    const before = linked(one)
    const geometry = one.geometry()
    const center = (uid: number): Point => {
      const bar = geometry.tasks.find((t) => t.taskUid === uid)!.actual
      expect(bar, `premise: the actual of Task ${uid} is drawn`).not.toBeNull()
      const points = bar!.form === 'outline' ? bar!.points : [bar!.from, bar!.to]
      return { x: points.reduce((s, p) => s + p.x, 0) / points.length, y: points.reduce((s, p) => s + p.y, 0) / points.length }
    }
    one.arm()
    one.drag(center(DONE_UID), center(WIDE_UID))
    one.drag(center(WIDE_UID), center(DONE_UID))
    expect(linked(one)).toEqual(before)
  })

  // Spec: IMPS-1675
  it('a Task without plan dates is neither the start nor the end of a line, though planned Tasks still link', () => {
    const one = stage(
      documentOf([
        { uid: 1, part: { name: 'Basic design', start: day(6), finish: day(10) } },
        { uid: 2, part: { name: 'No plan', start: null, finish: null, actualStart: day(6), actualFinish: day(9) } },
        { uid: 3, part: { name: 'Detailed design', start: day(14), finish: day(18) } },
      ]),
    )
    const geometry = one.geometry()
    const middleOf = (uid: number, which: 'plan' | 'actual'): Point => {
      const bar = geometry.tasks.find((t) => t.taskUid === uid)![which]
      expect(bar, `premise: Task ${uid} draws its ${which}`).not.toBeNull()
      const points = bar!.form === 'outline' ? bar!.points : [bar!.from, bar!.to]
      return { x: points.reduce((s, p) => s + p.x, 0) / points.length, y: points.reduce((s, p) => s + p.y, 0) / points.length }
    }
    one.arm()
    one.drag(middleOf(1, 'plan'), middleOf(2, 'actual'))
    one.drag(middleOf(2, 'actual'), middleOf(3, 'plan'))
    expect(linked(one)).toEqual([])
    one.drag(middleOf(1, 'plan'), middleOf(3, 'plan'))
    expect(linked(one)).toEqual(['1>3'])
  })
})
