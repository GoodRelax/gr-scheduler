// File: t-387-undo-steps-rows.test: Table T-387 (FR-031): what makes no undo step, read from docs/spec only and pressed on the shell bench.

import { afterEach, describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import type { ScreenPart } from '../../src/adapter/screen-renderer/screen-renderer'
import { pointerOf, rowOf, shell, taskGroupDocument, taskOf, TEMPLATE, type ShellBench } from './cr-541-stage'

const benches: ShellBench[] = []
afterEach(() => {
  for (const one of benches.splice(0)) one.restore()
})

// Spec: IC-5, IC-14
const UNDO = rowOf('T-109', 'IC-5').id
const VERTICAL_SHRINK = rowOf('T-109', 'IC-14').id

const benchOf = (): ShellBench => {
  const built = shell(
    taskGroupDocument([{ id: 'g1', parentId: null }, { id: 'g1a', parentId: 'g1' }, { id: 'g2', parentId: null }], {}, {
      tasks: [taskOf(1, { grs: { taskGroupId: 'g1' } }), taskOf(2, { grs: { taskGroupId: 'g1a' } }), taskOf(3, { grs: { taskGroupId: 'g2' } })],
    }),
  )
  benches.push(built)
  return built
}
const isUndoOffered = (built: ShellBench): boolean =>
  built.last().appHeaderItems.commands.find((one) => (one as { icon?: string }).icon === UNDO)?.isEnabled === true
const press = (built: ShellBench, entry: string): void => {
  built.aim({ part: 'App Header', entry, format: null, taskGroupId: null, resourceUid: null, dividerPanel: null, notificationDismissKey: null } as ScreenPart)
  built.click(80, 30)
  built.aim(null)
}
const selected = (built: ShellBench): number =>
  (installAgentApi({ ...built.loop.agentApiSeams(), writerName: 't-387', schemaVersion: TEMPLATE.grsJsonVersion } as never).readSelection() as unknown as { selectedItems: unknown[] }).selectedItems.length

describe('T-387 -- a drag that does not change the document makes no step', () => {
  // Spec: IMPS-218
  it('IMPS-218: a range selection (SL-3) from an empty place leaves the history empty', () => {
    const built = benchOf()
    const before = JSON.stringify(built.loop.document())
    const area = built.loop.current()?.regions.taskGroupLanes as { x: number; y: number; width: number; height: number }
    const from = { x: area.x + area.width - 20, y: area.y + area.height - 20 }
    const to = { x: area.x + 2, y: area.y + 2 }
    built.send(pointerOf('down', from.x, from.y))
    for (let step = 1; step <= 6; step += 1) built.send(pointerOf('move', from.x + ((to.x - from.x) * step) / 6, from.y + ((to.y - from.y) * step) / 6))
    built.send(pointerOf('up', to.x, to.y))
    expect(selected(built), 'premise: the rectangle took the tasks').toBeGreaterThan(0)
    expect(JSON.stringify(built.loop.document())).toBe(before)
    expect(isUndoOffered(built)).toBe(false)
  })
})

describe('T-387 -- the shrinking end writes nothing', () => {
  // Spec: IMPS-223
  it('IMPS-223: once the vertical shrink is at its end, a further press writes nothing -- the held document is the same one', () => {
    const built = benchOf()
    const first = JSON.stringify(built.loop.document().documentSettings)
    let previous = first
    for (let pressed = 0; pressed < 60; pressed += 1) {
      press(built, VERTICAL_SHRINK)
      const now = JSON.stringify(built.loop.document().documentSettings)
      if (now === previous) break
      previous = now
    }
    expect(previous, 'premise: the presses before the end wrote the vertical zoom').not.toBe(first)
    const atTheEnd = built.loop.document()
    press(built, VERTICAL_SHRINK)
    press(built, VERTICAL_SHRINK)
    expect(built.loop.document() === atTheEnd, 'no write replaced the document').toBe(true)
    expect(isUndoOffered(built), 'nor left a step').toBe(false)
  })
})
