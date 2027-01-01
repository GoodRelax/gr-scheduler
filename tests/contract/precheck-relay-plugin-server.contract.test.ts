// File: precheck-relay-plugin-server.contract.test: Hold the exemption of the bundled relay from the hand-edit trap of tools/precheck.py to the files that build_relay_plugin.mjs writes.

import { spawnSync } from 'node:child_process'
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const ROOT = process.cwd()
const RUN_TIMEOUT_MS = 30_000
const SERVER_PATH = 'plugins/gr-scheduler/server/gr-scheduler-relay.mjs'
const COPIED_PATHS = ['LICENSE', 'NOTICE', 'tools/relay-plugin', 'tools/build_relay_plugin.mjs', 'dist-relay/gr-scheduler-relay.mcpb', 'dist-relay/gr-scheduler-cli.mjs', 'src/framework/mcp-relay-server/save-folder-permission.ts']

const READ_TRAP = String.raw`
import json
import os
import sys

sys.path.insert(0, 'tools')
import precheck

precheck.ROOT = sys.argv[1]
if sys.argv[2] == 'nodeIsMissing':
    os.environ['PATH'] = sys.argv[1]
path = precheck.RELAY_PLUGIN_SERVER_PATH
with open(os.path.join(sys.argv[1], path), encoding='utf-8') as file:
    lines = file.read().split('\n')
assert precheck.is_generated(path, lines)
print(json.dumps(precheck.trap_generated_edit(path, lines, [path])))
`

let root = ''

/** @purity non-pure */
function readTrapFindings(nodeState: 'nodeIsPresent' | 'nodeIsMissing'): string[] {
  const ran = spawnSync('python', ['-B', '-c', READ_TRAP, root, nodeState], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: RUN_TIMEOUT_MS,
    env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
  })
  if (ran.status !== 0) throw new Error(ran.stderr)
  return JSON.parse(ran.stdout) as string[]
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'precheck-relay-plugin-'))
  for (const name of COPIED_PATHS) {
    mkdirSync(dirname(join(root, name)), { recursive: true })
    cpSync(join(ROOT, name), join(root, name), { recursive: true })
  }
  const written = spawnSync(process.execPath, ['tools/build_relay_plugin.mjs'], { cwd: root, encoding: 'utf8', timeout: RUN_TIMEOUT_MS })
  if (written.status !== 0) throw new Error(written.stderr)
}, RUN_TIMEOUT_MS)

afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

describe('the hand-edit trap on the bundled relay of the plugin', () => {
  it('passes the file that build_relay_plugin.mjs wrote, with no manuscript in the same diff', () => {
    expect(readTrapFindings('nodeIsPresent')).toEqual([])
  }, RUN_TIMEOUT_MS)

  it('is red for a hand edit of the file, and names the command that rebuilds it', () => {
    appendFileSync(join(root, SERVER_PATH), '// edited by hand\n')
    const findings = readTrapFindings('nodeIsPresent')
    expect(findings).toHaveLength(1)
    expect(findings[0]).toContain('npm run build:relay-plugin')
  }, RUN_TIMEOUT_MS)

  it('is red when Node.js cannot be started, because nothing then proves the file', () => {
    expect(readTrapFindings('nodeIsMissing')).toHaveLength(1)
  }, RUN_TIMEOUT_MS)
})
