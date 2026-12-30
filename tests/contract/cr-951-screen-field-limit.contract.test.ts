// File: cr-951-screen-field-limit.contract.test: a screen field never takes more characters than its column holds (CR-951).

import { afterEach, describe, expect, it, vi } from 'vitest'

import { textLimitOf } from '../../src/adapter/screen-renderer/text-limits'
import { codePointCountOf, firstCharactersWithin } from '../../src/entity/document-model/document/document'
import { fieldEditingOf, fieldMarksOf } from '../../src/framework/dom-screen-surface/field-editing'
import { markTextLimit, type TextLimitTold } from '../../src/framework/dom-screen-surface/text-limit-guard'
import { shellStage } from './cr-610-file-flow-stage'

type Listener = (event: StandInEvent) => void

interface StandInEvent {
  readonly type: string
  readonly target: StandInField
  readonly inputType?: string
  readonly data?: string | null
  readonly isComposing?: boolean
  readonly clipboardData?: { getData: (type: string) => string }
  readonly dataTransfer?: { getData: (type: string) => string }
  defaultPrevented: boolean
  preventDefault: () => void
}

// Why: the members the guard reads of an input; no DOM library is installed for the unit tests.
class StandInField {
  constructor(readonly tagName = 'INPUT', private readonly host: StandInHost | null = null) {}
  value = ''
  selectionStart: number | null = null
  selectionEnd: number | null = null
  readonly attributes = new Map<string, string>()
  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null
  }
  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value)
  }
  setSelectionRange(start: number, end: number): void {
    this.selectionStart = start
    this.selectionEnd = end
  }
  dispatchEvent(): boolean {
    return true
  }
  focus(): void {
    if (this.host !== null) this.host.activeElement = this
  }
}

// Why: a browser types into the field that has the focus, wherever the event was aimed.
class StandInHost {
  activeElement: StandInField | null = null
  execCommand(command: string, _ui: boolean, text: string): boolean {
    const field = this.activeElement
    if (command !== 'insertText' || field === null) return false
    const start = field.selectionStart ?? field.value.length
    const end = field.selectionEnd ?? start
    field.value = field.value.slice(0, start) + text + field.value.slice(end)
    field.setSelectionRange(start + text.length, start + text.length)
    return true
  }
}

// Why: as a browser keeps it: a line break is LF in a text area and is taken out of a one-line field.
function asHeld(field: StandInField, text: string): string {
  return field.tagName === 'TEXTAREA' ? text.replace(/\r\n?/g, '\n') : text.replace(/[\r\n]/g, '')
}

function stage(host: StandInHost = new StandInHost()) {
  const listeners = new Map<string, Listener[]>()
  const drawnFields: StandInField[] = []
  const panel = {
    addEventListener: (type: string, listener: Listener) => listeners.set(type, [...(listeners.get(type) ?? []), listener]),
    querySelectorAll: () => drawnFields,
    contains: () => false,
  }
  const told: TextLimitTold[] = []
  const marks = fieldMarksOf()
  fieldEditingOf(host as never, panel as never, marks, {
    measure: { countOf: codePointCountOf, headWithin: firstCharactersWithin },
    tell: (one) => void told.push(one),
  })
  const fire = (event: Omit<StandInEvent, 'defaultPrevented' | 'preventDefault'>): StandInEvent => {
    const raised: StandInEvent = { ...event, defaultPrevented: false, preventDefault: () => void (raised.defaultPrevented = true) }
    for (const listener of listeners.get(event.type) ?? []) listener(raised)
    return raised
  }
  // Why: the host's own insertion, which happens only when no listener took the input.
  const hostInserts = (field: StandInField, text: string, event: StandInEvent): void => {
    if (event.defaultPrevented) return
    const held = asHeld(field, text)
    const start = field.selectionStart ?? field.value.length
    const end = field.selectionEnd ?? start
    field.value = field.value.slice(0, start) + held + field.value.slice(end)
    field.setSelectionRange(start + held.length, start + held.length)
  }
  const type = (field: StandInField, text: string): void =>
    hostInserts(field, text, fire({ type: 'beforeinput', target: field, inputType: 'insertText', data: text }))
  const paste = (field: StandInField, text: string): void =>
    hostInserts(field, text, fire({ type: 'paste', target: field, clipboardData: { getData: (kind) => (kind === 'text/plain' ? text : '') } }))
  const drop = (field: StandInField, text: string): StandInEvent =>
    fire({ type: 'drop', target: field, dataTransfer: { getData: (kind) => (kind === 'text/plain' ? text : '') } })
  // Why: a field the panel drew and marked, as properties-panel-drawing marks it.
  const drawnAs = (drawn: StandInField, row: string, key: Parameters<typeof textLimitOf>[0]): void => {
    drawnFields.push(drawn)
    marks.typedControls.add(drawn as never)
    marks.controlKeys.set(drawn as never, { row, key } as never)
  }
  return { told, fire, type, paste, drop, host, drawnAs }
}

function field(key: Parameters<typeof textLimitOf>[0], name: string, value = '', host: StandInHost | null = null): StandInField {
  const drawn = new StandInField(key.column === 'notes' ? 'TEXTAREA' : 'INPUT', host)
  markTextLimit(drawn as never, textLimitOf(key, name, key.column === 'notes'))
  drawn.value = value
  drawn.setSelectionRange(value.length, value.length)
  return drawn
}

const NAME_KEY = { holder: 'task', uid: 1, column: 'name' } as const
const NOTES_KEY = { holder: 'task', uid: 1, column: 'notes' } as const
const URL_KEY = { holder: 'task', uid: 1, column: 'hyperlinkAddress' } as const

// Spec: IMPS-2220, IMPS-2222
describe('the limit each screen field is drawn with comes from the one table', () => {
  it.each([
    [{ holder: 'task', uid: 1, column: 'name' }, 512],
    [{ holder: 'task', uid: 1, column: 'notes' }, 65535],
    [{ holder: 'task', uid: 1, column: 'grs.aiUsageNote' }, 1024],
    [{ holder: 'taskGroup', taskGroupId: 'g', column: 'name' }, 512],
    [{ holder: 'commentBox', id: 'c', column: 'text' }, 65535],
    [{ holder: 'project', column: 'name' }, 255],
    [{ holder: 'project', column: 'title' }, 512],
    [{ holder: 'assignment', taskUid: 1, resourceUid: null, column: 'resourceUid' }, 512],
    [{ holder: 'calendarDraft', column: 'name', index: 0 }, 512],
  ] as const)('%o holds up to %i characters', (key, limit) => {
    expect(textLimitOf(key as never, 'item')?.characterLimit).toBe(limit)
  })

  it('a field of no text column has no limit', () => {
    expect(textLimitOf({ holder: 'task', uid: 1, column: 'start' }, 'item')).toBeUndefined()
  })
})

// Spec: SCN-380, IMPS-2222
describe('SCN-380 -- the task name takes 512 characters and not the 513th', () => {
  it('takes 512, refuses one more, and tells it once in one edit', () => {
    const { told, type } = stage()
    const name = field(NAME_KEY, 'タスク名')
    for (let at = 0; at < 512; at += 1) type(name, 'あ')
    expect(codePointCountOf(name.value)).toBe(512)
    expect(told).toEqual([])
    type(name, 'い')
    expect(name.value).toBe('あ'.repeat(512))
    expect(told).toEqual([{ reason: 'RS-130', fieldName: 'タスク名', characterLimit: 512, leftOutCount: null }])
    type(name, 'う')
    expect(name.value).toBe('あ'.repeat(512))
    expect(told, 'IMPS-2222: once in one edit').toHaveLength(1)
  })

  it('judges a typed character by the length after the chosen characters are taken out', () => {
    const { told, type } = stage()
    const name = field(NAME_KEY, 'タスク名', 'あ'.repeat(512))
    name.setSelectionRange(0, 3)
    type(name, 'え')
    expect(codePointCountOf(name.value)).toBe(510)
    expect(told).toEqual([])
  })

  it('tells the limit again in the next edit of the field', () => {
    const { told, type, fire } = stage()
    const name = field(NAME_KEY, 'タスク名', 'あ'.repeat(512))
    type(name, 'い')
    fire({ type: 'focusin', target: name })
    type(name, 'う')
    expect(told).toHaveLength(2)
  })
})

// Spec: SCN-381, IMPS-2223
describe('SCN-381 -- a paste into the notes takes what fits and tells what it left out', () => {
  it('takes the head of 35 of a paste of 100 into notes of 65,500', () => {
    const { told, paste } = stage()
    const notes = field(NOTES_KEY, '備考', 'n'.repeat(65500))
    const pasted = `${'a'.repeat(35)}${'b'.repeat(65)}`
    paste(notes, pasted)
    expect(notes.value).toBe(`${'n'.repeat(65500)}${'a'.repeat(35)}`)
    expect(told).toEqual([{ reason: 'RS-131', fieldName: '備考', characterLimit: 65535, leftOutCount: 65 }])
  })

  it('lets a paste that fits go in as the host puts it', () => {
    const { told, paste } = stage()
    const notes = field(NOTES_KEY, '備考', 'n'.repeat(65435))
    paste(notes, 'p'.repeat(100))
    expect(codePointCountOf(notes.value)).toBe(65535)
    expect(told).toEqual([])
  })
})

// Spec: SCN-382, IMPS-2221
describe('SCN-382 -- a supplementary character and a line break are one character each', () => {
  it('takes an emoji and 511 more into the task name: 512 characters, 513 UTF-16 units', () => {
    const { told, paste } = stage()
    const name = field(NAME_KEY, 'タスク名')
    paste(name, `😀${'x'.repeat(511)}`)
    expect(codePointCountOf(name.value)).toBe(512)
    expect(name.value.length).toBe(513)
    expect(told).toEqual([])
  })

  it('takes 65,535 of a and line breaks into the notes', () => {
    const { told, paste } = stage()
    const notes = field(NOTES_KEY, '備考')
    paste(notes, 'a\n'.repeat(32767) + 'a')
    expect(codePointCountOf(notes.value)).toBe(65535)
    expect(told).toEqual([])
  })
})

// Spec: SCN-382, IMPS-2221, IMPS-2222
describe('SCN-382 -- a line break pasted as CRLF is one character, as the field holds it', () => {
  it('Given empty notes, When a and CRLF alternate to 65,535 characters held, Then all of them go in and nothing is told', () => {
    const { told, paste } = stage()
    const notes = field(NOTES_KEY, '備考')
    paste(notes, `${'a\r\n'.repeat(32767)}a`)
    expect(codePointCountOf(notes.value)).toBe(65535)
    expect(notes.value).not.toContain('\r')
    expect(told).toEqual([])
  })

  it('Given an empty task name, When 512 characters and a closing CRLF are pasted, Then 512 go in and nothing is told', () => {
    const { told, paste } = stage()
    const name = field(NAME_KEY, 'タスク名')
    paste(name, `${'c'.repeat(512)}\r\n`)
    expect(name.value).toBe('c'.repeat(512))
    expect(told).toEqual([])
  })

  it('Given notes 10 short of full, When 20 characters with CRLF breaks are pasted, Then the head of 10 held characters goes in', () => {
    const { told, paste } = stage()
    const notes = field(NOTES_KEY, '備考', 'n'.repeat(65525))
    paste(notes, 'ab\r\ncd\r\nef\r\ngh\r\nij\r\nkl')
    expect(notes.value).toBe(`${'n'.repeat(65525)}ab\ncd\nef\ng`)
    expect(told).toEqual([{ reason: 'RS-131', fieldName: '備考', characterLimit: 65535, leftOutCount: 7 }])
  })
})

// Spec: IMPS-2223
describe('IMPS-2223 -- a drop over the limit puts the head into the field it was dropped on', () => {
  it('Given focus in the notes, When 42 chosen characters are dropped on a task name of 505, Then the notes keep all 42 and the name takes 7', () => {
    const { told, drop, host } = stage()
    const notes = field(NOTES_KEY, '備考', `SOURCE-${'s'.repeat(35)}`, host)
    const name = field(NAME_KEY, 'タスク名', 'x'.repeat(505), host)
    notes.focus()
    notes.setSelectionRange(0, 42)
    const dropped = drop(name, notes.value)
    expect(dropped.defaultPrevented).toBe(true)
    expect(notes.value).toBe(`SOURCE-${'s'.repeat(35)}`)
    expect(name.value).toBe(`${'x'.repeat(505)}SOURCE-`)
    expect(told).toEqual([{ reason: 'RS-131', fieldName: 'タスク名', characterLimit: 512, leftOutCount: 35 }])
  })

  it('Given focus in the notes, When a text from outside is dropped on a full task name, Then the notes do not change', () => {
    const { drop, host } = stage()
    const notes = field(NOTES_KEY, '備考', 'NOTES-KEEP', host)
    const name = field(NAME_KEY, 'タスク名', 'x'.repeat(510), host)
    notes.focus()
    notes.setSelectionRange(0, 10)
    drop(name, 'DROPPED')
    expect(notes.value).toBe('NOTES-KEEP')
    expect(name.value).toBe(`${'x'.repeat(510)}DR`)
  })
})

// Spec: SCN-383, IMPS-2222
describe('SCN-383 -- composing characters are not cut; the committed text is', () => {
  it('cuts 設計書 to 設計 in a name of 510, and tells the one left out', () => {
    const { told, fire } = stage()
    const name = field(NAME_KEY, 'タスク名', 'x'.repeat(510))
    fire({ type: 'compositionstart', target: name })
    const composing = fire({ type: 'beforeinput', target: name, inputType: 'insertCompositionText', data: 'せっけいしょ', isComposing: true })
    expect(composing.defaultPrevented, 'the composing text is not counted').toBe(false)
    name.value = `${'x'.repeat(510)}設計書`
    fire({ type: 'compositionend', target: name, data: '設計書' })
    expect(name.value).toBe(`${'x'.repeat(510)}設計`)
    expect(told).toEqual([{ reason: 'RS-131', fieldName: 'タスク名', characterLimit: 512, leftOutCount: 1 }])
  })

  it('Codex 3: a composition over the URL limit put in place of chosen characters gives the chosen characters back', () => {
    const { told, fire } = stage()
    const start = `https://example.com/${'a'.repeat(400)}`
    const url = field(URL_KEY, 'ハイパーリンク URL', start)
    url.setSelectionRange(20, 30)
    fire({ type: 'compositionstart', target: url })
    url.value = `${start.slice(0, 20)}${'u'.repeat(200)}${start.slice(30)}`
    fire({ type: 'compositionend', target: url, data: 'u'.repeat(200) })
    expect(url.value, 'the URL is whole again, chosen characters too').toBe(start)
    expect([url.selectionStart, url.selectionEnd], 'and still chosen').toEqual([20, 30])
    expect(told).toEqual([{ reason: 'RS-132', fieldName: 'ハイパーリンク URL', characterLimit: 512, leftOutCount: null }])
  })
})

afterEach(() => void vi.unstubAllGlobals())

// Spec: SCN-384, IMPS-2224
describe('SCN-384 -- an over-long URL is not cut; the field keeps its value', () => {
  it('keeps https://example.com/a and tells RS-132', () => {
    const { told, paste } = stage()
    const url = field(URL_KEY, 'ハイパーリンク URL', 'https://example.com/a')
    url.setSelectionRange(0, url.value.length)
    paste(url, `https://example.com/${'a'.repeat(493)}`)
    expect(url.value).toBe('https://example.com/a')
    expect(told).toEqual([{ reason: 'RS-132', fieldName: 'ハイパーリンク URL', characterLimit: 512, leftOutCount: null }])
  })

  it('Given an empty title, When a link with an over-long URL and a page name is pasted, Then neither the URL nor the title goes in', () => {
    const address = `https://example.com/${'a'.repeat(493)}`
    vi.stubGlobal('DOMParser', class {
      parseFromString() {
        return { querySelector: () => ({ getAttribute: () => address, textContent: 'Page name' }) }
      }
    })
    const { told, fire, drawnAs } = stage()
    const url = field(URL_KEY, 'ハイパーリンク URL', 'https://example.com/a')
    const title = field({ holder: 'task', uid: 1, column: 'hyperlink' }, 'タイトル')
    drawnAs(url, 'PR-51', URL_KEY)
    drawnAs(title, 'PR-52', { holder: 'task', uid: 1, column: 'hyperlink' })
    const html = `<a href="${address}">Page name</a>`
    fire({ type: 'paste', target: url, clipboardData: { getData: (kind) => (kind === 'text/html' ? html : kind === 'text/plain' ? address : '') } })
    expect(url.value).toBe('https://example.com/a')
    expect(title.value).toBe('')
    expect(told).toEqual([{ reason: 'RS-132', fieldName: 'ハイパーリンク URL', characterLimit: 512, leftOutCount: null }])
  })

  it('a URL of 512 goes in', () => {
    const { told, paste } = stage()
    const url = field(URL_KEY, 'ハイパーリンク URL')
    paste(url, `https://example.com/${'a'.repeat(492)}`)
    expect(codePointCountOf(url.value)).toBe(512)
    expect(told).toEqual([])
  })
})

// Spec: RS-130, RS-131, RS-132, SCN-381, SCN-384
describe('RS-130 to RS-132 -- the notice names the field and its limit', () => {
  it.each([
    [{ reason: 'RS-130', fieldName: 'タスク名', characterLimit: 512, leftOutCount: null }, 'タスク名は 512 字までです'],
    [{ reason: 'RS-131', fieldName: '備考', characterLimit: 65535, leftOutCount: 65 }, '備考は 65,535 字までです。GRS は、入りきらない 65 字を入れませんでした'],
    [
      { reason: 'RS-132', fieldName: 'ハイパーリンク URL', characterLimit: 512, leftOutCount: null },
      'ハイパーリンク URL は 512 字までです。切った URL は別のページを指すので、GRS は、貼り付けた URL を入れませんでした',
    ],
  ] as const)('%o is told as %s', async (told, text) => {
    const built = await shellStage()
    built.loop.raiseTextLimitNotification(told.reason, told.fieldName, told.characterLimit, told.leftOutCount)
    await built.repaint()
    expect(built.last().notifications.map((one) => one.text)).toContain(text)
  })

  it('SCN-381: Given the notes notice of 65 standing, When the task name leaves 8 out, Then the notice tells 8 of the task name, never 73', async () => {
    const built = await shellStage()
    built.loop.raiseTextLimitNotification('RS-131', '備考', 65535, 65)
    built.loop.raiseTextLimitNotification('RS-131', 'タスク名', 512, 8)
    await built.repaint()
    const texts = built.last().notifications.map((one) => one.text)
    expect(texts).toContain('タスク名は 512 字までです。GRS は、入りきらない 8 字を入れませんでした')
    expect(texts.filter((one) => one.includes('入りきらない'))).toHaveLength(1)
  })
})
