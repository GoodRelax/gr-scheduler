// CR-924 MG-16: a merge the person chose that does not land is told, by its own row or else RS-15, and never closes silently.

import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import type * as ImportDocumentModule from '../../src/use-case/import-document/import-document'
import { reasonOfImportRefusal } from '../../src/framework/single-html-shell/outcome-notices-and-questions'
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

// Why: no refusal of a merge reaches the screen once MG-4 and MG-12 stop asking, so S-8 raises one by a stand-in (CR-924 section 9).
const standIn = vi.hoisted(() => ({ isRefusing: false }))

vi.mock('../../src/use-case/import-document/import-document', async (importOriginal) => {
  const actual = await importOriginal<typeof ImportDocumentModule>()
  return {
    ...actual,
    importDocument: (request: ImportDocumentModule.ImportRequest): ImportDocumentModule.ImportOutcome =>
      standIn.isRefusing && request.choice === 'merge'
        ? { ok: false, refusal: { reason: 'candidateNotDecided', rule: 'MM-3', what: 'the stand-in of CR-924 S-8', candidates: [] } }
        : actual.importDocument(request),
  }
})

afterEach(() => {
  standIn.isRefusing = false
})

const MG_16_TELL = '人が合流か重ね（`FR-087` の `OP-3`）を選んだのに、`GRS` が文書を書き換えなかったとき、`GRS` は、着地しなかったことを人に告げること'
const MG_16_FALLBACK = '理由が表 T-233 に行を持てば理由の行で告げ、行を持たなければ `RS-15` で告げる'
const MG_16_STOPPED = '`GRS` は、人が `U-61` で `IC-97`（インポートをやめる）を選んだときと、人が答えずに面を閉じたときを、着地しなかったこととして告げないこと'

/** @purity pure */
function raisedReasons(view: ScreenView): readonly string[] {
  return view.notices.flatMap((one) => one.raisedNotices.map((two) => two.reason))
}

const taskNames = (document: { readonly scheduleData: { readonly tasks?: readonly { readonly name?: string }[] } }): readonly (string | undefined)[] =>
  (document.scheduleData.tasks ?? []).map((one) => one.name)

describe('MG-16 -- the manuscript these cases are driven by', () => {
  it.each([MG_16_TELL, MG_16_FALLBACK, MG_16_STOPPED])('the requirements still say: %s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

describe(`MG-16 -- ${MG_16_FALLBACK}`, () => {
  it('a refusal whose rule has no row of table T-233 falls to RS-15', () => {
    expect(reasonOfImportRefusal({ reason: 'candidateNotDecided', rule: 'MM-3', what: '', candidates: [] })).toBe('RS-15')
    expect(reasonOfImportRefusal({ reason: 'openInProgress', rule: 'OP-8', what: '' })).toBe('RS-15')
  })

  it('the person stopping the import (MG-6) is told nothing', () => {
    expect(reasonOfImportRefusal({ reason: 'importCanceled', rule: 'MG-6', what: '' })).toBeNull()
  })
})

describe(`MG-16 -- ${MG_16_TELL}`, () => {
  it('S-8 a merge refused for a reason with no row tells RS-15 in the Notification Area, and the document stays as it was', async () => {
    const built = await shellStage()
    const before = built.loop.document()
    standIn.isRefusing = true
    await built.open(built.file('theirs.json', jsonBytes(there())))
    await built.press(OPEN_CHOOSER(), 'IC-72')
    const view = built.last()
    expect(view.openModal, 'the surface closed').toBeNull()
    expect(built.loop.document(), 'nothing landed').toBe(before)
    expect(raisedReasons(view), MG_16_TELL).toContain('RS-15')
    expect(JSON.stringify(view.notices), 'RS-15 in its words').toContain(reasonWords('RS-15').text.ja)
  })

  it(`S-8 ${MG_16_STOPPED.slice(0, 60)}: IC-97 on the Difference Review tells nothing`, async () => {
    const built = await shellStage()
    const incoming = oneTaskGroupDocument('Here', HERE_TASK_GROUP, 1) as unknown as { scheduleData: { tasks: { name: string }[] } }
    const first = incoming.scheduleData.tasks[0]
    if (first === undefined) throw new Error('the bench document holds no Task')
    first.name = 'Renamed by the import'
    const namesBefore = taskNames(built.loop.document())
    await built.open(built.file('same.json', jsonBytes(incoming)))
    await built.press(OPEN_CHOOSER(), 'IC-72')
    expect((built.last().openModal as { surface?: string } | null)?.surface, 'premise: a matched Task asks first (MG-8)').toBe('Difference Review')
    await built.press('Difference Review', 'IC-97')
    const view = built.last()
    expect(view.openModal).toBeNull()
    expect(taskNames(built.loop.document())).toEqual(namesBefore)
    expect(raisedReasons(view), MG_16_STOPPED).toEqual([])
  })
})
