---
name: {{skillName}}
description: Read, check, edit, compare and export GoodRelax Scheduler (GRS) schedule files (GRS JSON) with GRS CLI. Use this skill when the schedule is a file and no GRS page has the file open. When a GRS page has the schedule open, use the GRS Relay tools instead. Also use this skill when the GRS Relay tools are missing, because Node.js may not be installed on the PC.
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

GRS CLI and GRS Relay need Node.js 20.19 or later on the 20.x line, or Node.js 22.12 or later.

1. Run `node --version` before the first use of GRS CLI, and when the GRS Relay tools are missing.
2. If Node.js is missing or too old, ask the person before you install anything. Ask in the language of the person, and name the program that needs Node.js.
   - Missing: "GRS CLI needs Node.js, and this PC does not have Node.js. May I download Node.js from the official site (nodejs.org) and install Node.js? Yes / No"
   - Too old: "GRS CLI needs a newer Node.js. This PC has Node.js <version>. May I download the newest LTS version from the official site (nodejs.org) and replace Node.js <version>? Yes / No"
3. Install the newest LTS version of Node.js only after the person answers Yes.
   - Windows: run `winget install --id OpenJS.NodeJS.LTS --exact --source winget`. winget downloads the installer from nodejs.org. Tell the person first that Windows asks for permission to install. If winget is missing, use the installer (.msi) from <https://nodejs.org/en/download>.
   - macOS: use the installer (.pkg) from <https://nodejs.org/en/download>.
   - Linux: follow <https://nodejs.org/en/download>.
4. If the person answers No, or if the installation fails, do not try another way to install Node.js. Tell the person the address <https://nodejs.org/en/download>.
5. After the installation, run `node --version` again. If Node.js or the GRS Relay tools are still missing, ask the person to close and restart the AI app.

## Edit a schedule

1. Run the edit with `--dryRun`. The dry run writes no file, and returns the differences and `expectedStamp`.
2. Check the differences against the request of the person.
3. Run the same edit without `--dryRun`, and pass the `expectedStamp` of the dry run: `applyCommands` takes `expectedStamp` inside `--request`, and `applyFixProposals` takes `--expectedStamp`.
4. If GRS CLI refuses with `staleStamp` or `fileChanged`, the file changed in the meantime. Read the file again, and start again from step 1.

`readSchema` with `--part commands` lists the commands. `readSchema` with `--part commands --defs <command>` returns the definition of one command. GRS CLI prints on the standard error the name of each dated backup that GRS CLI makes or deletes.

## Export a schedule

`exportJson` and `exportMspdi` write in the current directory when you pass a file name, and in any folder when you pass a full path. If GRS CLI refuses with `fileExists`, ask the person before you pass `--canOverwrite true`.
