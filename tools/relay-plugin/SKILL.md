---
name: {{skillName}}
description: Read, check, edit, compare and export GoodRelax Scheduler (GRS) schedule files (GRS JSON) with GRS CLI. Use this skill when the schedule is a file and no GRS page has the file open. When a GRS page has the schedule open, use the GRS Relay tools instead.
---

# GRS CLI

GRS CLI is a command-line program that reads, checks, edits, compares and exports GRS JSON files without opening the GRS page.

## Choose GRS CLI or GRS Relay

- If a GRS page has the same file open, do not use GRS CLI. Use the tools of the MCP server `{{serverName}}` ({{displayName}}). The GRS page holds edits that the file does not hold yet.
- If no GRS page has the file open, use GRS CLI.
- If you do not know whether a GRS page has the file open, ask the person.

## Run GRS CLI

```text
node "${CLAUDE_PLUGIN_ROOT}/cli/grs-cli.mjs" <tool> <grs-json-file> [--<argument> <value>]... [--dryRun]
```

- `--help` lists every tool and the rules for writing. `<tool> --help` describes the tool and every argument. Read `<tool> --help` before the first use of a tool.
- A JSON argument takes inline JSON, the name of a JSON file, or `-` for the standard input. For a long request, or on Windows, write the request to a file and pass the name of the file.
- GRS CLI prints the answer as JSON on the standard output. Exit code 0 means accepted, 1 means refused, and 2 means a wrong argument.

## Node.js

GRS CLI needs Node.js 20.19 or later on the 20.x line, or Node.js 22.12 or later. `node --version` shows the version.

## Edit a schedule

1. Run the edit with `--dryRun`. The dry run writes no file, and returns the differences and `expectedStamp`.
2. Check the differences against the request of the person.
3. Run the same edit without `--dryRun`, and pass the `expectedStamp` of the dry run: `applyCommands` takes `expectedStamp` inside `--request`, and `applyFixProposals` takes `--expectedStamp`.
4. If GRS CLI refuses with `staleStamp` or `fileChanged`, the file changed in the meantime. Read the file again, and start again from step 1.

`readSchema` returns the schema of the commands. GRS CLI prints on the standard error the name of each dated backup that GRS CLI makes or deletes.

## Export a schedule

`exportJson` and `exportMspdi` write only inside the current directory. If GRS CLI refuses with `fileExists`, ask the person before you pass `--canOverwrite true`.
