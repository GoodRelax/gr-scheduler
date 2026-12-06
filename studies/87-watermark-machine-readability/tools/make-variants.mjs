// Renders the shipped GRS page, redraws its watermark at each trial opacity and size,
// and writes each trial as a standalone SVG and as the PNG that SVG rasterizes to (1920 x 1080).
// Usage: node make-variants.mjs <out-dir>
// GRS_WATERMARK_SIZES / GRS_WATERMARK_OPACITIES (comma lists) narrow the trials; GRS_WATERMARK_LABEL sets the label.
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../..')
const out = path.resolve(process.argv[2] ?? path.join(here, '../out'))
const LABEL = process.env.GRS_WATERMARK_LABEL ?? 'user 2026-12-06T09:10:35Z'
// S-221 now 0.01125 (21.6 px at 1920); each step is x1.2 in size.
const listOf = (text, fallback) => (text ? text.split(',').map(Number) : fallback)
const SIZES = listOf(process.env.GRS_WATERMARK_SIZES, [0.01125, 0.0135, 0.0162, 0.01944])
// S-102 now 0.06; trials go down to 0.005.
const OPACITIES = listOf(process.env.GRS_WATERMARK_OPACITIES, [0, 0.06, 0.04, 0.03, 0.02, 0.015, 0.01, 0.0075, 0.005])
const ANGLE = -30
const STEP = 14.44

fs.mkdirSync(path.join(out, 'svg'), { recursive: true })
fs.mkdirSync(path.join(out, 'png'), { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.GRS_CHROMIUM ?? '/opt/pw-browsers/chromium' })
for (const scheme of ['light', 'dark']) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, colorScheme: scheme })
  await page.goto('file://' + path.join(repo, 'dist/index.html'))
  await page.waitForSelector('g[data-role="Watermark"]')
  await page.waitForTimeout(800)
  const raster = await browser.newPage({ viewport: { width: 1920, height: 1080 }, colorScheme: scheme })
  for (const size of SIZES) {
    for (const opacity of OPACITIES) {
      if (opacity === 0 && size !== SIZES[0]) continue
      // Same geometry as watermarkSvg in src/adapter/svg-renderer/schedule-overlays.ts.
      const svg = await page.evaluate(({ size, opacity, LABEL, ANGLE, STEP }) => {
        const g = document.querySelector('g[data-role="Watermark"]')
        const rect = document.getElementById(g.getAttribute('clip-path').slice(5, -1)).querySelector('rect')
        const area = { x: +rect.getAttribute('x'), y: +rect.getAttribute('y'), width: +rect.getAttribute('width'), height: +rect.getAttribute('height') }
        const px = size * 1920, step = STEP * px
        const cx = area.x + area.width / 2, cy = area.y + area.height / 2, reach = Math.hypot(area.width, area.height) / 2
        const family = g.querySelector('text').getAttribute('font-family')
        let marks = ''
        for (let y = cy - reach; y <= cy + reach; y += step)
          for (let x = cx - reach; x <= cx + reach; x += step)
            marks += `<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" font-family='${family}' xml:space="preserve">${LABEL}</text>`
        g.setAttribute('opacity', String(opacity))
        g.setAttribute('font-size', px.toFixed(2))
        g.innerHTML = `<g transform="rotate(${ANGLE} ${cx.toFixed(2)} ${cy.toFixed(2)})">${marks}</g>`
        const s = g.closest('svg').cloneNode(true)
        s.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
        return s.outerHTML
      }, { size, opacity, LABEL, ANGLE, STEP })
      const name = `${scheme}-s${size}-o${opacity}`
      fs.writeFileSync(path.join(out, 'svg', name + '.svg'), svg)
      await raster.setContent(`<!DOCTYPE html><html><body style="margin:0">${svg}</body></html>`)
      await raster.screenshot({ path: path.join(out, 'png', name + '.png'), clip: { x: 0, y: 0, width: 1920, height: 1080 } })
      console.log(name)
    }
  }
  await page.close(); await raster.close()
}
await browser.close()
