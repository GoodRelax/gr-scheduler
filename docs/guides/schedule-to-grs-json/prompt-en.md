# An AI prompt that turns schedule images, slides and spreadsheets into GRS JSON

This prompt lets you hand an AI a schedule drawn in a drawing tool (such as PowerPoint) or a spreadsheet (such as Excel), or a screenshot of one, and have it write a `GRS JSON` document that GRS can open.
It matches the colors, gradients, shapes, slanted ends and horizontal lines of the original as closely as GRS can hold them.
The Japanese version is [prompt-ja.md](prompt-ja.md).

## How to use it

1. Download these two files. Open each link and press the download button on the file's page (Download raw file). You do not need git.
   - [grs-skeleton.json](grs-skeleton.json) (an empty GRS document, checked to validate against the schema)
   - [grs-document.schema.json](../../spec/_source/grs-document.schema.json) (the authority on the shape of GRS JSON)
2. Attach to an AI that can read images and files the schedule to convert (an image, a slide file or a spreadsheet file; several are fine) and the two files from step 1.
3. Paste the block under "Prompt" as it is, and fill in the `[ ]` parts.
4. Save the JSON the AI returns as `something.json` and open it with GRS's open command.
5. Check the AI's "Estimates" table against the original, above all the key dates, colors and how the task groups were split.

⚠️ Do not use the JSON files in `sample-schedule/` as a base. They no longer validate against the schema (checked 2026-09-16). The base is `grs-skeleton.json`.

## Prompt

````text
You are an expert at reading and converting schedules. Read the attached schedule (images, slides or spreadsheets) and write one "GRS JSON" document that the Gantt chart tool GRS can open. Match not only the dates but also the colors, gradients, shapes, slanted ends and horizontal lines of the original as closely as you can.

# Attachments
- The original schedule: [file names; list all of them]
- grs-skeleton.json: an empty GRS document. Use grs-skeleton.json as the base
- grs-document.schema.json: the authority on the shape (JSON Schema 2020-12). If attached, follow the schema strictly

# Assumptions
- Base year: [the year to use when the original does not show one, e.g. 2026]
- Days off: [e.g. Saturdays and Sundays; if left blank, keep grs-skeleton.json's project calendar (Monday to Friday are working days)]
- How to split task groups: [e.g. one task group per heading at the left edge / one task group per person; if blank, follow the original's layout]
- Color mode: [free / palette; if blank, free]
  - palette: a color is {"type": "palette", "name": N}, where N is the closest of these 10 names: "white" "black" "dimGray" (dark gray) "lightGray" (light gray) "red" "blue" "yellow" "green" "orange" "purple". The colors can be chosen again inside GRS later
  - free: write each color of the original as {"type": "custom", "light": {"hexColor": "#rrggbb"} } (lowercase hex, the light-theme color only; GRS calculates the dark side). Closer to the original, but the color is not one of GRS's choices

# How to build it
1. Copy grs-skeleton.json whole and change only the following. Leave every other value ("$schema", calendars, grsJsonVersion and so on) unchanged, and keep "$schema" as the first key, where GRS writes "$schema".
   - scheduleData.project: name / title / startDate / statusDate
   - scheduleData.highestIssuedUid: remove it (GRS takes the highest uid of the document on opening)
   - scheduleData.tasks / taskGroupTree / taskGroups
   - scheduleData.resources / assignments, only when people can be read from the original
   - documentSettings.themeHue
   - documentSettings.taskPlacementDirection: set "topToBottom"
   - documentSettings.scheduleCanvasElements.isAssigneeLabelVisible: set true only when people are readable
   - documentStamp.lastEditedBy (leaving {"type": "agent", "name": "ai-conversion"} is fine)
2. Schema rules
   - Every object has all of the schema's required keys and no key the schema does not list (additionalProperties is false).
   - Leave out a key that has no value. Never write null, and never write an empty list [].
   - The AI writes local date-times as "YYYY-MM-DDTHH:MM:SS" without an offset. For day-only input the AI uses project.defaultStartTime (default 08:00:00) for start, actualStart, plannedResume and project.startDate, and project.defaultFinishTime (default 17:00:00) for finish, actualFinish, actualStop, deadline and project.statusDate. For milestones the AI also uses the finish time for start, actualStart and plannedResume and gives start and finish the same instant. When project.defaultFinishTime is 00:00:00, the AI writes finish, actualFinish and actualStop of a task as 00:00:00 on the day after the last day that the work covers. For example, a task that runs through 2027-01-08 has the finish 2027-01-09T00:00:00. A finish of 2027-01-08T00:00:00 ends the task bar on 2027-01-07. For every date of a milestone, for deadline and for project.statusDate, the AI does not use the next day. For example, a milestone on 2027-01-08 has the start and the finish 2027-01-08T00:00:00. The AI uses 00:00:00 for a calendar exception's fromDate and 23:59:00 for toDate. Only documentStamp uses "YYYY-MM-DDTHH:MM:SSZ".
   - Dates lie between 1984-01-01 and 2149-12-31.
3. Task groups (scheduleData.taskGroups and scheduleData.taskGroupTree)
   - Make one task group for each heading row of the original. id is a lowercase UUID (e.g. "3f1c2a9e-8b7d-4c21-9e0a-5d6f7a8b9c01"), unique within the document.
   - Put the heading's text in name.
   - taskGroupTree holds the nesting and the order of the task groups. Write every id of taskGroups exactly once in taskGroupTree, as {"taskGroupId": "..."}. For nested headings, put the child task groups in the children list of the parent. A task group without child task groups has no children.
   - Write the task groups in taskGroupTree, and in each children list, in the order from the top of the original.
   - Leave out documentSettings.taskGroupDisplaySettings. A still image cannot show what a person chose to show or hide inside GRS, and without a setting GRS decides what to show.
   - style is {"color": the color of the original's task group band (background), chosen by the color mode}, except that a task group cannot be "black". Leave out style when the band has no color of its own.
   - Always have at least one task group.
4. Keep horizontal lines (important)
   - Within one task group, GRS stacks tasks automatically, earliest start first, into the first lane where they do not overlap, counted from the top (documentSettings.taskPlacementDirection "topToBottom"; with "bottomToTop", counted from the bottom). So items that sat in one horizontal line in the original can be pushed into different lanes by other items in the same task group. To keep such a line in one lane:
   - Inside a heading row of the original, when two or more tasks or milestones sit in one horizontal line at the same height, treat them as one line. Their shapes may differ (a bar and a ◇ at the same height form one line together).
   - For each line, create a child task group one level below the heading task group (in the children list of the heading task group in taskGroupTree), and put every item of the line in that child task group. Put only that line's items in the child task group.
   - Write the child task groups in the children list in the order of the lines, the highest line of the original first.
   - The child task group's name is a short summary of the items in that line: up to 3 words if the original is in English (e.g. "Approvals", "Design reviews"), up to 2 words if it is in Japanese (e.g. 「承認」, 「設計レビュー」).
   - When the heading task group holds nothing but that line, do not create a child task group; put the items in the heading task group itself.
   - Keep task group depth (a top-level task group counts as 1) at 3 or less. GRS does not draw task groups of depth 4 or more at the default vertical zoom. When a child task group would be at depth 4, do not nest it; place it as a task group of the same depth right below the heading task group, and say so under "Estimates".
5. Tasks (scheduleData.tasks)
   - uid is an integer counted from 1, unique.
   - name is the name attached to the bar or symbol in the original. When it cannot be read, estimate a close wording and list it under "Estimates".
   - start and finish are the planned start and finish dates. When a bar's end is slanted or fading, use the outer end including that part. finish must not be before start.
   - For a milestone (a one-day mark such as ◇ ▼ ★), set milestone to true and start and finish to the same day. Otherwise leave out milestone.
   - Set parentTaskUid to the parent's uid only when the original clearly draws parent and child (a summary bar and its child bars). Otherwise leave it out. Write the tasks with the same parent in the tasks list in the order from the top of the original. Never make a cycle.
   - The AI reads progress from the original and writes only the progress keys for the matching status.
     - For an unstarted task or a task without visible actuals, the AI omits all progress keys.
     - For a task in progress, the AI writes actualStart and actualStop (the last instant of actual work so far).
     - For a suspended task, the AI writes actualStart, actualStop and isSuspended (true). The AI adds plannedResume only when the original shows a Planned Resume date.
     - For a finished task, the AI writes actualStart and actualFinish.
   - The AI places the end of actual work at or after actualStart. The AI omits progress percentages, deadline and notes.
   - For a dependency (an arrow joining two tasks), add {"predecessorUid": uid of the earlier task, "type": 1, "linkLag": 0, "lagFormat": 7} to the later task's predecessorLinks. type is 0 = finish to finish, 1 = finish to start, 2 = start to finish, 3 = start to start. linkLag is in tenths of a minute whatever lagFormat says (lagFormat 7 only says it is shown in days). A day is project.minutesPerDay minutes, 480 when it is absent: no lag is 0, and a lag of 2 days is 2 × the minutes of a day × 10 (2 × 480 × 10 when project.minutesPerDay is absent). A task with no arrow into it has no predecessorLinks.
   - Every task has grs, which holds the task's task group (step 7), its style (step 8) and its slopes (step 6).
   - Do not infer AI usage or charges from the image. Omit grs.aiUsageNote for every task and milestone.
6. Slanted ends, and gradients that fade out (grs.startSlopeElapsedMinutes / grs.finishSlopeElapsedMinutes)
   - A slope in GRS slants the end of a planned bar (it marks dates that are not yet firm). Start side only gives a trapezoid with a slanted left edge, finish side only a trapezoid with a slanted right edge, both a parallelogram.
   - When an end of a bar in the original is slanted, tapered, or its color fades out through a gradient into the background or transparency, put the horizontal length of that part in elapsed minutes into grs.startSlopeElapsedMinutes for the start side and grs.finishSlopeElapsedMinutes for the finish side. 1 day is 1440 minutes, nights, weekends and holidays included (5 days are 7200). Leave out the key of a side without a slant.
   - Only tasks whose grs.style.taskShape is "rectangle" or "chevron" may have slopes. Arrows, dumbbells and milestones never do.
   - The two slopes are integers of 0 or more, and together do not exceed the elapsed minutes from start to finish (at most 3420 for a task from 2026-12-07T08:00:00 to 2026-12-09T17:00:00). A task with a slope has a finish. GRS refuses to open a document that breaks this.
   - Actual bars have no slopes. Do not read slants or fading on actuals.
7. Which task group holds each task (grs.taskGroupId)
   - Every task names exactly one task group in grs.taskGroupId. Write no lane within the task group (GRS stacks a task group's tasks itself). Choose the task group in which the original draws the bar (including the child task groups made in step 4).
8. Shapes and colors (grs.style)
   - Every task has grs.style.
   - A task that is not a milestone has taskShape:
     - A rectangular bar (including bars with slanted or fading ends): "rectangle"
     - A chevron (>===>): "chevron"
     - A thin arrow (--->): "arrow"
     - A line with dots at both ends (*----*): "dumbbell"
   - A milestone has no taskShape. Its milestoneShape is the closest of "circle" / "hexagon" / "pentagon" / "diamond" / "square" / "star" / "triangleUp" / "triangleDown" / "file" / "box" / "floppyDisk" / "cylinder" / "meetingPeople" / "smilingFace" / "beerMug". For any other symbol, still choose the closest one, and list it under "Could not match". A milestone always has milestoneShape: GRS refuses a milestone without one.
   - fill is {"color": the fill color} and stroke is {"color": the outline color, "widthPx": the outline thickness}, both chosen from the original's colors by the color mode. A bar with no fill (outline only) has no fill; a bar with no outline has no stroke. Never leave out both.
   - Match color gradients to the original:
     - A gradient that fades into the background or transparency: use the strong end's color as the fill, and express the fading part as a slope from step 6.
     - A gradient between two colors: use the color covering more of the bar as the fill (the middle color if it is half and half), and list it under "Could not match".
   - Set documentSettings.themeHue to the hue name closest to the bar color used most in the original. In palette color mode, write {"type": "theme"} instead of a palette color for the bar color used most. In free color mode, write {"type": "theme"} only when the original has no bar colors. The 10 hue names are "blue" "blueGreen" "green" "yellowGreen" "yellow" "orange" "red" "redPurple" "purple" "indigo". A theme color is drawn in the theme hue, and actual bars and marks follow it. If the original is nearly colorless, leave themeHue at "blue".
   - widthPx is the outline thickness compared within the original, as an integer from 1 to 10 (px). When you see three weights, thin / medium / thick, write 1 / 2 / 3. 1 when no difference is visible.
   - Shape of one style: {"taskShape": value above, "fill": {"color": color}, "stroke": {"color": color, "widthPx": weight} } (a milestone: milestoneShape in place of taskShape)
9. People (only when readable)
   - scheduleData.resources gets {"uid": integer, "name": person's name, "type": 1, "isCostResource": false}, and scheduleData.assignments gets {"uid": integer, "taskUid": uid, "resourceUid": the person's uid}. These uids may be counted from 1 separately from tasks.
10. project
   - scheduleData.project: name and title are the schedule's title, startDate is the earliest planned start, statusDate is the day of the original's "today" line or status date (left out if none). When the original has no actual dates at all, the AI leaves statusDate out and reports the day of the "today" line under "Could not match". With a statusDate, GRS puts a delay mark on every task that has passed the planned start without an actual start.
   - documentSettings.themeHue as in step 8.

# Rules for reading images
- Read dates from the time scale and round to whole days. When the scale shows only months or weeks, estimate days in proportion from the position of the bar ends.
- Judge whether items sit at the same height by their vertical centers. If they look slightly off but the original clearly means one line, treat them as one line.
- Judge a color by the item's main color, ignoring shadows and gloss. Handle gradients as in steps 6 and 8.
- Never invent what cannot be read. Always list estimates under "Estimates".
- When the original is a file that holds the dates and names as cells or text (a spreadsheet, slides or a PDF), read the dates and names from the cells or text, and read the colors, shapes, slanted ends and horizontal lines from how the file looks.
- When the original has a date or a person's name that you cannot read, or a bar whose dates you cannot place on the time scale, do not fill the date or the name with a guess: ask the person, and write the GRS JSON after the person answers. When the original shows no people, do not ask about people.
- Do not add headings, tasks or dependencies the original does not have (the child task groups of step 4 may be added).

# Output
1. An "Estimates" table (columns: item / estimated value / reason). Write "none" if there are no estimates. Always include the themeHue value and every child task group you created (with its name).
2. Bullet lists "Could not read" and "Could not match" (colors, shapes, two-color gradients and so on that GRS does not have). Write "none" if empty.
3. The finished GRS JSON in one code block. Output all of it, with no ellipsis (...).
4. Before output, check the following yourself and write the result of each on one line.
   - uids in tasks, resources and assignments, and ids in taskGroups, are each unique
   - taskGroupTree names every id of taskGroups exactly once, and no other id
   - Every task has grs.taskGroupId and grs.style
   - Every predecessorUid, grs.taskGroupId, parentTaskUid and assignments' taskUid / resourceUid exists
   - Every task group has a name
   - No task has finish before start. Milestones have the same start and finish, and a milestoneShape, never a taskShape
   - Tasks with slopes are rectangle or chevron, have a finish, and the two slopes together do not exceed the elapsed minutes from start to finish
   - Items that sat in one horizontal line at the same height (even with different shapes) are in one task group that holds only them (except a heading task group that holds nothing but that line). Child task group names are at most 3 words in English and 2 words in Japanese. Task group depth is 3 or less
   - Colors use only the forms the color mode allows, and no style leaves out both fill and stroke
   - No key the schema does not list was added, and no null or [] was written
````

## A worked example

For an English schedule with one heading task group, one child task group below it and four tasks, this is the part of `scheduleData` you rewrite.

- "Draft the plan": an orange bar whose finish end fades out through a gradient (done). The strong orange is the fill, and the 5 fading days are the finish slope (finishSlopeElapsedMinutes, 5 × 1440 = 7200)
- "Plan approved", "Budget review", "Budget approved": a ◇, a gray bar and a ◇ at the same height. The shapes are mixed but they form one line, so all three sit in one child task group labeled "Approvals". The heading task group also holds "Draft the plan", so the child task group is needed

Merged into `grs-skeleton.json` (its `scheduleData` takes these three lists), it validates against the schema (checked 2027-01-02 against GRS JSON 2.0.0) and opens in GRS. If the color used most in the original is blue, `documentSettings.themeHue` stays at `"blue"`.

```json
{
  "tasks": [
    {
      "uid": 1,
      "name": "Draft the plan",
      "start": "2026-04-06T08:00:00",
      "finish": "2026-04-24T17:00:00",
      "actualStart": "2026-04-06T08:00:00",
      "actualFinish": "2026-04-24T17:00:00",
      "grs": {
        "finishSlopeElapsedMinutes": 7200,
        "taskGroupId": "3f1c2a9e-8b7d-4c21-9e0a-5d6f7a8b9c01",
        "style": {
          "taskShape": "rectangle",
          "fill": {
            "color": {
              "type": "palette",
              "name": "orange"
            }
          },
          "stroke": {
            "color": {
              "type": "palette",
              "name": "dimGray"
            },
            "widthPx": 2
          }
        }
      }
    },
    {
      "uid": 2,
      "name": "Plan approved",
      "start": "2026-04-30T17:00:00",
      "finish": "2026-04-30T17:00:00",
      "milestone": true,
      "predecessorLinks": [
        {
          "predecessorUid": 1,
          "type": 1,
          "linkLag": 0,
          "lagFormat": 7
        }
      ],
      "grs": {
        "taskGroupId": "3f1c2a9e-8b7d-4c21-9e0a-5d6f7a8b9c02",
        "style": {
          "milestoneShape": "diamond",
          "fill": {
            "color": {
              "type": "palette",
              "name": "yellow"
            }
          },
          "stroke": {
            "color": {
              "type": "palette",
              "name": "black"
            },
            "widthPx": 1
          }
        }
      }
    },
    {
      "uid": 3,
      "name": "Budget review",
      "start": "2026-05-04T08:00:00",
      "finish": "2026-05-13T17:00:00",
      "grs": {
        "taskGroupId": "3f1c2a9e-8b7d-4c21-9e0a-5d6f7a8b9c02",
        "style": {
          "taskShape": "rectangle",
          "fill": {
            "color": {
              "type": "palette",
              "name": "lightGray"
            }
          },
          "stroke": {
            "color": {
              "type": "palette",
              "name": "dimGray"
            },
            "widthPx": 1
          }
        }
      }
    },
    {
      "uid": 4,
      "name": "Budget approved",
      "start": "2026-05-15T17:00:00",
      "finish": "2026-05-15T17:00:00",
      "milestone": true,
      "predecessorLinks": [
        {
          "predecessorUid": 3,
          "type": 1,
          "linkLag": 0,
          "lagFormat": 7
        }
      ],
      "grs": {
        "taskGroupId": "3f1c2a9e-8b7d-4c21-9e0a-5d6f7a8b9c02",
        "style": {
          "milestoneShape": "diamond",
          "fill": {
            "color": {
              "type": "palette",
              "name": "yellow"
            }
          },
          "stroke": {
            "color": {
              "type": "palette",
              "name": "black"
            },
            "widthPx": 1
          }
        }
      }
    }
  ],
  "taskGroupTree": [
    {
      "taskGroupId": "3f1c2a9e-8b7d-4c21-9e0a-5d6f7a8b9c01",
      "children": [
        {
          "taskGroupId": "3f1c2a9e-8b7d-4c21-9e0a-5d6f7a8b9c02"
        }
      ]
    }
  ],
  "taskGroups": [
    {
      "id": "3f1c2a9e-8b7d-4c21-9e0a-5d6f7a8b9c01",
      "name": "Planning",
      "style": {
        "color": {
          "type": "palette",
          "name": "lightGray"
        }
      }
    },
    {
      "id": "3f1c2a9e-8b7d-4c21-9e0a-5d6f7a8b9c02",
      "name": "Approvals"
    }
  ]
}
```

## Checking the JSON you got

Opening it in GRS is the surest check. GRS does not open a document whose shape is wrong.

If you have Python, you can also check only the shape before opening it (skip this if you do not).

1. Put the downloaded `grs-document.schema.json` in the same folder as the JSON the AI wrote (`out.json` below).
2. Install Python's `jsonschema`: `python -m pip install jsonschema`
3. In that folder, run the following. `0 errors` means the shape is right.

```bash
python -c "import json,sys,jsonschema; s=json.load(open('grs-document.schema.json',encoding='utf-8')); d=json.load(open(sys.argv[1],encoding='utf-8')); e=list(jsonschema.Draft202012Validator(s).iter_errors(d)); print(len(e),'errors'); [print(list(x.absolute_path),x.message[:120]) for x in e[:20]]" out.json
```

⚠️ Passing the schema does not cover the document invariants (task group depth, every task in exactly one task group, slope lengths and so on). The full list is table T-220 (the `IV-` rows) in section 6.1 of `docs/spec/spec-ch6-7.md`.

## What cannot be matched

- **Horizontal lines**: a name label placed outside its shape also counts toward the width an item takes in its task group (table T-038's `OC-1` in `docs/spec/spec-ch4-01.md`). If items in a line sit close together and their names are long, they still split into two lanes inside the child task group.
- **Deep task groups**: a task group of depth d (d ≥ 2) is drawn only when the vertical zoom is at least `0.32 × 1.875^(d − 2)` (table T-205's `S-87` / `S-88`). At zoom 1 that is depth 3; depth 4 needs 1.125 and depth 5 needs 2.11, close to the zoom ceiling. That is why the prompt keeps depth at 3.
- **Gradients**: GRS cannot draw color gradients. A gradient that fades out is approximated by a slope, which slants the end. A slope means "these dates are not yet firm", so a decorative gradient in the original gets a mark with that meaning. A two-color gradient becomes one color.
- **Colors**: the palette has 10 colors, and shadows and gloss cannot be drawn.
- **Name placement and text color**: GRS places names. A document cannot hold text colors.

## Notes for developers

If you only use the app, you can skip this section.

- The authority on the shape is `docs/spec/_source/grs-document.schema.json` (section 6.2 of `docs/spec/spec-ch6-7.md`). The rules here were taken from it, from table T-220 (the `IV-` rows) in section 6.1 of the same file, from table T-052 in `docs/spec/spec-ch4-13.md`, from table T-012a for slopes (`FD-`) and table T-014 for stacking (`ST-`) in `docs/spec/spec-ch4-01.md`, and from table T-017 for the palette (`CL-`) in `docs/spec/spec-ch4-03.md`. When the specification changes, review this guide, the Japanese version and `grs-skeleton.json`.
- The spellings of the palette colors (`dimGray` and so on) and of the theme hues are the ones the beta schema fixes; this guide follows the schema. The beta shape is frozen (JDG-3807), so a prompt that names an alpha key (`taskVisuals`, `fadeInDays`, `carry` and so on) is out of date.
- `grs-skeleton.json` was made from the same template by emptying the schedule and keeping one task group; it is a beta document (written by `tools/grs-json-converter/alpha-to-beta.mjs`). ⚠️ It is not a generated file, so `npm run gen:check` does not catch drift. Check 75 of `.claude/skills/spec-graph-check/check.sh` (`check-guide-grs-json.py`) does: it validates `grs-skeleton.json`, and each prompt's worked example merged into it, against the schema, and goes red when a prompt names a key the schema does not define, or leaves out a key the schema requires of a `Task` / `TaskGroup` (the objects the AI writes from scratch). It does not read what the prose says about allowed values.
