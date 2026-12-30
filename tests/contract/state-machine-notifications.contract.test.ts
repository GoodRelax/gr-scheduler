// File: state-machine-notifications.contract.test: Contract test: table T-250 SD-3 -- the notifications manuscript (T-286) against advanceScreenSession.


import { describe, expect, it } from 'vitest'

import {
  advanceScreenSession,
  emptyScreenSession,
  type ScreenSession,
  type SessionEvent,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import { NO_EFFECTS } from '../../src/use-case/step-by-table/step-by-table'
import { termHolds } from './guard-language'
import { currentStateFieldOf, readStateMachineView } from './state-machine-manuscript'

type Carried = { readonly name: string }
type SmRow = {
  readonly id: string
  readonly key: string
  readonly parent: string | null
  readonly initial: boolean
  readonly carries: readonly Carried[]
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
type Notification = { readonly reason: string; readonly affectedCount: number | null; readonly callerName?: string }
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
    readonly states: readonly { readonly key: string; readonly parent: string | null; readonly initial: boolean; readonly carries: readonly Carried[] }[]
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
      states.push({ id: key, key, parent: s.parent === null ? raw.region : `${m.name}.${s.parent}`, initial: s.initial, carries: s.carries })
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

const REGIONS = (
  readStateMachineView() as {
    readonly regions: readonly RawRegion[]
  }
).regions.map(regionOf)

function regionNamed(name: string): Region {
  const region = REGIONS.find((r) => r.region === name)
  if (region === undefined) throw new Error(`state-machines.json has no region "${name}"`)
  return region
}

const NOTIFICATIONS = regionNamed('notifications')
const SCREEN = regionNamed('screen')

function leavesOf(region: Region): SmRow[] {
  return region.states.filter((s) => s.parent !== null && !region.states.some((t) => t.parent === s.key))
}

function axisAndPath(key: string): { axis: string; path: string[] } {
  const [machine, ...path] = key.split('.')
  if (machine === undefined) throw new Error(`state key ${key} has no machine`)
  // Why: the machine is named `...StateMachine` and the value holding its current state `current...State` (R4.4).
  return { axis: currentStateFieldOf(machine), path }
}

function regionsOf(session: ScreenSession): Loose {
  return session as unknown as Loose
}

function notificationsOf(session: ScreenSession): Loose {
  return regionsOf(session)['notifications'] as Loose
}

function kindOf(value: unknown): string {
  return String((value as Loose)['kind'])
}

function step(session: ScreenSession, event: Loose): ReturnType<typeof advanceScreenSession> {
  return advanceScreenSession(session, event as unknown as SessionEvent)
}

// Spec: NT-3, T-233
const OLDEST: Notification = { reason: 'RS-41', affectedCount: 3 }
const NEWEST: Notification = { reason: 'RS-35', affectedCount: null }
const ABSENT_REASON = 'RS-9'
const TIMED: Notification = { reason: 'RS-65', affectedCount: null }
const HIDDEN_REASON = 'RS-27'

const ON_SCREEN_VARIANTS: Record<string, readonly { label: string; value: Loose }[]> = {
  hidden: [{ label: 'hidden', value: { kind: 'hidden' } }],
  shown: [
    { label: 'shown[RS-41]', value: { kind: 'shown', standing: [OLDEST] } },
    { label: 'shown[RS-41, RS-35]', value: { kind: 'shown', standing: [OLDEST, NEWEST] } },
    { label: 'shown[RS-65]', value: { kind: 'shown', standing: [TIMED] } },
    { label: 'shown[RS-41, RS-65]', value: { kind: 'shown', standing: [OLDEST, TIMED] } },
  ],
}

function valuesOf(sm: SmRow): readonly { label: string; value: Loose }[] {
  const { axis, path } = axisAndPath(sm.key)
  const kind = path[0] as string
  if (axis === 'currentNotificationDisplayState') return ON_SCREEN_VARIANTS[kind] ?? []
  return [{ label: kind, value: { kind } }]
}

function withNotifications(axes: Loose): ScreenSession {
  return { ...regionsOf(emptyScreenSession), notifications: { ...notificationsOf(emptyScreenSession), ...axes } } as unknown as ScreenSession
}

// Spec: SS-6, T-286
function orthogonalSessions(): { name: string; session: ScreenSession }[] {
  const byAxis = new Map<string, { name: string; axes: Loose }[]>()
  for (const sm of leavesOf(NOTIFICATIONS)) {
    const { axis } = axisAndPath(sm.key)
    const list = byAxis.get(axis) ?? []
    for (const v of valuesOf(sm)) list.push({ name: `${sm.id} ${v.label}`, axes: { [axis]: v.value } })
    byAxis.set(axis, list)
  }
  let combos: { name: string; axes: Loose }[] = [{ name: '', axes: {} }]
  for (const list of byAxis.values()) {
    combos = combos.flatMap((c) =>
      list.map((v) => ({ name: c.name === '' ? v.name : `${c.name} & ${v.name}`, axes: { ...c.axes, ...v.axes } })),
    )
  }
  return combos.map((c) => ({ name: c.name, session: withNotifications(c.axes) }))
}

const NOTIFICATION_EVENT_VARIANTS: Record<string, readonly Loose[]> = {
  notificationRaised: [
    { reason: OLDEST.reason, affectedCount: 2, callerName: null },
    { reason: OLDEST.reason, affectedCount: null, callerName: null },
    { reason: ABSENT_REASON, affectedCount: 4, callerName: null },
    { reason: ABSENT_REASON, affectedCount: null, callerName: null },
    { reason: 'RS-6', affectedCount: null, callerName: null },
    { reason: HIDDEN_REASON, affectedCount: null, callerName: null },
    // Why: RS-106 and RS-107 carry the caller name the card keeps (AG-12, CR-916).
    { reason: 'RS-106', affectedCount: null, callerName: 'claude-ai' },
  ],
  notificationTimeElapsed: [{ reason: TIMED.reason }, { reason: OLDEST.reason }, { reason: ABSENT_REASON }],
  newestNotificationDismissAsked: [{}],
  notificationDismissPressed: [
    { reason: OLDEST.reason, callerName: null },
    { reason: NEWEST.reason, callerName: null },
    { reason: ABSENT_REASON, callerName: null },
  ],
  documentReplaced: [{}],
  changeDelivered: [{ silentWatchers: 0 }, { silentWatchers: 2 }],
}

function notificationEvents(): Loose[] {
  return NOTIFICATIONS.events.flatMap((ev) => {
    const variants = NOTIFICATION_EVENT_VARIANTS[ev.key]
    if (variants === undefined) throw new Error(`no sample for ${ev.id}`)
    return variants.map((v) => ({ type: ev.key, ...v }))
  })
}

function describeEvent(event: Loose): string {
  const { type, ...rest } = event
  const shown = Object.entries(rest).map(([k, v]) => `${k}=${String(v)}`)
  const row = [...NOTIFICATIONS.events, ...SCREEN.events].find((e) => e.key === type)
  return `${row?.id ?? `?/${String(type)}`}${shown.length === 0 ? '' : `(${shown.join(', ')})`}`
}

function standingOf(notifications: Loose): readonly Notification[] {
  const onScreen = notifications['currentNotificationDisplayState'] as Loose
  return onScreen['kind'] === 'shown' ? (onScreen['standing'] as readonly Notification[]) : []
}

function holds(notifications: Loose, key: string): boolean {
  if (key === NOTIFICATIONS.region) return true
  const { axis, path } = axisAndPath(key)
  return kindOf(notifications[axis]) === path[0]
}

function firingRows(notifications: Loose, event: Loose): TnRow[] {
  return NOTIFICATIONS.transitions.filter(
    (row) =>
      row.event === event['type'] &&
      row.from.some((conj) => conj.every((key) => holds(notifications, key))) &&
      (row.guard ?? []).every((g) => termHolds({ region: 'notifications', values: notifications, event }, g)),
  )
}

// Why: T-286 notes carry what a self cell does to the list; NT-3 says the bundled one
// becomes the newest and its count grows, NT-8 says the newest goes first.
function expectedStanding(row: TnRow, before: readonly Notification[], event: Loose): readonly Notification[] | undefined {
  const reason = event['reason'] as string
  const callerName = (event['callerName'] ?? null) as string | null
  const raised: Notification = { reason, affectedCount: event['affectedCount'] as number | null, ...(callerName === null ? {} : { callerName }) }
  switch (row.id) {
    case 'notificationDisplayStateMachine.hidden x notifications/notificationRaised [not isHiddenReason]':
      return [raised]
    case 'notificationDisplayStateMachine.shown x notifications/notificationRaised [not isHiddenReason & not isSameReasonStanding]':
      return [...before, raised]
    case 'notificationDisplayStateMachine.shown x notifications/notificationRaised [isHiddenReason]':
      return before
    case 'notificationDisplayStateMachine.shown x notifications/notificationTimeElapsed [isTimedCard & not isOnlyOneStanding]':
      return before.filter((n) => n.reason !== reason)
    case 'notificationDisplayStateMachine.shown x notifications/newestNotificationDismissAsked [not isOnlyOneStanding]':
      return before.slice(0, -1)
    case 'notificationDisplayStateMachine.shown x notifications/notificationDismissPressed [isLeavingSome]':
      return before.filter((n) => n.reason !== reason || (n.callerName ?? null) !== callerName)
    default:
      return undefined
  }
}

// Spec: SD-3, SF-3, SS-5
function expectNotificationStep(session: ScreenSession, event: Loose): void {
  const before = notificationsOf(session)
  const rows = firingRows(before, event)
  const result = step(session, event)
  const after = notificationsOf(result.state)

  expect(regionsOf(result.state)['screen'], 'SS-5: a notification event leaves screen at the same reference').toBe(
    regionsOf(session)['screen'],
  )
  if (rows.length === 0) {
    expect(result.state, 'no cell: the same session reference').toBe(session)
    expect(result.effects, 'no cell: the shared NO_EFFECTS').toBe(NO_EFFECTS)
    return
  }

  for (const axis of Object.keys(before)) {
    const row = rows.find((r) => r.to !== 'self' && r.to.some((k) => axisAndPath(k).axis === axis))
    const selfRow = rows.find((r) => r.to === 'self' && r.from.flat().some((k) => axisAndPath(k).axis === axis))
    if (row !== undefined) {
      const to = (row.to as readonly string[]).find((k) => axisAndPath(k).axis === axis) as string
      expect(kindOf(after[axis]), `${row.id}: ${axis} lands on ${to}`).toBe(axisAndPath(to).path[0])
    } else if (selfRow !== undefined) {
      expect(kindOf(after[axis]), `${selfRow.id}: ${axis} stays in its kind`).toBe(kindOf(before[axis]))
    } else {
      expect(after[axis], `no row names ${axis}: its value is kept`).toBe(before[axis])
    }
  }

  for (const row of rows) {
    const standing = expectedStanding(row, standingOf(before), event)
    if (standing !== undefined) expect(standingOf(after), `${row.id}: the standing list`).toEqual(standing)
  }

  const expected = rows.flatMap((r) => (r.effect === null ? [] : [r.effect]))
  const effects = result.effects.map((e) => e as unknown as Loose)
  expect(effects.map((e) => String(e['type'])).sort()).toEqual(expected.map((e) => e.name).sort())
  for (const e of expected) {
    if (e.row === undefined) continue
    expect(effects.find((x) => x['type'] === e.name)?.['reason'], `the notification carries ${e.row}`).toBe(e.row)
  }
}

describe('T-286 initial kinds: emptyScreenSession holds the notifications region in its initial kinds', () => {
  it.each(leavesOf(NOTIFICATIONS).filter((s) => s.initial).map((s) => [s.id, s] as const))('%s', (_, sm) => {
    const { axis, path } = axisAndPath(sm.key)
    expect(kindOf(notificationsOf(emptyScreenSession)[axis])).toBe(path[0])
  })
})

describe('SD-3 (T-286): every notifications kind (both machines crossed) x every notification event', () => {
  const cases = orthogonalSessions().flatMap((s) =>
    notificationEvents().map((event) => [`${s.name} x ${describeEvent(event)}`, s.session, event] as const),
  )
  it.each(cases)('%s', (_, session, event) => {
    expectNotificationStep(session, event)
  })
})

describe('isSameReasonStanding (NT-3): a notification with a reason already standing is bundled into that one', () => {
  const session = withNotifications({ currentNotificationDisplayState: { kind: 'shown', standing: [OLDEST, NEWEST] } })

  it('isSameReasonStanding: the bundled notification becomes the newest, and no second notification for the reason is stacked', () => {
    const after = standingOf(notificationsOf(step(session, { type: 'notificationRaised', reason: OLDEST.reason, affectedCount: 2, callerName: null, fieldName: null, characterLimit: null }).state))
    expect(after.map((n) => n.reason)).toEqual([NEWEST.reason, OLDEST.reason])
  })

  it('isSameReasonStanding: with both counts given, the count grows by the raised count', () => {
    const after = standingOf(notificationsOf(step(session, { type: 'notificationRaised', reason: OLDEST.reason, affectedCount: 2, callerName: null, fieldName: null, characterLimit: null }).state))
    expect(after.at(-1)?.affectedCount).toBe(5)
  })

  it.each([
    ['standing 3, raised null', OLDEST.reason, null, 3],
    ['standing null, raised 4', NEWEST.reason, 4, null],
    ['standing null, raised null', NEWEST.reason, null, null],
  ] as const)('isSameReasonStanding: the count grows (%s)', (_, reason, raised, standingCount) => {
    const after = standingOf(notificationsOf(step(session, { type: 'notificationRaised', reason, affectedCount: raised, callerName: null, fieldName: null, characterLimit: null }).state))
    const bundled = after.at(-1)
    expect(bundled?.reason).toBe(reason)
    expect(bundled?.affectedCount).toBeGreaterThan(standingCount ?? 0)
  })

  it('not isSameReasonStanding (NT-3 MUST NOT): the count of standing notifications has no ceiling', () => {
    let s = withNotifications({})
    for (let i = 1; i <= 50; i += 1) s = step(s, { type: 'notificationRaised', reason: `RS-${100 + i}`, affectedCount: null, callerName: null }).state
    expect(standingOf(notificationsOf(s))).toHaveLength(50)
  })
})

describe('SS-5: screen events leave the notifications region at the same reference', () => {
  const screenSample: Record<string, unknown> = {
    surfaceName: 'U-30',
    target: 'surface',
    rung: 'surface',
    armKind: 'dependencyArmed',
    shapeKind: null,
    glyph: null,
    subject: { selection: { items: [], isOrdered: false }, taskGroupIds: [] },
    date: '2026-01-05',
    percent: 100,
    end: 'max',
    language: 'en',
    taskUid: 1,
    rememberedActual: null,
  }
  const standingSession = withNotifications({
    currentNotificationDisplayState: { kind: 'shown', standing: [OLDEST] },
    currentChangeDeliveryState: { kind: 'delivering' },
  })
  const cases = SCREEN.events.map((ev) => {
    const event: Loose = { type: ev.key }
    for (const c of ev.carries) event[c.name] = c.name in screenSample ? screenSample[c.name] : true
    return [describeEvent(event), event] as const
  })
  it.each(cases)('%s', (_, event) => {
    const result = step(standingSession, event)
    expect(regionsOf(result.state)['notifications']).toBe(regionsOf(standingSession)['notifications'])
  })
})

describe('SS-5: notification events leave every screen kind at the same reference', () => {
  const screenLeaves = leavesOf(SCREEN)
  const cases = screenLeaves.flatMap((sm) =>
    notificationEvents().map((event) => [`${sm.id} x ${describeEvent(event)}`, sm, event] as const),
  )
  it.each(cases)('%s', (_, sm, event) => {
    const { axis, path } = axisAndPath(sm.key)
    let value: Loose = { kind: path.at(-1) }
    for (let i = path.length - 2; i >= 0; i -= 1) value = { kind: path[i], child: value }
    const screen = { ...(regionsOf(emptyScreenSession)['screen'] as Loose), [axis]: value }
    const session = { ...regionsOf(emptyScreenSession), screen } as unknown as ScreenSession
    expect(regionsOf(step(session, event).state)['screen']).toBe(screen)
  })
})
