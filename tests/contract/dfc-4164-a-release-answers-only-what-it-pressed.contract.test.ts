// File: dfc-4164-a-release-answers-only-what-it-pressed.contract.test: DFC-4164: a press held on a surface or a question while a file is read answers nothing once another surface or question has taken its place, and a held answer key answers one question (FR-087 T-024a OP-3, OP-4, OP-24; T-028 IN-1; T-037 NT-7).

import { describe, expect, it } from 'vitest'

import { domInputSource } from '../../src/framework/dom-input-source/dom-input-source'
import { readRepoFile } from '../spec-files'
import {
  CONFIRMATION,
  EXPORT_CHOOSER,
  IMPORT_LIMITATIONS,
  OPEN_CHOOSER,
  UTF8,
  closeImportReport,
  jsonBytes,
  keyOfRow,
  oneTaskGroupDocument,
  partName,
  settle,
  shellStage,
  surfaceOfEntrance,
  there,
  type ShellStage,
  type StandInFile,
} from './cr-610-file-flow-stage'
import { specTable, unbroken } from './spec-table'
import { pointerOf, SCREEN } from '../unit/cr-541-stage'
import type { HumanInput } from '../../src/adapter/input-command-translator/input-command-translator'

const MSPDI = UTF8.encode(readRepoFile('docs/about/samples/sample-medium-sfa-webapp.en.xml', 'utf8'))
const THIRD_TASK_GROUP = 'cccccccc-0000-4000-8000-00000000000c'
const RESET_ENTRY = 'IC-139'
const DELETE_TASK_GROUP_ENTRY = 'IC-82'

const OP_3 = '`GRS` は、置き換え、合流、重ねの 3 つから取り込み方法を選ぶ入口を示すこと。'
const OP_4 = '作成者が現在の文書を置き換えるとき、`GRS` は、文書を捨てる前に未保存の編集について確認すること。'
const OP_24 = '作成者がキャンセルを押したとき、`GRS` は、現在の文書を変えずに開く経路を終えること。'

const keyNamed = (key: string): Parameters<ShellStage['key']>[0] => ({ ...keyOfRow('SK-25'), key })
const ruleOf = (id: string): string => unbroken(specTable('T-024a').rows.find((one) => one.id === id)?.cells.join(' ') ?? '')
const taskGroupIdsOf = (built: ShellStage): string[] => (built.loop.agentApiSeams().source.readSnapshot().document.scheduleData.taskGroups ?? []).map((one) => one.id)
const surfaceNow = (built: ShellStage): string | null => built.last().openModal?.surface ?? null
const questionNow = (built: ShellStage): string | null => built.last().confirmation?.question ?? null

// Why: the read waits until the case lets it land, so a press can begin before it and end after it.
function heldBack(file: StandInFile): () => Promise<void> {
  let release = (): void => undefined
  const landed = new Promise<void>((resolve) => {
    release = resolve
  })
  const handle = file.handle as { getFile: StandInFile['handle']['getFile'] }
  const read = handle.getFile.bind(file.handle)
  handle.getFile = async () => {
    await landed
    return read()
  }
  return async () => {
    release()
    await settle()
  }
}

async function beginOpening(built: ShellStage, name: string, bytes: Uint8Array): Promise<() => Promise<void>> {
  const file = built.file(name, bytes)
  const land = heldBack(file)
  built.browser.toOpen.push(file)
  await built.key(keyOfRow('SK-10'))
  return async () => {
    await land()
    await built.repaint()
  }
}

// Why: an opened file and an unsaved merge over it, then Ctrl+R whose read is held back: QN-5 stands when it lands.
async function beginReopeningOverEdits(built: ShellStage): Promise<() => Promise<void>> {
  const mine = built.file('mine.json', jsonBytes(there()))
  await built.open(mine)
  await built.press(OPEN_CHOOSER(), 'IC-71')
  await built.open(built.file('third.json', jsonBytes(oneTaskGroupDocument('Third', THIRD_TASK_GROUP, 33))))
  await built.press(OPEN_CHOOSER(), 'IC-72')
  await closeImportReport(built)
  expect(built.loop.hasUnsavedEdits(), 'premise: the merge left an unsaved edit').toBe(true)
  const land = heldBack(mine)
  await built.key(keyOfRow('SK-21'))
  return async () => {
    await land()
    await built.repaint()
  }
}

const raiseExportChooser = (built: ShellStage): Promise<void> => built.press(surfaceOfEntrance('IC-2'), 'IC-2')
const raiseWatermarkUnlock = (built: ShellStage): Promise<void> => built.press(surfaceOfEntrance('IC-41'), 'IC-41')

describe('DFC-4164 the manuscript these cases are driven by', () => {
  it('OP-3, OP-4 and OP-24 still leave the open to the answer of the person', () => {
    expect(ruleOf('OP-3')).toContain(OP_3)
    expect(ruleOf('OP-4')).toContain(OP_4)
    expect(ruleOf('OP-24')).toContain(OP_24)
  })
})

// Spec: OP-3, IN-1
describe('DFC-4164 a press held on the surface before leaves the Open As Dialog standing', () => {
  it('Given the close entry of the Save As Dialog is held, When the read lands and the press is let go, Then the Open As Dialog stands and still opens the file', async () => {
    const built = await shellStage()
    const land = await beginOpening(built, 'theirs.json', jsonBytes(there()))
    await raiseExportChooser(built)
    const letGo = await built.hold(EXPORT_CHOOSER(), 'IC-52')
    await land()
    expect(surfaceNow(built), 'premise: the Open As Dialog took the place').toBe(OPEN_CHOOSER())
    await letGo()
    expect(surfaceNow(built), OP_3).toBe(OPEN_CHOOSER())
    await built.press(OPEN_CHOOSER(), 'IC-71')
    expect(built.loop.agentApiSeams().source.readSnapshot().document.scheduleData.project?.title).toBe('There')
  })

  it('Given a format of the Save As Dialog is held, When the read lands and the press is let go, Then the Open As Dialog stands and nothing is written', async () => {
    const built = await shellStage()
    const land = await beginOpening(built, 'theirs.json', jsonBytes(there()))
    await raiseExportChooser(built)
    const letGo = await built.hold(EXPORT_CHOOSER(), null, { format: 'IO-2' })
    await land()
    await letGo()
    expect(surfaceNow(built), OP_3).toBe(OPEN_CHOOSER())
    expect(built.browser.saveQuestions()).toBe(0)
    await built.press(OPEN_CHOOSER(), 'IC-52')
    await built.open(built.file('again.json', jsonBytes(there())))
    expect(surfaceNow(built), 'a later open was taken').toBe(OPEN_CHOOSER())
  })

  it('Given the OK of the Import Report is held, When the read lands and the press is let go, Then the Open As Dialog stands', async () => {
    const built = await shellStage()
    await built.open(built.file('theirs.json', jsonBytes(there())))
    await built.press(OPEN_CHOOSER(), 'IC-72')
    expect(surfaceNow(built), 'premise: the merge left its report').toBe(partName('U-62'))
    const land = await beginOpening(built, 'next.json', jsonBytes(there()))
    const letGo = await built.hold(partName('U-62'), null, { isImportReportDismiss: true })
    await land()
    await letGo()
    expect(surfaceNow(built), OP_3).toBe(OPEN_CHOOSER())
  })
})

// Spec: OP-24, IN-1
describe('DFC-4164 a press held on the Watermark Unlock leaves the MSPDI limitations to be read', () => {
  it.each(['proceed', 'cancel'])('Given its %s is held, When an MSPDI lands and the press is let go, Then the limitations stand', async (confirmationAnswer) => {
    const built = await shellStage()
    const land = await beginOpening(built, 'theirs.xml', MSPDI)
    await raiseWatermarkUnlock(built)
    const letGo = await built.hold(partName('U-60'), null, { confirmationAnswer })
    await land()
    expect(surfaceNow(built), 'premise: the limitations took the place').toBe(IMPORT_LIMITATIONS())
    await letGo()
    expect(surfaceNow(built), OP_24).toBe(IMPORT_LIMITATIONS())
  })
})

// Spec: OP-4, OP-13, QN-5, IN-1
describe('DFC-4164 a press held on the question before leaves QN-5 to be asked', () => {
  it.each(['proceed', 'cancel'])('Given the %s of another question is held, When the reopened file lands and the press is let go, Then QN-5 stands and the edits stay', async (confirmationAnswer) => {
    const built = await shellStage()
    const land = await beginReopeningOverEdits(built)
    await built.press(partName('U-31'), RESET_ENTRY)
    expect(questionNow(built), 'premise: the reset question stands').toBe('QN-11')
    const letGo = await built.hold(CONFIRMATION(), null, { confirmationAnswer })
    await land()
    expect(questionNow(built), 'premise: QN-5 took the place').toBe('QN-5')
    await letGo()
    expect(questionNow(built), OP_4).toBe('QN-5')
    expect(built.loop.hasUnsavedEdits(), OP_4).toBe(true)
    await built.answer('proceed')
    expect(questionNow(built)).toBeNull()
    expect(built.loop.hasUnsavedEdits()).toBe(false)
  })
})

// Spec: OP-4, OP-13, QN-5, IN-1
describe('DFC-4171 a press held on a surface does nothing once a question stands over it', () => {
  const HELD_ON_SAVE_AS = [
    { named: 'a format', entry: null, extra: { format: 'IO-2' } },
    { named: 'the close entry', entry: 'IC-52', extra: {} },
  ]

  it.each(HELD_ON_SAVE_AS)('Given $named of the Save As Dialog is held, When QN-5 rises over it and the press is let go, Then both stand and the edits stay', async ({ entry, extra }) => {
    const built = await shellStage()
    const land = await beginReopeningOverEdits(built)
    await raiseExportChooser(built)
    const letGo = await built.hold(EXPORT_CHOOSER(), entry, extra)
    await land()
    expect(questionNow(built), 'premise: QN-5 rose over the dialog').toBe('QN-5')
    expect(surfaceNow(built), 'premise: the Save As Dialog stands under it').toBe(EXPORT_CHOOSER())
    await letGo()
    expect(questionNow(built), OP_4).toBe('QN-5')
    expect(surfaceNow(built)).toBe(EXPORT_CHOOSER())
    expect(built.browser.saveQuestions()).toBe(0)
    expect(built.loop.hasUnsavedEdits(), OP_4).toBe(true)
  })

  it.each(['Y', 'N'])('SCN-558 Given a format is held, When QN-5 rises and is answered by %s before the release, Then the release writes the file', async (key) => {
    const built = await shellStage()
    const land = await beginReopeningOverEdits(built)
    await raiseExportChooser(built)
    const letGo = await built.hold(EXPORT_CHOOSER(), null, { format: 'IO-2' })
    await land()
    expect(questionNow(built), 'premise: QN-5 rose over the dialog').toBe('QN-5')
    await built.key(keyNamed(key))
    expect([questionNow(built), surfaceNow(built)], 'premise: QN-5 is answered').toEqual([null, EXPORT_CHOOSER()])
    built.browser.toSave.push(built.file('out.json', new Uint8Array()))
    await letGo()
    await settle()
    expect(built.browser.saveQuestions()).toBe(1)
    expect(surfaceNow(built)).toBeNull()
  })

  it.each(['proceed', 'cancel'] as const)('Given the release did nothing, When QN-5 is answered by %s, Then the Save As Dialog still writes the file', async (answer) => {
    const built = await shellStage()
    const land = await beginReopeningOverEdits(built)
    await raiseExportChooser(built)
    const letGo = await built.hold(EXPORT_CHOOSER(), null, { format: 'IO-2' })
    await land()
    await letGo()
    await built.answer(answer)
    expect(questionNow(built)).toBeNull()
    expect(surfaceNow(built)).toBe(EXPORT_CHOOSER())
    const destination = built.file('out.json', new Uint8Array())
    built.browser.toSave.push(destination)
    await built.press(EXPORT_CHOOSER(), null, { format: 'IO-2' })
    await settle()
    expect(built.browser.saveQuestions()).toBe(1)
    expect(surfaceNow(built)).toBeNull()
  })
})

// Spec: NT-7, IN-1, IN-4, WB-10
describe('DFC-4171 while a question stands, a press on the surface under it does nothing', () => {
  async function questionOverSaveAs(): Promise<ShellStage> {
    const built = await shellStage()
    const land = await beginReopeningOverEdits(built)
    await raiseExportChooser(built)
    await land()
    expect([questionNow(built), surfaceNow(built)], 'premise: QN-5 stands over the Save As Dialog').toEqual(['QN-5', EXPORT_CHOOSER()])
    return built
  }

  const PRESSES = [
    { named: 'a format', entry: null, extra: { format: 'IO-2' } },
    { named: 'the close entry', entry: 'IC-52', extra: {} },
  ]

  it.each(PRESSES)('Given QN-5 stands over the Save As Dialog, When $named is pressed and let go, Then both stand and nothing is written', async ({ entry, extra }) => {
    const built = await questionOverSaveAs()
    await built.press(EXPORT_CHOOSER(), entry, extra)
    expect([questionNow(built), surfaceNow(built)]).toEqual(['QN-5', EXPORT_CHOOSER()])
    expect(built.browser.saveQuestions()).toBe(0)
    expect(built.loop.hasUnsavedEdits()).toBe(true)
  })

  it('Given a format was pressed while QN-5 stood, When QN-5 is answered by a key before the release, Then the release does nothing', async () => {
    const built = await questionOverSaveAs()
    const letGo = await built.hold(EXPORT_CHOOSER(), null, { format: 'IO-2' })
    await built.key(keyNamed('N'))
    await letGo()
    expect([questionNow(built), surfaceNow(built)]).toEqual([null, EXPORT_CHOOSER()])
    expect(built.browser.saveQuestions()).toBe(0)
  })

  // Spec: SCN-557, WB-10, GR-24
  it('SCN-557 Given QN-5 stands over the Save As Dialog, When its title band is dragged to the right, Then the dialog moves and QN-5 stands', async () => {
    const built = await questionOverSaveAs()
    const windowBox = { x: 400, y: 280, width: 200, height: 240 }
    const range = { x: 0, y: 0, width: SCREEN.width, height: SCREEN.height }
    await built.hold(EXPORT_CHOOSER(), null, {
      windowGrab: { window: 'closeOnlyTitledSurface', region: 'titleBand', windowBox, range, floor: { width: 200, height: 240 } },
    })
    built.loop.receiveInput(pointerOf('move', 560, 300))
    await built.repaint()
    built.loop.receiveInput(pointerOf('up', 560, 300))
    await built.repaint()
    expect(built.last().openModalAt).toEqual({ x: windowBox.x + 60, y: windowBox.y })
    expect([questionNow(built), surfaceNow(built)]).toEqual(['QN-5', EXPORT_CHOOSER()])
    expect(built.browser.saveQuestions()).toBe(0)
  })

  it('SCN-559 Given the title band is being dragged, When QN-5 rises and the band is let go, Then the dialog stays where it was let go', async () => {
    const built = await shellStage()
    const land = await beginReopeningOverEdits(built)
    await raiseExportChooser(built)
    const windowBox = { x: 400, y: 280, width: 200, height: 240 }
    const range = { x: 0, y: 0, width: SCREEN.width, height: SCREEN.height }
    await built.hold(EXPORT_CHOOSER(), null, {
      windowGrab: { window: 'closeOnlyTitledSurface', region: 'titleBand', windowBox, range, floor: { width: 200, height: 240 } },
    })
    built.loop.receiveInput(pointerOf('move', 530, 300))
    await land()
    expect(questionNow(built), 'premise: QN-5 rose').toBe('QN-5')
    built.loop.receiveInput(pointerOf('move', 560, 300))
    await built.repaint()
    built.loop.receiveInput(pointerOf('up', 560, 300))
    await built.repaint()
    expect(built.last().openModalAt).toEqual({ x: 460, y: 280 })
    expect([questionNow(built), surfaceNow(built)]).toEqual(['QN-5', EXPORT_CHOOSER()])
  })

  const ANSWERS = [
    { named: 'Yes', isDropped: true, give: (built: ShellStage) => built.answer('proceed') },
    { named: 'No', isDropped: false, give: (built: ShellStage) => built.answer('cancel') },
    { named: 'the y key', isDropped: true, give: (built: ShellStage) => built.key(keyNamed('Y')) },
    { named: 'the n key', isDropped: false, give: (built: ShellStage) => built.key(keyNamed('N')) },
    { named: 'the Esc key', isDropped: false, give: (built: ShellStage) => built.key(keyNamed('Esc')) },
  ]

  it.each(ANSWERS)('Given a press under QN-5 did nothing, When QN-5 is answered by $named, Then it is answered and the Save As Dialog writes the file', async ({ isDropped, give }) => {
    const built = await questionOverSaveAs()
    await built.press(EXPORT_CHOOSER(), null, { format: 'IO-2' })
    await give(built)
    expect([questionNow(built), surfaceNow(built)]).toEqual([null, EXPORT_CHOOSER()])
    expect(built.loop.hasUnsavedEdits()).toBe(!isDropped)
    built.browser.toSave.push(built.file('out.json', new Uint8Array()))
    await built.press(EXPORT_CHOOSER(), null, { format: 'IO-2' })
    await settle()
    expect(built.browser.saveQuestions()).toBe(1)
    expect(surfaceNow(built)).toBeNull()
  })
})

// Spec: IN-1
describe('DFC-4164 a press whose own surface or question still stands is answered as before', () => {
  it('Given the reset question stands over the Open As Dialog, When its cancel is let go after the read landed, Then the question is answered', async () => {
    const built = await shellStage()
    const land = await beginOpening(built, 'theirs.json', jsonBytes(there()))
    await built.press(partName('U-31'), RESET_ENTRY)
    const letGo = await built.hold(CONFIRMATION(), null, { confirmationAnswer: 'cancel' })
    await land()
    await letGo()
    expect(questionNow(built)).toBeNull()
    expect(surfaceNow(built)).toBe(OPEN_CHOOSER())
  })

  it('Given an entry outside the surface is held, When the read lands and the press is let go, Then the entry acts and the Open As Dialog stands', async () => {
    const built = await shellStage()
    const land = await beginOpening(built, 'theirs.json', jsonBytes(there()))
    await raiseExportChooser(built)
    const before = built.last().language
    const letGo = await built.hold(partName('U-31'), 'IC-21')
    await land()
    await letGo()
    expect(built.last().language).not.toBe(before)
    expect(surfaceNow(built)).toBe(OPEN_CHOOSER())
  })
})

// Spec: NT-7
describe('DFC-4164 a held answer key answers one question', () => {
  interface KeyDown {
    readonly key: string
    readonly repeat: boolean
    readonly ctrlKey?: boolean
  }

  const keyboardInto = (receive: (input: HumanInput) => void): ((one: KeyDown) => void) => {
    const listeners = new Map<string, (event: Event) => void>()
    const host = {
      innerWidth: 800,
      innerHeight: 600,
      addEventListener: (type: string, listener: (event: Event) => void) => void listeners.set(type, listener),
      removeEventListener: () => undefined,
    }
    const source = domInputSource(host as never, () => false, {} as never)
    source.watchInput(receive)
    return (one) => listeners.get('keydown')?.({ code: '', ctrlKey: false, shiftKey: false, altKey: false, metaKey: false, preventDefault: () => undefined, ...one } as unknown as Event)
  }

  const heardFrom = (events: readonly KeyDown[]): string[] => {
    const heard: string[] = []
    events.forEach(keyboardInto((input) => void (input.kind === 'key' && heard.push(input.key))))
    return heard
  }

  it.each(['y', 'n', 'Y', 'N'])('Given %s is held, When its keydown repeats, Then only the first one is reported', (key) => {
    expect(heardFrom([{ key, repeat: false }, { key, repeat: true }, { key, repeat: true }])).toEqual([key.toUpperCase()])
  })

  it('Given Ctrl+Y is held, When its keydown repeats, Then every one is reported, so redoing goes on', () => {
    expect(heardFrom([{ key: 'y', repeat: false, ctrlKey: true }, { key: 'y', repeat: true, ctrlKey: true }])).toEqual(['Y', 'Y'])
  })

  // Spec: SCN-549, QN-1, QN-5, OP-4
  it.each(['y', 'n'])('SCN-549 Given QN-1 was answered by %s and the key stays down, When the read raises QN-5 and the key repeats, Then QN-5 stands until n is pressed again', async (key) => {
    const built = await shellStage()
    const land = await beginReopeningOverEdits(built)
    const type = keyboardInto((input) => built.loop.receiveInput(input))
    await built.press(surfaceOfEntrance(DELETE_TASK_GROUP_ENTRY), DELETE_TASK_GROUP_ENTRY, { taskGroupId: THIRD_TASK_GROUP })
    expect(questionNow(built), 'premise: deleting a task group that holds a task asks').toBe('QN-1')
    type({ key, repeat: false })
    await built.repaint()
    expect(questionNow(built), 'premise: the key answered QN-1').toBeNull()
    expect(taskGroupIdsOf(built).includes(THIRD_TASK_GROUP), 'premise: y deletes, n keeps').toBe(key === 'n')
    await land()
    for (let count = 0; count < 3; count += 1) type({ key, repeat: true })
    await settle()
    await built.repaint()
    expect(questionNow(built), OP_4).toBe('QN-5')
    expect(built.loop.hasUnsavedEdits(), OP_4).toBe(true)
    const kept = built.loop.agentApiSeams().source.readSnapshot().document
    type({ key: 'n', repeat: false })
    await settle()
    await built.repaint()
    expect(questionNow(built)).toBeNull()
    expect(built.loop.agentApiSeams().source.readSnapshot().document).toBe(kept)
    expect(built.loop.hasUnsavedEdits()).toBe(true)
  })

  // Spec: SCN-551, SK-25
  it('SCN-551 Given no question stands and nothing is unsaved, When n is kept down and repeats 3 times, Then one new document is started and nothing is asked', async () => {
    const built = await shellStage()
    const documentNow = () => built.loop.agentApiSeams().source.readSnapshot().document
    const type = keyboardInto((input) => built.loop.receiveInput(input))
    const press = async (repeat: boolean): Promise<void> => {
      type({ key: 'n', repeat })
      await settle()
      await built.repaint()
    }
    expect([questionNow(built), built.loop.hasUnsavedEdits()], 'premise: no question, no unsaved edit').toEqual([null, false])
    const opened = documentNow()
    await press(false)
    const started = documentNow()
    expect(started, 'premise: n started a new document').not.toBe(opened)
    for (let count = 0; count < 3; count += 1) await press(true)
    expect(documentNow()).toBe(started)
    expect(questionNow(built)).toBeNull()
    await press(false)
    expect(documentNow(), 'premise: a second start would have shown').not.toBe(started)
  })
})
