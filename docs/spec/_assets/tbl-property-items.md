# プロパティ項目 — 表 T-016

**UID**: DOC-TBL-PROPERTY-ITEMS
**Version**: 0.1

> ⛔ 本書は生成物である。  
> 手で直さない —— 直しても次の `npm run gen` で消える。
> **プロパティ項目の唯一の正は `_source/property-items.json` である。**  
> 本書はそれを `_source/property_items_json_to_md.py` が印字したものである。
> **作り直す**: `npm run gen` ／ **ズレを検出する**: `npm run gen:check`（検査 16 が呼ぶ）。

規則は `FR-006` が持つ。  
本書は全数と、各行の列・入力の型・対象・出す種類・備考・交換相手の対応を印字する。

⛔ **`対象` の欄は、その行を出すのがどちらの選択のときかを言う（MUST）** —— `FR-006` が「いま選ばれているものと同じ「対象」を持つ行だけを出すこと（MUST）」と定める。  
⚠️ **本表の並びは印刷順そのものなので、対象を持たないと `TaskGroup` の `minHeight` が`Task` のパネルにも出る**。

⛔ **`出す種類` の欄は、対象が `Task` の行を、タスクとマイルストーンのどちらを選んだときに出すかを言う（MUST）** —— `FR-006` が `Task.milestone` で絞ると定める。  
⚠️ **対象が `Task` でない行は欄を持たない（`—`）。**

⛔ **画面に出す名は本表に無い（MUST NOT）** —— `FR-038` が「画面に刷る語は、言語ごとの辞書として 1 か所に持つこと（MUST）」と定めるので、表示名は `_source/display-words.json` の `properties` 節が同じ行 ID で持つ。  
⚠️ **本表の `列` は GRS JSON の列名であって、画面に出す名ではない。**  
`PR-5` の `actualDuration` と `PR-9` の `actualToPlannedDurationPercent` だけは、GRS JSON に書かずに日付から求める値の名である（`FR-011` の `IMPS-417`、`FR-012`）。

⛔ **画面に出す名は画面の言語に従う（`FR-038`）。**  
⭐ **交換形式の列名は本表の `列` の欄が持つ** —— **往復の手がかりはそこに在り、画面に出す名が担うものではない。**

⛔ **選択の候補・数値の下限と上限・日付である列を本表へコピーしてはならない（MUST NOT）** —— `_source/grs-document.schema.json` と `DATE_COLUMNS` が既に持つ。  
コピーすると正が 2 か所になる。

**表 T-016 — プロパティ項目**

| 行 ID | 列（`GRS JSON`）| 入力の型 | 対象 | 出す種類 | 備考 | MSPDI |
| --- | --- | --- | --- | --- | --- | --- |
| PR-1 | `name` | 文字 | `Task` | `both` | バーに描くラベル | `Task/Name` |
| PR-34 | `uid` | 数値（読み取り専用） | `Task` | `both` | **読み取り専用。<br>** 文書の中で一意・不変の番号（`_assets/fig-erd-detail.md` の `AT-24`）。<br>表示するだけであり、エクスポートの順で変わる `Task/ID`（`DV-4`）ではない | `Task/UID` |
| PR-16 | `assignee` | 選択 | `Task` | `both` | GRS は割当から担当名を求める。<br>利用者は着手後も担当を変更できる（`FR-008`・表 T-225）。<br>GRS は担当の変更を通知しない。 | GRS は担当のいる葉のタスクに `Assignment/ResourceUID` を書く。<br>GRS は子を持つ親タスクの担当名を `Task/Contact` に書く（`EX-41`・`EX-50`）。 |
| PR-3 | `start` | 日時 | `Task` | `task` | **予定**の開始日 | `Task/Start`（入力は予定、出力は表 T-764） |
| PR-47 | `finish` | 日時 | `Task` | `task` | **予定**の終了日。<br>⭐ 開始日と別の行にする —— 1 行に 2 つの日付を並べると、名が 2 つの値を兼ね、狭いパネルで折り返す | `Task/Finish`（入力は予定、出力は表 T-764） |
| PR-35 | `start` / `finish` | 日時（1 つの入力） | `Task` | `milestone` | マイルストーンの**予定**の日。<br>1 つの入力で `start` と `finish` へ同じ日を書く（表 T-108 の `CM-105`） —— MSPDI のマイルストーンは開始と終了が同じ日である。<br>空のまま確定したときの扱いは `FR-006` の `start` ／ `finish` の欄と同じ | `Task/Start`・`Task/Finish`（入力は予定、出力は表 T-764） |
| PR-4 | `actualStart` | 日時 | `Task` | `task` | 未着手のタスクに実績開始日を入れたとき、GRS は、入れた日時を `actualStart` として、表 T-245 の `GO-6` と同じ規則で `actualStop` を求め、`actualStart` と `actualStop` を 1 回の `CM-13` で置いて進行中（表 T-019 の `PA-2`）にする —— 実績開始日だけを持つタスクは無い（`PA-2` は `actualStop` を要る）。<br>マイルストーンは `PR-36` に従う。 | `Task/ActualStart` |
| PR-6 | `actualFinish` | 日時 | `Task` | `task` | 完了したときだけ入る | `Task/ActualFinish` |
| PR-36 | `actualStart` / `actualFinish` | 日時（1 つの入力） | `Task` | `milestone` | マイルストーンの実績の日。<br>1 つの入力で `actualStart` と `actualFinish` へ同じ日を書き、表 T-019 の `PA-5`（完了）に置く。<br>空にしたときは両方を空にして `PA-1`（未着手）に置く（どちらも 表 T-108 の `CM-13`） | `Task/ActualStart` `Task/ActualFinish`（同じ日） |
| PR-5 | `actualDuration` | 数値 | `Task` | `task` | GRS は `IMPS-412`〜`IMPS-414` に従って実績の長さを分で求める。<br>GRS は時刻を表示する間は `d`・`h`・`m`、時刻を隠す間は整数の稼働日で入力を読む（`FR-158`・`TX-3`・`TX-10`）。<br>GRS は `Task.actualStart` から入力分の稼働時間を進めて、完了時は `Task.actualFinish`、進行中と中断中は `Task.actualStop` を決める。<br>GRS は日付欄と同じ幅の入力欄の右に単位を示す（`FR-006`）。 | —（`Task/ActualDuration` は `EX-32` の期間を表し、非稼働日の端の日を数えない —— `LM-22`。<br>） |
| PR-9 | `actualToPlannedDurationPercent` | 数値（読み取り専用） | `Task` | `task` | GRS は `FR-012` の予実期間比を読み取り専用で示す。<br>GRS は計算値を文書に保存しない。 | —（`Task/PercentComplete` は `EX-31` の完了率を表す。<br>） |
| PR-7 | `plannedResume` | 日時 | `Task` | `task` | GRS は `PA-3` の再開予定日を示す。 | GRS は `Task/Resume` を読み、出力を省く（`EX-29`）。 |
| PR-8 | `isSuspended` | 真偽 | `Task` | `task` | GRS は `PA-3` と `PA-4` だけに `true` を記録する。<br>GRS は中断以外の状態ではキーを省く。 | GRS は表 T-762 に従って中断を判定する。<br>GRS は `EX-29`・`EX-30` に従って再開情報を省く。 |
| PR-10 | `deadline` | 日時 | `Task` | `both` | 終了日とは別の独立マーク | `Task/Deadline` |
| PR-17 | `grs.style.milestoneShape` | 選択 | `Task` | `milestone` | マイルストーンの図形（`_assets/fig-erd-detail.md` の `AT-101`）。<br>置いた後も変えられること（`FR-078`） | 無い（`GRS JSON` のみ） |
| PR-14 | `grs.startSlopeElapsedMinutes` | 文字 | `Task` | `task` | 開始の日付の曖昧さを、端の斜めで表す（分）。<br>**適用する形状は表 T-012a の `FD-5` が限る**。<br>欄は 1 つで、`d` ／ `h` ／ `m` で読む（表 T-456 の `IMPS-2119`・`IMPS-2120`、綴りは 表 T-375 の `TX-13`） | `Task/ExtendedAttribute`（通常の列は無い。<br>拡張領域を使うのは本行と `PR-57` だけである。<br>枠の選び方は 表 T-033 の `EX-6`） |
| PR-57 | `grs.finishSlopeElapsedMinutes` | 文字 | `Task` | `task` | 終了の日付の曖昧さを、端の斜めで表す（分）。<br>**適用する形状は表 T-012a の `FD-5` が限る**。<br>欄は 1 つで、`d` ／ `h` ／ `m` で読む（表 T-456 の `IMPS-2119`・`IMPS-2120`、綴りは 表 T-375 の `TX-13`） | `Task/ExtendedAttribute`（通常の列は無い。<br>拡張領域を使うのは本行と `PR-14` だけである。<br>枠の選び方は 表 T-033 の `EX-6`） |
| PR-15 | `parentTaskUid` | タスクの参照 | `Task` | `both` | 階層の深さはここから導出する。<br>出し方と押した先は 表 T-351 の `PTL-15` 〜 `PTL-17` に従う | `Task/OutlineLevel` へ導出 |
| PR-37 | `predecessors` | タスクの参照（読み取り専用） | `Task` | `both` | **読み取り専用。<br>** 文書の列ではない —— この `Task` を後続に持つ依存（`Dependency`）の先行タスクを、1 本につき 1 行で示す。<br>並びは先行の `uid` の昇順。<br>依存が無いときは空の欄とする。<br>⭐ 1 行は、先行タスクの名をリンクで出し（押したら 表 T-351 の `PTL-16` と同じく、そのタスクへ `FR-151` の 表 T-332 の飛び方で飛び、選ぶ）、種別が FS（表 T-018 の `DP-1`）でないときだけその右に種別の略号のラベルを、ラグ（`AT-47`）が 0 でないときだけその右にラグを置く。<br>ラベルのツールチップ（表 T-028 の `IN-3`）は種別の向きを言う語とし、略号は 表 T-018 から、語は `FR-038` の辞書から取る。<br>⭐ FS だけを使う文書では、名だけが並ぶ —— 種別のラベルを毎行に出すと、まれな種別が埋もれる。<br>⚠️ 依存のパネル（`PR-43`・`PR-44`）の名と `uid` の形とは別である | `Task/PredecessorLink/PredecessorUID` |
| PR-38 | `successors` | タスクの参照（読み取り専用） | `Task` | `both` | **読み取り専用。<br>** 文書の列ではない —— この `Task` を先行に持つ依存の後続タスクを、1 本につき 1 行で示す。<br>並びは後続の `uid` の昇順。<br>依存が無いときは空の欄とする。<br>⭐ 1 行は、後続タスクの名をリンクで出し（押したら 表 T-351 の `PTL-16` と同じく、そのタスクへ `FR-151` の 表 T-332 の飛び方で飛び、選ぶ）、種別が FS（表 T-018 の `DP-1`）でないときだけその右に種別の略号のラベルを、ラグ（`AT-47`）が 0 でないときだけその右にラグを置く。<br>ラベルのツールチップ（表 T-028 の `IN-3`）は種別の向きを言う語とし、略号は 表 T-018 から、語は `FR-038` の辞書から取る。<br>⭐ FS だけを使う文書では、名だけが並ぶ —— 種別のラベルを毎行に出すと、まれな種別が埋もれる。<br>⚠️ 依存のパネル（`PR-43`・`PR-44`）の名と `uid` の形とは別である | 無い（後続のタスクの `PredecessorLink` から導く） |
| PR-2 | `notes` | 複数行 | `Task` | `both` |  | `Task/Notes` |
| PR-58 | `grs.aiUsageNote` | 複数行 | `Task` | `both` | AI の使用量と料金の見積もりや実績（`AT-244`）。<br>空にして確定するとキーを除く（表 T-381 の `IMPS-2195`） | 無い（`GRS JSON` のみ） |
| PR-51 | `hyperlinkAddress` | 文字 | `Task` | `both` | ハイパーリンクの URL（`fig-erd-detail.md` の `AT-207`）。<br>空にして確定するとプロパティを除く。<br>`javascript:`・`vbscript:`・`data:` で始まる値は確定を断る（Chapter 6.1 の 表 T-220 の `IV-25`）。<br>⭐ 人がこの欄に貼ったときは、その 1 回の貼り付けの中身だけを読み、HTML に `<a href>` があれば、最初の `<a href>` の URL をこの欄に、その文字（ページ名）を同じ実体の `hyperlink` の欄に入れる —— `hyperlink` の欄に既に字があるときは題を上書きしない。<br>HTML が無ければ貼った文字だけをこの欄に入れる（表 T-008 の `CHN-9`）。<br>持つタスクとマイルストーンは名称ラベルの右肩の上にハイパーリンクのアイコンを描く（`FR-109` の 表 T-444 の `IMPS-2030`） | `Task/HyperlinkAddress` |
| PR-52 | `hyperlink` | 文字 | `Task` | `both` | ハイパーリンクのタイトル（`fig-erd-detail.md` の `AT-206`）。<br>ハイパーリンクの URL ではない。<br>空にして確定するとプロパティを除く | `Task/Hyperlink` |
| PR-40 | `grs.style.stroke.widthPx` | 数値 | `Task` | `both` | 枠線の太さ（px、予定バーと実績バーの縁の両方に掛ける。<br>`_assets/fig-erd-detail.md` の `AT-104`）。<br>空の欄は `null` ＝ `_assets/tbl-settings.md` の 表 T-201 の `S-39` の太さで描く。<br>範囲は `AT-104` が持つ | 無い（`GRS JSON` のみ） |
| PR-39 | `grs.style.stroke.color` | 色 | `Task` | `both` | 枠線の色（`FR-007`）。<br>欄の並べ方は 表 T-017b の `CV-9` | 無い（`GRS JSON` のみ） |
| PR-12 | `grs.style.fill.color` | 色 | `Task` | `both` | 塗りの色（`FR-007`）。<br>欄の並べ方は 表 T-017b の `CV-9` | 無い（`GRS JSON` のみ） |
| PR-18 | `name` | 文字 | `TaskGroup` | — | タスクグループ名。<br>⚠️ **実体は `fig-erd-detail.md` の `AT-53` である** —— 表 T-023 の `MK-13` が名指すのはそちらであり、本行はその値をパネルに出す項目のほうである | 無い（`GRS JSON` のみ） |
| PR-20 | `minHeightPx` | 数値 | `TaskGroup` | — | タスクグループの最小の高さ（表示の倍率 100 のときの画面の px。<br>縦のズームでは伸び縮みしない）。<br>`null` ＝ 下限なし（欄ではチェックを外した状態 —— `FR-042` の 表 T-338 の `MH-2`）。<br>欄の出し方は同表が持つ | 無い（`GRS JSON` のみ） |
| PR-33 | `allowedEditorGroupName` | 文字 | `TaskGroup` | — | タスクグループを編集できるグループの名乗り（`fig-erd-detail.md` の `AT-144`）。<br>空の欄は `null` ＝ 誰でも編集できる。<br>⭐ **人だけが入れ・消せる項目である** —— `allowedEditorGroupName` が `null` でないタスクグループでも編集でき、`Agent API` からは書けない。<br>規則は `FR-111` の 表 T-275 の `GP-1` が持つ | 無い（`GRS JSON` のみ） |
| PR-55 | `hyperlinkAddress` | 文字 | `TaskGroup` | — | ハイパーリンクの URL（`fig-erd-detail.md` の `AT-214`）。<br>空にして確定するとプロパティを除く。<br>`javascript:`・`vbscript:`・`data:` で始まる値は確定を断る（Chapter 6.1 の 表 T-220 の `IV-25`）。<br>⭐ 人がこの欄に貼ったときは、その 1 回の貼り付けの中身だけを読み、HTML に `<a href>` があれば、最初の `<a href>` の URL をこの欄に、その文字（ページ名）を同じ実体の `hyperlink` の欄に入れる —— `hyperlink` の欄に既に字があるときは題を上書きしない。<br>HTML が無ければ貼った文字だけをこの欄に入れる（表 T-008 の `CHN-9`）。<br>持つタスクグループの名前は青い字に下線で描く（表 T-051 の `HF-21`） | 無い（`GRS JSON` のみ） |
| PR-56 | `hyperlink` | 文字 | `TaskGroup` | — | ハイパーリンクのタイトル（`fig-erd-detail.md` の `AT-215`）。<br>ハイパーリンクの URL ではない。<br>空にして確定するとプロパティを除く | 無い（`GRS JSON` のみ） |
| PR-19 | `style.color` | 色 | `TaskGroup` | — | タスクグループの帯の色。<br>`null` ＝ テーマから解く | 無い（`GRS JSON` のみ） |
| PR-21 | `text` | 複数行 | `CommentBox` | — | 付箋の本文。<br>⚠️ **「コメント」と略さない**（`U-14`）。<br>⭐ **本行が 表 T-023 の `MK-13` の言う「本文の編集」の入口である** —— **図の上で打ち換える器は作らない** | 無い（`GRS JSON` のみ） |
| PR-50 | `style.font.sizePx` | 数値 | `CommentBox` | — | 本文の字の大きさ（フォントサイズ、px）。<br>⭐ 列が `null` の箱は、既定の値（`_assets/tbl-settings.md` の表 T-217 の `S-624`）を欄に出す —— 作成者は、何も置いていない箱が何 px で描かれているかを欄で読める。<br>欄を空にして確定すると `null` に戻る。<br>範囲は同じ行。<br>本文の欄のすぐ下に置く（`FR-006`） | 無い（`GRS JSON` のみ） |
| PR-53 | `hyperlinkAddress` | 文字 | `CommentBox` | — | ハイパーリンクの URL（`fig-erd-detail.md` の `AT-221`）。<br>空にして確定するとプロパティを除く。<br>`javascript:`・`vbscript:`・`data:` で始まる値は確定を断る（Chapter 6.1 の 表 T-220 の `IV-25`）。<br>⭐ 人がこの欄に貼ったときは、その 1 回の貼り付けの中身だけを読み、HTML に `<a href>` があれば、最初の `<a href>` の URL をこの欄に、その文字（ページ名）を同じ実体の `hyperlink` の欄に入れる —— `hyperlink` の欄に既に字があるときは題を上書きしない。<br>HTML が無ければ貼った文字だけをこの欄に入れる（表 T-008 の `CHN-9`）。<br>持つ箱は本文の箱の右肩の上にハイパーリンクのアイコンを描く（`FR-097` の 表 T-663 の `IMPS-2032`） | 無い（`GRS JSON` のみ） |
| PR-54 | `hyperlink` | 文字 | `CommentBox` | — | ハイパーリンクのタイトル（`fig-erd-detail.md` の `AT-222`）。<br>ハイパーリンクの URL ではない。<br>空にして確定するとプロパティを除く | 無い（`GRS JSON` のみ） |
| PR-48 | `id` | 命令 | `CommentBox` | — | [最前面に配置] —— 押すと、そのコメントボックスをコメントボックスの並びの最後へ移し（`CM-100`）、ほかのコメントボックスより前に描く（表 T-020 の `ZO-9`）。<br>列は書き換えない。<br>⭐ 本文の欄・フォントサイズの欄（`PR-50`）・ハイパーリンクの 2 つの欄（`PR-53`・`PR-54`）のすぐ下に置く —— 中身の欄の後で見た目の欄の先頭であり、重ねて隠れた箱を選んで本文を打つ流れの、すぐ手の届く所である（BGQA34 の問 10） | 無い（`GRS JSON` のみ） |
| PR-26 | `style.stroke.widthPx` | 数値 | `CommentBox` | — | 本文の箱の枠と引出し線の太さ（px）。<br>既定と範囲は `_assets/tbl-settings.md` の表 T-217 の `S-374` | 無い（`GRS JSON` のみ） |
| PR-28 | `style.stroke.color` | 色 | `CommentBox` | — | 本文の箱の枠と引出し線の色。<br>`null` ＝ `FR-019` が名指す注記の色（`_assets/tbl-settings.md` の 表 T-236 の `S-312`）。<br>並びは `FR-006` の見た目の行の順 | 無い（`GRS JSON` のみ） |
| PR-45 | `style.fill.color` | 色 | `CommentBox` | — | 本文の箱の塗りの色。<br>`null` ＝ `FR-019` が名指す地の色（`_assets/tbl-settings.md` の 表 T-236 の `S-146`）。<br>並びは `FR-006` の見た目の行の順 | 無い（`GRS JSON` のみ） |
| PR-27 | `style.fill.opacityPercent` | 数値 | `CommentBox` | — | 本文の箱の塗りの不透明度。<br>100 は不透明、0 は透明。<br>既定と範囲は `_assets/tbl-settings.md` の表 T-217 の `S-375` | 無い（`GRS JSON` のみ） |
| PR-46 | `style.font.color` | 色 | `CommentBox` | — | 本文の字の色。<br>`null` ＝ `FR-019` が名指す文字の色（`_assets/tbl-settings.md` の 表 T-236 の `S-147`）。<br>並びは `FR-006` の見た目の行の順 | 無い（`GRS JSON` のみ） |
| PR-49 | `id` | 命令 | `HighlightBox` | — | [最前面に配置] —— 押すと、そのハイライトボックスをハイライトボックスの並びの最後へ移し（`CM-101`）、ほかのハイライトボックスより前に描く（表 T-020 の `ZO-8`・`ZO-14`）。<br>列は書き換えない | 無い（`GRS JSON` のみ） |
| PR-23 | `style.stroke.widthPx` | 数値 | `HighlightBox` | — | 枠の線の太さ（px）。<br>既定と範囲は `_assets/tbl-settings.md` の表 T-217 の `S-369` | 無い（`GRS JSON` のみ） |
| PR-22 | `style.stroke.color` | 色 | `HighlightBox` | — | ハイライトボックスの枠の色（`CM-110`）。<br>`null` ＝ 注記の色 `S-312`（テーマ色に従わない —— 色の欄の語は既定の色）。<br>透明（線なし）も取るが、塗りと同時には取らない（`FR-019`、表 T-017b の `CV-9`） | 無い（`GRS JSON` のみ） |
| PR-25 | `style.fill.color` | 色 | `HighlightBox` | — | 塗りの色。<br>`null` ＝ テーマの色（`_assets/tbl-settings.md` の 表 T-236 の `S-155`）。<br>置くときは同書の `S-370`（透明 ＝ 塗らない）をコピーする。<br>規則は `FR-019` | 無い（`GRS JSON` のみ） |
| PR-24 | `style.fill.opacityPercent` | 数値 | `HighlightBox` | — | 塗りの不透明度。<br>100 は不透明、0 は透明。<br>既定と範囲は `_assets/tbl-settings.md` の表 T-217 の `S-371` | 無い（`GRS JSON` のみ） |
| PR-41 | `type` | 文字（読み取り専用） | `PredecessorLink` | — | **読み取り専用。<br>** 依存の種別（`_assets/fig-erd-detail.md` の `AT-46`）。<br>`FR-009` の 表 T-018 の `名` の欄の略号で示し、保存した数を出さない。<br>種別を変える命令は無い（表 T-108 の `CM-36` 〜 `CM-38`） | `PredecessorLink/Type` |
| PR-42 | `linkLag` | 数値 | `PredecessorLink` | — | ラグ（`_assets/fig-erd-detail.md` の `AT-47`）。<br>見せて打たせる単位は `_assets/tbl-settings.md` の 表 T-213 の `S-118` であり、保存した 0.1 分との換算と、稼働日でない形式の見せ方は `FR-009` が持つ。<br>依存線の行のうち編集できるのは本行だけである（`FR-009`、表 T-108 の `CM-38`） | `PredecessorLink/LinkLag` |
| PR-43 | `predecessorUid` | 文字（読み取り専用） | `PredecessorLink` | — | **読み取り専用。<br>** 先行タスク（`_assets/fig-erd-detail.md` の `AT-45`）。<br>`FR-038` の辞書の形（名と `uid`）で示す | `PredecessorLink/PredecessorUID` |
| PR-44 | `successorUid` | 文字（読み取り専用） | `PredecessorLink` | — | **読み取り専用。<br>** 文書の列ではない —— 依存を入れ子で持つ後続タスク（`_assets/fig-erd-detail.md` の `ET-3`）。<br>`FR-038` の辞書の形（名と `uid`）で示す | 無い（入れ子の位置が表す） |
