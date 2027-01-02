// File: hf-15-a-drop-reads-the-rows-scrolled-out-and-stays-in-sight.contract.test: in a scrolled panel a carried task group lands at the gap shown, never at the head of the tree, and the view follows it when it lands out of sight (HF-15, CM-73, S-78, UN-4).

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import { numberIn, rowOf, taskGroupDocument, type TaskGroupSeed } from '../unit/cr-541-stage'
import { idOf, key, shell, wheel, type Shell } from './cr-772-shell-stage'

const S_37 = numberIn(rowOf('T-201', 'S-37').by['既定値'] ?? '')
const ROOTS = 40
const OWN_CHILDREN = 60

const realRaf = (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame
// Why: a still clock keeps the edge from scrolling, so each case moves the panel by the wheel alone.
beforeEach(() => void vi.spyOn(performance, 'now').mockReturnValue(1000))
afterEach(() => {
  vi.restoreAllMocks()
  if (realRaf === undefined) delete (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame
  else (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame = realRaf
})

const documentOf = (rows: readonly TaskGroupSeed[], settings: Record<string, unknown> = {}): Document =>
  taskGroupDocument(rows, settings) as unknown as Document
const flatRows: readonly TaskGroupSeed[] = Array.from({ length: ROOTS }, (_one, at) => ({ id: idOf(at), parentId: null }))
const bigFamily: readonly TaskGroupSeed[] = [
  { id: 'before', parentId: null },
  { id: 'big', parentId: null },
  ...Array.from({ length: OWN_CHILDREN }, (_one, at) => ({ id: `own${String(at)}`, parentId: 'big', showMode: 'shown' as const })),
  { id: 'after', parentId: null },
]

const groupsOf = (built: Shell) => built.loop.document().scheduleData.taskGroups ?? []
const childrenOf = (built: Shell, parentId?: string): readonly string[] =>
  groupsOf(built).filter((one) => one.parentTaskGroupId === parentId).sort((a, b) => (a.siblingIndex ?? 0) - (b.siblingIndex ?? 0)).map((one) => one.id)
const placeOf = (built: Shell) => built.loop.document().documentSettings?.scrollPosition
const shownIds = (built: Shell): readonly string[] => built.lastView().taskGroupPanel?.titles.map((one) => one.taskGroupId) ?? []
const bandOf = (built: Shell, id: string) => {
  const band = built.loop.current()?.layout.taskGroups.find((one) => one.taskGroupId === id)
  if (band === undefined) throw new Error(`premise: ${id} is laid out`)
  return band
}
const scrollBy = (built: Shell, dy: number): void => built.send(wheel(built.area().x + 20, built.area().y + 200, dy))

function drop(built: Shell, id: string, y: number, dx = 0): void {
  const at = built.press(id)
  built.move(at.x + dx, at.y + 12)
  built.move(at.x + dx, y)
  built.release(at.x + dx, y)
}

describe('HF-15 -- the rows scrolled out of the panel still stand on either side of a gap', () => {
  // Spec: HF-15, CM-73
  it('SCN-1040 Given the panel is scrolled, When a task group is dropped above the first row shown, Then it lands right before that row, not at the head of the tree', () => {
    const built = shell(documentOf(flatRows))
    scrollBy(built, bandOf(built, idOf(0)).height * 10)
    expect(shownIds(built)[0]).toBe(idOf(10))
    drop(built, idOf(15), built.area().y + 1)
    expect(childrenOf(built).indexOf(idOf(15))).toBe(10)
    expect(shownIds(built)).toContain(idOf(15))
  })

  // Spec: HF-15
  it('Given the panel is scrolled, When a task group is let go over the date ruler, Then it lands right before the first row shown', () => {
    const built = shell(documentOf(flatRows))
    scrollBy(built, bandOf(built, idOf(0)).height * 10)
    drop(built, idOf(15), built.area().y - 60)
    expect(childrenOf(built).indexOf(idOf(15))).toBe(10)
  })

  // Spec: HF-15
  it('Given more rows than the panel shows, When a task group is let go below the panel, Then it lands right after the last row whose middle is in view', () => {
    const built = shell(documentOf(flatRows))
    const bottom = built.area().y + built.area().height
    const inView = flatRows.filter((one) => bandOf(built, one.id).y + bandOf(built, one.id).height / 2 < bottom)
    expect(inView.length).toBeLessThan(ROOTS - 2)
    drop(built, idOf(2), bottom + 60)
    const order = childrenOf(built)
    expect(order[order.indexOf(idOf(2)) - 1]).toBe(inView.at(-1)?.id)
  })

  // Spec: HF-15
  it('Given a task group is carried down until only its own children are in view, When it is let go, Then it stays where it stood and nothing is written', () => {
    const built = shell(documentOf(bigFamily))
    const before = groupsOf(built)
    const at = built.press('big')
    const middle = built.area().y + built.area().height / 2
    built.move(at.x, middle)
    built.send(wheel(at.x, middle, bandOf(built, 'big').height * 5))
    expect(shownIds(built).every((one) => one.startsWith('own'))).toBe(true)
    const cue = built.lastView().taskGroupPanel?.dropCue
    expect(cue?.lineY).toBeGreaterThanOrEqual(built.area().y)
    built.release(at.x, middle)
    expect(groupsOf(built)).toBe(before)
  })

  // Spec: HF-15
  it('Given the row under the last one shown is its child, When a task group is dropped at the bottom with no travel across, Then it is not placed shallower than that child', () => {
    const rows: readonly TaskGroupSeed[] = [...flatRows.slice(0, 5), { id: 'parent', parentId: null }, ...Array.from({ length: OWN_CHILDREN }, (_one, at) => ({ id: `own${String(at)}`, parentId: 'parent', showMode: 'shown' as const }))]
    const built = shell(documentOf(rows))
    drop(built, idOf(1), built.area().y + built.area().height)
    expect(groupsOf(built).find((one) => one.id === idOf(1))?.parentTaskGroupId).toBe('parent')
    expect(shownIds(built)).toContain(idOf(1))
  })
})

describe('HF-15 -- the view follows a task group that lands out of sight', () => {
  for (const [name, settings] of [
    ['a stored place', {}],
    ['an automatic place', { scrollPosition: { type: 'automatic' } }],
  ] as const) {
    // Spec: HF-15, S-78, S-176, UN-4
    it(`SCN-1041 Given ${name}, When a task group is dropped above every row, Then it stands at the top edge, and one undo takes the move back`, () => {
      const built = shell(documentOf(flatRows.slice(0, 8), settings))
      drop(built, idOf(3), built.area().y + 1)
      expect(childrenOf(built)[0]).toBe(idOf(3))
      expect(shownIds(built)[0]).toBe(idOf(3))
      expect(placeOf(built)).toMatchObject({ type: 'fixed', topEdgeTaskGroupId: idOf(3), topEdgeTaskGroupOffsetPercent: 0 })
      built.send(key('Z', { isCtrlPressed: true }))
      expect(childrenOf(built)).toEqual(flatRows.slice(0, 8).map((one) => one.id))
    })
  }

  // Spec: HF-15
  it('Given the gap stays in view, When a task group is dropped there, Then the place is not written', () => {
    const built = shell(documentOf(flatRows))
    const before = placeOf(built)
    drop(built, idOf(4), built.stripPoint(idOf(1)).y + 4)
    expect(childrenOf(built).indexOf(idOf(4))).toBe(2)
    expect(placeOf(built)).toEqual(before)
  })

  // Spec: HF-15, HM-6
  it('Given a folded task group, When a task group is dropped into it, Then the place is not written', () => {
    const rows: readonly TaskGroupSeed[] = [...flatRows.slice(0, 3), { id: 'folded', parentId: null }, { id: 'inner', parentId: 'folded', showMode: 'hiddenUntilZoomIn' }]
    const built = shell(documentOf(rows))
    const before = placeOf(built)
    const folded = bandOf(built, 'folded')
    drop(built, idOf(1), folded.y + folded.height - 2, S_37)
    expect(childrenOf(built, 'folded')).toEqual(['inner', idOf(1)])
    expect(shownIds(built)).not.toContain(idOf(1))
    expect(placeOf(built)?.type).toBe('fixed')
    expect(placeOf(built)).toEqual(before)
  })
})
