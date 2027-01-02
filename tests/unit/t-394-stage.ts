// File: t-394-stage: T-394 (spec-only) stage: documents of tasks one per task group, a frame loop whose palette arms the dependency line, the drawn SVG.

import type {
  HumanInput,
  InputModifiers,
  PointerInput,
  PointerPhase,
} from '../../src/adapter/input-command-translator/input-command-translator'
import type { IconId, ScreenPart, ScreenSurface } from '../../src/adapter/screen-renderer/screen-renderer'
import { documentFromJson } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { SETTINGS_CONSTANTS, SETTINGS_DEFAULTS } from '../../src/entity/document-model/document-settings/document-settings'
import type { BarGeometry, Point, DrawnGeometry, TaskGeometry } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import type { ScreenRect } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { frameLoop, type FrameEnvironment, type FrameLoop } from '../../src/framework/single-html-shell/frame-loop'
import { specTable } from '../contract/spec-table'
import { taskGroupDocument, taskOf } from './cr-541-stage'
import { shownAsSvg } from '../beneath-picture-svg'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'

export const groupIdOf = (index: number): string => `39400000-0000-4000-8000-${String(index).padStart(12, '0')}`

export const day = (dayOfMonth: number, month = 4): string =>
  `2026-${String(month).padStart(2, '0')}-${String(dayOfMonth).padStart(2, '0')}T00:00:00`

export const PX_PER_DAY = 20
export const dayWidthFor = (pxPerDay: number): number =>
  (SETTINGS_DEFAULTS['dayWidthPx'] as number) * ((pxPerDay * 5) / 8 / SETTINGS_CONSTANTS.pxPerDayAt1x)

export interface TaskSeed {
  readonly uid: number
  readonly part: Record<string, unknown>
}

export const link = (predecessorUid: number, type: number, linkLag = 0, lagFormat = 7): Record<string, unknown> => ({
  predecessorUid,
  type,
  linkLag,
  lagFormat,
})

// Why: each task sits alone in its own root task group, in the order given, so rows never share a lane.
/** @purity pure */
export function documentOf(
  seeds: readonly TaskSeed[],
  settings: Record<string, unknown> = {},
  edit: (draft: Record<string, any>) => void = () => undefined,
): Document {
  const draft = taskGroupDocument(seeds.map((_one, index) => ({ id: groupIdOf(index + 1), parentId: null })))
  draft['documentSettings'] = { ...draft['documentSettings'], dayWidthPx: dayWidthFor(PX_PER_DAY), ...settings }
  draft['documentSettings'].scheduleCanvasElements = {
    ...draft['documentSettings'].scheduleCanvasElements,
    isDependencyLineVisible: true,
    isProgressLineVisible: false,
    ...((settings['scheduleCanvasElements'] as Record<string, unknown> | undefined) ?? {}),
  }
  draft['scheduleData'].tasks = seeds.map((one, index) =>
    taskOf(one.uid, { siblingIndex: index, ...one.part, grs: { taskGroupId: groupIdOf(index + 1), ...((one.part['grs'] as object) ?? {}) } }),
  )
  draft['scheduleData'].highestIssuedUid = 100
  edit(draft)
  // Why: a Task without plan dates (IMPS-324, RT-4a) is no GRS JSON, so such a scene is handed over as it is built.
  if (seeds.some((one) => one.part['start'] === null)) return draft as unknown as Document
  const read = documentFromJson(JSON.stringify(grsJsonFileOf(draft)))
  if (!read.ok) throw new Error(`the stage document is not GRS JSON: ${JSON.stringify(read.faults)}`)
  return read.document
}

// Spec: AR-4
export const DEPENDENCY_ARMING_ENTRY: IconId = ((): string => {
  const found = specTable('T-109').rows.find((one) => (one.by['構えている図形'] ?? '').includes('AR-4'))
  if (found === undefined) throw new Error('table T-109 has no entry whose 構え is AR-4')
  return found.id
})()

export const SCREEN: FrameEnvironment = { width: 1400, height: 800, appHeaderHeight: 0, scrollbarThickness: 0 }
const PALETTE_BOX: ScreenRect = { x: 8, y: SCREEN.height - 56, width: 120, height: 48 }
export const NO_MODIFIERS: InputModifiers = { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false }

const inside = (box: ScreenRect, at: Point): boolean =>
  at.x >= box.x && at.x < box.x + box.width && at.y >= box.y && at.y < box.y + box.height

export const pointer = (phase: PointerPhase, at: Point, modifiers: InputModifiers = NO_MODIFIERS): PointerInput => ({
  kind: 'pointer',
  phase,
  button: 'left',
  x: at.x,
  y: at.y,
  modifiers,
  clickCount: 1,
})

const REAL_RAF = (globalThis as Record<string, unknown>)['requestAnimationFrame']

/** @purity non-pure */
export function restoreAnimationFrames(): void {
  if (REAL_RAF === undefined) delete (globalThis as Record<string, unknown>)['requestAnimationFrame']
  else (globalThis as Record<string, unknown>)['requestAnimationFrame'] = REAL_RAF
}

export interface Stage {
  readonly loop: FrameLoop
  send(input: HumanInput): void
  svg(): string
  // Why: presses the one palette entry the stage was built with -- the dependency line unless another was named.
  arm(): void
  drag(from: Point, to: Point): void
  geometry(): DrawnGeometry
}

/** @purity non-pure */
export function stage(document: Document, paletteEntry: IconId = DEPENDENCY_ARMING_ENTRY): Stage {
  const waiting: ((time: number) => void)[] = []
  ;(globalThis as Record<string, unknown>)['requestAnimationFrame'] = (callback: (time: number) => void): number => {
    waiting.push(callback)
    return waiting.length
  }
  const pictures: string[] = []
  const run = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
      for (const callback of waiting.splice(0, waiting.length)) callback(turn)
    }
  }
  const surface: ScreenSurface = {
    showScreenView: () => undefined,
    readFieldCommit: () => null,
    readScreenPartAt: (x, y): ScreenPart | null =>
      inside(PALETTE_BOX, { x, y })
        ? {
            part: 'Command Palette',
            entry: paletteEntry,
            format: null,
            taskGroupId: null,
            resourceUid: null,
            dividerPanel: null,
            notificationDismissKey: null,
          }
        : null,
  }
  const loop = frameLoop({ showBeneathPicture: shownAsSvg((svg: string) => void pictures.push(svg)) } as never, document, SCREEN, {
    surface,
    language: 'en',
  })
  run()
  const send = (input: HumanInput): void => {
    loop.receiveInput(input)
    run()
  }
  return {
    loop,
    send,
    svg: () => {
      if (pictures.length === 0) throw new Error('the loop never handed the surface a picture')
      return pictures[pictures.length - 1] as string
    },
    arm: () => {
      const at = { x: PALETTE_BOX.x + PALETTE_BOX.width / 2, y: PALETTE_BOX.y + PALETTE_BOX.height / 2 }
      send(pointer('down', at))
      send(pointer('up', at))
    },
    drag: (from, to) => {
      send(pointer('down', from))
      send(pointer('move', { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }))
      send(pointer('move', to))
      send(pointer('up', to))
    },
    geometry: () => {
      const values = loop.current()
      if (values === null) throw new Error('the loop has run no frame')
      return values.geometry
    },
  }
}

/** @purity pure */
export function drawnTaskOf(geometry: DrawnGeometry, uid: number): TaskGeometry {
  const found = geometry.tasks.find((one) => one.taskUid === uid)
  if (found === undefined) throw new Error(`Task ${String(uid)} is not in this frame`)
  return found
}

/** @purity pure */
export function boxOfBar(bar: BarGeometry | null, what: string): ScreenRect {
  if (bar === null) throw new Error(`${what} is not drawn`)
  const points: readonly Point[] = bar.form === 'outline' ? bar.points : [bar.from, bar.to]
  const xs = points.map((one) => one.x)
  const ys = points.map((one) => one.y)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
}

export const planBoxOf = (geometry: DrawnGeometry, uid: number): ScreenRect =>
  boxOfBar(drawnTaskOf(geometry, uid).plan, `Task ${String(uid)} plan`)

export const actualBoxOf = (geometry: DrawnGeometry, uid: number): ScreenRect =>
  boxOfBar(drawnTaskOf(geometry, uid).actual, `Task ${String(uid)} actual`)

export const midY = (box: ScreenRect): number => box.y + box.height / 2
export const midX = (box: ScreenRect): number => box.x + box.width / 2

// Why: a quarter in from each end is clear of the midpoint; which half these cases probe is their subject elsewhere.
export const leftHalf = (box: ScreenRect): Point => ({ x: box.x + box.width * 0.25, y: midY(box) })
export const rightHalf = (box: ScreenRect): Point => ({ x: box.x + box.width * 0.75, y: midY(box) })

/** @purity pure */
export function linksOf(document: Document): readonly { readonly from: number; readonly to: number; readonly type: number; readonly linkLag: unknown }[] {
  return (document.scheduleData.tasks ?? []).flatMap((one) =>
    (one.predecessorLinks ?? []).map((l: any) => ({ from: l.predecessorUid as number, to: one.uid, type: l.type as number, linkLag: l.linkLag })),
  )
}

const attribute = (element: string, name: string): string | null => new RegExp(`\\s${name}="([^"]*)"`).exec(element)?.[1] ?? null

/** @purity pure */
export function pointsIn(text: string): readonly Point[] {
  return text
    .trim()
    .split(/\s+/)
    .filter((one) => one !== '')
    .map((pair) => {
      const [x, y] = pair.split(',').map(Number)
      return { x: x as number, y: y as number }
    })
}

// Spec: GD-6
/** @purity pure */
export function arrowedLines(svg: string): readonly (readonly Point[])[] {
  return [...svg.matchAll(/<polyline\b[^>]*>/g)]
    .map((hit) => hit[0])
    .filter((element) => attribute(element, 'marker-end') !== null)
    .map((element) => pointsIn(attribute(element, 'points') ?? ''))
}

export interface SvgElement {
  readonly tag: string
  readonly at: number
  readonly attrs: Readonly<Record<string, string>>
}

/** @purity pure */
export function elementsOf(svg: string): readonly SvgElement[] {
  return [...svg.matchAll(/<([a-zA-Z]+)\b((?:[^<>"]|"[^"]*")*)\/?>/g)].map((hit) => ({
    tag: hit[1] as string,
    at: hit.index ?? 0,
    attrs: Object.fromEntries([...(hit[2] ?? '').matchAll(/([A-Za-z_:][-A-Za-z0-9_:.]*)="([^"]*)"/g)].map((one) => [one[1], one[2]])),
  }))
}

export const near = (a: number, b: number, tolerance = 1): boolean => Math.abs(a - b) <= tolerance
