// File: ScreenRenderer: Builds the Command Palette description for one frame.
// @unit      UF-65   (docs/spec/05-07-design.md, table T-075)
// @component ScreenRenderer, layer Adapter (table T-062)
// @purity    pure
// Generated region at the end: docs/spec/_source/settings.json and docs/spec/_assets/tbl-glossary.md
// (table T-109). Do not edit by hand; npm run gen.

import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import type { ScheduleData } from '../../entity/document-model/schedule/schedule'
import type { Selection } from '../../entity/document-model/selection/selection'
import {
  armedOf,
  type ScreenSession,
  type ScreenValues,
} from '../../use-case/advance-screen-session/advance-screen-session'
import type {
  CommandItem,
  CommandPalette,
  DisplayLanguage,
  IconId,
  PaletteGroup,
  ScreenViewReadings,
} from './screen-renderer'
import { displayLanguageOf, isCanvasElementShown, type CanvasElementKey } from './screen-renderer'
import { isScheduleFilterAppliedIn } from './table-window'
import iconRoster from './icon-roster.json'
import { iconLabel } from './tooltips'
import displayWords from './display-words.json'

type IconRosterRow = (typeof iconRoster.icons)[number]

const COMMAND_PALETTE = iconRoster.uiPartNames['U-26']

const ALIGN_REQUIREMENT = 'FR-034'

const NOT_BUTTON_ROWS: readonly string[] = ['IC-53', 'IC-54']

const MINIMIZE_ROW: IconId = 'IC-75'

const INTERACTION_RECORD_ROW: IconId = 'IC-76'

const MILESTONE_GLYPH_REQUIREMENT = 'FR-078'

const MILESTONE_LIST_CONTROL_TASK_GROUPS: readonly string[] = ['IC-50']

const NO_WORDS = ''

const GROUP_NAMES_BY_FIRST_ROW = new Map(
  displayWords.paletteGroups.map((entry) => [entry.firstRow, entry]),
)

const ARM_WORDS_BY_ROW = new Map(displayWords.arms.map((entry) => [entry.specTableRowId, entry]))

/** @purity pure */
function groupName(groupCell: string, firstRow: string, language: DisplayLanguage): string {
  const word = GROUP_NAMES_BY_FIRST_ROW.get(firstRow)?.name[language]
  if (word === undefined) return groupCell
  return word === '' ? groupCell : word
}

// Spec: IMPS-1108, IMPS-1109
/** @purity pure */
function isEntryUsable(
  row: IconRosterRow,
  selection: Selection,
  onScreenTasks: ReadonlySet<number> | null,
): boolean {
  if (!row.authority.includes(ALIGN_REQUIREMENT)) return true
  return (
    selection.isOrdered &&
    // Trap: count only drawn Tasks; Selection is not pruned when a fold or hiding takes one out.
    selection.items.filter(
      (item) => item.kind === 'task' && (onScreenTasks === null || onScreenTasks.has(item.uid)),
    ).length >= 2
  )
}

/** @purity pure */
function onScreenTaskUids(
  schedule: ScheduleData | undefined,
  readings: ScreenViewReadings,
): ReadonlySet<number> | null {
  if (schedule === undefined) return null
  const onScreenTaskGroupIds = new Set(readings.taskGroupBoxes.map((placed) => placed.taskGroupId))
  const uids = new Set<number>()
  for (const task of schedule.tasks ?? []) {
    if (onScreenTaskGroupIds.has(task.grs.taskGroupId)) uids.add(task.uid)
  }
  return uids
}

// Spec: IMPS-865
/** @purity pure */
function isSettingsToggleOn(row: IconRosterRow, settings: DocumentSettings): boolean {
  if (!Object.prototype.hasOwnProperty.call(VISIBLE_ELEMENT_BY_ENTRY, row.specTableRowId)) return false
  const key: CanvasElementKey | undefined = VISIBLE_ELEMENT_BY_ENTRY[row.specTableRowId]
  return key !== undefined && isCanvasElementShown(settings, key)
}

const DUAL_CURSOR_ROW: IconId = 'IC-45'

const STATUS_DATE_ROW: IconId = 'IC-44'

const PARENT_TASK_LINKS_TASK_GROUP: IconId = 'IC-141'

const WATERMARK_ROW: IconId = 'IC-41'

const RESOURCE_LIST_ROW: IconId = 'IC-62'

const FLOW_SURFACES_AWAITING_ANSWER: ReadonlySet<string> = new Set(['U-56', 'U-61', 'U-72', 'U-73'])

interface EntranceFacts {
  readonly settings: DocumentSettings
  readonly guideCursorMode: ScreenValues['guideCursorMode']
  readonly isDualCursorOn: boolean
  readonly isStatusDateDrawn: boolean
  readonly isParentTaskLinksShown: boolean
  readonly isWatermarkShown: boolean
  readonly isFlowAwaitingAnswer: boolean
  readonly isResourceListFiltered: boolean
}

// Spec: FR-048, T-237, DC-9
/** @purity pure */
function isExclusiveChoiceChosen(row: IconRosterRow, facts: EntranceFacts): boolean {
  if (row.specTableRowId === DUAL_CURSOR_ROW) return facts.isDualCursorOn
  if (!Object.prototype.hasOwnProperty.call(GUIDE_CURSOR_MODE_BY_ENTRY, row.specTableRowId)) return false
  const mode: ScreenValues['guideCursorMode'] | undefined = GUIDE_CURSOR_MODE_BY_ENTRY[row.specTableRowId]
  return mode !== undefined && facts.guideCursorMode === mode
}

// Spec: IMPS-539, EN-2, EN-5, EN-7
// Why: EN-7, EN-5 and EN-2 paint alike (S-183), so the drawn line and the shown watermark ride on isPressed.
/** @purity pure */
function isEntryOn(row: IconRosterRow, facts: EntranceFacts): boolean {
  if (row.specTableRowId === STATUS_DATE_ROW) return facts.isStatusDateDrawn
  if (row.specTableRowId === PARENT_TASK_LINKS_TASK_GROUP) return facts.isParentTaskLinksShown
  if (row.specTableRowId === WATERMARK_ROW) return facts.isWatermarkShown
  return isSettingsToggleOn(row, facts.settings)
}

/** @purity pure */
function entranceFactsOf(
  settings: DocumentSettings,
  session: ScreenSession,
  schedule: ScheduleData | undefined,
  readings: ScreenViewReadings,
): EntranceFacts {
  return {
    settings,
    guideCursorMode: session.screen.guideCursorMode,
    isDualCursorOn: session.screen.currentDualCursorModeState.kind !== 'off',
    isStatusDateDrawn: schedule?.project?.statusDate !== undefined,
    isParentTaskLinksShown: readings.isParentTaskLinksShown === true,
    isWatermarkShown: session.screen.currentWatermarkDisplayState.kind === 'shown',
    isFlowAwaitingAnswer: isFlowSurfaceOpen(session.screen.currentDialogDisplayState),
    isResourceListFiltered: isScheduleFilterAppliedIn(settings, 'resourceListWindow'),
  }
}

/** @purity pure */
function isFlowSurfaceOpen(open: ScreenValues['currentDialogDisplayState']): boolean {
  return open.kind === 'open' && FLOW_SURFACES_AWAITING_ANSWER.has(open.surfaceName)
}

// Spec: IMPS-1108
// Why: T-280 refuses a surface entry over U-56, U-61, U-72 or U-73 with RS-27; IC-41 opens one only while shown.
/** @purity pure */
function isSurfaceEntryRefused(row: IconRosterRow, facts: EntranceFacts): boolean {
  if (!facts.isFlowAwaitingAnswer) return false
  return row.specTableRowId === WATERMARK_ROW && facts.isWatermarkShown
}

// Spec: TV-12, EN-8, IC-62
/** @purity pure */
function scheduleFilterMarkOf(row: IconRosterRow, facts: EntranceFacts): Pick<CommandItem, 'isScheduleFilterApplied'> {
  return row.specTableRowId === RESOURCE_LIST_ROW && facts.isResourceListFiltered ? { isScheduleFilterApplied: true } : {}
}

// Spec: IMPS-1805, IMPS-820
/** @purity pure */
function commandItemFor(
  row: IconRosterRow,
  selection: Selection,
  onScreenTasks: ReadonlySet<number> | null,
  language: DisplayLanguage,
  armed: ArmedEntry,
  isRecording: boolean,
  facts: EntranceFacts,
): CommandItem {
  return {
    icon: row.specTableRowId,
    isEnabled: isEntryUsable(row, selection, onScreenTasks) && !isSurfaceEntryRefused(row, facts),
    isPressed: (row.specTableRowId === INTERACTION_RECORD_ROW && isRecording) || isEntryOn(row, facts),
    isArmed: row.arms === armed.row && row.armsShape === armed.shape,
    isChosen: isExclusiveChoiceChosen(row, facts),
    label: iconLabel(row.specTableRowId, language),
    ...scheduleFilterMarkOf(row, facts),
  }
}

/** @purity pure */
function isMilestoneGlyphEntry(row: IconRosterRow): boolean {
  if (!row.authority.includes(MILESTONE_GLYPH_REQUIREMENT)) return false
  return !MILESTONE_LIST_CONTROL_TASK_GROUPS.includes(row.specTableRowId)
}

// Spec: IMPS-1829
/** @purity pure */
function isFoldedMilestoneGlyph(met: number): boolean {
  return met > NOT_STORED_COMMAND_PALETTE_SIZES['S-216']
}

// Spec: IMPS-1829, IMPS-1830, IMPS-268, IMPS-1213
/** @purity pure */
function paletteGroups(
  selection: Selection,
  onScreenTasks: ReadonlySet<number> | null,
  language: DisplayLanguage,
  isMilestoneListOpen: boolean,
  armed: ArmedEntry,
  isRecording: boolean,
  facts: EntranceFacts,
): readonly PaletteGroup[] {
  const groups: {
    readonly cell: string
    readonly firstRow: IconId
    readonly commands: CommandItem[]
  }[] = []

  let milestoneGlyphsMet = 0

  for (const row of iconRoster.icons) {
    if (!row.surfaces.includes(COMMAND_PALETTE)) continue
    if (NOT_BUTTON_ROWS.includes(row.specTableRowId)) continue

    const cell = row.group
    if (cell === null) continue

    // Trap: a folded row must still open its group; the group's word is keyed by its first row.
    const opened = groups.find((group) => group.cell === cell)
    const group = opened ?? { cell, firstRow: row.specTableRowId, commands: [] }
    if (opened === undefined) groups.push(group)

    // Trap: count every glyph row, folded or not, or an entry folds after the list opens and closes.
    if (isMilestoneGlyphEntry(row)) {
      milestoneGlyphsMet += 1
      if (isFoldedMilestoneGlyph(milestoneGlyphsMet) && !isMilestoneListOpen) continue
    }
    group.commands.push(
      commandItemFor(row, selection, onScreenTasks, language, armed, isRecording, facts),
    )
  }

  return groups
    .filter((group) => group.commands.length > 0)
    .map((group) => ({
      name: groupName(group.cell, group.firstRow, language),
      commands: group.commands,
    }))
}

interface ArmedEntry {
  readonly row: string
  readonly shape: string | null
}

/** @purity pure */
function armedEntry(armMode: ScreenSession['screen']['currentArmModeState']): ArmedEntry {
  const armed = armedOf(armMode)
  if (armed === null) return { row: 'AR-1', shape: null }
  switch (armed.kind) {
    case 'taskShapeArmed':
      return { row: 'AR-2', shape: armed.shapeKind }
    case 'milestoneShapeArmed':
      return { row: 'AR-3', shape: armed.glyph }
    case 'dependencyArmed':
      return { row: 'AR-4', shape: null }
    case 'commentBoxArmed':
      return { row: 'AR-5', shape: null }
    case 'highlightBoxArmed':
      return { row: 'AR-6', shape: null }
    case 'parentTaskArmed':
      return { row: 'AR-7', shape: null }
  }
}

// Spec: IMPS-1495, IMPS-1496, IMPS-1808
// Provisional: OPQ-4
/** @purity pure */
function armedWord(
  armed: ScreenSession['screen']['currentArmModeState'],
  language: DisplayLanguage,
): string {
  const word = ARM_WORDS_BY_ROW.get(armedEntry(armed).row)?.text[language]
  if (word === undefined) return NO_WORDS
  return word === '' ? NO_WORDS : word
}

/** @purity pure */
function bandTaskGroupOf(specTableRowId: IconId): IconRosterRow {
  const row = iconRoster.icons.find((one) => one.specTableRowId === specTableRowId)
  if (row === undefined) {
    throw new Error(`table T-109 no longer holds ${specTableRowId}, which FR-053 requires`)
  }
  return row
}

/** @purity pure */
function isRecordingInteractions(readings: ScreenViewReadings): boolean {
  return readings.isRecordingInteractions === true
}

// Spec: FR-053, S-99e, IMPS-1808, IMPS-1823, IMPS-1838, IMPS-1841
/** @purity pure */
export function commandPaletteFromSession(
  session: ScreenSession,
  settings: DocumentSettings,
  selection: Selection,
  readings: ScreenViewReadings,
  schedule?: ScheduleData,
): CommandPalette | null {
  const palette = session.screen.currentPaletteDisplayState
  if (palette.kind === 'hidden') return null

  const onScreenTasks = onScreenTaskUids(schedule, readings)
  const language = displayLanguageOf(session)
  const armed = session.screen.currentArmModeState
  const isMinimized = palette.child.kind === 'minimized'
  const facts = entranceFactsOf(settings, session, schedule, readings)
  const isRecording = isRecordingInteractions(readings)
  const bandItem = (specTableRowId: IconId): CommandItem =>
    commandItemFor(bandTaskGroupOf(specTableRowId), selection, onScreenTasks, language, armedEntry(armed), isRecording, facts)

  return {
    at: readings.commandPaletteAt,
    grabBandHeight: NOT_STORED_COMMAND_PALETTE_SIZES['S-135a'],
    minimize: bandItem(MINIMIZE_ROW),
    bandRecord: isMinimized && isRecording ? bandItem(INTERACTION_RECORD_ROW) : null,
    isMinimized,
    groups: isMinimized
      ? []
      : paletteGroups(
          selection,
          onScreenTasks,
          language,
          session.screen.currentMilestoneListDisplayState.kind === 'open',
          armedEntry(armed),
          isRecording,
          facts,
        ),
    armedText: isMinimized ? null : armedWord(armed, language),
  }
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
//   docs/spec/_assets/tbl-glossary.md (table T-109)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_COMMAND_PALETTE_SIZES: {
  readonly 'S-135a': number
  readonly 'S-216': number
} = {
  'S-135a': 24,
  'S-216': 3,
}

// Spec: T-109, FR-049
const VISIBLE_ELEMENT_BY_ENTRY: Readonly<Record<string, 'scheduleCanvasElements.isBaselineOutlineVisible' | 'scheduleCanvasElements.isPlanBarVisible' | 'scheduleCanvasElements.isActualBarVisible' | 'scheduleCanvasElements.isProgressLineVisible' | 'scheduleCanvasElements.isProgressStatusMarkVisible' | 'scheduleCanvasElements.isDateGridLinesVisible' | 'scheduleCanvasElements.isTaskGroupGridLinesVisible' | 'scheduleCanvasElements.isAssigneeLabelVisible' | 'scheduleCanvasElements.isActualToPlannedDurationLabelVisible' | 'scheduleCanvasElements.isDependencyLineVisible' | 'scheduleCanvasElements.isPlanDatesVisible'>> = {
  'IC-4': 'scheduleCanvasElements.isBaselineOutlineVisible',
  'IC-8': 'scheduleCanvasElements.isPlanBarVisible',
  'IC-9': 'scheduleCanvasElements.isActualBarVisible',
  'IC-39': 'scheduleCanvasElements.isProgressLineVisible',
  'IC-40': 'scheduleCanvasElements.isProgressStatusMarkVisible',
  'IC-42': 'scheduleCanvasElements.isDateGridLinesVisible',
  'IC-43': 'scheduleCanvasElements.isTaskGroupGridLinesVisible',
  'IC-79': 'scheduleCanvasElements.isAssigneeLabelVisible',
  'IC-80': 'scheduleCanvasElements.isActualToPlannedDurationLabelVisible',
  'IC-81': 'scheduleCanvasElements.isDependencyLineVisible',
  'IC-103': 'scheduleCanvasElements.isPlanDatesVisible',
}

// Spec: T-109, FR-048
const GUIDE_CURSOR_MODE_BY_ENTRY: Readonly<Record<string, 'crosshair' | 'single-vertical'>> = {
  'IC-47': 'crosshair',
  'IC-48': 'single-vertical',
}
// </generated>
