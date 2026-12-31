// File: t-032-import-sequence-and-one-by-one.test: DFC-3703 spec-only cases: FR-056 table T-032 (MG-13) and FR-022 table T-032a (MM-3) -- the import count and one-by-one answers.

import { describe, expect, it } from 'vitest'

import { documentFromMspdi, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { SETTINGS_DEFAULTS, type DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import type { Task } from '../../src/entity/document-model/schedule/schedule'
import { importDocument, type ImportOutcome, type MergeMapping } from '../../src/use-case/import-document/import-document'
import { documentOf, taskOf } from './cr-606-stage'

const LAST_SAVED_AT = '2026-10-03T09:00:00'

const nested = (flat: Readonly<Record<string, unknown>>): DocumentSettings => {
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(flat)) {
    const path = key.split('.')
    let at = out
    for (const step of path.slice(0, -1)) {
      if (typeof at[step] !== 'object' || at[step] === null) at[step] = {}
      at = at[step] as Record<string, unknown>
    }
    at[path[path.length - 1] as string] = structuredClone(flat[key])
  }
  return out as unknown as DocumentSettings
}

const dated = (uid: number, name: string): Record<string, unknown> =>
  taskOf(uid, { name, start: '2026-04-06T08:00:00', finish: '2026-04-10T17:00:00' })

const NAMES = ['Basic design', 'Detailed design', 'Integration test', 'System test'] as const
const sourceOf = (uids: readonly number[]): Document => documentOf({ tasks: uids.map((uid) => dated(uid, NAMES[uid - 1] ?? `Task ${uid}`)) })

const incomingFor = (current: Document, uids: readonly number[]): Document => {
  const read = documentFromMspdi(mspdiFromDocument(sourceOf(uids), LAST_SAVED_AT).text, current)
  if (!read.ok) throw new Error(`premise: the MSPDI decodes, was ${JSON.stringify(read).slice(0, 300)}`)
  return read.document
}

// Why: MG-11 names a missing task only when the file says which project it came from.
const identified = (incoming: Document): Document => {
  const { scheduleData } = incoming
  return { ...incoming, scheduleData: { ...scheduleData, project: { ...scheduleData.project, uid: 'MASTER' } } }
}

const merged = (current: Document, incoming: Document, mapping: MergeMapping, session: string): ImportOutcome =>
  importDocument({
    current,
    incoming,
    format: 'mspdi',
    choice: 'merge',
    isValidationPassed: true,
    isAnotherOpenInProgress: false,
    isUnsavedEditsDiscardConfirmed: true,
    merge: { mapping },
    defaultSettings: nested(SETTINGS_DEFAULTS),
    importSessionId: session,
  })

const accepted = (outcome: ImportOutcome) => {
  if (!outcome.ok) throw new Error(`premise: the merge is accepted, was ${JSON.stringify(outcome.refusal).slice(0, 300)}`)
  return outcome
}
const taskIn = (document: Document, uid: number): Task | undefined => document.scheduleData.tasks?.find((one) => one.uid === uid)
const countOf = (document: Document): number =>
  (document.scheduleData as unknown as { readonly mspdiImportCount?: number }).mspdiImportCount ?? 0

describe('T-032 MG-13 -- each import moves mspdiImportCount by one and stamps what came in', () => {
  // Spec: MG-13
  it('MG-13: two merges count 1 then 2; what came in carries the count of its import; the next one finds what is missing by it', () => {
    const start = documentOf({ tasks: [dated(9, 'Kick-off')] })
    expect(countOf(start), 'premise: S-71 starts at 0').toBe(0)
    const first = accepted(merged(start, identified(incomingFor(start, [1, 2, 3, 4])), { kind: 'allSame' }, 'mg-13-first'))
    expect(first.report.mspdiImportCount).toBe(1)
    expect(countOf(first.document)).toBe(1)
    expect(first.report.addedTaskUids, 'premise: the four tasks are taken in').toHaveLength(4)
    for (const uid of first.report.addedTaskUids) {
      expect(taskIn(first.document, uid)?.grs.importOrigin?.mspdiImportCountWhenLastIncluded, `task ${uid}`).toBe(1)
    }
    expect(taskIn(first.document, 9)?.grs.importOrigin, 'a task of the current document is not stamped').toBeUndefined()
    const second = accepted(merged(first.document, identified(incomingFor(first.document, [1, 2, 3])), { kind: 'allSame' }, 'mg-13-second'))
    expect(second.report.mspdiImportCount).toBe(2)
    expect(countOf(second.document)).toBe(2)
    for (const uid of [1, 2, 3]) {
      expect(taskIn(second.document, uid)?.grs.importOrigin?.mspdiImportCountWhenLastIncluded, `task ${uid} came in again`).toBe(2)
    }
    const missing = second.report.taskUidsMissingSinceLastImport.map((uid) => taskIn(second.document, uid)?.name)
    expect(missing, 'MG-11 finds, by the count, what came in last time and not this time').toEqual(['System test'])
  })
})

describe('T-032a MM-3 -- the candidates are answered one by one: same, different, all the rest same, all the rest different', () => {
  const current = sourceOf([1, 2, 3, 4])
  const incoming = incomingFor(current, [1, 2, 3, 4])
  const asked = merged(current, incoming, { kind: 'eachCandidate', decisions: [], rest: null }, 'mm-3-asked')

  it('premise: the four tasks are candidates, and no answer refuses the merge until each is decided (MM-3)', () => {
    expect(asked.ok).toBe(false)
    if (asked.ok) return
    expect(asked.refusal.reason).toBe('candidateNotDecided')
    expect(asked.refusal.rule).toBe('MM-3')
  })

  // Spec: MM-3
  it('MM-3: "same" overwrites its task, "different" adds a new one, and "all the rest" answers the ones left', () => {
    for (const rest of ['same', 'different'] as const) {
      const outcome = accepted(
        merged(current, incoming, {
          kind: 'eachCandidate',
          decisions: [
            { incomingTaskUid: 1, mapping: 'same' },
            { incomingTaskUid: 2, mapping: 'different' },
          ],
          rest,
        }, `mm-3-${rest}`),
      )
      const report = outcome.report
      const different = new Set(report.addedAsDifferent.map((one) => one.incomingTaskUid))
      expect(report.overwrittenTaskUids, `rest=${rest}: task 1 is the same`).toContain(1)
      expect(different.has(1), `rest=${rest}`).toBe(false)
      expect(different.has(2), `rest=${rest}: task 2 is different`).toBe(true)
      for (const uid of [3, 4]) {
        if (rest === 'same') expect(report.overwrittenTaskUids, `task ${uid} follows "all the rest same"`).toContain(uid)
        else expect(different.has(uid), `task ${uid} follows "all the rest different"`).toBe(true)
      }
      expect(outcome.document.scheduleData.tasks?.length, `rest=${rest}: one new task per "different"`).toBe(4 + different.size)
    }
  })
})
