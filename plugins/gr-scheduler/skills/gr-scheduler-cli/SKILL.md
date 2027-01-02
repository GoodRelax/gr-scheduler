---
name: gr-scheduler-cli
description: Read, check, edit, compare and export GoodRelax Scheduler (GRS) schedule files (GRS JSON) with GoodRelax Scheduler Command Line Interface. Use this skill when the schedule is a file and no GRS page has the file open. When a GRS page has the schedule open, use the GoodRelax Scheduler Relay tools instead. Also use this skill when the GoodRelax Scheduler Relay tools are missing, because Node.js may not be installed on the PC.
---

# GoodRelax Scheduler Command Line Interface

GoodRelax Scheduler Command Line Interface is a command-line program that reads, checks, edits, compares and exports GRS JSON files without opening the GRS page.

## Choose GoodRelax Scheduler Command Line Interface or GoodRelax Scheduler Relay

- If a GRS page has the same file open, do not use GoodRelax Scheduler Command Line Interface. Use the tools of the MCP server `gr-scheduler-relay` (GoodRelax Scheduler Relay). The GRS page holds edits that the file does not hold yet.
- If no GRS page has the file open, use GoodRelax Scheduler Command Line Interface.
- If you do not know whether a GRS page has the file open, ask the person.

## Run GoodRelax Scheduler Command Line Interface

```text
node "${CLAUDE_PLUGIN_ROOT}/cli/gr-scheduler-cli.mjs" <tool> <grs-json-file> [--<argument> <value>]... [--dryRun]
```

- `--help` lists every tool and the rules for writing. `<tool> --help` describes the tool and every argument. Read `<tool> --help` before the first use of a tool.
- A JSON argument takes inline JSON, the name of a JSON file, or `-` for the standard input. For a long request, or on Windows, write the request to a file and pass the name of the file.
- GoodRelax Scheduler Command Line Interface prints the answer as JSON on the standard output. Exit code 0 means accepted, 1 means refused, and 2 means a wrong argument.

## Node.js

GoodRelax Scheduler Command Line Interface and GoodRelax Scheduler Relay need Node.js 20.19 or later on the 20.x line, or Node.js 22.12 or later.

1. Run `node --version` before the first use of GoodRelax Scheduler Command Line Interface, and when the GoodRelax Scheduler Relay tools are missing.
2. If Node.js is missing or too old, ask the person before you install anything. Ask in the language of the person, and name the program that needs Node.js.
   - Missing: "GoodRelax Scheduler Command Line Interface needs Node.js, and this PC does not have Node.js. May I download Node.js from the official site (nodejs.org) and install Node.js? Yes / No"
   - Too old: "GoodRelax Scheduler Command Line Interface needs a newer Node.js. This PC has Node.js <version>. May I download the newest LTS version from the official site (nodejs.org) and replace Node.js <version>? Yes / No"
3. Install the newest LTS version of Node.js only after the person answers Yes.
   - Windows: run `winget install --id OpenJS.NodeJS.LTS --exact --source winget`. winget downloads the installer from nodejs.org. Tell the person first that Windows asks for permission to install. If winget is missing, use the installer (.msi) from <https://nodejs.org/en/download>.
   - macOS: use the installer (.pkg) from <https://nodejs.org/en/download>.
   - Linux: follow <https://nodejs.org/en/download>.
4. If the person answers No, or if the installation fails, do not try another way to install Node.js. Tell the person the address <https://nodejs.org/en/download>.
5. After the installation, run `node --version` again. If Node.js or the GoodRelax Scheduler Relay tools are still missing, ask the person to close and restart the AI app.

## Edit a schedule

1. Run the edit with `--dryRun`. The dry run writes no file, and returns the differences and `expectedStamp`.
2. Check the differences against the request of the person.
3. Run the same edit without `--dryRun`, and pass the `expectedStamp` of the dry run: `applyCommands` takes `expectedStamp` inside `--request`, and `applyFixProposals` takes `--expectedStamp`.
4. If GoodRelax Scheduler Command Line Interface refuses with `staleStamp` or `fileChanged`, the file changed in the meantime. Read the file again, and start again from step 1.

`readSchema` with `--part commands` lists the commands. `readSchema` with `--part commands --defs <command>` returns the definition of one command. GoodRelax Scheduler Command Line Interface prints on the standard error the name of each dated backup that GoodRelax Scheduler Command Line Interface makes or deletes.

## Ask before you delete

Before you delete a task group, a task with child tasks, or tasks that you chose yourself, ask the person once per request. In the question, list the names of the task groups and the tasks that disappear, and point out the task groups that the person is not allowed to edit. When the person agrees, delete every listed item: deleteTaskGroup also deletes a task group that the person is not allowed to edit. Do not ask when the person named the tasks and none of the tasks has child tasks, or when the person told you in this conversation not to ask.

GoodRelax Scheduler Command Line Interface cannot undo an edit. The answer to a deletion of a task or a task group holds backupFilePath, the full path of the backup file that keeps the schedule before the deletion. Tell the person backupFilePath after the deletion, because the backup file is the only way to take back the deletion. To take back the deletion, copy the file at backupFilePath over the schedule file. The copy also removes every edit made after the deletion, so ask the person before you copy the file.

- deleteTask: Deletes the task taskUid, the child tasks of the task taskUid, and every task below the child tasks. GRS refuses deleteTask when the task taskUid is in a task group that has allowedEditorIds, because the current version of GRS cannot check who is using GRS. When only tasks below the task taskUid are in a task group that has allowedEditorIds, GRS accepts deleteTask and also deletes the tasks below the task taskUid.
- deleteTaskGroup: Deletes the task group taskGroupId, every task group below the task group taskGroupId, the tasks in the deleted task groups, and every task below the deleted tasks. GRS accepts deleteTaskGroup also when a task group has allowedEditorIds. deleteTaskGroup needs no deleteTask for the tasks in the task group. When deleteTaskGroup deletes the last task group, GRS makes a new top-level task group named Untitled, because the document always holds one.

## Export a schedule

`exportJson` and `exportMspdi` write in the current directory when you pass a file name, and in any folder when you pass a full path. If GoodRelax Scheduler Command Line Interface refuses with `fileExists`, ask the person before you pass `--canOverwrite true`.
