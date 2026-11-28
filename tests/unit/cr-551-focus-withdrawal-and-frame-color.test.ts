// CR-551 JDG-406 / JDG-408: a withdrawn focus request lets its keys go (IN-5a), and the highlight box frame color field (PR-22, CV-9).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import type { InputModifiers } from '../../src/adapter/input-command-translator/input-command-translator'
import type { ScreenPart, ScreenSurface, ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import { frameLoop, type FrameLoop } from '../../src/framework/single-html-shell/frame-loop'
import { bare, bareAll, specTable, unbroken } from '../contract/spec-table'
import {
  byRole,
  selfAndDescendants,
  styleMap,
  surfaceOf,
  wire,
  type FakeElement,
  type FakeEvent,
  type Stage,
} from '../fixtures/fake-browser'
import { pointerOf, taskGroupDocument, taskOf, SCREEN, TEMPLATE } from './cr-541-stage'

const SPEC = join(process.cwd(), 'docs', 'spec')
const REQUIREMENTS = unbroken(readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8'))
const WORDS = JSON.parse(readRepoFile(join(SPEC, '_source', 'display-words.json'), 'utf8')) as {
  properties: { specTableRowId: string; label: { ja: string } }[]
  colorField: { part: string; text: { ja: string } }[]
}

const verticalIn = (table: string, id: string) => {
  const found = specTable(table).rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table} has no row ${id}`)
  return found
}
const wordOf = (part: string): string => WORDS.colorField.find((one) => one.part === part)?.text.ja ?? ''

const IN_5A_WITHDRAWN =
  '焦点を置く求めが取り下げられたとき（`IN-4` の `Esc`、欄の外の押し、パネルを閉じたとき、人が焦点を別の所へ動かしたとき、選択が変わったとき、求めた欄がパネルに無いとき）は、本段を当てない。'
const IN_5A_NOT_IN_PANEL = '求めた欄がパネルに無いこと（例: タスクグループを 2 つ選ぶとタスクグループ名の欄は描かれない）も取り下げに数える'
const CV_9_FRAME = '`GRS` は、ハイライトボックスの枠の欄にも透明（線なし）を並べること。'
const CV_9_ENTRANCE_WORD =
  '`GRS` は、テーマに戻す入口のツールチップを、欄の `null` が描く色の 表 T-236 の行の色相の欄が ○ ならテーマの色に従うことを言う語、— なら既定の色に従うことを言う語とすること。'
const CV_9_ORDER =
  '`GRS` は、色の欄の 2 段目に、1 段目に並べなかった名を 表 T-294 の行の順に並べ、名の後ろに透明の入口、カスタムカラーの入口の順に置くこと。'
const PR_22_NULL = '`null` ＝ 注記の色 `S-312`'

// Spec: SK-14
const PALETTE_KEY = bare(verticalIn('T-036', 'SK-14').cells[1] ?? '')
// Spec: T-016, PR-22
const PR_22 = verticalIn('T-016', 'PR-22')
const FRAME_ROW = PR_22.id
const FRAME_WORD = WORDS.properties.find((one) => one.specTableRowId === FRAME_ROW)?.label.ja ?? ''
// Spec: T-294
const TRANSPARENT = bare(verticalIn('T-294', 'S-324').cells[1] ?? '')
const BLUE = bare(verticalIn('T-294', 'S-319').cells[1] ?? '')
// Why: the beta palette names spell the two grays in camel case (CV-9; R7 of the GRS JSON mapping); table T-294 still prints them in lower case.
const PALETTE_NAME_OF: Readonly<Record<string, string>> = { dimgray: 'dimGray', lightgray: 'lightGray' }
const NAMED = specTable('T-294')
  .rows.map((row) => bare(row.cells[1] ?? ''))
  .filter((one) => one !== TRANSPARENT)
  .map((one) => PALETTE_NAME_OF[one] ?? one)
const NO_LINE_WORD = wordOf('noLine')
// Spec: CV-9, PR-22, T-236
// Why: the frame's null draws S-312; its hue column says theme or default.
const S_312_FOLLOWS_HUE = bare(verticalIn('T-236', 'S-312').by['色相追随'] ?? '') === '○'
const ENTRANCE_WORD = wordOf(S_312_FOLLOWS_HUE ? 'themeHint' : 'defaultColor')
const PROPERTIES_PANEL = bare(verticalIn('T-103', 'U-25').by['確定名（英）'] ?? '')

const GLOBAL = globalThis as unknown as Record<string, unknown>
const realRaf = GLOBAL['requestAnimationFrame']
afterEach(() => {
  if (realRaf === undefined) delete GLOBAL['requestAnimationFrame']
  else GLOBAL['requestAnimationFrame'] = realRaf
})

const NO_MODS: InputModifiers = { ctrl: false, shift: false, alt: false, meta: false }
const partOn = (part: string, entry: string | null, taskGroupId: string | null = null): ScreenPart =>
  ({ part, entry, format: null, taskGroupId, resourceUid: null, dividerPanel: null, noticeDismissKey: null }) as unknown as ScreenPart

interface Bench {
  readonly loop: FrameLoop
  readonly built: Stage
  click(x: number, y: number, part?: ScreenPart | null, mods?: Partial<InputModifiers>): void
  doubleClick(x: number, y: number, part?: ScreenPart | null, mods?: Partial<InputModifiers>): void
  pressOnPanel(): void
  press(part: string, entry: string): void
  key(key: string): void
  drain(): void
  view(): ScreenView
}

function fieldDrawn(built: Stage, row: string): boolean {
  let root: FakeElement
  try {
    root = built.root()
  } catch {
    return false
  }
  const panel = byRole(root, PROPERTIES_PANEL)[0]
  return panel !== undefined && selfAndDescendants(panel).some((one) => one.getAttribute('data-field-row') === row)
}

// Why: the host never lets the focus into a drawn field here, so a focus request stays pending until withdrawn.
function bench(document: Record<string, unknown>): Bench {
  const waiting: ((time: number) => void)[] = []
  GLOBAL['requestAnimationFrame'] = (callback: (time: number) => void): number => waiting.push(callback)
  const drain = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) for (const run of waiting.splice(0)) run(turn)
  }
  const built = wire({ preference: 'light', hue: 214 }, { 'App Header': SCREEN.appHeaderHeight })
  const drawn = surfaceOf(built)
  const views: ScreenView[] = []
  let aimed: ScreenPart | null = null
  const surface = {
    showScreenView: (view: ScreenView) => {
      views.push(view)
      drawn.showScreenView(view)
    },
    readFieldCommit: () => drawn.readFieldCommit(),
    readFieldEditNotices: () => (drawn as unknown as { readFieldEditNotices?: () => unknown[] }).readFieldEditNotices?.() ?? [],
    readScreenPartAt: () => aimed,
  } as unknown as ScreenSurface
  const loop = frameLoop({ showSvg: () => undefined } as never, document as never, SCREEN, {
    surface,
    language: 'ja',
    // Why: a field the panel drew keeps the focus out (false, asked again); a field it did not draw is told
    // as not there (null), the way a host that cannot find the element answers.
    focusPropertyField: (row: string) => (fieldDrawn(built, row) ? false : null),
  })
  drain()
  const send = (input: Parameters<FrameLoop['receiveInput']>[0]): void => {
    loop.receiveInput(input)
    drain()
  }
  return {
    loop,
    built,
    click: (x, y, part = null, mods = {}) => {
      aimed = part
      send(pointerOf('down', x, y, mods))
      send(pointerOf('up', x, y, mods))
      aimed = null
    },
    doubleClick: (x, y, part = null, mods = {}) => {
      aimed = part
      send(pointerOf('down', x, y, mods))
      send(pointerOf('up', x, y, mods))
      send({ ...pointerOf('down', x, y, mods), clickCount: 2 } as never)
      send({ ...pointerOf('up', x, y, mods), clickCount: 2 } as never)
      aimed = null
    },
    pressOnPanel: () => {
      aimed = partOn(PROPERTIES_PANEL, null)
      send(pointerOf('down', SCREEN.width - 40, 200))
      // Why: the release is heard before the next frame, and the click it causes lands before that frame too.
      loop.receiveInput(pointerOf('up', SCREEN.width - 40, 200))
      aimed = null
    },
    press: (part, entry) => {
      aimed = partOn(part, entry)
      send(pointerOf('down', 80, 120))
      send(pointerOf('up', 80, 120))
      aimed = null
    },
    key: (key) => send({ kind: 'key', key, modifiers: { ...NO_MODS } }),
    drain,
    view: () => views[views.length - 1] as ScreenView,
  }
}

// Why: the same event raiser tests/unit/property-date-field-delete-empties-the-date.test.ts uses on this fake.
function raise(built: Stage, node: FakeElement, type: string): FakeEvent {
  const event = {
    type,
    key: '',
    target: node,
    currentTarget: null,
    defaultPrevented: false,
    preventDefault(): void {
      ;(this as { defaultPrevented: boolean }).defaultPrevented = true
    },
    stopPropagation(): void {},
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

// Why: a pointer press reaches the shell as pointer input and the page as click, before the next frame; the
// shared fake has no dispatchEvent, so what the page dispatches is routed through raise().
function pointerPress(built: Bench, node: FakeElement): void {
  ;(node as unknown as { dispatchEvent: (event: Event) => boolean }).dispatchEvent = (event) => {
    raise(built.built, node, event.type)
    return true
  }
  built.pressOnPanel()
  raise(built.built, node, 'click')
  built.drain()
}

const TASK_GROUPS = [
  { id: 'g1', parentId: null },
  { id: 'g2', parentId: null },
  { id: 'g3', parentId: null },
]

function documentOf(highlight: Record<string, unknown> | null = null) {
  const document = taskGroupDocument(TASK_GROUPS, {
    scheduleCanvasElements: { ...TEMPLATE.documentSettings.scheduleCanvasElements, isProgressStatusMarkVisible: false },
  })
  document.scheduleData.tasks = TASK_GROUPS.map((one, index) =>
    taskOf(index + 1, { name: `Task${index + 1}`, start: '2026-04-06T08:00:00', finish: '2026-04-30T17:00:00', grs: { taskGroupId: one.id } }),
  )
  if (highlight !== null) document.scheduleData.highlightBoxes = [highlight]
  return document
}

const titleBox = (built: Bench, taskGroupId: string) => {
  const found = built.view().taskGroupPanel.titles.find((one) => one.taskGroupId === taskGroupId)?.box
  if (found === undefined) throw new Error(`the task group ${taskGroupId} is not drawn`)
  return found
}
const taskGroupPart = (taskGroupId: string): ScreenPart => partOn('Task Group Panel', null, taskGroupId)
const paletteShown = (built: Bench): boolean => built.view().commandPalette !== null

describe('IN-5a -- a withdrawn focus request lets its keys go', () => {
  it('IN-5a still says: 選択が変わったとき、求めた欄がパネルに無いとき ... 本段を当てない / 取り下げに数える', () => {
    expect(REQUIREMENTS).toContain(IN_5A_WITHDRAWN)
    expect(REQUIREMENTS).toContain(IN_5A_NOT_IN_PANEL)
    expect(PALETTE_KEY).toBe('P')
  })

  it('IN-5a: while the task-group-name focus request is pending, the key is held (premise of the two cases below)', () => {
    // Spec: IN-5a, MK-13
    const built = bench(documentOf())
    const box = titleBox(built, 'g1')
    built.doubleClick(box.x + box.width / 2, box.y + box.height / 2, taskGroupPart('g1'))
    const before = paletteShown(built)
    built.key(PALETTE_KEY)
    expect(paletteShown(built), 'the key is held for the field, not taken as SK-14').toBe(before)
  })

  it('IN-5a: 選択が変わったとき -- the request is withdrawn and the key works as SK-14 again', () => {
    // Spec: IN-5a, SK-14
    const built = bench(documentOf())
    const first = titleBox(built, 'g1')
    built.doubleClick(first.x + first.width / 2, first.y + first.height / 2, taskGroupPart('g1'))
    const second = titleBox(built, 'g3')
    built.click(second.x + second.width / 2, second.y + second.height / 2, taskGroupPart('g3'))
    const before = paletteShown(built)
    built.key(PALETTE_KEY)
    expect(paletteShown(built), IN_5A_WITHDRAWN).toBe(!before)
  })

  it('DFC-541 2, IN-5a: 選択が変わったとき -- a task group just added by HF-14 is being named; a press on another task group ends it', () => {
    // Spec: HF-14, T-109
    const addChild = specTable('T-109').rows.find(
      (one) => bareAll(one.by['面'] ?? '').includes('Task Group Panel') && /(^|[^0-9A-Za-z-])HF-14([^0-9-]|$)/.test(one.by['正'] ?? ''),
    )
    expect(addChild, 'table T-109 gives HF-14 an entrance on the Task Group Panel').toBeDefined()
    const built = bench(documentOf())
    built.click(10, 10, partOn('Task Group Panel', addChild?.id ?? null, 'g1'))
    const before = paletteShown(built)
    built.key(PALETTE_KEY)
    expect(paletteShown(built), 'premise: the added task group is being named, so the key is held for the field').toBe(before)
    const other = titleBox(built, 'g3')
    built.click(other.x + other.width / 2, other.y + other.height / 2, taskGroupPart('g3'))
    built.key(PALETTE_KEY)
    expect(paletteShown(built), IN_5A_WITHDRAWN).toBe(!before)
  })

  it('IN-5a control: two task groups chosen with Shift and no focus request -- the key works as SK-14', () => {
    // Spec: IN-5a, SK-14
    const built = bench(documentOf())
    const first = titleBox(built, 'g1')
    built.click(first.x + first.width / 2, first.y + first.height / 2, taskGroupPart('g1'))
    const second = titleBox(built, 'g2')
    built.click(second.x + second.width / 2, second.y + second.height / 2, taskGroupPart('g2'), { shift: true })
    const before = paletteShown(built)
    built.key(PALETTE_KEY)
    expect(paletteShown(built)).toBe(!before)
  })

  it('IN-5a: 求めた欄がパネルに無いとき (two task groups chosen with Shift, no task-group-name field) -- the key works as SK-14 again', () => {
    // Spec: IN-5a, SK-14, SL-1
    const built = bench(documentOf())
    const first = titleBox(built, 'g1')
    built.click(first.x + first.width / 2, first.y + first.height / 2, taskGroupPart('g1'))
    const second = titleBox(built, 'g2')
    built.doubleClick(second.x + second.width / 2, second.y + second.height / 2, taskGroupPart('g2'), { shift: true })
    const fields = built.view().propertiesPanel?.fields.map((one) => one.row) ?? []
    expect(fields, 'premise: with two task groups chosen the task-group-name field is not drawn').not.toContain('AT-53')
    const before = paletteShown(built)
    built.key(PALETTE_KEY)
    expect(paletteShown(built), IN_5A_NOT_IN_PANEL).toBe(!before)
  })
})

// Why: the alpha box with no fill and a null frame color, as the converter writes it (MAPPING HighlightBox rows):
// the theme fill at 50 percent and the theme frame line.
const HIGHLIGHT = {
  id: 'h1',
  style: {
    fill: { color: { type: 'theme' }, opacityPercent: 50 },
    stroke: { color: { type: 'theme' }, opacityPercent: 100, widthPx: 1 },
  },
  firstDay: '2026-04-06',
  lastDay: '2026-04-30',
  firstTaskGroupId: 'g1',
  lastTaskGroupId: 'g2',
}

// Spec: GR-14, MK-13
function panelOnHighlight(): Bench {
  const built = bench(documentOf(HIGHLIGHT))
  const box = built.loop.current()?.geometry.highlightBoxes.find((one) => one.id === 'h1')?.box
  if (box === undefined) throw new Error('the highlight box is not drawn')
  built.doubleClick(box.x, box.y + box.height / 2)
  if (built.view().propertiesPanel === null) {
    const placement = built.loop.current()?.layout.placements.find((one) => one.taskUid === 3)
    if (placement === undefined) throw new Error('the task is not drawn')
    built.doubleClick(placement.x + placement.width / 2, placement.y + placement.height / 2)
    built.click(box.x, box.y + box.height / 2)
  }
  return built
}

const frameField = (built: Bench): FakeElement[] => {
  const panel = byRole(built.built.root(), PROPERTIES_PANEL)[0]
  if (panel === undefined) return []
  return [...new Set(selfAndDescendants(panel).filter((one) => one.getAttribute('data-field-row') === FRAME_ROW).flatMap((one) => selfAndDescendants(one)))]
}
const frameGrid = (built: Bench): FakeElement => {
  const found = frameField(built).find((one) => /grid/.test(styleMap(one).get('display') ?? ''))
  if (found === undefined) throw new Error('the frame color field lays out no palette')
  return found
}
const choiceOf = (node: FakeElement): string => node.getAttribute('data-color-choice') ?? ''
// Why: CV-9 (CR-689) holds the names and every entrance in one grid of two rows.
const cellOf = (node: FakeElement): string => {
  if (node.getAttribute('data-color-theme-entry') !== null) return 'theme'
  if (node.getAttribute('data-color-custom-entry') !== null) return 'custom'
  if (node.getAttribute('data-color-transparent-slot') !== null) return 'empty'
  return choiceOf(node)
}

describe('PR-22 / CV-9 -- the highlight box frame color field', () => {
  it('PR-22 / CV-9 still say: HighlightBox strokeColor, null = S-312 / 枠の欄にも透明（線なし）を並べる / テーマに戻す入口の語', () => {
    expect(bare(PR_22.by['対象'] ?? '')).toBe('HighlightBox')
    expect(PR_22.by['列（`GRS JSON`）'] ?? '').toContain('`strokeColor`')
    expect(PR_22.by['備考'] ?? '').toContain(PR_22_NULL)
    expect(REQUIREMENTS).toContain(CV_9_FRAME)
    expect(REQUIREMENTS).toContain(CV_9_ENTRANCE_WORD)
    expect(REQUIREMENTS).toContain(CV_9_ORDER)
    expect(FRAME_WORD).not.toBe('')
    expect([NO_LINE_WORD, ENTRANCE_WORD].every((one) => one !== '')).toBe(true)
  })

  it('PR-22: selecting a highlight box shows the frame color field under the dictionary words', () => {
    // Spec: PR-22, FR-038, IR-1
    const built = panelOnHighlight()
    const field = built.view().propertiesPanel?.fields.find((one) => one.row === FRAME_ROW)
    expect(field, `fields: ${(built.view().propertiesPanel?.fields ?? []).map((one) => one.row).join(' ')}`).toBeDefined()
    expect(field?.name).toBe(FRAME_WORD)
  })

  it('CV-9: the frame field offers the names, the theme entrance (default tooltip), then transparent (no line) and Custom', () => {
    // Spec: CV-9, FR-019, PR-22
    const built = panelOnHighlight()
    const cells = frameGrid(built).children
    expect(cells.map(choiceOf).filter((one) => one !== '' && one !== TRANSPARENT)).toEqual(NAMED)
    expect(cells.slice(-2).map(cellOf), `${CV_9_FRAME} ${CV_9_ORDER}`).toEqual([TRANSPARENT, 'custom'])
    const transparent = cells.find((one) => choiceOf(one) === TRANSPARENT) as FakeElement
    expect(transparent.getAttribute('title'), 'the transparent entrance says no line').toBe(NO_LINE_WORD)
    const theme = cells.find((one) => cellOf(one) === 'theme')
    expect(theme?.getAttribute('title'), CV_9_ENTRANCE_WORD).toBe(ENTRANCE_WORD)
  })

  it('PR-22 / CM-55: a choice writes the box strokeColor, and one undo takes it back', () => {
    // Spec: PR-22, CM-110, SK-6
    const built = panelOnHighlight()
    const stroke = (): unknown => (built.loop.document().scheduleData.highlightBoxes ?? []).find((one) => one.id === 'h1')?.style.stroke?.color
    expect(stroke(), 'premise: the frame follows the theme').toEqual({ type: 'theme' })
    const blue = frameGrid(built).children.find((one) => choiceOf(one) === BLUE)
    if (blue === undefined) throw new Error('the frame field offers no blue')
    pointerPress(built, blue)
    expect(stroke()).toEqual({ type: 'palette', name: BLUE })
    built.press('App Header', 'IC-5')
    expect(stroke(), 'one undo step').toEqual({ type: 'theme' })
  })
})
