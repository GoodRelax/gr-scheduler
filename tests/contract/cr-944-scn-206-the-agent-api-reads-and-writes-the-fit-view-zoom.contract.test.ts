// File: cr-944-scn-206-the-agent-api-reads-and-writes-the-fit-view-zoom.contract.test: CR-944 SCN-206 / OP-21: while the fit draws, readDocument answers the drawn zoom; a zoom write ends the fit and writes the drawn place as fixed.

import { describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { dayAtX } from '../../src/adapter/input-command-translator/scroll-anchors'
import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { REQUIREMENTS, TEMPLATE_TEXT, here, shellStage, type ShellStage } from './cr-610-file-flow-stage'

type Loose = Record<string, any>

const SCHEMA_VERSION = (JSON.parse(TEMPLATE_TEXT) as { grsJsonVersion: string }).grsJsonVersion
const SAVED_DAY_WIDTH = 15

const OP_21_READ = '`OP-10` の全体表示が選んだ倍率で描いている間（人も `Agent API` もまだ倍率か表示位置を選んでいない間）、`GRS` は、`Agent API` の `readDocument`'
const OP_21_WRITE = '`GRS` は、人が倍率を選んだときと同じく、`OP-10` の全体表示をやめること。'

// Spec: S-75, S-631
function automaticAtFifteen(): Document {
  const draft = JSON.parse(jsonFromDocument(here())) as Loose
  draft['documentSettings']['dayWidthPx'] = SAVED_DAY_WIDTH
  delete draft['documentSettings']['scrollPosition']
  const read = documentFromJson(JSON.stringify(draft))
  if (!read.ok) throw new Error(`the bench document is not GRS JSON: ${JSON.stringify(read.faults)}`)
  return read.document
}

/** @purity non-pure */
function agentOn(built: ShellStage) {
  return installAgentApi({ ...built.loop.agentApiSeams(), writerName: 'cr-944-agent', schemaVersion: SCHEMA_VERSION } as never) as Loose
}

/** @purity semi-pure-mutable */
function frameOf(built: ShellStage): Loose {
  const frame = built.loop.current() as Loose | null
  if (frame === null) throw new Error('the loop has run no frame')
  return frame
}

/** @purity semi-pure-mutable */
function leftDayOf(built: ShellStage): unknown {
  const frame = frameOf(built)
  return dayAtX(frame['layout'], frame['regions'].taskGroupLanes.x)
}

describe('OP-21 (CR-944) -- the manuscript these cases are driven by', () => {
  it.each([OP_21_READ, OP_21_WRITE])('the requirements still say: %s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

describe('Scenario: SCN-206 while the fit draws, the Agent API reads the drawn zoom, and a write ends the fit (CR-944)', () => {
  it('readDocument answers the drawn day width and vertical ratio; the held document keeps 15', async () => {
    const built = await shellStage({ document: automaticAtFifteen() })
    const drawn = frameOf(built)['unstoredZoom'] as Loose | null
    expect(drawn, 'premise: the fit draws the picture').not.toBeNull()
    expect(drawn?.['dayWidthPx'], 'premise: the fit zoom differs from 15').not.toBe(SAVED_DAY_WIDTH)
    const read = agentOn(built)['readDocument'](false, [], []) as Loose
    expect(read['documentSettings']['dayWidthPx']).toBe(drawn?.['dayWidthPx'])
    expect(read['documentSettings']['verticalZoom']['ratio']).toBe(drawn?.['verticalZoom']['ratio'])
    expect((built.loop.document().documentSettings as Loose)['dayWidthPx'], 'the held document keeps 15').toBe(SAVED_DAY_WIDTH)
  })

  it('writing dayWidthPx 15 (the saved value) ends the fit, redraws at 15 and writes the drawn place as fixed', async () => {
    const built = await shellStage({ document: automaticAtFifteen() })
    const api = agentOn(built)
    const leftBefore = leftDayOf(built)
    const topBefore = (frameOf(built)['layout'].taskGroups as Loose[]).find((one) => one['isPinned'] !== true)?.['taskGroupId']
    const answer = api['applyCommands']({ expectedStamp: api['readStamp'](), commands: [{ type: 'editDocumentSettings', set: { dayWidthPx: SAVED_DAY_WIDTH } }] }) as Loose
    expect(answer['isAccepted'], JSON.stringify(answer['refusal'])).toBe(true)
    await built.repaint()
    expect(frameOf(built)['unstoredZoom'], 'the fit ended').toBeNull()
    const settings = built.loop.document().documentSettings as Loose
    expect(settings['dayWidthPx']).toBe(SAVED_DAY_WIDTH)
    expect(settings['scrollPosition']?.['type']).toBe('fixed')
    expect(settings['scrollPosition']?.['topEdgeTaskGroupId']).toBe(topBefore)
    expect(leftDayOf(built), 'the left day stays').toEqual(leftBefore)
    const read = api['readDocument'](false, [], []) as Loose
    expect(read['documentSettings']['dayWidthPx']).toBe(SAVED_DAY_WIDTH)
    expect(read['documentSettings']['scrollPosition']['type']).toBe('fixed')
  })
})
