# データモデル — 詳細（列と関係）

**UID**: DOC-FIG-ERD-DETAIL
**Version**: 0.1

> ⛔ 本書は生成物である。手で直さない —— 直しても次の `npm run gen` で消える。
> 唯一の正は `_source/erd.json` であり、本書はそれを `_source/erd_json_to_md.py` が書き出したものである。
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
    Project {
        文字列 id "Own・16 字以下"
        文字列 name "Own"
        文字列 title "Own"
        文字列 subject "Own"
        文字列 category "Own"
        文字列 company "Own"
        文字列 manager "Own"
        文字列 author "Own"
        日時 creationDate "Own"
        整数 revision "Own"
        日付 startDate "Own"
        日付 statusDate "Own"
        整数 minutesPerDay "Own"
        整数 minutesPerWeek "Own"
        整数 daysPerMonth "Own"
        整数 weekStartDay "Own・0〜6"
        整数 **calendarUid** FK "Consume"
        時刻 defaultStartTime "Own"
        時刻 defaultFinishTime "Own"
        整数 themeHue "GRS・0〜359"
        整数 parentTaskProgressToleranceDays "GRS"
        整数 uidHighWaterMark "GRS"
        整数 importSequence "GRS"
        連想 carry "Carry・文字列→文字列"
        CarryElement[] carryElements "Carry"
        整数 outlineBase "Consume"
        列挙 sourceFormat "GRS・3 値"
        文字列 scheduleDataTimeZone "GRS・表 T-376 の標準時の鍵"
    }
    Task {
        整数 **uid** PK "Own"
        整数 **parentTaskUid** FK "Consume"
        整数 wbsOrder "Consume"
        文字列 name "Own"
        日時 start "Own"
        日時 finish "Own"
        真偽 milestone "Own"
        日時 deadline "Own"
        文字列 notes "Own"
        整数 **calendarUid** FK "Consume"
        日時 actualStart "Own"
        日時 stop "Own"
        日時 actualFinish "Own"
        日時 resume "Own"
        真偽 resumeValid "Own"
        整数 percentComplete "Own・0 以上"
        整数 fadeInDays "Consume・日数"
        整数 fadeOutDays "Consume・日数"
        Dependency[] dependencies "Consume"
        連想 carry "Carry・文字列→文字列"
        CarryElement[] carryElements "Carry"
    }
    Dependency {
        整数 **predecessorUid** FK "Consume"
        整数 linkType "Consume・0〜3"
        整数 linkLag "Consume"
        整数 lagFormat "Consume"
        連想 carry "Carry・文字列→文字列"
        CarryElement[] carryElements "Carry"
    }
    TaskGroup {
        文字列 **id** PK "GRS・UUID"
        文字列 **parentId** FK "GRS・UUID"
        文字列 name "GRS"
        整数 **derivedFromTaskUid** FK "GRS"
        整数 order "GRS"
        列挙 treeState "GRS・5 値"
        文字列 editPermission "GRS"
        文字列 color "GRS"
        整数 minHeightPx "GRS"
    }
    TaskGroupMember {
        整数 **taskUid** PK,FK "GRS"
        文字列 **taskGroupId** FK "GRS・UUID"
    }
    Calendar {
        整数 **uid** PK "Own"
        文字列 name "Own"
        真偽 isBaseCalendar "Own"
        整数 **baseCalendarUid** FK "Consume"
        整数 ordinal "GRS"
        連想 carry "Carry・文字列→文字列"
        CarryElement[] carryElements "Carry"
        WeekDay[] weekDays "Consume"
        Exception[] exceptions "Consume"
    }
    WeekDay {
        整数 **ordinal** PK "GRS"
        整数 dayType "Own・1〜7"
        真偽 dayWorking "Own"
        WorkingTime[] workingTimes "Consume"
        連想 carry "Carry・文字列→文字列"
        CarryElement[] carryElements "Carry"
    }
    Exception {
        整数 **ordinal** PK "GRS"
        文字列 name "Own"
        日時 fromDate "Own"
        日時 toDate "Own"
        真偽 dayWorking "Own"
        整数 recurrenceKind "Consume・1〜9"
        WorkingTime[] workingTimes "Consume"
        連想 carry "Carry・文字列→文字列"
        CarryElement[] carryElements "Carry"
    }
    WorkingTime {
        整数 **ordinal** PK "GRS"
        時刻 fromTime "Own"
        時刻 toTime "Own"
    }
    Resource {
        整数 **uid** PK "Own"
        文字列 name "Own"
        整数 resourceKind "Own"
        真偽 isCostResource "Own"
        整数 **calendarUid** FK "Consume"
        連想 carry "Carry・文字列→文字列"
        CarryElement[] carryElements "Carry"
    }
    Assignment {
        整数 **uid** PK "Own"
        整数 **taskUid** FK "Consume"
        整数 **resourceUid** FK "Consume"
        連想 carry "Carry・文字列→文字列"
        CarryElement[] carryElements "Carry"
    }
    TaskVisual {
        整数 **taskUid** PK,FK "GRS"
        列挙 shapeKind "GRS・5 値"
        列挙 milestoneGlyph "GRS・15 値"
        文字列 fillColor "GRS"
        文字列 strokeColor "GRS"
        整数 strokeWidthPx "GRS・px"
    }
    TaskOrigin {
        整数 **taskUid** PK,FK "GRS"
        文字列 sourceProjectId "GRS"
        整数 sourceUid "GRS"
        整数 lastSeenImportSequence "GRS"
        文字列 importSessionId "GRS"
    }
    CommentBox {
        文字列 **id** PK "GRS・UUID"
        列挙 leaderShapeKind "GRS・2 値"
        文字列 text "GRS"
        日時 anchorDate "GRS"
        文字列 **anchorTaskGroupId** FK "GRS・UUID"
        オブジェクト bodyOffsetPx "GRS・{ dx, dy }"
        数値 anchorBandFraction "GRS・0〜1"
        整数 **anchorTaskUid** FK "GRS"
        列挙 anchorTaskFigure "GRS・3 値"
        文字列 **anchorHighlightBoxId** FK "GRS・UUID"
        列挙 anchorSnapPoint "GRS・8 値"
        文字列 strokeColor "GRS"
        整数 strokeWidthPx "GRS・px"
        文字列 fillColor "GRS"
        整数 fillTransparencyPercent "GRS・0〜100"
        文字列 textColor "GRS"
        整数 fontSizePx "GRS・px"
    }
    HighlightBox {
        文字列 **id** PK "GRS・UUID"
        日時 start "GRS"
        日時 finish "GRS"
        文字列 **topTaskGroupId** FK "GRS・UUID"
        文字列 **bottomTaskGroupId** FK "GRS・UUID"
        文字列 strokeColor "GRS"
        数値 cornerRadiusPx "GRS"
        整数 strokeWidthPx "GRS・px"
        文字列 fillColor "GRS"
        整数 fillTransparencyPercent "GRS・0〜100"
    }
    CarryElement {
        整数 **ordinal** PK "GRS"
        文字列 name "Carry"
        連想 fields "Carry・文字列→文字列"
        CarryElement[] children "Carry"
    }
    documentStamp {
        文字列 scheduleUpdatedAt "GRS・ISO 8601・UTC・秒"
        文字列 lastEditedBy "GRS"
        文字列 settingsUpdatedAt "GRS・ISO 8601・UTC・秒"
        文字列 fileSavedAt "GRS・ISO 8601・UTC・秒"
    }
    changeLog {
        整数 **ordinal** PK "GRS"
        文字列 editedBy "GRS"
        文字列 explanation "GRS"
        文字列 changedAt "GRS・ISO 8601・UTC・秒"
    }
    BaselineTask {
        整数 **uid** PK "GRS"
        文字列 name "GRS"
        日時 start "GRS"
        日時 finish "GRS"
        真偽 milestone "GRS"
    }
    Task }o--o| Task : "親タスクと子タスク（parentTaskUid）。輪を禁じる規則は 表 T-015a の HM-4 と FR-023 が持つ"
    Task ||--o{ Dependency : "この依存の後続（入れ子の位置が表す）"
    Dependency }o--|| Task : "この依存の先行（predecessorUid）"
    TaskGroup }o--o| TaskGroup : "タスクグループの親子（parentId）。深さの上限は FR-004"
    TaskGroupMember }o--|| TaskGroup : "どのタスクグループに載るか（taskGroupId）"
    TaskGroupMember ||--|| Task : "どのタスクが載るか（taskUid）"
    TaskGroup }o--o| Task : "タスクグループ名の導出元（derivedFromTaskUid）"
    Project ||--o| Calendar : "文書の既定の暦（calendarUid）"
    Task }o--o| Calendar : "交換相手のタスクごとの暦（calendarUid）"
    Resource }o--o| Calendar : "交換相手の担当ごとの暦（calendarUid）"
    Calendar }o--o| Calendar : "継承元の暦（baseCalendarUid）"
    Calendar ||--o{ WeekDay : "曜日ごとの稼働（弱エンティティ）"
    Calendar ||--o{ Exception : "例外日（弱エンティティ）"
    Assignment }o--o| Task : "就くタスク（taskUid）"
    Assignment }o--o| Resource : "就く担当（resourceUid）"
    TaskVisual |o--|| Task : "そのタスクの見せ方（taskUid）"
    TaskOrigin |o--|| Task : "そのタスクの取り込み元（taskUid）"
    CommentBox }o--o| TaskGroup : "留めるタスクグループ（anchorTaskGroupId）"
    HighlightBox }o--o| TaskGroup : "囲む範囲の上端のタスクグループ（topTaskGroupId）"
    HighlightBox }o--o| TaskGroup : "囲む範囲の下端のタスクグループ（bottomTaskGroupId）"
    CarryElement ||--o{ CarryElement : "入れ子の子（children）"
    Task |o--o| BaselineTask : "変更前の予定との対応（uid の一致。参照ではない）。対応が無いものは描かない（FR-015）"
    WeekDay ||--o{ WorkingTime : "曜日の稼働の時間帯（弱エンティティ）"
    Exception ||--o{ WorkingTime : "例外日の稼働の時間帯（弱エンティティ）"
    CommentBox }o--o| Task : "線先が吸着したタスク（anchorTaskUid）"
    CommentBox }o--o| HighlightBox : "線先が吸着したハイライトボックス（anchorHighlightBoxId）"
    Project ||--o{ CarryElement : "carryElements の中身"
    Task ||--o{ CarryElement : "carryElements の中身"
    Dependency ||--o{ CarryElement : "carryElements の中身"
    Calendar ||--o{ CarryElement : "carryElements の中身"
    WeekDay ||--o{ CarryElement : "carryElements の中身"
    Exception ||--o{ CarryElement : "carryElements の中身"
    Resource ||--o{ CarryElement : "carryElements の中身"
    Assignment ||--o{ CarryElement : "carryElements の中身"
```

## 2. エンティティ

**Type**: SECTION

**表 T-056 — エンティティ**

| 行 ID | 名前 | 何を表すか | 鍵 | `MSPDI` へ書き出すか | `carry` の器 | traces |
| --- | --- | --- | --- | --- | --- | --- |
| ET-1 | `Project` | プロジェクトの基本情報と、文書ぜんたいに掛かる暦の既定 | — （文書に 1 つしか無い。`id` は主キーにしない） | 書き出す | あり | FR-024, FR-074 |
| ET-2 | `Task` | タスク 1 つ。予定と実績を同じ行が持つ | `uid` | 書き出す | あり | FR-001, FR-006, FR-010 |
| ET-3 | `Dependency` | 依存 1 本。**後続タスクの下に入れ子で持つ** | — （後続タスクの下での位置が表す） | 書き出す | あり | FR-009 |
| ET-4 | `TaskGroup` | タスクグループの器。縦積みの軸を作る（`FR-004`） | `id` | **書き出さない** | — | FR-004, FR-085 |
| ET-5 | `TaskGroupMember` | どのタスクがどのタスクグループに載るか。段は持たない —— タスクグループの中の積み順は表 T-014 の `ST-2` が決める | `taskUid`（一意） | **書き出さない** | — | FR-001, FR-004 |
| ET-6 | `Calendar` | 暦 1 つ。稼働日と非稼働日を決める | `uid` | 書き出す | あり | FR-054, FR-088 |
| ET-7 | `WeekDay` | 曜日ごとの稼働の定め（弱エンティティ） | 親の暦 ＋ `ordinal` | 書き出す | あり | FR-054, FR-088 |
| ET-8 | `Exception` | 暦の例外日（弱エンティティ） | 親の暦 ＋ `ordinal` | 書き出す | あり | FR-054, FR-088 |
| ET-19 | `WorkingTime` | 1 つの曜日か例外日の稼働の時間帯 1 本（弱エンティティ） | 親の曜日か例外日 ＋ `ordinal` | 書き出す | — | FR-054, FR-088 |
| ET-9 | `Resource` | 担当 1 人（または 1 つの資源） | `uid` | 書き出す | あり | FR-008, FR-099 |
| ET-10 | `Assignment` | どの担当がどのタスクに就くか | `uid` | 書き出す | あり | FR-008 |
| ET-11 | `TaskVisual` | タスクの見せ方。形と色。どのタスクもちょうど 1 つ持つ | `taskUid` | **書き出さない** | — | FR-007, FR-083 |
| ET-12 | `TaskOrigin` | 取り込み元の記録。合流の照合に使う | `taskUid` | **書き出さない** | — | FR-022, FR-056 |
| ET-13 | `CommentBox` | コメントボックス 1 つ。線先は、自由点（日時とタスクグループと帯の中の高さ）か、吸着した対象（タスクかハイライトボックス）の 8 点の 1 つに立つ | `id` | **書き出さない** | — | FR-019, FR-097 |
| ET-14 | `HighlightBox` | ハイライトボックス 1 つ。日付とタスクグループの範囲を囲む | `id` | **書き出さない** | — | FR-320, FR-322 |
| ET-15 | `CarryElement` | 解釈しない要素 1 つを、原形のまま抱える器（自己参照） | 所有者 ＋ `ordinal` | 書き出す | — | FR-021 |
| ET-16 | `documentStamp` | 3 つの刻と、最後に書いた者 | — （文書に 1 つしか無い） | **書き出さない** | — | FR-063 |
| ET-17 | `changeLog` | 変更の理由。**会話そのものは保存しない**（`UC-013` の拡張 4a） | `ordinal` | **書き出さない** | — | UC-013, FR-024 |
| ET-18 | `BaselineTask` | 変更前の予定のタスク 1 つ。輪郭を重ねて描くためだけに持つ | `uid` | **書き出さない** | — | FR-015 |

## 3. 関係

**Type**: SECTION

**表 T-057 — エンティティのあいだの関係**

| 行 ID | 親 | 子 | 多重度 | 何を表すか |
| --- | --- | --- | --- | --- |
| RL-1 | `Task` | `Task` | 0..n ─ 0..1 | 親タスクと子タスク（`parentTaskUid`）。輪を禁じる規則は 表 T-015a の `HM-4` と `FR-023` が持つ |
| RL-2 | `Task` | `Dependency` | 1 ─ 0..n | この依存の後続（入れ子の位置が表す） |
| RL-3 | `Dependency` | `Task` | 0..n ─ 1 | この依存の先行（`predecessorUid`） |
| RL-4 | `TaskGroup` | `TaskGroup` | 0..n ─ 0..1 | タスクグループの親子（`parentId`）。深さの上限は `FR-004` |
| RL-5 | `TaskGroupMember` | `TaskGroup` | 0..n ─ 1 | どのタスクグループに載るか（`taskGroupId`） |
| RL-6 | `TaskGroupMember` | `Task` | 1 ─ 1 | どのタスクが載るか（`taskUid`） |
| RL-7 | `TaskGroup` | `Task` | 0..n ─ 0..1 | タスクグループ名の導出元（`derivedFromTaskUid`） |
| RL-8 | `Project` | `Calendar` | 1 ─ 0..1 | 文書の既定の暦（`calendarUid`） |
| RL-9 | `Task` | `Calendar` | 0..n ─ 0..1 | 交換相手のタスクごとの暦（`calendarUid`） |
| RL-10 | `Resource` | `Calendar` | 0..n ─ 0..1 | 交換相手の担当ごとの暦（`calendarUid`） |
| RL-11 | `Calendar` | `Calendar` | 0..n ─ 0..1 | 継承元の暦（`baseCalendarUid`） |
| RL-12 | `Calendar` | `WeekDay` | 1 ─ 0..n | 曜日ごとの稼働（弱エンティティ） |
| RL-13 | `Calendar` | `Exception` | 1 ─ 0..n | 例外日（弱エンティティ） |
| RL-14 | `Assignment` | `Task` | 0..n ─ 0..1 | 就くタスク（`taskUid`） |
| RL-15 | `Assignment` | `Resource` | 0..n ─ 0..1 | 就く担当（`resourceUid`） |
| RL-16 | `TaskVisual` | `Task` | 0..1 ─ 1 | そのタスクの見せ方（`taskUid`） |
| RL-17 | `TaskOrigin` | `Task` | 0..1 ─ 1 | そのタスクの取り込み元（`taskUid`） |
| RL-18 | `CommentBox` | `TaskGroup` | 0..n ─ 0..1 | 留めるタスクグループ（`anchorTaskGroupId`） |
| RL-19 | `HighlightBox` | `TaskGroup` | 0..n ─ 0..1 | 囲む範囲の上端のタスクグループ（`topTaskGroupId`） |
| RL-20 | `HighlightBox` | `TaskGroup` | 0..n ─ 0..1 | 囲む範囲の下端のタスクグループ（`bottomTaskGroupId`） |
| RL-21 | `CarryElement` | `CarryElement` | 1 ─ 0..n | 入れ子の子（`children`） |
| RL-22 | `Task` | `BaselineTask` | 0..1 ─ 0..1 | 変更前の予定との対応（`uid` の一致。参照ではない）。対応が無いものは描かない（`FR-015`） |
| RL-31 | `WeekDay` | `WorkingTime` | 1 ─ 0..n | 曜日の稼働の時間帯（弱エンティティ） |
| RL-32 | `Exception` | `WorkingTime` | 1 ─ 0..n | 例外日の稼働の時間帯（弱エンティティ） |
| RL-33 | `CommentBox` | `Task` | 0..n ─ 0..1 | 線先が吸着したタスク（`anchorTaskUid`） |
| RL-34 | `CommentBox` | `HighlightBox` | 0..n ─ 0..1 | 線先が吸着したハイライトボックス（`anchorHighlightBoxId`） |
| RL-23 | `Project` | `CarryElement` | 1 ─ 0..n | 解釈しない要素の退避先（`carryElements`） |
| RL-24 | `Task` | `CarryElement` | 1 ─ 0..n | 解釈しない要素の退避先（`carryElements`） |
| RL-25 | `Dependency` | `CarryElement` | 1 ─ 0..n | 解釈しない要素の退避先（`carryElements`） |
| RL-26 | `Calendar` | `CarryElement` | 1 ─ 0..n | 解釈しない要素の退避先（`carryElements`） |
| RL-27 | `WeekDay` | `CarryElement` | 1 ─ 0..n | 解釈しない要素の退避先（`carryElements`） |
| RL-28 | `Exception` | `CarryElement` | 1 ─ 0..n | 解釈しない要素の退避先（`carryElements`） |
| RL-29 | `Resource` | `CarryElement` | 1 ─ 0..n | 解釈しない要素の退避先（`carryElements`） |
| RL-30 | `Assignment` | `CarryElement` | 1 ─ 0..n | 解釈しない要素の退避先（`carryElements`） |

## 4. 列

**Type**: SECTION

**表 T-058 — 列**

| 行 ID | エンティティ | 列 | 型 | `null` | 鍵 | 出自 | 交換相手の要素 | 意味 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| AT-1 | `Project` | `id` | 文字列（16 字以下） | 可 | — | Own | `Project/UID` | ⚠️ **主キーにしない**（理由は Chapter 5.4）。省略されたときは `TaskOrigin.importSessionId` が代わりを務める |
| AT-2 | `Project` | `name` | 文字列 | 可 | — | Own | `Project/Name` | プロジェクト名 —— 画面には出さない（交換形式の `Project/Name` を持ち運ぶ値であり、画面の文書名は `title`） |
| AT-3 | `Project` | `title` | 文字列 | 可 | — | Own | `Project/Title` | 文書名（`U-27`） —— 画面の上端に出す文書の名であり、書き出すファイルの既定の名にもなる |
| AT-4 | `Project` | `subject` | 文字列 | 可 | — | Own | `Project/Subject` | 件名 |
| AT-5 | `Project` | `category` | 文字列 | 可 | — | Own | `Project/Category` | 分類 |
| AT-6 | `Project` | `company` | 文字列 | 可 | — | Own | `Project/Company` | 会社名 |
| AT-7 | `Project` | `manager` | 文字列 | 可 | — | Own | `Project/Manager` | 管理者名 |
| AT-8 | `Project` | `author` | 文字列 | 可 | — | Own | `Project/Author` | 作成者。最後に書いた者ではない |
| AT-9 | `Project` | `creationDate` | 日時 | 可 | — | Own | `Project/CreationDate` | 作成日時。`GRS` が新しく作る文書（`01-04-requirements.md` の 表 T-342 の `BK-4`）には、作ったその瞬間を、その場所の時刻で帯を持たず秒まで書く（`01-04-requirements.md` の 表 T-350 の `WT-9`）。取り込んだ値は保つ（表 T-033 の `EX-4`） |
| AT-10 | `Project` | `revision` | 整数 | 可 | — | Own | `Project/Revision` | ⚠️ 交換相手の保存回数。`documentStamp` の 2 つの刻とは別物 |
| AT-12 | `Project` | `startDate` | 日付 | 可 | — | Own | `Project/StartDate` | プロジェクトの開始日 |
| AT-13 | `Project` | `statusDate` | 日付 | 可 | — | Own | `Project/StatusDate` | 基準日線が立つ日 |
| AT-14 | `Project` | `minutesPerDay` | 整数 | 可 | — | Own | `Project/MinutesPerDay` | 1 日あたりの分数。期間の換算に使う。空のときの既定は 表 T-209 の `S-128` |
| AT-15 | `Project` | `minutesPerWeek` | 整数 | 可 | — | Own | `Project/MinutesPerWeek` | 1 週あたりの分数 |
| AT-16 | `Project` | `daysPerMonth` | 整数 | 可 | — | Own | `Project/DaysPerMonth` | 1 か月あたりの日数 |
| AT-17 | `Project` | `weekStartDay` | 整数（0〜6） | 可 | — | Own | `Project/WeekStartDay` | 週の始まりの曜日。暦ではなくここが置き場である（`FR-088`）。**`0` が日曜で、土曜の `6` まで 1 ずつ増える**（正は Chapter 6.2 が指す公式 XSD）。⛔ **`WeekDay.dayType` とは番号が 1 ずれる** —— 同じ曜日が別の数で書かれる。 |
| AT-18 | `Project` | `calendarUid` | 整数 | 可 | FK | Consume | `Project/CalendarUID` | 既定の暦。文書の暦を指す（`FR-054`） |
| AT-154 | `Project` | `defaultStartTime` | 時刻 | 可 | — | Own | `Project/DefaultStartTime` | 既定の開始時刻（`xsd:time` の字面）。`GRS` が開始の側の日時に書く時刻である（`01-04-requirements.md` の 表 T-350）。空なら `tbl-settings.md` の `S-482`。MSPDI から取り込むときは `Project/DefaultStartTime` を `carry` に残さず本列へ移し、書き出しでは公式スキーマの並びの位置に書く（`FR-021`、表 T-033 の `EX-10`）。⚠️ 取り込んだ字面が `xsd:time` に合わないときは本列へ移さず `carry` に残し（`EX-4`）、本列は空とする。`GRS JSON` で合わない値は文書ごと拒む（`05-07-design.md` の Chapter 6.1） |
| AT-155 | `Project` | `defaultFinishTime` | 時刻 | 可 | — | Own | `Project/DefaultFinishTime` | 既定の終了時刻。`AT-154` と同じ扱いで、終了の側の日時に書く時刻である（`01-04-requirements.md` の 表 T-350）。空なら `tbl-settings.md` の `S-483` |
| AT-19 | `Project` | `themeHue` | 整数（0〜359） | 否 | — | GRS | — | テーマ色の色相。置き場は表 T-052 の `DR-5`、値は `tbl-settings.md` の `S-73` |
| AT-156 | `Project` | `parentTaskProgressToleranceDays` | 整数 | 否 | — | GRS | — | 親タスクの進捗の疑義（`01-04-requirements.md` の 表 T-311 の `VS-6`）が許す日数。置き場はテーマ色と同じく `Project`（表 T-052 の `DR-5` と同じ理由）、値は `tbl-settings.md` の `S-487`。MSPDI へは書き出さない |
| AT-20 | `Project` | `uidHighWaterMark` | 整数 | 否 | — | GRS | — | 発番済みの `uid` の最大値。**複製（`FR-033`）の採番はここに従う** |
| AT-21 | `Project` | `importSequence` | 整数 | 否 | — | GRS | — | 取り込みごとの通し番号。値は `tbl-settings.md` の `S-71`、進め方と照合は表 T-032 の `MG-13` |
| AT-22 | `Project` | `carry` | 連想（文字列→文字列） | 否（空可） | — | Carry | — | 解釈しない `Project` 直下のスカラー |
| AT-23 | `Project` | `carryElements` | `CarryElement[]` | 否（空可） | — | Carry | — | 行にならなかった子要素（表 T-053 の `DF-3`） |
| AT-139 | `Project` | `outlineBase` | 整数 | 否 | — | Consume | — | 取り込んだファイルのタスクが`OutlineLevel` を数え始める数（`FR-021`。プロジェクトの要約タスクは数えない —— 表 T-265 の `MR-4`）。書き出しはこの数から書く。**既定は `1`** |
| AT-143 | `Project` | `sourceFormat` | 列挙（3 値） | 否 | — | GRS | — | 文書の元の形式。`grs` ／ `pj12` ／ `pj15`。MSPDI を開いたときに決め（pj15 だけの要素が 1 つでもあれば `pj15`、無ければ `pj12`）、合流では今の文書の値を保つ。MSPDI へは書き出さない。この列を持たない `GRS JSON` は、`carry` に `SaveVersion` があれば同じ見分け方で `pj12` ／ `pj15`、無ければ `grs` として読む |
| AT-157 | `Project` | `scheduleDataTimeZone` | 文字列（表 T-376 の標準時の鍵） | 否 | — | GRS | — | スケジュールデータのタイムゾーン —— 保存する日時の数字を、どの固定の UTC の差の時刻として読むか（`01-04-requirements.md` の `FR-156`）。値は同要求の 表 T-376 の種が標準時の行の鍵であり、それ以外の値を持つ文書は開かない（同要求）。夏時間を季節で当てない。MSPDI を取り込んだ文書と新しく作った文書では、その PC の標準時の行の鍵とする（同要求）。⛔ MSPDI へは書き出さない —— 交換相手に置き場が無い |
| AT-24 | `Task` | `uid` | 整数 | 否 | PK | Own | `Task/UID` | 文書内で一意・不変。**値から意味を読まない** |
| AT-25 | `Task` | `parentTaskUid` | 整数 | 可（`null` = 根） | FK | Consume | — | 親タスク。交換相手には対応要素が無く、深さと出現順から起こす |
| AT-26 | `Task` | `wbsOrder` | 整数 | 可 | — | Consume | — | 同じ親の下での並び |
| AT-27 | `Task` | `name` | 文字列 | 可 | — | Own | `Task/Name` | タスク名 |
| AT-28 | `Task` | `start` | 日時 | 可 | — | Own | `Task/Start` | 予定の開始 |
| AT-29 | `Task` | `finish` | 日時 | 可 | — | Own | `Task/Finish` | 予定の終了 |
| AT-30 | `Task` | `milestone` | 真偽 | 可 | — | Own | `Task/Milestone` | **マイルストーンかどうかの正。** 描画の形（`TaskVisual.shapeKind`）とは別である。⛔ **形を変えても本列は変わらない。**⚠️ **プロパティパネルの項目ではない** —— 表 T-016 に行を持たない |
| AT-31 | `Task` | `deadline` | 日時 | 可 | — | Own | `Task/Deadline` | 期限 |
| AT-32 | `Task` | `notes` | 文字列 | 可 | — | Own | `Task/Notes` | 備考 |
| AT-33 | `Task` | `calendarUid` | 整数 | 可 | FK | Consume | `Task/CalendarUID` | 交換相手のタスクごとの暦。稼働日の数え上げには使わない（`FR-054`） |
| AT-34 | `Task` | `actualStart` | 日時 | 可 | — | Own | `Task/ActualStart` | 実績の開始。空 = 未着手 |
| AT-141 | `Task` | `stop` | 日時 | 可 | — | Own | `Task/Stop` | 進行中と中断のあいだの実績の最後の日（`FR-011`）。**完了したときは空** —— 完了したタスクの最後の日は `actualFinish` が持つ。⚠️ 実績の長さは列に持たない —— `FR-011` が日付から数え、書き出すときは 表 T-059 が作る |
| AT-36 | `Task` | `actualFinish` | 日時 | 可 | — | Own | `Task/ActualFinish` | **完了したときだけ入る** |
| AT-37 | `Task` | `resume` | 日時 | 可 | — | Own | `Task/Resume` | 中断中に、残りが始まる予定の日 |
| AT-38 | `Task` | `resumeValid` | 真偽 | 可 | — | Own | `Task/ResumeValid` | 偽 = 再開日が未定の中断 |
| AT-39 | `Task` | `percentComplete` | 整数（0 以上） | 可 | — | Own | `Task/PercentComplete` | 完了率。**上限を型に持たせない**（`FR-012`）。`GRS JSON` を読むときは日付から数え直し、`MSPDI` から取り込んだ値は保つ（`FR-012`・`FR-021`） |
| AT-40 | `Task` | `fadeInDays` | 整数（日数） | 可 | — | Consume | `Task/ExtendedAttribute` | 左のぼかしの日数。`null` と `0` を区別する |
| AT-41 | `Task` | `fadeOutDays` | 整数（日数） | 可 | — | Consume | `Task/ExtendedAttribute` | 右のぼかしの日数。同上 |
| AT-42 | `Task` | `dependencies` | `Dependency[]` | 否（空可） | — | Consume | `Task/PredecessorLink` | **このタスクを後続とする依存**（表 T-053 の `DF-4`） |
| AT-43 | `Task` | `carry` | 連想（文字列→文字列） | 否（空可） | — | Carry | — | 解釈しない `Task` 直下のスカラー |
| AT-44 | `Task` | `carryElements` | `CarryElement[]` | 否（空可） | — | Carry | — | 行にならなかった子要素 |
| AT-45 | `Dependency` | `predecessorUid` | 整数 | 否 | FK | Consume | `PredecessorLink/PredecessorUID` | 先行タスク。**後続は入れ子の位置が表す** |
| AT-46 | `Dependency` | `linkType` | 整数（0〜3） | 否 | — | Consume | `PredecessorLink/Type` | 依存の種別。`0` = FF / `1` = FS / `2` = SF / `3` = SS |
| AT-47 | `Dependency` | `linkLag` | 整数 | 可 | — | Consume | `PredecessorLink/LinkLag` | ラグ。**単位は `lagFormat` が何であっても 0.1 分である**（`mspdi_pj12.xsd:2196`〜`2198` の `LinkLag`） —— `lagFormat` は表示の単位だけを言い（同 `:2201`〜`2203`）、稼働日で表す形（`7`）では 1 日が `Project.minutesPerDay` 分（空なら `_assets/tbl-settings.md` の `S-128`）である |
| AT-48 | `Dependency` | `lagFormat` | 整数 | 可 | — | Consume | `PredecessorLink/LagFormat` | ラグを見せる単位。値と記号は交換相手の XSD の列挙（`mspdi_pj12.xsd:2203`）が持つ。⭐ `GRS` が解するのは `7`（稼働日）・`5`（時）・`3`（分）である —— ほかの値は読んで保ち、見せるだけにする（`FR-009`） |
| AT-49 | `Dependency` | `carry` | 連想（文字列→文字列） | 否（空可） | — | Carry | — | `CrossProject` ほか、解釈しないスカラー |
| AT-50 | `Dependency` | `carryElements` | `CarryElement[]` | 否（空可） | — | Carry | — | 行にならなかった子要素 |
| AT-51 | `TaskGroup` | `id` | 文字列（UUID） | 否 | PK | GRS | — | タスクグループの識別子 |
| AT-52 | `TaskGroup` | `parentId` | 文字列（UUID） | 可（`null` = 根） | FK | GRS | — | 親のタスクグループ。深さの上限は `FR-004` |
| AT-53 | `TaskGroup` | `name` | 文字列 | 可（`null` = 導出） | — | GRS | — | タスクグループ名 |
| AT-54 | `TaskGroup` | `derivedFromTaskUid` | 整数 | 可 | FK | GRS | — | 名前の導出元。`name` と同時に `null` にできない |
| AT-55 | `TaskGroup` | `order` | 整数 | 否 | — | GRS | — | 同じ親の下での並び |
| AT-153 | `TaskGroup` | `treeState` | 列挙（5 値） | 否 | — | GRS | — | タスクグループの木の状態。`auto` ／ `collapsed` ／ `expanded` ／ `temporarilyExpanded` ／ `hidden`。値が描かせるタスクグループは `FR-018` の 表 T-329、値を書き換える入口と先の値は `_assets/tbl-state-machines.md` の 表 T-328 が持つ。`createTaskGroup`（`_assets/tbl-document-commands.md` の 表 T-108 の `CM-26`）で作るタスクグループと、タスクグループが 0 になったときに `01-04-requirements.md` の `FR-032` の 表 T-389 の `IMPS-2006` が作るタスクグループは `temporarilyExpanded`（同書の 表 T-051 の `HF-14` —— 足したタスクグループを倍率によらず見せ、縦を縮めたら `auto` へ戻す）。既定の `auto` は、この値を持たずに読んだタスクグループと、`CM-26` を通らずにできるタスクグループ（MSPDI から取り込んだタスクグループ、`createTask` がタスクグループとともに作るタスクグループ）が取る。貼り付けたコピーは `01-04-requirements.md` の 表 T-223 の `DU-2` に従う。**既定は `'auto'`** |
| AT-144 | `TaskGroup` | `editPermission` | 文字列 | 可（`null` ＝ 誰でも編集できる） | — | GRS | — | このタスクグループを編集できるグループ。`null` は誰でも編集できる。規則は `FR-111` |
| AT-58 | `TaskGroup` | `color` | 文字列 | 可（`null` = テーマから解く） | — | GRS | — | タスクグループの帯の色。形は `AT-102` と同じ。ただしタスクグループの帯を持たない名（`_assets/tbl-settings.md` の表 T-294 の行の帯の欄が「—」の名 —— 黒 `S-315`）は取らない（表 T-017b の `CV-9`）。規則は表 T-017b |
| AT-59 | `TaskGroup` | `minHeightPx` | 整数 | 可（`null` = 下限なし） | — | GRS | — | タスクグループの最小の高さ。表示の倍率 100 のときの画面の px（縦のズームでは伸び縮みしない）。描くときに掛ける比は `FR-039` の 表 T-252 の `DS-13`、欄の出し方は `FR-042` の 表 T-338 が持つ |
| AT-60 | `TaskGroupMember` | `taskUid` | 整数 | 否 | PK/FK | GRS | — | 載るタスク。**1 つのタスクは 1 つのタスクグループにしか載らない**ので、これだけで一意である |
| AT-61 | `TaskGroupMember` | `taskGroupId` | 文字列（UUID） | 否 | FK | GRS | — | 載せるタスクグループ |
| AT-63 | `Calendar` | `uid` | 整数 | 否 | PK | Own | `Calendars/Calendar/UID` | 暦の識別子 |
| AT-64 | `Calendar` | `name` | 文字列 | 可 | — | Own | `Calendars/Calendar/Name` | 暦の名前 |
| AT-65 | `Calendar` | `isBaseCalendar` | 真偽 | 可 | — | Own | `Calendars/Calendar/IsBaseCalendar` | 基準の暦か |
| AT-66 | `Calendar` | `baseCalendarUid` | 整数 | 可 | FK | Consume | `Calendars/Calendar/BaseCalendarUID` | 継承元の暦 |
| AT-67 | `Calendar` | `ordinal` | 整数 | 否 | — | GRS | — | 出現順。書き出しで元の並びに戻す。`GRS` が足す暦（合流の `MG-5` ほか）は、既にある暦の最大の次を取る |
| AT-68 | `Calendar` | `carry` | 連想（文字列→文字列） | 否（空可） | — | Carry | — | 解釈しないスカラー |
| AT-69 | `Calendar` | `carryElements` | `CarryElement[]` | 否（空可） | — | Carry | — | `WorkWeeks` ほか、行にならなかった子要素 |
| AT-70 | `Calendar` | `weekDays` | `WeekDay[]` | 否（空可） | — | Consume | `Calendars/Calendar/WeekDays/WeekDay` | **曜日ごとの稼働**（表 T-053 の `DF-1`） |
| AT-71 | `Calendar` | `exceptions` | `Exception[]` | 否（空可） | — | Consume | `Calendars/Calendar/Exceptions/Exception` | **例外日**（表 T-053 の `DF-1`） |
| AT-72 | `WeekDay` | `ordinal` | 整数 | 否 | PK | GRS | — | 親の中での出現順。`GRS` が足す曜日の行（表 T-108 の `CM-39` ほか）は、同じ親の中の最大の次を取る |
| AT-73 | `WeekDay` | `dayType` | 整数（1〜7） | 可 | — | Own | `Calendars/Calendar/WeekDays/WeekDay/DayType` | 曜日。**`1` が日曜で、土曜の `7` まで 1 ずつ増える**（正は Chapter 6.2 が指す公式 XSD）。⚠️ **`0` は例外日を表すので本列は採らない** —— 例外日は `Exception` が持つ。⛔ **`Project.weekStartDay` とは番号が 1 ずれる** —— 交換相手が列ごとに別の体系を使っている。 |
| AT-74 | `WeekDay` | `dayWorking` | 真偽 | 可 | — | Own | `Calendars/Calendar/WeekDays/WeekDay/DayWorking` | 稼働日か |
| AT-158 | `WeekDay` | `workingTimes` | `WorkingTime[]` | 否（空可） | — | Consume | `Calendars/Calendar/WeekDays/WeekDay/WorkingTimes/WorkingTime` | 時間帯（`WorkingTime` の並び、始まりの順）。空は「時間帯を持たない」であり、稼働日なら `tbl-settings.md` の `S-580` の時間帯で読む（`01-04-requirements.md` の `FR-054`）。⚠️ 公式 XSD は 1 つに 5 つまでとする（`maxOccurs`）—— 上限と並びの不変条件は `05-07-design.md` の 表 T-220 の `IV-24` |
| AT-75 | `WeekDay` | `carry` | 連想（文字列→文字列） | 否（空可） | — | Carry | — | 解釈しないスカラー |
| AT-76 | `WeekDay` | `carryElements` | `CarryElement[]` | 否（空可） | — | Carry | — | 行にならなかった子要素 |
| AT-77 | `Exception` | `ordinal` | 整数 | 否 | PK | GRS | — | 親の中での出現順 |
| AT-78 | `Exception` | `name` | 文字列 | 可 | — | Own | `Calendars/Calendar/Exceptions/Exception/Name` | 例外の名前 |
| AT-79 | `Exception` | `fromDate` | 日時 | 可 | — | Own | `…/Exception/TimePeriod/FromDate` | 繰り返しの無い例外日（`AT-82`）では、`toDate` までが実日付の範囲（`00:00:00` 〜 `23:59:00`）であり、その日の時間帯を `workingTimes` で置き換える（`01-04-requirements.md` の `FR-088` の 表 T-344 の `WC-4`）。⚠️ 繰り返しの例外日では繰り返しの起点であって実日付の範囲ではない |
| AT-80 | `Exception` | `toDate` | 日時 | 可 | — | Own | `…/Exception/TimePeriod/ToDate` | 同上（範囲の終わり） |
| AT-81 | `Exception` | `dayWorking` | 真偽 | 可 | — | Own | `…/Exception/DayWorking` | 稼働日か |
| AT-82 | `Exception` | `recurrenceKind` | 整数（1〜9） | 可 | — | Consume | `…/Exception/Type` | 繰り返しの種別。`1` 日次 / `2` 年次（日付指定）/ `3` 年次（位置指定）/ `4` 月次（日付指定）/ `5` 月次（位置指定）/ `6` 週次 / `7` 日数指定 / `8` 稼働日数指定 / `9` 繰り返しなし（正は Chapter 6.2 が指す公式 XSD）。⭐ 繰り返しの無い例外日とは、本列が `9` か空の行と、`1` で `carry` の `Period`（繰り返しの間隔）が無いか `1` の行である —— 交換相手の公式の例は、1 回きりの休日を `Type` 1・`Occurrences` 1・`EnteredByOccurrences` 0 と書く（Microsoft Learn の Project XML の `Occurrences` の要素の例）。間隔 1 の日次は範囲の毎日であり、範囲そのものである。それ以外の行は繰り返しの例外日であり、稼働日の数えにも塗りにも使わない（`01-04-requirements.md` の `FR-054`） —— 範囲の全日の休みとして数えると、毎年 1 日の祝日が何年ぶんも非稼働になる。`GRS` が足す例外日は `1` とする（`FR-088` の 表 T-344 の `WC-6`）。書き出す形は 表 T-033 の `EX-13` |
| AT-159 | `Exception` | `workingTimes` | `WorkingTime[]` | 否（空可） | — | Consume | `…/Exception/WorkingTimes/WorkingTime` | 時間帯（`WorkingTime` の並び、始まりの順）。空は「時間帯を持たない」であり、稼働日なら `tbl-settings.md` の `S-580` の時間帯で読む（`01-04-requirements.md` の `FR-054`）。⚠️ 公式 XSD は 1 つに 5 つまでとする（`maxOccurs`）—— 上限と並びの不変条件は `05-07-design.md` の 表 T-220 の `IV-24` |
| AT-83 | `Exception` | `carry` | 連想（文字列→文字列） | 否（空可） | — | Carry | — | 解釈しないスカラー |
| AT-84 | `Exception` | `carryElements` | `CarryElement[]` | 否（空可） | — | Carry | — | 行にならなかった子要素 |
| AT-160 | `WorkingTime` | `ordinal` | 整数 | 否 | PK | GRS | — | 親の中での出現順。`GRS` が書く時間帯は始まりの順に並べる |
| AT-161 | `WorkingTime` | `fromTime` | 時刻 | 可 | — | Own | `…/WorkingTimes/WorkingTime/FromTime` | 時間帯の始まり（`xsd:time` の字面、1 分の単位） |
| AT-162 | `WorkingTime` | `toTime` | 時刻 | 可 | — | Own | `…/WorkingTimes/WorkingTime/ToTime` | 時間帯の終わり（`xsd:time` の字面、1 分の単位）。⭐ `00:00:00` は 24:00（その日の終わり）と読む（`05-07-design.md` の 表 T-220 の `IV-24`） |
| AT-85 | `Resource` | `uid` | 整数 | 否 | PK | Own | `Resource/UID` | 担当の識別子 |
| AT-86 | `Resource` | `name` | 文字列 | 可 | — | Own | `Resource/Name` | 担当名 |
| AT-87 | `Resource` | `resourceKind` | 整数 | 可 | — | Own | `Resource/Type` | `0` = 材料 / `1` = 作業 / `2` = 費用 |
| AT-88 | `Resource` | `isCostResource` | 真偽 | 可 | — | Own | `Resource/IsCostResource` | 費用資源か |
| AT-89 | `Resource` | `calendarUid` | 整数 | 可 | FK | Consume | `Resource/CalendarUID` | 交換相手の担当ごとの暦。稼働日の数え上げには使わない（`FR-054`） |
| AT-90 | `Resource` | `carry` | 連想（文字列→文字列） | 否（空可） | — | Carry | — | 解釈しないスカラー 59 |
| AT-91 | `Resource` | `carryElements` | `CarryElement[]` | 否（空可） | — | Carry | — | 行にならなかった子要素 6 |
| AT-92 | `Assignment` | `uid` | 整数 | 否 | PK | Own | `Assignment/UID` | 割当の識別子 |
| AT-93 | `Assignment` | `taskUid` | 整数 | 可 | FK | Consume | `Assignment/TaskUID` | 就くタスク |
| AT-94 | `Assignment` | `resourceUid` | 整数 | 可 | FK | Consume | `Assignment/ResourceUID` | 就く担当 |
| AT-95 | `Assignment` | `carry` | 連想（文字列→文字列） | 否（空可） | — | Carry | — | 解釈しないスカラー 58 |
| AT-96 | `Assignment` | `carryElements` | `CarryElement[]` | 否（空可） | — | Carry | — | 行にならなかった子要素 3 |
| AT-97 | `TaskVisual` | `taskUid` | 整数 | 否 | PK/FK | GRS | — | 対象のタスク。**どの `Task` も、ちょうど 1 つの `TaskVisual` から指される**（`05-07-design.md` の 表 T-220 の `IV-23`）。色も形も決めていないタスクは、本列のほかがすべて `null` の 1 つを持つ |
| AT-100 | `TaskVisual` | `shapeKind` | 列挙（5 値） | 可（`null` = `Task.milestone` から解く） | — | GRS | — | 描画の形だけを決める。`Task.milestone` を変えない（表 T-012）。`'milestone'` であるかどうかは `Task.milestone` が真であるかどうかと食い違えない（`05-07-design.md` の表 T-220 の `IV-22`） |
| AT-101 | `TaskVisual` | `milestoneGlyph` | 列挙（15 値） | 可 | — | GRS | — | `shapeKind` が `'milestone'` のときだけ見る。**既定は `'diamond'`** |
| AT-102 | `TaskVisual` | `fillColor` | 文字列 | 可（`null` = テーマから解く） | — | GRS | — | 塗り。`_assets/tbl-settings.md` の表 T-294 の保存する綴り（例: `red`）か、カスタムカラーの `明るいテーマの値/暗いテーマの値`（それぞれ `#rrggbb` か空、両方空は無い。例: `#c0504d/`）。規則は表 T-017b。輪郭と同時に透明にできない（`FR-007`、`05-07-design.md` の表 T-220 の `IV-9`） |
| AT-103 | `TaskVisual` | `strokeColor` | 文字列 | 可（同上） | — | GRS | — | 輪郭。同上 |
| AT-104 | `TaskVisual` | `strokeWidthPx` | 整数（px） | 可（`null` = 表 T-201 の `S-39`） | — | GRS | — | 輪郭（枠線）の太さ。予定バーと実績バーの縁の両方をこの太さで描く。`null` は `_assets/tbl-settings.md` の表 T-201 の `S-39` の太さで描く。範囲はハイライトボックスとコメントボックスの枠の太さ（表 T-217 の `S-369` ・ `S-374`）と揃える（`FR-007` の 表 T-017 の `CL-2`） |
| AT-105 | `TaskOrigin` | `taskUid` | 整数 | 否 | PK/FK | GRS | — | 対象のタスク。**行が無い = `GRS` 生まれ** |
| AT-106 | `TaskOrigin` | `sourceProjectId` | 文字列 | 可 | — | GRS | — | 取り込み元のプロジェクト |
| AT-107 | `TaskOrigin` | `sourceUid` | 整数 | 否 | — | GRS | — | 取り込み元でのタスクの識別子 |
| AT-108 | `TaskOrigin` | `lastSeenImportSequence` | 整数 | 否 | — | GRS | — | 最後に見た取り込みの通し番号（`MG-13`） |
| AT-109 | `TaskOrigin` | `importSessionId` | 文字列 | 可 | — | GRS | — | 取り込み 1 回の識別子 |
| AT-110 | `CommentBox` | `id` | 文字列（UUID） | 否 | PK | GRS | — | 注記の識別子 |
| AT-111 | `CommentBox` | `leaderShapeKind` | 列挙（2 値） | 可 | — | GRS | — | 引き出し線の形 |
| AT-112 | `CommentBox` | `text` | 文字列 | 可 | — | GRS | — | 本文。「コメント」と略さない（`U-14`） |
| AT-113 | `CommentBox` | `anchorDate` | 日時 | 可 | — | GRS | — | 線先の自由点の日時。横は、この日時（分まで）を時間軸に置いた位置（`05-07-design.md` の 表 T-221 の `LF-15`）。吸着しているあいだも、吸着した点の日時を持つ（対象を消したときに戻る所） |
| AT-114 | `CommentBox` | `anchorTaskGroupId` | 文字列（UUID） | 可 | FK | GRS | — | 線先の自由点のタスクグループ。吸着しているあいだも、吸着した点が描かれた帯のタスクグループを持つ |
| AT-115 | `CommentBox` | `bodyOffsetPx` | `{ dx, dy }` | 可 | — | GRS | — | 留めた点から本文の左下隅までのずれ（`FR-019`） |
| AT-163 | `CommentBox` | `anchorBandFraction` | 数値（0〜1） | 可（`null` = 0.5、帯の縦の中央） | — | GRS | — | 線先の自由点の、帯の中の高さ。帯の上端を 0、下端を 1 とする割合（`05-07-design.md` の 表 T-221 の `LF-15`） |
| AT-164 | `CommentBox` | `anchorTaskUid` | 整数 | 可（`null` = タスクに吸着していない） | FK | GRS | — | 線先が吸着したタスクの `UID`。`anchorHighlightBoxId` と同時には持たない（`FR-019`） |
| AT-165 | `CommentBox` | `anchorTaskFigure` | 列挙（3 値） | 可（`anchorTaskUid` と同時に `null`） | — | GRS | — | 線先が吸着したタスクの図形 —— 予定バー・実績バー・マイルストーンの図形（`FR-019`） |
| AT-166 | `CommentBox` | `anchorHighlightBoxId` | 文字列（UUID） | 可（`null` = ハイライトボックスに吸着していない） | FK | GRS | — | 線先が吸着したハイライトボックスの識別子。`anchorTaskUid` と同時には持たない（`FR-019`） |
| AT-167 | `CommentBox` | `anchorSnapPoint` | 列挙（8 値） | 可（吸着していなければ `null`） | — | GRS | — | 線先が吸着した、対象の 8 点のどれか —— 四隅と 4 辺の中点（`LF-15`）。対象を持つときだけ持つ（`FR-019`） |
| AT-148 | `CommentBox` | `strokeColor` | 文字列 | 可（`null` = 注記の色 `S-312`） | — | GRS | — | 本文の箱の枠と引出し線の色。形は `AT-102` と同じ。ただし透明は取らない（`FR-019`） |
| AT-149 | `CommentBox` | `strokeWidthPx` | 整数（px） | 可（`null` = 表 T-217 の既定） | — | GRS | — | 枠と引出し線の太さ。`null` と範囲は `_assets/tbl-settings.md` の表 T-217 の `S-374`。ズームによらず一定に描く（`FR-019`） |
| AT-150 | `CommentBox` | `fillColor` | 文字列 | 可（`null` = 地の色 `S-146`） | — | GRS | — | 本文の箱の塗りの色。形は `AT-102` と同じ。透明も取る（`FR-019`） |
| AT-151 | `CommentBox` | `fillTransparencyPercent` | 整数（0〜100） | 可（`null` = 表 T-217 の既定） | — | GRS | — | 本文の箱の塗りの透過率。**0 は不透明、100 は透明**。`null` と範囲は `_assets/tbl-settings.md` の表 T-217 の `S-375`（`FR-019`） |
| AT-152 | `CommentBox` | `textColor` | 文字列 | 可（`null` = 文字の色 `S-147`） | — | GRS | — | 本文の字の色。形は `AT-102` と同じ。ただし透明は取らない（`FR-019`） |
| AT-168 | `CommentBox` | `fontSizePx` | 整数（px） | 可（`null` = 表 T-217 の既定） | — | GRS | — | 本文の字の大きさ（フォントサイズ）。`null` と範囲は `_assets/tbl-settings.md` の表 T-217 の `S-624`。ズームによらず一定に描く（`FR-097`） |
| AT-116 | `HighlightBox` | `id` | 文字列（UUID） | 否 | PK | GRS | — | 注記の識別子 |
| AT-117 | `HighlightBox` | `start` | 日時 | 可 | — | GRS | — | 囲む範囲の左端 |
| AT-118 | `HighlightBox` | `finish` | 日時 | 可 | — | GRS | — | 囲む範囲の右端 |
| AT-119 | `HighlightBox` | `topTaskGroupId` | 文字列（UUID） | 可 | FK | GRS | — | 囲む範囲の上端のタスクグループ |
| AT-120 | `HighlightBox` | `bottomTaskGroupId` | 文字列（UUID） | 可 | FK | GRS | — | 囲む範囲の下端のタスクグループ |
| AT-121 | `HighlightBox` | `strokeColor` | 文字列 | 可 | — | GRS | — | 枠の色。形は `AT-102` と同じ。透明（線なし）も取るが、塗り（`AT-146`）と同時には取らない（`FR-019`）。`null` は注記の色 `S-312` で描く |
| AT-122 | `HighlightBox` | `cornerRadiusPx` | 数値 | 可 | — | GRS | — | 角の丸み |
| AT-145 | `HighlightBox` | `strokeWidthPx` | 整数（px） | 可（`null` = 表 T-217 の既定） | — | GRS | — | 枠の線の太さ。`null` と範囲は `_assets/tbl-settings.md` の表 T-217 の `S-369`。ズームによらず一定に描く（`FR-019`） |
| AT-146 | `HighlightBox` | `fillColor` | 文字列 | 可（`null` = 表 T-217 の既定） | — | GRS | — | 塗りの色。形は `AT-102` と同じ。透明も取る。`null` はテーマの色（`_assets/tbl-settings.md` の表 T-236 の `S-155`）で塗る。置くときは表 T-217 の `S-370`（透明）をコピーする（`FR-019`） |
| AT-147 | `HighlightBox` | `fillTransparencyPercent` | 整数（0〜100） | 可（`null` = 表 T-217 の既定） | — | GRS | — | 塗りの透過率。**0 は不透明、100 は透明**。`null` と範囲は `_assets/tbl-settings.md` の表 T-217 の `S-371`（`FR-019`） |
| AT-123 | `CarryElement` | `ordinal` | 整数 | 否 | PK | GRS | — | 所有者の中での出現順。所有者とこれで一意になる。これで元の位置に戻す |
| AT-124 | `CarryElement` | `name` | 文字列 | 否 | — | Carry | — | 交換相手での要素名。**綴りを変えない**（`W-9`） |
| AT-125 | `CarryElement` | `fields` | 連想（文字列→文字列） | 否（空可） | — | Carry | — | その要素が持つ葉 |
| AT-126 | `CarryElement` | `children` | `CarryElement[]` | 否（空可） | — | Carry | — | 入れ子の子。深さの上限は `_assets/tbl-settings.md` の `S-133` が持つ（`FR-023`）—— ⚠️ 信頼できない入力が運んでくる木であり、WBS の上限（`S-115`）とは別物である |
| AT-127 | `documentStamp` | `scheduleUpdatedAt` | 文字列（`ISO 8601`・UTC・秒） | 否 | — | GRS | — | スケジュールデータの群が動いた刻。動かす条件は `FR-063`。**監視（`AG-6`）が見るのはこれだけである** |
| AT-128 | `documentStamp` | `lastEditedBy` | 文字列 | 否 | — | GRS | — | 最後に書いた者。書く語の全数は 表 T-229 が持つ。取り消しの対象外（表 T-027）だけから成る書き込みでは動かない（`FR-063`） |
| AT-129 | `documentStamp` | `settingsUpdatedAt` | 文字列（`ISO 8601`・UTC・秒） | 否 | — | GRS | — | どちらの群であれ動いた刻。取り消しの対象外（表 T-027）だけから成る書き込みでは動かない（`FR-063`）。**秒までとする**（透かしと精度を揃える） |
| AT-140 | `documentStamp` | `fileSavedAt` | 文字列（`ISO 8601`・UTC・秒） | 可 | — | GRS | — | 開いているファイルへ最後に書いた時刻（`FR-101`）。**秒までとする**（`AT-127` / `AT-129` と揃える）。⛔ **スケジュールデータの群が動いた刻（`AT-127`）とは別物である** —— **あちらは文書の中身が動いた刻であり、本列はファイルへ書けた刻である。**⚠️ **まだ 1 度もファイルへ書いていないあいだは空とする** —— `FR-101` がその旨を画面に示す。⛔ **往復無損失の突き合わせから本列を外すこと** —— 保存のたびに変わるので、書き出して読み直した文書と元の文書は本列だけが必ず食い違う。⭐ **ファイルへ書けた時刻を持つのは本列だけである** —— MSPDI の `LastSaved` は列に持たず、書き出すその瞬間から作る（表 T-059 の `DV-12`）。保存の時刻を 1 か所に持ち、保存を日程の変更に数えないためである。⚠️ **文書を開いているあいだは本列を書き換えない** —— 書けた時刻の正は `FR-101` の 表 T-341 の下段であり、文書を運ぶバイト列の本列はそこから作る（同表の `HS-11`）。`Agent API` が手渡す文書と刻印の本列も、そこから作る（同表の `HS-12`） |
| AT-130 | `changeLog` | `ordinal` | 整数 | 否 | PK | GRS | — | 文書の中での出現順。`WeekDay` / `Exception` / `CarryElement` と同じ作法である |
| AT-131 | `changeLog` | `editedBy` | 文字列 | 否 | — | GRS | — | その版を書いた者 |
| AT-132 | `changeLog` | `explanation` | 文字列 | 否 | — | GRS | — | なぜそう変えたか（`UC-013`） |
| AT-133 | `changeLog` | `changedAt` | 文字列（`ISO 8601`・UTC・秒） | 否 | — | GRS | — | その版の時刻 |
| AT-134 | `BaselineTask` | `uid` | 整数 | 否 | PK | GRS | — | 重ねる相手での識別子。**現在の文書のタスクとはこの一致で対応づける**（`FR-015`） |
| AT-135 | `BaselineTask` | `name` | 文字列 | 可 | — | GRS | — | タスク名 |
| AT-136 | `BaselineTask` | `start` | 日時 | 可 | — | GRS | — | 変更前の予定の開始 |
| AT-137 | `BaselineTask` | `finish` | 日時 | 可 | — | GRS | — | 変更前の予定の終了 |
| AT-138 | `BaselineTask` | `milestone` | 真偽 | 可 | — | GRS | — | マイルストーンとして描くか |

## 5. 列にせず、書き出すときに作るもの

**Type**: SECTION

**表 T-059 — 書き出すときに作る値**

| 行 ID | エンティティ | 交換相手での名前 | 交換相手の要素 | 何から作るか |
| --- | --- | --- | --- | --- |
| DV-1 | `Project` | `finishDate` | `Project/FinishDate` | 最も遅い `Task.finish` の字面をそのまま書く —— 終了の側の時刻（`01-04-requirements.md` の 表 T-350）を継ぐ |
| DV-12 | `Project` | `lastSaved` | `Project/LastSaved` | 書き出すその瞬間の、その場所の時刻（帯を持たず秒まで）。文書には持たない —— ファイルへ書けた時刻は `AT-140` だけが持つ（`FR-101`）。往復の突き合わせでは比べない（`05-07-design.md` の 表 T-228 の `NR-7`） |
| DV-2 | `Project` | `saveVersion` | `Project/SaveVersion` | 取り込んだ値をそのまま返す。取り込まずに作った文書は `12`（`EX-1`） |
| DV-3 | `Project` | `currencyCode` | `Project/CurrencyCode` | `carry` に控えた原値 |
| DV-4 | `Task` | `id` | `Task/ID` | 書き出す順に振り直す。**`uid` とは別物で、可変である** |
| DV-5 | `Task` | `outlineLevel` | `Task/OutlineLevel` | `parentTaskUid` の木の深さ。**浅く丸めない**（`FR-004`） |
| DV-6 | `Task` | `outlineNumber` | `Task/OutlineNumber` | 木の道すじ。**照合の鍵にしない** |
| DV-7 | `Task` | `summary` | `Task/Summary` | 子を持つかどうか |
| DV-8 | `Task` | `duration` | `Task/Duration` | `start` から `finish` までの、文書の暦の稼働時間の合計（分、`01-04-requirements.md` の `FR-054`）を `PTnHnMnS` で書く。マイルストーン（`Task.milestone` が真）は `PT0H0M0S`。⭐ 交換相手の `Duration` の定義（稼働する時間の合計）と同じであり、公式の例は、水曜の `08:00:00` に始まり木曜の `17:00:00` に終わるタスクを `PT16H0M0S` と書く（Microsoft Learn の Project XML の `Task` の要素の例）。**人が編集していないタスクは受け取った値をそのまま返す** |
| DV-11 | `Task` | `actualDuration` | `Task/ActualDuration` | `FR-011` が日時から数えた実績の長さ（分）。**人がそのタスクの実績を編集していないあいだは、取り込んだ原値をそのまま返す**（表 T-019 の注記） |
| DV-10 | `Resource` | `id` | `Resource/ID` | 書き出す順に振り直す。**`uid` とは別物** |
| DV-13 | `Exception` | `occurrences` | `…/Exception/Occurrences` | `carry` に控えた原値。無く、行が `01-04-requirements.md` の 表 T-033 の `EX-13` に当たるときは `1` |
| DV-14 | `Exception` | `enteredByOccurrences` | `…/Exception/EnteredByOccurrences` | `carry` に控えた原値。無く、行が `EX-13` に当たるときは `0`（範囲を終わりの日で決める） |
| DV-15 | `Assignment` | `units` | `Assignment/Units` | `carry` に控えた原値。無いときは `1`（`01-04-requirements.md` の 表 T-033 の `EX-14`）。`GRS` は解釈しない |
