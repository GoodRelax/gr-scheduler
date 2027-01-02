// File: t-394-the-half-name-is-asked-only-while-armed.test: T-394: the name that answers the half of a task (PI-7 dependencyEndAtPointer) is asked only while the dependency line is armed.

import { afterEach, describe, expect, it, vi } from 'vitest'

const asked = vi.hoisted(() => ({ count: 0 }))

vi.mock('../../src/entity/layout-engine/item-hit-area/item-hit-area', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../src/entity/layout-engine/item-hit-area/item-hit-area')>()
  return {
    ...original,
    dependencyEndAtPointer: (...args: Parameters<typeof original.dependencyEndAtPointer>) => {
      asked.count += 1
      return original.dependencyEndAtPointer(...args)
    },
    dependencyStartOfHit: (...args: Parameters<typeof original.dependencyStartOfHit>) => {
      asked.count += 1
      return original.dependencyStartOfHit(...args)
    },
  }
})

import { day, documentOf, leftHalf, linksOf, planBoxOf, pointer, restoreAnimationFrames, rightHalf, stage } from './t-394-stage'

afterEach(restoreAnimationFrames)

describe('T-394 -- the half-answering name and the arm', () => {
  // Spec: IMPS-329
  it('hovering, pressing and dragging over tasks unarmed never asks for a half; armed, the same drag asks and makes a line', () => {
    const built = stage(
      documentOf([
        { uid: 1, part: { name: 'Basic design', start: day(6), finish: day(10) } },
        { uid: 2, part: { name: 'Detailed design', start: day(14), finish: day(18) } },
      ]),
    )
    const from = rightHalf(planBoxOf(built.geometry(), 1))
    const into = leftHalf(planBoxOf(built.geometry(), 2))
    asked.count = 0
    built.send(pointer('move', from))
    built.send(pointer('move', into))
    built.drag(from, into)
    built.send(pointer('down', into))
    built.send(pointer('up', into))
    expect(asked.count).toBe(0)
    expect(linksOf(built.loop.document()), 'premise: an unarmed drag makes no line').toHaveLength(0)
    built.arm()
    const armedFrom = rightHalf(planBoxOf(built.geometry(), 1))
    const armedInto = leftHalf(planBoxOf(built.geometry(), 2))
    built.drag(armedFrom, armedInto)
    expect(asked.count).toBeGreaterThan(0)
    expect(linksOf(built.loop.document())).toHaveLength(1)
  })
})
