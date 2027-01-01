// File: DomScreenSurface: the Task Group Title Tree task groups with their controls, grab strips and folded counts.
// @unit      UF-105  (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure

import { isControlOrCommandPressed } from '../../adapter/input-command-translator/input-command-translator'
import type {
  IconId,
  RulerAbbreviation,
  TaskGroupTitle,
  TaskGroupPanel,
} from '../../adapter/screen-renderer/screen-renderer'
import type { ScreenSurfaceWiring } from './dom-screen-surface'
import {
  NOT_STORED_ICON_SIZES,
  NOT_STORED_TASK_GROUP_BAND_SIZES,
  NOT_STORED_TASK_GROUP_CONTROL_EDGE_SIZES,
  NOT_STORED_TASK_GROUP_DROP_RING_SIZES,
  NOT_STORED_TASK_GROUP_GRAB_COPY_SIZES,
  NOT_STORED_TASK_GROUP_GRAB_STRIP_SIZES,
  PAINT,
  ROLE,
  TASK_GROUP_CARRIED_MARK,
  TASK_GROUP_GRAB_STRIP_MARK,
  STYLE,
  anchorKey,
  boxStyle,
  entranceBorderPx,
  entranceGapPx,
  entranceOuterHeightPx,
  entranceOuterWidthPx,
  entranceStateFill,
  entryFaintStyle,
  entryStyle,
  fillEntry,
  made,
  part,
  stateGround,
} from './dom-screen-surface'

const OPEN_EVERY_ROW_ENTRY = 'IC-74'

const COLLAPSE_EVERY_ROW_ENTRY = 'IC-78'

const OPEN_LEVEL_ZERO_ENTRY = 'IC-92'

const COLLAPSE_ALL_ONE_LEVEL_ENTRY = 'IC-173'

const EXPAND_ALL_ONE_LEVEL_ENTRY = 'IC-172'

const ADD_TOP_ROW_ENTRY = 'IC-93'

const DELETE_EVERY_ROW_ENTRY = 'IC-106'

// Why: one line, left to right; each entry's step from the right edge is read from here only.
const HEAD_RUN = [
  COLLAPSE_EVERY_ROW_ENTRY,
  OPEN_LEVEL_ZERO_ENTRY,
  OPEN_EVERY_ROW_ENTRY,
  COLLAPSE_ALL_ONE_LEVEL_ENTRY,
  EXPAND_ALL_ONE_LEVEL_ENTRY,
  ADD_TOP_ROW_ENTRY,
  DELETE_EVERY_ROW_ENTRY,
] as const

type HeadIcon = (typeof HEAD_RUN)[number]

const HEAD_COUNT_FONT_RATIO = 0.75

export const DELETE_ROW_ENTRY = 'IC-82'

export const ADD_CHILD_ROW_ENTRY = 'IC-91'

const OPEN_ONE_LEVEL_ENTRY = 'IC-90'

export const TASK_GROUP_CONTROL_GROUND_MARK = 'data-task-group-control-ground'

const ROW_FOLDING_GRID_MARK = 'data-row-folding-grid'

const TASK_GROUP_CONTROL_PAIR_MARK = 'data-task-group-control-pair'

const GROUP_GRID_LINE_MARK = 'data-group-grid-line'

/** @purity pure */
function taskGroupControlStepPx(): number {
  return taskGroupControlBoxPx()
}

/** @purity pure */
function taskGroupControlRight(stepsFromEdge: number): string {
  return `right:${taskGroupControlRightPx(stepsFromEdge)}px;`
}

// Spec: HF-4, T-206
// Trap: read at the call; dom-screen-surface.ts imports this file, so a module-level read sees nothing.
/** @purity pure */
function taskGroupControlRightPx(stepsFromEdge: number): number {
  return NOT_STORED_TASK_GROUP_CONTROL_EDGE_SIZES['S-313'] + taskGroupControlStepPx() * stepsFromEdge
}

const TASK_GROUP_CONTROL_STEPS = {
  pair: 1,
  pin: 0,
  foldingGrid: 2,
} as const

const ROW_FOLDING_CELLS = {
  close: { column: 1, row: 1 },
  closeBelow: { column: 2, row: 1 },
  openOneLevel: { column: 1, row: 2 },
  open: { column: 2, row: 2 },
} as const

const ROW_CONTROL_PAIR_CELLS = {
  remove: { column: 1, row: 1 },
  addChild: { column: 1, row: 2 },
} as const

const TASK_GROUP_CONTROL_LEFTMOST_STEP = TASK_GROUP_CONTROL_STEPS.foldingGrid + 1

const TASK_GROUP_CONTROL_RANKS = 2

// Spec: HF-1, LF-16
/** @purity pure */
function taskGroupControlLatticePx(): number {
  return entranceOuterHeightPx('S-243') * TASK_GROUP_CONTROL_RANKS
}

// Spec: HF-6, HF-19
// Why: hit, so the gaps between controls count as the group; as tall as the lower of the
// task group's bottom and the lattice's, which may hang over the task groups below.
/** @purity pure */
function taskGroupControlGroundStyle(leftmostStepsFromEdge: number): string {
  const reach = taskGroupControlRightPx(leftmostStepsFromEdge)
  return (
    'position:absolute;top:0;right:0;' +
    `height:max(100%, ${taskGroupControlLatticePx()}px);` +
    `width:${reach + taskGroupControlBoxPx()}px;` +
    `background:${PAINT.panel};pointer-events:auto;`
  )
}

// Spec: IMPS-1103, IMPS-1104
/** @purity pure */
function taskGroupControlBoxPx(): number {
  return entranceOuterWidthPx('S-243')
}

/** @purity pure */
function taskGroupControlWidthCss(): string {
  return `${taskGroupControlBoxPx()}px`
}

// Spec: HF-5, FR-029
/** @purity pure */
function taskGroupControlBoxStyle(): string {
  return (
    'display:inline-flex;box-sizing:border-box;' +
    `min-width:${entranceOuterWidthPx('S-243')}px;` +
    `padding:0 ${entranceGapPx('S-243')}px;`
  )
}

// Spec: IMPS-1103
/** @purity pure */
function taskGroupControlGlyphGapStyle(): string {
  return `margin:${entranceGapPx('S-243')}px 0;`
}

// Spec: HF-1, HF-4, LF-16, HF-19
/** @purity pure */
function rowControlGridStyle(columns: number, stepsFromEdge: number): string {
  const columnTracks = Array.from({ length: columns }, () => taskGroupControlWidthCss()).join(' ')
  const rowTrack = `${entranceOuterHeightPx('S-243')}px`
  const rowTracks = Array.from({ length: TASK_GROUP_CONTROL_RANKS }, () => rowTrack).join(' ')
  return (
    'position:absolute;display:grid;align-items:flex-start;' +
    `grid-template-columns:${columnTracks};` +
    `grid-template-rows:${rowTracks};` +
    `right:${taskGroupControlRightPx(stepsFromEdge)}px;` +
    'pointer-events:none;'
  )
}

/** @purity pure */
function rowControlCellStyle(cell: { readonly column: number; readonly row: number }): string {
  return `position:static;grid-column:${cell.column};grid-row:${cell.row};`
}

const FOLDED_TASK_GROUP_COUNT_MARK = 'data-folded-task-groups'

/** @purity pure */
function taskGroupBandPx(): number {
  return NOT_STORED_TASK_GROUP_BAND_SIZES['S-213']
}

// Spec: HF-15, S-215
/** @purity pure */
function heldTaskGroupGroundStyle(): string {
  return `background:${stateGround(PAINT.heldTaskGroup, 'S-215')};`
}

const PAST_DEPTH_CAP_MARK = 'data-past-depth-cap'

const DROP_RING_MARK = 'data-drop-ring'

const GRAB_STRIP_MARK_TEXT = '⋮⋮'

// Spec: HF-15, S-620, S-213, S-150
// Why: centred on the line's left end, so it stands on the indent of the depth the drop takes.
/** @purity non-pure */
function dropRingElement(host: Document, band: number): HTMLElement {
  const outer = NOT_STORED_TASK_GROUP_DROP_RING_SIZES['S-620']
  const ring = made(
    host,
    'div',
    `position:absolute;box-sizing:border-box;left:${-outer / 2}px;top:${band / 2 - outer / 2}px;` +
      `width:${outer}px;height:${outer}px;border-radius:50%;` +
      `border:${band}px solid ${PAINT.heldTaskGroup};background:${PAINT.panel};`,
  )
  ring.setAttribute(DROP_RING_MARK, 'true')
  ring.setAttribute('aria-hidden', 'true')
  return ring
}

// Spec: HF-15, S-151, S-213
/** @purity non-pure */
function dropLineElement(host: Document, cue: NonNullable<TaskGroupPanel['dropCue']>, panelBox: TaskGroupTitle['box']): HTMLElement {
  const band = taskGroupBandPx()
  const x = panelBox.x + cue.lineIndentPx
  const width = Math.max(0, panelBox.x + panelBox.width - x)
  const isPastDepthCap = cue.isPastDepthCap === true
  // Why: the dashed line keeps the solid line's box, so both stand centred on the gap (HF-15).
  const stroke = isPastDepthCap
    ? `box-sizing:border-box;border-top:${band}px dashed ${PAINT.heldTaskGroup};`
    : `background:${PAINT.heldTaskGroup};`
  const style = boxStyle({ x, y: cue.lineY - band / 2, width, height: band }) + stroke
  const line = part(host, 'div', ROLE.taskGroupDropLine, `${style}pointer-events:none;`)
  line.setAttribute('aria-hidden', 'true')
  if (isPastDepthCap) line.setAttribute(PAST_DEPTH_CAP_MARK, 'true')
  line.append(dropRingElement(host, band))
  return line
}

// Spec: HF-15, S-599
/** @purity non-pure */
function grabCopyElement(host: Document, copy: NonNullable<TaskGroupPanel['grabCopy']>): HTMLElement {
  const offset = NOT_STORED_TASK_GROUP_GRAB_COPY_SIZES['S-599']
  const style =
    `position:absolute;left:${copy.x + offset}px;top:${copy.y + offset}px;pointer-events:none;white-space:nowrap;` +
    `background:${stateGround(PAINT.heldTaskGroup, 'S-215')};color:${PAINT.ink};`
  const shown = part(host, 'div', ROLE.taskGroupGrabCopy, style)
  shown.setAttribute('aria-hidden', 'true')
  shown.textContent = `${GRAB_STRIP_MARK_TEXT} ${copy.name}`
  return shown
}

export interface TaskGroupGrabCues {
  readonly dropCue: TaskGroupPanel['dropCue'] | null
  readonly grabCopy: TaskGroupPanel['grabCopy'] | null
  readonly panelBox: TaskGroupTitle['box'] | null
}

// Spec: HF-15
/** @purity pure */
export function taskGroupGrabCuesOf(panel: TaskGroupPanel): TaskGroupGrabCues {
  return { dropCue: panel.dropCue ?? null, grabCopy: panel.grabCopy ?? null, panelBox: panel.titles[0]?.box ?? null }
}

// Spec: HF-15
// Why: the panel without its grab cues; the task groups are drawn again only when this changes.
/** @purity pure */
export function taskGroupRowsOf(panel: TaskGroupPanel): TaskGroupPanel {
  return { ...panel, dropCue: null, grabCopy: null }
}

// Spec: HF-15
/** @purity non-pure */
function grabCueElements(host: Document, cues: TaskGroupGrabCues): readonly HTMLElement[] {
  const shown: HTMLElement[] = []
  if (cues.dropCue != null && cues.panelBox !== null) shown.push(dropLineElement(host, cues.dropCue, cues.panelBox))
  if (cues.grabCopy != null) shown.push(grabCopyElement(host, cues.grabCopy))
  return shown
}

// Spec: HF-6, HF-15
// Why: in a layer in front of the tree, so no task group covers them and moving them redraws no task group.
/** @purity non-pure */
export function fillTaskGroupGrabCues(host: Document, layer: HTMLElement, tree: HTMLElement, panel: TaskGroupPanel): void {
  const cues = taskGroupGrabCuesOf(panel)
  layer.replaceChildren(...grabCueElements(host, cues))
  const isCarried = cues.dropCue != null || cues.grabCopy != null
  tree.setAttribute(TASK_GROUP_CARRIED_MARK, String(isCarried))
  if (isCarried && pendingTaskGroupLink !== null) pendingTaskGroupLink.isCarried = true
}

// Spec: HF-18
/** @purity pure */
function foldedTaskGroupCountStyle(rightPx: string): string {
  const side = NOT_STORED_ICON_SIZES['S-138']
  return (
    'position:absolute;top:0;pointer-events:none;' +
    `min-width:${side}px;height:${side}px;line-height:${side}px;` +
    'text-align:center;font-size:0.75em;white-space:nowrap;' +
    `color:${PAINT.caution};` +
    rightPx
  )
}

const FOLD_COUNT_MARK = '\u25be\u0020'

// Spec: HF-12
/** @purity non-pure */
export function markFoldedTaskGroupCount(mark: HTMLElement, count: number, rightPx: string): void {
  mark.setAttribute(FOLDED_TASK_GROUP_COUNT_MARK, String(count))
  mark.textContent = FOLD_COUNT_MARK + String(count)
  mark.setAttribute('style', count > 0 ? foldedTaskGroupCountStyle(rightPx) : STYLE.hidden)
}

/** @purity non-pure */
export function foldedTaskGroupCountElement(host: Document, count: number, rightPx: string): HTMLElement {
  const mark = made(host, 'span', foldedTaskGroupCountStyle(rightPx))
  mark.setAttribute(FOLDED_TASK_GROUP_COUNT_MARK, String(count))
  mark.setAttribute('aria-hidden', 'true')
  mark.textContent = FOLD_COUNT_MARK + String(count)
  return mark
}

// Spec: GR-20, HF-15
/** @purity pure */
function taskGroupGrabStripStyle(isHeld: boolean): string {
  const width = NOT_STORED_ICON_SIZES['S-138']
  return (
    `flex:none;width:${width}px;cursor:${isHeld ? 'grabbing' : 'grab'};pointer-events:auto;` +
    'text-align:center;' +
    `color:${isHeld ? PAINT.heldTaskGroup : PAINT.grabStrip};font-size:0.75em;user-select:none;`
  )
}

interface TaskGroupAnchors {
  readonly anchors: Map<string, HTMLElement>
  readonly taskGroupId: string
  readonly entryNames: TaskGroupPanel['entryNames']
}

// Spec: FR-038
/** @purity pure */
function entryNameOf(icon: IconId, entryNames: TaskGroupPanel['entryNames']): string {
  return entryNames?.[icon] || icon
}

// Spec: FR-029, HF-5, T-109, IN-3
/** @purity non-pure */
function taskGroupControlElement(
  host: Document,
  role: string | null,
  icon: IconId,
  canAct: boolean,
  anchoredIn: TaskGroupAnchors,
): HTMLElement {
  const style =
    (canAct ? STYLE.taskGroupControl : STYLE.taskGroupControl + STYLE.taskGroupControlFaintInk) +
    taskGroupControlBoxStyle()
  const control = role === null ? made(host, 'button', style) : part(host, 'button', role, style)
  control.setAttribute('type', 'button')
  control.setAttribute('data-icon', icon)
  control.setAttribute('aria-label', entryNameOf(icon, anchoredIn.entryNames))
  if (!canAct) control.setAttribute('aria-disabled', 'true')
  fillEntry(host, control, icon, taskGroupControlGlyphGapStyle())
  anchoredIn.anchors.set(anchorKey({ kind: 'icon', icon, taskGroupId: anchoredIn.taskGroupId }), control)
  return control
}

/** @purity non-pure */
function appendFoldingGrid(host: Document, row: HTMLElement, title: TaskGroupTitle, anchoredIn: TaskGroupAnchors): void {
  const foldingGrid = made(host, 'div', rowControlGridStyle(2, TASK_GROUP_CONTROL_STEPS.foldingGrid))
  foldingGrid.setAttribute(ROW_FOLDING_GRID_MARK, 'true')
  row.append(foldingGrid)

  if (title.taskGroupButtons !== null) {
    const open = taskGroupControlElement(host, ROLE.taskGroupButtons, 'IC-58', title.taskGroupButtons.canOpen, anchoredIn)
    open.setAttribute('data-can-open', String(title.taskGroupButtons.canOpen))
    open.setAttribute(
      'style',
      open.getAttribute('style') + rowControlCellStyle(ROW_FOLDING_CELLS.open),
    )
    foldingGrid.append(open)

    const close = taskGroupControlElement(host, ROLE.taskGroupButtons, 'IC-59', title.taskGroupButtons.canClose, anchoredIn)
    close.setAttribute('data-can-close', String(title.taskGroupButtons.canClose))
    close.setAttribute(
      'style',
      close.getAttribute('style') + rowControlCellStyle(ROW_FOLDING_CELLS.close),
    )
    foldingGrid.append(close)

    const closeBelow = taskGroupControlElement(host, ROLE.taskGroupButtons, 'IC-77', title.taskGroupButtons.canCloseBelow, anchoredIn)
    closeBelow.setAttribute('data-can-close-below', String(title.taskGroupButtons.canCloseBelow))
    closeBelow.setAttribute(
      'style',
      closeBelow.getAttribute('style') + rowControlCellStyle(ROW_FOLDING_CELLS.closeBelow),
    )
    foldingGrid.append(closeBelow)
  }

  // Trap: outside the Task Group Buttons block: taskGroupButtons is null on a leaf, where HF-13 still draws IC-90.
  const openOneLevel = taskGroupControlElement(host, ROLE.taskGroupButtons, OPEN_ONE_LEVEL_ENTRY, title.canOpenOneLevel ?? true, anchoredIn)
  openOneLevel.setAttribute('data-can-open-one-level', String(title.canOpenOneLevel ?? true))
  openOneLevel.setAttribute(
    'style',
    openOneLevel.getAttribute('style') + rowControlCellStyle(ROW_FOLDING_CELLS.openOneLevel),
  )
  foldingGrid.append(openOneLevel)
}

/** @purity non-pure */
function appendControlPair(host: Document, row: HTMLElement, title: TaskGroupTitle, anchoredIn: TaskGroupAnchors): void {
  const controlPair = made(host, 'div', rowControlGridStyle(1, TASK_GROUP_CONTROL_STEPS.pair))
  controlPair.setAttribute(TASK_GROUP_CONTROL_PAIR_MARK, 'true')
  row.append(controlPair)

  const remove = taskGroupControlElement(host, null, DELETE_ROW_ENTRY, true, anchoredIn)
  remove.setAttribute(
    'style',
    remove.getAttribute('style') + rowControlCellStyle(ROW_CONTROL_PAIR_CELLS.remove),
  )
  controlPair.append(remove)

  const addChild = taskGroupControlElement(host, null, ADD_CHILD_ROW_ENTRY, title.canAddChildTaskGroup ?? true, anchoredIn)
  addChild.setAttribute('data-can-add-child-task-group', String(title.canAddChildTaskGroup ?? true))
  addChild.setAttribute(
    'style',
    addChild.getAttribute('style') + rowControlCellStyle(ROW_CONTROL_PAIR_CELLS.addChild),
  )
  controlPair.append(addChild)
}

// Spec: HF-21, IMPS-2031
// Why: the browser's own link, so Ctrl and the wheel open as the browser opens; a plain press waits for a second.
const HYPERLINK_ATTRIBUTE = 'data-grs-hyperlink'
const TASK_GROUP_NAME_LINK = 'taskGroupName'
const SECOND_PRESS_WAIT_MS = 500
const MAIN_BUTTON = 0

interface PendingTaskGroupLink {
  readonly taskGroupId: string
  readonly address: string
  timer: ReturnType<typeof setTimeout> | null
  isCarried: boolean
}

// Why: one per page: the press may redraw the panel and replace the element pressed (a row keeps its element only while unchanged, IMPS-2058).
let pendingTaskGroupLink: PendingTaskGroupLink | null = null
let isTaskGroupLinkWatched = false
let isPressDraggedPast: NonNullable<ScreenSurfaceWiring['isPressDraggedPast']> = () => false

// Spec: HF-21, S-208
// Why: the press point and S-208 are the input translator's, read through the shell, so the link and the drag part at one distance.
/** @purity non-pure */
export function watchTaskGroupLinkDrags(wiring: Pick<ScreenSurfaceWiring, 'isPressDraggedPast'>): void {
  isPressDraggedPast = wiring.isPressDraggedPast ?? isPressDraggedPast
}

/** @purity non-pure */
function noteTaskGroupLinkDrag(event: Event): void {
  const held = pendingTaskGroupLink
  const pointer = event as PointerEvent
  if (held !== null && held.timer === null && isPressDraggedPast({ x: pointer.clientX, y: pointer.clientY })) held.isCarried = true
}

/** @purity non-pure */
function forgetPendingTaskGroupLink(): void {
  if (pendingTaskGroupLink?.timer !== null && pendingTaskGroupLink?.timer !== undefined) clearTimeout(pendingTaskGroupLink.timer)
  pendingTaskGroupLink = null
}

// Spec: HF-21, S-208
// Why: in the capture phase, as the press may hold the pointer (HF-15); a press carried past S-208 opens nothing.
/** @purity non-pure */
function watchTaskGroupLinkRelease(host: Document): void {
  if (isTaskGroupLinkWatched || typeof host.addEventListener !== 'function') return
  isTaskGroupLinkWatched = true
  host.addEventListener('pointermove', noteTaskGroupLinkDrag, true)
  host.addEventListener('pointerup', /** @purity non-pure */ (event: Event) => {
    noteTaskGroupLinkDrag(event)
    const held = pendingTaskGroupLink
    if (held === null || held.timer !== null) return
    held.timer = setTimeout(/** @purity non-pure */ () => {
      pendingTaskGroupLink = null
      if (!held.isCarried) host.defaultView?.open(held.address, '_blank', 'noopener,noreferrer')
    }, SECOND_PRESS_WAIT_MS)
  }, true)
}

// Spec: HF-21, MK-13
// Why: a second press within the wait is MK-13's double click, which opens the name field and never the link.
/** @purity non-pure */
function pressTaskGroupLink(host: Document, taskGroupId: string, address: string, event: Event): void {
  const pointer = event as PointerEvent
  if (pointer.button !== MAIN_BUTTON || isControlOrCommandPressed(pointer.ctrlKey, pointer.metaKey)) return
  watchTaskGroupLinkRelease(host)
  const held = pendingTaskGroupLink
  if (held !== null && held.taskGroupId === taskGroupId && held.timer !== null) {
    forgetPendingTaskGroupLink()
    return
  }
  forgetPendingTaskGroupLink()
  pendingTaskGroupLink = { taskGroupId, address, timer: null, isCarried: false }
}

// Spec: HF-21, S-503, HF-15
/** @purity non-pure */
function taskGroupLabelElement(host: Document, title: TaskGroupTitle): HTMLElement {
  const sized = STYLE.taskGroupLabel + `font-size:${title.fontPx}px;`
  const link = title.hyperlink
  if (link === undefined) {
    const label = made(host, 'span', sized)
    label.textContent = title.label
    return label
  }
  const label = made(host, 'a', sized + `color:${PAINT.link};text-decoration:underline;cursor:pointer;`)
  label.textContent = title.label
  label.setAttribute('href', link.address)
  label.setAttribute('target', '_blank')
  label.setAttribute('rel', 'noopener noreferrer')
  label.setAttribute('referrerpolicy', 'no-referrer')
  label.setAttribute(HYPERLINK_ATTRIBUTE, TASK_GROUP_NAME_LINK)
  label.setAttribute('title', link.title === null ? link.address : `${link.title}\n${link.address}`)
  label.setAttribute('draggable', 'false')
  label.addEventListener('pointerdown', (event: Event) => pressTaskGroupLink(host, title.taskGroupId, link.address, event))
  label.addEventListener('click', /** @purity non-pure */ (event: Event) => {
    const pointer = event as MouseEvent
    if (!isControlOrCommandPressed(pointer.ctrlKey, pointer.metaKey)) event.preventDefault()
  })
  return label
}

// Spec: FR-098, GR-20, HF-4, HF-15, HF-18, IMPS-1965, IMPS-1968, IMPS-1969, IMPS-1971, EN-3, IMPS-791, IMPS-1972, IMPS-1987, IMPS-793
/** @purity non-pure */
function taskGroupTitleElement(host: Document, title: TaskGroupTitle, isPinned: boolean, anchoredIn: TaskGroupAnchors): HTMLElement {
  const row = made(
    host,
    'div',
    // Trap: the indent is the only inset; other padding lets the browser cut the name
    // silently, since isLabelTruncated records only FR-085's cut.
    boxStyle(title.box) +
      STYLE.taskGroupTitle +
      `gap:${NOT_STORED_TASK_GROUP_GRAB_STRIP_SIZES['S-218']}px;` +
      `padding:0 0 0 ${title.indentPx}px;` +
      // Trap: title.isPinned, not the isPinned argument, which only says which list is built.
      (title.isPinned ? `background:${stateGround(PAINT.pinnedTaskGroup, 'S-214')};` : '') +
      (title.isHeld === true ? heldTaskGroupGroundStyle() : ''),
  )
  if (isPinned) row.setAttribute('data-role', ROLE.pinnedTaskGroup)
  row.setAttribute('data-group-id', title.taskGroupId)
  row.setAttribute('data-depth', String(title.depth))
  row.setAttribute('data-pinned', String(title.isPinned))
  row.setAttribute('data-selected', String(title.isSelected))
  row.setAttribute('data-truncated', String(title.isLabelTruncated))
  if (title.isSelected) row.setAttribute('aria-selected', 'true')

  if (!title.isPinned) {
    const grab = made(host, 'div', taskGroupGrabStripStyle(title.isHeld === true))
    grab.setAttribute(TASK_GROUP_GRAB_STRIP_MARK, 'true')
    grab.textContent = GRAB_STRIP_MARK_TEXT
    grab.setAttribute('aria-hidden', 'true')
    row.append(grab)
  }

  // Trap: the size goes on the name alone; on the task group the em-sized marks would follow it (HF-5).
  const label = taskGroupLabelElement(host, title)

  // Trap: append the ground before every control: with no z-index, paint order is tree order.
  const ground = made(
    host,
    'div',
    taskGroupControlGroundStyle(TASK_GROUP_CONTROL_LEFTMOST_STEP),
  )
  ground.setAttribute(TASK_GROUP_CONTROL_GROUND_MARK, 'true')
  ground.setAttribute('aria-hidden', 'true')
  row.append(ground)
  row.append(label)

  appendFoldingGrid(host, row, title, anchoredIn)
  appendControlPair(host, row, title, anchoredIn)

  const pin = taskGroupControlElement(host, ROLE.pinButton, 'IC-60', true, anchoredIn)
  pin.setAttribute('data-pinned', String(title.isPinned))
  pin.setAttribute('aria-pressed', String(title.isPinned))
  pin.setAttribute(
    'style',
    pin.getAttribute('style') +
      taskGroupControlRight(TASK_GROUP_CONTROL_STEPS.pin) +
      entranceStateFill(title.isPinned ? ['EN-3'] : []) +
      (title.isPinned ? 'visibility:visible;' : ''),
  )
  row.append(pin)

  markFoldedBelow(host, row, title)
  return row
}

// Spec: HF-18, S-213, S-153
// Why: the count mark counts every task group below that is not drawn; the caution band on the left edge is drawn
// only for a person's hide below (JDG-3692), so a task group cut by the depth alone gets the count and no band.
/** @purity non-pure */
function markFoldedBelow(host: Document, row: HTMLElement, title: TaskGroupTitle): void {
  const foldedTaskGroups = title.foldedTaskGroupCount ?? 0
  if (foldedTaskGroups > 0) {
    row.append(foldedTaskGroupCountElement(host, foldedTaskGroups, taskGroupControlRight(TASK_GROUP_CONTROL_STEPS.pin)))
  }
  if (title.hasPersonHiddenTaskGroupBelow === true) {
    row.setAttribute('style', (row.getAttribute('style') ?? '') + `box-shadow:inset ${taskGroupBandPx()}px 0 0 0 ${PAINT.caution};`)
  }
}

/** @purity non-pure */
function panelCornerEntryElement(
  host: Document,
  icon: string,
  stepsFromEdge: number,
): HTMLElement {
  const entry = made(host, 'button', panelCornerEntryStyle(stepsFromEdge, true))
  entry.setAttribute('type', 'button')
  entry.setAttribute('data-icon', icon)
  fillEntry(host, entry, icon)
  return entry
}

// Spec: HF-10
/** @purity pure */
function panelCornerEntryStyle(stepsFromEdge: number, canAct: boolean): string {
  return (
    (canAct ? entryStyle('S-243') : entryFaintStyle('S-243')) +
    STYLE.panelCornerEntry +
    `right:${panelCornerRightPx(stepsFromEdge)}px;`
  )
}

// Spec: HF-10, T-206
// Why: the head stands S-313 off the right edge, the same distance as the task group controls (HF-4).
// Trap: read at the call; dom-screen-surface.ts imports this file, so a module-level read sees nothing.
/** @purity pure */
function panelCornerRightPx(stepsFromEdge: number): number {
  return NOT_STORED_TASK_GROUP_CONTROL_EDGE_SIZES['S-313'] + panelCornerStepPx() * stepsFromEdge
}

// Spec: IMPS-1104
// Trap: step by the width the host paints; a border thinner than one device pixel is
// painted at 1px, so the box outgrows entranceOuterWidthPx and the entries lap (DFC-160).
/** @purity pure */
function panelCornerStepPx(): number {
  return entranceOuterHeightPx('S-243') + Math.ceil(entranceBorderPx()) * 2
}

/** @purity pure */
function headStepFromEdge(icon: HeadIcon): number {
  return HEAD_RUN.length - 1 - HEAD_RUN.indexOf(icon)
}

// Spec: HF-10, HF-12, IMPS-1253
// Why: the count's right edge touches the leftmost entry; its px size is the one the panel floor estimates.
/** @purity pure */
export function headFoldedTaskGroupCountPlace(): string {
  return `right:${panelCornerRightPx(HEAD_RUN.length)}px;font-size:${NOT_STORED_ICON_SIZES['S-138'] * HEAD_COUNT_FONT_RATIO}px;`
}

/** @purity non-pure */
function markPanelCornerEntry(
  entry: HTMLElement,
  stepsFromEdge: number,
  canAct: boolean | undefined,
  name: string,
): void {
  const usable = canAct !== false
  entry.setAttribute('aria-label', name)
  entry.setAttribute('style', panelCornerEntryStyle(stepsFromEdge, usable))
  entry.setAttribute('data-enabled', String(usable))
  if (usable) entry.removeAttribute('aria-disabled')
  else entry.setAttribute('aria-disabled', 'true')
}

export interface HeadEntries {
  readonly openEveryTaskGroup: HTMLElement
  readonly collapseEveryTaskGroup: HTMLElement
  readonly openLevelZero: HTMLElement
  readonly collapseAllOneLevel: HTMLElement
  readonly expandAllOneLevel: HTMLElement
  readonly addTopTaskGroup: HTMLElement
  readonly deleteEveryTaskGroup: HTMLElement
}

/** @purity non-pure */
function headEntryElement(host: Document, icon: HeadIcon): HTMLElement {
  return panelCornerEntryElement(host, icon, headStepFromEdge(icon))
}

/** @purity non-pure */
function markHeadEntry(
  entry: HTMLElement,
  icon: HeadIcon,
  canAct: boolean | undefined,
  entryNames: TaskGroupPanel['entryNames'],
): void {
  markPanelCornerEntry(entry, headStepFromEdge(icon), canAct, entryNameOf(icon, entryNames))
}

// Spec: HF-10, HF-12, HF-16, HF-17, HF-20, HF-22, HF-23, IMPS-1987, IMPS-1988
/** @purity non-pure */
export function headEntryElements(host: Document): HeadEntries {
  return {
    openEveryTaskGroup: headEntryElement(host, OPEN_EVERY_ROW_ENTRY),
    collapseEveryTaskGroup: headEntryElement(host, COLLAPSE_EVERY_ROW_ENTRY),
    openLevelZero: headEntryElement(host, OPEN_LEVEL_ZERO_ENTRY),
    collapseAllOneLevel: headEntryElement(host, COLLAPSE_ALL_ONE_LEVEL_ENTRY),
    expandAllOneLevel: headEntryElement(host, EXPAND_ALL_ONE_LEVEL_ENTRY),
    addTopTaskGroup: headEntryElement(host, ADD_TOP_ROW_ENTRY),
    deleteEveryTaskGroup: headEntryElement(host, DELETE_EVERY_ROW_ENTRY),
  }
}

const HEAD_ENTRY_OF_ICON: Readonly<Record<HeadIcon, keyof HeadEntries>> = {
  [COLLAPSE_EVERY_ROW_ENTRY]: 'collapseEveryTaskGroup',
  [OPEN_LEVEL_ZERO_ENTRY]: 'openLevelZero',
  [OPEN_EVERY_ROW_ENTRY]: 'openEveryTaskGroup',
  [COLLAPSE_ALL_ONE_LEVEL_ENTRY]: 'collapseAllOneLevel',
  [EXPAND_ALL_ONE_LEVEL_ENTRY]: 'expandAllOneLevel',
  [ADD_TOP_ROW_ENTRY]: 'addTopTaskGroup',
  [DELETE_EVERY_ROW_ENTRY]: 'deleteEveryTaskGroup',
}

// Spec: HF-10
// Why: the order they are added is the Tab order, so it follows the drawn run from left to right.
/** @purity pure */
export function headEntriesInRunOrder(entries: HeadEntries): readonly HTMLElement[] {
  return HEAD_RUN.map((icon) => entries[HEAD_ENTRY_OF_ICON[icon]])
}

// Spec: HF-10, HF-17, HF-20, HF-22, HF-23
/** @purity non-pure */
export function markHeadEntries(entries: HeadEntries, panel: TaskGroupPanel): void {
  markHeadEntry(entries.collapseEveryTaskGroup, COLLAPSE_EVERY_ROW_ENTRY, panel.canCloseEveryTaskGroup, panel.entryNames)
  markHeadEntry(entries.openLevelZero, OPEN_LEVEL_ZERO_ENTRY, panel.canOpenLevelZero, panel.entryNames)
  markHeadEntry(entries.openEveryTaskGroup, OPEN_EVERY_ROW_ENTRY, panel.canOpenEveryTaskGroup, panel.entryNames)
  markHeadEntry(entries.collapseAllOneLevel, COLLAPSE_ALL_ONE_LEVEL_ENTRY, panel.canCollapseAllOneLevel, panel.entryNames)
  markHeadEntry(entries.expandAllOneLevel, EXPAND_ALL_ONE_LEVEL_ENTRY, panel.canExpandAllOneLevel, panel.entryNames)
  markHeadEntry(entries.addTopTaskGroup, ADD_TOP_ROW_ENTRY, true, panel.entryNames)
  markHeadEntry(entries.deleteEveryTaskGroup, DELETE_EVERY_ROW_ENTRY, true, panel.entryNames)
}

// Why: inferred from task group tops: ScreenFrame carries no corner rectangle and no ruler height.
/** @purity pure */
export function taskGroupsTopPx(panel: TaskGroupPanel): number | null {
  let top: number | null = null
  for (const titles of [panel.pinnedTitles, panel.titles]) {
    for (const title of titles) {
      if (top === null || title.box.y < top) top = title.box.y
    }
  }
  return top
}

// Why: right-aligned in its box; a box narrower than the words clips them on the left (flex-end overflows leftward).
/** @purity non-pure */
function rulerAbbreviationElement(host: Document, abbreviation: RulerAbbreviation): HTMLElement {
  const shown = made(
    host,
    'div',
    boxStyle(abbreviation.box) +
      'display:flex;align-items:center;justify-content:flex-end;overflow:hidden;white-space:nowrap;pointer-events:none;' +
      `font-size:${abbreviation.fontPx}px;color:${PAINT.ink};`,
  )
  shown.setAttribute(RULER_ABBREVIATION_MARK, 'true')
  shown.setAttribute('aria-hidden', 'true')
  shown.textContent = abbreviation.text
  return shown
}

const RULER_ABBREVIATION_MARK = 'data-ruler-abbreviation'

interface HeldTitleRow {
  readonly key: string
  readonly row: HTMLElement
  // Why: the style past boxStyle, so a move writes what a rebuild would.
  readonly placelessStyle: string
  readonly anchors: readonly (readonly [string, HTMLElement])[]
}

interface HeldTitleTree {
  readonly host: Document
  // Why: a row's content does not hold the names, so a language change starts the hold anew (FR-038).
  readonly entryNames: TaskGroupPanel['entryNames']
  rows: Map<string, HeldTitleRow>
  readonly gridLines: HTMLElement[]
  readonly abbreviations: { readonly key: string; readonly element: HTMLElement }[]
}

// Why: one table per surface (RVF-51), made by domScreenSurface; keyed by the tree element, so two trees never share rows.
export type TaskGroupTitleTreeHolds = WeakMap<HTMLElement, HeldTitleTree>

/** @purity pure */
export function taskGroupTitleTreeHoldsOf(): TaskGroupTitleTreeHolds {
  return new WeakMap()
}

// Why: the box only places the row; theme and sizes stay out, as the row paints var(--gr-*) and fixed T-206 sizes.
/** @purity pure */
function titleRowKeyOf(title: TaskGroupTitle, isPinned: boolean): string {
  const { box: _placeOnly, ...content } = title
  return JSON.stringify([isPinned, content])
}

/** @purity non-pure */
function builtTitleRow(host: Document, title: TaskGroupTitle, isPinned: boolean, key: string, entryNames: TaskGroupPanel['entryNames']): HeldTitleRow {
  const recorded = new Map<string, HTMLElement>()
  const row = taskGroupTitleElement(host, title, isPinned, { anchors: recorded, taskGroupId: title.taskGroupId, entryNames })
  recorded.set(anchorKey({ kind: 'taskGroupTitle', taskGroupId: title.taskGroupId }), row)
  const placed = boxStyle(title.box)
  const style = row.getAttribute('style') ?? ''
  const placelessStyle = style.startsWith(placed) ? style.slice(placed.length) : style
  return { key, row, placelessStyle, anchors: [...recorded] }
}

// Spec: IMPS-2058
// Why: a row whose content is unchanged is moved, not built again: a scroll-only frame makes no new row.
/** @purity non-pure */
function shownTitleRow(
  host: Document,
  held: HeldTitleTree,
  kept: Map<string, HeldTitleRow>,
  title: TaskGroupTitle,
  isPinned: boolean,
  anchors: Map<string, HTMLElement>,
): HTMLElement {
  const slot = `${isPinned ? 'pinned' : 'scrolling'} ${title.taskGroupId}`
  const key = titleRowKeyOf(title, isPinned)
  const last = held.rows.get(slot)
  let shown: HeldTitleRow
  if (last !== undefined && last.key === key && !kept.has(slot)) {
    shown = last
    const style = boxStyle(title.box) + last.placelessStyle
    if (last.row.getAttribute('style') !== style) last.row.setAttribute('style', style)
  } else {
    shown = builtTitleRow(host, title, isPinned, key, held.entryNames)
  }
  kept.set(slot, shown)
  for (const [anchor, element] of shown.anchors) anchors.set(anchor, element)
  return shown.row
}

// Spec: CE-17, IMPS-181
/** @purity non-pure */
function shownGridLine(host: Document, held: HeldTitleTree, at: number, line: NonNullable<TaskGroupPanel['groupGridLines']>[number]): HTMLElement {
  const style = boxStyle(line) + STYLE.groupGridLine
  const last = held.gridLines[at]
  if (last !== undefined) {
    if (last.getAttribute('style') !== style) last.setAttribute('style', style)
    return last
  }
  const rule = made(host, 'div', style)
  rule.setAttribute(GROUP_GRID_LINE_MARK, 'true')
  rule.setAttribute('aria-hidden', 'true')
  held.gridLines[at] = rule
  return rule
}

// Spec: CE-17, IMPS-715
/** @purity non-pure */
function shownRulerAbbreviation(host: Document, held: HeldTitleTree, at: number, abbreviation: RulerAbbreviation): HTMLElement {
  const key = JSON.stringify(abbreviation)
  const last = held.abbreviations[at]
  if (last !== undefined && last.key === key) return last.element
  const element = rulerAbbreviationElement(host, abbreviation)
  held.abbreviations[at] = { key, element }
  return element
}

/** @purity pure */
function isSameChildren(tree: HTMLElement, drawn: readonly HTMLElement[]): boolean {
  const children = tree.childNodes
  if (children.length !== drawn.length) return false
  return drawn.every((one, at) => children[at] === one)
}

// Spec: U-22, FR-098, IMPS-2058
/** @purity non-pure */
export function fillTaskGroupTitleTree(
  host: Document,
  tree: HTMLElement,
  panel: TaskGroupPanel,
  anchors: Map<string, HTMLElement>,
  holds: TaskGroupTitleTreeHolds,
): void {
  const found = holds.get(tree)
  const isHeld = found !== undefined && found.host === host && JSON.stringify(found.entryNames) === JSON.stringify(panel.entryNames)
  const held: HeldTitleTree = isHeld ? found : { host, entryNames: panel.entryNames, rows: new Map(), gridLines: [], abbreviations: [] }
  holds.set(tree, held)
  const kept = new Map<string, HeldTitleRow>()
  const drawn: HTMLElement[] = []
  for (const title of panel.pinnedTitles) drawn.push(shownTitleRow(host, held, kept, title, true, anchors))
  for (const title of panel.titles) drawn.push(shownTitleRow(host, held, kept, title, false, anchors))
  held.rows = kept
  // Why: after the task groups, whose opaque ground would hide a line set before them; a hovered
  // task group's z-index still lifts its controls over the lines (HF-19).
  const lines = panel.groupGridLines ?? []
  for (const [at, line] of lines.entries()) drawn.push(shownGridLine(host, held, at, line))
  held.gridLines.length = lines.length
  const abbreviations = panel.rulerAbbreviations ?? []
  for (const [at, abbreviation] of abbreviations.entries()) drawn.push(shownRulerAbbreviation(host, held, at, abbreviation))
  held.abbreviations.length = abbreviations.length
  if (!isSameChildren(tree, drawn)) tree.replaceChildren(...drawn)
}

// Spec: IMPS-2086, IMPS-2055, LF-16, HF-19, NC-10, FT-3
/** @purity non-pure */
export function taskGroupControlsHeightWatch(
  taskGroupTitleTree: HTMLElement,
  wiring: Pick<ScreenSurfaceWiring, 'onTaskGroupControlsHeightMeasured'>,
): () => void {
  const heightsByGrid = new Map<Element, number | null>()
  let taskGroupControlsHeightPx = 0
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(/** @purity non-pure */ (entries) => {
    for (const one of entries) {
      const box = one.borderBoxSize?.[0]
      if (box !== undefined && heightsByGrid.has(one.target)) heightsByGrid.set(one.target, box.blockSize)
    }
    let tallest: number | null = null
    for (const heightPx of heightsByGrid.values()) {
      if (heightPx !== null && (tallest === null || heightPx > tallest)) tallest = heightPx
    }
    if (tallest === null || tallest === taskGroupControlsHeightPx) return
    taskGroupControlsHeightPx = tallest
    wiring.onTaskGroupControlsHeightMeasured?.(tallest)
  })

  /** @purity non-pure */
  function rewatchTaskGroupControls(): void {
    if (observer === null) return
    const drawn = new Set<Element>([
      ...taskGroupTitleTree.querySelectorAll(`[${ROW_FOLDING_GRID_MARK}]`),
      ...taskGroupTitleTree.querySelectorAll(`[${TASK_GROUP_CONTROL_PAIR_MARK}]`),
    ])
    for (const grid of [...heightsByGrid.keys()]) {
      if (drawn.has(grid)) continue
      observer.unobserve(grid)
      heightsByGrid.delete(grid)
    }
    for (const grid of drawn) {
      if (heightsByGrid.has(grid)) continue
      heightsByGrid.set(grid, null)
      observer.observe(grid, { box: 'border-box' })
    }
  }

  return rewatchTaskGroupControls
}
