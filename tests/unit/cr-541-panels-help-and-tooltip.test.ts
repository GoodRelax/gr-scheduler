// File: cr-541-panels-help-and-tooltip.test: CR-541: what the screen shows in the properties panel, the help and the tooltip.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { propertiesPanelFromSelection } from '../../src/adapter/screen-renderer/properties-panel'
import type {
  OpenModal,
  ScreenView,
  ScreenViewReadings,
  Tooltip,
} from '../../src/adapter/screen-renderer/screen-renderer'
import {
  emptyScreenSession,
  type ScreenSession,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import type { ScheduleData } from '../../src/entity/document-model/schedule/schedule'
import { emptySelection, selectionWith } from '../../src/entity/document-model/selection/selection'
import {
  NOT_STORED_HELP_SIZES,
  domScreenSurface,
  type ScreenTheme,
} from '../../src/framework/dom-screen-surface/dom-screen-surface'
import { bare, bareAll, specTable } from '../contract/spec-table'
import {
  FakeElement,
  oneByRole,
  selfAndDescendants,
  stage,
  styleMap,
  wiringOf,
} from '../fixtures/fake-browser'
import { REQUIREMENTS, taskGroupDocument, rowOf, taskOf } from './cr-541-stage'

const Q07 = 'プロパティパネルが文書設定を出している間、`GRS` は、`IMPS-100` の欄を除き、文書設定の欄を読むだけの欄とすること。'
const Q08 = 'プロパティパネルが文書設定を出している間、`GRS` は、`IMPS-100` の欄を除き、文書設定の欄を編集できると示さないこと。'
const Q08A = '別の要求が設定を変える入口を文書設定の面の欄として置いたとき、`GRS` は、別の要求が置いた欄を、置いた要求が定めるとおりに選ばせること（例: `FR-041` のテーマ色の欄）。'
// Spec: T-369
const Q08B = '`GRS` は、文書設定の面の欄の並びと欄の名を 表 T-369 に従わせること。'
// Why: CR-856 (FO-18, IMPS-2009, IMPS-2010) -- the document information group heads the face; PF-1..PF-8 are editable, PF-9 is read only.
const DOCUMENT_INFO_EDITABLE = ['PF-1', 'PF-2', 'PF-3', 'PF-4', 'PF-5', 'PF-6', 'PF-7', 'PF-8']
const THEME_HUE_FIELD = 'K-60'
// Why: table T-369 places under K-60 the fields FO-3 to FO-16 name; FR-156, FR-157 and FR-158 placed the last four.
// Why: CR-755 (FO-15) -- the display time zones are four rows, the setting's row and its number.
const LATER_PLACED_FIELDS = ['K-125', 'K-85', 'K-143', 'K-71', 'IC-44', 'K-142', 'K-141', 'K-140', 'K-146', 'K-144', 'K-145:1', 'K-145:2', 'K-145:3', 'K-145:4', 'FO-17', 'IC-162']
// Why: FO-11's read-out holds the copy entrance (FX-7), a control on a field that is itself read only.
const SHOWN_SPAN_FIELD = 'FX-6'
const Q17 = '`GRS` は、画面に依存の種別を出すとき、表 T-018 の `名` の欄の略号（括弧の前の `FS` / `SF` / `FF` / `SS`）で出すこと。'
const Q18 = '`GRS` は、保存した数（`linkType`）をそのまま画面に出さないこと。'
// Spec: IMPS-1160
const Q34 = '`GRS` は、タイトルバーを本文のスクロールの中に置かないこと。'
const Q38 = '`EZ-6`（タスクの説明）の説明をポインターの点に出すこと'
const IN_3_TAKES_NO_POINTER = '`GRS` は、ツールチップに当たったポインターを、ツールチップの下へ通すこと'
const IN_7_BELOW =
  '左上の隅を、ポインターの点と同じ横の位置で、点から `_assets/tbl-settings.md` の 表 T-206 の `S-460` だけ下に置く'

describe('CR-541 -- the clauses still stand in the manuscript', () => {
  it.each([Q07, Q08, Q08A, Q08B, Q17, Q18, Q34, Q38, IN_3_TAKES_NO_POINTER, IN_7_BELOW])('%s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

const READINGS = {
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
  themeHue: 214,
  isMilestoneListOpen: false,
  isPaletteMinimized: false,
  dualCursorFollowing: null,
  selectedTaskGroupIds: [],
  selectedResourceUids: [],
  propertiesSubject: null,
  propertiesShowing: 'selection',
  notifications: [],
  confirmation: null,
  taskGroupBoxes: [],
} as unknown as ScreenViewReadings

const sessionShowing = (showing: 'selection' | 'documentSettings'): ScreenSession => ({
  ...emptyScreenSession,
  screen: {
    ...emptyScreenSession.screen,
    screenLanguage: 'ja',
    helpLanguage: 'ja',
    currentPropertiesPanelContentState:
      showing === 'documentSettings'
        ? { kind: 'documentSettingsDisplayed' }
        : { kind: 'selectionDisplayed', subject: { selection: emptySelection(), taskGroupIds: [] } },
  },
})

const KINDS = specTable('T-018').rows.map((one) => ({
  linkType: Number(bare(one.by['`linkType`'] ?? one.cells[1] ?? '')),
  abbreviation: (bare(one.by['名'] ?? one.cells[2] ?? '').split('（')[0] ?? '').trim(),
}))

// Spec: T-016, IR-1
// Why: a field carries its T-016 row id; the dependency kind is the PredecessorLink row of type.
const LINK_TYPE_SEAT =
  specTable('T-016').rows.find(
    (one) => bare(one.by['対象'] ?? '') === 'PredecessorLink' && (one.by['列（`GRS JSON`）'] ?? '').trim() === '`type`',
  )?.id ?? 'no T-016 row for PredecessorLink.type'
const ERD_DETAIL = readRepoFile(join(process.cwd(), 'docs', 'spec', '_assets', 'fig-erd-detail.md'), 'utf8')

const dependencyDocument = (linkType: number) =>
  taskGroupDocument([{ id: 'task-group-1', parentId: null }, { id: 'task-group-2', parentId: null }], {}, {
    tasks: [
      taskOf(1, { grs: { taskGroupId: 'task-group-1' } }),
      taskOf(2, {
        start: '2026-04-13T08:00:00',
        finish: '2026-04-17T17:00:00',
        predecessorLinks: [{ predecessorUid: 1, type: linkType }],
        grs: { taskGroupId: 'task-group-2' },
      }),
    ],
  })

describe('FR-072 -- the document settings are read only in the panel, but for the field FR-041 places there', () => {
  const panel = () => {
    const document = taskGroupDocument([{ id: 'task-group-1', parentId: null }])
    return propertiesPanelFromSelection(
      document.scheduleData as unknown as ScheduleData,
      document.documentSettings as never,
      emptySelection(),
      sessionShowing('documentSettings'),
      READINGS,
    )
  }

  it(Q07, () => {
    const described = panel()
    expect(described?.showing, 'premise: the panel shows the document settings').toBe('documentSettings')
    expect(described!.fields.length, 'premise: it shows some settings').toBeGreaterThan(0)
    const editable = described!.fields.filter((one) => one.isEditable).map((one) => one.row)
    expect(editable, 'no field is editable but the fields table T-369 places')
      .toEqual([...DOCUMENT_INFO_EDITABLE, THEME_HUE_FIELD, ...LATER_PLACED_FIELDS])
  })

  it(Q08, () => {
    const described = panel()
    const withControls = described!.fields.filter((one) => one.controls.length > 0).map((one) => one.row)
    // Why: FX-6 (the shown span and its copy entrance) stands after K-141 (FO-11), before K-140 (FO-12).
    const afterShownSpan = LATER_PLACED_FIELDS.indexOf('K-140')
    const placedWithControls = [...DOCUMENT_INFO_EDITABLE, THEME_HUE_FIELD, ...LATER_PLACED_FIELDS.slice(0, afterShownSpan), SHOWN_SPAN_FIELD, ...LATER_PLACED_FIELDS.slice(afterShownSpan)]
    expect(withControls, 'no field offers a control to change it but the fields table T-369 places')
      .toEqual(placedWithControls)
  })

  it(Q08A, () => {
    const described = panel()
    const hue = described!.fields.find((one) => one.row === THEME_HUE_FIELD)
    expect(hue?.isEditable, 'the excepted field is the one FR-041 places').toBe(true)
    expect(hue?.controls.map((one) => one.key), 'and it writes the theme hue').toEqual([
      { holder: 'documentSettings', column: 'themeHue' },
    ])
  })
})

describe('T-018 -- a dependency kind on the screen', () => {
  it('premise: AT-46 is PredecessorLink.type', () => {
    expect(ERD_DETAIL).toContain('| AT-46 | `PredecessorLink` | `type` |')
  })

  it('premise: table T-018 gives the four abbreviations', () => {
    expect(KINDS.map((one) => one.abbreviation).sort()).toEqual(['FF', 'FS', 'SF', 'SS'])
    expect(KINDS.map((one) => one.linkType).sort()).toEqual([0, 1, 2, 3])
  })

  it.each(KINDS.map((one) => [one.abbreviation, one.linkType] as const))(`${Q17} -- %s (linkType %s)`, (abbreviation, linkType) => {
    const document = dependencyDocument(linkType)
    const described = propertiesPanelFromSelection(
      document.scheduleData as unknown as ScheduleData,
      document.documentSettings as never,
      selectionWith(emptySelection(), { kind: 'dependency', successorUid: 2, ordinal: 0 }),
      sessionShowing('selection'),
      READINGS,
    )
    const texts = (described?.fields ?? []).map((one) => one.text)
    expect(texts.some((one) => one.includes(abbreviation)), `the kind is shown as ${abbreviation}: ${JSON.stringify(texts)}`).toBe(true)
  })

  it.each(KINDS.map((one) => [one.abbreviation, one.linkType] as const))(`${Q18} -- %s (linkType %s)`, (_abbreviation, linkType) => {
    const document = dependencyDocument(linkType)
    const described = propertiesPanelFromSelection(
      document.scheduleData as unknown as ScheduleData,
      document.documentSettings as never,
      selectionWith(emptySelection(), { kind: 'dependency', successorUid: 2, ordinal: 0 }),
      sessionShowing('selection'),
      READINGS,
    )
    const kindFields = (described?.fields ?? []).filter((one) => one.row === LINK_TYPE_SEAT)
    expect(kindFields.length, `premise: the panel carries the ${LINK_TYPE_SEAT} field`).toBeGreaterThan(0)
    for (const one of kindFields) expect(one.text.trim(), 'the stored number is not shown as it is').not.toBe(String(linkType))
  })
})

const THEME: ScreenTheme = { preference: 'light', hue: 214 }

function viewWith(part: Partial<ScreenView>): ScreenView {
  return {
    language: 'ja',
    frame: { isFullScreen: false, taskGroupPanel: { x: 0, y: 0, width: 0, height: 0 }, dividers: [], scrollbars: [] },
    appHeaderItems: { documentTitle: null, openedFileName: null, fileSavedAt: null, fileSavedByteLength: null, fileNeverSavedText: '', commands: [], language: 'ja' },
    taskGroupPanel: { pinnedTitles: [], titles: [] },
    propertiesPanel: null,
    commandPalette: null,
    openModal: null,
    notifications: [],
    confirmation: null,
    tooltips: [],
    ...part,
  }
}

describe('FR-036 -- the help title row stands outside what scrolls', () => {
  it(Q34, () => {
    const HELP_WINDOW = bareAll(rowOf('T-103', 'U-30').by['確定名（英）'] ?? '').find((one) => one.startsWith('Help')) ?? ''
    expect(HELP_WINDOW).toBe('Help Window')
    const HELP: OpenModal = {
      surface: HELP_WINDOW,
      heading: 'Help heading',
      commands: [],
      legend: 'IC-22',
      language: 'ja',
      helpLanguage: 'ja',
      windowState: 'normal',
      licenseText: 'License text',
      copyrightNotice: 'Copyright notice',
      attributions: ['An attribution'],
      helpLegal: { licensedUnder: 'LicensedUnderHere', fullText: 'FullTextHere' },
      // Why: CR-828 made blockNotes a required member of the Help Window view; these cases do not read the notes.
      blockNotes: [],
      area: { belowAppHeader: { x: 0, y: 37, width: 1280, height: 763 } },
      downloadLink: { words: '', address: '' },
      aboutLink: { words: '', address: '' },
      entries: [
        { table: 'T-036', row: 'SK-19', text: 'Settle the edit', press: null, keys: 'Enter', icon: 'IC-5', kind: 'key', column: 'c1', block: 'b1', segment: null, glyphs: ['IC-5'], link: null },
      ],
    } as unknown as OpenModal
    const built = stage({ 'App Header': 37 })
    domScreenSurface(wiringOf(built, THEME)).showScreenView(viewWith({ openModal: HELP }))
    const modal = oneByRole(built.root(), HELP_WINDOW)
    const all = selfAndDescendants(modal)
    const holdsHeading = (one: FakeElement): boolean => one.textContent.includes('Help heading')
    const scrollers = all.filter((one) => /^(auto|scroll)$/.test(styleMap(one).get('overflow-y') ?? styleMap(one).get('overflow') ?? ''))
    expect(scrollers.length, 'premise: the help body scrolls vertically').toBeGreaterThan(0)
    const titleRow = all.filter(holdsHeading).pop()
    expect(titleRow, 'premise: the title is drawn').toBeDefined()
    const chain: FakeElement[] = []
    for (let at: FakeElement | null = titleRow!; at !== null && at !== modal.parentNode; at = at.parentNode) chain.push(at)
    const insideScroller = scrollers.filter((one) => chain.includes(one) && one !== titleRow)
    expect(insideScroller.length, 'the title row is outside what scrolls').toBe(0)
  })
})

describe('IN-3 / EZ-6 -- a task tooltip', () => {
  it(Q38, () => {
    const TOOLTIP = bare(rowOf('T-103', 'U-53').by['確定名（英）'] ?? '')
    const tip: Tooltip = {
      anchor: { kind: 'task', taskUid: 3 },
      text: 'A task',
      assignment: null,
      at: { x: 200, y: 150 },
    }
    // Why: a window the tip fits in below and to the right, so IN-7 leaves it at its first place.
    const built = stage({ 'App Header': 37, [TOOLTIP]: 700 })
    built.world.widthsByRole.set(TOOLTIP, 1000)
    domScreenSurface(wiringOf(built, THEME)).showScreenView(viewWith({ tooltips: [tip] }))
    const shown = oneByRole(built.root(), TOOLTIP).children[0] as FakeElement | undefined
    expect(shown, 'premise: the tooltip is drawn').toBeDefined()
    const style = styleMap(shown!)
    expect(style.get('pointer-events'), IN_3_TAKES_NO_POINTER).toBe('none')
    expect(Number.parseFloat(style.get('left') ?? 'NaN'), 'it stands at the pointer').toBe(200)
    expect(Number.parseFloat(style.get('top') ?? 'NaN'), IN_7_BELOW).toBe(150 + NOT_STORED_HELP_SIZES['S-460'])
  })
})
