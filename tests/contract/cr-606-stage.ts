// CR-606 spec-only stage: one document, the panel it describes, and the commands a field commit makes.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import {
  commandFromFieldCommit,
  type InputContext,
} from '../../src/adapter/input-command-translator/input-command-translator'
import { propertiesPanelFromSelection } from '../../src/adapter/screen-renderer/properties-panel'
import type {
  FieldCommit,
  PropertiesPanel,
  PropertyControl,
  PropertyField,
  ScreenViewReadings,
} from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import type { DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import { blankTaskStyle } from '../../src/entity/document-model/schedule/schedule'
import { emptySelection, selectionWith, type ItemRef } from '../../src/entity/document-model/selection/selection'
import { geometryFromLayout } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { layoutFromSchedule } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { regionsFromScreen, type ScreenEnvironment } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { themeHueDegreesOf } from '../../src/adapter/svg-renderer/svg-renderer'
import {
  emptyScreenSession,
  type ScreenSession,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import {
  NOT_STORED_ZOOM_BOUNDS,
  type DocumentCommand,
} from '../../src/use-case/edit-document/edit-document'
import { taskGroupDocument, taskOf as seedTaskOf } from '../unit/cr-541-stage'
import { unbroken } from './spec-table'

const SPEC = join(process.cwd(), 'docs', 'spec')
const readSpec = (...parts: string[]): string => readRepoFile(join(SPEC, ...parts), 'utf8').replace(/\r\n/g, '\n')

export const REQUIREMENTS = unbroken(readSpec('01-04-requirements.md'))
export const DESIGN = unbroken(readSpec('05-07-design.md'))
export const PROPERTY_ITEMS_TABLE = unbroken(readSpec('_assets', 'tbl-property-items.md'))

export interface T016Item {
  readonly id: string
  readonly columns: readonly string[]
  readonly inputKinds: readonly string[]
  readonly isReadOnly?: boolean
  readonly appliesTo?: string
  readonly shownFor?: 'task' | 'milestone' | 'both'
  readonly oneInput?: boolean
}

export const T_016: readonly T016Item[] = (
  JSON.parse(readSpec('_source', 'property-items.json')) as { readonly items: readonly T016Item[] }
).items

export const appliesToOf = (item: T016Item): string => item.appliesTo ?? 'Task'

export const itemOf = (id: string): T016Item => {
  const found = T_016.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table T-016 has no row ${id}`)
  return found
}

export const COLOR_KIND = '色'

type Words = { readonly ja: string; readonly en: string }
type Part = { readonly part: string; readonly text: Words }

const DICTIONARY = JSON.parse(readSpec('_source', 'display-words.json')) as {
  readonly properties: readonly { readonly specTableRowId: string; readonly label: Words; readonly milestoneLabel?: Words }[]
  readonly colorField: readonly Part[]
  readonly propertyField: readonly Part[]
}

export const LANGUAGE = 'ja' as const

export const propertyLabelOf = (specTableRowId: string, which: 'label' | 'milestoneLabel' = 'label'): string => {
  const entry = DICTIONARY.properties.find((one) => one.specTableRowId === specTableRowId)
  const words = entry?.[which]
  if (words === undefined) throw new Error(`display-words properties has no ${which} for ${specTableRowId}`)
  return words[LANGUAGE]
}

const partOf = (section: readonly Part[], name: string, part: string): string => {
  const found = section.find((one) => one.part === part)
  if (found === undefined) throw new Error(`display-words ${name} has no part ${part}`)
  return found.text[LANGUAGE]
}

export const colorWordOf = (part: string): string => partOf(DICTIONARY.colorField, 'colorField', part)
export const propertyFieldWordOf = (part: string): string => partOf(DICTIONARY.propertyField, 'propertyField', part)

export const dependencyEndOf = (name: string | null, uid: number): string =>
  propertyFieldWordOf('dependencyEnd').replace('{name}', name ?? '').replace('{uid}', String(uid))

export const GROUP_ID = 'g1'

export interface Seed {
  readonly tasks: readonly Record<string, unknown>[]
  readonly visuals?: readonly Record<string, unknown>[]
  readonly resources?: readonly Record<string, unknown>[]
  readonly assignments?: readonly Record<string, unknown>[]
  readonly highlightBoxes?: readonly Record<string, unknown>[]
  readonly commentBoxes?: readonly Record<string, unknown>[]
}

export const taskOf = (uid: number, part: Record<string, unknown> = {}): Record<string, unknown> =>
  seedTaskOf(uid, part)

// Why: a beta look lives in tasks[].grs.style; documentOf lays this part over the default style of the task's kind.
export const visualOf = (taskUid: number, part: Record<string, unknown> = {}): Record<string, unknown> => ({
  taskUid,
  ...part,
})

export const personOf = (uid: number, name: string): Record<string, unknown> => ({
  uid,
  name,
  type: 1,
  isCostResource: false,
})

export const seatOf = (uid: number, taskUid: number, resourceUid: number): Record<string, unknown> => ({
  uid,
  taskUid,
  resourceUid,
})

export const highlightBoxOf = (id: string, part: Record<string, unknown> = {}): Record<string, unknown> => ({
  id,
  style: {
    fill: { color: { type: 'theme' }, opacityPercent: 50 },
    stroke: { color: { type: 'theme' }, widthPx: 1 },
  },
  firstDay: '2026-04-02',
  lastDay: '2026-04-20',
  firstTaskGroupId: GROUP_ID,
  lastTaskGroupId: GROUP_ID,
  ...part,
})

export const commentBoxOf = (id: string, part: Record<string, unknown> = {}): Record<string, unknown> => ({
  id,
  text: 'a note',
  style: {
    fill: { color: { type: 'theme' }, opacityPercent: 100 },
    stroke: { color: { type: 'theme' }, widthPx: 1 },
    font: { color: { type: 'theme' }, sizePx: 10 },
  },
  leaderTarget: { type: 'freePoint', dateTime: '2026-04-08T00:00:00', taskGroupId: GROUP_ID, taskGroupTopOffsetPercent: 50 },
  bodyOffsetPx: { dx: 0, dy: 0 },
  ...part,
})

// Why: beta keeps a task's task group and look on the task (grs.taskGroupId, grs.style), and writes no empty array.
const placedTaskOf = (task: Record<string, unknown>, visuals: readonly Record<string, unknown>[]): Record<string, unknown> => {
  const grs = (task['grs'] ?? {}) as Record<string, unknown>
  const visual = visuals.find((one) => one['taskUid'] === task['uid'])
  const { taskUid: _taskUid, ...look } = visual ?? {}
  const style = visual === undefined ? grs['style'] : { ...blankTaskStyle(task['milestone'] === true), ...look }
  return { ...task, grs: { ...grs, taskGroupId: grs['taskGroupId'] ?? GROUP_ID, ...(style === undefined ? {} : { style }) } }
}

const listed = (key: string, rows: readonly Record<string, unknown>[] | undefined): Record<string, unknown> =>
  rows === undefined || rows.length === 0 ? {} : { [key]: rows }

export function documentOf(seed: Seed): Document {
  const tasks = seed.tasks.map((one) => placedTaskOf(one, seed.visuals ?? []))
  const built = taskGroupDocument([{ id: GROUP_ID, parentId: null }], {}, {
    tasks,
    ...listed('resources', seed.resources),
    ...listed('assignments', seed.assignments),
    ...listed('highlightBoxes', seed.highlightBoxes),
    ...listed('commentBoxes', seed.commentBoxes),
  })
  if (tasks.length === 0) delete built['scheduleData']['tasks']
  return built as unknown as Document
}

const readingsOf = (settings: DocumentSettings, taskGroupIds: readonly string[]): ScreenViewReadings =>
  ({
    openedFileName: null,
    fileSavedAt: null,
    fileSavedByteLength: null,
    isAgentApiEnabled: false,
    pointer: null,
    pointerRestedMs: 0,
    hintTargetDwellMs: 0,
    commandPaletteAt: { x: 0, y: 0 },
    iconUnderPointer: null,
    themePreference: 'light',
    themeHue: themeHueDegreesOf(settings),
    selectedTaskGroupIds: [...taskGroupIds],
    selectedResourceUids: [],
    notices: [],
    confirmation: null,
    taskGroupBoxes: [],
    scrollExtent: { contentWidth: 0, contentHeight: 0, visibleHeight: 0 },
  }) as ScreenViewReadings

const sessionOf = (item: ItemRef | null, taskGroupIds: readonly string[]): ScreenSession => {
  const selection = item === null ? emptySelection() : selectionWith(emptySelection(), item)
  return {
    ...emptyScreenSession,
    screen: {
      ...emptyScreenSession.screen,
      screenLanguage: LANGUAGE,
      helpLanguage: LANGUAGE,
      propertiesPanelContentState: { kind: 'selectionDisplayed', subject: { selection, taskGroupIds: [...taskGroupIds] } },
    },
  } as ScreenSession
}

export function panelOf(document: Document, item: ItemRef | null, taskGroupIds: readonly string[] = []): PropertiesPanel {
  const selection = item === null ? emptySelection() : selectionWith(emptySelection(), item)
  const panel = propertiesPanelFromSelection(
    document.scheduleData,
    document.documentSettings as DocumentSettings,
    selection,
    sessionOf(item, taskGroupIds),
    readingsOf(document.documentSettings as DocumentSettings, taskGroupIds),
  )
  if (panel === null) throw new Error('premise: the panel describes the selection')
  return panel
}

export const fieldOf = (panel: PropertiesPanel, row: string): PropertyField => {
  const found = panel.fields.filter((one) => one.row === row)
  if (found.length !== 1) {
    throw new Error(`expected one field of row ${row}, got ${found.length}: ${panel.fields.map((one) => one.row).join(' ')}`)
  }
  return found[0] as PropertyField
}

export const taskItem = (uid: number): ItemRef => ({ kind: 'task', uid })

export const controlsOf = (panel: PropertiesPanel): readonly PropertyControl[] =>
  panel.fields.flatMap((field) => field.controls)

const ENV: ScreenEnvironment = { width: 1000, height: 700, appHeaderHeight: 56, scrollbarThickness: 8, propertyPanelWidth: 0 }

export function contextOf(document: Document): InputContext {
  const settings = document.documentSettings as DocumentSettings
  const regions = regionsFromScreen(ENV, settings)
  const layout = layoutFromSchedule(document.scheduleData, settings, regions)
  const geometry = geometryFromLayout(document.scheduleData, settings, layout, regions, emptySelection(), null)
  return {
    document,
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
  }
}

export const commandsOf = (document: Document, commit: FieldCommit): readonly DocumentCommand[] =>
  commandFromFieldCommit(commit, contextOf(document))

export const recordOf = (command: DocumentCommand): Readonly<Record<string, unknown>> =>
  command as unknown as Readonly<Record<string, unknown>>
