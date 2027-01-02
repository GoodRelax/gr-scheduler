// File: uf-232-collect-press.test: UF-232 spec-only tests: the press collected when the pointer goes down (CS-2, table T-289) -- what it hit, its press row, and what it measured at the press.

import { describe, expect, it } from 'vitest'

import type { PointerInput } from '../../src/adapter/input-command-translator/input-command-translator'
import type { ScreenPart } from '../../src/adapter/screen-renderer/screen-renderer'
import type { FrameLoopParts, FrameValues } from '../../src/framework/single-html-shell/frame-loop'
import { collectPress } from '../../src/framework/single-html-shell/pointer-press-hold'
import { regionAtPointer } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { emptyScreenSession, type ScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { MODS, barOf, centerOf, sceneOf, type Scene } from './cr-631-scene'

type Loose = Record<string, unknown>
type Readings = Pick<FrameLoopParts, 'readSession'>

const SCENE: Scene = sceneOf(null)

const frameOf = (scene: Scene): FrameValues =>
  ({
    regions: scene.context.regions,
    layout: scene.context.layout,
    geometry: scene.geometry,
    settingsMeasuredWith: scene.settings,
    isPictureAtStoredZoom: true,
    unstoredZoom: null,
  }) as unknown as FrameValues

const FRAME = frameOf(SCENE)

const sessionWith = (screen: Loose = {}): ScreenSession =>
  ({ ...emptyScreenSession, screen: { ...emptyScreenSession.screen, ...screen } }) as unknown as ScreenSession

const readingsOf = (session: ScreenSession = sessionWith()): Readings => ({ readSession: () => session })

const pressAt = (x: number, y: number, extra: Partial<PointerInput> = {}): PointerInput => ({
  kind: 'pointer',
  phase: 'down',
  button: 'left',
  x,
  y,
  modifiers: MODS,
  clickCount: 1,
  ...extra,
})

const BAR = centerOf(barOf(SCENE, 1))
const AREA = SCENE.context.regions.taskGroupLanes
// Why: the bottom-right corner of the Task Group Lanes, below every bar of the scene.
const EMPTY_LANE = { x: AREA.x + AREA.width - 4, y: AREA.y + AREA.height - 4 }
const HEADER = { x: 10, y: 10 }
const ENTRY_PART = { part: 'commandPalette', entry: 'IC-12', dividerPanel: null, taskGroupId: null } as unknown as ScreenPart

// Spec: CS-2, T-289, PTD-1, PTD-2, PTD-3, PTD-5, MK-9a, FR-052, GR-21
describe('collectPress: the press a pointer-down hands to the gesture (CS-2, table T-289)', () => {
  it('CS-2: the press keeps the input it began with and starts followed at the press point, not yet carrying a task group grab', () => {
    const at = pressAt(EMPTY_LANE.x, EMPTY_LANE.y)
    const press = collectPress(readingsOf(), at, FRAME, null)
    expect(press.at).toBe(at)
    expect(press.on).toBeNull()
    expect(press.followedTo).toEqual({ x: at.x, y: at.y })
    expect(press.isTaskGroupGrabCarried).toBe(false)
  })

  it('CS-2: the press measures the frame of the moment of the press (panel width, task group rows, geometry, scrollbar wholes)', () => {
    const press = collectPress(readingsOf(), pressAt(BAR.x, BAR.y), FRAME, null)
    expect(press.propertiesPanelWidthPxAtPress).toBe(SCENE.context.regions.propertiesPanel.width)
    expect(press.layoutRowsAtPress).toBe(SCENE.context.layout.taskGroups)
    expect(press.geometryAtPress).toBe(SCENE.geometry)
    expect(press.horizontalScrollExtentAtPress).toBeDefined()
    expect(press.verticalScrollExtentAtPress).toBeDefined()
  })

  it('PTD-3: a press on a task bar in the Task Group Lanes hits that task and takes press row PTD-3', () => {
    const press = collectPress(readingsOf(), pressAt(BAR.x, BAR.y), FRAME, null)
    expect(press.hit?.item).toMatchObject({ kind: 'task', taskUid: 1 })
    expect(press.pressRow).toBe('PTD-3')
  })

  it('PTD-5: a press on an empty lane with nothing armed hits nothing and takes press row PTD-5', () => {
    expect(regionAtPointer(SCENE.context.regions, EMPTY_LANE.x, EMPTY_LANE.y)).toBe('taskGroupLanes')
    const press = collectPress(readingsOf(), pressAt(EMPTY_LANE.x, EMPTY_LANE.y), FRAME, null)
    expect(press.hit).toBeNull()
    expect(press.pressRow).toBe('PTD-5')
  })

  it('PTD-5: a press with nothing hit while the parent task arm is held takes PTD-5 (AR-7)', () => {
    const armed = sessionWith({ currentArmModeState: { kind: 'armed', child: { kind: 'parentTaskArmed' } } })
    const press = collectPress(readingsOf(armed), pressAt(EMPTY_LANE.x, EMPTY_LANE.y), FRAME, null)
    expect(press.pressRow).toBe('PTD-5')
  })

  it('PTD-1: a middle-button press is a pan (PTD-1) even on a task bar', () => {
    const press = collectPress(readingsOf(), pressAt(BAR.x, BAR.y, { button: 'middle' }), FRAME, null)
    expect(press.pressRow).toBe('PTD-1')
  })

  it('PTD-1: a Ctrl left drag start away from the selection is a pan (PTD-1)', () => {
    const ctrl = { ...MODS, isCtrlPressed: true }
    const press = collectPress(readingsOf(), pressAt(EMPTY_LANE.x, EMPTY_LANE.y, { modifiers: ctrl }), FRAME, null)
    expect(press.pressRow).toBe('PTD-1')
  })

  it('PTD-2: while the Dual Cursor mode is on, a press on a bar takes PTD-2 ahead of the hit', () => {
    const dual = sessionWith({ currentDualCursorModeState: { kind: 'on', child: { kind: 'placingCursorA' } } })
    const press = collectPress(readingsOf(dual), pressAt(BAR.x, BAR.y), FRAME, null)
    expect(press.pressRow).toBe('PTD-2')
  })

  it('T-289: a press on a screen part (an entry) is pressed on that part and hits no task even above a bar', () => {
    const press = collectPress(readingsOf(), pressAt(BAR.x, BAR.y), FRAME, ENTRY_PART)
    expect(press.on).toBe(ENTRY_PART)
    expect(press.hit).toBeNull()
    expect(press.pressRow).toBe('PTD-5')
  })

  it('MK-9a: a press outside the Task Group Lanes with no screen part hits nothing', () => {
    const press = collectPress(readingsOf(), pressAt(HEADER.x, HEADER.y), FRAME, null)
    expect(press.hit).toBeNull()
  })

  it('CS-2: the session is read at the press, so the press row follows the screen state of that moment', () => {
    let session = sessionWith()
    const readings: Readings = { readSession: () => session }
    expect(collectPress(readings, pressAt(BAR.x, BAR.y), FRAME, null).pressRow).toBe('PTD-3')
    session = sessionWith({ currentDualCursorModeState: { kind: 'on', child: { kind: 'placingCursorB' } } })
    expect(collectPress(readings, pressAt(BAR.x, BAR.y), FRAME, null).pressRow).toBe('PTD-2')
  })
})
