// File: cli-review.test: Checks launcher diagnostics, the documented workflow, and publication annotations.

import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { expect, it, vi } from 'vitest'

// @ts-expect-error -- The JavaScript launcher ships without a TypeScript declaration.
import { launcherFailureMessageOf } from '../../../tools/grs-cli/grs-cli.mjs'
import { runNamedFileOperation } from '../../../tools/grs-cli/file-messages'

const sourceOf = (path: string): string => readFileSync(join(process.cwd(), path), 'utf8')
const nodeIoSource = sourceOf('tools/grs-cli/node-io.ts')
const readme = sourceOf('tools/grs-cli/README.md')
const coreTests = sourceOf('tests/unit/grs-cli/grs-cli-core.test.ts')

it('guards a single PowerShell request before replacing its stamp and writing',
  /** @purity non-pure */
  () => {
    const workflow = [
      "$request = Get-Content 'changes.json' -Raw | ConvertFrom-Json",
      "$previewJson = $request | ConvertTo-Json -Depth 100 | node $cli applyCommands 'Plan.json' --request - --dryRun | Out-String",
      "if ($LASTEXITCODE -ne 0) { throw 'Dry run failed' }",
      '$preview = $previewJson | ConvertFrom-Json',
      "if ($preview.outcome.isAccepted -ne $true) { throw 'Dry run refused' }",
      '$request | Add-Member -NotePropertyName expectedStamp -NotePropertyValue $preview.expectedStamp -Force',
      "$request | ConvertTo-Json -Depth 100 | node $cli applyCommands 'Plan.json' --request - --writerName 'Planner'",
    ]
    const readmeLines = readme.split(/\r?\n/).map((line) => line.trim())
    expect(readmeLines.filter((line) => workflow.includes(line))).toEqual(workflow)
    expect(readme.match(/Get-Content 'changes\.json'/g)).toHaveLength(1)
  },
)

it('names the logical bundle when creating its temporary directory fails',
  /** @purity non-pure */
  () => {
    const directory = mkdtempSync(join(tmpdir(), 'grs-'))
    try {
      const createBundleDirectory = vi.fn(() => mkdtempSync(join(directory, 'missing', 'grs-')))
      expect(createBundleDirectory).toThrow()
      const message = launcherFailureMessageOf(createBundleDirectory.mock.results[0]?.value)
      expect(message).toBe('cli.mjs: no such file')
      expect(message).not.toContain(directory)
    } finally {
      rmSync(directory, { force: true, recursive: true })
    }
  },
)

it('uses command names for staging and executing file publication',
  /** @purity non-pure */
  () => {
    const publish = vi.fn(() => 'published')
    expect(runNamedFileOperation('plan.json', [], publish)).toBe('published')
    expect(publish).toHaveBeenCalledTimes(1)
    expect(nodeIoSource).toMatch(/function stageAndPublishFile</)
  },
)

it('marks the injected backup rename failure as non-pure',
  /** @purity non-pure */
  () => {
    expect(coreTests).toMatch(/\/\*\* @purity non-pure \*\/\s*\(from, to\) => \{ throw new Error\(`backup rename failed/)
  },
)
