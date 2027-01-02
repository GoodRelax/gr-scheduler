// File: cr-551-row-fields-keys-and-color-field-settles.test: Unit tests: the task group fields carry their T-016 IDs, and the custom color input settles.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import type { ScreenPart, ScreenSurface, ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import { frameLoop, type FrameLoop } from '../../src/framework/single-html-shell/frame-loop'
import { bare, specTable, unbroken } from '../contract/spec-table'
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
import { shownAsSvg } from '../beneath-picture-svg'

const SPEC = join(process.cwd(), 'docs', 'spec')
const REQUIREMENTS = unbroken(readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8'))

const verticalIn = (table: string, id: string) => {
  const found = specTable(table).rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table} has no row ${id}`)
  return found
}

// Spec: T-016
const T_016 = specTable('T-016')
const t016RowOf = (subject: string, column: string): string => {
  const found = T_016.rows.find(
    (row) => bare(row.by['対象'] ?? '') === subject && [...(row.by['列（`GRS JSON`）'] ?? '').matchAll(/`([^`]+)`/g)].some((one) => one[1] === column),
  )
  if (found === undefined) throw new Error(`table T-016 has no ${subject} row for ${column}`)
  return found.id
}

// Spec: T-294
const TRANSPARENT = bare(verticalIn('T-294', 'S-324').cells[1] ?? '')
const BLUE = bare(verticalIn('T-294', 'S-319').cells[1] ?? '')


const IR_1 =
  '欄なら 表 T-016 の行 ID、入口なら `_assets/tbl-glossary.md` の 表 T-109 の行 ID、プロパティパネルのタスクグループ名の欄なら `_assets/fig-erd-detail.md` の `AT-53`、どれでもなければ文書の本体。'
const CV_9_HOST_INPUT =
  'カスタムカラーの入口を押したとき、`GRS` は、閲覧環境の色の入力（`input type=color`）の選ぶ窓を、カスタムカラーの入口の押下の続きとして直に開くこと。'
const CV_9_HOST_UNSEEN = '`GRS` は、閲覧環境の色の入力を、色の欄に見える形で描かないこと。'

const GLOBAL = globalThis as unknown as Record<string, unknown>
const realRaf = GLOBAL['requestAnimationFrame']
afterEach(() => {
  if (realRaf === undefined) delete GLOBAL['requestAnimationFrame']
  else GLOBAL['requestAnimationFrame'] = realRaf
})

const partOn = (part: string, entry: string | null, taskGroupId: string | null = null): ScreenPart =>
  ({ part, entry, format: null, taskGroupId, resourceUid: null, dividerPanel: null, notificationDismissKey: null }) as unknown as ScreenPart

interface Bench {
  readonly loop: FrameLoop
  readonly built: Stage
  doubleClickAt(x: number, y: number, part?: ScreenPart | null): void
  pressOnPanel(): void
  drain(): void
  settle(): Promise<void>
  view(): ScreenView
  svg(): string
}

// Why: settle() lets time pass and runs only the frames the page itself asked for, with no further input.
function bench(document: Record<string, unknown>): Bench {
  const waiting: ((time: number) => void)[] = []
  GLOBAL['requestAnimationFrame'] = (callback: (time: number) => void): number => waiting.push(callback)
  const drain = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) for (const run of waiting.splice(0)) run(turn)
  }
  const built = wire({ preference: 'light', hue: 214 }, { 'App Header': SCREEN.appHeaderHeight })
  const drawn = surfaceOf(built)
  const views: ScreenView[] = []
  const svgs: string[] = []
  let aimed: ScreenPart | null = null
  const surface = {
    showScreenView: (view: ScreenView) => {
      views.push(view)
      drawn.showScreenView(view)
    },
    readFieldCommit: () => drawn.readFieldCommit(),
    readFieldEditPhaseChanges: () => (drawn as unknown as { readFieldEditPhaseChanges?: () => unknown[] }).readFieldEditPhaseChanges?.() ?? [],
    readScreenPartAt: () => aimed,
  } as unknown as ScreenSurface
  const loop = frameLoop({ showBeneathPicture: shownAsSvg((svg: string) => svgs.push(svg)) } as never, document as never, SCREEN, { surface, language: 'ja' })
  drain()
  const send = (input: Parameters<FrameLoop['receiveInput']>[0]): void => {
    loop.receiveInput(input)
    drain()
  }
  return {
    loop,
    built,
    doubleClickAt: (x, y, part = null) => {
      aimed = part
      send(pointerOf('down', x, y))
      send(pointerOf('up', x, y))
      send({ ...pointerOf('down', x, y), clickCount: 2 } as never)
      send({ ...pointerOf('up', x, y), clickCount: 2 } as never)
      aimed = null
    },
    pressOnPanel: () => {
      aimed = partOn(PROPERTIES_PANEL, null)
      send(pointerOf('down', SCREEN.width - 40, 200))
      // Why: the release is heard before the next frame, and the click it causes lands before that frame too.
      loop.receiveInput(pointerOf('up', SCREEN.width - 40, 200))
      aimed = null
    },
    drain,
    settle: async () => {
      for (let turn = 0; turn < 10; turn += 1) {
        await new Promise((done) => setTimeout(done, 50))
        drain()
      }
    },
    view: () => views[views.length - 1] as ScreenView,
    svg: () => svgs[svgs.length - 1] ?? '',
  }
}

// Summary: `raise()` shall hand one fake event to every listener of the event's type on the node and each ancestor, innermost first.
function raise(built: Stage, node: FakeElement, type: string, extra: Record<string, unknown> = {}): FakeEvent {
  const event = {
    type,
    key: '',
    code: '',
    isComposing: false,
    shiftKey: false,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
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

// Why: the shared fake has no dispatchEvent; what the page dispatches on a node is routed through raise().
function routeDispatch(built: Bench, node: FakeElement): void {
  ;(node as unknown as { dispatchEvent: (event: Event) => boolean }).dispatchEvent = (event) => {
    raise(built.built, node, event.type)
    return true
  }
}

// Why: a pointer press reaches the shell as pointer input and the page as click, before the next frame.
function pointerPress(built: Bench, node: FakeElement): void {
  routeDispatch(built, node)
  built.pressOnPanel()
  raise(built.built, node, 'click')
  built.drain()
}

function documentWith(style: Record<string, unknown> | null = null) {
  const document = taskGroupDocument([{ id: 'g1', parentId: null }], {
    scheduleCanvasElements: { ...TEMPLATE.documentSettings.scheduleCanvasElements, isProgressStatusMarkVisible: false },
  })
  const task = taskOf(1, { name: 'Alpha', start: '2026-04-06T08:00:00', finish: '2026-04-30T17:00:00', grs: { taskGroupId: 'g1' } })
  if (style !== null) {
    const grs = task['grs'] as { style: Record<string, unknown> }
    grs.style = { ...grs.style, ...style }
  }
  document.scheduleData.tasks = [task]
  return document
}

const RED_LINE = { stroke: { color: { type: 'palette', name: 'red' }, opacityPercent: 100, widthPx: 1 } }

// Spec: MK-13
function panelOnTask(style: Record<string, unknown> | null = null): Bench {
  const built = bench(documentWith(style))
  const placement = built.loop.current()?.layout.placements.find((one) => one.taskUid === 1)
  if (placement === undefined) throw new Error('the task is not drawn')
  built.doubleClickAt(placement.x + placement.width / 2, placement.y + placement.height / 2)
  if (built.view().propertiesPanel === null) throw new Error('MK-13 did not put the property panel up')
  return built
}

const PROPERTIES_PANEL = bare(verticalIn('T-103', 'U-25').by['確定名（英）'] ?? '')
const LINE_ROW = t016RowOf('Task', 'grs.style.stroke.color')

const fieldNodes = (built: Bench, row: string): FakeElement[] =>
  selfAndDescendants(byRole(built.built.root(), PROPERTIES_PANEL)[0] as FakeElement).filter(
    (one) => one.getAttribute('data-field-row') === row,
  )
const inField = (built: Bench, row: string): FakeElement[] => [...new Set(fieldNodes(built, row).flatMap((one) => selfAndDescendants(one)))]
const hostInputs = (built: Bench, row: string): FakeElement[] =>
  inField(built, row).filter((one) => one.tagName === 'INPUT' && one.getAttribute('type') === 'color')
const linePalette = (built: Bench): FakeElement => {
  const grids = inField(built, LINE_ROW).filter((one) => /grid/.test(styleMap(one).get('display') ?? ''))
  if (grids[0] === undefined) throw new Error('the line color field lays out no palette')
  return grids[0]
}
// Spec: CV-9
// Why: every entrance is a cell of the one grid of two rows, beside the names.
const cellWith = (grid: FakeElement, attribute: string, value: string | null = null): FakeElement => {
  const found = grid.children.find((one) =>
    value === null ? one.getAttribute(attribute) !== null : one.getAttribute(attribute) === value,
  )
  if (found === undefined) throw new Error(`the palette draws no cell ${attribute}${value === null ? '' : `=${value}`}`)
  return found
}
const themeEntryOf = (grid: FakeElement): FakeElement => cellWith(grid, 'data-color-theme-entry')
const transparentOf = (grid: FakeElement): FakeElement => cellWith(grid, 'data-color-choice', TRANSPARENT)
const swatchOf = (grid: FakeElement, name: string): FakeElement => cellWith(grid, 'data-color-choice', name)

function openCustom(built: Bench): FakeElement {
  pointerPress(built, cellWith(linePalette(built), 'data-color-custom-entry'))
  const input = hostInputs(built, LINE_ROW)[0]
  if (input === undefined) throw new Error('pressing Custom drew no host color input')
  return input
}

describe('IR-1 -- the task group fields carry their T-016 row IDs', () => {
  it('IR-1 still says: 欄なら 表 T-016 の行 ID ... プロパティパネルのタスクグループ名の欄なら AT-53', () => {
    expect(REQUIREMENTS).toContain(IR_1)
  })

  it('IR-1: the task group color field is the T-016 color row, the height value field the T-016 height row (its check MH-2 of T-338), the name field AT-53', () => {
    // Spec: IR-1, T-016, AT-53, MH-2
    const built = bench(documentWith())
    const box = built.view().taskGroupPanel.titles[0]?.box
    if (box === undefined) throw new Error('the task group title is not drawn')
    built.doubleClickAt(box.x + box.width / 2, box.y + box.height / 2, partOn('Task Group Panel', null, 'g1'))
    const fields = built.view().propertiesPanel?.fields ?? []
    const rowOf = (column: string, kind: string | null = null): string | undefined =>
      fields.find((one) =>
        one.controls.some(
          (control) => control.key.holder === 'taskGroup' && control.key.column === column && (kind === null || control.kind === kind),
        ),
      )?.row
    expect(rowOf('style.color')).toBe(t016RowOf('TaskGroup', 'style.color'))
    expect(rowOf('minHeightPx', 'number')).toBe(t016RowOf('TaskGroup', 'minHeightPx'))
    expect(rowOf('minHeightPx', 'boolean')).toBe('MH-2')
    expect(rowOf('name')).toBe('AT-53')
    for (const row of [t016RowOf('TaskGroup', 'style.color'), t016RowOf('TaskGroup', 'minHeightPx'), 'AT-53']) {
      expect(fieldNodes(built, row).length, `the drawn field carries ${row}`).toBeGreaterThan(0)
    }
  })
})

describe('CV-9 / JDG-397 -- the custom color input', () => {
  it('CV-9 still says: 押したら窓を直に開く / 入力を見せない', () => {
    expect(REQUIREMENTS).toContain(CV_9_HOST_INPUT)
    expect(REQUIREMENTS).toContain(CV_9_HOST_UNSEEN)
  })

  for (const [name, press] of [
    [TRANSPARENT, (grid: FakeElement) => transparentOf(grid)],
    ['theme', (grid: FakeElement) => themeEntryOf(grid)],
    [BLUE, (grid: FakeElement) => swatchOf(grid, BLUE)],
  ] as const) {
    it(`CV-9: pressing ${name} while the Custom input is open removes the host input`, async () => {
      // Spec: CV-9
      const built = panelOnTask(RED_LINE)
      openCustom(built)
      pointerPress(built, press(linePalette(built)))
      await built.settle()
      expect(hostInputs(built, LINE_ROW)).toEqual([])
    })
  }

  it('CV-9: opening the Custom input does not change the size of the swatches', () => {
    // Spec: CV-9
    const built = panelOnTask(RED_LINE)
    const sizes = (): string[] =>
      linePalette(built).children.map((one) => `${styleMap(one).get('width') ?? ''}x${styleMap(one).get('height') ?? ''}`)
    const before = sizes()
    openCustom(built)
    expect(sizes()).toEqual(before)
  })
})
