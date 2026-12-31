// File: cr-759-e-a-box-of-an-unchosen-row-moves-the-focus.contract.test: CR-759 spec-only cases: a press on the box of a choose row with 2+ choices and none chosen ticks nothing and moves the focus to its list (FM-1)

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import { FINISH_OF, REQUIREMENTS, START_OF, documentOf, oneRow, proposed } from './cr-731-stage'
import { FM_1_TWO_CHOICES } from './cr-759-clauses'
import { activeElement, choiceListOf, countText, footerOf, isTicked, keyOf, needBox, pressBox, proposalsOpened } from './cr-759-stage'

// Why: VO-2 left with CR-949 (T-019 gives a started task its actualStop), so a milestone whose start differs from its finish
// stands for the choose row of two choices (VC-4, FA-4).
const milestoneSpread = (uid: number) => ({ uid, start: START_OF('2027-05-10'), finish: FINISH_OF('2027-05-14'), milestone: true })
const ONE_SPREAD_MILESTONE = (): Document => documentOf([milestoneSpread(1)], { statusDate: '2027-05-31T17:00:00' })
const TWO_SPREAD_MILESTONES = (): Document => documentOf([milestoneSpread(1), milestoneSpread(2)], { statusDate: '2027-05-31T17:00:00' })

// Spec: FM-1, VC-4, FA-4
describe('CR-759 the manuscript these cases read', () => {
  it('FM-1 still says the press ticks nothing and moves the focus to the list of that row', () => {
    expect(REQUIREMENTS).toContain(FM_1_TWO_CHOICES)
  })

  it('the premise: the VC-4 rows are choose rows of two choices', () => {
    for (const [make, uid] of [[ONE_SPREAD_MILESTONE, 1], [TWO_SPREAD_MILESTONES, 1], [TWO_SPREAD_MILESTONES, 2]] as const) {
      const row = oneRow(proposed(make()), 'VC-4', uid)
      expect([row.fixKind, (row.choices ?? []).length]).toEqual(['choose', 2])
    }
  })
})

// Spec: T-374, FM-1, VC-4
describe('T-374 FM-1 -- the box of a row of two choices, none chosen', () => {
  const key = (): string => keyOf(ONE_SPREAD_MILESTONE(), 'VC-4', 1)

  it('stays unticked on the screen after the press', async () => {
    const stage = await proposalsOpened(ONE_SPREAD_MILESTONE())
    await pressBox(stage, needBox(stage, key()))
    expect(isTicked(needBox(stage, key()))).toBe(false)
  })

  it('leaves the count where it was', async () => {
    const stage = await proposalsOpened(ONE_SPREAD_MILESTONE())
    expect(footerOf(stage).textContent, 'premise').toContain(countText(0))
    await pressBox(stage, needBox(stage, key()))
    expect(footerOf(stage).textContent).toContain(countText(0))
  })

  it('moves the focus to the choice list of that row', async () => {
    const stage = await proposalsOpened(ONE_SPREAD_MILESTONE())
    await pressBox(stage, needBox(stage, key()))
    const list = choiceListOf(stage, key())
    expect(list, 'premise: the row has a choice list').not.toBeNull()
    expect(activeElement(stage)).toBe(list)
  })

  it('of two such rows, the focus goes to the list of the row pressed, not the other', async () => {
    const document = TWO_SPREAD_MILESTONES()
    const pressed = keyOf(document, 'VC-4', 2)
    const stage = await proposalsOpened(document)
    await pressBox(stage, needBox(stage, pressed))
    expect(activeElement(stage)).toBe(choiceListOf(stage, pressed))
    expect(activeElement(stage)).not.toBe(choiceListOf(stage, keyOf(document, 'VC-4', 1)))
    expect(footerOf(stage).textContent).toContain(countText(0))
  })

  it.todo('the list opens as the focus lands on it (FM-1 一覧を開く): the stand-in DOM has no picker to observe')
})
