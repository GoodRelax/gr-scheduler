<!-- DRAFT of the Beta release notes. Not final: the integrator renames this file to Beta-<compact instant>.md and fills the marked places.
Marked places (search for TODO-INTEGRATOR): version, tag, commit, date, drawing-speed statement, internal-fix count, CR-879 / CR-880 status, the changelog range.
Counts and the CR list come from: docs/development-records/changelog.md rows 20261107T231746Z to 20261209T003000Z, the change-request folder, and git log of develop. -->

# GoodRelax Scheduler -- Beta-TODO-INTEGRATOR

English | [日本語](Beta-draft-ja.md)

- Version: `TODO-INTEGRATOR` (build version from commit `TODO-INTEGRATOR`, TODO-INTEGRATOR)
- Tag: `Beta-TODO-INTEGRATOR`
- Status: beta

This is the first beta release of GoodRelax Scheduler (GRS): a schedule chart editor in one HTML file that runs in your browser, with no install and no server. The beta follows `Alpha-20261031T105821Z`. The beta brings hyperlinks on tasks, comment boxes and task groups, a reshaped GRS JSON with a converter for alpha files, clearer words and behaviors on the screen, and an Agent API and GRS Relay that an AI can use with fewer wrong turns.

## What you can do

- Draw a schedule of tasks, milestones and dependencies, and edit the schedule by dragging on the chart or in the Property Panel.
- Put several bars on one row with task groups, and fold the outline to see as much or as little as you need.
- Track progress with progress markers, and add comment boxes and highlight boxes to the chart.
- Add a hyperlink to a task, a comment box or a task group, and open the address with one click.
- Find tasks in the Search Panel and the Resource List, and show only the rows you check.
- Run the Delay Diagnostics: GRS marks where the schedule slips, explains why, proposes fixes, and saves the fix log as `.tsv`.
- Undo and redo every edit.
- Switch between English and Japanese, and between light and dark.
- Open a schedule by dropping one file on the window, or with [Open…].
- Save as GRS JSON; import and export MSPDI (Microsoft Project XML); export the chart as PNG, SVG or a self-contained HTML file.

## What's new for AI users

- GRS Relay answers the address of the page and the state of the connection without help from the page.
- Four flags of the Agent API and one setting of GRS Relay have new names. Read "Using it with an AI (GRS Relay)" below before you update GRS Relay.
- Planned for the beta: clearer guidance from GRS Relay for an AI that sees GRS for the first time, and a tool that opens the page of GRS in your default browser (see "Planned for the beta" below).

## Before you open an alpha file

- GRS JSON is reshaped once before the beta. A file saved by an alpha version does not open in the beta as GRS saved the file. Convert the file with the [GRS JSON version converter page](https://goodrelax.github.io/gr-scheduler/grs-json-converter/); the page runs in your browser and sends the file nowhere.
- Keep the file that you saved with the alpha version until you check the converted file.

## Known limits

- TODO-INTEGRATOR: state the drawing speed against the 60 fps target with the measured numbers of the beta build.
- Screen readers are not supported.
- The beta can still change the screens, and GRS reads a file saved by an older version only when the file passes the check on the version. Keep the `GRS.html` you used together with your files.
- The open items are listed in [the handoff](https://github.com/GoodRelax/gr-scheduler/blob/main/docs/development-records/handoff.md) and the [change requests](https://github.com/GoodRelax/gr-scheduler/tree/main/change-request).

## Where your data stays

- GRS keeps your schedule on your own PC. You save the schedule as a file on your PC, and GRS sends the schedule to no server.
- GRS Relay talks only to `127.0.0.1`, on the same PC.
- The one exception: whatever you let an AI read through GRS Relay is handled by the AI app, under the terms of the AI app.
- The server-sync demo talks only to the dummy server on the same PC.

## How to install

- **Use it without downloading:** open <https://goodrelax.github.io/gr-scheduler/> in your browser.
- **Offline:** download `GRS.html` from <https://goodrelax.github.io/gr-scheduler/download/> (or from the assets of the release), save `GRS.html` anywhere and open `GRS.html` in your browser.
- **With an AI:** download `grs-relay.mcpb` and follow the steps on the download page. If you use an alpha GRS Relay, reinstall GRS Relay.
- **Server-sync demo (Windows):** download `grs-server-sync-demo.zip`, unzip the file and follow the README of the demo.

## Changes in the beta

Each line links to the change request, where the details are. These are the change requests of changelog rows `20261107T231746Z` to `20261209T003000Z`, everything since `Alpha-20261031T105821Z`. TODO-INTEGRATOR: check the range against the last row of the changelog on the day of the release.

### Screen and editing

| CR | What changed |
|---|---|
| [CR-849](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-849-tasks-comments-and-task-groups-carry-a-hyperlink.md) | Tasks, comment boxes and task groups can carry a hyperlink. A small link icon appears at the upper right of the name label, and one click opens the address in a new browser tab. A task group name with a hyperlink is drawn in blue with an underline, and GRS waits 500 ms after one press before GRS opens the address, so a double-click still edits the name. MSPDI export leaves the hyperlinks out and tells you so. |
| [CR-848](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-848-a-custom-colour-derives-its-other-theme-side.md) | When you pick a custom color for one theme, GRS works out the color for the other theme (light or dark) by reversing the lightness, and GRS keeps both colors in the file. You can still pick the other color yourself. |
| [CR-861](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-861-the-resource-list-puts-the-selected-column-before-the-resource-name.md) | The Resource List shows the selection column to the left of the resource name. |
| [CR-862](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-862-a-pinned-task-group-is-drawn-even-when-hidden.md) | A pinned task group is drawn even when the task group or an ancestor is folded or hidden. |
| [CR-860](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-860-the-pre-change-plan-outline-takes-the-current-task-shape.md) | The outline of the baseline (the plan before the change) takes the shape of the current task with the same UID, so a milestone keeps the diamond and a task keeps the bar. |
| [CR-868](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-868-a-milestone-hangs-its-assignee-label-on-the-earlier-diamond.md) | A milestone hangs the assignee label and the progress label on the earlier of the plan diamond and the baseline diamond, so the dependency line no longer cuts through a label. |
| [CR-866](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-866-the-property-panel-width-follows-the-one-object-it-draws.md) | The width of the Property Panel follows the one object whose fields the panel draws. |
| [CR-871](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-871-the-folding-controls-say-expand-and-arm-by-what-is-collapsed.md) | The folding controls say "Expand", and the controls fade by whether the task groups are collapsed. When no task group is collapsed, the control for expanding says so in a notice. |
| [CR-874](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-874-every-text-field-takes-esc-the-same-way-and-the-in-4-ladder-alone-decides.md) | Esc works the same way in every text field: the first Esc cancels the edit in progress and returns the focus from the field to the container of the field. |
| [CR-875](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-875-a-palm-grab-dragged-past-the-click-distance-shows-the-closed-hand.md) | When you drag a palm grab past the click distance, the pointer shows the closed hand until you release the button. |
| [CR-873](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-873-the-watermark-is-fainter-larger-and-keeps-its-dark-theme-contrast.md) | The watermark is fainter and larger. The dark theme keeps the opacity of the earlier version. |
| [CR-876](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-876-the-notification-box-is-painted-yellow.md) | The notification box is painted yellow, so a notice is easier to notice. |
| [CR-856](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-856-five-behaviors-the-term-rulings-change.md) | Five behaviors changed after the term rulings: the Document Settings gain a "document information" group; the Holiday Settings become a tool window; the Delay Diagnostics report gains an "estimated finish" column; the fix log gains a "fixed by" column (a person or an AI); and the help explains why GRS does not compute a critical path. |
| [CR-870](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-870-the-seven-spec-values-bgqa21-left-open-are-settled.md) | Seven behaviors that the specification had left open are settled. Pressing the Delay Diagnostics with no status date says that GRS did not diagnose because no status date exists. A file that does not match the MSPDI schema is refused with the formal name of the schema. When two dependency lines point to different targets, the later line in the document order is drawn in front. |

### Files and GRS JSON

| CR | What changed |
|---|---|
| [CR-851](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-851-grs-json-is-reshaped-once-before-beta-and-alpha-files-go-through-a-converter.md) | GRS JSON is reshaped once before the beta: the names and the shapes of the keys follow one naming rule. A file saved by an alpha version does not open in the beta as GRS saved the file. Convert the file with the [GRS JSON version converter page](https://goodrelax.github.io/gr-scheduler/grs-json-converter/), which runs in your browser and sends the file nowhere. |
| [CR-865](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-865-a-newer-file-with-unread-columns-is-refused-and-a-broken-file-asks.md) | GRS refuses to open a file that a newer version saved when the file holds columns that the running version cannot read. When a file of the same version has broken parts, GRS lists the broken parts side by side and asks whether to continue opening the file. |

### Using it with an AI (GRS Relay)

| CR | What changed |
|---|---|
| [CR-846](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-846-the-relay-answers-its-page-address-with-read-page-url.md) | GRS Relay answers the address of the page and the state of the connection with the tool `readPageUrl`, without help from the page. The AI no longer needs the page to be connected before the AI asks for the address. |
| [CR-851](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-851-grs-json-is-reshaped-once-before-beta-and-alpha-files-go-through-a-converter.md) | The names of four flags in the Agent API changed to follow the one naming rule for booleans: `includesPassthrough`, `followsScreenFiltersAndSort`, `returnsWholeSchema` and `canOverwrite`. An AI that used the old names has to use the new names. The Agent API version moved to `2026-12-05T09:40:40Z`. |
| [CR-867](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-867-the-relay-overwrite-setting-is-named-confirms-before-overwrite.md) | The setting of GRS Relay `confirmBeforeOverwrite` is renamed `confirmsBeforeOverwrite`. GRS Relay does not read the old key, so a setting that you had turned off returns to the default (on) until you turn the setting off again. |
| [CR-869](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-869-a-first-relay-try-that-never-opened-stays-silent-and-the-pressed-agent-api-entry-means-enabled.md) | When the first try to reach GRS Relay never opens, GRS stays silent. The pressed look of the Agent API entrance means that the Agent API is enabled, and does not claim that GRS Relay is connected. |

### Planned for the beta

These change requests are not in the build yet. TODO-INTEGRATOR: move each line to the table above, or delete the line, by what the beta build holds.

| CR | What changes |
|---|---|
| CR-879 | (Planned for the beta.) The guidance that GRS Relay hands to an AI is rewritten for an AI that sees GRS for the first time: the explanation of `readDelayDiagnosis` tells how to read the row marks (such as DL-1) and how to look up a task name, and an AI leaves a Finished task out when you ask to move tasks without naming the Finished task. The download page words are aligned with the current text. The answers and the names that GRS returns do not change. |
| CR-880 | (Planned for the beta.) A new tool lets an AI ask GRS Relay to open the page of GRS in your default browser, so you no longer copy the address. The name of the tool awaits the ruling of the owner. |

### Specification and repository

These change requests change nothing on the screen: CR-855 and CR-857 (the names of the specification and the code follow the names dictionary), CR-859 (new names for the purity tags), CR-864 (the refusal of an alpha file points to the converter page), CR-872 (the specification says "undo" in one Japanese word), CR-877 (the specification says "slope" in place of "fade").

### Fixed defects

These are the defects closed in the defect ledger ([open](https://github.com/GoodRelax/gr-scheduler/blob/main/docs/development-records/defects.md), [done](https://github.com/GoodRelax/gr-scheduler/blob/main/docs/development-records/fixed-defects.md)) since `Alpha-20261031T105821Z`, and visible to a user. The defects that the change requests above fix are described in the lines of the change requests. TODO-INTEGRATOR: complete the list from fixed-defects.md and measure the internal-fix count.

| DFC | What was fixed |
|---|---|
| DFC-3845 | The most zoomed-out view no longer limits the depth of the WBS. |
| DFC-3844 | A batch of parent links that would form a loop is refused with a notice that names the reason. |
| DFC-2310 | A task without dates in an MSPDI file is refused with a notice. |
| DFC-3631 | When GRS refuses an embedded document, the notice tells the row of the document. |
| DFC-4029 | An alpha file that holds a dependency without a target opens in the beta after the conversion. |
| DFC-4031 | Esc right after you paste a hyperlink keeps the pasted title. |
| DFC-4032 | The notice RS-98 shows the count as a number. |
| DFC-4033 | The chosen entrance keeps the fill when the pointer rests on the entrance. |
| DFC-4035 | A closed window drops the hint of the window. |

Internal fixes (code, tests and tools whose change a user cannot see): TODO-INTEGRATOR.
