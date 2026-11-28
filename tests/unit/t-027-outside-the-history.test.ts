// Table T-027: what the undo history does not hold.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { SETTINGS_DEFAULTS } from '../../src/entity/document-model/document-settings/document-settings'
import {
  NOT_STORED_LIMITS,
  emptyHistory,
  stepCount,
  type HistoryLimits,
} from '../../src/entity/document-model/edit-history/edit-history'
import {
  applyDocumentChange,
  replaceDocument,
  type ApplyOutcome,
  type ChangeAudience,
  type ChangeStep,
  type DocumentCommand,
  type DocumentHolder,
  type HeldDocument,
  type ReplaceOutcome,
  type SettingsLimits,
} from '../../src/use-case/apply-document-change/apply-document-change'
import { NOT_STORED_ZOOM_BOUNDS } from '../../src/use-case/edit-document/edit-document'
import { undoEdit } from '../../src/use-case/undo-edit/undo-edit'
import { bare, bareAll, specTable } from '../contract/spec-table'

const DEFAULT_TASK_GROUP_NAME_FIXTURE = 'fixture default task group name'


const rowOf = (table: string, id: string) => {
  const found = specTable(table).rows.find((row) => row.id === id)
  if (found === undefined) throw new Error(`table ${table} has no row ${id}`)
  return found
}

const commandKindOf = (commandRow: string): string => {
  const named = bare(rowOf('T-108', commandRow).by['確定名'] ?? '')
  if (named === '') throw new Error(`table T-108 row ${commandRow} names no command`)
  return named
}

const T_027_OUTSIDE_ROWS = specTable('T-027')
  .rows.filter((row) => bare(row.by['区分'] ?? '') === '対象外')
  .map((row) => row.id)

const T_027_INSIDE_ROWS = specTable('T-027')
  .rows.filter((row) => bare(row.by['区分'] ?? '') === '対象')
  .map((row) => row.id)

const isBooleanRow = (row: { readonly by: Readonly<Record<string, string>> }): boolean => {
  const types = bareAll(row.by['型'] ?? '')
  return types.length === 1 && types[0] === '真偽'
}

const T_202_BOOLEAN_ROWS: readonly { readonly id: string; readonly key: string }[] = specTable(
  'T-202',
)
  .rows.filter(isBooleanRow)
  .map((row) => ({ id: row.id, key: bare(row.by['キー'] ?? '') }))

const T_202_OTHER_ROWS: readonly string[] = specTable('T-202')
  .rows.filter((row) => !isBooleanRow(row))
  .map((row) => row.id)


const TEMPLATE_PATH = join(
  process.cwd(),
  'src',
  'framework',
  'single-html-shell',
  'startup-template.json',
)

const SCHEMA_PATH = join(process.cwd(), 'docs', 'spec', '_source', 'grs-document.schema.json')

function templateDocument(): Document {
  const read = documentFromJson(readRepoFile(TEMPLATE_PATH, 'utf8'))
  if (!read.ok) {
    throw new Error(`the bundled template is not GRS JSON: ${JSON.stringify(read.faults)}`)
  }
  return read.document
}

const START = templateDocument()

const FIRST_GROUP_ID = (START.scheduleData.taskGroups ?? [])[0]?.id ?? ''
const FIRST_TASK_UID = (START.scheduleData.tasks ?? [])[0]?.uid ?? 0

// Why: a key of table T-202 is a dotted path into the settings (`scheduleCanvasElements.isPlanBarVisible`).
const settingOf = (document: Document, key: string): unknown =>
  key
    .split('.')
    .reduce<unknown>(
      (inside, part) => (inside as Record<string, unknown> | undefined)?.[part],
      document.documentSettings,
    )

// Summary: the `set` of an editDocumentSettings that writes one value at a dotted settings path.
const setAt = (key: string, value: unknown): Record<string, unknown> =>
  key.split('.').reduceRight<unknown>((inner, part) => ({ [part]: inner }), value) as Record<string, unknown>

const settingsOf = (document: Document): string => JSON.stringify(document.documentSettings)


const SETTINGS_LIMITS: SettingsLimits = {
  zoomMin: NOT_STORED_ZOOM_BOUNDS['S-97'],
  zoomMax: NOT_STORED_ZOOM_BOUNDS['S-98'],
  taskGroupAreaWidthWithoutPanels: 982,
}

const STEP_BYTES = Buffer.byteLength(JSON.stringify(START), 'utf8')

const ROOMY_LIMITS: HistoryLimits = {
  maxSteps: NOT_STORED_LIMITS['S-94'],
  maxTotalSizeBytes: STEP_BYTES * (NOT_STORED_LIMITS['S-94'] + 2),
}

const WRITER = 'the case at the keyboard'

const instantOf = (nth: number): string =>
  new Date(Date.UTC(2026, 7, 27, 0, 0, 0) + nth * 1000).toISOString().replace(/\.\d{3}Z$/, 'Z')

interface Bench {
  held: HeldDocument
  write(commands: readonly DocumentCommand[]): ApplyOutcome
  undo(): ReplaceOutcome
  depth(): number
}

function bench(): Bench {
  let held: HeldDocument = { document: START, history: emptyHistory<ChangeStep>() }
  let writes = 0

  const holder: DocumentHolder = {
    read: () => held,
    replace: (next) => {
      held = next
    },
  }
  const audience: ChangeAudience = { deliver: () => {} }

  return {
    get held() {
      return held
    },
    write: (commands) => {
      writes += 1
      return applyDocumentChange(
        {
          defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME_FIXTURE,
          newTaskGroupId: '00000000-0000-4000-8000-0000000000f1',
          expectedStamp: held.document.documentStamp,
          commands,
          moment: { gestureInFlight: false, editingInPlace: false, questionAsked: false, deliveringNotices: false },
          historyLimits: ROOMY_LIMITS,
          settingsLimits: SETTINGS_LIMITS,
          editedBy: WRITER,
          updatedAt: instantOf(writes),
        },
        holder,
        audience,
      )
    },
    undo: () =>
      replaceDocument(
        {
          defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME_FIXTURE,
          newTaskGroupId: 'fresh-task-group',
          expectedStamp: held.document.documentStamp,
          moment: { gestureInFlight: false, editingInPlace: false, questionAsked: false, deliveringNotices: false },
          call: { row: 'RD-1' },
        },
        holder,
        audience,
      ),
    depth: () => stepCount(held.history),
  }
}

function mustWrite(one: Bench, commands: readonly DocumentCommand[], why: string): void {
  const outcome = one.write(commands)
  if (!outcome.ok) {
    throw new Error(`${why} was refused: ${JSON.stringify(outcome.refusal)}`)
  }
}

function mustUndo(one: Bench, why: string): Document {
  const outcome = one.undo()
  if (!outcome.ok) {
    throw new Error(`${why}: the undo was refused: ${JSON.stringify(outcome.refusal)}`)
  }
  return outcome.document
}

function writeUnrelatedEdit(one: Bench, name: string): void {
  mustWrite(
    one,
    [{ type: commandKindOf('CM-105'), taskUid: FIRST_TASK_UID, set: { name } } as unknown as DocumentCommand],
    `CM-105 ${JSON.stringify(name)}`,
  )
}


interface OutsideCase {
  readonly undoRow: string
  readonly commandRow: string
  readonly settingRows: readonly string[]
  readonly keys: readonly string[]
  readonly expected: readonly unknown[]
  readonly command: DocumentCommand
  readonly before: readonly DocumentCommand[]
}

const UN_7_CASES: readonly OutsideCase[] = T_202_BOOLEAN_ROWS.map((row) => {
  const wanted = !(settingOf(START, row.key) as boolean)
  return {
    undoRow: 'UN-7',
    commandRow: 'CM-111',
    settingRows: [row.id],
    keys: [row.key],
    expected: [wanted],
    command: {
      type: commandKindOf('CM-111'),
      set: setAt(row.key, wanted),
    } as unknown as DocumentCommand,
    before: [],
  }
})

const KEYED_CASES: readonly OutsideCase[] = [
  {
    undoRow: 'UN-8',
    commandRow: 'CM-111',
    settingRows: ['S-75', 'S-76'],
    keys: ['dayWidthPx', 'verticalZoom.ratio'],
    // Why: the alpha zoom 3 (S-75 x 3.75 px, S-76 ratio 3), so the write changes the template's 1x.
    expected: [11.25, 3],
    command: {
      type: commandKindOf('CM-111'),
      set: { dayWidthPx: 11.25, verticalZoom: { ratio: 3 } },
    } as unknown as DocumentCommand,
    before: [],
  },
  {
    undoRow: 'UN-8',
    commandRow: 'CM-111',
    settingRows: ['S-630'],
    keys: ['scrollPosition'],
    expected: [
      {
        type: 'fixed',
        leftEdgeDay: '2026-05-01',
        leftEdgeDayOffsetPercent: 0,
        topEdgeTaskGroupId: FIRST_GROUP_ID,
        topEdgeTaskGroupOffsetPercent: 0,
      },
    ],
    command: {
      type: commandKindOf('CM-111'),
      set: {
        scrollPosition: {
          type: 'fixed',
          leftEdgeDay: '2026-05-01',
          leftEdgeDayOffsetPercent: 0,
          topEdgeTaskGroupId: FIRST_GROUP_ID,
          topEdgeTaskGroupOffsetPercent: 0,
        },
      },
    } as unknown as DocumentCommand,
    before: [],
  },
  // Why: the alpha fit command that carried its zoom and place folded into editDocumentSettings
  // (commands-map: fitScheduleToScreen -> set dayWidthPx, verticalZoom ratio, scrollPosition).
  {
    undoRow: 'UN-8',
    commandRow: 'CM-111',
    settingRows: ['S-75', 'S-76', 'S-630'],
    keys: ['dayWidthPx', 'verticalZoom.ratio', 'scrollPosition.leftEdgeDay', 'scrollPosition.topEdgeTaskGroupId'],
    expected: [15, 4, '2026-06-01', FIRST_GROUP_ID],
    command: {
      type: commandKindOf('CM-111'),
      set: {
        dayWidthPx: 15,
        verticalZoom: { ratio: 4 },
        scrollPosition: {
          type: 'fixed',
          leftEdgeDay: '2026-06-01',
          leftEdgeDayOffsetPercent: 0,
          topEdgeTaskGroupId: FIRST_GROUP_ID,
          topEdgeTaskGroupOffsetPercent: 0,
        },
      },
    } as unknown as DocumentCommand,
    before: [],
  },
  // Why: CR-572 took the dual cursor (S-65) and the properties panel width out of the document,
  // so table T-027 no longer has a row for the dual cursor and setTaskGroupPanelWidthPx writes the task group panel width alone.
  {
    undoRow: 'UN-16',
    commandRow: 'CM-111',
    settingRows: ['S-79'],
    keys: ['taskGroupPanelWidthPx'],
    expected: [200],
    command: {
      type: commandKindOf('CM-111'),
      set: { taskGroupPanelWidthPx: 200 },
    } as unknown as DocumentCommand,
    before: [],
  },
]

const OUTSIDE_CASES: readonly OutsideCase[] = [...UN_7_CASES, ...KEYED_CASES]

// Why: UN-19 (FR-153) clears browser storage and reloads the page; it writes no document column.
const ROWS_WITH_NO_DOCUMENT_COLUMN = ['UN-9', 'UN-10', 'UN-11', 'UN-19'] as const


describe('表 T-027 -- the 対象外 half, and this file covering all of it', () => {
  it('every 対象外 row is either driven through a command here or has no document column', () => {
    const driven = [...new Set(OUTSIDE_CASES.map((one) => one.undoRow))]
    const covered = [...driven, ...ROWS_WITH_NO_DOCUMENT_COLUMN].sort()
    expect([...T_027_OUTSIDE_ROWS].sort()).toEqual(covered)
  })

  it('UN-13 and UN-3 are 対象, so the other direction below has something to prove', () => {
    expect(T_027_INSIDE_ROWS).toContain('UN-13')
    expect(T_027_INSIDE_ROWS).toContain('UN-3')
  })

  it('UN-7 covers exactly the 真偽 rows of 表 T-202, and the other rows are left to UN-13', () => {
    // Why: CR-572 moved S-65 and S-66 to table T-206 and the ruler rows S-2 and S-3 in beside S-70.
    // Why: CR-677 added the export span S-518 / S-519 (dates); UN-13 names it (FR-055, FX-1).
    expect(T_202_BOOLEAN_ROWS.length).toBeGreaterThan(0)
    expect(UN_7_CASES).toHaveLength(T_202_BOOLEAN_ROWS.length)
    // Why: CR-710 added the two time zone rows S-574 / S-575 to UN-13 (FR-156); S-576 is a boolean row (UN-7).
    // Why: CR-851 made T-202 the beta documentSettings: S-73 themeHue and S-487 came in, and the object rows
    // S-625..S-627, S-632, S-633 (viewTimeZone parts, fitDayRange, scheduleCanvasElements, delayDiagnosisSettings).
    expect([...T_202_OTHER_ROWS].sort()).toEqual(
      ['S-2', 'S-234', 'S-3', 'S-487', 'S-518', 'S-519', 'S-574', 'S-575', 'S-58', 'S-625', 'S-626', 'S-627', 'S-632', 'S-633', 'S-70', 'S-73'],
    )
  })
})


describe('表 T-067 WS-4 -- an 対象外 write pushes no 段 of its own', () => {
  for (const one of OUTSIDE_CASES) {
    const name = `${one.undoRow} / ${one.commandRow} (${one.keys.join(', ')})`
    // Spec: IMPS-205
    it(`${name}: changes the document and leaves the history empty`, () => {
      const run = bench()
      for (const first of one.before) mustWrite(run, [first], `${one.commandRow}'s precondition`)

      const settingsBefore = settingsOf(run.held.document)
      const outcome = run.write([one.command])

      expect(outcome.ok, `${name}: ${JSON.stringify(outcome)}`).toBe(true)
      expect(settingsOf(run.held.document), `${name}: the write moved nothing`).not.toBe(
        settingsBefore,
      )
      one.keys.forEach((key, at) => {
        expect(settingOf(run.held.document, key), `${name}: ${key}`).toEqual(one.expected[at])
      })

      expect(run.depth(), `${name}: 表 T-027 ${one.undoRow} is 対象外`).toBe(0)
    })
  }
})


describe('FR-031 -- 対象外 の値は、無関係な編集の取り消しで戻ってはならない', () => {
  for (const one of OUTSIDE_CASES) {
    const name = `${one.undoRow} / ${one.commandRow} (${one.keys.join(', ')})`

    // Spec: IMPS-216
    it(`${name}: set BEFORE the unrelated edit, it survives that edit's undo`, () => {
      const run = bench()
      for (const first of one.before) mustWrite(run, [first], `${one.commandRow}'s precondition`)
      mustWrite(run, [one.command], one.commandRow)

      writeUnrelatedEdit(run, 'a name the case will undo')
      expect(run.depth(), `${name}: the 対象 edit pushed its 段`).toBe(1)

      const back = undoEdit(run.held)
      expect(back.undone, name).toBe(true)
      one.keys.forEach((key, at) => {
        expect(settingOf(back.next.document, key), `${name}: ${key}`).toEqual(one.expected[at])
      })
    })

    it(`${name}: set AFTER the unrelated edit, it STILL survives that edit's undo`, () => {
      const run = bench()
      for (const first of one.before) mustWrite(run, [first], `${one.commandRow}'s precondition`)

      writeUnrelatedEdit(run, 'a name the case will undo')
      expect(run.depth(), `${name}: the 対象 edit pushed its 段`).toBe(1)

      mustWrite(run, [one.command], one.commandRow)
      expect(run.depth(), `${name}: the 対象外 write added no 段`).toBe(1)

      const after = mustUndo(run, name)

      expect(
        (after.scheduleData.tasks ?? []).find((task) => task.uid === FIRST_TASK_UID)?.name,
        `${name}: UN-3 is 対象 and must have been rewound`,
      ).toBe((START.scheduleData.tasks ?? []).find((task) => task.uid === FIRST_TASK_UID)?.name)

      one.keys.forEach((key, at) => {
        expect(
          settingOf(after, key),
          `${name}: ${key} (${one.settingRows.join(' / ')}) was rewound by an undo`,
        ).toEqual(one.expected[at])
      })
    })
  }

  it('UN-3 writes nothing in the 見せ方の群, so undoing it may move none of it', () => {
    const run = bench()
    writeUnrelatedEdit(run, 'a name the case will undo')
    for (const one of KEYED_CASES) mustWrite(run, [one.command], one.commandRow)
    expect(run.depth(), 'only the UN-3 edit earned a 段').toBe(1)

    const beforeUndo = settingsOf(run.held.document)
    const after = mustUndo(run, 'the UN-3 edit')
    expect(
      (after.scheduleData.tasks ?? []).find((task) => task.uid === FIRST_TASK_UID)?.name,
      'UN-3 is 対象 and must have been rewound',
    ).toBe((START.scheduleData.tasks ?? []).find((task) => task.uid === FIRST_TASK_UID)?.name)
    expect(settingsOf(after)).toBe(beforeUndo)
  })
})


interface InsideCase {
  readonly commandRow: string
  readonly settingRow: string
  readonly key: string
  readonly wanted: unknown
  readonly command: DocumentCommand
}

const UN_13_CASES: readonly InsideCase[] = [
  {
    commandRow: 'CM-111',
    settingRow: 'S-58',
    key: 'taskPlacementDirection',
    wanted: 'topToBottom',
    command: { type: commandKindOf('CM-111'), set: { taskPlacementDirection: 'topToBottom' } } as unknown as DocumentCommand,
  },
  {
    commandRow: 'CM-111',
    settingRow: 'S-70',
    key: 'fontSizePreset',
    wanted: 'large',
    command: { type: commandKindOf('CM-111'), set: { fontSizePreset: 'large' } } as unknown as DocumentCommand,
  },
  {
    commandRow: 'CM-111',
    settingRow: 'S-234',
    key: 'displayScaleRatio',
    // Why: 1.5, not 1: CR-409 made 1 (100 percent) the template's own step, and the case must change something.
    wanted: 1.5,
    command: {
      type: commandKindOf('CM-111'),
      set: { displayScaleRatio: 1.5 },
    } as unknown as DocumentCommand,
  },
]

describe('表 T-027 UN-13 -- a 見せ方 column the table does NOT exclude IS rewound', () => {
  for (const one of UN_13_CASES) {
    const name = `UN-13 / ${one.commandRow} (${one.key}, ${one.settingRow})`

    it(`${name}: pushes one 段, and the undo puts the template's value back`, () => {
      const run = bench()
      const started = settingOf(START, one.key)
      expect(one.wanted, `${name}: the case must actually change something`).not.toEqual(started)

      mustWrite(run, [one.command], one.commandRow)
      expect(settingOf(run.held.document, one.key), name).toEqual(one.wanted)
      expect(run.depth(), `${name}: UN-13 is 対象`).toBe(1)

      const back = undoEdit(run.held)
      expect(back.undone, name).toBe(true)
      expect(settingOf(back.next.document, one.key), `${name}: the undo must rewind it`).toEqual(
        started,
      )
    })
  }
})


describe('表 T-027 UN-9 / UN-10 / UN-11 -- outside the document, not merely outside the history', () => {
  it('表 T-108 holds no command for the selection, the display language or the 構え', () => {
    const duties = specTable('T-108').rows.map((row) => row.by['何を担うか'] ?? '')
    for (const word of ['選択', '表示言語', '構え']) {
      expect(duties.filter((duty) => duty.includes(word)), word).toHaveLength(0)
    }
    // Why: a beta T-108 row folds several alpha rows, so its owner cell may name several owners; each one is read.
    const owners = specTable('T-108').rows.flatMap((row) => bareAll(row.by['正'] ?? ''))
    expect(owners).not.toContain('FR-038')
  })

  it('the document root and the 見せ方の群 hold no key for any of the three', () => {
    const named = ['selection', 'selectedIds', 'language', 'displayLanguage', 'armed', 'stance']
    // Why: the root keys are read from the schema they are generated from (CR-768).
    const schema = JSON.parse(readRepoFile(SCHEMA_PATH, 'utf8')) as { readonly properties: Record<string, unknown> }
    const keys = [...Object.keys(schema.properties), ...Object.keys(SETTINGS_DEFAULTS)]
    for (const key of named) expect(keys, key).not.toContain(key)
  })
})
