// File: file-publication: Publishes staged files and tracks backup recovery.

import { lstatSync, renameSync, rmSync } from 'node:fs'
import { isAbsolute, parse, relative } from 'node:path'

import type { PublishedFileOutcome } from './cli-io'
import { fileErrorMessageOf } from './file-messages'

export const BACKUP_SUFFIX = '.bak'
export const VERSION_ONE_BACKUP_SUFFIX = `${BACKUP_SUFFIX}.v1`

export interface PublicationFiles {
  readonly path: string
  readonly givenName: string
  readonly stagedPath: string
  readonly directory: string
}

interface PublicationActions {
  backUpDestination(backupPath: string): void
  publishDestination(): void
  restoreDestination(backupPath: string): void
}

interface VersionedBackupActions {
  publishBackup(): void
  removeBackup(): void
}

const exportPublicationStateMachine = {
  unbacked: {
    effect: 'publishDestination',
    success: ['Published', 'published'],
    failure: ['PublishFailed', 'failed'],
  },
  keepingPreviousBackup: {
    effect: 'keepPreviousBackup',
    success: ['PreviousBackupKept', 'backingUpWithPreviousBackup'],
    failure: ['PreviousBackupKeepFailed', 'failed'],
  },
  backingUp: {
    effect: 'backUpDestination',
    success: ['DestinationBackedUp', 'backedUp'],
    versionedSuccess: ['DestinationBackedUpForUpgrade', 'publishingVersionedBackup'],
    failure: ['DestinationBackupFailed', 'failed'],
  },
  backingUpWithPreviousBackup: {
    effect: 'backUpDestination',
    success: ['DestinationBackedUp', 'backedUpWithPreviousBackup'],
    versionedSuccess: ['DestinationBackedUpForUpgrade', 'publishingVersionedBackupWithPreviousBackup'],
    failure: ['DestinationBackupFailed', 'restoringPreviousBackup'],
  },
  backedUp: {
    effect: 'publishDestination',
    success: ['Published', 'published'],
    failure: ['PublishFailed', 'restoringDestination'],
  },
  backedUpWithPreviousBackup: {
    effect: 'publishDestination',
    success: ['Published', 'discardingPreviousBackup'],
    failure: ['PublishFailed', 'restoringDestinationWithPreviousBackup'],
  },
  publishingVersionedBackup: {
    effect: 'publishVersionedBackup',
    success: ['VersionedBackupPublished', 'backedUpWithVersionedBackup'],
    failure: ['VersionedBackupPublishFailed', 'restoringDestination'],
  },
  publishingVersionedBackupWithPreviousBackup: {
    effect: 'publishVersionedBackup',
    success: ['VersionedBackupPublished', 'backedUpWithPreviousAndVersionedBackups'],
    failure: ['VersionedBackupPublishFailed', 'restoringDestinationWithPreviousBackup'],
  },
  backedUpWithVersionedBackup: {
    effect: 'publishDestination',
    success: ['Published', 'published'],
    failure: ['PublishFailed', 'removingVersionedBackup'],
  },
  backedUpWithPreviousAndVersionedBackups: {
    effect: 'publishDestination',
    success: ['Published', 'discardingPreviousBackup'],
    failure: ['PublishFailed', 'removingVersionedBackupWithPreviousBackup'],
  },
  removingVersionedBackup: {
    effect: 'removeVersionedBackup',
    success: ['VersionedBackupRemoved', 'restoringDestination'],
    failure: ['VersionedBackupRemovalFailed', 'restoringDestinationWithRetainedVersionedBackup'],
  },
  removingVersionedBackupWithPreviousBackup: {
    effect: 'removeVersionedBackup',
    success: ['VersionedBackupRemoved', 'restoringDestinationWithPreviousBackup'],
    failure: ['VersionedBackupRemovalFailed', 'restoringDestinationWithPreviousAndRetainedVersionedBackups'],
  },
  restoringDestination: {
    effect: 'restoreDestination',
    success: ['DestinationRestored', 'failed'],
    failure: ['DestinationRestoreFailed', 'recoveryFailed', ['ordinary']],
  },
  restoringDestinationWithPreviousBackup: {
    effect: 'restoreDestination',
    success: ['DestinationRestored', 'restoringPreviousBackup'],
    failure: ['DestinationRestoreFailed', 'recoveryFailed', ['ordinary', 'previous']],
  },
  restoringDestinationWithRetainedVersionedBackup: {
    effect: 'restoreDestination',
    success: ['DestinationRestored', 'recoveryFailed', ['versioned']],
    failure: ['DestinationRestoreFailed', 'recoveryFailed', ['ordinary', 'versioned']],
  },
  restoringDestinationWithPreviousAndRetainedVersionedBackups: {
    effect: 'restoreDestination',
    success: ['DestinationRestored', 'restoringPreviousBackupWithRetainedVersionedBackup'],
    failure: ['DestinationRestoreFailed', 'recoveryFailed', ['ordinary', 'previous', 'versioned']],
  },
  restoringPreviousBackup: {
    effect: 'restorePreviousBackup',
    success: ['PreviousBackupRestored', 'failed'],
    failure: ['PreviousBackupRestoreFailed', 'recoveryFailed', ['previous']],
  },
  restoringPreviousBackupWithRetainedVersionedBackup: {
    effect: 'restorePreviousBackup',
    success: ['PreviousBackupRestored', 'recoveryFailed', ['versioned']],
    failure: ['PreviousBackupRestoreFailed', 'recoveryFailed', ['previous', 'versioned']],
  },
  discardingPreviousBackup: {
    effect: 'discardPreviousBackup',
    success: ['PreviousBackupDiscarded', 'published'],
    failure: ['PreviousBackupDiscardFailed', 'publishedWithKeptBackup'],
  },
} as const

export type ExportPublicationSourceState = keyof typeof exportPublicationStateMachine
type PublicationStep = (typeof exportPublicationStateMachine)[ExportPublicationSourceState]
type PublicationTransition = PublicationStep['success' | 'failure']
  | Extract<PublicationStep, { readonly versionedSuccess: unknown }>['versionedSuccess']
type ExportPublicationState = ExportPublicationSourceState | PublicationTransition[1]
export type ExportPublicationEvent = PublicationTransition[0]
type InitialPublicationState = 'unbacked' | 'backingUp' | 'keepingPreviousBackup'
type RetainedBackupKind = 'ordinary' | 'previous' | 'versioned'

/** @purity pure */
function publicationTransitionOf(
  source: ExportPublicationSourceState,
  trigger: ExportPublicationEvent,
): PublicationTransition | undefined {
  const step = exportPublicationStateMachine[source]
  if (trigger === step.success[0]) return step.success
  if (trigger === step.failure[0]) return step.failure
  if ('versionedSuccess' in step && trigger === step.versionedSuccess[0]) return step.versionedSuccess
  return undefined
}

/** @purity pure */
export function exportPublicationTargetOf(
  source: ExportPublicationSourceState,
  trigger: ExportPublicationEvent,
): ExportPublicationState | 'ignore' {
  return publicationTransitionOf(source, trigger)?.[1] ?? 'ignore'
}

/** @purity pure */
function isPublicationSourceState(state: ExportPublicationState): state is ExportPublicationSourceState {
  return Object.hasOwn(exportPublicationStateMachine, state)
}

/** @purity pure */
export function publicationFileNameOf(directory: string, path: string): string {
  const name = relative(directory, path)
  return isAbsolute(name) ? relative(parse(path).root, path) : name
}

export class PublicationRecoveryError extends Error {
  /** @purity pure */
  constructor(
    primaryMessage: string,
    readonly primaryError: unknown,
    readonly recoveryMessage: string,
    recoveryError: unknown,
  ) {
    super(`${primaryMessage}. ${recoveryMessage}`, { cause: recoveryError })
  }
}

/** @purity pure */
function incompletePublicationErrorOf(
  files: PublicationFiles,
  retainedBackups: readonly RetainedBackupKind[],
  firstError: unknown,
  lastError: unknown,
): Error {
  const backupPaths = {
    ordinary: `${files.path}${BACKUP_SUFFIX}`,
    previous: `${files.stagedPath}${BACKUP_SUFFIX}`,
    versioned: `${files.path}${VERSION_ONE_BACKUP_SUFFIX}`,
  }
  const primaryMessage = fileErrorMessageOf(firstError, files.givenName, [files.path, files.stagedPath, ...Object.values(backupPaths)])
  const retainedBackupNames = retainedBackups.map(
    /** @purity pure */
    (kind) => publicationFileNameOf(files.directory, backupPaths[kind]),
  ).join(' and ')
  const recoveryMessage = `Backup recovery failed. Backup content remains at ${retainedBackupNames}.`
  return new PublicationRecoveryError(primaryMessage, firstError, recoveryMessage, lastError)
}

/** @purity pure */
function publicationEffectsOf(
  backupPath: string,
  keptPath: string,
  actions: PublicationActions,
  versionedBackup?: VersionedBackupActions,
) {
  return {
    /** @purity non-pure */
    backUpDestination: () => actions.backUpDestination(backupPath),
    /** @purity non-pure */
    publishDestination: () => actions.publishDestination(),
    /** @purity non-pure */
    publishVersionedBackup() {
      if (versionedBackup === undefined) throw new Error('missing versioned backup actions')
      versionedBackup.publishBackup()
    },
    /** @purity non-pure */
    removeVersionedBackup() {
      if (versionedBackup === undefined) throw new Error('missing versioned backup actions')
      versionedBackup.removeBackup()
    },
    /** @purity non-pure */
    restoreDestination: () => actions.restoreDestination(backupPath),
    /** @purity non-pure */
    keepPreviousBackup: () => renameSync(backupPath, keptPath),
    /** @purity non-pure */
    restorePreviousBackup() {
      if (lstatSync(backupPath, { throwIfNoEntry: false }) !== undefined) {
        throw new Error('backup name is occupied during recovery')
      }
      renameSync(keptPath, backupPath)
    },
    /** @purity non-pure */
    discardPreviousBackup: () => rmSync(keptPath, { force: true }),
  }
}

/** @purity non-pure */
export function publishStagedFile(
  files: PublicationFiles,
  initialState: InitialPublicationState,
  actions: PublicationActions,
  versionedBackup?: VersionedBackupActions,
): PublishedFileOutcome {
  const backupPath = `${files.path}${BACKUP_SUFFIX}`
  const keptPath = `${files.stagedPath}${BACKUP_SUFFIX}`
  const effects = publicationEffectsOf(backupPath, keptPath, actions, versionedBackup)
  let currentExportPublicationState: ExportPublicationState = initialState
  let firstFailure: { readonly error: unknown } | undefined
  let lastError: unknown
  while (isPublicationSourceState(currentExportPublicationState)) {
    const step = exportPublicationStateMachine[currentExportPublicationState]
    const successfulTransition = versionedBackup !== undefined && 'versionedSuccess' in step
      ? step.versionedSuccess : step.success
    let trigger: ExportPublicationEvent = successfulTransition[0]
    try {
      effects[step.effect]()
    } catch (error) {
      firstFailure ??= { error }
      lastError = error
      trigger = step.failure[0]
    }
    const transition = publicationTransitionOf(currentExportPublicationState, trigger)
    if (transition === undefined) throw new Error('unexpected file publication event')
    if (transition[1] === 'recoveryFailed') {
      throw incompletePublicationErrorOf(files, transition[2], firstFailure?.error, lastError)
    }
    currentExportPublicationState = transition[1]
  }
  if (currentExportPublicationState === 'publishedWithKeptBackup') {
    return { kind: currentExportPublicationState, keptBackupName: publicationFileNameOf(files.directory, keptPath) }
  }
  if (firstFailure !== undefined) throw firstFailure.error
  return { kind: 'published' }
}
