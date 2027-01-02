// File: SingleHtmlShell frame loop: reads and writes the values kept in the browser (table T-206, S-99 to S-99c).
// @unit      UF-159  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { DisplayLanguage, PrimaryModifier } from '../../adapter/screen-renderer/screen-renderer'

const WEB_STORAGE_KEY_PREFIX = 'grs.'

const BROWSER_STORED_KEY: Readonly<Record<BrowserStoredRow, string>> = {
  'S-99': `${WEB_STORAGE_KEY_PREFIX}screenLanguage`,
  'S-99a': `${WEB_STORAGE_KEY_PREFIX}openedBy`,
  'S-99b': `${WEB_STORAGE_KEY_PREFIX}agentApiEnabled`,
  'S-99c': `${WEB_STORAGE_KEY_PREFIX}unlockPasswordSha256`,
}

type BrowserStoredRow = 'S-99' | 'S-99a' | 'S-99b' | 'S-99c'

const PREFERS_DARK_QUERY = '(prefers-color-scheme: dark)'

const DISPLAY_LANGUAGES: Readonly<Record<DisplayLanguage, true>> = { ja: true, en: true }

// Spec: IMPS-1183
/** @purity pure */
function isDisplayLanguage(value: string): value is DisplayLanguage {
  return Object.prototype.hasOwnProperty.call(DISPLAY_LANGUAGES, value)
}

// Spec: IO-5
/** @purity semi-pure-mutable */
export function readBrowserStored(row: BrowserStoredRow): string | null {
  try {
    // Trap: a refusing host throws on the property itself; keep the access inside the try.
    return globalThis.localStorage?.getItem(BROWSER_STORED_KEY[row]) ?? null
  } catch {
    return null
  }
}

// Spec: WP-7, IO-5, RS-92
// Why: a host that refuses storage (a private window, a full quota) keeps the value for this session only, which
// is the screen value's own life (WP-9); the caller tells the refusal, so the author does not expect it next time.
/** @purity non-pure */
export function writeBrowserStored(row: BrowserStoredRow, value: string, tellRefusal: () => void): void {
  try {
    globalThis.localStorage?.setItem(BROWSER_STORED_KEY[row], value)
  } catch {
    tellRefusal()
  }
}

// Spec: FR-153, T-345, WP-4, WP-5, WP-6, IMPS-987, WP-1, WP-2, WP-3
// Why: every key of GRS's prefix but S-99c's, old ones too (WP-5); never clear(), which would take
// other pages' values sharing the origin (WP-6). A refusing host is left alone; the reload follows.
/** @purity non-pure */
export function clearBrowserStoredForReset(): void {
  try {
    const storage = globalThis.localStorage
    if (storage === undefined || storage === null) return
    const kept = BROWSER_STORED_KEY['S-99c']
    const keys: string[] = []
    for (let at = 0; at < storage.length; at += 1) {
      const key = storage.key(at)
      if (key !== null && key.startsWith(WEB_STORAGE_KEY_PREFIX) && key !== kept) keys.push(key)
    }
    for (const key of keys) storage.removeItem(key)
  } catch {
    return
  }
}

// Spec: FR-038, S-99, IMPS-1192, IO-5
/** @purity semi-pure-mutable */
export function startupDisplayLanguage(): DisplayLanguage {
  const stored = readBrowserStored('S-99')
  if (stored !== null && isDisplayLanguage(stored)) return stored
  return globalThis.navigator?.language?.toLowerCase().startsWith('ja') === true ? 'ja' : 'en'
}

// Spec: FR-038, IMPS-2420
// Why: the one place that reads the kind of computer; only the modifier key leaves it.
/** @purity semi-pure-mutable */
export function startupPrimaryModifier(): PrimaryModifier {
  const host = globalThis.navigator as (Navigator & { readonly userAgentData?: { readonly platform?: string } }) | undefined
  const platform = host?.userAgentData?.platform || host?.platform
  return /^mac/i.test(platform ?? '') ? 'Command' : 'Control'
}

// Spec: FR-039, S-72, IMPS-1205, IMPS-1206, IMPS-1208
// Why: read once per start and never written back; the page follows the browser on the next start.
/** @purity semi-pure-mutable */
export function startupThemePreference(): 'light' | 'dark' {
  try {
    return globalThis.matchMedia?.(PREFERS_DARK_QUERY)?.matches === true ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

// Spec: FR-065, S-99b, IMPS-1069
/** @purity semi-pure-mutable */
export function isStartupAgentApiEnabled(): boolean {
  return readBrowserStored('S-99b') === String(true)
}
