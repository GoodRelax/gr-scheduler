// File: cr-949-w7-a-restored-actual-keeps-its-side.contract.test: CR-949 W7 -- a remembered actual comes back on the time of its side, and a milestone comes back finished (PV-1, PV-5, IMPS-767).

import { describe, expect, it } from 'vitest'

import { inCommandForm } from '../../src/adapter/input-command-translator/screen-state-input'
import type { Task } from '../../src/entity/document-model/schedule/schedule'
import { switchTaskToNextProgressStatus } from '../../src/use-case/edit-document/edit-document'
import { here } from './cr-610-file-flow-stage'

const SCHEDULE = here().scheduleData
const TASK = { uid: 1, name: 'Design', start: '2027-01-04T08:00:00', finish: '2027-01-08T17:00:00', grs: { taskGroupId: 'g1' } } as unknown as Task

// Spec: CM-15, JDG-3261, IMPS-767, PV-4
describe('PV-4 -- a date-only actual is restored on its side, not at midnight', () => {
  it('a date-only start takes the start of the working day and a date-only stop its end', () => {
    expect(inCommandForm({ actualStart: '2027-01-04', actualStop: '2027-01-05' }, TASK, SCHEDULE)).toEqual({
      actualStart: '2027-01-04T08:00:00', actualStop: '2027-01-05T17:00:00',
    })
  })

  it('a milestone start reads on the finish side (WT-5)', () => {
    const milestone = { ...TASK, milestone: true, start: '2027-01-08T17:00:00' } as Task
    expect(inCommandForm({ actualStart: '2027-01-08', actualFinish: '2027-01-08' }, milestone, SCHEDULE)).toEqual({
      actualStart: '2027-01-08T17:00:00', actualFinish: '2027-01-08T17:00:00',
    })
  })
})

// Spec: PV-5, IMPS-1669
describe('PV-5 -- a milestone turns between unstarted and finished only', () => {
  it('an imported unfinished milestone, pressed twice, comes back finished at its last actual instant', () => {
    const started = { ...TASK, milestone: true, actualStart: '2027-01-05T08:00:00', actualStop: '2027-01-06T17:00:00' } as Task
    const around = { startSide: started.start, floorDay: started.start, milestone: true }
    const off = switchTaskToNextProgressStatus(started, null, around)
    expect(off.task.actualStart).toBeUndefined()
    const back = switchTaskToNextProgressStatus(off.task, off.remembered, around).task
    expect(back).toMatchObject({ actualStart: '2027-01-05T08:00:00', actualFinish: '2027-01-06T17:00:00' })
    expect(back).not.toHaveProperty('actualStop')
  })
})
