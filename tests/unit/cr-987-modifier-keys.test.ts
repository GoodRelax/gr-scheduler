// File: cr-987-modifier-keys.test: Checks modifier names and input combinations.
import { afterEach, expect, it, vi } from 'vitest'
import { isControlOrCommandPressed } from '../../src/adapter/input-command-translator/input-command-translator'
import { withKeyNames } from '../../src/adapter/screen-renderer/tooltips'
import { scrollSidewaysOnTheList } from '../../src/framework/dom-screen-surface/holiday-settings-drawing'
import { startupPrimaryModifier } from '../../src/framework/single-html-shell/browser-stored-values'
import words from '../../docs/spec/_source/display-words.json'
import roster from '../../src/adapter/screen-renderer/help-roster.json'

const KEY_NAME_PARTS: ReadonlySet<string> = new Set(['controlKey', 'commandKey', 'altKey', 'optionKey', 'controlReloadKeys', 'commandReloadKeys'])

afterEach(() => vi.unstubAllGlobals())

// Spec: IMPS-2420
it.each([
  ['macOS', 'Win32', 'Command'],
  ['Windows', 'MacIntel', 'Control'],
  ['', 'MacIntel', 'Command'],
  [undefined, 'MacIntel', 'Command'],
  [undefined, 'Win32', 'Control'],
  [undefined, 'Linux x86_64', 'Control'],
  [undefined, undefined, 'Control'],
])('IMPS-2420: a browser that answers %s, and %s as the older reading, gives %s', (hint, fallback, expected) => {
  const platform = vi.fn(() => fallback)
  const browser = hint === undefined ? {} : { userAgentData: { platform: hint } }
  vi.stubGlobal('navigator', Object.defineProperty(browser, 'platform', { get: platform }))
  expect(startupPrimaryModifier()).toBe(expected)
  expect(platform).toHaveBeenCalledTimes(hint ? 0 : 1)
})

// Spec: IMPS-2423
it('IMPS-2423: no word outside keyNotation and no roster key spells a key name that changes with the primary modifier', () => {
  const { keyNotation, $comment: _comment, ...sections } = words
  const others = keyNotation.filter((entry) => !KEY_NAME_PARTS.has(entry.part))
  expect(JSON.stringify([sections, others, roster.entries])).not.toMatch(/Ctrl|Cmd|\bAlt\b|\bOption\b/)
})

// Spec: IMPS-2421, IMPS-2422, IMPS-2423
it.each(['ja', 'en'] as const)('IMPS-2421: the three marks become key names and every other slot stays in %s', (language) => {
  const word = '{primaryModifier}+A {alternateModifier}+{IC-102} {primaryModifier}+{n} {reloadKeys}'
  expect(withKeyNames(word, language, 'Command')).toBe('Cmd+A Option+{IC-102} Cmd+{n} Cmd+Shift+R')
  expect(withKeyNames(word, language, 'Control')).toBe('Ctrl+A Alt+{IC-102} Ctrl+{n} Ctrl+F5')
})

// Spec: IMPS-2424
it.each([
  [false, false, false],
  [true, false, true],
  [false, true, true],
  [true, true, true],
])('IMPS-2424: Control %s and Meta %s answer %s', (ctrlKey, metaKey, expected) => {
  expect(isControlOrCommandPressed(ctrlKey, metaKey)).toBe(expected)
})

// Spec: IMPS-2424, MK-5, RR-3
it.each([
  [true, false, true, false, true],
  [false, true, true, false, true],
  [true, true, true, false, true],
  [false, true, false, false, false],
  [false, true, true, true, false],
  [false, false, true, false, false],
])('IMPS-2424: a wheel over the holiday list with Control %s, Meta %s, Shift %s, Alt %s scrolls it sideways: %s',
  (ctrlKey, metaKey, shiftKey, altKey, isAssigned) => {
    const list = Object.assign(new EventTarget(), { scrollLeft: 0 })
    scrollSidewaysOnTheList(list as unknown as HTMLElement)
    const deltaPx = 30
    const wheel = Object.assign(new Event('wheel', { cancelable: true }), {
      ctrlKey, metaKey, shiftKey, altKey, deltaX: 0, deltaY: deltaPx, deltaMode: 0,
    })
    const stop = vi.spyOn(wheel, 'stopPropagation')
    list.dispatchEvent(wheel)
    expect(list.scrollLeft).toBe(isAssigned ? deltaPx : 0)
    expect(wheel.defaultPrevented).toBe(isAssigned)
    expect(stop).toHaveBeenCalledTimes(isAssigned ? 1 : 0)
  })
