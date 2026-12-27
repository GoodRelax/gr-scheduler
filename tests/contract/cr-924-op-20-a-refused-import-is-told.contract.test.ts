// File: cr-924-op-20-a-refused-import-is-told.contract.test: CR-924 OP-20: an import the person chose and GRS refused is told, by its own row or else RS-15, and never closes silently.

import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import type * as ImportDocumentModule from '../../src/use-case/import-document/import-document'
import { reasonOfImportRefusal } from '../../src/use-case/advance-screen-session/advance-screen-session'
import {
  HERE_TASK_GROUP,
  OPEN_CHOOSER,
  REQUIREMENTS,
  jsonBytes,
  oneTaskGroupDocument,
  reasonWords,
  shellStage,
  there,
} from './cr-610-file-flow-stage'

// Why: no refusal of an import reaches the screen once MG-4 and MG-12 stop asking, so S-8 raises one by a stand-in (CR-924 section 9).
const standIn = vi.hoisted(() => ({ isRefusing: false }))

vi.mock('../../src/use-case/import-document/import-document', async (importOriginal) => {
  const actual = await importOriginal<typeof ImportDocumentModule>()
  return {
    ...actual,
    importDocument: (request: ImportDocumentModule.ImportRequest): ImportDocumentModule.ImportOutcome =>
      standIn.isRefusing
        ? { ok: false, refusal: { reason: 'candidateNotDecided', rule: 'MM-3', what: 'the stand-in of CR-924 S-8', candidates: [] } }
        : actual.importDocument(request),
  }
})

afterEach(() => {
  standIn.isRefusing = false
})

const OP_20_TELL = '人が置き換え・合流・重ね（`OP-3`）のどれかを選び、`GRS` が取り込みを断ったとき、`GRS` は、断ったことを人に告げること'
const OP_20_FALLBACK = '断りの理由が表 T-233 に行を持てば理由の行で告げ、行を持たなければ `RS-15` で告げる'
const OP_20_STOPPED = '`GRS` は、人が取り込みをやめたとき（`U-61` で `IC-97` を選んだとき、`OP-4` の問いで捨てないと答えたとき、答えずに面を閉じたとき）を、断りとして告げないこと'
const OP_20_UNCHANGED = '`GRS` は、中身が変わらない取り込み（例 同じファイルをもう一度合流させる）を断りとして告げないこと'

/** @purity pure */
function raisedReasons(view: ScreenView): readonly string[] {
  return view.notifications.flatMap((one) => one.raisedNotifications.map((two) => two.reason))
}

const taskNames = (document: { readonly scheduleData: { readonly tasks?: readonly { readonly name?: string }[] } }): readonly (string | undefined)[] =>
  (document.scheduleData.tasks ?? []).map((one) => one.name)

describe('OP-20 -- the manuscript these cases are driven by', () => {
  it.each([OP_20_TELL, OP_20_FALLBACK, OP_20_STOPPED, OP_20_UNCHANGED])('the requirements still say: %s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

describe(`OP-20 -- ${OP_20_FALLBACK}`, () => {
  it('a refusal whose rule has no row of table T-233 falls to RS-15', () => {
    expect(reasonOfImportRefusal({ reason: 'candidateNotDecided', rule: 'MM-3', what: '', candidates: [] })).toBe('RS-15')
    expect(reasonOfImportRefusal({ reason: 'openInProgress', rule: 'OP-8', what: '' })).toBe('RS-15')
  })

  it('the person stopping the import (MG-6) is told nothing', () => {
    expect(reasonOfImportRefusal({ reason: 'importCanceled', rule: 'MG-6', what: '' })).toBeNull()
  })
})

describe(`OP-20 -- ${OP_20_TELL}`, () => {
  it.each([
    ['replace', 'IC-71'],
    ['merge', 'IC-72'],
    ['overlay', 'IC-73'],
  ] as const)('S-8 a %s (%s) refused for a reason with no row tells RS-15 in the Notification Area, and the document stays as it was', async (_way, control) => {
    const built = await shellStage()
    const before = built.loop.document()
    standIn.isRefusing = true
    await built.open(built.file('theirs.json', jsonBytes(there())))
    await built.press(OPEN_CHOOSER(), control)
    const view = built.last()
    expect(view.openModal, 'the surface closed').toBeNull()
    expect(built.loop.document(), 'nothing landed').toBe(before)
    expect(raisedReasons(view), OP_20_TELL).toContain('RS-15')
    expect(JSON.stringify(view.notifications), 'RS-15 in its words').toContain(reasonWords('RS-15').text.ja)
  })

  it('S-10 merging the same document a second time changes nothing and tells no RS-15', async () => {
    const built = await shellStage()
    const file = jsonBytes(there())
    await built.open(built.file('theirs.json', file))
    await built.press(OPEN_CHOOSER(), 'IC-72')
    const once = built.loop.document()
    expect(taskNames(once), 'premise: the first merge landed').not.toEqual(taskNames(oneTaskGroupDocument('Here', HERE_TASK_GROUP, 1) as never))
    await built.open(built.file('theirs.json', file))
    await built.press(OPEN_CHOOSER(), 'IC-72')
    if ((built.last().openModal as { surface?: string } | null)?.surface === 'Difference Review Dialog') await built.press('Difference Review Dialog', 'IC-95')
    expect(taskNames(built.loop.document())).toEqual(taskNames(once))
    expect(raisedReasons(built.last()), OP_20_UNCHANGED).not.toContain('RS-15')
  })

  it(`S-9 ${OP_20_STOPPED.slice(0, 60)}: IC-97 on the Difference Review Dialog tells nothing`, async () => {
    const built = await shellStage()
    const incoming = oneTaskGroupDocument('Here', HERE_TASK_GROUP, 1) as unknown as { scheduleData: { tasks: { name: string }[] } }
    const first = incoming.scheduleData.tasks[0]
    if (first === undefined) throw new Error('the bench document holds no Task')
    first.name = 'Renamed by the import'
    const namesBefore = taskNames(built.loop.document())
    await built.open(built.file('same.json', jsonBytes(incoming)))
    await built.press(OPEN_CHOOSER(), 'IC-72')
    expect((built.last().openModal as { surface?: string } | null)?.surface, 'premise: a matched Task asks first (MG-8)').toBe('Difference Review Dialog')
    await built.press('Difference Review Dialog', 'IC-97')
    const view = built.last()
    expect(view.openModal).toBeNull()
    expect(taskNames(built.loop.document())).toEqual(namesBefore)
    expect(raisedReasons(view), OP_20_STOPPED).toEqual([])
  })
})
