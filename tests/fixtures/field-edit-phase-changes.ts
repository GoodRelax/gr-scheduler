// File: field-edit-phase-changes: Whether a text entry stands open on a surface, read from IF-9's begin and end notifications.

import type { ScreenSurface } from '../../src/adapter/screen-renderer/screen-surface'

const OPEN_ROWS = new WeakMap<ScreenSurface, Set<string>>()

// Spec: IF-9
// Why: reading the notifications takes them, so the rows still open are kept per surface.
export function textEntryStandsOpen(surface: ScreenSurface): boolean {
  const open = OPEN_ROWS.get(surface) ?? new Set<string>()
  for (const notification of surface.readFieldEditPhaseChanges?.() ?? []) {
    if (notification.kind === 'began') open.add(notification.row)
    else open.delete(notification.row)
  }
  OPEN_ROWS.set(surface, open)
  return open.size > 0
}
