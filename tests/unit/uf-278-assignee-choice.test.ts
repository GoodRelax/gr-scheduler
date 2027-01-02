// File: uf-278-assignee-choice.test: UF-278: the Properties Panel's assignee field -- one closed field, and a list of the people with a filter (AS-5).

import { describe, expect, it } from 'vitest'

import type { AssigneeCandidate, AssigneeCombo, PropertyControl } from '../../src/adapter/screen-renderer/screen-renderer'
import { assigneeDropdownElements, pressHeldButton } from '../../src/framework/dom-screen-surface/assignee-choice-drawing'
import { fieldMarksOf, type FieldMarks } from '../../src/framework/dom-screen-surface/field-editing'
import { selfAndDescendants, stage, styleMap, type FakeElement, type FakeEvent, type Stage } from '../fixtures/fake-browser'

const ROW = 'PR-16'

const PEOPLE = [
  { uid: 1, name: 'Alpha', word: 'Alpha' },
  { uid: 2, name: 'Bravo', word: 'Bravo' },
  { uid: 3, name: 'Charlie', word: 'Charlie' },
]

const comboOf = (seated: readonly number[]): AssigneeCombo => ({
  people: PEOPLE,
  addWord: 'Add',
  sortEntries: [],
  checkEntries: [],
  seated,
  fieldWord: 'Alpha, Charlie',
  candidatesOf: (typed: string): readonly AssigneeCandidate[] => [
    ...PEOPLE.filter((one) => one.name.startsWith(typed)).map((one) => ({ pick: 'candidate' as const, value: String(one.uid), word: one.word })),
    ...(typed === '' || PEOPLE.some((one) => one.name === typed) ? [] : [{ pick: 'add' as const, value: typed, word: `Add ${typed}` }]),
  ],
})

let nextTask = 100

// Why: the open list is remembered per field across redraws, so every case draws a field of its own.
function controlOf(seated: readonly number[]): PropertyControl {
  nextTask += 1
  const assignee = comboOf(seated)
  return { key: { holder: 'assignment', taskUid: nextTask, resourceUid: null }, kind: 'choice', text: '', choices: null, min: null, max: null, widthInFontSizes: 10, assignee } as unknown as PropertyControl
}

interface Drawn {
  readonly built: Stage
  readonly control: PropertyControl
  readonly marks: FieldMarks
  readonly typed: Map<string, unknown>
  readonly field: FakeElement
}

function drawn(seated: readonly number[]): Drawn {
  const built = stage()
  const control = controlOf(seated)
  const marks = fieldMarksOf()
  const typed = new Map<string, unknown>()
  const combo = control.assignee
  if (combo === undefined) throw new Error('no assignee combo')
  const [field] = assigneeDropdownElements(built.host, ROW, control, combo, typed as never, marks)
  if (field === undefined) throw new Error('no field drawn')
  const fake = field as unknown as FakeElement
  built.mount.append(fake)
  return { built, control, marks, typed, field: fake }
}

const fire = (built: Stage, node: FakeElement, type: string): void => {
  const event = { type, target: node, preventDefault: (): void => undefined, stopPropagation: (): void => undefined } as unknown as FakeEvent
  for (const one of [...built.world.registrations]) if (one.node === node && one.type === type) one.listener(event)
}

const shownOf = (one: Drawn): FakeElement => {
  const shown = one.field.children[0]
  if (shown === undefined) throw new Error('no closed field')
  return shown
}

const listOf = (one: Drawn): FakeElement | undefined => selfAndDescendants(one.field).find((node) => node.getAttribute('data-assignee-list') !== null)

const itemsOf = (one: Drawn): FakeElement[] =>
  selfAndDescendants(one.field).filter((node) => node.getAttribute('data-assignee-person') !== null || node.getAttribute('data-assignee-add') !== null)

const checkOf = (item: FakeElement): boolean => (item.children[0] as unknown as { checked?: boolean }).checked === true

// Spec: UF-278, AS-5, PR-16
describe('assigneeDropdownElements', () => {
  it('AS-5: draws one closed field showing the assignees, a hidden carrier for the row, and no list', () => {
    const one = drawn([1, 3])
    const shown = shownOf(one)
    const carrier = one.field.children[1]
    expect(one.field.getAttribute('data-assignee-field')).toBe(ROW)
    expect(shown.tagName).toBe('BUTTON')
    expect(shown.textContent).toBe('Alpha, Charlie▾')
    expect(carrier?.tagName).toBe('BUTTON')
    expect(carrier?.getAttribute('data-field-row')).toBe(ROW)
    expect(carrier === undefined ? null : styleMap(carrier).get('display')).toBe('none')
    expect(listOf(one)).toBeUndefined()
  })

  it('AS-5: a press on the field opens the list, one checked row for each seated person, and a second press closes it', () => {
    const one = drawn([1, 3])
    fire(one.built, shownOf(one), 'click')
    expect(listOf(one)?.getAttribute('data-assignee-list')).toBe(ROW)
    expect(itemsOf(one).map((item) => [item.getAttribute('data-assignee-person'), item.textContent, checkOf(item)])).toEqual([
      ['1', 'Alpha', true],
      ['2', 'Bravo', false],
      ['3', 'Charlie', true],
    ])
    expect(selfAndDescendants(one.field).filter((node) => node.getAttribute('data-assignee-filter') === ROW)).toHaveLength(1)
    fire(one.built, shownOf(one), 'click')
    expect(listOf(one)).toBeUndefined()
  })

  it('IMPS-2370: a click alone writes nothing, and the press the input source hands over writes once', () => {
    const one = drawn([])
    fire(one.built, shownOf(one), 'click')
    const raised: string[] = []
    Object.defineProperty(one.field.children[1] as FakeElement, 'dispatchEvent', { value: (event: Event): boolean => raised.push(event.type) > 0 })
    Object.defineProperty(one.typed.get(ROW) as FakeElement, 'ownerDocument', { get: () => ({ activeElement: null }) })
    const item = itemsOf(one)[1] as FakeElement
    fire(one.built, item, 'click')
    expect(raised).toEqual([])
    expect(pressHeldButton(item as unknown as HTMLElement)).toBe(true)
    expect(raised).toEqual(['change'])
    expect(pressHeldButton(shownOf(one) as unknown as HTMLElement)).toBe(false)
    fire(one.built, shownOf(one), 'click')
  })

  it('AS-1: the row\'s typed entry is the filter, and focusing it opens the list first', () => {
    const one = drawn([])
    const filter = one.typed.get(ROW) as FakeElement | undefined
    expect(filter?.getAttribute('data-assignee-filter')).toBe(ROW)
    ;(filter as unknown as { focus: () => void }).focus()
    expect(listOf(one)).not.toBeUndefined()
    expect(one.built.world.activeElement).toBe(filter)
    fire(one.built, shownOf(one), 'click')
  })

  it('AS-7: a press on an unseated person sends that person through the carrier as a new seat', () => {
    const one = drawn([1])
    fire(one.built, shownOf(one), 'click')
    const carrier = one.field.children[1] as FakeElement
    const raised: string[] = []
    Object.defineProperty(carrier, 'dispatchEvent', { value: (event: Event): boolean => raised.push(`${event.type}:${String(event.bubbles)}`) > 0 })
    const filter = one.typed.get(ROW) as FakeElement
    Object.defineProperty(filter, 'ownerDocument', { get: () => ({ activeElement: null }) })
    const bravo = itemsOf(one).find((item) => item.getAttribute('data-assignee-person') === '2') as FakeElement
    fire(one.built, bravo, 'pointerdown')
    expect(carrier.value).toBe('2')
    expect(raised).toEqual(['change:true'])
    expect(one.marks.controlPicks.get(carrier as unknown as Element)).toBe('candidate')
    expect(one.marks.controlKeys.get(carrier)).toEqual({ row: ROW, key: { ...(one.control.key as object), resourceUid: null } })
    fire(one.built, shownOf(one), 'click')
  })

  it('AS-7: a press on a seated person sends the unassigning token for that person\'s seat', () => {
    const one = drawn([1])
    fire(one.built, shownOf(one), 'click')
    const carrier = one.field.children[1] as FakeElement
    Object.defineProperty(carrier, 'dispatchEvent', { value: (): boolean => true })
    Object.defineProperty(one.typed.get(ROW) as FakeElement, 'ownerDocument', { get: () => ({ activeElement: null }) })
    const alpha = itemsOf(one).find((item) => item.getAttribute('data-assignee-person') === '1') as FakeElement
    fire(one.built, alpha, 'pointerdown')
    expect(carrier.value).toBe('-')
    expect(one.marks.controlKeys.get(carrier)?.key).toEqual({ ...(one.control.key as object), resourceUid: 1 })
    fire(one.built, shownOf(one), 'click')
  })

  it('AS-10: typing a name no one has lists only the row that adds it', () => {
    const one = drawn([])
    fire(one.built, shownOf(one), 'click')
    const filter = one.typed.get(ROW) as FakeElement
    filter.value = 'Delta'
    fire(one.built, filter, 'input')
    expect(itemsOf(one).map((item) => [item.getAttribute('data-assignee-add'), item.textContent])).toEqual([['Delta', 'Add Delta']])
    fire(one.built, shownOf(one), 'click')
  })

  it('AS-5: a press outside the open field closes the list', () => {
    const one = drawn([])
    fire(one.built, shownOf(one), 'click')
    const outside = one.built.host.createElement('div') as unknown as FakeElement
    for (const listener of (one.built.hostListeners ?? []).filter((each) => each.type === 'pointerdown')) {
      listener.listener({ type: 'pointerdown', target: outside } as unknown as FakeEvent)
    }
    expect(listOf(one)).toBeUndefined()
  })
})
