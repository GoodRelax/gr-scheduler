// File: file-publication.test: Checks every event crossing of the file publication state machine.

import { expect, it } from 'vitest'

import {
  exportPublicationTargetOf, type ExportPublicationEvent, type ExportPublicationSourceState,
} from '../../../tools/gr-scheduler-cli/file-publication'

const EVENTS: Readonly<Record<ExportPublicationEvent, true>> = {
  PreviousBackupKept: true,
  PreviousBackupKeepFailed: true,
  DestinationBackedUp: true,
  DestinationBackupFailed: true,
  Published: true,
  PublishFailed: true,
  NewBackupRemoved: true,
  NewBackupRemoveFailed: true,
  PreviousBackupRestored: true,
  PreviousBackupRestoreFailed: true,
  PreviousBackupDiscarded: true,
  PreviousBackupDiscardFailed: true,
}

type ExpectedTargets = Partial<Record<ExportPublicationEvent, ReturnType<typeof exportPublicationTargetOf>>>

const EXPECTED_TARGETS: Readonly<Record<ExportPublicationSourceState, ExpectedTargets>> = {
  unbacked: { Published: 'published', PublishFailed: 'failed' },
  keepingPreviousBackup: { PreviousBackupKept: 'backingUpWithPreviousBackup', PreviousBackupKeepFailed: 'failed' },
  backingUp: { DestinationBackedUp: 'backedUp', DestinationBackupFailed: 'failed' },
  backingUpWithPreviousBackup: {
    DestinationBackedUp: 'backedUpWithPreviousBackup',
    DestinationBackupFailed: 'restoringPreviousBackup',
  },
  backedUp: { Published: 'published', PublishFailed: 'removingNewBackup' },
  backedUpWithPreviousBackup: { Published: 'discardingPreviousBackup', PublishFailed: 'removingNewBackupWithPreviousBackup' },
  removingNewBackup: { NewBackupRemoved: 'failed', NewBackupRemoveFailed: 'recoveryFailed' },
  removingNewBackupWithPreviousBackup: { NewBackupRemoved: 'restoringPreviousBackup', NewBackupRemoveFailed: 'recoveryFailed' },
  restoringPreviousBackup: { PreviousBackupRestored: 'failed', PreviousBackupRestoreFailed: 'recoveryFailed' },
  discardingPreviousBackup: { PreviousBackupDiscarded: 'published', PreviousBackupDiscardFailed: 'publishedWithKeptBackup' },
}

const crossings = (Object.keys(EXPECTED_TARGETS) as ExportPublicationSourceState[]).flatMap((source) =>
  (Object.keys(EVENTS) as ExportPublicationEvent[]).map((trigger) => ({
    source, trigger, target: EXPECTED_TARGETS[source][trigger] ?? 'ignore',
  })),
)

it.each(crossings)('$source with $trigger leads to $target',
  /** @purity non-pure */
  ({ source, trigger, target }) => {
    expect(exportPublicationTargetOf(source, trigger)).toBe(target)
  },
)
