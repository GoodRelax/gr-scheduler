// File: w3-t5-ws-2-four-moments-and-the-un-8-judgment.contract.test: W3 spec-only tester 5: table T-067 WS-2 -- the four moments the caller hands in, and the UN-8 judgment only WS-2 makes.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { emptyHistory } from '../../src/entity/document-model/edit-history/edit-history'
import {
  applyDocumentChange,
  type ApplyOutcome,
  type ChangeStep,
  type DocumentCommand,
  type HeldDocument,
  type SettingsLimits,
  type WriteReadiness,
} from '../../src/use-case/apply-document-change/apply-document-change'
import { SETTINGS_DEFAULTS } from '../../src/entity/document-model/document-settings/document-settings'
import startupTemplate from '../../src/framework/single-html-shell/startup-template.json'
import { bare, specTable, unbroken } from './spec-table'

const DESIGN = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '05-07-design.md'), 'utf8'))

// Spec: WS-2
const WS_2_FOUR_MOMENTS =
  ' 4 つの真偽 —— 身振りの最中・編集入力の確定前・確認の問いが立っている・通知の配布中 —— で見ること（MUST）'
const WS_2_FIRST_IN_ORDER = '拒否の理由は、この順で最初に当たったものとし、`01-04-requirements.md` の 表 T-233 の `RS-7`・`RS-8`・`RS-74`・`RS-9` とする'
const WS_2_ONLY_THIS_ROW_JUDGES =
  '`UN-8` だけから成るかの判じは本行だけが持ち、呼び手が前もって判じて書き込みを止めてはならない（MUST NOT）'
const WS_2_UN_8_DURING_A_QUESTION = '上の `UN-8` だけから成る書き込みは、問いが立っている間も拒否しない'

const ORDER: readonly {
  readonly key: keyof WriteReadiness
  readonly reason: string
  readonly rs: string
  readonly word: string
}[] = [
  { key: 'isGestureInFlight', reason: 'dragInProgress', rs: 'RS-7', word: '身振りの最中' },
  { key: 'isEditingInPlace', reason: 'inPlaceEditInProgress', rs: 'RS-8', word: '確定していない' },
  { key: 'isQuestionAsked', reason: 'questionInProgress', rs: 'RS-74', word: '確認の問い' },
  { key: 'isDeliveringNotices', reason: 'noticeDeliveryInProgress', rs: 'RS-9', word: '通知を配っている' },
]

// Spec: T-108
function kindOf(row: string): string {
  const found = specTable('T-108').rows.find((one) => one.id === row)
  const name = bare(found?.by['確定名'] ?? '')
  if (name === '') throw new Error(`table T-108 has no ${row}`)
  return name
}

const BUILT_VERSION: string = startupTemplate.grsJsonVersion

/** @purity pure */
function templateDocument(): Document {
  const read = documentFromJson(JSON.stringify(startupTemplate), BUILT_VERSION)
  if (!read.ok) throw new Error(`the startup template is not GRS JSON: ${JSON.stringify(read.faults)}`)
  return read.document
}

const START = templateDocument()
const FIRST_TASK_UID = START.scheduleData.tasks?.[0]?.uid ?? 0

// Spec: CM-111, UN-8
const ZOOM = { type: kindOf('CM-111'), set: { dayWidthPx: 2 * (SETTINGS_DEFAULTS['dayWidthPx'] as number) } } as unknown as DocumentCommand
// Spec: CM-120, UN-8
const VERTICAL_ZOOM = { type: kindOf('CM-120'), set: { verticalZoom: { ratio: 2 } } } as unknown as DocumentCommand
// Spec: CM-105, UN-13
// Why: the folded setTaskName is editTask with the name.
const RENAME = { type: kindOf('CM-105'), taskUid: FIRST_TASK_UID, set: { name: 'w3-t5 renamed' } } as unknown as DocumentCommand

const LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }
const HISTORY_LIMITS = { maxSteps: 50, maxTotalSizeBytes: 64 * 1024 * 1024 }
const CALM: WriteReadiness = { isGestureInFlight: false, isEditingInPlace: false, isQuestionAsked: false, isDeliveringNotices: false }

/** @purity non-pure */
function write(commands: readonly DocumentCommand[], moment: WriteReadiness): ApplyOutcome {
  let held: HeldDocument = { document: START, history: emptyHistory<ChangeStep>() }
  return applyDocumentChange(
    {
      defaultTaskGroupName: 'w3-t5 default task group name',
      newTaskGroupId: '00000000-0000-4000-8000-0000000000f1',
      expectedStamp: START.documentStamp,
      commands,
      moment,
      historyLimits: HISTORY_LIMITS,
      settingsLimits: LIMITS,
      editedBy: 'w3-t5',
      updatedAt: '2026-10-07T00:00:00Z',
    },
    {
      read: () => held,
      replace: (next) => {
        held = next
      },
    },
    { deliver: () => {} },
  )
}

/** @purity pure */
function refusalOf(outcome: ApplyOutcome): unknown {
  return outcome.ok ? null : outcome.refusal
}

/** @purity pure */
function everyMoment(): readonly WriteReadiness[] {
  const all: WriteReadiness[] = []
  for (let bits = 0; bits < 16; bits += 1) {
    all.push({
      isGestureInFlight: (bits & 1) !== 0,
      isEditingInPlace: (bits & 2) !== 0,
      isQuestionAsked: (bits & 4) !== 0,
      isDeliveringNotices: (bits & 8) !== 0,
    })
  }
  return all
}

/** @purity pure */
function describeMoment(moment: WriteReadiness): string {
  const on = ORDER.filter((one) => moment[one.key]).map((one) => one.key)
  return on.length === 0 ? 'nothing standing' : on.join(' + ')
}

describe('W3-T5 -- the manuscript these cases are driven by', () => {
  it.each([WS_2_FOUR_MOMENTS, WS_2_FIRST_IN_ORDER, WS_2_ONLY_THIS_ROW_JUDGES, WS_2_UN_8_DURING_A_QUESTION])(
    '05-07 table T-067 WS-2 still says: %s',
    (clause) => {
      expect(DESIGN).toContain(clause)
    },
  )

  it.each(ORDER)('table T-233 $rs is the reason for $key: its first cell names it', ({ rs, word }) => {
    const row = specTable('T-233').rows.find((one) => one.id === rs)
    expect(row?.cells[0] ?? '').toContain(word)
    expect(row?.cells.join('|') ?? '').toContain('`WS-2`')
  })
})

describe(`T-067 WS-2 "${WS_2_FOUR_MOMENTS}"`, () => {
  it.each(everyMoment().map((moment) => [describeMoment(moment), moment] as const))(
    'a write outside UN-8 with %s: refused for the first moment in the order, accepted when none stands',
    (_name, moment) => {
      const first = ORDER.find((one) => moment[one.key])
      const outcome = write([RENAME], moment)
      if (first === undefined) {
        expect(refusalOf(outcome), WS_2_FOUR_MOMENTS).toBeNull()
        return
      }
      expect(refusalOf(outcome), `${WS_2_FIRST_IN_ORDER} (${first.rs})`).toEqual({ step: 'WS-2', reason: first.reason })
    },
  )
})

describe(`T-067 WS-2 "${WS_2_ONLY_THIS_ROW_JUDGES}"`, () => {
  // Why: the caller hands the raw moments in; WS-2 alone lets an UN-8-only batch through an unsettled edit or a question.
  it.each([
    ['an unsettled edit', { ...CALM, isEditingInPlace: true }],
    ['a standing question', { ...CALM, isQuestionAsked: true }],
    ['an unsettled edit and a standing question', { ...CALM, isEditingInPlace: true, isQuestionAsked: true }],
  ] as const)('[setZoom] handed in with %s is accepted by WS-2 itself', (_name, moment) => {
    const outcome = write([ZOOM, VERTICAL_ZOOM], moment)
    expect(refusalOf(outcome), `${WS_2_ONLY_THIS_ROW_JUDGES} / ${WS_2_UN_8_DURING_A_QUESTION}`).toBeNull()
  })

  it('[setZoom, setTaskName] with a standing question is refused for the question (RS-74)', () => {
    expect(refusalOf(write([ZOOM, VERTICAL_ZOOM, RENAME], { ...CALM, isQuestionAsked: true }))).toEqual({ step: 'WS-2', reason: 'questionInProgress' })
  })

  it('[setZoom] with a gesture in flight or notice delivery is still refused: the exemption is not theirs', () => {
    expect(refusalOf(write([ZOOM, VERTICAL_ZOOM], { ...CALM, isGestureInFlight: true }))).toEqual({ step: 'WS-2', reason: 'dragInProgress' })
    expect(refusalOf(write([ZOOM, VERTICAL_ZOOM], { ...CALM, isDeliveringNotices: true }))).toEqual({ step: 'WS-2', reason: 'noticeDeliveryInProgress' })
  })
})
