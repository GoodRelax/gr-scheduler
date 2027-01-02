// File: cr-851-fix-14-the-parent-progress-tolerance-field.test: CR-851 apply 4 spec-only cases: FR-131 -- the settings face field for the parent-task progress tolerance (FO-12, K-140, S-487, CM-111, UN-13).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { commandFromFieldCommit } from '../../src/adapter/input-command-translator/field-commit'
import type { InputContext } from '../../src/adapter/input-command-translator/input-command-translator'
import type { FieldCommit, PropertyField } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { NOT_STORED_LIMITS, emptyHistory, stepCount, type HistoryLimits } from '../../src/entity/document-model/edit-history/edit-history'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { emptyScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import {
  applyDocumentChange,
  replaceDocument,
  type ApplyOutcome,
  type ChangeAudience,
  type ChangeStep,
  type DocumentCommand,
  type DocumentHolder,
  type HeldDocument,
  type SettingsLimits,
} from '../../src/use-case/apply-document-change/apply-document-change'
import { NOT_STORED_ZOOM_BOUNDS } from '../../src/use-case/edit-document/edit-document'
import { bare, specTable } from './spec-table'
import { LANGUAGES, settingLabel, settingsPanel, TEMPLATE, type Loose } from './cr-754-stage'

// Spec: FR-131, IMPS-572, IMPS-573, IMPS-574, IMPS-575, IMPS-576, IMPS-577
const K_140 = 'K-140'
const TOLERANCE = 'parentChildTaskProgressGapTolerance'
const inDays = (workingDays: number): Loose => ({ workingDays, minutes: 0 })

// Spec: S-487, S-674
// Why: the range and the default are read from the settings manuscript row, not typed here.
const SETTINGS_MANUSCRIPT: unknown = JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'settings.json'), 'utf8'))
const rowsOf = (node: unknown): readonly Loose[] => {
  if (Array.isArray(node)) return node.flatMap(rowsOf)
  if (node !== null && typeof node === 'object') {
    const one = node as Loose
    return [...(typeof one['id'] === 'string' ? [one] : []), ...Object.values(one).flatMap(rowsOf)]
  }
  return []
}
const S_674_ROW = rowsOf(SETTINGS_MANUSCRIPT).find((one) => one['id'] === 'S-674') as Loose
const S_674_MIN = Number(S_674_ROW['min']['num'])
const S_674_DEFAULT = Number(S_674_ROW['default']['num'])

// Spec: T-108
const CM_111 = bare(specTable('T-108').rows.find((one) => one.id === 'CM-111')?.by['確定名'] ?? '')

const toleranceOf = (document: Document): unknown => (document.documentSettings as Loose | undefined)?.['delayDiagnosisSettings']?.[TOLERANCE]

const START: Document = TEMPLATE

const contextOf = (document: Document): InputContext =>
  ({ document, screen: { ...emptyScreenSession.screen, themePreference: 'light' }, selection: emptySelection() }) as unknown as InputContext

const SETTINGS_LIMITS: SettingsLimits = {
  zoomMin: NOT_STORED_ZOOM_BOUNDS['S-97'],
  zoomMax: NOT_STORED_ZOOM_BOUNDS['S-98'],
  taskGroupLanesWidthWithoutTaskGroupPanel: 982,
}
const STEP_BYTES = Buffer.byteLength(JSON.stringify(START), 'utf8')
const ROOMY_LIMITS: HistoryLimits = { maxSteps: NOT_STORED_LIMITS['S-94'], maxTotalSizeBytes: STEP_BYTES * (NOT_STORED_LIMITS['S-94'] + 4) }
const CALM = { isGestureInFlight: false, isEditingInPlace: false, isQuestionAsked: false, isDeliveringNotices: false }

interface Bench {
  readonly held: HeldDocument
  write(commands: readonly DocumentCommand[]): ApplyOutcome
  undo(): Document
  depth(): number
}

/** @purity non-pure */
function bench(document: Document = START): Bench {
  let held: HeldDocument = { document, history: emptyHistory<ChangeStep>() }
  let writes = 0
  const holder: DocumentHolder = { read: () => held, replace: (next) => void (held = next) }
  const audience: ChangeAudience = { deliver: () => {} }
  return {
    get held() {
      return held
    },
    write: (commands) => {
      writes += 1
      return applyDocumentChange(
        {
          defaultTaskGroupName: 'fixture default task group name',
          newTaskGroupId: '00000000-0000-4000-8000-0000000000f1',
          expectedStamp: held.document.documentStamp,
          commands,
          moment: CALM,
          historyLimits: ROOMY_LIMITS,
          settingsLimits: SETTINGS_LIMITS,
          editedBy: 'the case at the panel',
          updatedAt: new Date(Date.UTC(2026, 10, 29, 0, 0, writes)).toISOString().replace(/\.\d{3}Z$/, 'Z'),
        },
        holder,
        audience,
      )
    },
    undo: () => {
      const outcome = replaceDocument(
        {
          defaultTaskGroupName: 'fixture default task group name',
          newTaskGroupId: 'fresh-task-group',
          expectedStamp: held.document.documentStamp,
          moment: CALM,
          call: { row: 'RD-1' },
        },
        holder,
        audience,
      )
      if (!outcome.ok) throw new Error(`the undo was refused: ${JSON.stringify(outcome.refusal)}`)
      return outcome.document
    },
    depth: () => stepCount(held.history),
  }
}

const fieldOf = (language: 'ja' | 'en', settings: Loose = {}): PropertyField => {
  const found = settingsPanel({ language, settings }).fields.filter((one) => one.name === settingLabel(K_140, language))
  if (found.length !== 1) throw new Error(`premise: one field named by ${K_140} stands on the settings face, got ${found.length}`)
  return found[0] as PropertyField
}

// Why: the commit is handed the field's OWN control key, as the screen does when the person types.
const typed = (text: string, document: Document = START): readonly DocumentCommand[] => {
  const control = fieldOf('ja').controls[0]
  if (control === undefined) throw new Error('premise: the field has a control')
  return commandFromFieldCommit({ row: K_140, key: control.key, text } as FieldCommit, contextOf(document))
}

describe('FR-131 -- the manuscript rows these cases read', () => {
  it('premise: S-674 is a whole number of working days, at least 0, default 1; CM-111 is the writing command', () => {
    expect([S_674_MIN, S_674_DEFAULT]).toEqual([0, 1])
    expect(CM_111).not.toBe('')
  })
})

describe('FR-131 IMPS-572 / IMPS-576 / IMPS-573 -- the field on the settings face', () => {
  // Spec: IMPS-576
  it.each(LANGUAGES)('%s: one field named by the K-140 word, one text control that takes d / h / m', (language) => {
    const field = fieldOf(language)
    expect(field.controls.map((one) => one.kind)).toEqual(['text'])
  })

  // Spec: IMPS-573, S-487
  it.each([
    ['absent from the document', {}, S_674_DEFAULT],
    ['stored 0', { delayDiagnosisSettings: { [TOLERANCE]: inDays(0) } }, 0],
    ['stored 4', { delayDiagnosisSettings: { [TOLERANCE]: inDays(4) } }, 4],
  ] as const)('the field shows the number it reads: %s', (_name, settings, shown) => {
    expect(fieldOf('ja', settings as unknown as Loose).controls[0]?.text).toBe(String(shown))
  })
})

describe('FR-131 IMPS-574 / UN-13 -- typing a value writes the schema key once', () => {
  // Spec: IMPS-574
  it.each([
    ['3', 3],
    ['0', 0],
    ['10', 10],
  ] as const)('typing %s: one CM-111 command setting delayDiagnosisSettings.%s only', (text, value) => {
    const commands = typed(text)
    expect(commands).toHaveLength(1)
    const command = commands[0] as unknown as { readonly type: string; readonly set?: Loose }
    expect(command.type).toBe(CM_111)
    expect(command.set).toEqual({ delayDiagnosisSettings: { [TOLERANCE]: inDays(value) } })
  })

  // Spec: IMPS-575
  it('writing it stores the key in the document, as one undoable step each, and one undo takes one step back', () => {
    const one = bench()
    const before = toleranceOf(START)
    expect(one.write(typed('3')).ok).toBe(true)
    expect(toleranceOf(one.held.document)).toEqual(inDays(3))
    expect(one.depth()).toBe(1)
    expect(one.write(typed('5')).ok).toBe(true)
    expect(toleranceOf(one.held.document)).toEqual(inDays(5))
    expect(one.depth()).toBe(2)
    expect(toleranceOf(one.undo())).toEqual(inDays(3))
    expect(toleranceOf(one.undo())).toBe(before)
  })
})

describe('FR-131 IMPS-577 -- a value below 0 or not a whole number is refused', () => {
  // Spec: IMPS-577
  it.each(['-1', '-0.5', '1.5', '2.25', 'abc'])('typing %s writes nothing: no command, or a command CM-111 refuses', (text) => {
    const one = bench()
    const commands = typed(text)
    if (commands.length > 0) expect(one.write(commands).ok, `the write of ${text}`).toBe(false)
    expect(toleranceOf(one.held.document)).toBe(toleranceOf(START))
    expect(one.depth()).toBe(0)
  })
})
