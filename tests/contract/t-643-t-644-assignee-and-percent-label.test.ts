// File: t-643-t-644-assignee-and-percent-label.test: DFC-3703 spec-only cases: FR-059 table T-643 (IMPS-919) and FR-090 table T-644 (IMPS-923) -- the label beside the bar.

import { describe, expect, it } from 'vitest'

import { day, scheduleOf, stageOf, type TaskSeed } from './t-038-layout-stage'

const ASSIGNEE = 'scheduleCanvasElements.isAssigneeLabelVisible'
const PERCENT = 'scheduleCanvasElements.isActualToPlannedDurationLabelVisible'

// Why: MSPDI Resource/Type, 0 = Material, 1 = Work (mspdi_pj15.xsd); AT-88 marks a cost resource.
const RESOURCES = [
  { uid: 1, name: 'Alice', type: 1 },
  { uid: 2, name: 'Timber', type: 0 },
  { uid: 3, name: 'Travel budget', type: 1, isCostResource: true },
  { uid: 4, name: '', type: 1 },
]
// Why: every day is worked; the plan runs over days 20 .. 29 and the actual over days 20 .. 23 (a finish-side 00:00 ends the
// day before), so UF-75 counts 40 (FR-012).
const started = { actualStart: day(20), actualStop: day(24) }
const seeds: readonly TaskSeed[] = [
  { uid: 1, start: 20, finish: 30, name: 'Material only', extra: started },
  { uid: 2, start: 20, finish: 30, name: 'Cost only', extra: started },
  { uid: 3, start: 20, finish: 30, name: 'Unnamed only', extra: started },
  { uid: 4, start: 20, finish: 30, name: 'Not started', extra: {} },
  { uid: 5, start: 20, finish: 30, name: 'Started at zero', extra: { actualStart: day(20), actualStop: day(20) } },
]
const schedule = scheduleOf(seeds, {
  resources: RESOURCES,
  assignments: [
    { uid: 1, taskUid: 1, resourceUid: 2 },
    { uid: 2, taskUid: 2, resourceUid: 3 },
    { uid: 3, taskUid: 3, resourceUid: 4 },
    { uid: 4, taskUid: 4, resourceUid: 1 },
    { uid: 5, taskUid: 5, resourceUid: 1 },
  ],
})

describe('T-643 IMPS-919 -- when no assignee is left to show, the label is drawn as AS-2 says', () => {
  const stage = stageOf(schedule, { [ASSIGNEE]: true, [PERCENT]: false })

  // Spec: IMPS-919
  it.each([1, 2, 3])('IMPS-919: task %i -- a material, a cost or an unnamed resource leaves "-" (AS-2)', (uid) => {
    expect(stage.placed(uid).outsideLabel).toBe('-')
    expect(stage.drawn(uid).assigneeLabel, 'the hyphen is a drawn label').not.toBeNull()
  })
})

describe('T-644 IMPS-923 -- a task not yet started shows no percent', () => {
  // Spec: IMPS-923
  it('IMPS-923: with only the percent label shown, a task not started draws no label at all; a started one at 0 does', () => {
    const stage = stageOf(schedule, { [ASSIGNEE]: false, [PERCENT]: true })
    expect(stage.placed(4).outsideLabel).toBe('')
    expect(stage.drawn(4).assigneeLabel).toBeNull()
    expect(stage.placed(5).outsideLabel, 'premise: started at 0 is shown').toBe('0%')
  })

  // Spec: IMPS-923
  it('IMPS-923: with both labels shown, a task not started shows the assignee alone, with no percent part', () => {
    const stage = stageOf(schedule, { [ASSIGNEE]: true, [PERCENT]: true })
    expect(stage.placed(4).outsideLabel).toBe('Alice')
    expect(stage.placed(5).outsideLabel, 'premise: a started task joins both parts').toMatch(/^Alice.+0%$/)
  })
})

describe('FR-340 -- the joined label reads assignee, " : ", percent, "%"', () => {
  // Spec: FR-340
  it('FR-340: both parts in one string, the assignee first and the percent mark last', () => {
    const stage = stageOf(scheduleOf([{ uid: 1, start: 20, finish: 30, name: 'Basic design', extra: started }], {
      resources: RESOURCES,
      assignments: [{ uid: 1, taskUid: 1, resourceUid: 1 }],
    }), { [ASSIGNEE]: true, [PERCENT]: true })
    expect(stage.placed(1).outsideLabel).toBe('Alice : 40%')
  })
})
