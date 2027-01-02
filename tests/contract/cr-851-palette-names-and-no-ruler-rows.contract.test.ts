// File: cr-851-palette-names-and-no-ruler-rows.contract.test: CR-851 spec-only cases: the beta palette names draw their T-294 colours, an unknown name is refused, and no ruler size rows.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/document-codec'
import { jsonFromDocument } from '../../src/adapter/document-codec/json-codec'
import type { DisplayLanguage, PropertiesPanel, PropertyField } from '../../src/adapter/screen-renderer/screen-renderer'
import { svgFromSchedule } from '../../src/adapter/svg-renderer/svg-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { geometryFromLayout } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { layoutFromSchedule } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { taskGroupDocument, taskOf } from '../unit/cr-541-stage'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'
import { LANGUAGES, MARKED_WORDS, partWord, settingsPanel, withoutMarks } from './cr-754-stage'
import { bare, specTable, unbroken } from './spec-table'

type Loose = Record<string, any>
type Theme = 'light' | 'dark'
type ViewerArgument = Parameters<typeof svgFromSchedule>[7]

const ROOT = process.cwd()
// Spec: JDG-3807
const SCHEMA = JSON.parse(readRepoFile(join(ROOT, 'docs', 'spec', '_source', 'grs-document.schema.json'), 'utf8')) as Loose
const COLOR_NAMES: readonly string[] = SCHEMA['$defs']['Color']['properties']['name']['enum']
const DOCUMENT_SETTINGS_KEYS: readonly string[] = Object.keys(SCHEMA['properties']['documentSettings']['properties'])
const RULINGS = unbroken(readRepoFile(join(ROOT, 'docs', 'development-records', 'rulings.md'), 'utf8'))

const ENVIRONMENT = { width: 1400, height: 700, appHeaderHeight: 56, scrollbarThickness: 8, propertiesPanelWidthPx: 0 }
const uuidOf = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const HEX = /^#[0-9a-f]{6}$/i

const decoded = (json: Loose): Document => {
  const read = documentFromJson(JSON.stringify(grsJsonFileOf(json)))
  if (!read.ok) throw new Error(`premise: the scene is GRS JSON, was ${JSON.stringify(read.faults).slice(0, 400)}`)
  return read.document
}

const svgOf = (document: Document, theme: Theme): string => {
  const schedule = document.scheduleData
  const settings = document.documentSettings
  if (settings === undefined) throw new Error('premise: the scene holds documentSettings')
  const selection = emptySelection()
  const regions = regionsFromScreen(ENVIRONMENT as never, settings, 0)
  const layout = layoutFromSchedule(schedule, settings, regions)
  const geometry = geometryFromLayout(schedule, settings, layout, regions, selection, null)
  return svgFromSchedule(schedule, settings, layout as never, geometry as never, regions as never, selection, 'screen', {
    themePreference: theme,
    guideCursorMode: 'none',
    currentLandingMarkDisplayState: { kind: 'hidden' },
  } as unknown as ViewerArgument)
}

const figureOf = (svg: string, key: string): string => {
  const found = new RegExp(`<[a-z]+ [^>]*data-figure="${key}"[^>]*>`).exec(svg)
  if (found === null) throw new Error(`the picture holds no figure ${key}`)
  return found[0]
}
const attrOf = (element: string, name: string): string | null => new RegExp(`\\s${name}="([^"]*)"`).exec(element)?.[1] ?? null

// Spec: T-294, CV-1, CV-6, S-316, S-317
const T_294 = specTable('T-294')
const SPELLING = '保存する綴り'
interface PaletteCells {
  readonly fill: string
  readonly stroke: string
  readonly actual: string
  readonly band: string
}
const cellsOf = (id: string, theme: Theme): PaletteCells => {
  const row = T_294.rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table T-294 has no row ${id}`)
  const side = theme === 'light' ? '明るいテーマ' : '暗いテーマ'
  const cell = (what: string): string => bare(row.by[`${side}の${what}`] ?? '')
  return { fill: cell('塗り'), stroke: cell('縁'), actual: cell('実績の塗り'), band: cell('タスクグループの帯') }
}
const spellingOf = (id: string): string => bare(T_294.rows.find((one) => one.id === id)?.by[SPELLING] ?? '')
// Why: T-294 spells the stored name `dimgray`; the frozen enum spells it dimGray -- the one the file must hold (JDG-3807).
const betaNameOf = (id: string): string => {
  const spelling = spellingOf(id).toLowerCase()
  const found = COLOR_NAMES.find((one) => one.toLowerCase() === spelling)
  if (found === undefined) throw new Error(`the frozen Color.name enum has no name for T-294 ${id} (${spelling})`)
  return found
}

const GROUP = uuidOf(1)
const palette = (name: string): Loose => ({ type: 'palette', name })

// Why: one task in one task group, both coloured with the one name; the task has an actual so the actual fill is drawn too.
const sceneOf = (name: string): Loose => {
  const json = taskGroupDocument([{ id: GROUP, parentId: null }], { dayWidthPx: 20 }, {
    tasks: [
      taskOf(1, {
        actualStart: '2026-04-06T08:00:00',
        actualFinish: '2026-04-08T17:00:00',
        grs: {
          taskGroupId: GROUP,
          style: { taskShape: 'rectangle', fill: { color: palette(name), opacityPercent: 100 }, stroke: { color: palette(name), widthPx: 1 } },
        },
      }),
    ],
  })
  json['scheduleData']['taskGroups'][0]['style'] = { color: palette(name) }
  return json
}

const PALETTE_ROWS = ['S-316', 'S-317'] as const
const THEMES: readonly Theme[] = ['light', 'dark']

// Spec: CV-1, CV-6, IMPS-1316, IMPS-1314, OP-6, JDG-3294, RN-5
const CV_6_PALETTE = '`GRS` は、パレット色を、表 T-294 が選んだ名に持つ、いま描いている明暗の値で描くこと。'
const CV_6_FILL = '`GRS` は、`TaskStyle.fill.color` の色で、予定バーの塗りを塗りの値で、実績バーの塗りを実績の塗りの値で描くこと。'
const CV_6_STROKE = '`GRS` は、`TaskStyle.stroke.color` の色で予定バーと実績バーの縁を、`HighlightBox.style.stroke.color` の色で枠の線を、縁の値で描くこと。'
const CV_6_BAND = '`GRS` は、`TaskGroup.style.color` の色を、タスクグループの帯の値で描くこと。'
const IMPS_1316 = 'もしスケジュールデータの群がスキーマに合わない場合、`GRS` は文書ごと拒むこと'
const IMPS_1314 = '`GRS JSON` を読むとき、`GRS` は、`documentSettings` の群の鍵を理由に文書を拒まないこと。'
// Spec: OP-6
const OP_6_NO_WRITE_BACK = '`GRS` は、捨てたキーを出力から省くこと（`FR-024`）。'
const JDG_3294 = '`rulerFontSizePx`・`rulerHeightPx` を文書から外し'
const JDG_3294_RN_5 = '表 T-380 の `RN-5` の読むだけの 2 行も除く。'

const cellOf = (table: string, id: string): string => unbroken((specTable(table).rows.find((one) => one.id === id)?.cells ?? []).join(' '))

describe('CR-851 premise -- the clauses, the tables and the frozen schema these cases read', () => {
  it('CV-6 reads as quoted', () => {
    const cv6 = cellOf('T-017b', 'CV-6')
    for (const clause of [CV_6_PALETTE, CV_6_FILL, CV_6_STROKE, CV_6_BAND]) expect(cv6).toContain(clause)
  })

  it('IMPS-1316, IMPS-1314 and OP-6 read as quoted', () => {
    expect(cellOf('T-723', 'IMPS-1316')).toContain(IMPS_1316)
    expect(cellOf('T-723', 'IMPS-1314')).toContain(IMPS_1314)
    expect(cellOf('T-024a', 'OP-6')).toContain(OP_6_NO_WRITE_BACK)
  })

  it('JDG-3294 takes the two ruler keys out of the document and the two read-only rows out of RN-5', () => {
    expect(RULINGS).toContain(JDG_3294)
    expect(RULINGS).toContain(JDG_3294_RN_5)
  })

  it('T-380 RN-5 lists the stack direction and no ruler key (as JDG-3294 rules)', () => {
    const rn5 = cellOf('T-380', 'RN-5')
    expect(rn5).toContain('`taskPlacementDirection`')
    expect(rn5).not.toMatch(/ruler(FontSize|Height)Px/)
  })

  it('the frozen schema holds dimGray and lightGray, and no ruler key in documentSettings', () => {
    expect(COLOR_NAMES).toContain('dimGray')
    expect(COLOR_NAMES).toContain('lightGray')
    expect(DOCUMENT_SETTINGS_KEYS.filter((key) => /ruler/i.test(key))).toEqual([])
  })

  it.each(PALETTE_ROWS)('T-294 %s holds a hex colour in every drawn cell this file asserts', (id) => {
    for (const theme of THEMES) {
      const cells = cellsOf(id, theme)
      expect(cells.fill, `${id} ${theme} fill`).toMatch(HEX)
      expect(cells.stroke, `${id} ${theme} stroke`).toMatch(HEX)
      expect(cells.band, `${id} ${theme} band`).toMatch(HEX)
    }
  })
})

describe(`CV-6 -- ${CV_6_PALETTE}`, () => {
  for (const id of PALETTE_ROWS) {
    for (const theme of THEMES) {
      describe(`${id} (${spellingOf(id)}) in the ${theme} theme`, () => {
        const name = betaNameOf(id)
        const cells = cellsOf(id, theme)
        const svg = svgOf(decoded(sceneOf(name)), theme)

        it(`the file name ${name} is read`, () => {
          expect(documentFromJson(JSON.stringify(grsJsonFileOf(sceneOf(name)))).ok).toBe(true)
        })

        it(`${CV_6_FILL} -- the plan bar is filled with the fill cell`, () => {
          expect(attrOf(figureOf(svg, 'task-1-plan'), 'fill')?.toLowerCase()).toBe(cells.fill.toLowerCase())
        })

        it(`${CV_6_STROKE} -- the plan bar and the actual bar are outlined with the outline cell`, () => {
          expect(attrOf(figureOf(svg, 'task-1-plan'), 'stroke')?.toLowerCase()).toBe(cells.stroke.toLowerCase())
          expect(attrOf(figureOf(svg, 'task-1-actual'), 'stroke')?.toLowerCase()).toBe(cells.stroke.toLowerCase())
        })

        it(`${CV_6_FILL} -- the actual bar takes the actual fill cell where T-294 states a value`, () => {
          const drawn = attrOf(figureOf(svg, 'task-1-actual'), 'fill')?.toLowerCase()
          if (HEX.test(cells.actual)) expect(drawn).toBe(cells.actual.toLowerCase())
          else expect(drawn, 'T-294 points this cell at S-157; it is not the plan fill').not.toBe(cells.fill.toLowerCase())
        })

        it(`${CV_6_BAND} -- the task group band is drawn with the band cell`, () => {
          expect(attrOf(figureOf(svg, `task-group-${GROUP}-band`), 'fill')?.toLowerCase()).toBe(cells.band.toLowerCase())
        })
      })
    }
  }

  it('control: the two names draw different plan fills, so a name the drawing ignores would show', () => {
    const [a, b] = PALETTE_ROWS.map((id) => attrOf(figureOf(svgOf(decoded(sceneOf(betaNameOf(id))), 'light'), 'task-1-plan'), 'fill'))
    expect(a).not.toBe(b)
  })
})

describe(`FR-023 / IMPS-1316 -- ${IMPS_1316}: a palette name the frozen Color.name enum does not hold is refused`, () => {
  // Why: the T-294 spellings that differ from the enum, a name no table holds, and transparent (T-294 S-324; the enum lacks it).
  const UNKNOWN = ['dimgray', 'lightgray', 'DIMGRAY', 'pink', 'transparent'] as const

  it('premise: none of these is in the frozen enum', () => {
    for (const name of UNKNOWN) expect(COLOR_NAMES).not.toContain(name)
  })

  it.each(UNKNOWN)('a task fill named %s: the whole document is refused', (name) => {
    const json = sceneOf('red')
    json['scheduleData']['tasks'][0]['grs']['style']['fill']['color'] = palette(name)
    expect(documentFromJson(JSON.stringify(grsJsonFileOf(json))).ok).toBe(false)
  })

  it.each(UNKNOWN)('a task group colour named %s: the whole document is refused', (name) => {
    const json = sceneOf('red')
    json['scheduleData']['taskGroups'][0]['style'] = { color: palette(name) }
    expect(documentFromJson(JSON.stringify(grsJsonFileOf(json))).ok).toBe(false)
  })

  it.each(UNKNOWN)('a task outline named %s: the whole document is refused', (name) => {
    const json = sceneOf('red')
    json['scheduleData']['tasks'][0]['grs']['style']['stroke']['color'] = palette(name)
    expect(documentFromJson(JSON.stringify(grsJsonFileOf(json))).ok).toBe(false)
  })

  it('control: the same scene with an enum name is read', () => {
    expect(documentFromJson(JSON.stringify(grsJsonFileOf(sceneOf('red')))).ok).toBe(true)
  })
})

// Spec: JDG-3294, RN-5, IMPS-106, IMPS-111
const SECTION = 'readOnlySettings'
const RULER_GROUP = 'groupRulerAndStack'
const settingWordOr = (id: string, language: DisplayLanguage, fallback: string): string => {
  const entry = (MARKED_WORDS['settings'] as readonly Loose[]).find((one) => one['specTableRowId'] === id)
  return entry === undefined ? fallback : withoutMarks(entry['label'][language] as string)
}
// Why: retired by JDG-3294 (CR-851): the two ruler rows RN-5 listed left table T-104 with their words, so their former en words stand in.
const RULER_WORDS = (_language: DisplayLanguage): readonly string[] => ['Time Ruler Height', 'Time Ruler Font Size']
const readOnlyFieldsOf = (panel: PropertiesPanel): readonly PropertyField[] => panel.fields.filter((one) => one.readOnlyGroup !== undefined)

describe(`JDG-3294 -- ${JDG_3294_RN_5}`, () => {
  it.each(LANGUAGES)('%s: no read-only row is the ruler height or the ruler font size', (language) => {
    const names = readOnlyFieldsOf(settingsPanel({ language })).map((one) => one.name)
    for (const word of RULER_WORDS(language)) expect(names).not.toContain(word)
  })

  it.each(LANGUAGES)('%s: the ruler-and-stack group keeps the stack direction row and no ruler row', (language) => {
    const group = partWord(SECTION, RULER_GROUP, language)
    const rows = readOnlyFieldsOf(settingsPanel({ language })).filter((one) => one.readOnlyGroup?.name === group)
    expect(rows.map((one) => one.name)).toEqual([settingWordOr('K-73', language, 'Task Placement Direction')])
  })

  it.each(LANGUAGES)('%s: no read-only row shows a pixel count from an absent key (no NaN, no undefined)', (language) => {
    for (const field of readOnlyFieldsOf(settingsPanel({ language }))) {
      const text = JSON.stringify(field, (_key, value: unknown) => (Number.isNaN(value) ? 'NaN' : value === undefined ? 'undefined' : value))
      expect(text, field.name).not.toMatch(/NaN|undefined/)
    }
  })

  // Spec: IMPS-1314, OP-6
  it('a file that still carries rulerFontSizePx and rulerHeightPx is read, shows no ruler row, and does not write the keys back', () => {
    const json = sceneOf('red')
    json['documentSettings'] = { ...json['documentSettings'], rulerFontSizePx: 30, rulerHeightPx: 90 }
    const read = documentFromJson(JSON.stringify(grsJsonFileOf(json)))
    expect(read.ok).toBe(true)
    if (!read.ok) return
    const settings = read.document.documentSettings as unknown as Loose
    const names = readOnlyFieldsOf(settingsPanel({ language: 'en', settings })).map((one) => one.name)
    for (const word of RULER_WORDS('en')) expect(names).not.toContain(word)
    const written = JSON.parse(jsonFromDocument(read.document)) as Loose
    expect(Object.keys(written['documentSettings'] ?? {}).filter((key) => /ruler/i.test(key))).toEqual([])
  })
})
