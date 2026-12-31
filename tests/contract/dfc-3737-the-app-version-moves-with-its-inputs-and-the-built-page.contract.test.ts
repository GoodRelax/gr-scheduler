// File: dfc-3737-the-app-version-moves-with-its-inputs-and-the-built-page.contract.test: DFC-3737: artifact_versions.mjs holds the GRS HTML version (10-versions.md section 2) to its inputs and built page.

import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

// Why: each test runs git and the tools in a copy outside the tree, many processes a case (JDG-3116 set 20 s). MEASURED 2026-12-04
// Why: (DFC-3863): alone the slowest case takes 5-7 s (cr-820 and dfc-3737, two runs each); in GT-2 #34 run 4
// Why: (192a944ed, about 30% CPU) the same cases took 18-23 s and two hit 20 s. 60 s is 3x that, and a hang still stops.
vi.setConfig({ testTimeout: 60_000 })

const VERSIONS_TOOL = join(process.cwd(), 'tools', 'artifact_versions.mjs')
const VERSIONS_FILE = join('tools', 'artifact-versions.json')
const APP_PAGE = join('dist', 'index.html')
const FIRST_AT = '2026-01-01T00:00:00Z'
const LATER_AT = '2026-02-01T00:00:00Z'

const roots: string[] = []

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

function put(root: string, path: string, text: string): void {
  const full = join(root, path)
  mkdirSync(dirname(full), { recursive: true })
  writeFileSync(full, text, 'utf8')
}

function git(root: string, args: string[], at?: string): void {
  const env: NodeJS.ProcessEnv = { ...process.env }
  if (at !== undefined) {
    env['GIT_AUTHOR_DATE'] = at
    env['GIT_COMMITTER_DATE'] = at
  }
  const done = spawnSync('git', ['-c', 'user.name=dfc3737', '-c', 'user.email=dfc3737@example.invalid', '-c', 'commit.gpgsign=false', ...args], {
    cwd: root,
    env,
    encoding: 'utf8',
  })
  if (done.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${done.stderr}`)
}

function tool(root: string, args: string[]): { status: number | null; output: string } {
  const done = spawnSync(process.execPath, [VERSIONS_TOOL, ...args], {
    cwd: root,
    env: { ...process.env, GRS_ARTIFACT_ROOT: root },
    encoding: 'utf8',
  })
  return { status: done.status, output: `${done.stdout}${done.stderr}` }
}

const versionsText = (appAt: string): string =>
  `${JSON.stringify({ grsAppBuiltAt: appAt, grsAppInputs: ['src', 'index.html'] }, null, 1)}\n`

const pageStamped = (at: string): string => `<!doctype html><head><meta charset="utf-8"><meta name="grs-built-at" content="${at}"></head>\n`

// Why: the first commit holds the inputs, the version and the page built with it, the state a bump and a build leave.
function repoWithBuiltPage(): string {
  const root = mkdtempSync(join(tmpdir(), 'grs-dfc3737-'))
  roots.push(root)
  git(root, ['init', '-q'])
  put(root, 'src/main.ts', 'export const one = 1\n')
  put(root, 'index.html', '<!doctype html>\n')
  put(root, VERSIONS_FILE, versionsText(FIRST_AT))
  put(root, APP_PAGE, pageStamped(FIRST_AT))
  git(root, ['add', '-A'])
  git(root, ['commit', '-q', '-m', 'inputs, version and page'], FIRST_AT)
  return root
}

// Spec: FR-150, AG-12, IMPS-2011
describe('DFC-3737 the grsApp version (10-versions.md section 2)', () => {
  it('inputs, the version and the page built with it are green', () => {
    const answer = tool(repoWithBuiltPage(), ['check'])
    expect(answer.status, answer.output).toBe(0)
  })

  it('a committed src change without a bump of grsAppBuiltAt is red and names grsApp', () => {
    const root = repoWithBuiltPage()
    put(root, 'src/main.ts', 'export const one = 2\n')
    git(root, ['add', '-A'])
    git(root, ['commit', '-q', '-m', 'change src'], LATER_AT)
    const answer = tool(root, ['check'])
    expect(answer.status).toBe(1)
    expect(answer.output).toMatch(/^FAIL .*grsApp/m)
  })

  it('bump grsApp writes the commit time of the newest input commit', () => {
    const root = repoWithBuiltPage()
    put(root, 'src/main.ts', 'export const one = 2\n')
    git(root, ['add', '-A'])
    git(root, ['commit', '-q', '-m', 'change src'], LATER_AT)
    const answer = tool(root, ['bump', 'grsApp'])
    expect(answer.status, answer.output).toBe(0)
    const versions = JSON.parse(readFileSync(join(root, VERSIONS_FILE), 'utf8')) as { grsAppBuiltAt: string }
    expect(versions.grsAppBuiltAt).toBe(LATER_AT)
  })

  it('a bump that was not followed by a build is red: the page still carries the old version', () => {
    const root = repoWithBuiltPage()
    put(root, VERSIONS_FILE, versionsText(LATER_AT))
    git(root, ['add', '-A'])
    git(root, ['commit', '-q', '-m', 'bump only'], LATER_AT)
    const answer = tool(root, ['check'])
    expect(answer.status).toBe(1)
    expect(answer.output).toContain(`carries build version ${FIRST_AT} but grsAppBuiltAt is ${LATER_AT}`)
  })

  it('a page built with no version meta is red', () => {
    const root = repoWithBuiltPage()
    put(root, APP_PAGE, '<!doctype html><head><meta charset="utf-8"></head>\n')
    git(root, ['add', '-A'])
    git(root, ['commit', '-q', '-m', 'page without meta'], LATER_AT)
    const answer = tool(root, ['check'])
    expect(answer.status).toBe(1)
    expect(answer.output).toContain('carries build version (none)')
  })

  it('a file without grsAppInputs is checked for the keys it holds only (the older files keep working)', () => {
    const root = mkdtempSync(join(tmpdir(), 'grs-dfc3737-'))
    roots.push(root)
    git(root, ['init', '-q'])
    put(root, 'src/main.ts', 'export const one = 1\n')
    put(root, VERSIONS_FILE, `${JSON.stringify({ grSchedulerRelayBuiltAt: FIRST_AT, grSchedulerRelayInputs: ['src'] }, null, 1)}\n`)
    git(root, ['add', '-A'])
    git(root, ['commit', '-q', '-m', 'relay only'], FIRST_AT)
    const answer = tool(root, ['check'])
    expect(answer.status, answer.output).toBe(0)
    expect(answer.output).toContain('1 artifact version(s)')
  })

  it('the repository file holds grsApp with the inputs of the GRS HTML', () => {
    const file = JSON.parse(readFileSync(join(process.cwd(), VERSIONS_FILE), 'utf8')) as {
      grsAppBuiltAt: string
      grsAppInputs: string[]
    }
    expect(file.grsAppBuiltAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/)
    expect([...file.grsAppInputs].sort()).toEqual(['index.html', 'package-lock.json', 'src', 'vite.config.ts'])
  })
})
