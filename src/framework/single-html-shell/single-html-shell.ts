// File: SingleHtmlShell: the page entry and the boot of table T-077; the only unit that touches the host.
// @unit      UF-47   (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure
// @publishes table T-064 row PI-25

import { chooseStartupDocument } from '../../use-case/choose-startup-document/choose-startup-document'
import { NOT_STORED_SCROLLBAR_SIZES, watchScrollbarProbe } from './frame-loop'
import { SETTINGS_CONSTANTS, type DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import type {
  CommentBox,
  HighlightBox,
  LeaderTarget,
  ScheduleData,
  Task,
  TaskGroup,
} from '../../entity/document-model/schedule/schedule'
import { browserClipboard } from '../browser-clipboard/browser-clipboard'
import { canvasRasterizer } from '../canvas-rasterizer/canvas-rasterizer'
import type { Document } from '../../entity/document-model/document/document'
import type { WindowName } from '../../entity/document-model/screen-state/screen-state'
import { installAgentApi } from '../../adapter/agent-api-endpoint/agent-api-endpoint'
import {
  documentFromEmbeddedHtml,
  documentFromJson,
  startupChoiceAsRead,
  type AppShellSource,
} from '../../adapter/document-codec/document-codec'
import {
  UNTITLED_DOCUMENT_TITLE,
  type DisplayLanguage,
  type OffsetDateValueTold,
  type ScreenSurface,
  type SearchFilterChange,
} from '../../adapter/screen-renderer/screen-renderer'
import { domInputSource, escapeKeyLockOf, type EscapeKeyLock } from '../dom-input-source/dom-input-source'
import {
  domScreenSurface,
  pageGroundStyle,
  showPointerShapeOver,
  type ScreenTheme,
} from '../dom-screen-surface/dom-screen-surface'
import { domSvgSurface } from '../dom-svg-surface/dom-svg-surface'
import { themeHueDegreesOf } from '../../adapter/svg-renderer/svg-renderer'
import {
  fileSystemAccessFileStore,
  type DropEvent,
  type DropSurface,
  type FileSystemAccessEnvironment,
  type OpenFilePicker,
  type SaveFilePicker,
} from '../file-system-access-file-store/file-system-access-file-store'
import {
  frameLoop,
  startedDocumentOf,
  startupDisplayLanguage,
  startupThemePreference,
  FOCUS_ON_DOCUMENT_BODY,
  type FrameEnvironment,
  type FrameLoop,
  type FullScreenHost,
  type PointerShape,
  type ShowPointerShape,
} from './frame-loop'
import { readLocalMoment, readSystemStandardTimeZone } from './clock-readers'
import {
  noWorkingWeekdayReason,
  noticeCountsOfImportRefusals,
  type StartupNoticeReason,
} from '../../use-case/advance-screen-session/advance-screen-session'
import { hasNoWorkingWeekday } from '../../use-case/validate-imported-document/validate-imported-document'
import { convertedAsOpened } from './document-open-flow'
import {
  EMBEDDED_DOCUMENT_ELEMENT_ID,
  GREATEST_KNOWN_SCHEMA_VERSION,
  pageBuiltAt,
  readPageBuiltAt,
  STARTUP_TEMPLATE_ELEMENT_ID,
} from './document-file-flow'
import emptyDocumentRoot from './empty-document.json'
import { agentApiRelayLinkOf, wireAgentApiRelayLink } from './agent-api-relay-link'

const SCHEDULE_CANVAS_ROLE = 'Schedule Canvas'

const AT_WINDOW_ORIGIN = 'position:fixed;left:0;top:0;right:0;bottom:0;'

const SCROLLBAR_PROBE_PX = 100

// Why: taken once at boot: fetch(location.href) fails on file:// (LM-14), and the live DOM carries the drawn screen.
let deliveredAppShellHtml: string | null = null

/** @purity semi-pure-mutable */
function readDeliveredHtml(): string {
  const prologue = document.doctype === null ? '' : `<!DOCTYPE ${document.doctype.name}>\n`
  return `${prologue}${document.documentElement.outerHTML}\n`
}

// Trap: the two attributes dom-screen-surface.ts draws; a field answers its T-016 row, an entrance
// its T-109 row, and nothing of the value is read, so no document contents reach the record.
const FOCUS_ROW_ATTRIBUTES: readonly string[] = ['data-field-row', 'data-icon']

type WindowReaders = Parameters<NonNullable<Parameters<typeof domScreenSurface>[0]['holdWindowReaders']>>[0]

// Spec: SV-7, SV-14, IF-9
/** @purity pure */
function windowReadersOf(read: () => WindowReaders | null) {
  return {
    /** @purity semi-pure-mutable */
    readFocusedWindow: (): WindowName | null => read()?.readFocusedWindow() ?? null,
    /** @purity semi-pure-mutable */
    isFocusInPropertiesPanel: (): boolean => read()?.isFocusInPropertiesPanel() === true,
    /** @purity non-pure */
    takeSearchFilterChanges: (): readonly SearchFilterChange[] => read()?.takeFilterChanges() ?? [],
    /** @purity non-pure */
    takeDelayDiagnosticsReportInput: () => read()?.takeReportInput() ?? { word: null, changes: [] },
    /** @purity non-pure */
    takeResourceListInput: () => read()?.takeResourceListInput() ?? { word: null, changes: [] },
    /** @purity non-pure */
    noteTextEntryFocus: (): boolean => read()?.noteTextEntryFocus() === true,
    /** @purity non-pure */
    takeBackTextEntry: (): boolean => read()?.takeBackTextEntry() === true,
    /** @purity semi-pure-mutable */
    readPastedRelayAddress: (): string => read()?.readPastedRelayAddress() ?? '',
    // Spec: IMPS-2055, IMPS-2061
    /** @purity non-pure */
    atNextPaint: (paintRead: () => (() => void) | void): void => {
      const readers = read()
      if (readers === null) paintRead()?.()
      else readers.atNextPaint(paintRead)
    },
  }
}

// Spec: AG-12, QN-18
/** @purity non-pure */
function openInNewTab(address: string): void {
  window.open(address, '_blank', 'noopener,noreferrer')
}

/** @purity semi-pure-mutable */
function focusPositionOfPage(): string {
  const focused = document.activeElement
  if (focused === null) return FOCUS_ON_DOCUMENT_BODY
  for (const attribute of FOCUS_ROW_ATTRIBUTES) {
    const row = focused.getAttribute(attribute)
    if (row !== null && row !== '') return row
  }
  return FOCUS_ON_DOCUMENT_BODY
}

// Spec: IMPS-814
/** @purity semi-pure-mutable */
function isPageFullScreen(): boolean {
  // Trap: undefined, not null, where the Fullscreen API is absent; that must read as not full screen.
  return (document.fullscreenElement ?? null) !== null
}

// Spec: FT-6, FT-1, CV-9, OP-2
// Why: Space presses a button on the key's release, so its click and change arrive after the frame keydown asked.
/** @purity non-pure */
function watchPageHappenings(loopOf: () => FrameLoop | null): void {
  document.addEventListener('fullscreenchange', /** @purity non-pure */ () => {
    if (!isPageFullScreen()) pageEscapeKeyLock().unlock()
    loopOf()?.fullScreenChanged(isPageFullScreen())
  })
  window.addEventListener('keyup', () => loopOf()?.pressContinued())
  window.addEventListener('change', /** @purity non-pure */ (event) => {
    if (isHostPickerValue(event.target)) loopOf()?.pressContinued()
  })
  watchFileDrags(loopOf)
}

// Spec: OP-17, OP-2, FT-1
// Trap: dragenter and dragleave fire again on every element a drag crosses, so only the depth falling to 0 is leaving the window.
/** @purity non-pure */
function watchFileDrags(loopOf: () => FrameLoop | null): void {
  let depth = 0
  window.addEventListener('dragenter', /** @purity non-pure */ (event) => {
    if (!isFileDrop(event)) return
    depth += 1
    if (depth === 1) loopOf()?.fileDragMoved(true)
  })
  window.addEventListener('dragleave', /** @purity non-pure */ (event) => {
    if (!isFileDrop(event) || depth === 0) return
    depth -= 1
    if (depth === 0) loopOf()?.fileDragMoved(false)
  })
  window.addEventListener('drop', /** @purity non-pure */ (event) => {
    if (!isFileDrop(event)) return
    depth = 0
    loopOf()?.fileDragMoved(false)
    loopOf()?.fileDropped()
  })
}

// Why: bubble phase, so the file store's capture listener has already held the file and stopped navigation.
/** @purity pure */
function isFileDrop(event: DragEvent): boolean {
  return event.dataTransfer?.types.includes('Files') === true
}

const HOST_PICKER_INPUT_TYPES: ReadonlySet<string> = new Set(['color', 'date', 'datetime-local', 'select-one'])

// Spec: FT-1, TX-3
// Why: a value chosen in the host's own picker window (a select's list too) arrives with no pointer or key event of the page.
/** @purity pure */
function isHostPickerValue(target: EventTarget | null): boolean {
  const type = (target as { readonly type?: unknown } | null)?.type
  return typeof type === 'string' && HOST_PICKER_INPUT_TYPES.has(type)
}

/** @purity non-pure */
function askFullScreenOf(call: (() => Promise<void> | undefined) | undefined): Promise<void> {
  if (typeof call !== 'function') return Promise.reject(new Error('the Fullscreen API is absent'))
  try {
    return Promise.resolve(call())
  } catch (error) {
    return Promise.reject(error)
  }
}

/** @purity semi-pure-mutable */
function pageEscapeKeyLock(): EscapeKeyLock {
  return escapeKeyLockOf((navigator as { readonly keyboard?: unknown }).keyboard)
}

// Spec: IMPS-813, IMPS-816
/** @purity non-pure */
function pageFullScreenHost(): FullScreenHost {
  const root = document.documentElement
  return {
    isFullScreen: isPageFullScreen,
    /** @purity non-pure */
    // Trap: the lock is asked before requestFullscreen, which spends the press's user activation.
    requestFullScreen: () => {
      const escapeKey = pageEscapeKeyLock()
      escapeKey.lock()
      return askFullScreenOf(root.requestFullscreen?.bind(root)).catch(/** @purity non-pure */ (error: unknown) => {
        escapeKey.unlock()
        throw error
      })
    },
    /** @purity non-pure */
    exitFullScreen: () => askFullScreenOf(document.exitFullscreen?.bind(document)),
  }
}

/** @purity semi-pure-mutable */
function appShellSource(): AppShellSource {
  return {
    /** @purity semi-pure-mutable */
    async readAppShell() {
      const delivered = deliveredAppShellHtml
      if (delivered === null || delivered === '') {
        return { ok: false, what: 'the application was not read before the screen was built' }
      }
      return {
        ok: true,
        appShell: {
          html: delivered,
          embeddedDocumentElementId: EMBEDDED_DOCUMENT_ELEMENT_ID,
          omittedElementIds: [STARTUP_TEMPLATE_ELEMENT_ID],
        },
      }
    },
  }
}

const AGENT_API_IDENTIFIER = 'grSchedulerAgentApi'


// Spec: ED-2, LM-16
// Why: the writer of a caller that gave no name; the stamp's Editor needs a name for an agent (JDG-4245).
const UNNAMED_AGENT_WRITER = 'agent'


/** @purity pure */
function shippedDocumentOf(read: ReturnType<typeof documentFromJson>, what: string): Document {
  if (!read.ok) {
    throw new Error(`${what} is not a GRS JSON document: ` + read.faults.map((one) => `${one.at} ${one.what}`).join('; '))
  }
  return read.document
}

/** @purity pure */
function renewedIdsOf(document: Document): readonly string[] {
  const schedule = document.scheduleData
  return [
    ...(schedule.taskGroups ?? []).map((taskGroup) => taskGroup.id),
    ...(schedule.highlightBoxes ?? []).map((highlightBox) => highlightBox.id),
    ...(schedule.commentBoxes ?? []).map((commentBox) => commentBox.id),
  ]
}

type IdRenewal = (id: string) => string

/** @purity pure */
function taskGroupWithIdsRenewed(taskGroup: TaskGroup, renewed: IdRenewal): TaskGroup {
  const parentId = taskGroup.parentTaskGroupId
  return { ...taskGroup, id: renewed(taskGroup.id), ...(parentId === undefined ? {} : { parentTaskGroupId: renewed(parentId) }) }
}

/** @purity pure */
function taskWithIdsRenewed(task: Task, renewed: IdRenewal): Task {
  return { ...task, grs: { ...task.grs, taskGroupId: renewed(task.grs.taskGroupId) } }
}

/** @purity pure */
function highlightBoxWithIdsRenewed(highlightBox: HighlightBox, renewed: IdRenewal): HighlightBox {
  return {
    ...highlightBox,
    id: renewed(highlightBox.id),
    firstTaskGroupId: renewed(highlightBox.firstTaskGroupId),
    lastTaskGroupId: renewed(highlightBox.lastTaskGroupId),
  }
}

/** @purity pure */
function leaderTargetWithIdsRenewed(target: LeaderTarget, renewed: IdRenewal): LeaderTarget {
  if (target.type === 'freePoint') return { ...target, taskGroupId: renewed(target.taskGroupId) }
  if (target.type === 'highlightBox') return { ...target, highlightBoxId: renewed(target.highlightBoxId) }
  return target
}

/** @purity pure */
function commentBoxWithIdsRenewed(commentBox: CommentBox, renewed: IdRenewal): CommentBox {
  return { ...commentBox, id: renewed(commentBox.id), leaderTarget: leaderTargetWithIdsRenewed(commentBox.leaderTarget, renewed) }
}

/** @purity pure */
function settingsWithIdsRenewed(settings: DocumentSettings, renewed: IdRenewal): DocumentSettings {
  const pinned = settings.pinnedTaskGroupIds
  const place = settings.scrollPosition
  return {
    ...settings,
    ...(pinned === undefined ? {} : { pinnedTaskGroupIds: pinned.map(renewed) }),
    ...(place?.type === 'fixed' ? { scrollPosition: { ...place, topEdgeTaskGroupId: renewed(place.topEdgeTaskGroupId) } } : {}),
  }
}

/** @purity pure */
function scheduleWithIdsRenewed(schedule: ScheduleData, renewed: IdRenewal): ScheduleData {
  const { tasks, taskGroups, highlightBoxes, commentBoxes } = schedule
  return {
    ...schedule,
    ...(tasks === undefined ? {} : { tasks: tasks.map((task) => taskWithIdsRenewed(task, renewed)) }),
    ...(taskGroups === undefined ? {} : { taskGroups: taskGroups.map((one) => taskGroupWithIdsRenewed(one, renewed)) }),
    ...(highlightBoxes === undefined ? {} : { highlightBoxes: highlightBoxes.map((one) => highlightBoxWithIdsRenewed(one, renewed)) }),
    ...(commentBoxes === undefined ? {} : { commentBoxes: commentBoxes.map((one) => commentBoxWithIdsRenewed(one, renewed)) }),
  }
}

// Spec: IMPS-2107, FR-027, FR-023, MG-12
// Why: the eight values that point at a renewed id take the same new value, so FR-023 still passes;
// an id the map does not hold is kept as written.
/** @purity pure */
function documentWithIdsRenewed(document: Document, newIdByOldId: ReadonlyMap<string, string>): Document {
  const renewed: IdRenewal = (id) => newIdByOldId.get(id) ?? id
  const settings = document.documentSettings
  return {
    ...document,
    ...(settings === undefined ? {} : { documentSettings: settingsWithIdsRenewed(settings, renewed) }),
    scheduleData: scheduleWithIdsRenewed(document.scheduleData, renewed),
  }
}

// Spec: BT-4, FR-027, FR-023, IMPS-1019, IMPS-1022, IMPS-2107
// Why: null where the page carries no template container, as an exported .html does.
/** @purity semi-pure-mutable */
function startupTemplateDocument(readNewId: () => string): Document | null {
  // Trap: pass the version although it always answers known; omitting it reports notCompared.
  const read = documentFromEmbeddedHtml(
    deliveredAppShellHtml ?? '',
    [STARTUP_TEMPLATE_ELEMENT_ID],
    GREATEST_KNOWN_SCHEMA_VERSION,
  )
  if (!read.ok && read.reason === 'entryCountNotOne' && read.entryCount === 0) return null
  if (!read.ok && read.reason === 'entryCountNotOne') throw new Error('the page carries the startup template twice')
  const shipped = shippedDocumentOf(read, 'the startup template the page carries')
  const newIdByOldId = new Map(renewedIdsOf(shipped).map((id) => [id, readNewId()] as const))
  return documentWithIdsRenewed(shipped, newIdByOldId)
}

// Spec: FR-095, T-342, BK-4, BK-1, BK-3, BK-5
/** @purity semi-pure-mutable */
function emptyDocument(): Document {
  const read = shippedDocumentOf(
    documentFromJson(JSON.stringify(emptyDocumentRoot), GREATEST_KNOWN_SCHEMA_VERSION),
    'the bundled empty document',
  )
  return startedDocumentOf(read, readLocalMoment(), readSystemStandardTimeZone())
}

interface ShippedDocuments {
  readonly template: Document
  readonly isTemplateShipped: boolean
  readonly startingAfresh: Document
}

/** @purity pure */
function isStartedFromTemplate(row: StartupRow, shipped: ShippedDocuments): boolean {
  return row === 'BT-4' && shipped.isTemplateShipped
}

// Spec: BT-4, FR-067
// Why: an exported .html carries no template container, so its last startup choice is the empty document.
/** @purity semi-pure-mutable */
function shippedDocuments(): ShippedDocuments {
  const startingAfresh = emptyDocument()
  const shipped = startupTemplateDocument(() => crypto.randomUUID())
  return { template: shipped ?? startingAfresh, isTemplateShipped: shipped !== null, startingAfresh }
}

// Why: the empty document carries no task group; this replacement lands it with the one task group every document holds.
/** @purity non-pure */
function holdWithItsTaskGroup(running: FrameLoop, chosen: Document, shipped: ShippedDocuments): void {
  if (chosen === shipped.startingAfresh) running.holdDocument({ row: 'RD-6', document: chosen })
}

type StartupCandidates = Parameters<typeof chooseStartupDocument>[0]

type StartupRow = ReturnType<typeof chooseStartupDocument>['row']

type EmbeddedCandidate = StartupCandidates['embedded']

type StartupNoticeCode = ReturnType<typeof chooseStartupDocument>['notices'][number]['code']

const STARTUP_NOTICE_REASON: Readonly<Record<StartupNoticeCode, StartupNoticeReason>> = {
  embeddedUnreadable: 'RS-25',
  embeddedEntryCountNotOne: 'RS-67',
  handedUnreadable: 'RS-26',
}

const NEWER_FORMAT_OPENED_REASON: StartupNoticeReason = 'RS-63'

const NEWER_FORMAT_REFUSED_REASON: StartupNoticeReason = 'RS-64'

interface StartupReadings {
  readonly clampedCount: number
  readonly recountedCount: number
  readonly isNewerFormat: boolean
  readonly isRefusedAsNewer: boolean
  readonly converted: { readonly count: number; readonly told: OffsetDateValueTold | null }
}

const NOTHING_READ: StartupReadings = {
  clampedCount: 0, recountedCount: 0, isNewerFormat: false, isRefusedAsNewer: false, converted: { count: 0, told: null },
}

const PERCENT_COMPLETE_RECOUNTED_REASON: StartupNoticeReason = 'RS-52'

const OFFSET_DATES_CONVERTED_REASON: StartupNoticeReason = 'RS-112'

// Spec: FR-360, IMPS-2019
/** @purity pure */
function startupReadingsOf(read: ReturnType<typeof documentFromJson>): StartupReadings {
  if (!read.ok) return { ...NOTHING_READ, isRefusedAsNewer: read.reason === NEWER_FORMAT_REFUSED_REASON }
  return {
    clampedCount: read.clampedCount,
    recountedCount: read.recountedCount,
    isNewerFormat: read.formatVersion === 'newerThanKnown',
    isRefusedAsNewer: false,
    converted: NOTHING_READ.converted,
  }
}

// Spec: IMPS-1007, IMPS-1071
/** @purity pure */
function startupNoticeReasonOf(code: StartupNoticeCode, isRefusedAsNewer: boolean): StartupNoticeReason {
  return code === 'embeddedUnreadable' && isRefusedAsNewer ? NEWER_FORMAT_REFUSED_REASON : STARTUP_NOTICE_REASON[code]
}

// Spec: BT-1, FR-088, FR-067
/** @purity semi-pure-mutable */
function embeddedStartupDocument(): StartupReadings & {
  readonly candidate: EmbeddedCandidate
  readonly refusal: StartupNoticeReason | null
} {
  const read = documentFromEmbeddedHtml(
    deliveredAppShellHtml ?? '',
    [EMBEDDED_DOCUMENT_ELEMENT_ID],
    GREATEST_KNOWN_SCHEMA_VERSION,
  )
  if (!read.ok && read.reason === 'entryCountNotOne') {
    const candidate: EmbeddedCandidate =
      read.entryCount === 0 ? { kind: 'none' } : { kind: 'entryCountNotOne', entryCount: read.entryCount }
    return { candidate, refusal: null, ...NOTHING_READ }
  }
  if (!read.ok) return { candidate: { kind: 'unreadable' }, refusal: null, ...startupReadingsOf(read) }
  // Why: the embedded document opens as a file opens, its values converted once to its own time zone (IMPS-2110).
  const converted = convertedAsOpened(read.document)
  const readings = { ...startupReadingsOf(read), converted }
  const refusal = noWorkingWeekdayReason(hasNoWorkingWeekday(converted.document))
  if (refusal !== null) {
    return { candidate: { kind: 'none' }, refusal, ...readings }
  }
  return {
    candidate: {
      kind: 'read',
      document: converted.document,
    },
    refusal: null,
    ...readings,
  }
}

// Spec: IMPS-1759, IMPS-2084, NC-12
/** @purity non-pure */
function watchedScrollbarThickness(onThickness: () => void): () => number {
  const probe = document.createElement('div')
  probe.setAttribute(
    'style',
    `position:fixed;visibility:hidden;overflow:scroll;border:0;padding:0;` +
      `width:${SCROLLBAR_PROBE_PX}px;height:${SCROLLBAR_PROBE_PX}px;`,
  )
  document.body.append(probe)
  return watchScrollbarProbe(probe, SCROLLBAR_PROBE_PX, probe.offsetWidth - probe.clientWidth, NOT_STORED_SCROLLBAR_SIZES['S-205'], onThickness)
}

/** @purity semi-pure-mutable */
function screenLanguage(): DisplayLanguage {
  return startupDisplayLanguage()
}

const DROP_SURFACE: DropSurface = {
  /** @purity non-pure */
  addEventListener(type, listener, options): void {
    window.addEventListener(type, (event) => listener(event as Event & DropEvent), options)
  },
}

// Trap: bind(window): both pickers are window methods that lose their receiver when passed.
/** @purity semi-pure-mutable */
function fileSystemAccessEnvironment(): FileSystemAccessEnvironment {
  const opener: unknown = Reflect.get(window, 'showOpenFilePicker')
  const saver: unknown = Reflect.get(window, 'showSaveFilePicker')
  return {
    openFilePicker:
      typeof opener === 'function' ? (opener as OpenFilePicker).bind(window) : undefined,
    saveFilePicker:
      typeof saver === 'function' ? (saver as SaveFilePicker).bind(window) : undefined,
    dropSurface: DROP_SURFACE,
    startDownload: downloadThroughAnchor,
  }
}

// Spec: FR-068, IO-10, CHN-2
// Trap: the address is revoked a turn later; revoked at once, some browsers drop the download unstarted.
/** @purity non-pure */
function downloadThroughAnchor(fileName: string, bytes: Uint8Array, mediaType: string): void {
  const address = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: mediaType }))
  const anchor = document.createElement('a')
  anchor.href = address
  anchor.download = fileName
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(address), 0)
}

/** @purity semi-pure-mutable */
function environmentOf(
  appHeaderHeight: number,
  scrollbarThickness: number,
  taskGroupControlsHeightPx: number,
  commandPaletteBandPx: { readonly width: number; readonly height: number },
): FrameEnvironment {
  return {
    width: window.innerWidth,
    height: window.innerHeight,
    appHeaderHeight,
    scrollbarThickness,
    taskGroupControlsHeightPx,
    commandPaletteBandPx,
  }
}

// Spec: ED-2, AG-6, LM-16
// Why: one Agent API per writer name, so each AI writes and watches under the name it gave when it connected.
/** @purity non-pure */
function agentApiPerCaller(running: FrameLoop, schemaVersion: string): (callerName: string | null) => ReturnType<typeof installAgentApi> {
  const byName = new Map<string, ReturnType<typeof installAgentApi>>()
  /** @purity non-pure */
  function apiOf(callerName: string | null): ReturnType<typeof installAgentApi> {
    const writerName = callerName ?? UNNAMED_AGENT_WRITER
    const held = byName.get(writerName)
    if (held !== undefined) return held
    const made = installAgentApi({ ...running.agentApiSeams(), writerName, schemaVersion, buildVersion: readPageBuiltAt() })
    byName.set(writerName, made)
    return made
  }
  return apiOf
}

// Spec: T-077, FR-065, AG-12, AG-14, IMPS-1058
/** @purity non-pure */
function publishAgentApiWhileEnabled(running: FrameLoop, schemaVersion: string): void {
  const relayLink = agentApiRelayLinkOf(
    window.location, (address) => new WebSocket(address), running.sendRelayLinkEvent, running.recommendRelayUpdates, pageBuiltAt(),
    running.holdRelayCallerName,
  )
  running.holdRelayLink(relayLink.hands)
  wireAgentApiRelayLink(running, relayLink, {
    apiOfNow: () => agentApiPerCaller(running, schemaVersion),
    /** @purity non-pure */
    publish: (api) => void (api === null ? Reflect.deleteProperty(globalThis, AGENT_API_IDENTIFIER) : Reflect.set(globalThis, AGENT_API_IDENTIFIER, api)),
  })
}

// Why: a held press shows the capture holder's cursor (IN-2, DFC-3854); the root holds, as the svg is redrawn.
/** @purity non-pure */
function pointerShapeWriter(scheduleCanvas: HTMLElement, screenParts: HTMLElement, captureHolder: HTMLElement): ShowPointerShape {
  let pointerShapeShown = ''
  /** @purity non-pure */
  function showPointerShape(shape: PointerShape | null): void {
    const spelling = shape ?? ''
    if (spelling === pointerShapeShown) return
    pointerShapeShown = spelling
    scheduleCanvas.style.cursor = showPointerShapeOver(screenParts, spelling)
    captureHolder.style.cursor = spelling
  }
  return showPointerShape
}

/** @purity non-pure */
function pageWritersOf(readLoop: () => FrameLoop | null, readThemeDocument: () => Document, startupTheme: ScreenTheme['preference']) {
  /** @purity semi-pure-mutable */
  function heldTheme(): ScreenTheme {
    const loop = readLoop()
    const held = (loop === null ? readThemeDocument() : loop.document()).documentSettings
    return {
      preference: loop === null ? startupTheme : loop.themePreference(),
      hue: themeHueDegreesOf(held ?? {}),
      isMonochrome: held?.isThemeMonochrome === true,
    }
  }

  let pageGroundWritten = ''

  /** @purity non-pure */
  function paintPageGround(): void {
    const written = pageGroundStyle(heldTheme())
    if (written === pageGroundWritten) return
    pageGroundWritten = written
    document.documentElement.setAttribute('style', written)
  }

  let documentLanguageWritten = ''

  // Spec: IMPS-1185
  /** @purity non-pure */
  function nameDocumentLanguage(language: string): void {
    if (language === documentLanguageWritten) return
    documentLanguageWritten = language
    document.documentElement.setAttribute('lang', language)
  }

  // Trap: null, not '': a sentinel that could be a heading leaves that document with the build's own tab heading.
  let browserTabHeadingWritten: string | null = null

  // Spec: IMPS-311, IMPS-313, IMPS-314
  // Why: here, not in the renderer, whose redraw stops during an in-place edit, when the name is typed.
  /** @purity non-pure */
  function nameBrowserTab(documentTitle: string | null): void {
    const heading = documentTitle ?? UNTITLED_DOCUMENT_TITLE
    if (heading === browserTabHeadingWritten) return
    browserTabHeadingWritten = heading
    document.title = heading
  }

  return { heldTheme, paintPageGround, nameDocumentLanguage, nameBrowserTab }
}

/** @purity non-pure */
function raiseStartupNotices(running: FrameLoop, chosen: ReturnType<typeof chooseStartupDocument>, embedded: ReturnType<typeof embeddedStartupDocument>): void {
  for (const notice of chosen.notices) {
    running.raiseStartupNotice(startupNoticeReasonOf(notice.code, embedded.isRefusedAsNewer))
  }
  for (const [row, count] of noticeCountsOfImportRefusals(chosen.embeddedRefusals)) {
    running.raiseStartupNotice(row, count > 1 ? count : null)
  }
  if (embedded.refusal !== null) running.raiseStartupNotice(embedded.refusal)
  if (chosen.row === 'BT-1' && embedded.clampedCount > 0) {
    running.raiseStartupNotice('RS-51', embedded.clampedCount)
  }
  // Why: told as opening a file tells it, with the Tasks whose value moved (FR-012, JDG-1196, DFC-1816).
  if (chosen.row === 'BT-1' && embedded.recountedCount > 0) {
    running.raiseStartupNotice(PERCENT_COMPLETE_RECOUNTED_REASON, embedded.recountedCount)
  }
  // Why: a newer embedded document with an unread column was refused at decoding and told RS-64 above (FR-360).
  if (chosen.row === 'BT-1' && embedded.isNewerFormat) running.raiseStartupNotice(NEWER_FORMAT_OPENED_REASON)
  const { count, told } = embedded.converted
  if (chosen.row === 'BT-1' && told !== null) running.raiseStartupNotice(OFFSET_DATES_CONVERTED_REASON, count, told)
}

type OpeningSize = { readonly width: number; readonly height: number }

// Spec: IMPS-2092, S-535
/** @purity non-pure */
function paletteOpeningJudgeOf(loopOf: () => FrameLoop | null): (isOverTheLine: (lanes: OpeningSize & { readonly x: number; readonly y: number }, windowPx: OpeningSize) => boolean) => boolean {
  return /** @purity non-pure */ (isOverTheLine) => {
    const lanes = loopOf()?.current()?.regions.taskGroupLanes
    if (lanes === undefined || !isOverTheLine(lanes, { width: window.innerWidth, height: window.innerHeight })) return false
    return loopOf()?.minimizeOpeningPalette() ?? false
  }
}

// Spec: IMPS-977, IMPS-982
/** @purity non-pure */
function boot(): void {
  // Trap: must stay the first statement; the lines below write the screen into the page IF-8 hands out.
  deliveredAppShellHtml = readDeliveredHtml()

  const scheduleCanvas = document.createElement('div')
  scheduleCanvas.dataset.role = SCHEDULE_CANVAS_ROLE
  scheduleCanvas.setAttribute('style', AT_WINDOW_ORIGIN)
  const screenParts = document.createElement('div')
  document.body.append(scheduleCanvas, screenParts)

  const scrollbarThickness = watchedScrollbarThickness(() => loop?.resize(nowEnvironment()))
  let appHeaderHeightPx = 0
  let taskGroupControlsHeightPx = 0
  let commandPaletteBandPx = { width: 0, height: 0 }
  let loop: FrameLoop | null = null
  // Why: the reset's question (QN-11) named what is lost; a host prompt would keep the old page (FR-153).
  let isLeavingForReset = false
  /** @purity non-pure */
  const reloadAfterReset = (): void => {
    isLeavingForReset = true
    window.location.reload()
  }
  const nowEnvironment = (): FrameEnvironment =>
    environmentOf(appHeaderHeightPx, scrollbarThickness(), taskGroupControlsHeightPx, commandPaletteBandPx)

  const shipped = shippedDocuments()
  const template = shipped.template

  // Trap: read before BO-2: readTheme is asked while the surface factory runs, before chosen exists,
  // and reading chosen there throws a ReferenceError that stops the whole boot.
  let themeDocument: Document = template

  const startupTheme = startupThemePreference()
  const page = pageWritersOf(() => loop, () => themeDocument, startupTheme)

  page.paintPageGround()

  let focusPropertyFieldHeld: ((row: string) => boolean) | null = null

  let readWatermarkUnlockAnswerHeld: (() => string) | null = null
  let windowReadersHeld: WindowReaders | null = null

  const screenSurface = domScreenSurface({
    host: document,
    mount: screenParts,
    readTheme: page.heldTheme,
    appHeaderMaxHeightPx: SETTINGS_CONSTANTS.appHeaderMaxHeight,
    /** @purity non-pure */
    holdFocusPropertyField: (focus) => void (focusPropertyFieldHeld = focus),
    /** @purity non-pure */
    holdReadWatermarkUnlockAnswer: (read) => void (readWatermarkUnlockAnswerHeld = read),
    /** @purity non-pure */
    holdWindowReaders: (readers) => void (windowReadersHeld = readers),
    /** @purity non-pure */
    onSearchWordTyped: () => loop?.pressContinued(),
    /** @purity non-pure */
    onTableRowsMoved: () => loop?.tableRowsMoved(),
    /** @purity semi-pure-mutable */
    isPressDraggedPast: (at) => loop?.isPressDraggedPast(at) ?? false,
    /** @purity non-pure */
    onTaskGroupControlsHeightMeasured: (heightPx) => {
      taskGroupControlsHeightPx = heightPx
      loop?.resize(nowEnvironment())
    },
    /** @purity non-pure */
    onAppHeaderHeightMeasured: (heightPx) => {
      appHeaderHeightPx = heightPx
      loop?.resize(nowEnvironment())
    },
    /** @purity non-pure */
    onCommandPaletteBandMeasured: (bandPx) => {
      commandPaletteBandPx = bandPx
      loop?.resize(nowEnvironment())
    },
    judgePaletteOpening: paletteOpeningJudgeOf(() => loop),
  })

  // Trap: build before BO-2: until its drop listeners exist, a dropped file navigates away (OP-4).
  const fileStore = fileSystemAccessFileStore(fileSystemAccessEnvironment())

  const embedded = embeddedStartupDocument()
  const chosen = startupChoiceAsRead(chooseStartupDocument({
    embedded: embedded.candidate,
    handed: { kind: 'none' },
    template,
  }))
  themeDocument = chosen.document
  page.paintPageGround()

  // Trap: when BT-2 gains a producer, its file (CHN-1, untrusted) needs FR-088's gate too.

  const painting: ScreenSurface = {
    ...screenSurface,
    /** @purity non-pure */
    showScreenView: (view) => {
      page.paintPageGround()
      page.nameDocumentLanguage(view.language)
      page.nameBrowserTab(view.appHeaderItems.documentTitle)
      screenSurface.showScreenView(view)
    },
  }
  const pointerCaptureHolder = document.documentElement
  const showPointerShape = pointerShapeWriter(scheduleCanvas, screenParts, pointerCaptureHolder)

  const running = frameLoop(
    domSvgSurface(scheduleCanvas),
    chosen.document,
    nowEnvironment(),
    {
      surface: painting,
      language: screenLanguage(),
      themePreference: startupTheme,
      // Trap: both members are optional on both sides, so a dropped line fails silently (FR-020's watermark never hides).
      /** @purity non-pure */
      focusPropertyField: (row) => focusPropertyFieldHeld?.(row),
      /** @purity semi-pure-mutable */
      readWatermarkUnlockAnswer: () => readWatermarkUnlockAnswerHeld?.() ?? '',
      openInNewTab,
      /** @purity semi-pure-mutable */
      readFocusPosition: focusPositionOfPage,
      ...windowReadersOf(() => windowReadersHeld),
    },
    fileStore,
    showPointerShape,
    browserClipboard(globalThis.navigator?.clipboard),
    isStartedFromTemplate(chosen.row, shipped),
    canvasRasterizer(document),
    appShellSource(),
    shipped.startingAfresh,
    pageFullScreenHost(),
    reloadAfterReset,
  )
  loop = running
  holdWithItsTaskGroup(running, chosen.document, shipped)
  running.fullScreenChanged(isPageFullScreen())

  // Trap: run the frame, not resize(): a scheduled animation frame lands late and draws against the unmeasured header.
  loop.settleFirstFrameEnvironment(nowEnvironment())

  raiseStartupNotices(running, chosen, embedded)

  publishAgentApiWhileEnabled(running, GREATEST_KNOWN_SCHEMA_VERSION)

  const inputSource = domInputSource(
    window,
    (input) => loop?.isBrowserDefaultStopped(input) ?? false,
    pointerCaptureHolder,
  )
  inputSource.watchInput((input) => loop?.receiveInput(input))

  window.addEventListener('resize', () => loop?.resize(nowEnvironment()))

  watchPageHappenings(() => loop)

  // Why: returnValue too, because older browsers of table T-003 gate the prompt on it.
  window.addEventListener('beforeunload', /** @purity non-pure */ (event) => {
    if (isLeavingForReset || loop?.hasUnsavedEdits() !== true) return
    event.preventDefault()
    event.returnValue = ''
  })

  // Why: a host can lay the page out at 0 x 0 and size it later without a resize event (NFR-011).
  new ResizeObserver(() => loop?.resize(nowEnvironment())).observe(document.documentElement)
}

boot()

export {}
