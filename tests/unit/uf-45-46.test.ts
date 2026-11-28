// Unit tests for UF-45 `clipboard-gateway.ts` (the public entry) and UF-46

import { describe, expect, it } from 'vitest'

import * as clipboardGateway from '../../src/adapter/clipboard-gateway/clipboard-gateway'
import {
  writeClipboard,
  type Clipboard,
  type ClipboardContent,
  type ClipboardFault,
  type ClipboardWriting,
} from '../../src/adapter/clipboard-gateway/clipboard-gateway'
import {
  exportPng,
  exportSvg,
  type ExportScene,
  type Rasterizer,
} from '../../src/adapter/image-exporter/image-exporter'
import type { ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import {
  SETTINGS_CONSTANTS,
  SETTINGS_DEFAULTS,
  taskGroupPanelWidthPxOf,
  type DocumentSettings,
} from '../../src/entity/document-model/document-settings/document-settings'
import {
  drawnSettingsOf,
  rulerHeightPxOf,
  type ScreenRegions,
} from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { bare, specTable } from '../contract/spec-table'
import { taskGroupNameFont } from '../fixtures/task-group-name-font'


const T_008_R9 = {
  id: 'CHN-9',
  from: 'DEV-1',
  to: 'the OS clipboard',
  carries: ['picture', 'document'],
  isOutboundOnly: true,
  isValidatedIntake: false,
} as const

const T_024_IO_6 = {
  id: 'IO-6',
  route: 'clipboard',
  canWrite: true,
  canRead: false,
} as const

const T_064_PI_24 = {
  id: 'PI-24',
  component: 'ClipboardGateway',
  published: ['Clipboard', 'writeClipboard'],
  runtimeNames: ['writeClipboard'],
} as const

const T_065_IF_5 = {
  id: 'IF-5',
  seam: 'Clipboard',
  declaredBy: 'ClipboardGateway',
  implementedBy: 'BrowserClipboard',
  member: 'writeClipboardContent',
} as const

const CLIPBOARD_FAULTS: readonly ClipboardFault[] = [
  'notPermitted',
  'unsupported',
  'writeFailed',
]

const T_037_ROWS: readonly {
  readonly id: string
  readonly owes: string
  readonly holds: (faults: readonly ClipboardFault[]) => boolean
}[] = [
  {
    id: 'NT-1',
    owes: 'the refusal says which of the three happened, so words can name it',
    holds: (faults) => faults.every((fault) => /^[a-z][A-Za-z]*$/.test(fault)),
  },
  {
    id: 'NT-3a',
    owes: 'the three are told apart, so each can carry a different next step',
    holds: (faults) => new Set(faults).size === faults.length,
  },
]


const BOUNDARY_TEXTS: readonly { readonly why: string; readonly text: string }[] = [
  { why: 'empty', text: '' },
  { why: 'one character', text: 'x' },
  {
    why: 'a picture as SvgRenderer would have made it (PI-19)',
    text: '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"></svg>',
  },
  { why: 'text outside ASCII', text: '\u65e5\u7a0b \u2014 \u00dcnicode \u2713' },
  { why: 'a long payload -- no cap is set for this route', text: 'x'.repeat(200_000) },
]

const EVERY_CONTENT: readonly { readonly why: string; readonly content: ClipboardContent }[] = [
  ...BOUNDARY_TEXTS.map(({ why, text }) => ({
    why: `picture, ${why}`,
    content: { kind: 'picture', pngBytes: new TextEncoder().encode(text) } as ClipboardContent,
  })),
  ...BOUNDARY_TEXTS.map(({ why, text }) => ({
    why: `document, ${why}`,
    content: { kind: 'document', text } as ClipboardContent,
  })),
]

const PICTURE: ClipboardContent = { kind: 'picture', pngBytes: Uint8Array.from([0x89, 0x50, 0x4e, 0x47]) }
const DOCUMENT: ClipboardContent = { kind: 'document', text: 'a document for an AI' }

// Why: FR-025 puts PNG bytes on the board, so a picture is compared by the bytes it carries.
const stringOf = (content: ClipboardContent): string =>
  content.kind === 'picture' ? new TextDecoder().decode(content.pngBytes) : content.text


interface Recording {
  readonly clipboard: Clipboard
  readonly received: ClipboardContent[]
}

function answeringClipboard(answer: ClipboardWriting): Recording {
  const received: ClipboardContent[] = []
  return {
    received,
    clipboard: {
      writeClipboardContent: (content: ClipboardContent): Promise<ClipboardWriting> => {
        received.push(content)
        return Promise.resolve(answer)
      },
    },
  }
}

function rejectingClipboard(reason: unknown): Clipboard {
  return {
    writeClipboardContent: (): Promise<ClipboardWriting> => Promise.reject(reason),
  }
}

function throwingClipboard(reason: unknown): Clipboard {
  return {
    writeClipboardContent: (): Promise<ClipboardWriting> => {
      throw reason
    },
  }
}

function watchedClipboard(answer: ClipboardWriting): {
  readonly clipboard: Clipboard
  readonly touched: string[]
} {
  const touched: string[] = []
  const inner: Clipboard = {
    writeClipboardContent: (): Promise<ClipboardWriting> => Promise.resolve(answer),
  }
  const clipboard = new Proxy(inner, {
    get(target, key, receiver): unknown {
      if (typeof key === 'string') touched.push(key)
      return Reflect.get(target, key, receiver) as unknown
    },
  })
  return { clipboard, touched }
}

const EVERY_REASON: readonly { readonly why: string; readonly reason: unknown }[] = [
  { why: 'an Error', reason: new Error('NotAllowedError: write permission denied') },
  { why: 'a string', reason: 'the clipboard is not available here' },
  { why: 'undefined', reason: undefined },
  { why: 'null', reason: null },
  { why: 'an object that is not an Error', reason: { name: 'NotAllowedError' } },
]


describe('the rosters these cases walk are the ones the tables state', () => {
  it('carries CHN-9\'s two payloads, the three faults, and both T-037 rows', () => {
    expect(T_008_R9.carries).toHaveLength(2)
    expect(CLIPBOARD_FAULTS).toHaveLength(3)
    expect(new Set(CLIPBOARD_FAULTS).size).toBe(3)
    expect(T_037_ROWS).toHaveLength(2)
    expect(EVERY_CONTENT).toHaveLength(BOUNDARY_TEXTS.length * T_008_R9.carries.length)
    expect(EVERY_REASON.length).toBeGreaterThan(0)
  })

  it('builds one content of every kind CHN-9 names, in the row\'s order', () => {
    const kinds = EVERY_CONTENT.map(({ content }) => content.kind)
    expect([...new Set(kinds)]).toEqual([...T_008_R9.carries])
  })
})


describe('PI-24 of table T-064 -- the whole of what ClipboardGateway publishes', () => {
  it('publishes `writeClipboard`, and no second runtime member', () => {
    expect(Object.keys(clipboardGateway).sort()).toEqual([...T_064_PI_24.runtimeNames].sort())
    expect(typeof writeClipboard).toBe('function')
  })

  it('re-exports the seam declared in this folder (Chapter 5.3, MUST)', () => {
    const seam: Clipboard | null = null
    const content: ClipboardContent | null = null
    const fault: ClipboardFault | null = null
    const writing: ClipboardWriting | null = null
    expect([seam, content, fault, writing]).toEqual([null, null, null, null])
  })

  it('takes the seam first and the content second', () => {
    expect(writeClipboard.length).toBe(2)
  })
})


describe('FR-033 -- the OS clipboard is written and never read', () => {
  it('publishes no member that would read the clipboard', () => {
    for (const name of Object.keys(clipboardGateway)) {
      expect(/read|paste|receive/i.test(name), `${T_024_IO_6.id}: ${name}`).toBe(false)
    }
    expect(T_024_IO_6.canRead).toBe(false)
    expect(T_008_R9.isOutboundOnly).toBe(true)
  })

  it('touches the one member of the seam and nothing else on it', async () => {
    const { clipboard, touched } = watchedClipboard({ ok: true })
    await writeClipboard(clipboard, PICTURE)
    expect(touched).toEqual([T_065_IF_5.member])
  })

  it('asks the seam once per call -- one request, one write', async () => {
    const { clipboard, received } = answeringClipboard({ ok: true })
    await writeClipboard(clipboard, PICTURE)
    expect(received).toHaveLength(1)
    await writeClipboard(clipboard, DOCUMENT)
    expect(received).toHaveLength(2)
  })

  it('refuses nothing of its own -- CHN-9 is send only, so FR-023 does not reach it', async () => {
    expect(T_008_R9.isValidatedIntake).toBe(false)
    for (const { why, content } of EVERY_CONTENT) {
      const { clipboard, received } = answeringClipboard({ ok: true })
      const writing = await writeClipboard(clipboard, content)
      expect(received, why).toHaveLength(1)
      expect(writing, why).toEqual({ ok: true })
    }
  })
})


describe('CHN-9 of table T-008 -- both payloads leave, exactly as they arrived', () => {
  it('hands every payload of both kinds to the seam (one case walks the row)', async () => {
    for (const { why, content } of EVERY_CONTENT) {
      const { clipboard, received } = answeringClipboard({ ok: true })
      await writeClipboard(clipboard, content)
      expect(received[0], why).toEqual(content)
      expect(received[0], why).toBe(content)
    }
  })

  it('sends the same picture it was given -- nothing is made again here (FR-025)', async () => {
    for (const { why, content } of EVERY_CONTENT) {
      const { clipboard, received } = answeringClipboard({ ok: true })
      await writeClipboard(clipboard, content)
      const sent = received[0]
      expect(sent?.kind, why).toBe(content.kind)
      expect(sent === undefined ? '' : stringOf(sent), why).toBe(stringOf(content))
    }
  })

  it('leaves the content it was handed as it found it', async () => {
    for (const { why, content } of EVERY_CONTENT) {
      const frozen = Object.freeze({ ...content }) as ClipboardContent
      const { clipboard } = answeringClipboard({ ok: true })
      await expect(writeClipboard(clipboard, frozen), why).resolves.toEqual({ ok: true })
      expect(frozen, why).toEqual(content)
    }
  })

  it('answers a promise rather than acting into the dark', () => {
    const { clipboard } = answeringClipboard({ ok: true })
    const answer = writeClipboard(clipboard, DOCUMENT)
    expect(typeof answer.then).toBe('function')
    return answer
  })
})


describe('FR-028 -- a refusal is a value, and this entry never throws', () => {
  it('gives back the seam\'s success as it stands', async () => {
    const { clipboard } = answeringClipboard({ ok: true })
    const writing = await writeClipboard(clipboard, PICTURE)
    expect(writing).toEqual({ ok: true })
    expect(Object.keys(writing)).toEqual(['ok'])
  })

  it('gives back each fault the seam names, unchanged (one case walks the three)', async () => {
    for (const fault of CLIPBOARD_FAULTS) {
      const { clipboard } = answeringClipboard({ ok: false, fault })
      const writing = await writeClipboard(clipboard, PICTURE)
      expect(writing, fault).toEqual({ ok: false, fault })
    }
  })

  it('resolves a value when the seam\'s promise rejects, for every reason', async () => {
    for (const { why, reason } of EVERY_REASON) {
      const writing = await writeClipboard(rejectingClipboard(reason), PICTURE)
      expect(writing, why).toEqual({ ok: false, fault: 'writeFailed' })
    }
  })

  it('resolves a value when the seam throws before it returns a promise', async () => {
    for (const { why, reason } of EVERY_REASON) {
      const writing = await writeClipboard(throwingClipboard(reason), DOCUMENT)
      expect(writing, why).toEqual({ ok: false, fault: 'writeFailed' })
    }
  })

  it('never throws and never rejects, for any payload and any reason', async () => {
    for (const { why, content } of EVERY_CONTENT) {
      for (const { why: whyReason, reason } of EVERY_REASON) {
        const where = `${why} / ${whyReason}`
        const rejected = writeClipboard(rejectingClipboard(reason), content)
        await expect(rejected, where).resolves.toHaveProperty('ok', false)
        const thrown = writeClipboard(throwingClipboard(reason), content)
        await expect(thrown, where).resolves.toHaveProperty('ok', false)
      }
    }
  })

  it('lets no message from the far side reach the caller', async () => {
    const sentence = 'NotAllowedError: Write permission denied.'
    const writing = await writeClipboard(rejectingClipboard(new Error(sentence)), PICTURE)
    expect(Object.keys(writing).sort()).toEqual(['fault', 'ok'])
    expect(JSON.stringify(writing)).not.toContain('NotAllowed')
    expect(JSON.stringify(writing)).not.toContain(sentence)
  })
})


describe('table T-037 -- the refusal carries what the notice needs', () => {
  it('holds every row of the fixed copy (one case walks both)', () => {
    for (const row of T_037_ROWS) {
      expect(row.holds(CLIPBOARD_FAULTS), `${row.id}: ${row.owes}`).toBe(true)
    }
  })

  it('names which refusal happened, and carries no prose of its own (NT-1)', async () => {
    for (const fault of CLIPBOARD_FAULTS) {
      const { clipboard } = answeringClipboard({ ok: false, fault })
      const writing = await writeClipboard(clipboard, DOCUMENT)
      expect(writing.ok, fault).toBe(false)
      if (writing.ok) continue
      expect(writing.fault, fault).toBe(fault)
      expect(writing.fault, fault).not.toContain(' ')
      expect(Object.keys(writing).sort(), fault).toEqual(['fault', 'ok'])
    }
  })

  it('tells success and refusal apart by `ok` alone, never by an absence', async () => {
    const good = await writeClipboard(answeringClipboard({ ok: true }).clipboard, PICTURE)
    expect(good.ok).toBe(true)
    expect(good).not.toHaveProperty('fault')
    for (const fault of CLIPBOARD_FAULTS) {
      const bad = await writeClipboard(answeringClipboard({ ok: false, fault }).clipboard, PICTURE)
      expect(bad.ok, fault).toBe(false)
      expect(bad, fault).toHaveProperty('fault')
    }
  })

  it('reports a rejection as one of the three, so a next step exists (NT-3a)', async () => {
    for (const { why, reason } of EVERY_REASON) {
      const writing = await writeClipboard(rejectingClipboard(reason), PICTURE)
      expect(writing.ok, why).toBe(false)
      if (writing.ok) continue
      expect(CLIPBOARD_FAULTS, why).toContain(writing.fault)
    }
  })
})


const nestedFrom = (flat: Readonly<Record<string, unknown>>): Record<string, unknown> => {
  const built: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(flat)) {
    const dot = key.indexOf('.')
    if (dot < 0) {
      built[key] = value
      continue
    }
    const head = key.slice(0, dot)
    const existing = built[head]
    const group = (typeof existing === 'object' && existing !== null ? existing : {}) as Record<
      string,
      unknown
    >
    group[key.slice(dot + 1)] = value
    built[head] = group
  }
  return built
}

const EXPORT_SETTINGS = nestedFrom(SETTINGS_DEFAULTS) as unknown as DocumentSettings

// Why: beta stores no ruler height (S-3 derives it from the font preset), and the panel width may be absent (its default fills in).
const EXPORT_PANEL_WIDTH_PX = taskGroupPanelWidthPxOf(EXPORT_SETTINGS)
const EXPORT_RULER_HEIGHT_PX = rulerHeightPxOf(drawnSettingsOf(EXPORT_SETTINGS))

const DEFAULT_COLUMN = String.fromCharCode(0x65e2, 0x5b9a)

const THEME_HUE = ((): number => {
  // Why: S-73 holds the hue's name now (table T-202, CR-851); the angle of that name is table T-305's (IMPS-170).
  const name = bare(specTable('T-202').rows.find((one) => one.id === 'S-73')?.by[DEFAULT_COLUMN] ?? '')
  const angle = specTable('T-305').rows.find((one) => bare(one.by['\u540d'] ?? '') === name)?.by['\u8272\u76f8']
  if (angle === undefined) throw new Error(`table T-305 has no hue named ${name}`)
  const value = Number(bare(angle))
  if (!Number.isFinite(value)) throw new Error('table T-305 states no number for the S-73 default')
  return value
})()

const EXPORT_SCREEN = { width: 1000, height: 800, appHeaderHeight: 56 } as const

const EXPORT_REGIONS: ScreenRegions = (() => {
  const canvasHeight = EXPORT_SCREEN.height - EXPORT_SCREEN.appHeaderHeight
  const taskGroupAreaWidth =
    EXPORT_SCREEN.width - SETTINGS_CONSTANTS.canvasPadding - EXPORT_PANEL_WIDTH_PX
  return {
    appHeader: { x: 0, y: 0, width: EXPORT_SCREEN.width, height: EXPORT_SCREEN.appHeaderHeight },
    scheduleCanvas: {
      x: 0,
      y: EXPORT_SCREEN.appHeaderHeight,
      width: EXPORT_SCREEN.width,
      height: canvasHeight,
    },
    taskGroupPanel: {
      x: 0,
      y: EXPORT_SCREEN.appHeaderHeight,
      width: EXPORT_PANEL_WIDTH_PX,
      height: canvasHeight,
    },
    timeRuler: {
      x: EXPORT_PANEL_WIDTH_PX,
      y: EXPORT_SCREEN.appHeaderHeight,
      width: taskGroupAreaWidth,
      height: EXPORT_RULER_HEIGHT_PX,
    },
    propertiesPanel: {
      x: EXPORT_SCREEN.width,
      y: EXPORT_SCREEN.appHeaderHeight,
      width: 0,
      height: canvasHeight,
    },
    taskGroupArea: {
      x: EXPORT_PANEL_WIDTH_PX,
      y: EXPORT_SCREEN.appHeaderHeight + EXPORT_RULER_HEIGHT_PX,
      width: taskGroupAreaWidth,
      height: canvasHeight - EXPORT_RULER_HEIGHT_PX - SETTINGS_CONSTANTS.canvasPadding,
    },
  }
})()

const EXPORT_VIEW: ScreenView = {
  language: 'ja',
  frame: { isFullScreen: false, dividers: [], scrollbars: [] },
  appHeaderItems: {
    documentTitle: 'a document on its way to the clipboard',
    openedFileName: null,
    fileSavedAt: null,
    fileSavedByteLength: null,
    fileNeverSavedText: '',
    commands: [],
    language: 'ja',
  },
  taskGroupPanel: {
    pinnedTitles: [],
    titles: [
      {
        taskGroupId: 'g1',
        depth: 1,
        ...taskGroupNameFont(1),
        indentPx: SETTINGS_CONSTANTS.taskGroupTitleIndent,
        box: { x: 0, y: 120, width: EXPORT_PANEL_WIDTH_PX, height: 60 },
        label: 'a task group that reaches the picture',
        wholeLabel: 'a task group that reaches the picture',
        isLabelTruncated: false,
        expander: { canOpen: true, canClose: true, canCloseBelow: false },
        isPinned: false,
        isSelected: false,
      },
    ],
  },
  propertiesPanel: null,
  commandPalette: null,
  openModal: null,
  notices: [],
  confirmation: null,
  tooltips: [],
}

const EXPORT_SCENE: ExportScene = {
  svg: '<svg xmlns="http://www.w3.org/2000/svg" data-from="svg-renderer"><circle cx="7" cy="11" r="3"/></svg>',
  regions: EXPORT_REGIONS,
  screenView: EXPORT_VIEW,
  settings: EXPORT_SETTINGS,
  themePreference: 'light',
  themeHue: THEME_HUE,
}

const sceneOfScreenHeight = (screenHeight: number): ExportScene => {
  const canvasHeight = screenHeight - EXPORT_SCREEN.appHeaderHeight
  const withHeight = (rect: ScreenRegions['taskGroupArea']): ScreenRegions['taskGroupArea'] => ({
    ...rect,
    height: canvasHeight,
  })
  return {
    ...EXPORT_SCENE,
    regions: {
      ...EXPORT_REGIONS,
      scheduleCanvas: withHeight(EXPORT_REGIONS.scheduleCanvas),
      taskGroupPanel: withHeight(EXPORT_REGIONS.taskGroupPanel),
      propertiesPanel: withHeight(EXPORT_REGIONS.propertiesPanel),
      taskGroupArea: {
        ...EXPORT_REGIONS.taskGroupArea,
        height: canvasHeight - EXPORT_RULER_HEIGHT_PX - SETTINGS_CONSTANTS.canvasPadding,
      },
    },
  }
}

const rootSizeOf = (svg: string): { readonly width: number; readonly height: number } => {
  const root = /<svg((?:[^<>"]|"[^"]*")*)>/.exec(svg)?.[1] ?? ''
  const attr = (name: string): number =>
    Number.parseFloat(new RegExp(`${name}="([^"]*)"`).exec(root)?.[1] ?? 'NaN')
  return { width: attr('width'), height: attr('height') }
}

const STILL_RASTERIZER: Rasterizer = {
  rasterizePng: () => Promise.resolve({ ok: true, pngBytes: Uint8Array.from([0x89, 0x50]) }),
}

interface PaintedSize {
  readonly widthPx: number
  readonly heightPx: number
}

// Why: a stub paints no pixels, so the size IO-6 carries is read from what the painter was asked for.
const sizeRecordingRasterizer = (asked: PaintedSize[]): Rasterizer => ({
  rasterizePng: (_svg, sizePx) => {
    asked.push(sizePx)
    return Promise.resolve({ ok: true, pngBytes: Uint8Array.from([0x89, 0x50]) })
  },
})

const pngOrThrow = (painted: Awaited<ReturnType<typeof exportPng>>): Uint8Array => {
  const fit = fitOrThrow(painted)
  if (!fit.png.ok) throw new Error('FR-025: the still rasterizer refused to paint')
  return fit.png.pngBytes
}

const fitOrThrow = <T extends { readonly ok: boolean }>(result: T): Extract<T, { readonly ok: true }> => {
  if (!result.ok) {
    throw new Error('CR-337: exportSvg/exportPng refused a picture this fixture expected to fit (S-217)')
  }
  return result as Extract<T, { readonly ok: true }>
}

describe('IO-6 of table T-024 -- the picture on this route is IO-3\'s own', () => {
  // Spec: IMPS-963
  it('GIVEN the PNG ImageExporter painted WHEN it leaves by the clipboard THEN the seam is handed those very bytes (IO-6, FR-025)', async () => {
    const pngBytes = pngOrThrow(await exportPng(STILL_RASTERIZER, EXPORT_SCENE))
    const { clipboard, received } = answeringClipboard({ ok: true })

    await writeClipboard(clipboard, { kind: 'picture', pngBytes })

    expect(received).toHaveLength(1)
    const sent = received[0]
    expect(sent?.kind).toBe('picture')
    expect(sent?.kind === 'picture' ? sent.pngBytes : null).toBe(pngBytes)
  })

  it('GIVEN IO-6 payload WHEN its painted size is read THEN it is exportCanvas wide and tall, as IO-3 is (S-81 of table T-204)', async () => {
    const asked: PaintedSize[] = []
    const pngBytes = pngOrThrow(await exportPng(sizeRecordingRasterizer(asked), EXPORT_SCENE))
    const { clipboard, received } = answeringClipboard({ ok: true })

    await writeClipboard(clipboard, { kind: 'picture', pngBytes })

    expect(received).toHaveLength(1)
    expect(asked).toHaveLength(1)
    const size = { width: asked[0]?.widthPx ?? Number.NaN, height: asked[0]?.heightPx ?? Number.NaN }
    expect(size.width).toBe(rootSizeOf(fitOrThrow(exportSvg(EXPORT_SCENE)).svg).width)
    expect(size.width).toBe(SETTINGS_CONSTANTS.exportCanvas.width)
    expect(size.height).toBeGreaterThanOrEqual(SETTINGS_CONSTANTS.exportCanvas.height)
    expect(size.height).toBeLessThanOrEqual(SETTINGS_CONSTANTS.exportCanvasHeightCap)
  })

  it('GIVEN one state WHEN IO-3, IO-4 and IO-6 each take their picture THEN all three carry one drawing (WY-2 of table T-041)', async () => {
    const assembled = fitOrThrow(exportSvg(EXPORT_SCENE))
    const both = fitOrThrow(await exportPng(STILL_RASTERIZER, EXPORT_SCENE))
    const { clipboard, received } = answeringClipboard({ ok: true })

    if (!both.png.ok) throw new Error('FR-025: the still rasterizer refused to paint')
    await writeClipboard(clipboard, { kind: 'picture', pngBytes: both.png.pngBytes })

    expect(both.svg).toBe(assembled.svg)
    const sent = received[0]
    expect(sent?.kind === 'picture' ? sent.pngBytes : null).toBe(both.png.pngBytes)
  })

  it('GIVEN a scene too tall for S-217 WHEN IO-6 is taken THEN nothing reaches the clipboard (FR-025 MUST, CR-337)', async () => {
    const ratio = SETTINGS_CONSTANTS.exportCanvas.width / EXPORT_SCREEN.width
    const overCeiling = SETTINGS_CONSTANTS.exportCanvasHeightCap / ratio + 1
    expect(overCeiling * ratio, 'the fixture is past S-217').toBeGreaterThan(
      SETTINGS_CONSTANTS.exportCanvasHeightCap,
    )

    const sentFor = async (screenHeight: number): Promise<readonly ClipboardContent[]> => {
      const { clipboard, received } = answeringClipboard({ ok: true })
      const answer = await exportPng(STILL_RASTERIZER, sceneOfScreenHeight(screenHeight))
      if (answer.ok && answer.png.ok) await writeClipboard(clipboard, { kind: 'picture', pngBytes: answer.png.pngBytes })
      return received
    }

    expect(await sentFor(overCeiling), 'nothing may go out for a scene that will not fit').toHaveLength(0)
    expect(await sentFor(EXPORT_SCREEN.height), 'a scene that fits still goes out').toHaveLength(1)
  })

  it('GIVEN the clipboard refuses WHEN an assembled picture is sent THEN the refusal is a value and the picture is untouched (FR-028)', async () => {
    const pngBytes = pngOrThrow(await exportPng(STILL_RASTERIZER, EXPORT_SCENE))
    const before = Array.from(pngBytes)
    for (const fault of CLIPBOARD_FAULTS) {
      const { clipboard } = answeringClipboard({ ok: false, fault })
      const writing = await writeClipboard(clipboard, { kind: 'picture', pngBytes })
      expect(writing, fault).toEqual({ ok: false, fault })
    }
    expect(Array.from(pngBytes)).toEqual(before)
  })
})
