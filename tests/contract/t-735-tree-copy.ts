// File: t-735-tree-copy: A throwaway copy of the trees the manuscript generators read, so a case can break a manuscript and run a generator's --check.

import { spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export interface TreeCopy {
  readonly root: string
  read(relative: string): string
  write(relative: string, text: string): void
  check(script: string): { readonly status: number | null; readonly said: string }
  remove(): void
}

// Why: the generators find the manuscripts, their schemas and src beside their own file, so these trees are copied as they sit.
const TREES = ['tools', join('docs', 'spec'), join('docs', 'development-rules', 'manuscript-schemas'), 'src']

/** @purity non-pure */
export function copyTree(): TreeCopy {
  const root = mkdtempSync(join(tmpdir(), 'grs-generator-'))
  for (const tree of TREES) cpSync(join(process.cwd(), tree), join(root, tree), { recursive: true })
  return {
    root,
    read: (relative) => readFileSync(join(root, relative), 'utf8'),
    write: (relative, text) => writeFileSync(join(root, relative), text, 'utf8'),
    check: (script) => {
      const run = spawnSync('python', [script, '--check'], { cwd: root, encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } })
      return { status: run.status, said: `${run.stdout ?? ''}${run.stderr ?? ''}` }
    },
    remove: () => rmSync(root, { recursive: true, force: true }),
  }
}
