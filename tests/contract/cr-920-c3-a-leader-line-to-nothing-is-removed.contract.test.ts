// File: cr-920-c3-a-leader-line-to-nothing-is-removed.contract.test: CR-920 wave C3 contract: a person's file opens without the Leader Lines whose target is lost, and RS-110 tells how many (IMPS-2109).

import { describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { documentFromEmbeddedHtml, documentFromJson, exportEmbeddedHtml, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { EMBEDDED_DOCUMENT_ELEMENT_ID } from '../../src/framework/single-html-shell/document-file-flow'
import { withLostLeaderLinesRemoved } from '../../src/use-case/edit-document/edit-document'
import { validateImportedDocument } from '../../src/use-case/validate-imported-document/validate-imported-document'
import { TEMPLATE } from '../unit/cr-541-stage'
import { OPEN_CHOOSER, closeImportReport, THERE_TASK_GROUP, UTF8, reasonWords, settle, shellAppSource, shellStage, there, type ShellStage } from './cr-610-file-flow-stage'

const RS_110 = 'RS-110'
const LOST_ID = 'cccccccc-0000-4000-8000-00000000000c'
const LOST_TASK = { type: 'task', taskUid: 99999, snapPart: 'planBar', snapPoint: 'topMiddle' }
const LOST_HIGHLIGHT = { type: 'highlightBox', highlightBoxId: LOST_ID, snapPoint: 'topLeftCorner' }
const LOST_TASK_GROUP = { type: 'freePoint', dateTime: '2026-04-08T09:00:00', taskGroupId: LOST_ID, taskGroupTopOffsetPercent: 20 }
const KEPT_TARGET = { type: 'task', taskUid: 11, snapPart: 'planBar', snapPoint: 'topMiddle' }

/** @purity pure */
function commentBox(at: number, leaderTarget: unknown): Record<string, unknown> {
  return {
    id: `dddddddd-0000-4000-8000-00000000000${at}`,
    text: `Note ${at}`,
    style: { fill: { color: { type: 'theme' } }, stroke: { color: { type: 'theme' }, widthPx: 2 }, font: { color: { type: 'theme' }, sizePx: 14 } },
    leaderTarget,
    bodyOffsetPx: { dx: 60, dy: 20 },
  }
}

/** @purity pure */
function rootWith(targets: readonly unknown[], change: (data: any) => void = () => undefined): any {
  const root = JSON.parse(jsonFromDocument(there()))
  root.scheduleData.project.startDate = '2026-04-02T08:00:00'
  root.scheduleData.commentBoxes = targets.map((target, at) => commentBox(at + 1, target))
  change(root.scheduleData)
  return root
}

/** @purity pure */
function bytesOf(root: unknown): Uint8Array {
  return UTF8.encode(JSON.stringify(root))
}

/** @purity non-pure */
async function opened(name: string, bytes: Uint8Array): Promise<ShellStage> {
  const built = await shellStage()
  await built.open(built.file(name, bytes))
  if (built.last().openModal !== null) {
    await built.press(OPEN_CHOOSER(), 'IC-71')
    if (built.last().confirmation !== null) await built.answer('proceed')
  }
  return built
}

/** @purity pure */
function titleOf(built: ShellStage): unknown {
  return built.loop.document().scheduleData.project?.title
}

/** @purity pure */
function boxesOf(built: ShellStage): readonly unknown[] {
  return built.loop.document().scheduleData.commentBoxes ?? []
}

/** @purity pure */
function toldOf(built: ShellStage, reason: string): readonly string[] {
  return built.last().notifications.filter((one) => one.raisedNotifications.some((raised) => raised.reason === reason)).map((one) => one.text)
}

/** @purity pure */
function rs110(count: number): string {
  return reasonWords(RS_110).text.ja.replace('{count}', String(count))
}

/** @purity pure */
function atHead(day: string): Record<string, unknown> {
  return {
    leaderTarget: { type: 'freePoint', dateTime: `${day}T00:00:00`, taskGroupId: THERE_TASK_GROUP, taskGroupTopOffsetPercent: 50 },
    bodyOffsetPx: { dx: 0, dy: 0 },
  }
}

/** @purity non-pure */
async function htmlOf(root: unknown): Promise<string> {
  const made = await exportEmbeddedHtml(shellAppSource('<!doctype html><html><head></head><body><div id="app"></div></body></html>'), documentOf(root))
  if (!made.ok) throw new Error('premise: the page is written')
  return made.html
}

/** @purity pure */
function documentOf(root: unknown): Document {
  const read = documentFromJson(JSON.stringify(root))
  if (!read.ok) throw new Error(`premise: the document reads: ${JSON.stringify(read.faults)}`)
  return read.document
}

// Spec: IMPS-2109, AT-164, AT-166, AT-114, RS-110
describe('IMPS-2109 -- a file a person opens loses only the Leader Line that points at nothing', () => {
  it.each([
    ['task', LOST_TASK],
    ['highlight box', LOST_HIGHLIGHT],
    ['task group', LOST_TASK_GROUP],
  ])('Given the target %s is not in the document When the person opens the file Then the box keeps text and style, stands at the project start, and RS-110 tells 1', async (_what, target) => {
    const built = await opened('lost.json', bytesOf(rootWith([target])))
    expect(titleOf(built)).toBe('There')
    expect(boxesOf(built)).toEqual([{ ...commentBox(1, target), ...atHead('2026-04-02') }])
    expect(toldOf(built, RS_110)).toEqual([rs110(1)])
  })

  it('Given three lost targets and one that stands When the person opens the file Then three lines are removed, one stays, and RS-110 tells 3', async () => {
    const built = await opened('lost.json', bytesOf(rootWith([LOST_TASK, KEPT_TARGET, LOST_HIGHLIGHT, LOST_TASK_GROUP])))
    const [first, kept, third, fourth] = boxesOf(built)
    expect(kept).toEqual(commentBox(2, KEPT_TARGET))
    for (const one of [first, third, fourth]) expect(one).toMatchObject(atHead('2026-04-02'))
    expect(toldOf(built, RS_110)).toEqual([rs110(3)])
  })

  it('Given no start date When the person opens the file Then the box stands at 00:00 of the earliest task start', async () => {
    const root = rootWith([LOST_TASK], (data) => {
      delete data.project.startDate
      const [first] = data.tasks
      data.tasks.push({ ...first, uid: 12, start: '2026-04-03T10:00:00' })
    })
    const built = await opened('lost.json', bytesOf(root))
    expect(boxesOf(built)[0]).toMatchObject(atHead('2026-04-03'))
  })

  it('Given task groups in another order than the tree When the line is removed Then the first top task group of taskGroupTree holds the point', () => {
    const root = rootWith([LOST_TASK], (data) => {
      const [group] = data.taskGroups
      data.taskGroups = [{ ...group, id: LOST_ID, name: 'second' }, group]
      data.taskGroupTree = [{ taskGroupId: THERE_TASK_GROUP }, { taskGroupId: LOST_ID }]
    })
    const { document } = withLostLeaderLinesRemoved(documentOf(root))
    expect(document.scheduleData.commentBoxes?.[0]).toMatchObject(atHead('2026-04-02'))
  })

  it('Given a child task group stands first in the list When the line is removed Then a top task group holds the point', () => {
    const root = rootWith([LOST_TASK], (data) => {
      const [group] = data.taskGroups
      data.taskGroups = [{ ...group, id: LOST_ID, name: 'child' }, group]
      data.taskGroupTree = [{ taskGroupId: THERE_TASK_GROUP, children: [{ taskGroupId: LOST_ID }] }]
    })
    const { document } = withLostLeaderLinesRemoved(documentOf(root))
    expect(document.scheduleData.commentBoxes?.[0]).toMatchObject(atHead('2026-04-02'))
  })

  it('Given neither a start date nor a task When the person opens the file Then the document is refused and no line is removed', async () => {
    const root = rootWith([LOST_HIGHLIGHT], (data) => {
      delete data.project.startDate
      delete data.tasks
    })
    const document = documentOf(root)
    expect(withLostLeaderLinesRemoved(document)).toEqual({ document, removedLeaderLines: 0 })
    const built = await opened('lost.json', bytesOf(root))
    expect(titleOf(built)).toBe('Here')
    expect(toldOf(built, RS_110)).toEqual([])
  })

  it('Given a GRS HTML file with a lost target When the person opens it Then it opens the same way', async () => {
    const built = await opened('lost.html', UTF8.encode(await htmlOf(rootWith([LOST_TASK]))))
    expect(titleOf(built)).toBe('There')
    expect(boxesOf(built)[0]).toMatchObject(atHead('2026-04-02'))
    expect(toldOf(built, RS_110)).toEqual([rs110(1)])
  })
})

// Spec: IMPS-2109, RS-110
describe('IMPS-2109 -- RS-110 is told after the import only', () => {
  it('Given the person closes the replace-or-merge choice When a line would have been removed Then RS-110 is not told', async () => {
    const built = await shellStage()
    await built.open(built.file('lost.json', bytesOf(rootWith([LOST_TASK]))))
    expect(built.last().openModal, 'premise: the choice stands').not.toBeNull()
    expect(toldOf(built, RS_110), 'told before the import').toEqual([])
    await built.press(OPEN_CHOOSER(), 'IC-52')
    expect(built.last().openModal, 'premise: IC-52 closed the choice').toBeNull()
    expect(titleOf(built)).toBe('Here')
    expect(toldOf(built, RS_110)).toEqual([])
  })

  it.each([
    ['IC-72', 'merges', [rs110(1)]],
    ['IC-73', 'overlays', []],
  ])('Given a lost target When %s %s the file Then RS-110 tells only the boxes that came in', async (entry, _what, told) => {
    const built = await shellStage()
    const root = rootWith([LOST_TASK], (data) => delete data.project.startDate)
    await built.open(built.file('lost.json', bytesOf(root)))
    await built.press(OPEN_CHOOSER(), entry)
    await closeImportReport(built)
    expect(built.last().openModal, 'premise: the import landed').toBeNull()
    expect(boxesOf(built)).toHaveLength(told.length)
    expect(toldOf(built, RS_110)).toEqual(told)
  })

  it('Given the document saved after the removal When the person opens it Then nothing is removed again', async () => {
    const first = await opened('lost.json', bytesOf(rootWith([LOST_TASK])))
    const again = await opened('saved.json', UTF8.encode(jsonFromDocument(first.loop.document())))
    expect(boxesOf(again)).toEqual(boxesOf(first))
    expect(toldOf(again, RS_110)).toEqual([])
  })
})

// Spec: IMPS-2109, FR-028, BT-1, IV-2
describe('IMPS-2109 -- the Agent API and the embedded startup document keep refusing', () => {
  it.each([
    ['task', LOST_TASK],
    ['highlight box', LOST_HIGHLIGHT],
  ])('Given a lost %s When an agent passes the document to importDocument Then it is refused with IV-2', async (_what, target) => {
    const built = await shellStage()
    const api = installAgentApi({ ...built.loop.agentApiSeams(), writerName: 'cr-920-tester', schemaVersion: TEMPLATE.grsJsonVersion } as never)
    const outcome = await api.importDocument({ grsJsonText: JSON.stringify(rootWith([target])) } as never)
    await settle()
    await built.repaint()
    expect(outcome.isAccepted).toBe(false)
    expect(toldOf(built, 'IV-2'), 'the refusal names IV-2').toHaveLength(1)
    expect(titleOf(built)).toBe('Here')
    expect(toldOf(built, RS_110)).toEqual([])
  })

  it('Given an embedded startup document with a lost target When it is read Then the target stays and the check refuses it with IV-2', async () => {
    const read = documentFromEmbeddedHtml(await htmlOf(rootWith([LOST_TASK])), [EMBEDDED_DOCUMENT_ELEMENT_ID], TEMPLATE.grsJsonVersion)
    if (!read.ok) throw new Error(`premise: the container reads: ${JSON.stringify(read)}`)
    expect(read.document.scheduleData.commentBoxes?.[0]?.leaderTarget).toEqual(LOST_TASK)
    expect(JSON.stringify(validateImportedDocument({ document: read.document, byteLength: 1024, emptyRowTaskUids: [], fileFormat: 'grsJson' }))).toContain('IV-2')
  })
})
