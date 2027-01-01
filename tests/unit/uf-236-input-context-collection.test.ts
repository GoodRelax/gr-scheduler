// File: uf-236-input-context-collection.test: UF-236 spec-only tests: the input context handed to the translator (PI-18 InputContext) is gathered once per input from the frame values and the held values.

import { afterEach, describe, expect, it, vi } from 'vitest'

// Trap: frame-loop.ts is evaluated before input-context-collection.ts; the other order leaves cycle constants undefined.
import '../../src/framework/single-html-shell/frame-loop'
import type { FrameLoopParts, FrameValues } from '../../src/framework/single-html-shell/frame-loop'
import { collectInputContext } from '../../src/framework/single-html-shell/input-context-collection'
import type { PointerPress } from '../../src/adapter/input-command-translator/input-command-translator'
import type { Document } from '../../src/entity/document-model/document/document'
import { emptySelection, selectionWith, type Selection } from '../../src/entity/document-model/selection/selection'
import {
  emptyScreenSession,
  type ScreenSession,
  type SessionEvent,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import { NO_ROW_CHECKED, emptySearchWindowSession } from '../../src/use-case/advance-screen-session/screen-values'
import { G, emptyPoint, pressOf, sceneOf, type Loose, type Scene } from './cr-631-scene'

const SCENE: Scene = sceneOf(null)

const FRAME = {
  regions: SCENE.context.regions,
  layout: SCENE.context.layout,
  geometry: SCENE.geometry,
  settingsMeasuredWith: SCENE.settings,
  isPictureAtStoredZoom: true,
  unstoredZoom: null,
} as unknown as FrameValues

const AT_THE_FIT: FrameValues = { ...FRAME, isPictureAtStoredZoom: false, unstoredZoom: { dayWidthPx: 3, verticalZoom: { ratio: 1 } } }

const ALPHA = 11
const BETA = 12

// Why: two resources, so the Resource List's word can list one and leave the other out.
const DOCUMENT = {
  ...SCENE.context.document,
  scheduleData: {
    ...SCENE.context.document.scheduleData,
    resources: [
      { uid: ALPHA, name: 'Alpha' },
      { uid: BETA, name: 'Beta' },
    ],
  },
} as unknown as Document

const SELECTED: Selection = selectionWith(emptySelection(), { kind: 'task', uid: G })

interface Standing {
  readonly notification?: boolean
  readonly editing?: boolean
  readonly focusWanted?: boolean
  readonly selection?: boolean
  readonly surface?: boolean
  readonly dualCursor?: 'placingCursorA' | 'placingCursorB'
  readonly chosenTaskGroups?: readonly string[]
  readonly chosenResources?: readonly number[]
}

const sessionOf = (on: Standing): ScreenSession => {
  const empty = emptyScreenSession as unknown as Loose & { screen: Loose; notifications: Loose; selection: Loose; fieldEntry: Loose }
  const screen: Loose = { ...empty.screen }
  if (on.surface === true) screen['currentDialogDisplayState'] = { kind: 'open', surfaceName: 'Document Settings' }
  if (on.dualCursor !== undefined) screen['currentDualCursorModeState'] = { kind: 'on', dualCursor: { cursorADate: '2026-03-02', cursorBDate: '2026-03-02' }, child: { kind: on.dualCursor } }
  const notifications = on.notification === true
    ? { ...empty.notifications, currentNotificationDisplayState: { kind: 'shown', standing: [{ reason: 'RS-15', affectedCount: null }] } }
    : empty.notifications
  const selection = {
    ...empty.selection,
    ...(on.selection === true ? { currentSelectionState: { kind: 'objectsSelected', selectedObjects: SELECTED } } : {}),
    chosenTaskGroups: on.chosenTaskGroups ?? [],
    chosenResources: on.chosenResources ?? [],
  }
  const currentFieldEditState = on.editing === true
    ? { kind: 'editingField', fieldRow: 'PR-1' }
    : on.focusWanted === true ? { kind: 'fieldFocusWanted', fieldRow: 'PR-1' } : (empty.fieldEntry['currentFieldEditState'] as Loose)
  const fieldEntry = { ...empty.fieldEntry, currentFieldEditState }
  return { ...empty, screen, notifications, selection, fieldEntry } as unknown as ScreenSession
}

interface RigOptions {
  readonly frame?: FrameValues
  readonly screen?: Loose
  readonly environment?: Loose
  readonly pressed?: PointerPress | null
  readonly report?: Loose | null
  readonly resourceList?: Loose | null
  readonly holidaySettings?: Loose | null
  readonly diagnosedMarks?: ReadonlySet<number> | null
  readonly propertiesPanel?: boolean
  readonly scrolledDocument?: Document
  readonly held?: Document
}

interface Rig {
  readonly parts: FrameLoopParts
  readonly sent: { readonly event: SessionEvent; readonly frame: FrameValues | null }[]
  readonly bandCeilingFor: ReturnType<typeof vi.fn>
  readonly scrolled: ReturnType<typeof vi.fn>
}

const rigOf = (on: Standing = {}, options: RigOptions = {}): Rig => {
  const session = sessionOf(on)
  const sent: { event: SessionEvent; frame: FrameValues | null }[] = []
  const bandCeilingFor = vi.fn(() => 7)
  const scrolled = vi.fn((document: Document) => options.scrolledDocument ?? document)
  const marks = options.diagnosedMarks ?? null
  const parts = {
    readSession: () => session,
    readValues: () => FRAME,
    readEnvironment: () => options.environment ?? {},
    readHeld: () => ({ document: options.held ?? DOCUMENT }),
    sendToSession: (event: SessionEvent, frame: FrameValues | null) => { sent.push({ event, frame }) },
    screen: options.screen,
    pointerPress: { pressed: () => options.pressed ?? null },
    grabCarry: { scrolled },
    windows: {
      report: () => options.report ?? null,
      resourceList: () => options.resourceList ?? null,
      holidaySettings: () => options.holidaySettings ?? null,
    },
    shownTasks: { views: () => ({ resourceListWindow: NO_ROW_CHECKED }) },
    delayDiagnosis: {
      isShown: () => marks !== null,
      heldOrDiagnosed: () => ({ markedTaskUids: marks }),
    },
    isPropertiesPanelOnScreen: () => options.propertiesPanel === true,
    bandCeilingFor,
  } as unknown as FrameLoopParts
  return { parts, sent, bandCeilingFor, scrolled }
}

const contextOf = (on: Standing = {}, options: RigOptions = {}) => {
  const rig = rigOf(on, options)
  return collectInputContext(rig.parts, options.frame ?? FRAME)
}

const screenWith = (wiring: Loose): Loose => ({
  surface: { readScreenPartAt: () => null, readFieldCommit: () => null, readFieldEditPhaseChanges: () => [] },
  language: 'en',
  ...wiring,
})

afterEach(() => {
  vi.useRealTimers()
})

// Spec: UF-236, PI-18
describe('UF-236 the frame values and the held document', () => {
  it('UF-236: the context carries the layout, geometry and regions of the frame values', () => {
    const context = contextOf()

    expect(context.layout).toBe(FRAME.layout)
    expect(context.geometry).toBe(FRAME.geometry)
    expect(context.regions).toBe(FRAME.regions)
  })

  it('UF-236: the document is the held document as the task-group grab carry scrolls it', () => {
    const scrolledDocument = { ...DOCUMENT } as Document
    const rig = rigOf({}, { scrolledDocument })

    const context = collectInputContext(rig.parts, FRAME)

    expect(rig.scrolled).toHaveBeenCalledWith(DOCUMENT)
    expect(context.document).toBe(scrolledDocument)
  })

  it('PI-18: isPictureAtStoredZoom follows the frame values while the held document names no place', () => {
    const held = { ...DOCUMENT, documentSettings: { ...DOCUMENT.documentSettings, scrollPosition: { type: 'automatic' } } } as Document
    expect(contextOf({}, { held }).isPictureAtStoredZoom).toBe(true)
    expect(contextOf({}, { held, frame: AT_THE_FIT }).isPictureAtStoredZoom).toBe(false)
    expect(contextOf({}, { held, frame: AT_THE_FIT }).unstoredZoom).toEqual(AT_THE_FIT.unstoredZoom)
  })

  it('OP-10: once the held document names a place, its own zoom stands in place of the zoom the frame drew', () => {
    const context = contextOf({}, { frame: AT_THE_FIT })
    expect(context.isPictureAtStoredZoom).toBe(true)
    expect('unstoredZoom' in context).toBe(false)
  })

  it('PI-18: shownDepth is left out while the frame values hold no shown depth', () => {
    expect('shownDepth' in contextOf()).toBe(false)
  })

  it('PI-18: shownDepth is the shown depth of the frame values when they hold one', () => {
    expect(contextOf({}, { frame: { ...FRAME, shownDepth: 2 } }).shownDepth).toBe(2)
  })

  it('PI-18: taskGroupControlsHeightPx is left out while the environment measured none', () => {
    expect('taskGroupControlsHeightPx' in contextOf()).toBe(false)
  })

  it('PI-18: taskGroupControlsHeightPx is the height the environment measured', () => {
    expect(contextOf({}, { environment: { taskGroupControlsHeightPx: 31 } }).taskGroupControlsHeightPx).toBe(31)
  })

  it('PI-18: pressed is the press the shell holds', () => {
    const press = pressOf(SCENE, emptyPoint(SCENE))

    expect(contextOf({}, { pressed: press }).pressed).toBe(press)
    expect(contextOf().pressed).toBeNull()
  })
})

// Spec: S-96, S-97, S-98, S-53, S-54, S-55
describe('S-96..S-98 the zoom step and bounds the document does not store', () => {
  it('S-96: zoomStep is the S-53 value 1.1', () => {
    expect(contextOf().zoomStep).toBe(1.1)
  })

  it('S-97: zoomMin is the S-54 value 0.02', () => {
    expect(contextOf().zoomMin).toBe(0.02)
  })

  it('S-98: zoomMax is the S-55 value 384', () => {
    expect(contextOf().zoomMax).toBe(384)
  })
})

// Spec: UF-236, PI-18, T-280
describe('UF-236 the held screen session', () => {
  it('UF-236: the screen values are the held session screen', () => {
    const rig = rigOf({ surface: true })

    const context = collectInputContext(rig.parts, FRAME)

    expect(context.screen).toBe(rig.parts.readSession().screen)
  })

  it('UF-236: the selection is empty while nothing is selected', () => {
    expect(contextOf().selection).toEqual(emptySelection())
  })

  it('UF-236: the selection is the selected objects while objects are selected', () => {
    expect(contextOf({ selection: true }).selection).toEqual(SELECTED)
  })

  it('UF-236: chosenTaskGroups and chosenResources are the chosen ones of the session', () => {
    const context = contextOf({ chosenTaskGroups: ['mid'], chosenResources: [ALPHA] })

    expect(context.chosenTaskGroups).toEqual(['mid'])
    expect(context.chosenResources).toEqual([ALPHA])
  })

  it('UF-236: isTextEntryUnsettled is true only while a field is being edited', () => {
    expect(contextOf({ editing: true }).isTextEntryUnsettled).toBe(true)
    expect(contextOf({ focusWanted: true }).isTextEntryUnsettled).toBe(false)
    expect(contextOf().isTextEntryUnsettled).toBe(false)
  })

  it('UF-236: isSurfaceStanding is true while a surface is open', () => {
    expect(contextOf({ surface: true }).isSurfaceStanding).toBe(true)
    expect(contextOf().isSurfaceStanding).toBe(false)
  })

  it('UF-236: dualCursorFollowing names the cursor being placed, and is null while the dual cursor is off', () => {
    expect(contextOf({ dualCursor: 'placingCursorA' }).dualCursorFollowing).toBe('cursorA')
    expect(contextOf({ dualCursor: 'placingCursorB' }).dualCursorFollowing).toBe('cursorB')
    expect(contextOf().dualCursorFollowing).toBeNull()
  })

  it('UF-236: isNotificationStanding is true while a notification stands, when the caller passes nothing', () => {
    expect(contextOf({ notification: true }).isNotificationStanding).toBe(true)
    expect(contextOf().isNotificationStanding).toBe(false)
  })

  it('UF-236: the isNotificationStanding the caller passes wins over the session', () => {
    expect(collectInputContext(rigOf({ notification: true }).parts, FRAME, false).isNotificationStanding).toBe(false)
    expect(collectInputContext(rigOf().parts, FRAME, true).isNotificationStanding).toBe(true)
  })

  it('UF-236: isPropertiesPanelShowing follows whether the Properties Panel is on screen', () => {
    expect(contextOf({}, { propertiesPanel: true }).isPropertiesPanelShowing).toBe(true)
    expect(contextOf().isPropertiesPanelShowing).toBe(false)
  })
})

// Spec: UF-236, PI-18, IN-5a, SV-2, SV-7, IF-9
describe('UF-236 the field and search-field focus', () => {
  it('UF-236: isTextFieldFocusWanted is true while a field focus is wanted and the screen can focus a field', () => {
    const screen = screenWith({ focusPropertyField: vi.fn() })

    expect(contextOf({ focusWanted: true }, { screen }).isTextFieldFocusWanted).toBe(true)
  })

  it('UF-236: isTextFieldFocusWanted is false while the screen cannot focus a field', () => {
    expect(contextOf({ focusWanted: true }, { screen: screenWith({}) }).isTextFieldFocusWanted).toBe(false)
    expect(contextOf({ focusWanted: true }).isTextFieldFocusWanted).toBe(false)
  })

  it('UF-236: isTextFieldFocusWanted is false while no field focus is wanted', () => {
    expect(contextOf({}, { screen: screenWith({ focusPropertyField: vi.fn() }) }).isTextFieldFocusWanted).toBe(false)
  })

  it('SV-2: isSearchWordFocused is true while the focus is on the input field of the Search Window', () => {
    expect(contextOf({}, { screen: screenWith({ readFocusPosition: () => 'SV-2' }) }).isSearchWordFocused).toBe(true)
  })

  it('SV-7: isSearchWordFocused is true while the focus is on a column filter field', () => {
    expect(contextOf({}, { screen: screenWith({ readFocusPosition: () => 'SV-7' }) }).isSearchWordFocused).toBe(true)
  })

  it('FM-8: isSearchWordFocused is true while the focus is on the date of a fix proposal (CR-982)', () => {
    expect(contextOf({}, { screen: screenWith({ readFocusPosition: () => 'FM-8' }) }).isSearchWordFocused).toBe(true)
  })

  it('IN-5a: isSearchWordFocused is false while the focus is elsewhere or the screen reads no focus', () => {
    expect(contextOf({}, { screen: screenWith({ readFocusPosition: () => 'PR-1' }) }).isSearchWordFocused).toBe(false)
    expect(contextOf({}, { screen: screenWith({}) }).isSearchWordFocused).toBe(false)
    expect(contextOf().isSearchWordFocused).toBe(false)
  })

  it('IF-9: field edit notifications waiting on the screen are sent to the session before the context is gathered', () => {
    const notifications = [{ kind: 'began', row: 'PR-1' }, { kind: 'ended', row: 'PR-1' }]
    const screen = screenWith({
      surface: { readScreenPartAt: () => null, readFieldCommit: () => null, readFieldEditPhaseChanges: () => notifications },
    })
    const rig = rigOf({}, { screen })

    collectInputContext(rig.parts, FRAME)

    expect(rig.sent).toEqual([
      { event: { type: 'fieldEditBegan', fieldRow: 'PR-1' }, frame: FRAME },
      { event: { type: 'fieldEditEnded', fieldRow: 'PR-1' }, frame: FRAME },
    ])
  })

  it('IF-9: nothing is sent while no screen is wired', () => {
    const rig = rigOf()

    collectInputContext(rig.parts, FRAME)

    expect(rig.sent).toEqual([])
  })
})

// Spec: UF-236, PI-18, RW-19, FR-134
describe('UF-236 the tool windows and their focus', () => {
  it('UF-236: focusedWindow is the window the screen reads as focused, and null without a screen', () => {
    expect(contextOf({}, { screen: screenWith({ readFocusedWindow: () => 'searchWindow' }) }).focusedWindow).toBe('searchWindow')
    expect(contextOf({}, { screen: screenWith({}) }).focusedWindow).toBeNull()
    expect(contextOf().focusedWindow).toBeNull()
  })

  it('UF-236: isFocusInPropertiesPanel is true only when the screen says so', () => {
    expect(contextOf({}, { screen: screenWith({ isFocusInPropertiesPanel: () => true }) }).isFocusInPropertiesPanel).toBe(true)
    expect(contextOf({}, { screen: screenWith({ isFocusInPropertiesPanel: () => false }) }).isFocusInPropertiesPanel).toBe(false)
    expect(contextOf().isFocusInPropertiesPanel).toBe(false)
  })

  it('UF-236: the three tool windows are null while closed, and no listed resources are handed', () => {
    const context = contextOf()

    expect(context.delayDiagnosisReport).toBeNull()
    expect(context.resourceList).toBeNull()
    expect(context.holidaySettings).toBeNull()
    expect('listedResourceUids' in context).toBe(false)
  })

  it('RW-19: an open Delay Diagnostics Report hands its shown, front and marked row task uid', () => {
    const report = { shown: 'minimized', panel: emptySearchWindowSession, isInFront: false, markedRow: { taskUid: G, pressCount: 2 } }

    expect(contextOf({}, { report }).delayDiagnosisReport).toEqual({ shown: 'minimized', isInFront: false, markedRowTaskUid: G })
  })

  it('RW-19: an open Delay Diagnostics Report with no marked row hands a null marked row', () => {
    const report = { shown: 'normal', panel: emptySearchWindowSession, isInFront: true }

    expect(contextOf({}, { report }).delayDiagnosisReport).toEqual({ shown: 'normal', isInFront: true, markedRowTaskUid: null })
  })

  it('UF-236: an open Holiday Settings window hands its shown and front', () => {
    const holidaySettings = { shown: 'maximized', isInFront: true, place: {} }

    expect(contextOf({}, { holidaySettings }).holidaySettings).toEqual({ shown: 'maximized', isInFront: true })
  })

  it('UF-236: an open Resource List hands its shown and front', () => {
    const resourceList = { shown: 'normal', panel: emptySearchWindowSession, isInFront: false }

    expect(contextOf({}, { resourceList }).resourceList).toEqual({ shown: 'normal', isInFront: false })
  })

  it('UF-236: an open Resource List with an empty word lists every resource of the document', () => {
    const resourceList = { shown: 'normal', panel: emptySearchWindowSession, isInFront: true }

    expect([...(contextOf({}, { resourceList }).listedResourceUids ?? [])].sort()).toEqual([ALPHA, BETA])
  })

  it('UF-236: an open Resource List lists only the resources its word finds', () => {
    const resourceList = { shown: 'normal', panel: { ...emptySearchWindowSession, word: 'Alpha' }, isInFront: true }

    expect(contextOf({}, { resourceList }).listedResourceUids).toEqual([ALPHA])
  })

  it('FR-134: diagnosisMarkedTaskUids is empty while the Delay Diagnostics is not shown', () => {
    expect(contextOf().diagnosisMarkedTaskUids?.size).toBe(0)
  })

  it('FR-134: diagnosisMarkedTaskUids is the marked tasks of the shown Delay Diagnostics', () => {
    const marks = new Set([G])

    expect(contextOf({}, { diagnosedMarks: marks }).diagnosisMarkedTaskUids).toBe(marks)
  })
})

// Spec: UF-236, PI-18, IMPS-523, DFC-610
describe('UF-236 the drawn task groups, today, the minted ids and the band ceiling', () => {
  it('UF-236: onScreenTaskGroupIds name the drawn task-group boxes in the same order', () => {
    const context = contextOf()
    const boxes = context.onScreenTaskGroupBoxes ?? []

    expect(boxes.length).toBeGreaterThan(0)
    expect(context.onScreenTaskGroupIds).toEqual(boxes.map((one) => one.taskGroupId))
    for (const id of context.onScreenTaskGroupIds ?? []) expect(['top', 'mid', 'low']).toContain(id)
  })

  it('UF-236: every drawn task-group box lies inside the task-group area of the frame regions', () => {
    const area = FRAME.regions.taskGroupLanes

    for (const { box } of contextOf().onScreenTaskGroupBoxes ?? []) {
      expect(box.y).toBeGreaterThanOrEqual(area.y)
      expect(box.y + box.height).toBeLessThanOrEqual(area.y + area.height)
    }
  })

  it('IMPS-523: today is the local calendar day of the host clock', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 2, 1, 23, 30))

    expect(contextOf().today.startsWith('2026-03-01')).toBe(true)
  })

  it('UF-236: the minted task-group, comment-box and highlight-box ids differ from each other', () => {
    const context = contextOf()

    expect(new Set([context.newTaskGroupId, context.newCommentBoxId, context.newHighlightBoxId]).size).toBe(3)
  })

  it('UF-236: each input mints fresh ids', () => {
    const rig = rigOf()

    const first = collectInputContext(rig.parts, FRAME)
    const second = collectInputContext(rig.parts, FRAME)

    expect(second.newTaskGroupId).not.toBe(first.newTaskGroupId)
    expect(second.newCommentBoxId).not.toBe(first.newCommentBoxId)
    expect(second.newHighlightBoxId).not.toBe(first.newHighlightBoxId)
  })

  it('DFC-610: taskGroupBandCeiling answers through the remembered band ceiling with the context it was gathered with', () => {
    const rig = rigOf()

    const context = collectInputContext(rig.parts, FRAME)
    const answer = context.taskGroupBandCeiling?.(1.5, 8, 4)

    expect(answer).toBe(7)
    expect(rig.bandCeilingFor).toHaveBeenCalledTimes(1)
    const [handed, drawnZoomX, upTo, enough] = rig.bandCeilingFor.mock.calls[0] as unknown as [Loose, number, number, number]
    expect(handed['layout']).toBe(FRAME.layout)
    expect([drawnZoomX, upTo, enough]).toEqual([1.5, 8, 4])
  })

  it('DFC-610: the band ceiling is not walked while gathering the context', () => {
    const rig = rigOf()

    collectInputContext(rig.parts, FRAME)

    expect(rig.bandCeilingFor).not.toHaveBeenCalled()
  })
})
