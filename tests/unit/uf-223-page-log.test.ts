// File: uf-223-page-log.test: Unit test: UF-223 page-log (the page's levelled log; UC-013 takes back an agent's change).

import { afterEach, describe, expect, it, vi } from 'vitest'

import { logAgentChangeTakenBack, writePageLog } from '../../src/framework/single-html-shell/page-log'

const historyOf = (editedBy: string | undefined) =>
  ({
    done: [{ step: { document: {}, commands: ['setTaskName'], ...(editedBy === undefined ? {} : { editedBy }) }, sizeBytes: 1 }],
    undone: [],
  }) as never

afterEach(() => {
  vi.restoreAllMocks()
})

describe('UF-223 -- one prefix and one level per line', () => {
  it.each([
    ['error', 'error'],
    ['warn', 'warn'],
    ['info', 'info'],
  ] as const)('%s goes to console.%s with its level in the line', (level, method) => {
    const written = vi.spyOn(console, method).mockImplementation(() => undefined)
    writePageLog(level, 'something happened')
    expect(written).toHaveBeenCalledWith(`[grs] [${level}] something happened`)
  })

  it('hands the cause on as its own argument so the console keeps its stack', () => {
    const written = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const cause = new Error('broke')
    writePageLog('error', 'reading a document file broke', cause)
    expect(written).toHaveBeenCalledWith('[grs] [error] reading a document file broke', cause)
  })
})

// Spec: UC-013, FR-031
describe('UF-223 -- the author takes back an AI agent\'s change', () => {
  it('writes one info line naming the agent and its commands', () => {
    const written = vi.spyOn(console, 'info').mockImplementation(() => undefined)
    logAgentChangeTakenBack(historyOf('agent-a'))
    expect(written).toHaveBeenCalledWith('[grs] [info] the author takes back a change by agent-a: setTaskName')
  })

  it('writes nothing when the step taken back is the person\'s own', () => {
    const written = vi.spyOn(console, 'info').mockImplementation(() => undefined)
    logAgentChangeTakenBack(historyOf('user'))
    logAgentChangeTakenBack(historyOf(undefined))
    expect(written).not.toHaveBeenCalled()
  })
})
