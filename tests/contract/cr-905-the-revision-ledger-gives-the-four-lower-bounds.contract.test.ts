// File: cr-905-the-revision-ledger-gives-the-four-lower-bounds.contract.test: CR-905 wave 3: the Agent API revision ledger gives the four lower bounds of AG-12 (7), and the generator stops on a ledger that would break them.

import { spawnSync } from 'node:child_process'

import { describe, expect, it, vi } from 'vitest'

import { readRepoFile } from '../spec-files'

const GENERATOR_RUN_TIMEOUT_MS = 20_000
vi.setConfig({ testTimeout: GENERATOR_RUN_TIMEOUT_MS })

interface Ran {
  readonly status: number | null
  readonly out: string
}

type Row = Readonly<Record<string, string>>

const lowerBoundsOf = (rows: readonly Row[], ownVersion: string): Ran => {
  const body = [
    'import json, sys',
    "sys.path.insert(0, 'tools')",
    'import generate_agent_api as generator',
    `print(json.dumps(generator.lower_bounds(json.loads(sys.argv[1]), sys.argv[2]), sort_keys=True))`,
  ].join('\n')
  const ran = spawnSync('python', ['-c', body, JSON.stringify(rows), ownVersion], {
    cwd: process.cwd(),
    encoding: 'utf8',
    env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
  })
  expect(ran.error, 'python could not be started').toBeUndefined()
  return { status: ran.status, out: `${ran.stdout}${ran.stderr}` }
}

const boundsOf = (rows: readonly Row[], ownVersion: string): unknown => {
  const ran = lowerBoundsOf(rows, ownVersion)
  expect(ran.status, ran.out).toBe(0)
  return JSON.parse(ran.out) as unknown
}

const bounds = (minimumRelay: string, recommendedRelay: string, minimumPage: string, recommendedPage: string): unknown => ({
  minimumRelayAgentApiVersion: minimumRelay,
  recommendedRelayAgentApiVersion: recommendedRelay,
  minimumPageAgentApiVersion: minimumPage,
  recommendedPageAgentApiVersion: recommendedPage,
})

const MANUSCRIPT = JSON.parse(readRepoFile('docs/spec/_source/agent-api-revisions.json', 'utf8')) as { readonly revisions: readonly Row[] }
const OWN_VERSION = (JSON.parse(readRepoFile('docs/spec/_source/agent-api-members.json', 'utf8')) as { readonly version: string }).version

// Spec: AG-1, AG-12
describe('AG-1 / AG-12 (7): the four lower bounds come from the revision ledger (CR-905 12.3)', () => {
  it('the ledger of the tree ends at the own version, and its bounds are never newer than the own version', () => {
    expect(MANUSCRIPT.revisions.at(-1)?.['agentApiVersion']).toBe(OWN_VERSION)
    const found = boundsOf(MANUSCRIPT.revisions, OWN_VERSION) as Readonly<Record<string, string>>
    expect(found).toEqual(bounds('4.0.0', '4.2.0', '4.0.0', '4.2.0'))
    for (const bound of Object.values(found)) expect(bound.localeCompare(OWN_VERSION, 'en', { numeric: true })).toBeLessThanOrEqual(0)
  })

  it('one row and nothing to refuse or recommend: all four bounds are the first version', () => {
    expect(boundsOf([{ agentApiVersion: '1.0.0' }], '1.0.0')).toEqual(bounds('1.0.0', '1.0.0', '1.0.0', '1.0.0'))
  })

  it('a refuse row raises the minimum; a recommendUpdate row raises the recommended version only', () => {
    const rows = [
      { agentApiVersion: '1.0.0' },
      { agentApiVersion: '1.1.0', whenRelayIsOlder: 'refuse' },
      { agentApiVersion: '1.2.0', whenRelayIsOlder: 'recommendUpdate', whenPageIsOlder: 'recommendUpdate' },
      { agentApiVersion: '1.2.1' },
    ]
    expect(boundsOf(rows, '1.2.1')).toEqual(bounds('1.1.0', '1.2.0', '1.0.0', '1.2.0'))
  })

  it('the rows compare as three integers: 1.10.0 comes after 1.9.0', () => {
    const rows = [{ agentApiVersion: '1.0.0' }, { agentApiVersion: '1.9.0' }, { agentApiVersion: '1.10.0', whenPageIsOlder: 'refuse' }]
    expect(boundsOf(rows, '1.10.0')).toEqual(bounds('1.0.0', '1.0.0', '1.10.0', '1.10.0'))
  })

  it('a row that raises the major and refuses both ways raises both minimums', () => {
    const rows = [{ agentApiVersion: '1.0.0' }, { agentApiVersion: '2.0.0', whenRelayIsOlder: 'refuse', whenPageIsOlder: 'refuse' }]
    expect(boundsOf(rows, '2.0.0')).toEqual(bounds('2.0.0', '2.0.0', '2.0.0', '2.0.0'))
  })
})

// Spec: AG-1, AG-12
describe('AG-1: the generator stops on a ledger that would break the bounds (CR-905 12.3)', () => {
  it.each([
    ['a first row that is not 1.0.0', [{ agentApiVersion: '1.1.0' }], '1.1.0', 'the first row must be 1.0.0'],
    ['rows not in ascending order', [{ agentApiVersion: '1.0.0' }, { agentApiVersion: '1.2.0' }, { agentApiVersion: '1.1.0' }], '1.1.0', 'must rise strictly'],
    ['the same version twice', [{ agentApiVersion: '1.0.0' }, { agentApiVersion: '1.0.0' }], '1.0.0', 'must rise strictly'],
    ['a last row that is not the own version', [{ agentApiVersion: '1.0.0' }, { agentApiVersion: '1.1.0' }], '1.0.0', 'the last row is 1.1.0'],
    ['a major raise that refuses one way only', [{ agentApiVersion: '1.0.0' }, { agentApiVersion: '2.0.0', whenRelayIsOlder: 'refuse' }], '2.0.0', 'raises the major'],
    ['a major raise that only recommends', [{ agentApiVersion: '1.0.0' }, { agentApiVersion: '2.0.0', whenRelayIsOlder: 'recommendUpdate', whenPageIsOlder: 'refuse' }], '2.0.0', 'raises the major'],
  ] as const)('%s -> stops', (_, rows, ownVersion, said) => {
    const ran = lowerBoundsOf(rows, ownVersion)
    expect(ran.status).toBe(1)
    expect(ran.out).toContain(said)
  })
})
