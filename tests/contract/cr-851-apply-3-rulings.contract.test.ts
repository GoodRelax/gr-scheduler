// File: cr-851-apply-3-rulings.contract.test: CR-851 apply 3 spec-only cases: JDG-4120 (IMPS-836), JDG-4121 (MR-4), JDG-4122 (T-050), JDG-4124 (IMPS-833), JDG-3276, AT-148.

import { afterEach, describe, expect, it } from 'vitest'

import { documentFromJson, documentFromMspdi, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { frameLoop, type FrameLoop } from '../../src/framework/single-html-shell/frame-loop'
import type { ScreenSurface } from '../../src/adapter/screen-renderer/screen-renderer'
import { editDocument, type DocumentCommand } from '../../src/use-case/edit-document/edit-document'
import { installAgentApi, type AgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { shell, taskGroupDocument, TEMPLATE, type ShellBench } from '../unit/cr-541-stage'
import { asDocument, mspdiTask, mspdiText, NO_MODIFIERS, restoreAnimationFrames } from '../unit/cr-646-stage'
import {
  april,
  bandOf,
  boxOfTask,
  COMMENT_ID,
  commentRow,
  documentWith,
  frameOf,
  groupOf,
  HIGHLIGHT_ID,
  highlightRow,
  leaderOf,
  LIMITS,
  SECOND_BAR_UID,
  stage,
  tipOf,
} from './cr-777-stage'
import { shownAsSvg } from '../beneath-picture-svg'

afterEach(restoreAnimationFrames)

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

const baseObject = (): Record<string, any> =>
  JSON.parse(jsonFromDocument(documentWith([commentRow()], [highlightRow()]))) as Record<string, any>

const readBack = (edit: (document: Record<string, any>) => void) => {
  const document = baseObject()
  edit(document)
  return documentFromJson(JSON.stringify(document))
}

const comment = (document: Record<string, any>): Record<string, any> => document['scheduleData']['commentBoxes'][0]
const highlight = (document: Record<string, any>): Record<string, any> => document['scheduleData']['highlightBoxes'][0]

// Spec: IMPS-836, RS-25
describe('JDG-4120 / IMPS-836: a box value outside the frozen beta range is refused on open with RS-25', () => {
  it('IMPS-836 premise: the same document with every box value inside its range opens', () => {
    const read = readBack(() => undefined)
    expect(read.ok, JSON.stringify(read.ok ? '' : read.faults)).toBe(true)
  })

  it('IMPS-836: the range ends themselves open (font 8 and 24, opacity 0 and 100, width 1 and 10, corner 0 and 24)', () => {
    for (const [font, opacity, width, corner] of [
      [8, 0, 1, 0],
      [24, 100, 10, 24],
    ] as const) {
      const read = readBack((document) => {
        comment(document)['style']['font']['sizePx'] = font
        comment(document)['style']['fill']['opacityPercent'] = opacity
        comment(document)['style']['stroke']['widthPx'] = width
        highlight(document)['style']['cornerRadiusPx'] = corner
      })
      expect(read.ok, `font ${font}, opacity ${opacity}, width ${width}, corner ${corner}`).toBe(true)
    }
  })

  const OUTSIDE: readonly { readonly what: string; readonly edit: (document: Record<string, any>) => void }[] = [
    { what: 'comment box font size 30', edit: (d) => void (comment(d)['style']['font']['sizePx'] = 30) },
    { what: 'comment box fill opacity 101', edit: (d) => void (comment(d)['style']['fill']['opacityPercent'] = 101) },
    { what: 'comment box stroke width 11', edit: (d) => void (comment(d)['style']['stroke']['widthPx'] = 11) },
    { what: 'highlight box fill opacity -1', edit: (d) => void (highlight(d)['style']['fill']['opacityPercent'] = -1) },
    { what: 'highlight box corner 25', edit: (d) => void (highlight(d)['style']['cornerRadiusPx'] = 25) },
    { what: 'highlight box stroke width 0', edit: (d) => void (highlight(d)['style']['stroke']['widthPx'] = 0) },
  ]
  for (const one of OUTSIDE) {
    it(`IMPS-836 / RS-25: a file with a ${one.what} is not opened; the reason is RS-25 (no clamp into the range)`, () => {
      const read = readBack(one.edit)
      expect(read.ok).toBe(false)
      if (!read.ok) expect(read.reason).toBe('RS-25')
    })
  }
})

// Spec: MR-4
describe('JDG-4121 / MR-4: an MSPDI Task of UID 0 outside OutlineLevel 0 is refused, naming that element', () => {
  const START = '2026-04-06T08:00:00'
  const FINISH = '2026-04-10T17:00:00'

  it('MR-4 premise: the same file with UID 1 at OutlineLevel 1 is taken in', () => {
    const read = documentFromMspdi(mspdiText({ tasks: mspdiTask(1, START, FINISH) }), asDocument())
    expect(read.ok, JSON.stringify(read.ok ? '' : read.faults)).toBe(true)
  })

  it('MR-4: a Task of UID 0 at OutlineLevel 0 is read as the project summary task and the file is taken in', () => {
    const summary = mspdiTask(0, START, FINISH).replace('<OutlineLevel>1</OutlineLevel>', '<OutlineLevel>0</OutlineLevel>').replace('<Summary>0</Summary>', '<Summary>1</Summary>')
    const read = documentFromMspdi(mspdiText({ tasks: summary + mspdiTask(1, START, FINISH) }), asDocument())
    expect(read.ok, JSON.stringify(read.ok ? '' : read.faults)).toBe(true)
    if (read.ok) expect((read.document.scheduleData.tasks ?? []).some((task) => task.uid === 0)).toBe(false)
  })

  it('MR-4: a Task of UID 0 at OutlineLevel 1 makes the file refused, and the fault names that Task element', () => {
    const read = documentFromMspdi(mspdiText({ tasks: mspdiTask(1, START, FINISH) + mspdiTask(0, START, FINISH) }), asDocument())
    expect(read.ok).toBe(false)
    if (read.ok) return
    expect(read.faults.length).toBeGreaterThan(0)
    expect(read.faults.map((fault) => `${fault.at} ${fault.what}`).join(' | ')).toMatch(/Task/)
  })
})

// Spec: T-050, CM-27
describe('JDG-4122 / T-050: the Untitled task group made after the last one is deleted takes a fresh id', () => {
  const GROUP_A = '85100000-0000-4000-8000-00000000000a'
  const GROUP_B = '85100000-0000-4000-8000-00000000000b'
  const benches: ShellBench[] = []
  afterEach(() => {
    for (const bench of benches.splice(0, benches.length)) bench.restore()
  })

  const apiOn = (): { readonly api: AgentApi; readonly bench: ShellBench } => {
    const bench = shell(taskGroupDocument([{ id: GROUP_A, parentId: null }, { id: GROUP_B, parentId: null }]))
    benches.push(bench)
    const api = installAgentApi({
      ...bench.loop.agentApiSeams(),
      writerName: 'cr-851 apply 3 tester',
      '$schema': TEMPLATE['$schema'],
      schemaVersion: TEMPLATE.grsJsonVersion,
    } as never)
    return { api, bench }
  }

  const deleteAll = (api: AgentApi, ids: readonly string[]): void => {
    const outcome = api.applyCommands({
      expectedStamp: api.readStamp(),
      commands: ids.map((taskGroupId) => ({ type: 'deleteTaskGroup', taskGroupId })) as never,
    })
    if (!outcome.isAccepted) throw new Error(`premise: the deletes were accepted, was ${JSON.stringify(outcome)}`)
  }

  it('T-050 / CM-27: deleting the last task group leaves one top-level task group named Untitled', () => {
    const { api, bench } = apiOn()
    deleteAll(api, [GROUP_A, GROUP_B])
    const groups = bench.groups() ?? []
    expect(groups).toHaveLength(1)
    expect(groups[0]?.name).toBe('Untitled')
    expect(groups[0]?.parentTaskGroupId).toBeUndefined()
  })

  it('T-050 / JDG-4122: its id is new -- neither deleted id is reused -- and is a UUID version 4', () => {
    const { api, bench } = apiOn()
    deleteAll(api, [GROUP_A, GROUP_B])
    const id = String((bench.groups() ?? [])[0]?.id)
    expect([GROUP_A, GROUP_B]).not.toContain(id)
    expect(id).toMatch(UUID_V4)
  })

  it('T-050 / JDG-4122: deleting that Untitled task group again gives another new id', () => {
    const { api, bench } = apiOn()
    deleteAll(api, [GROUP_A, GROUP_B])
    const firstId = String((bench.groups() ?? [])[0]?.id)
    deleteAll(api, [firstId])
    const groups = bench.groups() ?? []
    expect(groups).toHaveLength(1)
    expect(String(groups[0]?.id)).not.toBe(firstId)
  })
})

// Spec: IMPS-833
describe('JDG-4124 / IMPS-833: a tip freed by deleting its task keeps the height the screen drew it at', () => {
  const snappedTo = (snapPoint: string): Document =>
    documentWith([commentRow({ leaderTarget: { type: 'task', taskUid: SECOND_BAR_UID, snapPart: 'planBar', snapPoint } })])

  it('IMPS-833: a Delete on the screen turns the tip into a free point at the height (percent of the lane) it was drawn at', () => {
    const built = stage(snappedTo('bottomMiddle'))
    const tip = tipOf(built.loop)
    const band = bandOf(built.loop, groupOf(SECOND_BAR_UID))
    const drawnPercent = ((tip.y - band.y) / band.height) * 100
    expect(Math.abs(drawnPercent - 50), 'premise: the bottom of the bar is not drawn at the lane middle').toBeGreaterThan(1)
    const box = boxOfTask(built.loop, SECOND_BAR_UID, 'plan')
    built.click((box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2)
    built.send({ kind: 'key', key: 'Delete', modifiers: { ...NO_MODIFIERS } })
    const after = built.loop.document()
    expect((after.scheduleData.tasks ?? []).some((task) => task.uid === SECOND_BAR_UID), 'premise: the task was deleted').toBe(false)
    const target = leaderOf((after.scheduleData.commentBoxes ?? [])[0]!)
    expect(target['type']).toBe('freePoint')
    expect(target['taskGroupId']).toBe(groupOf(SECOND_BAR_UID))
    expect(Number(target['taskGroupTopOffsetPercent'])).toBeCloseTo(drawnPercent, 0)
  })

  it('IMPS-833: a delete with no drawn height handed in (no picture yet) puts the freed tip at the lane middle, 50', () => {
    const result = editDocument(snappedTo('bottomMiddle'), { type: 'deleteTask', taskUid: SECOND_BAR_UID } as DocumentCommand, LIMITS, 'row')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const target = leaderOf((result.document.scheduleData.commentBoxes ?? [])[0]!)
    expect(target['type']).toBe('freePoint')
    expect(target['taskGroupTopOffsetPercent']).toBe(50)
  })
})

// Why: the frame loop hands the drawn picture to showBeneathPicture; the bench keeps the last one.
function pictureOf(document: Document): { readonly svg: string; readonly loop: FrameLoop } {
  const waiting: ((time: number) => void)[] = []
  ;(globalThis as Record<string, unknown>)['requestAnimationFrame'] = (callback: (time: number) => void): number => waiting.push(callback)
  let svg = ''
  const surface = {
    showScreenView: () => undefined,
    readFieldCommit: () => null,
    readScreenPartAt: () => null,
  } as unknown as ScreenSurface
  const loop = frameLoop(
    { showBeneathPicture: shownAsSvg((text: string) => void (svg = text)), showMarqueeOverlaySvg: () => undefined } as never,
    document,
    { width: 1400, height: 800, appHeaderHeight: 56, scrollbarThickness: 8 },
    { surface, language: 'en' },
  )
  for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) for (const callback of waiting.splice(0, waiting.length)) callback(turn)
  return { svg, loop }
}

const tagsOf = (svg: string, names: readonly string[]): number =>
  [...svg.matchAll(/<([a-zA-Z]+)\b/g)].filter((match) => names.includes(match[1] ?? '')).length

const attributeOf = (tag: string, name: string): string | null => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? null

// Why: a figure "draws a line" when it carries a stroke that is not none, of a width above 0 and an opacity above 0.
const strokedCount = (svg: string): number =>
  [...svg.matchAll(/<[a-zA-Z]+\b[^>]*>/g)].filter((match) => {
    const tag = match[0]
    const stroke = attributeOf(tag, 'stroke')
    if (stroke === null || stroke === 'none' || stroke === 'transparent') return false
    const width = attributeOf(tag, 'stroke-width')
    const opacity = attributeOf(tag, 'stroke-opacity')
    return (width === null || Number(width) > 0) && (opacity === null || Number(opacity) > 0)
  }).length

// Spec: IMPS-846
describe('JDG-3276 / IMPS-846: a highlight box whose fill opacity is 0 paints no fill', () => {
  const box = (opacityPercent: number): Record<string, unknown> =>
    highlightRow({ style: { fill: { color: { type: 'theme' }, opacityPercent } } })

  it('IMPS-846 premise: the box is laid out on the screen, and with opacity 50 and no stroke it draws more rects than no box', () => {
    const none = pictureOf(documentWith([], []))
    const half = pictureOf(documentWith([], [box(50)]))
    expect(frameOf(half.loop).geometry.highlightBoxes.some((one) => one.id === HIGHLIGHT_ID)).toBe(true)
    expect(tagsOf(half.svg, ['rect', 'path'])).toBeGreaterThan(tagsOf(none.svg, ['rect', 'path']))
  })

  it('IMPS-846 / JDG-3276: with opacity 0 and no stroke the box draws no rect and no path at all', () => {
    const none = pictureOf(documentWith([], []))
    const clear = pictureOf(documentWith([], [box(0)]))
    expect(frameOf(clear.loop).geometry.highlightBoxes.some((one) => one.id === HIGHLIGHT_ID), 'premise: the box is still laid out').toBe(true)
    expect(tagsOf(clear.svg, ['rect', 'path'])).toBe(tagsOf(none.svg, ['rect', 'path']))
  })
})

// Spec: AT-148
describe('AT-148: a comment box with no stroke key draws no frame and no leader line', () => {
  const strokeless = (): Record<string, unknown> => {
    const row = commentRow({ leaderTarget: { type: 'freePoint', dateTime: april(15, '12:00:00'), taskGroupId: groupOf(3), taskGroupTopOffsetPercent: 50 } })
    const { stroke: _stroke, ...style } = row['style'] as Record<string, unknown>
    return { ...row, style }
  }

  it('AT-148 premise: with a stroke the comment box draws more stroked figures than no comment box', () => {
    const none = pictureOf(documentWith([], []))
    const stroked = pictureOf(documentWith([commentRow()], []))
    expect(frameOf(stroked.loop).geometry.commentBoxes.some((one) => one.id === COMMENT_ID)).toBe(true)
    expect(strokedCount(stroked.svg)).toBeGreaterThan(strokedCount(none.svg))
  })

  it('AT-148: without the stroke key the comment box adds no stroked figure (no frame, no leader line)', () => {
    const none = pictureOf(documentWith([], []))
    const bare = pictureOf(documentWith([strokeless()], []))
    expect(frameOf(bare.loop).geometry.commentBoxes.some((one) => one.id === COMMENT_ID), 'premise: the box is laid out').toBe(true)
    expect(strokedCount(bare.svg)).toBe(strokedCount(none.svg))
  })

  it('AT-148: without the stroke key the comment box adds no line, polyline or path figure (the leader line is not drawn)', () => {
    const none = pictureOf(documentWith([], []))
    const bare = pictureOf(documentWith([strokeless()], []))
    expect(tagsOf(bare.svg, ['line', 'polyline', 'path'])).toBe(tagsOf(none.svg, ['line', 'polyline', 'path']))
  })
})
