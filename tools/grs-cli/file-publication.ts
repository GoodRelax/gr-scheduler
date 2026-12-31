// File: file-publication: Publishes staged files and tracks backup recovery.

import { renameSync } from 'node:fs'
import { isAbsolute, parse, relative } from 'node:path'

import { backupPathOf, type FileIdentity, type PublishedFileOutcome } from './cli-io'
import { checkFileOwned, placeWithoutReplacing, removeFile, removeOwnedFile } from './file-entries'
import { fileErrorMessageOf, hasErrorCode } from './file-messages'

export interface PublicationFiles {
  readonly path: string
  readonly givenName: string
  readonly stagedPath: string
  readonly directory: string
}

interface PublicationActions {
  readonly backupSourcePath: string
  // Why: the caller runs the check of the new backup last, so the rename follows the check at once.
  publishDestination(checkNewBackup: () => void): void
}

export class BackupConflictError extends Error {
  /** @purity pure */
  constructor(givenName: string, options?: ErrorOptions) {
    super(`another program changed ${backupPathOf(givenName)}`, options)
  }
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
    failure: ['DestinationBackupFailed', 'failed'],
  },
  backingUpWithPreviousBackup: {
    effect: 'backUpDestination',
    success: ['DestinationBackedUp', 'backedUpWithPreviousBackup'],
    failure: ['DestinationBackupFailed', 'restoringPreviousBackup'],
  },
  backedUp: {
    effect: 'publishDestination',
    success: ['Published', 'published'],
    failure: ['PublishFailed', 'removingNewBackup'],
  },
  backedUpWithPreviousBackup: {
    effect: 'publishDestination',
    success: ['Published', 'discardingPreviousBackup'],
    failure: ['PublishFailed', 'removingNewBackupWithPreviousBackup'],
  },
  removingNewBackup: {
    effect: 'removeNewBackup',
    success: ['NewBackupRemoved', 'failed'],
    failure: ['NewBackupRemoveFailed', 'recoveryFailed', ['ordinary']],
  },
  removingNewBackupWithPreviousBackup: {
    effect: 'removeNewBackup',
    success: ['NewBackupRemoved', 'restoringPreviousBackup'],
    failure: ['NewBackupRemoveFailed', 'recoveryFailed', ['ordinary', 'previous']],
  },
  restoringPreviousBackup: {
    effect: 'restorePreviousBackup',
    success: ['PreviousBackupRestored', 'failed'],
    failure: ['PreviousBackupRestoreFailed', 'recoveryFailed', ['previous']],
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
type ExportPublicationState = ExportPublicationSourceState | PublicationTransition[1]
export type ExportPublicationEvent = PublicationTransition[0]
type InitialPublicationState = 'unbacked' | 'backingUp' | 'keepingPreviousBackup'
type RetainedBackupKind = 'ordinary' | 'previous'

/** @purity pure */
function publicationTransitionOf(
  source: ExportPublicationSourceState,
  trigger: ExportPublicationEvent,
): PublicationTransition | undefined {
  const step = exportPublicationStateMachine[source]
  if (trigger === step.success[0]) return step.success
  if (trigger === step.failure[0]) return step.failure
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
    ordinary: backupPathOf(files.path),
    previous: backupPathOf(files.stagedPath),
  }
  const primaryMessage = fileErrorMessageOf(firstError, files.givenName, [files.path, files.stagedPath, ...Object.values(backupPaths)])
  const retainedBackupNames = retainedBackups.map(
    /** @purity pure */
    (kind) => publicationFileNameOf(files.directory, backupPaths[kind]),
  ).join(' and ')
  const recoveryMessage = `Backup recovery failed. Backup content remains at ${retainedBackupNames}.`
  return new PublicationRecoveryError(primaryMessage, firstError, recoveryMessage, lastError)
}

// Why: a backup name that another program takes or empties shows a second writer, and a backup of that writer stays.
/** @purity non-pure */
function runBackupStep<T>(givenName: string, conflictCode: 'EEXIST' | 'ENOENT', step: () => T): T {
  try {
    return step()
  } catch (error) {
    throw hasErrorCode(error, conflictCode) ? new BackupConflictError(givenName, { cause: error }) : error
  }
}

/** @purity pure */
function publicationEffectsOf(
  givenName: string,
  backupPath: string,
  keptPath: string,
  actions: PublicationActions,
) {
  let newBackupIdentity: FileIdentity | undefined
  return {
    /** @purity non-pure */
    backUpDestination() {
      newBackupIdentity = runBackupStep(givenName, 'EEXIST', () => placeWithoutReplacing(actions.backupSourcePath, backupPath))
    },
    // Spec: IMPS-2243, IMPS-2257
    /** @purity non-pure */
    publishDestination: () => actions.publishDestination(/** @purity semi-pure-mutable */ () => {
      if (newBackupIdentity !== undefined && !checkFileOwned(backupPath, newBackupIdentity)) throw new BackupConflictError(givenName)
    }),
    /** @purity non-pure */
    removeNewBackup() {
      if (newBackupIdentity !== undefined) removeOwnedFile(backupPath, newBackupIdentity)
    },
    /** @purity non-pure */
    keepPreviousBackup: () => runBackupStep(givenName, 'ENOENT', () => renameSync(backupPath, keptPath)),
    /** @purity non-pure */
    restorePreviousBackup() {
      placeWithoutReplacing(keptPath, backupPath)
      removeFile(keptPath)
    },
    /** @purity non-pure */
    discardPreviousBackup: () => removeFile(keptPath),
  }
}

/** @purity non-pure */
export function publishStagedFile(
  files: PublicationFiles,
  initialState: InitialPublicationState,
  actions: PublicationActions,
): PublishedFileOutcome {
  const backupPath = backupPathOf(files.path)
  const keptPath = backupPathOf(files.stagedPath)
  const effects = publicationEffectsOf(files.givenName, backupPath, keptPath, actions)
  let currentExportPublicationState: ExportPublicationState = initialState
  let firstFailure: { readonly error: unknown } | undefined
  let lastError: unknown
  while (isPublicationSourceState(currentExportPublicationState)) {
    const step = exportPublicationStateMachine[currentExportPublicationState]
    let trigger: ExportPublicationEvent = step.success[0]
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
