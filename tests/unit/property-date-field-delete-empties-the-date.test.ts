// File: property-date-field-delete-empties-the-date.test: Property panel dates: Delete / Backspace empties the whole date, and the empty commit follows JDG-366 / FR-044.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  commandFromFieldCommit,
  type InputContext,
} from '../../src/adapter/input-command-translator/input-command-translator'
import type {
  FieldCommit,
  PropertiesPanel,
  PropertyControl,
  ScreenSurface,
  ScreenView,
} from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import {
  SETTINGS_DEFAULTS,
  type DocumentSettings,
} from '../../src/entity/document-model/document-settings/document-settings'
import { blankTaskStyle, type ScheduleData, type Task, type TaskGroup } from '../../src/entity/document-model/schedule/schedule'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { geometryFromLayout } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { layoutFromSchedule } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import {
  regionsFromScreen,
  type ScreenEnvironment,
} from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { emptyScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import {
  NOT_STORED_ZOOM_BOUNDS,
  editTask,
  type DocumentCommand,
  type TaskCommand,
} from '../../src/use-case/edit-document/edit-document'
import { domScreenSurface, type ScreenTheme } from '../../src/framework/dom-screen-surface/dom-screen-surface'
import {
  descendants,
  oneByRole,
  stage,
  wiringOf,
  type FakeElement,
  type FakeEvent,
  type Stage,
} from '../fixtures/fake-browser'
import { bare, specTable, unbroken } from '../contract/spec-table'

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

const RULING_2026_09_23 = 'user ruling 2026-09-23: Delete or Backspace while editing a date empties the whole date'
// Spec: IMPS-477
const JDG_366_NO_DATELESS_TASK =
  '`GRS` は、`start` または `finish` を持たない `Task` を、画面に出す `Task` として受け付けないこと。'
// Spec: IMPS-455
const FR_044_CLEARING_RESUME = '作成者が再開予定日を消したとき、`GRS` はタスクから `plannedResume` だけを外すこと（表 T-019 の `PA-4`）。'

const T_016 = specTable('T-016')
const columnsOf = (id: string): readonly string[] =>
  [...(T_016.rows.find((one) => one.id === id)?.by['列（`GRS JSON`）'] ?? '').matchAll(/`([^`]+)`/g)].map(
    (hit) => hit[1] as string,
  )
const PROPERTIES_PANEL = bare(specTable('T-103').rows.find((one) => one.id === 'U-25')?.by['確定名（英）'] ?? '')

const THEME: ScreenTheme = { preference: 'light', hue: 214 }
const THE_DATE = '2026-04-24'

const datePanel = (row: string, column: string): PropertiesPanel => ({
  showing: 'selection',
  isSubjectGone: false,
  commands: [],
  fields: [
    {
      row,
      name: column,
      text: THE_DATE,
      isEditable: true,
      controls: [
        {
          key: { holder: 'task', uid: 1, column },
          kind: 'date',
          text: THE_DATE,
          choices: null,
          min: null,
          max: null,
          widthInFontSizes: 8,
        } as unknown as PropertyControl,
      ],
    },
  ],
})

const viewWith = (panel: PropertiesPanel): ScreenView => ({
  language: 'ja',
  frame: { isFullScreen: false, taskGroupPanel: { x: 0, y: 0, width: 0, height: 0 }, dividers: [], scrollbars: [] },
  appHeaderItems: {
    documentTitle: null,
    openedFileName: null,
    fileSavedAt: null,
    fileSavedByteLength: null,
    fileNeverSavedText: '',
    commands: [],
    language: 'ja',
  },
  taskGroupPanel: { pinnedTitles: [], titles: [] },
  propertiesPanel: panel,
  commandPalette: null,
  openModal: null,
  notifications: [],
  confirmation: null,
  tooltips: [],
})

function raise(built: Stage, node: FakeElement, type: string, extra: Record<string, unknown> = {}): FakeEvent {
  const event = {
    type,
    key: '',
    isComposing: false,
    shiftKey: false,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    target: node,
    currentTarget: null,
    relatedTarget: null,
    defaultPrevented: false,
    preventDefault(): void {
      ;(this as { defaultPrevented: boolean }).defaultPrevented = true
    },
    stopPropagation(): void {},
    ...extra,
  } as unknown as FakeEvent
  let at: FakeElement | null = node
  while (at !== null) {
    for (const one of [...built.world.registrations]) {
      if (one.node === at && one.type === type) {
        ;(event as { currentTarget: FakeElement | null }).currentTarget = at
        one.listener(event)
      }
    }
    at = at.parentNode
  }
  return event
}

interface Editing {
  readonly built: Stage
  readonly surface: ScreenSurface
  readonly entry: FakeElement
}

function editingDate(row: string, column: string): Editing {
  const built = stage({ 'App Header': 37 })
  const surface = domScreenSurface(wiringOf(built, THEME))
  surface.showScreenView(viewWith(datePanel(row, column)))
  const panel = oneByRole(built.root(), PROPERTIES_PANEL)
  const entry = descendants(panel).find(
    (one) => one.tagName === 'INPUT' && one.getAttribute('data-field-row') === row,
  ) as FakeElement
  expect(entry, `premise: the panel drew an entry for ${row}`).toBeDefined()
  expect(entry.getAttribute('type'), 'premise: a date item is a date entry').toBe('date')
  // Why: a browser reflects the type attribute onto the property; the shared fake does not.
  ;(entry as unknown as { type: string | null }).type = entry.getAttribute('type')
  entry.value = THE_DATE
  entry.focus()
  raise(built, entry, 'focusin')
  return { built, surface, entry }
}

const DATE_ITEMS = [
  ['PR-3', 'start'],
  ['PR-47', 'finish'],
  ['PR-4', 'actualStart'],
  ['PR-6', 'actualFinish'],
  ['PR-7', 'plannedResume'],
  ['PR-10', 'deadline'],
] as const

describe('T-016 -- the date items these cases drive', () => {
  it.each(DATE_ITEMS)('%s holds %s', (row, column) => {
    expect(columnsOf(row)).toContain(column)
  })
})

describe('date field -- Delete or Backspace empties the whole date', () => {
  for (const key of ['Delete', 'Backspace'] as const) {
    it.each(DATE_ITEMS)(`${key} on %s %s empties the field and hands back an empty commit`, (row, column) => {
      const { built, surface, entry } = editingDate(row, column)
      const pressed = raise(built, entry, 'keydown', { key })
      expect(entry.value, RULING_2026_09_23).toBe('')
      expect(pressed.defaultPrevented, `${RULING_2026_09_23} -- not one segment at a time`).toBe(true)
      const commit = surface.readFieldCommit()
      expect(commit?.row, RULING_2026_09_23).toBe(row)
      expect(commit?.text, RULING_2026_09_23).toBe('')
      expect((commit?.key as { column?: string } | undefined)?.column).toBe(column)
    })
  }

  it('a text field is left to the host: Delete does not empty it (control)', () => {
    const { built, entry } = editingDate('PR-10', 'deadline')
    ;(entry as unknown as { type: string }).type = 'text'
    raise(built, entry, 'keydown', { key: 'Delete' })
    expect(entry.value).toBe(THE_DATE)
  })
})

const nested = (flat: Readonly<Record<string, unknown>>): Record<string, unknown> => {
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(flat)) {
    const path = key.split('.')
    let at = out
    for (const step of path.slice(0, -1)) {
      if (typeof at[step] !== 'object' || at[step] === null) at[step] = {}
      at = at[step] as Record<string, unknown>
    }
    at[path[path.length - 1] as string] = flat[key]
  }
  return out
}

const SETTINGS = {
  ...nested(SETTINGS_DEFAULTS),
  scrollPosition: {
    type: 'fixed',
    leftEdgeDay: '2026-01-01',
    leftEdgeDayOffsetPercent: 0,
    topEdgeTaskGroupId: 'g1',
    topEdgeTaskGroupOffsetPercent: 0,
  },
} as unknown as DocumentSettings
const ENV: ScreenEnvironment = { width: 1000, height: 700, appHeaderHeight: 56, scrollbarThickness: 8, propertiesPanelWidthPx: 0 }
const THE_TASK = 1

const taskOf = (part: Record<string, unknown>): Task =>
  ({
    uid: THE_TASK,
    siblingIndex: 0,
    name: 'the one task',
    start: '2026-04-06',
    finish: '2026-04-24',
    milestone: false,
    grs: { style: blankTaskStyle(false), taskGroupId: 'g1' },
    ...part,
  }) as unknown as Task

const groupOf = (): TaskGroup =>
  ({
    id: 'g1',
    name: 'row',
    siblingIndex: 0,
    style: { color: { type: 'theme' } },
  }) as unknown as TaskGroup

const scheduleWith = (task: Task): ScheduleData =>
  ({
    scheduleDataTimeZone: { utcOffset: '+00:00' },
    sourceFormat: 'grs',
    documentMergeCount: 0,
    highestIssuedUid: 100,
    project: { title: 'A', revision: 1 },
    tasks: [task],
    taskGroups: [groupOf()],
  }) as unknown as ScheduleData

const documentOf = (scheduleData: ScheduleData): Document =>
  ({
    grsJsonVersion: '2026-01-01T00:00:00Z',
    documentStamp: {
      scheduleDataUpdatedAt: '2026-01-01T00:00:00Z',
      documentUpdatedAt: '2026-01-01T00:00:00Z',
      lastEditedBy: { type: 'template' },
    },
    documentSettings: SETTINGS,
    scheduleData,
  }) as unknown as Document

const contextFor = (schedule: ScheduleData): InputContext => {
  const regions = regionsFromScreen(ENV, SETTINGS, 0)
  const layout = layoutFromSchedule(schedule, SETTINGS, regions)
  const geometry = geometryFromLayout(schedule, SETTINGS, layout, regions, emptySelection(), null)
  return {
    document: documentOf(schedule),
    layout,
    geometry,
    regions,
    screen: emptyScreenSession.screen,
    selection: emptySelection(),
    zoomStep: 3,
    zoomMin: NOT_STORED_ZOOM_BOUNDS['S-97'],
    zoomMax: NOT_STORED_ZOOM_BOUNDS['S-98'],
    pressed: null,
    isTextEntryUnsettled: false,
    isSurfaceStanding: false,
    dualCursorFollowing: null,
    today: '2026-03-01T00:00:00',
    newTaskGroupId: 'task-group-minted-outside',
    newCommentBoxId: 'comment-box-minted-outside',
    newHighlightBoxId: 'highlight-box-minted-outside',
  } as unknown as InputContext
}

interface Settled {
  readonly commands: readonly DocumentCommand[]
  readonly accepted: number
  readonly task: Record<string, unknown>
}

function emptied(task: Task, row: string, column: string): Settled {
  const schedule = scheduleWith(task)
  const commit = { row, key: { holder: 'task', uid: THE_TASK, column }, text: '' } as unknown as FieldCommit
  const commands = commandFromFieldCommit(commit, contextFor(schedule))
  let document = documentOf(schedule)
  let accepted = 0
  for (const command of commands) {
    const result = editTask(document, command as TaskCommand, 'row')
    if (!result.ok) continue
    accepted += 1
    document = result.document
  }
  const after = (document.scheduleData.tasks as readonly Task[]).find((one) => one.uid === THE_TASK)
  return { commands, accepted, task: after as unknown as Record<string, unknown> }
}

const PLANNED = taskOf({})
const DEADLINED = taskOf({ deadline: '2026-05-01' })
const IN_PROGRESS = taskOf({ actualStart: '2026-04-06', actualStop: '2026-04-06' })
const COMPLETED = taskOf({ actualStart: '2026-04-06', actualFinish: '2026-04-20' })
const RESUME_SET = taskOf({ actualStart: '2026-04-06', actualStop: '2026-04-10', plannedResume: '2026-05-11', isSuspended: true })

describe('the manuscript the emptied commit answers to', () => {
  // Spec: IV-10, IMPS-907, IMPS-477, IMPS-478, IMPS-454, IMPS-455
  it('IMPS-477 and FR-044 still require both plan dates and preserve suspension when the resume date is cleared', () => {
    expect(REQUIREMENTS).toContain('`IV-10` は日付を欠くタスクを許す。')
    expect(REQUIREMENTS).toContain('`GRS` は、予定の両端を持つタスクを画面で作る。')
    expect(REQUIREMENTS).toContain(JDG_366_NO_DATELESS_TASK)
    expect(REQUIREMENTS).toContain('もし MSPDI の表示対象のタスクに `Start` か `Finish` がない場合、`GRS` は表 T-762 に従ってタスクを除くこと。')
    expect(REQUIREMENTS).toContain('もし `GRS JSON` の表示対象のタスクに `start` か `finish` がない場合、`GRS` は `FR-023` に従って文書を断ること。')
    expect(REQUIREMENTS).toContain('タスクが中断中の間、`GRS` は再開予定日の有無にかかわらず `isSuspended` を `true` に保つこと。')
    expect(REQUIREMENTS).toContain(FR_044_CLEARING_RESUME)
  })
})

describe('an emptied date -- what the commit writes', () => {
  it.each([
    ['PR-3', 'start', '2026-04-06'],
    ['PR-47', 'finish', '2026-04-24'],
  ])('%s %s emptied writes nothing: the plan date stays (JDG-366)', (row, column, kept) => {
    const settled = emptied(PLANNED, row, column)
    expect(settled.accepted, JDG_366_NO_DATELESS_TASK).toBe(0)
    expect(settled.task[column], JDG_366_NO_DATELESS_TASK).toBe(kept)
    expect(settled.task['start']).toBe('2026-04-06')
    expect(settled.task['finish']).toBe('2026-04-24')
  })

  it('PR-10 deadline emptied becomes null', () => {
    const settled = emptied(DEADLINED, 'PR-10', 'deadline')
    expect(settled.accepted, 'premise: the commit asks for an edit').toBeGreaterThan(0)
    expect(settled.task['deadline']).toBeUndefined()
  })

  // Spec: IMPS-406
  it('PR-4 actualStart emptied becomes null', () => {
    const settled = emptied(IN_PROGRESS, 'PR-4', 'actualStart')
    expect(settled.accepted, 'premise: the commit asks for an edit').toBeGreaterThan(0)
    expect(settled.task['actualStart']).toBeUndefined()
    expect(settled.task['actualStop']).toBeUndefined()
  })

  it('PR-6 actualFinish emptied becomes null', () => {
    const settled = emptied(COMPLETED, 'PR-6', 'actualFinish')
    expect(settled.accepted, 'premise: the commit asks for an edit').toBeGreaterThan(0)
    expect(settled.task['actualFinish']).toBeUndefined()
  })

  // Spec: PR-7, IMPS-454, IMPS-455, PA-3, PA-4
  it('PR-7: clearing plannedResume keeps the task suspended without a resume date', () => {
    const settled = emptied(RESUME_SET, 'PR-7', 'plannedResume')
    expect(settled.accepted, 'premise: the commit asks for an edit').toBeGreaterThan(0)
    expect(settled.task['plannedResume']).toBeUndefined()
    expect(settled.task['isSuspended'], FR_044_CLEARING_RESUME).toBe(true)
    expect(settled.task['actualStart']).toBe(RESUME_SET.actualStart)
    expect(settled.task['actualStop']).toBe(RESUME_SET.actualStop)
    expect(settled.task['actualFinish']).toBeUndefined()
  })
})
