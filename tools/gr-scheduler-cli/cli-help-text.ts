// File: cli-help-text: Describes the tools and options whose command-line behavior differs from Relay.

import commandsSchema from '../../docs/spec/_source/grs-commands.schema.json'

// Spec: IMPS-2433
/** @purity pure */
function descriptionOf(command: 'deleteTask' | 'deleteTaskGroup'): string {
  return commandsSchema.$defs[command].description.replaceAll('\n', ' ')
}

// Spec: IMPS-2266
const EDIT_SAFETY_HELP =
  'A write requires expectedStamp. A --dryRun returns the file stamp as expectedStamp and makes no backup.\n' +
  'An edit of an older file saves the newest GRS JSON version. A GRS that knows only an older major version cannot open the saved file.\n' +
  'Before each edit, GoodRelax Scheduler Command Line Interface keeps the previous content beside the file with -auto-bak added to the name (for example plan-auto-bak.json), and the next edit replaces that backup.\n' +
  'GoodRelax Scheduler Command Line Interface also keeps a dated backup beside the file, for example plan-auto-bak-20261230-235100.json. GoodRelax Scheduler Command Line Interface makes a dated backup when no dated backup is newer than 15 minutes, whenever GoodRelax Scheduler Command Line Interface converts a file in an older format, and whenever an edit deletes a task or a task group.\n' +
  'After an edit, GoodRelax Scheduler Command Line Interface deletes the dated backups older than 30 days. The 10 newest dated backups and the backups of files in an older format stay.\n' +
  'GoodRelax Scheduler Command Line Interface refuses an edit and writes no file when GRS cannot open the edited schedule. GoodRelax Scheduler Command Line Interface reads only UTF-8 text.'

// Spec: IMPS-2266, AG-17
// Why: the asking sentences are those of the applyCommands description of GoodRelax Scheduler Relay; a contract test holds the two together.
const DELETION_HELP =
  'Before you delete a task group, a task with child tasks, or tasks that you chose yourself, ask the person once per request. ' +
  'In the question, list the names of the task groups and the tasks that disappear, and point out the task groups that the person is not allowed to edit. ' +
  'When the person agrees, delete every listed item: deleteTaskGroup also deletes a task group that the person is not allowed to edit. ' +
  'Do not ask when the person named the tasks and none of the tasks has child tasks, or when the person told you in this conversation not to ask.\n' +
  'GoodRelax Scheduler Command Line Interface cannot undo an edit. ' +
  'The answer to a deletion of a task or a task group holds backupFilePath, the full path of the backup file that keeps the schedule before the deletion. ' +
  'Tell the person backupFilePath after the deletion, because the backup file is the only way to take back the deletion. ' +
  'To take back the deletion, copy the file at backupFilePath over the schedule file. ' +
  'The copy also removes every edit made after the deletion, so ask the person before you copy the file.\n' +
  `deleteTask: ${descriptionOf('deleteTask')}\n` +
  `deleteTaskGroup: ${descriptionOf('deleteTaskGroup')}`

const EDIT_HELP = `${EDIT_SAFETY_HELP}\n` +
  'A write reports the outcome and changedParts. A write also reports backupFilePath, the full path of the backup file with the content before the edit. A dry run reports the outcome, expectedStamp, the task, dependency and project field differences, changedTasksOnOpen, and changedParts.\n' +
  'For an older file, the write and the dry run also report grsJsonVersion.'

const EXPORT_NAME_HELP =
  'Use a name relative to the current directory, or a full path to a file in any folder. ' +
  'The name holds no device name, no ".." part, and no colon except after a drive letter. ' +
  'The export and backup names cannot point to the source file. GoodRelax Scheduler Command Line Interface makes the missing folders of the name.'

const READ_ONLY_HELP =
  'GoodRelax Scheduler Command Line Interface needs Node.js 20.19 or later on the 20.x line, or Node.js 22.12 or later. ' +
  'Schedule reads use the named file. readDocumentDifferences also reads the supplied comparison input. ' +
  'Version and schema commands read no schedule file. Validation can use the system clock. ' +
  'GoodRelax Scheduler Command Line Interface needs no GRS page, no GoodRelax Scheduler Relay and no network access.'

// Spec: IMPS-2266, IMPS-2269
const REFUSAL_HELP =
  'GoodRelax Scheduler Command Line Interface answers in the same shape as GoodRelax Scheduler Relay, although GoodRelax Scheduler Command Line Interface uses no GRS page and no GoodRelax Scheduler Relay.\n' +
  'In a refusal, refusedBy page means that GoodRelax Scheduler Command Line Interface could not open the schedule file, or that the schedule or a command broke a rule.\n' +
  'refusedBy relay means that an argument or a file name broke a rule, that another program changed the file, or that GoodRelax Scheduler Command Line Interface could not write a file.'

export const CLI_PUBLICATION_HELP = Object.freeze([EDIT_HELP, DELETION_HELP, EXPORT_NAME_HELP, READ_ONLY_HELP, REFUSAL_HELP])

export const CLI_TOOL_DESCRIPTIONS: Readonly<Record<string, string>> = Object.freeze({
  applyCommands: `Applies a batch and saves the schedule in place after a backup copy.\n${DELETION_HELP}\n${EDIT_HELP}`,
  applyFixProposals: `Applies Delay Diagnosis fixes as a batch and saves the schedule in place after a backup copy.\n${EDIT_HELP}`,
  exportJson: `Writes GRS JSON to --fileName ending in .json. The answer holds savedFilePath, savedFileBytes and backupFilePath, or a refusal.\n${EXPORT_NAME_HELP}`,
  exportMspdi: `Writes Microsoft Project XML to --fileName ending in .xml. The answer holds savedFilePath, savedFileBytes and backupFilePath, or a refusal.\n${EXPORT_NAME_HELP}`,
  newestKnownGrsJsonVersion: 'Returns the newest GRS JSON version supported by the CLI as a JSON string.',
  pageAgentApiVersion: 'Returns the Agent API version used by the CLI as a JSON string.',
})

const EXPORT_ARGUMENT_DESCRIPTIONS = Object.freeze({
  fileName: EXPORT_NAME_HELP,
  canOverwrite: 'Allow replacement of an existing export after a backup copy of the old export with -auto-bak added to the name (for example plan-auto-bak.json).',
})

export const CLI_ARGUMENT_DESCRIPTIONS: Readonly<Record<string, Readonly<Record<string, string>>>> = Object.freeze({
  applyCommands: Object.freeze({
    request: 'JSON object with commands and expectedStamp. Supply inline JSON, a request file, or - for stdin.',
  }),
  applyFixProposals: Object.freeze({
    expectedStamp: 'Stamp returned by readStamp or --dryRun. Required for a write.',
    fixProposalKeys: 'Keys from readDelayDiagnosis. Pass [] to apply the recommended fixes.',
  }),
  exportJson: EXPORT_ARGUMENT_DESCRIPTIONS,
  exportMspdi: EXPORT_ARGUMENT_DESCRIPTIONS,
})

export const CLI_OPTIONS_AND_EXIT_CODES = Object.freeze([
  '  --dryRun  Preview an edit and return expectedStamp without writing.',
  '  --writerName NAME  Set the editor name in the schedule stamp. Default: gr-scheduler-cli.',
  '  --version  Print the build version of GoodRelax Scheduler Command Line Interface and read no file. Use --version alone.',
  'Exit codes: 0 success, 1 refusal or runtime error, 2 usage error (a missing or unknown command, or a wrong argument).',
])
