// File: cr-986-the-image-prompt-notice-shows-the-steps-until-dismissed.test: CR-986 on the shipped build: the notice of the copied image prompt puts three steps under its first line and stays until the author dismisses it.

import { expect, test, type Locator, type Page } from '@playwright/test'
import { readRepoFile } from '../spec-files'
import { join } from 'node:path'
import { launch } from '../use-case/uc-harness'

const WORDS = JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as {
  readonly reasons: readonly {
    readonly specTableRowId: string
    readonly text: Readonly<Record<'ja' | 'en', string>>
    readonly nextStep?: Readonly<Record<'ja' | 'en', string>>
  }[]
}

const COPY_PROMPT = 'IC-115'
const COPY_PICTURE = 'IC-3'
const PROMPT_COPIED = 'RS-65'
const PICTURE_COPIED = 'RS-68'

interface ScreenCase {
  readonly language: 'ja' | 'en'
  readonly locale: string
  readonly colorScheme: 'light' | 'dark'
  readonly width: number
  readonly isEachStepOnOneLine: boolean
}

// Why: 640 px is narrower than the longest step in both languages, so the steps wrap there (NT-9 allows the wrap).
const SCREEN_CASES: readonly ScreenCase[] = [
  { language: 'ja', locale: 'ja-JP', colorScheme: 'light', width: 2560, isEachStepOnOneLine: true },
  { language: 'en', locale: 'en-US', colorScheme: 'dark', width: 1280, isEachStepOnOneLine: true },
  { language: 'ja', locale: 'ja-JP', colorScheme: 'dark', width: 640, isEachStepOnOneLine: false },
  { language: 'en', locale: 'en-US', colorScheme: 'light', width: 640, isEachStepOnOneLine: false },
]

/** @purity non-pure */
async function openWithClipboard(page: Page): Promise<void> {
  await page.addInitScript(/** @purity non-pure */ () => {
    const board = navigator.clipboard as unknown as Record<string, unknown>
    board['writeText'] = async (): Promise<void> => undefined
    board['write'] = async (): Promise<void> => undefined
  })
  await launch(page)
}

// Why: on a 640 px screen IC-115 lies past the right edge, and the App Header scrolls sideways to it.
/** @purity non-pure */
async function pressEntrance(page: Page, icon: string): Promise<void> {
  const entrance = page.locator(`[data-icon="${icon}"]`).first()
  await entrance.scrollIntoViewIfNeeded()
  const box = await entrance.boundingBox()
  if (box === null) throw new Error(`${icon} is not on the screen`)
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
}

/** @purity pure */
function noticeOf(page: Page, reason: string): Locator {
  return page.locator(`[data-notification-box="${reason}"]`)
}

interface NoticeLayout {
  readonly box: DOMRect
  readonly words: DOMRect
  readonly dismiss: DOMRect
  readonly steps: DOMRect
  readonly stepLineTops: readonly number[]
}

// Why: the painted line tops count what the eye sees; the text alone cannot tell a wrapped step from a new one.
/** @purity semi-pure-mutable */
async function layoutOf(notice: Locator, steps: string): Promise<NoticeLayout> {
  return notice.evaluate(/** @purity semi-pure-mutable */ (box: Element, text: string) => {
    const parts = Array.from(box.children)
    const stepsPart = parts.find((one) => one.textContent === text)
    const dismissPart = box.querySelector('button')
    if (stepsPart === undefined || dismissPart === null) throw new Error('the notice lacks the steps or the button')
    const range = document.createRange()
    range.selectNodeContents(stepsPart)
    const tops = Array.from(range.getClientRects()).filter((one) => one.width > 0).map((one) => Math.round(one.top))
    return {
      box: box.getBoundingClientRect().toJSON() as DOMRect,
      words: parts[0]!.getBoundingClientRect().toJSON() as DOMRect,
      dismiss: dismissPart.getBoundingClientRect().toJSON() as DOMRect,
      steps: stepsPart.getBoundingClientRect().toJSON() as DOMRect,
      stepLineTops: [...new Set(tops)],
    }
  }, steps)
}

for (const { language, locale, colorScheme, width, isEachStepOnOneLine } of SCREEN_CASES) {
  test.describe(`${language}, ${colorScheme}, ${String(width)} px wide`, () => {
    test.use({ viewport: { width, height: 900 }, locale, colorScheme })

    // Spec: SCN-881, SCN-883, FR-368, NT-8, NT-9, RS-65
    test('the steps stand under the first line, OK stays on the screen and takes the notice away @UC-022.OK', async ({ page }) => {
      const words = WORDS.reasons.find((one) => one.specTableRowId === PROMPT_COPIED)
      const steps = words?.nextStep?.[language]
      if (words === undefined || steps === undefined) throw new Error(`the dictionary holds no steps for ${PROMPT_COPIED}`)
      await openWithClipboard(page)
      await pressEntrance(page, COPY_PROMPT)
      const notice = noticeOf(page, PROMPT_COPIED)
      await expect(notice).toContainText(words.text[language])
      const layout = await layoutOf(notice, steps)
      expect(layout.steps.top, 'the steps are under the words').toBeGreaterThanOrEqual(layout.words.bottom)
      expect(layout.steps.top, 'the steps are under OK').toBeGreaterThanOrEqual(layout.dismiss.bottom)
      expect(layout.dismiss.left, 'OK follows the words on the first line').toBeGreaterThanOrEqual(layout.words.right)
      if (isEachStepOnOneLine) expect(layout.stepLineTops).toHaveLength(3)
      else expect(layout.stepLineTops.length).toBeGreaterThan(3)
      expect(layout.box.left).toBeGreaterThanOrEqual(0)
      expect(layout.box.right).toBeLessThanOrEqual(width)
      await notice.getByRole('button').click()
      await expect(notice).toHaveCount(0)
    })
  })
}

test.describe('with another notice standing', () => {
  test.use({ viewport: { width: 1280, height: 900 }, locale: 'en-US' })

  // Spec: SCN-883, FR-368, NT-8
  for (const key of ['Enter', 'Escape']) {
    test(`${key} takes the newest notice, the copied prompt, and leaves the older one @UC-022.OK`, async ({ page }) => {
      await openWithClipboard(page)
      await pressEntrance(page, COPY_PICTURE)
      await expect(noticeOf(page, PICTURE_COPIED)).toHaveCount(1)
      await pressEntrance(page, COPY_PROMPT)
      await expect(noticeOf(page, PROMPT_COPIED)).toHaveCount(1)
      const [older, newer] = [await noticeOf(page, PICTURE_COPIED).boundingBox(), await noticeOf(page, PROMPT_COPIED).boundingBox()]
      const [upper, lower] = older!.y < newer!.y ? [older!, newer!] : [newer!, older!]
      expect(upper.y + upper.height, 'the two notices do not cover each other').toBeLessThanOrEqual(lower.y)
      await page.keyboard.press(key)
      await expect(noticeOf(page, PROMPT_COPIED)).toHaveCount(0)
      await expect(noticeOf(page, PICTURE_COPIED)).toHaveCount(1)
    })
  }
})
