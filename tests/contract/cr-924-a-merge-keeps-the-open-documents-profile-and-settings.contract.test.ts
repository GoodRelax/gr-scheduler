// File: cr-924-a-merge-keeps-the-open-documents-profile-and-settings.contract.test: CR-924 (MG-4, MG-12, MG-14): a merge lands, keeps the open document's profile and documentSettings, and tells the PF rows it kept.

import { describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { reportLineNamed } from '../../src/adapter/screen-renderer/notifications'
import type { Document } from '../../src/entity/document-model/document/document'
import { blankTaskStyle, type Project, type Task } from '../../src/entity/document-model/schedule/schedule'
import {
  HERE_TASK_GROUP,
  OPEN_CHOOSER,
  REQUIREMENTS,
  TEMPLATE_TEXT,
  closeImportReport,
  jsonBytes,
  keyOfRow,
  oneTaskGroupDocument,
  reasonWords,
  settle,
  shellStage,
  type ShellStage,
} from './cr-610-file-flow-stage'
import { mspdiTask, mspdiText } from '../unit/cr-646-stage'

const SCHEMA_VERSION = (JSON.parse(TEMPLATE_TEXT) as { grsJsonVersion: string }).grsJsonVersion

const MG_4_KEEP = '`GRS` は、今の文書が値を持つ項目を、今の文書の値のまま保つこと。'
const MG_4_FILL = '今の文書が値を持たず、入る文書が値を持つ項目に、`GRS` は、入る文書の値を入れること'
const MG_4_NO_PF_9 = '`GRS` は、`PF-7`（改訂）と `PF-9`（作成）の違いを告げないこと'
const MG_4_PF_8 = '`PF-8`（プロジェクト開始）を、それぞれの文書が書いた値の日付（`MG-15` で換算する前の字の日付）で比べること'
const MG_4_EMPTY = '`GRS` は、空の字を、値を持たないとみなすこと'
const MG_12_KEEP = '`GRS` は、今の文書の文書設定（`documentSettings`）を保ち、入る文書の `documentSettings` を使わないこと（BGQA113 の問 1）。'
const MG_12_SILENT = '`GRS` は、文書設定の違いを人に問わず、告げないこと'

const RS_115 = reasonWords('RS-115').text
const kept = (items: string): string => RS_115.ja.replace('{items}', items)
const UNDO = keyOfRow('SK-6')

type ProjectParts = { readonly [K in keyof Project]?: Project[K] | null }

// Why: a key given as null is left out of the project, so the document holds no value there.
/** @purity pure */
function documentIn(utcOffset: string, parts: ProjectParts, tasks: readonly Partial<Task>[], settings: Record<string, unknown> = {}): Document {
  const base = oneTaskGroupDocument('Plan', HERE_TASK_GROUP, 1)
  const held = (base.scheduleData.tasks ?? [])[0] as Task
  const rows = tasks.map((one, index) => ({ ...held, siblingIndex: index, ...one, grs: { ...held.grs, style: blankTaskStyle(false) } }))
  const project: Record<string, unknown> = { ...base.scheduleData.project }
  for (const [key, value] of Object.entries(parts)) {
    if (value === null) delete project[key]
    else project[key] = value
  }
  return {
    ...base,
    documentSettings: { ...base.documentSettings, ...settings },
    scheduleData: { ...base.scheduleData, scheduleDataTimeZone: { utcOffset }, project, tasks: rows, highestIssuedUid: 100 },
  } as Document
}

const JAPAN_PROFILE: ProjectParts = { name: '東京移転', startDate: '2027-01-04T00:00:00', creationDate: '2026-12-01T10:00:00', subject: null }
const JAPAN_TASKS: readonly Partial<Task>[] = [
  { uid: 1, name: 'Design', start: '2027-01-05T09:00:00', finish: '2027-01-06T18:00:00' },
  { uid: 2, name: 'Build', start: '2027-01-07T09:00:00', finish: '2027-01-08T18:00:00' },
]
const japan = (settings: Record<string, unknown> = {}): Document => documentIn('+09:00', JAPAN_PROFILE, JAPAN_TASKS, settings)

const US_TASKS: readonly Partial<Task>[] = [...JAPAN_TASKS, { uid: 3, name: 'Launch', start: '2027-01-11T09:00:00', finish: '2027-01-11T17:00:00' }]
const us = (parts: ProjectParts, settings: Record<string, unknown> = {}): Document =>
  documentIn('-08:00', { ...JAPAN_PROFILE, creationDate: '2026-12-20T08:00:00', ...parts }, US_TASKS, settings)

// Why: the reasons the Import Report Dialog lists are read from its lines and the Notification Area, as the person reads them.
/** @purity pure */
function toldTexts(built: ShellStage): string {
  const view = built.last()
  const lines: string[] = view.notifications.map((one) => [one.text, ...one.nextSteps].join('\n'))
  const walk = (value: unknown): void => {
    if (value === null || typeof value !== 'object') return
    const row = value as Record<string, unknown>
    if (Array.isArray(row['reportLines'])) for (const line of row['reportLines'] as { text: string; nextStep: string }[]) lines.push(line.text, line.nextStep)
    for (const inner of Object.values(row)) walk(inner)
  }
  walk(view)
  return lines.join('\n')
}

// Spec: IC-72, IC-95
/** @purity non-pure */
async function answeredMerge(built: ShellStage): Promise<string> {
  await built.press(OPEN_CHOOSER(), 'IC-72')
  if ((built.last().openModal as { surface?: string } | null)?.surface === 'Difference Review Dialog') await built.press('Difference Review Dialog', 'IC-95')
  const told = toldTexts(built)
  await closeImportReport(built)
  expect(built.last().openModal, 'the merge landed and its surfaces closed').toBeNull()
  return told
}

/** @purity non-pure */
async function merged(built: ShellStage, name: string, bytes: Uint8Array): Promise<string> {
  await built.open(built.file(name, bytes))
  return answeredMerge(built)
}

const projectOf = (built: ShellStage): Project => built.loop.document().scheduleData.project ?? {}
const uidsOf = (built: ShellStage): readonly number[] => (built.loop.document().scheduleData.tasks ?? []).map((one) => one.uid).sort((a, b) => a - b)

describe('CR-924 -- the manuscript these cases are driven by', () => {
  it.each([MG_4_KEEP, MG_4_FILL, MG_4_EMPTY, MG_4_NO_PF_9, MG_4_PF_8, MG_12_KEEP, MG_12_SILENT])('the requirements still say: %s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

describe(`MG-4 -- ${MG_4_KEEP}`, () => {
  it('S-1 a US document named Seattle Launch lands, keeps 東京移転 and the creation, and tells RS-115 naming プロジェクト名 only', async () => {
    const built = await shellStage({ document: japan() })
    const told = await merged(built, 'us.json', jsonBytes(us({ name: 'Seattle Launch' })))
    expect(uidsOf(built), 'task 3 entered').toEqual([1, 2, 3])
    expect(projectOf(built).name).toBe('東京移転')
    expect(projectOf(built).creationDate).toBe('2026-12-01T10:00:00')
    expect(told).toContain(kept('プロジェクト名'))
    expect(told, MG_4_NO_PF_9).not.toContain(kept('プロジェクト名、作成'))
    expect(told).not.toContain(kept('プロジェクト名、プロジェクト開始'))
  })

  it(`S-2 ${MG_4_PF_8}: the same start written 2027-01-04T00:00:00 at UTC-08:00 is no difference, so no RS-115`, async () => {
    const built = await shellStage({ document: japan() })
    const told = await merged(built, 'us.json', jsonBytes(us({})))
    expect(uidsOf(built), 'the merge landed').toEqual([1, 2, 3])
    expect(projectOf(built).startDate).toBe('2027-01-04T00:00:00')
    expect(told).not.toContain(RS_115.ja.split('{items}')[0])
  })

  it('S-2 a US start of 2027-01-04T09:00:00, which MG-15 moves to 2027-01-05T02:00:00, is still the day 2027-01-04, so no RS-115', async () => {
    const built = await shellStage({ document: japan() })
    const told = await merged(built, 'us.json', jsonBytes(us({ startDate: '2027-01-04T09:00:00' })))
    expect(uidsOf(built), 'the merge landed').toEqual([1, 2, 3])
    expect(projectOf(built).startDate).toBe('2027-01-04T00:00:00')
    expect(told).not.toContain(RS_115.ja.split('{items}')[0])
  })

  it('S-3 a start of another day is told as プロジェクト開始 alone, and the current start stays', async () => {
    const built = await shellStage({ document: japan() })
    const told = await merged(built, 'us.json', jsonBytes(us({ startDate: '2027-02-01T00:00:00' })))
    expect(projectOf(built).startDate).toBe('2027-01-04T00:00:00')
    expect(told).toContain(kept('プロジェクト開始'))
    expect(told).not.toContain(kept('プロジェクト名、プロジェクト開始'))
  })

  it(`S-4 ${MG_4_FILL}: the empty subject takes Phase 2, and nothing is told`, async () => {
    const built = await shellStage({ document: japan() })
    const told = await merged(built, 'us.json', jsonBytes(us({ subject: 'Phase 2' })))
    expect(projectOf(built).subject).toBe('Phase 2')
    expect(told).not.toContain(RS_115.ja.split('{items}')[0])
  })

  it('a revision of another number (PF-7) is kept as the open document had it, and told no more than the creation (PF-9)', async () => {
    const built = await shellStage({ document: documentIn('+09:00', { ...JAPAN_PROFILE, revision: 1 }, JAPAN_TASKS) })
    const told = await merged(built, 'us.json', jsonBytes(us({ revision: 3 })))
    expect(uidsOf(built), 'the merge landed').toEqual([1, 2, 3])
    expect(projectOf(built).revision).toBe(1)
    expect(told).not.toContain(RS_115.ja.split('{items}')[0])
  })

  it('S-6 an MSPDI named Vendor Plan merges without a refusal, keeps 東京移転 and names プロジェクト名', async () => {
    const built = await shellStage({ document: japan() })
    const xml = mspdiText({ tasks: mspdiTask(31, '2027-01-04T09:00:00', '2027-01-04T17:00:00') }).replace('<Name>Side times</Name>', '<Name>Vendor Plan</Name>')
    const told = await merged(built, 'vendor.xml', new TextEncoder().encode(xml))
    expect(built.loop.document().scheduleData.tasks?.some((one) => one.name === 'M31'), 'the MSPDI task entered').toBe(true)
    expect(projectOf(built).name).toBe('東京移転')
    expect(told).toMatch(new RegExp(`インポートした文書と値が違っていた [^\\n]*プロジェクト名`))
  })

  it('S-11 a re-import of vendor.xml tells the moved start date and not the revision 9 it was saved as', async () => {
    const built = await shellStage({ document: documentIn('+09:00', { ...JAPAN_PROFILE, name: 'Side times', revision: 7, startDate: '2027-01-04T08:00:00' }, JAPAN_TASKS) })
    const xml = mspdiText({ projectLeaves: '<Revision>9</Revision>', tasks: mspdiTask(31, '2027-01-11T09:00:00', '2027-01-11T17:00:00') })
      .replace('<StartDate>2026-04-06T08:00:00</StartDate>', '<StartDate>2027-01-11T08:00:00</StartDate>')
    const told = await merged(built, 'vendor.xml', new TextEncoder().encode(xml))
    expect([projectOf(built).revision, projectOf(built).startDate]).toEqual([7, '2027-01-04T08:00:00'])
    expect(told).toContain(kept('プロジェクト開始'))
    expect(told).not.toMatch(/インポートした文書と値が違っていた [^\n]*改訂/)
  })

  it(`${MG_4_EMPTY}: an empty current subject takes Phase 2 and is not told`, async () => {
    const built = await shellStage({ document: documentIn('+09:00', { ...JAPAN_PROFILE, subject: '' }, JAPAN_TASKS) })
    const told = await merged(built, 'us.json', jsonBytes(us({ subject: 'Phase 2' })))
    expect(projectOf(built).subject).toBe('Phase 2')
    expect(told).not.toContain(RS_115.ja.split('{items}')[0])
  })

  it('Undo takes the merge back in one step, the incoming subject with it', async () => {
    const built = await shellStage({ document: japan() })
    await merged(built, 'us.json', jsonBytes(us({ name: 'Seattle Launch', subject: 'Phase 2' })))
    expect([uidsOf(built), projectOf(built).subject], 'premise: the merge landed').toEqual([[1, 2, 3], 'Phase 2'])
    await built.key(UNDO)
    expect(uidsOf(built)).toEqual([1, 2])
    expect(projectOf(built).subject).toBeUndefined()
    expect(projectOf(built).name).toBe('東京移転')
  })
})

describe(`MG-12 -- ${MG_12_KEEP}`, () => {
  it('S-5 a document differing only in dayWidthPx and scrollPosition lands, keeps the Japan values and tells nothing of them', async () => {
    const built = await shellStage({ document: japan({ dayWidthPx: 30 }) })
    const before = built.loop.document().documentSettings
    const scrollPosition = { type: 'fixed', leftEdgeDay: '2027-03-01', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: HERE_TASK_GROUP, topEdgeTaskGroupOffsetPercent: 0 }
    const told = await merged(built, 'us.json', jsonBytes(us({}, { dayWidthPx: 60, scrollPosition })))
    expect(uidsOf(built), 'the merge landed').toEqual([1, 2, 3])
    expect(built.loop.document().documentSettings?.dayWidthPx).toBe(30)
    expect(built.loop.document().documentSettings?.scrollPosition).toEqual(before?.scrollPosition)
    expect(told).not.toContain(RS_115.ja.split('{items}')[0])
  })
})

describe('MG-4 through the Agent API (AM-8, IMPS-905)', () => {
  it('S-7 importDocument answers pendingQuestion, the person merges, the merge lands with RS-115 and watchChanges hears it', async () => {
    const built = await shellStage({ document: japan() })
    const api = installAgentApi({ ...built.loop.agentApiSeams(), writerName: 'cr-924-agent', schemaVersion: SCHEMA_VERSION } as never)
    const heard: unknown[] = []
    api.watchChanges((change: unknown) => void heard.push(change))
    const asked = api.importDocument({ grsJsonText: new TextDecoder().decode(jsonBytes(us({ name: 'Seattle Launch' }))) } as never)
    await settle()
    const told = await answeredMerge(built)
    const answer = (await asked) as { readonly isAccepted: boolean; readonly pendingQuestion?: string }
    expect(answer.isAccepted).toBe(true)
    expect(answer.pendingQuestion).toBe('openAsQuestion')
    expect(uidsOf(built)).toEqual([1, 2, 3])
    expect(told).toContain(kept('プロジェクト名'))
    expect(heard.length, 'AG-12: the landed merge is delivered to the watcher').toBeGreaterThan(0)
  })
})

describe('RS-115 in the Import Report Dialog (U-62, T-290): the PF rows become the words of the language drawn', () => {
  const line = { reason: 'RS-115', count: 2, text: '' }
  it.each([
    ['ja', RS_115.ja, kept('プロジェクト名、プロジェクト開始')],
    ['en', RS_115.en, RS_115.en.replace('{items}', 'Project Name, Project Start')],
  ] as const)('%s joins PF-1 and PF-8 and draws no count', (language, text, said) => {
    const named = reportLineNamed({ ...line, text }, { items: 'PF-1,PF-8' }, language)
    expect(named).toEqual({ ...line, text: said, count: null })
  })
})
