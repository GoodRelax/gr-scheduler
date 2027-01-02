// File: Search rows: reads the last diagnosis without starting a run.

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
  type State,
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
  readonly diagnosisStatus: unknown
  readonly progressStatus: unknown
  readonly milestone: unknown
}

const progressOf: Record<State, string> = {
  'PS-1': 'notStarted', 'PS-2': 'finished', 'PS-3': 'suspendedWithoutResumeDate', 'PS-4': 'suspendedWithResumeDate', 'PS-5': 'inProgress',
}

const rowsOf = (stage: WindowStage): readonly Row[] =>
  readSearchRowsOf(agentApiOf(stage), '').taskRows.map((one) => ({
    taskUid: Number(one['taskUid']),
    diagnosisStatus: one['diagnosisStatus'],
    progressStatus: one['progressStatus'],
    milestone: one['milestone'],
  }))

function expectRows(rows: readonly Row[], statuses: ReadonlyMap<number, string> = new Map()): void {
  expect(rows.map((one) => one.taskUid).sort((a, b) => a - b)).toEqual(MARKER_TASKS.map((one) => one.uid).sort((a, b) => a - b))
  for (const row of rows) {
    const task = markerTask(row.taskUid)
    expect(row.progressStatus, task.name).toBe(progressOf[task.state])
    expect(row.diagnosisStatus, task.name).toBe(statuses.get(task.uid) ?? null)
    expect(row.milestone, `${task.name}: Task.milestone`).toBe(task.spec.milestone === true)
  }
}

// Spec: T-107, AM-25, AM-19, DG-1, DG-3
describe('T-107 AM-25 / AM-19 -- the manuscript these cases read', () => {
  it('AM-25 uses the last diagnosis and points to readDelayDiagnosis', () => {
    const does = cellOf('T-107', 'AM-25', '何を担うか')
    for (const clause of [AM_25_STATUS, AM_25_NO_DIAGNOSIS, AM_25_POINTS_TO]) expect(does).toContain(clause)
  })

  it('AM-19 describes the fresh analysis', () => {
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
  it('SCN-826 before diagnosis each task carries progress and a null diagnosis', async () => {
    expectRows(rowsOf(await stageIn(markerDocument(), 'ja')))
  })

  it('SCN-826 the last diagnosis is available with the Search Window closed', async () => {
    const stage = await stageIn(markerDocument(), 'ja')
    await stage.press('IC-107')
    expect(stage.last().searchWindow ?? null, 'premise: the Search Window is not needed for AM-25').toBeNull()
    const rows = rowsOf(stage)
    const report = agentApiOf(stage).readDelayDiagnosis([], 100)
    expect(report.diagnosisStatuses.length).toBeGreaterThan(0)
    expectRows(rows, new Map(report.diagnosisStatuses.map((one) => [one.taskUid, one.diagnosisStatus])))
  })

  it('SCN-826 the Search Window and API share the last diagnosis', async () => {
    const stage = await stageIn(markerDocument(), 'ja')
    await stage.press('IC-107')
    await searchShown(stage)
    const glyphs = (stage.last().searchWindow?.rows ?? []).map((one) => String(one.glyph))
    expect(glyphs.some((one) => one.startsWith('DG-')), 'premise: the panel shows the diagnosis').toBe(true)
    const report = agentApiOf(stage).readDelayDiagnosis([], 100)
    expectRows(rowsOf(stage), new Map(report.diagnosisStatuses.map((one) => [one.taskUid, one.diagnosisStatus])))
  })
})

// Spec: T-107, AM-25
describe('T-107 AM-25 -- the MCP description, printed from the English of the manuscript, sends exact analysis to readDelayDiagnosis', () => {
  // Why: design-mcp-relay.md 3.1 prints MCP descriptions from the `en` lines; the Japanese cell stays in the printed table.
  it('the description of readSearchRows is the AM-25 English, line for line', () => {
    const description = descriptionOf('readSearchRows')
    const lines = englishLinesOf(manuscriptMember('readSearchRows').carries)
    expect(lines.length, 'premise: the manuscript has its English lines').toBeGreaterThan(2)
    for (const line of lines) expect(description).toContain(line)
  })

  it('it distinguishes the last diagnosis from a fresh analysis', () => {
    const description = descriptionOf('readSearchRows')
    expect(description).toContain('readSearchRows runs no Delay Diagnosis')
    expect(description).toContain('lastDiagnosisState')
    expect(description).toContain('readDelayDiagnosis')
  })

  it('the description of readDelayDiagnosis says it is the exact analysis', () => {
    expect(descriptionOf('readDelayDiagnosis')).toContain('the only exact delay analysis')
  })
})
