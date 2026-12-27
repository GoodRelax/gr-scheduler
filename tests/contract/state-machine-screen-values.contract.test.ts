// File: state-machine-screen-values.contract.test: Contract test: table T-250 SD-3 -- the screen-values manuscript (T-280) against advanceScreenSession.


import { describe, expect, it } from 'vitest'

import {
  advanceScreenSession,
  emptyScreenSession,
  type ScreenSession,
  type SessionEvent,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import { NO_EFFECTS } from '../../src/use-case/step-by-table/step-by-table'
import { type GuardScope, termHolds } from './guard-language'
import { currentStateFieldOf, readStateMachineView } from './state-machine-manuscript'

type Carried = { readonly name: string }
// Spec: SD-1
// Why: a state's entry / exit is either an effect the shell runs or an event of the same region it raises (stateEffect).
type StateEffect = { readonly effect?: string; readonly raises?: string }
type SmRow = {
  readonly id: string
  readonly key: string
  readonly parent: string | null
  readonly initial: boolean
  readonly carries: readonly Carried[]
  readonly entry?: StateEffect
  readonly exit?: StateEffect
}
type EvRow = { readonly id: string; readonly key: string; readonly carries: readonly Carried[] }
type Guard = { readonly name: string; readonly not?: boolean }
type TnRow = {
  readonly id: string
  readonly from: readonly (readonly string[])[]
  readonly event: string
  readonly guard: readonly Guard[] | null
  readonly to: readonly string[] | 'self'
  readonly effect: { readonly name: string; readonly row?: string } | null
}
type Region = {
  readonly region: string
  readonly states: readonly SmRow[]
  readonly events: readonly EvRow[]
  readonly transitions: readonly TnRow[]
}
type Loose = Record<string, unknown>
type RawGuard = { readonly name: string; readonly not?: boolean } | { readonly in: string }
type RawBranch = {
  readonly to?: string
  readonly guard?: readonly RawGuard[]
  readonly effect?: string
  readonly effectArgument?: string
}
type RawCell = RawBranch | readonly RawBranch[]
type RawRegion = {
  readonly region: string
  readonly root: { readonly carries: readonly Carried[]; readonly transitions: Readonly<Record<string, RawCell>> }
  readonly events: readonly { readonly key: string; readonly carries: readonly Carried[] }[]
  readonly machines: readonly {
    readonly name: string
    readonly states: readonly {
      readonly key: string
      readonly parent: string | null
      readonly initial: boolean
      readonly carries: readonly Carried[]
      readonly entry?: StateEffect
      readonly exit?: StateEffect
    }[]
    readonly transitions: Readonly<Record<string, Readonly<Record<string, RawCell>>>>
  }[]
}

function branchesOf(cell: RawCell): readonly RawBranch[] {
  return Array.isArray(cell) ? cell : [cell as RawBranch]
}

function guardWords(guard: readonly RawGuard[]): string {
  return guard.map((g) => ('in' in g ? `in ${g.in}` : g.not === true ? `not ${g.name}` : g.name)).join(' & ')
}

function tnRow(raw: RawRegion, state: string, event: string, branch: RawBranch, others: readonly string[]): TnRow {
  const guard = branch.guard ?? null
  return {
    id: `${state} x ${raw.region}/${event}${guard === null ? '' : ` [${guardWords(guard)}]`}`,
    from: [[state, ...others]],
    event,
    guard: guard === null ? null : guard.flatMap((g) => ('in' in g ? [] : [g])),
    to: branch.to === undefined || `${state.split('.')[0] ?? ''}.${branch.to}` === state ? 'self' : [`${state.split('.')[0] ?? ''}.${branch.to}`],
    effect: branch.effect === undefined ? null : { name: branch.effect, ...(branch.effectArgument === undefined ? {} : { row: branch.effectArgument }) },
  }
}

// Why: the manuscript holds one table per machine (JDG-286); this reads it back into the state,
// event and transition rows the oracle walks. An `in` guard term joins the source conjunction.
function regionOf(raw: RawRegion): Region {
  const states: SmRow[] = [{ id: raw.region, key: raw.region, parent: null, initial: true, carries: raw.root.carries }]
  for (const m of raw.machines) {
    for (const s of m.states) {
      const key = `${m.name}.${s.key}`
      const parent = s.parent === null ? raw.region : `${m.name}.${s.parent}`
      states.push({
        id: key,
        key,
        parent,
        initial: s.initial,
        carries: s.carries,
        ...(s.entry === undefined ? {} : { entry: s.entry }),
        ...(s.exit === undefined ? {} : { exit: s.exit }),
      })
    }
  }
  const rootRows = Object.entries(raw.root.transitions).flatMap(([event, cell]) =>
    branchesOf(cell).map((b) => tnRow(raw, raw.region, event, b, [])),
  )
  const machineRows = raw.machines.flatMap((m) =>
    Object.entries(m.transitions).flatMap(([event, row]) =>
      Object.entries(row).flatMap(([key, cell]) =>
        branchesOf(cell).map((b) =>
          tnRow(raw, `${m.name}.${key}`, event, b, (b.guard ?? []).flatMap((g) => ('in' in g ? [g.in] : []))),
        ),
      ),
    ),
  )
  const events = raw.events.map((e) => ({ id: `${raw.region}/${e.key}`, key: e.key, carries: e.carries }))
  return { region: raw.region, states, events, transitions: [...rootRows, ...machineRows] }
}

// Why: the manuscript, not the generated table, is read: it is the single source, and
// generated-vs-manuscript drift is gen:check's job.
const MANUSCRIPT = readStateMachineView() as { readonly regions: readonly RawRegion[] }

const RAW_REGION = MANUSCRIPT.regions.find((r) => r.region === 'screen')
if (RAW_REGION === undefined) throw new Error('state-machines.json has no region "screen"')
const REGION = regionOf(RAW_REGION)
const ROOT = REGION.region
const STATES = REGION.states
const EVENTS = REGION.events
const TRANSITIONS = REGION.transitions

const leafStates = STATES.filter((s) => s.parent !== null && !STATES.some((t) => t.parent === s.key))

function axisAndPath(key: string): { axis: string; path: string[] } {
  const [machine, ...path] = key.split('.')
  if (machine === undefined) throw new Error(`state key ${key} has no machine`)
  // Why: the machine is named `...StateMachine` and the value holding its current state `current...State` (R4.4).
  return { axis: currentStateFieldOf(machine), path }
}

function kindPath(value: unknown): string[] {
  const path: string[] = []
  let at = value as Loose | undefined
  while (at !== undefined && at !== null && typeof at === 'object') {
    path.push(String(at['kind']))
    at = at['child'] as Loose | undefined
  }
  return path
}

// Spec: T-280
function completePath(key: string): string[] {
  let at = key
  for (;;) {
    const child = STATES.find((s) => s.parent === at && s.initial)
    if (child === undefined) return axisAndPath(at).path
    at = child.key
  }
}

const UNLOCK_SURFACE = 'U-60'
const CHOICE = { selection: { items: [{ kind: 'task', uid: 1 }], isOrdered: false }, taskGroupIds: [] }
const NO_CHOICE = { selection: { items: [], isOrdered: false }, taskGroupIds: [] }
// Spec: T-280, EL-16
const STORED_LANDING = { predecessorUid: 1, successorUid: 2 }
const NEW_LANDING = { predecessorUid: 3, successorUid: 4 }
// Spec: T-280, FR-088, WC-10
const CLEAN_CALENDAR_DRAFT = { workingDayTypes: [2, 3, 4, 5, 6], weekStartDay: 1, ranges: [{ start: '8:00', end: '17:00' }], exceptions: [] }
const REFUSED_CALENDAR_DRAFT = { ...CLEAN_CALENDAR_DRAFT, workingDayTypes: [] }

// Spec: T-280
const STATE_CARRIED_VARIANTS: Record<string, readonly unknown[]> = {
  shapeKind: ['SH-1'],
  glyph: ['SH-5'],
  surfaceName: ['U-30', UNLOCK_SURFACE],
  subject: [CHOICE],
  percent: [100],
  end: ['max'],
  landedBy: ['continuationMark'],
  landedLink: [STORED_LANDING],
  landedTarget: [{ kind: 'task', taskUid: STORED_LANDING.successorUid }],
  landedRelatedTasks: [[]],
  chosenRegion: ['UTC+09:00'],
  shiftMinutes: [90],
  newStartDate: ['2029-03-05'],
  calendarDraft: [CLEAN_CALENDAR_DRAFT, REFUSED_CALENDAR_DRAFT],
  // Spec: S-65
  dualCursor: [{ cursorADate: '2026-03-02', cursorBDate: '2026-03-05' }],
}

function memberFor(row: SmRow | undefined, kind: string): Loose[] {
  let members: Loose[] = [{ kind }]
  for (const c of row?.carries ?? []) {
    const values = STATE_CARRIED_VARIANTS[c.name]
    if (values === undefined) throw new Error(`no sample for carried value ${c.name}`)
    members = members.flatMap((m) => values.map((v) => ({ ...m, [c.name]: v })))
  }
  return members
}

function valuesFor(key: string): Loose[] {
  const path = completePath(key)
  const prefix = key.split('.')[0] ?? ''
  let built: Loose[] = []
  for (let depth = path.length; depth >= 1; depth -= 1) {
    const row = STATES.find((s) => s.key === `${prefix}.${path.slice(0, depth).join('.')}`)
    const members = memberFor(row, path[depth - 1] as string)
    built = built.length === 0 ? members : members.flatMap((m) => built.map((b) => ({ ...m, child: b })))
  }
  return built
}

function valueFor(key: string): Loose {
  return valuesFor(key)[0] as Loose
}

function screenOf(session: ScreenSession): Loose {
  return (session as unknown as { screen: Loose }).screen
}

function withAxes(base: ScreenSession, axes: Record<string, Loose>): ScreenSession {
  return { ...base, screen: { ...screenOf(base), ...axes } } as unknown as ScreenSession
}

function sessionIn(...keys: string[]): ScreenSession {
  const axes: Record<string, Loose> = {}
  for (const key of keys) axes[axisAndPath(key).axis] = valueFor(key)
  return withAxes(emptyScreenSession, axes)
}

function step(session: ScreenSession, event: Loose): ReturnType<typeof advanceScreenSession> {
  return advanceScreenSession(session, event as unknown as SessionEvent)
}

const RUNGS = [
  'notification',
  'textEntry',
  'confirmation',
  'surface',
  'gesture',
  'searchWindow',
  'helpWindow',
  'delayDiagnosisReport',
  'propertiesPanel',
  'armed',
  'selection',
  'dualCursorMode',
  'tooltip',
] as const

const TARGETS = ['surface', 'panel', 'helpWindow'] as const

const EVENT_CARRIED_VARIANTS: Record<string, readonly unknown[]> = {
  surfaceName: ['U-30'],
  target: TARGETS,
  rung: RUNGS,
  subject: [CHOICE, NO_CHOICE],
  date: ['2026-01-05'],
  percent: [100],
  end: ['max'],
  screenLanguage: ['en'],
  helpLanguage: ['en'],
  themePreference: ['dark'],
  propertiesPanelWidthPx: [320],
  taskUid: [1],
  rememberedActual: [null],
  isFullScreen: [true, false],
  isProceeding: [true, false],
  hasSurfaceOrConfirmation: [true, false],
  hasUnsettledEntry: [true, false],
  isAgentApiEnabled: [true, false],
  hasDaysToPlace: [true, false],
  isOpenAccepted: [true, false],
  writes: [[]],
  guideCursor: ['crosshair'],
  landedLink: [NEW_LANDING],
  landedTarget: [{ kind: 'task', taskUid: NEW_LANDING.successorUid }],
  landedRelatedTasks: [[], [NEW_LANDING.predecessorUid]],
  chosenRegion: ['UTC+01:00'],
  isOtherThanShownBase: [true, false],
  chosenWay: ['keepGlobalTime', 'keepLocalTime'],
  shiftMinutes: [0, 90, -30],
  newStartDate: ['', '2029-03-05', '2029-04-02'],
  calendarDraft: [CLEAN_CALENDAR_DRAFT],
}

// Why: the arms are the children of the composite `armed`, which has no initial child; the
// event's armKind names the child the cell `armed.{armKind}` enters (JDG-2364).
const ARM_KINDS = STATES.filter((s) => s.parent === 'armModeStateMachine.armed').map(
  (s) => axisAndPath(s.key).path[1] as string,
)

// Spec: T-280, FR-016
function armEvent(armKind: string, carried = 'SH-1'): Loose {
  return {
    type: 'armEntryPressed',
    armKind,
    shapeKind: armKind === 'taskShapeArmed' ? carried : null,
    glyph: armKind === 'milestoneShapeArmed' ? (carried === 'SH-1' ? 'SH-5' : carried) : null,
  }
}

function eventVariants(ev: EvRow): Loose[] {
  if (ev.key === 'armEntryPressed') return ARM_KINDS.map((k) => armEvent(k))
  let variants: Loose[] = [{ type: ev.key }]
  for (const c of ev.carries) {
    const values = EVENT_CARRIED_VARIANTS[c.name]
    if (values === undefined) throw new Error(`no sample for carried value ${c.name}`)
    variants = variants.flatMap((v) => values.map((x) => ({ ...v, [c.name]: x })))
  }
  return variants
}

function describeValue(v: unknown): string {
  if (v === CHOICE) return 'choice'
  if (v === NO_CHOICE) return 'noChoice'
  return typeof v === 'object' && v !== null ? 'value' : String(v)
}

function describeCarried(value: Loose, skip: string): string {
  const shown = Object.entries(value)
    .filter(([k]) => k !== skip && k !== 'child')
    .map(([k, v]) => `${k}=${describeValue(v)}`)
  return shown.length === 0 ? '' : `(${shown.join(', ')})`
}

function holds(session: ScreenSession, key: string): boolean {
  if (key === ROOT) return true
  const { axis, path } = axisAndPath(key)
  const now = kindPath(screenOf(session)[axis])
  return path.every((segment, i) => now[i] === segment)
}

function scopeOf(session: ScreenSession, event: Loose): GuardScope {
  return { region: 'screen', values: screenOf(session), event }
}

function termTrue(session: ScreenSession, event: Loose, g: Guard): boolean {
  return termHolds(scopeOf(session, event), g)
}

function nested(path: readonly string[]): Loose | undefined {
  const [kind, ...rest] = path
  if (kind === undefined) return undefined
  const child = nested(rest)
  return child === undefined ? { kind } : { kind, child }
}

type Firing = { row: TnRow; axes: string[] }

function firingRows(session: ScreenSession, event: Loose): Firing[] {
  const fired: Firing[] = []
  for (const row of TRANSITIONS) {
    if (row.event !== event['type']) continue
    if (!row.from.some((conj) => conj.every((key) => holds(session, key)))) continue
    if (!(row.guard ?? []).every((g) => termTrue(session, event, g))) continue
    fired.push({ row, axes: row.to === 'self' ? [] : row.to.map((k) => axisAndPath(k).axis) })
  }
  return fired
}

function targetPath(key: string, event: Loose): string[] {
  return completePath(key.replace(/\{(\w+)\}/g, (_, name: string) => String(event[name])))
}

function stateRow(key: string): SmRow | undefined {
  return STATES.find((s) => s.key === key)
}

// Spec: SD-1, SD-3
// Why: the exits a cell runs (innermost first) and the entries (outermost first), as UML runs them;
// a transition to itself neither enters nor leaves.
function crossingOf(session: ScreenSession, row: TnRow, event: Loose): { exits: StateEffect[]; entries: StateEffect[] } {
  const crossing: { exits: StateEffect[]; entries: StateEffect[] } = { exits: [], entries: [] }
  if (row.to === 'self') return crossing
  for (const to of row.to) {
    const machine = to.split('.')[0] ?? ''
    const now = kindPath(screenOf(session)[axisAndPath(to).axis])
    const next = targetPath(to, event)
    let common = 0
    while (common < now.length && common < next.length && now[common] === next[common]) common += 1
    for (let depth = now.length; depth > common; depth -= 1) {
      const exit = stateRow(`${machine}.${now.slice(0, depth).join('.')}`)?.exit
      if (exit !== undefined) crossing.exits.push(exit)
    }
    for (let depth = common + 1; depth <= next.length; depth += 1) {
      const entry = stateRow(`${machine}.${next.slice(0, depth).join('.')}`)?.entry
      if (entry !== undefined) crossing.entries.push(entry)
    }
  }
  return crossing
}

function effectsOf(list: readonly StateEffect[]): string[] {
  return list.flatMap((one) => (one.effect === undefined ? [] : [one.effect]))
}

function cellEffects(session: ScreenSession, row: TnRow, event: Loose): string[] {
  const own = row.effect === null ? [] : [row.effect.name]
  const crossing = crossingOf(session, row, event)
  return [...effectsOf(crossing.exits), ...own, ...effectsOf(crossing.entries)]
}

// Spec: SD-1
// Why: an exit / entry with `raises` runs no effect; it raises an event of the same region.
function raisedBy(session: ScreenSession, row: TnRow, event: Loose): string[] {
  const crossing = crossingOf(session, row, event)
  return [...crossing.exits, ...crossing.entries].flatMap((one) => (one.raises === undefined ? [] : [one.raises]))
}

function raisedEvent(key: string): Loose {
  const ev = EVENTS.find((one) => one.key === key)
  if (ev === undefined) throw new Error(`a state raises ${key}, which region ${ROOT} does not define`)
  if (ev.carries.length > 0) throw new Error(`the raised event ${key} carries values this oracle cannot tell`)
  return { type: key }
}

// Why: the session one step produced, as far as the table tells it: each axis a cell moves stands on
// the cell's target kind (a raised event's cells read the kinds only).
function predictedAfter(session: ScreenSession, rows: readonly Firing[], event: Loose): ScreenSession {
  const axes: Record<string, Loose> = {}
  for (const f of rows) {
    if (f.row.to === 'self') continue
    for (const to of f.row.to) axes[axisAndPath(to).axis] = nested(targetPath(to, event)) as Loose
  }
  return withAxes(session, axes)
}

type Stage = { readonly session: ScreenSession; readonly event: Loose; readonly rows: Firing[] }

// Spec: SD-1
// Why: a raised event is taken after the step that raised it (the schema's stateEffect), so the stages
// are the event's own step, then each raised event's step on the session before it, recursively.
function stagesOf(session: ScreenSession, event: Loose, depth = 0): { stages: Stage[]; end: ScreenSession } {
  if (depth > 8) throw new Error(`raised events do not settle after ${String(event['type'])}`)
  const rows = firingRows(session, event)
  const stages: Stage[] = [{ session, event, rows }]
  let end = predictedAfter(session, rows, event)
  for (const key of rows.flatMap((f) => raisedBy(session, f.row, event))) {
    const more = stagesOf(end, raisedEvent(key), depth + 1)
    stages.push(...more.stages)
    end = more.end
  }
  return { stages, end }
}

function isAxis(value: unknown): boolean {
  return typeof value === 'object' && value !== null && 'kind' in value
}

// Spec: SD-3, SF-3
function expectStepMatchesManuscript(session: ScreenSession, event: Loose): void {
  const { stages } = stagesOf(session, event)
  for (const stage of stages) {
    const claimed = stage.rows.flatMap((f) => f.axes)
    expect(new Set(claimed).size, `rows share an axis: ${stage.rows.map((f) => f.row.id).join(', ')}`).toBe(claimed.length)
  }
  const rows = stages.flatMap((stage) => stage.rows.map((f) => ({ ...f, stage })))

  const result = step(session, event)
  if (rows.length === 0) {
    expect(result.state, 'no cell: the same session reference').toBe(session)
    expect(result.effects, 'no cell: the shared NO_EFFECTS').toBe(NO_EFFECTS)
    return
  }

  const before = screenOf(session)
  const after = screenOf(result.state)
  for (const axis of Object.keys(before).filter((k) => isAxis(before[k]))) {
    // Why: a raised event's cell moves the axis after the step that raised it, so the last mover wins.
    const moved = [...rows].reverse().find((f) => f.axes.includes(axis))
    if (moved !== undefined) {
      const to = (moved.row.to as readonly string[]).find((k) => axisAndPath(k).axis === axis) as string
      expect(kindPath(after[axis]), `${moved.row.id}: ${axis} lands on ${to}`).toEqual(targetPath(to, moved.stage.event))
      continue
    }
    const selfRow = rows.find(
      (f) => f.row.to === 'self' && f.row.from.flat().some((k) => k !== ROOT && axisAndPath(k).axis === axis),
    )
    if (selfRow !== undefined) {
      expect(kindPath(after[axis]), `${selfRow.row.id}: ${axis} stays in its kind`).toEqual(kindPath(before[axis]))
    } else {
      expect(after[axis], `no row names ${axis}: its value is kept`).toBe(before[axis])
    }
  }

  const expected = rows.flatMap((f) => cellEffects(f.stage.session, f.row, f.stage.event)).sort()
  const effects = result.effects.map((e) => e as unknown as Loose)
  expect(effects.map((e) => String(e['type'])).sort(), `effects of ${rows.map((f) => f.row.id).join(', ')}`).toEqual(
    expected,
  )
  for (const f of rows) {
    const reason = f.row.effect?.row
    if (reason === undefined) continue
    const effect = effects.find((e) => e['type'] === f.row.effect?.name)
    expect(effect?.['reason'], `${f.row.id}: the notification carries ${reason}`).toBe(reason)
  }
}

describe('T-280 initial kinds: emptyScreenSession holds every machine in its initial kind', () => {
  const axes = [...new Set(leafStates.map((s) => axisAndPath(s.key).axis))]
  it.each(axes)('axis %s', (axis) => {
    const initialTop = STATES.find((s) => s.parent === ROOT && s.initial && axisAndPath(s.key).axis === axis)
    expect(initialTop).toBeDefined()
    expect(kindPath(screenOf(emptyScreenSession)[axis])).toEqual(completePath((initialTop as SmRow).key))
  })
})

type PairCase = { name: string; session: ScreenSession; event: Loose }
const pairCases: PairCase[] = []
for (const sm of leafStates) {
  const { axis } = axisAndPath(sm.key)
  for (const value of valuesFor(sm.key)) {
    const session = withAxes(emptyScreenSession, { [axis]: value })
    for (const ev of EVENTS) {
      for (const event of eventVariants(ev)) {
        const name = `${sm.id}${describeCarried(value, 'kind')} x ${ev.id}${describeCarried(event, 'type')}`
        pairCases.push({ name, session, event })
      }
    }
  }
}

describe('SD-3 (T-280): every kind x every event lands where the table cells say, or returns the same reference', () => {
  it.each(pairCases.map((c) => [c.name, c] as const))('%s', (_, c) => {
    expectStepMatchesManuscript(c.session, c.event)
  })
})

describe('SD-3 guards on another machine: watermarkEntryPressed and watermarkUnlockMatched with the combination built', () => {
  const unlockOpen = (): ScreenSession =>
    withAxes(emptyScreenSession, { currentDialogDisplayState: { kind: 'open', surfaceName: UNLOCK_SURFACE } })

  it('dialogDisplayStateMachine.closed x watermarkEntryPressed [in watermarkDisplayStateMachine.shown] opens the U-60 surface', () => {
    const session = sessionIn('watermarkDisplayStateMachine.shown', 'dialogDisplayStateMachine.closed')
    expectStepMatchesManuscript(session, { type: 'watermarkEntryPressed' })
    const surface = screenOf(step(session, { type: 'watermarkEntryPressed' }).state)['currentDialogDisplayState'] as Loose
    expect(surface['surfaceName']).toBe(UNLOCK_SURFACE)
  })

  it('unmet: watermarkDisplayStateMachine.shown & dialogDisplayStateMachine.open x watermarkEntryPressed returns the same reference', () => {
    expectStepMatchesManuscript(sessionIn('watermarkDisplayStateMachine.shown', 'dialogDisplayStateMachine.open'), {
      type: 'watermarkEntryPressed',
    })
  })

  it('watermarkDisplayStateMachine.hidden & dialogDisplayStateMachine.closed x watermarkEntryPressed opens nothing', () => {
    const session = sessionIn('watermarkDisplayStateMachine.hidden', 'dialogDisplayStateMachine.closed')
    expectStepMatchesManuscript(session, { type: 'watermarkEntryPressed' })
    expect(kindPath(screenOf(step(session, { type: 'watermarkEntryPressed' }).state)['currentDialogDisplayState'])).toEqual(['closed'])
  })

  it('watermarkDisplayStateMachine.shown & dialogDisplayStateMachine.open(U-60) x watermarkUnlockMatched hides and closes', () => {
    const result = step(unlockOpen(), { type: 'watermarkUnlockMatched' })
    expect(kindPath(screenOf(result.state)['currentWatermarkDisplayState'])).toEqual(['hidden'])
    expect(kindPath(screenOf(result.state)['currentDialogDisplayState'])).toEqual(['closed'])
    expectStepMatchesManuscript(unlockOpen(), { type: 'watermarkUnlockMatched' })
  })

  it('unmet: watermarkDisplayStateMachine.hidden & dialogDisplayStateMachine.open(U-60) x watermarkUnlockMatched returns the same reference', () => {
    const session = withAxes(unlockOpen(), { currentWatermarkDisplayState: valueFor('watermarkDisplayStateMachine.hidden') })
    expectStepMatchesManuscript(session, { type: 'watermarkUnlockMatched' })
  })
})

describe('SD-3 guards across two machines: currentDialogDisplayState and currentPropertiesPanelContentState on escapePressed and surfaceCloseAsked', () => {
  const surfaceAndPanel = [
    ['selectionDisplayed', sessionIn('dialogDisplayStateMachine.open', 'propertiesPanelContentStateMachine.selectionDisplayed')],
    ['documentSettingsDisplayed', sessionIn('dialogDisplayStateMachine.open', 'propertiesPanelContentStateMachine.documentSettingsDisplayed')],
  ] as const

  it.each(surfaceAndPanel.flatMap(([p, s]) => RUNGS.map((rung) => [`surface.open & properties.${p} x rung=${rung}`, s, rung] as const)))(
    'escapePressed (isRungPropertiesPanel, DFC-2720): %s',
    (_, session, rung) => {
      expectStepMatchesManuscript(session, { type: 'escapePressed', rung })
    },
  )

  it.each(surfaceAndPanel.flatMap(([p, s]) => (['surface', 'panel'] as const).map((t) => [`surface.open & properties.${p} x target=${t}`, s, t] as const)))(
    'surfaceCloseAsked: %s',
    (_, session, target) => {
      expectStepMatchesManuscript(session, { type: 'surfaceCloseAsked', target })
    },
  )
})

const PANEL = 'propertiesPanelContentStateMachine'
const PANEL_AXIS = axisAndPath(`${PANEL}.hidden`).axis
const SETTINGS_SHOWN_KEY = `${PANEL}.documentSettingsDisplayed`
const SETTINGS_LEFT = stateRow(SETTINGS_SHOWN_KEY)?.exit?.raises
// Why: the receivers are read from the table: every cell on the raised event, standing on the state it leaves.
const LEFT_CELLS = TRANSITIONS.filter((row) => row.event === SETTINGS_LEFT && row.to !== 'self')
const HELD_DRAFTS = LEFT_CELLS.map((row) => row.from[0]?.[0] as string)
const PANEL_EVENTS = [...new Set(TRANSITIONS.filter((row) => row.from.some((conj) => conj[0]?.startsWith(`${PANEL}.`) === true)).map((row) => row.event))]
const PANEL_LEAVES = leafStates.filter((s) => s.key.startsWith(`${PANEL}.`)).map((s) => s.key)

// Spec: FR-072, FR-156, FR-157, FR-159, SD-1
describe('DFC-3742 (T-280, rule 07 R4): leaving documentSettingsDisplayed raises documentSettingsLeft, and the held drafts drop in the same call', () => {
  it('premise: the exit of documentSettingsDisplayed raises documentSettingsLeft, and three drafts take it', () => {
    expect(SETTINGS_LEFT).toBe('documentSettingsLeft')
    expect(stateRow(SETTINGS_SHOWN_KEY)?.exit?.effect, 'a raised event is not an effect').toBeUndefined()
    expect(HELD_DRAFTS.map((key) => key.split('.')[0]).sort()).toEqual([
      'scheduleDataTimeZoneDraftStateMachine',
      'timeShiftDraftStateMachine',
      'wholeScheduleShiftDraftStateMachine',
    ])
  })

  const cases = PANEL_LEAVES.flatMap((panel) =>
    EVENTS.filter((ev) => PANEL_EVENTS.includes(ev.key)).flatMap((ev) =>
      eventVariants(ev).map((event) => [`${panel} x ${ev.id}${describeCarried(event, 'type')}`, panel, event] as const),
    ),
  )

  it.each(cases)('drafts held, %s', (_, panel, event) => {
    const session = sessionIn(...HELD_DRAFTS, panel)
    expectStepMatchesManuscript(session, event)
    const before = screenOf(session)
    const after = screenOf(step(session, event).state)
    const left = kindPath(before[PANEL_AXIS])[0] === 'documentSettingsDisplayed' && kindPath(after[PANEL_AXIS])[0] !== 'documentSettingsDisplayed'
    for (const row of LEFT_CELLS) {
      const axis = axisAndPath(row.from[0]?.[0] as string).axis
      if (left) expect(kindPath(after[axis]), `the panel left the settings: ${row.id}`).toEqual(targetPath((row.to as readonly string[])[0] as string, {}))
      else expect(after[axis], `the panel did not leave the settings: ${axis} is kept`).toBe(before[axis])
    }
  })
})

describe('IMPS-727 (CR-856): only the window closed and a replaced document drop the calendar draft; other surfaces keep it', () => {
  const draftedWith = (...more: string[]): ScreenSession =>
    withAxes(sessionIn('calendarDraftStateMachine.drafted', ...more), {
      currentDialogDisplayState: { kind: 'open', surfaceName: 'U-54' },
    })
  const cases: readonly (readonly [string, readonly string[], Loose, boolean])[] = [
    ['another surface by surfaceEntryPressed(U-30)', [], { type: 'surfaceEntryPressed', surfaceName: 'U-30' }, false],
    ['another surface by surfaceRaisedByFlow(U-56)', [], { type: 'surfaceRaisedByFlow', surfaceName: 'U-56' }, false],
    ['the watermark surface by watermarkEntryPressed', ['watermarkDisplayStateMachine.shown'], { type: 'watermarkEntryPressed' }, false],
    ['the surface closed by escapePressed(rung=surface)', [], { type: 'escapePressed', rung: 'surface' }, false],
    ['the surface closed by surfaceCloseAsked(target=surface)', [], { type: 'surfaceCloseAsked', target: 'surface' }, false],
    ['the window closed by holidaySettingsWindowClosed', [], { type: 'holidaySettingsWindowClosed' }, true],
    ['the document replaced by documentReplacedByOpenOrNew', [], { type: 'documentReplacedByOpenOrNew' }, true],
  ]

  // Spec: IMPS-727, WC-11
  it.each(cases)('calendarDraftStateMachine.drafted (U-54 open): %s', (_, more, event, leaves) => {
    const session = draftedWith(...more)
    expectStepMatchesManuscript(session, event)
    expect(kindPath(screenOf(step(session, event).state)['currentCalendarDraftState'])).toEqual([leaves ? 'untouched' : 'drafted'])
  })
})

describe('SD-3 guard isSameArm (currentArmModeState x armEntryPressed): same kind and same carried value', () => {
  const armedChild = (session: ScreenSession): Loose => (screenOf(session)['currentArmModeState'] as Loose)['child'] as Loose

  it('not isSameArm: armModeStateMachine.armed.taskShapeArmed(SH-1) x armEntryPressed(taskShapeArmed, SH-2) stays armed on SH-2', () => {
    const session = sessionIn('armModeStateMachine.armed.taskShapeArmed')
    expectStepMatchesManuscript(session, armEvent('taskShapeArmed', 'SH-2'))
    expect(armedChild(step(session, armEvent('taskShapeArmed', 'SH-2')).state)['shapeKind']).toBe('SH-2')
  })

  it('not isSameArm: armModeStateMachine.armed.milestoneShapeArmed(SH-5) x armEntryPressed(milestoneShapeArmed, other glyph) stays armed on it', () => {
    const session = sessionIn('armModeStateMachine.armed.milestoneShapeArmed')
    expectStepMatchesManuscript(session, armEvent('milestoneShapeArmed', 'SH-5b'))
    expect(armedChild(step(session, armEvent('milestoneShapeArmed', 'SH-5b')).state)['glyph']).toBe('SH-5b')
  })
})

const HELP = 'helpDisplayStateMachine'
const SEARCH = 'searchWindowDisplayStateMachine'
const HELP_AXIS = axisAndPath(`${HELP}.hidden`).axis
const SEARCH_AXIS = axisAndPath(`${SEARCH}.hidden`).axis
const leavesOf = (machine: string): string[] => leafStates.filter((s) => s.key.startsWith(`${machine}.`)).map((s) => s.key)
const HELP_LEAVES = leavesOf(HELP)
const SHOWN_HELP_LEAVES = HELP_LEAVES.filter((k) => k !== `${HELP}.hidden`)
const SEARCH_LEAVES = leavesOf(SEARCH)

function rawMachine(name: string): RawRegion['machines'][number] {
  const machine = (RAW_REGION as RawRegion).machines.find((m) => m.name === name)
  if (machine === undefined) throw new Error(`state-machines.json has no machine ${name}`)
  return machine
}

function effectTypesOf(session: ScreenSession, event: Loose): string[] {
  return step(session, event).effects.map((e) => String((e as unknown as Loose)['type'])).sort()
}

describe('T-280 manuscript: helpDisplayStateMachine holds the states and cells CR-574 4.8 names', () => {
  const machine = rawMachine(HELP)

  it('states hidden (initial), shown, shown.normal (initial child), shown.minimized, shown.maximized (S-435, WB-1..WB-3)', () => {
    expect(machine.states.map((s) => [s.key, s.parent, s.initial])).toEqual([
      ['hidden', null, true],
      ['shown', null, false],
      ['shown.normal', 'shown', true],
      ['shown.minimized', 'shown', false],
      ['shown.maximized', 'shown', false],
    ])
  })

  it('HN-2: no escapePressed cell stands on shown.minimized or on the parent shown, and RG-16 lists only normal and maximized', () => {
    expect(Object.keys(machine.transitions['escapePressed'] ?? {}).sort()).toEqual(['shown.maximized', 'shown.normal'])
    const rungs = (MANUSCRIPT as unknown as { priorities: { rungs: { id: string; states: { in?: string }[] }[] } }).priorities.rungs
    const rg16 = rungs.find((r) => r.id === 'RG-16')
    expect(rg16?.states.map((s) => s.in).filter((k) => k?.startsWith(`${HELP}.`) === true)).toEqual([
      `${HELP}.shown.normal`,
      `${HELP}.shown.maximized`,
    ])
  })

  it('HN-5, FR-036: helpEntryPressed seeds the language only from hidden; shown.minimized goes to shown.normal with no effect', () => {
    const cells = machine.transitions['helpEntryPressed'] ?? {}
    expect(Object.keys(cells).sort()).toEqual(['hidden', 'shown.minimized'])
    expect(cells['hidden']).toMatchObject({ to: 'shown.normal', effect: 'seedHelpLanguage' })
    expect(cells['shown.minimized']).toMatchObject({ to: 'shown.normal' })
    expect((cells['shown.minimized'] as RawBranch).effect).toBeUndefined()
  })
})

describe('CR-574 4.8 (T-280): helpDisplayStateMachine cells against advanceScreenSession', () => {
  it('hidden x helpEntryPressed -> shown.normal / seedHelpLanguage (FR-036, FR-038, WB-1)', () => {
    const session = sessionIn(`${HELP}.hidden`)
    expectStepMatchesManuscript(session, { type: 'helpEntryPressed' })
    expect(kindPath(screenOf(step(session, { type: 'helpEntryPressed' }).state)[HELP_AXIS])).toEqual(['shown', 'normal'])
    expect(effectTypesOf(session, { type: 'helpEntryPressed' })).toEqual(['seedHelpLanguage'])
  })

  it('HN-5: shown.minimized x helpEntryPressed -> shown.normal, no seedHelpLanguage, helpLanguage kept', () => {
    const session = sessionIn(`${HELP}.shown.minimized`)
    const result = step(session, { type: 'helpEntryPressed' })
    expect(kindPath(screenOf(result.state)[HELP_AXIS])).toEqual(['shown', 'normal'])
    expect(result.effects).toEqual([])
    expect(screenOf(result.state)['helpLanguage']).toBe(screenOf(session)['helpLanguage'])
  })

  it.each([`${HELP}.shown.normal`, `${HELP}.shown.maximized`])('%s x helpEntryPressed: no cell, the same reference', (key) => {
    const session = sessionIn(key)
    expect(step(session, { type: 'helpEntryPressed' }).state).toBe(session)
  })

  it.each(HELP_LEAVES)('seedHelpLanguage fires only on hidden x helpEntryPressed: %s', (key) => {
    const session = sessionIn(key)
    for (const type of ['helpEntryPressed', 'helpMinimizeToggled', 'helpMaximizeToggled']) {
      const seeded = effectTypesOf(session, { type }).filter((t) => t === 'seedHelpLanguage').length
      expect(seeded, `${key} x ${type}`).toBe(key === `${HELP}.hidden` && type === 'helpEntryPressed' ? 1 : 0)
    }
  })

  it.each(HELP_LEAVES)('S-434 root cell: %s x helpLanguageChosen -> writeHelpLanguage only, the help window kept', (key) => {
    const session = sessionIn(key)
    const event = { type: 'helpLanguageChosen', helpLanguage: 'en' }
    expect(effectTypesOf(session, event)).toEqual(['writeHelpLanguage'])
    expect(screenOf(step(session, event).state)[HELP_AXIS]).toBe(screenOf(session)[HELP_AXIS])
  })

  it.each(HELP_LEAVES)('HN-6: %s x screenLanguageChosen -> storeScreenLanguage only, never the help language', (key) => {
    const session = sessionIn(key)
    const event = { type: 'screenLanguageChosen', screenLanguage: 'en' }
    expect(effectTypesOf(session, event)).toEqual(['storeScreenLanguage'])
    expect(screenOf(step(session, event).state)[HELP_AXIS]).toBe(screenOf(session)[HELP_AXIS])
  })

  it.each(RUNGS.map((rung) => [rung] as const))('HN-2: shown.minimized x escapePressed(rung=%s) leaves the help as it is', (rung) => {
    const session = sessionIn(`${HELP}.shown.minimized`)
    expectStepMatchesManuscript(session, { type: 'escapePressed', rung })
    expect(screenOf(step(session, { type: 'escapePressed', rung }).state)[HELP_AXIS]).toBe(screenOf(session)[HELP_AXIS])
  })
})

describe('HN-4 and RG-3 (T-280, T-283): the help and another surface stand together', () => {
  const raising: readonly (readonly [string, readonly string[], Loose])[] = [
    ['surfaceEntryPressed', [], { type: 'surfaceEntryPressed', surfaceName: 'U-30' }],
    ['surfaceRaisedByFlow', [], { type: 'surfaceRaisedByFlow', surfaceName: 'U-56' }],
    ['watermarkEntryPressed', ['watermarkDisplayStateMachine.shown'], { type: 'watermarkEntryPressed' }],
  ]
  const cases = SHOWN_HELP_LEAVES.flatMap((help) =>
    raising.map(([label, more, event]) => [`${help} x ${label}`, help, more, event] as const),
  )

  it.each(cases)('HN-4: %s opens the surface and keeps the help', (_, help, more, event) => {
    const session = sessionIn(help, 'dialogDisplayStateMachine.closed', ...more)
    expectStepMatchesManuscript(session, event)
    const after = screenOf(step(session, event).state)
    expect(kindPath(after['currentDialogDisplayState'])).toEqual(['open'])
    expect(after[HELP_AXIS]).toBe(screenOf(session)[HELP_AXIS])
  })

  const standing = [`${HELP}.shown.normal`, `${HELP}.shown.maximized`]

  it.each(standing)('IN-4, RG-3: surface open & %s x escapePressed(rung=surface) closes the surface first, keeps the help', (help) => {
    const session = sessionIn('dialogDisplayStateMachine.open', help)
    const event = { type: 'escapePressed', rung: 'surface' }
    expectStepMatchesManuscript(session, event)
    const after = screenOf(step(session, event).state)
    expect(kindPath(after['currentDialogDisplayState'])).toEqual(['closed'])
    expect(after[HELP_AXIS]).toBe(screenOf(session)[HELP_AXIS])
  })

  it.each(standing)('IC-52: surface open & %s x surfaceCloseAsked(target=surface) closes the surface only', (help) => {
    const session = sessionIn('dialogDisplayStateMachine.open', help)
    const event = { type: 'surfaceCloseAsked', target: 'surface' }
    expectStepMatchesManuscript(session, event)
    expect(screenOf(step(session, event).state)[HELP_AXIS]).toBe(screenOf(session)[HELP_AXIS])
  })
})

describe('CR-571 (T-280, T-330, T-332): searchWindowDisplayStateMachine cells', () => {
  it.each(SEARCH_LEAVES)('SV-2: %s x searchEntryPressed emits focusSearchWord once', (key) => {
    const session = sessionIn(key)
    expectStepMatchesManuscript(session, { type: 'searchEntryPressed' })
    expect(effectTypesOf(session, { type: 'searchEntryPressed' })).toEqual(['focusSearchWord'])
    const landed = kindPath(screenOf(step(session, { type: 'searchEntryPressed' }).state)[SEARCH_AXIS])
    expect(landed).toEqual(key === `${SEARCH}.shown.maximized` ? ['shown', 'maximized'] : ['shown', 'normal'])
  })

  it.each(SEARCH_LEAVES)('SV-14: %s x searchWindowClosePressed closes a shown panel', (key) => {
    const session = sessionIn(key)
    const event = { type: 'searchWindowClosePressed' }
    expectStepMatchesManuscript(session, event)
    const result = step(session, event)
    if (key === `${SEARCH}.hidden`) expect(result.state).toBe(session)
    else expect(kindPath(screenOf(result.state)[SEARCH_AXIS])).toEqual(['hidden'])
  })

  it.each(SEARCH_LEAVES)('SJ-3: %s x searchHitJumped restores only a maximized panel', (key) => {
    const session = sessionIn(key)
    const event = { type: 'searchHitJumped' }
    expectStepMatchesManuscript(session, event)
    const result = step(session, event)
    if (key === `${SEARCH}.shown.maximized`) expect(kindPath(screenOf(result.state)[SEARCH_AXIS])).toEqual(['shown', 'normal'])
    else expect(result.state).toBe(session)
  })
})

describe('SD-3 (T-280): branches the generated sweep does not reach (the safety net before the hand-written ifs move into a table)', () => {
  // Spec: T-280, IC-52
  // Why: the row is dialogDisplayStateMachine / propertiesPanelContentStateMachine / helpDisplayStateMachine x surfaceCloseAsked (IC-52)
  // Why: each row of the table is guarded by one target (isSurfaceTarget, isPanelTarget, isHelpTarget); a target that names none of them has no row.
  it('IC-52: surfaceCloseAsked naming no surface, panel or help window changes nothing and returns the same reference', () => {
    const session = sessionIn(
      'dialogDisplayStateMachine.open',
      'propertiesPanelContentStateMachine.selectionDisplayed',
      'helpDisplayStateMachine.shown.normal',
    )
    const event = { type: 'surfaceCloseAsked', target: 'none' }
    expectStepMatchesManuscript(session, event)
    const result = step(session, event)
    expect(result.state).toBe(session)
    expect(result.effects).toBe(NO_EFFECTS)
  })

  // Spec: T-280, FO-14, FR-156
  // Why: the row is scheduleDataTimeZoneDraftStateMachine drafted x baseTimeZoneChosen [isOtherThanShownBase] (FO-14, FR-156; the row rewrites chosenRegion)
  // Why: choosing again the region the draft already holds rewrites chosenRegion with the same value, so the session is the same reference (SD-3).
  it('FO-14: drafted(UTC+09:00) x baseTimeZoneChosen(UTC+09:00, other than the shown base) returns the same reference', () => {
    const session = sessionIn('scheduleDataTimeZoneDraftStateMachine.drafted')
    const held = screenOf(session)['currentScheduleDataTimeZoneDraftState'] as Loose
    expect(held['chosenRegion']).toBe('UTC+09:00')
    const event = { type: 'baseTimeZoneChosen', chosenRegion: 'UTC+09:00', isOtherThanShownBase: true }
    expectStepMatchesManuscript(session, event)
    const result = step(session, event)
    expect(result.state).toBe(session)
    expect(result.effects).toBe(NO_EFFECTS)
  })

  it('FO-14: drafted(UTC+09:00) x baseTimeZoneChosen(UTC+01:00, other than the shown base) rewrites chosenRegion', () => {
    const session = sessionIn('scheduleDataTimeZoneDraftStateMachine.drafted')
    const event = { type: 'baseTimeZoneChosen', chosenRegion: 'UTC+01:00', isOtherThanShownBase: true }
    expectStepMatchesManuscript(session, event)
    const after = screenOf(step(session, event).state)['currentScheduleDataTimeZoneDraftState'] as Loose
    expect(after).toEqual({ kind: 'drafted', chosenRegion: 'UTC+01:00' })
  })

  // Spec: T-280, FR-016, AR-2, AR-3
  // Why: the row is armModeStateMachine notArmed x armEntryPressed -> armed.{armKind} (FR-016, AR-2, AR-3)
  // Why: the press translation carries shapeKind with taskShapeArmed and glyph with milestoneShapeArmed every time (RVF-50); an event that omits it is a defect of the caller and is thrown, not drawn.
  it.each([
    ['taskShapeArmed', { type: 'armEntryPressed', armKind: 'taskShapeArmed', shapeKind: null, glyph: null }],
    ['milestoneShapeArmed', { type: 'armEntryPressed', armKind: 'milestoneShapeArmed', shapeKind: null, glyph: null }],
  ])('FR-016: armEntryPressed(%s) that carries no shapeKind / glyph throws', (_, event) => {
    const session = sessionIn('armModeStateMachine.notArmed')
    expect(() => step(session, event)).toThrow(RangeError)
  })

  // Spec: T-280, S-99g, OP-3
  // Why: the row is dialogDisplayStateMachine open x surfaceEntryPressed [isAnotherSurface & isFlowAwaitingAnswer] -> raiseNotification RS-27 (S-99g, OP-3)
  // Why: U-56 and U-61 are the surfaces that wait for the open flow's answer; another entrance pressed over them is told (RS-27) and does not replace them.
  it.each(['U-56', 'U-61'])('OP-3: %s awaiting the flow answer x surfaceEntryPressed(U-30) raises RS-27 and keeps the surface', (waiting) => {
    const session = withAxes(emptyScreenSession, { currentDialogDisplayState: { kind: 'open', surfaceName: waiting } })
    const event = { type: 'surfaceEntryPressed', surfaceName: 'U-30' }
    expectStepMatchesManuscript(session, event)
    const result = step(session, event)
    expect(result.effects).toEqual([{ type: 'raiseNotification', reason: 'RS-27' }])
    expect(screenOf(result.state)['currentDialogDisplayState']).toBe(screenOf(session)['currentDialogDisplayState'])
  })

  it('OP-3: U-56 awaiting the flow answer x surfaceRaisedByFlow(U-30) raises no notification (only a pressed entrance is told)', () => {
    const session = withAxes(emptyScreenSession, { currentDialogDisplayState: { kind: 'open', surfaceName: 'U-56' } })
    const event = { type: 'surfaceRaisedByFlow', surfaceName: 'U-30' }
    expectStepMatchesManuscript(session, event)
    expect(step(session, event).effects.some((e) => (e as unknown as Loose)['type'] === 'raiseNotification')).toBe(false)
  })

  // Spec: T-280, IN-4, RO-1
  // Why: the row is resourceListWindowDisplayStateMachine shown.normal / shown.maximized x escapePressed [isRungResourceList] -> hidden (IN-4, RO-1)
  // Why: leaving `shown` lets the resource list's Schedule Filter go (TV-8); the table's exit effect is read from the manuscript by the oracle.
  it.each(['resourceListWindowDisplayStateMachine.shown.normal', 'resourceListWindowDisplayStateMachine.shown.maximized'])(
    'IN-4: %s x escapePressed(resourceList) hides the window and lets its Schedule Filter go',
    (key) => {
      const session = sessionIn(key)
      const event = { type: 'escapePressed', rung: 'resourceList' }
      expectStepMatchesManuscript(session, event)
      const result = step(session, event)
      expect(kindPath(screenOf(result.state)['currentResourceListWindowDisplayState'])).toEqual(['hidden'])
      expect(result.effects.map((e) => (e as unknown as Loose)['type'])).toEqual(['letResourceListScheduleFilterGo'])
    },
  )

  it('IN-4: resourceListWindowDisplayStateMachine.hidden x escapePressed(resourceList) returns the same reference', () => {
    const session = sessionIn('resourceListWindowDisplayStateMachine.hidden')
    expectStepMatchesManuscript(session, { type: 'escapePressed', rung: 'resourceList' })
    expect(step(session, { type: 'escapePressed', rung: 'resourceList' }).state).toBe(session)
  })
})
