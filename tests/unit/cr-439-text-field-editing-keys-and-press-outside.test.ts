// File: cr-439-text-field-editing-keys-and-press-outside.test: Pins what the spec asks of editing a text field the DOM surface draws (CR-439).

import { describe, expect, it } from 'vitest'

import type {
  PropertiesPanel,
  PropertyControl,
  ScreenSurface,
  ScreenView,
} from '../../src/adapter/screen-renderer/screen-renderer'
import {
  domScreenSurface,
  type ScreenTheme,
  type WindowReaders,
} from '../../src/framework/dom-screen-surface/dom-screen-surface'
import {
  descendants,
  FakeElement,
  oneByRole,
  stage,
  wiringOf,
  type FakeEvent,
  type Stage,
} from '../fixtures/fake-browser'
import { textEntryStandsOpen } from '../fixtures/field-edit-phase-changes'
import { bare, specTable, unbroken } from '../contract/spec-table'

function rowOf(table: string, id: string) {
  const found = specTable(table).rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table} has no row ${id}`)
  return found
}

const rowText = (table: string, id: string): string => unbroken(rowOf(table, id).cells.join(' '))

const SK_19_SETTLES = '出ている通知が無い間、 `Enter` を押したとき、`GRS` は、その場の編集（名称・担当名・タスクグループ名・文書名・プロパティの入力）を確定すること。'
const IN_4_RESTORE = '`Esc` でその場の編集を取り消したとき、`GRS` は、編集を始める前の値へ戻すこと。'
const IN_4_NO_WRITE = '`Esc` でその場の編集を取り消したとき、`GRS` は、書きかけの文字を文書へ書かないこと（`FR-031`）。'
const IN_6_PRESS_OUTSIDE =
  '確定していないその場の編集がある間、人がその入力欄の外でポインターを押したとき、`GRS` は、その編集を取り消さずに確定すること'
const IN_6_SAME_VALUE = '`GRS` は、始めた値と同じ値を書かないこと'
const IN_5A_UNSETTLED = '文字入力を確定していない間、`GRS` は、単文字キーと `Delete` / `Backspace` をショートカットとして効かせないこと'

const PROPERTIES_PANEL = bare(rowOf('T-103', 'U-25').by['確定名（英）'] ?? '')
const TASK_GROUP_PANEL = bare(rowOf('T-103', 'U-22').by['確定名（英）'] ?? '')
const SK_19_KEY = bare(rowOf('T-036', 'SK-19').by['割当'] ?? '')
const ESC_KEY = 'Escape'

const THEME: ScreenTheme = { preference: 'light', hue: 214 }
const STARTED_WITH = 'Kick-off'

const PANEL: PropertiesPanel = {
  showing: 'selection',
  isSubjectGone: false,
  commands: [],
  fields: [
    {
      row: 'PR-1',
      name: 'Name label',
      text: STARTED_WITH,
      isEditable: true,
      controls: [
        {
          key: { holder: 'task', uid: 1, column: 'name' },
          kind: 'text',
          text: STARTED_WITH,
          choices: null,
          min: null,
          max: null,
          widthInFontSizes: 8,
        } as unknown as PropertyControl,
      ],
    },
  ],
}

const VIEW: ScreenView = {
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
  propertiesPanel: PANEL,
  commandPalette: null,
  openModal: null,
  notifications: [],
  confirmation: null,
  tooltips: [],
}

function raise(built: Stage, node: FakeElement, type: string, extra: Record<string, unknown> = {}): FakeEvent {
  const event = {
    type,
    key: '',
    isComposing: false,
    shiftKey: false,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    button: 0,
    target: node,
    currentTarget: null,
    relatedTarget: null,
    defaultPrevented: false,
    preventDefault(): void {
      ;(this as { defaultPrevented: boolean }).defaultPrevented = true
    },
    stopPropagation(): void {},
    ...extra,
  } as unknown as FakeEvent
  let at: FakeElement | null = node
  while (at !== null) {
    for (const one of [...built.world.registrations]) {
      if (one.node === at && one.type === type) {
        ;(event as { currentTarget: FakeElement | null }).currentTarget = at
        one.listener(event)
      }
    }
    at = at.parentNode
  }
  return event
}

interface Editing {
  readonly built: Stage
  readonly surface: ScreenSurface
  readonly entry: FakeElement
  readonly takeBackTextEntry: () => boolean
}

function typing(text: string): Editing {
  const built = stage({ 'App Header': 37 })
  let readers: WindowReaders | null = null
  const surface = domScreenSurface({ ...wiringOf(built, THEME), holdWindowReaders: (held) => (readers = held) })
  surface.showScreenView(VIEW)
  const panel = oneByRole(built.root(), PROPERTIES_PANEL)
  const entry = descendants(panel).find(
    (one) => (one.tagName === 'INPUT' || one.tagName === 'TEXTAREA') && one.getAttribute('data-field-row') === 'PR-1',
  ) as FakeElement
  expect(entry, 'the panel drew no entry for PR-1').toBeDefined()
  entry.focus()
  raise(built, entry, 'focusin')
  entry.value = text
  raise(built, entry, 'input')
  return { built, surface, entry, takeBackTextEntry: (): boolean => (readers as WindowReaders | null)?.takeBackTextEntry() === true }
}

function pressOutside({ built, entry }: Editing): void {
  const outside = oneByRole(built.root(), TASK_GROUP_PANEL)
  raise(built, outside, 'pointerdown')
  raise(built, outside, 'mousedown')
  entry.blur()
  raise(built, entry, 'change')
  raise(built, entry, 'focusout', { relatedTarget: null })
  raise(built, entry, 'blur', { relatedTarget: null })
}

// Spec: SK-19, IN-4, IN-6, IN-5a, T-036
describe('CR-439 text-field editing -- the clauses still stand', () => {
  it('SK-19, IN-4, IN-6 and IN-5a still say what these cases test', () => {
    expect(rowText('T-036', 'SK-19')).toContain(SK_19_SETTLES)
    expect(rowText('T-028', 'IN-4')).toContain(IN_4_RESTORE)
    expect(rowText('T-028', 'IN-4')).toContain(IN_4_NO_WRITE)
    expect(rowText('T-028', 'IN-6')).toContain(IN_6_PRESS_OUTSIDE)
    expect(rowText('T-028', 'IN-6')).toContain(IN_6_SAME_VALUE)
    expect(rowText('T-028', 'IN-5a')).toContain(IN_5A_UNSETTLED)
    expect(SK_19_KEY).toBe('Enter')
  })
})

// Spec: IN-5a, IN-4
describe('IN-5a -- 文字入力を確定していない間 (the state the surface answers)', () => {
  it('a field being typed in stands unsettled; a drawn panel nobody touched does not', () => {
    const idle = stage({ 'App Header': 37 })
    const idleSurface = domScreenSurface(wiringOf(idle, THEME))
    idleSurface.showScreenView(VIEW)
    expect(textEntryStandsOpen(idleSurface)).toBe(false)

    const { surface } = typing('Kick-off meeting')
    expect(textEntryStandsOpen(surface)).toBe(true)
  })

  it('IN-4 書きかけの文字 -- nothing is handed back while the text stands unsettled', () => {
    const { surface } = typing('Kick-off meeting')
    expect(surface.readFieldCommit()).toBeNull()
  })
})

// Spec: SK-19
describe('SK-19 -- その場の編集を確定する', () => {
  it('Enter settles the field: the value comes back, and the field no longer stands unsettled', () => {
    const editing = typing('Kick-off meeting')
    raise(editing.built, editing.entry, 'keydown', { key: SK_19_KEY })
    const commit = editing.surface.readFieldCommit()
    expect(commit?.row).toBe('PR-1')
    expect(commit?.text).toBe('Kick-off meeting')
    expect(textEntryStandsOpen(editing.surface)).toBe(false)
  })
})

// Spec: IN-4
describe('IN-4 -- Esc cancels the edit in place', () => {
  it('IN-4 取り消したときは、編集を始める前の値へ戻すこと（MUST） / 書きかけの文字を文書へ書いてはならない', () => {
    const editing = typing('Half typed')
    expect(editing.takeBackTextEntry(), 'the rung found the focused field').toBe(true)
    expect(editing.surface.readFieldCommit()).toBeNull()
    expect(editing.entry.value).toBe(STARTED_WITH)
  })

  it('IN-4 -- after the field rung no unsettled edit is left, nothing is handed back, and the focus is in the panel', () => {
    const editing = typing('Half typed')
    editing.takeBackTextEntry()
    expect(textEntryStandsOpen(editing.surface)).toBe(false)
    expect(editing.surface.readFieldCommit()).toBeNull()
    expect(editing.entry.value).toBe(STARTED_WITH)
    expect(editing.built.world.activeElement).toBe(oneByRole(editing.built.root(), PROPERTIES_PANEL))
  })

  it('IN-4 -- a press outside after the Esc writes nothing either', () => {
    const editing = typing('Half typed')
    editing.takeBackTextEntry()
    pressOutside(editing)
    expect(editing.surface.readFieldCommit()).toBeNull()
  })

  // Why: IF-9 MUST NOT -- the surface does not decide Esc by itself; only the rung's ask takes the field back.
  it('IF-9 -- an Esc keydown on the field alone takes nothing back', () => {
    const editing = typing('Half typed')
    raise(editing.built, editing.entry, 'keydown', { key: ESC_KEY })
    raise(editing.built, editing.entry, 'keyup', { key: ESC_KEY })
    expect(editing.entry.value).toBe('Half typed')
    expect(editing.built.world.activeElement).toBe(editing.entry)
  })
})

// Spec: IN-6, SK-19
describe('IN-6 -- a press outside the field settles it', () => {
  it('IN-6 その入力欄の外でポインターを押したら、その編集を確定すること（MUST）', () => {
    const editing = typing('Kick-off meeting')
    pressOutside(editing)
    const commit = editing.surface.readFieldCommit()
    expect(commit?.row).toBe('PR-1')
    expect(commit?.text).toBe('Kick-off meeting')
    expect(textEntryStandsOpen(editing.surface)).toBe(false)
  })

  it('IN-6 始めた値と同じ値を書いてはならない（MUST NOT） -- by a press outside', () => {
    const editing = typing(STARTED_WITH)
    pressOutside(editing)
    expect(editing.surface.readFieldCommit()).toBeNull()
  })

  it('IN-6 始めた値と同じ値を書いてはならない（MUST NOT） -- by SK-19', () => {
    const editing = typing(STARTED_WITH)
    raise(editing.built, editing.entry, 'keydown', { key: SK_19_KEY })
    expect(editing.surface.readFieldCommit()).toBeNull()
  })

  it('IN-6 押下そのものの働きを止めてはならない（MUST NOT） -- the press outside is not swallowed', () => {
    const editing = typing('Kick-off meeting')
    const outside = oneByRole(editing.built.root(), TASK_GROUP_PANEL)
    const press = raise(editing.built, outside, 'pointerdown')
    expect(press.defaultPrevented).toBe(false)
  })
})
