# GRS CLI

GRS CLI runs [GRS Relay's tools](../../src/adapter/mcp-tool-translator/mcp-tool-descriptions.json) against local GRS JSON files without a browser. `grs-cli --help` lists the available tools. `grs-cli <tool> --help` shows the tool's Relay description and arguments.

    grs-cli <tool> [<grs-json-file>] [--<argument> <value>]... [--dryRun] [--writerName NAME]

The positional `<grs-json-file>` is provisional. Every tool requires it except `newestKnownGrsJsonVersion`, `pageAgentApiVersion`, and `readSchema`. For a symbolic link, the CLI reads and edits the target and leaves the link in place. Older files are converted in memory with notes on stderr. Files newer than the known format and files refused by the codec exit with an error.

A boolean tool argument alone means `true`. You can also pass `true` or `false` explicitly. Arrays accept a comma-separated list or a JSON array. For `applyFixProposals`, pass an explicit `[]` to apply the recommended fixes. An empty or blank comma list is a usage error. Object arguments accept a path to a JSON file, `-` for stdin, or an inline JSON object. The CLI checks command-line usage before reading any file or stdin. The CLI prints Agent API answers as JSON and `readSchema` prints Relay's text.

`applyCommands` reads a Relay `request` object. If `expectedStamp` is absent from the request, the CLI supplies the stamp from the file it just opened. For an accepted `applyCommands` or `applyFixProposals`, the CLI exports the edited document and reads it back through the codec before replacing the original. A write is refused if the original bytes changed before the final content check. The written file keeps the indentation, line ends and final line end of the original file; rows and keys are in the order the GRS save writes. A write is a save, so `documentStamp.fileSavedAt` becomes the time of the write; `--dryRun` leaves it.

`readTaskRows` and `validateDocument` answer as the Agent API does. For a file that does not fit the GRS JSON Schema, `validateDocument` counts every fault as `schemaViolation`, prints each fault on stderr, and answers `hasRun` false for the checks that need an open document; it exits with 0, because the checks ran. A newer file, or an older file that cannot be converted, is still refused.

`readDocumentDifferences` compares an earlier file, `--beforeDocument`, with the positional file. Only GRS CLI has this tool. Both files pass the same reading and writing before the comparison, so the order of rows and keys makes no difference, and neither file is written. It compares only tasks, dependencies, the resources assigned to tasks and the project fields; `--dryRun` answers in the same shape.

The CLI uses an atomic rename and has no lock. Two writers at the same moment can still lose one edit. A GRS page holding the same file open is another writer.

- `--dryRun` is provisional. It runs the same edit and JSON validation, then prints, without writing the file, the outcome; the changes the commands make in the shape of `readDocumentDifferences` (CR-946): `addedTasks` and `deletedTasks` (`taskUid`, `taskName`), `changedTasks` (`taskUid`, `field`, `before`, `after`), and `addedDependencies`, `deletedDependencies`, `changedDependencies` (`predecessorUid`, `successorUid`, `type`, and for a changed one `field`, `before`, `after`); and `changedTasksOnOpen` (provisional: the field changes that opening the file makes, such as a percent complete recounted from the dates or a conversion from an older version). The same task can be in both `changedTasks` and `changedTasksOnOpen`: opening changes a value first, and the commands change it again.
- `--writerName NAME` is provisional. It names the agent in the stamp of a schedule edit and defaults to `grs-cli`. The name must fit the document schema. `user` is reserved for the person at the screen.

`exportJson` and `exportMspdi` require `--fileName` and write atomically. A relative path is resolved from the current working directory. With `--canOverwrite true`, an existing file is moved to `<fileName>.bak`, replacing any older backup. If publication fails, the CLI restores the original from the backup. If restoration also fails, the CLI reports the backup path.

The staged export's publication transitions are defined by `exportPublicationStateMachine`. Each cell gives the next state.

| Event | No backup moved (`unbacked`) | Original moved (`backedUp`) |
| --- | --- | --- |
| `Published` | `published` | `published` |
| `PublishFailed` | `failed` | `restoring` |

```mermaid
stateDiagram-v2
    unbacked --> published: Published
    unbacked --> failed: PublishFailed
    backedUp --> published: Published
    backedUp --> restoring: PublishFailed
```

## PowerShell examples

Run the source launcher with the repository dependencies installed. The request file in these examples contains a JSON object with `commands`.

    $cli = 'tools/grs-cli/grs-cli.mjs'
    node $cli --help
    node $cli readSearchRows 'Plan.json' --word 'Survey' --offset 0 --limit 5
    node $cli readDocument 'Plan.json' --taskUids '2,3' --parts 'tasks'
    node $cli readTaskRows 'Plan.json' --taskUids '2,3' --columnKeys 'taskName,notes'
    node $cli validateDocument 'Plan.json'
    node $cli readDocumentDifferences 'Plan.json' --beforeDocument 'Earlier plan.json'
    node $cli readSchema --part document --defs 'Task'
    node $cli applyCommands 'Plan.json' --request 'changes.json' --dryRun
    node $cli applyCommands 'Plan.json' --request 'changes.json' --writerName 'Planner'
    node $cli exportJson 'Plan.json' --fileName 'out.json'

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Success |
| `1` | Refused operation or runtime error |
| `2` | Usage error |
| `3` | Bundle failure |

## Standalone build

`build-standalone.mjs` bundles the CLI and its schemas into one file. The resulting file runs with Node.js from any directory.

    node tools/grs-cli/build-standalone.mjs --out 'schedule-tool.mjs'
    node 'schedule-tool.mjs' --help
