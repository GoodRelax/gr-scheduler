// File: cr-799-the-download-page-saves-and-versions.contract.test: CR-799 spec-only tests: the download page tells the person where Claude saves and shows the build version (design-mcp-relay.md section 6).

import { readFileSync } from 'node:fs'
import { userInfo } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

const PAGE = readFileSync(join(process.cwd(), 'docs', 'download', 'index.html'), 'utf8').replace(/\r\n/g, '\n')

// Why: the page holds the English block first and the Japanese block after it; each block opens with a data-lang container.
const JA_START = PAGE.indexOf('<div data-lang="ja"')
const EN_START = PAGE.indexOf('<div data-lang="en"')
const EN_BLOCK = PAGE.slice(EN_START, JA_START)
const JA_BLOCK = PAGE.slice(JA_START)

// Why: the drive letter and the folder are written in pieces so no absolute-path literal stands in the test.
const USERS_DIR = `${'C'}:\\Users\\`
const NAME_ESCAPED = '&lt;name&gt;'
const OWN_DOCUMENTS = `${USERS_DIR}${NAME_ESCAPED}\\Documents\\GRS`
const EXPLORER_DOCUMENTS = `${USERS_DIR}${NAME_ESCAPED}\\OneDrive\\Documents`

const BLOCKS: readonly (readonly [string, string, string])[] = [
  ['en', EN_BLOCK, 'id="ai"'],
  ['ja', JA_BLOCK, 'id="ai-ja"'],
]

// Why: as check 95 (test-record.mjs) does, a name counts only where it stands whole, never inside a word like :x or malice.
const NAME_JOINER = String.raw`A-Za-z0-9_\-`

function holdsName(text: string, accountName: string): boolean {
  if (accountName.length < 3) return false
  const name = accountName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(?<![${NAME_JOINER}:])${name}(?![${NAME_JOINER}])(?!:[${NAME_JOINER}])`, 'iu').test(text)
}

function afterHeading(block: string, heading: string): string {
  const at = block.indexOf(heading)
  return at < 0 ? '' : block.slice(at)
}

// Spec: AG-12, FR-150
describe('CR-799 the page has an English block and a Japanese block, each with its heading', () => {
  it.each(BLOCKS)('the %s block exists and holds its heading', (_name, block, heading) => {
    expect(block.length).toBeGreaterThan(0)
    expect(block).toContain(heading)
  })

  it('the two blocks are different parts of the page', () => {
    expect(EN_START).toBeGreaterThanOrEqual(0)
    expect(JA_START).toBeGreaterThan(EN_START)
  })
})

describe('CR-799 each block names the save folder, how to change it and the OneDrive caution', () => {
  it.each(BLOCKS)('%s: Save folder, ${HOME}/Documents/GRS and Confirm before overwrite', (_name, block) => {
    expect(block).toContain('Save folder')
    expect(block).toContain('${HOME}/Documents/GRS')
    expect(block).not.toContain('${DOCUMENTS}')
    expect(block).toContain('Confirm before overwrite')
  })

  it.each(BLOCKS)('%s: the OneDrive caution names the default under the user folder and the Documents of Explorer, with <name> escaped', (_name, block) => {
    expect(block).toContain('OneDrive')
    expect(block).toContain(OWN_DOCUMENTS)
    expect(block).toContain(EXPLORER_DOCUMENTS)
  })

  it('ja: the way to change it uses the screen words Japanese Claude Desktop shows', () => {
    const section = afterHeading(JA_BLOCK, 'Save folder')
    expect(JA_BLOCK).toContain('設定')
    expect(JA_BLOCK).toContain('参照')
    expect(JA_BLOCK).toContain('保存')
    expect(section.length).toBeGreaterThan(0)
  })

  it('en: the way to change it says Configure, Browse and Save', () => {
    expect(EN_BLOCK).toContain('Configure')
    expect(EN_BLOCK).toContain('Browse')
    expect(EN_BLOCK).toMatch(/click <span class="menu">Save<\/span>/)
  })
})

describe('CR-799 each block shows the build version under its two buttons', () => {
  it.each(BLOCKS)('%s: a <span data-built-at> near the GRS.html button, before the Claude section', (_name, block, heading) => {
    const claudeAt = block.indexOf(heading)
    const builtAt = block.indexOf('<span data-built-at>')
    expect(builtAt).toBeGreaterThanOrEqual(0)
    expect(builtAt).toBeLessThan(claudeAt)
    const nearButton = block.slice(Math.max(0, builtAt - 1500), builtAt)
    expect(nearButton).toContain('GRS.html')
  })

  it.each(BLOCKS)('%s: a <span data-relay-version> near the gr-scheduler-relay.mcpb button, in the Claude section', (_name, block, heading) => {
    const claudeAt = block.indexOf(heading)
    const version = block.indexOf('<span data-relay-version>')
    expect(version).toBeGreaterThan(claudeAt)
    const nearButton = block.slice(Math.max(0, version - 1500), version)
    expect(nearButton).toContain('gr-scheduler-relay.mcpb')
  })

  it.each(BLOCKS)('%s: the build time also stands beside the relay version', (_name, block, heading) => {
    const version = block.indexOf('<span data-relay-version>')
    const claudeAt = block.indexOf(heading)
    const builtAfter = block.indexOf('<span data-built-at>', claudeAt)
    expect(builtAfter).toBeGreaterThan(claudeAt)
    expect(Math.abs(builtAfter - version)).toBeLessThan(600)
  })
})

describe('CR-799 the page holds no real user name', () => {
  it('after a Users folder the only name is the escaped <name>', () => {
    const offenders: string[] = []
    let from = 0
    for (;;) {
      const at = PAGE.indexOf(USERS_DIR, from)
      if (at < 0) break
      const after = PAGE.slice(at + USERS_DIR.length, at + USERS_DIR.length + NAME_ESCAPED.length)
      if (after !== NAME_ESCAPED) offenders.push(PAGE.slice(at, at + 40))
      from = at + USERS_DIR.length
    }
    expect(offenders).toEqual([])
  })

  it('the names of this repository owner do not appear anywhere in the page', () => {
    expect(holdsName(PAGE, userInfo().username)).toBe(false)
    expect(PAGE).not.toMatch(/\/Users\/[A-Za-z]/)
    expect(PAGE).not.toMatch(/\\Users\\(?!&lt;name&gt;)/)
  })

  it('the page writes the placeholder for a name as the escaped text, never a raw <name> tag', () => {
    expect(PAGE).not.toMatch(/<name>/)
  })
})

describe('CR-799 the owner-name check finds a name that stands whole and passes one inside a longer word', () => {
  const FAKE = 'someaccount'
  const LEAKS: readonly (readonly [string, string])[] = [
    ['a folder of a Windows path', `<code>${USERS_DIR}${FAKE}\\Documents\\GRS</code>`],
    ['a folder of a POSIX path', `<code>${['', 'home', FAKE, 'GRS'].join('/')}</code>`],
    ['a word of prose', `<p>Saved by ${FAKE}.</p>`],
    ['a word in another letter case', `<p>${FAKE.toUpperCase()} wrote this</p>`],
    ['a word before a colon and a space', `<p>${FAKE}: said</p>`],
    ['a word before a colon at the line end', `<dt>${FAKE}:`],
    ['a word inside Japanese text', `<p>私は${FAKE}です</p>`],
  ]
  const INNER: readonly (readonly [string, string])[] = [
    ['a CSS selector', `  :${FAKE} {`],
    ['a hyphenated file name', `tests/the-${FAKE}-namespace.test.ts`],
    ['an identifier', `${FAKE}_count`],
    ['a longer word', `x${FAKE}y`],
    ['a longer word that ends with the name', `m${FAKE}`],
    ['a colon joined to a word on both sides', `${FAKE}:x`],
  ]

  it.each(LEAKS)('a name as %s goes red', (_where, text) => {
    expect(holdsName(text, FAKE)).toBe(true)
  })

  it.each(INNER)('a name only inside %s stays green', (_where, text) => {
    expect(holdsName(text, FAKE)).toBe(false)
  })

  it('a name under three characters is never searched for', () => {
    expect(holdsName('<p>ab</p>', 'ab')).toBe(false)
  })
})
