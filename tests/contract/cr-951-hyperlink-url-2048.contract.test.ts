// File: cr-951-hyperlink-url-2048.contract.test: a hyperlink URL takes 2048 characters, and MSPDI leaves a longer one out (CR-951, BGQA146).

import { describe, expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { asDocument, taskOf, taskRow } from '../unit/cr-646-stage'
import { agentApiOf, windowStage } from './cr-760-stage'
import { here, shellStage } from './cr-610-file-flow-stage'

const UID = 12
const BUILT = '2.1.0'
const COMMENT_BOX_ID = '95100000-0000-4000-8000-000000000004'

const urlOf = (count: number): string => 'https://example.com/' + 'u'.repeat(count - 20)

/** @purity pure */
function reopened(document: Document): Document {
  const read = documentFromJson(jsonFromDocument(document), BUILT)
  if (!read.ok) throw new Error(JSON.stringify(read.faults))
  return read.document
}

/** @purity non-pure */
function applied(api: ReturnType<typeof agentApiOf>, commands: readonly unknown[]) {
  return api.applyCommands({ expectedStamp: api.readStamp(), commands: commands as never }) as {
    readonly isAccepted: boolean
    readonly refusal?: { readonly commandRefusals?: readonly { readonly reason: string; readonly message: string }[] }
  }
}

/** @purity pure */
function withCommentBox(document: Document): Document {
  const data = document.scheduleData
  const theme = { type: 'theme' }
  const box = {
    id: COMMENT_BOX_ID,
    text: 'Note',
    style: { fill: { color: theme, opacityPercent: 100 }, stroke: { color: theme, opacityPercent: 100, widthPx: 1 }, font: { color: theme, sizePx: 10 } },
    leaderTarget: { type: 'freePoint', dateTime: data.project?.startDate, taskGroupId: data.taskGroups?.[0]?.id, taskGroupTopOffsetPercent: 50 },
    bodyOffsetPx: { dx: 10, dy: -10 },
  }
  return { ...document, scheduleData: { ...data, commentBoxes: [box] } } as unknown as Document
}

// Spec: SCN-534, IMPS-2225, AG-3
describe('SCN-534 a hyperlink URL takes 2048 characters and refuses the 2049th', () => {
  it('writes three URLs of 2048, refuses a URL of 2049 and a title of 513, and the saved file opens with the three URLs', async () => {
    const api = agentApiOf(await windowStage(withCommentBox(asDocument({ tasks: [taskRow(UID, { name: '\u8a2d\u8a08' })] }))))
    const group = (api.readDocument(true, [], []) as unknown as Document).scheduleData.taskGroups?.[0]?.id
    const url = urlOf(2048)
    const written = applied(api, [
      { type: 'editTask', taskUid: UID, set: { hyperlinkAddress: url } },
      { type: 'editTaskGroup', taskGroupId: group, set: { hyperlinkAddress: url } },
      { type: 'editCommentBox', commentBoxId: COMMENT_BOX_ID, set: { hyperlinkAddress: url } },
    ])
    expect(written.isAccepted, JSON.stringify(written.refusal)).toBe(true)
    const tooLong = applied(api, [{ type: 'editTask', taskUid: UID, set: { hyperlinkAddress: urlOf(2049) } }])
    expect(tooLong.refusal?.commandRefusals?.map((one) => one.message)).toEqual(['hyperlinkAddress must hold 1 to 2048 characters'])
    const longTitle = applied(api, [{ type: 'editTask', taskUid: UID, set: { hyperlink: 'h'.repeat(513) } }])
    expect(longTitle.refusal?.commandRefusals?.map((one) => one.message)).toEqual(['hyperlink must hold 1 to 512 characters'])
    const back = reopened(api.readDocument(true, [], []) as unknown as Document)
    expect(taskOf(back, UID).hyperlinkAddress).toBe(url)
    expect(back.scheduleData.taskGroups?.find((one) => one.id === group)?.hyperlinkAddress).toBe(url)
    expect(back.scheduleData.commentBoxes?.find((one) => one.id === COMMENT_BOX_ID)?.hyperlinkAddress).toBe(url)
  })
})

const DESIGN = '\u8a2d\u8a08'
const TEST = '\u8a66\u9a13'
const RUN = '\u904b\u7528'

/** @purity pure */
function threeLinkedTasks(): Document {
  const document = here()
  const first = document.scheduleData.tasks?.[0]
  if (first === undefined) throw new Error('premise: the document holds a task')
  const row = (uid: number, name: string, count: number, index: number) => ({ ...first, uid, name, hyperlink: `${name} page`, hyperlinkAddress: urlOf(count), siblingIndex: index })
  const tasks = [row(first.uid, DESIGN, 600, 0), row(first.uid + 100, TEST, 512, 1), row(first.uid + 101, RUN, 2048, 2)]
  return { ...document, scheduleData: { ...document.scheduleData, tasks } }
}

// Spec: SCN-535, EX-60, RS-143, NT-5
describe('SCN-535 an MSPDI export leaves out a hyperlink URL over 512 characters whole and tells how many', () => {
  it('writes the URL of 512, leaves out the URLs of 600 and 2048 with no head of either, keeps every title, and changes no document value', () => {
    const document = threeLinkedTasks()
    const before = JSON.stringify(document)
    const written = mspdiFromDocument(document, '2026-12-30T10:00:00')
    const addresses = [...written.text.matchAll(/<HyperlinkAddress>([^<]*)<\/HyperlinkAddress>/g)].map((found) => found[1])
    expect(addresses).toEqual([urlOf(512)])
    expect(written.text).not.toContain(urlOf(513))
    for (const name of [DESIGN, TEST, RUN]) expect(written.text).toContain(`<Hyperlink>${name} page</Hyperlink>`)
    expect(written.urlsLeftOut).toHaveLength(2)
    expect(JSON.stringify(document)).toBe(before)
  })

  it('tells the two URLs left out on one RS-143, and the file is written', async () => {
    const built = await shellStage({ document: threeLinkedTasks() })
    const target = built.file('out.xml', new Uint8Array(0))
    await built.exportAs('IO-1', target)
    expect(built.written).toEqual(['out.xml'])
    const told = built.last().notifications.flatMap((one) => one.raisedNotifications.map((two) => ({ reason: two.reason, affectedCount: two.affectedCount })))
    expect(told.filter((one) => one.reason === 'RS-143')).toEqual([{ reason: 'RS-143', affectedCount: 2 }])
    expect(told.filter((one) => one.reason === 'RS-15'), 'RS-15 says the work did not end, but the file was written').toEqual([])
  })
})
