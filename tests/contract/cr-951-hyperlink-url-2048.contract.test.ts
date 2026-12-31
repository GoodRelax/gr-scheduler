// File: cr-951-hyperlink-url-2048.contract.test: a hyperlink URL takes 2048 characters, and MSPDI leaves a longer one out (CR-951, BGQA146).

import { describe, expect, it } from 'vitest'

import { documentFromJson, documentFromMspdi, jsonFromDocument, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { editDocument } from '../../src/use-case/edit-document/edit-document'
import { asDocument, taskOf, taskRow } from '../unit/cr-646-stage'
import { agentApiOf, windowStage } from './cr-760-stage'
import { OPEN_CHOOSER, here, partName, shellStage } from './cr-610-file-flow-stage'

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

const DESIGN_TITLE = '\u8a2d\u8a08\u66f8'
const TEST_TITLE = '\u8a66\u9a13\u8868'
const LONG_FROM_ANOTHER_TOOL = 'https://example.com/' + 'w'.repeat(580)

/** @purity pure */
function wbsFromAnotherTool(): string {
  const document = here()
  const first = document.scheduleData.tasks?.[0]
  if (first === undefined) throw new Error('premise: the document holds a task')
  const tasks = [
    { ...first, name: DESIGN, hyperlink: DESIGN_TITLE, hyperlinkAddress: urlOf(500), siblingIndex: 0 },
    { ...first, uid: first.uid + 100, name: TEST, hyperlink: TEST_TITLE, hyperlinkAddress: urlOf(512), siblingIndex: 1 },
  ]
  const text = mspdiFromDocument({ ...document, scheduleData: { ...document.scheduleData, tasks } }, '2026-12-30T10:00:00').text
  if (!text.includes(urlOf(500))) throw new Error('premise: the short URL was written')
  return text.replace(urlOf(500), LONG_FROM_ANOTHER_TOOL)
}

// Spec: SCN-538, IMPS-2330, IMPS-2228, EX-60
describe('SCN-538 an MSPDI URL over 512 characters is kept in passthrough, untold, and written back as it was', () => {
  it('reads the URL of 512 into the column, keeps the URL of 600 in passthrough with its title read, and writes the 600 back with no RS-143', () => {
    expect(LONG_FROM_ANOTHER_TOOL).toHaveLength(600)
    const read = documentFromMspdi(wbsFromAnotherTool(), here())
    if (!read.ok) throw new Error(`premise: the file imports, was ${read.reason}`)
    const byName = (name: string) => (read.document.scheduleData.tasks ?? []).find((one) => one.name === name)
    expect(byName(TEST)?.hyperlinkAddress).toBe(urlOf(512))
    expect(byName(DESIGN)?.hyperlinkAddress).toBeUndefined()
    expect(byName(DESIGN)?.grs.passthrough?.['HyperlinkAddress']).toBe(LONG_FROM_ANOTHER_TOOL)
    expect(byName(DESIGN)?.hyperlink).toBe(DESIGN_TITLE)
    const written = mspdiFromDocument(read.document, '2026-12-30T11:00:00')
    expect(written.text).toContain(`<HyperlinkAddress>${LONG_FROM_ANOTHER_TOOL}</HyperlinkAddress>`)
    expect(written.urlsLeftOut).toEqual([])
  })

  it('drops the kept element when the same URL of 600 is entered, holds it in the column, and the export leaves it out on RS-143', () => {
    const read = documentFromMspdi(wbsFromAnotherTool(), here())
    if (!read.ok) throw new Error(`premise: the file imports, was ${read.reason}`)
    const uid = (read.document.scheduleData.tasks ?? []).find((one) => one.name === DESIGN)?.uid
    const set = { type: 'editTask', taskUid: uid, set: { hyperlinkAddress: LONG_FROM_ANOTHER_TOOL } }
    const entered = editDocument(read.document, set as never, { taskGroupDepth: 8 } as never, 'Group')
    if (!entered.ok) throw new Error(JSON.stringify(entered.refusals))
    const design = (entered.document.scheduleData.tasks ?? []).find((one) => one.uid === uid)
    expect(design?.hyperlinkAddress).toBe(LONG_FROM_ANOTHER_TOOL)
    expect(design?.grs.passthrough?.['HyperlinkAddress']).toBeUndefined()
    const written = mspdiFromDocument(entered.document, '2026-12-30T12:00:00')
    expect(written.text).not.toContain(LONG_FROM_ANOTHER_TOOL)
    expect(written.urlsLeftOut).toHaveLength(1)
  })

  it('counts 512 in UTF-16 units: a URL of 511 code points that is 513 units stays out of the column', () => {
    const astral = 'https://example.com/' + 'w'.repeat(489) + '\u{1F600}'.repeat(2)
    expect([...astral]).toHaveLength(511)
    expect(astral).toHaveLength(513)
    const read = documentFromMspdi(wbsFromAnotherTool().replace(LONG_FROM_ANOTHER_TOOL, astral), here())
    if (!read.ok) throw new Error(`premise: the file imports, was ${read.reason}`)
    expect((read.document.scheduleData.tasks ?? []).find((one) => one.name === DESIGN)?.grs.passthrough?.['HyperlinkAddress']).toBe(astral)
  })

  it.each([
    ['a replace', 'IC-71'],
    ['a merge', 'IC-72'],
    ['an overlay', 'IC-73'],
  ] as const)('tells nothing more after %s than the same file with a URL of 500 would', async (_way, entry) => {
    const toldAfter = async (text: string) => {
      const built = await shellStage()
      await built.open(built.file('wbs.xml', new TextEncoder().encode(text)))
      await built.press(OPEN_CHOOSER(), entry)
      if (built.last().confirmation !== null) await built.answer('proceed')
      if ((built.last().openModal as { readonly surface?: string } | null)?.surface === 'Difference Review Dialog') await built.press('Difference Review Dialog', 'IC-95')
      const modal = built.last().openModal as { readonly surface?: string; readonly reportLines?: readonly { readonly reason: string; readonly count: number | null }[] } | null
      const rows = modal?.surface === partName('U-62') ? modal.reportLines ?? [] : []
      return { rows, raised: built.last().notifications.flatMap((one) => one.raisedNotifications).map((one) => one.reason) }
    }
    const kept = await toldAfter(wbsFromAnotherTool())
    expect(kept).toEqual(await toldAfter(wbsFromAnotherTool().replace(LONG_FROM_ANOTHER_TOOL, urlOf(500))))
  })
})

/** @purity pure */
function withTaskBlock(xml: string, name: string, change: (block: string) => string): string {
  return xml.replace(/<Task>[\s\S]*?<\/Task>/g, (block) => (block.includes(`<Name>${name}</Name>`) ? change(block) : block))
}

// Spec: SCN-539, MG-17, EX-60
describe('SCN-539 a long URL the export left out stays when the same file is merged back with Overwrite', () => {
  it('keeps the URL of 600 untold, takes the new finish of both tasks, and drops the URL of 300 the file no longer holds', async () => {
    const start = here()
    const first = start.scheduleData.tasks?.[0]
    if (first === undefined) throw new Error('premise: the document holds a task')
    const tasks = [
      { ...first, name: DESIGN, hyperlink: DESIGN_TITLE, hyperlinkAddress: urlOf(600), siblingIndex: 0 },
      { ...first, uid: first.uid + 100, name: TEST, hyperlink: TEST_TITLE, hyperlinkAddress: urlOf(300), siblingIndex: 1 },
    ]
    const document = { ...start, scheduleData: { ...start.scheduleData, tasks } }
    const exported = mspdiFromDocument(document, '2026-12-30T10:00:00').text
    expect(exported).not.toContain(urlOf(600))
    const finishOf = (xml: string, name: string) => /<Finish>([^<]*)<\/Finish>/.exec(withTaskBlock(xml, name, (block) => `@@${block}@@`).split('@@')[1] ?? '')?.[1]
    const moved = (block: string) => block.replace(/<Finish>([^<]*)T([^<]*)<\/Finish>/, (_whole, day: string, time: string) => `<Finish>${day.replace(/-(\d\d)$/, (_d, dd: string) => `-${String(Number(dd) + 1).padStart(2, '0')}`)}T${time}</Finish>`)
    const edited = withTaskBlock(withTaskBlock(exported, DESIGN, moved), TEST, (block) => moved(block).replace(/<Hyperlink>[^<]*<\/Hyperlink>/, '').replace(/<HyperlinkAddress>[^<]*<\/HyperlinkAddress>/, ''))
    expect(finishOf(edited, DESIGN)).not.toBe(finishOf(exported, DESIGN))
    const built = await shellStage({ document })
    await built.open(built.file('wbs.xml', new TextEncoder().encode(edited)))
    await built.press(OPEN_CHOOSER(), 'IC-72')
    if ((built.last().openModal as { readonly surface?: string } | null)?.surface === 'Difference Review Dialog') await built.press('Difference Review Dialog', 'IC-95')
    const merged = built.loop.document().scheduleData.tasks ?? []
    const byName = (name: string) => merged.find((one) => one.name === name)
    expect(byName(DESIGN)?.hyperlinkAddress).toBe(urlOf(600))
    expect(byName(TEST)?.hyperlinkAddress).toBeUndefined()
    expect(byName(DESIGN)?.finish).not.toBe(first.finish)
    expect(byName(TEST)?.finish).not.toBe(first.finish)
    const told = built.last().notifications.flatMap((one) => one.raisedNotifications).map((one) => one.reason)
    expect(told).not.toContain('RS-143')
  })

  it('counts an empty HyperlinkAddress in the file as no URL and keeps the URL of 600', async () => {
    const start = here()
    const first = start.scheduleData.tasks?.[0]
    if (first === undefined) throw new Error('premise: the document holds a task')
    const document = { ...start, scheduleData: { ...start.scheduleData, tasks: [{ ...first, name: DESIGN, hyperlink: DESIGN_TITLE, hyperlinkAddress: urlOf(600) }] } }
    const exported = mspdiFromDocument(document, '2026-12-30T10:00:00').text
    const edited = withTaskBlock(exported, DESIGN, (block) => block.replace(/(<Hyperlink>[^<]*<\/Hyperlink>)/, '$1<HyperlinkAddress></HyperlinkAddress>'))
    expect(edited).toContain('<HyperlinkAddress></HyperlinkAddress>')
    const merged = await mergedBack(document, edited)
    expect(merged.find((one) => one.name === DESIGN)?.hyperlinkAddress).toBe(urlOf(600))
  })

  it('keeps a URL of 600 the document held in passthrough, in passthrough, when the file holds none', async () => {
    const read = documentFromMspdi(wbsFromAnotherTool(), here())
    if (!read.ok) throw new Error(`premise: the file imports, was ${read.reason}`)
    const exported = mspdiFromDocument(read.document, '2026-12-30T10:00:00').text
    const edited = withTaskBlock(exported, DESIGN, (block) => block.replace(/<HyperlinkAddress>[^<]*<\/HyperlinkAddress>/, ''))
    expect(edited).not.toContain(LONG_FROM_ANOTHER_TOOL)
    const design = (await mergedBack(read.document, edited)).find((one) => one.name === DESIGN)
    expect(design?.grs.passthrough?.['HyperlinkAddress']).toBe(LONG_FROM_ANOTHER_TOOL)
    expect(design?.hyperlinkAddress).toBeUndefined()
  })
})

/** @purity non-pure */
async function mergedBack(document: Parameters<typeof mspdiFromDocument>[0], text: string) {
  const built = await shellStage({ document })
  await built.open(built.file('wbs.xml', new TextEncoder().encode(text)))
  await built.press(OPEN_CHOOSER(), 'IC-72')
  if ((built.last().openModal as { readonly surface?: string } | null)?.surface === 'Difference Review Dialog') await built.press('Difference Review Dialog', 'IC-95')
  return built.loop.document().scheduleData.tasks ?? []
}
