# BGQA125 の別紙: 問題無しとした 335 語を初見の AI が当てた結果

作成 2026-12-27（JST）。BGQA125（[goodrelax-qa-b125-words-guessed-by-new-ai.md](goodrelax-qa-b125-words-guessed-by-new-ai.md)）の別紙。問いはありません。

- やり方: 名・部品の種類・「日程表を編集するアプリ」の 1 行だけを、初見の AI（Sonnet 5.5）に渡した。定義・リポジトリ・ファイルは渡していない。1 回目は 7 本に 53〜63 語ずつ、2 回目は外れた語と自信 低の語を別の 2 本に渡した。
- 判定: 席（Opus 5.5）が、develop（`0686563a`）の用語集の定義とコードの中身に照らして、合う・一部だけ合う・外れる、に分けた。AI の答えは英語のまま載せる。
- 答えと判定の生データ: `blind/`（`items.json`・`r1/`・`r2/`・`r3/`・`all-words.tsv`）。

| 結果 | 語の数 |
|:---|:---|
| 合う | 295 |
| 一部だけ合う | 27 |
| 外れる（BGQA125 の問 2） | 13 |
| 合計 | 335 |

## 一部だけ合った 27 語（問いにしない）

名の向きは合うが、細部（基準・単位・何の物か）を取り違えた語。名を変えるほどではないと席は見た。定義やコードの注で補える。

| # | 名 | 種類 | 中身（用語集） | 初見の AI の答え（自信） | 何がずれたか |
|:---|:---|:---|:---|:---|:---|
| 1 | `armModeStateMachine.armed.parentTaskArmed` | state of a state machine | Linking child tasks to a parent task is armed. | The parent (summary) task tool is armed, so the next action creates a parent task.（高） | 答えは「親タスクを作る」。中身は子タスクを既存の親タスクに結ぶ道具を構えた状態で、作る物を取り違えた |
| 2 | `milestoneListDisplayStateMachine` | state machine | Whether the list of milestone shapes on the palette is open. | A state machine controlling whether the milestone list view or panel is open.（高） | 答えは「マイルストーンの一覧の表示」。中身はパレットにあるマイルストーンの形の一覧で、何の一覧かが違う |
| 3 | `scaleMessageDisplayStateMachine` | state machine | Whether the short message about the display scale is shown. | A state machine controlling a temporary message about the timeline scale or zoom level.（中） | 答えは「タイムラインの目盛りかズームの知らせ」。中身は画面の表示倍率（display scale）の短い知らせで、ズームとの区別が付かない |
| 4 | `scaleMessageDisplayStateMachine.shown` | state of a state machine | The scale message is shown for a while. | The scale message is displayed, probably briefly after a zoom change or when a zoom limit is reached.（中） | 同上 |
| 5 | `timeShiftDraftStateMachine` | state machine | Whether an amount for the Time Shift has been entered. | A state machine for the draft of shifting a time (a selected task or range) by an amount typed or chosen before it is applied to the schedule.（中） | 答えは「選んだタスクや範囲の時刻をずらす量の下書き」。中身はタイムシフト（スケジュールデータの日時を分の量でずらす）の量の下書きで、何をずらすかが違う |
| 6 | `fontOfActual` | setting value | The text size as a ratio to the Actual Bar height. | Font size of the actual-date text, probably as a ratio of the normal label font.（低）<br>2 回目: The font setting used for the text of actual (as opposed to planned) dates or bars.（中） | 答えは「実績の日付の文字の大きさを、普通の文字に対する比で」。中身は実績バーの高さに対する文字の大きさの比で、基準が違う |
| 7 | `shapeHeightOf` | function | The height of each shape as a ratio to the height of a Plan Bar, looked up by the shape name. | Function returning the drawn height in pixels for a given task shape.（高） | 答えは「形の高さを px で返す関数」。中身は予定バーに対する比 |
| 8 | `groupLevelOfDetailBase` | setting value | The first term of the Group Level of Detail. | Base zoom threshold for showing group depth levels under level-of-detail rendering.（中） | 答えは「グループの深さを出すズームのしきい値の初項」。中身はグループの詳細度の等比数列の初項で、方向は合うが、しきい値の対象が曖昧 |
| 9 | `groupLevelOfDetailRatio` | setting value | The common ratio of the Group Level of Detail. | Multiplier by which the level-of-detail zoom threshold grows for each deeper group level.（中） | 同上（公比） |
| 10 | `dummyOpacity` | setting value | The opacity of the Actual Dummy. | The opacity used to draw dummy items (placeholder or dummy task/dependency shapes).（中） | 答えは「ダミーの項目（仮のタスクや依存線）の濃さ」。中身は実績ダミー（Actual Dummy）の濃さで、何のダミーかが読めない |
| 11 | `grsRelayBuiltAt` | term used in the documentation | The version of GRS Relay: the time of the last commit that changed its contents, kept in the tools' artifact version file and written into the bundle. | A build-time stamp recording when the GRS Relay bundle was built.（中） | 答えは「ビルドした時刻」。中身は中身を最後に変えたコミットの時刻で、名の BuiltAt と中身がずれる |
| 12 | `serverSyncDemoBuiltAt` | term used in the documentation | The version of the server sync demo: the time of the last commit that changed its contents. | A build-time stamp recording when the server sync demo was built.（中） | 同上 |
| 13 | `ParentTaskResolution` | type | How the parent of a task was found: stated in the WBS, or derived. | The outcome of determining which task should be the parent of a task (found, none or ambiguous).（中） | 答えは「親を決めた結果（見つかった・無い・曖昧）」。中身は親の見つけ方（WBS に書いてある・導いた） |
| 14 | `actualMinutesOf` | function | The working minutes between two instants, on the working calendar. | Returns the duration of a task's actual period in minutes.（中） | 答えは「タスクの実績の長さを分で」。中身は 2 つの瞬間の間の稼働分で、実績に限らない |
| 15 | `customColorOf` | function | Reads a stored custom color into its light and dark sides. | Returns the user-defined custom color set on an item or color choice, if any.（中） | 答えは「項目に付けた独自の色を返す」。中身は保存した独自の色を、ライトとダークの 2 つに読む |
| 16 | `shownInstantReader` | function | Makes a reader that turns stored date-times into instants in the shown time zone. | Returns a reader function that gets the instants as they are shown on screen (displayed start or finish) for tasks.（中） | 答えは「画面に出す開始・終了を読む関数」。中身は、保存した日時を表示のタイムゾーンの瞬間に読む関数で、タイムゾーンが抜けた |
| 17 | `textOfFinishSide` | function | Writes a day as a finish date-time, with the project's default finish time. | Formats the finish-side value of an instant as text, so an end boundary shows the correct day.（中） | 答えは「瞬間の終了側の値を文字にする」。中身は日に既定の終了時刻を付けて日時の文字にする（入力は日） |
| 18 | `textOfStartSide` | function | Writes a day as a start date-time, with the project's default start time; a milestone takes the finish time. | Formats the start-side value of an instant as text, so a start boundary shows the correct day.（中） | 同上（開始側） |
| 19 | `workingCalendarOf` | function | The working calendar of the Schedule Data: the one calendar working days are counted with. | Returns the working calendar that applies to a task, resource or project.（高） | 答えは「タスク・資源・プロジェクトに当たる稼働の暦」。中身はスケジュールデータに 1 つの暦で、資源ごとの暦は無い |
| 20 | `workingDayShiftOf` | function | How date-times move, by working days, when the whole schedule is shifted to a new start day. | Shifts a date by a number of working days, or returns how far in working days something moved.（中） | 答えは「日を稼働日でずらす」。中身は全体の開始日を移すときに日時がどう動くか |
| 21 | `shownSpanOf` | function | The span of days shown in the Task Group Lanes. | Returns the date span of an item or view as it is actually displayed.（中） | 答えは「項目かビューの日の範囲」。中身はタスクグループレーンに出す日の範囲 |
| 22 | `taskGroupAnchorIn` | function | Which task group, and where in it, stands at a given height. | Finds the anchor (reference position or element) of a task group within a given layout or document.（低）<br>2 回目: Returns the anchor position or anchor row of a task group within a given layout or list.（低） | 答えは「タスクグループの基準の位置」。中身は、ある高さに立つタスクグループとその中の位置 |
| 23 | `TableView` | type | How one table is shown: the visibility column, the column filters and the sort. | The view state of the left-hand table, such as its columns, width and scroll.（中） | 答えは「左の表の列・幅・スクロール」。中身は表のウィンドウの見え方（表示の列・列のフィルター・並べ替え） |
| 24 | `tableViewOf` | function | The view of one table, read from the document settings. | Derives the table view from the session or screen values.（中） | 答えは「画面の値から表の見え方を導く」。中身は文書の設定から読む |
| 25 | `OpenedFileState` | type | The state of the open file: none, writable, or with its write permission lost. | A type describing the currently opened file, such as its name, handle, format and whether it has unsaved changes.（中） | 答えは「開いたファイルの名前・ハンドル・形式・未保存」。中身は開いたファイルが無い・書ける・書く許しを失った、の 3 つ |
| 26 | `ScreenRenderer` | component | Builds the description of the UI parts outside the schedule. Declares ScreenSurface. (src/adapter/screen-renderer) | A module that builds and draws the whole app screen (header, panels and chart) from the current state.（中） | 答えは「画面全体（チャートを含む）を描く」。中身はスケジュールの絵の外の画面の部品だけ |
| 27 | `ViewerValues` | type | The screen values the picture reads, such as the theme and the guide cursor. | A type holding the viewer's unsaved display values, such as zoom, scroll position and view size.（中） | 答えは「ズーム・スクロール・ビューの大きさ」。中身は絵が読む画面の値（テーマ・ガイドカーソルなど） |

## 当たった 295 語

| # | 名 | 種類 | 初見の AI の答え（自信） |
|:---|:---|:---|:---|
| 1 | `ScreenState` | type | A type describing the current non-persisted state of the editor screen, combining the UI modes and selections held by the state machines.（中） |
| 2 | `armModeStateMachine` | state machine | A state machine tracking which creation tool, if any, is armed so that the next pointer action on the chart creates that item.（高） |
| 3 | `armModeStateMachine.armed` | state of a state machine | The parent state in which some creation tool from the palette is armed.（高） |
| 4 | `armModeStateMachine.armed.taskShapeArmed` | state of a state machine | A task shape is armed, so the next click or drag on the chart creates a task with that shape.（高） |
| 5 | `armModeStateMachine.armed.milestoneShapeArmed` | state of a state machine | A milestone shape is armed, so the next click creates a milestone with that shape.（高） |
| 6 | `armModeStateMachine.armed.dependencyArmed` | state of a state machine | The dependency tool is armed, so the next drag between tasks creates a dependency link.（高） |
| 7 | `armModeStateMachine.armed.highlightBoxArmed` | state of a state machine | The highlight box tool is armed, so the next drag draws an emphasis rectangle on the chart.（高） |
| 8 | `paletteDisplayStateMachine` | state machine | A state machine controlling whether the tool palette is shown, minimized or hidden.（高） |
| 9 | `paletteDisplayStateMachine.shown` | state of a state machine | The tool palette is visible on screen.（高） |
| 10 | `paletteDisplayStateMachine.shown.expanded` | state of a state machine | The palette is shown at full size with all its tool buttons.（高） |
| 11 | `paletteDisplayStateMachine.shown.minimized` | state of a state machine | The palette is shown collapsed to a small bar or title only.（高） |
| 12 | `paletteDisplayStateMachine.hidden` | state of a state machine | The palette is not displayed at all.（高） |
| 13 | `milestoneListDisplayStateMachine.closed` | state of a state machine | The milestone list is not shown.（高） |
| 14 | `milestoneListDisplayStateMachine.open` | state of a state machine | The milestone list is shown.（高） |
| 15 | `fullScreenModeStateMachine` | state machine | A state machine tracking whether the app is in full screen mode.（高） |
| 16 | `fullScreenModeStateMachine.normal` | state of a state machine | The app is displayed in its ordinary window layout, not full screen.（高） |
| 17 | `fullScreenModeStateMachine.full` | state of a state machine | The app or chart is displayed full screen.（高） |
| 18 | `watermarkDisplayStateMachine` | state machine | A state machine controlling whether a watermark is displayed over the chart.（高） |
| 19 | `watermarkDisplayStateMachine.shown` | state of a state machine | The watermark is visible.（高） |
| 20 | `watermarkDisplayStateMachine.hidden` | state of a state machine | The watermark is not visible.（高） |
| 21 | `propertiesPanelContentStateMachine` | state machine | A state machine deciding what the properties panel shows: nothing, the selected item or the document settings.（高） |
| 22 | `propertiesPanelContentStateMachine.hidden` | state of a state machine | The properties panel is not shown.（中） |
| 23 | `propertiesPanelContentStateMachine.selectionDisplayed` | state of a state machine | The properties panel shows the properties of the currently selected item or items.（高） |
| 24 | `propertiesPanelContentStateMachine.documentSettingsDisplayed` | state of a state machine | The properties panel shows document-wide settings.（高） |
| 25 | `dualCursorModeStateMachine` | state machine | A state machine for a two-cursor measurement mode in which two date cursors are placed to read the interval between them.（高） |
| 26 | `dualCursorModeStateMachine.off` | state of a state machine | Dual cursor mode is inactive.（高） |
| 27 | `dualCursorModeStateMachine.on` | state of a state machine | Dual cursor mode is active.（高） |
| 28 | `dualCursorModeStateMachine.on.placingCursorA` | state of a state machine | Dual cursor mode is waiting for the user to place the first cursor (A) on a date.（高） |
| 29 | `dualCursorModeStateMachine.on.placingCursorB` | state of a state machine | Dual cursor mode is waiting for the user to place the second cursor (B) on a date.（高） |
| 30 | `scaleMessageDisplayStateMachine.hidden` | state of a state machine | The scale message is not displayed.（高） |
| 31 | `tooltipDisplayStateMachine` | state machine | A state machine controlling whether hover tooltips may appear.（高） |
| 32 | `tooltipDisplayStateMachine.allowed` | state of a state machine | Tooltips are permitted to appear on hover.（高） |
| 33 | `tooltipDisplayStateMachine.dismissed` | state of a state machine | The tooltip has been dismissed (for example with Escape) and stays suppressed until the pointer moves to another target.（中） |
| 34 | `helpDisplayStateMachine` | state machine | A state machine controlling the visibility and window size of the help window.（高） |
| 35 | `helpDisplayStateMachine.hidden` | state of a state machine | The help window is closed.（高） |
| 36 | `helpDisplayStateMachine.shown` | state of a state machine | The help window is open.（高） |
| 37 | `helpDisplayStateMachine.shown.normal` | state of a state machine | The help window is open at its ordinary size.（高） |
| 38 | `helpDisplayStateMachine.shown.minimized` | state of a state machine | The help window is collapsed to a minimized bar.（高） |
| 39 | `helpDisplayStateMachine.shown.maximized` | state of a state machine | The help window is enlarged to fill the screen or app area.（高） |
| 40 | `dropCueDisplayStateMachine` | state machine | A state machine controlling a visual cue that indicates where something dragged can be dropped, probably files dragged onto the app.（中） |
| 41 | `dropCueDisplayStateMachine.hidden` | state of a state machine | No drop cue is displayed.（高） |
| 42 | `dropCueDisplayStateMachine.shown` | state of a state machine | The drop cue is displayed while a drag is over a valid target.（中） |
| 43 | `timeShiftDraftStateMachine.empty` | state of a state machine | The draft state in which no shift amount has been entered yet.（中） |
| 44 | `timeShiftDraftStateMachine.amountHeld` | state of a state machine | The draft state in which an entered shift amount (for example a number of days) is being held before being applied.（中） |
| 45 | `wholeScheduleShiftDraftStateMachine` | state machine | A state machine for the draft of shifting every date in the whole schedule at once.（高） |
| 46 | `wholeScheduleShiftDraftStateMachine.empty` | state of a state machine | The draft state in which nothing has been entered yet for the whole-schedule shift.（中） |
| 47 | `wholeScheduleShiftDraftStateMachine.dateHeld` | state of a state machine | The draft state in which a date (probably the new start or base date for the whole schedule) is held, awaiting application.（中） |
| 48 | `calendarDraftStateMachine` | state machine | A state machine for the draft of edits to the working calendar (non-working days, holidays) before they are applied to the document.（中） |
| 49 | `calendarDraftStateMachine.untouched` | state of a state machine | The calendar draft state in which the user has not changed anything in the calendar settings.（高） |
| 50 | `calendarDraftStateMachine.drafted` | state of a state machine | The calendar draft state in which the user has made calendar changes that are pending and not yet applied.（高） |
| 51 | `changeDeliveryStateMachine` | state machine | A state machine that controls delivering document changes to listeners or subscribers (such as an agent or external client), one batch at a time.（中） |
| 52 | `changeDeliveryStateMachine.idle` | state of a state machine | The state in which no change is currently being delivered.（高） |
| 53 | `changeDeliveryStateMachine.delivering` | state of a state machine | The state in which a change notification is being sent to recipients, so further changes probably wait or are refused.（中） |
| 54 | `pointerPressStateMachine` | state machine | A state machine tracking a mouse or touch press from button down to release.（高） |
| 55 | `pointerPressStateMachine.notPressed` | state of a state machine | The state in which the pointer button is not held down.（高） |
| 56 | `pointerPressStateMachine.changingDocument` | state of a state machine | The state in which the current press is performing an edit of the document, such as dragging a task bar.（高） |
| 57 | `pointerPressStateMachine.viewingDocument` | state of a state machine | The state in which the current press only affects the view, such as panning, scrolling or range selection, without editing the document.（高） |
| 58 | `taskGroupGrabStateMachine` | state machine | A state machine for grabbing a task group (a group row) and dragging it to move or reorder it.（高） |
| 59 | `taskGroupGrabStateMachine.notGrabbed` | state of a state machine | The state in which no task group is grabbed.（高） |
| 60 | `taskGroupGrabStateMachine.grabbed` | state of a state machine | The state in which a task group is currently grabbed.（高） |
| 61 | `taskGroupGrabStateMachine.grabbed.grabPressed` | state of a state machine | The substate in which the group has been pressed but the pointer has not yet moved far enough to count as a drag.（高） |
| 62 | `taskGroupGrabStateMachine.grabbed.carrying` | state of a state machine | The substate in which the grabbed task group is being dragged along with the pointer toward a drop position.（高） |
| 63 | `fileOperationStateMachine` | state machine | A state machine that sequences file operations such as opening, importing, merging and saving the schedule document.（高） |
| 64 | `fileOperationStateMachine.idle` | state of a state machine | The state in which no file operation is in progress.（高） |
| 65 | `fileOperationStateMachine.readingDocumentFile` | state of a state machine | The state in which a chosen document file is being read and parsed.（高） |
| 66 | `fileOperationStateMachine.awaitingOpenChoice` | state of a state machine | The state waiting for the user to choose how to open the read file, such as replacing the current document or merging into it.（中） |
| 67 | `fileOperationStateMachine.awaitingDiscardAnswer` | state of a state machine | The state waiting for the user to answer whether unsaved edits may be discarded.（高） |
| 68 | `fileOperationStateMachine.importingDocument` | state of a state machine | The state in which the content of the file is being imported into the app as the document.（中） |
| 69 | `fileOperationStateMachine.awaitingMergeMapping` | state of a state machine | The state waiting for the user to specify how items in the incoming document map to existing ones (such as resources or columns) before merging.（高） |
| 70 | `fileOperationStateMachine.writingDocumentFile` | state of a state machine | The state in which the document is being written out to a file (save or export).（高） |
| 71 | `confirmationStateMachine` | state machine | A state machine for asking the user a yes/no confirmation question and handling the answer.（高） |
| 72 | `confirmationStateMachine.notAsked` | state of a state machine | The state in which no confirmation question is open.（高） |
| 73 | `confirmationStateMachine.questionAsked` | state of a state machine | The state in which a confirmation question is shown and awaits the user's answer.（高） |
| 74 | `unsavedEditsStateMachine` | state machine | A state machine tracking whether the document has edits not yet saved to a file.（高） |
| 75 | `unsavedEditsStateMachine.nothingUnsaved` | state of a state machine | The state in which all edits are saved (the document is clean).（高） |
| 76 | `unsavedEditsStateMachine.editsUnsaved` | state of a state machine | The state in which there are edits not yet saved (the document is dirty).（高） |
| 77 | `createdTaskNamingStateMachine` | state machine | A state machine for naming a task right after it has been created, with an inline name entry.（高） |
| 78 | `createdTaskNamingStateMachine.idle` | state of a state machine | The state in which no newly created task is being named.（高） |
| 79 | `createdTaskNamingStateMachine.namingCreatedTask` | state of a state machine | The state in which the user is typing the name of a just-created task.（高） |
| 80 | `createdTaskNamingStateMachine.createdNameEnded` | state of a state machine | The state just after naming of the created task has ended (committed or cancelled), probably so a follow-up action such as the ending key press is handled.（低）<br>2 回目: The state reached when the naming of a newly created task has finished, by being confirmed or cancelled.（中） |
| 81 | `fieldEditStateMachine` | state machine | A state machine for in-place editing of a single field, such as a table cell or property input.（高） |
| 82 | `fieldEditStateMachine.idle` | state of a state machine | The state in which no field is being edited.（高） |
| 83 | `fieldEditStateMachine.fieldFocusWanted` | state of a state machine | The state in which editing of a field has been requested and focus still has to be moved to its input.（高） |
| 84 | `fieldEditStateMachine.editingField` | state of a state machine | The state in which the user is editing a field that has focus.（高） |
| 85 | `selectionStateMachine` | state machine | A state machine tracking which schedule objects are selected.（高） |
| 86 | `selectionStateMachine.nothingSelected` | state of a state machine | The state in which the selection is empty.（高） |
| 87 | `selectionStateMachine.objectsSelected` | state of a state machine | The state in which one or more objects are selected.（高） |
| 88 | `interactionRecordingStateMachine` | state machine | A state machine for recording the user's interactions (an operation log, for example for debugging or replay).（高） |
| 89 | `interactionRecordingStateMachine.notRecording` | state of a state machine | The state in which user interactions are not being recorded.（高） |
| 90 | `interactionRecordingStateMachine.recordingInteractions` | state of a state machine | The state in which user interactions are being recorded.（高） |
| 91 | `agentApiEnablingStateMachine` | state machine | A state machine for turning on and off the API that lets an AI agent operate the app.（高） |
| 92 | `agentApiEnablingStateMachine.disabled` | state of a state machine | The state in which the agent API is turned off.（高） |
| 93 | `agentApiEnablingStateMachine.enabled` | state of a state machine | The state in which the agent API is turned on and accepts agent requests.（高） |
| 94 | `treeStateMachine` | state machine | A state machine for a tree view's behaviour, probably the task hierarchy (expanding, collapsing), or else the top-level tree of all state machines.（低）<br>2 回目: The state machine that manages the task tree's state, such as expanding, collapsing and selecting rows.（中） |
| 95 | `pxPerDayAt1x` | setting value | Number of screen pixels one day occupies on the time axis at 1x zoom.（高） |
| 96 | `actualOfPlan` | setting value | Size ratio of the actual (progress) bar relative to the planned bar, likely its height.（中） |
| 97 | `thinFontScale` | setting value | Multiplier that shrinks the font for thin bars or shapes.（中） |
| 98 | `shapeHeightOf.rectangle` | setting value | Height ratio of the rectangle bar shape relative to the base row or bar height.（高） |
| 99 | `shapeHeightOf.chevron` | setting value | Height ratio of the chevron shape relative to the base bar height.（高） |
| 100 | `shapeHeightOf.arrow` | setting value | Height ratio of the arrow shape relative to the base bar height.（高） |
| 101 | `shapeHeightOf.milestone` | setting value | Height (size) ratio of the milestone marker shape.（高） |
| 102 | `dependencyLagDefault` | setting value | Default lag in days given to a newly created dependency.（高） |
| 103 | `resumeArmOfMarker` | setting value | Length of the resume marker's arm (stem) as a ratio of the marker size.（中） |
| 104 | `resumeHeadOfMarker` | setting value | Size of the resume marker's arrowhead as a ratio of the marker size.（中） |
| 105 | `labelHaloOfFont` | setting value | Width of the label's halo (outline) as a ratio of the font size.（高） |
| 106 | `taskGroupTitleTopScale` | setting value | Font scale factor for the task group title at the top level.（低）<br>2 回目: The scale factor applied to the font size of the title of the top-level task group, relative to the base text size.（中） |
| 107 | `fontSizeStepSizes.S` | setting value | Font size in pixels for the Small step.（高） |
| 108 | `fontSizeStepSizes.M` | setting value | Font size in pixels for the Medium step.（高） |
| 109 | `fontSizeStepSizes.L` | setting value | Font size in pixels for the Large step.（高） |
| 110 | `chevronNotchOfHeight` | setting value | Depth of the chevron's notch as a ratio of the shape height.（高） |
| 111 | `chevronNotchOfWidth` | setting value | Upper limit of the chevron notch depth as a ratio of the shape width.（高） |
| 112 | `arrowHeadOfSpan` | setting value | Arrowhead length of the arrow shape as a ratio of its total span length.（高） |
| 113 | `starInnerOfOuter` | setting value | Ratio of the star marker's inner radius to its outer radius.（高） |
| 114 | `rulerTierPxPerDayMonth` | setting value | Pixels-per-day threshold at which the time ruler switches to the month tier.（高） |
| 115 | `rulerTierPxPerDayWeek` | setting value | Pixels-per-day threshold at which the time ruler switches to the week tier.（高） |
| 116 | `rulerTierPxPerDayDay` | setting value | Pixels-per-day threshold at which the time ruler switches to the day tier.（高） |
| 117 | `stackSafetyCap` | setting value | Maximum number of iterations or lanes when stacking overlapping tasks, as a safety stop.（高） |
| 118 | `themePreference` | setting value | User's choice of color theme (light, dark, or follow the system).（高） |
| 119 | `zoomStep` | setting value | Factor by which one zoom-in or zoom-out action changes the zoom.（高） |
| 120 | `zoomMin` | setting value | Minimum allowed zoom factor.（高） |
| 121 | `zoomMax` | setting value | Maximum allowed zoom factor.（高） |
| 122 | `pinnedTaskGroupMax` | setting value | Maximum number of task groups that can be pinned at once.（高） |
| 123 | `screenValues.dualCursor` | screen value | Current state of the two-line dual cursor used to measure between two dates.（中） |
| 124 | `guideCursorMode` | setting value | Which style of guide cursor follows the pointer (e.g. off, vertical line, crosshair).（中） |
| 125 | `screenLanguage` | setting value | Language of the user interface.（高） |
| 126 | `helpLanguage` | setting value | Language in which the help content is shown.（高） |
| 127 | `importMaxBytes` | setting value | Maximum size in bytes of a file accepted for import.（高） |
| 128 | `importMaxItems` | setting value | Maximum number of items accepted in one import.（高） |
| 129 | `importMaxDepth` | setting value | Maximum nesting depth allowed in imported data.（高） |
| 130 | `importMinDate` | setting value | Earliest date accepted on import.（高） |
| 131 | `importMaxDate` | setting value | Latest date accepted on import.（高） |
| 132 | `maxGroupDepth` | setting value | Maximum depth of the task group hierarchy.（高） |
| 133 | `planActualGuideWeight` | setting value | The line width (stroke thickness, likely in px) of the guide line connecting a task's planned shape to its actual shape.（中） |
| 134 | `planActualGuidePattern` | setting value | The dash pattern (solid, dashed or dotted) of the guide line linking planned and actual bars.（高） |
| 135 | `planActualGuideColor` | setting value | The color of the guide line linking planned and actual bars.（高） |
| 136 | `watermarkOpacity` | setting value | The opacity (0 to 1) of the watermark drawn over the chart or screen.（高） |
| 137 | `iconHintDelayMs` | setting value | The delay in milliseconds of hovering over an icon before its tooltip hint appears.（高） |
| 138 | `grsApp` | term used in the documentation | The name of the app itself (GR Scheduler's single-file web application) or its global object/namespace.（低）<br>2 回目: The name for the GRS scheduler application itself, possibly its identifier in exchanged data or a global object.（中） |
| 139 | `grsRelayBundle` | term used in the documentation | The packaged build output (bundled file) of the GRS Relay.（中） |
| 140 | `grsRelayScript` | term used in the documentation | The script file that implements or launches the GRS Relay.（中） |
| 141 | `serverSyncDemo` | term used in the documentation | A demo build or sample showing synchronization of the schedule with a server.（中） |
| 142 | `releaseTag` | term used in the documentation | The Git tag naming a released version of the app.（中） |
| 143 | `DocumentModel` | component | The module holding the schedule document data model and the operations on it.（高） |
| 144 | `CalendarDay` | type | A calendar date (year, month, day) with no time of day.（高） |
| 145 | `DateTimeSide` | type | Which end of a date-time span is meant, start or end.（低）<br>2 回目: A type saying which side of a date-time range is meant, start or end.（中） |
| 146 | `DaySpanTooWide` | type | An error result saying the span between two days exceeds the allowed limit for counting.（中） |
| 147 | `Document` | type | The whole saved schedule document, containing the schedule and its settings.（高） |
| 148 | `DocumentSettings` | type | The settings stored inside a document, such as calendar, time zone and display options.（高） |
| 149 | `DualCursorSide` | type | Which of the two cursors in dual-cursor (two date lines) mode is meant.（中） |
| 150 | `EditHistory` | type | The undo and redo stacks of past document states or commands.（高） |
| 151 | `EscapeTarget` | type | The thing that pressing Escape would close or cancel next, such as a dialog, mode or selection.（高） |
| 152 | `HistoryLimits` | type | The limits on undo history, such as maximum number of steps or size.（高） |
| 153 | `ItemRef` | type | A reference to an item in the document by its kind and id.（高） |
| 154 | `NoWorkingDayReached` | type | An error result saying a search for a working day found none within the limit.（高） |
| 155 | `RememberedActual` | type | A stored copy of a task's actual dates or progress, kept so they can be restored after being cleared.（中） |
| 156 | `Schedule` | type | The schedule content itself: tasks, rows, dependencies and related items.（高） |
| 157 | `WindowName` | type | The name identifying one of the app's windows or panels.（中） |
| 158 | `WorkingCalendar` | type | The calendar defining working days, weekly days off and holidays.（高） |
| 159 | `actualInstantsOf` | function | Returns the start and end instants of a task's actual (performed) period.（高） |
| 160 | `actualLastDay` | function | Returns the last calendar day covered by a task's actual period.（高） |
| 161 | `actualLengthOf` | function | Returns the length of a task's actual period, probably in working days.（中） |
| 162 | `calendarDaysBetween` | function | Returns the number of calendar days between two dates, counting non-working days too.（高） |
| 163 | `compareDays` | function | Compares two days and returns a negative, zero or positive number for ordering.（高） |
| 164 | `dayOf` | function | Extracts the calendar day from a date or date-time value.（高） |
| 165 | `dayOfInstant` | function | Returns the calendar day on which a given instant falls, in a given time zone.（高） |
| 166 | `delayFixCommands` | function | Builds the edit commands that apply a proposed fix for a schedule delay.（高） |
| 167 | `delayFixProposalRows` | function | Builds the display rows listing proposed delay fixes for the user to review.（高） |
| 168 | `diagnoseDelay` | function | Analyzes the schedule to find which tasks are delayed, by how much and why.（高） |
| 169 | `earliestPlanStartDayOf` | function | Returns the earliest planned start day among the given tasks or the whole schedule.（高） |
| 170 | `emptyHistory` | function | Creates an empty undo/redo history.（高） |
| 171 | `emptySelection` | function | Creates a selection with nothing selected.（高） |
| 172 | `escapeTarget` | function | Returns which element or state the Escape key should close or cancel next, given what is currently open or in progress.（中） |
| 173 | `instantAfterWorkingMinutes` | function | Returns the point in time reached after adding a given number of working minutes to a start instant, skipping non-working time per the calendar.（高） |
| 174 | `instantOf` | function | Converts a date or date-time text or value into an absolute instant (timestamp).（中） |
| 175 | `instantOnSide` | function | Returns the instant for a day taken on a given side (start or finish), e.g. the day's working start or working end time.（中） |
| 176 | `instantOnSideReader` | function | Builds and returns a reader function that gets the instant on a given side for many values, with calendar or time zone already bound.（中） |
| 177 | `isNonRecurringException` | function | Returns true if a calendar exception applies only once (no recurrence pattern).（高） |
| 178 | `isRecommendedDelayFix` | function | Returns true if a proposed delay fix is the one marked as recommended among the alternatives.（中） |
| 179 | `isSameDay` | function | Returns true if two instants or dates fall on the same calendar day.（高） |
| 180 | `isSameWorkingTimeSet` | function | Returns true if two sets of working time intervals are identical.（高） |
| 181 | `lastDayForLength` | function | Returns the last (finish) day of a task that starts on a given day and has a given length in working days.（中） |
| 182 | `minutesPerWorkingDayOf` | function | Returns how many working minutes make up one working day for a given calendar or project.（高） |
| 183 | `progressStatus` | function | Returns a task's progress state, such as not started, on track, delayed or complete, relative to a status date.（中） |
| 184 | `plannedDurationMinutesOf` | function | Returns a task's planned duration in working minutes.（高） |
| 185 | `plannedInstantsOf` | function | Returns a task's planned start and finish as instants.（高） |
| 186 | `progressMarkerOf` | function | Returns the progress marker (symbol or position on the bar or progress line) for a task.（中） |
| 187 | `proposeDelayFixes` | function | Generates candidate schedule changes that would recover or resolve delayed tasks.（高） |
| 188 | `scheduleViolations` | function | Returns the list of places where the schedule breaks its rules, such as dependencies or constraints not being met.（高） |
| 189 | `searchRowsOf` | function | Builds the list of rows to show in a search result, or the searchable rows of tasks.（中） |
| 190 | `selectionWith` | function | Returns a new selection that includes a given item added to (or toggled in) the current selection.（中） |
| 191 | `sideOfTaskColumn` | function | Returns whether a given task table column shows a start-side or a finish-side value.（中） |
| 192 | `taskByUid` | function | Looks up and returns the task with a given unique ID.（高） |
| 193 | `taskUidsIn` | function | Returns the unique IDs of the tasks contained in a given set of items such as a selection or rows.（高） |
| 194 | `textOfDay` | function | Formats a day as its display or file text.（高） |
| 195 | `textOfDayEnd` | function | Returns the date-time text for the end of a given day.（中） |
| 196 | `textOfDayStart` | function | Returns the date-time text for the start of a given day.（中） |
| 197 | `textOfInstant` | function | Formats an instant as date-time text.（高） |
| 198 | `workingSpansReader` | function | Returns a reader that gives the working time spans (intervals) for a given day or range under a calendar.（中） |
| 199 | `workingTimeSetOf` | function | Returns the set of working time intervals that applies to a given day or weekday in a calendar.（中） |
| 200 | `workingTimesBreach` | function | Checks a list of working time intervals and returns how it breaks the rules, such as overlap or end before start, if at all.（高） |
| 201 | `LayoutEngine` | component | Module that computes the positions and sizes of rows, bars, lines and other chart elements on screen.（高） |
| 202 | `BarGeometry` | type | Type holding the position and size in pixels of a task's bar on the chart.（高） |
| 203 | `Hit` | type | Type describing what was found under the pointer by hit testing, such as a bar, its edge or a dependency line.（高） |
| 204 | `Point` | type | Type for an x, y coordinate pair in screen pixels.（高） |
| 205 | `ScreenRect` | type | Type for a rectangle on screen given by position, width and height in pixels.（高） |
| 206 | `ScreenRegions` | type | Type listing the rectangles of the main areas of the screen, such as table, timescale header and chart.（高） |
| 207 | `TaskGroupPlacement` | type | Type giving where a task group is placed in the layout, such as its vertical position and height.（中） |
| 208 | `cursorInstantAtX` | function | Returns the instant that the cursor's x coordinate corresponds to on the timeline, likely snapped for editing.（高） |
| 209 | `dateAtX` | function | Returns the date at a given horizontal pixel position on the timeline.（高） |
| 210 | `dependencyEndAtPointer` | function | Returns which dependency end (task and start or finish side) the pointer is currently over, used when drawing a link.（中） |
| 211 | `dependencyStartOfHit` | function | Returns the starting task end of a new dependency from a hit result, if that hit can start a link.（中） |
| 212 | `displayRatioOf` | function | Returns the display scaling ratio (zoom or device pixel ratio) used to draw the screen.（中） |
| 213 | `fitZoom` | function | Computes the zoom level (scale) at which the schedule's content fits the visible view.（中） |
| 214 | `fixedFitSpanOf` | function | Returns the time span or extent to use for a fit when it is fixed (e.g. a user-specified date range) instead of derived from the content.（低）<br>2 回目: Returns the date span (start and end) used to fit the chart to a fixed range.（中） |
| 215 | `grabSizesOf` | function | Returns the pixel sizes of the grab (hit) handles for an item, such as its resize edges.（中） |
| 216 | `hasRoomBelowPinsIn` | function | Returns whether there is still space to show rows below the pinned rows in a given area.（中） |
| 217 | `itemAtPointer` | function | Returns the schedule item (task, milestone, etc.) under the pointer position, if any.（高） |
| 218 | `keptInViewByTreeState` | function | Tells which rows or items must stay visible because of the tree's expand/collapse or selection state.（低）<br>2 回目: Returns the rows or items that the tree's expand and collapse state keeps visible in the view.（低） |
| 219 | `regionAtPointer` | function | Returns which screen region (table, timeline, header, etc.) the pointer is over.（高） |
| 220 | `snappedInstantAtX` | function | Converts a horizontal pixel position to an instant on the time axis, snapped to the grid unit.（高） |
| 221 | `taskPlacement` | function | Returns where a task is placed: its row and horizontal/vertical geometry on the chart.（中） |
| 222 | `timeAxisOf` | function | Returns the time axis (date-to-pixel mapping and scale) of a view or layout.（中） |
| 223 | `xFromDay` | function | Converts a day number or date to a horizontal pixel coordinate on the timeline.（高） |
| 224 | `AdvanceScreenSession` | component | Module that advances the screen session state in response to a session event.（中） |
| 225 | `PropertiesSubject` | type | The thing whose properties the properties panel is showing (task, group, link, etc.).（高） |
| 226 | `ScreenSession` | type | The unsaved state of one screen session, such as selection, modes and view.（中） |
| 227 | `ScreenValues` | type | The collection of unsaved screen values (scroll, zoom, panel visibility and so on).（高） |
| 228 | `ScreenValuesEvent` | type | An event that changes the screen values.（高） |
| 229 | `SessionEvent` | type | An event fed into the screen session (user input or notification) that advances its state.（中） |
| 230 | `armedOf` | function | Returns the currently armed tool or mode (what the next click will create or do) from the session.（中） |
| 231 | `ApplyDocumentChange` | component | Module that applies a change to the held document and records and announces it.（高） |
| 232 | `ChangeAudience` | type | Who is to be notified of a document change (e.g. UI, watchers, external agent).（中） |
| 233 | `DocumentHolder` | type | The object that holds the current document and lets it be read and replaced.（高） |
| 234 | `ReplaceOutcome` | type | The result of attempting to replace the whole document: success or refusal.（高） |
| 235 | `ReplacementCall` | type | The arguments of a request to replace the held document.（中） |
| 236 | `ReplacementRefusal` | type | The reason a document replacement was refused.（高） |
| 237 | `applyDocumentChange` | function | Applies a change to the current document and returns the outcome or a refusal.（高） |
| 238 | `replaceDocument` | function | Swaps the whole held document for another one.（高） |
| 239 | `ChooseStartupDocument` | component | Module that decides which document to open at startup (e.g. saved, linked or blank).（高） |
| 240 | `EditDocument` | component | Module that turns an edit command into changes to the document.（高） |
| 241 | `SettingsLimits` | type | The minimum and maximum bounds that setting values must stay within.（中） |
| 242 | `editDocument` | function | Executes one edit command on the document and returns the changes or a refusal.（高） |
| 243 | `searchJumpCommands` | function | Returns the commands needed to jump to a search result.（中） |
| 244 | `searchJumpReachOf` | function | Determines what must be expanded or scrolled for a searched item to be reachable on screen.（中） |
| 245 | `searchJumpWrites` | function | Returns the state writes (scroll, expand, select) that perform a jump to a search result.（中） |
| 246 | `shownTasksRevealWrites` | function | Returns the writes that make the given tasks visible, such as unfolding their parent groups.（中） |
| 247 | `ImportDocument` | component | Module that imports an external file or data into a document.（高） |
| 248 | `ImportRequest` | type | The input of an import: the source data and its format or options.（高） |
| 249 | `importDocument` | function | Parses, validates and loads external data as a document or into it.（高） |
| 250 | `NotifyChangeWatchers` | component | Module that informs subscribers that the document has changed.（高） |
| 251 | `RedoEdit` | component | Module that re-applies the last undone edit.（高） |
| 252 | `UndoEdit` | component | Module that reverts the last edit.（高） |
| 253 | `HeldDocument` | type | The document currently held, possibly with its revision or history metadata.（中） |
| 254 | `ValidateImportedDocument` | component | Module that checks imported data against the schema and rules before it is accepted.（高） |
| 255 | `AgentApiEndpoint` | component | Module exposing an API through which an AI agent reads and edits the document.（高） |
| 256 | `answerRelayedCall` | function | Handles an agent API call relayed from another process or window and returns the answer.（中） |
| 257 | `ClipboardGateway` | component | A module that reads from and writes to the system clipboard on behalf of the app, sitting between app logic and the platform clipboard.（中） |
| 258 | `Clipboard` | interface | The abstract contract for reading and writing clipboard contents, implemented by a platform adapter such as BrowserClipboard.（高） |
| 259 | `DocumentCodec` | component | A module that converts the schedule document to and from its serialized file formats (such as JSON and MS Project XML).（高） |
| 260 | `jsonFromDocument` | function | Serializes a schedule document and returns it as a JSON string.（高） |
| 261 | `mspdiFromDocument` | function | Serializes a schedule document and returns it as MSPDI (Microsoft Project XML) text.（高） |
| 262 | `FileGateway` | component | A module that handles opening and saving schedule files through a file store.（高） |
| 263 | `FileStore` | interface | The abstract contract for picking, reading and writing files, implemented by a platform adapter.（高） |
| 264 | `OpenRoute` | type | A type naming how a file is being opened, such as via a file picker, drag and drop, or a handed-over handle.（中） |
| 265 | `ImageExporter` | component | A module that exports the schedule chart as an image file such as SVG or PNG.（高） |
| 266 | `RasterFaultReason` | type | A union of reason codes for why turning the SVG into a raster image failed, such as being too large or a canvas error.（高） |
| 267 | `Rasterizer` | interface | The abstract contract for converting SVG into a bitmap image such as PNG.（高） |
| 268 | `exportSvg` | function | A function that produces the SVG file text of the schedule for export.（高） |
| 269 | `InputCommandTranslator` | component | A module that translates human keyboard and pointer input into app editing commands.（高） |
| 270 | `HumanInput` | type | A union type of raw user input events, such as pointer, keyboard and wheel input.（高） |
| 271 | `PointerInput` | type | A type describing one mouse, touch or pen event with its position, button and modifier keys.（高） |
| 272 | `McpToolTranslator` | component | A module that translates MCP tool calls from an AI into app commands and formats the results.（高） |
| 273 | `AppHeaderItems` | type | A type listing the data shown in the app header bar, such as title, file name and buttons.（中） |
| 274 | `DisplayLanguage` | type | The type of the UI display language choice, such as Japanese or English.（高） |
| 275 | `FieldCommit` | type | A type for a confirmed edit of an input field, carrying which field and the new value to apply.（中） |
| 276 | `ScreenPart` | type | A union naming the regions of the screen, such as header, task table, chart or dialog.（中） |
| 277 | `ScreenSurface` | interface | The abstract contract for the surface that displays the non-chart screen UI and is implemented by DomScreenSurface.（中） |
| 278 | `ScreenView` | type | A type holding everything needed to draw the screen at one moment, as a view model.（中） |
| 279 | `SearchFilterChange` | type | A type describing one change to the search or filter conditions.（高） |
| 280 | `TaskGroupTitle` | type | A type for the title label of a task group as drawn on screen, with its text and position or level.（中） |
| 281 | `taskGroupTitleFontPxOf` | function | Returns the font size in pixels for a task group title, probably based on its hierarchy level.（高） |
| 282 | `SvgRenderer` | component | A module that renders the schedule chart as SVG.（高） |
| 283 | `SvgSurface` | interface | The abstract contract for the surface where the generated SVG is displayed, implemented by DomSvgSurface.（高） |
| 284 | `colorOf` | function | Returns the color string to use for a given color key or item.（中） |
| 285 | `svgFromSchedule` | function | Builds and returns the SVG drawing of the chart from the schedule data.（高） |
| 286 | `BrowserClipboard` | component | The browser implementation of the Clipboard interface using the web clipboard API.（高） |
| 287 | `CanvasRasterizer` | component | The browser implementation of Rasterizer that draws SVG onto a canvas to produce a PNG.（高） |
| 288 | `DomInputSource` | component | A module that listens to DOM events and turns them into HumanInput values.（高） |
| 289 | `DomScreenSurface` | component | The DOM implementation of ScreenSurface that writes the screen UI into HTML elements.（高） |
| 290 | `DomSvgSurface` | component | The DOM implementation of SvgSurface that puts the chart SVG into the page.（高） |
| 291 | `FileSystemAccessFileStore` | component | The FileStore implementation using the browser File System Access API.（高） |
| 292 | `McpRelayServer` | component | A local server that relays MCP requests between an AI client and the app running in the browser.（高） |
| 293 | `SingleHtmlShell` | component | The single self-contained HTML file shell that bundles and boots the whole app.（高） |
| 294 | `AI Agent` | term used in the documentation | The AI model acting as an agent that reads and edits the schedule through MCP tools.（中） |
| 295 | `AI App` | term used in the documentation | The host application the user runs the AI in (such as Claude Desktop) that connects to the app over MCP.（中） |
