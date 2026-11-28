// CR-410: Ctrl + Shift + [+] / [-] step the display scale, Ctrl + Shift + [0] is no longer assigned (JDG-301), and plain Ctrl stays the browser's.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import type {
  HumanInput,
  InputModifiers,
  KeyInput,
} from '../../src/adapter/input-command-translator/input-command-translator'
import type { ScreenPart, ScreenSurface } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { domInputSource, type InputHost } from '../../src/framework/dom-input-source/dom-input-source'
import { frameLoop, type FrameEnvironment, type FrameLoop } from '../../src/framework/single-html-shell/frame-loop'
import { specTable, unbroken } from '../contract/spec-table'
import { DEFAULT_DISPLAY_SCALE, DISPLAY_SCALE_STEPS } from '../fixtures/display-scale'
import { SETTINGS_DEFAULTS } from '../../src/entity/document-model/document-settings/document-settings'

// Spec: S-75
// Why: zoomX 1 was the S-1 x S-236 day (3.75 px); dayWidthPx holds 3.75 x zoomX (JDG-3292).
const DAY_WIDTH_AT_ZOOM_ONE = SETTINGS_DEFAULTS['dayWidthPx'] as number

const REQUIREMENTS = unbroken(
  readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'),
)

const FR_039_THE_TWO_KEYS = '`GRS` は、表示の倍率を 1 段ずつ上げ下げする割当を、表 T-036 の `SK-22`（上げる）と `SK-23`（下げる）にすること。'
const T_036_PLAIN_CTRL_IS_THE_BROWSERS =
  '`GRS` は、`Shift` を伴わない `Ctrl` ＋ `+` / `-` / `0` をショートカットキーに割り当てないこと。'
const MK_10_STOPS_ASSIGNED = '`GRS` は、ブラウザーの既定動作を画面全体で止めること。'
const MK_10_KEEPS_UNASSIGNED = '`GRS` は、割り当てていない組合せのブラウザーの既定動作を止めないこと'

describe('CR-410 -- the manuscript these cases are driven by', () => {
  it.each([
    ['FR-039 -- SK-22 raises and SK-23 lowers the display scale', FR_039_THE_TWO_KEYS],
    ['T-036 -- Ctrl + [+] / [-] / [0] without Shift stay out of the table', T_036_PLAIN_CTRL_IS_THE_BROWSERS],
    ['MK-10 (MUST) -- an assigned combination stops the browser default', MK_10_STOPS_ASSIGNED],
    ['MK-10 (MUST NOT) -- an unassigned one does not', MK_10_KEEPS_UNASSIGNED],
  ])('still says it, word for word: %s', (_name, clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })

  it('table T-036 spells SK-22 and SK-23 with Ctrl and Shift on IC-105 and IC-104, and no row holds Ctrl + Shift + 0', () => {
    const rowOf = (id: string) => {
      const found = specTable('T-036').rows.find((one) => one.id === id)
      if (found === undefined) throw new Error(`table T-036 has no row ${id}`)
      return found
    }
    const spelled = (id: string): string => (rowOf(id).by['割当'] ?? '').replace(/[`\s]/g, '')
    expect(spelled('SK-22')).toBe('Ctrl＋Shift＋+')
    expect(spelled('SK-23')).toBe('Ctrl＋Shift＋-')
    const spellings = specTable('T-036').rows.map((one) => (one.by['割当'] ?? '').replace(/[`\s]/g, ''))
    expect(spellings, 'JDG-301 retired the reset key').not.toContain('Ctrl＋Shift＋0')
    expect((rowOf('SK-22').by['入口'] ?? '').trim()).toBe('IC-105')
    expect((rowOf('SK-23').by['入口'] ?? '').trim()).toBe('IC-104')
  })
})

const WALK_TIMEOUT_MS = 30_000

const TEMPLATE = JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as Record<string, any>

const SCREEN: FrameEnvironment = { width: 1200, height: 700, appHeaderHeight: 56, scrollbarThickness: 8 }

const realRaf = (globalThis as Record<string, unknown>)['requestAnimationFrame']

afterEach(() => {
  if (realRaf === undefined) delete (globalThis as Record<string, unknown>)['requestAnimationFrame']
  else (globalThis as Record<string, unknown>)['requestAnimationFrame'] = realRaf
})

interface Stage {
  readonly loop: FrameLoop
  press(input: HumanInput): boolean
  settings(): Record<string, unknown>
}

const stage = (settings: Record<string, unknown>): Stage => {
  const waiting: ((time: number) => void)[] = []
  ;(globalThis as Record<string, unknown>)['requestAnimationFrame'] = (callback: (time: number) => void): number =>
    waiting.push(callback)
  const drain = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
      for (const callback of waiting.splice(0, waiting.length)) callback(turn)
    }
  }
  const surface: ScreenSurface = {
    showScreenView: () => undefined,
    readFieldCommit: () => null,
    readScreenPartAt: (): ScreenPart | null => null,
  }
  const document = {
    ...structuredClone(TEMPLATE),
    documentSettings: { ...TEMPLATE.documentSettings, ...settings },
  } as unknown as Document
  const loop = frameLoop({ showSvg: () => undefined } as never, document, SCREEN, { surface, language: 'ja' })
  drain()
  return {
    loop,
    press: (input) => {
      const stopped = loop.isBrowserDefaultStopped(input)
      loop.receiveInput(input)
      drain()
      return stopped
    },
    settings: () => loop.document().documentSettings as unknown as Record<string, unknown>,
  }
}

const MODS = (part: Partial<InputModifiers>): InputModifiers => ({ ctrl: false, shift: false, alt: false, meta: false, ...part })
const key = (sign: string, part: Partial<InputModifiers>): KeyInput => ({ kind: 'key', key: sign, modifiers: MODS(part) })

const CTRL_SHIFT = { ctrl: true, shift: true }
const LOWEST = DISPLAY_SCALE_STEPS[0]!
const HIGHEST = DISPLAY_SCALE_STEPS[DISPLAY_SCALE_STEPS.length - 1]!
const stepAfter = (scale: number, by: number): number => DISPLAY_SCALE_STEPS[DISPLAY_SCALE_STEPS.indexOf(scale) + by]!

// Why: a view away from every default -- display scale 1.5, a day twice the zoomX 1 width, and a vertical zoom whose
// automatically shown depth GRS did not choose (the alpha zoomY 0.5 was the group level of detail, JDG-3293).
const AWAY_VIEW = {
  displayScaleRatio: 1.5,
  dayWidthPx: 2 * DAY_WIDTH_AT_ZOOM_ONE,
  verticalZoom: { ratio: 1, automaticallyShownDepth: 1 },
}
const viewOf = (after: Record<string, unknown>) => ({
  displayScaleRatio: after['displayScaleRatio'],
  dayWidthPx: after['dayWidthPx'],
  verticalZoom: after['verticalZoom'],
})

describe('SK-22 / SK-23 -- Ctrl + Shift + [+] / [-] move the display scale one step of S-234', () => {
  // Spec: IMPS-1236
  it('raises the default one step with SK-22, and stops the browser default (MK-10)', () => {
    const built = stage({ displayScaleRatio: DEFAULT_DISPLAY_SCALE })
    expect(built.press(key('+', CTRL_SHIFT)), MK_10_STOPS_ASSIGNED).toBe(true)
    expect(built.settings()['displayScaleRatio'], FR_039_THE_TWO_KEYS).toBe(stepAfter(DEFAULT_DISPLAY_SCALE, 1))
  })

  it('lowers the default one step with SK-23, and stops the browser default (MK-10)', () => {
    const built = stage({ displayScaleRatio: DEFAULT_DISPLAY_SCALE })
    expect(built.press(key('-', CTRL_SHIFT)), MK_10_STOPS_ASSIGNED).toBe(true)
    expect(built.settings()['displayScaleRatio'], FR_039_THE_TWO_KEYS).toBe(stepAfter(DEFAULT_DISPLAY_SCALE, -1))
  })

  // Why: every step redraws the startup template at a new scale, so this one case outgrows the
  // Why: 5 s default on a loaded machine; the timeout is named here, not raised for the file (DFC-2312).
  // Spec: IMPS-1232
  it('walks every step in the order table T-202 spells, up and then down', { timeout: WALK_TIMEOUT_MS }, () => {
    const built = stage({ displayScaleRatio: LOWEST })
    const up: number[] = [LOWEST]
    for (let at = 1; at < DISPLAY_SCALE_STEPS.length; at += 1) {
      built.press(key('+', CTRL_SHIFT))
      up.push(built.settings()['displayScaleRatio'] as number)
    }
    expect(up).toEqual([...DISPLAY_SCALE_STEPS])
    const down: number[] = [HIGHEST]
    for (let at = 1; at < DISPLAY_SCALE_STEPS.length; at += 1) {
      built.press(key('-', CTRL_SHIFT))
      down.push(built.settings()['displayScaleRatio'] as number)
    }
    expect(down).toEqual([...DISPLAY_SCALE_STEPS].reverse())
  })

  // Spec: IMPS-1233
  it('changes nothing past either end, and does not wrap', () => {
    const top = stage({ displayScaleRatio: HIGHEST })
    top.press(key('+', CTRL_SHIFT))
    expect(top.settings()['displayScaleRatio']).toBe(HIGHEST)
    const bottom = stage({ displayScaleRatio: LOWEST })
    bottom.press(key('-', CTRL_SHIFT))
    expect(bottom.settings()['displayScaleRatio']).toBe(LOWEST)
  })
})

describe('JDG-301 -- Ctrl + Shift + [0] is no longer assigned, so MK-10 leaves it to the browser', () => {
  it('leaves 150 / zoomX 2 / zoomY 0.5 alone and does not stop the browser default', () => {
    const start = AWAY_VIEW
    const built = stage(start)
    expect(built.press(key('0', CTRL_SHIFT)), MK_10_KEEPS_UNASSIGNED).toBe(false)
    const after = built.settings()
    expect(viewOf(after)).toEqual(start)
  })
})

describe('MK-10 (MUST NOT) -- Ctrl + [+] / [-] / [0] without Shift are the browser zoom, and GRS takes none of them', () => {
  // Spec: IMPS-1876
  it.each(['+', '-', '0'])('leaves the document alone and the browser default running for Ctrl + %s', (sign) => {
    const start = AWAY_VIEW
    const built = stage(start)
    expect(built.press(key(sign, { ctrl: true })), `${MK_10_KEEPS_UNASSIGNED} -- ${T_036_PLAIN_CTRL_IS_THE_BROWSERS}`).toBe(
      false,
    )
    const after = built.settings()
    expect(viewOf(after)).toEqual(start)
  })
})

describe('PND-93 -- the physical keys reach the loop as the three signs, with Ctrl and Shift held', () => {
  interface HostKey {
    readonly key: string
    readonly code: string
    readonly shift: boolean
  }

  const through = (settings: Record<string, unknown>, pressed: HostKey): { prevented: boolean; built: Stage } => {
    const built = stage(settings)
    const listeners = new Map<string, (event: unknown) => void>()
    const host = {
      addEventListener: (type: string, listener: unknown): void => {
        listeners.set(type, listener as (event: unknown) => void)
      },
      removeEventListener: (): void => undefined,
      innerWidth: SCREEN.width,
      innerHeight: SCREEN.height,
      document: {
        documentElement: {
          setPointerCapture: (): void => undefined,
          releasePointerCapture: (): void => undefined,
          hasPointerCapture: (): boolean => false,
        },
      },
    } as unknown as InputHost
    const source = domInputSource(host, (input) => built.loop.isBrowserDefaultStopped(input))
    const heard: HumanInput[] = []
    source.watchInput((input) => heard.push(input))
    let prevented = false
    const listener = listeners.get('keydown')
    if (listener === undefined) throw new Error('the source does not listen for keydown')
    listener({
      key: pressed.key,
      code: pressed.code,
      ctrlKey: true,
      shiftKey: pressed.shift,
      altKey: false,
      metaKey: false,
      timeStamp: 1,
      target: null,
      preventDefault: () => {
        prevented = true
      },
    })
    for (const input of heard) built.press(input)
    return { prevented, built }
  }

  it.each([
    { key: '+', code: 'Equal', shift: true, by: 1 },
    { key: '+', code: 'NumpadAdd', shift: true, by: 1 },
    { key: '_', code: 'Minus', shift: true, by: -1 },
    { key: '-', code: 'NumpadSubtract', shift: true, by: -1 },
  ])('moves the scale by $by and stops the default for $code with Ctrl + Shift', (one) => {
    const { prevented, built } = through({ displayScaleRatio: DEFAULT_DISPLAY_SCALE }, one)
    expect(prevented, MK_10_STOPS_ASSIGNED).toBe(true)
    expect(built.settings()['displayScaleRatio']).toBe(stepAfter(DEFAULT_DISPLAY_SCALE, one.by))
  })

  it.each([
    { key: ')', code: 'Digit0', shift: true },
    { key: '0', code: 'Numpad0', shift: true },
  ])('lets $code with Ctrl + Shift reach the browser, now that nothing holds it (JDG-301)', (one) => {
    const { prevented, built } = through(AWAY_VIEW, one)
    expect(prevented, MK_10_KEEPS_UNASSIGNED).toBe(false)
    expect(built.settings()['displayScaleRatio']).toBe(AWAY_VIEW.displayScaleRatio)
  })

  it.each([
    { key: '=', code: 'Equal', shift: false },
    { key: '-', code: 'Minus', shift: false },
    { key: '0', code: 'Digit0', shift: false },
  ])('lets $code with Ctrl alone reach the browser', (one) => {
    const { prevented, built } = through(AWAY_VIEW, one)
    expect(prevented, MK_10_KEEPS_UNASSIGNED).toBe(false)
    expect(built.settings()['displayScaleRatio']).toBe(AWAY_VIEW.displayScaleRatio)
    expect(built.settings()['dayWidthPx']).toBe(AWAY_VIEW.dayWidthPx)
  })
})

describe('FR-036 / T-255 -- the help lists both browser functions and the Ctrl + Shift keys on their entrances', () => {
  const ROSTER = JSON.parse(
    readRepoFile(join(process.cwd(), 'src', 'adapter', 'screen-renderer', 'help-roster.json'), 'utf8'),
  ) as {
    readonly entries: readonly {
      readonly row: string
      readonly table: string
      readonly keys: readonly (readonly string[])[] | null
    }[]
  }

  const entryOf = (row: string) => {
    const found = ROSTER.entries.filter((one) => one.row === row)
    expect(found, `the help lists ${row} once`).toHaveLength(1)
    return found[0]!
  }

  it('lists BF-1 and BF-2 now that no row of T-036 holds Ctrl + 0', () => {
    expect(entryOf('BF-1').table).toBe('T-255')
    expect(entryOf('BF-2').table).toBe('T-255')
  })

  it.each([
    ['IC-105', '+'],
    ['IC-104', '-'],
  ])('carries Ctrl + Shift + the sign on %s', (row, sign) => {
    const keys = (entryOf(row).keys ?? []).flat()
    expect(keys).toContain('Ctrl')
    expect(keys).toContain('Shift')
    expect(keys).toContain(sign)
  })

  it('carries Ctrl + Shift + 0 on no entry, now that JDG-301 retired that key', () => {
    const spelled = ROSTER.entries.flatMap((one) => (one.keys ?? []).map((chord) => chord.join('+')))
    expect(spelled.filter((keys) => /Ctrl.*Shift.*[^0-9]0$/.test(keys))).toEqual([])
  })
})
