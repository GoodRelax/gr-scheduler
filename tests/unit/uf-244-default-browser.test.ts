// File: uf-244-default-browser.test: UF-244 unit tests: the browser tool of each OS and the answer of openPageInBrowser (AM-37, AV-24).

import type { ChildProcess } from 'node:child_process'
import { EventEmitter } from 'node:events'

import { describe, expect, it } from 'vitest'

import { browserToolOf, openPageResultOf, type PageOpening } from '../../src/framework/mcp-relay-server/default-browser'

const MEMBER = 'openPageInBrowser'
const HOST = '127.0.0.1:50123'
const KEY = 'Ab-_9'
const PAGE_URL = `http://${HOST}/#${KEY}`

function openingWith(event: 'spawn' | 'error', page: unknown, lines: string[] = []): { opening: PageOpening; starts: string[][] } {
  const starts: string[][] = []
  const opening: PageOpening = {
    host: HOST,
    pageUrl: PAGE_URL,
    page,
    options: {
      log: (line) => lines.push(line),
      platform: 'linux',
      startProcess: (command, args) => {
        starts.push([command, ...args])
        const child = Object.assign(new EventEmitter(), { unref: () => undefined })
        setTimeout(() => child.emit(event, ...(event === 'error' ? [new Error('spawn ENOENT')] : [])), 1)
        return child as unknown as ChildProcess
      },
    },
  }
  return { opening, starts }
}

// Spec: AM-37, AG-12
describe('UF-244 browserToolOf: the OS tool that hands a URL to the default browser', () => {
  const pageUrl = PAGE_URL

  it('Windows: rundll32 from System32 under SystemRoot hands pageUrl to ShellExecute', () => {
    expect(browserToolOf('win32', pageUrl, 'WinRoot')).toEqual({
      command: 'WinRoot\\System32\\rundll32.exe',
      args: ['url.dll,FileProtocolHandler', pageUrl],
    })
  })

  it.each([undefined, ''])('Windows without SystemRoot (%j): no tool, so the relay starts nothing', (systemRoot) => {
    expect(browserToolOf('win32', pageUrl, systemRoot)).toBeNull()
  })

  it('macOS: /usr/bin/open', () => {
    expect(browserToolOf('darwin', pageUrl, undefined)).toEqual({ command: '/usr/bin/open', args: [pageUrl] })
  })

  it.each<NodeJS.Platform>(['linux', 'freebsd', 'openbsd'])('%s: xdg-open', (platform) => {
    expect(browserToolOf(platform, pageUrl, undefined)).toEqual({ command: 'xdg-open', args: [pageUrl] })
  })

  it('every OS hands pageUrl whole, the part after # included, as the last argument', () => {
    for (const platform of ['win32', 'darwin', 'linux'] as const) {
      expect(browserToolOf(platform, pageUrl, 'WinRoot')?.args.at(-1)).toBe(pageUrl)
    }
  })
})

// Spec: AM-37, AV-24
describe('UF-244 openPageResultOf: the answer of openPageInBrowser', () => {
  it('no page: the tool starts once with pageUrl and the answer is accepted with isPageConnected false', async () => {
    const { opening, starts } = openingWith('spawn', null)
    const result = await openPageResultOf(opening, MEMBER, () => ({ isPageConnected: opening.page !== null }))
    expect(starts).toEqual([['xdg-open', PAGE_URL]])
    expect(result.structuredContent).toEqual({ isAccepted: true, pageUrl: PAGE_URL, isPageConnected: false })
  })

  it('a page is connected: nothing starts and the answer says isPageConnected true', async () => {
    const { opening, starts } = openingWith('spawn', {})
    const result = await openPageResultOf(opening, MEMBER, () => ({ isPageConnected: opening.page !== null }))
    expect(starts).toHaveLength(0)
    expect(result.structuredContent).toEqual({ isAccepted: true, pageUrl: PAGE_URL, isPageConnected: true })
  })

  it('the tool cannot start: browserNotOpened with pageUrl, and no log line holds the key', async () => {
    const lines: string[] = []
    const { opening } = openingWith('error', null, lines)
    const result = await openPageResultOf(opening, MEMBER, () => ({ isPageConnected: opening.page !== null }))
    const refusal = (result.structuredContent as { refusal: Record<string, unknown> }).refusal
    expect(refusal).toMatchObject({ refusedBy: 'relay', member: MEMBER, reason: 'browserNotOpened', pageUrl: PAGE_URL })
    expect(lines.length).toBeGreaterThan(0)
    expect(lines.join('\n')).not.toContain(KEY)
  })
})
