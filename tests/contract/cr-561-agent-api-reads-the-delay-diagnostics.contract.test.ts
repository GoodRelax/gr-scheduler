// File: cr-561-agent-api-reads-the-delay-diagnostics.contract.test: CR-561 spec-only tests: table T-107 AM-19 readDelayDiagnosis (seam S-6) through installAgentApi (PI-17).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import {
  installAgentApi,
  type AgentApi,
  type AgentApiWiring,
  type AgentSnapshot,
  type FrameSnapshot,
} from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { documentFromJson } from '../../src/adapter/document-codec/json-codec'
import { DEFAULT_TASK_GROUP_NAME } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { NOT_STORED_LIMITS, type EditHistory } from '../../src/entity/document-model/edit-history/edit-history'
import * as scheduleEntry from '../../src/entity/document-model/schedule/schedule'
import { emptySelection, type Selection } from '../../src/entity/document-model/selection/selection'
import { geometryFromLayout } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { layoutFromSchedule } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { regionsFromScreen, type ScreenEnvironment } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import type { ChangeStep, SettingsLimits } from '../../src/use-case/apply-document-change/apply-document-change'
import {
  emptyChangeWatchers,
  notifyChangeWatchers,
  unwatchChanges,
} from '../../src/use-case/notify-change-watchers/notify-change-watchers'
import { specTable, unbroken } from './spec-table'
import { taskGroupDocument, taskOf } from '../unit/cr-541-stage'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

const AM_19_RETURNS = '遅延診断のレポート（`FR-134` の 表 T-317）を凍結した値で返す。'
const AM_19_NO_WRITE = '画面の値も文書も書かない'
const AG_4_COPY = '`GRS` は、読み出しに凍結された複製を返すこと。'
const AG_4_UNCHANGED = '受け取った側がそれを書き換えても本体が変わらない'
const FR_134_TWO_READERS =
  '`GRS` は、診断の結果のレポートを、人には遅延診断レポートの窓（`_assets/tbl-glossary.md` の `U-66`）として、AI には `Agent API` の 表 T-107 の `AM-19` の値として渡すこと。'
const FR_133_NO_S_63 =
  '`GRS` は、`IMPS-610` のために `S-63` を書かないこと。'

function cellOf(table: string, id: string, heading: string): string {
  const row = specTable(table).rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table ${table} has no row ${id}`)
  return unbroken(row.by[heading] ?? '')
}

type Loose = Record<string, unknown>

const S = (day: number): string => `2026-04-${String(day).padStart(2, '0')}T08:00:00`
const F = (day: number): string => `2026-04-${String(day).padStart(2, '0')}T17:00:00`

const R0 = '00000000-0000-4000-8000-0000000000a0'
const R1 = '00000000-0000-4000-8000-0000000000a1'

function chainDocument(statusDate: string | null): Document {
  const raw = taskGroupDocument([
    { id: R0, parentId: null },
    { id: R1, parentId: R0 },
  ])
  if (statusDate === null) delete raw.scheduleData.project.statusDate
  else raw.scheduleData.project.statusDate = statusDate
  raw.scheduleData.highestIssuedUid = 1000
  raw.scheduleData.tasks = [
    taskOf(100, { name: 'Program', start: S(6), finish: F(10), actualStart: S(6), actualStop: F(16), grs: { taskGroupId: R0 } }),
    // Why: the actualStop after the status date F(15) stands VS-5 on Design, a finding that holds its values (FK-17).
    taskOf(101, {
      name: 'Design',
      parentTaskUid: 100,
      start: S(6),
      finish: F(8),
      actualStart: S(6),
      actualStop: F(16),
      grs: { taskGroupId: R1 },
    }),
    taskOf(102, {
      name: 'Build',
      parentTaskUid: 100,
      start: S(9),
      finish: F(10),
      predecessorLinks: [{ predecessorUid: 101, type: 1, linkLag: 0, lagFormat: 7 }],
      grs: { taskGroupId: R1 },
    }),
  ]
  const decoded = documentFromJson(JSON.stringify(grsJsonFileOf(raw)))
  if (!decoded.ok) throw new Error(`the schedule does not decode: ${JSON.stringify(decoded.faults)}`)
  return decoded.document
}

const HISTORY_LIMITS = { maxSteps: NOT_STORED_LIMITS['S-94'], maxTotalSizeBytes: NOT_STORED_LIMITS['S-95'] * 1024 * 1024 }
const SETTINGS_LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }
const SCREEN: ScreenEnvironment = { width: 1000, height: 700, appHeaderHeight: 56, scrollbarThickness: 8, propertiesPanelWidthPx: 0 }
const READ_AT = '2026-08-20T08:30:00Z'

function frameOf(document: Document): FrameSnapshot {
  const settings = document.documentSettings ?? {}
  const regions = regionsFromScreen(SCREEN, settings, 0)
  const layout = layoutFromSchedule(document.scheduleData, settings, regions)
  const geometry = geometryFromLayout(document.scheduleData, settings, layout, regions, emptySelection(), null)
  return { layout, geometry, regions }
}

const CHANGE_WATCHERS = emptyChangeWatchers()
const WRITERS: string[] = []

interface Bench {
  readonly api: AgentApi
  readonly state: {
    document: Document
    history: EditHistory<ChangeStep>
    selection: Selection
  }
}

let benchCount = 0

function bench(statusDate: string | null): Bench {
  benchCount += 1
  const writerName = `cr-561 agent ${benchCount}`
  WRITERS.push(writerName)
  const state = {
    document: chainDocument(statusDate),
    history: { done: [], undone: [] } as EditHistory<ChangeStep>,
    selection: emptySelection(),
    isQuestionAsked: false,
    isDeliveringNotices: false,
  }
  const snapshotOf = (): AgentSnapshot => ({
    defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME,
    document: state.document,
    documentAsWritten: state.document,
    selection: state.selection,
    frame: frameOf(state.document),
    exportScene: null,
    isGestureInFlight: false,
    isEditingInPlace: false,
    isQuestionAsked: false,
    isDeliveringNotices: state.isDeliveringNotices,
    historyLimits: HISTORY_LIMITS,
    settingsLimits: SETTINGS_LIMITS,
    readAt: READ_AT,
    localReadAt: '2026-10-03T09:00:00',
  })
  const wiring: AgentApiWiring = {
    source: { readSnapshot: snapshotOf },
    changeWatchers: CHANGE_WATCHERS,
    holder: {
      read: () => ({ document: state.document, history: state.history }),
      replace: (next) => {
        state.document = next.document
        state.history = next.history
      },
    },
    audience: {
      deliver: (document, isScheduleDataUpdated) => {
        state.isDeliveringNotices = true
        try {
          notifyChangeWatchers(CHANGE_WATCHERS, { document, isScheduleDataUpdated })
        } finally {
          state.isDeliveringNotices = false
        }
      },
    },
    rasterizer: undefined,
    takeInDocument: undefined,
    shownTasks: undefined,
    readNewTaskGroupId: () => crypto.randomUUID(),
    appShell: undefined,
    writerName,
    schemaVersion: String(state.document.grsJsonVersion),
  }
  return { api: installAgentApi(wiring), state }
}

afterEach(() => {
  for (const one of WRITERS) unwatchChanges(CHANGE_WATCHERS, one)
  WRITERS.length = 0
})

/** @purity semi-pure-mutable */
function readDelayDiagnosisOf(api: AgentApi): unknown {
  const member = (api as unknown as { readDelayDiagnosis?: () => unknown }).readDelayDiagnosis
  if (typeof member !== 'function') throw new Error('AM-19: the Agent API has no member readDelayDiagnosis')
  return member.call(api)
}

// Spec: AM-19, DT-1
/** @purity pure */
function diagnosed(document: Document): unknown {
  const seam = (scheduleEntry as unknown as { diagnoseDelay?: (d: Document, c: unknown) => unknown }).diagnoseDelay
  if (typeof seam !== 'function') throw new Error('S-1: the Schedule entry (schedule.ts) publishes no diagnoseDelay')
  const { estimatedFinishes: _estimates, diagnosisMarks: _marks, ...answered } = seam(document, scheduleEntry.workingCalendarOf(document.scheduleData)) as Record<string, unknown>
  const diagnosisStatuses = document.scheduleData.project?.statusDate === undefined ? [] : [
    { taskUid: 100, diagnosisStatus: 'suspicion' },
    { taskUid: 101, diagnosisStatus: 'suspicion' },
    { taskUid: 102, diagnosisStatus: 'delay' },
  ]
  return { ...answered, diagnosisStatuses }
}

// Spec: DX-11, DX-12
/** @purity pure */
function reportPartOf(value: unknown): unknown {
  const fixParts = new Set(['fixProposals', 'fixLogEntries'])
  return Object.fromEntries(Object.entries(value as Loose).filter(([key]) => !fixParts.has(key)))
}

function reachable(value: unknown, seen = new Set<unknown>()): readonly object[] {
  if (value === null || typeof value !== 'object' || seen.has(value)) return []
  seen.add(value)
  const found: object[] = [value]
  const inside = value instanceof Map ? [...value.keys(), ...value.values()] : value instanceof Set ? [...value] : Object.values(value)
  for (const one of inside) found.push(...reachable(one, seen))
  return found
}

describe('table T-107 AM-19 -- the clauses these cases are driven by', () => {
  it('AM-19 is readDelayDiagnosis, and still says what it returns and what it leaves alone', () => {
    expect(cellOf('T-107', 'AM-19', '確定名')).toBe('`readDelayDiagnosis`')
    expect(cellOf('T-107', 'AM-19', '何を担うか')).toContain(AM_19_RETURNS)
    expect(cellOf('T-107', 'AM-19', '何を担うか')).toContain(AM_19_NO_WRITE)
    expect(cellOf('T-035', 'AG-4', specTable('T-035').headings[1] ?? '')).toContain(AG_4_COPY)
    expect(cellOf('T-035', 'AG-4', specTable('T-035').headings[1] ?? '')).toContain(AG_4_UNCHANGED)
    expect(REQUIREMENTS).toContain(FR_134_TWO_READERS)
    expect(REQUIREMENTS).toContain(FR_133_NO_S_63)
  })
})

describe(`AM-19 readDelayDiagnosis -- ${AM_19_RETURNS}`, () => {
  it(`${FR_134_TWO_READERS} -- the value is the report diagnoseDelay makes of the open document`, () => {
    const one = bench(F(15))
    expect(reportPartOf(readDelayDiagnosisOf(one.api))).toEqual(diagnosed(one.state.document))
  })

  // Spec: AM-19, AV-9, T-751, FK-17
  it('a finding answers its values under the Agent API names and in the stored spelling, never in screen words', () => {
    const read = readDelayDiagnosisOf(bench(F(15)).api) as { readonly findings: readonly Loose[] }
    const finding = read.findings.find((one) => one['findingReason'] === 'actualDateAfterStatusDate' && one['taskUid'] === 101)
    expect(finding?.['values']).toEqual({ actualStart: S(6), actualStop: F(16), actualFinish: null })
  })

  it('with no status date it still answers the report (FR-130 DX-1), not a throw', () => {
    const one = bench(null)
    expect(reportPartOf(readDelayDiagnosisOf(one.api))).toEqual(diagnosed(one.state.document))
  })

  it(`${AG_4_COPY} -- frozen all the way down`, () => {
    const read = readDelayDiagnosisOf(bench(F(15)).api)
    expect(reachable(read).length).toBeGreaterThan(0)
    expect(reachable(read).every((one) => Object.isFrozen(one))).toBe(true)
  })

  it(`${AG_4_COPY} -- shares no object with the running document`, () => {
    const one = bench(F(15))
    const theirs = new Set<object>(reachable(one.state.document))
    expect(reachable(readDelayDiagnosisOf(one.api)).filter((part) => theirs.has(part))).toEqual([])
  })

  it(`${AG_4_UNCHANGED} -- a write to the answer throws and the next read is as before`, () => {
    const one = bench(F(15))
    const first = readDelayDiagnosisOf(one.api) as Loose
    expect(() => {
      first['tampered'] = true
    }).toThrow()
    expect(reportPartOf(readDelayDiagnosisOf(one.api))).toEqual(diagnosed(one.state.document))
  })
})

describe(`AM-19 readDelayDiagnosis -- ${AM_19_NO_WRITE}`, () => {
  it('the document, the undo history and the selection stay as they were', () => {
    const one = bench(F(15))
    const document = one.state.document
    const before = structuredClone(document)
    const selection = one.state.selection
    readDelayDiagnosisOf(one.api)
    expect(one.state.document).toBe(document)
    expect(one.state.document).toEqual(before)
    expect(one.state.history.done).toHaveLength(0)
    expect(one.state.selection).toBe(selection)
  })

  it(`${FR_133_NO_S_63} -- S-63 (isProgressStatusMarkVisible) is not written`, () => {
    const one = bench(F(15))
    const shown = one.state.document.documentSettings?.scheduleCanvasElements?.isProgressStatusMarkVisible
    readDelayDiagnosisOf(one.api)
    expect(one.state.document.documentSettings?.scheduleCanvasElements?.isProgressStatusMarkVisible).toBe(shown)
  })
})
