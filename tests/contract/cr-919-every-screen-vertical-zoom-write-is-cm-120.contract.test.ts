// File: cr-919-every-screen-vertical-zoom-write-is-cm-120.contract.test: CR-919: every screen write of the vertical zoom goes through CM-120, counted over src/ and run on the scroll place.

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import type { EditHistory } from '../../src/entity/document-model/edit-history/edit-history'
import type { ChangeStep, DocumentCommand, SettingsLimits } from '../../src/use-case/apply-document-change/apply-document-change'
import { planDocumentChange } from '../../src/use-case/apply-document-change/document-change-plan'
import { writeScrollPlace } from '../../src/framework/single-html-shell/document-write-gate'
import { taskGroupDocument } from '../unit/cr-541-stage'

interface CommandLiteral {
  readonly type: string
  readonly at: string
  readonly text: string
}

const GENERATED = /\/\/ <generated -- do not edit by hand>[\s\S]*?\/\/ <\/generated>/g

/** @purity non-pure */
function sourceFiles(folder: string): readonly string[] {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name)
    return statSync(path).isDirectory() ? sourceFiles(path) : path.endsWith('.ts') ? [path] : []
  })
}

/** @purity pure */
function enclosingObject(text: string, from: number): string {
  let start = from
  for (let depth = 0; start > 0; start--) {
    if (text[start] === '}') depth++
    if (text[start] === '{' && depth-- === 0) break
  }
  let end = start
  for (let depth = 0; end < text.length; end++) {
    if (text[end] === '{') depth++
    if (text[end] === '}' && --depth === 0) break
  }
  return text.slice(start, end + 1)
}

// Why: the hand-written text only; a type declaration (readonly type: ...) is no command a writer sends.
/** @purity non-pure */
function commandLiterals(types: readonly string[]): readonly CommandLiteral[] {
  return sourceFiles('src').flatMap((path) => {
    const text = readFileSync(path, 'utf8').replace(GENERATED, (region) => region.replace(/[^\n]/g, ' '))
    return types.flatMap((type) =>
      [...text.matchAll(new RegExp(`type: '${type}'`, 'g'))]
        .map((match) => ({ type, at: `${path.replace(/\\/g, '/')}:${text.slice(0, match.index).split('\n').length}`, text: enclosingObject(text, match.index ?? 0) }))
        .filter((one) => !one.text.includes('readonly type')),
    )
  })
}

const LITERALS = commandLiterals(['editDocumentSettings', 'editVerticalZoom'])
const fileOf = (one: CommandLiteral): string => one.at.slice(0, one.at.lastIndexOf(':'))

// Spec: CM-111, CM-120, ZE-12
describe('every command literal in src/ that writes the vertical zoom is CM-120', () => {
  it('src/ holds the CM-111 and CM-120 literals the count expects', () => {
    // Why: CR-947 adds the view values kept across an Agent API reopen (OP-23): 26 -> 27.
    expect(LITERALS.filter((one) => one.type === 'editDocumentSettings').length).toBe(27)
  })

  it('no CM-111 literal names verticalZoom', () => {
    expect(LITERALS.filter((one) => one.type === 'editDocumentSettings' && one.text.includes('verticalZoom')).map((one) => one.at)).toEqual([])
  })

  it('no CM-111 literal spreads a value into what it sets, so no unstored zoom rides in unseen', () => {
    expect(LITERALS.filter((one) => one.type === 'editDocumentSettings' && one.text.includes('...')).map((one) => one.at)).toEqual([])
  })

  it('the CM-120 literals are the vertical [+] and [-] road, the search jump, the scroll place and the view kept across a reopen (OP-23)', () => {
    expect(LITERALS.filter((one) => one.type === 'editVerticalZoom').map(fileOf).sort()).toEqual([
      'src/adapter/input-command-translator/zoom-and-fit.ts',
      'src/adapter/input-command-translator/zoom-and-fit.ts',
      'src/framework/single-html-shell/document-file-flow.ts',
      'src/framework/single-html-shell/document-write-gate.ts',
      'src/use-case/search-tasks/search-tasks.ts',
    ])
  })
})

const G1 = '00000000-0000-4000-8000-000000000001'
const LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }
const NO_HISTORY: EditHistory<ChangeStep> = { done: [], undone: [] }
const PLACE = { type: 'fixed', leftEdgeDay: '2026-04-02', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: G1, topEdgeTaskGroupOffsetPercent: 0 }

/** @purity non-pure */
function sentBy(unstoredZoom: unknown): readonly DocumentCommand[] {
  let sent: readonly DocumentCommand[] = []
  const hands = { writeDocument: (commands: readonly DocumentCommand[]) => { sent = commands } }
  writeScrollPlace(hands as never, PLACE as never, { unstoredZoom } as never)
  return sent
}

/** @purity non-pure */
function planned(commands: readonly DocumentCommand[]) {
  const document = taskGroupDocument([{ id: G1, parentId: null }], { verticalZoom: { ratio: 1, automaticallyShownDepth: 2 } }) as unknown as Document
  const moment = { isGestureInFlight: false, isEditingInPlace: false, isQuestionAsked: false, isDeliveringNotices: false }
  return planDocumentChange({
    defaultTaskGroupName: 'x', newTaskGroupId: '00000000-0000-4000-8000-0000000000f1', document, expectedStamp: document.documentStamp,
    commands, moment, history: NO_HISTORY, historyLimits: { maxSteps: 50, maxTotalSizeBytes: 64 * 1024 * 1024 }, settingsLimits: LIMITS,
    editedBy: 'cr-919 test', updatedAt: '2026-12-26T01:00:00Z',
  })
}

// Spec: HF-15, HF-17, CM-120, ZE-12, UN-8
describe('the scroll place written at an unstored zoom (HF-17, the task group grab) keeps the stored depth and the history', () => {
  it('Given the picture at an unstored zoom, When the place is written, Then the vertical half rides in CM-120', () => {
    const sent = sentBy({ dayWidthPx: 30, verticalZoom: { ratio: 1.5 } })
    expect(sent).toEqual([
      { type: 'editDocumentSettings', set: { dayWidthPx: 30, scrollPosition: PLACE } },
      { type: 'editVerticalZoom', set: { verticalZoom: { ratio: 1.5 } } },
    ])
  })

  it('and the plan keeps automaticallyShownDepth and adds no undo step', () => {
    const plan = planned(sentBy({ dayWidthPx: 30, verticalZoom: { ratio: 1.5 } }))
    expect(plan.ok).toBe(true)
    if (!plan.ok) return
    expect(plan.document.documentSettings?.verticalZoom).toEqual({ ratio: 1.5, automaticallyShownDepth: 2 })
    expect(plan.history.done).toHaveLength(0)
  })

  it('Given the picture at the stored zoom, When the place is written, Then only the place is written', () => {
    expect(sentBy(null)).toEqual([{ type: 'editDocumentSettings', set: { scrollPosition: PLACE } }])
  })
})
