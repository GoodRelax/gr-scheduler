// File: cr-949-w7-pr-9-shows-the-counted-percent.contract.test: CR-949 W7 -- the Properties Panel shows PR-9 as the counted Actual to Planned Duration, never blank (FR-012, DFC-682).

import { describe, expect, it } from 'vitest'

import { taskFields } from '../../src/adapter/screen-renderer/task-fields'
import type { Task } from '../../src/entity/document-model/schedule/schedule'
import { actualToPlannedDurationPercentCounterOf } from '../../src/use-case/edit-document/edit-document'
import { here } from './cr-610-file-flow-stage'

/** @purity pure */
function pr9Of(progress: Partial<Task>): { readonly shown: string | undefined; readonly counted: number } {
  const document = here()
  const first = document.scheduleData.tasks?.[0]
  if (first === undefined) throw new Error('the stage holds no Task')
  const task = { ...first, start: '2027-03-01T08:00:00', finish: '2027-04-23T17:00:00', ...progress } as Task
  const schedule = { ...document.scheduleData, tasks: [task] }
  const shown = taskFields(schedule, task, 1, 'en', null).find((field) => field.row === 'PR-9')?.text
  return { shown, counted: actualToPlannedDurationPercentCounterOf(schedule)(task) }
}

// Spec: PR-9, FR-012, IMPS-476
describe('PR-9 -- the panel counts the Actual to Planned Duration as search and the Agent API do', () => {
  it('23 of 40 working days shows 58, the count the Agent API answers', () => {
    const read = pr9Of({ actualStart: '2027-03-01T08:00:00', actualStop: '2027-03-31T17:00:00' })
    expect(read.counted).toBe(58)
    expect(read.shown).toBe('58')
  })

  it('a task done as planned shows 100, and an unstarted task shows 0', () => {
    expect(pr9Of({ actualStart: '2027-03-01T08:00:00', actualFinish: '2027-04-23T17:00:00' }).shown).toBe('100')
    expect(pr9Of({}).shown).toBe('0')
  })
})
