// File: t-650-the-export-is-the-screen-shrunk.contract.test: T-650 / T-076 / T-651: the export draws what the screen draws, leaves out the notifications, the panel and the palette, and IO-6 keeps the watermark choice.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { HumanInput } from '../../src/adapter/input-command-translator/input-command-translator'
import type { ClipboardContent } from '../../src/adapter/clipboard-gateway/clipboard-gateway'
import { exportSvg, type Rasterizer } from '../../src/adapter/image-exporter/image-exporter'
import type { IconId, ScreenPart, ScreenSurface, ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { frameLoop, type FrameEnvironment, type FrameLoop } from '../../src/framework/single-html-shell/frame-loop'
import { day, dayWidthFor, documentOf, link } from '../unit/t-394-stage'
import { pointer, restoreAnimationFrame, surfaceOfEntrance, watermarkUnlockAnswer } from './cr-740-stage'
import { shownAsSvg } from '../beneath-picture-svg'

afterEach(restoreAnimationFrame)

const SCREEN: FrameEnvironment = { width: 1200, height: 700, appHeaderHeight: 0, scrollbarThickness: 0 }

interface Bench {
  readonly loop: FrameLoop
  readonly rasterized: string[]
  readonly copied: ClipboardContent[]
  press(entry: IconId, extra?: Record<string, unknown>): Promise<void>
  pressOn(part: string, extra: Record<string, unknown>): Promise<void>
  screen(): string
  view(): ScreenView
}

const settle = async (drain: () => void): Promise<void> => {
  for (let turn = 0; turn < 6; turn += 1) {
    drain()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
  drain()
}

function bench(document: Document): Bench {
  const waiting: ((time: number) => void)[] = []
  ;(globalThis as Record<string, unknown>)['requestAnimationFrame'] = (callback: (time: number) => void): number => waiting.push(callback)
  const drain = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) for (const callback of waiting.splice(0, waiting.length)) callback(turn)
  }
  const pictures: string[] = []
  const views: ScreenView[] = []
  const rasterized: string[] = []
  const copied: ClipboardContent[] = []
  let aimed: ScreenPart | null = null
  const surface: ScreenSurface = {
    showScreenView: (view) => void views.push(view),
    readFieldCommit: () => null,
    readScreenPartAt: () => aimed,
  }
  const rasterizer: Rasterizer = {
    rasterizePng: async (svg: string) => {
      rasterized.push(svg)
      return { ok: true, pngBytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47]) }
    },
  } as unknown as Rasterizer
  const loop = frameLoop(
    { showBeneathPicture: shownAsSvg((svg: string) => void pictures.push(svg)), showMarqueeOverlaySvg: () => undefined } as never,
    document,
    SCREEN,
    { surface, language: 'en', readWatermarkUnlockAnswer: watermarkUnlockAnswer },
    undefined,
    undefined,
    { writeClipboardContent: async (content: ClipboardContent) => (copied.push(content), { ok: true }) } as never,
    undefined,
    rasterizer,
  )
  drain()
  const send = (input: HumanInput): void => {
    loop.receiveInput(input)
    drain()
  }
  const aimAndPress = async (part: ScreenPart): Promise<void> => {
    aimed = part
    send(pointer('down', 600, 20))
    send(pointer('up', 600, 20))
    aimed = null
    await settle(drain)
  }
  const blank = { format: null, taskGroupId: null, resourceUid: null, dividerPanel: null, notificationDismissKey: null }
  return {
    loop,
    rasterized,
    copied,
    press: (entry, extra = {}) => aimAndPress({ ...blank, part: surfaceOfEntrance(entry), entry, ...extra } as ScreenPart),
    pressOn: (part, extra) => aimAndPress({ ...blank, part, entry: null, ...extra } as ScreenPart),
    screen: () => pictures[pictures.length - 1] ?? '',
    view: () => views[views.length - 1] as ScreenView,
  }
}

const scheduleOf = (settings: Record<string, unknown> = {}): Document =>
  documentOf(
    [
      { uid: 1, part: { name: 'Basic design', start: day(6), finish: day(10), actualStart: day(6), actualFinish: day(9) } },
      { uid: 2, part: { name: 'Detailed design', start: day(13), finish: day(17), predecessorLinks: [link(1, 1)] } },
      { uid: 3, part: { name: 'Integration test', start: day(20), finish: day(24), predecessorLinks: [link(2, 1)] } },
    ],
    settings,
  )

// Why: the ids of masks and markers are drawn fresh for each picture; only what they point at is compared.
const withoutIds = (svg: string): string => svg.replace(/(id="|url\(#|href="#)[^")]*/g, '$1')

const wholeExportOf = (built: Bench): string => {
  const scene = built.loop.exportScene()
  if (scene === null) throw new Error('the loop gives no export scene')
  const whole = exportSvg(scene)
  if (!whole.ok) throw new Error('the export refused the picture')
  return withoutIds(whole.svg)
}

const figuresOf = (svg: string): readonly string[] =>
  [...svg.matchAll(/data-figure="([^"]*)"/g)]
    .map((one) => one[1] as string)
    .filter((one) => !one.endsWith('-dummies'))
    .sort()

describe('T-650 IMPS-949 -- the export draws what the screen draws', () => {
  // Spec: IMPS-949
  it('with the view toggles changed, the display scale raised and the zoom moved, the export draws the same figures as the screen', () => {
    const states: Record<string, Record<string, unknown>> = {
      toggles: { scheduleCanvasElements: { isDependencyLineVisible: false, isActualBarVisible: false, isProgressStatusMarkVisible: false } },
      scale: { displayScaleRatio: 1.5 },
      zoom: { dayWidthPx: dayWidthFor(4) },
    }
    for (const [name, settings] of Object.entries(states)) {
      const built = bench(scheduleOf(settings))
      const inner = built.loop.exportScene()?.svg ?? ''
      expect(figuresOf(inner), name).toEqual(figuresOf(built.screen()))
    }
    expect(figuresOf(bench(scheduleOf(states['toggles'])).screen()), 'premise: the toggles hide the lines').not.toContain('dep-1-2')
    expect(figuresOf(bench(scheduleOf(states['scale'])).screen()), 'premise: the lines are drawn otherwise').toContain('dep-1-2')
  })
})

describe('T-650 IMPS-958 / T-076 EP-16 -- what the export leaves out and leaves no room for', () => {
  // Why: each case compares the pictures of two benches, and a picture carries the instant its document
  // Why: opened (the watermark's time, to the second). Under load the two opened a second apart and differed by that alone
  // Why: (GT-2 #35, DFC-3863), so the clock is pinned as w3-t3 pins it; the timers stay real.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-04-01T09:00:00Z'))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  // Spec: IMPS-958
  it('an open properties panel is exported closed: the picture is the one exported with the panel closed', async () => {
    const closed = bench(scheduleOf())
    const open = bench(scheduleOf())
    await open.press('IC-17')
    expect(open.loop.current()?.regions.propertiesPanel.width ?? 0, 'premise: IC-17 opened the panel').toBeGreaterThan(0)
    expect(wholeExportOf(open)).toBe(wholeExportOf(closed))
  })

  // Spec: IMPS-958
  it('the command palette shown or hidden exports the same picture', async () => {
    const asIs = bench(scheduleOf())
    const toggled = bench(scheduleOf())
    const before = JSON.stringify(toggled.view())
    await toggled.press('IC-7')
    expect(JSON.stringify(toggled.view()), 'premise: IC-7 changed the screen').not.toBe(before)
    expect(wholeExportOf(toggled)).toBe(wholeExportOf(asIs))
  })

  // Spec: EP-16
  it('a standing notification is not drawn into the export and takes no room in it', async () => {
    const quiet = bench(scheduleOf())
    const told = bench(scheduleOf())
    told.loop.raiseStartupNotification('RS-15')
    await told.pressOn('Schedule Canvas', {})
    expect(told.view().notifications.length, 'premise: a notification stands').toBeGreaterThan(0)
    const exported = wholeExportOf(told)
    for (const notification of told.view().notifications) expect(exported).not.toContain(notification.text)
    expect(exported).toBe(wholeExportOf(quiet))
  })
})

describe('T-651 IMPS-964 -- the copy to the clipboard (IO-6) keeps the watermark choice', () => {
  // Spec: IMPS-964
  it('copied with the watermark shown the picture carries it; after the watermark is turned off with the password the next copy does not', async () => {
    const built = bench(scheduleOf())
    await built.press('IC-3')
    expect(built.copied.map((one) => one.kind), 'premise: IC-3 copied a picture').toEqual(['picture'])
    expect(built.rasterized.at(-1) ?? '').toMatch(/data-role="Watermark"/)
    await built.press('IC-41')
    await built.pressOn('Watermark Unlock', { confirmationAnswer: 'proceed' })
    expect(built.loop.exportScene()?.svg ?? '', 'premise: the watermark is off').not.toMatch(/data-role="Watermark"/)
    await built.press('IC-3')
    expect(built.copied).toHaveLength(2)
    expect(built.rasterized.at(-1) ?? '').not.toMatch(/data-role="Watermark"/)
  })
})
