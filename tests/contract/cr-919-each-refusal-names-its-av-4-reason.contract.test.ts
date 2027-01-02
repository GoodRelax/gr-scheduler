// File: cr-919-each-refusal-names-its-av-4-reason.contract.test: CR-919: each refused date names its AV-4 reason, and a refused batch leaves the document as it was.

import { afterEach, describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { exportStage, restoreAnimationFrames, templateDocument } from './w3-t3-frame-stage'

afterEach(restoreAnimationFrames)

type Loose = Record<string, unknown>

const G = '64bcd1da-30f6-52ae-b93b-4435c8b3abf7'
const place = (leftEdgeDay: string): Loose => ({ type: 'fixed', leftEdgeDay, leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: G, topEdgeTaskGroupOffsetPercent: 0 })
const reversedActual = { type: 'setTaskProgressStatus', taskUid: 3, progressStatus: 'finished', actualStart: '2026-06-01T08:00:00', actualFinish: '2026-05-01T17:00:00' }

// Spec: AV-4, AV-22, S-77, FX-1, IV-10, IV-14, IV-21, JDG-4473
const CASES: readonly (readonly [string, readonly Loose[], number, string])[] = [
  ['an unreadable leftEdgeDay', [{ type: 'editDocumentSettings', set: { scrollPosition: place('2026-13-45') } }], 0, 'unusableDate'],
  ['a leftEdgeDay in words', [{ type: 'editDocumentSettings', set: { scrollPosition: place('tomorrow') } }], 0, 'unusableDate'],
  ['a leftEdgeDay with a time', [{ type: 'editDocumentSettings', set: { scrollPosition: place('2026-04-02T08:00:00') } }], 0, 'unusableDate'],
  ['a leftEdgeDay before the accepted days', [{ type: 'editDocumentSettings', set: { scrollPosition: place('1800-12-09') } }], 0, 'unusableDate'],
  ['a plan finish before its start', [{ type: 'editTask', taskUid: 3, set: { finish: '2026-04-01T17:00:00' } }], 0, 'finishBeforeStart'],
  ['a plan finish at the instant of its start', [{ type: 'editTask', taskUid: 3, set: { start: '2026-04-01T08:00:00', finish: '2026-04-01T08:00:00' } }], 0, 'zeroLengthTask'],
  ['an actual finish before its actual start', [reversedActual], 0, 'actualFinishBeforeActualStart'],
  ['a fit day range whose last day is before its first', [{ type: 'editDocumentSettings', set: { fitDayRange: { type: 'fixed', firstDay: '2026-05-01', lastDay: '2026-04-01' } } }], 0, 'lastDayBeforeFirstDay'],
  [
    'a highlight box whose last day is before its first',
    [{ type: 'createHighlightBox', highlightBoxId: '00000000-0000-4000-8000-0000000000aa', firstDay: '2026-05-01', lastDay: '2026-04-01', firstTaskGroupId: G, lastTaskGroupId: G }],
    0,
    'lastDayBeforeFirstDay',
  ],
  ['an unreadable status date', [{ type: 'editProject', set: { statusDate: 'yesterday' } }], 0, 'unusableDate'],
  ['a good write, then a bad date', [{ type: 'editProject', set: { title: 'must not land' } }, { type: 'editTask', taskUid: 3, set: { finish: 'nope' } }], 1, 'unusableDate'],
  ['a vertical zoom, then a bad date', [{ type: 'verticalZoomIn' }, { type: 'editTask', taskUid: 3, set: { finish: 'nope' } }], 1, 'unusableDate'],
  [
    'a fit, a vertical zoom and a write, then a bad date',
    [{ type: 'zoomToFit' }, { type: 'verticalZoomOut' }, { type: 'editProject', set: { title: 'x' } }, { type: 'editTask', taskUid: 3, set: { start: 'nope' } }],
    3,
    'unusableDate',
  ],
  ['a shift, then a reversed actual', [{ type: 'shiftScheduleByElapsedMinutes', elapsedMinutes: 60 }, reversedActual], 1, 'actualFinishBeforeActualStart'],
]

describe('a refused command names the AV-4 reason of what it got wrong, at the index it was sent', () => {
  it.each(CASES)('Given %s, Then the batch is refused at the right index with the right reason and nothing lands', async (_name, commands, index, reason) => {
    const stage = exportStage(templateDocument())
    const api = installAgentApi({ ...stage.loop.agentApiSeams(), writerName: 'cr-919 refusals', schemaVersion: '2026-01-01T00:00:00Z' } as never)
    await stage.pointAt(3, 3)
    const before = JSON.stringify(stage.loop.document())
    const outcome = api.applyCommands({ expectedStamp: api.readStamp(), commands } as never) as Loose
    await stage.pointAt(3, 3)
    expect(outcome['isAccepted']).toBe(false)
    const refusal = outcome['refusal'] as Loose
    expect(refusal['reason']).toBe('commandRefused')
    const inner = (refusal['commandRefusals'] as readonly Loose[]).map((one) => [one['commandIndex'], one['commandType'], one['reason']])
    expect(inner).toEqual([[index, commands[index]?.['type'], reason]])
    expect(JSON.stringify(stage.loop.document()), 'the document is as it was').toBe(before)
  })
})
