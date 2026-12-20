<!-- DRAFT of the Beta release notes. Not final: the integrator renames this file to Beta-<compact instant>.md and fills each TODO-INTEGRATOR.
TODO-INTEGRATOR list: version, tag, commit, date; drawing-speed statement; internal-fix count; Agent API version (measure in src/adapter/agent-api-endpoint/agent-api-members.ts); check that the tag Alpha-20261031T105821Z exists on origin (git ls-remote --tags origin); the changelog range.
Material: changelog.md rows 20261107T231746Z to 20261209T003000Z, the change-request folder, and git log. Cross-check the CR list with: git log --format=%s 28109ba0..origin/develop | grep -oE 'CR-?[0-9]{3}' | sort -u (the changelog alone misses CR-863).
CR-879 and CR-880 (planned): write a CR only when the build holds the CR. If the build holds CR-879, add a row to the AI table (guidance for an AI that sees GRS for the first time). If the build holds CR-880, add a row (the tool that opens the page of GRS in the default browser; use the ruled name). Otherwise write nothing about the CR.
Fixed defects: list a DFC only when fixed-defects.md holds the row on the day of the release. Candidates measured on 2026-12-12 in defects.md: DFC-2310, DFC-3631, DFC-4029 (measured); DFC-3844, DFC-4032, DFC-4033, DFC-4035 (waiting for a measurement). DFC-3845 changed the specification only. DFC-4031 is not fixed.
Open for the owner: GQA pending (BGQA number from the integrator) on UW-5, whose English "use it without downloading" breaks rule 07; the draft already says "Use GRS without downloading". -->

# GoodRelax Scheduler -- Beta-TODO-INTEGRATOR

English | [日本語](Beta-draft-ja.md)

- Version: `TODO-INTEGRATOR` (build version from commit `TODO-INTEGRATOR`, TODO-INTEGRATOR)
- Tag: `Beta-TODO-INTEGRATOR`
- Status: beta

GoodRelax Scheduler (GRS) Beta is the first beta release of a schedule chart editor in one HTML file that runs in your browser, with no install and no server. The beta follows `Alpha-20261031T105821Z`. The beta brings hyperlinks on tasks, comment boxes and task groups, a reshaped GRS JSON with a converter for alpha files, clearer words and behaviors on the screen, and renamed Agent API names that an AI reads more easily.

## What you can do

- Draw a schedule of tasks, milestones and dependencies, and edit the schedule by dragging on the chart or in the Properties Panel.
- Put several bars on one row with task groups, and fold the outline to see as much or as little as you need.
- Track progress with Progress Status Marks, and add comment boxes and highlight boxes to the chart.
- Add a hyperlink to a task, a comment box or a task group, and open the address with one click.
- Find tasks in the Search Window and the Resource List, and show only the rows you check.
- Run the Delay Diagnosis: GRS marks where the schedule slips, explains why, proposes fixes, and saves the Fix Log as `.tsv`.
- Undo and redo every edit.
- Switch between English and Japanese, and between light and dark.
- Open a schedule by dropping one file on the window, or with [Open…].
- Save as GRS JSON; import and export MSPDI (Microsoft Project XML); export the chart as PNG, SVG or a self-contained HTML file.

## What's new for AI users

- GRS Relay answers the address of the page and the state of the connection without help from the page.
- The names of the Agent API tools, arguments, commands and listed values changed, and one setting of GRS Relay changed. An AI that follows an alpha procedure must use the new names. Read the section "Using GRS with an AI (GRS Relay)" below before you update GRS Relay.

## Before you open an alpha file

- The beta refuses a file that an alpha version saved, and the notice shows the address of the [GRS JSON version converter page](https://goodrelax.github.io/gr-scheduler/grs-json-converter/). The page runs in your browser and sends the file nowhere.
- The converter page drops a value that the beta has no place for, and lists each dropped value as DATA LOSS in the report. Read the report.
- Keep a backup of the file that you saved with the alpha version until you check the converted file.

## Known limits

- TODO-INTEGRATOR: state the drawing speed against the 60 fps target with the measured numbers of the beta build.
- GRS does not support screen readers.
- The beta can still change the screens, and GRS reads a file that an older version saved only when the file passes the check on the version. Keep the `GRS.html` you used together with your files.
- [The handoff](https://github.com/GoodRelax/gr-scheduler/blob/main/docs/development-records/handoff.md) and the [change requests](https://github.com/GoodRelax/gr-scheduler/tree/main/change-request) list the open items.

## Where your data stays

- GRS keeps your schedule on your own PC. You save the schedule as a file on your PC, and GRS sends the schedule to no server.
- GRS Relay talks only to `127.0.0.1`, on the same PC.
- The one exception: whatever you let an AI read through GRS Relay, the AI app handles under the terms of the AI app.
- The server-sync demo talks only to the dummy server on the same PC.

## How to install

- **Use GRS without downloading:** open <https://goodrelax.github.io/gr-scheduler/> in your browser.
- **Offline:** download `GRS.html` from <https://goodrelax.github.io/gr-scheduler/download/> (or from the assets of the release), save `GRS.html` anywhere and open `GRS.html` in your browser.
- **With an AI:** download `grs-relay.mcpb` and follow the steps on the download page. If you use an alpha GRS Relay, reinstall GRS Relay.
- **Server-sync demo (Windows):** download `grs-server-sync-demo.zip`, unzip the file and follow the README of the demo.

## Changes in the beta

Each line links to the change request, where the details are. The lines cover the change requests since `Alpha-20261031T105821Z`.

### Screen and editing

| CR | What changed |
|---|---|
| [CR-849](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-849-tasks-comments-and-task-groups-carry-a-hyperlink.md) | Tasks, comment boxes and task groups can carry a hyperlink. An External Link Icon appears at the upper right of the name label, and one click opens the address in a new browser tab. GRS draws the name of a task group with a hyperlink in blue with an underline, and waits 500 ms after one click before GRS opens the address, so a double-click still edits the name. MSPDI export leaves the hyperlinks out and tells you so. |
| [CR-848](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-848-a-custom-colour-derives-its-other-theme-side.md) | When you pick a custom color for one theme, GRS works out the color for the other theme (light or dark) by reversing the lightness, and GRS keeps both colors in the file. You can still pick the other color yourself. |
| [CR-861](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-861-the-resource-list-puts-the-selected-column-before-the-resource-name.md) | The Resource List shows the selection column to the left of the resource name. |
| [CR-862](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-862-a-pinned-task-group-is-drawn-even-when-hidden.md) | GRS draws a pinned task group even when the task group or an ancestor is folded or hidden. |
| [CR-860](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-860-the-pre-change-plan-outline-takes-the-current-task-shape.md) | GRS draws the Baseline Outline in the shape of the current task with the same UID, so a milestone keeps the diamond and a task keeps the bar. |
| [CR-868](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-868-a-milestone-hangs-its-assignee-label-on-the-earlier-diamond.md) | A milestone hangs the assignee label and the progress label on the diamond that stands earlier, the diamond of the plan or the diamond of the previous plan, so the dependency line no longer cuts through a label. |
| [CR-866](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-866-the-property-panel-width-follows-the-one-object-it-draws.md) | The width of the Properties Panel follows the kind of the one object whose fields the panel shows. |
| [CR-871](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-871-the-folding-controls-say-expand-and-arm-by-what-is-collapsed.md) | The task group buttons say "expand", and the buttons fade by whether a task group is collapsed: the Expand One Level Button, the Expand Below Button and the Collapse Below Button. |
| [CR-874](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-874-every-text-field-takes-esc-the-same-way-and-the-in-4-ladder-alone-decides.md) | Esc works the same way in every text field: the first Esc cancels the edit in progress and returns the focus from the field to the container of the field. |
| [CR-875](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-875-a-palm-grab-dragged-past-the-click-distance-shows-the-closed-hand.md) | When you press a Grab Margin under the Open Hand and drag past the click distance, the pointer shows the Closed Hand until you release the button. |
| [CR-873](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-873-the-watermark-is-fainter-larger-and-keeps-its-dark-theme-contrast.md) | The watermark is fainter and larger. The dark theme keeps the opacity of the earlier version. |
| [CR-876](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-876-the-notification-box-is-painted-yellow.md) | GRS paints the notification box yellow, so a notice is easier to notice. |
| [CR-856](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-856-five-behaviors-the-term-rulings-change.md) | Four behaviors changed after the term rulings: the Document Settings gain a "document information" group; the holiday settings become the Holiday Settings Window; the Delay Diagnosis Report Window gains an "estimated finish" column; and the Fix Log gains a "fixed by" column (a person or an AI). |
| [CR-870](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-870-the-seven-spec-values-bgqa21-left-open-are-settled.md) | The specification settles seven behaviors that the specification had left open. Pressing the Delay Diagnosis with no status date says that GRS did not diagnose because no status date exists. GRS refuses a file that does not match the MSPDI schema and names the schema. When two dependency lines point to different targets, GRS draws the later line in the document order in front. |
| [CR-863](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-863-delay-diagnosis-does-not-mark-a-plan-without-parent-tasks-unreliable.md) | The Delay Diagnosis no longer marks a plan as unreliable when the plan has no parent tasks. |
| [CR-878](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-878-the-fix-choice-buttons-name-the-dependency-line-without-pointing-words.md) | The buttons that choose a fix name the dependency line without a pointing word: "Keep the Dependency Line" in place of "Keep This Dependency Line". The other two buttons keep the English names "Delete the Dependency Line" and "Move the Status Date to the Actual Date". |

### Files and GRS JSON

| CR | What changed |
|---|---|
| [CR-851](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-851-grs-json-is-reshaped-once-before-beta-and-alpha-files-go-through-a-converter.md) | GRS reshapes GRS JSON once before the beta: the names and the shapes of the keys follow one naming rule. The beta refuses a file that an alpha version saved, and the notice shows the address of the [GRS JSON version converter page](https://goodrelax.github.io/gr-scheduler/grs-json-converter/). The page runs in your browser and sends the file nowhere. The page drops a value that the beta has no place for, and lists each dropped value as DATA LOSS in the report. |
| [CR-865](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-865-a-newer-file-with-unread-columns-is-refused-and-a-broken-file-asks.md) | GRS refuses to open a file that a newer version saved when the file holds columns that the running version cannot read. When a file of the same version has broken parts, GRS lists the broken parts side by side and asks whether to continue opening the file. |

### Using GRS with an AI (GRS Relay)

| CR | What changed |
|---|---|
| [CR-846](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-846-the-relay-answers-its-page-address-with-read-page-url.md) | GRS Relay answers the address of the page and the state of the connection with the tool `readPageUrl`, without help from the page. The AI can ask for the address before the page connects. |
| [CR-851](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-851-grs-json-is-reshaped-once-before-beta-and-alpha-files-go-through-a-converter.md) | GRS renames the tools, the arguments, the commands and the listed values of the Agent API by the beta naming rules. An AI that follows an alpha procedure or an alpha prompt must use the new names: the alpha names do not work. The table below shows the main renames. The Agent API version is TODO-INTEGRATOR (measure the value on the day of the release). |
| [CR-867](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-867-the-relay-overwrite-setting-is-named-confirms-before-overwrite.md) | GRS Relay renames the setting `confirmBeforeOverwrite` to `confirmsBeforeOverwrite`. GRS Relay does not read the old key, so a setting that you had turned off returns to the default (on) until you turn the setting off again. |

The main renames of the Agent API:

| Alpha name | Beta name |
|---|---|
| `readDelayDiagnostics`, `runDelayDiagnostics`, `issueDelayFixes` | `readDelayDiagnosis`, `runDelayDiagnosis`, `applyFixProposals` |
| `readShownTasks` | `readDrawnTasks` |
| `agentApiVersion`, `schemaVersion` | `pageAgentApiVersion`, `newestKnownGrsJsonVersion` |
| `readSchema`: `which`, `full` | `part`, `returnsWholeSchema` |
| `readDocument`: `includeCarry` | `includesPassthrough` |
| `readSearchRows`, `readTableRows`: `filters` | `followsScreenFiltersAndSort` (a boolean) |
| `closeWindow`: `which`; `watchChanges`: `waitMs` | `tableWindow`; `waitMilliseconds` |
| the six export tools: `overwrite` | `canOverwrite` |
| `applyFixProposals` (alpha `issueDelayFixes`): `fixKeys` | `fixProposalKeys` |
| `applyCommands`: `kind`, and many command names (for example `fitScheduleToScreen`, `cycleTaskPlanActualState`) | `type`, `zoomToFit`, `cycleTaskProgressStatus`, and the other renamed commands |
| `delayDiagnosticsReport`, `delayFixLog`, `delayFixProposals` | `delayDiagnosisReport`, `fixLog`, `fixProposals` |

### Specification and repository

The change requests below change nothing on the screen: CR-855 and CR-857 (the names of the specification and the code follow the names dictionary), CR-859 (new names for the purity tags), CR-864 (the refusal of an alpha file points to the converter page), CR-869 (the specification now matches the behavior of the first try to reach GRS Relay and of the Agent API icon), CR-872 (the specification says "undo" in one Japanese word), CR-877 (the specification says "slope" in place of "fade").

### Fixed defects

TODO-INTEGRATOR: list the defects that fixed-defects.md holds on the day of the release, in the form `| DFC-nnnn | what GRS does now |`. The defects that the change requests above fix appear in the lines of the change requests.

| DFC | What was fixed |
|---|---|

Internal fixes (code, tests and tools whose change a user cannot see): TODO-INTEGRATOR.
