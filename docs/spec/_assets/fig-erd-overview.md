# データモデル — 概要（文書の全体像）

**UID**: DOC-FIG-ERD-OVERVIEW
**Version**: 0.3

> ⛔ 本書は生成物である。手で直さない —— 直しても次の `npm run gen` で消える。
> 唯一の正は `_source/erd.json` であり、本書はそれを `_source/erd_json_to_md.py` が生成したものである。
> **作り直す**: `npm run gen` ／ **ズレを検出する**: `npm run gen:check`（検査 16 が呼ぶ）。説明の散文は `05-07-design.md` が持つ。

## 1. 文書の全体像

**Type**: SECTION

**図 F-010 — 文書の全体像**

traces: FR-024

```mermaid
---
config:
  er:
    entityPadding: 6
---
erDiagram
    Document {
        文字列 grsJsonVersion "GRS JSON の形式のバージョン"
        文字列 writerBuiltAt "書いた GRS のビルドの時刻"
        オブジェクト documentStamp "文書刻印"
        オブジェクト documentSettings "文書設定"
        オブジェクト scheduleData "スケジュールデータ"
        配列 changeLogEntries "変更履歴"
    }
    scheduleData {
        オブジェクト project "Project"
        配列 calendars "Calendar"
        配列 tasks "Task"
        配列 resources "Resource"
        配列 assignments "Assignment"
        配列 taskGroups "TaskGroup"
        配列 baselineTasks "BaselineTask"
        配列 highlightBoxes "HighlightBox"
        配列 commentBoxes "CommentBox"
    }
    documentSettings {
        文字列 topEdgeTaskGroupId "S-78"
        配列 pinnedTaskGroupIds "S-126"
    }
    documentStamp {
        UTC の時刻 scheduleDataUpdatedAt "データが変わった時"
        UTC の時刻 documentUpdatedAt "文書が変わった時"
        UTC の時刻 fileSavedAt "保存した時"
        Editor lastEditedBy "最後に編集した者"
    }
    changeLogEntries {
        UTC の時刻 changedAt "変更の時"
        オブジェクト changedBy "変更した者"
        文字列 affectedArea "及んだ部分"
        文字列 changeDescription "何が変わったか"
        文字列 reason "理由"
        文字列 remarks "そのほか"
    }
    Document ||--|| scheduleData : "スケジュールデータ"
    Document ||--o| documentSettings : "文書設定"
    Document ||--o| documentStamp : "文書刻印"
    Document ||--o{ changeLogEntries : "変更履歴"
    scheduleData ||--o{ PredecessorLink : "tasks の各要素の下に入れ子"
    scheduleData ||--o{ WeekDay : "calendars の各要素の下に入れ子"
    scheduleData ||--o{ Exception : "calendars の各要素の下に入れ子"
    scheduleData ||--o{ WorkingTime : "曜日と例外日の各要素の下に入れ子"
    scheduleData ||--o{ ImportOrigin : "tasks の各要素の grs の下に入れ子"
    scheduleData ||--o{ LeaderTarget : "commentBoxes の各要素の下に入れ子"
    scheduleData ||--o{ MspdiElement : "通過の 4 つのリストの要素"
    documentStamp ||--|| Editor : "最後に編集した者"
    documentSettings |o--|| scheduleData : "上の端が指すタスクグループ。弱い参照"
    documentSettings }o--|| scheduleData : "ピン止めしたタスクグループ。弱い参照"
```
