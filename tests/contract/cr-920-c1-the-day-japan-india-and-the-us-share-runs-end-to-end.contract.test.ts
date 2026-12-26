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

// Why: the US team writes its results in its own time (UTC-08:00), with no offset on any value; its project names no dates, so
// the merge asks no profile question (MG-4), which the shell does not ask yet (OPQ-25).
/** @purity pure */
function usFile(tasks: readonly Partial<Task>[]): Document {
  const document = documentIn('-08:00', 'US results', tasks, THERE_TASK_GROUP)
  const { startDate: _start, creationDate: _created, ...project } = document.scheduleData.project ?? {}
  return { ...document, scheduleData: { ...document.scheduleData, project } }
}

const usResults = (): Document => usFile([
  { uid: 11, name: 'Integration Test', start: '2027-01-12T09:00:00', finish: '2027-01-12T17:00:00' },
  { uid: 12, name: 'Bug found', start: '2027-01-12T15:00:00', finish: '2027-01-12T15:00:00', milestone: true },
])

const RS_113_JA = '取り込んだ文書の時刻を、UTC-08:00 から、開いている文書のタイムゾーン（UTC+09:00）の時刻に直しました'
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
    expect(told).toContain('時差か小数秒の付いた日時 1 個を、文書のタイムゾーン（UTC+09:00）の時刻に直して')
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
  it('on a PC in UTC+05:30, a start of 09:00 lands at 09:00 and a start of 09:00-08:00 lands at 02:00 the next day in Japan', async () => {
    vi.spyOn(Date.prototype, 'getTimezoneOffset').mockReturnValue(-330)
    try {
      const built = await shellStage({ document: japan() })
      // Why: a project name or start date of its own would ask the profile question the shell does not ask yet (MG-4, OPQ-25).
      const xml = mspdiText({ tasks: mspdiTask(31, '2027-01-12T09:00:00', '2027-01-12T17:00:00') + mspdiTask(32, '2027-01-12T09:00:00-08:00', '2027-01-13T17:00:00') })
        .replace('<Name>Side times</Name>', '').replace('<StartDate>2026-04-06T08:00:00</StartDate>', '')
      const told = await takenIn(built, 'us.xml', new TextEncoder().encode(xml), 'IC-72')
      const startOf = (uid: number) => built.loop.document().scheduleData.tasks?.find((one) => one.uid === uid || one.name === `M${uid}`)?.start
      expect([startOf(31), startOf(32)]).toEqual(['2027-01-12T09:00:00', '2027-01-13T02:00:00'])
      expect(told).not.toContain('取り込んだ文書の時刻を')
    } finally {
      vi.restoreAllMocks()
    }
  })
})

