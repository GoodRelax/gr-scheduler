// File: dfc-752-tooltips-on-the-drawn-anchor.contract.test: Guard cases for DFC-752: tooltips measure the anchor drawn this frame.

import { describe, expect, it } from 'vitest'

import type { CommandItem, ScreenView, Tooltip } from '../../src/adapter/screen-renderer/screen-renderer'
import { ROLE, type ScreenTheme } from '../../src/framework/dom-screen-surface/dom-screen-surface'
import { descendants, oneByRole, surfaceOf, wire, type FakeElement, type Stage } from '../fixtures/fake-browser'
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
const HEADER_PX = 37
const HEADER_ICON = 'IC-20'

const headerCommand: CommandItem = {
  icon: HEADER_ICON,
  isEnabled: true,
  isPressed: false,
  isArmed: false,
  isChosen: false,
  label: HEADER_ICON,
} as CommandItem

const tooltipOn = (text: string): Tooltip => ({ anchor: { kind: 'icon', icon: HEADER_ICON }, text, assignment: null }) as Tooltip

function viewWith(patch: { title: string; tooltips: readonly Tooltip[] }): ScreenView {
  return {
    language: 'ja',
    frame: { isFullScreen: false, taskGroupPanel: { x: 0, y: 0, width: 0, height: 0 }, dividers: [], scrollbars: [] },
    appHeaderItems: {
      documentTitle: patch.title,
      openedFileName: null,
      fileSavedAt: null,
      fileSavedByteLength: null,
      fileNeverSavedText: '',
      commands: [headerCommand],
      language: 'ja',
    },
    taskGroupPanel: { pinnedTitles: [], titles: [] },
    propertiesPanel: null,
    commandPalette: null,
    openModal: null,
    notifications: [],
    confirmation: null,
    tooltips: patch.tooltips,
  } as unknown as ScreenView
}

const headerEntryOf = (built: Stage): FakeElement | undefined =>
  descendants(oneByRole(built.root(), ROLE.appHeader)).find((one) => one.getAttribute('data-icon') === HEADER_ICON)

// Spec: IN-3, EZ-2
describe('DFC-752 / IN-3, EZ-2 -- a tooltip is placed against the entry drawn in the same frame', () => {
  it('EZ-2: when the App Header and its tooltip change in one frame, the tooltip measures the new entry, not the gone one', () => {
    const built = wire(THEME, { [ROLE.appHeader]: HEADER_PX })
    const surface = surfaceOf(built)
    surface.showScreenView(viewWith({ title: 'A plan', tooltips: [tooltipOn('first')] }))
    const before = headerEntryOf(built)
    const measuredBefore = built.world.measured.length
    // Step: one frame redraws the header and changes the tooltip
    surface.showScreenView(viewWith({ title: 'Another plan', tooltips: [tooltipOn('second')] }))
    const after = headerEntryOf(built)
    expect(after, 'the header drew its entry anew').not.toBe(before)
    const measured = built.world.measured.slice(measuredBefore)
    expect(measured, 'the tooltip measured the new entry').toContain(after)
    expect(measured.filter((one) => !one.isConnected), 'something measured is no longer drawn').toEqual([])
  })
})
