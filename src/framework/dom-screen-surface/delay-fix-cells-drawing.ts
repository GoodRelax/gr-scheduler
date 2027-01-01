// File: DomScreenSurface: the fix cells of the Delay Diagnosis Report's fix rows (table T-374): the check box and the after-value choice, and what a press on one asks.
// @unit      UF-251  (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure

import { dateEntryWidthOf, type ScreenView, type SearchFilterChange } from '../../adapter/screen-renderer/screen-renderer'
import { made } from './dom-screen-surface'

// Why: read off the published report view, so no further name leaves ScreenRenderer (T-064).
export type ReportView = NonNullable<ScreenView['delayDiagnosisReport']>

export type FixCell = NonNullable<Extract<ReportView['rows'][number], { readonly status: null }>['fix']>

export const DELAY_FIX_KEY_ATTRIBUTE = 'data-delay-fix-key'

export const DELAY_FIX_PART_ATTRIBUTE = 'data-delay-fix-part'

export const FIX_CHECK_COLUMN = 'FM-1'

const FIX_AFTER_COLUMN = 'FM-8'

/** @purity non-pure */
function fixInput(host: Document, tag: string, fix: FixCell, fixPart: string): HTMLInputElement {
  const control = made(host, tag, 'margin:0;max-width:100%;font:inherit;') as HTMLInputElement
  control.setAttribute(DELAY_FIX_KEY_ATTRIBUTE, fix.key)
  control.setAttribute(DELAY_FIX_PART_ATTRIBUTE, fixPart)
  return control
}

/** @purity non-pure */
function fixCheckElement(host: Document, fix: FixCell): HTMLElement | null {
  if (fix.check === 'none') return null
  const box = fixInput(host, 'input', fix, 'check')
  box.setAttribute('type', 'checkbox')
  box.checked = fix.check === 'on' || fix.check === 'held'
  box.disabled = fix.check === 'disabled' || fix.check === 'held'
  return box
}

// Spec: FM-8, T-373, IMPS-48
/** @purity non-pure */
function fixAfterElement(host: Document, fix: FixCell): HTMLElement | null {
  if (fix.choices !== null) {
    const list = fixInput(host, 'select', fix, 'choice')
    const blank = host.createElement('option')
    blank.setAttribute('value', '')
    blank.textContent = fix.blankChoice
    const options = fix.choices.map(/** @purity non-pure */ (choice) => {
      const option = host.createElement('option')
      option.setAttribute('value', choice.key)
      option.textContent = choice.label
      if (choice.isChosen) option.setAttribute('selected', '')
      return option
    })
    list.replaceChildren(blank, ...options)
    return list
  }
  if (fix.date === null) return null
  const field = fixInput(host, 'input', fix, 'date')
  field.setAttribute('type', 'date')
  field.setAttribute('data-field-row', FIX_AFTER_COLUMN)
  for (const [bound, day] of Object.entries(fix.dateBounds ?? {})) field.setAttribute(bound, day)
  field.style.minWidth = `${dateEntryWidthOf(false)}em`
  field.value = fix.date.slice(0, 10)
  field.setAttribute('value', field.value)
  if (fix.dateNote === null || fix.dateNote === '') return field
  const held = made(host, 'span', 'white-space:nowrap;')
  held.replaceChildren(field, ` ${fix.dateNote}`)
  return held
}

// Spec: FM-1, FM-8, RW-16
/** @purity non-pure */
export function fixControlOf(host: Document, fix: FixCell | null | undefined, column: string | undefined): HTMLElement | null {
  if (fix === null || fix === undefined) return null
  if (column === FIX_CHECK_COLUMN) return fixCheckElement(host, fix)
  return column === FIX_AFTER_COLUMN ? fixAfterElement(host, fix) : null
}

// Spec: RW-16, FM-1, FM-8
/** @purity semi-pure-mutable */
export function fixPickOf(control: HTMLInputElement): SearchFilterChange | null {
  const key = control.getAttribute(DELAY_FIX_KEY_ATTRIBUTE)
  const fixPart = control.getAttribute(DELAY_FIX_PART_ATTRIBUTE)
  if (key === null || (fixPart !== 'check' && fixPart !== 'choice' && fixPart !== 'date')) return null
  const value = fixPart === 'check' ? (control.checked ? '\u2713' : '') : control.value
  return { kind: 'fixPick', column: fixPart === 'check' ? FIX_CHECK_COLUMN : FIX_AFTER_COLUMN, key, part: fixPart, value }
}

// Spec: FM-1, FM-8
// Why: a tick whose row has no choice made yet is refused; this names that row's list, or null when the tick stands.
/** @purity semi-pure-mutable */
export function unchosenListOfTick(control: HTMLInputElement | null, layer: Element): HTMLSelectElement | null {
  if (control === null || typeof control.getAttribute !== 'function' || control.getAttribute(DELAY_FIX_PART_ATTRIBUTE) !== 'check') return null
  const key = control.getAttribute(DELAY_FIX_KEY_ATTRIBUTE)
  const list = [...layer.querySelectorAll<HTMLSelectElement>(`[${DELAY_FIX_KEY_ATTRIBUTE}]`)]
    .find((one) => one.getAttribute(DELAY_FIX_KEY_ATTRIBUTE) === key && one.getAttribute(DELAY_FIX_PART_ATTRIBUTE) === 'choice')
  return list === undefined || isChoiceMade(list) ? null : list
}

// Spec: FM-1, FM-8
// Trap: the host flipped the box before this listener, so a refused tick is put back; showPicker may be absent or throw.
/** @purity non-pure */
export function refuseTick(control: HTMLInputElement, list: HTMLSelectElement): void {
  control.checked = false
  list.focus()
  try {
    ;(list as { showPicker?: () => void }).showPicker?.()
  } catch {
    // Why: a host that refuses to open the picker (no user activation) leaves the list focused; the person opens it.
  }
}

/** @purity semi-pure-mutable */
function isChoiceMade(list: HTMLSelectElement): boolean {
  if (typeof list.value === 'string' && list.value !== '') return true
  return [...list.querySelectorAll('option')].some((one) => one.getAttribute('selected') !== null && one.getAttribute('value') !== '')
}
