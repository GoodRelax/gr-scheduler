// File: cr-572-an-old-file-opens-and-the-constants-win.test: CR-572 / DFC-995: a file that still carries constants and screen values opens, drops them, and the constants win.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  documentFromJson,
  jsonFromDocument,
} from '../../src/adapter/document-codec/document-codec'
import type {
  CommandItem,
  IconId,
  ScreenView,
  ScreenViewReadings,
} from '../../src/adapter/screen-renderer/screen-renderer'
import { tooltipsFromScreenView } from '../../src/adapter/screen-renderer/tooltips'
import type { Document } from '../../src/entity/document-model/document/document'
import type { DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import { drawnSettingsOf } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import startupTemplate from '../../src/framework/single-html-shell/startup-template.json'
import {
  emptyScreenSession,
  type ScreenSession,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import { bare, specTable, unbroken } from '../contract/spec-table'

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

// Spec: OP-6
const OP_6_READS_WHAT_IT_KNOWS =
  '`GRS` は、`documentSettings` で現行のスキーマが定めるキーだけを読むこと。'
const OP_6_DROPS_THE_UNKNOWN = '`GRS` は、不明なキーと退役したキーを入れ子の中でも捨てること。'
const OP_6_NEVER_WRITES_BACK = '`GRS` は、捨てたキーを出力から省くこと（`FR-024`）。'
const OP_6_TELLS_NOTHING_WHEN_KNOWN =
  '文書の形式の版が `GRS` の知る最大の版以下のとき、`GRS` は、キーの破棄と既定値への変更の通知を省くこと。'
const EZ_2_WAIT = 'ポインターがアイコンに入ってから `_assets/tbl-settings.md` の `S-124` が経ったとき、`GRS` は、そのアイコンの説明を出すこと。'

const BUILT_VERSION: string = (startupTemplate as { grsJsonVersion: string }).grsJsonVersion

/** @purity pure */
function msOfRow(table: string, id: string): number {
  const row = specTable(table).rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table ${table} has no row ${id}`)
  const found = /(\d+(?:\.\d+)?)/.exec(bare(row.by['値'] ?? ''))
  if (found === null) throw new Error(`table ${table} row ${id} states no number`)
  return Number(found[1])
}

const S_124_MS = msOfRow('T-212', 'S-124')
const STALE_DELAY_MS = 1000

const CARRIED_OVER: Readonly<Record<string, unknown>> = {
  iconHintDelayMs: STALE_DELAY_MS,
  basePlanHeightPx: 40,
  themePreference: 'dark',
  guideCursorMode: 'crosshair',
  dualCursor: { cursorADate: '2026-01-05', cursorBDate: '2026-01-09' },
  propertiesPanelWidthPx: 500,
}

/** @purity pure */
function oldFileText(): string {
  const root = JSON.parse(JSON.stringify(startupTemplate)) as Record<string, Record<string, unknown>>
  root['documentSettings'] = { ...root['documentSettings'], ...CARRIED_OVER }
  return JSON.stringify(root)
}

/** @purity pure */
function opened(): { document: Document; isUnreadTold: boolean; formatVersion: string } {
  const read = documentFromJson(oldFileText(), BUILT_VERSION)
  if (!read.ok) throw new Error(`OP-6 (MUST NOT refuse): refused ${JSON.stringify(read.faults)}`)
  // Why: an opened reading carries no unread list since FR-360, so a key told as unread would show as a field.
  return { document: read.document, isUnreadTold: 'unreadColumns' in read, formatVersion: read.formatVersion }
}

const ICON: IconId = 'IC-7'

const COMMAND: CommandItem = {
  icon: ICON,
  isEnabled: true,
  isPressed: false,
  isArmed: false,
  isChosen: false,
  label: 'IC-7',
}

const VIEW: Omit<ScreenView, 'tooltips'> = {
  language: 'ja',
  frame: { isFullScreen: false, taskGroupPanel: { x: 0, y: 0, width: 0, height: 0 }, dividers: [], scrollbars: [] },
  appHeaderItems: {
    documentTitle: null,
    openedFileName: null,
    fileSavedAt: null,
    fileSavedByteLength: null,
    fileNeverSavedText: '',
    commands: [COMMAND],
    language: 'ja',
  },
  taskGroupPanel: { pinnedTitles: [], titles: [] },
  propertiesPanel: null,
  commandPalette: null,
  openModal: null,
  notifications: [],
  confirmation: null,
}

const SESSION: ScreenSession = {
  ...emptyScreenSession,
  screen: { ...emptyScreenSession.screen, screenLanguage: 'ja', helpLanguage: 'ja' },
}

/** @purity pure */
function restingOnTheIcon(restedMs: number): ScreenViewReadings {
  return {
    openedFileName: null,
    fileSavedAt: null,
    fileSavedByteLength: null,
    isAgentApiEnabled: false,
    pointer: { x: 5, y: 5 },
    pointerRestedMs: restedMs,
    // Spec: EZ-2
    hintTargetDwellMs: restedMs,
    commandPaletteAt: { x: 0, y: 0 },
    isCommandPaletteAtDefaultCorner: true,
    iconUnderPointer: ICON,
    themePreference: 'light',
    themeHue: 214,
    selectedTaskGroupIds: [],
    selectedResourceUids: [],
    notifications: [],
    confirmation: null,
    taskGroupBoxes: [],
    scrollExtent: { contentWidth: 0, contentHeight: 0, visibleHeight: 0 },
  }
}

describe('CR-572 item 3 -- the manuscript these cases are driven by', () => {
  it('OP-6 of table T-024a and EZ-2 of table T-040 still say it word for word', () => {
    expect(REQUIREMENTS).toContain(OP_6_READS_WHAT_IT_KNOWS)
    expect(REQUIREMENTS).toContain(OP_6_DROPS_THE_UNKNOWN)
    expect(REQUIREMENTS).toContain(OP_6_NEVER_WRITES_BACK)
    expect(REQUIREMENTS).toContain(OP_6_TELLS_NOTHING_WHEN_KNOWN)
    expect(REQUIREMENTS).toContain(EZ_2_WAIT)
  })

  it('the stale delay differs from S-124, so a case below can tell which one is in effect', () => {
    expect(S_124_MS).toBeGreaterThan(0)
    expect(S_124_MS + 1).toBeLessThan(STALE_DELAY_MS)
  })
})

describe('CR-572 item 3 -- an old file opens and the carried keys are dropped (OP-6)', () => {
  it(`OP-6 「${OP_6_READS_WHAT_IT_KNOWS}」: it opens, at this build's own version`, () => {
    expect(opened().formatVersion).toBe('known')
  })

  it(`OP-6 「${OP_6_DROPS_THE_UNKNOWN}」: none of the six is in the opened document's settings`, () => {
    const settings = opened().document.documentSettings as unknown as Record<string, unknown>
    expect(Object.keys(CARRIED_OVER).filter((key) => Object.hasOwn(settings, key))).toEqual([])
  })

  it(`OP-6 「${OP_6_TELLS_NOTHING_WHEN_KNOWN}」: no unread column is reported`, () => {
    expect(opened().isUnreadTold).toBe(false)
  })

  it(`OP-6 「${OP_6_NEVER_WRITES_BACK}」: the next save writes none of them`, () => {
    const saved = JSON.parse(jsonFromDocument(opened().document)) as { documentSettings: Record<string, unknown> }
    expect(Object.keys(CARRIED_OVER).filter((key) => Object.hasOwn(saved.documentSettings, key))).toEqual([])
  })
})

describe('CR-572 item 3 -- the delay in effect is S-124, not the 1000 the file carried (DFC-995)', () => {
  it(`EZ-2 「${EZ_2_WAIT}」: resting S-124 + 1 ms on an icon of the opened document shows its explanation`, () => {
    const settings = opened().document.documentSettings ?? {}
    expect(tooltipsFromScreenView(VIEW, settings, SESSION, restingOnTheIcon(S_124_MS + 1), opened().document.scheduleData).length).toBe(1)
  })

  it('EZ-2: a settings object still carrying the stale 1000 does not delay the explanation either', () => {
    const stale = { ...opened().document.documentSettings, ...CARRIED_OVER } as unknown as DocumentSettings
    expect(tooltipsFromScreenView(VIEW, stale, SESSION, restingOnTheIcon(S_124_MS + 1), opened().document.scheduleData).length).toBe(1)
  })

  it('control: resting less than S-124 shows nothing', () => {
    const settings = opened().document.documentSettings ?? {}
    expect(tooltipsFromScreenView(VIEW, settings, SESSION, restingOnTheIcon(S_124_MS - 1), opened().document.scheduleData)).toEqual([])
  })

  it('the drawn view carries S-124 and the constant basePlanHeightPx whatever the stored object carries', () => {
    const clean = opened().document.documentSettings ?? {}
    const stale = { ...clean, ...CARRIED_OVER } as unknown as DocumentSettings
    expect(drawnSettingsOf(stale).iconHintDelayMs).toBe(S_124_MS)
    expect(drawnSettingsOf(clean).iconHintDelayMs).toBe(S_124_MS)
    expect(drawnSettingsOf(stale).basePlanHeightPx).toBe(drawnSettingsOf(clean).basePlanHeightPx)
  })
})
