// File: cr-899-imps-2080-held-wheel-notches-apply-in-one-write.test: CR-899 / IMPS-2080, SCN-128: the held wheel zoom notches land as one write, laid out once, the pointer's day and row kept.

import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import {
  commandFromInput,
  wheelZoomNotchesAnswer,
  type InputContext,
} from '../../src/adapter/input-command-translator/input-command-translator'
import type { Document } from '../../src/entity/document-model/document/document'
import type { DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import { daySerialOf } from '../../src/entity/document-model/schedule/schedule'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { geometryFromLayout } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import {
  layoutFromSchedule,
  layoutInView,
  taskGroupAtHeightIn,
  type LayoutInView,
} from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { NOT_STORED_ZOOM_BOUNDS, editDocument, settingsOf, type DocumentCommand, type SettingsLimits } from '../../src/use-case/edit-document/edit-document'
import { emptyScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { isSameDocumentLayoutInputs } from '../../src/framework/single-html-shell/drawn-picture-hold'
import { heldDocumentOf } from '../fixtures/grs-json-file-document'

const MEASURING = heldDocumentOf(JSON.parse(readFileSync('tests/fixtures/measuring-document.json', 'utf8'))) as Document
const FULL_HD = { width: 1920, height: 1080, appHeaderHeight: 56, scrollbarThickness: 17, propertiesPanelWidthPx: 0 }
const SPEC = readFileSync('docs/spec/spec-ch4-17.md', 'utf8')
const LIMITS: SettingsLimits = { zoomMin: NOT_STORED_ZOOM_BOUNDS['S-97'], zoomMax: NOT_STORED_ZOOM_BOUNDS['S-98'], taskGroupLanesWidthWithoutTaskGroupPanel: 982 }

const SETTINGS: DocumentSettings = {
  ...MEASURING.documentSettings,
  scrollPosition: {
    type: 'fixed',
    leftEdgeDay: '2026-04-01',
    leftEdgeDayOffsetPercent: 0,
    topEdgeTaskGroupId: MEASURING.scheduleData.taskGroups?.[0]?.id ?? '',
    topEdgeTaskGroupOffsetPercent: 0,
  },
}
const DOCUMENT: Document = { ...MEASURING, documentSettings: SETTINGS }
const REGIONS = regionsFromScreen(FULL_HD, SETTINGS, 0)
const LAYOUT = layoutFromSchedule(DOCUMENT.scheduleData, SETTINGS, REGIONS)
const CONTEXT: InputContext = {
  document: DOCUMENT,
  layout: LAYOUT,
  geometry: geometryFromLayout(DOCUMENT.scheduleData, SETTINGS, LAYOUT, REGIONS, emptySelection(), null),
  regions: REGIONS,
  screen: emptyScreenSession.screen,
  selection: emptySelection(),
  zoomStep: 1.25,
  zoomMin: NOT_STORED_ZOOM_BOUNDS['S-97'],
  zoomMax: NOT_STORED_ZOOM_BOUNDS['S-98'],
  pressed: null,
  isTextEntryUnsettled: false,
  isSurfaceStanding: false,
  dualCursorFollowing: null,
  today: '2026-04-01T00:00:00',
  instantNow: '2026-04-01T00:00:00Z',
  newTaskGroupId: 'task-group-minted-outside',
  newCommentBoxId: 'comment-box-minted-outside',
  newHighlightBoxId: 'highlight-box-minted-outside',
}

const area = REGIONS.taskGroupLanes
const NO_KEYS = { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false }
const CTRL = { ...NO_KEYS, isCtrlPressed: true }
const COMBOS = [
  { what: 'Ctrl (MK-2)', modifiers: CTRL },
  { what: 'Shift (MK-3)', modifiers: { ...NO_KEYS, isShiftPressed: true } },
  { what: 'Alt (MK-4)', modifiers: { ...NO_KEYS, isAltPressed: true } },
]
const notchAt = (x: number, y: number, notches: number, modifiers = CTRL) => ({ kind: 'wheel' as const, x, y, modifiers, notches, scrollPx: { x: 0, y: notches * 100 } })

const written = (document: Document, writes: readonly (readonly DocumentCommand[])[]): Document =>
  writes.flat().reduce((before, command) => {
    const result = editDocument(before, command, LIMITS, 'Task group')
    if (!result.ok) throw new Error(`premise: the command was refused: ${JSON.stringify(result.refusals)}`)
    return result.document
  }, document)

const dayAt = (layout: LayoutInView, x: number): number => daySerialOf(layout.originDay ?? { year: 2026, month: 1, day: 1 }) + (x - layout.originX) / layout.pxPerDay
const rowAt = (layout: LayoutInView, y: number) => taskGroupAtHeightIn(layout.taskGroups.filter((one) => one.isPinned !== true), y, { scrollTaskGroupId: '', scrollTaskGroupFraction: 0 })

// Spec: IMPS-2080, IMPS-2057, SCN-128, MK-2, MK-3, MK-4
describe('CR-899 / IMPS-2080 -- held wheel zoom notches land as one write at the frame start', () => {
  it('premise: IMPS-2080 stands in the manuscript', () => {
    expect(SPEC).toContain('| IMPS-2080 | ホイールのズームの刻みをフレームの先頭で当てる |')
  })

  it('one held notch writes what commandFromInput writes for it', () => {
    let compared = 0
    for (const { what, modifiers } of COMBOS) {
      for (const [fx, fy] of [[0.5, 0.5], [0.1, 0.2], [0.9, 0.8], [0.3, 0.95]] as const) {
        for (const notches of [-1, 1, -3, 2]) {
          const input = notchAt(area.x + area.width * fx, area.y + area.height * fy, notches, modifiers)
          expect(wheelZoomNotchesAnswer([input], CONTEXT).translated, `${what} at ${String(fx)},${String(fy)} by ${String(notches)}`).toEqual(commandFromInput(input, CONTEXT))
          compared += 1
        }
      }
    }
    expect(compared).toBe(48)
  })

  it('two notches write the zoom and the place once and keep the pointer\'s day and task group (SCN-128)', () => {
    const x = area.x + area.width * 0.4
    const y = area.y + area.height * 0.6
    const answer = wheelZoomNotchesAnswer([notchAt(x, y, -1), notchAt(x, y, -1)], CONTEXT)
    const action = answer.translated.action
    if (action?.kind !== 'changeDocument') throw new Error('premise: the notches change the document')
    expect(action.writes, 'one write: the place and the zoom together').toHaveLength(1)
    const after = written(DOCUMENT, action.writes)
    const settings = settingsOf(after)
    expect(settings.dayWidthPx).toBeCloseTo((SETTINGS.dayWidthPx ?? 0) * 1.25 * 1.25, 6)
    const laid = answer.laid
    if (laid === null) throw new Error('premise: a Ctrl zoom lays the document out')
    const regions = regionsFromScreen(FULL_HD, settings, 0)
    const frameInputs = { schedule: after.scheduleData, settings, regions, taskGroupControlsHeightPx: undefined, shownTaskUids: null }
    expect(isSameDocumentLayoutInputs(laid.laidWith, frameInputs), 'the frame keeps the layout the notches laid out (CE-1)').toBe(true)
    const shown = layoutInView(laid.documentLayout, settings, regions)
    expect(dayAt(shown, x)).toBeCloseTo(dayAt(LAYOUT, x), 6)
    const rowBefore = rowAt(LAYOUT, y)
    const rowAfter = rowAt(shown, y)
    expect(rowAfter.scrollTaskGroupId).toBe(rowBefore.scrollTaskGroupId)
    expect(rowAfter.scrollTaskGroupFraction).toBeCloseTo(rowBefore.scrollTaskGroupFraction, 6)
  })

  it('a notch that reaches no zoom lays nothing out', () => {
    expect(wheelZoomNotchesAnswer([], CONTEXT)).toEqual({ translated: { action: null, isBrowserDefaultStopped: true }, laid: null })
  })
})
