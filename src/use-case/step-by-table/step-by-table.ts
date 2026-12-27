// File: StepByTable: the one step every region shares; the next state is the cell transitionCellOf picks in the region's generated REGION_TABLE.
// @unit      UF-298   (docs/spec/05-07-design.md, table T-075)
// @component StepByTable, layer UseCase (table T-062)
// @purity    pure

import { NO_EFFECTS, unchanged, type Step } from './session-step'

export { assertNever, NO_EFFECTS, unchanged } from './session-step'
export type { Step } from './session-step'

type AnyEvent = { readonly type: string }
type AnyEffect = { readonly type: string }

// Why: a state value is a generated discriminated union; the table reads it only through kind, child and the carried names.
type StateValue = { readonly kind: string; readonly child?: StateValue } & { readonly [carried: string]: unknown }

export type GuardTerm<G extends string> = { readonly name: G; readonly not?: true } | { readonly in: string }

type TableEffect<Eff extends AnyEffect> = Eff['type'] | Eff

interface TableBranch<G extends string, Eff extends AnyEffect> {
  readonly guard?: readonly GuardTerm<G>[]
  readonly to: string
  readonly effect?: TableEffect<Eff>
}

interface TableMoment<EvType extends string, Eff extends AnyEffect> {
  readonly effect?: TableEffect<Eff>
  readonly raises?: EvType
}

interface TableState<EvType extends string, Eff extends AnyEffect> {
  readonly carries?: readonly string[]
  readonly initialChild?: string
  readonly entry?: TableMoment<EvType, Eff>
  readonly exit?: TableMoment<EvType, Eff>
}

export interface TableMachine<EvType extends string, G extends string, Eff extends AnyEffect> {
  readonly name: string
  readonly cells: { readonly [E in EvType]?: { readonly [stateKey: string]: readonly TableBranch<G, Eff>[] } }
}

interface RegionMachine<S, EvType extends string, G extends string, Eff extends AnyEffect>
  extends TableMachine<EvType, G, Eff> {
  readonly holder: keyof S & string
  readonly states: { readonly [stateKey: string]: TableState<EvType, Eff> }
}

export interface RootBranch<G extends string, Eff extends AnyEffect> {
  readonly guard?: readonly GuardTerm<G>[]
  readonly effect?: TableEffect<Eff>
}

export interface RegionTableSource<S, Ev extends AnyEvent, Eff extends AnyEffect, G extends string> {
  readonly machines: readonly RegionMachine<S, Ev['type'], G, Eff>[]
  readonly root: { readonly [E in Ev['type']]?: readonly RootBranch<G, Eff>[] }
  readonly guards: { readonly [N in G]: (values: S, event: Ev) => boolean }
}

// Why: the parts are looked up by name, and the generated <Stem>TableParts of a region fixes which names it must write.
export interface TableParts<S, Eff extends AnyEffect> {
  readonly carried: { readonly [stateId: string]: ((values: S, event: never) => { readonly [name: string]: unknown }) | undefined }
  readonly effects: { readonly [effect: string]: ((values: S, event: never, after: S) => Eff) | undefined }
  readonly root: { readonly [event: string]: ((branch: never, values: S, event: never, after: S) => Partial<S>) | undefined }
}

declare const PARTS_SHAPE: unique symbol

// Why: the shape every region's generated <Stem>TableParts has; a region table carries one as a type.
type RegionParts = { readonly carried: object; readonly effects: object; readonly root: object }

interface RegionTable<S, Ev extends AnyEvent, Eff extends AnyEffect, G extends string, P extends RegionParts>
  extends RegionTableSource<S, Ev, Eff, G> {
  readonly frozen: ReadonlyMap<string, StateValue>
  // Why: a type only, never a value: it carries the region's <Stem>TableParts to stepByTable, so a forgotten part fails the type check.
  readonly [PARTS_SHAPE]?: P
}

type EventParameter<F, At extends 1 | 2> = F extends (...args: infer A) => unknown ? A[At] : never

// Why: a part stays when its event can be one of E; an untyped part (event: never) of a hand-made table always stays.
type PartsNeeded<M, E, At extends 1 | 2> = {
  readonly [K in keyof M as [EventParameter<M[K], At>] extends [never]
    ? K
    : [Extract<E, EventParameter<M[K], At>>] extends [never]
      ? never
      : K]: M[K]
}

// Spec: SF-12
// Summary: The parts a step on the events E shall be given are the region's generated parts whose event can be one of E.
export type TablePartsFor<P extends RegionParts, E> = {
  readonly carried: PartsNeeded<P['carried'], E, 1>
  readonly effects: PartsNeeded<P['effects'], E, 1>
  readonly root: PartsNeeded<P['root'], E, 2>
}

type EffectNamed<Eff extends AnyEffect, N extends string> = Eff extends { readonly type: infer T } ? (N extends T ? Eff : never) : never

type BareEffectName<Eff extends AnyEffect> = {
  [N in Eff['type']]: { readonly type: N } extends EffectNamed<Eff, N> ? N : never
}[Eff['type']]

export type EffectBuilders<S, Ev extends AnyEvent, Eff extends AnyEffect, Uses extends { readonly [N in Eff['type']]?: Ev['type'] }> = {
  readonly [N in Exclude<keyof Uses & Eff['type'], BareEffectName<Eff>>]: (
    values: S,
    event: Extract<Ev, { readonly type: Uses[N] }>,
    after: S,
  ) => EffectNamed<Eff, N>
}

type Round<S, Eff extends AnyEffect> = { readonly state: S; readonly effects: readonly Eff[]; readonly raised: readonly string[] }

// Why: each raise needs a leave, so a longer chain is a manuscript loop; stopping beats spinning the shell forever.
const MOST_RAISED_EVENTS = 64

/** @purity pure */
function pathOf(stateKey: string): readonly string[] {
  const words = stateKey.split('.')
  return words.map((_word, at) => words.slice(0, at + 1).join('.'))
}

/** @purity pure */
function keyOf(value: StateValue): string {
  return value.child === undefined ? value.kind : `${value.kind}.${keyOf(value.child)}`
}

/** @purity pure */
function carriedOf(value: StateValue): { readonly [name: string]: unknown } {
  const { kind: _kind, child, ...carried } = value
  return child === undefined ? carried : { ...carried, ...carriedOf(child) }
}

/** @purity pure */
function isSameState(a: StateValue, b: StateValue): boolean {
  if (a === b) return true
  if (a.kind !== b.kind) return false
  const aKeys = Object.keys(a)
  if (aKeys.length !== Object.keys(b).length) return false
  return aKeys.every((name) =>
    name === 'child' ? a.child !== undefined && b.child !== undefined && isSameState(a.child, b.child) : a[name] === b[name],
  )
}

/** @purity pure */
function enteredKey<S, EvType extends string, G extends string, Eff extends AnyEffect>(
  machine: RegionMachine<S, EvType, G, Eff>,
  stateKey: string,
): string {
  const child = machine.states[stateKey]?.initialChild
  return child === undefined ? stateKey : enteredKey(machine, `${stateKey}.${child}`)
}

/** @purity pure */
function frozenValueOf<S, EvType extends string, G extends string, Eff extends AnyEffect>(
  machine: RegionMachine<S, EvType, G, Eff>,
  leafKey: string,
): StateValue | undefined {
  const path = pathOf(leafKey)
  if (path.some((key) => (machine.states[key]?.carries ?? []).length > 0)) return undefined
  return path.reduceRight<StateValue | undefined>(/** @purity pure */ (child, key) => {
    const kind = key.slice(key.lastIndexOf('.') + 1)
    return Object.freeze(child === undefined ? { kind } : { kind, child })
  }, undefined)
}

// Spec: SF-18
// Why: a state that carries nothing is one frozen value per state id, built once here because the module may hold no cache (SF-7).
/** @purity pure */
export function regionTable<
  S,
  Ev extends AnyEvent,
  Eff extends AnyEffect,
  G extends string,
  P extends TableParts<S, Eff> = TableParts<S, Eff>,
>(source: RegionTableSource<S, Ev, Eff, G>): RegionTable<S, Ev, Eff, G, P> {
  const frozen = new Map<string, StateValue>()
  for (const machine of source.machines) {
    for (const stateKey of Object.keys(machine.states)) {
      const value = frozenValueOf(machine, enteredKey(machine, stateKey))
      if (value !== undefined) frozen.set(`${machine.name}.${keyOf(value)}`, value)
    }
  }
  return { ...source, frozen }
}

// Spec: SF-13, SF-14, SD-3
/** @purity pure */
export function transitionCellOf<EvType extends string, G extends string, Eff extends AnyEffect>(
  machine: TableMachine<EvType, G, Eff>,
  leafKey: string,
  event: EvType,
  holds: (term: GuardTerm<G>) => boolean,
): TableBranch<G, Eff> | undefined {
  const row = machine.cells[event]
  if (row === undefined) return undefined
  for (const key of [...pathOf(leafKey)].reverse()) {
    const branch = row[key]?.find((one) => (one.guard ?? []).every(holds))
    if (branch !== undefined) return branch
  }
  return undefined
}

/** @purity pure */
function holdsTerm<S, Ev extends AnyEvent, Eff extends AnyEffect, G extends string>(
  table: RegionTableSource<S, Ev, Eff, G>,
  values: S,
  event: Ev,
  term: GuardTerm<G>,
): boolean {
  if ('in' in term) {
    const machine = table.machines.find((one) => term.in.startsWith(`${one.name}.`))
    if (machine === undefined) return false
    const stateKey = term.in.slice(machine.name.length + 1)
    const leaf = keyOf(values[machine.holder] as StateValue)
    return leaf === stateKey || leaf.startsWith(`${stateKey}.`)
  }
  const judged = table.guards[term.name](values, event)
  return term.not === true ? !judged : judged
}

// Why: a target ending in {name} is the cell whose next kind is the event's value of that name, as armEntryPressed names the arm.
/** @purity pure */
function resolvedTarget(to: string, event: AnyEvent): string {
  const at = to.lastIndexOf('.')
  const last = to.slice(at + 1)
  if (!last.startsWith('{')) return to
  const kind = String((event as unknown as { readonly [name: string]: unknown })[last.slice(1, -1)])
  return at < 0 ? kind : `${to.slice(0, at)}.${kind}`
}

/** @purity pure */
function crossed(leafKey: string, targetKey: string): { readonly left: readonly string[]; readonly entered: readonly string[] } {
  const source = pathOf(leafKey)
  const target = pathOf(targetKey)
  return {
    left: source.filter((key) => !target.includes(key)).reverse(),
    entered: target.filter((key) => !source.includes(key)),
  }
}

// Spec: SF-15
// Why: a missing part is a type error in <Stem>TableParts; the throw only meets a table that left its generated shape.
/** @purity pure */
function carriedAt<S, EvType extends string, G extends string, Eff extends AnyEffect>(
  machine: RegionMachine<S, EvType, G, Eff>,
  parts: TableParts<S, Eff>,
  stateKey: string,
  source: { readonly [name: string]: unknown },
  values: S,
  event: AnyEvent,
): { readonly [name: string]: unknown } {
  const build = parts.carried[`${machine.name}.${stateKey}`]
  const built: { readonly [name: string]: unknown } = build === undefined ? {} : build(values, event as never)
  const fromEvent = event as unknown as { readonly [name: string]: unknown }
  const carried: { [name: string]: unknown } = {}
  for (const name of machine.states[stateKey]?.carries ?? []) {
    const from = [built, fromEvent, source].find((one) => Object.hasOwn(one, name))
    if (from === undefined) throw new Error(`${machine.name}.${stateKey} carries ${name}, which no part, event or source gives`)
    carried[name] = from[name]
  }
  return carried
}

/** @purity pure */
function nextStateValue<S, Ev extends AnyEvent, Eff extends AnyEffect, G extends string>(
  table: RegionTable<S, Ev, Eff, G, RegionParts>,
  machine: RegionMachine<S, Ev['type'], G, Eff>,
  parts: TableParts<S, Eff>,
  targetKey: string,
  current: StateValue,
  values: S,
  event: Ev,
): StateValue {
  const frozen = table.frozen.get(`${machine.name}.${targetKey}`)
  const source = carriedOf(current)
  const built =
    frozen ??
    pathOf(targetKey).reduceRight<StateValue | undefined>(/** @purity pure */ (child, key) => {
      const kind = key.slice(key.lastIndexOf('.') + 1)
      const carried = carriedAt(machine, parts, key, source, values, event)
      return (child === undefined ? { kind, ...carried } : { kind, ...carried, child }) as StateValue
    }, undefined)
  if (built === undefined) throw new Error(`${machine.name}: an empty target`)
  return isSameState(built, current) ? current : built
}

/** @purity pure */
function effectOf<S, Eff extends AnyEffect>(parts: TableParts<S, Eff>, effect: TableEffect<Eff>, values: S, event: AnyEvent, after: S): Eff {
  if (typeof effect !== 'string') return effect
  const build = parts.effects[effect]
  return build === undefined ? ({ type: effect } as Eff) : build(values, event as never, after)
}

/** @purity pure */
function withWrites<S>(values: S, writes: Partial<S>): S {
  return Object.keys(writes).length === 0 ? values : { ...values, ...writes }
}

// Why: every cell and guard reads `values`, the state before the event (SF-13); the root writer and the effect parts also see `moved`.
/** @purity pure */
function stepRound<S, Ev extends AnyEvent, Eff extends AnyEffect, G extends string>(
  table: RegionTable<S, Ev, Eff, G, RegionParts>,
  parts: TableParts<S, Eff>,
  values: S,
  event: Ev,
): Round<S, Eff> {
  const holds = (term: GuardTerm<G>): boolean => holdsTerm(table, values, event, term)
  const writes: Partial<Record<keyof S, unknown>> = {}
  const machineEffects: TableEffect<Eff>[] = []
  const raised: string[] = []
  for (const machine of table.machines) {
    if (machine.cells[event.type as Ev['type']] === undefined) continue
    const current = values[machine.holder] as StateValue
    const leafKey = keyOf(current)
    const branch = transitionCellOf(machine, leafKey, event.type, holds)
    if (branch === undefined) continue
    const targetKey = enteredKey(machine, resolvedTarget(branch.to, event))
    const { left, entered } = crossed(leafKey, targetKey)
    const moments: readonly (TableMoment<Ev['type'], Eff> | undefined)[] = [
      ...left.map((key) => machine.states[key]?.exit),
      branch.effect === undefined ? undefined : { effect: branch.effect },
      ...entered.map((key) => machine.states[key]?.entry),
    ]
    for (const step of moments) {
      if (step?.effect !== undefined) machineEffects.push(step.effect)
      if (step?.raises !== undefined) raised.push(step.raises)
    }
    const next = nextStateValue(table, machine, parts, targetKey, current, values, event)
    if (next !== current) writes[machine.holder] = next
  }
  const moved = withWrites(values, writes as Partial<S>)
  const rootBranch = table.root[event.type as Ev['type']]?.find((branch) => (branch.guard ?? []).every(holds))
  const write = rootBranch === undefined ? undefined : parts.root[event.type]
  const rootWrites: Partial<S> = write === undefined ? {} : write(rootBranch as never, values, event as never, moved)
  const changed: Partial<Record<keyof S, unknown>> = {}
  for (const [field, value] of Object.entries(rootWrites)) {
    if (value !== values[field as keyof S]) changed[field as keyof S] = value
  }
  const after = withWrites(moved, changed as Partial<S>)
  const withArguments = (effect: TableEffect<Eff>): Eff => effectOf(parts, effect, values, event, moved)
  const rootEffects = rootBranch?.effect === undefined ? [] : [rootBranch.effect]
  return { state: after, effects: [...rootEffects, ...machineEffects].map(withArguments), raised }
}

// Spec: CP-57, SF-12, SF-13, SF-14, SF-15, SF-16, SF-17, SF-18
// Summary: The step of a region shall be the cells its generated table picks, with only the parts writing what the table cannot.
/** @purity pure */
export function stepByTable<
  S,
  Ev extends AnyEvent,
  Eff extends AnyEffect,
  G extends string,
  P extends RegionParts,
  E extends Ev,
>(table: RegionTable<S, Ev, Eff, G, P>, parts: NoInfer<TablePartsFor<P, E>>, values: S, event: E): Step<S, Eff> {
  // Why: TablePartsFor only drops names E cannot reach, so the lookup by name in stepRound reads the same parts.
  const named = parts as unknown as TableParts<S, Eff>
  const first = stepRound(table, named, values, event)
  const effects: Eff[] = [...first.effects]
  const pending = [...first.raised]
  let state = first.state
  for (let count = 0; pending.length > 0; count += 1) {
    if (count === MOST_RAISED_EVENTS) throw new Error(`more than ${MOST_RAISED_EVENTS} raised events in one step`)
    const raisedEvent = { type: pending.shift() } as Ev
    const round = stepRound(table, named, state, raisedEvent)
    state = round.state
    effects.push(...round.effects)
    pending.push(...round.raised)
  }
  if (effects.length === 0) return state === values ? unchanged(values) : { state, effects: NO_EFFECTS }
  return { state, effects }
}
