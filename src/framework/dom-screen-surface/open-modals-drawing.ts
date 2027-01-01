// File: DomScreenSurface: the surfaces opened on top (IN-4), one kind of surface at a time.
// @unit      UF-109  (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure

import {
  DEFAULT_WINDOW_PLACE,
  windowBoxOf,
  windowNormalBoxOf,
  type CommandItem,
  type HelpWindow,
  type OpenModal,
  type ScreenPart,
} from '../../adapter/screen-renderer/screen-renderer'
import type { ScreenRect } from '../../entity/layout-engine/screen-regions/screen-regions'
import {
  IMPORT_REPORT_DISMISS_ATTRIBUTE,
  NOT_STORED_EXPORT_CHOOSER_SIZES,
  NOT_STORED_HELP_SIZES,
  NOT_STORED_ICON_SIZES,
  ORIGIN_MATCH_NOTE_ATTRIBUTE,
  PAINT,
  REPORT_REASON_ATTRIBUTE,
  SEPARATE_NOTE_ATTRIBUTE,
  STYLE,
  anchorKey,
  anchoredEntry,
  appendAssignment,
  chromeScaledPx,
  entranceOuterHeightPx,
  entryStyle,
  fillEntry,
  made,
  part,
} from './dom-screen-surface'
import { drawLanguageReading, spelledFileSize } from './app-header-drawing'
import {
  confirmationAnswerElement,
  dismissButtonElement,
  headMarkedLineElement,
  keepFromInput,
  type HeadMarked,
  linkElement,
} from './notifications-drawing'
import {
  REVIEW_COLUMN_HEADINGS_ATTRIBUTE,
  REVIEW_LIST_ATTRIBUTE,
  placedWindowBoxStyle,
  windowPartAt,
  windowPartOf,
  windowTitleRowElement,
  type PlacedWindow,
  type PointAsked,
} from './window-frame-drawing'
import { paletteGroupRuleStyle } from './command-palette-drawing'
import type { TextEntryControl } from './field-editing'

const CLOSE_SURFACE_ENTRY = 'IC-52'
const HELP_LANGUAGE_ENTRY = 'IC-128'
const HELP_SURFACE = 'Help Window'

const MODAL_BORDER_PX = 1

const BASICS_BLOCK = 'basics'

// Why: not data-icon, so a row of the Open As Dialog (OP-16) never passes for the entrance it holds.
export const ROW_ENTRY_ATTRIBUTE = 'data-row-entry'

const HELP_LINK_ATTRIBUTE = 'data-help-link'

const HELP_BLOCK_NOTE_ATTRIBUTE = 'data-help-note'

const DOWNLOAD_LINK_KEY = 'download'

const ABOUT_LINK_KEY = 'about'

const AGENT_API_LINK_KEY = 'agentApi'

// Provisional: OPQ-8
const WATERMARK_UNLOCK_ENTRY_ATTRIBUTE = 'data-watermark-unlock'
const RELAY_ADDRESS_ENTRY_ATTRIBUTE = 'data-relay-address'

// Spec: IMPS-1153, IMPS-1168, IMPS-1169, IMPS-1170, IMPS-1171, IMPS-1172
// Trap: a height bound here (flex:1 with min-height:0, or column-fill over a bounded box) sends a
// block that does not fit into a column added to the right, and the help scrolls sideways.
// Why: the floor is the opened column width where that is under S-458, so the opened help never scrolls sideways.
/** @purity pure */
function helpColumnsStyle(openedBodyWidthPx: number): string {
  const count = NOT_STORED_HELP_SIZES['S-202']
  const gap = NOT_STORED_HELP_SIZES['S-457']
  const openedColumn = `calc((${openedBodyWidthPx}px - ${(count + 1) * gap}em) / ${count})`
  const floor = `min(${NOT_STORED_HELP_SIZES['S-458']}em, ${openedColumn})`
  return (
    `display:grid;grid-template-columns:repeat(${count},minmax(${floor},1fr));` +
    `column-gap:${gap}em;align-items:start;flex:0 0 auto;`
  )
}

/** @purity pure */
function helpColumnStyle(): string {
  return `${STYLE.helpColumn}display:flex;flex-direction:column;row-gap:${NOT_STORED_HELP_SIZES['S-457']}em;`
}

// Spec: IMPS-1153
/** @purity pure */
function helpBlockFrameStyle(): string {
  return (
    `${STYLE.helpBlock}border:${NOT_STORED_HELP_SIZES['S-437']}px solid ${PAINT.rule};` +
    `padding:${NOT_STORED_HELP_SIZES['S-457']}em;`
  )
}

// Spec: FR-036, WB-1, S-201, IMPS-1167
/** @purity pure */
function defaultHelpBox(belowAppHeader: ScreenRect): ScreenRect {
  const share = NOT_STORED_HELP_SIZES['S-201']
  const width = belowAppHeader.width * share
  const height = belowAppHeader.height * share
  return {
    x: belowAppHeader.x + (belowAppHeader.width - width) / 2,
    y: belowAppHeader.y + (belowAppHeader.height - height) / 2,
    width,
    height,
  }
}

// Spec: FR-036, T-335, WB-1, WB-3, S-455, FR-069, IMPS-1092, IMPS-1093, IMPS-1161, IMPS-1167
// Why: only the drawn box reaches down; the place WB-8 and WB-9 grab from stays, so folding restores it.
/** @purity pure */
function helpPlacedOf(modal: HelpWindow, isFullTextOpen = false): PlacedWindow {
  const range = modal.area.belowAppHeader
  const place = windowNormalBoxOf(modal.place ?? DEFAULT_WINDOW_PLACE, defaultHelpBox(modal.area.belowAppHeader), range)
  const shown = windowBoxOf(modal.windowState, place, range, entranceOuterHeightPx())
  const box = isFullTextOpen && modal.windowState === 'normal' ? reachingRangeBottom(shown, range) : shown
  return { window: 'helpWindow', shown: modal.windowState, place, box, range }
}

/** @purity pure */
function reachingRangeBottom(box: ScreenRect, range: ScreenRect): ScreenRect {
  return { ...box, height: Math.max(box.height, range.y + range.height - box.y) }
}

// Spec: IMPS-1160, IMPS-1166, IMPS-1181
/** @purity pure */
function helpWindowStyle(placed: PlacedWindow): string {
  const frame =
    `${STYLE.modal}display:flex;flex-direction:column;overflow:hidden;padding:0;` +
    `transform:none;max-width:none;max-height:none;font-size:${NOT_STORED_HELP_SIZES['S-203']}em;`
  return frame + placedWindowBoxStyle(placed)
}

// Spec: FR-036, WB-1
/** @purity pure */
function openedHelpBodyWidthPx(modal: HelpWindow, gutterPx: number): number {
  return defaultHelpBox(modal.area.belowAppHeader).width - MODAL_BORDER_PX * 2 - gutterPx
}

interface HelpColumnsDrawn {
  readonly body: HTMLElement
  readonly columns: HTMLElement
  readonly fullText: HTMLElement
}

// Spec: IMPS-1171
// Why: the gutter is measured once the help is in the page; the host is never asked (LY-5), and a host with no layout keeps 0.
/** @purity non-pure */
function fitHelpColumnFloor(drawn: HelpColumnsDrawn | null, modal: HelpWindow): void {
  if (drawn === null) return
  const gutterPx = drawn.body.offsetWidth - drawn.body.clientWidth
  if (!Number.isFinite(gutterPx) || gutterPx <= 0) return
  drawn.columns.setAttribute('style', helpColumnsStyle(openedHelpBodyWidthPx(modal, gutterPx)))
}

// Spec: IMPS-1160, IMPS-1169
/** @purity pure */
function helpBodyStyle(): string {
  return (
    'flex:1 1 auto;min-height:0;overflow:auto;scrollbar-gutter:stable;' +
    `display:flex;flex-direction:column;padding:${NOT_STORED_HELP_SIZES['S-457']}em;` +
    `border-top:${NOT_STORED_HELP_SIZES['S-437']}px solid ${PAINT.rule};`
  )
}

const HELP_GLYPH_GAP_EM = 0.5

// Spec: IMPS-1176
// Why: margin-left:auto, not only the growing explanation, so an assignment sent to the next line stays right.
/** @purity pure */
function helpItemStyles(glyphCount: number): {
  readonly row: string
  readonly glyph: string
  readonly text: string
  readonly keys: string
} {
  const slot = `${chromeScaledPx(NOT_STORED_ICON_SIZES['S-138']) * glyphCount}px + ${HELP_GLYPH_GAP_EM}em`
  return {
    row: `${STYLE.helpEntry}position:relative;padding-left:calc(${slot});`,
    glyph: `${STYLE.helpGlyph}position:absolute;left:0;top:0;height:1lh;`,
    text: `${STYLE.helpText}flex:1 1 auto;margin-right:${NOT_STORED_HELP_SIZES['S-436']}em;`,
    keys: `${STYLE.helpKeys}margin-left:auto;`,
  }
}

// Spec: IMPS-1158
// Why: no data-icon, so the pointer never reads the legend as an entrance to press.
/** @purity non-pure */
function helpLegendElement(host: Document, item: CommandItem): HTMLElement {
  const legend = made(host, 'span', STYLE.helpLegend)
  legend.setAttribute('data-legend', item.icon)
  const glyph = made(host, 'span', STYLE.helpGlyph)
  fillEntry(host, glyph, item.icon)
  const word = made(host, 'span', '')
  word.textContent = item.label
  legend.append(glyph, word)
  return legend
}

// Spec: IMPS-1148, IMPS-1173, IMPS-1175
/** @purity non-pure */
function helpItemElement(
  host: Document,
  line: OpenHelpEntry,
  glyphs: readonly string[],
): { readonly row: HTMLElement; readonly text: HTMLElement } {
  const styles = helpItemStyles(glyphs.length)
  const row = made(host, 'div', styles.row)
  row.setAttribute('data-table', line.table)
  row.setAttribute('data-row', line.row)

  const glyph = made(host, 'span', styles.glyph)
  if (glyphs.length === 1) {
    fillEntry(host, glyph, glyphs[0] as string)
  } else {
    for (const one of glyphs) {
      const shape = made(host, 'span', STYLE.helpGlyph)
      fillEntry(host, shape, one)
      glyph.append(shape)
    }
  }
  row.append(glyph)

  // Why: the adapter joins the keys and the press in the help's language, as the tooltip does (EZ-2).
  const written = line.assignment ?? ''
  const text = made(host, 'span', written === '' ? STYLE.helpText : styles.text)
  text.textContent = line.text
  if (line.link !== null) text.append(' ', helpItemLinkElement(host, line.link))
  row.append(text)

  const assignment = made(host, 'span', styles.keys)
  if (written !== '') appendAssignment(host, assignment, written, false)
  row.append(assignment)
  return { row, text }
}

type OpenHelpEntry = Extract<OpenModal, { readonly entries: unknown }>['entries'][number]

type OpenChooser = Extract<OpenModal, { readonly choices: unknown }>

type ExportChooser = Extract<OpenModal, { readonly formats: unknown }>

type HelpLink = HelpWindow['aboutLink']

type HelpTopLinks = Pick<HelpWindow, 'downloadLink' | 'aboutLink'>

// Spec: IMPS-1146
/** @purity non-pure */
function helpLinkAnchor(host: Document, link: HelpLink): HTMLElement {
  return linkElement(host, link.address, link.words, STYLE.helpLink)
}

// Spec: IMPS-1157
// Why: the link follows the item's name after one space; it takes no parentheses, its look marks it apart.
/** @purity non-pure */
function helpItemLinkElement(host: Document, link: HelpLink): HTMLElement {
  const anchor = helpLinkAnchor(host, link)
  anchor.setAttribute(HELP_LINK_ATTRIBUTE, AGENT_API_LINK_KEY)
  return anchor
}

// Spec: IMPS-1145
// Why: the two links stand in the basics block's column just above its frame, one per line, download first.
/** @purity non-pure */
function helpTopLinkElements(host: Document, links: HelpTopLinks): readonly HTMLElement[] {
  const lines: [string, HelpLink][] = [
    [DOWNLOAD_LINK_KEY, links.downloadLink],
    [ABOUT_LINK_KEY, links.aboutLink],
  ]
  return lines.map(/** @purity non-pure */ ([key, link]) => {
    const line = made(host, 'div', '')
    line.setAttribute(HELP_LINK_ATTRIBUTE, key)
    line.append(helpLinkAnchor(host, link))
    return line
  })
}

// Spec: IMPS-1142, IMPS-1154, IMPS-1168, IMPS-1827, IMPS-1828
// Why: each entry names its column (table T-256), so a block is placed, never flowed.
/** @purity non-pure */
function helpColumnsElement(
  host: Document,
  entries: readonly OpenHelpEntry[],
  openedBodyWidthPx: number,
  links: HelpTopLinks,
  notes: HelpWindow['blockNotes'],
): HTMLElement {
  const columns = made(host, 'div', helpColumnsStyle(openedBodyWidthPx))
  const columnByRow = new Map<string, HTMLElement>()
  const blockByName = new Map<string, HTMLElement>()
  let block: HTMLElement | null = null
  let blockName: string | null = null
  let segment: string | null = null
  for (const line of entries) {
    const name = line.block
    const lineSegment = line.segment
    if (block === null || name !== blockName) {
      let column = columnByRow.get(line.column)
      if (column === undefined) {
        column = made(host, 'div', helpColumnStyle())
        column.setAttribute('data-help-column', line.column)
        columnByRow.set(line.column, column)
        columns.append(column)
      }
      const opened = made(host, 'div', helpBlockFrameStyle())
      opened.setAttribute('data-help-block', name)
      if (name === BASICS_BLOCK) column.append(...helpTopLinkElements(host, links))
      column.append(opened)
      blockByName.set(name, opened)
      block = opened
      blockName = name
      segment = lineSegment
    } else if (lineSegment !== segment) {
      // Why: a heading is no group, so the first group under it takes no line (CR-665: one group, no line).
      if (segment !== null) block.append(made(host, 'div', paletteGroupRuleStyle()))
      segment = lineSegment
    }
    if (line.kind === 'heading') {
      const heading = made(host, 'div', STYLE.helpHeading)
      heading.setAttribute('data-help-heading', line.row)
      heading.textContent = line.text
      block.append(heading)
      continue
    }
    const drawnItem = helpItemElement(host, line, line.glyphs)
    block.append(drawnItem.row)
  }
  for (const note of notes) blockByName.get(note.block)?.append(helpBlockNoteElement(host, note))
  return columns
}

// Spec: IMPS-1149
/** @purity non-pure */
function helpBlockNoteElement(host: Document, note: HelpWindow['blockNotes'][number]): HTMLElement {
  const line = made(host, 'div', STYLE.helpBlockNote)
  line.setAttribute(HELP_BLOCK_NOTE_ATTRIBUTE, note.block)
  line.textContent = note.text
  return line
}

interface DrawnModal {
  readonly element: HTMLElement
  readonly watermarkUnlockEntry: TextEntryControl | null
  readonly relayAddressEntry: TextEntryControl | null
  readonly helpColumns: HelpColumnsDrawn | null
}

// Spec: FR-036, WB-7, GR-24, HN-7, IMPS-1158, IMPS-1159
/** @purity non-pure */
function helpTitleRow(host: Document, modal: HelpWindow, anchors: Map<string, HTMLElement>): HTMLElement {
  const titled = headingRowCommands(modal).filter((item) => item.icon !== modal.legend)
  const row = windowTitleRowElement(host, modal.heading, { before: [], titled }, anchors, HELP_SURFACE)
  const languageEntry = anchors.get(anchorKey({ kind: 'icon', icon: HELP_LANGUAGE_ENTRY })) ?? null
  if (languageEntry !== null) drawLanguageReading(host, languageEntry, modal.helpLanguage)
  const legendItem = modal.commands.find((item) => item.icon === modal.legend)
  if (legendItem !== undefined) row.insertBefore(helpLegendElement(host, legendItem), languageEntry)
  return row
}

/** @purity pure */
function isCloseOnlyTitled(modal: OpenModal): modal is ExportChooser | OpenChooser {
  return 'formats' in modal || 'choices' in modal
}

// Spec: IMPS-1044
/** @purity non-pure */
function closeOnlyTitleTaskGroup(host: Document, modal: ExportChooser | OpenChooser, anchors: Map<string, HTMLElement>): HTMLElement {
  return windowTitleRowElement(host, modal.heading, { before: [], titled: closeEntriesOf(modal) }, anchors, modal.surface)
}

// Spec: WB-10, FR-096, OP-16, IMPS-1164, IMPS-1043
// Why: content sets the size, so a format's words are never wrapped by a share of the window (FR-096).
/** @purity pure */
function closeOnlyTitledFrameStyle(modal: ExportChooser | OpenChooser): string {
  const cap = 'formats' in modal ? 'max-width:none;' : ''
  return `${STYLE.modal}display:flex;flex-direction:column;overflow:hidden;padding:0;width:max-content;${cap}`
}

// Spec: FR-029, RR-6
/** @purity non-pure */
function modalTitleRow(
  host: Document,
  modal: OpenModal,
  anchors: Map<string, HTMLElement>,
): HTMLElement {
  if ('entries' in modal) return helpTitleRow(host, modal, anchors)
  if (isCloseOnlyTitled(modal)) return closeOnlyTitleTaskGroup(host, modal, anchors)
  const header = made(host, 'div', STYLE.surfaceHeader)
  const heading = made(host, 'h2', STYLE.heading)
  heading.textContent = modal.heading
  header.append(heading)
  if ('candidates' in modal) return header
  const isCloseAtTheRightEnd = 'resources' in modal
  for (const item of headingRowCommands(modal)) {
    const entry = anchoredEntry(host, item, anchors)
    if (isCloseAtTheRightEnd && item.icon === CLOSE_SURFACE_ENTRY) pushToTheRightEnd(entry)
    header.append(entry)
  }
  return header
}

// Spec: FR-036, RR-6, IMPS-1159
// Why: the close entrance last, so it stands at the right end of the heading row on every surface.
/** @purity pure */
function headingRowCommands(modal: OpenModal): readonly CommandItem[] {
  return [...modal.commands.filter((item) => item.icon !== CLOSE_SURFACE_ENTRY), ...closeEntriesOf(modal)]
}

/** @purity pure */
function closeEntriesOf(modal: OpenModal): readonly CommandItem[] {
  return modal.commands.filter((item) => item.icon === CLOSE_SURFACE_ENTRY)
}

// Spec: RR-6
/** @purity non-pure */
function pushToTheRightEnd(entry: HTMLElement): void {
  entry.setAttribute('style', `${entry.getAttribute('style') ?? ''}margin-left:auto;`)
}

// Spec: IMPS-1185, IMPS-901, WM-7
/** @purity non-pure */
export function modalElement(
  host: Document,
  modal: OpenModal,
  anchors: Map<string, HTMLElement>,
): DrawnModal {
  const drawn = part(
    host,
    'div',
    modal.surface,
    modalFrameStyle(modal) + ('droppedTaskNames' in modal ? STYLE.importReportBox : ''),
  )
  drawn.setAttribute('role', 'dialog')
  drawn.setAttribute('aria-modal', 'true')

  const header = modalTitleRow(host, modal, anchors)
  if ('candidates' in modal) return differenceReviewDrawn(host, modal, drawn, header, anchors)
  const body: HTMLElement[] = []
  let watermarkUnlockEntry: TextEntryControl | null = null
  let relayAddressEntry: TextEntryControl | null = null
  let helpColumns: HelpColumnsDrawn | null = null

  if ('entries' in modal) {
    drawn.setAttribute('data-language', modal.helpLanguage)
    drawn.setAttribute('lang', modal.helpLanguage)
    if (modal.windowState !== 'minimized') helpColumns = helpBodyElement(host, modal)
    if (helpColumns !== null) body.push(helpColumns.body)
  }

  if ('formats' in modal) body.push(...exportChooserBodyElements(host, modal))
  if ('droppedTaskNames' in modal) body.push(...importReportElements(host, modal))
  if ('choices' in modal) body.push(...openChooserRows(host, modal, anchors))
  if ('limitations' in modal) body.push(...limitationsElements(host, modal))

  if ('question' in modal) {
    const asked = watermarkUnlockElements(host, modal)
    watermarkUnlockEntry = asked.watermarkUnlockEntry
    body.push(...asked.elements)
  }

  if ('addressHint' in modal) {
    const asked = relayDialogElements(host, modal)
    relayAddressEntry = asked.relayAddressEntry
    body.push(...asked.elements)
  }

  drawn.replaceChildren(header, ...(isCloseOnlyTitled(modal) ? [closeOnlyTitledBody(host, body)] : body))
  return { element: drawn, watermarkUnlockEntry, relayAddressEntry, helpColumns }
}

type DifferenceReview = Extract<OpenModal, { readonly surface: 'Difference Review Dialog' }>

// Spec: IMPS-2381
/** @purity non-pure */
function differenceReviewDrawn(
  host: Document,
  modal: DifferenceReview,
  drawn: HTMLElement,
  header: HTMLElement,
  anchors: Map<string, HTMLElement>,
): DrawnModal {
  const buttons = made(host, 'div', STYLE.reviewButtons)
  for (const item of modal.commands) {
    const entry = anchoredEntry(host, item, anchors)
    entry.setAttribute('style', entry.getAttribute('style') + STYLE.reviewButton)
    const label = made(host, 'span', '')
    label.textContent = item.label
    entry.append(label)
    buttons.append(entry)
  }
  const broken = modal.brokenSpots
  const introduction = made(host, 'div', STYLE.reviewIntroduction)
  const notes = broken === null
    ? separateNoteElements(host, modal.separateNote)
    : reasonLines(host, broken.text, broken.nextStep, [])
  if (broken && broken.cutNextStep !== '') notes.push(...reasonLines(host, '', broken.cutNextStep, []).slice(1))
  introduction.append(header, ...notes, buttons)
  const list = made(host, 'div', STYLE.reviewList + (broken === null ? STYLE.reviewColumns : ''))
  list.setAttribute(REVIEW_LIST_ATTRIBUTE, 'true')
  list.setAttribute('aria-label', modal.heading)
  list.setAttribute('role', 'region')
  if (broken === null) list.append(...mergeCandidateElements(host, modal))
  list.append(...unreadColumnElements(host, modal))
  drawn.append(introduction, list)
  return { element: drawn, watermarkUnlockEntry: null, relayAddressEntry: null, helpColumns: null }
}

// Spec: IMPS-901
/** @purity non-pure */
function mergeCandidateElements(host: Document, modal: DifferenceReview): HTMLElement[] {
  const headings = made(host, 'div', STYLE.reviewRow + STYLE.reviewHeadings)
  headings.setAttribute(REVIEW_COLUMN_HEADINGS_ATTRIBUTE, 'true')
  const currentHeading = made(host, 'span', '')
  currentHeading.textContent = modal.currentDocumentColumn
  const incomingHeading = made(host, 'span', '')
  incomingHeading.textContent = modal.openedFileColumn
  headings.append(made(host, 'span', ''), currentHeading, incomingHeading)
  const lines: HTMLElement[] = [headings]
  for (const candidate of modal.candidates) {
    const line = made(host, 'div', STYLE.reviewRow)
    line.setAttribute('data-uid', String(candidate.currentUid))
    line.setAttribute('data-incoming-uid', String(candidate.incomingUid))
    const uid = made(host, 'span', STYLE.reviewUid)
    uid.textContent =
      candidate.currentUid === candidate.incomingUid
        ? String(candidate.currentUid)
        : `${candidate.currentUid} / ${candidate.incomingUid}`
    const current = made(host, 'span', '')
    current.setAttribute('data-side', 'current')
    current.setAttribute('data-unnamed', String(candidate.currentName === null))
    current.textContent = candidate.currentName ?? ''
    const incoming = made(host, 'span', '')
    incoming.setAttribute('data-side', 'incoming')
    incoming.setAttribute('data-unnamed', String(candidate.incomingName === null))
    incoming.textContent = candidate.incomingName ?? ''
    line.append(uid, current, incoming)
    lines.push(line, ...originMatchNoteElements(host, candidate.originMatchNote ?? ''))
  }
  return lines
}

// Spec: FR-382, IMPS-2014
// Why: a heading with nothing under it is not drawn.
/** @purity non-pure */
function unreadColumnElements(host: Document, modal: DifferenceReview): HTMLElement[] {
  const broken = modal.brokenSpots
  if (broken === null) return columnLines(host, modal.unreadColumns)
  const lines: HTMLElement[] = []
  if (modal.unreadColumns.length > 0) lines.push(headingLine(host, broken.columnsHeading), ...columnLines(host, modal.unreadColumns))
  if (broken.leftOutTaskNames.length > 0) {
    lines.push(headingLine(host, broken.tasksHeading), ...reasonLines(host, '', '', broken.leftOutTaskNames).slice(1))
  }
  if (broken.cutTextLines.length > 0) {
    lines.push(headingLine(host, broken.cutTextsHeading), ...reasonLines(host, '', '', broken.cutTextLines).slice(1))
  }
  if (broken.leftOutHyperlinkUrlLines.length > 0) {
    lines.push(headingLine(host, broken.leftOutHyperlinkUrlsHeading), ...reasonLines(host, '', '', broken.leftOutHyperlinkUrlLines).slice(1))
  }
  return lines
}

/** @purity non-pure */
function headingLine(host: Document, text: string): HTMLElement {
  const line = made(host, 'div', STYLE.fieldName)
  line.setAttribute('data-broken-spots-heading', 'true')
  line.textContent = text
  return line
}

/** @purity non-pure */
function columnLines(host: Document, columns: readonly string[]): HTMLElement[] {
  const lines: HTMLElement[] = []
  for (const column of columns) {
    const line = made(host, 'div', 'grid-column:1/-1;')
    line.setAttribute('data-unread-column', column)
    const name = made(host, 'span', STYLE.fieldName)
    name.textContent = column
    line.append(name)
    lines.push(line)
  }
  return lines
}

// Spec: WM-7, IMPS-2104
/** @purity non-pure */
function watermarkUnlockElements(
  host: Document,
  modal: Extract<OpenModal, { readonly surface: 'Watermark Unlock' }>,
): { readonly elements: readonly HTMLElement[]; readonly watermarkUnlockEntry: TextEntryControl } {
  const question = headMarkedLineElement(host, modal, modal.question)

  // Why: type=password, not a painted mask, which would leave the characters in the DOM.
  const answerEntry = host.createElement('input')
  answerEntry.setAttribute('type', 'password')
  answerEntry.setAttribute('style', STYLE.watermarkUnlockEntry)
  answerEntry.setAttribute('aria-label', modal.question)
  answerEntry.setAttribute(WATERMARK_UNLOCK_ENTRY_ATTRIBUTE, 'true')

  const answers = confirmationAnswersElement(host, modal.answers)
  return { elements: [question, answerEntry, answers], watermarkUnlockEntry: answerEntry }
}

// Spec: AG-14
/** @purity non-pure */
function relayDialogElements(
  host: Document,
  modal: Extract<OpenModal, { readonly surface: 'GoodRelax Scheduler Relay Dialog' }>,
): { readonly elements: readonly HTMLElement[]; readonly relayAddressEntry: TextEntryControl } {
  const label = made(host, 'div', '')
  label.textContent = modal.addressLabel

  // Why: type=text, not password: the person checks the pasted address by eye (AG-14 (2)).
  const addressEntry = host.createElement('input')
  addressEntry.setAttribute('type', 'text')
  addressEntry.setAttribute('style', STYLE.watermarkUnlockEntry)
  addressEntry.setAttribute('aria-label', modal.addressLabel)
  addressEntry.setAttribute('spellcheck', 'false')
  addressEntry.setAttribute('autocomplete', 'off')
  addressEntry.setAttribute(RELAY_ADDRESS_ENTRY_ATTRIBUTE, 'true')
  addressEntry.value = modal.address

  const hint = made(host, 'div', '')
  hint.textContent = modal.addressHint

  const answers = confirmationAnswersElement(host, modal.answers)
  return { elements: [label, addressEntry, hint, answers], relayAddressEntry: addressEntry }
}

// Spec: OP-24, IMPS-1033
/** @purity non-pure */
function limitationsElements(
  host: Document,
  modal: Extract<OpenModal, { readonly limitations: readonly string[] }>,
): readonly HTMLElement[] {
  const list = made(host, 'ul', '')
  for (const line of modal.limitations) {
    const item = made(host, 'li', '')
    item.textContent = line
    list.append(item)
  }
  return [list, confirmationAnswersElement(host, modal.answers)]
}

// Why: the answers are read off OpenModal, so no type outside table T-064 crosses the folder (check 26b).
/** @purity non-pure */
function confirmationAnswersElement(host: Document, answers: Extract<OpenModal, { readonly surface: 'Watermark Unlock' }>['answers']): HTMLElement {
  const row = made(host, 'div', STYLE.confirmationAnswers)
  for (const answer of answers) row.append(confirmationAnswerElement(host, answer))
  return row
}

/** @purity pure */
function modalFrameStyle(modal: OpenModal): string {
  if ('candidates' in modal) return STYLE.differenceReview
  if ('entries' in modal) return helpWindowStyle(helpPlacedOf(modal))
  return isCloseOnlyTitled(modal) ? closeOnlyTitledFrameStyle(modal) : STYLE.modal
}

/** @purity non-pure */
function closeOnlyTitledBody(host: Document, body: readonly HTMLElement[]): HTMLElement {
  const box = made(host, 'div', 'flex:1 1 auto;min-height:0;overflow:auto;padding:1em;')
  box.replaceChildren(...body)
  return box
}

// Spec: IMPS-1087
// Why: the rule goes on the top row under the body: the version line when the page stamps one, else the row of three.
/** @purity pure */
function helpLegalStyle(isRuled: boolean): string {
  const gap = NOT_STORED_HELP_SIZES['S-457']
  const rule = isRuled
    ? `border-top:${NOT_STORED_HELP_SIZES['S-437']}px solid ${PAINT.rule};margin-top:${gap}em;padding-top:${gap}em;`
    : ''
  return `${STYLE.helpLegal}${rule}display:flow-root;`
}

// Why: floats, so the folded text's summary shares their line (JDG-1391) and the opened text spans the box.
/** @purity pure */
function helpLegalLeadStyle(): string {
  return `float:left;margin-right:${NOT_STORED_HELP_SIZES['S-436']}em;`
}

// Spec: IMPS-2011
// Why: the two values float as the row of three does, so both lines keep the same gap between their parts.
/** @purity non-pure */
function helpVersionLines(host: Document, modal: HelpWindow): readonly HTMLElement[] {
  const values = [modal.helpLegal.buildVersion ?? '', modal.helpLegal.schemaVersion ?? '']
  if (values[0] === '') return []
  const line = made(host, 'div', helpLegalStyle(true))
  for (const value of values.filter((one) => one !== '')) {
    const part = made(host, 'div', helpLegalLeadStyle())
    part.textContent = value
    line.append(part)
  }
  return [line]
}

// Spec: IMPS-1085, IMPS-1086, IMPS-1088, IMPS-1091, IMPS-1089, IMPS-2011
/** @purity non-pure */
function helpLegalElement(host: Document, modal: HelpWindow): { readonly legal: readonly HTMLElement[]; readonly fullText: HTMLElement } {
  const versions = helpVersionLines(host, modal)
  const legal = made(host, 'div', helpLegalStyle(versions.length === 0))
  const copyright = made(host, 'div', helpLegalLeadStyle())
  copyright.append(linkElement(host, NOT_STORED_HELP_SIZES['S-459'], modal.copyrightNotice, STYLE.helpLink))
  const licensedUnder = made(host, 'div', helpLegalLeadStyle())
  licensedUnder.textContent = modal.helpLegal.licensedUnder
  const fullText = made(host, 'details', '')
  const summary = made(host, 'summary', STYLE.helpLegalSummary)
  summary.textContent = modal.helpLegal.fullText
  keepFromInput(summary)
  fullText.append(summary)
  for (const text of [modal.licenseText, ...modal.attributions]) {
    const line = made(host, 'p', STYLE.helpLegalText)
    line.textContent = text
    fullText.append(line)
  }
  legal.append(copyright, licensedUnder, fullText)
  return { legal: [...versions, legal], fullText }
}

// Spec: IMPS-1086
/** @purity non-pure */
function helpBodyElement(host: Document, modal: HelpWindow): HelpColumnsDrawn {
  const body = made(host, 'div', helpBodyStyle())
  const columns = helpColumnsElement(host, modal.entries, openedHelpBodyWidthPx(modal, 0), modal, modal.blockNotes)
  const { legal, fullText } = helpLegalElement(host, modal)
  body.append(columns, ...legal)
  return { body, columns, fullText }
}

// Spec: FR-096, S-517, OP-16, IMPS-1040, IMPS-1041, IMPS-1042
/** @purity pure */
function formatChoicesStyle(): string {
  return `${STYLE.formatChoices}row-gap:${NOT_STORED_EXPORT_CHOOSER_SIZES['S-517']}em;`
}

// Spec: IMPS-1038
/** @purity non-pure */
function exportFormatChoicesElement(host: Document, modal: ExportChooser): HTMLElement {
  const choices = made(host, 'div', formatChoicesStyle())
  for (const format of modal.formats) {
    const choice = made(host, 'button', entryStyle())
    choice.setAttribute('type', 'button')
    // Provisional: OPQ-8
    choice.setAttribute('data-format', format.row)
    const shown = `${format.name} ${format.extension}`
    choice.setAttribute('aria-label', shown)
    choice.textContent = shown
    choices.append(choice)
  }
  return choices
}

// Spec: FR-096, IX-12, IMPS-1046
/** @purity non-pure */
function exportChooserBodyElements(host: Document, modal: ExportChooser): readonly HTMLElement[] {
  const choices = exportFormatChoicesElement(host, modal)
  if (modal.fitSpanLine === null) return [choices]
  const line = made(host, 'div', STYLE.field)
  line.textContent = modal.fitSpanLine
  return [choices, line]
}

// Spec: OP-16, AM-8, HS-3, IMPS-1121
/** @purity non-pure */
function openChooserRows(host: Document, modal: OpenChooser, anchors: Map<string, HTMLElement>): readonly HTMLElement[] {
  const rows: HTMLElement[] = []
  const read = modal.incomingFile
  if (read !== null && read.fileName !== null) {
    const file = made(host, 'div', STYLE.field)
    file.textContent = `${modal.fileWord}: ${read.fileName} (${spelledFileSize(read.byteLength)})`
    rows.push(file)
  }
  if (read !== null) {
    const title = made(host, 'div', STYLE.field)
    title.textContent = `${modal.documentTitleWord}: ${read.documentTitle}`
    rows.push(title)
  }
  for (const choice of modal.choices) rows.push(openChooserLine(host, choice.entry.icon, anchoredEntry(host, choice.entry, anchors), choice.hint))
  // Why: a second IC-52, not anchored, so the tooltip and the anchor stay with the heading row's (OP-16, FR-029).
  const cancel = made(host, 'button', entryStyle())
  cancel.setAttribute('type', 'button')
  cancel.setAttribute('data-icon', CLOSE_SURFACE_ENTRY)
  cancel.setAttribute('aria-label', modal.cancelWord)
  fillEntry(host, cancel, CLOSE_SURFACE_ENTRY)
  rows.push(openChooserLine(host, CLOSE_SURFACE_ENTRY, cancel, modal.cancelWord))
  return rows
}

/** @purity non-pure */
function openChooserLine(host: Document, icon: string, entry: HTMLElement, words: string): HTMLElement {
  const line = made(host, 'div', STYLE.field + STYLE.pressableRow)
  line.setAttribute(ROW_ENTRY_ATTRIBUTE, icon)
  const said = made(host, 'span', '')
  said.textContent = words
  line.append(entry, said)
  return line
}

type ImportReport = Extract<OpenModal, { readonly droppedTaskNames: readonly (string | null)[] }>

// Spec: IMPS-2104
// Why: a reason's line on the Import Report Dialog carries its mark; the broken spots heading of U-61 is no reason and has none.
/** @purity non-pure */
function reasonLines(
  host: Document,
  text: string,
  nextStep: string,
  taskNames: readonly (string | null)[],
  marked: HeadMarked | null = null,
): HTMLElement[] {
  const said = marked === null ? made(host, 'div', '') : headMarkedLineElement(host, marked, text)
  if (marked === null) said.textContent = text
  const lines: HTMLElement[] = [said]
  if (nextStep !== '') {
    const step = made(host, 'div', STYLE.reportNextStep)
    step.textContent = nextStep
    lines.push(step)
  }
  for (const name of taskNames) {
    const line = made(host, 'div', STYLE.confirmationItem)
    line.setAttribute('data-unnamed', String(name === null))
    line.textContent = name ?? ''
    lines.push(line)
  }
  return lines
}

// Spec: MG-3, U-61
/** @purity non-pure */
function originMatchNoteElements(host: Document, note: string): HTMLElement[] {
  if (note === '') return []
  const said = made(host, 'div', STYLE.reportNextStep + 'grid-column:1/-1;')
  said.setAttribute(ORIGIN_MATCH_NOTE_ATTRIBUTE, 'true')
  said.textContent = note
  return [said]
}

// Spec: MG-10, U-61
/** @purity non-pure */
function separateNoteElements(host: Document, note: string): HTMLElement[] {
  if (note === '') return []
  const said = made(host, 'div', STYLE.reportNextStep)
  said.setAttribute(SEPARATE_NOTE_ATTRIBUTE, 'true')
  said.textContent = note
  return [said]
}

// Spec: IMPS-1133, IMPS-2104
/** @purity non-pure */
function reportLineElements(host: Document, line: ImportReport['reportLines'][number]): HTMLElement[] {
  if (line.count === null) return reasonLines(host, line.text, line.nextStep, line.names, line)
  const row = made(host, 'div', STYLE.reportCountLine)
  row.setAttribute(REPORT_REASON_ATTRIBUTE, line.reason)
  const parts = [String(line.count), line.nextStep].filter((part) => part !== '')
  row.replaceChildren(headMarkedLineElement(host, line, line.text), ...parts.map(/** @purity non-pure */ (part) => {
    const span = made(host, 'span', '')
    span.textContent = part
    return span
  }))
  return [row]
}

// Spec: U-62, FR-023, FR-076, MG-14
// Why: RS-50 stays when the reading reported nothing, as before the count lines.
/** @purity non-pure */
function importReportElements(host: Document, modal: ImportReport): readonly HTMLElement[] {
  const lines: HTMLElement[] = modal.reportLines.length === 0
    ? reasonLines(host, modal.text, modal.nextStep, [], modal)
    : modal.reportLines.flatMap((one) => reportLineElements(host, one))
  const names = made(host, 'div', STYLE.confirmationNames)
  names.replaceChildren(...lines)

  const dismiss = dismissButtonElement(host, modal.dismissText, IMPORT_REPORT_DISMISS_ATTRIBUTE, 'true')
  const wayOut = made(host, 'div', STYLE.confirmationAnswers)
  wayOut.replaceChildren(dismiss)
  return [names, wayOut]
}

// Spec: FR-036, T-335, IF-9, S-455
/** @purity non-pure */
export function helpWindowPainter(host: Document, helpLayer: HTMLElement) {
  let placed: PlacedWindow | null = null
  let drawn: HTMLElement | null = null
  let shownHelp: HelpWindow | null = null
  let isFullTextOpen = false

  /** @purity non-pure */
  function restyle(): void {
    placed = shownHelp === null ? null : helpPlacedOf(shownHelp, isFullTextOpen)
    if (drawn !== null && placed !== null) drawn.setAttribute('style', helpWindowStyle(placed))
  }

  // Trap: a rebuilt body (language, restore) draws the fold shut; carry the open state across.
  /** @purity non-pure */
  function followFullText(fullText: HTMLElement): void {
    if (isFullTextOpen) fullText.setAttribute('open', '')
    fullText.addEventListener('toggle', /** @purity non-pure */ () => {
      isFullTextOpen = fullText.hasAttribute('open')
      restyle()
    })
  }

  // Spec: IMPS-1094
  /** @purity non-pure */
  function draw(help: OpenModal | null, isContentChanged: boolean, anchors: () => Map<string, HTMLElement>): void {
    shownHelp = help !== null && 'entries' in help ? help : null
    if (shownHelp === null) isFullTextOpen = false
    if (isContentChanged) {
      const built = help === null ? null : modalElement(host, help, anchors())
      drawn = built === null ? null : built.element
      helpLayer.replaceChildren(...(drawn === null ? [] : [drawn]))
      if (built !== null && shownHelp !== null) fitHelpColumnFloor(built.helpColumns, shownHelp)
      if (built?.helpColumns) followFullText(built.helpColumns.fullText)
    }
    restyle()
  }

  return {
    draw,
    answerAt: (asked: PointAsked): ScreenPart | null => windowPartAt(drawn, placed, asked, windowPartOf(HELP_SURFACE)),
  }
}
