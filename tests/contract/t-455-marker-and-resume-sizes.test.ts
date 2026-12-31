// File: t-455-marker-and-resume-sizes.test: DFC-3703 spec-only cases: FR-094 table T-455 -- the progress marker and the resume icon take their sizes from T-201.

import { describe, expect, it } from 'vitest'

import type { ResumeGeometry } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { day, scheduleOf, settingNumber, stageOf, type TaskSeed } from './t-038-layout-stage'

const S_22 = settingNumber('T-201', 'S-22')
const S_25 = settingNumber('T-201', 'S-25')
const S_26 = settingNumber('T-201', 'S-26')
const S_27 = settingNumber('T-201', 'S-27')

// Spec: PA-3, PA-4
// Why: PA-3 is suspended with plannedResume; PA-4 is suspended without it and draws the undecided icon.
const stopped = (isResumeDecided: boolean) => ({
  actualStart: day(5),
  actualStop: day(8),
  ...(isResumeDecided ? { plannedResume: day(12) } : {}),
  isSuspended: true as const,
})
const seeds = (isResumeDecided: boolean): readonly TaskSeed[] => [
  { uid: 1, start: 5, finish: 20, name: 'Basic design', shape: 'rectangle', extra: stopped(isResumeDecided) },
  { uid: 2, start: 5, finish: 20, name: 'Detailed design', shape: 'chevron', extra: stopped(isResumeDecided) },
  { uid: 3, start: 5, finish: 20, name: 'Integration test', shape: 'arrow', extra: stopped(isResumeDecided) },
  { uid: 4, start: 5, finish: 20, name: 'System test', shape: 'dumbbell', extra: stopped(isResumeDecided) },
]
const valid = stageOf(scheduleOf(seeds(true)))
const invalid = stageOf(scheduleOf(seeds(false)))

const markerOf = (stage: typeof valid, uid: number) => {
  const marker = stage.drawn(uid).marker
  if (marker === null) throw new Error(`premise: task ${uid} draws its progress marker`)
  return marker
}
const resumeOf = (stage: typeof valid, uid: number): ResumeGeometry => {
  const resume = stage.drawn(uid).resume
  if (resume === null) throw new Error(`premise: task ${uid} draws its resume icon`)
  return resume
}
const spanX = (path: readonly { readonly x: number }[]): number =>
  Math.max(...path.map((one) => one.x)) - Math.min(...path.map((one) => one.x))

// Why: the arm runs from its corner to the head's base, the head from its base to its tip (S-26, S-27 are of the marker).
const armAndHead = (resume: ResumeGeometry) => ({ arm: spanX(resume.arm), head: spanX(resume.head) })

describe('T-455 IMPS-1897 -- the marker is S-22 and the resume icon follows S-25 .. S-27', () => {
  // Spec: IMPS-1897
  it('IMPS-1897: SH-1 / SH-2 draw the marker at S-22 (times the draw ratio, DS-1) and the resume icon from it', () => {
    for (const uid of [1, 2]) {
      const diameter = markerOf(valid, uid).radius * 2
      expect(diameter, `task ${uid}: S-22`).toBeCloseTo(S_22, 6)
      const resume = resumeOf(valid, uid)
      expect(resume.box.width, `task ${uid}: the decided icon is the marker's size`).toBeCloseTo(diameter, 6)
      expect(armAndHead(resume).arm, `task ${uid}: S-26`).toBeCloseTo(S_26 * diameter, 6)
      expect(armAndHead(resume).head, `task ${uid}: S-27`).toBeCloseTo(S_27 * diameter, 6)
      const undecided = resumeOf(invalid, uid)
      expect(undecided.isUndecided, 'premise: a suspension without plannedResume (PA-4) draws the undecided icon').toBe(true)
      expect(armAndHead(undecided).arm, `task ${uid}: S-25 shrinks the undecided arm`).toBeCloseTo(S_25 * S_26 * diameter, 6)
      expect(armAndHead(undecided).head, `task ${uid}: S-25 shrinks the undecided head`).toBeCloseTo(S_25 * S_27 * diameter, 6)
    }
  })
})

describe('T-455 IMPS-1900 / IMPS-1901 -- the line shapes take the marker and the resume icon from the name font', () => {
  // Spec: IMPS-1900
  it('IMPS-1900: SH-3 / SH-4 draw the marker at the font size of the name label, not at S-22', () => {
    for (const uid of [3, 4]) {
      const fontSize = valid.placed(uid).labelFontSize
      expect(fontSize, 'premise: the name font differs from S-22').not.toBeCloseTo(S_22, 1)
      expect(markerOf(valid, uid).radius * 2, `task ${uid}`).toBeCloseTo(fontSize, 6)
    }
  })

  // Spec: IMPS-1901
  it('IMPS-1901: SH-3 / SH-4 spread the resume icon (S-26 / S-27) from the IMPS-1900 diameter', () => {
    for (const uid of [3, 4]) {
      const diameter = valid.placed(uid).labelFontSize
      const resume = resumeOf(valid, uid)
      expect(resume.box.width, `task ${uid}`).toBeCloseTo(diameter, 6)
      expect(armAndHead(resume).arm, `task ${uid}: S-26`).toBeCloseTo(S_26 * diameter, 6)
      expect(armAndHead(resume).head, `task ${uid}: S-27`).toBeCloseTo(S_27 * diameter, 6)
    }
  })
})
