// File: hf-15-a-carry-scrolls-a-view-with-no-stored-place.contract.test: a task group carried in a document whose scroll position is automatic lands with no refusal told, and the edges send the panel as they do in a placed one (HF-15, OP-10, FR-087).

import { afterEach, describe, expect, it, vi } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import { taskGroupDocument } from '../unit/cr-541-stage'
import { idOf, key, shell, type Shell } from './cr-772-shell-stage'

const realRaf = (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame
afterEach(() => {
  vi.restoreAllMocks()
  if (realRaf === undefined) delete (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame
  else (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame = realRaf
})

const FEW = 6
// Why: more rows than the fit can shrink into the window, so the panel has somewhere to go.
const MANY = 90

const unplacedDocument = (count: number): Document =>
  taskGroupDocument(
    Array.from({ length: count }, (_one, at) => ({ id: idOf(at), parentId: null })),
    { scrollPosition: { type: 'automatic' } },
  ) as unknown as Document

const clockAt = (ms: number): void => void vi.spyOn(performance, 'now').mockReturnValue(ms)
const settingsOf = (built: Shell) => built.loop.document().documentSettings
const reasonsTold = (built: Shell): readonly unknown[] =>
  built.views().flatMap((view) => view.notifications.flatMap((one) => one.raisedNotifications.map((raised) => raised.reason)))
const firstShown = (built: Shell): string | undefined => built.lastView().taskGroupPanel?.titles[0]?.taskGroupId
const rootsOf = (built: Shell): readonly string[] =>
  [...(built.loop.document().scheduleData.taskGroups ?? [])].sort((a, b) => (a.siblingIndex ?? 0) - (b.siblingIndex ?? 0)).map((one) => one.id)
const drawnPxPerDay = (built: Shell): number | undefined => built.loop.current()?.layout.pxPerDay

function carryTo(built: Shell, id: string, y: number): { readonly x: number; readonly y: number } {
  const at = built.press(id)
  clockAt(1000)
  built.move(at.x + 2, y)
  clockAt(1500)
  built.move(at.x + 2, y)
  return { x: at.x + 2, y }
}

describe('HF-15, OP-10 -- a carry in a document whose scroll position is automatic', () => {
  // Spec: HF-15, OP-10
  it('Given every row is in view, When a task group is carried past the top edge and dropped under the first one, Then it lands, no refusal is told and the place stays automatic', () => {
    const built = shell(unplacedDocument(FEW))
    const first = built.stripPoint(idOf(0))
    carryTo(built, idOf(3), built.area().y + 1)
    built.move(first.x + 2, first.y + 4)
    built.release(first.x + 2, first.y + 4)
    expect(rootsOf(built).slice(0, 2)).toEqual([idOf(0), idOf(3)])
    expect(reasonsTold(built)).toEqual([])
    expect(settingsOf(built)?.scrollPosition).toEqual({ type: 'automatic' })
  })

  // Spec: HF-15, S-597, S-598, OP-10
  it('Given rows below the window, When the carry is held at the bottom edge and let go, Then the panel turns and the release writes the place and zoom drawn', () => {
    const built = shell(unplacedDocument(MANY))
    const pxPerDay = drawnPxPerDay(built)
    expect(firstShown(built)).toBe(idOf(0))
    const at = carryTo(built, idOf(2), built.area().y + built.area().height - 2)
    const shown = firstShown(built)
    expect(shown).not.toBe(idOf(0))
    expect(settingsOf(built)?.scrollPosition).toEqual({ type: 'automatic' })
    expect(drawnPxPerDay(built)).toBe(pxPerDay)
    const middle = built.area().y + built.area().height / 2
    built.move(at.x, middle)
    built.release(at.x, middle)
    expect(reasonsTold(built)).toEqual([])
    expect(settingsOf(built)?.scrollPosition).toMatchObject({ type: 'fixed', topEdgeTaskGroupId: shown, leftEdgeDay: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) })
    expect(firstShown(built)).toBe(shown)
    expect(drawnPxPerDay(built)).toBe(pxPerDay)
  })

  // Spec: HF-15, IN-4
  it('Given the carry has turned the panel, When Esc is pressed, Then the panel goes back and nothing is written', () => {
    const built = shell(unplacedDocument(MANY))
    carryTo(built, idOf(2), built.area().y + built.area().height - 2)
    expect(firstShown(built)).not.toBe(idOf(0))
    built.send(key('Esc'))
    expect(firstShown(built)).toBe(idOf(0))
    expect(settingsOf(built)?.scrollPosition).toEqual({ type: 'automatic' })
    expect(reasonsTold(built)).toEqual([])
  })
})
