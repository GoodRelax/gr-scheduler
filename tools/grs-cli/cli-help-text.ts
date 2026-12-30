// File: cli-help-text: Describes the tools and options whose command-line behavior differs from Relay.

const EDIT_SAFETY_HELP =
  'A write requires expectedStamp. A --dryRun returns the file stamp as expectedStamp and makes no backup.\n' +
  'An edit of an older file saves the newest GRS JSON version. A GRS that knows only an older major version cannot open the saved file.\n' +
  'Before GRS CLI converts a file of an older major version, GRS CLI also keeps the original content beside the file under a dated name, for example plan-bak-20261230-235100.json. No later edit overwrites the dated file.\n' +
  'GRS CLI refuses an edit and writes no file when GRS cannot open the edited schedule. GRS CLI reads only UTF-8 text.'

const EDIT_HELP = `${EDIT_SAFETY_HELP}\n` +
  'A write reports the outcome and changedParts. A dry run reports the outcome, expectedStamp, the task, dependency and project field differences, changedTasksOnOpen, and changedParts.\n' +
  'For an older file, the write and the dry run also report grsJsonVersion.'

const EXPORT_NAME_HELP =
  'Use a name relative to the current directory with no drive, leading slash, colon, device name, or ".." part. ' +
  'The export and backup names cannot point to the source file.'

const READ_ONLY_HELP =
  'Read-only commands need Node.js 20.19 or later on the 20.x line, or Node.js 22.12 or later. ' +
  'Schedule reads use the named file. readDocumentDifferences also reads the supplied comparison input. ' +
  'Version and schema commands read no schedule file. Validation can use the system clock. ' +
  'The standalone bundle includes the schemas and needs no GRS page, Relay, or network access. ' +
  'The source launcher also needs repository dependencies, including Rolldown, and a writable temporary directory.'

// Why: GRS CLI keeps the refusal shape of GRS Relay, so a caller that uses both reads one shape (BOSS-Coordinator, F-10 of the PR 310 check).
const REFUSAL_HELP =
  'GRS CLI answers in the same shape as GRS Relay. When GRS CLI refuses a call, the refusal holds refusedBy relay. The value relay means that GRS CLI refused the call, not a GRS page.'

export const CLI_PUBLICATION_HELP = Object.freeze([EDIT_HELP, EXPORT_NAME_HELP, READ_ONLY_HELP, REFUSAL_HELP])

export const CLI_TOOL_DESCRIPTIONS: Readonly<Record<string, string>> = Object.freeze({
  applyCommands: `Applies a batch and saves the schedule in place after a .bak copy.\n${EDIT_HELP}`,
  applyFixProposals: `Applies Delay Diagnosis fixes as a batch and saves the schedule in place after a .bak copy.\n${EDIT_HELP}`,
  exportJson: `Writes GRS JSON to --fileName ending in .json. The answer reports acceptance and fileName, or a refusal.\n${EXPORT_NAME_HELP}`,
  exportMspdi: `Writes Microsoft Project XML to --fileName ending in .xml. The answer reports acceptance and fileName, or a refusal.\n${EXPORT_NAME_HELP}`,
  newestKnownGrsJsonVersion: 'Returns the newest GRS JSON version supported by the CLI as a JSON string.',
  pageAgentApiVersion: 'Returns the Agent API version used by the CLI as a JSON string.',
})

const EXPORT_ARGUMENT_DESCRIPTIONS = Object.freeze({
  fileName: EXPORT_NAME_HELP,
  canOverwrite: 'Allow replacement of an existing export after moving the old export to <fileName>.bak.',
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
  '  --writerName NAME  Set the editor name in the schedule stamp. Default: grs-cli.',
  '  --version  Print the build version of GRS CLI and read no file. Use --version alone.',
  'Exit codes: 0 success, 1 refusal or runtime error, 2 usage error, 3 bundle failure.',
])
