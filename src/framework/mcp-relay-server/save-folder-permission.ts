// File: SaveFolderPermission: finds, asks for and remembers the folders the person allows GoodRelax Scheduler Relay to save in (FR-401).
// @unit      UF-323   (docs/spec/05-07-design.md, table T-075)
// @component McpRelayServer, layer Framework (table T-062)
// @purity    non-pure

import { randomBytes } from 'node:crypto'
import { access, lstat, mkdir, readFile, realpath, rename, unlink, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join, posix, win32 } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  allowedFoldersFileHeader,
  relayRefusalResult,
  saveFolderAnswerOf,
  questionNotShownResult,
  saveFolderNotAllowedResult,
  saveFolderQuestionOf,
  type clientAbilitiesOf,
  type mcpToolResultOf,
} from '../../adapter/mcp-tool-translator/mcp-tool-translator'

export interface SaveFolderOptions {
  readonly log: (line: string) => void
  readonly platform?: NodeJS.Platform
  readonly saveFolder?: string
  readonly homeFolder?: string
  readonly programFolder?: string
  readonly locale?: string
}

type McpToolResult = ReturnType<typeof mcpToolResultOf>
type ClientAbilities = ReturnType<typeof clientAbilitiesOf>
type InstallKind = NonNullable<Parameters<typeof questionNotShownResult>[2]>
type ClientAnswer = Parameters<typeof saveFolderAnswerOf>[0]

export interface PermissionState {
  lastQuestion: Promise<unknown>
  finishedQuestions: number
}

export interface PermissionHands {
  readonly options: SaveFolderOptions
  readonly questions: PermissionState
  readonly abilities: ClientAbilities
  /** @purity non-pure */
  readRootUris(): Promise<readonly string[]>
  // Why: null is no answer: the client canceled the tool call, or GoodRelax Scheduler Relay stops.
  /** @purity non-pure */
  ask(question: Record<string, unknown>): Promise<ClientAnswer | null>
  /** @purity non-pure */
  readHeldFileRefusal(): Promise<McpToolResult | null>
}

export type SaveFolderPermission =
  | { readonly kind: 'allowed'; readonly allowedFolder: string }
  | { readonly kind: 'refused'; readonly result: McpToolResult }

// Why: tools/build_relay_plugin.mjs reads this line for the READMEs of the plugin, so the name stands in one place.
const ALLOWED_FOLDERS_FILE = '.gr-scheduler/allowed-save-folders.txt'
const TEMP_NAME_BYTES = 6
const NETWORK_START = /^[\\/]{2}/
// Spec: IMPS-2281
// Why: control characters, characters nobody sees, and the ones that turn the order of the letters: the person would read another name.
export const HIDDEN_CHARACTERS = /[\u0000-\u001f\u007f-\u009f\u061c\u200b\u200e\u200f\u2028-\u202e\u2060\u2066-\u2069\ufeff]/
const BYTE_ORDER_MARK = '\ufeff'

/** @purity pure */
function platformOf(options: SaveFolderOptions): NodeJS.Platform {
  return options.platform ?? process.platform
}

/** @purity pure */
function pathRulesOf(options: SaveFolderOptions): typeof posix {
  return platformOf(options) === 'win32' ? win32 : posix
}

/** @purity pure */
function isNetworkFolder(options: SaveFolderOptions, folder: string): boolean {
  return platformOf(options) === 'win32' && NETWORK_START.test(folder)
}

/** @purity semi-pure-mutable */
export function saveFolderOf(options: SaveFolderOptions): string {
  return pathRulesOf(options).resolve(options.saveFolder || join(options.homeFolder ?? homedir(), 'Documents', 'GRS'))
}

/** @purity semi-pure-mutable */
function allowedFoldersPathOf(options: SaveFolderOptions): string {
  return join(options.homeFolder ?? homedir(), ALLOWED_FOLDERS_FILE)
}

/** @purity pure */
function hasNoRealPath(error: unknown): boolean {
  return ['ENOENT', 'ENOTDIR', 'ELOOP'].includes((error as NodeJS.ErrnoException | null)?.code ?? '')
}

class DeadLink extends Error {
  /** @purity pure */
  constructor(readonly linkPath: string) {
    super(`the link ${linkPath} leads to nothing`)
  }
}

// Trap: a folder that is not made yet has no real path, so the nearest folder that exists is resolved and the missing names follow it.
/** @purity semi-pure-mutable */
export async function linkedFolderOf(options: SaveFolderOptions, folder: string): Promise<string> {
  const rules = pathRulesOf(options)
  const missing: string[] = []
  let nearest = folder
  for (;;) {
    try {
      return rules.join(await realpath(nearest), ...missing)
    } catch (error) {
      if (!hasNoRealPath(error)) throw error
      if (rules.dirname(nearest) === nearest) return folder
      const held = await lstat(nearest).catch(() => null)
      if (held?.isSymbolicLink()) throw new DeadLink(nearest)
      missing.unshift(rules.basename(nearest))
      nearest = rules.dirname(nearest)
    }
  }
}

// Trap: win32.relative ignores upper and lower case and compares whole names, so "plans" never holds "plans2".
/** @purity pure */
export function isSameOrBelow(platform: NodeJS.Platform, holder: string, folder: string): boolean {
  const rules = platform === 'win32' ? win32 : posix
  const way = rules.relative(holder, folder)
  return way !== '..' && !way.startsWith(`..${rules.sep}`) && !rules.isAbsolute(way)
}

// Trap: an unescaped "#" or "?" in the path ends the path of the URI early and would allow another folder, so such a URI is left out.
/** @purity pure */
function rootFolderOf(options: SaveFolderOptions, uri: string): string | null {
  try {
    if (/[#?]/.test(uri)) return null
    const folder = fileURLToPath(uri, { windows: platformOf(options) === 'win32' })
    return pathRulesOf(options).isAbsolute(folder) ? folder : null
  } catch {
    return null
  }
}

// Spec: IMPS-2281
// Trap: a link put in the place of a folder the person allowed would lead the save to a folder the person never saw.
/** @purity semi-pure-mutable */
async function isStillAllowed(options: SaveFolderOptions, folder: string): Promise<boolean> {
  if (isNetworkFolder(options, folder)) return true
  const resolved = await linkedFolderOf(options, folder).catch(() => null)
  return resolved !== null && pathRulesOf(options).relative(folder, resolved) === ''
}

// Spec: IMPS-2284, IMPS-2285
/** @purity semi-pure-mutable */
async function readAllowedFolders(options: SaveFolderOptions): Promise<readonly string[]> {
  let text: string
  try {
    text = await readFile(allowedFoldersPathOf(options), 'utf8')
  } catch {
    return []
  }
  const lines = text.replace(BYTE_ORDER_MARK, '').split('\n').map((line) => line.trim())
  const folders = lines.filter((line) => !line.startsWith('#') && pathRulesOf(options).isAbsolute(line))
  const isStill = await Promise.all(folders.map((folder) => isStillAllowed(options, folder)))
  return folders.filter((_folder, index) => isStill[index])
}

/** @purity semi-pure-mutable */
async function readAllowedFoldersBytes(path: string): Promise<Buffer> {
  try {
    return await readFile(path)
  } catch (error) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') return Buffer.from(allowedFoldersFileHeader(), 'utf8')
    throw error
  }
}

/** @purity non-pure */
async function addAllowedFolder(options: SaveFolderOptions, folder: string): Promise<void> {
  const listed = allowedFoldersPathOf(options)
  // Trap: a line break in a folder name would add a second folder that the person never allowed.
  if (HIDDEN_CHARACTERS.test(folder) || folder.trim() !== folder) throw new Error('one line cannot hold the folder name')
  await mkdir(dirname(listed), { recursive: true })
  const path = await realpath(listed).catch(() => listed)
  const held = await readAllowedFoldersBytes(path)
  const isEnded = held.length === 0 || held[held.length - 1] === '\n'.charCodeAt(0)
  const temporary = `${path}.${randomBytes(TEMP_NAME_BYTES).toString('hex')}.tmp`
  try {
    await writeFile(temporary, Buffer.concat([held, Buffer.from(`${isEnded ? '' : '\n'}${folder}\n`, 'utf8')]), { flag: 'wx' })
    await rename(temporary, path)
  } catch (error) {
    await unlink(temporary).catch(() => undefined)
    throw error
  }
}

// Why: an AI app that cannot show the question saves in the save folder alone, whatever the person allowed in another AI app.
/** @purity non-pure */
async function readHolders({ options, abilities, readRootUris }: PermissionHands): Promise<readonly string[]> {
  if (!abilities.hasFormQuestions) return [saveFolderOf(options)]
  const rootUris = abilities.hasRoots ? await readRootUris() : []
  const roots = rootUris.map((uri) => rootFolderOf(options, uri)).filter((root) => root !== null)
  return [saveFolderOf(options), ...roots, ...(await readAllowedFolders(options))]
}

/** @purity pure */
function isHiddenBelow(options: SaveFolderOptions, holder: string, folder: string): boolean {
  const rules = pathRulesOf(options)
  return rules.relative(holder, folder).split(rules.sep).some((part) => part.startsWith('.'))
}

// Spec: IMPS-2280, IMPS-2281
// Trap: a folder that the person opened inside a dot folder is allowed, so a dot counts only when every way down passes one.
/** @purity non-pure */
async function readPlace(hands: PermissionHands, folder: string): Promise<'hidden' | { readonly allowedFolder: string | null }> {
  const { options } = hands
  const holding: string[] = []
  for (const holder of await readHolders(hands)) {
    // Trap: resolving a network folder touches the network, and the OS can then send the person's sign-in data.
    const resolved = isNetworkFolder(options, holder) ? holder : await linkedFolderOf(options, holder).catch(() => null)
    if (resolved !== null && isSameOrBelow(platformOf(options), resolved, folder)) holding.push(resolved)
  }
  const allowedFolder = holding.find((holder) => !isHiddenBelow(options, holder, folder))
  return allowedFolder === undefined && holding.length > 0 ? 'hidden' : { allowedFolder: allowedFolder ?? null }
}

// Spec: IMPS-2286
/** @purity semi-pure-mutable */
async function readInstallKind({ programFolder }: SaveFolderOptions): Promise<InstallKind | null> {
  if (programFolder === undefined) return null
  /** @purity semi-pure-mutable */
  const holds = (name: string): Promise<boolean> => access(join(dirname(programFolder), name)).then(() => true, () => false)
  if (await holds('.claude-plugin/plugin.json')) return 'plugin'
  return (await holds('manifest.json')) ? 'extension' : null
}

/** @purity non-pure */
async function rememberAllowedFolder(options: SaveFolderOptions, folder: string): Promise<void> {
  try {
    await addAllowedFolder(options, folder)
  } catch (error) {
    options.log(`GoodRelax Scheduler Relay [warn]: could not add ${folder} to ${allowedFoldersPathOf(options)}, so the permission is for one save only: ${String(error)}`)
  }
}

// Spec: IMPS-2282, IMPS-2283
/** @purity non-pure */
async function askedPermissionOf(hands: PermissionHands, member: string, folder: string): Promise<SaveFolderPermission> {
  const { options } = hands
  const locale = options.locale ?? Intl.DateTimeFormat().resolvedOptions().locale
  const reply = await hands.ask(saveFolderQuestionOf(folder, locale))
  const answer = reply === null ? 'no' : saveFolderAnswerOf(reply)
  if (answer === 'notShown') return refused(questionNotShownResult(member, folder, await readInstallKind(options)))
  if (answer === 'no') return refused(saveFolderNotAllowedResult(member, folder))
  if (answer === 'always') await rememberAllowedFolder(options, folder)
  return { kind: 'allowed', allowedFolder: folder }
}

const DOT_FOLDER_PROBLEM = 'leads to a folder whose name starts with a dot'
const DEAD_LINK_PROBLEM = 'passes a link that leads to nothing'

/** @purity pure */
function hiddenProblemOf(folder: string, name: string): string | null {
  if (name.startsWith('.')) return 'names a file whose name starts with a dot'
  return HIDDEN_CHARACTERS.test(folder) || HIDDEN_CHARACTERS.test(name) ? 'leads to a place whose name holds a control character' : null
}

/** @purity pure */
function refused(result: McpToolResult): SaveFolderPermission {
  return { kind: 'refused', result }
}

// Spec: IMPS-2281
/** @purity pure */
function badPlace(member: string, fileName: string, problem: string): SaveFolderPermission {
  return refused(relayRefusalResult(member, 'badFileName', `fileName ${problem}`, { fileName }))
}

// Spec: IMPS-2281
// Trap: a dead link in the save folder's own path is a fault of the setting, not of the file name, so that error goes on.
/** @purity semi-pure-mutable */
async function linkedPlacesOf(options: SaveFolderOptions, given: string, name: string): Promise<{ readonly folder: string; readonly target: string } | DeadLink> {
  const path = pathRulesOf(options).join(given, name)
  if (isNetworkFolder(options, given)) return { folder: given, target: path }
  try {
    return { folder: await linkedFolderOf(options, given), target: await linkedFolderOf(options, path) }
  } catch (error) {
    if (!(error instanceof DeadLink)) throw error
    const saveFolder = saveFolderOf(options)
    const isOfSaveFolder = isSameOrBelow(platformOf(options), error.linkPath, saveFolder) && isSameOrBelow(platformOf(options), saveFolder, given)
    if (isOfSaveFolder) throw error
    return error
  }
}

// Spec: IMPS-2279, IMPS-2280, IMPS-2287
/** @purity non-pure */
export async function saveFolderPermissionOf(hands: PermissionHands, member: string, fileName: string): Promise<SaveFolderPermission> {
  const { options, questions, abilities } = hands
  const rules = pathRulesOf(options)
  const given = rules.resolve(rules.dirname(fileName))
  const places = await linkedPlacesOf(options, given, rules.basename(fileName))
  if (places instanceof DeadLink) return badPlace(member, fileName, DEAD_LINK_PROBLEM)
  const { folder, target } = places
  const problem = [fileName, target].map((path) => hiddenProblemOf(rules.dirname(path), rules.basename(path))).find((one) => one !== null)
  if (problem !== undefined) return badPlace(member, fileName, problem)
  /** @purity non-pure */
  const readSettled = async (): Promise<SaveFolderPermission | null> => {
    const place = await readPlace(hands, folder)
    if (place === 'hidden') return badPlace(member, fileName, DOT_FOLDER_PROBLEM)
    return place.allowedFolder === null ? null : { kind: 'allowed', allowedFolder: place.allowedFolder }
  }
  const finishedBefore = questions.finishedQuestions
  const settled = await readSettled()
  if (settled !== null) return settled
  if (!abilities.hasFormQuestions) return refused(questionNotShownResult(member, folder, await readInstallKind(options)))
  const held = await hands.readHeldFileRefusal()
  if (held !== null) return refused(held)
  const turn = questions.lastQuestion.then(/** @purity non-pure */ async (): Promise<SaveFolderPermission> => {
    // Trap: an answer can come while this save still looks at the files, so the count is taken before the first look.
    const settledSince = questions.finishedQuestions === finishedBefore ? null : await readSettled()
    return settledSince ?? askedPermissionOf(hands, member, folder)
  }).finally(/** @purity non-pure */ () => {
    questions.finishedQuestions += 1
  })
  questions.lastQuestion = turn.catch(() => undefined)
  return turn
}

// Spec: IMPS-2281
// Trap: the real path is checked before a folder is made and again after, since a link can lead out and can change in between.
// Trap: only a network holder is resolved here; a local holder is a real path already, and a link put in its place must not pass.
/** @purity non-pure */
export async function madeFolderInside(options: SaveFolderOptions, holder: string, path: string): Promise<{ readonly folder: string } | { readonly problem: string }> {
  const { basename, dirname: folderOf } = pathRulesOf(options)
  const linked = await linkedFolderOf(options, folderOf(path)).catch(/** @purity pure */ (error: unknown) => {
    if (error instanceof DeadLink) return null
    throw error
  })
  if (linked === null) return { problem: DEAD_LINK_PROBLEM }
  const realHolder = isNetworkFolder(options, holder) ? await linkedFolderOf(options, holder) : holder
  /** @purity pure */
  const problemOf = (folder: string): string | null => {
    if (!isSameOrBelow(platformOf(options), realHolder, folder)) return `leads out of ${realHolder}`
    return isHiddenBelow(options, realHolder, folder) ? DOT_FOLDER_PROBLEM : hiddenProblemOf(folder, basename(path))
  }
  const early = problemOf(linked)
  if (early !== null) return { problem: early }
  await mkdir(folderOf(path), { recursive: true })
  const folder = await realpath(folderOf(path))
  const late = problemOf(folder)
  return late === null ? { folder } : { problem: late }
}
