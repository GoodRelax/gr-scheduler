// File: uf-161-an-unmoved-view-hands-back-the-same-settings.test: UF-161 / CE-3, OP-10: an unmoved view hands back the same settings object; the holds compare settings apart from the view place one way.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import { SETTINGS_DEFAULTS, type DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import { regionsFromScreen, type ScreenEnvironment } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import type { FrameEnvironment } from '../../src/framework/single-html-shell/frame-loop'
import { heldViewPlaceOf } from '../../src/framework/single-html-shell/view-place'
import { isSameSettingsApartFrom } from '../../src/framework/single-html-shell/drawn-picture-hold'
import { heldDocumentOf } from '../fixtures/grs-json-file-document'

type Loose = Record<string, any>

const TEMPLATE = heldDocumentOf(JSON.parse(
  readFileSync(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
)) as Loose

const ENVIRONMENT: ScreenEnvironment = { width: 1600, height: 700, appHeaderHeight: 56, scrollbarThickness: 8, propertiesPanelWidthPx: 0 }

const FRAME_ENVIRONMENT: FrameEnvironment = { width: 1600, height: 700, appHeaderHeight: 56, scrollbarThickness: 8 }

const { verticalZoom: _verticalZoom, scrollPosition: _scrollPosition, ...UNPLACED } = {
  ...SETTINGS_DEFAULTS,
  ...TEMPLATE.documentSettings,
} as Loose

const documentOf = (settings: Loose): Document =>
  ({
    '$schema': TEMPLATE['$schema'],
    grsJsonVersion: TEMPLATE.grsJsonVersion,
    documentStamp: { ...TEMPLATE.documentStamp, lastEditedBy: { type: 'user', name: 'author' } },
    documentSettings: settings,
    scheduleData: TEMPLATE.scheduleData,
  }) as unknown as Document

const REGIONS = regionsFromScreen(ENVIRONMENT, UNPLACED as unknown as DocumentSettings, 0)

const viewOf = () => {
  const place = heldViewPlaceOf({ readEnvironment: () => FRAME_ENVIRONMENT }, false)
  return (settings: Loose): DocumentSettings =>
    place.viewSettingsOnce(documentOf(settings), settings as unknown as DocumentSettings, REGIONS).settings
}

const STORED_WITH_DEPTH: Loose = { ...UNPLACED, verticalZoom: { ratio: 1, automaticallyShownDepth: 2 }, scrollPosition: { type: 'automatic' } }

const STORED_WITHOUT_DEPTH: Loose = { ...UNPLACED, scrollPosition: { type: 'automatic' } }

// Spec: CE-3, OP-10
describe('UF-161 -- the fit held for no place hands back the same settings while nothing moved', () => {
  it.each([
    ['a stored depth', STORED_WITH_DEPTH],
    ['no stored depth', STORED_WITHOUT_DEPTH],
  ] as const)('Given %s and no stored place When three frames ask the view Then the later frames get the same settings and vertical zoom', (_name, stored) => {
    const view = viewOf()
    view(stored)
    const second = view(stored)
    const third = view(stored)
    expect(third).toBe(second)
    expect(third.verticalZoom).toBe(second.verticalZoom)
  })

  it('Given the held fit When the stored settings change a field Then a new settings object carries the change', () => {
    const view = viewOf()
    view(STORED_WITH_DEPTH)
    const before = view(STORED_WITH_DEPTH)
    const changed = { ...STORED_WITH_DEPTH, isTimeOfDayVisible: !(STORED_WITH_DEPTH['isTimeOfDayVisible'] === true) }
    const after = view(changed)
    expect(after).not.toBe(before)
    expect(after.isTimeOfDayVisible).toBe(changed['isTimeOfDayVisible'])
    expect(after.verticalZoom).toEqual(before.verticalZoom)
  })

  it('Given the held fit When the stored settings come as a new object with the same values Then the held settings come back', () => {
    const view = viewOf()
    view(STORED_WITH_DEPTH)
    const before = view(STORED_WITH_DEPTH)
    expect(view(structuredClone(STORED_WITH_DEPTH))).toBe(before)
  })
})

// Spec: CE-3, IMPS-2051
describe('CE-3 -- the holds compare the settings apart from the view place one way', () => {
  const settings = { ...STORED_WITH_DEPTH, scrollPosition: { type: 'automatic' } } as unknown as DocumentSettings

  it('Given two settings that differ only in the view place When compared Then they are the same', () => {
    const scrolled = { ...settings, scrollPosition: { type: 'fixed', leftEdgeDay: '2026-01-01', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: 'a', topEdgeTaskGroupOffsetPercent: 0 } } as unknown as DocumentSettings
    expect(isSameSettingsApartFrom(settings, scrolled)).toBe(true)
  })

  it('Given two settings whose vertical zoom holds the same values in new objects When compared Then they are the same', () => {
    expect(isSameSettingsApartFrom(settings, structuredClone(settings))).toBe(true)
  })

  it('Given two settings that differ in the vertical zoom When compared with and without leaving it out Then only the comparison that leaves it out finds them the same', () => {
    const zoomed = { ...settings, verticalZoom: { ratio: 2, automaticallyShownDepth: 2 } } as DocumentSettings
    expect(isSameSettingsApartFrom(settings, zoomed)).toBe(false)
    expect(isSameSettingsApartFrom(settings, zoomed, new Set(['verticalZoom']))).toBe(true)
  })
})
