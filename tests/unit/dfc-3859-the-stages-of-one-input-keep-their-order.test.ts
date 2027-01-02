// File: dfc-3859-the-stages-of-one-input-keep-their-order.test: DFC-3859 spec-only tests: the stages receiveInput spends one input in (FT-1, table T-283) keep the order the removed Trap comments (1)..(8) named; a swap of two stages turns a case red.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it, vi } from 'vitest'

// Trap: frame-loop.ts is evaluated before input-reception.ts; the other order leaves cycle constants undefined.
import '../../src/framework/single-html-shell/frame-loop'
import type { FrameLoopParts, FrameValues, ScreenLink } from '../../src/framework/single-html-shell/frame-loop'
import { receiveInput } from '../../src/framework/single-html-shell/input-reception'
import { underPointerHoldOf } from '../../src/framework/single-html-shell/under-pointer-hold'
import { parentTaskHoldOf } from '../../src/framework/single-html-shell/parent-task-hold'
import { pointerPressHoldOf } from '../../src/framework/single-html-shell/pointer-press-hold'
import { pressedPointerShapeOf } from '../../src/framework/single-html-shell/pointer-shape'
import type { HumanInput } from '../../src/adapter/input-command-translator/input-command-translator'
import type { FieldCommit, FieldEditPhaseChange, ScreenPart } from '../../src/adapter/screen-renderer/screen-renderer'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import {
  advanceScreenSession,
  emptyScreenSession,
  type ScreenSession,
  type SessionEvent,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import { G, MODS, barOf, centerOf, emptyPoint, pointerAt, sceneOf, type Loose, type Scene } from './cr-631-scene'

const SPEC = join(process.cwd(), 'docs', 'spec')
const REQUIREMENTS = readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8')
const DESIGN = readRepoFile(join(SPEC, '05-07-design.md'), 'utf8')
const STATE_MACHINES = readRepoFile(join(SPEC, '_assets', 'tbl-state-machines.md'), 'utf8')

// Spec: T-283, UF-235, FT-1
const T_283_UPPER_FIRST = '同じ出来事の行は、上ほど先に消費する。'
const UF_235_ONCE = '入口の入力（表 T-078 の `FT-1`）を 1 つ受けて表 T-283 の段の順に 1 度だけ消費し'
// Spec: NFR-010, IMPS-857
const NFR_010_NO_REDRAW = '利用者が操作していない間、`GRS` は、画面を描き直さないこと。'
const IMPS_857_BY_CONTENT = '`GRS` は、描き直すかどうかの判定を、ポインターではなく描く内容に置くこと（`NFR-010` と同じ軸）。'
// Spec: IN-5b
const IN_5B_NEXT_DRAW = 'もし焦点がその欄に入っていない場合、`GRS` は、次に描くときに焦点を置き直すこと'
// Spec: NT-8, RG-13
const NT_8_BEFORE_EVERY_RUNG = '`GRS` は、この消去を、`Enter` と `Esc` のどの階層よりも先に行うこと'
const NT_8_NEWEST_FIRST = '通知が 2 つ以上立っているとき、`GRS` は、いちばん新しいものから消すこと'
const NT_8_ENTRANCE = '`GRS` は、告げた通知を人がその場で消す入口を、その通知に置くこと'
// Spec: CS-2, WS-2, AG-9
const CS_2_OVERWRITE = '途中の状態へ他者が書き込み、離した瞬間に人の操作がそれを上書きする（表 T-035 の `AG-9`）'
const WS_2_REFUSED_MID_GESTURE = '身振りの最中・編集入力の確定前・通知の配布中は拒否する'
const AG_9_REFUSED_WHILE_DRAGGING = '人が画面で文書を変えるドラッグをしている間、`GRS` は、`Agent API` の書き込みを拒否すること。'
// Spec: PTD-1
const PTD_1_FOLLOWS_WHILE_HELD = '握っている間、`GRS` は、`Schedule Canvas` を縦横の両方向でポインターに追従させること'

const SCENE: Scene = sceneOf(null)

const FRAME = {
  regions: SCENE.context.regions,
  layout: SCENE.context.layout,
  geometry: SCENE.geometry,
  settingsMeasuredWith: SCENE.settings,
  isPictureAtStoredZoom: true,
  unstoredZoom: null,
} as unknown as FrameValues

const SETTLED_ENVIRONMENT = { width: 1600, height: 700, appHeaderHeight: 56, scrollbarThickness: 8 }

const BAR = centerOf(barOf(SCENE, G))
const EMPTY = emptyPoint(SCENE)

const keyOf = (key: string, modifiers: Partial<typeof MODS> = {}): HumanInput => ({ kind: 'key', key, modifiers: { ...MODS, ...modifiers } })
const ENTER = keyOf('Enter')

const sessionAfter = (events: readonly SessionEvent[]): ScreenSession =>
  events.reduce((session, event) => advanceScreenSession(session, event).state, emptyScreenSession)

const notificationRaised = (reason: string): SessionEvent => ({ type: 'notificationRaised', reason, affectedCount: null }) as unknown as SessionEvent

const standingReasonsOf = (session: ScreenSession): readonly string[] => {
  const shown = session.notifications.currentNotificationDisplayState as unknown as { readonly kind: string; readonly standing?: readonly { readonly reason: string }[] }
  return shown.kind === 'shown' ? (shown.standing ?? []).map((one) => one.reason) : []
}

interface RigOptions {
  readonly session?: ScreenSession
  // Why: null until a frame has run, so FT-1's "no frame has run yet" drop is reachable.
  readonly frameBeforeAnyRun?: FrameValues | null
  readonly isFrameOwed?: boolean
  readonly partAt?: ScreenPart | null
  readonly fieldCommits?: FieldCommit[]
  readonly fieldEditPhaseChanges?: FieldEditPhaseChange[]
  readonly shownNotifications?: readonly Loose[]
  // Why: what the held document's write does to the session beyond this unit (a telling the commit raises).
  readonly onWrite?: (send: (event: SessionEvent) => void) => void
}

interface Rig {
  readonly parts: FrameLoopParts
  readonly sent: SessionEvent[]
  readonly order: string[]
  readonly ask: ReturnType<typeof vi.fn>
  readonly runFrame: ReturnType<typeof vi.fn>
  readonly carryOutAction: ReturnType<typeof vi.fn>
  readonly endEntryRepeat: ReturnType<typeof vi.fn>
  readonly collectInputContext: ReturnType<typeof vi.fn>
  readonly showPointerShape: ReturnType<typeof vi.fn>
  readonly session: () => ScreenSession
  readonly heldPress: () => unknown
}

// Why: the session moves by the shipped reducer and the press, the pointer and the pointer shape are the shipped
// holders, so a stage that runs out of its order shows in what the session, the press and the shape hold afterwards.
const rigOf = (options: RigOptions = {}): Rig => {
  let session = options.session ?? emptyScreenSession
  let frame: FrameValues | null = options.frameBeforeAnyRun === undefined ? FRAME : options.frameBeforeAnyRun
  const sent: SessionEvent[] = []
  const order: string[] = []
  const pointerPress = pointerPressHoldOf()
  const send = (event: SessionEvent): void => {
    sent.push(event)
    order.push(event.type)
    session = advanceScreenSession(session, event).state
  }
  const ask = vi.fn(() => { order.push('ask') })
  const runFrame = vi.fn(() => {
    order.push('runFrame')
    frame = FRAME
  })
  const carryOutAction = vi.fn((action: unknown) => {
    const kind = (action as { readonly kind?: string } | null)?.kind ?? 'none'
    order.push(`carryOut(${kind}) pressHeld=${pointerPress.pressed() !== null} pressState=${session.gesture.currentPointerPressState.kind}`)
  })
  const endEntryRepeat = vi.fn(() => { order.push('endEntryRepeat') })
  const showPointerShape = vi.fn()
  const writeDocument = vi.fn(() => {
    order.push('write')
    options.onWrite?.(send)
  })
  const commits = [...(options.fieldCommits ?? [])]
  const editNotifications = [...(options.fieldEditPhaseChanges ?? [])]
  const surface = {
    readScreenPartAt: () => options.partAt ?? null,
    readFieldCommit: () => commits.shift() ?? null,
    readFieldEditPhaseChanges: () => editNotifications.splice(0),
  }
  const collectInputContext = vi.fn((_frame: FrameValues, isNotificationStanding?: boolean) => ({
    ...SCENE.context,
    screen: session.screen,
    selection: emptySelection(),
    pressed: pointerPress.pressed(),
    isTextEntryUnsettled: false,
    isNotificationStanding: isNotificationStanding ?? standingReasonsOf(session).length > 0,
    isSurfaceStanding: false,
    isPropertiesPanelShowing: false,
    isFocusInPropertiesPanel: false,
    holidaySettings: null,
    dualCursorFollowing: null,
  }))
  const hands = { readPressed: () => pointerPress.pressed(), readSession: () => session }
  const { pointerShapeAt } = pressedPointerShapeOf(hands as never)
  const parts = {
    readSession: () => session,
    readValues: () => frame,
    readEnvironment: () => SETTLED_ENVIRONMENT,
    readPressed: () => pointerPress.pressed(),
    sendToSession: send,
    readHeld: () => ({ document: SCENE.context.document }),
    isFrameOwed: () => options.isFrameOwed === true,
    screen: { surface, language: 'en', focusPropertyField: () => false },
    clipboard: undefined,
    ask,
    runFrame,
    writeDocument,
    raiseNotification: vi.fn(),
    collectInputContext,
    isPropertiesPanelOnScreen: () => false,
    pointerPress: { ...pointerPress, holdPreview: vi.fn() },
    palettePlace: { holdCornerAtPress: vi.fn(), forgetCornerAtPress: vi.fn(), bringIntoWindow: vi.fn() },
    delayDiagnosis: { dropDiagnosedTaskWithOperatedMarker: vi.fn() },
    windows: {
      notePress: vi.fn(),
      endPress: vi.fn(),
      followGrab: vi.fn(),
      isEscapeSpentByToolWindows: () => false,
      letToolWindowsTakeEscape: vi.fn(),
      report: () => null,
      takeTypedInput: () => null,
    },
    shownTasks: { jumpViewWrites: () => [], writeViews: vi.fn() },
    owedJump: { owe: vi.fn() },
    underPointer: underPointerHoldOf(),
    // Why: S-484 is a machine of T-280 since DFC-3742 S4; the hold moves it through this link.
    parentTasks: parentTaskHoldOf(machineScreenLinkOf()),
    grabCarry: { end: vi.fn() },
    interactionRecorder: { appendRecordedLine: vi.fn() },
    fieldFocusRetries: { focusWantedField: vi.fn() },
    showPointerShape,
    pointerShapeAt,
    beginHintTargetDwell: vi.fn(),
    beginPointerRest: vi.fn(),
    endEntryRepeat,
    isTooltipStanding: () => false,
    readShownNotifications: () => options.shownNotifications ?? [],
    openPropertyRow: vi.fn(),
    answerSettledEntry: vi.fn(() => false),
    carryOutAction,
    showDisplayScaleMessage: vi.fn(),
    showVerticalZoomEndMessage: vi.fn(),
    followChoiceOnPanel: vi.fn(),
  } as unknown as FrameLoopParts
  return {
    parts, sent, order, ask, runFrame, carryOutAction, endEntryRepeat, collectInputContext, showPointerShape,
    session: () => session,
    heldPress: () => pointerPress.pressed(),
  }
}

// Spec: T-283, UF-235, FT-1
const machineScreenLinkOf = (): ScreenLink => {
  let held = emptyScreenSession
  return { read: () => held.screen, send: (event) => void (held = advanceScreenSession(held, event).state) }
}

describe('DFC-3859 premise: the stage order the cases stand on is the specification\'s', () => {
  it('table T-283 spends from the top and UF-235 spends one input once, in that order', () => {
    expect(STATE_MACHINES).toContain(T_283_UPPER_FIRST)
    expect(DESIGN).toContain(UF_235_ONCE)
  })
})

// Spec: NFR-010, IMPS-857, FT-1
describe('DFC-3859 (1): a key that acted on nothing and moved nothing owes no frame (NFR-010, IMPS-857)', () => {
  it('the clauses: no redraw while nothing is operated, judged by what is drawn', () => {
    expect(REQUIREMENTS).toContain(NFR_010_NO_REDRAW)
    expect(REQUIREMENTS).toContain(IMPS_857_BY_CONTENT)
  })

  it.each([
    { name: 'Shift', modifiers: { isShiftPressed: true } },
    { name: 'Control', modifiers: { isCtrlPressed: true } },
    { name: 'Alt', modifiers: { isAltPressed: true } },
  ])('a held $name repeating its press 30 times draws nothing', ({ name, modifiers }) => {
    const rig = rigOf()
    for (let at = 0; at < 30; at += 1) receiveInput(rig.parts, keyOf(name, modifiers))
    expect(rig.ask).not.toHaveBeenCalled()
    expect(rig.sent).toEqual([])
  })

  it('the same key over a task bar still owes no frame: the pointer grabs what it grabbed before', () => {
    const rig = rigOf()
    receiveInput(rig.parts, pointerAt('move', BAR))
    rig.ask.mockClear()
    for (let at = 0; at < 30; at += 1) receiveInput(rig.parts, keyOf('Shift', { isShiftPressed: true }))
    expect(rig.ask).not.toHaveBeenCalled()
  })
})

// Spec: FT-1, IN-5b, IN-5a
describe('DFC-3859 (2): the wanted field is tried before the frame values are read, since the frame it draws replaces them', () => {
  it('the clause: a field the focus did not reach is tried again on the next draw', () => {
    expect(REQUIREMENTS).toContain(IN_5B_NEXT_DRAW)
  })

  it('a letter typed while a field is wanted and before any frame ran: the owed frame runs first and the letter is not dropped', () => {
    const rig = rigOf({
      session: sessionAfter([{ type: 'fieldFocusAsked', fieldRow: 'PR-1' } as unknown as SessionEvent]),
      frameBeforeAnyRun: null,
      isFrameOwed: true,
    })
    receiveInput(rig.parts, keyOf('x'))
    expect(rig.runFrame).toHaveBeenCalledTimes(1)
    // Why: had the values been read before the frame ran, they would be the empty ones and the input dropped (FT-1).
    expect(rig.carryOutAction).toHaveBeenCalledTimes(1)
    expect(rig.order.indexOf('runFrame')).toBeLessThan(rig.order.findIndex((one) => one.startsWith('carryOut')))
  })
})

// Spec: IF-9, NFR-010, IMPS-857
describe('DFC-3859 (3): field-edit notifications are drained before the session is read for the frame, so they owe no frame on their own', () => {
  it('a Shift arriving with a field-edit-began notification: the notification reaches the session and no frame is owed', () => {
    const rig = rigOf({ fieldEditPhaseChanges: [{ kind: 'began', row: 'PR-1' }] })
    const before = rig.session()
    receiveInput(rig.parts, keyOf('Shift', { isShiftPressed: true }))
    expect(rig.sent).toEqual([{ type: 'fieldEditBegan', fieldRow: 'PR-1' }])
    expect(rig.session()).not.toBe(before)
    expect(rig.ask).not.toHaveBeenCalled()
  })
})

const RENAME_G: FieldCommit = { row: 'PR-1', key: { holder: 'task', uid: G, column: 'name' }, text: 'renamed by the commit' } as unknown as FieldCommit
const STANDING_REASON = 'RS-15'
const RAISED_BY_COMMIT_REASON = 'RS-21'

// Spec: NT-8, RG-9, T-283, SK-19, IF-9
describe('DFC-3859 (4): the notification rung is spent before the field commit, whose settling can raise a telling this key never saw (NT-8)', () => {
  it('the clauses: the dismissal comes before every Enter and Esc rung, and takes the newest first', () => {
    expect(REQUIREMENTS).toContain(NT_8_BEFORE_EVERY_RUNG)
    expect(REQUIREMENTS).toContain(NT_8_NEWEST_FIRST)
  })

  it('Enter with a notification standing and a field commit that raises a telling: the standing notification goes, the new telling stays', () => {
    const rig = rigOf({
      session: sessionAfter([notificationRaised(STANDING_REASON)]),
      fieldCommits: [RENAME_G],
      onWrite: (send) => send(notificationRaised(RAISED_BY_COMMIT_REASON)),
    })
    expect(standingReasonsOf(rig.session())).toEqual([STANDING_REASON])
    receiveInput(rig.parts, ENTER)
    expect(rig.order.indexOf('newestNotificationDismissAsked')).toBeLessThan(rig.order.indexOf('write'))
    expect(standingReasonsOf(rig.session())).toEqual([RAISED_BY_COMMIT_REASON])
    expect(rig.ask).toHaveBeenCalled()
  })
})

// Spec: NT-8, NT-4, T-286
describe('DFC-3859 (5): a release ends the entry repeat before the NT-8 dismissal returns early', () => {
  it('the clause: the notification carries its own dismiss entrance', () => {
    expect(REQUIREMENTS).toContain(NT_8_ENTRANCE)
  })

  it('a release on a notification dismiss button dismisses the notification, reaches no command, and ends the entry repeat first', () => {
    const button = { part: 'notification', entry: null, notificationDismissKey: 'k1' } as unknown as ScreenPart
    const rig = rigOf({
      session: sessionAfter([notificationRaised(STANDING_REASON)]),
      partAt: button,
      shownNotifications: [{ dismissKey: 'k1', raisedNotifications: [{ reason: STANDING_REASON }] }],
    })
    receiveInput(rig.parts, pointerAt('up', EMPTY))
    expect(rig.sent).toContainEqual({ type: 'notificationDismissPressed', reason: STANDING_REASON, callerName: null })
    expect(rig.carryOutAction).not.toHaveBeenCalled()
    expect(rig.endEntryRepeat).toHaveBeenCalledTimes(1)
    expect(rig.order.indexOf('endEntryRepeat')).toBeLessThan(rig.order.indexOf('notificationDismissPressed'))
  })
})

// Spec: UF-235, FT-1
describe('DFC-3859 (6): one input context serves the selection, the command and the screen event', () => {
  it.each([
    { name: 'a letter key', input: keyOf('x') },
    { name: 'a pointer move', input: pointerAt('move', BAR) },
    { name: 'a pointer press', input: pointerAt('down', BAR) },
  ])('$name collects the input context once', ({ input }) => {
    const rig = rigOf()
    receiveInput(rig.parts, input)
    expect(rig.collectInputContext).toHaveBeenCalledTimes(1)
  })
})

const DRAG_TO = { x: BAR.x + 60, y: BAR.y }

// Spec: CS-2, WS-2, AG-9, IN-1, T-289
describe('DFC-3859 (7): the press drops after the translator read it and before the write, as WS-2 refuses a write mid-gesture', () => {
  it('the clauses: CS-2 takes the press at press time; WS-2 and AG-9 refuse a write while the gesture lasts', () => {
    expect(DESIGN).toContain(CS_2_OVERWRITE)
    expect(DESIGN).toContain(WS_2_REFUSED_MID_GESTURE)
    expect(REQUIREMENTS).toContain(AG_9_REFUSED_WHILE_DRAGGING)
  })

  it('a bar dragged and released: the release carries out the move the press made, with the press already dropped', () => {
    const rig = rigOf()
    receiveInput(rig.parts, pointerAt('down', BAR))
    receiveInput(rig.parts, pointerAt('move', DRAG_TO))
    expect(rig.session().gesture.currentPointerPressState.kind).not.toBe('notPressed')
    rig.order.length = 0
    receiveInput(rig.parts, pointerAt('up', DRAG_TO))
    const carried = rig.order.filter((one) => one.startsWith('carryOut'))
    expect(carried).toHaveLength(1)
    // Why: an action at all says the translator read the press; a release with no press carries nothing out.
    expect(carried[0]).not.toMatch(/^carryOut\(none\)/)
    expect(carried[0]).toMatch(/pressHeld=false pressState=notPressed$/)
    expect(rig.order.indexOf('pointerReleased')).toBeLessThan(rig.order.indexOf(carried[0]!))
  })
})

// Spec: PTD-1, IMPS-1628, IN-1
describe('DFC-3859 (8): the pointer is followed last, after the press is dropped, so a release no longer finds PTD-1 in flight', () => {
  it('the clause: the canvas follows the pointer while it is held', () => {
    expect(REQUIREMENTS).toContain(PTD_1_FOLLOWS_WHILE_HELD)
  })

  it('a Ctrl pan from the background: grabbing while held, and the plain pointer of the point once released', () => {
    const rig = rigOf()
    receiveInput(rig.parts, pointerAt('down', EMPTY, { isCtrlPressed: true }))
    receiveInput(rig.parts, pointerAt('move', { x: EMPTY.x + 40, y: EMPTY.y }, { isCtrlPressed: true }))
    expect(rig.showPointerShape).toHaveBeenLastCalledWith('grabbing')
    receiveInput(rig.parts, pointerAt('up', { x: EMPTY.x + 40, y: EMPTY.y }, { isCtrlPressed: true }))
    expect(rig.heldPress()).toBeNull()
    expect(rig.showPointerShape).toHaveBeenLastCalledWith('default')
  })
})
