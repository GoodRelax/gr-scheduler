// File: cr-966-the-rows-of-the-open-as-dialog-answer-a-press.contract.test: CR-966: the words of a row of the Open As Dialog answer as the figure of the row does (T-024a OP-16), and the kept tasks of a merge are told with no next step (T-032 MG-14, RS-72).

import { describe, expect, it } from 'vitest'

import type { ScreenPart } from '../../src/adapter/screen-renderer/screen-renderer'
import { FakeElement, descendants, oneByRole, surfaceOf } from '../fixtures/fake-browser'
import { OPEN_CHOOSER, REQUIREMENTS, jsonBytes, partName, reasonWords, shellStage, there, type ShellStage } from './cr-610-file-flow-stage'

// Why: the DOM surface walks parentElement; the fake element has only parentNode.
if (!Object.getOwnPropertyDescriptor(FakeElement.prototype, 'parentElement')) {
  Object.defineProperty(FakeElement.prototype, 'parentElement', {
    get(this: FakeElement): FakeElement | null {
      return this.parentNode
    },
  })
}

const OP_16_ANYWHERE =
  '作成者が `IC-71`〜`IC-73` の段か取りやめの段のどこを押しても（図形、右隣の文、文の右の余白）、`GRS` は、段の図形を押したときと同じ動作をすること'
const OP_16_NO_HINT = 'ポインターが段の図形の外にある間、`GRS` は、`EZ-2` の説明を出さないこと'
const MG_14_NO_NEXT_STEP = '`GRS` は、`RS-72` に次の一手を添えないこと'

const ENTRIES = ['IC-71', 'IC-72', 'IC-73', 'IC-52'] as const
const FIRST_LINE = { ja: '開いている文書だけにあるタスクは、変えずに残しました', en: 'GRS kept the tasks found only in the open document unchanged.' }

async function openAsStage(): Promise<ShellStage> {
  const built = await shellStage({ dom: true })
  await built.open(built.file('theirs.json', jsonBytes(there())))
  expect(built.last().openModal?.surface, 'premise: the Open As Dialog stands').toBe(OPEN_CHOOSER())
  return built
}

// Why: the title band holds an IC-52 of its own, so a row is found by the words beside its button.
/** @purity semi-pure-mutable */
function rowOf(built: ShellStage, entry: string): { readonly row: FakeElement; readonly button: FakeElement; readonly words: FakeElement } {
  const dialog = oneByRole(built.domRoot(), OPEN_CHOOSER())
  const row = descendants(dialog).find((one) => one.getAttribute('data-row-entry') === entry)
  if (row === undefined) throw new Error(`the Open As Dialog draws no row for ${entry}`)
  const [button, words] = [descendants(row).find((one) => one.getAttribute('data-icon') === entry), descendants(row).find((one) => one.textContent !== '' && one.getAttribute('data-icon') === null)]
  if (button === undefined || words === undefined) throw new Error(`the row of ${entry} lacks its button or its words`)
  return { row, button, words }
}

/** @purity semi-pure-mutable */
function partAt(built: ShellStage, element: FakeElement): ScreenPart | null {
  if (built.dom === null) throw new Error('premise: the stage draws the DOM')
  ;(built.dom.host as unknown as { elementFromPoint: () => FakeElement }).elementFromPoint = () => element
  return surfaceOf(built.dom).readScreenPartAt(1, 1)
}

describe('CR-966 the manuscript these cases are driven by', () => {
  it.each([OP_16_ANYWHERE, OP_16_NO_HINT, MG_14_NO_NEXT_STEP])('still says: %s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

// Spec: OP-16, IF-9
describe('OP-16 (MUST): a point anywhere on a row answers the entry of the row', () => {
  it.each(ENTRIES)('SCN-720 %s: the words and the blank answer the entry the figure answers', async (entry) => {
    const built = await openAsStage()
    const { row, button, words } = rowOf(built, entry)
    const byFigure = partAt(built, button)
    expect(byFigure).toMatchObject({ part: OPEN_CHOOSER(), entry })
    expect(byFigure?.isBesideEntry, 'EZ-2 keeps its hint over the figure').toBeUndefined()
    for (const beside of [words, row]) expect(partAt(built, beside)).toEqual({ ...byFigure, isBesideEntry: true })
  })

  it('the file row and the document name row answer no entry', async () => {
    const built = await openAsStage()
    const plain = descendants(oneByRole(built.domRoot(), OPEN_CHOOSER())).filter((one) => one.textContent.includes('theirs.json') && one.children.length === 0)
    expect(plain.length, 'premise: the file row is drawn').toBeGreaterThan(0)
    for (const one of plain) expect(partAt(built, one)?.entry).toBeNull()
  })
})

// Spec: OP-16, OP-3, IC-52
describe('OP-16 (MUST): a press on the words does what a press on the figure does', () => {
  const titleOf = (built: ShellStage): string | undefined => built.loop.document().scheduleData.project?.title

  // Why: each merge takes a random importSessionId, which is no part of what the press means.
  const tasksOf = (built: ShellStage): string => JSON.stringify(built.loop.document().scheduleData.tasks).replace(/"importSessionId":"[^"]*"/g, '')

  it.each(ENTRIES)('SCN-720 %s pressed by its words closes the dialog and leaves the document its figure leaves', async (entry) => {
    const [byFigure, byWords] = [await openAsStage(), await openAsStage()]
    await byFigure.press(OPEN_CHOOSER(), entry)
    const part = partAt(byWords, rowOf(byWords, entry).words)
    await byWords.press(part?.part ?? '', part?.entry ?? null, { isBesideEntry: part?.isBesideEntry })
    expect(byWords.last().openModal?.surface).not.toBe(OPEN_CHOOSER())
    expect(byWords.last().openModal?.surface).toBe(byFigure.last().openModal?.surface)
    expect(titleOf(byWords)).toBe(titleOf(byFigure))
    expect(tasksOf(byWords)).toBe(tasksOf(byFigure))
  })
})

// Spec: MG-14, RS-72, U-62
describe('MG-14 (MUST): the kept tasks are told in one sentence', () => {
  it('SCN-723 the line holds the sentence and the count, and no next step', async () => {
    expect(reasonWords('RS-72').text).toEqual(FIRST_LINE)
    const built = await openAsStage()
    await built.press(OPEN_CHOOSER(), 'IC-72')
    const report = built.last().openModal as unknown as { surface: string; reportLines: readonly { reason: string; text: string; count: number | null; nextStep: string }[] }
    expect(report.surface).toBe(partName('U-62'))
    expect(report.reportLines.find((one) => one.reason === 'RS-72')).toMatchObject({ text: FIRST_LINE.ja, count: 1, nextStep: '' })
  })
})
