// File: cr-922-w2-a-broken-read-or-write-is-told-and-loses-nothing.contract.test: CR-922 W2: each way a page's read or write can break is told in its own words, and neither the document on screen nor the file is lost (NFR-017, IMPS-2111, IMPS-2115).

import { describe, expect, it } from 'vitest'

import { jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { FileHandle, WritableFileStream } from '../../src/framework/file-system-access-file-store/file-system-access-file-store'
import {
  here,
  jsonBytes,
  keyOfRow,
  mergeSomething,
  reasonWords,
  shellStage,
  stageWithTarget,
  surfaceOfEntrance,
  there,
  type ShellStage,
  type StandInFile,
} from './cr-610-file-flow-stage'

const NOT_WRITABLE_HERE = 'RS-3'
const PERMISSION_LAPSED = 'RS-1'
const NOT_UTF8 = 'RS-4'
const READ_BROKE = 'RS-75'
const WRITE_BROKE = 'RS-76'

const failure = (name: string): DOMException => new DOMException(`${name}: made to fail`, name)

const PERMISSION_REFUSED = 'NotAllowedError'
const FILE_GONE = 'NotFoundError'
const CUT_OFF = 'NotReadableError'
const DISK_FULL = 'QuotaExceededError'

type ReadStep = 'getFile' | 'arrayBuffer'
type WriteStep = 'write' | 'close'

const BROKEN_READS: readonly { readonly why: string; readonly step: ReadStep; readonly error: string }[] = [
  { why: 'the permission to read is refused', step: 'getFile', error: PERMISSION_REFUSED },
  { why: 'the file is gone', step: 'getFile', error: FILE_GONE },
  { why: 'the file is gone once its content is asked for', step: 'arrayBuffer', error: FILE_GONE },
  { why: 'the content is cut off', step: 'arrayBuffer', error: CUT_OFF },
]

const BROKEN_WRITES: readonly { readonly why: string; readonly step: WriteStep; readonly error: string }[] = [
  { why: 'the disk is full while the bytes go out', step: 'write', error: DISK_FULL },
  { why: 'the stream cannot be closed', step: 'close', error: DISK_FULL },
  { why: 'the file is gone when the stream is closed', step: 'close', error: FILE_GONE },
  { why: 'the permission is taken away before the stream is closed', step: 'close', error: PERMISSION_REFUSED },
]

const reasonsOf = (built: ShellStage): readonly string[] =>
  built.last().notifications.flatMap((one) => one.raisedNotifications.map((two) => two.reason))
const textsOf = (built: ShellStage): readonly string[] => built.last().notifications.map((one) => one.text)
const documentText = (built: ShellStage): string => jsonFromDocument(built.loop.document())

function withHandle(file: StandInFile, changed: Partial<FileHandle>): StandInFile {
  return { ...file, handle: { ...file.handle, ...changed } }
}

function brokenRead(file: StandInFile, step: ReadStep, error: string): StandInFile {
  if (step === 'getFile') return withHandle(file, { getFile: () => Promise.reject(failure(error)) })
  return withHandle(file, {
    getFile: () => Promise.resolve({ name: file.name, size: file.bytes().byteLength, arrayBuffer: () => Promise.reject(failure(error)) }),
  })
}

// Why: the page holds the handle it was given, so a file that breaks after it was opened is broken in place.
function breakInPlace(file: StandInFile, changed: Partial<FileHandle>): () => void {
  const kept = { ...file.handle }
  Object.assign(file.handle, changed)
  return () => void Object.assign(file.handle, kept)
}

function brokenStream(file: StandInFile, step: WriteStep, error: string, aborted: string[]): Partial<FileHandle> {
  const open = file.handle.createWritable
  return {
    createWritable: async (options): Promise<WritableFileStream> => {
      const real = await open(options)
      return {
        write: (data) => (step === 'write' ? Promise.reject(failure(error)) : real.write(data)),
        close: () => Promise.reject(failure(error)),
        abort: () => {
          aborted.push(file.name)
          return real.abort()
        },
      }
    },
  }
}

interface Standing {
  readonly built: ShellStage
  readonly mine: StandInFile
  readonly before: string
}

// Why: a document with unsaved edits and a save target, so all three things IMPS-2115 keeps can be seen to move.
async function standing(): Promise<Standing> {
  const { built, mine } = await stageWithTarget({ document: here() })
  await mergeSomething(built)
  return { built, mine, before: documentText(built) }
}

async function expectNothingLost({ built, before }: Standing): Promise<void> {
  expect(documentText(built), 'the document on screen moved').toBe(before)
  expect(built.loop.hasUnsavedEdits(), 'the unsaved edits were forgotten').toBe(true)
  expect(built.last().openModal, 'a question stands over a file that was never read').toBeNull()
}

async function expectSaveTargetKept({ built, mine }: Standing): Promise<void> {
  const asked = built.browser.saveQuestions()
  built.written.length = 0
  await built.save()
  expect(built.written, 'the next save went elsewhere').toEqual([mine.name])
  expect(built.browser.saveQuestions(), 'the next save asked for a file').toBe(asked)
  expect(built.loop.hasUnsavedEdits()).toBe(false)
}

function expectToldOnly(built: ShellStage, reason: string): void {
  expect(reasonsOf(built)).toEqual([reason])
  expect(textsOf(built)).toContain(reasonWords(reason).text.ja)
}

// Spec: NFR-017, IMPS-2115, IF-3, RS-75, OP-2, FR-087
describe('CR-922 W2 -- a read that breaks partway (IMPS-2115)', () => {
  it.each(BROKEN_READS)('IMPS-2115: opening through the chooser when $why ($step, $error) tells RS-75 and keeps everything', async ({ step, error }) => {
    const held = await standing()
    await held.built.open(brokenRead(held.built.file('next.json', jsonBytes(there())), step, error))
    expectToldOnly(held.built, READ_BROKE)
    await expectNothingLost(held)
    await expectSaveTargetKept(held)
  })

  // Spec: OP-13, SK-21
  it.each(BROKEN_READS)('IMPS-2115: reading the opened file again when $why ($step, $error) tells RS-75 and keeps everything', async ({ step, error }) => {
    const held = await standing()
    const mend = breakInPlace(held.mine, { getFile: brokenRead(held.mine, step, error).handle.getFile })
    await held.built.key(keyOfRow('SK-21'))
    expectToldOnly(held.built, READ_BROKE)
    await expectNothingLost(held)
    mend()
    await expectSaveTargetKept(held)
  })

  // Spec: OP-9, OP-15
  it.each(BROKEN_READS)('IMPS-2115: choosing a file to overlay when $why ($step, $error) tells RS-75 and keeps everything', async ({ step, error }) => {
    const held = await standing()
    held.built.browser.toOpen.push(brokenRead(held.built.file('before.json', jsonBytes(there())), step, error))
    await held.built.press(surfaceOfEntrance('IC-4'), 'IC-4')
    expect(held.built.browser.toOpen, 'precondition: the overlay entrance raised no chooser').toEqual([])
    expectToldOnly(held.built, READ_BROKE)
    await expectNothingLost(held)
    await expectSaveTargetKept(held)
  })

  it.each([PERMISSION_REFUSED, FILE_GONE, CUT_OFF])('IMPS-2115: a dropped file whose content breaks with %s tells RS-75 and keeps everything', async (error) => {
    const held = await standing()
    const next = held.built.file('next.json', jsonBytes(there()))
    let isSizeRead = false
    // Why: the stand-in drop reads bytes() once for the size and again for the content; only the content breaks.
    const bytes = (): Uint8Array => {
      if (isSizeRead) throw failure(error)
      isSizeRead = true
      return next.bytes()
    }
    await held.built.drop({ ...next, bytes })
    expectToldOnly(held.built, READ_BROKE)
    await expectNothingLost(held)
    await expectSaveTargetKept(held)
  })

  it('IMPS-2115: after a broken read, opening a readable file works', async () => {
    const held = await standing()
    await held.built.open(brokenRead(held.built.file('next.json', jsonBytes(there())), 'arrayBuffer', CUT_OFF))
    await held.built.open(held.built.file('next.json', jsonBytes(there())))
    expect(held.built.last().openModal, 'the wait of the broken read never ended').not.toBeNull()
    expect(reasonsOf(held.built)).toEqual([READ_BROKE])
  })

  // Spec: RS-3, LM-14
  it('IMPS-2115: a chooser the browser refuses to raise is no broken read, and still tells RS-3', async () => {
    const built = await shellStage()
    Object.assign(built.browser.environment, { openFilePicker: () => Promise.reject(failure('SecurityError')) })
    await built.key(keyOfRow('SK-10'))
    expect(reasonsOf(built)).toEqual([NOT_WRITABLE_HERE])
  })

  // Spec: RS-4, CN-5
  it('IMPS-2115: bytes that were read but are not UTF-8 still tell RS-4', async () => {
    const held = await standing()
    await held.built.open(held.built.file('next.json', new Uint8Array([0xff, 0xfe, 0xff])))
    expectToldOnly(held.built, NOT_UTF8)
    await expectNothingLost(held)
  })
})

// Spec: NFR-017, IMPS-2111, IMPS-1050, IF-3, RS-76, SK-11, FR-060
describe('CR-922 W2 -- a write that breaks partway (IMPS-2111)', () => {
  it.each(BROKEN_WRITES)('IMPS-2111: saving over the opened file when $why ($step, $error) tells RS-76 and keeps the file and the document', async ({ step, error }) => {
    const held = await standing()
    const bytes = held.mine.bytes()
    const aborted: string[] = []
    const mend = breakInPlace(held.mine, brokenStream(held.mine, step, error, aborted))
    await held.built.save()
    expectToldOnly(held.built, WRITE_BROKE)
    expect(held.mine.bytes(), 'the file no longer holds what it held').toEqual(bytes)
    expect(aborted, 'the broken stream was left open').toEqual([held.mine.name])
    await expectNothingLost(held)
    mend()
    await expectSaveTargetKept(held)
  })

  // Spec: DI-4
  it.each(BROKEN_WRITES)('IMPS-2111: a first save to a chosen file when $why ($step, $error) tells RS-76 and leaves the file as it was', async ({ step, error }) => {
    const built = await shellStage()
    const before = documentText(built)
    const chosen = built.file('chosen.json', new Uint8Array(0))
    const aborted: string[] = []
    built.browser.toSave.push(withHandle(chosen, brokenStream(chosen, step, error, aborted)))
    await built.save()
    expectToldOnly(built, WRITE_BROKE)
    expect(chosen.bytes()).toEqual(new Uint8Array(0))
    expect(aborted).toEqual([chosen.name])
    expect(documentText(built)).toBe(before)
    const asked = built.browser.saveQuestions()
    built.browser.toSave.push('closed')
    await built.save()
    expect(built.browser.saveQuestions(), 'a file that was never written became the save target').toBe(asked + 1)
  })

  // Spec: RS-1, RS-3
  it.each([
    { why: 'the permission is refused', error: PERMISSION_REFUSED, told: PERMISSION_LAPSED },
    { why: 'the file is gone', error: FILE_GONE, told: NOT_WRITABLE_HERE },
  ])('IMPS-2111: a stream that never opened because $why tells $told, not RS-76, and keeps the file and the document', async ({ error, told }) => {
    const held = await standing()
    const bytes = held.mine.bytes()
    const mend = breakInPlace(held.mine, { createWritable: () => Promise.reject(failure(error)) })
    await held.built.save()
    expectToldOnly(held.built, told)
    expect(held.mine.bytes()).toEqual(bytes)
    await expectNothingLost(held)
    mend()
    await expectSaveTargetKept(held)
  })
})
