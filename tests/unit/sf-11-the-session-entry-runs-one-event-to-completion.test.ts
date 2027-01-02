// File: sf-11-the-session-entry-runs-one-event-to-completion.test: SF-11 / UF-48 / UF-123 / UF-223: the session entry queues events, runs each to completion, and drops past the cap.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { sessionQueueOf } from '../../src/framework/single-html-shell/session-effects'
import type { Document } from '../../src/entity/document-model/document/document'
import type { FrameValues } from '../../src/framework/single-html-shell/frame-loop'
import type { SessionEvent } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { unbroken } from '../contract/spec-table'

const DESIGN = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '05-07-design.md'), 'utf8'))

const SF_11_ONE_AT_A_TIME = '送り口は出来事を待ち行列で受け、1 つずつ取り出す。'
const SF_11_TO_COMPLETION = '1 つの出来事の `step` と、返った副作用の実行がすべて終わってから、次を取り出す（run-to-completion）。'
const SF_11_BEHIND = '副作用の実行の中から送られた出来事は、待ち行列の後ろに積む。'
const SF_11_TURN = 'その仕事が送る出来事は、仕事が先へ進む前に 1 巡を終える。'
const SF_11_OVERFLOW_PATTERN = /待ち行列が (\d+) を超えたら、その出来事（または仕事）を捨て、ページの記録（`UF-223`）に段 `error` で残す/
const UF_223_OVERFLOW = 'セッションの出来事の待ち行列のあふれ（`SF-11`）を段 `error` で書く'

// Spec: SF-11
const QUEUE_CAP: number = (() => {
  const found = SF_11_OVERFLOW_PATTERN.exec(DESIGN)
  if (found === null || found[1] === undefined) throw new Error('SF-11 no longer names the queue cap')
  return Number(found[1])
})()

const HELD = { probe: 'held document' } as unknown as Document

const event = (type: string, name: string): SessionEvent => ({ type, name }) as unknown as SessionEvent

const nameOf = (one: SessionEvent): string => (one as unknown as { readonly name: string }).name

type Reaction = (queue: ReturnType<typeof sessionQueueOf>, log: string[]) => void

interface Rig {
  readonly queue: ReturnType<typeof sessionQueueOf>
  readonly log: string[]
}

// Spec: SF-11, UF-123
function rig(reactions: Readonly<Record<string, Reaction>>): Rig {
  const log: string[] = []
  const holder: { queue: ReturnType<typeof sessionQueueOf> | null } = { queue: null }
  const stepOne = (one: SessionEvent, _frame: FrameValues | null, _held: Document): void => {
    const name = nameOf(one)
    log.push(`begin ${name}`)
    const reaction = reactions[name]
    if (reaction !== undefined && holder.queue !== null) reaction(holder.queue, log)
    log.push(`end ${name}`)
  }
  holder.queue = sessionQueueOf(stepOne, () => HELD)
  return { queue: holder.queue, log }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('SF-11 / UF-223 -- the manuscript these cases are driven by', () => {
  it.each([
    ['SF-11 -- one at a time', SF_11_ONE_AT_A_TIME],
    ['SF-11 -- run to completion', SF_11_TO_COMPLETION],
    ['SF-11 -- sent from inside goes behind', SF_11_BEHIND],
    ['SF-11 -- a turn sends and its events finish first', SF_11_TURN],
    ['UF-223 -- the overflow is written at level error', UF_223_OVERFLOW],
  ])('the spec still says it, word for word: %s', (_name, clause) => {
    expect(DESIGN).toContain(clause)
  })

  it('SF-11 names a cap for the queue', () => {
    expect(QUEUE_CAP).toBeGreaterThan(0)
  })
})

describe(`SF-11 -- ${SF_11_TO_COMPLETION}`, () => {
  it('an event sent from inside the handling of another is handled only after the outer handling ended', () => {
    const built = rig({
      outer: (queue, log) => {
        queue.send(event('probeEvent', 'inner'), null)
        log.push('outer reads on after sending')
      },
    })
    built.queue.send(event('probeEvent', 'outer'), null)
    expect(built.log, SF_11_BEHIND).toEqual([
      'begin outer',
      'outer reads on after sending',
      'end outer',
      'begin inner',
      'end inner',
    ])
  })

  it('events sent from inside are taken out in the order they were sent, one at a time', () => {
    const built = rig({
      outer: (queue) => {
        queue.send(event('probeEvent', 'first'), null)
        queue.send(event('probeEvent', 'second'), null)
      },
      first: (queue) => {
        queue.send(event('probeEvent', 'third'), null)
      },
    })
    built.queue.send(event('probeEvent', 'outer'), null)
    expect(built.log, SF_11_ONE_AT_A_TIME).toEqual([
      'begin outer',
      'end outer',
      'begin first',
      'end first',
      'begin second',
      'end second',
      'begin third',
      'end third',
    ])
  })
})

describe(`SF-11 / UF-123 -- ${SF_11_TURN}`, () => {
  it('a turn queued while an event is handled runs after that handling, and what it sends ends before it reads on', () => {
    const built = rig({
      outer: (queue, log) => {
        queue.queueTurn(() => {
          log.push('turn begins')
          queue.send(event('probeEvent', 'fromTurn'), null)
          log.push('turn reads on')
        })
        log.push('outer reads on after queueing')
      },
    })
    built.queue.send(event('probeEvent', 'outer'), null)
    expect(built.log, SF_11_TURN).toEqual([
      'begin outer',
      'outer reads on after queueing',
      'end outer',
      'turn begins',
      'begin fromTurn',
      'end fromTurn',
      'turn reads on',
    ])
  })

  it('a turn waits behind the events sent before it was queued', () => {
    const built = rig({
      outer: (queue, log) => {
        queue.send(event('probeEvent', 'before'), null)
        queue.queueTurn(() => {
          log.push('turn begins')
        })
      },
    })
    built.queue.send(event('probeEvent', 'outer'), null)
    expect(built.log, SF_11_BEHIND).toEqual(['begin outer', 'end outer', 'begin before', 'end before', 'turn begins'])
  })

  it('a turn queued when nothing is waiting runs, and what it sends ends before it reads on', () => {
    const built = rig({})
    built.queue.queueTurn(() => {
      built.log.push('turn begins')
      built.queue.send(event('probeEvent', 'fromTurn'), null)
      built.log.push('turn reads on')
    })
    expect(built.log, SF_11_TURN).toEqual(['turn begins', 'begin fromTurn', 'end fromTurn', 'turn reads on'])
  })
})

describe('SF-11 / UF-223 -- past the cap the event or the turn is dropped and written at level error', () => {
  it(`the event past ${String(QUEUE_CAP)} waiting is dropped, not handled, and one error line names its type`, () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const built = rig({
      outer: (queue) => {
        for (let index = 0; index < QUEUE_CAP; index += 1) queue.send(event('probeWaiting', `waiting ${String(index)}`), null)
        queue.send(event('probeOneTooMany', 'one too many'), null)
      },
    })
    built.queue.send(event('probeEvent', 'outer'), null)
    const handled = built.log.filter((line) => line.startsWith('begin waiting '))
    expect(handled.length, 'every event within the cap is handled').toBe(QUEUE_CAP)
    expect(built.log, 'the dropped event is never handled').not.toContain('begin one too many')
    expect(errors, UF_223_OVERFLOW).toHaveBeenCalledTimes(1)
    const written = errors.mock.calls[0]?.map((part) => String(part)).join(' ') ?? ''
    expect(written, 'the line names the dropped event type').toContain('probeOneTooMany')
  })

  it(`a turn past ${String(QUEUE_CAP)} waiting is dropped, not run, and one error line is written`, () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const built = rig({
      outer: (queue, log) => {
        for (let index = 0; index < QUEUE_CAP; index += 1) queue.send(event('probeWaiting', `waiting ${String(index)}`), null)
        queue.queueTurn(() => {
          log.push('dropped turn ran')
        })
      },
    })
    built.queue.send(event('probeEvent', 'outer'), null)
    expect(built.log, 'the dropped turn never runs').not.toContain('dropped turn ran')
    expect(built.log.filter((line) => line.startsWith('begin waiting ')).length).toBe(QUEUE_CAP)
    expect(errors, UF_223_OVERFLOW).toHaveBeenCalledTimes(1)
  })

  it('after a drop the entry takes the next event as usual', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const built = rig({
      outer: (queue) => {
        for (let index = 0; index <= QUEUE_CAP; index += 1) queue.send(event('probeWaiting', `waiting ${String(index)}`), null)
      },
    })
    built.queue.send(event('probeEvent', 'outer'), null)
    built.log.length = 0
    built.queue.send(event('probeEvent', 'later'), null)
    expect(built.log, SF_11_ONE_AT_A_TIME).toEqual(['begin later', 'end later'])
  })
})
