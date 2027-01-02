// File: dfc-725-lf-13-the-undated-resume-icon-is-faint-by-s-308.test: DFC-725: the resume icon of a suspension with no planned resume date is drawn faint by S-308, in the color of S-310 (= S-161) (LF-13, FR-044).

import { describe, expect, it } from 'vitest'

import { specTable } from './spec-table'
import { day, sceneOf, stored, taskOf } from '../unit/cr-430-cross-section-scene'

const S_308 = stored('S-308')

const S_161_LIGHT = /#[0-9a-f]{6}/i.exec((specTable('T-236').rows.find((one) => one.id === 'S-161')?.cells ?? []).join(' '))?.[0] ?? ''

// Why: since CR-949 a suspension is isSuspended true, with plannedResume (PA-3) or without it (PA-4); a planned
// resume date with no isSuspended matches no T-019 row (RS-120), so the old dated-but-not-valid case has no document.
const iconOf = (plannedResume: string | null): string => {
  const scene = sceneOf({
    tasks: [
      taskOf({
        uid: 1,
        name: 'stopped',
        start: day(2),
        finish: day(8),
        actualStart: day(3),
        actualStop: day(5),
        ...(plannedResume === null ? {} : { plannedResume }),
        isSuspended: true,
      }),
    ],
    settings: { isProgressMarkerVisible: true },
  })
  return scene.svg()
}

const resumeParts = (svg: string): string => {
  const tags = svg.match(/<[^>]*data-figure="task-1-resume"[^>]*>/g)
  if (tags === null) throw new Error('the picture holds no resume icon')
  return tags.join('')
}

// Spec: S-308, S-310, LF-13, FR-044, S-161
describe('DFC-725: the resume icon follows S-308 and S-310 (LF-13, FR-044)', () => {
  it('LF-13 a resume icon with a planned resume date is drawn at full strength', () => {
    expect(resumeParts(iconOf(day(7)))).not.toContain('opacity=')
  })

  it('S-308 the icon of a suspension with no planned resume date is drawn at the S-308 opacity (DFC-725)', () => {
    const parts = resumeParts(iconOf(null))
    expect(parts).toContain(`opacity="${S_308}"`)
  })

  it('S-310 the resume icon is inked in the color of S-161 (DFC-725)', () => {
    expect(S_161_LIGHT).not.toBe('')
    const parts = resumeParts(iconOf(day(7)))
    expect(parts).toContain(`stroke="${S_161_LIGHT}"`)
    expect(parts).toContain(`fill="${S_161_LIGHT}"`)
  })
})
