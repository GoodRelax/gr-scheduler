// File: uf-240-frame-run.test: UF-240 spec-only tests: one frame runs on a trigger of table T-078 once the size is settled (BO-1), lays the picture of table T-068 out once and hands the drawers that one reading (ScreenViewReadings), and pays what it owes the next frame (the view place to show, HF-17; the focus).

import { afterEach, describe, expect, it, vi } from 'vitest'

// Why: the reading handed to the screen view and the layouts computed are watched at the real functions, which still run.
const seen = vi.hoisted(() => ({ readings: [] as unknown[], layouts: 0, receiveInput: vi.fn() }))

vi.mock('../../src/adapter/screen-renderer/screen-renderer', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../src/adapter/screen-renderer/screen-renderer')>()
  return {
    ...original,
    screenViewFromRegions: (...args: Parameters<typeof original.screenViewFromRegions>) => {
      seen.readings.push(args[5])
      return original.screenViewFromRegions(...args)
    },
  }
})

vi.mock('../../src/entity/layout-engine/schedule-layout/schedule-layout', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../src/entity/layout-engine/schedule-layout/schedule-layout')>()
  return {
    ...original,
    // Why: the frame lays the document out through documentLayoutOf and moves it to the view place (IMPS-2051).
    documentLayoutOf: (...args: Parameters<typeof original.documentLayoutOf>) => {
      seen.layouts += 1
      return original.documentLayoutOf(...args)
    },
  }
})

// Why: what an input does is beyond this unit (UF-235); only its order against the frame is watched here.
vi.mock('../../src/framework/single-html-shell/input-reception', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../src/framework/single-html-shell/input-reception')>(),
  receiveInput: seen.receiveInput,
}))

// Trap: frame-loop.ts is evaluated before frame-run.ts; the other order leaves cycle constants undefined.
import { frameLoop, type FrameEnvironment, type FrameLoopParts } from '../../src/framework/single-html-shell/frame-loop'
import {
  ask,
  beneathAndMarqueeOverlayShowerOf,
  drawReplacedDocument,
  frameValuesHoldOf,
  isSizeSettled,
  owedOnNextFrameHoldOf,
  receiveInputOnDrawnDocument,
  runFrame,
  shownTooltipAndNotificationsHoldOf,
} from '../../src/framework/single-html-shell/frame-run'
import { keptParentTasksHoldOf, refusedMergeItemsHoldOf, refusedSlopeLimitHoldOf, tooDeepTaskGroupHoldOf } from '../../src/framework/single-html-shell/document-write-gate'
import { drawnPictureHoldOf, type DrawnPicture, type PictureInputs } from '../../src/framework/single-html-shell/drawn-picture-hold'
import { SEARCH_WORD_ROW } from '../../src/framework/single-html-shell/input-context-collection'
import type { ScreenSurface, ScreenViewReadings } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import type { LayoutInView } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import type { ScreenRegions } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { emptyScreenSession, type SessionEvent } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { NO_MODS, pointerOf } from './cr-541-stage'
import { sceneOf, taskOf, type Loose, type SceneSpec } from './cr-631-scene'
import type { HumanInput } from '../../src/adapter/input-command-translator/input-command-translator'

// Why: forty root task groups, one task each, so the last one lies below the drawn task group area.
const TALL: SceneSpec = {
  groups: Array.from({ length: 40 }, (_unused, at) => [`g${at}`, null] as const),
  tasks: Array.from({ length: 40 }, (_unused, at) => [taskOf(at + 1, at, at + 5, null), `g${at}`] as const),
}
const FAR_TASK_GROUP = 'g39'

const DOCUMENT: Document = sceneOf(null).context.document
const TALL_DOCUMENT: Document = sceneOf(null, undefined, false, TALL).context.document

const SETTLED: FrameEnvironment = { width: 1600, height: 700, appHeaderHeight: 56, scrollbarThickness: 8 }
const UNSETTLED: FrameEnvironment = { ...SETTLED, width: 0, height: 0 }
// Why: the picture beneath is beyond this unit; one piece stands for it.
const BENEATH = { head: '<svg>', pieces: [{ key: 'beneath', layer: 'ZO-1', space: 'document', clip: 'lanes', svg: '<g id="beneath"/>' }] }

interface RigOptions {
  readonly document?: Document
  readonly screen?: boolean
}

interface Rig {
  readonly parts: FrameLoopParts
  readonly order: string[]
  readonly sent: SessionEvent[]
  readonly drawnPictureAt: ReturnType<typeof vi.fn>
  readonly beneathPicture: ReturnType<typeof vi.fn>
  readonly showBeneathPicture: ReturnType<typeof vi.fn>
  readonly showScreenView: ReturnType<typeof vi.fn>
  readonly focusPropertyField: ReturnType<typeof vi.fn>
  readonly writeDocument: ReturnType<typeof vi.fn>
  readonly owedOnNextFrame: ReturnType<typeof owedOnNextFrameHoldOf>
}

// Why: the holders runFrame reads its own values from are the shipped ones; what lies beyond this unit is a stub.
const rigOf = (options: RigOptions = {}): Rig => {
  seen.readings.length = 0
  seen.layouts = 0
  const document = options.document ?? DOCUMENT
  const order: string[] = []
  const sent: SessionEvent[] = []
  const realDrawnPictureAt = drawnPictureHoldOf()
  const drawnPictureAt = vi.fn((inputs: PictureInputs): DrawnPicture => {
    order.push('layout')
    return realDrawnPictureAt(inputs)
  })
  const beneathPicture = vi.fn(() => ({ picture: BENEATH, shift: { x: 0, y: 0 } }))
  const showBeneathPicture = vi.fn(() => { order.push('showBeneathPicture') })
  const showScreenView = vi.fn(() => { order.push('showScreenView') })
  const focusPropertyField = vi.fn((row: string) => { order.push(`focus ${row}`) })
  const writeDocument = vi.fn(() => { order.push('writeDocument') })
  const frameValues = frameValuesHoldOf()
  const owedOnNextFrame = owedOnNextFrameHoldOf()
  const shownTooltipAndNotifications = shownTooltipAndNotificationsHoldOf()
  const screen = options.screen === true
    ? {
        surface: {
          showScreenView,
          readFieldCommit: () => null,
          readFieldEditPhaseChanges: () => [],
          readScreenPartAt: () => null,
        } as unknown as ScreenSurface,
        language: 'en',
        focusPropertyField,
      }
    : undefined
  const parts: Loose = {
    screen,
    readSession: () => emptyScreenSession,
    readEnvironment: () => SETTLED,
    readValues: () => frameValues.read(),
    readHeld: () => ({ document, history: { done: [], undone: [] } }),
    sendToSession: (event: SessionEvent) => { sent.push(event) },
    raiseNotification: vi.fn(),
    refusedSlopeLimit: refusedSlopeLimitHoldOf(),
    refusedMergeItems: refusedMergeItemsHoldOf(),
    tooDeepTaskGroup: tooDeepTaskGroupHoldOf(),
    keptParentTasks: keptParentTasksHoldOf(),
    writeDocument,
    collectInputContext: vi.fn(),
    frameValues,
    owedOnNextFrame,
    shownTooltipAndNotifications,
    readRelayAddressHeld: () => '',
    readRelayPageAddressTold: () => null,
    pointerPress: { previewDocument: () => null, heldPropertiesPanelWidthPx: () => null, pressed: () => null, holdScrollbarsShown: () => undefined },
    underPointer: {
      hintHolder: () => null, grab: () => null, pointerAt: () => null, iconUnderPointer: () => null, part: () => null, iconRow: () => null,
    },
    shownTasks: { followFrame: vi.fn(), appliedTables: () => [], shownSet: () => null, writeViews: vi.fn() },
    grabCarry: { scrolledView: (view: unknown) => view, readingAt: () => null },
    heldViewPlace: { viewSettingsOnce: (_held: Document, stored: unknown) => ({ settings: stored, isAtStoredZoom: true }) },
    delayDiagnosis: { isShown: () => false },
    windows: { readings: () => ({}), report: () => null, takeTypedInput: () => null, fixTablesNow: vi.fn() },
    documentFileFlow: { readFileSaved: () => ({ fileSavedAt: null, fileSavedByteLength: null }), readUnusableMspdiValue: () => null, readLoopTaskNames: () => null, readRefusedTaskGroupIds: () => new Map() },
    parentTasks: { familiesFor: () => null, readings: () => ({}) },
    owedJump: { land: () => false, rippleOf: () => null },
    palettePlace: { corner: () => null, isAtDefaultCorner: () => true },
    watermark: { shownIn: () => null },
    interactionRecorder: { appendRecordedLine: vi.fn() },
    fieldFocusRetries: { focusWantedField: vi.fn() },
    followPanelFace: vi.fn(),
    tellNewCapStop: vi.fn(),
    followTimedNotifications: vi.fn(),
    zoomEntranceEndsAt: vi.fn(() => ({})),
    readPointerRestedMs: () => 0,
    readHintTargetDwellMs: () => 0,
    drawnPictureAt,
    beneathPicture,
    showBeneathAndMarqueeOverlay: beneathAndMarqueeOverlayShowerOf({ showBeneathPicture, showMarqueeOverlaySvg: vi.fn() }),
  }
  return {
    parts: parts as unknown as FrameLoopParts,
    order, sent, drawnPictureAt, beneathPicture, showBeneathPicture, showScreenView, focusPropertyField, writeDocument, owedOnNextFrame,
  }
}

const pictureOf = (rig: Rig): DrawnPicture => rig.drawnPictureAt.mock.results[0]?.value as DrawnPicture
const regionsAskedOf = (rig: Rig): ScreenRegions => (rig.drawnPictureAt.mock.calls[0]?.[0] as PictureInputs).regions
const readingOf = (): ScreenViewReadings => seen.readings[0] as ScreenViewReadings
const idsOf = (layout: LayoutInView): string[] => layout.taskGroups.map((taskGroup) => taskGroup.taskGroupId)

const realRaf = (globalThis as Loose)['requestAnimationFrame']
afterEach(() => {
  if (realRaf === undefined) delete (globalThis as Loose)['requestAnimationFrame']
  else (globalThis as Loose)['requestAnimationFrame'] = realRaf
})

// Spec: UF-240, BO-1, NFR-011
describe('isSizeSettled: nothing is drawn before the size of the screen is settled', () => {
  it('BO-1: a screen with a width and a height is settled', () => {
    expect(isSizeSettled(SETTLED)).toBe(true)
  })

  it('BO-1: a screen with no width or no height is not settled', () => {
    expect(isSizeSettled(UNSETTLED)).toBe(false)
    expect(isSizeSettled({ ...SETTLED, width: 0 })).toBe(false)
    expect(isSizeSettled({ ...SETTLED, height: 0 })).toBe(false)
  })

  it('BO-1: a frame loop started before the size is settled draws not one picture until the size settles', () => {
    ;(globalThis as Loose)['requestAnimationFrame'] = undefined
    const showBeneathPicture = vi.fn()
    const loop = frameLoop({ showBeneathPicture, showMarqueeOverlaySvg: vi.fn() }, DOCUMENT, UNSETTLED)
    expect(showBeneathPicture).not.toHaveBeenCalled()
    loop.resize(SETTLED)
    expect(showBeneathPicture).toHaveBeenCalledTimes(1)
  })
})

// Spec: UF-240, CP-25, T-068, LY-5, NFR-002, NFR-003, BO-4
describe('runFrame: one frame lays the picture out once and hands every drawer that one reading', () => {
  it('CP-25: one frame computes the layout once', () => {
    const rig = rigOf({ screen: true })
    runFrame(rig.parts)
    expect(rig.drawnPictureAt).toHaveBeenCalledTimes(1)
    expect(seen.layouts).toBe(1)
  })

  it('CP-25: the layout and regions handed to the picture drawer are the ones the frame computed', () => {
    const rig = rigOf({ screen: true })
    runFrame(rig.parts)
    const picture = pictureOf(rig)
    const beneath = rig.beneathPicture.mock.calls[0] as unknown[]
    expect(beneath[3]).toBe(picture.layout)
    expect(beneath[4]).toBe(picture.geometry)
    expect(beneath[5]).toBe(regionsAskedOf(rig))
  })

  it('LY-5: the frame values kept for the next input are the same layout, geometry and regions the drawers got', () => {
    const rig = rigOf({ screen: true })
    runFrame(rig.parts)
    const held = rig.parts.frameValues.read()
    expect(held?.layout).toBe(pictureOf(rig).layout)
    expect(held?.geometry).toBe(pictureOf(rig).geometry)
    expect(held?.regions).toBe(regionsAskedOf(rig))
  })

  it('UF-240: the screen view is built once, from one reading of the same layout the picture drawer got', () => {
    const rig = rigOf({ screen: true })
    runFrame(rig.parts)
    expect(rig.showScreenView).toHaveBeenCalledTimes(1)
    expect(seen.readings).toHaveLength(1)
    const layout = pictureOf(rig).layout
    expect(readingOf().placedTaskGroups).toBe(layout.taskGroups)
    expect(readingOf().placedTaskGroupIds).toEqual(idsOf(layout))
    expect(readingOf().taskGroupPanelDrawnWidth).toBe(regionsAskedOf(rig).taskGroupPanel.width)
    expect(rig.order.indexOf('layout')).toBeLessThan(rig.order.indexOf('showBeneathPicture'))
    expect(rig.order.indexOf('showBeneathPicture')).toBeLessThan(rig.order.indexOf('showScreenView'))
  })

  it('T-068: the task groups the layout placed are laid in tree order, parent before its children', () => {
    const rig = rigOf({ screen: true })
    runFrame(rig.parts)
    expect(idsOf(pictureOf(rig).layout)).toEqual(['top', 'mid', 'low'])
  })

  it('UF-240: with no screen wired, the frame still draws the picture once and shows no screen view', () => {
    const rig = rigOf()
    runFrame(rig.parts)
    expect(rig.drawnPictureAt).toHaveBeenCalledTimes(1)
    expect(rig.showBeneathPicture).toHaveBeenCalledTimes(1)
    expect(rig.showScreenView).not.toHaveBeenCalled()
  })

  it('NFR-003: two frames with nothing changed hand the drawers the same layout, not a second one', () => {
    const rig = rigOf({ screen: true })
    runFrame(rig.parts)
    runFrame(rig.parts)
    const first = rig.drawnPictureAt.mock.results[0]?.value as DrawnPicture
    const second = rig.drawnPictureAt.mock.results[1]?.value as DrawnPicture
    expect(second.layout).toBe(first.layout)
    expect(seen.layouts).toBe(1)
  })
})

// Spec: UF-240, HF-17, OP-10
describe('runFrame: the view place owed to the next frame is written once', () => {
  it('HF-17: an owed task group that is not drawn moves the view place to it, written once', () => {
    ;(globalThis as Loose)['requestAnimationFrame'] = undefined
    const rig = rigOf({ document: TALL_DOCUMENT })
    rig.owedOnNextFrame.oweSight(FAR_TASK_GROUP)
    runFrame(rig.parts)
    expect(rig.writeDocument).toHaveBeenCalledTimes(1)
    const [commands] = rig.writeDocument.mock.calls[0] as [readonly Loose[]]
    expect(commands).toHaveLength(1)
    expect(commands[0]?.['type']).toBe('editDocumentSettings')
    const set = commands[0]?.['set'] as Loose
    expect((set['scrollPosition'] as Loose)['topEdgeTaskGroupId']).toBe(FAR_TASK_GROUP)
  })

  it('HF-17: the frame that writes the view place draws once, after the write, and owes nothing more', () => {
    ;(globalThis as Loose)['requestAnimationFrame'] = undefined
    const rig = rigOf({ document: TALL_DOCUMENT })
    rig.owedOnNextFrame.oweSight(FAR_TASK_GROUP)
    runFrame(rig.parts)
    expect(rig.showBeneathPicture).toHaveBeenCalledTimes(1)
    expect(rig.order.indexOf('writeDocument')).toBeLessThan(rig.order.indexOf('showBeneathPicture'))
    runFrame(rig.parts)
    expect(rig.writeDocument).toHaveBeenCalledTimes(1)
  })

  it('HF-17: an owed task group that is already drawn writes no view place', () => {
    const rig = rigOf()
    rig.owedOnNextFrame.oweSight('top')
    runFrame(rig.parts)
    expect(rig.writeDocument).not.toHaveBeenCalled()
    expect(rig.showBeneathPicture).toHaveBeenCalledTimes(1)
  })
})

// Spec: UF-240
describe('runFrame: the focus owed to the next frame is placed once, after the screen view is shown', () => {
  it('UF-240: an owed search word focus goes to the search word field after the screen view is shown', () => {
    const rig = rigOf({ screen: true })
    rig.owedOnNextFrame.oweSearchWordFocus()
    runFrame(rig.parts)
    expect(rig.focusPropertyField).toHaveBeenCalledWith(SEARCH_WORD_ROW)
    expect(rig.order.indexOf('showScreenView')).toBeLessThan(rig.order.indexOf(`focus ${SEARCH_WORD_ROW}`))
  })

  it('UF-240: the owed focus is paid once; the next frame does not focus the field again', () => {
    const rig = rigOf({ screen: true })
    rig.owedOnNextFrame.oweSearchWordFocus()
    runFrame(rig.parts)
    runFrame(rig.parts)
    expect(rig.focusPropertyField).toHaveBeenCalledTimes(1)
  })

  it('UF-240: with no focus owed, the frame focuses no field', () => {
    const rig = rigOf({ screen: true })
    runFrame(rig.parts)
    expect(rig.focusPropertyField).not.toHaveBeenCalled()
  })
})

// Spec: UF-240, T-078, NFR-010
describe('ask: a frame is run when one is asked for, and only one while it is owed', () => {
  it('T-078: with no animation frame to wait for, an ask runs the frame at once', () => {
    ;(globalThis as Loose)['requestAnimationFrame'] = undefined
    const rig = rigOf()
    ask(rig.parts)
    expect(rig.showBeneathPicture).toHaveBeenCalledTimes(1)
    expect(rig.parts.frameValues.isOwed()).toBe(false)
  })

  it('T-078: an ask waits for the next animation frame and then runs one frame', () => {
    const waiting: (() => void)[] = []
    ;(globalThis as Loose)['requestAnimationFrame'] = (callback: () => void): number => waiting.push(callback)
    const rig = rigOf()
    ask(rig.parts)
    expect(rig.showBeneathPicture).not.toHaveBeenCalled()
    expect(rig.parts.frameValues.isOwed()).toBe(true)
    waiting.splice(0).forEach((callback) => callback())
    expect(rig.showBeneathPicture).toHaveBeenCalledTimes(1)
    expect(rig.parts.frameValues.isOwed()).toBe(false)
  })

  it('NFR-010: several asks before the frame runs owe one frame, not one each', () => {
    const waiting: (() => void)[] = []
    ;(globalThis as Loose)['requestAnimationFrame'] = (callback: () => void): number => waiting.push(callback)
    const rig = rigOf()
    ask(rig.parts)
    ask(rig.parts)
    ask(rig.parts)
    expect(waiting).toHaveLength(1)
    waiting.splice(0).forEach((callback) => callback())
    expect(rig.drawnPictureAt).toHaveBeenCalledTimes(1)
    expect(rig.showBeneathPicture).toHaveBeenCalledTimes(1)
  })

  it('T-078: once the asked frame has run, a new ask owes a new frame', () => {
    const waiting: (() => void)[] = []
    ;(globalThis as Loose)['requestAnimationFrame'] = (callback: () => void): number => waiting.push(callback)
    const rig = rigOf()
    ask(rig.parts)
    waiting.splice(0).forEach((callback) => callback())
    ask(rig.parts)
    expect(waiting).toHaveLength(1)
  })
})

// Spec: T-230, CR-999
describe('receiveInputOnDrawnDocument, drawReplacedDocument: a document just opened is drawn before it takes an input', () => {
  const WHEEL: HumanInput = { kind: 'wheel', modifiers: NO_MODS, notches: 1, scrollPx: { x: 0, y: 70 }, x: 800, y: 350 }
  const MOVE: HumanInput = pointerOf('move', 800, 350)

  // Why: the first frame draws the former document; the ask after it stands for the frame the replacement asked.
  const replacedRigOf = (isReplaced: boolean): { rig: Rig; waiting: (() => void)[] } => {
    const waiting: (() => void)[] = []
    ;(globalThis as Loose)['requestAnimationFrame'] = (callback: () => void): number => waiting.push(callback)
    const rig = rigOf()
    runFrame(rig.parts)
    rig.order.length = 0
    seen.receiveInput.mockReset().mockImplementation(() => { rig.order.push('receiveInput') })
    if (isReplaced) rig.parts.frameValues.noteDocumentReplaced()
    ask(rig.parts)
    return { rig, waiting }
  }

  it('T-230: a wheel turn after a replacement is received once the new document is drawn, and no second frame is asked', () => {
    const { rig, waiting } = replacedRigOf(true)
    receiveInputOnDrawnDocument(rig.parts, WHEEL)
    expect(rig.order).toEqual(['layout', 'showBeneathPicture', 'receiveInput'])
    expect(rig.parts.frameValues.isOwed()).toBe(true)
    expect(waiting).toHaveLength(1)
  })

  it('T-230: the second input before the paint draws nothing more', () => {
    const { rig } = replacedRigOf(true)
    receiveInputOnDrawnDocument(rig.parts, WHEEL)
    receiveInputOnDrawnDocument(rig.parts, WHEEL)
    expect(rig.order).toEqual(['layout', 'showBeneathPicture', 'receiveInput', 'receiveInput'])
  })

  it('T-230: an unpressed pointer move after a replacement draws nothing ahead of the paint', () => {
    const { rig } = replacedRigOf(true)
    receiveInputOnDrawnDocument(rig.parts, MOVE)
    expect(rig.order).toEqual(['receiveInput'])
  })

  it('T-230: with no replacement, an input draws nothing ahead of the paint', () => {
    const { rig } = replacedRigOf(false)
    receiveInputOnDrawnDocument(rig.parts, WHEEL)
    expect(rig.order).toEqual(['receiveInput'])
  })

  it('T-230: an Agent API call after a replacement draws the new document once; without one it draws nothing', () => {
    const { rig } = replacedRigOf(true)
    drawReplacedDocument(rig.parts)
    drawReplacedDocument(rig.parts)
    expect(rig.order).toEqual(['layout', 'showBeneathPicture'])
    const still = replacedRigOf(false).rig
    drawReplacedDocument(still.parts)
    expect(still.order).toEqual([])
  })
})
