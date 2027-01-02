// File: dfc-3773-two-incoming-tasks-on-one-current-task.test: DFC-3773: two incoming tasks that land on one current task, one by origin and one by UID and name (MG-3, JDG-4156, BGQA160).

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import { importDocument, type ImportRequest } from '../../src/use-case/import-document/import-document'
import { SETTINGS_DEFAULTS } from '../../src/entity/document-model/document-settings/document-settings'
import { REQUIREMENTS, taskGroupDocument, taskOf } from './cr-541-stage'

const MASTER = 'master-project'
const SHARED_UID = 1
const BY_ORIGIN_UID = 7

const MG_3_STOP = 'どちらを採るかを人に問うこと（MUST）'
const MG_3_HOW = '候補を同じものとすると `UID` で当たった方を採り、別のものとすると出自で当たった方を採る。'

const DEFAULTS: Record<string, unknown> = (() => {
  const out: Record<string, any> = {}
  for (const [key, value] of Object.entries(SETTINGS_DEFAULTS)) {
    const parts = key.split('.')
    let at = out
    for (const part of parts.slice(0, -1)) at = at[part] ??= {}
    at[parts[parts.length - 1]!] = structuredClone(value)
  }
  return out
})()

const ROWS = [{ id: 'row', parentId: null }] as const

const origin = { sourceProjectUid: MASTER, sourceTaskUid: BY_ORIGIN_UID, importSessionId: 'earlier', documentMergeCountWhenLastIncluded: 1 }

const currentDocument = (): Document => {
  const document = taskGroupDocument(ROWS, {}, {
    tasks: [taskOf(SHARED_UID, { name: 'Held', grs: { taskGroupId: 'row', importOrigin: origin } })],
  })
  document['scheduleData'].project.uid = MASTER
  return document as unknown as Document
}

const LATER = '2027-03-05T17:00:00'

const incomingDocument = (byUidName: string): Document => {
  const document = taskGroupDocument(ROWS, {}, {
    tasks: [
      taskOf(BY_ORIGIN_UID, { name: 'By origin', grs: { taskGroupId: 'row' } }),
      taskOf(SHARED_UID, { name: byUidName, finish: LATER, grs: { taskGroupId: 'row' } }),
    ],
  })
  document['scheduleData'].project.uid = MASTER
  return document as unknown as Document
}

const requestOf = (merge: ImportRequest['merge'], byUidName = 'Held'): ImportRequest => ({
  current: currentDocument(),
  incoming: incomingDocument(byUidName),
  format: 'grsJson',
  choice: 'merge',
  isValidationPassed: true,
  isAnotherOpenInProgress: false,
  isUnsavedEditsDiscardConfirmed: true,
  merge,
  defaultSettings: structuredClone(DEFAULTS) as never,
  importSessionId: 'dfc-3773-session',
})

const answered = (kind: 'allSame' | 'allDifferent'): ImportRequest['merge'] => ({
  mapping: { kind },
})

const namesOf = (document: Document): readonly (string | undefined)[] =>
  (document.scheduleData.tasks ?? []).map((task) => task.name).sort()

describe('MG-3 -- the manuscript says to stop and ask which of the two is taken', () => {
  it.each([MG_3_STOP, MG_3_HOW])('%s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

// Spec: MG-3, MG-2, FR-022
describe('DFC-3773 -- two incoming tasks on one current task stop the merge and ask', () => {
  it('stops before writing and names the task the origin also reaches beside the candidate', () => {
    const outcome = importDocument(requestOf(null))
    expect(outcome.ok).toBe(false)
    if (outcome.ok || outcome.refusal.reason !== 'mappingNotChosen') throw new Error('expected the mapping question')
    expect(outcome.refusal.candidates).toEqual([
      {
        incomingTaskUid: SHARED_UID,
        incomingTaskName: 'Held',
        currentTaskUid: SHARED_UID,
        currentTaskName: 'Held',
        alsoMatchedByOrigin: { incomingTaskUid: BY_ORIGIN_UID, incomingTaskName: 'By origin' },
      },
    ])
  })

  it('"same" takes the task the UID reaches and adds the one the origin reaches as a separate task', () => {
    const outcome = importDocument(requestOf(answered('allSame')))
    if (!outcome.ok) throw new Error(outcome.refusal.reason)
    const shared = outcome.document.scheduleData.tasks?.find((task) => task.uid === SHARED_UID)
    expect(shared).toMatchObject({ name: 'Held', finish: LATER })
    expect(namesOf(outcome.document)).toEqual(['By origin', 'Held'])
    expect(outcome.report.overwrittenTaskUids).toEqual([SHARED_UID])
    expect(outcome.report.addedAsDifferent.map((one) => one.incomingTaskUid)).toEqual([BY_ORIGIN_UID])
  })

  it('"different" takes the task the origin reaches and adds the one the UID reaches as a separate task', () => {
    const outcome = importDocument(requestOf(answered('allDifferent')))
    if (!outcome.ok) throw new Error(outcome.refusal.reason)
    const shared = outcome.document.scheduleData.tasks?.find((task) => task.uid === SHARED_UID)
    expect(shared?.name).toBe('By origin')
    expect(namesOf(outcome.document)).toEqual(['By origin', 'Held'])
    expect(outcome.report.overwrittenTaskUids).toEqual([SHARED_UID])
    expect(outcome.report.addedAsDifferent.map((one) => one.incomingTaskUid)).toEqual([SHARED_UID])
  })

  it('asks nothing and keeps both when the task the UID reaches has another name', () => {
    const outcome = importDocument(requestOf(null, 'By uid'))
    if (!outcome.ok) throw new Error(outcome.refusal.reason)
    expect(outcome.document.scheduleData.tasks?.find((task) => task.uid === SHARED_UID)?.name).toBe('By origin')
    expect(namesOf(outcome.document)).toEqual(['By origin', 'By uid'])
    expect(outcome.report.overwrittenTaskUids).toEqual([SHARED_UID])
  })
})
