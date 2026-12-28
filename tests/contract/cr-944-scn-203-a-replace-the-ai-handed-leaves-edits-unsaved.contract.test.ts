// File: cr-944-scn-203-a-replace-the-ai-handed-leaves-edits-unsaved.contract.test: CR-944 SCN-203 / IMPS-2123: a replace with the document the Agent API handed leaves edits unsaved, so N asks QN-5; a replace read from a file does not.

import { describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import {
  OPEN_CHOOSER,
  REQUIREMENTS,
  TEMPLATE_TEXT,
  jsonBytes,
  keyOfRow,
  replaceWith,
  settle,
  shellStage,
  there,
  type ShellStage,
} from './cr-610-file-flow-stage'

const SCHEMA_VERSION = (JSON.parse(TEMPLATE_TEXT) as { grsJsonVersion: string }).grsJsonVersion
const NEW_DOCUMENT_KEY = keyOfRow('SK-25')
const HANDED_TASK = 'Task 11'

const IMPS_2123_RAISES =
  '`Agent API` の `importDocument`（表 T-107 の `AM-8`）が渡した文書で、人が現在の文書を置き換えたとき（表 T-024a の `OP-3`）、`GRS` は、未保存の編集を立てること —— 置き換えた文書は、どのファイルにも書かれていない。'
const IMPS_2123_FILE_KEEPS =
  '`GRS` は、ファイルを読んで置き換えたとき（`OP-3` の置き換え・`OP-13` の読み直し・`OP-19` のドロップ）に、未保存の編集を無いものとすることを変えないこと。'

/** @purity non-pure */
async function handAndReplace(built: ShellStage): Promise<void> {
  const api = installAgentApi({ ...built.loop.agentApiSeams(), writerName: 'cr-944-agent', schemaVersion: SCHEMA_VERSION } as never)
  const asked = api.importDocument({ grsJsonText: new TextDecoder().decode(jsonBytes(there())) } as never)
  await settle()
  await built.repaint()
  expect((built.last().openModal as { surface?: string } | null)?.surface, 'premise: the person is asked how to open').toBe(OPEN_CHOOSER())
  await built.press(OPEN_CHOOSER(), 'IC-71')
  if (built.last().confirmation !== null) await built.answer('proceed')
  await settle()
  await built.repaint()
  const answer = (await asked) as { readonly isAccepted: boolean }
  expect(answer.isAccepted, 'premise: the hand-over was taken').toBe(true)
}

/** @purity pure */
function taskNamesOf(built: ShellStage): readonly (string | null)[] {
  return (built.loop.document().scheduleData.tasks ?? []).map((one) => one.name ?? null)
}

describe('IMPS-2123 (CR-944) -- the manuscript these cases are driven by', () => {
  it.each([IMPS_2123_RAISES, IMPS_2123_FILE_KEEPS])('the requirements still say: %s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

describe('Scenario: SCN-203 a replace with the document the AI handed asks QN-5 on New (CR-944)', () => {
  it('after the AI-handed replace, N asks QN-5, and "no" keeps the handed document', async () => {
    const built = await shellStage()
    expect(built.loop.hasUnsavedEdits(), 'premise: nothing edited').toBe(false)
    await handAndReplace(built)
    expect(taskNamesOf(built), 'premise: the handed document is on the screen').toEqual([HANDED_TASK])
    expect(built.loop.hasUnsavedEdits(), IMPS_2123_RAISES).toBe(true)
    await built.key(NEW_DOCUMENT_KEY)
    expect(built.last().confirmation?.question, 'SCN-203: N asks QN-5').toBe('QN-5')
    await built.answer('cancel')
    expect(taskNamesOf(built), 'SCN-203: the handed document stays').toEqual([HANDED_TASK])
    expect(built.loop.hasUnsavedEdits()).toBe(true)
  })

  it('a replace read from a chosen file still leaves nothing unsaved, so N starts anew without asking', async () => {
    const built = await shellStage()
    await handAndReplace(built)
    await replaceWith(built, built.file('plan.json', jsonBytes(there())))
    expect(built.loop.hasUnsavedEdits(), IMPS_2123_FILE_KEEPS).toBe(false)
    await built.key(NEW_DOCUMENT_KEY)
    expect(built.last().confirmation, 'SCN-203: no question').toBeNull()
    expect(taskNamesOf(built), 'SCN-203: a new document began').not.toEqual([HANDED_TASK])
  })
})
