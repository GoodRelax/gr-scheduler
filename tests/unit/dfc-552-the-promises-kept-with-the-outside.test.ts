// File: dfc-552-the-promises-kept-with-the-outside.test: DFC-552 (3)(4): a newer-version document handed to the Agent API is opened and told, and the browser clipboard never throws.

import { afterEach, describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import type { ScreenPart } from '../../src/adapter/screen-renderer/screen-renderer'
import { browserClipboard } from '../../src/framework/browser-clipboard/browser-clipboard'
import { minorAfter } from '../fixtures/grs-json-version'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'
import { keyOf, taskGroupDocument, shell, TEMPLATE, type ShellBench } from './cr-541-stage'

const benches: ShellBench[] = []
afterEach(() => {
  for (const one of benches.splice(0)) one.restore()
})

// Why: the next minor of the version this build knows is read by its contents (IMPS-1001, CR-905).
const NEWER_VERSION = minorAfter(String(TEMPLATE.grsJsonVersion))
const G1 = '55200000-0000-4000-8000-000000000001'
const REPLACE_ENTRANCE = 'IC-71'
const PROCEED_KEY = 'Y'
const NO_UNREADABLE_COLUMN_REASON = 'RS-63'

const later = (): Promise<void> => new Promise((done) => setTimeout(done, 30))

const takeOnChooser = (built: ShellBench, icon: string): void => {
  built.aim({ part: 'Open As Dialog', entry: icon, format: null, taskGroupId: null, resourceUid: null, dividerPanel: null, notificationDismissKey: null } as ScreenPart)
  built.click(80, 120)
  built.aim(null)
}

const newerDocument = (): Record<string, any> => {
  const document = taskGroupDocument([{ id: G1, parentId: null }])
  document['grsJsonVersion'] = NEWER_VERSION
  document['scheduleData'].project.title = 'A plan from a newer build'
  return grsJsonFileOf(document)
}

// Spec: FR-073, FR-022, AM-8, RS-63
describe('FR-073 / FR-022 / AM-8 (DFC-552 3) -- a newer version handed to importDocument is received and opened, in every shape', () => {
  const shapes: readonly (readonly [string, (document: Record<string, any>) => unknown])[] = [
    ['{ grsJsonText }', (document) => ({ grsJsonText: JSON.stringify(document) })],
    ['{ document }', (document) => ({ document })],
    ['the bare document', (document) => document],
  ]

  it.each(shapes)('%s: not refused for its version, opened on the person\'s Replace, and RS-63 told', async (_name, shape) => {
    const built = shell(taskGroupDocument([{ id: G1, parentId: null }]))
    benches.push(built)
    const api = installAgentApi({ ...built.loop.agentApiSeams(), writerName: 'dfc-552', schemaVersion: TEMPLATE.grsJsonVersion } as never)
    let outcome: any = 'pending'
    void api.importDocument(shape(newerDocument()) as never).then((value) => {
      outcome = value
    })
    await later()
    built.send(keyOf('x'))
    // Why: AG-12 (6) returns as soon as the person is asked, so the call is no longer pending here.
    expect(outcome?.pendingQuestion, 'FR-073 MUST NOT refuse a newer version; AG-12 (6) returns once the person is asked').toBe('openAsQuestion')
    expect((built.last().openModal as { surface?: string } | null)?.surface, 'the document waits at the Open As Dialog').toBe('Open As Dialog')
    takeOnChooser(built, REPLACE_ENTRANCE)
    await later()
    built.send(keyOf(PROCEED_KEY))
    await later()
    built.send(keyOf('x'))
    expect(outcome.isAccepted, JSON.stringify(outcome)).toBe(true)
    expect(built.loop.document().scheduleData.project?.title).toBe('A plan from a newer build')
    expect(
      built.last().notifications.some((one: any) => String(one.dismissKey).includes(NO_UNREADABLE_COLUMN_REASON)),
      'FR-073: nothing unreadable, so it opens without asking and tells RS-63',
    ).toBe(true)
  })
})

// Spec: IF-5, IO-6, CHN-9
describe('IF-5 / IO-6 / CHN-9 (DFC-552 4) -- the browser clipboard answers a refusal and does not throw', () => {
  const text = { kind: 'text', text: 'hello' } as never

  it('a write the browser accepts answers ok', async () => {
    const written: string[] = []
    const clipboard = browserClipboard({ writeText: async (value) => void written.push(value) })
    expect((await clipboard.writeClipboardContent(text)).ok).toBe(true)
    expect(written).toEqual(['hello'])
  })

  it('a write refused for want of a user gesture, and a write that failed otherwise, are both answered and told apart', async () => {
    const refusal = Object.assign(new Error('not allowed'), { name: 'NotAllowedError' })
    const refused = await browserClipboard({ writeText: () => Promise.reject(refusal) }).writeClipboardContent(text)
    const failed = await browserClipboard({ writeText: () => Promise.reject(new Error('disk full')) }).writeClipboardContent(text)
    expect(refused.ok).toBe(false)
    expect(failed.ok).toBe(false)
    expect((refused as { fault: string }).fault, 'a refusal is not a failure').not.toBe((failed as { fault: string }).fault)
  })

  it('a browser with no clipboard at all answers a fault', async () => {
    const answer = await browserClipboard(undefined).writeClipboardContent(text)
    expect(answer.ok).toBe(false)
  })
})
