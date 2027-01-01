// File: cr-870-the-settled-spec-values-meet-the-code.test: CR-870 (BGQA21): the code meets the settled values of SCN-38, SCN-59, SCN-76, SCN-95, SCN-96 and SCN-97.

import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { documentFromMspdi, decodedDocument } from '../../src/adapter/document-codec/document-codec'
import {
  OPENED_DELAY_DIAGNOSIS_REPORT,
  delayDiagnosisReportFromWindow,
  delayDiagnosisReportMarkdownOf,
} from '../../src/adapter/screen-renderer/delay-diagnosis-report'
import type { DelayDiagnosisReport, ScheduleData } from '../../src/entity/document-model/schedule/schedule'
import { belowReadoutPlace, showPointTip, tooltipElement, tooltipMarksOf } from '../../src/framework/dom-screen-surface/tooltips-drawing'
import { NOT_STORED_HELP_SIZES } from '../../src/framework/dom-screen-surface/dom-screen-surface'
import { pressedPointerShapeOf } from '../../src/framework/single-html-shell/pointer-shape'
import { answersAtPointerOf, familyPointedIn, underPointerHoldOf } from '../../src/framework/single-html-shell/under-pointer-hold'
import type { FrameLoopParts, FrameValues } from '../../src/framework/single-html-shell/frame-loop'
import {
  NOTIFICATION_DISPLAY_OF_REASON,
  NOTIFICATION_MANNER_OF_REASON,
} from '../../src/use-case/advance-screen-session/notification-values'
import {
  NO_ROW_CHECKED,
  emptyScreenSession,
  type ScreenSession,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import { here, shellStage, surfaceOfEntrance } from '../contract/cr-610-file-flow-stage'
import { unbroken } from '../contract/spec-table'
import { readRepoFile } from '../spec-files'
import { G, barOf, centerOf, sceneOf } from './cr-631-scene'
import {
  day,
  documentOf,
  elementsOf,
  leftHalf,
  link,
  planBoxOf,
  restoreAnimationFrames,
  rightHalf,
  stage,
  type TaskSeed,
} from './t-394-stage'

afterEach(restoreAnimationFrames)

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))
const TESTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '08-10-test.md'), 'utf8'))

const EZ_6_BELOW =
  '`Dual Cursor` のモードにいる間、`GRS` は、本行の説明を、`DC-3` の 3 行のすぐ下に、3 行と重ならないように出すこと'
const EZ_6_KEEPS_READOUT = '`Dual Cursor` のモードにいる間、本行の説明を出したとき、`GRS` は、`DC-3` の 3 行を消さないこと'
const PTD_2_NO_PRESS_HIT = '`GRS` は、押下の当たり判定を行わないこと'
const PTD_2_HINT_HIT = '`GRS` は、ポインターを止めたときの説明（`FR-092` の 表 T-040 の `EZ-6`）のための当たりを、押下の当たりの外に置き、本モード中も行うこと'
const IN_2_ARROW = '`Dual Cursor` モードの間、`GRS` は、スケジュールの上のポインターの形を、どこでも既定の矢印（閲覧環境の `default`）とすること'
const RW_4_NOT_DIAGNOSED =
  '`GRS` は、まとめに、基準日と件数に代えて、辞書の `delayReportSummary` の `notDiagnosed` の語（「基準日が無いので診断しなかった」）だけを出すこと'
const IMPS_2022_REFUSE =
  'もし読んだ MSPDI XML が XML として閉じていないか、根の要素が `Project` でない場合、`GRS` は、`MSPDI` のスキーマに準拠していないことを、`FR-076` の 表 T-233 の `RS-96` で告げること'
const IMPS_2022_NO_COUNT = '`GRS` は、`RS-96` に件数を添えないこと'
const IMPS_378_TARGETS =
  '② ⓪・① に当たらない線どうしで、向かう先の `Task` が違うときは、向かう先の `Task` が文書の並び（`tasks` の順）で後にある線が手前である'
const EZ_6_TURNS =
  '`Dual Cursor` のモードにいる間、本行の説明を 3 行の下に置くと窓に収まらないとき、`GRS` は、表 T-028 の `IN-7` の後段と同じに返すこと'
const PTD_2_NO_FAMILY =
  '`GRS` は、本モード中の説明のための当たりを、家族の矢印（`FR-135` の 表 T-428 の `IMPS-1406`）の持ち主にしないこと'
const RW_6_NO_DATE_LINE =
  'もし実行の結果（表 T-317 の `DX-1`）が「基準日が無いので診断しなかった」の場合、`GRS` は、中身に基準日の行を書かないこと'
const WM_1_IMAGES =
  '画面に透かしを出している間、`GRS` は、エクスポートする SVG・PNG と、クリップボードへ渡す画像（表 T-024 の `IO-6`）に、画面と同じ透かしを描くこと'

// Spec: EZ-6, PTD-2, IN-2, RW-4, IMPS-2022, IMPS-378, WM-1
describe('CR-870 -- the clauses these tests are driven by still stand', () => {
  it.each([EZ_6_BELOW, EZ_6_KEEPS_READOUT, PTD_2_NO_PRESS_HIT, PTD_2_HINT_HIT, IN_2_ARROW, RW_4_NOT_DIAGNOSED, IMPS_2022_REFUSE, IMPS_2022_NO_COUNT, IMPS_378_TARGETS, WM_1_IMAGES, EZ_6_TURNS, PTD_2_NO_FAMILY, RW_6_NO_DATE_LINE])(
    '%s',
    (clause) => {
      expect(REQUIREMENTS).toContain(clause)
    },
  )

  it.each(['SCN-38', 'SCN-59', 'SCN-76', 'SCN-95', 'SCN-96', 'SCN-97'])('%s stands in the test chapter', (scenario) => {
    expect(TESTS).toContain(`Scenario: ${scenario} `)
  })
})

// Section: SCN-96

const SCENE = sceneOf(null)
const FRAME = {
  regions: SCENE.context.regions,
  layout: SCENE.context.layout,
  geometry: SCENE.geometry,
  settingsMeasuredWith: SCENE.settings,
  isPictureAtStoredZoom: true,
  unstoredZoom: null,
} as unknown as FrameValues
const BAR = centerOf(barOf(SCENE, G))

const measuring = (child: 'placingCursorA' | 'placingCursorB'): ScreenSession =>
  ({
    ...emptyScreenSession,
    screen: { ...emptyScreenSession.screen, currentDualCursorModeState: { kind: 'on', child: { kind: child } } },
  }) as unknown as ScreenSession

const answersIn = (session: ScreenSession) => {
  const parts = { readSession: () => session, underPointer: underPointerHoldOf() } as unknown as Pick<FrameLoopParts, 'readSession' | 'underPointer'>
  return answersAtPointerOf(parts, FRAME, BAR.x, BAR.y, null)
}

const shapeIn = (session: ScreenSession, hit: ReturnType<typeof answersIn>['hit']) =>
  pressedPointerShapeOf({ readPressed: () => null, readSession: () => session } as never).pointerShapeAt(FRAME, BAR.x, BAR.y, null, hit)

type Box = { left: number; top: number; width: number; height: number }

interface FakeNode {
  style: string
  size: { width: number; height: number }
  children: FakeNode[]
  [key: string]: unknown
}

const px = (style: string, name: string): number => Number(new RegExp(`(?:^|;)\\s*${name}:\\s*(-?[\\d.]+)px`).exec(style)?.[1] ?? 0)

// Why: a box measures where its style puts it, so the second placing reads the first one's result.
const fakeNode = (size: { width: number; height: number }): FakeNode => {
  const node: FakeNode = { style: '', size, children: [] }
  node['setAttribute'] = (name: string, value: string) => {
    if (name === 'style') node.style = value
  }
  node['getAttribute'] = (name: string) => (name === 'style' ? node.style : null)
  node['append'] = (...kids: FakeNode[]) => node.children.push(...kids)
  node['replaceChildren'] = (...kids: FakeNode[]) => {
    node.children = kids
  }
  node['getBoundingClientRect'] = () => {
    const left = px(node.style, 'left')
    const top = px(node.style, 'top')
    return { x: left, y: top, left, top, right: left + node.size.width, bottom: top + node.size.height, ...node.size }
  }
  Object.defineProperty(node, 'firstElementChild', { get: () => node.children[0] ?? null })
  Object.defineProperty(node, 'textContent', { set: () => undefined, get: () => '' })
  return node
}

const READOUT_SIZE = { width: 200, height: 60 }
const TIP_SIZE = { width: 240, height: 90 }

// Why: the EZ-6 tip is first set at the point by the tooltip layer (IN-7), then the readout is shown and sets it below.
const placedPair = (at: { x: number; y: number }, room: { width: number; height: number }): { readout: Box; tip: Box } => {
  const readoutLayer = fakeNode(room)
  const tipsLayer = fakeNode(room)
  const tipHost = { createElement: () => fakeNode(TIP_SIZE) } as unknown as Document
  const shown = { anchor: { kind: 'task' as const, taskUid: G }, text: 'Basic design', assignment: null, at }
  const marks = tooltipMarksOf()
  const tip = tooltipElement(tipHost, shown, () => undefined, marks) as unknown as FakeNode
  tipsLayer.children = [tip]
  const host = { createElement: () => fakeNode(READOUT_SIZE) } as unknown as Document
  showPointTip(host, readoutLayer as unknown as HTMLElement, { lines: ['a', 'b', 'c'], at }, marks, tipsLayer as unknown as HTMLElement)
  const readout = readoutLayer.children[0]
  if (readout === undefined) throw new Error('premise: the readout is in its layer')
  const box = (node: FakeNode): Box => ({ left: px(node.style, 'left'), top: px(node.style, 'top'), ...node.size })
  return { readout: box(readout), tip: box(tip) }
}

const overlaps = (a: Box, b: Box): boolean =>
  a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height

const MARGIN = NOT_STORED_HELP_SIZES['S-339']

// Spec: EZ-6, DC-3, PTD-2, IN-2, IN-7
describe('SCN-96 -- while measuring with the Dual Cursor, a pointer rested on a task shows its tooltip below the readout', () => {
  it.each(['placingCursorA', 'placingCursorB'] as const)(
    'SCN-96 UC-007 (%s): the hint is hit, the press is not, and the pointer keeps the default arrow @UC-007.OK',
    (child) => {
      const outside = answersIn(emptyScreenSession)
      expect(outside.hit, 'premise: out of the mode the bar is a grab').not.toBeNull()
      expect(shapeIn(emptyScreenSession, outside.hit), 'premise: out of the mode the bar shows a grab shape').not.toBeNull()
      const inMode = answersIn(measuring(child))
      expect(inMode.hint, 'PTD-2: the hint is hit in the mode').toEqual({ kind: 'task', taskUid: G })
      expect(inMode.hit, 'PTD-2: no press hit, so the task is neither picked nor grabbed').toBeNull()
      expect(shapeIn(measuring(child), inMode.hit), 'IN-2: no grab shape -- the default arrow').toBeNull()
      expect(shapeIn(measuring(child), outside.hit), 'IN-2: not even over a grab area').toBeNull()
    },
  )

  it(`SCN-96 UC-007: ${EZ_6_BELOW} @UC-007.OK`, () => {
    const { readout, tip } = placedPair({ x: 100, y: 120 }, { width: 1000, height: 700 })
    expect(readout.top, 'premise: the readout stands S-460 below the point (IN-7)').toBe(120 + NOT_STORED_HELP_SIZES['S-460'])
    expect(tip.top, 'right below the three lines').toBe(readout.top + readout.height)
    expect(tip.left, 'lined up with the three lines').toBe(readout.left)
    expect(overlaps(tip, readout)).toBe(false)
  })

  it(`${EZ_6_KEEPS_READOUT}`, () => {
    const readoutLayer = fakeNode({ width: 1000, height: 700 })
    const tipsLayer = fakeNode({ width: 1000, height: 700 })
    const tip = fakeNode(TIP_SIZE)
    tipsLayer.children = [tip]
    const host = { createElement: () => fakeNode(READOUT_SIZE) } as unknown as Document
    showPointTip(host, readoutLayer as unknown as HTMLElement, { lines: ['a', 'b', 'c'], at: { x: 100, y: 120 } }, tooltipMarksOf(), tipsLayer as unknown as HTMLElement)
    expect(readoutLayer.children, 'the readout stays in its layer beside the tip').toHaveLength(1)
  })

  it(`${EZ_6_TURNS}: near the right edge the tip turns to the readout right edge, inside S-339`, () => {
    const { readout, tip } = placedPair({ x: 960, y: 120 }, { width: 1000, height: 700 })
    expect(tip.left + tip.width, 'right edges lined up').toBe(readout.left + readout.width)
    expect(tip.left).toBeGreaterThanOrEqual(MARGIN)
    expect(overlaps(tip, readout)).toBe(false)
  })

  it(`${EZ_6_TURNS}: near the bottom edge the tip turns above the readout, never over it`, () => {
    const { readout, tip } = placedPair({ x: 100, y: 560 }, { width: 1000, height: 700 })
    expect(tip.top + tip.height, 'right above the three lines').toBe(readout.top)
    expect(overlaps(tip, readout)).toBe(false)
  })

  it(`${EZ_6_TURNS}: when neither below nor above fits, the tip stays below`, () => {
    const readout = { left: 100, top: 30, right: 300, bottom: 90 }
    expect(belowReadoutPlace(readout, TIP_SIZE, { width: 1000, height: 150 })).toEqual({ left: 100, top: 90 })
  })

  it(`${PTD_2_NO_FAMILY}: the hint of the mode points at no parent family; out of the mode it does`, () => {
    const holder = { kind: 'task' as const, taskUid: G }
    expect(familyPointedIn(emptyScreenSession, holder), 'premise: out of the mode the pointed task owns its family').toEqual(holder)
    expect(familyPointedIn(measuring('placingCursorA'), holder)).toBeNull()
    expect(familyPointedIn(measuring('placingCursorB'), holder)).toBeNull()
  })

  it('belowReadoutPlace: when the tip is wider than the room, its left edge stands S-339 in', () => {
    const readout = { left: 10, top: 30, right: 210, bottom: 90 }
    expect(belowReadoutPlace(readout, { width: 300, height: 50 }, { width: 250, height: 700 }).left).toBe(MARGIN)
  })
})

// Section: SCN-59

const NOT_DIAGNOSED: DelayDiagnosisReport = {
  isDiagnosed: false,
  statusDate: null,
  findings: [],
  bottlenecks: [],
  endTaskDelays: [],
  diagnosisBlockers: [],
  unreliableTaskCount: 0,
  diagnosisMarks: [],
  finishedDelayContributions: [],
  derivedParentTasks: [],
  delays: [],
}
const DIAGNOSED: DelayDiagnosisReport = { ...NOT_DIAGNOSED, isDiagnosed: true, statusDate: '2027-01-08T17:00:00' }
const NO_TASKS = { tasks: [] } as unknown as ScheduleData

type Word = { readonly ja: string; readonly en: string }
const DICTIONARY = JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as Record<
  string,
  readonly { readonly part?: string; readonly specTableRowId?: string; readonly text: Word; readonly nextStep?: Word }[]
>
const summaryWord = (part: string): Word => {
  const found = DICTIONARY['delayReportSummary']?.find((one) => one.part === part)
  if (found === undefined) throw new Error(`the dictionary has no delayReportSummary/${part}`)
  return found.text
}

const windowSummaryOf = (report: DelayDiagnosisReport, language: 'ja' | 'en'): readonly string[] => {
  const session = { screen: { screenLanguage: language } } as unknown as ScreenSession
  const view = delayDiagnosisReportFromWindow(session, 'Control', OPENED_DELAY_DIAGNOSIS_REPORT, NO_ROW_CHECKED, report, NO_TASKS, {
    canvas: { x: 0, y: 40, width: 1000, height: 600 },
    textSizeStep: 0,
  })
  if (view === null) throw new Error('the report window is not drawn')
  return view.summary.map((one) => one.text)
}

const markdownOf = (report: DelayDiagnosisReport, language: 'ja' | 'en'): string =>
  delayDiagnosisReportMarkdownOf(OPENED_DELAY_DIAGNOSIS_REPORT, NO_ROW_CHECKED, report, NO_TASKS, language, {
    documentName: 'Plan',
    madeAt: '2027/01/08 09:00',
  })

// Spec: RW-4, RW-6, IMPS-548, DX-1
describe('SCN-59 -- with no status date, the summary says the run did not diagnose, and nothing else', () => {
  it('the dictionary holds the words BGQA21 round 2 settled', () => {
    expect(summaryWord('notDiagnosed')).toEqual({ ja: '基準日が無いので診断しなかった', en: 'Not diagnosed: there is no status date.' })
  })

  it.each(['ja', 'en'] as const)('SCN-59 UC-015 (%s): the window summary is the notDiagnosed word alone @UC-015.RJ1', (language) => {
    expect(windowSummaryOf(NOT_DIAGNOSED, language)).toEqual([summaryWord('notDiagnosed')[language]])
  })

  it.each(['ja', 'en'] as const)('%s: a diagnosed run still leads with the status date and counts (premise)', (language) => {
    const shown = windowSummaryOf(DIAGNOSED, language)
    expect(shown[0]).toBe(summaryWord('statusDate')[language].replace('{date}', '2027/01/08'))
    expect(shown.length).toBeGreaterThan(2)
  })

  it.each(['ja', 'en'] as const)(
    'SCN-59 UC-015 (%s): Given no status date, When the report is copied as Markdown, Then no status date line is written @UC-015.RJ1',
    (language) => {
      const statusDateWord = summaryWord('statusDate')[language].replace('{date}', '').trim()
      const isDateLine = (line: string): boolean => line.startsWith(`- ${statusDateWord}`)
      const lines = markdownOf(NOT_DIAGNOSED, language).split('\n')
      expect(lines.filter(isDateLine), 'RW-6: the status date line is left out').toEqual([])
      expect(lines, 'the summary line is the notDiagnosed word alone').toContain(summaryWord('notDiagnosed')[language])
      const diagnosed = markdownOf(DIAGNOSED, language).split('\n')
      expect(diagnosed.filter(isDateLine), 'premise: a diagnosed copy writes it').toEqual([`- ${summaryWord('statusDate')[language].replace('{date}', '2027/01/08')}`])
    },
  )

  it.each(['ja', 'en'] as const)('%s: the Markdown copy (RW-6) writes the same one-word summary, with no count', (language) => {
    const text = markdownOf(NOT_DIAGNOSED, language)
    expect(text).toContain(summaryWord('notDiagnosed')[language])
    const unreliable = summaryWord('unreliable')[language].replace('{count}', '0')
    expect(text, 'no count is written beside it').not.toContain(unreliable)
    expect(markdownOf(DIAGNOSED, language), 'premise: a diagnosed copy writes the count').toContain(unreliable)
  })
})

// Section: SCN-38, SCN-76

const MSPDI_NAMESPACE = 'http://schemas.microsoft.com/project/2007'
const CUT_SHORT = `<?xml version="1.0" encoding="UTF-8"?><Project xmlns="${MSPDI_NAMESPACE}"><Name>master</Name><Tasks><Task><UID>1</UID><Na`
const NOT_PROJECT = '<?xml version="1.0" encoding="UTF-8"?><Schedule><Name>master</Name></Schedule>'
const KNOWN = { greatestKnownVersion: '1.0.0', containerOrder: [] as readonly string[] }

// Spec: IMPS-2022, RS-96, T-233
describe('SCN-38 / SCN-76 -- an MSPDI that does not conform to the schema is refused with RS-96', () => {
  it('SCN-38 UC-010: a file cut short is not taken in, and is told by RS-96 @UC-010.RJ1', () => {
    const read = documentFromMspdi(CUT_SHORT, here())
    expect(read.ok).toBe(false)
    expect(!read.ok && read.reason).toBe('notConformingToSchema')
    // Why: a file cut short is not read as XML at all, which the reopen road tells as openedFileUnreadable (OP-22 (8), CR-947).
    expect(decodedDocument('mspdi', CUT_SHORT, here(), KNOWN)).toEqual({ refusal: 'RS-96', isNotParsed: true })
  })

  it('SCN-76 UC-010: a closed XML whose root is not Project is told by RS-96, not RS-15 @UC-010.RJ1', () => {
    const read = documentFromMspdi(NOT_PROJECT, here())
    expect(!read.ok && read.reason).toBe('notConformingToSchema')
    expect(decodedDocument('mspdi', NOT_PROJECT, here(), KNOWN)).toEqual({ refusal: 'RS-96' })
  })

  it('RS-96 is told at once (NT-1, show) and its words name both schemas by their official names', () => {
    expect(NOTIFICATION_MANNER_OF_REASON['RS-96']).toBe('NT-1')
    expect(NOTIFICATION_DISPLAY_OF_REASON['RS-96']).toBe('show')
    const words = DICTIONARY['reasons']?.find((one) => one.specTableRowId === 'RS-96')
    if (words === undefined) throw new Error('the dictionary has no reasons/RS-96')
    for (const language of ['ja', 'en'] as const) {
      const said = `${words.text[language]} ${words.nextStep?.[language] ?? ''}`
      expect(said).toContain('MSPDI')
      expect(said).toContain('Microsoft Office Project 2007 XML Data Interchange Schema')
      expect(said).toContain('mspdi_pj12.xsd')
      expect(said, 'in a sentence the pj15 name starts with a lower-case "the" (M1)').toContain(
        'the Microsoft Project 2013 XML Data Interchange Schema',
      )
      expect(said).not.toContain('The Microsoft Project 2013')
      expect(said).toContain('mspdi_pj15.xsd')
    }
  })
})

// Section: SCN-97

const LINE_PROPERTIES = ['predecessorUid', 'type', 'linkLag', 'lagFormat', 'grs']
const FS = 1

// Why: two lines to different tasks that pass through the same place; the seeds' order is the document order.
const designAndTest = (testFirst: boolean): readonly TaskSeed[] => {
  const seeds: TaskSeed[] = [
    { uid: 1, part: { name: 'Basic design', start: day(6), finish: day(8) } },
    { uid: 2, part: { name: 'Requirements', start: day(3), finish: day(5) } },
    { uid: 3, part: { name: 'Design', start: day(12), finish: day(14), predecessorLinks: [link(1, FS)] } },
    { uid: 4, part: { name: 'Test', start: day(18), finish: day(20), predecessorLinks: [link(2, FS)] } },
  ]
  return testFirst ? [seeds[0]!, seeds[1]!, seeds[3]!, seeds[2]!] : seeds
}

const paintIndexOf = (svg: string, from: number, to: number): number => {
  const main = elementsOf(svg).find((one) => one.tag === 'polyline' && one.attrs['data-figure'] === `dep-${from}-${to}` && one.attrs['mask'] === undefined)
  if (main === undefined) throw new Error(`line ${from} -> ${to} is not drawn`)
  return main.at
}

// Spec: IMPS-378, FR-009, RT-3
describe('SCN-97 -- overlapping lines to different tasks: the line to the later task in the document stands in front', () => {
  it('SCN-97 UC-004: the line to "Test" is in front while "Test" comes after "Design" in tasks @UC-004.OK', () => {
    const svg = stage(documentOf(designAndTest(false))).svg()
    expect(paintIndexOf(svg, 2, 4)).toBeGreaterThan(paintIndexOf(svg, 1, 3))
  })

  it('SCN-97 UC-004: moving "Test" before "Design" in tasks puts the line to "Design" in front @UC-004.OK', () => {
    const svg = stage(documentOf(designAndTest(true))).svg()
    expect(paintIndexOf(svg, 1, 3)).toBeGreaterThan(paintIndexOf(svg, 2, 4))
  })

  it('SCN-97 UC-004: drawing lines writes no time or serial number of making into the document @UC-004.OK', () => {
    const built = stage(documentOf(designAndTest(false).map((one) => ({ uid: one.uid, part: { ...one.part, predecessorLinks: undefined } }))))
    built.arm()
    built.drag(rightHalf(planBoxOf(built.geometry(), 2)), leftHalf(planBoxOf(built.geometry(), 4)))
    built.drag(rightHalf(planBoxOf(built.geometry(), 1)), leftHalf(planBoxOf(built.geometry(), 3)))
    const lines = (built.loop.document().scheduleData.tasks ?? []).flatMap((one) => one.predecessorLinks ?? [])
    expect(lines, 'premise: both lines were made').toHaveLength(2)
    for (const line of lines) {
      for (const key of Object.keys(line)) expect(LINE_PROPERTIES, `PredecessorLink.${key}`).toContain(key)
      for (const key of Object.keys(line.grs ?? {})) expect(['passthrough'], `PredecessorLink.grs.${key}`).toContain(key)
    }
  })
})

// Section: SCN-95

const WATERMARK_LINE = /<text[^>]*>(user \d{4}-\d{2}-\d{2}T[^<]*)<\/text>/

// Spec: WM-1, WM-2, IO-3, IO-4, IO-6, FR-080
describe('SCN-95 -- while the screen shows the watermark, the SVG, the PNG and the clipboard picture carry it', () => {
  it('SCN-95 UC-009: the exported SVG, the PNG and the clipboard picture are drawn with the screen watermark @UC-009.OK', async () => {
    const rasterized: string[] = []
    const rasterizer = { rasterizePng: async (svg: string) => (rasterized.push(svg), { ok: true, bytes: new Uint8Array([137, 80, 78, 71]) }) }
    const copied: unknown[] = []
    const clipboard = { writeClipboardContent: async (content: unknown) => (copied.push(content), { ok: true }) }
    const built = await shellStage({ rasterizer: rasterizer as never, clipboard: clipboard as never })
    const svgFile = built.file('out.svg', new Uint8Array(0))
    await built.exportAs('IO-3', svgFile)
    const mark = WATERMARK_LINE.exec(new TextDecoder().decode(svgFile.bytes()))?.[1]
    expect(mark, 'the SVG carries the watermark (who opened, when)').toBeTruthy()
    await built.exportAs('IO-4', built.file('out.png', new Uint8Array(0)))
    expect(rasterized, 'premise: the PNG was painted from one picture').toHaveLength(1)
    expect(rasterized[0], 'the PNG is painted from a picture with the same watermark').toContain(mark)
    await built.press(surfaceOfEntrance('IC-3'), 'IC-3')
    expect(copied, 'premise: the clipboard took one picture').toHaveLength(1)
    expect(rasterized[1], 'the clipboard picture is painted with the same watermark').toContain(mark)
  })

  it('SCN-95 UC-009: no surface and no word tells that the name may travel @UC-009.OK', async () => {
    const built = await shellStage()
    await built.exportAs('IO-3', built.file('out.svg', new Uint8Array(0)))
    expect(built.last().openModal, 'no surface is left open').toBeNull()
    expect(built.last().confirmation, 'nothing is asked').toBeNull()
    expect(built.last().notifications.flatMap((one) => one.raisedNotifications), 'nothing is told').toEqual([])
  })
})
