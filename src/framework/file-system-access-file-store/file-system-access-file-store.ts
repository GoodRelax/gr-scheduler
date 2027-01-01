// File: FileSystemAccessFileStore: FileStore over the browser's File System Access API.
// @unit      UF-51   (docs/spec/05-07-design.md, table T-075)
// @component FileSystemAccessFileStore, layer Framework (table T-062)
// @purity    semi-pure-mutable
// @publishes table T-064 row PI-28

import type {
  ChangedFileAsk,
  ChosenFileWrite,
  ChosenWriteDestination,
  FileReading,
  FileStore,
  FileStoreFault,
  FileStoreFaultReason,
  FileWriting,
  OpenedFileState,
  OpenRoute,
} from '../../adapter/file-gateway/file-gateway'

export type FilePermissionState = 'granted' | 'denied' | 'prompt'

export interface ReadableFile {
  readonly name: string
  readonly size: number
  arrayBuffer(): Promise<ArrayBuffer>
}

export interface WritableFileStream {
  write(data: BufferSource): Promise<void>
  close(): Promise<void>
  abort(): Promise<void>
}

export interface FileHandle {
  readonly kind: 'file'
  readonly name: string
  getFile(): Promise<ReadableFile>
  createWritable(options?: { keepExistingData?: boolean }): Promise<WritableFileStream>
  queryPermission?(descriptor: { mode: 'readwrite' }): Promise<FilePermissionState>
  requestPermission?(descriptor: { mode: 'readwrite' }): Promise<FilePermissionState>
  isSameEntry?(other: FileHandle): Promise<boolean>
}

export type DroppedHandle = FileHandle | { readonly kind: 'directory' }

export interface DroppedItem {
  readonly kind: string
  getAsFile(): ReadableFile | null
  getAsFileSystemHandle?(): Promise<DroppedHandle | null>
}

export interface DroppedItems {
  readonly length: number
  readonly [index: number]: DroppedItem
}

export interface DropData {
  readonly types: readonly string[]
  readonly items: DroppedItems
}

export interface DropEvent {
  preventDefault(): void
  readonly dataTransfer: DropData | null
}

export interface DropSurface {
  addEventListener(
    type: 'dragover' | 'drop',
    listener: (event: DropEvent) => void,
    options: { capture: boolean },
  ): void
}

interface ChooserPlace {
  readonly id: string
  readonly startIn?: FileHandle
}

export type OpenFilePicker = (options: ChooserPlace & {
  readonly multiple: false
}) => Promise<readonly FileHandle[]>

export interface SaveFileType {
  readonly accept: Readonly<Record<string, readonly string[]>>
}

export type SaveFilePicker = (options: ChooserPlace & {
  readonly suggestedName: string
  readonly types?: readonly SaveFileType[]
  readonly excludeAcceptAllOption?: boolean
}) => Promise<FileHandle>

// Why: the page's own download, handed in; it takes no chooser and reports nothing back.
export type StartDownload = (fileName: string, bytes: Uint8Array, mediaType: string) => void

// Why: every browser object arrives in here so the unit runs under Node; never reach for window.
export interface FileSystemAccessEnvironment {
  readonly openFilePicker: OpenFilePicker | undefined
  readonly saveFilePicker: SaveFilePicker | undefined
  readonly dropSurface: DropSurface
  readonly startDownload?: StartDownload
}

// Spec: IMPS-1037
// Trap: excludeAcceptAllOption rides only with a known type; some hosts refuse it beside empty types.
// Why: no description: the OS names the one extension in its own language; a word here would be one language.
/** @purity pure */
function saveFileTypesFor(extension: string): readonly SaveFileType[] | undefined {
  const mediaType = MEDIA_TYPE_OF_EXTENSION[extension]
  if (mediaType === undefined) return undefined
  return [{ accept: { [mediaType]: [extension] } }]
}

// Spec: T-024, IO-10, IMPS-881
/** @purity pure */
function mediaTypeOfFileName(fileName: string): string {
  const dot = fileName.lastIndexOf('.')
  const extension = dot < 0 ? '' : fileName.slice(dot)
  return MEDIA_TYPE_OF_EXTENSION[extension] ?? UNKNOWN_MEDIA_TYPE
}

const UNKNOWN_MEDIA_TYPE = 'application/octet-stream'

/** @purity pure */
function fault(reason: FileStoreFaultReason, what: string): FileStoreFault {
  return { reason, what }
}

/** @purity pure */
function isDismissal(thrown: unknown): boolean {
  return thrown instanceof Error && thrown.name === 'AbortError'
}

// Why: SecurityError counts as a denial; some browsers raise it for a call outside a user gesture.
/** @purity pure */
function isDenial(thrown: unknown): boolean {
  return (
    thrown instanceof Error &&
    (thrown.name === 'NotAllowedError' || thrown.name === 'SecurityError')
  )
}

/** @purity pure */
function whyOf(thrown: unknown): string {
  return thrown instanceof Error ? `${thrown.name}: ${thrown.message}` : String(thrown)
}

/** @purity pure */
function openedStateOf(fileName: string, permission: FilePermissionState): OpenedFileState {
  return permission === 'granted'
    ? { kind: 'writable', fileName }
    : { kind: 'permissionLost', fileName }
}

// Spec: OP-11
/** @purity pure */
function countDroppedFiles(items: DroppedItems): number {
  let count = 0
  for (let index = 0; index < items.length; index += 1) {
    if (items[index]?.kind === 'file') count += 1
  }
  return count
}

// Spec: OP-3, OP-11
/** @purity pure */
function firstDroppedFile(items: DroppedItems): DroppedItem | null {
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index]
    if (item !== undefined && item.kind === 'file') return item
  }
  return null
}

/** @purity semi-pure-mutable */
async function readWritePermission(handle: FileHandle): Promise<FilePermissionState> {
  if (handle.queryPermission === undefined) return 'granted'
  try {
    return await handle.queryPermission({ mode: 'readwrite' })
  } catch {
    return 'prompt'
  }
}

/** @purity semi-pure-mutable */
async function readOpenedState(handle: FileHandle | null): Promise<OpenedFileState> {
  if (handle === null) return { kind: 'none' }
  return openedStateOf(handle.name, await readWritePermission(handle))
}

/** @purity semi-pure-mutable */
async function readWriteDestination(handle: FileHandle): Promise<ChosenWriteDestination> {
  const file = await handle.getFile()
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (bytes.byteLength === 0) return { kind: 'empty' }
  return { kind: 'occupied', fileName: file.name, bytes }
}

/** @purity non-pure */
async function requestWritePermission(handle: FileHandle): Promise<FilePermissionState> {
  if (handle.requestPermission === undefined) return await readWritePermission(handle)
  try {
    return await handle.requestPermission({ mode: 'readwrite' })
  } catch {
    return 'denied'
  }
}

// Spec: NFR-017, IMPS-2111
/** @purity non-pure */
async function writeBytesToFile(
  handle: FileHandle,
  bytes: Uint8Array,
): Promise<FileStoreFault | null> {
  let writable: WritableFileStream
  try {
    // Trap: keepExistingData false truncates; without it a shorter document leaves the old tail.
    writable = await handle.createWritable({ keepExistingData: false })
  } catch (thrown) {
    return isDenial(thrown)
      ? fault('permissionLost', `${handle.name}: ${whyOf(thrown)}`)
      : fault('unavailable', `${handle.name}: ${whyOf(thrown)}`)
  }

  try {
    // Trap: copy, do not cast; a stream chunk refuses a view onto a possibly shared buffer.
    await writable.write(new Uint8Array(bytes))
    await writable.close()
    return null
  } catch (thrown) {
    // Trap: abort a failed stream; an open writable locks the file and the next save fails too.
    await writable.abort().catch(() => undefined)
    return fault('writeBroke', `${handle.name}: ${whyOf(thrown)}`)
  }
}

// Spec: IMPS-973, IMPS-972, IMPS-975
// Why: no known folder is ever passed as startIn; before the first read or write the browser's own default stands.
/** @purity pure */
function chooserPlaceOf(lastHandle: FileHandle | null): ChooserPlace {
  const id = NOT_STORED_FILE_CHOOSER_ID['S-452']
  return lastHandle === null ? { id } : { id, startIn: lastHandle }
}

// Spec: IMPS-1036
/** @purity pure */
function saveChooserOptionsOf(write: ChosenFileWrite, place: ChooserPlace): Parameters<SaveFilePicker>[0] {
  const types = saveFileTypesFor(write.extension)
  return types === undefined
    ? { ...place, suggestedName: write.suggestedFileName }
    : { ...place, suggestedName: write.suggestedFileName, types, excludeAcceptAllOption: true }
}

// Spec: NFR-017, IMPS-2115
/** @purity non-pure */
async function readChosenFile(
  picker: OpenFilePicker | undefined,
  place: ChooserPlace,
  proposeHandle: (handle: FileHandle, bytes: Uint8Array) => void,
): Promise<FileReading> {
  if (picker === undefined) {
    return {
      ok: false,
      fault: fault('unavailable', 'this browser has no file chooser (CN-2 / LM-14)'),
    }
  }

  let chosen: readonly FileHandle[]
  try {
    chosen = await picker({ ...place, multiple: false })
  } catch (thrown) {
    if (isDismissal(thrown)) return { ok: false, fault: fault('canceled', whyOf(thrown)) }
    return { ok: false, fault: fault('unavailable', whyOf(thrown)) }
  }

  const handle = chosen[0]
  if (handle === undefined) {
    return { ok: false, fault: fault('canceled', 'the chooser named no file') }
  }

  try {
    const file = await handle.getFile()
    const bytes = new Uint8Array(await file.arrayBuffer())
    // Trap: propose the handle only after the bytes are read, so an unreadable choice proposes nothing.
    proposeHandle(handle, bytes)
    return { ok: true, file: { bytes, fileName: file.name } }
  } catch (thrown) {
    return { ok: false, fault: fault('readBroke', `${handle.name}: ${whyOf(thrown)}`) }
  }
}

// Why: null is a file that is missing or cannot be read now; the caller tells it apart from an empty file.
/** @purity semi-pure-mutable */
async function readBytesOf(handle: FileHandle): Promise<Uint8Array | null> {
  try {
    const file = await handle.getFile()
    return new Uint8Array(await file.arrayBuffer())
  } catch {
    return null
  }
}

// Why: compared by content, never by the time or the size of the file (OneDrive moves the time alone).
/** @purity pure */
function isSameBytes(one: Uint8Array, other: Uint8Array): boolean {
  if (one.byteLength !== other.byteLength) return false
  for (let index = 0; index < one.byteLength; index += 1) {
    if (one[index] !== other[index]) return false
  }
  return true
}

// Why: a browser that cannot answer isSameEntry takes the same name for the same file; one question too many costs one answer.
/** @purity semi-pure-mutable */
async function isSameFile(chosen: FileHandle, opened: FileHandle): Promise<boolean> {
  if (chosen.isSameEntry === undefined) return chosen.name === opened.name
  try {
    return await chosen.isSameEntry(opened)
  } catch {
    return chosen.name === opened.name
  }
}

// Spec: IMPS-2144, S-657
/** @purity non-pure */
async function copyWithinPress(handle: FileHandle): Promise<Uint8Array | null> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<null>(/** @purity non-pure */ (settle) => {
    timer = setTimeout(() => settle(null), NOT_STORED_OPENED_FILE_READ_DEADLINE['S-657'])
  })
  try {
    return await Promise.race([readBytesOf(handle), late])
  } finally {
    clearTimeout(timer)
  }
}

const MISSING_OPENED_FILE = 'the opened file is missing or cannot be read now, so it is not written (IMPS-2142)'

const REFUSED_OPENED_FILE = 'the opened file was chosen for a backup, so it is not written (RS-123)'

type ChangeCheck = { readonly ok: true; readonly compared: Uint8Array } | { readonly ok: false; readonly fault: FileStoreFault }

// Spec: IMPS-2140, IMPS-2142, QN-21
// Why: after a yes the file is read again, and a content unlike the one asked about is asked about again.
/** @purity non-pure */
async function checkedAgainstBase(
  handle: FileHandle,
  base: Uint8Array | null,
  askToWriteOverChange: ChangedFileAsk,
  seenFirst: Uint8Array | null,
): Promise<ChangeCheck> {
  let seen = seenFirst ?? (await readBytesOf(handle))
  if (seen === null) return { ok: false, fault: fault('writeBroke', `${handle.name}: ${MISSING_OPENED_FILE}`) }
  if (base === null || isSameBytes(seen, base)) return { ok: true, compared: seen }
  for (;;) {
    if (!(await askToWriteOverChange())) {
      return { ok: false, fault: fault('canceled', `${handle.name}: writing over the change made outside the page was not agreed to`) }
    }
    const again = await readBytesOf(handle)
    if (again === null) return { ok: false, fault: fault('writeBroke', `${handle.name}: ${MISSING_OPENED_FILE}`) }
    if (isSameBytes(again, seen)) return { ok: true, compared: again }
    seen = again
  }
}

// Spec: OP-13, IMPS-2115
/** @purity non-pure */
async function readFileOfHandle(handle: FileHandle): Promise<FileReading> {
  try {
    const file = await handle.getFile()
    return { ok: true, file: { bytes: new Uint8Array(await file.arrayBuffer()), fileName: file.name } }
  } catch (thrown) {
    return { ok: false, fault: fault('readBroke', `${handle.name}: ${whyOf(thrown)}`) }
  }
}

interface DroppedFile {
  readonly file: ReadableFile | null
  readonly handle: Promise<DroppedHandle | null> | null
  readonly ignoredFileCount: number
}

// Trap: without preventDefault the drop never arrives and the browser navigates away, losing edits.
/** @purity non-pure */
function allowFileDrag(event: DropEvent): void {
  const transfer = event.dataTransfer
  if (transfer === null || !transfer.types.includes('Files')) return
  event.preventDefault()
}

/** @purity non-pure */
async function readFileOfDrop(drop: DroppedFile, proposeHandle: (handle: FileHandle | null, bytes: Uint8Array) => void): Promise<FileReading> {
  const dropped = drop.handle === null ? null : await drop.handle
  const handle = dropped !== null && dropped.kind === 'file' ? dropped : null

  try {
    const file = drop.file ?? (handle === null ? null : await handle.getFile())
    if (file === null) {
      return { ok: false, fault: fault('unavailable', 'the drop carried no readable file') }
    }
    const bytes = new Uint8Array(await file.arrayBuffer())
    // Trap: propose the handle even when the drop brought none, or one file's document saves over another.
    proposeHandle(handle, bytes)
    const opened = { bytes, fileName: file.name }
    if (drop.ignoredFileCount === 0) return { ok: true, file: opened }
    return { ok: true, file: opened, ignoredFileCount: drop.ignoredFileCount }
  } catch (thrown) {
    return { ok: false, fault: fault('readBroke', whyOf(thrown)) }
  }
}

/** @purity non-pure */
function watchFileDrops(dropSurface: DropSurface, proposeHandle: (handle: FileHandle | null, bytes: Uint8Array) => void) {
  let droppedFile: DroppedFile | null = null

  /** @purity non-pure */
  function takeDroppedFile(event: DropEvent): void {
    const transfer = event.dataTransfer
    if (transfer === null || !transfer.types.includes('Files')) return
    event.preventDefault()

    const item = firstDroppedFile(transfer.items)
    if (item === null) return
    // Trap: call these during the event (drop items die after it), and attach .catch at once
    // because the promise may never be awaited.
    const handle = item.getAsFileSystemHandle?.().catch(() => null) ?? null
    droppedFile = {
      file: item.getAsFile(),
      handle,
      ignoredFileCount: countDroppedFiles(transfer.items) - 1,
    }
  }

  // Trap: never remove these listeners; a store that stopped listening lets the next drop navigate away.
  dropSurface.addEventListener('dragover', allowFileDrag, { capture: true })
  dropSurface.addEventListener('drop', takeDroppedFile, { capture: true })

  /** @purity non-pure */
  function readDroppedFile(): Promise<FileReading> {
    const drop = droppedFile
    droppedFile = null
    if (drop === null) {
      return Promise.resolve({ ok: false, fault: fault('canceled', 'nothing was dropped') })
    }
    return readFileOfDrop(drop, proposeHandle)
  }

  return { readDroppedFile }
}

interface OpenedFileWriting {
  readonly base: Uint8Array | null
  readonly saveToFile: (handle: FileHandle, bytes: Uint8Array, isBecomingOpenedFile: boolean, isOpenedFile: boolean) => Promise<FileWriting>
  readonly startDownload: StartDownload | undefined
}

// Spec: IMPS-2144, RS-117
/** @purity non-pure */
function restoreFailed(writing: OpenedFileWriting, fileName: string, bytes: Uint8Array): FileWriting {
  writing.startDownload?.(fileName, bytes, mediaTypeOfFileName(fileName))
  return { ok: false, fault: fault('restoreFailed', `${fileName}: the content could not be written back, so it went to a download`) }
}

// Spec: IMPS-2141, IMPS-2143, IMPS-2144, IMPS-2145, IMPS-2140, DI-5, DI-6, RS-123
/** @purity non-pure */
async function writeChosenOpenedFile(writing: OpenedFileWriting, handle: FileHandle, write: ChosenFileWrite, copy: Uint8Array | null, openedName: string): Promise<FileWriting> {
  let current = await readBytesOf(handle)
  if (current?.byteLength === 0 && copy !== null && copy.byteLength > 0) {
    if ((await writeBytesToFile(handle, copy)) !== null) return restoreFailed(writing, openedName, copy)
    current = copy
  }
  // Trap: refused only after the restores, or the file the chooser emptied stays empty (IMPS-2144).
  if (write.isOpenedFileRefused === true) return await refusedOpenedFile(writing, handle, current, copy, openedName)
  if (current === null) return { ok: false, fault: fault('writeBroke', `${handle.name}: ${MISSING_OPENED_FILE}`) }
  const base = writing.base
  const isChanged = base !== null && !isSameBytes(current, base) && !(copy === null && current.byteLength === 0)
  let compared = current
  // Why: the opened file is by definition this document's file, so only IMPS-2140 is asked of it, never DI-4 (IMPS-2144, DI-5).
  if (isChanged) {
    const checked = await checkedAgainstBase(handle, base, write.askToWriteOverChange, current)
    if (!checked.ok) return { ok: false, fault: checked.fault }
    compared = checked.compared
  }
  const written = await writing.saveToFile(handle, write.bytes, write.isBecomingOpenedFile, true)
  if (written.ok) return written
  return await restoredAfterFailedWrite(writing, handle, compared, openedName, written)
}

// Spec: IMPS-2144, IMPS-647, RS-123
// Why: with no copy read, the content the document on the screen came from is the only content left to put back.
/** @purity non-pure */
async function refusedOpenedFile(writing: OpenedFileWriting, handle: FileHandle, current: Uint8Array | null, copy: Uint8Array | null, openedName: string): Promise<FileWriting> {
  const base = writing.base
  if (copy === null && current?.byteLength === 0 && base !== null && base.byteLength > 0) {
    if ((await writeBytesToFile(handle, base)) !== null) return restoreFailed(writing, openedName, base)
  }
  return { ok: false, fault: fault('openedFileChosen', `${handle.name}: ${REFUSED_OPENED_FILE}`) }
}

// Spec: IMPS-2144
/** @purity non-pure */
async function restoredAfterFailedWrite(writing: OpenedFileWriting, handle: FileHandle, compared: Uint8Array, openedName: string, failed: FileWriting): Promise<FileWriting> {
  const after = await readBytesOf(handle)
  if (after === null || after.byteLength > 0 || compared.byteLength === 0) return failed
  if ((await writeBytesToFile(handle, compared)) !== null) return restoreFailed(writing, openedName, compared)
  return failed
}

// Spec: PI-28, IF-3, FR-060
// Why: a downloaded file keeps no handle; it is neither the save target nor the chooser's folder.
/** @purity non-pure */
export function fileSystemAccessFileStore(
  environment: FileSystemAccessEnvironment,
): FileStore {
  let openedHandle: FileHandle | null = null
  // Why: apart from openedHandle: an overlay read moves the folder but never the save target.
  let lastHandle: FileHandle | null = null
  // Trap: a read only proposes its handle; adopting it on read let a merge save over the file it read (DFC-1224).
  let handleReadToOpen: { readonly handle: FileHandle | null; readonly bytes: Uint8Array } | null = null
  // Why: the content the document on the screen came from: replaced only when a read is adopted and when the opened file is written.
  let baseBytes: Uint8Array | null = null

  // Trap: two concurrent reads would both set handleReadToOpen, and the loser could land last.
  let isBusy = false

  const fileDrop = watchFileDrops(environment.dropSurface, proposeHandle)

  /** @purity non-pure */
  function proposeHandle(handle: FileHandle | null, bytes: Uint8Array): void {
    handleReadToOpen = { handle, bytes }
    noteHandleUsed(handle)
  }

  // Spec: IMPS-972, IMPS-974, IMPS-976
  /** @purity non-pure */
  function noteHandleUsed(handle: FileHandle | null): void {
    if (handle !== null) lastHandle = handle
  }

  // Spec: OP-13
  /** @purity non-pure */
  async function readOpenedFileAgain(): Promise<FileReading> {
    const handle = openedHandle
    if (handle === null) {
      return { ok: false, fault: fault('canceled', 'no file is open to read again') }
    }
    const reading = await readFileOfHandle(handle)
    if (reading.ok) proposeHandle(handle, reading.file.bytes)
    return reading
  }

  /** @purity non-pure */
  // Why: isOpenedFile is a chosen handle that names the opened file; what was written there becomes the content compared next.
  async function saveToFile(handle: FileHandle, bytes: Uint8Array, isBecomingOpenedFile: boolean, isOpenedFile = false): Promise<FileWriting> {
    const failed = await writeBytesToFile(handle, bytes)
    if (failed !== null) return { ok: false, fault: failed }
    noteHandleUsed(handle)
    if (isBecomingOpenedFile) openedHandle = handle
    if (isOpenedFile || openedHandle === handle) baseBytes = new Uint8Array(bytes)
    return {
      ok: true,
      openedFile:
        openedHandle === handle
          ? { kind: 'writable', fileName: handle.name }
          : await readOpenedState(openedHandle),
    }
  }

  /** @purity pure */
  function busyFault(): FileStoreFault {
    return fault('unavailable', 'the store is already reading or writing a file')
  }

  return {
    // Why: non-pure, stricter than IF-3's semi-pure-mutable, because this also remembers the handle.
    /** @purity non-pure */
    async readFileToOpen(route: OpenRoute): Promise<FileReading> {
      if (isBusy) return { ok: false, fault: busyFault() }
      isBusy = true
      handleReadToOpen = null
      try {
        const place = chooserPlaceOf(lastHandle)
        if (route === 'chooser') return await readChosenFile(environment.openFilePicker, place, proposeHandle)
        // Why: OP-9 / OP-15 read a second file for the overlay; it is never a candidate to adopt, so the opened file stays the FR-060 save target.
        if (route === 'baseline') return await readChosenFile(environment.openFilePicker, place, noteHandleUsed)
        if (route === 'reopen') return await readOpenedFileAgain()
        return await fileDrop.readDroppedFile()
      } finally {
        isBusy = false
      }
    },

    /** @purity non-pure */
    adoptFileReadToOpen(): void {
      if (handleReadToOpen === null) return
      openedHandle = handleReadToOpen.handle
      baseBytes = openedHandle === null ? null : handleReadToOpen.bytes
    },

    // Spec: IMPS-1055
    /** @purity non-pure */
    forgetOpenedFile(): void {
      openedHandle = null
      handleReadToOpen = null
      baseBytes = null
    },

    /** @purity semi-pure-mutable */
    async readOpenedFileState(): Promise<OpenedFileState> {
      return await readOpenedState(openedHandle)
    },

    /** @purity non-pure */
    async restoreOpenedFilePermission(): Promise<OpenedFileState> {
      const handle = openedHandle
      if (handle === null) return { kind: 'none' }
      return openedStateOf(handle.name, await requestWritePermission(handle))
    },

    // Why: permission is requested here because the save click is the gesture, before the compare (IMPS-2143).
    /** @purity non-pure */
    async overwriteOpenedFile(bytes: Uint8Array, askToWriteOverChange: ChangedFileAsk): Promise<FileWriting> {
      // Trap: check isBusy before the handle; a running write is about to decide the opened file.
      if (isBusy) return { ok: false, fault: busyFault() }
      const handle = openedHandle
      if (handle === null) return { ok: false, fault: fault('noOpenedFile', 'no file has been opened, so there is none to overwrite') }
      isBusy = true
      try {
        const permission = await requestWritePermission(handle)
        if (permission !== 'granted') return { ok: false, fault: fault('permissionLost', `${handle.name}: write permission is ${permission}`) }
        const checked = await checkedAgainstBase(handle, baseBytes, askToWriteOverChange, null)
        if (!checked.ok) return { ok: false, fault: checked.fault }
        return await saveToFile(handle, bytes, false)
      } finally {
        isBusy = false
      }
    },

    // Spec: IF-3, FR-068, IO-10
    /** @purity non-pure */
    downloadFile: (fileName, bytes) => environment.startDownload?.(fileName, bytes, mediaTypeOfFileName(fileName)),

    /** @purity non-pure */
    async writeChosenFile(write: ChosenFileWrite): Promise<FileWriting> {
      const picker = environment.saveFilePicker
      if (picker === undefined) {
        return {
          ok: false,
          fault: fault('unavailable', 'this browser has no save chooser (CN-2 / LM-14)'),
        }
      }
      if (isBusy) return { ok: false, fault: busyFault() }
      isBusy = true
      try {
        const opened = openedHandle
        const copy = opened === null ? null : await copyWithinPress(opened)
        let handle: FileHandle
        try {
          handle = await picker(saveChooserOptionsOf(write, chooserPlaceOf(lastHandle)))
        } catch (thrown) {
          if (isDismissal(thrown)) {
            return { ok: false, fault: fault('canceled', whyOf(thrown)) }
          }
          return { ok: false, fault: fault('unavailable', whyOf(thrown)) }
        }
        if (opened !== null && (await isSameFile(handle, opened))) return await writeChosenOpenedFile({ base: baseBytes, saveToFile, startDownload: environment.startDownload }, handle, write, copy, opened.name)

        // Trap: keep IF-3's order (point, read the destination, ask, write on true), or DI-4 goes unkept.
        let canOverwrite: boolean
        try {
          const destination = await readWriteDestination(handle)
          canOverwrite = await write.askToWriteOver(destination)
        } catch (thrown) {
          // Trap: a destination nobody could read is not written over; overwriting is unrecoverable (DI-2).
          return {
            ok: false,
            fault: fault('unavailable', `${handle.name}: ${whyOf(thrown)}`),
          }
        }
        if (!canOverwrite) {
          return {
            ok: false,
            fault: fault('canceled', `${handle.name}: the overwrite was not agreed to`),
          }
        }

        return await saveToFile(handle, write.bytes, write.isBecomingOpenedFile)
      } finally {
        isBusy = false
      }
    },
  }
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
//   docs/spec/01-04-requirements.md (table T-024)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_FILE_CHOOSER_ID: {
  readonly 'S-452': string
} = {
  'S-452': 'grs-files',
}

// Spec: T-206
const NOT_STORED_OPENED_FILE_READ_DEADLINE: {
  readonly 'S-657': number
} = {
  'S-657': 2000,
}

// Spec: T-024, FR-096, RW-7
// Trap: .svg, .html and .md carry x- types: a well-known type makes Chromium list every
// extension it maps to that type (text/html brings .htm and .shtml; DFC-1722, JDG-1165).
const MEDIA_TYPE_OF_EXTENSION: Readonly<Record<string, string>> = {
  '.json': 'application/json',
  '.xml': 'application/xml',
  '.html': 'text/x-grs-html',
  '.svg': 'image/x-grs-svg',
  '.png': 'image/png',
  '.md': 'text/x-grs-markdown',
  '.tsv': 'text/tab-separated-values',
}
// </generated>
