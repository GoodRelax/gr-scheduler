# GRS Relay

GRS Relay lets Claude read and edit the schedule that you have open in a GoodRelax Scheduler (GRS) page.
GRS is a Gantt chart scheduler in one HTML file: <https://goodrelax.github.io/gr-scheduler/>.
GRS Relay serves the GRS page on your own PC (127.0.0.1) and carries each tool call of Claude to the GRS page.
The GRS page holds the only copy of the schedule; GRS Relay keeps no copy.

Version 2026.1228.155057 (built 2026-12-28T15:50:57Z). 日本語の説明は [README-ja.md](README-ja.md) にあります。

## Where GRS Relay runs

| Claude surface | GRS Relay |
|---|---|
| Claude Code (terminal, IDE extensions, the Code tab of the desktop app) | Runs |
| Cowork, when the Cowork session runs on your PC | Runs |
| Chat on claude.ai, the desktop app and the mobile apps | Does not run (chat starts no program on your PC). In the chat of Claude Desktop, use grs-relay.mcpb from the [download page](https://goodrelax.github.io/gr-scheduler/download/) |

GRS Relay needs Node.js 18 or later on your PC: Claude starts GRS Relay with the `node` command.

## Install

In Claude Code, run the two commands:

```text
/plugin marketplace add GoodRelax/gr-scheduler
/plugin install grs-relay@gr-scheduler
```

Then start a new session, or run `/reload-plugins`.

## Connect a GRS page

1. Ask Claude for the address of the GRS page. Claude calls the tool readPageUrl and shows the address (`http://127.0.0.1:<port>/#...`). The address changes each time GRS Relay starts.
2. Open the whole address, the part after `#` included, in your browser. Claude can also open the address in your default browser.
3. Open your schedule in that GRS page, and press the Agent API button in the page header.

A schedule open in another browser tab does not reach GRS Relay: open the file again in the GRS page at the address of step 1.

## Settings

| Setting | Default | Meaning |
|---|---|---|
| Save folder (`saveFolder`) | empty: the folder GRS in your Documents folder | Claude saves files only inside this folder. GRS Relay makes the folder on the first save. |
| Confirm before overwrite (`confirmsBeforeOverwrite`) | true | GRS Relay refuses to replace an existing file until Claude has asked you. The old file is kept as .bak either way. |

Claude Code asks for the settings when you enable the plugin. Claude cannot change either setting.

## What GRS Relay does, sends, and does not send

Each fact below comes from the source code of GRS Relay, and you can check each fact yourself.

- **Starting:** Claude starts GRS Relay as a Node.js program on your PC (`node server/grs-relay.mjs`), and exchanges messages with GRS Relay through standard input and standard output. GRS Relay ends when Claude closes the standard input.
- **Listening:** GRS Relay waits for connections only on 127.0.0.1 (your own PC), on a free port number that changes at each start. GRS Relay serves only the GRS page at the address `/`, and connects only a GRS page that presents the secret key of the current start.
- **Connections out:** GRS Relay connects neither to the internet nor to another computer. The Node.js modules that GRS Relay uses are http (the server side only, for the web server inside your PC), fs (files), crypto (the secret key), os and path (folder paths), and child_process (starting the browser).
- **The GRS page:** The Content-Security-Policy of the GRS page limits the connections of the GRS page to the address that the GRS page came from and to 127.0.0.1.
- **Files:** GRS Relay writes files only inside the save folder: the file that Claude saves, the previous version as .bak, and a temporary .tmp file during the save. GRS Relay makes the save folder when the save folder is missing. GRS Relay refuses a file name that leads out of the save folder. GRS Relay reads the contents of no file on your PC; the GRS page and the schemas are built into `server/grs-relay.mjs`.
- **Other programs:** GRS Relay starts another program only when Claude asks GRS Relay to open the GRS page in your browser. On Windows rundll32.exe, and on macOS open, hands the GRS page address to your default browser.
- **What GRS Relay hands to Claude:** GRS Relay hands to Claude the answers that Claude asks for: the schedule contents, search results, the Delay Diagnosis Report, and exported schedules.
- **What reaches the AI company:** What GRS Relay hands to Claude becomes part of your conversation. Claude sends the schedule contents that Claude read to Anthropic, the company that runs Claude, in the same way as the text you type. Let Claude read only a schedule that you would also paste into the conversation.

## What is inside this folder

| File | What it is |
|---|---|
| `.claude-plugin/plugin.json` | The plugin manifest |
| `.mcp.json` | Starts the MCP server: `node ${CLAUDE_PLUGIN_ROOT}/server/grs-relay.mjs` |
| `server/grs-relay.mjs` | The MCP server. The same bytes as `server/grs-relay.mjs` inside grs-relay.mcpb of the same version. The GRS page (one HTML file) is inside it as a base64 string, and the two JSON schemas as strings |
| `LICENSE`, `NOTICE` | Apache License 2.0 |

`server/grs-relay.mjs` is built from the TypeScript source in [GoodRelax/gr-scheduler](https://github.com/GoodRelax/gr-scheduler): the main part is in `src/framework/mcp-relay-server`, the build steps are `npm run build`, `npm run build:relay` and `npm run build:relay-plugin`. Do not edit the files of this folder by hand; `tools/build_relay_plugin.mjs` writes them.

## License

Apache License 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
