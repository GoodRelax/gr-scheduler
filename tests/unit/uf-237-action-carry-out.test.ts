// File: uf-237-action-carry-out.test: UF-237 spec-only tests: the action the translator returned (table T-036) is carried to the gate, the flows and the effects, the shell stands on what was created, and the properties panel follows the choice (FR-072).

import { describe, expect, it, vi } from 'vitest'

// Trap: frame-loop.ts is evaluated before action-carry-out.ts; the other order leaves cycle constants undefined.
import '../../src/framework/single-html-shell/frame-loop'
import type { FrameLoopParts, FrameValues } from '../../src/framework/single-html-shell/frame-loop'
import {
  carryOutAction,
  carryOutOwedAction,
  followChoiceOnPanel,
  repeatHeldEntry,
  showPropertiesOfChoice,
} from '../../src/framework/single-html-shell/action-carry-out'
import { OPEN_ROUTE_FROM_CHOOSER, OPEN_ROUTE_REOPEN } from '../../src/framework/single-html-shell/document-file-flow'
import type { InputAction, PointerPress } from '../../src/adapter/input-command-translator/input-command-translator'
import type { ClipboardContent, ClipboardWriting } from '../../src/adapter/clipboard-gateway/clipboard'
import type { Rastering, RasterFaultReason } from '../../src/adapter/image-exporter/rasterizer'
import type { ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { emptySelection, selectionWith, type Selection } from '../../src/entity/document-model/selection/selection'
import {
  emptyScreenSession,
  type ScreenSession,
  type SessionEvent,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import { G, cellOf, emptyPoint, numberIn, pressOf, sceneOf, type Loose, type Scene } from './cr-631-scene'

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

const SELECTED: Selection = selectionWith(emptySelection(), { kind: 'task', uid: G })

interface Standing {
  readonly selection?: boolean
  readonly chosenTaskGroups?: readonly string[]
  readonly chosenResources?: readonly number[]
  readonly question?: boolean
  readonly surface?: boolean
  readonly createdNameEnded?: boolean
  readonly editingField?: boolean
  readonly language?: 'ja' | 'en'
  readonly panelTaskGroups?: readonly string[]
}

const sessionOf = (on: Standing): ScreenSession => {
  const empty = emptyScreenSession as unknown as Loose & { screen: Loose; selection: Loose; fileFlow: Loose; fieldEntry: Loose }
  const screen: Loose = { ...empty.screen }
  if (on.surface === true) screen['currentDialogDisplayState'] = { kind: 'open', surfaceName: 'Document Settings' }
  if (on.language !== undefined) screen['screenLanguage'] = on.language
  if (on.panelTaskGroups !== undefined) {
    screen['currentPropertiesPanelContentState'] = { kind: 'selectionDisplayed', subject: { selection: emptySelection(), taskGroupIds: on.panelTaskGroups } }
  }
  const selection = {
    ...empty.selection,
    ...(on.selection === true ? { currentSelectionState: { kind: 'objectsSelected', selectedObjects: SELECTED } } : {}),
    chosenTaskGroups: on.chosenTaskGroups ?? [],
    chosenResources: on.chosenResources ?? [],
  }
  const fileFlow = on.question === true
    ? { ...empty.fileFlow, currentConfirmationState: { kind: 'questionAsked', question: { id: 'QN-1' }, owedAction: null } }
    : empty.fileFlow
  const fieldEntry: Loose = { ...empty.fieldEntry }
  if (on.createdNameEnded === true) fieldEntry['currentCreatedTaskNamingState'] = { kind: 'createdNameEnded' }
  if (on.editingField === true) fieldEntry['currentFieldEditState'] = { kind: 'editingField', fieldRow: 'PR-1' }
  return { ...empty, screen, selection, fileFlow, fieldEntry } as unknown as ScreenSession
}

interface RigOptions {
  readonly files?: boolean
  readonly clipboardAnswer?: ClipboardWriting | 'absent'
  readonly rastering?: Rastering | 'absent'
  readonly capStopTaskGroupId?: string | null
  readonly sceneHeightPx?: number
  readonly done?: number
  readonly undone?: number
  readonly pressed?: PointerPress | null
  readonly emptyDocument?: Document
}

interface Rig {
  readonly parts: FrameLoopParts
  readonly sent: SessionEvent[]
  readonly notifications: string[]
  readonly order: string[]
  readonly written: unknown[][]
  readonly copied: ClipboardContent[]
  readonly downloaded: { name: string; bytes: Uint8Array }[]
  readonly replaceHeldDocument: ReturnType<typeof vi.fn>
  readonly ask: ReturnType<typeof vi.fn>
  readonly tickEntryRepeat: ReturnType<typeof vi.fn>
  readonly wantFieldFocused: ReturnType<typeof vi.fn>
  readonly resetFieldFocusRetries: ReturnType<typeof vi.fn>
  readonly moveBy: ReturnType<typeof vi.fn>
  readonly moveFollowedBy: ReturnType<typeof vi.fn>
  readonly markTaskGroupGrabCarried: ReturnType<typeof vi.fn>
  readonly scrollTo: ReturnType<typeof vi.fn>
  readonly pageReload: ReturnType<typeof vi.fn>
}

const PNG_BYTES = Uint8Array.from([0x89, 0x50, 0x4e, 0x47])

const VIEW = {
  language: 'en',
  frame: { isFullScreen: false, taskGroupPanel: { x: 0, y: 0, width: 0, height: 0 }, dividers: [], scrollbars: [] },
  appHeaderItems: { documentTitle: null, openedFileName: null, fileSavedAt: null, fileSavedByteLength: null, fileNeverSavedText: '', commands: [], language: 'en' },
  taskGroupPanel: { pinnedTitles: [], titles: [] },
  propertiesPanel: null,
  commandPalette: null,
  openModal: null,
  notifications: [],
  confirmation: null,
  tooltips: [],
} as unknown as ScreenView

const exportSceneOf = (capStopTaskGroupId: string | null, heightPx?: number) => {
  const regions = SCENE.context.regions
  const tall = heightPx === undefined ? regions : { ...regions, scheduleCanvas: { ...regions.scheduleCanvas, height: heightPx } }
  return {
    svg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
    regions: tall,
    screenView: VIEW,
    settings: SCENE.settings,
    themePreference: 'light',
    themeHue: 214,
    capStopTaskGroupId,
  }
}

const rigOf = (on: Standing = {}, options: RigOptions = {}): Rig => {
  const session = sessionOf(on)
  const sent: SessionEvent[] = []
  const notifications: string[] = []
  const order: string[] = []
  const written: unknown[][] = []
  const copied: ClipboardContent[] = []
  const downloaded: { name: string; bytes: Uint8Array }[] = []
  const history = {
    done: Array.from({ length: options.done ?? 0 }, () => ({ step: { editedBy: 'user', commands: [] } })),
    undone: Array.from({ length: options.undone ?? 0 }, () => ({ step: { editedBy: 'user', commands: [] } })),
  }
  const clipboardAnswer = options.clipboardAnswer ?? { ok: true }
  const clipboard = clipboardAnswer === 'absent'
    ? undefined
    : {
        writeClipboardContent: (content: ClipboardContent): Promise<ClipboardWriting> => {
          order.push('clipboard')
          copied.push(content)
          return Promise.resolve(clipboardAnswer)
        },
      }
  const rastering = options.rastering ?? { ok: true, pngBytes: PNG_BYTES }
  const rasterizer = rastering === 'absent' ? undefined : { rasterizePng: () => Promise.resolve(rastering) }
  const files = options.files === true
    ? {
        downloadFile: (name: string, bytes: Uint8Array) => {
          order.push('download')
          downloaded.push({ name, bytes })
        },
      }
    : undefined
  const replaceHeldDocument = vi.fn(() => true)
  const ask = vi.fn()
  const tickEntryRepeat = vi.fn()
  const wantFieldFocused = vi.fn()
  const resetFieldFocusRetries = vi.fn()
  const moveBy = vi.fn()
  const moveFollowedBy = vi.fn()
  const markTaskGroupGrabCarried = vi.fn()
  const scrollTo = vi.fn()
  const pageReload = vi.fn()
  const parts = {
    readSession: () => session,
    readValues: () => FRAME,
    readEnvironment: () => ({}),
    readPressed: () => options.pressed ?? null,
    sendToSession: (event: SessionEvent) => { sent.push(event) },
    readHeld: () => ({ document: DOCUMENT, history }),
    raiseNotification: (reason: string) => { notifications.push(reason) },
    writeDocument: (bundle: readonly unknown[]) => { written.push([...bundle]) },
    settingsLimitsOf: () => ({}),
    replaceHeldDocument,
    screen: undefined,
    clipboard,
    rasterizer,
    files,
    exportScene: () => exportSceneOf(options.capStopTaskGroupId ?? null, options.sceneHeightPx),
    emptyDocument: options.emptyDocument,
    pageReload,
    ask,
    tickEntryRepeat,
    collectInputContext: () => ({ ...SCENE.context, pressed: options.pressed ?? null }),
    fieldFocusRetries: { wantFieldFocused, resetFieldFocusRetries },
    palettePlace: { moveBy },
    pointerPress: { pressed: () => options.pressed ?? null, moveFollowedBy, markTaskGroupGrabCarried },
    grabCarry: { scrollTo },
  } as unknown as FrameLoopParts
  return {
    parts, sent, notifications, order, written, copied, downloaded, replaceHeldDocument, ask, tickEntryRepeat,
    wantFieldFocused, resetFieldFocusRetries, moveBy, moveFollowedBy, markTaskGroupGrabCarried, scrollTo, pageReload,
  }
}

const act = (action: Loose): InputAction => action as unknown as InputAction

const settled = (): Promise<void> => new Promise((resolve) => { setTimeout(resolve, 0) })

const typesOf = (rig: Rig): string[] => rig.sent.map((event) => event.type)

// Why: a write that deletes nothing raises no question (T-234); the gate is the only judge of its content.
const RENAME = { type: 'editTaskName', taskUid: G, name: 'renamed' }

// Spec: UF-237, T-036, FR-068, OW-2, WS-2, T-234, FR-091, IMPS-829, HF-14
describe('carryOutAction: a document change goes through the write gate, or raises its question first', () => {
  it('UF-237: a change that owes no question hands every bundle to the write gate in order', () => {
    const rig = rigOf()
    carryOutAction(rig.parts, act({ kind: 'changeDocument', writes: [[RENAME], [RENAME, RENAME]] }), FRAME)
    expect(rig.written).toEqual([[RENAME], [RENAME, RENAME]])
    expect(rig.sent).toEqual([])
  })

  it('T-234: a deletion that owes a confirmation raises the question and writes nothing yet', () => {
    const rig = rigOf()
    carryOutAction(rig.parts, act({ kind: 'changeDocument', writes: [[{ type: 'deleteTaskGroup', taskGroupId: 'top' }]] }), FRAME)
    expect(typesOf(rig)).toEqual(['changeQuestionRaised'])
    expect(rig.written).toEqual([])
  })

  it('WS-2: with a question already asked, no second question is raised; the write goes to the gate, which refuses it', () => {
    const rig = rigOf({ question: true })
    const deletion = [{ type: 'deleteTaskGroup', taskGroupId: 'top' }]
    carryOutAction(rig.parts, act({ kind: 'changeDocument', writes: [deletion] }), FRAME)
    expect(typesOf(rig)).not.toContain('changeQuestionRaised')
    expect(rig.written).toEqual([deletion])
  })

  it('CY-8: a copy drag writes its one bundle and then picks the copies it made', () => {
    const rig = rigOf()
    carryOutAction(rig.parts, act({ kind: 'changeDocument', writes: [[RENAME], [RENAME]], picked: SELECTED }), FRAME)
    expect(rig.written).toEqual([[RENAME, RENAME]])
    expect(rig.sent).toEqual([{ type: 'objectsPicked', pickedObjects: SELECTED }])
  })

  it('FR-091: after creating a task, the shell selects it, shows it on the properties panel and starts naming it', () => {
    const rig = rigOf({ selection: true })
    carryOutAction(rig.parts, act({ kind: 'changeDocument', writes: [[RENAME]], created: { kind: 'task', uid: G } }), FRAME)
    expect(rig.sent).toEqual([
      { type: 'createdTaskSelected', createdTaskUid: G },
      { type: 'propertiesOfChoiceAsked', subject: { selection: SELECTED, taskGroupIds: [] } },
      { type: 'creationApplied', created: { kind: 'task', uid: G } },
    ])
    expect(rig.resetFieldFocusRetries).toHaveBeenCalledTimes(1)
  })

  it('IMPS-829: after placing a comment box, the shell selects it and puts the focus on its text field (PR-21), with no naming', () => {
    const rig = rigOf()
    const document = {
      ...DOCUMENT,
      scheduleData: { ...DOCUMENT.scheduleData, commentBoxes: [{ id: 'cb-1' }] },
    } as unknown as Document
    const parts = { ...rig.parts, readHeld: () => ({ document, history: { done: [], undone: [] } }) } as unknown as FrameLoopParts
    carryOutAction(parts, act({ kind: 'changeDocument', writes: [[RENAME]], created: { kind: 'commentBox', id: 'cb-1' } }), FRAME)
    expect(typesOf(rig)).toEqual(['createdCommentBoxSelected'])
    expect(rig.wantFieldFocused).toHaveBeenCalledWith('PR-21')
    expect(typesOf(rig)).not.toContain('creationApplied')
  })

  it('FR-091: a created task the gate did not land (absent from the document) is not stood on', () => {
    const rig = rigOf({ selection: true })
    carryOutAction(rig.parts, act({ kind: 'changeDocument', writes: [[RENAME]], created: { kind: 'task', uid: 999 } }), FRAME)
    expect(rig.sent).toEqual([])
    expect(rig.resetFieldFocusRetries).not.toHaveBeenCalled()
  })

  it('UF-237: no action carries out nothing', () => {
    const rig = rigOf()
    carryOutAction(rig.parts, null, FRAME)
    expect(rig.sent).toEqual([])
    expect(rig.notifications).toEqual([])
    expect(rig.written).toEqual([])
  })
})

// Spec: UF-237, T-036, SK-6, SK-7, FR-031, RD-1, RD-2, RS-27, FR-029
describe('carryOutAction: undo and redo replace the held document by RD-1 / RD-2, or tell there is nothing to do', () => {
  it('SK-6: undo with a step done replaces the held document by RD-1', () => {
    const rig = rigOf({}, { done: 1 })
    carryOutAction(rig.parts, act({ kind: 'undoEdit' }), FRAME)
    expect(rig.replaceHeldDocument).toHaveBeenCalledWith({ row: 'RD-1' })
    expect(rig.notifications).toEqual([])
  })

  it('RS-27: undo with no step done tells the entry has nothing to do and replaces nothing', () => {
    const rig = rigOf()
    carryOutAction(rig.parts, act({ kind: 'undoEdit' }), FRAME)
    expect(rig.notifications).toEqual(['RS-27'])
    expect(rig.replaceHeldDocument).not.toHaveBeenCalled()
  })

  it('SK-7: redo with a step undone replaces the held document by RD-2', () => {
    const rig = rigOf({}, { undone: 1 })
    carryOutAction(rig.parts, act({ kind: 'redoEdit' }), FRAME)
    expect(rig.replaceHeldDocument).toHaveBeenCalledWith({ row: 'RD-2' })
  })

  it('RS-27: redo with no step undone tells the entry has nothing to do', () => {
    const rig = rigOf({}, { done: 3 })
    carryOutAction(rig.parts, act({ kind: 'redoEdit' }), FRAME)
    expect(rig.notifications).toEqual(['RS-27'])
    expect(rig.replaceHeldDocument).not.toHaveBeenCalled()
  })

  it('RS-27: an entry spent with no situation tells RS-27', () => {
    const rig = rigOf()
    carryOutAction(rig.parts, act({ kind: 'tellEntryHasNothingToDo', situation: null }), FRAME)
    expect(rig.notifications).toEqual(['RS-27'])
  })
})

// Spec: UF-237, T-036, SK-4, SK-5, FR-033, RS-27
describe('carryOutAction: copy and paste go to the copy flow', () => {
  it('SK-4: with a task selected, copy takes the selection for a paste', () => {
    const rig = rigOf({ selection: true })
    carryOutAction(rig.parts, act({ kind: 'copySelection' }), FRAME)
    expect(typesOf(rig)).toEqual(['copyTaken'])
  })

  it('RS-27: with nothing selected, copy tells there is nothing to do', () => {
    const rig = rigOf()
    carryOutAction(rig.parts, act({ kind: 'copySelection' }), FRAME)
    expect(rig.notifications).toEqual(['RS-27'])
    expect(rig.sent).toEqual([])
  })

  it('RS-27: with nothing copied, paste tells there is nothing to do and writes nothing', () => {
    const rig = rigOf()
    carryOutAction(rig.parts, act({ kind: 'pasteClipboard' }), FRAME)
    expect(rig.notifications).toEqual(['RS-27'])
    expect(rig.written).toEqual([])
  })
})

// Spec: UF-237, T-036, SK-10, SK-11, SK-21, SK-25, IC-1, IC-98, OP-2, OP-13, OP-15, FR-095, FR-060, QN-5
describe('carryOutAction: file requests go to the document file flow', () => {
  it('SK-10: open asks the flow to open from the chooser', () => {
    const rig = rigOf({}, { files: true })
    carryOutAction(rig.parts, act({ kind: 'openDocumentFile' }), FRAME)
    expect(rig.sent).toEqual([{ type: 'documentOpenAsked', openRoute: OPEN_ROUTE_FROM_CHOOSER }])
  })

  it('OP-15: the open for a baseline overlay keeps its own route', () => {
    const rig = rigOf({}, { files: true })
    carryOutAction(rig.parts, act({ kind: 'openDocumentFile', openRoute: 'baseline' }), FRAME)
    expect(rig.sent).toEqual([{ type: 'documentOpenAsked', openRoute: 'baseline' }])
  })

  it('SK-21: reopen asks the flow to read the open file again', () => {
    const rig = rigOf({}, { files: true })
    carryOutAction(rig.parts, act({ kind: 'reopenDocumentFile' }), FRAME)
    expect(rig.sent).toEqual([{ type: 'documentOpenAsked', openRoute: OPEN_ROUTE_REOPEN }])
  })

  it('SK-11: save asks the flow for a save write with no fix bundle', () => {
    const rig = rigOf({}, { files: true })
    carryOutAction(rig.parts, act({ kind: 'saveDocumentFile' }), FRAME)
    expect(rig.sent).toEqual([{ type: 'documentFileWriteAsked', writeForm: { kind: 'save' }, fixBundle: null }])
  })

  it.each(['openDocumentFile', 'reopenDocumentFile', 'saveDocumentFile'])('LM-14: with no file store in this environment, %s asks the flow for nothing', (kind) => {
    const rig = rigOf()
    carryOutAction(rig.parts, act({ kind }), FRAME)
    expect(rig.sent).toEqual([])
  })

  it('SK-25: starting a new document first asks the discard question (QN-5) naming the open document', () => {
    const rig = rigOf()
    carryOutAction(rig.parts, act({ kind: 'startNewDocument' }), FRAME)
    expect(rig.sent).toHaveLength(1)
    const event = rig.sent[0] as unknown as { type: string; question: { question: string } }
    expect(event.type).toBe('newDocumentEntryPressed')
    expect(event.question.question).toBe('QN-5')
    expect(rig.replaceHeldDocument).not.toHaveBeenCalled()
  })
})

const BOARD_REFUSED: ClipboardWriting = { ok: false, fault: 'writeFailed' } as unknown as ClipboardWriting

// Spec: UF-237, FR-025, IO-6, IO-4, RS-68, RS-15, RS-24, RS-3, RS-42, RS-43, IMPS-965
describe('carryOutAction: the picture copy puts one PNG on the clipboard and tells the outcome', () => {
  it('IO-6: the copy puts the rasterized PNG on the clipboard as a picture and then tells RS-68', async () => {
    const rig = rigOf()
    carryOutAction(rig.parts, act({ kind: 'copyPictureToClipboard' }), FRAME)
    await settled()
    expect(rig.copied).toEqual([{ kind: 'picture', pngBytes: PNG_BYTES }])
    expect(rig.notifications).toEqual(['RS-68'])
  })

  it('RS-24: a picture that holds a task group stopped at the stack safety cap also tells RS-24', async () => {
    const rig = rigOf({}, { capStopTaskGroupId: 'top' })
    carryOutAction(rig.parts, act({ kind: 'copyPictureToClipboard' }), FRAME)
    await settled()
    expect(rig.notifications).toEqual(['RS-68', 'RS-24'])
  })

  it('FR-025: a clipboard that refuses the picture tells RS-15 alone, never RS-68', async () => {
    const rig = rigOf({}, { clipboardAnswer: BOARD_REFUSED, capStopTaskGroupId: 'top' })
    carryOutAction(rig.parts, act({ kind: 'copyPictureToClipboard' }), FRAME)
    await settled()
    expect(rig.notifications).toEqual(['RS-15'])
  })

  it('RS-3: with no rasterizer in this environment, the copy tells RS-3 and writes nothing to the clipboard', async () => {
    const rig = rigOf({}, { rastering: 'absent' })
    carryOutAction(rig.parts, act({ kind: 'copyPictureToClipboard' }), FRAME)
    await settled()
    expect(rig.notifications).toEqual(['RS-3'])
    expect(rig.copied).toEqual([])
  })

  it.each([
    { reason: 'tooLarge', notification: 'RS-43' },
    { reason: 'unsupported', notification: 'RS-42' },
    { reason: 'rasterFailed', notification: 'RS-42' },
  ] as { reason: RasterFaultReason; notification: string }[])('T-233: a rasterizer fault $reason tells $notification and puts nothing on the clipboard', async ({ reason, notification }) => {
    const rig = rigOf({}, { rastering: { ok: false, fault: { reason, what: 'test' } } })
    carryOutAction(rig.parts, act({ kind: 'copyPictureToClipboard' }), FRAME)
    await settled()
    expect(rig.notifications).toEqual([notification])
    expect(rig.copied).toEqual([])
  })

  it('RS-43: a picture taller than the export height cap tells RS-43 and puts nothing on the clipboard', async () => {
    const rig = rigOf({}, { sceneHeightPx: 10_000_000 })
    carryOutAction(rig.parts, act({ kind: 'copyPictureToClipboard' }), FRAME)
    await settled()
    expect(rig.notifications).toEqual(['RS-43'])
    expect(rig.copied).toEqual([])
  })
})

// Spec: UF-237, FR-068, IC-115, IMPS-1078, IMPS-1080, IMPS-1084, IO-10, RS-65, RS-15
describe('carryOutAction: the image-to-JSON prompt is copied and the schema file handed to the download (FR-068)', () => {
  it('IMPS-1084: the prompt goes to the clipboard first, then the schema file grs-document.schema.json to the download, then RS-65', async () => {
    const rig = rigOf({}, { files: true })
    carryOutAction(rig.parts, act({ kind: 'copyImageToJsonPrompt' }), FRAME)
    await settled()
    expect(rig.order).toEqual(['clipboard', 'download'])
    expect(rig.copied).toHaveLength(1)
    expect(rig.copied[0]!.kind).toBe('document')
    expect(rig.downloaded.map((one) => one.name)).toEqual(['grs-document.schema.json'])
    expect(rig.notifications).toEqual(['RS-65'])
  })

  it('IMPS-1079: the copied prompt carries the version line "grsJsonVersion: "', async () => {
    const rig = rigOf({}, { files: true })
    carryOutAction(rig.parts, act({ kind: 'copyImageToJsonPrompt' }), FRAME)
    await settled()
    expect((rig.copied[0] as unknown as { text: string }).text).toContain('grsJsonVersion: ')
  })

  it('IMPS-1078: the prompt is made from the manuscript of the screen language at the moment of the copy', async () => {
    const ja = rigOf({ language: 'ja' }, { files: true })
    const en = rigOf({ language: 'en' }, { files: true })
    carryOutAction(ja.parts, act({ kind: 'copyImageToJsonPrompt' }), FRAME)
    carryOutAction(en.parts, act({ kind: 'copyImageToJsonPrompt' }), FRAME)
    await settled()
    const textOf = (rig: Rig): string => (rig.copied[0] as unknown as { text: string }).text
    expect(textOf(ja)).not.toBe(textOf(en))
  })

  it('RS-15: with no clipboard in this environment, the copy is told refused', () => {
    const rig = rigOf({}, { clipboardAnswer: 'absent', files: true })
    carryOutAction(rig.parts, act({ kind: 'copyImageToJsonPrompt' }), FRAME)
    expect(rig.notifications).toEqual(['RS-15'])
    expect(rig.downloaded).toEqual([])
  })

  it('RS-15: a clipboard that refuses the prompt tells RS-15, not RS-65', async () => {
    const rig = rigOf({}, { clipboardAnswer: BOARD_REFUSED, files: true })
    carryOutAction(rig.parts, act({ kind: 'copyImageToJsonPrompt' }), FRAME)
    await settled()
    expect(rig.notifications).toEqual(['RS-15'])
  })
})

// Spec: UF-237, T-036, SK-19, FR-091, IMPS-1877, NT-8
describe('carryOutAction: the settle key and the notification dismiss', () => {
  it('SK-19: with no surface standing, settling sends the settle key with the unsettled entry it saw', () => {
    const rig = rigOf({ editingField: true })
    carryOutAction(rig.parts, act({ kind: 'settleTextEntry' }), FRAME)
    expect(rig.sent).toEqual([{ type: 'settleKeyPressed', hasSurfaceOrConfirmation: false, hasUnsettledEntry: true }])
  })

  it('SK-19: a field entry settled by this same key counts as unsettled', () => {
    const rig = rigOf()
    carryOutAction(rig.parts, act({ kind: 'settleTextEntry' }), FRAME, true)
    expect(rig.sent).toEqual([{ type: 'settleKeyPressed', hasSurfaceOrConfirmation: false, hasUnsettledEntry: true }])
  })

  it('FR-091: when the name of a created task has ended, settling settles the name instead', () => {
    const rig = rigOf({ createdNameEnded: true, editingField: true })
    carryOutAction(rig.parts, act({ kind: 'settleTextEntry' }), FRAME)
    expect(rig.sent).toEqual([{ type: 'createdNameSettled' }])
  })

  it.each([{ standing: { surface: true } }, { standing: { question: true } }])('IMPS-1877: with a surface or question standing ($standing), the settle key sends nothing', ({ standing }) => {
    const rig = rigOf(standing)
    carryOutAction(rig.parts, act({ kind: 'settleTextEntry' }), FRAME)
    expect(rig.sent).toEqual([])
  })

  it('NT-8: a notification dismiss reaching the action carries out nothing more (spent before)', () => {
    const rig = rigOf()
    carryOutAction(rig.parts, act({ kind: 'dismissStandingNotification' }), FRAME)
    expect(rig.sent).toEqual([])
    expect(rig.notifications).toEqual([])
  })
})

// Spec: UF-237, T-036, SK-9, FR-072, IMPS-1959, PR-1, PR-21, FR-053, FR-085, IMPS-1955, IMPS-1956, FR-099, FR-150
describe('carryOutAction: in-place editing, the palette, task group grabs and choices', () => {
  it('SK-9: editing the document title wants the focus on its field and asks nothing of the properties panel', () => {
    const rig = rigOf({ selection: true })
    carryOutAction(rig.parts, act({ kind: 'editInPlace', target: { kind: 'documentTitle' } }), FRAME)
    expect(rig.sent).toEqual([])
    expect(rig.wantFieldFocused).toHaveBeenCalledTimes(1)
  })

  it('FR-072: editing a task name in place shows the choice on the properties panel and wants the focus on PR-1', () => {
    const rig = rigOf({ selection: true })
    carryOutAction(rig.parts, act({ kind: 'editInPlace', target: { kind: 'taskName', uid: G } }), FRAME)
    expect(rig.sent).toEqual([{ type: 'propertiesOfChoiceAsked', subject: { selection: SELECTED, taskGroupIds: [] } }])
    expect(rig.wantFieldFocused).toHaveBeenCalledWith('PR-1')
  })

  it('IMPS-1959: editing a task group name in place shows the task group, not the objects, on the panel', () => {
    const rig = rigOf({ selection: true, chosenTaskGroups: ['top'] })
    carryOutAction(rig.parts, act({ kind: 'editInPlace', target: { kind: 'taskGroupName', taskGroupId: 'top' } }), FRAME)
    expect(rig.sent).toEqual([{ type: 'propertiesOfChoiceAsked', subject: { selection: emptySelection(), taskGroupIds: ['top'] } }])
  })

  it('FR-053: moving the command palette moves its place by the travel and the followed press with it', () => {
    const rig = rigOf()
    const by = { dx: 5, dy: -3 }
    carryOutAction(rig.parts, act({ kind: 'moveCommandPalette', by }), FRAME)
    expect(rig.moveBy).toHaveBeenCalledWith(by, FRAME.regions, {})
    expect(rig.moveFollowedBy).toHaveBeenCalledWith(by)
  })

  it('UF-237: following a task group grab marks the grab carried and tells the session the travel passed', () => {
    const rig = rigOf()
    carryOutAction(rig.parts, act({ kind: 'followTaskGroupGrab' }), FRAME)
    expect(rig.markTaskGroupGrabCarried).toHaveBeenCalledTimes(1)
    expect(rig.sent).toEqual([{ type: 'taskGroupGrabTravelPassed' }])
  })

  it('UF-237: scrolling during a task group grab hands the scroll to the grab carry', () => {
    const rig = rigOf()
    const to = { dy: 10 }
    carryOutAction(rig.parts, act({ kind: 'scrollTaskGroupGrab', to }), FRAME)
    expect(rig.scrollTo).toHaveBeenCalledWith(to)
  })

  it.each([
    { held: [] as string[], id: 'mid', isExtending: false, chosen: ['mid'] },
    { held: ['top'], id: 'mid', isExtending: false, chosen: ['mid'] },
    { held: ['top'], id: 'mid', isExtending: true, chosen: ['top', 'mid'] },
    { held: ['top', 'mid'], id: 'top', isExtending: true, chosen: ['mid'] },
  ])('IMPS-1956: choosing $id (extending $isExtending) over $held picks $chosen, shows the panel, and withdraws the field focus', ({ held, id, isExtending, chosen }) => {
    const rig = rigOf({ chosenTaskGroups: held })
    carryOutAction(rig.parts, act({ kind: 'chooseTaskGroup', taskGroupId: id, isExtending }), FRAME)
    expect(rig.sent[0]).toEqual({ type: 'taskGroupsPicked', chosenTaskGroups: chosen })
    expect(rig.sent[rig.sent.length - 1]).toEqual({ type: 'fieldFocusWithdrawn' })
  })

  it('FR-099: choosing resources sends the chosen uids', () => {
    const rig = rigOf()
    carryOutAction(rig.parts, act({ kind: 'chooseResources', uids: [11, 12] }), FRAME)
    expect(rig.sent).toEqual([{ type: 'resourcesPicked', chosenResources: [11, 12] }])
  })

  it.each([
    { held: [11], uid: 12, chosen: [11, 12] },
    { held: [11, 12], uid: 11, chosen: [12] },
  ])('FR-099: toggling resource $uid over $held picks $chosen', ({ held, uid, chosen }) => {
    const rig = rigOf({ chosenResources: held })
    carryOutAction(rig.parts, act({ kind: 'toggleChosenResource', uid }), FRAME)
    expect(rig.sent).toEqual([{ type: 'resourcesPicked', chosenResources: chosen }])
  })

  it('IMPS-83: the document settings entry is handed to the session as the settings entry press', () => {
    const rig = rigOf()
    carryOutAction(rig.parts, act({ kind: 'toggleDocumentSettingsProperties' }), FRAME)
    expect(rig.sent).toEqual([{ type: 'settingsEntryPressed' }])
  })

  it('FR-150: the Agent API entry is handed to the session as its entry press', () => {
    const rig = rigOf()
    carryOutAction(rig.parts, act({ kind: 'toggleAgentApi' }), FRAME)
    expect(rig.sent).toEqual([{ type: 'agentApiEntryPressed' }])
  })
})

// Spec: UF-237, FR-072, IMPS-95, IMPS-81, IMPS-25, SK-19
describe('showPropertiesOfChoice / followChoiceOnPanel: the properties panel shows the last choice (FR-072)', () => {
  it('FR-072: with objects chosen, the panel is asked to show them', () => {
    const rig = rigOf({ selection: true })
    showPropertiesOfChoice(rig.parts, 'objects')
    expect(rig.sent).toEqual([{ type: 'propertiesOfChoiceAsked', subject: { selection: SELECTED, taskGroupIds: [] } }])
  })

  it('IMPS-25: a task group pick shows the task groups and leaves the objects out of the subject', () => {
    const rig = rigOf({ selection: true, chosenTaskGroups: ['top'] })
    showPropertiesOfChoice(rig.parts, 'taskGroups')
    expect(rig.sent).toEqual([{ type: 'propertiesOfChoiceAsked', subject: { selection: emptySelection(), taskGroupIds: ['top'] } }])
  })

  it('IMPS-81: with nothing chosen, the panel is asked nothing, so it keeps what it showed', () => {
    const rig = rigOf()
    showPropertiesOfChoice(rig.parts, 'objects')
    followChoiceOnPanel(rig.parts, FRAME)
    expect(rig.sent).toEqual([])
  })

  it('IMPS-95: when the choice moves while the panel shows, the panel moves to the new objects', () => {
    const rig = rigOf({ selection: true })
    followChoiceOnPanel(rig.parts, FRAME)
    expect(rig.sent).toEqual([{ type: 'selectionMoved', subject: { selection: SELECTED, taskGroupIds: [] } }])
  })

  it('IMPS-95: when only the task groups moved, the move was a task group pick and the panel shows the task groups', () => {
    const rig = rigOf({ selection: true, chosenTaskGroups: ['top', 'mid'], panelTaskGroups: ['top'] })
    followChoiceOnPanel(rig.parts, FRAME)
    expect(rig.sent).toEqual([{ type: 'selectionMoved', subject: { selection: emptySelection(), taskGroupIds: ['top', 'mid'] } }])
  })

  it('IMPS-95: when the task groups stayed as shown, the objects are the subject', () => {
    const rig = rigOf({ selection: true, chosenTaskGroups: ['top'], panelTaskGroups: ['top'] })
    followChoiceOnPanel(rig.parts, FRAME)
    expect(rig.sent).toEqual([{ type: 'selectionMoved', subject: { selection: SELECTED, taskGroupIds: ['top'] } }])
  })
})

// Spec: UF-237, FR-095, RD-7, OP-4, FR-153, IMPS-988, QN-17, IC-1, FR-159
describe('carryOutOwedAction: the action a question owed is carried after the person answered go on', () => {
  it('RD-7: an owed new document replaces the held document by RD-7 with the empty document', () => {
    const rig = rigOf({}, { emptyDocument: DOCUMENT })
    carryOutOwedAction(rig.parts, { kind: 'startNewDocument' } as never, FRAME)
    expect(rig.replaceHeldDocument).toHaveBeenCalledTimes(1)
    const call = rig.replaceHeldDocument.mock.calls[0]![0] as { row: string; editedBy: string }
    expect(call.row).toBe('RD-7')
  })

  it('IMPS-988: an owed GRS reset reloads the page', () => {
    const rig = rigOf()
    carryOutOwedAction(rig.parts, { kind: 'resetGrs' } as never, FRAME)
    expect(rig.pageReload).toHaveBeenCalledTimes(1)
  })

  it('OP-2: an owed open asks the flow to open from the chooser', () => {
    const rig = rigOf({}, { files: true })
    carryOutOwedAction(rig.parts, { kind: 'openDocumentFile' } as never, FRAME)
    expect(rig.sent).toEqual([{ type: 'documentOpenAsked', openRoute: OPEN_ROUTE_FROM_CHOOSER }])
  })

  it('LM-14: an owed open with no file store asks for nothing', () => {
    const rig = rigOf()
    carryOutOwedAction(rig.parts, { kind: 'openDocumentFile' } as never, FRAME)
    expect(rig.sent).toEqual([])
  })

  it('T-234: an owed document change writes every bundle through the gate and stands on what it created', () => {
    const rig = rigOf({ selection: true })
    carryOutOwedAction(rig.parts, { kind: 'changeDocument', writes: [[RENAME], [RENAME]], created: { kind: 'task', uid: G } } as never, FRAME)
    expect(rig.written).toEqual([[RENAME], [RENAME]])
    expect(typesOf(rig)).toEqual(['createdTaskSelected', 'propertiesOfChoiceAsked', 'creationApplied'])
  })

  it('FT-1: an owed document change before the first frame writes nothing', () => {
    const rig = rigOf()
    carryOutOwedAction(rig.parts, { kind: 'changeDocument', writes: [[RENAME]], created: null } as never, null)
    expect(rig.written).toEqual([])
  })

  it('FR-159: a time shift the gate refused (the held document did not change) tells no landing', () => {
    const rig = rigOf()
    carryOutOwedAction(rig.parts, { kind: 'changeDocument', writes: [[{ type: 'shiftScheduleByElapsedMinutes', elapsedMinutes: 60 }]], created: null } as never, FRAME)
    expect(typesOf(rig)).not.toContain('timeShiftApplied')
  })
})

const REPEAT_INTERVAL_MS = numberIn(cellOf('T-206', 'S-173', '既定'))

// Spec: UF-237, IMPS-774, FR-305, S-173, IC-13
describe('repeatHeldEntry: a held entry repeats the press, owes a frame, and waits the S-173 interval', () => {
  it('IMPS-774: with no press held, nothing repeats and no tick is set', () => {
    const rig = rigOf()
    repeatHeldEntry(rig.parts)
    expect(rig.ask).not.toHaveBeenCalled()
    expect(rig.tickEntryRepeat).not.toHaveBeenCalled()
  })

  it('S-173: with a press held on a zoom entry, the repeat owes one frame and sets the next tick S-173 later', () => {
    const press = { ...pressOf(SCENE, emptyPoint(SCENE)), on: { part: 'commandPalette', entry: 'IC-13', format: null } } as unknown as PointerPress
    const rig = rigOf({}, { pressed: press })
    repeatHeldEntry(rig.parts)
    expect(rig.ask).toHaveBeenCalledTimes(1)
    expect(rig.tickEntryRepeat).toHaveBeenCalledWith(REPEAT_INTERVAL_MS)
  })
})
