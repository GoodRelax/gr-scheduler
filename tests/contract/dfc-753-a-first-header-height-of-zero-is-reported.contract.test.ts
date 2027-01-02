// File: dfc-753-a-first-header-height-of-zero-is-reported.contract.test: Guard cases for DFC-753: a first measured App Header height of zero still reaches the shell, once.

import { describe, expect, it, vi } from 'vitest'

import type { ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import { ROLE, type ScreenTheme } from '../../src/framework/dom-screen-surface/dom-screen-surface'
import { surfaceOf, wire } from '../fixtures/fake-browser'
import { stubResizeObserver } from '../fixtures/fake-resize-observer'
import { bare, specTable } from './spec-table'

const rowOf = (table: string, id: string) => {
  const found = specTable(table).rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table} has no row ${id}`)
  return found
}

const THEME_HUE_NAME = bare(rowOf('T-202', 'S-73').by['既定'] ?? '').replace(/'/g, '')
const THEME_HUE = Number(
  bare(specTable('T-305').rows.find((one) => bare(one.by['名'] ?? '').replace(/'/g, '') === THEME_HUE_NAME)?.by['色相'] ?? ''),
)
const THEME: ScreenTheme = { preference: 'light', hue: THEME_HUE }
const ZERO_HEIGHT_PX = 0
const LATER_HEIGHT_PX = 37

function viewTitled(documentTitle: string): ScreenView {
  return {
    language: 'ja',
    frame: { isFullScreen: false, taskGroupPanel: { x: 0, y: 0, width: 0, height: 0 }, dividers: [], scrollbars: [] },
    appHeaderItems: {
      documentTitle,
      openedFileName: null,
      fileSavedAt: null,
      fileSavedByteLength: null,
      fileNeverSavedText: '',
      commands: [],
      language: 'ja',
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

describe('DFC-753 / FR-051 -- the App Header height settled from the host is reported even when it is zero', () => {
  // Spec: IMPS-1759
  it('FR-051: a host that measures the header at zero reports zero once, at startup', () => {
    const built = wire(THEME, { [ROLE.appHeader]: ZERO_HEIGHT_PX })
    expect(built.reportedHeights).toEqual([ZERO_HEIGHT_PX])
  })

  it('FR-051: redrawing a header still measured at zero does not report it again', () => {
    const built = wire(THEME, { [ROLE.appHeader]: ZERO_HEIGHT_PX })
    surfaceOf(built).showScreenView(viewTitled('A plan'))
    surfaceOf(built).showScreenView(viewTitled('Another plan'))
    expect(built.reportedHeights).toEqual([ZERO_HEIGHT_PX])
  })

  // Spec: IMPS-1777, IMPS-1759
  it('FR-051: a header that grows from zero reports its new height when the box watch brings it', () => {
    const observers = stubResizeObserver()
    try {
      const built = wire(THEME, { [ROLE.appHeader]: ZERO_HEIGHT_PX })
      surfaceOf(built).showScreenView(viewTitled('A plan'))
      // Step: the host's box watch tells the header's new border-box height
      const header = built.world.created.find((one) => one.getAttribute('data-role') === ROLE.appHeader)
      observers.notify(header, LATER_HEIGHT_PX)
      expect(built.reportedHeights).toEqual([ZERO_HEIGHT_PX, LATER_HEIGHT_PX])
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
