// File: uf-165-png-or-notification.test: UF-165 spec-only tests: the one PNG road of a saved picture and a copied one (IO-4, IO-6) paints at the S-81 size, and a refusal is told by its table T-233 reason instead of a picture.

import { describe, expect, it } from 'vitest'

// Trap: frame-loop.ts is evaluated before document-file-flow.ts; the other order leaves cycle constants undefined.
import '../../src/framework/single-html-shell/frame-loop'
import { pngOrNotification } from '../../src/framework/single-html-shell/document-file-flow'
import type { ExportScene } from '../../src/adapter/image-exporter/image-exporter'
import type { Rastering, RasterFaultReason, RasterSizePx, Rasterizer } from '../../src/adapter/image-exporter/rasterizer'
import type { ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import type { DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import { cellOf, numbersIn, sceneOf, type Scene } from './cr-631-scene'

const SCENE: Scene = sceneOf(null)

const DEFAULT_COLUMN = '既定'
const [EXPORT_WIDTH_PX, EXPORT_HEIGHT_PX] = numbersIn(cellOf('T-204', 'S-81', DEFAULT_COLUMN))
const HEIGHT_CAP_PX = numbersIn(cellOf('T-204', 'S-217', DEFAULT_COLUMN))[0]!

const PNG_BYTES = Uint8Array.from([0x89, 0x50, 0x4e, 0x47])

const VIEW = {
  language: 'en',
  frame: { isFullScreen: false, taskGroupPanel: { x: 0, y: 0, width: 0, height: 0 }, dividers: [], scrollbars: [] },
  appHeaderItems: { documentTitle: null, openedFileName: null, fileSavedAt: null, fileSavedByteLength: null, fileNeverSavedText: '', commands: [], language: 'en' },
  taskGroupPanel: { pinnedTitles: [], titles: [] },
  propertiesPanel: null,
  commandPalette: null,
  openModal: null,
  notifications: [],
  confirmation: null,
  tooltips: [],
} as unknown as ScreenView

// Why: the scheduleCanvas height sets the grown picture height (FR-080 shrinks by width, so height grows with it).
const sceneWithCanvasHeight = (heightPx?: number): ExportScene => {
  const regions = SCENE.context.regions
  return {
    svg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
    regions: heightPx === undefined ? regions : { ...regions, scheduleCanvas: { ...regions.scheduleCanvas, y: 0, x: 0, width: EXPORT_WIDTH_PX!, height: heightPx } },
    screenView: VIEW,
    settings: SCENE.settings as unknown as DocumentSettings,
    themePreference: 'light',
    themeHue: 214,
  }
}

interface Watched {
  readonly seam: Rasterizer
  readonly calls: RasterSizePx[]
}

const watched = (answer: Rastering | 'reject'): Watched => {
  const calls: RasterSizePx[] = []
  return {
    calls,
    seam: {
      rasterizePng: (_svg: string, sizePx: RasterSizePx): Promise<Rastering> => {
        calls.push(sizePx)
        return answer === 'reject' ? Promise.reject(new Error('refused')) : Promise.resolve(answer)
      },
    },
  }
}

const handsOf = (): { readonly notifications: string[]; readonly hands: { raiseNotification: (reason: string, count: number | null) => void } } => {
  const notifications: string[] = []
  return { notifications, hands: { raiseNotification: (reason) => { notifications.push(reason) } } }
}

// Spec: UF-165, IO-4, IO-6, FR-025, FR-080, S-81, S-217, T-233, RS-42, RS-43
describe('pngOrNotification: one PNG road for the saved and the copied picture (IO-4, IO-6)', () => {
  it('IO-4: a picture within the cap is painted once at the S-81 width and its bytes are returned, with no notification', async () => {
    const { notifications, hands } = handsOf()
    const rasterizer = watched({ ok: true, pngBytes: PNG_BYTES })
    const bytes = await pngOrNotification(hands as never, rasterizer.seam, sceneWithCanvasHeight())
    expect(bytes).toEqual(PNG_BYTES)
    expect(notifications).toEqual([])
    expect(rasterizer.calls).toHaveLength(1)
    expect(rasterizer.calls[0]!.widthPx).toBe(EXPORT_WIDTH_PX)
  })

  it('S-81: a short picture is painted at no less than the S-81 height', async () => {
    const { hands } = handsOf()
    const rasterizer = watched({ ok: true, pngBytes: PNG_BYTES })
    await pngOrNotification(hands as never, rasterizer.seam, sceneWithCanvasHeight(10))
    expect(rasterizer.calls[0]!.heightPx).toBe(EXPORT_HEIGHT_PX)
  })

  it('S-217: a picture grown past the S-217 height cap tells RS-43 and is never painted', async () => {
    const { notifications, hands } = handsOf()
    const rasterizer = watched({ ok: true, pngBytes: PNG_BYTES })
    const bytes = await pngOrNotification(hands as never, rasterizer.seam, sceneWithCanvasHeight(HEIGHT_CAP_PX + 1))
    expect(bytes).toBeNull()
    expect(notifications).toEqual(['RS-43'])
    expect(rasterizer.calls).toEqual([])
  })

  it('S-217: a picture exactly at the S-217 height cap is still painted', async () => {
    const { notifications, hands } = handsOf()
    const rasterizer = watched({ ok: true, pngBytes: PNG_BYTES })
    const bytes = await pngOrNotification(hands as never, rasterizer.seam, sceneWithCanvasHeight(HEIGHT_CAP_PX))
    expect(bytes).toEqual(PNG_BYTES)
    expect(notifications).toEqual([])
  })

  it.each([
    { reason: 'tooLarge', notification: 'RS-43' },
    { reason: 'unsupported', notification: 'RS-42' },
    { reason: 'rasterFailed', notification: 'RS-42' },
  ] as { reason: RasterFaultReason; notification: string }[])('T-233: a rasterizer fault $reason returns no bytes and tells $notification', async ({ reason, notification }) => {
    const { notifications, hands } = handsOf()
    const bytes = await pngOrNotification(hands as never, watched({ ok: false, fault: { reason, what: 'test' } }).seam, sceneWithCanvasHeight())
    expect(bytes).toBeNull()
    expect(notifications).toEqual([notification])
  })

  it('RS-42: a rasterizer that rejects instead of answering is told as a failure of unknown cause', async () => {
    const { notifications, hands } = handsOf()
    const bytes = await pngOrNotification(hands as never, watched('reject').seam, sceneWithCanvasHeight())
    expect(bytes).toBeNull()
    expect(notifications).toEqual(['RS-42'])
  })
})
