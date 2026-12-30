# GRS CLI

GRS CLI runs [GRS Relay tools](../../src/adapter/mcp-tool-translator/mcp-tool-descriptions.json) against local GRS JSON files without a browser. `grs-cli --help` lists the tools and options. `grs-cli <tool> --help` shows the tool description and arguments.

    grs-cli <tool> [<grs-json-file>] [--<argument> <value>]... [--dryRun] [--writerName NAME]

Read-only commands need Node.js 20.19 or later on the 20.x line, or Node.js 22.12 or later. Schedule reads use the named file, and `readDocumentDifferences` also reads the supplied comparison input. Version and schema commands read no schedule file. Validation can use the system clock for `actualDateAfterNow`. The standalone bundle includes the schemas and needs no GRS page, Relay, or network access. The source launcher also needs repository dependencies, including Rolldown, and a writable temporary directory.

All tools require a positional `<grs-json-file>` except `newestKnownGrsJsonVersion`, `pageAgentApiVersion`, `readSchema`, and `readHowToConvertScheduleToGrsJson`. For a symbolic link, the CLI reads and edits the target and leaves the link in place. Opening an older file converts the schedule in memory and prints conversion notes on stderr. Newer formats and files refused by the codec exit with an error.

Run `grs-cli readHowToConvertScheduleToGrsJson` with no arguments to print instructions for converting a schedule from Excel, PowerPoint, PDF or an image to GRS JSON. The instructions show how to write the file and check it with `validateDocument`.

A boolean argument without a value means `true`. Boolean arguments also accept explicit `true` and `false`. Array arguments accept comma-separated lists and JSON arrays. For `applyFixProposals`, pass an explicit `[]` to apply the recommended fixes. An empty or blank comma list is a usage error. Object arguments accept a path to a JSON file, `-` for stdin, or an inline JSON object. The CLI validates command-line usage before reading files or stdin. Most tools print JSON answers. `readSchema` prints the Relay schema text. GRS CLI answers in the same shape as GRS Relay. When GRS CLI refuses a call, the refusal holds `refusedBy` `relay`. The value `relay` means that GRS CLI refused the call, not a GRS page.

`readTasks` and `validateDocument` answer as the Agent API does. In a `readTasks` answer, `tasks` contains the requested page and `matchingTaskCount` counts all matches. For a file that does not fit the GRS JSON Schema, `validateDocument` counts every fault as `schemaViolation` and prints each fault on stderr. The command returns `hasRun: false` for checks that need an open document and exits with 0 after reporting the schema faults. The CLI refuses newer files and older files that cannot be converted.

`readDocumentDifferences` compares the earlier file passed as `--beforeDocument` with the positional file. GRS CLI alone holds `readDocumentDifferences`; GRS Relay does not. `readDocumentDifferences` reads and normalizes both files in memory, so row and key order do not count as differences. `readDocumentDifferences` reports differences in tasks, dependencies, resources assigned to tasks, and project fields. A dry run uses the same fields for these differences.

## Schedule edits

`applyCommands` requires `expectedStamp` in the request object for a write. `applyFixProposals` requires `--expectedStamp` for a write. Use the stamp returned by `readStamp` or by a dry run. A dry run fills a missing stamp from the file and returns the original stamp as `expectedStamp`, even when the caller supplies a stamp.

An accepted edit with content changes is encoded and read back through the codec. Before replacing the schedule, the CLI stages the original bytes and publishes `<file>.bak`, replacing any previous `.bak` on success. When a write upgrades GRS JSON 1.x, the CLI also keeps the original bytes at `<file>.bak.v1`. An existing `<file>.bak.v1` blocks the upgrade. Later same-version writes replace only `<file>.bak`. For a symbolic link, backups sit beside the target. A dry run or unchanged edit creates no backup. A backup failure aborts the schedule write. The final check verifies the original bytes, file identity, and permissions before publication. A concurrent change produces a `fileChanged` refusal even if recovery fails. A read-only schedule is refused.

A saved schedule keeps the original indentation, line endings, final line ending, and mode. On POSIX, the CLI preserves the owner and group or refuses the write. The CLI does not preserve ACLs. The codec orders rows and keys as in a GRS save. A successful write sets `documentStamp.fileSavedAt` to the save time and omits `writerBuiltAt`. An unchanged edit preserves the original file and save time. Atomic rename does not lock the schedule. Two writers at the same moment can race between the final check and the rename and lose one edit and one `.bak`. A GRS page holding the same file open is another writer.

An edit of an older file saves the newest GRS JSON version. A GRS version with support limited to the older format cannot open the upgraded file. The write and dry-run answers report `grsJsonVersion: { before, after }` for an older file. The write also prints the following line on stderr.

    GRS CLI saves <given name> as GRS JSON <newest>; a GRS that knows only GRS JSON <old> cannot open the file.

If the write succeeds and backup cleanup fails, the CLI prints the upgrade line on stderr before the JSON answer and reports the retained backup on stderr after the answer.

`--dryRun` runs the edit and validates the proposed JSON without writing. The dry-run answer contains `outcome`, `expectedStamp`, and the following differences.

- `addedTasks` and `deletedTasks` list task UIDs and names.
- `changedTasks` lists one entry per changed task field, with `taskUid`, `field`, `before`, and `after`. The array length counts fields. Changes to assigned resource names use the `resourceNames` field.
- `addedDependencies` and `deletedDependencies` identify dependencies by `predecessorUid`, `successorUid`, and `type`. `changedDependencies` adds `field`, `before`, and `after` and counts changed fields. `linkLag` is stored in tenths of a minute.
- `changedProjectFields` lists one entry per changed project field, with `field`, `before`, and `after`.
- `changedTasksOnOpen` lists task field changes made during opening, such as conversion or percent-complete recounting. A field can change again during the edit and also appear in `changedTasks`.
- `changedParts` compares the original file with the proposed save and includes changes made during opening. The sorted paths include `documentSettings`, `changeLogEntries`, and `scheduleData.project` when those parts change. The list omits `scheduleData.tasks`, `documentStamp`, `grsJsonVersion`, `writerBuiltAt`, `$schema`, and legacy version and build fields. The write answer also contains `changedParts`.

`--writerName NAME` sets the agent name in the edit stamp and defaults to `grs-cli`. The name must fit the document schema. The name `user` is reserved for the schedule editor in GRS.

`changedParts`, `--dryRun`, `--writerName`, the positional schedule file, and `fileChanged` remain provisional.

## Exports

`exportJson` and `exportMspdi` require `--fileName` ending in `.json` and `.xml`, respectively. The name uses native path separators and is relative to the current directory. The resolved destination must stay within the current directory, including paths through symbolic links or junctions. Relay's name rules disallow drives, leading slashes, colons, device names, empty parts, `.` and `..` parts, and other invalid filename characters. An export refuses to overwrite the source through either the destination or the destination's `.bak`, including hard-link aliases. An export also refuses if the source identity changes after opening. The success answer contains `isAccepted` and `fileName`.

An export refuses a symbolic-link destination. Without `--canOverwrite`, an existing regular file produces `fileExists`. An approved overwrite requires a writable destination and a writable existing `<fileName>.bak`. Changes to either entry during the writable checks abort the overwrite. The CLI keeps the previous `.bak` under a temporary name, moves the destination to `.bak`, and publishes the staged export. Successful publication removes the kept previous backup. Failed publication attempts to restore the destination and the previous backup. Recovery of a previous backup requires a vacant `.bak` name. If recovery fails, the CLI reports the retained backup names. After a successful export or schedule write, cleanup failures leave the success answer intact and produce `warning: <relative name of the kept file> was left in place` on stderr. After a failed publication, cleanup failures are reported alongside the primary failure.

The `exportPublicationStateMachine` table governs publication and backup recovery. New exports start in `unbacked`. Replacement starts in `backingUp` when no previous backup exists and in `keepingPreviousBackup` when a previous backup exists. For a schedule edit, backing up publishes the staged copy of the original bytes, and restoring removes the new copy before restoring the previous backup. An upgrade requiring a versioned copy emits `DestinationBackedUpForUpgrade` after ordinary backup publication. Failed schedule publication after versioned backup publication triggers removal of the versioned copy first. If removal fails, ordinary backup recovery continues and the recovery failure reports the retained versioned copy along with any other retained backups. The table is authoritative. Unlisted event crossings are `ignore`. `published`, `publishedWithKeptBackup`, `failed`, and `recoveryFailed` are final states.

| Current state | Success event and next state | Failure event and next state |
| --- | --- | --- |
| `unbacked` | `Published` -> `published` | `PublishFailed` -> `failed` |
| `keepingPreviousBackup` | `PreviousBackupKept` -> `backingUpWithPreviousBackup` | `PreviousBackupKeepFailed` -> `failed` |
| `backingUp` | `DestinationBackedUp` -> `backedUp`; `DestinationBackedUpForUpgrade` -> `publishingVersionedBackup` | `DestinationBackupFailed` -> `failed` |
| `backingUpWithPreviousBackup` | `DestinationBackedUp` -> `backedUpWithPreviousBackup`; `DestinationBackedUpForUpgrade` -> `publishingVersionedBackupWithPreviousBackup` | `DestinationBackupFailed` -> `restoringPreviousBackup` |
| `backedUp` | `Published` -> `published` | `PublishFailed` -> `restoringDestination` |
| `backedUpWithPreviousBackup` | `Published` -> `discardingPreviousBackup` | `PublishFailed` -> `restoringDestinationWithPreviousBackup` |
| `publishingVersionedBackup` | `VersionedBackupPublished` -> `backedUpWithVersionedBackup` | `VersionedBackupPublishFailed` -> `restoringDestination` |
| `publishingVersionedBackupWithPreviousBackup` | `VersionedBackupPublished` -> `backedUpWithPreviousAndVersionedBackups` | `VersionedBackupPublishFailed` -> `restoringDestinationWithPreviousBackup` |
| `backedUpWithVersionedBackup` | `Published` -> `published` | `PublishFailed` -> `removingVersionedBackup` |
| `backedUpWithPreviousAndVersionedBackups` | `Published` -> `discardingPreviousBackup` | `PublishFailed` -> `removingVersionedBackupWithPreviousBackup` |
| `removingVersionedBackup` | `VersionedBackupRemoved` -> `restoringDestination` | `VersionedBackupRemovalFailed` -> `restoringDestinationWithRetainedVersionedBackup` |
| `removingVersionedBackupWithPreviousBackup` | `VersionedBackupRemoved` -> `restoringDestinationWithPreviousBackup` | `VersionedBackupRemovalFailed` -> `restoringDestinationWithPreviousAndRetainedVersionedBackups` |
| `restoringDestination` | `DestinationRestored` -> `failed` | `DestinationRestoreFailed` -> `recoveryFailed` |
| `restoringDestinationWithPreviousBackup` | `DestinationRestored` -> `restoringPreviousBackup` | `DestinationRestoreFailed` -> `recoveryFailed` |
| `restoringDestinationWithRetainedVersionedBackup` | `DestinationRestored` -> `recoveryFailed` | `DestinationRestoreFailed` -> `recoveryFailed` |
| `restoringDestinationWithPreviousAndRetainedVersionedBackups` | `DestinationRestored` -> `restoringPreviousBackupWithRetainedVersionedBackup` | `DestinationRestoreFailed` -> `recoveryFailed` |
| `restoringPreviousBackup` | `PreviousBackupRestored` -> `failed` | `PreviousBackupRestoreFailed` -> `recoveryFailed` |
| `restoringPreviousBackupWithRetainedVersionedBackup` | `PreviousBackupRestored` -> `recoveryFailed` | `PreviousBackupRestoreFailed` -> `recoveryFailed` |
| `discardingPreviousBackup` | `PreviousBackupDiscarded` -> `published` | `PreviousBackupDiscardFailed` -> `publishedWithKeptBackup` |

```mermaid
stateDiagram-v2
    [*] --> unbacked: New export
    [*] --> backingUp: Replacement without previous backup
    [*] --> keepingPreviousBackup: Replacement with previous backup
    unbacked --> published: Published
    unbacked --> failed: PublishFailed
    keepingPreviousBackup --> backingUpWithPreviousBackup: PreviousBackupKept
    keepingPreviousBackup --> failed: PreviousBackupKeepFailed
    backingUp --> backedUp: DestinationBackedUp
    backingUp --> publishingVersionedBackup: DestinationBackedUpForUpgrade
    backingUp --> failed: DestinationBackupFailed
    backingUpWithPreviousBackup --> backedUpWithPreviousBackup: DestinationBackedUp
    backingUpWithPreviousBackup --> publishingVersionedBackupWithPreviousBackup: DestinationBackedUpForUpgrade
    backingUpWithPreviousBackup --> restoringPreviousBackup: DestinationBackupFailed
    backedUp --> published: Published
    backedUp --> restoringDestination: PublishFailed
    backedUpWithPreviousBackup --> discardingPreviousBackup: Published
    backedUpWithPreviousBackup --> restoringDestinationWithPreviousBackup: PublishFailed
    publishingVersionedBackup --> backedUpWithVersionedBackup: VersionedBackupPublished
    publishingVersionedBackup --> restoringDestination: VersionedBackupPublishFailed
    publishingVersionedBackupWithPreviousBackup --> backedUpWithPreviousAndVersionedBackups: VersionedBackupPublished
    publishingVersionedBackupWithPreviousBackup --> restoringDestinationWithPreviousBackup: VersionedBackupPublishFailed
    backedUpWithVersionedBackup --> published: Published
    backedUpWithVersionedBackup --> removingVersionedBackup: PublishFailed
    backedUpWithPreviousAndVersionedBackups --> discardingPreviousBackup: Published
    backedUpWithPreviousAndVersionedBackups --> removingVersionedBackupWithPreviousBackup: PublishFailed
    removingVersionedBackup --> restoringDestination: VersionedBackupRemoved
    removingVersionedBackup --> restoringDestinationWithRetainedVersionedBackup: VersionedBackupRemovalFailed
    removingVersionedBackupWithPreviousBackup --> restoringDestinationWithPreviousBackup: VersionedBackupRemoved
    removingVersionedBackupWithPreviousBackup --> restoringDestinationWithPreviousAndRetainedVersionedBackups: VersionedBackupRemovalFailed
    restoringDestination --> failed: DestinationRestored
    restoringDestination --> recoveryFailed: DestinationRestoreFailed
    restoringDestinationWithPreviousBackup --> restoringPreviousBackup: DestinationRestored
    restoringDestinationWithPreviousBackup --> recoveryFailed: DestinationRestoreFailed
    restoringDestinationWithRetainedVersionedBackup --> recoveryFailed: DestinationRestored
    restoringDestinationWithRetainedVersionedBackup --> recoveryFailed: DestinationRestoreFailed
    restoringDestinationWithPreviousAndRetainedVersionedBackups --> restoringPreviousBackupWithRetainedVersionedBackup: DestinationRestored
    restoringDestinationWithPreviousAndRetainedVersionedBackups --> recoveryFailed: DestinationRestoreFailed
    restoringPreviousBackup --> failed: PreviousBackupRestored
    restoringPreviousBackup --> recoveryFailed: PreviousBackupRestoreFailed
    restoringPreviousBackupWithRetainedVersionedBackup --> recoveryFailed: PreviousBackupRestored
    restoringPreviousBackupWithRetainedVersionedBackup --> recoveryFailed: PreviousBackupRestoreFailed
    discardingPreviousBackup --> published: PreviousBackupDiscarded
    discardingPreviousBackup --> publishedWithKeptBackup: PreviousBackupDiscardFailed
    published --> [*]
    publishedWithKeptBackup --> [*]
    failed --> [*]
    recoveryFailed --> [*]
```

## PowerShell examples

Run the source launcher with repository dependencies installed. Save `changes.json` as UTF-8 with a JSON object containing `commands`. Both invocations use the same in-memory request. The write uses the `expectedStamp` from the accepted dry run. The encoding settings preserve non-ASCII JSON in native command pipelines, including Windows PowerShell 5.1.

    $OutputEncoding = [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
    $cli = 'tools/grs-cli/grs-cli.mjs'
    node $cli --help
    node $cli readSearchRows 'Plan.json' --word 'Survey' --offset 0 --limit 5
    node $cli readDocument 'Plan.json' --taskUids '2,3' --parts 'tasks'
    node $cli readTasks 'Plan.json' --taskUids '2,3' --columnKeys 'taskName,notes'
    node $cli validateDocument 'Plan.json'
    node $cli readDocumentDifferences 'Plan.json' --beforeDocument 'Earlier plan.json'
    node $cli readSchema --part document --defs 'Task'
    $request = Get-Content 'changes.json' -Raw -Encoding UTF8 | ConvertFrom-Json
    $previewJson = $request | ConvertTo-Json -Depth 100 | node $cli applyCommands 'Plan.json' --request - --dryRun | Out-String
    if ($LASTEXITCODE -ne 0) { throw 'Dry run failed' }
    $preview = $previewJson | ConvertFrom-Json
    if ($preview.outcome.isAccepted -ne $true) { throw 'Dry run refused' }
    $request | Add-Member -NotePropertyName expectedStamp -NotePropertyValue $preview.expectedStamp -Force
    $request | ConvertTo-Json -Depth 100 | node $cli applyCommands 'Plan.json' --request - --writerName 'Planner'
    node $cli exportJson 'Plan.json' --fileName 'out.json'

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Success |
| `1` | Refused operation or runtime error |
| `2` | Usage error |
| `3` | Bundle failure |

## Standalone build

`build-standalone.mjs` bundles the CLI and schemas into one file. Node.js can run the bundle from any directory.

    node tools/grs-cli/build-standalone.mjs --out 'schedule-tool.mjs'
    node 'schedule-tool.mjs' --help
