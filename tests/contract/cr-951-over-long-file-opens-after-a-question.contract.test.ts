// File: cr-951-over-long-file-opens-after-a-question.contract.test: a saved file with over-long text is asked about, then cut and opened (CR-951).

import { describe, expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import { OPEN_CHOOSER, UTF8, settle, shellStage, there, type ShellStage } from './cr-610-file-flow-stage'

type Group = Record<string, any>

const DIFFERENCE_REVIEW = 'Difference Review Dialog'
const LONG_NAME = `${'設計書の作成と'.repeat(3)}${'x'.repeat(579)}`
const LONG_URL = `https://example.com/${'a'.repeat(2080)}`
const LONG_GROUP_LINK = 'g'.repeat(513)

// Why: task 12 holds a name of 600, task 13 a URL of 2100, and the task group a hyperlink of 513 (SCN-389).
function longRoot(): Group {
  const root = JSON.parse(jsonFromDocument(there())) as Group
  const data = root['scheduleData'] as Group
  const first = data['tasks'][0] as Group
  data['tasks'] = [
    first,
    { ...structuredClone(first), uid: 12, name: LONG_NAME, siblingIndex: 1 },
    { ...structuredClone(first), uid: 13, name: 'Short', hyperlinkAddress: LONG_URL, siblingIndex: 2 },
  ]
  data['taskGroups'][0]['hyperlink'] = LONG_GROUP_LINK
  return root
}

const read = (root: Group) => documentFromJson(JSON.stringify(root), root['grsJsonVersion'] as string)

type BrokenSpotsModal = {
  readonly surface?: string
  readonly commands?: readonly { readonly icon: string }[]
  readonly unreadColumns?: readonly string[]
  readonly brokenSpots?: {
    readonly nextStep: string
    readonly cutNextStep: string
    readonly leftOutTaskNames: readonly (string | null)[]
    readonly cutTextsHeading: string
    readonly cutTextLines: readonly string[]
    readonly leftOutHyperlinkUrlsHeading: string
    readonly leftOutHyperlinkUrlLines: readonly string[]
  } | null
}

const modalOf = (built: ShellStage): BrokenSpotsModal | null => built.last().openModal as BrokenSpotsModal | null

const titleOf = (built: ShellStage): unknown => built.loop.document().scheduleData.project?.title

const taskOf = (built: ShellStage, uid: number) => (built.loop.document().scheduleData.tasks ?? []).find((one) => one.uid === uid)

// Spec: IMPS-2012, IMPS-2015, IMPS-2230
describe('IMPS-2012 -- over-long text of the scheduleData group is a broken spot, not a refusal', () => {
  it('Given text within its limits When the file is decoded Then it opens as before', () => {
    const root = longRoot()
    const data = root['scheduleData'] as Group
    data['tasks'][1]['name'] = 'n'.repeat(512)
    data['tasks'][2]['hyperlinkAddress'] = `https://example.com/${'a'.repeat(2028)}`
    data['taskGroups'][0]['hyperlink'] = 'g'.repeat(512)
    expect(read(root).ok).toBe(true)
  })

  it('Given a name of 600, a task group hyperlink of 513 and a URL of 2100 When decoded Then the repair cuts the texts and leaves out the URL', () => {
    const decoded = read(longRoot())
    expect(decoded.ok, 'IMPS-2230: not opened silently').toBe(false)
    if (decoded.ok) return
    const repair = decoded.repair
    expect(repair, 'IMPS-2230: not refused whole').toBeDefined()
    expect(repair?.brokenTaskUids, 'IMPS-2012: an over-long row is no wrong-typed row').toEqual([])
    expect(repair?.cutTexts).toEqual([
      { holderKind: 'Task', holderName: LONG_NAME, holderNumber: 2, column: 'Task.name', characterCount: 600, characterLimit: 512 },
      { holderKind: 'TaskGroup', holderName: 'row 1', holderNumber: 1, column: 'TaskGroup.hyperlink', characterCount: 513, characterLimit: 512 },
    ])
    expect(repair?.leftOutHyperlinkUrls).toEqual([
      { holderKind: 'Task', holderName: 'Short', holderNumber: 3, column: 'Task.hyperlinkAddress', characterCount: 2100, characterLimit: 2048 },
    ])
    const document = repair?.reading.document
    const tasks = document?.scheduleData.tasks ?? []
    expect(tasks.find((one) => one.uid === 12)?.name, 'IMPS-2015: the head of 512 stays').toBe([...LONG_NAME].slice(0, 512).join(''))
    expect(tasks.find((one) => one.uid === 13)?.hyperlinkAddress, 'IMPS-2015: the URL is left out whole').toBeUndefined()
    expect(document?.scheduleData.taskGroups?.[0]?.hyperlink).toBe('g'.repeat(512))
  })

  it('Given an over-long identifier column When decoded Then the document is refused whole (IMPS-2013)', () => {
    const root = longRoot()
    root['scheduleData']['project']['uid'] = 'u'.repeat(1000)
    const decoded = read(root)
    expect(decoded.ok).toBe(false)
    if (!decoded.ok) expect(decoded.repair).toBeUndefined()
  })

  it('Given over-long text outside the scheduleData group When decoded Then the document is refused whole', () => {
    const root = longRoot()
    root['documentStamp']['lastEditedBy'] = { name: 'e'.repeat(513) }
    const decoded = read(root)
    expect(decoded.ok).toBe(false)
    if (!decoded.ok) expect(decoded.repair).toBeUndefined()
  })
})

// Spec: SCN-389, IMPS-2014, IMPS-2015
describe('SCN-389 -- the question lists the over-long text, and continuing cuts it and opens', () => {
  it('Given long.json When it is opened Then U-61 lists 2 cut texts and 1 URL under their headings, with the cut sentence only', async () => {
    const built = await shellStage()
    await built.open(built.file('long.json', UTF8.encode(JSON.stringify(longRoot()))))
    const modal = modalOf(built)
    expect(modal?.surface).toBe(DIFFERENCE_REVIEW)
    const broken = modal?.brokenSpots
    expect(broken?.cutTextsHeading).toBe('後ろを切る文')
    expect(broken?.cutTextLines).toEqual([
      `タスク「${[...LONG_NAME].slice(0, 20).join('')}…」のタスク名: 600 字（上限 512 字）`,
      'タスクグループ「row 1」のハイパーリンクのタイトル: 513 字（上限 512 字）',
    ])
    expect(broken?.leftOutHyperlinkUrlsHeading).toBe('外すハイパーリンク URL')
    expect(broken?.leftOutHyperlinkUrlLines).toEqual(['タスク「Short」のハイパーリンク URL: 2,100 字（上限 2,048 字）'])
    expect(broken?.cutNextStep).toBe(
      '続けて開くと、下に並べた文の後ろを切り、下に並べた URL を外して開きます。切りたくないときは、インポートをやめて、ファイルの文を短くしてから開いてください',
    )
    expect(broken?.nextStep, 'IMPS-2014: nothing else is left out, so the left-out sentence is not told').toBe('')
    expect(modal?.unreadColumns).toEqual([])
    expect(broken?.leftOutTaskNames).toEqual([])
    expect(titleOf(built), 'nothing opens before the answer').toBe('Here')
  })

  it('Given the question When Open Anyway is pressed and the document replaces Then the texts are cut, the URL is gone and the file is not rewritten', async () => {
    const built = await shellStage()
    const file = built.file('long.json', UTF8.encode(JSON.stringify(longRoot())))
    await built.open(file)
    await built.press(DIFFERENCE_REVIEW, 'IC-170')
    expect(modalOf(built)?.surface).toBe(OPEN_CHOOSER())
    await built.press(OPEN_CHOOSER(), 'IC-71')
    await settle()
    expect(taskOf(built, 12)?.name).toBe([...LONG_NAME].slice(0, 512).join(''))
    expect(taskOf(built, 13)?.hyperlinkAddress).toBeUndefined()
    expect(built.loop.document().scheduleData.taskGroups?.[0]?.hyperlink).toBe('g'.repeat(512))
    expect(built.written.filter((one) => one.includes('long.json')), 'SCN-389: long.json is not rewritten').toEqual([])
  })
})

// Spec: IMPS-2014
describe('IMPS-2014 -- a holder with no name is told by its place', () => {
  it('Given an unnamed task with notes of 65,536 When the file is opened Then the line names the unnamed task by its place', async () => {
    const root = longRoot()
    const data = root['scheduleData'] as Group
    const { name: _name, ...unnamed } = structuredClone(data['tasks'][0]) as Group
    data['tasks'] = [data['tasks'][0], { ...unnamed, uid: 14, notes: 'n'.repeat(65536), siblingIndex: 1 }]
    data['taskGroups'][0]['hyperlink'] = 'ok'
    const built = await shellStage()
    await built.open(built.file('unnamed.json', UTF8.encode(JSON.stringify(root))))
    expect(modalOf(built)?.brokenSpots?.cutTextLines).toEqual(['名前の無いタスク（上から 2 番目）の備考: 65,536 字（上限 65,535 字）'])
  })
})

// Spec: IMPS-2014
describe('IMPS-2014 -- the document title and an exception name are told by the words the screen gives them', () => {
  it('Given a title, an exception name and a calendar name of 513 When the file is opened Then the lines say 文書名, 名前 and the key name', async () => {
    const root = longRoot()
    const data = root['scheduleData'] as Group
    data['tasks'] = [data['tasks'][0]]
    data['taskGroups'][0]['hyperlink'] = 'ok'
    data['project']['title'] = 't'.repeat(513)
    data['calendars'][0]['exceptions'][0]['name'] = 'e'.repeat(513)
    data['calendars'][0]['name'] = 'c'.repeat(513)
    const built = await shellStage()
    await built.open(built.file('titled.json', UTF8.encode(JSON.stringify(root))))
    const lines = modalOf(built)?.brokenSpots?.cutTextLines ?? []
    expect(lines).toContain('プロジェクトの文書名: 513 字（上限 512 字）')
    expect(lines.filter((one) => one.endsWith('の名前: 513 字（上限 512 字）') && one.startsWith('例外日'))).toHaveLength(1)
    expect(lines.filter((one) => one.endsWith('のname: 513 字（上限 512 字）') && one.startsWith('カレンダー'))).toHaveLength(1)
  })
})

// Spec: SCN-390, IMPS-2016
describe('SCN-390 -- cancelling the question keeps the open document', () => {
  it('Given the question When Cancel Import is pressed Then the open document stays and nothing is told', async () => {
    const built = await shellStage()
    const told = built.last().notifications.length
    await built.open(built.file('long.json', UTF8.encode(JSON.stringify(longRoot()))))
    await built.press(DIFFERENCE_REVIEW, 'IC-97')
    await settle()
    expect(titleOf(built)).toBe('Here')
    expect(modalOf(built)).toBeNull()
    expect(built.last().notifications.length).toBe(told)
  })
})
