// File: cr-901-the-app-header-height-follows-its-box.test: Guard cases for CR-901: the App Header height follows its box (IMPS-1758, IMPS-1759, IMPS-2055).

import { afterEach, describe, expect, it, vi } from 'vitest'

import { appHeaderItemsFromDocument } from '../../src/adapter/screen-renderer/app-header-items'
import type { ScreenView, ScreenViewReadings } from '../../src/adapter/screen-renderer/screen-renderer'
import { ROLE, domScreenSurface, type ScreenTheme } from '../../src/framework/dom-screen-surface/dom-screen-surface'
import {
  STARTUP_APP_HEADER_ITEMS,
  fillCappedAppHeader,
  startupAppHeaderHeightPx,
  watchAppHeaderHeight,
} from '../../src/framework/dom-screen-surface/screen-frame-drawing'
import { SETTINGS_DEFAULTS, type DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { emptyScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { templateDocument } from '../contract/w3-t3-frame-stage'
import { stage, styleMap, surfaceOf, wiringOf, type FakeElement, type Stage } from '../fixtures/fake-browser'
import { stubResizeObserver } from '../fixtures/fake-resize-observer'
import { specTable } from '../contract/spec-table'

const THEME: ScreenTheme = { preference: 'light', hue: 0 }
const EMPTY_BOX_PX = 13
const FILLED_BOX_PX = 29
const GROWN_BOX_PX = 40.2
const LARGE_TEXT_BOX_PX = 65

// Why: FR-051 makes S-116 the box's cap; the number comes from table T-212, never typed here.
function s116Px(): number {
  const row = specTable('T-212').rows.find((one) => one.id === 'S-116')
  const found = /\d+/.exec(row?.cells[1] ?? '')
  if (found === null) throw new Error('表 T-212 no longer holds a number for S-116')
  return Number(found[0])
}

function viewTitled(documentTitle: string, language: 'ja' | 'en' = 'ja', appHeaderMaxHeightPx?: number): ScreenView {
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
      ...(appHeaderMaxHeightPx === undefined ? {} : { appHeaderMaxHeightPx }),
    },
    taskGroupPanel: { pinnedTitles: [], titles: [] },
    propertiesPanel: null,
    commandPalette: null,
    openModal: null,
    notifications: [],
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
// Why: and keeps it within the max-height the unit wrote, as a browser does.
function wiredAnsweringFromContents(filledPx = FILLED_BOX_PX, appHeaderMaxHeightPx?: number): Stage {
  const built = stage()
  const answered = built.world.heightsByRole
  const plainGet = answered.get.bind(answered)
  answered.get = (role: string): number | undefined => {
    if (role !== ROLE.appHeader) return plainGet(role)
    const header = headerOf(built)
    const cap = Number((styleMap(header).get('max-height') ?? '').replace('px', '') || Infinity)
    return Math.min(header.childNodes.length === 0 ? EMPTY_BOX_PX : filledPx, cap)
  }
  const wiring = wiringOf(built, THEME)
  built.surface = domScreenSurface(appHeaderMaxHeightPx === undefined ? wiring : { ...wiring, appHeaderMaxHeightPx })
  return built
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('CR-901 / IMPS-1759 / BO-1 -- the startup height is the filled box', () => {
  // Spec: IMPS-1759, BO-1, UF-71
  it('SCN-134: reads the App Header once at startup, after the entries and Branding are written', () => {
    const built = wiredAnsweringFromContents()
    expect(built.reportedHeights).toEqual([FILLED_BOX_PX])
    const header = headerOf(built)
    expect(built.world.measured.filter((one) => one === header)).toHaveLength(1)
  })

  // Spec: IMPS-1758, IMPS-1759, BO-1
  it('IMPS-1758: a startup box whose contents pass S-116 is read at S-116, not above it', () => {
    const built = wiredAnsweringFromContents(LARGE_TEXT_BOX_PX, s116Px())
    expect(styleMap(headerOf(built)).get('max-height')).toBe(`${s116Px()}px`)
    expect(built.reportedHeights).toEqual([s116Px()])
  })

  // Spec: IMPS-1759, BO-1
  it('SCN-134: the startup contents hold an entry and a Branding text, and no document', () => {
    expect(STARTUP_APP_HEADER_ITEMS.commands.length).toBeGreaterThan(0)
    expect(STARTUP_APP_HEADER_ITEMS.brandingText).not.toBe('')
    expect(STARTUP_APP_HEADER_ITEMS.documentTitle).toBeNull()
  })
})

describe('CR-901 / IMPS-2055 -- after startup the height comes from the box watch only', () => {
  // Spec: IMPS-1759
  it('watches the App Header border box', () => {
    const observers = stubResizeObserver()
    const built = wiredAnsweringFromContents()
    expect(observers.watched).toEqual([{ target: headerOf(built), box: 'border-box' }])
  })

  // Spec: IMPS-2055
  it('SCN-133: never reads the App Header height in the frame that writes its contents', () => {
    stubResizeObserver()
    const built = wiredAnsweringFromContents()
    const header = headerOf(built)
    built.world.measured.length = 0
    surfaceOf(built).showScreenView(viewTitled('A plan'))
    surfaceOf(built).showScreenView(viewTitled('Another plan'))
    expect(built.world.measured.filter((one) => one === header)).toEqual([])
    expect(built.reportedHeights).toEqual([FILLED_BOX_PX])
  })

  // Spec: IMPS-2055, FT-3
  it('SCN-133: a notification that brings the same height raises no frame', () => {
    const observers = stubResizeObserver()
    const built = wiredAnsweringFromContents()
    observers.notify(headerOf(built), FILLED_BOX_PX)
    expect(built.reportedHeights).toEqual([FILLED_BOX_PX])
  })

  // Spec: IMPS-1759, IMPS-1777, FT-3
  it('SCN-135: a notification that brings a new height reports it and places the panels and notifications at it next frame', () => {
    const observers = stubResizeObserver()
    const built = wiredAnsweringFromContents()
    surfaceOf(built).showScreenView(viewTitled('A plan'))
    // Step: the language changes, and the box grows
    surfaceOf(built).showScreenView(viewTitled('A plan', 'en'))
    observers.notify(headerOf(built), GROWN_BOX_PX)
    expect(built.reportedHeights).toEqual([FILLED_BOX_PX, GROWN_BOX_PX])
    surfaceOf(built).showScreenView(viewTitled('A plan', 'en'))
    const notifications = built.world.created.find((one) => one.getAttribute('data-role') === ROLE.notifications)
    expect(notifications === undefined ? undefined : styleMap(notifications).get('top')).toBe(`${GROWN_BOX_PX}px`)
  })
})

describe('CR-901 / IMPS-1758 -- S-116 caps the box itself', () => {
  // Spec: IMPS-1758, S-116
  it('the App Header box carries S-116 as its max-height', () => {
    const built = wiredAnsweringFromContents()
    surfaceOf(built).showScreenView(viewTitled('A plan', 'ja', s116Px()))
    expect(styleMap(headerOf(built)).get('max-height')).toBe(`${s116Px()}px`)
  })

  // Spec: IMPS-1758
  it('the App Header items of a document carry S-116 as the cap', () => {
    const settings = { ...SETTINGS_DEFAULTS } as unknown as DocumentSettings
    const readings = { openedFileName: null, fileSavedAt: null, fileSavedByteLength: null, isAgentApiEnabled: false } as unknown as ScreenViewReadings
    const items = appHeaderItemsFromDocument(templateDocument().scheduleData, settings, emptyScreenSession, readings)
    expect(items.appHeaderMaxHeightPx).toBe(s116Px())
  })

  // Spec: IMPS-1758
  it('a box held at S-116 gives a region of the same height', () => {
    const regions = regionsFromScreen(
      { width: 1280, height: 627, appHeaderHeight: s116Px(), scrollbarThickness: 8, propertiesPanelWidthPx: 0 },
      SETTINGS_DEFAULTS, 0,
    )
    expect(regions.appHeader.height).toBe(s116Px())
  })
})

describe('CR-901 -- the two helpers the surface calls', () => {
  // Spec: IMPS-1759, FT-3
  it('watchAppHeaderHeight hands on each notification\'s border-box height and watches nothing without a host observer', () => {
    const built = stage()
    const header = built.host.createElement('div')
    const heard: number[] = []
    watchAppHeaderHeight(header, (heightPx) => heard.push(heightPx))
    const observers = stubResizeObserver()
    watchAppHeaderHeight(header, (heightPx) => heard.push(heightPx))
    observers.notify(header, GROWN_BOX_PX)
    expect(observers.watched).toEqual([{ target: header, box: 'border-box' }])
    expect(heard).toEqual([GROWN_BOX_PX])
  })

  // Spec: IMPS-1758
  it('fillCappedAppHeader writes the cap the items carry, and none when they carry none', () => {
    const built = stage()
    const header = built.host.createElement('div') as unknown as FakeElement
    fillCappedAppHeader(built.host, header as unknown as HTMLElement, { ...STARTUP_APP_HEADER_ITEMS, appHeaderMaxHeightPx: s116Px() }, new Map())
    expect(styleMap(header).get('max-height')).toBe(`${s116Px()}px`)
    expect(header.childNodes.length).toBeGreaterThan(0)
    fillCappedAppHeader(built.host, header as unknown as HTMLElement, STARTUP_APP_HEADER_ITEMS, new Map())
    expect(styleMap(header).get('max-height') ?? '').toBe('')
  })

  // Spec: IMPS-1758, IMPS-1759, BO-1
  it('startupAppHeaderHeightPx fills the box, caps it when a cap is given, and reads it once', () => {
    const built = stage({ [ROLE.appHeader]: FILLED_BOX_PX })
    const header = built.host.createElement('div') as unknown as FakeElement
    header.setAttribute('data-role', ROLE.appHeader)
    expect(startupAppHeaderHeightPx(built.host, header as unknown as HTMLElement, s116Px())).toBe(FILLED_BOX_PX)
    expect(styleMap(header).get('max-height')).toBe(`${s116Px()}px`)
    expect(header.childNodes.length).toBeGreaterThan(0)
    expect(built.world.measured.filter((one) => one === header)).toHaveLength(1)
  })
})
