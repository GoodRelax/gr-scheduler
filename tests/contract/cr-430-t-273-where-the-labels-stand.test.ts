// File: cr-430-t-273-where-the-labels-stand.test: FR-109 table T-273: where the marker stands and where the name starts.

import { describe, expect, it } from 'vitest'

import {
  ASSIGNEE_GAP,
  EPS,
  LABEL_GAP,
  LABEL_PAD_PX,
  MARKER_D,
  MILESTONE_NAME_GAP,
  RATIO,
  S_260,
  S_303,
  bandOf,
  bandOfRect,
  cellOf,
  day,
  sceneOf,
  stored,
  taskOf,
  type Band,
  type Scene,
} from '../unit/cr-430-cross-section-scene'

// Spec: S-584
const EDGE_GAP = stored('S-584') * RATIO

const SHAPE = '形'
const MARKER = 'マーク'
const FITS = '入る'
const MARKER_AT = 'マークの位置'
const NAME_FROM = '名前の書き始め'

const says = (row: string): string =>
  `T-273 ${row} [${cellOf('T-273', row, SHAPE)} / ${MARKER}: ${cellOf('T-273', row, MARKER)} / ` +
  `${FITS}: ${cellOf('T-273', row, FITS)}] ${MARKER_AT}: ${cellOf('T-273', row, MARKER_AT)} / ` +
  `${NAME_FROM}: ${cellOf('T-273', row, NAME_FROM)}`

// Spec: IMPS-1711, IMPS-1712
const LP_WHAT_FITS_MEANS =
  '`GRS` は、（マークを出すなら `S-584` ＋ マークの径 ＋ `S-32`、出さないなら `S-31`）＋ 名前の幅 ＋ 実績の終了の内側の幅（表 T-206 の `S-260`）が基準の幅以下であるとき、表 T-273 の「入る」とすること。'
const LP_ONLY_THE_FINISH_SIDE_IS_RESERVED =
  '`GRS` は、「入る」の判定で、開始側の幅を取り置かないこと。'
const LP_NEVER_THE_NAME_LEFT_OF_THE_MARKER =
  '`GRS` は、名称ラベルをマークの左に置かないこと。`GRS` は、どのタスクグループでも、左から マーク → 名前 の順に置くこと。'
const LP_THE_ASSIGNEE_LABEL =
  '`GRS` は、担当ラベル（`FR-059`）と予実期間比ラベル（`FR-090`）を `FR-340` に従って 1 枚にまとめること。`GRS` は、担当と予実期間比のラベルを右寄せにすること。`GRS` は、矩形と矢羽根の担当と予実期間比のラベルを、表示中の予定と実績のうち最も早い開始から `S-302` だけ左に置くこと。'
const LP_THE_SEPARATOR = '担当と予実期間比を一緒に描くとき、`GRS` は、担当、半角空白、半角コロン、半角空白、`IMPS-921` の表示の順に 1 つの文字列を組むこと。'
const LP_THE_RESUME_ICON_IS_OUT_OF_THE_ROW =
  '`GRS` は、再開予定日の有無にかかわらず、再開マークを表 T-273 の並びから外すこと。'
const LP_WHEN_IT_DOES_NOT_FIT_AND_THE_ICON_IS_REACHED =
  '矩形で「入らない」ラベルの並びが再開マークに届かないとき、`GRS` は、ラベル（マークと名前）を `LP-2` の位置に置くこと。矩形で「入らない」ラベルの並びが再開マークに届くときだけ、`GRS` は、ラベルを、アイコンの掴む箱（表 T-266 の `GA-20`）の右端から `S-584` だけ右に並べること。'
const LP_THE_MARKER_POSITION_IS_ITS_LEFT = '「マークの位置」は、マークの左端である。'

const SHORT = 'ab'
const LONG = 'a name that is far too long to stand inside a narrow bar'

// Spec: S-63
const rectangle = (
  over: Readonly<Record<string, unknown>>,
  settings: Readonly<Record<string, unknown>> = {},
  name: string = SHORT,
): Scene =>
  sceneOf({
    tasks: [taskOf({ name, start: day(2), finish: day(28), ...over })],
    taskShape: 'rectangle',
    settings: { 'scheduleCanvasElements.isProgressStatusMarkVisible': true, ...settings },
  })

const lineShape = (
  taskShape: 'arrow' | 'dumbbell',
  over: Readonly<Record<string, unknown>>,
  settings: Readonly<Record<string, unknown>> = {},
  name: string = SHORT,
): Scene =>
  sceneOf({
    tasks: [taskOf({ name, start: day(2), finish: day(28), ...over })],
    taskShape,
    settings: { 'scheduleCanvasElements.isProgressStatusMarkVisible': true, ...settings },
  })

const milestone = (
  over: Readonly<Record<string, unknown>> = {},
  settings: Readonly<Record<string, unknown>> = {},
): Scene =>
  sceneOf({
    tasks: [taskOf({ name: SHORT, start: day(6), finish: day(6), milestone: true, ...over })],
    settings: { 'scheduleCanvasElements.isProgressStatusMarkVisible': true, ...settings },
  })

const mustBe = <T>(value: T | null | undefined, what: string): T => {
  expect(value, `premise: ${what}`).not.toBeNull()
  expect(value, `premise: ${what}`).not.toBeUndefined()
  return value as T
}

const basisOf = (one: Scene): Band => {
  const drawn = one.taskOf(1)
  if (drawn.actual !== null) return bandOf(drawn.actual)
  if (drawn.dummies.length > 0) return bandOfRect(mustBe(drawn.dummies[0], 'a dummy').ink)
  return bandOf(mustBe(drawn.plan ?? drawn.milestoneFigure, 'a plan to hang the labels on'))
}

const markerOf = (one: Scene) => mustBe(one.taskOf(1).marker, 'a marker is drawn')
const nameStartOf = (one: Scene): number => mustBe(one.taskOf(1).label, 'a name is drawn').x

const WIDE_ACTUAL = { actualStart: day(2), actualFinish: day(26) }
const NARROW_ACTUAL = { actualStart: day(4), actualFinish: day(5) }
const NO_MARKER = { 'scheduleCanvasElements.isProgressStatusMarkVisible': false }

describe(`T-273 LP-1 -- ${says('LP-1')}`, () => {
  // Spec: IMPS-1683
  it('stands the marker left S-584 right of the start of the basis and the name S-32 right of it', () => {
    const scene = rectangle(WIDE_ACTUAL)
    const basis = basisOf(scene)
    const marker = markerOf(scene)
    expect(marker.center.x - marker.radius, `${says('LP-1')} ${LP_THE_MARKER_POSITION_IS_ITS_LEFT}`).toBeCloseTo(
      basis.left + EDGE_GAP,
      6,
    )
    expect(nameStartOf(scene), says('LP-1')).toBeCloseTo(marker.center.x + marker.radius + LABEL_GAP, 6)
  })

  it(`${LP_WHAT_FITS_MEANS} ${LP_ONLY_THE_FINISH_SIDE_IS_RESERVED}`, () => {
    const scene = rectangle(WIDE_ACTUAL)
    const basis = basisOf(scene)
    expect(basis.right - basis.left, LP_WHAT_FITS_MEANS).toBeGreaterThanOrEqual(
      EDGE_GAP + MARKER_D + LABEL_GAP + S_260 - EPS,
    )
  })
})

describe(`T-273 LP-2 -- ${says('LP-2')}`, () => {
  it('stands the marker left S-584 right of the end of the basis and the name S-32 right of it', () => {
    const scene = rectangle(NARROW_ACTUAL, {}, LONG)
    const basis = basisOf(scene)
    const marker = markerOf(scene)
    expect(marker.center.x - marker.radius, `${says('LP-2')} ${LP_THE_MARKER_POSITION_IS_ITS_LEFT}`).toBeCloseTo(
      basis.right + EDGE_GAP,
      6,
    )
    expect(nameStartOf(scene), says('LP-2')).toBeCloseTo(marker.center.x + marker.radius + LABEL_GAP, 6)
  })

  it('switches from LP-1 to LP-2 once and never back as the basis narrows', () => {
    const frames = Array.from({ length: 24 }, (_, index) => 25 - index).map((lastDay) => {
      const scene = rectangle({ actualStart: day(2), actualFinish: day(lastDay) }, {}, LONG)
      const basis = basisOf(scene)
      const marker = markerOf(scene)
      return { lastDay, inside: Math.abs(marker.center.x - marker.radius - (basis.left + EDGE_GAP)) <= EPS }
    })
    expect(frames.some((one) => one.inside), `premise: ${says('LP-1')}`).toBe(true)
    expect(frames.some((one) => !one.inside), `premise: ${says('LP-2')}`).toBe(true)
    const firstOutside = frames.findIndex((one) => !one.inside)
    expect(
      frames.slice(firstOutside).every((one) => !one.inside),
      `${says('LP-1')} / ${says('LP-2')}`,
    ).toBe(true)
  })
})

describe(`T-273 LP-3 -- ${says('LP-3')}`, () => {
  it('starts the name S-31 right of the start of the basis when no marker is drawn', () => {
    const scene = rectangle(WIDE_ACTUAL, NO_MARKER)
    expect(scene.taskOf(1).marker, `premise: ${says('LP-3')}`).toBeNull()
    expect(nameStartOf(scene), says('LP-3')).toBeCloseTo(basisOf(scene).left + LABEL_PAD_PX, 6)
  })
})

describe(`T-273 LP-4 -- ${says('LP-4')}`, () => {
  it('starts the name S-31 right of the end of the basis, outside the shape', () => {
    const scene = rectangle(NARROW_ACTUAL, NO_MARKER, LONG)
    const basis = basisOf(scene)
    expect(scene.taskOf(1).marker, `premise: ${says('LP-4')}`).toBeNull()
    expect(nameStartOf(scene), says('LP-4')).toBeCloseTo(basis.right + LABEL_PAD_PX, 6)
    expect(nameStartOf(scene), says('LP-4')).toBeGreaterThan(basis.right)
  })
})

const LINE_SHAPES = ['arrow', 'dumbbell'] as const

describe(`T-273 LP-5 -- ${says('LP-5')}`, () => {
  for (const shapeKind of LINE_SHAPES) {
    it(`${shapeKind}: marker left S-584 right of the basis start and the name S-32 right of it, whatever the width`, () => {
      const wide = lineShape(shapeKind, WIDE_ACTUAL)
      const narrow = lineShape(shapeKind, NARROW_ACTUAL, {}, LONG)
      for (const scene of [wide, narrow]) {
        const basis = basisOf(scene)
        const marker = markerOf(scene)
        expect(marker.center.x - marker.radius, `${says('LP-5')} ${LP_THE_MARKER_POSITION_IS_ITS_LEFT}`).toBeCloseTo(
          basis.left + EDGE_GAP,
          6,
        )
        expect(nameStartOf(scene), says('LP-5')).toBeCloseTo(marker.center.x + marker.radius + LABEL_GAP, 6)
      }
    })
  }
})

describe(`T-273 LP-6 -- ${says('LP-6')}`, () => {
  for (const shapeKind of LINE_SHAPES) {
    it(`${shapeKind}: the name starts S-31 right of the basis start with no marker`, () => {
      const wide = lineShape(shapeKind, WIDE_ACTUAL, NO_MARKER)
      const narrow = lineShape(shapeKind, NARROW_ACTUAL, NO_MARKER, LONG)
      for (const scene of [wide, narrow]) {
        expect(scene.taskOf(1).marker, `premise: ${says('LP-6')}`).toBeNull()
        expect(nameStartOf(scene), says('LP-6')).toBeCloseTo(basisOf(scene).left + LABEL_PAD_PX, 6)
      }
    })
  }
})

describe(`T-273 LP-7 -- ${says('LP-7')}`, () => {
  // Spec: LP-7, IMPS-1716
  it('stands the marker S-584 right of the drawn plan or basis diamond, whichever reaches further right, and the name S-301 right of it', () => {
    const scene = milestone({ actualStart: day(6), actualFinish: day(6) })
    const basis = basisOf(scene)
    const plan = bandOf(mustBe(scene.taskOf(1).plan ?? scene.taskOf(1).milestoneFigure, 'a plan diamond'))
    const marker = markerOf(scene)
    expect(plan.right, 'premise: the actual diamond is smaller than the plan diamond').toBeGreaterThan(basis.right + EPS)
    expect(marker.center.x - marker.radius, `${says('LP-7')} ${LP_THE_MARKER_POSITION_IS_ITS_LEFT}`).toBeCloseTo(
      Math.max(plan.right, basis.right) + EDGE_GAP,
      6,
    )
    expect(nameStartOf(scene), says('LP-7')).toBeCloseTo(
      marker.center.x + marker.radius + MILESTONE_NAME_GAP,
      6,
    )
  })

  // Spec: LP-7, S-227
  it('with the plan hidden, weighs only the basis diamond', () => {
    const scene = milestone({ actualStart: day(6), actualFinish: day(6) }, { 'scheduleCanvasElements.isPlanBarVisible': false })
    expect(scene.taskOf(1).plan, 'premise: the plan is not drawn').toBeNull()
    const marker = markerOf(scene)
    expect(marker.center.x - marker.radius, says('LP-7')).toBeCloseTo(basisOf(scene).right + EDGE_GAP, 6)
  })
})

describe(`T-273 LP-8 -- ${says('LP-8')}`, () => {
  it('starts the name S-303 of the way across the basis diamond', () => {
    const scene = milestone({ actualStart: day(6), actualFinish: day(6) }, NO_MARKER)
    const basis = basisOf(scene)
    expect(scene.taskOf(1).marker, `premise: ${says('LP-8')}`).toBeNull()
    expect(nameStartOf(scene), says('LP-8')).toBeCloseTo(basis.left + (basis.right - basis.left) * S_303, 6)
  })
})

describe('T-273 the closing rules of the table', () => {
  // Spec: IMPS-1720, IMPS-1721
  it(LP_NEVER_THE_NAME_LEFT_OF_THE_MARKER, () => {
    const frames = Array.from({ length: 24 }, (_, index) => 25 - index).map((lastDay) =>
      rectangle({ actualStart: day(2), actualFinish: day(lastDay) }, {}, LONG),
    )
    for (const scene of frames) {
      const marker = markerOf(scene)
      expect(marker.center.x + marker.radius, LP_NEVER_THE_NAME_LEFT_OF_THE_MARKER).toBeLessThanOrEqual(
        nameStartOf(scene) + EPS,
      )
    }
  })

  // Spec: IMPS-1713, IMPS-1714, IMPS-1715, IMPS-2106, IMPS-926
  it(LP_THE_ASSIGNEE_LABEL, () => {
    const scene = sceneOf({
      tasks: [taskOf({ name: SHORT, start: day(6), finish: day(28), ...WIDE_ACTUAL })],
      taskShape: 'rectangle',
      assignedTaskUids: [1],
      settings: { 'scheduleCanvasElements.isAssigneeLabelVisible': true, 'scheduleCanvasElements.isActualToPlannedDurationLabelVisible': true },
    })
    const drawn = scene.taskOf(1)
    expect(scene.placedOf(1).outsideLabel, LP_THE_SEPARATOR).toMatch(/^Ada : \d+%$/)
    const label = bandOfRect(mustBe(drawn.assigneeLabel, 'an assignee and percent label'))
    const plan = bandOf(mustBe(drawn.plan, 'a plan'))
    const actual = bandOf(mustBe(drawn.actual, 'an actual'))
    const earliest = Math.min(plan.left, actual.left)
    // Why: S-302 is measured from the halo's outer edge, half the halo past the glyphs (IMPS-2106, CR-915).
    const haloReach = (scene.placedOf(1) as unknown as { readonly labelFontSize: number }).labelFontSize * stored('S-34') / 2
    expect(label.right, LP_THE_ASSIGNEE_LABEL).toBeCloseTo(earliest - ASSIGNEE_GAP - haloReach, 6)
  })

  // Spec: IMPS-1713, IMPS-1719, IMPS-925, IMPS-926
  it(LP_THE_SEPARATOR, () => {
    const scene = sceneOf({
      tasks: [taskOf({ name: SHORT, start: day(2), finish: day(28), ...WIDE_ACTUAL })],
      taskShape: 'rectangle',
      assignedTaskUids: [1],
      settings: { 'scheduleCanvasElements.isAssigneeLabelVisible': true, 'scheduleCanvasElements.isActualToPlannedDurationLabelVisible': true },
    })
    expect(scene.placedOf(1).outsideLabel, LP_THE_SEPARATOR).toContain(' : ')
  })

  // Spec: IMPS-1730, IMPS-1734, IMPS-1735, OR-2
  it(`${LP_THE_RESUME_ICON_IS_OUT_OF_THE_ROW} ${LP_WHEN_IT_DOES_NOT_FIT_AND_THE_ICON_IS_REACHED}`, () => {
    const undecided = rectangle(
      { actualStart: day(2), actualStop: day(4), isSuspended: true },
      {},
      LONG,
    )
    const drawn = undecided.taskOf(1)
    const basis = basisOf(undecided)
    const resume = mustBe(drawn.resume, 'a stopped task draws a resume icon')
    const box = bandOfRect(mustBe(resume.box, 'the resume icon carries a box'))
    const marker = markerOf(undecided)
    expect(box.left, LP_WHEN_IT_DOES_NOT_FIT_AND_THE_ICON_IS_REACHED).toBeCloseTo(basis.right, 6)
    expect(marker.center.x - marker.radius, LP_WHEN_IT_DOES_NOT_FIT_AND_THE_ICON_IS_REACHED).toBeCloseTo(
      box.right + EDGE_GAP,
      6,
    )
  })
})

interface Placement {
  readonly basisLeft: number
  readonly basisRight: number
  readonly markerLeft: number
  readonly markerRight: number
  readonly nameLeft: number
}

const obeysLp1 = (one: Placement): boolean =>
  Math.abs(one.markerLeft - (one.basisLeft + EDGE_GAP)) <= EPS &&
  Math.abs(one.nameLeft - (one.markerRight + LABEL_GAP)) <= EPS &&
  one.markerRight <= one.nameLeft + EPS

describe('T-273 control -- the placement check refuses a label that drifted', () => {
  const sound: Placement = {
    basisLeft: 100,
    basisRight: 900,
    markerLeft: 100 + EDGE_GAP,
    markerRight: 100 + EDGE_GAP + MARKER_D,
    nameLeft: 100 + EDGE_GAP + MARKER_D + LABEL_GAP,
  }

  it('accepts a placement built to LP-1', () => {
    expect(obeysLp1(sound)).toBe(true)
  })

  it('refuses a marker that left S-584 right of the start of the basis', () => {
    expect(obeysLp1({ ...sound, markerLeft: sound.markerLeft + 1 })).toBe(false)
  })

  it('refuses a name that does not sit S-32 right of the marker', () => {
    expect(obeysLp1({ ...sound, nameLeft: sound.nameLeft + 1 })).toBe(false)
  })

  it('refuses a name placed left of the marker', () => {
    expect(obeysLp1({ ...sound, nameLeft: sound.markerLeft - 1 })).toBe(false)
  })
})
