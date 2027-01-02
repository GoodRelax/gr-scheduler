// File: op-10-the-stored-vertical-zoom-yields-to-the-fit.test: OP-10: with no place stored, a stored vertical zoom (S-628) yields to the values the fit chooses (JDG-4291).

import { readRepoFile } from '../spec-files'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import {
  SETTINGS_DEFAULTS,
  type DocumentSettings,
} from '../../src/entity/document-model/document-settings/document-settings'
import { regionsFromScreen, type ScreenEnvironment } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import type { FrameEnvironment } from '../../src/framework/single-html-shell/frame-loop'
import { heldViewPlaceOf } from '../../src/framework/single-html-shell/view-place'
import { heldDocumentOf } from '../fixtures/grs-json-file-document'

type Loose = Record<string, any>

const REQUIREMENTS = readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8')

const OP_10_THE_ZOOM_YIELDS =
  'このとき、`GRS` は、保存された縦のズーム（`_assets/tbl-settings.md` の `S-628`）も、全体表示の選ぶ値に譲ること。'

const TEMPLATE = heldDocumentOf(JSON.parse(
  readFileSync(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
)) as Loose

const ENVIRONMENT: ScreenEnvironment = {
  width: 1600,
  height: 700,
  appHeaderHeight: 56,
  scrollbarThickness: 8,
  propertiesPanelWidthPx: 0,
}

const FRAME_ENVIRONMENT: FrameEnvironment = {
  width: ENVIRONMENT.width,
  height: ENVIRONMENT.height,
  appHeaderHeight: ENVIRONMENT.appHeaderHeight,
  scrollbarThickness: ENVIRONMENT.scrollbarThickness,
}

// Why: the template's outline is deep enough that stored depths 1 to 5 cannot all be the depth the fit chooses.
const { verticalZoom: _verticalZoom, scrollPosition: _scrollPosition, ...UNZOOMED } = {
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

const REGIONS = regionsFromScreen(ENVIRONMENT, UNZOOMED as unknown as DocumentSettings, 0)

const openedView = (settings: Loose): DocumentSettings => {
  const shell = heldViewPlaceOf({ readEnvironment: () => FRAME_ENVIRONMENT }, false)
  return shell.viewSettingsOnce(documentOf(settings), settings as unknown as DocumentSettings, REGIONS).settings
}

const zoomOf = (settings: DocumentSettings): Loose => ({
  dayWidthPx: settings.dayWidthPx,
  verticalZoom: settings.verticalZoom,
})

// Spec: OP-10
describe('OP-10 -- an automatic place opens at the fit, a stored vertical zoom included', () => {
  it('the row says so', () => {
    expect(REQUIREMENTS).toContain(OP_10_THE_ZOOM_YIELDS)
  })

  const fit = zoomOf(openedView(UNZOOMED))

  it('the fit chooses a depth some stored depths differ from', () => {
    expect([1, 2, 3, 4, 5].filter((depth) => depth !== fit['verticalZoom']?.automaticallyShownDepth).length).toBeGreaterThan(0)
  })

  it.each([1, 2, 3, 4, 5])('a stored depth %i opens at the fit', (depth) => {
    const stored = { ...UNZOOMED, verticalZoom: { ratio: 1, automaticallyShownDepth: depth }, scrollPosition: { type: 'automatic' } }
    expect(zoomOf(openedView(stored))).toEqual(fit)
  })
})
