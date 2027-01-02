# Public entry index

> GENERATED -- do not edit by hand. Sources: `src/` (what is exported) and
> `docs/spec/_source/published-entries.json` (table T-064: what is published and why).
> Rebuild: `npm run gen` / detect drift: `npm run gen:check`
> (`python tools/generate_public_entry_index.py`).

Search this file for the words and the types of the job BEFORE writing a helper (CR-581).

- **entry** -- the component's public entry exports it. Another component may import it
  if table T-061 and the component figure allow the edge. `T-064` names its row when
  table T-064 publishes it; `--` means the entry exports it but table T-064 does not.
- **file only** -- a file of the folder exports it and the entry does not. To use it
  from another component, re-export it from the entry and add it as a member of its
  row in `docs/spec/_source/published-entries.json`, then `npm run gen`.
- A private function is not listed. Publish it the same way instead of copying it.

## Schedule (PI-1, `src/entity/document-model/schedule/schedule.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `actualEndOf` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#actualEndOf` | PI-1 | 実績の終わりの日時。 |
| `actualInstantsOf` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#actualInstantsOf` | PI-1 | 実績の始まりと終わりの瞬間の対。 |
| `actualLastDay` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#actualLastDay` | PI-1 | 実績の覆う最後の日（`FR-054` の 表 T-606 の `IMPS-766`）。 |
| `actualLengthOf` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#actualLengthOf` | PI-1 | 実績の長さ。 |
| `actualMinutesOf` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#actualMinutesOf` | PI-1 | 実績の長さ（分）。 |
| `ActualToPlannedDurationPercentOf` | entry | type | `src/entity/document-model/schedule/progress-status.ts#ActualToPlannedDurationPercentOf` | -- | type ActualToPlannedDurationPercentOf = (task: Task) => number |
| `Assignment` | entry | interface | `src/entity/document-model/schedule/schedule-entities.ts#Assignment` | PI-1 | 型。 |
| `BaselineTask` | entry | interface | `src/entity/document-model/schedule/schedule-entities.ts#BaselineTask` | PI-1 | 型。 |
| `baselineTaskOf` | entry | function | `src/entity/document-model/schedule/schedule.ts#baselineTaskOf` | PI-1 | タスクの今の予定を写した前回予定の 1 行（表 T-755 の `IMPS-2129`）。 |
| `blankTaskStyle` | entry | function | `src/entity/document-model/schedule/schedule.ts#blankTaskStyle` | PI-1 | 色も形も誰も選んでいない `Task` の見た目 —— テーマの塗りと線、1 px の線、その種の既定の形（`AT-100`・`AT-101`） |
| `blockerRowOf` | entry | function | `src/entity/document-model/schedule/delay-diagnosis.ts#blockerRowOf` | PI-1 | 診断阻害の原因の別（`AV-30` の `causeType`）から 表 T-316 の行（`DW-1`〜`DW-3`）を返す。 |
| `Bottleneck` | entry | interface | `src/entity/document-model/schedule/delay-diagnosis.ts#Bottleneck` | PI-1 | 型。 |
| `bySiblingIndex` | entry | function | `src/entity/document-model/schedule/schedule-invariants.ts#bySiblingIndex` | PI-1 | 兄弟のタスクグループの並びの比べ方 —— `siblingIndex` の小さい順、持たないものは後ろに配列の順（`AT-55`） |
| `Calendar` | entry | interface | `src/entity/document-model/schedule/schedule-entities.ts#Calendar` | PI-1 | 型。 |
| `CalendarDay` | entry | interface | `src/entity/document-model/schedule/calendar-day.ts#CalendarDay` | PI-1 | 型。 |
| `calendarDaysBetween` | entry | function | `src/entity/document-model/schedule/calendar-day.ts#calendarDaysBetween` | PI-1 | 2 つの日付のあいだの**暦日**数。 |
| `CalendarSpan` | entry | interface | `src/entity/document-model/schedule/calendar-day.ts#CalendarSpan` | -- | interface CalendarSpan |
| `calendarSpanOf` | entry | function | `src/entity/document-model/schedule/calendar-day.ts#calendarSpanOf` | PI-1 | 2 つの日のあいだの年・月・日と暦日数。 |
| `carriedUidsOf` | entry | function | `src/entity/document-model/schedule/schedule.ts#carriedUidsOf` | PI-1 | 書き戻す行の `mspdiElement` が持つ `UID`・`TaskUID`・`ResourceUID` を数として読む（表 T-239 の `IMPS-2391` の ③ と ④）。 |
| `Color` | entry | type | `src/entity/document-model/schedule/schedule-entities.ts#Color` | PI-1 | 型。 |
| `ColorSide` | entry | interface | `src/entity/document-model/schedule/schedule-entities.ts#ColorSide` | -- | interface ColorSide |
| `COLUMN_DEFAULTS` | entry | const | `src/entity/document-model/schedule/schedule-entities.ts#COLUMN_DEFAULTS` | PI-1 | 列の既定値（表 T-058）。 |
| `COLUMN_SHAPES` | entry | const | `src/entity/document-model/schedule/schedule-entities.ts#COLUMN_SHAPES` | PI-1 | エンティティごとの列の形（表 T-058 の型の欄と、表 T-016 の入力の型）。 |
| `ColumnShape` | entry | interface | `src/entity/document-model/schedule/schedule-entities.ts#ColumnShape` | PI-1 | 型。 |
| `CommentBox` | entry | interface | `src/entity/document-model/schedule/schedule-entities.ts#CommentBox` | PI-1 | 型。 |
| `CommentBoxSearchRow` | entry | type | `src/entity/document-model/schedule/schedule-search.ts#CommentBoxSearchRow` | PI-1 | 型。 |
| `commentBoxShownDateOf` | entry | function | `src/entity/document-model/schedule/schedule-search.ts#commentBoxShownDateOf` | PI-1 | コメントボックスの線先が今立つ所の日時（吸着していれば吸着先のその点、していなければ自由点の `dateTime`、`FR-019`）。 |
| `CommentBoxStyle` | entry | interface | `src/entity/document-model/schedule/schedule-entities.ts#CommentBoxStyle` | PI-1 | 型。 |
| `compareDays` | entry | function | `src/entity/document-model/schedule/calendar-day.ts#compareDays` | PI-1 | 2 つの日の前後 |
| `compareDelayFixRows` | entry | function | `src/entity/document-model/schedule/delay-diagnosis-report-table.ts#compareDelayFixRows` | PI-1 | 修正案の行の既定の並びの比べ方（表 T-374） |
| `completedCustomColor` | entry | function | `src/entity/document-model/schedule/stored-color.ts#completedCustomColor` | -- | function completedCustomColor(color: CustomColor): CustomColor |
| `convertedDateTimeOf` | entry | function | `src/entity/document-model/schedule/calendar-day.ts#convertedDateTimeOf` | PI-1 | 日時か日付の字を、行き先の UTC の差の時刻の字（`YYYY-MM-DDTHH:MM:SS`、日付だけの字は `YYYY-MM-DD`）に 1 度だけ換算し、`DateTimeConversion` で返す純粋な関数。 |
| `coveredDayReaderOf` | entry | function | `src/entity/document-model/schedule/calendar-day.ts#coveredDayReaderOf` | PI-1 | 文書 1 つ分の `dayOnSideOf` —— 既定の終了時刻を 1 度だけ求め、字と側から日を返す読み手を作る。 |
| `CustomColor` | entry | type | `src/entity/document-model/schedule/stored-color.ts#CustomColor` | -- | type CustomColor = Extract<Color, { readonly type: 'custom' }> |
| `customColorChosen` | entry | function | `src/entity/document-model/schedule/stored-color.ts#customColorChosen` | PI-1 | カスタムカラーを選んだときの新しい綴り。 |
| `customColorForThemeOf` | entry | function | `src/entity/document-model/schedule/stored-color.ts#customColorForThemeOf` | PI-1 | いま描いている明暗の側の値を返す（未定義の側は `CV-3` で読み込むときに導いてある）。 |
| `DAILY_RECURRENCE_KIND` | entry | const | `src/entity/document-model/schedule/working-calendar.ts#DAILY_RECURRENCE_KIND` | PI-1 | 日次の繰り返しの種別 `1`（`AT-82`）。 |
| `dataWallOfViewWall` | entry | function | `src/entity/document-model/schedule/time-zone.ts#dataWallOfViewWall` | PI-1 | 見せる基準の壁時計の分を、スケジュールデータの壁時計の分へ |
| `DATE_COLUMNS` | entry | const | `src/entity/document-model/schedule/schedule-entities.ts#DATE_COLUMNS` | PI-1 | 表 T-058 の型の欄が日付とする列の全数。 |
| `dateFromWorkingDays` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#dateFromWorkingDays` | PI-1 | 起点の日付に稼働日を加えた日 |
| `dateTextOf` | entry | function | `src/entity/document-model/schedule/calendar-day.ts#dateTextOf` | PI-1 | 暦の日を日付の字にする |
| `DateTime` | entry | type | `src/entity/document-model/schedule/schedule-entities.ts#DateTime` | -- | type DateTime = string |
| `DateTimeConversion` | entry | interface | `src/entity/document-model/schedule/calendar-day.ts#DateTimeConversion` | PI-1 | 型。 |
| `DateTimeSide` | entry | type | `src/entity/document-model/schedule/calendar-day.ts#DateTimeSide` | PI-1 | 型。 |
| `Day` | entry | type | `src/entity/document-model/schedule/schedule-entities.ts#Day` | -- | type Day = string |
| `DAY_END_TIME` | entry | const | `src/entity/document-model/schedule/calendar-day.ts#DAY_END_TIME` | PI-1 | 丸 1 日の範囲の終わりの時刻（表 T-350 の `WT-7`） |
| `DAY_START_TIME` | entry | const | `src/entity/document-model/schedule/calendar-day.ts#DAY_START_TIME` | PI-1 | 丸 1 日の範囲の始まりの時刻（表 T-350 の `WT-6`） |
| `dayFromSerial` | entry | function | `src/entity/document-model/schedule/calendar-day.ts#dayFromSerial` | PI-1 | 通し番号から日付へ —— `daySerialOf` の逆。 |
| `dayOf` | entry | function | `src/entity/document-model/schedule/calendar-day.ts#dayOf` | PI-1 | 日付の字面を日にする。 |
| `dayOfInstant` | entry | function | `src/entity/document-model/schedule/calendar-day.ts#dayOfInstant` | PI-1 | 瞬間が落ちる日（開始の側の読み）。 |
| `dayOnSideOf` | entry | function | `src/entity/document-model/schedule/calendar-day.ts#dayOnSideOf` | PI-1 | 日時の字を、渡した側（`DateTimeSide`）で読んだ日。 |
| `daySerialOf` | entry | function | `src/entity/document-model/schedule/calendar-day.ts#daySerialOf` | PI-1 | 日付の通し番号（暦日）。 |
| `DaySpanTooWide` | entry | class | `src/entity/document-model/schedule/working-calendar.ts#DaySpanTooWide` | PI-1 | 例外の型 —— 数える 2 つの日が、受け入れる範囲（表 T-214）より離れている |
| `DEFAULT_CALENDAR_VALUES` | entry | const | `src/entity/document-model/schedule/schedule-entities.ts#DEFAULT_CALENDAR_VALUES` | PI-1 | 既定のカレンダーの値（表 T-209 の行、`FR-054`）。 |
| `DefaultFinishHolder` | entry | interface | `src/entity/document-model/schedule/calendar-day.ts#DefaultFinishHolder` | PI-1 | 型。 |
| `defaultFinishTimeOf` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#defaultFinishTimeOf` | PI-1 | 文書の既定の終了時刻。 |
| `defaultMinutesOf` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#defaultMinutesOf` | PI-1 | 文書の既定の開始時刻と既定の終了時刻を、その日の 0 時からの分で表した組（`FR-057` の 表 T-641 の `IMPS-909`）。 |
| `defaultStartTimeOf` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#defaultStartTimeOf` | PI-1 | 文書の既定の開始時刻。 |
| `DELAY_FIX_KINDS` | entry | const | `src/entity/document-model/schedule/delay-fixes.ts#DELAY_FIX_KINDS` | PI-1 | 表 T-373 の修正方法を、表 T-374 の既定の並びの順に並べたもの |
| `DELAY_REPORT_STATUSES` | entry | const | `src/entity/document-model/schedule/delay-diagnosis-report-table.ts#DELAY_REPORT_STATUSES` | PI-1 | 表 T-347 の `DT-1` の診断結果を、表の順に並べたもの。 |
| `DelayContribution` | entry | interface | `src/entity/document-model/schedule/delay-diagnosis.ts#DelayContribution` | PI-1 | 型。 |
| `DelayDiagnosisReport` | entry | interface | `src/entity/document-model/schedule/delay-diagnosis.ts#DelayDiagnosisReport` | PI-1 | 型。 |
| `delayDiagnosisReportMarkdown` | entry | function | `src/entity/document-model/schedule/delay-diagnosis-report-table.ts#delayDiagnosisReportMarkdown` | PI-1 | 遅延診断レポートを Markdown の文字列 1 つにする（表 T-346 の `RW-6`）。 |
| `delayDiagnosisReportRows` | entry | function | `src/entity/document-model/schedule/delay-diagnosis-report-table.ts#delayDiagnosisReportRows` | PI-1 | 遅延診断レポートの表（表 T-347）の行を、`AM-19` と同じレポートから、`DT-1` の順・`Task.start`・`Task.uid` の既定の並びで作る（`FR-134`）。 |
| `DelayFinding` | entry | interface | `src/entity/document-model/schedule/delay-diagnosis.ts#DelayFinding` | PI-1 | 型。 |
| `DelayFixCheck` | entry | interface | `src/entity/document-model/schedule/delay-fixes.ts#DelayFixCheck` | PI-1 | 型。 |
| `DelayFixChoice` | entry | interface | `src/entity/document-model/schedule/delay-fix-methods.ts#DelayFixChoice` | PI-1 | 型。 |
| `DelayFixChoiceWord` | entry | type | `src/entity/document-model/schedule/delay-fix-methods.ts#DelayFixChoiceWord` | PI-1 | 型。 |
| `delayFixColumnsOf` | entry | function | `src/entity/document-model/schedule/delay-diagnosis-report-table.ts#delayFixColumnsOf` | PI-1 | 修正案の表と修正の記録の表それぞれの欄（表 T-374 の行 ID）を、左からの順で返す |
| `DelayFixCommand` | entry | type | `src/entity/document-model/schedule/delay-fix-methods.ts#DelayFixCommand` | PI-1 | 型。 |
| `delayFixCommands` | entry | function | `src/entity/document-model/schedule/delay-fixes.ts#delayFixCommands` | PI-1 | チェックの入った修正案の行から、1 つのバッチとして発行する命令の列を作る（`FR-155`、表 T-027 の `UN-21`） |
| `DelayFixKind` | entry | type | `src/entity/document-model/schedule/delay-fix-methods.ts#DelayFixKind` | PI-1 | 型。 |
| `DelayFixLink` | entry | interface | `src/entity/document-model/schedule/delay-fix-methods.ts#DelayFixLink` | PI-1 | 型。 |
| `delayFixLogCells` | entry | function | `src/entity/document-model/schedule/delay-diagnosis-report-table.ts#delayFixLogCells` | PI-1 | 修正の記録の 1 行を、表 T-374 の書き方の文字列の列にする |
| `delayFixLogRowsInOrder` | entry | function | `src/entity/document-model/schedule/delay-diagnosis-report-table.ts#delayFixLogRowsInOrder` | PI-1 | 修正の記録の行を 表 T-374 の既定の並び（直した日時の新しい順 → バッチの中の順）にする |
| `delayFixLogRowsOf` | entry | function | `src/entity/document-model/schedule/delay-fixes.ts#delayFixLogRowsOf` | PI-1 | 発行したバッチの行から、修正の記録の行（表 T-317 の `DX-12`）を作る |
| `delayFixLogTsv` | entry | function | `src/entity/document-model/schedule/delay-diagnosis-report-table.ts#delayFixLogTsv` | PI-1 | 遅延診断レポートの修正の記録を `.tsv` の文字列 1 つにする（表 T-346 の `RW-20`）。 |
| `DelayFixMarkdown` | entry | interface | `src/entity/document-model/schedule/delay-diagnosis-report-table.ts#DelayFixMarkdown` | PI-1 | 型。 |
| `DelayFixMarkdownSection` | entry | interface | `src/entity/document-model/schedule/delay-diagnosis-report-table.ts#DelayFixMarkdownSection` | PI-1 | 型。 |
| `DelayFixPlacement` | entry | type | `src/entity/document-model/schedule/delay-fix-methods.ts#DelayFixPlacement` | -- | type DelayFixPlacement = \| { readonly progressStatus: 'notStarted' } \| ({ readonly progressStatus: 'inProgress' \| 'suspendedWithoutResumeDate'; readonly actu... |
| `DelayFixPropertyField` | entry | type | `src/entity/document-model/schedule/delay-fix-methods.ts#DelayFixPropertyField` | -- | type DelayFixPropertyField = keyof typeof PROPERTY_ROW_OF_FIELD |
| `delayFixProposalCells` | entry | function | `src/entity/document-model/schedule/delay-diagnosis-report-table.ts#delayFixProposalCells` | PI-1 | 修正案の 1 行を、表 T-374 の書き方の文字列の列にする（表 T-346 の `RW-6` の Markdown にも使う） |
| `delayFixProposalRows` | entry | function | `src/entity/document-model/schedule/delay-diagnosis-report-table.ts#delayFixProposalRows` | PI-1 | 修正案の行を 表 T-374 の既定の並びにし、連鎖の行を元の行のすぐ下に置く |
| `DelayFixRefusal` | entry | type | `src/entity/document-model/schedule/delay-fixes.ts#DelayFixRefusal` | -- | type DelayFixRefusal = 'userNotConfirmedAsAllowedEditor' |
| `delayFixRowsInOrder` | entry | function | `src/entity/document-model/schedule/delay-diagnosis-report-table.ts#delayFixRowsInOrder` | PI-1 | 修正案の行を渡された比べ方で並べ、連鎖の行を元の行から離さない（表 T-374） |
| `DelayFixValue` | entry | type | `src/entity/document-model/schedule/delay-fix-methods.ts#DelayFixValue` | PI-1 | 型。 |
| `delayFixValueText` | entry | function | `src/entity/document-model/schedule/delay-diagnosis-report-table.ts#delayFixValueText` | PI-1 | 表 T-374 の `FM-7` の書き方で値を文字列にする |
| `DelayFixWords` | entry | interface | `src/entity/document-model/schedule/delay-diagnosis-report-table.ts#DelayFixWords` | PI-1 | 型。 |
| `DelayQuantities` | entry | interface | `src/entity/document-model/schedule/delay-diagnosis.ts#DelayQuantities` | PI-1 | 型。 |
| `DelayReportDates` | entry | interface | `src/entity/document-model/schedule/delay-diagnosis-report-table.ts#DelayReportDates` | -- | interface DelayReportDates |
| `DelayReportFilter` | entry | interface | `src/entity/document-model/schedule/delay-diagnosis-report-table.ts#DelayReportFilter` | -- | interface DelayReportFilter |
| `DelayReportReason` | entry | type | `src/entity/document-model/schedule/delay-diagnosis-report-table.ts#DelayReportReason` | PI-1 | 表 T-347 の `DT-7`（理由）に入れる値の型 |
| `DelayReportRow` | entry | interface | `src/entity/document-model/schedule/delay-diagnosis-report-table.ts#DelayReportRow` | PI-1 | 表 T-347 の行ごとの値の型 |
| `DelayReportStatus` | entry | type | `src/entity/document-model/schedule/delay-diagnosis-report-table.ts#DelayReportStatus` | PI-1 | 表 T-347 の `DT-1` の診断結果の型 —— 表 T-315 の `DG-1` 〜 `DG-4`、疑義、記載漏れ、遅延確定 |
| `delayReportStatusOf` | entry | function | `src/entity/document-model/schedule/delay-diagnosis-report-table.ts#delayReportStatusOf` | PI-1 | 診断結果に当たるレポートの表の印と語のキー（表 T-347 の `DT-1`） |
| `DelayReportTextRow` | entry | interface | `src/entity/document-model/schedule/delay-diagnosis-report-table.ts#DelayReportTextRow` | -- | interface DelayReportTextRow |
| `DelayReportWords` | entry | interface | `src/entity/document-model/schedule/delay-diagnosis-report-table.ts#DelayReportWords` | PI-1 | `delayDiagnosisReportMarkdown` に渡す語の型（表 T-346 の `RW-6`） |
| `delayStart` | entry | function | `src/entity/document-model/schedule/task-delay.ts#delayStart` | -- | function delayStart(task: Task): { readonly progressStatus: DelayedProgressStatus; readonly from: string \| undefined; readonly side: DateTimeSide } \| null |
| `delayWorkingDays` | entry | function | `src/entity/document-model/schedule/task-delay.ts#delayWorkingDays` | PI-1 | 表 T-021b の起点と終点 |
| `DerivedParentTask` | entry | interface | `src/entity/document-model/schedule/delay-diagnosis.ts#DerivedParentTask` | PI-1 | 型。 |
| `diagnoseDelay` | entry | function | `src/entity/document-model/schedule/delay-diagnosis.ts#diagnoseDelay` | PI-1 | 遅延診断のレポート（表 T-317）を作る。 |
| `diagnosedMarkerRowsOf` | entry | function | `src/entity/document-model/schedule/bottleneck-detection.ts#diagnosedMarkerRowsOf` | PI-1 | 遅延診断を出しているあいだタスクグループレーンズに描く 表 T-315 の行（`DG-1` 〜 `DG-3`）を、`Task.uid` ごとに求める（`FR-133`）。 |
| `DIAGNOSIS_STATUSES` | entry | const | `src/entity/document-model/schedule/schedule-entities.ts#DIAGNOSIS_STATUSES` | PI-1 | 診断結果をスキーマの順に並べたもの（`IMPS-2400`） |
| `DiagnosisBlocker` | entry | interface | `src/entity/document-model/schedule/delay-diagnosis.ts#DiagnosisBlocker` | PI-1 | 型。 |
| `DiagnosisStatus` | entry | type | `src/entity/document-model/schedule/schedule-entities.ts#DiagnosisStatus` | PI-1 | 診断結果の型（表 T-400 の `AV-53`） |
| `diagnosisStatusesOf` | entry | function | `src/entity/document-model/schedule/delay-diagnosis-report-table.ts#diagnosisStatusesOf` | PI-1 | レポートの表の診断結果をタスクの番号で引く（表 T-347 の `DT-1`） |
| `earliestPlanStartDayOf` | entry | function | `src/entity/document-model/schedule/calendar-day.ts#earliestPlanStartDayOf` | PI-1 | 全体日程シフトの最初のタスクの開始日（表 T-379 の `WH-1`）—— `Task` の予定の開始の日のうち、いちばん早い日。 |
| `edgeInstantOf` | entry | function | `src/entity/document-model/schedule/calendar-day.ts#edgeInstantOf` | PI-1 | タスクグループレーンズに描く端（予定バー・実績バーの左右の端、マイルストーンの菱形の中心、期限、変更前の予定の輪郭の左右の端）が時間軸に立つ瞬間（分）。 |
| `EndTaskDelay` | entry | interface | `src/entity/document-model/schedule/delay-diagnosis.ts#EndTaskDelay` | PI-1 | 型。 |
| `EntityRows` | entry | interface | `src/entity/document-model/schedule/schedule-entities.ts#EntityRows` | -- | interface EntityRows |
| `Exception` | entry | interface | `src/entity/document-model/schedule/schedule-entities.ts#Exception` | PI-1 | 型。 |
| `FindingReason` | entry | type | `src/entity/document-model/schedule/delay-diagnosis.ts#FindingReason` | PI-1 | 型。 |
| `findingReasonRowOf` | entry | function | `src/entity/document-model/schedule/delay-diagnosis.ts#findingReasonRowOf` | PI-1 | 指摘の観点の名から 表 T-310・T-311・T-312 の行を返す。 |
| `finishSideDayOf` | entry | function | `src/entity/document-model/schedule/calendar-day.ts#finishSideDayOf` | PI-1 | 終了の側の日時の覆う最後の日（`FR-054` の 表 T-606 の `IMPS-766`）。 |
| `FixLogRow` | entry | interface | `src/entity/document-model/schedule/delay-fixes.ts#FixLogRow` | PI-1 | 型。 |
| `FixLogWriter` | entry | interface | `src/entity/document-model/schedule/delay-fixes.ts#FixLogWriter` | PI-1 | 型。 |
| `FixProposalRow` | entry | interface | `src/entity/document-model/schedule/delay-fixes.ts#FixProposalRow` | PI-1 | 型。 |
| `ForeignKeyColumn` | entry | interface | `src/entity/document-model/schedule/schedule-entities.ts#ForeignKeyColumn` | -- | interface ForeignKeyColumn |
| `highestUidIn` | entry | function | `src/entity/document-model/schedule/schedule.ts#highestUidIn` | PI-1 | 文書の `highestIssuedUid` と、文書の中の `uid` の、最も大きい値（表 T-239 の `IMPS-2391`）。 |
| `HighlightBox` | entry | interface | `src/entity/document-model/schedule/schedule-entities.ts#HighlightBox` | PI-1 | 型。 |
| `HighlightBoxStyle` | entry | interface | `src/entity/document-model/schedule/schedule-entities.ts#HighlightBoxStyle` | PI-1 | 型。 |
| `hslOf` | entry | function | `src/entity/document-model/schedule/stored-color.ts#hslOf` | PI-1 | `#rrggbb` を HSL で読む。 |
| `ImportOrigin` | entry | interface | `src/entity/document-model/schedule/schedule-entities.ts#ImportOrigin` | PI-1 | 型。 |
| `instantAfterWorkingMinutes` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#instantAfterWorkingMinutes` | PI-1 | 瞬間から稼働時間を分だけ進めた（負なら戻した）瞬間。 |
| `instantOf` | entry | function | `src/entity/document-model/schedule/calendar-day.ts#instantOf` | PI-1 | 日時の字面を瞬間（分）にする。 |
| `instantOnSide` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#instantOnSide` | PI-1 | 日時の字を、開始の側か終了の側として瞬間（分）にする。 |
| `instantOnSideReader` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#instantOnSideReader` | PI-1 | `instantOnSide` を 1 回の読みの間くり返す読み手（暦の索引は時刻を書いていない日付の字に初めて会ったときに 1 度だけ作る）。 |
| `InvariantKind` | entry | type | `src/entity/document-model/schedule/schedule-invariants.ts#InvariantKind` | -- | type InvariantKind = \| 'unique' \| 'reference' \| 'structure' \| 'combination' \| 'range' export interface ScheduleViolation |
| `isDelayed` | entry | function | `src/entity/document-model/schedule/task-delay.ts#isDelayed` | PI-1 | 表 T-021b の 3 条件 |
| `isNonDaylightTimeZoneKey` | entry | function | `src/entity/document-model/schedule/time-zone.ts#isNonDaylightTimeZoneKey` | PI-1 | 値が 表 T-376 の種が標準時の行の鍵か（`FR-156`、`AT-157`・`S-574`） |
| `isNonRecurringException` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#isNonRecurringException` | PI-1 | 例外日が繰り返しの無いものか。 |
| `isoDurationTextOfMinutes` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#isoDurationTextOfMinutes` | PI-1 | 働く分の長さを期間の字にする（`EX-9`） |
| `isOverMsProjectUrlLimit` | entry | function | `src/entity/document-model/schedule/schedule.ts#isOverMsProjectUrlLimit` | PI-1 | URL が MS Project の上限 512 字（UTF-16 の単位）を超えるか（表 T-033 の `EX-60`・表 T-768 の `IMPS-2330`・表 T-032 の `MG-17`）。 |
| `isPlanReversed` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#isPlanReversed` | PI-1 | 予定の `finish` が `start` より前の瞬間か。 |
| `isRecommendedDelayFix` | entry | function | `src/entity/document-model/schedule/delay-fixes.ts#isRecommendedDelayFix` | PI-1 | 修正案の行が推奨か —— 直し方が 1 つに決まり当てられる行であり、画面の「推奨をすべて採用」（`IC-166`）と `Agent API` の `AM-32` が選ぶ行（CR-803） |
| `isSameDay` | entry | function | `src/entity/document-model/schedule/calendar-day.ts#isSameDay` | PI-1 | 2 つの日時の字が同じ日か。 |
| `isSameWorkingTimeSet` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#isSameWorkingTimeSet` | PI-1 | 2 つの時間帯の組が同じか。 |
| `isSearchWordFound` | entry | function | `src/entity/document-model/schedule/schedule-search.ts#isSearchWordFound` | PI-1 | 名や本文が語に当たるか（表 T-330 の `SV-4` の比べ方） |
| `isStoredColor` | entry | function | `src/entity/document-model/schedule/stored-color.ts#isStoredColor` | PI-1 | 色の列が取る綴りか。 |
| `isTaskGroupColor` | entry | function | `src/entity/document-model/schedule/stored-color.ts#isTaskGroupColor` | PI-1 | 値がタスクグループの色（黒を除く色、表 T-056 の `ET-35`、表 T-017b の `CV-9`）か |
| `isTimeZoneKey` | entry | function | `src/entity/document-model/schedule/time-zone.ts#isTimeZoneKey` | PI-1 | 値が 表 T-376 の鍵か（標準時と夏時間のどちらの行でもよい、`FR-156`・`S-575`） |
| `isWorkingDay` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#isWorkingDay` | PI-1 | その日が文書の暦の稼働日か（`FR-054`） |
| `isWorkingDayUnlikeMinutesPerDay` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#isWorkingDayUnlikeMinutesPerDay` | PI-1 | 時間帯の合計が `Project.minutesPerDay` と違う稼働日を文書が持つか。 |
| `isWorkingTimeSetUnlikeDay` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#isWorkingTimeSetUnlikeDay` | PI-1 | 当てる時間帯の 1 組の合計が `Project.minutesPerDay` と違うか。 |
| `lagOfWorkingDays` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#lagOfWorkingDays` | PI-1 | 稼働日のラグを、保存する 0.1 分にする（`FR-009`・`AT-47`） |
| `lagWorkingDaysOf` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#lagWorkingDaysOf` | PI-1 | ラグを稼働日で読む。 |
| `lastDayForLength` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#lastDayForLength` | PI-1 | GRS は `actualStart` と実績の期間から実績最終日を求める。 |
| `LastDiagnosis` | entry | interface | `src/entity/document-model/schedule/schedule-search.ts#LastDiagnosis` | PI-1 | 最後の遅延診断の結果と、その結果が古いかを表す型（`IMPS-2402`） |
| `LeaderTarget` | entry | type | `src/entity/document-model/schedule/schedule-entities.ts#LeaderTarget` | PI-1 | 型。 |
| `leaderTaskGroupIdOf` | entry | function | `src/entity/document-model/schedule/schedule-search.ts#leaderTaskGroupIdOf` | -- | function leaderTaskGroupIdOf(schedule: ScheduleData, box: CommentBox): string \| null |
| `ManualEditTarget` | entry | interface | `src/entity/document-model/schedule/delay-fix-methods.ts#ManualEditTarget` | PI-1 | 型。 |
| `MINUTES_PER_CALENDAR_DAY` | entry | const | `src/entity/document-model/schedule/calendar-day.ts#MINUTES_PER_CALENDAR_DAY` | PI-1 | 暦の 1 日の分の数。 |
| `minutesPerWorkingDayOf` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#minutesPerWorkingDayOf` | PI-1 | 1 稼働日の分数。 |
| `MovedDay` | entry | interface | `src/entity/document-model/schedule/working-calendar.ts#MovedDay` | -- | interface MovedDay |
| `MspdiElement` | entry | type | `src/entity/document-model/schedule/schedule-entities.ts#MspdiElement` | PI-1 | 型。 |
| `MspdiValue` | entry | type | `src/entity/document-model/schedule/schedule-entities.ts#MspdiValue` | PI-1 | 型。 |
| `NestedRows` | entry | interface | `src/entity/document-model/schedule/schedule-entities.ts#NestedRows` | -- | interface NestedRows |
| `nextIssuedUid` | entry | function | `src/entity/document-model/schedule/schedule.ts#nextIssuedUid` | PI-1 | 次に発行する `uid`（`highestIssuedUid` に 1 を足した数）。 |
| `nextWorkingDay` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#nextWorkingDay` | PI-1 | 起点の**翌稼働日**。 |
| `NoWorkingDayReached` | entry | class | `src/entity/document-model/schedule/working-calendar.ts#NoWorkingDayReached` | PI-1 | 例外の型 —— 稼働日を数える歩みが、受け入れる範囲（表 T-214）の中で稼働日に着かなかった |
| `oppositeSideHexOf` | entry | function | `src/entity/document-model/schedule/stored-color.ts#oppositeSideHexOf` | -- | function oppositeSideHexOf(hex: string): string |
| `Paint` | entry | interface | `src/entity/document-model/schedule/schedule-entities.ts#Paint` | PI-1 | 型。 |
| `PaletteColor` | entry | type | `src/entity/document-model/schedule/stored-color.ts#PaletteColor` | -- | type PaletteColor = Extract<Color, { readonly type: 'palette' }> |
| `parentCandidatesOf` | entry | function | `src/entity/document-model/schedule/delay-diagnosis.ts#parentCandidatesOf` | PI-1 | 親の決まらない子の候補の並び（表 T-318 の `IP-4`、`FR-135` の番号の枠） |
| `ParentTaskResolution` | entry | type | `src/entity/document-model/schedule/implied-parent-derivation.ts#ParentTaskResolution` | PI-1 | 型。 |
| `Passthrough` | entry | type | `src/entity/document-model/schedule/schedule-entities.ts#Passthrough` | PI-1 | 型。 |
| `planDaysOf` | entry | function | `src/entity/document-model/schedule/calendar-day.ts#planDaysOf` | PI-1 | `Task` の予定の最初の日と、覆う最後の日の組。 |
| `plannedDurationMinutesOf` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#plannedDurationMinutesOf` | PI-1 | 予定の長さの分数。 |
| `plannedInstantsOf` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#plannedInstantsOf` | PI-1 | 予定の始まりと終わりの瞬間の対。 |
| `plannedLengthMinutesOf` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#plannedLengthMinutesOf` | PI-1 | 予定の期間（分）。 |
| `PredecessorLink` | entry | interface | `src/entity/document-model/schedule/schedule-entities.ts#PredecessorLink` | PI-1 | 型。 |
| `PRINTED_TIME_ZONE` | entry | const | `src/entity/document-model/schedule/time-zone.ts#PRINTED_TIME_ZONE` | PI-1 | 刷った空の文書が持つスケジュールデータのタイムゾーン（表 T-342 の `BK-4`、表 T-376 の `ZN-47`） |
| `PROGRESS_STATUSES` | entry | const | `src/entity/document-model/schedule/schedule-entities.ts#PROGRESS_STATUSES` | PI-1 | 進捗ステータスをスキーマの順に並べたもの（`IMPS-2400`） |
| `ProgressMarker` | entry | type | `src/entity/document-model/schedule/task-delay.ts#ProgressMarker` | -- | type ProgressMarker = 'PM-1a' \| 'PM-1' \| 'PM-2' \| 'PM-3' \| 'PM-4' \| 'DG-1' \| 'DG-2' \| 'DG-3' |
| `progressMarkerOf` | entry | function | `src/entity/document-model/schedule/task-delay.ts#progressMarkerOf` | PI-1 | 進捗ステータスマークの値を 1 つ求める（`FR-013` の 表 T-021、遅延診断の行を受ければ `FR-133` の 表 T-315 の優先順）。 |
| `progressPointDayOf` | entry | function | `src/entity/document-model/schedule/progress-status.ts#progressPointDayOf` | PI-1 | 表 T-022 の頂点を打つ日。 |
| `ProgressStatus` | entry | type | `src/entity/document-model/schedule/schedule-entities.ts#ProgressStatus` | PI-1 | 進捗ステータスの型（表 T-400 の `AV-52`） |
| `progressStatus` | entry | function | `src/entity/document-model/schedule/progress-status.ts#progressStatus` | PI-1 | 表 T-019a の判別 |
| `Project` | entry | interface | `src/entity/document-model/schedule/schedule-entities.ts#Project` | PI-1 | 型。 |
| `projectOf` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#projectOf` | PI-1 | スケジュールデータの `project` を読む |
| `propertyRowOf` | entry | function | `src/entity/document-model/schedule/delay-fix-methods.ts#propertyRowOf` | PI-1 | 修正案のプロパティの名（`AV-34` の `propertyField`）から 表 T-016 の行を返す。 |
| `proposeDelayFixes` | entry | function | `src/entity/document-model/schedule/delay-fixes.ts#proposeDelayFixes` | PI-1 | 遅延診断の指摘（表 T-317 の `DX-3`）ごとに、表 T-373 の修正方法で修正案の行を作る（`FR-155`）。 |
| `ReadInstantOnSide` | entry | type | `src/entity/document-model/schedule/working-calendar.ts#ReadInstantOnSide` | PI-1 | 型。 |
| `readOnlyTaskGroupIdsOf` | entry | function | `src/entity/document-model/schedule/schedule.ts#readOnlyTaskGroupIdsOf` | PI-1 | 編集できる人を限ったタスクグループ（`allowedEditorIds` を持つタスクグループ）の ID の集合 |
| `Resource` | entry | interface | `src/entity/document-model/schedule/schedule-entities.ts#Resource` | PI-1 | 型。 |
| `reversedActualMinutesOf` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#reversedActualMinutesOf` | PI-1 | 終わりが始まりより前の実績の長さ（分、`FR-011` の数え方）。 |
| `ringMembersOf` | entry | function | `src/entity/document-model/schedule/delay-diagnosis.ts#ringMembersOf` | PI-1 | 依存の向きにたどって互いに行き来できる、2 件以上のタスクの組に属する `uid` の集合。 |
| `rowsInTreeOrder` | entry | function | `src/entity/document-model/schedule/schedule-invariants.ts#rowsInTreeOrder` | PI-1 | 行の並びを、親を指すキーと兄弟の順位でたどった木の順（深さ優先、親の後に子）に並べる。 |
| `ScheduleData` | entry | interface | `src/entity/document-model/schedule/schedule-entities.ts#ScheduleData` | PI-1 | 型。 |
| `scheduleDataZoneKeyOf` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#scheduleDataZoneKeyOf` | PI-1 | スケジュールデータのタイムゾーンの 表 T-376 の鍵（`AT-157`） |
| `ScheduleViolation` | entry | interface | `src/entity/document-model/schedule/schedule-invariants.ts#ScheduleViolation` | -- | interface ScheduleViolation |
| `scheduleViolations` | entry | function | `src/entity/document-model/schedule/schedule-invariants.ts#scheduleViolations` | PI-1 | 不変条件に反する箇所 |
| `SearchRows` | entry | type | `src/entity/document-model/schedule/schedule-search.ts#SearchRows` | PI-1 | 型。 |
| `searchRowsOf` | entry | function | `src/entity/document-model/schedule/schedule-search.ts#searchRowsOf` | PI-1 | 語に当たるタスクとコメントボックスの行（`FR-151` の 表 T-330 の `SV-4`、表 T-331）。 |
| `ShapeStyle` | entry | interface | `src/entity/document-model/schedule/schedule-entities.ts#ShapeStyle` | -- | interface ShapeStyle |
| `shownDayOf` | entry | function | `src/entity/document-model/schedule/calendar-day.ts#shownDayOf` | PI-1 | 終了の側の日時の見せる日（`FR-054` の 表 T-606 の `IMPS-766`）。 |
| `shownInstantReader` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#shownInstantReader` | PI-1 | 画面が見せる日時の読み手 —— 字を側で読み（`FR-054`）、見せる基準の時計で見せる（`FR-156`）。 |
| `sideOfTaskColumn` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#sideOfTaskColumn` | PI-1 | `Task` の日時の列を読む側。 |
| `SkippedBaseline` | entry | interface | `src/entity/document-model/schedule/schedule.ts#SkippedBaseline` | PI-1 | 型。 |
| `slopeMinutesPerDayOf` | entry | function | `src/entity/document-model/schedule/slope-length.ts#slopeMinutesPerDayOf` | PI-1 | スロープの 1 日の分数（表 T-456 の `IMPS-2118`） |
| `slopeRoomMinutesOf` | entry | function | `src/entity/document-model/schedule/slope-length.ts#slopeRoomMinutesOf` | PI-1 | 1 つの `Task` の開始と終了のスロープが合わせて持てる分数（`FD-6`・`IV-12`）。 |
| `StandardTimeZoneKey` | entry | type | `src/entity/document-model/schedule/time-zone.ts#StandardTimeZoneKey` | PI-1 | 型。 |
| `standardTimeZoneKeyForSystem` | entry | function | `src/entity/document-model/schedule/time-zone.ts#standardTimeZoneKeyForSystem` | PI-1 | この PC の標準時（1 月 1 日と 7 月 1 日の UTC の差の小さいほう）を、表 T-376 の標準時の行の鍵へ寄せる（`FR-156`） |
| `standardTimeZoneKeyOf` | entry | function | `src/entity/document-model/schedule/time-zone.ts#standardTimeZoneKeyOf` | PI-1 | 標準時の UTC の差から 表 T-376 の標準時の行の鍵を引く |
| `StandardUtcOffset` | entry | type | `src/entity/document-model/schedule/schedule-entities.ts#StandardUtcOffset` | PI-1 | 型。 |
| `startColumnDayOf` | entry | function | `src/entity/document-model/schedule/calendar-day.ts#startColumnDayOf` | PI-1 | `Task` の `start`・`actualStart`・`plannedResume` の日時を、`startSideOf` が示す側で読んだ日。 |
| `startSideOf` | entry | function | `src/entity/document-model/schedule/calendar-day.ts#startSideOf` | PI-1 | `Task` の開始の側の列をどちらの側で読むか。 |
| `statedOrDerivedParentsOf` | entry | function | `src/entity/document-model/schedule/delay-diagnosis.ts#statedOrDerivedParentsOf` | PI-1 | どの `Task` の親タスクも、明記・導いた親タスク（表 T-318 の `IP-2`）・決まらない（`VO-4`、候補は `IP-4` の並び）・根（`IP-5`）のどれかで答える。 |
| `StoredText` | entry | type | `src/entity/document-model/schedule/calendar-day.ts#StoredText` | PI-1 | 型。 |
| `Stroke` | entry | interface | `src/entity/document-model/schedule/schedule-entities.ts#Stroke` | PI-1 | 型。 |
| `SystemTimeZone` | entry | interface | `src/entity/document-model/schedule/time-zone.ts#SystemTimeZone` | PI-1 | 型。 |
| `Task` | entry | interface | `src/entity/document-model/schedule/schedule-entities.ts#Task` | PI-1 | 型。 |
| `taskByUid` | entry | function | `src/entity/document-model/schedule/schedule.ts#taskByUid` | PI-1 | `uid` で引く。 |
| `TaskDelay` | entry | interface | `src/entity/document-model/schedule/delay-diagnosis.ts#TaskDelay` | PI-1 | 型。 |
| `TaskDiagnosisStatus` | entry | interface | `src/entity/document-model/schedule/delay-diagnosis-report-table.ts#TaskDiagnosisStatus` | PI-1 | 型。 |
| `TaskGroup` | entry | interface | `src/entity/document-model/schedule/schedule-entities.ts#TaskGroup` | PI-1 | 型。 |
| `TaskGroupColor` | entry | type | `src/entity/document-model/schedule/schedule-entities.ts#TaskGroupColor` | -- | type TaskGroupColor = Color |
| `taskGroupDepthOf` | entry | function | `src/entity/document-model/schedule/schedule.ts#taskGroupDepthOf` | PI-1 | タスクグループの深さ（最上位が 1）。 |
| `taskGroupNameOf` | entry | function | `src/entity/document-model/schedule/task-group-names.ts#taskGroupNameOf` | PI-1 | タスクグループ名を `AT-53` と `AT-54` から導く。 |
| `taskGroupRankById` | entry | function | `src/entity/document-model/schedule/schedule-invariants.ts#taskGroupRankById` | PI-1 | タスクグループの木の順で数えた順位（`IV-19`・`AT-55`）。 |
| `TaskGroupStyle` | entry | interface | `src/entity/document-model/schedule/schedule-entities.ts#TaskGroupStyle` | -- | interface TaskGroupStyle |
| `taskMapOf` | entry | function | `src/entity/document-model/schedule/schedule.ts#taskMapOf` | -- | function taskMapOf(tasks: readonly Task[]): ReadonlyMap<number, Task> |
| `TaskSearchRow` | entry | type | `src/entity/document-model/schedule/schedule-search.ts#TaskSearchRow` | PI-1 | 型。 |
| `tasksFinishedBeforeStarted` | entry | function | `src/entity/document-model/schedule/task-problems.ts#tasksFinishedBeforeStarted` | PI-1 | 実績の終わりが始まりより前のタスク（表 T-759 の `IMPS-2164`） |
| `tasksFinishedWithoutStart` | entry | function | `src/entity/document-model/schedule/task-problems.ts#tasksFinishedWithoutStart` | PI-1 | 実績の始まりが無い終わりを持つタスク（表 T-759 の `IMPS-2164`） |
| `tasksInTreeOrder` | entry | function | `src/entity/document-model/schedule/schedule-invariants.ts#tasksInTreeOrder` | PI-1 | `Task` の並びを木の順（`parentTaskUid` と `siblingIndex`）に並べる —— MSPDI の書き出しが `ID` を振る順（`_assets/fig-erd-detail.md` の 表 T-059 の `DV-4`）。 |
| `tasksPastPlannedFinish` | entry | function | `src/entity/document-model/schedule/task-problems.ts#tasksPastPlannedFinish` | PI-1 | 予定の終わりが基準日より前で、実績の終わりが無いタスク（表 T-759 の `IMPS-2167`） |
| `tasksPlannedBeforePredecessorFinish` | entry | function | `src/entity/document-model/schedule/task-problems.ts#tasksPlannedBeforePredecessorFinish` | PI-1 | 先行が終わる前に始まる予定の、未着手のタスク（表 T-759 の `IMPS-2166`） |
| `TaskStyle` | entry | interface | `src/entity/document-model/schedule/schedule-entities.ts#TaskStyle` | PI-1 | 型。 |
| `tasksWithActualAfter` | entry | function | `src/entity/document-model/schedule/task-problems.ts#tasksWithActualAfter` | PI-1 | 渡された今より後の実績を持つタスク（表 T-759 の `IMPS-2165`） |
| `TENTHS_OF_A_MINUTE` | entry | const | `src/entity/document-model/schedule/working-calendar.ts#TENTHS_OF_A_MINUTE` | PI-1 | `linkLag` の 1 分あたりの数（`AT-47`） |
| `textOfDay` | entry | function | `src/entity/document-model/schedule/calendar-day.ts#textOfDay` | PI-1 | 日を日付の字面に戻す。 |
| `textOfDayEnd` | entry | function | `src/entity/document-model/schedule/calendar-day.ts#textOfDayEnd` | PI-1 | 丸 1 日の範囲の終わりの字（表 T-350 の `WT-7`） |
| `textOfDayStart` | entry | function | `src/entity/document-model/schedule/calendar-day.ts#textOfDayStart` | PI-1 | 丸 1 日の範囲の始まりと 1 つの日の字（表 T-350 の `WT-6`・`WT-8`） |
| `textOfFinishSide` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#textOfFinishSide` | PI-1 | 日を、日の終わりの日時の字にする（`FR-057` の 表 T-641 の `IMPS-909`）。 |
| `textOfInstant` | entry | function | `src/entity/document-model/schedule/calendar-day.ts#textOfInstant` | PI-1 | 瞬間を日時の字にする。 |
| `textOfStartSide` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#textOfStartSide` | PI-1 | 日を、開始の側の列へ書く日時の字にする。 |
| `textOfTypedFinishSide` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#textOfTypedFinishSide` | PI-1 | 作成者が打った日付とマイルストーンの日を、終了の側の列へ書く日時の字にする（表 T-350 の `WT-2`・`WT-4`・`WT-5`）。 |
| `THEME_COLOR` | entry | const | `src/entity/document-model/schedule/stored-color.ts#THEME_COLOR` | PI-1 | テーマの色（`{"type": "theme"}`、`AT-233`）—— 誰も選んでいない色であり、置き場の持つテーマの色で描く |
| `Time` | entry | type | `src/entity/document-model/schedule/schedule-entities.ts#Time` | -- | type Time = string |
| `TIME_ZONE_ROWS` | entry | const | `src/entity/document-model/schedule/time-zone.ts#TIME_ZONE_ROWS` | PI-1 | 表 T-376 のタイムゾーンの行（鍵・UTC の差・夏時間の行か・略称）を表の順に。 |
| `timeZoneKeyOf` | entry | function | `src/entity/document-model/schedule/time-zone.ts#timeZoneKeyOf` | PI-1 | UTC の差と標準時か夏時間かから 表 T-376 の鍵を引く（`S-575`） |
| `TimeZoneRow` | entry | interface | `src/entity/document-model/schedule/time-zone.ts#TimeZoneRow` | -- | interface TimeZoneRow |
| `timeZoneRowOf` | entry | function | `src/entity/document-model/schedule/time-zone.ts#timeZoneRowOf` | PI-1 | 鍵の 表 T-376 の行。 |
| `Uid` | entry | type | `src/entity/document-model/schedule/schedule-entities.ts#Uid` | -- | type Uid = number |
| `UID_CEILING` | entry | const | `src/entity/document-model/schedule/schedule.ts#UID_CEILING` | PI-1 | `uid` の上限（表 T-058 の `AT-24` の型の欄、表 T-239 の `TC-2`、表 T-032 の `MG-19`）。 |
| `UtcInstant` | entry | type | `src/entity/document-model/schedule/schedule-entities.ts#UtcInstant` | -- | type UtcInstant = string |
| `utcOffsetOfKey` | entry | function | `src/entity/document-model/schedule/time-zone.ts#utcOffsetOfKey` | PI-1 | 表 T-376 の標準時の行の鍵から UTC の差を引く。 |
| `Uuid` | entry | type | `src/entity/document-model/schedule/schedule-entities.ts#Uuid` | -- | type Uuid = string |
| `viewTimeZoneInEffectOf` | entry | function | `src/entity/document-model/schedule/time-zone.ts#viewTimeZoneInEffectOf` | PI-1 | 見せる基準の鍵（`S-574`、空か標準時の行の鍵でなければスケジュールデータのタイムゾーン `AT-157`） |
| `viewWallOfDataWall` | entry | function | `src/entity/document-model/schedule/time-zone.ts#viewWallOfDataWall` | PI-1 | スケジュールデータの壁時計の分を、見せる基準の壁時計の分へ（同じ鍵なら換算しない） |
| `viewWallReader` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#viewWallReader` | PI-1 | スケジュールデータの壁時計の分を、見せる基準（`S-574`）の壁時計の分へ換える読み手。 |
| `wallTextInZone` | entry | function | `src/entity/document-model/schedule/time-zone.ts#wallTextInZone` | PI-1 | 時差つきの日時の字（時計の読み）を、鍵が指すタイムゾーンの現地の日時の字にする。 |
| `wbsNestingOf` | entry | function | `src/entity/document-model/schedule/schedule-invariants.ts#wbsNestingOf` | PI-1 | タスクの WBS の木の深さと親の循環（`IV-4`）。 |
| `WeekDay` | entry | interface | `src/entity/document-model/schedule/schedule-entities.ts#WeekDay` | PI-1 | 型。 |
| `weekDayEntryOf` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#weekDayEntryOf` | PI-1 | 時間帯も持ち回りも持たない曜日の行。 |
| `withCompletedCustomColors` | entry | function | `src/entity/document-model/schedule/stored-color.ts#withCompletedCustomColors` | PI-1 | 片側が未定義のカスタムカラーを、受けた所で `CV-3` で導いて埋める（導いた側に印を付ける）。 |
| `withoutDependencyAt` | entry | function | `src/entity/document-model/schedule/schedule.ts#withoutDependencyAt` | PI-1 | `Task` の依存の並びから、1 つの先行から来る線のうち順で名指した 1 本を除く（表 T-108 の `CM-93`）。 |
| `withPredecessorLinks` | entry | function | `src/entity/document-model/schedule/schedule.ts#withPredecessorLinks` | PI-1 | `Task` の先行の依存の並びを差し替える。 |
| `WORKING_DAY_LAG_FORMAT` | entry | const | `src/entity/document-model/schedule/working-calendar.ts#WORKING_DAY_LAG_FORMAT` | PI-1 | `GRS` が解するラグの形式 `7`（`FR-009`・`AT-48`） |
| `WorkingCalendar` | entry | interface | `src/entity/document-model/schedule/working-calendar.ts#WorkingCalendar` | PI-1 | 型。 |
| `workingCalendarOf` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#workingCalendarOf` | PI-1 | 文書の暦を解く。 |
| `workingDaysBetween` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#workingDaysBetween` | PI-1 | 2 つの日付のあいだの稼働日数。 |
| `WorkingDayShift` | entry | interface | `src/entity/document-model/schedule/working-calendar.ts#WorkingDayShift` | PI-1 | 型 —— `workingDayShiftOf` の答え |
| `workingDayShiftOf` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#workingDayShiftOf` | PI-1 | 全体日程シフトの写像（`FR-159` の 表 T-379 の `WH-2`〜`WH-5`）。 |
| `WorkingDayWalker` | entry | interface | `src/entity/document-model/schedule/working-calendar.ts#WorkingDayWalker` | PI-1 | 型。 |
| `workingDayWalkerOf` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#workingDayWalkerOf` | PI-1 | 稼働日を数えて日付を進める答え（`lastDayForLength` と `dateFromWorkingDays` と同じ答え）を、暦の索引を 1 度だけ作ってくり返し答える数え手。 |
| `workingMinutesBetween` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#workingMinutesBetween` | PI-1 | 2 つの瞬間の間の稼働時間（分）。 |
| `workingSpansReader` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#workingSpansReader` | PI-1 | 日ごとの稼働時間の区間を返す読み手（索引は 1 度だけ作る）。 |
| `WorkingTime` | entry | interface | `src/entity/document-model/schedule/schedule-entities.ts#WorkingTime` | PI-1 | 型。 |
| `WorkingTimeCounter` | entry | interface | `src/entity/document-model/schedule/working-calendar.ts#WorkingTimeCounter` | PI-1 | 型。 |
| `workingTimeCounterOf` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#workingTimeCounterOf` | PI-1 | GRS は予実期間比の計算で予定と実績の期間を分で数える。 |
| `workingTimesBreach` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#workingTimesBreach` | PI-1 | 時間帯の組が `05-07-design.md` の 表 T-220 の `IV-24` に反する理由。 |
| `WorkingTimeSet` | entry | interface | `src/entity/document-model/schedule/working-calendar.ts#WorkingTimeSet` | -- | interface WorkingTimeSet |
| `workingTimeSetOf` | entry | function | `src/entity/document-model/schedule/working-calendar.ts#workingTimeSetOf` | PI-1 | 文書の稼働日の時間帯の 1 組と、違う組を持つ曜日。 |
| `ZoneClock` | entry | interface | `src/entity/document-model/schedule/time-zone.ts#ZoneClock` | -- | interface ZoneClock |
| `zoneClockOf` | entry | function | `src/entity/document-model/schedule/time-zone.ts#zoneClockOf` | PI-1 | 表 T-376 の行の固定の UTC の差で読む時計（壁時計の分と UTC の分の換算）。 |
| `flowsOf` | file only | function | `src/entity/document-model/schedule/bottleneck-detection.ts#flowsOf` | -- | function flowsOf(facts: Facts, cut: ReadonlySet<number>): ReadonlyMap<number, Flow> |
| `markerStatesOf` | file only | function | `src/entity/document-model/schedule/bottleneck-detection.ts#markerStatesOf` | -- | function markerStatesOf(facts: Facts, unreliable: ReadonlySet<number>, bottlenecks: readonly Bottleneck[]): readonly TaskDiagnosisMark[] |
| `pushOutsOf` | file only | function | `src/entity/document-model/schedule/bottleneck-detection.ts#pushOutsOf` | -- | function pushOutsOf(facts: Facts, flows: ReadonlyMap<number, Flow>, undiagnosable: ReadonlySet<number>): PushOuts |
| `wallsOf` | file only | function | `src/entity/document-model/schedule/bottleneck-detection.ts#wallsOf` | -- | function wallsOf(facts: Facts, contradictions: readonly DelayFinding[]): Walls |
| `DefaultMinutes` | file only | interface | `src/entity/document-model/schedule/calendar-day.ts#DefaultMinutes` | -- | interface DefaultMinutes |
| `instantOrDayInstantOf` | file only | function | `src/entity/document-model/schedule/calendar-day.ts#instantOrDayInstantOf` | -- | function instantOrDayInstantOf(text: StoredText, instantOfDay: (day: CalendarDay) => number): number \| null |
| `isDateWithoutTime` | file only | function | `src/entity/document-model/schedule/calendar-day.ts#isDateWithoutTime` | -- | function isDateWithoutTime(text: string): boolean |
| `markInstantOf` | file only | function | `src/entity/document-model/schedule/calendar-day.ts#markInstantOf` | -- | function markInstantOf(instant: number, defaults: DefaultMinutes): number |
| `minuteOfClockText` | file only | function | `src/entity/document-model/schedule/calendar-day.ts#minuteOfClockText` | -- | function minuteOfClockText(text: string): number \| null |
| `textOfDayAt` | file only | function | `src/entity/document-model/schedule/calendar-day.ts#textOfDayAt` | -- | function textOfDayAt(day: CalendarDay, time: string): string |
| `utcWeekdayIndexOfSerial` | file only | function | `src/entity/document-model/schedule/calendar-day.ts#utcWeekdayIndexOfSerial` | -- | function utcWeekdayIndexOfSerial(value: number): number |
| `DelayReportWall` | file only | interface | `src/entity/document-model/schedule/delay-diagnosis-report-table.ts#DelayReportWall` | -- | interface DelayReportWall |
| `actualInstants` | file only | function | `src/entity/document-model/schedule/delay-diagnosis.ts#actualInstants` | -- | function actualInstants(facts: Facts, task: Task): Instants |
| `bindsPredecessorFinish` | file only | function | `src/entity/document-model/schedule/delay-diagnosis.ts#bindsPredecessorFinish` | -- | function bindsPredecessorFinish(linkType: number): boolean |
| `bindsSuccessorStart` | file only | function | `src/entity/document-model/schedule/delay-diagnosis.ts#bindsSuccessorStart` | -- | function bindsSuccessorStart(linkType: number): boolean |
| `columnsOf` | file only | function | `src/entity/document-model/schedule/delay-diagnosis.ts#columnsOf` | -- | function columnsOf(task: Task, names: readonly ScalarColumn[]): Record<string, FindingValue> |
| `DelayMarkerRow` | file only | type | `src/entity/document-model/schedule/task-delay.ts#DelayMarkerRow` | -- | type DelayMarkerRow = 'DG-1' \| 'DG-2' \| 'DG-3' \| 'DG-4' |
| `DiagnosisBlockerCause` | file only | type | `src/entity/document-model/schedule/delay-diagnosis.ts#DiagnosisBlockerCause` | -- | type DiagnosisBlockerCause = keyof typeof BLOCKER_ROW_OF_CAUSE |
| `DiagnosisMark` | file only | type | `src/entity/document-model/schedule/task-delay.ts#DiagnosisMark` | -- | type DiagnosisMark = keyof typeof MARKER_ROW_OF_MARK |
| `EndsReader` | file only | interface | `src/entity/document-model/schedule/delay-diagnosis.ts#EndsReader` | -- | interface EndsReader |
| `endsReaderOf` | file only | function | `src/entity/document-model/schedule/delay-diagnosis.ts#endsReaderOf` | -- | function endsReaderOf(day: EndsReader['day']): EndsReader |
| `EstimatedDelayDiagnosisReport` | file only | interface | `src/entity/document-model/schedule/delay-diagnosis.ts#EstimatedDelayDiagnosisReport` | -- | interface EstimatedDelayDiagnosisReport extends DelayDiagnosisReport |
| `estimatedFinishesOf` | file only | function | `src/entity/document-model/schedule/delay-diagnosis.ts#estimatedFinishesOf` | -- | function estimatedFinishesOf(report: DelayDiagnosisReport): ReadonlyMap<number, string> |
| `extremeEnd` | file only | function | `src/entity/document-model/schedule/delay-diagnosis.ts#extremeEnd` | -- | function extremeEnd(children: readonly Task[], endsOf: (task: Task) => Ends, side: keyof Ends, column: 'start' \| 'finish' \| 'actualStart' \| 'actualFinish', i... |
| `extremeText` | file only | function | `src/entity/document-model/schedule/delay-diagnosis.ts#extremeText` | -- | function extremeText(texts: readonly (string \| null \| undefined)[], isLatest: boolean, dayAt: (text: StoredText) => CalendarDay \| null = dayOf): string \| null |
| `Facts` | file only | interface | `src/entity/document-model/schedule/delay-diagnosis.ts#Facts` | -- | interface Facts extends Structure |
| `FindingKind` | file only | type | `src/entity/document-model/schedule/delay-diagnosis.ts#FindingKind` | -- | type FindingKind = 'contradiction' \| 'suspicion' \| 'omission' |
| `findingOf` | file only | function | `src/entity/document-model/schedule/delay-diagnosis.ts#findingOf` | -- | function findingOf(reason: FindingReason, task: Task, values: Record<string, FindingValue>, suggestedActualFinish: string \| null = null): DelayFinding |
| `FindingReasonRow` | file only | type | `src/entity/document-model/schedule/delay-diagnosis.ts#FindingReasonRow` | -- | type FindingReasonRow = (typeof ROW_OF_FINDING_REASON)[FindingReason] |
| `findingReasonsInRowOrder` | file only | function | `src/entity/document-model/schedule/delay-diagnosis.ts#findingReasonsInRowOrder` | -- | function findingReasonsInRowOrder(): readonly FindingReason[] |
| `FindingValue` | file only | type | `src/entity/document-model/schedule/delay-diagnosis.ts#FindingValue` | -- | type FindingValue = string \| number \| boolean \| null \| readonly number[] \| ProgressGapTolerance |
| `FindingValues` | file only | type | `src/entity/document-model/schedule/delay-diagnosis.ts#FindingValues` | -- | type FindingValues = Readonly<Record<string, FindingValue>> |
| `FINISH_TO_FINISH` | file only | const | `src/entity/document-model/schedule/delay-diagnosis.ts#FINISH_TO_FINISH` | -- | const FINISH_TO_FINISH = 0 |
| `FINISH_TO_START` | file only | const | `src/entity/document-model/schedule/delay-diagnosis.ts#FINISH_TO_START` | -- | const FINISH_TO_START = 1 |
| `Flow` | file only | interface | `src/entity/document-model/schedule/delay-diagnosis.ts#Flow` | -- | interface Flow |
| `groupBy` | file only | function | `src/entity/document-model/schedule/delay-diagnosis.ts#groupBy` | -- | function groupBy<TKey, TValue>( values: readonly TValue[], keyOf: (value: TValue) => TKey \| undefined, ): ReadonlyMap<TKey, readonly TValue[]> |
| `hasBindingEndHappened` | file only | function | `src/entity/document-model/schedule/delay-diagnosis.ts#hasBindingEndHappened` | -- | function hasBindingEndHappened(predecessor: Task, linkType: number): boolean |
| `isBefore` | file only | function | `src/entity/document-model/schedule/delay-diagnosis.ts#isBefore` | -- | function isBefore(a: CalendarDay \| null, b: CalendarDay \| null): boolean |
| `isFinished` | file only | function | `src/entity/document-model/schedule/delay-diagnosis.ts#isFinished` | -- | function isFinished(task: Task): boolean |
| `isStarted` | file only | function | `src/entity/document-model/schedule/delay-diagnosis.ts#isStarted` | -- | function isStarted(task: Task): boolean |
| `laggedInstant` | file only | function | `src/entity/document-model/schedule/delay-diagnosis.ts#laggedInstant` | -- | function laggedInstant(walk: WorkingTimeWalk, at: number, lagMinutes: number): number |
| `lagMinutesOf` | file only | function | `src/entity/document-model/schedule/delay-diagnosis.ts#lagMinutesOf` | -- | function lagMinutesOf(dependency: PredecessorLink): number \| null |
| `Link` | file only | interface | `src/entity/document-model/schedule/delay-diagnosis.ts#Link` | -- | interface Link |
| `linkHolds` | file only | function | `src/entity/document-model/schedule/delay-diagnosis.ts#linkHolds` | -- | function linkHolds(facts: Facts, dependency: PredecessorLink, predecessor: Instants, successor: Instants): boolean \| null |
| `markerRowOf` | file only | function | `src/entity/document-model/schedule/task-delay.ts#markerRowOf` | -- | function markerRowOf(mark: DiagnosisMark): DelayMarkerRow |
| `NO_ROWS` | file only | const | `src/entity/document-model/schedule/delay-diagnosis.ts#NO_ROWS` | -- | const NO_ROWS: readonly never[] = [] |
| `parentChildTaskProgressGapToleranceOf` | file only | function | `src/entity/document-model/schedule/delay-diagnosis.ts#parentChildTaskProgressGapToleranceOf` | -- | function parentChildTaskProgressGapToleranceOf(settings: Pick<DocumentSettings, 'delayDiagnosisSettings'> \| undefined): ProgressGapTolerance |
| `plannedInstants` | file only | function | `src/entity/document-model/schedule/delay-diagnosis.ts#plannedInstants` | -- | function plannedInstants(facts: Facts, task: Task): Instants |
| `ProgressGapTolerance` | file only | type | `src/entity/document-model/schedule/delay-diagnosis.ts#ProgressGapTolerance` | -- | type ProgressGapTolerance = NonNullable<NonNullable<DocumentSettings['delayDiagnosisSettings']>['parentChildTaskProgressGapTolerance']> |
| `PushOuts` | file only | interface | `src/entity/document-model/schedule/delay-diagnosis.ts#PushOuts` | -- | interface PushOuts |
| `sameDay` | file only | function | `src/entity/document-model/schedule/delay-diagnosis.ts#sameDay` | -- | function sameDay(a: CalendarDay \| null, b: CalendarDay \| null): boolean |
| `START_TO_FINISH` | file only | const | `src/entity/document-model/schedule/delay-diagnosis.ts#START_TO_FINISH` | -- | const START_TO_FINISH = 2 |
| `START_TO_START` | file only | const | `src/entity/document-model/schedule/delay-diagnosis.ts#START_TO_START` | -- | const START_TO_START = 3 |
| `successorMapOf` | file only | function | `src/entity/document-model/schedule/delay-diagnosis.ts#successorMapOf` | -- | function successorMapOf(edges: readonly { readonly from: number; readonly to: number }[]): ReadonlyMap<number, readonly number[]> |
| `TaskDiagnosisMark` | file only | interface | `src/entity/document-model/schedule/delay-diagnosis.ts#TaskDiagnosisMark` | -- | interface TaskDiagnosisMark |
| `Walls` | file only | interface | `src/entity/document-model/schedule/delay-diagnosis.ts#Walls` | -- | interface Walls |
| `WorkingTimeWalk` | file only | type | `src/entity/document-model/schedule/delay-diagnosis.ts#WorkingTimeWalk` | -- | type WorkingTimeWalk = (from: number, minutes: number) => number |
| `workingTimeWalkOf` | file only | function | `src/entity/document-model/schedule/delay-diagnosis.ts#workingTimeWalkOf` | -- | function workingTimeWalkOf(calendar: WorkingCalendar, spansOf: (atSerial: number) => readonly MinuteSpan[] = workingSpansReader(calendar)): WorkingTimeWalk |
| `DelayFixTaskSet` | file only | interface | `src/entity/document-model/schedule/delay-fix-methods.ts#DelayFixTaskSet` | -- | interface DelayFixTaskSet |
| `EMPTY` | file only | const | `src/entity/document-model/schedule/delay-fix-methods.ts#EMPTY` | -- | const EMPTY: DelayFixValue = { type: 'empty' } |
| `fixBuilderOf` | file only | function | `src/entity/document-model/schedule/delay-fix-methods.ts#fixBuilderOf` | -- | function fixBuilderOf(reason: FindingReason): FixBuilder |
| `FixContext` | file only | interface | `src/entity/document-model/schedule/delay-fix-methods.ts#FixContext` | -- | interface FixContext |
| `FixDraft` | file only | interface | `src/entity/document-model/schedule/delay-fix-methods.ts#FixDraft` | -- | interface FixDraft |
| `FixOutcome` | file only | interface | `src/entity/document-model/schedule/delay-fix-methods.ts#FixOutcome` | -- | interface FixOutcome |
| `linksOf` | file only | function | `src/entity/document-model/schedule/delay-fix-methods.ts#linksOf` | -- | function linksOf(task: Task \| undefined): readonly PredecessorLink[] |
| `NO_ROWS` | file only | const | `src/entity/document-model/schedule/delay-fix-methods.ts#NO_ROWS` | -- | const NO_ROWS: readonly never[] = [] |
| `NO_UIDS` | file only | const | `src/entity/document-model/schedule/delay-fix-methods.ts#NO_UIDS` | -- | const NO_UIDS: readonly number[] = [] |
| `numberIn` | file only | function | `src/entity/document-model/schedule/delay-fix-methods.ts#numberIn` | -- | function numberIn(finding: DelayFinding, name: string): number \| null |
| `numbersIn` | file only | function | `src/entity/document-model/schedule/delay-fix-methods.ts#numbersIn` | -- | function numbersIn(finding: DelayFinding, name: string): readonly number[] |
| `DelayFixSubject` | file only | interface | `src/entity/document-model/schedule/delay-fixes.ts#DelayFixSubject` | -- | interface DelayFixSubject |
| `derivedParentsOf` | file only | function | `src/entity/document-model/schedule/implied-parent-derivation.ts#derivedParentsOf` | -- | function derivedParentsOf(planned: PlannedDaysOf, tasks: readonly Task[], byUid: ReadonlyMap<number, Task>, parentRowOf: ReadonlyMap<number, readonly Task[]>... |
| `orderedParentCandidates` | file only | function | `src/entity/document-model/schedule/implied-parent-derivation.ts#orderedParentCandidates` | -- | function orderedParentCandidates(planned: PlannedDaysOf, child: Task, bars: readonly Task[]): readonly number[] |
| `ParentDerivation` | file only | interface | `src/entity/document-model/schedule/implied-parent-derivation.ts#ParentDerivation` | -- | interface ParentDerivation |
| `parentRowsOf` | file only | function | `src/entity/document-model/schedule/implied-parent-derivation.ts#parentRowsOf` | -- | function parentRowsOf(schedule: ScheduleData, tasks: readonly Task[]): ReadonlyMap<number, readonly Task[]> |
| `parentTaskGroupIdsOf` | file only | function | `src/entity/document-model/schedule/implied-parent-derivation.ts#parentTaskGroupIdsOf` | -- | function parentTaskGroupIdsOf(schedule: ScheduleData): ReadonlyMap<string, string \| null> |
| `parentTaskResolutionOf` | file only | function | `src/entity/document-model/schedule/implied-parent-derivation.ts#parentTaskResolutionOf` | -- | function parentTaskResolutionOf(task: Task, byUid: ReadonlyMap<number, Task>, derivation: ParentDerivation \| undefined, candidatesOf: () => readonly number[]... |
| `parentTasksOf` | file only | function | `src/entity/document-model/schedule/implied-parent-derivation.ts#parentTasksOf` | -- | function parentTasksOf(tasks: readonly Task[], byUid: ReadonlyMap<number, Task>, derivations: ReadonlyMap<number, ParentDerivation>): ReadonlyMap<number, num... |
| `PlannedDaysOf` | file only | type | `src/entity/document-model/schedule/implied-parent-derivation.ts#PlannedDaysOf` | -- | type PlannedDaysOf = (task: Task) => { readonly start: CalendarDay \| null; readonly finish: CalendarDay \| null } |
| `statedParentUidOf` | file only | function | `src/entity/document-model/schedule/implied-parent-derivation.ts#statedParentUidOf` | -- | function statedParentUidOf(task: Task, byUid: ReadonlyMap<number, Task>): number \| null |
| `contradictionsOf` | file only | function | `src/entity/document-model/schedule/progress-validity-checks.ts#contradictionsOf` | -- | function contradictionsOf(facts: Facts): readonly DelayFinding[] |
| `omissionsOf` | file only | function | `src/entity/document-model/schedule/progress-validity-checks.ts#omissionsOf` | -- | function omissionsOf(facts: Facts): readonly DelayFinding[] |
| `suspicionsOf` | file only | function | `src/entity/document-model/schedule/progress-validity-checks.ts#suspicionsOf` | -- | function suspicionsOf(facts: Facts, tolerance: ProgressGapTolerance): readonly DelayFinding[] |
| `ENTITY_ROWS` | file only | const | `src/entity/document-model/schedule/schedule-entities.ts#ENTITY_ROWS` | -- | const ENTITY_ROWS: readonly EntityRows[] = [ |
| `assigneeNamesByTaskUid` | file only | function | `src/entity/document-model/schedule/schedule-search.ts#assigneeNamesByTaskUid` | -- | function assigneeNamesByTaskUid(schedule: ScheduleData): ReadonlyMap<number, readonly string[]> |
| `compareDates` | file only | function | `src/entity/document-model/schedule/schedule-search.ts#compareDates` | -- | function compareDates(left: string \| null, right: string \| null): number |
| `compareInstants` | file only | function | `src/entity/document-model/schedule/schedule-search.ts#compareInstants` | -- | function compareInstants(a: number \| null, b: number \| null): number |
| `plannedFinishOf` | file only | function | `src/entity/document-model/schedule/schedule-search.ts#plannedFinishOf` | -- | function plannedFinishOf(task: Task): string |
| `plannedStartInstantsOf` | file only | function | `src/entity/document-model/schedule/schedule-search.ts#plannedStartInstantsOf` | -- | function plannedStartInstantsOf(schedule: ScheduleData): ReadonlyMap<number, number \| null> |
| `DelayedProgressStatus` | file only | type | `src/entity/document-model/schedule/task-delay.ts#DelayedProgressStatus` | -- | type DelayedProgressStatus = 'inProgress' \| 'notStarted' \| 'suspendedWithResumeDate' |
| `taskGroupPathReaderOf` | file only | function | `src/entity/document-model/schedule/task-group-names.ts#taskGroupPathReaderOf` | -- | function taskGroupPathReaderOf(schedule: ScheduleData): (taskGroupId: string) => readonly string[] |
| `dayOnSideReader` | file only | function | `src/entity/document-model/schedule/working-calendar.ts#dayOnSideReader` | -- | function dayOnSideReader(held: DefaultFinishHolder): (text: StoredText, side: DateTimeSide) => CalendarDay \| null |
| `MinuteSpan` | file only | interface | `src/entity/document-model/schedule/working-calendar.ts#MinuteSpan` | -- | interface MinuteSpan |
| `WorkingCalendarReader` | file only | interface | `src/entity/document-model/schedule/working-calendar.ts#WorkingCalendarReader` | -- | interface WorkingCalendarReader |
| `workingCalendarReaderOf` | file only | function | `src/entity/document-model/schedule/working-calendar.ts#workingCalendarReaderOf` | -- | function workingCalendarReaderOf(within: WorkingCalendar): WorkingCalendarReader |

## DocumentSettings (PI-2, `src/entity/document-model/document-settings/document-settings.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `automaticallyShownDepthOf` | entry | function | `src/entity/document-model/document-settings/document-settings.ts#automaticallyShownDepthOf` | PI-2 | `verticalZoom.automaticallyShownDepth` を読む |
| `CanvasElementKey` | entry | type | `src/entity/document-model/document-settings/document-settings.ts#CanvasElementKey` | PI-2 | 型。 |
| `clampedSettings` | entry | function | `src/entity/document-model/document-settings/document-settings.ts#clampedSettings` | PI-2 | 下限・上限に収める |
| `ClampedValue` | entry | interface | `src/entity/document-model/document-settings/document-settings.ts#ClampedValue` | -- | interface ClampedValue |
| `ClampResult` | entry | interface | `src/entity/document-model/document-settings/document-settings.ts#ClampResult` | -- | interface ClampResult |
| `ColumnFilter` | entry | type | `src/entity/document-model/document-settings/document-settings.ts#ColumnFilter` | -- | type ColumnFilter = \| |
| `ColumnSort` | entry | interface | `src/entity/document-model/document-settings/document-settings.ts#ColumnSort` | -- | interface ColumnSort |
| `dayWidthPxOf` | entry | function | `src/entity/document-model/document-settings/document-settings.ts#dayWidthPxOf` | PI-2 | `dayWidthPx` を読む。 |
| `DEFAULT_DOCUMENT_SETTINGS` | entry | const | `src/entity/document-model/document-settings/document-settings.ts#DEFAULT_DOCUMENT_SETTINGS` | PI-2 | 表 T-206 の既定の値だけで組んだ文書の設定（`OP-6`） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `DISPLAY_SCALE_STEPS` | entry | const | `src/entity/document-model/document-settings/document-settings.ts#DISPLAY_SCALE_STEPS` | PI-2 | 表示の倍率の段の並び。 |
| `DisplayScaleRatio` | entry | type | `src/entity/document-model/document-settings/document-settings.ts#DisplayScaleRatio` | PI-2 | 型。 |
| `displayScaleRatioOf` | entry | function | `src/entity/document-model/document-settings/document-settings.ts#displayScaleRatioOf` | PI-2 | `displayScaleRatio` を読む。 |
| `DocumentSettings` | entry | interface | `src/entity/document-model/document-settings/document-settings.ts#DocumentSettings` | PI-2 | 型。 |
| `DrawnSettings` | entry | type | `src/entity/document-model/document-settings/document-settings.ts#DrawnSettings` | PI-2 | 型。 |
| `isCanvasElementVisible` | entry | function | `src/entity/document-model/document-settings/document-settings.ts#isCanvasElementVisible` | PI-2 | 描く要素（`scheduleCanvasElements` の鍵の 1 つ）を描くか |
| `isThemeHue` | entry | function | `src/entity/document-model/document-settings/document-settings.ts#isThemeHue` | PI-2 | 値がテーマ色相の名（`S-73`）か。 |
| `isTimeOfDayVisibleOf` | entry | function | `src/entity/document-model/document-settings/document-settings.ts#isTimeOfDayVisibleOf` | PI-2 | `isTimeOfDayVisible` を読む。 |
| `pinnedTaskGroupIdsOf` | entry | function | `src/entity/document-model/document-settings/document-settings.ts#pinnedTaskGroupIdsOf` | PI-2 | `pinnedTaskGroupIds` を読む。 |
| `ResourceTableWindow` | entry | interface | `src/entity/document-model/document-settings/document-settings.ts#ResourceTableWindow` | PI-2 | 型。 |
| `scrollPositionOf` | entry | function | `src/entity/document-model/document-settings/document-settings.ts#scrollPositionOf` | PI-2 | 左の端と上の端の値から `scrollPosition` を作る。 |
| `SETTINGS_BOUNDS` | entry | const | `src/entity/document-model/document-settings/document-settings.ts#SETTINGS_BOUNDS` | PI-2 | 原稿を刷った単独の下限と上限（表 T-220 の `IV-16`） |
| `SETTINGS_CONSTANTS` | entry | const | `src/entity/document-model/document-settings/document-settings.ts#SETTINGS_CONSTANTS` | PI-2 | 成果物に埋め込む定数。 |
| `SETTINGS_DEFAULTS` | entry | const | `src/entity/document-model/document-settings/document-settings.ts#SETTINGS_DEFAULTS` | PI-2 | 原稿を刷った既定値（`_assets/tbl-settings.md`） |
| `SETTINGS_DERIVED` | entry | const | `src/entity/document-model/document-settings/document-settings.ts#SETTINGS_DERIVED` | PI-2 | 原稿を刷った、他の鍵の式で書かれた既定値（`FR-039`）。 |
| `SettingsBound` | entry | interface | `src/entity/document-model/document-settings/document-settings.ts#SettingsBound` | -- | interface SettingsBound |
| `SettingsBoundToken` | entry | type | `src/entity/document-model/document-settings/document-settings.ts#SettingsBoundToken` | PI-2 | 型。 |
| `StoredTopEdge` | entry | type | `src/entity/document-model/document-settings/document-settings.ts#StoredTopEdge` | PI-2 | 型。 |
| `storedTopEdgeOf` | entry | function | `src/entity/document-model/document-settings/document-settings.ts#storedTopEdgeOf` | PI-2 | 上の端だけを `scrollPosition` の形にする（タスクグループだけを回すスクロール、`HF-15`）。 |
| `StoredViewPlace` | entry | interface | `src/entity/document-model/document-settings/document-settings.ts#StoredViewPlace` | PI-2 | 型。 |
| `storedViewPlaceOf` | entry | function | `src/entity/document-model/document-settings/document-settings.ts#storedViewPlaceOf` | PI-2 | `scrollPosition` を、左の端の日と上の端のタスクグループの割合で読む（表 T-024a の `OP-10`） |
| `TableWindows` | entry | type | `src/entity/document-model/document-settings/document-settings.ts#TableWindows` | PI-2 | 型。 |
| `taskGroupPanelWidthPxOf` | entry | function | `src/entity/document-model/document-settings/document-settings.ts#taskGroupPanelWidthPxOf` | PI-2 | `taskGroupPanelWidthPx` を読む。 |
| `taskPlacementDirectionOf` | entry | function | `src/entity/document-model/document-settings/document-settings.ts#taskPlacementDirectionOf` | PI-2 | `taskPlacementDirection` を読む。 |
| `TaskTableWindow` | entry | interface | `src/entity/document-model/document-settings/document-settings.ts#TaskTableWindow` | PI-2 | 型。 |
| `verticalZoomRatioOf` | entry | function | `src/entity/document-model/document-settings/document-settings.ts#verticalZoomRatioOf` | PI-2 | `verticalZoom.ratio` を読む。 |
| `withDayWidthPx` | entry | function | `src/entity/document-model/document-settings/document-settings.ts#withDayWidthPx` | PI-2 | `dayWidthPx` を書き換えた設定 |
| `withVerticalZoomRatio` | entry | function | `src/entity/document-model/document-settings/document-settings.ts#withVerticalZoomRatio` | PI-2 | `verticalZoom.ratio` を書き換えた設定 |

## DocumentStamp (PI-3, `src/entity/document-model/document-stamp/document-stamp.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `advancedStamp` | entry | function | `src/entity/document-model/document-stamp/document-stamp.ts#advancedStamp` | PI-3 | 版を進める |
| `ChangeLogEntry` | entry | interface | `src/entity/document-model/document-stamp/document-stamp.ts#ChangeLogEntry` | PI-3 | 型。 |
| `DocumentStamp` | entry | interface | `src/entity/document-model/document-stamp/document-stamp.ts#DocumentStamp` | PI-3 | 型。 |
| `Editor` | entry | type | `src/entity/document-model/document-stamp/document-stamp.ts#Editor` | PI-3 | 型。 |
| `isStampMatched` | entry | function | `src/entity/document-model/document-stamp/document-stamp.ts#isStampMatched` | PI-3 | 照合。 |

## EditHistory (PI-4, `src/entity/document-model/edit-history/edit-history.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `EditHistory` | entry | interface | `src/entity/document-model/edit-history/edit-history.ts#EditHistory` | PI-4 | 型 |
| `emptyHistory` | entry | function | `src/entity/document-model/edit-history/edit-history.ts#emptyHistory` | PI-4 | 空の履歴を作る |
| `HistoryLimits` | entry | interface | `src/entity/document-model/edit-history/edit-history.ts#HistoryLimits` | PI-4 | 型。 |
| `HistoryMove` | entry | interface | `src/entity/document-model/edit-history/edit-history.ts#HistoryMove` | -- | interface HistoryMove<TStep> |
| `historyWithStep` | entry | function | `src/entity/document-model/edit-history/edit-history.ts#historyWithStep` | PI-4 | 1 段積む |
| `nextStep` | entry | function | `src/entity/document-model/edit-history/edit-history.ts#nextStep` | PI-4 | function nextStep<TStep>( history: EditHistory<TStep>, leftBehind: (step: TStep) => TStep, ): HistoryMove<TStep> |
| `NOT_STORED_LIMITS` | entry | const | `src/entity/document-model/edit-history/edit-history.ts#NOT_STORED_LIMITS` | PI-4 | 履歴の上限の定数（`_assets/tbl-settings.md` の 表 T-206 の `S-94`・`S-95`）。 |
| `previousStep` | entry | function | `src/entity/document-model/edit-history/edit-history.ts#previousStep` | PI-4 | function previousStep<TStep>( history: EditHistory<TStep>, leftBehind: (step: TStep) => TStep, ): HistoryMove<TStep> |
| `stepCount` | entry | function | `src/entity/document-model/edit-history/edit-history.ts#stepCount` | PI-4 | 元に戻せる段の数を答える。 |
| `stepStandingOf` | entry | function | `src/entity/document-model/edit-history/edit-history.ts#stepStandingOf` | PI-4 | `pure`。 |

## ScheduleLayout (PI-5, `src/entity/layout-engine/schedule-layout/schedule-layout.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `allOneLevelPressOf` | entry | function | `src/entity/layout-engine/schedule-layout/placed-task-groups.ts#allOneLevelPressOf` | PI-5 | 頭の「すべて 1 階層展開」と「すべて 1 階層折りたたみ」の押し（表 T-015 の `HR-9`・`HR-10`）が選ぶタスクグループと、押しの前後で折りたたまれているタスクグループの数が変わるか（表 T-051 の `HF-22`・`HF-23`、`IMPS-1980`）を返す。 |
| `assigneeAnchorOf` | entry | function | `src/entity/layout-engine/schedule-layout/label-placement.ts#assigneeAnchorOf` | PI-5 | GRS は担当ラベルと予実期間比ラベルの右端を合わせる。 |
| `charUnits` | entry | function | `src/entity/layout-engine/schedule-layout/label-width.ts#charUnits` | PI-5 | 1 字の単位数（`FR-093` の全角 2・半角 1、境は U+0100）。 |
| `clockTextOf` | entry | function | `src/entity/layout-engine/schedule-layout/name-label.ts#clockTextOf` | PI-5 | 瞬間の時刻を 24 時間制、時を 0 で埋めず分を 2 桁で書く（`FR-158` の 表 T-375） |
| `cursorInstantAtX` | entry | function | `src/entity/layout-engine/schedule-layout/schedule-layout.ts#cursorInstantAtX` | PI-5 | `Dual Cursor` の線が立つ瞬間 —— `FR-103` の 表 T-378 の単位で寄せる。 |
| `dateAtX` | entry | function | `src/entity/layout-engine/schedule-layout/time-axis.ts#dateAtX` | PI-5 | 時間軸の対応。 |
| `DayReader` | entry | interface | `src/entity/layout-engine/schedule-layout/schedule-layout.ts#DayReader` | -- | interface DayReader |
| `deadlineHeadHalfWidthOf` | entry | function | `src/entity/layout-engine/schedule-layout/schedule-layout.ts#deadlineHeadHalfWidthOf` | PI-5 | 期限マークの矢じりの半幅（表 T-206 の `S-365` に期限マークの箱の高さ m（表 T-304 の `DA-2`、進捗ステータスマークの径 × `S-644`）を掛けた幅の半分）。 |
| `DEFAULT_MILESTONE_GLYPH` | entry | const | `src/entity/layout-engine/schedule-layout/schedule-layout.ts#DEFAULT_MILESTONE_GLYPH` | PI-5 | マイルストーンの形を持たないマイルストーンが描く形（`diamond`）。 |
| `DocumentLayout` | entry | interface | `src/entity/layout-engine/schedule-layout/schedule-layout.ts#DocumentLayout` | PI-5 | 型。 |
| `documentLayoutOf` | entry | function | `src/entity/layout-engine/schedule-layout/schedule-layout.ts#documentLayoutOf` | PI-5 | 表示位置を読まずに文書を割り付ける。 |
| `drawnTaskGroupDepthLimit` | entry | function | `src/entity/layout-engine/schedule-layout/group-level-of-detail.ts#drawnTaskGroupDepthLimit` | PI-5 | いまの詳しさの段が描く最も深い段。 |
| `dummyBandOf` | entry | function | `src/entity/layout-engine/schedule-layout/label-placement.ts#dummyBandOf` | PI-5 | ダミーを描く帯。 |
| `dummyInkWidthOf` | entry | function | `src/entity/layout-engine/schedule-layout/schedule-layout.ts#dummyInkWidthOf` | -- | function dummyInkWidthOf( markerDiameter: number, axis: { readonly pxPerDay: number; readonly isTimeOfDayVisible: boolean }, ): number |
| `FitToScreen` | entry | interface | `src/entity/layout-engine/schedule-layout/fit-zoom.ts#FitToScreen` | -- | interface FitToScreen |
| `fitZoom` | entry | function | `src/entity/layout-engine/schedule-layout/fit-zoom.ts#fitZoom` | PI-5 | `FR-055` |
| `fixedFitSpanOf` | entry | function | `src/entity/layout-engine/schedule-layout/time-axis.ts#fixedFitSpanOf` | PI-5 | 文書が全体表示期間を固定しているときだけ、その 2 つの日と暦日の数を返す。 |
| `groupDepthThresholdOf` | entry | function | `src/entity/layout-engine/schedule-layout/group-level-of-detail.ts#groupDepthThresholdOf` | PI-5 | その段を描くのに要る倍率。 |
| `hasRoomBelowPinsIn` | entry | function | `src/entity/layout-engine/schedule-layout/pinned-band.ts#hasRoomBelowPinsIn` | PI-5 | タスクグループの領域の中で、固定したタスクグループの帯の下に、そのタスクグループを描く余地が残るか。 |
| `hasUndecidedResume` | entry | function | `src/entity/layout-engine/schedule-layout/label-placement.ts#hasUndecidedResume` | -- | function hasUndecidedResume(task: Task, shapeKind: ShapeKind): boolean |
| `heightToNextTaskGroupOf` | entry | function | `src/entity/layout-engine/schedule-layout/task-group-scroll.ts#heightToNextTaskGroupOf` | PI-5 | タスクグループ 1 つ分の縦の長さ —— 次のタスクグループの上端まで、最後のものは自分の高さ。 |
| `inTreeOrder` | entry | function | `src/entity/layout-engine/schedule-layout/placed-task-groups.ts#inTreeOrder` | PI-5 | タスクグループを木の順（`05-07-design.md` の 表 T-068 の `LC-9`）に並べる。 |
| `isDroppedByShowMode` | entry | function | `src/entity/layout-engine/schedule-layout/placed-task-groups.ts#isDroppedByShowMode` | PI-5 | そのタスクグループが、人の隠しのために描かれないか —— タスクグループそのものか祖先の `showMode` が `hidden` か `hiddenUntilZoomIn`（`FR-018` の 表 T-329 の `TD-2` ／ `TD-3`） —— ピン止めのタスクグループは描かれる。 |
| `isPlanSpanningYears` | entry | function | `src/entity/layout-engine/schedule-layout/name-label.ts#isPlanSpanningYears` | PI-5 | 文書のすべてのタスクとマイルストーンの予定の日が 2 つ以上の暦年にまたがるか。 |
| `isThinLineShape` | entry | function | `src/entity/layout-engine/schedule-layout/shape-cross-sections.ts#isThinLineShape` | PI-5 | 形が線だけの形（`--->` と端点スパン）か（表 T-012）。 |
| `keptInViewByShowMode` | entry | function | `src/entity/layout-engine/schedule-layout/group-level-of-detail.ts#keptInViewByShowMode` | PI-5 | `showMode` が `shown` のタスクグループと、そこへ下る道が、深さによらず描かせるタスクグループ。 |
| `labeledAssigneeUidOf` | entry | function | `src/entity/layout-engine/schedule-layout/assignee-label.ts#labeledAssigneeUidOf` | PI-5 | 担当ラベルが名を出す担当、すなわち `FR-059` の絞りで残る担当のうち、割当の並びで先頭の 1 名（主担当、`FR-008` の 表 T-225 の `AS-13`）の資源の `uid`。 |
| `LabelLayout` | entry | interface | `src/entity/layout-engine/schedule-layout/label-placement.ts#LabelLayout` | PI-5 | 型。 |
| `labelLayoutOf` | entry | function | `src/entity/layout-engine/schedule-layout/label-placement.ts#labelLayoutOf` | PI-5 | その配置を求める |
| `LabelPlacement` | entry | type | `src/entity/layout-engine/schedule-layout/schedule-layout.ts#LabelPlacement` | -- | type LabelPlacement = 'inside' \| 'right' |
| `LabelReference` | entry | interface | `src/entity/layout-engine/schedule-layout/label-placement.ts#LabelReference` | PI-5 | 型。 |
| `labelReferenceOf` | entry | function | `src/entity/layout-engine/schedule-layout/label-placement.ts#labelReferenceOf` | PI-5 | その基準を求める |
| `labelUnits` | entry | function | `src/entity/layout-engine/schedule-layout/label-width.ts#labelUnits` | PI-5 | `FR-093` の「全角 2・半角 1 で数えた単位数」。 |
| `labelWidth` | entry | function | `src/entity/layout-engine/schedule-layout/label-width.ts#labelWidth` | PI-5 | `FR-093` の概算の幅（半角の字の数 × 字の大きさ × `S-30` ＋ 全角の字の数 × 字の大きさ × `S-650`）（タスクグループパネルのタスクグループ名には、`FR-085` の `IMPS-1967` のとおり、2 つの係数に `S-652`・`S-653` を渡す）。 |
| `landedShapeBoxOf` | entry | function | `src/entity/layout-engine/schedule-layout/schedule-layout.ts#landedShapeBoxOf` | PI-5 | 飛ぶ先の予定の形の外接矩形 —— タスクは配置の予定の図形（実績を含めない）、コメントボックスは箱（表 T-332 の `SJ-5` ・ `SJ-6` ・ `SJ-10`）。 |
| `LandedTarget` | entry | type | `src/entity/layout-engine/schedule-layout/schedule-layout.ts#LandedTarget` | PI-5 | 型。 |
| `layoutFromSchedule` | entry | function | `src/entity/layout-engine/schedule-layout/schedule-layout.ts#layoutFromSchedule` | PI-5 | `layoutInView(documentLayoutOf(…))` と同じ答え —— 表示位置に置いた割り付けを 1 度で求める呼び手のために残す |
| `LayoutInView` | entry | interface | `src/entity/layout-engine/schedule-layout/schedule-layout.ts#LayoutInView` | PI-5 | 型 |
| `layoutInView` | entry | function | `src/entity/layout-engine/schedule-layout/schedule-layout.ts#layoutInView` | PI-5 | `DocumentLayout` に表示位置を、横と縦の平行移動として当てる（`01-04-requirements.md` の 表 T-743 の `IMPS-2051`・`IMPS-2053`）。 |
| `lengthTextOf` | entry | function | `src/entity/layout-engine/schedule-layout/name-label.ts#lengthTextOf` | PI-5 | 長さ（分）を `1d 2h`・`2h 30m`・`30m` の形で書く（`FR-158` の 表 T-375 の `TX-10`）。 |
| `markerDiameterOf` | entry | function | `src/entity/layout-engine/schedule-layout/shape-cross-sections.ts#markerDiameterOf` | PI-5 | 進捗ステータスマークの径。 |
| `mayReachStackSafetyCap` | entry | function | `src/entity/layout-engine/schedule-layout/schedule-layout.ts#mayReachStackSafetyCap` | PI-5 | 1 つのタスクグループに載る `Task` の数が `S-89` を超えるか。 |
| `MilestoneGlyph` | entry | type | `src/entity/layout-engine/schedule-layout/schedule-layout.ts#MilestoneGlyph` | PI-5 | 型。 |
| `MORE_ASSIGNEES_MARK` | entry | const | `src/entity/layout-engine/schedule-layout/assignee-label.ts#MORE_ASSIGNEES_MARK` | PI-5 | 担当ラベルが、主担当のほかにも出す担当がいるときに名の後に続ける印「, …」（`FR-059`）。 |
| `NOT_STORED_LABEL_SIZES` | entry | const | `src/entity/layout-engine/schedule-layout/schedule-layout.ts#NOT_STORED_LABEL_SIZES` | PI-5 | 表 T-206 の `S-196` と `S-233` を刷った定数。 |
| `NOT_STORED_SIZES` | entry | const | `src/entity/layout-engine/schedule-layout/label-placement.ts#NOT_STORED_SIZES` | -- | const NOT_STORED_SIZES: |
| `NotStoredZoom` | entry | interface | `src/entity/layout-engine/schedule-layout/fit-zoom.ts#NotStoredZoom` | -- | interface NotStoredZoom |
| `outwardStartOf` | entry | function | `src/entity/layout-engine/schedule-layout/label-placement.ts#outwardStartOf` | PI-5 | 基準の外へラベルを並べ始める位置。 |
| `planDateText` | entry | function | `src/entity/layout-engine/schedule-layout/name-label.ts#planDateText` | PI-5 | 予定の 1 つの日を `ND-4`・`ND-5` の形で書く |
| `RulerTier` | entry | type | `src/entity/layout-engine/schedule-layout/schedule-layout.ts#RulerTier` | -- | type RulerTier = 'year' \| 'yearMonth' \| 'yearMonthWeek' \| 'yearMonthDayWeekday' \| 'dayHour' |
| `rulerTierOf` | entry | function | `src/entity/layout-engine/schedule-layout/time-axis.ts#rulerTierOf` | PI-5 | 目盛の段階（`FR-017` の 表 T-238 の段）を、1 日あたりの表示幅と設定から求める。 |
| `ShapeKind` | entry | type | `src/entity/layout-engine/schedule-layout/schedule-layout.ts#ShapeKind` | PI-5 | 型。 |
| `shownSpanOf` | entry | function | `src/entity/layout-engine/schedule-layout/time-axis.ts#shownSpanOf` | PI-5 | `Task Group Lanes` の左端の位置と、右端の 1 px 手前の位置が指す 2 つの日を求める。 |
| `snapMinutesOf` | entry | function | `src/entity/layout-engine/schedule-layout/time-axis.ts#snapMinutesOf` | PI-5 | 寄せの単位（分） —— `FR-103` の 表 T-378 の `SG-1`・`SG-2` |
| `snappedInstantAtX` | entry | function | `src/entity/layout-engine/schedule-layout/time-axis.ts#snappedInstantAtX` | PI-5 | 横の位置を、寄せの単位で寄せた瞬間（分）として読む（`FR-103`） |
| `StackSafetyCapStop` | entry | interface | `src/entity/layout-engine/schedule-layout/schedule-layout.ts#StackSafetyCapStop` | -- | interface StackSafetyCapStop |
| `taskGroupAtHeightIn` | entry | function | `src/entity/layout-engine/schedule-layout/task-group-scroll.ts#taskGroupAtHeightIn` | PI-5 | 表示の上端の y を、`S-78` と `S-176` の組に直す —— 本コンポーネントの縦のスクロールの読み方の逆である。 |
| `taskGroupIdsAtZoomY` | entry | function | `src/entity/layout-engine/schedule-layout/schedule-layout.ts#taskGroupIdsAtZoomY` | PI-5 | その倍率で描くタスクグループの ID を、描く順（表 T-068 の `LC-9` の木の順）に並べた列。 |
| `taskGroupIndexAtTopEdge` | entry | function | `src/entity/layout-engine/schedule-layout/task-group-scroll.ts#taskGroupIndexAtTopEdge` | PI-5 | 表示の上端の y が、スクロールするタスクグループのどれの区画に入るか（表 T-203 の `S-78` ・ `S-176`）。 |
| `TaskGroupPlacement` | entry | interface | `src/entity/layout-engine/schedule-layout/schedule-layout.ts#TaskGroupPlacement` | PI-5 | 型。 |
| `taskGroupPlacesAtZoomY` | entry | function | `src/entity/layout-engine/schedule-layout/schedule-layout.ts#taskGroupPlacesAtZoomY` | PI-5 | その倍率でのタスクグループの位置。 |
| `TaskPlacement` | entry | interface | `src/entity/layout-engine/schedule-layout/schedule-layout.ts#TaskPlacement` | PI-5 | 型。 |
| `taskPlacement` | entry | function | `src/entity/layout-engine/schedule-layout/schedule-layout.ts#taskPlacement` | PI-5 | どこに載るか |
| `thinEndHalfHeightOf` | entry | function | `src/entity/layout-engine/schedule-layout/shape-cross-sections.ts#thinEndHalfHeightOf` | PI-5 | 線だけの形（`--->` と端点スパン `SH-4`）の端の印の縦幅の半分 —— 矢じりの縦幅、端点スパンでは両端の点の径（`S-307`）。 |
| `thresholdPxPerDayOf` | entry | function | `src/entity/layout-engine/schedule-layout/time-axis.ts#thresholdPxPerDayOf` | PI-5 | 1 日の幅を 表 T-205 のしきい値と比べる値へ直す（`FR-017` の式 —— 実効の文字の大きさ ÷ `S-8`） |
| `tickStrideOf` | entry | function | `src/entity/layout-engine/schedule-layout/time-axis.ts#tickStrideOf` | PI-5 | 目盛の間引き。 |
| `TimeAxis` | entry | type | `src/entity/layout-engine/schedule-layout/time-axis.ts#TimeAxis` | -- | type TimeAxis = Pick<LayoutInView, 'pxPerDay' \| 'originDay' \| 'originX'> |
| `timeAxisOf` | entry | function | `src/entity/layout-engine/schedule-layout/time-axis.ts#timeAxisOf` | PI-5 | タスクグループを割り付けずに、時間軸の対応だけを求める。 |
| `unnamedOutlineWidthOf` | entry | function | `src/entity/layout-engine/schedule-layout/shape-cross-sections.ts#unnamedOutlineWidthOf` | PI-5 | 幅を名指さない予定の輪郭の太さ（`S-39` に表示倍率だけを掛けた値、表 T-339 の `BL-3`） |
| `xFromDay` | entry | function | `src/entity/layout-engine/schedule-layout/time-axis.ts#xFromDay` | PI-5 | その逆向き。 |
| `xOfInstant` | entry | function | `src/entity/layout-engine/schedule-layout/time-axis.ts#xOfInstant` | PI-5 | 瞬間（分）を横の位置へ置く（`05-07-design.md` の 表 T-069 の `RV-1`・`RV-6`、時刻を表示するとき） |
| `zoomYAtRectangleLabelFont` | entry | function | `src/entity/layout-engine/schedule-layout/shape-cross-sections.ts#zoomYAtRectangleLabelFont` | PI-5 | 与えた字の大きさに、矩形（表 T-201 の `S-13`）の名称ラベルの字が等しくなる `zoomY`。 |
| `assigneeLabelsOf` | file only | function | `src/entity/layout-engine/schedule-layout/assignee-label.ts#assigneeLabelsOf` | -- | function assigneeLabelsOf(schedule: ScheduleData): ReadonlyMap<number, string> |
| `AllOneLevelPress` | file only | type | `src/entity/layout-engine/schedule-layout/group-level-of-detail.ts#AllOneLevelPress` | -- | type AllOneLevelPress = 'expandAllOneLevel' \| 'collapseAllOneLevel' |
| `AllOneLevelTarget` | file only | type | `src/entity/layout-engine/schedule-layout/group-level-of-detail.ts#AllOneLevelTarget` | -- | type AllOneLevelTarget = string \| null |
| `allOneLevelTargetsOf` | file only | function | `src/entity/layout-engine/schedule-layout/group-level-of-detail.ts#allOneLevelTargetsOf` | -- | function allOneLevelTargetsOf( taskGroups: readonly TaskGroup[], treePlacedIds: ReadonlySet<string>, press: AllOneLevelPress, ): readonly AllOneLevelTarget[] |
| `COLLAPSE_ALL_ONE_LEVEL_CHOOSES_LEVEL_ZERO` | file only | const | `src/entity/layout-engine/schedule-layout/group-level-of-detail.ts#COLLAPSE_ALL_ONE_LEVEL_CHOOSES_LEVEL_ZERO` | -- | const COLLAPSE_ALL_ONE_LEVEL_CHOOSES_LEVEL_ZERO = true |
| `isAllOneLevelArmed` | file only | function | `src/entity/layout-engine/schedule-layout/group-level-of-detail.ts#isAllOneLevelArmed` | -- | function isAllOneLevelArmed( taskGroups: readonly TaskGroup[], targets: readonly AllOneLevelTarget[], collapsedIds: ReadonlySet<string>, pinnedIds: ReadonlyS... |
| `assigneeHaloReachOf` | file only | function | `src/entity/layout-engine/schedule-layout/label-placement.ts#assigneeHaloReachOf` | -- | function assigneeHaloReachOf(fontSize: number, settings: DrawnSettings): number |
| `nameLabelOf` | file only | function | `src/entity/layout-engine/schedule-layout/name-label.ts#nameLabelOf` | -- | function nameLabelOf(task: Task, reader: DayReader, isYearShownInDates: boolean \| null, settings: DrawnSettings): NameLabel |
| `nameLabelWidthOf` | file only | function | `src/entity/layout-engine/schedule-layout/name-label.ts#nameLabelWidthOf` | -- | function nameLabelWidthOf(named: NameLabel, fontSize: number, settings: DrawnSettings): number |
| `outsideLabelOf` | file only | function | `src/entity/layout-engine/schedule-layout/percent-label.ts#outsideLabelOf` | -- | function outsideLabelOf(assignee: string, percent: string): string |
| `percentLabelOf` | file only | function | `src/entity/layout-engine/schedule-layout/percent-label.ts#percentLabelOf` | -- | function percentLabelOf(task: Task, percentOf: ((task: Task) => number) \| null): string |
| `liftedTaskGroups` | file only | function | `src/entity/layout-engine/schedule-layout/pinned-band.ts#liftedTaskGroups` | -- | function liftedTaskGroups( taskGroupPlacements: readonly TaskGroupPlacement[], band: |
| `pinnedBandFieldsOf` | file only | function | `src/entity/layout-engine/schedule-layout/pinned-band.ts#pinnedBandFieldsOf` | -- | function pinnedBandFieldsOf(band: PinnedBand): Pick<LayoutInView, 'pinnedBandHeight' \| 'scrollAreaY' \| 'droppedPinnedTaskGroupIds'> |
| `pinnedBandOf` | file only | function | `src/entity/layout-engine/schedule-layout/pinned-band.ts#pinnedBandOf` | -- | function pinnedBandOf( taskGroupPlacements: readonly TaskGroupPlacement[], settings: DrawnSettings, regions: ScreenRegions, ): PinnedBand |
| `shiftedPlacements` | file only | function | `src/entity/layout-engine/schedule-layout/pinned-band.ts#shiftedPlacements` | -- | function shiftedPlacements( placements: readonly TaskPlacement[], shiftByTaskGroupId: ReadonlyMap<string, number>, droppedPinnedIds: ReadonlySet<string>, ): ... |
| `placedTaskGroupsOf` | file only | function | `src/entity/layout-engine/schedule-layout/placed-task-groups.ts#placedTaskGroupsOf` | -- | function placedTaskGroupsOf( schedule: ScheduleData, shownTaskUids: ReadonlySet<number> \| null = null, |
| `actualPlacementOf` | file only | function | `src/entity/layout-engine/schedule-layout/shape-cross-sections.ts#actualPlacementOf` | -- | function actualPlacementOf(shapeKind: ShapeKind): 'inside' \| 'below' \| 'sideways' |
| `actualReachOf` | file only | function | `src/entity/layout-engine/schedule-layout/shape-cross-sections.ts#actualReachOf` | -- | function actualReachOf( shapeKind: ShapeKind, actual: { readonly x: number; readonly width: number }, settings: DrawnSettings, ): number |
| `drawnEdgeOverhangOf` | file only | function | `src/entity/layout-engine/schedule-layout/shape-cross-sections.ts#drawnEdgeOverhangOf` | -- | function drawnEdgeOverhangOf(shapeKind: ShapeKind, outlineWidth: number): number |
| `drawnExtentOf` | file only | function | `src/entity/layout-engine/schedule-layout/shape-cross-sections.ts#drawnExtentOf` | -- | function drawnExtentOf( shapeKind: ShapeKind, settings: DrawnSettings, outlineWidth: number = unnamedOutlineWidthOf(settings), |
| `labelFontSize` | file only | function | `src/entity/layout-engine/schedule-layout/shape-cross-sections.ts#labelFontSize` | -- | function labelFontSize(shapeKind: ShapeKind, settings: DrawnSettings): number |
| `labelLiftOf` | file only | function | `src/entity/layout-engine/schedule-layout/shape-cross-sections.ts#labelLiftOf` | -- | function labelLiftOf(shapeKind: ShapeKind, settings: DrawnSettings): number |
| `outlineWidthOf` | file only | function | `src/entity/layout-engine/schedule-layout/shape-cross-sections.ts#outlineWidthOf` | -- | function outlineWidthOf(stroke: Pick<Stroke, 'widthPx'> \| undefined, settings: DrawnSettings): number |
| `planHeightOf` | file only | function | `src/entity/layout-engine/schedule-layout/shape-cross-sections.ts#planHeightOf` | -- | function planHeightOf(shapeKind: ShapeKind, settings: DrawnSettings): number |
| `shapeHeightOf` | file only | function | `src/entity/layout-engine/schedule-layout/shape-cross-sections.ts#shapeHeightOf` | -- | function shapeHeightOf(shapeKind: ShapeKind, settings: DrawnSettings): number |
| `zoomYAtPlanHeightFloor` | file only | function | `src/entity/layout-engine/schedule-layout/shape-cross-sections.ts#zoomYAtPlanHeightFloor` | -- | function zoomYAtPlanHeightFloor(settings: DrawnSettings): number |
| `scrolledPlacements` | file only | function | `src/entity/layout-engine/schedule-layout/task-group-scroll.ts#scrolledPlacements` | -- | function scrolledPlacements( placements: readonly TaskPlacement[], offsetY: number, pinnedIdsPlaced: ReadonlySet<string>, ): readonly TaskPlacement[] |
| `scrolledTaskGroups` | file only | function | `src/entity/layout-engine/schedule-layout/task-group-scroll.ts#scrolledTaskGroups` | -- | function scrolledTaskGroups(taskGroups: readonly TaskGroupPlacement[], offsetY: number): readonly TaskGroupPlacement[] |
| `scrollOffsetOf` | file only | function | `src/entity/layout-engine/schedule-layout/task-group-scroll.ts#scrollOffsetOf` | -- | function scrollOffsetOf( taskGroups: readonly TaskGroupPlacement[], settings: DocumentSettings, taskGroupLanesY: number, ): number |
| `drawnSlopeOf` | file only | function | `src/entity/layout-engine/schedule-layout/task-slope.ts#drawnSlopeOf` | -- | function drawnSlopeOf(task: Task, kind: ShapeKind, span: number, pxPerDay: number, planMinutesOf: PlanMinutesOf, settings: DrawnSettings): DrawnSlope |
| `placedSlopeOf` | file only | function | `src/entity/layout-engine/schedule-layout/task-slope.ts#placedSlopeOf` | -- | function placedSlopeOf(task: Task, slope: DrawnSlope): Pick<TaskPlacement, 'startSlopePx' \| 'finishSlopePx' \| 'isStartSlopeUnset' \| 'isFinishSlopeUnset'> |
| `serialOf` | file only | function | `src/entity/layout-engine/schedule-layout/time-axis.ts#serialOf` | -- | function serialOf(day: CalendarDay): number |
| `xOnTimeAxis` | file only | function | `src/entity/layout-engine/schedule-layout/time-axis.ts#xOnTimeAxis` | -- | function xOnTimeAxis(originSerial: number, pxPerDay: number, originX: number, day: CalendarDay): number |

## ScheduleGeometry (PI-6, `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `AnchorSnap` | entry | interface | `src/entity/layout-engine/schedule-geometry/comment-box.ts#AnchorSnap` | PI-6 | 型。 |
| `AnchorSnapPoint` | entry | type | `src/entity/layout-engine/schedule-geometry/comment-box.ts#AnchorSnapPoint` | -- | type AnchorSnapPoint = Extract<LeaderTarget, { readonly type: 'task' }>['snapPoint'] |
| `anchorSnapsOf` | entry | function | `src/entity/layout-engine/schedule-geometry/comment-box.ts#anchorSnapsOf` | PI-6 | 描いたタスクの図形とハイライトボックスの、線先が吸着できる 8 点の並び（`LF-15`）。 |
| `AnchorTarget` | entry | type | `src/entity/layout-engine/schedule-geometry/comment-box.ts#AnchorTarget` | -- | type AnchorTarget = \| |
| `AnchorTaskFigure` | entry | type | `src/entity/layout-engine/schedule-geometry/comment-box.ts#AnchorTaskFigure` | -- | type AnchorTaskFigure = Extract<LeaderTarget, { readonly type: 'task' }>['snapPart'] |
| `arrowHeadOf` | entry | function | `src/entity/layout-engine/schedule-geometry/dependency-route.ts#arrowHeadOf` | PI-6 | 描いた依存線の矢じりの 3 点 —— 先端と、底辺の両端（高さは 表 T-201 の `S-19`、底辺は `S-300`）。 |
| `BarGeometry` | entry | type | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#BarGeometry` | PI-6 | 型。 |
| `commentAnchorPointOf` | entry | function | `src/entity/layout-engine/schedule-geometry/comment-box.ts#commentAnchorPointOf` | PI-6 | コメントボックスの線先を描く点 —— `LF-15`（自由点か、吸着した対象の 8 点の 1 つ）。 |
| `CommentGeometry` | entry | interface | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#CommentGeometry` | PI-6 | 型。 |
| `ContinuationGeometry` | entry | interface | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#ContinuationGeometry` | -- | interface ContinuationGeometry |
| `DeadlineGeometry` | entry | interface | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#DeadlineGeometry` | -- | interface DeadlineGeometry |
| `DependencyEndGeometry` | entry | interface | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#DependencyEndGeometry` | -- | interface DependencyEndGeometry |
| `DependencyGeometry` | entry | interface | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#DependencyGeometry` | PI-6 | 型。 |
| `DocumentLine` | entry | interface | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#DocumentLine` | -- | interface DocumentLine |
| `DrawnDependency` | entry | interface | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#DrawnDependency` | PI-6 | 型。 |
| `DrawnGeometry` | entry | interface | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#DrawnGeometry` | PI-6 | 型。 |
| `drawnTipLanePercentsOf` | entry | function | `src/entity/layout-engine/schedule-geometry/comment-box.ts#drawnTipLanePercentsOf` | PI-6 | タスクに吸着した線先を描いた所を、そのタスクの帯の % で求める（`IMPS-833`、`FR-019`）。 |
| `DualCursorGeometry` | entry | interface | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#DualCursorGeometry` | -- | interface DualCursorGeometry |
| `DummyGeometry` | entry | interface | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#DummyGeometry` | -- | interface DummyGeometry |
| `Elision` | entry | type | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#Elision` | -- | type Elision = 'EL-3' \| 'EL-4' \| 'EL-5' \| 'EL-6' |
| `FarEndGeometry` | entry | interface | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#FarEndGeometry` | -- | interface FarEndGeometry |
| `freeAnchorPointOf` | entry | function | `src/entity/layout-engine/schedule-geometry/comment-box.ts#freeAnchorPointOf` | PI-6 | 自由点の線先を描く点 —— `LF-15` の自由点の段（日時の横、帯の中の高さの縦）。 |
| `geometryFromLayout` | entry | function | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#geometryFromLayout` | PI-6 | `geometryInView(scheduleGeometryOf(…))` と同じ形の答え（`DrawnGeometry`）を 1 度で求める。 |
| `GeometryInputs` | entry | interface | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#GeometryInputs` | -- | interface GeometryInputs |
| `geometryInView` | entry | function | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#geometryInView` | PI-6 | `ScheduleGeometry` を表示位置へ平行移動で動かし、そのフレームの依存線を判じて `DrawnGeometry` を答える（`01-04-requirements.md` の 表 T-743 の `IMPS-2053`・`IMPS-2075`〜`IMPS-2077`）。 |
| `HighlightGeometry` | entry | interface | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#HighlightGeometry` | PI-6 | 型。 |
| `isLinkInBand` | entry | function | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#isLinkInBand` | PI-6 | 依存線を、ピン止めの帯（`01-04-requirements.md` の `FR-098`）の中に描くかを答える —— 帯に留めた `Task` の集合と、描くフレームが答えた線（`DrawnDependency`）の省き方（同書の 表 T-303 の `EL-4` ／ `EL-5`、表 T-743 の `IM...` |
| `LabelPull` | entry | interface | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#LabelPull` | -- | interface LabelPull |
| `leaderOf` | entry | function | `src/entity/layout-engine/schedule-geometry/comment-box.ts#leaderOf` | PI-6 | そのコメントボックスの引出し線。 |
| `MarkerGeometry` | entry | interface | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#MarkerGeometry` | PI-6 | 型。 |
| `MilestoneLayer` | entry | interface | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#MilestoneLayer` | -- | interface MilestoneLayer |
| `MilestoneLayerRole` | entry | type | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#MilestoneLayerRole` | -- | type MilestoneLayerRole = 'body' \| 'inner' \| 'dot' \| 'shade' |
| `ParentTaskFamilies` | entry | interface | `src/entity/layout-engine/schedule-geometry/parent-task-arrows.ts#ParentTaskFamilies` | PI-6 | 型。 |
| `Path` | entry | type | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#Path` | PI-6 | 型。 |
| `PathSegment` | entry | type | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#PathSegment` | -- | type PathSegment = \| { readonly command: 'M' \| 'L'; readonly to: Point } \| { readonly command: 'Q'; readonly control: Point; readonly to: Point } \| |
| `Point` | entry | interface | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#Point` | PI-6 | 型。 |
| `point` | entry | function | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#point` | -- | function point(x: number, y: number): Point |
| `ProgressSymbol` | entry | type | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#ProgressSymbol` | -- | type ProgressSymbol = ReturnType<typeof progressMarkerOf> |
| `PulledLabelDrawn` | entry | interface | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#PulledLabelDrawn` | -- | interface PulledLabelDrawn |
| `ResumeGeometry` | entry | interface | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#ResumeGeometry` | -- | interface ResumeGeometry |
| `RoutePattern` | entry | type | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#RoutePattern` | -- | type RoutePattern = 'RP-1' \| 'RP-2' \| 'RP-3' \| 'RP-4' \| 'RP-5' \| 'RP-6' \| 'RP-7' \| 'RP-8' |
| `ScheduleGeometry` | entry | interface | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#ScheduleGeometry` | PI-6 | 型。 |
| `scheduleGeometryOf` | entry | function | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#scheduleGeometryOf` | PI-6 | 割り付けから、描くものの形を表示位置を読まずに組む（表 T-068 の `LC-10`、`01-04-requirements.md` の 表 T-743 の `IMPS-2073`）。 |
| `selectedLinksOf` | entry | function | `src/entity/layout-engine/schedule-geometry/dependency-route.ts#selectedLinksOf` | PI-6 | 選んでいる依存線（表 T-023c の `SL-8`）を、先行と後続の `UID` の対の鍵の集合で答える。 |
| `SpanDot` | entry | interface | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#SpanDot` | -- | interface SpanDot |
| `statusLineInstantOf` | entry | function | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#statusLineInstantOf` | PI-6 | 基準日線を引く瞬間（分）。 |
| `statusLineXOf` | entry | function | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#statusLineXOf` | -- | function statusLineXOf(inputs: GeometryInputs, statusDate: CalendarDay): number |
| `TaskGeometry` | entry | interface | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#TaskGeometry` | PI-6 | 型。 |
| `TaskSpanIndex` | entry | interface | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#TaskSpanIndex` | -- | interface TaskSpanIndex |
| `ViewRemaking` | entry | interface | `src/entity/layout-engine/schedule-geometry/schedule-geometry.ts#ViewRemaking` | -- | interface ViewRemaking |
| `AnchorSurroundings` | file only | interface | `src/entity/layout-engine/schedule-geometry/comment-box.ts#AnchorSurroundings` | -- | interface AnchorSurroundings |
| `commentGeometry` | file only | function | `src/entity/layout-engine/schedule-geometry/comment-box.ts#commentGeometry` | -- | function commentGeometry( schedule: ScheduleData, settings: DrawnSettings, layout: LayoutInView, snaps: readonly AnchorSnap[], ): readonly CommentGeometry[] |
| `dependencyShapeOf` | file only | function | `src/entity/layout-engine/schedule-geometry/dependency-route.ts#dependencyShapeOf` | -- | function dependencyShapeOf(inputs: RouteReading, predecessor: DependencyEndGeometry, successor: DependencyEndGeometry, linkType: number, documentStackTiers: ... |
| `drawnDependenciesOf` | file only | function | `src/entity/layout-engine/schedule-geometry/dependency-route.ts#drawnDependenciesOf` | -- | function drawnDependenciesOf(shapes: readonly DependencyGeometry[], index: LineIndex, frame: LineFrame, landed: { readonly predecessorUid: number; readonly s... |
| `elisionOf` | file only | function | `src/entity/layout-engine/schedule-geometry/dependency-route.ts#elisionOf` | -- | function elisionOf(isPredecessorSeen: boolean, isSuccessorSeen: boolean): Elision |
| `EndPlace` | file only | type | `src/entity/layout-engine/schedule-geometry/dependency-route.ts#EndPlace` | -- | type EndPlace = \| { readonly kind: 'placed'; readonly placementAt: number } \| { readonly kind: 'standing'; readonly startInstant: number; readonly finishInst... |
| `farEndIn` | file only | function | `src/entity/layout-engine/schedule-geometry/dependency-route.ts#farEndIn` | -- | function farEndIn(end: LinkEnd, facts: DependencyEndGeometry, area: ScreenRect, floor: number): FarEndGeometry |
| `hasPlanDates` | file only | function | `src/entity/layout-engine/schedule-geometry/dependency-route.ts#hasPlanDates` | -- | function hasPlanDates(task: Task): boolean |
| `isAtLeastDrawnPx` | file only | function | `src/entity/layout-engine/schedule-geometry/dependency-route.ts#isAtLeastDrawnPx` | -- | function isAtLeastDrawnPx(value: number, bound: number): boolean |
| `isSeen` | file only | function | `src/entity/layout-engine/schedule-geometry/dependency-route.ts#isSeen` | -- | function isSeen(far: FarEndGeometry): boolean |
| `LineFrame` | file only | interface | `src/entity/layout-engine/schedule-geometry/dependency-route.ts#LineFrame` | -- | interface LineFrame |
| `LineIndex` | file only | interface | `src/entity/layout-engine/schedule-geometry/dependency-route.ts#LineIndex` | -- | interface LineIndex |
| `lineIndexOf` | file only | function | `src/entity/layout-engine/schedule-geometry/dependency-route.ts#lineIndexOf` | -- | function lineIndexOf(shapes: readonly DependencyGeometry[], stackTiers: { readonly band: StackTierIndex; readonly scrolling: StackTierIndex }): LineIndex |
| `LinkEnd` | file only | interface | `src/entity/layout-engine/schedule-geometry/dependency-route.ts#LinkEnd` | -- | interface LinkEnd |
| `linkEndIn` | file only | function | `src/entity/layout-engine/schedule-geometry/dependency-route.ts#linkEndIn` | -- | function linkEndIn(layout: LayoutInView, settings: DrawnSettings, taskUid: number, place: EndPlace, floor: number): LinkEnd |
| `placedEndOf` | file only | function | `src/entity/layout-engine/schedule-geometry/dependency-route.ts#placedEndOf` | -- | function placedEndOf(placed: TaskPlacement, settings: DrawnSettings): LinkEnd |
| `plannedPlacementsOf` | file only | function | `src/entity/layout-engine/schedule-geometry/dependency-route.ts#plannedPlacementsOf` | -- | function plannedPlacementsOf(inputs: GeometryInputs): readonly TaskPlacement[] |
| `planSpanWidthOf` | file only | function | `src/entity/layout-engine/schedule-geometry/dependency-route.ts#planSpanWidthOf` | -- | function planSpanWidthOf(layout: LayoutInView, x: number, finishInstant: number, settings: DrawnSettings): number |
| `routedDependency` | file only | function | `src/entity/layout-engine/schedule-geometry/dependency-route.ts#routedDependency` | -- | function routedDependency(inputs: RouteReading, predecessor: SightedEnd, successor: SightedEnd, linkType: number, elision: Elision, stackTiers: StackTiers): ... |
| `ShiftedStackTiers` | file only | interface | `src/entity/layout-engine/schedule-geometry/dependency-route.ts#ShiftedStackTiers` | -- | interface ShiftedStackTiers |
| `SightedEnd` | file only | interface | `src/entity/layout-engine/schedule-geometry/dependency-route.ts#SightedEnd` | -- | interface SightedEnd |
| `StackTierIndex` | file only | interface | `src/entity/layout-engine/schedule-geometry/dependency-route.ts#StackTierIndex` | -- | interface StackTierIndex |
| `stackTierIndexesOf` | file only | function | `src/entity/layout-engine/schedule-geometry/dependency-route.ts#stackTierIndexesOf` | -- | function stackTierIndexesOf(layout: LayoutInView, settings: DrawnSettings): { readonly band: StackTierIndex; readonly scrolling: StackTierIndex } |
| `StackTiers` | file only | type | `src/entity/layout-engine/schedule-geometry/dependency-route.ts#StackTiers` | -- | type StackTiers = readonly ShiftedStackTiers[] |
| `standingEndOf` | file only | function | `src/entity/layout-engine/schedule-geometry/dependency-route.ts#standingEndOf` | -- | function standingEndOf(taskUid: number, x: number, width: number, y: number): LinkEnd |
| `unseenEndStubOf` | file only | function | `src/entity/layout-engine/schedule-geometry/dependency-route.ts#unseenEndStubOf` | -- | function unseenEndStubOf(from: Point, toward: number, settings: DrawnSettings): |
| `DualCursorDates` | file only | interface | `src/entity/layout-engine/schedule-geometry/dual-cursor.ts#DualCursorDates` | -- | interface DualCursorDates |
| `dualCursorGeometry` | file only | function | `src/entity/layout-engine/schedule-geometry/dual-cursor.ts#dualCursorGeometry` | -- | function dualCursorGeometry( placed: DualCursorDates \| null, layout: LayoutInView, regions: ScreenRegions, ): DualCursorGeometry \| null |
| `drawnAnnotationNumber` | file only | function | `src/entity/layout-engine/schedule-geometry/highlight-box.ts#drawnAnnotationNumber` | -- | function drawnAnnotationNumber(held: number \| null \| undefined, row: AnnotationNumberRow): number |
| `highlightGeometry` | file only | function | `src/entity/layout-engine/schedule-geometry/highlight-box.ts#highlightGeometry` | -- | function highlightGeometry(schedule: ScheduleData, layout: LayoutInView): readonly HighlightGeometry[] |
| `opacityOf` | file only | function | `src/entity/layout-engine/schedule-geometry/highlight-box.ts#opacityOf` | -- | function opacityOf(paint: Pick<Paint, 'opacityPercent'>): number |
| `ParentTaskArrowGeometry` | file only | interface | `src/entity/layout-engine/schedule-geometry/parent-task-arrows.ts#ParentTaskArrowGeometry` | -- | interface ParentTaskArrowGeometry |
| `ParentTaskCandidateGeometry` | file only | interface | `src/entity/layout-engine/schedule-geometry/parent-task-arrows.ts#ParentTaskCandidateGeometry` | -- | interface ParentTaskCandidateGeometry |
| `ParentTaskGeometry` | file only | interface | `src/entity/layout-engine/schedule-geometry/parent-task-arrows.ts#ParentTaskGeometry` | -- | interface ParentTaskGeometry |
| `parentTaskGeometryOf` | file only | function | `src/entity/layout-engine/schedule-geometry/parent-task-arrows.ts#parentTaskGeometryOf` | -- | function parentTaskGeometryOf(inputs: GeometryInputs, families: ParentTaskFamilies \| null): ParentTaskGeometry |
| `ParentTaskQueryGeometry` | file only | interface | `src/entity/layout-engine/schedule-geometry/parent-task-arrows.ts#ParentTaskQueryGeometry` | -- | interface ParentTaskQueryGeometry |
| `guidesOf` | file only | function | `src/entity/layout-engine/schedule-geometry/plan-actual-guides.ts#guidesOf` | -- | function guidesOf(inputs: GeometryInputs, task: Task, placed: TaskPlacement, actualHeight: number, actual: BarGeometry \| null): readonly Path[] |
| `progressLineOf` | file only | function | `src/entity/layout-engine/schedule-geometry/progress-line.ts#progressLineOf` | -- | function progressLineOf(inputs: GeometryInputs): Path |
| `baselineBarOf` | file only | function | `src/entity/layout-engine/schedule-geometry/task-figures.ts#baselineBarOf` | -- | function baselineBarOf(placed: TaskPlacement, x0: number, x1: number, top: number, height: number, isPointInTime: boolean, settings: DrawnSettings): BarGeometry |
| `dummyEndsByFromOf` | file only | function | `src/entity/layout-engine/schedule-geometry/task-figures.ts#dummyEndsByFromOf` | -- | function dummyEndsByFromOf(inputs: Omit<GeometryInputs, 'dummyEndByFrom'>): ReadonlyMap<string, CalendarDay> |
| `taskGeometryOf` | file only | function | `src/entity/layout-engine/schedule-geometry/task-figures.ts#taskGeometryOf` | -- | function taskGeometryOf(inputs: GeometryInputs, task: Task, placed: TaskPlacement): TaskGeometry |
| `thinTierMiddle` | file only | function | `src/entity/layout-engine/schedule-geometry/task-figures.ts#thinTierMiddle` | -- | function thinTierMiddle(placed: TaskPlacement, settings: DrawnSettings, isActual: boolean): number |

## ItemHitArea (PI-7, `src/entity/layout-engine/item-hit-area/item-hit-area.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `acrossOf` | entry | function | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#acrossOf` | -- | function acrossOf(box: ScreenRect): Span |
| `anchorSnapAt` | entry | function | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#anchorSnapAt` | PI-7 | 離した点（押した点）が吸着するコメントボックスの線先の点 —— 縦と横へそれぞれ `S-292` の正方形の中で、いちばん近い点。 |
| `answersAtPointer` | entry | function | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#answersAtPointer` | PI-7 | `PointerWalk` と点から、押したときの当たりと、説明の持ち主（表 T-040 の `EZ-6`）を 1 度の歩きで答える。 |
| `BandCut` | entry | type | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#BandCut` | -- | type BandCut = NonNullable<DrawnGeometry['pinnedBand']> \| null |
| `bandOfBar` | entry | function | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#bandOfBar` | -- | function bandOfBar(bar: BarGeometry \| null): ScreenRect \| null |
| `bottomOf` | entry | function | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#bottomOf` | -- | function bottomOf(box: ScreenRect): number |
| `boxOfMarker` | entry | function | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#boxOfMarker` | -- | function boxOfMarker(marker: MarkerGeometry \| null): ScreenRect \| null |
| `boxOfPath` | entry | function | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#boxOfPath` | -- | function boxOfPath(points: Path): ScreenRect \| null |
| `BoxPart` | entry | type | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#BoxPart` | -- | type BoxPart = \| { readonly kind: 'body' } \| { readonly kind: 'anchor' } \| { readonly kind: 'leader' } \| |
| `centerOf` | entry | function | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#centerOf` | -- | function centerOf(box: ScreenRect): Point |
| `cutCovers` | entry | function | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#cutCovers` | -- | function cutCovers<T extends { readonly covers: (x: number, y: number) => boolean }>( one: T, cut: BandCut, isCut: boolean, ): T |
| `cutRect` | entry | function | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#cutRect` | -- | function cutRect(box: ScreenRect \| null, cut: BandCut, isCut: boolean): ScreenRect \| null |
| `DependencyEnd` | entry | interface | `src/entity/layout-engine/item-hit-area/dependency-end.ts#DependencyEnd` | PI-7 | 型。 |
| `dependencyEndAtPointer` | entry | function | `src/entity/layout-engine/item-hit-area/dependency-end.ts#dependencyEndAtPointer` | PI-7 | `FR-009` の「左半分 / 右半分」を答える。 |
| `dependencyItemOf` | entry | function | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#dependencyItemOf` | -- | function dependencyItemOf(line: DrawnDependency): Item |
| `dependencyStartOfHit` | entry | function | `src/entity/layout-engine/item-hit-area/dependency-end.ts#dependencyStartOfHit` | PI-7 | 押したときの当たり（`itemAtPointer` の答え）から、引き出す依存線の起点を答える。 |
| `downOf` | entry | function | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#downOf` | -- | function downOf(box: ScreenRect): Span |
| `Drawn` | entry | type | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#Drawn` | -- | type Drawn = |
| `drawnOfBar` | entry | function | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#drawnOfBar` | -- | function drawnOfBar(bar: BarGeometry \| null): Drawn \| null |
| `GrabArea` | entry | type | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#GrabArea` | PI-7 | 掴んだ所の型 —— `FR-104` の 表 T-266 と 表 T-023d の行 ID の集合。 |
| `GrabSizes` | entry | type | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#GrabSizes` | -- | type GrabSizes = typeof NOT_STORED_SIZES |
| `grabSizesOf` | entry | function | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#grabSizesOf` | PI-7 | `itemAtPointer` に渡す掴み代の大きさを、`_assets/tbl-settings.md` の 表 T-206 の掴み代の行（`01-04-requirements.md` の `FR-104` の 表 T-266 が読む `S-250` 〜 `S-290` と、`S-137` / `S-230`... |
| `grown` | entry | function | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#grown` | -- | function grown(box: ScreenRect, across: number, down: number): ScreenRect |
| `HintHolder` | entry | interface | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#HintHolder` | -- | interface HintHolder |
| `Hit` | entry | interface | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#Hit` | PI-7 | 型。 |
| `isCutAway` | entry | function | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#isCutAway` | -- | function isCutAway(cut: BandCut, isCut: boolean, y: number): boolean |
| `isInsideOutline` | entry | function | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#isInsideOutline` | -- | function isInsideOutline(x: number, y: number, points: Path): boolean |
| `isInsideRect` | entry | function | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#isInsideRect` | PI-7 | 点が矩形の中（縁を含む）にあるかを答える。 |
| `isLineScrolling` | entry | function | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#isLineScrolling` | -- | function isLineScrolling(cut: BandCut, line: DrawnDependency, isWholeRoute: boolean): boolean |
| `isScrolling` | entry | function | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#isScrolling` | -- | function isScrolling(cut: BandCut, taskUid: number): boolean |
| `isTaskDrawn` | entry | function | `src/entity/layout-engine/item-hit-area/drawn-selection.ts#isTaskDrawn` | PI-7 | 1 つのタスクの幾何が、表 T-023c の結びの「描かれている」に当たるかを答える —— 予定・実績・実績ダミー（表 T-240）のどれかが在れば真とする。 |
| `Item` | entry | type | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#Item` | -- | type Item = \| { readonly kind: 'task'; readonly taskUid: number } \| { readonly kind: 'dependency'; readonly predecessorUid: number; readonly successorUid: nu... |
| `itemAtPointer` | entry | function | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#itemAtPointer` | PI-7 | 対象は 表 T-023c の `SL-1`。 |
| `itemsInMarquee` | entry | function | `src/entity/layout-engine/item-hit-area/marquee.ts#itemsInMarquee` | PI-7 | `SL-3`。 |
| `keptByVerticalNearness` | entry | function | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#keptByVerticalNearness` | -- | function keptByVerticalNearness( regions: readonly Region[], shapes: readonly TaskShape[], y: number, ): readonly Region[] |
| `merged` | entry | function | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#merged` | -- | function merged(a: ScreenRect \| null, b: ScreenRect \| null): ScreenRect \| null |
| `PointerAnswers` | entry | interface | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#PointerAnswers` | PI-7 | 型。 |
| `PointerResolution` | entry | type | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#PointerResolution` | -- | type PointerResolution = 'press' \| 'doubleClick' \| 'hint' |
| `PointerWalk` | entry | interface | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#PointerWalk` | PI-7 | 型。 |
| `pointerWalkOf` | entry | function | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#pointerWalkOf` | PI-7 | 描いた幾何と掴み代の大きさ（`grabSizesOf` の答え）から、点に依らない当たりの領域 —— 依存線の領域 —— を 1 度に組んで答える。 |
| `rectOfSpans` | entry | function | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#rectOfSpans` | -- | function rectOfSpans(across: Span, down: Span): ScreenRect \| null |
| `Region` | entry | type | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#Region` | -- | type Region = |
| `rightOf` | entry | function | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#rightOf` | -- | function rightOf(box: ScreenRect): number |
| `selectionWithinDrawn` | entry | function | `src/entity/layout-engine/item-hit-area/drawn-selection.ts#selectionWithinDrawn` | PI-7 | 選択から、幾何に描かれていないタスクを外した選択を答える。 |
| `selectionWithinPlacedTaskGroups` | entry | function | `src/entity/layout-engine/item-hit-area/drawn-selection.ts#selectionWithinPlacedTaskGroups` | PI-7 | `selectionWithinDrawn` の答えに、表 T-023c が名指さないタスクグループ —— ピン止めの帯に入りきらないタスクグループ（`FR-098`）と、段数の安全弁（表 T-014 の `ST-7`）が置かなかったタスクグループ —— のタスクを戻した選択を答える。 |
| `Span` | entry | type | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#Span` | -- | type Span = { readonly from: number; readonly to: number } |
| `TypeName` | entry | type | `src/entity/layout-engine/item-hit-area/item-hit-area.ts#TypeName` | -- | type TypeName = \| 'slope' \| 'markerOutside' \| 'resume' \| 'dummy' \| 'actualEnd' \| 'dependencyContinuation' \| 'dependency' \| 'planEnd' \| 'markerInside' \| 'mile... |
| `pulledLabelBoxesOf` | file only | function | `src/entity/layout-engine/item-hit-area/pulled-label-hit.ts#pulledLabelBoxesOf` | -- | function pulledLabelBoxesOf(task: TaskGeometry, sizes: GrabSizes): readonly ScreenRect[] |
| `pulledLabelHitOf` | file only | function | `src/entity/layout-engine/item-hit-area/pulled-label-hit.ts#pulledLabelHitOf` | -- | function pulledLabelHitOf(geometry: DrawnGeometry, sizes: GrabSizes, x: number, y: number): Hit \| null |
| `cutShape` | file only | function | `src/entity/layout-engine/item-hit-area/task-grab-regions.ts#cutShape` | -- | function cutShape(shape: TaskShape, cut: BandCut): TaskShape |
| `isOnTheDrawnShape` | file only | function | `src/entity/layout-engine/item-hit-area/task-grab-regions.ts#isOnTheDrawnShape` | -- | function isOnTheDrawnShape(shape: TaskShape, x: number, y: number): boolean |
| `NearTasks` | file only | type | `src/entity/layout-engine/item-hit-area/task-grab-regions.ts#NearTasks` | -- | type NearTasks = { readonly shapes: readonly TaskShape[]; readonly regions: readonly Region[] } |
| `nearTasksOf` | file only | function | `src/entity/layout-engine/item-hit-area/task-grab-regions.ts#nearTasksOf` | -- | function nearTasksOf(geometry: DrawnGeometry, sizes: GrabSizes, reach: number, x: number, y: number): NearTasks |
| `regionsOfTask` | file only | function | `src/entity/layout-engine/item-hit-area/task-grab-regions.ts#regionsOfTask` | -- | function regionsOfTask(shape: TaskShape, sizes: GrabSizes): readonly (Region \| null)[] |
| `shapeOf` | file only | function | `src/entity/layout-engine/item-hit-area/task-grab-regions.ts#shapeOf` | -- | function shapeOf(task: TaskGeometry): TaskShape |
| `TaskShape` | file only | type | `src/entity/layout-engine/item-hit-area/task-grab-regions.ts#TaskShape` | -- | type TaskShape = |
| `verticalDistanceOf` | file only | function | `src/entity/layout-engine/item-hit-area/task-grab-regions.ts#verticalDistanceOf` | -- | function verticalDistanceOf(shape: TaskShape, y: number): number |

## ApplyDocumentChange (PI-8, `src/use-case/apply-document-change/apply-document-change.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `applyDocumentChange` | entry | function | `src/use-case/apply-document-change/apply-document-change.ts#applyDocumentChange` | PI-8 | `non-pure`。 |
| `ApplyOutcome` | entry | type | `src/use-case/apply-document-change/apply-document-change.ts#ApplyOutcome` | -- | type ApplyOutcome = \| { readonly ok: false; readonly refusal: ChangeRefusal } \| |
| `BatchRefusal` | entry | type | `src/use-case/apply-document-change/document-change-plan.ts#BatchRefusal` | PI-8 | 型。 |
| `ChangeAudience` | entry | interface | `src/use-case/apply-document-change/apply-document-change.ts#ChangeAudience` | PI-8 | 型。 |
| `ChangedViewValues` | entry | interface | `src/use-case/apply-document-change/document-change-plan.ts#ChangedViewValues` | PI-8 | 型。 |
| `changedViewValuesOf` | entry | function | `src/use-case/apply-document-change/document-change-plan.ts#changedViewValuesOf` | PI-8 | `non-pure`。 |
| `ChangeRefusal` | entry | type | `src/use-case/apply-document-change/document-change-plan.ts#ChangeRefusal` | PI-8 | 型。 |
| `ChangeStep` | entry | interface | `src/use-case/undo-edit/undo-edit.ts#ChangeStep` | -- | interface ChangeStep |
| `DocumentCommand` | entry | type | `src/use-case/edit-document/edit-document.ts#DocumentCommand` | PI-8 | 型。 |
| `DocumentHolder` | entry | interface | `src/use-case/apply-document-change/apply-document-change.ts#DocumentHolder` | PI-8 | 型。 |
| `EditReport` | entry | interface | `src/use-case/edit-document/edit-document.ts#EditReport` | -- | interface EditReport |
| `HeldDocument` | entry | interface | `src/use-case/undo-edit/undo-edit.ts#HeldDocument` | PI-8 | 型。 |
| `ImportCall` | entry | type | `src/use-case/apply-document-change/document-change-plan.ts#ImportCall` | -- | type ImportCall<TChoice extends ImportRequest['choice']> = Omit< |
| `isSameApartFromViewValues` | entry | function | `src/use-case/apply-document-change/document-change-plan.ts#isSameApartFromViewValues` | PI-8 | `non-pure`。 |
| `isUnsavedEditsDiscardAgreed` | entry | function | `src/use-case/apply-document-change/document-change-plan.ts#isUnsavedEditsDiscardAgreed` | PI-8 | `non-pure`。 |
| `PlanInput` | entry | interface | `src/use-case/apply-document-change/document-change-plan.ts#PlanInput` | PI-8 | 型。 |
| `replaceDocument` | entry | function | `src/use-case/apply-document-change/apply-document-change.ts#replaceDocument` | PI-8 | `non-pure`。 |
| `ReplacementCall` | entry | type | `src/use-case/apply-document-change/document-change-plan.ts#ReplacementCall` | PI-8 | 型。 |
| `ReplacementInput` | entry | interface | `src/use-case/apply-document-change/document-change-plan.ts#ReplacementInput` | -- | interface ReplacementInput |
| `ReplacementRefusal` | entry | type | `src/use-case/apply-document-change/document-change-plan.ts#ReplacementRefusal` | PI-8 | 型。 |
| `ReplaceOutcome` | entry | type | `src/use-case/apply-document-change/apply-document-change.ts#ReplaceOutcome` | PI-8 | まるごと差し替えた結果（`05-07-design.md` の 表 T-230）。 |
| `SettingsLimits` | entry | interface | `src/use-case/edit-document/edit-document-settings.ts#SettingsLimits` | -- | interface SettingsLimits |
| `WriteReadiness` | entry | interface | `src/use-case/apply-document-change/document-change-plan.ts#WriteReadiness` | PI-8 | 型。 |
| `ChangePlan` | file only | type | `src/use-case/apply-document-change/document-change-plan.ts#ChangePlan` | -- | type ChangePlan = \| { readonly ok: false; readonly refusal: ChangeRefusal } \| |
| `MomentRefusal` | file only | type | `src/use-case/apply-document-change/document-change-plan.ts#MomentRefusal` | -- | type MomentRefusal = |
| `planDocumentChange` | file only | function | `src/use-case/apply-document-change/document-change-plan.ts#planDocumentChange` | -- | function planDocumentChange(input: PlanInput): ChangePlan |
| `planDocumentReplacement` | file only | function | `src/use-case/apply-document-change/document-change-plan.ts#planDocumentReplacement` | -- | function planDocumentReplacement(input: ReplacementInput): ReplacementPlan |
| `ReplacementPlan` | file only | type | `src/use-case/apply-document-change/document-change-plan.ts#ReplacementPlan` | -- | type ReplacementPlan = \| { readonly ok: false; readonly refusal: ReplacementRefusal } \| |
| `StampRefusal` | file only | type | `src/use-case/apply-document-change/document-change-plan.ts#StampRefusal` | -- | type StampRefusal = { readonly step: 'WS-1'; readonly reason: 'staleStamp' } |
| `StepOwnerRefusal` | file only | type | `src/use-case/apply-document-change/document-change-plan.ts#StepOwnerRefusal` | -- | type StepOwnerRefusal = { readonly step: 'WS-3'; readonly reason: 'noStepToMove' \| 'notOwnStep' } |
| `updateTimeAfterEarlierOnes` | file only | function | `src/use-case/apply-document-change/document-change-plan.ts#updateTimeAfterEarlierOnes` | -- | function updateTimeAfterEarlierOnes(now: string, held: HeldDocument): string |
| `withViewValuesOf` | file only | function | `src/use-case/apply-document-change/document-change-plan.ts#withViewValuesOf` | -- | function withViewValuesOf(document: Document, leaving: Document): Document |

## EditDocument (PI-9, `src/use-case/edit-document/edit-document.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `acceptedEdit` | entry | function | `src/use-case/edit-document/edit-document.ts#acceptedEdit` | -- | function acceptedEdit(document: Document, report: Partial<EditReport> = NOTHING_TO_TELL): EditResult |
| `ActualGrabHold` | entry | type | `src/use-case/edit-document/edit-task.ts#ActualGrabHold` | -- | type ActualGrabHold = TaskCommandOf<'beginTaskActual'>['grabbedPoint'] |
| `actualToPlannedDurationPercent` | entry | function | `src/use-case/edit-document/actual-to-planned-duration-percent.ts#actualToPlannedDurationPercent` | PI-9 | GRS はタスクの日付とプロジェクトカレンダーから予実期間比（%）を求める（`FR-012`）。 |
| `actualToPlannedDurationPercentCounterOf` | entry | function | `src/use-case/edit-document/actual-to-planned-duration-percent.ts#actualToPlannedDurationPercentCounterOf` | PI-9 | GRS は、1 つの文書について予実期間比（%）を数える数え手を 1 つ作り、暦の索引を全タスクで共有する（`FR-012`）。 |
| `additionalTimeZonesKeptIn` | entry | function | `src/use-case/edit-document/edit-document-settings.ts#additionalTimeZonesKeptIn` | PI-9 | 追加のタイムゾーン（`additionalTimeZones`）を、初めの 4 つまでに切る（`FR-156` の 表 T-603 の `IMPS-738`）。 |
| `AnnotationAnchor` | entry | type | `src/use-case/edit-document/edit-annotation.ts#AnnotationAnchor` | PI-9 | 型。 |
| `AnnotationCommand` | entry | type | `src/use-case/edit-document/edit-annotation.ts#AnnotationCommand` | -- | type AnnotationCommand = \| |
| `baseChangeCommandsOf` | entry | function | `src/use-case/edit-document/edit-document-settings.ts#baseChangeCommandsOf` | PI-9 | 選んだタイムゾーンと答え（換算して適用する ／ 換算しない）で基準を変える命令（表 T-108 の `CM-111`、または `CM-94` と `CM-111` の 2 つを 1 回の書き込みで） —— 当てても何も変わらないときは無い（`FR-156`、表 T-369 の `FO-14` の答え） |
| `BaseChangeWay` | entry | type | `src/use-case/edit-document/edit-document-settings.ts#BaseChangeWay` | -- | type BaseChangeWay = 'keepGlobalTime' \| 'keepLocalTime' |
| `BaselineTaskCommand` | entry | type | `src/use-case/edit-document/edit-baseline-task.ts#BaselineTaskCommand` | PI-9 | 型。 |
| `BaseTimeZones` | entry | interface | `src/use-case/edit-document/edit-document-settings.ts#BaseTimeZones` | -- | interface BaseTimeZones |
| `baseTimeZonesAfterChange` | entry | function | `src/use-case/edit-document/edit-document-settings.ts#baseTimeZonesAfterChange` | -- | function baseTimeZonesAfterChange(held: BaseTimeZones, chosenRegion: string, chosenWay: BaseChangeWay): BaseTimeZones |
| `CalendarCommand` | entry | type | `src/use-case/edit-document/edit-calendar.ts#CalendarCommand` | -- | type CalendarCommand = \| |
| `ChangeLogAuthorship` | entry | type | `src/use-case/edit-document/edit-change-log.ts#ChangeLogAuthorship` | PI-9 | 型。 |
| `ChangeLogCommand` | entry | type | `src/use-case/edit-document/edit-change-log.ts#ChangeLogCommand` | PI-9 | 型。 |
| `CommandRefusal` | entry | interface | `src/use-case/edit-document/edit-document.ts#CommandRefusal` | PI-9 | 型。 |
| `commandRefusalOf` | entry | function | `src/use-case/edit-document/edit-document.ts#commandRefusalOf` | PI-9 | 編集の断り 1 つを `AV-22` の形に直す。 |
| `CommandRefusalReason` | entry | type | `src/use-case/edit-document/edit-document.ts#CommandRefusalReason` | -- | type CommandRefusalReason = \| 'commandRefused' \| EditorGroupRefusalReason \| 'malformedRequest' \| 'notDrawnYet' \| 'documentInvalid' \| 'duplicateKey' \| 'dangli... |
| `confirmationOwedBy` | entry | function | `src/use-case/edit-document/deletion-confirmations.ts#confirmationOwedBy` | PI-9 | 削除の書き込みのバッチが 表 T-234 の問い（`QN-1`・`QN-2`・`QN-10`）を負うかを決め、負うなら消える `Task` の名を挙げた問いを返す —— 連鎖は 表 T-050 の `CD-1`・`CD-2`・`CD-6` |
| `CycledPlanActual` | entry | interface | `src/use-case/edit-document/task-plan-actual.ts#CycledPlanActual` | -- | interface CycledPlanActual |
| `CycleSurroundings` | entry | interface | `src/use-case/edit-document/task-plan-actual.ts#CycleSurroundings` | -- | interface CycleSurroundings |
| `DeletionQuestion` | entry | interface | `src/use-case/edit-document/deletion-confirmations.ts#DeletionQuestion` | PI-9 | 型。 |
| `DependencyCommand` | entry | type | `src/use-case/edit-document/edit-dependency.ts#DependencyCommand` | -- | type DependencyCommand = \| |
| `DependencyEdge` | entry | type | `src/use-case/edit-document/edit-dependency.ts#DependencyEdge` | -- | type DependencyEdge = 'start' \| 'finish' |
| `DocumentCommand` | entry | type | `src/use-case/edit-document/edit-document.ts#DocumentCommand` | PI-9 | 型。 |
| `DocumentSettingsCommand` | entry | type | `src/use-case/edit-document/edit-document-settings.ts#DocumentSettingsCommand` | -- | type DocumentSettingsCommand = \| |
| `DrawnTipLanePercents` | entry | type | `src/use-case/edit-document/edit-annotation.ts#DrawnTipLanePercents` | PI-9 | 型。 |
| `editAnnotation` | entry | function | `src/use-case/edit-document/edit-annotation.ts#editAnnotation` | -- | function editAnnotation(document: Document, command: AnnotationCommand, drawnTips = NO_DRAWN_TIPS): EditResult |
| `editCalendar` | entry | function | `src/use-case/edit-document/edit-calendar.ts#editCalendar` | -- | function editCalendar(document: Document, command: CalendarCommand): EditResult |
| `editDependency` | entry | function | `src/use-case/edit-document/edit-dependency.ts#editDependency` | -- | function editDependency(document: Document, command: DependencyCommand): EditResult |
| `editDocument` | entry | function | `src/use-case/edit-document/edit-document.ts#editDocument` | PI-9 | 表 T-108 の命令を集約へ振り分ける。 |
| `editDocumentSettings` | entry | function | `src/use-case/edit-document/edit-document-settings.ts#editDocumentSettings` | -- | function editDocumentSettings(document: Document, command: DocumentSettingsCommand, limits: SettingsLimits): EditResult |
| `edited` | entry | function | `src/use-case/edit-document/edit-document.ts#acceptedEdit` | -- | function acceptedEdit(document: Document, report: Partial<EditReport> = NOTHING_TO_TELL): EditResult |
| `EditedRecord` | entry | type | `src/use-case/edit-document/edit-document.ts#EditedRecord` | -- | type EditedRecord<T> = \| { readonly ok: true; readonly record: T; readonly setPointers: readonly string[] } \| { readonly ok: false; readonly pointer: string;... |
| `editedRecord` | entry | function | `src/use-case/edit-document/edit-document.ts#editedRecord` | -- | function editedRecord<T extends object, S extends object, C extends string>( held: T, edit: SetAndClear<S, C>, groups: readonly string[], clears: readonly C[... |
| `editProject` | entry | function | `src/use-case/edit-document/edit-project.ts#editProject` | -- | function editProject(document: Document, command: ProjectCommand, writtenAt?: string): EditResult |
| `EditReport` | entry | interface | `src/use-case/edit-document/edit-document.ts#EditReport` | PI-9 | 型。 |
| `editResource` | entry | function | `src/use-case/edit-document/edit-resource.ts#editResource` | -- | function editResource(document: Document, command: ResourceCommand): EditResult |
| `EditResult` | entry | type | `src/use-case/edit-document/edit-document.ts#EditResult` | -- | type EditResult = \| { readonly ok: true; readonly document: Document; readonly report: EditReport } \| { readonly ok: false; readonly refusals: readonly Refus... |
| `editResultOfWrittenRecord` | entry | function | `src/use-case/edit-document/edit-document.ts#editResultOfWrittenRecord` | -- | function editResultOfWrittenRecord<T>( document: Document, held: T, record: T, refusals: readonly Refusal[], placed: (record: T) => Document, ): EditResult |
| `editTask` | entry | function | `src/use-case/edit-document/edit-task.ts#editTask` | -- | function editTask( document: Document, command: TaskCommand, _defaultTaskGroupName: string, drawnTips = NO_DRAWN_TIPS, isDelayFix = false, |
| `editTaskGroup` | entry | function | `src/use-case/edit-document/edit-task-group.ts#editTaskGroup` | -- | function editTaskGroup( document: Document, command: TaskGroupCommand, // Why: the router hands every aggregate the default name; no task group name is settl... |
| `fieldOf` | entry | function | `src/use-case/edit-document/edit-document.ts#fieldOf` | -- | function fieldOf(value: unknown, key: string): unknown |
| `HighlightRange` | entry | type | `src/use-case/edit-document/edit-annotation.ts#HighlightRange` | -- | type HighlightRange = Pick<HighlightBox, Exclude<keyof EditHighlightBoxSet, 'style'>> |
| `hyperlinkRefusals` | entry | function | `src/use-case/edit-document/edit-document.ts#hyperlinkRefusals` | -- | function hyperlinkRefusals(command: string, address: string \| undefined): readonly Refusal[] |
| `InvariantRefusal` | entry | interface | `src/use-case/edit-document/edit-document.ts#InvariantRefusal` | PI-9 | 型。 |
| `InvariantRow` | entry | type | `src/use-case/edit-document/edit-document.ts#InvariantRow` | PI-9 | 型。 |
| `isCommandDateTime` | entry | function | `src/use-case/edit-document/edit-document.ts#isCommandDateTime` | -- | function isCommandDateTime(value: unknown): value is string |
| `isCommandDay` | entry | function | `src/use-case/edit-document/edit-document.ts#isCommandDay` | -- | function isCommandDay(value: unknown): value is string |
| `isDayType` | entry | function | `src/use-case/edit-document/edit-calendar.ts#isDayType` | PI-9 | 数が曜日の種類（1 〜 7、1 は日曜、`AT-73`）か。 |
| `isRefusedHyperlinkAddress` | entry | function | `src/use-case/edit-document/edit-document.ts#isRefusedHyperlinkAddress` | -- | function isRefusedHyperlinkAddress(address: string): boolean |
| `isSameValue` | entry | function | `src/use-case/edit-document/edit-document.ts#isSameValue` | PI-9 | `non-pure`。 |
| `keyOutsideOf` | entry | function | `src/use-case/edit-document/edit-document.ts#keyOutsideOf` | -- | function keyOutsideOf(row: object, allowed: object): string \| undefined |
| `listsOf` | entry | function | `src/use-case/edit-document/edit-document.ts#listsOf` | PI-9 | スケジュールデータの並びを、無い鍵を空の並びとして読む |
| `MilestoneShape` | entry | type | `src/use-case/edit-document/edit-task.ts#MilestoneShape` | -- | type MilestoneShape = NonNullable<TaskStyle['milestoneShape']> |
| `NOT_STORED_ZOOM_BOUNDS` | entry | const | `src/use-case/edit-document/edit-document.ts#NOT_STORED_ZOOM_BOUNDS` | PI-9 | 表示量の下限と上限の定数（`_assets/tbl-settings.md` の 表 T-206 の `S-97`・`S-98`）。 |
| `pastedUidsOf` | entry | function | `src/use-case/edit-document/task-paste.ts#pastedUidsOf` | PI-9 | コピー元の `UID` から、`CM-8` がそのコピーに払い出す `UID` への対応 —— `FR-033`。 |
| `ProgressStatusPlacement` | entry | type | `src/use-case/edit-document/edit-task.ts#ProgressStatusPlacement` | -- | type ProgressStatusPlacement = Omit<TaskCommandOf<'setTaskProgressStatus'>, 'type' \| 'taskUid'> |
| `ProjectCommand` | entry | type | `src/use-case/edit-document/edit-project.ts#ProjectCommand` | -- | type ProjectCommand = \| |
| `ProjectProfileFields` | entry | type | `src/use-case/edit-document/edit-project.ts#ProjectProfileFields` | -- | type ProjectProfileFields = EditProjectSet |
| `READ_ONLY_TASK_GROUP_REFUSAL` | entry | const | `src/use-case/edit-document/edit-task-group.ts#READ_ONLY_TASK_GROUP_REFUSAL` | PI-9 | 編集できる人を限ったタスクグループ（表 T-275）に書き込む命令と修正案を断る理由の名前（表 T-400 の `AV-4`）と、AI に返す英語の文。 |
| `reasonOfInvariant` | entry | function | `src/use-case/edit-document/edit-document.ts#reasonOfInvariant` | PI-9 | 文書の不変条件の行（`IV-`）を `AV-22` の理由へ写す |
| `Refusal` | entry | type | `src/use-case/edit-document/edit-document.ts#Refusal` | PI-9 | 型。 |
| `refused` | entry | function | `src/use-case/edit-document/edit-document.ts#refusedEdit` | -- | function refusedEdit(refusals: readonly Refusal[]): EditResult |
| `refusedEdit` | entry | function | `src/use-case/edit-document/edit-document.ts#refusedEdit` | -- | function refusedEdit(refusals: readonly Refusal[]): EditResult |
| `reject` | entry | function | `src/use-case/edit-document/edit-document.ts#reject` | -- | function reject( command: string, rule: string, what: string, reasonCategory?: RuleRefusal['reasonCategory'], ): Refusal |
| `ResourceCommand` | entry | type | `src/use-case/edit-document/edit-resource.ts#ResourceCommand` | -- | type ResourceCommand = \| { readonly type: 'createResource'; readonly name: NonNullable<Resource['name']> } \| |
| `RuleRefusal` | entry | interface | `src/use-case/edit-document/edit-document.ts#RuleRefusal` | -- | interface RuleRefusal |
| `ScheduleDataParts` | entry | type | `src/use-case/edit-document/edit-document.ts#ScheduleDataParts` | -- | type ScheduleDataParts = { readonly [K in keyof ScheduleData]?: ScheduleData[K] \| undefined } |
| `ScheduleLists` | entry | interface | `src/use-case/edit-document/edit-document.ts#ScheduleLists` | -- | interface ScheduleLists |
| `SetAndClear` | entry | interface | `src/use-case/edit-document/edit-document.ts#SetAndClear` | -- | interface SetAndClear<S, C extends string> |
| `SetGroupPointer` | entry | type | `src/use-case/edit-document/edit-document.ts#SetGroupPointer` | -- | type SetGroupPointer<S> = |
| `setGroupsOf` | entry | function | `src/use-case/edit-document/edit-document.ts#setGroupsOf` | -- | function setGroupsOf<S>() |
| `SettingsLimits` | entry | interface | `src/use-case/edit-document/edit-document-settings.ts#SettingsLimits` | PI-9 | 型。 |
| `settingsOf` | entry | function | `src/use-case/edit-document/edit-document.ts#settingsOf` | PI-9 | 文書の `documentSettings` を読む |
| `ShowModeEvent` | entry | type | `src/use-case/edit-document/task-group-folding.ts#ShowModeEvent` | PI-9 | 型。 |
| `showModeWritesFor` | entry | function | `src/use-case/edit-document/task-group-folding.ts#showModeWritesFor` | PI-9 | 表 T-328 の出来事 1 つが書き換えるタスクグループの `showMode` を求める。 |
| `switchTaskToNextProgressStatus` | entry | function | `src/use-case/edit-document/task-plan-actual.ts#switchTaskToNextProgressStatus` | PI-9 | 画面は進捗ステータスマークの押下で `CM-15` を実行する（`FR-107`、表 T-270）。 |
| `TABLE_WINDOW_NAMES` | entry | const | `src/use-case/edit-document/edit-document-settings.ts#TABLE_WINDOW_NAMES` | PI-9 | 表のウィンドウの名（`tableWindows` の鍵）を表 T-353 の順に並べたもの |
| `TableWindow` | entry | type | `src/use-case/edit-document/edit-document-settings.ts#TableWindow` | PI-9 | 型。 |
| `tableWindowEditOf` | entry | function | `src/use-case/edit-document/edit-document-settings.ts#tableWindowEditOf` | PI-9 | 表のウィンドウの今の見え方を次の見え方へ変える命令（表 T-108 の `CM-112`）を作る |
| `TableWindowName` | entry | type | `src/use-case/edit-document/edit-document-settings.ts#TableWindowName` | PI-9 | 型。 |
| `tableWindowOf` | entry | function | `src/use-case/edit-document/edit-document-settings.ts#tableWindowOf` | PI-9 | 文書設定から 1 つの表の見え方を読む（`FR-151`）。 |
| `tableWindowsKeptIn` | entry | function | `src/use-case/edit-document/edit-document-settings.ts#tableWindowsKeptIn` | PI-9 | 表の見え方から、日程に無い `Task.uid`・`Resource.uid` を外す（表 T-024a の `OP-18`、表 T-050 の `CD-1`・`CD-2`・`CD-5`）。 |
| `TaskCommand` | entry | type | `src/use-case/edit-document/edit-task.ts#TaskCommand` | -- | type TaskCommand = \| |
| `TaskGroupCommand` | entry | type | `src/use-case/edit-document/edit-task-group.ts#TaskGroupCommand` | -- | type TaskGroupCommand = \| |
| `TaskShape` | entry | type | `src/use-case/edit-document/edit-task.ts#TaskShape` | -- | type TaskShape = NonNullable<TaskStyle['taskShape']> |
| `timeShiftPreviewOf` | entry | function | `src/use-case/edit-document/edit-project.ts#timeShiftPreviewOf` | PI-9 | タイムシフトの確認（`QN-14`）に出すもの（表 T-377 の `BS-3`）を、書き込む前に数える |
| `UnwrittenEditFault` | entry | type | `src/use-case/edit-document/edit-document.ts#UnwrittenEditFault` | -- | type UnwrittenEditFault = 'fieldSetAndCleared' \| 'malformedRequest' |
| `unwrittenEditRefusal` | entry | function | `src/use-case/edit-document/edit-document.ts#unwrittenEditRefusal` | -- | function unwrittenEditRefusal(command: string, unwritten: { readonly pointer: string; readonly fault: UnwrittenEditFault }): Refusal |
| `VisibleElement` | entry | type | `src/use-case/edit-document/edit-document-settings.ts#VisibleElement` | PI-9 | 型。 |
| `wbsSubtreesOf` | entry | function | `src/use-case/edit-document/edit-task-group.ts#wbsSubtreesOf` | PI-9 | `Task` の集合に、`WBS` の配下をすべて足した集合 —— `CD-1`。 |
| `WholeScheduleShiftCommand` | entry | type | `src/use-case/edit-document/whole-schedule-shift.ts#WholeScheduleShiftCommand` | -- | type WholeScheduleShiftCommand = \| { readonly type: 'shiftScheduleToStartDay'; readonly newStartDay: string } // </generated> const COMMAND_ROW = 'CM-99' |
| `wholeScheduleShiftPreviewOf` | entry | function | `src/use-case/edit-document/whole-schedule-shift.ts#wholeScheduleShiftPreviewOf` | PI-9 | 全体日程シフトの確認（`QN-15`）に出すもの（表 T-379 の `WH-11`）を、書き込む前に数える。 |
| `withCarriedPositionsKept` | entry | function | `src/use-case/edit-document/edit-document.ts#withCarriedPositionsKept` | -- | function withCarriedPositionsKept(before: Document, result: EditResult): EditResult |
| `withLostLeaderLinesRemoved` | entry | function | `src/use-case/edit-document/edit-annotation.ts#withLostLeaderLinesRemoved` | PI-9 | 開いた `GRS JSON` のコメントボックスのうち、線先が同じ文書に無いものの引出し線を外し、外した後の文書と外した本数を答える（`FR-023` の 表 T-646 の `IMPS-2109`）。 |
| `withOptional` | entry | function | `src/use-case/edit-document/edit-document.ts#withOptional` | PI-9 | 任意の鍵を書く —— 値が無ければ鍵を除く |
| `withRowReplaced` | entry | function | `src/use-case/edit-document/edit-document.ts#withRowReplaced` | -- | function withRowReplaced<T>(rows: readonly T[], held: T, record: T): readonly T[] |
| `withScheduleData` | entry | function | `src/use-case/edit-document/edit-document.ts#withScheduleData` | PI-9 | 文書のスケジュールデータの並びを差し替えた文書 |
| `withTaskSubtreesDropped` | entry | function | `src/use-case/edit-document/edit-task.ts#withTaskSubtreesDropped` | PI-9 | `pure`。 |
| `changedActualToPlannedDurationPercentTaskUids` | file only | function | `src/use-case/edit-document/actual-to-planned-duration-percent.ts#changedActualToPlannedDurationPercentTaskUids` | -- | function changedActualToPlannedDurationPercentTaskUids(before: ScheduleData, after: ScheduleData): readonly number[] |
| `commentBoxClears` | file only | function | `src/use-case/edit-document/edit-annotation.ts#commentBoxClears` | -- | function commentBoxClears(): readonly string[] |
| `commentBoxesReleasedFrom` | file only | function | `src/use-case/edit-document/edit-annotation.ts#commentBoxesReleasedFrom` | -- | function commentBoxesReleasedFrom(data: ScheduleData, released: ReleasedTargets): readonly CommentBox[] |
| `EditCommentBoxClear` | file only | type | `src/use-case/edit-document/edit-annotation.ts#EditCommentBoxClear` | -- | type EditCommentBoxClear = '/text' \| '/style/stroke' \| '/hyperlinkAddress' \| '/hyperlink' |
| `EditCommentBoxSet` | file only | interface | `src/use-case/edit-document/edit-annotation.ts#EditCommentBoxSet` | -- | interface EditCommentBoxSet |
| `EditHighlightBoxClear` | file only | type | `src/use-case/edit-document/edit-annotation.ts#EditHighlightBoxClear` | -- | type EditHighlightBoxClear = '/style/stroke' |
| `EditHighlightBoxSet` | file only | interface | `src/use-case/edit-document/edit-annotation.ts#EditHighlightBoxSet` | -- | interface EditHighlightBoxSet |
| `NO_DRAWN_TIPS` | file only | const | `src/use-case/edit-document/edit-annotation.ts#NO_DRAWN_TIPS` | -- | const NO_DRAWN_TIPS: DrawnTipLanePercents = new Map() |
| `ReleasedTargets` | file only | interface | `src/use-case/edit-document/edit-annotation.ts#ReleasedTargets` | -- | interface ReleasedTargets |
| `editBaselineTask` | file only | function | `src/use-case/edit-document/edit-baseline-task.ts#editBaselineTask` | -- | function editBaselineTask(document: Document, command: BaselineTaskCommand): EditResult |
| `editChangeLog` | file only | function | `src/use-case/edit-document/edit-change-log.ts#editChangeLog` | -- | function editChangeLog( document: Document, command: ChangeLogCommand, authorship: ChangeLogAuthorship \| undefined, ): EditResult |
| `Lag` | file only | type | `src/use-case/edit-document/edit-dependency.ts#Lag` | -- | type Lag = \| { readonly type: 'workingDays'; readonly workingDays: number } \| { readonly type: 'duration'; readonly minutes: number; readonly displayUnit: 'd... |
| `documentWithTableWindowsKept` | file only | function | `src/use-case/edit-document/edit-document-settings.ts#documentWithTableWindowsKept` | -- | function documentWithTableWindowsKept(document: Document): Document |
| `EditDocumentSettingsClear` | file only | type | `src/use-case/edit-document/edit-document-settings.ts#EditDocumentSettingsClear` | -- | type EditDocumentSettingsClear = '/additionalTimeZones' \| '/fitDayRange' |
| `EditDocumentSettingsSet` | file only | interface | `src/use-case/edit-document/edit-document-settings.ts#EditDocumentSettingsSet` | -- | interface EditDocumentSettingsSet |
| `EditTableWindowDelayDiagnosisReportWindowClear` | file only | type | `src/use-case/edit-document/edit-document-settings.ts#EditTableWindowDelayDiagnosisReportWindowClear` | -- | type EditTableWindowDelayDiagnosisReportWindowClear = \| '/checkedTaskUids' \| '/columnFilters' \| '/columnSort' const EDIT_TABLE_WINDOW_DELAY_DIAGNOSIS_REPORT_... |
| `EditTableWindowDelayDiagnosisReportWindowSet` | file only | interface | `src/use-case/edit-document/edit-document-settings.ts#EditTableWindowDelayDiagnosisReportWindowSet` | -- | interface EditTableWindowDelayDiagnosisReportWindowSet |
| `EditTableWindowResourceListWindowClear` | file only | type | `src/use-case/edit-document/edit-document-settings.ts#EditTableWindowResourceListWindowClear` | -- | type EditTableWindowResourceListWindowClear = '/checkedResourceUids' \| '/columnFilters' \| '/columnSort' |
| `EditTableWindowResourceListWindowSet` | file only | interface | `src/use-case/edit-document/edit-document-settings.ts#EditTableWindowResourceListWindowSet` | -- | interface EditTableWindowResourceListWindowSet |
| `EditTableWindowSearchWindowClear` | file only | type | `src/use-case/edit-document/edit-document-settings.ts#EditTableWindowSearchWindowClear` | -- | type EditTableWindowSearchWindowClear = '/checkedTaskUids' \| '/columnFilters' \| '/columnSort' |
| `EditTableWindowSearchWindowSet` | file only | interface | `src/use-case/edit-document/edit-document-settings.ts#EditTableWindowSearchWindowSet` | -- | interface EditTableWindowSearchWindowSet |
| `EditVerticalZoomClear` | file only | type | `src/use-case/edit-document/edit-document-settings.ts#EditVerticalZoomClear` | -- | type EditVerticalZoomClear = never |
| `EditVerticalZoomSet` | file only | interface | `src/use-case/edit-document/edit-document-settings.ts#EditVerticalZoomSet` | -- | interface EditVerticalZoomSet |
| `EDIT_PROJECT_CLEARS` | file only | const | `src/use-case/edit-document/edit-project.ts#EDIT_PROJECT_CLEARS` | -- | const EDIT_PROJECT_CLEARS: readonly EditProjectClear[] = [ |
| `EditProjectClear` | file only | type | `src/use-case/edit-document/edit-project.ts#EditProjectClear` | -- | type EditProjectClear = \| '/title' \| '/name' \| '/subject' \| '/category' \| '/company' \| '/manager' \| '/author' \| '/revision' \| '/startDate' \| '/statusDate' ex... |
| `EditProjectSet` | file only | interface | `src/use-case/edit-document/edit-project.ts#EditProjectSet` | -- | interface EditProjectSet |
| `isAcceptedDay` | file only | function | `src/use-case/edit-document/edit-project.ts#isAcceptedDay` | -- | function isAcceptedDay(day: CalendarDay): boolean |
| `isInsideWorkingTime` | file only | function | `src/use-case/edit-document/edit-project.ts#isInsideWorkingTime` | -- | function isInsideWorkingTime(spansOf: SpansOfSerial, instant: number, side: 'start' \| 'finish'): boolean |
| `projectSideOf` | file only | function | `src/use-case/edit-document/edit-project.ts#projectSideOf` | -- | function projectSideOf(column: string): DateTimeSide |
| `EDIT_RESOURCE_CLEARS` | file only | const | `src/use-case/edit-document/edit-resource.ts#EDIT_RESOURCE_CLEARS` | -- | const EDIT_RESOURCE_CLEARS: readonly EditResourceClear[] = ['/name'] |
| `EditResourceClear` | file only | type | `src/use-case/edit-document/edit-resource.ts#EditResourceClear` | -- | type EditResourceClear = '/name' |
| `EditResourceSet` | file only | interface | `src/use-case/edit-document/edit-resource.ts#EditResourceSet` | -- | interface EditResourceSet |
| `EDIT_TASK_GROUP_CLEARS` | file only | const | `src/use-case/edit-document/edit-task-group.ts#EDIT_TASK_GROUP_CLEARS` | -- | const EDIT_TASK_GROUP_CLEARS: readonly EditTaskGroupClear[] = [ |
| `editorGroupRefusalOf` | file only | function | `src/use-case/edit-document/edit-task-group.ts#editorGroupRefusalOf` | -- | function editorGroupRefusalOf(schedule: ScheduleData, command: DocumentCommand): Refusal \| null |
| `EditorGroupRefusalReason` | file only | type | `src/use-case/edit-document/edit-task-group.ts#EditorGroupRefusalReason` | -- | type EditorGroupRefusalReason = (typeof READ_ONLY_TASK_GROUP_REFUSAL)['reason'] |
| `EditTaskGroupClear` | file only | type | `src/use-case/edit-document/edit-task-group.ts#EditTaskGroupClear` | -- | type EditTaskGroupClear = \| '/name' \| '/style' \| '/minHeightPx' \| '/allowedEditorIds' \| '/hyperlinkAddress' \| '/hyperlink' export const EDIT_TASK_GROUP_CLEAR... |
| `EditTaskGroupSet` | file only | interface | `src/use-case/edit-document/edit-task-group.ts#EditTaskGroupSet` | -- | interface EditTaskGroupSet |
| `PressedTarget` | file only | type | `src/use-case/edit-document/edit-task-group.ts#PressedTarget` | -- | type PressedTarget = \| { readonly type: 'root' } \| { readonly type: 'taskGroup'; readonly taskGroupId: NonNullable<TaskGroup['id']> } // Spec: T-108, CM-107 ... |
| `Subtree` | file only | interface | `src/use-case/edit-document/edit-task-group.ts#Subtree` | -- | interface Subtree |
| `subtreeOf` | file only | function | `src/use-case/edit-document/edit-task-group.ts#subtreeOf` | -- | function subtreeOf(groups: readonly TaskGroup[], rootId: string): Subtree \| null |
| `TaskGroupCommandOf` | file only | type | `src/use-case/edit-document/edit-task-group.ts#TaskGroupCommandOf` | -- | type TaskGroupCommandOf<K extends TaskGroupCommand['type']> = Extract< |
| `taskGroupsReleasedFrom` | file only | function | `src/use-case/edit-document/edit-task-group.ts#taskGroupsReleasedFrom` | -- | function taskGroupsReleasedFrom( taskGroups: readonly TaskGroup[], doomedTaskUids: ReadonlySet<number>, ): readonly TaskGroup[] |
| `tasksRankedByTheTaskGroupTree` | file only | function | `src/use-case/edit-document/task-group-order.ts#tasksRankedByTheTaskGroupTree` | -- | function tasksRankedByTheTaskGroupTree(data: ScheduleData): readonly Task[] |
| `withTaskGroup` | file only | function | `src/use-case/edit-document/edit-task-group.ts#withTaskGroup` | -- | function withTaskGroup(document: Document, taskGroup: TaskGroup): Document |
| `editTaskNotes` | file only | function | `src/use-case/edit-document/edit-task-notes.ts#editTaskNotes` | -- | function editTaskNotes(document: Document, command: NotesCommand, task: Task): EditResult |
| `checkDateTime` | file only | function | `src/use-case/edit-document/edit-task.ts#checkDateTime` | -- | function checkDateTime(text: string, held?: string): DayCheck |
| `checkDay` | file only | function | `src/use-case/edit-document/edit-task.ts#checkDay` | -- | function checkDay(text: string): DayCheck |
| `EDIT_TASK_CLEARS` | file only | const | `src/use-case/edit-document/edit-task.ts#EDIT_TASK_CLEARS` | -- | const EDIT_TASK_CLEARS: readonly EditTaskClear[] = [ |
| `EDIT_TASK_STYLE_CLEARS` | file only | const | `src/use-case/edit-document/edit-task.ts#EDIT_TASK_STYLE_CLEARS` | -- | const EDIT_TASK_STYLE_CLEARS: readonly EditTaskStyleClear[] = ['/fill', '/stroke'] |
| `EditTaskClear` | file only | type | `src/use-case/edit-document/edit-task.ts#EditTaskClear` | -- | type EditTaskClear = \| '/name' \| '/notes' \| '/grs/aiUsageNote' \| '/deadline' \| '/parentTaskUid' \| '/hyperlinkAddress' \| '/hyperlink' \| '/grs/startSlopeElapse... |
| `EditTaskSet` | file only | interface | `src/use-case/edit-document/edit-task.ts#EditTaskSet` | -- | interface EditTaskSet |
| `EditTaskStyleClear` | file only | type | `src/use-case/edit-document/edit-task.ts#EditTaskStyleClear` | -- | type EditTaskStyleClear = '/fill' \| '/stroke' |
| `EditTaskStyleSet` | file only | interface | `src/use-case/edit-document/edit-task.ts#EditTaskStyleSet` | -- | interface EditTaskStyleSet |
| `isMilestone` | file only | function | `src/use-case/edit-document/edit-task.ts#isMilestone` | -- | function isMilestone(task: Task): boolean |
| `NotesReplacement` | file only | interface | `src/use-case/edit-document/edit-task.ts#NotesReplacement` | -- | interface NotesReplacement |
| `PastePlacement` | file only | interface | `src/use-case/edit-document/edit-task.ts#PastePlacement` | -- | interface PastePlacement |
| `planDateRefusals` | file only | function | `src/use-case/edit-document/edit-task.ts#planDateRefusals` | -- | function planDateRefusals( row: string, start: string, finish: string, held?: Pick<Task, 'start' \| 'finish' \| 'milestone'>, within?: WorkingCalendar, ): read... |
| `TaskCommandOf` | file only | type | `src/use-case/edit-document/edit-task.ts#TaskCommandOf` | -- | type TaskCommandOf<K extends TaskCommand['type']> = Extract<TaskCommand, { readonly type: K }> |
| `withTask` | file only | function | `src/use-case/edit-document/edit-task.ts#withTask` | -- | function withTask(document: Document, next: Task): Document |
| `zeroLengthPlanRefusals` | file only | function | `src/use-case/edit-document/edit-task.ts#zeroLengthPlanRefusals` | -- | function zeroLengthPlanRefusals(row: string, next: PlanEnds, within: WorkingCalendar, held?: PlanEnds): readonly Refusal[] |
| `editTaskStyle` | file only | function | `src/use-case/edit-document/task-appearance.ts#editTaskStyle` | -- | function editTaskStyle(document: Document, command: TaskCommandOf<'editTaskStyle'>, task: Task): EditResult |
| `slopeRefusals` | file only | function | `src/use-case/edit-document/task-appearance.ts#slopeRefusals` | -- | function slopeRefusals(row: string, task: Task, within: WorkingCalendar): readonly Refusal[] |
| `createTask` | file only | function | `src/use-case/edit-document/task-create.ts#createTask` | -- | function createTask( document: Document, command: TaskCommandOf<'createTask'>, within: WorkingCalendar, ): EditResult |
| `issuedUidRefusalOf` | file only | function | `src/use-case/edit-document/task-create.ts#issuedUidRefusalOf` | -- | function issuedUidRefusalOf(before: Document, after: Document, command: string): Refusal \| null |
| `setTaskGroupShowMode` | file only | function | `src/use-case/edit-document/task-group-folding.ts#setTaskGroupShowMode` | -- | function setTaskGroupShowMode( document: Document, command: TaskGroupCommandOf<'setTaskGroupShowMode'>, byId: ReadonlyMap<string, TaskGroup>, ): EditResult |
| `setTaskGroupShowModesToAutomaticExceptHidden` | file only | function | `src/use-case/edit-document/task-group-folding.ts#setTaskGroupShowModesToAutomaticExceptHidden` | -- | function setTaskGroupShowModesToAutomaticExceptHidden(document: Document): EditResult |
| `showModeButtonPressed` | file only | function | `src/use-case/edit-document/task-group-folding.ts#showModeButtonPressed` | -- | function showModeButtonPressed( document: Document, command: ShowModeButtonCommand, byId: ReadonlyMap<string, TaskGroup>, ): EditResult |
| `ShowModeEffectName` | file only | type | `src/use-case/edit-document/task-group-folding.ts#ShowModeEffectName` | -- | type ShowModeEffectName = never |
| `ShowModeEventCarried` | file only | interface | `src/use-case/edit-document/task-group-folding.ts#ShowModeEventCarried` | -- | interface ShowModeEventCarried |
| `ShowModeGuardName` | file only | type | `src/use-case/edit-document/task-group-folding.ts#ShowModeGuardName` | -- | type ShowModeGuardName = \| 'isAtOrBelowPressedTaskGroup' \| 'isBelowPressedTarget' \| 'isChildOfPressedTarget' \| 'isOnPathToPressedTaskGroup' \| 'isDroppedTaskG... |
| `ShowModeKey` | file only | type | `src/use-case/edit-document/task-group-folding.ts#ShowModeKey` | -- | type ShowModeKey = \| 'taskGroupTree' \| 'showModeStateMachine.shown' \| 'showModeStateMachine.hidden' \| 'showModeStateMachine.automatic' \| 'showModeStateMachin... |
| `ShowModePressedTarget` | file only | type | `src/use-case/edit-document/task-group-folding.ts#ShowModePressedTarget` | -- | type ShowModePressedTarget = \| { readonly type: 'root'; readonly taskGroupId?: undefined } \| { readonly type: 'taskGroup'; readonly taskGroupId: string } exp... |
| `ShowModeTransition` | file only | interface | `src/use-case/edit-document/task-group-folding.ts#ShowModeTransition` | -- | interface ShowModeTransition |
| `withShowMode` | file only | function | `src/use-case/edit-document/task-group-folding.ts#withShowMode` | -- | function withShowMode(taskGroup: TaskGroup, showMode: ShowMode \| undefined): TaskGroup |
| `acceptedTaskGroupClears` | file only | function | `src/use-case/edit-document/task-group-look.ts#acceptedTaskGroupClears` | -- | function acceptedTaskGroupClears(): readonly string[] |
| `editTaskGroupFields` | file only | function | `src/use-case/edit-document/task-group-look.ts#editTaskGroupFields` | -- | function editTaskGroupFields( document: Document, command: TaskGroupCommandOf<'editTaskGroup'>, byId: ReadonlyMap<string, TaskGroup>, ): EditResult |
| `createTaskGroup` | file only | function | `src/use-case/edit-document/task-group-naming.ts#createTaskGroup` | -- | function createTaskGroup( document: Document, command: TaskGroupCommandOf<'createTaskGroup'>, byId: ReadonlyMap<string, TaskGroup>, ): EditResult |
| `moveTaskGroup` | file only | function | `src/use-case/edit-document/task-group-order.ts#moveTaskGroup` | -- | function moveTaskGroup( document: Document, command: TaskGroupCommandOf<'moveTaskGroup'>, byId: ReadonlyMap<string, TaskGroup>, ): EditResult |
| `nearestDerivedTaskUid` | file only | function | `src/use-case/edit-document/task-group-order.ts#nearestDerivedTaskUid` | -- | function nearestDerivedTaskUid( data: ScheduleData, byId: ReadonlyMap<string, TaskGroup>, targetTaskGroup: TaskGroup \| null, passes: (uid: number) => boolean... |
| `reorderTaskGroupSiblings` | file only | function | `src/use-case/edit-document/task-group-order.ts#reorderTaskGroupSiblings` | -- | function reorderTaskGroupSiblings( document: Document, command: TaskGroupCommandOf<'reorderTaskGroupSiblings'>, byId: ReadonlyMap<string, TaskGroup>, ): Edit... |
| `withCopiesAfterSource` | file only | function | `src/use-case/edit-document/task-group-order.ts#withCopiesAfterSource` | -- | function withCopiesAfterSource( groups: readonly TaskGroup[], copies: readonly TaskGroup[], source: TaskGroup, copiedRootId: string, ): readonly TaskGroup[] |
| `copiedTask` | file only | function | `src/use-case/edit-document/task-paste.ts#copiedTask` | -- | function copiedTask(task: Task, chosen: ReadonlySet<number>, uidOf: ReadonlyMap<number, number>): Task |
| `newlyIssuedUidsOf` | file only | function | `src/use-case/edit-document/task-paste.ts#newlyIssuedUidsOf` | -- | function newlyIssuedUidsOf(data: ScheduleData, uids: readonly number[]): { readonly uidOf: ReadonlyMap<number, number>; readonly mark: number } |
| `pasteTasks` | file only | function | `src/use-case/edit-document/task-paste.ts#pasteTasks` | -- | function pasteTasks( document: Document, command: TaskCommandOf<'pasteTasks'>, within: WorkingCalendar, ): EditResult |
| `withInferredCopyParents` | file only | function | `src/use-case/edit-document/task-paste.ts#withInferredCopyParents` | -- | function withInferredCopyParents( after: ScheduleData, sources: readonly Task[], paired: readonly Task[], uidOf: ReadonlyMap<number, number>, ): readonly Task[] |
| `actualOrderRefusalOf` | file only | function | `src/use-case/edit-document/task-plan-actual.ts#actualOrderRefusalOf` | -- | function actualOrderRefusalOf(before: Document, after: Document, command: string): Refusal \| null |
| `beginTaskActual` | file only | function | `src/use-case/edit-document/task-plan-actual.ts#beginTaskActual` | -- | function beginTaskActual( document: Document, command: TaskCommandOf<'beginTaskActual'>, task: Task, within: WorkingCalendar, ): EditResult |
| `pastedCopyOf` | file only | function | `src/use-case/edit-document/task-plan-actual.ts#pastedCopyOf` | -- | function pastedCopyOf(task: Task, data: ScheduleData, within: WorkingCalendar): Task |
| `planDatesEdited` | file only | function | `src/use-case/edit-document/task-plan-actual.ts#planDatesEdited` | -- | function planDatesEdited(task: Task, data: ScheduleData, within: WorkingCalendar): Task |
| `setTaskProgressStatus` | file only | function | `src/use-case/edit-document/task-plan-actual.ts#setTaskProgressStatus` | -- | function setTaskProgressStatus( document: Document, command: TaskCommandOf<'setTaskProgressStatus'>, task: Task, within: WorkingCalendar, ): EditResult |
| `switchTaskToNextProgressStatusInDocument` | file only | function | `src/use-case/edit-document/task-plan-actual.ts#switchTaskToNextProgressStatusInDocument` | -- | function switchTaskToNextProgressStatusInDocument( document: Document, command: TaskCommandOf<'switchTaskToNextProgressStatus'>, task: Task, within: WorkingC... |
| `wholeScheduleShifted` | file only | function | `src/use-case/edit-document/whole-schedule-shift.ts#wholeScheduleShifted` | -- | function wholeScheduleShifted(document: Document, command: WholeScheduleShiftCommand): EditResult |

## ImportDocument (PI-10, `src/use-case/import-document/import-document.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `AddedAsDifferent` | entry | interface | `src/use-case/import-document/import-document.ts#AddedAsDifferent` | -- | interface AddedAsDifferent |
| `annotationIdsDroppedByMerge` | entry | function | `src/use-case/import-document/import-document.ts#annotationIdsDroppedByMerge` | PI-10 | 合流で文書に入らない注記（指す先のタスクグループかタスクが文書に入らないので捨てるハイライトボックスとコメントボックス）の id の集合を答える（表 T-032 の `MG-4`）。 |
| `assignmentKey` | entry | function | `src/use-case/import-document/import-document.ts#assignmentKey` | -- | function assignmentKey(taskUid: number \| undefined, resourceUid: number \| undefined): string |
| `calendarContentKey` | entry | function | `src/use-case/import-document/import-document.ts#calendarContentKey` | PI-10 | カレンダーの `uid` を除いた中身を表す字を答える —— 表 T-032 の `MG-5` が内容が同じとみなす比べ方である。 |
| `CurrentIndex` | entry | interface | `src/use-case/import-document/import-document.ts#CurrentIndex` | -- | interface CurrentIndex |
| `documentMergeCountOf` | entry | function | `src/use-case/import-document/import-document.ts#documentMergeCountOf` | -- | function documentMergeCountOf(document: Document): number |
| `DroppedReference` | entry | interface | `src/use-case/import-document/import-document.ts#DroppedReference` | -- | interface DroppedReference |
| `hasMspdiBaseline` | entry | function | `src/use-case/import-document/import-document.ts#hasMspdiBaseline` | PI-10 | GRS は、MSPDI から読んだ文書が前回予定を持つかを答える（表 T-762 の `MR-16`）。 |
| `heldValue` | entry | function | `src/use-case/import-document/import-document.ts#heldValue` | -- | function heldValue<T>(value: T \| undefined): T \| undefined |
| `importDocument` | entry | function | `src/use-case/import-document/import-document.ts#importDocument` | PI-10 | 合流の選択肢は 表 T-032a |
| `ImportFormat` | entry | type | `src/use-case/import-document/import-document.ts#ImportFormat` | -- | type ImportFormat = 'grsJson' \| 'mspdi' |
| `ImportOutcome` | entry | type | `src/use-case/import-document/import-document.ts#ImportOutcome` | -- | type ImportOutcome = \| { readonly ok: false; readonly refusal: ImportRefusal } \| { readonly ok: true; readonly document: Document; readonly report: ImportRep... |
| `ImportRefusal` | entry | type | `src/use-case/import-document/import-document.ts#ImportRefusal` | PI-10 | 型。 |
| `ImportReport` | entry | interface | `src/use-case/import-document/import-document.ts#ImportReport` | PI-10 | 型。 |
| `ImportRequest` | entry | interface | `src/use-case/import-document/import-document.ts#ImportRequest` | PI-10 | 型。 |
| `IncomingPlan` | entry | type | `src/use-case/import-document/import-document.ts#IncomingPlan` | -- | type IncomingPlan = \| { readonly kind: 'carried'; readonly currentTaskUid: number } \| { readonly kind: 'candidate'; readonly currentTaskUid: number } \| { rea... |
| `indexBy` | entry | function | `src/use-case/import-document/import-document.ts#indexBy` | -- | function indexBy<T, K>(rows: readonly T[], keyOf: (row: T) => K): Map<K, T> |
| `isNamedAlike` | entry | function | `src/use-case/import-document/import-document.ts#isNamedAlike` | -- | function isNamedAlike(one: Pick<Task, 'name'>, other: Pick<Task, 'name'>): boolean |
| `MergeCandidate` | entry | interface | `src/use-case/import-document/import-document.ts#MergeCandidate` | -- | interface MergeCandidate |
| `MergeChoices` | entry | interface | `src/use-case/import-document/import-document.ts#MergeChoices` | -- | interface MergeChoices |
| `MergeItemToDelete` | entry | type | `src/use-case/import-document/import-document.ts#MergeItemToDelete` | -- | type MergeItemToDelete = \| { readonly kind: 'taskGroup'; readonly taskGroupName: string \| null } \| { readonly kind: 'task'; readonly taskName: string \| null;... |
| `MergeLists` | entry | interface | `src/use-case/import-document/import-document.ts#MergeLists` | -- | interface MergeLists |
| `mergeListsBothOf` | entry | function | `src/use-case/import-document/import-document.ts#mergeListsBothOf` | -- | function mergeListsBothOf(request: ImportRequest): { readonly current: MergeLists; readonly incoming: MergeLists } |
| `MergeMapping` | entry | type | `src/use-case/import-document/import-document.ts#MergeMapping` | -- | type MergeMapping = \| { readonly kind: 'allSame' } \| { readonly kind: 'allDifferent' } \| |
| `NO_ROWS` | entry | const | `src/use-case/import-document/import-document.ts#NO_ROWS` | -- | const NO_ROWS: readonly never[] = [] |
| `NO_SETTINGS` | entry | const | `src/use-case/import-document/import-document.ts#NO_SETTINGS` | -- | const NO_SETTINGS: DocumentSettings = {} |
| `OpenChoice` | entry | type | `src/use-case/import-document/import-document.ts#OpenChoice` | PI-10 | 型。 |
| `OriginMatch` | entry | interface | `src/use-case/import-document/import-document.ts#OriginMatch` | -- | interface OriginMatch |
| `PROFILE_COLUMNS` | entry | const | `src/use-case/import-document/import-document.ts#PROFILE_COLUMNS` | -- | const PROFILE_COLUMNS: readonly { readonly row: string; readonly key: keyof Project; readonly isTold: boolean }[] = [ |
| `refuse` | entry | function | `src/use-case/import-document/import-document.ts#refuse` | -- | function refuse(refusal: ImportRefusal): ImportOutcome |
| `SkippedPredecessorLink` | entry | interface | `src/use-case/import-document/import-document.ts#SkippedPredecessorLink` | -- | interface SkippedPredecessorLink |
| `SourceJudgment` | entry | type | `src/use-case/import-document/import-document.ts#SourceJudgment` | -- | type SourceJudgment = 'sameMaster' \| 'differentMaster' \| 'undecidable' \| 'notJudged' |
| `TaskMapping` | entry | type | `src/use-case/import-document/import-document.ts#TaskMapping` | -- | type TaskMapping = 'same' \| 'different' |
| `TaskMappingDecision` | entry | interface | `src/use-case/import-document/import-document.ts#TaskMappingDecision` | -- | interface TaskMappingDecision |
| `uidKeptUnlessHeld` | entry | function | `src/use-case/import-document/import-document.ts#uidKeptUnlessHeld` | -- | function uidKeptUnlessHeld(uid: number, held: ReadonlySet<number>, highWater: number): number |
| `UndoDisposition` | entry | type | `src/use-case/import-document/import-document.ts#UndoDisposition` | -- | type UndoDisposition = 'oneStep' \| 'notUndoable' |
| `withoutBaseline` | entry | function | `src/use-case/import-document/import-document.ts#withoutBaseline` | PI-10 | GRS は、読んだ文書から前回予定を外した文書を返す。 |
| `emptyReport` | file only | function | `src/use-case/import-document/import-report.ts#emptyReport` | -- | function emptyReport(choice: OpenChoice, documentMergeCount: number): ImportReport |
| `isFitToScreenRequired` | file only | function | `src/use-case/import-document/import-report.ts#isFitToScreenRequired` | -- | function isFitToScreenRequired(document: Document): boolean |
| `mergeReportOf` | file only | function | `src/use-case/import-document/import-report.ts#mergeReportOf` | -- | function mergeReportOf( judged: Pick<ImportReport, 'source' \| 'candidates' \| 'keptProfileRows'>, document: Document, documentMergeCount: number, uids: |
| `builtMerge` | file only | function | `src/use-case/import-document/merged-objects.ts#builtMerge` | -- | function builtMerge(input: MergeInput): ImportOutcome |
| `mergedAnnotations` | file only | function | `src/use-case/import-document/merged-objects.ts#mergedAnnotations` | -- | function mergedAnnotations( current: MergeLists, incoming: MergeLists, taskGroupIds: ReadonlySet<string>, context: AnnotationContext, tally: MergeTally, ): {... |
| `MergeTally` | file only | interface | `src/use-case/import-document/merged-objects.ts#MergeTally` | -- | interface MergeTally |
| `NO_TASK_GROUP_IDS` | file only | const | `src/use-case/import-document/merged-objects.ts#NO_TASK_GROUP_IDS` | -- | const NO_TASK_GROUP_IDS: ReadonlyMap<string, string> = new Map() |

## UndoEdit (PI-11, `src/use-case/undo-edit/undo-edit.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `ChangeStep` | entry | interface | `src/use-case/undo-edit/undo-edit.ts#ChangeStep` | PI-11 | 型。 |
| `HeldDocument` | entry | interface | `src/use-case/undo-edit/undo-edit.ts#HeldDocument` | PI-11 | 型。 |
| `takeHistoryStep` | entry | function | `src/use-case/undo-edit/undo-edit.ts#takeHistoryStep` | PI-11 | 編集の履歴を 1 歩、前か後ろへ動かす —— 動いた先の文書と、その歩みの命令。 |
| `undoEdit` | entry | function | `src/use-case/undo-edit/undo-edit.ts#undoEdit` | PI-11 | function undoEdit(held: HeldDocument): UndoOutcome |
| `UndoOutcome` | entry | type | `src/use-case/undo-edit/undo-edit.ts#UndoOutcome` | -- | type UndoOutcome = \| |

## RedoEdit (PI-12, `src/use-case/redo-edit/redo-edit.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `redoEdit` | entry | function | `src/use-case/redo-edit/redo-edit.ts#redoEdit` | PI-12 | function redoEdit(held: HeldDocument): RedoOutcome |
| `RedoOutcome` | entry | type | `src/use-case/redo-edit/redo-edit.ts#RedoOutcome` | -- | type RedoOutcome = \| |

## ValidateImportedDocument (PI-13, `src/use-case/validate-imported-document/validate-imported-document.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `hasNoWorkingWeekday` | entry | function | `src/use-case/validate-imported-document/validate-imported-document.ts#hasNoWorkingWeekday` | PI-13 | 文書の暦が稼働する曜日を 1 つも持たないか（`IV-17`）を答える —— 開いた文書と起動時の文書を、いまの文書にする前に断るための判じである（`FR-088`）。 |
| `ImportCandidate` | entry | interface | `src/use-case/validate-imported-document/validate-imported-document.ts#ImportCandidate` | PI-13 | 型。 |
| `ImportVerdict` | entry | type | `src/use-case/validate-imported-document/validate-imported-document.ts#ImportVerdict` | PI-13 | 型。 |
| `validateImportedDocument` | entry | function | `src/use-case/validate-imported-document/validate-imported-document.ts#validateImportedDocument` | PI-13 | `FR-023` / `NFR-009` |
| `ValidationRefusal` | entry | interface | `src/use-case/validate-imported-document/validate-imported-document.ts#ValidationRefusal` | -- | interface ValidationRefusal |

## ChooseStartupDocument (PI-14, `src/use-case/choose-startup-document/choose-startup-document.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `chooseStartupDocument` | entry | function | `src/use-case/choose-startup-document/choose-startup-document.ts#chooseStartupDocument` | PI-14 | 順は 表 T-034 |
| `EmbeddedCandidate` | entry | type | `src/use-case/choose-startup-document/choose-startup-document.ts#EmbeddedCandidate` | -- | type EmbeddedCandidate = \| HandedCandidate \| { readonly kind: 'entryCountNotOne'; readonly entryCount: number } export interface StartupCandidates |
| `HandedCandidate` | entry | type | `src/use-case/choose-startup-document/choose-startup-document.ts#HandedCandidate` | -- | type HandedCandidate = \| { readonly kind: 'none' } \| { readonly kind: 'read'; readonly document: Document } \| { readonly kind: 'unreadable' } // Why: the emb... |
| `StartupCandidates` | entry | interface | `src/use-case/choose-startup-document/choose-startup-document.ts#StartupCandidates` | -- | interface StartupCandidates |
| `StartupChoice` | entry | interface | `src/use-case/choose-startup-document/choose-startup-document.ts#StartupChoice` | -- | interface StartupChoice |
| `StartupNotification` | entry | interface | `src/use-case/choose-startup-document/choose-startup-document.ts#StartupNotification` | -- | interface StartupNotification |
| `StartupNotificationCode` | entry | type | `src/use-case/choose-startup-document/choose-startup-document.ts#StartupNotificationCode` | -- | type StartupNotificationCode = \| 'embeddedUnreadable' \| 'embeddedEntryCountNotOne' \| 'handedUnreadable' export interface StartupNotification |
| `StartupRow` | entry | type | `src/use-case/choose-startup-document/choose-startup-document.ts#StartupRow` | -- | type StartupRow = 'BT-1' \| 'BT-2' \| 'BT-4' |

## NotifyChangeWatchers (PI-15, `src/use-case/notify-change-watchers/notify-change-watchers.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `ChangeNotice` | entry | interface | `src/use-case/notify-change-watchers/change-notice.ts#ChangeNotice` | -- | interface ChangeNotice |
| `ChangeWatcher` | entry | interface | `src/use-case/notify-change-watchers/change-notice.ts#ChangeWatcher` | -- | interface ChangeWatcher |
| `ChangeWatchers` | entry | interface | `src/use-case/notify-change-watchers/change-notice.ts#ChangeWatchers` | -- | interface ChangeWatchers |
| `ConfirmedChange` | entry | interface | `src/use-case/notify-change-watchers/change-notice.ts#ConfirmedChange` | -- | interface ConfirmedChange |
| `DeliveryFailure` | entry | interface | `src/use-case/notify-change-watchers/notify-change-watchers.ts#DeliveryFailure` | -- | interface DeliveryFailure |
| `emptyChangeWatchers` | entry | function | `src/use-case/notify-change-watchers/change-notice.ts#emptyChangeWatchers` | PI-15 | 空の監視の登録。 |
| `isDeliveringNotices` | entry | function | `src/use-case/notify-change-watchers/notify-change-watchers.ts#isDeliveringNotices` | -- | function isDeliveringNotices(watchers: ChangeWatchers): boolean |
| `notifyChangeWatchers` | entry | function | `src/use-case/notify-change-watchers/notify-change-watchers.ts#notifyChangeWatchers` | PI-15 | `non-pure` |
| `NotifyOutcome` | entry | interface | `src/use-case/notify-change-watchers/notify-change-watchers.ts#NotifyOutcome` | -- | interface NotifyOutcome |
| `unwatchChanges` | entry | function | `src/use-case/notify-change-watchers/notify-change-watchers.ts#unwatchChanges` | PI-15 | `non-pure` |
| `watchChanges` | entry | function | `src/use-case/notify-change-watchers/notify-change-watchers.ts#watchChanges` | PI-15 | `non-pure` |
| `WatcherDelivery` | entry | interface | `src/use-case/notify-change-watchers/change-notice.ts#WatcherDelivery` | -- | interface WatcherDelivery |
| `WatcherMark` | entry | interface | `src/use-case/notify-change-watchers/change-notice.ts#WatcherMark` | -- | interface WatcherMark |
| `changeNoticeFor` | file only | function | `src/use-case/notify-change-watchers/change-notice.ts#changeNoticeFor` | -- | function changeNoticeFor( watcher: string, seen: WatcherMark, confirmed: ConfirmedChange, ): WatcherDelivery \| null |

## AgentApiEndpoint (PI-17, `src/adapter/agent-api-endpoint/agent-api-endpoint.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `AgentApi` | entry | interface | `src/adapter/agent-api-endpoint/agent-api-members.ts#AgentApi` | -- | interface AgentApi |
| `AgentApiWiring` | entry | interface | `src/adapter/agent-api-endpoint/agent-api-members.ts#AgentApiWiring` | -- | interface AgentApiWiring |
| `AgentSnapshot` | entry | interface | `src/adapter/agent-api-endpoint/snapshot-source.ts#AgentSnapshot` | -- | interface AgentSnapshot |
| `answerRelayedCall` | entry | function | `src/adapter/agent-api-endpoint/relayed-call.ts#answerRelayedCall` | PI-17 | `non-pure`。 |
| `ChangeReceiver` | entry | type | `src/adapter/agent-api-endpoint/agent-api-members.ts#ChangeReceiver` | -- | type ChangeReceiver = (notice: ChangeNotice) => void |
| `DrawnTasks` | entry | interface | `src/adapter/agent-api-endpoint/agent-api-members.ts#DrawnTasks` | -- | interface DrawnTasks |
| `ExportOutcome` | entry | type | `src/adapter/agent-api-endpoint/agent-api-members.ts#ExportOutcome` | -- | type ExportOutcome<TValue> = \| { readonly isAccepted: true; readonly exportedContent: TValue } \| { readonly isAccepted: false; readonly refusal: Refusal } //... |
| `FocusOutcome` | entry | type | `src/adapter/agent-api-endpoint/agent-api-members.ts#FocusOutcome` | -- | type FocusOutcome = \| |
| `FrameSnapshot` | entry | interface | `src/adapter/agent-api-endpoint/snapshot-source.ts#FrameSnapshot` | -- | interface FrameSnapshot |
| `ImportSource` | entry | type | `src/adapter/agent-api-endpoint/agent-api-members.ts#ImportSource` | -- | type ImportSource = \| ScheduleDocument \| { readonly document: ScheduleDocument } \| { readonly grsJsonText: string } // Spec: AV-8 export interface DrawnTasks |
| `installAgentApi` | entry | function | `src/adapter/agent-api-endpoint/agent-api-endpoint.ts#installAgentApi` | PI-17 | `non-pure`。 |
| `Refusal` | entry | interface | `src/adapter/agent-api-endpoint/agent-api-members.ts#Refusal` | -- | interface Refusal |
| `RefusalReason` | entry | type | `src/adapter/agent-api-endpoint/agent-api-members.ts#RefusalReason` | -- | type RefusalReason = \| 'staleStamp' \| 'notOwnEdit' \| 'dragInProgress' \| 'inPlaceEditInProgress' \| 'questionInProgress' \| 'noticeDeliveryInProgress' \| 'comman... |
| `RelayedAnswer` | entry | type | `src/adapter/agent-api-endpoint/relayed-call.ts#RelayedAnswer` | -- | type RelayedAnswer = \| { readonly result: unknown } \| { readonly error: { readonly code: number; readonly message: string } } type ParameterizedMember = |
| `RelayedCall` | entry | type | `src/adapter/agent-api-endpoint/relayed-call.ts#RelayedCall` | -- | type RelayedCall = |
| `RelayedParams` | entry | interface | `src/adapter/agent-api-endpoint/relayed-call.ts#RelayedParams` | -- | interface RelayedParams |
| `ShownTasksHolder` | entry | interface | `src/adapter/agent-api-endpoint/agent-api-members.ts#ShownTasksHolder` | -- | interface ShownTasksHolder |
| `SnapshotSource` | entry | interface | `src/adapter/agent-api-endpoint/snapshot-source.ts#SnapshotSource` | PI-17 | 表 T-065 |
| `TableWindowName` | entry | type | `src/use-case/edit-document/edit-document-settings.ts#TableWindowName` | -- | type TableWindowName = keyof NonNullable<DocumentSettings['tableWindows']> |
| `WatchOutcome` | entry | interface | `src/adapter/agent-api-endpoint/agent-api-members.ts#WatchOutcome` | -- | interface WatchOutcome |
| `WriteOutcome` | entry | type | `src/adapter/agent-api-endpoint/agent-api-members.ts#WriteOutcome` | -- | type WriteOutcome = \| |
| `WriteRequest` | entry | interface | `src/adapter/agent-api-endpoint/agent-api-members.ts#WriteRequest` | -- | interface WriteRequest |
| `agentFixWriterOf` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#agentFixWriterOf` | -- | function agentFixWriterOf(wiring: AgentApiWiring): FixLogWriter |
| `agentRefusal` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#agentRefusal` | -- | function agentRefusal( member: keyof AgentApi, reason: RefusalReason, snapshot: AgentSnapshot, message: string, commandRefusals: readonly CommandRefusal[], )... |
| `agentRowOf` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#agentRowOf` | -- | function agentRowOf(row: { readonly key: number \| string; readonly cells: readonly { readonly column: string; readonly text: string }[] }): TableRow |
| `AgentTable` | file only | type | `src/adapter/agent-api-endpoint/agent-api-answers.ts#AgentTable` | -- | type AgentTable = Parameters<AgentApi['readTableRows']>[0] |
| `answeredDiagnosisOf` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#answeredDiagnosisOf` | -- | function answeredDiagnosisOf(diagnosis: DelayDiagnosisReport): DelayDiagnosisReport |
| `base64Of` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#base64Of` | -- | function base64Of(bytes: Uint8Array): string |
| `busyRefusalOf` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#busyRefusalOf` | -- | function busyRefusalOf(member: keyof AgentApi, snapshot: AgentSnapshot): Refusal \| null |
| `commandRefusalsOf` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#commandRefusalsOf` | -- | function commandRefusalsOf(refusals: readonly BatchRefusal[], batch: PlannedBatch): readonly CommandRefusal[] |
| `createdUidsOf` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#createdUidsOf` | -- | function createdUidsOf(before: Document, after: Document): readonly number[] |
| `diagnosticsPartsOf` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#diagnosticsPartsOf` | -- | function diagnosticsPartsOf(diagnostics: DelayDiagnosisReport, parts: unknown, limit: unknown): DelayDiagnosisReport |
| `documentAsRead` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#documentAsRead` | -- | function documentAsRead(held: Document, includesPassthrough: unknown, taskUids: unknown): GrsJsonDocument |
| `documentFaultOf` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#documentFaultOf` | -- | function documentFaultOf(refusal: Pick<InvariantRefusal, 'rule' \| 'at' \| 'what'>): NonNullable<Refusal['documentFaults']>[number] |
| `documentPartsOf` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#documentPartsOf` | -- | function documentPartsOf(document: GrsJsonDocument, parts: unknown): GrsJsonDocument |
| `drawnTipsOf` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#drawnTipsOf` | -- | function drawnTipsOf(snapshot: AgentSnapshot): Pick<Parameters<typeof applyDocumentChange>[0], 'drawnTipLanePercents'> |
| `frozenCopy` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#frozenCopy` | -- | function frozenCopy<TValue>(value: TValue, dropped: ReadonlySet<string> = NO_DROPPED_KEYS): TValue |
| `handedDocument` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#handedDocument` | -- | function handedDocument( handed: ImportSource, greatestKnownSchemaVersion: string, ): HandedReading |
| `HandedFormatReading` | file only | interface | `src/adapter/agent-api-endpoint/agent-api-answers.ts#HandedFormatReading` | -- | interface HandedFormatReading |
| `isAgentTable` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#isAgentTable` | -- | function isAgentTable(table: unknown): table is AgentTable |
| `isMemberName` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#isMemberName` | -- | function isMemberName(api: AgentApi, member: unknown): member is keyof AgentApi |
| `isParameterized` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#isParameterized` | -- | function isParameterized<TTable extends object>(table: TTable, member: PropertyKey): member is keyof TTable |
| `issuedFixRowsOf` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#issuedFixRowsOf` | -- | function issuedFixRowsOf(document: Document, fixKeys: readonly string[]) |
| `malformedWriteRequestWhat` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#malformedWriteRequestWhat` | -- | function malformedWriteRequestWhat(request: WriteRequest): string \| null |
| `messageOf` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#messageOf` | -- | function messageOf(thrown: unknown): string |
| `mspdiOfSnapshot` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#mspdiOfSnapshot` | -- | function mspdiOfSnapshot(snapshot: AgentSnapshot): string |
| `NO_CHOSEN_RESOURCES` | file only | const | `src/adapter/agent-api-endpoint/agent-api-answers.ts#NO_CHOSEN_RESOURCES` | -- | const NO_CHOSEN_RESOURCES: readonly number[] = [] |
| `notImplemented` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#notImplemented` | -- | function notImplemented(member: keyof AgentApi, snapshot: AgentSnapshot, missing: string): Refusal |
| `pageBoundsOf` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#pageBoundsOf` | -- | function pageBoundsOf(offset: unknown, limit: unknown): { readonly start: number; readonly end: number } |
| `pictureBusyRefusalOf` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#pictureBusyRefusalOf` | -- | function pictureBusyRefusalOf(member: keyof AgentApi, snapshot: AgentSnapshot): Refusal \| null |
| `searchPageOf` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#searchPageOf` | -- | function searchPageOf(document: Document, word: string, followsScreenFiltersAndSort: unknown, offset: unknown, limit: unknown, lastDiagnosis?: LastDiagnosis ... |
| `searchTableWindowWrite` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#searchTableWindowWrite` | -- | function searchTableWindowWrite(held: SearchTableWindow, checkedTaskUids: readonly number[], isScheduleFilteredByChecks: boolean): DocumentCommand |
| `shownTasksRefusalOf` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#shownTasksRefusalOf` | -- | function shownTasksRefusalOf(snapshot: AgentSnapshot, taskUids: unknown): Refusal \| null |
| `stampHandedOut` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#stampHandedOut` | -- | function stampHandedOut(stamp: DocumentStamp, snapshot: AgentSnapshot): DocumentStamp |
| `stampOf` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#stampOf` | -- | function stampOf(document: Document): DocumentStamp |
| `TABLE_CELL_LANGUAGE` | file only | const | `src/adapter/agent-api-endpoint/agent-api-answers.ts#TABLE_CELL_LANGUAGE` | -- | const TABLE_CELL_LANGUAGE = 'en' |
| `TABLE_COLUMNS` | file only | const | `src/adapter/agent-api-endpoint/agent-api-answers.ts#TABLE_COLUMNS` | -- | const TABLE_COLUMNS: Readonly<Record<AgentTable, readonly TableColumn[]>> = |
| `tasksOf` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#tasksOf` | -- | function tasksOf(document: Document): NonNullable<ScheduleData['tasks']> |
| `unchangedOutcomeOf` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#unchangedOutcomeOf` | -- | function unchangedOutcomeOf(snapshot: AgentSnapshot): WriteOutcome |
| `undrawnVerticalZoomRefusal` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#undrawnVerticalZoomRefusal` | -- | function undrawnVerticalZoomRefusal(snapshot: AgentSnapshot, commands: readonly DocumentCommand[], at: number): Refusal |
| `withVersionValues` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#withVersionValues` | -- | function withVersionValues(refusal: Refusal, faults: readonly DocumentCodec.JsonFault[], wiring: Pick<AgentApiWiring, 'converterUrl' \| 'schemaVersion'>): Ref... |
| `writeReadinessOf` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#writeReadinessOf` | -- | function writeReadinessOf(snapshot: AgentSnapshot): WriteReadiness |
| `writtenVersionsOf` | file only | function | `src/adapter/agent-api-endpoint/agent-api-answers.ts#writtenVersionsOf` | -- | function writtenVersionsOf(wiring: Pick<AgentApiWiring, 'schemaVersion' \| 'buildVersion'>): WrittenVersions |
| `agentApiMembers` | file only | function | `src/adapter/agent-api-endpoint/agent-api-members.ts#agentApiMembers` | -- | function agentApiMembers(wiring: AgentApiWiring): AgentApi |
| `AskedSurface` | file only | type | `src/adapter/agent-api-endpoint/agent-api-members.ts#AskedSurface` | -- | type AskedSurface = 'openAsQuestion' |
| `CheckKind` | file only | type | `src/adapter/agent-api-endpoint/agent-api-members.ts#CheckKind` | -- | type CheckKind = \| 'schemaViolation' \| 'documentInvalid' \| 'actualFinishBeforeActualStart' \| 'actualFinishWithoutActualStart' \| 'actualDateAfterNow' \| 'plann... |
| `DelayDiagnosisPartName` | file only | type | `src/adapter/agent-api-endpoint/agent-api-members.ts#DelayDiagnosisPartName` | -- | type DelayDiagnosisPartName = \| 'findings' \| 'bottlenecks' \| 'endTaskDelays' \| 'diagnosisBlockers' \| 'diagnosisStatuses' \| 'finishedDelayContributions' \| 'de... |
| `DelayDiagnosisReport` | file only | interface | `src/adapter/agent-api-endpoint/agent-api-members.ts#DelayDiagnosisReport` | -- | interface DelayDiagnosisReport |
| `DelayFixLogSource` | file only | interface | `src/adapter/agent-api-endpoint/agent-api-members.ts#DelayFixLogSource` | -- | interface DelayFixLogSource |
| `DiagnosisStatus` | file only | type | `src/adapter/agent-api-endpoint/agent-api-members.ts#DiagnosisStatus` | -- | type DiagnosisStatus = import('../../entity/document-model/schedule/schedule').DiagnosisStatus |
| `DocumentCheck` | file only | interface | `src/adapter/agent-api-endpoint/agent-api-members.ts#DocumentCheck` | -- | interface DocumentCheck |
| `DocumentPartName` | file only | type | `src/adapter/agent-api-endpoint/agent-api-members.ts#DocumentPartName` | -- | type DocumentPartName = \| 'documentSettings' \| 'changeLogEntries' \| 'sourceFormat' \| 'importedTopTaskOutlineLevel' \| 'documentMergeCount' \| 'highestIssuedUid... |
| `HistoryStepper` | file only | interface | `src/adapter/agent-api-endpoint/agent-api-members.ts#HistoryStepper` | -- | interface HistoryStepper |
| `ImportApplied` | file only | type | `src/adapter/agent-api-endpoint/agent-api-members.ts#ImportApplied` | -- | type ImportApplied = \| boolean \| { readonly applied: false; readonly refusals: readonly ReopenFault[] } \| { readonly applied: false; readonly broke: true } /... |
| `ImportOutcome` | file only | type | `src/adapter/agent-api-endpoint/agent-api-members.ts#ImportOutcome` | -- | type ImportOutcome = \| |
| `PageConnection` | file only | interface | `src/adapter/agent-api-endpoint/agent-api-members.ts#PageConnection` | -- | interface PageConnection |
| `PageOpeningOutcome` | file only | type | `src/adapter/agent-api-endpoint/agent-api-members.ts#PageOpeningOutcome` | -- | type PageOpeningOutcome = \| |
| `ProgressStatus` | file only | type | `src/adapter/agent-api-endpoint/agent-api-members.ts#ProgressStatus` | -- | type ProgressStatus = import('../../entity/document-model/schedule/schedule').ProgressStatus |
| `ReadTask` | file only | interface | `src/adapter/agent-api-endpoint/agent-api-members.ts#ReadTask` | -- | interface ReadTask |
| `ReadTaskColumnKey` | file only | type | `src/adapter/agent-api-endpoint/agent-api-members.ts#ReadTaskColumnKey` | -- | type ReadTaskColumnKey = \| 'taskName' \| 'resourceNames' \| 'start' \| 'finish' \| 'actualToPlannedDurationPercent' \| 'actualStart' \| 'actualFinish' \| 'progressS... |
| `ReadTaskPlanRange` | file only | interface | `src/adapter/agent-api-endpoint/agent-api-members.ts#ReadTaskPlanRange` | -- | interface ReadTaskPlanRange |
| `ReadTasksAnswer` | file only | type | `src/adapter/agent-api-endpoint/agent-api-members.ts#ReadTasksAnswer` | -- | type ReadTasksAnswer = \| |
| `ReopenApplied` | file only | type | `src/adapter/agent-api-endpoint/agent-api-members.ts#ReopenApplied` | -- | type ReopenApplied = \| { readonly isReplaced: true; readonly openedFileName: string } \| |
| `ReopenFault` | file only | interface | `src/adapter/agent-api-endpoint/agent-api-members.ts#ReopenFault` | -- | interface ReopenFault |
| `ReopenOutcome` | file only | type | `src/adapter/agent-api-endpoint/agent-api-members.ts#ReopenOutcome` | -- | type ReopenOutcome = \| { readonly isAccepted: true; readonly stamp: DocumentStamp; readonly openedFileName: string } \| { readonly isAccepted: false; readonly... |
| `ReopenPermission` | file only | interface | `src/adapter/agent-api-endpoint/agent-api-members.ts#ReopenPermission` | -- | interface ReopenPermission |
| `ReopenRefusalReason` | file only | type | `src/adapter/agent-api-endpoint/agent-api-members.ts#ReopenRefusalReason` | -- | type ReopenRefusalReason = Extract< |
| `SavedFile` | file only | interface | `src/adapter/agent-api-endpoint/agent-api-members.ts#SavedFile` | -- | interface SavedFile |
| `SearchWindowPage` | file only | interface | `src/adapter/agent-api-endpoint/agent-api-members.ts#SearchWindowPage` | -- | interface SearchWindowPage |
| `TableCell` | file only | interface | `src/adapter/agent-api-endpoint/agent-api-members.ts#TableCell` | -- | interface TableCell |
| `TableColumn` | file only | interface | `src/adapter/agent-api-endpoint/agent-api-members.ts#TableColumn` | -- | interface TableColumn |
| `TableRow` | file only | interface | `src/adapter/agent-api-endpoint/agent-api-members.ts#TableRow` | -- | interface TableRow |
| `TableRowsOutcome` | file only | type | `src/adapter/agent-api-endpoint/agent-api-members.ts#TableRowsOutcome` | -- | type TableRowsOutcome = \| |
| `ValidationOutcome` | file only | type | `src/adapter/agent-api-endpoint/agent-api-members.ts#ValidationOutcome` | -- | type ValidationOutcome = \| { readonly isAccepted: true; readonly checks: readonly DocumentCheck[] } \| { readonly isAccepted: false; readonly refusal: Refusal... |
| `ExpandedBatch` | file only | type | `src/adapter/agent-api-endpoint/planned-batch.ts#ExpandedBatch` | -- | type ExpandedBatch = { readonly ok: true; readonly batch: PlannedBatch } \| { readonly ok: false; readonly undrawnIndex: number } |
| `PageExpansions` | file only | interface | `src/adapter/agent-api-endpoint/planned-batch.ts#PageExpansions` | -- | interface PageExpansions |
| `plannedAsSent` | file only | function | `src/adapter/agent-api-endpoint/planned-batch.ts#plannedAsSent` | -- | function plannedAsSent(commands: readonly DocumentCommand[]): PlannedBatch |
| `PlannedBatch` | file only | interface | `src/adapter/agent-api-endpoint/planned-batch.ts#PlannedBatch` | -- | interface PlannedBatch |
| `VerticalZoomCommand` | file only | type | `src/adapter/agent-api-endpoint/planned-batch.ts#VerticalZoomCommand` | -- | type VerticalZoomCommand = Extract<DocumentCommand, { readonly type: 'verticalZoomIn' \| 'verticalZoomOut' \| 'verticalZoomTo' }> |
| `withPageExpansions` | file only | function | `src/adapter/agent-api-endpoint/planned-batch.ts#withPageExpansions` | -- | function withPageExpansions(page: PageExpansions, commands: readonly DocumentCommand[]): ExpandedBatch |
| `agentColumnKeyOf` | file only | function | `src/adapter/agent-api-endpoint/search-answer.ts#agentColumnKeyOf` | -- | function agentColumnKeyOf(column: string): string |
| `CommentBoxSearchRow` | file only | type | `src/adapter/agent-api-endpoint/search-answer.ts#CommentBoxSearchRow` | -- | type CommentBoxSearchRow = HeldCommentBoxRow |
| `searchAnswerOf` | file only | function | `src/adapter/agent-api-endpoint/search-answer.ts#searchAnswerOf` | -- | function searchAnswerOf(held: HeldSearchRows): SearchRows |
| `SearchRows` | file only | interface | `src/adapter/agent-api-endpoint/search-answer.ts#SearchRows` | -- | interface SearchRows |
| `TaskSearchRow` | file only | type | `src/adapter/agent-api-endpoint/search-answer.ts#TaskSearchRow` | -- | type TaskSearchRow = Pick<HeldTaskRow, 'taskUid' \| 'actualStart' \| 'actualFinish' \| 'milestone' \| 'taskGroupId'> & |
| `SelectedItem` | file only | type | `src/adapter/agent-api-endpoint/selection-answer.ts#SelectedItem` | -- | type SelectedItem = \| { readonly type: 'task'; readonly taskUid: number } \| { readonly type: 'dependency'; readonly successorUid: number; readonly index: num... |
| `Selection` | file only | interface | `src/adapter/agent-api-endpoint/selection-answer.ts#Selection` | -- | interface Selection |
| `selectionAnswerOf` | file only | function | `src/adapter/agent-api-endpoint/selection-answer.ts#selectionAnswerOf` | -- | function selectionAnswerOf(held: HeldSelection): Selection |
| `checkedConditionsOf` | file only | function | `src/adapter/agent-api-endpoint/task-rows-answer.ts#checkedConditionsOf` | -- | function checkedConditionsOf(document: Document, conditions: ReadTasksConditions): CheckedReadTasksConditions |
| `checkKindsWhat` | file only | function | `src/adapter/agent-api-endpoint/task-rows-answer.ts#checkKindsWhat` | -- | function checkKindsWhat(checkKinds: unknown): string \| null |
| `checksOfUnreadFile` | file only | function | `src/adapter/agent-api-endpoint/task-rows-answer.ts#checksOfUnreadFile` | -- | function checksOfUnreadFile( faultCount: number, checkKinds: readonly CheckKind[] \| undefined, foundBy: Extract<CheckKind, 'schemaViolation' \| 'documentInval... |
| `documentChecksOf` | file only | function | `src/adapter/agent-api-endpoint/task-rows-answer.ts#documentChecksOf` | -- | function documentChecksOf( document: Document, checkKinds: readonly CheckKind[] \| undefined, readAt: string, inFile: FoundInFile = NOTHING_IN_FILE, |
| `FoundInFile` | file only | interface | `src/adapter/agent-api-endpoint/task-rows-answer.ts#FoundInFile` | -- | interface FoundInFile |
| `matchingTasksPageOf` | file only | function | `src/adapter/agent-api-endpoint/task-rows-answer.ts#matchingTasksPageOf` | -- | function matchingTasksPageOf(document: Document, conditions: ReadTasksConditions, offset: unknown, limit: unknown): ReadTasksAnswer |
| `ReadTasksConditions` | file only | interface | `src/adapter/agent-api-endpoint/task-rows-answer.ts#ReadTasksConditions` | -- | interface ReadTasksConditions |

## InputCommandTranslator (PI-18, `src/adapter/input-command-translator/input-command-translator.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `acted` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#acted` | -- | function acted(action: InputAction): TranslatedInput |
| `ActualEndHold` | entry | type | `src/adapter/input-command-translator/input-command-translator.ts#ActualEndHold` | -- | type ActualEndHold = 'GA-3' \| 'GA-4' \| 'GA-12' \| 'GA-13' \| 'GA-16' |
| `AgentVerticalZoomCommand` | entry | type | `src/adapter/input-command-translator/zoom-and-fit.ts#AgentVerticalZoomCommand` | -- | type AgentVerticalZoomCommand = \| { readonly type: 'verticalZoomIn' } \| { readonly type: 'verticalZoomOut' } \| { readonly type: 'verticalZoomTo'; readonly ta... |
| `agentVerticalZoomWrites` | entry | function | `src/adapter/input-command-translator/zoom-and-fit.ts#agentVerticalZoomWrites` | PI-18 | `Agent API` の縦ズームの命令（表 T-108 の `CM-117`〜`CM-119`）を、束の前に描いた画面から数えて、文書の命令の並びに展開する（表 T-262 の `ZE-7`〜`ZE-12`）。 |
| `alignWrites` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#alignWrites` | -- | function alignWrites(context: InputContext, isAlignedByStart: boolean): readonly DocumentCommand[] |
| `Armed` | entry | type | `src/adapter/input-command-translator/icon-entry-commands.ts#Armed` | -- | type Armed = ArmModeArmedState |
| `armedByEntry` | entry | function | `src/adapter/input-command-translator/icon-entry-commands.ts#armedByEntry` | -- | function armedByEntry(entry: string): Armed \| null |
| `boxById` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#boxById` | -- | function boxById<Box extends { readonly id: string }>(boxes: readonly Box[], id: string): Box \| undefined |
| `browserKept` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#browserKept` | -- | function browserKept(answer: TranslatedInput): TranslatedInput |
| `changed` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#changed` | -- | function changed(commands: readonly DocumentCommand[]): TranslatedInput |
| `changedAndCreated` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#changedAndCreated` | -- | function changedAndCreated( writes: readonly (readonly DocumentCommand[])[], created: CreatedSubject, ): TranslatedInput |
| `changedInOrder` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#changedInOrder` | -- | function changedInOrder(writes: readonly (readonly DocumentCommand[])[]): TranslatedInput |
| `changeQuestionRaisedBy` | entry | function | `src/adapter/input-command-translator/icon-entry-commands.ts#changeQuestionRaisedBy` | PI-18 | `pure`。 |
| `chosenOnScreenTaskCount` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#chosenOnScreenTaskCount` | -- | function chosenOnScreenTaskCount(context: InputContext): number |
| `commandFromFieldCommit` | entry | function | `src/adapter/input-command-translator/field-commit.ts#commandFromFieldCommit` | PI-18 | プロパティパネルで確定した値を 表 T-108 の命令にする。 |
| `commandFromInput` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#commandFromInput` | PI-18 | 割当は 表 T-023 と 表 T-036 |
| `commentAnchorAt` | entry | function | `src/adapter/input-command-translator/scroll-anchors.ts#commentAnchorAt` | -- | function commentAnchorAt( layout: LayoutInView, snapsFrom: Pick<DrawnGeometry, 'tasks' \| 'highlightBoxes'>, x: number, y: number, ): PlacedCommentAnchor \| Tr... |
| `compareDay` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#compareDay` | -- | function compareDay(a: CalendarDay, b: CalendarDay): number |
| `CONSUMED_ELSEWHERE` | entry | const | `src/adapter/input-command-translator/input-command-translator.ts#CONSUMED_ELSEWHERE` | -- | const CONSUMED_ELSEWHERE: TranslatedInput = { action: null, isBrowserDefaultStopped: true } |
| `dayAnchorAt` | entry | function | `src/adapter/input-command-translator/scroll-anchors.ts#dayAnchorAt` | -- | function dayAnchorAt( context: InputContext, x: number, ): Pick<ScrollAnchor, 'scrollDate' \| 'scrollDateFraction'> |
| `dayAtX` | entry | function | `src/adapter/input-command-translator/scroll-anchors.ts#dayAtX` | -- | function dayAtX(layout: LayoutInView, x: number): CalendarDay \| null |
| `dayFromSerial` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#dayFromSerial` | -- | function dayFromSerial(value: number): CalendarDay |
| `dayShift` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#dayShift` | -- | function dayShift(context: InputContext, fromX: number, toX: number): number |
| `dayShifted` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#dayShifted` | -- | function dayShifted(day: CalendarDay, days: number): CalendarDay |
| `dayTextOf` | entry | function | `src/adapter/input-command-translator/scroll-anchors.ts#dayTextOf` | -- | function dayTextOf(day: CalendarDay): string |
| `diagnosisRowAskedOf` | entry | function | `src/adapter/input-command-translator/screen-state-input.ts#diagnosisRowAskedOf` | PI-18 | 遅延診断レポートの窓が開いているあいだ（最小化を含む）、`DG-1` 〜 `DG-3` で描いた進捗ステータスマーク（表 T-266 の `GA-18`）を押して離した入力で、そのタスクの行にいまの行の印が付いていなければ、その `Task` の `uid` を答える（`FR-134` の 表 T-346 の `...` |
| `DOCUMENT_TITLE_PART` | entry | const | `src/adapter/input-command-translator/input-command-translator.ts#DOCUMENT_TITLE_PART` | -- | const DOCUMENT_TITLE_PART = 'Project Title' |
| `ENTRY` | entry | const | `src/adapter/input-command-translator/icon-entry-commands.ts#ENTRY` | -- | const ENTRY = |
| `escapeContextOf` | entry | function | `src/adapter/input-command-translator/shortcut-keys.ts#escapeContextOf` | PI-18 | 入力の文脈から `EscapeContext` を詰める（表 T-028 の `IN-4`、表 T-283）。 |
| `FIELD_CTRL_KEYS` | entry | const | `src/adapter/input-command-translator/input-command-translator.ts#FIELD_CTRL_KEYS` | -- | const FIELD_CTRL_KEYS: ReadonlySet<string> = new Set([KEY.c, KEY.v, KEY.a]) |
| `firstRowIdOf` | entry | function | `src/adapter/input-command-translator/view-place-choice.ts#firstRowIdOf` | PI-18 | 文書の最初のタスクグループ（並びの 0 番）の ID を答える。 |
| `fitDepthOf` | entry | function | `src/adapter/input-command-translator/view-place-choice.ts#fitDepthOf` | PI-18 | 全体表示（`FR-055`）が選ぶ深さを答える。 |
| `fitWrites` | entry | function | `src/adapter/input-command-translator/zoom-and-fit.ts#fitWrites` | PI-18 | 全体表示（`IC-10`、`FR-055`）の 2 つの書き込みを、`FR-031` の順に答える。 |
| `foldsOrNothing` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#foldsOrNothing` | -- | function foldsOrNothing( commands: readonly DocumentCommand[], situation: SpentEntranceSituation \| null, ): TranslatedInput |
| `followingTravel` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#followingTravel` | -- | function followingTravel( at: PointerInput, press: PointerPress, ): { readonly dx: number; readonly dy: number } |
| `gestureModifiers` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#gestureModifiers` | -- | function gestureModifiers(input: PointerInput, context: InputContext): InputModifiers |
| `grabScrollTopOf` | entry | function | `src/adapter/input-command-translator/scroll-anchors.ts#grabScrollTopOf` | PI-18 | タスクグループを掴んで縦に送ったときの上端の場所を、文書に置く形（`S-630`）に直す。 |
| `GrabTaskGroup` | entry | type | `src/adapter/input-command-translator/input-command-translator.ts#GrabTaskGroup` | -- | type GrabTaskGroup = GrabArea |
| `grabTaskGroupOf` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#grabTaskGroupOf` | -- | function grabTaskGroupOf(hit: Hit): GrabTaskGroup |
| `guideCursorModeOfEntry` | entry | function | `src/adapter/input-command-translator/icon-entry-commands.ts#guideCursorModeOfEntry` | -- | function guideCursorModeOfEntry(entry: string): PressedGuideCursor \| null |
| `hasDraggedPastThreshold` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#hasDraggedPastThreshold` | PI-18 | 押した点から、横か縦のどちらかへ `_assets/tbl-settings.md` の 表 T-206 の `S-208` を超えて動いたかを答える（`FR-107` の 表 T-442 の `IMPS-1657`）。 |
| `heldScrollAnchorOf` | entry | function | `src/adapter/input-command-translator/scroll-anchors.ts#heldScrollAnchorOf` | -- | function heldScrollAnchorOf(settings: DocumentSettings): ScrollAnchor |
| `HumanInput` | entry | type | `src/adapter/input-command-translator/input-source.ts#HumanInput` | PI-18 | 型。 |
| `InPlaceTarget` | entry | type | `src/adapter/input-command-translator/input-command-translator.ts#InPlaceTarget` | -- | type InPlaceTarget = \| { readonly kind: 'documentTitle' } \| { readonly kind: 'taskName'; readonly uid: number } \| { readonly kind: 'assignee'; readonly uid: ... |
| `InputAction` | entry | type | `src/adapter/input-command-translator/input-command-translator.ts#InputAction` | PI-18 | 型。 |
| `InputContext` | entry | interface | `src/adapter/input-command-translator/input-command-translator.ts#InputContext` | PI-18 | 型。 |
| `InputModifiers` | entry | interface | `src/adapter/input-command-translator/input-source.ts#InputModifiers` | PI-18 | 型。 |
| `InputSource` | entry | interface | `src/adapter/input-command-translator/input-source.ts#InputSource` | PI-18 | 表 T-065 |
| `InputWatcher` | entry | type | `src/adapter/input-command-translator/input-source.ts#InputWatcher` | PI-18 | 型。 |
| `isAssignedPointerCombo` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#isAssignedPointerCombo` | -- | function isAssignedPointerCombo(modifiers: InputModifiers): boolean |
| `isAtOrAboveInTreeOrder` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#isAtOrAboveInTreeOrder` | -- | function isAtOrAboveInTreeOrder(context: InputContext, taskGroupId: string, otherTaskGroupId: string): boolean |
| `isCombo` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#isCombo` | PI-18 | 修飾キーの組が求める組と一致するかを答える。 |
| `isControlOrCommandPressed` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#isControlOrCommandPressed` | PI-18 | 入力の Control と Meta の少なくとも一方が押されているかを答える（`IMPS-2424`）。 |
| `isDateKeepingDrag` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#isDateKeepingDrag` | -- | function isDateKeepingDrag(press: Pick<PointerPress, 'at'>): boolean |
| `isElementVisible` | entry | function | `src/adapter/input-command-translator/scroll-anchors.ts#isElementVisible` | -- | function isElementVisible(settings: DocumentSettings, element: VisibleElement): boolean |
| `isLandingMarkKeptBy` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#isLandingMarkKeptBy` | PI-18 | ジャンプ先の印が出ているとき、その入力が印を残すものか（表 T-303 の `EL-17` ・ `EL-18`）。 |
| `isOnTaskGroupLanes` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#isOnTaskGroupLanes` | -- | function isOnTaskGroupLanes(context: InputContext, x: number, y: number): boolean |
| `isParentPickingCtrlClick` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#isParentPickingCtrlClick` | -- | function isParentPickingCtrlClick( press: PointerPress, release: { readonly x: number; readonly y: number }, context: Pick<InputContext, 'screen'>, ): boolean |
| `isPlainEnterKey` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#isPlainEnterKey` | PI-18 | 修飾なしの Enter のキー入力かを返す。 |
| `isPointerRelease` | entry | function | `src/adapter/input-command-translator/screen-state-input.ts#isPointerRelease` | PI-18 | 入力がポインターを離したもの（`phase` が `up`）かを答え、真なら型を `PointerInput` に絞る。 |
| `isPressedOnTaskGroupLanes` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#isPressedOnTaskGroupLanes` | -- | function isPressedOnTaskGroupLanes(context: InputContext, press: Pick<PointerPress, 'at'>): boolean |
| `isScrollbarThumbPress` | entry | function | `src/adapter/input-command-translator/frame-drags.ts#isScrollbarThumbPress` | PI-18 | 押下がスクロールバーのつまみ（表 T-289 の `scrollbarThumb`）で始まったかを答え、真なら押下の `on` に軸が在る形へ絞る。 |
| `isScrollPositionInForce` | entry | function | `src/adapter/input-command-translator/pointer-commands.ts#isScrollPositionInForce` | -- | function isScrollPositionInForce(context: InputContext, to: ScrollAnchor): boolean |
| `isSingleCharacterKey` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#isSingleCharacterKey` | -- | function isSingleCharacterKey(key: string): boolean |
| `isSwallowedSecondPress` | entry | function | `src/adapter/input-command-translator/pointer-commands.ts#isSwallowedSecondPress` | -- | function isSwallowedSecondPress(press: PointerPress, release: PointerInput, context: InputContext): boolean |
| `isTypedIntoSearchWord` | entry | function | `src/adapter/input-command-translator/icon-entry-commands.ts#isTypedIntoSearchWord` | PI-18 | 焦点が `Search Window` の入力欄にあるとき、そのキーが欄への打鍵としてブラウザーへ渡るものか（`IN-5a`、`FR-151` の 表 T-330 の `SV-5` の `Enter`）。 |
| `isWheelBrowserDefaultStopped` | entry | function | `src/adapter/input-command-translator/wheel-input.ts#isWheelBrowserDefaultStopped` | PI-18 | ホイールの入力について、`commandFromInput` の答えがブラウザーの既定動作を止めるか（`01-04-requirements.md` の 表 T-023 の `MK-10`）と同じ真偽を、入力を命令に翻訳せずに答える（同書の 表 T-743 の `IMPS-2079`）。 |
| `KEY` | entry | const | `src/adapter/input-command-translator/input-command-translator.ts#KEY` | PI-18 | 翻訳器が比べるキーの名の一覧（`Esc`・`Enter`・`Y`・`N` ほか）。 |
| `KeyInput` | entry | interface | `src/adapter/input-command-translator/input-source.ts#KeyInput` | -- | interface KeyInput |
| `markerOperatedTaskUidOf` | entry | function | `src/adapter/input-command-translator/screen-state-input.ts#markerOperatedTaskUidOf` | PI-18 | 進捗ステータスマーク（表 T-266 の `GA-18`）を押して離した入力が状態を巡らせたか、引いて実績の終了を動かした入力なら、その `Task` の `uid` を答える（`FR-130`、表 T-270 の `PE-8`・`PE-10`）。 |
| `milestoneGlyphOf` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#milestoneGlyphOf` | -- | function milestoneGlyphOf(name: string): TaskMilestoneGlyph \| null |
| `NOT_STORED_HOUR_WIDTH_CEILING` | entry | const | `src/adapter/input-command-translator/input-command-translator.ts#NOT_STORED_HOUR_WIDTH_CEILING` | -- | const NOT_STORED_HOUR_WIDTH_CEILING: |
| `NOT_STORED_PROPERTIES_PANEL_FLOOR` | entry | const | `src/adapter/input-command-translator/input-command-translator.ts#NOT_STORED_PROPERTIES_PANEL_FLOOR` | -- | const NOT_STORED_PROPERTIES_PANEL_FLOOR: |
| `NOT_STORED_ROW_BAND_CEILING_SEARCH` | entry | const | `src/adapter/input-command-translator/input-command-translator.ts#NOT_STORED_ROW_BAND_CEILING_SEARCH` | -- | const NOT_STORED_ROW_BAND_CEILING_SEARCH: |
| `NOT_STORED_TASK_GROUP_GRAB_SIZES` | entry | const | `src/adapter/input-command-translator/input-command-translator.ts#NOT_STORED_TASK_GROUP_GRAB_SIZES` | -- | const NOT_STORED_TASK_GROUP_GRAB_SIZES: |
| `NOT_STORED_VISIBLE_DAY_FLOOR` | entry | const | `src/adapter/input-command-translator/input-command-translator.ts#NOT_STORED_VISIBLE_DAY_FLOOR` | -- | const NOT_STORED_VISIBLE_DAY_FLOOR: |
| `NOT_STORED_ZOOM_STEP` | entry | const | `src/adapter/input-command-translator/input-command-translator.ts#NOT_STORED_ZOOM_STEP` | -- | const NOT_STORED_ZOOM_STEP: |
| `nothingToDo` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#nothingToDo` | -- | function nothingToDo(situation: SpentEntranceSituation \| null): TranslatedInput |
| `NOTIFICATION_REASON_OF_SPENT_ENTRANCE` | entry | const | `src/adapter/input-command-translator/icon-entry-commands.ts#NOTIFICATION_REASON_OF_SPENT_ENTRANCE` | PI-18 | 使い切った入口の場面ごとの、告げる理由（表 T-233） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `panTo` | entry | function | `src/adapter/input-command-translator/scroll-anchors.ts#panTo` | -- | function panTo(context: InputContext, dx: number, dy: number): TranslatedInput |
| `parentIdOf` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#parentIdOf` | -- | function parentIdOf(taskGroup: TaskGroup): string \| null |
| `PlacedCommentAnchor` | entry | interface | `src/adapter/input-command-translator/scroll-anchors.ts#PlacedCommentAnchor` | -- | interface PlacedCommentAnchor |
| `PlacedPlanActual` | entry | type | `src/adapter/input-command-translator/input-command-translator.ts#PlacedPlanActual` | -- | type PlacedPlanActual = Omit<Extract<DocumentCommand, { type: 'setTaskProgressStatus' }>, 'type' \| 'taskUid'> |
| `placedSettingsOf` | entry | function | `src/adapter/input-command-translator/view-place-choice.ts#placedSettingsOf` | PI-18 | 保存された設定に、解いた表示の場所を重ねた設定を答える。 |
| `placedTaskGroupsByY` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#placedTaskGroupsByY` | -- | function placedTaskGroupsByY(layout: LayoutInView): readonly TaskGroupPlacement[] |
| `placedTaskGroupsCrossed` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#placedTaskGroupsCrossed` | -- | function placedTaskGroupsCrossed(taskGroups: readonly TaskGroupPlacement[], fromY: number, toY: number): number |
| `placementAt` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#placementAt` | -- | function placementAt(task: Task): PlacedPlanActual \| null |
| `pointerAssignment` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#pointerAssignment` | -- | function pointerAssignment(input: PointerInput, context: InputContext): TranslatedInput |
| `PointerButton` | entry | type | `src/adapter/input-command-translator/input-source.ts#PointerButton` | PI-18 | 型。 |
| `pointerDaySerial` | entry | function | `src/adapter/input-command-translator/scroll-anchors.ts#pointerDaySerial` | -- | function pointerDaySerial(layout: LayoutInView, x: number): number \| null |
| `PointerInput` | entry | interface | `src/adapter/input-command-translator/input-source.ts#PointerInput` | PI-18 | 型。 |
| `PointerPhase` | entry | type | `src/adapter/input-command-translator/input-source.ts#PointerPhase` | -- | type PointerPhase = 'down' \| 'move' \| 'up' \| 'lost' |
| `PointerPress` | entry | interface | `src/adapter/input-command-translator/input-command-translator.ts#PointerPress` | PI-18 | 型。 |
| `pressedRowOf` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#pressedRowOf` | PI-18 | 押下がどの行で始まったかを答える。 |
| `PressRow` | entry | type | `src/adapter/input-command-translator/input-command-translator.ts#PressRow` | PI-18 | 型。 |
| `rememberedActualIn` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#rememberedActualIn` | -- | function rememberedActualIn(context: InputContext, taskUid: number): RememberedActual \| null |
| `scheduleDataOf` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#scheduleDataOf` | -- | function scheduleDataOf(context: Pick<InputContext, 'document'>): ScheduleData |
| `screenEventFromFieldCommit` | entry | function | `src/adapter/input-command-translator/screen-state-input.ts#screenEventFromFieldCommit` | PI-18 | 確定した欄のうち、画面の値の下書き（表 T-280 の `scheduleDataTimeZoneDraftStateMachine`・`timeShiftDraftStateMachine`・`calendarDraftStateMachine`）へ行くものの出来事 —— `FO-14`・`FO-16`・表 T... |
| `screenEventFromInput` | entry | function | `src/adapter/input-command-translator/screen-state-input.ts#screenEventFromInput` | PI-18 | 入力から画面の値の出来事を 1 つ作る。 |
| `ScrollAnchor` | entry | interface | `src/adapter/input-command-translator/scroll-anchors.ts#ScrollAnchor` | -- | interface ScrollAnchor |
| `scrollAreaTopOf` | entry | function | `src/adapter/input-command-translator/scroll-anchors.ts#scrollAreaTopOf` | -- | function scrollAreaTopOf(context: InputContext): number |
| `ScrollbarAxis` | entry | type | `src/adapter/input-command-translator/input-command-translator.ts#ScrollbarAxis` | -- | type ScrollbarAxis = NonNullable<ScreenPart['scrollbarAxis']> |
| `scrolledAnchor` | entry | function | `src/adapter/input-command-translator/scroll-anchors.ts#scrolledAnchor` | -- | function scrolledAnchor(context: InputContext, dx: number, dy: number): ScrollAnchor |
| `scrollingTaskGroupsOf` | entry | function | `src/adapter/input-command-translator/scroll-anchors.ts#scrollingTaskGroupsOf` | -- | function scrollingTaskGroupsOf(layout: LayoutInView): readonly TaskGroupPlacement[] |
| `ScrollPlace` | entry | type | `src/adapter/input-command-translator/view-place-choice.ts#ScrollPlace` | PI-18 | 型。 |
| `scrollPlaceOf` | entry | function | `src/adapter/input-command-translator/view-place-choice.ts#scrollPlaceOf` | PI-18 | 文書設定の表示位置が場所を名指す形（`fixed`）なら、その位置を答える。 |
| `ScrollPosition` | entry | type | `src/adapter/input-command-translator/scroll-anchors.ts#ScrollPosition` | -- | type ScrollPosition = NonNullable<DocumentSettings['scrollPosition']> |
| `scrollPositionOf` | entry | function | `src/adapter/input-command-translator/scroll-anchors.ts#scrollPositionOf` | -- | function scrollPositionOf(anchor: ScrollAnchor): ScrollPosition |
| `scrollPositionWrite` | entry | function | `src/adapter/input-command-translator/scroll-anchors.ts#scrollPositionWrite` | -- | function scrollPositionWrite(anchor: ScrollAnchor): DocumentCommand |
| `selectionFromInput` | entry | function | `src/adapter/input-command-translator/selection-input.ts#selectionFromInput` | PI-18 | 規則は 表 T-023c。 |
| `serialOfDay` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#serialOfDay` | -- | function serialOfDay(day: CalendarDay): number |
| `settingOr` | entry | function | `src/adapter/input-command-translator/scroll-anchors.ts#settingOr` | -- | function settingOr<K extends keyof DocumentSettings>(settings: DocumentSettings, key: K): NonNullable<DocumentSettings[K]> |
| `settingsAtDepth` | entry | function | `src/adapter/input-command-translator/zoom-and-fit.ts#settingsAtDepth` | PI-18 | 文書の設定の、描く深さ（`S-629`）だけを与えた深さに置き換えた設定を答える。 |
| `settingsOf` | entry | function | `src/use-case/edit-document/edit-document.ts#settingsOf` | -- | function settingsOf(document: Document): DocumentSettings |
| `snapMinutesOfView` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#snapMinutesOfView` | -- | function snapMinutesOfView(context: InputContext): number |
| `SpentEntranceSituation` | entry | type | `src/adapter/input-command-translator/input-command-translator.ts#SpentEntranceSituation` | PI-18 | 型。 |
| `storedNamesAPlace` | entry | function | `src/adapter/input-command-translator/view-place-choice.ts#storedNamesAPlace` | PI-18 | 保存された表示位置が、文書にある日とタスクグループを名指すかを答える（`OP-10`）。 |
| `taskGroupAtY` | entry | function | `src/adapter/input-command-translator/scroll-anchors.ts#taskGroupAtY` | -- | function taskGroupAtY(layout: LayoutInView, y: number): TaskGroupPlacement \| null |
| `taskGroupBandCeilingOf` | entry | function | `src/adapter/input-command-translator/zoom-and-fit.ts#taskGroupBandCeilingOf` | PI-18 | `FR-016` の縦軸の上限のうち、いちばん高いタスクグループの帯の高さが初めて `Task Group Lanes` の高さ以上になった倍率を、表 T-253 の手順で探した答え。 |
| `taskGroupDepthOfGroup` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#taskGroupDepthOfGroup` | -- | function taskGroupDepthOfGroup(context: InputContext, taskGroupId: string): number |
| `TaskGroupGrabPlacement` | entry | interface | `src/adapter/input-command-translator/input-command-translator.ts#TaskGroupGrabPlacement` | -- | interface TaskGroupGrabPlacement |
| `TaskGroupGrabScroll` | entry | type | `src/adapter/input-command-translator/input-command-translator.ts#TaskGroupGrabScroll` | -- | type TaskGroupGrabScroll = Pick<ScrollAnchor, 'scrollTaskGroupId' \| 'scrollTaskGroupFraction'> |
| `taskGroupsAtZoomY` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#taskGroupsAtZoomY` | -- | function taskGroupsAtZoomY( context: InputContext, measuredWith: DocumentSettings, zoomY: number, onlyHeightsAtLeastPx?: number, ): readonly TaskGroupPlaceme... |
| `taskGroupsById` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#taskGroupsById` | -- | function taskGroupsById(taskGroups: readonly TaskGroup[]): ReadonlyMap<string, TaskGroup> |
| `TaskMilestoneGlyph` | entry | type | `src/adapter/input-command-translator/input-command-translator.ts#TaskMilestoneGlyph` | -- | type TaskMilestoneGlyph = NonNullable<TaskStyle['milestoneShape']> |
| `TaskShapeKind` | entry | type | `src/adapter/input-command-translator/input-command-translator.ts#TaskShapeKind` | -- | type TaskShapeKind = NonNullable<TaskStyle['taskShape']> |
| `taskShapeKindOf` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#taskShapeKindOf` | -- | function taskShapeKindOf(name: string): TaskShapeKind \| null |
| `TranslatedInput` | entry | interface | `src/adapter/input-command-translator/input-command-translator.ts#TranslatedInput` | -- | interface TranslatedInput |
| `UNASSIGNED` | entry | const | `src/adapter/input-command-translator/input-command-translator.ts#UNASSIGNED` | -- | const UNASSIGNED: TranslatedInput = { action: null, isBrowserDefaultStopped: false } |
| `ViewPlace` | entry | type | `src/adapter/input-command-translator/view-place-choice.ts#ViewPlace` | PI-18 | 型。 |
| `viewPlaceOf` | entry | function | `src/adapter/input-command-translator/view-place-choice.ts#viewPlaceOf` | PI-18 | 文書設定から表示の場所を成す 3 つの値だけを取り出す（`OP-10`、`IMPS-954`）。 |
| `ViewSettings` | entry | interface | `src/adapter/input-command-translator/view-place-choice.ts#ViewSettings` | PI-18 | 型。 |
| `viewSettings` | entry | function | `src/adapter/input-command-translator/view-place-choice.ts#viewSettings` | PI-18 | 保存された場所・起動見本の場所・全体表示（`FR-055`）の順に、表示の場所を決めた設定を答える（`OP-10`）。 |
| `WheelInput` | entry | interface | `src/adapter/input-command-translator/input-source.ts#WheelInput` | -- | interface WheelInput |
| `wheelZoomNotchesAnswer` | entry | function | `src/adapter/input-command-translator/zoom-and-fit.ts#wheelZoomNotchesAnswer` | PI-18 | フレームの先頭で持っていたホイールのズームの刻みを届いた順に当て、倍率と深さと、ズームの中心の下を留める表示位置を書く命令（1 回の書き込みのぶん）と、求めた倍率と深さで 1 度だけ作った `DocumentLayout`（表 T-064 の `PI-5`）を答える（`01-04-requirements.md`... |
| `withDepthUnderStored` | entry | function | `src/adapter/input-command-translator/view-place-choice.ts#withDepthUnderStored` | PI-18 | 深さを持たない設定に、与えた深さを置いた設定を答える。 |
| `withShownDepth` | entry | function | `src/adapter/input-command-translator/view-place-choice.ts#withShownDepth` | PI-18 | 深さを持たない文書に、描いた深さを置いた文書を答える。 |
| `writtenDocumentOf` | entry | function | `src/adapter/input-command-translator/view-place-choice.ts#writtenDocumentOf` | PI-18 | 起動見本から始めて保存された場所が無いあいだ、書き出す文書だけに起動見本の場所を載せて答える（`OP-10`）。 |
| `zoomEntranceEndsOf` | entry | function | `src/adapter/input-command-translator/zoom-and-fit.ts#zoomEntranceEndsOf` | PI-18 | 倍率の 4 つの入口（`IC-12`〜`IC-15`）のそれぞれについて、いま押しても倍率が 1 段も動かない端に在るかを答える（時間の軸は `_assets/tbl-settings.md` の `S-75` の範囲と `S-229`、縦軸は 表 T-262 の `ZE-1`・`ZE-3`）。 |
| `zoomStepAndBounds` | entry | function | `src/adapter/input-command-translator/view-place-choice.ts#zoomStepAndBounds` | PI-18 | ズームの段（`S-96`）と上下限（`S-97`・`S-98`）を 1 か所で組んで答える。 |
| `zoomYCeiling` | entry | function | `src/adapter/input-command-translator/input-command-translator.ts#zoomYCeiling` | -- | function zoomYCeiling(context: InputContext): number \| null |
| `actualEndCommand` | file only | function | `src/adapter/input-command-translator/actual-end-grab.ts#actualEndCommand` | -- | function actualEndCommand( context: InputContext, uid: number, task: Task, grab: ActualEndHold, released: { readonly start: string; readonly finish: string }... |
| `commentBoxMoveWrite` | file only | function | `src/adapter/input-command-translator/annotation-grab.ts#commentBoxMoveWrite` | -- | function commentBoxMoveWrite( context: InputContext, press: PointerPress, release: PointerInput, id: string, isAnchor: boolean, ): TranslatedInput |
| `commentBoxShiftWrite` | file only | function | `src/adapter/input-command-translator/annotation-grab.ts#commentBoxShiftWrite` | -- | function commentBoxShiftWrite( context: InputContext, taskGroups: readonly TaskGroupPlacement[], box: CommentBox, days: number, crossed: number, ): DocumentC... |
| `freePointOf` | file only | function | `src/adapter/input-command-translator/annotation-grab.ts#freePointOf` | -- | function freePointOf(box: CommentBox): FreePoint \| null |
| `highlightBoxRangeWrite` | file only | function | `src/adapter/input-command-translator/annotation-grab.ts#highlightBoxRangeWrite` | -- | function highlightBoxRangeWrite( context: InputContext, press: PointerPress, release: PointerInput, id: string, part: NonNullable<Hit['boxPart']>, ): Transla... |
| `highlightBoxShiftWrite` | file only | function | `src/adapter/input-command-translator/annotation-grab.ts#highlightBoxShiftWrite` | -- | function highlightBoxShiftWrite( context: InputContext, taskGroups: readonly TaskGroupPlacement[], box: HighlightBox, days: number, crossed: number, ): Docum... |
| `highlightTaskGroupSpanOf` | file only | function | `src/adapter/input-command-translator/annotation-grab.ts#highlightTaskGroupSpanOf` | -- | function highlightTaskGroupSpanOf( context: InputContext, taskGroups: readonly TaskGroupPlacement[], box: HighlightBox, ): { readonly upperAt: number; readon... |
| `NO_BOXES` | file only | const | `src/adapter/input-command-translator/annotation-grab.ts#NO_BOXES` | -- | const NO_BOXES: SelectedBoxes = { highlightBoxes: [], commentBoxes: [] } |
| `SelectedBoxes` | file only | interface | `src/adapter/input-command-translator/annotation-grab.ts#SelectedBoxes` | -- | interface SelectedBoxes |
| `selectedBoxesOf` | file only | function | `src/adapter/input-command-translator/annotation-grab.ts#selectedBoxesOf` | -- | function selectedBoxesOf(context: InputContext): SelectedBoxes |
| `commandFromArmed` | file only | function | `src/adapter/input-command-translator/armed-placement.ts#commandFromArmed` | -- | function commandFromArmed( release: PointerInput, press: PointerPress, context: InputContext, ): TranslatedInput |
| `commandFromArmingEntry` | file only | function | `src/adapter/input-command-translator/armed-placement.ts#commandFromArmingEntry` | -- | function commandFromArmingEntry(entry: string, context: InputContext): TranslatedInput |
| `commandFromDependencyDrag` | file only | function | `src/adapter/input-command-translator/armed-placement.ts#commandFromDependencyDrag` | -- | function commandFromDependencyDrag( release: PointerInput, press: PointerPress, context: InputContext, ): TranslatedInput |
| `commandFromParentTaskDrag` | file only | function | `src/adapter/input-command-translator/armed-placement.ts#commandFromParentTaskDrag` | -- | function commandFromParentTaskDrag( release: PointerInput, press: PointerPress, context: InputContext, ): TranslatedInput |
| `commandFromParentTaskLinkRelease` | file only | function | `src/adapter/input-command-translator/armed-placement.ts#commandFromParentTaskLinkRelease` | -- | function commandFromParentTaskLinkRelease(release: PointerInput, press: PointerPress): TranslatedInput |
| `displayScaleStep` | file only | function | `src/adapter/input-command-translator/display-scale-steps.ts#displayScaleStep` | -- | function displayScaleStep(context: InputContext, towards: 1 \| -1): TranslatedInput |
| `screenEventFromDualCursorEntry` | file only | function | `src/adapter/input-command-translator/dual-cursor-input.ts#screenEventFromDualCursorEntry` | -- | function screenEventFromDualCursorEntry(context: InputContext): ScreenValuesEvent |
| `screenEventFromDualCursorPress` | file only | function | `src/adapter/input-command-translator/dual-cursor-input.ts#screenEventFromDualCursorPress` | -- | function screenEventFromDualCursorPress( press: PointerPress, context: InputContext, ): ScreenValuesEvent \| null |
| `FONT_SIZE_PRESETS` | file only | const | `src/adapter/input-command-translator/field-commit.ts#FONT_SIZE_PRESETS` | -- | const FONT_SIZE_PRESETS: readonly NonNullable<DocumentSettings['fontSizePreset']>[] = ['small', 'medium', 'large'] |
| `settledText` | file only | function | `src/adapter/input-command-translator/field-commit.ts#settledText` | -- | function settledText(text: string): string \| null |
| `commandFromPanelDivider` | file only | function | `src/adapter/input-command-translator/frame-drags.ts#commandFromPanelDivider` | -- | function commandFromPanelDivider( panel: NonNullable<ScreenPart['dividerPanel']>, release: PointerInput, press: PointerPress, context: InputContext, ): Trans... |
| `commandFromScrollbar` | file only | function | `src/adapter/input-command-translator/frame-drags.ts#commandFromScrollbar` | -- | function commandFromScrollbar( axis: ScrollbarAxis, release: PointerInput, press: PointerPress, context: InputContext, ): TranslatedInput |
| `paletteFollow` | file only | function | `src/adapter/input-command-translator/frame-drags.ts#paletteFollow` | -- | function paletteFollow(input: PointerInput, context: InputContext): TranslatedInput |
| `screenEventFromPanelDivider` | file only | function | `src/adapter/input-command-translator/frame-drags.ts#screenEventFromPanelDivider` | -- | function screenEventFromPanelDivider( release: PointerInput, press: PointerPress, context: InputContext, ): ScreenValuesEvent \| null |
| `scrollbarFollow` | file only | function | `src/adapter/input-command-translator/frame-drags.ts#scrollbarFollow` | -- | function scrollbarFollow(input: PointerInput, context: InputContext): TranslatedInput |
| `commandFromEntry` | file only | function | `src/adapter/input-command-translator/icon-entry-commands.ts#commandFromEntry` | -- | function commandFromEntry( release: PointerInput, press: PointerPress, context: InputContext, ): TranslatedInput |
| `commandsFromAssigneeField` | file only | function | `src/adapter/input-command-translator/icon-entry-commands.ts#commandsFromAssigneeField` | -- | function commandsFromAssigneeField( schedule: ScheduleData, taskUid: number, seatedUid: number \| null, text: string, pick: FieldCommit['pick'], ): readonly D... |
| `VIEW_SCALE_ENTRIES` | file only | const | `src/adapter/input-command-translator/icon-entry-commands.ts#VIEW_SCALE_ENTRIES` | -- | const VIEW_SCALE_ENTRIES: readonly string[] = [ |
| `commandFromGrab` | file only | function | `src/adapter/input-command-translator/item-grab.ts#commandFromGrab` | -- | function commandFromGrab( release: PointerInput, press: PointerPress, context: InputContext, ): TranslatedInput |
| `copyDragWrite` | file only | function | `src/adapter/input-command-translator/item-grab.ts#copyDragWrite` | -- | function copyDragWrite(context: InputContext, press: PointerPress, release: PointerInput): TranslatedInput |
| `draggedSidesOf` | file only | function | `src/adapter/input-command-translator/item-grab.ts#draggedSidesOf` | -- | function draggedSidesOf(part: Extract<NonNullable<Hit['boxPart']>, { kind: 'corner' \| 'edge' }>): DraggedSides |
| `grabPointRange` | file only | function | `src/adapter/input-command-translator/item-grab.ts#grabPointRange` | -- | function grabPointRange( held: HeldRange, sides: DraggedSides, atPointer: number, releaseY: number, ): |
| `isContinuationMarkClick` | file only | function | `src/adapter/input-command-translator/item-grab.ts#isContinuationMarkClick` | -- | function isContinuationMarkClick(press: PointerPress, release: PointerInput): boolean |
| `isReleasedInPlace` | file only | function | `src/adapter/input-command-translator/item-grab.ts#isReleasedInPlace` | -- | function isReleasedInPlace(box: CommentBox, anchor: LeaderTarget, stood: Point, at: Point): boolean |
| `layoutAtPressOf` | file only | function | `src/adapter/input-command-translator/item-grab.ts#layoutAtPressOf` | -- | function layoutAtPressOf(context: InputContext, press: PointerPress): InputContext['layout'] |
| `orderedDays` | file only | function | `src/adapter/input-command-translator/item-grab.ts#orderedDays` | -- | function orderedDays(start: CalendarDay, end: CalendarDay): { readonly early: CalendarDay; readonly late: CalendarDay } |
| `placedTaskGroupIndexOf` | file only | function | `src/adapter/input-command-translator/item-grab.ts#placedTaskGroupIndexOf` | -- | function placedTaskGroupIndexOf(taskGroups: readonly TaskGroupPlacement[], taskGroupId: string \| null): number \| null |
| `commandFromItemPress` | file only | function | `src/adapter/input-command-translator/pointer-commands.ts#commandFromItemPress` | -- | function commandFromItemPress(release: PointerInput, press: PointerPress, context: InputContext): TranslatedInput |
| `commandFromPointer` | file only | function | `src/adapter/input-command-translator/pointer-commands.ts#commandFromPointer` | -- | function commandFromPointer(input: PointerInput, context: InputContext): TranslatedInput |
| `panOnRelease` | file only | function | `src/adapter/input-command-translator/pointer-commands.ts#panOnRelease` | -- | function panOnRelease(release: PointerInput, press: PointerPress, context: InputContext): TranslatedInput |
| `pointerDownAssignment` | file only | function | `src/adapter/input-command-translator/pointer-commands.ts#pointerDownAssignment` | -- | function pointerDownAssignment(input: PointerInput, context: InputContext): TranslatedInput |
| `pointerMoveAssignment` | file only | function | `src/adapter/input-command-translator/pointer-commands.ts#pointerMoveAssignment` | -- | function pointerMoveAssignment(input: PointerInput, context: InputContext): TranslatedInput |
| `inCommandForm` | file only | function | `src/adapter/input-command-translator/screen-state-input.ts#inCommandForm` | -- | function inCommandForm(remembered: RememberedActual, task: Task, schedule: ScheduleData): RememberedActual |
| `commandFromKey` | file only | function | `src/adapter/input-command-translator/shortcut-keys.ts#commandFromKey` | -- | function commandFromKey(input: KeyInput, context: InputContext): TranslatedInput |
| `isViewScaleKey` | file only | function | `src/adapter/input-command-translator/shortcut-keys.ts#isViewScaleKey` | -- | function isViewScaleKey(input: KeyInput): boolean |
| `ModifierCombos` | file only | interface | `src/adapter/input-command-translator/shortcut-keys.ts#ModifierCombos` | -- | interface ModifierCombos |
| `modifierCombosOf` | file only | function | `src/adapter/input-command-translator/shortcut-keys.ts#modifierCombosOf` | -- | function modifierCombosOf(modifiers: InputModifiers): ModifierCombos |
| `commandFromRowGrab` | file only | function | `src/adapter/input-command-translator/task-group-grab.ts#commandFromRowGrab` | -- | function commandFromRowGrab( release: PointerInput, press: PointerPress, context: InputContext, heldTaskGroupId: string, ): TranslatedInput |
| `grabbedTaskGroupId` | file only | function | `src/adapter/input-command-translator/task-group-grab.ts#grabbedTaskGroupId` | -- | function grabbedTaskGroupId(press: PointerPress): string \| null |
| `taskGroupGrabFollow` | file only | function | `src/adapter/input-command-translator/task-group-grab.ts#taskGroupGrabFollow` | -- | function taskGroupGrabFollow(input: PointerInput, context: InputContext): TranslatedInput |
| `taskGroupGrabPlacementAt` | file only | function | `src/adapter/input-command-translator/task-group-grab.ts#taskGroupGrabPlacementAt` | -- | function taskGroupGrabPlacementAt( context: InputContext, heldGroupId: string, at: { readonly x: number; readonly y: number }, press: PointerPress, ): TaskGr... |
| `taskGroupGrabScrollSpeedAt` | file only | function | `src/adapter/input-command-translator/task-group-grab.ts#taskGroupGrabScrollSpeedAt` | -- | function taskGroupGrabScrollSpeedAt(pointerY: number, panelTop: number, panelBottom: number): number |
| `taskGroupGrabWheel` | file only | function | `src/adapter/input-command-translator/task-group-grab.ts#taskGroupGrabWheel` | -- | function taskGroupGrabWheel(input: WheelInput, context: InputContext): TranslatedInput \| null |
| `taskGroupLiftMovesAfter` | file only | function | `src/adapter/input-command-translator/task-group-grab.ts#taskGroupLiftMovesAfter` | -- | function taskGroupLiftMovesAfter( taskGroups: readonly TaskGroup[], heldGroupId: string, placement: Pick<TaskGroupGrabPlacement, 'parentId' \| 'order' \| 'dept... |
| `commandFromAllOneLevel` | file only | function | `src/adapter/input-command-translator/task-group-tree-entrances.ts#commandFromAllOneLevel` | -- | function commandFromAllOneLevel(context: InputContext, press: AllOneLevelPress): TranslatedInput |
| `commandFromRowEntry` | file only | function | `src/adapter/input-command-translator/task-group-tree-entrances.ts#commandFromRowEntry` | -- | function commandFromRowEntry( entry: string, taskGroupId: string \| null, context: InputContext, ): TranslatedInput |
| `commandFromRowExpanderCloseAll` | file only | function | `src/adapter/input-command-translator/task-group-tree-entrances.ts#commandFromRowExpanderCloseAll` | -- | function commandFromRowExpanderCloseAll(context: InputContext): TranslatedInput |
| `commandFromRowExpanderOpenAll` | file only | function | `src/adapter/input-command-translator/task-group-tree-entrances.ts#commandFromRowExpanderOpenAll` | -- | function commandFromRowExpanderOpenAll(context: InputContext): TranslatedInput |
| `commandFromRowExpanderOpenLevelZero` | file only | function | `src/adapter/input-command-translator/task-group-tree-entrances.ts#commandFromRowExpanderOpenLevelZero` | -- | function commandFromRowExpanderOpenLevelZero(context: InputContext): TranslatedInput |
| `commandFromTaskGroupPanelEntry` | file only | function | `src/adapter/input-command-translator/task-group-tree-entrances.ts#commandFromTaskGroupPanelEntry` | -- | function commandFromTaskGroupPanelEntry(entry: string, taskGroupId: string \| null, context: InputContext): TranslatedInput \| null |
| `everyTaskGroupDeleted` | file only | function | `src/adapter/input-command-translator/task-group-tree-entrances.ts#everyTaskGroupDeleted` | -- | function everyTaskGroupDeleted(context: InputContext): TranslatedInput |
| `taskGroupStoodUp` | file only | function | `src/adapter/input-command-translator/task-group-tree-entrances.ts#taskGroupStoodUp` | -- | function taskGroupStoodUp(context: InputContext, parentTaskGroupId: string \| null): TranslatedInput |
| `treeWritesOf` | file only | function | `src/adapter/input-command-translator/task-group-tree-entrances.ts#treeWritesOf` | -- | function treeWritesOf(context: InputContext, event: ShowModeEvent): readonly DocumentCommand[] |
| `commandFromWheel` | file only | function | `src/adapter/input-command-translator/wheel-input.ts#commandFromWheel` | -- | function commandFromWheel( input: WheelInput, context: InputContext, searchWindowBox: ScreenRect \| null = null, |
| `taskGroupTurnedTo` | file only | function | `src/adapter/input-command-translator/wheel-input.ts#taskGroupTurnedTo` | -- | function taskGroupTurnedTo(context: InputContext, dy: number): TaskGroupAnchor |
| `bothAxesZoomAnswer` | file only | function | `src/adapter/input-command-translator/zoom-and-fit.ts#bothAxesZoomAnswer` | -- | function bothAxesZoomAnswer( context: InputContext, factor: number, pointerX: number \| null, pointerY: number \| null, ): TranslatedInput |
| `isPlaceSeatedIn` | file only | function | `src/adapter/input-command-translator/zoom-and-fit.ts#isPlaceSeatedIn` | -- | function isPlaceSeatedIn(context: InputContext): boolean |
| `keyZoomFactor` | file only | function | `src/adapter/input-command-translator/zoom-and-fit.ts#keyZoomFactor` | -- | function keyZoomFactor(context: InputContext, isIn: boolean): number |
| `LaidAtZoom` | file only | interface | `src/adapter/input-command-translator/zoom-and-fit.ts#LaidAtZoom` | -- | interface LaidAtZoom |
| `settingsAtZoom` | file only | function | `src/adapter/input-command-translator/zoom-and-fit.ts#settingsAtZoom` | -- | function settingsAtZoom(settings: DocumentSettings, zoomX: number \| null, zoomY: number \| null): DocumentSettings |
| `statusLineCentered` | file only | function | `src/adapter/input-command-translator/zoom-and-fit.ts#statusLineCentered` | -- | function statusLineCentered(context: InputContext, date: string): readonly DocumentCommand[] |
| `statusLineWrites` | file only | function | `src/adapter/input-command-translator/zoom-and-fit.ts#statusLineWrites` | -- | function statusLineWrites(context: InputContext): readonly DocumentCommand[] |
| `storedZoomOf` | file only | function | `src/adapter/input-command-translator/zoom-and-fit.ts#storedZoomOf` | -- | function storedZoomOf(settings: DocumentSettings): { readonly x: number; readonly y: number } |
| `TaskGroupAnchor` | file only | type | `src/adapter/input-command-translator/zoom-and-fit.ts#TaskGroupAnchor` | -- | type TaskGroupAnchor = Pick<ScrollAnchor, 'scrollTaskGroupId' \| 'scrollTaskGroupFraction'> |
| `taskGroupPointIn` | file only | function | `src/adapter/input-command-translator/zoom-and-fit.ts#taskGroupPointIn` | -- | function taskGroupPointIn( taskGroups: readonly TaskGroupPlacement[], anchor: TaskGroupAnchor, ): number \| null |
| `topEdgeIn` | file only | function | `src/adapter/input-command-translator/zoom-and-fit.ts#topEdgeIn` | -- | function topEdgeIn( taskGroups: readonly TaskGroupPlacement[], anchor: TaskGroupAnchor, ): number \| null |
| `unstoredZoomWrites` | file only | function | `src/adapter/input-command-translator/zoom-and-fit.ts#unstoredZoomWrites` | -- | function unstoredZoomWrites(context: InputContext): readonly DocumentCommand[] |
| `verticalZoomAnswer` | file only | function | `src/adapter/input-command-translator/zoom-and-fit.ts#verticalZoomAnswer` | -- | function verticalZoomAnswer( context: InputContext, factor: number, pointerX: number \| null, pointerY: number \| null, ): TranslatedInput |
| `VerticalZoomPlace` | file only | interface | `src/adapter/input-command-translator/zoom-and-fit.ts#VerticalZoomPlace` | -- | interface VerticalZoomPlace |
| `verticalZoomSetOf` | file only | function | `src/adapter/input-command-translator/zoom-and-fit.ts#verticalZoomSetOf` | -- | function verticalZoomSetOf(zoomX: number, to: VerticalZoomPlace): readonly DocumentCommand[] |
| `WheelZoomNotchesAnswer` | file only | interface | `src/adapter/input-command-translator/zoom-and-fit.ts#WheelZoomNotchesAnswer` | -- | interface WheelZoomNotchesAnswer |
| `ZoomEntranceEnds` | file only | interface | `src/adapter/input-command-translator/zoom-and-fit.ts#ZoomEntranceEnds` | -- | interface ZoomEntranceEnds |
| `ZoomOnScreen` | file only | interface | `src/adapter/input-command-translator/zoom-and-fit.ts#ZoomOnScreen` | -- | interface ZoomOnScreen |
| `zoomOnScreen` | file only | function | `src/adapter/input-command-translator/zoom-and-fit.ts#zoomOnScreen` | -- | function zoomOnScreen(context: InputContext): ZoomOnScreen |
| `zoomSetOf` | file only | function | `src/adapter/input-command-translator/zoom-and-fit.ts#zoomSetOf` | -- | function zoomSetOf(zoomX: number, zoomY: number): readonly DocumentCommand[] |
| `zoomTimes` | file only | function | `src/adapter/input-command-translator/zoom-and-fit.ts#zoomTimes` | -- | function zoomTimes(context: InputContext, factor: number, axis: 'x' \| 'y'): number |
| `zoomWrites` | file only | function | `src/adapter/input-command-translator/zoom-and-fit.ts#zoomWrites` | -- | function zoomWrites(...asked: Parameters<typeof zoomWritesLaid>): readonly DocumentCommand[] |
| `zoomXCeiling` | file only | function | `src/adapter/input-command-translator/zoom-and-fit.ts#zoomXCeiling` | -- | function zoomXCeiling(context: InputContext, isTimeOfDayVisible: boolean): number \| null |

## SvgRenderer (PI-19, `src/adapter/svg-renderer/svg-renderer.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `achromatic` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#achromatic` | PI-19 | 色を、明度を保ったまま無彩色にした色。 |
| `actualOfCustom` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#actualOfCustom` | -- | function actualOfCustom(hex: string, isDarkTheme: boolean, isMonochrome: boolean): string |
| `bandBaselineYOf` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#bandBaselineYOf` | PI-19 | 帯の箱と字の大きさから、字のベースラインの縦の位置を返す —— 帯の縦の中点から、字の大きさに 表 T-201 の `S-33` を掛けた長さだけ下である。 |
| `baselinePartsOf` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#baselinePartsOf` | -- | function baselinePartsOf(input: Parameters<typeof baselineOutlineParts>[0]): ReturnType<typeof baselineOutlineParts> |
| `BeneathLayer` | entry | interface | `src/adapter/svg-renderer/svg-renderer.ts#BeneathLayer` | -- | interface BeneathLayer<T> |
| `beneathLayersOf` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#beneathLayersOf` | -- | function beneathLayersOf<T>(sources: Readonly<Partial<Record<PictureSource, readonly T[]>>>): readonly BeneathLayer<T>[] |
| `BeneathPicture` | entry | interface | `src/adapter/svg-renderer/beneath-picture-pieces.ts#BeneathPicture` | PI-19 | 型。 |
| `beneathPictureFromSchedule` | entry | function | `src/adapter/svg-renderer/beneath-picture-pieces.ts#beneathPictureFromSchedule` | PI-19 | 下の絵を断片の並び（`BeneathPicture`）で返す（表 T-065 の `IF-1`、`IMPS-2053`・`IMPS-2054`）。 |
| `beneathPictureShiftOf` | entry | function | `src/adapter/svg-renderer/beneath-picture-pieces.ts#beneathPictureShiftOf` | PI-19 | 覚えた下の絵（`BeneathPicture`）を今のフレームの表示位置へ動かす平行移動の量（`PictureShift`）を返す。 |
| `BeneathPointerReading` | entry | interface | `src/adapter/svg-renderer/svg-renderer.ts#BeneathPointerReading` | PI-19 | 型。 |
| `beneathPointerReadingOf` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#beneathPointerReadingOf` | PI-19 | 下の絵（表 T-065 の `IF-1`）が指から読むもの —— ガイドカーソルを描く点・指が中にある実績ダミーのタスク・指が掴み代に載った進捗ステータスマークのタスクを返す。 |
| `boxOfPoints` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#boxOfPoints` | -- | function boxOfPoints(path: Path): ScreenRect \| null |
| `ChosenColor` | entry | type | `src/adapter/svg-renderer/svg-renderer.ts#ChosenColor` | -- | type ChosenColor = (stored: Color \| undefined, form: ColorForm) => string \| null |
| `ColorForm` | entry | type | `src/adapter/svg-renderer/svg-renderer.ts#ColorForm` | -- | type ColorForm = keyof PaletteForms |
| `colorOf` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#colorOf` | PI-19 | 表 T-236 の行 ID と、いまの色の好みから 1 色を返す。 |
| `colorTextOf` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#colorTextOf` | PI-19 | 色を、いま描いている明暗の側の CSS の色の字にする（表 T-017b の `CV-1`・`CV-3`）。 |
| `dataRegionOf` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#dataRegionOf` | -- | function dataRegionOf(schedule: ScheduleData): string |
| `drawnBoundsOf` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#drawnBoundsOf` | -- | function drawnBoundsOf(area: ScreenRect, picture: SchedulePicture, reach: PictureReach = { x: 0, y: 0 }) |
| `DualCursorFollow` | entry | interface | `src/adapter/svg-renderer/svg-renderer.ts#DualCursorFollow` | -- | interface DualCursorFollow |
| `emphasizedWidthOf` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#emphasizedWidthOf` | -- | function emphasizedWidthOf(own: number): number |
| `escaped` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#escaped` | PI-19 | SVG の文字と属性の値に入れる字を逃がす（`&`・`<`・`>`・`"`）。 |
| `figureKey` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#figureKey` | -- | function figureKey(key: string): string |
| `groundClipped` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#groundClipped` | -- | function groundClipped( input: Pick<GridInput, 'area' \| 'settings'>, layers: readonly string[], idPrefix = 'grs-ground-clip-', |
| `GROUP_GRID_LINE_WIDTH_PX` | entry | const | `src/adapter/svg-renderer/svg-renderer.ts#GROUP_GRID_LINE_WIDTH_PX` | PI-19 | `Task Group Grid Lines` の罫の太さ。 |
| `inkOn` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#inkOn` | PI-19 | 色の上に置く字の色（白か黒）を、その色の明度から返す。 |
| `isScheduleColorRow` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#isScheduleColorRow` | PI-19 | 表 T-236 の行 ID が、`colorOf` の答えられる行（日程の図も塗る行）かを返す。 |
| `jumpLandingRingOf` | entry | function | `src/adapter/svg-renderer/schedule-overlays.ts#jumpLandingRingOf` | PI-19 | 飛んだ先の印の囲みの箱と線の太さと角の丸み（表 T-332 の `SJ-10`、`S-555` ・ `S-556` ・ `S-588`）。 |
| `markerGlyphSvg` | entry | function | `src/adapter/svg-renderer/progress-mark-figures.ts#markerGlyphSvg` | PI-19 | 進捗ステータスマークの図形を、字 1 つぶんの正方形の SVG にして返す（`FR-133`、表 T-021・表 T-315）。 |
| `marqueeOverlaySvg` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#marqueeOverlaySvg` | PI-19 | 重ねの絵 —— 範囲選択の矩形（表 T-020 の `ZO-6`）だけを持つ SVG を返し、握っていなければ空の文字列を返す。 |
| `NOT_STORED_DELAY_MARK_SIZES` | entry | const | `src/adapter/svg-renderer/svg-renderer.ts#NOT_STORED_DELAY_MARK_SIZES` | -- | const NOT_STORED_DELAY_MARK_SIZES: |
| `NOT_STORED_DEPENDENCY_SIZES` | entry | const | `src/adapter/svg-renderer/svg-renderer.ts#NOT_STORED_DEPENDENCY_SIZES` | -- | const NOT_STORED_DEPENDENCY_SIZES: |
| `NOT_STORED_DUAL_CURSOR_SIZES` | entry | const | `src/adapter/svg-renderer/svg-renderer.ts#NOT_STORED_DUAL_CURSOR_SIZES` | -- | const NOT_STORED_DUAL_CURSOR_SIZES: |
| `NOT_STORED_JUMP_LANDING_RING_SIZES` | entry | const | `src/adapter/svg-renderer/svg-renderer.ts#NOT_STORED_JUMP_LANDING_RING_SIZES` | -- | const NOT_STORED_JUMP_LANDING_RING_SIZES: |
| `NOT_STORED_NAME_LABEL_WEIGHT` | entry | const | `src/adapter/svg-renderer/svg-renderer.ts#NOT_STORED_NAME_LABEL_WEIGHT` | -- | const NOT_STORED_NAME_LABEL_WEIGHT: |
| `NOT_STORED_RULER_WEEKDAY_SIZES` | entry | const | `src/adapter/svg-renderer/svg-renderer.ts#NOT_STORED_RULER_WEEKDAY_SIZES` | -- | const NOT_STORED_RULER_WEEKDAY_SIZES: |
| `NOT_STORED_SELECTION_SIZES` | entry | const | `src/adapter/svg-renderer/svg-renderer.ts#NOT_STORED_SELECTION_SIZES` | -- | const NOT_STORED_SELECTION_SIZES: |
| `PictureDrawing` | entry | type | `src/adapter/svg-renderer/svg-renderer.ts#PictureDrawing` | -- | type PictureDrawing = ReturnType<typeof pictureDrawingOf> |
| `pictureDrawingOf` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#pictureDrawingOf` | -- | function pictureDrawingOf(inputs: SvgInputs, reach?: PictureReach) |
| `pictureHeadOf` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#pictureHeadOf` | -- | function pictureHeadOf(inputs: SvgInputs, drawn: PictureDrawing): string |
| `pictureId` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#pictureId` | -- | function pictureId(seed: string): string |
| `PicturePiece` | entry | interface | `src/adapter/svg-renderer/beneath-picture-pieces.ts#PicturePiece` | PI-19 | 型。 |
| `PictureShift` | entry | interface | `src/adapter/svg-renderer/beneath-picture-pieces.ts#PictureShift` | PI-19 | 型。 |
| `PictureSource` | entry | type | `src/adapter/svg-renderer/svg-renderer.ts#PictureSource` | -- | type PictureSource = \| 'grid' \| 'fills' \| 'planPinned' \| 'plan' \| 'guidePinned' \| 'guide' \| 'actualPinned' \| 'actual' \| 'baselinePinned' \| 'baseline' \| 'link... |
| `PieceCoordinateSpace` | entry | type | `src/adapter/svg-renderer/beneath-picture-pieces.ts#PieceCoordinateSpace` | PI-19 | 型。 |
| `pointsOf` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#pointsOf` | -- | function pointsOf(path: Path): string |
| `rounded` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#rounded` | PI-19 | 座標を小数 2 桁へ丸めた文字にする（`NS-3`）。 |
| `RulerClockRow` | entry | interface | `src/adapter/svg-renderer/schedule-grid.ts#RulerClockRow` | PI-19 | 型。 |
| `rulerClockRowsOf` | entry | function | `src/adapter/svg-renderer/schedule-grid.ts#rulerClockRowsOf` | PI-19 | 目盛の時計の段（見せる基準の時の段は `TM-5` のときだけ、追加のタイムゾーンの段は時刻を表示しているあいだ）と、各段のタイムゾーンの鍵・上端・高さ・ラベルの基線（`FR-017`、`FR-156`）。 |
| `rulerPlanFor` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#rulerPlanFor` | -- | function rulerPlanFor(inputs: SvgInputs, drawn: PictureDrawing): ReturnType<typeof rulerPlanOf> |
| `SchedulePicture` | entry | type | `src/adapter/svg-renderer/svg-renderer.ts#SchedulePicture` | -- | type SchedulePicture = 'screen' \| 'export' |
| `screenPulledGeometryOf` | entry | function | `src/adapter/svg-renderer/pulled-labels.ts#screenPulledGeometryOf` | PI-19 | 画面の絵の左端と描く範囲で、表示位置へ動かした幾何（`PI-6` の `geometryInView` の答え）の中の寄せたラベル（表 T-444）を `Task Group Lanes` の左端へ寄せた幾何を返す（`FR-109` の 表 T-444 の `IMPS-2034`〜`IMPS-2043`）。 |
| `selectedLineWidth` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#selectedLineWidth` | -- | function selectedLineWidth(own: number, isSelected: boolean): number |
| `selectionFrameSvg` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#selectionFrameSvg` | -- | function selectionFrameSvg(box: ScreenRect, color: string, key: string): string |
| `svgFromSchedule` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#svgFromSchedule` | PI-19 | `FR-080` |
| `SvgInputs` | entry | type | `src/adapter/svg-renderer/svg-renderer.ts#SvgInputs` | -- | type SvgInputs = Parameters<typeof svgFromSchedule> |
| `SvgSurface` | entry | interface | `src/adapter/svg-renderer/svg-surface.ts#SvgSurface` | PI-19 | 表 T-065 |
| `swatchOf` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#swatchOf` | PI-19 | 色の欄の見本の色。 |
| `THEME_HUE_ROSTER` | entry | const | `src/adapter/svg-renderer/svg-renderer.ts#THEME_HUE_ROSTER` | PI-19 | テーマの色相の並び（`S-73`、表 T-305）。 |
| `themeHueDegreesOf` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#themeHueDegreesOf` | PI-19 | `themeHue` を色相の度で読む（`S-73`） |
| `typefaceAttribute` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#typefaceAttribute` | -- | function typefaceAttribute(): string |
| `ViewerValues` | entry | interface | `src/adapter/svg-renderer/schedule-overlays.ts#ViewerValues` | PI-19 | CR-572 |
| `Watermark` | entry | interface | `src/adapter/svg-renderer/svg-renderer.ts#Watermark` | -- | interface Watermark |
| `WATERMARK_MARKS` | entry | const | `src/adapter/svg-renderer/svg-renderer.ts#WATERMARK_MARKS` | -- | const WATERMARK_MARKS: |
| `markerSvg` | file only | function | `src/adapter/svg-renderer/progress-mark-figures.ts#markerSvg` | -- | function markerSvg( marker: MarkerGeometry, themed: (specTableRowId: string) => string, faintness: number, settings: MarkerStrokePx, key: string, ): string |
| `resumeSvg` | file only | function | `src/adapter/svg-renderer/progress-mark-figures.ts#resumeSvg` | -- | function resumeSvg( resume: NonNullable<DrawnGeometry['tasks'][number]['resume']>, ink: string, settings: DrawnSettings, key: string, ): string |
| `placedOfLayout` | file only | function | `src/adapter/svg-renderer/pulled-labels.ts#placedOfLayout` | -- | function placedOfLayout(layout: LayoutInView): ReadonlyMap<number, Placed> |
| `PulledFigures` | file only | interface | `src/adapter/svg-renderer/pulled-labels.ts#PulledFigures` | -- | interface PulledFigures |
| `PulledFiguresInput` | file only | type | `src/adapter/svg-renderer/pulled-labels.ts#PulledFiguresInput` | -- | type PulledFiguresInput = PulledGeometryInput & Pick<TaskFiguresInput, 'settings' \| 'themed'> |
| `pulledFiguresOf` | file only | function | `src/adapter/svg-renderer/pulled-labels.ts#pulledFiguresOf` | -- | function pulledFiguresOf(input: PulledFiguresInput): PulledFigures |
| `PulledGeometryInput` | file only | type | `src/adapter/svg-renderer/pulled-labels.ts#PulledGeometryInput` | -- | type PulledGeometryInput = Pick<TaskFiguresInput, |
| `pulledGeometryOf` | file only | function | `src/adapter/svg-renderer/pulled-labels.ts#pulledGeometryOf` | -- | function pulledGeometryOf(input: PulledGeometryInput): DrawnGeometry |
| `PulledLabel` | file only | interface | `src/adapter/svg-renderer/pulled-labels.ts#PulledLabel` | -- | interface PulledLabel |
| `pulledLabelOf` | file only | function | `src/adapter/svg-renderer/pulled-labels.ts#pulledLabelOf` | -- | function pulledLabelOf(pull: LabelPull, edge: number): PulledLabel \| null |
| `bandWidthOf` | file only | function | `src/adapter/svg-renderer/schedule-grid.ts#bandWidthOf` | -- | function bandWidthOf(input: Pick<GridInput, 'area' \| 'settings'>): number |
| `dateGridParts` | file only | function | `src/adapter/svg-renderer/schedule-grid.ts#dateGridParts` | -- | function dateGridParts(input: GridInput): readonly string[] |
| `GridInput` | file only | interface | `src/adapter/svg-renderer/schedule-grid.ts#GridInput` | -- | interface GridInput |
| `GridParts` | file only | interface | `src/adapter/svg-renderer/schedule-grid.ts#GridParts` | -- | interface GridParts |
| `gridParts` | file only | function | `src/adapter/svg-renderer/schedule-grid.ts#gridParts` | -- | function gridParts(input: GridInput): GridParts |
| `lanesCutGridParts` | file only | function | `src/adapter/svg-renderer/schedule-grid.ts#lanesCutGridParts` | -- | function lanesCutGridParts(input: GridInput): GridParts |
| `PictureReach` | file only | interface | `src/adapter/svg-renderer/schedule-grid.ts#PictureReach` | -- | interface PictureReach |
| `RulerMark` | file only | interface | `src/adapter/svg-renderer/schedule-grid.ts#RulerMark` | -- | interface RulerMark |
| `rulerMarksShownAt` | file only | function | `src/adapter/svg-renderer/schedule-grid.ts#rulerMarksShownAt` | -- | function rulerMarksShownAt(plan: RulerPlan, shiftX: number): readonly ShownRulerMark[] |
| `RulerPlan` | file only | interface | `src/adapter/svg-renderer/schedule-grid.ts#RulerPlan` | -- | interface RulerPlan |
| `rulerPlanOf` | file only | function | `src/adapter/svg-renderer/schedule-grid.ts#rulerPlanOf` | -- | function rulerPlanOf( layout: LayoutInView, settings: DrawnSettings, band: ScreenRect, weekStart: number, ground: string, ink: string, rule: string, weekdayW... |
| `rulerSvg` | file only | function | `src/adapter/svg-renderer/schedule-grid.ts#rulerSvg` | -- | function rulerSvg(...inputs: Parameters<typeof rulerPlanOf>): readonly string[] |
| `ShownRulerMark` | file only | interface | `src/adapter/svg-renderer/schedule-grid.ts#ShownRulerMark` | -- | interface ShownRulerMark |
| `DefsAndLayer` | file only | interface | `src/adapter/svg-renderer/schedule-overlays.ts#DefsAndLayer` | -- | interface DefsAndLayer { readonly defsParts: readonly string[]; readonly layerParts: readonly string[] } // Spec: ZO-12 /** @purity pure */ function watermar... |
| `guideCursorPointOf` | file only | function | `src/adapter/svg-renderer/schedule-overlays.ts#guideCursorPointOf` | -- | function guideCursorPointOf( regions: ScreenRegions, guideCursorMode: ViewerValues['guideCursorMode'], pointer: Point \| null, ): Point \| null |
| `JumpLandingRing` | file only | interface | `src/adapter/svg-renderer/schedule-overlays.ts#JumpLandingRing` | -- | interface JumpLandingRing |
| `jumpLandingRingParts` | file only | function | `src/adapter/svg-renderer/schedule-overlays.ts#jumpLandingRingParts` | -- | function jumpLandingRingParts( viewer: ViewerValues, input: RingInput & Pick<OverlaysInput, 'isOperationStateDrawn'>, ): { readonly pinned: readonly string[]... |
| `OverlayParts` | file only | interface | `src/adapter/svg-renderer/schedule-overlays.ts#OverlayParts` | -- | interface OverlayParts |
| `overlayParts` | file only | function | `src/adapter/svg-renderer/schedule-overlays.ts#overlayParts` | -- | function overlayParts(input: OverlaysInput): OverlayParts |
| `OverlaysInput` | file only | interface | `src/adapter/svg-renderer/schedule-overlays.ts#OverlaysInput` | -- | interface OverlaysInput |
| `parentTaskParts` | file only | function | `src/adapter/svg-renderer/schedule-overlays.ts#parentTaskParts` | -- | function parentTaskParts( geometry: DrawnGeometry, settings: DrawnSettings, themed: (specTableRowId: string) => string, isOperationStateDrawn: boolean, ): re... |
| `tentativeAndWatermarkOf` | file only | function | `src/adapter/svg-renderer/schedule-overlays.ts#tentativeAndWatermarkOf` | -- | function tentativeAndWatermarkOf(inputs: SvgInputs, drawn: PictureDrawing): { readonly tentative: DefsAndLayer; readonly watermark: DefsAndLayer } |
| `watermarkSvg` | file only | function | `src/adapter/svg-renderer/schedule-overlays.ts#watermarkSvg` | -- | function watermarkSvg( area: ScreenRect, pictureWidth: number, mark: Watermark, ink: string, clipId: string, isDarkTheme: boolean, ): string |
| `barBoxOf` | file only | function | `src/adapter/svg-renderer/schedule-task-figures.ts#barBoxOf` | -- | function barBoxOf(placed: Placed): ScreenRect |
| `BaselineOutlineParts` | file only | interface | `src/adapter/svg-renderer/schedule-task-figures.ts#BaselineOutlineParts` | -- | interface BaselineOutlineParts |
| `baselineOutlineParts` | file only | function | `src/adapter/svg-renderer/schedule-task-figures.ts#baselineOutlineParts` | -- | function baselineOutlineParts(input: TaskFiguresInput, dash: readonly [number, number]): BaselineOutlineParts |
| `dependencyArrowSvg` | file only | function | `src/adapter/svg-renderer/schedule-task-figures.ts#dependencyArrowSvg` | -- | function dependencyArrowSvg( id: string, settings: Pick<DrawnSettings, 'dependencyArrowLengthPx' \| 'dependencyArrowWidthPx'>, color: string, ): string |
| `DependencyLinkParts` | file only | interface | `src/adapter/svg-renderer/schedule-task-figures.ts#DependencyLinkParts` | -- | interface DependencyLinkParts |
| `dependencyLinkParts` | file only | function | `src/adapter/svg-renderer/schedule-task-figures.ts#dependencyLinkParts` | -- | function dependencyLinkParts(input: DependencyLinksInput): DependencyLinkParts |
| `DependencyLinksInput` | file only | interface | `src/adapter/svg-renderer/schedule-task-figures.ts#DependencyLinksInput` | -- | interface DependencyLinksInput |
| `endedTasksOf` | file only | function | `src/adapter/svg-renderer/schedule-task-figures.ts#endedTasksOf` | -- | function endedTasksOf(input: TaskFiguresInput): ReadonlySet<number> |
| `HaloCut` | file only | interface | `src/adapter/svg-renderer/schedule-task-figures.ts#HaloCut` | -- | interface HaloCut |
| `isCulled` | file only | function | `src/adapter/svg-renderer/schedule-task-figures.ts#isCulled` | -- | function isCulled(box: ScreenRect \| null, input: Pick<TaskFiguresInput, 'isOffScreenSkipped' \| 'drawnFrom' \| 'drawnTo' \| 'drawnLeftOf' \| 'drawnRightOf'>): bo... |
| `landingLinkOf` | file only | function | `src/adapter/svg-renderer/schedule-task-figures.ts#landingLinkOf` | -- | function landingLinkOf(viewer: ViewerValues): string \| null |
| `linkKeyOf` | file only | function | `src/adapter/svg-renderer/schedule-task-figures.ts#linkKeyOf` | -- | function linkKeyOf(link: { readonly predecessorUid: number; readonly successorUid: number }): string |
| `MarkerStrokePx` | file only | type | `src/adapter/svg-renderer/schedule-task-figures.ts#MarkerStrokePx` | -- | type MarkerStrokePx = Pick<DrawnSettings, 'markerStrokePx'> |
| `pointerOnDummyTaskUidOf` | file only | function | `src/adapter/svg-renderer/schedule-task-figures.ts#pointerOnDummyTaskUidOf` | -- | function pointerOnDummyTaskUidOf(hovered: Hit \| null): number \| null |
| `pointerOnMarkerTaskUidOf` | file only | function | `src/adapter/svg-renderer/schedule-task-figures.ts#pointerOnMarkerTaskUidOf` | -- | function pointerOnMarkerTaskUidOf(hovered: Hit \| null): number \| null |
| `TaskFigureParts` | file only | interface | `src/adapter/svg-renderer/schedule-task-figures.ts#TaskFigureParts` | -- | interface TaskFigureParts |
| `taskFigureParts` | file only | function | `src/adapter/svg-renderer/schedule-task-figures.ts#taskFigureParts` | -- | function taskFigureParts(input: TaskFiguresInput): TaskFigureParts |
| `TaskFiguresInput` | file only | interface | `src/adapter/svg-renderer/schedule-task-figures.ts#TaskFiguresInput` | -- | interface TaskFiguresInput |

## DocumentCodec (PI-20, `src/adapter/document-codec/document-codec.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `AppShell` | entry | interface | `src/adapter/document-codec/app-shell-source.ts#AppShell` | -- | interface AppShell |
| `AppShellReading` | entry | type | `src/adapter/document-codec/app-shell-source.ts#AppShellReading` | -- | type AppShellReading = \| { readonly ok: true; readonly appShell: AppShell } \| { readonly ok: false; readonly what: string } export interface AppShellSource |
| `AppShellSource` | entry | interface | `src/adapter/document-codec/app-shell-source.ts#AppShellSource` | PI-20 | 表 T-065 |
| `BrokenIntake` | entry | interface | `src/adapter/document-codec/opened-file-decoding.ts#BrokenIntake` | PI-20 | 型。 |
| `commandShapeFaults` | entry | function | `src/adapter/document-codec/grs-json-schema.ts#commandShapeFaults` | PI-20 | `pure`。 |
| `decodedDocument` | entry | function | `src/adapter/document-codec/opened-file-decoding.ts#decodedDocument` | PI-20 | `pure`。 |
| `DecodedIntake` | entry | interface | `src/adapter/document-codec/opened-file-decoding.ts#DecodedIntake` | PI-20 | 型。 |
| `documentFromEmbeddedHtml` | entry | function | `src/adapter/document-codec/embedded-html-codec.ts#documentFromEmbeddedHtml` | PI-20 | `pure`。 |
| `documentFromJson` | entry | function | `src/adapter/document-codec/json-codec.ts#documentFromJson` | PI-20 | function documentFromJson( text: string, greatestKnownSchemaVersion?: string, ): JsonDecoding |
| `documentFromMspdi` | entry | function | `src/adapter/document-codec/mspdi-codec.ts#documentFromMspdi` | PI-20 | function documentFromMspdi(text: string, current: Document): MspdiDecoding |
| `EmbeddedHtmlExport` | entry | type | `src/adapter/document-codec/embedded-html-codec.ts#EmbeddedHtmlExport` | -- | type EmbeddedHtmlExport = \| { readonly ok: true; readonly html: string } \| { readonly ok: false; readonly fault: EmbeddedHtmlFault } export type EmbeddedHtml... |
| `EmbeddedHtmlFault` | entry | interface | `src/adapter/document-codec/embedded-html-codec.ts#EmbeddedHtmlFault` | -- | interface EmbeddedHtmlFault |
| `EmbeddedHtmlFaultReason` | entry | type | `src/adapter/document-codec/embedded-html-codec.ts#EmbeddedHtmlFaultReason` | -- | type EmbeddedHtmlFaultReason = \| 'appShellUnavailable' \| 'unusableElementId' \| 'moreThanOneEntry' export interface EmbeddedHtmlFault |
| `EmbeddedHtmlReading` | entry | type | `src/adapter/document-codec/embedded-html-codec.ts#EmbeddedHtmlReading` | -- | type EmbeddedHtmlReading = \| JsonDecoding \| { readonly ok: false; readonly reason: 'entryCountNotOne'; readonly entryCount: number } const CONTAINER_TYPE = '... |
| `ExchangeFormat` | entry | type | `src/adapter/document-codec/document-codec.ts#ExchangeFormat` | PI-20 | 型。 |
| `ExportedText` | entry | interface | `src/adapter/document-codec/saved-file-encoding.ts#ExportedText` | PI-20 | 型。 |
| `exportedText` | entry | function | `src/adapter/document-codec/saved-file-encoding.ts#exportedText` | PI-20 | `pure`。 |
| `exportEmbeddedHtml` | entry | function | `src/adapter/document-codec/embedded-html-codec.ts#exportEmbeddedHtml` | PI-20 | `semi-pure-mutable`。 |
| `extensionOfFormat` | entry | function | `src/adapter/document-codec/document-codec.ts#extensionOfFormat` | PI-20 | 表 T-024 の行 ID から、その形式の拡張子を答える。 |
| `FileRuleFault` | entry | interface | `src/adapter/document-codec/grs-json-file-shape.ts#FileRuleFault` | -- | interface FileRuleFault |
| `formatFromFile` | entry | function | `src/adapter/document-codec/document-codec.ts#formatFromFile` | PI-20 | どちらの形式として読むかを答える。 |
| `FormatMismatch` | entry | type | `src/adapter/document-codec/document-codec.ts#FormatMismatch` | PI-20 | 型。 |
| `FormatReading` | entry | type | `src/adapter/document-codec/document-codec.ts#FormatReading` | -- | type FormatReading = \| { readonly ok: true; readonly format: ExchangeFormat } \| |
| `FormatVersionReading` | entry | type | `src/adapter/document-codec/json-codec.ts#FormatVersionReading` | -- | type FormatVersionReading = 'notCompared' \| 'known' \| 'newerThanKnown' |
| `GrsJsonDocument` | entry | type | `src/adapter/document-codec/grs-json-file-shape.ts#GrsJsonDocument` | PI-20 | 型。 |
| `grsJsonDocumentOf` | entry | function | `src/adapter/document-codec/json-codec.ts#grsJsonDocumentOf` | PI-20 | `pure`。 |
| `JsonDecoding` | entry | type | `src/adapter/document-codec/json-codec.ts#JsonDecoding` | -- | type JsonDecoding = \| |
| `JsonFault` | entry | interface | `src/adapter/document-codec/grs-json-schema.ts#JsonFault` | -- | interface JsonFault |
| `jsonFromDocument` | entry | function | `src/adapter/document-codec/json-codec.ts#jsonFromDocument` | PI-20 | function jsonFromDocument(document: Document, versions?: WrittenVersions): string |
| `JsonRefusalReason` | entry | type | `src/adapter/document-codec/json-codec.ts#JsonRefusalReason` | -- | type JsonRefusalReason = 'RS-25' \| 'RS-64' \| 'RS-91' \| 'RS-120' |
| `MspdiDecoding` | entry | type | `src/adapter/document-codec/mspdi-codec.ts#MspdiDecoding` | -- | type MspdiDecoding = \| (MspdiExclusions & |
| `MspdiEncoding` | entry | interface | `src/adapter/document-codec/mspdi-codec.ts#MspdiEncoding` | -- | interface MspdiEncoding |
| `MspdiFault` | entry | interface | `src/adapter/document-codec/mspdi-xml.ts#MspdiFault` | -- | interface MspdiFault |
| `mspdiFromDocument` | entry | function | `src/adapter/document-codec/mspdi-codec.ts#mspdiFromDocument` | PI-20 | function mspdiFromDocument(document: Document, lastSaved: string): MspdiEncoding |
| `MspdiNotice` | entry | interface | `src/adapter/document-codec/mspdi-codec.ts#MspdiNotice` | -- | interface MspdiNotice |
| `oldestReadableGrsJsonVersionOf` | entry | function | `src/adapter/document-codec/json-codec.ts#oldestReadableGrsJsonVersionOf` | PI-20 | `pure`。 |
| `projectIdentityFromText` | entry | function | `src/adapter/document-codec/saved-file-encoding.ts#projectIdentityFromText` | PI-20 | `pure`。 |
| `RefusedIntake` | entry | interface | `src/adapter/document-codec/opened-file-decoding.ts#RefusedIntake` | PI-20 | 型。 |
| `savedDocumentText` | entry | function | `src/adapter/document-codec/saved-file-encoding.ts#savedDocumentText` | PI-20 | `pure`。 |
| `startupChoiceAsRead` | entry | function | `src/adapter/document-codec/opened-file-decoding.ts#startupChoiceAsRead` | PI-20 | `pure`。 |
| `UnreadableFile` | entry | interface | `src/adapter/document-codec/opened-file-decoding.ts#UnreadableFile` | PI-20 | 型。 |
| `UnusableMspdiValue` | entry | interface | `src/adapter/document-codec/mspdi-xml.ts#UnusableMspdiValue` | PI-20 | 型。 |
| `WriteMoment` | entry | interface | `src/adapter/document-codec/saved-file-encoding.ts#WriteMoment` | PI-20 | 型。 |
| `WrittenVersions` | entry | interface | `src/adapter/document-codec/json-codec.ts#WrittenVersions` | PI-20 | 型。 |
| `writtenVersions` | entry | function | `src/adapter/document-codec/saved-file-encoding.ts#writtenVersions` | PI-20 | `pure`。 |
| `delayDiagnosisOfSettings` | file only | function | `src/adapter/document-codec/grs-json-delay-diagnosis-settings.ts#delayDiagnosisOfSettings` | -- | function delayDiagnosisOfSettings(settings: DocumentSettings \| undefined): Pick<FileScheduleData, 'delayDiagnosisSettings'> |
| `settingsWithDelayDiagnosis` | file only | function | `src/adapter/document-codec/grs-json-delay-diagnosis-settings.ts#settingsWithDelayDiagnosis` | -- | function settingsWithDelayDiagnosis( settings: DocumentSettings \| undefined, delayDiagnosisSettings: FileScheduleData['delayDiagnosisSettings'], ): DocumentS... |
| `FileDocumentSettings` | file only | type | `src/adapter/document-codec/grs-json-file-shape.ts#FileDocumentSettings` | -- | type FileDocumentSettings = Omit<DocumentSettings, 'delayDiagnosisSettings'> & |
| `FileRule` | file only | type | `src/adapter/document-codec/grs-json-file-shape.ts#FileRule` | -- | type FileRule = 'IV-5' \| 'IV-26' \| 'IV-27' \| 'IV-28' |
| `FileScheduleData` | file only | type | `src/adapter/document-codec/grs-json-file-shape.ts#FileScheduleData` | -- | type FileScheduleData = Omit<ScheduleData, 'tasks' \| 'taskGroups'> & |
| `FileTask` | file only | type | `src/adapter/document-codec/grs-json-file-shape.ts#FileTask` | -- | type FileTask = Omit<Task, 'siblingIndex'> |
| `FileTaskGroup` | file only | type | `src/adapter/document-codec/grs-json-file-shape.ts#FileTaskGroup` | -- | type FileTaskGroup = Omit<TaskGroup, 'parentTaskGroupId' \| 'siblingIndex' \| 'minHeightPx' \| 'showMode'> |
| `MEMORY_ONLY_KEYS` | file only | const | `src/adapter/document-codec/grs-json-file-shape.ts#MEMORY_ONLY_KEYS` | -- | const MEMORY_ONLY_KEYS = |
| `TaskGroupDisplaySettings` | file only | interface | `src/adapter/document-codec/grs-json-file-shape.ts#TaskGroupDisplaySettings` | -- | interface TaskGroupDisplaySettings |
| `TaskGroupTreeNode` | file only | interface | `src/adapter/document-codec/grs-json-file-shape.ts#TaskGroupTreeNode` | -- | interface TaskGroupTreeNode |
| `withoutKeys` | file only | function | `src/adapter/document-codec/grs-json-file-shape.ts#withoutKeys` | -- | function withoutKeys<T extends object, K extends keyof T & string>(row: T, keys: readonly K[]): Omit<T, K> |
| `collectSchemaFaults` | file only | function | `src/adapter/document-codec/grs-json-schema.ts#collectSchemaFaults` | -- | function collectSchemaFaults(value: unknown, out: JsonFault[]): void |
| `ColumnKind` | file only | type | `src/adapter/document-codec/grs-json-schema.ts#ColumnKind` | -- | type ColumnKind = 'boolean' \| 'integer' \| 'number' \| 'string' |
| `columnKindOf` | file only | function | `src/adapter/document-codec/grs-json-schema.ts#columnKindOf` | -- | function columnKindOf(definition: string, column: string): ColumnKind \| null |
| `inSchemaOrder` | file only | function | `src/adapter/document-codec/grs-json-schema.ts#inSchemaOrder` | -- | function inSchemaOrder(document: unknown): unknown |
| `isColumnValue` | file only | function | `src/adapter/document-codec/grs-json-schema.ts#isColumnValue` | -- | function isColumnValue(definition: string, column: string, value: unknown): boolean |
| `isMissingKeyFault` | file only | function | `src/adapter/document-codec/grs-json-schema.ts#isMissingKeyFault` | -- | function isMissingKeyFault(one: JsonFault): boolean |
| `isOverLongFault` | file only | function | `src/adapter/document-codec/grs-json-schema.ts#isOverLongFault` | -- | function isOverLongFault(one: JsonFault): boolean |
| `isTimeText` | file only | function | `src/adapter/document-codec/grs-json-schema.ts#isTimeText` | -- | function isTimeText(text: string): boolean |
| `isUnknownKeyFault` | file only | function | `src/adapter/document-codec/grs-json-schema.ts#isUnknownKeyFault` | -- | function isUnknownKeyFault(one: JsonFault): boolean |
| `jsonFault` | file only | function | `src/adapter/document-codec/grs-json-schema.ts#jsonFault` | -- | function jsonFault(at: string, what: string): JsonFault |
| `displaySettingsOf` | file only | function | `src/adapter/document-codec/grs-json-task-group-display-settings.ts#displaySettingsOf` | -- | function displaySettingsOf(inTreeOrder: readonly TaskGroup[]): readonly TaskGroupDisplaySettings[] |
| `isNameOfOneRow` | file only | function | `src/adapter/document-codec/grs-json-task-group-display-settings.ts#isNameOfOneRow` | -- | function isNameOfOneRow(segments: readonly string[]): boolean |
| `isSettingOfOneRow` | file only | function | `src/adapter/document-codec/grs-json-task-group-display-settings.ts#isSettingOfOneRow` | -- | function isSettingOfOneRow(segments: readonly string[]): boolean |
| `taskGroupsWithDisplaySettings` | file only | function | `src/adapter/document-codec/grs-json-task-group-display-settings.ts#taskGroupsWithDisplaySettings` | -- | function taskGroupsWithDisplaySettings( taskGroups: readonly TaskGroup[], settings: readonly TaskGroupDisplaySettings[] \| undefined, ): { readonly taskGroups... |
| `missingTreeFaultsOf` | file only | function | `src/adapter/document-codec/grs-json-task-group-tree.ts#missingTreeFaultsOf` | -- | function missingTreeFaultsOf(parsed: unknown): readonly FileRuleFault[] |
| `taskGroupsInTreeOrder` | file only | function | `src/adapter/document-codec/grs-json-task-group-tree.ts#taskGroupsInTreeOrder` | -- | function taskGroupsInTreeOrder(taskGroups: readonly TaskGroup[]): readonly TaskGroup[] |
| `taskGroupsPlacedByTree` | file only | function | `src/adapter/document-codec/grs-json-task-group-tree.ts#taskGroupsPlacedByTree` | -- | function taskGroupsPlacedByTree( taskGroups: readonly FileTaskGroup[], tree: readonly TaskGroupTreeNode[] \| undefined, ): { readonly taskGroups: readonly Tas... |
| `tasksPlacedByOrder` | file only | function | `src/adapter/document-codec/grs-json-task-group-tree.ts#tasksPlacedByOrder` | -- | function tasksPlacedByOrder(tasks: readonly FileTask[]): readonly Task[] |
| `tasksWritten` | file only | function | `src/adapter/document-codec/grs-json-task-group-tree.ts#tasksWritten` | -- | function tasksWritten(tasks: readonly Task[]): readonly FileTask[] |
| `treeDepthFaultsOf` | file only | function | `src/adapter/document-codec/grs-json-task-group-tree.ts#treeDepthFaultsOf` | -- | function treeDepthFaultsOf(parsed: unknown): readonly FileRuleFault[] |
| `treeOfTaskGroups` | file only | function | `src/adapter/document-codec/grs-json-task-group-tree.ts#treeOfTaskGroups` | -- | function treeOfTaskGroups(inTreeOrder: readonly TaskGroup[]): readonly TaskGroupTreeNode[] |
| `BrokenSpotsRepair` | file only | interface | `src/adapter/document-codec/json-codec.ts#BrokenSpotsRepair` | -- | interface BrokenSpotsRepair |
| `comparedGrsJsonVersions` | file only | function | `src/adapter/document-codec/json-codec.ts#comparedGrsJsonVersions` | -- | function comparedGrsJsonVersions(left: GrsJsonVersionParts, right: GrsJsonVersionParts): number |
| `FileRuleRefusal` | file only | interface | `src/adapter/document-codec/json-codec.ts#FileRuleRefusal` | -- | interface FileRuleRefusal |
| `GrsJsonVersionParts` | file only | interface | `src/adapter/document-codec/json-codec.ts#GrsJsonVersionParts` | -- | interface GrsJsonVersionParts |
| `grsJsonVersionPartsOf` | file only | function | `src/adapter/document-codec/json-codec.ts#grsJsonVersionPartsOf` | -- | function grsJsonVersionPartsOf(version: unknown): GrsJsonVersionParts \| null |
| `OverLongText` | file only | interface | `src/adapter/document-codec/json-codec.ts#OverLongText` | -- | interface OverLongText |
| `UnmatchedProgressStates` | file only | interface | `src/adapter/document-codec/json-codec.ts#UnmatchedProgressStates` | -- | interface UnmatchedProgressStates |
| `calendarsFromRoot` | file only | function | `src/adapter/document-codec/mspdi-calendars.ts#calendarsFromRoot` | -- | function calendarsFromRoot(root: XmlElement): RowsReading<Calendar> |
| `exceptionDaysWithUnreadTimes` | file only | function | `src/adapter/document-codec/mspdi-calendars.ts#exceptionDaysWithUnreadTimes` | -- | function exceptionDaysWithUnreadTimes(scheduleData: ScheduleData): readonly ExceptionDayWithUnreadTimes[] |
| `ExceptionDayWithUnreadTimes` | file only | interface | `src/adapter/document-codec/mspdi-calendars.ts#ExceptionDayWithUnreadTimes` | -- | interface ExceptionDayWithUnreadTimes |
| `scheduleWithExportCalendar` | file only | function | `src/adapter/document-codec/mspdi-calendars.ts#scheduleWithExportCalendar` | -- | function scheduleWithExportCalendar(scheduleData: ScheduleData): ScheduleData |
| `writtenCalendars` | file only | function | `src/adapter/document-codec/mspdi-calendars.ts#writtenCalendars` | -- | function writtenCalendars(scheduleData: ScheduleData): WrittenElements |
| `GRS_NOTE_KEYS` | file only | const | `src/adapter/document-codec/mspdi-child-placement.ts#GRS_NOTE_KEYS` | -- | const GRS_NOTE_KEYS = |
| `HeldValues` | file only | type | `src/adapter/document-codec/mspdi-child-placement.ts#HeldValues` | -- | type HeldValues = Readonly<Record<string, MspdiValue>> |
| `holdsPj15Only` | file only | function | `src/adapter/document-codec/mspdi-child-placement.ts#holdsPj15Only` | -- | function holdsPj15Only(held: HeldValues, path: string): boolean |
| `isGrsNoteKey` | file only | function | `src/adapter/document-codec/mspdi-child-placement.ts#isGrsNoteKey` | -- | function isGrsNoteKey(name: string): boolean |
| `isHeldValues` | file only | function | `src/adapter/document-codec/mspdi-child-placement.ts#isHeldValues` | -- | function isHeldValues(value: MspdiValue \| undefined): value is HeldValues |
| `isXmlElementName` | file only | function | `src/adapter/document-codec/mspdi-child-placement.ts#isXmlElementName` | -- | function isXmlElementName(name: string): boolean |
| `mspdiElementOf` | file only | function | `src/adapter/document-codec/mspdi-child-placement.ts#mspdiElementOf` | -- | function mspdiElementOf(element: XmlElement, path: string): MspdiElement \| undefined |
| `PARENT_ORDERS` | file only | const | `src/adapter/document-codec/mspdi-child-placement.ts#PARENT_ORDERS` | -- | const PARENT_ORDERS: ReadonlyMap<string, ParentOrder> = new Map( |
| `ParentPath` | file only | type | `src/adapter/document-codec/mspdi-child-placement.ts#ParentPath` | -- | type ParentPath = keyof typeof childOrder.parents |
| `passthroughOf` | file only | function | `src/adapter/document-codec/mspdi-child-placement.ts#passthroughOf` | -- | function passthroughOf(element: XmlElement, path: string, consumed: readonly string[]): Passthrough \| undefined |
| `PlacedChild` | file only | interface | `src/adapter/document-codec/mspdi-child-placement.ts#PlacedChild` | -- | interface PlacedChild |
| `projectPassthroughOf` | file only | function | `src/adapter/document-codec/mspdi-child-placement.ts#projectPassthroughOf` | -- | function projectPassthroughOf(root: XmlElement, consumed: readonly string[]): Passthrough \| undefined |
| `unwritableKeysOf` | file only | function | `src/adapter/document-codec/mspdi-child-placement.ts#unwritableKeysOf` | -- | function unwritableKeysOf(held: HeldValues, path: string): readonly string[] |
| `writtenChildren` | file only | function | `src/adapter/document-codec/mspdi-child-placement.ts#writtenChildren` | -- | function writtenChildren( path: string, named: readonly PlacedChild[], passthrough: Passthrough \| undefined, ): readonly XmlElement[] |
| `WrittenLists` | file only | interface | `src/adapter/document-codec/mspdi-child-placement.ts#WrittenLists` | -- | interface WrittenLists |
| `writtenLists` | file only | function | `src/adapter/document-codec/mspdi-child-placement.ts#writtenLists` | -- | function writtenLists( lists: readonly (readonly [string, readonly XmlElement[]])[], carried: Passthrough \| undefined, ): WrittenLists |
| `writtenMspdiElement` | file only | function | `src/adapter/document-codec/mspdi-child-placement.ts#writtenMspdiElement` | -- | function writtenMspdiElement(name: string, element: MspdiElement, path: string): XmlElement |
| `absentLeaf` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#absentLeaf` | -- | function absentLeaf(passthrough: Passthrough \| undefined, name: string, text: string): PlacedChild[] |
| `booleanOf` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#booleanOf` | -- | function booleanOf(raw: string): boolean \| null |
| `BYTE_ORDER_MARK` | file only | const | `src/adapter/document-codec/mspdi-codec.ts#BYTE_ORDER_MARK` | -- | const BYTE_ORDER_MARK = '\uFEFF' |
| `CALENDAR_COLUMNS` | file only | const | `src/adapter/document-codec/mspdi-codec.ts#CALENDAR_COLUMNS` | -- | const CALENDAR_COLUMNS: ColumnPairs = [ |
| `carriedIntegerOf` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#carriedIntegerOf` | -- | function carriedIntegerOf(element: MspdiElement, name: string): number \| null |
| `carriedReading` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#carriedReading` | -- | function carriedReading(element: XmlElement, entity: string): RowReading<never> |
| `carriedRowsOf` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#carriedRowsOf` | -- | function carriedRowsOf( rows: readonly ({ readonly mspdiElement: MspdiElement } & Readonly<Record<string, unknown>>)[] \| undefined, precedingKey: string, ): ... |
| `childOf` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#childOf` | -- | function childOf(element: XmlElement, name: string): XmlElement \| null |
| `collection` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#collection` | -- | function collection(name: string, rows: readonly XmlElement[]): PlacedChild |
| `ColumnPairs` | file only | type | `src/adapter/document-codec/mspdi-codec.ts#ColumnPairs` | -- | type ColumnPairs = readonly (readonly [column: string, element: string])[] |
| `ColumnsReading` | file only | interface | `src/adapter/document-codec/mspdi-codec.ts#ColumnsReading` | -- | interface ColumnsReading |
| `ENDS_BY_FINISH_DATE` | file only | const | `src/adapter/document-codec/mspdi-codec.ts#ENDS_BY_FINISH_DATE` | -- | const ENDS_BY_FINISH_DATE = 0 |
| `EXCEPTION_COLUMNS` | file only | const | `src/adapter/document-codec/mspdi-codec.ts#EXCEPTION_COLUMNS` | -- | const EXCEPTION_COLUMNS: ColumnPairs = [ |
| `grsOfPassthrough` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#grsOfPassthrough` | -- | function grsOfPassthrough(passthrough: Passthrough \| undefined): { readonly grs?: { readonly passthrough: Passthrough } } |
| `integerColumn` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#integerColumn` | -- | function integerColumn(element: XmlElement, name: string): number \| null |
| `isObject` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#isObject` | -- | function isObject(value: unknown): value is Record<string, unknown> |
| `isProjectSummary` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#isProjectSummary` | -- | function isProjectSummary(element: XmlElement): boolean |
| `isSummaryElement` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#isSummaryElement` | -- | function isSummaryElement(element: MspdiElement): boolean |
| `isTrue` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#isTrue` | -- | function isTrue(element: XmlElement, name: string): boolean |
| `leaf` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#leaf` | -- | function leaf(name: string, text: string): PlacedChild |
| `LINK_COLUMNS` | file only | const | `src/adapter/document-codec/mspdi-codec.ts#LINK_COLUMNS` | -- | const LINK_COLUMNS: ColumnPairs = [ |
| `minutesOfDuration` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#minutesOfDuration` | -- | function minutesOfDuration(raw: string): number \| null |
| `MSPDI_NAMESPACE` | file only | const | `src/adapter/document-codec/mspdi-codec.ts#MSPDI_NAMESPACE` | -- | const MSPDI_NAMESPACE = 'http://schemas.microsoft.com/project/2007' |
| `MspdiExclusions` | file only | interface | `src/adapter/document-codec/mspdi-codec.ts#MspdiExclusions` | -- | interface MspdiExclusions |
| `mspdiExclusionsOf` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#mspdiExclusionsOf` | -- | function mspdiExclusionsOf(reading: MspdiExclusions): MspdiExclusions |
| `MspdiRefusalReason` | file only | type | `src/adapter/document-codec/mspdi-xml.ts#MspdiRefusalReason` | -- | type MspdiRefusalReason = \| 'notConformingToSchema' \| 'strayProjectSummary' \| 'unusableScheduleValue' \| 'duplicateTaskUid' \| 'missingParentTask' \| 'predecess... |
| `mspdiVersionOf` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#mspdiVersionOf` | -- | function mspdiVersionOf(scheduleData: ScheduleData): 'mspdi12' \| 'mspdi15' |
| `notice` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#notice` | -- | function notice(at: string, what: string): MspdiNotice |
| `ONE_OCCURRENCE` | file only | const | `src/adapter/document-codec/mspdi-codec.ts#ONE_OCCURRENCE` | -- | const ONE_OCCURRENCE = 1 |
| `optionalLeaf` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#optionalLeaf` | -- | function optionalLeaf(name: string, value: unknown): PlacedChild[] |
| `outlineBaseOf` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#outlineBaseOf` | -- | function outlineBaseOf(collection: XmlElement): number |
| `PATHS` | file only | const | `src/adapter/document-codec/mspdi-codec.ts#PATHS` | -- | const PATHS = |
| `PERIOD_COLUMNS` | file only | const | `src/adapter/document-codec/mspdi-codec.ts#PERIOD_COLUMNS` | -- | const PERIOD_COLUMNS: ColumnPairs = [['fromDate', 'FromDate'], ['toDate', 'ToDate']] |
| `PROJECT_SUMMARY_UID` | file only | const | `src/adapter/document-codec/mspdi-codec.ts#PROJECT_SUMMARY_UID` | -- | const PROJECT_SUMMARY_UID = 0 |
| `readColumns` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#readColumns` | -- | function readColumns(element: XmlElement, definition: string, pairs: ColumnPairs): ColumnsReading |
| `rowsFromRoot` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#rowsFromRoot` | -- | function rowsFromRoot<Row>( root: XmlElement, collectionName: string, path: string, rowOf: (element: XmlElement, path: string) => RowReading<Row>, isIncluded... |
| `RowsReading` | file only | interface | `src/adapter/document-codec/mspdi-codec.ts#RowsReading` | -- | interface RowsReading<Row> |
| `ScheduleDataReading` | file only | interface | `src/adapter/document-codec/mspdi-codec.ts#ScheduleDataReading` | -- | interface ScheduleDataReading extends MspdiExclusions |
| `scheduleDatesForCounting` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#scheduleDatesForCounting` | -- | function scheduleDatesForCounting(scheduleData: ScheduleData): |
| `splicedRows` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#splicedRows` | -- | function splicedRows( rows: readonly WrittenRow[], carried: readonly CarriedRow[], path: string, ): WrittenElements |
| `SummaryTarget` | file only | type | `src/adapter/document-codec/mspdi-codec.ts#SummaryTarget` | -- | type SummaryTarget = (element: XmlElement, column: string) => boolean |
| `summaryTargetOf` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#summaryTargetOf` | -- | function summaryTargetOf(root: XmlElement): SummaryTarget |
| `TASK_PLAN_COLUMNS` | file only | const | `src/adapter/document-codec/mspdi-codec.ts#TASK_PLAN_COLUMNS` | -- | const TASK_PLAN_COLUMNS: ColumnPairs = [ |
| `TASK_REBUILT` | file only | const | `src/adapter/document-codec/mspdi-codec.ts#TASK_REBUILT` | -- | const TASK_REBUILT: readonly string[] = [ |
| `TASKS_ELEMENT` | file only | const | `src/adapter/document-codec/mspdi-codec.ts#TASKS_ELEMENT` | -- | const TASKS_ELEMENT = 'Tasks' |
| `TaskStructureFault` | file only | interface | `src/adapter/document-codec/mspdi-codec.ts#TaskStructureFault` | -- | interface TaskStructureFault |
| `textColumn` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#textColumn` | -- | function textColumn(element: XmlElement, name: string): string \| null |
| `WEEKDAY_COLUMNS` | file only | const | `src/adapter/document-codec/mspdi-codec.ts#WEEKDAY_COLUMNS` | -- | const WEEKDAY_COLUMNS: ColumnPairs = [['dayType', 'DayType'], ['dayWorking', 'DayWorking']] |
| `wholeNumberOf` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#wholeNumberOf` | -- | function wholeNumberOf(raw: string \| null \| undefined): number \| null |
| `withoutLeadingByteOrderMark` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#withoutLeadingByteOrderMark` | -- | function withoutLeadingByteOrderMark(text: string): string |
| `WORKING_TIME_COLUMNS` | file only | const | `src/adapter/document-codec/mspdi-codec.ts#WORKING_TIME_COLUMNS` | -- | const WORKING_TIME_COLUMNS: ColumnPairs = [['fromTime', 'FromTime'], ['toTime', 'ToTime']] |
| `writtenColumns` | file only | function | `src/adapter/document-codec/mspdi-codec.ts#writtenColumns` | -- | function writtenColumns(row: object, pairs: ColumnPairs): PlacedChild[] |
| `WrittenElements` | file only | interface | `src/adapter/document-codec/mspdi-codec.ts#WrittenElements` | -- | interface WrittenElements |
| `ImportedTaskGroups` | file only | interface | `src/adapter/document-codec/mspdi-imported-task-groups.ts#ImportedTaskGroups` | -- | interface ImportedTaskGroups |
| `taskGroupsFromTasks` | file only | function | `src/adapter/document-codec/mspdi-imported-task-groups.ts#taskGroupsFromTasks` | -- | function taskGroupsFromTasks(rows: readonly WbsRow[], maxGroupDepth: number): ImportedTaskGroups |
| `wbsRebuiltUids` | file only | function | `src/adapter/document-codec/mspdi-imported-task-groups.ts#wbsRebuiltUids` | -- | function wbsRebuiltUids(tasks: readonly Task[], tree: WrittenTree, importedKey: string): ReadonlySet<number> |
| `WbsRow` | file only | interface | `src/adapter/document-codec/mspdi-imported-task-groups.ts#WbsRow` | -- | interface WbsRow |
| `WrittenTree` | file only | interface | `src/adapter/document-codec/mspdi-imported-task-groups.ts#WrittenTree` | -- | interface WrittenTree |
| `baselineDatesOf` | file only | function | `src/adapter/document-codec/mspdi-progress-reading.ts#baselineDatesOf` | -- | function baselineDatesOf( start: string, finish: string, calendar: MspdiCalendar, ): Pick<BaselineTask, 'start' \| 'finish' \| 'milestone'> \| undefined |
| `ImportedProgress` | file only | type | `src/adapter/document-codec/mspdi-progress-reading.ts#ImportedProgress` | -- | type ImportedProgress = ProgressOf<ProgressColumnSet> |
| `MspdiCalendar` | file only | interface | `src/adapter/document-codec/mspdi-progress-reading.ts#MspdiCalendar` | -- | interface MspdiCalendar |
| `mspdiCalendarOf` | file only | function | `src/adapter/document-codec/mspdi-progress-reading.ts#mspdiCalendarOf` | -- | function mspdiCalendarOf(workingCalendar: WorkingCalendar, offsetMinutes: number): MspdiCalendar |
| `PROGRESS_COLUMN_SETS` | file only | const | `src/adapter/document-codec/mspdi-progress-reading.ts#PROGRESS_COLUMN_SETS` | -- | const PROGRESS_COLUMN_SETS: readonly ProgressColumnSet[] = [ |
| `ProgressColumn` | file only | type | `src/adapter/document-codec/mspdi-progress-reading.ts#ProgressColumn` | -- | type ProgressColumn = \| 'actualStop' \| 'plannedResume' \| 'isSuspended' \| 'actualStart' \| 'actualFinish' // Spec: T-019 export type ProgressColumnSet = \| read... |
| `ProgressColumnSet` | file only | type | `src/adapter/document-codec/mspdi-progress-reading.ts#ProgressColumnSet` | -- | type ProgressColumnSet = \| readonly [] \| readonly ['actualStop', 'actualStart'] \| readonly ['actualStart', 'actualFinish'] \| readonly ['actualStop', 'isSuspe... |
| `ProgressInputs` | file only | interface | `src/adapter/document-codec/mspdi-progress-reading.ts#ProgressInputs` | -- | interface ProgressInputs |
| `taskProgressOf` | file only | function | `src/adapter/document-codec/mspdi-progress-reading.ts#taskProgressOf` | -- | function taskProgressOf(given: ProgressInputs, calendar: MspdiCalendar): ImportedProgress \| undefined |
| `FULL_ASSIGNMENT_PERCENT` | file only | const | `src/adapter/document-codec/mspdi-progress-writing.ts#FULL_ASSIGNMENT_PERCENT` | -- | const FULL_ASSIGNMENT_PERCENT = 100 |
| `isWrittenAsFixedDuration` | file only | function | `src/adapter/document-codec/mspdi-progress-writing.ts#isWrittenAsFixedDuration` | -- | function isWrittenAsFixedDuration(hasMaterialWithoutWorker: boolean, { dates, durations }: MspdiProgress): boolean |
| `latestTaskFinish` | file only | function | `src/adapter/document-codec/mspdi-progress-writing.ts#latestTaskFinish` | -- | function latestTaskFinish(progressByUid: ReadonlyMap<number, MspdiProgress>): string \| null |
| `mspdiDateTimeOf` | file only | function | `src/adapter/document-codec/mspdi-progress-writing.ts#mspdiDateTimeOf` | -- | function mspdiDateTimeOf(text: string, within: WorkingCalendar, side: DateTimeSide): string |
| `MspdiDurations` | file only | interface | `src/adapter/document-codec/mspdi-progress-writing.ts#MspdiDurations` | -- | interface MspdiDurations |
| `MspdiProgress` | file only | interface | `src/adapter/document-codec/mspdi-progress-writing.ts#MspdiProgress` | -- | interface MspdiProgress |
| `mspdiProgressOf` | file only | function | `src/adapter/document-codec/mspdi-progress-writing.ts#mspdiProgressOf` | -- | function mspdiProgressOf(task: Task, within: WorkingCalendar): MspdiProgress |
| `MspdiTaskDates` | file only | interface | `src/adapter/document-codec/mspdi-progress-writing.ts#MspdiTaskDates` | -- | interface MspdiTaskDates |
| `NonWorkAssignment` | file only | interface | `src/adapter/document-codec/mspdi-progress-writing.ts#NonWorkAssignment` | -- | interface NonWorkAssignment |
| `nonWorkValuesOf` | file only | function | `src/adapter/document-codec/mspdi-progress-writing.ts#nonWorkValuesOf` | -- | function nonWorkValuesOf( assignment: NonWorkAssignment, progress: MspdiProgress, passthrough: Passthrough, within: WorkingCalendar, ): readonly NonWorkValue... |
| `workTextOf` | file only | function | `src/adapter/document-codec/mspdi-progress-writing.ts#workTextOf` | -- | function workTextOf(durationMinutes: number, unitsPercent: number): string |
| `ClaimedFrame` | file only | interface | `src/adapter/document-codec/mspdi-slope-frames.ts#ClaimedFrame` | -- | interface ClaimedFrame |
| `claimedFrames` | file only | function | `src/adapter/document-codec/mspdi-slope-frames.ts#claimedFrames` | -- | function claimedFrames(scheduleData: ScheduleData): FramesClaiming |
| `SlopeColumn` | file only | type | `src/adapter/document-codec/mspdi-slope-frames.ts#SlopeColumn` | -- | type SlopeColumn = 'startSlopeElapsedMinutes' \| 'finishSlopeElapsedMinutes' |
| `SlopeDefinitions` | file only | interface | `src/adapter/document-codec/mspdi-slope-frames.ts#SlopeDefinitions` | -- | interface SlopeDefinitions |
| `SlopeReading` | file only | interface | `src/adapter/document-codec/mspdi-slope-frames.ts#SlopeReading` | -- | interface SlopeReading |
| `TaskSlopeFields` | file only | interface | `src/adapter/document-codec/mspdi-slope-frames.ts#TaskSlopeFields` | -- | interface TaskSlopeFields |
| `taskSlopeFieldsOf` | file only | function | `src/adapter/document-codec/mspdi-slope-frames.ts#taskSlopeFieldsOf` | -- | function taskSlopeFieldsOf(root: XmlElement, project: Project): TaskSlopeFields |
| `taskSlopesOf` | file only | function | `src/adapter/document-codec/mspdi-slope-frames.ts#taskSlopesOf` | -- | function taskSlopesOf( original: XmlElement, carried: Passthrough \| undefined, fields: TaskSlopeFields, ): SlopeReading |
| `withSlopesReadToFit` | file only | function | `src/adapter/document-codec/mspdi-slope-frames.ts#withSlopesReadToFit` | -- | function withSlopesReadToFit(scheduleData: ScheduleData): |
| `writtenSlopeDefinitions` | file only | function | `src/adapter/document-codec/mspdi-slope-frames.ts#writtenSlopeDefinitions` | -- | function writtenSlopeDefinitions( frames: readonly ClaimedFrame[], projectPassthrough: Passthrough \| undefined, ): SlopeDefinitions |
| `WrittenSlopeValues` | file only | interface | `src/adapter/document-codec/mspdi-slope-frames.ts#WrittenSlopeValues` | -- | interface WrittenSlopeValues |
| `writtenSlopeValues` | file only | function | `src/adapter/document-codec/mspdi-slope-frames.ts#writtenSlopeValues` | -- | function writtenSlopeValues(task: Task, frames: readonly ClaimedFrame[]): WrittenSlopeValues |
| `contactOf` | file only | function | `src/adapter/document-codec/mspdi-tasks.ts#contactOf` | -- | function contactOf(names: readonly string[]): string \| undefined |
| `isNonWorkResource` | file only | function | `src/adapter/document-codec/mspdi-tasks.ts#isNonWorkResource` | -- | function isNonWorkResource(resource: Resource \| undefined): boolean |
| `MspdiAssignees` | file only | interface | `src/adapter/document-codec/mspdi-tasks.ts#MspdiAssignees` | -- | interface MspdiAssignees |
| `mspdiAssigneesOf` | file only | function | `src/adapter/document-codec/mspdi-tasks.ts#mspdiAssigneesOf` | -- | function mspdiAssigneesOf(scheduleData: ScheduleData): MspdiAssignees |
| `rebuiltAssignmentColumns` | file only | function | `src/adapter/document-codec/mspdi-tasks.ts#rebuiltAssignmentColumns` | -- | function rebuiltAssignmentColumns( assignment: Assignment, assignees: MspdiAssignees, progress: MspdiProgress, within: WorkingCalendar, ): readonly PlacedChi... |
| `RemovedParentReference` | file only | interface | `src/adapter/document-codec/mspdi-tasks.ts#RemovedParentReference` | -- | interface RemovedParentReference |
| `SkippedBaseline` | file only | interface | `src/entity/document-model/schedule/schedule.ts#SkippedBaseline` | -- | interface SkippedBaseline |
| `SkippedPredecessorLink` | file only | interface | `src/adapter/document-codec/mspdi-tasks.ts#SkippedPredecessorLink` | -- | interface SkippedPredecessorLink |
| `SummaryContact` | file only | type | `src/adapter/document-codec/mspdi-tasks.ts#SummaryContact` | -- | type SummaryContact = \| { readonly hasAssignments: false } \| { readonly hasAssignments: true; readonly text: string \| undefined } // Spec: EX-50 /** @purity ... |
| `summaryContactOf` | file only | function | `src/adapter/document-codec/mspdi-tasks.ts#summaryContactOf` | -- | function summaryContactOf(scheduleData: ScheduleData, resourceNames: ReadonlyMap<number, string \| undefined>): SummaryContact |
| `tasksFromRoot` | file only | function | `src/adapter/document-codec/mspdi-tasks.ts#tasksFromRoot` | -- | function tasksFromRoot( root: XmlElement, calendar: MspdiCalendar, project: NonNullable<ScheduleData['project']>, costFields: CostFieldTests, ): TasksReading... |
| `TasksReading` | file only | interface | `src/adapter/document-codec/mspdi-tasks.ts#TasksReading` | -- | interface TasksReading extends RowsReading<Task>, MspdiExclusions |
| `withStopsFromActualDurations` | file only | function | `src/adapter/document-codec/mspdi-tasks.ts#withStopsFromActualDurations` | -- | function withStopsFromActualDurations( drafts: readonly PlacedDraft[], calendar: MspdiCalendar, ): AcceptedTasks |
| `writtenTasks` | file only | function | `src/adapter/document-codec/mspdi-tasks.ts#writtenTasks` | -- | function writtenTasks( scheduleData: ScheduleData, frames: readonly ClaimedFrame[], assignees: MspdiAssignees, within: WorkingCalendar, ): WrittenTasks |
| `firstUnusableScheduleValue` | file only | function | `src/adapter/document-codec/mspdi-xml.ts#firstUnusableScheduleValue` | -- | function firstUnusableScheduleValue(root: XmlElement): UnusableMspdiValue \| null |
| `mspdiFault` | file only | function | `src/adapter/document-codec/mspdi-xml.ts#mspdiFault` | -- | function mspdiFault(at: string, what: string): MspdiFault |
| `parentsInFileOrder` | file only | function* | `src/adapter/document-codec/mspdi-xml.ts#parentsInFileOrder` | -- | function* parentsInFileOrder(root: XmlElement): Generator<PlacedElement> |
| `PlacedElement` | file only | interface | `src/adapter/document-codec/mspdi-xml.ts#PlacedElement` | -- | interface PlacedElement |
| `readXml` | file only | function | `src/adapter/document-codec/mspdi-xml.ts#readXml` | -- | function readXml(text: string): XmlReading |
| `WrittenXml` | file only | interface | `src/adapter/document-codec/mspdi-xml.ts#WrittenXml` | -- | interface WrittenXml |
| `writtenXml` | file only | function | `src/adapter/document-codec/mspdi-xml.ts#writtenXml` | -- | function writtenXml(root: XmlElement, namespace: string): WrittenXml |
| `XmlElement` | file only | interface | `src/adapter/document-codec/mspdi-xml.ts#XmlElement` | -- | interface XmlElement |
| `withRunningHyperlinksDropped` | file only | function | `src/adapter/document-codec/opened-file-decoding.ts#withRunningHyperlinksDropped` | -- | function withRunningHyperlinksDropped(scheduleData: ScheduleData): |
| `costDefinitionsFromRoot` | file only | function | `src/adapter/document-codec/read-omissions.ts#costDefinitionsFromRoot` | -- | function costDefinitionsFromRoot(root: XmlElement): readonly XmlElement[] |
| `costFieldsOf` | file only | function | `src/adapter/document-codec/read-omissions.ts#costFieldsOf` | -- | function costFieldsOf(definitions: readonly XmlElement[]): CostFieldTests |
| `CostFieldTests` | file only | interface | `src/adapter/document-codec/read-omissions.ts#CostFieldTests` | -- | interface CostFieldTests |
| `isOmittedRow` | file only | function | `src/adapter/document-codec/read-omissions.ts#isOmittedRow` | -- | function isOmittedRow(entity: string, integerOf: (elementName: string) => number \| null): boolean |
| `withoutCostFieldValues` | file only | function | `src/adapter/document-codec/read-omissions.ts#withoutCostFieldValues` | -- | function withoutCostFieldValues(elements: readonly XmlElement[]): readonly XmlElement[] |
| `withoutOmittedElements` | file only | function | `src/adapter/document-codec/read-omissions.ts#withoutOmittedElements` | -- | function withoutOmittedElements( element: XmlElement, isHeldRow: boolean, costFields: CostFieldTests, isNonWorkResource = false, |

## ImageExporter (PI-21, `src/adapter/image-exporter/image-exporter.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `exportPng` | entry | function | `src/adapter/image-exporter/image-exporter.ts#exportPng` | PI-21 | `semi-pure-mutable`。 |
| `ExportScene` | entry | interface | `src/adapter/image-exporter/image-exporter.ts#ExportScene` | PI-21 | 型。 |
| `exportSvg` | entry | function | `src/adapter/image-exporter/image-exporter.ts#exportSvg` | PI-21 | 表 T-076 が「描く」とした UI パーツを組み立てて返す。 |
| `ImageExport` | entry | type | `src/adapter/image-exporter/image-exporter.ts#ImageExport` | -- | type ImageExport = \| ({ readonly ok: true } & SvgPicture & { readonly png: Rastering }) \| { readonly ok: false; readonly fault: ImageExportFault } /** @purit... |
| `ImageExportFault` | entry | interface | `src/adapter/image-exporter/image-exporter.ts#ImageExportFault` | -- | interface ImageExportFault |
| `RasterFault` | entry | interface | `src/adapter/image-exporter/rasterizer.ts#RasterFault` | -- | interface RasterFault |
| `RasterFaultReason` | entry | type | `src/adapter/image-exporter/rasterizer.ts#RasterFaultReason` | PI-21 | 型。 |
| `Rastering` | entry | type | `src/adapter/image-exporter/rasterizer.ts#Rastering` | PI-21 | 型。 |
| `Rasterizer` | entry | interface | `src/adapter/image-exporter/rasterizer.ts#Rasterizer` | PI-21 | 表 T-065 |
| `RasterSizePx` | entry | interface | `src/adapter/image-exporter/rasterizer.ts#RasterSizePx` | PI-21 | 型。 |
| `SvgExport` | entry | type | `src/adapter/image-exporter/image-exporter.ts#SvgExport` | -- | type SvgExport = \| ({ readonly ok: true } & SvgPicture) \| { readonly ok: false; readonly fault: ImageExportFault } export type ImageExport = \| ({ readonly ok... |

## FileGateway (PI-22, `src/adapter/file-gateway/file-gateway.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `ChangedFileAsk` | entry | type | `src/adapter/file-gateway/file-store.ts#ChangedFileAsk` | PI-22 | 型。 |
| `ChosenFileSaveRequest` | entry | interface | `src/adapter/file-gateway/file-gateway.ts#ChosenFileSaveRequest` | PI-22 | 型。 |
| `ChosenFileWrite` | entry | interface | `src/adapter/file-gateway/file-store.ts#ChosenFileWrite` | PI-22 | 型。 |
| `ChosenWriteDestination` | entry | type | `src/adapter/file-gateway/file-store.ts#ChosenWriteDestination` | PI-22 | 型。 |
| `DocumentFileFault` | entry | interface | `src/adapter/file-gateway/file-gateway.ts#DocumentFileFault` | PI-22 | 型。 |
| `DocumentFileFaultReason` | entry | type | `src/adapter/file-gateway/file-gateway.ts#DocumentFileFaultReason` | PI-22 | 型。 |
| `DocumentFileOpening` | entry | type | `src/adapter/file-gateway/file-gateway.ts#DocumentFileOpening` | -- | type DocumentFileOpening = \| |
| `DocumentFileSaveRequest` | entry | type | `src/adapter/file-gateway/file-gateway.ts#DocumentFileSaveRequest` | -- | type DocumentFileSaveRequest = \| |
| `DocumentFileSaving` | entry | type | `src/adapter/file-gateway/file-gateway.ts#DocumentFileSaving` | PI-22 | 型。 |
| `DocumentIdentity` | entry | interface | `src/adapter/file-gateway/file-gateway.ts#DocumentIdentity` | -- | interface DocumentIdentity extends ProjectIdentity |
| `FileReading` | entry | type | `src/adapter/file-gateway/file-store.ts#FileReading` | PI-22 | 型。 |
| `FileStore` | entry | interface | `src/adapter/file-gateway/file-store.ts#FileStore` | PI-22 | 表 T-065 |
| `FileStoreFault` | entry | interface | `src/adapter/file-gateway/file-store.ts#FileStoreFault` | PI-22 | 型。 |
| `FileStoreFaultReason` | entry | type | `src/adapter/file-gateway/file-store.ts#FileStoreFaultReason` | PI-22 | 型。 |
| `FileWriting` | entry | type | `src/adapter/file-gateway/file-store.ts#FileWriting` | PI-22 | 型。 |
| `openDocumentFile` | entry | function | `src/adapter/file-gateway/file-gateway.ts#openDocumentFile` | PI-22 | `semi-pure-mutable` |
| `OpenedDocumentFile` | entry | interface | `src/adapter/file-gateway/file-gateway.ts#OpenedDocumentFile` | -- | interface OpenedDocumentFile |
| `OpenedFileContent` | entry | interface | `src/adapter/file-gateway/file-store.ts#OpenedFileContent` | -- | interface OpenedFileContent |
| `OpenedFileState` | entry | type | `src/adapter/file-gateway/file-store.ts#OpenedFileState` | PI-22 | 型。 |
| `OpenRoute` | entry | type | `src/adapter/file-gateway/file-store.ts#OpenRoute` | PI-22 | 型。 |
| `ProjectIdentity` | entry | interface | `src/adapter/file-gateway/file-gateway.ts#ProjectIdentity` | -- | interface ProjectIdentity |
| `saveDocumentFile` | entry | function | `src/adapter/file-gateway/file-gateway.ts#saveDocumentFile` | PI-22 | `non-pure` |
| `SaveFileContent` | entry | type | `src/adapter/file-gateway/file-gateway.ts#SaveFileContent` | -- | type SaveFileContent = \| { readonly text: string } \| { readonly bytes: Uint8Array } export interface ProjectIdentity |
| `SaveFileForm` | entry | type | `src/adapter/file-gateway/file-gateway.ts#SaveFileForm` | PI-22 | 型。 |
| `bytesOfContent` | file only | function | `src/adapter/file-gateway/file-gateway-results.ts#bytesOfContent` | -- | function bytesOfContent(content: SaveFileContent): Uint8Array |
| `destinationIdentity` | file only | function | `src/adapter/file-gateway/file-gateway-results.ts#destinationIdentity` | -- | function destinationIdentity( destination: ChosenWriteDestination, projectIdentityFromText: (text: string) => ProjectIdentity \| null, ): DocumentIdentity \| null |
| `fault` | file only | function | `src/adapter/file-gateway/file-gateway-results.ts#fault` | -- | function fault(reason: DocumentFileFaultReason, what: string): DocumentFileFault |
| `faultOfStore` | file only | function | `src/adapter/file-gateway/file-gateway-results.ts#faultOfStore` | -- | function faultOfStore(storeFault: FileStoreFault): DocumentFileFault |
| `isDestinationAlreadyThere` | file only | function | `src/adapter/file-gateway/file-gateway-results.ts#isDestinationAlreadyThere` | -- | function isDestinationAlreadyThere(destination: ChosenWriteDestination): boolean |
| `isRoundTripForm` | file only | function | `src/adapter/file-gateway/file-gateway-results.ts#isRoundTripForm` | -- | function isRoundTripForm(form: SaveFileForm): boolean |
| `isSameDocument` | file only | function | `src/adapter/file-gateway/file-gateway-results.ts#isSameDocument` | -- | function isSameDocument(here: DocumentIdentity, there: DocumentIdentity): boolean |
| `openedOf` | file only | function | `src/adapter/file-gateway/file-gateway-results.ts#openedOf` | -- | function openedOf(file: OpenedFileContent, text: string): OpenedDocumentFile |
| `savingOfWriting` | file only | function | `src/adapter/file-gateway/file-gateway-results.ts#savingOfWriting` | -- | function savingOfWriting(writing: FileWriting): DocumentFileSaving |
| `textOfBytes` | file only | function | `src/adapter/file-gateway/file-gateway-results.ts#textOfBytes` | -- | function textOfBytes( bytes: Uint8Array, ): { readonly ok: true; readonly text: string } \| { readonly ok: false; readonly what: string } |

## ClipboardGateway (PI-24, `src/adapter/clipboard-gateway/clipboard-gateway.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `Clipboard` | entry | interface | `src/adapter/clipboard-gateway/clipboard.ts#Clipboard` | PI-24 | 表 T-065 |
| `ClipboardContent` | entry | type | `src/adapter/clipboard-gateway/clipboard.ts#ClipboardContent` | PI-24 | 型。 |
| `ClipboardFault` | entry | type | `src/adapter/clipboard-gateway/clipboard.ts#ClipboardFault` | PI-24 | 型。 |
| `ClipboardWriting` | entry | type | `src/adapter/clipboard-gateway/clipboard.ts#ClipboardWriting` | -- | type ClipboardWriting = \| { readonly ok: true } \| { readonly ok: false; readonly fault: ClipboardFault } export interface Clipboard |
| `writeClipboard` | entry | function | `src/adapter/clipboard-gateway/clipboard-gateway.ts#writeClipboard` | PI-24 | `non-pure`。 |

## SingleHtmlShell (PI-25, `src/framework/single-html-shell/single-html-shell.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `askToStartNewDocument` | file only | function | `src/framework/single-html-shell/action-carry-out.ts#askToStartNewDocument` | -- | function askToStartNewDocument(parts: FrameLoopParts, frame: FrameValues \| null): void |
| `carryOutAction` | file only | function | `src/framework/single-html-shell/action-carry-out.ts#carryOutAction` | -- | function carryOutAction(parts: FrameLoopParts, action: InputAction \| null, frame: FrameValues, hasSettledFieldEntry = false): void |
| `carryOutOwedAction` | file only | function | `src/framework/single-html-shell/action-carry-out.ts#carryOutOwedAction` | -- | function carryOutOwedAction(parts: FrameLoopParts, owedAction: FileFlowOwedAction, frame: FrameValues \| null): void |
| `followChoiceOnPanel` | file only | function | `src/framework/single-html-shell/action-carry-out.ts#followChoiceOnPanel` | -- | function followChoiceOnPanel(parts: FrameLoopParts, frame: FrameValues): void |
| `repeatHeldEntry` | file only | function | `src/framework/single-html-shell/action-carry-out.ts#repeatHeldEntry` | -- | function repeatHeldEntry(parts: FrameLoopParts): void |
| `SELECTION_CLEARED` | file only | const | `src/framework/single-html-shell/action-carry-out.ts#SELECTION_CLEARED` | -- | const SELECTION_CLEARED: SessionEvent = { type: 'selectionCleared' } |
| `showDisplayScaleMessage` | file only | function | `src/framework/single-html-shell/action-carry-out.ts#showDisplayScaleMessage` | -- | function showDisplayScaleMessage(parts: FrameLoopParts, shown: { readonly end: 'max' \| 'min' \| null }): void |
| `showPropertiesOfChoice` | file only | function | `src/framework/single-html-shell/action-carry-out.ts#showPropertiesOfChoice` | -- | function showPropertiesOfChoice(parts: FrameLoopParts, pick: PanelSubjectPick): void |
| `showVerticalZoomEndMessage` | file only | function | `src/framework/single-html-shell/action-carry-out.ts#showVerticalZoomEndMessage` | -- | function showVerticalZoomEndMessage(parts: FrameLoopParts, shown: { readonly end: 'max' \| 'min'; readonly zoomY: number }): void |
| `startedDocumentOf` | file only | function | `src/framework/single-html-shell/action-carry-out.ts#startedDocumentOf` | -- | function startedDocumentOf(emptyDocument: Document, created: string, scheduleDataTimeZone: string): Document |
| `AgentApiOfCaller` | file only | type | `src/framework/single-html-shell/agent-api-relay-link.ts#AgentApiOfCaller` | -- | type AgentApiOfCaller = (callerName: string \| null) => AgentApi |
| `AgentApiPublication` | file only | interface | `src/framework/single-html-shell/agent-api-relay-link.ts#AgentApiPublication` | -- | interface AgentApiPublication |
| `AgentApiRelayLink` | file only | interface | `src/framework/single-html-shell/agent-api-relay-link.ts#AgentApiRelayLink` | -- | interface AgentApiRelayLink |
| `agentApiRelayLinkOf` | file only | function | `src/framework/single-html-shell/agent-api-relay-link.ts#agentApiRelayLinkOf` | -- | function agentApiRelayLinkOf( place: RelayPlace, openSocket: (address: string) => WebSocket, send: (event: RelayLinkEvent) => void, recommend: (recommendatio... |
| `answerRelayDialog` | file only | function | `src/framework/single-html-shell/agent-api-relay-link.ts#answerRelayDialog` | -- | function answerRelayDialog(hands: RelayDialogHands, isProceeding: boolean): boolean |
| `PastedRelayAddress` | file only | interface | `src/framework/single-html-shell/agent-api-relay-link.ts#PastedRelayAddress` | -- | interface PastedRelayAddress |
| `pastedRelayAddressOf` | file only | function | `src/framework/single-html-shell/agent-api-relay-link.ts#pastedRelayAddressOf` | -- | function pastedRelayAddressOf(text: string): PastedRelayAddress \| null |
| `RELAY_LINK_CLOSE_ASKED` | file only | const | `src/framework/single-html-shell/agent-api-relay-link.ts#RELAY_LINK_CLOSE_ASKED` | -- | const RELAY_LINK_CLOSE_ASKED: RelayLinkEvent = { type: 'relayLinkCloseAsked' } |
| `RELAY_LINK_OPEN_ASKED` | file only | const | `src/framework/single-html-shell/agent-api-relay-link.ts#RELAY_LINK_OPEN_ASKED` | -- | const RELAY_LINK_OPEN_ASKED: RelayLinkEvent = { type: 'relayLinkOpenAsked', isAimedByDialog: false } |
| `RELAY_LINK_OPEN_ASKED_BY_DIALOG` | file only | const | `src/framework/single-html-shell/agent-api-relay-link.ts#RELAY_LINK_OPEN_ASKED_BY_DIALOG` | -- | const RELAY_LINK_OPEN_ASKED_BY_DIALOG: RelayLinkEvent = { type: 'relayLinkOpenAsked', isAimedByDialog: true } |
| `RelayAdmission` | file only | interface | `src/framework/single-html-shell/agent-api-relay-link.ts#RelayAdmission` | -- | interface RelayAdmission extends RelayUpdateRecommendation |
| `RelayDialogHands` | file only | type | `src/framework/single-html-shell/agent-api-relay-link.ts#RelayDialogHands` | -- | type RelayDialogHands = Pick<FrameLoopHands, 'readSession' \| 'readValues' \| 'sendToSession' \| 'ask'> |
| `relayDialogOf` | file only | function | `src/framework/single-html-shell/agent-api-relay-link.ts#relayDialogOf` | -- | function relayDialogOf( parts: Pick<FrameLoopParts, 'screen' \| 'sendToSession' \| 'ask' \| 'readSession' \| 'raiseNotification'>, slot: ReturnType<typeof relayL... |
| `RelayLinkEvent` | file only | type | `src/framework/single-html-shell/agent-api-relay-link.ts#RelayLinkEvent` | -- | type RelayLinkEvent = Extract< |
| `RelayLinkHands` | file only | interface | `src/framework/single-html-shell/agent-api-relay-link.ts#RelayLinkHands` | -- | interface RelayLinkHands |
| `relayLinkSlotOf` | file only | function | `src/framework/single-html-shell/agent-api-relay-link.ts#relayLinkSlotOf` | -- | function relayLinkSlotOf(): { readonly hands: RelayLinkHands; hold(hands: RelayLinkHands): void } |
| `relayPageAddressOf` | file only | function | `src/framework/single-html-shell/agent-api-relay-link.ts#relayPageAddressOf` | -- | function relayPageAddressOf(heldAddress: string): string \| null |
| `relayPageAdmittedOf` | file only | function | `src/framework/single-html-shell/agent-api-relay-link.ts#relayPageAdmittedOf` | -- | function relayPageAdmittedOf(text: unknown): RelayAdmission \| null |
| `RelayPlace` | file only | type | `src/framework/single-html-shell/agent-api-relay-link.ts#RelayPlace` | -- | type RelayPlace = Pick<Location, 'hash' \| 'host'> |
| `RelayUpdateRecommendation` | file only | interface | `src/framework/single-html-shell/agent-api-relay-link.ts#RelayUpdateRecommendation` | -- | interface RelayUpdateRecommendation |
| `wireAgentApiRelayLink` | file only | function | `src/framework/single-html-shell/agent-api-relay-link.ts#wireAgentApiRelayLink` | -- | function wireAgentApiRelayLink( running: RelayWiringLoop, relayLink: Pick<AgentApiRelayLink, 'aimAt' \| 'aimAtPasted'>, publication: AgentApiPublication, ): void |
| `beneathPictureHoldOf` | file only | function | `src/framework/single-html-shell/beneath-picture-hold.ts#beneathPictureHoldOf` | -- | function beneathPictureHoldOf(): (shapes: HeldShapes, ...inputs: SvgInputs) => ShownBeneathPicture |
| `HeldShapes` | file only | interface | `src/framework/single-html-shell/beneath-picture-hold.ts#HeldShapes` | -- | interface HeldShapes |
| `ShownBeneathPicture` | file only | interface | `src/framework/single-html-shell/beneath-picture-hold.ts#ShownBeneathPicture` | -- | interface ShownBeneathPicture |
| `clearBrowserStoredForReset` | file only | function | `src/framework/single-html-shell/browser-stored-values.ts#clearBrowserStoredForReset` | -- | function clearBrowserStoredForReset(): void |
| `isStartupAgentApiEnabled` | file only | function | `src/framework/single-html-shell/browser-stored-values.ts#isStartupAgentApiEnabled` | -- | function isStartupAgentApiEnabled(): boolean |
| `readBrowserStored` | file only | function | `src/framework/single-html-shell/browser-stored-values.ts#readBrowserStored` | -- | function readBrowserStored(row: BrowserStoredRow): string \| null |
| `startupDisplayLanguage` | file only | function | `src/framework/single-html-shell/browser-stored-values.ts#startupDisplayLanguage` | -- | function startupDisplayLanguage(): DisplayLanguage |
| `startupPrimaryModifier` | file only | function | `src/framework/single-html-shell/browser-stored-values.ts#startupPrimaryModifier` | -- | function startupPrimaryModifier(): PrimaryModifier |
| `startupThemePreference` | file only | function | `src/framework/single-html-shell/browser-stored-values.ts#startupThemePreference` | -- | function startupThemePreference(): 'light' \| 'dark' |
| `writeBrowserStored` | file only | function | `src/framework/single-html-shell/browser-stored-values.ts#writeBrowserStored` | -- | function writeBrowserStored(row: BrowserStoredRow, value: string, tellRefusal: () => void): void |
| `readInstantOfWrite` | file only | function | `src/framework/single-html-shell/clock-readers.ts#readInstantOfWrite` | -- | function readInstantOfWrite(): string |
| `readLocalMoment` | file only | function | `src/framework/single-html-shell/clock-readers.ts#readLocalMoment` | -- | function readLocalMoment(): string |
| `readMonotonicMs` | file only | function | `src/framework/single-html-shell/clock-readers.ts#readMonotonicMs` | -- | function readMonotonicMs(): number |
| `readSystemStandardTimeZone` | file only | function | `src/framework/single-html-shell/clock-readers.ts#readSystemStandardTimeZone` | -- | function readSystemStandardTimeZone(): StandardTimeZoneKey |
| `readToday` | file only | function | `src/framework/single-html-shell/clock-readers.ts#readToday` | -- | function readToday(): string |
| `CommandPalettePlace` | file only | type | `src/framework/single-html-shell/command-palette-place.ts#CommandPalettePlace` | -- | type CommandPalettePlace = ReturnType<typeof commandPalettePlaceOf> |
| `commandPalettePlaceOf` | file only | function | `src/framework/single-html-shell/command-palette-place.ts#commandPalettePlaceOf` | -- | function commandPalettePlaceOf() |
| `PALETTE_GRAB_BAND_ENTRY` | file only | const | `src/framework/single-html-shell/command-palette-place.ts#PALETTE_GRAB_BAND_ENTRY` | -- | const PALETTE_GRAB_BAND_ENTRY: IconId = 'IC-53' |
| `paletteCornerInWindow` | file only | function | `src/framework/single-html-shell/command-palette-place.ts#paletteCornerInWindow` | -- | function paletteCornerInWindow( corner: { readonly x: number; readonly y: number }, bandSize: { readonly width: number; readonly height: number }, windowSize... |
| `paletteCornerOf` | file only | function | `src/framework/single-html-shell/command-palette-place.ts#paletteCornerOf` | -- | function paletteCornerOf( draggedTo: { readonly x: number; readonly y: number } \| null, regions: ScreenRegions, env: FrameEnvironment, ): { readonly x: numbe... |
| `copiedForPasteOf` | file only | function | `src/framework/single-html-shell/copy-and-paste.ts#copiedForPasteOf` | -- | function copiedForPasteOf(chosenTaskGroups: readonly string[], selected: Selection): SelectionCopied \| null |
| `CopyAndPasteHands` | file only | type | `src/framework/single-html-shell/copy-and-paste.ts#CopyAndPasteHands` | -- | type CopyAndPasteHands = Pick< |
| `copyForPaste` | file only | function | `src/framework/single-html-shell/copy-and-paste.ts#copyForPaste` | -- | function copyForPaste(hands: CopyAndPasteHands): void |
| `isPasteRefusedFor` | file only | function | `src/framework/single-html-shell/copy-and-paste.ts#isPasteRefusedFor` | -- | function isPasteRefusedFor(chosenTaskGroups: readonly string[]): boolean |
| `pasteWhatWasCopied` | file only | function | `src/framework/single-html-shell/copy-and-paste.ts#pasteWhatWasCopied` | -- | function pasteWhatWasCopied(hands: CopyAndPasteHands, frame: FrameValues): void |
| `placeCopyDrag` | file only | function | `src/framework/single-html-shell/copy-and-paste.ts#placeCopyDrag` | -- | function placeCopyDrag( hands: CopyAndPasteHands, bundle: readonly DocumentCommand[], picked: Selection, frame: FrameValues, ): void |
| `answerDelayDiagnosisEntry` | file only | function | `src/framework/single-html-shell/delay-diagnosis-hold.ts#answerDelayDiagnosisEntry` | -- | function answerDelayDiagnosisEntry(entry: IconId, surface: string \| null, press: DelayDiagnosisPress): boolean \| null |
| `DelayDiagnosisDrawing` | file only | type | `src/framework/single-html-shell/delay-diagnosis-hold.ts#DelayDiagnosisDrawing` | -- | type DelayDiagnosisDrawing = NonNullable<Parameters<typeof geometryFromLayout>[6]> |
| `DelayDiagnosisHold` | file only | type | `src/framework/single-html-shell/delay-diagnosis-hold.ts#DelayDiagnosisHold` | -- | type DelayDiagnosisHold = ReturnType<typeof delayDiagnosisHoldOf> |
| `delayDiagnosisHoldOf` | file only | function | `src/framework/single-html-shell/delay-diagnosis-hold.ts#delayDiagnosisHoldOf` | -- | function delayDiagnosisHoldOf(screen: ScreenLink) |
| `delayDiagnosisNow` | file only | function | `src/framework/single-html-shell/delay-diagnosis-hold.ts#delayDiagnosisNow` | -- | function delayDiagnosisNow(parts: DiagnosticsParts): HeldDelayDiagnosis \| null |
| `FixLogSource` | file only | interface | `src/framework/single-html-shell/delay-diagnosis-hold.ts#FixLogSource` | -- | interface FixLogSource |
| `HeldDelayDiagnosis` | file only | interface | `src/framework/single-html-shell/delay-diagnosis-hold.ts#HeldDelayDiagnosis` | -- | interface HeldDelayDiagnosis |
| `isDelayDiagnosisReportOpen` | file only | function | `src/framework/single-html-shell/delay-diagnosis-hold.ts#isDelayDiagnosisReportOpen` | -- | function isDelayDiagnosisReportOpen(isDelayDiagnosisShown: boolean, report: DelayDiagnosisReportWindow \| null): boolean |
| `proposalsNotIssuedSinceRun` | file only | function | `src/framework/single-html-shell/delay-diagnosis-hold.ts#proposalsNotIssuedSinceRun` | -- | function proposalsNotIssuedSinceRun<R extends DelayFixSubjectKey>(proposals: readonly R[], log: readonly FixLogRow[], logAtRun: ReadonlySet<FixLogRow>): read... |
| `reportHeldNow` | file only | function | `src/framework/single-html-shell/delay-diagnosis-hold.ts#reportHeldNow` | -- | function reportHeldNow( parts: DiagnosticsParts & Pick<FrameLoopParts, 'readSession'>, window: DelayDiagnosisReportWindow \| null, fixTablesOf: () => DelayFix... |
| `resetDelayDiagnosisForReplacedDocument` | file only | function | `src/framework/single-html-shell/delay-diagnosis-hold.ts#resetDelayDiagnosisForReplacedDocument` | -- | function resetDelayDiagnosisForReplacedDocument(parts: DiagnosticsParts): void |
| `showDelayDiagnosis` | file only | function | `src/framework/single-html-shell/delay-diagnosis-hold.ts#showDelayDiagnosis` | -- | function showDelayDiagnosis(parts: DiagnosticsParts, isShown: boolean): void |
| `showDiagnosisRow` | file only | function | `src/framework/single-html-shell/delay-diagnosis-hold.ts#showDiagnosisRow` | -- | function showDiagnosisRow(parts: DiagnosticsParts & Pick<FrameLoopParts, 'readSession' \| 'shownTasks'>, taskUid: number): void |
| `answerDelayDiagnosisReportEntry` | file only | function | `src/framework/single-html-shell/delay-diagnosis-report-window.ts#answerDelayDiagnosisReportEntry` | -- | function answerDelayDiagnosisReportEntry( entry: IconId, filterColumn: string \| null, held: ReportHeld \| null, outlets: ReportOutlets, listed?: readonly stri... |
| `answerReportEntry` | file only | function | `src/framework/single-html-shell/delay-diagnosis-report-window.ts#answerReportEntry` | -- | function answerReportEntry(parts: ReportEntryParts, entry: IconId, filterColumn: string \| null, listed?: readonly string[] \| null): boolean |
| `CarriedFixBundle` | file only | type | `src/framework/single-html-shell/delay-diagnosis-report-window.ts#CarriedFixBundle` | -- | type CarriedFixBundle = Extract<SessionEffect, { readonly type: 'issueDelayFixBundle' }>['fixBundle'] |
| `DELAY_DIAGNOSIS_REPORT_SURFACE` | file only | const | `src/adapter/screen-renderer/tool-window-arrangement.ts#DELAY_DIAGNOSIS_REPORT_SURFACE` | -- | const DELAY_DIAGNOSIS_REPORT_SURFACE = 'Delay Diagnosis Report' |
| `delayFixBundleHoldOf` | file only | function | `src/framework/single-html-shell/delay-diagnosis-report-window.ts#delayFixBundleHoldOf` | -- | function delayFixBundleHoldOf(hands: FixHoldHands, screenWriter: FixLogWriter['type']) |
| `DelayFixTables` | file only | type | `src/framework/single-html-shell/delay-diagnosis-report-window.ts#DelayFixTables` | -- | type DelayFixTables = NonNullable<Parameters<typeof delayDiagnosisReportAfterEntry>[4]['fixTables']> |
| `delayFixTablesKeeper` | file only | function | `src/framework/single-html-shell/delay-diagnosis-report-window.ts#delayFixTablesKeeper` | -- | function delayFixTablesKeeper() |
| `DelayFixTelling` | file only | type | `src/framework/single-html-shell/delay-diagnosis-report-window.ts#DelayFixTelling` | -- | type DelayFixTelling = NonNullable<DelayFixTables['telling']> |
| `reportBeforeJumpOf` | file only | function | `src/framework/single-html-shell/delay-diagnosis-report-window.ts#reportBeforeJumpOf` | -- | function reportBeforeJumpOf(parts: ReportEntryParts) |
| `ReportHeld` | file only | interface | `src/framework/single-html-shell/delay-diagnosis-report-window.ts#ReportHeld` | -- | interface ReportHeld |
| `ReportOutlets` | file only | interface | `src/framework/single-html-shell/delay-diagnosis-report-window.ts#ReportOutlets` | -- | interface ReportOutlets |
| `withoutDelayFixes` | file only | function | `src/framework/single-html-shell/delay-diagnosis-report-window.ts#withoutDelayFixes` | -- | function withoutDelayFixes(window: DelayDiagnosisReportWindow): DelayDiagnosisReportWindow |
| `AGENT_DOCUMENT_HANDED` | file only | const | `src/framework/single-html-shell/document-file-flow.ts#AGENT_DOCUMENT_HANDED` | -- | const AGENT_DOCUMENT_HANDED: SessionEvent = { type: 'agentDocumentHanded' } |
| `AGENT_REOPEN_ASKED` | file only | const | `src/framework/single-html-shell/document-file-flow.ts#AGENT_REOPEN_ASKED` | -- | const AGENT_REOPEN_ASKED: SessionEvent = { type: 'agentReopenAsked' } |
| `answerLimitations` | file only | function | `src/framework/single-html-shell/document-file-flow.ts#answerLimitations` | -- | function answerLimitations(hands: DocumentFileFlowHands, isProceeding: boolean, frame: FrameValues): boolean |
| `answerSettledFormat` | file only | function | `src/framework/single-html-shell/document-file-flow.ts#answerSettledFormat` | -- | function answerSettledFormat(hands: DocumentFileFlowHands, format: ExportFormatId): boolean |
| `askingOpeningFlow` | file only | function | `src/framework/single-html-shell/document-file-flow.ts#askingOpeningFlow` | -- | function askingOpeningFlow<F extends Pick<DocumentFileFlow, 'askHowToOpen' \| 'askWhichFileToTakeFrom'>>(flow: F, onAsked: (asked: typeof OPEN_AS_QUESTION) =>... |
| `askToOpenDroppedFile` | file only | function | `src/framework/single-html-shell/document-file-flow.ts#askToOpenDroppedFile` | -- | function askToOpenDroppedFile(hands: DocumentFileFlowHands): void |
| `baselineChoiceRefusalOf` | file only | function | `src/framework/single-html-shell/document-file-flow.ts#baselineChoiceRefusalOf` | -- | function baselineChoiceRefusalOf(read: { readonly readIn: { readonly format: ImportedFormat }; readonly incoming: Document }, permission: ReopenPermission): ... |
| `DOCUMENT_FILE_WRITE_ENDED` | file only | const | `src/framework/single-html-shell/document-file-flow.ts#DOCUMENT_FILE_WRITE_ENDED` | -- | const DOCUMENT_FILE_WRITE_ENDED: SessionEvent = { type: 'documentFileWriteEnded' } |
| `DOCUMENT_OPEN_FAILED` | file only | const | `src/framework/single-html-shell/document-file-flow.ts#DOCUMENT_OPEN_FAILED` | -- | const DOCUMENT_OPEN_FAILED: SessionEvent = { type: 'documentOpenFailed' } |
| `DocumentFileFlow` | file only | type | `src/framework/single-html-shell/document-file-flow.ts#DocumentFileFlow` | -- | type DocumentFileFlow = ReturnType<typeof documentFileFlowOf> |
| `DocumentFileFlowHands` | file only | type | `src/framework/single-html-shell/document-file-flow.ts#DocumentFileFlowHands` | -- | type DocumentFileFlowHands = Pick< |
| `documentFileFlowOf` | file only | function | `src/framework/single-html-shell/document-file-flow.ts#documentFileFlowOf` | -- | function documentFileFlowOf( hands: DocumentFileFlowHands, viewPlace: Pick<HeldViewPlace, 'documentToWrite'>, readFixChecks: () => readonly DelayFixCheck[] =... |
| `EMBEDDED_DOCUMENT_ELEMENT_ID` | file only | const | `src/framework/single-html-shell/document-file-flow.ts#EMBEDDED_DOCUMENT_ELEMENT_ID` | -- | const EMBEDDED_DOCUMENT_ELEMENT_ID = 'embedded-document' |
| `EXPORT_CHOOSER_ROW` | file only | const | `src/framework/single-html-shell/document-file-flow.ts#EXPORT_CHOOSER_ROW` | -- | const EXPORT_CHOOSER_ROW = 'U-54' |
| `FILE_OPERATION_RUNNING_MESSAGE` | file only | const | `src/framework/single-html-shell/document-file-flow.ts#FILE_OPERATION_RUNNING_MESSAGE` | -- | const FILE_OPERATION_RUNNING_MESSAGE = 'another open or save is running on the page; try again shortly' |
| `FileSavedReading` | file only | interface | `src/framework/single-html-shell/document-file-flow.ts#FileSavedReading` | -- | interface FileSavedReading |
| `GREATEST_KNOWN_SCHEMA_VERSION` | file only | const | `src/framework/single-html-shell/document-file-flow.ts#GREATEST_KNOWN_SCHEMA_VERSION` | -- | const GREATEST_KNOWN_SCHEMA_VERSION: string = startupTemplateManifest.grsJsonVersion |
| `heldBackNotificationsOf` | file only | function | `src/framework/single-html-shell/document-file-flow.ts#heldBackNotificationsOf` | -- | function heldBackNotificationsOf<THands extends Pick<DocumentFileFlowHands, 'raiseNotification'>>(outer: THands) |
| `ImportedFormat` | file only | type | `src/framework/single-html-shell/document-file-flow.ts#ImportedFormat` | -- | type ImportedFormat = Exclude<ExchangeFormat, 'singleHtml'> |
| `IncomingFile` | file only | type | `src/framework/single-html-shell/document-file-flow.ts#IncomingFile` | -- | type IncomingFile = Extract<FileOperationState, { readonly kind: 'awaitingOpenChoice' }>['incomingFile'] |
| `incomingWithBaselineChoice` | file only | function | `src/framework/single-html-shell/document-file-flow.ts#incomingWithBaselineChoice` | -- | async function incomingWithBaselineChoice( hands: Pick<DocumentFileFlowHands, 'raiseNotification' \| 'readHeld'>, flow: Pick<DocumentFileFlow, 'askWhetherToTa... |
| `keepViewValues` | file only | function | `src/framework/single-html-shell/document-file-flow.ts#keepViewValues` | -- | function keepViewValues(hands: Pick<DocumentFileFlowHands, 'readValues' \| 'readHeld' \| 'writeDocument'>, changed: ChangedViewValues): void |
| `NO_FILE_SAVED` | file only | const | `src/framework/single-html-shell/document-file-flow.ts#NO_FILE_SAVED` | -- | const NO_FILE_SAVED: FileSavedReading = { fileSavedAt: null, fileSavedByteLength: null } |
| `NO_OPENED_FILE_MESSAGE` | file only | const | `src/framework/single-html-shell/document-file-flow.ts#NO_OPENED_FILE_MESSAGE` | -- | const NO_OPENED_FILE_MESSAGE = 'the page holds no file the person opened; call requestOpenFile' |
| `NOT_WHOLE_MESSAGE` | file only | const | `src/framework/single-html-shell/document-file-flow.ts#NOT_WHOLE_MESSAGE` | -- | const NOT_WHOLE_MESSAGE = 'GRS could not read the whole file: the file is missing, empty, written partway or broken' |
| `OPEN_AS_QUESTION` | file only | const | `src/framework/single-html-shell/document-file-flow.ts#OPEN_AS_QUESTION` | -- | const OPEN_AS_QUESTION = 'openAsQuestion' |
| `OPEN_ROUTE_FROM_CHOOSER` | file only | const | `src/framework/single-html-shell/document-file-flow.ts#OPEN_ROUTE_FROM_CHOOSER` | -- | const OPEN_ROUTE_FROM_CHOOSER: OpenRoute = 'chooser' |
| `OPEN_ROUTE_FROM_DROP` | file only | const | `src/framework/single-html-shell/document-file-flow.ts#OPEN_ROUTE_FROM_DROP` | -- | const OPEN_ROUTE_FROM_DROP: OpenRoute = 'drop' |
| `OPEN_ROUTE_REOPEN` | file only | const | `src/framework/single-html-shell/document-file-flow.ts#OPEN_ROUTE_REOPEN` | -- | const OPEN_ROUTE_REOPEN: OpenRoute = 'reopen' |
| `OPENED_FILE_KNOWN` | file only | const | `src/framework/single-html-shell/document-file-flow.ts#OPENED_FILE_KNOWN` | -- | const OPENED_FILE_KNOWN = |
| `pageBuiltAt` | file only | function | `src/framework/single-html-shell/document-file-flow.ts#pageBuiltAt` | -- | function pageBuiltAt(): string \| null |
| `pngOrNotification` | file only | function | `src/framework/single-html-shell/document-file-flow.ts#pngOrNotification` | -- | async function pngOrNotification(hands: Pick<DocumentFileFlowHands, 'raiseNotification'>, seam: Rasterizer, scene: ExportScene): Promise<Uint8Array \| null> |
| `readPageBuiltAt` | file only | function | `src/framework/single-html-shell/document-file-flow.ts#readPageBuiltAt` | -- | function readPageBuiltAt(): string \| null |
| `refusalBeforeReplacing` | file only | function | `src/framework/single-html-shell/document-file-flow.ts#refusalBeforeReplacing` | -- | function refusalBeforeReplacing( road: ReopenCheckRoad, permission: Pick<ReopenPermission, 'canDiscardUnsavedEdits' \| 'expectedStamp'>, ): ReopenRefusal \| null |
| `refusalOfDecoding` | file only | function | `src/framework/single-html-shell/document-file-flow.ts#refusalOfDecoding` | -- | function refusalOfDecoding(decoded: DecodedIntake \| RefusedIntake \| UnreadableFile \| BrokenIntake): ReopenRefusal \| null |
| `REOPEN_BROKE_MESSAGE` | file only | const | `src/framework/single-html-shell/document-file-flow.ts#REOPEN_BROKE_MESSAGE` | -- | const REOPEN_BROKE_MESSAGE = 'GRS did not reopen the file: the reopen broke partway for an unexpected reason, and the reopen changed nothing' |
| `ReopenCheckRoad` | file only | interface | `src/framework/single-html-shell/document-file-flow.ts#ReopenCheckRoad` | -- | interface ReopenCheckRoad |
| `reopenIntakeOf` | file only | function | `src/framework/single-html-shell/document-file-flow.ts#reopenIntakeOf` | -- | function reopenIntakeOf(intake: DecodedIntake, removesMissingReferences: boolean \| null): DecodedIntake \| ReopenRefusal |
| `ReopenReason` | file only | type | `src/framework/single-html-shell/document-file-flow.ts#ReopenReason` | -- | type ReopenReason = ReopenRefusal['reason'] |
| `ReopenRefusal` | file only | type | `src/framework/single-html-shell/document-file-flow.ts#ReopenRefusal` | -- | type ReopenRefusal = Extract<ReopenApplied, { readonly isReplaced: false }> |
| `reopenRefused` | file only | function | `src/framework/single-html-shell/document-file-flow.ts#reopenRefused` | -- | function reopenRefused(reason: ReopenReason, what: string, refusals?: ReopenRefusal['refusals']): ReopenRefusal |
| `STARTUP_TEMPLATE_ELEMENT_ID` | file only | const | `src/framework/single-html-shell/document-file-flow.ts#STARTUP_TEMPLATE_ELEMENT_ID` | -- | const STARTUP_TEMPLATE_ELEMENT_ID: string = startupTemplateManifest.containerElementId |
| `tellUnlisted` | file only | function | `src/framework/single-html-shell/document-file-flow.ts#tellUnlisted` | -- | function tellUnlisted(hands: Pick<DocumentFileFlowHands, 'raiseNotification'>, count: number): void |
| `UNLISTED_REASON` | file only | const | `src/framework/single-html-shell/document-file-flow.ts#UNLISTED_REASON` | -- | const UNLISTED_REASON: NotificationReason = 'RS-15' |
| `answerOpenChoice` | file only | function | `src/framework/single-html-shell/document-open-flow.ts#answerOpenChoice` | -- | function answerOpenChoice(hands: DocumentFileFlowHands, openChoice: OpenChoice, frame: FrameValues \| null): void |
| `AppliedPlaces` | file only | type | `src/framework/single-html-shell/document-open-flow.ts#AppliedPlaces` | -- | type AppliedPlaces = (place: DatePlace, converted: ScheduleData) => boolean |
| `appliedPlacesOf` | file only | function | `src/framework/single-html-shell/document-open-flow.ts#appliedPlacesOf` | -- | function appliedPlacesOf(current: ScheduleData, choice: ApplyChoice, format: ImportRequest['format'] = 'grsJson'): AppliedPlaces |
| `ApplyChoice` | file only | type | `src/framework/single-html-shell/document-open-flow.ts#ApplyChoice` | -- | type ApplyChoice = 'replace' \| 'merge' \| 'baseline' |
| `asOpenedForTheCheck` | file only | function | `src/framework/single-html-shell/document-open-flow.ts#asOpenedForTheCheck` | -- | function asOpenedForTheCheck(incoming: Document): Document |
| `ConversionTelling` | file only | interface | `src/framework/single-html-shell/document-open-flow.ts#ConversionTelling` | -- | interface ConversionTelling |
| `convertedAsOpened` | file only | function | `src/framework/single-html-shell/document-open-flow.ts#convertedAsOpened` | -- | function convertedAsOpened(incoming: Document): ConvertedDateTimes |
| `ConvertedDateTimes` | file only | interface | `src/framework/single-html-shell/document-open-flow.ts#ConvertedDateTimes` | -- | interface ConvertedDateTimes |
| `convertedForApplying` | file only | function | `src/framework/single-html-shell/document-open-flow.ts#convertedForApplying` | -- | function convertedForApplying( telling: ConversionTelling, incoming: Document, applying: { readonly current: Document; readonly choice: OpenChoice; readonly ... |
| `ConvertedWithinRange` | file only | interface | `src/framework/single-html-shell/document-open-flow.ts#ConvertedWithinRange` | -- | interface ConvertedWithinRange |
| `convertedWithinRange` | file only | function | `src/framework/single-html-shell/document-open-flow.ts#convertedWithinRange` | -- | function convertedWithinRange( hands: Pick<DocumentFileFlowHands, 'settingsLimitsOf'>, telling: ConversionTelling, incoming: Document, applying: Parameters<t... |
| `documentAsOpened` | file only | function | `src/framework/single-html-shell/document-open-flow.ts#documentAsOpened` | -- | function documentAsOpened(document: Document): Document |
| `NOT_NEWER` | file only | const | `src/framework/single-html-shell/document-open-flow.ts#NOT_NEWER` | -- | const NOT_NEWER: OpenedReading = { isNewerFormat: false } |
| `openDocumentIntoHold` | file only | function | `src/framework/single-html-shell/document-open-flow.ts#openDocumentIntoHold` | -- | async function openDocumentIntoHold( outer: DocumentFileFlowHands, flow: OpeningFlow, store: FileStore \| null, route: OpenRoute, handed: HandedImport \| null ... |
| `OpenedReading` | file only | interface | `src/framework/single-html-shell/document-open-flow.ts#OpenedReading` | -- | interface OpenedReading |
| `ReadingTally` | file only | interface | `src/framework/single-html-shell/document-open-flow.ts#ReadingTally` | -- | interface ReadingTally |
| `readingTallyOf` | file only | function | `src/framework/single-html-shell/document-open-flow.ts#readingTallyOf` | -- | function readingTallyOf(outer: DocumentFileFlowHands, isHandedDocument: boolean): ReadingTally |
| `reopenDocumentIntoHold` | file only | function | `src/framework/single-html-shell/document-open-flow.ts#reopenDocumentIntoHold` | -- | async function reopenDocumentIntoHold( hands: DocumentFileFlowHands, flow: OpeningFlow, store: FileStore, ): Promise<void> |
| `reopenOpenedFileForAgent` | file only | function | `src/framework/single-html-shell/document-open-flow.ts#reopenOpenedFileForAgent` | -- | async function reopenOpenedFileForAgent(road: ReopenRoad, permission: ReopenPermission): Promise<ReopenApplied> |
| `ReopenRoad` | file only | interface | `src/framework/single-html-shell/document-open-flow.ts#ReopenRoad` | -- | interface ReopenRoad |
| `ReportedCount` | file only | type | `src/framework/single-html-shell/document-open-flow.ts#ReportedCount` | -- | type ReportedCount = ReportedLines['reportedCounts'][number] & { readonly insertedValues?: InsertedValues } |
| `ReportedLines` | file only | type | `src/framework/single-html-shell/document-open-flow.ts#ReportedLines` | -- | type ReportedLines = Omit<DocumentOpenApplied, 'type' \| 'openedFileName' \| 'openChoice' \| 'isHandedDocument'> |
| `takeInHandedDocument` | file only | function | `src/framework/single-html-shell/document-open-flow.ts#takeInHandedDocument` | -- | async function takeInHandedDocument( hands: DocumentFileFlowHands, flow: OpeningFlow, incoming: Document, firstReading?: HandedFirstReading, onAsked: (asked:... |
| `tellImportReport` | file only | function | `src/framework/single-html-shell/document-open-flow.ts#tellImportReport` | -- | function tellImportReport({ hands, insertValues }: Pick<ReadingTally, 'hands' \| 'insertValues'>, report: ImportReport): void |
| `tellOpenedReading` | file only | function | `src/framework/single-html-shell/document-open-flow.ts#tellOpenedReading` | -- | function tellOpenedReading(hands: Pick<DocumentFileFlowHands, 'raiseNotification'>, reading: OpenedReading, openChoice: OpenChoice): void |
| `withDateTimesConverted` | file only | function | `src/framework/single-html-shell/document-open-flow.ts#withDateTimesConverted` | -- | function withDateTimesConverted( incoming: Document, toZone: string, fromMinutes: number, isAppliedPlace: AppliedPlaces = isEveryPlaceApplied, |
| `agentHolderOf` | file only | function | `src/framework/single-html-shell/document-write-gate.ts#agentHolderOf` | -- | function agentHolderOf(holder: DocumentHolder, onApplied: () => void): DocumentHolder |
| `changeAudienceOf` | file only | function | `src/framework/single-html-shell/document-write-gate.ts#changeAudienceOf` | -- | function changeAudienceOf(partsOf: () => FrameLoopParts, changeWatchers: Parameters<typeof notifyChangeWatchers>[0]): ChangeAudience |
| `DOCUMENT_EDIT_APPLIED` | file only | const | `src/framework/single-html-shell/document-write-gate.ts#DOCUMENT_EDIT_APPLIED` | -- | const DOCUMENT_EDIT_APPLIED: SessionEvent = { type: 'documentEditApplied', isBackToSavedDocument: false } |
| `documentHolderOf` | file only | function | `src/framework/single-html-shell/document-write-gate.ts#documentHolderOf` | -- | function documentHolderOf(first: Document, partsOf: () => FrameLoopParts, stampWatermark: () => void): DocumentHolder |
| `EDITED_BY_SCREEN` | file only | const | `src/framework/single-html-shell/document-write-gate.ts#EDITED_BY_SCREEN` | -- | const EDITED_BY_SCREEN = 'user' |
| `forgetReplacedDocument` | file only | function | `src/framework/single-html-shell/document-write-gate.ts#forgetReplacedDocument` | -- | function forgetReplacedDocument(hands: Pick<FrameLoopHands, 'readSession' \| 'sendToSession'>): void |
| `HISTORY_LIMITS` | file only | const | `src/framework/single-html-shell/document-write-gate.ts#HISTORY_LIMITS` | -- | const HISTORY_LIMITS: HistoryLimits = |
| `historyStepsOf` | file only | function | `src/framework/single-html-shell/document-write-gate.ts#historyStepsOf` | -- | function historyStepsOf( replaceAt: (call: ReplacementCall, expectedStamp: Document['documentStamp']) => ReplaceOutcome, ): NonNullable<AgentApiWiring['histo... |
| `keptParentTasksHoldOf` | file only | function | `src/framework/single-html-shell/document-write-gate.ts#keptParentTasksHoldOf` | -- | function keptParentTasksHoldOf() |
| `placeWithTop` | file only | function | `src/framework/single-html-shell/document-write-gate.ts#placeWithTop` | -- | function placeWithTop(drawnFrom: ScrollPlace, top: Pick<ScrollPlace, 'topEdgeTaskGroupId' \| 'topEdgeTaskGroupOffsetPercent'>): ScrollPlace |
| `pruneChoiceTo` | file only | function | `src/framework/single-html-shell/document-write-gate.ts#pruneChoiceTo` | -- | function pruneChoiceTo(hands: Pick<FrameLoopHands, 'readSession' \| 'sendToSession'>, remainingObjects: Selection, chosenTaskGroups = hands.readSession().sele... |
| `refusedMergeItemsHoldOf` | file only | function | `src/framework/single-html-shell/document-write-gate.ts#refusedMergeItemsHoldOf` | -- | function refusedMergeItemsHoldOf() |
| `refusedSlopeLimitHoldOf` | file only | function | `src/framework/single-html-shell/document-write-gate.ts#refusedSlopeLimitHoldOf` | -- | function refusedSlopeLimitHoldOf() |
| `replaceHeldDocument` | file only | function | `src/framework/single-html-shell/document-write-gate.ts#replaceHeldDocument` | -- | function replaceHeldDocument(parts: FrameLoopParts, call: ReplacementCall, onReplaced?: () => void): boolean |
| `replaceHeldDocumentAt` | file only | function | `src/framework/single-html-shell/document-write-gate.ts#replaceHeldDocumentAt` | -- | function replaceHeldDocumentAt( parts: FrameLoopParts, call: ReplacementCall, expectedStamp: Document['documentStamp'], onReplaced?: () => void, ): ReplaceOu... |
| `scrollPlaceWrites` | file only | function | `src/framework/single-html-shell/document-write-gate.ts#scrollPlaceWrites` | -- | function scrollPlaceWrites(place: ScrollPlace, zoom: FrameValues['unstoredZoom']): readonly DocumentCommand[] |
| `settingsLimitsOf` | file only | function | `src/framework/single-html-shell/document-write-gate.ts#settingsLimitsOf` | -- | function settingsLimitsOf(frame: FrameValues \| null): SettingsLimits |
| `tellKeptParentTasks` | file only | function | `src/framework/single-html-shell/document-write-gate.ts#tellKeptParentTasks` | -- | function tellKeptParentTasks( hands: Pick<FrameLoopParts, 'raiseNotification' \| 'keptParentTasks' \| 'readSession'>, moves: KeptParentTaskMoves, schedule: Doc... |
| `tooDeepTaskGroupHoldOf` | file only | function | `src/framework/single-html-shell/document-write-gate.ts#tooDeepTaskGroupHoldOf` | -- | function tooDeepTaskGroupHoldOf() |
| `undoneStepCount` | file only | function | `src/framework/single-html-shell/document-write-gate.ts#undoneStepCount` | -- | function undoneStepCount<TStep>(history: EditHistory<TStep>): number |
| `writeDocument` | file only | function | `src/framework/single-html-shell/document-write-gate.ts#writeDocument` | -- | function writeDocument( parts: FrameLoopParts, commands: readonly DocumentCommand[], frame: FrameValues, isSettlingFieldCommit = false, |
| `writeScrollPlace` | file only | function | `src/framework/single-html-shell/document-write-gate.ts#writeScrollPlace` | -- | function writeScrollPlace(hands: Pick<FrameLoopHands, 'writeDocument'>, place: ScrollPlace, frame: FrameValues): void |
| `DocumentLayoutInputs` | file only | type | `src/framework/single-html-shell/drawn-picture-hold.ts#DocumentLayoutInputs` | -- | type DocumentLayoutInputs = Pick<PictureInputs, 'schedule' \| 'settings' \| 'regions' \| 'taskGroupControlsHeightPx' \| 'shownTaskUids'> |
| `DrawnPicture` | file only | interface | `src/framework/single-html-shell/drawn-picture-hold.ts#DrawnPicture` | -- | interface DrawnPicture |
| `drawnPictureHoldOf` | file only | function | `src/framework/single-html-shell/drawn-picture-hold.ts#drawnPictureHoldOf` | -- | function drawnPictureHoldOf() |
| `isSameData` | file only | function | `src/framework/single-html-shell/drawn-picture-hold.ts#isSameData` | -- | function isSameData(x: unknown, y: unknown): boolean |
| `isSameDocumentLayoutInputs` | file only | function | `src/framework/single-html-shell/drawn-picture-hold.ts#isSameDocumentLayoutInputs` | -- | function isSameDocumentLayoutInputs(a: DocumentLayoutInputs, b: DocumentLayoutInputs): boolean |
| `isSamePictureInputs` | file only | function | `src/framework/single-html-shell/drawn-picture-hold.ts#isSamePictureInputs` | -- | function isSamePictureInputs(a: PictureInputs, b: PictureInputs): boolean |
| `isSameRecord` | file only | function | `src/framework/single-html-shell/drawn-picture-hold.ts#isSameRecord` | -- | function isSameRecord( a: object, b: object, isSame: (x: unknown, y: unknown, key: string) => boolean = Object.is, |
| `isSameScreenRegions` | file only | function | `src/framework/single-html-shell/drawn-picture-hold.ts#isSameScreenRegions` | -- | function isSameScreenRegions(a: ScreenRegions, b: ScreenRegions): boolean |
| `isSameSettingsApartFrom` | file only | function | `src/framework/single-html-shell/drawn-picture-hold.ts#isSameSettingsApartFrom` | -- | function isSameSettingsApartFrom( a: DocumentSettings, b: DocumentSettings, alsoApart: ReadonlySet<string> = NO_FIELD_BUT_THE_VIEW_PLACE, |
| `LentDocumentLayout` | file only | interface | `src/framework/single-html-shell/drawn-picture-hold.ts#LentDocumentLayout` | -- | interface LentDocumentLayout |
| `PictureInputs` | file only | interface | `src/framework/single-html-shell/drawn-picture-hold.ts#PictureInputs` | -- | interface PictureInputs |
| `exportScene` | file only | function | `src/framework/single-html-shell/export-scene.ts#exportScene` | -- | function exportScene(parts: FrameLoopParts): ExportSceneWithCapStop \| null |
| `ExportSceneWithCapStop` | file only | type | `src/framework/single-html-shell/export-scene.ts#ExportSceneWithCapStop` | -- | type ExportSceneWithCapStop = ExportScene & { readonly capStopTaskGroupId: string \| null } |
| `askTimeShift` | file only | function | `src/framework/single-html-shell/field-entry.ts#askTimeShift` | -- | function askTimeShift(hands: Pick<FieldEntryHands, 'readHeld' \| 'readSession' \| 'sendToSession'>, frame: FrameValues, minutes: number): void |
| `askWholeScheduleShift` | file only | function | `src/framework/single-html-shell/field-entry.ts#askWholeScheduleShift` | -- | function askWholeScheduleShift( hands: Pick<FieldEntryHands, 'readHeld' \| 'readSession' \| 'sendToSession'>, frame: FrameValues, newStartDay: string, ): void |
| `CHOICE_MOVED` | file only | const | `src/framework/single-html-shell/field-entry.ts#CHOICE_MOVED` | -- | const CHOICE_MOVED: SessionEvent = { type: 'choiceMoved' } |
| `drainFieldEditPhaseChanges` | file only | function | `src/framework/single-html-shell/field-entry.ts#drainFieldEditPhaseChanges` | -- | function drainFieldEditPhaseChanges(hands: Pick<FieldEntryHands, 'screen' \| 'sendToSession'>, frame: FrameValues \| null): void |
| `FIELD_FOCUS_WITHDRAWING_KEYS` | file only | const | `src/framework/single-html-shell/field-entry.ts#FIELD_FOCUS_WITHDRAWING_KEYS` | -- | const FIELD_FOCUS_WITHDRAWING_KEYS: ReadonlySet<string> = new Set([KEY.escape, 'Tab']) |
| `FIELD_FOCUS_WITHDRAWN` | file only | const | `src/framework/single-html-shell/field-entry.ts#FIELD_FOCUS_WITHDRAWN` | -- | const FIELD_FOCUS_WITHDRAWN: SessionEvent = { type: 'fieldFocusWithdrawn' } |
| `FIELD_ROW_OF_IN_PLACE_TARGET` | file only | const | `src/framework/single-html-shell/field-entry.ts#FIELD_ROW_OF_IN_PLACE_TARGET` | -- | const FIELD_ROW_OF_IN_PLACE_TARGET: Readonly<Record<InPlaceKind, string>> = |
| `FieldEntryHands` | file only | type | `src/framework/single-html-shell/field-entry.ts#FieldEntryHands` | -- | type FieldEntryHands = Pick< |
| `FieldFocusRetries` | file only | type | `src/framework/single-html-shell/field-entry.ts#FieldFocusRetries` | -- | type FieldFocusRetries = ReturnType<typeof fieldFocusRetriesOf> |
| `fieldFocusRetriesOf` | file only | function | `src/framework/single-html-shell/field-entry.ts#fieldFocusRetriesOf` | -- | function fieldFocusRetriesOf(hands: FieldEntryHands) |
| `isCreatedNameEndedIn` | file only | function | `src/framework/single-html-shell/field-entry.ts#isCreatedNameEndedIn` | -- | function isCreatedNameEndedIn(session: ScreenSession): boolean |
| `isFieldFocusWanted` | file only | function | `src/framework/single-html-shell/field-entry.ts#isFieldFocusWanted` | -- | function isFieldFocusWanted(hands: FieldEntryHands): boolean |
| `issueCalendarCommand` | file only | function | `src/framework/single-html-shell/field-entry.ts#issueCalendarCommand` | -- | function issueCalendarCommand(hands: CalendarCommandHands, command: CalendarCommand, frame: FrameValues): void |
| `isTimeShiftWrite` | file only | function | `src/framework/single-html-shell/field-entry.ts#isTimeShiftWrite` | -- | function isTimeShiftWrite(writes: readonly (readonly DocumentCommand[])[]): boolean |
| `noteChoiceMoved` | file only | function | `src/framework/single-html-shell/field-entry.ts#noteChoiceMoved` | -- | function noteChoiceMoved(hands: Pick<FieldEntryHands, 'sendToSession'>, frame: FrameValues \| null): void |
| `spendFieldCommit` | file only | function | `src/framework/single-html-shell/field-entry.ts#spendFieldCommit` | -- | function spendFieldCommit(hands: FieldEntryHands, frame: FrameValues): boolean |
| `tryWantedFieldBeforeInput` | file only | function | `src/framework/single-html-shell/field-entry.ts#tryWantedFieldBeforeInput` | -- | function tryWantedFieldBeforeInput( hands: FieldEntryHands, fieldFocusRetries: Pick<FieldFocusRetries, 'focusWantedField'>, input: HumanInput, ): void |
| `ENTRY_REPEAT_TIME_ELAPSED` | file only | const | `src/framework/single-html-shell/frame-clock-wakes.ts#ENTRY_REPEAT_TIME_ELAPSED` | -- | const ENTRY_REPEAT_TIME_ELAPSED: SessionEvent = { type: 'entryRepeatTimeElapsed' } |
| `FrameClockWakes` | file only | type | `src/framework/single-html-shell/frame-clock-wakes.ts#FrameClockWakes` | -- | type FrameClockWakes = ReturnType<typeof frameClockWakesOf> |
| `FrameClockWakesHands` | file only | type | `src/framework/single-html-shell/frame-clock-wakes.ts#FrameClockWakesHands` | -- | type FrameClockWakesHands = Pick< |
| `frameClockWakesOf` | file only | function | `src/framework/single-html-shell/frame-clock-wakes.ts#frameClockWakesOf` | -- | function frameClockWakesOf(hands: FrameClockWakesHands) |
| `notificationTimersOf` | file only | function | `src/framework/single-html-shell/frame-clock-wakes.ts#notificationTimersOf` | -- | function notificationTimersOf(hands: Pick<FrameLoopHands, 'readEnvironment' \| 'sendToSession' \| 'ask'>) |
| `repeatTimesOfHeldEntry` | file only | function | `src/framework/single-html-shell/frame-clock-wakes.ts#repeatTimesOfHeldEntry` | -- | function repeatTimesOfHeldEntry(): RepeatTimes |
| `AgentApiSeams` | file only | type | `src/framework/single-html-shell/frame-loop.ts#AgentApiSeams` | -- | type AgentApiSeams = Omit<AgentApiWiring, 'writerName' \| 'schemaVersion'> |
| `AgentApiWiring` | file only | type | `src/framework/single-html-shell/frame-loop.ts#AgentApiWiring` | -- | type AgentApiWiring = Parameters<typeof installAgentApi>[0] |
| `CONFIRMATION_MANNER` | file only | const | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#CONFIRMATION_MANNER` | -- | const CONFIRMATION_MANNER = 'NT-7' |
| `ConfirmationQuestion` | file only | type | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#ConfirmationQuestion` | -- | type ConfirmationQuestion = FileFlowQuestion['question'] |
| `discardQuestionOf` | file only | function | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#discardQuestionOf` | -- | function discardQuestionOf(projectTitle: string \| null): FileFlowQuestion |
| `dualCursorFollowingIn` | file only | function | `src/use-case/advance-screen-session/session-readings.ts#dualCursorFollowingIn` | -- | function dualCursorFollowingIn(session: ScreenSession): DualCursorSide \| null |
| `FOCUS_ON_DOCUMENT_BODY` | file only | const | `src/framework/single-html-shell/interaction-record.ts#FOCUS_ON_DOCUMENT_BODY` | -- | const FOCUS_ON_DOCUMENT_BODY = 'body' |
| `FrameEnvironment` | file only | interface | `src/framework/single-html-shell/frame-loop.ts#FrameEnvironment` | -- | interface FrameEnvironment |
| `FrameLoop` | file only | interface | `src/framework/single-html-shell/frame-loop.ts#FrameLoop` | -- | interface FrameLoop |
| `frameLoop` | file only | function | `src/framework/single-html-shell/frame-loop.ts#frameLoop` | -- | function frameLoop( surface: SvgSurface, first: Document, env: FrameEnvironment, screen?: ScreenWiring, files?: FileStore, showPointerShape?: ShowPointerShap... |
| `FrameLoopHands` | file only | interface | `src/framework/single-html-shell/frame-loop.ts#FrameLoopHands` | -- | interface FrameLoopHands |
| `FrameLoopParts` | file only | interface | `src/framework/single-html-shell/frame-loop.ts#FrameLoopParts` | -- | interface FrameLoopParts extends FrameLoopHands |
| `FrameValues` | file only | interface | `src/framework/single-html-shell/frame-loop.ts#FrameValues` | -- | interface FrameValues |
| `FullScreenHost` | file only | interface | `src/framework/single-html-shell/frame-loop.ts#FullScreenHost` | -- | interface FullScreenHost |
| `HandedImport` | file only | interface | `src/framework/single-html-shell/frame-loop.ts#HandedImport` | -- | interface HandedImport |
| `HEIGHT_CEILING_REASON` | file only | const | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#HEIGHT_CEILING_REASON` | -- | const HEIGHT_CEILING_REASON: NotificationReason = 'RS-43' |
| `HeldDocumentCall` | file only | type | `src/framework/single-html-shell/frame-loop.ts#HeldDocumentCall` | -- | type HeldDocumentCall = Extract<ReplacementCall, { readonly row: 'RD-6' }> |
| `ImportRefusals` | file only | type | `src/framework/single-html-shell/frame-loop.ts#ImportRefusals` | -- | type ImportRefusals = NonNullable<Extract<ReopenApplied, { readonly isReplaced: false }>['refusals']> |
| `isQuestionAskedIn` | file only | function | `src/use-case/advance-screen-session/session-readings.ts#isQuestionAskedIn` | -- | function isQuestionAskedIn(session: ScreenSession): boolean |
| `isSameEnvironment` | file only | function | `src/framework/single-html-shell/frame-run.ts#isSameEnvironment` | -- | function isSameEnvironment(one: FrameEnvironment, other: FrameEnvironment): boolean |
| `isSizeSettled` | file only | function | `src/framework/single-html-shell/frame-run.ts#isSizeSettled` | -- | function isSizeSettled(env: FrameEnvironment): boolean |
| `MergeCandidateLine` | file only | type | `src/framework/single-html-shell/frame-loop.ts#MergeCandidateLine` | -- | type MergeCandidateLine = NonNullable<ScreenViewReadings['mergeCandidates']>[number] |
| `MergeChoices` | file only | type | `src/framework/single-html-shell/frame-loop.ts#MergeChoices` | -- | type MergeChoices = NonNullable<Parameters<typeof importDocument>[0]['merge']> |
| `MergeMapping` | file only | type | `src/framework/single-html-shell/frame-loop.ts#MergeMapping` | -- | type MergeMapping = NonNullable<MergeChoices['mapping']> |
| `NOT_STORED_SCROLLBAR_SIZES` | file only | const | `src/framework/single-html-shell/frame-loop.ts#NOT_STORED_SCROLLBAR_SIZES` | -- | const NOT_STORED_SCROLLBAR_SIZES: |
| `NOTHING_TO_DO_REASON` | file only | const | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#NOTHING_TO_DO_REASON` | -- | const NOTHING_TO_DO_REASON: NotificationReason = 'RS-27' |
| `NOTIFICATION_REASON_OF_RASTER_FAULT` | file only | const | `src/framework/single-html-shell/outcome-notifications-and-questions.ts#NOTIFICATION_REASON_OF_RASTER_FAULT` | -- | const NOTIFICATION_REASON_OF_RASTER_FAULT: Readonly<Record<RasterFaultReason, NotificationReason>> = |
| `notificationReasonOfRefusals` | file only | function | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#notificationReasonOfRefusals` | -- | function notificationReasonOfRefusals(refusals: readonly Refusal[]): NotificationReason |
| `noWorkingWeekdayReason` | file only | function | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#noWorkingWeekdayReason` | -- | function noWorkingWeekdayReason(hasNoWorkingWeekday: boolean): StartupNotificationReason \| null |
| `OPEN_CHOOSER_ROW` | file only | const | `src/use-case/advance-screen-session/session-readings.ts#OPEN_CHOOSER_ROW` | -- | const OPEN_CHOOSER_ROW: FileFlowSurfaceName = 'U-56' |
| `openSurfaceNameIn` | file only | function | `src/use-case/advance-screen-session/session-readings.ts#openSurfaceNameIn` | -- | function openSurfaceNameIn(session: ScreenSession): string \| null |
| `panelShowingIn` | file only | function | `src/use-case/advance-screen-session/session-readings.ts#panelShowingIn` | -- | function panelShowingIn(session: ScreenSession): PanelShowing |
| `PointerFacing` | file only | type | `src/framework/single-html-shell/pointer-shape.ts#PointerFacing` | -- | type PointerFacing = 'start' \| 'end' |
| `pointerImageOf` | file only | function | `src/framework/single-html-shell/pointer-shape.ts#pointerImageOf` | -- | function pointerImageOf( row: PointerRow, facing: PointerFacing = 'start', |
| `PointerRow` | file only | type | `src/framework/single-html-shell/pointer-shape.ts#PointerRow` | -- | type PointerRow = \| 'PK-1' \| 'PK-3' \| 'PK-4' \| 'PK-5' \| 'PK-7' \| 'PK-8' \| 'PK-9' \| 'PK-10' \| 'PK-11' \| 'PK-12' \| 'PK-13' |
| `pointerRowOf` | file only | function | `src/framework/single-html-shell/pointer-shape.ts#pointerRowOf` | -- | function pointerRowOf(hit: Grabbed \| null, isArmed: boolean): PointerRow \| null |
| `PointerShape` | file only | type | `src/framework/single-html-shell/pointer-shape.ts#PointerShape` | -- | type PointerShape = \| 'default' \| 'copy' \| 'grabbing' \| 'grab' \| 'pointer' \| 'col-resize' \| 'move' \| 'ew-resize' \| 'ns-resize' \| 'nwse-resize' \| 'nesw-resize' |
| `ReopenApplied` | file only | type | `src/framework/single-html-shell/frame-loop.ts#ReopenApplied` | -- | type ReopenApplied = Awaited<ReturnType<ReopenRoadOf>> |
| `ReopenPermission` | file only | type | `src/framework/single-html-shell/frame-loop.ts#ReopenPermission` | -- | type ReopenPermission = Parameters<ReopenRoadOf>[0] |
| `ReopenRoadOf` | file only | type | `src/framework/single-html-shell/frame-loop.ts#ReopenRoadOf` | -- | type ReopenRoadOf = NonNullable<AgentApiSeams['reopenOpenedFile']> |
| `ScreenLink` | file only | interface | `src/framework/single-html-shell/frame-loop.ts#ScreenLink` | -- | interface ScreenLink |
| `ScreenWiring` | file only | interface | `src/framework/single-html-shell/frame-loop.ts#ScreenWiring` | -- | interface ScreenWiring |
| `SEAM_ABSENT_REASON` | file only | const | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#SEAM_ABSENT_REASON` | -- | const SEAM_ABSENT_REASON: NotificationReason = 'RS-3' |
| `selectedObjectsIn` | file only | function | `src/use-case/advance-screen-session/session-readings.ts#selectedObjectsIn` | -- | function selectedObjectsIn(session: ScreenSession): Selection |
| `ShowPointerShape` | file only | type | `src/framework/single-html-shell/pointer-shape.ts#ShowPointerShape` | -- | type ShowPointerShape = (shape: PointerShape \| null) => void |
| `STACK_SAFETY_CAP_REASON` | file only | const | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#STACK_SAFETY_CAP_REASON` | -- | const STACK_SAFETY_CAP_REASON: NotificationReason = 'RS-24' |
| `standingNotificationsIn` | file only | function | `src/use-case/advance-screen-session/session-readings.ts#standingNotificationsIn` | -- | function standingNotificationsIn(session: ScreenSession): readonly StandingNotification[] |
| `UnstoredZoom` | file only | type | `src/framework/single-html-shell/frame-loop.ts#UnstoredZoom` | -- | type UnstoredZoom = NonNullable<InputContext['unstoredZoom']> |
| `watchScrollbarProbe` | file only | function | `src/framework/single-html-shell/frame-loop.ts#watchScrollbarProbe` | -- | function watchScrollbarProbe(probe: Element, probeOuterPx: number, startupDefaultPx: number, floorPx: number, onThickness: () => void): () => number |
| `WATERMARK_UNLOCK_DIGEST` | file only | const | `src/framework/single-html-shell/watermark-unlock.ts#WATERMARK_UNLOCK_DIGEST` | -- | const WATERMARK_UNLOCK_DIGEST: |
| `WATERMARK_UNLOCK_ROW` | file only | const | `src/framework/single-html-shell/watermark-unlock.ts#WATERMARK_UNLOCK_ROW` | -- | const WATERMARK_UNLOCK_ROW = 'U-60' |
| `ask` | file only | function | `src/framework/single-html-shell/frame-run.ts#ask` | -- | function ask(parts: FrameLoopParts): void |
| `beneathAndMarqueeOverlayShowerOf` | file only | function | `src/framework/single-html-shell/frame-run.ts#beneathAndMarqueeOverlayShowerOf` | -- | function beneathAndMarqueeOverlayShowerOf(surface: SvgSurface): (beneath: ShownBeneathPicture, overlaySvg: string) => () => string |
| `drawReplacedDocument` | file only | function | `src/framework/single-html-shell/frame-run.ts#drawReplacedDocument` | -- | function drawReplacedDocument(parts: FrameLoopParts): void |
| `environmentForRegionsOf` | file only | function | `src/framework/single-html-shell/frame-run.ts#environmentForRegionsOf` | -- | function environmentForRegionsOf(environment: FrameEnvironment, propertiesPanelWidthPx: number, isScheduleFiltered: boolean): ScreenEnvironment |
| `frameValuesHoldOf` | file only | function | `src/framework/single-html-shell/frame-run.ts#frameValuesHoldOf` | -- | function frameValuesHoldOf() |
| `owedOnNextFrameHoldOf` | file only | function | `src/framework/single-html-shell/frame-run.ts#owedOnNextFrameHoldOf` | -- | function owedOnNextFrameHoldOf() |
| `owePartReread` | file only | function | `src/framework/single-html-shell/frame-run.ts#owePartReread` | -- | function owePartReread(parts: FrameLoopParts): void |
| `panelFaceChangeWidthResetHoldOf` | file only | function | `src/framework/single-html-shell/frame-run.ts#panelFaceChangeWidthResetHoldOf` | -- | function panelFaceChangeWidthResetHoldOf() |
| `receiveInputOnDrawnDocument` | file only | function | `src/framework/single-html-shell/frame-run.ts#receiveInputOnDrawnDocument` | -- | function receiveInputOnDrawnDocument(parts: FrameLoopParts, input: HumanInput): void |
| `runFrame` | file only | function | `src/framework/single-html-shell/frame-run.ts#runFrame` | -- | function runFrame(parts: FrameLoopParts, lent: LentDocumentLayout \| null = null): void |
| `screenViewReadingsOf` | file only | function | `src/framework/single-html-shell/frame-run.ts#screenViewReadingsOf` | -- | function screenViewReadingsOf( held: Document, regions: ScreenRegions, layout: LayoutInView, heldWhole: HeldWholes \| null, taken: ScreenViewReadingsTaken, ):... |
| `ScreenViewReadingsTaken` | file only | interface | `src/framework/single-html-shell/frame-run.ts#ScreenViewReadingsTaken` | -- | interface ScreenViewReadingsTaken extends Pick< ScreenViewReadings, 'pointer' \| 'pointerRestedMs' \| 'hintTargetDwellMs' \| 'iconUnderPointer' \| 'isPointerOnHe... |
| `shownTooltipAndNotificationsHoldOf` | file only | function | `src/framework/single-html-shell/frame-run.ts#shownTooltipAndNotificationsHoldOf` | -- | function shownTooltipAndNotificationsHoldOf() |
| `toldStackSafetyCapStopHoldOf` | file only | function | `src/framework/single-html-shell/frame-run.ts#toldStackSafetyCapStopHoldOf` | -- | function toldStackSafetyCapStopHoldOf() |
| `watermarkNameAndTimeHoldOf` | file only | function | `src/framework/single-html-shell/frame-run.ts#watermarkNameAndTimeHoldOf` | -- | function watermarkNameAndTimeHoldOf() |
| `zoomEntranceEndsHoldOf` | file only | function | `src/framework/single-html-shell/frame-run.ts#zoomEntranceEndsHoldOf` | -- | function zoomEntranceEndsHoldOf() |
| `HeldPressPreviewHands` | file only | type | `src/framework/single-html-shell/held-press-preview.ts#HeldPressPreviewHands` | -- | type HeldPressPreviewHands = Pick<FrameLoopHands, 'readSession' \| 'readHeld' \| 'readValues' \| 'settingsLimitsOf'> |
| `heldPropertiesPanelWidthPxOf` | file only | function | `src/framework/single-html-shell/held-press-preview.ts#heldPropertiesPanelWidthPxOf` | -- | function heldPropertiesPanelWidthPxOf( press: PointerPress \| null, at: Point \| null, context: InputContext, ): number \| null |
| `isLeavingTaskGroupLanes` | file only | function | `src/framework/single-html-shell/held-press-preview.ts#isLeavingTaskGroupLanes` | -- | function isLeavingTaskGroupLanes(propertiesPanelWidthPx: number, regions: ScreenRegions): boolean |
| `marqueeRect` | file only | function | `src/framework/single-html-shell/held-press-preview.ts#marqueeRect` | -- | function marqueeRect( press: PointerPress \| null, at: Point \| null, ): ScreenRect \| null |
| `previewOfHeldPress` | file only | function | `src/framework/single-html-shell/held-press-preview.ts#previewOfHeldPress` | -- | function previewOfHeldPress( hands: HeldPressPreviewHands, press: PointerPress \| null, at: Point \| null, context: InputContext, frame: FrameValues, ): Docume... |
| `tentativeDependencyOf` | file only | function | `src/framework/single-html-shell/held-press-preview.ts#tentativeDependencyOf` | -- | function tentativeDependencyOf( hands: HeldPressPreviewHands, press: PointerPress \| null, at: Point \| null, document: Document, settings: DocumentSettings, l... |
| `collectInputContext` | file only | function | `src/framework/single-html-shell/input-context-collection.ts#collectInputContext` | -- | function collectInputContext( parts: FrameLoopParts, frame: FrameValues, isNotificationStanding: boolean = standingNotificationsIn(parts.readSession()).lengt... |
| `SEARCH_WORD_ROW` | file only | const | `src/framework/single-html-shell/input-context-collection.ts#SEARCH_WORD_ROW` | -- | const SEARCH_WORD_ROW = 'SV-2' |
| `applyHeldZoomNotches` | file only | function | `src/framework/single-html-shell/input-reception.ts#applyHeldZoomNotches` | -- | function applyHeldZoomNotches(parts: FrameLoopParts, frame: FrameValues): LentDocumentLayout \| null |
| `isBrowserDefaultStopped` | file only | function | `src/framework/single-html-shell/input-reception.ts#isBrowserDefaultStopped` | -- | function isBrowserDefaultStopped(parts: FrameLoopParts, input: HumanInput): boolean |
| `isUnpressedMove` | file only | function | `src/framework/single-html-shell/input-reception.ts#isUnpressedMove` | -- | function isUnpressedMove(parts: Pick<FrameLoopParts, 'pointerPress'>, input: HumanInput): boolean |
| `LANDING_MARK_CLEAR_ASKED` | file only | const | `src/framework/single-html-shell/input-reception.ts#LANDING_MARK_CLEAR_ASKED` | -- | const LANDING_MARK_CLEAR_ASKED: ScreenValuesEvent = { type: 'landingMarkClearAsked' } |
| `receiveInput` | file only | function | `src/framework/single-html-shell/input-reception.ts#receiveInput` | -- | function receiveInput(parts: FrameLoopParts, input: HumanInput): void |
| `takeTypedWindowInput` | file only | function | `src/framework/single-html-shell/input-reception.ts#takeTypedWindowInput` | -- | function takeTypedWindowInput(parts: FrameLoopParts): void |
| `zoomNotchHoldOf` | file only | function | `src/framework/single-html-shell/input-reception.ts#zoomNotchHoldOf` | -- | function zoomNotchHoldOf() |
| `InteractionRecorder` | file only | interface | `src/framework/single-html-shell/interaction-record.ts#InteractionRecorder` | -- | interface InteractionRecorder |
| `interactionRecorderOf` | file only | function | `src/framework/single-html-shell/interaction-record.ts#interactionRecorderOf` | -- | function interactionRecorderOf(hands: InteractionRecordHands): InteractionRecorder |
| `InteractionRecordHands` | file only | type | `src/framework/single-html-shell/interaction-record.ts#InteractionRecordHands` | -- | type InteractionRecordHands = Pick<FrameLoopHands, 'readSession' \| 'readEnvironment' \| 'screen' \| 'clipboard' \| 'sendFromFlow'> |
| `recordFrame` | file only | function | `src/framework/single-html-shell/interaction-record.ts#recordFrame` | -- | function recordFrame( hands: InteractionRecordHands, recorder: Pick<InteractionRecorder, 'appendRecordedLine'>, svg: string, drawnLayout: LayoutInView, ): void |
| `recordHappening` | file only | function | `src/framework/single-html-shell/interaction-record.ts#recordHappening` | -- | function recordHappening( hands: InteractionRecordHands, recorder: Pick<InteractionRecorder, 'appendRecordedLine'>, input: HumanInput, ): void |
| `recordLine` | file only | function | `src/framework/single-html-shell/interaction-record.ts#recordLine` | -- | function recordLine( hands: InteractionRecordHands, recorder: Pick<InteractionRecorder, 'appendRecordedLine'>, what: string, detail: string, ): void |
| `absentReferencesOf` | file only | function | `src/framework/single-html-shell/outcome-notifications-and-questions.ts#absentReferencesOf` | -- | function absentReferencesOf(incoming: Document): { readonly document: Document; readonly references: ImportReferences } |
| `AGENT_OPEN_FILE_ASKED` | file only | const | `src/framework/single-html-shell/outcome-notifications-and-questions.ts#AGENT_OPEN_FILE_ASKED` | -- | const AGENT_OPEN_FILE_ASKED: SessionEvent = |
| `areReferencesRemoved` | file only | function | `src/framework/single-html-shell/outcome-notifications-and-questions.ts#areReferencesRemoved` | -- | async function areReferencesRemoved( flow: { readonly askWhetherToRemoveMissingReferences: (items: readonly QuestionItem[]) => Promise<boolean> }, reading: P... |
| `askedMergeAnswers` | file only | function | `src/framework/single-html-shell/outcome-notifications-and-questions.ts#askedMergeAnswers` | -- | async function askedMergeAnswers( flow: { readonly askWhichFileToTakeFrom: (candidates: readonly MergeCandidateLine[]) => Promise<MergeMapping \| null> }, req... |
| `baselineQuestionAskerOf` | file only | function | `src/framework/single-html-shell/outcome-notifications-and-questions.ts#baselineQuestionAskerOf` | -- | function baselineQuestionAskerOf(hands: Pick<DocumentFileFlowHands, 'sendFromFlow'>) |
| `BROWSER_STORAGE_REFUSED_REASON` | file only | const | `src/framework/single-html-shell/outcome-notifications-and-questions.ts#BROWSER_STORAGE_REFUSED_REASON` | -- | const BROWSER_STORAGE_REFUSED_REASON: NotificationReason = 'RS-92' |
| `GRS_RESET_ENTRY` | file only | const | `src/framework/single-html-shell/outcome-notifications-and-questions.ts#GRS_RESET_ENTRY` | -- | const GRS_RESET_ENTRY: IconId = 'IC-139' |
| `keptForOpening` | file only | function | `src/framework/single-html-shell/outcome-notifications-and-questions.ts#keptForOpening` | -- | function keptForOpening( hands: Pick<DocumentFileFlowHands, 'settingsLimitsOf'>, incoming: Document, isAsking: boolean, checked: (document: Document) => Verd... |
| `missingReferenceAskerOf` | file only | function | `src/framework/single-html-shell/outcome-notifications-and-questions.ts#missingReferenceAskerOf` | -- | function missingReferenceAskerOf(hands: Pick<DocumentFileFlowHands, 'sendFromFlow'>) |
| `NOTIFICATION_REASON_OF_FILE_FAULT` | file only | const | `src/framework/single-html-shell/outcome-notifications-and-questions.ts#NOTIFICATION_REASON_OF_FILE_FAULT` | -- | const NOTIFICATION_REASON_OF_FILE_FAULT: Readonly< Record<DocumentFileFaultReason, NotificationReason \| null> > = |
| `overwriteQuestionAskersOf` | file only | function | `src/framework/single-html-shell/outcome-notifications-and-questions.ts#overwriteQuestionAskersOf` | -- | function overwriteQuestionAskersOf(hands: Pick<DocumentFileFlowHands, 'sendFromFlow'>) |
| `PAGE_VERSION_QUESTION_ASKED` | file only | const | `src/framework/single-html-shell/outcome-notifications-and-questions.ts#PAGE_VERSION_QUESTION_ASKED` | -- | const PAGE_VERSION_QUESTION_ASKED: SessionEvent = |
| `RELAY_VERSION_QUESTION_ASKED` | file only | const | `src/framework/single-html-shell/outcome-notifications-and-questions.ts#RELAY_VERSION_QUESTION_ASKED` | -- | const RELAY_VERSION_QUESTION_ASKED: SessionEvent = |
| `reportedReferencesOf` | file only | function | `src/framework/single-html-shell/outcome-notifications-and-questions.ts#reportedReferencesOf` | -- | function reportedReferencesOf(reading: Partial<ReportedReferences>): ReportedReferences |
| `withBaselineAnswer` | file only | function | `src/framework/single-html-shell/outcome-notifications-and-questions.ts#withBaselineAnswer` | -- | function withBaselineAnswer<R extends Partial<ReportedReferences>>(reading: R, before: Document, chosen: Document): R |
| `withReferences` | file only | function | `src/framework/single-html-shell/outcome-notifications-and-questions.ts#withReferences` | -- | function withReferences<R extends Partial<ReportedReferences>>(reading: R, references: ImportReferences): R |
| `logAgentChangeTakenBack` | file only | function | `src/framework/single-html-shell/page-log.ts#logAgentChangeTakenBack` | -- | function logAgentChangeTakenBack(history: HeldDocument['history']): void |
| `PageLogLevel` | file only | type | `src/framework/single-html-shell/page-log.ts#PageLogLevel` | -- | type PageLogLevel = 'error' \| 'warn' \| 'info' |
| `writePageLog` | file only | function | `src/framework/single-html-shell/page-log.ts#writePageLog` | -- | function writePageLog(level: PageLogLevel, text: string, cause?: unknown): void |
| `choiceStepOf` | file only | function | `src/framework/single-html-shell/parent-task-hold.ts#choiceStepOf` | -- | function choiceStepOf(mixed: Selection, input: HumanInput, answer: string \| null): ParentTaskChoiceStep \| null |
| `isMixedParentPick` | file only | function | `src/framework/single-html-shell/parent-task-hold.ts#isMixedParentPick` | -- | function isMixedParentPick(picked: Selection): boolean |
| `ParentTaskChoiceStep` | file only | type | `src/framework/single-html-shell/parent-task-hold.ts#ParentTaskChoiceStep` | -- | type ParentTaskChoiceStep = \| { readonly kind: 'kept' } \| { readonly kind: 'closed' } \| { readonly kind: 'picked'; readonly picked: Selection } export type P... |
| `parentTaskFamiliesOf` | file only | function | `src/framework/single-html-shell/parent-task-hold.ts#parentTaskFamiliesOf` | -- | function parentTaskFamiliesOf( resolutions: ReadonlyMap<number, ParentTaskResolution>, selection: Selection, pointedUid: number \| null, held: ParentTaskFamil... |
| `parentTaskHoldOf` | file only | function | `src/framework/single-html-shell/parent-task-hold.ts#parentTaskHoldOf` | -- | function parentTaskHoldOf(screen: ScreenLink) |
| `ParentTaskReadings` | file only | type | `src/framework/single-html-shell/parent-task-hold.ts#ParentTaskReadings` | -- | type ParentTaskReadings = Pick<ScreenViewReadings, 'isDelayDiagnosisShown' \| 'isParentTaskLinksShown'> & |
| `selectionOfParentChoice` | file only | function | `src/framework/single-html-shell/parent-task-hold.ts#selectionOfParentChoice` | -- | function selectionOfParentChoice(mixed: Selection, answer: string): Selection |
| `collectPress` | file only | function | `src/framework/single-html-shell/pointer-press-hold.ts#collectPress` | -- | function collectPress( parts: Pick<FrameLoopParts, 'readSession'> & Partial<Pick<FrameLoopParts, 'pointerPress'>>, at: PointerInput, frame: FrameValues, on: ... |
| `heldWholeOf` | file only | function | `src/framework/single-html-shell/pointer-press-hold.ts#heldWholeOf` | -- | function heldWholeOf(press: PointerPress \| null): HeldWholes \| null |
| `HeldWholes` | file only | interface | `src/framework/single-html-shell/pointer-press-hold.ts#HeldWholes` | -- | interface HeldWholes |
| `isPressedAskingUnanswerable` | file only | function | `src/framework/single-html-shell/pointer-press-hold.ts#isPressedAskingUnanswerable` | -- | function isPressedAskingUnanswerable(press: PointerPress \| null, session: ScreenSession): boolean |
| `POINTER_RELEASED` | file only | const | `src/framework/single-html-shell/pointer-press-hold.ts#POINTER_RELEASED` | -- | const POINTER_RELEASED: SessionEvent = { type: 'pointerReleased' } |
| `PointerPressHold` | file only | type | `src/framework/single-html-shell/pointer-press-hold.ts#PointerPressHold` | -- | type PointerPressHold = ReturnType<typeof pointerPressHoldOf> |
| `pointerPressHoldOf` | file only | function | `src/framework/single-html-shell/pointer-press-hold.ts#pointerPressHoldOf` | -- | function pointerPressHoldOf() |
| `PRESS_INTERRUPTED` | file only | const | `src/framework/single-html-shell/pointer-press-hold.ts#PRESS_INTERRUPTED` | -- | const PRESS_INTERRUPTED: SessionEvent = { type: 'pressInterrupted' } |
| `pressedOnOf` | file only | function | `src/framework/single-html-shell/pointer-press-hold.ts#pressedOnOf` | -- | function pressedOnOf(on: ScreenPart \| null, hit: Hit \| null): PressedOn \| null |
| `Grabbed` | file only | type | `src/framework/single-html-shell/pointer-shape.ts#Grabbed` | -- | type Grabbed = NonNullable<ReturnType<typeof itemAtPointer>> |
| `GrabbedArea` | file only | type | `src/framework/single-html-shell/pointer-shape.ts#GrabbedArea` | -- | type GrabbedArea = Grabbed['grab'] |
| `PointerShapeHands` | file only | type | `src/framework/single-html-shell/pointer-shape.ts#PointerShapeHands` | -- | type PointerShapeHands = Pick<FrameLoopHands, 'readPressed' \| 'readSession'> |
| `PressedPointerShape` | file only | type | `src/framework/single-html-shell/pointer-shape.ts#PressedPointerShape` | -- | type PressedPointerShape = ReturnType<typeof pressedPointerShapeOf> |
| `pressedPointerShapeOf` | file only | function | `src/framework/single-html-shell/pointer-shape.ts#pressedPointerShapeOf` | -- | function pressedPointerShapeOf(hands: PointerShapeHands) |
| `windowGrabPointerOf` | file only | function | `src/framework/single-html-shell/pointer-shape.ts#windowGrabPointerOf` | -- | function windowGrabPointerOf(on: ScreenPart \| null): PointerShape \| null |
| `answerTableWindowEntry` | file only | function | `src/framework/single-html-shell/resource-list-window.ts#answerTableWindowEntry` | -- | function answerTableWindowEntry( pressed: TableWindowEntryPressed, windows: HeldResourceList, shownTasks: Pick<ShownTasksHold, 'turnOffEveryFilter' \| 'views'... |
| `ResourceListWindow` | file only | type | `src/framework/single-html-shell/resource-list-window.ts#ResourceListWindow` | -- | type ResourceListWindow = TableWindowState |
| `scheduleFilterLetGoOf` | file only | function | `src/framework/single-html-shell/resource-list-window.ts#scheduleFilterLetGoOf` | -- | function scheduleFilterLetGoOf(view: TableView): TableView \| null |
| `tableWindowReopened` | file only | function | `src/framework/single-html-shell/resource-list-window.ts#tableWindowReopened` | -- | function tableWindowReopened<W extends TableWindowState>(held: W \| null, closed: W \| null, opened: W): W |
| `actionWithJumpViews` | file only | function | `src/framework/single-html-shell/search-hit-jump.ts#actionWithJumpViews` | -- | function actionWithJumpViews( translated: ReturnType<typeof commandFromInput>, jumpViewWrites: (taskUid: number) => readonly DocumentCommand[], ): InputActio... |
| `jumpToSearchHit` | file only | function | `src/framework/single-html-shell/search-hit-jump.ts#jumpToSearchHit` | -- | function jumpToSearchHit(hands: SearchJumpHands, cell: SearchJumpCell \| null, frame: FrameValues, report: ReportBeforeJump): void |
| `landingAgentHolder` | file only | function | `src/framework/single-html-shell/search-hit-jump.ts#landingAgentHolder` | -- | function landingAgentHolder( holder: AgentApiWiring['shownTasks'], oweLanding: JumpLandingHold['owe'], readFrame: () => FrameValues \| null, ): AgentApiWiring... |
| `owedJumpHolder` | file only | function | `src/framework/single-html-shell/search-hit-jump.ts#owedJumpHolder` | -- | function owedJumpHolder(ask: () => void): JumpLandingHold |
| `searchJumpOnRelease` | file only | function | `src/framework/single-html-shell/search-hit-jump.ts#searchJumpOnRelease` | -- | function searchJumpOnRelease(input: HumanInput, press: PointerPress \| null, on: ScreenPart \| null): SearchJumpCell \| null |
| `EffectRunner` | file only | type | `src/framework/single-html-shell/session-effects.ts#EffectRunner` | -- | type EffectRunner<E> = (effect: E, frame: FrameValues \| null) => void |
| `EffectRunners` | file only | type | `src/framework/single-html-shell/session-effects.ts#EffectRunners` | -- | type EffectRunners<E extends { readonly type: string }> = |
| `effectRunnersOf` | file only | function | `src/framework/single-html-shell/session-effects.ts#effectRunnersOf` | -- | function effectRunnersOf(hands: ScreenEffectHands): EffectRunners<SessionEffect> |
| `runSessionEffects` | file only | function | `src/framework/single-html-shell/session-effects.ts#runSessionEffects` | -- | function runSessionEffects( effects: readonly SessionEffect[], runners: EffectRunners<SessionEffect>, frame: FrameValues \| null, queueTurn: (work: () => void... |
| `ScreenEffectHands` | file only | interface | `src/framework/single-html-shell/session-effects.ts#ScreenEffectHands` | -- | interface ScreenEffectHands |
| `screenEffectHandsOf` | file only | function | `src/framework/single-html-shell/session-effects.ts#screenEffectHandsOf` | -- | function screenEffectHandsOf( parts: FrameLoopParts, entry: Pick<ScreenEffectHands, EntryOwnedHandName>, ): ScreenEffectHands |
| `sessionQueueOf` | file only | function | `src/framework/single-html-shell/session-effects.ts#sessionQueueOf` | -- | function sessionQueueOf(stepOne: SessionStepper, readHeld: () => Document) |
| `unwiredEffect` | file only | function | `src/framework/single-html-shell/session-effects.ts#unwiredEffect` | -- | function unwiredEffect(effect: { readonly type: string }): never |
| `answerSettledEntry` | file only | function | `src/framework/single-html-shell/shell-answers-on-entry-release.ts#answerSettledEntry` | -- | function answerSettledEntry(parts: FrameLoopParts, entry: IconId, surface: string \| null, frame: FrameValues, filterColumn: string \| null, listed: readonly s... |
| `answerSettledOnRelease` | file only | function | `src/framework/single-html-shell/shell-answers-on-entry-release.ts#answerSettledOnRelease` | -- | function answerSettledOnRelease(input: HumanInput, context: InputContext): string \| null |
| `CLOSE_SURFACE_ENTRY` | file only | const | `src/framework/single-html-shell/shell-answers-on-entry-release.ts#CLOSE_SURFACE_ENTRY` | -- | const CLOSE_SURFACE_ENTRY: IconId = 'IC-52' |
| `entrySettledOnRelease` | file only | function | `src/framework/single-html-shell/shell-answers-on-entry-release.ts#entrySettledOnRelease` | -- | function entrySettledOnRelease(input: HumanInput, context: InputContext): IconId \| null |
| `filterColumnOf` | file only | function | `src/framework/single-html-shell/shell-answers-on-entry-release.ts#filterColumnOf` | -- | function filterColumnOf(input: HumanInput, context: InputContext): string \| null |
| `filterListedOf` | file only | function | `src/framework/single-html-shell/shell-answers-on-entry-release.ts#filterListedOf` | -- | function filterListedOf(input: HumanInput, context: InputContext): readonly string[] \| null |
| `formatSettledOnRelease` | file only | function | `src/framework/single-html-shell/shell-answers-on-entry-release.ts#formatSettledOnRelease` | -- | function formatSettledOnRelease( input: HumanInput, context: InputContext, ): ExportFormatId \| null |
| `HOLIDAY_SETTINGS_WINDOW_CLOSED` | file only | const | `src/framework/single-html-shell/shell-answers-on-entry-release.ts#HOLIDAY_SETTINGS_WINDOW_CLOSED` | -- | const HOLIDAY_SETTINGS_WINDOW_CLOSED: ScreenValuesEvent = { type: 'holidaySettingsWindowClosed' } |
| `PANEL_CLOSE_ASKED` | file only | const | `src/framework/single-html-shell/shell-answers-on-entry-release.ts#PANEL_CLOSE_ASKED` | -- | const PANEL_CLOSE_ASKED: ScreenValuesEvent = { type: 'surfaceCloseAsked', target: 'panel' } |
| `SEARCH_FILTER_ENTRY` | file only | const | `src/framework/single-html-shell/shell-answers-on-entry-release.ts#SEARCH_FILTER_ENTRY` | -- | const SEARCH_FILTER_ENTRY: IconId = 'IC-122' |
| `surfaceSettledOnRelease` | file only | function | `src/framework/single-html-shell/shell-answers-on-entry-release.ts#surfaceSettledOnRelease` | -- | function surfaceSettledOnRelease(input: HumanInput, context: InputContext): string \| null |
| `HeldTableWindows` | file only | interface | `src/framework/single-html-shell/shown-tasks-hold.ts#HeldTableWindows` | -- | interface HeldTableWindows |
| `ShownTasksHold` | file only | type | `src/framework/single-html-shell/shown-tasks-hold.ts#ShownTasksHold` | -- | type ShownTasksHold = ReturnType<typeof shownTasksHoldOf> |
| `shownTasksHoldOf` | file only | function | `src/framework/single-html-shell/shown-tasks-hold.ts#shownTasksHoldOf` | -- | function shownTasksHoldOf(hands: ShownTasksHoldHands, windows: HeldTableWindows, diagnosis: Diagnosis) |
| `TaskGroupBandCeilingCache` | file only | type | `src/framework/single-html-shell/task-group-band-ceiling-cache.ts#TaskGroupBandCeilingCache` | -- | type TaskGroupBandCeilingCache = ReturnType<typeof taskGroupBandCeilingCacheOf> |
| `taskGroupBandCeilingCacheOf` | file only | function | `src/framework/single-html-shell/task-group-band-ceiling-cache.ts#taskGroupBandCeilingCacheOf` | -- | function taskGroupBandCeilingCacheOf() |
| `taskGroupGrabCarryOf` | file only | function | `src/framework/single-html-shell/task-group-grab-scroll.ts#taskGroupGrabCarryOf` | -- | function taskGroupGrabCarryOf(hands: TaskGroupGrabCarryHands) |
| `heldWindowsOf` | file only | function | `src/framework/single-html-shell/tool-windows-hold.ts#heldWindowsOf` | -- | function heldWindowsOf(shownTasks: () => Pick<ShownTasksHold, 'views'>, screen: ScreenLink) |
| `TABLE_WINDOW_OF_SURFACE` | file only | const | `src/framework/single-html-shell/tool-windows-hold.ts#TABLE_WINDOW_OF_SURFACE` | -- | const TABLE_WINDOW_OF_SURFACE: { readonly [surface: string]: ToolWindow \| undefined } = |
| `WindowGrab` | file only | type | `src/framework/single-html-shell/tool-windows-hold.ts#WindowGrab` | -- | type WindowGrab = NonNullable<ScreenPart['windowGrab']> |
| `answersAtPointerOf` | file only | function | `src/framework/single-html-shell/under-pointer-hold.ts#answersAtPointerOf` | -- | function answersAtPointerOf( parts: Pick<FrameLoopParts, 'readSession' \| 'underPointer'>, frame: FrameValues, x: number, y: number, on: ScreenPart \| null, ):... |
| `familyPointedIn` | file only | function | `src/framework/single-html-shell/under-pointer-hold.ts#familyPointedIn` | -- | function familyPointedIn(session: ScreenSession, holder: HintHolder \| null): HintHolder \| null |
| `HintHolder` | file only | type | `src/framework/single-html-shell/under-pointer-hold.ts#HintHolder` | -- | type HintHolder = NonNullable<ScreenViewReadings['hintHolderUnderPointer']> |
| `isSameGrab` | file only | function | `src/framework/single-html-shell/under-pointer-hold.ts#isSameGrab` | -- | function isSameGrab(a: Grabbed \| null, b: Grabbed \| null): boolean |
| `isSameScreenPart` | file only | function | `src/framework/single-html-shell/under-pointer-hold.ts#isSameScreenPart` | -- | function isSameScreenPart(a: ScreenPart \| null, b: ScreenPart \| null): boolean |
| `itemKeyOf` | file only | function | `src/framework/single-html-shell/under-pointer-hold.ts#itemKeyOf` | -- | function itemKeyOf(item: Hit['item']): string |
| `noteHintTarget` | file only | function | `src/framework/single-html-shell/under-pointer-hold.ts#noteHintTarget` | -- | function noteHintTarget(parts: Pick<FrameLoopParts, 'underPointer' \| 'beginHintTargetDwell' \| 'sendToSession'>, frame: FrameValues): void |
| `rereadPartAfterDraw` | file only | function | `src/framework/single-html-shell/under-pointer-hold.ts#rereadPartAfterDraw` | -- | function rereadPartAfterDraw( parts: Pick<FrameLoopParts, 'underPointer' \| 'pointerPress' \| 'screen' \| 'beginHintTargetDwell' \| 'sendToSession'>, frame: Fram... |
| `UnderPointerHold` | file only | type | `src/framework/single-html-shell/under-pointer-hold.ts#UnderPointerHold` | -- | type UnderPointerHold = ReturnType<typeof underPointerHoldOf> |
| `underPointerHoldOf` | file only | function | `src/framework/single-html-shell/under-pointer-hold.ts#underPointerHoldOf` | -- | function underPointerHoldOf() |
| `firstRowIdOf` | file only | function | `src/adapter/input-command-translator/view-place-choice.ts#firstRowIdOf` | -- | function firstRowIdOf(held: Document): string \| null |
| `HeldViewPlace` | file only | type | `src/framework/single-html-shell/view-place.ts#HeldViewPlace` | -- | type HeldViewPlace = ReturnType<typeof heldViewPlaceOf> |
| `heldViewPlaceOf` | file only | function | `src/framework/single-html-shell/view-place.ts#heldViewPlaceOf` | -- | function heldViewPlaceOf( hands: ViewPlaceHands, isStartedFromTemplate: boolean \| undefined, ) |
| `ScrollPlace` | file only | type | `src/adapter/input-command-translator/view-place-choice.ts#ScrollPlace` | -- | type ScrollPlace = Extract<NonNullable<DocumentSettings['scrollPosition']>, { readonly type: 'fixed' }> |
| `scrollPlaceOf` | file only | function | `src/adapter/input-command-translator/view-place-choice.ts#scrollPlaceOf` | -- | function scrollPlaceOf(settings: Pick<DocumentSettings, 'scrollPosition'>): ScrollPlace \| null |
| `ViewPlaceHands` | file only | type | `src/framework/single-html-shell/view-place.ts#ViewPlaceHands` | -- | type ViewPlaceHands = Pick<FrameLoopHands, 'readEnvironment'> |
| `zoomStepAndBounds` | file only | function | `src/adapter/input-command-translator/view-place-choice.ts#zoomStepAndBounds` | -- | function zoomStepAndBounds(): Pick<InputContext, 'zoomStep' \| 'zoomMin' \| 'zoomMax'> |
| `answerWatermarkUnlock` | file only | function | `src/framework/single-html-shell/watermark-unlock.ts#answerWatermarkUnlock` | -- | function answerWatermarkUnlock(hands: WatermarkUnlockHands, isProceeding: boolean): boolean |
| `matchWatermarkUnlock` | file only | function | `src/framework/single-html-shell/watermark-unlock.ts#matchWatermarkUnlock` | -- | async function matchWatermarkUnlock(hands: WatermarkUnlockHands, answer: string): Promise<void> |
| `WATERMARK_DIGEST_UNAVAILABLE_REASON` | file only | const | `src/framework/single-html-shell/watermark-unlock.ts#WATERMARK_DIGEST_UNAVAILABLE_REASON` | -- | const WATERMARK_DIGEST_UNAVAILABLE_REASON: NotificationReason = 'RS-15' |
| `WatermarkUnlockHands` | file only | type | `src/framework/single-html-shell/watermark-unlock.ts#WatermarkUnlockHands` | -- | type WatermarkUnlockHands = Pick<FrameLoopHands, 'readSession' \| 'readValues' \| 'sendToSession' \| 'ask' \| 'raiseNotification'> |

## DomSvgSurface (PI-26, `src/framework/dom-svg-surface/dom-svg-surface.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `domSvgSurface` | entry | function | `src/framework/dom-svg-surface/dom-svg-surface.ts#domSvgSurface` | PI-26 | `SvgSurface` の実装 1 つを返す |

## DomInputSource (PI-27, `src/framework/dom-input-source/dom-input-source.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `domInputSource` | entry | function | `src/framework/dom-input-source/dom-input-source.ts#domInputSource` | PI-27 | `InputSource` の実装 1 つを返す |
| `EscapeKeyLock` | entry | interface | `src/framework/dom-input-source/dom-input-source.ts#EscapeKeyLock` | PI-27 | `escapeKeyLockOf` が返す 2 つの手（`lock` ／ `unlock`） |
| `escapeKeyLockOf` | entry | function | `src/framework/dom-input-source/dom-input-source.ts#escapeKeyLockOf` | PI-27 | 閲覧環境の `navigator.keyboard` を受け、`Escape` の鍵をかける手と放す手を返す（`FR-071`）。 |
| `InputHost` | entry | interface | `src/framework/dom-input-source/dom-input-source.ts#InputHost` | -- | interface InputHost |
| `PointerCaptureTarget` | entry | interface | `src/framework/dom-input-source/dom-input-source.ts#PointerCaptureTarget` | -- | interface PointerCaptureTarget |

## FileSystemAccessFileStore (PI-28, `src/framework/file-system-access-file-store/file-system-access-file-store.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `DropData` | entry | interface | `src/framework/file-system-access-file-store/file-system-access-file-store.ts#DropData` | -- | interface DropData |
| `DropEvent` | entry | interface | `src/framework/file-system-access-file-store/file-system-access-file-store.ts#DropEvent` | PI-28 | 型。 |
| `DroppedHandle` | entry | type | `src/framework/file-system-access-file-store/file-system-access-file-store.ts#DroppedHandle` | -- | type DroppedHandle = FileHandle \| { readonly kind: 'directory' } |
| `DroppedItem` | entry | interface | `src/framework/file-system-access-file-store/file-system-access-file-store.ts#DroppedItem` | -- | interface DroppedItem |
| `DroppedItems` | entry | interface | `src/framework/file-system-access-file-store/file-system-access-file-store.ts#DroppedItems` | -- | interface DroppedItems |
| `DropSurface` | entry | interface | `src/framework/file-system-access-file-store/file-system-access-file-store.ts#DropSurface` | PI-28 | 型。 |
| `FileHandle` | entry | interface | `src/framework/file-system-access-file-store/file-system-access-file-store.ts#FileHandle` | -- | interface FileHandle |
| `FilePermissionState` | entry | type | `src/framework/file-system-access-file-store/file-system-access-file-store.ts#FilePermissionState` | -- | type FilePermissionState = 'granted' \| 'denied' \| 'prompt' |
| `FileSystemAccessEnvironment` | entry | interface | `src/framework/file-system-access-file-store/file-system-access-file-store.ts#FileSystemAccessEnvironment` | PI-28 | 型。 |
| `fileSystemAccessFileStore` | entry | function | `src/framework/file-system-access-file-store/file-system-access-file-store.ts#fileSystemAccessFileStore` | PI-28 | `FileStore` の実装 1 つを返す |
| `OpenFilePicker` | entry | type | `src/framework/file-system-access-file-store/file-system-access-file-store.ts#OpenFilePicker` | PI-28 | 型。 |
| `ReadableFile` | entry | interface | `src/framework/file-system-access-file-store/file-system-access-file-store.ts#ReadableFile` | -- | interface ReadableFile |
| `SaveFilePicker` | entry | type | `src/framework/file-system-access-file-store/file-system-access-file-store.ts#SaveFilePicker` | PI-28 | 型。 |
| `SaveFileType` | entry | interface | `src/framework/file-system-access-file-store/file-system-access-file-store.ts#SaveFileType` | -- | interface SaveFileType |
| `StartDownload` | entry | type | `src/framework/file-system-access-file-store/file-system-access-file-store.ts#StartDownload` | -- | type StartDownload = (fileName: string, bytes: Uint8Array, mediaType: string) => void |
| `WritableFileStream` | entry | interface | `src/framework/file-system-access-file-store/file-system-access-file-store.ts#WritableFileStream` | -- | interface WritableFileStream |

## BrowserClipboard (PI-30, `src/framework/browser-clipboard/browser-clipboard.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `browserClipboard` | entry | function | `src/framework/browser-clipboard/browser-clipboard.ts#browserClipboard` | PI-30 | `Clipboard` の実装 1 つを返す |

## CanvasRasterizer (PI-31, `src/framework/canvas-rasterizer/canvas-rasterizer.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `canvasRasterizer` | entry | function | `src/framework/canvas-rasterizer/canvas-rasterizer.ts#canvasRasterizer` | PI-31 | `Rasterizer` の実装 1 つを返す |

## Selection (PI-32, `src/entity/document-model/selection/selection.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `emptySelection` | entry | function | `src/entity/document-model/selection/selection.ts#emptySelection` | PI-32 | function emptySelection(): Selection |
| `isSameItem` | entry | function | `src/entity/document-model/selection/selection.ts#isSameItem` | -- | function isSameItem(a: ItemRef, b: ItemRef): boolean |
| `isSelected` | entry | function | `src/entity/document-model/selection/selection.ts#isSelected` | PI-32 | function isSelected(selection: Selection, item: ItemRef): boolean |
| `ItemRef` | entry | type | `src/entity/document-model/selection/selection.ts#ItemRef` | PI-32 | 型。 |
| `lastPicked` | entry | function | `src/entity/document-model/selection/selection.ts#lastPicked` | PI-32 | 最後に選んだ対象を答える（`FR-034`、`SL-7b`）。 |
| `SelectableKind` | entry | type | `src/entity/document-model/selection/selection.ts#SelectableKind` | -- | type SelectableKind = \| 'task' \| 'dependency' \| 'highlightBox' \| 'commentBox' \| 'statusLine' \| 'parentTaskLink' export type ItemRef = \| { readonly kind: 'tas... |
| `Selection` | entry | interface | `src/entity/document-model/selection/selection.ts#Selection` | PI-32 | 型。 |
| `selectionOfAll` | entry | function | `src/entity/document-model/selection/selection.ts#selectionOfAll` | PI-32 | 対象の並びを、順序の無い選択にする |
| `selectionWith` | entry | function | `src/entity/document-model/selection/selection.ts#selectionWith` | PI-32 | function selectionWith(selection: Selection, item: ItemRef): Selection |
| `selectionWithinSchedule` | entry | function | `src/entity/document-model/selection/selection.ts#selectionWithinSchedule` | PI-32 | 文書に無くなった対象を外した選択を答える —— `FR-081` の結びの「文書に実在する対象だけを指すこと」。 |
| `selectionWithout` | entry | function | `src/entity/document-model/selection/selection.ts#selectionWithout` | PI-32 | function selectionWithout(selection: Selection, item: ItemRef): Selection |
| `taskUidsIn` | entry | function | `src/entity/document-model/selection/selection.ts#taskUidsIn` | PI-32 | 選択に含まれる `Task` の `uid` を、選んだ順に答える（`SL-1`、`SL-7b`）。 |

## Document (PI-34, `src/entity/document-model/document/document.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `codePointCountOf` | entry | function | `src/entity/document-model/document/document.ts#codePointCountOf` | PI-34 | 文の字の数（Unicode の符号位置の数、`IMPS-2221`） |
| `Document` | entry | type | `src/entity/document-model/document/document.ts#Document` | PI-34 | 型。 |
| `DocumentViolation` | entry | interface | `src/entity/document-model/document/document.ts#DocumentViolation` | -- | interface DocumentViolation |
| `documentViolations` | entry | function | `src/entity/document-model/document/document.ts#documentViolations` | PI-34 | `DR-1` に反する箇所 |
| `firstCharactersWithin` | entry | function | `src/entity/document-model/document/document.ts#firstCharactersWithin` | PI-34 | 文の頭から、上限以下で最も後ろの書記素の境までを返す（`IMPS-2221`） |
| `ScheduleDocument` | entry | interface | `src/entity/document-model/document/document.ts#ScheduleDocument` | PI-34 | 型。 |
| `TEXT_COLUMN_LENGTHS` | entry | const | `src/entity/document-model/document/document.ts#TEXT_COLUMN_LENGTHS` | PI-34 | 文字の列（表 T-768 の `IMPS-2220`）ごとの字の数の下限と上限。 |
| `TextColumn` | entry | type | `src/entity/document-model/document/document.ts#TextColumn` | PI-34 | 型。 |

## ScreenRegions (PI-35, `src/entity/layout-engine/screen-regions/screen-regions.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `displayRatioOf` | entry | function | `src/entity/layout-engine/screen-regions/screen-regions.ts#displayRatioOf` | PI-35 | 表示の倍率から描く比を出す。 |
| `drawnSettingsOf` | entry | function | `src/entity/layout-engine/screen-regions/screen-regions.ts#drawnSettingsOf` | PI-35 | 保存値と `SETTINGS_CONSTANTS` を合わせた 1 つの見方（`PI-2` の `DrawnSettings`）を作り、描く比を 1 度だけ掛けて返す。 |
| `drawnTaskGroupPanelWidthOf` | entry | function | `src/entity/layout-engine/screen-regions/screen-regions.ts#drawnTaskGroupPanelWidthOf` | PI-35 | タスクグループパネルを描く幅を出す —— 保存した幅に表示の倍率を掛けた値と、`S-79` の床と、頭の並びが要る幅（`IMPS-1253`）の大きい方。 |
| `rectHoldsPoint` | entry | function | `src/entity/layout-engine/screen-regions/screen-regions.ts#rectHoldsPoint` | PI-35 | 矩形が点を含むか（左と上の縁は含み、右と下の縁は含まない）。 |
| `regionAtPointer` | entry | function | `src/entity/layout-engine/screen-regions/screen-regions.ts#regionAtPointer` | PI-35 | ポインターがどの領域にあるか |
| `RegionName` | entry | type | `src/entity/layout-engine/screen-regions/screen-regions.ts#RegionName` | -- | type RegionName = keyof ScreenRegions \| null |
| `regionsAtDisplayScale` | entry | function | `src/entity/layout-engine/screen-regions/screen-regions.ts#regionsAtDisplayScale` | PI-35 | 与えた表示の倍率で描いたときの各部の矩形。 |
| `regionsFromScreen` | entry | function | `src/entity/layout-engine/screen-regions/screen-regions.ts#regionsFromScreen` | PI-35 | 画面の寸法と `DocumentSettings` から各部の矩形を出す |
| `rulerBandHeightOf` | entry | function | `src/entity/layout-engine/screen-regions/screen-regions.ts#rulerBandHeightOf` | -- | function rulerBandHeightOf(drawn: DrawnSettings): number |
| `rulerFontSizePxOf` | entry | function | `src/entity/layout-engine/screen-regions/screen-regions.ts#rulerFontSizePxOf` | PI-35 | ルーラーの字の大きさ（px） |
| `rulerHeightPxOf` | entry | function | `src/entity/layout-engine/screen-regions/screen-regions.ts#rulerHeightPxOf` | -- | function rulerHeightPxOf(drawn: DrawnSettings): number |
| `rulerZoneRowHeightOf` | entry | function | `src/entity/layout-engine/screen-regions/screen-regions.ts#rulerZoneRowHeightOf` | PI-35 | タイムゾーンの段 1 つの高さ（3 段の帯の 1 段ぶん） |
| `rulerZoneRowsOf` | entry | function | `src/entity/layout-engine/screen-regions/screen-regions.ts#rulerZoneRowsOf` | PI-35 | 目盛の帯の下に段を足す追加のタイムゾーン（時刻を表示しているあいだだけ、`FR-017`・`FR-156`） |
| `ScreenEnvironment` | entry | interface | `src/entity/layout-engine/screen-regions/screen-regions.ts#ScreenEnvironment` | PI-35 | 型。 |
| `ScreenRect` | entry | interface | `src/entity/layout-engine/screen-regions/screen-regions.ts#ScreenRect` | PI-35 | 型。 |
| `ScreenRegions` | entry | interface | `src/entity/layout-engine/screen-regions/screen-regions.ts#ScreenRegions` | PI-35 | 型。 |
| `taskGroupControlLatticeHeightPx` | entry | function | `src/entity/layout-engine/screen-regions/screen-regions.ts#taskGroupControlLatticeHeightPx` | PI-35 | タスクグループボタンの格子（表 T-051 の `HF-1`）を描いたときに縦に取る高さ。 |

## ScreenState (PI-36, `src/entity/document-model/screen-state/screen-state.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `DualCursorSide` | entry | type | `src/entity/document-model/screen-state/screen-state.ts#DualCursorSide` | PI-36 | 型。 |
| `EscapeContext` | entry | interface | `src/entity/document-model/screen-state/screen-state.ts#EscapeContext` | PI-36 | 型。 |
| `EscapeTarget` | entry | type | `src/entity/document-model/screen-state/screen-state.ts#EscapeTarget` | PI-36 | 型。 |
| `escapeTarget` | entry | function | `src/entity/document-model/screen-state/screen-state.ts#escapeTarget` | PI-36 | `EscapeContext` だけから、`Esc` が次に消費する段を答える。 |
| `NOT_STORED_SEARCH_WINDOW_FONT_SIZES` | entry | const | `src/entity/document-model/screen-state/screen-state.ts#NOT_STORED_SEARCH_WINDOW_FONT_SIZES` | PI-36 | `Search Window` の字の大きさの段（`_assets/tbl-settings.md` の 表 T-333）を行 ID ごとに持つ。 |
| `RememberedActual` | entry | interface | `src/entity/document-model/screen-state/screen-state.ts#RememberedActual` | PI-36 | 型。 |
| `windowClosedByEscape` | entry | function | `src/entity/document-model/screen-state/screen-state.ts#windowClosedByEscape` | -- | function windowClosedByEscape(standing: WindowStanding): WindowName \| null |
| `WindowName` | entry | type | `src/entity/document-model/screen-state/screen-state.ts#WindowName` | PI-36 | 型。 |
| `WindowStanding` | entry | interface | `src/entity/document-model/screen-state/screen-state.ts#WindowStanding` | -- | interface WindowStanding |

## ScreenRenderer (PI-37, `src/adapter/screen-renderer/screen-renderer.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `achromatic` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#achromatic` | PI-37 | `SvgRenderer` の `achromatic` を、`DomScreenSurface` へ渡すためにコピーせずに公開し直したもの。 |
| `AppHeaderItems` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#AppHeaderItems` | PI-37 | 型。 |
| `ASSIGNEE_LIST_SEPARATOR` | entry | const | `src/adapter/screen-renderer/screen-renderer.ts#ASSIGNEE_LIST_SEPARATOR` | PI-37 | 担当の欄の一覧の `IC-125`・`IC-126`（表 T-225 の `AS-5`）が 1 回で書く担当の `uid` を並べる区切り。 |
| `AssigneeCandidate` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#AssigneeCandidate` | -- | interface AssigneeCandidate |
| `AssigneeCombo` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#AssigneeCombo` | -- | interface AssigneeCombo |
| `CanvasElementKey` | entry | type | `src/adapter/screen-renderer/screen-renderer.ts#CanvasElementKey` | -- | type CanvasElementKey = `scheduleCanvasElements.${keyof CanvasElements & string}` |
| `ColorEntrance` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#ColorEntrance` | -- | interface ColorEntrance |
| `ColorField` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#ColorField` | -- | interface ColorField |
| `ColorName` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#ColorName` | -- | interface ColorName |
| `colorOf` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#colorOf` | PI-37 | `SvgRenderer` の `colorOf` を、`DomScreenSurface` へ渡すためにコピーせずに公開し直したもの。 |
| `CommandItem` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#CommandItem` | PI-37 | 型。 |
| `CommandPalette` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#CommandPalette` | PI-37 | 型。 |
| `Confirmation` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#Confirmation` | PI-37 | 型。 |
| `ConfirmationAnswer` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#ConfirmationAnswer` | -- | interface ConfirmationAnswer |
| `ConfirmationItem` | entry | type | `src/adapter/screen-renderer/screen-renderer.ts#ConfirmationItem` | -- | type ConfirmationItem = FileFlowQuestion['items'][number] |
| `converterAddress` | entry | function | `src/adapter/screen-renderer/notifications.ts#converterAddress` | PI-37 | alpha の文書を beta へ変える変換のページの宛先 |
| `dateEntryWidthOf` | entry | function | `src/adapter/screen-renderer/properties-panel.ts#dateEntryWidthOf` | PI-37 | 日付の欄（引数が偽）と、日付と時刻の欄（真）が要る幅を、字の大きさに対する倍率で答える（`FR-006`、`_assets/tbl-settings.md` の 表 T-206 の `S-589`・`S-590`）。 |
| `DatePlace` | entry | interface | `src/adapter/screen-renderer/notifications.ts#DatePlace` | PI-37 | 型。 |
| `DatePlaceEntity` | entry | type | `src/adapter/screen-renderer/notifications.ts#DatePlaceEntity` | PI-37 | 型。 |
| `DEFAULT_TASK_GROUP_NAME` | entry | const | `src/adapter/screen-renderer/screen-renderer.ts#DEFAULT_TASK_GROUP_NAME` | PI-37 | タスクグループを既定の名前で立てるときの語。 |
| `DEFAULT_WINDOW_PLACE` | entry | const | `src/adapter/screen-renderer/window-box.ts#DEFAULT_WINDOW_PLACE` | PI-37 | 覚えた位置も大きさも無いウィンドウの値 —— 既定の箱で描く（表 T-335 の `WB-1`・`WB-6`）。 |
| `DELAY_DIAGNOSIS_REPORT_EXTENSION` | entry | const | `src/adapter/screen-renderer/delay-diagnosis-report.ts#DELAY_DIAGNOSIS_REPORT_EXTENSION` | PI-37 | エクスポートするファイルの拡張子（表 T-024 の `IO-8`、表 T-346 の `RW-7`）。 |
| `DELAY_DIAGNOSIS_REPORT_SURFACE` | entry | const | `src/adapter/screen-renderer/tool-window-arrangement.ts#DELAY_DIAGNOSIS_REPORT_SURFACE` | PI-37 | 遅延診断レポートの窓の面の名 ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `DELAY_FIX_LOG_EXTENSION` | entry | const | `src/adapter/screen-renderer/delay-fix-tables.ts#DELAY_FIX_LOG_EXTENSION` | PI-37 | 修正の記録をエクスポートするファイルの拡張子（表 T-024 の `IO-9`、表 T-346 の `RW-20`）。 |
| `delayDiagnosisReportAfterEntry` | entry | function | `src/adapter/screen-renderer/delay-diagnosis-report.ts#delayDiagnosisReportAfterEntry` | PI-37 | 遅延診断レポートの窓の入口（表 T-346 の `RW-2`・表 T-330 の `SV-7`・`SV-8`、表 T-335 の `WB-2`・`WB-3`）を押した後の窓の値を答える。 |
| `delayDiagnosisReportAfterFilterChange` | entry | function | `src/adapter/screen-renderer/delay-diagnosis-report.ts#delayDiagnosisReportAfterFilterChange` | PI-37 | 列のフィルターの変化（表 T-330 の `SV-7`）を遅延診断レポートの窓の値へ当てる。 |
| `delayDiagnosisReportFileNameOf` | entry | function | `src/adapter/screen-renderer/delay-diagnosis-report.ts#delayDiagnosisReportFileNameOf` | PI-37 | エクスポートするファイルの提案の名を作る（表 T-346 の `RW-7`）。 |
| `delayDiagnosisReportMarkdownOf` | entry | function | `src/adapter/screen-renderer/delay-diagnosis-report.ts#delayDiagnosisReportMarkdownOf` | PI-37 | 窓のいまの並べ替えとフィルターで、コピーとエクスポートの Markdown の文字列を作る（表 T-346 の `RW-6`）。 |
| `delayDiagnosisReportShowingRow` | entry | function | `src/adapter/screen-renderer/delay-diagnosis-report.ts#delayDiagnosisReportShowingRow` | PI-37 | 診断結果の表を出し、押したマーカーの `Task` の行を隠している語と列のフィルターの条件だけを外し、その行にいまの行の印を付けた窓の値と見え方を答える（表 T-346 の `RW-19`）。 |
| `DelayDiagnosisReportView` | entry | interface | `src/adapter/screen-renderer/delay-diagnosis-report.ts#DelayDiagnosisReportView` | -- | interface DelayDiagnosisReportView extends Omit<SearchWindowView, 'table' \| 'rows'>, Partial<DelayFixView> |
| `DelayDiagnosisReportWindow` | entry | interface | `src/adapter/screen-renderer/delay-diagnosis-report.ts#DelayDiagnosisReportWindow` | PI-37 | 遅延診断レポートの窓の値の型 —— 表示の状態・語・フィルター・並べ替え・位置・大きさ・列の幅・前後（`RW-5`） —— 保存しない（`FR-134`） |
| `delayDiagnosisReportWithColumnWidth` | entry | function | `src/adapter/screen-renderer/delay-diagnosis-report.ts#delayDiagnosisReportWithColumnWidth` | PI-37 | 列の境目（表 T-023d の `GR-28`）を引いた後の列の幅を、窓の値へ当てる（表 T-346 の `RW-9`）。 |
| `delayDiagnosisReportWithFilterClosed` | entry | function | `src/adapter/screen-renderer/delay-diagnosis-report.ts#delayDiagnosisReportWithFilterClosed` | PI-37 | 開いている列のフィルターを閉じた窓の値を答える（表 T-330 の `SV-14`）。 |
| `delayDiagnosisReportWithInput` | entry | function | `src/adapter/screen-renderer/delay-fix-tables.ts#delayDiagnosisReportWithInput` | PI-37 | 窓の入力欄の語・出している表の列のフィルターの変化・修正案のチェックと択と日付（表 T-346 の `RW-3`・`RW-11`・`RW-16`）を、窓の値と診断結果の表の見え方へ当てる。 |
| `delayFixBackupFileNameOf` | entry | function | `src/adapter/screen-renderer/open-modals.ts#delayFixBackupFileNameOf` | PI-37 | 直す前のバックアップの提案の名を作る（表 T-346 の `RW-15`）。 |
| `delayFixColumnHeadings` | entry | function | `src/adapter/screen-renderer/delay-fix-tables.ts#delayFixColumnHeadings` | PI-37 | 修正案の表と修正の記録の表（表 T-374）の列の見出しを日本語と英語で答える —— `readTableRows`（`AM-28`）が列の一覧に読む（CR-814） |
| `delayFixLogFileNameOf` | entry | function | `src/adapter/screen-renderer/open-modals.ts#delayFixLogFileNameOf` | PI-37 | 修正の記録の `.tsv` の提案の名を作る（表 T-346 の `RW-20`）。 |
| `delayFixLogTsvOf` | entry | function | `src/adapter/screen-renderer/delay-fix-tables.ts#delayFixLogTsvOf` | PI-37 | 修正の記録の表が出している行（並べ替えとフィルターを済ませた行）から `.tsv` の文字列を作る（表 T-346 の `RW-20`）。 |
| `delayFixLogTsvWhole` | entry | function | `src/adapter/screen-renderer/delay-fix-tables.ts#delayFixLogTsvWhole` | PI-37 | 修正の記録の全部の行を、窓の語と列のフィルターを読まずに表の順で `.tsv` の文字列にする —— `Agent API` の `exportFixLogTsv`（`AM-34`）が読む（CR-814） |
| `delayFixTableRows` | entry | function | `src/adapter/screen-renderer/delay-fix-tables.ts#delayFixTableRows` | PI-37 | 修正案の表か修正の記録の表の行に語を当て、窓が出すとおりの文字で答える —— `readTableRows`（`AM-28`）が読む（CR-814） |
| `DelayFixTelling` | entry | type | `src/adapter/screen-renderer/delay-fix-tables.ts#DelayFixTelling` | PI-37 | 型。 |
| `delayReportColumnHeadings` | entry | function | `src/adapter/screen-renderer/delay-diagnosis-report.ts#delayReportColumnHeadings` | PI-37 | 遅延診断レポートの表（表 T-347）の列の一覧（列の行 ID・画面の名・値の種類）。 |
| `delayReportTableRows` | entry | function | `src/adapter/screen-renderer/delay-diagnosis-report.ts#delayReportTableRows` | PI-37 | 遅延診断レポートの表に語と列のフィルターと並べ替えを当てた行を、画面に出す文字で答える。 |
| `DifferenceReviewLine` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#DifferenceReviewLine` | -- | interface DifferenceReviewLine extends MergeCandidateLine |
| `dismissKeyOf` | entry | function | `src/adapter/screen-renderer/notifications.ts#dismissKeyOf` | PI-37 | 表 T-037 の `NT-8` で人が消した告げを名指す鍵 |
| `DISPLAY_OF` | entry | const | `src/adapter/screen-renderer/tool-window-arrangement.ts#DISPLAY_OF` | PI-37 | 3 つの窓（遅延診断レポート・担当リスト・休日設定）の、表示のステートマシンの鍵と出来事 ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `DISPLAY_TIME_ZONE_SLOT_SEPARATOR` | entry | const | `src/adapter/screen-renderer/screen-renderer.ts#DISPLAY_TIME_ZONE_SLOT_SEPARATOR` | PI-37 | 追加のタイムゾーンの 4 つの選ぶ欄（表 T-369 の `FO-15`）の値が、どの欄かを運ぶ区切り |
| `DISPLAYED_WINDOWS` | entry | const | `src/adapter/screen-renderer/tool-window-arrangement.ts#DISPLAYED_WINDOWS` | PI-37 | 表示をステートマシンで読む 3 つの窓の一覧 ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `displayEventsBetween` | entry | function | `src/adapter/screen-renderer/tool-window-arrangement.ts#displayEventsBetween` | PI-37 | 窓の表示を今のものから求めるものへ移す出来事の並び（表 T-280、`WB-2`・`WB-3`・`WB-5`） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `DisplayLanguage` | entry | type | `src/adapter/screen-renderer/screen-renderer.ts#DisplayLanguage` | PI-37 | 型。 |
| `displayLanguageOf` | entry | function | `src/adapter/screen-renderer/screen-renderer.ts#displayLanguageOf` | PI-37 | 画面の言語（`S-99`、`screenLanguage`）を答える。 |
| `downloadPageAddress` | entry | function | `src/adapter/screen-renderer/notifications.ts#downloadPageAddress` | PI-37 | ダウンロードページ（`S-350`）の宛先。 |
| `DropCue` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#DropCue` | -- | interface DropCue |
| `DualCursorReadout` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#DualCursorReadout` | -- | interface DualCursorReadout |
| `ExportChooser` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#ExportChooser` | -- | interface ExportChooser extends OpenSurface |
| `exportFileNameOf` | entry | function | `src/adapter/screen-renderer/open-modals.ts#exportFileNameOf` | PI-37 | 文書名を 表 T-352 で整え、拡張子を付けた提案の名を作る（`FR-096`）。 |
| `ExportFormatChoice` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#ExportFormatChoice` | -- | interface ExportFormatChoice |
| `ExportFormatId` | entry | type | `src/adapter/screen-renderer/screen-renderer.ts#ExportFormatId` | PI-37 | 型。 |
| `FieldCommit` | entry | interface | `src/adapter/screen-renderer/screen-surface.ts#FieldCommit` | PI-37 | 型。 |
| `FieldEditPhaseChange` | entry | interface | `src/adapter/screen-renderer/screen-surface.ts#FieldEditPhaseChange` | PI-37 | 型。 |
| `filteredSearchRows` | entry | function | `src/adapter/screen-renderer/search-table-filters.ts#filteredSearchRows` | PI-37 | 検索ウィンドウのタスクの表に列のフィルターと並べ替えを当てた行。 |
| `FIT_SPAN_COPY_TEXT` | entry | const | `src/adapter/screen-renderer/screen-renderer.ts#FIT_SPAN_COPY_TEXT` | PI-37 | 文書設定の面の、現在表示中の期間をコピーする入口が確定する語。 |
| `grabbedShown` | entry | function | `src/adapter/screen-renderer/tool-window-arrangement.ts#grabbedShown` | PI-37 | 掴んだ窓の表示 ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `grabbedWindowBox` | entry | function | `src/adapter/screen-renderer/tool-window-arrangement.ts#grabbedWindowBox` | PI-37 | 掴みが窓の箱を動かした後の箱。 |
| `GuideCursorLabel` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#GuideCursorLabel` | -- | interface GuideCursorLabel |
| `Handed` | entry | interface | `src/adapter/screen-renderer/tool-window-arrangement.ts#Handed` | PI-37 | 型。 |
| `HeldPlaces` | entry | type | `src/adapter/screen-renderer/tool-window-arrangement.ts#HeldPlaces` | PI-37 | 型。 |
| `HelpEntry` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#HelpEntry` | -- | interface HelpEntry |
| `HelpLink` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#HelpLink` | -- | interface HelpLink |
| `HelpWindow` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#HelpWindow` | PI-37 | 型。 |
| `HelpWindowArea` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#HelpWindowArea` | -- | interface HelpWindowArea |
| `HOLIDAY_SETTINGS_SURFACE` | entry | const | `src/adapter/screen-renderer/holiday-settings.ts#HOLIDAY_SETTINGS_SURFACE` | PI-37 | 休日設定ウィンドウの名（`_assets/tbl-glossary.md` の `U-65`）。 |
| `HolidayExceptionLine` | entry | interface | `src/adapter/screen-renderer/holiday-settings.ts#HolidayExceptionLine` | PI-37 | 型。 |
| `HolidaySettings` | entry | interface | `src/adapter/screen-renderer/holiday-settings.ts#HolidaySettings` | PI-37 | 型。 |
| `holidaySettingsAfterEntry` | entry | function | `src/adapter/screen-renderer/holiday-settings.ts#holidaySettingsAfterEntry` | PI-37 | 休日設定ウィンドウの入口（`IC-132`、タイトルバーの `IC-129` 〜 `IC-131`・`IC-52` —— 表 T-344 の `WC-1`・`WC-11`）を押した後のウィンドウの値を答える。 |
| `HolidaySettingsBody` | entry | interface | `src/adapter/screen-renderer/holiday-settings.ts#HolidaySettingsBody` | PI-37 | 型。 |
| `HolidaySettingsCell` | entry | interface | `src/adapter/screen-renderer/holiday-settings.ts#HolidaySettingsCell` | PI-37 | 型。 |
| `HolidaySettingsEntry` | entry | interface | `src/adapter/screen-renderer/holiday-settings.ts#HolidaySettingsEntry` | PI-37 | 型。 |
| `HolidaySettingsFieldColumn` | entry | type | `src/adapter/screen-renderer/holiday-settings.ts#HolidaySettingsFieldColumn` | -- | type HolidaySettingsFieldColumn = 'weekStartDay' \| 'fromTime' \| 'toTime' \| 'name' \| 'fromDate' \| 'toDate' |
| `HolidaySettingsWindowState` | entry | interface | `src/adapter/screen-renderer/holiday-settings.ts#HolidaySettingsWindowState` | PI-37 | 型。 |
| `HolidayWorkingTimeLine` | entry | interface | `src/adapter/screen-renderer/holiday-settings.ts#HolidayWorkingTimeLine` | -- | interface HolidayWorkingTimeLine |
| `HorizontalScrollExtent` | entry | interface | `src/adapter/screen-renderer/screen-frame.ts#HorizontalScrollExtent` | PI-37 | interface HorizontalScrollExtent |
| `horizontalScrollExtentOf` | entry | function | `src/adapter/screen-renderer/screen-frame.ts#horizontalScrollExtentOf` | PI-37 | function horizontalScrollExtentOf(layout: LayoutInView, regions: ScreenRegions): HorizontalScrollExtent |
| `IconId` | entry | type | `src/adapter/screen-renderer/screen-renderer.ts#IconId` | PI-37 | 型。 |
| `ImportReportLine` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#ImportReportLine` | -- | interface ImportReportLine extends HeadMarked |
| `InsertedValues` | entry | type | `src/adapter/screen-renderer/notifications.ts#InsertedValues` | PI-37 | 型。 |
| `isCanvasElementShown` | entry | function | `src/adapter/screen-renderer/screen-renderer.ts#isCanvasElementShown` | -- | function isCanvasElementShown(settings: DocumentSettings, key: CanvasElementKey): boolean |
| `isFilterValueListed` | entry | function | `src/adapter/screen-renderer/table-window.ts#isFilterValueListed` | PI-37 | 列のフィルターの中の検索欄の語が、その項目の語に当たるか（`FR-151` の 表 T-330 の `SV-7`、比べ方は `SV-4`）。 |
| `isScheduleColorRow` | entry | function | `src/adapter/svg-renderer/svg-renderer.ts#isScheduleColorRow` | PI-37 | `SvgRenderer` の `isScheduleColorRow` を、`DomScreenSurface` へ渡すためにコピーせずに公開し直したもの。 |
| `JumpRipple` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#JumpRipple` | -- | interface JumpRipple |
| `LinkedWords` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#LinkedWords` | -- | interface LinkedWords |
| `MARK_COLOR_ROWS` | entry | const | `src/adapter/screen-renderer/table-window.ts#MARK_COLOR_ROWS` | PI-37 | `statusGlyphSvg` の絵が塗る 表 T-236 の行の並び。 |
| `markColorVariableOf` | entry | function | `src/adapter/screen-renderer/table-window.ts#markColorVariableOf` | PI-37 | 表 T-236 の行 ID から、その色を持つ CSS の変数の名を返す。 |
| `MarkGlyph` | entry | type | `src/adapter/screen-renderer/table-window.ts#MarkGlyph` | -- | type MarkGlyph = Parameters<typeof markerGlyphSvg>[0] \| 'suspicion' \| 'omission' \| 'settled' |
| `MergeCandidateLine` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#MergeCandidateLine` | -- | interface MergeCandidateLine |
| `nextSearchWindowTextSizeStep` | entry | function | `src/adapter/screen-renderer/search-window.ts#nextSearchWindowTextSizeStep` | PI-37 | `IC-127` の押下で、字の大きさの段を表 T-333 の並びの次へ進める（末尾の次は先頭 —— `FR-151` の 表 T-330 の `SV-16`） |
| `Notification` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#Notification` | PI-37 | 型。 |
| `OffsetDateValueTold` | entry | interface | `src/adapter/screen-renderer/notifications.ts#OffsetDateValueTold` | PI-37 | 型。 |
| `onScreenTaskGroupBoxesOf` | entry | function | `src/adapter/screen-renderer/task-group-panel.ts#onScreenTaskGroupBoxesOf` | PI-37 | 描いたタスクグループごとの `Task Group Panel` のタスクグループ見出しの矩形を、配置と各部の矩形から測る（`SC-1`・`FR-098`）。 |
| `OpenChoiceLine` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#OpenChoiceLine` | -- | interface OpenChoiceLine |
| `OpenChooser` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#OpenChooser` | -- | interface OpenChooser extends OpenSurface |
| `OPENED_DELAY_DIAGNOSIS_REPORT` | entry | const | `src/adapter/screen-renderer/delay-diagnosis-report.ts#OPENED_DELAY_DIAGNOSIS_REPORT` | PI-37 | 開いたばかりの遅延診断レポートの窓の値（表 T-346 の `RW-1`、`S-451`）。 |
| `OPENED_HOLIDAY_SETTINGS` | entry | const | `src/adapter/screen-renderer/holiday-settings.ts#OPENED_HOLIDAY_SETTINGS` | -- | const OPENED_HOLIDAY_SETTINGS: HolidaySettingsWindowState = |
| `OPENED_RESOURCE_LIST` | entry | const | `src/adapter/screen-renderer/resource-list.ts#OPENED_RESOURCE_LIST` | PI-37 | 開いたばかりの担当リストのウィンドウの値（表 T-370 の `RO-1`、`S-545`）。 |
| `OpenModal` | entry | type | `src/adapter/screen-renderer/screen-renderer.ts#OpenModal` | PI-37 | 型。 |
| `OpenSurface` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#OpenSurface` | -- | interface OpenSurface |
| `OverLongTextReading` | entry | type | `src/adapter/screen-renderer/screen-renderer.ts#OverLongTextReading` | -- | type OverLongTextReading = Extract<ScreenSession['fileFlow']['currentFileOperationState'], { kind: 'awaitingBrokenSpotsAnswer' }>['cutTexts'][number] |
| `PaletteGroup` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#PaletteGroup` | -- | interface PaletteGroup |
| `PanelDivider` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#PanelDivider` | -- | interface PanelDivider |
| `PanelFace` | entry | type | `src/adapter/screen-renderer/properties-panel.ts#PanelFace` | PI-37 | `panelFaceOf` が答える中身の種の型 |
| `panelFaceOf` | entry | function | `src/adapter/screen-renderer/properties-panel.ts#panelFaceOf` | PI-37 | プロパティパネルが欄を描いている 1 つの物の種を答える（`FR-006` の `IMPS-2021`、文書設定の面は `documentSettings`、どの物の欄も描いていないときは `null`）。 |
| `ParentTaskChoice` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#ParentTaskChoice` | -- | interface ParentTaskChoice |
| `placeOf` | entry | function | `src/adapter/screen-renderer/tool-window-arrangement.ts#placeOf` | PI-37 | 窓から表示を除いた置き場 ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `placesOf` | entry | function | `src/adapter/screen-renderer/tool-window-arrangement.ts#placesOf` | PI-37 | 次の窓の置き場から、保つ置き場を作る。 |
| `PrimaryModifier` | entry | type | `src/adapter/screen-renderer/tooltips.ts#PrimaryModifier` | PI-37 | 型。 |
| `ProfileItemsTold` | entry | interface | `src/adapter/screen-renderer/notifications.ts#ProfileItemsTold` | -- | interface ProfileItemsTold |
| `PROPERTIES_PANEL_SURFACE` | entry | const | `src/adapter/screen-renderer/tool-window-arrangement.ts#PROPERTIES_PANEL_SURFACE` | PI-37 | プロパティパネルの面の名 ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `PropertiesPanel` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#PropertiesPanel` | PI-37 | 型。 |
| `PropertyBadge` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#PropertyBadge` | -- | interface PropertyBadge |
| `PropertyControl` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#PropertyControl` | PI-37 | 型。 |
| `PropertyControlKind` | entry | type | `src/adapter/screen-renderer/screen-renderer.ts#PropertyControlKind` | PI-37 | 型。 |
| `PropertyField` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#PropertyField` | PI-37 | 型。 |
| `PropertyFieldColumn` | entry | type | `src/adapter/screen-renderer/screen-renderer.ts#PropertyFieldColumn` | -- | type PropertyFieldColumn = string |
| `PropertyFieldGroup` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#PropertyFieldGroup` | -- | interface PropertyFieldGroup |
| `PropertyFieldKey` | entry | type | `src/adapter/screen-renderer/screen-renderer.ts#PropertyFieldKey` | PI-37 | 型。 |
| `PropertyLink` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#PropertyLink` | -- | interface PropertyLink |
| `RaisedConfirmation` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#RaisedConfirmation` | PI-37 | 型。 |
| `RaisedNotification` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#RaisedNotification` | PI-37 | 型。 |
| `raisedNotificationsOf` | entry | function | `src/adapter/screen-renderer/notifications.ts#raisedNotificationsOf` | PI-37 | 立っている通知（`PI-39` の `ScreenSession`）から描く通知の形を作る（`NT-5`） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `rememberedOf` | entry | function | `src/adapter/screen-renderer/tool-window-arrangement.ts#rememberedOf` | PI-37 | 開き直す窓を、保った置き場から通常の表示で作る（`WB-6`・`RO-1`・`RW-1`） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `RESOURCE_LIST_SURFACE` | entry | const | `src/adapter/screen-renderer/tool-window-arrangement.ts#RESOURCE_LIST_SURFACE` | PI-37 | 担当リストの窓の面の名（表 T-103 の `U-49`） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `resourceListAfterEntry` | entry | function | `src/adapter/screen-renderer/resource-list.ts#resourceListAfterEntry` | PI-37 | 担当リストのウィンドウの入口（表 T-370 の `RO-1`・`RO-2`・表 T-330 の `SV-7`・`SV-8`、表 T-335 の `WB-2`・`WB-3`）を押した後のウィンドウの値を答える。 |
| `resourceListAfterFilterChange` | entry | function | `src/adapter/screen-renderer/resource-list.ts#resourceListAfterFilterChange` | PI-37 | 列のフィルターの変化と表示の列の印の変化を、担当リストのウィンドウの値へ当てる（表 T-330 の `SV-7`、表 T-353 の `TV-2`）。 |
| `resourceListColumnHeadings` | entry | function | `src/adapter/screen-renderer/resource-list.ts#resourceListColumnHeadings` | PI-37 | 担当リストの表（表 T-371）の列の一覧（列の行 ID・画面の名・値の種類）。 |
| `resourceListFromWindow` | entry | function | `src/adapter/screen-renderer/resource-list.ts#resourceListFromWindow` | PI-37 | 担当リストのウィンドウの中身 —— タイトルバー・タイトルバーの下の 1 行・表 T-371 の表 —— を作る（`FR-099` の 表 T-370） |
| `resourceListListedUidsOf` | entry | function | `src/adapter/screen-renderer/resource-list.ts#resourceListListedUidsOf` | PI-37 | 担当リストの表がいま並べている担当の `uid` —— 語と列のフィルターの後 —— を答える（表 T-370 の `RO-3`）。 |
| `ResourceListRowView` | entry | interface | `src/adapter/screen-renderer/resource-list.ts#ResourceListRowView` | PI-37 | 型。 |
| `resourceListTableRows` | entry | function | `src/adapter/screen-renderer/resource-list.ts#resourceListTableRows` | PI-37 | 担当リストの表に語と列のフィルターと並べ替えを当てた行を、画面に出す文字で答える。 |
| `ResourceListView` | entry | interface | `src/adapter/screen-renderer/resource-list.ts#ResourceListView` | PI-37 | 型。 |
| `resourceListWithColumnWidth` | entry | function | `src/adapter/screen-renderer/resource-list.ts#resourceListWithColumnWidth` | PI-37 | 列の境目（表 T-023d の `GR-28`）を引いた後の列の幅を、ウィンドウの値へ当てる（表 T-370 の `RO-9`）。 |
| `resourceListWithFilterClosed` | entry | function | `src/adapter/screen-renderer/resource-list.ts#resourceListWithFilterClosed` | PI-37 | 開いている列のフィルターを閉じたウィンドウの値を答える（表 T-330 の `SV-14`）。 |
| `RulerAbbreviation` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#RulerAbbreviation` | PI-37 | 型。 |
| `rulerWeekdayWords` | entry | function | `src/adapter/screen-renderer/screen-renderer.ts#rulerWeekdayWords` | PI-37 | 目盛の第 4 段が刷る曜日 7 語。 |
| `scheduleFilterBarOf` | entry | function | `src/adapter/screen-renderer/table-window.ts#scheduleFilterBarOf` | PI-37 | チェックで日程抽出バー（`U-67`）の語を、日程抽出している表の名・文書のタスクの数・描いているタスクの数から作る（表 T-353 の `TV-11`）。 |
| `ScheduleFilterBarView` | entry | interface | `src/adapter/screen-renderer/table-window.ts#ScheduleFilterBarView` | PI-37 | 型。 |
| `ScreenFrame` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#ScreenFrame` | PI-37 | 型。 |
| `ScreenPart` | entry | interface | `src/adapter/screen-renderer/screen-surface.ts#ScreenPart` | PI-37 | 型。 |
| `ScreenSurface` | entry | interface | `src/adapter/screen-renderer/screen-surface.ts#ScreenSurface` | PI-37 | 表 T-065 |
| `ScreenView` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#ScreenView` | PI-37 | 型。 |
| `screenViewFromRegions` | entry | function | `src/adapter/screen-renderer/screen-renderer.ts#screenViewFromRegions` | PI-37 | 根の状態（`PI-39` の `ScreenSession`）と `ScreenViewReadings` から `ScreenView` を作る。 |
| `ScreenViewReadings` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#ScreenViewReadings` | PI-37 | 型。 |
| `Scrollbar` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#Scrollbar` | -- | interface Scrollbar |
| `ScrollExtent` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#ScrollExtent` | -- | interface ScrollExtent |
| `scrollExtentOf` | entry | function | `src/adapter/screen-renderer/screen-frame.ts#scrollExtentOf` | PI-37 | 配置と各部の矩形と全体から `ScreenViewReadings` のスクロールの範囲を答える。 |
| `SEARCH_WINDOW_SURFACE` | entry | const | `src/adapter/screen-renderer/tool-window-arrangement.ts#SEARCH_WINDOW_SURFACE` | PI-37 | 検索の窓の面の名 ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `SearchColumnHeading` | entry | interface | `src/adapter/screen-renderer/search-table-filters.ts#SearchColumnHeading` | -- | interface SearchColumnHeading |
| `SearchFilterChange` | entry | type | `src/adapter/screen-renderer/table-window.ts#SearchFilterChange` | PI-37 | 型。 |
| `searchWindowAfterFilterChange` | entry | function | `src/adapter/screen-renderer/search-window.ts#searchWindowAfterFilterChange` | PI-37 | 開いているフィルターの値ごとの印の入れ外しと、日付の「いつから」「いつまで」の選びを、検索ウィンドウの覚えているフィルターへ当てる（`FR-151` の 表 T-330 の `SV-7`）。 |
| `searchWindowAfterFilterEntry` | entry | function | `src/adapter/screen-renderer/search-window.ts#searchWindowAfterFilterEntry` | PI-37 | 開いている列のフィルターの入口（`IC-123` 〜 `IC-126`）の押下を、検索ウィンドウの覚えているフィルターと並べ替えへ当てる（`FR-151` の 表 T-330 の `SV-7`・`SV-8`）。 |
| `searchWindowFromSession` | entry | function | `src/adapter/screen-renderer/search-window.ts#searchWindowFromSession` | -- | function searchWindowFromSession( session: ScreenSession, panel: SearchWindowSession, view: TableView, schedule: ScheduleData, canvas: ScreenRect, lastDiagno... |
| `SearchWindowShown` | entry | type | `src/adapter/screen-renderer/search-window.ts#SearchWindowShown` | -- | type SearchWindowShown = WindowSizeMode |
| `SearchWindowView` | entry | interface | `src/adapter/screen-renderer/search-window.ts#SearchWindowView` | PI-37 | 型。 |
| `searchWindowWithColumnWidth` | entry | function | `src/adapter/screen-renderer/search-window.ts#searchWindowWithColumnWidth` | PI-37 | 列の境目（表 T-023d の `GR-28`）を引いた後の列の幅を、検索ウィンドウの覚えている列の幅へ当てる（`FR-151` の 表 T-330 の `SV-18`）。 |
| `searchWindowWithFilterClosed` | entry | function | `src/adapter/screen-renderer/search-window.ts#searchWindowWithFilterClosed` | PI-37 | 開いている列のフィルターを閉じた検索ウィンドウの値を答える。 |
| `searchWindowWithFilterOpened` | entry | function | `src/adapter/screen-renderer/search-window.ts#searchWindowWithFilterOpened` | PI-37 | 列の見出しの `IC-122` の押下を、その列のフィルターを開いた検索ウィンドウの値へ当てる（`FR-151` の 表 T-330 の `SV-7`）。 |
| `searchWindowWithTableViewsCleared` | entry | function | `src/adapter/screen-renderer/search-window.ts#searchWindowWithTableViewsCleared` | PI-37 | `IC-153` の押下で、タスクの表とコメントボックスの表の列のフィルターと並べ替えを戻し、開いているフィルターを閉じた検索ウィンドウの値を答える（`FR-151` の 表 T-330 の `SV-1`）。 |
| `settingDefaultOf` | entry | function | `src/adapter/screen-renderer/screen-renderer.ts#settingDefaultOf` | -- | function settingDefaultOf<TValue>(dottedKey: string): TValue |
| `shiftAmountText` | entry | function | `src/adapter/screen-renderer/notifications.ts#shiftAmountText` | -- | function shiftAmountText(minutes: number): string |
| `shownOf` | entry | function | `src/adapter/screen-renderer/tool-window-arrangement.ts#shownOf` | PI-37 | 表示のステートマシンから窓の表示（通常・最小化・最大化）を読む。 |
| `statusGlyphSvg` | entry | function | `src/adapter/screen-renderer/table-window.ts#statusGlyphSvg` | PI-37 | 表の進捗ステータスと診断結果の値の頭に描く絵（`SQ-15`・`SQ-5`・`DT-1`・`DT-11`・`RW-4`）。 |
| `storedColumnOf` | entry | function | `src/adapter/screen-renderer/search-table-filters.ts#storedColumnOf` | PI-37 | 表の列の行 ID から、`GRS JSON` が列を保存する名（列のフィルターの `column`）を返す。 |
| `tableAfterVisibilityChange` | entry | function | `src/adapter/screen-renderer/table-window.ts#tableAfterVisibilityChange` | PI-37 | 表示の列の印の入れ外しを、表の値の「表示」の行へ当てる（`FR-151` の 表 T-353 の `TV-2`）。 |
| `TableRowCells` | entry | interface | `src/adapter/screen-renderer/search-table-filters.ts#TableRowCells` | -- | interface TableRowCells |
| `tableViewsOnTheirColumns` | entry | function | `src/adapter/screen-renderer/table-window.ts#tableViewsOnTheirColumns` | PI-37 | 表の見え方から、その表に無い列の行 ID（表 T-372 の `column`）を持つ列のフィルターと並べ替えを外す（表 T-024a の `OP-18`）。 |
| `TableWindowState` | entry | interface | `src/adapter/screen-renderer/table-window.ts#TableWindowState` | PI-37 | 型。 |
| `tableWithScheduleFilterOff` | entry | function | `src/adapter/screen-renderer/table-window.ts#tableWithScheduleFilterOff` | -- | function tableWithScheduleFilterOff(view: TableView): TableView |
| `tableWithScheduleFilterToggled` | entry | function | `src/adapter/screen-renderer/table-window.ts#tableWithScheduleFilterToggled` | PI-37 | 表の日程抽出の入切を返す（表 T-353 の `TV-5`・`TV-8`）。 |
| `TaskGroupButtons` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#TaskGroupButtons` | -- | interface TaskGroupButtons |
| `TaskGroupDropCue` | entry | interface | `src/adapter/screen-renderer/task-group-panel.ts#TaskGroupDropCue` | -- | interface TaskGroupDropCue |
| `TaskGroupGrabCopy` | entry | interface | `src/adapter/screen-renderer/task-group-panel.ts#TaskGroupGrabCopy` | -- | interface TaskGroupGrabCopy |
| `TaskGroupPanel` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#TaskGroupPanel` | PI-37 | 型。 |
| `TaskGroupTitle` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#TaskGroupTitle` | PI-37 | 型。 |
| `taskGroupTitleFontPxOf` | entry | function | `src/adapter/screen-renderer/task-group-panel.ts#taskGroupTitleFontPxOf` | PI-37 | タスクグループ名の字の大きさ。 |
| `taskSearchColumnHeadings` | entry | function | `src/adapter/screen-renderer/search-table-filters.ts#taskSearchColumnHeadings` | PI-37 | 検索ウィンドウのタスクの表の列の一覧（列の行 ID・画面の名・値の種類）。 |
| `TimeShiftPreview` | entry | interface | `src/adapter/screen-renderer/notifications.ts#TimeShiftPreview` | -- | interface TimeShiftPreview |
| `timeShiftQuestionItems` | entry | function | `src/adapter/screen-renderer/notifications.ts#timeShiftQuestionItems` | PI-37 | タイムシフトの確認（`QN-14`）の文の下に並べる行（表 T-377 の `BS-3`） |
| `Tooltip` | entry | interface | `src/adapter/screen-renderer/screen-renderer.ts#Tooltip` | PI-37 | 型。 |
| `TooltipAnchor` | entry | type | `src/adapter/screen-renderer/screen-renderer.ts#TooltipAnchor` | PI-37 | 型。 |
| `TooltipRow` | entry | type | `src/adapter/screen-renderer/screen-renderer.ts#TooltipRow` | -- | type TooltipRow = \| { readonly kind: 'whole'; readonly text: string } \| { readonly kind: 'labeled'; readonly label: string; readonly value: string; readonly ... |
| `ToolWindow` | entry | type | `src/adapter/screen-renderer/tool-window-arrangement.ts#ToolWindow` | PI-37 | 型。 |
| `UI_PART_NAMES` | entry | const | `src/adapter/screen-renderer/screen-renderer.ts#UI_PART_NAMES` | PI-37 | 表 T-103 の行 ID から、その行が定める UI パーツの名を引く表。 |
| `UNASSIGNED_ROW_KEY` | entry | const | `src/adapter/screen-renderer/table-window.ts#UNASSIGNED_ROW_KEY` | PI-37 | 担当リストの表の（担当なし）の行の鍵（表 T-370 の `RO-5`）。 |
| `UNTITLED_DOCUMENT_TITLE` | entry | const | `src/adapter/screen-renderer/open-modals.ts#UNTITLED_DOCUMENT_TITLE` | PI-37 | `AT-3` の文書名が `null` のときに見出しへ出す語 `Untitled`。 |
| `VerticalScrollExtent` | entry | interface | `src/adapter/screen-renderer/screen-frame.ts#VerticalScrollExtent` | PI-37 | 型。 |
| `verticalScrollExtentOf` | entry | function | `src/adapter/screen-renderer/screen-frame.ts#verticalScrollExtentOf` | PI-37 | スクロールつまみが表す全体を配置と各部の矩形から測る —— `GR-21` の「内容の範囲といま見えている範囲の和」。 |
| `VisibilityKey` | entry | type | `src/adapter/screen-renderer/table-window.ts#VisibilityKey` | PI-37 | 型。 |
| `WholeScheduleShiftPreview` | entry | interface | `src/adapter/screen-renderer/notifications.ts#WholeScheduleShiftPreview` | -- | interface WholeScheduleShiftPreview |
| `wholeScheduleShiftQuestionItems` | entry | function | `src/adapter/screen-renderer/notifications.ts#wholeScheduleShiftQuestionItems` | PI-37 | 全体日程シフトの確認（`QN-15`）の文の下に並べる行（表 T-379 の `WH-11`） |
| `windowBoxAfterGrab` | entry | function | `src/adapter/screen-renderer/window-box.ts#windowBoxAfterGrab` | PI-37 | ウィンドウ（`FR-036` の 表 T-335）のタイトルバーの帯（表 T-023d の `GR-24`）か縁（`GR-25`）を掴んで引いた後の箱を、範囲の中と下限（`S-423`・`S-424`）の上に収めて答える（`WB-8`・`WB-9`）。 |
| `windowBoxOf` | entry | function | `src/adapter/screen-renderer/window-box.ts#windowBoxOf` | PI-37 | ウィンドウを描く箱を、表示の状態（通常・最小化・最大化）から答える（表 T-335 の `WB-1` 〜 `WB-3`）。 |
| `windowEdgeAt` | entry | function | `src/adapter/screen-renderer/window-box.ts#windowEdgeAt` | PI-37 | 点が、箱の縁の内と外の掴み代（表 T-023d の `GR-25`、幅は `S-426`）のどの辺か角の上かを答える。 |
| `WindowName` | entry | type | `src/entity/document-model/screen-state/screen-state.ts#WindowName` | PI-37 | 型。 |
| `windowNormalBoxOf` | entry | function | `src/adapter/screen-renderer/window-box.ts#windowNormalBoxOf` | PI-37 | ウィンドウの `WB-1` の箱を、覚えた位置と大きさ（無ければ既定の箱）から、範囲に収めて答える（表 T-335 の `WB-1`・`WB-6`）。 |
| `WindowPlace` | entry | type | `src/adapter/screen-renderer/window-box.ts#WindowPlace` | PI-37 | 型。 |
| `windowPlaceOf` | entry | function | `src/adapter/screen-renderer/window-box.ts#windowPlaceOf` | PI-37 | 掴みを離した箱を、覚える位置と大きさにする（表 T-335 の `WB-8`・`WB-9`）。 |
| `WindowPlaces` | entry | interface | `src/adapter/screen-renderer/tool-window-arrangement.ts#WindowPlaces` | PI-37 | 型。 |
| `windowPlacesAfterClosing` | entry | function | `src/adapter/screen-renderer/tool-window-arrangement.ts#windowPlacesAfterClosing` | PI-37 | ヘルプと面が閉じた後の置き場（`WB-6`・`WB-10`） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `windowPlacesAfterColumnDrag` | entry | function | `src/adapter/screen-renderer/tool-window-arrangement.ts#windowPlacesAfterColumnDrag` | PI-37 | 列の縁を掴んで変えた列の幅（`SV-18`・`RW-9`） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `windowPlacesAfterEscape` | entry | function | `src/adapter/screen-renderer/tool-window-arrangement.ts#windowPlacesAfterEscape` | PI-37 | `Esc` の段（`RG-16`）で、開いた列のフィルターを閉じた置き場。 |
| `windowPlacesAfterGrab` | entry | function | `src/adapter/screen-renderer/tool-window-arrangement.ts#windowPlacesAfterGrab` | PI-37 | 掴んで動かした窓の置き場（`WB-8`・`WB-9`） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `windowPlacesAtPress` | entry | function | `src/adapter/screen-renderer/tool-window-arrangement.ts#windowPlacesAtPress` | PI-37 | 押した窓を前へ出し、外の押しで開いた列のフィルターを閉じる（`WB-11`・`SV-7`・`IN-1`）。 |
| `WindowSizeMode` | entry | type | `src/adapter/screen-renderer/window-box.ts#WindowSizeMode` | PI-37 | 型。 |
| `windowsNow` | entry | function | `src/adapter/screen-renderer/tool-window-arrangement.ts#windowsNow` | PI-37 | 保った置き場と表示のステートマシンから、いまの窓の置き場を作る（`S-451`・`S-545`・`S-639`） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `WindowStep` | entry | interface | `src/adapter/screen-renderer/table-window.ts#WindowStep` | -- | interface WindowStep |
| `withFrontTableWindowSettled` | entry | function | `src/adapter/screen-renderer/tool-window-arrangement.ts#withFrontTableWindowSettled` | PI-37 | 前の窓が閉じたとき、その前に出ていた窓を前にする（`WB-11`・`RW-5`・`RO-6`） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `withHolidaySettings` | entry | function | `src/adapter/screen-renderer/tool-window-arrangement.ts#withHolidaySettings` | PI-37 | 休日設定の窓を置き、開いたか前へ出た窓を前にする（`WC-11`・`WB-11`） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `withTableWindowRaised` | entry | function | `src/adapter/screen-renderer/tool-window-arrangement.ts#withTableWindowRaised` | PI-37 | 窓を前へ出す（`WB-11`、層 `UZ-6`） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `withTableWindows` | entry | function | `src/adapter/screen-renderer/tool-window-arrangement.ts#withTableWindows` | PI-37 | 遅延診断レポートと担当リストの窓を置き、開いたか前へ出た窓を前にする（`RO-1`・`RW-1`・`WB-11`） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `appHeaderItemsFromDocument` | file only | function | `src/adapter/screen-renderer/app-header-items.ts#appHeaderItemsFromDocument` | -- | function appHeaderItemsFromDocument( schedule: ScheduleData, settings: DocumentSettings, session: ScreenSession, readings: ScreenViewReadings, ): AppHeaderItems |
| `BrandingPlace` | file only | interface | `src/adapter/screen-renderer/app-header-items.ts#BrandingPlace` | -- | interface BrandingPlace |
| `brandingPlaceOf` | file only | function | `src/adapter/screen-renderer/app-header-items.ts#brandingPlaceOf` | -- | function brandingPlaceOf(): BrandingPlace |
| `displayScaleMessageText` | file only | function | `src/adapter/screen-renderer/app-header-items.ts#displayScaleMessageText` | -- | function displayScaleMessageText( displayScale: number, end: 'max' \| 'min' \| null, language: DisplayLanguage, ): string |
| `withColorFields` | file only | function | `src/adapter/screen-renderer/color-fields.ts#withColorFields` | -- | function withColorFields(fields: readonly PropertyField[], look: ColorLook): readonly PropertyField[] |
| `withFieldWords` | file only | function | `src/adapter/screen-renderer/color-fields.ts#withFieldWords` | -- | function withFieldWords(fields: readonly PropertyField[], language: DisplayLanguage, isTimeOfDayVisible: boolean): readonly PropertyField[] |
| `commandPaletteFromSession` | file only | function | `src/adapter/screen-renderer/command-palette.ts#commandPaletteFromSession` | -- | function commandPaletteFromSession( session: ScreenSession, settings: DocumentSettings, selection: Selection, readings: ScreenViewReadings, schedule?: Schedu... |
| `ASPECT_WORDS` | file only | const | `src/adapter/screen-renderer/delay-diagnosis-report.ts#ASPECT_WORDS` | -- | const ASPECT_WORDS: ReadonlyMap<string, LanguageWord> = new Map(displayWords.delayReportAspects.map((entry) => [entry.specTableRowId, entry.text])) |
| `BLANK_WORD` | file only | const | `src/adapter/screen-renderer/delay-diagnosis-report.ts#BLANK_WORD` | -- | const BLANK_WORD = displayWords.searchWindow.find((entry) => entry.part === 'blank')?.text |
| `COLUMNS_ONLY_LANGUAGE` | file only | const | `src/adapter/screen-renderer/delay-diagnosis-report.ts#COLUMNS_ONLY_LANGUAGE` | -- | const COLUMNS_ONLY_LANGUAGE: DisplayLanguage = 'en' |
| `DELAY_REPORT_COLUMNS` | file only | const | `src/adapter/screen-renderer/delay-diagnosis-report.ts#DELAY_REPORT_COLUMNS` | -- | const DELAY_REPORT_COLUMNS: readonly string[] = displayWords.delayReportColumns.map((entry) => entry.specTableRowId) |
| `delayDiagnosisReportFromWindow` | file only | function | `src/adapter/screen-renderer/delay-diagnosis-report.ts#delayDiagnosisReportFromWindow` | -- | function delayDiagnosisReportFromWindow( session: ScreenSession, primaryModifier: PrimaryModifier, window: DelayDiagnosisReportWindow \| null, view: TableView... |
| `delayFixBundleOf` | file only | function | `src/adapter/screen-renderer/delay-fix-tables.ts#delayFixBundleOf` | -- | function delayFixBundleOf(rows: readonly FixProposalRow[]): readonly FixProposalRow[] |
| `DelayFixView` | file only | interface | `src/adapter/screen-renderer/delay-fix-tables.ts#DelayFixView` | -- | interface DelayFixView |
| `DelayReportLine` | file only | interface | `src/adapter/screen-renderer/delay-diagnosis-report.ts#DelayReportLine` | -- | interface DelayReportLine |
| `DelayReportRowView` | file only | interface | `src/adapter/screen-renderer/delay-diagnosis-report.ts#DelayReportRowView` | -- | interface DelayReportRowView extends SearchRowView |
| `filled` | file only | function | `src/adapter/screen-renderer/delay-diagnosis-report.ts#filled` | -- | function filled(pattern: string, slots: Readonly<Record<string, string \| number>>): string |
| `filterConditionText` | file only | function | `src/adapter/screen-renderer/delay-diagnosis-report.ts#filterConditionText` | -- | function filterConditionText(one: ColumnFilter, labelOf: (value: string) => string): string |
| `findingText` | file only | function | `src/adapter/screen-renderer/delay-diagnosis-report.ts#findingText` | -- | function findingText( one: ShownFinding, language: DisplayLanguage, times: ShownTimesAndTasks, ): string |
| `LanguageWord` | file only | type | `src/adapter/screen-renderer/delay-diagnosis-report.ts#LanguageWord` | -- | type LanguageWord = { readonly [L in DisplayLanguage]: string } |
| `LINK_TYPE_ABBREVIATIONS` | file only | const | `src/adapter/screen-renderer/delay-diagnosis-report.ts#LINK_TYPE_ABBREVIATIONS` | -- | const LINK_TYPE_ABBREVIATIONS: ReadonlyMap<number, string> = new Map( |
| `MILESTONE_ACHIEVED_REASON` | file only | const | `src/adapter/screen-renderer/delay-diagnosis-report.ts#MILESTONE_ACHIEVED_REASON` | -- | const MILESTONE_ACHIEVED_REASON: FindingReason = 'milestoneAchievedWithoutActualFinish' |
| `partWordOf` | file only | function | `src/adapter/screen-renderer/delay-diagnosis-report.ts#partWordOf` | -- | function partWordOf(words: ReadonlyMap<string, LanguageWord>, part: string, language: DisplayLanguage): string |
| `REASON_WORDS` | file only | const | `src/adapter/screen-renderer/delay-diagnosis-report.ts#REASON_WORDS` | -- | const REASON_WORDS: ReadonlyMap<string, LanguageWord> = new Map(displayWords.delayReportReasons.map((entry) => [entry.part, entry.text])) |
| `rowWordOf` | file only | function | `src/adapter/screen-renderer/delay-diagnosis-report.ts#rowWordOf` | -- | function rowWordOf(words: ReadonlyMap<string, LanguageWord>, row: string, language: DisplayLanguage): string |
| `ShownTimesAndTasks` | file only | interface | `src/adapter/screen-renderer/delay-diagnosis-report.ts#ShownTimesAndTasks` | -- | interface ShownTimesAndTasks extends ShownTimes |
| `shownTimesOf` | file only | function | `src/adapter/screen-renderer/delay-diagnosis-report.ts#shownTimesOf` | -- | function shownTimesOf(report: ReportAsHeld, schedule: ScheduleData, isTimeOfDayVisible: boolean \| undefined, viewTimeZone: unknown): ShownTimesAndTasks |
| `CHECK_MARK` | file only | const | `src/adapter/screen-renderer/delay-fix-tables.ts#CHECK_MARK` | -- | const CHECK_MARK = '\u2713' |
| `delayDiagnosisReportWithAdoptAll` | file only | function | `src/adapter/screen-renderer/delay-fix-tables.ts#delayDiagnosisReportWithAdoptAll` | -- | function delayDiagnosisReportWithAdoptAll<W extends DelayFixHoldingWindow>(window: W, tables: DelayFixTables): W |
| `delayDiagnosisReportWithFixHeading` | file only | function | `src/adapter/screen-renderer/delay-fix-tables.ts#delayDiagnosisReportWithFixHeading` | -- | function delayDiagnosisReportWithFixHeading<W extends DelayFixHoldingWindow>( window: W, tables: DelayFixTables, heading: { readonly isChecked: boolean; read... |
| `delayDiagnosisReportWithPick` | file only | function | `src/adapter/screen-renderer/delay-fix-tables.ts#delayDiagnosisReportWithPick` | -- | function delayDiagnosisReportWithPick<W extends DelayFixHoldingWindow>(window: W, change: DelayFixPickChange): W |
| `delayFixAfterFilterChange` | file only | function | `src/adapter/screen-renderer/delay-fix-tables.ts#delayFixAfterFilterChange` | -- | function delayFixAfterFilterChange(window: DelayDiagnosisReportWindow, values: DelayFixWindowValues, change: SearchFilterChange): TableView |
| `DelayFixCellView` | file only | interface | `src/adapter/screen-renderer/delay-fix-tables.ts#DelayFixCellView` | -- | interface DelayFixCellView |
| `DelayFixFooterView` | file only | interface | `src/adapter/screen-renderer/delay-fix-tables.ts#DelayFixFooterView` | -- | interface DelayFixFooterView |
| `DelayFixHoldingWindow` | file only | interface | `src/adapter/screen-renderer/delay-fix-tables.ts#DelayFixHoldingWindow` | -- | interface DelayFixHoldingWindow |
| `DelayFixPickChange` | file only | type | `src/adapter/screen-renderer/delay-fix-tables.ts#DelayFixPickChange` | -- | type DelayFixPickChange = Extract<SearchFilterChange, { readonly kind: 'fixPick' }> |
| `DelayFixRowView` | file only | interface | `src/adapter/screen-renderer/delay-fix-tables.ts#DelayFixRowView` | -- | interface DelayFixRowView extends SearchRowView |
| `delayFixStepAfterEntry` | file only | function | `src/adapter/screen-renderer/delay-fix-tables.ts#delayFixStepAfterEntry` | -- | function delayFixStepAfterEntry( window: DelayDiagnosisReportWindow, view: TableView, entry: IconId, tables: DelayFixTables, words: FixWords, ): DelayReportS... |
| `DelayFixTables` | file only | interface | `src/adapter/screen-renderer/delay-fix-tables.ts#DelayFixTables` | -- | interface DelayFixTables |
| `delayFixValuesOf` | file only | function | `src/adapter/screen-renderer/delay-fix-tables.ts#delayFixValuesOf` | -- | function delayFixValuesOf(window: DelayFixHoldingWindow): DelayFixWindowValues |
| `delayFixViewOf` | file only | function | `src/adapter/screen-renderer/delay-fix-tables.ts#delayFixViewOf` | -- | function delayFixViewOf(values: DelayFixWindowValues, tables: DelayFixTables, words: FixWords, primaryModifier: PrimaryModifier): DelayFixView |
| `DelayFixWindowValues` | file only | interface | `src/adapter/screen-renderer/delay-fix-tables.ts#DelayFixWindowValues` | -- | interface DelayFixWindowValues |
| `DelayFixWriteForm` | file only | type | `src/adapter/screen-renderer/delay-fix-tables.ts#DelayFixWriteForm` | -- | type DelayFixWriteForm = 'beforeFixBackup' |
| `DelayReportAsk` | file only | type | `src/adapter/screen-renderer/delay-fix-tables.ts#DelayReportAsk` | -- | type DelayReportAsk = \| { readonly kind: 'applyFixes'; readonly fixBundle: readonly FixProposalRow[] } \| { readonly kind: 'fixWrite'; readonly writeForm: Del... |
| `DelayReportStep` | file only | interface | `src/adapter/screen-renderer/delay-fix-tables.ts#DelayReportStep` | -- | interface DelayReportStep extends WindowStep |
| `DelayReportTable` | file only | type | `src/adapter/screen-renderer/delay-fix-tables.ts#DelayReportTable` | -- | type DelayReportTable = 'diagnosis' \| 'proposals' \| 'log' |
| `FIX_CHECK_COLUMN` | file only | const | `src/adapter/screen-renderer/delay-fix-tables.ts#FIX_CHECK_COLUMN` | -- | const FIX_CHECK_COLUMN = 'FM-1' |
| `fixMarkdownOf` | file only | function | `src/adapter/screen-renderer/delay-fix-tables.ts#fixMarkdownOf` | -- | function fixMarkdownOf(window: DelayDiagnosisReportWindow, tables: DelayFixTables, words: FixWords): DelayFixMarkdown |
| `FixTable` | file only | type | `src/adapter/screen-renderer/delay-fix-tables.ts#FixTable` | -- | type FixTable = Exclude<DelayReportTable, 'diagnosis'> |
| `fixTableStepAfterEntry` | file only | function | `src/adapter/screen-renderer/delay-fix-tables.ts#fixTableStepAfterEntry` | -- | function fixTableStepAfterEntry( window: DelayDiagnosisReportWindow, view: TableView, entry: IconId, filterColumn: string \| null, answers: { readonly tables:... |
| `fixTableViewOf` | file only | function | `src/adapter/screen-renderer/delay-fix-tables.ts#fixTableViewOf` | -- | function fixTableViewOf( window: DelayDiagnosisReportWindow, table: FixTable, tables: DelayFixTables, words: FixWords, ): Pick<DelayDiagnosisReportView, 'row... |
| `fixWindowTableOf` | file only | function | `src/adapter/screen-renderer/delay-fix-tables.ts#fixWindowTableOf` | -- | function fixWindowTableOf( table: FixTable, found: () => readonly ShownFixRow[], language: DisplayLanguage, listed: { readonly rows: () => readonly ShownFixR... |
| `fixWordsOf` | file only | function | `src/adapter/screen-renderer/delay-fix-tables.ts#fixWordsOf` | -- | function fixWordsOf(schedule: ScheduleData, language: DisplayLanguage, report: DelayDiagnosisReport \| null, times: ShownTimesAndTasks): FixWords |
| `isAdoptable` | file only | function | `src/adapter/screen-renderer/delay-fix-tables.ts#isAdoptable` | -- | function isAdoptable(row: FixProposalRow): boolean |
| `isFindingOfRow` | file only | function | `src/adapter/screen-renderer/delay-fix-tables.ts#isFindingOfRow` | -- | function isFindingOfRow(one: DelayFinding, row: FixProposalRow \| FixLogRow): boolean |
| `NO_DELAY_FIX_TABLES` | file only | const | `src/adapter/screen-renderer/delay-fix-tables.ts#NO_DELAY_FIX_TABLES` | -- | const NO_DELAY_FIX_TABLES: DelayFixTables = { proposals: [], log: [] } |
| `NO_DELAY_FIX_VALUES` | file only | const | `src/adapter/screen-renderer/delay-fix-tables.ts#NO_DELAY_FIX_VALUES` | -- | const NO_DELAY_FIX_VALUES: DelayFixWindowValues = |
| `PROPOSAL_COLUMNS` | file only | const | `src/adapter/screen-renderer/delay-fix-tables.ts#PROPOSAL_COLUMNS` | -- | const PROPOSAL_COLUMNS: readonly string[] = delayFixColumnsOf('proposals', FIX_COLUMNS) |
| `windowOnTable` | file only | function | `src/adapter/screen-renderer/delay-fix-tables.ts#windowOnTable` | -- | function windowOnTable(window: DelayDiagnosisReportWindow, table: DelayReportTable): DelayDiagnosisReportWindow |
| `withFixValues` | file only | function | `src/adapter/screen-renderer/delay-fix-tables.ts#withFixValues` | -- | function withFixValues<W extends DelayFixHoldingWindow>(window: W, changed: Partial<DelayFixWindowValues>): W |
| `badgeOf` | file only | function | `src/adapter/screen-renderer/dependency-fields.ts#badgeOf` | -- | function badgeOf(dependency: PredecessorLink, language: DisplayLanguage): PropertyBadge \| null |
| `DEPENDENCIES_KEY_COLUMN` | file only | const | `src/adapter/screen-renderer/dependency-fields.ts#DEPENDENCIES_KEY_COLUMN` | -- | const DEPENDENCIES_KEY_COLUMN = 'dependencies' |
| `dependencyFields` | file only | function | `src/adapter/screen-renderer/dependency-fields.ts#dependencyFields` | -- | function dependencyFields( schedule: ScheduleData, dependency: PredecessorLink, successorUid: number, ordinal: number, halfWidthCharWidthOfFont: number, lang... |
| `lagText` | file only | function | `src/adapter/screen-renderer/dependency-fields.ts#lagText` | -- | function lagText(project: Project, dependency: PredecessorLink, inTime: ReadInstantOnSide \| null): string |
| `LagUnitLength` | file only | type | `src/adapter/screen-renderer/dependency-fields.ts#LagUnitLength` | -- | type LagUnitLength = number \| 'workingDay' \| 'workingWeek' \| 'workingMonth' \| null |
| `lagWordOf` | file only | function | `src/adapter/screen-renderer/dependency-fields.ts#lagWordOf` | -- | function lagWordOf(project: Project, dependency: PredecessorLink, language: DisplayLanguage, inTime: ReadInstantOnSide \| null): string |
| `linkedEndsOf` | file only | function | `src/adapter/screen-renderer/dependency-fields.ts#linkedEndsOf` | -- | function linkedEndsOf(schedule: ScheduleData, task: Task, column: string): readonly LinkedEnd[] |
| `checkField` | file only | function | `src/adapter/screen-renderer/document-settings-fields.ts#checkField` | -- | function checkField(settings: DocumentSettings, column: CheckColumn, language: DisplayLanguage): PropertyField |
| `documentInfoFields` | file only | function | `src/adapter/screen-renderer/document-settings-fields.ts#documentInfoFields` | -- | function documentInfoFields(project: ScheduleData['project'], language: DisplayLanguage, inTime: ReadInstantOnSide \| null): readonly PropertyField[] |
| `documentInfoGroupOf` | file only | function | `src/adapter/screen-renderer/document-settings-fields.ts#documentInfoGroupOf` | -- | function documentInfoGroupOf(language: DisplayLanguage): NonNullable<PropertiesPanel['documentInfoGroup']> |
| `drawnWidthField` | file only | function | `src/adapter/screen-renderer/document-settings-fields.ts#drawnWidthField` | -- | function drawnWidthField(readings: ScreenViewReadings, language: DisplayLanguage): PropertyField |
| `fitSpanField` | file only | function | `src/adapter/screen-renderer/document-settings-fields.ts#fitSpanField` | -- | function fitSpanField(settings: DocumentSettings, language: DisplayLanguage): PropertyField |
| `ProgressGapTolerance` | file only | type | `src/adapter/screen-renderer/document-settings-fields.ts#ProgressGapTolerance` | -- | type ProgressGapTolerance = NonNullable<NonNullable<DocumentSettings['delayDiagnosisSettings']>['parentChildTaskProgressGapTolerance']> |
| `progressGapToleranceField` | file only | function | `src/adapter/screen-renderer/document-settings-fields.ts#progressGapToleranceField` | -- | function progressGapToleranceField(settings: DocumentSettings, language: DisplayLanguage): PropertyField |
| `progressGapToleranceText` | file only | function | `src/adapter/screen-renderer/document-settings-fields.ts#progressGapToleranceText` | -- | function progressGapToleranceText({ workingDays, minutes }: ProgressGapTolerance): string |
| `shownInTimeOf` | file only | function | `src/adapter/screen-renderer/document-settings-fields.ts#shownInTimeOf` | -- | function shownInTimeOf(schedule: ScheduleData, settings: DocumentSettings): ReadInstantOnSide \| null |
| `shownSpanField` | file only | function | `src/adapter/screen-renderer/document-settings-fields.ts#shownSpanField` | -- | function shownSpanField(settings: DocumentSettings, readings: ScreenViewReadings, language: DisplayLanguage): PropertyField |
| `statusDateField` | file only | function | `src/adapter/screen-renderer/document-settings-fields.ts#statusDateField` | -- | function statusDateField(statusDate: string \| undefined, language: DisplayLanguage, inTime: ReadInstantOnSide \| null): PropertyField |
| `steppedSettingField` | file only | function | `src/adapter/screen-renderer/document-settings-fields.ts#steppedSettingField` | -- | function steppedSettingField(settings: DocumentSettings, column: SteppedSetting, language: DisplayLanguage): PropertyField |
| `taskGroupPanelWidthField` | file only | function | `src/adapter/screen-renderer/document-settings-fields.ts#taskGroupPanelWidthField` | -- | function taskGroupPanelWidthField(settings: DocumentSettings, language: DisplayLanguage): PropertyField |
| `themeHueField` | file only | function | `src/adapter/screen-renderer/document-settings-fields.ts#themeHueField` | -- | function themeHueField(hue: ThemeHueName, isDarkTheme: boolean, isMonochrome: boolean, language: DisplayLanguage): PropertyField |
| `themeHueOf` | file only | function | `src/adapter/screen-renderer/document-settings-fields.ts#themeHueOf` | -- | function themeHueOf(settings: DocumentSettings): ThemeHueName |
| `wholeScheduleShiftField` | file only | function | `src/adapter/screen-renderer/document-settings-fields.ts#wholeScheduleShiftField` | -- | function wholeScheduleShiftField(schedule: ScheduleData, screen: ScreenSession['screen'], language: DisplayLanguage): PropertyField |
| `defaultWorkingTimesText` | file only | function | `src/adapter/screen-renderer/holiday-settings.ts#defaultWorkingTimesText` | -- | function defaultWorkingTimesText(language: DisplayLanguage): string |
| `holidaySettingsOf` | file only | function | `src/adapter/screen-renderer/holiday-settings.ts#holidaySettingsOf` | -- | function holidaySettingsOf( session: ScreenSession, schedule: ScheduleData, window: HolidaySettingsWindowState \| null, canvas: ScreenRect, ): HolidaySettings... |
| `characterCountText` | file only | function | `src/adapter/screen-renderer/notifications.ts#characterCountText` | -- | function characterCountText(count: number): string |
| `confirmationAnswers` | file only | function | `src/adapter/screen-renderer/notifications.ts#confirmationAnswers` | -- | function confirmationAnswers(language: DisplayLanguage, isKeyAnswered: boolean): readonly ConfirmationAnswer[] |
| `confirmationFromSession` | file only | function | `src/adapter/screen-renderer/notifications.ts#confirmationFromSession` | -- | function confirmationFromSession( session: ScreenSession, readings: ScreenViewReadings, ): Confirmation \| null |
| `datePlaceText` | file only | function | `src/adapter/screen-renderer/notifications.ts#datePlaceText` | -- | function datePlaceText(place: DatePlace, language: DisplayLanguage): string |
| `datePlaceWord` | file only | function | `src/adapter/screen-renderer/notifications.ts#datePlaceWord` | -- | function datePlaceWord(part: string, language: DisplayLanguage): string |
| `filledOnce` | file only | function | `src/adapter/screen-renderer/notifications.ts#filledOnce` | -- | function filledOnce(word: string, slots: Slots): string |
| `HeadMarked` | file only | interface | `src/adapter/screen-renderer/notifications.ts#HeadMarked` | -- | interface HeadMarked |
| `ImportReferenceReadings` | file only | interface | `src/adapter/screen-renderer/notifications.ts#ImportReferenceReadings` | -- | interface ImportReferenceReadings |
| `KeptParentTaskReadings` | file only | interface | `src/adapter/screen-renderer/notifications.ts#KeptParentTaskReadings` | -- | interface KeptParentTaskReadings |
| `linkedWordsOf` | file only | function | `src/adapter/screen-renderer/notifications.ts#linkedWordsOf` | -- | function linkedWordsOf(word: string, relayPageAddress: string \| null = null): LinkedWords \| null |
| `notificationsFromSession` | file only | function | `src/adapter/screen-renderer/notifications.ts#notificationsFromSession` | -- | function notificationsFromSession(session: ScreenSession, readings: ScreenViewReadings): readonly Notification[] |
| `NotificationSlotValues` | file only | interface | `src/adapter/screen-renderer/notifications.ts#NotificationSlotValues` | -- | interface NotificationSlotValues |
| `offsetDateLineNamed` | file only | function | `src/adapter/screen-renderer/notifications.ts#offsetDateLineNamed` | -- | function offsetDateLineNamed<T extends ReportLineShape>( line: T, told: OffsetDateValueTold \| null \| undefined, language: DisplayLanguage, ): T |
| `questionCell` | file only | function | `src/adapter/screen-renderer/notifications.ts#questionCell` | -- | function questionCell(row: string, language: DisplayLanguage, primaryModifier: PrimaryModifier): string \| undefined |
| `questionHeadMark` | file only | function | `src/adapter/screen-renderer/notifications.ts#questionHeadMark` | -- | function questionHeadMark(language: DisplayLanguage): HeadMarked |
| `reasonHeadMark` | file only | function | `src/adapter/screen-renderer/notifications.ts#reasonHeadMark` | -- | function reasonHeadMark(reason: string, language: DisplayLanguage): HeadMarked |
| `reasonNextStepLink` | file only | function | `src/adapter/screen-renderer/notifications.ts#reasonNextStepLink` | -- | function reasonNextStepLink(reason: string, language: DisplayLanguage, relayPageAddress: string \| null = null): LinkedWords \| null |
| `reasonsHeadMark` | file only | function | `src/adapter/screen-renderer/notifications.ts#reasonsHeadMark` | -- | function reasonsHeadMark(reasons: readonly MarkedReason[], language: DisplayLanguage): HeadMarked |
| `reasonSurfaceWords` | file only | function | `src/adapter/screen-renderer/notifications.ts#reasonSurfaceWords` | -- | function reasonSurfaceWords( reason: string, language: DisplayLanguage, ): { readonly text: string; readonly nextStep: string; readonly dismissText: string } |
| `RefusalReadings` | file only | interface | `src/adapter/screen-renderer/notifications.ts#RefusalReadings` | -- | interface RefusalReadings |
| `removedParentLine` | file only | function | `src/adapter/screen-renderer/notifications.ts#removedParentLine` | -- | function removedParentLine(childName: string \| null, parentUid: number \| null, language: DisplayLanguage): string |
| `reportLineNamed` | file only | function | `src/adapter/screen-renderer/notifications.ts#reportLineNamed` | -- | function reportLineNamed<T extends ReportLineShape>( line: T, values: InsertedValues \| null \| undefined, language: DisplayLanguage, ): T |
| `shownDateTimeOf` | file only | function | `src/adapter/screen-renderer/notifications.ts#shownDateTimeOf` | -- | function shownDateTimeOf(stored: string): string |
| `skippedBaselineLine` | file only | function | `src/adapter/screen-renderer/notifications.ts#skippedBaselineLine` | -- | function skippedBaselineLine(taskName: string \| null, start: string \| null, finish: string \| null, language: DisplayLanguage): string |
| `skippedLinkLine` | file only | function | `src/adapter/screen-renderer/notifications.ts#skippedLinkLine` | -- | function skippedLinkLine(successorName: string \| null, predecessorUid: number, language: DisplayLanguage): string |
| `timeZoneAbbreviationOf` | file only | function | `src/adapter/screen-renderer/notifications.ts#timeZoneAbbreviationOf` | -- | function timeZoneAbbreviationOf(key: string, language: DisplayLanguage): string |
| `timeZoneFieldWord` | file only | function | `src/adapter/screen-renderer/notifications.ts#timeZoneFieldWord` | -- | function timeZoneFieldWord(part: string, language: DisplayLanguage): string |
| `timeZoneLinesOf` | file only | function | `src/adapter/screen-renderer/notifications.ts#timeZoneLinesOf` | -- | function timeZoneLinesOf(key: string, language: DisplayLanguage): readonly [string, string] |
| `wholeScheduleShiftFieldWord` | file only | function | `src/adapter/screen-renderer/notifications.ts#wholeScheduleShiftFieldWord` | -- | function wholeScheduleShiftFieldWord(part: string, language: DisplayLanguage): string |
| `zoneOffsetTextOf` | file only | function | `src/adapter/screen-renderer/notifications.ts#zoneOffsetTextOf` | -- | function zoneOffsetTextOf(offsetMinutes: number): string |
| `BrokenSpotsWords` | file only | interface | `src/adapter/screen-renderer/open-modals.ts#BrokenSpotsWords` | -- | interface BrokenSpotsWords |
| `DifferenceReviewBounds` | file only | interface | `src/adapter/screen-renderer/open-modals.ts#DifferenceReviewBounds` | -- | interface DifferenceReviewBounds |
| `differenceReviewBoundsOf` | file only | function | `src/adapter/screen-renderer/open-modals.ts#differenceReviewBoundsOf` | -- | function differenceReviewBoundsOf(regions: ScreenRegions, readings: ScreenViewReadings, isPaletteShown: boolean): DifferenceReviewBounds |
| `DifferenceReviewModal` | file only | interface | `src/adapter/screen-renderer/open-modals.ts#DifferenceReviewModal` | -- | interface DifferenceReviewModal extends OpenSurface |
| `exportNameBodyOf` | file only | function | `src/adapter/screen-renderer/open-modals.ts#exportNameBodyOf` | -- | function exportNameBodyOf(documentName: string): string |
| `helpWindowFromSession` | file only | function | `src/adapter/screen-renderer/open-modals.ts#helpWindowFromSession` | -- | function helpWindowFromSession( session: ScreenSession, primaryModifier: PrimaryModifier, area: HelpWindowArea, versions: HelpVersions = NO_VERSIONS, |
| `LimitationsModal` | file only | interface | `src/adapter/screen-renderer/open-modals.ts#LimitationsModal` | -- | interface LimitationsModal extends OpenSurface |
| `openModalFromSession` | file only | function | `src/adapter/screen-renderer/open-modals.ts#openModalFromSession` | -- | function openModalFromSession( session: ScreenSession, readings: ScreenViewReadings, settings: DocumentSettings, ): OpenModal \| Omit<DifferenceReviewModal, '... |
| `RelayDialogModal` | file only | interface | `src/adapter/screen-renderer/open-modals.ts#RelayDialogModal` | -- | interface RelayDialogModal extends OpenSurface |
| `WatermarkUnlockModal` | file only | interface | `src/adapter/screen-renderer/open-modals.ts#WatermarkUnlockModal` | -- | interface WatermarkUnlockModal extends OpenSurface, HeadMarked |
| `ACTUAL_LENGTH_ITEM` | file only | const | `src/adapter/screen-renderer/properties-panel.ts#ACTUAL_LENGTH_ITEM` | -- | const ACTUAL_LENGTH_ITEM = 'actualDuration' |
| `annotationBoundsOf` | file only | function | `src/adapter/screen-renderer/properties-panel.ts#annotationBoundsOf` | -- | function annotationBoundsOf( entity: PanelEntity, column: string, ): { readonly min: number; readonly max: number; readonly default: number } \| null |
| `ASCENDING_ENTRY` | file only | const | `src/adapter/screen-renderer/properties-panel.ts#ASCENDING_ENTRY` | -- | const ASCENDING_ENTRY: IconId = 'IC-123' |
| `assigneeCandidatesOf` | file only | function | `src/adapter/screen-renderer/task-fields.ts#assigneeCandidatesOf` | -- | function assigneeCandidatesOf( combo: Pick<AssigneeCombo, 'people' \| 'addWord'>, typed: string, isDescending: boolean, ): readonly AssigneeCandidate[] |
| `betaPlaceOf` | file only | function | `src/adapter/screen-renderer/properties-panel.ts#betaPlaceOf` | -- | function betaPlaceOf(entity: PanelEntity, column: string): BetaPlace |
| `breakSegmentsOf` | file only | function | `src/adapter/screen-renderer/properties-panel.ts#breakSegmentsOf` | -- | function breakSegmentsOf(entry: object \| undefined, language: DisplayLanguage): readonly string[] \| undefined |
| `CHECK_ALL_ENTRY` | file only | const | `src/adapter/screen-renderer/properties-panel.ts#CHECK_ALL_ENTRY` | -- | const CHECK_ALL_ENTRY: IconId = 'IC-125' |
| `commandItemOf` | file only | function | `src/adapter/screen-renderer/properties-panel.ts#commandItemOf` | -- | function commandItemOf(icon: IconId, language: DisplayLanguage): CommandItem |
| `controlInTime` | file only | function | `src/adapter/screen-renderer/properties-panel.ts#controlInTime` | -- | function controlInTime(control: PropertyControl, column: string): PropertyControl |
| `controlOf` | file only | function | `src/adapter/screen-renderer/properties-panel.ts#controlOf` | -- | function controlOf( key: PropertyFieldKey, entity: PanelEntity, column: string, text: string, halfWidthCharWidthOfFont: number, ): PropertyControl |
| `COUNT_SLOT` | file only | const | `src/adapter/screen-renderer/properties-panel.ts#COUNT_SLOT` | -- | const COUNT_SLOT = '{n}' |
| `DEPENDENCY_ITEMS` | file only | const | `src/adapter/screen-renderer/properties-panel.ts#DEPENDENCY_ITEMS` | -- | const DEPENDENCY_ITEMS: readonly DependencyPropertyItem[] = PROPERTY_ITEMS.filter( |
| `dependencyEndText` | file only | function | `src/adapter/screen-renderer/properties-panel.ts#dependencyEndText` | -- | function dependencyEndText(schedule: ScheduleData, uid: number, language: DisplayLanguage): string |
| `DESCENDING_ENTRY` | file only | const | `src/adapter/screen-renderer/properties-panel.ts#DESCENDING_ENTRY` | -- | const DESCENDING_ENTRY: IconId = 'IC-124' |
| `DISABLED_ENTRY` | file only | const | `src/adapter/screen-renderer/properties-panel.ts#DISABLED_ENTRY` | -- | const DISABLED_ENTRY = { isDisabled: true } as const |
| `itemName` | file only | function | `src/adapter/screen-renderer/properties-panel.ts#itemName` | -- | function itemName(row: string, language: DisplayLanguage, isMilestone = false): string |
| `LAG_FORMAT_UNITS` | file only | const | `src/adapter/screen-renderer/properties-panel.ts#LAG_FORMAT_UNITS` | -- | const LAG_FORMAT_UNITS: ReadonlyMap<number, { readonly symbol: string; readonly length: LagUnitLength }> = new Map([ |
| `LinkedEnd` | file only | interface | `src/adapter/screen-renderer/properties-panel.ts#LinkedEnd` | -- | interface LinkedEnd |
| `linkedEndControls` | file only | function | `src/adapter/screen-renderer/properties-panel.ts#linkedEndControls` | -- | function linkedEndControls( schedule: ScheduleData, task: Task, column: string, language: DisplayLanguage, inTime: ReadInstantOnSide \| null, ): readonly Prop... |
| `linkedNameOf` | file only | function | `src/adapter/screen-renderer/properties-panel.ts#linkedNameOf` | -- | function linkedNameOf(task: Task): string |
| `MINUTES_PER_ELAPSED_DAY` | file only | const | `src/adapter/screen-renderer/properties-panel.ts#MINUTES_PER_ELAPSED_DAY` | -- | const MINUTES_PER_ELAPSED_DAY = 24 * MINUTES_PER_HOUR |
| `MINUTES_PER_HOUR` | file only | const | `src/adapter/screen-renderer/properties-panel.ts#MINUTES_PER_HOUR` | -- | const MINUTES_PER_HOUR = 60 |
| `NAME_SLOT` | file only | const | `src/adapter/screen-renderer/properties-panel.ts#NAME_SLOT` | -- | const NAME_SLOT = '{name}' |
| `NamedField` | file only | type | `src/adapter/screen-renderer/properties-panel.ts#NamedField` | -- | type NamedField = Pick<PropertyField, 'name' \| 'nameBreakSegments'> |
| `namedField` | file only | function | `src/adapter/screen-renderer/properties-panel.ts#namedField` | -- | function namedField(name: string, segments: readonly string[] \| undefined): NamedField |
| `nameWithUid` | file only | function | `src/adapter/screen-renderer/properties-panel.ts#nameWithUid` | -- | function nameWithUid(name: string, uid: number, language: DisplayLanguage): string |
| `NO_ENTRY_WORDS` | file only | const | `src/adapter/screen-renderer/properties-panel.ts#NO_ENTRY_WORDS` | -- | const NO_ENTRY_WORDS = '' |
| `NO_ROOM_FLOOR` | file only | const | `src/adapter/screen-renderer/properties-panel.ts#NO_ROOM_FLOOR` | -- | const NO_ROOM_FLOOR = 0 |
| `PanelEntity` | file only | type | `src/adapter/screen-renderer/properties-panel.ts#PanelEntity` | -- | type PanelEntity = AppliesTo \| 'TaskStyle' |
| `panelValueOf` | file only | function | `src/adapter/screen-renderer/properties-panel.ts#panelValueOf` | -- | function panelValueOf(entity: PanelEntity, column: string, held: object): unknown |
| `PART_SEPARATOR` | file only | const | `src/adapter/screen-renderer/properties-panel.ts#PART_SEPARATOR` | -- | const PART_SEPARATOR = ' / ' |
| `partNamed` | file only | function | `src/adapter/screen-renderer/properties-panel.ts#partNamed` | -- | function partNamed(entries: readonly { readonly part: string }[], part: string, language: DisplayLanguage): NamedField |
| `projectOf` | file only | function | `src/adapter/screen-renderer/properties-panel.ts#projectOf` | -- | function projectOf(schedule: ScheduleData): Project |
| `propertiesPanelFromSelection` | file only | function | `src/adapter/screen-renderer/properties-panel.ts#propertiesPanelFromSelection` | -- | function propertiesPanelFromSelection( schedule: ScheduleData, settings: DocumentSettings, selection: Selection, session: ScreenSession, readings: ScreenView... |
| `PROPERTY_FIELD_WORDS` | file only | const | `src/adapter/screen-renderer/properties-panel.ts#PROPERTY_FIELD_WORDS` | -- | const PROPERTY_FIELD_WORDS = new Map(displayWords.propertyField.map((entry) => [entry.part, entry.text])) |
| `PropertyItem` | file only | type | `src/adapter/screen-renderer/properties-panel.ts#PropertyItem` | -- | type PropertyItem = |
| `READ_ONLY_ROWS` | file only | const | `src/adapter/screen-renderer/properties-panel.ts#READ_ONLY_ROWS` | -- | const READ_ONLY_ROWS: readonly string[] = propertyItems.items |
| `READOUT_PX_SLOT` | file only | const | `src/adapter/screen-renderer/properties-panel.ts#READOUT_PX_SLOT` | -- | const READOUT_PX_SLOT = '{px}' |
| `readoutLines` | file only | function | `src/adapter/screen-renderer/properties-panel.ts#readoutLines` | -- | function readoutLines(lines: readonly string[]): string |
| `settingsControl` | file only | function | `src/adapter/screen-renderer/properties-panel.ts#settingsControl` | -- | function settingsControl( key: PropertyFieldKey, kind: PropertyControl['kind'], text: string, widthInFontSizes: number, ): PropertyControl |
| `settingsNamed` | file only | function | `src/adapter/screen-renderer/properties-panel.ts#settingsNamed` | -- | function settingsNamed(key: string, language: DisplayLanguage): NamedField |
| `settingsWordOf` | file only | function | `src/adapter/screen-renderer/properties-panel.ts#settingsWordOf` | -- | function settingsWordOf(key: string): (typeof displayWords.settings)[number] \| undefined |
| `TASK_ITEMS` | file only | const | `src/adapter/screen-renderer/properties-panel.ts#TASK_ITEMS` | -- | const TASK_ITEMS: readonly TaskPropertyItem[] = PROPERTY_ITEMS.filter( |
| `TaskPropertyItem` | file only | type | `src/adapter/screen-renderer/properties-panel.ts#TaskPropertyItem` | -- | type TaskPropertyItem = Extract<PropertyItem, { heldBy: 'task' \| 'taskStyle' \| 'assignment' \| 'derived' }> |
| `textOfDateColumn` | file only | function | `src/adapter/screen-renderer/properties-panel.ts#textOfDateColumn` | -- | function textOfDateColumn(stored: unknown): string |
| `textOfDateTimeColumn` | file only | function | `src/adapter/screen-renderer/properties-panel.ts#textOfDateTimeColumn` | -- | function textOfDateTimeColumn(stored: unknown, side: DateTimeSide, inTime: ReadInstantOnSide): string |
| `textOfValue` | file only | function | `src/adapter/screen-renderer/properties-panel.ts#textOfValue` | -- | function textOfValue(value: unknown): string |
| `TIME_SHIFT_ENTRY` | file only | const | `src/adapter/screen-renderer/properties-panel.ts#TIME_SHIFT_ENTRY` | -- | const TIME_SHIFT_ENTRY: IconId = 'IC-162' |
| `TRANSPARENT` | file only | const | `src/adapter/screen-renderer/properties-panel.ts#TRANSPARENT` | -- | const TRANSPARENT = 'transparent' |
| `TYPED_LAG_FORMATS` | file only | const | `src/adapter/screen-renderer/properties-panel.ts#TYPED_LAG_FORMATS` | -- | const TYPED_LAG_FORMATS: readonly number[] = [...LAG_FORMAT_UNITS] |
| `TYPED_LENGTH_COLUMNS` | file only | const | `src/adapter/screen-renderer/properties-panel.ts#TYPED_LENGTH_COLUMNS` | -- | const TYPED_LENGTH_COLUMNS: readonly string[] = ['actualDuration', 'linkLag'] |
| `UNCHECK_ALL_ENTRY` | file only | const | `src/adapter/screen-renderer/properties-panel.ts#UNCHECK_ALL_ENTRY` | -- | const UNCHECK_ALL_ENTRY: IconId = 'IC-126' |
| `valueAt` | file only | function | `src/adapter/screen-renderer/properties-panel.ts#valueAt` | -- | function valueAt(settings: DocumentSettings, key: string): unknown |
| `widthOf` | file only | function | `src/adapter/screen-renderer/properties-panel.ts#widthOf` | -- | function widthOf(text: string, choices: readonly string[] \| null, halfWidthCharWidthOfFont: number): number |
| `readOnlySettingsFields` | file only | function | `src/adapter/screen-renderer/read-only-settings-fields.ts#readOnlySettingsFields` | -- | function readOnlySettingsFields(settings: DocumentSettings, schedule: ScheduleData, language: DisplayLanguage): readonly PropertyField[] |
| `readOnlyWord` | file only | function | `src/adapter/screen-renderer/read-only-settings-fields.ts#readOnlyWord` | -- | function readOnlyWord(part: string, language: DisplayLanguage): string |
| `RESOURCE_LIST_COLUMNS` | file only | const | `src/adapter/screen-renderer/resource-list.ts#RESOURCE_LIST_COLUMNS` | -- | const RESOURCE_LIST_COLUMNS: readonly string[] = displayWords.resourceListColumns.map((entry) => entry.specTableRowId) |
| `screenFrameFromRegions` | file only | function | `src/adapter/screen-renderer/screen-frame.ts#screenFrameFromRegions` | -- | function screenFrameFromRegions( regions: ScreenRegions, settings: DocumentSettings, session: ScreenSession, readings: ScreenViewReadings, ): ScreenFrame |
| `GrabbedWindowName` | file only | type | `src/adapter/screen-renderer/screen-surface.ts#GrabbedWindowName` | -- | type GrabbedWindowName = WindowName \| 'closeOnlyTitledSurface' |
| `WindowGrab` | file only | type | `src/adapter/screen-renderer/screen-surface.ts#WindowGrab` | -- | type WindowGrab = \| |
| `ASSIGNEE_SEPARATOR` | file only | const | `src/adapter/screen-renderer/search-table-filters.ts#ASSIGNEE_SEPARATOR` | -- | const ASSIGNEE_SEPARATOR = ', ' |
| `BLANK_SEARCH_VALUE` | file only | const | `src/adapter/screen-renderer/search-table-filters.ts#BLANK_SEARCH_VALUE` | -- | const BLANK_SEARCH_VALUE = '' |
| `ColumnFilter` | file only | interface | `src/adapter/screen-renderer/search-table-filters.ts#ColumnFilter` | -- | interface ColumnFilter |
| `columnHeadingsOf` | file only | function | `src/adapter/screen-renderer/search-table-filters.ts#columnHeadingsOf` | -- | function columnHeadingsOf( columns: readonly SearchColumn[], words: ReadonlyMap<string, { readonly ja: string; readonly en: string }>, isDate: (column: Searc... |
| `columnsOfTable` | file only | function | `src/adapter/screen-renderer/search-table-filters.ts#columnsOfTable` | -- | function columnsOfTable<Row>(table: TableColumns<Row>): readonly SearchColumn[] |
| `ColumnSort` | file only | interface | `src/adapter/screen-renderer/search-table-filters.ts#ColumnSort` | -- | interface ColumnSort |
| `columnValuesOf` | file only | function | `src/adapter/screen-renderer/search-table-filters.ts#columnValuesOf` | -- | function columnValuesOf( rows: SearchRows, column: SearchColumn, sort: ColumnSort \| null = null, |
| `COMMENT_BOX_SEARCH_COLUMNS` | file only | const | `src/adapter/screen-renderer/search-table-filters.ts#COMMENT_BOX_SEARCH_COLUMNS` | -- | const COMMENT_BOX_SEARCH_COLUMNS: readonly SearchColumn[] = ['SQ-7', 'SQ-8', 'SQ-9'] |
| `comparePercentTexts` | file only | function | `src/adapter/screen-renderer/search-table-filters.ts#comparePercentTexts` | -- | function comparePercentTexts(a: string, b: string): number |
| `compareStates` | file only | function | `src/adapter/screen-renderer/search-table-filters.ts#compareStates` | -- | function compareStates(a: string, b: string): number |
| `compareTaskTypes` | file only | function | `src/adapter/screen-renderer/search-table-filters.ts#compareTaskTypes` | -- | function compareTaskTypes(a: string, b: string): number |
| `filteredRowsIn` | file only | function | `src/adapter/screen-renderer/search-table-filters.ts#filteredRowsIn` | -- | function filteredRowsIn<Row>(rows: readonly Row[], table: TableColumns<Row>, look: StoredLook): readonly Row[] |
| `filteredTableRows` | file only | function | `src/adapter/screen-renderer/search-table-filters.ts#filteredTableRows` | -- | function filteredTableRows<Row>( rows: readonly Row[], table: TableColumns<Row>, columnFilters: readonly ColumnFilter[], sort: ColumnSort \| null, ): readonly... |
| `HIDE_VALUE` | file only | const | `src/adapter/screen-renderer/search-table-filters.ts#HIDE_VALUE` | -- | const HIDE_VALUE = 'hide' |
| `isDateSearchColumn` | file only | function | `src/adapter/screen-renderer/search-table-filters.ts#isDateSearchColumn` | -- | function isDateSearchColumn(column: SearchColumn): boolean |
| `percentText` | file only | function | `src/adapter/screen-renderer/search-table-filters.ts#percentText` | -- | function percentText(percent: number \| null): string |
| `searchBodyTextOf` | file only | function | `src/adapter/screen-renderer/search-table-filters.ts#searchBodyTextOf` | -- | function searchBodyTextOf(text: string): string |
| `SearchColumn` | file only | type | `src/adapter/screen-renderer/search-table-filters.ts#SearchColumn` | -- | type SearchColumn = string |
| `searchSortIn` | file only | function | `src/adapter/screen-renderer/search-table-filters.ts#searchSortIn` | -- | function searchSortIn(look: StoredLook): ColumnSort \| null |
| `SHOW_VALUE` | file only | const | `src/adapter/screen-renderer/search-table-filters.ts#SHOW_VALUE` | -- | const SHOW_VALUE = 'show' |
| `shownFiltersOf` | file only | function | `src/adapter/screen-renderer/search-table-filters.ts#shownFiltersOf` | -- | function shownFiltersOf(stored: StoredLook['columnFilters'], columns: readonly SearchColumn[]): readonly ColumnFilter[] |
| `shownSortIn` | file only | function | `src/adapter/screen-renderer/search-table-filters.ts#shownSortIn` | -- | function shownSortIn<Row>(look: StoredLook, table: TableColumns<Row>): ColumnSort \| null |
| `shownSortOf` | file only | function | `src/adapter/screen-renderer/search-table-filters.ts#shownSortOf` | -- | function shownSortOf(stored: StoredLook['columnSort'], columns: readonly SearchColumn[]): ColumnSort \| null |
| `STORED_COLUMN_OF_ROW` | file only | const | `src/adapter/screen-renderer/search-table-filters.ts#STORED_COLUMN_OF_ROW` | -- | const STORED_COLUMN_OF_ROW: Readonly<Record<SearchColumn, StoredColumn>> = |
| `StoredColumn` | file only | type | `src/adapter/screen-renderer/search-table-filters.ts#StoredColumn` | -- | type StoredColumn = StoredColumnFilter['column'] |
| `StoredColumnFilter` | file only | type | `src/adapter/screen-renderer/search-table-filters.ts#StoredColumnFilter` | -- | type StoredColumnFilter = NonNullable<TableView['columnFilters']>[number] |
| `StoredColumnSort` | file only | type | `src/adapter/screen-renderer/search-table-filters.ts#StoredColumnSort` | -- | type StoredColumnSort = NonNullable<TableView['columnSort']> |
| `storedFilterOf` | file only | function | `src/adapter/screen-renderer/search-table-filters.ts#storedFilterOf` | -- | function storedFilterOf(filter: ColumnFilter): StoredColumnFilter \| null |
| `StoredLook` | file only | type | `src/adapter/screen-renderer/search-table-filters.ts#StoredLook` | -- | type StoredLook = Pick<TableView, 'columnFilters' \| 'columnSort'> |
| `storedSortOf` | file only | function | `src/adapter/screen-renderer/search-table-filters.ts#storedSortOf` | -- | function storedSortOf(sort: ColumnSort): StoredColumnSort |
| `TableColumns` | file only | interface | `src/adapter/screen-renderer/search-table-filters.ts#TableColumns` | -- | interface TableColumns<Row> |
| `tableColumnValues` | file only | function | `src/adapter/screen-renderer/search-table-filters.ts#tableColumnValues` | -- | function tableColumnValues<Row>( rows: readonly Row[], table: TableColumns<Row>, column: SearchColumn, sort: ColumnSort \| null = null, |
| `TASK_GROUP_PATH_SEPARATOR` | file only | const | `src/adapter/screen-renderer/search-table-filters.ts#TASK_GROUP_PATH_SEPARATOR` | -- | const TASK_GROUP_PATH_SEPARATOR = ' \u2192 ' |
| `TASK_SEARCH_COLUMNS` | file only | const | `src/adapter/screen-renderer/search-table-filters.ts#TASK_SEARCH_COLUMNS` | -- | const TASK_SEARCH_COLUMNS: readonly SearchColumn[] = displayWords.searchColumns |
| `TASK_TYPES_ASCENDING` | file only | const | `src/adapter/screen-renderer/search-table-filters.ts#TASK_TYPES_ASCENDING` | -- | const TASK_TYPES_ASCENDING: readonly TaskType[] = ['task', 'milestone'] |
| `TaskMarkState` | file only | type | `src/adapter/screen-renderer/search-table-filters.ts#TaskMarkState` | -- | type TaskMarkState = TaskSearchRow['progressStatus'] \| 'DG-1' \| 'DG-2' \| 'DG-3' \| 'PM-4' |
| `taskMarkStateOf` | file only | function | `src/adapter/screen-renderer/search-table-filters.ts#taskMarkStateOf` | -- | function taskMarkStateOf(row: Pick<TaskSearchRow, 'progressStatus'> & { readonly progressMarker: ReturnType<typeof progressMarkerOf> }): TaskMarkState |
| `TaskType` | file only | type | `src/adapter/screen-renderer/search-table-filters.ts#TaskType` | -- | type TaskType = 'task' \| 'milestone' |
| `taskTypeOf` | file only | function | `src/adapter/screen-renderer/search-table-filters.ts#taskTypeOf` | -- | function taskTypeOf(isMilestone: boolean): TaskType |
| `DIAGNOSIS_STATUS_MARKS` | file only | const | `src/adapter/screen-renderer/search-window.ts#DIAGNOSIS_STATUS_MARKS` | -- | const DIAGNOSIS_STATUS_MARKS: Readonly<Record<DelayReportStatus, { readonly symbol: string; readonly glyph: MarkGlyph }>> = |
| `diagnosisStatusWordOf` | file only | function | `src/adapter/screen-renderer/search-window.ts#diagnosisStatusWordOf` | -- | function diagnosisStatusWordOf(status: DelayReportStatus, language: DisplayLanguage): string |
| `EntryRefusal` | file only | interface | `src/adapter/screen-renderer/table-window.ts#EntryRefusal` | -- | interface EntryRefusal |
| `isProgressState` | file only | function | `src/adapter/screen-renderer/search-window.ts#isProgressState` | -- | function isProgressState(value: string): value is ProgressStatus |
| `markedStateWordOf` | file only | function | `src/adapter/screen-renderer/search-window.ts#markedStateWordOf` | -- | function markedStateWordOf(state: ProgressStatus, language: DisplayLanguage): string |
| `SearchColumnView` | file only | interface | `src/adapter/screen-renderer/table-window.ts#SearchColumnView` | -- | interface SearchColumnView |
| `SearchFilterMenuView` | file only | type | `src/adapter/screen-renderer/table-window.ts#SearchFilterMenuView` | -- | type SearchFilterMenuView = \| |
| `SearchFilterValueView` | file only | interface | `src/adapter/screen-renderer/table-window.ts#SearchFilterValueView` | -- | interface SearchFilterValueView |
| `SearchRowView` | file only | interface | `src/adapter/screen-renderer/search-window.ts#SearchRowView` | -- | interface SearchRowView |
| `STATE_GLYPHS` | file only | const | `src/adapter/screen-renderer/search-window.ts#STATE_GLYPHS` | -- | const STATE_GLYPHS: { readonly [S in ProgressStatus]: MarkGlyph } = |
| `stateWordOf` | file only | function | `src/adapter/screen-renderer/search-window.ts#stateWordOf` | -- | function stateWordOf(state: TaskMarkState, language: DisplayLanguage): string |
| `taskStateWordOf` | file only | function | `src/adapter/screen-renderer/search-window.ts#taskStateWordOf` | -- | function taskStateWordOf( task: Task, statusDate: CalendarDay \| null, diagnosed: 'DG-1' \| 'DG-2' \| 'DG-3' \| undefined, language: DisplayLanguage, dayAt: Retu... |
| `taskTypeWordOf` | file only | function | `src/adapter/screen-renderer/search-window.ts#taskTypeWordOf` | -- | function taskTypeWordOf(taskType: string, language: DisplayLanguage): string |
| `taskTypeWordsIn` | file only | function | `src/adapter/screen-renderer/search-window.ts#taskTypeWordsIn` | -- | function taskTypeWordsIn(language: DisplayLanguage): readonly string[] |
| `windowTitleEntriesOf` | file only | function | `src/adapter/screen-renderer/table-window.ts#windowTitleEntriesOf` | -- | function windowTitleEntriesOf(shown: WindowSizeMode, language: DisplayLanguage): readonly CommandItem[] |
| `ACCEPTED_DATE_BOUNDS` | file only | const | `src/adapter/screen-renderer/table-window.ts#ACCEPTED_DATE_BOUNDS` | -- | const ACCEPTED_DATE_BOUNDS: DateBounds = { min: SETTINGS_CONSTANTS.importMinDate, max: SETTINGS_CONSTANTS.importMaxDate } |
| `clearEntryOf` | file only | function | `src/adapter/screen-renderer/table-window.ts#clearEntryOf` | -- | function clearEntryOf(view: TableView, language: DisplayLanguage): CommandItem |
| `DateBounds` | file only | interface | `src/adapter/screen-renderer/table-window.ts#DateBounds` | -- | interface DateBounds |
| `DATES_ONLY` | file only | const | `src/adapter/screen-renderer/table-window.ts#DATES_ONLY` | -- | const DATES_ONLY: ShownDateTimes = { isTimeOfDayVisible: false, instantOf: () => null, startSideOf: () => 'start' } |
| `dateText` | file only | function | `src/adapter/screen-renderer/table-window.ts#dateText` | -- | function dateText(stored: string \| null \| undefined): string |
| `dateTimeText` | file only | function | `src/adapter/screen-renderer/table-window.ts#dateTimeText` | -- | function dateTimeText(stored: string \| null \| undefined, times: ShownDateTimes, side: DateTimeSide): string |
| `entryOf` | file only | function | `src/adapter/screen-renderer/table-window.ts#entryOf` | -- | function entryOf(icon: IconId, language: DisplayLanguage, isChosen = false, label?: string): CommandItem |
| `isClearEntry` | file only | function | `src/adapter/screen-renderer/table-window.ts#isClearEntry` | -- | function isClearEntry(entry: IconId): boolean |
| `isFilteredByChecksIn` | file only | function | `src/adapter/screen-renderer/table-window.ts#isFilteredByChecksIn` | -- | function isFilteredByChecksIn(view: TableRowVisibility): boolean |
| `isRowShown` | file only | function | `src/adapter/screen-renderer/table-window.ts#isRowShown` | -- | function isRowShown(table: VisibilityTable, visibility: TableRowVisibility, key: VisibilityKey): boolean |
| `isScheduleFilterAppliedIn` | file only | function | `src/adapter/screen-renderer/table-window.ts#isScheduleFilterAppliedIn` | -- | function isScheduleFilterAppliedIn(settings: DocumentSettings, table: VisibilityTable): boolean |
| `isWorkingFilter` | file only | function | `src/adapter/screen-renderer/table-window.ts#isWorkingFilter` | -- | function isWorkingFilter(filter: ColumnFilter): boolean |
| `NO_NAME_WORD` | file only | const | `src/adapter/screen-renderer/table-window.ts#NO_NAME_WORD` | -- | const NO_NAME_WORD = displayWords.searchWindow.find((entry) => entry.part === 'noName')?.text |
| `openFilterIn` | file only | function | `src/adapter/screen-renderer/table-window.ts#openFilterIn` | -- | function openFilterIn(panel: TableWindowSession, shown: WindowSizeMode \| null, table: WindowTable): SearchColumn \| null |
| `panelWithFilterShut` | file only | function | `src/adapter/screen-renderer/table-window.ts#panelWithFilterShut` | -- | function panelWithFilterShut<P extends TableWindowSession>(panel: P): P |
| `scheduleFilterBarIn` | file only | function | `src/adapter/screen-renderer/table-window.ts#scheduleFilterBarIn` | -- | function scheduleFilterBarIn( schedule: ScheduleData, settings: DocumentSettings, shown: ReadonlySet<number> \| null, language: DisplayLanguage, ): ScheduleFi... |
| `scheduleFilterEntryOf` | file only | function | `src/adapter/screen-renderer/table-window.ts#scheduleFilterEntryOf` | -- | function scheduleFilterEntryOf(visibility: TableRowVisibility, readiness: ScheduleFilterReadiness, language: DisplayLanguage): CommandItem |
| `ScheduleFilterReadiness` | file only | type | `src/adapter/screen-renderer/table-window.ts#ScheduleFilterReadiness` | -- | type ScheduleFilterReadiness = 'ready' \| 'nothingChecked' |
| `scheduleFilterReadinessOf` | file only | function | `src/adapter/screen-renderer/table-window.ts#scheduleFilterReadinessOf` | -- | function scheduleFilterReadinessOf( table: VisibilityTable, visibility: TableRowVisibility, rowKeysOf: () => ReadonlySet<number>, ): ScheduleFilterReadiness |
| `scheduleFilterRefusalsOf` | file only | function | `src/adapter/screen-renderer/table-window.ts#scheduleFilterRefusalsOf` | -- | function scheduleFilterRefusalsOf(entry: CommandItem, readiness: ScheduleFilterReadiness, language: DisplayLanguage): readonly EntryRefusal[] |
| `shownDateText` | file only | function | `src/adapter/screen-renderer/table-window.ts#shownDateText` | -- | function shownDateText(stored: string \| null \| undefined): string |
| `ShownDateTimes` | file only | interface | `src/adapter/screen-renderer/table-window.ts#ShownDateTimes` | -- | interface ShownDateTimes |
| `shownDateTimesOf` | file only | function | `src/adapter/screen-renderer/table-window.ts#shownDateTimesOf` | -- | function shownDateTimesOf(schedule: ScheduleData, settings: Pick<DocumentSettings, 'isTimeOfDayVisible' \| 'viewTimeZone'>): ShownDateTimes |
| `shownRowKeysOf` | file only | function | `src/adapter/screen-renderer/table-window.ts#shownRowKeysOf` | -- | function shownRowKeysOf(table: VisibilityTable, visibility: TableRowVisibility): readonly number[] |
| `tableAfterFilterChange` | file only | function | `src/adapter/screen-renderer/table-window.ts#tableAfterFilterChange` | -- | function tableAfterFilterChange( panel: TableWindowSession, view: TableView, shown: WindowSizeMode \| null, change: SearchFilterChange, table: WindowTable, ):... |
| `tableAfterFilterEntry` | file only | function | `src/adapter/screen-renderer/table-window.ts#tableAfterFilterEntry` | -- | function tableAfterFilterEntry( panel: TableWindowSession, view: TableView, shown: WindowSizeMode \| null, entry: IconId, table: WindowTable, listed?: readonl... |
| `tableAfterShownChange` | file only | function | `src/adapter/screen-renderer/table-window.ts#tableAfterShownChange` | -- | function tableAfterShownChange(table: VisibilityTable, view: TableView, change: Extract<SearchFilterChange, { readonly kind: 'shown' }>): TableView |
| `tableColumnsOf` | file only | function | `src/adapter/screen-renderer/table-window.ts#tableColumnsOf` | -- | function tableColumnsOf( panel: TableWindowSession, view: TableView, table: WindowTable, language: DisplayLanguage, ): readonly SearchColumnView[] |
| `tableFilterMenuOf` | file only | function | `src/adapter/screen-renderer/table-window.ts#tableFilterMenuOf` | -- | function tableFilterMenuOf( view: TableView, column: SearchColumn, table: WindowTable, language: DisplayLanguage, ): SearchFilterMenuView |
| `TableLook` | file only | interface | `src/adapter/screen-renderer/table-window.ts#TableLook` | -- | interface TableLook |
| `TableWindowSession` | file only | type | `src/adapter/screen-renderer/table-window.ts#TableWindowSession` | -- | type TableWindowSession = Omit<SearchWindowSession, 'table' \| 'textSizeStep'> |
| `tableWithColumnWidth` | file only | function | `src/adapter/screen-renderer/table-window.ts#tableWithColumnWidth` | -- | function tableWithColumnWidth<P extends TableWindowSession>(panel: P, column: SearchColumn, width: number): P |
| `tableWithFilterClosed` | file only | function | `src/adapter/screen-renderer/table-window.ts#tableWithFilterClosed` | -- | function tableWithFilterClosed<P extends TableWindowSession>(panel: P, shown: WindowSizeMode \| null, table: WindowTable): P \| null |
| `tableWithFilterOpened` | file only | function | `src/adapter/screen-renderer/table-window.ts#tableWithFilterOpened` | -- | function tableWithFilterOpened<P extends TableWindowSession>( panel: P, shown: WindowSizeMode \| null, column: SearchColumn, table: WindowTable, ): P \| null |
| `tableWithScheduleFilterPressed` | file only | function | `src/adapter/screen-renderer/table-window.ts#tableWithScheduleFilterPressed` | -- | function tableWithScheduleFilterPressed(view: TableView, entry: IconId, readiness: () => ScheduleFilterReadiness): TableView \| null |
| `tableWithViewsCleared` | file only | function | `src/adapter/screen-renderer/table-window.ts#tableWithViewsCleared` | -- | function tableWithViewsCleared(view: TableView): TableView |
| `visibilityHeadingOf` | file only | function | `src/adapter/screen-renderer/table-window.ts#visibilityHeadingOf` | -- | function visibilityHeadingOf(readiness: ScheduleFilterReadiness): 'checked' \| 'empty' |
| `visibilityLabelOf` | file only | function | `src/adapter/screen-renderer/table-window.ts#visibilityLabelOf` | -- | function visibilityLabelOf(value: string, language: DisplayLanguage): string \| null |
| `windowAfterEntry` | file only | function | `src/adapter/screen-renderer/table-window.ts#windowAfterEntry` | -- | function windowAfterEntry( window: TableWindowState, view: TableView, entry: IconId, filterColumn: string \| null, answers: { readonly readiness: () => Schedu... |
| `windowColumnsViewOf` | file only | function | `src/adapter/screen-renderer/table-window.ts#windowColumnsViewOf` | -- | function windowColumnsViewOf( window: TableWindowState, view: TableView, table: WindowTable, language: DisplayLanguage, ): { readonly columns: readonly Searc... |
| `windowSizeModeAfterEntry` | file only | function | `src/adapter/screen-renderer/table-window.ts#windowSizeModeAfterEntry` | -- | function windowSizeModeAfterEntry(shown: WindowSizeMode, entry: IconId): WindowSizeMode \| null \| undefined |
| `WindowTable` | file only | interface | `src/adapter/screen-renderer/table-window.ts#WindowTable` | -- | interface WindowTable |
| `windowWithColumnWidth` | file only | function | `src/adapter/screen-renderer/table-window.ts#windowWithColumnWidth` | -- | function windowWithColumnWidth(window: TableWindowState, column: SearchColumn, width: number): TableWindowState |
| `withColumnSort` | file only | function | `src/adapter/screen-renderer/table-window.ts#withColumnSort` | -- | function withColumnSort(view: TableView, sort: ColumnSort \| null): TableView |
| `withShownFilters` | file only | function | `src/adapter/screen-renderer/table-window.ts#withShownFilters` | -- | function withShownFilters(view: TableView, filters: readonly ColumnFilter[]): TableView |
| `wordOf` | file only | function | `src/adapter/screen-renderer/table-window.ts#wordOf` | -- | function wordOf(held: { readonly [L in DisplayLanguage]: string } \| undefined, language: DisplayLanguage): string |
| `shownValueOf` | file only | function | `src/adapter/screen-renderer/task-fields.ts#shownValueOf` | -- | function shownValueOf(entity: PanelEntity, column: string, value: unknown): unknown |
| `taskFields` | file only | function | `src/adapter/screen-renderer/task-fields.ts#taskFields` | -- | function taskFields( schedule: ScheduleData, task: Task, halfWidthCharWidthOfFont: number, language: DisplayLanguage, inTime: ReadInstantOnSide \| null, ): re... |
| `rulerAbbreviationsOf` | file only | function | `src/adapter/screen-renderer/task-group-panel.ts#rulerAbbreviationsOf` | -- | function rulerAbbreviationsOf( regions: ScreenRegions, schedule: ScheduleData, storedSettings: DocumentSettings, language: DisplayLanguage, ): readonly Ruler... |
| `TaskGroupPanelEntryNames` | file only | interface | `src/adapter/screen-renderer/task-group-panel.ts#TaskGroupPanelEntryNames` | -- | interface TaskGroupPanelEntryNames |
| `taskGroupPanelFromSchedule` | file only | function | `src/adapter/screen-renderer/task-group-panel.ts#taskGroupPanelFromSchedule` | -- | function taskGroupPanelFromSchedule( schedule: ScheduleData, storedSettings: DocumentSettings, _selection: Selection, session: ScreenSession, readings: Scree... |
| `panelWithTextLimits` | file only | function | `src/adapter/screen-renderer/text-limits.ts#panelWithTextLimits` | -- | function panelWithTextLimits(panel: PropertiesPanel \| null): PropertiesPanel \| null |
| `TextLimit` | file only | interface | `src/adapter/screen-renderer/text-limits.ts#TextLimit` | -- | interface TextLimit |
| `textLimitOf` | file only | function | `src/adapter/screen-renderer/text-limits.ts#textLimitOf` | -- | function textLimitOf(key: PropertyFieldKey, fieldName: string, isMultiLine = false): TextLimit \| undefined |
| `baseTimeZoneField` | file only | function | `src/adapter/screen-renderer/time-zone-fields.ts#baseTimeZoneField` | -- | function baseTimeZoneField( schedule: ScheduleData, settings: DocumentSettings, screen: ScreenSession['screen'], language: DisplayLanguage, ): PropertyField |
| `displayTimeZonesFields` | file only | function | `src/adapter/screen-renderer/time-zone-fields.ts#displayTimeZonesFields` | -- | function displayTimeZonesFields(settings: DocumentSettings, language: DisplayLanguage): readonly PropertyField[] |
| `READOUT_LINE_BREAK` | file only | const | `src/adapter/screen-renderer/time-zone-fields.ts#READOUT_LINE_BREAK` | -- | const READOUT_LINE_BREAK = '\n' |
| `timeShiftField` | file only | function | `src/adapter/screen-renderer/time-zone-fields.ts#timeShiftField` | -- | function timeShiftField(screen: ScreenSession['screen'], language: DisplayLanguage): PropertyField |
| `assignmentWords` | file only | function | `src/adapter/screen-renderer/tooltips.ts#assignmentWords` | -- | function assignmentWords(keys: string \| null, press: string \| null, language: DisplayLanguage): string \| null |
| `baselineHint` | file only | function | `src/adapter/screen-renderer/tooltips.ts#baselineHint` | -- | function baselineHint(baseline: BaselineTask, schedule: ScheduleData \| null, language: DisplayLanguage, times = NO_HINT_TIMES): string |
| `cursorDateText` | file only | function | `src/adapter/screen-renderer/tooltips.ts#cursorDateText` | -- | function cursorDateText(day: CalendarDay, language: DisplayLanguage): string |
| `deadlineHint` | file only | function | `src/adapter/screen-renderer/tooltips.ts#deadlineHint` | -- | function deadlineHint(task: Task, schedule: ScheduleData \| null, language: DisplayLanguage, times = NO_HINT_TIMES): string \| null |
| `dualCursorReadoutOf` | file only | function | `src/adapter/screen-renderer/tooltips.ts#dualCursorReadoutOf` | -- | function dualCursorReadoutOf( regions: ScreenRegions, settings: DocumentSettings, session: ScreenSession, readings: ScreenViewReadings, dataRegion?: string, ... |
| `guideCursorLabelOf` | file only | function | `src/adapter/screen-renderer/tooltips.ts#guideCursorLabelOf` | -- | function guideCursorLabelOf( regions: ScreenRegions, settings: DocumentSettings, session: ScreenSession, readings: ScreenViewReadings, tooltips: readonly Too... |
| `iconHint` | file only | function | `src/adapter/screen-renderer/tooltips.ts#iconHint` | -- | function iconHint(icon: IconId, language: DisplayLanguage): string |
| `iconLabel` | file only | function | `src/adapter/screen-renderer/tooltips.ts#iconLabel` | -- | function iconLabel(icon: IconId, language: DisplayLanguage): string |
| `KeyNameReadings` | file only | interface | `src/adapter/screen-renderer/tooltips.ts#KeyNameReadings` | -- | interface KeyNameReadings |
| `keysWords` | file only | function | `src/adapter/screen-renderer/tooltips.ts#keysWords` | -- | function keysWords(keys: readonly (readonly string[])[] \| null, language: DisplayLanguage, primaryModifier: PrimaryModifier): string \| null |
| `pressWords` | file only | function | `src/adapter/screen-renderer/tooltips.ts#pressWords` | -- | function pressWords(row: string \| null, language: DisplayLanguage, primaryModifier: PrimaryModifier): string \| null |
| `primaryModifierOf` | file only | function | `src/adapter/screen-renderer/tooltips.ts#primaryModifierOf` | -- | function primaryModifierOf(readings: KeyNameReadings): PrimaryModifier |
| `tooltipsFromScreenView` | file only | function | `src/adapter/screen-renderer/tooltips.ts#tooltipsFromScreenView` | -- | function tooltipsFromScreenView( shown: Omit<ScreenView, 'tooltips'>, settings: DocumentSettings, session: ScreenSession, readings: ScreenViewReadings, sched... |
| `withKeyNames` | file only | function | `src/adapter/screen-renderer/tooltips.ts#withKeyNames` | -- | function withKeyNames(word: string, language: DisplayLanguage, primaryModifier: PrimaryModifier): string |
| `WindowEdge` | file only | type | `src/adapter/screen-renderer/window-box.ts#WindowEdge` | -- | type WindowEdge = 'top' \| 'bottom' \| 'left' \| 'right' \| 'topLeft' \| 'topRight' \| 'bottomLeft' \| 'bottomRight' |
| `WindowFloor` | file only | interface | `src/adapter/screen-renderer/window-box.ts#WindowFloor` | -- | interface WindowFloor |
| `WindowGrabRegion` | file only | type | `src/adapter/screen-renderer/window-box.ts#WindowGrabRegion` | -- | type WindowGrabRegion = 'titleBand' \| WindowEdge |
| `windowPlaceInRange` | file only | function | `src/adapter/screen-renderer/window-box.ts#windowPlaceInRange` | -- | function windowPlaceInRange(place: WindowPlace, range: ScreenRect): WindowPlace |

## DomScreenSurface (PI-38, `src/framework/dom-screen-surface/dom-screen-surface.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `anchoredEntry` | entry | function | `src/framework/dom-screen-surface/dom-screen-surface.ts#anchoredEntry` | -- | function anchoredEntry( host: Document, item: CommandItem, anchors: Map<string, HTMLElement>, surface?: string, ): HTMLElement |
| `anchorKey` | entry | function | `src/framework/dom-screen-surface/dom-screen-surface.ts#anchorKey` | -- | function anchorKey(anchor: TooltipAnchor): string |
| `appendAssignment` | entry | function | `src/framework/dom-screen-surface/shared-styles-drawing.ts#appendAssignment` | -- | function appendAssignment( host: Document, target: HTMLElement, written: string, isWordWrapped: boolean, ): void |
| `boxStyle` | entry | function | `src/framework/dom-screen-surface/dom-screen-surface.ts#boxStyle` | -- | function boxStyle(box: ScreenRect): string |
| `chromeScaledPx` | entry | function | `src/framework/dom-screen-surface/dom-screen-surface.ts#chromeScaledPx` | -- | function chromeScaledPx(px: number): number |
| `commandEntry` | entry | function | `src/framework/dom-screen-surface/dom-screen-surface.ts#commandEntry` | -- | function commandEntry(host: Document, item: CommandItem): HTMLElement |
| `CONFIRMATION_ANSWER_ATTRIBUTE` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#CONFIRMATION_ANSWER_ATTRIBUTE` | -- | const CONFIRMATION_ANSWER_ATTRIBUTE = 'data-confirmation-answer' |
| `domScreenSurface` | entry | function | `src/framework/dom-screen-surface/dom-screen-surface.ts#domScreenSurface` | PI-38 | `non-pure`。 |
| `dropCueStyle` | entry | function | `src/framework/dom-screen-surface/dom-screen-surface.ts#dropCueStyle` | -- | function dropCueStyle(area: ScreenRect): string |
| `entranceBorderPx` | entry | function | `src/framework/dom-screen-surface/shared-styles-drawing.ts#entranceBorderPx` | -- | function entranceBorderPx(): number |
| `entranceGapPx` | entry | function | `src/framework/dom-screen-surface/shared-styles-drawing.ts#entranceGapPx` | -- | function entranceGapPx(gapTaskGroup: EntranceGapTaskGroup = 'S-141'): number |
| `entranceOuterHeightPx` | entry | function | `src/framework/dom-screen-surface/shared-styles-drawing.ts#entranceOuterHeightPx` | -- | function entranceOuterHeightPx(gapTaskGroup: EntranceGapTaskGroup = 'S-141'): number |
| `entranceOuterWidthPx` | entry | function | `src/framework/dom-screen-surface/shared-styles-drawing.ts#entranceOuterWidthPx` | -- | function entranceOuterWidthPx(gapTaskGroup: EntranceGapTaskGroup = 'S-141'): number |
| `entranceStateFill` | entry | function | `src/framework/dom-screen-surface/shared-styles-drawing.ts#entranceStateFill` | -- | function entranceStateFill(standing: readonly EntranceStateRow[]): string |
| `entryFaintStyle` | entry | function | `src/framework/dom-screen-surface/shared-styles-drawing.ts#entryFaintStyle` | -- | function entryFaintStyle(gapTaskGroup: EntranceGapTaskGroup = 'S-141'): string |
| `entryStyle` | entry | function | `src/framework/dom-screen-surface/shared-styles-drawing.ts#entryStyle` | -- | function entryStyle(gapTaskGroup: EntranceGapTaskGroup = 'S-141'): string |
| `fillEntry` | entry | function | `src/framework/dom-screen-surface/dom-screen-surface.ts#fillEntry` | -- | function fillEntry( host: Document, entry: HTMLElement, icon: string, aroundTheShape = '', |
| `HOST_ENTER` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#HOST_ENTER` | -- | const HOST_ENTER = 'Enter' |
| `IMPORT_REPORT_DISMISS_ATTRIBUTE` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#IMPORT_REPORT_DISMISS_ATTRIBUTE` | -- | const IMPORT_REPORT_DISMISS_ATTRIBUTE = 'data-import-report-dismiss' |
| `made` | entry | function | `src/framework/dom-screen-surface/dom-screen-surface.ts#made` | -- | function made(host: Document, tag: string, style: string): HTMLElement |
| `markAgentApiLink` | entry | function | `src/framework/dom-screen-surface/dom-screen-surface.ts#markAgentApiLink` | -- | function markAgentApiLink(host: Document, entry: HTMLElement, link: NonNullable<CommandItem['agentApiLink']>): void |
| `NOT_STORED_ARMED_LABEL_SIZES` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#NOT_STORED_ARMED_LABEL_SIZES` | -- | const NOT_STORED_ARMED_LABEL_SIZES: |
| `NOT_STORED_CONFIRMATION_RULE_SIZES` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#NOT_STORED_CONFIRMATION_RULE_SIZES` | -- | const NOT_STORED_CONFIRMATION_RULE_SIZES: |
| `NOT_STORED_DOCUMENT_TITLE_SIZES` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#NOT_STORED_DOCUMENT_TITLE_SIZES` | -- | const NOT_STORED_DOCUMENT_TITLE_SIZES: |
| `NOT_STORED_EXPORT_CHOOSER_SIZES` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#NOT_STORED_EXPORT_CHOOSER_SIZES` | -- | const NOT_STORED_EXPORT_CHOOSER_SIZES: |
| `NOT_STORED_HELP_SIZES` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#NOT_STORED_HELP_SIZES` | -- | const NOT_STORED_HELP_SIZES: |
| `NOT_STORED_HOLIDAY_SETTINGS_LIST_SIZES` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#NOT_STORED_HOLIDAY_SETTINGS_LIST_SIZES` | -- | const NOT_STORED_HOLIDAY_SETTINGS_LIST_SIZES: |
| `NOT_STORED_ICON_SIZES` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#NOT_STORED_ICON_SIZES` | -- | const NOT_STORED_ICON_SIZES: |
| `NOT_STORED_PALETTE_GROUP_RULE_SIZES` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#NOT_STORED_PALETTE_GROUP_RULE_SIZES` | -- | const NOT_STORED_PALETTE_GROUP_RULE_SIZES: |
| `NOT_STORED_PALETTE_ROW_CAP` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#NOT_STORED_PALETTE_ROW_CAP` | -- | const NOT_STORED_PALETTE_ROW_CAP: |
| `NOT_STORED_PROPERTY_FIELD_SIZES` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#NOT_STORED_PROPERTY_FIELD_SIZES` | -- | const NOT_STORED_PROPERTY_FIELD_SIZES: |
| `NOT_STORED_RE_DIAGNOSE_WEIGHT` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#NOT_STORED_RE_DIAGNOSE_WEIGHT` | -- | const NOT_STORED_RE_DIAGNOSE_WEIGHT: |
| `NOT_STORED_SEARCH_WINDOW_FONT_SIZES` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#NOT_STORED_SEARCH_WINDOW_FONT_SIZES` | -- | const NOT_STORED_SEARCH_WINDOW_FONT_SIZES: |
| `NOT_STORED_SEARCH_WINDOW_SIZES` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#NOT_STORED_SEARCH_WINDOW_SIZES` | -- | const NOT_STORED_SEARCH_WINDOW_SIZES: |
| `NOT_STORED_TASK_GROUP_BAND_SIZES` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#NOT_STORED_TASK_GROUP_BAND_SIZES` | -- | const NOT_STORED_TASK_GROUP_BAND_SIZES: |
| `NOT_STORED_TASK_GROUP_CONTROL_EDGE_SIZES` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#NOT_STORED_TASK_GROUP_CONTROL_EDGE_SIZES` | -- | const NOT_STORED_TASK_GROUP_CONTROL_EDGE_SIZES: |
| `NOT_STORED_TASK_GROUP_DROP_RING_SIZES` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#NOT_STORED_TASK_GROUP_DROP_RING_SIZES` | -- | const NOT_STORED_TASK_GROUP_DROP_RING_SIZES: |
| `NOT_STORED_TASK_GROUP_GRAB_COPY_SIZES` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#NOT_STORED_TASK_GROUP_GRAB_COPY_SIZES` | -- | const NOT_STORED_TASK_GROUP_GRAB_COPY_SIZES: |
| `NOT_STORED_TASK_GROUP_GRAB_STRIP_SIZES` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#NOT_STORED_TASK_GROUP_GRAB_STRIP_SIZES` | -- | const NOT_STORED_TASK_GROUP_GRAB_STRIP_SIZES: |
| `NOT_STORED_WHEEL_UNITS` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#NOT_STORED_WHEEL_UNITS` | -- | const NOT_STORED_WHEEL_UNITS: |
| `NOTIFICATION_BOX_ATTRIBUTE` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#NOTIFICATION_BOX_ATTRIBUTE` | -- | const NOTIFICATION_BOX_ATTRIBUTE = 'data-notification-box' |
| `NOTIFICATION_BOX_REASON_SEPARATOR` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#NOTIFICATION_BOX_REASON_SEPARATOR` | -- | const NOTIFICATION_BOX_REASON_SEPARATOR = ' ' |
| `NOTIFICATION_DISMISS_KEY_ATTRIBUTE` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#NOTIFICATION_DISMISS_KEY_ATTRIBUTE` | -- | const NOTIFICATION_DISMISS_KEY_ATTRIBUTE = 'data-notification' |
| `ORIGIN_MATCH_NOTE_ATTRIBUTE` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#ORIGIN_MATCH_NOTE_ATTRIBUTE` | -- | const ORIGIN_MATCH_NOTE_ATTRIBUTE = 'data-origin-match-note' |
| `pageGroundStyle` | entry | function | `src/framework/dom-screen-surface/shared-styles-drawing.ts#pageGroundStyle` | PI-38 | 地の色の宣言 |
| `PAINT` | entry | const | `src/framework/dom-screen-surface/shared-styles-drawing.ts#PAINT` | -- | const PAINT = |
| `PALETTE_FAINT_CSS` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#PALETTE_FAINT_CSS` | -- | const PALETTE_FAINT_CSS = `[data-unit="${UNIT_ROW}"] [data-role="${ROLE.commandPalette}"]:not(:hover)` + `{opacity:${PALETTE_FAINTNESS};}` export const POINT... |
| `part` | entry | function | `src/framework/dom-screen-surface/dom-screen-surface.ts#part` | -- | function part(host: Document, tag: string, role: string, style: string): HTMLElement |
| `POINTER_SHAPE_ATTRIBUTE` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#POINTER_SHAPE_ATTRIBUTE` | -- | const POINTER_SHAPE_ATTRIBUTE = 'data-pointer-shape-shown' |
| `POINTER_SHAPE_CSS` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#POINTER_SHAPE_CSS` | -- | const POINTER_SHAPE_CSS = `[${POINTER_SHAPE_ATTRIBUTE}] [data-unit="${UNIT_ROW}"] *{cursor:inherit !important;}` |
| `REPORT_REASON_ATTRIBUTE` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#REPORT_REASON_ATTRIBUTE` | -- | const REPORT_REASON_ATTRIBUTE = 'data-report-reason' |
| `rippleStyle` | entry | function | `src/framework/dom-screen-surface/dom-screen-surface.ts#rippleStyle` | -- | function rippleStyle(ripple: NonNullable<ScreenView['jumpRipple']>, isMonochrome: boolean): string |
| `ROLE` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#ROLE` | -- | const ROLE = |
| `SCHEDULE_FILTER_BAR_ROLE` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#SCHEDULE_FILTER_BAR_ROLE` | -- | const SCHEDULE_FILTER_BAR_ROLE = 'Filtered by Checks Bar' |
| `SCREEN_COLORS` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#SCREEN_COLORS` | -- | const SCREEN_COLORS: |
| `SCREEN_Z_ORDER` | entry | const | `src/framework/dom-screen-surface/shared-styles-drawing.ts#SCREEN_Z_ORDER` | -- | const SCREEN_Z_ORDER: readonly string[] = [ |
| `SCREEN_Z_ORDER_ATTRIBUTE` | entry | const | `src/framework/dom-screen-surface/shared-styles-drawing.ts#SCREEN_Z_ORDER_ATTRIBUTE` | -- | const SCREEN_Z_ORDER_ATTRIBUTE = 'data-uz' |
| `ScreenSurfaceWiring` | entry | interface | `src/framework/dom-screen-surface/dom-screen-surface.ts#ScreenSurfaceWiring` | -- | interface ScreenSurfaceWiring |
| `ScreenTheme` | entry | interface | `src/framework/dom-screen-surface/shared-styles-drawing.ts#ScreenTheme` | PI-38 | 型 |
| `SCROLLBAR_AXIS_ATTRIBUTE` | entry | const | `src/framework/dom-screen-surface/shared-styles-drawing.ts#SCROLLBAR_AXIS_ATTRIBUTE` | -- | const SCROLLBAR_AXIS_ATTRIBUTE = 'data-axis' |
| `SEARCH_COLUMN_WIDTH_ROWS` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#SEARCH_COLUMN_WIDTH_ROWS` | -- | const SEARCH_COLUMN_WIDTH_ROWS: |
| `SEPARATE_NOTE_ATTRIBUTE` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#SEPARATE_NOTE_ATTRIBUTE` | -- | const SEPARATE_NOTE_ATTRIBUTE = 'data-separate-note' |
| `showPointerShapeOver` | entry | function | `src/framework/dom-screen-surface/shared-styles-drawing.ts#showPointerShapeOver` | PI-38 | UI パーツの根にポインターの形を書き、形があるあいだは中の要素にその形を継がせる。 |
| `startJumpRipple` | entry | function | `src/framework/dom-screen-surface/dom-screen-surface.ts#startJumpRipple` | -- | function startJumpRipple( host: Document, layer: HTMLElement, ripple: NonNullable<ScreenView['jumpRipple']>, isMonochrome: boolean, ): void |
| `STATE_FILLED_ATTRIBUTE` | entry | const | `src/framework/dom-screen-surface/shared-styles-drawing.ts#STATE_FILLED_ATTRIBUTE` | -- | const STATE_FILLED_ATTRIBUTE = 'data-state-filled' |
| `stateGround` | entry | function | `src/framework/dom-screen-surface/dom-screen-surface.ts#stateGround` | -- | function stateGround(paint: string, depthTaskGroup: 'S-214' \| 'S-215'): string |
| `STYLE` | entry | const | `src/framework/dom-screen-surface/shared-styles-drawing.ts#STYLE` | -- | const STYLE = |
| `TABBED_BUTTON_HANDS` | entry | const | `src/framework/dom-screen-surface/assignee-choice-drawing.ts#TABBED_BUTTON_HANDS` | PI-38 | `Tab` で移ったボタンの 2 つの手。 |
| `TASK_GROUP_CARRIED_MARK` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#TASK_GROUP_CARRIED_MARK` | -- | const TASK_GROUP_CARRIED_MARK = 'data-task-group-carried' |
| `TASK_GROUP_CONTROL_SHOWN_CSS` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#TASK_GROUP_CONTROL_SHOWN_CSS` | -- | const TASK_GROUP_CONTROL_SHOWN_CSS = `[data-unit="${UNIT_ROW}"] [data-role="${ROLE.taskGroupButtons}"],` + `[data-unit="${UNIT_ROW}"] [data-role="${ROLE.pinB... |
| `TASK_GROUP_GRAB_STRIP_MARK` | entry | const | `src/framework/dom-screen-surface/shared-styles-drawing.ts#TASK_GROUP_GRAB_STRIP_MARK` | -- | const TASK_GROUP_GRAB_STRIP_MARK = 'data-task-group-grab' |
| `themeStyle` | entry | function | `src/framework/dom-screen-surface/shared-styles-drawing.ts#themeStyle` | -- | function themeStyle(theme: ScreenTheme): string |
| `typefaceStyle` | entry | function | `src/framework/dom-screen-surface/dom-screen-surface.ts#typefaceStyle` | -- | function typefaceStyle(): string |
| `UNIT_ROW` | entry | const | `src/framework/dom-screen-surface/dom-screen-surface.ts#UNIT_ROW` | -- | const UNIT_ROW = 'UF-71' |
| `WindowReaders` | entry | interface | `src/framework/dom-screen-surface/window-frame-drawing.ts#WindowReaders` | -- | interface WindowReaders extends CellTooltipReaders |
| `appHeaderStyle` | file only | function | `src/framework/dom-screen-surface/app-header-drawing.ts#appHeaderStyle` | -- | function appHeaderStyle(): string |
| `drawLanguageReading` | file only | function | `src/framework/dom-screen-surface/app-header-drawing.ts#drawLanguageReading` | -- | function drawLanguageReading(host: Document, entry: HTMLElement, language: DisplayLanguage): void |
| `fillAppHeader` | file only | function | `src/framework/dom-screen-surface/app-header-drawing.ts#fillAppHeader` | -- | function fillAppHeader( host: Document, header: HTMLElement, items: AppHeaderItems, anchors: Map<string, HTMLElement>, ): HTMLElement |
| `headerCommandsCss` | file only | function | `src/framework/dom-screen-surface/app-header-drawing.ts#headerCommandsCss` | -- | function headerCommandsCss(role: string): string |
| `HIDDEN_AFTER_MARK` | file only | const | `src/framework/dom-screen-surface/app-header-drawing.ts#HIDDEN_AFTER_MARK` | -- | const HIDDEN_AFTER_MARK = 'data-hidden-after' |
| `HIDDEN_BEFORE_MARK` | file only | const | `src/framework/dom-screen-surface/app-header-drawing.ts#HIDDEN_BEFORE_MARK` | -- | const HIDDEN_BEFORE_MARK = 'data-hidden-before' |
| `markSurfaceStanding` | file only | function | `src/framework/dom-screen-surface/app-header-drawing.ts#markSurfaceStanding` | -- | function markSurfaceStanding(header: HTMLElement, isStanding: boolean): void |
| `remarkHeaderCommands` | file only | function | `src/framework/dom-screen-surface/app-header-drawing.ts#remarkHeaderCommands` | -- | function remarkHeaderCommands(header: HTMLElement): void |
| `scrolledCommandsMark` | file only | function | `src/framework/dom-screen-surface/app-header-drawing.ts#scrolledCommandsMark` | -- | function scrolledCommandsMark(commands: HTMLElement): () => void |
| `spelledFileSize` | file only | function | `src/framework/dom-screen-surface/app-header-drawing.ts#spelledFileSize` | -- | function spelledFileSize(byteLength: number): string |
| `SURFACE_STANDING_MARK` | file only | const | `src/framework/dom-screen-surface/app-header-drawing.ts#SURFACE_STANDING_MARK` | -- | const SURFACE_STANDING_MARK = 'data-surface-standing' |
| `titleStripWidthStyle` | file only | function | `src/framework/dom-screen-surface/app-header-drawing.ts#titleStripWidthStyle` | -- | function titleStripWidthStyle(brandingSeatPx: number): string |
| `turnHeaderCommands` | file only | function | `src/framework/dom-screen-surface/app-header-drawing.ts#turnHeaderCommands` | -- | function turnHeaderCommands(commands: HTMLElement, wheel: WheelEvent): void |
| `WIDEST_ENTRANCE_VAR` | file only | const | `src/framework/dom-screen-surface/app-header-drawing.ts#WIDEST_ENTRANCE_VAR` | -- | const WIDEST_ENTRANCE_VAR = '--grs-widest-entrance' |
| `assigneeDropdownElements` | file only | function | `src/framework/dom-screen-surface/assignee-choice-drawing.ts#assigneeDropdownElements` | -- | function assigneeDropdownElements( host: Document, row: string, control: PropertyControl, combo: AssigneeComboOf, typedByRow: Map<string, TextEntryControl> \|... |
| `pressHeldButton` | file only | function | `src/framework/dom-screen-surface/assignee-choice-drawing.ts#pressHeldButton` | -- | function pressHeldButton(button: HTMLElement): boolean |
| `colorFieldElements` | file only | function | `src/framework/dom-screen-surface/color-field-drawing.ts#colorFieldElements` | -- | function colorFieldElements( host: Document, row: string, control: PropertyControl, focusByRow: Map<string, TextEntryControl> \| null, marks: FieldMarks, ): r... |
| `colorRowNameBasis` | file only | function | `src/framework/dom-screen-surface/color-field-drawing.ts#colorRowNameBasis` | -- | function colorRowNameBasis(): string |
| `forgetClosedCustomColor` | file only | function | `src/framework/dom-screen-surface/color-field-drawing.ts#forgetClosedCustomColor` | -- | function forgetClosedCustomColor(description: PropertiesPanel): void |
| `forgetCustomColor` | file only | function | `src/framework/dom-screen-surface/color-field-drawing.ts#forgetCustomColor` | -- | function forgetCustomColor(): void |
| `swatchFieldElements` | file only | function | `src/framework/dom-screen-surface/color-field-drawing.ts#swatchFieldElements` | -- | function swatchFieldElements( host: Document, field: PropertyField, control: PropertyControl, focusByRow: Map<string, TextEntryControl> \| null, marks: FieldM... |
| `armedLabelStyle` | file only | function | `src/framework/dom-screen-surface/command-palette-drawing.ts#armedLabelStyle` | -- | function armedLabelStyle(): string |
| `fillCommandPalette` | file only | function | `src/framework/dom-screen-surface/command-palette-drawing.ts#fillCommandPalette` | -- | function fillCommandPalette(host: Document, layer: Element, palette: CommandPalette \| null, anchors: Map<string, HTMLElement>): HTMLElement \| null |
| `isPaletteOpenedMinimized` | file only | function | `src/framework/dom-screen-surface/command-palette-drawing.ts#isPaletteOpenedMinimized` | -- | function isPaletteOpenedMinimized( palettePx: PaletteBandPx, bandPx: PaletteBandPx, lanes: PaletteRect, windowPx: PaletteBandPx, sharePercent: number = NOT_S... |
| `PALETTE_GRAB_BAND_ENTRY` | file only | const | `src/framework/dom-screen-surface/command-palette-drawing.ts#PALETTE_GRAB_BAND_ENTRY` | -- | const PALETTE_GRAB_BAND_ENTRY = 'IC-53' |
| `PaletteBandPx` | file only | interface | `src/framework/dom-screen-surface/command-palette-drawing.ts#PaletteBandPx` | -- | interface PaletteBandPx |
| `paletteBandWatch` | file only | function | `src/framework/dom-screen-surface/command-palette-drawing.ts#paletteBandWatch` | -- | function paletteBandWatch( onBand: (bandPx: PaletteBandPx) => void, layer?: HTMLElement, judge?: PaletteOpeningJudge, ): (palette: HTMLElement \| null, anchor... |
| `paletteColumnsOf` | file only | function | `src/framework/dom-screen-surface/command-palette-drawing.ts#paletteColumnsOf` | -- | function paletteColumnsOf(entranceCount: number, perRowCap: number): number |
| `paletteColumnsStyle` | file only | function | `src/framework/dom-screen-surface/command-palette-drawing.ts#paletteColumnsStyle` | -- | function paletteColumnsStyle(entranceCount: number): string |
| `paletteElement` | file only | function | `src/framework/dom-screen-surface/command-palette-drawing.ts#paletteElement` | -- | function paletteElement( host: Document, palette: CommandPalette, anchors: Map<string, HTMLElement>, ): HTMLElement |
| `paletteGroupRuleStyle` | file only | function | `src/framework/dom-screen-surface/command-palette-drawing.ts#paletteGroupRuleStyle` | -- | function paletteGroupRuleStyle(clearancePx: number = NOT_STORED_PALETTE_GROUP_RULE_SIZES['S-143'][1]): string |
| `PaletteOpeningJudge` | file only | type | `src/framework/dom-screen-surface/command-palette-drawing.ts#PaletteOpeningJudge` | -- | type PaletteOpeningJudge = (isOverTheLine: (lanes: PaletteRect, windowPx: PaletteBandPx) => boolean) => boolean |
| `DELAY_FIX_KEY_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/delay-fix-cells-drawing.ts#DELAY_FIX_KEY_ATTRIBUTE` | -- | const DELAY_FIX_KEY_ATTRIBUTE = 'data-delay-fix-key' |
| `DELAY_FIX_PART_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/delay-fix-cells-drawing.ts#DELAY_FIX_PART_ATTRIBUTE` | -- | const DELAY_FIX_PART_ATTRIBUTE = 'data-delay-fix-part' |
| `FIX_CHECK_COLUMN` | file only | const | `src/framework/dom-screen-surface/delay-fix-cells-drawing.ts#FIX_CHECK_COLUMN` | -- | const FIX_CHECK_COLUMN = 'FM-1' |
| `FixCell` | file only | type | `src/framework/dom-screen-surface/delay-fix-cells-drawing.ts#FixCell` | -- | type FixCell = NonNullable<Extract<ReportView['rows'][number], { readonly status: null }>['fix']> |
| `fixControlOf` | file only | function | `src/framework/dom-screen-surface/delay-fix-cells-drawing.ts#fixControlOf` | -- | function fixControlOf(host: Document, fix: FixCell \| null \| undefined, column: string \| undefined): HTMLElement \| null |
| `fixPickOf` | file only | function | `src/framework/dom-screen-surface/delay-fix-cells-drawing.ts#fixPickOf` | -- | function fixPickOf(control: HTMLInputElement): SearchFilterChange \| null |
| `refuseTick` | file only | function | `src/framework/dom-screen-surface/delay-fix-cells-drawing.ts#refuseTick` | -- | function refuseTick(control: HTMLInputElement, list: HTMLSelectElement): void |
| `ReportView` | file only | type | `src/framework/dom-screen-surface/delay-fix-cells-drawing.ts#ReportView` | -- | type ReportView = NonNullable<ScreenView['delayDiagnosisReport']> |
| `unchosenListOfTick` | file only | function | `src/framework/dom-screen-surface/delay-fix-cells-drawing.ts#unchosenListOfTick` | -- | function unchosenListOfTick(control: HTMLInputElement \| null, layer: Element): HTMLSelectElement \| null |
| `CHOSEN_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/field-editing.ts#CHOSEN_ATTRIBUTE` | -- | const CHOSEN_ATTRIBUTE = 'data-color-chosen' |
| `commitOnPress` | file only | function | `src/framework/dom-screen-surface/field-editing.ts#commitOnPress` | -- | function commitOnPress(entry: HTMLElement, beforeCommit: () => void): void |
| `FIELD_ROW_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/field-editing.ts#FIELD_ROW_ATTRIBUTE` | -- | const FIELD_ROW_ATTRIBUTE = 'data-field-row' |
| `fieldEditingOf` | file only | function | `src/framework/dom-screen-surface/field-editing.ts#fieldEditingOf` | -- | function fieldEditingOf(host: Document, propertiesPanel: HTMLElement, marks: FieldMarks, textLimits?: TextLimitHands, settleTableWindows?: (event: Event) => ... |
| `fieldIdentityOf` | file only | function | `src/framework/dom-screen-surface/field-editing.ts#fieldIdentityOf` | -- | function fieldIdentityOf(row: string, control: PropertyControl): string |
| `FieldMarks` | file only | interface | `src/framework/dom-screen-surface/field-editing.ts#FieldMarks` | -- | interface FieldMarks |
| `fieldMarksOf` | file only | function | `src/framework/dom-screen-surface/field-editing.ts#fieldMarksOf` | -- | function fieldMarksOf(): FieldMarks |
| `HOST_CHANGE` | file only | const | `src/framework/dom-screen-surface/field-editing.ts#HOST_CHANGE` | -- | const HOST_CHANGE = 'change' |
| `HOST_CLICK` | file only | const | `src/framework/dom-screen-surface/field-editing.ts#HOST_CLICK` | -- | const HOST_CLICK = 'click' |
| `HOST_ESCAPE_KEY` | file only | const | `src/framework/dom-screen-surface/field-editing.ts#HOST_ESCAPE_KEY` | -- | const HOST_ESCAPE_KEY = 'Escape' |
| `HOST_TAB_KEY` | file only | const | `src/framework/dom-screen-surface/field-editing.ts#HOST_TAB_KEY` | -- | const HOST_TAB_KEY = 'Tab' |
| `isChorded` | file only | function | `src/framework/dom-screen-surface/field-editing.ts#isChorded` | -- | function isChorded(key: Partial<KeyboardEvent>): boolean |
| `isDateEntry` | file only | function | `src/framework/dom-screen-surface/field-editing.ts#isDateEntry` | -- | function isDateEntry(control: unknown): boolean |
| `isEnterTyped` | file only | function | `src/framework/dom-screen-surface/field-editing.ts#isEnterTyped` | -- | function isEnterTyped(event: Event): boolean |
| `isPlainEnter` | file only | function | `src/framework/dom-screen-surface/field-editing.ts#isPlainEnter` | -- | function isPlainEnter(event: Event): boolean |
| `letGoOnChange` | file only | function | `src/framework/dom-screen-surface/field-editing.ts#letGoOnChange` | -- | function letGoOnChange(entry: HTMLElement): void |
| `markChosen` | file only | function | `src/framework/dom-screen-surface/field-editing.ts#markChosen` | -- | function markChosen(entry: HTMLElement, isChosen: boolean): void |
| `PRESSED_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/field-editing.ts#PRESSED_ATTRIBUTE` | -- | const PRESSED_ATTRIBUTE = 'aria-pressed' |
| `PRESSED_VALUE` | file only | const | `src/framework/dom-screen-surface/field-editing.ts#PRESSED_VALUE` | -- | const PRESSED_VALUE = 'true' |
| `SETTLED_AS_ONE_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/field-editing.ts#SETTLED_AS_ONE_ATTRIBUTE` | -- | const SETTLED_AS_ONE_ATTRIBUTE = 'data-settled-as-one' |
| `TextEntryControl` | file only | interface | `src/framework/dom-screen-surface/field-editing.ts#TextEntryControl` | -- | interface TextEntryControl |
| `HOLIDAY_SETTINGS_TARGET_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/holiday-settings-drawing.ts#HOLIDAY_SETTINGS_TARGET_ATTRIBUTE` | -- | const HOLIDAY_SETTINGS_TARGET_ATTRIBUTE = 'data-holiday-target' |
| `holidaySettingsWindowPainter` | file only | function | `src/framework/dom-screen-surface/holiday-settings-drawing.ts#holidaySettingsWindowPainter` | -- | function holidaySettingsWindowPainter(host: Document, layer: HTMLElement, fields: HeldSurfaceField) |
| `scrollSidewaysOnTheList` | file only | function | `src/framework/dom-screen-surface/holiday-settings-drawing.ts#scrollSidewaysOnTheList` | -- | function scrollSidewaysOnTheList(list: HTMLElement): void |
| `confirmationAnswerElement` | file only | function | `src/framework/dom-screen-surface/notifications-drawing.ts#confirmationAnswerElement` | -- | function confirmationAnswerElement( host: Document, answer: Confirmation['answers'][number], ): HTMLElement |
| `confirmationElement` | file only | function | `src/framework/dom-screen-surface/notifications-drawing.ts#confirmationElement` | -- | function confirmationElement(host: Document, confirmation: Confirmation): HTMLElement |
| `dismissButtonElement` | file only | function | `src/framework/dom-screen-surface/notifications-drawing.ts#dismissButtonElement` | -- | function dismissButtonElement(host: Document, text: string, keyAttribute: string, key: string): HTMLElement |
| `HEAD_MARK_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/notifications-drawing.ts#HEAD_MARK_ATTRIBUTE` | -- | const HEAD_MARK_ATTRIBUTE = 'data-head-mark' |
| `HeadMarked` | file only | type | `src/framework/dom-screen-surface/notifications-drawing.ts#HeadMarked` | -- | type HeadMarked = Pick<Notification, 'mark' \| 'markName'> |
| `headMarkedLineElement` | file only | function | `src/framework/dom-screen-surface/notifications-drawing.ts#headMarkedLineElement` | -- | function headMarkedLineElement(host: Document, marked: HeadMarked, text: string, wordsStyle = ''): HTMLElement |
| `headMarkElement` | file only | function | `src/framework/dom-screen-surface/notifications-drawing.ts#headMarkElement` | -- | function headMarkElement(host: Document, marked: HeadMarked): HTMLElement |
| `keepFromInput` | file only | function | `src/framework/dom-screen-surface/notifications-drawing.ts#keepFromInput` | -- | function keepFromInput(element: HTMLElement): void |
| `LINK_RELATION` | file only | const | `src/framework/dom-screen-surface/notifications-drawing.ts#LINK_RELATION` | -- | const LINK_RELATION = 'noopener noreferrer' |
| `LINK_TARGET` | file only | const | `src/framework/dom-screen-surface/notifications-drawing.ts#LINK_TARGET` | -- | const LINK_TARGET = '_blank' |
| `linkElement` | file only | function | `src/framework/dom-screen-surface/notifications-drawing.ts#linkElement` | -- | function linkElement( host: Document, address: string, words: string = address, |
| `nextStepElement` | file only | function | `src/framework/dom-screen-surface/notifications-drawing.ts#nextStepElement` | -- | function nextStepElement(host: Document, text: string, link?: LinkedWords \| null, placeStyle = ''): HTMLElement |
| `notificationElement` | file only | function | `src/framework/dom-screen-surface/notifications-drawing.ts#notificationElement` | -- | function notificationElement(host: Document, notification: Notification): HTMLElement |
| `helpWindowPainter` | file only | function | `src/framework/dom-screen-surface/open-modals-drawing.ts#helpWindowPainter` | -- | function helpWindowPainter(host: Document, helpLayer: HTMLElement) |
| `modalElement` | file only | function | `src/framework/dom-screen-surface/open-modals-drawing.ts#modalElement` | -- | function modalElement( host: Document, modal: OpenModal, anchors: Map<string, HTMLElement>, ): DrawnModal |
| `ROW_ENTRY_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/open-modals-drawing.ts#ROW_ENTRY_ATTRIBUTE` | -- | const ROW_ENTRY_ATTRIBUTE = 'data-row-entry' |
| `ChoiceLines` | file only | type | `src/framework/dom-screen-surface/properties-panel-drawing.ts#ChoiceLines` | -- | type ChoiceLines = NonNullable<PropertyControl['choiceLines']> |
| `FIELD_LINE_HEIGHT` | file only | const | `src/framework/dom-screen-surface/properties-panel-drawing.ts#FIELD_LINE_HEIGHT` | -- | const FIELD_LINE_HEIGHT = 1.6 |
| `fieldElement` | file only | function | `src/framework/dom-screen-surface/properties-panel-drawing.ts#fieldElement` | -- | function fieldElement( host: Document, field: PropertyField, typedByRow: Map<string, TextEntryControl> \| null, marks: FieldMarks, ): HTMLElement |
| `fieldSizes` | file only | function | `src/framework/dom-screen-surface/properties-panel-drawing.ts#fieldSizes` | -- | function fieldSizes(): |
| `fillPropertiesPanel` | file only | function | `src/framework/dom-screen-surface/properties-panel-drawing.ts#fillPropertiesPanel` | -- | function fillPropertiesPanel( host: Document, panel: HTMLElement, description: PropertiesPanel, anchors: Map<string, HTMLElement>, typedByRow: Map<string, Te... |
| `fitPanelFields` | file only | function | `src/framework/dom-screen-surface/properties-panel-drawing.ts#fitPanelFields` | -- | function fitPanelFields(panel: HTMLElement): void |
| `markControl` | file only | function | `src/framework/dom-screen-surface/properties-panel-drawing.ts#markControl` | -- | function markControl(drawn: HTMLElement, control: PropertyControl): void |
| `markPropertiesPanel` | file only | function | `src/framework/dom-screen-surface/properties-panel-drawing.ts#markPropertiesPanel` | -- | function markPropertiesPanel(panel: HTMLElement, description: PropertiesPanel): void |
| `propertiesPanelKeyOf` | file only | function | `src/framework/dom-screen-surface/properties-panel-drawing.ts#propertiesPanelKeyOf` | -- | function propertiesPanelKeyOf(description: PropertiesPanel \| null): string |
| `propertiesPanelStyle` | file only | function | `src/framework/dom-screen-surface/properties-panel-drawing.ts#propertiesPanelStyle` | -- | function propertiesPanelStyle(): string |
| `propertyControlStyle` | file only | function | `src/framework/dom-screen-surface/properties-panel-drawing.ts#propertyControlStyle` | -- | function propertyControlStyle(widthInFontSizes: number, sizing: 'fill' \| 'asDate' \| 'date' \| 'keptChoice' = 'fill'): string |
| `rewritePanelReadouts` | file only | function | `src/framework/dom-screen-surface/properties-panel-drawing.ts#rewritePanelReadouts` | -- | function rewritePanelReadouts(panel: HTMLElement, description: PropertiesPanel): void |
| `surfaceFieldElement` | file only | function | `src/framework/dom-screen-surface/properties-panel-drawing.ts#surfaceFieldElement` | -- | function surfaceFieldElement(host: Document, row: string, control: PropertyControl, marks: FieldMarks): HTMLElement |
| `TwoLineChoiceOf` | file only | type | `src/framework/dom-screen-surface/properties-panel-drawing.ts#TwoLineChoiceOf` | -- | type TwoLineChoiceOf = { readonly row: string; readonly control: PropertyControl; readonly marks: FieldMarks } |
| `wheelLinePx` | file only | function | `src/framework/dom-screen-surface/properties-panel-drawing.ts#wheelLinePx` | -- | function wheelLinePx(wheel: WheelEvent, scroller: HTMLElement): number |
| `withPropertyLinkJump` | file only | function | `src/framework/dom-screen-surface/properties-panel-drawing.ts#withPropertyLinkJump` | -- | function withPropertyLinkJump(answer: ScreenPart \| null, first: Element \| null): ScreenPart \| null |
| `fillCappedAppHeader` | file only | function | `src/framework/dom-screen-surface/screen-frame-drawing.ts#fillCappedAppHeader` | -- | function fillCappedAppHeader(host: Document, header: HTMLElement, items: AppHeaderItems, anchors: Map<string, HTMLElement>): HTMLElement |
| `fillScreenFrame` | file only | function | `src/framework/dom-screen-surface/screen-frame-drawing.ts#fillScreenFrame` | -- | function fillScreenFrame( host: Document, layer: HTMLElement, bandLayer: HTMLElement, frame: ScreenFrame, anchors: Map<string, HTMLElement>, ): void |
| `horizontalScrollbar` | file only | function | `src/framework/dom-screen-surface/screen-frame-drawing.ts#horizontalScrollbar` | -- | function horizontalScrollbar(frame: ScreenFrame): ScreenFrame['scrollbars'][number] \| undefined |
| `panelEdge` | file only | function | `src/framework/dom-screen-surface/screen-frame-drawing.ts#panelEdge` | -- | function panelEdge( frame: ScreenFrame, panel: 'taskGroupPanel' \| 'propertiesPanel', ): ScreenRect \| null |
| `STARTUP_APP_HEADER_ITEMS` | file only | const | `src/framework/dom-screen-surface/screen-frame-drawing.ts#STARTUP_APP_HEADER_ITEMS` | -- | const STARTUP_APP_HEADER_ITEMS: AppHeaderItems = |
| `startupAppHeaderHeightPx` | file only | function | `src/framework/dom-screen-surface/screen-frame-drawing.ts#startupAppHeaderHeightPx` | -- | function startupAppHeaderHeightPx(host: Document, header: HTMLElement, maxHeightPx: number \| undefined): number |
| `watchAppHeaderHeight` | file only | function | `src/framework/dom-screen-surface/screen-frame-drawing.ts#watchAppHeaderHeight` | -- | function watchAppHeaderHeight(header: HTMLElement, onHeight: (heightPx: number) => void): void |
| `canPinFixedColumns` | file only | function | `src/framework/dom-screen-surface/search-window-drawing.ts#canPinFixedColumns` | -- | function canPinFixedColumns(clientWidthPx: number, fixedWidthPx: number, minRestWidthPx: number): boolean |
| `CELL_PADDING_EM` | file only | const | `src/framework/dom-screen-surface/search-window-drawing.ts#CELL_PADDING_EM` | -- | const CELL_PADDING_EM = 0.25 |
| `cellStyle` | file only | function | `src/framework/dom-screen-surface/search-window-drawing.ts#cellStyle` | -- | function cellStyle(): string |
| `COLUMN_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/search-window-drawing.ts#COLUMN_ATTRIBUTE` | -- | const COLUMN_ATTRIBUTE = 'data-column' |
| `ColumnSizing` | file only | interface | `src/framework/dom-screen-surface/search-window-drawing.ts#ColumnSizing` | -- | interface ColumnSizing |
| `columnWidthPx` | file only | function | `src/framework/dom-screen-surface/table-window-grid-drawing.ts#columnWidthPx` | -- | function columnWidthPx(column: SearchColumnView, sizing: ColumnSizing): number |
| `DrawnRow` | file only | interface | `src/framework/dom-screen-surface/search-window-drawing.ts#DrawnRow` | -- | interface DrawnRow |
| `DrawnTable` | file only | type | `src/framework/dom-screen-surface/search-window-drawing.ts#DrawnTable` | -- | type DrawnTable = Pick<TableWindowView, 'columns' \| 'rows' \| 'jumpAt' \| 'glyphAt' \| 'showAt' \| 'showHeading' \| 'chosenAt' \| 'fixTable' \| 'dateWidthSample'> |
| `filterChangeWatch` | file only | function | `src/framework/dom-screen-surface/table-window-reading.ts#filterChangeWatch` | -- | function filterChangeWatch( layer: HTMLElement, onChanged: () => void, visibilityColumn: string, listedOf: () => ListedRows \| null = () => null, |
| `FILTERED_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/search-window-drawing.ts#FILTERED_ATTRIBUTE` | -- | const FILTERED_ATTRIBUTE = 'data-filtered-column' |
| `filterMenuPlaceIn` | file only | function | `src/framework/dom-screen-surface/search-window-drawing.ts#filterMenuPlaceIn` | -- | function filterMenuPlaceIn(window: Element \| null, column: string): FilterMenuPlace \| null |
| `FIX_COLUMN_WIDTH_ROWS` | file only | const | `src/framework/dom-screen-surface/search-window-drawing.ts#FIX_COLUMN_WIDTH_ROWS` | -- | const FIX_COLUMN_WIDTH_ROWS: { readonly [column: string]: keyof typeof NOT_STORED_SEARCH_WINDOW_SIZES } = |
| `FIX_TABLE_ROLES` | file only | const | `src/framework/dom-screen-surface/search-window-drawing.ts#FIX_TABLE_ROLES` | -- | const FIX_TABLE_ROLES = { proposals: 'Delay Fix Proposals', log: 'Delay Fix Log' } as const |
| `FIXED_COLUMN_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/search-window-drawing.ts#FIXED_COLUMN_ATTRIBUTE` | -- | const FIXED_COLUMN_ATTRIBUTE = 'data-fixed-column' |
| `focusSearchWordIn` | file only | function | `src/framework/dom-screen-surface/search-window-drawing.ts#focusSearchWordIn` | -- | function focusSearchWordIn(panel: HTMLElement): boolean |
| `glyphElement` | file only | function | `src/framework/dom-screen-surface/search-window-drawing.ts#glyphElement` | -- | function glyphElement(host: Document, glyph: SearchRowView['glyph']): HTMLElement |
| `headerCellStyle` | file only | function | `src/framework/dom-screen-surface/search-window-drawing.ts#headerCellStyle` | -- | function headerCellStyle(isBordered: boolean): string |
| `HEADING_LINE_STYLE` | file only | const | `src/framework/dom-screen-surface/search-window-drawing.ts#HEADING_LINE_STYLE` | -- | const HEADING_LINE_STYLE = 'display:flex;align-items:center;' |
| `HEADING_WORD_STYLE` | file only | const | `src/framework/dom-screen-surface/search-window-drawing.ts#HEADING_WORD_STYLE` | -- | const HEADING_WORD_STYLE = 'flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;' |
| `isReportColumn` | file only | function | `src/framework/dom-screen-surface/search-window-drawing.ts#isReportColumn` | -- | function isReportColumn(column: string): boolean |
| `jumpCellStyle` | file only | function | `src/framework/dom-screen-surface/search-window-drawing.ts#jumpCellStyle` | -- | function jumpCellStyle(): string |
| `measuredWidthFloor` | file only | function | `src/framework/dom-screen-surface/table-window-grid-drawing.ts#measuredWidthFloor` | -- | function measuredWidthFloor(fontPx: number): number |
| `minRestWidthPxOf` | file only | function | `src/framework/dom-screen-surface/search-window-drawing.ts#minRestWidthPxOf` | -- | function minRestWidthPxOf(columns: readonly { readonly column: string }[]): number \| null |
| `NO_BORDER_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/search-window-drawing.ts#NO_BORDER_ATTRIBUTE` | -- | const NO_BORDER_ATTRIBUTE = 'data-no-border' |
| `PanelDraw` | file only | type | `src/framework/dom-screen-surface/search-window-drawing.ts#PanelDraw` | -- | type PanelDraw = (panel: TableWindowView \| null \| undefined, isChanged: boolean, anchorsOf: () => Map<string, HTMLElement>) => void |
| `pinningHeldWhile` | file only | function | `src/framework/dom-screen-surface/search-window-drawing.ts#pinningHeldWhile` | -- | function pinningHeldWhile(isHeldNow: (() => boolean) \| undefined, painters: readonly { readonly noteColumnBorderHeld: (isHeld: boolean) => void }[]): (draw: ... |
| `ROW_AT_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/search-window-drawing.ts#ROW_AT_ATTRIBUTE` | -- | const ROW_AT_ATTRIBUTE = 'data-row-at' |
| `SEARCH_JUMP_COMMENT_BOX_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/search-window-drawing.ts#SEARCH_JUMP_COMMENT_BOX_ATTRIBUTE` | -- | const SEARCH_JUMP_COMMENT_BOX_ATTRIBUTE = 'data-search-comment-box' |
| `SEARCH_JUMP_PROPERTY_ROW_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/search-window-drawing.ts#SEARCH_JUMP_PROPERTY_ROW_ATTRIBUTE` | -- | const SEARCH_JUMP_PROPERTY_ROW_ATTRIBUTE = 'data-search-property-row-to-open' |
| `SEARCH_JUMP_RELATED_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/search-window-drawing.ts#SEARCH_JUMP_RELATED_ATTRIBUTE` | -- | const SEARCH_JUMP_RELATED_ATTRIBUTE = 'data-search-related' |
| `SEARCH_JUMP_TASK_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/search-window-drawing.ts#SEARCH_JUMP_TASK_ATTRIBUTE` | -- | const SEARCH_JUMP_TASK_ATTRIBUTE = 'data-search-task' |
| `SEARCH_WORD_FIELD_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/table-window-reading.ts#SEARCH_WORD_FIELD_ATTRIBUTE` | -- | const SEARCH_WORD_FIELD_ATTRIBUTE = 'data-search-word' |
| `SEARCH_WORD_ROW` | file only | const | `src/framework/dom-screen-surface/search-window-drawing.ts#SEARCH_WORD_ROW` | -- | const SEARCH_WORD_ROW = 'SV-2' |
| `SearchColumnView` | file only | type | `src/framework/dom-screen-surface/search-window-drawing.ts#SearchColumnView` | -- | type SearchColumnView = SearchWindowView['columns'][number] |
| `searchFilterMenuElement` | file only | function | `src/framework/dom-screen-surface/table-filter-menu-drawing.ts#searchFilterMenuElement` | -- | function searchFilterMenuElement( host: Document, menu: SearchFilterMenuView, fontPx: number, anchors: Map<string, HTMLElement>, viewPx: number = Number.POSI... |
| `searchTableElement` | file only | function | `src/framework/dom-screen-surface/table-window-grid-drawing.ts#searchTableElement` | -- | function searchTableElement( host: Document, view: DrawnTable, fontPx: number, sizing: ColumnSizing = unmeasuredSizing(fontPx), |
| `searchWindowBoxOf` | file only | function | `src/framework/dom-screen-surface/search-window-drawing.ts#searchWindowBoxOf` | -- | function searchWindowBoxOf(view: TableWindowView, defaultRatio: SizeRatio): ScreenRect |
| `searchWindowElement` | file only | function | `src/framework/dom-screen-surface/search-window-drawing.ts#searchWindowElement` | -- | function searchWindowElement( host: Document, view: TableWindowView, placed: { readonly box: ScreenRect; readonly fontPx: number; readonly sizing?: ColumnSiz... |
| `searchWindowFontPxOf` | file only | function | `src/framework/dom-screen-surface/search-window-drawing.ts#searchWindowFontPxOf` | -- | function searchWindowFontPxOf(textSizeStep: number, sizes: { readonly [row: string]: number }): number |
| `searchWindowPainter` | file only | function | `src/framework/dom-screen-surface/search-window-drawing.ts#searchWindowPainter` | -- | function searchWindowPainter(host: Document, layer: HTMLElement, onWordTyped: () => void, identity = SEARCH_WINDOW_IDENTITY, onRowsMoved: () => void = () => ... |
| `searchWindowPlaceOf` | file only | function | `src/framework/dom-screen-surface/search-window-drawing.ts#searchWindowPlaceOf` | -- | function searchWindowPlaceOf(view: TableWindowView, defaultRatio: SizeRatio): ScreenRect |
| `SHOWN_ALL_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/search-window-drawing.ts#SHOWN_ALL_ATTRIBUTE` | -- | const SHOWN_ALL_ATTRIBUTE = 'data-search-shown-all' |
| `TABLE_BOX_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/search-window-drawing.ts#TABLE_BOX_ATTRIBUTE` | -- | const TABLE_BOX_ATTRIBUTE = 'data-table-box' |
| `TABLE_BOX_STYLE` | file only | const | `src/framework/dom-screen-surface/search-window-drawing.ts#TABLE_BOX_STYLE` | -- | const TABLE_BOX_STYLE = 'flex:1;overflow:auto;' |
| `TABLE_PANE_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/search-window-drawing.ts#TABLE_PANE_ATTRIBUTE` | -- | const TABLE_PANE_ATTRIBUTE = 'data-table-pane' |
| `TABLE_PANES` | file only | const | `src/framework/dom-screen-surface/search-window-drawing.ts#TABLE_PANES` | -- | const TABLE_PANES = |
| `TABLE_STYLE` | file only | const | `src/framework/dom-screen-surface/search-window-drawing.ts#TABLE_STYLE` | -- | const TABLE_STYLE = 'border-collapse:collapse;table-layout:fixed;' |
| `tableBoxIn` | file only | function | `src/framework/dom-screen-surface/search-window-drawing.ts#tableBoxIn` | -- | function tableBoxIn(window: Element): Element \| null |
| `tableKeyOf` | file only | function | `src/framework/dom-screen-surface/table-window-reading.ts#tableKeyOf` | -- | function tableKeyOf(table: DrawnTable, fontPx: number, filterMenu: unknown): string |
| `TablePane` | file only | type | `src/framework/dom-screen-surface/search-window-drawing.ts#TablePane` | -- | type TablePane = (typeof TABLE_PANES)[keyof typeof TABLE_PANES] |
| `tablePaneStyle` | file only | function | `src/framework/dom-screen-surface/search-window-drawing.ts#tablePaneStyle` | -- | function tablePaneStyle(pane: TablePane, widthPx: number, heightPx: number): string |
| `tableRowsKeeper` | file only | function | `src/framework/dom-screen-surface/search-window-drawing.ts#tableRowsKeeper` | -- | function tableRowsKeeper(host: Document, onRowsMoved: () => void) |
| `TableWindowIdentity` | file only | interface | `src/framework/dom-screen-surface/search-window-drawing.ts#TableWindowIdentity` | -- | interface TableWindowIdentity |
| `TableWindowView` | file only | type | `src/framework/dom-screen-surface/search-window-drawing.ts#TableWindowView` | -- | type TableWindowView = Omit<SearchWindowView, 'table' \| 'rows'> & |
| `typedWordWatch` | file only | function | `src/framework/dom-screen-surface/table-window-reading.ts#typedWordWatch` | -- | function typedWordWatch(layer: HTMLElement, onWordTyped: () => void): { readonly takeTypedWord: () => string \| null } |
| `UID_JOIN` | file only | const | `src/framework/dom-screen-surface/search-window-drawing.ts#UID_JOIN` | -- | const UID_JOIN = ',' |
| `unmeasuredSizing` | file only | function | `src/framework/dom-screen-surface/table-window-grid-drawing.ts#unmeasuredSizing` | -- | function unmeasuredSizing(fontPx: number): ColumnSizing |
| `UNPINNED_TABLE_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/search-window-drawing.ts#UNPINNED_TABLE_ATTRIBUTE` | -- | const UNPINNED_TABLE_ATTRIBUTE = 'data-table-unpinned' |
| `VISIBILITY_COLUMNS` | file only | const | `src/framework/dom-screen-surface/search-window-drawing.ts#VISIBILITY_COLUMNS` | -- | const VISIBILITY_COLUMNS: readonly string[] = ['SQ-10', 'DT-8', 'RQ-1'] |
| `windowStyle` | file only | function | `src/framework/dom-screen-surface/search-window-drawing.ts#windowStyle` | -- | function windowStyle(): string |
| `wordFieldElement` | file only | function | `src/framework/dom-screen-surface/search-window-drawing.ts#wordFieldElement` | -- | function wordFieldElement(host: Document, word: string, fontPx: number): HTMLElement |
| `DROP_CUE_WORDS_STYLE` | file only | const | `src/framework/dom-screen-surface/shared-styles-drawing.ts#DROP_CUE_WORDS_STYLE` | -- | const DROP_CUE_WORDS_STYLE = `padding:0.5em 0.75em;background:${PAINT.ground};color:${PAINT.ink};` + `border:1px solid ${PAINT.rule};pointer-events:none;` //... |
| `EntranceStateRow` | file only | type | `src/framework/dom-screen-surface/shared-styles-drawing.ts#EntranceStateRow` | -- | type EntranceStateRow = (typeof ENTRANCE_STATE_FILL)[number][0] |
| `glyphStyle` | file only | function | `src/framework/dom-screen-surface/shared-styles-drawing.ts#glyphStyle` | -- | function glyphStyle(): string |
| `hoverCss` | file only | function | `src/framework/dom-screen-surface/shared-styles-drawing.ts#hoverCss` | -- | function hoverCss(): string |
| `markZOrder` | file only | function | `src/framework/dom-screen-surface/shared-styles-drawing.ts#markZOrder` | -- | function markZOrder(element: HTMLElement, specTableRowId: string): void |
| `SCALE_MESSAGE_STYLE` | file only | const | `src/framework/dom-screen-surface/shared-styles-drawing.ts#SCALE_MESSAGE_STYLE` | -- | const SCALE_MESSAGE_STYLE = |
| `zIndexStyle` | file only | function | `src/framework/dom-screen-surface/shared-styles-drawing.ts#zIndexStyle` | -- | function zIndexStyle(specTableRowId: string): string |
| `ENTRY_ICON_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/table-filter-menu-drawing.ts#ENTRY_ICON_ATTRIBUTE` | -- | const ENTRY_ICON_ATTRIBUTE = 'data-icon' |
| `FILTER_ENTRY` | file only | const | `src/framework/dom-screen-surface/table-filter-menu-drawing.ts#FILTER_ENTRY` | -- | const FILTER_ENTRY = 'IC-122' |
| `FILTER_MENU_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/table-filter-menu-drawing.ts#FILTER_MENU_ATTRIBUTE` | -- | const FILTER_MENU_ATTRIBUTE = 'data-search-filter-menu' |
| `filterColumnAbove` | file only | function | `src/framework/dom-screen-surface/table-filter-menu-drawing.ts#filterColumnAbove` | -- | function filterColumnAbove(start: Element \| null, layer: Element, isEntryWanted: boolean): string \| null |
| `filterLinesKeeper` | file only | function | `src/framework/dom-screen-surface/table-filter-menu-drawing.ts#filterLinesKeeper` | -- | function filterLinesKeeper(host: Document, writeKeepingFocus: (list: Element, writeLines: () => void) => void) |
| `FilterMenuPlace` | file only | interface | `src/framework/dom-screen-surface/table-filter-menu-drawing.ts#FilterMenuPlace` | -- | interface FilterMenuPlace |
| `filterMenuPlacedAfterDraw` | file only | function | `src/framework/dom-screen-surface/table-filter-menu-drawing.ts#filterMenuPlacedAfterDraw` | -- | function filterMenuPlacedAfterDraw( drawn: HTMLElement, menu: SearchWindowView['filterMenu'], menuPlace: FilterMenuPlace \| null, placeIn: FilterMenuPlaceRead... |
| `FilterMenuPlaceReader` | file only | type | `src/framework/dom-screen-surface/table-filter-menu-drawing.ts#FilterMenuPlaceReader` | -- | type FilterMenuPlaceReader = (window: Element \| null, column: string) => FilterMenuPlace \| null |
| `filterSearchKeeper` | file only | function | `src/framework/dom-screen-surface/table-filter-menu-drawing.ts#filterSearchKeeper` | -- | function filterSearchKeeper(layer: HTMLElement, narrow: (typed: string) => void): (menu: SearchWindowView['filterMenu']) => void |
| `SEARCH_FILTER_BOUND_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/table-filter-menu-drawing.ts#SEARCH_FILTER_BOUND_ATTRIBUTE` | -- | const SEARCH_FILTER_BOUND_ATTRIBUTE = 'data-search-filter-bound' |
| `SEARCH_FILTER_COLUMN_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/table-filter-menu-drawing.ts#SEARCH_FILTER_COLUMN_ATTRIBUTE` | -- | const SEARCH_FILTER_COLUMN_ATTRIBUTE = 'data-search-filter-column' |
| `SEARCH_FILTER_ROW` | file only | const | `src/framework/dom-screen-surface/table-filter-menu-drawing.ts#SEARCH_FILTER_ROW` | -- | const SEARCH_FILTER_ROW = 'SV-7' |
| `SEARCH_FILTER_SEARCH_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/table-filter-menu-drawing.ts#SEARCH_FILTER_SEARCH_ATTRIBUTE` | -- | const SEARCH_FILTER_SEARCH_ATTRIBUTE = 'data-search-filter-search' |
| `SEARCH_FILTER_VALUE_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/table-filter-menu-drawing.ts#SEARCH_FILTER_VALUE_ATTRIBUTE` | -- | const SEARCH_FILTER_VALUE_ATTRIBUTE = 'data-search-filter-value' |
| `SearchFilterMenuView` | file only | type | `src/framework/dom-screen-surface/table-filter-menu-drawing.ts#SearchFilterMenuView` | -- | type SearchFilterMenuView = NonNullable<SearchWindowView['filterMenu']> |
| `SearchFilterValueView` | file only | type | `src/framework/dom-screen-surface/table-filter-menu-drawing.ts#SearchFilterValueView` | -- | type SearchFilterValueView = Extract<SearchFilterMenuView, { kind: 'values' }>['values'][number] |
| `VISIBILITY_KEY_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/table-filter-menu-drawing.ts#VISIBILITY_KEY_ATTRIBUTE` | -- | const VISIBILITY_KEY_ATTRIBUTE = 'data-visibility-key' |
| `withPressedWindowFilter` | file only | function | `src/framework/dom-screen-surface/table-filter-menu-drawing.ts#withPressedWindowFilter` | -- | function withPressedWindowFilter(answer: ScreenPart \| null, first: Element \| null, layer: Element, listedValues: () => readonly string[] \| null): ScreenPart ... |
| `CELL_RULE_PX` | file only | const | `src/framework/dom-screen-surface/table-row-window.ts#CELL_RULE_PX` | -- | const CELL_RULE_PX = 1 |
| `rowPxGuessOf` | file only | function | `src/framework/dom-screen-surface/table-row-window.ts#rowPxGuessOf` | -- | function rowPxGuessOf(fontPx: number): number |
| `RowsShown` | file only | interface | `src/framework/dom-screen-surface/table-row-window.ts#RowsShown` | -- | interface RowsShown |
| `rowsShownAtOpen` | file only | function | `src/framework/dom-screen-surface/table-row-window.ts#rowsShownAtOpen` | -- | function rowsShownAtOpen(count: number, viewPx: number, guessPx: number): RowsShown |
| `rowsShownOf` | file only | function | `src/framework/dom-screen-surface/table-row-window.ts#rowsShownOf` | -- | function rowsShownOf(heights: RowHeights, first: number, last: number): RowsShown |
| `rowWindowOf` | file only | function | `src/framework/dom-screen-surface/table-row-window.ts#rowWindowOf` | -- | function rowWindowOf(ways: RowWindowWays) |
| `unreadRowsOf` | file only | function | `src/framework/dom-screen-surface/table-row-window.ts#unreadRowsOf` | -- | function unreadRowsOf(count: number, guessPx: number): RowHeights |
| `isTablePinned` | file only | function | `src/framework/dom-screen-surface/table-window-grid-drawing.ts#isTablePinned` | -- | function isTablePinned(box: Element): boolean |
| `measureDefaultColumnWidths` | file only | function | `src/framework/dom-screen-surface/table-window-grid-drawing.ts#measureDefaultColumnWidths` | -- | function measureDefaultColumnWidths(host: Document, layer: Element, table: DrawnTable, fontPx: number): ReadonlyMap<string, number> |
| `panesWritten` | file only | function | `src/framework/dom-screen-surface/table-window-grid-drawing.ts#panesWritten` | -- | function panesWritten(host: Document, box: Element, held: HeldTable, isPinned: boolean): void |
| `rowsPlaced` | file only | function | `src/framework/dom-screen-surface/table-window-grid-drawing.ts#rowsPlaced` | -- | function rowsPlaced(box: Element, shown: RowsShown): void |
| `rowsRewritten` | file only | function | `src/framework/dom-screen-surface/table-window-grid-drawing.ts#rowsRewritten` | -- | function rowsRewritten(host: Document, box: Element, view: DrawnTable, sizing: ColumnSizing, shown: RowsShown): void |
| `visibilityKeyOfRow` | file only | function | `src/framework/dom-screen-surface/table-window-grid-drawing.ts#visibilityKeyOfRow` | -- | function visibilityKeyOfRow(row: DrawnRow): VisibilityKey \| null |
| `widthOf` | file only | function | `src/framework/dom-screen-surface/table-window-grid-drawing.ts#widthOf` | -- | function widthOf(widths: readonly number[]): number |
| `drawnUnlessHeld` | file only | function | `src/framework/dom-screen-surface/table-window-reading.ts#drawnUnlessHeld` | -- | function drawnUnlessHeld(draw: PanelDraw, isDrawHeld: () => boolean, onClosing: () => void = () => undefined): PanelDraw |
| `drawnWithRowRevealed` | file only | function | `src/framework/dom-screen-surface/table-window-reading.ts#drawnWithRowRevealed` | -- | function drawnWithRowRevealed(draw: PanelDraw, reveal: (at: number) => void): PanelDraw |
| `HeldTable` | file only | interface | `src/framework/dom-screen-surface/table-window-reading.ts#HeldTable` | -- | interface HeldTable |
| `ListedRows` | file only | interface | `src/framework/dom-screen-surface/table-window-reading.ts#ListedRows` | -- | interface ListedRows |
| `listedRowsOf` | file only | function | `src/framework/dom-screen-surface/table-window-reading.ts#listedRowsOf` | -- | function listedRowsOf(table: DrawnTable): ListedRows |
| `panelPlacedOf` | file only | function | `src/framework/dom-screen-surface/table-window-reading.ts#panelPlacedOf` | -- | function panelPlacedOf(panel: TableWindowView, window: WindowName): PlacedWindow |
| `placeDrawnPanel` | file only | function | `src/framework/dom-screen-surface/table-window-reading.ts#placeDrawnPanel` | -- | function placeDrawnPanel( layer: HTMLElement, drawn: HTMLElement, panel: TableWindowView, keepFilterSearch: (menu: TableWindowView['filterMenu']) => void, me... |
| `redrawInPlace` | file only | function | `src/framework/dom-screen-surface/table-window-reading.ts#redrawInPlace` | -- | function redrawInPlace( host: Document, drawnPanel: HTMLElement, panel: DrawnTable, box: ScreenRect, table: { readonly fontPx: number; readonly sizing: Colum... |
| `TableRowsKeeper` | file only | type | `src/framework/dom-screen-surface/table-window-reading.ts#TableRowsKeeper` | -- | type TableRowsKeeper = ReturnType<typeof tableRowsKeeper> |
| `tableWindowPartAt` | file only | function | `src/framework/dom-screen-surface/table-window-reading.ts#tableWindowPartAt` | -- | function tableWindowPartAt( window: Element \| null, placed: PlacedWindow \| null, asked: PointAsked, role: string, widthFloor: number, ): ScreenPart \| null |
| `WINDOW_FOCUS` | file only | const | `src/framework/dom-screen-surface/table-window-reading.ts#WINDOW_FOCUS` | -- | const WINDOW_FOCUS = windowFocusOf(FOCUS_MARKS, SEARCH_WORD_FIELD_ATTRIBUTE) |
| `ADD_CHILD_ROW_ENTRY` | file only | const | `src/framework/dom-screen-surface/task-group-panel-drawing.ts#ADD_CHILD_ROW_ENTRY` | -- | const ADD_CHILD_ROW_ENTRY = 'IC-91' |
| `DELETE_ROW_ENTRY` | file only | const | `src/framework/dom-screen-surface/task-group-panel-drawing.ts#DELETE_ROW_ENTRY` | -- | const DELETE_ROW_ENTRY = 'IC-82' |
| `fillTaskGroupGrabCues` | file only | function | `src/framework/dom-screen-surface/task-group-panel-drawing.ts#fillTaskGroupGrabCues` | -- | function fillTaskGroupGrabCues(host: Document, layer: HTMLElement, tree: HTMLElement, panel: TaskGroupPanel): void |
| `fillTaskGroupTitleTree` | file only | function | `src/framework/dom-screen-surface/task-group-panel-drawing.ts#fillTaskGroupTitleTree` | -- | function fillTaskGroupTitleTree( host: Document, tree: HTMLElement, panel: TaskGroupPanel, anchors: Map<string, HTMLElement>, holds: TaskGroupTitleTreeHolds,... |
| `foldedTaskGroupCountElement` | file only | function | `src/framework/dom-screen-surface/task-group-panel-drawing.ts#foldedTaskGroupCountElement` | -- | function foldedTaskGroupCountElement(host: Document, count: number, rightPx: string): HTMLElement |
| `HeadEntries` | file only | interface | `src/framework/dom-screen-surface/task-group-panel-drawing.ts#HeadEntries` | -- | interface HeadEntries |
| `headEntriesInRunOrder` | file only | function | `src/framework/dom-screen-surface/task-group-panel-drawing.ts#headEntriesInRunOrder` | -- | function headEntriesInRunOrder(entries: HeadEntries): readonly HTMLElement[] |
| `headEntryElements` | file only | function | `src/framework/dom-screen-surface/task-group-panel-drawing.ts#headEntryElements` | -- | function headEntryElements(host: Document): HeadEntries |
| `headFoldedTaskGroupCountPlace` | file only | function | `src/framework/dom-screen-surface/task-group-panel-drawing.ts#headFoldedTaskGroupCountPlace` | -- | function headFoldedTaskGroupCountPlace(): string |
| `markFoldedTaskGroupCount` | file only | function | `src/framework/dom-screen-surface/task-group-panel-drawing.ts#markFoldedTaskGroupCount` | -- | function markFoldedTaskGroupCount(mark: HTMLElement, count: number, rightPx: string): void |
| `markHeadEntries` | file only | function | `src/framework/dom-screen-surface/task-group-panel-drawing.ts#markHeadEntries` | -- | function markHeadEntries(entries: HeadEntries, panel: TaskGroupPanel): void |
| `TASK_GROUP_CONTROL_GROUND_MARK` | file only | const | `src/framework/dom-screen-surface/task-group-panel-drawing.ts#TASK_GROUP_CONTROL_GROUND_MARK` | -- | const TASK_GROUP_CONTROL_GROUND_MARK = 'data-task-group-control-ground' |
| `taskGroupControlsHeightWatch` | file only | function | `src/framework/dom-screen-surface/task-group-panel-drawing.ts#taskGroupControlsHeightWatch` | -- | function taskGroupControlsHeightWatch( taskGroupTitleTree: HTMLElement, wiring: Pick<ScreenSurfaceWiring, 'onTaskGroupControlsHeightMeasured'>, ): () => void |
| `TaskGroupGrabCues` | file only | interface | `src/framework/dom-screen-surface/task-group-panel-drawing.ts#TaskGroupGrabCues` | -- | interface TaskGroupGrabCues |
| `taskGroupGrabCuesOf` | file only | function | `src/framework/dom-screen-surface/task-group-panel-drawing.ts#taskGroupGrabCuesOf` | -- | function taskGroupGrabCuesOf(panel: TaskGroupPanel): TaskGroupGrabCues |
| `taskGroupRowsOf` | file only | function | `src/framework/dom-screen-surface/task-group-panel-drawing.ts#taskGroupRowsOf` | -- | function taskGroupRowsOf(panel: TaskGroupPanel): TaskGroupPanel |
| `taskGroupsTopPx` | file only | function | `src/framework/dom-screen-surface/task-group-panel-drawing.ts#taskGroupsTopPx` | -- | function taskGroupsTopPx(panel: TaskGroupPanel): number \| null |
| `TaskGroupTitleTreeHolds` | file only | type | `src/framework/dom-screen-surface/task-group-panel-drawing.ts#TaskGroupTitleTreeHolds` | -- | type TaskGroupTitleTreeHolds = WeakMap<HTMLElement, HeldTitleTree> |
| `taskGroupTitleTreeHoldsOf` | file only | function | `src/framework/dom-screen-surface/task-group-panel-drawing.ts#taskGroupTitleTreeHoldsOf` | -- | function taskGroupTitleTreeHoldsOf(): TaskGroupTitleTreeHolds |
| `watchTaskGroupLinkDrags` | file only | function | `src/framework/dom-screen-surface/task-group-panel-drawing.ts#watchTaskGroupLinkDrags` | -- | function watchTaskGroupLinkDrags(wiring: Pick<ScreenSurfaceWiring, 'isPressDraggedPast'>): void |
| `leaveOutOverLongUrl` | file only | function | `src/framework/dom-screen-surface/text-limit-guard.ts#leaveOutOverLongUrl` | -- | function leaveOutOverLongUrl(guard: TextLimitGuard \| null, target: unknown, address: string): boolean |
| `listenTextLimits` | file only | function | `src/framework/dom-screen-surface/text-limit-guard.ts#listenTextLimits` | -- | function listenTextLimits(guard: TextLimitGuard, listen: ListenTo): void |
| `ListenTo` | file only | type | `src/framework/dom-screen-surface/text-limit-guard.ts#ListenTo` | -- | type ListenTo = (type: string, listener: (event: Event) => void) => void |
| `markTextLimit` | file only | function | `src/framework/dom-screen-surface/text-limit-guard.ts#markTextLimit` | -- | function markTextLimit(drawn: Element, limit: TextLimit \| undefined): void |
| `TextLimit` | file only | type | `src/framework/dom-screen-surface/text-limit-guard.ts#TextLimit` | -- | type TextLimit = NonNullable<PropertyControl['textLimit']> |
| `TextLimitGuard` | file only | interface | `src/framework/dom-screen-surface/text-limit-guard.ts#TextLimitGuard` | -- | interface TextLimitGuard |
| `textLimitGuardOf` | file only | function | `src/framework/dom-screen-surface/text-limit-guard.ts#textLimitGuardOf` | -- | function textLimitGuardOf(host: Document, hands: TextLimitHands): TextLimitGuard |
| `TextLimitHands` | file only | interface | `src/framework/dom-screen-surface/text-limit-guard.ts#TextLimitHands` | -- | interface TextLimitHands |
| `TextLimitTold` | file only | interface | `src/framework/dom-screen-surface/text-limit-guard.ts#TextLimitTold` | -- | interface TextLimitTold |
| `TextMeasure` | file only | interface | `src/framework/dom-screen-surface/text-limit-guard.ts#TextMeasure` | -- | interface TextMeasure |
| `titleWithinLimit` | file only | function | `src/framework/dom-screen-surface/text-limit-guard.ts#titleWithinLimit` | -- | function titleWithinLimit(guard: TextLimitGuard \| null, titleControl: HTMLInputElement, title: string): string |
| `tookUnsettledWrite` | file only | function | `src/framework/dom-screen-surface/text-limit-guard.ts#tookUnsettledWrite` | -- | function tookUnsettledWrite(guard: TextLimitGuard \| null, control: object): boolean |
| `belowReadoutPlace` | file only | function | `src/framework/dom-screen-surface/tooltips-drawing.ts#belowReadoutPlace` | -- | function belowReadoutPlace(readout: Box, size: Size, room: Size): { readonly left: number; readonly top: number } |
| `cellTooltipPlace` | file only | function | `src/framework/dom-screen-surface/tooltips-drawing.ts#cellTooltipPlace` | -- | function cellTooltipPlace(cell: Box, size: Size, room: Size): { readonly left: number; readonly top: number } |
| `CellTooltipReaders` | file only | interface | `src/framework/dom-screen-surface/tooltips-drawing.ts#CellTooltipReaders` | -- | interface CellTooltipReaders |
| `cellTooltipStateMachine` | file only | const | `src/framework/dom-screen-surface/tooltips-drawing.ts#cellTooltipStateMachine` | -- | const cellTooltipStateMachine: Readonly<Record<CellTooltipEvent, CellTooltipTransitions>> = |
| `hyperlinkMarkPartOf` | file only | function | `src/framework/dom-screen-surface/tooltips-drawing.ts#hyperlinkMarkPartOf` | -- | function hyperlinkMarkPartOf(first: Element \| null): ScreenPart \| null |
| `keepTooltipsInside` | file only | function | `src/framework/dom-screen-surface/tooltips-drawing.ts#keepTooltipsInside` | -- | function keepTooltipsInside(layer: HTMLElement, marks: TooltipMarks): void |
| `pointTipPlace` | file only | function | `src/framework/dom-screen-surface/tooltips-drawing.ts#pointTipPlace` | -- | function pointTipPlace(point: Point, size: Size, room: Size): { readonly left: number; readonly top: number } |
| `showPointTip` | file only | function | `src/framework/dom-screen-surface/tooltips-drawing.ts#showPointTip` | -- | function showPointTip( host: Document, layer: HTMLElement, tip: { readonly lines: readonly string[]; readonly at: Point } \| undefined, marks: TooltipMarks, t... |
| `tableCellTooltips` | file only | function | `src/framework/dom-screen-surface/tooltips-drawing.ts#tableCellTooltips` | -- | function tableCellTooltips(place: CellTooltipPlace, delayMs: number \| undefined): CellTooltipReaders & { readonly clear: () => void } |
| `tooltipAnchorTable` | file only | function | `src/framework/dom-screen-surface/tooltips-drawing.ts#tooltipAnchorTable` | -- | function tooltipAnchorTable(root: HTMLElement) |
| `tooltipElement` | file only | function | `src/framework/dom-screen-surface/tooltips-drawing.ts#tooltipElement` | -- | function tooltipElement( host: Document, tip: Tooltip, anchorFor: (key: string, anchor: TooltipAnchor) => HTMLElement \| undefined, marks: TooltipMarks, ): HT... |
| `TooltipMarks` | file only | interface | `src/framework/dom-screen-surface/tooltips-drawing.ts#TooltipMarks` | -- | interface TooltipMarks |
| `tooltipMarksOf` | file only | function | `src/framework/dom-screen-surface/tooltips-drawing.ts#tooltipMarksOf` | -- | function tooltipMarksOf(): TooltipMarks |
| `JUMP_RIPPLE_ROLE` | file only | const | `src/framework/dom-screen-surface/transient-cues-drawing.ts#JUMP_RIPPLE_ROLE` | -- | const JUMP_RIPPLE_ROLE = 'Jump Ripple' |
| `REDUCED_MOTION_QUERY` | file only | const | `src/framework/dom-screen-surface/transient-cues-drawing.ts#REDUCED_MOTION_QUERY` | -- | const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)' |
| `rippleClipStyle` | file only | function | `src/framework/dom-screen-surface/transient-cues-drawing.ts#rippleClipStyle` | -- | function rippleClipStyle(within: ScreenRect): string |
| `showDropCue` | file only | function | `src/framework/dom-screen-surface/transient-cues-drawing.ts#showDropCue` | -- | function showDropCue(host: Document, layer: HTMLElement, cue: ScreenView['dropCue']): void |
| `showJumpRipple` | file only | function | `src/framework/dom-screen-surface/transient-cues-drawing.ts#showJumpRipple` | -- | function showJumpRipple(host: Document, layer: HTMLElement, ripple: ScreenView['jumpRipple'], isMonochrome: boolean): void |
| `showUnpressableWords` | file only | function | `src/framework/dom-screen-surface/transient-cues-drawing.ts#showUnpressableWords` | -- | function showUnpressableWords( host: Document, scaleMessageLayer: HTMLElement, pointLayers: { readonly readout: HTMLElement; readonly tips: HTMLElement; read... |
| `closedFieldOf` | file only | function | `src/framework/dom-screen-surface/two-line-choice-drawing.ts#closedFieldOf` | -- | function closedFieldOf(host: Document, row: string, control: PropertyControl, words: HTMLElement): HTMLElement |
| `LINES_PER_CHOICE` | file only | const | `src/framework/dom-screen-surface/two-line-choice-drawing.ts#LINES_PER_CHOICE` | -- | const LINES_PER_CHOICE = 2 |
| `twoLineChoiceElement` | file only | function | `src/framework/dom-screen-surface/two-line-choice-drawing.ts#twoLineChoiceElement` | -- | function twoLineChoiceElement(host: Document, drawnFor: TwoLineChoiceOf, choiceLines: ChoiceLines): HTMLElement |
| `atNextPaint` | file only | function | `src/framework/dom-screen-surface/window-frame-drawing.ts#atNextPaint` | -- | function atNextPaint(read: PaintRead): void |
| `differenceReviewSpaceOf` | file only | function | `src/framework/dom-screen-surface/window-frame-drawing.ts#differenceReviewSpaceOf` | -- | function differenceReviewSpaceOf(modal: OpenModal \| null): readonly number[] \| null |
| `drawnKeepingTabbedButton` | file only | function | `src/framework/dom-screen-surface/window-frame-drawing.ts#drawnKeepingTabbedButton` | -- | function drawnKeepingTabbedButton(root: Element, drawIt: () => void): void |
| `isTabbedButton` | file only | function | `src/framework/dom-screen-surface/window-frame-drawing.ts#isTabbedButton` | -- | function isTabbedButton(node: unknown): boolean |
| `leaveDate` | file only | function | `src/framework/dom-screen-surface/window-frame-drawing.ts#leaveDate` | -- | function leaveDate(host: Document, layer: Element, pressed: Element \| null): boolean |
| `noteTabbed` | file only | function | `src/framework/dom-screen-surface/window-frame-drawing.ts#noteTabbed` | -- | function noteTabbed(isTabbed: boolean): void |
| `openModalContentOf` | file only | function | `src/framework/dom-screen-surface/window-frame-drawing.ts#openModalContentOf` | -- | function openModalContentOf(modal: OpenModal \| null): unknown |
| `PaintRead` | file only | type | `src/framework/dom-screen-surface/window-frame-drawing.ts#PaintRead` | -- | type PaintRead = () => (() => void) \| void |
| `PlacedWindow` | file only | interface | `src/framework/dom-screen-surface/window-frame-drawing.ts#PlacedWindow` | -- | interface PlacedWindow |
| `placedWindowBoxStyle` | file only | function | `src/framework/dom-screen-surface/window-frame-drawing.ts#placedWindowBoxStyle` | -- | function placedWindowBoxStyle(placed: PlacedWindow): string |
| `placeOpenModal` | file only | function | `src/framework/dom-screen-surface/window-frame-drawing.ts#placeOpenModal` | -- | function placeOpenModal(modalLayer: Element, view: ScreenView, changed: (name: string) => boolean): void |
| `PointAsked` | file only | interface | `src/framework/dom-screen-surface/window-frame-drawing.ts#PointAsked` | -- | interface PointAsked |
| `REVIEW_COLUMN_HEADINGS_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/window-frame-drawing.ts#REVIEW_COLUMN_HEADINGS_ATTRIBUTE` | -- | const REVIEW_COLUMN_HEADINGS_ATTRIBUTE = 'data-review-column-headings' |
| `REVIEW_LIST_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/window-frame-drawing.ts#REVIEW_LIST_ATTRIBUTE` | -- | const REVIEW_LIST_ATTRIBUTE = 'data-review-list' |
| `tableWindowCanvasOf` | file only | function | `src/framework/dom-screen-surface/window-frame-drawing.ts#tableWindowCanvasOf` | -- | function tableWindowCanvasOf(view: ScreenView): ScreenRect \| undefined |
| `takeOverReviewBox` | file only | function | `src/framework/dom-screen-surface/window-frame-drawing.ts#takeOverReviewBox` | -- | function takeOverReviewBox(before: Element \| null, redrawn: HTMLElement): void |
| `WINDOW_GRAB_ATTRIBUTE` | file only | const | `src/framework/dom-screen-surface/window-frame-drawing.ts#WINDOW_GRAB_ATTRIBUTE` | -- | const WINDOW_GRAB_ATTRIBUTE = 'data-window-grab' |
| `windowFocusOf` | file only | function | `src/framework/dom-screen-surface/window-frame-drawing.ts#windowFocusOf` | -- | function windowFocusOf(marks: readonly string[], wordFieldAttribute: string) |
| `windowPartAt` | file only | function | `src/framework/dom-screen-surface/window-frame-drawing.ts#windowPartAt` | -- | function windowPartAt( window: Element \| null, placed: PlacedWindow \| null, asked: PointAsked, partOfWindow: ScreenPart, ): ScreenPart \| null |
| `windowPartOf` | file only | function | `src/framework/dom-screen-surface/window-frame-drawing.ts#windowPartOf` | -- | function windowPartOf(part: string): ScreenPart |
| `windowReadersOf` | file only | function | `src/framework/dom-screen-surface/window-frame-drawing.ts#windowReadersOf` | -- | function windowReadersOf( host: Document, windows: Partial<Readonly<Record<WindowName, Element>>>, propertiesPanel: Element, painters: |
| `windowTitleRowElement` | file only | function | `src/framework/dom-screen-surface/window-frame-drawing.ts#windowTitleRowElement` | -- | function windowTitleRowElement( host: Document, heading: string, entries: { readonly before: readonly CommandItem[]; readonly titled: readonly CommandItem[] ... |

## AdvanceScreenSession (PI-39, `src/use-case/advance-screen-session/advance-screen-session.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `ACTUAL_TO_PLANNED_DURATION_CHANGED_REASON` | entry | const | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#ACTUAL_TO_PLANNED_DURATION_CHANGED_REASON` | PI-39 | GRS はプロジェクトカレンダーの編集で予実期間比が変わったタスクの件数を知らせる（`RS-52`）。 |
| `advanceScreenSession` | entry | function | `src/use-case/advance-screen-session/advance-screen-session.ts#advanceScreenSession` | PI-39 | 1 段進める。 |
| `appliedTablesOf` | entry | function | `src/use-case/advance-screen-session/schedule-filter.ts#appliedTablesOf` | PI-39 | 日程抽出が掛かっている表の一覧（`TV-11`・`AM-26`） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `armedOf` | entry | function | `src/use-case/advance-screen-session/screen-values.ts#armedOf` | PI-39 | 構えている子（`armModeStateMachine.armed` の子）、構えていなければ `null`。 |
| `ArmKind` | entry | type | `src/use-case/advance-screen-session/screen-values.ts#ArmKind` | PI-39 | 型。 |
| `ArmModeArmedState` | entry | type | `src/use-case/advance-screen-session/screen-values.ts#ArmModeArmedState` | PI-39 | 型。 |
| `BaseChangeWay` | entry | type | `src/use-case/advance-screen-session/screen-values.ts#BaseChangeWay` | -- | type BaseChangeWay = 'keepGlobalTime' \| 'keepLocalTime' |
| `calendarCommandOf` | entry | function | `src/use-case/advance-screen-session/calendar-draft.ts#calendarCommandOf` | PI-39 | 下書きから 表 T-108 の `CM-39` を組む —— 文書と同じ部分は入れず、文書と同じ下書きは何も書かない（`WC-7`） |
| `CalendarDraft` | entry | interface | `src/use-case/advance-screen-session/calendar-draft.ts#CalendarDraft` | PI-39 | 型。 |
| `calendarDraftOf` | entry | function | `src/use-case/advance-screen-session/calendar-draft.ts#calendarDraftOf` | PI-39 | 文書の暦から下書きを組む —— 面が示す 1 組（`FR-088`）と 表 T-344 の `WC-2`・`WC-3`・`WC-4`・`WC-8` |
| `CalendarDraftRange` | entry | interface | `src/use-case/advance-screen-session/calendar-draft.ts#CalendarDraftRange` | -- | interface CalendarDraftRange |
| `CalendarDraftRangeSide` | entry | type | `src/use-case/advance-screen-session/calendar-draft.ts#CalendarDraftRangeSide` | -- | type CalendarDraftRangeSide = 'start' \| 'end' |
| `CalendarDraftRefusal` | entry | type | `src/use-case/advance-screen-session/calendar-draft.ts#CalendarDraftRefusal` | PI-39 | 型。 |
| `calendarDraftRefusalsOf` | entry | function | `src/use-case/advance-screen-session/calendar-draft.ts#calendarDraftRefusalsOf` | PI-39 | 下書きの断りの全部 —— 表 T-344 の `WC-10`。 |
| `canAddRange` | entry | function | `src/use-case/advance-screen-session/calendar-draft.ts#canAddRange` | PI-39 | 時間帯の行を足せるか —— `IC-163`、`WC-8` |
| `canDeleteRange` | entry | function | `src/use-case/advance-screen-session/calendar-draft.ts#canDeleteRange` | PI-39 | 時間帯の行を消せるか —— `IC-164`、`WC-8` |
| `chosenResourcePruningOf` | entry | function | `src/use-case/advance-screen-session/advance-screen-session.ts#chosenResourcePruningOf` | PI-39 | 文書に無くなった担当を、選んでいる担当から外す出来事を答える —— `CP-32` の「文書に無くなった対象を指さない」（`FR-081` の結び）。 |
| `CONFIRMATION_MANNER` | entry | const | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#CONFIRMATION_MANNER` | PI-39 | 確認の告げ方（`NT-7`） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `ConfirmationQuestion` | entry | type | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#ConfirmationQuestion` | PI-39 | 型。 |
| `COPY_REFUSED_REASON` | entry | const | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#COPY_REFUSED_REASON` | PI-39 | コピーを行えなかったときの理由（`RS-15`） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `CreatedSubject` | entry | type | `src/use-case/advance-screen-session/file-flow-values.ts#CreatedSubject` | PI-39 | 型。 |
| `DIFFERENCE_REVIEW_ROW` | entry | const | `src/use-case/advance-screen-session/session-readings.ts#DIFFERENCE_REVIEW_ROW` | PI-39 | 差分確認ダイアログの行 ID（`U-61`） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `discardQuestionOf` | entry | function | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#discardQuestionOf` | PI-39 | `pure`。 |
| `draftClockMinuteOf` | entry | function | `src/use-case/advance-screen-session/calendar-draft.ts#draftClockMinuteOf` | -- | function draftClockMinuteOf(text: string, side: CalendarDraftRangeSide): number \| null |
| `dualCursorDatesIn` | entry | function | `src/use-case/advance-screen-session/session-readings.ts#dualCursorDatesIn` | PI-39 | デュアルカーソルが置いた 2 つの日付（`_assets/tbl-settings.md` の `S-65`）、切っていれば `null` ⭐ `SingleHtmlShell` と `ScreenRenderer` が読むために公開した（CR-928） |
| `dualCursorFollowingIn` | entry | function | `src/use-case/advance-screen-session/session-readings.ts#dualCursorFollowingIn` | PI-39 | デュアルカーソルが追っているカーソル（A か B）、切っていれば `null` ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `emptyScreenSession` | entry | const | `src/use-case/advance-screen-session/advance-screen-session.ts#emptyScreenSession` | PI-39 | 初期の状態。 |
| `emptySearchWindowSession` | entry | const | `src/use-case/advance-screen-session/screen-values.ts#emptySearchWindowSession` | PI-39 | `SearchWindowSession` の初期の値 —— `_assets/tbl-settings.md` の 表 T-206 の `S-419` ・ `S-420` ・ `S-429` の既定 |
| `EscapeTarget` | entry | type | `src/entity/document-model/screen-state/screen-state.ts#EscapeTarget` | PI-39 | 型。 |
| `exceptionsInStartOrder` | entry | function | `src/use-case/advance-screen-session/calendar-draft.ts#exceptionsInStartOrder` | PI-39 | 例外日の行を始まりの日の順に並べたもの —— `WC-4` |
| `fieldFocusWantedIn` | entry | function | `src/use-case/advance-screen-session/session-readings.ts#fieldFocusWantedIn` | PI-39 | 焦点を求めている入力欄の行、無ければ `null`（表 T-292） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `FileFlowDocumentFormat` | entry | type | `src/use-case/advance-screen-session/file-flow-values.ts#FileFlowDocumentFormat` | PI-39 | 型。 |
| `FileFlowImportAnswer` | entry | type | `src/use-case/advance-screen-session/file-flow-values.ts#FileFlowImportAnswer` | PI-39 | 型。 |
| `FileFlowOpenRoute` | entry | type | `src/use-case/advance-screen-session/file-flow-values.ts#FileFlowOpenRoute` | PI-39 | 型。 |
| `FileFlowOwedAction` | entry | type | `src/use-case/advance-screen-session/file-flow-values.ts#FileFlowOwedAction` | PI-39 | 型。 |
| `FileFlowQuestion` | entry | interface | `src/use-case/advance-screen-session/file-flow-values.ts#FileFlowQuestion` | PI-39 | 型。 |
| `FileFlowSkippedPredecessorLink` | entry | interface | `src/use-case/advance-screen-session/file-flow-values.ts#FileFlowSkippedPredecessorLink` | -- | interface FileFlowSkippedPredecessorLink |
| `FileFlowSurfaceName` | entry | type | `src/use-case/advance-screen-session/file-flow-values.ts#FileFlowSurfaceName` | PI-39 | 型。 |
| `FileFlowWriteForm` | entry | type | `src/use-case/advance-screen-session/file-flow-values.ts#FileFlowWriteForm` | PI-39 | 型。 |
| `fileOperationKindIn` | entry | function | `src/use-case/advance-screen-session/session-readings.ts#fileOperationKindIn` | PI-39 | ファイル操作の状態の種類（表 T-290） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `FileOperationState` | entry | type | `src/use-case/advance-screen-session/file-flow-values.ts#FileOperationState` | PI-39 | 型。 |
| `grsResetEntryPressedOf` | entry | function | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#grsResetEntryPressedOf` | PI-39 | `pure`。 |
| `hasCalendarDraftRefusal` | entry | function | `src/use-case/advance-screen-session/calendar-draft.ts#hasCalendarDraftRefusal` | -- | function hasCalendarDraftRefusal(draft: CalendarDraft): boolean |
| `HEIGHT_CEILING_REASON` | entry | const | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#HEIGHT_CEILING_REASON` | PI-39 | 描ける大きさを超えた理由（`RS-43`） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `ImportRefusalRow` | entry | type | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#ImportRefusalRow` | PI-39 | 型。 |
| `importReportLinesIn` | entry | function | `src/use-case/advance-screen-session/session-readings.ts#importReportLinesIn` | PI-39 | 取り込みの報告が出す 3 つの値（落としたタスク・見つからないタスク・数） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `isAgentApiEnabledIn` | entry | function | `src/use-case/advance-screen-session/session-readings.ts#isAgentApiEnabledIn` | PI-39 | `Agent API` が有効か（表 T-296） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `isAnySurfaceStanding` | entry | function | `src/use-case/advance-screen-session/session-readings.ts#isAnySurfaceStanding` | PI-39 | 面・ヘルプ・問いのどれかが立っているか（表 T-280） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `isChangingDocumentIn` | entry | function | `src/use-case/advance-screen-session/session-readings.ts#isChangingDocumentIn` | PI-39 | 押しが文書を変えている最中か（`AG-9`・`WS-2`、表 T-289） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `isDeliveringNoticesIn` | entry | function | `src/use-case/advance-screen-session/session-readings.ts#isDeliveringNoticesIn` | PI-39 | 変更を届けている最中か（表 T-286） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `isEditingFieldIn` | entry | function | `src/use-case/advance-screen-session/session-readings.ts#isEditingFieldIn` | PI-39 | 入力欄を編集している最中か（表 T-292） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `isFilteredByChecks` | entry | function | `src/use-case/advance-screen-session/schedule-filter.ts#isFilteredByChecks` | PI-39 | 表の表示で日程抽出（表 T-353）が掛かっているか ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `isFlowSurface` | entry | function | `src/use-case/advance-screen-session/session-readings.ts#isFlowSurface` | PI-39 | 面の名がファイルの流れの面（`U-56`・`U-61`・`U-62`・`U-72`・`U-73`）か ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `isHelpStandingIn` | entry | function | `src/use-case/advance-screen-session/screen-values.ts#isHelpStandingIn` | PI-39 | ヘルプが立っているか（`helpDisplayStateMachine` が `shown.normal` か `shown.maximized`）。 |
| `isQuestionAskedIn` | entry | function | `src/use-case/advance-screen-session/session-readings.ts#isQuestionAskedIn` | PI-39 | 問いを出している最中か（表 T-290） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `isRecordingInteractionsIn` | entry | function | `src/use-case/advance-screen-session/session-readings.ts#isRecordingInteractionsIn` | PI-39 | 操作を記録している最中か（表 T-295） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `isToolWindowOpenIn` | entry | function | `src/use-case/advance-screen-session/screen-values.ts#isToolWindowOpenIn` | PI-39 | ウィンドウ（`FR-036` の 表 T-335）が立っているか —— 表示のステートマシンが `shown.normal` か `shown.maximized`。 |
| `jumpViewChangesOf` | entry | function | `src/use-case/advance-screen-session/schedule-filter.ts#jumpViewChangesOf` | PI-39 | 飛ぶ先のタスクを隠している表の表示を、見せる表示へ変える（`SJ-0`・`TV-13`） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `landedLinkIn` | entry | function | `src/use-case/advance-screen-session/session-readings.ts#landedLinkIn` | PI-39 | ジャンプ先の印が指す線（`EL-16`・`EL-19`・`FR-098`）、印が無ければ `null` ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `mergeReviewIn` | entry | function | `src/use-case/advance-screen-session/session-readings.ts#mergeReviewIn` | PI-39 | 合わせる候補・読めなかった列・落としたタスクの名（表 T-290 の状態が運ぶ値） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `NO_OBJECTS_SELECTED` | entry | const | `src/use-case/advance-screen-session/session-readings.ts#NO_OBJECTS_SELECTED` | PI-39 | 何も選んでいないときの 1 つの空の選択。 |
| `NO_ROW_CHECKED` | entry | const | `src/use-case/advance-screen-session/screen-values.ts#NO_ROW_CHECKED` | PI-39 | `TableRowVisibility` の初めの値 —— どの行もチェックが外れ（「非表示」）、日程抽出していない（表 T-353 の `TV-2`） |
| `NOTHING_TO_DO_REASON` | entry | const | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#NOTHING_TO_DO_REASON` | PI-39 | 押した入口がいま行えることを持たない理由（`RS-27`） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `NOTIFICATION_DISPLAY_OF_REASON` | entry | const | `src/use-case/advance-screen-session/notification-values.ts#NOTIFICATION_DISPLAY_OF_REASON` | PI-39 | 理由ごとの表示の仕方 —— 表 T-233 の表示の仕方の欄（`show` ・ `autoDismiss` ・ `hide` ・ `report`）と、インポートの拒否が運ぶ 表 T-220 の行の家族の値（`_source/notification-reasons.json` から生成）。 |
| `NOTIFICATION_MANNER_OF_REASON` | entry | const | `src/use-case/advance-screen-session/notification-values.ts#NOTIFICATION_MANNER_OF_REASON` | PI-39 | 理由ごとの作法 —— 表 T-233 の作法の欄（表 T-037 の行）。 |
| `NOTIFICATION_WORDS_ROW_OF_REASON` | entry | const | `src/use-case/advance-screen-session/notification-values.ts#NOTIFICATION_WORDS_ROW_OF_REASON` | PI-39 | 理由ごとに語を刷る行 —— 表 T-233 のまとめ方の欄（相乗りしない行は自身、`_source/notification-reasons.json` から生成）。 |
| `notificationCountsOfImportRefusals` | entry | function | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#notificationCountsOfImportRefusals` | PI-39 | `pure`。 |
| `NotificationReason` | entry | type | `src/use-case/advance-screen-session/notification-values.ts#NotificationReason` | PI-39 | 型。 |
| `notificationReasonOfRefusals` | entry | function | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#notificationReasonOfRefusals` | PI-39 | `pure`。 |
| `noWorkingWeekdayReason` | entry | function | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#noWorkingWeekdayReason` | PI-39 | `pure`。 |
| `OPEN_CHOOSER_ROW` | entry | const | `src/use-case/advance-screen-session/session-readings.ts#OPEN_CHOOSER_ROW` | PI-39 | 開く選択の面の行 ID（`U-56`） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `openSurfaceNameIn` | entry | function | `src/use-case/advance-screen-session/session-readings.ts#openSurfaceNameIn` | PI-39 | 開いている面の名、閉じていれば `null` ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `otherHoursDayTypesOf` | entry | function | `src/use-case/advance-screen-session/calendar-draft.ts#otherHoursDayTypesOf` | PI-39 | 別の時間帯を持つ稼働する曜日 —— 表 T-344 の `WC-9` |
| `panelShowingIn` | entry | function | `src/use-case/advance-screen-session/session-readings.ts#panelShowingIn` | PI-39 | プロパティパネルが出している中身（選択か文書設定）、隠れていれば `null` ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `PICTURE_COPIED_REASON` | entry | const | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#PICTURE_COPIED_REASON` | PI-39 | スケジュールの画像をコピーした知らせ（`RS-68`） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `PressedOn` | entry | type | `src/use-case/advance-screen-session/gesture-values.ts#PressedOn` | PI-39 | 型。 |
| `PROMPT_COPIED_REASON` | entry | const | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#PROMPT_COPIED_REASON` | PI-39 | 画像をデータ化するプロンプトをコピーした知らせ（`RS-65`） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `PropertiesSubject` | entry | interface | `src/use-case/advance-screen-session/screen-values.ts#PropertiesSubject` | PI-39 | 型。 |
| `questionIn` | entry | function | `src/use-case/advance-screen-session/session-readings.ts#questionIn` | PI-39 | 出している問い、無ければ `null` ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `reasonOfImportRefusal` | entry | function | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#reasonOfImportRefusal` | PI-39 | `pure`。 |
| `reasonOfWriteRefusal` | entry | function | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#reasonOfWriteRefusal` | PI-39 | `pure`。 |
| `savedDocumentAfter` | entry | function | `src/use-case/advance-screen-session/advance-screen-session.ts#savedDocumentAfter` | PI-39 | 出来事の後に保存済みとみなす文書を答える —— 未保存の印を落とす出来事（保存・開いた文書のインポートの反映・新しい文書・起動時の文書）の後で未保存の編集が無ければ、いま持っている文書を、ほかは持っていた文書を答える（`IMPS-979`）。 |
| `ScreenSession` | entry | interface | `src/use-case/advance-screen-session/advance-screen-session.ts#ScreenSession` | PI-39 | 型。 |
| `ScreenValues` | entry | interface | `src/use-case/advance-screen-session/screen-values.ts#ScreenValues` | PI-39 | 型。 |
| `ScreenValuesEvent` | entry | type | `src/use-case/advance-screen-session/screen-values.ts#ScreenValuesEvent` | PI-39 | 型。 |
| `SEAM_ABSENT_REASON` | entry | const | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#SEAM_ABSENT_REASON` | PI-39 | この環境で書き込みを行えない理由（`RS-3`） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `SEARCH_WINDOW_TEXT_SIZE_ROWS` | entry | const | `src/use-case/advance-screen-session/screen-values.ts#SEARCH_WINDOW_TEXT_SIZE_ROWS` | PI-39 | 表 T-333 の行 ID を表の上からの順に並べたもの。 |
| `SearchColumn` | entry | type | `src/use-case/advance-screen-session/screen-values.ts#SearchColumn` | -- | type SearchColumn = string |
| `SearchTable` | entry | type | `src/use-case/advance-screen-session/screen-values.ts#SearchTable` | -- | type SearchTable = 'tasks' \| 'commentBoxes' |
| `searchViewWithCreated` | entry | function | `src/use-case/advance-screen-session/schedule-filter.ts#searchViewWithCreated` | PI-39 | 日程抽出の間に作ったタスクを、検索の表のチェック済みに加える（`TV-7`） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `SearchWindowSession` | entry | interface | `src/use-case/advance-screen-session/screen-values.ts#SearchWindowSession` | PI-39 | 型。 |
| `SearchWindowTextSizeRow` | entry | type | `src/use-case/advance-screen-session/screen-values.ts#SearchWindowTextSizeRow` | -- | type SearchWindowTextSizeRow = keyof typeof NOT_STORED_SEARCH_WINDOW_FONT_SIZES |
| `selectedObjectsIn` | entry | function | `src/use-case/advance-screen-session/session-readings.ts#selectedObjectsIn` | PI-39 | 選んでいる対象。 |
| `SessionEffect` | entry | type | `src/use-case/advance-screen-session/advance-screen-session.ts#SessionEffect` | PI-39 | 型。 |
| `SessionEvent` | entry | type | `src/use-case/advance-screen-session/advance-screen-session.ts#SessionEvent` | PI-39 | 型。 |
| `shownCalendarDraft` | entry | function | `src/use-case/advance-screen-session/calendar-draft.ts#shownCalendarDraft` | PI-39 | 面が見せる下書き —— `drafted` ならその下書き、`untouched` なら文書の暦から組んだもの（表 T-280） |
| `shownTaskUidsOf` | entry | function | `src/use-case/advance-screen-session/schedule-filter.ts#shownTaskUidsOf` | PI-39 | 3 つの表の日程抽出から `Task Group Lanes` に描くタスクの `uid` を決める（`TV-1`・`TV-2`・`TV-7`・`TV-13`）。 |
| `STACK_SAFETY_CAP_REASON` | entry | const | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#STACK_SAFETY_CAP_REASON` | PI-39 | `TaskGroup` の段数が安全弁に達した理由（`RS-24`） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `StandingNotification` | entry | interface | `src/use-case/advance-screen-session/notification-values.ts#StandingNotification` | PI-39 | 型。 |
| `standingNotificationsIn` | entry | function | `src/use-case/advance-screen-session/session-readings.ts#standingNotificationsIn` | PI-39 | 立っている通知の並び（`NT-3`、表 T-286） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `StartupNotificationReason` | entry | type | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#StartupNotificationReason` | PI-39 | 型。 |
| `TableRowVisibility` | entry | type | `src/use-case/advance-screen-session/screen-values.ts#TableRowVisibility` | PI-39 | 型。 |
| `TableView` | entry | type | `src/use-case/advance-screen-session/screen-values.ts#TableView` | PI-39 | 型。 |
| `TableViewChanges` | entry | type | `src/use-case/advance-screen-session/schedule-filter.ts#TableViewChanges` | PI-39 | 型。 |
| `tableViewOf` | entry | function | `src/use-case/edit-document/edit-document-settings.ts#tableWindowOf` | PI-39 | `PI-9` の `tableWindowOf` を、同じ理由で公開する —— 読み手は 1 本である |
| `TableViewsHeld` | entry | type | `src/use-case/advance-screen-session/schedule-filter.ts#TableViewsHeld` | PI-39 | 型。 |
| `tableViewWriteParts` | entry | function | `src/use-case/advance-screen-session/schedule-filter.ts#tableViewWriteParts` | PI-39 | 表の表示の変化を、文書へ書く窓の編集（`CM-112`）と、表示に戻ったタスクの `uid`（`TV-6`）に分けて答える。 |
| `TableWindow` | entry | type | `src/use-case/edit-document/edit-document-settings.ts#TableWindow` | -- | type TableWindow = TaskTableWindow \| ResourceTableWindow |
| `tableWindowOf` | entry | function | `src/use-case/edit-document/edit-document-settings.ts#tableWindowOf` | -- | function tableWindowOf<N extends TableWindowName>(settings: DocumentSettings, name: N): NonNullable<TableWindows[N]> |
| `taskUidsOf` | entry | function | `src/use-case/advance-screen-session/schedule-filter.ts#taskUidsOf` | PI-39 | スケジュールの中のタスクの `uid` の集合 ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `viewWithFilterOff` | entry | function | `src/use-case/advance-screen-session/schedule-filter.ts#viewWithFilterOff` | PI-39 | 表の表示から日程抽出を外した表示（`TV-8`）。 |
| `VISIBILITY_TABLES` | entry | const | `src/use-case/advance-screen-session/screen-values.ts#VISIBILITY_TABLES` | PI-39 | `VisibilityTable` の 3 つの名を、表 T-109 が `IC-143` の面を並べる順（検索・遅延診断レポート・担当リスト）に並べたもの —— チェックで日程抽出バーが表の名を並べる順（表 T-353 の `TV-11`）。 |
| `VisibilityTable` | entry | type | `src/use-case/advance-screen-session/screen-values.ts#VisibilityTable` | PI-39 | 型。 |
| `WindowName` | entry | type | `src/entity/document-model/screen-state/screen-state.ts#WindowName` | PI-39 | 型。 |
| `withExceptionAdded` | entry | function | `src/use-case/advance-screen-session/calendar-draft.ts#withExceptionAdded` | PI-39 | 例外日の行を 1 つ足した後の下書き —— `IC-135`、`WC-6` |
| `withExceptionDayTyped` | entry | function | `src/use-case/advance-screen-session/calendar-draft.ts#withExceptionDayTyped` | PI-39 | 例外日の始まりか終わりの日の欄を確定した後の下書き —— `WC-4` |
| `withExceptionDeleted` | entry | function | `src/use-case/advance-screen-session/calendar-draft.ts#withExceptionDeleted` | PI-39 | 例外日の行を 1 つ消した後の下書き —— `IC-136`、`WC-4` |
| `withExceptionKindToggled` | entry | function | `src/use-case/advance-screen-session/calendar-draft.ts#withExceptionKindToggled` | PI-39 | 例外日の休みと稼働を入れ替えた後の下書き —— `IC-137`、`WC-4` |
| `withExceptionNameTyped` | entry | function | `src/use-case/advance-screen-session/calendar-draft.ts#withExceptionNameTyped` | PI-39 | 例外日の名前の欄を確定した後の下書き —— `WC-4` |
| `withRangeAdded` | entry | function | `src/use-case/advance-screen-session/calendar-draft.ts#withRangeAdded` | PI-39 | 時間帯の行を 1 つ足した後の下書き —— `IC-163`、`WC-8` |
| `withRangeDeleted` | entry | function | `src/use-case/advance-screen-session/calendar-draft.ts#withRangeDeleted` | PI-39 | 時間帯の行を 1 つ消した後の下書き —— `IC-164`、`WC-8` |
| `withRangeTimeTyped` | entry | function | `src/use-case/advance-screen-session/calendar-draft.ts#withRangeTimeTyped` | PI-39 | 時刻の欄を確定した後の下書き —— `IC-165`、`WC-8`、`WC-10` |
| `withWeekdayToggled` | entry | function | `src/use-case/advance-screen-session/calendar-draft.ts#withWeekdayToggled` | PI-39 | 曜日を 1 つ押した後の下書き —— 表 T-109 の `IC-133`、表 T-344 の `WC-2` |
| `withWeekStart` | entry | function | `src/use-case/advance-screen-session/calendar-draft.ts#withWeekStart` | PI-39 | 週の始まりを選んだ後の下書き —— `IC-134`、`WC-3` |
| `WORKING_TIMES_UNLIKE_DAY_REASON` | entry | const | `src/use-case/advance-screen-session/outcome-notification-reasons.ts#WORKING_TIMES_UNLIKE_DAY_REASON` | PI-39 | 時間帯の合計が 1 日の分数と違う稼働日を持つ文書を開いた知らせ（`RS-89`） ⭐ `SingleHtmlShell` が読むために公開した（CR-921 で殻から移した） |
| `AgentApiEnablingState` | file only | type | `src/use-case/advance-screen-session/agent-api-values.ts#AgentApiEnablingState` | -- | type AgentApiEnablingState = \| { readonly kind: 'disabled' } \| { readonly kind: 'enabled' } export type AgentApiRelayLinkState = \| { readonly kind: 'unlinked... |
| `AgentApiRelayLinkState` | file only | type | `src/use-case/advance-screen-session/agent-api-values.ts#AgentApiRelayLinkState` | -- | type AgentApiRelayLinkState = \| { readonly kind: 'unlinked' } \| { readonly kind: 'opening'; readonly isAimedByDialog: AgentApiValuesStateCarried['isAimedByDi... |
| `AgentApiValues` | file only | interface | `src/use-case/advance-screen-session/agent-api-values.ts#AgentApiValues` | -- | interface AgentApiValues |
| `AgentApiValuesAxes` | file only | type | `src/use-case/advance-screen-session/agent-api-values.ts#AgentApiValuesAxes` | -- | type AgentApiValuesAxes = Omit<AgentApiValues, never> |
| `AgentApiValuesEffect` | file only | type | `src/use-case/advance-screen-session/agent-api-values.ts#AgentApiValuesEffect` | -- | type AgentApiValuesEffect = \| { readonly type: Exclude<AgentApiValuesEffectName, 'raiseNotification' \| 'startRelayRetryTimer'> } \| { readonly type: 'raiseNot... |
| `AgentApiValuesEffectName` | file only | type | `src/use-case/advance-screen-session/agent-api-values.ts#AgentApiValuesEffectName` | -- | type AgentApiValuesEffectName = \| 'storeAgentApiEnabling' \| 'raiseNotification' \| 'openRelaySocket' \| 'raiseRelayVersionQuestion' \| 'raisePageVersionQuestion... |
| `AgentApiValuesEvent` | file only | type | `src/use-case/advance-screen-session/agent-api-values.ts#AgentApiValuesEvent` | -- | type AgentApiValuesEvent = \| { readonly type: 'agentApiEntryPressed' } \| { readonly type: 'rememberedEnablingLoaded'; readonly isRememberedEnabled: AgentApiV... |
| `AgentApiValuesEventCarried` | file only | interface | `src/use-case/advance-screen-session/agent-api-values.ts#AgentApiValuesEventCarried` | -- | interface AgentApiValuesEventCarried |
| `AgentApiValuesGuardName` | file only | type | `src/use-case/advance-screen-session/agent-api-values.ts#AgentApiValuesGuardName` | -- | type AgentApiValuesGuardName = \| 'isRememberedEnabled' \| 'isRefusedByRelay' \| 'hasRetryLeft' \| 'isTryAimedByDialog' \| 'isRefusedForVersion' \| 'isRefusedForPa... |
| `AgentApiValuesKey` | file only | type | `src/use-case/advance-screen-session/agent-api-values.ts#AgentApiValuesKey` | -- | type AgentApiValuesKey = \| 'agentApi' \| 'agentApiEnablingStateMachine.disabled' \| 'agentApiEnablingStateMachine.enabled' \| 'agentApiRelayLinkStateMachine.unl... |
| `AgentApiValuesStateCarried` | file only | interface | `src/use-case/advance-screen-session/agent-api-values.ts#AgentApiValuesStateCarried` | -- | interface AgentApiValuesStateCarried |
| `emptyAgentApiValues` | file only | const | `src/use-case/advance-screen-session/agent-api-values.ts#emptyAgentApiValues` | -- | const emptyAgentApiValues: AgentApiValues = { ...AGENT_API_VALUES_INITIAL_AXES } |
| `stepAgentApiValues` | file only | function | `src/use-case/advance-screen-session/agent-api-values.ts#stepAgentApiValues` | -- | function stepAgentApiValues(values: AgentApiValues, event: AgentApiValuesEvent): AgentApiStep |
| `CreatedTaskNamingState` | file only | type | `src/use-case/advance-screen-session/field-entry-values.ts#CreatedTaskNamingState` | -- | type CreatedTaskNamingState = \| { readonly kind: 'idle' } \| { readonly kind: 'namingCreatedTask'; readonly createdTaskUid: FieldEntryValuesStateCarried['crea... |
| `emptyFieldEntryValues` | file only | const | `src/use-case/advance-screen-session/field-entry-values.ts#emptyFieldEntryValues` | -- | const emptyFieldEntryValues: FieldEntryValues = { ...FIELD_ENTRY_VALUES_INITIAL_AXES } |
| `FieldEditState` | file only | type | `src/use-case/advance-screen-session/field-entry-values.ts#FieldEditState` | -- | type FieldEditState = \| { readonly kind: 'idle' } \| { readonly kind: 'fieldFocusWanted'; readonly fieldRow: FieldEntryValuesStateCarried['fieldRow'] } \| { re... |
| `FieldEntryCreated` | file only | type | `src/use-case/advance-screen-session/field-entry-values.ts#FieldEntryCreated` | -- | type FieldEntryCreated = FieldEntryCreatedTask \| FieldEntryCreatedRow |
| `FieldEntryCreatedRow` | file only | interface | `src/use-case/advance-screen-session/field-entry-values.ts#FieldEntryCreatedRow` | -- | interface FieldEntryCreatedRow |
| `FieldEntryCreatedTask` | file only | interface | `src/use-case/advance-screen-session/field-entry-values.ts#FieldEntryCreatedTask` | -- | interface FieldEntryCreatedTask |
| `FieldEntryFieldRow` | file only | type | `src/use-case/advance-screen-session/field-entry-values.ts#FieldEntryFieldRow` | -- | type FieldEntryFieldRow = 'PR-1' \| 'AT-53' \| 'PR-16' \| 'PR-21' \| 'PR-22' \| 'U-27' |
| `FieldEntryValues` | file only | interface | `src/use-case/advance-screen-session/field-entry-values.ts#FieldEntryValues` | -- | interface FieldEntryValues |
| `FieldEntryValuesAxes` | file only | type | `src/use-case/advance-screen-session/field-entry-values.ts#FieldEntryValuesAxes` | -- | type FieldEntryValuesAxes = Omit<FieldEntryValues, never> |
| `FieldEntryValuesEffect` | file only | type | `src/use-case/advance-screen-session/field-entry-values.ts#FieldEntryValuesEffect` | -- | type FieldEntryValuesEffect = |
| `FieldEntryValuesEffectName` | file only | type | `src/use-case/advance-screen-session/field-entry-values.ts#FieldEntryValuesEffectName` | -- | type FieldEntryValuesEffectName = \| 'bringCreatedTaskGroupIntoSight' export type FieldEntryValuesGuardName = \| 'isCreatedTask' \| 'isEditedField' \| 'isNameFie... |
| `FieldEntryValuesEvent` | file only | type | `src/use-case/advance-screen-session/field-entry-values.ts#FieldEntryValuesEvent` | -- | type FieldEntryValuesEvent = \| { readonly type: 'fieldFocusAsked'; readonly fieldRow: FieldEntryValuesEventCarried['fieldRow'] } \| { readonly type: 'creation... |
| `FieldEntryValuesEventCarried` | file only | interface | `src/use-case/advance-screen-session/field-entry-values.ts#FieldEntryValuesEventCarried` | -- | interface FieldEntryValuesEventCarried |
| `FieldEntryValuesGuardName` | file only | type | `src/use-case/advance-screen-session/field-entry-values.ts#FieldEntryValuesGuardName` | -- | type FieldEntryValuesGuardName = \| 'isCreatedTask' \| 'isEditedField' \| 'isNameField' const createdTaskNamingStateMachine: { readonly initial: CreatedTaskNami... |
| `FieldEntryValuesKey` | file only | type | `src/use-case/advance-screen-session/field-entry-values.ts#FieldEntryValuesKey` | -- | type FieldEntryValuesKey = \| 'fieldEntry' \| 'createdTaskNamingStateMachine.idle' \| 'createdTaskNamingStateMachine.namingCreatedTask' \| 'createdTaskNamingStat... |
| `FieldEntryValuesStateCarried` | file only | interface | `src/use-case/advance-screen-session/field-entry-values.ts#FieldEntryValuesStateCarried` | -- | interface FieldEntryValuesStateCarried |
| `stepFieldEntryValues` | file only | function | `src/use-case/advance-screen-session/field-entry-values.ts#stepFieldEntryValues` | -- | function stepFieldEntryValues(values: FieldEntryValues, event: FieldEntryValuesEvent): FieldEntryStep |
| `ConfirmationState` | file only | type | `src/use-case/advance-screen-session/file-flow-values.ts#ConfirmationState` | -- | type ConfirmationState = \| { readonly kind: 'notAsked' } \| { readonly kind: 'questionAsked'; readonly question: FileFlowValuesStateCarried['question']; reado... |
| `emptyFileFlowValues` | file only | const | `src/use-case/advance-screen-session/file-flow-values.ts#emptyFileFlowValues` | -- | const emptyFileFlowValues: FileFlowValues = |
| `FileFlowExceptionDay` | file only | interface | `src/use-case/advance-screen-session/file-flow-values.ts#FileFlowExceptionDay` | -- | interface FileFlowExceptionDay |
| `FileFlowFixBundle` | file only | type | `src/use-case/advance-screen-session/file-flow-values.ts#FileFlowFixBundle` | -- | type FileFlowFixBundle = readonly { readonly key: string }[] |
| `FileFlowIncomingFile` | file only | interface | `src/use-case/advance-screen-session/file-flow-values.ts#FileFlowIncomingFile` | -- | interface FileFlowIncomingFile |
| `FileFlowMergeCandidate` | file only | interface | `src/use-case/advance-screen-session/file-flow-values.ts#FileFlowMergeCandidate` | -- | interface FileFlowMergeCandidate |
| `FileFlowMergeMapping` | file only | type | `src/use-case/advance-screen-session/file-flow-values.ts#FileFlowMergeMapping` | -- | type FileFlowMergeMapping = \| { readonly kind: 'allSame' } \| { readonly kind: 'allDifferent' } \| |
| `FileFlowOpenChoice` | file only | type | `src/use-case/advance-screen-session/file-flow-values.ts#FileFlowOpenChoice` | -- | type FileFlowOpenChoice = 'replace' \| 'merge' \| 'baseline' |
| `FileFlowOverLongText` | file only | interface | `src/use-case/advance-screen-session/file-flow-values.ts#FileFlowOverLongText` | -- | interface FileFlowOverLongText |
| `FileFlowRemovedParentReference` | file only | interface | `src/use-case/advance-screen-session/file-flow-values.ts#FileFlowRemovedParentReference` | -- | interface FileFlowRemovedParentReference |
| `FileFlowSkippedBaseline` | file only | type | `src/use-case/advance-screen-session/file-flow-values.ts#FileFlowSkippedBaseline` | -- | type FileFlowSkippedBaseline = SkippedBaseline |
| `FileFlowValues` | file only | interface | `src/use-case/advance-screen-session/file-flow-values.ts#FileFlowValues` | -- | interface FileFlowValues |
| `FileFlowValuesAxes` | file only | type | `src/use-case/advance-screen-session/file-flow-values.ts#FileFlowValuesAxes` | -- | type FileFlowValuesAxes = Omit<FileFlowValues, 'openedFileName' \| 'droppedTaskNames' \| 'skippedPredecessorLinks' \| 'removedParentReferences' \| 'skippedBaseli... |
| `FileFlowValuesEffect` | file only | type | `src/use-case/advance-screen-session/file-flow-values.ts#FileFlowValuesEffect` | -- | type FileFlowValuesEffect = |
| `FileFlowValuesEffectName` | file only | type | `src/use-case/advance-screen-session/file-flow-values.ts#FileFlowValuesEffectName` | -- | type FileFlowValuesEffectName = \| 'raiseFlowSurface' \| 'readDocumentFile' \| 'raiseNotification' \| 'writeDocumentFile' \| 'importIncomingDocument' \| 'discardIn... |
| `FileFlowValuesEvent` | file only | type | `src/use-case/advance-screen-session/file-flow-values.ts#FileFlowValuesEvent` | -- | type FileFlowValuesEvent = \| { readonly type: 'documentOpenAsked'; readonly openRoute: FileFlowValuesEventCarried['openRoute'] } \| { readonly type: 'agentDoc... |
| `FileFlowValuesEventCarried` | file only | interface | `src/use-case/advance-screen-session/file-flow-values.ts#FileFlowValuesEventCarried` | -- | interface FileFlowValuesEventCarried |
| `FileFlowValuesGuardName` | file only | type | `src/use-case/advance-screen-session/file-flow-values.ts#FileFlowValuesGuardName` | -- | type FileFlowValuesGuardName = \| 'hasAnythingToReport' \| 'isBackToSavedDocument' \| 'isAgentReopenRoute' \| 'isBaselineRoute' \| 'isDifferenceReviewSurface' \| '... |
| `FileFlowValuesKey` | file only | type | `src/use-case/advance-screen-session/file-flow-values.ts#FileFlowValuesKey` | -- | type FileFlowValuesKey = \| 'fileFlow' \| 'fileOperationStateMachine.idle' \| 'fileOperationStateMachine.readingDocumentFile' \| 'fileOperationStateMachine.await... |
| `FileFlowValuesStateCarried` | file only | interface | `src/use-case/advance-screen-session/file-flow-values.ts#FileFlowValuesStateCarried` | -- | interface FileFlowValuesStateCarried |
| `stepFileFlowValues` | file only | function | `src/use-case/advance-screen-session/file-flow-values.ts#stepFileFlowValues` | -- | function stepFileFlowValues(values: FileFlowValues, event: FileFlowValuesEvent): FileFlowStep |
| `UnsavedEditsState` | file only | type | `src/use-case/advance-screen-session/file-flow-values.ts#UnsavedEditsState` | -- | type UnsavedEditsState = \| { readonly kind: 'nothingUnsaved' } \| { readonly kind: 'editsUnsaved' } export interface FileFlowValues |
| `emptyGestureValues` | file only | const | `src/use-case/advance-screen-session/gesture-values.ts#emptyGestureValues` | -- | const emptyGestureValues: GestureValues = { ...GESTURE_VALUES_INITIAL_AXES } |
| `GesturePressRow` | file only | type | `src/use-case/advance-screen-session/gesture-values.ts#GesturePressRow` | -- | type GesturePressRow = 'PTD-7' \| 'PTD-1' \| 'PTD-2' \| 'PTD-3' \| 'PTD-4' \| 'PTD-4a' \| 'PTD-5' |
| `GestureValues` | file only | interface | `src/use-case/advance-screen-session/gesture-values.ts#GestureValues` | -- | interface GestureValues |
| `GestureValuesAxes` | file only | type | `src/use-case/advance-screen-session/gesture-values.ts#GestureValuesAxes` | -- | type GestureValuesAxes = Omit<GestureValues, never> |
| `GestureValuesEffect` | file only | type | `src/use-case/advance-screen-session/gesture-values.ts#GestureValuesEffect` | -- | type GestureValuesEffect = { readonly type: GestureValuesEffectName } |
| `GestureValuesEffectName` | file only | type | `src/use-case/advance-screen-session/gesture-values.ts#GestureValuesEffectName` | -- | type GestureValuesEffectName = \| 'startEntryRepeat' \| 'restorePaletteCorner' \| 'repeatHeldEntry' export type GestureValuesGuardName = \| 'isDocumentChangingPr... |
| `GestureValuesEvent` | file only | type | `src/use-case/advance-screen-session/gesture-values.ts#GestureValuesEvent` | -- | type GestureValuesEvent = \| { readonly type: 'pointerPressed'; readonly pressRow: GestureValuesEventCarried['pressRow']; readonly pressedOn: GestureValuesEve... |
| `GestureValuesEventCarried` | file only | interface | `src/use-case/advance-screen-session/gesture-values.ts#GestureValuesEventCarried` | -- | interface GestureValuesEventCarried |
| `GestureValuesGuardName` | file only | type | `src/use-case/advance-screen-session/gesture-values.ts#GestureValuesGuardName` | -- | type GestureValuesGuardName = \| 'isDocumentChangingPress' \| 'isHeldOnRepeatingEntry' \| 'isOnPaletteBand' \| 'isOnRepeatingEntry' \| 'isTaskGroupGrabStrip' cons... |
| `GestureValuesKey` | file only | type | `src/use-case/advance-screen-session/gesture-values.ts#GestureValuesKey` | -- | type GestureValuesKey = \| 'gesture' \| 'pointerPressStateMachine.notPressed' \| 'pointerPressStateMachine.changingDocument' \| 'pointerPressStateMachine.viewing... |
| `GestureValuesStateCarried` | file only | interface | `src/use-case/advance-screen-session/gesture-values.ts#GestureValuesStateCarried` | -- | interface GestureValuesStateCarried |
| `PointerPressState` | file only | type | `src/use-case/advance-screen-session/gesture-values.ts#PointerPressState` | -- | type PointerPressState = \| { readonly kind: 'notPressed' } \| { readonly kind: 'changingDocument'; readonly pressRow: GestureValuesStateCarried['pressRow']; r... |
| `stepGestureValues` | file only | function | `src/use-case/advance-screen-session/gesture-values.ts#stepGestureValues` | -- | function stepGestureValues(values: GestureValues, event: GestureValuesEvent): GestureStep |
| `TaskGroupGrabGrabbedState` | file only | type | `src/use-case/advance-screen-session/gesture-values.ts#TaskGroupGrabGrabbedState` | -- | type TaskGroupGrabGrabbedState = \| { readonly kind: 'grabPressed' } \| { readonly kind: 'carrying' } export type PointerPressState = \| { readonly kind: 'notPr... |
| `TaskGroupGrabState` | file only | type | `src/use-case/advance-screen-session/gesture-values.ts#TaskGroupGrabState` | -- | type TaskGroupGrabState = \| { readonly kind: 'notGrabbed' } \| { readonly kind: 'grabbed'; readonly child: TaskGroupGrabGrabbedState } export interface Gestur... |
| `emptyInteractionRecordValues` | file only | const | `src/use-case/advance-screen-session/interaction-record-values.ts#emptyInteractionRecordValues` | -- | const emptyInteractionRecordValues: InteractionRecordValues = { ...INTERACTION_RECORD_VALUES_INITIAL_AXES } |
| `InteractionRecordingState` | file only | type | `src/use-case/advance-screen-session/interaction-record-values.ts#InteractionRecordingState` | -- | type InteractionRecordingState = \| { readonly kind: 'notRecording' } \| { readonly kind: 'recordingInteractions' } export interface InteractionRecordValues |
| `InteractionRecordValues` | file only | interface | `src/use-case/advance-screen-session/interaction-record-values.ts#InteractionRecordValues` | -- | interface InteractionRecordValues |
| `InteractionRecordValuesAxes` | file only | type | `src/use-case/advance-screen-session/interaction-record-values.ts#InteractionRecordValuesAxes` | -- | type InteractionRecordValuesAxes = Omit<InteractionRecordValues, never> |
| `InteractionRecordValuesEffect` | file only | type | `src/use-case/advance-screen-session/interaction-record-values.ts#InteractionRecordValuesEffect` | -- | type InteractionRecordValuesEffect = \| { readonly type: Exclude<InteractionRecordValuesEffectName, 'raiseNotification'> } \| { readonly type: 'raiseNotificati... |
| `InteractionRecordValuesEffectName` | file only | type | `src/use-case/advance-screen-session/interaction-record-values.ts#InteractionRecordValuesEffectName` | -- | type InteractionRecordValuesEffectName = \| 'beginInteractionRecord' \| 'handInteractionRecordToClipboard' \| 'raiseNotification' const interactionRecordingStat... |
| `InteractionRecordValuesEvent` | file only | type | `src/use-case/advance-screen-session/interaction-record-values.ts#InteractionRecordValuesEvent` | -- | type InteractionRecordValuesEvent = \| { readonly type: 'interactionRecordToggled' } \| { readonly type: 'interactionRecordHandOutFailed' } export type Interac... |
| `InteractionRecordValuesKey` | file only | type | `src/use-case/advance-screen-session/interaction-record-values.ts#InteractionRecordValuesKey` | -- | type InteractionRecordValuesKey = \| 'interactionRecord' \| 'interactionRecordingStateMachine.notRecording' \| 'interactionRecordingStateMachine.recordingIntera... |
| `stepInteractionRecordValues` | file only | function | `src/use-case/advance-screen-session/interaction-record-values.ts#stepInteractionRecordValues` | -- | function stepInteractionRecordValues( values: InteractionRecordValues, event: InteractionRecordValuesEvent, ): InteractionRecordStep |
| `ChangeDeliveryState` | file only | type | `src/use-case/advance-screen-session/notification-values.ts#ChangeDeliveryState` | -- | type ChangeDeliveryState = \| { readonly kind: 'idle' } \| { readonly kind: 'delivering' } export interface NotificationValues |
| `emptyNotificationValues` | file only | const | `src/use-case/advance-screen-session/notification-values.ts#emptyNotificationValues` | -- | const emptyNotificationValues: NotificationValues = { ...NOTIFICATION_VALUES_INITIAL_AXES } |
| `InvariantRow` | file only | type | `src/use-case/advance-screen-session/notification-values.ts#InvariantRow` | -- | type InvariantRow = \| 'IV-1' \| 'IV-2' \| 'IV-3' \| 'IV-4' \| 'IV-5' \| 'IV-6' \| 'IV-23' \| 'IV-7' \| 'IV-17' \| 'IV-9' \| 'IV-10' |
| `NotificationDisplayState` | file only | type | `src/use-case/advance-screen-session/notification-values.ts#NotificationDisplayState` | -- | type NotificationDisplayState = \| { readonly kind: 'hidden' } \| { readonly kind: 'shown'; readonly standing: NotificationValuesStateCarried['standing'] } exp... |
| `NotificationManner` | file only | type | `src/use-case/advance-screen-session/notification-values.ts#NotificationManner` | -- | type NotificationManner = \| 'NT-1' \| 'NT-3' \| 'NT-3a' \| 'NT-4' \| 'NT-5' \| 'NT-6' // Spec: T-233, T-037 export const NOTIFICATION_MANNER_OF_REASON: Readonly<R... |
| `NotificationValues` | file only | interface | `src/use-case/advance-screen-session/notification-values.ts#NotificationValues` | -- | interface NotificationValues |
| `NotificationValuesAxes` | file only | type | `src/use-case/advance-screen-session/notification-values.ts#NotificationValuesAxes` | -- | type NotificationValuesAxes = Omit<NotificationValues, never> |
| `NotificationValuesEffect` | file only | type | `src/use-case/advance-screen-session/notification-values.ts#NotificationValuesEffect` | -- | type NotificationValuesEffect = |
| `NotificationValuesEffectName` | file only | type | `src/use-case/advance-screen-session/notification-values.ts#NotificationValuesEffectName` | -- | type NotificationValuesEffectName = \| 'raiseNotification' export type NotificationValuesGuardName = \| 'hasSilentWatcher' \| 'isHiddenReason' \| 'isLeavingNone'... |
| `NotificationValuesEvent` | file only | type | `src/use-case/advance-screen-session/notification-values.ts#NotificationValuesEvent` | -- | type NotificationValuesEvent = \| { readonly type: 'notificationRaised'; readonly reason: NotificationValuesEventCarried['reason']; readonly affectedCount: No... |
| `NotificationValuesEventCarried` | file only | interface | `src/use-case/advance-screen-session/notification-values.ts#NotificationValuesEventCarried` | -- | interface NotificationValuesEventCarried |
| `NotificationValuesGuardName` | file only | type | `src/use-case/advance-screen-session/notification-values.ts#NotificationValuesGuardName` | -- | type NotificationValuesGuardName = \| 'hasSilentWatcher' \| 'isHiddenReason' \| 'isLeavingNone' \| 'isLeavingSome' \| 'isOnlyOneStanding' \| 'isSameReasonStanding'... |
| `NotificationValuesKey` | file only | type | `src/use-case/advance-screen-session/notification-values.ts#NotificationValuesKey` | -- | type NotificationValuesKey = \| 'notifications' \| 'notificationDisplayStateMachine.hidden' \| 'notificationDisplayStateMachine.shown' \| 'changeDeliveryStateMac... |
| `NotificationValuesStateCarried` | file only | interface | `src/use-case/advance-screen-session/notification-values.ts#NotificationValuesStateCarried` | -- | interface NotificationValuesStateCarried |
| `QuestionRow` | file only | type | `src/use-case/advance-screen-session/notification-values.ts#QuestionRow` | -- | type QuestionRow = \| 'QN-1' \| 'QN-2' \| 'QN-3' \| 'QN-4' \| 'QN-5' \| 'QN-9' \| 'QN-10' \| 'QN-11' \| 'QN-12' \| 'QN-14' \| 'QN-15' |
| `ReasonRow` | file only | type | `src/use-case/advance-screen-session/notification-values.ts#ReasonRow` | -- | type ReasonRow = \| 'RS-1' \| 'RS-2' \| 'RS-3' \| 'RS-4' \| 'RS-5' \| 'RS-6' \| 'RS-7' \| 'RS-8' \| 'RS-9' \| 'RS-10' \| 'RS-11' |
| `stepNotificationValues` | file only | function | `src/use-case/advance-screen-session/notification-values.ts#stepNotificationValues` | -- | function stepNotificationValues(values: NotificationValues, event: NotificationValuesEvent): NotificationStep |
| `ScheduleFilterLetGo` | file only | type | `src/use-case/advance-screen-session/schedule-filter.ts#ScheduleFilterLetGo` | -- | type ScheduleFilterLetGo = (view: TableView) => TableView \| null |
| `armEntryShapeChecked` | file only | function | `src/use-case/advance-screen-session/screen-arming-and-cursors.ts#armEntryShapeChecked` | -- | function armEntryShapeChecked(event: ScreenValuesEvent): ScreenValuesEvent |
| `SCREEN_ARMING_AND_CURSORS_TABLE_EVENTS` | file only | const | `src/use-case/advance-screen-session/screen-arming-and-cursors.ts#SCREEN_ARMING_AND_CURSORS_TABLE_EVENTS` | -- | const SCREEN_ARMING_AND_CURSORS_TABLE_EVENTS = [ |
| `screenArmingAndCursorsPartsOf` | file only | function | `src/use-case/advance-screen-session/screen-arming-and-cursors.ts#screenArmingAndCursorsPartsOf` | -- | function screenArmingAndCursorsPartsOf(_tools: ScreenFileTools): TablePartsFor<ScreenValuesTableParts, ScreenArmingAndCursorsTableEvent> |
| `ScreenArmingAndCursorsTableEvent` | file only | type | `src/use-case/advance-screen-session/screen-arming-and-cursors.ts#ScreenArmingAndCursorsTableEvent` | -- | type ScreenArmingAndCursorsTableEvent = EventOf<(typeof SCREEN_ARMING_AND_CURSORS_TABLE_EVENTS)[number]> |
| `SCREEN_DISPLAY_TABLE_EVENTS` | file only | const | `src/use-case/advance-screen-session/screen-display.ts#SCREEN_DISPLAY_TABLE_EVENTS` | -- | const SCREEN_DISPLAY_TABLE_EVENTS = [ |
| `screenDisplayPartsOf` | file only | function | `src/use-case/advance-screen-session/screen-display.ts#screenDisplayPartsOf` | -- | function screenDisplayPartsOf(_tools: ScreenFileTools): TablePartsFor<ScreenValuesTableParts, ScreenDisplayTableEvent> |
| `ScreenDisplayTableEvent` | file only | type | `src/use-case/advance-screen-session/screen-display.ts#ScreenDisplayTableEvent` | -- | type ScreenDisplayTableEvent = EventOf<(typeof SCREEN_DISPLAY_TABLE_EVENTS)[number]> |
| `SCREEN_DRAFTS_TABLE_EVENTS` | file only | const | `src/use-case/advance-screen-session/screen-drafts.ts#SCREEN_DRAFTS_TABLE_EVENTS` | -- | const SCREEN_DRAFTS_TABLE_EVENTS = [ |
| `screenDraftsPartsOf` | file only | function | `src/use-case/advance-screen-session/screen-drafts.ts#screenDraftsPartsOf` | -- | function screenDraftsPartsOf(_tools: ScreenFileTools): TablePartsFor<ScreenValuesTableParts, ScreenDraftsTableEvent> |
| `ScreenDraftsTableEvent` | file only | type | `src/use-case/advance-screen-session/screen-drafts.ts#ScreenDraftsTableEvent` | -- | type ScreenDraftsTableEvent = EventOf<(typeof SCREEN_DRAFTS_TABLE_EVENTS)[number]> |
| `SCREEN_SURFACES_TABLE_EVENTS` | file only | const | `src/use-case/advance-screen-session/screen-surfaces.ts#SCREEN_SURFACES_TABLE_EVENTS` | -- | const SCREEN_SURFACES_TABLE_EVENTS = [ |
| `screenSurfacesPartsOf` | file only | function | `src/use-case/advance-screen-session/screen-surfaces.ts#screenSurfacesPartsOf` | -- | function screenSurfacesPartsOf(tools: ScreenFileTools): TablePartsFor<ScreenValuesTableParts, ScreenSurfacesTableEvent> |
| `ScreenSurfacesTableEvent` | file only | type | `src/use-case/advance-screen-session/screen-surfaces.ts#ScreenSurfacesTableEvent` | -- | type ScreenSurfacesTableEvent = EventOf<(typeof SCREEN_SURFACES_TABLE_EVENTS)[number]> |
| `ArmModeState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#ArmModeState` | -- | type ArmModeState = \| { readonly kind: 'notArmed' } \| { readonly kind: 'armed'; readonly child: ArmModeArmedState } export type PaletteDisplayState = \| { rea... |
| `CalendarDraftState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#CalendarDraftState` | -- | type CalendarDraftState = \| { readonly kind: 'untouched' } \| { readonly kind: 'drafted'; readonly calendarDraft: ScreenValuesStateCarried['calendarDraft'] } ... |
| `DelayDiagnosisDisplayState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#DelayDiagnosisDisplayState` | -- | type DelayDiagnosisDisplayState = \| { readonly kind: 'hidden' } \| { readonly kind: 'shown' } export type DelayDiagnosisReportWindowDisplayState = \| { readonl... |
| `DelayDiagnosisReportWindowDisplayShownState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#DelayDiagnosisReportWindowDisplayShownState` | -- | type DelayDiagnosisReportWindowDisplayShownState = \| { readonly kind: 'normal' } \| { readonly kind: 'minimized' } \| { readonly kind: 'maximized' } export typ... |
| `DelayDiagnosisReportWindowDisplayState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#DelayDiagnosisReportWindowDisplayState` | -- | type DelayDiagnosisReportWindowDisplayState = \| { readonly kind: 'hidden' } \| { readonly kind: 'shown'; readonly child: DelayDiagnosisReportWindowDisplayShow... |
| `DialogDisplayState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#DialogDisplayState` | -- | type DialogDisplayState = \| { readonly kind: 'closed' } \| { readonly kind: 'open'; readonly surfaceName: ScreenValuesStateCarried['surfaceName'] } export typ... |
| `DropCueDisplayState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#DropCueDisplayState` | -- | type DropCueDisplayState = \| { readonly kind: 'hidden' } \| { readonly kind: 'shown' } export type ScheduleDataTimeZoneDraftState = \| { readonly kind: 'untouc... |
| `DualCursorModeOnState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#DualCursorModeOnState` | -- | type DualCursorModeOnState = \| { readonly kind: 'placingCursorA' } \| { readonly kind: 'placingCursorB' } export type SearchWindowDisplayShownState = \| { read... |
| `DualCursorModeState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#DualCursorModeState` | -- | type DualCursorModeState = \| { readonly kind: 'off' } \| { readonly kind: 'on'; readonly dualCursor: ScreenValuesStateCarried['dualCursor']; readonly child: D... |
| `emptyScreenValues` | file only | const | `src/use-case/advance-screen-session/screen-values.ts#emptyScreenValues` | -- | const emptyScreenValues: ScreenValues = |
| `EventOf` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#EventOf` | -- | type EventOf<T extends ScreenValuesEvent['type']> = Extract<ScreenValuesEvent, { readonly type: T }> |
| `FullScreenModeState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#FullScreenModeState` | -- | type FullScreenModeState = \| { readonly kind: 'normal' } \| { readonly kind: 'full' } export type DialogDisplayState = \| { readonly kind: 'closed' } \| { reado... |
| `HelpDisplayShownState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#HelpDisplayShownState` | -- | type HelpDisplayShownState = \| { readonly kind: 'normal' } \| { readonly kind: 'minimized' } \| { readonly kind: 'maximized' } export type DelayDiagnosisReport... |
| `HelpDisplayState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#HelpDisplayState` | -- | type HelpDisplayState = \| { readonly kind: 'hidden' } \| { readonly kind: 'shown'; readonly child: HelpDisplayShownState } export type LandingMarkDisplayState... |
| `HolidaySettingsWindowDisplayShownState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#HolidaySettingsWindowDisplayShownState` | -- | type HolidaySettingsWindowDisplayShownState = \| { readonly kind: 'normal' } \| { readonly kind: 'minimized' } \| { readonly kind: 'maximized' } export type Arm... |
| `HolidaySettingsWindowDisplayState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#HolidaySettingsWindowDisplayState` | -- | type HolidaySettingsWindowDisplayState = \| { readonly kind: 'hidden' } \| { readonly kind: 'shown'; readonly child: HolidaySettingsWindowDisplayShownState } e... |
| `LandingMarkDisplayState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#LandingMarkDisplayState` | -- | type LandingMarkDisplayState = \| { readonly kind: 'hidden' } \| { readonly kind: 'shown'; readonly landedBy: ScreenValuesStateCarried['landedBy']; readonly la... |
| `MilestoneListDisplayState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#MilestoneListDisplayState` | -- | type MilestoneListDisplayState = \| { readonly kind: 'closed' } \| { readonly kind: 'open' } export type FullScreenModeState = \| { readonly kind: 'normal' } \| ... |
| `PaletteDisplayShownState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#PaletteDisplayShownState` | -- | type PaletteDisplayShownState = \| { readonly kind: 'expanded' } \| { readonly kind: 'minimized' } export type DualCursorModeOnState = \| { readonly kind: 'plac... |
| `PaletteDisplayState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#PaletteDisplayState` | -- | type PaletteDisplayState = \| { readonly kind: 'shown'; readonly child: PaletteDisplayShownState } \| { readonly kind: 'hidden' } export type MilestoneListDisp... |
| `ParentTaskLinksDisplayState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#ParentTaskLinksDisplayState` | -- | type ParentTaskLinksDisplayState = \| { readonly kind: 'hidden' } \| { readonly kind: 'shown' } export interface ScreenValues |
| `PropertiesPanelContentState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#PropertiesPanelContentState` | -- | type PropertiesPanelContentState = \| { readonly kind: 'hidden' } \| { readonly kind: 'selectionDisplayed'; readonly subject: ScreenValuesStateCarried['subject... |
| `ResourceListWindowDisplayShownState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#ResourceListWindowDisplayShownState` | -- | type ResourceListWindowDisplayShownState = \| { readonly kind: 'normal' } \| { readonly kind: 'minimized' } \| { readonly kind: 'maximized' } export type Holida... |
| `ResourceListWindowDisplayState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#ResourceListWindowDisplayState` | -- | type ResourceListWindowDisplayState = \| { readonly kind: 'hidden' } \| { readonly kind: 'shown'; readonly child: ResourceListWindowDisplayShownState } export ... |
| `ScaleMessageDisplayState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#ScaleMessageDisplayState` | -- | type ScaleMessageDisplayState = \| { readonly kind: 'hidden' } \| { readonly kind: 'shown'; readonly percent: ScreenValuesStateCarried['percent']; readonly end... |
| `ScheduleDataTimeZoneDraftState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#ScheduleDataTimeZoneDraftState` | -- | type ScheduleDataTimeZoneDraftState = \| { readonly kind: 'untouched' } \| { readonly kind: 'drafted'; readonly chosenRegion: ScreenValuesStateCarried['chosenR... |
| `ScreenFileTools` | file only | interface | `src/use-case/advance-screen-session/screen-values.ts#ScreenFileTools` | -- | interface ScreenFileTools |
| `ScreenStep` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#ScreenStep` | -- | type ScreenStep = Step<ScreenValues, ScreenValuesEffect> |
| `ScreenValuesAxes` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#ScreenValuesAxes` | -- | type ScreenValuesAxes = Omit<ScreenValues, 'screenLanguage' \| 'helpLanguage' \| 'rememberedActuals' \| 'themePreference' \| 'guideCursorMode' \| 'propertiesPanel... |
| `ScreenValuesEffect` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#ScreenValuesEffect` | -- | type ScreenValuesEffect = |
| `ScreenValuesEffectName` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#ScreenValuesEffectName` | -- | type ScreenValuesEffectName = \| 'storeScreenLanguage' \| 'writeHelpLanguage' \| 'writeProgressStep' \| 'storeThemePreference' \| 'storeGuideCursorMode' \| 'storeP... |
| `ScreenValuesEventCarried` | file only | interface | `src/use-case/advance-screen-session/screen-values.ts#ScreenValuesEventCarried` | -- | interface ScreenValuesEventCarried |
| `ScreenValuesGuardName` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#ScreenValuesGuardName` | -- | type ScreenValuesGuardName = \| 'hasCalendarDraftRefusal' \| 'hasChoice' \| 'hasDaysToPlace' \| 'hasSurfaceOrConfirmation' \| 'hasUnsettledEntry' \| 'isAnotherSurf... |
| `ScreenValuesKey` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#ScreenValuesKey` | -- | type ScreenValuesKey = \| 'screen' \| 'armModeStateMachine.notArmed' \| 'armModeStateMachine.armed' \| 'armModeStateMachine.armed.taskShapeArmed' \| 'armModeState... |
| `ScreenValuesStateCarried` | file only | interface | `src/use-case/advance-screen-session/screen-values.ts#ScreenValuesStateCarried` | -- | interface ScreenValuesStateCarried |
| `ScreenValuesTableParts` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#ScreenValuesTableParts` | -- | type ScreenValuesTableParts = |
| `SearchFilters` | file only | interface | `src/use-case/advance-screen-session/screen-values.ts#SearchFilters` | -- | interface SearchFilters |
| `SearchWindowDisplayShownState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#SearchWindowDisplayShownState` | -- | type SearchWindowDisplayShownState = \| { readonly kind: 'normal' } \| { readonly kind: 'minimized' } \| { readonly kind: 'maximized' } export type HelpDisplayS... |
| `SearchWindowDisplayState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#SearchWindowDisplayState` | -- | type SearchWindowDisplayState = \| { readonly kind: 'hidden' } \| { readonly kind: 'shown'; readonly child: SearchWindowDisplayShownState } export type HelpDis... |
| `stepScreenValues` | file only | function | `src/use-case/advance-screen-session/screen-values.ts#stepScreenValues` | -- | function stepScreenValues(values: ScreenValues, event: ScreenValuesEvent): ScreenStep |
| `TimeShiftDraftState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#TimeShiftDraftState` | -- | type TimeShiftDraftState = \| { readonly kind: 'empty' } \| { readonly kind: 'amountHeld'; readonly shiftMinutes: ScreenValuesStateCarried['shiftMinutes'] } ex... |
| `ToggleableWindowKey` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#ToggleableWindowKey` | -- | type ToggleableWindowKey = \| 'currentSearchWindowDisplayState' \| 'currentHelpDisplayState' \| 'currentDelayDiagnosisReportWindowDisplayState' \| 'currentResour... |
| `TooltipDisplayState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#TooltipDisplayState` | -- | type TooltipDisplayState = \| { readonly kind: 'allowed' } \| { readonly kind: 'dismissed' } export type SearchWindowDisplayState = \| { readonly kind: 'hidden'... |
| `WatermarkDisplayState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#WatermarkDisplayState` | -- | type WatermarkDisplayState = \| { readonly kind: 'shown' } \| { readonly kind: 'hidden' } export type PropertiesPanelContentState = \| { readonly kind: 'hidden'... |
| `WholeScheduleShiftDraftState` | file only | type | `src/use-case/advance-screen-session/screen-values.ts#WholeScheduleShiftDraftState` | -- | type WholeScheduleShiftDraftState = \| { readonly kind: 'empty' } \| { readonly kind: 'dateHeld'; readonly newStartDate: ScreenValuesStateCarried['newStartDate... |
| `SCREEN_WINDOWS_TABLE_EVENTS` | file only | const | `src/use-case/advance-screen-session/screen-windows.ts#SCREEN_WINDOWS_TABLE_EVENTS` | -- | const SCREEN_WINDOWS_TABLE_EVENTS = [ |
| `screenWindowsPartsOf` | file only | function | `src/use-case/advance-screen-session/screen-windows.ts#screenWindowsPartsOf` | -- | function screenWindowsPartsOf(_tools: ScreenFileTools): TablePartsFor<ScreenValuesTableParts, ScreenWindowsTableEvent> |
| `ScreenWindowsTableEvent` | file only | type | `src/use-case/advance-screen-session/screen-windows.ts#ScreenWindowsTableEvent` | -- | type ScreenWindowsTableEvent = EventOf<(typeof SCREEN_WINDOWS_TABLE_EVENTS)[number]> |
| `emptySelectionValues` | file only | const | `src/use-case/advance-screen-session/selection-values.ts#emptySelectionValues` | -- | const emptySelectionValues: SelectionValues = |
| `SelectionCopied` | file only | type | `src/use-case/advance-screen-session/selection-values.ts#SelectionCopied` | -- | type SelectionCopied = SelectionCopiedTask \| SelectionCopiedTaskGroup |
| `SelectionCopiedTask` | file only | interface | `src/use-case/advance-screen-session/selection-values.ts#SelectionCopiedTask` | -- | interface SelectionCopiedTask |
| `SelectionCopiedTaskGroup` | file only | interface | `src/use-case/advance-screen-session/selection-values.ts#SelectionCopiedTaskGroup` | -- | interface SelectionCopiedTaskGroup |
| `SelectionState` | file only | type | `src/use-case/advance-screen-session/selection-values.ts#SelectionState` | -- | type SelectionState = \| { readonly kind: 'nothingSelected' } \| { readonly kind: 'objectsSelected'; readonly selectedObjects: SelectionValuesStateCarried['sel... |
| `SelectionValues` | file only | interface | `src/use-case/advance-screen-session/selection-values.ts#SelectionValues` | -- | interface SelectionValues |
| `SelectionValuesAxes` | file only | type | `src/use-case/advance-screen-session/selection-values.ts#SelectionValuesAxes` | -- | type SelectionValuesAxes = Omit<SelectionValues, 'chosenTaskGroups' \| 'chosenResources' \| 'copiedForPaste'> |
| `SelectionValuesEffect` | file only | type | `src/use-case/advance-screen-session/selection-values.ts#SelectionValuesEffect` | -- | type SelectionValuesEffect = never |
| `SelectionValuesEffectName` | file only | type | `src/use-case/advance-screen-session/selection-values.ts#SelectionValuesEffectName` | -- | type SelectionValuesEffectName = never |
| `SelectionValuesEvent` | file only | type | `src/use-case/advance-screen-session/selection-values.ts#SelectionValuesEvent` | -- | type SelectionValuesEvent = \| { readonly type: 'objectsPicked'; readonly pickedObjects: SelectionValuesEventCarried['pickedObjects'] } \| { readonly type: 'em... |
| `SelectionValuesEventCarried` | file only | interface | `src/use-case/advance-screen-session/selection-values.ts#SelectionValuesEventCarried` | -- | interface SelectionValuesEventCarried |
| `SelectionValuesGuardName` | file only | type | `src/use-case/advance-screen-session/selection-values.ts#SelectionValuesGuardName` | -- | type SelectionValuesGuardName = \| 'hasPickedObjects' \| 'hasRemainingObjects' \| 'isRungSelection' \| 'hasChosenTaskGroups' const selectionStateMachine: { reado... |
| `SelectionValuesKey` | file only | type | `src/use-case/advance-screen-session/selection-values.ts#SelectionValuesKey` | -- | type SelectionValuesKey = \| 'selection' \| 'selectionStateMachine.nothingSelected' \| 'selectionStateMachine.objectsSelected' export type SelectionState = \| { ... |
| `SelectionValuesStateCarried` | file only | interface | `src/use-case/advance-screen-session/selection-values.ts#SelectionValuesStateCarried` | -- | interface SelectionValuesStateCarried |
| `stepSelectionValues` | file only | function | `src/use-case/advance-screen-session/selection-values.ts#stepSelectionValues` | -- | function stepSelectionValues(values: SelectionValues, event: SelectionValuesEvent): SelectionStep |
| `NO_TABLE_PARTS` | file only | const | `src/use-case/advance-screen-session/text-entry-surfaces.ts#NO_TABLE_PARTS` | -- | const NO_TABLE_PARTS = { carried: {}, effects: {}, root: {} } as const |
| `SURFACE_OPENED_BY` | file only | const | `src/use-case/advance-screen-session/text-entry-surfaces.ts#SURFACE_OPENED_BY` | -- | const SURFACE_OPENED_BY: { readonly [T in ScreenValuesEvent['type']]?: string } = |
| `TEXT_ENTRY_EVENT_TYPES` | file only | const | `src/use-case/advance-screen-session/text-entry-surfaces.ts#TEXT_ENTRY_EVENT_TYPES` | -- | const TEXT_ENTRY_EVENT_TYPES = [ |

## McpToolTranslator (PI-40, `src/adapter/mcp-tool-translator/mcp-tool-translator.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `admissionMemoryAfter` | entry | function | `src/adapter/mcp-tool-translator/relay-page-admission.ts#admissionMemoryAfter` | PI-40 | 受けるかの判じの後に取次が覚える値（更新の勧めと、版で断った理由）を返す。 |
| `admittedParamsOf` | entry | function | `src/adapter/mcp-tool-translator/relay-page-admission.ts#admittedParamsOf` | PI-40 | 受けたページへ送る `relayPageAdmitted` の引数を組む —— 取次の `Agent API` の版と組み立ての時刻、更新の勧めの 2 つ、客の名（表 T-035 の `AG-12` の ⑦、`_assets/design-mcp-relay.md` の 3.2） |
| `allowedFoldersFileHeader` | entry | function | `src/adapter/mcp-tool-translator/mcp-protocol-answers.ts#allowedFoldersFileHeader` | PI-40 | 許したフォルダの一覧のファイルの先頭に書く、日本語と英語の説明の 2 行（表 T-773 の `IMPS-2284`） |
| `backupNotRestoredMessage` | entry | function | `src/adapter/mcp-tool-translator/mcp-tool-translator.ts#backupNotRestoredMessage` | PI-40 | 取次が上書きに失敗し、`<名>-auto-bak.<拡張子>` を元の名へ戻すことにも失敗したときの断りの文。 |
| `browserNotOpenedResult` | entry | function | `src/adapter/mcp-tool-translator/mcp-tool-translator.ts#browserNotOpenedResult` | PI-40 | 取次が既定のブラウザーを起動できなかったときの答え。 |
| `clientAbilitiesOf` | entry | function | `src/adapter/mcp-tool-translator/mcp-protocol-answers.ts#clientAbilitiesOf` | PI-40 | MCP の `initialize` の `capabilities` から、客が `roots/list` に答えられるかと、フォームの問いを人に見せられるかを読む（表 T-773 の `IMPS-2280`・`IMPS-2282`・`IMPS-2286`） |
| `clientNameOf` | entry | function | `src/adapter/mcp-tool-translator/mcp-protocol-answers.ts#clientNameOf` | PI-40 | `initialize` の `clientInfo.name` から、ページが書き手の名に使う客の名を読む。 |
| `connectionStatusOf` | entry | function | `src/adapter/mcp-tool-translator/relay-page-admission.ts#connectionStatusOf` | PI-40 | `readPageUrl` と `openPageInBrowser` の答え（表 T-400 の `AV-23`・`AV-24`）のうち、繋がりの状態の欄を組む（表 T-107 の `AM-36`・`AM-37`） |
| `filledText` | entry | function | `src/adapter/mcp-tool-translator/mcp-tool-translator.ts#filledText` | -- | function filledText(text: string, slots: Readonly<Record<string, string>>): string |
| `FIRST_ADMISSION_MEMORY` | entry | const | `src/adapter/mcp-tool-translator/relay-page-admission.ts#FIRST_ADMISSION_MEMORY` | PI-40 | 取次が起動したときに覚える値 —— 更新の勧めは無く、版で断った理由も無い |
| `initializeResultOf` | entry | function | `src/adapter/mcp-tool-translator/mcp-protocol-answers.ts#initializeResultOf` | PI-40 | MCP の `initialize` の答えの `result` を組む —— 客が求めたプロトコルの版（無ければ既定の版）、道具と資源の能力、取次の名と版、案内（表 T-035 の `AG-12` の ⑧）（`_assets/design-mcp-relay.md` の 3.1） |
| `INTERNAL_ERROR` | entry | const | `src/adapter/mcp-tool-translator/mcp-protocol-answers.ts#INTERNAL_ERROR` | PI-40 | JSON-RPC の誤りの番号 -32603（中の誤り）（`_assets/design-mcp-relay.md` の 3.1） |
| `INVALID_PARAMS` | entry | const | `src/adapter/mcp-tool-translator/mcp-protocol-answers.ts#INVALID_PARAMS` | PI-40 | JSON-RPC の誤りの番号 -32602（引数の誤り）（`_assets/design-mcp-relay.md` の 3.1） |
| `isPlainRecord` | entry | function | `src/adapter/mcp-tool-translator/relay-page-admission.ts#isPlainRecord` | PI-40 | `JSON.parse` が返した値が、配列でない JSON のオブジェクトかを判じる |
| `isTakenOrigin` | entry | function | `src/adapter/mcp-tool-translator/relay-page-admission.ts#isTakenOrigin` | PI-40 | WebSocket の昇格の求めの origin が、取次が受ける 3 つ（取次の origin・`https://goodrelax.github.io`・`null`）のどれかかを判じる（表 T-035 の `AG-12` の ⑦、`_assets/design-mcp-relay.md` の 3.2） |
| `mcpInstructions` | entry | function | `src/adapter/mcp-tool-translator/mcp-tool-translator.ts#mcpInstructions` | PI-40 | MCP の初期化の答えに載せる案内（表 T-035 の `AG-12` の ⑧）。 |
| `McpTool` | entry | interface | `src/adapter/mcp-tool-translator/mcp-tool-translator.ts#McpTool` | -- | interface McpTool |
| `mcpToolList` | entry | function | `src/adapter/mcp-tool-translator/mcp-tool-translator.ts#mcpToolList` | PI-40 | MCP の道具の一覧。 |
| `McpToolResult` | entry | interface | `src/adapter/mcp-tool-translator/mcp-tool-translator.ts#McpToolResult` | -- | interface McpToolResult |
| `mcpToolResultOf` | entry | function | `src/adapter/mcp-tool-translator/mcp-tool-translator.ts#mcpToolResultOf` | PI-40 | ページの答えを MCP の道具の答えに写す。 |
| `pageAdmissionOf` | entry | function | `src/adapter/mcp-tool-translator/relay-page-admission.ts#pageAdmissionOf` | PI-40 | ページを受けるかを判じる —— 鍵が合ったか（`McpRelayServer` が照らして渡す）を先に、鍵が合ったときだけ `Agent API` の版の両向きの照らし（表 T-107 の `AM-1`、CR-905）を後に見て、受ける・鍵の違い・版の違いのどれかを返す（表 T-035 の `AG-12` の ⑦... |
| `pageNotConnectedResult` | entry | function | `src/adapter/mcp-tool-translator/mcp-tool-translator.ts#pageNotConnectedResult` | PI-40 | ページが繋がっていないときの答え。 |
| `pageReconnectedNote` | entry | function | `src/adapter/mcp-tool-translator/mcp-tool-translator.ts#pageReconnectedNote` | PI-40 | 取次が同じ起動のあいだにページを受け入れ直した後、次の道具の答えに 1 度だけ添える英語の注（表 T-035 の `AG-12` の ②、CR-916）。 |
| `parsedJsonOf` | entry | function | `src/adapter/mcp-tool-translator/relay-page-admission.ts#parsedJsonOf` | PI-40 | 文を JSON として読む。 |
| `presentedKeyOf` | entry | function | `src/adapter/mcp-tool-translator/relay-page-admission.ts#presentedKeyOf` | PI-40 | ページの最初の文 `relayKeyPresented` から、鍵とページの `Agent API` の版の 3 つとページの組み立ての時刻を読む。 |
| `questionNotShownResult` | entry | function | `src/adapter/mcp-tool-translator/mcp-protocol-answers.ts#questionNotShownResult` | PI-40 | 客が問いを人に見せられないときの、保存の断り。 |
| `recordAt` | entry | function | `src/adapter/mcp-tool-translator/mcp-protocol-answers.ts#recordAt` | PI-40 | 値が JSON のオブジェクトで、名の鍵の値も JSON のオブジェクトのときは鍵の値を返し、ほかは空のオブジェクトを返す |
| `relayedAnswerOf` | entry | function | `src/adapter/mcp-tool-translator/mcp-protocol-answers.ts#relayedAnswerOf` | PI-40 | ページが WebSocket で返した 1 通を、`result` か `error` の運べる答えの形にする（`_assets/design-mcp-relay.md` の 3.2） |
| `relayedCallOf` | entry | function | `src/adapter/mcp-tool-translator/mcp-tool-translator.ts#relayedCallOf` | PI-40 | MCP の道具の呼び出しを、ページへ運ぶ呼び出しに写す |
| `relayRefusalResult` | entry | function | `src/adapter/mcp-tool-translator/mcp-tool-translator.ts#relayRefusalResult` | PI-40 | 取次が自ら返す拒否の値（刻印を持たない）。 |
| `relayTimedOutResult` | entry | function | `src/adapter/mcp-tool-translator/mcp-tool-translator.ts#relayTimedOutResult` | PI-40 | 取次の締め切りを過ぎた呼び出しの答え。 |
| `resourceReadReplyOf` | entry | function | `src/adapter/mcp-tool-translator/mcp-protocol-answers.ts#resourceReadReplyOf` | PI-40 | MCP の `resources/read` の答えを組む —— 求めたアドレスのスキーマの文、または JSON-RPC の誤りの値（`_assets/design-mcp-relay.md` の 3.1） |
| `rootUrisOf` | entry | function | `src/adapter/mcp-tool-translator/mcp-protocol-answers.ts#rootUrisOf` | PI-40 | `roots/list` の答えから、客が開いているフォルダの URI の並びを読む（表 T-773 の `IMPS-2280`、`_assets/design-mcp-relay.md` の 3.1） |
| `saveFolderAnswerOf` | entry | function | `src/adapter/mcp-tool-translator/mcp-protocol-answers.ts#saveFolderAnswerOf` | PI-40 | `elicitation/create` の答えを、`always`・`once`・`no`・`notShown`（客が問いを人に見せられない）の 1 つに読む（表 T-773 の `IMPS-2283`・`IMPS-2286`） |
| `saveFolderNotAllowedResult` | entry | function | `src/adapter/mcp-tool-translator/mcp-protocol-answers.ts#saveFolderNotAllowedResult` | PI-40 | 保存のフォルダに許しが無いときの答え。 |
| `saveFolderQuestionOf` | entry | function | `src/adapter/mcp-tool-translator/mcp-protocol-answers.ts#saveFolderQuestionOf` | PI-40 | 保存のフォルダと OS の言語から、`elicitation/create` に渡す問いを組む（表 T-773 の `IMPS-2282`）。 |
| `SCHEMA_MIME_TYPE` | entry | const | `src/adapter/mcp-tool-translator/mcp-protocol-answers.ts#SCHEMA_MIME_TYPE` | PI-40 | スキーマの資源に付ける MIME の型の名（`_assets/design-mcp-relay.md` の 3.1） |
| `SCHEMA_RESOURCES` | entry | const | `src/adapter/mcp-tool-translator/mcp-protocol-answers.ts#SCHEMA_RESOURCES` | PI-40 | 取次が MCP の資源として出す 2 つのスキーマの、アドレス・名・題・説明の表（`_assets/design-mcp-relay.md` の 3.1） |
| `SCHEMA_TEXT_OF` | entry | const | `src/adapter/mcp-tool-translator/mcp-protocol-answers.ts#SCHEMA_TEXT_OF` | PI-40 | `readSchema` の `part` の値から、返すスキーマの文を引く表（`_assets/design-mcp-relay.md` の 3.1） |
| `schemaNotes` | entry | function | `src/adapter/mcp-tool-translator/mcp-tool-translator.ts#schemaNotes` | PI-40 | `readSchema` が `notes` で返す、書く前に読む短い注意（CR-802）。 |
| `schemaResourceOf` | entry | function | `src/adapter/mcp-tool-translator/mcp-protocol-answers.ts#schemaResourceOf` | PI-40 | スキーマの資源 1 つを、`resources/list` の答えの 1 行の形に組む（`_assets/design-mcp-relay.md` の 3.1） |
| `schemaToolResultOf` | entry | function | `src/adapter/mcp-tool-translator/mcp-protocol-answers.ts#schemaToolResultOf` | PI-40 | `readSchema`（表 T-107 の `AM-30`）の答えを、取次が持つ 2 つのスキーマの文から組む —— `part` と `defs` と `returnsWholeSchema` と `requestedGrsJsonVersion` の読み、版の照らしと注（`AG-9a`、`IMPS-1012...` |
| `ClientAbilities` | file only | interface | `src/adapter/mcp-tool-translator/mcp-protocol-answers.ts#ClientAbilities` | -- | interface ClientAbilities |
| `SchemaResource` | file only | interface | `src/adapter/mcp-tool-translator/mcp-protocol-answers.ts#SchemaResource` | -- | interface SchemaResource |
| `AdmissionMemory` | file only | interface | `src/adapter/mcp-tool-translator/relay-page-admission.ts#AdmissionMemory` | -- | interface AdmissionMemory |
| `CLOSE_REFUSED_FOR_PAGE_VERSION` | file only | const | `src/adapter/mcp-tool-translator/relay-page-admission.ts#CLOSE_REFUSED_FOR_PAGE_VERSION` | -- | const CLOSE_REFUSED_FOR_PAGE_VERSION = 4001 |
| `CLOSE_REFUSED_FOR_RELAY_VERSION` | file only | const | `src/adapter/mcp-tool-translator/relay-page-admission.ts#CLOSE_REFUSED_FOR_RELAY_VERSION` | -- | const CLOSE_REFUSED_FOR_RELAY_VERSION = 4000 |
| `ConnectionRefusalReason` | file only | type | `src/adapter/mcp-tool-translator/relay-page-admission.ts#ConnectionRefusalReason` | -- | type ConnectionRefusalReason = 'relayAgentApiVersionTooOld' \| 'pageAgentApiVersionTooOld' |
| `grsJsonVersionOf` | file only | function | `src/adapter/mcp-tool-translator/relay-page-admission.ts#grsJsonVersionOf` | -- | function grsJsonVersionOf(documentSchema: string): unknown |
| `isOlder` | file only | function | `src/adapter/mcp-tool-translator/relay-page-admission.ts#isOlder` | -- | function isOlder(version: SemverNumbers, bound: SemverNumbers): boolean |
| `PageAdmission` | file only | type | `src/adapter/mcp-tool-translator/relay-page-admission.ts#PageAdmission` | -- | type PageAdmission = { readonly kind: 'wrongKey' } \| RefusedForVersion \| Taken |
| `PresentedKey` | file only | interface | `src/adapter/mcp-tool-translator/relay-page-admission.ts#PresentedKey` | -- | interface PresentedKey |
| `RelayVersions` | file only | interface | `src/adapter/mcp-tool-translator/relay-page-admission.ts#RelayVersions` | -- | interface RelayVersions |
| `RequestedVersionReading` | file only | type | `src/adapter/mcp-tool-translator/relay-page-admission.ts#RequestedVersionReading` | -- | type RequestedVersionReading = \| { readonly kind: 'refused'; readonly result: ReturnType<typeof relayRefusalResult> } \| { readonly kind: 'read'; readonly not... |
| `requestedVersionReading` | file only | function | `src/adapter/mcp-tool-translator/relay-page-admission.ts#requestedVersionReading` | -- | function requestedVersionReading(held: unknown, requested: unknown): RequestedVersionReading |
| `SemverNumbers` | file only | type | `src/adapter/mcp-tool-translator/relay-page-admission.ts#SemverNumbers` | -- | type SemverNumbers = readonly [number, number, number] |
| `semverNumbersOf` | file only | function | `src/adapter/mcp-tool-translator/relay-page-admission.ts#semverNumbersOf` | -- | function semverNumbersOf(version: unknown): SemverNumbers \| null |
| `UpdateRecommendation` | file only | interface | `src/adapter/mcp-tool-translator/relay-page-admission.ts#UpdateRecommendation` | -- | interface UpdateRecommendation |
| `versionNoteContent` | file only | function | `src/adapter/mcp-tool-translator/relay-page-admission.ts#versionNoteContent` | -- | function versionNoteContent(note: string \| null): readonly { readonly type: 'text'; readonly text: string }[] |

## McpRelayServer (PI-41, `src/framework/mcp-relay-server/mcp-relay-server.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `localIsoTimeOf` | entry | function | `src/framework/mcp-relay-server/mcp-relay-server.ts#localIsoTimeOf` | -- | function localIsoTimeOf(time: Date): string |
| `McpRelay` | entry | interface | `src/framework/mcp-relay-server/mcp-relay-server.ts#McpRelay` | -- | interface McpRelay |
| `McpRelayOptions` | entry | interface | `src/framework/mcp-relay-server/mcp-relay-server.ts#McpRelayOptions` | -- | interface McpRelayOptions extends DefaultBrowserOptions, SaveFolderOptions |
| `saveFolderOf` | entry | function | `src/framework/mcp-relay-server/save-folder-permission.ts#saveFolderOf` | -- | function saveFolderOf(options: SaveFolderOptions): string |
| `saveNameProblemOf` | entry | function | `src/framework/mcp-relay-server/saved-file.ts#saveNameProblemOf` | -- | function saveNameProblemOf(fileName: unknown, extension: string, platform: NodeJS.Platform = process.platform): string \| null |
| `startMcpRelay` | entry | function | `src/framework/mcp-relay-server/mcp-relay-server.ts#startMcpRelay` | PI-41 | `non-pure`。 |
| `BrowserTool` | file only | interface | `src/framework/mcp-relay-server/default-browser.ts#BrowserTool` | -- | interface BrowserTool |
| `browserToolOf` | file only | function | `src/framework/mcp-relay-server/default-browser.ts#browserToolOf` | -- | function browserToolOf(platform: NodeJS.Platform, pageUrl: string, systemRoot: string \| undefined): BrowserTool \| null |
| `DefaultBrowserOptions` | file only | interface | `src/framework/mcp-relay-server/default-browser.ts#DefaultBrowserOptions` | -- | interface DefaultBrowserOptions |
| `openPageResultOf` | file only | function | `src/framework/mcp-relay-server/default-browser.ts#openPageResultOf` | -- | async function openPageResultOf( opening: PageOpening, member: string, connectionStatus: () => Readonly<Record<string, unknown>>, ): Promise<McpToolResult> |
| `PageOpening` | file only | interface | `src/framework/mcp-relay-server/default-browser.ts#PageOpening` | -- | interface PageOpening |
| `HIDDEN_CHARACTERS` | file only | const | `src/framework/mcp-relay-server/save-folder-permission.ts#HIDDEN_CHARACTERS` | -- | const HIDDEN_CHARACTERS = /[\u0000-\u001f\u007f-\u009f\u061c\u200b\u200e\u200f\u2028-\u202e\u2060\u2066-\u2069\ufeff]/ |
| `isSameOrBelow` | file only | function | `src/framework/mcp-relay-server/save-folder-permission.ts#isSameOrBelow` | -- | function isSameOrBelow(platform: NodeJS.Platform, holder: string, folder: string): boolean |
| `linkedFolderOf` | file only | function | `src/framework/mcp-relay-server/save-folder-permission.ts#linkedFolderOf` | -- | async function linkedFolderOf(options: SaveFolderOptions, folder: string): Promise<string> |
| `madeFolderInside` | file only | function | `src/framework/mcp-relay-server/save-folder-permission.ts#madeFolderInside` | -- | async function madeFolderInside(options: SaveFolderOptions, holder: string, path: string): Promise<{ readonly folder: string } \| { readonly problem: string }> |
| `PermissionHands` | file only | interface | `src/framework/mcp-relay-server/save-folder-permission.ts#PermissionHands` | -- | interface PermissionHands |
| `PermissionState` | file only | interface | `src/framework/mcp-relay-server/save-folder-permission.ts#PermissionState` | -- | interface PermissionState |
| `SaveFolderOptions` | file only | interface | `src/framework/mcp-relay-server/save-folder-permission.ts#SaveFolderOptions` | -- | interface SaveFolderOptions |
| `SaveFolderPermission` | file only | type | `src/framework/mcp-relay-server/save-folder-permission.ts#SaveFolderPermission` | -- | type SaveFolderPermission = \| { readonly kind: 'allowed'; readonly allowedFolder: string } \| { readonly kind: 'refused'; readonly result: McpToolResult } // ... |
| `saveFolderPermissionOf` | file only | function | `src/framework/mcp-relay-server/save-folder-permission.ts#saveFolderPermissionOf` | -- | async function saveFolderPermissionOf(hands: PermissionHands, member: string, fileName: string): Promise<SaveFolderPermission> |
| `heldFileRefusalOf` | file only | function | `src/framework/mcp-relay-server/saved-file.ts#heldFileRefusalOf` | -- | async function heldFileRefusalOf(member: string, fullPath: string, platform: NodeJS.Platform): Promise<McpToolResult \| null> |
| `isFullPathName` | file only | function | `src/framework/mcp-relay-server/saved-file.ts#isFullPathName` | -- | function isFullPathName(fileName: string): boolean |
| `SaveTarget` | file only | interface | `src/framework/mcp-relay-server/saved-file.ts#SaveTarget` | -- | interface SaveTarget |
| `saveTargetOf` | file only | function | `src/framework/mcp-relay-server/saved-file.ts#saveTargetOf` | -- | async function saveTargetOf( options: SaveFolderOptions, member: string, fileName: string, allowedFolder: string \| null, mayReplace: boolean, ): Promise<Save... |
| `usedFolderOf` | file only | function | `src/framework/mcp-relay-server/saved-file.ts#usedFolderOf` | -- | async function usedFolderOf<T>(member: string, folder: string, use: () => Promise<T>): Promise<T \| McpToolResult> |
| `writeSaveTarget` | file only | function | `src/framework/mcp-relay-server/saved-file.ts#writeSaveTarget` | -- | async function writeSaveTarget(member: string, target: SaveTarget, bytes: Buffer): Promise<McpToolResult> |
| `CLOSE_GOING_AWAY` | file only | const | `src/framework/mcp-relay-server/web-socket-link.ts#CLOSE_GOING_AWAY` | -- | const CLOSE_GOING_AWAY = 1001 |
| `CLOSE_POLICY_VIOLATION` | file only | const | `src/framework/mcp-relay-server/web-socket-link.ts#CLOSE_POLICY_VIOLATION` | -- | const CLOSE_POLICY_VIOLATION = 1008 |
| `closeWebSocket` | file only | function | `src/framework/mcp-relay-server/web-socket-link.ts#closeWebSocket` | -- | function closeWebSocket(link: WebSocketLink, code: number): void |
| `openWebSocket` | file only | function | `src/framework/mcp-relay-server/web-socket-link.ts#openWebSocket` | -- | function openWebSocket(socket: Socket, onText: (text: string) => void, onClosed: () => void): WebSocketLink |
| `receiveChunk` | file only | function | `src/framework/mcp-relay-server/web-socket-link.ts#receiveChunk` | -- | function receiveChunk(link: WebSocketLink, chunk: Buffer): void |
| `sendPing` | file only | function | `src/framework/mcp-relay-server/web-socket-link.ts#sendPing` | -- | function sendPing(link: WebSocketLink): void |
| `sendText` | file only | function | `src/framework/mcp-relay-server/web-socket-link.ts#sendText` | -- | function sendText(link: WebSocketLink, text: string): void |
| `WebSocketLink` | file only | interface | `src/framework/mcp-relay-server/web-socket-link.ts#WebSocketLink` | -- | interface WebSocketLink |

## PlaceTask (PI-42, `src/use-case/place-task/place-task.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `PlacedSpan` | entry | interface | `src/use-case/place-task/place-task.ts#PlacedSpan` | -- | interface PlacedSpan |
| `placedTaskSpanOf` | entry | function | `src/use-case/place-task/place-task.ts#placedTaskSpanOf` | PI-42 | 置くタスクの期間（`FR-001`・`FR-103`）。 |
| `PlacingPull` | entry | interface | `src/use-case/place-task/place-task.ts#PlacingPull` | -- | interface PlacingPull |

## ArrangeTaskGroups (PI-43, `src/use-case/arrange-task-groups/arrange-task-groups.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `TaskGroupStandUp` | entry | interface | `src/use-case/arrange-task-groups/arrange-task-groups.ts#TaskGroupStandUp` | -- | interface TaskGroupStandUp |
| `taskGroupStandUpWrites` | entry | function | `src/use-case/arrange-task-groups/arrange-task-groups.ts#taskGroupStandUpWrites` | PI-43 | 親の下に新しいタスクグループを立てる書き込み（`HF-14`）。 |

## EditTaskProperties (PI-44, `src/use-case/edit-task-properties/edit-task-properties.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `confirmationOwedByResourceDeletion` | entry | function | `src/use-case/edit-task-properties/edit-task-properties.ts#confirmationOwedByResourceDeletion` | PI-44 | 担当の削除が解く割当があるときの `QN-3` の問い —— `CD-5` |

## LinkTasks (PI-45, `src/use-case/link-tasks/link-tasks.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `tentativeDependencyLine` | entry | function | `src/use-case/link-tasks/link-tasks.ts#tentativeDependencyLine` | PI-45 | 先行タスクの辺からポインターまでの仮の依存の線（`FR-009`・`PTD-3`） |
| `TentativeDependencyPicture` | entry | interface | `src/use-case/link-tasks/link-tasks.ts#TentativeDependencyPicture` | -- | interface TentativeDependencyPicture |
| `TentativeDependencyRules` | entry | interface | `src/use-case/link-tasks/link-tasks.ts#TentativeDependencyRules` | -- | interface TentativeDependencyRules |

## RecordActuals (PI-46, `src/use-case/record-actuals/record-actuals.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `MarkerPullActual` | entry | interface | `src/use-case/record-actuals/record-actuals.ts#MarkerPullActual` | -- | interface MarkerPullActual |
| `markerPullActualOf` | entry | function | `src/use-case/record-actuals/record-actuals.ts#markerPullActualOf` | PI-46 | 進捗ステータスマークを引いて離したときに始める実績（表 T-245 の `GO-9`・表 T-240 の `DM-2`） |

## FindDelays (PI-47, `src/use-case/find-delays/find-delays.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `lateWorkingDaysOf` | entry | function | `src/use-case/find-delays/find-delays.ts#lateWorkingDaysOf` | PI-47 | 基準日の時点の遅れの稼働日数。 |

## ShowRange (PI-48, `src/use-case/show-range/show-range.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `isPlaceNamed` | entry | function | `src/use-case/show-range/show-range.ts#isPlaceNamed` | PI-48 | 保存した表示の場所が、文書の中の場所をまだ指しているか（表 T-024a の `OP-10`） |

## AnnotateSchedule (PI-49, `src/use-case/annotate-schedule/annotate-schedule.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `freeAnchorAt` | entry | function | `src/use-case/annotate-schedule/annotate-schedule.ts#freeAnchorAt` | PI-49 | タスクグループの上の点に置く、コメントボックスの線先（表 T-221 の `LF-15`） |

## ShowConfidentialSchedule (PI-50, `src/use-case/show-confidential-schedule/show-confidential-schedule.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `isWatermarkUnlockMatched` | entry | function | `src/use-case/show-confidential-schedule/show-confidential-schedule.ts#isWatermarkUnlockMatched` | PI-50 | 透かし解除の答えのハッシュが、記憶の値（`S-99c`、無ければ `S-101`）と合うか |
| `watermarkOpenedByOf` | entry | function | `src/use-case/show-confidential-schedule/show-confidential-schedule.ts#watermarkOpenedByOf` | PI-50 | 透かしが名を出す者（`S-99a`） |

## ImportFromWbsMaster (PI-51, `src/use-case/import-from-wbs-master/import-from-wbs-master.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `taskUidsWithAnUnusableDate` | entry | function | `src/use-case/import-from-wbs-master/import-from-wbs-master.ts#taskUidsWithAnUnusableDate` | PI-51 | 使えない日付のために落とすタスク（`FR-023`） |

## SaveDocument (PI-52, `src/use-case/save-document/save-document.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `documentStampedAt` | entry | function | `src/use-case/save-document/save-document.ts#documentStampedAt` | PI-52 | 保存する文書に、書いた時刻の刻印（表 T-058 の `AT-140`）を押す |

## MergeSchedules (PI-53, `src/use-case/merge-schedules/merge-schedules.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `missingTaskNamesOf` | entry | function | `src/use-case/merge-schedules/merge-schedules.ts#missingTaskNamesOf` | PI-53 | 同じマスタの前回のインポートから消えたタスクの名（表 T-032 の `MG-11`） |

## OperateThroughAgentApi (PI-54, `src/use-case/operate-through-agent-api/operate-through-agent-api.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `changeRefusalMessage` | entry | function | `src/use-case/operate-through-agent-api/operate-through-agent-api.ts#changeRefusalMessage` | PI-54 | その拒否を AI エージェントに伝える文（仕様の行 ID を含まない） |
| `reasonOfChangeRefusal` | entry | function | `src/use-case/operate-through-agent-api/operate-through-agent-api.ts#reasonOfChangeRefusal` | PI-54 | 書き込みの経路の拒否を、表 T-400 の `AV-4` の理由へ写す |
| `reasonOfStepRefusal` | entry | function | `src/use-case/operate-through-agent-api/operate-through-agent-api.ts#reasonOfStepRefusal` | PI-54 | 「元に戻す」とやり直しの拒否を、`AV-4` の理由へ写す |
| `stepRefusalWhat` | entry | function | `src/use-case/operate-through-agent-api/operate-through-agent-api.ts#stepRefusalWhat` | PI-54 | その拒否を AI エージェントに伝える文 |
| `WriteRefusalReason` | entry | type | `src/use-case/operate-through-agent-api/operate-through-agent-api.ts#WriteRefusalReason` | -- | type WriteRefusalReason = \| 'staleStamp' \| 'commandRefused' \| 'notOwnEdit' \| 'historyEmpty' \| 'dragInProgress' \| 'inPlaceEditInProgress' \| 'questionInProgres... |

## DiagnoseDelay (PI-55, `src/use-case/diagnose-delay/diagnose-delay.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `delayDiagnosisOf` | entry | function | `src/use-case/diagnose-delay/diagnose-delay.ts#delayDiagnosisOf` | PI-55 | 文書の暦で求めた遅延診断（`FR-130`） |
| `lastDiagnosisOf` | entry | function | `src/use-case/diagnose-delay/held-delay-diagnosis.ts#lastDiagnosisOf` | PI-55 | 診断時と今の文書の値で最後の遅延診断の結果が古いかを判じる（`IMPS-2402`） |

## ConsultAiOnSchedule (PI-56, `src/use-case/consult-ai-on-schedule/consult-ai-on-schedule.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `AgentChangeUnderReview` | entry | interface | `src/use-case/consult-ai-on-schedule/consult-ai-on-schedule.ts#AgentChangeUnderReview` | -- | interface AgentChangeUnderReview |
| `agentChangeUnderReviewOf` | entry | function | `src/use-case/consult-ai-on-schedule/consult-ai-on-schedule.ts#agentChangeUnderReviewOf` | PI-56 | 作成者の次の「元に戻す」が戻す段を AI エージェントが書いたとき、その書き手と命令（`UC-013`） |

## StepByTable (PI-57, `src/use-case/step-by-table/step-by-table.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `assertNever` | entry | function | `src/use-case/step-by-table/session-step.ts#assertNever` | PI-57 | 出来事の型の漏れを型の検査で止める（`SS-4`） |
| `EffectBuilders` | entry | type | `src/use-case/step-by-table/step-by-table.ts#EffectBuilders` | PI-57 | 型。 |
| `GuardTerm` | entry | type | `src/use-case/step-by-table/step-by-table.ts#GuardTerm` | PI-57 | 型。 |
| `NO_EFFECTS` | entry | const | `src/use-case/step-by-table/session-step.ts#NO_EFFECTS` | PI-57 | 共有の空の副作用の列（`SS-2`、表 T-249 の `SF-3`） |
| `regionTable` | entry | function | `src/use-case/step-by-table/step-by-table.ts#regionTable` | PI-57 | 生成器が各領域へ刷る遷移表の定数を組む（運ぶ値の無い状態の凍結した値を前もって作る、`SF-18`） |
| `RegionTableSource` | entry | interface | `src/use-case/step-by-table/step-by-table.ts#RegionTableSource` | PI-57 | 型。 |
| `RootBranch` | entry | interface | `src/use-case/step-by-table/step-by-table.ts#RootBranch` | PI-57 | 型。 |
| `Step` | entry | type | `src/use-case/step-by-table/session-step.ts#Step` | PI-57 | 型。 |
| `stepByTable` | entry | function | `src/use-case/step-by-table/step-by-table.ts#stepByTable` | PI-57 | 領域の遷移表と手で書く 3 つの表で、出来事を 1 段進め、次の状態と副作用の列を返す（表 T-284 の `SS-8`、表 T-249 の `SF-12` 〜 `SF-18`） |
| `TableMachine` | entry | interface | `src/use-case/step-by-table/step-by-table.ts#TableMachine` | PI-57 | 型。 |
| `TableParts` | entry | interface | `src/use-case/step-by-table/step-by-table.ts#TableParts` | PI-57 | 型。 |
| `TablePartsFor` | entry | type | `src/use-case/step-by-table/step-by-table.ts#TablePartsFor` | PI-57 | 型。 |
| `transitionCellOf` | entry | function | `src/use-case/step-by-table/step-by-table.ts#transitionCellOf` | PI-57 | 1 つのステートマシンの表で、葉から外側の親へ升を探し、立つ升を返す（`SS-7`） |
| `unchanged` | entry | function | `src/use-case/step-by-table/session-step.ts#unchanged` | PI-57 | 受け取った状態と共有の空の副作用の列を返す（`SS-3`） |

## AdjustDisplay (PI-58, `src/use-case/adjust-display/adjust-display.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `colorCommandsOf` | entry | function | `src/use-case/adjust-display/adjust-display.ts#colorCommandsOf` | PI-58 | 色の欄の答えを、色を書く命令か透明にする命令へ変える |

## ShareScheduleImage (PI-59, `src/use-case/share-schedule-image/share-schedule-image.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `pictureSessionOf` | entry | function | `src/use-case/share-schedule-image/share-schedule-image.ts#pictureSessionOf` | PI-59 | エクスポートの絵を描くときの画面の値を、画面の言語・ヘルプの言語・テーマだけを残した空の値にする |

## OpenDocument (PI-60, `src/use-case/open-document/open-document.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `documentWithIdsRenewed` | entry | function | `src/use-case/open-document/open-document.ts#documentWithIdsRenewed` | PI-60 | 起動の雛形の文書の ID を新しい ID へ替え、ID を指す値を同じ新しい ID へそろえる |

## DefineCalendar (PI-61, `src/use-case/define-calendar/define-calendar.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `baseChangeCommandsOfDraft` | entry | function | `src/use-case/define-calendar/define-calendar.ts#baseChangeCommandsOfDraft` | PI-61 | タイムゾーンの下書きから、文書のタイムゾーンを替える命令を作る |

## ShiftWholeSchedule (PI-62, `src/use-case/shift-whole-schedule/shift-whole-schedule.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `isWholeScheduleShiftWrite` | entry | function | `src/use-case/shift-whole-schedule/shift-whole-schedule.ts#isWholeScheduleShiftWrite` | PI-62 | 書き込みの束が全体日程シフトかを答える |

## SearchTasks (PI-63, `src/use-case/search-tasks/search-tasks.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `searchJumpCommands` | entry | function | `src/use-case/search-tasks/search-tasks.ts#searchJumpCommands` | PI-63 | 飛ぶ書き込み（`searchJumpWrites` の答え）を、1 つの変更として当てる命令の並びにする。 |
| `SearchJumpLanding` | entry | interface | `src/use-case/search-tasks/search-tasks.ts#SearchJumpLanding` | -- | interface SearchJumpLanding |
| `SearchJumpPlan` | entry | type | `src/use-case/search-tasks/search-tasks.ts#SearchJumpPlan` | PI-63 | 型。 |
| `SearchJumpReach` | entry | interface | `src/use-case/search-tasks/search-tasks.ts#SearchJumpReach` | -- | interface SearchJumpReach |
| `searchJumpReachOf` | entry | function | `src/use-case/search-tasks/search-tasks.ts#searchJumpReachOf` | PI-63 | 飛ぶ先の形が描かれた絵から、表 T-332 の `SJ-5`・`SJ-6` が置き場所を決めるのに読む値を読む —— 形の外接矩形と日付の位置、`Task Group Lanes` の幅、ピン止めの帯の下に残る高さ、占有（表 T-038）が日付より左へ出ている幅、1 日の幅。 |
| `SearchJumpTarget` | entry | type | `src/use-case/search-tasks/search-tasks.ts#SearchJumpTarget` | PI-63 | 型。 |
| `searchJumpWrites` | entry | function | `src/use-case/search-tasks/search-tasks.ts#searchJumpWrites` | PI-63 | 検索の表の行を押して飛ぶときの書き込み —— タスクグループと祖先を展開し、表示を寄せる（`FR-151` の 表 T-332）。 |
| `shownTasksRevealWrites` | entry | function | `src/use-case/search-tasks/search-tasks.ts#shownTasksRevealWrites` | PI-63 | 日程抽出しているあいだに表示の列で「表示」にしたタスクのタスクグループと祖先を展開する書き込み（`FR-151` の 表 T-353 の `TV-6`、表 T-332 の `SJ-2`）。 |
| `UnstoredZoom` | entry | interface | `src/use-case/search-tasks/search-tasks.ts#UnstoredZoom` | -- | interface UnstoredZoom |

## ImportScheduleFromImage (PI-64, `src/use-case/import-schedule-from-image/import-schedule-from-image.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `imageToJsonPromptText` | entry | function | `src/use-case/import-schedule-from-image/import-schedule-from-image.ts#imageToJsonPromptText` | PI-64 | `IC-115` がコピーする、画像から `GRS JSON` を作るプロンプトの全文を、画面の言語と版で組む。 |
| `imageToJsonPromptTextForAgent` | entry | function | `src/use-case/import-schedule-from-image/import-schedule-from-image.ts#imageToJsonPromptTextForAgent` | PI-64 | 表 T-107 の `AM-42` が返す、日程を `GRS JSON` に変える指示の全文を、道（GoodRelax Scheduler Command Line Interface か GoodRelax Scheduler Relay）と版で組む（表 T-761 の `IMPS-2188`）。 |
| `imageToJsonSchemaFile` | entry | function | `src/use-case/import-schedule-from-image/import-schedule-from-image.ts#imageToJsonSchemaFile` | PI-64 | `IC-115` の同じ押下でダウンロードに渡す、`GRS JSON` のスキーマのファイル（表 T-024 の `IO-10`）の名と中身を返す。 |

## WriteBackToWbsMaster (PI-65, `src/use-case/write-back-to-wbs-master/write-back-to-wbs-master.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |

## FoldTaskGroups (PI-66, `src/use-case/fold-task-groups/fold-task-groups.ts`)

| name | reach | kind | declared in | T-064 | what it is for / its declaration |
| --- | --- | --- | --- | --- | --- |
| `taskGroupTreeWrites` | entry | function | `src/use-case/fold-task-groups/fold-task-groups.ts#taskGroupTreeWrites` | PI-66 | 表 T-328 の出来事 1 つが書き換える、タスクグループの `showMode`（`_assets/fig-erd-detail.md` の `AT-153`）の値 |

Totals: 1598 name(s) leave through a public entry (1040 of them published by table T-064), 1931 more are exported by a file and not by its entry.
