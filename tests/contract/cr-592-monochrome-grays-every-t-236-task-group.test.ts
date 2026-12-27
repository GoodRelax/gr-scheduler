// File: cr-592-monochrome-grays-every-t-236-task-group.test: CR-592 spec-only tests: monochrome grays every row of table T-236, hue column "o" and "-" alike.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { colorOf } from '../../src/adapter/svg-renderer/svg-renderer'
import { themeStyle, type ScreenTheme } from '../../src/framework/dom-screen-surface/dom-screen-surface'
import { bare, specTable, unbroken } from './spec-table'

const SPEC = join(process.cwd(), 'docs', 'spec')
const REQUIREMENTS = unbroken(readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8'))
const SETTINGS_MD = unbroken(readRepoFile(join(SPEC, '_assets', 'tbl-settings.md'), 'utf8'))

const CLAUSE_EVERY_TASK_GROUP =
  'モノクロ（`_assets/tbl-settings.md` の 表 T-203 の `S-74`）が入っている間、`GRS` は、`_assets/tbl-settings.md` の 表 T-236 のすべての行を（色相の欄が ○ の行も — の行も）、スケジュールの図の中にも画面の枠（罫 `S-149`・パネルの地 `S-150`・強調 `S-151`・掴み代の印 `S-231`・文字 `S-147`・押下の緑 `S-183` ほか）にも、例外を置かずに無彩色にして描くこと。'
const CLAUSE_ANY_HUE_COLUMN =
  '⚠️ `IMPS-168` は、色相の欄を問わず 表 T-236 のすべての行を灰にする —— 色相の欄が決めるのはテーマ色に追随するかだけである（`IMPS-138`）。'
const CLAUSE_SAME_VALUE = '`GRS` は、表 T-236 の行のどれも、画面とエクスポートした絵とで等しい値で塗ること。'
const CLAUSE_FOLLOW_T236 =
  '`GRS` は、画面の色を `_assets/tbl-settings.md` の 表 T-236 に従わせること。'
const CLAUSE_COLOR_ONLY =
  '⚠️ 色だけで分けていたもの（良・注意・不良の `S-152` 〜 `S-154`、依存線 `S-159` と基準日線 `S-163`、カーソル `S-195` と強調 `S-151`）は、モノクロでは明度と形でしか分からない'
// Why: no MUST states how the gray is chosen; table T-294's preamble is the one sentence that
// names the method the specification measures monochrome by.
const CLAUSE_KEEP_LIGHTNESS = 'モノクロは、その値を HSL の明度を保ったまま彩度 0 にして測った'
const CLAUSE_GONE = '本段落が灰にするのは、色相の欄が ○ の行だけである'

const PREFERENCES = ['light', 'dark'] as const
type Preference = (typeof PREFERENCES)[number]
const CHANNEL_TOLERANCE = 1
const CHANNEL_MAX = 255
const PERCENT = 100
const HUE_TURN = 360
const SEXTANT = 30
const WHEEL = 12
const HUE_FOLLOWS = '○'
const HUE_FIXED = '—'

// Spec: T-216
const S_73_DEFAULT = Number(bare(specTable('T-216').rows.find((one) => one.id === 'S-73')?.by['既定'] ?? ''))

// Why: several hues, so a graying that lets the theme hue leak into a "-" row is caught.
const HUES = [S_73_DEFAULT, 0, 60, 140, 285]

// Why: the DOM surface keeps its name->row pairing (PAINT_ROW) private; only the pairing is
// copied to tie a --gr-<name> custom property to its T-236 row, never a color.
const NAME_TO_TASK_GROUP: Readonly<Record<string, string>> = {
  ground: 'S-146',
  ink: 'S-147',
  quiet: 'S-148',
  rule: 'S-149',
  panel: 'S-150',
  grabStrip: 'S-231',
  shadow: 'S-170',
  armed: 'S-183',
  pressed: 'S-183',
  pinned: 'S-151',
  hoveredEntrance: 'S-147',
  pinnedTaskGroup: 'S-151',
  grabAxisPosition: 'S-151',
  grabAxisDepth: 'S-152',
  heldTaskGroup: 'S-151',
  caution: 'S-153',
  dropCue: 'S-151',
  jumpLanding: 'S-587',
}

// Spec: T-236

const T236 = specTable('T-236')

interface T236Row {
  readonly id: string
  readonly light: string
  readonly dark: string
  readonly isFollowingHue: boolean
}

function t236(id: string): T236Row {
  const row = T236.rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table T-236 has no ${id}`)
  const resolve = (cell: string, side: '明るいテーマ' | '暗いテーマ'): string => {
    const value = bare(cell)
    if (/^S-\d+$/.test(value)) return resolve(T236.rows.find((one) => one.id === value)?.by[side] ?? '', side)
    return value
  }
  return {
    id,
    light: resolve(row.by['明るいテーマ'] ?? '', '明るいテーマ'),
    dark: resolve(row.by['暗いテーマ'] ?? '', '暗いテーマ'),
    isFollowingHue: (row.by['色相追随'] ?? '').trim() === HUE_FOLLOWS,
  }
}

// Why: a row whose two cells both name another row (S-162, S-169, S-311) carries that row's value.
function inheritedRowOf(id: string): string | null {
  const row = T236.rows.find((one) => one.id === id)
  const light = bare(row?.by['明るいテーマ'] ?? '')
  const dark = bare(row?.by['暗いテーマ'] ?? '')
  return /^S-\d+$/.test(light) && light === dark ? light : null
}

const FIXED_ROWS = T236.rows.filter((row) => (row.by['色相追随'] ?? '').trim() === HUE_FIXED).map((row) => row.id)

const writtenOf = (row: T236Row, preference: Preference, hue: number): string => {
  const cell = preference === 'dark' ? row.dark : row.light
  return row.isFollowingHue ? cell.replace(/\bH\b/g, String(hue)) : cell
}

// Why: T-236 spells colors as #rrggbb, hsl(), rgb() and rgba(), so all four are read.

type Rgb = readonly [number, number, number]

interface Paint {
  readonly rgb: Rgb
  readonly alpha: number
}

function rgbOfHsl(hue: number, saturationPercent: number, lightnessPercent: number): Rgb {
  const s = saturationPercent / PERCENT
  const l = lightnessPercent / PERCENT
  const a = s * Math.min(l, 1 - l)
  const channel = (n: number): number => {
    const k = (n + hue / SEXTANT) % WHEEL
    return (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * CHANNEL_MAX
  }
  return [channel(0), channel(8), channel(4)]
}

function paintOf(text: string): Paint | null {
  const value = text.trim().toLowerCase()
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(value)
  if (hex !== null) {
    const digits = hex[1] ?? ''
    const wide = digits.length === 3 ? digits.replace(/./g, (one) => one + one) : digits
    const n = Number.parseInt(wide, 16)
    return { rgb: [(n >> 16) & CHANNEL_MAX, (n >> 8) & CHANNEL_MAX, n & CHANNEL_MAX], alpha: 1 }
  }
  const hsl = /^hsla?\(\s*(-?[\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%\s*(?:[,/]\s*([\d.]+)\s*)?\)$/.exec(value)
  if (hsl !== null) {
    const hue = ((Number(hsl[1]) % HUE_TURN) + HUE_TURN) % HUE_TURN
    return { rgb: rgbOfHsl(hue, Number(hsl[2]), Number(hsl[3])), alpha: hsl[4] === undefined ? 1 : Number(hsl[4]) }
  }
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*(?:[,/]\s*([\d.]+)\s*)?\)$/.exec(value)
  if (rgb !== null) {
    return {
      rgb: [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])],
      alpha: rgb[4] === undefined ? 1 : Number(rgb[4]),
    }
  }
  return null
}

function mustPaint(text: string, what: string): Paint {
  const paint = paintOf(text)
  if (paint === null) throw new Error(`${what} is not a color this test can read: ${JSON.stringify(text)}`)
  return paint
}

const samePaint = (left: Paint, right: Paint): boolean =>
  left.rgb.every((value, index) => Math.abs(value - (right.rgb[index] ?? Number.NaN)) <= CHANNEL_TOLERANCE) &&
  Math.abs(left.alpha - right.alpha) < 1e-6

const isGray = (paint: Paint): boolean =>
  Math.abs(paint.rgb[0] - paint.rgb[1]) <= CHANNEL_TOLERANCE &&
  Math.abs(paint.rgb[1] - paint.rgb[2]) <= CHANNEL_TOLERANCE

const lightnessOf = (paint: Paint): number =>
  ((Math.max(...paint.rgb) + Math.min(...paint.rgb)) / 2 / CHANNEL_MAX) * PERCENT

// Spec: T-294
const grayOf = (colored: Paint): Paint => ({ rgb: rgbOfHsl(0, 0, lightnessOf(colored)), alpha: colored.alpha })

// Spec: FR-041

const squash = (name: string): string => name.replace(/-/g, '').toLowerCase()

// Spec: CF-2
// Why: since CR-683 table T-366 moves these rows' lightness per hue, so their color is not the T-236 cell.
const T366_SHIFTED_ROWS: readonly string[] = ['S-151', 'S-155', 'S-156', 'S-157']

const ROW_OF_PROPERTY: ReadonlyMap<string, string> = new Map(
  Object.entries(NAME_TO_TASK_GROUP).map(([name, specTableRowId]) => [squash(name), specTableRowId]),
)

function customProperties(style: string): ReadonlyMap<string, string> {
  const found = new Map<string, string>()
  for (const match of style.matchAll(/--gr-([A-Za-z0-9-]+)\s*:\s*([^;]+);/g)) {
    found.set(squash(match[1] ?? ''), (match[2] ?? '').trim())
  }
  return found
}

const theme = (preference: Preference, hue: number, monochrome: boolean): ScreenTheme => ({
  preference,
  hue,
  isMonochrome: monochrome,
})

function propertyOf(of: ScreenTheme, name: string): string {
  const value = customProperties(themeStyle(of)).get(squash(name))
  if (value === undefined) throw new Error(`themeStyle writes no --gr-<${name}> for ${JSON.stringify(of)}`)
  return value
}

// Why: a row the picture does not draw has no export color; colorOf refuses it.
function exportColorOf(specTableRowId: string, hue: number, preference: Preference, monochrome: boolean): string | null {
  try {
    return colorOf(specTableRowId, hue, preference === 'dark', monochrome)
  } catch {
    return null
  }
}

const FIXED_NAMES = Object.keys(NAME_TO_TASK_GROUP).filter((name) => FIXED_ROWS.includes(NAME_TO_TASK_GROUP[name] ?? ''))
const DRAWN_FIXED_TASK_GROUPS = FIXED_ROWS.filter((id) => exportColorOf(id, S_73_DEFAULT, 'light', false) !== null)

describe('CR-592 premises', () => {
  it('every quoted clause is in the specification as written, and the replaced sentence is gone', () => {
    for (const clause of [CLAUSE_EVERY_TASK_GROUP, CLAUSE_ANY_HUE_COLUMN, CLAUSE_SAME_VALUE, CLAUSE_FOLLOW_T236, CLAUSE_COLOR_ONLY]) {
      expect(REQUIREMENTS, clause).toContain(clause)
    }
    expect(SETTINGS_MD).toContain(CLAUSE_KEEP_LIGHTNESS)
    expect(REQUIREMENTS).not.toContain(CLAUSE_GONE)
  })

  it('table T-236: the rows the paragraph names as color-only are "-" rows', () => {
    expect(FIXED_ROWS).toEqual(
      expect.arrayContaining(['S-147', 'S-152', 'S-153', 'S-154', 'S-159', 'S-163', 'S-183', 'S-195', 'S-312']),
    )
  })

  it('the picture draws "-" rows (the dependency line S-159 and the base-date line S-163 among them)', () => {
    expect(DRAWN_FIXED_TASK_GROUPS).toEqual(expect.arrayContaining(['S-159', 'S-163']))
  })

  it('the screen chrome paints "-" rows (text S-147 and the pressed green S-183 among them)', () => {
    expect(FIXED_NAMES.map((name) => NAME_TO_TASK_GROUP[name])).toEqual(expect.arrayContaining(['S-147', 'S-183']))
    for (const preference of PREFERENCES) {
      for (const name of FIXED_NAMES) {
        expect(() => propertyOf(theme(preference, S_73_DEFAULT, true), name), name).not.toThrow()
      }
    }
  })
})

describe(`CR-592 (1) FR-041 "${CLAUSE_EVERY_TASK_GROUP}" / T-294 "${CLAUSE_KEEP_LIGHTNESS}" -- the schedule picture`, () => {
  for (const preference of PREFERENCES) {
    for (const hue of HUES) {
      it(`${preference}, hue ${hue}: colorOf grays every "-" row it draws, keeping HSL lightness and alpha`, () => {
        for (const id of DRAWN_FIXED_TASK_GROUPS) {
          const on = exportColorOf(id, hue, preference, true)
          expect(on, `${id} drawn with monochrome off but refused with it on`).not.toBeNull()
          const inherited = inheritedRowOf(id)
          if (inherited !== null) {
            expect(on, `${id} inherits ${inherited}`).toBe(exportColorOf(inherited, hue, preference, true))
            continue
          }
          const drawn = mustPaint(on ?? '', `export ${id}`)
          const colored = mustPaint(writtenOf(t236(id), preference, hue), `T-236 ${id}`)
          expect(isGray(drawn), `${id} is not gray: ${on}`).toBe(true)
          expect(samePaint(drawn, grayOf(colored)), `${id}: ${on} keeps L of ${writtenOf(t236(id), preference, hue)}`).toBe(true)
        }
      })
    }
  }
})

describe(`CR-592 (2) FR-041 "${CLAUSE_EVERY_TASK_GROUP}" / T-294 "${CLAUSE_KEEP_LIGHTNESS}" -- the screen chrome`, () => {
  for (const preference of PREFERENCES) {
    for (const hue of HUES) {
      it(`${preference}, hue ${hue}: every "-" row's --gr-<name> is achromatic with its T-236 lightness`, () => {
        for (const name of FIXED_NAMES) {
          const specTableRowId = NAME_TO_TASK_GROUP[name] ?? ''
          const written = propertyOf(theme(preference, hue, true), name)
          const drawn = mustPaint(written, `--gr-${name} (${specTableRowId})`)
          const colored = mustPaint(writtenOf(t236(specTableRowId), preference, hue), `T-236 ${specTableRowId}`)
          expect(isGray(drawn), `${name} (${specTableRowId}) is not gray: ${written}`).toBe(true)
          expect(samePaint(drawn, grayOf(colored)), `${name} (${specTableRowId}): ${written}`).toBe(true)
        }
      })

      it(`${preference}, hue ${hue}: every --gr-<name> themeStyle writes is achromatic and keeps the lightness it has in color`, () => {
        const on = customProperties(themeStyle(theme(preference, hue, true)))
        const off = customProperties(themeStyle(theme(preference, hue, false)))
        expect([...on.keys()].sort()).toEqual([...off.keys()].sort())
        expect(on.size).toBeGreaterThanOrEqual(new Set(Object.keys(NAME_TO_TASK_GROUP).map(squash)).size)
        for (const [name, written] of on) {
          const drawn = mustPaint(written, `--gr-${name}`)
          // Why: a T-366 row's color is moved per hue (CF-2); monochrome keeps the T-236 lightness (T-294, CR-693).
          const specTableRowId = ROW_OF_PROPERTY.get(name)
          const shifted = specTableRowId !== undefined && T366_SHIFTED_ROWS.includes(specTableRowId)
          const colored = shifted
            ? mustPaint(writtenOf(t236(specTableRowId), preference, hue), `T-236 ${specTableRowId}`)
            : mustPaint(off.get(name) ?? '', `--gr-${name} (color)`)
          expect(isGray(drawn), `--gr-${name} is not gray: ${written}`).toBe(true)
          expect(samePaint(drawn, grayOf(colored)), `--gr-${name}: ${written} vs ${off.get(name)}`).toBe(true)
        }
      })
    }
  }
})

describe(`CR-592 (3) FR-041 "${CLAUSE_ANY_HUE_COLUMN}" / "${CLAUSE_FOLLOW_T236}" -- monochrome off`, () => {
  for (const preference of PREFERENCES) {
    for (const hue of HUES) {
      it(`${preference}, hue ${hue}: every "-" row is its T-236 value, with no theme hue put in`, () => {
        for (const id of DRAWN_FIXED_TASK_GROUPS) {
          const off = exportColorOf(id, hue, preference, false) ?? ''
          const inherited = inheritedRowOf(id)
          if (inherited !== null) {
            expect(off, `${id} inherits ${inherited}`).toBe(exportColorOf(inherited, hue, preference, false))
            continue
          }
          const wanted = writtenOf(t236(id), preference, hue)
          expect(samePaint(mustPaint(off, `export ${id}`), mustPaint(wanted, `T-236 ${id}`)), `${id}: ${off} vs ${wanted}`).toBe(true)
          expect(off, `${id} moved with the theme hue`).toBe(exportColorOf(id, S_73_DEFAULT, preference, false))
        }
        for (const name of FIXED_NAMES) {
          const specTableRowId = NAME_TO_TASK_GROUP[name] ?? ''
          const written = propertyOf(theme(preference, hue, false), name)
          const wanted = writtenOf(t236(specTableRowId), preference, hue)
          expect(samePaint(mustPaint(written, name), mustPaint(wanted, specTableRowId)), `${name} (${specTableRowId}): ${written} vs ${wanted}`).toBe(true)
        }
      })

      it(`${preference}, hue ${hue}: under monochrome a "-" row does not move with the theme hue either`, () => {
        for (const id of DRAWN_FIXED_TASK_GROUPS) {
          expect(exportColorOf(id, hue, preference, true), id).toBe(exportColorOf(id, S_73_DEFAULT, preference, true))
        }
        for (const name of FIXED_NAMES) {
          expect(propertyOf(theme(preference, hue, true), name), name).toBe(
            propertyOf(theme(preference, S_73_DEFAULT, true), name),
          )
        }
      })
    }
  }
})

describe(`CR-592 (4) FR-041 "${CLAUSE_SAME_VALUE}" -- "-" rows too`, () => {
  const both = FIXED_NAMES.filter((name) => DRAWN_FIXED_TASK_GROUPS.includes(NAME_TO_TASK_GROUP[name] ?? ''))

  it('premise: at least one "-" row is painted by both the screen and the picture', () => {
    expect(both.length).toBeGreaterThan(0)
  })

  for (const preference of PREFERENCES) {
    for (const hue of HUES) {
      for (const monochrome of [true, false]) {
        it(`${preference}, hue ${hue}, monochrome ${monochrome}: --gr-<name> equals the export's color for the same "-" row`, () => {
          for (const name of both) {
            const specTableRowId = NAME_TO_TASK_GROUP[name] ?? ''
            expect(propertyOf(theme(preference, hue, monochrome), name), `${name} (${specTableRowId})`).toBe(
              exportColorOf(specTableRowId, hue, preference, monochrome),
            )
          }
        })
      }
    }
  }
})
