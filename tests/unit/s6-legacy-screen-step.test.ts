// Unit tests: S6 commit 1 only -- the one shared table step of the screen values answers as the stage-1 code did, on every event and every state.

import { isDeepStrictEqual } from 'node:util'

import { describe, expect, it } from 'vitest'

import {
  emptyScreenValues,
  stepScreenValues,
  type ScreenValues,
  type ScreenValuesEvent,
} from '../../src/use-case/advance-screen-session/screen-values'
import { NO_EFFECTS } from '../../src/use-case/step-by-table/step-by-table'
import { currentStateFieldOf, readStateMachineView } from '../contract/state-machine-manuscript'
import { stepScreenValues as legacyStepScreenValues } from './s6-legacy/screen-values'

type Loose = Record<string, unknown>
type Carried = { readonly name: string }
type RawState = { readonly key: string; readonly parent: string | null; readonly initial: boolean; readonly carries: readonly Carried[] }
type RawRegion = {
  readonly region: string
  readonly events: readonly { readonly key: string; readonly carries: readonly Carried[] }[]
  readonly machines: readonly { readonly name: string; readonly states: readonly RawState[] }[]
}

const VIEW = readStateMachineView() as { readonly regions: readonly RawRegion[] }
const REGION = VIEW.regions.find((r) => r.region === 'screen') as RawRegion

const CHOICE = { selection: { items: [{ kind: 'task', uid: 1 }], isOrdered: false }, taskGroupIds: [] }
const OTHER_CHOICE = { selection: { items: [], isOrdered: true }, taskGroupIds: ['group1'] }
const NO_CHOICE = { selection: { items: [], isOrdered: false }, taskGroupIds: [] }
const STORED_LANDING = { predecessorUid: 1, successorUid: 2 }
const NEW_LANDING = { predecessorUid: 3, successorUid: 4 }
const CLEAN_CALENDAR_DRAFT = { workingDayTypes: [2, 3, 4, 5, 6], weekStartDay: 1, ranges: [{ start: '8:00', end: '17:00' }], exceptions: [] }
const REFUSED_CALENDAR_DRAFT = { ...CLEAN_CALENDAR_DRAFT, workingDayTypes: [] }
const RUNGS = [
  'notice', 'textEntry', 'confirmation', 'surface', 'gesture', 'searchPanel', 'helpModal',
  'delayDiagnosisReport', 'resourceList', 'propertiesPanel', 'armed', 'selection', 'dualCursorMode', 'tooltip',
]

const STATE_CARRIED_VARIANTS: Record<string, readonly unknown[]> = {
  shapeKind: ['SH-1', 'SH-2'],
  glyph: ['SH-5'],
  surfaceName: ['U-30', 'U-54', 'U-56', 'U-60', 'U-69'],
  subject: [CHOICE, OTHER_CHOICE],
  percent: [100],
  end: ['max'],
  landedBy: ['continuationMark', 'jump'],
  landedLink: [STORED_LANDING, null],
  landedTarget: [{ kind: 'task', taskUid: STORED_LANDING.successorUid }],
  landedRelatedTasks: [[], [STORED_LANDING.predecessorUid]],
  chosenRegion: ['UTC+09:00'],
  shiftMinutes: [90],
  newStartDate: ['2029-03-05'],
  calendarDraft: [CLEAN_CALENDAR_DRAFT, REFUSED_CALENDAR_DRAFT],
  dualCursor: [{ cursorADate: '2026-03-02', cursorBDate: '2026-03-05' }],
}

const EVENT_CARRIED_VARIANTS: Record<string, readonly unknown[]> = {
  surfaceName: ['U-30', 'U-54', 'U-56', 'U-60', 'U-69'],
  target: ['surface', 'panel', 'helpModal', 'other'],
  rung: RUNGS,
  subject: [CHOICE, OTHER_CHOICE, NO_CHOICE],
  date: ['2026-01-05'],
  percent: [100, 50],
  end: ['max', 'min'],
  screenLanguage: ['en', 'ja'],
  helpLanguage: ['en', 'ja'],
  themePreference: ['dark', 'light'],
  propertyPanelWidth: [320],
  taskUid: [1, 2],
  rememberedActual: [null, { actualStart: '2026-01-05' }],
  isFullScreen: [true, false],
  isProceeding: [true, false],
  hasSurfaceOrConfirmation: [true, false],
  hasUnsettledEntry: [true, false],
  isAgentApiEnabled: [true, false],
  hasDaysToPlace: [true, false],
  isOpenAccepted: [true, false],
  writes: [[]],
  guideCursor: ['crosshair', 'none'],
  landedLink: [NEW_LANDING],
  landedTarget: [{ kind: 'task', taskUid: NEW_LANDING.successorUid }],
  landedRelatedTasks: [[], [NEW_LANDING.predecessorUid]],
  chosenRegion: ['UTC+01:00', 'UTC+09:00'],
  isOtherThanShownBase: [true, false],
  chosenWay: ['keepGlobalTime', 'keepLocalTime'],
  shiftMinutes: [0, 90, -30],
  newStartDate: ['', '2029-03-05', '2029-04-02'],
  calendarDraft: [CLEAN_CALENDAR_DRAFT, REFUSED_CALENDAR_DRAFT],
}

function membersOf(row: RawState, variants: Record<string, readonly unknown[]>): Loose[] {
  let members: Loose[] = [{ kind: row.key.split('.').at(-1) as string }]
  for (const c of row.carries) {
    const values = variants[c.name]
    if (values === undefined) throw new Error(`no sample for carried value ${c.name}`)
    members = members.flatMap((m) => values.map((v) => ({ ...m, [c.name]: v })))
  }
  return members
}

// Why: a state's value is its own member with each child below it; a composite with no initial child (armed) has only its children as leaves.
function valuesOfMachine(states: readonly RawState[], parent: string | null): Loose[] {
  return states.filter((s) => s.parent === parent).flatMap((s) => {
    const children = valuesOfMachine(states, s.key)
    const members = membersOf(s, STATE_CARRIED_VARIANTS)
    return children.length === 0 ? members : members.flatMap((m) => children.map((child) => ({ ...m, child })))
  })
}

const AXES: readonly { readonly axis: string; readonly values: readonly Loose[] }[] = REGION.machines.map((m) => ({
  axis: currentStateFieldOf(m.name),
  values: valuesOfMachine(m.states, null),
}))

const ROOT_VARIANTS: Record<string, readonly unknown[]> = {
  screenLanguage: [null, 'ja', 'en'],
  helpLanguage: [null, 'ja', 'en'],
  rememberedActuals: [{}, { 1: { actualStart: '2026-01-02' } }],
  themePreference: ['light', 'dark'],
  guideCursorMode: ['none', 'crosshair'],
  propertyPanelWidth: [null, 280],
}

function eventsOf(key: string, carries: readonly Carried[]): Loose[] {
  if (key === 'armEntryPressed') {
    return [
      { type: key, armKind: 'taskShapeArmed', shapeKind: 'SH-1', glyph: null },
      { type: key, armKind: 'taskShapeArmed', shapeKind: 'SH-2', glyph: null },
      { type: key, armKind: 'taskShapeArmed', shapeKind: null, glyph: null },
      { type: key, armKind: 'milestoneShapeArmed', shapeKind: null, glyph: 'SH-5' },
      { type: key, armKind: 'milestoneShapeArmed', shapeKind: null, glyph: 'SH-6' },
      { type: key, armKind: 'milestoneShapeArmed', shapeKind: null, glyph: null },
      ...REGION.machines.find((m) => m.name === 'armModeStateMachine')!.states
        .filter((s) => s.parent === 'armed' && !['taskShapeArmed', 'milestoneShapeArmed'].includes(s.key.split('.').at(-1) as string))
        .map((s) => ({ type: key, armKind: s.key.split('.').at(-1), shapeKind: null, glyph: null })),
    ]
  }
  let variants: Loose[] = [{ type: key }]
  for (const c of carries) {
    const values = EVENT_CARRIED_VARIANTS[c.name]
    if (values === undefined) throw new Error(`no sample for carried value ${c.name} of ${key}`)
    variants = variants.flatMap((v) => values.map((x) => ({ ...v, [c.name]: x })))
  }
  return variants
}

const EVENTS: readonly Loose[] = REGION.events.flatMap((e) => eventsOf(e.key, e.carries))

// Why: a fixed seed keeps the drawn states the same on every run, so a red names a state that can be read again.
function seededRandom(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pick<T>(random: () => number, list: readonly T[]): T {
  return list[Math.floor(random() * list.length)] as T
}

function drawnState(random: () => number): ScreenValues {
  const drawn: Loose = { ...emptyScreenValues }
  for (const { axis, values } of AXES) drawn[axis] = pick(random, values)
  for (const [name, values] of Object.entries(ROOT_VARIANTS)) drawn[name] = pick(random, values)
  return drawn as unknown as ScreenValues
}

const random = seededRandom(928)
const BACKGROUNDS: readonly ScreenValues[] = [emptyScreenValues, ...Array.from({ length: 12 }, () => drawnState(random))]
// Why: every value of every machine on each background, so each machine meets every event in each of its states.
const SWEPT: readonly ScreenValues[] = BACKGROUNDS.flatMap((background) =>
  AXES.flatMap(({ axis, values }) => values.map((value) => ({ ...background, [axis]: value }) as unknown as ScreenValues)),
)
// Why: whole states drawn at random meet the guards that read another machine (`in`) and the root values together.
const DRAWN: readonly ScreenValues[] = Array.from({ length: 6000 }, () => drawnState(random))

const FIELDS = Object.keys(emptyScreenValues) as readonly (keyof ScreenValues)[]

type Answer = { readonly step?: ReturnType<typeof stepScreenValues>; readonly thrown?: string }

function answerOf(run: () => ReturnType<typeof stepScreenValues>): Answer {
  try {
    return { step: run() }
  } catch (cause) {
    return { thrown: `${(cause as Error).name}: ${(cause as Error).message}` }
  }
}

function differenceOf(values: ScreenValues, event: ScreenValuesEvent): string | null {
  const legacy = answerOf(() => legacyStepScreenValues(values as never, event as never) as ReturnType<typeof stepScreenValues>)
  const table = answerOf(() => stepScreenValues(values, event))
  if (legacy.thrown !== undefined || table.thrown !== undefined) return legacy.thrown === table.thrown ? null : `thrown ${legacy.thrown} vs ${table.thrown}`
  const before = legacy.step!
  const after = table.step!
  if (!isDeepStrictEqual(after.state, before.state)) {
    const fields = FIELDS.filter((f) => !isDeepStrictEqual(after.state[f], before.state[f]))
    return `state differs at ${fields.join(', ')}: ${JSON.stringify(fields.map((f) => [before.state[f], after.state[f]]))}`
  }
  if (!isDeepStrictEqual(after.effects, before.effects)) return `effects ${JSON.stringify(before.effects)} vs ${JSON.stringify(after.effects)}`
  if (before.state === values && after.state !== values) return 'legacy kept the reference, the table did not'
  if (before.effects === NO_EFFECTS && after.effects !== NO_EFFECTS) return 'legacy returned NO_EFFECTS, the table a new list'
  const unkept = FIELDS.filter((f) => before.state[f] === values[f] && after.state[f] !== values[f])
  return unkept.length === 0 ? null : `legacy kept ${unkept.join(', ')}, the table did not`
}

function differencesOn(states: readonly ScreenValues[], event: Loose): string[] {
  const found: string[] = []
  for (const values of states) {
    const difference = differenceOf(values, event as unknown as ScreenValuesEvent)
    if (difference !== null && found.length < 5) found.push(`${JSON.stringify(event)} on ${JSON.stringify(values)}: ${difference}`)
  }
  return found
}

// Spec: SF-2, SF-8, SF-12, SF-13, SF-15, SF-16, SF-17, SF-18, T-280
describe('S6: the one shared table step of the screen values equals the stage-1 step on every event and state', () => {
  it('premise: every machine of the region is swept, and every event of the region is sent', () => {
    expect(AXES.length).toBe(REGION.machines.length)
    expect(new Set(EVENTS.map((e) => e['type'])).size).toBe(REGION.events.length)
    expect(SWEPT.length).toBeGreaterThan(500)
  })

  it.each(EVENTS.map((event, at) => [at, String(event['type']), event] as const))('event %i (%s) on every swept and drawn state', (_at, _type, event) => {
    expect(differencesOn(SWEPT, event)).toEqual([])
    expect(differencesOn(DRAWN, event)).toEqual([])
  })
})
