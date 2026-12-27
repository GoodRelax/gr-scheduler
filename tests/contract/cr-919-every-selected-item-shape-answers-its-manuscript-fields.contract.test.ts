// File: cr-919-every-selected-item-shape-answers-its-manuscript-fields.contract.test: CR-919: readSelection answers every shape of SelectedItem in the fields table T-400 gives it.

import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { agentApiMembers, type AgentApiWiring } from '../../src/adapter/agent-api-endpoint/agent-api-members'
import { selectionAnswerOf } from '../../src/adapter/agent-api-endpoint/selection-answer'
import type { ItemRef } from '../../src/entity/document-model/selection/selection'
import { emptyChangeWatchers } from '../../src/use-case/notify-change-watchers/notify-change-watchers'

type Loose = Record<string, unknown>

const MANUSCRIPT = JSON.parse(readFileSync('docs/spec/_source/agent-api-members.json', 'utf8')) as unknown
const AV_39 = JSON.stringify(MANUSCRIPT).match(/"id":"AV-39".*?"name":"selectedItems".*?"ja":"([^"]*)"/)?.[1] ?? ''

const HELD: readonly (readonly [ItemRef, Loose])[] = [
  [{ kind: 'task', uid: 7 }, { type: 'task', taskUid: 7 }],
  [{ kind: 'dependency', successorUid: 9, ordinal: 1 }, { type: 'dependency', successorUid: 9, index: 1 }],
  [{ kind: 'highlightBox', id: 'hb-1' }, { type: 'highlightBox', highlightBoxId: 'hb-1' }],
  [{ kind: 'commentBox', id: 'cb-1' }, { type: 'commentBox', commentBoxId: 'cb-1' }],
  [{ kind: 'statusLine' }, { type: 'statusLine' }],
  [{ kind: 'parentTaskLink', childUid: 4 }, { type: 'parentTaskLink', childTaskUid: 4 }],
]

const readSelectionOf = (items: readonly ItemRef[], isOrdered: boolean): Loose => {
  const wiring = { changeWatchers: emptyChangeWatchers(), source: { readSnapshot: () => ({ selection: { items, isOrdered } }) } }
  return agentApiMembers(wiring as unknown as AgentApiWiring).readSelection() as unknown as Loose
}

// Spec: AV-39, AM-5, SL-7b, UF-295
describe('each SelectedItem shape answers type and the fields AV-39 names for it', () => {
  it('premise: AV-39 names the six shapes and every field they carry', () => {
    for (const [, answer] of HELD) for (const word of Object.keys(answer).filter((key) => key !== 'type').concat(String(answer['type']))) {
      expect(AV_39, word).toContain(`\`${word}\``)
    }
    expect(HELD).toHaveLength(6)
  })

  it.each(HELD)('Given the screen holds %o, Then readSelection answers %o and nothing more', (item, answer) => {
    const read = readSelectionOf([item], true)
    expect(read['selectedItems']).toEqual([answer])
    expect(Object.keys((read['selectedItems'] as readonly Loose[])[0] ?? {}).sort()).toEqual(Object.keys(answer).sort())
  })

  it('all six together keep the screen order and say whether it is the order the person chose', () => {
    const items = HELD.map(([item]) => item)
    expect(readSelectionOf(items, false)).toEqual({ selectedItems: HELD.map(([, answer]) => answer), isInSelectionOrder: false })
    expect(selectionAnswerOf({ items, isOrdered: true })).toEqual({ selectedItems: HELD.map(([, answer]) => answer), isInSelectionOrder: true })
  })
})
