// File: cr-1003-the-delay-diagnosis-settings-stand-in-schedule-data.contract.test: CR-1003 cut D: GRS JSON holds the Delay Diagnosis settings under scheduleData, and no road loses the allowed days (IMPS-2439, MG-12).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { agentApiMembers, type AgentApiWiring } from '../../src/adapter/agent-api-endpoint/agent-api-members'
import type { AgentSnapshot } from '../../src/adapter/agent-api-endpoint/snapshot-source'
import {
  documentFromEmbeddedHtml,
  documentFromJson,
  exportEmbeddedHtml,
  jsonFromDocument,
  savedDocumentText,
  type JsonDecoding,
} from '../../src/adapter/document-codec/document-codec'
import { DEFAULT_TASK_GROUP_NAME } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { NOT_STORED_LIMITS, type EditHistory } from '../../src/entity/document-model/edit-history/edit-history'
import { parentChildTaskProgressGapToleranceOf } from '../../src/entity/document-model/schedule/delay-diagnosis'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import type { ChangeStep } from '../../src/use-case/apply-document-change/apply-document-change'
import { importDocument, type ImportRequest } from '../../src/use-case/import-document/import-document'
import { emptyChangeWatchers } from '../../src/use-case/notify-change-watchers/notify-change-watchers'
import { bare, specTable, unbroken } from './spec-table'

type Loose = Record<string, any>

const KEY = 'delayDiagnosisSettings'
const TOLERANCE = 'parentChildTaskProgressGapTolerance'

const CHAPTERS_6_7 = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', 'spec-ch6-7.md'), 'utf8'))
const TEMPLATE_TEXT = readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8')
const VERSION = String((JSON.parse(TEMPLATE_TEXT) as Loose)['grsJsonVersion'])

// Spec: S-674, S-675
const defaultIn = (id: string): number => Number(bare(specTable('T-202').rows.find((row) => row.id === id)?.by['既定'] ?? 'NaN'))
const DEFAULT_TOLERANCE = { workingDays: defaultIn('S-674'), minutes: defaultIn('S-675') }

// Why: the minutes are never 0, so a road that keeps only the days turns these cases red.
const allowing = (workingDays: unknown): Loose => ({ workingDays, minutes: 123 })

const WRITES_UNDER_SCHEDULE_DATA = '`GRS JSON` を書くとき、`GRS` は、文書設定の `delayDiagnosisSettings` を `scheduleData.delayDiagnosisSettings` に書き、`documentSettings` に書かないこと。'
const READS_FROM_SCHEDULE_DATA = '`GRS JSON` を読むとき、`GRS` は、`scheduleData.delayDiagnosisSettings`（`AT-246`）を、`GRS` の中の文書設定の `delayDiagnosisSettings`（`_assets/tbl-settings.md` の `S-633`）に移すこと。'
const DROPS_THE_KEY_OF_THE_SETTINGS = 'もし `documentSettings` が `delayDiagnosisSettings` を持つ場合、`GRS` は、知らないキーと同じに捨てること'

describe('CR-1003 premise -- the clauses these cases are built from', () => {
  it('IMPS-2439 still reads as quoted and the default is one working day', () => {
    for (const clause of [WRITES_UNDER_SCHEDULE_DATA, READS_FROM_SCHEDULE_DATA, DROPS_THE_KEY_OF_THE_SETTINGS]) expect(CHAPTERS_6_7).toContain(clause)
    expect(DEFAULT_TOLERANCE).toEqual({ workingDays: 1, minutes: 0 })
  })
})

function fileWith(change: (file: Loose) => void): Loose {
  const file = JSON.parse(TEMPLATE_TEXT) as Loose
  change(file)
  return file
}

const fileOfDays = (days: unknown): Loose => fileWith((file) => { file['scheduleData'][KEY] = { [TOLERANCE]: allowing(days) } })

const readingOf = (file: Loose): JsonDecoding => documentFromJson(JSON.stringify(file), VERSION)

function documentOf(file: Loose): Document {
  const read = readingOf(file)
  if (!read.ok) throw new Error(`premise: the file opens, was ${read.reason} ${JSON.stringify(read.faults).slice(0, 400)}`)
  return read.document
}

const daysOf = (document: Document): unknown => {
  const held = document.documentSettings?.[KEY]?.[TOLERANCE]
  return held?.minutes === 123 ? held.workingDays : held
}

const expectOnlyUnderScheduleData = (file: Loose, days: number): void => {
  expect(file['scheduleData'][KEY]).toEqual({ [TOLERANCE]: allowing(days) })
  expect(Object.keys(file['documentSettings'] ?? {})).not.toContain(KEY)
}

describe('IMPS-2439: opening and saving a GRS JSON file', () => {
  it('reading moves the settings to the document settings and leaves none in the schedule data', () => {
    const document = documentOf(fileOfDays(3))
    expect(daysOf(document)).toBe(3)
    expect(Object.keys(document.scheduleData)).not.toContain(KEY)
  })

  it.each([0, 3, 250])('writing %i days puts them under scheduleData only, and reading the text gives the same document', (days) => {
    const document = documentOf(fileOfDays(days))
    const text = savedDocumentText(document, { grsJsonVersion: VERSION })
    expectOnlyUnderScheduleData(JSON.parse(text) as Loose, days)
    expect(documentOf(JSON.parse(text) as Loose)).toEqual(document)
  })

  it('a file with no documentSettings keeps the days', () => {
    const document = documentOf(fileWith((file) => {
      delete file['documentSettings']
      file['scheduleData'][KEY] = { [TOLERANCE]: allowing(4) }
    }))
    expect(daysOf(document)).toBe(4)
    expectOnlyUnderScheduleData(JSON.parse(jsonFromDocument(document)) as Loose, 4)
  })

  it('a file without the settings is read with the default of S-487, and writing adds no key', () => {
    const document = documentOf(fileWith((file) => { delete file['scheduleData'][KEY] }))
    expect(parentChildTaskProgressGapToleranceOf(document.documentSettings)).toEqual(DEFAULT_TOLERANCE)
    expect(Object.keys((JSON.parse(jsonFromDocument(document)) as Loose)['scheduleData'])).not.toContain(KEY)
  })

  it.each([-1, 1.5, '3', null])('days of %j refuse the whole file as one that does not fit the schema (IMPS-1316)', (days) => {
    const read = readingOf(fileOfDays(days))
    expect(read.ok).toBe(false)
    if (read.ok) return
    expect(read.reason).toBe('RS-25')
    expect(read.repair).toBeUndefined()
    expect(read.faults.map((one) => one.at)).toContain(`/scheduleData/${KEY}/${TOLERANCE}/workingDays`)
  })

  it.each([1, { workingDays: 1 }, { minutes: 1 }, { workingDays: 1, minutes: -1 }, { workingDays: 1, minutes: 0, hours: 2 }, null])('an allowed amount of %j refuses the whole file (IMPS-1316)', (tolerance) => {
    const read = readingOf(fileWith((file) => { file['scheduleData'][KEY] = { [TOLERANCE]: tolerance } }))
    expect(read.ok).toBe(false)
    if (!read.ok) expect(read.reason).toBe('RS-25')
  })

  it('the key in documentSettings is dropped as an unknown key: the days of scheduleData stand, or the default', () => {
    const both = fileOfDays(3)
    both['documentSettings'][KEY] = { [TOLERANCE]: allowing(9) }
    expect(daysOf(documentOf(both))).toBe(3)

    const onlySettings = fileWith((file) => {
      delete file['scheduleData'][KEY]
      file['documentSettings'][KEY] = { [TOLERANCE]: allowing(9) }
    })
    expect(parentChildTaskProgressGapToleranceOf(documentOf(onlySettings).documentSettings)).toEqual(DEFAULT_TOLERANCE)
  })
})

describe('IMPS-2439: exporting a GRS HTML file (IO-7)', () => {
  it('the page carries the days under scheduleData and opens with them', async () => {
    const elementId = 'cr-1003-document'
    const made = await exportEmbeddedHtml(
      { readAppShell: () => Promise.resolve({ ok: true, appShell: { html: '<!doctype html><html><head></head><body></body></html>', embeddedDocumentElementId: elementId, omittedElementIds: [] } }) } as never,
      documentOf(fileOfDays(3)),
    )
    if (!made.ok) throw new Error(`premise: the page is written, was ${JSON.stringify(made.fault)}`)
    const back = documentFromEmbeddedHtml(made.html, [elementId], VERSION)
    if (!back.ok) throw new Error('premise: the page opens')
    expect(daysOf(back.document)).toBe(3)
    expect(Object.keys(back.document.scheduleData)).not.toContain(KEY)
  })
})

const AI = 'cr-1003 agent'
const CHANGE_WATCHERS = emptyChangeWatchers()

interface Bench {
  readonly api: ReturnType<typeof agentApiMembers>
  readonly held: () => Document
  readonly taken: Document[]
}

function benchOf(document: Document): Bench {
  const state: { document: Document; history: EditHistory<ChangeStep> } = { document, history: { done: [], undone: [] } }
  const taken: Document[] = []
  const readSnapshot = (): AgentSnapshot => ({
    defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME,
    document: state.document,
    documentAsWritten: state.document,
    selection: emptySelection(),
    frame: null,
    exportScene: null,
    isGestureInFlight: false,
    isEditingInPlace: false,
    isQuestionAsked: false,
    isDeliveringNotices: false,
    historyLimits: { maxSteps: NOT_STORED_LIMITS['S-94'], maxTotalSizeBytes: NOT_STORED_LIMITS['S-95'] * 1024 * 1024 },
    settingsLimits: { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 },
    readAt: '2031-01-02T03:04:05Z',
    localReadAt: '2031-01-02T03:04:05',
  })
  const wiring: AgentApiWiring = {
    changeWatchers: CHANGE_WATCHERS,
    source: { readSnapshot },
    holder: {
      read: () => state,
      replace: (next) => {
        state.document = next.document
        state.history = next.history
      },
    },
    audience: { deliver: () => undefined },
    rasterizer: undefined,
    takeInDocument: (incoming) => {
      taken.push(incoming)
      return Promise.resolve(true)
    },
    shownTasks: undefined,
    readNewTaskGroupId: () => crypto.randomUUID(),
    appShell: undefined,
    writerName: AI,
    schemaVersion: VERSION,
  }
  return { api: agentApiMembers(wiring), held: () => state.document, taken }
}

const allowDays = (days: number): never => ({ type: 'editDocumentSettings', set: { [KEY]: { [TOLERANCE]: allowing(days) } } }) as never

describe('IMPS-2439, IMPS-2438: an AI reads, writes, undoes and hands over the days', () => {
  it('readDocument and exportJson answer the days under scheduleData only', () => {
    const { api } = benchOf(documentOf(fileOfDays(3)))
    expectOnlyUnderScheduleData(api.readDocument(false, [], []) as Loose, 3)
    const written = api.exportJson()
    if (!written.isAccepted) throw new Error('premise: exportJson answers')
    expectOnlyUnderScheduleData(JSON.parse(written.exportedContent) as Loose, 3)
  })

  it('readDocument keeps the days when it is narrowed to one task, and answers them alone when asked for that part', () => {
    const document = documentOf(fileOfDays(3))
    const { api } = benchOf(document)
    const uid = document.scheduleData.tasks?.[0]?.uid ?? -1
    expectOnlyUnderScheduleData(api.readDocument(false, [uid], []) as Loose, 3)
    const part = api.readDocument(false, [], [KEY]) as Loose
    expectOnlyUnderScheduleData(part, 3)
    expect(part['scheduleData']['tasks']).toBeUndefined()
  })

  it('CM-111 changes the days, undo gives the earlier days back and redo the new ones; each reads back under scheduleData', () => {
    const { api, held } = benchOf(documentOf(fileOfDays(1)))
    const told = (): Loose => api.readDocument(false, [], []) as Loose
    expect(api.applyCommands({ expectedStamp: api.readStamp(), commands: [allowDays(3)] }).isAccepted).toBe(true)
    expect(daysOf(held())).toBe(3)
    expectOnlyUnderScheduleData(told(), 3)
    expect(api.undoEdit(api.readStamp()).isAccepted).toBe(true)
    expectOnlyUnderScheduleData(told(), 1)
    expect(api.redoEdit(api.readStamp()).isAccepted).toBe(true)
    expectOnlyUnderScheduleData(told(), 3)
  })

  // Spec: SCN-999, AT-127, IMPS-1062
  it('SCN-999: changing the days from 1 to 3 moves scheduleDataUpdatedAt, undo brings it back, and the saved file holds 3', () => {
    const { api, held } = benchOf(documentOf(fileOfDays(1)))
    const before = held().documentStamp?.scheduleDataUpdatedAt
    const written = api.applyCommands({ expectedStamp: api.readStamp(), commands: [allowDays(3)] })
    expect(written).toMatchObject({ isAccepted: true, isScheduleDataUpdated: true })
    expect(Date.parse(held().documentStamp?.scheduleDataUpdatedAt ?? '')).toBeGreaterThan(Date.parse(before ?? ''))
    expectOnlyUnderScheduleData(JSON.parse(savedDocumentText(held(), { grsJsonVersion: VERSION })) as Loose, 3)
    expect(api.undoEdit(api.readStamp()).isAccepted).toBe(true)
    expect(held().documentStamp?.scheduleDataUpdatedAt).toBe(before)
  })

  // Spec: SCN-1020, IMPS-577
  it('SCN-1020: an allowed amount without both counts is refused and changes nothing; with both it is written', () => {
    const { api, held } = benchOf(documentOf(fileWith((file) => { file['scheduleData'][KEY] = { [TOLERANCE]: DEFAULT_TOLERANCE } })))
    const write = (tolerance: unknown): boolean => api.applyCommands({
      expectedStamp: api.readStamp(), commands: [{ type: 'editDocumentSettings', set: { [KEY]: { [TOLERANCE]: tolerance } } } as never],
    }).isAccepted
    for (const wrong of [{ workingDays: 0 }, { minutes: 60 }, { workingDays: 0, minutes: -1 }, { workingDays: 0.5, minutes: 0 }, { workingDays: 0, minutes: 60, hours: 1 }, 1]) {
      expect(write(wrong), JSON.stringify(wrong)).toBe(false)
      expect(held().documentSettings?.[KEY]).toEqual({ [TOLERANCE]: DEFAULT_TOLERANCE })
    }
    expect(write({ workingDays: 0, minutes: 60 })).toBe(true)
    expect(held().documentSettings?.[KEY]).toEqual({ [TOLERANCE]: { workingDays: 0, minutes: 60 } })
  })

  it('importDocument takes the document readDocument answered, with its days', async () => {
    const { api, taken } = benchOf(documentOf(fileOfDays(3)))
    const answer = await api.importDocument({ document: api.readDocument(true, [], []) })
    expect(answer.isAccepted, JSON.stringify(answer)).toBe(true)
    expect(taken.map(daysOf)).toEqual([3])
  })
})

describe('MG-12, OP-3: importing a file with other days', () => {
  const importedWith = (choice: ImportRequest['choice']): { readonly document: Document; readonly report: unknown } => {
    const outcome = importDocument({
      current: documentOf(fileOfDays(3)),
      incoming: documentOf(fileOfDays(7)),
      format: 'grsJson',
      choice,
      isValidationPassed: true,
      isAnotherOpenInProgress: false,
      isUnsavedEditsDiscardConfirmed: true,
      merge: { mapping: { kind: 'allSame' } },
      defaultSettings: { [KEY]: { [TOLERANCE]: DEFAULT_TOLERANCE } },
      importSessionId: `cr-1003-${choice}`,
    } as ImportRequest)
    if (!outcome.ok) throw new Error(`premise: the import is accepted, was ${JSON.stringify(outcome.refusal)}`)
    return outcome
  }

  it.each(['merge', 'baseline'] as const)('%s keeps the days of the open document and tells no difference', (choice) => {
    const { document, report } = importedWith(choice)
    expectOnlyUnderScheduleData(JSON.parse(jsonFromDocument(document)) as Loose, 3)
    expect(JSON.stringify(report)).not.toContain(KEY)
  })

  it('replace takes the days of the file', () => {
    expectOnlyUnderScheduleData(JSON.parse(jsonFromDocument(importedWith('replace').document)) as Loose, 7)
  })
})
