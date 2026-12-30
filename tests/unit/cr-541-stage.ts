// File: cr-541-stage: CR-541: the shared bench the cr-541-*.test.ts files drive the shell and the use cases through.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import type {
  HumanInput,
  InputModifiers,
} from '../../src/adapter/input-command-translator/input-command-translator'
import type {
  FieldEditPhaseChange,
  ScreenPart,
  ScreenSurface,
  ScreenView,
} from '../../src/adapter/screen-renderer/screen-renderer'
import { blankTaskStyle } from '../../src/entity/document-model/schedule/schedule'
import { frameLoop, type FrameLoop } from '../../src/framework/single-html-shell/frame-loop'
import { bare, specTable, unbroken } from '../contract/spec-table'
import { withT019ActualStop } from '../fixtures/t-019-actual-stop'

export const REQUIREMENTS = unbroken(
  readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'),
)
export const DESIGN = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '05-07-design.md'), 'utf8'))

export const TEMPLATE = JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as Record<string, any>

export const DISPLAY_WORDS = JSON.parse(
  readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8'),
) as Record<string, any>

export function rowOf(table: string, id: string) {
  const found = specTable(table).rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table} has no row ${id}`)
  return found
}

export const numberIn = (cell: string): number => {
  const found = /-?\d+(?:\.\d+)?/.exec(bare(cell).replace(/`/g, ''))
  const value = Number(found?.[0] ?? '')
  if (!Number.isFinite(value)) throw new Error(`no number in ${JSON.stringify(cell)}`)
  return value
}

export const NO_MODS: InputModifiers = { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false }
export const keyOf = (key: string, mods: Partial<InputModifiers> = {}): HumanInput => ({
  kind: 'key',
  key,
  modifiers: { ...NO_MODS, ...mods },
})
export const pointerOf = (
  phase: 'down' | 'move' | 'up',
  x: number,
  y: number,
  mods: Partial<InputModifiers> = {},
): HumanInput => ({
  kind: 'pointer',
  phase,
  button: 'left',
  x,
  y,
  modifiers: { ...NO_MODS, ...mods },
  clickCount: 1,
})

export interface TaskGroupSeed {
  readonly id: string
  readonly parentId: string | null
  readonly showMode?: 'shown' | 'hidden' | 'automatic' | 'hiddenUntilZoomIn'
}

// Why: a part may carry a partial grs (a taskGroupId alone, say); the default style of the task's kind fills the rest.
export function taskOf(uid: number, part: Record<string, unknown> = {}): Record<string, unknown> {
  const grs = (part['grs'] ?? {}) as Record<string, unknown>
  return withT019ActualStop({
    uid,
    name: `Task${uid}`,
    start: '2026-04-06T08:00:00',
    finish: '2026-04-10T17:00:00',
    milestone: false,
    siblingIndex: uid - 1,
    ...part,
    grs: { style: blankTaskStyle(part['milestone'] === true), ...grs },
  })
}

export function taskGroupDocument(
  rows: readonly TaskGroupSeed[],
  settings: Record<string, unknown> = {},
  schedule: Record<string, unknown> = {},
): Record<string, any> {
  const { statusDate: _statusDate, ...project } = structuredClone(TEMPLATE.scheduleData.project)
  const top = rows[0]
  return {
    '$schema': TEMPLATE['$schema'],
    grsJsonVersion: TEMPLATE.grsJsonVersion,
    documentStamp: structuredClone(TEMPLATE.documentStamp),
    documentSettings: {
      ...structuredClone(TEMPLATE.documentSettings),
      verticalZoom: { ratio: 1 },
      scrollPosition:
        top === undefined
          ? { type: 'automatic' }
          : {
              type: 'fixed',
              leftEdgeDay: '2026-04-01',
              leftEdgeDayOffsetPercent: 0,
              topEdgeTaskGroupId: top.id,
              topEdgeTaskGroupOffsetPercent: 0,
            },
      ...settings,
    },
    scheduleData: {
      scheduleDataTimeZone: structuredClone(TEMPLATE.scheduleData.scheduleDataTimeZone),
      highestIssuedUid: 100,
      project,
      calendars: structuredClone(TEMPLATE.scheduleData.calendars),
      ...(rows.length === 0 ? {} : { tasks: rows.map((one, index) => taskOf(index + 1, { grs: { taskGroupId: one.id } })) }),
      ...(rows.length === 0
        ? {}
        : {
            taskGroups: rows.map((one, index) => ({
              id: one.id,
              name: `row ${index + 1}`,
              ...(one.parentId === null ? {} : { parentTaskGroupId: one.parentId }),
              siblingIndex: index,
              style: { color: { type: 'theme' } },
              ...(one.showMode === undefined ? {} : { showMode: one.showMode }),
            })),
          }),
      ...schedule,
    },
  }
}

export const SCREEN = { width: 1400, height: 800, appHeaderHeight: 56, scrollbarThickness: 8 }

export interface ShellBench {
  readonly loop: FrameLoop
  aim(part: ScreenPart | null): void
  send(input: HumanInput): void
  click(x: number, y: number, mods?: Partial<InputModifiers>): void
  press(part: string, entry: string | null, taskGroupId: string | null): void
  last(): ScreenView
  notifications(): readonly string[]
  groups(): any[]
  restore(): void
}

export function shell(
  document: Record<string, unknown>,
  options: { readonly unsettledText?: boolean } = {},
): ShellBench {
  const realRaf = (globalThis as any).requestAnimationFrame
  const waiting: ((time: number) => void)[] = []
  ;(globalThis as any).requestAnimationFrame = (callback: (time: number) => void): number => {
    waiting.push(callback)
    return waiting.length
  }
  const run = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
      for (const callback of waiting.splice(0, waiting.length)) callback(turn)
    }
  }
  const views: ScreenView[] = []
  let part: ScreenPart | null = null
  // Spec: IF-9, T-292, T-016
  // Why: an unsettled text entry is told to the shell as a begin notification (CR-500
  // wave B), kept as `editingField`; PR-1 is the row the name field names.
  const pendingEdits: FieldEditPhaseChange[] =
    options.unsettledText === true ? [{ kind: 'began', row: 'PR-1' }] : []
  const surface: ScreenSurface = {
    showScreenView: (view) => {
      views.push(view)
    },
    readFieldCommit: () => null,
    readFieldEditPhaseChanges: () => pendingEdits.splice(0, pendingEdits.length),
    readScreenPartAt: () => part,
  } as ScreenSurface
  const loop = frameLoop({ showBeneathPicture: () => undefined, showMarqueeOverlaySvg: () => undefined } as never, document as never, SCREEN, {
    surface,
    language: 'ja',
  })
  run()
  const send = (input: HumanInput): void => {
    loop.receiveInput(input)
    run()
  }
  const last = (): ScreenView => {
    const view = views[views.length - 1]
    if (view === undefined) throw new Error('the surface was given no description')
    return view
  }
  return {
    loop,
    aim: (next) => {
      part = next
    },
    send,
    click: (x, y, mods = {}) => {
      send(pointerOf('down', x, y, mods))
      send(pointerOf('up', x, y, mods))
    },
    press: (surfaceName, entry, taskGroupId) => {
      part = {
        part: surfaceName,
        entry,
        format: null,
        taskGroupId: taskGroupId,
        resourceUid: null,
        dividerPanel: null,
        notificationDismissKey: null,
      } as ScreenPart
      send(pointerOf('down', 80, 120))
      send(pointerOf('up', 80, 120))
      part = null
    },
    last,
    notifications: () => last().notifications.map((one: any) => one.text),
    groups: () => (loop.document().scheduleData as any).taskGroups,
    restore: () => {
      if (realRaf === undefined) delete (globalThis as any).requestAnimationFrame
      else (globalThis as any).requestAnimationFrame = realRaf
    },
  }
}
