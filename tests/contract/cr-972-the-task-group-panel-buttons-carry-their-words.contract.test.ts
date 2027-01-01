// File: cr-972-the-task-group-panel-buttons-carry-their-words.contract.test: CR-972: every Task Group Panel button is named by its dictionary word in the screen language, not by its row ID (FR-038, T-109).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import type { TaskGroupPanel } from '../../src/adapter/screen-renderer/screen-renderer'
import {
  fillTaskGroupTitleTree,
  headEntriesInRunOrder,
  headEntryElements,
  markHeadEntries,
  taskGroupTitleTreeHoldsOf,
} from '../../src/framework/dom-screen-surface/task-group-panel-drawing'
import { stage, type FakeElement } from '../fixtures/fake-browser'
import { shell, taskGroupDocument, type ShellBench } from '../unit/cr-541-stage'
import { bareAll, specTable } from './spec-table'

type Language = 'ja' | 'en'

const WORDS = JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as {
  icons: { specTableRowId: string; label: Record<Language, string> }[]
}
const wordOf = (icon: string, language: Language): string =>
  WORDS.icons.find((one) => one.specTableRowId === icon)?.label[language] ?? ''

// Spec: T-109
const PANEL_BUTTONS = specTable('T-109')
  .rows.filter((row) => bareAll(row.cells[0] ?? '').join() === 'Task Group Panel')
  .map((row) => row.id)

const benches: ShellBench[] = []
afterEach(() => {
  for (const bench of benches.splice(0, benches.length)) bench.restore()
})

function benchOf(): ShellBench {
  const bench = shell(taskGroupDocument([{ id: 'plan', parentId: null }, { id: 'draft', parentId: 'plan' }], {
    verticalZoom: { ratio: 1, automaticallyShownDepth: 5 },
  }))
  benches.push(bench)
  return bench
}

const languageOf = (bench: ShellBench): Language => bench.last().language as Language
const switchLanguage = (bench: ShellBench): void => bench.press('App Header', 'IC-21', null)

function surfaceOf() {
  const built = stage()
  const tree = built.host.createElement('div') as unknown as FakeElement
  const holds = taskGroupTitleTreeHoldsOf()
  const head = headEntryElements(built.host)
  const buttonsUnder = (from: FakeElement): FakeElement[] =>
    from.children.flatMap((one) => [...(one.getAttribute('data-icon') === null ? [] : [one]), ...buttonsUnder(one)])
  return {
    draw(panel: TaskGroupPanel): void {
      fillTaskGroupTitleTree(built.host, tree as unknown as HTMLElement, panel, new Map(), holds)
      markHeadEntries(head, panel)
    },
    rows: () => [...tree.children],
    names: (): [string, string][] =>
      [...(headEntriesInRunOrder(head) as unknown as FakeElement[]), ...buttonsUnder(tree)].map((one) => [
        one.getAttribute('data-icon') ?? '',
        one.getAttribute('aria-label') ?? '',
      ]),
  }
}

// Spec: FR-038, T-109, HF-4, HF-10
describe('CR-972 the Task Group Panel buttons carry their words', () => {
  it('Given either screen language, When the panel is drawn, Then each of its T-109 buttons is named by its word', () => {
    const bench = benchOf()
    const surface = surfaceOf()
    const seen = new Set<Language>()
    for (let turn = 0; turn < 2; turn++) {
      const language = languageOf(bench)
      seen.add(language)
      surface.draw(bench.last().taskGroupPanel)
      const names = surface.names()
      expect(new Set(names.map(([icon]) => icon))).toEqual(new Set(PANEL_BUTTONS))
      for (const [icon, name] of names) {
        expect(wordOf(icon, language), icon).not.toBe('')
        expect(name, `${icon} ${language}`).toBe(wordOf(icon, language))
      }
      switchLanguage(bench)
    }
    expect(seen).toEqual(new Set(['ja', 'en']))
  })

  it('Given no task group is drawn, When the head is drawn, Then the head buttons are still named by their words', () => {
    const bench = shell(taskGroupDocument([], {}))
    benches.push(bench)
    const surface = surfaceOf()
    surface.draw(bench.last().taskGroupPanel)
    for (const [icon, name] of surface.names()) expect(name).toBe(wordOf(icon, languageOf(bench)))
  })

  it('IMPS-2058: Given the language is unchanged, When the panel is drawn again, Then its rows are not built again', () => {
    const bench = benchOf()
    const surface = surfaceOf()
    const panel = bench.last().taskGroupPanel
    surface.draw(panel)
    const before = surface.rows()
    surface.draw({ ...panel, entryNames: { ...panel.entryNames } })
    expect(before.length).toBeGreaterThan(0)
    expect(surface.rows().every((row, at) => row === before[at])).toBe(true)
  })
})
