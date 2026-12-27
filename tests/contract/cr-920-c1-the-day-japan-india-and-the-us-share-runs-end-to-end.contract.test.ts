// CR-920 C1 end to end (IMPS-764, IMPS-2110, MG-15): one moment written in three time zones lands as one value in the open document.

import { afterEach, describe, expect, it, vi } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import type { Document } from '../../src/entity/document-model/document/document'
import { blankTaskStyle, type Task } from '../../src/entity/document-model/schedule/schedule'
import {
  HERE_TASK_GROUP,
  THERE_TASK_GROUP,
  keyOfRow,
  TEMPLATE_TEXT,
  jsonBytes,
  oneTaskGroupDocument,
  OPEN_CHOOSER,
  closeImportReport,
  settle,
  shellStage,
  type ShellStage,
} from './cr-610-file-flow-stage'
import { mspdiTask, mspdiText } from '../unit/cr-646-stage'

const SCHEMA_VERSION = (JSON.parse(TEMPLATE_TEXT) as { grsJsonVersion: string }).grsJsonVersion

/** @purity pure */
function documentIn(utcOffset: string, title: string, tasks: readonly Partial<Task>[], group = HERE_TASK_GROUP): Document {
  const base = oneTaskGroupDocument(title, group, 1)
  const held = (base.scheduleData.tasks ?? [])[0] as Task
  const rows = tasks.map((one, index) => ({
    ...held, uid: index + 1, siblingIndex: index, ...one, grs: { ...held.grs, style: blankTaskStyle(one.milestone === true) },
  }))
  return { ...base, scheduleData: { ...base.scheduleData, scheduleDataTimeZone: { utcOffset }, tasks: rows, highestIssuedUid: 100 } } as Document
}

const japan = (): Document => documentIn('+09:00', 'Japan plan', [{ name: 'Fix', start: '2027-01-13T09:00:00', finish: '2027-01-15T18:00:00' }])

/** @purity non-pure */
function agentOf(built: ShellStage) {
  return installAgentApi({ ...built.loop.agentApiSeams(), writerName: 'cr-920-agent', schemaVersion: SCHEMA_VERSION } as never)
}

const taskNamed = (built: ShellStage, name: string): Task | undefined => built.loop.document().scheduleData.tasks?.find((one) => one.name === name)

const toldTexts = (built: ShellStage): string => {
  const view = built.last()
  const lines: string[] = view.notices.map((one) => [one.text, ...one.nextSteps].join('\n'))
  const walk = (value: unknown): void => {
    if (value === null || typeof value !== 'object') return
    const row = value as Record<string, unknown>
    if (Array.isArray(row['reportLines'])) for (const line of row['reportLines'] as { text: string; nextStep: string }[]) lines.push(line.text, line.nextStep)
    for (const inner of Object.values(row)) walk(inner)
  }
  walk(view)
  return lines.join('\n')
}

// Spec: IC-71, IC-72, IC-73
/** @purity non-pure */
async function takenIn(built: ShellStage, name: string, bytes: Uint8Array, entry: 'IC-71' | 'IC-72' | 'IC-73'): Promise<string> {
  await built.open(built.file(name, bytes))
  await built.press(OPEN_CHOOSER(), entry)
  if (built.last().confirmation !== null) await built.answer('proceed')
  const told = toldTexts(built)
  await closeImportReport(built)
  expect(built.last().openModal, `precondition: ${entry} did not land ${name}`).toBeNull()
  return told
}

const replacedBy = (built: ShellStage, name: string, bytes: Uint8Array): Promise<string> => takenIn(built, name, bytes, 'IC-71')

// Why: the shell speaks Japanese; RS-112 and RS-113 both name the time zone of the document they converted to.
const CONVERTED_WORDS = /文書のタイムゾーン（UTC[+-]\d{2}:\d{2}）の時刻に直/

describe('IMPS-764 through the Agent API: the AI in India writes Fix, and the document in Japan holds it in its own time', () => {
  it('editTask 09:00:00.250+05:30 lands at 12:30, Undo brings 09:00 back and Redo brings 12:30 again', async () => {
    const built = await shellStage({ document: japan() })
    const api = agentOf(built)
    const before = api.readStamp()
    const edited = api.applyCommands({ expectedStamp: before, commands: [{ type: 'editTask', taskUid: 1, set: { start: '2027-01-13T09:00:00.250+05:30' } }] } as never)
    expect(edited.isAccepted).toBe(true)
    expect(taskNamed(built, 'Fix')?.start).toBe('2027-01-13T12:30:00')
    expect(api.undoEdit(api.readStamp()).isAccepted).toBe(true)
    expect(taskNamed(built, 'Fix')?.start).toBe('2027-01-13T09:00:00')
    expect(api.redoEdit(api.readStamp()).isAccepted).toBe(true)
    expect(taskNamed(built, 'Fix')?.start).toBe('2027-01-13T12:30:00')
  })

  it('createTask Fix 09:00 to 18:00 at +05:30 lands 12:30 to 21:30, and the saved file opens again with nothing to convert', async () => {
    const built = await shellStage({ document: documentIn('+09:00', 'Japan plan', [{ name: 'Integration Test' }]) })
    const api = agentOf(built)
    const created = api.applyCommands({
      expectedStamp: api.readStamp(),
      commands: [{ type: 'createTask', taskShape: 'rectangle', start: '2027-01-13T09:00:00+05:30', finish: '2027-01-13T18:00:00+05:30', taskGroupId: HERE_TASK_GROUP }],
    } as never) as unknown as { readonly isAccepted: boolean; readonly createdUids: readonly number[] }
    expect(created.isAccepted, JSON.stringify(created)).toBe(true)
    const uid = created.createdUids[0]
    api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'editTask', taskUid: uid, set: { name: 'Fix' } }] } as never)
    const made = taskNamed(built, 'Fix')
    expect([made?.start, made?.finish]).toEqual(['2027-01-13T12:30:00', '2027-01-13T21:30:00'])

    const target = built.file('saved.json', new Uint8Array())
    built.browser.toSave.push(target)
    await built.save()
    const scheduleText = JSON.stringify((JSON.parse(new TextDecoder().decode(target.bytes())) as { scheduleData?: unknown }).scheduleData)
    expect(scheduleText, 'EX-4: a written value carries no offset').not.toMatch(/T\d{2}:\d{2}:\d{2}(?:\.\d+|Z|[+-]\d{2}:\d{2})"/)
    const again = await shellStage({ document: japan() })
    const told = await replacedBy(again, 'saved.json', target.bytes())
    const back = taskNamed(again, 'Fix')
    expect([back?.start, back?.finish]).toEqual(['2027-01-13T12:30:00', '2027-01-13T21:30:00'])
    expect(told).not.toMatch(CONVERTED_WORDS)
  })
})

describe('IMPS-764: the same moment through every entrance gives the one value', () => {
  const MOMENT = '2027-01-13T02:00:00'
  afterEach(() => vi.restoreAllMocks())

  it('an MSPDI opened with -08:00 on a machine in UTC+09:00 holds 02:00', async () => {
    // Why: an opened MSPDI takes the system time zone (FR-156, IMPS-745).
    vi.spyOn(Date.prototype, 'getTimezoneOffset').mockReturnValue(-540)
    const built = await shellStage({ document: japan() })
    const xml = mspdiText({ tasks: mspdiTask(12, '2027-01-12T09:00:00-08:00', '2027-01-15T18:00:00') })
    expect(await replacedBy(built, 'us.xml', new TextEncoder().encode(xml))).toMatch(CONVERTED_WORDS)
    expect(built.loop.document().scheduleData.tasks?.find((one) => one.uid === 12)?.start).toBe(MOMENT)
  })

  it('a GRS JSON opened with -08:00, and an AI editTask with Z and with +05:30, all hold 02:00 in Japan', async () => {
    const opened = await shellStage({ document: japan() })
    const file = documentIn('+09:00', 'US plan', [{ name: 'Fix', start: '2027-01-12T09:00:00-08:00', finish: '2027-01-15T18:00:00' }])
    expect(await replacedBy(opened, 'us.json', jsonBytes(file))).toMatch(CONVERTED_WORDS)
    expect(taskNamed(opened, 'Fix')?.start).toBe(MOMENT)

    for (const start of ['2027-01-12T17:00:00Z', '2027-01-12T22:30:00+05:30']) {
      const built = await shellStage({ document: japan() })
      const api = agentOf(built)
      api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'editTask', taskUid: 1, set: { start } }] } as never)
      expect(taskNamed(built, 'Fix')?.start, start).toBe(MOMENT)
    }
  })

  it('a GRS JSON the AI hands over with importDocument, taken in by the person, holds 02:00 too', async () => {
    const built = await shellStage({ document: japan() })
    const api = agentOf(built)
    const file = documentIn('+09:00', 'US plan', [{ name: 'Fix', start: '2027-01-12T09:00:00-08:00', finish: '2027-01-15T18:00:00' }])
    const asked = api.importDocument({ text: new TextDecoder().decode(jsonBytes(file)) } as never)
    await settle()
    await built.press(OPEN_CHOOSER(), 'IC-71')
    if (built.last().confirmation !== null) await built.answer('proceed')
    await asked
    expect(toldTexts(built)).toMatch(CONVERTED_WORDS)
    await closeImportReport(built)
    expect(taskNamed(built, 'Fix')?.start).toBe(MOMENT)
  })

  it('the document the Agent API reads back holds the converted value with no offset', async () => {
    const built = await shellStage({ document: japan() })
    const api = agentOf(built)
    api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'editTask', taskUid: 1, set: { start: '2027-01-12T17:00:00Z' } }] } as never)
    expect(api.readDocument(false, [], []).scheduleData.tasks?.find((one) => one.uid === 1)?.start).toBe(MOMENT)
  })
})

// Why: a document made apart, in its real shape: its own project name and creation, and the start date the template writes.
// Since CR-924 a merge keeps the open document's profile (MG-4) and tells the name with RS-115.
/** @purity pure */
function madeApart(document: Document, name: string): Document {
  const project = { ...document.scheduleData.project, name, creationDate: '2026-12-20T08:00:00' }
  return { ...document, scheduleData: { ...document.scheduleData, project } }
}

// Why: the US team writes its results in its own time (UTC-08:00), with no offset on any value.
const usFile = (tasks: readonly Partial<Task>[]): Document => madeApart(documentIn('-08:00', 'US results', tasks, THERE_TASK_GROUP), 'US results')

const usResults = (): Document => usFile([
  { uid: 11, name: 'Integration Test', start: '2027-01-12T09:00:00', finish: '2027-01-12T17:00:00' },
  { uid: 12, name: 'Bug found', start: '2027-01-12T15:00:00', finish: '2027-01-12T15:00:00', milestone: true },
])

const RS_113_JA = '取り込んだ文書の時刻を、UTC-08:00 から、開いている文書のタイムゾーン（UTC+09:00）の時刻に直しました'
const RS_115_NAME_JA = '取り込んだ文書と値が違っていた プロジェクト名 は、開いている文書の値のままにしました'
const UNDO = keyOfRow('SK-6')

describe('MG-15 end to end: the US results merged into the Japan plan land in Japan time', () => {
  it('Integration Test 09:00 to 17:00 lands 02:00 to 10:00 the next day, Bug found 15:00 lands 08:00, and RS-113 tells both zones', async () => {
    const built = await shellStage({ document: japan() })
    const told = await takenIn(built, 'us-results.json', jsonBytes(usResults()), 'IC-72')
    const test = taskNamed(built, 'Integration Test')
    expect([test?.start, test?.finish]).toEqual(['2027-01-13T02:00:00', '2027-01-13T10:00:00'])
    expect(taskNamed(built, 'Bug found')?.start).toBe('2027-01-13T08:00:00')
    expect(taskNamed(built, 'Fix')?.start, 'the current document is not converted').toBe('2027-01-13T09:00:00')
    expect(told).toContain(RS_113_JA)
    expect(told, 'no value had an offset or a fraction, so RS-112 counts none').not.toContain('時差か小数秒の付いた日時')
    expect(built.loop.document().scheduleData.project?.name, 'MG-4: the open document keeps its name').toBe(japan().scheduleData.project?.name)
    expect(told, 'MG-4: the name differed, the start date was the same day and the creation is not told').toContain(RS_115_NAME_JA)
  })

  it('Undo takes the merge back, converted values and all, in one step', async () => {
    const built = await shellStage({ document: japan() })
    await takenIn(built, 'us-results.json', jsonBytes(usResults()), 'IC-72')
    await built.key(UNDO)
    expect(taskNamed(built, 'Integration Test')).toBeUndefined()
    expect(taskNamed(built, 'Fix')?.start).toBe('2027-01-13T09:00:00')
  })

  it('a value with an offset converts once from its offset, and RS-112 counts it while RS-113 tells the rest', async () => {
    const built = await shellStage({ document: japan() })
    const file = usFile([{ uid: 11, name: 'Integration Test', start: '2027-01-12T09:00:00+05:30', finish: '2027-01-12T17:00:00' }])
    const told = await takenIn(built, 'us-results.json', jsonBytes(file), 'IC-72')
    const test = taskNamed(built, 'Integration Test')
    expect([test?.start, test?.finish]).toEqual(['2027-01-12T12:30:00', '2027-01-13T10:00:00'])
    expect(told).toContain('時差か小数秒の付いた日時 1 個を、文書のタイムゾーン（UTC+09:00）の時刻に直しました')
    expect(told).toContain(RS_113_JA)
  })

  it('the merged plan saved and opened again tells neither RS-112 nor RS-113', async () => {
    const built = await shellStage({ document: japan() })
    await takenIn(built, 'us-results.json', jsonBytes(usResults()), 'IC-72')
    const target = built.file('merged.json', new Uint8Array())
    built.browser.toSave.push(target)
    await built.save()
    const again = await shellStage({ document: japan() })
    const told = await replacedBy(again, 'merged.json', target.bytes())
    expect(taskNamed(again, 'Integration Test')?.start).toBe('2027-01-13T02:00:00')
    expect(told).not.toMatch(CONVERTED_WORDS)
  })
})

describe('MG-15 end to end: the US plan overlaid as the baseline lands in Japan time', () => {
  it('the baseline of Fix planned 09:00 to 17:00 in the US starts at 02:00 the next day in Japan, and RS-113 is told', async () => {
    const built = await shellStage({ document: japan() })
    const usPlan = usFile([{ uid: 1, name: 'Fix', start: '2027-01-12T09:00:00', finish: '2027-01-12T17:00:00' }])
    const told = await takenIn(built, 'us-plan.json', jsonBytes(usPlan), 'IC-73')
    const baseline = built.loop.document().scheduleData.baselineTasks?.find((one) => one.uid === 1)
    expect([baseline?.start, baseline?.finish]).toEqual(['2027-01-13T02:00:00', '2027-01-13T10:00:00'])
    expect(taskNamed(built, 'Fix')?.start, 'the plan itself is not touched').toBe('2027-01-13T09:00:00')
    expect(told).toContain(RS_113_JA)
  })
})

describe('MG-15 for MSPDI: a merged MSPDI holds no time zone, so its values read in the current document', () => {
  it('in a UTC+05:30 document on a PC in UTC+09:00, A at 09:00 stays 09:00 and B at 09:00+09:00 lands 05:30, with RS-112 1 and no RS-113', async () => {
    vi.spyOn(Date.prototype, 'getTimezoneOffset').mockReturnValue(-540)
    try {
      const built = await shellStage({ document: documentIn('+05:30', 'India plan', [{ name: 'Fix', start: '2027-01-13T09:00:00', finish: '2027-01-15T18:00:00' }]) })
      // Why: the MSPDI keeps its own Name and StartDate; since CR-924 the merge lands keeping the open document's (MG-4).
      const xml = mspdiText({ tasks: mspdiTask(31, '2027-01-04T09:00:00', '2027-01-04T17:00:00') + mspdiTask(32, '2027-01-04T09:00:00+09:00', '2027-01-04T17:00:00') })
      const told = await takenIn(built, 'master.xml', new TextEncoder().encode(xml), 'IC-72')
      const startOf = (uid: number) => built.loop.document().scheduleData.tasks?.find((one) => one.name === `M${uid}`)?.start
      expect([startOf(31), startOf(32)]).toEqual(['2027-01-04T09:00:00', '2027-01-04T05:30:00'])
      expect(told).toContain('時差か小数秒の付いた日時 1 個を、文書のタイムゾーン（UTC+05:30）の時刻に直しました')
      expect(told).not.toContain('取り込んだ文書の時刻を')
      expect(told, 'MG-4: the MSPDI Name and StartDate differ, and the open document keeps its own').toMatch(/取り込んだ文書と値が違っていた プロジェクト名、プロジェクト開始 は/)
    } finally {
      vi.restoreAllMocks()
    }
  })
})

const COMMENT = 'c9200000-0000-4000-8000-000000000001'
const HIGHLIGHT = 'c9200000-0000-4000-8000-0000000000a1'
const THEME = { type: 'theme' } as const

describe('IMPS-2110 with MG-15: a US document with offsets merged into Japan converts each value once and counts it once', () => {
  it('Integration Test runs 02:00 to 10:00, Report starts 13:30, the Highlight Box keeps its day, the Leader Target lands 08:00', async () => {
    const built = await shellStage({ document: japan() })
    const base = usFile([
      { uid: 11, name: 'Integration Test', start: '2027-01-12T09:00:00', finish: '2027-01-12T17:00:00-08:00' },
      { uid: 12, name: 'Report', start: '2027-01-12T10:00:00+05:30', finish: '2027-01-14T17:00:00' },
    ])
    const file = {
      ...base,
      scheduleData: {
        ...base.scheduleData,
        commentBoxes: [{
          id: COMMENT, text: 'Waiting', style: { fill: { color: THEME }, font: { color: THEME, sizePx: 12 } },
          leaderTarget: { type: 'freePoint', dateTime: '2027-01-12T15:00:00', taskGroupId: THERE_TASK_GROUP, taskGroupTopOffsetPercent: 50 },
          bodyOffsetPx: { dx: 10, dy: -10 },
        }],
        highlightBoxes: [{
          id: HIGHLIGHT, style: { fill: { color: THEME, opacityPercent: 50 } }, firstDay: '2027-01-12', lastDay: '2027-01-14',
          firstTaskGroupId: THERE_TASK_GROUP, lastTaskGroupId: THERE_TASK_GROUP,
        }],
      },
    } as Document
    const told = await takenIn(built, 'us-results.json', jsonBytes(file), 'IC-72')
    const test = taskNamed(built, 'Integration Test')
    expect([test?.start, test?.finish]).toEqual(['2027-01-13T02:00:00', '2027-01-13T10:00:00'])
    expect(taskNamed(built, 'Report')?.start).toBe('2027-01-12T13:30:00')
    const held = built.loop.document().scheduleData
    expect(held.highlightBoxes?.find((one) => one.id === HIGHLIGHT)?.firstDay).toBe('2027-01-12')
    const leader = held.commentBoxes?.find((one) => one.id === COMMENT)?.leaderTarget
    expect(leader?.type === 'freePoint' ? leader.dateTime : null).toBe('2027-01-13T08:00:00')
    expect(told.split('時差か小数秒の付いた日時 2 個を').length - 1, 'RS-112 once, counting 2').toBe(1)
    expect(told.split(RS_113_JA).length - 1, 'RS-113 once').toBe(1)
  })
})

describe('IMPS-764 with IMPS-2110: a Highlight Box day with an offset opens with the offset dropped, keeping its day', () => {
  it('firstDay 2027-01-18-08:00 and lastDay 2027-01-19Z open as 2027-01-18 and 2027-01-19, and RS-112 counts 2 from the First Day', async () => {
    const built = await shellStage({ document: japan() })
    const base = japan()
    const file = {
      ...base,
      scheduleData: {
        ...base.scheduleData,
        highlightBoxes: [{
          id: HIGHLIGHT, style: { fill: { color: THEME, opacityPercent: 50 } }, firstDay: '2027-01-18-08:00', lastDay: '2027-01-19Z',
          firstTaskGroupId: HERE_TASK_GROUP, lastTaskGroupId: HERE_TASK_GROUP,
        }],
      },
    } as Document
    const told = await replacedBy(built, 'days.json', jsonBytes(file))
    const box = built.loop.document().scheduleData.highlightBoxes?.find((one) => one.id === HIGHLIGHT)
    expect([box?.firstDay, box?.lastDay]).toEqual(['2027-01-18', '2027-01-19'])
    expect(told).toContain('時差か小数秒の付いた日時 2 個を')
    expect(told).toContain('2027-01-18-08:00 → 2027-01-18')
  })
})

describe('IMPS-764: a settings day and a Column Filter day with an offset open with the offset dropped, uncounted', () => {
  it('fitDayRange, scrollPosition.leftEdgeDay and the search window filter keep their days, and RS-112 counts only the task start', async () => {
    const built = await shellStage({ document: japan() })
    const base = japan()
    const file = {
      ...base,
      scheduleData: { ...base.scheduleData, tasks: base.scheduleData.tasks?.map((one) => ({ ...one, start: '2027-01-13T09:00:00+09:00' })) },
      documentSettings: {
        ...base.documentSettings,
        fitDayRange: { type: 'fixed', firstDay: '2027-01-18-08:00', lastDay: '2027-01-31Z' },
        scrollPosition: { type: 'fixed', leftEdgeDay: '2027-01-20+05:30', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: HERE_TASK_GROUP, topEdgeTaskGroupOffsetPercent: 0 },
        tableWindows: { searchWindow: { columnFilters: [{ type: 'dateRange', column: 'start', firstDay: '2027-01-18-08:00', lastDay: '2027-01-19Z' }] } },
      },
    } as unknown as Document
    const told = await replacedBy(built, 'settings-days.json', jsonBytes(file))
    const settings = built.loop.document().documentSettings
    expect(settings?.fitDayRange).toEqual({ type: 'fixed', firstDay: '2027-01-18', lastDay: '2027-01-31' })
    expect(settings?.scrollPosition?.type === 'fixed' ? settings.scrollPosition.leftEdgeDay : null).toBe('2027-01-20')
    const filter = settings?.tableWindows?.searchWindow?.columnFilters?.[0]
    expect(filter?.type === 'dateRange' ? [filter.firstDay, filter.lastDay] : null).toEqual(['2027-01-18', '2027-01-19'])
    expect(told).toContain('時差か小数秒の付いた日時 1 個を')
  })
})

describe('MG-15: a merge whose values all carry offsets converts them from their offsets and tells no RS-113', () => {
  // Why: in the real shape the project's startDate and creationDate are date-times too, so they carry the US offset as well.
  it('Probe +05:30 runs 12:30 to 20:30 in Japan, RS-112 counts 4 with the project dates and RS-113 is not listed', async () => {
    const built = await shellStage({ document: japan() })
    const base = usFile([{ uid: 11, name: 'Probe', start: '2027-01-12T09:00:00+05:30', finish: '2027-01-12T17:00:00+05:30' }])
    const project = base.scheduleData.project ?? {}
    const offsetOf = (value: string | undefined): string | undefined => (value === undefined ? undefined : `${value}-08:00`)
    const file = { ...base, scheduleData: { ...base.scheduleData, project: { ...project, startDate: offsetOf(project.startDate), creationDate: offsetOf(project.creationDate) } } } as Document
    expect([project.startDate, project.creationDate].every((one) => one !== undefined), 'premise: the project writes both dates').toBe(true)
    const told = await takenIn(built, 'probe.json', jsonBytes(file), 'IC-72')
    const probe = taskNamed(built, 'Probe')
    expect([probe?.start, probe?.finish]).toEqual(['2027-01-12T12:30:00', '2027-01-12T20:30:00'])
    expect(told).toContain('時差か小数秒の付いた日時 4 個を')
    expect(told).not.toContain('取り込んだ文書の時刻を')
  })
})

describe('IMPS-764: a conversion crosses a day, a month and a year', () => {
  it.each([
    ['+09:00', '2026-12-31T20:00:00-08:00', '2027-01-01T13:00:00'],
    ['+09:00', '2027-01-31T23:00:00Z', '2027-02-01T08:00:00'],
    ['-08:00', '2027-03-01T05:00:00+09:00', '2027-02-28T12:00:00'],
    ['+05:30', '2027-01-04T09:00:00+05:45', '2027-01-04T08:45:00'],
    ['+09:00', '2027-01-04T09:00:00-00:00', '2027-01-04T18:00:00'],
  ])('a GRS JSON of UTC%s opened with Close starting %s starts %s', async (zone, value, converted) => {
    const built = await shellStage({ document: documentIn(zone, 'Held', [{ name: 'Kept' }]) })
    const file = documentIn(zone, 'Close plan', [{ name: 'Close', start: value, finish: '2027-03-31T18:00:00' }])
    await replacedBy(built, 'close.json', jsonBytes(file))
    expect(taskNamed(built, 'Close')?.start).toBe(converted)
  })
})

describe('IMPS-764 with FR-341: a converted value is judged where it lands', () => {
  const droppedNames = (built: ShellStage): readonly unknown[] => {
    const found: unknown[] = []
    const walk = (value: unknown): void => {
      if (value === null || typeof value !== 'object') return
      const row = value as Record<string, unknown>
      if (Array.isArray(row['droppedTaskNames'])) found.push(...row['droppedTaskNames'])
      for (const inner of Object.values(row)) walk(inner)
    }
    walk(built.last())
    return found
  }

  it('Old, converted out of the accepted range, drops under RS-50 uncounted; Edge, converted into it, opens at 1984-01-01 00:00', async () => {
    const built = await shellStage({ document: documentIn('-08:00', 'Held', [{ name: 'Kept' }]) })
    const file = documentIn('-08:00', 'Range plan', [
      { name: 'Old', start: '1984-01-01T05:00:00+09:00', finish: '1984-02-01T17:00:00' },
      { name: 'Edge', start: '1983-12-31T23:00:00-09:00', finish: '1984-02-01T17:00:00' },
    ])
    await built.open(built.file('range.json', jsonBytes(file)))
    await built.press(OPEN_CHOOSER(), 'IC-71')
    if (built.last().confirmation !== null) await built.answer('proceed')
    expect(droppedNames(built)).toContain('Old')
    const told = toldTexts(built)
    await closeImportReport(built)
    expect(taskNamed(built, 'Old')).toBeUndefined()
    expect(taskNamed(built, 'Edge')?.start).toBe('1984-01-01T00:00:00')
    expect(told).toContain('時差か小数秒の付いた日時 1 個を')
  })

  it('Swap, whose converted start falls after its finish, refuses the file for IV-10 and leaves the open document as it was', async () => {
    const zoned = documentIn('+09:00', 'Swap plan', [{ name: 'Swap', start: '2027-01-12T09:00:00-08:00', finish: '2027-01-12T17:00:00' }])
    const plain = documentIn('+09:00', 'Swap plan', [{ name: 'Swap', start: '2027-01-13T02:00:00', finish: '2027-01-12T17:00:00' }])
    const toldFor = async (file: Document): Promise<string> => {
      const built = await shellStage({ document: japan() })
      await built.open(built.file('swap.json', jsonBytes(file)))
      expect(built.last().openModal, 'refused before the choice').toBeNull()
      expect(built.loop.document().scheduleData.tasks?.map((one) => [one.name, one.start])).toEqual([['Fix', '2027-01-13T09:00:00']])
      return toldTexts(built)
    }
    const told = await toldFor(zoned)
    expect(told).not.toBe('')
    expect(told).toBe(await toldFor(plain))
  })
})

describe('IMPS-764 with RS-50: a value the merge pushes out of the range by the second time zone drops its task', () => {
  const pacific = (): Document => documentIn('+13:00', 'Pacific plan', [{ name: 'Fix', start: '2027-01-13T09:00:00', finish: '2027-01-15T18:00:00' }])
  const farFile = (tasks: readonly Partial<Task>[]): Document => madeApart(documentIn('-12:00', 'Far plan', tasks, THERE_TASK_GROUP), 'Far plan')

  it('Late, finishing 2149-12-31 20:00 at UTC-12:00, would end 2150-01-01 21:00 at UTC+13:00, so Late drops and Near lands', async () => {
    const built = await shellStage({ document: pacific() })
    const file = farFile([
      { uid: 11, name: 'Late', start: '2149-12-30T08:00:00', finish: '2149-12-31T20:00:00' },
      { uid: 12, name: 'Near', start: '2027-01-12T09:00:00', finish: '2027-01-12T17:00:00' },
    ])
    await takenIn(built, 'far.json', jsonBytes(file), 'IC-72')
    expect(taskNamed(built, 'Late')).toBeUndefined()
    expect(taskNamed(built, 'Near')?.start).toBe('2027-01-13T10:00:00')
    expect(taskNamed(built, 'Fix')?.start).toBe('2027-01-13T09:00:00')
  })

  it('Year, whose 9999-12-31T23:00:00-12:00 would fall in year 10000, drops and writes no malformed date-time', async () => {
    const built = await shellStage({ document: pacific() })
    const file = farFile([
      { uid: 11, name: 'Year', start: '2149-12-30T08:00:00', finish: '9999-12-31T23:00:00-12:00' },
      { uid: 12, name: 'Near', start: '2027-01-12T09:00:00', finish: '2027-01-12T17:00:00' },
    ])
    await takenIn(built, 'year.json', jsonBytes(file), 'IC-72')
    expect(taskNamed(built, 'Year')).toBeUndefined()
    expect(taskNamed(built, 'Near')?.start, 'the rest of the file lands').toBe('2027-01-13T10:00:00')
    expect(JSON.stringify(built.loop.document().scheduleData.tasks)).not.toMatch(/10000-|00-1-/)
  })
})

describe('IMPS-764 with IV-14: a date-time written with a space for the T converts on a merge as well', () => {
  it('Spaced 2027-01-12 09:00:00 in the US results lands 2027-01-13T02:00:00 in Japan, and RS-113 tells it', async () => {
    const built = await shellStage({ document: japan() })
    const file = usFile([{ uid: 11, name: 'Spaced', start: '2027-01-12 09:00:00', finish: '2027-01-12 17:00:00' }])
    const told = await takenIn(built, 'spaced.json', jsonBytes(file), 'IC-72')
    const spaced = taskNamed(built, 'Spaced')
    expect([spaced?.start, spaced?.finish]).toEqual(['2027-01-13T02:00:00', '2027-01-13T10:00:00'])
    expect(told).toContain(RS_113_JA)
  })
})

describe('IMPS-764: a command batch that switches the time zone converts each command in the zone it is applied in', () => {
  it('setScheduleDataTimeZone to UTC+05:30, then editTask Fix 09:00Z, gives the start 14:30', async () => {
    const built = await shellStage({ document: japan() })
    const api = agentOf(built)
    const outcome = api.applyCommands({
      expectedStamp: api.readStamp(),
      commands: [
        { type: 'setScheduleDataTimeZone', scheduleDataTimeZone: { utcOffset: '+05:30' } },
        { type: 'editTask', taskUid: 1, set: { start: '2027-01-13T09:00:00Z' } },
      ],
    } as never)
    expect(outcome.isAccepted, JSON.stringify(outcome)).toBe(true)
    expect(api.readDocument(false, [], []).scheduleData.tasks?.find((one) => one.uid === 1)?.start).toBe('2027-01-13T14:30:00')
  })
})
