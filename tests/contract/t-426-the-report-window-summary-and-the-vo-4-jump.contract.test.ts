// File: t-426-the-report-window-summary-and-the-vo-4-jump.contract.test: T-426 spec-only cases: the report window puts the summary right above the task table, and a jump from a VO-4 row selects without arming the parent task setting

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/json-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { MIXED } from './cr-731-documents'
import { diagnosed } from './cr-731-stage'
import { windowStage } from './cr-731-window-stage'
import { selfAndDescendants, type FakeElement } from '../fixtures/fake-browser'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'
import { taskGroupDocument, taskOf } from '../unit/cr-541-stage'

type Loose = Record<string, unknown>

const TOP = 'a4260000-0000-4000-8000-000000000001'
const BELOW = 'a4260000-0000-4000-8000-000000000002'
const ORPHAN = 3
const S = (day: string): string => `2027-05-${day}T08:00:00`
const F = (day: string): string => `2027-05-${day}T17:00:00`

// Why: two bars of the parent row both hold the child, so its parent is not settled (IP-3, VO-4).
function twoCandidates(): Document {
  const raw = taskGroupDocument([
    { id: TOP, parentId: null },
    { id: BELOW, parentId: TOP },
  ])
  raw.scheduleData.project.statusDate = '2027-04-30T17:00:00'
  raw.scheduleData.highestIssuedUid = 1000
  const at = (one: Loose, group: string): Loose => ({ ...one, grs: { ...(one['grs'] as Loose), taskGroupId: group } })
  raw.scheduleData.tasks = [
    at(taskOf(1, { name: 'Wide one', start: S('03'), finish: F('28') }), TOP),
    at(taskOf(2, { name: 'Wide two', start: S('03'), finish: F('28') }), TOP),
    at(taskOf(ORPHAN, { name: 'Orphan', start: S('10'), finish: F('12') }), BELOW),
  ]
  const decoded = documentFromJson(JSON.stringify(grsJsonFileOf(raw)))
  if (!decoded.ok) throw new Error(`the schedule does not decode: ${JSON.stringify(decoded.faults)}`)
  return decoded.document
}

const parentSettingEntry = (root: FakeElement): FakeElement | undefined =>
  selfAndDescendants(root).find((one) => one.getAttribute('data-icon') === 'IC-142')

describe('IMPS-628 -- the window holds, from the top, the summary and then the task table', () => {
  // Spec: IMPS-628
  it('the summary with the status date stands right above the table box', async () => {
    const stage = await windowStage(MIXED())
    await stage.press('IC-107')
    const parts = stage.window()!.children
    const table = parts.findIndex((one) => one.getAttribute('data-table-box') !== null)
    expect(table, 'premise: the window draws the task table').toBeGreaterThan(0)
    const summary = parts[table - 1]!
    expect(summary.textContent).toContain('2027/05/01')
    expect(selfAndDescendants(summary).some((one) => one.tagName === 'TABLE')).toBe(false)
    expect(parts.slice(table + 1).some((one) => one.textContent.includes('2027/05/01') && one.getAttribute('data-table-box') === null)).toBe(false)
  })
})

// Why: pressing IC-142 turns its data-armed to "true" (AR-7), so "false" after the jump says nothing was armed.
describe('IMPS-637 -- a jump from a VO-4 row selects only; the parent task setting is not armed', () => {
  // Spec: IMPS-637
  it('pressing the name of the orphan row selects it and leaves IC-142 unarmed', async () => {
    const document = twoCandidates()
    expect((diagnosed(document).findings as readonly { findingReason: string; taskUid: number }[]).some((one) => one.findingReason === 'derivedParentUndetermined' && one.taskUid === ORPHAN), 'premise: VO-4 on the orphan').toBe(true)
    const stage = await windowStage(document)
    await stage.press('IC-107')
    const name = selfAndDescendants(stage.window()!).find((one) => one.tagName === 'TD' && one.getAttribute('data-search-task') === String(ORPHAN))
    expect(name, 'premise: the orphan has a row in the table').toBeDefined()
    await stage.clickOn(name!)
    const selection = stage.loop.agentApiSeams().source.readSnapshot().selection as unknown as { items?: readonly { kind: string; uid?: number }[] }
    expect((selection.items ?? []).filter((one) => one.kind === 'task').map((one) => one.uid)).toEqual([ORPHAN])
    const entry = parentSettingEntry(stage.built.root())
    expect(entry, 'premise: the header draws IC-142, which reads data-armed="true" once armed').toBeDefined()
    expect(entry!.getAttribute('data-armed')).toBe('false')
  })
})
