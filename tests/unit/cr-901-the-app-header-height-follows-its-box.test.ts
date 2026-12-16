// Guard cases for CR-901: the App Header height follows its box (IMPS-1758, IMPS-1759, IMPS-2055).

import { afterEach, describe, expect, it, vi } from 'vitest'

import { startupAppHeaderItems } from '../../src/adapter/screen-renderer/screen-renderer'
import iconRoster from '../../src/adapter/screen-renderer/icon-roster.json'
import type { ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import { ROLE, domScreenSurface, type ScreenTheme } from '../../src/framework/dom-screen-surface/dom-screen-surface'
import { SETTINGS_DEFAULTS } from '../../src/entity/document-model/document-settings/document-settings'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { stage, styleMap, surfaceOf, wiringOf, type FakeElement, type Stage } from '../fixtures/fake-browser'
import { stubResizeObserver } from '../fixtures/fake-resize-observer'
import { specTable } from '../contract/spec-table'

const THEME: ScreenTheme = { preference: 'light', hue: 0 }
const EMPTY_BOX_PX = 13
const FILLED_BOX_PX = 29
const GROWN_BOX_PX = 40.2

// Why: FR-051 makes S-116 the box's cap; the number comes from table T-212, never typed here.
function s116Px(): number {
  const row = specTable('T-212').rows.find((one) => one.id === 'S-116')
  const found = /\d+/.exec(row?.cells[1] ?? '')
  if (found === null) throw new Error('表 T-212 no longer holds a number for S-116')
  return Number(found[0])
}

function viewTitled(documentTitle: string, language: 'ja' | 'en' = 'ja'): ScreenView {
  return {
    language,
    frame: { isFullScreen: false, taskGroupPanel: { x: 0, y: 0, width: 0, height: 0 }, dividers: [], scrollbars: [] },
    appHeaderItems: {
      documentTitle,
      openedFileName: null,
      fileSavedAt: null,
      fileSavedByteLength: null,
      fileNeverSavedText: '',
      commands: [],
      language,
    },
    taskGroupPanel: { pinnedTitles: [], titles: [] },
    propertiesPanel: null,
    commandPalette: null,
    openModal: null,
    notices: [],
    confirmation: null,
    tooltips: [],
  } as unknown as ScreenView
}

function headerOf(built: Stage): FakeElement {
  const found = built.world.created.find((one) => one.getAttribute('data-role') === ROLE.appHeader)
  if (found === undefined) throw new Error('the unit made no App Header')
  return found
}

// Why: the fake host answers the header's height from what the header holds, so a read of the empty box shows.
function wiredWithStartupItems(): Stage {
  const built = stage()
  const answered = built.world.heightsByRole
  const plainGet = answered.get.bind(answered)
  answered.get = (role: string): number | undefined => {
    if (role !== ROLE.appHeader) return plainGet(role)
    return headerOf(built).childNodes.length === 0 ? EMPTY_BOX_PX : FILLED_BOX_PX
  }
  built.surface = domScreenSurface({ ...wiringOf(built, THEME), startupAppHeaderItems: startupAppHeaderItems('ja') })
  return built
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('CR-901 / IMPS-1759 / BO-1 -- the startup height is the filled box', () => {
  // Spec: IMPS-1759, BO-1, UF-71
  it('SCN-134: reads the App Header once at startup, after the entries and Branding are written', () => {
    const built = wiredWithStartupItems()
    expect(built.reportedHeights).toEqual([FILLED_BOX_PX])
    const header = headerOf(built)
    expect(built.world.measured.filter((one) => one === header)).toHaveLength(1)
  })

  // Spec: IMPS-1759, BO-1
  it('SCN-134: the startup items hold every App Header entry and the Branding text', () => {
    const items = startupAppHeaderItems('en')
    const headerRows = iconRoster.icons.filter((row) => row.surfaces.includes('App Header')).map((row) => row.specTableRowId)
    expect(items.commands.map((one) => one.icon).sort()).toEqual([...headerRows].sort())
    expect(items.brandingText).not.toBe('')
    expect(items.documentTitle).toBeNull()
  })
})

describe('CR-901 / IMPS-2055 -- after startup the height comes from the box watch only', () => {
  // Spec: IMPS-1759
  it('watches the App Header border box', () => {
    const observers = stubResizeObserver()
    const built = wiredWithStartupItems()
    expect(observers.watched).toEqual([{ target: headerOf(built), box: 'border-box' }])
  })

  // Spec: IMPS-2055
  it('SCN-133: never reads the App Header height in the frame that writes its contents', () => {
    stubResizeObserver()
    const built = wiredWithStartupItems()
    const header = headerOf(built)
    built.world.measured.length = 0
    surfaceOf(built).showScreenView(viewTitled('A plan'))
    surfaceOf(built).showScreenView(viewTitled('Another plan'))
    expect(built.world.measured.filter((one) => one === header)).toEqual([])
    expect(built.reportedHeights).toEqual([FILLED_BOX_PX])
  })

  // Spec: IMPS-2055, FT-3
  it('SCN-133: a notice that brings the same height raises no frame', () => {
    const observers = stubResizeObserver()
    const built = wiredWithStartupItems()
    observers.notify(headerOf(built), FILLED_BOX_PX)
    expect(built.reportedHeights).toEqual([FILLED_BOX_PX])
  })

  // Spec: IMPS-1759, IMPS-1777, FT-3
  it('SCN-135: a notice that brings a new height reports it and places the panels and notices at it next frame', () => {
    const observers = stubResizeObserver()
    const built = wiredWithStartupItems()
    surfaceOf(built).showScreenView(viewTitled('A plan'))
    // Step: the language changes, and the box grows
    surfaceOf(built).showScreenView(viewTitled('A plan', 'en'))
    observers.notify(headerOf(built), GROWN_BOX_PX)
    expect(built.reportedHeights).toEqual([FILLED_BOX_PX, GROWN_BOX_PX])
    surfaceOf(built).showScreenView(viewTitled('A plan', 'en'))
    const notices = built.world.created.find((one) => one.getAttribute('data-role') === ROLE.notices)
    expect(notices === undefined ? undefined : styleMap(notices).get('top')).toBe(`${GROWN_BOX_PX}px`)
  })
})

describe('CR-901 / IMPS-1758 -- S-116 caps the box itself', () => {
  // Spec: IMPS-1758, S-116
  it('the App Header box carries S-116 as its max-height', () => {
    const built = wiredWithStartupItems()
    expect(styleMap(headerOf(built)).get('max-height')).toBe(`${s116Px()}px`)
  })

  // Spec: IMPS-1758
  it('a box held at S-116 gives a region of the same height', () => {
    const regions = regionsFromScreen(
      { width: 1280, height: 627, appHeaderHeight: s116Px(), scrollbarThickness: 8, propertyPanelWidth: 0 },
      SETTINGS_DEFAULTS,
    )
    expect(regions.appHeader.height).toBe(s116Px())
  })
})
