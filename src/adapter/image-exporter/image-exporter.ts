// File: ImageExporter: Assembles the exported picture of the screen and declares the Rasterizer seam.
// @unit      UF-39   (docs/spec/05-07-design.md, table T-075)
// @component ImageExporter, layer Adapter (table T-062)
// @purity    semi-pure-mutable
// @publishes table T-064 row PI-21

import {
  SETTINGS_CONSTANTS,
  type DocumentSettings,
  type DrawnSettings,
} from '../../entity/document-model/document-settings/document-settings'
import {
  drawnSettingsOf,
  type ScreenRect,
  type ScreenRegions,
} from '../../entity/layout-engine/screen-regions/screen-regions'
import { taskGroupTitleFontPxOf, type AppHeaderItems, type TaskGroupTitle, type ScreenView } from '../screen-renderer/screen-renderer'
import { bandBaselineYOf, colorOf, escaped, rounded, type ViewerValues } from '../svg-renderer/svg-renderer'
import type { Rastering, Rasterizer } from './rasterizer'

export type {
  RasterFault,
  RasterFaultReason,
  RasterSizePx,
  Rastering,
  Rasterizer,
} from './rasterizer'

export interface ExportScene {
  readonly svg: string
  readonly regions: ScreenRegions
  readonly screenView: ScreenView
  readonly settings: DocumentSettings
  readonly themePreference: ViewerValues['themePreference']
  readonly themeHue: number
  // Why: optional so a scene built by hand need not carry it; absent or null writes neither field (IX-18).
  readonly builtAt?: string | null
}

export interface ImageExportFault {
  readonly reason: 'tooTall'
}

interface SvgPicture {
  readonly svg: string
  readonly heightPx: number
}

export type SvgExport =
  | ({ readonly ok: true } & SvgPicture)
  | { readonly ok: false; readonly fault: ImageExportFault }

export type ImageExport =
  | ({ readonly ok: true } & SvgPicture & { readonly png: Rastering })
  | { readonly ok: false; readonly fault: ImageExportFault }

/** @purity pure */
function isDarkIn(scene: ExportScene): boolean {
  return scene.themePreference === 'dark'
}

// Spec: EP-1, EP-3
/** @purity pure */
function chromeGround(scene: ExportScene): string {
  return colorOf('S-150', scene.themeHue, isDarkIn(scene), scene.settings.isThemeMonochrome === true)
}

/** @purity pure */
function pictureGround(scene: ExportScene): string {
  return colorOf('S-146', scene.themeHue, isDarkIn(scene), scene.settings.isThemeMonochrome === true)
}

// Spec: EP-1, EP-3
/** @purity pure */
function chromeInk(scene: ExportScene): string {
  return colorOf('S-147', scene.themeHue, isDarkIn(scene), scene.settings.isThemeMonochrome === true)
}

// Trap: must not collide with an id inside the received picture it clips.
const FIT_CLIP_ID = 'grs-export-fit'

// Trap: never round a ratio; the far edge of a wide screen moves by pixels.
/** @purity pure */
function ratioText(ratio: number): string {
  return ratio.toString()
}

/** @purity pure */
function scaledRect(rect: ScreenRect, ratio: number): ScreenRect {
  return {
    x: rect.x * ratio,
    y: rect.y * ratio,
    width: rect.width * ratio,
    height: rect.height * ratio,
  }
}

/** @purity pure */
function rectSvg(rect: ScreenRect, fill: string): string {
  return (
    `<rect x="${rounded(rect.x)}" y="${rounded(rect.y)}"` +
    ` width="${rounded(rect.width)}" height="${rounded(rect.height)}" fill="${fill}"/>`
  )
}

// Spec: IMPS-1215
/** @purity pure */
function textSvg(
  x: number, y: number, fontSizePx: number, text: string, ink: string, weight: number | null = null,
): string {
  const weighted = weight === null ? '' : ` font-weight="${weight}"`
  return (
    `<text x="${rounded(x)}" y="${rounded(y)}" font-size="${rounded(fontSizePx)}"${weighted}` +
    ` font-family="${escaped(NOT_STORED_TYPEFACES['S-246'])}"` +
    ` fill="${ink}" xml:space="preserve">${escaped(text)}</text>`
  )
}

// Spec: EP-1, BR-2, BR-6, BR-7, IMPS-1220
/** @purity pure */
function appHeaderSvg(
  band: ScreenRect,
  items: AppHeaderItems,
  scene: ExportScene,
  ratio: number,
): string {
  const ground = rectSvg(scaledRect(band, ratio), chromeGround(scene))
  const documentTitle = items.documentTitle
  if (documentTitle === null || documentTitle === '') return ground
  const titlePx = NOT_STORED_DOCUMENT_TITLE_SIZES['S-225'] * NOT_STORED_CHROME_SCALE['S-235']
  const x = (band.x + (items.documentTitleLeftPx ?? 0)) * ratio
  const y = bandBaselineYOf(band, titlePx) * ratio
  const weight = NOT_STORED_DOCUMENT_TITLE_SIZES['S-463']
  return ground + textSvg(x, y, titlePx * ratio, documentTitle, chromeInk(scene), weight)
}

// Spec: EP-3, EP-4, HF-21
/** @purity pure */
function taskGroupTitleSvg(
  title: TaskGroupTitle,
  panel: ScreenRect,
  settings: DrawnSettings,
  ink: string,
  ratio: number,
  linkInk: string | null = null,
): string {
  if (title.label === null || title.label === '') return ''
  const fontSizePx = taskGroupTitleFontPxOf(title.depth, settings)
  const x = (panel.x + title.indentPx) * ratio
  const y = (title.box.y + fontSizePx) * ratio
  if (title.hyperlink === undefined || linkInk === null) return textSvg(x, y, fontSizePx * ratio, title.label, ink)
  return textSvg(x, y, fontSizePx * ratio, title.label, linkInk).replace('<text ', '<text text-decoration="underline" ')
}

// Spec: EP-2, EP-3, FR-017, FR-156, IMPS-715
// Why: the zone abbreviation of each ruler clock row, as the screen prints it over the panel (text-anchor end).
/** @purity pure */
function rulerAbbreviationsSvg(view: ScreenView, ink: string, ratio: number): string {
  return (view.taskGroupPanel.rulerAbbreviations ?? [])
    .map(/** @purity pure */ (one) => {
      const x = (one.box.x + one.box.width) * ratio
      return textSvg(x, one.baseline * ratio, one.fontPx * ratio, one.text, ink).replace('<text ', '<text text-anchor="end" ')
    })
    .join('')
}

// Spec: EP-3, FR-042
/** @purity pure */
function groupGridLinesSvg(view: ScreenView, scene: ExportScene, ratio: number): string {
  const ink = colorOf('S-165', scene.themeHue, isDarkIn(scene), scene.settings.isThemeMonochrome === true)
  return (view.taskGroupPanel.groupGridLines ?? [])
    .map((line) => rectSvg(scaledRect(line, ratio), ink))
    .join('')
}

// Spec: EP-9
/** @purity pure */
function dividerLinesSvg(view: ScreenView, scene: ExportScene, ratio: number): string {
  const ink = colorOf('S-149', scene.themeHue, isDarkIn(scene), scene.settings.isThemeMonochrome === true)
  return view.frame.dividers
    .map((divider) => rectSvg(scaledRect(divider.line, ratio), ink))
    .join('')
}

const BUILT_AT_FIELD = 'grs-built-at'

// Spec: IX-18
/** @purity pure */
function builtAtMetadataSvg(builtAt: string | null | undefined): string {
  if (builtAt === null || builtAt === undefined) return ''
  // Why: a <meta> inside the svg makes the HTML parser close the svg when the SVG text is pasted into a web page (BGQA114 question 4).
  return `<metadata data-${BUILT_AT_FIELD}="${escaped(builtAt)}"/>`
}

// Why: the PNG chunk CRC of ISO/IEC 15948 annex D, one table built once.
const CRC_TABLE: readonly number[] = Array.from({ length: 256 }, /** @purity pure */ (_, n) => {
  let c = n
  for (let k = 0; k < 8; k += 1) c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

/** @purity pure */
function crc32Of(bytes: Uint8Array): number {
  let c = 0xffffffff
  for (const byte of bytes) c = (CRC_TABLE[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

/** @purity pure */
function bigEndianWord(value: number): Uint8Array {
  return Uint8Array.of((value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff)
}

// Trap: one Latin-1 byte per character, as tEXt is read; a UTF-8 encoder would split a wide character in two.
/** @purity pure */
function textChunkOf(key: string, value: string): Uint8Array {
  const data = Uint8Array.from(`tEXt${key}\u0000${value}`, /** @purity pure */ (character) => character.charCodeAt(0) & 0xff)
  const chunk = new Uint8Array(4 + data.length + 4)
  chunk.set(bigEndianWord(data.length - 4), 0)
  chunk.set(data, 4)
  chunk.set(bigEndianWord(crc32Of(data)), 4 + data.length)
  return chunk
}

// Spec: IX-18
// Why: just before IEND, so every chunk the rasterizer wrote keeps its bytes; bytes not ending in IEND come back as they were.
/** @purity pure */
function withBuiltAtText(pngBytes: Uint8Array, builtAt: string | null | undefined): Uint8Array {
  if (builtAt === null || builtAt === undefined) return pngBytes
  const iendStart = pngBytes.length - 12
  const isIendLast =
    iendStart >= 8 &&
    String.fromCharCode(...pngBytes.subarray(iendStart + 4, iendStart + 8)) === 'IEND' &&
    pngBytes[iendStart] === 0 && pngBytes[iendStart + 1] === 0 && pngBytes[iendStart + 2] === 0 && pngBytes[iendStart + 3] === 0
  if (!isIendLast) return pngBytes
  const chunk = textChunkOf(BUILT_AT_FIELD, builtAt)
  const written = new Uint8Array(pngBytes.length + chunk.length)
  written.set(pngBytes.subarray(0, iendStart), 0)
  written.set(chunk, iendStart)
  written.set(pngBytes.subarray(iendStart), iendStart + chunk.length)
  return written
}

// Spec: FR-025, FR-080, IX-10, IX-11, EP-24, TX-9, IMPS-961, IX-1, IX-5, IX-9, IMPS-801, EP-10, EP-13, EP-15, EP-16, EP-17, EP-18, EP-19, EP-20, EP-21, EP-22, EP-23, IMPS-948, IMPS-956, IMPS-957, IMPS-959, IX-2, IX-18
/** @purity pure */
export function exportSvg(scene: ExportScene): SvgExport {
  const { regions, screenView, settings } = scene
  const screenWidth = Math.max(1, regions.scheduleCanvas.x + regions.scheduleCanvas.width)
  const canvas = SETTINGS_CONSTANTS.exportCanvas
  const ratio = canvas.width / screenWidth
  const screenHeight = Math.max(1, regions.scheduleCanvas.y + regions.scheduleCanvas.height)
  // Trap: ceil the 0.01-rounded height; a raw ceil turns float noise into one more pixel row.
  const grownHeight = Math.ceil(Number(rounded(screenHeight * ratio)))
  const height = Math.max(canvas.height, grownHeight)
  if (height > SETTINGS_CONSTANTS.exportCanvasHeightCap) {
    return { ok: false, fault: { reason: 'tooTall' } }
  }

  const titles = screenView.taskGroupPanel.titles
  const panel = regions.taskGroupPanel
  const pinned = screenView.taskGroupPanel.pinnedTitles
  const drawn = drawnSettingsOf(settings)
  const ink = chromeInk(scene)
  const linkInk = colorOf('S-503', scene.themeHue, isDarkIn(scene), scene.settings.isThemeMonochrome === true)
  const drawnHere =
    appHeaderSvg(regions.appHeader, screenView.appHeaderItems, scene, ratio) +
    rectSvg(scaledRect(panel, ratio), chromeGround(scene)) +
    [...pinned, ...titles].map((title) => taskGroupTitleSvg(title, panel, drawn, ink, ratio, linkInk)).join('') +
    groupGridLinesSvg(screenView, scene, ratio) +
    rulerAbbreviationsSvg(screenView, ink, ratio) +
    dividerLinesSvg(screenView, scene, ratio)

  const width = canvas.width
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${rounded(width)}"` +
    ` height="${rounded(height)}" viewBox="0 0 ${rounded(width)} ${rounded(height)}">` +
    builtAtMetadataSvg(scene.builtAt) +
    `<defs><clipPath id="${FIT_CLIP_ID}">` +
    `<rect x="0" y="0" width="${rounded(width)}" height="${rounded(height)}"/>` +
    '</clipPath></defs>' +
    `<g clip-path="url(#${FIT_CLIP_ID})">` +
    rectSvg({ x: 0, y: 0, width, height }, pictureGround(scene)) +
    `<g transform="scale(${ratioText(ratio)})">${scene.svg}</g>` +
    drawnHere +
    '</g></svg>'

  return { ok: true, svg, heightPx: height }
}

// Spec: FR-025, FR-028, IX-18
/** @purity semi-pure-mutable */
export async function exportPng(
  rasterizer: Rasterizer,
  scene: ExportScene,
): Promise<ImageExport> {
  const picture = exportSvg(scene)
  if (!picture.ok) return picture
  // Trap: paint at the picture's own height, not the export canvas setting's.
  const sizePx = {
    widthPx: SETTINGS_CONSTANTS.exportCanvas.width,
    heightPx: picture.heightPx,
  }
  try {
    const png = await rasterizer.rasterizePng(picture.svg, sizePx)
    return { ...picture, png: png.ok ? { ok: true, pngBytes: withBuiltAtText(png.pngBytes, scene.builtAt) } : png }
  } catch {
    // Why: a rejection's reason cannot be read without its message; report the least claim.
    return {
      ...picture,
      png: {
        ok: false,
        fault: { reason: 'rasterFailed', what: 'the rasterizer rejected instead of answering' },
      },
    }
  }
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_DOCUMENT_TITLE_SIZES: {
  readonly 'S-225': number
  readonly 'S-226': number
  readonly 'S-461': number
  readonly 'S-462': number
  readonly 'S-463': number
  readonly 'S-490': number
  readonly 'S-491': number
  readonly 'S-492': number
} = {
  'S-225': 20,
  'S-226': 12,
  'S-461': 0.05,
  'S-462': 1.92,
  'S-463': 700,
  'S-490': 16.5,
  'S-491': 18,
  'S-492': 1,
}

// Spec: T-206
const NOT_STORED_CHROME_SCALE: {
  readonly 'S-235': number
} = {
  'S-235': 0.6667,
}

// Spec: T-206
const NOT_STORED_TYPEFACES: {
  readonly 'S-246': string
} = {
  'S-246': '"Yu Gothic UI", "Yu Gothic", YuGothic, "BIZ UDPGothic", sans-serif',
}
// </generated>
