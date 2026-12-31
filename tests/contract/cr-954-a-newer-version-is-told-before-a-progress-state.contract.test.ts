// File: cr-954-a-newer-version-is-told-before-a-progress-state.contract.test: CR-954: IMPS-388 and SCN-505, a newer file with a state conflict is refused for its version.

import { describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import { DOWNLOAD_ADDRESS } from '../fixtures/download-address'
import { comparedVersions, minorAfter } from '../fixtures/grs-json-version'
import { TEMPLATE } from '../unit/cr-541-stage'
import { UTF8, reasonWords, settle, shellStage, there, type ShellStage } from './cr-610-file-flow-stage'

type Loose = Record<string, any>

const THIS_BUILD = TEMPLATE.grsJsonVersion as string
const [MAJOR, MINOR, PATCH] = THIS_BUILD.split('.').map(Number) as [number, number, number]
const NEWER_MINOR = minorAfter(THIS_BUILD)
const NEWER_PATCH = `${MAJOR}.${MINOR}.${PATCH + 1}`
const OLDER_MINOR = `${MAJOR}.${MINOR - 1}.0`
const TESTED = '\u8a66\u9a13'
const UNKNOWN_KEY = 'aKeyNoBuildKnows'
const CONFLICTED_AT = '/scheduleData/tasks/0'

/** @purity pure */
function conflicted(version: string, isKeyUnknown = false): string {
  const root = JSON.parse(jsonFromDocument(there())) as Loose
  root['grsJsonVersion'] = version
  const tasks = root['scheduleData'].tasks as Loose[]
  const first = tasks[0]!
  if (isKeyUnknown) tasks.push({ ...structuredClone(first), uid: first['uid'] + 1, siblingIndex: 1, [UNKNOWN_KEY]: 1 })
  Object.assign(first, { name: TESTED, actualFinish: '2026-04-10T17:00:00' })
  return JSON.stringify(root)
}

/** @purity pure */
function suspendedFalse(version: string): string {
  const root = JSON.parse(conflicted(version)) as Loose
  const first = root['scheduleData'].tasks[0] as Loose
  delete first['actualFinish']
  delete first['plannedResume']
  Object.assign(first, { actualStart: '2026-04-06T08:00:00', actualStop: '2026-04-10T17:00:00', isSuspended: false })
  return JSON.stringify(root)
}

/** @purity pure */
function isAtConflicted(pointer: unknown): boolean {
  return `${String(pointer)}/`.startsWith(`${CONFLICTED_AT}/`)
}

/** @purity semi-pure-mutable */
function titleOf(built: ShellStage): unknown {
  return (built.loop.document() as unknown as Loose)['scheduleData'].project.title
}

/** @purity non-pure */
async function imported(text: string): Promise<{ outcome: Loose; built: ShellStage }> {
  const built = await shellStage()
  const api = installAgentApi({ ...built.loop.agentApiSeams(), writerName: 'cr-954-tester', schemaVersion: THIS_BUILD } as never)
  const outcome = await api.importDocument({ grsJsonText: text }) as unknown as Loose
  await settle()
  return { outcome, built }
}

describe('a newer version is told before a progress state (FR-073)', () => {
  // Spec: SCN-505, IMPS-388, RS-64, RS-120, IMPS-1009
  it.each(['drop', 'open'] as const)('SCN-505 a newer minor file with a state conflict, by %s, is refused with RS-64', async (road) => {
    expect(comparedVersions(NEWER_MINOR, THIS_BUILD)).toBeGreaterThan(0)
    const built = await shellStage()
    await built[road](built.file('newer.json', UTF8.encode(conflicted(NEWER_MINOR))))
    const told = built.last().notifications
    const texts = told.map((one) => one.text)
    expect(texts).toContain(reasonWords('RS-64').text.ja)
    expect(texts).not.toContain(reasonWords('RS-120').text.ja)
    const next = (reasonWords('RS-64') as unknown as Loose)['nextStep'].ja as string
    expect(told.flatMap((one) => one.nextSteps)).toContain(next.replace('{downloadUrl}', DOWNLOAD_ADDRESS))
    expect(built.last().openModal).toBeNull()
    expect(titleOf(built)).toBe('Here')
  })

  // Spec: IMPS-388
  it.each(['drop', 'open'] as const)('IMPS-388: a same-version file with a state conflict, by %s, is told RS-120', async (road) => {
    const built = await shellStage()
    await built[road](built.file('same.json', UTF8.encode(conflicted(THIS_BUILD))))
    const texts = built.last().notifications.map((one) => one.text)
    expect(texts).toContain(reasonWords('RS-120').text.ja)
    expect(texts).not.toContain(reasonWords('RS-64').text.ja)
    expect(titleOf(built)).toBe('Here')
  })

  // Spec: IMPS-388, IMPS-1007
  it.each([
    { state: 'a newer minor version', version: NEWER_MINOR, isKeyUnknown: false },
    { state: 'a newer patch version', version: NEWER_PATCH, isKeyUnknown: false },
    { state: 'a newer minor version and an unknown key', version: NEWER_MINOR, isKeyUnknown: true },
  ])('IMPS-388: documentFromJson refuses $state with a state conflict as RS-64, without the conflict', ({ version, isKeyUnknown }) => {
    const decoded = documentFromJson(conflicted(version, isKeyUnknown), THIS_BUILD)
    expect(decoded.ok).toBe(false)
    if (decoded.ok) return
    expect(decoded.reason).toBe('RS-64')
    expect(decoded.faults.filter((one) => isAtConflicted(one.at))).toEqual([])
    expect(decoded.repair).toBeUndefined()
  })

  // Spec: IMPS-388
  it.each([
    { state: 'the same version', version: THIS_BUILD },
    { state: 'an older minor version', version: OLDER_MINOR },
  ])('IMPS-388: documentFromJson refuses $state with a state conflict as RS-120', ({ version }) => {
    const decoded = documentFromJson(conflicted(version), THIS_BUILD)
    expect(decoded.ok).toBe(false)
    if (!decoded.ok) expect(decoded.reason).toBe('RS-120')
  })

  // Spec: SCN-525, IMPS-388, RS-64, RS-120
  it.each([
    { state: 'a newer minor version', version: NEWER_MINOR, reason: 'RS-64' },
    { state: 'the same version', version: THIS_BUILD, reason: 'RS-120' },
  ])('IMPS-388: documentFromJson refuses $state holding isSuspended false as $reason', ({ version, reason }) => {
    const decoded = documentFromJson(suspendedFalse(version), THIS_BUILD)
    expect(decoded.ok).toBe(false)
    if (decoded.ok) return
    expect(decoded.reason).toBe(reason)
    expect(decoded.repair).toBeUndefined()
  })

  // Spec: IMPS-388, AV-4
  it.each([
    { state: 'a newer minor version', version: NEWER_MINOR },
    { state: 'a newer patch version', version: NEWER_PATCH },
  ])('IMPS-388: importDocument refuses $state with a state conflict as grsJsonVersionTooNew, with no documentFaults', async ({ version }) => {
    const { outcome, built } = await imported(conflicted(version))
    expect(outcome).toMatchObject({ isAccepted: false, refusal: { reason: 'grsJsonVersionTooNew' } })
    expect(outcome['refusal']).not.toHaveProperty('documentFaults')
    expect(titleOf(built)).toBe('Here')
  })

  // Spec: IMPS-388
  it('IMPS-388: importDocument keeps the state conflict out of documentFaults of a newer file with an unknown key', async () => {
    const { outcome } = await imported(conflicted(NEWER_MINOR, true))
    expect(outcome).toMatchObject({ isAccepted: false, refusal: { reason: 'grsJsonVersionTooNew' } })
    const faults = (outcome['refusal'].documentFaults ?? []) as Loose[]
    expect(faults.filter((one) => isAtConflicted(one['jsonPointer']))).toEqual([])
  })

  // Spec: IMPS-388, AV-4
  it('IMPS-388: importDocument refuses the same version with a state conflict as documentInvalid', async () => {
    const { outcome, built } = await imported(conflicted(THIS_BUILD))
    expect(outcome).toMatchObject({ isAccepted: false, refusal: { reason: 'documentInvalid' } })
    expect(titleOf(built)).toBe('Here')
  })
})
