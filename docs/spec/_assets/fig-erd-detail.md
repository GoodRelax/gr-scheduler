# データモデル — 詳細（列と関係）

**UID**: DOC-FIG-ERD-DETAIL
**Version**: 0.1

> ⛔ 本書は生成物である。手で直さない —— 直しても次の `npm run gen` で消える。
> 唯一の正は `_source/erd.json` であり、本書はそれを `_source/erd_json_to_md.py` が生成したものである。
> **作り直す**: `npm run gen` ／ **ズレを検出する**: `npm run gen:check`（検査 16 が呼ぶ）。説明の散文は `05-07-design.md` が持つ。

## 1. 詳細 ERD

**Type**: SECTION

**図 F-011 — データモデルの詳細**

traces: FR-021, FR-024

```mermaid
---
config:
  er:
    entityPadding: 6
---
erDiagram
    ScheduleData {
        オブジェクト scheduleDataTimeZone "GRS"
        列挙 sourceFormat "GRS・3 値"
        整数 importedTopTaskOutlineLevel "Consume・0 以上"
        整数 documentMergeCount "GRS・0 以上"
        整数 highestIssuedUid "GRS・0〜2147483647"
        オブジェクト delayDiagnosisSettings "GRS"
        Project project "GRS"
        Calendar[] calendars "GRS"
        オブジェクトの配列 passthroughCalendars "Carry"
        Task[] tasks "GRS"
        オブジェクトの配列 passthroughTasks "Carry"
        Resource[] resources "GRS"
        オブジェクトの配列 passthroughResources "Carry"
        Assignment[] assignments "GRS"
        オブジェクトの配列 passthroughAssignments "Carry"
        TaskGroupTreeNode[] taskGroupTree "GRS"
        TaskGroup[] taskGroups "GRS"
        BaselineTask[] baselineTasks "Consume"
        HighlightBox[] highlightBoxes "GRS"
        CommentBox[] commentBoxes "GRS"
    }
    Project {
        文字列 uid "Own・16 字以下"
        文字列 name "Own・255 字以下"
        文字列 title "Own・512 字以下"
        文字列 subject "Own・512 字以下"
        文字列 category "Own・512 字以下"
        文字列 company "Own・512 字以下"
        文字列 manager "Own・512 字以下"
        文字列 author "Own・512 字以下"
        日時 creationDate "Own"
        整数 revision "Own"
        日時 startDate "Own"
        整数 **calendarUid** FK "Consume・Uid"
        時刻 defaultStartTime "Own"
        時刻 defaultFinishTime "Own"
        整数 minutesPerDay "Own"
        整数 minutesPerWeek "Own"
        整数 daysPerMonth "Own"
        整数 weekStartDay "Own・列挙 7 値"
        日時 statusDate "Own"
        オブジェクト grs "GRS"
    }
    Calendar {
        整数 **uid** PK "Own・Uid"
        文字列 name "Own・512 字以下"
        真偽 isBaseCalendar "Own"
        整数 **baseCalendarUid** FK "Consume・Uid"
        オブジェクト grs "GRS"
        WeekDay[] weekDays "Consume"
        Exception[] exceptions "Consume"
    }
    WeekDay {
        整数 dayType "Own・列挙 7 値"
        真偽 dayWorking "Own"
        オブジェクト grs "GRS"
        WorkingTime[] workingTimes "Consume"
    }
    Exception {
        文字列 name "Own・512 字以下"
        日時 fromDate "Own"
        日時 toDate "Own"
        真偽 dayWorking "Own"
        整数 type "Consume・列挙 9 値"
        整数 period "Own・1 以上"
        オブジェクト grs "GRS"
        WorkingTime[] workingTimes "Consume"
    }
    WorkingTime {
        時刻 fromTime "Own"
        時刻 toTime "Own"
    }
    Task {
        整数 **uid** PK "Own・Uid"
        文字列 name "Own・1〜512 字"
        日時 start "Consume"
        日時 finish "Consume"
        日時 actualStop "Consume"
        日時 plannedResume "Consume"
        真偽 isSuspended "Consume"
        真偽 milestone "Own"
        日時 actualStart "Consume"
        日時 actualFinish "Own"
        日時 deadline "Own"
        文字列 hyperlink "Own・1〜512 字"
        文字列 hyperlinkAddress "Own・1〜2048 字"
        文字列 notes "Own・1〜65535 字"
        整数 **parentTaskUid** FK "Consume・Uid"
        整数 siblingIndex "Consume・0 以上"
        オブジェクト grs "GRS"
        PredecessorLink[] predecessorLinks "Consume"
    }
    PredecessorLink {
        整数 **predecessorUid** FK "Consume・Uid"
        整数 type "Consume・列挙 4 値"
        整数 linkLag "Consume"
        整数 lagFormat "Consume・列挙 24 値"
        オブジェクト grs "GRS"
    }
    ImportOrigin {
        文字列 sourceProjectUid "GRS・16 字以下"
        整数 sourceTaskUid "GRS・0〜2147483647"
        文字列 importSessionId "GRS・UUID"
        整数 documentMergeCountWhenLastIncluded "GRS・1 以上"
    }
    Resource {
        整数 **uid** PK "Own・Uid"
        文字列 name "Own・512 字以下"
        整数 type "Own・列挙 2 値"
        真偽 isCostResource "Own"
        整数 **calendarUid** FK "Consume・Uid"
        オブジェクト grs "GRS"
    }
    Assignment {
        整数 **uid** PK "Own・Uid"
        整数 **taskUid** FK "Consume・Uid"
        整数 **resourceUid** FK "Consume・Uid"
        オブジェクト grs "GRS"
    }
    TaskGroup {
        文字列 **id** PK "GRS・UUID"
        文字列 name "GRS・1〜512 字"
        文字列 **parentTaskGroupId** FK "GRS・UUID"
        整数 siblingIndex "GRS・0 以上"
        TaskGroupStyle style "GRS"
        整数 minHeightPx "GRS・1 以上"
        整数 **representativeTaskUid** FK "GRS・Uid"
        文字列 hyperlinkAddress "GRS・1〜2048 字"
        文字列 hyperlink "GRS・1〜512 字"
        列挙 showMode "GRS・4 値"
        文字列の配列 allowedEditorIds "GRS・1 つ以上。各 1〜512 字"
    }
    BaselineTask {
        整数 **uid** PK "Consume・Uid"
        文字列 name "GRS・1〜512 字"
        日時 start "Consume"
        日時 finish "Consume"
        真偽 milestone "GRS"
    }
    HighlightBox {
        文字列 **id** PK "GRS・UUID"
        HighlightBoxStyle style "GRS"
        日付 firstDay "GRS"
        日付 lastDay "GRS"
        文字列 **firstTaskGroupId** FK "GRS・UUID"
        文字列 **lastTaskGroupId** FK "GRS・UUID"
    }
    CommentBox {
        文字列 **id** PK "GRS・UUID"
        文字列 text "GRS・1〜65535 字"
        CommentBoxStyle style "GRS"
        LeaderTarget leaderTarget "GRS"
        オブジェクト bodyOffsetPx "GRS"
        文字列 hyperlinkAddress "GRS・1〜2048 字"
        文字列 hyperlink "GRS・1〜512 字"
    }
    LeaderTarget {
        列挙 type "GRS・3 値"
        日時 dateTime "GRS"
        文字列 **taskGroupId** FK "GRS・UUID"
        数値 taskGroupTopOffsetPercent "GRS・0〜100"
        整数 **taskUid** FK "GRS・Uid"
        列挙 snapPart "GRS・3 値"
        文字列 **highlightBoxId** FK "GRS・UUID"
        列挙 snapPoint "GRS・8 値"
    }
    DocumentStamp {
        UTC の時刻 scheduleDataUpdatedAt "GRS"
        UTC の時刻 documentUpdatedAt "GRS"
        UTC の時刻 fileSavedAt "GRS"
        Editor lastEditedBy "GRS"
    }
    Editor {
        列挙 type "GRS・3 値"
        文字列 name "GRS・1〜512 字"
    }
    ChangeLogEntry {
        UTC の時刻 changedAt "GRS"
        オブジェクト changedBy "GRS"
        文字列 affectedArea "GRS・1〜512 字"
        文字列 changeDescription "GRS・1〜65535 字"
        文字列 reason "GRS・1〜65535 字"
        文字列 remarks "GRS・1〜65535 字"
    }
    ColorSide {
        文字列 hexColor "GRS"
        真偽 isCalculatedFromOppositeColorScheme "GRS・true のみ"
    }
    Color {
        列挙 type "GRS・3 値"
        列挙 name "GRS・10 値"
        ColorSide light "GRS"
        ColorSide dark "GRS"
    }
    Paint {
        Color color "GRS"
        整数 opacityPercent "GRS・0〜100"
    }
    Stroke {
        Color color "GRS"
        整数 opacityPercent "GRS・0〜100"
        整数 widthPx "GRS・1〜10"
    }
    ShapeStyle {
        Paint fill "GRS"
        Stroke stroke "GRS"
    }
    TaskStyle {
        列挙 taskShape "GRS・4 値"
        列挙 milestoneShape "GRS・15 値"
        Paint fill "GRS"
        Stroke stroke "GRS"
    }
    TaskGroupTreeNode {
        文字列 **taskGroupId** FK "GRS・UUID"
        TaskGroupTreeNode[] children "GRS"
    }
    TaskGroupStyle {
        TaskGroupColor color "GRS"
    }
    HighlightBoxStyle {
        数値 cornerRadiusPx "GRS・0〜24"
        Paint fill "GRS"
        Stroke stroke "GRS"
    }
    CommentBoxStyle {
        Paint fill "GRS"
        Stroke stroke "GRS"
        オブジェクト font "GRS"
    }
    Task }o--o| Task : "親タスクと子タスク（parentTaskUid）。循環を禁じる規則は 表 T-015a の HM-4 と FR-023 が持つ"
    Task ||--o{ PredecessorLink : "この依存の後続（入れ子の位置が表す）"
    PredecessorLink }o--|| Task : "この依存の先行（predecessorUid）"
    TaskGroup }o--o| TaskGroup : "タスクグループの親子（parentTaskGroupId）。深さの上限は FR-004"
    Task }o--|| TaskGroup : "タスクが載るタスクグループ（grs.taskGroupId）。どのタスクもちょうど 1 つを指す"
    TaskGroup }o--o| Task : "タスクグループが代表する WBS のタスク（representativeTaskUid）"
    Project ||--o| Calendar : "文書の既定のカレンダー（calendarUid）"
    Resource }o--o| Calendar : "交換相手の担当ごとのカレンダー（calendarUid）"
    Calendar }o--o| Calendar : "継承元のカレンダー（baseCalendarUid）"
    Calendar ||--o{ WeekDay : "曜日ごとの稼働（弱エンティティ）"
    Calendar ||--o{ Exception : "例外日（弱エンティティ）"
    Assignment }o--o| Task : "就くタスク（taskUid）"
    Assignment }o--o| Resource : "就く担当（resourceUid）"
    Task ||--|| TaskStyle : "タスクの見せ方（grs.style に入れ子）"
    Task ||--o| ImportOrigin : "インポート元の記録（grs.importOrigin に入れ子）"
    LeaderTarget }o--o| TaskGroup : "自由点の線先のタスクグループ（taskGroupId）"
    HighlightBox }o--o| TaskGroup : "囲む範囲の最初のタスクグループ（firstTaskGroupId）"
    HighlightBox }o--o| TaskGroup : "囲む範囲の最後のタスクグループ（lastTaskGroupId）"
    Task |o--o| BaselineTask : "前回予定との対応（uid の一致。参照ではない）。対応が無いものは描かない（FR-015）"
    WeekDay ||--o{ WorkingTime : "曜日の稼働の時間帯（弱エンティティ）"
    Exception ||--o{ WorkingTime : "例外日の稼働の時間帯（弱エンティティ）"
    LeaderTarget }o--o| Task : "タスクに吸着した線先（taskUid）"
    LeaderTarget }o--o| HighlightBox : "ハイライトボックスに吸着した線先（highlightBoxId）"
    CommentBox ||--|| LeaderTarget : "コメントボックスの線先（leaderTarget に入れ子）"
    TaskGroupTreeNode ||--|| TaskGroup : "木の要素が指すタスクグループ。ファイルだけが持つ（IMPS-2435）"
    Project ||--o| Passthrough : "grs.passthrough の中身"
    Calendar ||--o| Passthrough : "grs.passthrough の中身"
    WeekDay ||--o| Passthrough : "grs.passthrough の中身"
    Exception ||--o| Passthrough : "grs.passthrough の中身"
    Task ||--o| Passthrough : "grs.passthrough の中身"
    PredecessorLink ||--o| Passthrough : "grs.passthrough の中身"
    Resource ||--o| Passthrough : "grs.passthrough の中身"
    Assignment ||--o| Passthrough : "grs.passthrough の中身"
```

## 2. エンティティ

**Type**: SECTION

**表 T-056 — エンティティ**

| 行 ID | 名前 | 何を表すか | 鍵 | `MSPDI` へエクスポートするか | `passthrough` の器 | traces |
| --- | --- | --- | --- | --- | --- | --- |
| ET-20 | `ScheduleDocument` | GRS JSON の 1 ファイル。根の鍵の並びと必須を持つ | — （1 ファイルに 1 つ） | **エクスポートしない** | — | FR-024, FR-073 |
| ET-21 | `ScheduleData` | スケジュールデータ。頭の値、MSPDI と同じ 5 つのリスト、通過のリスト、GRS だけの 5 つのリスト | — （文書に 1 つしか無い） | **エクスポートしない** | — | FR-021, FR-024 |
| ET-1 | `Project` | プロジェクトの基本情報と、文書ぜんたいに掛かるカレンダーの既定 | — （文書に 1 つしか無い。`uid` は主キーにしない） | エクスポートする | あり | FR-024, FR-074 |
| ET-6 | `Calendar` | カレンダー 1 つ。稼働日と非稼働日を決める | `uid` | エクスポートする | あり | FR-054, FR-088 |
| ET-7 | `WeekDay` | 曜日ごとの稼働の定め（弱エンティティ） | 親のカレンダー ＋ 配列の位置 | エクスポートする | あり | FR-054, FR-088 |
| ET-8 | `Exception` | カレンダーの例外日（弱エンティティ） | 親のカレンダー ＋ 配列の位置 | エクスポートする | あり | FR-054, FR-088 |
| ET-19 | `WorkingTime` | 1 つの曜日か例外日の稼働の時間帯 1 本（弱エンティティ） | 親の曜日か例外日 ＋ 配列の位置 | エクスポートする | — | FR-054, FR-088 |
| ET-2 | `Task` | タスクは実績の日時を持たなければ未着手である。完了したタスクは、進捗の 5 つのキー（actualStart、actualStop、isSuspended、plannedResume、actualFinish）のうち actualStart と actualFinish だけを持つ。未完了で actualStart を持つタスクは actualStop も持つ。中断中のタスクだけが isSuspended に true を持ち、plannedResume を持つことができる。GRS は矛盾する組み合わせを断る。 | `uid` | エクスポートする | あり | FR-001, FR-004, FR-006, FR-010 |
| ET-3 | `PredecessorLink` | 依存 1 本（MSPDI の PredecessorLink）。**後続タスクの下に入れ子で持つ** | — （後続タスクの下での位置が表す） | エクスポートする | あり | FR-009 |
| ET-12 | `ImportOrigin` | ImportOrigin は、タスクがどの GRS JSON または MSPDI の合流元ファイルの、どのタスクから来たかを記録する。 | — （タスクの下での位置が表す） | **エクスポートしない** | — | FR-022, FR-056 |
| ET-9 | `Resource` | 担当 1 人（または 1 つの資源） | `uid` | エクスポートする | あり | FR-008, FR-099 |
| ET-10 | `Assignment` | どの担当がどのタスクに就くか | `uid` | エクスポートする | あり | FR-008 |
| ET-4 | `TaskGroup` | タスクグループ。1 本のタスクグループレーンと、タスクグループパネルの 1 行 | `id` | **エクスポートしない** | — | FR-004, FR-085 |
| ET-18 | `BaselineTask` | GRS は前回予定のタスクを uid で現在のタスクと対応付ける（`FR-015`）。 | `uid` | エクスポートする | — | FR-015 |
| ET-14 | `HighlightBox` | ハイライトボックス 1 つ。日付とタスクグループの範囲を囲む | `id` | **エクスポートしない** | — | FR-320, FR-322 |
| ET-13 | `CommentBox` | コメントボックス 1 つ。引出し線の付いた文の箱。線先は `leaderTarget` が持つ | `id` | **エクスポートしない** | — | FR-019, FR-097 |
| ET-22 | `LeaderTarget` | コメントボックスの線先。自由点・タスク・ハイライトボックスのどれかに立つ | — （コメントボックスの下での位置が表す） | **エクスポートしない** | — | FR-019, FR-323 |
| ET-16 | `DocumentStamp` | 文書刻印。データと文書が変わった時、保存した時、最後に編集した者 | — （文書に 1 つしか無い） | **エクスポートしない** | — | FR-063 |
| ET-23 | `Editor` | 最後に編集した者 | — （文書刻印の下での位置が表す） | **エクスポートしない** | — | FR-063 |
| ET-17 | `ChangeLogEntry` | 変更履歴の 1 項目。**会話そのものは保存しない**（`UC-013` の拡張 4a） | — （配列の位置） | **エクスポートしない** | — | UC-013, FR-024 |
| ET-24 | `Uid` | タスク・担当・割当・カレンダーの識別子（MSPDI UID と同じ整数） | — | **エクスポートしない** | — | FR-021 |
| ET-25 | `Uuid` | GRS だけが定めるオブジェクトの識別子（小文字の UUID） | — | **エクスポートしない** | — | FR-019, FR-024 |
| ET-26 | `Day` | 時刻の無い日付 | — | **エクスポートしない** | — | FR-320 |
| ET-27 | `Time` | 時刻（00:00:00 〜 23:59:59） | — | **エクスポートしない** | — | FR-054, FR-057 |
| ET-28 | `DateTime` | 時差を持たない地方の日付と時刻（MSPDI と同じ形） | — | **エクスポートしない** | — | FR-021, FR-024 |
| ET-29 | `UtcInstant` | UTC の時刻（秒まで） | — | **エクスポートしない** | — | FR-024, FR-063 |
| ET-30 | `StandardUtcOffset` | 標準時の UTC との差（夏時間を足さない） | — | **エクスポートしない** | — | FR-156 |
| ET-42 | `ProgressStatus` | 進捗ステータスの 5 つの値。並びは、昇順の並べ替えの順である | — | **エクスポートしない** | — | FR-010, FR-151 |
| ET-43 | `DiagnosisStatus` | 診断結果の 7 つの値。並びは、昇順の並べ替えの順である | — | **エクスポートしない** | — | FR-134, FR-151 |
| ET-31 | `MspdiValue` | 1 つの MSPDI の値（文字列・配列・子要素名をキーにするオブジェクト） | — | **エクスポートしない** | — | FR-021 |
| ET-32 | `Passthrough` | GRS は、MSPDI の子要素を MSPDI に書き戻すために要素名で持つ。GRS は MSPDI ファイルを読むとき、Work、Cost、StandardRate、タスクの CalendarUID のように MSPDI に書き戻さない要素を捨てる。ただし、GRS は、材料と費用の割り当ての Units と Work を残す。材料の割り当ての Work は、作業時間ではなく、使う量を表す。GRS は # で始まるキーを MSPDI に書かない。人と AI エージェントは # で始まるキーと値を維持する。project.grs.passthrough の Calendars、Tasks、Resources、Assignments は、それぞれ Calendar、Task、Resource、Assignment 以外の子要素だけを持つ。GRS は Calendar、Task、Resource、Assignment を scheduleData のリストに持つ。GRS は #ImportedOutlineNumber で親や階層の深さの変化を見つける。GRS は、親や階層の深さが変わったタスクと変更先の影響を受ける子孫、コードが重なるタスクの WBS と WBSLevel を作り直す。 | — | **エクスポートしない** | — | FR-021 |
| ET-15 | `MspdiElement` | MspdiElement は、GRS が実体として持たない MSPDI の要素 1 つを、子要素の名をキーにして持つ。GRS は Work や Cost のように MSPDI に書き戻さない子要素を捨てる。 | — | **エクスポートしない** | — | FR-021 |
| ET-33 | `ColorSide` | 色の片側（明るいテーマか暗いテーマ）の値 | — | **エクスポートしない** | — | FR-007 |
| ET-34 | `Color` | 色。テーマ色・パレットの名・自分で決めた色の 3 通り | — | **エクスポートしない** | — | FR-007, FR-041 |
| ET-35 | `TaskGroupColor` | タスクグループの色。`Color` から黒を除く | — | **エクスポートしない** | — | FR-042 |
| ET-36 | `Paint` | 塗り。色と不透明度 | — | **エクスポートしない** | — | FR-007 |
| ET-37 | `Stroke` | 枠線。色と不透明度と太さ | — | **エクスポートしない** | — | FR-007 |
| ET-38 | `ShapeStyle` | 図形の塗りと枠線 | — | **エクスポートしない** | — | FR-007 |
| ET-11 | `TaskStyle` | タスクの見せ方。形と塗りと枠線。タスクの `grs.style` に入れ子で持つ | — | **エクスポートしない** | — | FR-007, FR-083 |
| ET-44 | `TaskGroupTreeNode` | タスクグループの木の 1 つの要素。タスクグループの ID と、子のタスクグループだけを持つ | — | **エクスポートしない** | — | FR-004 |
| ET-39 | `TaskGroupStyle` | タスクグループの見せ方（色） | — | **エクスポートしない** | — | FR-042 |
| ET-40 | `HighlightBoxStyle` | ハイライトボックスの見せ方（角の丸み・塗り・枠線） | — | **エクスポートしない** | — | FR-322 |
| ET-41 | `CommentBoxStyle` | コメントボックスの見せ方（塗り・枠線・字） | — | **エクスポートしない** | — | FR-324 |

## 3. 関係

**Type**: SECTION

**表 T-057 — エンティティのあいだの関係**

| 行 ID | 親 | 子 | 多重度 | 何を表すか |
| --- | --- | --- | --- | --- |
| RL-1 | `Task` | `Task` | 0..n ─ 0..1 | 親タスクと子タスク（`parentTaskUid`）。循環を禁じる規則は 表 T-015a の `HM-4` と `FR-023` が持つ |
| RL-2 | `Task` | `PredecessorLink` | 1 ─ 0..n | この依存の後続（入れ子の位置が表す） |
| RL-3 | `PredecessorLink` | `Task` | 0..n ─ 1 | この依存の先行（`predecessorUid`） |
| RL-4 | `TaskGroup` | `TaskGroup` | 0..n ─ 0..1 | タスクグループの親子（`parentTaskGroupId`）。深さの上限は `FR-004` |
| RL-5 | `Task` | `TaskGroup` | 0..n ─ 1 | タスクが載るタスクグループ（`grs.taskGroupId`）。どのタスクもちょうど 1 つを指す |
| RL-7 | `TaskGroup` | `Task` | 0..n ─ 0..1 | タスクグループが代表する WBS のタスク（`representativeTaskUid`） |
| RL-8 | `Project` | `Calendar` | 1 ─ 0..1 | 文書の既定のカレンダー（`calendarUid`） |
| RL-10 | `Resource` | `Calendar` | 0..n ─ 0..1 | 交換相手の担当ごとのカレンダー（`calendarUid`） |
| RL-11 | `Calendar` | `Calendar` | 0..n ─ 0..1 | 継承元のカレンダー（`baseCalendarUid`） |
| RL-12 | `Calendar` | `WeekDay` | 1 ─ 0..n | 曜日ごとの稼働（弱エンティティ） |
| RL-13 | `Calendar` | `Exception` | 1 ─ 0..n | 例外日（弱エンティティ） |
| RL-14 | `Assignment` | `Task` | 0..n ─ 0..1 | 就くタスク（`taskUid`） |
| RL-15 | `Assignment` | `Resource` | 0..n ─ 0..1 | 就く担当（`resourceUid`） |
| RL-16 | `Task` | `TaskStyle` | 1 ─ 1 | タスクの見せ方（`grs.style` に入れ子） |
| RL-17 | `Task` | `ImportOrigin` | 1 ─ 0..1 | インポート元の記録（`grs.importOrigin` に入れ子） |
| RL-18 | `LeaderTarget` | `TaskGroup` | 0..n ─ 0..1 | 自由点の線先のタスクグループ（`taskGroupId`） |
| RL-19 | `HighlightBox` | `TaskGroup` | 0..n ─ 0..1 | 囲む範囲の最初のタスクグループ（`firstTaskGroupId`） |
| RL-20 | `HighlightBox` | `TaskGroup` | 0..n ─ 0..1 | 囲む範囲の最後のタスクグループ（`lastTaskGroupId`） |
| RL-22 | `Task` | `BaselineTask` | 0..1 ─ 0..1 | 前回予定との対応（`uid` の一致。参照ではない）。対応が無いものは描かない（`FR-015`） |
| RL-31 | `WeekDay` | `WorkingTime` | 1 ─ 0..n | 曜日の稼働の時間帯（弱エンティティ） |
| RL-32 | `Exception` | `WorkingTime` | 1 ─ 0..n | 例外日の稼働の時間帯（弱エンティティ） |
| RL-33 | `LeaderTarget` | `Task` | 0..n ─ 0..1 | タスクに吸着した線先（`taskUid`） |
| RL-34 | `LeaderTarget` | `HighlightBox` | 0..n ─ 0..1 | ハイライトボックスに吸着した線先（`highlightBoxId`） |
| RL-35 | `CommentBox` | `LeaderTarget` | 1 ─ 1 | コメントボックスの線先（`leaderTarget` に入れ子） |
| RL-36 | `TaskGroupTreeNode` | `TaskGroup` | 1 ─ 1 | 木の要素が指すタスクグループ。ファイルだけが持つ（`IMPS-2435`） |
| RL-23 | `Project` | `Passthrough` | 1 ─ 0..1 | MSPDI の値のうち GRS が使わないものの置き場（`grs.passthrough`） |
| RL-26 | `Calendar` | `Passthrough` | 1 ─ 0..1 | MSPDI の値のうち GRS が使わないものの置き場（`grs.passthrough`） |
| RL-27 | `WeekDay` | `Passthrough` | 1 ─ 0..1 | MSPDI の値のうち GRS が使わないものの置き場（`grs.passthrough`） |
| RL-28 | `Exception` | `Passthrough` | 1 ─ 0..1 | MSPDI の値のうち GRS が使わないものの置き場（`grs.passthrough`） |
| RL-24 | `Task` | `Passthrough` | 1 ─ 0..1 | MSPDI の値のうち GRS が使わないものの置き場（`grs.passthrough`） |
| RL-25 | `PredecessorLink` | `Passthrough` | 1 ─ 0..1 | MSPDI の値のうち GRS が使わないものの置き場（`grs.passthrough`） |
| RL-29 | `Resource` | `Passthrough` | 1 ─ 0..1 | MSPDI の値のうち GRS が使わないものの置き場（`grs.passthrough`） |
| RL-30 | `Assignment` | `Passthrough` | 1 ─ 0..1 | MSPDI の値のうち GRS が使わないものの置き場（`grs.passthrough`） |

## 4. 列

**Type**: SECTION

**表 T-058 — 列**

| 行 ID | エンティティ | 列 | 型 | 省略 | 鍵 | 出自 | 交換相手の要素 | 意味 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| AT-169 | `ScheduleDocument` | `$schema` | 文字列 | 可 | — | GRS | — | スキーマの所（URL）。最新の GRS スキーマの所（URL）。どの文書も同じ所を持つ |
| AT-170 | `ScheduleDocument` | `grsJsonVersion` | 文字列 | 否 | — | GRS | — | GRS JSON の形式のバージョン（semver の MAJOR.MINOR.PATCH）。形を壊す変更でメジャー、任意のキーを足すか値の幅を広げる変更でマイナー、スキーマの説明だけの変更でパッチを上げる（表 T-660 の `IMPS-1013`） |
| AT-171 | `ScheduleDocument` | `writerBuiltAt` | UTC の時刻 | 可 | — | GRS | — | ファイルを書いた GRS のビルドの UTC の秒までの時刻。この値はデバッグのためだけにある。GRS がファイルを読めるかどうかは、grsJsonVersion が示す。GRS を使わずにファイルを直す AI は、writerBuiltAt を変えない。新しいファイルを書く AI は、writerBuiltAt を書かない |
| AT-172 | `ScheduleDocument` | `documentStamp` | `DocumentStamp` | 可 | — | GRS | — | 文書刻印。GRS を使わずにファイルを直す AI は、lastEditedBy の type に "agent"、name に AI の名を書く。時計を読める AI は、documentUpdatedAt に今の UTC の時刻を書き、scheduleData を変えたときは scheduleDataUpdatedAt にも書く。時計を読めない AI は、2 つの時刻を変えない。fileSavedAt は GRS が保存するときに書くので、AI は fileSavedAt を変えない |
| AT-173 | `ScheduleDocument` | `documentSettings` | オブジェクト | 可 | — | GRS | — | 文書設定（下の「文書設定」）。GRS はキーを、効く範囲の広いものから狭いものの順に書く |
| AT-174 | `ScheduleDocument` | `scheduleData` | `ScheduleData` | 否 | — | GRS | — | スケジュールデータ（下の 2 つの群） |
| AT-175 | `ScheduleDocument` | `changeLogEntries` | `ChangeLogEntry[]` | 可 | — | GRS | — | 変更履歴。変更履歴は、人や AI がスケジュール文書の変更について書くメモで、古いものから並ぶ |
| AT-157 | `ScheduleData` | `scheduleDataTimeZone` | オブジェクト | 否 | — | GRS | — | データの日時の時差。GRS はこのゾーンを MSPDI へ書かない |
| AT-176 | `ScheduleData` | `scheduleDataTimeZone.utcOffset` | UTC との差 | 否 | — | GRS | — | UTC との差（"+09:00" の形。標準時の行だけ） |
| AT-143 | `ScheduleData` | `sourceFormat` | 列挙（3 値） | 可 | — | GRS | — | 元の形式 |
| AT-139 | `ScheduleData` | `importedTopTaskOutlineLevel` | 整数（0 以上） | 可 | — | Consume | — | インポートしたファイルのタスクが`OutlineLevel` を数え始める数（`FR-021`。プロジェクトの要約タスクは数えない —— 表 T-265 の `MR-4`）。エクスポートはこの数から書く。**既定は `1`** |
| AT-21 | `ScheduleData` | `documentMergeCount` | 整数（0 以上） | 可 | — | GRS | — | GRS は GRS JSON または MSPDI のファイルをスケジュール文書に合流させた回数を記録する。GRS は、ファイルを開いてスケジュール文書を置き換えた回数を数えない。**既定は `0`** |
| AT-20 | `ScheduleData` | `highestIssuedUid` | 整数（0〜2147483647） | 可 | — | GRS | — | 発番済みの `uid` の最大値。`GRS` は、複製（`FR-033`）の `uid` も `highestIssuedUid` に従って採る。ファイルにキーが無いときと、値がファイルの `uid` の最大より小さいときの読み方は、表 T-239 の `IMPS-2391` が持つ |
| AT-246 | `ScheduleData` | `delayDiagnosisSettings` | オブジェクト | 可 | — | GRS | — | 遅延診断の設定（`_assets/tbl-settings.md` の `S-633`・`S-487`・`S-674`・`S-675`）。診断の結果を決める値なので、見せ方の群ではなくスケジュールデータの群に書く。GRS の中では文書設定が同じ値を持つ（`IMPS-2439`） |
| AT-180 | `ScheduleData` | `project` | `Project` | 可 | — | GRS | — | プロジェクト（1 件）。scheduleData.project は、プロジェクト全体の値だけを持つ。MSPDI のリスト（calendars, tasks, resources, assignments）は、MSPDI のように project の中に入らず、scheduleData の中で project と並ぶ |
| AT-181 | `ScheduleData` | `calendars` | `Calendar[]` | 否 | — | GRS | — | カレンダーを 1 つ以上書く。GRS が稼働日を数えるカレンダーは、dayWorking が true の weekDays の項目を 1 つ以上持たなければならない。どちらかの決まりを破る GRS JSON ファイルを、GRS は開かない。GRS は、project.calendarUid が指すカレンダーのほかのカレンダーを、MSPDI へ書き戻すためだけに持つ |
| AT-182 | `ScheduleData` | `passthroughCalendars` | オブジェクトの配列 | 可 | — | Carry | — | GRS がカレンダーにしない MSPDI の要素 |
| AT-183 | `ScheduleData` | `passthroughCalendars.precedingCalendarUid` | 整数（`Uid`） | 可 | FK | Carry | — | 前にある、いちばん近いカレンダーの uid（先頭では書かない）。MSPDI でこの要素より前にある、calendars[] の中のいちばん近いカレンダーの uid。キーが無いと、その要素は先頭に来る。値が等しいときは、配列の順を保つ |
| AT-184 | `ScheduleData` | `passthroughCalendars.mspdiElement` | `MspdiElement` | 否 | — | Carry | — | MSPDI の要素（構造と名のまま） |
| AT-185 | `ScheduleData` | `tasks` | `Task[]` | 可 | — | GRS | — | タスク。スケジュールのタスク。各項目は 1 つのタスクか 1 つのマイルストーンである。親タスクは parentTaskUid が決め、親タスクが同じタスクは、配列に書いた順に上から並ぶ。GRS は、GRS JSON ファイルを開くとき、どのタスクの start と finish も書かれたとおりに保つ。GRS は、親タスクの日付を子タスクから計算せず、predecessorLinks に合わせてタスクを動かさない |
| AT-186 | `ScheduleData` | `passthroughTasks` | オブジェクトの配列 | 可 | — | Carry | — | passthroughTasks は、プロジェクトの要約タスクのように tasks[] に入らない MSPDI の Task 要素を持つ。 |
| AT-187 | `ScheduleData` | `passthroughTasks.precedingTaskUid` | 整数（`Uid`） | 可 | FK | Carry | — | 前にある、いちばん近いタスクの uid（先頭では書かない）。MSPDI でこの要素より前にある、tasks[] の中のいちばん近いタスクの uid。キーが無いと、その要素は先頭に来る。値が等しいときは、配列の順を保つ |
| AT-188 | `ScheduleData` | `passthroughTasks.mspdiElement` | `MspdiElement` | 否 | — | Carry | — | MSPDI の要素（構造と名のまま） |
| AT-189 | `ScheduleData` | `resources` | `Resource[]` | 可 | — | GRS | — | 担当。GRS は担当を担当リストウィンドウに並べ、各タスクの担当を担当ラベルに見せる |
| AT-190 | `ScheduleData` | `passthroughResources` | オブジェクトの配列 | 可 | — | Carry | — | passthroughResources は、resources[] に入らない MSPDI の Resource 要素を持つ。GRS は MSPDI に書き戻すためだけに Resource 要素を持つ。 |
| AT-191 | `ScheduleData` | `passthroughResources.precedingResourceUid` | 整数（`Uid`） | 可 | FK | Carry | — | 前にある、いちばん近い担当の uid（先頭では書かない）。MSPDI でこの要素より前にある、resources[] の中のいちばん近い担当の uid。キーが無いと、その要素は先頭に来る。値が等しいときは、配列の順を保つ |
| AT-192 | `ScheduleData` | `passthroughResources.mspdiElement` | `MspdiElement` | 否 | — | Carry | — | MSPDI の要素（構造と名のまま） |
| AT-193 | `ScheduleData` | `assignments` | `Assignment[]` | 可 | — | GRS | — | 割当 |
| AT-194 | `ScheduleData` | `passthroughAssignments` | オブジェクトの配列 | 可 | — | Carry | — | passthroughAssignments は、assignments[] に入らない MSPDI の Assignment 要素を持つ。例えば、プロジェクトの要約タスクを指す Assignment 要素が入る。GRS は、ResourceUID に -65535 を持つ Assignment 要素を、読み込む時に消す。MSPDI では -65535 が担当なしを表す。 |
| AT-195 | `ScheduleData` | `passthroughAssignments.precedingAssignmentUid` | 整数（`Uid`） | 可 | FK | Carry | — | 前にある、いちばん近い割当の uid（先頭では書かない）。MSPDI でこの要素より前にある、assignments[] の中のいちばん近い割当の uid。キーが無いと、その要素は先頭に来る。値が等しいときは、配列の順を保つ |
| AT-196 | `ScheduleData` | `passthroughAssignments.mspdiElement` | `MspdiElement` | 否 | — | Carry | — | MSPDI の要素（構造と名のまま） |
| AT-245 | `ScheduleData` | `taskGroupTree` | `TaskGroupTreeNode[]` | 否 | — | GRS | — | タスクグループの木。1 つの要素が 1 つのタスクグループで、taskGroupId でタスクグループを指し、children に子のタスクグループを入れ子で持つ。書いた順が、スケジュールキャンバスの上からの順である。taskGroups の全部の id を、木のどこかに 1 度ずつ書く。入れ子は深さ 5 までで、一番上の要素を深さ 1 と数える。どれかの決まりを破る GRS JSON ファイルを、GRS は開かない。GRS の中では `TaskGroup.parentTaskGroupId` と `TaskGroup.siblingIndex` が同じ意味を持つ（`IMPS-2435`） |
| AT-197 | `ScheduleData` | `taskGroups` | `TaskGroup[]` | 否 | — | GRS | — | タスクグループ。タスクグループはチャートの 1 行（タスクグループレーン）で、GRS は grs.taskGroupId でそのタスクグループを指すタスクを、すべてその行に描く。タスクグループの上下と入れ子は、taskGroups の順ではなく、taskGroupTree が持つ。タスクグループを 1 つ以上書く。タスクグループの無い GRS JSON ファイルを、GRS は開かない |
| AT-198 | `ScheduleData` | `baselineTasks` | `BaselineTask[]` | 可 | — | Consume | `Task/Baseline` | 前回予定はタスクの以前の開始と終了を持つ。GRS は前回予定を現在の予定と比べる。GRS は前回予定の日付を、MSPDI で対応する各タスクの Baseline 番号 0 に対応付ける（`FR-015`）。GRS は前回予定を置き換える前に利用者に確認する。GRS は同じ uid の現在のタスクの形で前回予定輪郭を描く。 |
| AT-199 | `ScheduleData` | `highlightBoxes` | `HighlightBox[]` | 可 | — | GRS | — | ハイライトボックス。ハイライトボックスは、タスクグループレーンズの中で、タスクグループの範囲にわたって日の範囲を示す矩形である |
| AT-200 | `ScheduleData` | `commentBoxes` | `CommentBox[]` | 可 | — | GRS | — | コメントボックス。タスクグループレーンズの中のコメントボックス。各コメントボックスの引出し線は、タスク、ハイライトボックス、または何にも付かない点を指す |
| AT-1 | `Project` | `uid` | 文字列（16 字以下） | 可 | — | Own | `Project/UID` | 一意な識別子（文字列）。プロジェクトの識別子。MSPDI の Project の UID と同じで、文字列で書く。MSPDI にもある物（タスク・担当・割当・カレンダー）は整数の uid を持ち、GRS だけが定める物（タスクグループ・ハイライトボックス・コメントボックス）は UUID の id を持つ |
| AT-2 | `Project` | `name` | 文字列（255 字以下） | 可 | — | Own | `Project/Name` | プロジェクト名 —— 画面には出さない（交換形式の `Project/Name` を持ち運ぶ値であり、画面の文書名は `title`） |
| AT-3 | `Project` | `title` | 文字列（512 字以下） | 可 | — | Own | `Project/Title` | タイトル。プロジェクトの題。GRS はこれをプロジェクトタイトルとして見せる |
| AT-4 | `Project` | `subject` | 文字列（512 字以下） | 可 | — | Own | `Project/Subject` | 件名 |
| AT-5 | `Project` | `category` | 文字列（512 字以下） | 可 | — | Own | `Project/Category` | 分類 |
| AT-6 | `Project` | `company` | 文字列（512 字以下） | 可 | — | Own | `Project/Company` | 会社名 |
| AT-7 | `Project` | `manager` | 文字列（512 字以下） | 可 | — | Own | `Project/Manager` | 管理者名 |
| AT-8 | `Project` | `author` | 文字列（512 字以下） | 可 | — | Own | `Project/Author` | 作成者。最後に書いた者ではない |
| AT-9 | `Project` | `creationDate` | 日時 | 可 | — | Own | `Project/CreationDate` | 作った日時。GRS は新しいスケジュール文書を作るとき、作った瞬間を書く |
| AT-10 | `Project` | `revision` | 整数 | 可 | — | Own | `Project/Revision` | ⚠️ 交換相手の保存回数。`documentStamp` の 2 つの刻とは別物 |
| AT-12 | `Project` | `startDate` | 日時 | 可 | — | Own | `Project/StartDate` | プロジェクトの開始日 |
| AT-18 | `Project` | `calendarUid` | 整数（`Uid`） | 可 | FK | Consume | `Project/CalendarUID` | 稼働日を数えるカレンダー。キーが無いとき、GRS は isBaseCalendar が true の最初のカレンダーを使い、true のカレンダーが無ければ組み込みの月曜〜金曜のカレンダーを使う。calendarUid には、calendars[] にあるカレンダーの uid を書く。どの uid にも当たらない calendarUid を持つ GRS JSON ファイルを、GRS は開かない。組み込みのカレンダーは、calendars が無い事を補わない。GRS は、カレンダーの無い GRS JSON ファイルを開かない |
| AT-154 | `Project` | `defaultStartTime` | 時刻 | 可 | — | Own | `Project/DefaultStartTime` | 既定の開始時刻。GRS は、GRS が日単位で決める開始に、この時刻を付ける。キーが無いとき、GRS は 08:00:00 を使う |
| AT-155 | `Project` | `defaultFinishTime` | 時刻 | 可 | — | Own | `Project/DefaultFinishTime` | GRS は日単位で決めるタスクと前回予定の終了日、実績終了日、実績最終日、期限、基準日に既定の終了時刻を使う。GRS はマイルストーンの開始日、実績開始日、再開予定日にも終了時刻を使う。GRS は既定の終了時刻を省いた文書に `S-483` を使う。終了時刻が `00:00:00` のとき、タスクの終了日・実績終了日・実績最終日・前回予定の終了は、仕事を含む最後の日の翌日の `00:00:00` と書く。例えば、1/8 まで続くタスクの終了日は 1/9 の `00:00:00` であり、1/8 の `00:00:00` と書くとバーは 1/7 で終わる。マイルストーンのすべての日付・期限・基準日には翌日を使わず、1/8 のマイルストーンは 1/8 の `00:00:00` と書く（`IMPS-909`）。 |
| AT-14 | `Project` | `minutesPerDay` | 整数 | 可 | — | Own | `Project/MinutesPerDay` | 1 日の稼働の分。キーが無いとき、GRS は 480 を使う。1 日の稼働時間の合計がこの値と違うとき、GRS は開くときに警告する |
| AT-15 | `Project` | `minutesPerWeek` | 整数 | 可 | — | Own | `Project/MinutesPerWeek` | 1 週あたりの分数 |
| AT-16 | `Project` | `daysPerMonth` | 整数 | 可 | — | Own | `Project/DaysPerMonth` | 1 か月あたりの日数 |
| AT-17 | `Project` | `weekStartDay` | 整数（列挙 7 値） | 可 | — | Own | `Project/WeekStartDay` | 週の始まりの曜日。カレンダーではなくここが置き場である（`FR-088`）。**`0` が日曜で、土曜の `6` まで 1 ずつ増える**（正は Chapter 6.2 が指す公式 XSD）。⛔ **`WeekDay.dayType` とは番号が 1 ずれる** —— 同じ曜日が別の数で書かれる。**既定は `1`** |
| AT-13 | `Project` | `statusDate` | 日時 | 可 | — | Own | `Project/StatusDate` | 基準日。GRS はこの日時に基準日線を描き、この日について遅延診断を行う。statusDate が無いとき、GRS は基準日線を描かず、遅延診断は動かない |
| AT-201 | `Project` | `grs` | オブジェクト | 可 | — | GRS | — | GRS の値 |
| AT-22 | `Project` | `grs.passthrough` | `Passthrough` | 否 | — | Carry | — | 持ち越した MSPDI の値（MSPDI の構造と名のまま） |
| AT-63 | `Calendar` | `uid` | 整数（`Uid`） | 否 | PK | Own | `Calendars/Calendar/UID` | カレンダーの識別子 |
| AT-64 | `Calendar` | `name` | 文字列（512 字以下） | 可 | — | Own | `Calendars/Calendar/Name` | カレンダーの名前 |
| AT-65 | `Calendar` | `isBaseCalendar` | 真偽 | 可 | — | Own | `Calendars/Calendar/IsBaseCalendar` | 基準のカレンダーか。project.calendarUid のキーが無いとき、GRS は isBaseCalendar が true の最初のカレンダーを使う。**既定は `false`** |
| AT-66 | `Calendar` | `baseCalendarUid` | 整数（`Uid`） | 可 | FK | Consume | `Calendars/Calendar/BaseCalendarUID` | 受け継ぐ元のカレンダー。GRS はこの値を書き戻すが、受け継がない。GRS は、このカレンダーが並べる日だけを数える |
| AT-202 | `Calendar` | `grs` | オブジェクト | 可 | — | GRS | — | GRS の値 |
| AT-68 | `Calendar` | `grs.passthrough` | `Passthrough` | 否 | — | Carry | — | 持ち越した MSPDI の値 |
| AT-70 | `Calendar` | `weekDays` | `WeekDay[]` | 可 | — | Consume | `Calendars/Calendar/WeekDays/WeekDay` | **曜日ごとの稼働**（表 T-053 の `DF-1`） |
| AT-71 | `Calendar` | `exceptions` | `Exception[]` | 可 | — | Consume | `Calendars/Calendar/Exceptions/Exception` | **例外日**（表 T-053 の `DF-1`）。`Exceptions` の無い MSPDI では `WeekDays/WeekDay`（`DayType` が `0`）からも読む（表 T-606 の `IMPS-2116`） |
| AT-73 | `WeekDay` | `dayType` | 整数（列挙 7 値） | 否 | — | Own | `Calendars/Calendar/WeekDays/WeekDay/DayType` | 曜日。**`1` が日曜で、土曜の `7` まで 1 ずつ増える**（正は Chapter 6.2 が指す公式 XSD）。⚠️ **`0` は例外日を表すので本列は採らない** —— 例外日は `Exception` が持つ。⛔ **`Project.weekStartDay` とは番号が 1 ずれる** —— 交換相手が列ごとに別の体系を使っている。 |
| AT-74 | `WeekDay` | `dayWorking` | 真偽 | 可 | — | Own | `Calendars/Calendar/WeekDays/WeekDay/DayWorking` | 稼働日か。**既定は `false`** |
| AT-203 | `WeekDay` | `grs` | オブジェクト | 可 | — | GRS | — | GRS の値 |
| AT-75 | `WeekDay` | `grs.passthrough` | `Passthrough` | 否 | — | Carry | — | 持ち越した MSPDI の値 |
| AT-158 | `WeekDay` | `workingTimes` | `WorkingTime[]` | 可 | — | Consume | `Calendars/Calendar/WeekDays/WeekDay/WorkingTimes/WorkingTime` | 稼働の時間帯。workingTimes の無い稼働日では、GRS は 08:00-12:00 と 13:00-17:00 を使う。稼働しない日では、GRS は workingTimes を MSPDI のために保ち、稼働時間を数えない |
| AT-78 | `Exception` | `name` | 文字列（512 字以下） | 可 | — | Own | `Calendars/Calendar/Exceptions/Exception/Name` | 例外の名前 |
| AT-79 | `Exception` | `fromDate` | 日時 | 可 | — | Own | `…/Exception/TimePeriod/FromDate` | 繰り返しの無い例外日（`AT-82`）では、`toDate` までが実日付の範囲（`00:00:00` 〜 `23:59:00`）であり、その日の時間帯を `workingTimes` で置き換える（`01-04-requirements.md` の `FR-088` の 表 T-344 の `WC-4`）。⚠️ 繰り返しの例外日では繰り返しの起点であって実日付の範囲ではない |
| AT-80 | `Exception` | `toDate` | 日時 | 可 | — | Own | `…/Exception/TimePeriod/ToDate` | 同上（範囲の終わり） |
| AT-81 | `Exception` | `dayWorking` | 真偽 | 可 | — | Own | `…/Exception/DayWorking` | 稼働日か。**既定は `false`** |
| AT-82 | `Exception` | `type` | 整数（列挙 9 値） | 可 | — | Consume | `…/Exception/Type` | 例外の繰り返し方（判別子ではない）。GRS は一度きりの例外だけで稼働日を数える: type 9、type なし、または period が 1 か period なしの type 1。新しい例外は 1 を取る |
| AT-204 | `Exception` | `period` | 整数（1 以上） | 可 | — | Own | `…/Exception/Period` | 繰り返しの間隔 |
| AT-205 | `Exception` | `grs` | オブジェクト | 可 | — | GRS | — | GRS の値 |
| AT-83 | `Exception` | `grs.passthrough` | `Passthrough` | 否 | — | Carry | — | 持ち越した MSPDI の値 |
| AT-159 | `Exception` | `workingTimes` | `WorkingTime[]` | 可 | — | Consume | `…/Exception/WorkingTimes/WorkingTime` | 稼働の時間帯。稼働する例外では、これらの時間帯が曜日の時間帯に代わる。workingTimes の無い稼働する例外は、08:00-12:00 と 13:00-17:00 を使う。稼働しない例外では、GRS は workingTimes を MSPDI のために保ち、稼働時間を数えない |
| AT-161 | `WorkingTime` | `fromTime` | 時刻 | 可 | — | Own | `…/WorkingTimes/WorkingTime/FromTime` | 時間帯の始まり（`xsd:time` の字面、1 分の単位） |
| AT-162 | `WorkingTime` | `toTime` | 時刻 | 可 | — | Own | `…/WorkingTimes/WorkingTime/ToTime` | 時間帯の終わり（`xsd:time` の字面、1 分の単位）。⭐ `00:00:00` は 24:00（その日の終わり）と読む（`05-07-design.md` の 表 T-220 の `IV-24`）。`00:00:00` 〜 `00:00:00` の 1 本は 1 日の全部であり、24 時間稼働のカレンダーは、稼働する曜日ごとにこの 1 本を持つ |
| AT-24 | `Task` | `uid` | 整数（`Uid`） | 否 | PK | Own | `Task/UID` | 文書内で一意・不変。**値から意味を読まない** |
| AT-27 | `Task` | `name` | 文字列（1〜512 字） | 可 | — | Own | `Task/Name` | タスク名 |
| AT-28 | `Task` | `start` | 日時 | 否 | — | Consume | `Task/Start` | GRS は Start を予定開始日として読む。GRS は表 T-764 に従って Start を書く。 |
| AT-29 | `Task` | `finish` | 日時 | 否 | — | Consume | `Task/Finish` | GRS は Finish を予定終了日として読む。GRS は表 T-764 に従って Finish を書く。 |
| AT-141 | `Task` | `actualStop` | 日時 | 可 | — | Consume | `Task/Stop` | GRS は進行中と中断中のタスクの実績最終日を記録する（`IMPS-395`）。 |
| AT-37 | `Task` | `plannedResume` | 日時 | 可 | — | Consume | `Task/Resume` | GRS は中断中のタスクの再開予定日が決まっているときだけ再開予定日を記録する。 |
| AT-38 | `Task` | `isSuspended` | 真偽 | 可 | — | Consume | `Task/Resume` | 中断中のタスクだけが isSuspended を持つ。GRS は MSPDI へのエクスポートで Resume と ResumeValid を省く。MSPDI ファイルはタスクの中断を記録しないため、GRS は MSPDI ファイルを読み戻すとタスクを進行中として扱う。 |
| AT-30 | `Task` | `milestone` | 真偽 | 可 | — | Own | `Task/Milestone` | マイルストーンか。**既定は `false`** |
| AT-34 | `Task` | `actualStart` | 日時 | 可 | — | Consume | `Task/ActualStart` | GRS は着手後のタスクの実績開始日を記録する。 |
| AT-36 | `Task` | `actualFinish` | 日時 | 可 | — | Own | `Task/ActualFinish` | GRS は完了したタスクだけに実績終了日を記録する。 |
| AT-31 | `Task` | `deadline` | 日時 | 可 | — | Own | `Task/Deadline` | 期限 |
| AT-206 | `Task` | `hyperlink` | 文字列（1〜512 字） | 可 | — | Own | `Task/Hyperlink` | リンクのタイトル |
| AT-207 | `Task` | `hyperlinkAddress` | 文字列（1〜2048 字） | 可 | — | Own | `Task/HyperlinkAddress` | リンク先の URL |
| AT-32 | `Task` | `notes` | 文字列（1〜65535 字） | 可 | — | Own | `Task/Notes` | 備考 |
| AT-25 | `Task` | `parentTaskUid` | 整数（`Uid`） | 可 | FK | Consume | — | 親タスク。交換相手には対応要素が無く、深さと出現順から起こす |
| AT-26 | `Task` | `siblingIndex` | 整数（0 以上） | 可 | — | Consume | — | 兄弟の中で何番目か（0 から）。GRS は、値の小さいタスクから上に並べ、同じ値なら配列の順を保ち、siblingIndex の無い兄弟を最後に配列の順で並べる。GRS の中だけが持ち、ファイルには書かない。GRS は、ファイルを読むときに tasks の順から 0, 1, 2 と隙間なく作る（`IMPS-2435`） |
| AT-208 | `Task` | `grs` | オブジェクト | 否 | — | GRS | — | タスクに付く GRS の値 |
| AT-40 | `Task` | `grs.startSlopeElapsedMinutes` | 整数（0 以上） | 可 | — | Consume | `Task/ExtendedAttribute` | startSlopeElapsedMinutes は開始のスロープの経過時間を分で表す。GRS は予定バーの開始の端を内側へ、開始から終了の向きに傾け、スケジュールを変えずに確定していない開始を示す。経過時間は夜、週末、休日も含み、1 日は 1440 分になる。startSlopeElapsedMinutes と finishSlopeElapsedMinutes の和は、start から finish までの経過時間を分で数えた値を超えてはならない。GRS は矩形と矢羽根にだけスロープを描く。開始にスロープが無いとき、書き手はキーを省く。矢羽根では、0 が平らな開始の端を表し、キーの省略が通常のくぼみを表す。 |
| AT-41 | `Task` | `grs.finishSlopeElapsedMinutes` | 整数（0 以上） | 可 | — | Consume | `Task/ExtendedAttribute` | finishSlopeElapsedMinutes は終了のスロープの経過時間を分で表す。GRS は予定バーの終了の端を内側へ、終了から開始の向きに傾け、スケジュールを変えずに確定していない終了を示す。startSlopeElapsedMinutes の規則は finishSlopeElapsedMinutes にも当てはまる。矢羽根では、0 が平らな終了の端を表し、キーの省略が通常の先端を表す。 |
| AT-244 | `Task` | `grs.aiUsageNote` | 文字列（1〜1024 字） | 可 | — | GRS | — | AI Usage Note。AI の使用量と料金の見積もりや実績を自由に書く欄（改行可） |
| AT-209 | `Task` | `grs.style` | `TaskStyle` | 否 | — | GRS | — | 見た目（型 TaskStyle） |
| AT-61 | `Task` | `grs.taskGroupId` | 文字列（UUID） | 否 | FK | GRS | — | 載せるタスクグループ |
| AT-210 | `Task` | `grs.importOrigin` | `ImportOrigin` | 可 | — | GRS | — | インポート元の控え（型 ImportOrigin。インポートしたタスクだけ）。GRS で作ったタスクは importOrigin を持たない |
| AT-43 | `Task` | `grs.passthrough` | `Passthrough` | 可 | — | Carry | — | GRS は `IMPS-878` に従って持ち回るタスクの値を要素名で引く（`ET-32`）。GRS は `FR-057` が作り直す値と省く値の原値を戻さない。 |
| AT-42 | `Task` | `predecessorLinks` | `PredecessorLink[]` | 可 | — | Consume | `Task/PredecessorLink` | 先行への結び付き |
| AT-45 | `PredecessorLink` | `predecessorUid` | 整数（`Uid`） | 否 | FK | Consume | `PredecessorLink/PredecessorUID` | 先行タスク。**後続は入れ子の位置が表す** |
| AT-46 | `PredecessorLink` | `type` | 整数（列挙 4 値） | 否 | — | Consume | `PredecessorLink/Type` | 依存の種類（判別子ではない） |
| AT-47 | `PredecessorLink` | `linkLag` | 整数 | 可 | — | Consume | `PredecessorLink/LinkLag` | ラグ。**単位は `lagFormat` が何であっても 0.1 分である**（`mspdi_pj12.xsd:2196`〜`2198` の `LinkLag`） —— `lagFormat` は表示の単位だけを言い（同 `:2201`〜`2203`）、稼働日で表す形（`7`）では 1 日が `Project.minutesPerDay` 分（空なら `_assets/tbl-settings.md` の `S-128`）である |
| AT-48 | `PredecessorLink` | `lagFormat` | 整数（列挙 24 値） | 可 | — | Consume | `PredecessorLink/LagFormat` | ラグを見せる単位。値と記号は交換相手の XSD の列挙（`mspdi_pj12.xsd:2203`）が持つ。⭐ `GRS` が解するのは `7`（稼働日）・`5`（時）・`3`（分）である —— ほかの値は読んで保ち、見せるだけにする（`FR-009`） |
| AT-211 | `PredecessorLink` | `grs` | オブジェクト | 可 | — | GRS | — | GRS の値 |
| AT-49 | `PredecessorLink` | `grs.passthrough` | `Passthrough` | 否 | — | Carry | — | 持ち越した MSPDI の値 |
| AT-106 | `ImportOrigin` | `sourceProjectUid` | 文字列（16 字以下） | 可 | — | GRS | — | 元のファイルの Project の UID |
| AT-107 | `ImportOrigin` | `sourceTaskUid` | 整数（0〜2147483647） | 否 | — | GRS | — | 元のファイルでの、このタスクの UID。GRS がインポートしたタスクに新しい uid を付けることがあるので、この値は uid と違うことがある |
| AT-109 | `ImportOrigin` | `importSessionId` | 文字列（UUID） | 否 | — | GRS | — | importSessionId は、タスクを含むファイルを最後に合流させたときの id を表す。GRS は合流ごとに新しい importSessionId を 1 つ作る。同じ合流のタスクは同じ importSessionId を持つ。GRS は importSessionId を書くが、importSessionId を読まない。 |
| AT-108 | `ImportOrigin` | `documentMergeCountWhenLastIncluded` | 整数（1 以上） | 否 | — | GRS | — | GRS は、タスクを含むファイルを最後に合流させたときの scheduleData.documentMergeCount を写す。控えの値が現在の合流回数を下回るとき、最新の合流元ファイルはタスクを含まない。 |
| AT-85 | `Resource` | `uid` | 整数（`Uid`） | 否 | PK | Own | `Resource/UID` | 担当の識別子 |
| AT-86 | `Resource` | `name` | 文字列（512 字以下） | 可 | — | Own | `Resource/Name` | 担当名 |
| AT-87 | `Resource` | `type` | 整数（列挙 2 値） | 可 | — | Own | `Resource/Type` | 資材か作業か（判別子ではない）。番号に関わらず、どの担当も同じキーを持つ |
| AT-88 | `Resource` | `isCostResource` | 真偽 | 可 | — | Own | `Resource/IsCostResource` | 費用資源か。**既定は `false`** |
| AT-89 | `Resource` | `calendarUid` | 整数（`Uid`） | 可 | FK | Consume | `Resource/CalendarUID` | 交換相手の担当ごとのカレンダー。稼働日の数え上げには使わない（`FR-054`） |
| AT-212 | `Resource` | `grs` | オブジェクト | 可 | — | GRS | — | GRS の値 |
| AT-90 | `Resource` | `grs.passthrough` | `Passthrough` | 否 | — | Carry | — | 持ち越した MSPDI の値 |
| AT-92 | `Assignment` | `uid` | 整数（`Uid`） | 否 | PK | Own | `Assignment/UID` | 割当の識別子 |
| AT-93 | `Assignment` | `taskUid` | 整数（`Uid`） | 可 | FK | Consume | `Assignment/TaskUID` | 就くタスク |
| AT-94 | `Assignment` | `resourceUid` | 整数（`Uid`） | 可 | FK | Consume | `Assignment/ResourceUID` | 就く担当 |
| AT-213 | `Assignment` | `grs` | オブジェクト | 可 | — | GRS | — | GRS の値 |
| AT-95 | `Assignment` | `grs.passthrough` | `Passthrough` | 否 | — | Carry | — | 持ち越した MSPDI の値 |
| AT-51 | `TaskGroup` | `id` | 文字列（UUID） | 否 | PK | GRS | — | タスクグループの識別子 |
| AT-53 | `TaskGroup` | `name` | 文字列（1〜512 字） | 可 | — | GRS | — | タスクグループ名 |
| AT-52 | `TaskGroup` | `parentTaskGroupId` | 文字列（UUID） | 可 | FK | GRS | — | 親のタスクグループ（最上位では持たない）。キーが無いとき、タスクグループは最上位のタスクグループ（深さ 1）である。深さの上限は 5 である。GRS の中と命令だけが持ち、ファイルでは `ScheduleData.taskGroupTree` が親子を持つ（`IMPS-2435`） |
| AT-55 | `TaskGroup` | `siblingIndex` | 整数（0 以上） | 可 | — | GRS | — | 兄弟の中で何番目か（0 から）。GRS は、値の小さいタスクグループから上に並べ、同じ値なら配列の順を保ち、siblingIndex の無い兄弟を最後に配列の順で並べる。GRS の中と命令だけが持ち、ファイルでは `ScheduleData.taskGroupTree` に書いた順が上からの順である（`IMPS-2435`） |
| AT-58 | `TaskGroup` | `style` | `TaskGroupStyle` | 可 | — | GRS | — | 見た目（型 TaskGroupStyle）。style が無いとき、GRS はタスクグループレーンに色を付けない |
| AT-59 | `TaskGroup` | `minHeightPx` | 整数（1 以上） | 可 | — | GRS | — | タスクグループの最小の高さ。表示の倍率 100 のときの画面の px（縦のズームでは伸び縮みしない）。描くときに掛ける比は `FR-039` の 表 T-252 の `DS-13`、欄の出し方は `FR-042` の 表 T-338 が持つ。ファイルでは `documentSettings.taskGroupDisplaySettings`（`_assets/tbl-settings.md` の `S-673`）が持つ |
| AT-54 | `TaskGroup` | `representativeTaskUid` | 整数（`Uid`） | 可 | FK | GRS | — | この帯を代表する WBS のタスク。このタスクグループが代表する WBS のタスクの uid |
| AT-214 | `TaskGroup` | `hyperlinkAddress` | 文字列（1〜2048 字） | 可 | — | GRS | — | リンク先の URL |
| AT-215 | `TaskGroup` | `hyperlink` | 文字列（1〜512 字） | 可 | — | GRS | — | リンクのタイトル。タスクグループのリンクのタイトルで、アドレスではない |
| AT-153 | `TaskGroup` | `showMode` | 列挙（4 値） | 可 | — | GRS | — | この帯を出すかの意図（書かなければ automatic。hidden と hiddenUntilZoomIn は配下も隠す）。このタスクグループについて人が望むこと。"shown": 祖先がこのタスクグループを隠さない限り、GRS はどの深さでもこのタスクグループを描く。"hidden": GRS はこのタスクグループと配下のすべてのタスクグループを隠す。"automatic": GRS は、automaticallyShownDepth、ピン、見えている配下のタスクグループへの道から決める。"hiddenUntilZoomIn": 次の縦のズームインまで、GRS はこのタスクグループと配下のすべてのタスクグループを隠す。⭐ ファイルでは `documentSettings.taskGroupDisplaySettings`（`_assets/tbl-settings.md` の `S-673`）が持つ。ファイルは automatic を持たない —— 指定が無いことが automatic を表す。命令の automatic は「指定を消す」を意味する（`IMPS-2436`）。**既定は `'automatic'`** |
| AT-144 | `TaskGroup` | `allowedEditorIds` | 文字列の配列（1 つ以上。各 1〜512 字） | 可 | — | GRS | — | タスクグループの編集を許したユーザーとグループの ID。例はメールアドレス。ユーザー本人か、ユーザーが所属するグループが allowedEditorIds に入っているときだけ、ユーザーは、タスクグループと、タスクグループに載るタスクと、allowedEditorIds を編集できる。allowedEditorIds が無ければ、だれでも編集できる。現在の版の GRS は、使っている人がだれかを確かめられないので、タスクグループが allowedEditorIds を持つ間、どのユーザーの編集も（allowedEditorIds に入っているユーザーの編集も）、どの AI の編集も断る。例外として、タスクグループを別の場所へ移すことと、行の見え方（表示の方法、高さの下限、ピン止め）を変えることは、だれでもできる |
| AT-134 | `BaselineTask` | `uid` | 整数（`Uid`） | 否 | PK | Consume | `Task/UID` | 重ねる相手での識別子。**現在の文書のタスクとはこの一致で対応づける**（`FR-015`） |
| AT-135 | `BaselineTask` | `name` | 文字列（1〜512 字） | 可 | — | GRS | — | タスク名 |
| AT-136 | `BaselineTask` | `start` | 日時 | 否 | — | Consume | `Task/Baseline/Start` | 前回予定の開始 |
| AT-137 | `BaselineTask` | `finish` | 日時 | 否 | — | Consume | `Task/Baseline/Finish` | 前回予定の終了 |
| AT-138 | `BaselineTask` | `milestone` | 真偽 | 可 | — | GRS | — | マイルストーンとして描くか。**既定は `false`** |
| AT-116 | `HighlightBox` | `id` | 文字列（UUID） | 否 | PK | GRS | — | 注記の識別子 |
| AT-216 | `HighlightBox` | `style` | `HighlightBoxStyle` | 否 | — | GRS | — | 見た目（型 HighlightBoxStyle） |
| AT-117 | `HighlightBox` | `firstDay` | 日付 | 否 | — | GRS | — | 最初の日。scheduleData.scheduleDataTimeZone のタイムゾーンでの、ハイライトボックスが覆う最初の日 |
| AT-118 | `HighlightBox` | `lastDay` | 日付 | 否 | — | GRS | — | 最後の日 |
| AT-119 | `HighlightBox` | `firstTaskGroupId` | 文字列（UUID） | 否 | FK | GRS | — | 覆う最初の帯（両端を含む）。ハイライトボックスは、タスクグループの木の順で lastTaskGroupId までのすべてのタスクグループを覆い、両端を含む |
| AT-120 | `HighlightBox` | `lastTaskGroupId` | 文字列（UUID） | 否 | FK | GRS | — | 覆う最後の帯（両端を含む） |
| AT-110 | `CommentBox` | `id` | 文字列（UUID） | 否 | PK | GRS | — | 注記の識別子 |
| AT-112 | `CommentBox` | `text` | 文字列（1〜65535 字） | 可 | — | GRS | — | 本文。「コメント」と略さない（`U-14`） |
| AT-217 | `CommentBox` | `style` | `CommentBoxStyle` | 否 | — | GRS | — | 見た目（型 CommentBoxStyle） |
| AT-218 | `CommentBox` | `leaderTarget` | `LeaderTarget` | 否 | — | GRS | — | 引出し線の先。スケジュールデータに無い先をファイルが指すとき、GRS は引出し線を描かない |
| AT-115 | `CommentBox` | `bodyOffsetPx` | オブジェクト | 否 | — | GRS | — | 留めた点から本文の左下隅までのずれ（`FR-019`） |
| AT-219 | `CommentBox` | `bodyOffsetPx.dx` | 数値 | 否 | — | GRS | — | 横のずれ |
| AT-220 | `CommentBox` | `bodyOffsetPx.dy` | 数値 | 否 | — | GRS | — | 縦のずれ。正の値は箱を下へ動かす |
| AT-221 | `CommentBox` | `hyperlinkAddress` | 文字列（1〜2048 字） | 可 | — | GRS | — | リンク先の URL |
| AT-222 | `CommentBox` | `hyperlink` | 文字列（1〜512 字） | 可 | — | GRS | — | リンクのタイトル。コメントボックスのリンクのタイトルで、アドレスではない |
| AT-223 | `LeaderTarget` | `type` | 列挙（3 値） | 否 | — | GRS | — | 判別子 |
| AT-113 | `LeaderTarget` | `dateTime` | 日時 | 可 | — | GRS | — | 時点（freePoint） |
| AT-114 | `LeaderTarget` | `taskGroupId` | 文字列（UUID） | 可 | FK | GRS | — | 線先の自由点のタスクグループ（freePoint）。type が "freePoint" のときだけ書く |
| AT-163 | `LeaderTarget` | `taskGroupTopOffsetPercent` | 数値（0〜100） | 可 | — | GRS | — | 帯の中の高さ（上の縁から %）（freePoint）。type が "freePoint" のときだけ書く。線先がそのタスクグループレーンの上の縁からどれだけ下にあるか（レーンの高さに対する %） |
| AT-164 | `LeaderTarget` | `taskUid` | 整数（`Uid`） | 可 | FK | GRS | — | タスク（task） |
| AT-165 | `LeaderTarget` | `snapPart` | 列挙（3 値） | 可 | — | GRS | — | 吸着する図形の部分（task）。type が "task" のときだけ書く。マイルストーンでは "milestoneMark"、ほかのタスクでは "planBar" か "actualBar" |
| AT-166 | `LeaderTarget` | `highlightBoxId` | 文字列（UUID） | 可 | FK | GRS | — | 箱（highlightBox） |
| AT-167 | `LeaderTarget` | `snapPoint` | 列挙（8 値） | 可 | — | GRS | — | 吸着する 8 点の 1 つ（task・highlightBox） |
| AT-127 | `DocumentStamp` | `scheduleDataUpdatedAt` | UTC の時刻 | 可 | — | GRS | — | スケジュールデータの群が動いた刻。動かす条件は `FR-063`。**監視（`AG-6`）が見るのはこれだけである** |
| AT-129 | `DocumentStamp` | `documentUpdatedAt` | UTC の時刻 | 可 | — | GRS | — | 文書が変わった時（UTC）。スケジュール文書の最後の変更。documentSettings の変更も含む |
| AT-140 | `DocumentStamp` | `fileSavedAt` | UTC の時刻 | 可 | — | GRS | — | 保存した時（UTC。初めて保存するまでは無い）。最初の保存まで、このキーは無い |
| AT-128 | `DocumentStamp` | `lastEditedBy` | `Editor` | 否 | — | GRS | — | 最後に編集した者（型 Editor） |
| AT-224 | `Editor` | `type` | 列挙（3 値） | 否 | — | GRS | — | 判別子。"template": まだ誰も編集していないので、スケジュール文書は GRS に付いてくるテンプレートのままである |
| AT-225 | `Editor` | `name` | 文字列（1〜512 字） | 可 | — | GRS | — | 編集した者の名（agent は AI が名乗った名、user は GRS が知るときだけ）。編集者の名。"agent" では、AI が名乗る名を示す。"user" では、GRS が名を知るときだけ、その人の名を示す |
| AT-133 | `ChangeLogEntry` | `changedAt` | UTC の時刻 | 否 | — | GRS | — | そのバージョンの時刻 |
| AT-131 | `ChangeLogEntry` | `changedBy` | オブジェクト | 可 | — | GRS | — | 変更した者 |
| AT-226 | `ChangeLogEntry` | `changedBy.editorType` | 列挙（2 値） | 否 | — | GRS | — | 書き手の種類（GRS が自動で書く。判別子ではない）。GRS がこの値を入れる |
| AT-227 | `ChangeLogEntry` | `changedBy.name` | 文字列（1〜512 字） | 可 | — | GRS | — | 人が打った名か、AI が名乗った名。編集者の名。この名は、人が打った名か、AI が名乗った名である |
| AT-228 | `ChangeLogEntry` | `affectedArea` | 文字列（1〜512 字） | 可 | — | GRS | — | 及んだ部分 |
| AT-132 | `ChangeLogEntry` | `changeDescription` | 文字列（1〜65535 字） | 可 | — | GRS | — | なぜそう変えたか（`UC-013`） |
| AT-229 | `ChangeLogEntry` | `reason` | 文字列（1〜65535 字） | 可 | — | GRS | — | 理由 |
| AT-230 | `ChangeLogEntry` | `remarks` | 文字列（1〜65535 字） | 可 | — | GRS | — | そのほか |
| AT-231 | `ColorSide` | `hexColor` | 文字列 | 否 | — | GRS | — | 色の値（#rrggbb） |
| AT-232 | `ColorSide` | `isCalculatedFromOppositeColorScheme` | 真偽（true のみ） | 可 | — | GRS | — | GRS が反対の側の色から計算した側だけ true。GRS が反対の側から計算した側に付ける印。この値は出どころの記録で、切り替えではない |
| AT-233 | `Color` | `type` | 列挙（3 値） | 否 | — | GRS | — | 判別子。"theme": GRS は、この色を持つ所のテーマ色を、documentSettings.themeHue の色相で使う。"custom" では、light か dark の無い側を、GRS がもう一方の側から計算する |
| AT-234 | `Color` | `name` | 列挙（10 値） | 可 | — | GRS | — | パレットの色の名（palette。明るいテーマでの見え方の名）。type が "palette" のときだけ書く。各名は、明るいテーマでの色の見え方を表す。暗いテーマでは、GRS は色相を保ち、明るさを反転する |
| AT-235 | `Color` | `light` | `ColorSide` | 可 | — | GRS | — | 明るいテーマの側（custom） |
| AT-236 | `Color` | `dark` | `ColorSide` | 可 | — | GRS | — | 暗いテーマの側（custom） |
| AT-237 | `Paint` | `color` | `Color` | 否 | — | GRS | — | 色 |
| AT-151 | `Paint` | `opacityPercent` | 整数（0〜100） | 可 | — | GRS | — | 不透明度（%）。**既定は `100`** |
| AT-238 | `Stroke` | `color` | `Color` | 否 | — | GRS | — | 色 |
| AT-239 | `Stroke` | `opacityPercent` | 整数（0〜100） | 可 | — | GRS | — | 不透明度（%）。**既定は `100`** |
| AT-104 | `Stroke` | `widthPx` | 整数（1〜10） | 否 | — | GRS | — | 太さ。横と縦のズームは、この太さを変えない |
| AT-240 | `ShapeStyle` | `fill` | `Paint` | 可 | — | GRS | — | 塗り |
| AT-241 | `ShapeStyle` | `stroke` | `Stroke` | 可 | — | GRS | — | 線。キーが無いとき、GRS は枠線を描かない |
| AT-100 | `TaskStyle` | `taskShape` | 列挙（4 値） | 可 | — | GRS | — | バーの形（マイルストーンでないときだけ）。マイルストーンでないタスクの予定バーと実績バーの形。"dumbbell"（両端に点のある細い線）。マイルストーンでないタスクは必ず持ち、マイルストーンのタスクは持たない（`Task` の `allOf`）。キーを持たないタスクをバーとして描くとき（表 T-339 の `BL-2`）、GRS は `'rectangle'` で描く |
| AT-101 | `TaskStyle` | `milestoneShape` | 列挙（15 値） | 可 | — | GRS | — | マイルストーンマークの形（マイルストーンのときだけ）。マイルストーンのタスクは必ず持ち、マイルストーンでないタスクは持たない（`Task` の `allOf`）。キーを持たないタスクをマイルストーンとして描くとき（表 T-339 の `BL-2`）、GRS は `'diamond'` で描く |
| AT-102 | `TaskStyle` | `fill` | `Paint` | 可 | — | GRS | — | 塗り。予定バー（マイルストーンではマイルストーンマーク）の塗り。キーが無いと塗りは無い。fill か stroke か、両方を書く。fill も stroke も無いタスクを持つ GRS JSON ファイルを、GRS は開かない |
| AT-103 | `TaskStyle` | `stroke` | `Stroke` | 可 | — | GRS | — | 縁。予定バーと実績バー（マイルストーンではマイルストーンマーク）の枠線 |
| AT-247 | `TaskGroupTreeNode` | `taskGroupId` | 文字列（UUID） | 否 | FK | GRS | — | 要素が指すタスクグループの id |
| AT-248 | `TaskGroupTreeNode` | `children` | `TaskGroupTreeNode[]` | 可 | — | GRS | — | すぐ下の子のタスクグループ。書いた順が上からの順である。子が無ければ、children を書かない |
| AT-242 | `TaskGroupStyle` | `color` | `TaskGroupColor` | 否 | — | GRS | — | 帯の色 |
| AT-122 | `HighlightBoxStyle` | `cornerRadiusPx` | 数値（0〜24） | 可 | — | GRS | — | 角の丸み。**既定は `0`** |
| AT-146 | `HighlightBoxStyle` | `fill` | `Paint` | 否 | — | GRS | — | 塗り |
| AT-121 | `HighlightBoxStyle` | `stroke` | `Stroke` | 可 | — | GRS | — | 枠 |
| AT-150 | `CommentBoxStyle` | `fill` | `Paint` | 否 | — | GRS | — | 箱の塗り |
| AT-148 | `CommentBoxStyle` | `stroke` | `Stroke` | 可 | — | GRS | — | 枠と引出し線。キーが無いとき、GRS は枠線も引出し線も描かない |
| AT-243 | `CommentBoxStyle` | `font` | オブジェクト | 否 | — | GRS | — | 文字の見た目 |
| AT-152 | `CommentBoxStyle` | `font.color` | `Color` | 否 | — | GRS | — | 文字の色 |
| AT-168 | `CommentBoxStyle` | `font.sizePx` | 整数（8〜24） | 否 | — | GRS | — | 文字の大きさ。横と縦のズームは、この大きさを変えない |

## 5. 列にせず、エクスポートするときに作るもの

**Type**: SECTION

**表 T-059 — エクスポートするときに作る値**

| 行 ID | エンティティ | 交換相手での名前 | 交換相手の要素 | 何から作るか |
| --- | --- | --- | --- | --- |
| DV-1 | `Project` | `finishDate` | `Project/FinishDate` | 表 T-764 で決めた `Task/Finish`（`EX-44`〜`EX-47`）のうち最も遅い日時を書く（`EX-7`） —— 予定超過で延ばした終了（`EX-46`）も含む。終了の側の時刻（`01-04-requirements.md` の 表 T-350）を継ぐ |
| DV-12 | `Project` | `lastSaved` | `Project/LastSaved` | エクスポートするその瞬間の、その場所の時刻（帯を持たず秒まで）。文書には持たない —— ファイルへ書けた時刻は `AT-140` だけが持つ（`FR-101`）。往復の突き合わせでは比べない（`05-07-design.md` の 表 T-228 の `NR-7`） |
| DV-2 | `Project` | `saveVersion` | `Project/SaveVersion` | インポートした値をそのまま返す。インポートせずに作った文書は `12`（`EX-1`） |
| DV-3 | `Project` | `currencyCode` | `Project/CurrencyCode` | `passthrough` に控えた原値 |
| DV-4 | `Task` | `id` | `Task/ID` | エクスポートする順に振り直す。**`uid` とは別物で、可変である** |
| DV-5 | `Task` | `outlineLevel` | `Task/OutlineLevel` | `parentTaskUid` の木の深さ。**浅く丸めない**（`FR-004`） |
| DV-6 | `Task` | `outlineNumber` | `Task/OutlineNumber` | 木の道すじ。**照合の鍵にしない** |
| DV-7 | `Task` | `summary` | `Task/Summary` | 子を持つかどうか |
| DV-16 | `Task` | `wbs` | `Task/WBS` | 木の根の側から順に、タスクごとに判じる。次の 3 つがどれも成り立つタスクは、持ち越した `WBS` をそのまま返す（交換相手の独自の書式を保つ）: ① タスクの `#ImportedOutlineNumber`（`grs.passthrough`）から末尾の点と数を除いた字が、木の親の `#ImportedOutlineNumber` と同じである —— 除いた字が空（タスクの `#ImportedOutlineNumber` に点が無い）とき、木の親が無い（木の根の直下）ことを同じとみなす。② 段（`DV-5`）が、タスクの `#ImportedOutlineNumber` の中の数の個数と同じである。③ 木の親の `WBS` を作り直していない。兄弟の中の順だけが変わったタスク（タスクグループの並べ直し・日付の順の並べ直し・兄弟を消して詰まった）は、道すじ（`DV-6`）が変わっても、3 つが成り立つので持ち越す。どれか 1 つが成り立たないタスクは `DV-6` と同じ字を書く —— 親を作り直せば ③ で子孫もみな作り直すので、`WBS` の木が切れない（例: 1.1 の要約タスクを 2 の下へ移すと、そのタスクは 2.1、子の 1.1.1 は 2.1.1 になる）。作り直した字が、持ち越す `WBS` の字と同じになるとき、持ち越す側のタスクも `DV-6` と同じ字に作り直し（その子孫も ③ で作り直す）、作り直した字と持ち越す字が重ならなくなるまで繰り返す —— 作り直した字はどれも `DV-6` の字であり、`DV-6` の字どうしは重ならないので、繰り返しは終わる。インポートしたファイルがもとから同じ字の `WBS` を 2 つ以上持つとき、作り直した字と重ならない限り、どれもそのまま返す —— 交換相手が書いた重なりであり、`GRS` が作った重なりではない。インポートしたときの道すじを持ち越していないタスクは、持ち越した `WBS` があればそのまま返し（ただし作り直した字と重なるときは、上の重なりの文に従い `DV-6` と同じ字に作り直す）、無ければ書かない（`01-04-requirements.md` の 表 T-033 の `EX-2`） |
| DV-17 | `Task` | `wbsLevel` | `Task/WBSLevel` | `DV-16` が持ち越した `WBS` を返すタスクは持ち越した `WBSLevel` をそのまま返し、`DV-16` が作り直したタスクは `DV-5` と同じ数を書く。`DV-16` が書かないタスクには書かない |
| DV-8 | `Task` | `duration` | `Task/Duration` | GRS は `EX-12` に従って `ActualDuration` と `RemainingDuration` の和を書く（`FR-054`）。未着手のマイルストーンでは和が 0 分になる。完了したマイルストーンでは、同じ日の実績開始から実績終了までの稼働時間が和になる（`IMPS-409`）。着手して終わっていないマイルストーンでは、出力する `Finish` までの残りが和に入る。GRS は `EX-9` の書式を使う。 |
| DV-11 | `Task` | `mspdiActualDurationMinutes` | `Task/ActualDuration` | GRS は表 T-764 の `EX-32` に従い、`actualStart` から実績の終わりまでの稼働時間を、非稼働日の端の日を数えずに書く —— `IMPS-412` の実績の長さとは違う（`LM-22`）。 |
| DV-10 | `Resource` | `id` | `Resource/ID` | エクスポートする順に振り直す。**`uid` とは別物** |
| DV-13 | `Exception` | `occurrences` | `…/Exception/Occurrences` | `passthrough` に控えた原値。無く、行が `01-04-requirements.md` の 表 T-033 の `EX-13` に当たるときは `1` |
| DV-14 | `Exception` | `enteredByOccurrences` | `…/Exception/EnteredByOccurrences` | `passthrough` に控えた原値。無く、行が `EX-13` に当たるときは `0`（範囲を終わりの日で決める） |
| DV-15 | `Assignment` | `units` | `Assignment/Units` | GRS は 100 を作業資源の担当の数で割った商の整数部分を各担当の百分率とし、余りを先頭の作業資源の担当に加える（`EX-14`）。GRS は各担当の百分率を 100 で割って Units を求める。材料資源と費用資源の担当では、GRS は原値の Units を書く。 |
| DV-18 | `Task` | `mspdiCompletionPercent` | `Task/PercentComplete` | GRS は完了時に 100% を書く。GRS は未完了時に実績の期間を実績の期間と残りの期間の和で割った百分率を 99% を上限に書く（`EX-31`）。 |
| DV-19 | `Task` | `remainingDurationMinutes` | `Task/RemainingDuration` | GRS は全タスクの残りの期間を分で求めて `EX-9` の形式で書く（`EX-33`）。GRS は着手直後に `actualStop` から出力する `Finish` までの稼働時間の全部、完了時に 0 分を書く。 |
| DV-20 | `Task` | `isResourceCalendarIgnored` | `Task/IgnoreResourceCalendar` | GRS は全タスクで担当のカレンダーを無視する指定を 1 と書く（`FR-057`）。 |
| DV-21 | `Task` | `contact` | `Task/Contact` | GRS は `EX-50` に従って子を持つ親タスクの担当名を 255 文字まで書く。 |
| DV-22 | `Assignment` | `actualWorkMinutes` | `Assignment/ActualWork` | GRS は実績の期間（分）に `DV-15` の値を掛ける（`EX-38`）。材料資源と費用資源の担当では、GRS は `DV-24` の値に、タスクの期間に対する実績の期間の比を掛ける。 |
| DV-23 | `Assignment` | `remainingWorkMinutes` | `Assignment/RemainingWork` | GRS は残りの期間（分）に `DV-15` の値を掛ける（`EX-38`）。材料資源と費用資源の担当では、GRS は `DV-24` の値から `DV-22` の値を引く。 |
| DV-24 | `Assignment` | `workMinutes` | `Assignment/Work` | GRS は `DV-22` と `DV-23` の和を `EX-9` の形式で書く（`EX-38`）。材料資源と費用資源の担当では、GRS は Work の原値を書く。原値が無い材料資源の担当では、GRS は Units の数を時間の数に置いた値を Work の原値の代わりに使う。量が期間に比例する材料資源の担当では、GRS は Work の原値の代わりに、タスクの期間と Units の積を使う。 |
| DV-25 | `Task` | `projectCalendarUid` | `Task/CalendarUID` | GRS は `EX-48` に従って出力するプロジェクトカレンダーの `UID` を使う。 |
