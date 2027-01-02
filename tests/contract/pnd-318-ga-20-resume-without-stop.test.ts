// File: pnd-318-ga-20-resume-without-stop.test: PND-318: a GA-20 release on a suspended Task with actualStart but no stop writes nothing (GO-10 needs a stop day).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import { specTable, unbroken } from './spec-table'
import { pointAnswering, scanGrabAreas } from '../unit/cr-430-bench'
import {
  PAUSED_UID,
  april,
  benchDocument,
  dayPart,
  dragTo,
  frameOf,
  restoreAnimationFrames,
  stage,
  taskIn,
  xOfDay,
  type Stage,
} from '../unit/cr-430-stage'

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

// Spec: IMPS-1606
const T_245_NO_NEW_REFUSALS = '`GRS` は、`FR-103` のために新しい拒み方を立てないこと。'

afterEach(restoreAnimationFrames)

const withoutStop = (): Document => {
  const document = benchDocument({ scheduleCanvasElements: { isProgressStatusMarkVisible: true } }) // Spec: S-63
  const tasks = (document.scheduleData.tasks ?? []).map((one) => {
    if (one.uid !== PAUSED_UID) return one
    const { actualStop: _stop, ...rest } = one
    return rest
  })
  return { ...document, scheduleData: { ...document.scheduleData, tasks } }
}

const resumeIconOf = (one: Stage) => {
  const frame = frameOf(one.loop)
  return pointAnswering(scanGrabAreas(frame.geometry, PAUSED_UID, frame.taskGroupLanes), 'GA-20')
}

describe('PND-318 premises: the clauses this case is driven by', () => {
  // Spec: GO-10, IMPS-1606
  it('GO-10 still reads the push-back from the stop day, and T-245 raises no new refusal', () => {
    const row = specTable('T-245').rows.find((one) => one.id === 'GO-10')
    if (row === undefined) throw new Error('table T-245 has no row GO-10')
    expect(row.by['置く値']).toContain('作成者が再開マークを `actualStop` の翌暦日以後に離したとき、`GRS` は、離した位置の日時を `plannedResume` に置くこと。')
    expect(row.by['置く値']).toContain('作成者が再開マークを `actualStop` の翌暦日より前に離したとき、`GRS` は、`plannedResume` を `actualStop` の翌暦日に置くこと。')
    expect(row.by['据え置く値']).toBe('`actualStart`・`actualStop`・`isSuspended`（`true`）')
    expect(REQUIREMENTS).toContain(T_245_NO_NEW_REFUSALS)
  })

  it('control: with a stop day the same GA-20 release writes resume', () => {
    const one = stage(benchDocument({ scheduleCanvasElements: { isProgressStatusMarkVisible: true } }))
    dragTo(one, resumeIconOf(one), xOfDay(one.loop, april(22)))
    expect(dayPart(taskIn(one.loop, PAUSED_UID).plannedResume)).toBe('2026-04-22')
  })
})

describe('PND-318 -- GA-20 on a suspended Task that has no stop day', () => {
  it('GA-20 release on a suspended Task with actualStart but no stop leaves the document unchanged', () => {
    const one = stage(withoutStop())
    const paused = taskIn(one.loop, PAUSED_UID)
    if (paused.actualStart === undefined || paused.actualStop !== undefined) {
      throw new Error('premise: the Task must hold actualStart and no stop')
    }
    const press = resumeIconOf(one)
    const before = JSON.stringify(one.loop.document().scheduleData)
    dragTo(one, press, xOfDay(one.loop, april(22)))
    expect(JSON.stringify(one.loop.document().scheduleData), 'GO-10 has no stop day to read from').toBe(before)
  })
})
