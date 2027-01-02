// File: dfc-459-1701-hs-12-the-ai-reads-the-save-time-the-header-shows.test: DFC-459 / DFC-1701 spec-only tests: FR-101 table T-341 HS-11 + HS-12 -- the AT-140 the Agent API hands out is the time the header's lower line shows; the open document's AT-140 is not rewritten.

import { describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { documentFromJson } from '../../src/adapter/document-codec/document-codec'
import {
  REQUIREMENTS,
  TEMPLATE_TEXT,
  jsonBytes,
  replaceWith,
  shellStage,
  there,
  type ShellStage,
} from './cr-610-file-flow-stage'

// Why: each constant ends exactly at its marker, cut from the manuscript as check 39 reads it.
const HS_12_MUST =
  '`GRS` は、`Agent API`（表 T-035）が手渡す文書と刻印の `AT-140` に、手渡すときに下段が示している時刻を入れること'
const HS_12_EVERY_ROAD =
  '読み出し（`_assets/tbl-glossary.md` の `AM-3` / `AM-4`）、`AM-11` の文字列、書き込みの戻り値と拒否の値（表 T-035 の `AG-9a`）が運ぶ刻印と文書、監視の通知（同表の `AG-6`）が運ぶ文書のすべてである。'
const HS_12_NEVER_SAVED = '`HS-5` の間は、`GRS` は、手渡す文書と刻印の `AT-140` を空のまま渡すこと（`HS-11` と同じ）。'
const HS_12_EVERY_SAVE = '⇒ 保存するたびに、AI が読む時刻はファイルとヘッダーと同じ値へ進む'
const HS_12_NO_REWRITE = '`GRS` は、そのために開いている文書の `AT-140` を書き換えないこと'
const HS_11_KEPT = '⇒ 開いている文書の `AT-140` は開いたときに読んだ値のまま動かず、'

const OPENED_STAMP = '2026-01-02T03:04:05Z'
const SCHEMA_VERSION = (JSON.parse(TEMPLATE_TEXT) as { grsJsonVersion: string }).grsJsonVersion

const agentOf = (built: ShellStage) =>
  installAgentApi({ ...built.loop.agentApiSeams(), writerName: 'dfc-459-tester', schemaVersion: SCHEMA_VERSION } as never)

const shownTime = (built: ShellStage): string | null => built.last().appHeaderItems.fileSavedAt

const stampOfJson = (text: string): string | null => {
  const read = documentFromJson(text)
  if (!read.ok) throw new Error(`the text the Agent API handed out is not GRS JSON: ${JSON.stringify(read.faults)}`)
  return read.document.documentStamp?.fileSavedAt ?? null
}

async function openedThenSaved(): Promise<{ built: ShellStage; shown: string }> {
  const built = await shellStage({ dom: true })
  const stamped = JSON.parse(JSON.stringify(there())) as Record<string, any>
  stamped['documentStamp']['fileSavedAt'] = OPENED_STAMP
  const opened = built.file('stamped.json', jsonBytes(stamped))
  await replaceWith(built, opened)
  built.browser.toSave.push(opened)
  await built.save()
  expect(built.written, 'premise: SK-11 wrote the opened file').toContain('stamped.json')
  await built.repaint()
  const shown = shownTime(built)
  expect(shown, 'premise: the lower line shows a save time').not.toBeNull()
  expect(shown, 'premise: the shown time is the new save, not the opened one').not.toBe(OPENED_STAMP)
  return { built, shown: shown as string }
}

// Spec: HS-12
describe('HS-12 -- the manuscript these cases are driven by', () => {
  it.each([HS_12_MUST, HS_12_EVERY_ROAD, HS_12_NEVER_SAVED, HS_12_EVERY_SAVE, HS_12_NO_REWRITE, HS_11_KEPT])(
    '01-04 still says: %s',
    (clause) => {
      expect(REQUIREMENTS).toContain(clause)
    },
  )
})

// Spec: HS-12, AM-4, AM-3, AM-11, AG-9a
describe(`HS-12 -- ${HS_12_MUST}`, () => {
  it('AM-4 readStamp and AM-3 readDocument carry the time the lower line shows after a save', async () => {
    const { built, shown } = await openedThenSaved()
    const api = agentOf(built)
    expect(api.readStamp().fileSavedAt, 'AM-4').toBe(shown)
    expect(api.readDocument(false, [], []).documentStamp?.fileSavedAt, 'AM-3').toBe(shown)
  })

  it('AM-11 exportJson carries the time the lower line shows after a save', async () => {
    const { built, shown } = await openedThenSaved()
    const exported = agentOf(built).exportJson()
    expect(exported.isAccepted, 'premise: AM-11 answered').toBe(true)
    expect(stampOfJson((exported as { exportedContent: string }).exportedContent), 'AM-11').toBe(shown)
  })

  it(`AG-9a: ${HS_12_EVERY_ROAD.slice(0, 40)}... a refusal hands out the stamp with that time and no document`, async () => {
    const { built, shown } = await openedThenSaved()
    const api = agentOf(built)
    const stale = { ...api.readStamp(), scheduleDataUpdatedAt: '2000-01-01T00:00:00Z' }
    const outcome = api.applyCommands({ expectedStamp: stale, commands: [] } as never) as unknown as {
      isAccepted: boolean
      refusal?: { reason: string; stamp: { fileSavedAt?: string } }
    }
    expect(outcome.isAccepted, 'premise: a stale stamp is refused (AG-2)').toBe(false)
    expect(outcome.refusal?.reason, 'premise: the refusal names the stamp (AG-9a)').toBe('staleStamp')
    expect(outcome.refusal?.stamp.fileSavedAt, 'AG-9a stamp').toBe(shown)
    // Why: a staleStamp refusal carries only the stamp, never the document (see AG-2, AV-3)
    expect(outcome.refusal, 'AG-2 no document').not.toHaveProperty('document')
  })
})

// Spec: HS-12, HS-5, AT-140, HS-6
describe(`HS-12 -- ${HS_12_NEVER_SAVED}`, () => {
  it('with nothing written yet (HS-5) the Agent API hands out an empty AT-140 in every road it reads', async () => {
    const built = await shellStage({ dom: true })
    await built.repaint()
    expect(built.last().appHeaderItems.fileSavedAt, 'premise: HS-5, nothing written yet').toBeNull()
    const api = agentOf(built)
    expect(api.readStamp().fileSavedAt, 'AM-4').toBeUndefined()
    expect(api.readDocument(false, [], []).documentStamp?.fileSavedAt, 'AM-3').toBeUndefined()
    expect(stampOfJson((api.exportJson() as { exportedContent: string }).exportedContent), 'AM-11').toBeNull()
  })

  it('an opened file whose AT-140 is empty (HS-6 -> HS-5) is handed out empty too', async () => {
    const built = await shellStage({ dom: true })
    const empty = JSON.parse(JSON.stringify(there())) as Record<string, any>
    delete empty['documentStamp']['fileSavedAt']
    await replaceWith(built, built.file('theirs.json', jsonBytes(empty)))
    await built.repaint()
    expect(built.last().appHeaderItems.fileSavedAt, 'premise: HS-5 after the open').toBeNull()
    expect(agentOf(built).readStamp().fileSavedAt).toBeUndefined()
  })
})

// Spec: HS-12
describe(`HS-12 -- ${HS_12_EVERY_SAVE}`, () => {
  it('a second save moves what the AI reads to the second time, the same value the lower line shows', async () => {
    const { built, shown } = await openedThenSaved()
    const api = agentOf(built)
    expect(api.readStamp().fileSavedAt, 'premise: the first save').toBe(shown)
    // Why: AT-140 is kept to the second, so the next save has to land in a later second.
    await new Promise((resolve) => setTimeout(resolve, 1_100))
    await built.save()
    await built.repaint()
    const second = shownTime(built)
    expect(second, 'premise: the second save moved the lower line').not.toBe(shown)
    expect(api.readStamp().fileSavedAt, 'HS-12: saving moves the AI read').toBe(second)
  })
})

// Spec: HS-12, AT-140
describe(`HS-12 -- ${HS_12_NO_REWRITE}`, () => {
  it(`after a save the Agent API reads the new time while the open document keeps the AT-140 it was opened with (${HS_11_KEPT.slice(0, 20)}...)`, async () => {
    const { built, shown } = await openedThenSaved()
    expect(agentOf(built).readStamp().fileSavedAt, 'premise: the AI reads the new time').toBe(shown)
    expect(built.loop.document().documentStamp?.fileSavedAt, `${HS_12_NO_REWRITE} -- ${HS_11_KEPT}`).toBe(OPENED_STAMP)
  })

  it('reading through the Agent API does not rewrite the open document either', async () => {
    const { built } = await openedThenSaved()
    const api = agentOf(built)
    api.readDocument(false, [], [])
    api.readStamp()
    api.exportJson()
    expect(built.loop.document().documentStamp?.fileSavedAt).toBe(OPENED_STAMP)
  })
})
