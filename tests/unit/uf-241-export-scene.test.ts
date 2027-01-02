// File: uf-241-export-scene.test: UF-241 spec-only tests: the export picture (FR-080) is built from the same reading as the screen, leaves out the tool surfaces (EP-11) and the operation state (EP-12), carries the watermark only while the screen shows it (WM-1, WM-2), tells the stack safety cap stop by value (ST-7), and, while the fit span is fixed, is the span picture of IX-12 / IX-13 that no window or zoom changes.

import { describe, expect, it, vi } from 'vitest'

// Trap: frame-loop.ts is evaluated before export-scene.ts and frame-run.ts; the other order leaves cycle constants undefined.
import '../../src/framework/single-html-shell/frame-loop'
import type { FrameEnvironment, FrameLoopParts } from '../../src/framework/single-html-shell/frame-loop'
import { exportScene } from '../../src/framework/single-html-shell/export-scene'
import {
  beneathAndMarqueeOverlayShowerOf,
  frameValuesHoldOf,
  owedOnNextFrameHoldOf,
  runFrame,
  shownTooltipAndNotificationsHoldOf,
} from '../../src/framework/single-html-shell/frame-run'
import { drawnPictureHoldOf, type PictureInputs } from '../../src/framework/single-html-shell/drawn-picture-hold'
import type { Document } from '../../src/entity/document-model/document/document'
import { SETTINGS_CONSTANTS } from '../../src/entity/document-model/document-settings/document-settings'
import type { ScreenRegions } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { emptyScreenSession, type ScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { iso, sceneOf, taskOf, type Loose, type SceneSpec } from './cr-631-scene'
import { settingNumber } from '../fixtures/setting-number'

const DOCUMENT: Document = sceneOf(null).context.document

// Why: one more task than the S-89 safety cap, all on the same days in one task group, so the stack reaches the cap.
const PILED: SceneSpec = {
  groups: [['pile', null]],
  tasks: Array.from({ length: SETTINGS_CONSTANTS.stackSafetyCap + 1 }, (_unused, at) => [taskOf(at + 1, 0, 5, null), 'pile'] as const),
}
const PILED_DOCUMENT: Document = sceneOf(null, undefined, false, PILED).context.document

const FIXED_SPAN_DOCUMENT: Document = {
  ...DOCUMENT,
  documentSettings: { ...DOCUMENT.documentSettings, fitDayRange: { type: 'fixed', firstDay: iso(0), lastDay: iso(69) } },
} as unknown as Document

const SETTLED: FrameEnvironment = { width: 1600, height: 700, appHeaderHeight: 56, scrollbarThickness: 8 }
const OTHER_WINDOW: FrameEnvironment = { ...SETTLED, width: 1100, height: 900 }

const WATERMARK = { openedBy: 'opener-name', stampedAt: '2026-12-03T09:30:00Z' }

const SHOWN_PALETTE_SESSION: ScreenSession = emptyScreenSession
const HIDDEN_WATERMARK_SESSION: ScreenSession = {
  ...emptyScreenSession,
  screen: { ...emptyScreenSession.screen, currentWatermarkDisplayState: { kind: 'hidden' } },
}
const SELECTED_SESSION: ScreenSession = {
  ...emptyScreenSession,
  selection: {
    ...emptyScreenSession.selection,
    currentSelectionState: { kind: 'objectsSelected', selectedObjects: { items: [{ kind: 'task', uid: 1 }], isOrdered: true } },
  },
} as unknown as ScreenSession
const DUAL_CURSOR_SESSION: ScreenSession = {
  ...emptyScreenSession,
  screen: {
    ...emptyScreenSession.screen,
    currentDualCursorModeState: { kind: 'on', dualCursor: { cursorADate: iso(10), cursorBDate: iso(20) }, child: { kind: 'placingCursorA' } },
  },
}

interface RigOptions {
  readonly document?: Document
  readonly environment?: FrameEnvironment
  readonly session?: ScreenSession
  readonly settled?: boolean
  readonly heldDayWidthPx?: number
}

interface Rig {
  readonly parts: FrameLoopParts
  readonly viewSettingsOnce: ReturnType<typeof vi.fn>
  readonly watermarkAskedWith: ScreenSession[]
  readonly drawnPictureAt: ReturnType<typeof vi.fn>
}

// Why: the holders the frame and the export read are the shipped ones; what lies beyond this unit is a stub.
const rigOf = (options: RigOptions = {}): Rig => {
  const document = options.document ?? DOCUMENT
  const environment = options.environment ?? SETTLED
  const session = options.session ?? emptyScreenSession
  const watermarkAskedWith: ScreenSession[] = []
  const viewSettingsOnce = vi.fn((_held: Document, stored: Loose) => ({
    settings: options.heldDayWidthPx === undefined ? stored : { ...stored, dayWidthPx: options.heldDayWidthPx },
    isAtStoredZoom: options.heldDayWidthPx === undefined,
  }))
  const realDrawnPictureAt = drawnPictureHoldOf()
  const drawnPictureAt = vi.fn((inputs: PictureInputs) => realDrawnPictureAt(inputs))
  const frameValues = frameValuesHoldOf()
  const parts: Loose = {
    screen: undefined,
    isSizeSettled: () => options.settled ?? true,
    readSession: () => session,
    readEnvironment: () => environment,
    readValues: () => frameValues.read(),
    readHeld: () => ({ document, history: { done: [], undone: [] } }),
    sendToSession: vi.fn(),
    raiseNotification: vi.fn(),
    writeDocument: vi.fn(),
    collectInputContext: vi.fn(),
    frameValues,
    owedOnNextFrame: owedOnNextFrameHoldOf(),
    shownTooltipAndNotifications: shownTooltipAndNotificationsHoldOf(),
    pointerPress: { previewDocument: () => null, heldPropertiesPanelWidthPx: () => null, pressed: () => null },
    underPointer: {
      hintHolder: () => null, grab: () => null, pointerAt: () => null, iconUnderPointer: () => null, part: () => null, iconRow: () => null,
    },
    shownTasks: { followFrame: vi.fn(), appliedTables: () => [], shownSet: () => null, writeViews: vi.fn() },
    grabCarry: { scrolledView: (view: unknown) => view, readingAt: () => null },
    heldViewPlace: { viewSettingsOnce },
    delayDiagnosis: { isShown: () => false },
    windows: { readings: () => ({}), report: () => null, takeTypedInput: () => null, fixTablesNow: vi.fn(), searchWindow: () => null },
    documentFileFlow: { readFileSaved: () => ({ fileSavedAt: null, fileSavedByteLength: null }) },
    parentTasks: { familiesFor: () => null, readings: () => ({}) },
    owedJump: { land: () => false, rippleOf: () => null },
    palettePlace: { corner: () => null },
    watermark: {
      shownIn: (asked: ScreenSession) => {
        watermarkAskedWith.push(asked)
        return asked.screen.currentWatermarkDisplayState.kind === 'shown' ? WATERMARK : null
      },
    },
    interactionRecorder: { appendRecordedLine: vi.fn() },
    fieldFocusRetries: { focusWantedField: vi.fn() },
    followPanelFace: vi.fn(),
    tellNewCapStop: vi.fn(),
    followTimedNotifications: vi.fn(),
    zoomEntranceEndsAt: vi.fn(() => ({})),
    readPointerRestedMs: () => 0,
    readHintTargetDwellMs: () => 0,
    drawnPictureAt,
    beneathPicture: vi.fn(() => ''),
    showBeneathAndMarqueeOverlay: beneathAndMarqueeOverlayShowerOf({ showBeneathPicture: vi.fn(), showMarqueeOverlaySvg: vi.fn() }),
  }
  return { parts: parts as unknown as FrameLoopParts, viewSettingsOnce, watermarkAskedWith, drawnPictureAt }
}

const sceneOfRig = (rig: Rig): NonNullable<ReturnType<typeof exportScene>> => {
  const scene = exportScene(rig.parts)
  if (scene === null) throw new Error('the export built no scene')
  return scene
}

// Spec: UF-241, BO-1
describe('exportScene: no picture before the size of the screen is settled', () => {
  it('UF-241: before the size of the screen is settled, no export scene is built', () => {
    expect(exportScene(rigOf({ settled: false }).parts)).toBeNull()
  })

  it('UF-241: once the size is settled, an export scene with an SVG picture is built', () => {
    expect(sceneOfRig(rigOf()).svg).toMatch(/^<svg[\s>]/)
  })
})

// Spec: UF-241, FR-080, IX-4, IMPS-949
describe('exportScene without a fixed span: the picture is built from the reading the screen is drawn with', () => {
  it('FR-080: the export regions are the regions the frame draws the screen with', () => {
    const rig = rigOf()
    runFrame(rig.parts)
    const screenRegions = (rig.drawnPictureAt.mock.calls[0]?.[0] as PictureInputs).regions
    expect(sceneOfRig(rig).regions).toEqual(screenRegions)
  })

  it('FR-080: the export settings carry the held zoom the screen is showing, not the stored one', () => {
    const rig = rigOf({ heldDayWidthPx: 33 })
    expect(sceneOfRig(rig).settings.dayWidthPx).toBe(33)
    expect(rig.viewSettingsOnce).toHaveBeenCalled()
  })

  it('IX-4: the export regions follow the width of the screen, which the exporter later shrinks to S-81', () => {
    expect(sceneOfRig(rigOf()).regions.appHeader.width).toBe(SETTLED.width)
    expect(sceneOfRig(rigOf({ environment: OTHER_WINDOW })).regions.appHeader.width).toBe(OTHER_WINDOW.width)
  })
})

// Spec: UF-241, FR-080, EP-11, EP-12, EP-8
describe('exportScene: the tool surfaces and the operation state are not drawn', () => {
  it('EP-11: a Command Palette shown on the screen is treated as closed in the export', () => {
    expect(SHOWN_PALETTE_SESSION.screen.currentPaletteDisplayState.kind).toBe('shown')
    expect(sceneOfRig(rigOf({ session: SHOWN_PALETTE_SESSION })).screenView.commandPalette).toBeNull()
  })

  it('EP-12: the export screen view stands no tooltip, as it reads no pointer', () => {
    expect(sceneOfRig(rigOf()).screenView.tooltips).toEqual([])
  })

  it('EP-8: with objects selected on the screen, the export screen view shows no Properties Panel', () => {
    expect(sceneOfRig(rigOf({ session: SELECTED_SESSION })).screenView.propertiesPanel).toBeNull()
  })

  it('EP-12: a selection on the screen leaves the exported picture unchanged', () => {
    const plain = sceneOfRig(rigOf()).svg
    expect(sceneOfRig(rigOf({ session: SELECTED_SESSION })).svg).toBe(plain)
  })
})

// Spec: UF-241, WM-1, WM-2, FR-080, IMPS-870
describe('exportScene: the watermark (who opened, when) rides on the picture only while the screen shows it', () => {
  it('WM-1: while the watermark is shown, the exported picture carries who opened the document and when', () => {
    const svg = sceneOfRig(rigOf()).svg
    expect(svg).toContain(WATERMARK.openedBy)
    expect(svg).toContain(WATERMARK.stampedAt)
  })

  it('WM-2: a watermark hidden on the screen is left off the exported picture', () => {
    const rig = rigOf({ session: HIDDEN_WATERMARK_SESSION })
    const svg = sceneOfRig(rig).svg
    expect(rig.watermarkAskedWith).toContain(HIDDEN_WATERMARK_SESSION)
    expect(svg).not.toContain(WATERMARK.openedBy)
    expect(svg).not.toContain(WATERMARK.stampedAt)
  })
})

// Spec: UF-241, ST-7, FR-080, S-89
describe('exportScene: the stack safety cap stop is told by value', () => {
  it('ST-7: a task group whose stack reaches the S-89 cap is named as the cap stop of the export', () => {
    expect(sceneOfRig(rigOf({ document: PILED_DOCUMENT })).capStopTaskGroupId).toBe('pile')
  })

  it('ST-7: with no stack at the cap, the export names no cap stop', () => {
    expect(sceneOfRig(rigOf()).capStopTaskGroupId).toBeNull()
  })
})

// Spec: UF-241, IX-12, IX-13, IX-16, FX-1, FX-2
describe('exportScene with a fixed span: the span picture no window, zoom or screen state changes', () => {
  it('IX-13: the span picture is laid out at the S-81 width, not the width of the window', () => {
    const regions: ScreenRegions = sceneOfRig(rigOf({ document: FIXED_SPAN_DOCUMENT })).regions
    expect(regions.appHeader.width).toBe(SETTINGS_CONSTANTS.exportCanvasSizePx.width)
  })

  it('IX-12: the same document gives the same span picture in another window size and at another held zoom', () => {
    const first = sceneOfRig(rigOf({ document: FIXED_SPAN_DOCUMENT }))
    const other = sceneOfRig(rigOf({ document: FIXED_SPAN_DOCUMENT, environment: OTHER_WINDOW, heldDayWidthPx: 33 }))
    expect(other.svg).toBe(first.svg)
    expect(other.regions).toEqual(first.regions)
  })

  it('IX-13: the span from S-518 to S-519 fills the Task Group Lanes width', () => {
    const scene = sceneOfRig(rigOf({ document: FIXED_SPAN_DOCUMENT }))
    const days = 70
    expect(scene.settings.dayWidthPx! * days).toBeCloseTo(scene.regions.taskGroupLanes.width, 6)
  })

  it('IX-16: a Dual Cursor on the screen leaves the span picture unchanged', () => {
    const plain = sceneOfRig(rigOf({ document: FIXED_SPAN_DOCUMENT })).svg
    expect(sceneOfRig(rigOf({ document: FIXED_SPAN_DOCUMENT, session: DUAL_CURSOR_SESSION })).svg).toBe(plain)
  })
})

// Why: readings of a screen where DFC-3594 was seen -- the band at devicePixelRatio 1.5, 1 and 0.8 and under a 24px host
// font, the bar of an overlay host, of CI's Chromium, of Windows Chrome, of Edge at a lowered zoom and at OS 175 %.
const MEASURED_BANDS: readonly number[] = [28.67, 29, 29.24, 40.2]
const MEASURED_BARS: readonly number[] = [0, 8, 8.5, 15, 30]
const MEASURED_GRIDS: readonly (number | undefined)[] = [undefined, 4000]

// Spec: UF-241, IX-13, IX-15, S-655, S-656, LF-16, IMPS-1759, IMPS-2084
describe('exportScene with a fixed span: no reading of the screen enters the span picture (CR-929)', () => {
  const S_655 = settingNumber('S-655')
  const S_656 = settingNumber('S-656')
  const S_56 = settingNumber('S-56')
  const environments: readonly FrameEnvironment[] = MEASURED_BANDS.flatMap((appHeaderHeight) =>
    MEASURED_BARS.flatMap((scrollbarThickness) =>
      MEASURED_GRIDS.map((taskGroupControlsHeightPx) => ({
        ...SETTLED,
        appHeaderHeight,
        scrollbarThickness,
        ...(taskGroupControlsHeightPx === undefined ? {} : { taskGroupControlsHeightPx }),
      })),
    ),
  )

  it('CR-929 case 1, IX-13: every measured band, bar and grid height gives the same span picture, regions and layout alike', () => {
    const first = sceneOfRig(rigOf({ document: FIXED_SPAN_DOCUMENT }))
    for (const environment of environments) {
      const scene = sceneOfRig(rigOf({ document: FIXED_SPAN_DOCUMENT, environment }))
      expect(scene.regions, JSON.stringify(environment)).toEqual(first.regions)
      expect(scene.settings, JSON.stringify(environment)).toEqual(first.settings)
      // Why: the layout rides into the picture whole, so one SVG text stands for the layout's every position.
      expect(scene.svg === first.svg, JSON.stringify(environment)).toBe(true)
    }
  })

  it('CR-929 case 1, S-655: the App Header band of the span picture is S-655 high, whatever the screen measured', () => {
    for (const appHeaderHeight of MEASURED_BANDS) {
      const regions = sceneOfRig(rigOf({ document: FIXED_SPAN_DOCUMENT, environment: { ...SETTLED, appHeaderHeight } })).regions
      expect(regions.appHeader.height).toBe(S_655)
      expect(regions.scheduleCanvas.y).toBe(S_655)
    }
  })

  it('CR-929 case 1, S-656: the Task Group Lanes end S-56 and the S-656 strip short of the S-81 width, whatever bar the screen measured', () => {
    for (const scrollbarThickness of MEASURED_BARS) {
      const lanes = sceneOfRig(rigOf({ document: FIXED_SPAN_DOCUMENT, environment: { ...SETTLED, scrollbarThickness } })).regions.taskGroupLanes
      expect(lanes.x + lanes.width).toBe(SETTINGS_CONSTANTS.exportCanvasSizePx.width - S_56 - S_656)
    }
  })

  it('CR-929 case 2, IMPS-1759: without a fixed span, the picture still follows the band the screen measured', () => {
    const low = sceneOfRig(rigOf({ environment: { ...SETTLED, appHeaderHeight: 28.67 } }))
    const high = sceneOfRig(rigOf({ environment: { ...SETTLED, appHeaderHeight: 40.2 } }))
    expect(low.regions.appHeader.height).toBe(28.67)
    expect(high.regions.appHeader.height).toBe(40.2)
    expect(high.regions).not.toEqual(low.regions)
  })

  it('CR-929 case 2, IMPS-2084: without a fixed span, the picture still follows the bar the screen measured', () => {
    const thin = sceneOfRig(rigOf({ environment: { ...SETTLED, scrollbarThickness: 8 } })).regions.taskGroupLanes
    const thick = sceneOfRig(rigOf({ environment: { ...SETTLED, scrollbarThickness: 15 } })).regions.taskGroupLanes
    expect(thin.width - thick.width).toBe(7)
  })
})
