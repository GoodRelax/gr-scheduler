# 名の辞書 —— 人の確かめを待つ語（レビューの土台）

> ⛔ 本書は生成物である。手で直さない。
> 名の辞書の唯一の正は `docs/spec/_source/glossary.json` である。本書はそれを `docs/spec/_source/glossary_json_to_md.py` が印字したものである。
> **作り直す**: `npm run gen`（この表だけなら `npm run glossary`）／ **ズレを検出する**: `npm run gen:check`。

拠り所（`basis`）の無い語を、レビューの区分ごとに並べる。全部の語は同じフォルダーの `glossary-terms.tsv` が持つ。

| 区分 | 語の数 |
| --- | ---: |
| 画面に出る語 | 2 |
| MCP の説明だけに出る語 | 0 |
| 外との約束の群にあり、凍結した契約で突き合わなかった語 | 15 |
| 仕様とコードの中だけの語 | 462 |
| 確かめ済み（拠り所あり） | 1305 |
| 計 | 1784 |

## 画面に出る語（2 語）

| # | キー | 英語の名 | 日本語の名 | 持ち主 | 群 | 意味（英語） |
| ---: | --- | --- | --- | --- | --- | --- |
| 1 | `mspdiImportLimitationsDialog` | MSPDI Import Limitations Dialog | MSPDI インポート制限事項ダイアログ |  | 画面の大きな区分 | The MSPDI Import Limitations Dialog: shows the fixed limitations of MSPDI import after GRS has read and checked an MSPDI file and before GRS asks how to import it. The MSPDI Import Limitations Dialog has the buttons OK and Cancel. |
| 2 | `mspdiExportLimitationsDialog` | MSPDI Export Limitations Dialog | MSPDI エクスポート制限事項ダイアログ |  | 画面の大きな区分 | The MSPDI Export Limitations Dialog: shows the fixed limitations of MSPDI export before GRS writes an MSPDI file. The MSPDI Export Limitations Dialog has the buttons OK and Cancel. |

## MCP の説明だけに出る語（0 語）

| # | キー | 英語の名 | 日本語の名 | 持ち主 | 群 | 意味（英語） |
| ---: | --- | --- | --- | --- | --- | --- |

## 外との約束の群にあり、凍結した契約で突き合わなかった語（15 語）

| # | キー | 英語の名 | 日本語の名 | 持ち主 | 群 | 意味（英語） |
| ---: | --- | --- | --- | --- | --- | --- |
| 1 | `openAsQuestion` | openAsQuestion | openAsQuestion | pendingQuestion | 受け渡す値の型 | The question that the Open As Dialog puts to the person: how to open the document that the AI handed over, by replace, merge or overlay as the baseline. |
| 2 | `reasonNoOpenedFile` | noOpenedFile | noOpenedFile | reason | 断りと理由 | The GRS page holds no file that GRS can read again. |
| 3 | `reasonUnsavedEditsExist` | unsavedEditsExist | unsavedEditsExist | reason | 断りと理由 | The GRS page holds unsaved edits, and canDiscardUnsavedEdits true was not given, or the document changed after the refusal that the caller asked the person about. |
| 4 | `reasonOpenedFileUnreadable` | openedFileUnreadable | openedFileUnreadable | reason | 断りと理由 | GRS could not read the whole file that the person opened: the file is gone, moved, empty, half written, or broken in some places. |
| 5 | `canDiscardUnsavedEdits` | canDiscardUnsavedEdits | canDiscardUnsavedEdits |  | 断りと理由 | Whether reopenFile may discard the unsaved edits on the GRS page; ask the person first. |
| 6 | `appliesMspdiBaseline` | appliesMspdiBaseline | appliesMspdiBaseline |  | 断りと理由 | Whether reopenFile also applies the Baseline from the MSPDI file; ask the person first. |
| 7 | `causeMspdiBaselineChoiceNeeded` | mspdiBaselineChoiceNeeded | mspdiBaselineChoiceNeeded | cause | 断りと理由 | The MSPDI file has a Baseline, so GRS needs the answer whether GRS also applies the Baseline from the MSPDI file. |
| 8 | `readTasksMatchingTaskCount` | matchingTaskCount | matchingTaskCount | readTasks | メンバ | The number of tasks that meet the conditions of readTasks, across all pages. |
| 9 | `readHowToConvertScheduleToGrsJson` | readHowToConvertScheduleToGrsJson | readHowToConvertScheduleToGrsJson |  | メンバ | Returns the instructions that have an AI turn a schedule made in another tool (an Excel workbook, PowerPoint slides, a PDF or an image) into GRS JSON: the English prompt that IC-115 copies, with a part before the prompt for an AI that reads the prompt through a tool and the steps for handing the GRS JSON over through GRS CLI or GRS Relay. GRS Relay and GRS CLI answer the member without a page and without a file. |
| 10 | `validateDocumentChecks` | checks | checks | validateDocument | メンバ | The results of validateDocument, one for each check: checkKind, hasRun, problemCount and problemTaskUids. |
| 11 | `validateDocumentCheckKind` | checkKind | checkKind | validateDocument | メンバ | The name of one check of validateDocument, such as actualDateAfterNow. |
| 12 | `validateDocumentHasRun` | hasRun | hasRun | validateDocument | メンバ | Whether GRS ran the check. false means that GRS could not run the check on the document. |
| 13 | `validateDocumentProblemCount` | problemCount | problemCount | validateDocument | メンバ | The number of problems that the check found. problemCount is null when hasRun is false, never 0. |
| 14 | `validateDocumentProblemTaskUids` | problemTaskUids | problemTaskUids | validateDocument | メンバ | The uids of the tasks with the problem, in ascending order. |
| 15 | `reopenFile` | reopenFile | reopenFile |  | メンバ | Reads again the file that the person opened on the GRS page, and replaces the document on the screen with the content of the file. |

## 仕様とコードの中だけの語（462 語）

| # | キー | 英語の名 | 日本語の名 | 持ち主 | 群 | 意味（英語） |
| ---: | --- | --- | --- | --- | --- | --- |
| 1 | `screenState` | ScreenState | ScreenState |  | そのほかの UI パーツ | ScreenState: a structure name for the type that holds the values of the screen that are not saved in the document; not shown on screen. |
| 2 | `armModeStateMachine` | armModeStateMachine | armModeStateMachine |  | 状態機械 | Whether a tool is armed on the palette, and which one. |
| 3 | `armModeStateMachineNotArmed` | notArmed | notArmed | armModeStateMachine | 状態機械 | No tool is armed; a drag selects. |
| 4 | `armModeStateMachineArmed` | armed | armed | armModeStateMachine | 状態機械 | A tool is armed; the next drag creates or links. |
| 5 | `armModeStateMachineTaskShapeArmed` | Task Shape | タスク形状 | armModeStateMachine | 状態機械 | A task shape is armed. |
| 6 | `armModeStateMachineMilestoneShapeArmed` | Milestone Shape | マイルストーン形状 | armModeStateMachine | 状態機械 | A milestone shape is armed. |
| 7 | `armModeStateMachineDependencyArmed` | Dependency Line | 依存線 | armModeStateMachine | 状態機械 | Drawing a dependency line is armed. |
| 8 | `armModeStateMachineHighlightBoxArmed` | Highlight Box | ハイライトボックス | armModeStateMachine | 状態機械 | Placing a Highlight Box is armed. |
| 9 | `armModeStateMachineParentTaskArmed` | Parent Task | 親タスク | armModeStateMachine | 状態機械 | Linking child tasks to a parent task is armed. |
| 10 | `paletteDisplayStateMachine` | paletteDisplayStateMachine | paletteDisplayStateMachine |  | 状態機械 | Whether the Command Palette is shown, and whether it is minimized. |
| 11 | `paletteDisplayStateMachineShown` | shown | shown | paletteDisplayStateMachine | 状態機械 | The palette is shown. |
| 12 | `paletteDisplayStateMachineExpanded` | expanded | expanded | paletteDisplayStateMachine | 状態機械 | The palette is shown in full. |
| 13 | `paletteDisplayStateMachineMinimized` | minimized | minimized | paletteDisplayStateMachine | 状態機械 | The palette is minimized to its grip. |
| 14 | `paletteDisplayStateMachineHidden` | hidden | hidden | paletteDisplayStateMachine | 状態機械 | The palette is hidden. |
| 15 | `milestoneListDisplayStateMachine` | milestoneListDisplayStateMachine | milestoneListDisplayStateMachine |  | 状態機械 | Whether the list of milestone shapes on the palette is open. |
| 16 | `milestoneListDisplayStateMachineClosed` | closed | closed | milestoneListDisplayStateMachine | 状態機械 | The list is folded. |
| 17 | `milestoneListDisplayStateMachineOpen` | open | open | milestoneListDisplayStateMachine | 状態機械 | The list is open. |
| 18 | `fullScreenModeStateMachine` | fullScreenModeStateMachine | fullScreenModeStateMachine |  | 状態機械 | Whether GRS is in full screen. |
| 19 | `fullScreenModeStateMachineNormal` | normal | normal | fullScreenModeStateMachine | 状態機械 | Not full screen. |
| 20 | `fullScreenModeStateMachineFull` | full | full | fullScreenModeStateMachine | 状態機械 | Full screen. |
| 21 | `dialogDisplayStateMachine` | dialogDisplayStateMachine | dialogDisplayStateMachine |  | 状態機械 | Whether a dialog is open, and which. |
| 22 | `dialogDisplayStateMachineClosed` | closed | closed | dialogDisplayStateMachine | 状態機械 | No dialog is open. |
| 23 | `dialogDisplayStateMachineOpen` | open | open | dialogDisplayStateMachine | 状態機械 | A dialog is open. |
| 24 | `watermarkDisplayStateMachine` | watermarkDisplayStateMachine | watermarkDisplayStateMachine |  | 状態機械 | Whether the watermark is shown. |
| 25 | `watermarkDisplayStateMachineShown` | shown | shown | watermarkDisplayStateMachine | 状態機械 | The watermark is shown. |
| 26 | `watermarkDisplayStateMachineHidden` | hidden | hidden | watermarkDisplayStateMachine | 状態機械 | The watermark is hidden after the password was given. |
| 27 | `propertiesPanelContentStateMachine` | propertiesPanelContentStateMachine | propertiesPanelContentStateMachine |  | 状態機械 | What the Properties Panel shows. |
| 28 | `propertiesPanelContentStateMachineHidden` | hidden | hidden | propertiesPanelContentStateMachine | 状態機械 | The panel is closed. |
| 29 | `propertiesPanelContentStateMachineSelectionDisplayed` | selectionDisplayed | selectionDisplayed | propertiesPanelContentStateMachine | 状態機械 | The panel shows the selection. |
| 30 | `propertiesPanelContentStateMachineDocumentSettingsDisplayed` | documentSettingsDisplayed | documentSettingsDisplayed | propertiesPanelContentStateMachine | 状態機械 | The panel shows the document settings. |
| 31 | `dualCursorModeStateMachine` | dualCursorModeStateMachine | dualCursorModeStateMachine |  | 状態機械 | Whether the Dual Cursor is being used, and which line is being placed. |
| 32 | `dualCursorModeStateMachineOff` | off | off | dualCursorModeStateMachine | 状態機械 | The Dual Cursor is off. |
| 33 | `dualCursorModeStateMachineOn` | on | on | dualCursorModeStateMachine | 状態機械 | The Dual Cursor is on. |
| 34 | `dualCursorModeStateMachinePlacingCursorA` | placingCursorA | placingCursorA | dualCursorModeStateMachine | 状態機械 | The first line is being placed. |
| 35 | `dualCursorModeStateMachinePlacingCursorB` | placingCursorB | placingCursorB | dualCursorModeStateMachine | 状態機械 | The second line is being placed. |
| 36 | `scaleMessageDisplayStateMachine` | scaleMessageDisplayStateMachine | scaleMessageDisplayStateMachine |  | 状態機械 | Whether the short message about the display scale is shown. |
| 37 | `scaleMessageDisplayStateMachineHidden` | hidden | hidden | scaleMessageDisplayStateMachine | 状態機械 | No scale message is shown. |
| 38 | `scaleMessageDisplayStateMachineShown` | shown | shown | scaleMessageDisplayStateMachine | 状態機械 | The scale message is shown for a while. |
| 39 | `tooltipDisplayStateMachine` | tooltipDisplayStateMachine | tooltipDisplayStateMachine |  | 状態機械 | Whether tooltips may appear. |
| 40 | `tooltipDisplayStateMachineAllowed` | allowed | allowed | tooltipDisplayStateMachine | 状態機械 | Tooltips may appear. |
| 41 | `tooltipDisplayStateMachineDismissed` | dismissed | dismissed | tooltipDisplayStateMachine | 状態機械 | Tooltips were dismissed and do not appear until allowed again. |
| 42 | `searchWindowDisplayStateMachine` | searchWindowDisplayStateMachine | searchWindowDisplayStateMachine |  | 状態機械 | Whether the Search Window is shown, and at what size. |
| 43 | `searchWindowDisplayStateMachineHidden` | hidden | hidden | searchWindowDisplayStateMachine | 状態機械 | The window is not shown. |
| 44 | `searchWindowDisplayStateMachineShown` | shown | shown | searchWindowDisplayStateMachine | 状態機械 | The window is shown. |
| 45 | `searchWindowDisplayStateMachineNormal` | normal | normal | searchWindowDisplayStateMachine | 状態機械 | The window has its normal size. |
| 46 | `searchWindowDisplayStateMachineMinimized` | minimized | minimized | searchWindowDisplayStateMachine | 状態機械 | The window is minimized. |
| 47 | `searchWindowDisplayStateMachineMaximized` | maximized | maximized | searchWindowDisplayStateMachine | 状態機械 | The window is maximized. |
| 48 | `helpDisplayStateMachine` | helpDisplayStateMachine | helpDisplayStateMachine |  | 状態機械 | Whether the Help Window is shown, and at what size. |
| 49 | `helpDisplayStateMachineHidden` | hidden | hidden | helpDisplayStateMachine | 状態機械 | The window is not shown. |
| 50 | `helpDisplayStateMachineShown` | shown | shown | helpDisplayStateMachine | 状態機械 | The window is shown. |
| 51 | `helpDisplayStateMachineNormal` | normal | normal | helpDisplayStateMachine | 状態機械 | The window has its normal size. |
| 52 | `helpDisplayStateMachineMinimized` | minimized | minimized | helpDisplayStateMachine | 状態機械 | The window is minimized. |
| 53 | `helpDisplayStateMachineMaximized` | maximized | maximized | helpDisplayStateMachine | 状態機械 | The window is maximized. |
| 54 | `landingMarkDisplayStateMachine` | landingMarkDisplayStateMachine | landingMarkDisplayStateMachine |  | 状態機械 | Whether the Jump Landing Marks are shown. |
| 55 | `landingMarkDisplayStateMachineHidden` | hidden | hidden | landingMarkDisplayStateMachine | 状態機械 | No landing mark is shown. |
| 56 | `landingMarkDisplayStateMachineShown` | shown | shown | landingMarkDisplayStateMachine | 状態機械 | The landing marks are shown until the next press. |
| 57 | `dropCueDisplayStateMachine` | dropCueDisplayStateMachine | dropCueDisplayStateMachine |  | 状態機械 | Whether the Drop Cue is shown. |
| 58 | `dropCueDisplayStateMachineHidden` | hidden | hidden | dropCueDisplayStateMachine | 状態機械 | No file is dragged over the window. |
| 59 | `dropCueDisplayStateMachineShown` | shown | shown | dropCueDisplayStateMachine | 状態機械 | A file is dragged over the window and the Drop Cue is shown. |
| 60 | `scheduleDataTimeZoneDraftStateMachine` | scheduleDataTimeZoneDraftStateMachine | scheduleDataTimeZoneDraftStateMachine |  | 状態機械 | Whether a new Schedule Data time zone has been drafted but not applied. |
| 61 | `scheduleDataTimeZoneDraftStateMachineUntouched` | untouched | untouched | scheduleDataTimeZoneDraftStateMachine | 状態機械 | Nothing is drafted. |
| 62 | `scheduleDataTimeZoneDraftStateMachineDrafted` | drafted | drafted | scheduleDataTimeZoneDraftStateMachine | 状態機械 | A time zone is drafted and waits to be applied. |
| 63 | `timeShiftDraftStateMachine` | timeShiftDraftStateMachine | timeShiftDraftStateMachine |  | 状態機械 | Whether an amount for the Time Shift has been entered. |
| 64 | `timeShiftDraftStateMachineEmpty` | empty | empty | timeShiftDraftStateMachine | 状態機械 | No amount is entered. |
| 65 | `timeShiftDraftStateMachineAmountHeld` | amountHeld | amountHeld | timeShiftDraftStateMachine | 状態機械 | An amount in minutes is held. |
| 66 | `wholeScheduleShiftDraftStateMachine` | wholeScheduleShiftDraftStateMachine | wholeScheduleShiftDraftStateMachine |  | 状態機械 | Whether a new start date for the whole schedule has been entered. |
| 67 | `wholeScheduleShiftDraftStateMachineEmpty` | empty | empty | wholeScheduleShiftDraftStateMachine | 状態機械 | No date is entered. |
| 68 | `wholeScheduleShiftDraftStateMachineDateHeld` | dateHeld | dateHeld | wholeScheduleShiftDraftStateMachine | 状態機械 | A new start date is held. |
| 69 | `calendarDraftStateMachine` | calendarDraftStateMachine | calendarDraftStateMachine |  | 状態機械 | Whether the Holiday Settings Window holds a draft not yet applied. |
| 70 | `calendarDraftStateMachineUntouched` | untouched | untouched | calendarDraftStateMachine | 状態機械 | Nothing is drafted. |
| 71 | `calendarDraftStateMachineDrafted` | drafted | drafted | calendarDraftStateMachine | 状態機械 | A draft of the calendar is held and waits to be applied. |
| 72 | `notificationDisplayStateMachine` | notificationDisplayStateMachine | notificationDisplayStateMachine |  | 状態機械 | Whether notifications are standing. |
| 73 | `notificationDisplayStateMachineHidden` | hidden | hidden | notificationDisplayStateMachine | 状態機械 | No notification stands. |
| 74 | `notificationDisplayStateMachineShown` | shown | shown | notificationDisplayStateMachine | 状態機械 | One or more notifications stand, oldest first. |
| 75 | `changeDeliveryStateMachine` | changeDeliveryStateMachine | changeDeliveryStateMachine |  | 状態機械 | Whether change notices are being delivered to watchers. |
| 76 | `changeDeliveryStateMachineIdle` | idle | idle | changeDeliveryStateMachine | 状態機械 | No notice is being delivered. |
| 77 | `changeDeliveryStateMachineDelivering` | delivering | delivering | changeDeliveryStateMachine | 状態機械 | Change notices are being delivered. |
| 78 | `pointerPressStateMachine` | pointerPressStateMachine | pointerPressStateMachine |  | 状態機械 | Whether the pointer is pressed, and whether the press changes the document or only the view. |
| 79 | `pointerPressStateMachineNotPressed` | notPressed | notPressed | pointerPressStateMachine | 状態機械 | The pointer is not pressed. |
| 80 | `pointerPressStateMachineChangingDocument` | changingDocument | changingDocument | pointerPressStateMachine | 状態機械 | A press is changing the document, such as a drag of a task. |
| 81 | `pointerPressStateMachineViewingDocument` | viewingDocument | viewingDocument | pointerPressStateMachine | 状態機械 | A press only changes the view, such as a scroll. |
| 82 | `taskGroupGrabStateMachine` | taskGroupGrabStateMachine | taskGroupGrabStateMachine |  | 状態機械 | Whether a task group is grabbed by its grip, and whether it is being carried. |
| 83 | `taskGroupGrabStateMachineNotGrabbed` | notGrabbed | notGrabbed | taskGroupGrabStateMachine | 状態機械 | No task group is grabbed. |
| 84 | `taskGroupGrabStateMachineGrabbed` | grabbed | grabbed | taskGroupGrabStateMachine | 状態機械 | A task group is grabbed. |
| 85 | `taskGroupGrabStateMachineGrabPressed` | grabPressed | grabPressed | taskGroupGrabStateMachine | 状態機械 | The grip is pressed but has not moved yet. |
| 86 | `taskGroupGrabStateMachineCarrying` | carrying | carrying | taskGroupGrabStateMachine | 状態機械 | The task group is being carried. |
| 87 | `fileOperationStateMachine` | fileOperationStateMachine | fileOperationStateMachine |  | 状態機械 | Where a file operation stands: reading, asking, importing or writing. |
| 88 | `fileOperationStateMachineIdle` | idle | idle | fileOperationStateMachine | 状態機械 | No file operation runs. |
| 89 | `fileOperationStateMachineReadingDocumentFile` | readingDocumentFile | readingDocumentFile | fileOperationStateMachine | 状態機械 | A document file is being read. |
| 90 | `fileOperationStateMachineAwaitingOpenChoice` | awaitingOpenChoice | awaitingOpenChoice | fileOperationStateMachine | 状態機械 | Waiting for the person to choose how to open the file. |
| 91 | `fileOperationStateMachineAwaitingDiscardAnswer` | awaitingDiscardAnswer | awaitingDiscardAnswer | fileOperationStateMachine | 状態機械 | Waiting for the person to answer whether to discard the current document. |
| 92 | `fileOperationStateMachineImportingDocument` | importingDocument | importingDocument | fileOperationStateMachine | 状態機械 | The document read is being imported. |
| 93 | `fileOperationStateMachineAwaitingMergeMapping` | awaitingMergeMapping | awaitingMergeMapping | fileOperationStateMachine | 状態機械 | Waiting for the person to decide the duplicated tasks of a merge in the Difference Review Dialog. |
| 94 | `fileOperationStateMachineWritingDocumentFile` | writingDocumentFile | writingDocumentFile | fileOperationStateMachine | 状態機械 | A document file is being written. |
| 95 | `confirmationStateMachine` | confirmationStateMachine | confirmationStateMachine |  | 状態機械 | Whether a confirmation question is being asked. |
| 96 | `confirmationStateMachineNotAsked` | notAsked | notAsked | confirmationStateMachine | 状態機械 | No question is asked. |
| 97 | `confirmationStateMachineQuestionAsked` | questionAsked | questionAsked | confirmationStateMachine | 状態機械 | A question is asked and waits for the answer. |
| 98 | `unsavedEditsStateMachine` | unsavedEditsStateMachine | unsavedEditsStateMachine |  | 状態機械 | Whether the document has edits that are not saved. |
| 99 | `unsavedEditsStateMachineNothingUnsaved` | nothingUnsaved | nothingUnsaved | unsavedEditsStateMachine | 状態機械 | Everything is saved. |
| 100 | `unsavedEditsStateMachineEditsUnsaved` | editsUnsaved | editsUnsaved | unsavedEditsStateMachine | 状態機械 | Some edits are not saved. |
| 101 | `createdTaskNamingStateMachine` | createdTaskNamingStateMachine | createdTaskNamingStateMachine |  | 状態機械 | Whether a person is naming a task just created. |
| 102 | `createdTaskNamingStateMachineIdle` | idle | idle | createdTaskNamingStateMachine | 状態機械 | No task is being named. |
| 103 | `createdTaskNamingStateMachineNamingCreatedTask` | namingCreatedTask | namingCreatedTask | createdTaskNamingStateMachine | 状態機械 | The new task is being named in place. |
| 104 | `createdTaskNamingStateMachineCreatedNameEnded` | createdNameEnded | createdNameEnded | createdTaskNamingStateMachine | 状態機械 | Naming of the new task has just ended. |
| 105 | `fieldEditStateMachine` | fieldEditStateMachine | fieldEditStateMachine |  | 状態機械 | Whether a field is being edited in place. |
| 106 | `fieldEditStateMachineIdle` | idle | idle | fieldEditStateMachine | 状態機械 | No field is being edited. |
| 107 | `fieldEditStateMachineFieldFocusWanted` | fieldFocusWanted | fieldFocusWanted | fieldEditStateMachine | 状態機械 | A field is about to take the focus. |
| 108 | `fieldEditStateMachineEditingField` | editingField | editingField | fieldEditStateMachine | 状態機械 | A field is being edited and is not confirmed yet. |
| 109 | `selectionStateMachine` | selectionStateMachine | selectionStateMachine |  | 状態機械 | Whether anything is selected. |
| 110 | `selectionStateMachineNothingSelected` | nothingSelected | nothingSelected | selectionStateMachine | 状態機械 | Nothing is selected. |
| 111 | `selectionStateMachineObjectsSelected` | objectsSelected | objectsSelected | selectionStateMachine | 状態機械 | One or more things are selected, in the order they were selected. |
| 112 | `interactionRecordingStateMachine` | interactionRecordingStateMachine | interactionRecordingStateMachine |  | 状態機械 | Whether pointer input and drawing are being recorded for debugging. |
| 113 | `interactionRecordingStateMachineNotRecording` | notRecording | notRecording | interactionRecordingStateMachine | 状態機械 | Nothing is being recorded. |
| 114 | `interactionRecordingStateMachineRecordingInteractions` | recordingInteractions | recordingInteractions | interactionRecordingStateMachine | 状態機械 | Pointer input and drawing are being recorded. |
| 115 | `agentApiEnablingStateMachine` | agentApiEnablingStateMachine | agentApiEnablingStateMachine |  | 状態機械 | Whether the Agent API is turned on. |
| 116 | `agentApiEnablingStateMachineDisabled` | disabled | disabled | agentApiEnablingStateMachine | 状態機械 | The Agent API is off. |
| 117 | `agentApiEnablingStateMachineEnabled` | enabled | enabled | agentApiEnablingStateMachine | 状態機械 | The Agent API is on. |
| 118 | `treeStateMachine` | treeStateMachine | treeStateMachine |  | 状態機械 | The state machine of the tree state of each task group; its states are the values of treeState. |
| 119 | `pxPerDayAt1x` | pxPerDayAt1x | pxPerDayAt1x |  | タイムルーラー | The width of one day in pixels at horizontal zoom 1, the base of the time axis. |
| 120 | `rulerLabelGapPx` | rulerLabelGapPx | rulerLabelGapPx |  | タイムルーラー | The horizontal gap between two labels of the Time Ruler. |
| 121 | `rulerLabelPadPx` | rulerLabelPadPx | rulerLabelPadPx |  | タイムルーラー | The vertical space between a grid line and a label of the Time Ruler. |
| 122 | `rulerLabelBottomPadPx` | rulerLabelBottomPadPx | rulerLabelBottomPadPx |  | タイムルーラー | The vertical space under a label of the Time Ruler. |
| 123 | `basePlanHeightPx` | basePlanHeightPx | basePlanHeightPx |  | 縦の寸法 | The height of a Plan Bar at vertical zoom 1. |
| 124 | `actualOfPlan` | actualOfPlan | actualOfPlan |  | 縦の寸法 | The height of the Actual Bar as a ratio to the Plan Bar. |
| 125 | `actualMinPx` | actualMinPx | actualMinPx |  | 縦の寸法 | The lowest height of an Actual Bar. |
| 126 | `fontOfActual` | fontOfActual | fontOfActual |  | 縦の寸法 | The text size as a ratio to the Actual Bar height. |
| 127 | `fontMinPx` | fontMinPx | fontMinPx |  | 縦の寸法 | The smallest text size. |
| 128 | `thinFontScale` | thinFontScale | thinFontScale |  | 縦の寸法 | The text size factor for the thin line shapes. |
| 129 | `actualGapPx` | actualGapPx | actualGapPx |  | 縦の寸法 | The gap from the plan to the actual when the actual is drawn below the plan. |
| 130 | `stackGapPx` | stackGapPx | stackGapPx |  | 縦の寸法 | The gap between two Stack Tiers. |
| 131 | `taskGroupGapPx` | taskGroupGapPx | taskGroupGapPx |  | 縦の寸法 | The gap between two task groups. |
| 132 | `shapeHeightOf` | shapeHeightOf | shapeHeightOf |  | 縦の寸法 | The height of each shape as a ratio to the height of a Plan Bar, looked up by the shape name. |
| 133 | `shapeHeightOfRectangle` | rectangle | rectangle | shapeHeightOf | 縦の寸法 | The height ratio of the rectangle shape. |
| 134 | `shapeHeightOfChevron` | chevron | chevron | shapeHeightOf | 縦の寸法 | The height ratio of the chevron shape. |
| 135 | `shapeHeightOfArrow` | arrow | arrow | shapeHeightOf | 縦の寸法 | The height ratio of the arrow shape. |
| 136 | `shapeHeightOfDumbbell` | dumbbell | dumbbell | shapeHeightOf | 縦の寸法 | The height ratio of the dumbbell shape. |
| 137 | `shapeHeightOfMilestone` | milestone | milestone | shapeHeightOf | 縦の寸法 | The height ratio of the milestone shape. |
| 138 | `dependencyWidthPx` | dependencyWidthPx | dependencyWidthPx |  | 依存線 | The thickness of a Dependency Line. |
| 139 | `dependencyArrowLengthPx` | dependencyArrowLengthPx | dependencyArrowLengthPx |  | 依存線 | The length of the arrow triangle of a Dependency Line. |
| 140 | `dependencyLeadOutPx` | dependencyLeadOutPx | dependencyLeadOutPx |  | 依存線 | The straight run of a Dependency Line as it leaves the predecessor. |
| 141 | `dependencyLeadInPx` | dependencyLeadInPx | dependencyLeadInPx |  | 依存線 | The straight run of a Dependency Line as it enters the successor. |
| 142 | `dependencyArrowWidthPx` | dependencyArrowWidthPx | dependencyArrowWidthPx |  | 依存線 | The base width of the arrow triangle of a Dependency Line. |
| 143 | `dependencyLagDefault` | dependencyLagDefault | dependencyLagDefault |  | 依存線 | The lag put on a dependency when it is made. |
| 144 | `markerSizePx` | markerSizePx | markerSizePx |  | 進捗マーク | The diameter of the Progress Mark. |
| 145 | `markerStrokePx` | markerStrokePx | markerStrokePx |  | 進捗マーク | The line thickness of the circle of the Progress Mark. |
| 146 | `resumeScaleUndecided` | resumeScaleUndecided | resumeScaleUndecided |  | 進捗マーク | The shrink factor of the Resume Mark when the resume date is not decided. |
| 147 | `resumeArmOfMarker` | resumeArmOfMarker | resumeArmOfMarker |  | 進捗マーク | The arm length of the Resume Mark as a ratio to the Progress Mark. |
| 148 | `resumeHeadOfMarker` | resumeHeadOfMarker | resumeHeadOfMarker |  | 進捗マーク | The arrowhead of the Resume Mark as a ratio to the Progress Mark. |
| 149 | `resumeDashOnPx` | resumeDashOnPx | resumeDashOnPx |  | 進捗マーク | The drawn part of the dash pattern of the Resume Dash Line. |
| 150 | `resumeDashOffPx` | resumeDashOffPx | resumeDashOffPx |  | 進捗マーク | The gap part of the dash pattern of the Resume Dash Line. |
| 151 | `resumeOpacityUndecided` | resumeOpacityUndecided | resumeOpacityUndecided |  | 進捗マーク | The opacity of the Resume Mark when the resume date is not decided. |
| 152 | `resumeDashWidthPx` | resumeDashWidthPx | resumeDashWidthPx |  | 進捗マーク | The thickness of the Resume Dash Line. |
| 153 | `halfWidthCharWidthOfFont` | halfWidthCharWidthOfFont | halfWidthCharWidthOfFont |  | ラベル | The factor that estimates the width of a label from its text. |
| 154 | `labelPadPx` | labelPadPx | labelPadPx |  | ラベル | The gap between the start of a task and its name. |
| 155 | `labelGapPx` | labelGapPx | labelGapPx |  | ラベル | The gap between a task name and the Progress Mark. |
| 156 | `milestoneNameMarkerGapPx` | milestoneNameMarkerGapPx | milestoneNameMarkerGapPx |  | ラベル | The gap between a milestone name and its mark. |
| 157 | `assigneeLabelGapPx` | assigneeLabelGapPx | assigneeLabelGapPx |  | ラベル | The gap separates the task start from the assignee and Actual to Planned Duration labels. |
| 158 | `progressMarkerEdgeGapPx` | progressMarkerEdgeGapPx | progressMarkerEdgeGapPx |  | ラベル | The gap between the end of a bar and the Progress Mark. |
| 159 | `labelTextBaselineShift` | labelTextBaselineShift | labelTextBaselineShift |  | ラベル | The correction of the text baseline of labels (the line letters sit on, not the earlier plan). |
| 160 | `labelHaloOfFont` | labelHaloOfFont | labelHaloOfFont |  | ラベル | The thickness of the halo around label text as a ratio to the text size. |
| 161 | `truncateWidthInHalfWidthChars` | truncateWidthInHalfWidthChars | truncateWidthInHalfWidthChars |  | ラベル | The width at which a label is cut, counted in half-width characters. |
| 162 | `taskGroupTitleFontPx` | taskGroupTitleFontPx | taskGroupTitleFontPx |  | ラベル | The text size of a task group name. |
| 163 | `taskGroupTitleIndentPx` | taskGroupTitleIndentPx | taskGroupTitleIndentPx |  | ラベル | The indent of a task group name for each level of task group depth. |
| 164 | `taskGroupTitleTopScale` | taskGroupTitleTopScale | taskGroupTitleTopScale |  | ラベル | The text size factor of the names of top-level task groups. |
| 165 | `fontSizeStepSizesPx` | fontSizeStepSizesPx | fontSizeStepSizesPx |  | ラベル | The text size in pixels of each text size step (S, M, L). |
| 166 | `fontSizeStepSizesPxS` | S | S | fontSizeStepSizesPx | ラベル | The text size of the S step. |
| 167 | `fontSizeStepSizesPxM` | M | M | fontSizeStepSizesPx | ラベル | The text size of the M step. |
| 168 | `fontSizeStepSizesPxL` | L | L | fontSizeStepSizesPx | ラベル | The text size of the L step. |
| 169 | `planStrokePx` | planStrokePx | planStrokePx |  | 形の細部 | The outline of the plan. |
| 170 | `chevronNotchOfHeight` | chevronNotchOfHeight | chevronNotchOfHeight |  | 形の細部 | The notch of a chevron as a ratio to its height. |
| 171 | `chevronNotchOfWidth` | chevronNotchOfWidth | chevronNotchOfWidth |  | 形の細部 | The notch of a chevron as a ratio to its width. |
| 172 | `arrowHeadOfSpan` | arrowHeadOfSpan | arrowHeadOfSpan |  | 形の細部 | The largest arrowhead of an arrow shape as a ratio to its whole length. |
| 173 | `thinStrokeWidthPx` | thinStrokeWidthPx | thinStrokeWidthPx |  | 形の細部 | The thickness of the thin line shapes. |
| 174 | `thinArrowHeadLengthPx` | thinArrowHeadLengthPx | thinArrowHeadLengthPx |  | 形の細部 | The length of the arrowhead of a thin line shape. |
| 175 | `thinArrowHeadHeightPx` | thinArrowHeadHeightPx | thinArrowHeadHeightPx |  | 形の細部 | The height of the arrowhead of a thin line shape. |
| 176 | `spanDotSizePx` | spanDotSizePx | spanDotSizePx |  | 形の細部 | The diameter of the dots of an endpoint span. |
| 177 | `starInnerOfOuter` | starInnerOfOuter | starInnerOfOuter |  | 形の細部 | The inner radius of the star mark as a ratio to its outer radius. |
| 178 | `minShapeWidthPx` | minShapeWidthPx | minShapeWidthPx |  | 形の細部 | The smallest width a shape keeps even when its span is zero. |
| 179 | `progressLineWidthPx` | progressLineWidthPx | progressLineWidthPx |  | イナズマ線 | The thickness of the Progress Line. |
| 180 | `progressLineOverhangPx` | progressLineOverhangPx | progressLineOverhangPx |  | イナズマ線 | How far the Progress Line sticks out above and below. |
| 181 | `rulerTierPxPerDayMonth` | rulerTierPxPerDayMonth | rulerTierPxPerDayMonth |  | 詳細度 | The pixels per day at which the Time Ruler goes from years to years and months. |
| 182 | `rulerTierPxPerDayWeek` | rulerTierPxPerDayWeek | rulerTierPxPerDayWeek |  | 詳細度 | The pixels per day at which the Time Ruler goes from years and months to years, months and weeks. |
| 183 | `rulerTierPxPerDayDay` | rulerTierPxPerDayDay | rulerTierPxPerDayDay |  | 詳細度 | The pixels per day at which the Time Ruler goes on to days and weekdays. |
| 184 | `groupLevelOfDetailBase` | groupLevelOfDetailBase | groupLevelOfDetailBase |  | 詳細度 | The first term of the Group Level of Detail. |
| 185 | `groupLevelOfDetailRatio` | groupLevelOfDetailRatio | groupLevelOfDetailRatio |  | 詳細度 | The common ratio of the Group Level of Detail. |
| 186 | `stackSafetyCap` | stackSafetyCap | stackSafetyCap |  | 詳細度 | The safety limit on the number of Stack Tiers in one task group; when reached, stacking stops and says so. |
| 187 | `themePreference` | themePreference | themePreference |  | テーマとズーム | The light or dark theme the reader chooses; dark mode is the common name of its dark value. Not saved in the document. |
| 188 | `zoomStep` | zoomStep | zoomStep |  | テーマとズーム | The zoom factor of one wheel notch. Not saved in the document. |
| 189 | `zoomMin` | zoomMin | zoomMin |  | テーマとズーム | The lower limit of the zoom. Not saved in the document. |
| 190 | `zoomMax` | zoomMax | zoomMax |  | テーマとズーム | The upper limit of the horizontal zoom ratio. Not saved in the document. |
| 191 | `canvasPaddingPx` | canvasPaddingPx | canvasPaddingPx |  | テーマとズーム | The margin of the drawing area. |
| 192 | `propertiesPanelWidthPx` | propertiesPanelWidthPx | propertiesPanelWidthPx |  | 画面の値 | The width of the Properties Panel. Not saved in the document. |
| 193 | `pinnedTaskGroupMax` | pinnedTaskGroupMax | pinnedTaskGroupMax |  | 画面の値 | The largest number of pinned task groups. |
| 194 | `screenValuesDualCursor` | dualCursor | dualCursor | ScreenValues | 画面の値 | The two lines of the Dual Cursor. Not saved in the document. |
| 195 | `guideCursorMode` | guideCursorMode | guideCursorMode |  | 画面の値 | Which Guide Cursor is on: none, crosshair or a single vertical line. Not saved in the document. |
| 196 | `screenLanguage` | screenLanguage | screenLanguage |  | 画面の値 | The language of the screen, ja or en. Not saved in the document. |
| 197 | `helpLanguage` | helpLanguage | helpLanguage |  | 画面の値 | The language of the help, ja or en. Not saved in the document. |
| 198 | `exportCanvasSizePx` | exportCanvasSizePx | exportCanvasSizePx |  | 出力と上限 | The size of the SVG and PNG pictures that are exported. |
| 199 | `exportCanvasHeightCapPx` | exportCanvasHeightCapPx | exportCanvasHeightCapPx |  | 出力と上限 | The largest height of an exported picture. |
| 200 | `importMaxBytes` | importMaxBytes | importMaxBytes |  | 出力と上限 | The largest file that can be imported. |
| 201 | `importMaxItems` | importMaxItems | importMaxItems |  | 出力と上限 | The largest number of tasks that can be imported. |
| 202 | `importMaxDepth` | importMaxDepth | importMaxDepth |  | 出力と上限 | The deepest nesting of parent tasks that can be imported. |
| 203 | `importMinDate` | importMinDate | importMinDate |  | 出力と上限 | The earliest date that is accepted. |
| 204 | `importMaxDate` | importMaxDate | importMaxDate |  | 出力と上限 | The latest date that is accepted. |
| 205 | `keptUnknownElementMaxDepth` | keptUnknownElementMaxDepth | keptUnknownElementMaxDepth |  | 出力と上限 | The deepest nesting of pass-through elements that is kept. |
| 206 | `maxGroupDepth` | maxGroupDepth | maxGroupDepth |  | 出力と上限 | The deepest task group nesting. |
| 207 | `planActualGuideWeight` | planActualGuideWeight | planActualGuideWeight |  | そのほかの描く値 | The thickness of the Plan-Actual Guide Line. |
| 208 | `planActualGuidePattern` | planActualGuidePattern | planActualGuidePattern |  | そのほかの描く値 | The dash pattern of the Plan-Actual Guide Line. |
| 209 | `planActualGuideColor` | planActualGuideColor | planActualGuideColor |  | そのほかの描く値 | The color of the Plan-Actual Guide Line. |
| 210 | `slopeHandleHalfPx` | slopeHandleHalfPx | slopeHandleHalfPx |  | そのほかの描く値 | Half the side of the Slope Handle in pixels. |
| 211 | `slopeHandleStrokePx` | slopeHandleStrokePx | slopeHandleStrokePx |  | そのほかの描く値 | The frame thickness of the Slope Handle in pixels. |
| 212 | `appHeaderMaxHeightPx` | appHeaderMaxHeightPx | appHeaderMaxHeightPx |  | そのほかの描く値 | The largest height of the App Header. |
| 213 | `watermarkOpacity` | watermarkOpacity | watermarkOpacity |  | そのほかの描く値 | The opacity of the watermark. |
| 214 | `iconHintDelayMs` | iconHintDelayMs | iconHintDelayMs |  | そのほかの描く値 | How long the pointer rests on an icon before its explanation appears, in milliseconds. |
| 215 | `actualInitialWorkingDays` | actualInitialWorkingDays | actualInitialWorkingDays |  | そのほかの描く値 | The length of the actual made when the Actual Dummy is grabbed. |
| 216 | `milestoneActualWorkingDays` | milestoneActualWorkingDays | milestoneActualWorkingDays |  | そのほかの描く値 | The length of the actual of a milestone. |
| 217 | `dummyOpacity` | dummyOpacity | dummyOpacity |  | そのほかの描く値 | The opacity of the Actual Dummy. |
| 218 | `commentBoxPadPx` | commentBoxPadPx | commentBoxPadPx |  | そのほかの描く値 | The inner margin of the body box of a Comment Box. |
| 219 | `commentBoxWrapWidthInHalfWidthChars` | commentBoxWrapWidthInHalfWidthChars | commentBoxWrapWidthInHalfWidthChars |  | そのほかの描く値 | The number of units after which the text of a Comment Box wraps. |
| 220 | `documentDifferencesAddedTasks` | addedTasks | addedTasks | readDocumentDifferences | メンバ | The tasks that only the later document holds. readDocumentDifferences and the dry run of GRS CLI return addedTasks. |
| 221 | `documentDifferencesDeletedTasks` | deletedTasks | deletedTasks | readDocumentDifferences | メンバ | The tasks that only the earlier document holds. |
| 222 | `documentDifferencesChangedTasks` | changedTasks | changedTasks | readDocumentDifferences | メンバ | One entry for each changed field of a task: taskUid, field, the earlier value (before) and the later value (after). For the resources assigned to a task, field is resourceNames. |
| 223 | `documentDifferencesAddedDependencies` | addedDependencies | addedDependencies | readDocumentDifferences | メンバ | The dependencies that only the later document holds, named by predecessorUid, successorUid and type. |
| 224 | `documentDifferencesDeletedDependencies` | deletedDependencies | deletedDependencies | readDocumentDifferences | メンバ | The dependencies that only the earlier document holds. The dependencies of a deleted task are in deletedDependencies too. |
| 225 | `documentDifferencesChangedDependencies` | changedDependencies | changedDependencies | readDocumentDifferences | メンバ | One entry for each changed field of a dependency, with field, before and after. |
| 226 | `documentDifferencesChangedProjectFields` | changedProjectFields | changedProjectFields | readDocumentDifferences | メンバ | One entry for each changed field of the project, such as statusDate, with field, before and after. |
| 227 | `grsCliDryRun` | dryRun | dryRun | GrsCli | メンバ | The GRS CLI option that runs an edit and validates the result without writing the file. The answer lists the differences that the write would make. |
| 228 | `grsCliChangedTasksOnOpen` | changedTasksOnOpen | changedTasksOnOpen | GrsCli | メンバ | The task fields that GRS changed while GRS CLI opened the file, such as a conversion of an older file or a recount of percentComplete. The dry run of GRS CLI returns changedTasksOnOpen. |
| 229 | `grsCliChangedParts` | changedParts | changedParts | GrsCli | メンバ | The parts of the file that a write of GRS CLI changes, such as documentSettings, changeLogEntries and scheduleData.project. The write and the dry run of GRS CLI return changedParts. |
| 230 | `grsApp` | grsApp | grsApp |  | 配るもの | The GRS app: the one .html file (dist/index.html) that holds the whole application and runs in a browser with no server and no installation. |
| 231 | `grsRelay` | GRS Relay | GRS Relay |  | 配るもの | GRS Relay: the relay a person who uses MCP adds (grs-relay.mcpb, an MCP bundle that runs grs-relay.mjs). It listens only on 127.0.0.1 on the person's computer, serves the GRS page and carries the AI's tool calls to the Agent API of that page. A person who does not use MCP needs only the .html file. |
| 232 | `grsRelayBundle` | grsRelayBundle | grsRelayBundle |  | 配るもの | grs-relay.mcpb: the MCP bundle file a person installs in an MCP application; it needs no separate installation of its own. Claude Desktop shows grs-relay.mcpb as an extension. |
| 233 | `grsRelayScript` | grsRelayScript | grsRelayScript |  | 配るもの | grs-relay.mjs: the relay program inside the bundle. |
| 234 | `grsRelayBuiltAt` | grsRelayBuiltAt | grsRelayBuiltAt |  | 配るもの | The version of GRS Relay: the time of the last commit that changed its contents, kept in the tools' artifact version file and written into the bundle. |
| 235 | `serverSyncDemo` | serverSyncDemo | serverSyncDemo |  | 配るもの | The server sync demo: a zip file (grs-server-sync-demo.zip) that shows GRS working together with a server. |
| 236 | `serverSyncDemoBuiltAt` | serverSyncDemoBuiltAt | serverSyncDemoBuiltAt |  | 配るもの | The version of the server sync demo: the time of the last commit that changed its contents. |
| 237 | `releaseTag` | releaseTag | releaseTag |  | 配るもの | A release tag: the stage (Alpha, Beta or Release) and the build time of what is released, such as Alpha-20261019T022508Z. |
| 238 | `documentModel` | DocumentModel | DocumentModel |  | entity の層 | The document and its invariants, and the values that are not saved (edit history, selection, screen values), all as immutable values. (src/entity/document-model) |
| 239 | `calendarDay` | CalendarDay | CalendarDay |  | entity の層 | A calendar day as year, month and day, without a time. |
| 240 | `dateTimeSide` | DateTimeSide | DateTimeSide |  | entity の層 | Which side of a span a date-time is on: start or finish. |
| 241 | `daySpanTooWide` | DaySpanTooWide | DaySpanTooWide |  | entity の層 | The error raised when a span of days is wider than the accepted range of dates. |
| 242 | `documentType` | Document | Document |  | entity の層 | The code type of the Schedule Document: the schema version, the Schedule Data, the document settings, the document stamp and the change log. |
| 243 | `documentSettingsType` | DocumentSettings | DocumentSettings |  | entity の層 | The code type of the document settings. |
| 244 | `drawnSettings` | DrawnSettings | DrawnSettings |  | entity の層 | The document settings joined with the built-in setting constants, as the drawing reads them. |
| 245 | `dualCursorSide` | DualCursorSide | DualCursorSide |  | entity の層 | Which line of the Dual Cursor: the first or the second. |
| 246 | `editHistoryType` | EditHistory | EditHistory |  | entity の層 | The code type of the edit history: the steps done and the steps undone. |
| 247 | `escapeTargetType` | EscapeTarget | EscapeTarget |  | entity の層 | What the Esc key closes or cancels next: a notification, a text entry, a question, a dialog, a gesture, a window, the Properties Panel, the armed tool, the selection, the Dual Cursor, a tooltip or full screen. |
| 248 | `historyLimits` | HistoryLimits | HistoryLimits |  | entity の層 | The limits of the edit history: the most steps and the largest total size. |
| 249 | `instantOnSideType` | ReadInstantOnSide | ReadInstantOnSide |  | entity の層 | A reader that turns a stored date-time text into an instant, on the start side or the finish side. |
| 250 | `itemRef` | ItemRef | ItemRef |  | entity の層 | A reference to one selectable item: a task, a dependency, a Highlight Box or a Comment Box. |
| 251 | `noWorkingDayReached` | NoWorkingDayReached | NoWorkingDayReached |  | entity の層 | The error raised when a calendar has no working day inside the accepted range of dates. |
| 252 | `parentTaskResolution` | ParentTaskResolution | ParentTaskResolution |  | entity の層 | How the parent of a task was found: stated in the WBS, or derived. |
| 253 | `rememberedActual` | RememberedActual | RememberedActual |  | entity の層 | ScreenState remembers actualStart and either actualStop or actualFinish for restoration. |
| 254 | `scheduleType` | Schedule | Schedule |  | entity の層 | The code type of the Schedule Data. |
| 255 | `windowName` | WindowName | WindowName |  | entity の層 | The name of a Tool Window that a person can close: the three table windows and the help. |
| 256 | `workingCalendar` | WorkingCalendar | WorkingCalendar |  | entity の層 | The calendar GRS counts working days with: the calendar, its weekdays, its exceptions and the week start. |
| 257 | `actualInstantsOf` | actualInstantsOf | actualInstantsOf |  | entity の層 | The start and end instants of the actual of a task, on the working calendar. |
| 258 | `actualLastDay` | actualLastDay | actualLastDay |  | entity の層 | The last day of the actual of a task. |
| 259 | `actualLengthOf` | actualLengthOf | actualLengthOf |  | entity の層 | The length in working days of an actual, from its start to its last day. |
| 260 | `actualMinutesOf` | actualMinutesOf | actualMinutesOf |  | entity の層 | The working minutes between two instants, on the working calendar. |
| 261 | `blankTaskStyle` | blankTaskStyle | blankTaskStyle |  | entity の層 | The drawing style a task gets when nobody has chosen its shape or color. |
| 262 | `calendarDaysBetween` | calendarDaysBetween | calendarDaysBetween |  | entity の層 | The number of calendar days from one day to another. |
| 263 | `compareDays` | compareDays | compareDays |  | entity の層 | Compares two calendar days, for sorting. |
| 264 | `customColorOf` | customColorOf | customColorOf |  | entity の層 | Reads a stored custom color into its light and dark sides. |
| 265 | `customColorForThemeOf` | customColorForThemeOf | customColorForThemeOf |  | entity の層 | The light or the dark side of a custom color. |
| 266 | `dataWallOfViewWall` | dataWallOfViewWall | dataWallOfViewWall |  | entity の層 | Turns a wall-clock minute in the view time zone into the wall-clock minute of the Schedule Data time zone. |
| 267 | `dayOf` | dayOf | dayOf |  | entity の層 | Reads the calendar day from a date or date-time text. |
| 268 | `dayOfInstant` | dayOfInstant | dayOfInstant |  | entity の層 | The calendar day an instant falls on. |
| 269 | `delayFixCommands` | delayFixCommands | delayFixCommands |  | entity の層 | The document commands that carry out the given fix proposal rows. |
| 270 | `delayFixProposalRows` | delayFixProposalRows | delayFixProposalRows |  | entity の層 | The fix proposal rows as the report window lists them. |
| 271 | `diagnoseDelay` | diagnoseDelay | diagnoseDelay |  | entity の層 | Runs the Delay Diagnosis on a document and returns the report. |
| 272 | `earliestPlanStartDayOf` | earliestPlanStartDayOf | earliestPlanStartDayOf |  | entity の層 | The earliest planned start day among the given tasks. |
| 273 | `emptyHistory` | emptyHistory | emptyHistory |  | entity の層 | An edit history with no steps. |
| 274 | `emptySelection` | emptySelection | emptySelection |  | entity の層 | A selection with nothing in it. |
| 275 | `escapeTarget` | escapeTarget | escapeTarget |  | entity の層 | Decides what the Esc key acts on next, from the state of the screen. |
| 276 | `instantAfterWorkingMinutes` | instantAfterWorkingMinutes | instantAfterWorkingMinutes |  | entity の層 | The instant reached after a number of working minutes from a start, on the working calendar. |
| 277 | `instantOf` | instantOf | instantOf |  | entity の層 | Reads an instant from a date-time text. |
| 278 | `instantOnSide` | instantOnSide | instantOnSide |  | entity の層 | Reads an instant from a date or date-time text, giving a date without a time the default time of the start or the finish side. |
| 279 | `instantOnSideReader` | instantOnSideReader | instantOnSideReader |  | entity の層 | Makes a reader that turns texts into instants on a side, for one pass over a calendar or the Schedule Data. |
| 280 | `isNonRecurringException` | isNonRecurringException | isNonRecurringException |  | entity の層 | Whether an exception happens only once, so that GRS counts it. |
| 281 | `isRecommendedDelayFix` | isRecommendedDelayFix | isRecommendedDelayFix |  | entity の層 | Whether a fix proposal row is recommended: it has one way to fix and nothing in the way. |
| 282 | `isSameDay` | isSameDay | isSameDay |  | entity の層 | Whether two date texts fall on the same day. |
| 283 | `isSameWorkingTimeSet` | isSameWorkingTimeSet | isSameWorkingTimeSet |  | entity の層 | Whether two sets of working times are the same. |
| 284 | `isNonDaylightTimeZoneKey` | isNonDaylightTimeZoneKey | isNonDaylightTimeZoneKey |  | entity の層 | Whether a value names a standard-time zone, which alone may be the Schedule Data time zone. |
| 285 | `lastDayForLength` | lastDayForLength | lastDayForLength |  | entity の層 | The last day of a span of a given working length from a start day. |
| 286 | `minutesPerWorkingDayOf` | minutesPerWorkingDayOf | minutesPerWorkingDayOf |  | entity の層 | The minutes of one working day of the project, with the default when the project gives none. |
| 287 | `statedOrDerivedParentsOf` | statedOrDerivedParentsOf | statedOrDerivedParentsOf |  | entity の層 | How the parent of each task is found, stated or derived, for the Delay Diagnosis and the parent arrows. |
| 288 | `documentModelProgressStatus` | progressStatus | progressStatus | DocumentModel | entity の層 | GRS reads the task status under T-019a. |
| 289 | `plannedDurationMinutesOf` | plannedDurationMinutesOf | plannedDurationMinutesOf |  | entity の層 | The planned working minutes of a task. |
| 290 | `plannedInstantsOf` | plannedInstantsOf | plannedInstantsOf |  | entity の層 | The planned start and finish instants of a task. |
| 291 | `progressMarkerOf` | progressMarkerOf | progressMarkerOf |  | entity の層 | Which Progress Mark a task shows on the status date, including the diagnosis marks. |
| 292 | `proposeDelayFixes` | proposeDelayFixes | proposeDelayFixes |  | entity の層 | Makes the fix proposal rows from the Delay Diagnosis report. |
| 293 | `scheduleViolations` | scheduleViolations | scheduleViolations |  | entity の層 | Checks the Schedule Data against its invariants and lists the violations. |
| 294 | `searchRowsOf` | searchRowsOf | searchRowsOf |  | entity の層 | Builds the rows of the Search Window for a word. |
| 295 | `selectionWith` | selectionWith | selectionWith |  | entity の層 | A selection with one more item added. |
| 296 | `daySerialOf` | daySerialOf | daySerialOf |  | entity の層 | A day as a running number, for arithmetic on days. |
| 297 | `shownInstantReader` | shownInstantReader | shownInstantReader |  | entity の層 | Makes a reader that turns stored date-times into instants in the shown time zone. |
| 298 | `sideOfTaskColumn` | sideOfTaskColumn | sideOfTaskColumn |  | entity の層 | Whether a date-time column of a task is on the start side or the finish side. |
| 299 | `startSideOf` | startSideOf | startSideOf |  | entity の層 | The side a task's start reads on; a milestone's start reads on the finish side. |
| 300 | `taskByUid` | taskByUid | taskByUid |  | entity の層 | Finds a task by its uid. |
| 301 | `taskUidsIn` | taskUidsIn | taskUidsIn |  | entity の層 | The uids of the tasks in a selection. |
| 302 | `textOfDay` | textOfDay | textOfDay |  | entity の層 | Writes a calendar day as text (YYYY-MM-DD). |
| 303 | `textOfDayEnd` | textOfDayEnd | textOfDayEnd |  | entity の層 | Writes the end of a day as a date-time text. |
| 304 | `textOfDayStart` | textOfDayStart | textOfDayStart |  | entity の層 | Writes the start of a day as a date-time text. |
| 305 | `textOfFinishSide` | textOfFinishSide | textOfFinishSide |  | entity の層 | Writes a day as a finish date-time, with the project's default finish time. |
| 306 | `textOfInstant` | textOfInstant | textOfInstant |  | entity の層 | Writes an instant as a date-time text. |
| 307 | `textOfStartSide` | textOfStartSide | textOfStartSide |  | entity の層 | Writes a day as a start date-time, with the project's default start time; a milestone takes the finish time. |
| 308 | `viewTimeZoneInEffectOf` | viewTimeZoneInEffectOf | viewTimeZoneInEffectOf |  | entity の層 | The time zone the screen is shown in, from the Schedule Data time zone and the view time zone. |
| 309 | `weekDayEntryOf` | weekDayEntryOf | weekDayEntryOf |  | entity の層 | Builds a weekday of a calendar. |
| 310 | `workingCalendarOf` | workingCalendarOf | workingCalendarOf |  | entity の層 | The working calendar of the Schedule Data: the one calendar working days are counted with. |
| 311 | `workingDayShiftOf` | workingDayShiftOf | workingDayShiftOf |  | entity の層 | How date-times move, by working days, when the whole schedule is shifted to a new start day. |
| 312 | `workingSpansReader` | workingSpansReader | workingSpansReader |  | entity の層 | Makes a reader of the working time spans of each day. |
| 313 | `workingTimeSetOf` | workingTimeSetOf | workingTimeSetOf |  | entity の層 | The set of working times of the working calendar. |
| 314 | `workingTimesBreach` | workingTimesBreach | workingTimesBreach |  | entity の層 | Checks the working times of a day against the rules and says what is broken, if anything. |
| 315 | `zoneClockOf` | zoneClockOf | zoneClockOf |  | entity の層 | The clock of a time zone key (ZoneClock): its offset, and two functions that turn an instant into the wall-clock minutes and back. |
| 316 | `layoutEngine` | LayoutEngine | LayoutEngine |  | entity の層 | The rectangles of the screen parts, the mapping between dates and positions, the placement of the task groups, the points of what is drawn, the level of detail and hit testing; all pure. (src/entity/layout-engine) |
| 317 | `barGeometry` | BarGeometry | BarGeometry |  | entity の層 | The drawn form of a task bar: an outline, a line or another form, with its points. |
| 318 | `hit` | Hit | Hit |  | entity の層 | What the pointer hits: the item, the grab area and, for a box, which part. |
| 319 | `landedTarget` | LandedTarget | LandedTarget |  | entity の層 | Where a jump landed: a task or a Comment Box. |
| 320 | `point` | Point | Point |  | entity の層 | A point on the screen: x and y. |
| 321 | `scheduleGeometry` | ScheduleGeometry | ScheduleGeometry |  | entity の層 | The component that builds the shapes of everything drawn (task bars, baseline outlines, dependency lines, the Progress Line, the Status Line and more) from the DocumentLayout without reading the view place; the type of the same name holds those shapes, and the picture of one frame is DrawnGeometry (PI-6). |
| 322 | `scheduleLayout` | ScheduleLayout | ScheduleLayout |  | entity の層 | The component that lays out the schedule: the time axis, the label width estimates, the placement of the task groups, the levels of detail and the fit (CP-5). It makes the DocumentLayout and moves it to the view place. |
| 323 | `itemHitArea` | ItemHitArea | ItemHitArea |  | entity の層 | Decides which selectable thing the pointer points at (CP-7). (src/entity/layout-engine/item-hit-area) |
| 324 | `documentLayout` | DocumentLayout | DocumentLayout |  | entity の層 | The layout of the whole document in the coordinates of the document, made by documentLayoutOf without reading the view place: the pixels per day, the ruler tier, the origin, and the placement of the task groups and the tasks. GRS keeps it while only the view place changes (CE-1, IMPS-2051). |
| 325 | `layoutInView` | LayoutInView | LayoutInView |  | entity の層 | The layout of the document moved to the view place of one frame, made by layoutInView from the DocumentLayout: the pixels per day, the ruler tier, the origin, and the placement of the task groups and the tasks (PI-5, NC-2). |
| 326 | `screenRect` | ScreenRect | ScreenRect |  | entity の層 | A rectangle on the screen: x, y, width and height. |
| 327 | `screenRegions` | ScreenRegions | ScreenRegions |  | entity の層 | The rectangle of each region of the screen: the App Header, the Schedule Canvas, the Task Group Panel, the Time Ruler, the Properties Panel and the Task Group Lanes. |
| 328 | `taskGroupPlacement` | TaskGroupPlacement | TaskGroupPlacement |  | entity の層 | Where one task group is laid out: its depth, top, height and Stack Tiers. |
| 329 | `cursorInstantAtX` | cursorInstantAtX | cursorInstantAtX |  | entity の層 | The instant a cursor line stands on, at a horizontal position. |
| 330 | `dateAtX` | dateAtX | dateAtX |  | entity の層 | The calendar day at a horizontal position. |
| 331 | `dependencyEndAtPointer` | dependencyEndAtPointer | dependencyEndAtPointer |  | entity の層 | The task end a dependency line would attach to under the pointer. |
| 332 | `dependencyStartOfHit` | dependencyStartOfHit | dependencyStartOfHit |  | entity の層 | The task end a new dependency line starts from, given what the pointer hit. |
| 333 | `displayRatioOf` | displayRatioOf | displayRatioOf |  | entity の層 | The ratio the display scale multiplies drawn sizes by. |
| 334 | `drawnSettingsOf` | drawnSettingsOf | drawnSettingsOf |  | entity の層 | The settings as the drawing reads them, scaled once by the display scale. |
| 335 | `fitZoom` | fitZoom | fitZoom |  | entity の層 | The zoom and scroll that fit the whole schedule, or the fixed Fit Span, into the screen. |
| 336 | `fixedFitSpanOf` | fixedFitSpanOf | fixedFitSpanOf |  | entity の層 | The fixed Fit Span, when it is fixed and both ends are set. |
| 337 | `grabSizesOf` | grabSizesOf | grabSizesOf |  | entity の層 | The sizes of the grab margins. |
| 338 | `drawnTaskGroupDepthLimit` | drawnTaskGroupDepthLimit | drawnTaskGroupDepthLimit |  | entity の層 | How deep task groups are drawn at the current vertical size. |
| 339 | `hasRoomBelowPinsIn` | hasRoomBelowPinsIn | hasRoomBelowPinsIn |  | entity の層 | Whether there is room below the pinned task groups to show a task group. |
| 340 | `itemAtPointer` | itemAtPointer | itemAtPointer |  | entity の層 | The item under the pointer, with its grab area. |
| 341 | `keptInViewByTreeState` | keptInViewByTreeState | keptInViewByTreeState |  | entity の層 | The task groups that their tree state keeps open. |
| 342 | `landedShapeBoxOf` | landedShapeBoxOf | landedShapeBoxOf |  | entity の層 | The box a jump lands on: the planned shape of a task or the body of a Comment Box. |
| 343 | `regionAtPointer` | regionAtPointer | regionAtPointer |  | entity の層 | The screen region the pointer is in. |
| 344 | `shownSpanOf` | shownSpanOf | shownSpanOf |  | entity の層 | The span of days shown in the Task Group Lanes. |
| 345 | `snappedInstantAtX` | snappedInstantAtX | snappedInstantAtX |  | entity の層 | The instant at a horizontal position, snapped to a step in minutes. |
| 346 | `taskGroupAtHeightIn` | taskGroupAtHeightIn | taskGroupAtHeightIn |  | entity の層 | Which task group, and where in it, stands at a given height. |
| 347 | `taskPlacement` | taskPlacement | taskPlacement |  | entity の層 | Where a task is laid out. |
| 348 | `timeAxisOf` | timeAxisOf | timeAxisOf |  | entity の層 | The time axis alone, for turning a position into a day. |
| 349 | `xFromDay` | xFromDay | xFromDay |  | entity の層 | The horizontal position of a calendar day. |
| 350 | `advanceScreenSession` | AdvanceScreenSession | AdvanceScreenSession |  | use-case の層 | Advances the unsaved screen session by one event and returns the next state with the effects to run; it runs none of them. (src/use-case/advance-screen-session) |
| 351 | `notificationReason` | NotificationReason | NotificationReason |  | use-case の層 | The reason a notification is shown: a reason row, or an invariant row of the import checks. |
| 352 | `propertiesSubject` | PropertiesSubject | PropertiesSubject |  | use-case の層 | What the Properties Panel shows: the selection and the task groups. |
| 353 | `screenSession` | ScreenSession | ScreenSession |  | use-case の層 | All screen values that are not saved, region by region: screen, notifications, gestures, file flow, field entry, selection, interaction record and Agent API. |
| 354 | `screenValues` | ScreenValues | ScreenValues |  | use-case の層 | The screen values of the screen region: the screen and help languages, the remembered actuals, the theme, the guide cursor, the Dual Cursor, the Properties Panel width and the open windows. |
| 355 | `screenValuesEvent` | ScreenValuesEvent | ScreenValuesEvent |  | use-case の層 | An event that changes the screen values, such as the palette toggled or full screen entered. |
| 356 | `searchWindowSession` | SearchWindowSession | SearchWindowSession |  | use-case の層 | The state of the Search Window: the word, the table, the filters, the place, the size and the text size step. |
| 357 | `sessionEvent` | SessionEvent | SessionEvent |  | use-case の層 | An event of any region of the screen session. |
| 358 | `tableView` | TableView | TableView |  | use-case の層 | How one table is shown: the visibility column, the column filters and the sort. |
| 359 | `tableRowVisibility` | TableRowVisibility | TableRowVisibility |  | use-case の層 | The visibility column of a table: the shown tasks, the shown resources, the unassigned row and whether the Schedule Filter is on. |
| 360 | `armedOf` | armedOf | armedOf |  | use-case の層 | The armed tool, or nothing when nothing is armed. |
| 361 | `emptySearchWindowSession` | emptySearchWindowSession | emptySearchWindowSession |  | use-case の層 | The state of the Search Window before anything is typed or chosen. |
| 362 | `isToolWindowOpenIn` | isToolWindowOpenIn | isToolWindowOpenIn |  | use-case の層 | Whether a Tool Window is open in the screen values. |
| 363 | `tableViewOf` | tableViewOf | tableViewOf |  | use-case の層 | The view of one table, read from the document settings. |
| 364 | `applyDocumentChangeType` | ApplyDocumentChange | ApplyDocumentChange |  | use-case の層 | The only write path. Checks the stamp, applies all or nothing, records history, advances the revision, notifies. (src/use-case/apply-document-change) |
| 365 | `changeAudience` | ChangeAudience | ChangeAudience |  | use-case の層 | Those that receive a confirmed change: the screen and the change watchers. |
| 366 | `documentHolder` | DocumentHolder | DocumentHolder |  | use-case の層 | Holds the current document and its history, and replaces them whole. |
| 367 | `changeRefusal` | ChangeRefusal | ChangeRefusal |  | use-case の層 | Why a change was refused before it was applied: the stamp, the moment, or refused commands. |
| 368 | `replaceOutcome` | ReplaceOutcome | ReplaceOutcome |  | use-case の層 | The result of replacing the document: refused, or the new document. |
| 369 | `replacementCall` | ReplacementCall | ReplacementCall |  | use-case の層 | A call that replaces the whole held document: undo, redo, import or start-up. |
| 370 | `replacementRefusal` | ReplacementRefusal | ReplacementRefusal |  | use-case の層 | Why a replacement of the document was refused. |
| 371 | `writeReadiness` | WriteReadiness | WriteReadiness |  | use-case の層 | Whether the moment allows a write: a gesture in flight, editing in place, a question asked, or notices being delivered. |
| 372 | `applyDocumentChange` | applyDocumentChange | applyDocumentChange |  | use-case の層 | The only write path: checks the stamp, applies the commands all or nothing, records the history and notifies. |
| 373 | `replaceDocument` | replaceDocument | replaceDocument |  | use-case の層 | Replaces the whole held document, as undo, redo or import do. |
| 374 | `chooseStartupDocument` | ChooseStartupDocument | ChooseStartupDocument |  | use-case の層 | Picks the document to open at start-up, in the given order. (src/use-case/choose-startup-document) |
| 375 | `editDocumentType` | EditDocument | EditDocument |  | use-case の層 | One pure operation per aggregate: task, group, dependency, annotation, resource, calendar, project, settings. (src/use-case/edit-document) |
| 376 | `settingsLimits` | SettingsLimits | SettingsLimits |  | use-case の層 | The limits that edits of the settings are checked against: the zoom limits and the width of the Task Group Lanes. |
| 377 | `editDocument` | editDocument | editDocument |  | use-case の層 | Applies one document command to a document and returns the result or the refusal. |
| 378 | `importDocumentType` | ImportDocument | ImportDocument |  | use-case の層 | Takes in a document and merges it. (src/use-case/import-document) |
| 379 | `importRequest` | ImportRequest | ImportRequest |  | use-case の層 | A request to import: the current and the incoming document, the format, the choice, and which checks passed. |
| 380 | `importDocumentImportDocument` | importDocument | importDocument | ImportDocument | use-case の層 | Imports a document as the request says and returns the outcome. |
| 381 | `notifyChangeWatchers` | NotifyChangeWatchers | NotifyChangeWatchers |  | use-case の層 | Hands confirmed changes to the watchers. (src/use-case/notify-change-watchers) |
| 382 | `redoEditType` | RedoEdit | RedoEdit |  | use-case の層 | Steps the history forward by one. (src/use-case/redo-edit) |
| 383 | `undoEditType` | UndoEdit | UndoEdit |  | use-case の層 | Steps the history back by one. (src/use-case/undo-edit) |
| 384 | `heldDocument` | HeldDocument | HeldDocument |  | use-case の層 | The document together with its edit history. |
| 385 | `validateImportedDocument` | ValidateImportedDocument | ValidateImportedDocument |  | use-case の層 | Checks untrusted input. Shared by every intake path. (src/use-case/validate-imported-document) |
| 386 | `placeTask` | PlaceTask | PlaceTask |  | use-case の層 | The use case UC-001: decides the period of the task to place from the pressed point and the released point (CP-42). (src/use-case/place-task) |
| 387 | `arrangeTaskGroups` | ArrangeTaskGroups | ArrangeTaskGroups |  | use-case の層 | The use case UC-002: makes the write that sets up a new task group under a parent (CP-43). (src/use-case/arrange-task-groups) |
| 388 | `editTaskProperties` | EditTaskProperties | EditTaskProperties |  | use-case の層 | The use case UC-003: decides, before a resource is removed, whether to ask about the tasks whose assignments the removal undoes (CP-44). (src/use-case/edit-task-properties) |
| 389 | `linkTasks` | LinkTasks | LinkTasks |  | use-case の層 | The use case UC-004: draws the provisional dependency line from the edge of the predecessor task to the pointer (CP-45). (src/use-case/link-tasks) |
| 390 | `recordActuals` | RecordActuals | RecordActuals |  | use-case の層 | The use case UC-005: decides where the actuals start when the Progress Status Mark is dragged and released (CP-46). (src/use-case/record-actuals) |
| 391 | `findDelays` | FindDelays | FindDelays |  | use-case の層 | The use case UC-006: answers how many working days a task is late at the status date (CP-47). (src/use-case/find-delays) |
| 392 | `showRange` | ShowRange | ShowRange |  | use-case の層 | The use case UC-007: decides whether a saved view place still points at a place in the document (CP-48). (src/use-case/show-range) |
| 393 | `annotateSchedule` | AnnotateSchedule | AnnotateSchedule |  | use-case の層 | The use case UC-008: puts the leader target of a comment box on a point over a task group (CP-49). (src/use-case/annotate-schedule) |
| 394 | `showConfidentialSchedule` | ShowConfidentialSchedule | ShowConfidentialSchedule |  | use-case の層 | The use case UC-009: decides whom the watermark names and whether the answer of the watermark unlock removes the watermark (CP-50). (src/use-case/show-confidential-schedule) |
| 395 | `importFromWbsMaster` | ImportFromWbsMaster | ImportFromWbsMaster |  | use-case の層 | The use case UC-010: chooses the tasks to drop for dates that cannot be used (CP-51). (src/use-case/import-from-wbs-master) |
| 396 | `saveDocument` | SaveDocument | SaveDocument |  | use-case の層 | The use case UC-011: stamps the document to save with the time it was written (CP-52). (src/use-case/save-document) |
| 397 | `mergeSchedules` | MergeSchedules | MergeSchedules |  | use-case の層 | The use case UC-014: names the tasks that left since the previous import from the same master (CP-53). (src/use-case/merge-schedules) |
| 398 | `operateThroughAgentApi` | OperateThroughAgentApi | OperateThroughAgentApi |  | use-case の層 | The use case UC-012: maps a refusal of the write path to the reason and the rule row returned to an AI agent (CP-54). (src/use-case/operate-through-agent-api) |
| 399 | `diagnoseDelayType` | DiagnoseDelay | DiagnoseDelay |  | use-case の層 | The use case UC-015: asks for the delay diagnosis with the project calendar (CP-55). (src/use-case/diagnose-delay) |
| 400 | `consultAiOnSchedule` | ConsultAiOnSchedule | ConsultAiOnSchedule |  | use-case の層 | The use case UC-013: answers whether the step the next undo of the author takes back is a change an AI agent applied (CP-56). (src/use-case/consult-ai-on-schedule) |
| 401 | `adjustDisplay` | AdjustDisplay | AdjustDisplay |  | use-case の層 | The use case UC-016: turns the answer of a color field into the command that writes the color or the command that makes it transparent (CP-58). (src/use-case/adjust-display) |
| 402 | `shareScheduleImage` | ShareScheduleImage | ShareScheduleImage |  | use-case の層 | The use case UC-017: empties the screen values an export picture is drawn with, keeping only the screen language, the help language and the theme (CP-59). (src/use-case/share-schedule-image) |
| 403 | `openDocument` | OpenDocument | OpenDocument |  | use-case の層 | The use case UC-018: renews the ids of the startup template document and points every value that names one at the same new id (CP-60). (src/use-case/open-document) |
| 404 | `defineCalendar` | DefineCalendar | DefineCalendar |  | use-case の層 | The use case UC-019: makes the commands that change the document's time zone from the time zone draft (CP-61). (src/use-case/define-calendar) |
| 405 | `shiftWholeSchedule` | ShiftWholeSchedule | ShiftWholeSchedule |  | use-case の層 | The use case UC-020: answers whether a bundle of writes is a whole schedule shift (CP-62). (src/use-case/shift-whole-schedule) |
| 406 | `searchTasks` | SearchTasks | SearchTasks |  | use-case の層 | The use case UC-021: makes the writes that open the task group of a jump target and its ancestors and bring it into view, as table T-332 says (CP-63). (src/use-case/search-tasks) |
| 407 | `searchJumpCommands` | searchJumpCommands | searchJumpCommands |  | use-case の層 | The commands that carry out a jump from the Search Window. |
| 408 | `searchJumpReachOf` | searchJumpReachOf | searchJumpReachOf |  | use-case の層 | How far the view must move for a jump to reach its target. |
| 409 | `searchJumpWrites` | searchJumpWrites | searchJumpWrites |  | use-case の層 | Plans the writes a jump needs, such as opening task groups. |
| 410 | `shownTasksRevealWrites` | shownTasksRevealWrites | shownTasksRevealWrites |  | use-case の層 | The writes that make the given tasks visible. |
| 411 | `importScheduleFromImage` | ImportScheduleFromImage | ImportScheduleFromImage |  | use-case の層 | The use case UC-022: builds the prompt text that has an AI turn a schedule image into GRS JSON, and the schema file sent with it (CP-64). (src/use-case/import-schedule-from-image) |
| 412 | `writeBackToWbsMaster` | WriteBackToWbsMaster | WriteBackToWbsMaster |  | use-case の層 | GRS exports the schedule to the WBS master under UC-023 (CP-65). |
| 413 | `foldTaskGroups` | FoldTaskGroups | FoldTaskGroups |  | use-case の層 | The use case UC-024: names the table T-328 judgment of EditDocument as the entry that opens and closes the task group tree (CP-66). (src/use-case/fold-task-groups) |
| 414 | `stepByTable` | StepByTable | StepByTable |  | use-case の層 | The shared procedure that looks up the transition table of a state machine region and advances it by one step, and the one-step shape every region shares; it knows no meaning of a region and runs no effect (CP-57). (src/use-case/step-by-table) |
| 415 | `agentApiEndpoint` | AgentApiEndpoint | AgentApiEndpoint |  | adapter の層 | Installs the Agent API. Not exposed by default. (src/adapter/agent-api-endpoint) |
| 416 | `answerRelayedCall` | answerRelayedCall | answerRelayedCall |  | adapter の層 | Answers one Agent API call that the relay carried to the page, and sends the page's change notices back to the relay. |
| 417 | `clipboardGateway` | ClipboardGateway | ClipboardGateway |  | adapter の層 | Sends the document or the picture out. Declares Clipboard. (src/adapter/clipboard-gateway) |
| 418 | `clipboard` | Clipboard | Clipboard |  | adapter の層 | The interface through which GRS writes content to the clipboard; the framework layer implements it. |
| 419 | `documentCodec` | DocumentCodec | DocumentCodec |  | adapter の層 | Converts between the document and JSON or MSPDI. (src/adapter/document-codec) |
| 420 | `jsonFromDocument` | jsonFromDocument | jsonFromDocument |  | adapter の層 | Writes the document as GRS JSON text. |
| 421 | `mspdiFromDocument` | mspdiFromDocument | mspdiFromDocument |  | adapter の層 | Writes the document as an MSPDI file, given the moment of the write. |
| 422 | `fileGateway` | FileGateway | FileGateway |  | adapter の層 | Opens and overwrites the document file. Declares FileStore. (src/adapter/file-gateway) |
| 423 | `fileStore` | FileStore | FileStore |  | adapter の層 | The interface through which GRS reads and writes document files; the framework layer implements it. |
| 424 | `openRoute` | OpenRoute | OpenRoute |  | adapter の層 | How a file reaches GRS to be opened: chosen in the file window, dropped, reopened, or chosen as a baseline. |
| 425 | `openedFileState` | OpenedFileState | OpenedFileState |  | adapter の層 | The state of the open file: none, writable, or with its write permission lost. |
| 426 | `imageExporter` | ImageExporter | ImageExporter |  | adapter の層 | Produces the image output. Declares Rasterizer. (src/adapter/image-exporter) |
| 427 | `rasterFaultReason` | RasterFaultReason | RasterFaultReason |  | adapter の層 | Why a picture could not be turned into an image: not supported, too large, or failed. |
| 428 | `rasterizer` | Rasterizer | Rasterizer |  | adapter の層 | The interface that turns an SVG picture into a PNG image; the framework layer implements it. |
| 429 | `imageExporterExportSvg` | exportSvg | exportSvg | ImageExporter | adapter の層 | Builds the SVG picture that is exported. |
| 430 | `inputCommandTranslator` | InputCommandTranslator | InputCommandTranslator |  | adapter の層 | Turns pointer and keyboard input into one operation. Declares InputSource. (src/adapter/input-command-translator) |
| 431 | `humanInput` | HumanInput | HumanInput |  | adapter の層 | One input from a person: a pointer, wheel or key input. |
| 432 | `pointerInput` | PointerInput | PointerInput |  | adapter の層 | One pointer input: its phase, button, position, modifier keys and click count. |
| 433 | `mcpToolTranslator` | McpToolTranslator | McpToolTranslator |  | adapter の層 | Maps MCP tool calls and answers to and from the Agent API members; runs in the relay process, not in the page. (src/adapter/mcp-tool-translator) |
| 434 | `screenRenderer` | ScreenRenderer | ScreenRenderer |  | adapter の層 | Builds the description of the UI parts outside the schedule. Declares ScreenSurface. (src/adapter/screen-renderer) |
| 435 | `appHeaderItems` | AppHeaderItems | AppHeaderItems |  | adapter の層 | What the App Header shows: the branding, the Project Title, the opened file name, when it was saved, and the header icons. |
| 436 | `displayLanguage` | DisplayLanguage | DisplayLanguage |  | adapter の層 | The language the screen is shown in: ja or en. |
| 437 | `fieldCommit` | FieldCommit | FieldCommit |  | adapter の層 | A value a person confirmed in a field: the row of the field, which field, and the text. |
| 438 | `fieldEditPhaseChange` | FieldEditPhaseChange | FieldEditPhaseChange |  | adapter の層 | A notification that the editing of a field began or ended. |
| 439 | `horizontalScrollExtent` | HorizontalScrollExtent | HorizontalScrollExtent |  | adapter の層 | The horizontal extent of the content and the view together, used by the scrollbars. |
| 440 | `screenPart` | ScreenPart | ScreenPart |  | adapter の層 | Which part of the screen something is: the part name and, where it applies, its icon, export format, task group, resource or panel. |
| 441 | `screenSurface` | ScreenSurface | ScreenSurface |  | adapter の層 | The interface that puts the screen view on the page and reads back the field edits; the framework layer implements it. |
| 442 | `screenView` | ScreenView | ScreenView |  | adapter の層 | The description of every UI part outside the schedule drawing, in the screen language. |
| 443 | `searchFilterChange` | SearchFilterChange | SearchFilterChange |  | adapter の層 | A change to a column filter of the Search Window; it names its column. |
| 444 | `taskGroupTitle` | TaskGroupTitle | TaskGroupTitle |  | adapter の層 | One task group title as laid out in the Task Group Panel: its box, indent, font size and label. |
| 445 | `verticalScrollExtent` | VerticalScrollExtent | VerticalScrollExtent |  | adapter の層 | The vertical extent of the content and the view together, used by the scrollbars. |
| 446 | `windowSizeMode` | WindowSizeMode | WindowSizeMode |  | adapter の層 | How a Tool Window is shown: normal, minimized or maximized. |
| 447 | `taskGroupTitleFontPxOf` | taskGroupTitleFontPxOf | taskGroupTitleFontPxOf |  | adapter の層 | The font size in pixels of a task group title at a given depth. |
| 448 | `svgRenderer` | SvgRenderer | SvgRenderer |  | adapter の層 | Builds the SVG string from geometry, then hands it over. Declares SvgSurface. (src/adapter/svg-renderer) |
| 449 | `svgSurface` | SvgSurface | SvgSurface |  | adapter の層 | The interface that puts the SVG picture on the page; the framework layer implements it. |
| 450 | `viewerValues` | ViewerValues | ViewerValues |  | adapter の層 | The screen values the picture reads, such as the theme and the guide cursor. |
| 451 | `colorOf` | colorOf | colorOf |  | adapter の層 | The color drawn for a color row of the settings, for a theme hue, light or dark, and monochrome or not. |
| 452 | `svgFromSchedule` | svgFromSchedule | svgFromSchedule |  | adapter の層 | Builds the SVG picture of the schedule from the Schedule Data, the settings, the layout, the geometry and the selection. |
| 453 | `browserClipboard` | BrowserClipboard | BrowserClipboard |  | framework の層 | Writes to the clipboard. (src/framework/browser-clipboard) |
| 454 | `canvasRasterizer` | CanvasRasterizer | CanvasRasterizer |  | framework の層 | Turns SVG into a raster image. (src/framework/canvas-rasterizer) |
| 455 | `domInputSource` | DomInputSource | DomInputSource |  | framework の層 | Delivers pointer and keyboard events. (src/framework/dom-input-source) |
| 456 | `domScreenSurface` | DomScreenSurface | DomScreenSurface |  | framework の層 | Puts that description on the page. (src/framework/dom-screen-surface) |
| 457 | `domSvgSurface` | DomSvgSurface | DomSvgSurface |  | framework の層 | Puts the SVG string on screen. (src/framework/dom-svg-surface) |
| 458 | `fileSystemAccessFileStore` | FileSystemAccessFileStore | FileSystemAccessFileStore |  | framework の層 | Reads and writes files and keeps the handle. (src/framework/file-system-access-file-store) |
| 459 | `mcpRelayServer` | McpRelayServer | McpRelayServer |  | framework の層 | Carries an MCP client's calls to the page it served on 127.0.0.1 and holds the key, the connected page, the pending calls and the queued notices. (src/framework/mcp-relay-server) |
| 460 | `singleHtmlShell` | SingleHtmlShell | SingleHtmlShell |  | framework の層 | Boots the page, wires every part together, holds the slot of the embedded document and installs the point where the Agent API is exposed. (src/framework/single-html-shell) |
| 461 | `aiAgent` | AI Agent | AI エージェント |  | Agent API そのもの | AI Agent: a program, driven by an AI model, that calls the Agent API of GRS to read and edit the open document for a person. It is the caller; GRS holds no AI. |
| 462 | `aiApp` | AI App | AI のアプリ |  | Agent API そのもの | AI App: the application in which a person talks with an AI, outside GRS. A person may hand it a picture of a schedule, and it may host an AI agent that calls the Agent API. GRS does not talk to it except through that agent. |

## 仕様の表（`tbl-glossary.md`）と辞書で名が違う語（21 語）

辞書の名は持ち主が裁定した名か、レビューで量る名である。裁定した名は CR-855 が改名の手順で仕様へ当てる。

| 行 ID | キー | 仕様の表の名 | 辞書の英語の名 | 辞書の日本語の名 | 拠り所 |
| --- | --- | --- | --- | --- | --- |
| P-23 | `predecessorLinkType` | `linkType` | type | type | JDG-3463 JDG-3483 JDG-3490 JDG-3520 JDG-3548 JDG-3628 JDG-3807 |
| K-125 | `displayScaleRatio` | `displayScale` | Display Scale | 表示の倍率 | JDG-3519 JDG-3781 JDG-3807 |
| K-85 | `fontSizePreset` | `fontSizeStep` | Font Size | 文字サイズ | JDG-3483 JDG-3490 JDG-3623 JDG-3781 JDG-3807 |
| K-67 | `dayWidthPx` | `zoomX` | Day Width | 1 日の幅 | JDG-3519 JDG-3621 JDG-3781 JDG-3807 |
| K-68 | `ratio` | `zoomY` | Vertical Zoom | 縦のズーム倍率 | JDG-3519 JDG-3781 JDG-3807 |
| K-142 | `fitDayRangeType` | `isFitSpanFixed` | Fix the fit span | 全体表示期間を固定する | JDG-3519 JDG-3781 JDG-3807 |
| K-141 | `fitDayRange` | `fitSpanStart` / `fitSpanFinish` | Fit Span | 全体表示期間 | JDG-3519 JDG-3781 JDG-3807 |
| K-145 | `additionalTimeZones` | `displayTimeZones` | Additional Time Zones | 追加のタイムゾーン | JDG-3519 JDG-3781 JDG-3807 |
| K-122 | `isPlanBarVisible` | `isPlanVisible` | Plan Bar | 予定バー | JDG-3781 JDG-3807 |
| K-123 | `isActualBarVisible` | `isActualVisible` | Actual Bar | 実績バー | JDG-3781 JDG-3807 |
| K-78 | `isProgressStatusMarkVisible` | `isProgressMarkerVisible` | Progress Status Mark | 進捗ステータスマーク | JDG-3781 JDG-3807 JDG-3742 |
| K-77 | `isDependencyLineVisible` | `isDependencyVisible` | Dependency Line | 依存線 | JDG-3781 JDG-3807 |
| K-75 | `isAssigneeLabelVisible` | `isAssigneeVisible` | Assignee Label | 担当ラベル | JDG-3781 JDG-3807 |
| K-83 | `isTaskGroupGridLinesVisible` | `isGroupGridLinesVisible` | Task Group Grid Lines | タスクグループ罫線 | JDG-3519 JDG-3781 JDG-3807 JDG-3745 |
| K-73 | `taskPlacementDirection` | `stackDirection` | Task Placement Direction | タスク配置方向 | JDG-3781 JDG-3807 JDG-3913 JDG-3916 |
| U-45 | `grsType` | `GoodRelax Scheduler` | GRS | GRS | JDG-3524 |
| U-49 | `resourceListWindow` | `Resource List` | Resource List Window | 担当リストウィンドウ | JDG-3356 |
| U-66 | `delayDiagnosisReportWindow` | `Delay Diagnosis Report` | Delay Diagnosis Report Window | 遅延診断レポートウィンドウ | JDG-3512 JDG-3698 |
| U-65 | `holidaySettingsWindow` | `Holiday Settings` | Holiday Settings Window | 休日設定ウィンドウ | JDG-3356 JDG-3365 JDG-3464 |
| U-60 | `watermarkUnlockDialog` | `Watermark Unlock` | Watermark Unlock Dialog | 透かし解除ダイアログ | JDG-3356 |
| U-37 | `watermarkUnlockPassword` | `WatermarkUnlockPassword` | Watermark Unlock Password | 透かし解除パスワード | JDG-4280 |

## 前の名を別の語が名に使う例（4 件）

基準書の付録 A.2 は、前の名を別の語に使い回さないとする。下の名は持ち主が凍結した契約で決めたので、持ち主が扱いを決める。

| キー | 前の名 | 今その名を持つ語 | 改名の拠り所 |
| --- | --- | --- | --- |
| `isPlanBarVisible` | `Plan` | `plan` | JDG-3707 JDG-4827 |
| `isActualBarVisible` | `Actual` | `actual` | JDG-3707 JDG-4827 |
| `singleHtmlFormat` | `Single HTML` | `singleHtml` | JDG-3353 |
| `commandRefusal` | `Refusal` | `refusalType` | JDG-3781 |

## 仕様の表がまだ前の名を印字する語（5 語）

辞書は改名を `renames[]` に持ち、その改名に `xAppliedToSpec: false` を付けた。`tbl-glossary.md` は、この印があるあいだ前の名を印字する。CR-855 が仕様へ改名を当てるとき、印を外して作り直す。

| 行 ID | キー | 仕様の表の名（前の名） | 辞書の書き名 | 改名の拠り所 |
| --- | --- | --- | --- | --- |
| P-23 | `predecessorLinkType` | `linkType` | `type` | JDG-3628 |
| K-85 | `fontSizePreset` | `fontSizeStep` | `fontSizePreset` | JDG-3623 |
| K-145 | `additionalTimeZones` | `displayTimeZones` | `additionalTimeZones` | JDG-3741 |
| K-83 | `isTaskGroupGridLinesVisible` | `isGroupGridLinesVisible` | `isTaskGroupGridLinesVisible` | JDG-3745 |
| K-73 | `taskPlacementDirection` | `stackDirection` | `taskPlacementDirection` | JDG-3731 |

## 仕様の表が辞書に無い名で書く名（52 件）

`glossary-tables.json` の名の欄が、置き換えの印（`{written:キー}` ほか）でなく、名をじかに書いている。辞書はこの名を、語の名としても `renames[].from` としても持たない。辞書が改名か語を持てば、CR-855 が欄を置き換えの印に直す。

| 行 ID | 仕様の表の名 | その行の語（キー: 辞書の書き名） |
| --- | --- | --- |
| N-7 | `grs.passthrough` | `passthrough`: `passthrough` |
| N-7 | `passthroughCalendars` | `passthrough`: `passthrough` |
| N-7 | `passthroughTasks` | `passthrough`: `passthrough` |
| N-7 | `passthroughResources` | `passthrough`: `passthrough` |
| N-7 | `passthroughAssignments` | `passthrough`: `passthrough` |
| P-5 | `actualDuration` | — |
| P-10 | `taskShape` | `taskShape`: `taskShape` |
| P-16 | `milestoneShape` | `milestoneShape`: `milestoneShape` |
| P-17 | `actualPlacement` | — |
| P-19 | `transparent` | — |
| P-21 | `startSlopeElapsedMinutes` | `startSlopeElapsedMinutes`: `startSlopeElapsedMinutes`, `finishSlopeElapsedMinutes`: `finishSlopeElapsedMinutes` |
| P-21 | `finishSlopeElapsedMinutes` | `startSlopeElapsedMinutes`: `startSlopeElapsedMinutes`, `finishSlopeElapsedMinutes`: `finishSlopeElapsedMinutes` |
| U-5 | `Progress Status Mark` | `progressMark`: `progressMark` |
| U-6 | `Resume Mark` | `resumeMark`: `resumeMark` |
| U-14 | `Comment Box` | `commentBoxGraphic`: `commentBoxGraphic` |
| U-15 | `Highlight Box` | `highlightBoxGraphic`: `highlightBoxGraphic` |
| U-15a | `Annotation` | `annotation`: `Annotation` |
| U-27 | `Project Title` | `projectTitle`: `projectTitle` |
| U-30 | `Help Window` | `helpWindow`: `helpWindow` |
| U-34 | `Palette Commands` | `paletteGroups`: `paletteGroups` |
| U-37 | `WatermarkUnlockPassword` | `watermarkUnlockPassword`: `watermarkUnlockPassword` |
| U-43 | `Grab Area` | `grabPoint`: `grabPoint`, `grabArea`: `grabArea` |
| U-45 | `GoodRelax Scheduler` | `grsType`: `GRS` |
| U-48 | `Pin Button` | `pinButton`: `pinButton` |
| U-49 | `Resource List` | `resourceListWindow`: `resourceListWindow` |
| U-50 | `Task Group Lanes` | `taskGroupLanes`: `taskGroupLanes` |
| U-52 | `Actual Dummy` | `actualDummy`: `actualDummy` |
| U-54 | `Save As Dialog` | `saveAsDialog`: `saveAsDialog` |
| U-55 | `Confirmation Message` | `confirmationMessage`: `confirmationMessage` |
| U-56 | `Open As Dialog` | `openFileDialog`: `openFileDialog` |
| U-60 | `Watermark Unlock` | `watermarkUnlockDialog`: `watermarkUnlockDialog` |
| U-61 | `Difference Review Dialog` | `differenceReviewDialog`: `differenceReviewDialog` |
| U-62 | `Import Report Dialog` | `importReportDialog`: `importReportDialog` |
| U-72 | `MSPDI Import Limitations Dialog` | `mspdiImportLimitationsDialog`: `mspdiImportLimitationsDialog` |
| U-73 | `MSPDI Export Limitations Dialog` | `mspdiExportLimitationsDialog`: `mspdiExportLimitationsDialog` |
| U-64 | `Search Window` | `searchWindow`: `searchWindow` |
| U-65 | `Holiday Settings` | `holidaySettingsWindow`: `holidaySettingsWindow` |
| U-66 | `Delay Diagnosis Report` | `delayDiagnosisReportWindow`: `delayDiagnosisReportWindow` |
| K-67 | `zoomX` | `dayWidthPx`: `dayWidthPx` |
| K-68 | `zoomY` | `ratio`: `ratio` |
| K-122 | `isPlanVisible` | `isPlanBarVisible`: `isPlanBarVisible` |
| K-123 | `isActualVisible` | `isActualBarVisible`: `isActualBarVisible` |
| K-75 | `isAssigneeVisible` | `isAssigneeLabelVisible`: `isAssigneeLabelVisible` |
| K-77 | `isDependencyVisible` | `isDependencyLineVisible`: `isDependencyLineVisible` |
| K-78 | `isProgressMarkerVisible` | `isProgressStatusMarkVisible`: `isProgressStatusMarkVisible` |
| K-84 | `isBaselineVisible` | `isBaselineOutlineVisible`: `Baseline` |
| K-125 | `displayScale` | `displayScaleRatio`: `displayScaleRatio` |
| K-86 | `mspdiImportCount` | `mspdiImportCount`: `mspdiImportCount` |
| K-141 | `fitSpanStart` | `fitDayRange`: `fitDayRange` |
| K-141 | `fitSpanFinish` | `fitDayRange`: `fitDayRange` |
| K-142 | `isFitSpanFixed` | `fitDayRangeType`: `type` |
| K-140 | `parentTaskProgressToleranceWorkingDays` | `parentTaskProgressToleranceWorkingDays`: `parentTaskProgressToleranceWorkingDays` |

## 略語の展開形（27 語）

略語の形の語は `xExpansion` に元の語を持つ（JDG-3524）。`tbl-glossary.md` の表は、CR-855 で展開形を印字する。

| キー | 英語の名 | 展開形（英語） | 展開形（日本語） |
| --- | --- | --- | --- |
| `ndd` | NDD | Naming Driven Development | Naming Driven Development |
| `ssot` | SSOT | Single Source of Truth | 唯一の正 |
| `okpn` | OKPN | One Kind Per Name | 1 つの名前に 1 種類の値 |
| `ompv` | OMPV | One Meaning Per Value | 1 つの値に 1 つの意味 |
| `sdp` | SDP | Stable Dependencies Principle | 安定依存の原則 |
| `kiss` | KISS | Keep It Simple, Stupid | Keep It Simple, Stupid |
| `yagni` | YAGNI | You Aren't Gonna Need It | You Aren't Gonna Need It |
| `dry` | DRY | Don't Repeat Yourself | Don't Repeat Yourself |
| `soC` | SoC | Separation of Concerns | 関心の分離 |
| `srp` | SRP | Single Responsibility Principle | 単一責任の原則 |
| `slap` | SLAP | Single Level of Abstraction Principle | 単一抽象レベルの原則 |
| `ocp` | OCP | Open-Closed Principle | 開放閉鎖の原則 |
| `lsp` | LSP | Liskov Substitution Principle | リスコフの置換原則 |
| `isp` | ISP | Interface Segregation Principle | インターフェース分離の原則 |
| `dip` | DIP | Dependency Inversion Principle | 依存性逆転の原則 |
| `loD` | LoD | Law of Demeter | デメテルの法則 |
| `cqs` | CQS | Command-Query Separation | コマンド・クエリ分離 |
| `pola` | POLA | Principle of Least Astonishment | 最小驚きの原則 |
| `pie` | PIE | Program Intently and Expressively | 意図を明確に表すプログラミング |
| `ca` | CA | Clean Architecture | クリーンアーキテクチャ |
| `json` | JSON | JavaScript Object Notation | JavaScript Object Notation |
| `mcp` | MCP | Model Context Protocol | Model Context Protocol |
| `mspdi` | MSPDI | Microsoft Project Data Interchange | Microsoft Project Data Interchange |
| `iso8601` | ISO8601 | ISO 8601 | ISO 8601 |
| `bcp47` | BCP47 | Best Current Practice 47 | Best Current Practice 47 |
| `grsType` | GRS | GoodRelax Scheduler | GoodRelax Scheduler |
| `taskUidField` | UID | Unique Identifier | 一意な識別子 |
