// File: cr-848-a-custom-color-derives-its-other-theme-side.test: CR-848 answer a: a custom color picked on one theme side derives the other side (T-017b CV-2 to CV-5, CV-8; IMPS-143), read from the spec only.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument, startupChoiceAsRead } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import type { EditHistory } from '../../src/entity/document-model/edit-history/edit-history'
import {
  completedCustomColor,
  customColorChosen,
  customColorForThemeOf,
  oppositeSideHexOf,
  withCompletedCustomColors,
} from '../../src/entity/document-model/schedule/schedule'
import type { ChangeStep, DocumentCommand } from '../../src/use-case/apply-document-change/apply-document-change'
import { applyDocumentChange, type ChangeAudience, type DocumentHolder, type HeldDocument } from '../../src/use-case/apply-document-change/apply-document-change'
import { planDocumentChange, planDocumentReplacement } from '../../src/use-case/apply-document-change/document-change-plan'
import {
  advanceScreenSession,
  emptyScreenSession,
  type ScreenSession,
  type SessionEvent,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import { chooseStartupDocument } from '../../src/use-case/choose-startup-document/choose-startup-document'
import { heldDocumentOf } from '../fixtures/grs-json-file-document'

const TEMPLATE_TEXT = readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8')
const MARK = 'isCalculatedFromOppositeColorScheme'
const CALM = { isGestureInFlight: false, isEditingInPlace: false, isQuestionAsked: false, isDeliveringNotices: false }
const EMPTY_HISTORY: EditHistory<ChangeStep> = { done: [], undone: [] }
const HISTORY_LIMITS = { maxSteps: 50, maxTotalSizeBytes: 64 * 1024 * 1024 }
const LIMITS = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }

type Loose = Record<string, any>

// Why: a document with the given task fill, built without the codec so that the color is exactly as handed.
function documentWithFill(color: unknown): Document {
  const raw = heldDocumentOf(JSON.parse(TEMPLATE_TEXT)) as Loose
  raw.scheduleData.tasks[0].grs.style.fill.color = color
  return raw as unknown as Document
}

const fillOf = (document: Document): Loose => (document.scheduleData.tasks![0] as Loose).grs.style.fill.color

const LIGHT_ONLY = { type: 'custom', light: { hexColor: '#c0504d' } }
const DARK_ONLY = { type: 'custom', dark: { hexColor: '#e08080' } }
const CALCULATED_DARK = { hexColor: '#b2423f', [MARK]: true }
const CALCULATED_LIGHT = { hexColor: '#7f1f1f', [MARK]: true }

const replacement = (document: Document) =>
  planDocumentReplacement({
    defaultTaskGroupName: 'Task group',
    newTaskGroupId: 'fresh-task-group',
    held: { document: documentWithFill({ type: 'theme' }), history: EMPTY_HISTORY },
    expectedStamp: null,
    moment: CALM,
    call: { row: 'RD-6', document },
  } as never)

describe('the other side of a custom color is worked out from the HSL lightness', () => {
  // Spec: CV-3
  it.each([
    ['light #c0504d gives dark #b2423f', '#c0504d', '#b2423f'],
    ['dark #e08080 gives light #7f1f1f', '#e08080', '#7f1f1f'],
    ['light #2060a0 gives dark #5f9fdf', '#2060a0', '#5f9fdf'],
  ])('%s', (_name, from, to) => {
    expect(oppositeSideHexOf(from)).toBe(to)
  })

  // Spec: CV-3
  it('the same formula runs both ways, so a value goes there and nearly back', () => {
    expect(oppositeSideHexOf('#b2423f')).toBe('#c0504d')
    expect(oppositeSideHexOf('#5f9fdf')).toBe('#2060a0')
  })

  // Spec: CV-3
  it('the result is a lowercase #rrggbb', () => {
    for (const hex of ['#C0504D', '#2060A0', '#123456', '#fedcba']) {
      expect(oppositeSideHexOf(hex)).toMatch(/^#[0-9a-f]{6}$/)
    }
  })
})

describe('picking a custom color decides which side the person chose and which is calculated', () => {
  const PREVIOUS = {
    state1: { type: 'custom', light: { hexColor: '#2060a0' }, dark: { hexColor: '#5f9fdf', [MARK]: true } },
    state2: { type: 'custom', light: { hexColor: '#7f1f1f', [MARK]: true }, dark: { hexColor: '#e08080' } },
    state3: { type: 'custom', light: { hexColor: '#c0504d' }, dark: { hexColor: '#e08080' } },
  }

  // Spec: CV-4, CV-2
  it.each([
    ['undefined', undefined],
    ['a palette color', { type: 'palette', name: 'red' }],
    ['the theme color', { type: 'theme' }],
  ])('a new pick over %s in the light theme keeps the light side and calculates the dark side with the mark', (_name, previous) => {
    const picked = customColorChosen(previous as never, '#c0504d', false)
    expect(picked).toEqual({ type: 'custom', light: { hexColor: '#c0504d' }, dark: CALCULATED_DARK })
    expect(picked!.light).not.toHaveProperty(MARK)
  })

  // Spec: CV-4, CV-2
  it.each([
    ['undefined', undefined],
    ['a palette color', { type: 'palette', name: 'red' }],
    ['the theme color', { type: 'theme' }],
  ])('a new pick over %s in the dark theme keeps the dark side and calculates the light side with the mark', (_name, previous) => {
    const picked = customColorChosen(previous as never, '#e08080', true)
    expect(picked).toEqual({ type: 'custom', light: CALCULATED_LIGHT, dark: { hexColor: '#e08080' } })
    expect(picked!.dark).not.toHaveProperty(MARK)
  })

  // Spec: CV-4
  it('state 1, a light pick: the light side is the new value and the dark side is calculated again', () => {
    expect(customColorChosen(PREVIOUS.state1 as never, '#c0504d', false)).toEqual({
      type: 'custom',
      light: { hexColor: '#c0504d' },
      dark: CALCULATED_DARK,
    })
  })

  // Spec: CV-4
  it('state 1, a dark pick: both sides are the person\'s, without a mark, and the light side is kept', () => {
    const picked = customColorChosen(PREVIOUS.state1 as never, '#e08080', true)
    expect(picked).toEqual({ type: 'custom', light: { hexColor: '#2060a0' }, dark: { hexColor: '#e08080' } })
    expect(JSON.stringify(picked)).not.toContain(MARK)
  })

  // Spec: CV-4
  it('state 2, a light pick: both sides are the person\'s, without a mark, and the dark side is kept', () => {
    const picked = customColorChosen(PREVIOUS.state2 as never, '#c0504d', false)
    expect(picked).toEqual({ type: 'custom', light: { hexColor: '#c0504d' }, dark: { hexColor: '#e08080' } })
    expect(JSON.stringify(picked)).not.toContain(MARK)
  })

  // Spec: CV-4
  it('state 2, a dark pick: the dark side is the new value and the light side is calculated again', () => {
    expect(customColorChosen(PREVIOUS.state2 as never, '#5f9fdf', true)).toEqual({
      type: 'custom',
      light: { hexColor: '#2060a0', [MARK]: true },
      dark: { hexColor: '#5f9fdf' },
    })
  })

  // Spec: CV-4
  it('state 3, a light pick keeps the dark side, and neither side is marked', () => {
    const picked = customColorChosen(PREVIOUS.state3 as never, '#2060a0', false)
    expect(picked).toEqual({ type: 'custom', light: { hexColor: '#2060a0' }, dark: { hexColor: '#e08080' } })
    expect(JSON.stringify(picked)).not.toContain(MARK)
  })

  // Spec: CV-4
  it('state 3, a dark pick keeps the light side, and neither side is marked', () => {
    const picked = customColorChosen(PREVIOUS.state3 as never, '#5f9fdf', true)
    expect(picked).toEqual({ type: 'custom', light: { hexColor: '#c0504d' }, dark: { hexColor: '#5f9fdf' } })
    expect(JSON.stringify(picked)).not.toContain(MARK)
  })

  // Spec: CV-2
  it.each(['red', '#fff', '#12345', '#1234567', '#gggggg', '', 'c0504d'])('a pick of %j that is not #rrggbb commits nothing', (text) => {
    expect(customColorChosen(undefined, text, false)).toBeNull()
    expect(customColorChosen(undefined, text, true)).toBeNull()
  })
})

describe('completing a custom color that lacks a side', () => {
  // Spec: CV-3, CV-2
  it('a light-only color gets a calculated dark side with the mark, and the light side stays unmarked', () => {
    expect(completedCustomColor(LIGHT_ONLY as never)).toEqual({
      type: 'custom',
      light: { hexColor: '#c0504d' },
      dark: CALCULATED_DARK,
    })
  })

  // Spec: CV-3, CV-2
  it('a dark-only color gets a calculated light side with the mark, and the dark side stays unmarked', () => {
    expect(completedCustomColor(DARK_ONLY as never)).toEqual({
      type: 'custom',
      light: CALCULATED_LIGHT,
      dark: { hexColor: '#e08080' },
    })
  })

  // Spec: CV-3
  it('a whole color comes back as the same reference', () => {
    const whole = { type: 'custom', light: { hexColor: '#c0504d' }, dark: { hexColor: '#e08080' } }
    expect(completedCustomColor(whole as never)).toBe(whole)
  })

  // Spec: CV-3, CV-4
  it('marks on both sides are kept as they are and not fixed', () => {
    const odd = { type: 'custom', light: { hexColor: '#c0504d', [MARK]: true }, dark: { hexColor: '#123456', [MARK]: true } }
    const completed = completedCustomColor(odd as never)
    expect(completed).toBe(odd)
    expect(completed).toEqual({ type: 'custom', light: { hexColor: '#c0504d', [MARK]: true }, dark: { hexColor: '#123456', [MARK]: true } })
  })
})

describe('completing every custom color in a tree', () => {
  // Spec: CV-3
  it('walks task fill, stroke, task group color and nested arrays', () => {
    const tree = {
      tasks: [{ style: { fill: { color: LIGHT_ONLY }, stroke: { color: DARK_ONLY } } }],
      taskGroups: [{ style: { color: LIGHT_ONLY } }],
      nested: [[{ deeper: [{ color: DARK_ONLY }] }]],
    }
    const done = withCompletedCustomColors(tree) as typeof tree
    expect(done.tasks[0]!.style.fill.color).toEqual({ type: 'custom', light: { hexColor: '#c0504d' }, dark: CALCULATED_DARK })
    expect(done.tasks[0]!.style.stroke.color).toEqual({ type: 'custom', light: CALCULATED_LIGHT, dark: { hexColor: '#e08080' } })
    expect(done.taskGroups[0]!.style.color).toEqual({ type: 'custom', light: { hexColor: '#c0504d' }, dark: CALCULATED_DARK })
    expect((done.nested[0]![0] as Loose).deeper[0].color).toEqual({ type: 'custom', light: CALCULATED_LIGHT, dark: { hexColor: '#e08080' } })
  })

  // Spec: CV-3
  it('leaves the given tree as it was', () => {
    const tree = { color: LIGHT_ONLY }
    const before = structuredClone(tree)
    withCompletedCustomColors(tree)
    expect(tree).toEqual(before)
  })

  // Spec: CV-3
  it('returns the same reference when no color lacks a side', () => {
    const tree = {
      tasks: [{ style: { fill: { color: { type: 'theme' } }, stroke: { color: { type: 'palette', name: 'red' } } } }],
      kept: [{ color: { type: 'custom', light: { hexColor: '#c0504d' }, dark: { hexColor: '#e08080' } } }],
    }
    expect(withCompletedCustomColors(tree)).toBe(tree)
  })
})

describe('opening a document with a one-sided custom color', () => {
  // Spec: CV-3
  it('a replacement (RD-6) holds both sides, the calculated one with the mark', () => {
    const plan = replacement(documentWithFill(LIGHT_ONLY))
    expect(plan.ok).toBe(true)
    if (!plan.ok) return
    expect(fillOf(plan.next.document)).toEqual({ type: 'custom', light: { hexColor: '#c0504d' }, dark: CALCULATED_DARK })
  })

  // Spec: CV-3
  it('the open gives the history no step', () => {
    const plan = replacement(documentWithFill(LIGHT_ONLY))
    if (!plan.ok) throw new Error('premise: the replacement is accepted')
    expect(plan.next.history.done).toHaveLength(0)
    expect(plan.next.history.undone).toHaveLength(0)
  })

  // Spec: CV-3
  it('a document that is whole already is held as the same reference', () => {
    const whole = documentWithFill({ type: 'custom', light: { hexColor: '#c0504d' }, dark: { hexColor: '#e08080' } })
    const plan = replacement(whole)
    if (!plan.ok) throw new Error('premise: the replacement is accepted')
    expect(plan.next.document).toBe(whole)
  })

  // Spec: CV-3
  it('the startup document is read with the embedded document completed', () => {
    const choice = chooseStartupDocument({
      embedded: { kind: 'read', document: documentWithFill(LIGHT_ONLY) },
      handed: { kind: 'none' },
      template: documentFromJsonOrThrow(TEMPLATE_TEXT),
    } as never)
    expect(fillOf(startupChoiceAsRead(choice).document)).toEqual({ type: 'custom', light: { hexColor: '#c0504d' }, dark: CALCULATED_DARK })
  })

  // Spec: CV-3
  it('the startup document is read with a handed dark-only document given a calculated light side', () => {
    const choice = chooseStartupDocument({
      embedded: { kind: 'none' },
      handed: { kind: 'read', document: documentWithFill(DARK_ONLY) },
      template: documentFromJsonOrThrow(TEMPLATE_TEXT),
    } as never)
    expect(fillOf(startupChoiceAsRead(choice).document)).toEqual({ type: 'custom', light: CALCULATED_LIGHT, dark: { hexColor: '#e08080' } })
  })
})

function documentFromJsonOrThrow(text: string): Document {
  const read = documentFromJson(text)
  if (!read.ok) throw new Error('premise: the template decodes')
  return read.document
}

describe('a command that writes a one-sided custom color', () => {
  // Spec: CV-3
  it('is held with both sides, the calculated one marked', () => {
    const document = documentFromJsonOrThrow(TEMPLATE_TEXT)
    const taskUid = document.scheduleData.tasks![0]!.uid
    const command = { type: 'editTaskStyle', taskUid, set: { fill: { color: LIGHT_ONLY, opacityPercent: 100 } } } as unknown as DocumentCommand
    const plan = planDocumentChange({
      defaultTaskGroupName: 'Task group',
      newTaskGroupId: '00000000-0000-4000-8000-0000000000f2',
      document,
      expectedStamp: document.documentStamp,
      commands: [command],
      moment: CALM,
      history: EMPTY_HISTORY,
      historyLimits: HISTORY_LIMITS,
      settingsLimits: LIMITS,
      editedBy: 'agent',
      updatedAt: '2026-12-07T01:00:00Z',
    } as never)
    if (!plan.ok) throw new Error(`premise: the command is accepted, was ${JSON.stringify(plan.refusal)}`)
    expect(fillOf(plan.document)).toEqual({ type: 'custom', light: { hexColor: '#c0504d' }, dark: CALCULATED_DARK })
  })
})

describe('saving a document with a calculated side', () => {
  // Spec: CV-3, IMPS-143
  it('writes the calculated side with its hexColor and the mark, and the chosen side without a mark', () => {
    const completed = withCompletedCustomColors(documentWithFill(LIGHT_ONLY))
    const written = jsonFromDocument(completed)
    const raw = JSON.parse(written) as Loose
    expect(raw.scheduleData.tasks[0].grs.style.fill.color).toEqual({
      type: 'custom',
      light: { hexColor: '#c0504d' },
      dark: { hexColor: '#b2423f', [MARK]: true },
    })
  })

  // Spec: IMPS-143
  it('writes the same shape as before for everything else: a theme fill stays a bare type', () => {
    const document = documentFromJsonOrThrow(TEMPLATE_TEXT)
    const written = jsonFromDocument(document)
    const raw = JSON.parse(written) as Loose
    expect(raw.scheduleData.tasks[0].grs.style.fill.color).toEqual({ type: 'theme' })
  })
})

describe('the drawn value of a whole custom color is the side of the theme now drawn', () => {
  const whole = { type: 'custom', light: { hexColor: '#c0504d' }, dark: { hexColor: '#e08080' } }

  // Spec: CV-3
  it('the light theme draws the light side', () => {
    expect(customColorForThemeOf(whole as never, false)).toBe('#c0504d')
  })

  // Spec: CV-3
  it('the dark theme draws the dark side', () => {
    expect(customColorForThemeOf(whole as never, true)).toBe('#e08080')
  })

  // Spec: CV-3
  it('a calculated side is drawn as the value it holds, not worked out again', () => {
    const made = { type: 'custom', light: { hexColor: '#c0504d' }, dark: { hexColor: '#010203', [MARK]: true } }
    expect(customColorForThemeOf(made as never, true)).toBe('#010203')
  })
})

// Why: RD-3 and RD-4 take an ImportCall; the incoming and the held documents come from the template, so only the color differs.
const IMPORT_BASE = {
  format: 'grsJson',
  isValidationPassed: true,
  isAnotherOpenInProgress: false,
  isUnsavedEditsDiscardConfirmed: true,
  importSessionId: 'session-cr-848',
}

function defaultSettingsOf(): Loose {
  return documentFromJsonOrThrow(TEMPLATE_TEXT).documentSettings as unknown as Loose
}

function importPlan(row: 'RD-3' | 'RD-4', incoming: Document) {
  const held: HeldDocument = { document: documentWithFill({ type: 'theme' }), history: EMPTY_HISTORY }
  const importing =
    row === 'RD-3'
      ? { ...IMPORT_BASE, incoming, choice: 'merge', merge: { mapping: { kind: 'allSame' } }, defaultSettings: defaultSettingsOf() }
      : { ...IMPORT_BASE, incoming, choice: 'replace', merge: null, defaultSettings: defaultSettingsOf() }
  const call =
    row === 'RD-3'
      ? { row, importing, historyLimits: HISTORY_LIMITS, editedBy: 'the case', updatedAt: '2026-12-07T01:00:00Z' }
      : { row, importing }
  return planDocumentReplacement({
    defaultTaskGroupName: 'Task group',
    newTaskGroupId: 'fresh-task-group',
    held,
    expectedStamp: null,
    moment: CALM,
    call,
  } as never)
}

describe('opening by merge or by replace completes a one-sided custom color', () => {
  // Spec: CV-3, RD-3
  it('a merge (RD-3) holds both sides of an incoming light-only task fill, the dark side marked', () => {
    const plan = importPlan('RD-3', documentWithFill(LIGHT_ONLY))
    if (!plan.ok) throw new Error(`premise: the merge is accepted, was ${JSON.stringify(plan.refusal)}`)
    expect(fillOf(plan.next.document)).toEqual({ type: 'custom', light: { hexColor: '#c0504d' }, dark: CALCULATED_DARK })
  })

  // Spec: CV-3, RD-4
  it('a replace (RD-4) holds both sides of a light-only task fill, the dark side marked', () => {
    const plan = importPlan('RD-4', documentWithFill(LIGHT_ONLY))
    if (!plan.ok) throw new Error(`premise: the replace is accepted, was ${JSON.stringify(plan.refusal)}`)
    expect(fillOf(plan.next.document)).toEqual({ type: 'custom', light: { hexColor: '#c0504d' }, dark: CALCULATED_DARK })
  })

  // Spec: CV-3, RD-4
  it('a replace (RD-4) leaves the history empty', () => {
    const plan = importPlan('RD-4', documentWithFill(LIGHT_ONLY))
    if (!plan.ok) throw new Error('premise: the replace is accepted')
    expect(plan.next.history.done).toHaveLength(0)
    expect(plan.next.history.undone).toHaveLength(0)
  })
})

describe('a command through the document holder with a one-sided custom color', () => {
  // Spec: CV-3
  it('the document the holder keeps and the one handed to the audience hold both sides, the calculated one marked', () => {
    const document = documentFromJsonOrThrow(TEMPLATE_TEXT)
    let held: HeldDocument = { document, history: EMPTY_HISTORY }
    const delivered: Document[] = []
    const holder: DocumentHolder = { read: () => held, replace: (next) => void (held = next) }
    const audience: ChangeAudience = { deliver: (doc) => void delivered.push(doc) }
    const taskUid = document.scheduleData.tasks![0]!.uid
    const outcome = applyDocumentChange(
      {
        defaultTaskGroupName: 'Task group',
        newTaskGroupId: '00000000-0000-4000-8000-0000000000f3',
        expectedStamp: document.documentStamp,
        commands: [{ type: 'editTaskStyle', taskUid, set: { fill: { color: DARK_ONLY, opacityPercent: 100 } } }] as never,
        moment: CALM,
        historyLimits: HISTORY_LIMITS,
        settingsLimits: LIMITS,
        editedBy: 'agent',
        updatedAt: '2026-12-07T01:00:00Z',
      } as never,
      holder,
      audience,
    )
    if (!outcome.ok) throw new Error(`premise: the command is accepted, was ${JSON.stringify(outcome.refusal)}`)
    const expected = { type: 'custom', light: CALCULATED_LIGHT, dark: { hexColor: '#e08080' } }
    expect(fillOf(held.document)).toEqual(expected)
    expect(fillOf(delivered[0]!)).toEqual(expected)
  })
})

describe('opening does not make the document unsaved', () => {
  const landed = {
    type: 'documentOpenApplied',
    droppedTaskNames: [],
    missingTaskNames: [],
    reportedCounts: [],
    openedFileName: null,
    openChoice: 'replace',
  }

  // Spec: CV-3
  it('after a replace that completed a light-only file, the open lands and the unsaved state stays nothingUnsaved', () => {
    const plan = importPlan('RD-4', documentWithFill(LIGHT_ONLY))
    if (!plan.ok) throw new Error('premise: the replace is accepted')
    expect(fillOf(plan.next.document).dark).toEqual(CALCULATED_DARK)
    const flow = (emptyScreenSession as unknown as Loose)['fileFlow'] as Loose
    const session = { ...(emptyScreenSession as unknown as Loose), fileFlow: { ...flow, currentUnsavedEditsState: { kind: 'nothingUnsaved' } } } as unknown as ScreenSession
    const result = advanceScreenSession(session, landed as unknown as SessionEvent)
    const after = (result.state as unknown as Loose)['fileFlow'] as Loose
    expect(after['currentUnsavedEditsState']).toEqual({ kind: 'nothingUnsaved' })
  })
})

describe('marks and values already in a file are kept on opening', () => {
  // Spec: CV-3, CV-2
  it('a light side with a value and the mark, and no dark side: the light value and mark stay, the dark side is calculated with the mark', () => {
    const plan = replacement(documentWithFill({ type: 'custom', light: { hexColor: '#c0504d', [MARK]: true } }))
    if (!plan.ok) throw new Error('premise: the replacement is accepted')
    expect(fillOf(plan.next.document)).toEqual({
      type: 'custom',
      light: { hexColor: '#c0504d', [MARK]: true },
      dark: CALCULATED_DARK,
    })
  })

  // Spec: CV-3, CV-2
  it('marks on both sides are held unchanged, and neither value is calculated again', () => {
    const both = { type: 'custom', light: { hexColor: '#c0504d', [MARK]: true }, dark: { hexColor: '#123456', [MARK]: true } }
    const plan = replacement(documentWithFill(both))
    if (!plan.ok) throw new Error('premise: the replacement is accepted')
    expect(fillOf(plan.next.document)).toEqual(both)
  })

  // Spec: CV-3
  it('a side that has a value is not calculated again even if the value differs from the formula', () => {
    const odd = { type: 'custom', light: { hexColor: '#c0504d' }, dark: { hexColor: '#010203', [MARK]: true } }
    const plan = replacement(documentWithFill(odd))
    if (!plan.ok) throw new Error('premise: the replacement is accepted')
    expect(fillOf(plan.next.document)).toEqual(odd)
  })
})
