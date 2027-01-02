// File: t-275-the-editor-group-is-read-from-the-task-group-itself.contract.test: T-275 GP-2, IMPS-1992: a task group limits the editing only by its own allowedEditorIds; without allowedEditorIds everyone can edit.

import { describe, expect, it } from 'vitest'

import { BEFORE_ALL, FINISH_OF, START_OF, documentOf, proposed, type TaskSpec } from './cr-731-stage'

const span = (uid: number, from: string, to: string, extra: Partial<TaskSpec> = {}): TaskSpec => ({
  uid,
  start: START_OF(`2027-${from}`),
  finish: FINISH_OF(`2027-${to}`),
  ...extra,
})

const PARENT = 1

// Why: the parent task ends on the 21st while its child runs to the 26th, so the diagnosis proposes to mend the parent.
const familyUnder = (parent: Partial<TaskSpec>, before: readonly TaskSpec[] = []) =>
  documentOf([...before, span(PARENT, '05-10', '05-21', parent), span(2, '05-10', '05-14', { parent: PARENT }), span(3, '05-17', '05-26', { parent: PARENT })], {
    statusDate: BEFORE_ALL,
  })

const refusalsOn = (document: ReturnType<typeof familyUnder>): readonly (string | null)[] =>
  proposed(document)
    .filter((one) => one.taskUid === PARENT)
    .map((one) => (one as unknown as { refusal: string | null }).refusal ?? null)

describe('T-275 -- who can edit a task group', () => {
  // Spec: IMPS-1992
  it('a task group with allowedEditorIds refuses the edit of its task; one without allowedEditorIds leaves it open', () => {
    const claimed = refusalsOn(familyUnder({ readOnly: true }))
    expect(claimed.length, 'premise: the parent task is proposed a fix').toBeGreaterThan(0)
    expect(claimed.every((one) => one === 'userNotConfirmedAsAllowedEditor')).toBe(true)
    const open = refusalsOn(familyUnder({}))
    expect(open.length, 'premise: the parent task is proposed a fix').toBeGreaterThan(0)
    expect(open).toEqual(open.map(() => null))
  })

  // Spec: GP-2
  it('a task group without allowedEditorIds of its own, nested under a task group with allowedEditorIds, stays open', () => {
    const nested = refusalsOn(familyUnder({ derivedUnder: 9 }, [span(9, '06-07', '06-11', { readOnly: true })]))
    expect(nested.length, 'premise: the parent task is proposed a fix').toBeGreaterThan(0)
    expect(nested).toEqual(nested.map(() => null))
  })
})
