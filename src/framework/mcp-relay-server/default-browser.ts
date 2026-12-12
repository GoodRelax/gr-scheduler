// File: DefaultBrowser: opens the relay's own pageUrl in the default browser of the person's computer (AM-37).
// @unit      UF-187   (docs/spec/05-07-design.md, table T-075)
// @component McpRelayServer, layer Framework (table T-062)
// @purity    non-pure

import { spawn, type ChildProcess, type SpawnOptions } from 'node:child_process'
import { win32 } from 'node:path'

import { browserNotOpenedResult, mcpToolResultOf } from '../../adapter/mcp-tool-translator/mcp-tool-translator'

export interface DefaultBrowserOptions {
  readonly log: (line: string) => void
  readonly platform?: NodeJS.Platform
  readonly startProcess?: (command: string, args: readonly string[], options: SpawnOptions) => ChildProcess
}

export interface PageOpening {
  readonly options: DefaultBrowserOptions
  readonly host: string
  readonly pageUrl: string
  readonly page: unknown
}

export interface BrowserTool {
  readonly command: string
  readonly args: readonly string[]
}

type McpToolResult = ReturnType<typeof mcpToolResultOf>
type BrowserToolEnd = 'opened' | 'failed'

// Why: some browser tools end only when the browser closes; past this wait the relay answers as opened, well
// inside the call deadline (design-mcp-relay.md 5). An estimate, not measured yet.
const BROWSER_TOOL_WAIT_MS = 5_000

// Spec: AM-37, AG-12
// Why: cmd's start would need a shell, so Windows starts rundll32 from System32, which hands the URL to ShellExecute;
// without SystemRoot the relay names no path and starts nothing, so a rundll32 elsewhere on PATH never runs.
/** @purity pure */
export function browserToolOf(platform: NodeJS.Platform, pageUrl: string, systemRoot: string | undefined): BrowserTool | null {
  if (platform === 'win32') {
    if (systemRoot === undefined || systemRoot === '') return null
    return { command: win32.join(systemRoot, 'System32', 'rundll32.exe'), args: ['url.dll,FileProtocolHandler', pageUrl] }
  }
  if (platform === 'darwin') return { command: '/usr/bin/open', args: [pageUrl] }
  return { command: 'xdg-open', args: [pageUrl] }
}

/** @purity non-pure */
function runBrowserTool(options: DefaultBrowserOptions, pageUrl: string): Promise<BrowserToolEnd> {
  const tool = browserToolOf(options.platform ?? process.platform, pageUrl, process.env['SystemRoot'])
  if (tool === null) return Promise.resolve('failed')
  const start = options.startProcess ?? spawn
  return new Promise(/** @purity non-pure */ (resolve) => {
    let child: ChildProcess
    try {
      child = start(tool.command, tool.args, { shell: false, stdio: 'ignore', windowsHide: true, detached: true })
    } catch {
      resolve('failed')
      return
    }
    const timer = setTimeout(/** @purity non-pure */ () => {
      child.unref()
      resolve('opened')
    }, BROWSER_TOOL_WAIT_MS)
    child.once('error', /** @purity non-pure */ () => {
      clearTimeout(timer)
      resolve('failed')
    })
    child.once('exit', /** @purity non-pure */ (code: number | null) => {
      clearTimeout(timer)
      resolve(code === 0 ? 'opened' : 'failed')
    })
  })
}

// Spec: AM-37, AV-24, AG-12
// Trap: pageUrl carries the key after #; a log line that prints pageUrl puts the key in the MCP host's log files.
/** @purity non-pure */
export async function openPageResultOf(opening: PageOpening, member: string): Promise<McpToolResult> {
  const { options, host, pageUrl } = opening
  const accepted = (): McpToolResult =>
    mcpToolResultOf(member, { result: { isAccepted: true, pageUrl, isPageConnected: opening.page !== null } })
  if (opening.page !== null) return accepted()
  options.log(`GRS Relay [info]: opening http://${host}/#... in the default browser`)
  if ((await runBrowserTool(options, pageUrl)) === 'opened') return accepted()
  options.log(`GRS Relay [warn]: the default browser did not open http://${host}/#...`)
  return browserNotOpenedResult(pageUrl, member)
}
