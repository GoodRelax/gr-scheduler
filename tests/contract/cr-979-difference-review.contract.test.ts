// File: Difference Review: check the displayed choices, hit targets and file decisions.

import { describe, expect, it } from 'vitest'
import { differenceReviewBoundsOf } from '../../src/adapter/screen-renderer/open-modals'
import type { DisplayLanguage, ScreenView, ScreenViewReadings } from '../../src/adapter/screen-renderer/screen-renderer'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { sessionOpenOn, viewOf } from './dfc-721-open-surface-stage'
import { oneByRole, surfaceOf, type FakeElement } from '../fixtures/fake-browser'
import {
  here, jsonBytes, oneTaskGroupDocument, OPEN_CHOOSER, settingNumber, shellStage, SPEC_WORDS,
  THERE_TASK_GROUP, UTF8, type ShellStage,
} from './cr-610-file-flow-stage'

const REVIEW = 'Difference Review Dialog'
const MERGE = ['IC-96', 'IC-95', 'IC-97']
const BROKEN = ['IC-170', 'IC-97']
const CANDIDATE_COUNT = 300
const COLUMN_COUNT = 100
const CURRENT = '\u4f01\u753b\u30d5\u30a7\u30fc\u30ba'
const OTHER = '\u4f1a\u54e1\u30b5\u30a4\u30c8'
const RESEARCH = '\u5e02\u5834\u8abf\u67fb'
type Words = Record<DisplayLanguage, string>
const icons: { specTableRowId: string; label: Words; hint: Words }[] = SPEC_WORDS.icons
const parts: { part: string; text: Words }[] = SPEC_WORDS.differenceReview
const reviewWord = (part: string, language: DisplayLanguage) => parts.find((row) => row.part === part)!.text[language]

/** @purity non-pure */
function expectChoices(review: FakeElement, entries: string[], language: DisplayLanguage) {
  const buttons = review.querySelectorAll('button')
  expect(buttons.map((entry) => entry.getAttribute('data-icon'))).toEqual(entries)
  for (const button of buttons) {
    const words = icons.find((row) => row.specTableRowId === button.getAttribute('data-icon'))!
    expect(button.children.map((child) => child.tagName)).toEqual(['SVG', 'SPAN'])
    expect(button.textContent).toBe(words.label[language])
    expect(review.textContent).not.toContain(words.hint[language])
  }
}

/** @purity semi-pure-mutable */
function reviewWithCandidates(built: ShellStage, language: DisplayLanguage) {
  const mergeCandidates = Array.from({ length: CANDIDATE_COUNT }, (_, index) => ({
    currentUid: index + 1, incomingUid: index + 2, currentName: CURRENT, incomingName: OTHER,
    ...(index === 0 ? { originMatchedName: 'Earlier' } : {}),
  }))
  const { openModal } = viewOf(sessionOpenOn('U-61', language), { mergeCandidates })
  return { ...built.last(), language, openModal }
}

/** @purity non-pure */
function hit(built: ShellStage, target: FakeElement) {
  const dom = built.dom!
  for (const node of dom.world.created) {
    Object.defineProperty(node, 'parentElement', { configurable: true, get: () => node.parentNode })
  }
  Object.assign(dom.host, { elementFromPoint: () => target })
  return surfaceOf(dom).readScreenPartAt(0, 0)
}

/** @purity pure */
function plan(names: string[], isIncoming: boolean) {
  const document = isIncoming ? oneTaskGroupDocument('Other', THERE_TASK_GROUP, 1) : here()
  const first = document.scheduleData.tasks![0]!
  const tasks = names.map((name, index) => ({ ...first, uid: index + 1, siblingIndex: index, name }))
  return { ...document, scheduleData: { ...document.scheduleData, tasks } }
}

const PALETTE_WIDTH = 207

type Review = Extract<NonNullable<ScreenView['openModal']>, { readonly surface: 'Difference Review Dialog' }>

/** @purity pure */
function inWindow(view: ScreenView, width: number, height: number, panelWidth = 0, paletteLeft: number | null = width - panelWidth - PALETTE_WIDTH): ScreenView {
  const regions = regionsFromScreen(
    { width, height, appHeaderHeight: 0, scrollbarThickness: 0, propertiesPanelWidthPx: panelWidth }, here().documentSettings!, 1,
  )
  const readings = {
    commandPaletteAt: { x: paletteLeft ?? 0, y: 0 },
    isCommandPaletteAtDefaultCorner: paletteLeft === width - panelWidth - PALETTE_WIDTH,
  } as ScreenViewReadings
  const review = view.openModal as Review
  return { ...view, openModal: { ...review, bounds: differenceReviewBoundsOf(regions, readings, paletteLeft !== null) } }
}

/** @purity non-pure */
function setBox(element: FakeElement, x: number, width: number, height: number) {
  Object.assign(element, { getBoundingClientRect: () => ({ x, y: 0, left: x, top: 0, width, height, right: x + width, bottom: height }) })
}

describe('Difference Review constrained by the viewport', () => {
  // Spec: IMPS-2383
  it.each([
    [256, 8, 240, 8], [250, 2, 240, 8], [244, 0, 240, 4], [230, 0, 230, 0],
  ])('SCN-765 at %ipx leaves the right margin until the left margin is gone', async (width, left, across, right) => {
    const built = await shellStage({ dom: true })
    built.dom!.world.widthsByRole.set(REVIEW, across)
    const view = reviewWithCandidates(built, 'ja')
    surfaceOf(built.dom!).showScreenView(inWindow(view, width, 720, 0, null))
    const { style } = oneByRole(built.domRoot(), REVIEW)
    expect(style.minWidth).toBe(across + 'px')
    expect(style.maxWidth).toBe(across + 'px')
    expect(style.left).toBe(left + 'px')
    expect(width - Number.parseFloat(style.left!) - across).toBe(right)
  })

  // Spec: IMPS-2383, S-535
  it('SCN-758 SCN-762 SCN-766 centers, shifts, narrows and holds the box on palette changes', async () => {
    const built = await shellStage({ dom: true })
    const view = reviewWithCandidates(built, 'en')
    const surface = surfaceOf(built.dom!)
    const gap = settingNumber('S-671')
    const floor = settingNumber('S-670')
    const naturalWidth = 650
    const panelWidth = 360
    built.dom!.world.widthsByRole.set(REVIEW, naturalWidth)
    surface.showScreenView(inWindow(view, 1920, 720))
    const review = oneByRole(built.domRoot(), REVIEW)
    expect(review.style.left).toBe((1920 - naturalWidth) / 2 + 'px')
    for (const [width, panel] of [[1280, 0], [1280, panelWidth], [1024, panelWidth], [800, panelWidth]] as const) {
      const paletteLeft = width - panel - PALETTE_WIDTH
      const limit = Math.max(floor, paletteLeft - gap * 2)
      const across = Math.min(naturalWidth, limit)
      setBox(review, 0, across, 700)
      surface.showScreenView(inWindow(view, width, 720, panel))
      expect(review.style.maxWidth).toBe(limit + 'px')
      expect(review.style.left).toBe(Math.max(gap, Math.min((width - across) / 2, paletteLeft - gap - across)) + 'px')
      expect(review.style.maxHeight).toBe(720 - gap * 2 + 'px')
    }
    const writes = review.styleWrites.length
    for (const paletteLeft of [50, null, 800 - panelWidth - PALETTE_WIDTH]) surface.showScreenView(inWindow(view, 800, 720, panelWidth, paletteLeft))
    expect(oneByRole(built.domRoot(), REVIEW)).toBe(review)
    expect(review.styleWrites).toHaveLength(writes)
    setBox(review, gap, floor, 700)
    surface.showScreenView(inWindow(reviewWithCandidates(built, 'ja'), 800, 720, panelWidth))
    const translatedReview = oneByRole(built.domRoot(), REVIEW)
    expect(translatedReview).not.toBe(review)
    expect(translatedReview.style.width).toBe(floor + 'px')
    expect(translatedReview.style.height).toBe('700px')
    expect(translatedReview.style.left).toBe(gap + 'px')
  })

  // Spec: IMPS-2383
  it('SCN-766 ignores a palette away from the corner when opening and holds the box on return', async () => {
    const built = await shellStage({ dom: true })
    const view = reviewWithCandidates(built, 'en')
    const surface = surfaceOf(built.dom!)
    built.dom!.world.widthsByRole.set(REVIEW, 650)
    surface.showScreenView(inWindow(view, 1280, 720, 0, 300))
    const review = oneByRole(built.domRoot(), REVIEW)
    expect(review.style.left).toBe('315px')
    const writes = review.styleWrites.length
    surface.showScreenView(inWindow(view, 1280, 720))
    expect(review.styleWrites).toHaveLength(writes)
  })

  // Spec: IMPS-2382, IMPS-1269
  it('SCN-760 SCN-761 only one scroll container at three rows, one pixel below and back', async () => {
    const built = await shellStage({ dom: true })
    const view = reviewWithCandidates(built, 'ja')
    const draw = (height: number) =>
      surfaceOf(built.dom!).showScreenView(inWindow(view, 1280, height))
    draw(720)
    const review = oneByRole(built.domRoot(), REVIEW)
    const list = review.querySelector('[data-review-list]')!
    const headings = list.querySelector('[data-review-column-headings]')!
    const rowHeightPx = 26
    const headingHeightPx = rowHeightPx * 2
    const thresholdPx = headingHeightPx + rowHeightPx * settingNumber('S-672')
    let listHeightPx = thresholdPx
    const used = (element: FakeElement) => ({ lineHeight: rowHeightPx + 'px', height: (element === headings ? headingHeightPx : listHeightPx) + 'px' })
    for (const element of [list, headings]) Object.assign(element, { ownerDocument: { defaultView: { getComputedStyle: used } } })
    Object.assign(list, {
      clientHeight: thresholdPx, scrollHeight: rowHeightPx * CANDIDATE_COUNT,
    })
    for (const shortage of [0, 1, 0]) {
      listHeightPx = thresholdPx - shortage
      draw(300 - shortage)
      expect(review.style.overflow).toBe(shortage ? 'auto' : 'hidden')
      expect(list.style.overflow).toBe(shortage ? 'visible' : 'auto')
      expect(headings.style.position).toBe(shortage ? 'static' : 'sticky')
      expect(list.getAttribute('tabindex')).toBe(shortage ? null : '0')
    }
    Object.assign(list, { clientHeight: thresholdPx, scrollHeight: thresholdPx })
    draw(720)
    expect(list.getAttribute('tabindex')).toBeNull()
  })
})

describe('Difference Review', () => {
  // Spec: IMPS-2381, IMPS-901, MG-3, MG-10
  it.each(['ja', 'en'] as const)('SCN-753 SCN-755 SCN-756 SCN-757 %s shows the choices above all candidate pairs', async (language) => {
    const built = await shellStage({ dom: true })
    surfaceOf(built.dom!).showScreenView(reviewWithCandidates(built, language))
    const review = oneByRole(built.domRoot(), REVIEW)
    const [introduction, list] = review.children
    expect(introduction!.children).toHaveLength(3)
    const [title, note, choices] = introduction!.children
    expect(title!.querySelector('h2')!.textContent).toBe(language === 'ja' ? '\u5dee\u5206\u78ba\u8a8d' : 'Difference Review')
    expect(note!.textContent).toBe(reviewWord('separateNote', language))
    expect(note!.textContent).toContain(choices!.children[0]!.textContent)
    expect(choices!.children).toEqual(review.querySelectorAll('button'))
    expectChoices(review, MERGE, language)
    const [headings, first, origin, second] = list!.children
    expect(headings!.children.map((cell) => cell.textContent)).toEqual(language === 'ja'
      ? ['', '\u73fe\u5728\u306e\u6587\u66f8', '\u958b\u3044\u305f\u30d5\u30a1\u30a4\u30eb']
      : ['', 'Current Document', 'Opened File'])
    expect(first!.children.map((cell) => cell.textContent)).toEqual(['1 / 2', CURRENT, OTHER])
    expect(origin!.textContent).toBe(reviewWord('originMatchNote', language).replace('{name}', 'Earlier'))
    expect(second!.getAttribute('data-uid')).toBe('2')
    expect(list!.querySelectorAll('[data-uid]').map((line) => Number(line.getAttribute('data-uid'))))
      .toEqual(Array.from({ length: CANDIDATE_COUNT }, (_, index) => index + 1))
  })

  // Spec: IMPS-2381, EZ-2, MM-1, MM-2, MM-4
  it.each([
    ['SCN-759', 'IC-96', [CURRENT, RESEARCH, OTHER]],
    ['SCN-759', 'IC-95', [OTHER, RESEARCH]],
    ['SCN-764', 'IC-97', [CURRENT]],
  ] as const)('SCN-754 %s the label and glyph agree and the label chooses %s', async (_scene, icon, expected) => {
    const names = icon === 'IC-97' ? [CURRENT] : [CURRENT, RESEARCH]
    const built = await shellStage({ dom: true, document: plan(names, false) })
    const before = structuredClone(built.loop.document())
    await built.open(built.file('other.json', jsonBytes(plan([OTHER], true))))
    await built.press(OPEN_CHOOSER(), 'IC-72')
    const review = oneByRole(built.domRoot(), REVIEW)
    const button = review.querySelectorAll('button').find((entry) => entry.getAttribute('data-icon') === icon)!
    const onName = hit(built, button.querySelector('span')!)
    expect(onName).toMatchObject({ part: REVIEW, entry: icon })
    expect(onName?.isBesideEntry).toBeUndefined()
    const onGlyph = hit(built, button.querySelector('svg')!)
    expect(onGlyph).toEqual(onName)
    for (const target of [onName, onGlyph]) {
      const view = viewOf(sessionOpenOn('U-61', 'ja'), {
        iconUnderPointer: target!.entry, pointer: { x: 1, y: 1 }, hintTargetDwellMs: settingNumber('S-124') + 1,
      })
      expect(view.tooltips.map((tip) => tip.text)).toEqual([icons.find((row) => row.specTableRowId === icon)!.hint.ja])
    }
    await built.press(onName!.part, onName!.entry)
    expect(built.last().openModal?.surface).not.toBe(REVIEW)
    expect(built.loop.document().scheduleData.tasks!.map((task) => task.name).sort()).toEqual([...expected].sort())
    if (icon === 'IC-97') expect(built.loop.document()).toEqual(before)
  })

  // Spec: IMPS-2014, IMPS-2020, IMPS-2381
  it('SCN-763 keeps both instructions and the two answers above all unknown columns', async () => {
    const built = await shellStage({ dom: true })
    const broken = JSON.parse(new TextDecoder().decode(jsonBytes(here())))
    const names = Array.from({ length: COLUMN_COUNT }, (_, index) => 'extra' + String(index + 1).padStart(3, '0'))
    for (const name of names) broken.scheduleData[name] = true
    await built.open(built.file('broken.json', UTF8.encode(JSON.stringify(broken))))
    const review = oneByRole(built.domRoot(), REVIEW)
    const [introduction, list] = review.children
    expect(introduction!.children.slice(0, -1).map((line) => line.textContent)).toEqual([
      '\u5dee\u5206\u78ba\u8a8d', reviewWord('brokenSpotsText', 'ja'), reviewWord('brokenSpotsNextStep', 'ja'),
    ])
    expectChoices(review, BROKEN, 'ja')
    expect(review.querySelector('[data-separate-note]')).toBeNull()
    expect(list!.firstElementChild!.textContent).toBe(reviewWord('leftOutColumnsHeading', 'ja'))
    expect(list!.querySelectorAll('[data-unread-column]').map((line) => line.textContent)).toEqual(names)
  })
})
