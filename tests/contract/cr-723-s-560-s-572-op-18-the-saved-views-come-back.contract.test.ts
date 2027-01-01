// File: cr-723-s-560-s-572-op-18-the-saved-views-come-back.contract.test: CR-723 spec-only contract: the three tables' views survive save and open (T-372, OP-18), fall back to the default, drop what points nowhere, and stay out of MSPDI.

import { describe, expect, it } from 'vitest'

import { documentFromJson, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import { documentAsOpened } from '../../src/framework/single-html-shell/document-open-flow'
import { validateDocument } from '../fixtures/grs-document'
import { closeImportReport, replaceWith, shellStage } from './cr-610-file-flow-stage'
import { bodyRowsOf, pressEntry, windowOf } from './cr-731-shell'
import {
  NONE_CHECKED,
  ALPHA,
  BRAVO,
  BUILT_VERSION,
  CHARLIE,
  DEFAULT_VIEW,
  IDLE,
  RESOURCE_VIEW,
  SATO,
  SEARCH_VIEW,
  TABLES,
  TANAKA,
  VIEWS_SAVED,
  checked,
  documentText,
  openedFrom,
  savedObjectOf,
  savedTextOf,
  tableViewOf,
  tableViewsIn,
  tableViewsText,
  view,
  viewsOf,
  type Loose,
} from './cr-723-stage'

const A_MOMENT = '2026-10-11T09:00:00'
const NOT_STORED_KEYS = ['word', 'at', 'size', 'textSizeStep', 'columnWidths', 'open', 'selection', 'isMinimized', 'isMaximized', 'filters', 'visibility', 'hiddenKeys']

/** @purity pure */
function keysAnywhere(value: unknown, found: string[] = []): string[] {
  if (Array.isArray(value)) {
    for (const one of value) keysAnywhere(one, found)
    return found
  }
  if (value === null || typeof value !== 'object') return found
  for (const [key, inner] of Object.entries(value)) {
    found.push(key)
    keysAnywhere(inner, found)
  }
  return found
}

describe('T-372 / FR-024 -- every one of the 13 keys is written, at its default when nothing was set', () => {

  it('tableViewOf reads the default view of each table from a default document', () => {
    const document = openedFrom(documentText())
    for (const table of TABLES) expect(tableViewOf(document.documentSettings, table), table).toEqual(DEFAULT_VIEW)
  })

  it('a document without the tableWindows key opens at the default (OP-6 fills it), not refused', () => {
    const text = JSON.parse(documentText()) as Loose
    delete (text['documentSettings'] as Loose)['tableWindows']
    const opened = documentFromJson(JSON.stringify(text), BUILT_VERSION)
    expect(opened.ok).toBe(true)
    if (!opened.ok) return
    for (const table of TABLES) expect(tableViewOf(opened.document.documentSettings, table), table).toEqual(DEFAULT_VIEW)
  })
})

describe('OP-18 / T-372 -- what is saved comes back as it was', () => {
  const saved = (): Loose => savedObjectOf(openedFrom(documentText({ tableWindows: tableViewsText(VIEWS_SAVED) })))

  // Spec: IMPS-1863
  it('the saved file holds the checked rows, the eyes, the column filters (with fromDate and toDate) and the sorts as given', () => {
    const views = tableViewsIn(saved())
    expect(views['searchWindow']).toEqual({
      isScheduleFilteredByChecks: true,
      checkedTaskUids: [ALPHA, BRAVO],
      columnFilters: SEARCH_VIEW.columnFilters,
      columnSort: SEARCH_VIEW.columnSort,
    })
    expect(views['resourceListWindow']).toEqual({
      isScheduleFilteredByChecks: true,
      checkedResourceUids: [TANAKA],
      isUnassignedChecked: true,
      columnFilters: RESOURCE_VIEW.columnFilters,
      columnSort: RESOURCE_VIEW.columnSort,
    })
    expect(views['delayDiagnosisReportWindow']?.['isScheduleFilteredByChecks']).toBe(false)
  })

  it('a second open of the saved text gives tableViewOf the same three views', () => {
    const again = openedFrom(JSON.stringify(saved()))
    expect(viewsOf(again)).toEqual(VIEWS_SAVED)
  })

  it('open, save, open, save is a fixed point for the views', () => {
    const first = savedTextOf(openedFrom(documentText({ tableWindows: tableViewsText(VIEWS_SAVED) })))
    const second = savedTextOf(openedFrom(first))
    expect(tableViewsIn(JSON.parse(second) as Loose)).toEqual(tableViewsIn(JSON.parse(first) as Loose))
  })

  it('the date fields of a column filter are firstDay and lastDay; a filter holds no from or to', () => {
    const filters = (tableViewsIn(saved())['searchWindow']?.['columnFilters'] ?? []) as Loose[]
    expect(filters.length).toBeGreaterThan(0)
    for (const one of filters) {
      const fields = one['type'] === 'dateRange' ? ['column', 'firstDay', 'lastDay', 'type'] : ['column', 'hiddenValues', 'isBlankHidden', 'type']
      expect(Object.keys(one).sort()).toEqual(fields)
    }
  })

  it('an empty-string value (the blank item of a value list) and a Japanese value are kept verbatim', () => {
    const odd = view({ columnFilters: [{ type: 'values', column: 'resourceNames', hiddenValues: ['佐藤'], isBlankHidden: true }] })
    const document = openedFrom(documentText({ tableWindows: tableViewsText({ ...VIEWS_SAVED, searchWindow: odd }) }))
    expect(tableViewOf(openedFrom(savedTextOf(document)).documentSettings, 'searchWindow').columnFilters).toEqual(odd.columnFilters)
  })
})

describe('OP-18 -- a uid that points at nothing and a column that is in no table are dropped, never refused', () => {
  const GONE_TASK = 987654
  const GONE_RESOURCE = 876543
  const NOWHERE = 'assignedTaskNames' as const
  // Why: the Visibility column (SQ-10) of a T-372 window takes no column filter and no sort, so a held one is dropped on read.
  const VISIBILITY_COLUMN = 'diagnosisReason' as const

  const strangeUids = (): ReturnType<typeof documentFromJson> =>
    documentFromJson(
      documentText({
        tableWindows: tableViewsText({
          ...VIEWS_SAVED,
          searchWindow: view({
            visibility: checked({ checkedTaskUids: [ALPHA, GONE_TASK], isScheduleFilteredByChecks: true }),
            columnFilters: [{ type: 'values', column: 'progressStatus', hiddenValues: ['finished'], isBlankHidden: false }],
          }),
          resourceListWindow: view({ visibility: checked({ checkedResourceUids: [SATO, GONE_RESOURCE] }) }),
        }),
      }),
      BUILT_VERSION,
    )

  const strange = (): ReturnType<typeof documentFromJson> =>
    documentFromJson(
      documentText({
        tableWindows: tableViewsText({
          ...VIEWS_SAVED,
          searchWindow: view({
            visibility: checked({ checkedTaskUids: [ALPHA, GONE_TASK], isScheduleFilteredByChecks: true }),
            columnFilters: [
              { type: 'values', column: 'progressStatus', hiddenValues: ['finished'], isBlankHidden: false },
              { type: 'values', column: VISIBILITY_COLUMN, hiddenValues: ['Hide'], isBlankHidden: false },
              { type: 'values', column: NOWHERE, hiddenValues: ['x'], isBlankHidden: false },
            ],
            columnSort: { column: NOWHERE, direction: 'ascending' },
          }),
          resourceListWindow: view({ visibility: checked({ checkedResourceUids: [SATO, GONE_RESOURCE] }) }),
        }),
      }),
      BUILT_VERSION,
    )

  it('the document opens', () => {
    expect(strange().ok).toBe(true)
  })

  const savedViews = (): Record<string, Loose> => {
    const opened = strangeUids()
    if (!opened.ok) throw new Error('refused')
    return tableViewsIn(savedObjectOf(opened.document))
  }

  // Why: a uid is dropped as the file is read, a column row ID as the replaced document opens (OP-18),
  // since only the side that draws the tables knows their columns (JF-1).
  const openedAsReplaced = (): ReturnType<typeof documentAsOpened> => {
    const opened = strange()
    if (!opened.ok) throw new Error('refused')
    return documentAsOpened(opened.document)
  }

  it('the checked task that is not in the document is dropped and the one that is stays', () => {
    expect(savedViews()['searchWindow']?.['checkedTaskUids']).toEqual([ALPHA])
  })

  it('the checked resource that is not in the document is dropped and the one that is stays', () => {
    expect(savedViews()['resourceListWindow']?.['checkedResourceUids']).toEqual([SATO])
  })

  it('a column filter or sort on a column of another table, or on the Visibility column, drops the tableWindows key; the rest opens', () => {
    const document = openedAsReplaced()
    expect(tableViewsIn(savedObjectOf(document)), 'OP-6: the tableWindows key is dropped').toEqual({})
    expect((document.scheduleData.tasks ?? []).map((one) => one.name)).toEqual(['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo'])
    expect((document.scheduleData.resources ?? []).map((one) => one.uid)).toEqual([SATO, TANAKA, IDLE])
  })

  it('a sort on the Visibility column (SQ-10) reads as no sort (T-372)', () => {
    const opened = documentFromJson(
      documentText({ tableWindows: tableViewsText({ ...VIEWS_SAVED, searchWindow: view({ columnSort: { column: VISIBILITY_COLUMN, direction: 'ascending' } }) }) }),
      BUILT_VERSION,
    )
    if (!opened.ok) throw new Error('refused')
    const search = tableViewsIn(savedObjectOf(documentAsOpened(opened.document)))['searchWindow'] ?? {}
    expect(search['columnSort']).toBeUndefined()
  })

  it('tableViewOf reads every table of the dropped tableWindows key at its default view (OP-6)', () => {
    const settings = openedAsReplaced().documentSettings
    for (const table of TABLES) expect(tableViewOf(settings, table), table).toEqual(DEFAULT_VIEW)
  })

  it('the dropped values do not come back in the saved file', () => {
    const text = savedTextOf(openedAsReplaced())
    expect(text).not.toContain(String(GONE_TASK))
    expect(text).not.toContain(String(GONE_RESOURCE))
    expect(text).not.toContain(NOWHERE)
  })
})

describe('FR-151 -- what is not a view is not saved', () => {
  // Spec: IMPS-1861
  it('no word, place, size, text-size step, column width, open filter or selection is anywhere in a saved file', () => {
    const found = keysAnywhere(savedObjectOf(openedFrom(documentText({ tableWindows: tableViewsText(VIEWS_SAVED) }))))
    for (const key of NOT_STORED_KEYS) expect(found, key).not.toContain(key)
  })

  // Why: CR-792 (JDG-2723) gave the command value the stored key's own name isScheduleFilteredByChecks, so it is not listed.
  it('the old shapes (hiddenKeys, visibility, and the retired hidden lists of CR-798) are not the file\'s keys', () => {
    const found = keysAnywhere(tableViewsIn(savedObjectOf(openedFrom(documentText({ tableWindows: tableViewsText(VIEWS_SAVED) })))))
    for (const key of ['hiddenKeys', 'visibility', 'from', 'to', 'hiddenTaskUids', 'hiddenResourceUids', 'isUnassignedHidden']) expect(found, key).not.toContain(key)
  })
})

describe('FR-024 / T-372 -- the saved file conforms to the published schema, with $defs ColumnFilter and ColumnSort', () => {
  it('a file holding all three views, with filters and sorts, validates', () => {
    const checked = validateDocument(savedObjectOf(openedFrom(documentText({ tableWindows: tableViewsText(VIEWS_SAVED) }))))
    expect(checked.errors).toEqual([])
  })

  it('the schema names $defs ColumnFilter and ColumnSort and the tableWindows key', async () => {
    const { readFileSync } = await import('node:fs')
    const { join } = await import('node:path')
    const schema = JSON.parse(readFileSync(join(process.cwd(), 'docs', 'spec', '_source', 'grs-document.schema.json'), 'utf8')) as {
      $defs: Record<string, { required?: string[]; properties?: Record<string, unknown> }>
      properties: { documentSettings: { properties: Record<string, unknown> } }
    }
    expect(Object.keys(schema.$defs)).toEqual(expect.arrayContaining(['ColumnFilter', 'ColumnSort']))
    expect([...(schema.$defs['ColumnFilter']?.required ?? [])].sort()).toEqual(['column', 'type'])
    expect(Object.keys(schema.$defs['ColumnSort']?.properties ?? {}).sort()).toEqual(['column', 'direction'])
    expect(Object.keys(schema.properties.documentSettings.properties)).toContain('tableWindows')
  })

  it('a filter that still uses the screen-value date names (from, to) is not a ColumnFilter', () => {
    const bad = savedObjectOf(openedFrom(documentText({ tableWindows: tableViewsText(VIEWS_SAVED) })))
    const search = tableViewsIn(bad)['searchWindow'] as Loose
    search['columnFilters'] = [{ type: 'dateRange', column: 'start', from: '2026-04-02', to: '2026-04-06' }]
    expect(validateDocument(bad).valid).toBe(false)
  })

  it('a sort with a direction other than ascending or descending is refused by the schema', () => {
    const bad = savedObjectOf(openedFrom(documentText({ tableWindows: tableViewsText(VIEWS_SAVED) })))
    const search = tableViewsIn(bad)['searchWindow'] as Loose
    search['columnSort'] = { column: 'progressStatus', direction: 'up' }
    expect(validateDocument(bad).valid).toBe(false)
  })
})

describe('TV-9 -- MSPDI does not carry the views; a document without views is the default', () => {
  it('writing MSPDI from a document with the eyes on gives every task and the same text as the default document', () => {
    const withViews = mspdiFromDocument(openedFrom(documentText({ tableWindows: tableViewsText(VIEWS_SAVED) })), A_MOMENT).text
    const plain = mspdiFromDocument(openedFrom(documentText()), A_MOMENT).text
    expect(withViews).toBe(plain)
    expect(withViews).not.toMatch(/tableWindows|isScheduleFilteredByChecks|checkedTaskUids|columnFilters/)
    for (const name of ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo']) expect(withViews, name).toContain(name)
  })

  it('a document that carries no view reads every table at the none-checked default (TV-9)', () => {
    const document = openedFrom(documentText())
    for (const table of TABLES) expect(tableViewOf(document.documentSettings, table).visibility).toEqual(NONE_CHECKED)
  })
})

// Spec: IMPS-636, DT-1, DT-11
describe('CR-980 report filter and sort names in GRS JSON', () => {
  it.each([
    ['diagnosisStatus', 'finishedDelayContribution'],
    ['progressStatus', 'suspendedWithoutResumeDate'],
  ] as const)('SCN-772 SCN-788 SCN-789 preserve %s through two opens', (column, value) => {
    const delayDiagnosisReportWindow = {
      isScheduleFilteredByChecks: false,
      columnFilters: [{ type: 'values', column, hiddenValues: [value], isBlankHidden: false }],
      columnSort: { column, direction: 'descending' },
    }
    const source = documentText({ tableWindows: { delayDiagnosisReportWindow } })
    expect(JSON.parse(source).grsJsonVersion).toBe('2.0.0')
    const opened = openedFrom(source)
    const saved = savedObjectOf(opened)
    expect(tableViewsIn(saved)['delayDiagnosisReportWindow']).toEqual(delayDiagnosisReportWindow)
    const reopened = openedFrom(JSON.stringify(saved))
    for (const document of [opened, reopened]) {
      const report = tableViewOf(document.documentSettings, 'delayDiagnosisReportWindow')
      expect(report.columnFilters).toEqual(delayDiagnosisReportWindow.columnFilters)
      expect(report.columnSort).toEqual(delayDiagnosisReportWindow.columnSort)
    }
  })

  const ACTUALS: Readonly<Record<number, Loose>> = {
    [ALPHA]: { actualStart: '2026-01-05T00:00:00', actualFinish: '2026-01-13T00:00:00' },
    [BRAVO]: { actualStart: '2026-01-06T00:00:00', actualStop: '2026-01-07T00:00:00' },
    [CHARLIE]: { actualStart: '2026-01-12T00:00:00', actualStop: '2026-01-13T00:00:00', isSuspended: true },
  }

  // Why: the tasks the person sees in the report after opening the file, from the top.
  /** @purity non-pure */
  async function reportAfterOpening(delayDiagnosisReportWindow: Loose | null): Promise<string[]> {
    const source = JSON.parse(documentText(delayDiagnosisReportWindow === null ? {} : { tableWindows: { delayDiagnosisReportWindow } })) as Loose
    const tasks = (source['scheduleData'] as Loose)['tasks'] as Loose[]
    for (const task of tasks) Object.assign(task, ACTUALS[task['uid'] as number] ?? {})
    const saved = savedTextOf(openedFrom(JSON.stringify(source)))
    const built = await shellStage({ dom: true })
    await replaceWith(built, built.file('plan.json', new TextEncoder().encode(saved)))
    await closeImportReport(built)
    await pressEntry(built, 'IC-107')
    return bodyRowsOf(windowOf(built)!).map((row) => row.children.find((one) => one.getAttribute('data-report-cell') === 'DT-4')?.textContent.trim() ?? '')
  }

  // Why: Delta and Echo are an omission not started, Bravo and Charlie a bottleneck in progress and suspended, Alpha a settled delay finished.
  it.each([
    ['SCN-772', 'diagnosisStatus', 'finishedDelayContribution', ['Bravo', 'Charlie', 'Delta', 'Echo']],
    ['SCN-789', 'progressStatus', 'suspendedWithoutResumeDate', ['Alpha', 'Bravo', 'Delta', 'Echo']],
  ] as const)('%s the reopened report is listed by the saved %s sort, without %s', async (_scene, column, hidden, listed) => {
    expect(await reportAfterOpening(null)).toEqual(['Delta', 'Echo', 'Bravo', 'Charlie', 'Alpha'])
    expect(await reportAfterOpening({
      isScheduleFilteredByChecks: false,
      columnFilters: [{ type: 'values', column, hiddenValues: [hidden], isBlankHidden: false }],
      columnSort: { column, direction: 'descending' },
    })).toEqual(listed)
  })
})
