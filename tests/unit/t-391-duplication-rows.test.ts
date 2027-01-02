// File: t-391-duplication-rows.test: Table T-391 (FR-033): what a copy and paste carries, refuses and keeps, read from docs/spec only and pressed on the shell bench.

import { afterEach, describe, expect, it } from 'vitest'

import { specTable } from '../contract/spec-table'
import { keyOf, numberIn, shell, taskGroupDocument, taskOf, type ShellBench } from './cr-541-stage'

const benches: ShellBench[] = []
const realNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
afterEach(() => {
  for (const one of benches.splice(0)) one.restore()
  if (realNavigator === undefined) delete (globalThis as Record<string, unknown>)['navigator']
  else Object.defineProperty(globalThis, 'navigator', realNavigator)
})

// Spec: SK-4, SK-5
const COPY = keyOf('C', { isCtrlPressed: true })
const PASTE = keyOf('V', { isCtrlPressed: true })
// Spec: S-89, ST-7
const STACK_SAFETY_CAP = numberIn(specTable('T-205').rows.find((one) => one.id === 'S-89')?.cells[1] ?? '')

type Link = { predecessorUid: number; type: number }
type DocTask = { uid: number; name?: string; predecessorLinks?: Link[]; grs: { taskGroupId: string } }

const benchOf = (tasks: readonly Record<string, unknown>[]): ShellBench => {
  const built = shell(taskGroupDocument([{ id: 'g1', parentId: null }, { id: 'g2', parentId: null }], {}, { highestIssuedUid: 1000, tasks }))
  benches.push(built)
  return built
}
const tasksOf = (built: ShellBench): readonly DocTask[] => (built.loop.document().scheduleData.tasks ?? []) as unknown as readonly DocTask[]

type Pt = { x: number; y: number }
const planCenter = (built: ShellBench, uid: number): Pt => {
  const drawn = built.loop.current()?.geometry.tasks.find((one) => one.taskUid === uid) as { plan: { points: readonly Pt[] } | null } | undefined
  const points = drawn?.plan?.points ?? []
  if (points.length === 0) throw new Error(`Task ${uid} drew no plan bar to press`)
  const xs = points.map((one) => one.x)
  const ys = points.map((one) => one.y)
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }
}
// Spec: SL-2, SL-4
const pick = (built: ShellBench, uid: number, shift = false): void => {
  const at = planCenter(built, uid)
  built.click(at.x, at.y, { isShiftPressed: shift })
}

const link = (predecessorUid: number): Link => ({ predecessorUid, type: 1 })
const at = (week: number): Record<string, string> => ({
  start: `2026-04-${String(6 + 7 * week).padStart(2, '0')}T08:00:00`,
  finish: `2026-04-${String(7 + 7 * week).padStart(2, '0')}T17:00:00`,
})

describe('T-391 -- which dependencies a copy carries', () => {
  // Spec: IMPS-291, IMPS-292
  it('IMPS-291 / IMPS-292: a dependency closed among the copied Tasks is copied; one that leaves the copied set is not', () => {
    const built = benchOf([
      taskOf(5, { name: 'Outside before', ...at(0), grs: { taskGroupId: 'g2' } }),
      taskOf(1, { name: 'Basic design', ...at(1), predecessorLinks: [link(5)], grs: { taskGroupId: 'g1' } }),
      taskOf(2, { name: 'Detail design', ...at(2), predecessorLinks: [link(1)], grs: { taskGroupId: 'g1' } }),
      taskOf(6, { name: 'Outside after', ...at(3), predecessorLinks: [link(2)], grs: { taskGroupId: 'g2' } }),
    ])
    pick(built, 1)
    pick(built, 2, true)
    built.send(COPY)
    built.send(PASTE)
    const after = tasksOf(built)
    const copies = after.filter((one) => ![1, 2, 5, 6].includes(one.uid))
    expect(copies.map((one) => one.name).sort(), 'premise: both Tasks were copied').toEqual(['Basic design', 'Detail design'])
    const copyOf = (name: string): DocTask => copies.find((one) => one.name === name) as DocTask
    expect(copyOf('Detail design').predecessorLinks?.map((one) => one.predecessorUid), 'IMPS-291').toEqual([copyOf('Basic design').uid])
    expect(copyOf('Basic design').predecessorLinks ?? [], 'IMPS-292: the link from the outside Task 5 stays behind').toEqual([])
    const outsideAfter = after.find((one) => one.uid === 6)
    expect(outsideAfter?.predecessorLinks?.map((one) => one.predecessorUid), 'IMPS-292: Task 6 gains no link to the copy').toEqual([2])
  })
})

describe('T-391 -- the paste that reaches the stack safety valve', () => {
  // Spec: IMPS-289
  it('IMPS-289: a paste that would stack past S-89 is refused and RS-24 is told', () => {
    const stacked = Array.from({ length: STACK_SAFETY_CAP }, (_one, index) => taskOf(index + 1, { name: `Row ${index + 1}`, grs: { taskGroupId: 'g1' } }))
    const built = shell(taskGroupDocument([{ id: 'g1', parentId: null }], {}, { highestIssuedUid: 1000, tasks: stacked }))
    benches.push(built)
    // Why: only the lowest tiers fit on the screen; select-all takes what is drawn, which is all a copy needs.
    built.send(keyOf('A', { isCtrlPressed: true }))
    built.send(COPY)
    built.send(PASTE)
    expect(STACK_SAFETY_CAP, 'premise: S-89 reads').toBeGreaterThan(1)
    expect(tasksOf(built), 'IMPS-288 premise: nothing was pasted').toHaveLength(STACK_SAFETY_CAP)
    const reasons = built.last().notifications.flatMap((one) => one.raisedNotifications.map((raised) => raised.reason))
    expect(reasons).toContain('RS-24')
  })
})

describe('T-391 -- the store a paste reads', () => {
  // Spec: IMPS-307
  it('IMPS-307: the copy is held inside the app -- a paste brings it back twice while the host clipboard is never touched', () => {
    let touched = 0
    const refuse = (): Promise<never> => {
      touched += 1
      return Promise.reject(new Error('the host clipboard is not handed over'))
    }
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { clipboard: { read: refuse, readText: refuse, write: refuse, writeText: refuse } },
    })
    const built = benchOf([taskOf(1, { name: 'Held inside', grs: { taskGroupId: 'g1' } })])
    pick(built, 1)
    built.send(COPY)
    built.send(PASTE)
    built.send(PASTE)
    expect(tasksOf(built).filter((one) => one.name === 'Held inside')).toHaveLength(3)
    expect(touched).toBe(0)
  })
})
