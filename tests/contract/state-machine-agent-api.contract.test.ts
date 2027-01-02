// File: state-machine-agent-api.contract.test: Contract test: table T-296 agentApiEnablingStateMachine and agentApiRelayLinkStateMachine (figure F-042) against advanceScreenSession.


import { describe, expect, it } from 'vitest'

import {
  advanceScreenSession,
  emptyScreenSession,
  type ScreenSession,
  type SessionEvent,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import { branchHolds, type GuardTerm } from './guard-language'
import { currentStateFieldOf, readStateMachineView } from './state-machine-manuscript'

type Loose = Record<string, unknown>
type RawBranch = {
  readonly to?: string
  readonly guard?: readonly GuardTerm[]
  readonly effect?: string
  readonly effectArgument?: string
}
type RawState = {
  readonly key: string
  readonly initial: boolean
  readonly parent: string | null
  readonly carries: readonly { readonly name: string }[]
  readonly entry?: { readonly effect: string }
  readonly exit?: { readonly effect: string }
}
type RawMachine = {
  readonly name: string
  readonly states: readonly RawState[]
  readonly transitions: Readonly<Record<string, Readonly<Record<string, RawBranch | readonly RawBranch[]>>>>
  readonly unhandled: readonly { readonly source: string; readonly trigger: string; readonly handling: string }[]
}
type RawEvent = { readonly key: string; readonly carries: readonly { readonly name: string }[] }
type RawRegion = {
  readonly region: string
  readonly holds?: string
  readonly events: readonly RawEvent[]
  readonly guards?: readonly { readonly name: string; readonly condition: string }[]
  readonly machines: readonly RawMachine[]
  readonly root: { readonly carries: readonly unknown[]; readonly transitions: Readonly<Record<string, RawBranch>> }
}

// Spec: SD-5
const REGIONS = (
  readStateMachineView() as {
    readonly regions: readonly RawRegion[]
  }
).regions.filter((r) => r.holds !== 'documentData')

function regionNamed(name: string): RawRegion {
  const region = REGIONS.find((r) => r.region === name)
  if (region === undefined) throw new Error(`state-machines.json has no region "${name}"`)
  return region
}

function machineNamed(region: RawRegion, name: string): RawMachine {
  const machine = region.machines.find((m) => m.name === name)
  if (machine === undefined) throw new Error(`region ${region.region} has no machine ${name}`)
  return machine
}

const AGENT = regionNamed('agentApi')
const OTHER_REGIONS = REGIONS.map((r) => r.region).filter((name) => name !== AGENT.region)
const MACHINE = machineNamed(AGENT, 'agentApiEnablingStateMachine')
const FIELD = currentStateFieldOf(MACHINE.name)
const RELAY = machineNamed(AGENT, 'agentApiRelayLinkStateMachine')
const RELAY_FIELD = currentStateFieldOf(RELAY.name)
const PRESS = { type: 'agentApiEntryPressed' }
const loaded = (isRememberedEnabled: boolean): Loose => ({ type: 'rememberedEnablingLoaded', isRememberedEnabled })
const OPEN_ASKED = { type: 'relayLinkOpenAsked', isAimedByDialog: false }
const OPEN_ASKED_BY_DIALOG = { type: 'relayLinkOpenAsked', isAimedByDialog: true }
const CLOSE_ASKED = { type: 'relayLinkCloseAsked' }
const OPENED = { type: 'relayLinkOpened' }
// Spec: AG-12, IMPS-1068
// Why: the relay took the page (relayPageAdmitted, CR-890).
const ADMITTED = { type: 'relayLinkAdmitted' }
const closed = (isRefusedByRelay: boolean, isRefusedForVersion = false, isRefusedForPageVersion = false): Loose =>
  ({ type: 'relayLinkClosed', isRefusedByRelay, isRefusedForVersion, isRefusedForPageVersion })
// Spec: AG-12, QN-18
// Why: the close code 4000 of a relay older than the page needs (CR-882, CR-905).
const CLOSED_FOR_VERSION = closed(false, true)
// Spec: AG-12, QN-19
// Why: the close code 4001 of a page older than the relay needs (CR-905).
const CLOSED_FOR_PAGE_VERSION = closed(false, true, true)
const DELAY_PASSED = { type: 'relayRetryDelayPassed' }
const ENABLING_EFFECTS = ['storeAgentApiEnabling']
const RELAY_EFFECTS = ['openRelaySocket', 'startRelayRetryTimer', 'closeRelayLink', 'raiseRelayVersionQuestion', 'raisePageVersionQuestion']
const AGENT_EFFECTS = [...ENABLING_EFFECTS, ...RELAY_EFFECTS]
const STORE = { type: 'storeAgentApiEnabling' }
const NOTIFICATION_RS20 = { type: 'raiseNotification', reason: 'RS-20' }
const NOTIFICATION_RS90 = { type: 'raiseNotification', reason: 'RS-90' }
const NOTIFICATION_RS104 = { type: 'raiseNotification', reason: 'RS-104' }
const NOTIFICATION_RS100 = { type: 'raiseNotification', reason: 'RS-100' }
const NOTIFICATION_RS105 = { type: 'raiseNotification', reason: 'RS-105' }
const NOTIFICATION_RS106 = { type: 'raiseNotification', reason: 'RS-106' }
const ASK_QN18 = { type: 'raiseRelayVersionQuestion' }
const ASK_QN19 = { type: 'raisePageVersionQuestion' }
const OPEN_SOCKET = { type: 'openRelaySocket' }
const CLOSE_LINK = { type: 'closeRelayLink' }
const retryTimer = (delayMs: number): Loose => ({ type: 'startRelayRetryTimer', delayMs })

function regionsOf(session: ScreenSession): Loose {
  return session as unknown as Loose
}

function agentOf(session: ScreenSession): Loose {
  return regionsOf(session)[AGENT.region] as Loose
}

function enablingOf(session: ScreenSession): Loose {
  return agentOf(session)[FIELD] as Loose
}

function relayOf(session: ScreenSession): Loose {
  return agentOf(session)[RELAY_FIELD] as Loose
}

function step(session: ScreenSession, event: Loose): ReturnType<typeof advanceScreenSession> {
  return advanceScreenSession(session, event as unknown as SessionEvent)
}

function effectsOf(result: ReturnType<typeof advanceScreenSession>): Loose[] {
  return result.effects.map((e) => e as unknown as Loose)
}

function effectTypes(result: ReturnType<typeof advanceScreenSession>): string[] {
  return effectsOf(result).map((e) => String(e['type']))
}

const byType = (a: Loose, b: Loose): number => String(a['type']).localeCompare(String(b['type']))

function withEnabling(kind: string, base: ScreenSession = emptyScreenSession): ScreenSession {
  return { ...regionsOf(base), [AGENT.region]: { ...agentOf(base), [FIELD]: { kind } } } as unknown as ScreenSession
}

// Why: opening carries isAimedByDialog (CR-882); the try with the key of the URL is the plain one.
function relayState(kind: string, triesMade?: number): Loose {
  if (kind === 'opening') return { kind, isAimedByDialog: false }
  return triesMade === undefined ? { kind } : { kind, triesMade }
}

const OPENING_BY_DIALOG: Loose = { kind: 'opening', isAimedByDialog: true }

function withRelay(state: Loose, base: ScreenSession = emptyScreenSession): ScreenSession {
  return { ...regionsOf(base), [AGENT.region]: { ...agentOf(base), [RELAY_FIELD]: state } } as unknown as ScreenSession
}

const RUNGS = ['notification', 'textEntry', 'confirmation', 'surface', 'gesture', 'propertiesPanel', 'armed', 'selection', 'dualCursorMode', 'tooltip']
const PICKED = { items: [{ kind: 'task', uid: 3 }], isOrdered: false }

const SAMPLE: Record<string, unknown> = {
  surfaceName: 'U-56',
  target: 'surface',
  rung: 'surface',
  armKind: 'dependencyArmed',
  shapeKind: null,
  glyph: null,
  subject: { selection: { items: [], isOrdered: false }, taskGroupIds: [] },
  date: '2026-01-05',
  percent: 100,
  end: 'max',
  screenLanguage: 'en',
  helpLanguage: 'en',
  taskUid: 1,
  rememberedActual: null,
  reason: 'RS-27',
  affectedCount: null,
  silentWatchers: 1,
  pressRow: 'PTD-5',
  pressedOn: null,
  axis: 'position',
  openRoute: 'chooser',
  writeForm: { kind: 'save' },
  openChoice: 'merge',
  question: { manner: 'NT-7', question: 'QN-5', items: [] },
  mergeMapping: { kind: 'allSame' },
  isProceeding: false,
  owedAction: { kind: 'startNewDocument' },
  hasStartupTemplate: false,
  mergeCandidates: [],
  unreadColumns: [],
  droppedTaskNames: [],
  missingTaskNames: [],
  openedFileName: null,
  fieldRow: 'PR-1',
  created: { kind: 'task', uid: 3 },
  pickedObjects: PICKED,
  remainingObjects: PICKED,
  createdTaskUid: 3,
  chosenTaskGroups: ['group1'],
  createdTaskGroupId: 'group1',
  chosenResources: [1],
  copiedForPaste: { kind: 'task', uids: [3] },
}

function sampleOf(ev: RawEvent): Loose {
  const event: Loose = { type: ev.key }
  for (const c of ev.carries) event[c.name] = c.name in SAMPLE ? SAMPLE[c.name] : true
  return event
}

function otherEvents(): (readonly [string, Loose])[] {
  return OTHER_REGIONS.flatMap((name) =>
    regionNamed(name).events.flatMap((ev) => {
      if (ev.key === 'escapePressed' || ev.key === 'selectionEscapePressed') {
        return RUNGS.map((rung) => [`${name}/${ev.key}(rung=${rung})`, { ...sampleOf(ev), rung }] as const)
      }
      return [[`${name}/${ev.key}`, sampleOf(ev)] as const]
    }),
  )
}

function busySession(): ScreenSession {
  const moves: Loose[] = [
    { type: 'paletteToggled' },
    { type: 'documentEditApplied' },
    { type: 'objectsPicked', pickedObjects: PICKED },
    { type: 'taskGroupsPicked', chosenTaskGroups: ['group1'] },
    { type: 'interactionRecordToggled' },
  ]
  return moves.reduce<ScreenSession>((s, e) => step(s, e).state, emptyScreenSession)
}

const BASES: readonly (readonly [string, ScreenSession])[] = [
  ['empty', emptyScreenSession],
  ['busy', busySession()],
]

const OWN_EVENTS: readonly (readonly [string, Loose])[] = [
  ['agentApiEntryPressed', PRESS],
  ['rememberedEnablingLoaded(true)', loaded(true)],
  ['rememberedEnablingLoaded(false)', loaded(false)],
]

const RELAY_EVENTS: readonly (readonly [string, Loose])[] = [
  ['relayLinkOpenAsked', OPEN_ASKED],
  ['relayLinkCloseAsked', CLOSE_ASKED],
  ['relayLinkOpened', OPENED],
  ['relayLinkAdmitted', ADMITTED],
  ['relayLinkClosed(false)', closed(false)],
  ['relayLinkClosed(true)', closed(true)],
  ['relayLinkClosed(version)', CLOSED_FOR_VERSION],
  ['relayLinkClosed(page version)', CLOSED_FOR_PAGE_VERSION],
  ['relayRetryDelayPassed', DELAY_PASSED],
]

// Why: one value per leaf state, with the counts the retry rule turns on (before, at and past the last of 4 tries).
const RELAY_STATES: readonly (readonly [string, Loose])[] = [
  ['unlinked', relayState('unlinked')],
  ['opening', relayState('opening')],
  ['opening(dialog)', OPENING_BY_DIALOG],
  ['linked', relayState('linked')],
  ...[0, 1, 3].map((t) => [`waitingToRetry(${t})`, relayState('waitingToRetry', t)] as const),
  ...[1, 2, 3, 4].map((t) => [`retrying(${t})`, relayState('retrying', t)] as const),
  ...[1, 2, 4].map((t) => [`relinked(${t})`, relayState('relinked', t)] as const),
  ['admitted', relayState('admitted')],
]

describe('T-296 manuscript: the agentApi region holds two orthogonal machines', () => {
  it('the machines are agentApiEnablingStateMachine and agentApiRelayLinkStateMachine', () => {
    expect(AGENT.machines.map((m) => m.name)).toEqual(['agentApiEnablingStateMachine', 'agentApiRelayLinkStateMachine'])
  })

  it('states disabled (initial) and enabled, flat, carrying no values', () => {
    expect(MACHINE.states.map((s) => [s.key, s.initial, s.parent, s.carries.length])).toEqual([
      ['disabled', true, null, 0],
      ['enabled', false, null, 0],
    ])
  })

  it('relay link states: unlinked (initial), opening carrying isAimedByDialog, linked, waitingToRetry / retrying / relinked carrying triesMade, and admitted', () => {
    expect(RELAY.states.map((s) => [s.key, s.initial, s.parent, s.carries.map((c) => c.name)])).toEqual([
      ['unlinked', true, null, []],
      ['opening', false, null, ['isAimedByDialog']],
      ['linked', false, null, []],
      ['waitingToRetry', false, null, ['triesMade']],
      ['retrying', false, null, ['triesMade']],
      ['relinked', false, null, ['triesMade']],
      ['admitted', false, null, []],
    ])
  })

  it('entry effects: opening and retrying open the relay socket, waitingToRetry starts the retry timer; no exit', () => {
    expect(RELAY.states.map((s) => [s.key, s.entry?.effect ?? null, s.exit?.effect ?? null])).toEqual([
      ['unlinked', null, null],
      ['opening', 'openRelaySocket', null],
      ['linked', null, null],
      ['waitingToRetry', 'startRelayRetryTimer', null],
      ['retrying', 'openRelaySocket', null],
      ['relinked', null, null],
      ['admitted', null, null],
    ])
  })

  it('agentApiEntryPressed carries nothing; rememberedEnablingLoaded carries isRememberedEnabled; relayLinkOpenAsked carries isAimedByDialog; relayLinkAdmitted carries nothing; relayLinkClosed carries isRefusedByRelay, isRefusedForVersion and isRefusedForPageVersion', () => {
    expect(AGENT.events.map((e) => [e.key, e.carries.map((c) => c.name)])).toEqual([
      ['agentApiEntryPressed', []],
      ['rememberedEnablingLoaded', ['isRememberedEnabled']],
      ['relayLinkOpenAsked', ['isAimedByDialog']],
      ['relayLinkCloseAsked', []],
      ['relayLinkOpened', []],
      ['relayLinkAdmitted', []],
      ['relayLinkClosed', ['isRefusedByRelay', 'isRefusedForVersion', 'isRefusedForPageVersion']],
      ['relayRetryDelayPassed', []],
    ])
  })

  it('the guards are isRememberedEnabled, isRefusedByRelay, hasRetryLeft, isTryAimedByDialog, isRefusedForVersion and isRefusedForPageVersion', () => {
    expect((AGENT.guards ?? []).map((g) => [g.name, g.condition])).toEqual([
      ['isRememberedEnabled', 'event.isRememberedEnabled'],
      ['isRefusedByRelay', 'event.isRefusedByRelay'],
      ['hasRetryLeft', 'relayRetryDelayAfter(agentApiRelayLinkStateMachine.triesMade) != null'],
      ['isTryAimedByDialog', 'agentApiRelayLinkStateMachine.isAimedByDialog == true'],
      ['isRefusedForVersion', 'event.isRefusedForVersion'],
      ['isRefusedForPageVersion', 'event.isRefusedForPageVersion'],
    ])
  })

  it('the cells are exactly those of T-296', () => {
    expect(MACHINE.transitions['agentApiEntryPressed']).toMatchObject({
      disabled: { to: 'enabled' },
      enabled: { to: 'disabled', effect: 'raiseNotification', effectArgument: 'RS-20' },
    })
    expect((MACHINE.transitions['agentApiEntryPressed']?.['disabled'] as RawBranch | undefined)?.effect).toBeUndefined()
    expect(MACHINE.transitions['enablingAskedByDialogueField']).toBeUndefined()
    expect(Object.keys(MACHINE.transitions['rememberedEnablingLoaded'] ?? {})).toEqual(['disabled'])
    expect(MACHINE.transitions['rememberedEnablingLoaded']?.['disabled']).toMatchObject({
      to: 'enabled',
      guard: [{ name: 'isRememberedEnabled' }],
      effect: 'raiseNotification',
      effectArgument: 'RS-105',
    })
    expect(MACHINE.transitions['relayLinkClosed']).toBeUndefined()
  })

  it('the relay link cells are exactly those of T-296', () => {
    const t = RELAY.transitions
    expect(Object.keys(t).sort()).toEqual(['relayLinkAdmitted', 'relayLinkCloseAsked', 'relayLinkClosed', 'relayLinkOpenAsked', 'relayLinkOpened', 'relayRetryDelayPassed'])
    expect(t['relayLinkOpenAsked']).toEqual({ unlinked: expect.objectContaining({ to: 'opening' }) })
    expect(Object.keys(t['relayLinkOpened'] ?? {}).sort()).toEqual(['opening', 'retrying'])
    expect(t['relayLinkOpened']).toMatchObject({ opening: { to: 'linked' }, retrying: { to: 'relinked' } })
    expect(Object.keys(t['relayLinkAdmitted'] ?? {}).sort()).toEqual(['linked', 'relinked'])
    expect(t['relayLinkAdmitted']).toMatchObject({ linked: { to: 'admitted' }, relinked: { to: 'admitted' } })
    expect(Object.keys(t['relayLinkClosed'] ?? {}).sort()).toEqual(['admitted', 'linked', 'opening', 'relinked', 'retrying'])
    // Why: the relay refuses nothing after it admits a page, so the cell reads no guard (design-mcp-relay.md 3.2).
    expect(t['relayLinkClosed']?.['admitted']).toEqual(expect.objectContaining({ to: 'waitingToRetry' }))
    expect((t['relayLinkClosed']?.['admitted'] as RawBranch | undefined)?.guard).toBeUndefined()
    const version = { to: 'unlinked', guard: [{ name: 'isRefusedForVersion' }, { name: 'isRefusedForPageVersion', not: true }], effect: 'raiseRelayVersionQuestion' }
    const pageVersion = { to: 'unlinked', guard: [{ name: 'isRefusedForVersion' }, { name: 'isRefusedForPageVersion' }], effect: 'raisePageVersionQuestion' }
    const notVersion = { name: 'isRefusedForVersion', not: true }
    expect(t['relayLinkClosed']?.['opening']).toMatchObject([
      { to: 'unlinked', guard: [{ name: 'isTryAimedByDialog' }, notVersion], effect: 'raiseNotification', effectArgument: 'RS-100' },
      { to: 'unlinked', guard: [{ name: 'isTryAimedByDialog', not: true }, notVersion] },
      version,
      pageVersion,
    ])
    expect(((t['relayLinkClosed']?.['opening'] as unknown as RawBranch[])[1] as RawBranch).effect).toBeUndefined()
    expect(t['relayLinkClosed']?.['linked']).toMatchObject([
      version,
      pageVersion,
      { to: 'waitingToRetry', guard: [notVersion, { name: 'isRefusedByRelay', not: true }] },
      { to: 'unlinked', guard: [notVersion, { name: 'isRefusedByRelay' }], effect: 'raiseNotification', effectArgument: 'RS-104' },
    ])
    expect(t['relayLinkClosed']?.['retrying']).toMatchObject([
      version,
      pageVersion,
      { to: 'waitingToRetry', guard: [notVersion, { name: 'hasRetryLeft' }] },
      { to: 'unlinked', guard: [notVersion, { name: 'hasRetryLeft', not: true }], effect: 'raiseNotification', effectArgument: 'RS-90' },
    ])
    expect(t['relayLinkClosed']?.['relinked']).toMatchObject([
      version,
      pageVersion,
      { to: 'waitingToRetry', guard: [notVersion, { name: 'hasRetryLeft' }] },
      { to: 'unlinked', guard: [notVersion, { name: 'hasRetryLeft', not: true }], effect: 'raiseNotification', effectArgument: 'RS-90' },
    ])
    expect(t['relayLinkClosed']?.['relinked']).toHaveLength(4)
    expect(t['relayRetryDelayPassed']).toEqual({ waitingToRetry: expect.objectContaining({ to: 'retrying' }) })
    expect(Object.keys(t['relayLinkCloseAsked'] ?? {}).sort()).toEqual(['admitted', 'linked', 'opening', 'relinked', 'retrying', 'waitingToRetry'])
    for (const cell of Object.values(t['relayLinkCloseAsked'] ?? {})) expect(cell).toMatchObject({ to: 'unlinked', effect: 'closeRelayLink' })
  })

  it('every other relay link state x event is an ignore cell (the leaves x events the table leaves blank)', () => {
    const handled = new Set(Object.entries(RELAY.transitions).flatMap(([event, row]) => Object.keys(row).map((from) => `${from} x ${event}`)))
    const ignored = RELAY.unhandled.map((u) => {
      expect(u.handling, `${u.source} x ${u.trigger}`).toBe('ignore')
      return `${u.source} x ${u.trigger}`
    })
    const all = RELAY.states.flatMap((s) => Object.keys(RELAY.transitions).map((event) => `${s.key} x ${event}`))
    expect(all).toHaveLength(42)
    expect([...ignored].sort()).toEqual(all.filter((cell) => !handled.has(cell)).sort())
  })

  it('the root carries no values and has one cell: storeAgentApiEnabling on agentApiEntryPressed', () => {
    expect(AGENT.root.carries).toEqual([])
    expect(Object.keys(AGENT.root.transitions)).toEqual(['agentApiEntryPressed'])
    expect(AGENT.root.transitions['agentApiEntryPressed']?.effect).toBe('storeAgentApiEnabling')
  })
})

describe('SS-6 (T-296): the root\'s empty session holds disabled and unlinked and nothing else', () => {
  it('emptyScreenSession.agentApi is { currentAgentApiEnablingState: { kind: disabled }, currentAgentApiRelayLinkState: { kind: unlinked } }', () => {
    expect(agentOf(emptyScreenSession)).toEqual({
      [FIELD]: { kind: MACHINE.states.find((s) => s.initial)?.key },
      [RELAY_FIELD]: { kind: RELAY.states.find((s) => s.initial)?.key },
    })
  })
})

describe('SD-3 (T-296): every cell of the table', () => {
  describe.each(BASES)('%s base', (_, base) => {
    it('disabled x agentApiEntryPressed -> enabled / storeAgentApiEnabling (root cell only)', () => {
      const session = withEnabling('disabled', base)
      const result = step(session, PRESS)
      expect(enablingOf(result.state)).toEqual({ kind: 'enabled' })
      expect(relayOf(result.state), 'the relay link is another machine').toBe(relayOf(session))
      expect(effectsOf(result)).toEqual([STORE])
    })

    // Spec: FR-365
    it('enabled x agentApiEntryPressed -> disabled / raiseNotification(RS-20) and the root cell storeAgentApiEnabling', () => {
      const session = withEnabling('enabled', base)
      const result = step(session, PRESS)
      expect(enablingOf(result.state)).toEqual({ kind: 'disabled' })
      expect(relayOf(result.state), 'the relay link is another machine').toBe(relayOf(session))
      expect(effectsOf(result).sort(byType)).toEqual([NOTIFICATION_RS20, STORE].sort(byType))
    })

    it('disabled x rememberedEnablingLoaded [isRememberedEnabled] -> enabled, tells RS-105', () => {
      const session = withEnabling('disabled', base)
      const result = step(session, loaded(true))
      expect(enablingOf(result.state)).toEqual({ kind: 'enabled' })
      expect(relayOf(result.state), 'the relay link is another machine').toBe(relayOf(session))
      expect(result.effects).toEqual([NOTIFICATION_RS105])
    })

    it.each([
      ['disabled x rememberedEnablingLoaded (not isRememberedEnabled): それ以外 -> —', 'disabled', false],
      ['enabled x rememberedEnablingLoaded(true): —', 'enabled', true],
      ['enabled x rememberedEnablingLoaded(false): —', 'enabled', false],
    ] as const)('%s returns the same session reference and no effect (SF-3 / NFR-010)', (_, kind, remembered) => {
      const session = withEnabling(kind, base)
      const result = step(session, loaded(remembered))
      expect(result.state).toBe(session)
      expect(result.effects).toEqual([])
      expect(step(session, loaded(remembered)).effects).toBe(result.effects)
    })
  })
})

type RelayCell = readonly [label: string, from: Loose, event: Loose, lands: Loose | null, effects: readonly Loose[]]

// Spec: AG-12, RS-90, SD-1, SD-3, T-296
// Why: predictions written from the printed table; lands null is a blank cell. Delays are design-mcp-relay.md
// section 5 (15 s each, CR-916); entering a state runs its entry, and the cell's own effect is listed beside it.
const RELAY_CELLS: readonly RelayCell[] = [
  ['unlinked x relayLinkOpenAsked -> opening / entry openRelaySocket', relayState('unlinked'), OPEN_ASKED, relayState('opening'), [OPEN_SOCKET]],
  ['unlinked x relayLinkOpenAsked [by the dialog] -> opening(isAimedByDialog) / entry openRelaySocket', relayState('unlinked'), OPEN_ASKED_BY_DIALOG, OPENING_BY_DIALOG, [OPEN_SOCKET]],
  ['opening(dialog) x relayLinkClosed [isTryAimedByDialog] -> unlinked / raiseNotification(RS-100), no retry', OPENING_BY_DIALOG, closed(false), relayState('unlinked'), [NOTIFICATION_RS100]],
  ['opening(dialog) x relayLinkClosed [isRefusedForVersion] -> unlinked / raiseRelayVersionQuestion(QN-18)', OPENING_BY_DIALOG, CLOSED_FOR_VERSION, relayState('unlinked'), [ASK_QN18]],
  ['opening x relayLinkClosed [isRefusedForVersion] -> unlinked / raiseRelayVersionQuestion(QN-18)', relayState('opening'), CLOSED_FOR_VERSION, relayState('unlinked'), [ASK_QN18]],
  ['opening(dialog) x relayLinkClosed [isRefusedForPageVersion] -> unlinked / raisePageVersionQuestion(QN-19)', OPENING_BY_DIALOG, CLOSED_FOR_PAGE_VERSION, relayState('unlinked'), [ASK_QN19]],
  ['opening x relayLinkClosed [isRefusedForPageVersion] -> unlinked / raisePageVersionQuestion(QN-19)', relayState('opening'), CLOSED_FOR_PAGE_VERSION, relayState('unlinked'), [ASK_QN19]],
  ['linked x relayLinkClosed [isRefusedForPageVersion] -> unlinked / raisePageVersionQuestion(QN-19), no retry', relayState('linked'), CLOSED_FOR_PAGE_VERSION, relayState('unlinked'), [ASK_QN19]],
  ['retrying(2) x relayLinkClosed [isRefusedForPageVersion] -> unlinked / raisePageVersionQuestion(QN-19)', relayState('retrying', 2), CLOSED_FOR_PAGE_VERSION, relayState('unlinked'), [ASK_QN19]],
  ['relinked(2) x relayLinkClosed [isRefusedForPageVersion] -> unlinked / raisePageVersionQuestion(QN-19)', relayState('relinked', 2), CLOSED_FOR_PAGE_VERSION, relayState('unlinked'), [ASK_QN19]],
  ['admitted x relayLinkClosed(page version) -> waitingToRetry(0): no refusal is read after admission', relayState('admitted'), CLOSED_FOR_PAGE_VERSION, relayState('waitingToRetry', 0), [retryTimer(15_000)]],
  ['opening(dialog) x relayLinkOpened -> linked', OPENING_BY_DIALOG, OPENED, relayState('linked'), []],
  ['linked x relayLinkClosed [isRefusedForVersion] -> unlinked / raiseRelayVersionQuestion(QN-18), no retry', relayState('linked'), CLOSED_FOR_VERSION, relayState('unlinked'), [ASK_QN18]],
  ['retrying(2) x relayLinkClosed [isRefusedForVersion] -> unlinked / raiseRelayVersionQuestion(QN-18)', relayState('retrying', 2), CLOSED_FOR_VERSION, relayState('unlinked'), [ASK_QN18]],
  ['relinked(2) x relayLinkClosed [isRefusedForVersion] -> unlinked / raiseRelayVersionQuestion(QN-18)', relayState('relinked', 2), CLOSED_FOR_VERSION, relayState('unlinked'), [ASK_QN18]],
  ['opening x relayLinkOpened -> linked', relayState('opening'), OPENED, relayState('linked'), []],
  ['opening x relayLinkClosed(false) -> unlinked, no notification, no retry', relayState('opening'), closed(false), relayState('unlinked'), []],
  ['opening x relayLinkClosed(true) -> unlinked, no notification, no retry', relayState('opening'), closed(true), relayState('unlinked'), []],
  ['opening x relayLinkCloseAsked -> unlinked / closeRelayLink', relayState('opening'), CLOSE_ASKED, relayState('unlinked'), [CLOSE_LINK]],
  ['linked x relayLinkClosed [not isRefusedByRelay] -> waitingToRetry(0) / entry startRelayRetryTimer(15 s)', relayState('linked'), closed(false), relayState('waitingToRetry', 0), [retryTimer(15_000)]],
  ['linked x relayLinkClosed [isRefusedByRelay] -> unlinked / raiseNotification(RS-104)', relayState('linked'), closed(true), relayState('unlinked'), [NOTIFICATION_RS104]],
  ['linked x relayLinkCloseAsked -> unlinked / closeRelayLink', relayState('linked'), CLOSE_ASKED, relayState('unlinked'), [CLOSE_LINK]],
  ['waitingToRetry(0) x relayRetryDelayPassed -> retrying(1) / entry openRelaySocket', relayState('waitingToRetry', 0), DELAY_PASSED, relayState('retrying', 1), [OPEN_SOCKET]],
  ['waitingToRetry(1) x relayRetryDelayPassed -> retrying(2) / entry openRelaySocket', relayState('waitingToRetry', 1), DELAY_PASSED, relayState('retrying', 2), [OPEN_SOCKET]],
  ['waitingToRetry(3) x relayRetryDelayPassed -> retrying(4) / entry openRelaySocket', relayState('waitingToRetry', 3), DELAY_PASSED, relayState('retrying', 4), [OPEN_SOCKET]],
  ['waitingToRetry(1) x relayLinkCloseAsked -> unlinked / closeRelayLink', relayState('waitingToRetry', 1), CLOSE_ASKED, relayState('unlinked'), [CLOSE_LINK]],
  ['retrying(1) x relayLinkOpened -> relinked(1)', relayState('retrying', 1), OPENED, relayState('relinked', 1), []],
  ['retrying(4) x relayLinkOpened -> relinked(4)', relayState('retrying', 4), OPENED, relayState('relinked', 4), []],
  ['retrying(1) x relayLinkClosed(false) [hasRetryLeft] -> waitingToRetry(1) / entry startRelayRetryTimer(15 s)', relayState('retrying', 1), closed(false), relayState('waitingToRetry', 1), [retryTimer(15_000)]],
  ['retrying(2) x relayLinkClosed(false) [hasRetryLeft] -> waitingToRetry(2) / entry startRelayRetryTimer(15 s)', relayState('retrying', 2), closed(false), relayState('waitingToRetry', 2), [retryTimer(15_000)]],
  ['retrying(3) x relayLinkClosed(true) [hasRetryLeft] -> waitingToRetry(3) / entry startRelayRetryTimer(15 s)', relayState('retrying', 3), closed(true), relayState('waitingToRetry', 3), [retryTimer(15_000)]],
  ['retrying(4) x relayLinkClosed(false) [not hasRetryLeft] -> unlinked / raiseNotification(RS-90)', relayState('retrying', 4), closed(false), relayState('unlinked'), [NOTIFICATION_RS90]],
  ['retrying(4) x relayLinkClosed(true) [not hasRetryLeft] -> unlinked / raiseNotification(RS-90)', relayState('retrying', 4), closed(true), relayState('unlinked'), [NOTIFICATION_RS90]],
  ['retrying(2) x relayLinkCloseAsked -> unlinked / closeRelayLink', relayState('retrying', 2), CLOSE_ASKED, relayState('unlinked'), [CLOSE_LINK]],
  // Why: CR-890 3 (9): a retry closed before admission is a failed try, refused or not.
  ['relinked(2) x relayLinkClosed(false) [hasRetryLeft] -> waitingToRetry(2) / entry startRelayRetryTimer(15 s)', relayState('relinked', 2), closed(false), relayState('waitingToRetry', 2), [retryTimer(15_000)]],
  ['relinked(4) x relayLinkClosed(false) [not hasRetryLeft] -> unlinked / raiseNotification(RS-90)', relayState('relinked', 4), closed(false), relayState('unlinked'), [NOTIFICATION_RS90]],
  ['relinked(1) x relayLinkClosed [isRefusedByRelay & hasRetryLeft] -> waitingToRetry(1) / entry startRelayRetryTimer(15 s)', relayState('relinked', 1), closed(true), relayState('waitingToRetry', 1), [retryTimer(15_000)]],
  ['relinked(2) x relayLinkClosed [isRefusedByRelay & hasRetryLeft] -> waitingToRetry(2) / entry startRelayRetryTimer(15 s)', relayState('relinked', 2), closed(true), relayState('waitingToRetry', 2), [retryTimer(15_000)]],
  ['relinked(4) x relayLinkClosed [isRefusedByRelay & not hasRetryLeft] -> unlinked / raiseNotification(RS-90)', relayState('relinked', 4), closed(true), relayState('unlinked'), [NOTIFICATION_RS90]],
  ['relinked(1) x relayLinkCloseAsked -> unlinked / closeRelayLink', relayState('relinked', 1), CLOSE_ASKED, relayState('unlinked'), [CLOSE_LINK]],
  ['linked x relayLinkAdmitted -> admitted', relayState('linked'), ADMITTED, relayState('admitted'), []],
  ['relinked(2) x relayLinkAdmitted -> admitted (triesMade dropped) / raiseNotification(RS-106)', relayState('relinked', 2), ADMITTED, relayState('admitted'), [NOTIFICATION_RS106]],
  ['relinked(4) x relayLinkAdmitted -> admitted (triesMade dropped) / raiseNotification(RS-106)', relayState('relinked', 4), ADMITTED, relayState('admitted'), [NOTIFICATION_RS106]],
  ['admitted x relayLinkClosed(false) -> waitingToRetry(0) / entry startRelayRetryTimer(15 s)', relayState('admitted'), closed(false), relayState('waitingToRetry', 0), [retryTimer(15_000)]],
  ['admitted x relayLinkClosed(true) -> waitingToRetry(0): no refusal is read after admission', relayState('admitted'), closed(true), relayState('waitingToRetry', 0), [retryTimer(15_000)]],
  ['admitted x relayLinkClosed(version) -> waitingToRetry(0): no refusal is read after admission', relayState('admitted'), CLOSED_FOR_VERSION, relayState('waitingToRetry', 0), [retryTimer(15_000)]],
  ['admitted x relayLinkCloseAsked -> unlinked / closeRelayLink', relayState('admitted'), CLOSE_ASKED, relayState('unlinked'), [CLOSE_LINK]],
  ...(
    [
      ['unlinked', relayState('unlinked'), [CLOSE_ASKED, OPENED, ADMITTED, closed(false), closed(true), DELAY_PASSED]],
      ['opening', relayState('opening'), [OPEN_ASKED, ADMITTED, DELAY_PASSED]],
      ['linked', relayState('linked'), [OPEN_ASKED, OPENED, DELAY_PASSED]],
      ['waitingToRetry(1)', relayState('waitingToRetry', 1), [OPEN_ASKED, OPENED, ADMITTED, closed(false), closed(true)]],
      ['retrying(2)', relayState('retrying', 2), [OPEN_ASKED, ADMITTED, DELAY_PASSED]],
      ['relinked(2)', relayState('relinked', 2), [OPEN_ASKED, OPENED, DELAY_PASSED]],
      ['admitted', relayState('admitted'), [OPEN_ASKED, OPENED, ADMITTED, DELAY_PASSED]],
    ] as const
  ).flatMap(([label, from, events]) =>
    events.map((event): RelayCell => [`${label} x ${JSON.stringify(event)}: blank (ignore)`, from, event, null, []]),
  ),
]

describe('SD-3 (T-296): every cell of the agentApiRelayLinkStateMachine table, entry effects included', () => {
  describe.each(BASES)('%s base', (_, base) => {
    it.each(RELAY_CELLS)('%s', (_, from, event, lands, effects) => {
      const session = withRelay(from, base)
      const result = step(session, event)
      if (lands === null) {
        expect(result.state, 'a blank cell: the same session reference').toBe(session)
        expect(result.effects).toEqual([])
        return
      }
      expect(relayOf(result.state)).toEqual(lands)
      expect(enablingOf(result.state), 'the enabling is another machine').toBe(enablingOf(session))
      expect(effectsOf(result)).toEqual(effects)
    })
  })

  it('the predictions cover every leaf x event of the relay link table', () => {
    const covered = new Set(RELAY_CELLS.map(([, from, event]) => `${String(from['kind'])} x ${String(event['type'])}`))
    const all = RELAY.states.flatMap((s) => AGENT.events.filter((e) => e.key in RELAY.transitions).map((e) => `${s.key} x ${e.key}`))
    expect(all.filter((cell) => !covered.has(cell))).toEqual([])
  })
})

describe('T-296 root cell: storeAgentApiEnabling fires on every press, from either state', () => {
  it('four presses from empty alternate the state and each emits storeAgentApiEnabling once', () => {
    let session = emptyScreenSession
    const trail = Array.from({ length: 4 }, () => {
      const result = step(session, PRESS)
      session = result.state
      return [String(enablingOf(session)['kind']), effectTypes(result).filter((t) => t === 'storeAgentApiEnabling').length]
    })
    expect(trail).toEqual([
      ['enabled', 1],
      ['disabled', 1],
      ['enabled', 1],
      ['disabled', 1],
    ])
  })

  it('rememberedEnablingLoaded never emits storeAgentApiEnabling', () => {
    for (const kind of ['disabled', 'enabled']) {
      for (const remembered of [true, false]) {
        expect(effectTypes(step(withEnabling(kind), loaded(remembered)))).not.toContain('storeAgentApiEnabling')
      }
    }
  })
})

describe('RS-20 and RS-105: raiseNotification RS-20 only on enabled -> disabled by a press, RS-105 only on a remembered enabling', () => {
  it.each(MACHINE.states.flatMap((s) => OWN_EVENTS.map(([label, event]) => [`${s.key} x ${label}`, s.key, event] as const)))(
    '%s',
    (_, kind, event) => {
      const notifications = effectsOf(step(withEnabling(kind), event)).filter((e) => e['type'] === 'raiseNotification')
      const isRemembered = kind === 'disabled' && event['type'] === 'rememberedEnablingLoaded' && event['isRememberedEnabled'] === true
      const expected = kind === 'enabled' && event['type'] === 'agentApiEntryPressed' ? [NOTIFICATION_RS20] : isRemembered ? [NOTIFICATION_RS105] : []
      expect(notifications).toEqual(expected)
    },
  )
})

describe('SS-5: this region\'s events never change another region', () => {
  const cases = BASES.flatMap(([name, base]) => [
    ...MACHINE.states.flatMap((s) => OWN_EVENTS.map(([label, event]) => [`${name} & ${s.key} x ${label}`, withEnabling(s.key, base), event] as const)),
    ...RELAY_STATES.flatMap(([state, value]) => RELAY_EVENTS.map(([label, event]) => [`${name} & ${state} x ${label}`, withRelay(value, base), event] as const)),
  ])

  it.each(cases)('%s', (_, session, event) => {
    const result = step(session, event)
    for (const other of OTHER_REGIONS) {
      expect(regionsOf(result.state)[other], `leaves ${other} at the same reference`).toBe(regionsOf(session)[other])
    }
  })
})

describe('T-296: the two machines of agentApi are orthogonal -- one machine\'s events leave the other at the same reference', () => {
  it.each(MACHINE.states.flatMap((s) => RELAY_EVENTS.map(([label, event]) => [`${s.key} x ${label}`, s.key, event] as const)))(
    'enabling %s: the relay link events leave the enabling as it is',
    (_, kind, event) => {
      for (const [, value] of RELAY_STATES) {
        const session = withRelay(value, withEnabling(kind))
        expect(enablingOf(step(session, event).state)).toBe(enablingOf(session))
      }
    },
  )

  it.each(RELAY_STATES.flatMap(([state, value]) => OWN_EVENTS.map(([label, event]) => [`${state} x ${label}`, value, event] as const)))(
    'relay link %s: the enabling events leave the relay link as it is and emit no relay link effect',
    (_, value, event) => {
      for (const kind of ['disabled', 'enabled']) {
        const session = withEnabling(kind, withRelay(value))
        const result = step(session, event)
        expect(relayOf(result.state)).toBe(relayOf(session))
        for (const name of effectTypes(result)) expect(RELAY_EFFECTS, `${name} is not a cell of the enabling`).not.toContain(name)
      }
    },
  )
})

describe('SF-3 / NFR-010 (T-296): every event of every other region leaves agentApi at the same reference', () => {
  const cases = BASES.flatMap(([name, base]) => [
    ...MACHINE.states.flatMap((s) => otherEvents().map(([label, event]) => [`${name} & ${s.key} x ${label}`, withEnabling(s.key, base), event] as const)),
    ...RELAY_STATES.flatMap(([state, value]) => otherEvents().map(([label, event]) => [`${name} & ${state} x ${label}`, withRelay(value, base), event] as const)),
  ])

  it.each(cases)('%s', (_, session, event) => {
    const result = step(session, event)
    expect(agentOf(result.state), 'the whole region is the same reference').toBe(agentOf(session))
    expect(enablingOf(result.state)).toBe(enablingOf(session))
    expect(relayOf(result.state)).toBe(relayOf(session))
    for (const name of effectTypes(result)) expect(AGENT_EFFECTS, `${name} is not a T-296 effect of this cell`).not.toContain(name)
  })
})

describe('orthogonality: no other region reads currentAgentApiEnablingState', () => {
  const cases = BASES.flatMap(([name, base]) => otherEvents().map(([label, event]) => [`${name} x ${label}`, base, event] as const))

  it.each(cases)('%s gives the same other regions and effects whether enabled or not', (_, base, event) => {
    const off = step(withEnabling('disabled', base), event)
    const on = step(withEnabling('enabled', base), event)
    for (const other of OTHER_REGIONS) {
      expect(regionsOf(on.state)[other], other).toEqual(regionsOf(off.state)[other])
    }
    expect(on.effects).toEqual(off.effects)
  })
})

describe('orthogonality: no other region reads currentAgentApiRelayLinkState', () => {
  const cases = BASES.flatMap(([name, base]) => otherEvents().map(([label, event]) => [`${name} x ${label}`, base, event] as const))

  it.each(cases)('%s gives the same other regions and effects whether linked, waiting or unlinked', (_, base, event) => {
    const unlinked = step(withRelay(relayState('unlinked'), base), event)
    for (const value of [relayState('linked'), relayState('waitingToRetry', 1), relayState('relinked', 2), relayState('admitted')]) {
      const other = step(withRelay(value, base), event)
      for (const name of OTHER_REGIONS) expect(regionsOf(other.state)[name], name).toEqual(regionsOf(unlinked.state)[name])
      expect(other.effects).toEqual(unlinked.effects)
    }
  })
})

describe('FR-065: one entrance enables and disables, remembered per browser', () => {
  // Spec: IMPS-1068
  it('`GRS` は、人が `Agent API` を画面上で有効にできるようにすること。', () => {
    const once = step(emptyScreenSession, PRESS).state
    expect(enablingOf(emptyScreenSession)).toEqual({ kind: 'disabled' })
    expect(enablingOf(once)).toEqual({ kind: 'enabled' })
    expect(enablingOf(step(once, loaded(false)).state)).toEqual({ kind: 'enabled' })
  })

  // Spec: IMPS-1069
  it('`GRS` は、`Agent API` の有効化を、ブラウザー（オリジン）ごとに記憶すること。', () => {
    const on = step(emptyScreenSession, PRESS)
    const off = step(on.state, PRESS)
    expect(effectTypes(on)).toContain('storeAgentApiEnabling')
    expect(effectTypes(off)).toContain('storeAgentApiEnabling')
    expect(enablingOf(step(emptyScreenSession, loaded(true)).state)).toEqual({ kind: 'enabled' })
    expect(step(emptyScreenSession, loaded(false)).state).toBe(emptyScreenSession)
  })

  // Spec: IMPS-1069
  it('有効化を文書ごとに記憶する形は、文書を一意に指す手立てが仕様のどこにも無いので採らない。', () => {
    const enabled = withEnabling('enabled', busySession())
    for (const [label, event] of otherEvents().filter(([l]) => l.startsWith('fileFlow/'))) {
      expect(agentOf(step(enabled, event).state), label).toBe(agentOf(enabled))
    }
    expect(AGENT.root.carries).toEqual([])
    expect(effectsOf(step(emptyScreenSession, PRESS))).toEqual([STORE])
  })

  // Spec: FR-365
  it('`GRS` は、`Agent API` を無効にしても既に渡した参照は取り消せないことを、利用者に示すこと。', () => {
    const on = step(emptyScreenSession, PRESS).state
    expect(effectsOf(step(on, PRESS))).toContainEqual(NOTIFICATION_RS20)
    expect(effectsOf(step(emptyScreenSession, PRESS))).not.toContainEqual(NOTIFICATION_RS20)
  })
})

describe('FR-065: the enabling is its own value', () => {
  it('the agentApi region holds the enabling and the relay link, and a press leaves the relay link and every other region at the same reference', () => {
    expect(Object.keys(agentOf(emptyScreenSession)).sort()).toEqual([FIELD, RELAY_FIELD].sort())
    const session = withRelay(relayState('linked'), busySession())
    const pressed = step(session, PRESS).state
    expect(relayOf(pressed)).toBe(relayOf(session))
    for (const other of OTHER_REGIONS) expect(regionsOf(pressed)[other], other).toBe(regionsOf(session)[other])
  })
})

function relayRun(start: Loose, events: readonly Loose[]): { readonly kinds: string[]; readonly effects: Loose[]; readonly last: Loose } {
  let session = withRelay(start)
  const kinds: string[] = []
  const effects: Loose[] = []
  for (const event of events) {
    const result = step(session, event)
    session = result.state
    kinds.push(String(relayOf(session)['kind']))
    effects.push(...effectsOf(result))
  }
  return { kinds, effects, last: relayOf(session) }
}

const delaysOf = (effects: readonly Loose[]): unknown[] => effects.filter((e) => e['type'] === 'startRelayRetryTimer').map((e) => e['delayMs'])
const notificationsOf = (effects: readonly Loose[]): Loose[] => effects.filter((e) => e['type'] === 'raiseNotification')

describe('AG-12 (2) and design-mcp-relay.md section 5: the page retries the relay link by itself', () => {
  // Spec: AG-12
  it('繋いでいた取次との接続が切れたとき、`GRS` は、ページから同じ宛先（口と鍵）へ繋ぎ直しを試みること', () => {
    const run = relayRun(relayState('linked'), [closed(false), DELAY_PASSED])
    expect(run.kinds).toEqual(['waitingToRetry', 'retrying'])
    expect(run.effects).toEqual([retryTimer(15_000), OPEN_SOCKET])
  })

  // Spec: AG-12, RS-90
  it('同じ宛先へ 15 秒・15 秒・15 秒・15 秒の間を置いて 4 回まで繋ぎ直しを試み', () => {
    const fail = [DELAY_PASSED, closed(false)]
    const run = relayRun(relayState('linked'), [closed(false), ...fail, ...fail, ...fail, ...fail])
    expect(delaysOf(run.effects)).toEqual([15_000, 15_000, 15_000, 15_000])
    expect(run.effects.filter((e) => e['type'] === 'openRelaySocket')).toHaveLength(4)
    expect(run.last).toEqual({ kind: 'unlinked' })
  })

  // Spec: AG-12, RS-90
  it('もしどの試みも繋がらなかった場合、`GRS` は、表 T-233 の `RS-90` を告げること。', () => {
    const fail = [DELAY_PASSED, closed(false)]
    const run = relayRun(relayState('linked'), [closed(false), ...fail, ...fail, ...fail, ...fail])
    expect(notificationsOf(run.effects)).toEqual([NOTIFICATION_RS90])
    expect(notificationsOf(effectsOf(step(withRelay(relayState('retrying', 3)), closed(false))))).toEqual([])
  })

  // Spec: AG-12, RS-90
  it('繋ぎ直せたとき、`GRS` は、`RS-90` を告げないこと。', () => {
    const run = relayRun(relayState('linked'), [closed(false), DELAY_PASSED, closed(false), DELAY_PASSED, OPENED])
    expect(run.last).toEqual({ kind: 'relinked', triesMade: 2 })
    expect(notificationsOf(run.effects)).toEqual([])
  })

  // Spec: AG-12
  it('繋ぎ直した接続がまた切れたら、1 回目から数え直す。', () => {
    // Why: reconnected means admitted (CR-890 3 (9)), so the word of admission stands between the open and the close.
    const run = relayRun(relayState('linked'), [closed(false), DELAY_PASSED, closed(false), DELAY_PASSED, OPENED, ADMITTED, closed(false)])
    expect(run.last).toEqual({ kind: 'waitingToRetry', triesMade: 0 })
    expect(delaysOf(run.effects)).toEqual([15_000, 15_000, 15_000])
  })

  // Spec: AG-12, RS-90
  it('a retry that opens but closes before admission counts as a failed try: the next wait is the third delay', () => {
    const run = relayRun(relayState('waitingToRetry', 1), [DELAY_PASSED, OPENED, closed(false)])
    expect(run.kinds).toEqual(['retrying', 'relinked', 'waitingToRetry'])
    expect(run.last).toEqual({ kind: 'waitingToRetry', triesMade: 2 })
    expect(delaysOf(run.effects)).toEqual([15_000])
  })

  // Spec: AG-12, RS-90
  it('a relay that opens every retry and drops it before admission still ends in RS-90', () => {
    const openThenDrop = [DELAY_PASSED, OPENED, closed(false)]
    const run = relayRun(relayState('linked'), [closed(false), ...openThenDrop, ...openThenDrop, ...openThenDrop, ...openThenDrop])
    expect(delaysOf(run.effects)).toEqual([15_000, 15_000, 15_000, 15_000])
    expect(notificationsOf(run.effects)).toEqual([NOTIFICATION_RS90])
    expect(run.last).toEqual({ kind: 'unlinked' })
  })

  // Spec: AG-12
  it('取次が断った試み（鍵が違う・2 つ目のページ —— 閉じる符号 1008）と、開く前に失敗した試みは、繋がらなかったものと数える。', () => {
    const refused = relayRun(relayState('relinked', 2), [closed(true)])
    expect(refused.last).toEqual({ kind: 'waitingToRetry', triesMade: 2 })
    expect(delaysOf(refused.effects)).toEqual([15_000])
    const failedRetry = relayRun(relayState('waitingToRetry', 0), [DELAY_PASSED, closed(true)])
    expect(failedRetry.last).toEqual({ kind: 'waitingToRetry', triesMade: 1 })
    expect(notificationsOf(relayRun(relayState('relinked', 4), [closed(true)]).effects)).toEqual([NOTIFICATION_RS90])
  })

  // Spec: AG-12, RS-90
  it('the first try that never opened neither notifications nor retries; a first link the relay refused notifications at once (T-296 notes, CR-796)', () => {
    for (const isRefusedByRelay of [false, true]) {
      const run = relayRun(relayState('unlinked'), [OPEN_ASKED, closed(isRefusedByRelay)])
      expect(run.kinds).toEqual(['opening', 'unlinked'])
      expect(run.effects).toEqual([OPEN_SOCKET])
    }
    const refused = relayRun(relayState('unlinked'), [OPEN_ASKED, OPENED, closed(true)])
    expect(refused.last).toEqual({ kind: 'unlinked' })
    expect(refused.effects).toEqual([OPEN_SOCKET, NOTIFICATION_RS104])
  })

  // Spec: AG-12, FR-065
  it('a close asked from any state stops the link with closeRelayLink, and its own close is not counted as a drop', () => {
    for (const [label, value] of RELAY_STATES.filter(([l]) => l !== 'unlinked')) {
      const result = step(withRelay(value), CLOSE_ASKED)
      expect(relayOf(result.state), label).toEqual({ kind: 'unlinked' })
      expect(effectsOf(result), label).toEqual([CLOSE_LINK])
      expect(step(result.state, closed(false)).state, `${label}: the close that follows is ignored`).toBe(result.state)
    }
  })
})

// Spec: AG-12, IMPS-1068
describe('CR-890 / AG-12 (2): the page counts as linked only after GoodRelax Scheduler Relay admits it (relayPageAdmitted)', () => {
  it('an open WebSocket is linked, not admitted; the word of admission takes it to admitted', () => {
    const run = relayRun(relayState('unlinked'), [OPEN_ASKED, OPENED, ADMITTED])
    expect(run.kinds).toEqual(['opening', 'linked', 'admitted'])
    expect(run.effects).toEqual([OPEN_SOCKET])
  })

  it('a second page the relay refuses with 1008 never reaches admitted and tells RS-104', () => {
    const run = relayRun(relayState('unlinked'), [OPEN_ASKED, OPENED, closed(true)])
    expect(run.kinds).not.toContain('admitted')
    expect(notificationsOf(run.effects)).toEqual([NOTIFICATION_RS104])
  })

  it('an admitted link that drops leaves admitted at once and is admitted again when a retry is admitted, telling RS-106', () => {
    const run = relayRun(relayState('admitted'), [closed(false), DELAY_PASSED, OPENED, ADMITTED])
    expect(run.kinds).toEqual(['waitingToRetry', 'retrying', 'relinked', 'admitted'])
    expect(run.last).toEqual({ kind: 'admitted' })
    expect(notificationsOf(run.effects)).toEqual([NOTIFICATION_RS106])
  })

  it('an admitted link whose every retry fails tells RS-90 and ends unlinked', () => {
    const fail = [DELAY_PASSED, closed(false)]
    const run = relayRun(relayState('admitted'), [closed(false), ...fail, ...fail, ...fail, ...fail])
    expect(delaysOf(run.effects)).toEqual([15_000, 15_000, 15_000, 15_000])
    expect(notificationsOf(run.effects)).toEqual([NOTIFICATION_RS90])
    expect(run.last).toEqual({ kind: 'unlinked' })
  })

  it('a drop after a re-admission counts the tries from the first again', () => {
    const run = relayRun(relayState('admitted'), [closed(false), DELAY_PASSED, closed(false), DELAY_PASSED, OPENED, ADMITTED, closed(false)])
    expect(run.last).toEqual({ kind: 'waitingToRetry', triesMade: 0 })
    expect(delaysOf(run.effects)).toEqual([15_000, 15_000, 15_000])
  })
})

// Spec: SD-3, T-296
function expectedCell(kind: string, event: Loose): { readonly to: string | null; readonly effects: Loose[] } {
  const type = String(event['type'])
  const cell = MACHINE.transitions[type]?.[kind] as RawBranch | undefined
  const fires = cell !== undefined && (cell.guard ?? []).every((g) => event[String(g.name)] === true)
  const effects: Loose[] = []
  if (fires && cell.effect !== undefined) {
    effects.push({ type: cell.effect, ...(cell.effectArgument === undefined ? {} : { reason: cell.effectArgument }) })
  }
  const rootEffect = AGENT.root.transitions[type]?.effect
  if (rootEffect !== undefined) effects.push({ type: rootEffect })
  return { to: fires ? (cell.to ?? kind) : null, effects }
}

describe('SD-3 (T-296 read from the manuscript): every state x every event of the region', () => {
  const cases = BASES.flatMap(([name, base]) =>
    MACHINE.states.flatMap((s) => OWN_EVENTS.map(([label, event]) => [`${name} & ${s.key} x ${label}`, s.key, base, event] as const)),
  )

  it.each(cases)('%s', (_, kind, base, event) => {
    const session = withEnabling(kind, base)
    const result = step(session, event)
    const expected = expectedCell(kind, event)
    if (expected.to === null && expected.effects.length === 0) {
      expect(result.state, 'no cell: the same session reference').toBe(session)
      return
    }
    expect(enablingOf(result.state)).toEqual({ kind: expected.to ?? kind })
    expect(effectsOf(result).sort(byType)).toEqual([...expected.effects].sort(byType))
  })
})

// Spec: SD-1, SD-3, T-296
// Why: the branch is chosen by the manuscript guards (guard-language.ts); the effect types follow the UML order,
// exit, the branch's effect, then the entry of the state entered.
function expectedRelayCell(value: Loose, event: Loose): { readonly to: string | null; readonly effects: string[] } {
  const from = String(value['kind'])
  const raw = RELAY.transitions[String(event['type'])]?.[from]
  const branches = raw === undefined ? [] : Array.isArray(raw) ? (raw as readonly RawBranch[]) : [raw as RawBranch]
  const scope = { region: AGENT.region, values: { [FIELD]: { kind: 'disabled' }, [RELAY_FIELD]: value }, event }
  const branch = branches.find((b) => branchHolds(scope, b))
  if (branch === undefined) return { to: null, effects: [] }
  const to = branch.to ?? from
  const state = (key: string): RawState | undefined => RELAY.states.find((s) => s.key === key)
  const crosses = to !== from
  const effects = [
    ...(crosses && state(from)?.exit !== undefined ? [String(state(from)?.exit?.effect)] : []),
    ...(branch.effect === undefined ? [] : [branch.effect]),
    ...(crosses && state(to)?.entry !== undefined ? [String(state(to)?.entry?.effect)] : []),
  ]
  return { to, effects }
}

describe('SD-3 (T-296 read from the manuscript): every relay link state x every relay link event', () => {
  const cases = BASES.flatMap(([name, base]) =>
    RELAY_STATES.flatMap(([state, value]) => RELAY_EVENTS.map(([label, event]) => [`${name} & ${state} x ${label}`, value, base, event] as const)),
  )

  it.each(cases)('%s', (_, value, base, event) => {
    const session = withRelay(value, base)
    const result = step(session, event)
    const expected = expectedRelayCell(value, event)
    if (expected.to === null) {
      expect(result.state, 'no cell: the same session reference').toBe(session)
      expect(result.effects).toEqual([])
      return
    }
    expect(String(relayOf(result.state)['kind'])).toBe(expected.to)
    expect(effectTypes(result)).toEqual(expected.effects)
  })
})
