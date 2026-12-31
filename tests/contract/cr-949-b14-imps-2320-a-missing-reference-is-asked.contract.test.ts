// File: cr-949-b14-imps-2320-a-missing-reference-is-asked.contract.test: CR-949 bundle 14 -- a reference to a Task GRS does not import is asked by QN-30 and listed on U-62 (IMPS-2320, RS-121, RS-141, RS-142, RS-140; SCN-284, SCN-285, SCN-526..529).

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import { confirmationFromSession, notificationsFromSession } from '../../src/adapter/screen-renderer/notifications'
import { openModalFromSession } from '../../src/adapter/screen-renderer/open-modals'
import type { OpenModal, ScreenViewReadings } from '../../src/adapter/screen-renderer/screen-renderer'
import { emptyScreenSession, type ScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import displayWords from '../../src/adapter/screen-renderer/display-words.json'
import { mspdiTask, mspdiText } from '../unit/cr-646-stage'
import { OPEN_CHOOSER, UTF8, here, jsonBytes, shellStage, there, type ShellStage } from './cr-610-file-flow-stage'

const START = '2027-01-04T08:00:00'
const FINISH = '2027-01-08T17:00:00'
const MISSING_LINK = '<PredecessorLink><PredecessorUID>99</PredecessorUID><Type>1</Type></PredecessorLink>'
const JAPANESE = /[\u3000-\u30ff\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]/u

type ReportLines = readonly { readonly reason: string; readonly names: readonly (string | null)[]; readonly text?: string; readonly nextStep?: string }[]

/** @purity pure */
function levelled(xml: string, depth: number): string {
  return xml.replace('<OutlineLevel>1</OutlineLevel>', `<OutlineLevel>${String(depth)}</OutlineLevel>`)
}

/** @purity non-pure */
async function replacedBy(built: ShellStage, name: string, bytes: Uint8Array): Promise<void> {
  await built.open(built.file(name, bytes))
  await built.press(OPEN_CHOOSER(), 'IC-71')
  if (built.last().confirmation?.question === 'QN-5') await built.answer('proceed')
}

/** @purity non-pure */
function questionLines(built: ShellStage): readonly (string | null)[] {
  return (built.last().confirmation?.items ?? []).map(/** @purity pure */ (item) => item.name)
}

/** @purity non-pure */
function reportLines(built: ShellStage): ReportLines {
  return ((built.last().openModal as { readonly reportLines?: ReportLines } | null)?.reportLines) ?? []
}

/** @purity non-pure */
function namesOf(built: ShellStage, reason: string): readonly (string | null)[] | undefined {
  return reportLines(built).find(/** @purity pure */ (line) => line.reason === reason)?.names
}

/** @purity non-pure */
function treeOf(built: ShellStage): readonly (readonly [number, number | undefined])[] {
  return (built.loop.document().scheduleData.tasks ?? []).map(/** @purity pure */ (task) => [task.uid, task.parentTaskUid] as const)
}

/** @purity pure */
function thereWith(change: (tasks: Record<string, unknown>[]) => Record<string, unknown>[]): Uint8Array {
  const document = structuredClone(there()) as unknown as { scheduleData: { tasks: Record<string, unknown>[] } }
  document.scheduleData.tasks = change(document.scheduleData.tasks)
  return jsonBytes(document as unknown as Document)
}

// Spec: MR-15, MR-18, IMPS-2320, QN-30, RS-50, RS-121, SCN-284
describe('SCN-284 -- an invalid Task and a link to a missing predecessor are asked, then listed', () => {
  it('QN-30 names the link; Yes keeps the linked Task without the link and lists RS-50 and RS-121', async () => {
    const built = await shellStage({ document: here() })
    const invalid = mspdiTask(1, START, FINISH).replace(`<Finish>${FINISH}</Finish>`, '')
    await replacedBy(built, 'master.xml', UTF8.encode(mspdiText({ tasks: invalid + mspdiTask(2, START, FINISH, MISSING_LINK) })))
    expect(built.last().confirmation?.question).toBe('QN-30')
    expect(questionLines(built)).toEqual(['M2（先行の UID 99）'])
    await built.answer('proceed')
    expect(treeOf(built)).toEqual([[2, undefined]])
    expect(built.loop.document().scheduleData.tasks?.[0]?.predecessorLinks ?? []).toEqual([])
    expect(namesOf(built, 'RS-50')).toEqual(['M1'])
    expect(namesOf(built, 'RS-121')).toEqual(['M2（先行の UID 99）'])
  })

  // Spec: IMPS-2320, OP-9
  it('an overlay does not ask QN-30, because an overlay reads no parent and no link', async () => {
    const built = await shellStage({ document: here() })
    await built.open(built.file('master.xml', UTF8.encode(mspdiText({ tasks: mspdiTask(2, START, FINISH, MISSING_LINK) }))))
    await built.press(OPEN_CHOOSER(), 'IC-73')
    expect(built.last().confirmation?.question).not.toBe('QN-30')
  })
})

// Spec: MR-15, MR-18, IMPS-2320, QN-30, RS-50, RS-142, SCN-285
describe('SCN-285 -- a child whose parent was excluded goes to the top on Yes', () => {
  it('QN-30 names the parent reference; Yes keeps the child and its child, and lists RS-142 and RS-50', async () => {
    const built = await shellStage({ document: here() })
    const parent = mspdiTask(7, START, FINISH).replace(`<Start>${START}</Start>`, '').replace('<Summary>0</Summary>', '<Summary>1</Summary>')
    const tasks = parent + levelled(mspdiTask(8, START, FINISH), 2) + levelled(mspdiTask(9, START, FINISH), 3)
    await replacedBy(built, 'master.xml', UTF8.encode(mspdiText({ tasks })))
    expect(built.last().confirmation?.question).toBe('QN-30')
    expect(questionLines(built)).toEqual(['M8（親の UID 7）'])
    await built.answer('proceed')
    expect(treeOf(built)).toEqual([[8, undefined], [9, 8]])
    expect(namesOf(built, 'RS-142')).toEqual(['M8（親の UID 7）'])
    expect(namesOf(built, 'RS-50')).toEqual(['M7'])
  })

  // Spec: IMPS-2320, AT-25
  it('a row with no parent row is asked by the lineNoParent form', async () => {
    const built = await shellStage({ document: here() })
    const tasks = mspdiTask(1, START, FINISH) + levelled(mspdiTask(2, START, FINISH), 3)
    await replacedBy(built, 'master.xml', UTF8.encode(mspdiText({ tasks })))
    expect(questionLines(built)).toEqual(['M2（親の行が無い）'])
    await built.answer('proceed')
    expect(treeOf(built)).toEqual([[1, undefined], [2, 1]])
    expect(namesOf(built, 'RS-142')).toEqual(['M2（親の行が無い）'])
  })
})

// Spec: IMPS-2320, QN-30, RS-121, RS-142, SCN-527
describe('SCN-527 -- a GRS JSON with references to Tasks it does not hold', () => {
  const bytes = thereWith(/** @purity pure */ (tasks) => [
    { ...tasks[0], predecessorLinks: [{ predecessorUid: 99, type: 1 }] },
    { ...tasks[0], uid: 12, name: 'Child', siblingIndex: 0, parentTaskUid: 98 },
  ])

  it('No stops the open and keeps the open document', async () => {
    const built = await shellStage({ document: here() })
    const before = built.loop.document()
    await replacedBy(built, 'plan.json', bytes)
    expect(built.last().confirmation?.question).toBe('QN-30')
    expect(questionLines(built)).toEqual(['Task 11（先行の UID 99）', 'Child（親の UID 98）'])
    await built.answer('cancel')
    expect(built.loop.document()).toBe(before)
  })

  it('Yes removes the references, puts the child at the top, and lists RS-121 and RS-142', async () => {
    const built = await shellStage({ document: here() })
    await replacedBy(built, 'plan.json', bytes)
    await built.answer('proceed')
    expect(treeOf(built)).toEqual([[11, undefined], [12, undefined]])
    expect(built.loop.document().scheduleData.tasks?.[0]?.predecessorLinks ?? []).toEqual([])
    expect(namesOf(built, 'RS-121')).toEqual(['Task 11（先行の UID 99）'])
    expect(namesOf(built, 'RS-142')).toEqual(['Child（親の UID 98）'])
  })
})

// Spec: IMPS-2320, MR-18, RS-121, RS-142, SCN-536
describe('SCN-536 -- a GRS JSON answered Yes lists the references it removed', () => {
  it('the child of the parent-less task stays its child, and U-62 lists one line per reference', async () => {
    const built = await shellStage({ document: here() })
    await replacedBy(built, 'plan.json', thereWith(/** @purity pure */ (tasks) => [
      { ...tasks[0], name: '検査', predecessorLinks: [{ predecessorUid: 99, type: 1 }] },
      { ...tasks[0], uid: 12, name: '基本設計', siblingIndex: 1, parentTaskUid: 7 },
      { ...tasks[0], uid: 13, name: '帳票設計', siblingIndex: 0, parentTaskUid: 12 },
    ]))
    await built.answer('proceed')
    expect(treeOf(built)).toEqual([[11, undefined], [12, undefined], [13, 12]])
    expect(namesOf(built, 'RS-121')).toEqual(['検査（先行の UID 99）'])
    expect(namesOf(built, 'RS-142')).toEqual(['基本設計（親の UID 7）'])
  })
})

// Spec: IV-4, IMPS-933, SCN-537
describe('SCN-537 -- a GRS JSON whose parents and children form a loop is refused with the names', () => {
  it('the IV-4 telling lists the tasks on the loop in file order, and the document stays', async () => {
    const built = await shellStage({ document: here() })
    const before = built.loop.document()
    await replacedBy(built, 'plan.json', thereWith(/** @purity pure */ (tasks) => [
      { ...tasks[0], name: '設計', parentTaskUid: 12 },
      { ...tasks[0], uid: 12, name: '試験', siblingIndex: 0, parentTaskUid: 11 },
    ]))
    const told = built.last().notifications.find(/** @purity pure */ (one) => one.raisedNotifications.some(/** @purity pure */ (raised) => raised.reason === 'IV-4'))
    expect(told?.nextSteps.slice(0, 2)).toEqual(['・設計', '・試験'])
    expect(built.loop.document()).toBe(before)
  })

  it('an English screen writes the IV-4 lines with the English mark', () => {
    const told = notificationsFromSession(englishSession(null), {
      notifications: [{ manner: 'NT-1', reason: 'IV-4', affectedCount: null }],
      loopTaskNames: ['設計', '試験'],
    } as unknown as ScreenViewReadings)
    expect(told[0]?.text).toBe('The parents and children of the tasks form a loop, so GRS cannot open the file.')
    expect(told[0]?.nextSteps.slice(0, 2)).toEqual(['• 設計', '• 試験'])
  })
})

// Spec: MR-16, MR-18, OP-4, RS-141, SCN-528
describe('SCN-528 -- a baseline with an unusable date is skipped and listed', () => {
  const unusable = '<Baseline><Number>0</Number><Start>2027-02-30T08:00:00</Start><Finish>2027-03-05T17:00:00</Finish></Baseline>'
  const usable = `<Baseline><Number>0</Number><Start>${START}</Start><Finish>${FINISH}</Finish></Baseline>`

  it('with no usable baseline, QN-22 is not asked, and U-62 lists the unusable value under RS-141', async () => {
    const built = await shellStage({ document: here() })
    await replacedBy(built, 'master.xml', UTF8.encode(mspdiText({ tasks: mspdiTask(7, START, FINISH, unusable) })))
    expect(built.last().confirmation?.question).not.toBe('QN-22')
    expect(treeOf(built)).toEqual([[7, undefined]])
    expect(built.loop.document().scheduleData.baselineTasks ?? []).toEqual([])
    const line = reportLines(built).find(/** @purity pure */ (one) => one.reason === 'RS-141')
    expect(line?.names).toEqual(['M7（前回予定の開始: 2027-02-30T08:00:00）'])
    expect(line?.text).toBe('GRS は、使えない日付を持つ次のタスクの前回予定を取り込みませんでした')
    expect(line?.nextStep).toBe('元のファイルで前回予定の日付を直してから、もう一度インポートしてください')
  })

  it('QN-22 answered No lists no RS-141; answered Yes lists it', async () => {
    for (const [answer, expected] of [['cancel', undefined], ['proceed', ['M7（前回予定の開始: 2027-02-30T08:00:00）']]] as const) {
      const built = await shellStage({ document: here() })
      await replacedBy(built, 'master.xml', UTF8.encode(mspdiText({ tasks: mspdiTask(7, START, FINISH, unusable) + mspdiTask(8, START, FINISH, usable) })))
      expect(built.last().confirmation?.question).toBe('QN-22')
      await built.answer(answer)
      expect(namesOf(built, 'RS-141'), answer).toEqual(expected)
    }
  })
})

// Spec: MR-10, RS-140, SCN-529
describe('SCN-529 -- an MSPDI predecessor ring is refused by RS-140', () => {
  it('the open is refused with RS-140, and the open document stays', async () => {
    const built = await shellStage()
    const before = built.loop.document()
    const ring = mspdiTask(1, START, FINISH, MISSING_LINK.replace('99', '2')) + mspdiTask(2, START, FINISH, MISSING_LINK.replace('99', '1'))
    await built.open(built.file('master.xml', UTF8.encode(mspdiText({ tasks: ring }))))
    const reasons = built.last().notifications.flatMap(/** @purity pure */ (one) => one.raisedNotifications.map(/** @purity pure */ (raised) => raised.reason))
    expect(reasons).toContain('RS-140')
    expect(reasons).not.toContain('RS-15')
    expect(built.loop.document()).toBe(before)
    const told = built.last().notifications.find(/** @purity pure */ (one) => one.raisedNotifications.some(/** @purity pure */ (raised) => raised.reason === 'RS-140'))
    expect(told?.nextSteps.slice(0, 2), 'BGQA143 Q7-4: the names on the ring follow the words, in file order').toEqual(['・M1', '・M2'])
  })

  // Spec: MR-10, RS-140
  it('a task that only follows the ring is not on it, and a task that names itself is', async () => {
    const built = await shellStage()
    const link = (uid: number): string => MISSING_LINK.replace('99', String(uid))
    const tasks = mspdiTask(1, START, FINISH, link(3)) + mspdiTask(2, START, FINISH, link(2)) + mspdiTask(3, START, FINISH, link(1)) + mspdiTask(4, START, FINISH, link(1))
    await built.open(built.file('master.xml', UTF8.encode(mspdiText({ tasks }))))
    const told = built.last().notifications.find(/** @purity pure */ (one) => one.raisedNotifications.some(/** @purity pure */ (raised) => raised.reason === 'RS-140'))
    expect(told?.nextSteps.filter(/** @purity pure */ (step) => step.startsWith('・'))).toEqual(['・M1', '・M2', '・M3'])
  })

  it('the English words of RS-140 are the words of the scenario, and the names follow as English lines', () => {
    const words = displayWords.reasons.find(/** @purity pure */ (one) => one.specTableRowId === 'RS-140')
    expect(words?.text.en).toBe('Some tasks have circular predecessor relationships, so GRS cannot open the file.')
    const told = notificationsFromSession(englishSession(null), {
      notifications: [{ manner: 'NT-1', reason: 'RS-140', affectedCount: null }],
      loopTaskNames: ['設計', null],
    } as unknown as ScreenViewReadings)
    expect(told[0]?.text).toBe('Some tasks have circular predecessor relationships, so GRS cannot open the file.')
    expect(told[0]?.nextSteps.slice(0, 2)).toEqual(['• 設計', '• (No name)'])
  })
})

/** @purity pure */
function englishSession(surface: string | null): ScreenSession {
  return {
    ...emptyScreenSession,
    screen: {
      ...emptyScreenSession.screen,
      screenLanguage: 'en',
      helpLanguage: 'en',
      currentDialogDisplayState: surface === null ? { kind: 'closed' } : { kind: 'open', surfaceName: surface },
    },
  } as ScreenSession
}

// Spec: MR-18, U-62, QN-30, RS-121, RS-141, RS-142, SCN-526, SCN-531
describe('SCN-526 -- an English screen shows no Japanese GRS words in the import report', () => {
  const readings = {
    skippedPredecessorLinks: [{ successorName: 'Inspection', predecessorUid: 99 }, { successorName: null, predecessorUid: 99 }],
    removedParentReferences: [{ childName: 'Detail', parentUid: 7 }, { childName: 'Deep', parentUid: null }],
    skippedBaselines: [{ taskName: 'Design', start: '2027-02-30T08:00:00', finish: null }],
  } as unknown as ScreenViewReadings

  it('U-62 lists the lines in English, and the words above them are English', () => {
    const modal = openModalFromSession(englishSession('U-62'), readings, {} as never) as (OpenModal & { readonly reportLines?: ReportLines }) | null
    const lines = modal?.reportLines ?? []
    expect(lines.find((one) => one.reason === 'RS-121')?.names).toEqual(['Inspection (predecessor UID 99)', '(No name) (predecessor UID 99)'])
    expect(lines.find((one) => one.reason === 'RS-142')?.names).toEqual(['Detail (parent UID 7)', 'Deep (parent row missing)'])
    expect(lines.find((one) => one.reason === 'RS-141')?.names).toEqual(['Design (baseline start: 2027-02-30T08:00:00)'])
    for (const line of lines) expect(`${line.text ?? ''} ${line.nextStep ?? ''} ${line.names.join(' ')}`, line.reason).not.toMatch(JAPANESE)
  })

  it('QN-30 asks in English, and its lines take the English forms', () => {
    const confirmation = confirmationFromSession(englishSession(null), {
      confirmation: {
        manner: 'ask',
        question: 'QN-30',
        items: [
          { name: 'Inspection', isShownOnAnotherTaskGroup: false, reference: { kind: 'predecessor', uid: 99 } },
          { name: null, isShownOnAnotherTaskGroup: false, reference: { kind: 'parent', uid: null } },
          { name: '基本設計', isShownOnAnotherTaskGroup: false, reference: { kind: 'parent', uid: null } },
        ],
      },
    } as unknown as ScreenViewReadings)
    expect(confirmation?.items.map((item) => item.name)).toEqual(['Inspection (predecessor UID 99)', '(No name) (parent row missing)', '基本設計 (parent row missing)'])
    expect(confirmation?.text).not.toMatch(JAPANESE)
  })
})
