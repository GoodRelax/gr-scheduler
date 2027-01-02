// File: cr-950-ai-usage-note.contract.test: AI usage notes on tasks and milestones.

import { afterEach, expect, it } from 'vitest'

import { answerRelayedCall } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { documentFromJson, documentFromMspdi, jsonFromDocument, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import { relayedCallOf, schemaToolResultOf } from '../../src/adapter/mcp-tool-translator/mcp-tool-translator'
import type { ScreenViewReadings } from '../../src/adapter/screen-renderer/screen-renderer'
import { tooltipsFromScreenView } from '../../src/adapter/screen-renderer/tooltips'
import type { Task } from '../../src/entity/document-model/schedule/schedule'
import type { Document } from '../../src/entity/document-model/document/document'
import { emptyScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { imageToJsonPromptText } from '../../src/use-case/import-schedule-from-image/import-schedule-from-image'
import { readRepoFile } from '../spec-files'
import { validateEntity } from '../fixtures/grs-document'
import { descendants, surfaceOf, wire, type FakeElement } from '../fixtures/fake-browser'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'
import { midX, midY } from '../unit/cr-430-bench'
import { NO_MODIFIERS, planBox, pointer } from '../unit/cr-430-stage'
import { april, asDocument, rowIdOf, taskElementOf, taskOf, taskRow } from '../unit/cr-646-stage'
import { appliesToOf, fieldOf, panelOf, T_016, taskItem } from './cr-606-stage'
import { jsonBytes, OPEN_CHOOSER, shellStage, UTF8 } from './cr-610-file-flow-stage'
import { keyOf, restoreAnimationFrames, shiftStage, type ShiftStage } from './cr-757-stage'
import { agentApiOf, readSearchRowsOf, searchRead, searchShown, windowStage } from './cr-760-stage'

afterEach(restoreAnimationFrames)

const UID = 12
const ROW = 'PR-58'
const MARK = 'usage-check-950'
const NOTE = ' Estimate: 5%\nActual: 7%, 340,000 tokens, USD 1.20 '
const LIMIT = '\u8a08'.repeat(1023) + '\u{20bb7}'
const design = (grs: Partial<Task['grs']> = {}) => taskRow(UID, { name: 'Design', notes: 'Prototype', grs })
const approval = (grs: Partial<Task['grs']> = {}) => taskRow(13, { name: 'Approval', milestone: true, start: april(13), finish: april(13), grs })
const plan = () => asDocument({ tasks: [design()], settings: { dayWidthPx: 60 } })
const task = (document: Document) => taskOf(document, UID)

function opened(text: string): Document {
  const read = documentFromJson(text, '2.0.0')
  if (!read.ok) throw new Error(JSON.stringify(read.faults))
  return read.document
}

async function select(document: Document, uid = UID) {
  const on = await shiftStage(document)
  const box = planBox(on.loop, uid)
  for (const phase of ['down', 'up'] as const) {
    await on.press(pointer(phase, midX(box), midY(box)))
  }
  const kind = taskOf(document, uid).milestone ? 'milestone' : 'task'
  const rows = T_016.filter((item) => appliesToOf(item) === 'Task' && (item.shownFor === kind || item.shownFor === 'both'))
  expect(on.lastView().propertiesPanel?.fields.map((field) => field.row)).toEqual(rows.map((item) => item.id))
  return on
}

function entry(on: ShiftStage) {
  const field = fieldOf(on.lastView().propertiesPanel!, ROW)
  expect(field.name).toBe('AI Usage Note')
  expect(field.isEditable).toBe(true)
  expect(field.controls).toHaveLength(1)
  const control = field.controls[0]!
  expect(control.kind).toBe('multiline')
  return control
}

async function commit(on: ShiftStage, text: string) {
  const built = wire({ preference: 'light', hue: 214 })
  const surface = surfaceOf(built)
  surface.showScreenView(on.lastView())
  const controls = descendants(built.root()).filter((one) => one.tagName === 'TEXTAREA' && one.getAttribute('data-field-row') === ROW)
  expect(controls).toHaveLength(1)
  const target = controls[0]!
  expect(target.value).toBe(entry(on).text)
  const enter = keyOf('SK-19')
  function raise(type: string) {
    for (let at: FakeElement | null = target; at !== null; at = at.parentNode) {
      const event = { type, target, currentTarget: at, key: enter.key, defaultPrevented: false, preventDefault() {}, stopPropagation() {} }
      for (const one of built.world.registrations) {
        if (one.node === at && one.type === type) one.listener(event)
      }
    }
  }
  target.focus()
  raise('focusin')
  target.value = text
  raise('input')
  raise('keydown')
  const held = surface.readFieldCommit()!
  expect(held.row).toBe(ROW)
  expect(held.text).toBe(text)
  await on.commitField(held.row, held.key, held.text)
}

// Spec: SCN-360, IMPS-2195, IMPS-2196, SK-6, SK-7
it('SCN-360 keeps both lines, surrounding spaces and separate notes through undo, redo and reopen', async () => {
  const before = plan()
  const on = await select(before)
  expect(task(on.loop.document())).toEqual(task(before))
  expect(entry(on).text).toBe('')
  await commit(on, NOTE)
  expect(task(on.loop.document()).grs.aiUsageNote).toBe(NOTE)
  await on.press(keyOf('SK-6'))
  expect(task(on.loop.document()).grs).not.toHaveProperty('aiUsageNote')
  await on.press(keyOf('SK-7'))
  const saved = opened(jsonFromDocument(on.loop.document()))
  expect(task(saved)).toEqual({ ...task(before), grs: { ...task(before).grs, aiUsageNote: NOTE } })
  expect(entry(await select(saved)).text).toBe(NOTE)
})

// Spec: SCN-361, PR-58, FR-038
it('SCN-361 switches language on a milestone and removes the key on a blank commit', async () => {
  const on = await select(asDocument({ tasks: [approval({ aiUsageNote: NOTE })] }), 13)
  expect(on.lastView().language).toBe('ja')
  expect(entry(on).text).toBe(NOTE)
  await on.take('IC-21')
  expect(on.lastView().language).toBe('en')
  expect(entry(on).text).toBe(NOTE)
  await commit(on, '')
  expect(taskOf(on.loop.document(), 13).grs).not.toHaveProperty('aiUsageNote')
  const again = await select(opened(jsonFromDocument(on.loop.document())), 13)
  expect(entry(again).text).toBe('')
  await commit(again, NOTE)
  expect(taskOf(again.loop.document(), 13).grs.aiUsageNote).toBe(NOTE)
  await commit(again, ' \n\t ')
  expect(taskOf(again.loop.document(), 13).grs).not.toHaveProperty('aiUsageNote')
  await again.press(keyOf('SK-6'))
  expect(taskOf(again.loop.document(), 13).grs.aiUsageNote).toBe(NOTE)
  await again.press(keyOf('SK-7'))
  expect(taskOf(again.loop.document(), 13).grs).not.toHaveProperty('aiUsageNote')
})

// Spec: SCN-362, AT-244, IMPS-2197
it('SCN-362 counts code points including line breaks and refuses an extra one', async () => {
  const on = await select(plan())
  for (const text of ['x', LIMIT]) {
    await commit(on, text)
    expect(task(on.loop.document()).grs.aiUsageNote).toBe(text)
  }
  expect(task(opened(jsonFromDocument(on.loop.document()))).grs.aiUsageNote).toBe(LIMIT)
  const held = task(grsJsonFileOf(on.loop.document()) as Document)
  expect(validateEntity('Task', held).errors).toEqual([])
  const tooLong = LIMIT + '\n'
  expect(validateEntity('Task', { ...held, grs: { ...held.grs, aiUsageNote: tooLong } }).valid).toBe(false)
  await commit(on, tooLong)
  expect(task(on.loop.document()).grs.aiUsageNote).toBe(LIMIT)
  expect(on.lastView().notifications[0]?.raisedNotifications[0]?.reason).toBe('RS-10')
  await on.press(keyOf('SK-6'))
  expect(task(on.loop.document()).grs.aiUsageNote).toBe('x')
})

const REVIEW = 'Difference Review Dialog'

async function review(document: Document, name: string, bytes: Uint8Array) {
  const on = await shellStage({ document })
  await on.open(on.file(name, bytes))
  await on.press(OPEN_CHOOSER(), 'IC-72')
  expect(on.last().openModal?.surface).toBe(REVIEW)
  return on
}

// Spec: SCN-363, IMPS-2198, IMPS-1860
it('SCN-363 omits the note from the tooltip, table, search, filters and difference review', async () => {
  const document = asDocument({ tasks: [design({ aiUsageNote: MARK })] })
  const on = await windowStage(document)
  const readings = {
    pointer: { x: 300, y: 200 }, pointerRestedMs: Infinity, iconUnderPointer: null,
    hintHolderUnderPointer: { kind: 'task', taskUid: UID },
  } as ScreenViewReadings
  const tips = tooltipsFromScreenView(on.last(), document.documentSettings!, emptyScreenSession, readings, document.scheduleData)
  const tip = tips.find((one) => one.anchor.kind === 'task')
  expect(tip?.text).toContain('Design')
  expect(JSON.stringify(tip)).not.toContain(MARK)
  await searchShown(on)
  const table = searchRead(on)
  expect(table.rows.map((row) => row.uid)).toEqual([UID])
  const shown = JSON.stringify(on.last().searchWindow)
  expect(shown).not.toContain(MARK)
  expect(shown).not.toMatch(/aiUsageNote|AI Usage Note/)
  const filters = definition('document', 'ColumnFilter').column.enum
  expect(filters).toContain('taskName')
  expect(filters).not.toContain('aiUsageNote')
  expect(filters).not.toContain('grs.aiUsageNote')
  const api = agentApiOf(on)
  expect(readSearchRowsOf(api, 'Design').taskRows).toHaveLength(1)
  expect(readSearchRowsOf(api, MARK).taskRows).toEqual([])
  const incoming = asDocument({ tasks: [taskRow(UID, { name: 'Renamed' })] })
  const dialog = await review(document, 'other.json', jsonBytes(incoming))
  const text = JSON.stringify(dialog.last().openModal)
  expect(text).toContain('Renamed')
  expect(text).not.toContain(MARK)
})

const edit = { type: 'editTask', taskUid: UID } as const
const setNote = (aiUsageNote: string) => ({ ...edit, set: { grs: { aiUsageNote } } })
const clear = ['/grs/aiUsageNote'] as const
const rename = { ...edit, set: { name: 'Basic design' } }

function definition(part: 'document' | 'commands', name: string) {
  const schemas = {
    documentSchema: readRepoFile('docs/spec/_source/grs-document.schema.json', 'utf8'),
    commandsSchema: readRepoFile('docs/spec/_source/grs-commands.schema.json', 'utf8'),
  }
  const first = schemaToolResultOf(schemas, { part, defs: [name] }).content[0]
  if (first?.type !== 'text') throw new Error('No schema text')
  return JSON.parse(first.text).defs[name].properties
}

// Spec: SCN-364, CM-105, AT-244, AM-7
it('SCN-364 advertises, sets, keeps and clears the note through the relay and Agent API', async () => {
  const bounds = { type: 'string', minLength: 1, maxLength: 1024 }
  expect(definition('document', 'Task').grs.properties.aiUsageNote).toMatchObject(bounds)
  const command = definition('commands', 'editTask')
  expect(command.set.properties.grs.properties.aiUsageNote).toMatchObject(bounds)
  expect(command.clear.items.enum).toContain(clear[0])
  const api = agentApiOf(await windowStage(plan()))
  const read = () => task(api.readDocument(false, [UID], ['tasks']))
  expect(read().grs).not.toHaveProperty('aiUsageNote')
  for (const change of [setNote(NOTE), rename, { ...edit, clear }]) {
    const request = { expectedStamp: api.readStamp(), commands: [change] }
    const call = relayedCallOf({ name: 'applyCommands', arguments: { request } })!
    expect(await answerRelayedCall(api, call, () => undefined)).toMatchObject({ result: { isAccepted: true } })
    if ('clear' in change) expect(read().grs).not.toHaveProperty('aiUsageNote')
    else expect(read().grs.aiUsageNote).toBe(NOTE)
  }
  expect(read().name).toBe(rename.set.name)
  expect(api.applyCommands({ expectedStamp: api.readStamp(), commands: [setNote(LIMIT)] }).isAccepted).toBe(true)
  expect(read().grs.aiUsageNote).toBe(LIMIT)
  const blank = '  \n '
  expect(api.applyCommands({ expectedStamp: api.readStamp(), commands: [setNote(blank)] }).isAccepted).toBe(true)
  expect(read().grs.aiUsageNote).toBe(blank)
})

// Spec: SCN-365, IMPS-2197, AG-3
it('SCN-365 refuses bad types, lengths and conflicts without committing the first command', async () => {
  const api = agentApiOf(await windowStage(asDocument({ tasks: [design({ aiUsageNote: NOTE })] })))
  const before = api.readDocument(false, [], [])
  expect(task(before).grs.aiUsageNote).toBe(NOTE)
  const expectedStamp = api.readStamp()
  for (const value of ['', 'x'.repeat(1025), 7, null, 'overlap']) {
    const change = value === 'overlap' ? { ...setNote('8%'), clear } : { ...edit, set: { grs: { aiUsageNote: value } } }
    const result = api.applyCommands({ expectedStamp, commands: [rename, change as never] })
    if (result.isAccepted) throw new Error('Bad batch accepted')
    if (typeof value === 'string') {
      expect(result.refusal.reason).toBe('commandRefused')
      expect(result.refusal.commandRefusals).toMatchObject([
        { commandIndex: 1, reason: value === 'overlap' ? 'fieldSetAndCleared' : 'malformedRequest' },
      ])
    } else expect(result.refusal.reason).toBe('malformedRequest')
    expect(api.readDocument(false, [], [])).toEqual(before)
    expect(api.readStamp()).toEqual(expectedStamp)
  }
})

// Spec: SCN-366, DU-1, CM-8, CM-28, SK-4, SK-5
it('SCN-366 drops both notes on copies and keeps the originals', async () => {
  const source = rowIdOf(0)
  const target = rowIdOf(2)
  const before = asDocument({
    tasks: [design({ aiUsageNote: MARK }), approval({ aiUsageNote: NOTE, taskGroupId: source })],
    settings: { dayWidthPx: 60 },
  })
  const on = await select(before)
  await on.press(keyOf('SK-4'))
  await on.press(keyOf('SK-5'))
  const check = (document: Document, count: number) => {
    expect(task(document).grs.aiUsageNote).toBe(MARK)
    expect(taskOf(document, 13).grs.aiUsageNote).toBe(NOTE)
    const copies = document.scheduleData.tasks!.filter((one) => one.uid !== UID && one.uid !== 13)
    expect(copies).toHaveLength(count)
    for (const copy of copies) expect(copy.grs).not.toHaveProperty('aiUsageNote')
  }
  check(on.loop.document(), 1)
  const drag = await select(before)
  const box = planBox(drag.loop, UID)
  const ctrl = { ...NO_MODIFIERS, isCtrlPressed: true }
  await drag.press(pointer('down', midX(box), midY(box), ctrl))
  await drag.press(pointer('move', box.x1 + 60, midY(box), ctrl))
  await drag.press(pointer('up', box.x1 + 60, midY(box), ctrl))
  check(drag.loop.document(), 1)
  const api = agentApiOf(await windowStage(before))
  for (const command of [
    { type: 'pasteTaskGroupSubtree', sourceTaskGroupId: source, newTaskGroupIdBySourceTaskGroupId: { [source]: target } },
    { type: 'pasteTasks', sourceTaskUids: [UID] },
  ] as const) {
    expect(api.applyCommands({ expectedStamp: api.readStamp(), commands: [command] }).isAccepted).toBe(true)
  }
  const after = api.readDocument(false, [], [])
  check(after, 3)
  expect(after.scheduleData.tasks!.filter((one) => one.grs.taskGroupId === target).map((one) => one.name).sort())
    .toEqual(['Approval', 'Design'])
})

const xml = (document: Document) => mspdiFromDocument(document, '2026-12-30T00:00:00').text

// Spec: SCN-367, IMPS-2198, AT-32
it('SCN-367 writes only the original notes back to MSPDI', async () => {
  const read = documentFromMspdi(xml(plan()), plan())
  if (!read.ok) throw new Error(JSON.stringify(read.faults))
  const api = agentApiOf(await windowStage(read.document))
  expect(api.applyCommands({ expectedStamp: api.readStamp(), commands: [setNote(MARK)] }).isAccepted).toBe(true)
  const text = xml(api.readDocument(true, [], []))
  expect(taskElementOf(text, UID)).toContain('<Notes>Prototype</Notes>')
  expect(text).not.toContain(MARK)
  expect(text).not.toContain('aiUsageNote')
  expect(task(api.readDocument(false, [], [])).grs.aiUsageNote).toBe(MARK)
})

const finish = april(15, '17:00:00')
const incoming = (grs: Partial<Task['grs']> = {}) => asDocument({ tasks: [{ ...design(grs), finish }, taskRow(13, { finish })] })

async function overwrite(document: Document, name: string, bytes: Uint8Array) {
  const on = await review(document, name, bytes)
  await on.press(REVIEW, 'IC-95')
  const after = on.loop.document()
  for (const uid of [UID, 13]) expect(taskOf(after, uid).finish).toBe(finish)
  expect(taskOf(after, 13).grs).not.toHaveProperty('aiUsageNote')
  return task(after).grs
}

// Spec: SCN-368, MG-8
it('SCN-368 keeps local presence and absence when MSPDI replaces dates', async () => {
  const current = asDocument({ tasks: [design({ aiUsageNote: MARK }), taskRow(13)] })
  const grs = await overwrite(current, 'design.xml', UTF8.encode(xml(incoming())))
  expect(grs.aiUsageNote).toBe(MARK)
})

// Spec: SCN-369, MG-8a, MG-12
it('SCN-369 takes incoming presence and absence on GRS JSON overwrite', async () => {
  const grs = { aiUsageNote: MARK }
  const current = asDocument({ tasks: [design(grs), taskRow(13, { grs })] })
  const merged = await overwrite(current, 'design.json', jsonBytes(incoming({ aiUsageNote: NOTE })))
  expect(merged.aiUsageNote).toBe(NOTE)
})

// Spec: SCN-370, IMPS-2199
it('SCN-370 opens and saves a document without a note, and adds no note', () => {
  const old = { ...plan(), grsJsonVersion: '2.0.0' }
  const read = opened(JSON.stringify(grsJsonFileOf(old)))
  expect(fieldOf(panelOf(read, taskItem(UID)), ROW).controls[0]?.text).toBe('')
  expect(task(read).grs).not.toHaveProperty('aiUsageNote')
  expect(task(read).grs).toStrictEqual(task(old).grs)
  const saved = JSON.parse(jsonFromDocument(read)) as Document
  expect(saved.grsJsonVersion).toBe('2.0.0')
  expect(task(saved).grs).toStrictEqual(task(old).grs)
})

// Spec: SCN-371, FR-068
it('SCN-371 tells both image readers to omit usage and charges without guessing', () => {
  for (const language of ['ja', 'en'] as const) {
    const source = readRepoFile(`docs/spec/_source/image-to-grs-json-prompt.${language}.md`, 'utf8')
    const rule = source.split(/\r?\n/).filter((line) => line.includes('grs.aiUsageNote'))
    expect(rule).toHaveLength(1)
    expect(imageToJsonPromptText(language, '2.0.0')).toContain(rule[0]!)
  }
})
