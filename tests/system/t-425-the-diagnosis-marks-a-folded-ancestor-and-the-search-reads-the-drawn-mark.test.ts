// File: t-425-the-diagnosis-marks-a-folded-ancestor-and-the-search-reads-the-drawn-mark.test: Spec-only cases of table T-425 on the shipped build: a folded ancestor keeps the bottleneck path mark, and the search status reads the drawn mark.

import { join } from 'node:path'

import { expect, test, type Page } from '@playwright/test'

import { bare, specTable } from '../contract/spec-table'
import { readRepoFile } from '../spec-files'
import { applied, opened } from './manual-scenarios-stage'
import { rowOf } from './sws-case'
import { figureBox, openByDrop, press, settle, VIEWPORT } from '../use-case/uc-harness'
import { groupIdFor, lightColorOf, markerFills, scenarioDocument } from '../use-case/uc-scenario-document'

// Spec: U-64, IC-117
const SEARCH_WINDOW = `[data-role="${bare(rowOf(specTable('T-103'), 'U-64').cells[0] ?? '')}"]`
const OPEN_SEARCH = 'IC-117'

// Spec: SQ-5, T-315
// Why: the screen speaks the browser's language, so a status word is looked up in both languages.
const WORDS = JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as {
  readonly progressStatuses: readonly { readonly specTableRowId: string; readonly text: { readonly ja: string; readonly en: string } }[]
  readonly delayReportStatuses: readonly { readonly specTableRowId: string; readonly text: { readonly ja: string; readonly en: string } }[]
}
const SQ_5_ROW_OF_WORD = new Map(
  [...WORDS.progressStatuses, ...WORDS.delayReportStatuses].flatMap((one) => [[one.text.ja, one.specTableRowId] as const, [one.text.en, one.specTableRowId] as const]),
)

// Why: the SQ-5 cell of the Search Window row whose SQ-1 cell names the task, as the screen draws it.
/** @purity semi-pure-mutable */
async function searchStatusWordOf(page: Page, taskName: string): Promise<string | null> {
  return page.evaluate(
    (asked: { window: string; taskName: string }) => {
      const heads = Array.from(document.querySelectorAll(`${asked.window} thead th`))
      const nameAt = heads.findIndex((one) => one.getAttribute('data-column') === 'SQ-1')
      const statusAt = heads.findIndex((one) => one.getAttribute('data-column') === 'SQ-5')
      if (nameAt < 0 || statusAt < 0) return null
      const lines = Array.from(document.querySelectorAll(`${asked.window} tbody tr`))
      const rows = [...new Set(lines.map((one) => one.getAttribute('data-row-at')))].map((rowAt) =>
        lines.filter((one) => one.getAttribute('data-row-at') === rowAt).flatMap((one) => Array.from(one.children)))
      const row = rows.find((cells) => (cells[nameAt]?.textContent ?? '').trim() === asked.taskName)
      const cell = row?.[statusAt]
      if (cell === undefined) return null
      const text = Array.from(cell.childNodes).find((one) => one.nodeType === Node.TEXT_NODE)
      return (text?.textContent ?? '').trim()
    },
    { window: SEARCH_WINDOW, taskName },
  )
}

async function openedWith(page: Page, json: string): Promise<void> {
  await page.setViewportSize(VIEWPORT)
  await opened(page)
  await openByDrop(page, 'diagnosis.json', json)
}

test.describe('T-425 -- the marks of the delay diagnosis on the shipped build', () => {
  test.setTimeout(120_000)

  // Spec: IMPS-609
  test('IMPS-609: the parent task drawn on a task group whose children are folded keeps the DG-3 mark of its bottleneck child', async ({ page }) => {
    // Why: the child C started, stopped early and runs past its finish, so it is the bottleneck; P is its stated parent, one group up.
    const json = scenarioDocument({
      groups: ['Design', 'Basic design'],
      statusDate: '2026-12-09',
      leftEdgeDay: '2026-11-30',
      dayWidthPx: 40,
      tasks: [
        { uid: 1, name: 'Design', group: 'Design', start: '2026-12-01', finish: '2026-12-04', actualStart: '2026-12-01', actualStop: '2026-12-02' },
        { uid: 2, name: 'Basic design', group: 'Basic design', start: '2026-12-01', finish: '2026-12-04', actualStart: '2026-12-01', actualStop: '2026-12-02', parent: 1 },
      ],
      extra: (scheduleData) => {
        ;(scheduleData['taskGroups'] as Array<Record<string, unknown>>)[1]!['parentTaskGroupId'] = groupIdFor(0)
      },
    })
    await openedWith(page, json)
    await press(page, 'IC-107')
    expect(await markerFills(page, 2), 'premise: the child is the bottleneck (DG-2)').toContain(lightColorOf('S-387'))
    expect(await markerFills(page, 1), 'premise: the parent shows the bottleneck path (DG-3)').toContain(lightColorOf('S-385'))
    await applied(page, [{ type: 'collapseBelow', pressedTarget: { type: 'taskGroup', taskGroupId: groupIdFor(0) } }], 'the children of Design are folded')
    await settle(page)
    expect(await figureBox(page, `task-group-${groupIdFor(1)}-band`), 'premise: the child group is folded away').toBeNull()
    expect(await markerFills(page, 1)).toContain(lightColorOf('S-385'))
  })

  // Spec: IMPS-622
  test('IMPS-622: the search status of a not-yet-due task downstream of a contradiction reads its drawn not-started mark, not DG-1', async ({ page }) => {
    // Why: A is a milestone whose start differs from its finish (VC-4, DW-1), so its FS successor B is DG-1 in the diagnosis; B starts after the status date.
    // Why: VC-6 (a finish with no actual start) left with CR-949, as T-019 no longer lets such a task into the document.
    const json = scenarioDocument({
      groups: ['Lane'],
      statusDate: '2026-12-09',
      leftEdgeDay: '2026-11-30',
      dayWidthPx: 40,
      tasks: [
        { uid: 1, name: 'Basic design', group: 'Lane', start: '2026-12-01', finish: '2026-12-04' },
        { uid: 2, name: 'Integration test', group: 'Lane', start: '2026-12-14', finish: '2026-12-18', predecessors: [1] },
      ],
      extra: (scheduleData) => {
        const first = (scheduleData['tasks'] as Array<Record<string, any>>)[0]!
        first['milestone'] = true
        const { taskShape: _taskShape, ...style } = first['grs']['style']
        first['grs']['style'] = { ...style, milestoneShape: 'diamond' }
      },
    })
    await openedWith(page, json)
    await press(page, 'IC-107')
    const report = await page.evaluate(() => JSON.stringify((window as any).grSchedulerAgentApi.readTableRows('delayDiagnosisReport', '', false, 0, 50)))
    expect(report, 'premise: the report counts B as unreliable (IMPS-621)').toContain('Integration test')
    expect(await markerFills(page, 2), 'premise: B is not drawn with the DG-1 ground (IMPS-615)').not.toContain(lightColorOf('S-389'))
    // Why: readSearchRows answers without the delay diagnosis, so the status the screen draws is read from the Search Window's SQ-5 cell.
    await press(page, OPEN_SEARCH)
    await expect(page.locator(`${SEARCH_WINDOW} tbody tr`).first()).toBeVisible()
    const word = await searchStatusWordOf(page, 'Integration test')
    expect(word, 'premise: the Search Window lists B with an SQ-5 word').not.toBeNull()
    expect(SQ_5_ROW_OF_WORD.get(word ?? ''), `SQ-5 of B reads "${word}"`).toBe('PS-1')
  })
})
