// File: cr-811-the-comment-box-font-size-is-8-to-24-and-10-by-default.test: CR-811: the comment box font size is CommentBox.fontSizePx (AT-168), 8..24 px (S-624), and 10 px when null.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/json-codec'
import type { HumanInput, PointerInput, PointerPhase } from '../../src/adapter/input-command-translator/input-command-translator'
import type { ScreenPart, ScreenSurface, ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { SETTINGS_CONSTANTS, SETTINGS_DEFAULTS } from '../../src/entity/document-model/document-settings/document-settings'
import type { CommentGeometry, Point } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import type { ScreenRect } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { frameLoop, type FrameEnvironment, type FrameLoop, type ScreenWiring } from '../../src/framework/single-html-shell/frame-loop'
import { editAnnotation } from '../../src/use-case/edit-document/edit-annotation'
import { commandsOf, commentBoxOf, documentOf, fieldOf, panelOf, itemOf, propertyLabelOf } from '../contract/cr-606-stage'
import { specTable, unbroken } from '../contract/spec-table'
import { DEFAULT_DISPLAY_RATIO } from '../fixtures/display-scale'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'
import { minorAfter } from '../fixtures/grs-json-version'
import { shownAsSvg } from '../beneath-picture-svg'

const SPEC = join(process.cwd(), 'docs', 'spec')
const REQUIREMENTS = unbroken(readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8').replace(/\r\n/g, '\n'))
const ERD_DETAIL = unbroken(readRepoFile(join(SPEC, '_assets', 'fig-erd-detail.md'), 'utf8').replace(/\r\n/g, '\n'))
const DOCUMENT_COMMANDS = readRepoFile(join(SPEC, '_assets', 'tbl-document-commands.md'), 'utf8').replace(/\r\n/g, '\n')

// Spec: FR-019
const NULL_DRAWS_DEFAULT =
  '字の大きさの列（`AT-168`）が `null` のとき、`GRS` は、表 T-217 の `S-624` の既定で描くこと'
const DEFAULT_NOT_STEP = '`GRS` は、字の大きさの既定を文書の文字サイズ（表 T-215）に従わせないこと'
const PLACED_WITH_NULLS = 'コメントボックスを置くとき（`_assets/tbl-document-commands.md` の 表 T-108 の `CM-46`）、`GRS` は、3 つの色をテーマの色とし、線の太さを 表 T-217 の `S-374`、塗りの不透明度を `S-375`、字の大きさ（`AT-168`）を `S-624` の既定とすること'
// Spec: FR-097, IMPS-1030
const SIZE_IS_OWN_OR_DEFAULT =
  '箱の `CommentBox.style.font.sizePx`（`_assets/fig-erd-detail.md` の `AT-168`）が `null` でないとき、`GRS` は、箱の文字の大きさを `sizePx` の値（px）とすること。箱の `sizePx` が `null` のとき、`GRS` は、箱の文字の大きさを `_assets/tbl-settings.md` の 表 T-217 の `S-624` の既定とすること。`GRS` は、1 行の高さを、文字の大きさに等しいものとして数えること。'
// Spec: IMPS-1031
const RANGE_IS_S_624 =
  '`GRS` は、`AT-168` の範囲を、`_assets/tbl-settings.md` の 表 T-217 の `S-624` とすること。`GRS` は、範囲の外の値を置く命令（`_assets/tbl-document-commands.md` の 表 T-108 の `CM-109`）を拒むこと。`GRS` は、読んだ値を範囲へ寄せて描くこと（`FR-019` の太さと同じ規則）。'
// Spec: IMPS-1027
const WIDTH_FROM_ESTIMATE = '`GRS` は、箱の幅を `FR-093` の概算で求めること。`GRS` は、文字の実寸を測らないこと。'
const BELOW_FONT_MIN = '既定と下限は、和文の可読の下限として置いた 12px（表 T-201 の `S-8` の注）を割る'
// Spec: FR-077
const FLOOR_NOT_APPLIED = '`GRS` は、コメントボックスの文字の大きさに、`FR-077` の可読の下限を当てないこと。'
const BOX_FONT_NOT_FLOORED = 'コメントボックスの字は本要求の下限に当てない（`FR-097`、利用者が定めた）。'
// Spec: FR-006
const FR_006_FONT_SIZE_BELOW_BODY = '`GRS` は、コメントボックスの字の大きさ（表 T-016 の `PR-50`）の行を、本文の欄（`PR-21`）のすぐ下に置くこと。`GRS` は、コメントボックスの字の大きさの行を、見た目の行に数えないこと。'
const FR_006_LOOK_ORDER = '`GRS` は、どの対象でも、見た目の行を 枠線の幅 → 枠線の色 → 塗りの色 → 塗りの透過率 → 字の色 の順に並べること。'
// Spec: PR-48
const PR_48_BELOW_FONT_SIZE = '本文の欄・フォントサイズの欄（`PR-50`）・ハイパーリンクの 2 つの欄（`PR-53`・`PR-54`）のすぐ下に置く'
// Spec: PR-50
const PR_50_SHOWS_DEFAULT = '列が `null` の箱は、既定の値（`_assets/tbl-settings.md` の表 T-217 の `S-624`）を欄に出す'
const PR_50_EMPTY_IS_NULL = '欄を空にして確定すると `null` に戻る。'
// Spec: AT-168
const MISSING_COLUMN_DEFAULT_DIFFERS =
  '`AT-168` だけは、列を足す前の造りが文書の文字サイズで描いていた大きさと違う既定（同表の `S-624`）で描く'

const cellOf = (table: string, row: string, heading: string): string => {
  const found = specTable(table).rows.find((one) => one.id === row)
  if (found === undefined) throw new Error(`table ${table} has no row ${row}`)
  const cell = found.by[heading]
  if (cell === undefined) throw new Error(`table ${table} has no column ${heading}`)
  return cell
}

const oneNumberIn = (cell: string, what: string): number => {
  const numbers = cell.replace(/`/g, '').match(/-?\d+(?:\.\d+)?/g) ?? []
  if (numbers.length !== 1) throw new Error(`${what} does not hold one number: ${cell}`)
  return Number(numbers[0])
}

// Spec: S-624
const LOW = oneNumberIn(cellOf('T-217', 'S-624', '下限'), 'S-624 lower bound')
const HIGH = oneNumberIn(cellOf('T-217', 'S-624', '上限'), 'S-624 upper bound')
const DEFAULT = oneNumberIn(cellOf('T-217', 'S-624', '既定'), 'S-624 default')

// Spec: T-215
const STEP_SIZE = {
  S: oneNumberIn(cellOf('T-215', 'S-121', '値'), 'S-121'),
  M: oneNumberIn(cellOf('T-215', 'S-122', '値'), 'S-122'),
  L: oneNumberIn(cellOf('T-215', 'S-123', '値'), 'S-123'),
} as const
type Step = keyof typeof STEP_SIZE

const TEMPLATE = JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as Record<string, Record<string, unknown>>

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'] as const
type Letter = (typeof LETTERS)[number]
const ROW: Readonly<Record<Letter, string>> = Object.fromEntries(
  LETTERS.map((letter, index) => [letter, `3a000000-0000-4000-8000-00000000000${String(index + 1)}`]),
) as Record<Letter, string>

const NOTE_ID = '3c000000-0000-4000-8000-000000000001'
const OTHER_NOTE_ID = '3c000000-0000-4000-8000-000000000002'

const day = (d: number): string => `2026-04-${String(d).padStart(2, '0')}T00:00:00`
const PX_PER_DAY_AT_1X = 20 / DEFAULT_DISPLAY_RATIO

interface NoteSpec {
  readonly id?: string
  readonly text?: string
  readonly fontSizePx?: number | null
}

interface Fixture {
  readonly notes?: readonly NoteSpec[]
  readonly step?: Step
  readonly zoomFactor?: number
}

const sizeOf = (spec: NoteSpec): number => spec.fontSizePx ?? DEFAULT

const noteRecord = (spec: NoteSpec): Record<string, unknown> => ({
  id: spec.id ?? NOTE_ID,
  ...((spec.text ?? 'Note') === '' ? {} : { text: spec.text ?? 'Note' }),
  style: {
    fill: { color: { type: 'theme' }, opacityPercent: 100 },
    stroke: { color: { type: 'theme' }, opacityPercent: 100, widthPx: 1 },
    font: { color: { type: 'theme' }, sizePx: sizeOf(spec) },
  },
  leaderTarget: { type: 'freePoint', dateTime: day(10), taskGroupId: ROW.E, taskGroupTopOffsetPercent: 50 },
  bodyOffsetPx: { dx: 60, dy: -60 },
})

const PRESET: Readonly<Record<Step, string>> = { S: 'small', M: 'medium', L: 'large' }

function fixtureDocument(fixture: Fixture = {}): Document {
  const template = structuredClone(TEMPLATE)
  const schedule = template['scheduleData'] as Record<string, unknown>
  const zoomX = (PX_PER_DAY_AT_1X / SETTINGS_CONSTANTS.pxPerDayAt1x) * (fixture.zoomFactor ?? 1)
  return {
    '$schema': template['$schema'],
    grsJsonVersion: template['grsJsonVersion'],
    documentStamp: template['documentStamp'],
    documentSettings: {
      ...(template['documentSettings'] as Record<string, unknown>),
      ...(fixture.step === undefined ? {} : { fontSizePreset: PRESET[fixture.step] }),
      dayWidthPx: (SETTINGS_DEFAULTS['dayWidthPx'] as number) * zoomX,
      scrollPosition: {
        type: 'fixed',
        leftEdgeDay: '2026-04-01',
        leftEdgeDayOffsetPercent: 0,
        topEdgeTaskGroupId: ROW.A,
        topEdgeTaskGroupOffsetPercent: 0,
      },
    },
    scheduleData: {
      scheduleDataTimeZone: schedule['scheduleDataTimeZone'],
      highestIssuedUid: 100,
      project: schedule['project'],
      calendars: schedule['calendars'],
      taskGroups: LETTERS.map((letter, order) => ({
        id: ROW[letter],
        name: `task group ${letter}`,
        siblingIndex: order,
      })),
      commentBoxes: (fixture.notes ?? [{}]).map(noteRecord),
    },
  } as unknown as Document
}

const SCREEN: FrameEnvironment = { width: 1200, height: 700, appHeaderHeight: 0, scrollbarThickness: 0 }

const realRaf = (globalThis as Record<string, unknown>)['requestAnimationFrame']

afterEach(() => {
  if (realRaf === undefined) delete (globalThis as Record<string, unknown>)['requestAnimationFrame']
  else (globalThis as Record<string, unknown>)['requestAnimationFrame'] = realRaf
})

interface Stage {
  readonly loop: FrameLoop
  send(input: HumanInput): void
  commitField(commit: unknown): void
  lastSvg(): string
}

function stageOf(document: Document): Stage {
  const waiting: ((time: number) => void)[] = []
  ;(globalThis as Record<string, unknown>)['requestAnimationFrame'] = (callback: (time: number) => void): number =>
    waiting.push(callback)
  const drain = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
      for (const callback of waiting.splice(0, waiting.length)) callback(turn)
    }
  }
  let commit: unknown = null
  const surface: ScreenSurface = {
    showScreenView: (_view: ScreenView) => undefined,
    readFieldCommit: () => {
      const one = commit
      commit = null
      return one as never
    },
    readScreenPartAt: (): ScreenPart | null => null,
  }
  const wiring: ScreenWiring = { surface, language: 'en' }
  let svg = ''
  const loop = frameLoop({ showBeneathPicture: shownAsSvg((drawn: string) => void (svg = drawn)) } as never, document, SCREEN, wiring)
  drain()
  return {
    loop,
    send: (input) => {
      loop.receiveInput(input)
      drain()
    },
    commitField: (one) => {
      commit = one
      loop.receiveInput({ kind: 'key', key: 'Enter', modifiers: { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false } })
      drain()
    },
    lastSvg: () => svg,
  }
}

const stage = (fixture: Fixture = {}): Stage => stageOf(fixtureDocument(fixture))

const NO_MODIFIERS = { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false }
const pointer = (phase: PointerPhase, at: Point): PointerInput => ({
  kind: 'pointer',
  phase,
  button: 'left',
  x: at.x,
  y: at.y,
  modifiers: { ...NO_MODIFIERS },
  clickCount: 1,
})
const undo = (built: Stage): void => built.send({ kind: 'key', key: 'Z', modifiers: { ...NO_MODIFIERS, isCtrlPressed: true } })

const drawnNote = (loop: FrameLoop, id: string = NOTE_ID): CommentGeometry => {
  const values = loop.current()
  if (values === null) throw new Error('the loop has run no frame')
  const found = values.geometry.commentBoxes.find((one) => one.id === id)
  if (found === undefined) throw new Error(`the frame drew no comment box ${id}`)
  return found
}

const centerOf = (box: ScreenRect): Point => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 })

const storedNote = (document: Document, id: string = NOTE_ID): Record<string, unknown> => {
  const found = (document.scheduleData.commentBoxes as unknown as readonly Record<string, unknown>[]).find((one) => one['id'] === id)
  if (found === undefined) throw new Error(`the document has no comment box ${id}`)
  return structuredClone(found)
}

const storedSize = (document: Document, id: string = NOTE_ID): unknown =>
  ((storedNote(document, id)['style'] as Record<string, any> | undefined)?.['font'] as Record<string, unknown> | undefined)?.['sizePx']

const attributeOf = (tag: string, name: string): string | null => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? null

describe('CR-811 premises: the clauses these cases read, and the numbers they stand on', () => {
  it('FR-019, FR-097, FR-077, FR-006, T-016 PR-50 and 05-07-design say it, word for word', () => {
    // Why: retired by JDG-3309 (CR-851): a comment box always holds style.font.sizePx, so FR-019 lost its null sentence.
    for (const clause of [DEFAULT_NOT_STEP, PLACED_WITH_NULLS, SIZE_IS_OWN_OR_DEFAULT, RANGE_IS_S_624, WIDTH_FROM_ESTIMATE, BELOW_FONT_MIN, FLOOR_NOT_APPLIED, BOX_FONT_NOT_FLOORED, FR_006_FONT_SIZE_BELOW_BODY, FR_006_LOOK_ORDER]) {
      expect(REQUIREMENTS, 'the requirements lost a clause').toContain(clause)
    }
    // Why: retired by JDG-3306 (CR-851): the beta GRS opens no alpha file, so IMPS-1309 (missing look columns read as null) left.
    const items = unbroken(readRepoFile(join(SPEC, '_assets', 'tbl-property-items.md'), 'utf8').replace(/\r\n/g, '\n').replace(/<br>/g, ''))
    expect(items, 'T-016 lost the PR-50 default clause').toContain(PR_50_SHOWS_DEFAULT)
    expect(items, 'T-016 lost the PR-50 empty clause').toContain(PR_50_EMPTY_IS_NULL)
    expect(items, 'T-016 lost the PR-48 placing clause').toContain(PR_48_BELOW_FONT_SIZE)
  })

  it('AT-168 is CommentBox.fontSizePx, an integer that takes null; CM-109 is editCommentBox; S-624 is 8..24 with default 10; T-215 is S 7.5 / M 8.75 / L 10', () => {
    expect(ERD_DETAIL).toContain('| AT-168 | `CommentBoxStyle` | `font.sizePx` | 整数（8〜24） | 否 |')
    expect(DOCUMENT_COMMANDS).toContain('| CM-109 | `CommentBox` | `editCommentBox` |')
    expect([LOW, HIGH, DEFAULT]).toEqual([8, 24, 10])
    expect(STEP_SIZE).toEqual({ S: 7.5, M: 8.75, L: 10 })
  })
})

describe(`FR-019: ${NULL_DRAWS_DEFAULT}`, () => {
  for (const step of ['S', 'M', 'L'] as const) {
    it(`null at font step ${step} (step size ${String(STEP_SIZE[step])}) draws ${String(DEFAULT)} px (${DEFAULT_NOT_STEP})`, () => {
      const built = stage({ step, notes: [{ fontSizePx: null }] })
      expect(drawnNote(built.loop).fontSize).toBe(DEFAULT)
    })
  }

  it('premise: the step sizes S and M are not the default, so a size that followed the step would show', () => {
    expect(STEP_SIZE.S).not.toBe(DEFAULT)
    expect(STEP_SIZE.M).not.toBe(DEFAULT)
  })

  it(`a value of its own wins over the default: 18 px at step S, M and L (${SIZE_IS_OWN_OR_DEFAULT.slice(0, 40)}...)`, () => {
    for (const step of ['S', 'M', 'L'] as const) {
      const built = stage({ step, notes: [{ fontSizePx: 18 }] })
      expect(drawnNote(built.loop).fontSize, `step ${step}`).toBe(18)
    }
  })

  // Spec: IMPS-1028
  it('the text lines of the picture carry the drawn size', () => {
    const svg = stage({ notes: [{ fontSizePx: 20, text: 'one\ntwo' }] }).lastSvg()
    const lines = [...svg.matchAll(/<text\b[^>]*data-figure="comment-[^"]*-line-\d+"[^>]*>/g)].map((one) => one[0])
    expect(lines.length).toBeGreaterThanOrEqual(2)
    for (const tag of lines) expect(Number(attributeOf(tag, 'font-size')), tag).toBe(20)
  })

  it(`${NULL_DRAWS_DEFAULT} -- a null box and a box holding exactly the default draw the same body, at every step`, () => {
    for (const step of ['S', 'M', 'L'] as const) {
      const nullBox = drawnNote(stage({ step, notes: [{ fontSizePx: null }] }).loop)
      const defaultBox = drawnNote(stage({ step, notes: [{ fontSizePx: DEFAULT }] }).loop)
      expect(defaultBox.body, `step ${step}`).toEqual(nullBox.body)
      expect(defaultBox.fontSize, `step ${step}`).toEqual(nullBox.fontSize)
    }
  })

  it('the size does not follow the zoom: the same box at half and twice the zoom draws the same size', () => {
    for (const zoomFactor of [0.5, 1, 2]) {
      expect(drawnNote(stage({ zoomFactor, notes: [{ fontSizePx: 17 }] }).loop).fontSize, `zoom x${zoomFactor}`).toBe(17)
    }
  })
})

describe(`FR-097: ${RANGE_IS_S_624}`, () => {
  it('a stored value inside the range is drawn as it stands, at both bounds', () => {
    for (const size of [LOW, 12, HIGH]) {
      expect(drawnNote(stage({ notes: [{ fontSizePx: size }] }).loop).fontSize, `stored ${size}`).toBe(size)
    }
  })

  it('a stored 30 and a stored 5 are refused on open (RS-25), at the size pointer', () => {
    for (const stored of [30, 5]) {
      const read = documentFromJson(JSON.stringify(grsJsonFileOf(fixtureDocument({ notes: [{ fontSizePx: stored }] }))))
      expect(read.ok, `stored ${stored}`).toBe(false)
      if (read.ok) continue
      expect(read.reason, `stored ${stored}`).toBe('RS-25')
      expect(read.faults.map((fault) => fault.at), `stored ${stored}`).toContain('/scheduleData/commentBoxes/0/style/font/sizePx')
    }
  })

  // Why: with no clamp on read (JDG-4120), the bounds themselves are what opens: read and drawn as they stand.
  it('a box read holding the bound itself has the same body as a box built with the bound', () => {
    for (const bound of [HIGH, LOW]) {
      const read = documentFromJson(JSON.stringify(grsJsonFileOf(fixtureDocument({ notes: [{ fontSizePx: bound }] }))))
      if (!read.ok) throw new Error(`bound ${bound} refused: ${JSON.stringify(read.faults)}`)
      expect(drawnNote(stageOf(read.document).loop).body, `bound ${bound}`).toEqual(drawnNote(stage({ notes: [{ fontSizePx: bound }] }).loop).body)
    }
  })

  // Spec: IMPS-803, IMPS-1032
  it(`${FLOOR_NOT_APPLIED} -- 8, 9 and the default 10 are below the readable floor of 12 px and are still drawn as they stand (${BELOW_FONT_MIN})`, () => {
    for (const step of ['S', 'M', 'L'] as const) {
      for (const size of [8, 9, 10]) {
        expect(drawnNote(stage({ step, notes: [{ fontSizePx: size }] }).loop).fontSize, `step ${step} size ${size}`).toBe(size)
      }
    }
  })

  it(`${BOX_FONT_NOT_FLOORED} -- the default 10 is not raised to the floor for a null box`, () => {
    expect(drawnNote(stage({ step: 'L', notes: [{ fontSizePx: null }] }).loop).fontSize).toBe(10)
  })
})

describe(`FR-097: ${SIZE_IS_OWN_OR_DEFAULT.slice(0, 80)}... -- the body box follows the box's own size`, () => {
  const TEXT = 'Note about this task\nsecond line'
  const bodyAt = (size: number | null, step?: Step): ScreenRect =>
    drawnNote(stage({ ...(step === undefined ? {} : { step }), notes: [{ text: TEXT, fontSizePx: size }] }).loop).body

  it('a bigger size gives a taller and a wider body for the same text', () => {
    const small = bodyAt(10)
    const big = bodyAt(22)
    expect(big.height, 'taller').toBeGreaterThan(small.height)
    expect(big.width, 'wider').toBeGreaterThan(small.width)
  })

  it('one line height is the size: the height grows by lines x the size difference (2 lines, 10 to 22 px)', () => {
    expect(bodyAt(22).height - bodyAt(10).height).toBeCloseTo(2 * (22 - 10), 6)
  })

  it(`${WIDTH_FROM_ESTIMATE} -- the estimate scales with the size: the text width at 24 px is twice the text width at 12 px`, () => {
    // Why: the inner margin is drawn at the display ratio, so it is read off the height (2 lines x size + 2 margins).
    const margin = (bodyAt(12).height - 2 * 12) / 2
    expect(margin, 'premise: a positive inner margin').toBeGreaterThan(0)
    const text = (size: number): number => bodyAt(size).width - 2 * margin
    expect(text(24)).toBeCloseTo(2 * text(12), 6)
    expect(text(18)).toBeCloseTo(1.5 * text(12), 6)
  })

  it('a null box takes the default: the body at step M equals the body of a 10 px box (not a step-size box)', () => {
    const built = stage({ step: 'M', notes: [{ text: TEXT, fontSizePx: null }] })
    expect(drawnNote(built.loop).body).toEqual(bodyAt(DEFAULT, 'M'))
    expect(drawnNote(built.loop).body).not.toEqual(bodyAt(STEP_SIZE.M, 'M'))
  })

  it('an empty text still gets a body no smaller than its own font size, in both directions (FR-097 floor)', () => {
    const body = drawnNote(stage({ notes: [{ text: '', fontSizePx: 20 }] }).loop).body
    expect(body.width).toBeGreaterThanOrEqual(20)
    expect(body.height).toBeGreaterThanOrEqual(20)
  })
})

describe(`T-108 CM-109: ${RANGE_IS_S_624.slice(0, 60)}...`, () => {
  type Command = Parameters<typeof editAnnotation>[1]

  const refusalOf = (command: Command): { command?: string; rule: string } | null => {
    const result = editAnnotation(fixtureDocument(), command)
    if (result.ok) return null
    expect(result.refusals).toHaveLength(1)
    return result.refusals[0] as { command?: string; rule: string }
  }

  const acceptedSize = (command: Command): unknown => {
    const result = editAnnotation(fixtureDocument(), command)
    if (!result.ok) throw new Error(`refused: ${JSON.stringify(result.refusals)}`)
    return storedSize(result.document)
  }

  const sizeCommand = (commentBoxId: string, sizePx: number): Command => ({ type: 'editCommentBox', commentBoxId, set: { style: { font: { sizePx } } } })
  const nullSizeCommand = (commentBoxId: string): Command => ({ type: 'editCommentBox', commentBoxId, clear: ['/style/font/sizePx'] }) as unknown as Command

  it('CM-109 places 8 and 24 (the bounds) and a size in between; a clear of the size is refused', () => {
    for (const size of [8, 24, 10, 14, 17]) {
      expect(acceptedSize(sizeCommand(NOTE_ID, size)), `size ${String(size)}`).toBe(size)
    }
    expect(refusalOf(nullSizeCommand(NOTE_ID)), 'a clear of /style/font/sizePx').not.toBeNull()
  })

  it('CM-109 refuses 7, 25 and 12.5 (outside 8..24 or not whole)', () => {
    for (const size of [7, 25, 12.5]) {
      expect(refusalOf(sizeCommand(NOTE_ID, size)), `size ${size}`).toEqual(
        expect.objectContaining({ command: 'CM-109', rule: 'S-624' }),
      )
    }
  })

  it('CM-109 also refuses 0, a negative size and 100', () => {
    for (const size of [0, -12, 100]) {
      expect(refusalOf(sizeCommand(NOTE_ID, size)), `size ${size}`).not.toBeNull()
    }
  })

  it('a refusal leaves the document as it was', () => {
    const before = fixtureDocument()
    const result = editAnnotation(before, sizeCommand(NOTE_ID, 25))
    expect(result.ok).toBe(false)
    expect(storedSize(before)).toBe(DEFAULT)
  })

  it('CM-109 refuses a note that does not exist (AT-110)', () => {
    expect(refusalOf(sizeCommand('3c000000-0000-4000-8000-0000000000ff', 12))).toEqual(
      expect.objectContaining({ command: 'CM-109', rule: 'AT-110' }),
    )
  })

  it('CM-109 writes the other box not at all', () => {
    const document = fixtureDocument({ notes: [{}, { id: OTHER_NOTE_ID }] })
    const result = editAnnotation(document, sizeCommand(NOTE_ID, 20))
    if (!result.ok) throw new Error(`refused: ${JSON.stringify(result.refusals)}`)
    expect(storedSize(result.document, NOTE_ID)).toBe(20)
    expect(storedSize(result.document, OTHER_NOTE_ID)).toBe(DEFAULT)
  })

  it(`${PLACED_WITH_NULLS} -- createCommentBox (CM-46) leaves fontSizePx null`, () => {
    const result = editAnnotation(fixtureDocument(), {
      type: 'createCommentBox',
      commentBoxId: OTHER_NOTE_ID,
      leaderTarget: { type: 'freePoint', dateTime: day(20), taskGroupId: ROW.E, taskGroupTopOffsetPercent: 50 },
    })
    if (!result.ok) throw new Error(`refused: ${JSON.stringify(result.refusals)}`)
    expect(storedSize(result.document, OTHER_NOTE_ID), 'style.font.sizePx is missing').toBe(DEFAULT)
  })

  it('a placed size is drawn at once: the box takes the new size and one undo (FR-031) brings the old one back', () => {
    const built = stage({ step: 'M', notes: [{ fontSizePx: 14 }] })
    const note = drawnNote(built.loop)
    built.send(pointer('down', centerOf(note.body)))
    built.send(pointer('up', centerOf(note.body)))
    built.commitField({ row: 'PR-50', key: { holder: 'commentBox', id: NOTE_ID, column: 'style.font.sizePx' }, text: '20' })
    expect(storedSize(built.loop.document()), 'premise: the commit wrote 20').toBe(20)
    expect(drawnNote(built.loop).fontSize).toBe(20)
    undo(built)
    expect(storedSize(built.loop.document()), 'one undo left the new size').toBe(14)
    expect(drawnNote(built.loop).fontSize).toBe(14)
  })

  it('one undo of a first size on a null box brings back null, which draws the default again', () => {
    const built = stage({ step: 'M', notes: [{ fontSizePx: null }] })
    const note = drawnNote(built.loop)
    built.send(pointer('down', centerOf(note.body)))
    built.send(pointer('up', centerOf(note.body)))
    built.commitField({ row: 'PR-50', key: { holder: 'commentBox', id: NOTE_ID, column: 'style.font.sizePx' }, text: '20' })
    expect(drawnNote(built.loop).fontSize, 'premise: 20 was drawn').toBe(20)
    undo(built)
    expect(storedSize(built.loop.document())).toBe(DEFAULT)
    expect(drawnNote(built.loop).fontSize).toBe(DEFAULT)
  })
})

describe('GRS JSON read: a comment box missing style.font.sizePx gets nothing added, and the schema refuses it (RS-25)', () => {
  const withoutColumn = (schemaVersion?: string): string => {
    const document = JSON.parse(JSON.stringify(fixtureDocument())) as Record<string, any>
    for (const note of document['scheduleData']['commentBoxes'] as Record<string, any>[]) delete note['style']['font']['sizePx']
    if (schemaVersion !== undefined) document['grsJsonVersion'] = schemaVersion
    return JSON.stringify(grsJsonFileOf(document))
  }

  // Why: CR-905; a semver build has no older minor below 1.0.0, so the second case is the next minor.
  for (const [label, version] of [['the version this build writes', undefined], ['a newer minor version', minorAfter(String(TEMPLATE['grsJsonVersion']))]] as const) {
    it(`a comment box without fontSizePx is refused on open (${label}), at the size pointer (RS-25)`, () => {
      const read = documentFromJson(withoutColumn(version))
      expect(read.ok).toBe(false)
      if (read.ok) return
      expect(read.reason).toBe('RS-25')
      expect(read.faults.map((fault) => fault.at)).toContain('/scheduleData/commentBoxes/0/style/font/sizePx')
    })
  }

  it(`${MISSING_COLUMN_DEFAULT_DIFFERS} -- a note read without the column is refused, so it draws at no size, even at step L`, () => {
    const read = documentFromJson(withoutColumn())
    expect(read.ok, 'the template step').toBe(false)
    const document = JSON.parse(withoutColumn()) as Record<string, any>
    document['documentSettings']['fontSizePreset'] = 'large'
    expect(documentFromJson(JSON.stringify(document)).ok, 'step L').toBe(false)
  })

  it('a stored size inside the range is read as it stands, and one outside it is refused on open (not drawn clamped)', () => {
    for (const size of [8, 24, 14]) {
      const read = documentFromJson(JSON.stringify(grsJsonFileOf(fixtureDocument({ notes: [{ fontSizePx: size }] }))))
      if (!read.ok) throw new Error(`size ${size} refused: ${JSON.stringify(read.faults)}`)
      expect(storedSize(read.document), `size ${size}`).toBe(size)
    }
    for (const size of [30, 5]) {
      const read = documentFromJson(JSON.stringify(grsJsonFileOf(fixtureDocument({ notes: [{ fontSizePx: size }] }))))
      expect(read.ok, `size ${size}`).toBe(false)
      if (!read.ok) expect(read.reason, `size ${size}`).toBe('RS-25')
    }
  })
})

describe('T-016 PR-50 and FR-006: the Font Size row sits right after the body row in the comment box panel', () => {
  const NOTE = 'c1'
  const betaBox = (fontSizePx: number | null): Record<string, unknown> => {
    const { id: _id, ...beta } = noteRecord({ fontSizePx })
    return commentBoxOf(NOTE, { ...beta, leaderTarget: { ...(beta['leaderTarget'] as object), taskGroupId: 'g1' } })
  }
  const panelWith = (fontSizePx: number | null) =>
    panelOf(documentOf({ tasks: [], commentBoxes: [betaBox(fontSizePx)] }), { kind: 'commentBox', id: NOTE })

  it('PR-50 is a CommentBox row on style.font.sizePx taking a number', () => {
    const item = itemOf('PR-50')
    expect(item.columns).toEqual(['style.font.sizePx'])
    expect(item.appliesTo).toBe('CommentBox')
    expect(item.inputKinds).toEqual(['数値'])
  })

  // Spec: IMPS-9
  it(`${FR_006_FONT_SIZE_BELOW_BODY} -- the comment box panel lists PR-50 immediately after PR-21`, () => {
    const rows = panelWith(null).fields.map((one) => one.row)
    expect(rows).toContain('PR-21')
    expect(rows).toContain('PR-50')
    expect(rows.indexOf('PR-50')).toBe(rows.indexOf('PR-21') + 1)
    expect(rows.filter((one) => one === 'PR-50')).toHaveLength(1)
  })

  it(`${PR_48_BELOW_FONT_SIZE} -- the comment box panel lists PR-50, PR-53, PR-54 and PR-48 in a row`, () => {
    const rows = panelWith(null).fields.map((one) => one.row)
    expect(rows).toContain('PR-48')
    const from = rows.indexOf('PR-50')
    expect(rows.slice(from, from + 4)).toEqual(['PR-50', 'PR-53', 'PR-54', 'PR-48'])
  })

  it('the row carries one number control on CommentBox.fontSizePx, labelled フォントサイズ', () => {
    const field = fieldOf(panelWith(null), 'PR-50')
    expect(field.name).toBe(propertyLabelOf('PR-50'))
    expect(field.name).toBe('フォントサイズ')
    expect(field.isEditable).toBe(true)
    expect(field.controls).toHaveLength(1)
    const control = field.controls[0]!
    expect(control.kind).toBe('number')
    expect(control.key).toEqual({ holder: 'commentBox', id: NOTE, column: 'style.font.sizePx' })
  })

  it('the row shows the px unit', () => {
    const field = fieldOf(panelWith(null), 'PR-50')
    expect(field.unit ?? '', 'the unit word').toContain('px')
  })

  it(`${PR_50_SHOWS_DEFAULT} -- a null box shows ${String(DEFAULT)}, not an empty text; a held size shows as its number`, () => {
    expect(fieldOf(panelWith(null), 'PR-50').controls[0]!.text).toBe(String(DEFAULT))
    expect(fieldOf(panelWith(18), 'PR-50').controls[0]!.text).toBe('18')
  })

  it('the row does not appear for another holder: a task group panel has no PR-50', () => {
    const rows = panelOf(documentOf({ tasks: [], commentBoxes: [betaBox(null)] }), null, ['g1']).fields.map((one) => one.row)
    expect(rows).not.toContain('PR-50')
  })

  it('a committed number writes setCommentBoxFontSizePx', () => {
    const document = documentOf({ tasks: [], commentBoxes: [betaBox(14)] })
    const key = { holder: 'commentBox', id: NOTE, column: 'style.font.sizePx' } as never
    expect(commandsOf(document, { row: 'PR-50', key, text: '18' })).toEqual([
      { type: 'editCommentBox', commentBoxId: NOTE, set: { style: { font: { sizePx: 18 } } } },
    ])
  })

  it(`${PR_50_EMPTY_IS_NULL} -- an emptied field writes no command, and the field still shows the held size`, () => {
    const document = documentOf({ tasks: [], commentBoxes: [betaBox(18)] })
    const key = { holder: 'commentBox', id: NOTE, column: 'style.font.sizePx' } as never
    expect(commandsOf(document, { row: 'PR-50', key, text: '' })).toEqual([])
    expect(fieldOf(panelOf(document, { kind: 'commentBox', id: NOTE }), 'PR-50').controls[0]!.text).toBe('18')
  })
})

describe('control -- the checks here can go red', () => {
  it('two sizes draw two different bodies', () => {
    const a = drawnNote(stage({ notes: [{ fontSizePx: 10 }] }).loop).body
    const b = drawnNote(stage({ notes: [{ fontSizePx: 20 }] }).loop).body
    expect(a).not.toEqual(b)
  })

  it('one character off a quoted clause is not in the manuscript', () => {
    expect(REQUIREMENTS).not.toContain(RANGE_IS_S_624.replace('とすること。', 'としないこと。'))
  })
})
