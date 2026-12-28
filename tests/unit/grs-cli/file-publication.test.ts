// File: file-publication.test: Checks every event crossing of the file publication state machine.

import { expect, it } from 'vitest'

import {
  exportPublicationTargetOf, type ExportPublicationEvent, type ExportPublicationSourceState,
} from '../../../tools/grs-cli/file-publication'

const EVENTS: Readonly<Record<ExportPublicationEvent, true>> = {
  PreviousBackupKept: true,
  PreviousBackupKeepFailed: true,
  DestinationBackedUp: true,
  DestinationBackedUpForUpgrade: true,
  DestinationBackupFailed: true,
  VersionedBackupPublished: true,
  VersionedBackupPublishFailed: true,
  Published: true,
  PublishFailed: true,
  VersionedBackupRemoved: true,
  VersionedBackupRemovalFailed: true,
  DestinationRestored: true,
  DestinationRestoreFailed: true,
  PreviousBackupRestored: true,
  PreviousBackupRestoreFailed: true,
  PreviousBackupDiscarded: true,
  PreviousBackupDiscardFailed: true,
}

type ExpectedTargets = Partial<Record<ExportPublicationEvent, ReturnType<typeof exportPublicationTargetOf>>>

const EXPECTED_TARGETS: Readonly<Record<ExportPublicationSourceState, ExpectedTargets>> = {
  unbacked: { Published: 'published', PublishFailed: 'failed' },
  keepingPreviousBackup: { PreviousBackupKept: 'backingUpWithPreviousBackup', PreviousBackupKeepFailed: 'failed' },
  backingUp: {
    DestinationBackedUp: 'backedUp',
    DestinationBackedUpForUpgrade: 'publishingVersionedBackup',
    DestinationBackupFailed: 'failed',
  },
  backingUpWithPreviousBackup: {
    DestinationBackedUp: 'backedUpWithPreviousBackup',
    DestinationBackedUpForUpgrade: 'publishingVersionedBackupWithPreviousBackup',
    DestinationBackupFailed: 'restoringPreviousBackup',
  },
  backedUp: { Published: 'published', PublishFailed: 'restoringDestination' },
  backedUpWithPreviousBackup: { Published: 'discardingPreviousBackup', PublishFailed: 'restoringDestinationWithPreviousBackup' },
  publishingVersionedBackup: {
    VersionedBackupPublished: 'backedUpWithVersionedBackup',
    VersionedBackupPublishFailed: 'restoringDestination',
  },
  publishingVersionedBackupWithPreviousBackup: {
    VersionedBackupPublished: 'backedUpWithPreviousAndVersionedBackups',
    VersionedBackupPublishFailed: 'restoringDestinationWithPreviousBackup',
  },
  backedUpWithVersionedBackup: { Published: 'published', PublishFailed: 'removingVersionedBackup' },
  backedUpWithPreviousAndVersionedBackups: {
    Published: 'discardingPreviousBackup',
    PublishFailed: 'removingVersionedBackupWithPreviousBackup',
  },
  removingVersionedBackup: {
    VersionedBackupRemoved: 'restoringDestination',
    VersionedBackupRemovalFailed: 'restoringDestinationWithRetainedVersionedBackup',
  },
  removingVersionedBackupWithPreviousBackup: {
    VersionedBackupRemoved: 'restoringDestinationWithPreviousBackup',
    VersionedBackupRemovalFailed: 'restoringDestinationWithPreviousAndRetainedVersionedBackups',
  },
  restoringDestination: { DestinationRestored: 'failed', DestinationRestoreFailed: 'recoveryFailed' },
  restoringDestinationWithPreviousBackup: { DestinationRestored: 'restoringPreviousBackup', DestinationRestoreFailed: 'recoveryFailed' },
  restoringDestinationWithRetainedVersionedBackup: {
    DestinationRestored: 'recoveryFailed',
    DestinationRestoreFailed: 'recoveryFailed',
  },
  restoringDestinationWithPreviousAndRetainedVersionedBackups: {
    DestinationRestored: 'restoringPreviousBackupWithRetainedVersionedBackup',
    DestinationRestoreFailed: 'recoveryFailed',
  },
  restoringPreviousBackup: { PreviousBackupRestored: 'failed', PreviousBackupRestoreFailed: 'recoveryFailed' },
  restoringPreviousBackupWithRetainedVersionedBackup: {
    PreviousBackupRestored: 'recoveryFailed',
    PreviousBackupRestoreFailed: 'recoveryFailed',
  },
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
