# GoodRelax Scheduler Command Line Interface

GoodRelax Scheduler Command Line Interface runs [GoodRelax Scheduler Relay tools](../../src/adapter/mcp-tool-translator/mcp-tool-descriptions.json) against local GRS JSON files without a browser. `gr-scheduler-cli --help` lists the tools and options. `gr-scheduler-cli <tool> --help` shows the tool description and arguments.

    gr-scheduler-cli <tool> [<grs-json-file>] [--<argument> <value>]... [--dryRun] [--writerName NAME]

GoodRelax Scheduler Command Line Interface needs Node.js 20.19 or later on the 20.x line, or Node.js 22.12 or later. Schedule reads use the named file, and `readDocumentDifferences` also reads the supplied comparison input. Version and schema commands read no schedule file. Validation can use the system clock for `actualDateAfterNow`. The standalone bundle includes the schemas and needs no GRS page, Relay, or network access. The source launcher also needs repository dependencies, including Rolldown, and a writable temporary directory.

All tools require a positional `<grs-json-file>` except `newestKnownGrsJsonVersion`, `pageAgentApiVersion`, `readSchema`, and `readHowToConvertScheduleToGrsJson`. For a symbolic link, the CLI reads and edits the target and leaves the link in place. Opening an older file converts the schedule in memory and prints conversion notes on stderr. GoodRelax Scheduler Command Line Interface refuses a file in a newer format with `grsJsonVersionTooNew`, also when only the minor or patch version is newer.

Run `gr-scheduler-cli readHowToConvertScheduleToGrsJson` with no arguments to print instructions for converting a schedule from Excel, PowerPoint, PDF or an image to GRS JSON. The instructions show how to write the file and check it with `validateDocument`.

A boolean argument without a value means `true`. Boolean arguments also accept explicit `true` and `false`. Array arguments accept comma-separated lists and JSON arrays. For `applyFixProposals`, pass an explicit `[]` to apply the recommended fixes. An empty or blank comma list is a usage error (exit code 2). Object arguments accept a path to a JSON file, `-` for stdin, or an inline JSON object. The CLI validates command-line usage before reading files or stdin. GoodRelax Scheduler Command Line Interface reads files and stdin as UTF-8 text. A schedule file in another encoding gives the refusal `openedFileUnreadable`, and a request file or stdin in another encoding gives `malformedRequest`. Most tools print JSON answers. `readSchema` prints the Relay schema text.

## Refusals

GoodRelax Scheduler Command Line Interface refuses a call with the JSON shape of GoodRelax Scheduler Relay on stdout: `isAccepted` is `false`, and `refusal` holds `refusedBy`, `member` (the name of the tool), `reason`, `message` and the fields of the reason. GoodRelax Scheduler Command Line Interface also prints the message on stderr. A refusal holds no content of the schedule.

| `refusedBy` | `reason` | Cause |
| --- | --- | --- |
| `page` | `openedFileUnreadable` | The schedule file is missing, unreadable, empty, not UTF-8 or not JSON |
| `page` | `schemaViolation` | The schedule file does not fit the GRS JSON Schema; `documentFaults` lists the faults |
| `page` | `grsJsonVersionTooNew` | The schedule file has a newer format; `newestKnownGrsJsonVersion` holds the newest version that GoodRelax Scheduler Command Line Interface knows |
| `page` | `documentInvalid` | GRS could not open the edited schedule; `documentFaults` lists the faults |
| `page` | The reason of the Agent API | The Agent API refuses the stamp, a command or an argument |
| `relay` | `malformedRequest` | An argument is unknown, missing or wrong; `jsonPointer` names the argument, and the exit code is 2 |
| `relay` | `badFileName` | `fileName` breaks a rule of export names |
| `relay` | `fileExists` | The export exists and `--canOverwrite` is absent; `existingFilePath` holds the path |
| `relay` | `fileChanged` | Another program changed the file after GoodRelax Scheduler Command Line Interface opened the file |
| `relay` | `saveFolderUnavailable` | GoodRelax Scheduler Command Line Interface cannot write the file, a backup or a folder; `saveFolderPath` holds the folder |

`refusedBy` `page` means that GoodRelax Scheduler Command Line Interface could not open the schedule file, or that the schedule or a command broke a rule. `refusedBy` `relay` means that an argument or a file name broke a rule, or that GoodRelax Scheduler Command Line Interface could not write a file. GoodRelax Scheduler Command Line Interface uses no GRS page and no GoodRelax Scheduler Relay. A missing or unknown tool name prints only the usage on stderr, with exit code 2.

## Checks and comparisons

`readTasks` and `validateDocument` answer as the Agent API does. In a `readTasks` answer, `tasks` contains the requested page and `matchingTaskCount` counts all matches. For a file that does not fit the GRS JSON Schema, `validateDocument` counts every fault as `schemaViolation` and prints each fault on stderr. The command returns `hasRun: false` for checks that need an open document and exits with 0 after reporting the schema faults. An older file that cannot be converted counts as one `schemaViolation`. The CLI refuses newer files.

`readDocumentDifferences` compares the earlier file passed as `--beforeDocument` with the positional file. GoodRelax Scheduler Command Line Interface alone holds `readDocumentDifferences`; GoodRelax Scheduler Relay does not. `readDocumentDifferences` reads and normalizes both files in memory, so row and key order do not count as differences. `readDocumentDifferences` reports differences in tasks, dependencies, resources assigned to tasks, and project fields. A dry run uses the same fields for these differences.

## Schedule edits

`applyCommands` requires `expectedStamp` in the request object for a write. `applyFixProposals` requires `--expectedStamp` for a write. Use the stamp returned by `readStamp` or by a dry run. A dry run fills a missing stamp from the file and returns the original stamp as `expectedStamp`, even when the caller supplies a stamp.

An accepted edit with content changes is encoded, read back through the codec, and checked as GRS checks a file on opening. If GRS cannot open the edited schedule, the CLI writes no file and refuses with `documentInvalid`, and `documentFaults` lists the values to correct. Before replacing the schedule, the CLI stages the original bytes and publishes the plain backup, replacing any previous plain backup on success. The plain backup has the name of the file with `-auto-bak` added before the extension, for example `plan-auto-bak.json` for `plan.json`. The CLI never reads, replaces or deletes a file named `<file>.bak`. The CLI also keeps the original bytes in a dated backup beside the schedule when a write converts an older file, when a write deletes a task or a task group, and when no dated backup is newer than 15 minutes. The name holds the local time, for example `plan-auto-bak-20261230-235100.json` for `plan.json`. The CLI prints the name on stderr. The answer of a write holds `backupFilePath`, the full path of the dated backup, or of the plain backup when the write made no dated backup. If the name is taken, the CLI waits for the next second, so no write replaces an earlier dated backup. Both backups get the mode and the owner of the schedule. For a symbolic link, backups sit beside the target. A dry run or unchanged edit creates no backup. A backup failure aborts the schedule write. The final check verifies the original bytes, file identity, and permissions before publication. A concurrent change produces a `fileChanged` refusal even if recovery fails. A read-only schedule and a read-only plain backup are refused.

After a write, the CLI deletes a dated backup only when all of the following conditions hold, and prints the name of each deleted backup on stderr.

1. The entry is a regular file beside the schedule, and the name has the form `<name>-auto-bak-<date>-<time>` with a real date and time. The cleanup never deletes the plain backup, a folder, a symbolic link or a file with another name.
2. The time in the name is more than 30 days before the clock of the PC.
3. The backup is not one of the 10 newest dated backups.
4. The CLI can read the content as GRS JSON of the current major version. The backups of files in an older format stay.

If the CLI cannot delete a backup, the CLI prints the name on stderr and still reports the successful write. A dry run, a refusal and an unchanged edit delete nothing.

A saved schedule keeps the original indentation, line endings, final line ending, and mode. On POSIX, the CLI preserves the owner and group or refuses the write. The CLI does not preserve ACLs. The codec orders rows and keys as in a GRS save. A successful write sets `documentStamp.fileSavedAt` to the save time and omits `writerBuiltAt`. The CLI never writes an update time twice: when the clock is not later than the update times in the stamp of the file, the CLI writes the latest of the update times plus one second. An update time more than one day ahead of the clock does not count. An unchanged edit preserves the original file and save time. Atomic rename does not lock the schedule. Two writers at the same moment can race between the final check and the rename and lose one edit and one plain backup. A GRS page holding the same file open is another writer.

An edit of an older file saves the newest GRS JSON version. A GRS that knows only an older major version cannot open the saved file. The write and dry-run answers report `grsJsonVersion: { before, after }` for an older file. The write also prints the following line on stderr.

    GoodRelax Scheduler Command Line Interface saves <given name> as GRS JSON <newest>; a GRS that knows only GRS JSON <previous major>.x or an older format cannot open the file.

When only the minor version rises, the line ends after `<newest>`.

If the write succeeds and backup cleanup fails, the CLI prints the upgrade line on stderr before the JSON answer and reports the retained backup on stderr after the answer.

`--dryRun` runs the edit and validates the proposed JSON without writing. The dry-run answer contains `outcome`, `expectedStamp`, and the following differences.

- `addedTasks` and `deletedTasks` list task UIDs and names.
- `changedTasks` lists one entry per changed task field, with `taskUid`, `field`, `before`, and `after`. The array length counts fields. Changes to assigned resource names use the `resourceNames` field.
- `addedDependencies` and `deletedDependencies` identify dependencies by `predecessorUid`, `successorUid`, and `type`. `changedDependencies` adds `field`, `before`, and `after` and counts changed fields. `linkLag` is stored in tenths of a minute.
- `changedProjectFields` lists one entry per changed project field, with `field`, `before`, and `after`.
- `changedTasksOnOpen` lists task field changes made during opening, such as the conversion of an older file. A field can change again during the edit and also appear in `changedTasks`.
- `changedParts` compares the original file with the proposed save and includes changes made during opening. The sorted paths include `documentSettings`, `changeLogEntries`, and `scheduleData.project` when those parts change. The list omits `scheduleData.tasks`, `documentStamp`, `grsJsonVersion`, `writerBuiltAt`, `$schema`, and legacy version and build fields. The write answer also contains `changedParts`.

`--writerName NAME` sets the agent name in the edit stamp and defaults to `gr-scheduler-cli`. The name must fit the document schema. The name `user` is reserved for the schedule editor in GRS.

## Exports

`exportJson` and `exportMspdi` require `--fileName` ending in `.json` and `.xml`, respectively. The name uses native path separators, and is relative to the current directory or a full path. A full path can name any folder. The resolved destination of a relative name must stay within the current directory, including paths through symbolic links or junctions. Relay's name rules disallow colons except after a drive letter, device names, empty parts, `.` and `..` parts, control characters, characters that change the reading direction, and other invalid filename characters. An export refuses to overwrite the source through either the destination or the plain backup of the destination, including hard-link aliases. If the source file changes after opening, the export refuses with `fileChanged`. If GoodRelax Scheduler Command Line Interface cannot read the source file again, the export refuses with `openedFileUnreadable`. The CLI makes the missing folders of the name. The success answer contains `isAccepted`, `savedFilePath` (the absolute path), `savedFileBytes` and `backupFilePath` (`null` when the export replaced no file), as in GoodRelax Scheduler Relay.

An export refuses a symbolic link or a folder as the destination with `badFileName`. Without `--canOverwrite`, an existing regular file produces `fileExists`. An approved overwrite requires a writable destination and a writable existing plain backup. Changes to either entry during the writable checks abort the overwrite. The CLI keeps the previous plain backup under a temporary name, gives a staged copy of the existing export the name of the plain backup, and replaces the export with the staged export in one rename. The existing export keeps its name until the rename, so a stopped CLI leaves the export under its name. Right before the rename the CLI checks the source file and the existing export again: a changed source file gives `fileChanged`. Successful publication removes the kept previous backup. Failed publication removes the new plain backup and attempts to restore the previous backup. Recovery of a previous backup requires that no other file has the name of the plain backup. If recovery fails, the CLI reports the retained backup names. After a successful export or schedule write, cleanup failures leave the success answer intact and produce `warning: <relative name of the kept file> was left in place` on stderr. After a failed publication, cleanup failures are reported alongside the primary failure.

The `exportPublicationStateMachine` table governs publication and backup recovery. New exports start in `unbacked`. Replacement starts in `backingUp` when no previous backup exists and in `keepingPreviousBackup` when a previous backup exists. The new plain backup is a staged copy of the bytes that the CLI replaces. On a file system without hard links, the CLI makes an empty file under the free name and moves the staged copy onto the empty file, so a stopped CLI leaves an empty file at most and never a part of a file. The CLI replaces or removes the empty file only while the file is empty, so content that another program writes into the file stays. If the CLI cannot identify the empty file, the CLI leaves the file and reports the name. Right before the replacement the CLI checks that the new plain backup is still in place, and refuses when another program removed or replaced the plain backup. A new plain backup never replaces a file that another program put under the name in the meantime: a schedule edit then refuses with `fileChanged`, and the file of the other program stays. The dated backup is outside the table: the CLI writes the dated backup before the first state and removes the dated backup when the publication fails with `saveFolderUnavailable`. When the CLI refuses with `fileChanged`, the dated backup stays and the CLI prints the name on stderr, because another GoodRelax Scheduler Command Line Interface can have counted the dated backup and made none. For the same reason an edit that counted a recent dated backup looks for the dated backup again right before the replacement, and makes a dated backup when the counted one is gone. The CLI writes the bytes under a temporary name first, so the dated name never holds a half-written backup. If the removal fails, the CLI reports the name of the dated backup. The CLI deletes old dated backups only after `published` or `publishedWithKeptBackup`. The table is authoritative. Unlisted event crossings are `ignore`. `published`, `publishedWithKeptBackup`, `failed`, and `recoveryFailed` are final states.

| Current state | Success event and next state | Failure event and next state |
| --- | --- | --- |
| `unbacked` | `Published` -> `published` | `PublishFailed` -> `failed` |
| `keepingPreviousBackup` | `PreviousBackupKept` -> `backingUpWithPreviousBackup` | `PreviousBackupKeepFailed` -> `failed` |
| `backingUp` | `DestinationBackedUp` -> `backedUp` | `DestinationBackupFailed` -> `failed` |
| `backingUpWithPreviousBackup` | `DestinationBackedUp` -> `backedUpWithPreviousBackup` | `DestinationBackupFailed` -> `restoringPreviousBackup` |
| `backedUp` | `Published` -> `published` | `PublishFailed` -> `removingNewBackup` |
| `backedUpWithPreviousBackup` | `Published` -> `discardingPreviousBackup` | `PublishFailed` -> `removingNewBackupWithPreviousBackup` |
| `removingNewBackup` | `NewBackupRemoved` -> `failed` | `NewBackupRemoveFailed` -> `recoveryFailed` |
| `removingNewBackupWithPreviousBackup` | `NewBackupRemoved` -> `restoringPreviousBackup` | `NewBackupRemoveFailed` -> `recoveryFailed` |
| `restoringPreviousBackup` | `PreviousBackupRestored` -> `failed` | `PreviousBackupRestoreFailed` -> `recoveryFailed` |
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
    backingUp --> failed: DestinationBackupFailed
    backingUpWithPreviousBackup --> backedUpWithPreviousBackup: DestinationBackedUp
    backingUpWithPreviousBackup --> restoringPreviousBackup: DestinationBackupFailed
    backedUp --> published: Published
    backedUp --> removingNewBackup: PublishFailed
    backedUpWithPreviousBackup --> discardingPreviousBackup: Published
    backedUpWithPreviousBackup --> removingNewBackupWithPreviousBackup: PublishFailed
    removingNewBackup --> failed: NewBackupRemoved
    removingNewBackup --> recoveryFailed: NewBackupRemoveFailed
    removingNewBackupWithPreviousBackup --> restoringPreviousBackup: NewBackupRemoved
    removingNewBackupWithPreviousBackup --> recoveryFailed: NewBackupRemoveFailed
    restoringPreviousBackup --> failed: PreviousBackupRestored
    restoringPreviousBackup --> recoveryFailed: PreviousBackupRestoreFailed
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
    $cli = 'tools/gr-scheduler-cli/gr-scheduler-cli.mjs'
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

    node tools/gr-scheduler-cli/build-standalone.mjs --out 'schedule-tool.mjs' --sha256
    node 'schedule-tool.mjs' --help
    node 'schedule-tool.mjs' --version

`--sha256` also writes `schedule-tool.mjs.sha256`. The same commit gives the same bytes from any folder. `--version` prints the build version, which is the version of GoodRelax Scheduler Relay in `tools/artifact-versions.json`. `npm run build:relay` writes `dist-relay/gr-scheduler-cli.mjs` and `dist-relay/gr-scheduler-cli.mjs.sha256`, and `npm run build:relay-plugin` copies the committed `dist-relay/gr-scheduler-cli.mjs` into the GoodRelax Scheduler plugin.
