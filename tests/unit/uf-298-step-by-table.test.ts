// File: uf-298-step-by-table.test: Unit tests: the shared table step (UF-298) follows rows SF-12 to SF-18 on small hand-made tables.

import { describe, expect, it, vi } from 'vitest'

import {
  NO_EFFECTS,
  regionTable,
  stepByTable,
  transitionCellOf,
  type RegionTableSource,
  type TableParts,
} from '../../src/use-case/step-by-table/step-by-table'

interface V {
  readonly kind: string
  readonly child?: V
  readonly [carried: string]: unknown
}
interface S {
  readonly a: V
  readonly b: V
  readonly c: V
  readonly count: number
  readonly note: { readonly text: string }
}
interface Ev {
  readonly type: string
  readonly [value: string]: unknown
}
interface Eff {
  readonly type: string
  readonly [value: string]: unknown
}

type Source = RegionTableSource<S, Ev, Eff, string>
type Machine = Source['machines'][number]
type Parts = TableParts<S, Eff>

const machine = (
  holder: 'a' | 'b' | 'c',
  states: Machine['states'],
  cells: Machine['cells'] = {},
): Machine => ({ name: `${holder}StateMachine`, holder, states, cells })

const flat = (...keys: string[]): Machine['states'] => Object.fromEntries(keys.map((key) => [key, {}]))

const start = (over: Partial<S> = {}): S => ({
  a: { kind: 'x' },
  b: { kind: 'x' },
  c: { kind: 'x' },
  count: 0,
  note: { text: 'n' },
  ...over,
})

const run = (
  source: Partial<Source> & Pick<Source, 'machines'>,
  values: S,
  event: Ev,
  parts: Partial<Parts> = {},
) =>
  stepByTable(
    regionTable<S, Ev, Eff, string>({ root: {}, guards: {}, ...source }),
    { carried: {}, effects: {}, root: {}, ...parts },
    values,
    event,
  )

const types = (effects: readonly Eff[]): string[] => effects.map((effect) => effect.type)

const go: Ev = { type: 'go' }

// Spec: CP-57, SF-12, SF-13, SF-14, SF-15, SF-16, SF-17, SF-18
describe('selection of cells', () => {
  it('SF-13: a machine guarded by the state another machine leaves on the same event still moves', () => {
    const aMoves = machine('a', flat('x', 'y'), {
      go: { x: [{ guard: [{ in: 'bStateMachine.x' }], to: 'y' }] },
    })
    const bMoves = machine('b', flat('x', 'y'), { go: { x: [{ to: 'y' }] } })
    for (const machines of [[aMoves, bMoves], [bMoves, aMoves]]) {
      const next = run({ machines }, start(), go).state
      expect(next.a.kind).toBe('y')
      expect(next.b.kind).toBe('y')
    }
  })

  it('SF-13: a named guard reads the values before the event, not after an earlier machine moved', () => {
    const next = run(
      {
        machines: [
          machine('b', flat('x', 'y'), { go: { x: [{ to: 'y' }] } }),
          machine('a', flat('x', 'y'), { go: { x: [{ guard: [{ name: 'bIsAtX' }], to: 'y' }] } }),
        ],
        guards: { bIsAtX: (values) => values.b.kind === 'x' },
      },
      start(),
      go,
    ).state
    expect(next.a.kind).toBe('y')
  })

  it('SF-13: machines run in manuscript order', () => {
    const of = (holder: 'a' | 'b' | 'c') =>
      machine(holder, flat('x'), { go: { x: [{ to: 'x', effect: `from-${holder}` }] } })
    const step = run({ machines: [of('c'), of('a'), of('b')] }, start(), go)
    expect(types(step.effects)).toEqual(['from-c', 'from-a', 'from-b'])
  })

  it('SF-13: of two holding branches of one cell the first in manuscript order wins', () => {
    const step = run(
      {
        machines: [
          machine('a', flat('x', 'y', 'z'), {
            go: {
              x: [
                { to: 'z', effect: 'first' },
                { to: 'y', effect: 'second' },
              ],
            },
          }),
        ],
      },
      start(),
      go,
    )
    expect(step.state.a.kind).toBe('z')
    expect(types(step.effects)).toEqual(['first'])
  })

  it('SF-13: of two holding root branches only the first is taken', () => {
    const writer = vi.fn(() => ({}))
    const step = run(
      { machines: [], root: { go: [{ effect: 'first' }, { effect: 'second' }] } },
      start(),
      go,
      { root: { go: writer } },
    )
    expect(types(step.effects)).toEqual(['first'])
    expect(writer).toHaveBeenCalledTimes(1)
  })
})

describe('transitionCellOf', () => {
  const table: Machine = machine('a', flat('p', 'p.q', 'p.q.r'), {
    go: {
      p: [
        { guard: [{ name: 'outer' }], to: 'outer-first' },
        { guard: [{ name: 'outer' }], to: 'outer-second' },
      ],
      'p.q.r': [{ guard: [{ name: 'leaf' }], to: 'leaf-target' }],
    },
  })
  const holding =
    (...names: string[]) =>
    (term: object): boolean =>
      'name' in term && names.includes(term.name as string)

  it('SS-7: the leaf cell is looked at before the parent cell', () => {
    expect(transitionCellOf(table, 'p.q.r', 'go', holding('leaf', 'outer'))?.to).toBe('leaf-target')
  })

  it('SS-7: a leaf with no cell takes the first holding branch of a parent', () => {
    expect(transitionCellOf(table, 'p.q', 'go', holding('leaf', 'outer'))?.to).toBe('outer-first')
  })

  it('SS-7: a leaf cell with no holding branch lets the search go outward to a parent', () => {
    expect(transitionCellOf(table, 'p.q.r', 'go', holding('outer'))?.to).toBe('outer-first')
  })

  it('SS-7: no cell, or no holding branch, gives undefined', () => {
    expect(transitionCellOf(table, 'p.q.r', 'go', holding())).toBeUndefined()
    expect(transitionCellOf(table, 'p.q.r', 'other', holding('leaf', 'outer'))).toBeUndefined()
    expect(transitionCellOf(table, 'elsewhere', 'go', holding('leaf', 'outer'))).toBeUndefined()
  })
})

describe('guards', () => {
  const guarded = (guard: NonNullable<Source['root'][string]>[number]['guard']): Source => ({
    machines: [],
    root: { go: [{ effect: 'stood', ...(guard === undefined ? {} : { guard }) }] },
    guards: { yes: () => true, no: () => false },
  })
  const stands = (source: Source, values: S = start()): boolean =>
    run(source, values, go).effects.length === 1

  it('SF-14: the terms of a guard are a conjunction', () => {
    expect(stands(guarded([{ name: 'yes' }, { name: 'yes' }]))).toBe(true)
    expect(stands(guarded([{ name: 'yes' }, { name: 'no' }]))).toBe(false)
    expect(stands(guarded([{ name: 'no' }, { name: 'yes' }]))).toBe(false)
  })

  it('SF-14: not negates a named term', () => {
    expect(stands(guarded([{ name: 'no', not: true }]))).toBe(true)
    expect(stands(guarded([{ name: 'yes', not: true }]))).toBe(false)
  })

  it('SF-14: an in term holds in that state or below it, and nowhere else', () => {
    const b = machine('b', flat('on', 'on.deep', 'on.other', 'onward'))
    const under = (term: string, value: V): boolean =>
      stands({ ...guarded([{ in: term }]), machines: [b] }, start({ b: value }))
    const deep: V = { kind: 'on', child: { kind: 'deep' } }
    expect(under('bStateMachine.on', deep)).toBe(true)
    expect(under('bStateMachine.on.deep', deep)).toBe(true)
    expect(under('bStateMachine.on.other', deep)).toBe(false)
    expect(under('bStateMachine.on', { kind: 'onward' })).toBe(false)
  })

  it('SF-14: a root cell guard reads the state before the event', () => {
    const step = run(
      {
        machines: [machine('b', flat('x', 'y'), { go: { x: [{ to: 'y' }] } })],
        root: { go: [{ guard: [{ in: 'bStateMachine.x' }], effect: 'was-x' }] },
      },
      start(),
      go,
    )
    expect(step.state.b.kind).toBe('y')
    expect(types(step.effects)).toEqual(['was-x'])
  })
})

describe('carried values and targets', () => {
  const source: Source = {
    machines: [
      {
        ...machine(
          'a',
          { p: { carries: ['id'] }, q: { carries: ['id'] } },
          { go: { p: [{ to: 'q' }] } },
        ),
      },
    ],
    root: {},
    guards: {},
  }
  const atP = start({ a: { kind: 'p', id: 1 } })

  it('SF-15: a carried value is copied from the event value of the same name', () => {
    expect(run(source, atP, { type: 'go', id: 2 }).state.a).toEqual({ kind: 'q', id: 2 })
  })

  it('SF-15: a carried value the event lacks is copied from the source state', () => {
    expect(run(source, atP, go).state.a).toEqual({ kind: 'q', id: 1 })
  })

  it('SF-15: the carried part builds what cannot be copied, from the state before and the event', () => {
    const build = vi.fn((before: S) => ({ total: before.count + 1 }))
    const values = start({ a: { kind: 'p', id: 1 }, count: 4 })
    const event: Ev = { type: 'go', id: 2 }
    const next = run(
      {
        machines: [
          machine('b', flat('x', 'y'), { go: { x: [{ to: 'y' }] } }),
          machine(
            'a',
            { p: { carries: ['id'] }, q: { carries: ['id', 'total'] } },
            { go: { p: [{ to: 'q' }] } },
          ),
        ],
      },
      values,
      event,
      { carried: { 'aStateMachine.q': build } },
    ).state
    expect(next.a).toEqual({ kind: 'q', id: 2, total: 5 })
    expect(build).toHaveBeenCalledWith(values, event)
    expect(build.mock.calls[0]?.[0]).toBe(values)
  })

  it('SF-15: the carried part wins over the event for a name it returns, and the rest are copied', () => {
    const next = run(
      {
        machines: [
          machine(
            'a',
            { p: { carries: ['id', 'size', 'tag'] }, q: { carries: ['id', 'size', 'tag'] } },
            { go: { p: [{ to: 'q' }] } },
          ),
        ],
      },
      start({ a: { kind: 'p', id: 1, size: 3, tag: 'kept' } }),
      { type: 'go', id: 2, size: 4 },
      { carried: { 'aStateMachine.q': () => ({ id: 9 }) } },
    ).state
    expect(next.a).toEqual({ kind: 'q', id: 9, size: 4, tag: 'kept' })
  })

  const childToChild: Source = {
    machines: [
      machine(
        'a',
        { p: { carries: ['n'], initialChild: 'a' }, 'p.a': {}, 'p.b': {} },
        { go: { 'p.a': [{ to: 'p.b' }] } },
      ),
    ],
    root: {},
    guards: {},
  }
  const atPa = start({ a: { kind: 'p', n: 1, child: { kind: 'a' } } })

  it('SF-15: a child-to-child transition calls the carried part of the parent it does not leave', () => {
    const build = vi.fn(() => ({ n: 7 }))
    const next = run(childToChild, atPa, go, { carried: { 'aStateMachine.p': build } }).state
    expect(build).toHaveBeenCalledWith(atPa, go)
    expect(build.mock.calls[0]).toHaveLength(2)
    expect(next.a).toEqual({ kind: 'p', n: 7, child: { kind: 'b' } })
  })

  it('SF-15: a child-to-child transition copies the parent value from the source state', () => {
    const next = run(childToChild, atPa, go).state
    expect(next.a).toEqual({ kind: 'p', n: 1, child: { kind: 'b' } })
  })

  it('SF-15: a {valueName} target lands on the kind the event value names', () => {
    const armed = machine('a', { x: {}, armed: {}, 'armed.a': {}, 'armed.b': {} }, {
      go: { x: [{ to: 'armed.{armKind}' }] },
    })
    const next = run({ machines: [armed] }, start(), { type: 'go', armKind: 'b' }).state
    expect(next.a).toEqual({ kind: 'armed', child: { kind: 'b' } })
  })
})

describe('effects', () => {
  it('SF-16: a bare effect name becomes an effect of that type and a fixed effect object passes through', () => {
    const step = run(
      {
        machines: [
          machine('a', flat('x'), { go: { x: [{ to: 'x', effect: 'bare' }] } }),
          machine('b', flat('x'), { go: { x: [{ to: 'x', effect: { type: 'fixed', size: 3 } }] } }),
        ],
      },
      start(),
      go,
    )
    expect(step.effects).toEqual([{ type: 'bare' }, { type: 'fixed', size: 3 }])
  })

  it('SF-16: an effect part gets the state before, the event and the state after the machines moved', () => {
    const build = vi.fn((before: S, _event: Ev, after: S) => ({
      type: 'built',
      from: before.b.kind,
      to: after.b.kind,
    }))
    const values = start()
    const step = run(
      {
        machines: [
          machine('a', flat('x'), { go: { x: [{ to: 'x', effect: 'built' }] } }),
          machine('b', flat('x', 'y'), { go: { x: [{ to: 'y' }] } }),
        ],
      },
      values,
      go,
      { effects: { built: build } },
    )
    expect(step.effects).toEqual([{ type: 'built', from: 'x', to: 'y' }])
    expect(build.mock.calls[0]?.[0]).toBe(values)
    expect(build.mock.calls[0]?.[1]).toBe(go)
    expect(build.mock.calls[0]?.[2]).toBe(step.state)
  })

  it('SF-16: an effect part and the root writer get the moved state from before the root write', () => {
    const seenByEffect: unknown[] = []
    const seenByWriter: unknown[] = []
    const step = run(
      {
        machines: [
          machine('a', flat('x'), { go: { x: [{ to: 'x', effect: 'built' }] } }),
          machine('b', flat('x', 'y'), { go: { x: [{ to: 'y' }] } }),
        ],
        root: { go: [{}] },
      },
      start(),
      go,
      {
        effects: {
          built: (_before: S, _event: never, after: S) => {
            seenByEffect.push({ b: after.b.kind, count: after.count })
            return { type: 'built' }
          },
        },
        root: {
          go: (_branch: never, _before: S, _event: never, after: S) => {
            seenByWriter.push({ b: after.b.kind, count: after.count })
            return { count: 7 }
          },
        },
      },
    )
    expect(seenByEffect).toEqual([{ b: 'y', count: 0 }])
    expect(seenByWriter).toEqual([{ b: 'y', count: 0 }])
    expect(types(step.effects)).toEqual(['built'])
    expect(step.state.b.kind).toBe('y')
    expect(step.state.count).toBe(7)
  })

  it('SF-16: one step lists the root effect, then each machine as exit, cell, entry, then raised events', () => {
    const states = (name: string, raises?: string): Machine['states'] => ({
      x: { exit: { effect: `${name}-exit`, ...(raises === undefined ? {} : { raises }) } },
      y: { entry: { effect: `${name}-entry` } },
    })
    const cells = (name: string): Machine['cells'] => ({
      go: { x: [{ to: 'y', effect: `${name}-cell` }] },
    })
    const step = run(
      {
        machines: [
          machine('c', flat('x'), { later: { x: [{ to: 'x', effect: 'raised' }] } }),
          machine('b', states('b', 'later'), cells('b')),
          machine('a', states('a'), cells('a')),
        ],
        root: { go: [{ effect: 'root' }] },
      },
      start(),
      go,
    )
    expect(types(step.effects)).toEqual([
      'root',
      'b-exit',
      'b-cell',
      'b-entry',
      'a-exit',
      'a-cell',
      'a-entry',
      'raised',
    ])
  })
})

describe('exit, entry and raised events', () => {
  const moment = (name: string) => ({
    entry: { effect: `in-${name}` },
    exit: { effect: `out-${name}` },
  })
  const tree = (cells: Machine['cells']): Source => ({
    machines: [
      machine(
        'a',
        {
          top: { ...moment('top'), initialChild: 'p' },
          'top.p': { ...moment('p'), initialChild: 'p1' },
          'top.p.p1': moment('p1'),
          'top.q': { ...moment('q'), initialChild: 'q1' },
          'top.q.q1': { ...moment('q1'), initialChild: 'deep' },
          'top.q.q1.deep': moment('deep'),
          solo: moment('solo'),
        },
        cells,
      ),
    ],
    root: {},
    guards: {},
  })
  const atP1 = start({ a: { kind: 'top', child: { kind: 'p', child: { kind: 'p1' } } } })

  it('SF-17: exits go leaf outward below the common parent, then the cell effect, then entries outer to inner', () => {
    const step = run(tree({ go: { 'top.p': [{ to: 'top.q', effect: 'cell' }] } }), atP1, go)
    expect(types(step.effects)).toEqual(['out-p1', 'out-p', 'cell', 'in-q', 'in-q1', 'in-deep'])
  })

  it('SF-17: a composite target descends along the initial children', () => {
    const step = run(tree({ go: { 'top.p': [{ to: 'top.q' }] } }), atP1, go)
    expect(step.state.a).toEqual({
      kind: 'top',
      child: { kind: 'q', child: { kind: 'q1', child: { kind: 'deep' } } },
    })
  })

  it('SF-17: a transition to itself runs neither exit nor entry', () => {
    const step = run(
      tree({ go: { solo: [{ to: 'solo', effect: 'cell' }] } }),
      start({ a: { kind: 'solo' } }),
      go,
    )
    expect(types(step.effects)).toEqual(['cell'])
  })

  it('SF-17: an event raised by an exit is applied in the same step to the state after all machines moved', () => {
    const step = run(
      {
        machines: [
          machine('c', flat('d', 'untouched'), {
            e2: { d: [{ guard: [{ in: 'bStateMachine.y' }], to: 'untouched', effect: 'e2-cell' }] },
          }),
          machine('a', { p: { exit: { raises: 'e2' } }, r: {} }, { go: { p: [{ to: 'r' }] } }),
          machine('b', flat('x', 'y'), { go: { x: [{ to: 'y', effect: 'go-cell' }] } }),
        ],
      },
      start({ a: { kind: 'p' }, c: { kind: 'd' } }),
      go,
    )
    expect(step.state.c.kind).toBe('untouched')
    expect(step.state.a.kind).toBe('r')
    expect(step.state.b.kind).toBe('y')
    expect(types(step.effects)).toEqual(['go-cell', 'e2-cell'])
  })

  it('SF-17: an event raised by an entry is applied in the same step', () => {
    const step = run(
      {
        machines: [
          machine('a', { x: {}, y: { entry: { raises: 'e2' } } }, { go: { x: [{ to: 'y' }] } }),
          machine('b', flat('x', 'y'), { e2: { x: [{ to: 'y' }] } }),
        ],
      },
      start(),
      go,
    )
    expect(step.state.b.kind).toBe('y')
  })

  it('SF-17: an event raised by the exit of a raised event is applied too', () => {
    const step = run(
      {
        machines: [
          machine('a', { x: { exit: { raises: 'e2' } }, y: {} }, { go: { x: [{ to: 'y' }] } }),
          machine('b', { x: { exit: { raises: 'e3' } }, y: {} }, { e2: { x: [{ to: 'y', effect: 'two' }] } }),
          machine('c', flat('x', 'y'), { e3: { x: [{ to: 'y', effect: 'three' }] } }),
        ],
      },
      start(),
      go,
    )
    expect([step.state.a.kind, step.state.b.kind, step.state.c.kind]).toEqual(['y', 'y', 'y'])
    expect(types(step.effects)).toEqual(['two', 'three'])
  })

  it('SF-17: two events raised by two machines in one round are both applied, in the order raised', () => {
    const step = run(
      {
        machines: [
          machine('a', { x: { exit: { raises: 'e2' } }, y: {} }, { go: { x: [{ to: 'y' }] } }),
          machine('b', { x: {}, y: { entry: { raises: 'e3' } } }, { go: { x: [{ to: 'y' }] } }),
          machine('c', flat('x', 'y', 'z'), {
            e2: { x: [{ to: 'y', effect: 'two' }] },
            e3: { y: [{ to: 'z', effect: 'three' }] },
          }),
        ],
      },
      start(),
      go,
    )
    expect(step.state.c.kind).toBe('z')
    expect(types(step.effects)).toEqual(['two', 'three'])
  })

  it('SF-17: the events raised by the exit and by the entry of one crossing are both applied, exit first', () => {
    const step = run(
      {
        machines: [
          machine(
            'a',
            { x: { exit: { raises: 'e2' } }, y: { entry: { raises: 'e3' } } },
            { go: { x: [{ to: 'y' }] } },
          ),
          machine('b', flat('x', 'y', 'z'), {
            e2: { x: [{ to: 'y', effect: 'two' }] },
            e3: { y: [{ to: 'z', effect: 'three' }] },
          }),
        ],
      },
      start(),
      go,
    )
    expect(step.state.b.kind).toBe('z')
    expect(types(step.effects)).toEqual(['two', 'three'])
  })

  it('SF-17: raised events that keep re-entering the raising state throw instead of spinning', () => {
    // Why: the guard gives up after many rounds, so a step with no stop of its own fails instead of hanging.
    let rounds = 0
    const guard = [{ name: 'bounded' }]
    const looping: Source = {
      machines: [
        machine(
          'a',
          { x: { exit: { raises: 'back' } }, y: { exit: { raises: 'go' } } },
          { go: { x: [{ guard, to: 'y' }] }, back: { y: [{ guard, to: 'x' }] } },
        ),
      ],
      root: {},
      guards: { bounded: () => ++rounds < 100_000 },
    }
    expect(() => run(looping, start(), go)).toThrow()
  })
})

describe('root writers', () => {
  const source: Source = {
    machines: [machine('b', flat('x', 'y'), { go: { x: [{ to: 'y' }] } })],
    root: { go: [{ guard: [{ name: 'open' }], effect: 'noted' }] },
    guards: { open: (values) => values.count === 0 },
  }

  it('SF-12: a root writer is not called when no root branch holds', () => {
    const writer = vi.fn(() => ({ count: 9 }))
    const step = run(source, start({ count: 1 }), go, { root: { go: writer } })
    expect(writer).not.toHaveBeenCalled()
    expect(step.state.count).toBe(1)
  })

  it('SF-12: a root writer gets the branch, the state before, the event and the moved state, and its values land', () => {
    const writer = vi.fn((_branch: unknown, before: S, _event: Ev, after: S) => ({
      note: { text: `${before.b.kind}>${after.b.kind}` },
    }))
    const values = start()
    const step = run(source, values, go, { root: { go: writer } })
    expect(step.state.note).toEqual({ text: 'x>y' })
    expect(step.state.b.kind).toBe('y')
    expect(writer).toHaveBeenCalledTimes(1)
    expect(writer.mock.calls[0]?.[0]).toEqual(source.root['go']?.[0])
    expect(writer.mock.calls[0]?.[1]).toBe(values)
    expect(writer.mock.calls[0]?.[2]).toBe(go)
    expect(writer.mock.calls[0]?.[3]?.b).toEqual({ kind: 'y' })
  })
})

describe('kept references', () => {
  it('SF-18: no cell and no effect returns the received state and the shared NO_EFFECTS', () => {
    const values = start()
    const step = run(
      { machines: [machine('a', flat('x', 'y'), { other: { x: [{ to: 'y' }] } })] },
      values,
      go,
    )
    expect(step.state).toBe(values)
    expect(step.effects).toBe(NO_EFFECTS)
  })

  it('SF-18: a cell whose guard fails counts as no cell', () => {
    const values = start()
    const step = run(
      {
        machines: [machine('a', flat('x', 'y'), { go: { x: [{ guard: [{ name: 'no' }], to: 'y' }] } })],
        guards: { no: () => false },
      },
      values,
      go,
    )
    expect(step.state).toBe(values)
    expect(step.effects).toBe(NO_EFFECTS)
  })

  it('SF-18: a machine with no cell keeps its reference while another moves', () => {
    const values = start()
    const step = run(
      {
        machines: [
          machine('a', flat('x', 'y'), { go: { x: [{ to: 'y' }] } }),
          machine('b', flat('x')),
        ],
      },
      values,
      go,
    )
    expect(step.state).not.toBe(values)
    expect(step.state.b).toBe(values.b)
    expect(step.state.note).toBe(values.note)
  })

  it('SF-18: a self transition with equal carried values keeps the reference', () => {
    const values = start({ a: { kind: 'p', id: 1 } })
    const step = run(
      { machines: [machine('a', { p: { carries: ['id'] } }, { go: { p: [{ to: 'p' }] } })] },
      values,
      { type: 'go', id: 1 },
    )
    expect(step.state).toBe(values)
    expect(step.effects).toBe(NO_EFFECTS)
  })

  it('SF-18: a root value written equal keeps the region reference', () => {
    const values = start()
    const step = run({ machines: [], root: { go: [{}] } }, values, go, {
      root: { go: (_branch: never, before: S) => ({ count: 0, note: before.note }) },
    })
    expect(step.state).toBe(values)
    expect(step.effects).toBe(NO_EFFECTS)
  })

  it('SF-18: effects without a change keep the state reference and carry the effects', () => {
    const values = start()
    const step = run(
      { machines: [machine('a', flat('x'), { go: { x: [{ to: 'x', effect: 'ping' }] } })] },
      values,
      go,
    )
    expect(step.state).toBe(values)
    expect(step.effects).toEqual([{ type: 'ping' }])
  })

  it('SF-18: a state carrying nothing is one frozen value per state', () => {
    const table = regionTable<S, Ev, Eff, string>({
      machines: [machine('a', flat('x', 'z', 'y'), { go: { x: [{ to: 'y' }], z: [{ to: 'y' }] } })],
      root: {},
      guards: {},
    })
    const parts: Parts = { carried: {}, effects: {}, root: {} }
    const first = stepByTable(table, parts, start(), go).state.a
    const second = stepByTable(table, parts, start({ a: { kind: 'z' } }), go).state.a
    expect(first).toEqual({ kind: 'y' })
    expect(Object.isFrozen(first)).toBe(true)
    expect(second).toBe(first)
  })

  it('SF-18: a self transition whose carried value changes returns a new state holding it', () => {
    const values = start({ a: { kind: 'p', id: 1, tag: 'same' } })
    const step = run(
      { machines: [machine('a', { p: { carries: ['tag', 'id'] } }, { go: { p: [{ to: 'p' }] } })] },
      values,
      { type: 'go', id: 2 },
    )
    expect(step.state).not.toBe(values)
    expect(step.state.a).not.toBe(values.a)
    expect(step.state.a).toEqual({ kind: 'p', id: 2, tag: 'same' })
    expect(step.state.b).toBe(values.b)
    expect(values.a).toEqual({ kind: 'p', id: 1, tag: 'same' })
  })

  it('SF-3: a changed state with no effect returns the shared NO_EFFECTS', () => {
    const values = start()
    const moved = run(
      { machines: [machine('a', flat('x', 'y'), { go: { x: [{ to: 'y' }] } })] },
      values,
      go,
    )
    expect(moved.state).not.toBe(values)
    expect(moved.effects).toBe(NO_EFFECTS)

    const written = run({ machines: [], root: { go: [{}] } }, values, go, {
      root: { go: () => ({ count: 1 }) },
    })
    expect(written.state).not.toBe(values)
    expect(written.effects).toBe(NO_EFFECTS)
  })
})
