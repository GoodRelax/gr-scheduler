// File: uf-238-shell-answers-on-entry-release.test: UF-238 spec-only tests: of the entries settled on release (table T-109), the shell answers the ones it owns itself -- languages, palette, record, milestone list, new document, GRS reset, open and merge answers, search panel, holiday settings -- and hands the delay diagnostics entries on.

import { describe, expect, it, vi } from 'vitest'

// Trap: frame-loop.ts is evaluated before shell-answers-on-entry-release.ts; the other order leaves cycle constants undefined.
import '../../src/framework/single-html-shell/frame-loop'
import type { FrameLoopParts, FrameValues } from '../../src/framework/single-html-shell/frame-loop'
import { answerSettledEntry } from '../../src/framework/single-html-shell/shell-answers-on-entry-release'
import type { IconId } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import {
  emptyScreenSession,
  type ScreenSession,
  type SessionEvent,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import { NO_ROW_CHECKED, emptySearchWindowSession } from '../../src/use-case/advance-screen-session/screen-values'
import { sceneOf, type Loose, type Scene } from './cr-631-scene'

const SCENE: Scene = sceneOf(null)
const DOCUMENT: Document = SCENE.context.document

const FRAME = {
  regions: SCENE.context.regions,
  layout: SCENE.context.layout,
  geometry: SCENE.geometry,
  settingsMeasuredWith: SCENE.settings,
  isPictureAtStoredZoom: true,
  unstoredZoom: null,
} as unknown as FrameValues

interface Standing {
  readonly language?: 'ja' | 'en'
  readonly helpLanguage?: 'ja' | 'en'
  readonly fileOperation?: 'awaitingOpenChoice' | 'awaitingMergeMapping'
  readonly unsaved?: boolean
}

const sessionOf = (on: Standing): ScreenSession => {
  const empty = emptyScreenSession as unknown as Loose & { screen: Loose; fileFlow: Loose }
  const screen: Loose = { ...empty.screen }
  if (on.language !== undefined) screen['screenLanguage'] = on.language
  if (on.helpLanguage !== undefined) screen['helpLanguage'] = on.helpLanguage
  const fileFlow: Loose = { ...empty.fileFlow }
  if (on.fileOperation !== undefined) fileFlow['currentFileOperationState'] = { kind: on.fileOperation }
  if (on.unsaved === true) fileFlow['currentUnsavedEditsState'] = { kind: 'editsUnsaved' }
  return { ...empty, screen, fileFlow } as unknown as ScreenSession
}

interface RigOptions {
  readonly diagnosticsShown?: boolean
  readonly progressMarkVisible?: boolean
}

interface Rig {
  readonly parts: FrameLoopParts
  readonly sent: SessionEvent[]
  readonly holdSearchStep: ReturnType<typeof vi.fn>
  readonly holdHolidaySettings: ReturnType<typeof vi.fn>
  readonly holdShown: ReturnType<typeof vi.fn>
  readonly holdReport: ReturnType<typeof vi.fn>
}

const rigOf = (on: Standing = {}, options: RigOptions = {}): Rig => {
  const session = sessionOf(on)
  const sent: SessionEvent[] = []
  const holdSearchStep = vi.fn()
  const holdHolidaySettings = vi.fn()
  const holdShown = vi.fn()
  const holdReport = vi.fn()
  const document = options.progressMarkVisible === false
    ? {
        ...DOCUMENT,
        documentSettings: {
          ...DOCUMENT.documentSettings,
          scheduleCanvasElements: { ...(DOCUMENT.documentSettings as unknown as Loose)['scheduleCanvasElements'] as Loose, isProgressStatusMarkVisible: false },
        },
      } as unknown as Document
    : DOCUMENT
  const parts = {
    readSession: () => session,
    readValues: () => FRAME,
    sendToSession: (event: SessionEvent) => { sent.push(event) },
    readHeld: () => ({ document, history: { done: [], undone: [] } }),
    raiseNotification: vi.fn(),
    writeDocument: vi.fn(),
    delayDiagnosis: {
      isShown: () => options.diagnosticsShown === true,
      heldOrDiagnosed: () => null,
      holdShown,
      forgetDiagnosis: vi.fn(),
      readLastDiagnosis: () => null,
    },
    documentFileFlow: { forgetDelayFixLog: vi.fn(), readDelayFixLog: () => [] },
    windows: {
      report: () => null,
      holdReport,
      shownReport: () => null,
      reopenedReport: () => null,
      holidaySettings: () => null,
      closedHolidaySettings: () => null,
      holdHolidaySettings,
      resourceList: () => null,
      holdResourceList: vi.fn(),
      reopenedResourceList: () => null,
      searchWindow: () => emptySearchWindowSession,
      keepMarkWithin: (one: unknown) => one,
    },
    shownTasks: {
      views: () => ({ searchWindow: NO_ROW_CHECKED, resourceListWindow: NO_ROW_CHECKED, delayDiagnosisReportWindow: NO_ROW_CHECKED }),
      holdSearchStep,
      turnOffEveryFilter: vi.fn(),
      writeViews: vi.fn(),
    },
    parentTasks: { toggleIfLinksEntry: () => false },
  } as unknown as FrameLoopParts
  return { parts, sent, holdSearchStep, holdHolidaySettings, holdShown, holdReport }
}

const answer = (rig: Rig, entry: string, surface: string | null = null): boolean =>
  answerSettledEntry(rig.parts, entry as IconId, surface, FRAME, null, null)

// Spec: UF-238, T-109, IC-52, IC-21, IC-128, FR-038, S-99, S-434
describe('answerSettledEntry: the panel close and the languages', () => {
  it('IC-52: the close entry on the Properties Panel asks the panel to close', () => {
    const rig = rigOf()
    expect(answer(rig, 'IC-52', 'Properties Panel')).toBe(true)
    expect(rig.sent).toEqual([{ type: 'surfaceCloseAsked', target: 'panel' }])
  })

  it.each([
    { from: 'en', to: 'ja' },
    { from: 'ja', to: 'en' },
  ] as const)('IC-21: with the screen in $from, the entry chooses $to as the screen language', ({ from, to }) => {
    const rig = rigOf({ language: from })
    expect(answer(rig, 'IC-21')).toBe(true)
    expect(rig.sent).toEqual([{ type: 'screenLanguageChosen', screenLanguage: to }])
  })

  it('IC-21: the screen language entry leaves the help language alone', () => {
    const rig = rigOf({ language: 'en', helpLanguage: 'en' })
    answer(rig, 'IC-21')
    expect(rig.sent.some((event) => event.type === 'helpLanguageChosen')).toBe(false)
  })

  it('IC-128: with no help language chosen, the help follows the screen language, so the entry chooses the other', () => {
    const rig = rigOf({ language: 'ja' })
    expect(answer(rig, 'IC-128')).toBe(true)
    expect(rig.sent).toEqual([{ type: 'helpLanguageChosen', helpLanguage: 'en' }])
  })

  it('IC-128: with a help language chosen apart from the screen, the entry flips the help language, not the screen one', () => {
    const rig = rigOf({ language: 'ja', helpLanguage: 'en' })
    expect(answer(rig, 'IC-128')).toBe(true)
    expect(rig.sent).toEqual([{ type: 'helpLanguageChosen', helpLanguage: 'ja' }])
  })
})

// Spec: UF-238, T-109, IC-75, IC-76, IC-50, FR-053, IMPS-1840, S-200, S-206, S-142
describe('answerSettledEntry: the palette entries the shell answers itself', () => {
  it.each([
    { entry: 'IC-75', event: { type: 'paletteMinimizeToggled' } },
    { entry: 'IC-76', event: { type: 'interactionRecordToggled' } },
    { entry: 'IC-50', event: { type: 'milestoneListToggled' } },
  ])('$entry: the release toggles with the same entry ($event.type) and is answered', ({ entry, event }) => {
    const rig = rigOf()
    expect(answer(rig, entry)).toBe(true)
    expect(rig.sent).toEqual([event])
  })
})

// Spec: UF-238, T-109, IC-98, FR-095, QN-5, IC-139, FR-153, QN-11, IMPS-986
describe('answerSettledEntry: a new document and the GRS reset ask first', () => {
  it('IC-98: the new document entry asks the discard question QN-5 naming the open document', () => {
    const rig = rigOf()
    expect(answer(rig, 'IC-98')).toBe(true)
    expect(rig.sent).toHaveLength(1)
    const event = rig.sent[0] as unknown as { type: string; question: { question: string; items: readonly unknown[] } }
    expect(event.type).toBe('newDocumentEntryPressed')
    expect(event.question.question).toBe('QN-5')
  })

  it('QN-11: the GRS reset entry asks QN-11 even with no unsaved edit, and names no document then', () => {
    const rig = rigOf()
    expect(answer(rig, 'IC-139')).toBe(true)
    const event = rig.sent[0] as unknown as { type: string; question: { question: string; items: readonly unknown[] } }
    expect(event.type).toBe('grsResetEntryPressed')
    expect(event.question.question).toBe('QN-11')
    expect(event.question.items).toEqual([])
  })

  it('QN-11: with unsaved edits, the GRS reset question names the document to be thrown away, as QN-5 does', () => {
    const rig = rigOf({ unsaved: true })
    answer(rig, 'IC-139')
    const event = rig.sent[0] as unknown as { question: { items: readonly unknown[] } }
    expect(event.question.items).toHaveLength(1)
  })
})

// Spec: UF-238, T-109, OP-3, IC-71, IC-72, IC-73, T-032a, MM-1, MM-2, MM-4, IC-95, IC-96, IC-97, U-56, U-61
describe('answerSettledEntry: the open-as and merge answers, only while their question waits', () => {
  it.each([
    { entry: 'IC-71', openChoice: 'replace' },
    { entry: 'IC-72', openChoice: 'merge' },
    { entry: 'IC-73', openChoice: 'baseline' },
  ])('OP-3: $entry answers the open-as dialog (U-56) with $openChoice', ({ entry, openChoice }) => {
    const rig = rigOf({ fileOperation: 'awaitingOpenChoice' })
    expect(answer(rig, entry)).toBe(true)
    expect(rig.sent.map((event) => event.type)).toEqual(['flowSurfaceAnswered', 'openChoiceAnswered'])
    expect(rig.sent[0]).toEqual({ type: 'flowSurfaceAnswered', surfaceName: 'U-56' })
    expect((rig.sent[1] as unknown as { openChoice: string }).openChoice).toBe(openChoice)
  })

  it('OP-3: with no open-as question waiting, an open-as entry is not answered and sends nothing', () => {
    const rig = rigOf()
    expect(answer(rig, 'IC-71')).toBe(false)
    expect(rig.sent).toEqual([])
  })

  it.each([
    { entry: 'IC-95', mergeMapping: { kind: 'allSame' } },
    { entry: 'IC-96', mergeMapping: { kind: 'allDifferent' } },
    { entry: 'IC-97', mergeMapping: { kind: 'cancelImport' } },
  ])('T-032a: $entry answers the difference review (U-61) with $mergeMapping.kind', ({ entry, mergeMapping }) => {
    const rig = rigOf({ fileOperation: 'awaitingMergeMapping' })
    expect(answer(rig, entry)).toBe(true)
    expect(rig.sent).toEqual([
      { type: 'flowSurfaceAnswered', surfaceName: 'U-61' },
      { type: 'mergeMappingAnswered', mergeMapping },
    ])
  })

  it('T-032a: while the open-as question waits, a merge entry is not answered', () => {
    const rig = rigOf({ fileOperation: 'awaitingOpenChoice' })
    expect(answer(rig, 'IC-95')).toBe(false)
    expect(rig.sent).toEqual([])
  })
})

// Spec: UF-238, SV-1, SV-3, SV-16, IC-118, IC-119, IC-127, S-429, T-333
describe('answerSettledEntry: the search panel entries change the held search panel', () => {
  it('IC-118: the tasks entry shows the tasks and milestones table', () => {
    const rig = rigOf()
    expect(answer(rig, 'IC-118', 'Search Window')).toBe(true)
    const step = rig.holdSearchStep.mock.calls[0]![0] as { panel: { table: string } }
    expect(step.panel.table).toBe('tasks')
  })

  it('IC-119: the comment boxes entry shows the comment boxes table', () => {
    const rig = rigOf()
    expect(answer(rig, 'IC-119', 'Search Window')).toBe(true)
    const step = rig.holdSearchStep.mock.calls[0]![0] as { panel: { table: string } }
    expect(step.panel.table).toBe('commentBoxes')
  })

  it('S-429: the text size entry moves to the next of the three exclusive steps', () => {
    const rig = rigOf()
    expect(answer(rig, 'IC-127', 'Search Window')).toBe(true)
    const step = rig.holdSearchStep.mock.calls[0]![0] as { panel: { textSizeStep: number } }
    expect(step.panel.textSizeStep).toBe((emptySearchWindowSession.textSizeStep + 1) % 3)
  })
})

// Spec: UF-238, WC-11, WC-1, IC-132, FR-088
describe('answerSettledEntry: the holiday settings window entry', () => {
  it('WC-11: with the window closed, the entry opens it shown normally and in front', () => {
    const rig = rigOf()
    expect(answer(rig, 'IC-132')).toBe(true)
    expect(rig.holdHolidaySettings).toHaveBeenCalledTimes(1)
    const held = rig.holdHolidaySettings.mock.calls[0]![0] as { shown: string; isInFront: boolean }
    expect(held.shown).toBe('normal')
    expect(held.isInFront).toBe(true)
  })
})

// Spec: UF-238, FR-130, IC-107, RW-1, IC-40, IMPS-864, IMPS-613, S-63
describe('answerSettledEntry: the delay diagnostics entries are handed on', () => {
  it('IC-107: with the diagnostics off, the entry runs the diagnostics and is answered', () => {
    const rig = rigOf()
    expect(answer(rig, 'IC-107')).toBe(true)
    expect(rig.holdShown).toHaveBeenCalledWith(true)
  })

  it('IMPS-864: IC-40 while the diagnostics show turns the diagnostics off and leaves S-63 to the translator when S-63 is still on', () => {
    const rig = rigOf({}, { diagnosticsShown: true })
    expect(answer(rig, 'IC-40')).toBe(false)
    expect(rig.holdShown).toHaveBeenCalledWith(false)
  })

  it('IMPS-864: IC-40 while the diagnostics show, with S-63 already off, is spent here', () => {
    const rig = rigOf({}, { diagnosticsShown: true, progressMarkVisible: false })
    expect(answer(rig, 'IC-40')).toBe(true)
    expect(rig.holdShown).toHaveBeenCalledWith(false)
  })

  it('IC-40: with the diagnostics off, the progress mark entry is left to the translator', () => {
    const rig = rigOf()
    expect(answer(rig, 'IC-40')).toBe(false)
    expect(rig.holdShown).not.toHaveBeenCalled()
  })
})

// Spec: UF-238, T-109
describe('answerSettledEntry: an entry the shell does not own is handed on', () => {
  it('T-109: an entry of the translator (IC-13) is not answered and sends nothing', () => {
    const rig = rigOf()
    expect(answer(rig, 'IC-13')).toBe(false)
    expect(rig.sent).toEqual([])
    expect(rig.holdSearchStep).not.toHaveBeenCalled()
  })
})
