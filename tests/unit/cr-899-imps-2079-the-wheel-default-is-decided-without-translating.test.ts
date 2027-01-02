// File: cr-899-imps-2079-the-wheel-default-is-decided-without-translating.test: CR-899 / IMPS-2079, MK-10, SCN-128: a wheel's browser default is decided untranslated, as commandFromInput decides it.

import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import {
  commandFromInput,
  isWheelBrowserDefaultStopped,
  type InputContext,
  type PointerPress,
} from '../../src/adapter/input-command-translator/input-command-translator'
import type { Document } from '../../src/entity/document-model/document/document'
import type { DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { geometryFromLayout } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { layoutFromSchedule } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { NOT_STORED_ZOOM_BOUNDS } from '../../src/use-case/edit-document/edit-document'
import { emptyScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { heldDocumentOf } from '../fixtures/grs-json-file-document'

const MEASURING = heldDocumentOf(JSON.parse(readFileSync('tests/fixtures/measuring-document.json', 'utf8'))) as Document
const FULL_HD = { width: 1920, height: 1080, appHeaderHeight: 56, scrollbarThickness: 17, propertiesPanelWidthPx: 0 }
const SPEC = readFileSync('docs/spec/spec-ch4-17.md', 'utf8')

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
const REGIONS = regionsFromScreen(FULL_HD, SETTINGS, 0)
const LAYOUT = layoutFromSchedule(MEASURING.scheduleData, SETTINGS, REGIONS)
const GEOMETRY = geometryFromLayout(MEASURING.scheduleData, SETTINGS, LAYOUT, REGIONS, emptySelection(), null)

const contextOf = (pressed: PointerPress | null, isSurfaceStanding: boolean): InputContext => ({
  document: MEASURING,
  layout: LAYOUT,
  geometry: GEOMETRY,
  regions: REGIONS,
  screen: emptyScreenSession.screen,
  selection: emptySelection(),
  zoomStep: 1.25,
  zoomMin: NOT_STORED_ZOOM_BOUNDS['S-97'],
  zoomMax: NOT_STORED_ZOOM_BOUNDS['S-98'],
  pressed,
  isTextEntryUnsettled: false,
  isSurfaceStanding,
  dualCursorFollowing: null,
  today: '2026-04-01T00:00:00',
  instantNow: '2026-04-01T00:00:00Z',
  newTaskGroupId: 'task-group-minted-outside',
  newCommentBoxId: 'comment-box-minted-outside',
  newHighlightBoxId: 'highlight-box-minted-outside',
})

const area = REGIONS.taskGroupLanes
const POINTS = [
  { what: 'the Task Group Lanes', x: area.x + area.width / 2, y: area.y + area.height / 2 },
  { what: 'the App Header', x: REGIONS.appHeader.x + 10, y: REGIONS.appHeader.y + 5 },
  { what: 'off the screen', x: -50, y: -50 },
]

const pressOf = (isStrip: boolean): PointerPress => ({
  at: { kind: 'pointer', phase: 'down', x: area.x + 5, y: area.y + 5, button: 'left', clickCount: 1, modifiers: modifiersOf(0) },
  hit: null,
  on: isStrip ? { part: 'Task Group Title Tree', entry: null, taskGroupId: MEASURING.scheduleData.taskGroups?.[0]?.id ?? '', isTaskGroupGrabStrip: true } : null,
  pressRow: 'PTD-1',
} as unknown as PointerPress)

const PRESSES = [
  { what: 'nothing pressed', press: null },
  { what: 'a press off any part', press: pressOf(false) },
  { what: 'a press on a task group grab strip', press: pressOf(true) },
]

// Why: the sixteen combinations of Ctrl, Shift, Alt and Meta, the assigned ones and the rest.
function modifiersOf(bits: number): { isCtrlPressed: boolean; isShiftPressed: boolean; isAltPressed: boolean; isMetaPressed: boolean } {
  return { isCtrlPressed: (bits & 1) !== 0, isShiftPressed: (bits & 2) !== 0, isAltPressed: (bits & 4) !== 0, isMetaPressed: (bits & 8) !== 0 }
}

// Spec: SCN-128, MK-10, PTD-1
describe('CR-899 / IMPS-2079 -- the wheel default is decided without translating the wheel', () => {
  it('premise: IMPS-2079 stands in the manuscript', () => {
    expect(SPEC).toContain('| IMPS-2079 | ホイールの既定動作を翻訳せずに決める |')
  })

  // Why: IMPS-2093 translates the wheel over the App Header too; alone the case takes 14 s (6.7 s before), so the 15 s default breaks under load.
  it('every modifier, place, press and turn answers as commandFromInput answers (SCN-128, MK-10)', { timeout: 60_000 }, () => {
    let stopped = 0
    let kept = 0
    for (const point of POINTS) {
      for (const { what, press } of PRESSES) {
        for (const isSurfaceStanding of [false, true]) {
          for (let bits = 0; bits < 16; bits += 1) {
            for (const scrollPx of [{ x: 0, y: 80 }, { x: 0, y: 0 }, { x: 90, y: 0 }]) {
              for (const notches of [1, -1]) {
                const input = { kind: 'wheel' as const, x: point.x, y: point.y, modifiers: modifiersOf(bits), notches, scrollPx }
                const context = contextOf(press, isSurfaceStanding)
                const translated = commandFromInput(input, context).isBrowserDefaultStopped
                expect(isWheelBrowserDefaultStopped(input, context), `${point.what}, ${what}, surface ${String(isSurfaceStanding)}, mods ${String(bits)}, ${JSON.stringify(scrollPx)}`).toBe(translated)
                if (translated) stopped += 1
                else kept += 1
              }
            }
          }
        }
      }
    }
    expect(stopped, 'premise: some wheels stop the default').toBeGreaterThan(100)
    expect(kept, 'premise: some wheels keep it').toBeGreaterThan(100)
  })
})
