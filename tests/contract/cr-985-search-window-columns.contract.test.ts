// File: Search Window: exercises diagnosis retention, persistence and the Agent API.

import { describe, expect, it } from 'vitest'
import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { documentFromJson } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { isSameValue, type DocumentCommand } from '../../src/use-case/edit-document/edit-document'
import { delayDiagnosisOf, lastDiagnosisOf } from '../../src/use-case/diagnose-delay/diagnose-delay'
import { DIAGNOSIS_STATUSES, PROGRESS_STATUSES, searchRowsOf } from '../../src/entity/document-model/schedule/schedule'
import { filteredSearchRows } from '../../src/adapter/screen-renderer/search-table-filters'
import { closeImportReport, replaceWith, shellStage } from './cr-610-file-flow-stage'
import { documentText, savedTextOf, tableViewsText, VIEWS_SAVED } from './cr-723-stage'
import { searchWindowFromSession } from '../../src/adapter/screen-renderer/search-window'
import { advanceScreenSession, emptyScreenSession, emptySearchWindowSession, NO_ROW_CHECKED } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { diagnose, drawn, dw1Document, NOT_DUE } from '../unit/cr-826-stage'
import { windowOf } from './cr-731-shell'
import { BUILT_VERSION } from './cr-731-stage'
import { MARKER_TASKS, agentApiOf, markerDocument, reportRead, searchRead, searchShown, stageIn, stateWord, statusWord } from './cr-760-stage'
import { convertSemver1ToSemver2 } from '../../tools/grs-json-converter/semver-1-to-2.mjs'

const pageSize = 100
const diagnosisFilter = { type: 'values', column: 'diagnosisStatus', isBlankHidden: true, hiddenValues: ['delay'] } as const
const progressFilter = { type: 'values', column: 'progressStatus', isBlankHidden: false, hiddenValues: ['finished'] } as const
const columnSort = { column: 'diagnosisStatus', direction: 'ascending' } as const

describe('the two status domains', () => {
  // Spec: IMPS-2400, OP-6, IMPS-1315
  it.each([['progressStatus', 'delay'], ['diagnosisStatus', 'notStarted']] as const)(
    'SCN-834 a %s value outside its definition opens with no search filter',
    (column, hidden) => {
      const views = tableViewsText(VIEWS_SAVED)
      const searchWindow = { columnSort, columnFilters: [{ ...progressFilter, column, hiddenValues: [hidden] }] }
      const opened = documentFromJson(documentText({ tableWindows: { ...views, searchWindow } }), BUILT_VERSION)
      if (!opened.ok) throw new Error(JSON.stringify(opened.faults))
      const tables = opened.document.documentSettings?.tableWindows
      expect(tables?.searchWindow?.columnFilters ?? []).toEqual([])
      expect(tables?.searchWindow?.columnSort).toBeUndefined()
    },
  )

  // Spec: SV-8, SQ-15, SQ-5
  it.each(['ascending', 'descending'] as const)('SCN-824 %s order retains tied and empty rows', (direction) => {
    const rows = searchRowsOf(markerDocument().scheduleData, '')
    const statuses = ['unreliable', 'suspicion', 'omission', 'bottleneck', 'bottleneckPath', 'delay', 'finishedDelayContribution'] as const
    const progresses = ['notStarted', 'inProgress', 'finished', 'suspendedWithResumeDate', 'suspendedWithoutResumeDate'] as const
    expect(DIAGNOSIS_STATUSES).toEqual(statuses)
    expect(PROGRESS_STATUSES).toEqual(progresses)
    const tasks = rows.taskRows.map((row, at) => ({ ...row, diagnosisStatus: statuses[at] ?? null }))
    const sorted = filteredSearchRows({ ...rows, taskRows: [...tasks].reverse() }, { columnSort: { ...columnSort, direction } })
    const names = direction === 'ascending' ? statuses : [...statuses].reverse()
    expect(sorted.taskRows.slice(0, names.length).map((row) => row.diagnosisStatus)).toEqual(names)
    expect(sorted.taskRows.slice(names.length)).toEqual(tasks.slice(names.length).reverse())
  })

  // Spec: SQ-15, SV-18, SV-21
  it.each(['ja', 'en'] as const)('SCN-820 SCN-840 all words in %s including values absent from the table', (language) => {
    const shown = advanceScreenSession(emptyScreenSession, { type: 'searchEntryPressed' }).state
    const session = { ...shown, screen: { ...shown.screen, screenLanguage: language } }
    const canvas = { x: 0, y: 0, width: 1000, height: 600 }
    const schedule = markerDocument().scheduleData
    // Why: the rows follow the task groups, which stand in the order of MARKER_TASKS; the tasks list of a file follows siblingIndex (IMPS-2435).
    const diagnosisStatuses = new Map(DIAGNOSIS_STATUSES.map((status, index) => [MARKER_TASKS[index]!.uid, status]))
    const last = { diagnosisStatuses, lastDiagnosisState: 'outdated' } as const
    const view = (panel = emptySearchWindowSession) => searchWindowFromSession(session, panel, NO_ROW_CHECKED, schedule, canvas, last)!
    const diagnosisWords = (['DG-1', 'DK-1', 'DK-2', 'DG-2', 'DG-3', 'DG-4', 'DX-9'] as const).map((key) => statusWord(key, language))
    const progressWords = (['PS-1', 'PS-5', 'PS-2', 'PS-4', 'PS-3'] as const).map((key) => stateWord(key, language))
    const tasks = view()
    expect(tasks.diagnosisNotice).toBeTruthy()
    expect(view({ ...emptySearchWindowSession, table: 'commentBoxes' }).diagnosisNotice).toBeUndefined()
    const column = tasks.columns.findIndex((one) => one.column === 'SQ-15')
    expect(tasks.rows.slice(0, diagnosisWords.length).map((row) => row.cells[column])).toEqual(diagnosisWords)
    expect(tasks.rows.slice(0, diagnosisWords.length).map((row) => row.glyph)).toEqual(['DG-1', 'suspicion', 'omission', 'DG-2', 'DG-3', 'PM-4', 'settled'])
    const absent = searchWindowFromSession(session, emptySearchWindowSession, NO_ROW_CHECKED, { ...schedule, tasks: [] }, canvas)!
    expect(absent.columns.find((one) => one.column === 'SQ-15')?.widthSamples).toEqual(diagnosisWords)
    expect(absent.columns.find((one) => one.column === 'SQ-5')?.widthSamples).toEqual(progressWords)
    expect(absent.diagnosisNotice).toBeTruthy()
    expect(absent.diagnosisNotice).not.toBe(tasks.diagnosisNotice)
  })

  // Spec: SQ-15, IMPS-615
  it('SCN-823 a future unreliable task keeps its diagnosis without a lane marker', async () => {
    const document = dw1Document()
    expect(drawn(document, diagnose(document)).has(NOT_DUE)).toBe(false)
    const stage = await stageIn(document, 'en')
    await stage.press('IC-107')
    await searchShown(stage)
    expect(searchRead(stage).rows.find((row) => row.uid === NOT_DUE)?.glyph).toBe('DG-1')
  })

  // Spec: IMPS-2291
  it('SCN-829 removes only the progress filter of a 1.x search view', () => {
    const views = tableViewsText(VIEWS_SAVED)
    const source = JSON.parse(documentText({ tableWindows: views }))
    const converted = convertSemver1ToSemver2({ ...source, grsJsonVersion: '1.1.0' }, '2.0.0')
    if (!converted.ok) throw new Error(converted.message)
    const search = source.documentSettings.tableWindows.searchWindow
    expect(converted.doc).toMatchObject({ documentSettings: { tableWindows: {
      ...views, searchWindow: { ...search, columnFilters: search.columnFilters.slice(1) },
    } } })
  })
})

describe('the last result belongs to the open document', () => {
  // Spec: IMPS-2401, IMPS-2402, SV-21, AM-25
  it('SCN-822 SCN-826 SCN-836 SCN-837 SCN-838 preserves the run across reads, filtering, edits, undo and closing', async () => {
    const stage = await stageIn(markerDocument(), 'en')
    const api = agentApiOf(stage)
    const page = () => api.readSearchRows('', true, 0, pageSize)
    await searchShown(stage)
    expect(page().lastDiagnosisState).toBe('notDiagnosed')
    expect(stage.last().searchWindow?.diagnosisNotice).toBeTruthy()
    expect(api.readDelayDiagnosis([], pageSize).diagnosisStatuses.length).toBeGreaterThan(0)
    expect(api.readTableRows('delayDiagnosisReport', '', false, 0, pageSize).isAccepted).toBe(true)
    expect(page().lastDiagnosisState).toBe('notDiagnosed')
    await stage.press('IC-107')
    const original = page()
    expect(original.lastDiagnosisState).toBe('current')
    expect(original.taskRows.some((row) => row.diagnosisStatus === 'bottleneck')).toBe(true)
    expect(stage.last().searchWindow?.diagnosisNotice).toBeUndefined()
    const report = stage.window()!
    const field = report.querySelector('[data-search-word]')!
    field.value = 'No such task'
    for (const { node, type, listener } of stage.built.world.registrations) {
      if (node === report.parentNode && type === 'input') listener({ target: field } as never)
    }
    await stage.press('IC-118')
    expect(reportRead(stage).rows).toEqual([])
    expect(page()).toEqual(original)
    const reportFilter = { ...diagnosisFilter, hiddenValues: ['bottleneck'] }
    const change = { type: 'editTableWindow', tableWindow: 'delayDiagnosisReportWindow', set: { columnFilters: [reportFilter] } } as const
    expect(api.applyCommands({ expectedStamp: api.readStamp(), commands: [change] }).isAccepted).toBe(true)
    expect(page()).toEqual(original)
    const invalid = { ...change, tableWindow: 'searchWindow', set: { columnFilters: [{ ...progressFilter, hiddenValues: ['delay'] }] } } as const
    expect(api.applyCommands({ expectedStamp: api.readStamp(), commands: [invalid] }).isAccepted).toBe(false)
    expect(page()).toEqual(original)
    expect(api.closeWindow('delayDiagnosisReportWindow').isAccepted).toBe(true)
    expect(page()).toEqual(original)
    const set = { columnSort, columnFilters: [diagnosisFilter, progressFilter] }
    expect(api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'editTableWindow', tableWindow: 'searchWindow', set }] }).isAccepted).toBe(true)
    const filtered = page()
    expect(filtered.lastDiagnosisState).toBe('current')
    expect(filtered.taskRowCount).toBeLessThan(original.taskRowCount)
    expect(filtered.taskRowCount).toBeGreaterThan(0)
    for (const row of filtered.taskRows) {
      expect(row.diagnosisStatus).not.toBeNull()
      expect(row.diagnosisStatus).not.toBe('delay')
      expect(row.progressStatus).not.toBe('finished')
      expect(row).not.toHaveProperty('progressStatusMark')
    }
    expect(api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'editProject', clear: ['/statusDate'] }] }).isAccepted).toBe(true)
    expect(page()).toEqual({ ...filtered, lastDiagnosisState: 'outdated' })
    expect(api.readDelayDiagnosis([], pageSize).diagnosisStatuses).toEqual([])
    expect(api.readTableRows('delayDiagnosisReport', '', false, 0, pageSize).isAccepted).toBe(true)
    expect(page()).toEqual({ ...filtered, lastDiagnosisState: 'outdated' })
    expect(api.undoEdit(api.readStamp()).isAccepted).toBe(true)
    expect(page()).toEqual(filtered)
    await stage.press('IC-40')
    expect(page()).toEqual(filtered)
  })

  // Spec: SQ-15, SV-6, SV-7
  it('SCN-822 a blank filter survives starting, repeating and ending the display', async () => {
    const stage = await stageIn(markerDocument(), 'en')
    const api = agentApiOf(stage)
    await searchShown(stage)
    const columnFilters = [{ ...diagnosisFilter, hiddenValues: [] }]
    const change = { type: 'editTableWindow', tableWindow: 'searchWindow', set: { columnFilters } } as const
    expect(api.applyCommands({ expectedStamp: api.readStamp(), commands: [change] }).isAccepted).toBe(true)
    expect(api.readSearchRows('', true, 0, pageSize).taskRowCount).toBe(0)
    const columns = stage.last().searchWindow?.columns
    expect(columns?.slice(0, 6).map((one) => one.column)).toEqual(['SQ-10', 'SQ-15', 'SQ-5', 'SQ-11', 'SQ-14', 'SQ-1'])
    for (const entry of ['IC-107', 'IC-168', 'IC-40']) {
      await stage.press(entry)
      const rows = api.readSearchRows('', false, 0, pageSize).taskRows
      const diagnosed = rows.filter((row) => row.diagnosisStatus !== null)
      expect(diagnosed.length).toBeGreaterThan(0)
      expect(diagnosed.length).toBeLessThan(rows.length)
      expect(searchRead(stage).rows.map((row) => row.uid)).toEqual(diagnosed.map((row) => row.taskUid))
      expect(stage.last().searchWindow?.columns[1]?.width).toBe(columns?.[1]?.width)
      expect(stage.loop.document().documentSettings?.tableWindows?.searchWindow?.columnFilters).toMatchObject([{ column: 'diagnosisStatus', isBlankHidden: true }])
    }
  })

  // Spec: IMPS-2402, SV-21
  it('SCN-838 completion and status date edits keep the old label until a new diagnosis', async () => {
    const stage = await stageIn(markerDocument(), 'en')
    const api = agentApiOf(stage)
    await searchShown(stage)
    await stage.press('IC-107')
    const current = () => api.readSearchRows('', true, 0, pageSize)
    const bottleneck = () => current().taskRows.find((row) => row.taskUid === 5)
    expect(bottleneck()?.diagnosisStatus).toBe('bottleneck')
    const commands = [
      { type: 'editProject', set: { statusDate: '2027-05-13T17:00:00' } },
      { type: 'setTaskProgressStatus', taskUid: 5, progressStatus: 'finished', actualStart: '2027-05-10T08:00:00', actualFinish: '2027-05-12T17:00:00' },
    ] as const
    for (const command of commands) {
      expect(api.applyCommands({ expectedStamp: api.readStamp(), commands: [command] }).isAccepted).toBe(true)
      await stage.press('IC-118')
      expect(current().lastDiagnosisState).toBe('outdated')
      expect(bottleneck()?.diagnosisStatus).toBe('bottleneck')
      if (command.type === 'setTaskProgressStatus') expect(bottleneck()?.progressStatus).toBe('finished')
      expect(stage.last().searchWindow?.diagnosisNotice).toBeTruthy()
      expect(api.undoEdit(api.readStamp()).isAccepted).toBe(true)
      await stage.press('IC-118')
      expect(current().lastDiagnosisState).toBe('current')
      expect(stage.last().searchWindow?.diagnosisNotice).toBeUndefined()
    }
    expect(api.redoEdit(api.readStamp()).isAccepted).toBe(true)
    expect(current().lastDiagnosisState).toBe('outdated')
    await stage.press('IC-168')
    expect(current().lastDiagnosisState).toBe('current')
    expect(bottleneck()?.diagnosisStatus).not.toBe('bottleneck')
  })

  // Spec: IMPS-2401, IMPS-2402
  it('SCN-835 a run without a status date clears the result', async () => {
    const stage = await stageIn(markerDocument(), 'ja')
    const api = agentApiOf(stage)
    await searchShown(stage)
    const notice = stage.last().searchWindow?.diagnosisNotice
    await stage.press('IC-107')
    expect(api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'editProject', clear: ['/statusDate'] }] }).isAccepted).toBe(true)
    await stage.press('IC-168')
    const page = api.readSearchRows('', false, 0, pageSize)
    expect(page.lastDiagnosisState).toBe('notDiagnosed')
    expect(page.taskRows.every((row) => row.diagnosisStatus === null)).toBe(true)
    expect(stage.last().searchWindow?.diagnosisNotice).toBe(notice)
  })

  // Spec: IMPS-2402
  it('SCN-838 compares diagnosis inputs by value', () => {
    const of = markerDocument()
    const held = { of, diagnosisStatuses: new Map() }
    const copy = structuredClone(of)
    expect(lastDiagnosisOf(copy, held, isSameValue)?.lastDiagnosisState).toBe('current')
    const delayDiagnosisSettings = { parentChildTaskProgressGapTolerance: { workingDays: 3, minutes: 0 } }
    expect(lastDiagnosisOf({ ...copy, documentSettings: { ...copy.documentSettings, delayDiagnosisSettings } }, held, isSameValue)?.lastDiagnosisState).toBe('outdated')
  })

  // Spec: IMPS-2402
  it('SCN-838 a value that only says how GRS draws leaves the diagnosis as it is and the result current', () => {
    const of = markerDocument()
    const diagnosis = delayDiagnosisOf(of)
    const { scheduleData } = of
    const [tasks, taskGroups] = [scheduleData.tasks ?? [], scheduleData.taskGroups ?? []]
    const onGroups = (drawing: object) => ({ taskGroups: taskGroups.map((one) => ({ ...one, ...drawing })) })
    const onTasks = (drawing: object) => ({ tasks: tasks.map((one) => ({ ...one, grs: { ...one.grs, ...drawing } })) })
    const color = { type: 'palette', name: 'red' }
    const drawings: readonly (readonly [string, object])[] = [
      ['showMode', onGroups({ showMode: 'hidden' })],
      ['task group style', onGroups({ style: { color } })],
      ['minHeightPx', onGroups({ minHeightPx: 90 })],
      ['task style', onTasks({ style: { fill: { color } } })],
      ['start slope', onTasks({ startSlopeElapsedMinutes: 60 })],
      ['finish slope', onTasks({ finishSlopeElapsedMinutes: 60 })],
      ['highlightBoxes', { highlightBoxes: [{ id: 'box' }] }],
      ['commentBoxes', { commentBoxes: [{ id: 'comment' }] }],
    ]
    for (const [name, drawing] of drawings) {
      const document = { ...of, scheduleData: { ...scheduleData, ...drawing } } as Document
      expect(isSameValue(document, of), `${name}: the document did change`).toBe(false)
      expect(delayDiagnosisOf(document), name).toEqual(diagnosis)
      expect(lastDiagnosisOf(document, { of, diagnosisStatuses: new Map() }, isSameValue)?.lastDiagnosisState, name).toBe('current')
    }
  })

  // Spec: IMPS-2402
  it('SCN-838 every other value of a task, a task group or the project makes the result outdated', () => {
    const of = markerDocument()
    const { scheduleData } = of
    const [first, ...others] = scheduleData.tasks ?? []
    const [top, ...groups] = scheduleData.taskGroups ?? []
    if (first === undefined || top === undefined) throw new Error('premise: a task and a task group')
    const changed: readonly (readonly [string, object])[] = [
      ['finish', { tasks: [{ ...first, finish: '2027-12-31T17:00:00' }, ...others] }],
      ['name', { tasks: [{ ...first, name: 'renamed' }, ...others] }],
      ['the task group of a task', { tasks: [{ ...first, grs: { ...first.grs, taskGroupId: 'other' } }, ...others] }],
      ['one task less', { tasks: others }],
      ['the order of the tasks', { tasks: [...others, first] }],
      ['the parent of a task group', { taskGroups: [{ ...top, parentTaskGroupId: 'other' }, ...groups] }],
      ['statusDate', { project: { ...scheduleData.project, statusDate: '2027-12-31T17:00:00' } }],
      ['calendars', { calendars: [] }],
    ]
    for (const [name, change] of changed) {
      const document = { ...of, scheduleData: { ...scheduleData, ...change } } as Document
      expect(lastDiagnosisOf(document, { of, diagnosisStatuses: new Map() }, isSameValue)?.lastDiagnosisState, name).toBe('outdated')
    }
  })

  // Spec: IMPS-2402, SV-21, AM-25
  it('SCN-838 folding, coloring and a comment box raise no notice; a later finish does', async () => {
    const stage = await stageIn(markerDocument(), 'ja')
    const api = agentApiOf(stage)
    await searchShown(stage)
    await stage.press('IC-107')
    const taskGroupId = markerDocument().scheduleData.taskGroups![0]!.id
    const stateAfter = async (command: DocumentCommand) => {
      const before = JSON.stringify(stage.loop.document().scheduleData)
      expect(api.applyCommands({ expectedStamp: api.readStamp(), commands: [command] }), command.type).toMatchObject({ isAccepted: true })
      expect(JSON.stringify(stage.loop.document().scheduleData), `${command.type} wrote the schedule`).not.toBe(before)
      await stage.press('IC-118')
      return [api.readSearchRows('', true, 0, pageSize).lastDiagnosisState, stage.last().searchWindow?.diagnosisNotice !== undefined]
    }
    const color = { type: 'palette', name: 'red' } as const
    const drawing: readonly DocumentCommand[] = [
      { type: 'setTaskGroupShowMode', taskGroupId, showMode: 'hidden' },
      { type: 'setTaskGroupShowMode', taskGroupId, showMode: 'shown' },
      { type: 'editTaskStyle', taskUid: 5, set: { fill: { color, opacityPercent: 100 } } },
      { type: 'createCommentBox', commentBoxId: '00000000-0000-4000-8000-000000000985', leaderTarget: { type: 'task', taskUid: 5, snapPart: 'planBar', snapPoint: 'topMiddle' } },
    ]
    for (const command of drawing) expect(await stateAfter(command), command.type).toEqual(['current', false])
    expect(await stateAfter({ type: 'editTask', taskUid: 5, set: { finish: '2027-12-31T17:00:00' } })).toEqual(['outdated', true])
  })

  // Spec: OP-18, IMPS-2401
  it('SCN-833 SCN-835 a saved diagnosis sort without a status date leaves the column empty', async () => {
    const built = await shellStage({ dom: true })
    const api = installAgentApi({ ...built.loop.agentApiSeams(), writerName: 'search', schemaVersion: BUILT_VERSION })
    const plan = JSON.parse(savedTextOf(markerDocument()))
    delete plan.scheduleData.project.statusDate
    plan.documentSettings.tableWindows = { searchWindow: { columnSort } }
    await replaceWith(built, built.file('no-date.json', new TextEncoder().encode(JSON.stringify(plan))))
    await closeImportReport(built)
    const page = api.readSearchRows('', true, 0, pageSize)
    expect(page.lastDiagnosisState).toBe('notDiagnosed')
    expect(page.taskRows.length).toBeGreaterThan(0)
    expect(page.taskRows.every((row) => row.diagnosisStatus === null)).toBe(true)
    expect(windowOf(built)).toBeNull()
    expect(built.loop.hasUnsavedEdits()).toBe(false)
  })

  // Spec: OP-18, IMPS-2401
  it.each([{ columnSort }, { columnFilters: [diagnosisFilter] }, { columnSort, columnFilters: [diagnosisFilter, progressFilter] }])(
    'SCN-825 SCN-827 SCN-828 SCN-833 restores %j without displaying the report',
    async (look) => {
      const built = await shellStage({ dom: true })
      const api = installAgentApi({ ...built.loop.agentApiSeams(), writerName: 'search', schemaVersion: BUILT_VERSION })
      const open = async (text: string) => {
        await replaceWith(built, built.file('tasks.json', new TextEncoder().encode(text)))
        await closeImportReport(built)
      }
      const document = markerDocument()
      await open(savedTextOf({ ...document, documentSettings: { ...document.documentSettings, tableWindows: { searchWindow: look } } }))
      const page = api.readSearchRows('', false, 0, pageSize)
      expect(page.lastDiagnosisState).toBe('current')
      expect(page.taskRows.some((row) => row.diagnosisStatus !== null)).toBe(true)
      expect(windowOf(built)).toBeNull()
      const snapshot = built.loop.agentApiSeams().source.readSnapshot()
      const saved = savedTextOf(snapshot.document)
      expect(JSON.parse(saved).documentSettings.tableWindows.searchWindow).toMatchObject(look)
      expect(JSON.parse(saved).scheduleData.tasks).toEqual(JSON.parse(savedTextOf(document)).scheduleData.tasks)
      const visible = api.readSearchRows('', true, 0, pageSize).taskRows
      if ('columnFilters' in look) {
        expect(visible.every((row) => row.diagnosisStatus !== null && row.diagnosisStatus !== 'delay')).toBe(true)
        if (look.columnFilters.some((filter) => filter.column === 'progressStatus')) expect(visible.every((row) => row.progressStatus !== 'finished')).toBe(true)
      }
      if ('columnSort' in look) {
        const ranks = visible.map((row) => row.diagnosisStatus === null ? DIAGNOSIS_STATUSES.length : DIAGNOSIS_STATUSES.indexOf(row.diagnosisStatus))
        expect(ranks).toEqual([...ranks].sort((left, right) => left - right))
      }
      expect(saved).not.toContain('diagnosisStatuses')
      expect(saved).not.toContain('lastDiagnosisState')
      expect(built.loop.hasUnsavedEdits()).toBe(false)
      await open(savedTextOf(document))
      const next = api.readSearchRows('', false, 0, pageSize)
      expect(next.lastDiagnosisState).toBe('notDiagnosed')
      expect(next.taskRows.every((row) => row.diagnosisStatus === null)).toBe(true)
    },
  )
})
