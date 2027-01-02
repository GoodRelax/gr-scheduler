# GoodRelax Scheduler

GoodRelax Scheduler Relay lets Claude read and edit the schedule that you have open in a GoodRelax Scheduler (GRS) page.
GRS is a Gantt chart scheduler in one HTML file: <https://goodrelax.github.io/gr-scheduler/>.
GoodRelax Scheduler Relay serves the GRS page on your own PC (127.0.0.1) and carries each tool call of Claude to the GRS page.
The GRS page holds the only copy of the schedule; GoodRelax Scheduler Relay keeps no copy.

Version 2027.102.14341 (built 2027-01-02T01:43:41Z). 日本語の説明は [README-ja.md](README-ja.md) にあります。

## Where GoodRelax Scheduler Relay runs

| Claude surface | GoodRelax Scheduler Relay |
|---|---|
| Claude Code (terminal, IDE extensions, the Code tab of the desktop app) | Runs |
| Chat in Claude Desktop, Cowork included | Use gr-scheduler-relay.mcpb from the [download page](https://goodrelax.github.io/gr-scheduler/download/) instead of the plugin |
| Claude on the web and in the mobile apps | Does not run (Claude on the web and in the mobile apps starts no program on your PC) |

The plugin runs on the Node.js installed on your PC. The plugin needs Node.js 20.19 or later on the 20.x line, or Node.js 22.12 or later. If Node.js is missing or too old, Claude asks you whether Claude may download Node.js from the official site and install Node.js. Claude installs Node.js only after you answer Yes.

## Install

In Claude Code, run the two commands:

```text
/plugin marketplace add GoodRelax/gr-scheduler
/plugin install gr-scheduler@gr-scheduler
```

Then start a new session, or run `/reload-plugins`.

## Connect a GRS page

1. Ask Claude for the address of the GRS page. Claude calls the tool readPageUrl and shows the address (`http://127.0.0.1:<port>/#...`). The address changes each time GoodRelax Scheduler Relay starts.
2. Open the whole address, the part after `#` included, in your browser. Claude can also open the address in your default browser.
3. Open your schedule in that GRS page, and press the Agent API button in the page header.

A schedule open in another browser tab does not reach GoodRelax Scheduler Relay: open the file again in the GRS page at the address of step 1.

## Settings

| Setting | Default | Meaning |
|---|---|---|
| Save folder (`saveFolder`) | empty: the folder `Documents/GRS` in your home folder | When Claude gives only a file name, GoodRelax Scheduler Relay saves the file in the save folder. GoodRelax Scheduler Relay makes the folder on the first save. |
| Confirm before overwrite (`confirmsBeforeOverwrite`) | true | GoodRelax Scheduler Relay refuses to replace an existing file until Claude has asked you. The old file is kept in the same folder with -auto-bak added to the name (for example plan-auto-bak.json) either way. |

Claude Code asks for the settings when you enable the plugin. Claude cannot change either setting.

## What GoodRelax Scheduler Relay does, sends, and does not send

Each fact below comes from the source code of GoodRelax Scheduler Relay, and you can check each fact yourself.

- **Starting:** Claude starts GoodRelax Scheduler Relay as a Node.js program on your PC (`node server/gr-scheduler-relay.mjs`), and exchanges messages with GoodRelax Scheduler Relay through standard input and standard output. GoodRelax Scheduler Relay ends when Claude closes the standard input.
- **Listening:** GoodRelax Scheduler Relay waits for connections only on 127.0.0.1 (your own PC), on a free port number that changes at each start. GoodRelax Scheduler Relay serves only the GRS page at the address `/`, and connects only a GRS page that presents the secret key of the current start.
- **Connections out:** GoodRelax Scheduler Relay connects neither to the internet nor to another computer, except to save a file in a network folder that you chose or allowed. The Node.js modules that GoodRelax Scheduler Relay uses are http (the server side only, for the web server inside your PC), fs (files), crypto (the secret key), os, path and url (folder paths), and child_process (starting the browser).
- **The GRS page:** The Content-Security-Policy of the GRS page limits the connections of the GRS page to the address that the GRS page came from and to 127.0.0.1.
- **Where GoodRelax Scheduler Relay saves:** GoodRelax Scheduler Relay saves without asking in the save folder, in the folder where you opened Claude Code, in the folders you added to Claude Code (with `/add-dir`, `--add-dir`, or `additionalDirectories` in the Claude Code settings), and in all subfolders. Before GoodRelax Scheduler Relay saves in any other folder, GoodRelax Scheduler Relay asks you on the Claude Code screen. GoodRelax Scheduler Relay keeps the folders for which you choose Always in `.gr-scheduler/allowed-save-folders.txt` in your home folder. To take back a permission, delete the line of the folder. If you open Claude Code in your home folder, or choose Always for your home folder or for the top of a drive, GoodRelax Scheduler Relay saves without asking in every folder inside. In an AI app that cannot show the question, GoodRelax Scheduler Relay saves only inside the save folder.
- **Files:** GoodRelax Scheduler Relay writes the file that Claude saves, the previous version with -auto-bak added to the name (for example plan-auto-bak.json), a temporary .tmp file during the save, and the list of allowed folders. GoodRelax Scheduler Relay makes the folder of the file when the folder is missing. The list of allowed folders is the only file on your PC whose contents GoodRelax Scheduler Relay reads. The GRS page and the schemas are built into `server/gr-scheduler-relay.mjs`.
- **Other programs:** GoodRelax Scheduler Relay starts another program only when Claude asks GoodRelax Scheduler Relay to open the GRS page in your browser. On Windows rundll32.exe, and on macOS open, hands the GRS page address to your default browser.
- **What GoodRelax Scheduler Relay hands to Claude:** GoodRelax Scheduler Relay hands to Claude the answers that Claude asks for: the schedule contents, search results, the Delay Diagnosis Report, and exported schedules.
- **What reaches the AI company:** What GoodRelax Scheduler Relay hands to Claude becomes part of your conversation. Claude sends the schedule contents that Claude read to Anthropic, the company that runs Claude, in the same way as the text you type. Let Claude read only a schedule that you would also paste into the conversation. Your Claude plan or contract and your settings decide how long the contents are kept and whether the contents are used to train models. Team and Enterprise contracts differ from personal plans. See <https://code.claude.com/docs/en/data-usage>.

## What GoodRelax Scheduler Command Line Interface does

GoodRelax Scheduler Command Line Interface is a program that reads, checks and edits GRS JSON files on your PC without opening the GRS page. Claude uses GoodRelax Scheduler Command Line Interface for a schedule that no GRS page has open.

- **Where GoodRelax Scheduler Command Line Interface writes:** GoodRelax Scheduler Command Line Interface edits the schedule file that Claude names, in any folder. The settings "Save folder" and "Confirm before overwrite" apply only to GoodRelax Scheduler Relay, not to GoodRelax Scheduler Command Line Interface. While GoodRelax Scheduler Command Line Interface writes, GoodRelax Scheduler Command Line Interface keeps a temporary file (`.tmp`) in the same folder.
- **Backup:** Before an edit, GoodRelax Scheduler Command Line Interface keeps the original file in the same folder (for example `plan-auto-bak.json`). GoodRelax Scheduler Command Line Interface also keeps a dated backup (for example `plan-auto-bak-20261230-235100.json`) at the first edit, when 15 minutes or more have passed since the last dated backup, and at every edit that deletes a task or a task group. GoodRelax Scheduler Command Line Interface keeps dated backups for 30 days and deletes older dated backups at the next edit. The 10 newest dated backups stay after 30 days. GoodRelax Scheduler Command Line Interface deletes only files that have `-auto-bak-` and a date and time in the name. GoodRelax Scheduler Command Line Interface does not delete a backup that you made under another name.
- **Exports:** GoodRelax Scheduler Command Line Interface writes exported files in the folder that Claude names.
- **Connections out:** GoodRelax Scheduler Command Line Interface connects to no network and starts no other program.
- **What reaches the AI company:** The schedule contents that GoodRelax Scheduler Command Line Interface hands to Claude become part of your conversation and reach Anthropic, in the same way as with GoodRelax Scheduler Relay. Your Claude plan or contract and your settings decide how long the contents are kept and whether the contents are used to train models. Team and Enterprise contracts differ from personal plans. See <https://code.claude.com/docs/en/data-usage>.

## What is inside this folder

| File | What it is |
|---|---|
| `.claude-plugin/plugin.json` | The plugin manifest |
| `.mcp.json` | Starts the MCP server: `node ${CLAUDE_PLUGIN_ROOT}/server/gr-scheduler-relay.mjs` |
| `server/gr-scheduler-relay.mjs` | The MCP server. The same bytes as `server/gr-scheduler-relay.mjs` inside gr-scheduler-relay.mcpb of the same version. The GRS page (one HTML file) is inside it as a base64 string, and the two JSON schemas as strings |
| `cli/gr-scheduler-cli.mjs` | GoodRelax Scheduler Command Line Interface. The same bytes as gr-scheduler-cli.mjs of the same version on the [download page](https://goodrelax.github.io/gr-scheduler/download/) |
| `skills/gr-scheduler-cli/SKILL.md` | The skill that tells Claude when and how to use GoodRelax Scheduler Command Line Interface |
| `LICENSE`, `NOTICE` | Apache License 2.0 |

`server/gr-scheduler-relay.mjs` and `cli/gr-scheduler-cli.mjs` are built from the TypeScript source in [GoodRelax/gr-scheduler](https://github.com/GoodRelax/gr-scheduler): the main part is in `src/framework/mcp-relay-server`, GoodRelax Scheduler Command Line Interface is in `tools/gr-scheduler-cli`, the build steps are `npm run build`, `npm run build:relay` and `npm run build:relay-plugin`. Do not edit the files of this folder by hand; `tools/build_relay_plugin.mjs` writes them.

## License

Apache License 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
