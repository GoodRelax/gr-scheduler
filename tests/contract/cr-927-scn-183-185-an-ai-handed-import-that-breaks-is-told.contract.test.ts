// File: cr-927-scn-183-185-an-ai-handed-import-that-breaks-is-told.contract.test: CR-927 OP-20: an import of a document the AI handed (AM-8) that breaks partway is told by RS-15 before the replace only.

import { afterEach, describe, expect, it, vi } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import type * as ScreenRendererModule from '../../src/adapter/screen-renderer/screen-renderer'
import type { ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import type * as DelayDiagnosisHoldModule from '../../src/framework/single-html-shell/delay-diagnosis-hold'
import type * as PointerPressHoldModule from '../../src/framework/single-html-shell/pointer-press-hold'
import type * as EditDocumentModule from '../../src/use-case/edit-document/edit-document'
import type * as MergeSchedulesModule from '../../src/use-case/merge-schedules/merge-schedules'
import type * as NotifyModule from '../../src/use-case/notify-change-watchers/notify-change-watchers'
import type * as ValidateModule from '../../src/use-case/validate-imported-document/validate-imported-document'
import {
  OPEN_CHOOSER,
  REQUIREMENTS,
  TEMPLATE_TEXT,
  jsonBytes,
  mergeSomething,
  reasonWords,
  settle,
  shellStage,
  stageWithTarget,
  there,
  type ShellStage,
} from './cr-610-file-flow-stage'

// Why: no input makes the take-in throw on its own, so a stand-in breaks it at the chosen step (CR-927 section 4).
type BreakAt = 'nowhere' | 'beforeQuestion' | 'beforeReplace' | 'deliver' | 'replaceHead' | 'replaceTail' | 'mergeTail'
const standIn = vi.hoisted(() => ({ at: 'nowhere' as string, breaks: 0 }))

/** @purity non-pure */
function breakIf(at: BreakAt): void {
  if (standIn.at !== at) return
  standIn.breaks += 1
  throw new Error(`the stand-in of CR-927 broke the take-in at ${at}`)
}

vi.mock('../../src/use-case/validate-imported-document/validate-imported-document', async (importOriginal) => {
  const actual = await importOriginal<typeof ValidateModule>()
  return {
    ...actual,
    validateImportedDocument: (...args: Parameters<typeof actual.validateImportedDocument>) => {
      breakIf('beforeQuestion')
      return actual.validateImportedDocument(...args)
    },
  }
})

// Why: the open flow and its conversion share document-open-flow.ts (CR-921 wave 2a), so the stand-in sits on the next
// call out of it after the answer: a replace reads the table views of the opened document, a merge or an overlay drops tasks.
vi.mock('../../src/adapter/screen-renderer/screen-renderer', async (importOriginal) => {
  const actual = await importOriginal<typeof ScreenRendererModule>()
  return {
    ...actual,
    tableViewsOnTheirColumns: (...args: Parameters<typeof actual.tableViewsOnTheirColumns>) => {
      breakIf('beforeReplace')
      return actual.tableViewsOnTheirColumns(...args)
    },
  }
})

vi.mock('../../src/use-case/edit-document/edit-document', async (importOriginal) => {
  const actual = await importOriginal<typeof EditDocumentModule>()
  return {
    ...actual,
    withTaskSubtreesDropped: (...args: Parameters<typeof actual.withTaskSubtreesDropped>) => {
      breakIf('beforeReplace')
      return actual.withTaskSubtreesDropped(...args)
    },
  }
})

// Why: called inside replaceHeldDocumentAt after holder.replace and watchChanges (document-write-gate.ts, RD-4).
vi.mock('../../src/framework/single-html-shell/delay-diagnosis-hold', async (importOriginal) => {
  const actual = await importOriginal<typeof DelayDiagnosisHoldModule>()
  return {
    ...actual,
    showDelayDiagnosis: (...args: Parameters<typeof actual.showDelayDiagnosis>) => {
      breakIf('replaceTail')
      return actual.showDelayDiagnosis(...args)
    },
  }
})

// Why: audience.deliver calls it right after holder.replace, before replaceDocument answers ok (CR-927 4 #1a, (g)).
vi.mock('../../src/use-case/notify-change-watchers/notify-change-watchers', async (importOriginal) => {
  const actual = await importOriginal<typeof NotifyModule>()
  return {
    ...actual,
    notifyChangeWatchers: (...args: Parameters<typeof actual.notifyChangeWatchers>) => {
      breakIf('deliver')
      return actual.notifyChangeWatchers(...args)
    },
  }
})

// Why: forgetPreview is the first step of replaceHeldDocumentAt after replaceDocument answered ok (CR-927 4 #1a, (g)).
vi.mock('../../src/framework/single-html-shell/pointer-press-hold', async (importOriginal) => {
  const actual = await importOriginal<typeof PointerPressHoldModule>()
  return {
    ...actual,
    pointerPressHoldOf: (...args: Parameters<typeof actual.pointerPressHoldOf>) => {
      const hold = actual.pointerPressHoldOf(...args)
      const forget = hold.forgetPreview.bind(hold)
      hold.forgetPreview = () => {
        breakIf('replaceHead')
        forget()
      }
      return hold
    },
  }
})

// Why: called by applyImportedDocument after the merge replaced the held document (RD-3).
vi.mock('../../src/use-case/merge-schedules/merge-schedules', async (importOriginal) => {
  const actual = await importOriginal<typeof MergeSchedulesModule>()
  return {
    ...actual,
    missingTaskNamesOf: (...args: Parameters<typeof actual.missingTaskNamesOf>) => {
      breakIf('mergeTail')
      return actual.missingTaskNamesOf(...args)
    },
  }
})

afterEach(() => {
  standIn.at = 'nowhere'
  standIn.breaks = 0
})

const SCHEMA_VERSION = (JSON.parse(TEMPLATE_TEXT) as { grsJsonVersion: string }).grsJsonVersion

const OP_20_KEEP = 'もし `AM-8` で渡された文書の取り込みが、文書を差し替える（`05-07-design.md` の 表 T-230 の `RD-3`・`RD-4`）前に、思いがけない理由で途中で失敗した場合、`GRS` は、取り込みで画面の文書・未保存の編集・上書きする先を変えないこと。'
const OP_20_AI_WRITE = '取り込みの問い（`Open As Dialog`・`U-61`）が開いている間に AI が `Agent API` で書いた変更は、取り込みの変更ではないので、取り込みが失敗した後も画面の文書と未保存の編集に残る'
const OP_20_OWN_MARK = '`GRS` は、差し替える前か後かを、取り込み自身が文書を差し替えたかどうかで判じること'
const OP_20_TELL = '差し替える前に取り込みが失敗したとき、`GRS` は、取り込みが失敗したことを 表 T-233 の `RS-15` で人に告げること'
const OP_20_ANSWER = '人に問う前に取り込みが失敗したとき、`GRS` は、`AM-8` の呼び出しに、`_assets/tbl-agent-api-members.md` の 表 T-400 の `AV-15` の「拒んだとき」を、理由 `importNotApplied`（表 T-400 の `AV-4`）で返すこと'
const OP_20_AFTER = 'もし `AM-8` で渡された文書の取り込みが、文書を差し替えた後に、思いがけない理由で途中で失敗した場合、`GRS` は、`RS-15` を告げないこと'
const OP_20_NOT_RS_75 = '`GRS` は、`AM-8` で渡された文書の失敗を 表 T-233 の `RS-75` で告げない'
const OP_20_SILENT_TO_AI = '`AM-8` で渡された文書について人に問うた後に取り込みが途中で失敗したときも、`GRS` は、失敗したことを AI へ送らないこと'

type AgentAnswer = {
  readonly isAccepted: boolean
  readonly pendingQuestion?: string
  readonly refusal?: { readonly reason: string; readonly cause?: string }
}

/** @purity pure */
function raisedReasons(view: ScreenView): readonly string[] {
  return view.notifications.flatMap((one) => one.raisedNotifications.map((two) => two.reason))
}

/** @purity pure */
function countOf(view: ScreenView, reason: string): number {
  return raisedReasons(view).filter((one) => one === reason).length
}

/** @purity non-pure */
function agentOn(built: ShellStage) {
  const api = installAgentApi({ ...built.loop.agentApiSeams(), writerName: 'cr-927-agent', schemaVersion: SCHEMA_VERSION } as never)
  const heard: unknown[] = []
  api.watchChanges((change: unknown) => void heard.push(change))
  const handOver = async (): Promise<AgentAnswer> => {
    const asked = api.importDocument({ grsJsonText: new TextDecoder().decode(jsonBytes(there())) } as never)
    await settle()
    return (await asked) as AgentAnswer
  }
  return { api, heard, handOver }
}

/** @purity non-pure */
async function choose(built: ShellStage, control: string): Promise<void> {
  await built.press(OPEN_CHOOSER(), control)
  if (built.last().confirmation !== null) await built.answer('proceed')
  if ((built.last().openModal as { surface?: string } | null)?.surface === 'Difference Review Dialog') await built.press('Difference Review Dialog', 'IC-95')
  await settle()
  await built.repaint()
}

/** @purity non-pure */
async function nextOpenIsTaken(built: ShellStage): Promise<void> {
  standIn.at = 'nowhere'
  await built.open(built.file('theirs.json', jsonBytes(there())))
  expect((built.last().openModal as { surface?: string } | null)?.surface, 'OP-8: the open in progress ended').toBe(OPEN_CHOOSER())
}

describe('OP-20 (CR-927) -- the manuscript these cases are driven by', () => {
  it.each([OP_20_KEEP, OP_20_AI_WRITE, OP_20_OWN_MARK, OP_20_TELL, OP_20_ANSWER, OP_20_AFTER, OP_20_NOT_RS_75, OP_20_SILENT_TO_AI])('the requirements still say: %s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

describe('Scenario: SCN-183 a take-in that breaks after the question and before the replace tells RS-15 and keeps the document', () => {
  it.each([
    ['replace', 'IC-71'],
    ['merge', 'IC-72'],
    ['overlay', 'IC-73'],
  ] as const)('a %s (%s) keeps the document, the unsaved edits and the save target, and tells RS-15 once', async (_way, control) => {
    const { built, mine } = await stageWithTarget()
    await mergeSomething(built)
    const before = built.loop.document()
    const { heard, handOver } = agentOn(built)
    const answer = await handOver()
    expect(answer.pendingQuestion, 'premise: the person was asked').toBeDefined()
    expect(countOf(built.last(), 'RS-15'), 'premise: no RS-15 yet').toBe(0)
    standIn.at = 'beforeReplace'
    await choose(built, control)
    const view = built.last()
    expect(standIn.breaks, 'premise: the stand-in broke the take-in').toBe(1)
    expect(view.openModal, 'the surface closed').toBeNull()
    expect(built.loop.document(), OP_20_KEEP).toBe(before)
    expect(built.loop.hasUnsavedEdits(), OP_20_KEEP).toBe(true)
    expect(countOf(view, 'RS-15'), OP_20_TELL).toBe(1)
    expect(raisedReasons(view), OP_20_NOT_RS_75).not.toContain('RS-75')
    expect(JSON.stringify(view.notifications), 'RS-15 in its words').toContain(reasonWords('RS-15').text.ja)
    expect(answer.isAccepted, OP_20_SILENT_TO_AI).toBe(true)
    expect(heard, OP_20_SILENT_TO_AI).toEqual([])
    await built.save()
    expect(built.written, 'the save target stays mine.json').toEqual([mine.name])
    await nextOpenIsTaken(built)
  })
})

describe('Scenario: SCN-184 a take-in that breaks before the question answers importNotApplied and tells RS-15', () => {
  it('the call ends in a refusal value, not an exception; no Open As Dialog; the document stays', async () => {
    const built = await shellStage()
    const before = built.loop.document()
    const { heard, handOver } = agentOn(built)
    standIn.at = 'beforeQuestion'
    const answering = handOver()
    await expect(answering, 'IMPS-1057: no exception').resolves.toBeDefined()
    const answer = await answering
    expect(standIn.breaks, 'premise: the stand-in broke the take-in').toBe(1)
    expect(answer.isAccepted, OP_20_ANSWER).toBe(false)
    expect(answer.refusal?.reason, OP_20_ANSWER).toBe('importNotApplied')
    expect(answer.refusal?.cause, 'no cause of AV-3 fits').toBeUndefined()
    await built.repaint()
    const view = built.last()
    expect(countOf(view, 'RS-15'), OP_20_TELL).toBe(1)
    expect(view.openModal, 'no Open As Dialog').toBeNull()
    expect(built.loop.document(), OP_20_KEEP).toBe(before)
    expect(heard).toEqual([])
    await nextOpenIsTaken(built)
  })
})

describe('Scenario: SCN-185 a take-in that breaks after the replace tells no RS-15', () => {
  it.each([
    ['replace, inside audience.deliver before replaceDocument answers ok (RD-4)', 'IC-71', 'deliver'],
    ['merge, inside audience.deliver before replaceDocument answers ok (RD-3)', 'IC-72', 'deliver'],
    ['replace, at the first step after replaceDocument answered ok (RD-4)', 'IC-71', 'replaceHead'],
    ['merge, at the first step after replaceDocument answered ok (RD-3)', 'IC-72', 'replaceHead'],
    ['replace, inside the tail of replaceHeldDocumentAt (RD-4)', 'IC-71', 'replaceTail'],
    ['merge, inside applyImportedDocument (RD-3)', 'IC-72', 'mergeTail'],
    ['overlay, inside applyImportedDocument (RD-3)', 'IC-73', 'mergeTail'],
  ] as const)('a %s lands the document and tells neither RS-15 nor RS-75', async (_way, control, at) => {
    const built = await shellStage()
    const before = built.loop.document()
    const { handOver } = agentOn(built)
    const answer = await handOver()
    expect(answer.pendingQuestion, 'premise: the person was asked').toBeDefined()
    standIn.at = at
    await choose(built, control)
    const view = built.last()
    expect(standIn.breaks, 'premise: the stand-in broke the take-in').toBe(1)
    expect(built.loop.document(), 'the document landed').not.toBe(before)
    expect(raisedReasons(view), OP_20_AFTER).not.toContain('RS-15')
    expect(raisedReasons(view), OP_20_NOT_RS_75).not.toContain('RS-75')
    await nextOpenIsTaken(built)
  })
})

describe('Scenario: SCN-186 an AI write during the question stays when the take-in breaks before the replace', () => {
  it.each([
    ['replace', 'IC-71'],
    ['merge', 'IC-72'],
    ['overlay', 'IC-73'],
  ] as const)('a %s (%s) tells RS-15 once, keeps the AI write, lands nothing and the AI keeps its answer', async (_way, control) => {
    const built = await shellStage()
    const { api, heard, handOver } = agentOn(built)
    const answer = await handOver()
    expect(answer.pendingQuestion, 'premise: the person was asked').toBeDefined()
    const agent = api as unknown as {
      readStamp(): unknown
      applyCommands(request: unknown): Promise<{ readonly isAccepted: boolean }>
    }
    const written = await agent.applyCommands({ expectedStamp: agent.readStamp(), commands: [{ type: 'editProject', set: { title: 'New head office' } }] })
    expect(written.isAccepted, `premise: ${OP_20_AI_WRITE}`).toBe(true)
    const afterWrite = built.loop.document()
    const heardBefore = heard.length
    standIn.at = 'beforeReplace'
    await choose(built, control)
    const view = built.last()
    expect(standIn.breaks, 'premise: the stand-in broke the take-in').toBe(1)
    expect(countOf(view, 'RS-15'), OP_20_OWN_MARK).toBe(1)
    expect(built.loop.document(), OP_20_AI_WRITE).toBe(afterWrite)
    expect(built.loop.document().scheduleData.project?.title, OP_20_AI_WRITE).toBe('New head office')
    expect(answer.pendingQuestion, OP_20_SILENT_TO_AI).toBeDefined()
    expect(heard.length, OP_20_SILENT_TO_AI).toBe(heardBefore)
    await nextOpenIsTaken(built)
  })
})

describe('IF-3 -- the same break on a file the person opened stays RS-75', () => {
  it.each([
    ['replace', 'IC-71'],
    ['merge', 'IC-72'],
  ] as const)('a %s (%s) of a chosen file that breaks before the replace tells RS-75, not RS-15', async (_way, control) => {
    const built = await shellStage()
    const before = built.loop.document()
    await built.open(built.file('theirs.json', jsonBytes(there())))
    standIn.at = 'beforeReplace'
    await choose(built, control)
    const view = built.last()
    expect(standIn.breaks, 'premise: the stand-in broke the take-in').toBe(1)
    expect(built.loop.document()).toBe(before)
    expect(raisedReasons(view)).toContain('RS-75')
    expect(raisedReasons(view)).not.toContain('RS-15')
  })
})
