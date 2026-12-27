// File: t-427-the-fix-table-views-stay-out-of-the-document.contract.test: T-427 spec-only cases: a column filter and a sort on the fix proposals table raise no unsaved edit, push no undo step and stay out of the document; the diagnosis table's do not

import { describe, expect, it } from 'vitest'

import { MIXED } from './cr-731-documents'
import { PROPOSALS_ROLE, undoKey } from './cr-731-shell'
import { proposalsOpened } from './cr-759-stage'
import type { WindowStage } from './cr-731-window-stage'
import { selfAndDescendants, type FakeElement } from '../fixtures/fake-browser'

const DIAGNOSIS_ROLE = 'Delay Diagnosis Report'

const inside = (root: FakeElement, match: (one: FakeElement) => boolean): FakeElement => {
  const found = selfAndDescendants(root).find(match)
  if (found === undefined) throw new Error('the window draws no such element')
  return found
}

const proposalTaskNames = (stage: WindowStage): string[] =>
  selfAndDescendants(stage.need(PROPOSALS_ROLE))
    .filter((one) => one.tagName === 'TD' && one.getAttribute('data-search-task') !== null)
    .map((one) => one.textContent.trim())

async function pressFilterOf(stage: WindowStage, column: string): Promise<void> {
  await stage.clickOn(inside(stage.window()!, (one) => one.getAttribute('data-search-filter-column') === column && one.tagName === 'BUTTON'))
}

async function pressInMenu(stage: WindowStage, icon: string): Promise<void> {
  const menu = inside(stage.window()!, (one) => one.getAttribute('data-search-filter-menu') !== null)
  await stage.clickOn(inside(menu, (one) => one.getAttribute('data-icon') === icon))
}

async function filteredProposals(): Promise<{ stage: WindowStage; settings: unknown; names: string[] }> {
  const stage = await proposalsOpened(MIXED())
  const settings = structuredClone(stage.loop.document().documentSettings)
  const names = proposalTaskNames(stage)
  expect(new Set(names).size, 'premise: the proposals name several tasks').toBeGreaterThan(1)
  await pressFilterOf(stage, 'FM-5')
  await pressInMenu(stage, 'IC-126')
  expect(proposalTaskNames(stage), 'premise: unchecking every task value dropped every row').toEqual([])
  return { stage, settings, names }
}

describe('IMPS-656 -- a filter or a sort on the proposals table raises no unsaved edit', () => {
  // Spec: IMPS-656
  it('a column filter leaves the document saved', async () => {
    const { stage } = await filteredProposals()
    expect(stage.loop.hasUnsavedEdits()).toBe(false)
  })

  // Spec: IMPS-656
  it('a descending sort leaves the document saved', async () => {
    const stage = await proposalsOpened(MIXED())
    const before = proposalTaskNames(stage)
    await pressFilterOf(stage, 'FM-5')
    await pressInMenu(stage, 'IC-124')
    expect(proposalTaskNames(stage), 'premise: the sort moved the rows').not.toEqual(before)
    expect(stage.loop.hasUnsavedEdits()).toBe(false)
  })
})

describe('IMPS-657 -- a filter or a sort on the proposals table pushes no undo step', () => {
  // Spec: IMPS-657
  it('an undo after the filter leaves the filter on and the schedule as it was', async () => {
    const { stage } = await filteredProposals()
    const schedule = structuredClone(stage.loop.document().scheduleData)
    await stage.key(undoKey())
    expect(proposalTaskNames(stage)).toEqual([])
    expect(stage.loop.document().scheduleData).toEqual(schedule)
  })

  // Spec: IMPS-657
  it('an undo after the sort leaves the sorted order', async () => {
    const stage = await proposalsOpened(MIXED())
    await pressFilterOf(stage, 'FM-5')
    await pressInMenu(stage, 'IC-124')
    const sorted = proposalTaskNames(stage)
    await stage.key(undoKey())
    expect(proposalTaskNames(stage)).toEqual(sorted)
  })
})

describe('IMPS-655 -- of the report window, only the diagnosis table view is held by the document', () => {
  // Spec: IMPS-655
  it('the proposals filter and sort leave the document settings as they were', async () => {
    const { stage, settings } = await filteredProposals()
    await pressInMenu(stage, 'IC-124')
    expect(stage.loop.document().documentSettings).toEqual(settings)
  })

  // Spec: IMPS-655
  it('a sort on the diagnosis table is held in the document settings', async () => {
    const stage = await proposalsOpened(MIXED())
    await stage.press('IC-154')
    const settings = structuredClone(stage.loop.document().documentSettings)
    const window = stage.window()
    expect(window?.getAttribute('data-role')).toBe(DIAGNOSIS_ROLE)
    const heading = inside(window!, (one) => one.tagName === 'BUTTON' && one.getAttribute('data-search-filter-column') === 'DT-4')
    await stage.clickOn(heading)
    await pressInMenu(stage, 'IC-124')
    expect(stage.loop.document().documentSettings).not.toEqual(settings)
  })
})
