// File: scn-117-a-scroll-keeps-the-host-of-the-picture-beneath.test: SCN-117 on the running app: a scroll and a pan never fill the Schedule Canvas host again (IMPS-2054, IF-1).
import { expect, test, type Page } from '@playwright/test'
import { launch, openThroughIc1, readSample, settle } from '../use-case/uc-harness'

test.use({ viewport: { width: 1280, height: 800 }, locale: 'en-US' })

// Why: MC-10's measured document is kept out of the build (MC-10); the largest bundled sample stands in for it, so the
// scroll and the pan reach pieces beyond the first drawn range. The rebuild count on MC-10's document is held by cr-892 and cr-897.
const LARGE_SAMPLE = 'sample-large-erp-program.ja.xml'
// Spec: SCN-117
// Why: the scenario sends ten wheel notches down, then pans right.
const WHEEL_NOTCHES = 10
const WHEEL_NOTCH_PX = 100
const PAN_STEPS = 10
const PAN_STEP_PX = 40

interface HostWatch {
  readonly filledAgain: number
  readonly rootReplaced: number
  readonly firstPiecesStillShown: number
  readonly firstPieces: number
  readonly piecesNow: number
}

// Spec: IMPS-2054, IF-1
// Why: a host filled again with the whole picture shows in three ways: its innerHTML is written, its root svg leaves it,
// or none of the pieces shown before the scroll is still in the page. Each is watched on the host itself.
const watchHost = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const host = document.querySelector('[data-role="Schedule Canvas"]') as HTMLElement
    const root = host.firstElementChild as Element
    const own = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML')!
    const watch = { filledAgain: 0, rootReplaced: 0, root, first: Array.from(root.querySelectorAll('*')) }
    Object.defineProperty(host, 'innerHTML', {
      configurable: true,
      get: () => own.get!.call(host),
      set: (text: string) => {
        watch.filledAgain += 1
        own.set!.call(host, text)
      },
    })
    const replaceChildren = host.replaceChildren.bind(host)
    host.replaceChildren = (...nodes: (string | Node)[]) => {
      watch.filledAgain += 1
      replaceChildren(...nodes)
    }
    new MutationObserver((records) => {
      for (const record of records) if (Array.from(record.removedNodes).includes(root)) watch.rootReplaced += 1
    }).observe(host, { childList: true })
    ;(window as any).__scn117 = watch
  })

const readWatch = (page: Page): Promise<HostWatch> =>
  page.evaluate(() => {
    const watch = (window as any).__scn117
    const host = document.querySelector('[data-role="Schedule Canvas"]') as HTMLElement
    return {
      filledAgain: watch.filledAgain,
      rootReplaced: watch.rootReplaced,
      firstPiecesStillShown: watch.first.filter((one: Element) => one.isConnected).length,
      firstPieces: watch.first.length,
      piecesNow: host.firstElementChild?.querySelectorAll('*').length ?? 0,
    }
  })

const rulerLabels = (page: Page): Promise<string> =>
  page.evaluate(() => Array.from(document.querySelectorAll('[data-role="Schedule Canvas"] text')).slice(0, 40).map((one) => one.textContent).join('|'))

// Spec: SCN-117, IMPS-2054, IF-1, FR-016, MK-7
test('SCN-117 a wheel down ten notches and a pan right move the picture beneath and never fill its host again @UC-007.OK', async ({ page }) => {
  test.setTimeout(120000)
  await launch(page)
  await openThroughIc1(page, LARGE_SAMPLE, readSample(LARGE_SAMPLE))
  await settle(page)
  await watchHost(page)
  const before = await readWatch(page)
  expect(before.firstPieces, 'premise: the picture beneath shows pieces').toBeGreaterThan(100)
  const labelsBefore = await rulerLabels(page)

  const canvas = (await page.locator('[data-role="Schedule Canvas"]').boundingBox())!
  const middle = { x: canvas.x + canvas.width * 0.6, y: canvas.y + canvas.height * 0.6 }
  await page.mouse.move(middle.x, middle.y)
  for (let notch = 0; notch < WHEEL_NOTCHES; notch += 1) {
    await page.mouse.wheel(0, WHEEL_NOTCH_PX)
    await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => done())))
  }
  await settle(page)
  const scrolled = await rulerLabels(page)

  // Why: MK-7 pans by a middle-button drag; dragging left brings later days in from the right.
  await page.mouse.move(middle.x, middle.y)
  await page.mouse.down({ button: 'middle' })
  for (let step = 1; step <= PAN_STEPS; step += 1) {
    await page.mouse.move(middle.x - step * PAN_STEP_PX, middle.y)
    await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => done())))
  }
  await page.mouse.up({ button: 'middle' })
  await settle(page)
  const panned = await rulerLabels(page)

  expect(scrolled, 'premise: the wheel moved what the Schedule Canvas shows').not.toBe(labelsBefore)
  expect(panned, 'premise: the pan moved what the Schedule Canvas shows').not.toBe(scrolled)
  const after = await readWatch(page)
  expect(after.filledAgain, 'IMPS-2054: the host is not filled again with the whole picture beneath').toBe(0)
  expect(after.rootReplaced, 'IMPS-2054: the root of the picture beneath stays on the host').toBe(0)
  expect(after.firstPiecesStillShown, `IMPS-2054: pieces shown before the scroll stay in the page ${JSON.stringify(after)}`).toBeGreaterThan(0)
})
