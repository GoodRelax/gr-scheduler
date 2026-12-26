// CR-760 spec-only cases: readSearchRows (AM-25) answers the marker without the diagnosis and Task.milestone, and its MCP description sends exact delay analysis to readDelayDiagnostics (AM-19)

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { englishLinesOf, manuscriptMember } from './cr-796-manuscript-english'

import { describe, expect, it } from 'vitest'

import { cellOf } from './cr-731-stage'
import { AM_19_EXACT, AM_19_SEARCH_ONLY, AM_25_NO_DIAGNOSIS, AM_25_POINTS_TO, AM_25_STATUS } from './cr-760-clauses'
import {
  MARKER_TASKS,
  agentApiOf,
  diagnosisRowsOf,
  markerDocument,
  markerTask,
  markerWithoutDiagnosis,
  readSearchRowsOf,
  searchShown,
  stageIn,
  type WindowStage,
} from './cr-760-stage'

const DESCRIPTIONS = JSON.parse(
  readFileSync(join(process.cwd(), 'src', 'adapter', 'mcp-tool-translator', 'mcp-tool-descriptions.json'), 'utf8'),
) as { readonly tools: readonly { readonly name: string; readonly description: string }[] }

const descriptionOf = (name: string): string => {
  const found = DESCRIPTIONS.tools.find((one) => one.name === name)
  if (found === undefined) throw new Error(`the MCP descriptions hold no ${name}`)
  return found.description
}

interface Row {
  readonly taskUid: number
  readonly progressStatusMark: unknown
  readonly milestone: unknown
}

// Spec: AV-40, T-021, T-315
// Why: AV-40 names each mark by a word, not by its row id (BGQA97 Q1, CR-919).
const MARK_WORD_OF_ROW: Readonly<Record<string, string>> = {
  'PM-1a': 'notStarted',
  'PM-1': 'inProgress',
  'PM-2': 'finished',
  'PM-3': 'suspended',
  'PM-4': 'delay',
  'DG-1': 'unreliable',
  'DG-2': 'bottleneck',
  'DG-3': 'bottleneckPath',
}
const DIAGNOSIS_MARK_WORDS = ['DG-1', 'DG-2', 'DG-3'].map((row) => MARK_WORD_OF_ROW[row])

const rowsOf = (stage: WindowStage): readonly Row[] =>
  readSearchRowsOf(agentApiOf(stage), '').taskRows.map((one) => ({
    taskUid: Number(one['taskUid']),
    progressStatusMark: one['progressStatusMark'],
    milestone: one['milestone'],
  }))

function expectMarkersWithoutDiagnosis(rows: readonly Row[]): void {
  expect(rows.map((one) => one.taskUid).sort((a, b) => a - b)).toEqual(MARKER_TASKS.map((one) => one.uid).sort((a, b) => a - b))
  for (const row of rows) {
    const task = markerTask(row.taskUid)
    expect(row.progressStatusMark, `${task.name}: the marker without the diagnosis`).toBe(MARK_WORD_OF_ROW[markerWithoutDiagnosis(task)])
    expect(row.milestone, `${task.name}: Task.milestone`).toBe(task.spec.milestone === true)
  }
}

// Spec: T-107, AM-25, AM-19, DG-1, DG-3
describe('T-107 AM-25 / AM-19 -- the manuscript these cases read', () => {
  it('AM-25 answers the status without the diagnosis, does no diagnosis, and points to readDelayDiagnostics', () => {
    const does = cellOf('T-107', 'AM-25', '何を担うか')
    for (const clause of [AM_25_STATUS, AM_25_NO_DIAGNOSIS, AM_25_POINTS_TO]) expect(does).toContain(clause)
  })

  it('AM-19 is where the exact delay analysis is read, and says readSearchRows only compares with the status date', () => {
    const does = cellOf('T-107', 'AM-19', '何を担うか')
    for (const clause of [AM_19_EXACT, AM_19_SEARCH_ONLY]) expect(does).toContain(clause)
  })

  it('premise: the document holds late tasks, a milestone, and tasks the diagnosis names DG-1 .. DG-3', () => {
    expect(MARKER_TASKS.some((one) => one.late !== null)).toBe(true)
    expect(MARKER_TASKS.some((one) => one.spec.milestone === true)).toBe(true)
    expect(new Set(diagnosisRowsOf(markerDocument()).byUid.values())).toEqual(new Set(['DG-1', 'DG-2', 'DG-3']))
  })
})

// Spec: T-107, AM-25, PM-4, DG-1, DG-2, DG-3
describe(`T-107 AM-25 readSearchRows -- ${AM_25_STATUS}`, () => {
  it('without the diagnosis each task row carries progressStatusMark (delay when late, PM-4) and milestone', async () => {
    expectMarkersWithoutDiagnosis(rowsOf(await stageIn(markerDocument(), 'ja')))
  })

  it('while the diagnosis is shown the rows are the same: no DG-1, DG-2 or DG-3 ever', async () => {
    const stage = await stageIn(markerDocument(), 'ja')
    await stage.press('IC-107')
    expect(stage.last().searchPanel ?? null, 'premise: the Search Window is not needed for AM-25').toBeNull()
    const rows = rowsOf(stage)
    expect(rows.filter((one) => DIAGNOSIS_MARK_WORDS.includes(String(one.progressStatusMark)))).toEqual([])
    expectMarkersWithoutDiagnosis(rows)
  })

  it('with the Search Window open beside the diagnosis, the panel shows DG rows and readSearchRows still does not', async () => {
    const stage = await stageIn(markerDocument(), 'ja')
    await stage.press('IC-107')
    await searchShown(stage)
    const glyphs = (stage.last().searchPanel?.rows ?? []).map((one) => String(one.glyph))
    expect(glyphs.some((one) => one.startsWith('DG-')), 'premise: the panel shows the diagnosis').toBe(true)
    expectMarkersWithoutDiagnosis(rowsOf(stage))
  })
})

// Spec: T-107, AM-25
describe('T-107 AM-25 -- the MCP description, printed from the English of the manuscript, sends exact analysis to readDelayDiagnostics', () => {
  // Why: design-mcp-relay.md 3.1 prints MCP descriptions from the `en` lines; the Japanese cell stays in the printed table.
  it('the description of readSearchRows is the AM-25 English, line for line', () => {
    const description = descriptionOf('readSearchRows')
    const lines = englishLinesOf(manuscriptMember('readSearchRows').carries)
    expect(lines.length, 'premise: the manuscript has its English lines').toBeGreaterThan(2)
    for (const line of lines) expect(description).toContain(line)
  })

  it('it says the status only compares dates, and names readDelayDiagnostics for the exact analysis', () => {
    const description = descriptionOf('readSearchRows')
    expect(description).toContain('only compares dates with the status date')
    expect(description).toContain('readDelayDiagnosis')
  })

  it('the description of readDelayDiagnostics says it is the exact analysis', () => {
    expect(descriptionOf('readDelayDiagnosis')).toContain('the only exact delay analysis')
  })
})
