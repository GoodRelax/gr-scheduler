// File: cr-439-notices-and-confirmation.test: Pins what the spec asks of the notifications and the Confirmation the DOM surface draws (CR-439).

import { describe, expect, it } from 'vitest'

import type {
  Confirmation,
  Notification,
  ScreenPart,
  ScreenSurface,
  ScreenView,
} from '../../src/adapter/screen-renderer/screen-renderer'
import { reasonHeadMark } from '../../src/adapter/screen-renderer/notifications'
import {
  domScreenSurface,
  type ScreenTheme,
} from '../../src/framework/dom-screen-surface/dom-screen-surface'
import {
  descendants,
  FakeElement,
  inlineStyle,
  oneByRole,
  selfAndDescendants,
  stage,
  styleMap,
  wiringOf,
  type Stage,
} from '../fixtures/fake-browser'
import { bare, specTable, unbroken } from '../contract/spec-table'

if (!Object.getOwnPropertyDescriptor(FakeElement.prototype, 'parentElement')) {
  Object.defineProperty(FakeElement.prototype, 'parentElement', {
    get(this: FakeElement): FakeElement | null {
      return this.parentNode
    },
  })
}

function rowOf(table: string, id: string) {
  const found = specTable(table).rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table} has no row ${id}`)
  return found
}

const rowText = (table: string, id: string): string => unbroken(rowOf(table, id).cells.join(' '))
const englishName = (id: string): string => bare(rowOf('T-103', id).by['確定名（英）'] ?? '')

const NT_3_COUNT = '対象の**件数**を添えること'
// Spec: NT-5
const NT_5_TELL_APART = '`GRS` は、通知の頭に表 T-747 の印を置き、`NT-1` の拒否と区別すること。'
const NT_7_WORD_BUTTONS = '`GRS` は、答えの入口を、図形ではなく語のボタンとすること。'
const NT_7_BOLD_INITIAL = '`GRS` は、答えの入口の頭の 1 文字（`Y` と `N`）を太字にすること'
const NT_7_NAMES = '消えるもの・解かれるものがあるとき、`GRS` は、その名前を挙げること'
const NT_8_DISMISS = '`GRS` は、告げた通知を人がその場で消す入口を、その通知に置くこと'
const NT_8_NOT_ON_NT_7 = '`GRS` は、`NT-7` の確認に、通知を消す入口を置かないこと'
const NT_9_ONE_LINE = '`GRS` は、通知が示すものと `NT-8` の入口を、1 行に並べること。'
const NT_9_NUMBERED_STEPS =
  '次の手段が番号の付いた手順のとき（`RS-65`・`RS-100`）、`GRS` は、通知が示すものの下に、手順を 1 つ 1 行で並べること'
const NT_9_NO_CAP = '`GRS` は、通知ボックスの幅を中身に合わせて変えること —— 固定の幅や、画面に対する割合で頭打ちにすると'

const NOTIFICATION_AREA = englishName('U-57')
const CONFIRMATION = englishName('U-55')

const THEME: ScreenTheme = { preference: 'light', hue: 214 }

const notification = (over: Partial<Notification> = {}): Notification => ({
  manner: 'NT-1',
  mannerText: 'Not accepted',
  mark: '⛔',
  markName: 'Failed',
  text: 'The finish is before the start',
  nextSteps: ['Move the finish after the start'],
  affectedCount: 3,
  dismissText: 'OK',
  dismissKey: 'notification-1',
  raisedNotifications: [],
  ...over,
})

const CONFIRMATION_VIEW: Confirmation = {
  manner: 'NT-7',
  mannerText: 'Confirm',
  mark: '❓',
  markName: 'Confirmation',
  question: 'Delete these task groups?',
  text: 'Delete these task groups?',
  items: [
    { name: 'Task group alpha', isShownOnAnotherTaskGroup: false },
    { name: 'Task group beta', isShownOnAnotherTaskGroup: true },
  ],
  answers: [
    { answer: 'yes', text: 'Yes', isKeyAnswered: true },
    { answer: 'no', text: 'No', isKeyAnswered: true },
  ],
  shownOnAnotherTaskGroupMark: '*',
}

function viewWith(notifications: readonly Notification[], confirmation: Confirmation | null): ScreenView {
  return {
    language: 'ja',
    frame: { isFullScreen: false, taskGroupPanel: { x: 0, y: 0, width: 0, height: 0 }, dividers: [], scrollbars: [] },
    appHeaderItems: {
      documentTitle: null,
      openedFileName: null,
      fileSavedAt: null,
      fileSavedByteLength: null,
      fileNeverSavedText: '',
      commands: [],
      language: 'ja',
    },
    taskGroupPanel: { pinnedTitles: [], titles: [] },
    propertiesPanel: null,
    commandPalette: null,
    openModal: null,
    notifications,
    confirmation,
    tooltips: [],
  }
}

function drawn(notifications: readonly Notification[], confirmation: Confirmation | null = null): { built: Stage; surface: ScreenSurface } {
  const built = stage({ 'App Header': 37 })
  const surface = domScreenSurface(wiringOf(built, THEME))
  surface.showScreenView(viewWith(notifications, confirmation))
  return { built, surface }
}

function partOn(built: Stage, surface: ScreenSurface, node: FakeElement): ScreenPart | null {
  ;(built.host as unknown as { elementFromPoint: (x: number, y: number) => FakeElement }).elementFromPoint =
    () => node
  return surface.readScreenPartAt(1, 1)
}

function notificationBoxes(built: Stage): FakeElement[] {
  return oneByRole(built.root(), NOTIFICATION_AREA).children
}

const buttonsIn = (node: FakeElement): FakeElement[] =>
  descendants(node).filter((one) => one.tagName === 'BUTTON')

// Spec: NT-3, NT-5, NT-7, NT-8, NT-9, T-037
describe('CR-439 notifications and confirmation -- the clauses still stand', () => {
  it('NT-3, NT-5, NT-7, NT-8 and NT-9 still say what these cases test', () => {
    expect(rowText('T-037', 'NT-3')).toContain(NT_3_COUNT)
    expect(rowText('T-037', 'NT-5')).toContain(NT_5_TELL_APART)
    expect(rowText('T-037', 'NT-7')).toContain(NT_7_WORD_BUTTONS)
    expect(rowText('T-037', 'NT-7')).toContain(NT_7_BOLD_INITIAL)
    expect(rowText('T-037', 'NT-7')).toContain(NT_7_NAMES)
    expect(rowText('T-037', 'NT-8')).toContain(NT_8_DISMISS)
    expect(rowText('T-037', 'NT-8')).toContain(NT_8_NOT_ON_NT_7)
    expect(rowText('T-037', 'NT-9')).toContain(NT_9_ONE_LINE)
    expect(rowText('T-037', 'NT-9')).toContain(NT_9_NO_CAP)
    expect(rowText('T-037', 'NT-9')).toContain(NT_9_NUMBERED_STEPS)
  })
})

// Spec: U-57, NT-3, NT-8, NT-9, NT-5, NT-1, T-747, IMPS-2104
describe('notifications (U-57)', () => {
  it('one notification in the description, one box on the screen, carrying its text and next step', () => {
    const { built } = drawn([notification()])
    const boxes = notificationBoxes(built)
    expect(boxes).toHaveLength(1)
    expect(boxes[0]?.textContent).toContain('The finish is before the start')
    expect(boxes[0]?.textContent).toContain('Move the finish after the start')
  })

  it('NT-3 対象の件数を添えること -- the count the description carries is shown', () => {
    const { built } = drawn([notification({ affectedCount: 12 })])
    expect(notificationBoxes(built)[0]?.textContent).toMatch(/(^|\D)12(\D|$)/)
  })

  it('NT-8 人がその場で消せること -- each notification carries its own dismiss entrance, answering its key', () => {
    const { built, surface } = drawn([notification(), notification({ dismissKey: 'notification-2', text: 'Second' })])
    const answered = notificationBoxes(built).map((box) => {
      const buttons = buttonsIn(box)
      expect(buttons).toHaveLength(1)
      expect(buttons[0]?.textContent).toBe('OK')
      return partOn(built, surface, buttons[0] as FakeElement)?.notificationDismissKey
    })
    expect(answered.sort()).toEqual(['notification-1', 'notification-2'])
  })

  it('NT-9 1 行に並べること / 頭打ちにしてはならない -- the box is a row with no fixed or proportional width cap', () => {
    const { built } = drawn([notification()])
    const box = notificationBoxes(built)[0] as FakeElement
    const style = styleMap(box)
    expect(style.get('flex-direction') ?? 'row').not.toMatch(/column/)
    expect(style.get('display') ?? '').toMatch(/flex|inline/)
    for (const one of selfAndDescendants(box)) {
      const own = styleMap(one)
      expect(own.get('width'), inlineStyle(one)).toBeUndefined()
      expect(own.get('max-width'), inlineStyle(one)).toBeUndefined()
    }
    const button = buttonsIn(box)[0] as FakeElement
    expect(button.parentNode).toBe(box)
  })

  it(`NT-9 ${NT_9_NUMBERED_STEPS} -- numbered steps take a line of their own under the text and OK`, () => {
    const { built } = drawn([
      notification({ nextSteps: ['1. Give the AI the prompt.\n2. Save the JSON.'], affectedCount: 2 }),
      notification({ dismissKey: 'notification-2', nextSteps: ['Move the finish after the start'] }),
    ])
    const [numbered, plain] = notificationBoxes(built) as [FakeElement, FakeElement]
    expect(numbered.children.map((one) => one.textContent)).toEqual([
      '\u26d4The finish is before the start', '2', 'OK', '1. Give the AI the prompt.\n2. Save the JSON.',
    ])
    expect(styleMap(numbered).get('display')).toBe('grid')
    expect(styleMap(numbered.children[3] as FakeElement).get('grid-column')).toBe('1/-1')
    expect(styleMap(numbered.children[3] as FakeElement).get('white-space')).toBe('pre-line')
    expect(styleMap(plain).get('display')).toBe('flex')
    expect(plain.children.map((one) => one.textContent).slice(-2)).toEqual(['Move the finish after the start', 'OK'])
  })

  // Why: CR-915 (DFC-750) -- each notification carries the head mark the adapter gives its reason (table T-747), not a hand-set one.
  it('NT-5 NT-1 と見分けがつく形にすること（MUST） -- an accepted-with-caution notification does not look like a refusal', () => {
    const reasonIn = (manner: string): string =>
      specTable('T-233').rows.find((row) => bare(row.by['作法'] ?? '') === manner)?.id ?? ''
    const [refusedReason, cautionedReason] = [reasonIn('NT-1'), reasonIn('NT-5')]
    expect([refusedReason, cautionedReason].every((one) => one.length > 0), 'table T-233 has a reason told in NT-1 and in NT-5').toBe(true)
    const { built } = drawn([
      notification({ manner: 'NT-1', mannerText: 'Not accepted', dismissKey: 'a', ...reasonHeadMark(refusedReason, 'en') }),
      notification({ manner: 'NT-5', mannerText: 'Accepted, with a caution', dismissKey: 'b', ...reasonHeadMark(cautionedReason, 'en') }),
    ])
    const [refused, accepted] = notificationBoxes(built) as [FakeElement, FakeElement]
    const look = (box: FakeElement): string =>
      selfAndDescendants(box)
        .map((one) => `${one.tagName}{${inlineStyle(one)}}${one.childNodes.filter((c) => !(c instanceof FakeElement)).map((c) => (c as { data: string }).data).join('')}`)
        .join('|')
    expect(look(refused)).not.toBe(look(accepted))
  })
})

// Spec: U-55, NT-7, NT-8
describe('the Confirmation (U-55) -- NT-7', () => {
  it('NT-7 答えの入口は、図形ではなく語のボタンとすること -- two word buttons, no glyph, each answering its answer', () => {
    const { built, surface } = drawn([], CONFIRMATION_VIEW)
    const box = oneByRole(built.root(), CONFIRMATION)
    const buttons = buttonsIn(box)
    expect(buttons.map((one) => one.textContent)).toEqual(['Yes', 'No'])
    for (const one of buttons) expect(selfAndDescendants(one).some((each) => each.tagName === 'SVG')).toBe(false)
    expect(buttons.map((one) => partOn(built, surface, one)?.confirmationAnswer)).toEqual(['yes', 'no'])
  })

  it('NT-7 頭の 1 文字（Y と N）を太字にすること -- the initial alone is bold', () => {
    const { built } = drawn([], CONFIRMATION_VIEW)
    for (const button of buttonsIn(oneByRole(built.root(), CONFIRMATION))) {
      const initial = button.textContent.charAt(0)
      const bold = selfAndDescendants(button).filter(
        (one) =>
          one.tagName === 'B' ||
          one.tagName === 'STRONG' ||
          /bold|[6-9]00/.test(styleMap(one).get('font-weight') ?? ''),
      )
      expect(bold.map((one) => one.textContent)).toEqual([initial])
    }
  })

  it('NT-7 その名前を挙げること -- every item the question is about is named', () => {
    const { built } = drawn([], CONFIRMATION_VIEW)
    const text = oneByRole(built.root(), CONFIRMATION).textContent
    expect(text).toContain('Task group alpha')
    expect(text).toContain('Task group beta')
    expect(text).toContain('Delete these task groups?')
  })

  it('NT-8 NT-7 の確認に置いてはならない（MUST NOT） -- the confirmation carries no notification-dismiss entrance', () => {
    const { built, surface } = drawn([], CONFIRMATION_VIEW)
    for (const one of buttonsIn(oneByRole(built.root(), CONFIRMATION))) {
      expect(one.textContent).not.toBe('OK')
      expect(partOn(built, surface, one)?.notificationDismissKey ?? null).toBeNull()
    }
  })
})
