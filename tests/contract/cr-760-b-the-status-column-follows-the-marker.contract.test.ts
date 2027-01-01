// File: Search Window: compares both columns against progress and the report.

import { describe, expect, it } from 'vitest'

import {
  SQ_15_VALUE,
  SQ_5_GLYPHS,
  SQ_15_EMPTY,
  SQ_15_NOT_BY_DRAWING,
  SQ_5_VALUE,
  SQ_15_HELD,
  SQ_15_GLYPHS,
  SV_8_STATES,
  SV_8_TIES,
} from './cr-760-clauses'
import {
  MARKER_OF_STATE,
  LANGUAGES,
  agentApiOf,
  MARKER_TASKS,
  cellOfColumn,
  diagnosisRowsOf,
  markerDocument,
  markerTask,
  statusWord,
  pressHeadingFilter,
  pressMenuEntry,
  rankOf,
  searchWindowElement,
  searchRead,
  searchShown,
  stageIn,
  wordOfMarker,
  type DiagnosisRows,
  type Language,
  type WindowStage,
} from './cr-760-stage'
import { cellOf } from './cr-731-stage'

const STATUS = 'SQ-5'
const DIAGNOSIS = diagnosisRowsOf(markerDocument())
const NONE: DiagnosisRows = { byUid: new Map(), bottlenecks: [], every: [] }

const progressMarker = (uid: number) => MARKER_OF_STATE[markerTask(uid).state]
const diagnosisCells = {
  unreliable: ['DG-1', 'DG-1'],
  suspicion: ['suspicion', 'DK-1'],
  omission: ['omission', 'DK-2'],
  bottleneck: ['DG-2', 'DG-2'],
  bottleneckPath: ['DG-3', 'DG-3'],
  delay: ['PM-4', 'DG-4'],
  finishedDelayContribution: ['settled', 'DX-9'],
} as const

function expectRowsShow(stage: WindowStage, rows: DiagnosisRows, language: Language): void {
  const read = searchRead(stage)
  const report = rows === NONE ? null : agentApiOf(stage).readDelayDiagnosis([], 100)
  const statuses = new Map(report?.diagnosisStatuses.map((one) => [one.taskUid, one.diagnosisStatus]))
  expect(read.rows.map((one) => one.uid).sort((a, b) => a - b)).toEqual(MARKER_TASKS.map((one) => one.uid).sort((a, b) => a - b))
  for (const row of read.rows) {
    const task = markerTask(row.uid)
    const marker = progressMarker(row.uid)
    expect(row.progressGlyph, task.name).toBe(marker)
    const diagnosis = statuses.get(row.uid)
    const cell = diagnosis === undefined ? null : diagnosisCells[diagnosis]
    expect(row.glyph, task.name).toBe(cell?.[0] ?? null)
    expect(cellOfColumn(read, row.uid, 'SQ-15'), task.name).toBe(cell === null ? '' : statusWord(cell[1], language))
    expect(cellOfColumn(read, row.uid, STATUS), `${task.name}: the word in ${language}`).toBe(wordOfMarker(task, marker, language))
  }
}

async function opened(language: Language, diagnosed: boolean): Promise<WindowStage> {
  const stage = await stageIn(markerDocument(), language)
  if (diagnosed) await stage.press('IC-107')
  await searchShown(stage)
  return stage
}

async function sortedBy(stage: WindowStage, entry: 'IC-123' | 'IC-124'): Promise<readonly number[]> {
  await pressHeadingFilter(stage, searchWindowElement(stage), STATUS)
  await pressMenuEntry(stage, entry)
  return searchRead(stage).rows.map((one) => one.uid)
}

function expectSortedAndStable(order: readonly number[], defaultOrder: readonly number[], direction: 1 | -1): void {
  const ranks = order.map((uid) => rankOf(markerTask(uid)))
  expect(ranks, 'SV-8: the ranks run in the order of the direction').toEqual([...ranks].sort((a, b) => direction * (a - b)))
  for (const rank of new Set(ranks)) {
    const tied = order.filter((uid) => rankOf(markerTask(uid)) === rank)
    expect(tied, `${SV_8_TIES} (rank ${rank})`).toEqual(defaultOrder.filter((uid) => tied.includes(uid)))
  }
}

describe('T-331 SQ-5 / T-330 SV-8 -- the manuscript these cases read', () => {
  it('SQ-5 holds progress and SQ-15 holds the last diagnosis', () => {
    const value = cellOf('T-331', 'SQ-5', '値')
    expect(value).toContain(SQ_5_VALUE)
    const diagnosis = cellOf('T-331', 'SQ-15', '値')
    for (const clause of [SQ_15_VALUE, SQ_15_EMPTY, SQ_15_HELD, SQ_15_NOT_BY_DRAWING]) expect(diagnosis).toContain(clause)
    const written = cellOf('T-331', 'SQ-5', '書き方')
    expect(written).toContain(SQ_5_GLYPHS)
    expect(cellOf('T-331', 'SQ-15', '書き方')).toContain(SQ_15_GLYPHS)
  })

  it('SV-8 gives each column its own order', () => {
    expect(cellOf('T-330', 'SV-8', '定め')).toContain(SV_8_STATES)
    expect(cellOf('T-330', 'SV-8', '定め')).toContain(SV_8_TIES)
  })

  it('premise: the diagnosis names a DG-1, a DG-2 and a DG-3, on late tasks and on tasks that are not late', () => {
    const named = [...DIAGNOSIS.byUid.entries()]
    for (const row of ['DG-1', 'DG-2', 'DG-3']) expect(named.some(([, one]) => one === row), row).toBe(true)
    expect(named.some(([uid]) => markerTask(uid).late !== null), 'a diagnosed task that is late').toBe(true)
    expect(named.some(([uid]) => markerTask(uid).late === null), 'a diagnosed task that is not late').toBe(true)
    expect(MARKER_TASKS.some((one) => one.late !== null && !DIAGNOSIS.byUid.has(one.uid)), 'a late task the diagnosis leaves alone').toBe(true)
  })
})

describe('SCN-821 before diagnosis', () => {
  it.each(LANGUAGES)('%s: even late tasks show their progress', async (language) => {
    expectRowsShow(await opened(language, false), NONE, language)
  })

  it('without the diagnosis no row shows DG-1, DG-2 or DG-3', async () => {
    const read = searchRead(await opened('ja', false))
    expect(read.rows.map((one) => one.glyph).filter((one) => String(one).startsWith('DG-'))).toEqual([])
  })
})

describe('SCN-820 diagnosis and progress', () => {
  it.each(LANGUAGES)('%s: both values agree with the report and progress table', async (language) => {
    expectRowsShow(await opened(language, true), DIAGNOSIS, language)
  })

  it('a late task the diagnosis names DG-1 reads (?), not late', async () => {
    const read = searchRead(await opened('ja', true))
    const odd = [...DIAGNOSIS.byUid.entries()].find(([uid, row]) => row === 'DG-1' && markerTask(uid).late !== null)
    expect(odd, 'premise: a late task named DG-1').toBeDefined()
    expect(read.rows.find((one) => one.uid === odd?.[0])?.glyph).toBe('DG-1')
  })

  it('the ancestor task of a bottleneck reads (!!) (DG-3)', async () => {
    const read = searchRead(await opened('ja', true))
    expect(DIAGNOSIS.byUid.get(5), 'premise: Running is a bottleneck').toBe('DG-2')
    expect(DIAGNOSIS.byUid.get(12), 'premise: Holder, the parent of Running, is on the bottleneck path').toBe('DG-3')
    expect(read.rows.find((one) => one.uid === 12)?.glyph).toBe('DG-3')
  })

  // Spec: IC-107, FR-130, IC-40, RW-1
  it('SCN-822 ending the display keeps the last diagnosis', async () => {
    const stage = await opened('ja', true)
    await stage.press('IC-40')
    expectRowsShow(stage, DIAGNOSIS, 'ja')
  })
})

describe(`T-330 SV-8 -- ${SV_8_STATES}`, () => {
  it.each([false, true])('ascending, with the diagnosis shown: %s', async (diagnosed) => {
    const stage = await opened('ja', diagnosed)
    const defaultOrder = searchRead(stage).rows.map((one) => one.uid)
    expectSortedAndStable(await sortedBy(stage, 'IC-123'), defaultOrder, 1)
  })

  it.each([false, true])('descending, with the diagnosis shown: %s', async (diagnosed) => {
    const stage = await opened('ja', diagnosed)
    const defaultOrder = searchRead(stage).rows.map((one) => one.uid)
    expectSortedAndStable(await sortedBy(stage, 'IC-124'), defaultOrder, -1)
  })

  it('all five progress ranks occur in the fixture', () => {
    const ranks = new Set(MARKER_TASKS.map(rankOf))
    expect([...ranks].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4])
  })
})
