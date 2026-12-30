// File: cr-851-dateless-copies-unnamed-groups-and-settings-as-held.contract.test: CR-851 spec-only cases: a copy with no plan span, unnamed task groups, and the settings written as the document holds.

import { describe, expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { ScreenRect } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import type { ScreenViewReadings, TaskGroupTitle } from '../../src/adapter/screen-renderer/screen-renderer'
import { taskGroupPanelFromSchedule } from '../../src/adapter/screen-renderer/task-group-panel'
import type { DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import type { Document } from '../../src/entity/document-model/document/document'
import type { ScheduleData, Task, TaskGroup } from '../../src/entity/document-model/schedule/schedule'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { NOT_STORED_LIMITS, emptyHistory } from '../../src/entity/document-model/edit-history/edit-history'
import {
  applyDocumentChange,
  type ChangeAudience,
  type ChangeStep,
  type DocumentHolder,
  type HeldDocument,
} from '../../src/use-case/apply-document-change/apply-document-change'
import { NOT_STORED_ZOOM_BOUNDS } from '../../src/use-case/edit-document/edit-document'
import { emptyScreenSession, type ScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import {
  accepted,
  day,
  edited,
  pj12Fixture,
  pj15Fixture,
  taskNode,
  TEMPLATE_TEXT,
  templateDocument,
  withTaskLeaves,
  writtenText,
} from '../unit/cr-429-mspdi-fixtures'
import { leaf, mspdiText, parseXml, type XmlNode } from '../unit/cr-429-mspdi-schema'
import { specTable } from './spec-table'

type Loose = Record<string, any>

const IMPLEMENTATION = '実装仕様'
const RULE = '規則'

function rowText(table: string, id: string, column: string): string {
  const row = specTable(table).rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table ${table} has no row ${id}`)
  return row.by[column] ?? row.cells.join(' | ')
}

describe('IMPS-907, IMPS-915, IMPS-941, TC-12 -- the rows these cases read', () => {
  it('IMPS-907 still forbids the EX-12 slacks on a copy whose plan cannot be counted', () => {
    const text = rowText('T-641', 'IMPS-907', IMPLEMENTATION)
    expect(text).toContain('予定の長さを数えられないコピー')
    expect(text).toContain('`EX-12` の余裕日数を書かない')
  })

  // Why: CR-949 rewrote EX-12; the four slacks are now listed with the full-width middle dot.
  it('EX-12 still names the four slacks', () => {
    expect(rowText('T-033', 'EX-12', RULE)).toContain('`FreeSlack`・`TotalSlack`・`StartSlack`・`FinishSlack`')
  })

  it('IMPS-915 still shows an unnamed task group with an empty title and copies a name only at the MSPDI import', () => {
    const text = rowText('T-642', 'IMPS-915', IMPLEMENTATION)
    expect(text).toContain('名前を持たないタスクグループの題を空で表示')
    expect(text).toContain('MSPDI をインポートするとき、`GRS` は、作るタスクグループに、代表のタスク（`representativeTaskUid`、インポートした親タスク）の名前を写すこと')
    expect(text).toContain('MSPDI のインポートのほかでは、タスクグループの名前を、代表のタスクの名前から写さない')
  })

  it('IMPS-941 still writes the presentation settings as the document holds them', () => {
    expect(rowText('T-649', 'IMPS-941', IMPLEMENTATION)).toContain('見せ方の群の設定値を、文書が持つ値のとおりにエクスポートする')
  })

  it('TC-12 still gives the on-the-fly task group the placed task and no name', () => {
    const text = rowText('T-239', 'TC-12', RULE)
    expect(text).toContain('代表のタスク（`representativeTaskUid`）を、載せたタスクにする')
    expect(text).toContain('名前を付けない')
  })
})

// Spec: IMPS-907, EX-12, FR-033
// Why: the frozen schema requires start and finish, so no file holds a dateless task; IMPS-907 says only a unit
// case can hold this rule today, so the case builds the dateless source in memory and pastes it.
describe('IMPS-907 -- a copy whose plan span cannot be counted goes out with none of the EX-12 slacks', () => {
  const SLACKS = ['FreeSlack', 'TotalSlack', 'StartSlack', 'FinishSlack']
  const SOURCE_UID = 3

  const slacksOf = (task: XmlNode): readonly string[] => task.children.map((one) => one.name).filter((name) => SLACKS.includes(name))

  const withoutDates = (document: Document, drop: readonly ('start' | 'finish')[]): Document => {
    const tasks = (document.scheduleData.tasks ?? []).map((one) => {
      if (one.uid !== SOURCE_UID) return one
      const copy: Loose = { ...one }
      for (const key of drop) delete copy[key]
      return copy as Task
    })
    return { ...document, scheduleData: { ...document.scheduleData, tasks } }
  }

  const sourceWithFourSlacks = (): Document =>
    accepted(mspdiText(withTaskLeaves(pj15Fixture(), SOURCE_UID, [leaf('StartSlack', 0), leaf('FinishSlack', 0)]))).document

  const pastedCopyOf = (document: Document): XmlNode => {
    const held = new Set((document.scheduleData.tasks ?? []).map((one) => one.uid))
    const pasted = edited(document, { type: 'pasteTasks', sourceTaskUids: [SOURCE_UID] })
    const copy = (pasted.scheduleData.tasks ?? []).find((one) => !held.has(one.uid))
    if (copy === undefined) throw new Error('pasteTasks added no task')
    return taskNode(parseXml(writtenText(pasted)), copy.uid)
  }

  it('the source carries slacks as it came in, so a slack-free copy says something', () => {
    const source = taskNode(parseXml(writtenText(sourceWithFourSlacks())), SOURCE_UID)
    expect(slacksOf(source).length).toBeGreaterThan(0)
  })

  it.each([
    ['no start', ['start'] as const],
    ['no finish', ['finish'] as const],
    ['neither date', ['start', 'finish'] as const],
  ])('a pasted copy with %s goes out with no slack', (_name, drop) => {
    expect(slacksOf(pastedCopyOf(withoutDates(sourceWithFourSlacks(), drop)))).toEqual([])
  })

  it('a pj12 copy with neither date goes out with no slack', () => {
    expect(slacksOf(pastedCopyOf(withoutDates(accepted(mspdiText(pj12Fixture())).document, ['start', 'finish'])))).toEqual([])
  })

  it('control: a dated pasted copy goes out with no slack as well', () => {
    expect(slacksOf(pastedCopyOf(sourceWithFourSlacks()))).toEqual([])
  })
})

// Spec: IMPS-915, FR-058
describe('IMPS-915 -- a task group with no name shows an empty title; only the MSPDI import copies its representative task name', () => {
  const TASK_NAME = 'Design phase'
  const GROUP = 'g1'
  const BOX: ScreenRect = { x: 0, y: 100, width: 400, height: 30 }

  const ROOT: ScreenSession = {
    ...emptyScreenSession,
    screen: { ...emptyScreenSession.screen, screenLanguage: 'ja', helpLanguage: 'ja' },
  }

  const READINGS: ScreenViewReadings = {
    openedFileName: null,
    fileSavedAt: null,
    fileSavedByteLength: null,
    isAgentApiEnabled: false,
    pointer: null,
    pointerRestedMs: 0,
    hintTargetDwellMs: 0,
    commandPaletteAt: { x: 0, y: 0 },
    iconUnderPointer: null,
    themePreference: 'light',
    themeHue: 214,
    selectedTaskGroupIds: [],
    selectedResourceUids: [],
    notifications: [],
    confirmation: null,
    taskGroupBoxes: [{ taskGroupId: GROUP, box: BOX }],
    scrollExtent: { contentWidth: 0, contentHeight: 0, visibleHeight: 0 },
  } as unknown as ScreenViewReadings

  const scheduleWith = (group: TaskGroup): ScheduleData =>
    ({
      scheduleDataTimeZone: { utcOffset: '+00:00' },
      highestIssuedUid: 7,
      project: {},
      tasks: [{ uid: 7, name: TASK_NAME, start: day(6), finish: day(10), grs: { taskGroupId: GROUP } }],
      taskGroups: [group],
    }) as unknown as ScheduleData

  const titleOf = (group: TaskGroup): TaskGroupTitle => {
    const panel = taskGroupPanelFromSchedule(scheduleWith(group), {} as DocumentSettings, emptySelection(), ROOT, READINGS)
    const title = [...panel.pinnedTitles, ...panel.titles].find((one) => one.taskGroupId === GROUP)
    if (title === undefined) throw new Error('the task group was given no title')
    return title
  }

  it('an unnamed task group standing for a named task shows an empty title', () => {
    const title = titleOf({ id: GROUP, representativeTaskUid: 7 } as TaskGroup)
    expect(title.label ?? '').toBe('')
    expect(title.wholeLabel ?? '').toBe('')
  })

  it('an unnamed task group standing for no task shows an empty title', () => {
    const title = titleOf({ id: GROUP } as TaskGroup)
    expect(title.label ?? '').toBe('')
  })

  it('control: a named task group shows its own name, not the task`s', () => {
    const title = titleOf({ id: GROUP, name: 'Phase A', representativeTaskUid: 7 } as TaskGroup)
    expect(title.wholeLabel).toBe('Phase A')
  })

  it('an MSPDI file read names each task group after its parent task', () => {
    const schedule = accepted(mspdiText(pj12Fixture())).document.scheduleData
    const taskNames = new Map((schedule.tasks ?? []).map((one) => [one.uid, one.name]))
    const groups = schedule.taskGroups ?? []
    expect(groups.length).toBeGreaterThan(0)
    for (const group of groups) {
      const representative = group.representativeTaskUid === undefined ? undefined : taskNames.get(group.representativeTaskUid)
      expect({ id: group.id, name: group.name }).toEqual({ id: group.id, name: representative === '' ? undefined : representative })
    }
    expect(groups.map((one) => one.name)).toContain('Deck')
  })

  it('the written GRS JSON of that file holds the copied task group name', () => {
    const written = JSON.parse(jsonFromDocument(accepted(mspdiText(pj12Fixture())).document)) as Loose
    const groups = (written['scheduleData']['taskGroups'] ?? []) as Loose[]
    expect(groups.length).toBeGreaterThan(0)
    expect(groups.map((one) => one['name'])).toContain('Deck')
  })
})

// Spec: TC-12, TC-3, CM-6
describe('TC-12 -- a task group made on the fly stands for the placed task and has no name', () => {
  const FRESH = '00000000-0000-4000-8000-00000000c012'

  const drawnBelow = (): { readonly document: Document; readonly uid: number } => {
    const start = templateDocument()
    const held = new Set((start.scheduleData.tasks ?? []).map((one) => one.uid))
    const document = edited(start, { type: 'createTask', taskShape: 'rectangle', start: day(6), finish: day(10), taskGroupId: FRESH })
    const task = (document.scheduleData.tasks ?? []).find((one) => !held.has(one.uid))
    if (task === undefined) throw new Error('createTask added no task')
    return { document, uid: task.uid }
  }

  const freshGroupOf = (document: Document): TaskGroup => {
    const group = (document.scheduleData.taskGroups ?? []).find((one) => one.id === FRESH)
    if (group === undefined) throw new Error('no task group was made on the fly')
    return group
  }

  it('the template does not hold the id the case draws into', () => {
    expect((templateDocument().scheduleData.taskGroups ?? []).some((one) => one.id === FRESH)).toBe(false)
  })

  it('the new task lands in the new task group', () => {
    const { document, uid } = drawnBelow()
    expect((document.scheduleData.tasks ?? []).find((one) => one.uid === uid)?.grs.taskGroupId).toBe(FRESH)
  })

  it('the new task group`s representative task is the placed task', () => {
    const { document, uid } = drawnBelow()
    expect(freshGroupOf(document).representativeTaskUid).toBe(uid)
  })

  it('the new task group has no name', () => {
    const { document } = drawnBelow()
    expect('name' in freshGroupOf(document)).toBe(false)
  })

  it('naming the placed task afterwards gives the task group no name', () => {
    const { document, uid } = drawnBelow()
    const renamed = edited(document, { type: 'editTask', taskUid: uid, set: { name: 'Pour the deck' } })
    expect('name' in freshGroupOf(renamed)).toBe(false)
  })

  it('the written GRS JSON holds the new task group with its representative task and no name', () => {
    const { document, uid } = drawnBelow()
    const written = JSON.parse(jsonFromDocument(document)) as Loose
    const group = ((written['scheduleData']['taskGroups'] ?? []) as Loose[]).find((one) => one['id'] === FRESH)
    expect(group?.['representativeTaskUid']).toBe(uid)
    expect(group !== undefined && 'name' in group).toBe(false)
  })
})

// Spec: CM-111
/** @purity non-pure */
function settingsEdited(document: Document, set: Loose): Document {
  let held: HeldDocument = { document, history: emptyHistory<ChangeStep>() }
  const holder: DocumentHolder = { read: () => held, replace: (next) => void (held = next) }
  const audience: ChangeAudience = { deliver: () => {} }
  const bytes = Buffer.byteLength(JSON.stringify(document), 'utf8')
  const outcome = applyDocumentChange(
    {
      defaultTaskGroupName: 'fixture default task group name',
      newTaskGroupId: '00000000-0000-4000-8000-0000000000f1',
      expectedStamp: document.documentStamp,
      commands: [{ type: 'editDocumentSettings', set }] as never,
      moment: { isGestureInFlight: false, isEditingInPlace: false, isQuestionAsked: false, isDeliveringNotices: false },
      historyLimits: { maxSteps: NOT_STORED_LIMITS['S-94'], maxTotalSizeBytes: bytes * (NOT_STORED_LIMITS['S-94'] + 4) },
      settingsLimits: { zoomMin: NOT_STORED_ZOOM_BOUNDS['S-97'], zoomMax: NOT_STORED_ZOOM_BOUNDS['S-98'], taskGroupLanesWidthWithoutTaskGroupPanel: 982 },
      editedBy: 'the case',
      updatedAt: '2026-11-29T00:00:09Z',
    } as never,
    holder,
    audience,
  )
  if (!outcome.ok) throw new Error(`the edit was refused: ${JSON.stringify(outcome.refusal)}`)
  return outcome.document
}

// Spec: IMPS-941, FR-024
describe('IMPS-941 -- the presentation settings are written as the document holds them', () => {
  const parsedTemplate = (): Loose => JSON.parse(TEMPLATE_TEXT) as Loose

  const roundTrip = (file: Loose): Loose => {
    const read = documentFromJson(JSON.stringify(file))
    if (!read.ok) throw new Error(`the file was refused: ${JSON.stringify(read).slice(0, 400)}`)
    return JSON.parse(jsonFromDocument(read.document)) as Loose
  }

  it('the template`s settings, all at their defaults, are written back key for key', () => {
    const file = parsedTemplate()
    expect(roundTrip(file)['documentSettings']).toEqual(file['documentSettings'])
  })

  it('absent keys stay absent and held values stay as held, defaults included', () => {
    const file = parsedTemplate()
    const settings = file['documentSettings'] as Loose
    delete settings['isTimeOfDayVisible']
    delete settings['verticalZoom']
    delete settings['scheduleCanvasElements']['isPlanBarVisible']
    delete settings['scheduleCanvasElements']['isDependencyLineVisible']
    settings['themeHue'] = 'green'
    settings['dayWidthPx'] = 7.5
    settings['displayScaleRatio'] = 1
    const written = roundTrip(file)['documentSettings'] as Loose
    expect(written).toEqual(settings)
    expect('isTimeOfDayVisible' in written).toBe(false)
    expect('verticalZoom' in written).toBe(false)
    expect('isPlanBarVisible' in written['scheduleCanvasElements']).toBe(false)
  })

  it('a document holding one setting writes that one setting only', () => {
    const file = parsedTemplate()
    file['documentSettings'] = { themeHue: 'orange' }
    expect(roundTrip(file)['documentSettings']).toEqual({ themeHue: 'orange' })
  })

  it('a document holding no settings writes no setting key', () => {
    const file = parsedTemplate()
    delete file['documentSettings']
    const written = roundTrip(file)['documentSettings'] as Loose | undefined
    expect(Object.keys(written ?? {})).toEqual([])
  })

  it('an edit of one setting writes that key and leaves the absent keys absent', () => {
    const file = parsedTemplate()
    file['documentSettings'] = { themeHue: 'orange' }
    const read = documentFromJson(JSON.stringify(file))
    if (!read.ok) throw new Error('the file was refused')
    const changed = settingsEdited(read.document, { isThemeMonochrome: true })
    expect((changed.documentSettings as Loose)['isThemeMonochrome']).toBe(true)
    expect((JSON.parse(jsonFromDocument(changed)) as Loose)['documentSettings']).toEqual({ themeHue: 'orange', isThemeMonochrome: true })
  })
})
