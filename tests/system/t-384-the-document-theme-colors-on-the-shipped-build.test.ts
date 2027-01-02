// File: t-384-the-document-theme-colors-on-the-shipped-build.test: FR-041 table T-384 on the shipped build: what follows the theme hue and what stays fixed, read from the spec alone.

import { expect, test, type Browser, type Page } from '@playwright/test'
import { CLEARING_UP_MS, launchReferenceBrowser } from './live-app'
import { pressEntrance, saveDocument, settle } from './cr-570-tree-state-stage'
import { readDocumentOf, rowIdOf } from './w3-t1-stage'
import {
  OPEN_SETTINGS,
  PROPERTIES,
  apply,
  documentOf,
  figureAttribute,
  hueAngleOf,
  openWith,
  rgbOf,
  rgbToHsl,
  themeRowAt,
  toggleLightDark,
} from './t-383-stage'

const COMMENT = 'aaaaaaaa-0000-4000-8000-000000000002'
const HUES = ['blue', 'red', 'green'] as const
const SIDES = ['light', 'dark'] as const

let browser: Browser | null = null

test.beforeAll(async () => {
  browser = await launchReferenceBrowser()
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

const need = (): Browser => {
  if (browser === null) throw new Error('no browser')
  return browser
}

// Why: a dependency 2 -> 3, a status date with the progress line shown, and a comment box whose outline follows nothing chosen.
/** @purity pure */
function annotatedDocument(): string {
  return documentOf(6, (doc) => {
    doc.scheduleData.tasks[1].actualStart = doc.scheduleData.tasks[1].start
    doc.scheduleData.tasks[1].actualStop = `${doc.scheduleData.tasks[1].start.slice(0, 10)}T17:00:00`
    doc.scheduleData.tasks[2].predecessorLinks = [{ predecessorUid: 2, type: 1 }]
    doc.scheduleData.project.statusDate = '2026-03-10T17:00:00'
    doc.documentSettings.scheduleCanvasElements.isProgressLineVisible = true
    doc.scheduleData.commentBoxes = [
      {
        id: COMMENT,
        text: 'Review point',
        style: { fill: { color: { type: 'theme' } }, stroke: { color: { type: 'theme' }, widthPx: 1 }, font: { color: { type: 'theme' }, sizePx: 12 } },
        leaderTarget: { type: 'freePoint', dateTime: '2026-03-16T08:00:00', taskGroupId: rowIdOf(3), taskGroupTopOffsetPercent: 50 },
        bodyOffsetPx: { dx: 30, dy: -30 },
      },
    ]
  })
}

/** @purity semi-pure-mutable */
async function strokesOf(page: Page, figure: string): Promise<string[]> {
  const ground = await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)
  const found = await page.evaluate(
    (name: string) => Array.from(document.querySelectorAll(`[data-role="Schedule Canvas"] svg [data-figure="${name}"]`)).map((one) => one.getAttribute('stroke') ?? 'none'),
    figure,
  )
  const groundRgb = JSON.stringify(rgbOf(ground))
  return found.filter((one) => one !== 'none' && JSON.stringify(rgbOf(one)) !== groundRgb)
}

/** @purity semi-pure-mutable */
async function fixedColors(page: Page): Promise<{ dependency: string[]; progress: string[]; comment: string[]; leader: string[] }> {
  return {
    dependency: await strokesOf(page, 'dep-2-3'),
    progress: await strokesOf(page, 'progress-line'),
    comment: await strokesOf(page, `comment-${COMMENT}`),
    leader: await strokesOf(page, `comment-${COMMENT}-leader`),
  }
}

test.describe('T-384 the document theme colors', () => {
  test.setTimeout(240_000)

  // Spec: IMPS-139, IMPS-140, IMPS-141
  test('IMPS-139 IMPS-140 IMPS-141 the annotation, dependency and progress line colors are the fixed T-236 values at every theme hue', async () => {
    const stage = await openWith(need(), annotatedDocument())
    try {
      for (const side of SIDES) {
        if (side === 'dark') await toggleLightDark(stage.page)
        const want = {
          dependency: rgbOf(themeRowAt('S-159', side, 0)),
          progress: rgbOf(themeRowAt('S-160', side, 0)),
          annotation: rgbOf(themeRowAt('S-312', side, 0)),
        }
        for (const hue of HUES) {
          await apply(stage.page, [{ type: 'editDocumentSettings', set: { themeHue: hue } }])
          const seen = await fixedColors(stage.page)
          for (const [part, list] of Object.entries(seen)) expect(list.length, `premise: ${part} is drawn at ${side} ${hue}`).toBeGreaterThan(0)
          for (const one of seen.dependency) expect(rgbOf(one), `${side} ${hue}: the dependency line is S-159`).toEqual(want.dependency)
          for (const one of seen.progress) expect(rgbOf(one), `${side} ${hue}: the progress line is S-160`).toEqual(want.progress)
          for (const one of [...seen.comment, ...seen.leader]) expect(rgbOf(one), `${side} ${hue}: the annotation is S-312`).toEqual(want.annotation)
          const plan = rgbOf((await figureAttribute(stage.page, 'task-1-plan', 'stroke')) ?? '')
          expect(rgbToHsl(plan).h, `premise: the theme moved to ${hue}`).toBeCloseTo(hueAngleOf(hue), -1)
        }
      }
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-142
  test('IMPS-142 neither the dependency line color nor the progress line color is saved', async () => {
    const stage = await openWith(need(), annotatedDocument())
    try {
      const written = (await saveDocument(stage.page)).toLowerCase()
      const held = JSON.stringify(await readDocumentOf(stage.page)).toLowerCase()
      expect(written.length, 'premise: the save wrote the document').toBeGreaterThan(100)
      for (const text of [written, held]) {
        for (const id of ['S-159', 'S-160']) {
          for (const side of SIDES) expect(text, `${id} ${side} is not in the document`).not.toContain(themeRowAt(id, side, 0).toLowerCase())
        }
        expect(text, 'no key names a dependency or progress line color').not.toMatch(/"(dependency|progressline)[a-z]*colou?r[a-z]*"\s*:/)
      }
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-150
  test('IMPS-150 the chosen light or dark is handed to the browser as color-scheme', async () => {
    const stage = await openWith(need(), annotatedDocument())
    try {
      const scheme = (): Promise<string> => stage.page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)
      const first = await scheme()
      expect(['light', 'dark'], 'premise: a side is chosen').toContain(first)
      await toggleLightDark(stage.page)
      expect(await scheme()).toBe(first === 'light' ? 'dark' : 'light')
      await toggleLightDark(stage.page)
      expect(await scheme()).toBe(first)
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-160
  test('IMPS-160 a hue picked while monochrome is on is drawn once color comes back', async () => {
    const stage = await openWith(need(), annotatedDocument())
    try {
      await apply(stage.page, [{ type: 'editDocumentSettings', set: { isThemeMonochrome: true } }])
      const gray = rgbToHsl(rgbOf((await figureAttribute(stage.page, 'task-1-plan', 'fill')) ?? ''))
      expect(gray.s, 'premise: monochrome draws gray').toBeLessThan(1)
      expect(await pressEntrance(stage.page, OPEN_SETTINGS), 'IC-17 is on the screen').toBe(true)
      await stage.page.click(`${PROPERTIES} button[data-field-row="K-60"][data-color-choice="red"]`)
      await settle(stage.page)
      expect((await readDocumentOf(stage.page)).documentSettings.themeHue, 'premise: the pick wrote the hue').toBe('red')
      await apply(stage.page, [{ type: 'editDocumentSettings', set: { isThemeMonochrome: false } }])
      const back = rgbToHsl(rgbOf((await figureAttribute(stage.page, 'task-1-plan', 'fill')) ?? ''))
      expect(back.s, 'color is back').toBeGreaterThan(5)
      expect(Math.abs(back.h - hueAngleOf('red')), 'the hue picked under monochrome').toBeLessThanOrEqual(2)
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-162
  test('IMPS-162 the theme color field is swatch rows only, with no row words outside the swatches', async () => {
    const stage = await openWith(need(), annotatedDocument())
    try {
      expect(await pressEntrance(stage.page, OPEN_SETTINGS), 'IC-17 is on the screen').toBe(true)
      const field = await stage.page.evaluate((panel: string) => {
        const palette = document.querySelector(`${panel} [data-color-palette="K-60"]`)
        if (palette === null) return null
        const leaves = Array.from(palette.querySelectorAll('*')).filter((one) => one.children.length === 0)
        return {
          swatches: palette.querySelectorAll('button[data-color-choice]').length,
          others: leaves.filter((one) => !(one instanceof HTMLButtonElement && one.hasAttribute('data-color-choice'))).map((one) => one.outerHTML.slice(0, 80)),
          words: palette.textContent?.trim() ?? '',
        }
      }, PROPERTIES)
      expect(field, 'premise: the theme color field is on the settings face').not.toBeNull()
      expect(field?.swatches, 'premise: the swatches are drawn').toBeGreaterThan(0)
      expect(field?.others, 'nothing but swatches').toEqual([])
      expect(field?.words, 'no row words outside the swatches').toBe('')
    } finally {
      await stage.close()
    }
  })
})
