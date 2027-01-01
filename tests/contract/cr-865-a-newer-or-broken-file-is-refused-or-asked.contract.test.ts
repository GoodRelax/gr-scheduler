// File: cr-865-a-newer-or-broken-file-is-refused-or-asked.contract.test: CR-865 contract: a newer GRS JSON with an unread column is refused (FR-360); a broken same-version one is read into a repair (FR-382).

import { describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { TEMPLATE } from '../unit/cr-541-stage'
import { majorBefore, minorAfter } from '../fixtures/grs-json-version'
import {
  OPEN_CHOOSER,
  REQUIREMENTS,
  UTF8,
  reasonWords,
  settle,
  shellStage,
  there,
  type ShellStage,
} from './cr-610-file-flow-stage'
import { unbroken } from './spec-table'

// Spec: FR-360
const FR_360_MUST =
  'もし開いた文書の形式のバージョンが読めないバージョン（表 T-660 の `IMPS-1001`）であり、読めなかった列（表 T-660 の `IMPS-1004`）が 1 つ以上ある場合、`GRS` は、文書を開かずに拒み、表 T-233 の `RS-64` を告げること。'
// Spec: IMPS-1005
const IMPS_1005_MUST_NOT = '`GRS` は、読めないバージョンの文書の読めなかった列について、続けるかを問わないこと。'
// Spec: FR-382
const FR_382_MUST =
  'もし人がファイルから開く文書の形式のバージョンが動いている造りの知る最大のバージョンに等しく、スケジュールデータの群に壊れた所（表 T-660 の `IMPS-2012`）がある場合、`GRS` は、開く前に、壊れた所を並べた問いで、続けて開くかインポートをやめるかを選ばせること（面は 表 T-103 の `U-61`）。'
// Spec: IMPS-2013
const IMPS_2013_MUST =
  '`GRS` は、壊れた所に数えない不一致を 1 つでも持つ文書を、`IMPS-1007` のとおり文書ごと拒むこと。'
// Spec: IMPS-2018
const IMPS_2018_MUST_NOT = '`GRS` は、`documentSettings` の群の不一致を壊れた所に数えないこと'

type Group = Record<string, unknown>

const THIS_BUILD = TEMPLATE.grsJsonVersion as string
const NEWER = minorAfter(THIS_BUILD)
const COLUMN_FROM_THE_FUTURE = 'aColumnNoBuildOfThisToolCanRead'

const rootOf = (document: Document, version: string): Group => {
  const root = JSON.parse(jsonFromDocument(document)) as Group
  root['grsJsonVersion'] = version
  return root
}
const tasksOf = (root: Group): Group[] => (root['scheduleData'] as { tasks: Group[] }).tasks
const firstTaskOf = (root: Group): Group => {
  const first = tasksOf(root)[0]
  if (first === undefined) throw new Error('premise: the document holds no task')
  return first
}
const settingsOf = (root: Group): Group => root['documentSettings'] as Group

const templateRoot = (version: string): Group => {
  const root = structuredClone(TEMPLATE) as unknown as Group
  root['grsJsonVersion'] = version
  return root
}

const parentAndChild = (root: Group): { parent: Group; child: Group } => {
  const tasks = tasksOf(root)
  const parent = tasks.find((one) => tasks.some((other) => other['parentTaskUid'] === one['uid']))
  if (parent === undefined) throw new Error('premise: the template holds no parent task')
  const child = tasks.find((other) => other['parentTaskUid'] === parent['uid'])
  if (child === undefined) throw new Error('premise: the parent has no child')
  return { parent, child }
}

const read = (root: Group) => documentFromJson(JSON.stringify(root), THIS_BUILD)

const titleOf = (built: ShellStage): unknown =>
  (built.loop.document() as unknown as { scheduleData: { project: { title: unknown } } }).scheduleData.project.title

const toldTexts = (built: ShellStage): readonly string[] => built.last().notifications.map((one) => one.text)

const NEWER_REFUSED_TEXT = (): string => reasonWords('RS-64').text.ja

const newerWithUnreadColumn = (): Uint8Array => {
  const root = rootOf(there(), NEWER)
  firstTaskOf(root)[COLUMN_FROM_THE_FUTURE] = 'from a later build'
  return UTF8.encode(JSON.stringify(root))
}

// Spec: FR-360, FR-382
describe('CR-865 the manuscript these cases are driven by', () => {
  it('Given the requirements When FR-360 and FR-382 are read Then their sentences stand word for word', () => {
    for (const clause of [FR_360_MUST, IMPS_1005_MUST_NOT, FR_382_MUST, IMPS_2013_MUST, IMPS_2018_MUST_NOT]) {
      expect(REQUIREMENTS).toContain(unbroken(clause))
    }
  })

  it('Given the requirements When FR-360 is read Then it no longer asks about the unread columns, and RS-64 has words', () => {
    expect(REQUIREMENTS).not.toContain('読めなかった列を具体的に並べた問いで')
    expect(NEWER_REFUSED_TEXT()).not.toBe('')
  })
})

// Spec: FR-360, IMPS-1002, IMPS-1004, IMPS-1005, IMPS-1008
describe('FR-360 -- a newer document opens only when nothing in it goes unread', () => {
  it('Given a newer document with an unknown task column When it is decoded Then it is refused with RS-64 and nothing is offered', () => {
    const root = templateRoot(NEWER)
    firstTaskOf(root)[COLUMN_FROM_THE_FUTURE] = 1
    const decoded = read(root)
    expect(decoded.ok, FR_360_MUST).toBe(false)
    if (decoded.ok) return
    expect(decoded.reason, FR_360_MUST).toBe('RS-64')
    expect(decoded.repair, IMPS_1005_MUST_NOT).toBeUndefined()
  })

  it('Given a newer document whose only unread item is a documentSettings key When it is decoded Then it is refused with RS-64', () => {
    const root = templateRoot(NEWER)
    settingsOf(root)['keyFromALaterVersion'] = 7
    const decoded = read(root)
    expect(decoded.ok, 'IMPS-1004: a dropped settings key is an unread column').toBe(false)
    if (!decoded.ok) expect(decoded.reason).toBe('RS-64')
  })

  it('Given a newer document with nothing unread When it is decoded Then it opens as newer', () => {
    const decoded = read(templateRoot(NEWER))
    expect(decoded.ok, 'IMPS-1002: nothing unread opens').toBe(true)
    if (decoded.ok) expect(decoded.formatVersion).toBe('newerThanKnown')
  })

  it('Given an older document When it is decoded Then it is still refused with RS-91, and nothing is offered', () => {
    const decoded = read(templateRoot(majorBefore(THIS_BUILD)))
    expect(decoded.ok).toBe(false)
    if (decoded.ok) return
    expect(decoded.reason).toBe('RS-91')
    expect(decoded.repair).toBeUndefined()
  })
})

// Spec: FR-360, OP-19, IC-71, IC-72, AM-8, IMPS-2019
describe('FR-360 -- every road refuses a newer document with an unread column', () => {
  it('Given a newer file with an unread column When it is dropped Then the document is unchanged, RS-64 is told, and nothing is asked', async () => {
    const built = await shellStage()
    await built.drop(built.file('newer.json', newerWithUnreadColumn()))
    expect(titleOf(built), FR_360_MUST).toBe('Here')
    expect(toldTexts(built), FR_360_MUST).toContain(NEWER_REFUSED_TEXT())
    expect(built.last().openModal, IMPS_1005_MUST_NOT).toBeNull()
  })

  it('Given a newer file with an unread column When it is opened through the file dialog Then the open chooser is never raised and RS-64 is told', async () => {
    const built = await shellStage()
    await built.open(built.file('newer.json', newerWithUnreadColumn()))
    expect(built.last().openModal?.surface ?? null, 'FR-360: refused before the replace-or-merge choice').not.toBe(OPEN_CHOOSER())
    expect(titleOf(built)).toBe('Here')
    expect(toldTexts(built)).toContain(NEWER_REFUSED_TEXT())
  })

  it('Given a newer document with an unread column When the Agent API is handed it Then importDocument refuses it as grsJsonVersionTooNew', async () => {
    const built = await shellStage()
    const api = installAgentApi({
      ...built.loop.agentApiSeams(),
      writerName: 'cr-865-tester',
      schemaVersion: THIS_BUILD,
    } as never)
    const root = rootOf(there(), NEWER)
    firstTaskOf(root)[COLUMN_FROM_THE_FUTURE] = 1
    const outcome = await api.importDocument({ grsJsonText: JSON.stringify(root) })
    await settle()
    expect(outcome.isAccepted, FR_360_MUST).toBe(false)
    expect(JSON.stringify(outcome), FR_360_MUST).toContain('grsJsonVersionTooNew')
    expect(titleOf(built)).toBe('Here')
  })

  it('Given a same-version document with an unknown task column When the Agent API is handed it Then it is refused whole and nothing is asked', async () => {
    const built = await shellStage()
    const api = installAgentApi({
      ...built.loop.agentApiSeams(),
      writerName: 'cr-865-tester',
      schemaVersion: THIS_BUILD,
    } as never)
    const root = rootOf(there(), THIS_BUILD)
    firstTaskOf(root)[COLUMN_FROM_THE_FUTURE] = 1
    const outcome = await api.importDocument({ grsJsonText: JSON.stringify(root) })
    await settle()
    expect(outcome.isAccepted, 'IMPS-2019: the Agent API is not asked, it is refused').toBe(false)
    expect(built.last().openModal, 'IMPS-2019: no question is raised').toBeNull()
    expect(titleOf(built)).toBe('Here')
  })
})

// Spec: FR-382, IMPS-2012, IMPS-2013, IMPS-2014, IMPS-2015, IMPS-2018
describe('FR-382 -- a same-version document with broken spots is read into a repair, not opened', () => {
  it('Given a same-version document with an unknown task column When it is decoded Then it is not opened, and the repair names the column and drops it', () => {
    const root = templateRoot(THIS_BUILD)
    firstTaskOf(root)[COLUMN_FROM_THE_FUTURE] = 1
    const decoded = read(root)
    expect(decoded.ok, 'IMPS-1316: not opened silently').toBe(false)
    if (decoded.ok) return
    expect(decoded.reason).toBe('RS-25')
    expect(decoded.repair?.unknownColumns, 'IMPS-2014: the column is listed').toEqual([COLUMN_FROM_THE_FUTURE])
    expect(decoded.repair?.brokenTaskUids).toEqual([])
    const tasks = (decoded.repair?.reading.document.scheduleData.tasks ?? []) as unknown as Group[]
    expect(tasks.some((one) => Object.hasOwn(one, COLUMN_FROM_THE_FUTURE)), 'IMPS-2015: the column is dropped').toBe(false)
    expect(tasks.length, 'IMPS-2015: no task goes for an unknown column').toBe(tasksOf(root).length)
  })

  it('Given a same-version document whose parent task holds a wrong-typed value When it is decoded Then the repair names that task for CD-1 and keeps its child for the cascade', () => {
    const root = templateRoot(THIS_BUILD)
    const { parent, child } = parentAndChild(root)
    // Why: CR-949 took percentComplete out of GRS JSON, so the wrong-typed value sits in siblingIndex, an integer.
    parent['siblingIndex'] = 'half'
    const decoded = read(root)
    expect(decoded.ok).toBe(false)
    if (decoded.ok) return
    expect(decoded.repair?.brokenTaskUids, 'IMPS-2012: the task with the wrong-typed value is broken').toEqual([parent['uid']])
    const tasks = decoded.repair?.reading.document.scheduleData.tasks ?? []
    const bare = tasks.find((one) => one.uid === parent['uid'])
    expect(bare?.name, 'IMPS-2014: the broken task keeps its name for the list').toBe(parent['name'])
    expect(tasks.some((one) => one.uid === child['uid']), 'CD-1 drops the child, not the codec (IMPS-936)').toBe(true)
  })

  it('Given a same-version document whose task lacks a required key When it is decoded Then it is refused whole with no repair', () => {
    const root = templateRoot(THIS_BUILD)
    delete firstTaskOf(root)['grs']
    const decoded = read(root)
    expect(decoded.ok).toBe(false)
    if (!decoded.ok) expect(decoded.repair, IMPS_2013_MUST).toBeUndefined()
  })

  it('Given a same-version document whose task uid cannot be read When it is decoded Then it is refused whole with no repair', () => {
    const root = templateRoot(THIS_BUILD)
    firstTaskOf(root)['uid'] = 'not an integer'
    const decoded = read(root)
    expect(decoded.ok).toBe(false)
    if (!decoded.ok) expect(decoded.repair, IMPS_2013_MUST).toBeUndefined()
  })

  it('Given a same-version document with a wrong-typed value outside a task row When it is decoded Then it is refused whole with no repair', () => {
    const root = templateRoot(THIS_BUILD)
    ;((root['scheduleData'] as Group)['project'] as Group)['title'] = 42
    const decoded = read(root)
    expect(decoded.ok).toBe(false)
    if (!decoded.ok) expect(decoded.repair, IMPS_2013_MUST).toBeUndefined()
  })

  it('Given a same-version document with an unknown documentSettings key When it is decoded Then it opens silently as before (OP-6)', () => {
    const root = templateRoot(THIS_BUILD)
    settingsOf(root)['keyFromALaterVersion'] = 7
    const decoded = read(root)
    expect(decoded.ok, IMPS_2018_MUST_NOT).toBe(true)
  })
})

const DIFFERENCE_REVIEW = 'Difference Review Dialog'

type BrokenSpotsModal = {
  readonly surface?: string
  readonly commands?: readonly { readonly icon: string }[]
  readonly unreadColumns?: readonly string[]
  readonly brokenSpots?: { readonly leftOutTaskNames: readonly (string | null)[]; readonly columnsHeading: string } | null
  readonly separateNote?: string
}

const brokenFile = (): { bytes: Uint8Array; parent: Group; child: Group } => {
  const root = templateRoot(THIS_BUILD)
  const { parent, child } = parentAndChild(root)
  const other = tasksOf(root).find((one) => one !== parent && one !== child && one['parentTaskUid'] !== child['uid'])
  if (other === undefined) throw new Error('premise: the template holds a task outside the dropped subtree')
  other[COLUMN_FROM_THE_FUTURE] = 1
  parent['siblingIndex'] = 'half'
  return { bytes: UTF8.encode(JSON.stringify(root)), parent, child }
}

const modalOf = (built: ShellStage): BrokenSpotsModal | null => built.last().openModal as BrokenSpotsModal | null

const taskUidsOf = (built: ShellStage): readonly number[] => (built.loop.document().scheduleData.tasks ?? []).map((one) => one.uid)

// Spec: FR-382, IMPS-2014, IMPS-2015, IMPS-2016, IMPS-2017, IMPS-2020
describe('FR-382 -- opening a same-version file with broken spots asks first, on the Difference Review Dialog', () => {
  it('Given a broken same-version file When it is opened Then U-61 lists the column and the tasks to leave out before the open choice, with Open Anyway and Cancel Import only', async () => {
    const built = await shellStage()
    const { bytes, parent, child } = brokenFile()
    await built.open(built.file('broken.json', bytes))
    const modal = modalOf(built)
    expect(modal?.surface, 'IMPS-2017: asked before the replace-or-merge choice').toBe(DIFFERENCE_REVIEW)
    expect(modal?.unreadColumns, 'IMPS-2014: the unknown column is listed').toEqual([COLUMN_FROM_THE_FUTURE])
    const names = modal?.brokenSpots?.leftOutTaskNames ?? []
    expect(names, 'IMPS-2014: the broken task and its child are named, never only counted').toEqual(
      expect.arrayContaining([parent['name'], child['name']]),
    )
    expect((modal?.commands ?? []).map((one) => one.icon), 'IMPS-2381: open then cancel').toEqual(['IC-170', 'IC-97'])
    expect(modal?.separateNote, 'IMPS-2020: no MG-10 note').toBe('')
    expect(titleOf(built)).toBe('Here')
  })

  it('Given the broken-spots question When Open Anyway is pressed and the document replaces Then the column and the task with its child are gone', async () => {
    const built = await shellStage()
    const { bytes, parent, child } = brokenFile()
    await built.open(built.file('broken.json', bytes))
    await built.press(DIFFERENCE_REVIEW, 'IC-170')
    expect(modalOf(built)?.surface, 'IMPS-2015: the open goes on to the open choice').toBe(OPEN_CHOOSER())
    await built.press(OPEN_CHOOSER(), 'IC-71')
    await settle()
    expect(titleOf(built), 'FR-382: the file opened').not.toBe('Here')
    const uids = taskUidsOf(built)
    expect(uids, 'IMPS-2015: the broken task is dropped').not.toContain(parent['uid'])
    expect(uids, 'IMPS-2015: CD-1 drops its child too').not.toContain(child['uid'])
    const kept = built.loop.document().scheduleData.tasks ?? []
    expect(kept.some((one) => Object.hasOwn(one, COLUMN_FROM_THE_FUTURE)), 'IMPS-2015: the column is dropped').toBe(false)
  })

  it('Given the broken-spots question When Cancel Import is pressed Then the open document is unchanged and nothing is told', async () => {
    const built = await shellStage()
    const told = toldTexts(built).length
    await built.open(built.file('broken.json', brokenFile().bytes))
    await built.press(DIFFERENCE_REVIEW, 'IC-97')
    await settle()
    expect(titleOf(built), 'IMPS-2016: the open document stays').toBe('Here')
    expect(modalOf(built), 'IMPS-2016: no open choice follows').toBeNull()
    expect(toldTexts(built).length, 'IMPS-2016: nothing is told').toBe(told)
  })

  it('Given the broken-spots question When the surface is closed Then it is the same as Cancel Import', async () => {
    const built = await shellStage()
    const told = toldTexts(built).length
    await built.open(built.file('broken.json', brokenFile().bytes))
    await built.press(DIFFERENCE_REVIEW, 'IC-52')
    await settle()
    expect(titleOf(built), 'IMPS-2016: the open document stays').toBe('Here')
    expect(modalOf(built)).toBeNull()
    expect(toldTexts(built).length, 'IMPS-2016: nothing is told').toBe(told)
  })
})
