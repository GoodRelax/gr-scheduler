// File: uf-235-input-reception.test: UF-235 spec-only tests: one input (FT-1) is spent once by the first rung of table T-283, a frame is owed only on a change (NFR-010), and the browser default stops only when a rung consumes the press (IN-4a).

import { describe, expect, it, vi } from 'vitest'

// Trap: frame-loop.ts is evaluated before input-reception.ts; the other order leaves cycle constants undefined.
import '../../src/framework/single-html-shell/frame-loop'
import type { FrameLoopParts, FrameValues, ScreenLink } from '../../src/framework/single-html-shell/frame-loop'
import { isBrowserDefaultStopped, isUnpressedMove, receiveInput } from '../../src/framework/single-html-shell/input-reception'
import { underPointerHoldOf } from '../../src/framework/single-html-shell/under-pointer-hold'
import { parentTaskHoldOf } from '../../src/framework/single-html-shell/parent-task-hold'
import type { HumanInput, PointerPress } from '../../src/adapter/input-command-translator/input-command-translator'
import type { ScreenPart } from '../../src/adapter/screen-renderer/screen-renderer'
import { emptySelection, selectionWith, type Selection } from '../../src/entity/document-model/selection/selection'
import {
  advanceScreenSession,
  emptyScreenSession,
  isEditingFieldIn,
  type ScreenSession,
  type SessionEvent,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import { G, MODS, barOf, centerOf, emptyPoint, pointerAt, pressOf, sceneOf, type Loose, type Scene } from './cr-631-scene'

// Why: S-484 is a machine of T-280 now; the hold reads and moves it through this link.
const screenLinkOf = (): ScreenLink => {
  let held = emptyScreenSession
  return { read: () => held.screen, send: (event) => void (held = advanceScreenSession(held, event).state) }
}

const SCENE: Scene = sceneOf(null)

const FRAME = {
  regions: SCENE.context.regions,
  layout: SCENE.context.layout,
  geometry: SCENE.geometry,
  settingsMeasuredWith: SCENE.settings,
  isPictureAtStoredZoom: true,
  unstoredZoom: null,
} as unknown as FrameValues

const BAR = centerOf(barOf(SCENE, G))
const EMPTY = emptyPoint(SCENE)
const SELECTED: Selection = selectionWith(emptySelection(), { kind: 'task', uid: G })

interface Standing {
  readonly notification?: boolean
  readonly textEntry?: boolean
  readonly question?: boolean
  readonly surface?: boolean
  readonly gesture?: boolean
  readonly searchWindow?: boolean
  readonly holidaySettings?: boolean
  readonly focusInPropertiesPanel?: boolean
  readonly propertiesPanel?: boolean
  readonly armed?: boolean
  readonly selection?: boolean
  readonly dualCursor?: boolean
  readonly tooltip?: boolean
  readonly fullScreen?: boolean
}

const sessionOf = (on: Standing): ScreenSession => {
  const empty = emptyScreenSession as unknown as Loose & { screen: Loose; notifications: Loose; fileFlow: Loose }
  const screen: Loose = { ...empty.screen }
  if (on.surface === true) screen['currentDialogDisplayState'] = { kind: 'open', surfaceName: 'Document Settings' }
  if (on.searchWindow === true) screen['currentSearchWindowDisplayState'] = { kind: 'shown', child: { kind: 'normal' } }
  if (on.armed === true) screen['currentArmModeState'] = { kind: 'armed', child: { kind: 'parentTaskArmed' } }
  if (on.dualCursor === true) screen['currentDualCursorModeState'] = { kind: 'on', dualCursor: { cursorADate: '2026-03-02', cursorBDate: '2026-03-02' }, child: { kind: 'placingCursorA' } }
  if (on.fullScreen === true) screen['currentFullScreenModeState'] = { kind: 'full' }
  const notifications = on.notification === true
    ? { ...empty.notifications, currentNotificationDisplayState: { kind: 'shown', standing: [{ reason: 'RS-15', affectedCount: null }] } }
    : empty.notifications
  const fileFlow = on.question === true
    ? { ...empty.fileFlow, currentConfirmationState: { kind: 'questionAsked', question: { id: 'QN-1' }, owedAction: null } }
    : empty.fileFlow
  return { ...empty, screen, notifications, fileFlow } as unknown as ScreenSession
}

interface Rig {
  readonly parts: FrameLoopParts
  readonly sent: SessionEvent[]
  readonly ask: ReturnType<typeof vi.fn>
  readonly carryOutAction: ReturnType<typeof vi.fn>
  readonly isEscapeSpentByToolWindows: ReturnType<typeof vi.fn>
  readonly letToolWindowsTakeEscape: ReturnType<typeof vi.fn>
}

interface RigOptions {
  readonly frame?: FrameValues | null
  readonly isSpentByToolWindows?: boolean
  readonly partAt?: ScreenPart | null
  readonly shownNotifications?: readonly Loose[]
}

const rigOf = (on: Standing = {}, options: RigOptions = {}): Rig => {
  const session = sessionOf(on)
  let held: PointerPress | null = on.gesture === true ? pressOf(SCENE, EMPTY) : null
  const sent: SessionEvent[] = []
  const ask = vi.fn()
  const carryOutAction = vi.fn()
  const isEscapeSpentByToolWindows = vi.fn(() => options.isSpentByToolWindows === true)
  const letToolWindowsTakeEscape = vi.fn()
  const frame = options.frame === undefined ? FRAME : options.frame
  const surface = options.partAt === undefined
    ? undefined
    : { readScreenPartAt: () => options.partAt, readFieldCommit: () => null, readFieldEditPhaseChanges: () => [] }
  const parts = {
    readSession: () => session,
    readValues: () => frame,
    readEnvironment: () => ({}),
    readPressed: () => held,
    sendToSession: (event: SessionEvent) => { sent.push(event) },
    readHeld: () => ({ document: SCENE.context.document }),
    isFrameOwed: () => false,
    screen: surface === undefined ? undefined : { surface, language: 'en' },
    clipboard: undefined,
    ask,
    runFrame: vi.fn(),
    collectInputContext: (_frame: FrameValues, isNotificationStanding: boolean = on.notification === true) => ({
      ...SCENE.context,
      screen: session.screen,
      selection: on.selection === true ? SELECTED : emptySelection(),
      pressed: held,
      isTextEntryUnsettled: on.textEntry === true,
      isTextEntryFocused: on.textEntry === true,
      isNotificationStanding,
      isSurfaceStanding: on.surface === true,
      isPropertiesPanelShowing: on.propertiesPanel === true,
      isFocusInPropertiesPanel: on.focusInPropertiesPanel === true,
      holidaySettings: on.holidaySettings === true ? { shown: 'normal', isInFront: true } : null,
      dualCursorFollowing: on.dualCursor === true ? 'cursorA' : null,
    }),
    isPropertiesPanelOnScreen: () => on.propertiesPanel === true,
    pointerPress: {
      pressed: () => held,
      hold: (press: PointerPress) => { held = press },
      drop: () => { held = null },
      follow: vi.fn(),
      holdPreview: vi.fn(),
      scrollbarsShown: () => [],
    },
    palettePlace: { holdCornerAtPress: vi.fn(), forgetCornerAtPress: vi.fn(), bringIntoWindow: vi.fn() },
    delayDiagnosis: { dropDiagnosedTaskWithOperatedMarker: vi.fn() },
    windows: {
      notePress: vi.fn(),
      endPress: vi.fn(),
      followGrab: vi.fn(),
      isEscapeSpentByToolWindows,
      letToolWindowsTakeEscape,
      report: () => null,
      takeTypedInput: () => null,
    },
    shownTasks: { jumpViewWrites: () => [], writeViews: vi.fn() },
    owedJump: { owe: vi.fn() },
    underPointer: underPointerHoldOf(),
    parentTasks: parentTaskHoldOf(screenLinkOf()),
    grabCarry: { end: vi.fn() },
    interactionRecorder: { appendRecordedLine: vi.fn() },
    fieldFocusRetries: { focusWantedField: vi.fn() },
    showPointerShape: undefined,
    pointerShapeAt: vi.fn(() => 'default'),
    beginHintTargetDwell: vi.fn(),
    beginPointerRest: vi.fn(),
    endEntryRepeat: vi.fn(),
    isTooltipStanding: () => on.tooltip === true,
    readShownNotifications: () => options.shownNotifications ?? [],
    openPropertyRow: vi.fn(),
    answerSettledEntry: vi.fn(() => false),
    carryOutAction,
    showDisplayScaleMessage: vi.fn(),
    showVerticalZoomEndMessage: vi.fn(),
    followChoiceOnPanel: vi.fn(),
  } as unknown as FrameLoopParts
  return { parts, sent, ask, carryOutAction, isEscapeSpentByToolWindows, letToolWindowsTakeEscape }
}

const keyOf = (key: string): HumanInput => ({ kind: 'key', key, modifiers: MODS })
const ESC = keyOf('Esc')
const ENTER = keyOf('Enter')

// Why: the events that say a rung of table T-283 took the press; the bookkeeping beside them is left out.
const RUNG_EVENT_TYPES: ReadonlySet<string> = new Set([
  'newestNotificationDismissAsked',
  'notificationDismissPressed',
  'confirmationAnswered',
  'escapePressed',
  'pressInterrupted',
  'holidaySettingsWindowClosed',
  'selectionEscapePressed',
  'selectionSettleKeyPressed',
  'fullScreenEntryPressed',
])

const rungEventsOf = (rig: Rig): SessionEvent[] => rig.sent.filter((event) => RUNG_EVENT_TYPES.has(event.type))

interface RungCase {
  readonly row: string
  readonly rung: string
  readonly standing: Standing
  readonly spent: readonly Loose[]
}

// Why: each case stands its rung AND every rung below it, so only table order decides who takes the Esc.
const BELOW_FULL_SCREEN: Standing = { fullScreen: true }
const BELOW_TOOLTIP: Standing = { ...BELOW_FULL_SCREEN, tooltip: true }
const BELOW_DUAL: Standing = { ...BELOW_TOOLTIP, dualCursor: true }
const BELOW_SELECTION: Standing = { ...BELOW_DUAL, selection: true }
const BELOW_ARMED: Standing = { ...BELOW_SELECTION, armed: true }
const BELOW_PANEL: Standing = { ...BELOW_ARMED, propertiesPanel: true }
const BELOW_WINDOW: Standing = { ...BELOW_PANEL, searchWindow: true }
const BELOW_GESTURE: Standing = { ...BELOW_WINDOW, gesture: true }
const BELOW_SURFACE: Standing = { ...BELOW_GESTURE, surface: true }
const BELOW_QUESTION: Standing = { ...BELOW_SURFACE, question: true }
const BELOW_TEXT_ENTRY: Standing = { ...BELOW_QUESTION, textEntry: true }
// Why: from the press to its release no field stands the field rung (IN-4, CR-874), so its case holds no press.
const BELOW_TEXT_ENTRY_UNPRESSED: Standing = { ...BELOW_TEXT_ENTRY, gesture: false }
const BELOW_NOTIFICATION: Standing = { ...BELOW_TEXT_ENTRY, notification: true }

const ESCAPE_RUNGS: readonly RungCase[] = [
  { row: 'RG-1', rung: 'notification', standing: BELOW_NOTIFICATION, spent: [{ type: 'newestNotificationDismissAsked' }] },
  { row: 'RG-2', rung: 'textEntry', standing: BELOW_TEXT_ENTRY_UNPRESSED, spent: [] },
  { row: 'RG-3', rung: 'confirmation', standing: BELOW_QUESTION, spent: [{ type: 'confirmationAnswered', isProceeding: false }] },
  { row: 'RG-3', rung: 'surface', standing: BELOW_SURFACE, spent: [{ type: 'escapePressed', rung: 'surface' }] },
  { row: 'RG-4', rung: 'gesture', standing: BELOW_GESTURE, spent: [{ type: 'pressInterrupted' }] },
  { row: 'RG-16', rung: 'searchWindow', standing: BELOW_WINDOW, spent: [{ type: 'escapePressed', rung: 'searchWindow' }] },
  { row: 'RG-14', rung: 'propertiesPanel', standing: BELOW_PANEL, spent: [{ type: 'escapePressed', rung: 'propertiesPanel' }] },
  { row: 'RG-5', rung: 'armed', standing: BELOW_ARMED, spent: [{ type: 'escapePressed', rung: 'armed' }] },
  { row: 'RG-6', rung: 'selection', standing: BELOW_SELECTION, spent: [{ type: 'selectionEscapePressed', rung: 'selection' }] },
  { row: 'RG-7', rung: 'dualCursorMode', standing: BELOW_DUAL, spent: [{ type: 'escapePressed', rung: 'dualCursorMode' }] },
  { row: 'RG-8', rung: 'tooltip', standing: BELOW_TOOLTIP, spent: [{ type: 'escapePressed', rung: 'tooltip' }] },
  { row: 'RG-17', rung: 'fullScreen', standing: BELOW_FULL_SCREEN, spent: [{ type: 'fullScreenEntryPressed' }] },
]

// Spec: UF-235, T-283, IN-4, RG-1, RG-2, RG-3, RG-4, RG-16, RG-14, RG-5, RG-6, RG-7, RG-8, RG-17, FR-071
describe('receiveInput: one Esc is spent once, by the first rung of table T-283 that stands (IN-4)', () => {
  it.each(ESCAPE_RUNGS)('$row: with the $rung rung and every rung below it standing, one Esc spends only the $rung rung', ({ standing, spent }) => {
    const rig = rigOf(standing)
    receiveInput(rig.parts, ESC)
    expect(rungEventsOf(rig)).toEqual(spent)
  })

  it('IN-4: with a press held, a focused field stands no rung, and the Esc interrupts the press', () => {
    const rig = rigOf({ ...BELOW_GESTURE, textEntry: true })
    receiveInput(rig.parts, ESC)
    expect(rungEventsOf(rig)).toEqual([{ type: 'pressInterrupted' }])
  })

  it('IN-4a: with nothing to close or cancel, an Esc spends no rung and owes no frame', () => {
    const rig = rigOf()
    receiveInput(rig.parts, ESC)
    expect(rungEventsOf(rig)).toEqual([])
    expect(rig.ask).not.toHaveBeenCalled()
  })

  it('RG-3: the question comes before the standing surface of the same rung -- the surface stays open', () => {
    const rig = rigOf({ question: true, surface: true })
    receiveInput(rig.parts, ESC)
    expect(rungEventsOf(rig)).toEqual([{ type: 'confirmationAnswered', isProceeding: false }])
  })

  it('RG-14: with the focus inside the Properties Panel, the panel takes the Esc ahead of an open window', () => {
    const rig = rigOf({ searchWindow: true, propertiesPanel: true, focusInPropertiesPanel: true })
    receiveInput(rig.parts, ESC)
    expect(rungEventsOf(rig)).toEqual([{ type: 'escapePressed', rung: 'propertiesPanel' }])
  })

  it('RG-16: closing the Holiday Settings window drops its draft (holidaySettingsWindowClosed)', () => {
    const rig = rigOf({ holidaySettings: true, selection: true })
    receiveInput(rig.parts, ESC)
    expect(rungEventsOf(rig)).toEqual([{ type: 'holidaySettingsWindowClosed' }])
  })

  it('RG-16: the tool windows are asked first; when they spend the Esc, no rung event goes to the session', () => {
    const rig = rigOf({ searchWindow: true, selection: true }, { isSpentByToolWindows: true })
    receiveInput(rig.parts, ESC)
    expect(rungEventsOf(rig)).toEqual([])
    expect(rig.letToolWindowsTakeEscape).toHaveBeenCalledWith(expect.anything(), 'searchWindow')
    expect(rig.isEscapeSpentByToolWindows.mock.invocationCallOrder[0]!).toBeLessThan(
      rig.letToolWindowsTakeEscape.mock.invocationCallOrder[0]!,
    )
  })

  it('RG-16: when the tool windows leave the Esc, the window rung event goes to the session once', () => {
    const rig = rigOf({ searchWindow: true }, { isSpentByToolWindows: false })
    receiveInput(rig.parts, ESC)
    expect(rungEventsOf(rig)).toEqual([{ type: 'escapePressed', rung: 'searchWindow' }])
  })

  it('NFR-010: an Esc spent on a rung owes one frame', () => {
    const rig = rigOf({ armed: true })
    receiveInput(rig.parts, ESC)
    expect(rig.ask).toHaveBeenCalledTimes(1)
  })
})

// Spec: UF-235, T-283, SK-19, NT-8, NT-7, RG-9, RG-12, RG-13, FR-085
describe('receiveInput: Enter and the answer keys follow the same table order (SK-19, NT-7)', () => {
  it('RG-9: with a notification standing, Enter dismisses the newest notification and leaves the selection held', () => {
    const rig = rigOf({ notification: true, selection: true })
    receiveInput(rig.parts, ENTER)
    expect(rungEventsOf(rig)).toEqual([{ type: 'newestNotificationDismissAsked' }])
  })

  it('RG-12: with only a selection standing, Enter settles the selection', () => {
    const rig = rigOf({ selection: true })
    receiveInput(rig.parts, ENTER)
    expect(rungEventsOf(rig)).toEqual([{ type: 'selectionSettleKeyPressed' }])
  })

  it.each([
    { key: 'Y', isProceeding: true },
    { key: 'N', isProceeding: false },
  ])('RG-13: with a question asked, $key answers it once, owes a frame, and reaches no command', ({ key, isProceeding }) => {
    const rig = rigOf({ question: true, selection: true })
    receiveInput(rig.parts, keyOf(key))
    expect(rungEventsOf(rig)).toEqual([{ type: 'confirmationAnswered', isProceeding }])
    expect(rig.sent.some((event) => event.type === 'objectsPicked')).toBe(false)
    expect(rig.carryOutAction).not.toHaveBeenCalled()
    expect(rig.ask).toHaveBeenCalledTimes(1)
  })

  // Spec: IN-6, SK-11, UN-20
  it('CR-982: a key takes the date that Enter settled before it asks for a save', () => {
    const rig = rigOf({})
    const writeViews = vi.mocked(rig.parts.shownTasks.writeViews)
    receiveInput(rig.parts, { kind: 'key', key: 's', modifiers: { ...MODS, isCtrlPressed: true } })
    expect(writeViews).toHaveBeenCalledTimes(1)
    expect(rig.carryOutAction).toHaveBeenCalledTimes(1)
    expect(writeViews.mock.invocationCallOrder[0]).toBeLessThan(rig.carryOutAction.mock.invocationCallOrder[0] ?? 0)
  })

  // Spec: IMPS-2370, SK-19
  it.each(['Enter', ' '])('IMPS-2370: %j on a tabbed button is left to the browser and spends no rung below the notification', (key) => {
    const rig = rigOf({ selection: true, propertiesPanel: true, question: true })
    const input: HumanInput = { kind: 'key', key, modifiers: MODS, isOnTabbedButton: true }
    expect(isBrowserDefaultStopped(rig.parts, input)).toBe(false)
    receiveInput(rig.parts, input)
    expect(rungEventsOf(rig)).toEqual([])
    expect(rig.carryOutAction).not.toHaveBeenCalled()
  })

  // Spec: IMPS-2370, NT-8
  it('IMPS-2370: with a notification standing, Enter on a tabbed button dismisses it and is kept from the button; Space is not', () => {
    const rig = rigOf({ notification: true, selection: true })
    const enter: HumanInput = { kind: 'key', key: 'Enter', modifiers: MODS, isOnTabbedButton: true }
    expect(isBrowserDefaultStopped(rig.parts, enter)).toBe(true)
    receiveInput(rig.parts, enter)
    expect(rungEventsOf(rig)).toEqual([{ type: 'newestNotificationDismissAsked' }])
    expect(isBrowserDefaultStopped(rig.parts, { ...enter, key: ' ' })).toBe(false)
  })

  // Spec: IMPS-2370, IF-9
  it('IMPS-2370: the first Enter after Tab leaves a text field is the button\'s, though the end of the edit is still unread', () => {
    let session = advanceScreenSession(emptyScreenSession, { type: 'fieldEditBegan', fieldRow: 'PR-1' }).state
    const unread = [{ kind: 'ended', row: 'PR-1' }]
    const rig = rigOf({}, { partAt: null })
    const parts = {
      ...rig.parts,
      readSession: () => session,
      sendToSession: (event: SessionEvent) => void (session = advanceScreenSession(session, event).state),
      screen: { surface: { readScreenPartAt: () => null, readFieldCommit: () => null, readFieldEditPhaseChanges: () => unread.splice(0) }, language: 'en' },
    } as unknown as FrameLoopParts
    const enter: HumanInput = { kind: 'key', key: 'Enter', modifiers: MODS, isOnTabbedButton: true }
    expect(isEditingFieldIn(session), 'premise').toBe(true)
    expect(isBrowserDefaultStopped(parts, enter)).toBe(false)
  })

  it('RG-13: with no question asked, Y answers nothing and goes on to the translator', () => {
    const rig = rigOf()
    receiveInput(rig.parts, keyOf('Y'))
    expect(rungEventsOf(rig)).toEqual([])
    expect(rig.carryOutAction).toHaveBeenCalledTimes(1)
  })
})

// Spec: UF-235, T-283, NT-4, NT-8, T-286
describe('receiveInput: a release on a notification dismiss button is spent on the notification rung (NT-8)', () => {
  it('NT-8: the release dismisses every telling the button stands for, owes a frame, and reaches no command', () => {
    const button = { part: 'notification', entry: null, notificationDismissKey: 'k1' } as unknown as ScreenPart
    const shown = [{ dismissKey: 'k1', raisedNotifications: [{ reason: 'RS-15' }, { reason: 'RS-21' }] }]
    const rig = rigOf({ notification: true }, { partAt: button, shownNotifications: shown })
    receiveInput(rig.parts, pointerAt('up', EMPTY))
    expect(rungEventsOf(rig)).toEqual([
      { type: 'notificationDismissPressed', reason: 'RS-15', callerName: null },
      { type: 'notificationDismissPressed', reason: 'RS-21', callerName: null },
    ])
    expect(rig.carryOutAction).not.toHaveBeenCalled()
    expect(rig.ask).toHaveBeenCalledTimes(1)
  })
})

// Spec: UF-235, FT-1, NFR-010, FR-048, CS-2
describe('receiveInput: a frame is owed only when the input changed what is drawn (FT-1, NFR-010)', () => {
  it('NFR-010: a pointer move over an empty point that changes nothing owes no frame', () => {
    const rig = rigOf()
    receiveInput(rig.parts, pointerAt('move', EMPTY))
    expect(rig.ask).not.toHaveBeenCalled()
  })

  it('NFR-010: a pointer move onto a task bar changes what the pointer grabs and owes a frame; a second move on the same bar owes none', () => {
    const rig = rigOf()
    receiveInput(rig.parts, pointerAt('move', BAR))
    expect(rig.ask).toHaveBeenCalledTimes(1)
    receiveInput(rig.parts, pointerAt('move', { x: BAR.x + 1, y: BAR.y }))
    expect(rig.ask).toHaveBeenCalledTimes(1)
  })

  it('FT-1: a pointer press starts the press in the session and owes a frame', () => {
    const rig = rigOf()
    receiveInput(rig.parts, pointerAt('down', EMPTY))
    expect(rig.sent.some((event) => event.type === 'pointerPressed')).toBe(true)
    expect(rig.ask).toHaveBeenCalled()
  })

  it('FT-1: before the first frame has run, the input is dropped: nothing is sent and no frame is owed', () => {
    const rig = rigOf({ notification: true }, { frame: null })
    receiveInput(rig.parts, ESC)
    expect(rig.sent).toEqual([])
    expect(rig.ask).not.toHaveBeenCalled()
  })
})

const STOPPED_RUNGS = ESCAPE_RUNGS.filter((one) => one.rung !== 'textEntry')

// Spec: UF-235, IN-4, IN-4a, RG-13, RG-17, FR-071
describe('isBrowserDefaultStopped: the browser keeps an Esc only when no rung consumes it (IN-4a)', () => {
  it('IN-4a: with nothing to consume, the Esc is handed to the browser', () => {
    expect(isBrowserDefaultStopped(rigOf().parts, ESC)).toBe(false)
  })

  it.each(STOPPED_RUNGS)('IN-4: with the $rung rung standing, the Esc is consumed and the browser default stops', ({ standing }) => {
    expect(isBrowserDefaultStopped(rigOf(standing).parts, ESC)).toBe(true)
  })

  it.each([
    { rung: 'confirmation', standing: { question: true } },
    { rung: 'propertiesPanel', standing: { propertiesPanel: true } },
    { rung: 'tooltip', standing: { tooltip: true } },
    { rung: 'searchWindow', standing: { searchWindow: true } },
    { rung: 'selection', standing: { selection: true } },
  ])('IN-4: with only the $rung rung standing, the Esc stops the browser default', ({ standing }) => {
    expect(isBrowserDefaultStopped(rigOf(standing).parts, ESC)).toBe(true)
  })

  it('IN-4a: while full screen stands, its rung always stands, so the Esc is never handed on', () => {
    expect(isBrowserDefaultStopped(rigOf({ fullScreen: true }).parts, ESC)).toBe(true)
  })

  it('RG-13: with a question asked, Y is consumed and stops the browser default', () => {
    expect(isBrowserDefaultStopped(rigOf({ question: true }).parts, keyOf('Y'))).toBe(true)
  })

  it('IN-4a: asking does not move the screen -- nothing is sent to the session', () => {
    const rig = rigOf({ selection: true, fullScreen: true })
    isBrowserDefaultStopped(rig.parts, ESC)
    expect(rig.sent).toEqual([])
    expect(rig.ask).not.toHaveBeenCalled()
  })

  it('IN-4a: before the first frame has run, nothing is consumed and the browser keeps the press', () => {
    expect(isBrowserDefaultStopped(rigOf({ fullScreen: true }, { frame: null }).parts, ESC)).toBe(false)
  })
})

// Spec: IMPS-2080, FR-104
describe('isUnpressedMove: only a pointer move with nothing pressed reads the drawn picture alone', () => {
  const partsWith = (press: unknown): FrameLoopParts => ({ pointerPress: { pressed: () => press } }) as unknown as FrameLoopParts
  const inputOf = (input: Loose): HumanInput => input as unknown as HumanInput

  it('FR-104: a pointer move is unpressed while nothing is pressed, and not during a press', () => {
    expect(isUnpressedMove(partsWith(null), inputOf({ kind: 'pointer', phase: 'move' }))).toBe(true)
    expect(isUnpressedMove(partsWith({}), inputOf({ kind: 'pointer', phase: 'move' }))).toBe(false)
  })

  it('IMPS-2080: a pointer down and a wheel turn are no unpressed move', () => {
    expect(isUnpressedMove(partsWith(null), inputOf({ kind: 'pointer', phase: 'down' }))).toBe(false)
    expect(isUnpressedMove(partsWith(null), inputOf({ kind: 'wheel' }))).toBe(false)
  })
})
