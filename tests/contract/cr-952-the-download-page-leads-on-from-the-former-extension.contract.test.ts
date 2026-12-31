// File: cr-952-the-download-page-leads-on-from-the-former-extension.contract.test: CR-952: SCN-561, the download page tells a user of the extension under its former name how to move to GoodRelax Scheduler Relay.

import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { readRepoFile } from '../spec-files'

const PAGE = readRepoFile(join(process.cwd(), 'docs', 'download', 'index.html'), 'utf8')
const FORMER_NAME = 'GRS Relay' // Why: CR-952 former name, the one a person sees in the extension list.

const LANGUAGES = [
  { language: 'en', uninstall: 'uninstall', install: 'install GoodRelax Scheduler Relay', again: 'again' },
  { language: 'ja', uninstall: 'アンインストール', install: '「GoodRelax Scheduler Relay」をインストール', again: '選び直して' },
] as const

/** @purity pure */
function blockOf(language: 'en' | 'ja'): string {
  const block = PAGE.split(/(?=<div data-lang="(?:en|ja)" )/).find((part) => part.startsWith(`<div data-lang="${language}" `))
  if (block === undefined) throw new Error(`the download page has no ${language} block`)
  return block
}

/** @purity pure */
function migrationOf(language: 'en' | 'ja'): string {
  const lines = blockOf(language).split('\n').filter((line) => line.includes(FORMER_NAME))
  return lines.join('\n').replace(/<!--.*?-->/g, '').replace(/<[^>]+>/g, '')
}

// Spec: IMPS-2351, FR-400
describe('the download page leads on from the extension under its former name', () => {
  it.each(LANGUAGES)('SCN-561: the $language block says to uninstall the former extension, then to install the new bundle', ({ language, uninstall, install }) => {
    const text = migrationOf(language)
    expect(text).toContain(uninstall)
    expect(text).toContain(install)
    expect(text.indexOf(uninstall)).toBeLessThan(text.indexOf(install))
  })

  it.each(LANGUAGES)('SCN-561: the $language block says to choose the save folder and the confirmation before an overwrite again', ({ language, again }) => {
    const text = migrationOf(language)
    const steps = text.slice(text.indexOf('GoodRelax Scheduler Relay'))
    for (const word of ['Save folder', 'Confirm before overwrite', again]) expect(steps).toContain(word)
  })

  it.each(LANGUAGES)('IMPS-2351: the $language block gives the move before the installation steps', ({ language }) => {
    const block = blockOf(language)
    const move = block.indexOf(FORMER_NAME)
    expect(move).toBeGreaterThanOrEqual(0)
    expect(move).toBeLessThan(block.indexOf('<ol class="steps">'))
  })
})
