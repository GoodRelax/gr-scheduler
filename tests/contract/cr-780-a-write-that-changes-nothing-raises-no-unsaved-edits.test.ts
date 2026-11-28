// CR-780 spec-only cases: a write that leaves the document as it was raises no unsaved edits (FR-100, ZE-4, T-290, QN-5).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { installAgentApi, type AgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import type { Document } from '../../src/entity/document-model/document/document'
import type { FieldCommit } from '../../src/adapter/screen-renderer/screen-renderer'
import { taskGroupDocument, taskOf } from '../unit/cr-541-stage'
import { unbroken } from './spec-table'
import { exportStage, restoreAnimationFrames, type ExportStage } from './w3-t3-frame-stage'

afterEach(restoreAnimationFrames)

const REQUIREMENTS = unbroken(
  readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8').replace(/\r\n/g, '\n'),
)

// Spec: IMPS-979
const CLAUSE_UNCHANGED_WRITE_RAISES_NOTHING =
  '書き込みが文書を変えなかったとき（取り消しの手が増えないとき —— 手で同じ値に打ち直した、掴んだものを元の所で離した）、`GRS` は、未保存の編集を立てないこと。'

const TASK_GROUP_TITLE_DIVIDER = 'taskGroupPanel'
const HIGHLIGHT_ID = 'cr780-highlight-box'
const NEW_DOCUMENT_ENTRY = 'IC-98'
const SETTINGS_ENTRY = 'IC-17'
const SHOWS_TIME_OF_DAY_ROW = 'K-146'
const SHOWS_TIME_OF_DAY_COLUMN = 'isTimeOfDayVisible'

// Why: a long plan, so the body center of the bar is a point a click picks the task at.
const LONG_PLAN = { start: '2026-04-06T08:00:00', finish: '2026-06-26T17:00:00' }

const documentOf = (): Document =>
  taskGroupDocument(
    [
      { id: 'g1', parentId: null },
      { id: 'g2', parentId: null },
    ],
    {},
    {
      highlightBoxes: [
        // Why: the beta box (CR-851): whole days, an end at 00:00 keeping its own day (MAPPING R6); a null stroke is the
        // theme line of 1 px and a null fill the theme at opacity 50; a null corner is no rounding (MAPPING HighlightBox rows).
        {
          id: HIGHLIGHT_ID,
          style: { fill: { color: { type: 'theme' }, opacityPercent: 50 }, stroke: { color: { type: 'theme' }, widthPx: 1 } },
          firstDay: '2026-04-06',
          lastDay: '2026-04-16',
          firstTaskGroupId: 'g1',
          lastTaskGroupId: 'g2',
        },
      ],
    },
  ) as unknown as Document

function stageOf(): ExportStage {
  return exportStage(documentOf())
}

function apiOf(stage: ExportStage): AgentApi {
  return installAgentApi({
    ...stage.loop.agentApiSeams(),
    writerName: 'cr-780 tester',
    schemaVersion: documentOf().schemaVersionUtc,
  } as never)
}

const write = (api: AgentApi, commands: readonly unknown[]) =>
  api.applyCommands({ expectedStamp: api.readStamp(), commands: commands as never })

const taskNameOf = (stage: ExportStage, uid: number): string => {
  const found = (stage.loop.document().scheduleData.tasks as unknown as { uid: number; name: string }[]).find((one) => one.uid === uid)
  if (found === undefined) throw new Error(`premise: task ${uid} exists`)
  return found.name
}

function dividerOf(stage: ExportStage): { readonly x: number; readonly y: number } {
  const divider = stage.lastView().frame.dividers.find((one) => one.panel === TASK_GROUP_TITLE_DIVIDER)
  if (divider === undefined) throw new Error('premise: the Task Group Panel divider is drawn')
  return { x: divider.line.x + divider.line.width / 2, y: divider.line.y + divider.line.height / 2 }
}

function highlightCorner(stage: ExportStage): { readonly x: number; readonly y: number } {
  const found = stage.loop.current()?.geometry.highlightBoxes.find((one) => one.id === HIGHLIGHT_ID)
  if (found === undefined) throw new Error('premise: the frame drew the highlight box')
  return { x: found.box.x + found.box.width, y: found.box.y }
}

const pxPerDay = (stage: ExportStage): number => {
  const values = stage.loop.current()
  if (values === null) throw new Error('premise: the loop has run a frame')
  return values.layout.pxPerDay
}

// Why: the entrance the question hangs on is pressed as a person presses it; QN-5 stands on the view only when asked.
async function newDocumentAsks(stage: ExportStage): Promise<string | null> {
  await stage.take(NEW_DOCUMENT_ENTRY)
  return stage.lastView().confirmation?.question ?? null
}

describe('CR-780 -- the manuscript still says what these cases read', () => {
  it(CLAUSE_UNCHANGED_WRITE_RAISES_NOTHING, () => {
    expect(REQUIREMENTS).toContain(CLAUSE_UNCHANGED_WRITE_RAISES_NOTHING)
  })
})

describe(`premise -- a document just opened holds nothing unsaved`, () => {
  it('FR-100 / FR-095 -- the new-document entry asks nothing', async () => {
    const stage = stageOf()
    expect(stage.loop.hasUnsavedEdits()).toBe(false)
    expect(await newDocumentAsks(stage)).toBeNull()
  })
})

describe(`(a) a screen write that changes nothing -- ${CLAUSE_UNCHANGED_WRITE_RAISES_NOTHING}`, () => {
  it('a task group panel divider held and let go where it was: no unsaved edits, QN-5 not raised', async () => {
    const stage = stageOf()
    const at = dividerOf(stage)
    await stage.dragDivider(TASK_GROUP_TITLE_DIVIDER, at.x, at.x, at.y)
    expect(stage.loop.hasUnsavedEdits()).toBe(false)
    expect(await newDocumentAsks(stage)).toBeNull()
  })

  it('a highlight box corner held and let go where it was: no unsaved edits, QN-5 not raised', async () => {
    const stage = stageOf()
    const at = highlightCorner(stage)
    stage.pointer('down', at.x, at.y)
    stage.pointer('move', at.x + 1, at.y)
    stage.pointer('move', at.x, at.y)
    stage.pointer('up', at.x, at.y)
    expect(stage.loop.hasUnsavedEdits()).toBe(false)
    expect(await newDocumentAsks(stage)).toBeNull()
  })
})

// Why: the commit is what a person's retyped field hands the shell; the write that follows goes through the shell's own write path.
describe(`(a) a field commit that retypes the held value -- ${CLAUSE_UNCHANGED_WRITE_RAISES_NOTHING}`, () => {
  const longPlanStage = (): ExportStage =>
    exportStage(
      taskGroupDocument(
        [
          { id: 'g1', parentId: null },
          { id: 'g2', parentId: null },
        ],
        {},
        // Why: a beta task names its task group itself (grs.taskGroupId, JDG-3614).
        { tasks: [taskOf(1, { ...LONG_PLAN, grs: { taskGroupId: 'g1' } }), taskOf(2, { ...LONG_PLAN, grs: { taskGroupId: 'g2' } })] },
      ) as unknown as Document,
    )

  async function pickedNameField(stage: ExportStage) {
    const placement = stage.loop.current()?.layout.placements.find((one) => one.taskUid === 1)
    if (placement === undefined) throw new Error('premise: task 1 is laid out')
    await stage.click(placement.x + placement.width / 2, placement.y + placement.height / 2, 2)
    const field = stage.lastView().propertiesPanel?.fields.find((one) => one.controls.some((control) => control.key.column === 'name'))
    const control = field?.controls.find((one) => one.key.column === 'name')
    if (field === undefined || control === undefined) throw new Error('premise: the panel shows the name field of the picked task')
    return { row: field.row, key: control.key }
  }

  async function commitName(stage: ExportStage, text: string): Promise<void> {
    const name = await pickedNameField(stage)
    stage.beginEditing(name.row)
    stage.commitNext({ row: name.row, key: name.key, text } as unknown as FieldCommit)
    await stage.pointAt(1, 1)
  }

  it('the name field of a picked task retyped as the name it holds: no unsaved edits, QN-5 not raised', async () => {
    const stage = longPlanStage()
    await commitName(stage, taskNameOf(stage, 1))
    expect(taskNameOf(stage, 1), 'premise: the name is as it was').toBe('Task1')
    expect(stage.loop.hasUnsavedEdits()).toBe(false)
    expect(await newDocumentAsks(stage)).toBeNull()
  })

  it('control: the name field retyped as another name: unsaved edits, QN-5 raised', async () => {
    const stage = longPlanStage()
    await commitName(stage, 'Retyped by hand')
    expect(taskNameOf(stage, 1), 'premise: the commit reached the document').toBe('Retyped by hand')
    expect(stage.loop.hasUnsavedEdits()).toBe(true)
    expect(await newDocumentAsks(stage)).toBe('QN-5')
  })

  it('the settings face switch K-146 committed at the value it holds: no unsaved edits, QN-5 not raised', async () => {
    const stage = stageOf()
    await stage.take(SETTINGS_ENTRY)
    const held = (stage.loop.document().documentSettings as unknown as Record<string, unknown>)[SHOWS_TIME_OF_DAY_COLUMN]
    stage.commitNext({ row: SHOWS_TIME_OF_DAY_ROW, key: { holder: 'documentSettings', column: SHOWS_TIME_OF_DAY_COLUMN }, text: String(held) } as unknown as FieldCommit)
    await stage.pointAt(1, 1)
    expect(stage.loop.hasUnsavedEdits()).toBe(false)
    expect(await newDocumentAsks(stage)).toBeNull()
  })
})

describe('(b) control -- a screen write that changes a value raises unsaved edits', () => {
  it('a task group panel divider let go at another width: unsaved edits, QN-5 raised', async () => {
    const stage = stageOf()
    const at = dividerOf(stage)
    await stage.dragDivider(TASK_GROUP_TITLE_DIVIDER, at.x, at.x - 40, at.y)
    expect(stage.loop.hasUnsavedEdits()).toBe(true)
    expect(await newDocumentAsks(stage)).toBe('QN-5')
  })

  it('a highlight box corner pulled one day outward: unsaved edits, QN-5 raised', async () => {
    const stage = stageOf()
    const at = highlightCorner(stage)
    // Why: at this zoom one day is a few pixels, so the pull is four days to clear the drag threshold.
    const day = pxPerDay(stage) * 4
    stage.pointer('down', at.x, at.y)
    stage.pointer('move', at.x + day / 2, at.y)
    stage.pointer('move', at.x + day, at.y)
    stage.pointer('up', at.x + day, at.y)
    expect(stage.loop.hasUnsavedEdits()).toBe(true)
    expect(await newDocumentAsks(stage)).toBe('QN-5')
  })
})

describe(`(c) the Agent API write path -- ${CLAUSE_UNCHANGED_WRITE_RAISES_NOTHING}`, () => {
  it('applyCommands setting a task name to the name it holds: accepted, no unsaved edits, QN-5 not raised', async () => {
    const stage = stageOf()
    const api = apiOf(stage)
    const outcome = write(api, [{ type: 'editTask', taskUid: 1, set: { name: taskNameOf(stage, 1) } }])
    expect(outcome.isAccepted, 'premise: the write is accepted').toBe(true)
    expect(stage.loop.hasUnsavedEdits()).toBe(false)
    expect(await newDocumentAsks(stage)).toBeNull()
  })

  it('applyCommands of a bundle whose every command sets the held value: no unsaved edits', () => {
    const stage = stageOf()
    const api = apiOf(stage)
    const outcome = write(api, [
      { type: 'editTask', taskUid: 1, set: { name: taskNameOf(stage, 1) } },
      { type: 'editTask', taskUid: 2, set: { name: taskNameOf(stage, 2) } },
    ])
    expect(outcome.isAccepted, 'premise: the write is accepted').toBe(true)
    expect(stage.loop.hasUnsavedEdits()).toBe(false)
  })

  // Spec: IMPS-978
  it('control: applyCommands setting a task name to a new name: unsaved edits, QN-5 raised', async () => {
    const stage = stageOf()
    const api = apiOf(stage)
    const outcome = write(api, [{ type: 'editTask', taskUid: 1, set: { name: 'Renamed by the agent' } }])
    expect(outcome.isAccepted, 'premise: the write is accepted').toBe(true)
    expect(taskNameOf(stage, 1)).toBe('Renamed by the agent')
    expect(stage.loop.hasUnsavedEdits()).toBe(true)
    expect(await newDocumentAsks(stage)).toBe('QN-5')
  })
})

// Spec: SK-6, T-036
const UNDO = { kind: 'key', key: 'Z', modifiers: { ctrl: true, shift: false, alt: false, meta: false } } as never

const highlightFinish = (stage: ExportStage): string =>
  (stage.loop.document().scheduleData.highlightBoxes as unknown as { lastDay: string }[] | undefined)?.[0]?.lastDay ?? ''

async function pullHighlightOutward(stage: ExportStage): Promise<void> {
  const at = highlightCorner(stage)
  const day = pxPerDay(stage) * 4
  stage.pointer('down', at.x, at.y)
  stage.pointer('move', at.x + day / 2, at.y)
  stage.pointer('move', at.x + day, at.y)
  stage.pointer('up', at.x + day, at.y)
}

describe('(d) undo after a write that changed nothing -- no undo step was added (FR-100)', () => {
  it('Ctrl+Z after an unchanged write has nothing to undo and leaves nothing unsaved', async () => {
    const stage = stageOf()
    const before = JSON.stringify(stage.loop.document().scheduleData)
    const at = dividerOf(stage)
    await stage.dragDivider(TASK_GROUP_TITLE_DIVIDER, at.x, at.x, at.y)
    await stage.press(UNDO)
    expect(JSON.stringify(stage.loop.document().scheduleData)).toBe(before)
    expect(stage.loop.hasUnsavedEdits()).toBe(false)
  })

  it('control: one Ctrl+Z after a real highlight box write undoes it', async () => {
    const stage = stageOf()
    const original = highlightFinish(stage)
    await pullHighlightOutward(stage)
    expect(highlightFinish(stage), 'premise: the pull moved the finish').not.toBe(original)
    await stage.press(UNDO)
    expect(highlightFinish(stage)).toBe(original)
    expect(stage.loop.hasUnsavedEdits()).toBe(false)
  })

  it('one Ctrl+Z after a real write and then an unchanged write undoes the real write', async () => {
    const stage = stageOf()
    const original = highlightFinish(stage)
    await pullHighlightOutward(stage)
    expect(highlightFinish(stage), 'premise: the pull moved the finish').not.toBe(original)
    const at = dividerOf(stage)
    await stage.dragDivider(TASK_GROUP_TITLE_DIVIDER, at.x, at.x, at.y)
    await stage.press(UNDO)
    expect(highlightFinish(stage), 'the unchanged write stacked an undo step of its own').toBe(original)
    expect(stage.loop.hasUnsavedEdits()).toBe(false)
  })
})
