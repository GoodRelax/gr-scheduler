# Alpha GRS JSON to beta GRS JSON: the per-key mapping

The table that `alpha-to-beta.mjs` is written from. One row for every key of the alpha schema
`alpha-grs-document.schema.json` (schemaVersion `2026-10-19T00:35:37Z`; the copy of
`docs/spec/_source/grs-document.schema.json` at commit 2cb3f844d, pinned because CR-851 rewrites the original into
the beta shape), named by where the key is written in that schema. `python tools/grs-json-converter/check_mapping.py` checks that the rows and the
schema keys are the same set (236 keys).

The beta side is the frozen schema `studies/76-grs-json-beta-shape/terms/grs-json-beta.schema.json`
(JDG-3807). Beta paths below use the schema's own names; `<E>.grs.passthrough` means the `grs.passthrough`
of the beta object that the alpha object becomes.

This mapping is step `JCS-1` of the converter spec: it writes the early beta (`schemaVersionUtc`). Step `JCS-2`
(`early-beta-to-semver.mjs`, spec `JCR-29`) then renames the root key `schemaVersionUtc` to `grsJsonVersion` with
the value `1.0.0`, drops `buildVersionUtc` and applies the import record omission in section 3 of the converter spec. Step `JCS-3`
(`semver-1-to-2.mjs`, spec `JCR-32`; CR-943) then writes the slopes in elapsed minutes. An alpha file
therefore always ends as GRS JSON 2.0.0, so the English notes and refusals of this step call the target
"GRS JSON 2.0.0" and "the GRS JSON 2.0.0 shape" (BGQA76 question 4, CR-906, CR-943). Their meaning (what is cut, dropped
or refused) is unchanged.

For 1.x and early beta input, `JCS-3` renames `scheduleData.mspdiImportCount` to `documentMergeCount` and
`scheduleData.tasks[].grs.importOrigin.mspdiImportCountWhenLastIncluded` to `documentMergeCountWhenLastIncluded`.
Each rename keeps the value and key position. If both names are present, the converter drops the old key and
keeps the new key in its existing position with its existing value. The renames produce no conversion note.

Rules that hold for every row (not repeated in the rows):

- R1 `null` is not written: the beta key is omitted (JDG-3309). An empty array or an empty object is not
  written either (JDG-3616 N-15, JDG-3622 (3)). An empty string is not written where the beta key has
  `minLength` 1.
- R2 Keys are written in the order of the beta schema's `properties` (JDG-3714).
- R3 A schedule date-time (`$defs/DateTime`) becomes `YYYY-MM-DDTHH:MM:SS`: a fraction of a second and a
  zone suffix are cut, never applied (the alpha description: "never shifted by an offset"; JDG-3261).
  It is read as the alpha GRS read it (`calendar-day.ts`, FR-054): spaces around it trimmed, `T` or a space
  before the time, the seconds optional. A date without a time of day was the whole day to the alpha GRS:
  it takes `00:00:00` on a start side. A finish-side value is written as the end of the day the alpha GRS
  showed, so in a document whose finish time is `00:00:00` the length stays the same (BGQA151 question 2, a): the day D takes `project.defaultFinishTime`
  on day D, or `00:00:00` of the day after D when `project.defaultFinishTime` is `00:00:00`. When the day after D
  is `2150-01-01`, outside table T-214, the value takes `2149-12-31T23:59:00` (DFC-4152). The day the alpha GRS showed follows how it read the
  column. A task's `finish`, `actualFinish` and `stop`, and the baseline `finish` of a task, were read on the
  finish side: a date alone is its day, and `00:00:00` is the end of the day before (`IMPS-766`). The
  `project.statusDate`, a `deadline`, the `start`, `finish`, `actualStart`, `stop`, `actualFinish` and `resume` of a
  milestone and the baseline `start` and `finish` of a milestone were read by their date part (`dayOf`): a
  date alone and `00:00:00` are both that day. In this second group a value that states `00:00:00` keeps its
  text when `project.defaultFinishTime` is `00:00:00`: the day after would show one day late (CR-955 decision 18).
  Any other time keeps its day and time. When a finish written this way
  would stand before its start although the file held the two in order (`start` and `finish`, `actualStart` and `stop`
  or `actualFinish`, and the baseline `start` and `finish`), the finish takes `00:00:00` of the day after its day,
  which is the end of the same day, and a milestone's start whose time was filled takes the finish; the GRS refuses
  a reversed pair (`IV-10`, `IV-21`). A pair the file itself held reversed keeps its two date-times. An exception `toDate` keeps `23:59:00` (the GRS day end, `textOfDayEnd`), as a
  whole-day range (JDG-3342) (DFC-4029). A task
  date-time the alpha GRS could not read is dropped with a `DATA LOSS` note, and a missing planned end is
  filled as F2 fills it (the alpha open deleted such a task with its WBS subtree; the converter keeps the
  task). Elsewhere in the schedule such a value is refused (the alpha GRS refused it too, IV-14); in
  `documentSettings` it is dropped with a note, since the alpha GRS put its default in place (OP-6). `$defs/Time` becomes
  `HH:MM:SS` the same way.
- R4 A UTC time (documentStamp, changeLog) becomes `YYYY-MM-DDTHH:MM:SSZ` (JDG-3521, JDG-3625).
- R5 A UUID is written in lower case (beta `$defs/Uuid`).
- R6 A day range becomes `firstDay`/`lastDay` (`YYYY-MM-DD`, both ends included, JDG-3275). Each day is the
  date part of the alpha date-time, its time of day ignored, as alpha read it (`dayOf`; FX-3 counts both
  ends, `highlight-box.ts` draws through `rightEdgeOfDay` of the later day): an end at `00:00:00` keeps its
  own day (REVIEW-1 F3).
- R7 A color string becomes a beta `Color` (JDG-3260, JDG-3310): `null` -> `{type: theme}`; a palette name ->
  `{type: palette, name}` with `dimgray`/`lightgray` -> `dimGray`/`lightGray`; `#light/#dark` ->
  `{type: custom, light: {hexColor}, dark: {hexColor}}` in lower case; a one-sided custom color writes only
  the chosen side, and the chosen side carries no `isCalculatedFromOppositeColorScheme` (JDG-3265,
  JDG-3729: the mark is only for a side GRS calculated); `transparent` is per row.
- R8 A uid outside 1..2147483647 cannot be a beta `Uid` (JDG-3564). Per row: a task or a calendar is
  renumbered (see `/$defs/Task/uid`), a resource or an assignment goes to a passthrough list, or the
  reference goes to `grs.passthrough` under its MSPDI name.
- R9 Passthrough (JDG-3606, JDG-3613, JDG-3748, JDG-3750, JDG-3802): an alpha `carry` map is copied key by
  key into `<E>.grs.passthrough` (values stay strings). Each alpha `CarryElement` becomes an `MspdiValue`
  object keyed by child element names: its `fields` first, then its `children` grouped by name. A child
  name is an array when it occurs more than once or when it is one of the MSPDI elements that may repeat
  (Assignment, AvailabilityPeriod, Baseline, Calendar, Exception, ExtendedAttribute, Mask, OutlineCode,
  PredecessorLink, Rate, Resource, Task, TimephasedData, Value, WBSMask, WeekDay, WorkWeek, WorkingTime;
  read from the pj15 XSD's maxOccurs, names only). `ordinal` is dropped (GRS writes MSPDI children in XSD
  order, EX-10). The `carryElements` of an entity are grouped by name the same way into
  `<E>.grs.passthrough`. A carry key and an element of the same name are merged into one array (note).
  For rows mapped to GRS entities, the converter applies `JCR-32` to `carry` and `carryElements`.
  The converter keeps other `#` keys and preserves the `mspdiElement` of whole rows mapped to
  `scheduleData.passthroughTasks[]`.
- R10 Notes: whatever has no beta home, and every value the converter changed in meaning, is written to
  `notes[]` (English, counted per kind with example ids). Omissions follow `JCR-32`.
- R11 A free string longer than the beta `maxLength` (alpha strings had no bound, CR-851 line 70) is never
  refused: it is cut to the bound, counted in Unicode code points as JSON Schema counts, and `notes[]` keeps
  the full original text and its length. A cut task name is also appended to the task's `notes` when the
  notes stay within 65535 (REVIEW-1 F9, decided by the apply seat).
- R12 A derived UUID: SHA-256 of the UTF-8 text, the first 16 bytes laid out as a version-4 UUID (version
  nibble 4, variant bits 10), lower case. Pure: the same input file gives the same UUID (REVIEW-1 F8).
- R13 What the alpha GRS opened is never refused for a rule the beta GRS adds (DFC-4029). The alpha GRS
  checked keys and references only in part, so it opened, drew and saved files that the beta GRS refuses.
  Before any row below runs, `withAlphaFaultsMended` mends each such fault on a copy, the way the alpha GRS
  read it; a value the beta has no place for is dropped with a `DATA LOSS` note. The faults and their mends
  are in the section "Faults the alpha GRS opened" at the end. A fault the alpha GRS refused too (IV-4,
  IV-10, IV-11, IV-17, IV-21, IV-24, and IV-14 outside the tasks) is still refused.

| alpha path | beta path | rule | ruling |
|---|---|---|---|
| `/$schema` | `$schema` | Written as the beta address `https://goodrelax.github.io/gr-scheduler/spec/_source/grs-document.schema.json`, whatever the alpha value | JDG-3337 |
| `/schemaVersion` | `schemaVersionUtc` | Must be `2026-10-19T00:35:37Z`, or the input is refused (not an alpha document). The beta value is the value of `JCV-2` in the converter spec: the `grsJsonVersion` of the one `x-grsChanges` row in the UTC instant form (`YYYY-MM-DDTHH:MM:SSZ`) of the generated `docs/spec/_source/grs-document.schema.json` (manuscript `grs-json-changes.json`; the CR-851 row). `build_converter_page.py` copies it into `grs-json-versions.json` and the page, and `--check` fails when it drifts; the module takes it as an argument and holds no copy; the test reads the same file. While `x-grsChanges` holds not exactly one such row the build stops with a message and the version tests fail (REVIEW-1 F1). `buildVersionUtc` is not written: no GRS build wrote the file (seat choice) | JDG-3263, JDG-3625, JDG-3765 |
| `/schedule` | `scheduleData` | Object renamed; members below | JDG-3380, JDG-3605 |
| `/schedule/project` | `scheduleData.project` | Members below; GRS-only members of the alpha Project move to `scheduleData` and `documentSettings` | JDG-3569, JDG-3713, JDG-3720 |
| `/schedule/calendars` | `scheduleData.calendars[]` | Array order by alpha `ordinal` (stable) | JDG-3550, JDG-3611 |
| `/schedule/tasks` | `scheduleData.tasks[]` | Array order kept | JDG-3634 (5) |
| `/schedule/resources` | `scheduleData.resources[]` | Array order kept; a resource whose uid is outside the beta range goes whole to `scheduleData.passthroughResources[]` as an MSPDI Resource element (UID, Name, Type, IsCostResource, CalendarUID, then its carry) (seat choice, after the beta sample's UID 0 resource) | JDG-3613, JDG-3750 |
| `/schedule/assignments` | `scheduleData.assignments[]` | Array order kept; an assignment whose uid, taskUid or resourceUid is outside the beta range goes whole to `scheduleData.passthroughAssignments[]` as an MSPDI Assignment element (UID, TaskUID, ResourceUID, then its carry) (seat choice, after the beta sample); `JCR-32` drops an assignment to no resource (MSPDI -65535) (CR-964) | JDG-3613, JDG-3750 |
| `/schedule/taskGroups` | `scheduleData.taskGroups[]` | Written depth first (parents before children, siblings by `siblingIndex`) | JDG-3554, beta description of taskGroups |
| `/schedule/taskGroupMembers` | `scheduleData.tasks[].grs.taskGroupId` | Each task takes the `taskGroupId` of its member row. A task with no row, or with a row that names no task group, goes into a task group by R13 (IV-6; the alpha GRS kept but did not draw it). A second row for the same task is dropped (note) | JDG-3614, JDG-3615 |
| `/schedule/taskVisuals` | `scheduleData.tasks[].grs.style` | One row per task; a task without a row is read as a row of nulls (IV-23 says every task has one) | JDG-3384, JDG-3699 |
| `/schedule/commentBoxes` | `scheduleData.commentBoxes[]` | Array order kept | JDG-3371 |
| `/schedule/highlightBoxes` | `scheduleData.highlightBoxes[]` | Array order kept | JDG-3528 |
| `/schedule/taskOrigins` | `scheduleData.tasks[].grs.importOrigin` | Each row joins its task by `taskUid`; a row for a missing task is dropped (note) | JDG-3641, JDG-3710 |
| `/schedule/baselineTasks` | `scheduleData.baselineTasks[]` | Array order kept | JDG-3706 |
| `/documentSettings` | `documentSettings` | Members below, written even when equal to the default (FR-024) | JDG-3605, JDG-3715 |
| `/documentSettings/displayScale` | `documentSettings.displayScaleRatio` | Percent / 100: 50, 67, 75, 90, 100, 110, 125, 150, 175, 200 -> 0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2 | JDG-3621, JDG-3292 |
| `/documentSettings/displayTimeZones` | `documentSettings.additionalTimeZones[]` | `UTC+09:00` -> `{utcOffset: "+09:00", zoneNameType: standard}`; `UTC-04:00 DST` -> `{utcOffset: "-04:00", zoneNameType: daylight}` (the alpha DST key is already the daylight offset, read all year); order kept | JDG-3741, JDG-3631, JDG-3644, JDG-3645 |
| `/documentSettings/fitSpanFinish` | `documentSettings.fitDayRange.lastDay` | Date of the finish by R6; written only when `isFitSpanFixed` is true. As alpha read it (FX-1, `pairedFitSpan`): missing -> the day of the start; before the start -> pulled to the start (note) (REVIEW-1 F6) | JDG-3708, JDG-3275 |
| `/documentSettings/fitSpanStart` | `documentSettings.fitDayRange.firstDay` | Date of the start by R6; written only when `isFitSpanFixed` is true. Missing -> the day of the finish (note), as `pairedFitSpan` copies the dated end | JDG-3708, JDG-3275 |
| `/documentSettings/fontSizeStep` | `documentSettings.fontSizePreset` | `S`/`M`/`L` -> `small`/`medium`/`large` | JDG-3295, JDG-3623 |
| `/documentSettings/isActualVisible` | `documentSettings.scheduleCanvasElements.isActualBarVisible` | Copied | JDG-3382, JDG-3746 |
| `/documentSettings/isAssigneeVisible` | `documentSettings.scheduleCanvasElements.isAssigneeLabelVisible` | Copied | JDG-3382, JDG-3746 |
| `/documentSettings/isBaselineVisible` | `documentSettings.scheduleCanvasElements.isBaselineOutlineVisible` | Copied | JDG-3382, JDG-3706 |
| `/documentSettings/isDateGridLinesVisible` | `documentSettings.scheduleCanvasElements.isDateGridLinesVisible` | Copied | JDG-3746 |
| `/documentSettings/isDependencyVisible` | `documentSettings.scheduleCanvasElements.isDependencyLineVisible` | Copied | JDG-3382, JDG-3746 |
| `/documentSettings/isFitSpanFixed` | `documentSettings.fitDayRange.type` | true -> `fixed` with both days; false -> `automatic` and no days. true with neither start nor finish -> `automatic` (note), as alpha read it unfixed; one end missing -> see `fitSpanStart` and `fitSpanFinish` | JDG-3708, JDG-3744, FX-1 |
| `/documentSettings/isGroupGridLinesVisible` | `documentSettings.scheduleCanvasElements.isTaskGroupGridLinesVisible` | Copied | JDG-3745, JDG-3746 |
| `/documentSettings/isPercentCompleteVisible` | `documentSettings.scheduleCanvasElements.isPercentCompleteLabelVisible` | Copied | JDG-3382, JDG-3746 |
| `/documentSettings/isPlanDatesVisible` | `documentSettings.scheduleCanvasElements.isPlanDatesVisible` | Copied | JDG-3746 |
| `/documentSettings/isPlanVisible` | `documentSettings.scheduleCanvasElements.isPlanBarVisible` | Copied | JDG-3382, JDG-3746 |
| `/documentSettings/isProgressLineVisible` | `documentSettings.scheduleCanvasElements.isProgressLineVisible` | Copied | JDG-3746 |
| `/documentSettings/isProgressMarkerVisible` | `documentSettings.scheduleCanvasElements.isProgressStatusMarkVisible` | Copied | JDG-3742, JDG-3746 |
| `/documentSettings/isTaskGroupPanelWidthFixed` | `documentSettings.isTaskGroupPanelWidthFixed` | Copied | S-533 |
| `/documentSettings/isThemeMonochrome` | `documentSettings.isThemeMonochrome` | Copied | S-74 |
| `/documentSettings/isTimeOfDayVisible` | `documentSettings.isTimeOfDayVisible` | Copied | JDG-3723 |
| `/documentSettings/levelZeroTreeState` | `scheduleData.taskGroups[].showMode` of the top-level task groups | The root value disappears (JDG-3664). The root is read as the parent of the top-level task groups, by the same rule as `/$defs/TaskGroup/treeState`: `collapsed` -> each top-level task group gets `hiddenUntilZoomIn` (alpha TD-1 draws no task group at all while level 0 is collapsed, and HR-2 writes it with "fold everything"; `hiddenUntilZoomIn` on every top-level group draws no group either, until the next vertical zoom-in); `auto` -> nothing written. A top-level group's own `hidden` wins (seat choice) | JDG-3664, JDG-3663 |
| `/documentSettings/pinnedTaskGroupIds` | `documentSettings.pinnedTaskGroupIds[]` | Lower case; ids that name no task group and repeats are dropped (note); more than 5 keeps the first 5 (note) | JDG-3707, S-127 |
| `/documentSettings/rulerFontSizePx` | (none) | Dropped: GRS derives it from the font size preset (note when the value was not the alpha default 21) | JDG-3294, JDG-3277 |
| `/documentSettings/rulerHeightPx` | (none) | Dropped: GRS derives it (note when the value was not the alpha default 69) | JDG-3294, JDG-3277 |
| `/documentSettings/scrollDate` | `documentSettings.scrollPosition.leftEdgeDay` | `type: fixed` only when both `scrollDate` and a `scrollTaskGroupId` that names a task group are present; else `type: automatic` (note when only one was present) (seat choice). The day is the date of `scrollDate`; its time of day is ignored, as alpha drew it (`time-axis.ts` `timeAxisOf` reads `dayOf(scrollDate)`) (REVIEW-1 F5) | JDG-3705, JDG-3623 |
| `/documentSettings/scrollDateFraction` | `documentSettings.scrollPosition.leftEdgeDayOffsetPercent` | The whole days of the fraction (floor, so a negative fraction moves back) move `leftEdgeDay`; the rest x 100 is the percent, kept below 100 (REVIEW-1 F5) | JDG-3705, JDG-3529 |
| `/documentSettings/scrollTaskGroupFraction` | `documentSettings.scrollPosition.topEdgeTaskGroupOffsetPercent` | x 100, kept within 0 and below 100 | JDG-3705, JDG-3529 |
| `/documentSettings/scrollTaskGroupId` | `documentSettings.scrollPosition.topEdgeTaskGroupId` | Lower case; see `scrollDate` | JDG-3705 |
| `/documentSettings/stackDirection` | `documentSettings.taskPlacementDirection` | `up` -> `bottomToTop`, `down` -> `topToBottom` | JDG-3731, JDG-3632 |
| `/documentSettings/tableViews` | `documentSettings.tableWindows` | Members below | JDG-3544, JDG-3620 |
| `/documentSettings/tableViews/delayDiagnosticsReport` | `documentSettings.tableWindows.delayDiagnosisReportWindow` | Members below | JDG-3698, JDG-3726 |
| `/documentSettings/tableViews/delayDiagnosticsReport/columnFilters` | `documentSettings.tableWindows.delayDiagnosisReportWindow.columnFilters[]` | By `/$defs/ColumnFilter`; columns DT-1 `diagnosisStatus`, DT-2 `resourceNames`, DT-3 `percentComplete`, DT-4 `taskName`, DT-5 `planDates`, DT-6 `actualDates`, DT-7 `diagnosisReason`, DT-9 `taskType` | JDG-3725, JDG-3726 |
| `/documentSettings/tableViews/delayDiagnosticsReport/isScheduleFilterApplied` | `documentSettings.tableWindows.delayDiagnosisReportWindow.isScheduleFilteredByChecks` | Copied | JDG-3728 |
| `/documentSettings/tableViews/delayDiagnosticsReport/shownTaskUids` | `documentSettings.tableWindows.delayDiagnosisReportWindow.checkedTaskUids[]` | uids that name no task are dropped (note), as OP-18 does on reading | JDG-3713 |
| `/documentSettings/tableViews/delayDiagnosticsReport/sort` | `documentSettings.tableWindows.delayDiagnosisReportWindow.columnSort` | By `/$defs/ColumnSort` | JDG-3708 |
| `/documentSettings/tableViews/resourceList` | `documentSettings.tableWindows.resourceListWindow` | Members below | JDG-3620, JDG-3752 |
| `/documentSettings/tableViews/resourceList/columnFilters` | `documentSettings.tableWindows.resourceListWindow.columnFilters[]` | By `/$defs/ColumnFilter`; columns RQ-2 `resourceName`, RQ-3 `resourceSelectionStatus`, RQ-4 `assignedTaskCount`, RQ-5 `assignedTaskNames` | JDG-3752, JDG-3754 |
| `/documentSettings/tableViews/resourceList/isScheduleFilterApplied` | `documentSettings.tableWindows.resourceListWindow.isScheduleFilteredByChecks` | Copied | JDG-3728 |
| `/documentSettings/tableViews/resourceList/isUnassignedShown` | `documentSettings.tableWindows.resourceListWindow.isUnassignedChecked` | Copied | JDG-3713 |
| `/documentSettings/tableViews/resourceList/shownResourceUids` | `documentSettings.tableWindows.resourceListWindow.checkedResourceUids[]` | uids that name no beta resource are dropped (note) | JDG-3713 |
| `/documentSettings/tableViews/resourceList/sort` | `documentSettings.tableWindows.resourceListWindow.columnSort` | By `/$defs/ColumnSort` | JDG-3708 |
| `/documentSettings/tableViews/searchPanel` | `documentSettings.tableWindows.searchWindow` | Members below | JDG-3383, JDG-3620 |
| `/documentSettings/tableViews/searchPanel/columnFilters` | `documentSettings.tableWindows.searchWindow.columnFilters[]` | By `/$defs/ColumnFilter`; columns SQ-1 `taskName`, SQ-2 `resourceNames`, SQ-3 `start`, SQ-4 `finish`, SQ-5 `progressStatus`, SQ-6 `taskGroupPath`, SQ-7 `text`, SQ-8 `taskGroupName`, SQ-9 `leaderTargetDay`, SQ-11 `percentComplete`, SQ-12 `actualStart`, SQ-13 `actualFinish`, SQ-14 `taskType` | JDG-3725, JDG-3726, JDG-3734 |
| `/documentSettings/tableViews/searchPanel/isScheduleFilterApplied` | `documentSettings.tableWindows.searchWindow.isScheduleFilteredByChecks` | Copied | JDG-3728 |
| `/documentSettings/tableViews/searchPanel/shownTaskUids` | `documentSettings.tableWindows.searchWindow.checkedTaskUids[]` | uids that name no task are dropped (note) | JDG-3713 |
| `/documentSettings/tableViews/searchPanel/sort` | `documentSettings.tableWindows.searchWindow.columnSort` | By `/$defs/ColumnSort` | JDG-3708 |
| `/documentSettings/taskGroupPanelWidthPx` | `documentSettings.taskGroupPanelWidthPx` | x 0.625, rounded half up (300 -> 188); the alpha minimum 80 gives the beta minimum 50 | JDG-3277 |
| `/documentSettings/viewTimeZone` | `documentSettings.viewTimeZone` | `null` -> `{type: sameAsScheduleData}`; `UTC+09:00` -> `{type: fixed, utcOffset: "+09:00"}` | JDG-3563, JDG-3644, JDG-3645 |
| `/documentSettings/zoomX` | `documentSettings.dayWidthPx` | 3.75 x zoomX (the alpha 0.02..240 gives 0.075..900) | JDG-3292, JDG-3291 |
| `/documentSettings/zoomY` | `documentSettings.verticalZoom.ratio` | zoomY when 1 or more; below 1 (the alpha group level of detail) the ratio is 1 and the depth is left to GRS (note). `verticalZoom.automaticallyShownDepth` is not written: the schema does not require it, and GRS chooses it as Zoom to Fit does (JDG-3669) (seat choice on writing `ratio` alone) | JDG-3293, JDG-3296, JDG-3697, JDG-3669 |
| `/documentStamp` | `documentStamp` | Members below; the converter does not move any time (seat choice: converting is not an edit) | JDG-3712 |
| `/changeLog` | `changeLogEntries[]` | Order by alpha `ordinal` (stable) | JDG-3332, JDG-3712 |
| `/$defs/Project/id` | `scheduleData.project.uid` | Copied (string, at most 16) | JDG-3557, JDG-3564 |
| `/$defs/Project/name` | `scheduleData.project.name` | Copied | JDG-3569 |
| `/$defs/Project/title` | `scheduleData.project.title` | Copied | JDG-3355 |
| `/$defs/Project/subject` | `scheduleData.project.subject` | Copied | JDG-3569 |
| `/$defs/Project/category` | `scheduleData.project.category` | Copied | JDG-3569 |
| `/$defs/Project/company` | `scheduleData.project.company` | Copied | JDG-3569 |
| `/$defs/Project/manager` | `scheduleData.project.manager` | Copied | JDG-3569 |
| `/$defs/Project/author` | `scheduleData.project.author` | Copied | JDG-3569 |
| `/$defs/Project/creationDate` | `scheduleData.project.creationDate` | R3 | JDG-3261 |
| `/$defs/Project/revision` | `scheduleData.project.revision` | Copied | dsm Project.revision |
| `/$defs/Project/startDate` | `scheduleData.project.startDate` | R3 | JDG-3261 |
| `/$defs/Project/statusDate` | `scheduleData.project.statusDate` | R3 | JDG-3261 |
| `/$defs/Project/minutesPerDay` | `scheduleData.project.minutesPerDay` | Copied | S-128 |
| `/$defs/Project/minutesPerWeek` | `scheduleData.project.minutesPerWeek` | Copied | dsm Project.minutesPerWeek |
| `/$defs/Project/daysPerMonth` | `scheduleData.project.daysPerMonth` | Copied | dsm Project.daysPerMonth |
| `/$defs/Project/weekStartDay` | `scheduleData.project.weekStartDay` | Copied (0..6) | JDG-3289 |
| `/$defs/Project/calendarUid` | `scheduleData.project.calendarUid` | Copied; outside the beta range -> `project.grs.passthrough.CalendarUID` as a string (note) (seat choice, R8) | JDG-3564, JDG-3464 |
| `/$defs/Project/defaultStartTime` | `scheduleData.project.defaultStartTime` | R3 (Time) | S-482 |
| `/$defs/Project/defaultFinishTime` | `scheduleData.project.defaultFinishTime` | R3 (Time) | S-483 |
| `/$defs/Project/themeHue` | `documentSettings.themeHue` | The name whose hue angle (table T-305: blue 214, blueGreen 190, green 140, yellowGreen 95, yellow 50, orange 28, red 6, redPurple 330, purple 285, indigo 250) is nearest on the circle; an angle that is not one of the ten is noted (seat choice: nearest name) | JDG-3541, JDG-3713 |
| `/$defs/Project/parentTaskProgressToleranceDays` | `documentSettings.delayDiagnosisSettings.parentTaskProgressToleranceWorkingDays` | Copied | JDG-3738, JDG-3646 |
| `/$defs/Project/uidHighWaterMark` | `scheduleData.highestIssuedUid` | Copied, kept within 0..2147483647; raised to the last uid given when a task or a calendar is renumbered (see `/$defs/Task/uid`) | JDG-3640 |
| `/$defs/Project/importSequence` | `scheduleData.mspdiImportCount` | Copied | JDG-3627 |
| `/$defs/Project/carry` | `scheduleData.project.grs.passthrough` | R9 | JDG-3606, JDG-3748 |
| `/$defs/Project/carryElements` | `scheduleData.passthroughCalendars[]`, `passthroughTasks[]`, `passthroughResources[]`, `passthroughAssignments[]`, else `scheduleData.project.grs.passthrough` | An element named Calendar, Task, Resource or Assignment is a whole list element that GRS did not turn into an entity (its `ordinal` is its place in that MSPDI list): it goes to the passthrough list with `preceding...Uid` = the uid of the nearest entity before it once the element is put back at its `ordinal` among the entities in the order the alpha MSPDI writer used (tasks WBS depth first by wbsOrder, the other lists in array order); none before -> no key. Any other element goes to `project.grs.passthrough` by R9 | JDG-3613, JDG-3750 (study 83 closed item 2) |
| `/$defs/Project/outlineBase` | `scheduleData.importedTopTaskOutlineLevel` | Copied | JDG-3648 |
| `/$defs/Project/sourceFormat` | `scheduleData.sourceFormat` | `grs` -> `grs`, `pj12` -> `mspdi12`, `pj15` -> `mspdi15` | JDG-3633 |
| `/$defs/Project/scheduleDataTimeZone` | `scheduleData.scheduleDataTimeZone.utcOffset` | `UTC+09:00` -> `+09:00` | JDG-3644, JDG-3645 |
| `/$defs/Task/uid` | `scheduleData.tasks[].uid` | Copied; outside the beta range (0 included) the task gets a fresh uid above every uid in use (tasks, calendars, resources, assignments, `uidHighWaterMark`), `highestIssuedUid` is raised to it, and every reference is rewritten: `parentTaskUid`, `dependencies[].predecessorUid`, `assignments[].taskUid`, `taskGroupMembers`, `taskVisuals`, `taskOrigins`, `derivedFromTaskUid`, `anchorTaskUid`, `baselineTasks[].uid`, the `shownTaskUids` of the tables (note `old -> new`) (REVIEW-1 F10, decided by the apply seat) | JDG-3564, JDG-3640 |
| `/$defs/Task/parentTaskUid` | `scheduleData.tasks[].parentTaskUid` | Copied; a parent the document does not hold -> omitted, the task stands at the top level (R13, note); a loop is refused (the alpha GRS refused it too, IV-4) | JDG-3694 |
| `/$defs/Task/wbsOrder` | `scheduleData.tasks[].siblingIndex` | Rank among the tasks with the same parent: 0, 1, 2 by wbsOrder, null last, ties in array order (the schema says siblingIndex; renames.tsv's siblingOrder is older) | JDG-3622 (6) |
| `/$defs/Task/name` | `scheduleData.tasks[].name` | Copied; empty -> omitted. Over 512 by R11; the full name is also appended to the task `notes` | JDG-3315 |
| `/$defs/Task/start` | `scheduleData.tasks[].start` | R3; required, and never a refusal: a task with only a finish takes it as its start; a task with neither takes `project.startDate`, else the earliest planned start or finish of any task, for both ends (zero length; a milestone keeps start = finish); the file is refused only when no date exists anywhere. Every filled uid is listed in one note (REVIEW-1 F2, decided by the apply seat; alpha drew no plan bar for such a task) | JDG-3634 priority 21 |
| `/$defs/Task/finish` | `scheduleData.tasks[].finish` | R3; required: a task with only a start takes it as its finish; see `start` | JDG-3634 priority 21 |
| `/$defs/Task/milestone` | `scheduleData.tasks[].milestone` | Copied | JDG-3553 |
| `/$defs/Task/deadline` | `scheduleData.tasks[].deadline` | R3 | JDG-3261 |
| `/$defs/Task/notes` | `scheduleData.tasks[].notes` | Copied; empty -> omitted; a cut task name is appended (see `name`); over 65535 by R11 | JDG-3287 |
| `/$defs/Task/calendarUid` | (none) | Omitted. Every value other than `null`, including `-1`, is reported in `notes[]`. | JCR-32 |
| `/$defs/Task/actualStart` | `scheduleData.tasks[].actualStart` | R3 | JDG-3261 |
| `/$defs/Task/stop` | `scheduleData.tasks[].stop` | R3 | JDG-3344 |
| `/$defs/Task/actualFinish` | `scheduleData.tasks[].actualFinish` | R3 | JDG-3261 |
| `/$defs/Task/resume` | `scheduleData.tasks[].resume` | R3 | JDG-3261 |
| `/$defs/Task/resumeValid` | `scheduleData.tasks[].resumeValid` | Copied | JDG-3553 |
| `/$defs/Task/percentComplete` | `scheduleData.tasks[].percentComplete` | Copied (GRS recounts it on opening) | JDG-3341 |
| `/$defs/Task/fadeInDays` | `scheduleData.tasks[].grs.startSlopeCalendarDays` | Copied in days; the later step JCS-3 writes minutes and cuts slopes longer than the plan (IMPS-2121, JCR-33) | JDG-3732, JDG-3312 |
| `/$defs/Task/fadeOutDays` | `scheduleData.tasks[].grs.finishSlopeCalendarDays` | Copied | JDG-3732 |
| `/$defs/Task/dependencies` | `scheduleData.tasks[].predecessorLinks[]` | Order kept | JDG-3604 |
| `/$defs/Task/carry` | `scheduleData.tasks[].grs.passthrough` | R9, except `Hyperlink` and `HyperlinkAddress` (1..512 characters), which the beta Task holds as `hyperlink` and `hyperlinkAddress` (seat choice: a key that the beta names takes the value); a `HyperlinkAddress` that runs in the page (`IV-25`) is dropped with its `Hyperlink`, with a DATA LOSS note, as an MSPDI file's is on opening (`IMPS-2033`) | JDG-3606, JDG-3314, JDG-3629, JDG-3185 |
| `/$defs/Task/carryElements` | `scheduleData.tasks[].grs.passthrough` | R9 (Baseline, ExtendedAttribute, carried PredecessorLink, ...) | JDG-3606, JDG-3748 |
| `/$defs/Dependency/predecessorUid` | `scheduleData.tasks[].predecessorLinks[].predecessorUid` | Copied; outside the beta range the link goes whole to the task's `grs.passthrough.PredecessorLink` as an MSPDI element (note) (seat choice, R8); a carry value of the same name is kept and joined into one array by R9 (note) (REVIEW-1 F7) | JDG-3553 |
| `/$defs/Dependency/linkType` | `scheduleData.tasks[].predecessorLinks[].type` | Copied (0..3) | JDG-3628 |
| `/$defs/Dependency/linkLag` | `scheduleData.tasks[].predecessorLinks[].linkLag` | Copied | JDG-3553 |
| `/$defs/Dependency/lagFormat` | `scheduleData.tasks[].predecessorLinks[].lagFormat` | Copied; a code outside the beta list -> `grs.passthrough.LagFormat` of the link as a string (note) (seat choice) | JDG-3553, JDG-3289 |
| `/$defs/Dependency/carry` | `scheduleData.tasks[].predecessorLinks[].grs.passthrough` | R9 | JDG-3606, JDG-3748 |
| `/$defs/Dependency/carryElements` | `scheduleData.tasks[].predecessorLinks[].grs.passthrough` | R9 | JDG-3606, JDG-3748 |
| `/$defs/TaskGroup/id` | `scheduleData.taskGroups[].id` | Copied, lower case (task groups keep their UUID ids) | JDG-3557, JDG-3565 |
| `/$defs/TaskGroup/parentId` | `scheduleData.taskGroups[].parentTaskGroupId` | Lower case; a parent that names no task group -> omitted, the group stands at the top level, where the alpha GRS drew it; a loop is cut; a group deeper than S-125 moves up (R13, notes) | JDG-3622 (5), JDG-3650 (4) |
| `/$defs/TaskGroup/name` | `scheduleData.taskGroups[].name` | Copied; empty -> omitted. `null` meant "derived": alpha showed the current name of the `derivedFromTaskUid` task. The beta does not follow task names (JDG-3315) and shows an absent name as an empty title, so the converter writes the name alpha showed, once (note with the count) (seat choice: the first picture stays the alpha picture) | JDG-3315, JDG-3303 |
| `/$defs/TaskGroup/derivedFromTaskUid` | `scheduleData.taskGroups[].representativeTaskUid` | Copied; outside the beta range, or a task the document does not hold (R13), -> omitted (note) | JDG-3639 |
| `/$defs/TaskGroup/order` | `scheduleData.taskGroups[].siblingIndex` | Rank among siblings: 0, 1, 2 by order, ties in array order | JDG-3622 (6) |
| `/$defs/TaskGroup/treeState` | `scheduleData.taskGroups[].showMode` | The alpha value of G speaks about G's children, the beta value about the group itself (README item 3 of study 83). G `collapsed` -> each child of G `hiddenUntilZoomIn`; G `expanded` or `temporarilyExpanded` -> each child `shown`; G `auto` -> nothing for the children (absent = `automatic`); G `hidden` -> G `hidden`, which wins over a value from the parent. A group that receives nothing is written without `showMode`. `temporarilyExpanded` -> `shown`: JDG-3663 has no temporary value and writes plain shown (REVIEW-1 F13) | JDG-3662, JDG-3663, JDG-3664, JDG-3685, JDG-3736; seat choice on hidden winning (decided by the apply seat) |
| `/$defs/TaskGroup/editPermission` | `scheduleData.taskGroups[].allowedEditorGroupName` | Copied; empty -> omitted. The frozen early beta holds this key; 2.0.0 does not. JCS-3 (1.x to 2.0.0) drops the value with one DATA LOSS note, and writes no `allowedEditorIds`, because a group name is not an ID (JCR-51, CR-998) | JDG-3730 |
| `/$defs/TaskGroup/color` | `scheduleData.taskGroups[].style.color` | R7; `null` -> `{type: theme}` (alpha drew the theme band); `transparent` -> no `style` (the beta leaves an absent style uncolored) | JDG-3733, JDG-3310 |
| `/$defs/TaskGroup/minHeightPx` | `scheduleData.taskGroups[].minHeightPx` | Copied (display scale only, no 0.625 in alpha); below 1 -> omitted | JDG-3554, JDG-3291 |
| `/$defs/TaskGroupMember/taskUid` | `scheduleData.tasks[].grs.taskGroupId` (join key) | Joins the row to its task; see `/schedule/taskGroupMembers` | JDG-3614 |
| `/$defs/TaskGroupMember/taskGroupId` | `scheduleData.tasks[].grs.taskGroupId` | Lower case | JDG-3615 |
| `/$defs/Calendar/uid` | `scheduleData.calendars[].uid` | Copied. A UID outside the beta range is renumbered as `/$defs/Task/uid` is, rewriting `project.calendarUid`, `resources[].calendarUid` and `baseCalendarUid`. A reference of -1, the MSPDI none, keeps its value (REVIEW-1 F10). | JDG-3564, JDG-3640 |
| `/$defs/Calendar/name` | `scheduleData.calendars[].name` | Copied | JDG-3550 |
| `/$defs/Calendar/isBaseCalendar` | `scheduleData.calendars[].isBaseCalendar` | Copied | JDG-3550 |
| `/$defs/Calendar/baseCalendarUid` | `scheduleData.calendars[].baseCalendarUid` | Copied; outside the beta range (MSPDI -1 = no base) -> omitted (sources TSV: "import must drop -1") | JDG-3550, JDG-3564 |
| `/$defs/Calendar/ordinal` | (array order of `scheduleData.calendars[]`) | Used to order, then dropped | JDG-3611 |
| `/$defs/Calendar/carry` | `scheduleData.calendars[].grs.passthrough` | R9 | JDG-3606, JDG-3748 |
| `/$defs/Calendar/carryElements` | `scheduleData.calendars[].grs.passthrough` | R9 | JDG-3606, JDG-3748 |
| `/$defs/Calendar/weekDays` | `scheduleData.calendars[].weekDays[]` | Order by `ordinal` | JDG-3550 |
| `/$defs/Calendar/exceptions` | `scheduleData.calendars[].exceptions[]` | Order by `ordinal` | JDG-3550 |
| `/$defs/WeekDay/ordinal` | (array order) | Used to order, then dropped | JDG-3611 |
| `/$defs/WeekDay/dayType` | `scheduleData.calendars[].weekDays[].dayType` | Copied; required: a week day without one goes whole, with its working times, to the calendar's `grs.passthrough.WeekDays` (note) (seat choice) | JDG-3550 |
| `/$defs/WeekDay/dayWorking` | `scheduleData.calendars[].weekDays[].dayWorking` | Copied | JDG-3550 |
| `/$defs/WeekDay/workingTimes` | `scheduleData.calendars[].weekDays[].workingTimes[]` | Order by `ordinal` | S-580 |
| `/$defs/WeekDay/carry` | `scheduleData.calendars[].weekDays[].grs.passthrough` | R9 | JDG-3606, JDG-3748 |
| `/$defs/WeekDay/carryElements` | `scheduleData.calendars[].weekDays[].grs.passthrough` | R9 | JDG-3606, JDG-3748 |
| `/$defs/Exception/ordinal` | (array order) | Used to order, then dropped | JDG-3611 |
| `/$defs/Exception/name` | `scheduleData.calendars[].exceptions[].name` | Copied | dsm Exception.name |
| `/$defs/Exception/fromDate` | `scheduleData.calendars[].exceptions[].fromDate` | R3 (stays a DateTime) | JDG-3342 |
| `/$defs/Exception/toDate` | `scheduleData.calendars[].exceptions[].toDate` | R3 (stays a DateTime) | JDG-3342 |
| `/$defs/Exception/dayWorking` | `scheduleData.calendars[].exceptions[].dayWorking` | Copied | dsm Exception.dayWorking |
| `/$defs/Exception/recurrenceKind` | `scheduleData.calendars[].exceptions[].type` | Copied (1..9) | JDG-3628, JDG-3548 |
| `/$defs/Exception/workingTimes` | `scheduleData.calendars[].exceptions[].workingTimes[]` | Order by `ordinal` | S-580 |
| `/$defs/Exception/carry` | `scheduleData.calendars[].exceptions[].grs.passthrough` | R9, except `Period` (an integer 1 or more), which the beta Exception holds as `period` (seat choice, as for Task Hyperlink) | JDG-3606, JDG-3628 |
| `/$defs/Exception/carryElements` | `scheduleData.calendars[].exceptions[].grs.passthrough` | R9 | JDG-3606, JDG-3748 |
| `/$defs/WorkingTime/ordinal` | (array order) | Used to order, then dropped | JDG-3611 |
| `/$defs/WorkingTime/fromTime` | `...workingTimes[].fromTime` | R3 (Time) | JDG-3261 |
| `/$defs/WorkingTime/toTime` | `...workingTimes[].toTime` | R3 (Time) | JDG-3342 |
| `/$defs/Resource/uid` | `scheduleData.resources[].uid` | Copied; see `/schedule/resources` for a uid outside the beta range | JDG-3564 |
| `/$defs/Resource/name` | `scheduleData.resources[].name` | Copied | JDG-3287 |
| `/$defs/Resource/resourceKind` | `scheduleData.resources[].type` | Copied when 0 or 1; another code -> `grs.passthrough.Type` as a string (note) (seat choice) | JDG-3628 |
| `/$defs/Resource/isCostResource` | `scheduleData.resources[].isCostResource` | Copied | JDG-3553 |
| `/$defs/Resource/calendarUid` | `scheduleData.resources[].calendarUid` | Copied; outside the beta range -> omitted (note) | JDG-3343 |
| `/$defs/Resource/carry` | `scheduleData.resources[].grs.passthrough` | R9 | JDG-3606, JDG-3748 |
| `/$defs/Resource/carryElements` | `scheduleData.resources[].grs.passthrough` | R9 | JDG-3606, JDG-3748 |
| `/$defs/Assignment/uid` | `scheduleData.assignments[].uid` | Copied; see `/schedule/assignments` | JDG-3564 |
| `/$defs/Assignment/taskUid` | `scheduleData.assignments[].taskUid` | Copied; see `/schedule/assignments` | JDG-3553 |
| `/$defs/Assignment/resourceUid` | `scheduleData.assignments[].resourceUid` | Copied; see `/schedule/assignments` | JDG-3553, JDG-3564 |
| `/$defs/Assignment/carry` | `scheduleData.assignments[].grs.passthrough` | R9 | JDG-3606, JDG-3748 |
| `/$defs/Assignment/carryElements` | `scheduleData.assignments[].grs.passthrough` | R9 | JDG-3606, JDG-3748 |
| `/$defs/TaskVisual/taskUid` | (join key to `scheduleData.tasks[].grs.style`) | Joins the row to its task; a row for a missing task or a second row is dropped (note) | JDG-3699 |
| `/$defs/TaskVisual/shapeKind` | `scheduleData.tasks[].grs.style.taskShape` | `Task.milestone` decides (the beta schema: milestone -> `milestoneShape`, else `taskShape`). Not a milestone: `rectangle`/`chevron`/`arrow` copied, `endpointSpan` -> `dumbbell`, `null` -> `rectangle`, `milestone` -> `rectangle` (note: IV-22 forbade it). A milestone with a bar shape keeps only `milestoneShape` (note) | JDG-3311, JDG-3696, JDG-3711 |
| `/$defs/TaskVisual/milestoneGlyph` | `scheduleData.tasks[].grs.style.milestoneShape` | Milestones only; `null` -> `diamond` (alpha default); `person` -> `meetingPeople`, `smile` -> `smilingFace`, the others copied | JDG-3311, JDG-3703, JDG-3711 |
| `/$defs/TaskVisual/fillColor` | `scheduleData.tasks[].grs.style.fill` | `{color: R7, opacityPercent: 100}`; `null` -> theme; `transparent` -> no `fill` (no fill) | JDG-3607, JDG-3610, JDG-3310 |
| `/$defs/TaskVisual/strokeColor` | `scheduleData.tasks[].grs.style.stroke.color` | `{color: R7, opacityPercent: 100, widthPx}`; `null` -> theme (alpha drew the S-156 plan bar line, and an absent beta stroke draws no outline); `transparent` -> no `stroke` | JDG-3607, JDG-3310 |
| `/$defs/TaskVisual/strokeWidthPx` | `scheduleData.tasks[].grs.style.stroke.widthPx` | round(width x 0.625), at least 1; `null` -> 1 (the S-39 default line is 1 px in the beta) | JDG-3278, JDG-3308 |
| `/$defs/TaskOrigin/taskUid` | (join key to `scheduleData.tasks[].grs.importOrigin`) | See `/schedule/taskOrigins` | JDG-3710 |
| `/$defs/TaskOrigin/sourceProjectId` | `scheduleData.tasks[].grs.importOrigin.sourceProjectUid` | Copied (string, at most 16) | JDG-3701 |
| `/$defs/TaskOrigin/sourceUid` | `scheduleData.tasks[].grs.importOrigin.sourceTaskUid` | Copied (0..2147483647) | JDG-3701 |
| `/$defs/TaskOrigin/lastSeenImportSequence` | `scheduleData.tasks[].grs.importOrigin.mspdiImportCountWhenLastIncluded` | Copied; below 1 -> 1, the lowest the beta holds; with `mspdiImportCount` 2 or more the task still counts as absent from the latest merge (note). The origin is retained (REVIEW-1 F8, decided by the apply seat) | JDG-3737 |
| `/$defs/TaskOrigin/importSessionId` | `scheduleData.tasks[].grs.importOrigin.importSessionId` | Lower case; required in the beta: `null` (alpha AT-109 allows it) or a non-UUID -> a UUID derived by R12 from the text `grs-alpha-to-beta importSessionId`, the `sourceProjectId` (or nothing) and the JSON text of the whole alpha document, one per line, so the origins of one source project in one file share one id (note). The origin is never dropped for it (REVIEW-1 F8, decided by the apply seat) | JDG-3710 |
| `/$defs/CommentBox/id` | `scheduleData.commentBoxes[].id` | Lower case | JDG-3557 |
| `/$defs/CommentBox/leaderShapeKind` | (none) | Dropped (CR-851 section 3) (note when a box had a value) | CR-851 section 3 |
| `/$defs/CommentBox/text` | `scheduleData.commentBoxes[].text` | Copied; empty -> omitted | JDG-3709 |
| `/$defs/CommentBox/anchorDate` | `scheduleData.commentBoxes[].leaderTarget.dateTime` | R3; for `type: freePoint`: a box with no snap target, and a box whose snap target is not in the beta output (a dropped highlight box, a task the document does not hold), which falls back here as alpha does when the target is deleted (AT-113, JDG-3547) (note) (REVIEW-1 F11). On a box that stays snapped the fallback point is dropped (note) | JDG-3709, JDG-3547 |
| `/$defs/CommentBox/anchorTaskGroupId` | `scheduleData.commentBoxes[].leaderTarget.taskGroupId` | Lower case; only for `type: freePoint`. A free point without `anchorDate` or a known task group cannot be written: the box is dropped (note, data loss) (seat choice) | JDG-3547 |
| `/$defs/CommentBox/bodyOffsetPx` | `scheduleData.commentBoxes[].bodyOffsetPx` | Copied; `null` -> `{dx: 0, dy: 0}` (S-600: alpha drew null as 0, 0) | JDG-3291, S-600 |
| `/$defs/CommentBox/bodyOffsetPx/dx` | `scheduleData.commentBoxes[].bodyOffsetPx.dx` | Copied | JDG-3291 |
| `/$defs/CommentBox/bodyOffsetPx/dy` | `scheduleData.commentBoxes[].bodyOffsetPx.dy` | Copied | JDG-3291 |
| `/$defs/CommentBox/anchorBandFraction` | `scheduleData.commentBoxes[].leaderTarget.taskGroupTopOffsetPercent` | x 100; `null` -> 50 (alpha: null = 0.5); only for `type: freePoint` | JDG-3733, JDG-3529 |
| `/$defs/CommentBox/anchorTaskUid` | `scheduleData.commentBoxes[].leaderTarget.taskUid` | Present and naming a written task -> `type: task`; else the highlight box, else the fallback point (see `anchorDate`) | JDG-3709 |
| `/$defs/CommentBox/anchorTaskFigure` | `scheduleData.commentBoxes[].leaderTarget.snapPart` | `plannedBar` -> `planBar`, `actualBar` -> `actualBar`, `milestone` -> `milestoneMark`; `null` on a task target -> `milestoneMark` for a milestone, else `planBar` (note) (seat choice) | JDG-3647, JDG-3623 |
| `/$defs/CommentBox/anchorHighlightBoxId` | `scheduleData.commentBoxes[].leaderTarget.highlightBoxId` | Lower case; present, naming a written highlight box, and no written task target -> `type: highlightBox`; else the fallback point (see `anchorDate`) | JDG-3709 |
| `/$defs/CommentBox/anchorSnapPoint` | `scheduleData.commentBoxes[].leaderTarget.snapPoint` | Copied; required for a task or highlight box target: `null` there -> `topLeftCorner` (note) (seat choice) | JDG-3709 |
| `/$defs/CommentBox/strokeColor` | `scheduleData.commentBoxes[].style.stroke.color` | R7; `null` -> theme (alpha drew the S-312 annotation color) | JDG-3607, JDG-3310 |
| `/$defs/CommentBox/strokeWidthPx` | `scheduleData.commentBoxes[].style.stroke.widthPx` | Copied, kept within 1..10; `null` -> 1 (S-374). No 0.625: alpha drew box sizes in screen px; the beta applies the display scale (note when displayScale was not 100) | JDG-3291, S-374 |
| `/$defs/CommentBox/fillColor` | `scheduleData.commentBoxes[].style.fill.color` | R7; `null` -> theme (S-146); `transparent` -> theme with opacityPercent 0 (a box fill always has a color) | JDG-3276, JDG-3304 |
| `/$defs/CommentBox/fillTransparencyPercent` | `scheduleData.commentBoxes[].style.fill.opacityPercent` | 100 - transparency; `null` -> 100 (S-375 is 0) | JDG-3526 |
| `/$defs/CommentBox/textColor` | `scheduleData.commentBoxes[].style.font.color` | R7; `null` -> theme (S-147) | JDG-3612 |
| `/$defs/CommentBox/fontSizePx` | `scheduleData.commentBoxes[].style.font.sizePx` | Copied, kept within 8..24; `null` -> 10 (S-624) | JDG-3612, S-624 |
| `/$defs/HighlightBox/id` | `scheduleData.highlightBoxes[].id` | Lower case | JDG-3557 |
| `/$defs/HighlightBox/start` | `scheduleData.highlightBoxes[].firstDay` | Date of the earlier of start and finish (R6; alpha drew a reversed box between the same days); required: a box without start, finish, top or bottom task group is dropped (note, data loss) (seat choice) | JDG-3528, JDG-3275 |
| `/$defs/HighlightBox/finish` | `scheduleData.highlightBoxes[].lastDay` | Date of the later of start and finish (R6): an end at `00:00` keeps its day, as alpha drew through `rightEdgeOfDay` (REVIEW-1 F3). No note on a time of day: alpha already drew whole days (REVIEW-1 F12) | JDG-3528, JDG-3275 |
| `/$defs/HighlightBox/topTaskGroupId` | `scheduleData.highlightBoxes[].firstTaskGroupId` | Lower case; a task group the document does not hold -> the box is dropped (note), as alpha drew no such box | JDG-3528 |
| `/$defs/HighlightBox/bottomTaskGroupId` | `scheduleData.highlightBoxes[].lastTaskGroupId` | Lower case; see `topTaskGroupId` | JDG-3528 |
| `/$defs/HighlightBox/strokeColor` | `scheduleData.highlightBoxes[].style.stroke.color` | R7; `null` -> theme (S-312); `transparent` -> no `stroke` (no frame line) | JDG-3607, JDG-3310 |
| `/$defs/HighlightBox/cornerRadiusPx` | `scheduleData.highlightBoxes[].style.cornerRadiusPx` | Copied, kept within 0..24; `null` -> not written (the beta default 0): alpha drew null as no rounding (`highlight-box.ts` keeps null, the renderer rounds only above 0) (REVIEW-1 F4) | JDG-3291, S-132 |
| `/$defs/HighlightBox/strokeWidthPx` | `scheduleData.highlightBoxes[].style.stroke.widthPx` | Copied, kept within 1..10; `null` -> 1 (S-369) | JDG-3291, S-369 |
| `/$defs/HighlightBox/fillColor` | `scheduleData.highlightBoxes[].style.fill.color` | R7; `null` -> theme (S-155); `transparent` -> theme with opacityPercent 0 | JDG-3276, JDG-3304 |
| `/$defs/HighlightBox/fillTransparencyPercent` | `scheduleData.highlightBoxes[].style.fill.opacityPercent` | 100 - transparency; `null` -> 50 (S-371 is 50) | JDG-3526, S-371 |
| `/$defs/CarryElement/ordinal` | (none) | Used for the place of a list element (see `/$defs/Project/carryElements`), else dropped (R9) | JDG-3606 |
| `/$defs/CarryElement/name` | the key in the passthrough object, or the list of `/$defs/Project/carryElements` | R9 | JDG-3606 |
| `/$defs/CarryElement/fields` | the string members of the `MspdiValue` object | R9 | JDG-3606, JDG-3802 |
| `/$defs/CarryElement/children` | the object or array members of the `MspdiValue` object | R9 | JDG-3606 |
| `/$defs/documentStamp/scheduleUpdatedAt` | `documentStamp.scheduleDataUpdatedAt` | R4 | JDG-3712 |
| `/$defs/documentStamp/lastEditedBy` | `documentStamp.lastEditedBy` | `user` -> `{type: user}`; `template` -> `{type: template}`; any other word is the name an Agent API caller gave (table T-229 ED-2) -> `{type: agent, name}` | JDG-3700, JDG-3740, T-229 |
| `/$defs/documentStamp/settingsUpdatedAt` | `documentStamp.documentUpdatedAt` | R4 | JDG-3712 |
| `/$defs/documentStamp/fileSavedAt` | `documentStamp.fileSavedAt` | R4 | JDG-3712 |
| `/$defs/changeLog/ordinal` | (array order of `changeLogEntries[]`) | Used to order, then dropped | JDG-3332 |
| `/$defs/changeLog/editedBy` | `changeLogEntries[].changedBy` | `user` -> `{editorType: user}`; empty -> no `changedBy`; any other word -> `{editorType: agent, name}` (the same reading as lastEditedBy; alpha change notes came through the Agent API) (seat choice) | JDG-3626, JDG-3642 |
| `/$defs/changeLog/explanation` | `changeLogEntries[].changeDescription` | Copied; empty -> omitted | JDG-3332 |
| `/$defs/changeLog/changedAt` | `changeLogEntries[].changedAt` | R4 | JDG-3332 |
| `/$defs/BaselineTask/uid` | `scheduleData.baselineTasks[].uid` | Copied; outside the beta range the row is dropped (note, data loss) | JDG-3617 |
| `/$defs/BaselineTask/name` | `scheduleData.baselineTasks[].name` | Copied; empty -> omitted | dsm BaselineTask.name |
| `/$defs/BaselineTask/start` | `scheduleData.baselineTasks[].start` | R3; required: a row without start or finish is dropped (note, data loss) (seat choice) | JDG-3261 |
| `/$defs/BaselineTask/finish` | `scheduleData.baselineTasks[].finish` | R3; see start | JDG-3261 |
| `/$defs/BaselineTask/milestone` | `scheduleData.baselineTasks[].milestone` | Copied | JDG-3749 |
| `/$defs/ColumnFilter/column` | `ColumnFilter.column` | The alpha row id becomes the beta column name by the table of each window (see the three `columnFilters` rows). A display column (SQ-10, DT-8, RQ-1) or an unknown id: the filter is dropped (note), as OP-18 drops it on opening | JDG-3725, JDG-3726 |
| `/$defs/ColumnFilter/hiddenValues` | `ColumnFilter.hiddenValues[]` and `ColumnFilter.isBlankHidden` | `type: values` when neither date is set: `""` (the blank cell) -> `isBlankHidden: true`, the rest kept. For a status column (progressStatus, diagnosisStatus, taskType, resourceSelectionStatus) only values that already are beta status keys are kept, the screen words are dropped (note) (seat choice: the alpha stored the words of the screen language). A filter that hides nothing is not written | JDG-3522, JDG-3735, JDG-3742 |
| `/$defs/ColumnFilter/fromDate` | `ColumnFilter.firstDay` | Either date set -> `type: dateRange`; date of fromDate | JDG-3521, JDG-3622 (4) |
| `/$defs/ColumnFilter/toDate` | `ColumnFilter.lastDay` | Date of toDate (the alpha "until" day, included) | JDG-3521, JDG-3622 (4) |
| `/$defs/ColumnSort/column` | `ColumnSort.column` | The same column table as the filters; a display or unknown column -> no `columnSort` (note) | JDG-3725 |
| `/$defs/ColumnSort/direction` | `ColumnSort.direction` | Copied | JDG-3522 |

Beta keys with no alpha source, not written: `buildVersionUtc`,
`documentSettings.verticalZoom.automaticallyShownDepth`, `tasks[].hyperlink`/`hyperlinkAddress` (unless in
the task carry), `taskGroups[].hyperlink`/`hyperlinkAddress`, `commentBoxes[].hyperlink`/`hyperlinkAddress`,
`exceptions[].period` (unless in the exception carry), `ColumnFilter.isBlankHidden` on a date filter.

## Faults the alpha GRS opened (R13, DFC-4029)

The alpha GRS ran its IV-1 and IV-2 walk without the nested rows and with most lists missed, and left out
several other table T-220 rows, so the files below opened in the alpha GRS. The beta GRS refuses each one.
Every row was found by `differential/alpha-beta-differential.mts`, which opens files with the alpha code and the
beta code side by side, and each has a case in `tests/unit/grs-json-converter/alpha-to-beta.test.ts`
(describe "DFC-4029"). Mends run in this order, on a copy, before the per-key rows.

| beta rule | what the alpha GRS opened | mend |
|---|---|---|
| R5 | A task group, highlight box or comment box id that is not a UUID | A UUID derived from it (R12); every reference that names the same text is rewritten (note) |
| IV-1 | A task, calendar, resource or assignment uid that an earlier row holds | A fresh uid above every uid in use; references keep the earlier row, as the alpha GRS found it (note) |
| IV-1 | A task group, highlight box or comment box id that an earlier row holds | A UUID derived from the list, the place and the id (R12); references keep the earlier row (note) |
| IV-1 | A second baseline row for one task | Dropped (DATA LOSS note) |
| IV-7 | No calendar | The built-in calendar the alpha GRS counted days by (Monday to Friday working) is written, and the project uses it (note) |
| IV-2 | `project.calendarUid` names no calendar | It names the calendar the alpha GRS counted days by: the base calendar of the lowest ordinal, else the built-in one (note) |
| IV-2 | A resource or base calendar uid names no calendar | Dropped (note) |
| IV-2 | A task group parent names no task group | The group stands at the top level, where the alpha GRS drew it (note) |
| IV-18 | A loop of task group parents | Cut at its first group in the file, which stands at the top level (note) |
| IV-5 | Task groups nested deeper than S-125 (5) | A deeper group moves up to level 5, under its ancestor there (note) |
| IV-2 | A task parent names no task | The task stands at the top level of the WBS (note) |
| IV-6 | A task with no member row, or whose row names no task group (the alpha GRS kept but did not draw it) | It goes into the task group of its nearest parent task that has one, else the first top-level task group, and is drawn (note) |
| IV-20 | No task group | One task group without a name is written and holds every task (note) |
| IV-2 | A dependency on a task the document does not hold (the alpha GRS drew no line) | Dropped (DATA LOSS note with successor and predecessor uids) |
| IV-2 | An assignment of a task or a resource the document does not hold | Dropped (DATA LOSS note with the assignment, task and resource uids) |
| IV-2 | A task group derived from a task the document does not hold | The reference is dropped (note) |
| IV-15 | A task's last included merge count exceeds the document merge count, or tasks have origins and the document count is 0 | The document count becomes at least 1 and each higher task count is set to the document count (note) |
| IV-9 | A task with a transparent fill and outline, or a highlight box with no seen fill and no frame (unseen in the alpha GRS) | The theme outline or frame is added (note) |
| IV-12 | Slopes longer, together, than the plan | Copied in days; the later step JCS-3 cuts the slopes in minutes, the start slope first (note, JCR-33) |
| IV-19 | A highlight box whose top task group is below its bottom one | The two are swapped, as alpha drew between them (note) |
| R3 | A date-time without seconds, with a space, with spaces around it, or a date alone | Read as the alpha GRS read it (R3) |
| IV-14 | A task date-time that is not a date-time (the alpha open deleted the task and its WBS subtree) | Only the value is dropped (DATA LOSS note); a missing planned end is filled as F2 fills it; the task and its subtree stay (option B, chosen by the BOSS-Coordinator on the PR 41 review) |
