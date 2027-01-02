// File: cr-723-un-20-cm-92-cd-1-cd-5-a-view-change-is-an-edit-and-one-undo-step.contract.test: CR-723 spec-only contract: a change of a table's view is one command (setTableView) and one undo step (UN-20), and deleting a task or a resource takes its checked-row value (CD-1, CD-5, TV-2).

import { describe, expect, it } from 'vitest'

import {
  ALPHA,
  BRAVO,
  CHARLIE,
  DATE_FILTER,
  DEFAULT_VIEW,
  SATO,
  STATUS_FILTER,
  TANAKA,
  BY_RESOURCE,
  checked,
  documentText,
  heldOf,
  openedFrom,
  redone,
  scheduleFixture,
  setTableView,
  stepsOf,
  tableViewOf,
  tableViewsText,
  undone,
  view,
  written,
  type Held,
  type Loose,
  type TableView,
  type VisibilityTable,
} from './cr-723-stage'
import type { DocumentCommand } from '../../src/use-case/apply-document-change/apply-document-change'

const fresh = (): Held => heldOf(openedFrom(documentText()))
const viewIn = (held: Held, table: VisibilityTable): TableView => tableViewOf(held.document.documentSettings, table)

const CHECK_TWO: TableView = view({ visibility: checked({ checkedTaskUids: [ALPHA, BRAVO] }) })
const EYE_ON: TableView = view({ visibility: checked({ checkedTaskUids: [ALPHA, BRAVO], isScheduleFilteredByChecks: true }) })
const FILTERED: TableView = view({ ...EYE_ON, columnFilters: [STATUS_FILTER] })
const SORTED: TableView = view({ ...FILTERED, columnSort: BY_RESOURCE })

describe('CM-112 -- editTableWindow (setTableView folded in by JDG-3267) puts one table\'s whole view into the document', () => {
  it('after the command tableViewOf reads that table as given and leaves the other two at the default', () => {
    const after = written(fresh(), [setTableView('searchWindow', SORTED)])
    expect(viewIn(after, 'searchWindow')).toEqual(SORTED)
    expect(viewIn(after, 'delayDiagnosisReportWindow')).toEqual(DEFAULT_VIEW)
    expect(viewIn(after, 'resourceListWindow')).toEqual(DEFAULT_VIEW)
  })

  it('a second command for the same table replaces the view, it does not merge into it', () => {
    const once = written(fresh(), [setTableView('searchWindow', SORTED)])
    const twice = written(once, [setTableView('searchWindow', view({ columnFilters: [DATE_FILTER] }))])
    expect(viewIn(twice, 'searchWindow')).toEqual(view({ columnFilters: [DATE_FILTER] }))
  })

  it('the resource list takes the (Unassigned) row as part of its Visibility', () => {
    const asked = view({ visibility: checked({ checkedResourceUids: [TANAKA], isUnassignedChecked: true, isScheduleFilteredByChecks: true }) })
    expect(viewIn(written(fresh(), [setTableView('resourceListWindow', asked)]), 'resourceListWindow')).toEqual(asked)
  })

  it('the schedule is the very same schedule: a view is not a schedule edit', () => {
    const before = fresh()
    const after = written(before, [setTableView('searchWindow', EYE_ON)])
    expect(after.document.scheduleData).toBe(before.document.scheduleData)
  })
})

describe('UN-20 / FR-151 -- a change of a view is an unsaved edit and one undo step', () => {
  // Spec: IMPS-1865
  it('checking rows is one step; undo brings the none-checked view back; redo checks them again', () => {
    const base = fresh()
    const checked = written(base, [setTableView('searchWindow', CHECK_TWO)])
    expect(stepsOf(checked)).toBe(stepsOf(base) + 1)
    expect(viewIn(undone(checked), 'searchWindow')).toEqual(DEFAULT_VIEW)
    expect(viewIn(redone(undone(checked)), 'searchWindow')).toEqual(CHECK_TWO)
  })

  it('undo after the checking returns a document equal to the one that was opened', () => {
    const base = fresh()
    expect(undone(written(base, [setTableView('searchWindow', CHECK_TWO)])).document).toEqual(base.document)
  })

  it('turning the eye on is a step of its own, and undo takes only the eye back', () => {
    const checked = written(fresh(), [setTableView('searchWindow', CHECK_TWO)])
    const on = written(checked, [setTableView('searchWindow', EYE_ON)])
    expect(stepsOf(on)).toBe(stepsOf(checked) + 1)
    expect(viewIn(undone(on), 'searchWindow')).toEqual(CHECK_TWO)
  })

  it('a column filter and a sort are one step each', () => {
    const on = written(fresh(), [setTableView('searchWindow', EYE_ON)])
    const filtered = written(on, [setTableView('searchWindow', FILTERED)])
    const sorted = written(filtered, [setTableView('searchWindow', SORTED)])
    expect(stepsOf(sorted)).toBe(stepsOf(on) + 2)
    expect(viewIn(undone(sorted), 'searchWindow')).toEqual(FILTERED)
    expect(viewIn(undone(undone(sorted)), 'searchWindow')).toEqual(EYE_ON)
  })

  it('releasing the eye (also by closing the window) is a step; undo turns the eye on again', () => {
    const on = written(fresh(), [setTableView('searchWindow', EYE_ON)])
    const released = written(on, [setTableView('searchWindow', view({ ...EYE_ON, visibility: { ...EYE_ON.visibility, isScheduleFilteredByChecks: false } }))])
    expect(stepsOf(released)).toBe(stepsOf(on) + 1)
    expect(viewIn(released, 'searchWindow').visibility.checkedTaskUids, 'TV-8: the checked rows stay').toEqual([ALPHA, BRAVO])
    expect(viewIn(undone(released), 'searchWindow').visibility.isScheduleFilteredByChecks).toBe(true)
  })

  it('the bar\'s release of every table, sent as one call, is one step and one undo turns every eye back on', () => {
    const everyEyeOn: readonly DocumentCommand[] = (['searchWindow', 'delayDiagnosisReportWindow', 'resourceListWindow'] as const).map((table) =>
      setTableView(table, view({ visibility: checked({ isScheduleFilteredByChecks: true }) })),
    )
    const on = written(fresh(), everyEyeOn)
    const off = written(
      on,
      (['searchWindow', 'delayDiagnosisReportWindow', 'resourceListWindow'] as const).map((table) => setTableView(table, DEFAULT_VIEW)),
    )
    expect(stepsOf(off)).toBe(stepsOf(on) + 1)
    const back = undone(off)
    for (const table of ['searchWindow', 'delayDiagnosisReportWindow', 'resourceListWindow'] as const) {
      expect(viewIn(back, table).visibility.isScheduleFilteredByChecks, table).toBe(true)
    }
  })

  it('the three tables change independently: a view set on one table moves nothing on the others', () => {
    const search = written(fresh(), [setTableView('searchWindow', EYE_ON)])
    const both = written(search, [setTableView('resourceListWindow', view({ visibility: checked({ checkedResourceUids: [SATO], isScheduleFilteredByChecks: true }) }))])
    expect(viewIn(both, 'searchWindow')).toEqual(EYE_ON)
    expect(viewIn(undone(both), 'resourceListWindow')).toEqual(DEFAULT_VIEW)
    expect(viewIn(undone(both), 'searchWindow')).toEqual(EYE_ON)
  })
})

describe('CD-1 / TV-2 -- deleting a task takes its checked value out of the searched and reported tables, and undo puts it back', () => {
  const holding = (): Held =>
    written(fresh(), [
      setTableView('searchWindow', view({ visibility: checked({ checkedTaskUids: [ALPHA, BRAVO], isScheduleFilteredByChecks: true }) })),
      setTableView('delayDiagnosisReportWindow', view({ visibility: checked({ checkedTaskUids: [ALPHA, CHARLIE] }) })),
    ])

  it('the deleted uid leaves both tables\' checked lists and the others stay', () => {
    const after = written(holding(), [{ type: 'deleteTask', taskUid: ALPHA } as unknown as DocumentCommand])
    expect(viewIn(after, 'searchWindow').visibility.checkedTaskUids).toEqual([BRAVO])
    expect(viewIn(after, 'delayDiagnosisReportWindow').visibility.checkedTaskUids).toEqual([CHARLIE])
  })

  it('the eyes and the filters of those tables are not touched by the delete', () => {
    const after = written(holding(), [{ type: 'deleteTask', taskUid: ALPHA } as unknown as DocumentCommand])
    expect(viewIn(after, 'searchWindow').visibility.isScheduleFilteredByChecks).toBe(true)
  })

  it('the delete is one step and its undo restores the task and both checked values', () => {
    const before = holding()
    const after = written(before, [{ type: 'deleteTask', taskUid: ALPHA } as unknown as DocumentCommand])
    expect(stepsOf(after)).toBe(stepsOf(before) + 1)
    const back = undone(after)
    expect(viewIn(back, 'searchWindow').visibility.checkedTaskUids).toEqual([ALPHA, BRAVO])
    expect(viewIn(back, 'delayDiagnosisReportWindow').visibility.checkedTaskUids).toEqual([ALPHA, CHARLIE])
    expect((back.document.scheduleData.tasks ?? []).map((one) => one.uid)).toContain(ALPHA)
  })

  it('deleting a task that was not checked leaves every checked list as it was', () => {
    const before = holding()
    const after = written(before, [{ type: 'deleteTask', taskUid: 5 } as unknown as DocumentCommand])
    expect(viewIn(after, 'searchWindow')).toEqual(viewIn(before, 'searchWindow'))
    expect(viewIn(after, 'delayDiagnosisReportWindow')).toEqual(viewIn(before, 'delayDiagnosisReportWindow'))
  })

  it('a descendant task that was checked goes with its parent, and its value with it (TV-2)', () => {
    const schedule = scheduleFixture()
    const tasks = (schedule['tasks'] as Loose[]).map((one) => (one['uid'] === BRAVO ? { ...one, parentTaskUid: ALPHA } : one))
    const text = documentText({ tableWindows: tableViewsText({ searchWindow: CHECK_TWO, delayDiagnosisReportWindow: DEFAULT_VIEW, resourceListWindow: DEFAULT_VIEW }) }, { ...schedule, tasks })
    const after = written(heldOf(openedFrom(text)), [{ type: 'deleteTask', taskUid: ALPHA } as unknown as DocumentCommand])
    expect((after.document.scheduleData.tasks ?? []).map((one) => one.uid)).not.toContain(BRAVO)
    expect(viewIn(after, 'searchWindow').visibility.checkedTaskUids).toEqual([])
  })
})

describe('CD-5 / TV-2 -- deleting a resource takes its checked value out of the resource list, and undo puts it back', () => {
  const holding = (): Held =>
    written(fresh(), [setTableView('resourceListWindow', view({ visibility: checked({ checkedResourceUids: [SATO, TANAKA], isUnassignedChecked: true, isScheduleFilteredByChecks: true }) }))])

  it('the deleted resource leaves the checked list, the other stays, and the (Unassigned) row is as it was', () => {
    const after = written(holding(), [{ type: 'deleteResources', resourceUids: [TANAKA] } as unknown as DocumentCommand])
    expect(viewIn(after, 'resourceListWindow').visibility).toEqual(checked({ checkedResourceUids: [SATO], isUnassignedChecked: true, isScheduleFilteredByChecks: true }))
  })

  it('no task is deleted with the resource', () => {
    const before = holding()
    const after = written(before, [{ type: 'deleteResources', resourceUids: [TANAKA] } as unknown as DocumentCommand])
    expect((after.document.scheduleData.tasks ?? []).map((one) => one.uid)).toEqual((before.document.scheduleData.tasks ?? []).map((one) => one.uid))
  })

  it('the delete is one step and undo restores the resource and its checked value', () => {
    const before = holding()
    const after = written(before, [{ type: 'deleteResources', resourceUids: [TANAKA] } as unknown as DocumentCommand])
    expect(stepsOf(after)).toBe(stepsOf(before) + 1)
    const back = undone(after)
    expect(viewIn(back, 'resourceListWindow').visibility.checkedResourceUids).toEqual([SATO, TANAKA])
    expect((back.document.scheduleData.resources ?? []).map((one) => one.uid)).toContain(TANAKA)
  })
})
