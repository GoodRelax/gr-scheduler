// CR-586 spec-only cases: the task group color list is one generated list (CV-9), setTaskGroupColor and the GRS JSON read refuse the rest.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/document-codec'
import { propertiesPanelFromSelection } from '../../src/adapter/screen-renderer/properties-panel'
import { themeHueDegreesOf } from '../../src/adapter/svg-renderer/svg-renderer'
import type {
  PropertyControl,
  ScreenViewReadings,
} from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import {
  SETTINGS_DEFAULTS,
  type DocumentSettings,
} from '../../src/entity/document-model/document-settings/document-settings'
import { COLUMN_SHAPES, type Color, type ScheduleData } from '../../src/entity/document-model/schedule/schedule'
import {
  emptySelection,
  selectionWith,
  type ItemRef,
  type Selection,
} from '../../src/entity/document-model/selection/selection'
import {
  emptyScreenSession,
  type ScreenSession,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import { editDocument, type TaskGroupCommand } from '../../src/use-case/edit-document/edit-document'
import type { SettingsLimits } from '../../src/use-case/edit-document/edit-document-settings'
import { taskGroupDocument } from '../unit/cr-541-stage'
import { bare, specTable, unbroken, type SpecRow, type SpecTable } from './spec-table'

const SPEC = join(process.cwd(), 'docs', 'spec')
const REQUIREMENTS = unbroken(readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8'))

const T_017B: SpecTable = specTable('T-017b')
const T_294: SpecTable = specTable('T-294')
const T_233: SpecTable = specTable('T-233')

function rowOf(table: SpecTable, id: string): SpecRow {
  const found = table.rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table.id} has no row ${id}`)
  return found
}

// Spec: CV-9
const CV_9_ONE_LIST =
  '`GRS` は、タスクグループの色の欄が並べる名 —— 表 T-294 の名のうち、タスクグループの帯の欄が「—」でないもの（透明は「描かない」を持つので一覧に入る） —— を、`TaskGroup.color` が受ける名の唯一の一覧とすること。'
const CV_9_REFUSED =
  '`GRS` は、タスクグループの色の欄が並べる名の一覧の外の名（黒）を、`CM-30`（`FR-042`）でも、`GRS JSON` の取り込み（`05-07-design.md` の 表 T-220 の前文のスキーマ、拒んだときの理由は 表 T-233 の `RS-25`）でも受けないこと。'
const CV_9_GENERATED =
  '`GRS` は、タスクグループの色の欄が並べる名の一覧を列の形（`_assets/fig-erd-detail.md` の `AT-58`）から生成すること。'
const CV_9_SLOTS_KEPT = '`GRS` は、欄に並べない名と入口（コメントボックスの線の欄と字の欄の透明、タスクグループの色の欄の黒）の場所を空けたままとし、後ろの名や入口を詰めないこと。'
const CV_9_FRAME_TRANSPARENT = '`GRS` は、ハイライトボックスの枠の欄にも透明（線なし）を並べること。'
const CV_9_COMMENT_NO_TRANSPARENT = '`GRS` は、コメントボックスの線の欄と字の欄に透明を並べないこと（`FR-019`）。'
// Spec: CV-2
const CV_2_TWO_VALUES = '`GRS` は、カスタムカラーに、明るいテーマの値と暗いテーマの値の 2 つを持たせること。'
// Spec: RS-25
const RS_25_SCENE = '読んだ `GRS JSON` の列が、決められた形に合わない'

const H_NAME = '保存する綴り'
const H_LIGHT_BAND = '明るいテーマのタスクグループの帯'
const H_DARK_BAND = '暗いテーマのタスクグループの帯'
const DASH = '—'

// Why: CR-851 (JDG-3702) -- beta spells the two gray palette names in camel case; table T-294 still prints the alpha spelling.
const BETA_PALETTE_NAME: Readonly<Record<string, string>> = { dimgray: 'dimGray', lightgray: 'lightGray' }

// Spec: T-294, CV-9
const nameOf = (row: SpecRow): string => {
  const spelling = bare(row.by[H_NAME] ?? '')
  return BETA_PALETTE_NAME[spelling] ?? spelling
}
const isBandless = (row: SpecRow): boolean =>
  (row.by[H_LIGHT_BAND] ?? '').startsWith(DASH) || (row.by[H_DARK_BAND] ?? '').startsWith(DASH)

const PALETTE: readonly string[] = T_294.rows.map(nameOf)
const TASK_GROUP_COLORS: readonly string[] = T_294.rows.filter((row) => !isBandless(row)).map(nameOf)
const BANDLESS: readonly string[] = T_294.rows.filter(isBandless).map(nameOf)
const TRANSPARENT = nameOf(rowOf(T_294, 'S-324'))

describe('CR-586 premise -- the clauses these cases are built from', () => {
  it('CV-9, CV-2, RS-25 and CM-30 still read as quoted', () => {
    const cv9 = rowOf(T_017B, 'CV-9').cells.join(' ')
    for (const clause of [CV_9_ONE_LIST, CV_9_REFUSED, CV_9_GENERATED, '`GRS` は、タスクグループの色の欄が並べる名の一覧を、欄・命令・取り込みのどれにも手で書き写さないこと。', CV_9_SLOTS_KEPT]) {
      expect(cv9).toContain(clause)
    }
    expect(cv9).toContain(CV_9_FRAME_TRANSPARENT)
    expect(cv9).toContain(CV_9_COMMENT_NO_TRANSPARENT)
    expect(rowOf(T_017B, 'CV-2').cells.join(' ')).toContain(CV_2_TWO_VALUES)
    expect(rowOf(T_233, 'RS-25').cells.join(' ')).toContain(RS_25_SCENE)
    expect(REQUIREMENTS).toContain('`CM-30`')
  })

  it('T-294 leaves at least one name without a task group band (S-315), and transparent keeps one', () => {
    expect(BANDLESS).toContain(nameOf(rowOf(T_294, 'S-315')))
    expect(TASK_GROUP_COLORS).toContain(TRANSPARENT)
    expect(TASK_GROUP_COLORS.length + BANDLESS.length).toBe(PALETTE.length)
  })
})

// Why: CR-851 -- a beta color is a Color (palette name, theme or custom); a task group takes TaskGroupColor, which is
// Color without black (frozen schema $defs/TaskGroupColor). Transparent is no palette name (JDG-3310): a place that
// may be left undrawn (an optional style part) takes it as "clear", and a fill is see-through by its opacity (Paint).
const PALETTE_SHAPE: readonly string[] = (COLUMN_SHAPES.Color['name']?.choices ?? []).map(String)
type StyleShape = keyof typeof COLUMN_SHAPES
const BETA_PART_OF_FIELD: Readonly<Record<string, readonly [StyleShape, string]>> = {
  'taskGroup.color': ['TaskGroup', 'style'],
  'taskVisual.fillColor': ['TaskStyle', 'fill'],
  'taskVisual.strokeColor': ['TaskStyle', 'stroke'],
  'highlightBox.fillColor': ['HighlightBoxStyle', 'fill'],
  'highlightBox.strokeColor': ['HighlightBoxStyle', 'stroke'],
  'commentBox.fillColor': ['CommentBoxStyle', 'fill'],
  'commentBox.strokeColor': ['CommentBoxStyle', 'stroke'],
  'commentBox.textColor': ['CommentBoxStyle', 'font.color'],
}
const isRequiredPart = (field: string): boolean => {
  const part = BETA_PART_OF_FIELD[field]
  if (part === undefined) throw new Error(`no beta style part is mapped for the color field ${field}`)
  const shape = (COLUMN_SHAPES[part[0]] as Record<string, { readonly isRequired: boolean }>)[part[1]]
  if (shape === undefined) throw new Error(`COLUMN_SHAPES.${part[0]} has no column ${part[1]}`)
  return shape.isRequired
}
// Spec: CV-9 (the comment line and the comment text list no transparent, FR-019)
const NO_TRANSPARENT_FIELDS: readonly string[] = ['commentBox.strokeColor', 'commentBox.textColor']
const generatedChoicesOf = (field: string): readonly string[] => {
  const names = field === 'taskGroup.color' ? PALETTE_SHAPE.filter((name) => !BANDLESS.includes(name)) : PALETTE_SHAPE
  const takesClear = !isRequiredPart(field) && !NO_TRANSPARENT_FIELDS.includes(field)
  const offered = [...names, ...(takesClear ? [TRANSPARENT] : [])]
  return PALETTE.filter((name) => offered.includes(name))
}

describe(`CV-9: ${CV_9_GENERATED}`, () => {
  it(`${CV_9_ONE_LIST} -- the generated TaskGroup.color choices are exactly those names, in T-294 order`, () => {
    expect(generatedChoicesOf('taskGroup.color')).toEqual(TASK_GROUP_COLORS)
  })

  it(`${CV_9_FRAME_TRANSPARENT} ${CV_9_COMMENT_NO_TRANSPARENT} -- the fill columns and the highlight frame take transparent, the comment line and text do not`, () => {
    expect(COLUMN_SHAPES.Paint['opacityPercent']?.min, 'a fill (Paint) can be made see-through').toBe(0)
    expect(generatedChoicesOf('highlightBox.strokeColor')).toContain(TRANSPARENT)
    expect(PALETTE_SHAPE).not.toContain(TRANSPARENT)
    expect(generatedChoicesOf('commentBox.strokeColor')).not.toContain(TRANSPARENT)
    expect(isRequiredPart('commentBox.textColor'), 'the comment text always holds a color').toBe(true)
    expect(generatedChoicesOf('commentBox.textColor')).not.toContain(TRANSPARENT)
  })
})

const LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupAreaWidthWithoutPanels: 982 }
const ROW_ID = 'g1'

const oneTaskGroup = (): Document =>
  taskGroupDocument([{ id: ROW_ID, parentId: null }]) as unknown as Document

// Why: beta stores a task group color as style.color, a Color (MAPPING R7): a palette name as
// { type: palette, name } with dimGray / lightGray in camel case, '#light/#dark' as a custom color, and alpha's
// transparent as no style at all (the beta leaves an absent style uncolored, JDG-3310).
const betaColorOf = (spelling: string): Color | undefined => {
  if (spelling === TRANSPARENT) return undefined
  const custom = /^(#[0-9a-fA-F]{6})\/(#[0-9a-fA-F]{6})$/.exec(spelling)
  if (custom !== null) {
    return {
      type: 'custom',
      light: { hexColor: (custom[1] as string).toLowerCase() },
      dark: { hexColor: (custom[2] as string).toLowerCase() },
    }
  }
  return { type: 'palette', name: spelling as never }
}

const colorOf = (document: Document): Color | undefined =>
  document.scheduleData.taskGroups?.find((one) => one.id === ROW_ID)?.style?.color

// Spec: CM-107
// Why: setTaskGroupColor is folded into editTaskGroup; transparent clears the style.
const editWithSetTaskGroupColor = (color: string) => {
  const beta = betaColorOf(color)
  const command: TaskGroupCommand =
    beta === undefined
      ? { type: 'editTaskGroup', taskGroupId: ROW_ID, clear: ['/style'] }
      : { type: 'editTaskGroup', taskGroupId: ROW_ID, set: { style: { color: beta } } }
  return editDocument(oneTaskGroup(), command, LIMITS, 'row')
}

// Spec: CM-107
// Why: the row of editTaskGroup, which carries setTaskGroupColor's color.
const EDIT_TASK_GROUP_ROW = 'CM-107'

describe(`CM-30 setTaskGroupColor takes the one list (CV-9, CR-586 seam S-4)`, () => {
  it.each(TASK_GROUP_COLORS.map((name) => [name]))('every name the task group color field offers is accepted: %s', (name) => {
    const result = editWithSetTaskGroupColor(name)
    expect(result.ok, JSON.stringify(result)).toBe(true)
    if (result.ok) expect(colorOf(result.document)).toEqual(betaColorOf(name))
  })

  it.each(BANDLESS.map((name) => [name]))(`${CV_9_REFUSED} -- %s is refused with CM-30 / CV-9`, (name) => {
    const result = editWithSetTaskGroupColor(name)
    expect(result.ok, JSON.stringify(result)).toBe(false)
    if (result.ok) return
    expect(result.refusals.some((one) => one.command === EDIT_TASK_GROUP_ROW && one.rule === 'CV-9'), JSON.stringify(result.refusals)).toBe(true)
  })

  // Spec: IMPS-122
  it(`${CV_2_TWO_VALUES} -- a custom color is still accepted`, () => {
    const custom = '#123456/#abcdef'
    const result = editWithSetTaskGroupColor(custom)
    expect(result.ok, JSON.stringify(result)).toBe(true)
    if (result.ok) expect(colorOf(result.document)).toEqual(betaColorOf(custom))
  })

  it('a name that is neither on the list nor a custom color is refused', () => {
    expect(editWithSetTaskGroupColor('notAPaletteName').ok).toBe(false)
  })
})

const TEMPLATE_TEXT = readRepoFile(
  join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'),
  'utf8',
)

function templateWithRowColor(color: string): string {
  const json = JSON.parse(TEMPLATE_TEXT) as Record<string, any>
  const beta = betaColorOf(color)
  const row = json['scheduleData']['taskGroups'][0]
  if (beta === undefined) delete row['style']
  else row['style'] = { color: beta }
  return JSON.stringify(json)
}

describe(`GRS JSON read (CV-9, RS-25, CR-586 seam S-5)`, () => {
  it.each(BANDLESS.map((name) => [name]))(`${CV_9_REFUSED} -- a task group colored %s is refused with RS-25`, (name) => {
    const read = documentFromJson(templateWithRowColor(name))
    expect(read.ok).toBe(false)
    if (read.ok) return
    expect(read.reason).toBe('RS-25')
    expect(read.faults.some((one) => one.at.includes('taskGroups/0/style/color')), JSON.stringify(read.faults)).toBe(true)
  })

  it.each(TASK_GROUP_COLORS.map((name) => [name]))('control: a task group colored %s is read', (name) => {
    const read = documentFromJson(templateWithRowColor(name))
    expect(read.ok, read.ok ? '' : JSON.stringify(read.faults)).toBe(true)
  })
})

const nested = (flat: Readonly<Record<string, unknown>>): DocumentSettings => {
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
  return out as unknown as DocumentSettings
}

const SETTINGS = nested(SETTINGS_DEFAULTS as Readonly<Record<string, unknown>>)

const HIGHLIGHT_ID = 'h1'
const COMMENT_ID = 'c1'

// Why: the alpha nulls written as beta's values for them (MAPPING: the theme colors, S-371 50, S-374 1, S-624 10,
// S-600 offset 0, a free point at 50 percent of the band); the task keeps the blank style taskGroupDocument gives.
const THEME: Color = { type: 'theme' }
const PANEL_SCHEDULE: ScheduleData = taskGroupDocument([{ id: ROW_ID, parentId: null }], {}, {
  highlightBoxes: [
    {
      id: HIGHLIGHT_ID,
      style: { fill: { color: THEME, opacityPercent: 50 }, stroke: { color: THEME, widthPx: 1 } },
      firstDay: '2026-04-02',
      lastDay: '2026-04-20',
      firstTaskGroupId: ROW_ID,
      lastTaskGroupId: ROW_ID,
    },
  ],
  commentBoxes: [
    {
      id: COMMENT_ID,
      text: 'a note',
      style: {
        fill: { color: THEME, opacityPercent: 100 },
        stroke: { color: THEME, widthPx: 1 },
        font: { color: THEME, sizePx: 10 },
      },
      leaderTarget: { type: 'freePoint', dateTime: '2026-04-08T00:00:00', taskGroupId: ROW_ID, taskGroupTopOffsetPercent: 50 },
      bodyOffsetPx: { dx: 0, dy: 0 },
    },
  ],
})['scheduleData'] as ScheduleData

const READINGS = (taskGroupIds: readonly string[]): ScreenViewReadings => ({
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
  themeHue: themeHueDegreesOf(SETTINGS),
  selectedTaskGroupIds: [...taskGroupIds],
  selectedResourceUids: [],
  notices: [],
  confirmation: null,
  taskGroupBoxes: [],
  scrollExtent: { contentWidth: 0, contentHeight: 0, visibleHeight: 0 },
}) as ScreenViewReadings

const sessionShowing = (selection: Selection, taskGroupIds: readonly string[]): ScreenSession => ({
  ...emptyScreenSession,
  screen: {
    ...emptyScreenSession.screen,
    propertiesPanelContentState: { kind: 'selectionDisplayed', subject: { selection, taskGroupIds: [...taskGroupIds] } },
  },
}) as ScreenSession

function colorControls(item: ItemRef | null, taskGroupIds: readonly string[]): readonly PropertyControl[] {
  const selection = item === null ? emptySelection() : selectionWith(emptySelection(), item)
  const panel = propertiesPanelFromSelection(
    PANEL_SCHEDULE, SETTINGS, selection, sessionShowing(selection, taskGroupIds), READINGS(taskGroupIds),
  )
  if (panel === null) throw new Error('premise: the panel describes the selection')
  return panel.fields.flatMap((field) => field.controls).filter((control) => control.kind === 'color')
}

function choicesFor(control: PropertyControl): readonly string[] {
  const key = control.key as { readonly holder: string; readonly column: string }
  return generatedChoicesOf(`${key.holder}.${key.column}`)
}

const SCENES: readonly (readonly [string, ItemRef | null, readonly string[], string])[] = [
  ['a task group', null, [ROW_ID], 'taskGroup'],
  ['a task', { kind: 'task', uid: 1 }, [], 'taskVisual'],
  ['a highlight box', { kind: 'highlightBox', id: HIGHLIGHT_ID }, [], 'highlightBox'],
  ['a comment box', { kind: 'commentBox', id: COMMENT_ID }, [], 'commentBox'],
]

describe(`the panel's color fields offer each column's generated choices (CV-9, CR-586 seam S-4)`, () => {
  it.each(SCENES)(`${CV_9_SLOTS_KEPT} -- %s`, (_label, item, taskGroupIds, holder) => {
    const controls = colorControls(item, taskGroupIds).filter(
      (control) => (control.key as { readonly holder: string }).holder === holder,
    )
    expect(controls.length, `premise: the panel of ${_label} has a color field`).toBeGreaterThan(0)
    for (const control of controls) {
      const column = (control.key as { readonly column: string }).column
      const names = control.color?.names ?? []
      expect(names.map((one) => one.name), `${holder}.${column}: every T-294 slot, in order`).toEqual(PALETTE)
      expect(
        names.filter((one) => one.isOffered).map((one) => one.name),
        `${holder}.${column}: offered = the generated choices`,
      ).toEqual(choicesFor(control))
    }
  })

  it(`${CV_9_ONE_LIST} -- the task group color field offers the one list and not the bandless names`, () => {
    const control = colorControls(null, [ROW_ID]).find(
      (one) => (one.key as { readonly holder: string }).holder === 'taskGroup',
    )
    const offered = (control?.color?.names ?? []).filter((one) => one.isOffered).map((one) => one.name)
    expect(offered).toEqual(TASK_GROUP_COLORS)
    for (const name of BANDLESS) expect(offered).not.toContain(name)
  })
})
