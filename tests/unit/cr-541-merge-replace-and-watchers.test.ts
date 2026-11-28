// CR-541: merge and MSPDI replace, and a second subscription.

import { afterEach, describe, expect, it } from 'vitest'

import { documentFromMspdi, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { importDocument, type ImportRequest } from '../../src/use-case/import-document/import-document'
import {
  emptyChangeWatchers,
  notifyChangeWatchers,
  unwatchChanges,
  watchChanges,
  type ChangeNotice,
} from '../../src/use-case/notify-change-watchers/notify-change-watchers'
import { SETTINGS_DEFAULTS } from '../../src/entity/document-model/document-settings/document-settings'
import { REQUIREMENTS, taskGroupDocument } from './cr-541-stage'

// Spec: S-75
// Why: zoomX 1 was the S-1 x S-236 day (3.75 px); dayWidthPx holds 3.75 x zoomX (JDG-3292).
const DAY_WIDTH_AT_ZOOM_ONE = SETTINGS_DEFAULTS['dayWidthPx'] as number

const LAST_SAVED_AT = '2026-10-03T09:00:00'

const Q29 = '⭐ 同じ id のタスクグループ（`TaskGroup`）または注記が両側にあり、中身が違うときは、現在の文書の中身を保ち、取り込み元の違いを捨てること（MUST）'
const Q30 = '⭐ 置き換えを選んで MSPDI を読んだときは、`documentSettings` のすべての項目を既定値とすること（MUST）'
const Q31 = '⭐ 同じ名前（表 T-229 の `ED-2`）で 2 度購読したときは、新しい購読が古い購読を置き換えること（MUST）'
const Q32 = '置き換えたことを、新しい購読の戻り値で答えること（MUST）'

describe('CR-541 -- the clauses still stand in the manuscript', () => {
  it.each([Q29, Q30, Q31, Q32])('%s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

const DEFAULTS: Record<string, unknown> = (() => {
  const out: Record<string, any> = {}
  for (const [key, value] of Object.entries(SETTINGS_DEFAULTS)) {
    const parts = key.split('.')
    let at = out
    for (const part of parts.slice(0, -1)) at = at[part] ??= {}
    at[parts[parts.length - 1]!] = structuredClone(value)
  }
  return out
})()

const documentWith = (label: string, note: string, settings: Record<string, unknown> = {}): Document =>
  taskGroupDocument([{ id: 'shared-task-group', parentId: null }], { ...settings }, {
    taskGroups: [
      {
        id: 'shared-task-group',
        name: label,
        siblingIndex: 0,
        style: { color: { type: 'theme' } },
      },
    ],
    commentBoxes: [
      {
        id: 'shared-note',
        text: note,
        style: {
          fill: { color: { type: 'theme' }, opacityPercent: 100 },
          stroke: { color: { type: 'theme' }, opacityPercent: 100, widthPx: 1 },
          font: { color: { type: 'theme' }, sizePx: 10 },
        },
        leaderTarget: {
          type: 'freePoint',
          dateTime: '2026-04-08T00:00:00',
          taskGroupId: 'shared-task-group',
          taskGroupTopOffsetPercent: 50,
        },
        bodyOffsetPx: { dx: 0, dy: 0 },
      },
    ],
  }) as unknown as Document

const requestOf = (part: Partial<ImportRequest>): ImportRequest => ({
  current: documentWith('current label', 'current note'),
  incoming: documentWith('incoming label', 'incoming note'),
  format: 'grsJson',
  choice: 'merge',
  validationPassed: true,
  anotherOpenInProgress: false,
  unsavedEditsDiscardConfirmed: true,
  merge: { mapping: { kind: 'allSame' }, profileConflict: 'keepExisting', settingsConflict: 'keepExisting' },
  defaultSettings: structuredClone(DEFAULTS) as never,
  importSessionId: 'cr-541-session',
  ...part,
})

describe('MG-12 -- a merge keeps the current content of a shared id', () => {
  it(Q29, () => {
    const outcome = importDocument(requestOf({}))
    if (!outcome.ok) throw new Error(`premise: the merge is accepted, was ${JSON.stringify(outcome.refusal)}`)
    const taskGroups = (outcome.document.scheduleData.taskGroups ?? []).filter((one) => one.id === 'shared-task-group')
    expect(taskGroups.map((one) => one.name), 'the task group of the shared id keeps the current label').toEqual(['current label'])
    const notes = (outcome.document.scheduleData.commentBoxes ?? []).filter((one) => one.id === 'shared-note')
    expect(notes.map((one) => one.text), 'the note of the shared id keeps the current text').toEqual(['current note'])
  })
})

describe('OP-6 -- an MSPDI read by replace puts every setting to its default', () => {
  it(Q30, () => {
    // Why: every item away from its default; the alpha zoomY 0.5 (a group level of detail) is a chosen shown depth now (JDG-3293).
    const moved = {
      dayWidthPx: 7 * DAY_WIDTH_AT_ZOOM_ONE,
      verticalZoom: { ratio: 1, automaticallyShownDepth: 1 },
      scrollPosition: {
        type: 'fixed',
        leftEdgeDay: '2026-06-01',
        leftEdgeDayOffsetPercent: 0,
        topEdgeTaskGroupId: 'shared-task-group',
        topEdgeTaskGroupOffsetPercent: 0,
      },
      displayScaleRatio: 1.25,
      scheduleCanvasElements: { isDependencyLineVisible: false },
    }
    const current = documentWith('current label', 'current note', moved)
    const decoded = documentFromMspdi(mspdiFromDocument(current, LAST_SAVED_AT).text, current)
    if (!decoded.ok) throw new Error(`premise: the MSPDI text decodes, was ${JSON.stringify(decoded).slice(0, 300)}`)
    const outcome = importDocument(
      requestOf({ current, incoming: decoded.document, format: 'mspdi', choice: 'replace', merge: null }),
    )
    if (!outcome.ok) throw new Error(`premise: the replace is accepted, was ${JSON.stringify(outcome.refusal)}`)
    const settings = outcome.document.documentSettings as unknown as Record<string, unknown>
    const differing = Object.keys(DEFAULTS).filter(
      (key) => JSON.stringify(settings[key]) !== JSON.stringify((DEFAULTS as Record<string, unknown>)[key]),
    )
    expect(differing, 'every documentSettings item is its default').toEqual([])
  })
})

const WATCHER = 'cr-541 watcher'
const WATCHERS = emptyChangeWatchers()
afterEach(() => {
  unwatchChanges(WATCHERS, WATCHER)
})

describe('AG-6 -- the same name subscribed twice', () => {
  it(`${Q31} / ${Q32}`, () => {
    const document = taskGroupDocument([{ id: 'task-group-1', parentId: null }]) as unknown as Document
    const since = { seenScheduleDataUpdatedAt: '2000-01-01T00:00:00Z' }
    const first: ChangeNotice[] = []
    const second: ChangeNotice[] = []
    const firstAnswer = watchChanges(WATCHERS, { watcher: WATCHER, since, deliver: (notice) => first.push(notice) })
    const secondAnswer = watchChanges(WATCHERS, { watcher: WATCHER, since, deliver: (notice) => second.push(notice) })
    expect(firstAnswer, 'nothing was replaced by the first subscription').toBe(false)
    expect(secondAnswer, 'the second subscription answers that it replaced one').toBe(true)
    const changed = {
      ...document,
      documentStamp: {
        ...document.documentStamp,
        scheduleDataUpdatedAt: '2026-09-22T00:00:00Z',
        lastEditedBy: { type: 'agent', name: 'someone else' },
      },
    } as Document
    notifyChangeWatchers(WATCHERS, { document: changed, hasUpdatedSchedule: true })
    expect(first, 'the replaced subscription is no longer told').toHaveLength(0)
    expect(second, 'the new subscription is told').toHaveLength(1)
  })
})
