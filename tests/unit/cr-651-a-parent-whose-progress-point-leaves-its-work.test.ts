// File: cr-651-a-parent-whose-progress-point-leaves-its-work.test: CR-651: a parent whose progress point leaves the points of its work is told as a doubt (T-311 VS-6).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/json-codec'
import { documentFromMspdi, mspdiFromDocument } from '../../src/adapter/document-codec/mspdi-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import type { EditHistory } from '../../src/entity/document-model/edit-history/edit-history'
import * as scheduleEntry from '../../src/entity/document-model/schedule/schedule'
import type { CalendarDay, DelayDiagnosisReport } from '../../src/entity/document-model/schedule/schedule'
import type { ChangeStep, DocumentCommand } from '../../src/use-case/apply-document-change/apply-document-change'
import { planDocumentChange } from '../../src/use-case/apply-document-change/document-change-plan'
import { editDocumentSettings } from '../../src/use-case/edit-document/edit-document'
import { undoEdit } from '../../src/use-case/undo-edit/undo-edit'
import { bare, specTable, unbroken } from '../contract/spec-table'
import { SETTINGS_DEFAULTS } from '../../src/entity/document-model/document-settings/document-settings'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'
import { taskGroupDocument, taskOf } from './cr-541-stage'

type Loose = Record<string, unknown>

function cellOf(table: string, id: string, heading: string): string {
  const row = specTable(table).rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table ${table} has no row ${id}`)
  const cell = row.by[heading]
  if (cell === undefined) throw new Error(`table ${table} has no column ${heading}`)
  return unbroken(cell)
}

interface SettingRow {
  readonly id: string
  readonly key?: string
  readonly default?: { readonly num?: string }
}

const SETTING_ROWS: readonly SettingRow[] = (
  JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'settings.json'), 'utf8')) as {
    blocks: { rows?: SettingRow[] }[]
  }
).blocks.flatMap((block) => block.rows ?? [])

function settingRow(id: string): SettingRow {
  const row = SETTING_ROWS.find((one) => one.id === id)
  if (row === undefined) throw new Error(`settings.json holds no row ${id}`)
  return row
}

// Spec: S-487, S-674, S-675
// Why: every case here allows whole working days; CR-1003 holds them beside the minutes, which stay 0.
const wholeDefaultOf = (id: string): number => {
  const value = Number(settingRow(id).default?.num ?? Number.NaN)
  if (!Number.isInteger(value)) throw new Error(`settings.json holds no integer default for ${id}`)
  return value
}
const S_674_DEFAULT = wholeDefaultOf('S-674')
const S_675_DEFAULT = wholeDefaultOf('S-675')
const inDays = (workingDays: number): Loose => ({ workingDays, minutes: 0 })
const S_487_KEY = (settingRow('S-487').key ?? '').replace(/`/g, '')

// Spec: CM-111
const cm111Name = (): string => bare(cellOf('T-108', 'CM-111', '確定名')).replace(/`/g, '')

// Spec: FR-073
// Why: CR-651 E-11 raised the version; CR-699 raised it again, so the bundled documents follow the manifest.
const SCHEMA_VERSION = (JSON.parse(readRepoFile(
  join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template-manifest.json'),
  'utf8',
)) as { grsJsonVersion: string }).grsJsonVersion

const TEMPLATE_TEXT = readRepoFile(
  join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'),
  'utf8',
)
const EMPTY_DOCUMENT_TEXT = readRepoFile(
  join(process.cwd(), 'src', 'framework', 'single-html-shell', 'empty-document.json'),
  'utf8',
)

// Why: May 2027 has no exception in the bundled calendar, which works Monday to Friday; 2027-05-03 is a Monday.
const day = (month: number, date: number, hour: number): string =>
  `2027-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}T${String(hour).padStart(2, '0')}:00:00`
const S = (month: number, date: number): string => day(month, date, 8)
const F = (month: number, date: number): string => day(month, date, 17)
const D = (month: number, date: number): string => day(month, date, 0).slice(0, 10)

// Why: 2027-05-21 is a Friday.
const STATUS = F(5, 21)
const STATUS_DAY = D(5, 21)

interface Row {
  readonly id: string
  readonly parentId: string | null
  readonly tasks: readonly Loose[]
}

const rowUuidOf = (id: string): string => `65100000-0000-4000-8000-${id.replace(/[^0-9]/g, '').padStart(12, '0')}`

const toleranceOf = (document: Document): unknown =>
  document.documentSettings?.delayDiagnosisSettings?.parentChildTaskProgressGapTolerance

function documentOf(rows: readonly Row[], tolerance: number = S_674_DEFAULT, statusDate: string = STATUS): Document {
  const raw = taskGroupDocument(
    rows.map((row) => ({ id: rowUuidOf(row.id), parentId: row.parentId === null ? null : rowUuidOf(row.parentId) })),
  )
  raw.scheduleData.project.statusDate = statusDate
  raw.scheduleData.highestIssuedUid = 1000
  raw.documentSettings.delayDiagnosisSettings = { parentChildTaskProgressGapTolerance: inDays(tolerance) }
  raw.scheduleData.tasks = rows.flatMap((row) =>
    row.tasks.map((task) => ({ ...task, grs: { ...(task['grs'] as Loose), taskGroupId: rowUuidOf(row.id) } })),
  )
  const decoded = documentFromJson(JSON.stringify(grsJsonFileOf(raw)))
  if (!decoded.ok) throw new Error(`the schedule does not decode: ${JSON.stringify(decoded.faults)}`)
  return decoded.document
}

// Why: one task per task group, so no two bars share a task group; every child task group sits under its parent's task group.
const familyOf = (parent: Loose, children: readonly Loose[]): readonly Row[] => [
  { id: 'r0', parentId: null, tasks: [parent] },
  ...children.map((child, index) => ({ id: `r${index + 1}`, parentId: 'r0', tasks: [child] })),
]

function diagnose(document: Document): DelayDiagnosisReport {
  return scheduleEntry.diagnoseDelay(document, scheduleEntry.workingCalendarOf(document.scheduleData))
}

type Finding = DelayDiagnosisReport['findings'][number]

const vs6Of = (report: DelayDiagnosisReport): readonly Finding[] =>
  report.findings.filter((one) => one.findingReason === 'parentProgressPointOutsideLeafDescendants')
const vs6On = (report: DelayDiagnosisReport, uid: number): readonly Finding[] =>
  vs6Of(report).filter((one) => one.taskUid === uid)
const valuesOf = (finding: Finding | undefined): Loose =>
  ((finding as unknown as { values?: Loose } | undefined)?.values ?? {}) as Loose

// Why: the seam does not fix whether a day value is the day text or a CalendarDay; both read as YYYY-MM-DD.
function dayText(value: unknown): string | null {
  if (value === null || value === undefined) return null
  if (typeof value === 'string') return value.slice(0, 10)
  if (typeof value === 'object' && 'year' in (value as Loose)) return scheduleEntry.textOfDay(value as CalendarDay).slice(0, 10)
  return String(value)
}

function calendarDayOf(text: string): CalendarDay {
  const value = scheduleEntry.dayOf(text)
  if (value === null) throw new Error(`${text} is not a day`)
  return value
}

function withTolerance(document: Document, tolerance: number): Document {
  const settings = document.documentSettings
  return {
    ...document,
    documentSettings: {
      ...settings,
      delayDiagnosisSettings: { ...settings?.delayDiagnosisSettings, parentChildTaskProgressGapTolerance: inDays(tolerance) },
    },
  } as Document
}

const G = 400
const C1 = 401
const C2 = 402

const inProgress = (uid: number, name: string, start: string, finish: string, stop: string, extra: Loose = {}): Loose =>
  taskOf(uid, { name, start, finish, actualStart: start, actualStop: stop, ...extra })

// Why: G's point is the end of 05-05 (Wed). The leaves' points are the ends of 05-11 (Tue) and 05-18 (Tue).
// From 05-05 to 05-11 lie 4 working days (Thu, Fri, Mon, Tue) and 6 calendar days -- the weekend sits in the gap.
const LEFT_PARENT = (tolerance: number): Document =>
  documentOf(
    familyOf(inProgress(G, 'Parent', S(5, 3), F(5, 28), F(5, 5)), [
      inProgress(C1, 'Early leaf', S(5, 3), F(5, 14), F(5, 11), { parentTaskUid: G }),
      inProgress(C2, 'Late leaf', S(5, 17), F(5, 28), F(5, 18), { parentTaskUid: G }),
    ]),
    tolerance,
  )
const LEFT_WORKING_DAYS = 4

// Why: G's point is the end of 05-19 (Wed). The leaves' points are the ends of 05-11 (Tue) and 05-12 (Wed).
// From 05-12 to 05-19 lie 5 working days (Thu, Fri, Mon, Tue, Wed) and 7 calendar days.
const RIGHT_PARENT = (tolerance: number): Document =>
  documentOf(
    familyOf(inProgress(G, 'Parent', S(5, 3), F(5, 28), F(5, 19)), [
      inProgress(C1, 'Leaf one', S(5, 3), F(5, 14), F(5, 11), { parentTaskUid: G }),
      inProgress(C2, 'Leaf two', S(5, 10), F(5, 28), F(5, 12), { parentTaskUid: G }),
    ]),
    tolerance,
  )
const RIGHT_WORKING_DAYS = 5

// Why: CR-710 holds the VS-6 distance in working minutes; one working day of the bundled calendar is S-128 = 480 minutes.
const MINUTES_PER_WORKING_DAY = 480
const outsideDaysOf = (values: Readonly<Record<string, unknown>>): number => Number(values['outsideMinutes']) / MINUTES_PER_WORKING_DAY

describe('CR-651 -- the rows these cases are driven by', () => {
  it.each([
    ['T-311', 'VS-6', '観点', '子を持たない配下の点の最も左より許す量（`S-487`）を超えて左'],
    ['T-311', 'VS-6', '観点', '頂点を打たない配下は基準日の瞬間（終了の側の読み）を点とする'],
    ['T-311', 'VS-6', '観点', '親が頂点を打たないときは判じない'],
    ['T-311', 'VS-6', '観点', '子を持つ配下の点は数えない'],
    // Why: CR-710 counts the distance in working minutes and holds it against S-487 x minutesPerDay.
    ['T-311', 'VS-6', '観点', '外れはプロジェクトカレンダー（`FR-054`）の稼働時間の分で、親の点から外れた側の端の点まで数え'],
    // Spec: PL-3
    ['T-022', 'PL-3', '頂点', '`plannedResume` が基準日より前の間、`GRS` は、`plannedResume` に頂点を打つこと。'],
    ['T-022', 'PL-3', '頂点', '`plannedResume` が基準日以後の間、`GRS` は、頂点を打たないこと。'],
    ['T-022', 'PL-4', '頂点', 'もし `start` < 基準日 の場合、`GRS` は、`start` に頂点を打つこと。'],
    ['T-108', 'CM-111', '正', '`FR-131`'],
  ] as const)('%s %s still says: %s', (table, id, heading, sentence) => {
    expect(cellOf(table, id, heading)).toContain(sentence)
  })

  it('S-487 holds the key delayDiagnosisSettings.parentChildTaskProgressGapTolerance and its two counts default to one working day', () => {
    expect(S_487_KEY).toBe('delayDiagnosisSettings.parentChildTaskProgressGapTolerance')
    expect([S_674_DEFAULT, S_675_DEFAULT]).toEqual([1, 0])
  })

  it('the tolerance set (folded into CM-111 by JDG-3267) -- editDocumentSettings in T-108 sets /delayDiagnosisSettings/parentChildTaskProgressGapTolerance', () => {
    expect(cm111Name()).toBe('editDocumentSettings')
    expect(cellOf('T-108', 'CM-111', '運ぶ値')).toContain('`/delayDiagnosisSettings/parentChildTaskProgressGapTolerance`')
  })
})

describe('CR-651 FR-014 T-022 -- progressPointDayOf answers the day the vertex is struck on', () => {
  const statusDay = (): CalendarDay => calendarDayOf(STATUS_DAY)
  const pointOf = (task: Loose): string | null => {
    const document = documentOf([{ id: 'r0', parentId: null, tasks: [taskOf(G, { name: 'One', ...task })] }])
    const found = (document.scheduleData.tasks ?? []).find((one) => one.uid === G)
    if (found === undefined) throw new Error('the task did not decode')
    const seam = (scheduleEntry as unknown as { progressPointDayOf?: (task: unknown, statusDate: CalendarDay) => unknown })
      .progressPointDayOf
    if (typeof seam !== 'function') throw new Error('SEAM: the Schedule entry (schedule.ts) publishes no progressPointDayOf')
    return dayText(seam(found, statusDay()))
  }
  const plan: Loose = { start: S(5, 3), finish: F(5, 28) }

  it('PL-1 finished -> null', () => {
    expect(pointOf({ ...plan, actualStart: S(5, 3), actualFinish: F(5, 14) })).toBeNull()
  })

  it('PL-2 suspended with no resume day (PS-3, resumeValid false) -> null', () => {
    expect(pointOf({ ...plan, actualStart: S(5, 3), actualStop: F(5, 5), isSuspended: true })).toBeNull()
  })

  it.each([
    ['resume before the status date -> the resume day', S(5, 17), D(5, 17)],
    ['resume on the status date -> null (strictly before)', S(5, 21), null],
    ['resume after the status date -> null', S(5, 24), null],
  ] as const)('PL-3 suspended with a resume day: %s', (_name, resume, expected) => {
    expect(pointOf({ ...plan, actualStart: S(5, 3), actualStop: F(5, 5), plannedResume: resume, isSuspended: true })).toBe(
      expected,
    )
  })

  // Spec: IMPS-1439
  it.each([
    ['start before the status date -> the start day', S(5, 10), D(5, 10)],
    ['start on the status date -> null (strictly before)', S(5, 21), null],
    ['start after the status date -> null', S(5, 24), null],
  ] as const)('PL-4 not started: %s', (_name, start, expected) => {
    expect(pointOf({ start, finish: F(5, 28) })).toBe(expected)
  })

  it.each([
    ['last day Wednesday 05-12 -> Thursday 05-13', F(5, 12), D(5, 13)],
    ['last day Friday 05-14 -> Saturday 05-15 (the next calendar day, RV-1, not the next working day)', F(5, 14), D(5, 15)],
  ] as const)('PL-5 in progress: %s', (_name, stop, expected) => {
    expect(pointOf({ ...plan, actualStart: S(5, 3), actualStop: stop })).toBe(expected)
  })
})

describe('CR-651 FR-131 T-311 VS-6 -- the parent point against the points of its leaves', () => {
  it('VS-6 left by more than S-487: one finding on the parent, kind suspicion, fix stage index 3 (layer 4)', () => {
    const report = diagnose(LEFT_PARENT(S_674_DEFAULT))
    expect(vs6Of(report).map((one) => one.taskUid)).toEqual([G])
    const finding = vs6On(report, G)[0]
    expect(finding?.findingType).toBe('suspicion')
    expect(finding?.fixStageIndex).toBe(3)
  })

  it('VS-6 values: parentPoint, leftmost and rightmost point and uid, working days outside, tolerance', () => {
    const values = valuesOf(vs6On(diagnose(LEFT_PARENT(S_674_DEFAULT)), G)[0])
    expect(dayText(values['parentPointDay'])).toBe(D(5, 5))
    expect(dayText(values['leftmostPointDay'])).toBe(D(5, 11))
    expect(values['leftmostTaskUid']).toBe(C1)
    expect(dayText(values['rightmostPointDay'])).toBe(D(5, 18))
    expect(values['rightmostTaskUid']).toBe(C2)
    expect(outsideDaysOf(values)).toBe(LEFT_WORKING_DAYS)
    expect(values['parentChildTaskProgressGapTolerance']).toEqual(inDays(S_674_DEFAULT))
  })

  it('VS-6 FR-054: the gap is counted in working days of the document calendar (a weekend inside it)', () => {
    // Why: 6 calendar days but 4 working days; a calendar-day count would still find at tolerance 4 and 5.
    expect(vs6On(diagnose(LEFT_PARENT(LEFT_WORKING_DAYS - 1)), G)).toHaveLength(1)
    expect(vs6On(diagnose(LEFT_PARENT(LEFT_WORKING_DAYS)), G)).toHaveLength(0)
    expect(vs6On(diagnose(LEFT_PARENT(LEFT_WORKING_DAYS + 1)), G)).toHaveLength(0)
  })

  it('VS-6 boundary "more than": a gap equal to the tolerance is not told', () => {
    expect(vs6Of(diagnose(LEFT_PARENT(LEFT_WORKING_DAYS)))).toEqual([])
    expect(vs6Of(diagnose(RIGHT_PARENT(RIGHT_WORKING_DAYS)))).toEqual([])
  })

  it('VS-6 right side: the parent point right of the rightmost leaf by more than the tolerance', () => {
    const report = diagnose(RIGHT_PARENT(S_674_DEFAULT))
    expect(vs6Of(report).map((one) => one.taskUid)).toEqual([G])
    const values = valuesOf(vs6On(report, G)[0])
    expect(dayText(values['parentPointDay'])).toBe(D(5, 19))
    expect(dayText(values['rightmostPointDay'])).toBe(D(5, 12))
    expect(values['rightmostTaskUid']).toBe(C2)
    expect(outsideDaysOf(values)).toBe(RIGHT_WORKING_DAYS)
    expect(vs6On(diagnose(RIGHT_PARENT(RIGHT_WORKING_DAYS - 1)), G)).toHaveLength(1)
  })

  it('VS-6 S-487 0: a parent point one working day right of the rightmost leaf is told; inside the range is not', () => {
    // Why: leaves at 05-12 and 05-13; a parent whose last day is 05-13 strikes 05-14 (one working day right).
    const make = (stop: string): Document =>
      documentOf(
        familyOf(inProgress(G, 'Parent', S(5, 3), F(5, 28), stop), [
          inProgress(C1, 'Leaf one', S(5, 3), F(5, 14), F(5, 11), { parentTaskUid: G }),
          inProgress(C2, 'Leaf two', S(5, 10), F(5, 28), F(5, 12), { parentTaskUid: G }),
        ]),
        0,
      )
    expect(vs6On(diagnose(make(F(5, 13))), G)).toHaveLength(1)
    expect(vs6On(diagnose(make(F(5, 12))), G)).toHaveLength(0)
    expect(vs6On(diagnose(make(F(5, 11))), G)).toHaveLength(0)
  })

  it('VS-6 a parent point inside the range of its leaves is not told', () => {
    // Why: G strikes 05-14, between the leaves at 05-12 and 05-19.
    const document = documentOf(
      familyOf(inProgress(G, 'Parent', S(5, 3), F(5, 28), F(5, 13)), [
        inProgress(C1, 'Early leaf', S(5, 3), F(5, 14), F(5, 11), { parentTaskUid: G }),
        inProgress(C2, 'Late leaf', S(5, 17), F(5, 28), F(5, 18), { parentTaskUid: G }),
      ]),
    )
    expect(vs6Of(diagnose(document))).toEqual([])
  })

  // Spec: IMPS-571
  it('VS-6 S-487 is read from Project.parentChildTaskProgressGapTolerance: raising it takes the finding away', () => {
    const document = LEFT_PARENT(S_674_DEFAULT)
    expect(vs6On(diagnose(document), G)).toHaveLength(1)
    expect(vs6On(diagnose(withTolerance(document, 1000)), G)).toHaveLength(0)
    expect(valuesOf(vs6On(diagnose(withTolerance(document, 2)), G)[0])['parentChildTaskProgressGapTolerance']).toEqual(inDays(2))
  })
})

describe('CR-651 T-311 VS-6 -- which descendants give a point', () => {
  it('VS-6 a leaf with no vertex (finished, or not yet due) counts at the status date', () => {
    // Why: G strikes 05-14 (Fri). C1 is finished and C2 starts after the status date, so both stand at 05-21 17:00;
    // from 05-13 17:00 to there lie 6 working days. Skipping vertex-less leaves would leave nothing to compare.
    const document = documentOf(
      familyOf(inProgress(G, 'Parent', S(5, 3), F(5, 28), F(5, 13)), [
        taskOf(C1, { name: 'Done', parentTaskUid: G, start: S(5, 3), finish: F(5, 7), actualStart: S(5, 3), actualFinish: F(5, 7) }),
        taskOf(C2, { name: 'Not yet', parentTaskUid: G, start: S(5, 24), finish: F(5, 28) }),
      ]),
    )
    const found = vs6On(diagnose(document), G)
    expect(found).toHaveLength(1)
    const values = valuesOf(found[0])
    expect(dayText(values['leftmostPointDay'])).toBe(STATUS_DAY)
    expect(dayText(values['rightmostPointDay'])).toBe(STATUS_DAY)
    expect(outsideDaysOf(values)).toBe(6)
  })

  it('VS-6 a finished leaf at the status date keeps a parent at the status date inside the range', () => {
    // Why: G strikes 05-21; C2 strikes 05-11 and the finished C1 stands at 05-21, so G is inside [05-11, 05-21].
    // Without the status-date point G would read 8 working days right of C2.
    const document = documentOf(
      familyOf(inProgress(G, 'Parent', S(5, 3), F(5, 28), F(5, 20)), [
        taskOf(C1, { name: 'Done', parentTaskUid: G, start: S(5, 3), finish: F(5, 7), actualStart: S(5, 3), actualFinish: F(5, 7) }),
        inProgress(C2, 'Slow', S(5, 10), F(5, 28), F(5, 10), { parentTaskUid: G }),
      ]),
    )
    expect(vs6On(diagnose(document), G)).toHaveLength(0)
  })

  it('VS-6 leaf-only: an intermediate parent off its own leaves does not mask its ancestor; both are told', () => {
    // Why: the points of A and B are both the end of 05-04 (Tue). B's leaves reached 05-11 and 05-12, A's own leaf A1 05-17.
    // Counting B as a point of A would put 05-04 inside A's range and hide A.
    const A = 410
    const B = 411
    const A1 = 412
    const B1 = 413
    const B2 = 414
    const document = documentOf([
      { id: 'r0', parentId: null, tasks: [inProgress(A, 'Top', S(5, 3), F(5, 28), F(5, 4))] },
      { id: 'r1', parentId: 'r0', tasks: [inProgress(B, 'Middle', S(5, 3), F(5, 14), F(5, 4), { parentTaskUid: A })] },
      { id: 'r2', parentId: 'r0', tasks: [inProgress(A1, 'Own leaf', S(5, 17), F(5, 28), F(5, 17), { parentTaskUid: A })] },
      { id: 'r3', parentId: 'r1', tasks: [inProgress(B1, 'Leaf one', S(5, 3), F(5, 14), F(5, 11), { parentTaskUid: B })] },
      { id: 'r4', parentId: 'r1', tasks: [inProgress(B2, 'Leaf two', S(5, 3), F(5, 14), F(5, 12), { parentTaskUid: B })] },
    ])
    const report = diagnose(document)
    expect(vs6Of(report).map((one) => one.taskUid).sort()).toEqual([A, B])
    const ofA = valuesOf(vs6On(report, A)[0])
    expect(dayText(ofA['leftmostPointDay'])).toBe(D(5, 11))
    expect(ofA['leftmostTaskUid']).toBe(B1)
    expect(dayText(ofA['rightmostPointDay'])).toBe(D(5, 17))
    expect(ofA['rightmostTaskUid']).toBe(A1)
    expect(outsideDaysOf(ofA)).toBe(5)
    const ofB = valuesOf(vs6On(report, B)[0])
    expect(dayText(ofB['rightmostPointDay'])).toBe(D(5, 12))
    expect(ofB['rightmostTaskUid']).toBe(B2)
  })
})

describe('CR-651 T-311 VS-6 -- parents that are not judged', () => {
  // Why: tolerance 0 and leaves at 05-12 / 05-13, so any point the parent were given away from those two days would be told.
  const leaves = (): readonly Loose[] => [
    inProgress(C1, 'Leaf one', S(5, 3), F(5, 14), F(5, 11), { parentTaskUid: G }),
    inProgress(C2, 'Leaf two', S(5, 10), F(5, 28), F(5, 12), { parentTaskUid: G }),
  ]
  const plan: Loose = { name: 'Parent', start: S(5, 3), finish: F(5, 28) }

  it.each([
    ['PL-1 finished', { actualStart: S(5, 3), actualFinish: F(5, 14) }],
    ['PL-2 suspended, resume unknown', { actualStart: S(5, 3), actualStop: F(5, 4), isSuspended: true }],
    ['PL-3 suspended, resume after the status date', { actualStart: S(5, 3), actualStop: F(5, 4), plannedResume: S(5, 24), isSuspended: true }],
    ['PL-4 not started, start after the status date', { start: S(5, 24) }],
  ] as const)('VS-6 a parent with no vertex is not judged: %s', (_name, state) => {
    const document = documentOf(familyOf(taskOf(G, { ...plan, ...state }), leaves()), 0)
    expect(vs6On(diagnose(document), G)).toHaveLength(0)
  })

  it('VS-6 FR-135: a milestone with children is not judged', () => {
    // Why: M is not started with a start before the status date (PL-4 strikes 05-03), its child strikes 05-13;
    // judged as a parent it would be 8 working days left.
    const M = 420
    const document = documentOf([
      { id: 'r0', parentId: null, tasks: [taskOf(M, { name: 'Gate', milestone: true, start: S(5, 3), finish: S(5, 3) })] },
      { id: 'r1', parentId: 'r0', tasks: [inProgress(C1, 'Child', S(5, 3), F(5, 14), F(5, 12), { parentTaskUid: M })] },
    ])
    const report = diagnose(document)
    expect(vs6On(report, M)).toHaveLength(0)
    expect(vs6Of(report)).toEqual([])
  })
})

// Why: CR-716 retired the cases "VS-6 paints no marker" -- T-315 DG-1 now names the VS-6 parent.
describe('CR-651 FR-131 VS-6 is a doubt', () => {
  it('VS-6 every VS-6 finding is a suspicion, never a contradiction', () => {
    for (const finding of vs6Of(diagnose(RIGHT_PARENT(S_674_DEFAULT)))) expect(finding.findingType).toBe('suspicion')
  })
})

const SAMPLE_DIR = join(process.cwd(), 'sample-schedule')
// Why: the large sample before CR-790, frozen for the CR-651 / CR-716 sweeps; the shipped sample now shows one VS-6 (CR-790).
const LARGE_FILE = 'cr-651-large-sample-before-cr-790.ja.xml'
const FIXTURE_DIR = join(process.cwd(), 'tests', 'fixtures')

function currentDocument(tolerance?: number): Document {
  const read = documentFromJson(TEMPLATE_TEXT)
  if (!read.ok) throw new Error('the bundled template is not a GRS JSON document')
  return tolerance === undefined ? read.document : withTolerance(read.document, tolerance)
}

function sampleDocument(file: string, current: Document = currentDocument()): Document {
  const read = documentFromMspdi(readRepoFile(join(file === LARGE_FILE ? FIXTURE_DIR : SAMPLE_DIR, file), 'utf8'), current)
  if (!read.ok) throw new Error(`${file} was refused: ${JSON.stringify(read.faults)}`)
  return read.document
}

const SAMPLES = new Map<string, Document>()
const sample = (file: string): Document => {
  const known = SAMPLES.get(file)
  if (known !== undefined) return known
  const opened = sampleDocument(file)
  SAMPLES.set(file, opened)
  return opened
}

const LANGUAGES = ['ja', 'en'] as const
// Why: CR-651 section 0.3 prints 9 at tolerance 1 but lists 10 parents; 181 counts only under the
// leaf-only rule T-311 VS-6 states, so the listed 10 are asserted.
const LARGE_AT_DEFAULT = [125, 129, 133, 137, 141, 145, 181, 182, 200, 208]
const LARGE_AT_WEEKLY = [181, 182, 200, 208]
const COUNTS = [
  ['sample-small-website-renewal', 1, 1],
  // Why: CR-1003 counts to the time of day: uid 110 reached 09-07 13:29 and its children stand at the status date, 09-09 17:00.
  ['sample-medium-sfa-webapp', 1, 0],
] as const
const WEEKLY_TOLERANCE = 7

const describeFound = (found: readonly Finding[]): string =>
  found
    .map((one) => {
      const values = valuesOf(one)
      return `${one.taskUid}:${dayText(values['parentPointDay'])}/${dayText(values['leftmostPointDay'])}..${dayText(values['rightmostPointDay'])}:${String(outsideDaysOf(values))}`
    })
    .join(' ')

describe('CR-651 VS-6 -- the MSPDI samples (CR-651 section 0.3)', () => {
  it('VS-6 the large sample before CR-790: one VS-6 on uid 208, parentPoint 2026-09-01, leftmostPoint 2026-11-25', () => {
    const found = vs6On(diagnose(sample(LARGE_FILE)), 208)
    expect(found).toHaveLength(1)
    const values = valuesOf(found[0])
    expect(dayText(values['parentPointDay'])).toBe('2026-09-01')
    expect(dayText(values['leftmostPointDay'])).toBe('2026-11-25')
    expect(outsideDaysOf(values)).toBeCloseTo(55.28, 2)
    expect(found[0]?.findingType).toBe('suspicion')
  })

  it('VS-6 sample-small-website-renewal.ja.xml: the one VS-6 is on uid 38', () => {
    expect(vs6Of(diagnose(sample('sample-small-website-renewal.ja.xml'))).map((one) => one.taskUid)).toEqual([38])
  })

  // Why: the en twin of the large sample gave identical counts (CR-618 decision 5) and CR-790 froze ja only,
  // so the large sample runs once, on the fixture.
  const cases = [
    ...COUNTS.flatMap(([name, atDefault, atWeekly]) =>
      LANGUAGES.map((language) => [`${name}.${language}.xml`, atDefault, atWeekly] as const),
    ),
    [LARGE_FILE, LARGE_AT_DEFAULT.length, LARGE_AT_WEEKLY.length] as const,
  ]

  it.each(cases)('VS-6 S-487 %s: %i at the default tolerance, %i at 7', (file, atDefault, atWeekly) => {
    const document = sample(file)
    expect(toleranceOf(document)).toEqual(inDays(S_674_DEFAULT))
    const atDefaultFound = vs6Of(diagnose(document))
    expect(atDefaultFound, describeFound(atDefaultFound)).toHaveLength(atDefault)
    const atWeeklyFound = vs6Of(diagnose(withTolerance(document, WEEKLY_TOLERANCE)))
    expect(atWeeklyFound, describeFound(atWeeklyFound)).toHaveLength(atWeekly)
  })

  it('VS-6 sample-large-erp-program at the default tolerance names exactly the parents CR-651 section 0.3 lists', () => {
    const report = diagnose(sample(LARGE_FILE))
    expect(vs6Of(report).map((one) => one.taskUid).sort((a, b) => a - b)).toEqual(LARGE_AT_DEFAULT)
  })

  // Why: CR-710 places a Stop the file lacks by ActualDuration's working minutes, not rounded days (FR-011).
  it('VS-6 sample-large-erp-program at 7 keeps exactly 208, 200, 182 and 181, at their working days to the minute', () => {
    const report = diagnose(withTolerance(sample(LARGE_FILE), WEEKLY_TOLERANCE))
    expect(vs6Of(report).map((one) => one.taskUid).sort((a, b) => a - b)).toEqual(LARGE_AT_WEEKLY)
    const days = new Map(vs6Of(report).map((one) => [one.taskUid, outsideDaysOf(valuesOf(one))]))
    expect([days.get(208), days.get(200), days.get(182), days.get(181)].map((one) => one?.toFixed(2))).toEqual(['55.28', '60.94', '38.77', '56.41'])
  })

  // Why: CR-716 retired "the marker states do not move with the tolerance" -- T-315 DG-1 names the VS-6 parent.
})

describe('CR-651 S-487 FR-073 -- the bundled documents carry the new column and the new version', () => {
  it.each([
    ['startup-template.json', TEMPLATE_TEXT],
    ['empty-document.json', EMPTY_DOCUMENT_TEXT],
  ] as const)('S-487 FR-073 %s: schemaVersion is the manifest version and project.parentTaskProgressToleranceDays = S-487', (_file, text) => {
    const raw = JSON.parse(text) as { grsJsonVersion: string; scheduleData: { delayDiagnosisSettings: Loose } }
    expect(raw.grsJsonVersion).toBe(SCHEMA_VERSION)
    expect(raw.scheduleData.delayDiagnosisSettings).toEqual({ parentChildTaskProgressGapTolerance: { workingDays: S_674_DEFAULT, minutes: S_675_DEFAULT } })
  })

  it('S-487 the GRS JSON round trip keeps the value', () => {
    const document = withTolerance(currentDocument(), 6)
    const read = documentFromJson(jsonFromDocument(document))
    expect(read.ok).toBe(true)
    if (read.ok) expect(toleranceOf(read.document)).toEqual(inDays(6))
  })

  it('S-487 a GRS JSON without parentChildTaskProgressGapTolerance opens and reads the S-487 default', () => {
    const raw = JSON.parse(TEMPLATE_TEXT) as { scheduleData: { delayDiagnosisSettings: Loose } }
    delete raw.scheduleData.delayDiagnosisSettings['parentChildTaskProgressGapTolerance']
    const read = documentFromJson(JSON.stringify(raw))
    expect(read.ok).toBe(true)
    if (read.ok) expect(toleranceOf(read.document)).toBeUndefined()
    expect(SETTINGS_DEFAULTS[`${S_487_KEY}.workingDays`]).toBe(S_674_DEFAULT)
    expect(SETTINGS_DEFAULTS[`${S_487_KEY}.minutes`]).toBe(S_675_DEFAULT)
  })

  // Spec: IMPS-1316, IMPS-2439
  // Why: CR-1003 moved the value from documentSettings, which GRS repairs, to scheduleData, where GRS refuses the file.
  it.each([-1, 1.5, null])('S-674 a GRS JSON whose workingDays is %s is refused at that key (RS-25)', (value) => {
    const raw = JSON.parse(TEMPLATE_TEXT) as { scheduleData: { delayDiagnosisSettings: Loose } }
    const held = raw.scheduleData.delayDiagnosisSettings
    held['parentChildTaskProgressGapTolerance'] = { workingDays: value, minutes: 0 }
    const read = documentFromJson(JSON.stringify(raw))
    expect(read).toMatchObject({ ok: false, reason: 'RS-25' })
    const places = read.ok ? [] : read.faults.map((fault) => fault.at)
    expect(places).toContain('/scheduleData/delayDiagnosisSettings/parentChildTaskProgressGapTolerance/workingDays')
  })

  it('S-487 an MSPDI open keeps the current document value (as themeHue does)', () => {
    const opened = sampleDocument(LARGE_FILE, currentDocument(WEEKLY_TOLERANCE))
    expect(toleranceOf(opened)).toEqual(inDays(WEEKLY_TOLERANCE))
    expect(vs6Of(diagnose(opened))).toHaveLength(4)
  })

  it('S-487 the MSPDI export does not write the value', () => {
    const text = mspdiFromDocument(withTolerance(currentDocument(), 6), '2026-10-04T09:00:00').text
    expect(text).not.toContain(S_487_KEY)
    expect(text.toLowerCase()).not.toContain('tolerance')
  })
})

const CALM = { isGestureInFlight: false, isEditingInPlace: false, isQuestionAsked: false, isDeliveringNotices: false }
const HISTORY_LIMITS = { maxSteps: 50, maxTotalSizeBytes: 64 * 1024 * 1024 }
const EMPTY_HISTORY: EditHistory<ChangeStep> = { done: [], undone: [] }
const LIMITS = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }

const cm87 = (workingDays: number): DocumentCommand =>
  ({ type: 'editDocumentSettings', set: { delayDiagnosisSettings: { parentChildTaskProgressGapTolerance: inDays(workingDays) } } }) as unknown as DocumentCommand

describe('CR-651 CM-111 FR-131 -- setParentTaskProgressToleranceDays', () => {
  it.each([0, 3, 1000])('CM-111 accepts the integer %i and writes it to Project.parentTaskProgressToleranceDays', (value) => {
    const result = editDocumentSettings(currentDocument(), cm87(value) as never, LIMITS)
    expect(result.ok).toBe(true)
    if (result.ok) expect(toleranceOf(result.document)).toEqual(inDays(value))
  })

  // Spec: IMPS-577
  it.each([-1, 1.5, Number.NaN])('CM-111 refuses %s (FR-131: never clamped into range)', (value) => {
    const document = currentDocument()
    const result = editDocumentSettings(document, cm87(value) as never, LIMITS)
    expect(result.ok).toBe(false)
    expect(toleranceOf(document)).toEqual(inDays(S_674_DEFAULT))
  })

  // Spec: IMPS-575
  it('CM-111 UN-13: one undo step, and undo restores the old value', () => {
    const document = currentDocument()
    const plan = planDocumentChange({
      defaultTaskGroupName: 'fixture default task group name',
      newTaskGroupId: '00000000-0000-4000-8000-0000000000f1',
      document,
      expectedStamp: document.documentStamp,
      commands: [cm87(5)],
      moment: CALM,
      history: EMPTY_HISTORY,
      historyLimits: HISTORY_LIMITS,
      settingsLimits: LIMITS,
      editedBy: 'user',
      updatedAt: '2026-10-04T01:00:00Z',
    })
    expect(plan.ok).toBe(true)
    if (!plan.ok) return
    expect(toleranceOf(plan.document)).toEqual(inDays(5))
    expect(plan.history.done).toHaveLength(1)
    const undone = undoEdit({ document: plan.document, history: plan.history })
    expect(undone.undone).toBe(true)
    expect(toleranceOf(undone.next.document)).toEqual(inDays(S_674_DEFAULT))
  })

  it('CM-111 a refused value throws the whole bundle away (no step is recorded)', () => {
    const document = currentDocument()
    const plan = planDocumentChange({
      defaultTaskGroupName: 'fixture default task group name',
      newTaskGroupId: '00000000-0000-4000-8000-0000000000f1',
      document,
      expectedStamp: document.documentStamp,
      commands: [cm87(-1)],
      moment: CALM,
      history: EMPTY_HISTORY,
      historyLimits: HISTORY_LIMITS,
      settingsLimits: LIMITS,
      editedBy: 'user',
      updatedAt: '2026-10-04T01:00:00Z',
    })
    expect(plan.ok).toBe(false)
  })
})
