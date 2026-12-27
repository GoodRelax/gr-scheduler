// File: NotifyChangeWatchers: the registrations the shell holds, and what one watcher has not been told about yet.
// @unit      UF-25  (docs/spec/05-07-design.md, table T-075)
// @component NotifyChangeWatchers, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import type { DocumentStamp, Editor } from '../../entity/document-model/document-stamp/document-stamp'

// Why: held by the registration only; the notice carries the stamp alone (AV-14, JDG-3783).
export interface WatcherMark {
  readonly seenScheduleDataUpdatedAt?: string
}

export interface ConfirmedChange {
  readonly document: Document
  readonly isScheduleDataUpdated: boolean
}

// Why: the stamp, never the document: the receiver reads again what it needs (AG-6).
export interface ChangeNotice {
  readonly watcher: string
  readonly stamp: DocumentStamp
}

export interface WatcherDelivery {
  readonly notice: ChangeNotice
  readonly mark: WatcherMark
}

export interface ChangeWatcher {
  readonly watcher: string
  readonly since: WatcherMark
  deliver(notice: ChangeNotice): void
}

interface Registration {
  readonly subscription: ChangeWatcher
  readonly mark: WatcherMark
}

// Why: the shell holds these (CR-530 decision 6); the delivery window sits beside them, not in a
// flag parameter of its own, which would let a subscriber fake this window's edge (uf-24-25).
export interface ChangeWatchers {
  readonly byWatcher: Map<string, Registration>
  isDelivering: boolean
}

/** @purity pure */
export function emptyChangeWatchers(): ChangeWatchers {
  return { byWatcher: new Map<string, Registration>(), isDelivering: false }
}

// Spec: AT-128, AT-225
// Why: a watcher is an agent by its name; its own edit is not news to it.
/** @purity pure */
function isEditedBy(editor: Editor, watcher: string): boolean {
  return editor.type === 'agent' && editor.name === watcher
}

// Spec: AG-6, FR-063
/** @purity pure */
export function changeNoticeFor(
  watcher: string,
  seen: WatcherMark,
  confirmed: ConfirmedChange,
): WatcherDelivery | null {
  const stamp = confirmed.document.documentStamp
  if (stamp === undefined) return null

  const isScheduleUnseen =
    confirmed.isScheduleDataUpdated || stamp.scheduleDataUpdatedAt !== seen.seenScheduleDataUpdatedAt
  if (!isScheduleUnseen || isEditedBy(stamp.lastEditedBy, watcher)) return null

  const mark: WatcherMark =
    stamp.scheduleDataUpdatedAt === undefined ? {} : { seenScheduleDataUpdatedAt: stamp.scheduleDataUpdatedAt }
  return { notice: { watcher, stamp }, mark }
}
