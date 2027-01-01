# 用語辞書 — 確定名の全数

**UID**: DOC-TBL-GLOSSARY
**Version**: 0.1

> ⛔ 本書は生成物である。  
> 手で直さない —— 直しても次の `npm run gen` で消える。
> **名前の唯一の正は `_source/glossary.json` である。**  
> 本書の表は、その名前を `_source/glossary_json_to_md.py` が刷ったものである —— 名前でない文と表の並びは `_source/glossary-tables.json` が、表 T-109 の行は `_source/icons.json` が持つ。
> **作り直す**: `npm run gen`（本書だけなら `npm run glossary`）／ **ズレを検出する**: `npm run gen:check`。

**本書は名前を `_source/glossary.json` から刷る。**  
本書の表と食い違う名前を他所で見たら、本書の表が勝つ。  
本書は `01-04-requirements.md` の Chapter 1.11 から参照される。

由来は前プロジェクトの命名確定版（`studies/03-ui-naming/ui-parts-ja.md` §2-1）である。

記法の規則と、単独で使ってはならない曖昧な日本語は **`01-04-requirements.md` の 1.12 表記規約**が持つ。  
ここには置かない。

> ⚠️ **数値（既定値・範囲）は本書に無い。**  
> 本書が持つのは**名前**である。
> 値は `tbl-settings.md`（`DOC-TBL-SETTINGS`）が持つ。  
> **名前と値を 2 か所で管理しない。**

## 1. データの語

**Type**: SECTION

**表 T-101 — データの語**

| 行 ID | 確定名（英） | 日本語 |
| --- | --- | --- |
| N-1 | `Task` | タスク。<br>`milestone` が真のときマイルストーンである。<br>⚠️ 描画の形は `TaskStyle.taskShape`（マイルストーンでは `TaskStyle.milestoneShape`）が別に持つ。<br>混同しない（往復の規則は `_assets/fig-erd-detail.md` の `AT-30`） |
| N-2 | `TaskGroup` | タスクグループ |
| N-3 | `Task.grs.taskGroupId` | タスクが載るタスクグループ。<br>`Task` 1 つは、タスクグループ 1 つに載る |
| N-4a | `item` | **選択対象**。<br>**当たり判定と選択の対象となるものの総称。<br>** 全数は表 T-023c の `SL-1` が持つ。<br>⚠️ **`Task` の別名ではない** —— 外延が広いので 1.12 の命名の規約（同じものを 2 つの語で呼ばない）には当たらない。<br>**`Task` 1 つを指すときは「タスク」と書く** |
| N-5 | `CommentBox` / `commentBoxes` | コメントボックス 1 つ分の型と、文書が持つその配列の鍵。<br>UI パーツ名は `Comment Box`（`U-14`） |
| N-6 | `HighlightBox` / `highlightBoxes` | ハイライトボックス 1 つ分の型と、文書が持つその配列の鍵。<br>UI パーツ名は `Highlight Box`（`U-15`） |
| N-7 | `grs.passthrough` / `passthroughCalendars` / `passthroughTasks` / `passthroughResources` / `passthroughAssignments` | インポートした交換形式の項目を、解釈せずにそのまま持ち回るための入れ物 |
| N-8 | `Project` | プロジェクト。<br>文書が表す 1 件 |
| N-9 | `Calendar` | カレンダー |
| N-10 | `Resource` | 担当。<br>⚠️ 「資源」という日本語は、範囲の記述（表 T-002 の `SO-8` / `SO-9`）と外部通信（表 T-003 の `CN-6`）では別の意味である |
| N-11 | `Assignment` | 割当。<br>どの担当がどのタスクに就くか |
| N-12 | `PredecessorLink` | 依存。<br>⚠️ 画面に描く線は `Dependency Line`（`U-16`）であり、別の語である |
| N-13 | `TaskStyle` | タスクの見せ方。<br>形・色・名前の置き方 |
| N-14 | `ImportOrigin` | インポート元の記録 |
| N-26 | `showMode` | タスクグループについて人が望む見せ方。<br>`shown` ／ `hidden` ／ `automatic` ／ `hiddenUntilZoomIn` の 4 つの値（`01-04-requirements.md` の `FR-018` の 表 T-329、`_assets/tbl-state-machines.md` の 表 T-328）。<br>⚠️ `automatic` は「展開している」ではない —— 人が何も決めていないタスクグループであり、何段描くかは倍率が決める |

## 2. プロパティ

**Type**: SECTION

**表 T-102 — プロパティ**

| 行 ID | 確定名（英） | 日本語 |
| --- | --- | --- |
| P-1 | `name` | 名称 |
| P-2 | `notes` | 備考 |
| P-3 | `start` / `finish` | 開始日 / 終了日 |
| P-4 | `actualStart` / `actualStop` / `actualFinish` | 実績開始日 / 実績最終日 / 実績終了日 |
| P-5 | `actualDuration` | 実績期間 |
| P-6 | `plannedResume` | 再開予定日 |
| P-7 | `isSuspended` | 中断中 |
| P-8 | `actualToPlannedDurationPercent` | 予実期間比 |
| P-9 | `deadline` | 期限 |
| P-10 | `taskShape` | タスク形状（4 値）。<br>マイルストーンでないタスクだけが持つ。<br>マイルストーンは `milestoneShape`（`P-16`）を持つ |
| P-11 | `'rectangle'` | 矩形（`===`）。<br>**ASCII 表記の正は本表である** |
| P-12 | `'chevron'` | 矢羽根（`>===>`）。<br>直訳ではない。<br>例外は表 T-105 |
| P-13 | `'arrow'` | 矢印（`--->`） |
| P-14 | `'dumbbell'` | ダンベル（`*----*`） |
| P-16 | `milestoneShape` | マイルストーン形状（`01-04-requirements.md` の 表 T-012 の `SH-5` が並べる 15 の形） |
| P-17 | `actualPlacement` | 実績の置き方（`'inside'` = 内側 / `'below'` = 下 / `'atActualDate'` = 実績日）。<br>`Task.milestone` と `taskShape` から導出する |
| P-18 | `stroke.color` / `fill.color` / `stroke.widthPx` | 線色 / 塗り色 / 線の太さ |
| P-19 | `'transparent'` | 透明。<br>`stroke.color` / `fill.color` / `TaskGroup.style.color` が取りうる値であり、`tbl-settings.md` の 表 T-294 の保存する綴りの 1 つである（`S-324`）。<br>`null`（選んでいない）とは別物である |
| P-21 | `startSlopeElapsedMinutes` / `finishSlopeElapsedMinutes` | 開始のスロープ（夜も休日も含めた分） / 終了のスロープ（夜も休日も含めた分） |
| P-22 | `parentTaskUid` | 親タスク（深さは導出する） |
| P-23 | `linkType` | 依存の種別（4 値は表 T-018 が持つ） |
| P-24 | `grs.aiUsageNote` | AI Usage Note |

## 3. UI パーツ

**Type**: SECTION

**表 T-103 — UI パーツ**

| 行 ID | 確定名（英） | 日本語 |
| --- | --- | --- |
| U-1 | `Task Group Lane` | タスクグループレーン |
| U-2 | `Task Bars` | タスクバー（**総称**）。<br>`Plan Bar` と `Actual Bar` をまとめて指す。<br>言い分ける規則は表 T-006b の `A-14` が持つ |
| U-3 | `Plan Bar` | 予定バー |
| U-4 | `Actual Bar` | 実績バー |
| U-5 | `Progress Status Mark` | 進捗ステータスマーク |
| U-6 | `Resume Mark` | 再開マーク |
| U-7 | `Name Label` | 名称ラベル |
| U-8 | `Assignee Label` | 担当ラベル |
| U-9 | `Progress Line` | イナズマ線。<br>直訳ではない。<br>例外は表 T-105 |
| U-10 | `Cursor` | カーソル |
| U-11 | `Status Line` | 基準日線。<br>直訳ではない。<br>例外は表 T-105。<br>`Project.statusDate` の位置に引く縦線（`FR-046`）。<br>⚠️ **「本日線」と呼んではならない（MUST NOT）** —— 本日以外を指せる |
| U-12 | `Dual Cursor` | デュアルカーソル |
| U-13 | `Guide Cursor` | ガイドカーソル |
| U-14 | `Comment Box` | コメントボックス。<br>⚠️ **「コメント」と略さない（MUST NOT）** —— 本文だけを指すのか器を指すのかが読めなくなる。<br>本文は「コメントボックスの本文」と書く |
| U-15 | `Highlight Box` | ハイライトボックス。<br>**「囲み枠」と呼んではならない（MUST NOT）** |
| U-15a | `Annotation` | **注記**。<br>コメントボックスとハイライトボックスをまとめて指す上位語 |
| U-16 | `Dependency Line` | 依存線 |
| U-17 | `Date Grid Lines` | 日付罫線 |
| U-18 | `Task Group Grid Lines` | タスクグループ罫線 |
| U-19 | `Time Ruler` | タイムルーラー |
| U-20 | `Watermark` | 透かし |
| U-21 | `Scrollbars` | スクロールバー |
| U-22 | `Task Group Panel` | タスクグループパネル |
| U-23 | `Task Group Title Tree` | タスクグループタイトルツリー。<br>**`Task Group Panel` の中身**（パネルが画面領域、ツリーがその中の木の表示）。<br>⚠️ **操作の入口を指すときは「タスクグループパネル」と書くこと（MUST）** —— 入口を 2 つの語で呼ぶと `FR-029` に触れる |
| U-24 | `Panel Divider` | パネル境界 |
| U-25 | `Properties Panel` | プロパティパネル |
| U-26 | `Command Palette` | コマンドパレット |
| U-27 | `Project Title` | 文書名。<br>MSPDI の `Project/Title` に対応する。<br>⚠️ **「表題」「題名」と呼んではならない（MUST NOT）** —— 同じ値を指す |
| U-30 | `Help Window` | ヘルプ |
| U-31 | `App Header` | ヘッダー |
| U-32 | `Schedule Canvas` | （画面に出ない構造名。<br>日本語を当てない）。<br>範囲は、`App Header`（`U-31`）の下の縁からウィンドウの下の端までの、ウィンドウの全幅とする —— チェックで日程抽出バー（`U-67`）が出ているあいだは、その帯の下の縁から（`01-04-requirements.md` の 表 T-353 の `TV-11`）。<br>利用者が見て押すのはこの範囲であり、仕様が `Schedule Canvas` の全体・中・角と書くときもこの範囲を指す（同書の 表 T-335 の `WB-3` ほか）。<br>⚠️ ページの中で `data-role` に `Schedule Canvas` を持つ要素は、ウィンドウの左上の角 (0, 0) からウィンドウ全体を覆う描画の層であり、`App Header` の帯の上も含む —— 範囲とは別である（利用者が定めた）。<br>⛔ `Schedule Canvas` の範囲を、`data-role` に `Schedule Canvas` を持つ要素の箱から読んではならない（MUST NOT） —— 範囲は `App Header` の下の縁から測る |
| U-34 | `Palette Groups` / `Palette Commands` | （画面に出ない構造名。<br>日本語を当てない） |
| U-35 | `Header Commands` / `Branding` | （同上）。<br>`Branding` は `App Header` の左端に置く製品の略称の字であり、規則は `01-04-requirements.md` の `FR-051` の 表 T-349 が持つ |
| U-36 | `Agent API` | **`Agent API`**（日英とも同じ語を使い、訳語を当てない） |
| U-37 | `WatermarkUnlockPassword` | **透かし解除パスワード**。<br>**「合言葉」と呼んではならない（MUST NOT）** —— 何のための語かが伝わらない。<br>既定値と SHA-256 は `tbl-settings.md` の表 T-207 が持つ |
| U-38 | `Armed Shape` | **構えている図形**。<br>直訳ではない。<br>例外は表 T-105。<br>パレットで選んでいて「次に引いたら作られる / 結ばれるもの」。<br>全数は表 T-023b が持つ。<br>**「選択」と呼んではならない（MUST NOT）** —— 選択（`Selection`）は既にある対象を選ぶことであり、別の状態である |
| U-39 | `Selection` | **選択**。<br>既にある対象を選ぶこと、およびその集合。<br>描画領域の規則は表 T-023c、タスクグループの規則は `FR-085` が持つ |
| U-40 | `Marquee` | **範囲選択**。<br>直訳ではない。<br>例外は表 T-105。<br>何にも当たらない場所からドラッグして矩形で選ぶこと |
| U-41 | `Actual to Planned Duration Label` | 予実期間比ラベル |
| U-42 | `Pointer` | ポインター。<br>マウスが指す点 |
| U-43 | `Grab Area` / `Grab Point` | 掴み領域 / 掴み点。<br>形と大きさの全数は表 T-266、応える順は表 T-267 と表 T-268（スケジュールの形でないものは表 T-023d）が持つ |
| U-45 | `GoodRelax Scheduler` | `GRS` の名称。<br>略称は `GRS`。<br>日本語に訳さない |
| U-46 | `Pinned Task Group` | ピン止めしたタスクグループ。<br>縦にスクロールしても画面に残る |
| U-47 | `Task Group Buttons` | タスクグループボタン。<br>⛔ **員数と置き方は 表 T-051 の `HF-1` が持ち、本行は持たない** —— **同じ数が 2 か所に載ると、必ず離れていく** |
| U-48 | `Pin Button` | ピン止めボタン。<br>置き方は `FR-098` |
| U-49 | `Resource List` | 担当リスト。<br>文書が持つ担当を表に並べる浮くウィンドウ（`01-04-requirements.md` の `FR-036` の 表 T-335）。<br>出し方と消し方は `FR-099` の 表 T-370 ・ 表 T-371。<br>⚠️ 面（`S-99g`）とは別に、表 T-335 のウィンドウとして開く |
| U-50 | `Task Group Lanes` | （画面に出ない構造名。<br>日本語を当てない）。<br>`Schedule Canvas` から `Time Ruler` の帯と余白を除いた、`Task Group Lane` が並ぶ領域。<br> 左右は `Task Group Panel` と `Properties Panel` の内側 |
| U-52 | `Actual Dummy` | 実績ダミー。<br>**まだ始まっていない実績。<br>** 未着手のタスクに薄く出し、実績と同じ規則で置き、掴ませる。<br>ラベルの基準は表 T-272、掴み代は表 T-266 が持つ。<br>文書のデータとしては存在しない（`FR-043`） |
| U-51 | `ScreenState` | （画面に出ない構造名。<br>日本語を当てない）。<br>文書に保存しない画面の値をまとめて持つ型の名。<br>⚠️ **「画面の状態」と呼んではならない（MUST NOT）** —— その日本語は `tbl-settings.md` の表 T-203 と、本書の表 T-104 の群（`K-67` 〜 `K-72` / `K-110` / `K-111`）が既に使っている |
| U-53 | `Tooltip` | ツールチップ。<br>何かに添えて出す説明。<br>出す場面は `FR-092` の `EZ-2`（アイコン）と `EZ-6`（タスク・期限マーク・前回予定）／ `FR-037` が、振る舞いは表 T-028 の `IN-3` が持つ。<br>⚠️ **`FR-085` は場面ではない** —— 同要求は打ち切ったタスクグループ名の全文を出すことを禁じており、`IN-3` が「引き金ではなくなった」と述べている。<br>⚠️ **重ねて開く面ではない**（表 T-028 の `IN-4`） |
| U-54 | `Save As Dialog` | エクスポートフォーマットを選ぶ面。<br>開く規則は `FR-096`、入口は表 T-109 の `IC-2`、鍵は表 T-036 の `SK-12` が持つ |
| U-55 | `Confirmation Message` | 続けてよいかを問う面。<br>問い方は表 T-037 の `NT-7`、2 択の入口の語は `FR-038` の辞書の `confirmation` が持つ。<br>⛔ **語のボタンであり、図形の入口ではない**—— **本表 T-109 にも 図 F-019 にも行を持たない。<br>**⚠️ **通知（`Notification`）ではない** —— 通知は答えを求めない |
| U-56 | `Open As Dialog` | 読んだ内容の扱い方を選ぶ面。<br>選ばせる規則は 表 T-024a の `OP-3`、3 つの入口は表 T-109 の `IC-71` 〜 `IC-73` が持つ。<br>面の中身と並びは 表 T-024a の `OP-16` が持つ。<br>⚠️ **`Confirmation Message` ではない** —— あちらは 2 択であり、表 T-037 の `NT-7` がそう定めている。<br>⭐ **`Save As Dialog`（`U-54`）の対である** |
| U-58 | `Opened File Name` | 開いているファイル名。<br>⚠️ **`Project Title`（`U-27`）とは別物である** —— あちらは文書が持つ値であり、本行はファイルの名前である。<br>規則は `FR-101` |
| U-59 | `File Saved At` | ファイル保存時刻。<br>開いているファイルへ最後に書いた時刻と、そのとき書いた中身の大きさ（`App Header` のファイルの状態の下段）。<br>規則は `FR-101` |
| U-60 | `Watermark Unlock` | 透かし解除。<br>透かしを非表示にする前に透かし解除パスワードを問う面。<br>立てる規則は `FR-020`、問いの文は表 T-234 の `QN-9`、合わなかったときの理由は表 T-233 の `RS-41` が持つ。<br>⛔ **`Confirmation Message`（`U-55`）ではない** —— **答えが 2 択ではなく、打ち込む文字である。<br>**⚠️ **入口は表 T-109 の `IC-41`**。<br>⭐ `_assets/tbl-settings.md` の `S-99g` の「面」であり、`Esc` の段（表 T-028 の `IN-4`）の「開いている面」で閉じる<br>⭐ 面の頭に見出しを置く —— 見出しは名詞の形であり、語は `FR-038` の辞書の `surfaces` が持つ（BGQA83 の問 9）。<br>見出しの語は ja「透かし解除」・en「Watermark Unlock」 |
| U-61 | `Difference Review Dialog` | 差分確認ダイアログ。<br>合流で対応するかもしれないタスクを並べ、重複しているものをどちらのファイルから取るかを選ばせる面。<br>立てる規則は `FR-022`、合流の規則は表 T-032 が持つ。<br>⭐ **`U-61` は開く道（表 T-024a の `OP-3`）から立つ** —— 独立したアイコンの入口は持たない（`FR-022`）。<br>⚠️ 面の上の入口は表 T-109 の `IC-95` 〜 `IC-97` であり、表 T-032a の `MM-1`・`MM-2`・`MM-4` に当たる —— `MM-3`（1 件ずつ決める）は置かない —— 択を増やして面を複雑にしない。<br>⛔ 合流（`FR-022`）で立つときは `Confirmation Message`（`U-55`）ではない —— 答えが 2 択ではない（上の 3 つの入口である）。<br>⭐ **同じ面を、バージョンが同じなのに壊れた所がある文書を開くときにも使う**（`FR-382`）—— そのときの入口は `IC-170`（続けて開く）と `IC-97`（インポートをやめる）の 2 つであり、`IC-95`・`IC-96` と `MG-10` の注記は出さない（表 T-660 の `IMPS-2020`）—— ⛔ バージョンが新しい文書は、読めなかった列があれば開かずに拒むので、`U-61` を立てない（`FR-360`）<br>⭐ 「別のものとしてインポートする」の入口（`IC-96`）がある間は、表 T-032 の `MG-10` の注記を、面の見出しのすぐ下に常に示す（語は `FR-038` の辞書の `differenceReview`） —— 通知ではないので `OK` を持たない<br>⭐ 入口のボタン、一覧のスクロール、面の大きさと位置は、`FR-022` の 表 T-640 の `IMPS-2381`〜`IMPS-2383` が持つ<br>⭐ 面の頭に見出しを置く —— 見出しは名詞の形であり、語は `FR-038` の辞書の `surfaces` が持つ（BGQA83 の問 9）。<br>見出しの語は ja「差分確認」・en「Difference Review」 |
| U-62 | `Import Report Dialog` | インポート結果ダイアログ。<br>1 回のインポート（開く・開き直す・合流させる・重ねる・起動時に渡された文書を読む）の結果を、理由ごとに並べて告げる面。<br>立てる規則は `FR-076`（表 T-233 の表示の仕方が「`U-62` に並べる」の行）・`FR-023`・表 T-032 の `MG-14`、閉じる入口の語は表 T-037 の `NT-8` が持つ。<br>⭐ 件数を持つ理由（`RS-14`・`RS-16`・`RS-51`・`RS-60`・`RS-71`・`RS-72`）は、その理由の語と件数と次の一手を 1 行に並べる。<br>`RS-72` は次の一手を持たない（`MG-14`）。<br>⭐ 文に値を差し込む理由（`RS-112`・`RS-113`・`RS-115`）は、差し込む値を入れた文と次の一手を 1 行に並べ、件数を別に並べない —— `RS-112` の件数は文の中にあり、`RS-113` と `RS-115` の文は件数を持たない。<br>件数と差し込む値は、理由（表 T-233 の行）と件数と差し込む値の組の列として運ぶ（表 T-290 の `reportedCounts` の `insertedValues`）。<br>名前を持つ理由（`RS-50`・`RS-73`）は、その理由の語の下に名前を並べる。<br>除いた先行の指定を持つ理由（`RS-121`）と除いた親の指定を持つ理由（`RS-142`）は、その理由の語と次の一手の下に、除いた指定を 1 行ずつ並べる（`MR-15`・`MR-18`・`IMPS-2320`）。<br>取り込まなかった前回予定を持つ理由（`RS-141`）は、その理由の語と次の一手の下に、タスクごとに 1 行ずつ並べる（`MR-16`・`MR-18`）。<br>例外日を並べる理由（`RS-114`）は、その理由の語の下に、例外日ごとの始まりの日と名前を 1 行ずつ並べる（`FR-054` の `IMPS-2117`）。<br>並びは 表 T-233 の刷り順とする。<br>⭐ `GRS` がインポートを文書に反映したときに 1 度だけ立てる —— 途中で上がった理由は反映まで運び、`GRS` が文書に反映しなかったインポート（取りやめ・拒否）の理由は捨てる。<br>⛔ 件数が 0 の理由を並べてはならない（MUST NOT、`MG-14`）。<br>⛔ **`Confirmation Message`（`U-55`）ではない** —— 答えを求めない。<br>入口は `OK` の 1 つだけである。<br>⛔ **`Notification Area`（`U-57`）でもない** —— 表 T-037 の `NT-9` が通知を 1 行に限っており、理由ごとの行と名前の列挙が入らない。<br>⚠️ **名前は文書の値であるので訳さない**（`FR-023`）<br>⭐ 面の頭に見出しを置く —— 見出しは名詞の形であり、語は `FR-038` の辞書の `surfaces` が持つ（BGQA83 の問 9）。<br>見出しの語は ja「インポート結果」・en「Import Report」 |
| U-72 | `MSPDI Import Limitations Dialog` | MSPDI インポート制限事項ダイアログ。<br>`GRS` は、作成者が画面の操作で MSPDI のファイルを開くとき（表 T-024a の `OP-24`）だけ、`MSPDI Import Limitations Dialog` を立てる —— `OP-12` で形式を判じて検証を通した後、取り込み方法の選択より前に立てる。<br>`GRS` は、決まった 5 項目の制限事項を `FR-038` の辞書の `mspdiImportLimitations` から示す。<br>見出しの語は、ほかの面と同じく辞書の `surfaces` が持つ —— 字は `mspdiImportLimitations` の見出しと同じ「MSPDI をインポートするとき（β 版）」である。<br>ボタンは `NT-8` の `OK` と、`OP-16` と同じキャンセルの語（「キャンセル」/ "Cancel"）の 2 つである（BGQA136 の問 2）。<br>⚠️ `MSPDI Import Limitations Dialog` は Yes / No の問いではない —— `GRS` は、制限事項を読ませてから先へ進める。<br>⭐ 面の名は持ち主の裁定による（BGQA137 の問 3 の a） —— エクスポートの側の面は `U-73` である |
| U-73 | `MSPDI Export Limitations Dialog` | MSPDI エクスポート制限事項ダイアログ。<br>`GRS` は、`MSPDI XML` へエクスポートするとき（`FR-096` の `IMPS-1033`）だけ、ファイルを書く前に `MSPDI Export Limitations Dialog` を立てる。<br>`GRS` は、決まった 9 項目の制限事項を `FR-038` の辞書の `mspdiExportLimitations` から示す。<br>見出しの語は、ほかの面と同じく辞書の `surfaces` が持つ —— 字は `mspdiExportLimitations` の見出しと同じ「MSPDI にエクスポートするとき（β 版）」である。<br>ボタンは `U-72` と同じく、`NT-8` の `OK` とキャンセルの 2 つである（BGQA136 の問 2）。<br>⚠️ `MSPDI Export Limitations Dialog` は Yes / No の問いではない。<br>⭐ 面の名は持ち主の裁定による（BGQA137 の問 3 の a） |
| U-57 | `Notification Area` | 通知が立つ場所。<br>作法は表 T-037 が、運ぶ理由は表 T-233 が持つ。<br>⚠️ **`Confirmation Message` ではない** —— 通知は答えを求めない。<br>⛔ **`S-99g` が持つ「面」ではない** —— **重ねて開くものではない。<br>**⚠️ **`Esc` では 表 T-028 の `IN-4` の第 1 階層が本行を消す**（表 T-037 の `NT-8`）—— **面より先であって、面として閉じるのではない** —— 重ねて開くものではなく、`NT-4` が起動時の用件を 1 枚に集約させるのもここである。<br>⚠️ **値の型は `Notification` のままである** —— 本行が名づけるのは場所であって、立つものではない |
| U-63 | `Deadline Mark` | 期限マーク。<br>`Task` の `deadline` をタスクグループレーンズの上に示す印。<br>描き方は `01-04-requirements.md` の `FR-045` の 表 T-304 が持つ。<br>⚠️ 「マーカー」と呼ばない（表 T-006b の `A-5`） |
| U-64 | `Search Window` | 検索ウィンドウ。<br>語で探したタスクとコメントボックスを表に並べ、押すとそこへ飛ぶ、浮く UI パーツ。<br>規則は `01-04-requirements.md` の `FR-151`。<br>⚠️ `tbl-settings.md` の `S-99g` の面ではない |
| U-65 | `Holiday Settings` | 休日設定。<br>プロジェクトカレンダー（稼働する曜日・例外日）と週の始まりを直すツールウィンドウ。<br>立てる規則は `01-04-requirements.md` の `FR-088`、欄と入口は同書の 表 T-344 |
| U-66 | `Delay Diagnosis Report` | 遅延診断レポート。<br>遅延診断のまとめとタスクの表を出す浮く窓 —— 行を押せばその `Task` へ飛ぶ。<br>立てる規則と窓の形は `01-04-requirements.md` の `FR-134` と同書の 表 T-346 ・ 表 T-347 が持つ。<br>⚠️ 検索ウィンドウ（`U-64`）と同じく、`S-99g` が数える面には入らない |
| U-67 | `Filtered by Checks Bar` | チェックで日程抽出バー。<br>3 つの表（検索ウィンドウ・遅延診断レポート・担当リスト）のどれかで日程抽出しているあいだ、そのことと、日程抽出している表の名と、件数を告げ、すべての表の日程抽出を解除する語の入口を持つ帯 —— 語の入口であってアイコンではないので、表 T-109 に行を持たない（`NT-8` の `OK` と同じ）。<br>置き方と語は `01-04-requirements.md` の 表 T-353 の `TV-11` が持つ。<br>⚠️ `Esc` で閉じる面（`tbl-settings.md` の `S-99g`）に数えない —— 帯が消えるのは、すべての表の日程抽出が解除されたときだけである（`TV-8`） |
| U-68 | `Drop Cue` | ドロップの案内。<br>ファイルを持つドラッグがウィンドウの上に在るあいだ、`Schedule Canvas`（`U-32`）を薄く塗って囲み、ドロップすれば開くことを告げる面。<br>出す規則・形・消す時は `01-04-requirements.md` の 表 T-024a の `OP-17` が持つ。<br>押せるものを持たない |
| U-69 | `GoodRelax Scheduler Relay Dialog` | GoodRelax Scheduler Relay ダイアログ。<br>URL の断片に鍵が無いページ（公開の `GRS` のページ・手元のファイルのページ）で、人が貼る取次のアドレスを受ける面。<br>立てる規則・置くもの・閉じ方は `01-04-requirements.md` の 表 T-035 の `AG-14` が持ち、アドレスの形に合わなかったときの理由は表 T-233 の `RS-99` が持つ。<br>⭐ 打ち込む文字を答えとする面であり、面としての扱いは `U-60` に倣う。<br>⚠️ 入口は表 T-109 の `IC-20` —— `Agent API` が無効の間に押したときだけ立つ |
| U-70 | `View` | 見えている範囲。<br>スクロールとズームで動き、文書は変わらない |
| U-71 | `Time Axis` | 時間軸。<br>⚠️ **`Time Ruler`（`U-19`）ではない** —— タイムルーラーは時間軸の上の目盛の帯である |

> 呼び名は `Agent API` とする。  
> 日本語でも `Agent API` と書く。
> **「機械向けの口」「口」と呼んではならない（MUST NOT）。**
>
> **`AI API` を採らない理由**: 英語では「**AI を提供する API**」と読まれる（OpenAI API などと同型）。  
> これは AI が叩く側の API なので向きが逆であり、Chapter 2.4（表 T-009 の `XO-4`）「`GRS` は AI 推論の実行系を持たない」と矛盾する。  
> `agent` は叩く側を名指しする語なので誤読が起きない。  
> **同じ理由で再提案しないこと。**
>
> **公開する識別子は `grSchedulerAgentApi` とする。**
> `globalThis` に載る名前なので、**他のツールが公開する同種の API と衝突しないよう製品名の接頭辞を残す。**
> 概念とインターフェースの呼び名が `Agent API`、実際に公開する識別子が `grSchedulerAgentApi` であり、
> **面が違うだけで食い違いではない**（記法は表 T-006a）。

## 4. 設定値のキー

**Type**: SECTION

`documentSettings` が持つ設定値の**名前**の正はここである。  
成果物に埋め込む定数（`tbl-settings.md` で見出しに「文書には保存しない」とある表の鍵）の名前の正もここである。  
値（既定値・下限・上限・範囲の理由）は `tbl-settings.md`（`DOC-TBL-SETTINGS`）が持つ。  
⛔ を付けたものは文書に保存しない（読む人の環境である）。  
成果物に埋め込む定数も文書に保存しない —— ⛔ は付けず、`tbl-settings.md` の表の見出しが示す。  
名前としては本書に載せる。

⛔ 本表と `tbl-settings.md` の役割の境目はこうである（MUST） —— `tbl-settings.md` の表に在る行のうち、`documentSettings` の鍵と、成果物に埋め込む定数（`05-07-design.md` の 表 T-064 の `PI-2` の `SETTINGS_CONSTANTS`）の鍵であるものは、すべて本表に行を持つこと。  
⛔ **鍵でないものを本表に載せてはならない（MUST NOT）。**  
⚠️ **「`src/` が英語の名前で引くもの」では広すぎる** —— **それは文書の列にも当てはまる。**  
⭐ **実例**: `cornerRadiusPx` は `_assets/tbl-settings.md` の 表 T-217 に既定値を持つが、`documentSettings` の鍵ではなく `HighlightBox` の列である（`AT-122`）。  
⛔ **列の名前の正は本表ではない。**  
⛔ **英語の名前を持たず、行 ID で引く行**（表 T-207 の `S-100` / `S-101` と、表 T-236 の色がこれである）**を本表に載せてはならない（MUST NOT）。**  
⭐ 値そのもの（既定値・下限・上限とその理由）を本表に書いてはならない（MUST NOT） —— **名前の正だけが本表に在り、値の正はあちらに在る。**  
⚠️ **1 つの行が名前を 2 つ以上まとめて名乗ってよい**（`K-103` は 2 つ、`K-105` は 3 つ）—— **画面に刷る語は行ごとに 1 つだからである**（`FR-038`）。

**表 T-104 — 設定値のキー**

| 行 ID | 群 | 確定名（英） | 日本語 |
| --- | --- | --- | --- |
| K-1 | タイムルーラー | `pxPerDayAt1x` | 1 日の幅（`zoomX` = 1） |
| K-112 | タイムルーラー | `rulerLabelGapPx` | 目盛ラベルどうしの隙間（横） |
| K-113 | タイムルーラー | `rulerLabelPadPx` | 罫線と目盛ラベルの余白（縦） |
| K-114 | タイムルーラー | `rulerLabelBottomPadPx` | 目盛ラベルの下側の余白（縦） |
| K-4 | 縦の寸法 | `basePlanHeightPx` | 予定の縦幅（`zoomY` = 1） |
| K-5 | 縦の寸法 | `actualOfPlan` | 実績 ÷ 予定 |
| K-6 | 縦の寸法 | `actualMinPx` | 実績の縦幅の下限 |
| K-7 | 縦の寸法 | `fontOfActual` | フォント ÷ 実績 |
| K-8 | 縦の寸法 | `fontMinPx` | 最小フォント |
| K-9 | 縦の寸法 | `thinFontScale` | 細線のフォント倍率 |
| K-10 | 縦の寸法 | `actualGapPx` | 予定から実績までの間隔（下に置くとき） |
| K-11 | 縦の寸法 | `stackGapPx` | 積み段の間隔 |
| K-12 | 縦の寸法 | `taskGroupGapPx` | タスクグループの間隔 |
| K-13 | 形状の縦幅 | `shapeHeightOf.rectangle` | 矩形 |
| K-14 | 形状の縦幅 | `shapeHeightOf.chevron` | 矢羽根 |
| K-15 | 形状の縦幅 | `shapeHeightOf.arrow` | 矢印 |
| K-16 | 形状の縦幅 | `shapeHeightOf.dumbbell` | ダンベル |
| K-17 | 形状の縦幅 | `shapeHeightOf.milestone` | マイルストーン |
| K-18 | 依存線 | `dependencyWidthPx` | 依存線の太さ |
| K-19 | 依存線 | `dependencyArrowLengthPx` | 矢印の三角形の長さ |
| K-126 | 依存線 | `dependencyLeadOutPx` | 出口の走り |
| K-127 | 依存線 | `dependencyLeadInPx` | 入口の走り |
| K-128 | 依存線 | `dependencyArrowWidthPx` | 矢印の三角形の底辺 |
| K-22 | 進捗ステータスマーク | `markerSizePx` | マーク径 |
| K-24 | 進捗ステータスマーク | `markerStrokePx` | 円の線の太さ |
| K-25 | 進捗ステータスマーク | `resumeScaleUndecided` | 再開日未定のときの縮小率 |
| K-26 | 進捗ステータスマーク | `resumeArmOfMarker` | 再開マークの腕の長さ ÷ マーク |
| K-27 | 進捗ステータスマーク | `resumeHeadOfMarker` | 再開マークの矢じり ÷ マーク |
| K-28 | 進捗ステータスマーク | `resumeDashOnPx` | 再開マークへ繋ぐ破線の実部 |
| K-29 | 進捗ステータスマーク | `resumeDashOffPx` | 再開マークへ繋ぐ破線の空部 |
| K-129 | 進捗ステータスマーク | `resumeOpacityUndecided` | 再開日未定のときの濃さ |
| K-130 | 進捗ステータスマーク | `resumeDashWidthPx` | 再開マークへ繋ぐ破線の太さ |
| K-30 | ラベル | `halfWidthCharWidthOfFont` | 幅の概算係数 |
| K-31 | ラベル | `labelPadPx` | タスク名を開始から離す隙間 |
| K-32 | ラベル | `labelGapPx` | タスク名をマークから離す隙間 |
| K-131 | ラベル | `milestoneNameMarkerGapPx` | マイルストーン名をマークから離す隙間 |
| K-132 | ラベル | `assigneeLabelGapPx` | 担当ラベルと予実期間比ラベルをタスクの開始から離す隙間 |
| K-147 | ラベル | `progressMarkerEdgeGapPx` | 進捗ステータスマークを棒の端から離す隙間 |
| K-133 | ラベル | `milestoneNameStartOfWidth` | マイルストーン名の書き始め ÷ 菱形の幅 |
| K-33 | ラベル | `labelTextBaselineShift` | ベースライン補正 |
| K-34 | ラベル | `labelHaloOfFont` | 縁取りの太さ ÷ フォント |
| K-35 | ラベル | `truncateWidthInHalfWidthChars` | 打ち切り幅（半角換算） |
| K-36 | ラベル | `taskGroupTitleFontPx` | タスクグループ名の文字 |
| K-37 | ラベル | `taskGroupTitleIndentPx` | タスクグループ名の `TaskGroup` の深さ 1 段ぶんのインデント |
| K-38 | ラベル | `taskGroupTitleTopScale` | `TaskGroup` 深さ 1 のタスクグループ名の倍率 |
| K-39 | 形状の細部 | `planStrokePx` | 予定の輪郭線 |
| K-43 | 形状の細部 | `chevronNotchOfHeight` | 矢羽根の切り欠き ÷ 高さ |
| K-44 | 形状の細部 | `chevronNotchOfWidth` | 矢羽根の切り欠き ÷ 幅 |
| K-46 | 形状の細部 | `arrowHeadOfSpan` | 矢印の矢じり ÷ 全長（上限） |
| K-134 | 形状の細部 | `thinStrokeWidthPx` | 細線の太さ |
| K-135 | 形状の細部 | `thinArrowHeadLengthPx` | 細線の矢じりの横幅 |
| K-136 | 形状の細部 | `thinArrowHeadHeightPx` | 細線の矢じりの縦幅 |
| K-137 | 形状の細部 | `spanDotSizePx` | ダンベルの点の径 |
| K-48 | 形状の細部 | `starInnerOfOuter` | 星の内接半径 ÷ 外接半径 |
| K-49 | 形状の細部 | `minShapeWidthPx` | ゼロ期間でも残す最小幅 |
| K-50 | イナズマ線 | `progressLineWidthPx` | イナズマ線の太さ |
| K-51 | イナズマ線 | `progressLineOverhangPx` | 上下へのはみ出し |
| K-52 | 詳細度 | `rulerTierPxPerDayMonth` | 目盛が「年」から「年 ＋ 月」に変わる px/day |
| K-53 | 詳細度 | `rulerTierPxPerDayWeek` | 目盛が「年 ＋ 月」から「年 ＋ 月 ＋ 週」に変わる px/day |
| K-54 | 詳細度 | `rulerTierPxPerDayDay` | 目盛が「年 ＋ 月 ＋ 週」から「年 ＋ 月 ＋ 日 ＋ 曜日」に変わる px/day |
| K-56 | 詳細度 | `groupLevelOfDetailBase` | グループ詳細度の初項 |
| K-57 | 詳細度 | `groupLevelOfDetailRatio` | グループ詳細度の公比 |
| K-58 | 詳細度 | `stackSafetyCap` | 積み順の安全弁 |
| K-59 | テーマ | `themePreference` ⛔ | 明暗テーマ（**ダークモード**はこの値の `'dark'` を指す通称） |
| K-60 | テーマ | `themeHue` | テーマ色 |
| K-61 | テーマ | `isThemeMonochrome` | モノクロにするか |
| K-62 | ズーム | `zoomStep` ⛔ | 1 ノッチの倍率 |
| K-63 | ズーム | `zoomMin` ⛔ | 下限 |
| K-64 | ズーム | `zoomMax` ⛔ | 横の倍率の上限 |
| K-65 | ズーム | `canvasPaddingPx` | キャンバスの余白 |
| K-67 | 画面の状態 | `zoomX` | 1 日の幅 |
| K-68 | 画面の状態 | `zoomY` | 縦のズーム倍率 |
| K-69 | 画面の状態 | `leftEdgeDay` | 表示の左端が指す日付 |
| K-70 | 画面の状態 | `topEdgeTaskGroupId` | 表示の上端が指すタスクグループ |
| K-71 | 画面の状態 | `taskGroupPanelWidthPx` | タスクグループパネルの幅 |
| K-143 | 画面の状態 | `isTaskGroupPanelWidthFixed` | タスクグループパネルの幅を固定する |
| K-72 | 画面の状態 | `propertiesPanelWidthPx` ⛔ | `Properties Panel` の幅 |
| K-110 | 画面の状態 | `pinnedTaskGroupIds` | ピン止めしたタスクグループ |
| K-111 | 画面の状態 | `pinnedTaskGroupMax` | ピン止めの件数の上限 |
| K-73 | 表示の切り替え | `stackDirection` | タスク配置方向 |
| K-122 | 表示の切り替え | `isPlanVisible` | 予定バー |
| K-123 | 表示の切り替え | `isActualVisible` | 実績バー |
| K-75 | 表示の切り替え | `isAssigneeVisible` | 担当ラベル |
| K-76 | 表示の切り替え | `isActualToPlannedDurationLabelVisible` | 予実期間比ラベル |
| K-124 | 表示の切り替え | `isPlanDatesVisible` | 名称ラベルに添える予定日 |
| K-77 | 表示の切り替え | `isDependencyVisible` | 依存線 |
| K-78 | 表示の切り替え | `isProgressMarkerVisible` | 進捗ステータスマーク |
| K-79 | 表示の切り替え | `isProgressLineVisible` | イナズマ線 |
| K-80 | 表示の切り替え | `dualCursor` ⛔ | デュアルカーソル |
| K-81 | 表示の切り替え | `guideCursorMode` ⛔ | ガイドカーソル |
| K-82 | 表示の切り替え | `isDateGridLinesVisible` | 日付罫線（日付ごとの縦線） |
| K-83 | 表示の切り替え | `isGroupGridLinesVisible` | タスクグループ罫線 |
| K-84 | 表示の切り替え | `isBaselineVisible` | 前回予定を重ねるか |
| K-85 | 表示の切り替え | `fontSizeStep` | 文字サイズ |
| K-125 | 表示の切り替え | `displayScale` | 表示の倍率 |
| K-86 | 表示の切り替え | `documentMergeCount` | 文書の合流回数 |
| K-87 | 出力 | `exportCanvasSizePx` | SVG / PNG の出力サイズ |
| K-141 | 表示の切り替え | `fitSpanStart` / `fitSpanFinish` | 全体表示期間（開始日 / 終了日） |
| K-142 | 画面の状態 | `isFitSpanFixed` | 全体表示期間を固定する |
| K-144 | 表示の切り替え | `viewTimeZone` | 表示の基準タイムゾーン |
| K-145 | 表示の切り替え | `displayTimeZones` | 追加のタイムゾーン |
| K-146 | 表示の切り替え | `isTimeOfDayVisible` | 時刻を表示する |
| K-91 | 予実の補助線 | `planActualGuideWeight` | 補助線の太さ |
| K-92 | 予実の補助線 | `planActualGuidePattern` | 補助線の破線の刻み |
| K-93 | 予実の補助線 | `planActualGuideColor` | 補助線の色 |
| K-94 | スロープ | `slopeHandleHalfPx` | スロープハンドルの半辺 |
| K-95 | スロープ | `slopeHandleStrokePx` | スロープハンドルの枠線 |
| K-97 | 保存と上限 | `importMaxBytes` | インポートするファイルの上限 |
| K-98 | 保存と上限 | `importMaxItems` | インポートする `Task` の件数の上限 |
| K-99 | 保存と上限 | `importMaxDepth` | 親タスクの入れ子の深さの上限 |
| K-100 | 画面の寸法 | `appHeaderMaxHeightPx` | `App Header` の高さの上限 |
| K-101 | 透かし | `watermarkOpacity` | 透かしの濃さ |
| K-102 | 構造の上限 | `maxGroupDepth` | `TaskGroup` の深さの上限 |
| K-103 | 保存と上限 | `importMinDate` / `importMaxDate` | 受け入れる日付の範囲 |
| K-104 | 依存線 | `dependencyLagDefault` | 依存を作ったときに置くラグ |
| K-105 | 文字サイズ | `fontSizeStepSizesPx.S` / `fontSizeStepSizesPx.M` / `fontSizeStepSizesPx.L` | 文字サイズの段（S / M / L）の px |
| K-106 | 画面の寸法 | `iconHintDelayMs` | アイコンの説明を出すまでの待ち時間 |
| K-107 | 予実 | `actualInitialWorkingDays` | ドラッグしたときの実績期間 |
| K-108 | 予実 | `milestoneActualWorkingDays` | マイルストーンの実績期間 |
| K-109 | 予実 | `dummyOpacity` | ダミーの濃さ |
| K-115 | 注記 | `commentBoxPadPx` | コメントボックスの本文の箱の内側の余白 |
| K-116 | 注記 | `commentBoxWrapWidthInHalfWidthChars` | コメントボックスの本文を折り返す単位数 |
| K-118 | 保存と上限 | `keptUnknownElementMaxDepth` | 解釈しない要素の入れ子の深さの上限 |
| K-119 | 出力 | `exportCanvasHeightCapPx` | エクスポートする絵の高さの上限 |
| K-120 | 画面の状態 | `topEdgeTaskGroupOffsetPercent` | 表示の上端が指すタスクグループのどこにあるか |
| K-121 | 画面の状態 | `leftEdgeDayOffsetPercent` | 表示の左端が指す日のどこにあるか |
| K-140 | 遅延診断 | `parentTaskProgressToleranceWorkingDays` | 遅延診断時に親タスクの進捗の疑義を許す日数（稼働日） |
| K-90 | 保存しないもの（別枠） | `screenLanguage` ⛔ | 画面の言語（`ja` / `en`）。<br>置き場と規則は表 T-206 の `S-99` |
| K-139 | 保存しないもの | `helpLanguage` ⛔ | ヘルプの言語（`ja` / `en`）。<br>置き場と規則は表 T-206 の `S-434` |

**キーに関する規約:**

- **`palette` を設定値の名前に使わないこと（MUST NOT）。**  
  `Command Palette` / `Palette Groups` / `Palette Commands` が既にあり、同じ語が別のものを指すことになる。
- スクロール位置の名前は `leftEdgeDay` と `topEdgeTaskGroupId` とし、`scrollX` / `scrollY` にしない。  
  px で持たない規則と理由は `FR-080` が持つ。
- **時間軸のしきい値は 1 つの配列にせず、境目ごとに別のキーとして名づける。**  
  キーは表 T-205 の `S-83` 〜 `S-85`。  
  まとめない規則と理由は `FR-017` が持つ。
- 基準日の名前は `Project.statusDate`。  
  設定値ではないという規則と理由は `FR-046` が持つ。

## 4a. 価値のことば

**Type**: SECTION

**表 T-106 — 価値のことば**

| 行 ID | ことば | 意味 |
| --- | --- | --- |
| VK-1 | **ぬるサク** | 目標 `GL-003` が述べる状態を指すことば |
| VK-2 | **すぐわか** | 目標 `GL-006` が述べる状態を指すことば |
| VK-3 | **ペライチ** | 目標 `GL-001` / `GL-002` が述べる状態を指すことば |
| VK-4 | **遅延診断** | 目標 `GL-009` が述べる状態を指すことば |
| VK-5 | **直感操作** | 目標 `GL-008` が述べる状態を指すことば |
| VK-6 | **構造化データ** | 目標 `GL-004` が述べる状態を指すことば |
| VK-7 | **単一 HTML** | 目標 `GL-005` が述べる状態を指すことば |
| VK-8 | **AI 連携** | 目標 `GL-010` が述べる状態を指すことば |

## 5. 直訳しない語

**Type**: SECTION

日本語ラベルは英語の確定名の直訳とする。  
意訳・別語・語順の反転を禁止する（MUST NOT）。  
例外は表 T-105 の行だけである（`X-3` は席だけを残す）。  
増やすときは必ず本表に追記すること（MUST）。  
「なんとなく違う」を許すと規則が崩れる。

**表 T-105 — 直訳しない語（例外）**

| 行 ID | 英語 | 日本語 | 例外にする理由 |
| --- | --- | --- | --- |
| X-1 | `Progress Line` | イナズマ線 | 日本の日程管理で定着した語である。<br>「進捗線」に変えると日本の利用者に通じなくなり、目標 `GL-006`（マニュアルを読まずに使える）に反する |
| X-2 | `chevron` | 矢羽根 | 図形名としての直訳は「山形」だが、要望の入力が「矢羽根」を使っており、ガントチャートの文脈で意味が通る。<br>英語側は世界共通の図形名 `chevron` を使う（コードは英語で書くため） |
| X-3 | `Armed Shape` | 構えている図形 | ⛔ **本行は例外を持たない** —— 日本語は英語の直訳である。<br>⚠️ **行は消さずに残す** —— 席番号を別の語に再び使わせないためである |
| X-4 | `Marquee` | 範囲選択 | `Marquee` は選ぶための矩形そのものを指し、「範囲選択」は操作を指す。<br> 直訳の「マーキー」はガントチャートの文脈で通じない |
| X-5 | `Status Line` | 基準日線 | **直訳の「状態線」では意味が取れない。<br>**「基準線」は表 T-006b の `A-9` が前回予定の訳語として予約しているので使えない |
| X-6 | `Zoom to Fit` | 全体表示 | 命令の働き（スケジュールの全体を 1 画面に収める）を、短い入口の語で言う。<br>直訳の「収まるようにズーム」は入口の語として長い |

## 6. `Agent API` のメンバ

**Type**: SECTION

表 T-107（`Agent API` のメンバ）と、その呼び方（引数・型・戻り値）は `_assets/tbl-agent-api-members.md` が持つ（原稿 `_source/agent-api-members.json`）。

## 7. `DocumentCommand` の全数

**Type**: SECTION

表 T-108（`DocumentCommand` の全数）と、命令ごとに運ぶ値は `_assets/tbl-document-commands.md` が持つ（原稿 `_source/document-commands.json`）。

## 8. アイコンの名簿

**Type**: SECTION

**本表はアイコンの全数である**（`FR-029`）。  
**142 行ある。**  
⭐ 入口を並べる順は、面ごとに、本表の `群` の欄と行の順が決める —— 同じ面で同じ `群` の行を 1 つの塊に寄せ、塊どうしは塊の最初の行が本表に現れる順に、塊の中は本表の行の順に並べること（MUST）。  
⛔ 本表の `群` の欄は、この塊を決めるためだけに在る。  
画面に刷ってはならない（MUST NOT） —— 規則と理由は `FR-053` が持つ。  
⭐ **図形は 図 F-019 が正であり、本表は図形を語で説明しない**（1.12）—— 語で書き取らない理由は `FR-029` が持つ。  
**繋ぎ目は行 ID `IC-nn` だけである** —— 図では各図形の下に刷り、本表では第 1 列に立つ。  
**`面` の欄は 表 T-103 の確定名である。**  
 新しい面の名を作らない。
⚠️ **本表は英名の欄を持たない** —— 持つと 142 個の確定名を新たに作ることになる。  
**表 T-012 の `SH-5` が既に書いている表記だけを使う。**  
⭐ `milestoneGlyph` の綴りは `_source/erd.json` が持つ—— 本表にコピーしない。  
⚠️ **`図形` の欄を持たないのも同じ理由である。**  
⭐ **図形を持たない行は無い** —— 全 142 行が 図 F-019 に図形を持つ。  
新しく起こした図形を実物と見比べて選び直す義務は 表 T-026 の `RC-13` が持つ。

⭐ `構えている図形` の欄は、その入口が押されたときポインターが入る 表 T-023b の行である。  
構えを持たない入口の欄は `—` である。  
**構えていることを画面でどう示すかは `FR-053` が持つ。**  
⚠️ **同欄は `LR-3` のためにある** —— どの入口がどの構えかを述べた対応表は別のコンポーネントに在り、そちらを import することを 表 T-061 が禁じているので、**名簿として運ぶほかに届ける道が無い。**

⭐ `切り替える設定値` の欄は、表示の値を書き換える入口のうち、次の 2 種の入口が書く設定値の行である。  
`FR-049` が 表 T-202 の真偽の行に作る切り替えの入口にはその行を置き、`FR-048` のガイドカーソルを選ぶ入口には `S-66` を置いて、その入口が書く値を後ろの全角の括弧に入れる（`IC-47` の欄の形）。  
ほかの入口の欄は `—` である —— ほかの設定値を書き換える入口の結び付けは、その行の `何の入口か` が持つ。  
⭐ **同欄は、押された入口から書き換える設定値を引くためにある** —— 結び付けが文の中にしか無いと、コードが打ち直すほかなく、入口を別の行へ誤って結んでも気づく者がいない。  
⚠️ 同欄が名指す設定値の行を、同じ行の `何の入口か` に重ねて書かない —— 書けば同じ結び付けが 2 か所に載る。

**表 T-109 — アイコンの全数**

| 行 ID | 面 | 群 | 何の入口か | 正 | 切り替える設定値 | 構えている図形 |
| --- | --- | --- | --- | --- | --- | --- |
| IC-7 | `App Header` | パレット | コマンドパレットを表示する・非表示にする（`S-99e`）。<br>⭐ **本行だけが独自の群を持つのは、`App Header` の左端に置くためである**（ファイル読み書きの群より左）—— ⛔ **並べる順は群の塊が決めるので**（同表の前文）、**既存の群に入れたまま行だけを先頭へ動かすと、その群の塊ごと左端へ寄る。<br>**⚠️ **群の名は画面に刷らない**（同前文の MUST NOT）ので、辞書の語は増えない | `FR-053` | — | — |
| IC-98 | `App Header` | 文書 | 文書を新しく始める（開いている文書を捨て、`01-04-requirements.md` の 表 T-342 の空の文書にする）。<br>⚠️ 捨てる前の確認は `FR-095` が表 T-024a の `OP-4` に揃えている | `FR-095` | — | — |
| IC-1 | `App Header` | 文書 | 文書を開く | `FR-087`（表 T-024a の `OP-2`）| — | — |
| IC-2 | `App Header` | 文書 | エクスポートフォーマットを選ぶ | `FR-096`（表 T-036 の `SK-12`）| — | — |
| IC-3 | `App Header` | 文書 | 画像をクリップボードへコピーする | `FR-025`（表 T-024 の `IO-6`）| — | — |
| IC-4 | `App Header` | 文書 | 前回予定の重ねを表示する・非表示にする。<br>⭐ **重ねる予定が無いときは切り替えず、前回予定にするファイルを選ばせる**（表 T-024a の `OP-15`） —— 押しても何も描かれない入口にしない。<br>⚠️ **重ねる予定が在るときはファイルを読む入口ではない** —— 読む入口は `IC-1` であり、重ねを選ぶのは 表 T-024a の `OP-3` の第 3 の選択肢である（同 `OP-9`）| `FR-049`（`FR-015`）| `S-69` | — |
| IC-8 | `App Header` | 表示 | 予定を表示する・非表示にする（実績とは独立）| `FR-049` | `S-227` | — |
| IC-9 | `App Header` | 表示 | 実績を表示する・非表示にする（予定とは独立）| `FR-049` | `S-228` | — |
| IC-10 | `App Header` | 表示 | 全体を 1 画面に収める | `FR-055` | — | — |
| IC-104 | `App Header` | 表示 | 表示の倍率を下げる（`S-234`）| `FR-039` | — | — |
| IC-105 | `App Header` | 表示 | 表示の倍率を上げる（`S-234`）| `FR-039` | — | — |
| IC-11 | `App Header` | 表示 | 全画面表示に入り、同じ入口で出る（`S-99f`）| `FR-071` | — | — |
| IC-12 | `App Header` | 表示 | 時間軸を縮小する（`S-75`）| `FR-018` | — | — |
| IC-13 | `App Header` | 表示 | 時間軸を拡大する（`S-75`）| `FR-018` | — | — |
| IC-14 | `App Header` | 表示 | 縦軸を縮小する（`S-76`）| `FR-018` | — | — |
| IC-15 | `App Header` | 表示 | 縦軸を拡大する（`S-76`）| `FR-018` | — | — |
| IC-100 | `App Header` | 表示 | モノクロで描く・色に戻す（`S-74`）。<br>⚠️ **明暗テーマ（`IC-16`）とは別の値である** —— 理由は `FR-041` が持つ。<br>⛔ **`FR-049` の切り替えではない** —— `S-74` は 表 T-203 の行であり、同要求が見るのは 表 T-202 の真偽の行である。<br>⭐ 本行は明暗テーマの入口（`IC-16`）の左に並べる（`FR-041`） | `FR-041`（表 T-108 の `CM-111`）| — | — |
| IC-16 | `App Header` | 表示 | 明暗テーマを選ぶ（`S-72`）| `FR-039` | — | — |
| IC-5 | `App Header` | 履歴 | 編集を元に戻す | `FR-031` | — | — |
| IC-6 | `App Header` | 履歴 | 元に戻した編集をやり直す | `FR-031` | — | — |
| IC-117 | `App Header` | 調べる | 検索ウィンドウを出す（`S-442`）。<br>出ていれば前に出し（`FR-036` の 表 T-335 の `WB-11`）、入力欄へ焦点を戻す | `FR-151` | — | — |
| IC-107 | `App Header` | 調べる | 遅延診断を行う・レポートの窓を閉じていれば診断をやり直して開く・開いていれば窓だけを閉じる（押されている見た目は窓が開いていること —— `S-451`） | `FR-130` | — | — |
| IC-115 | `App Header` | AI | 日程の画像をデータ化するプロンプトをクリップボードへコピーし、スキーマのファイルをダウンロードに渡す | `FR-068` | — | — |
| IC-20 | `App Header` | AI | `Agent API` を有効にする・無効にする | `FR-065` | — | — |
| IC-17 | `App Header` | 補助 | 文書の描画設定をプロパティパネルに表示する・プロパティパネルを閉じる（`S-99h`）。<br>⭐ テーマ色は、その面の先頭の欄で選ぶ（`FR-041` の 表 T-305） | `FR-072` | — | — |
| IC-21 | `App Header` | 補助 | 画面の言語を選ぶ（`S-99`）。<br>ヘルプの中の言語は変えない —— ヘルプの言語は `IC-128` | `FR-038` | — | — |
| IC-22 | `App Header` | 補助 | ヘルプを開く | `FR-036` | — | — |
| IC-23 | `Command Palette` | 置く | 矩形を構える（表 T-012 の `SH-1`）| `FR-083` | — | `AR-2` |
| IC-24 | `Command Palette` | 置く | 矢羽根を構える（`SH-2`）| `FR-083` | — | `AR-2` |
| IC-25 | `Command Palette` | 置く | 矢印を構える（`SH-3`）| `FR-083` | — | `AR-2` |
| IC-26 | `Command Palette` | 置く | ダンベルを構える（`SH-4`）| `FR-083` | — | `AR-2` |
| IC-27 | `Command Palette` | 置く | マイルストーンを円で構える（表 T-012 の `SH-5`）| `FR-078` | — | `AR-3` |
| IC-28 | `Command Palette` | 置く | 同・六角形 | `FR-078` | — | `AR-3` |
| IC-29 | `Command Palette` | 置く | 同・五角形 | `FR-078` | — | `AR-3` |
| IC-30 | `Command Palette` | 置く | 同・ひし形 | `FR-078` | — | `AR-3` |
| IC-31 | `Command Palette` | 置く | 同・正方形 | `FR-078` | — | `AR-3` |
| IC-32 | `Command Palette` | 置く | 同・星（内外比は `S-48`）| `FR-078` | — | `AR-3` |
| IC-33 | `Command Palette` | 置く | 同・上向き三角 | `FR-078` | — | `AR-3` |
| IC-34 | `Command Palette` | 置く | 同・下向き三角 | `FR-078` | — | `AR-3` |
| IC-83 | `Command Palette` | 置く | 同・ファイル | `FR-078` | — | `AR-3` |
| IC-84 | `Command Palette` | 置く | 同・箱 | `FR-078` | — | `AR-3` |
| IC-85 | `Command Palette` | 置く | 同・フロッピーディスク | `FR-078` | — | `AR-3` |
| IC-86 | `Command Palette` | 置く | 同・円筒 | `FR-078` | — | `AR-3` |
| IC-87 | `Command Palette` | 置く | 同・会議の人 | `FR-078` | — | `AR-3` |
| IC-88 | `Command Palette` | 置く | 同・笑顔 | `FR-078` | — | `AR-3` |
| IC-89 | `Command Palette` | 置く | 同・ビールジョッキ | `FR-078` | — | `AR-3` |
| IC-61 | `Command Palette` | 揃える | 依存線を構える（表 T-023b の `AR-4`）。<br>⭐ **本行から `IC-38` までが 1 つの群である** —— ⛔ **並べる順は群の塊が決めるので**（同表の前文）、**行を動かすのではなく群を書き換える。<br>**⚠️ **群の語は `揃える` のままである** —— 画面には刷らない（同前文の MUST NOT）。<br>ヘルプ（`FR-036`）も群の境目を線で示すだけである | `FR-009` | — | `AR-4` |
| IC-35 | `Command Palette` | 揃える | コメントボックスを構える（表 T-023b の `AR-5`）| `FR-019` | — | `AR-5` |
| IC-36 | `Command Palette` | 揃える | ハイライトボックスを構える（`AR-6`）| `FR-019` | — | `AR-6` |
| IC-37 | `Command Palette` | 揃える | 選んだものを開始日で揃える | `FR-034` | — | — |
| IC-38 | `Command Palette` | 揃える | 選んだものを終了日で揃える | `FR-034` | — | — |
| IC-39 | `Command Palette` | 表示 | イナズマ線を表示する・非表示にする | `FR-049`（`FR-014`）| `S-64` | — |
| IC-40 | `Command Palette` | 表示 | 進捗ステータスマークを表示する・非表示にする | `FR-049`（`FR-013`）| `S-63` | — |
| IC-41 | `Command Palette` | 表示 | 透かしの表示を切り替える。<br>⛔ **出ているときだけ解除パスワードを求める** —— 戻す側は問わない（`FR-020`）| `FR-020` | — | — |
| IC-42 | `Command Palette` | 表示 | 日付罫線を表示する・非表示にする | `FR-049`（`FR-089`）| `S-67` | — |
| IC-43 | `Command Palette` | 表示 | タスクグループ罫線を表示する・非表示にする | `FR-049`（`FR-042`）| `S-68` | — |
| IC-79 | `Command Palette` | 表示 | 担当ラベルを表示する・非表示にする | `FR-049` | `S-60` | — |
| IC-80 | `Command Palette` | 表示 | GRS は予実期間比ラベルの表示と非表示を切り替える。 | `FR-049`（`FR-090`）| `S-61` | — |
| IC-81 | `Command Palette` | 表示 | 依存線を表示する・非表示にする。<br>⚠️ **隠しているあいだは、依存線を選ぶことも、ラグを編集することも、削除することもできない** —— 表示に戻してから行う。<br>規則と理由は `FR-049` が持つ | `FR-049`（`FR-009`）| `S-62` | — |
| IC-141 | `Command Palette` | 表示 | 親タスクと子タスクを、子タスクから親タスクへの矢印で表示する・非表示にする（`S-484`）。<br>⭐ 描くのは、指した・選んだタスクの家族だけである（`FR-135`）。<br>⭐ 依存線の表示（`IC-81`）の右に並べる。<br>⚠️ `切り替える設定値` の欄は `—` である —— `S-484` は 表 T-202 の行ではない（本表の前文） | `FR-135` | — | — |
| IC-142 | `Command Palette` | 表示 | 親タスクを結ぶ構えに入る（表 T-023b の `AR-7`）。<br>⭐ 親タスク表示（`IC-141`）のすぐ右に並べる —— 親タスクと子タスクを見る入口の右隣に、親タスクと子タスクを結ぶ入口を探せる。<br>⚠️ 群は `表示` であるが、押せば構える（`構えている図形` の欄） —— 場所のために群を選ぶ先例は `IC-61` と `IC-103` の注が持つ | `FR-135` | — | `AR-7` |
| IC-99 | `Command Palette` | 表示 | 文字サイズの段を変える（`S-70`。<br>3 値排他）。<br>⭐ **押すたびに 表 T-215 が刷る並びの次の段へ移り、末尾の次は先頭へ戻る** —— `FR-029` が同じ機能の入口を 2 か所に置くことを禁じているので、入口は 1 つであり、1 つの入口が 3 段すべてに届くには巡るほかない。<br>⚠️ **段の並びは 表 T-215 のものであって、本行が定めるものではない** | `FR-039`（表 T-108 の `CM-111`）| — | — |
| IC-101 | `Command Palette` | 表示 | タスク配置方向を選ぶ（`S-58`。<br>2 値排他）。<br>⭐ **押すたびにもう一方の向きへ移る** —— `IC-16`（`S-72`）と同じ形であり、値が 2 つしか無いので巡りは往復になる | `FR-003`（表 T-108 の `CM-111`）| — | — |
| IC-103 | `Command Palette` | カーソル | 名称ラベルに予定日を添える・外す（書き方は `FR-002` の 表 T-251）。<br>⭐ **本行は群 `カーソル` の頭に置き、基準日の入口（`IC-44`）の左に並べる** —— 並べる順は群の塊と行の順が決めるので（同表の前文）、`IC-61` と同じく場所のために群を選んだ。<br>⚠️ 図形の「6/3」は特定の日を指さない | `FR-049`（`FR-002`）| `S-232` | — |
| IC-44 | `Command Palette` | カーソル | 基準日を置く・動かす・消す。<br>⚠️ **「本日線」と呼んではならない**（表 T-103 の `U-11`）| `FR-046` | — | — |
| IC-47 | `Command Palette` | カーソル | ガイドカーソルを `'crosshair'` にする（3 値排他）。<br>⛔ **取り消す入口は置かない** —— **本行をもう一度押せば `'none'` に戻る**（`FR-048`） | `FR-048` | `S-66`（`'crosshair'`） | — |
| IC-48 | `Command Palette` | カーソル | 同・`'single-vertical'` | `FR-048` | `S-66`（`'single-vertical'`） | — |
| IC-45 | `Command Palette` | カーソル | デュアルカーソルの 2 本を置く（`S-65`）| `FR-082` | — | — |
| IC-50 | `Command Palette` | 置く | マイルストーンの図形の一覧を、**同じ入口で展開し、折りたたむ**（`S-142`）。<br>⭐ **トグルは 1 つである**（`IC-11` / `IC-60` が先例）—— ⛔ 2 つ置くと 図 F-019 が同じ図形を 2 度描くことになり、読む人に見分けのつかない入口が並んで、どちらの状態でも片方が何もしない | `FR-078` | — | — |
| IC-52 | `Help Window` / `Resource List` / `Save As Dialog` / `Open As Dialog` / `Properties Panel` / `Search Window` / `Delay Diagnosis Report` / `Holiday Settings` / `MSPDI Import Limitations Dialog` / `MSPDI Export Limitations Dialog` | — | 開いている面とプロパティパネルとウィンドウ（`FR-036` の 表 T-335 —— ヘルプ・検索ウィンドウ・遅延診断レポートの窓・担当リストのウィンドウ）を閉じる | 表 T-028 の `IN-4` | — | — |
| IC-53 | `Command Palette` | — | 掴んで動かせることを示す。<br>**ボタンではない** | `FR-053` | — | — |
| IC-75 | `Command Palette` | — | グリップの右端で、パレットを最小化し、**同じ入口で戻す**（`S-200`）。<br>⭐ **`IC-53` の右に並ぶ**（`FR-053`）| `FR-053` | — | — |
| IC-54 | `Command Palette` | 構えている図形 | いま構えている図形を示す。<br>**ボタンではない** | 表 T-023b | — | — |
| IC-102 | `Help Window` | — | マウスのホイールを示す。<br>**ボタンではない** —— ヘルプの凡例に置き、割当の語の中のホイールをこの図形で示す | `FR-036` | — | — |
| IC-128 | `Help Window` | — | ヘルプの言語を選ぶ（`S-434`）。<br>⭐ 図形は `IC-21` と同じである | `FR-038` | — | — |
| IC-58 | `Task Group Panel` | — | タスクグループの配下をすべて展開する | 表 T-051 の `HF-2` | — | — |
| IC-59 | `Task Group Panel` | — | このタスクグループを親に格納する | 表 T-051 の `HF-3` | — | — |
| IC-77 | `Task Group Panel` | — | タスクグループの配下をすべて折りたたむ | 表 T-051 の `HF-11` | — | — |
| IC-90 | `Task Group Panel` | — | タスクグループの配下を 1 階層だけ展開する | 表 T-051 の `HF-13` | — | — |
| IC-91 | `Task Group Panel` | — | タスクグループの配下にタスクグループを 1 つ足す | 表 T-051 の `HF-14` | — | — |
| IC-60 | `Task Group Panel` | — | タスクグループをピン止めし、同じ入口で外す | `FR-098` | — | — |
| IC-82 | `Task Group Panel` | — | タスクグループを削除する。<br>⭐ 消える範囲は 表 T-050 の `CD-2` が持ち、問い方は 表 T-037 の `NT-7` が持つ（示す文は 表 T-234 の `QN-1`）| `FR-032` | — | — |
| IC-106 | `Task Group Panel` | — | すべてのタスクグループを削除する（タスクグループパネルの頭、`HF-20`）。<br>⭐ 図形は `IC-82` と同じである。<br>消える範囲は 表 T-050 の `CD-6` が持ち、問い方は 表 T-037 の `NT-7` が持つ（示す文は 表 T-234 の `QN-10`）| `FR-032` | — | — |
| IC-118 | `Search Window` | — | タスクとマイルストーンの表を出す | `FR-151` | — | — |
| IC-119 | `Search Window` | — | コメントボックスの表を出す | `FR-151` | — | — |
| IC-153 | `Search Window` / `Delay Diagnosis Report` / `Resource List` | — | その表のすべての列のフィルターをクリアし、並びを既定の並び（`FR-151` の 表 T-330 の `SV-8`）へ戻す。<br>⭐ 語・表示の列の値・日程抽出（`IC-143`）は変えない。<br>戻すものが無いあいだは効かない | `FR-151` の 表 T-330 の `SV-1` | — | — |
| IC-143 | `Search Window` / `Delay Diagnosis Report` / `Resource List` | — | その表で日程抽出し、同じ入口で解除する（`_assets/tbl-settings.md` の 表 T-203 の `S-635`・`S-636`・`S-637` の `isScheduleFilteredByChecks`）。<br>⭐ 検索ウィンドウではタスクの表を出しているときだけ置く。<br>掛けていないあいだ、チェックの入った行が 1 つも無いときは効かない（`FR-151` の 表 T-353 の `TV-5`）。<br>掛けているあいだは赤（同表の `TV-12`） | `FR-151` の 表 T-353 | — | — |
| IC-129 | `Help Window` / `Search Window` / `Delay Diagnosis Report` / `Resource List` | — | ウィンドウ（`FR-036` の 表 T-335）を最小化し、同じ入口で戻す（`S-435`・`S-442`・`S-451`）。<br>⭐ 図形は `IC-75` と同じである | `FR-036` の 表 T-335 | — | — |
| IC-130 | `Help Window` / `Search Window` / `Delay Diagnosis Report` / `Resource List` | — | ウィンドウを最大化する（`S-435`・`S-442`・`S-451`） | `FR-036` の 表 T-335 | — | — |
| IC-131 | `Help Window` / `Search Window` / `Delay Diagnosis Report` / `Resource List` | — | 最大化したウィンドウを元のサイズに戻す（`S-435`・`S-442`・`S-451`）。<br>⭐ `IC-130` の場所に、最大化しているあいだだけ描く | `FR-036` の 表 T-335 | — | — |
| IC-122 | `Search Window` / `Delay Diagnosis Report` / `Resource List` | — | 列のフィルターと並べ替えを開く（列の見出しごとに 1 つ）。<br>⭐ [表示] の列と、修正案の表の `FM-1` には置かない（`FR-151` の 表 T-330 の `SV-7`、`FR-134` の 表 T-374 の `FM-1`） | `FR-151` | — | — |
| IC-123 | `Search Window` / `Delay Diagnosis Report` / `Resource List` / `Properties Panel` | — | その列で昇順に並べる。<br>プロパティパネルでは、担当の欄の一覧を名の昇順に並べる（`FR-008` の 表 T-225 の `AS-5`） | `FR-151` ・ `FR-008` | — | — |
| IC-124 | `Search Window` / `Delay Diagnosis Report` / `Resource List` / `Properties Panel` | — | その列で降順に並べる。<br>プロパティパネルでは、担当の欄の一覧を名の降順に並べる（`FR-008` の 表 T-225 の `AS-5`） | `FR-151` ・ `FR-008` | — | — |
| IC-125 | `Search Window` / `Delay Diagnosis Report` / `Resource List` / `Properties Panel` | — | 一覧に出ているすべての値にチェックを付ける<br>プロパティパネルでは、担当の欄の一覧に出ている、就いていない担当をすべて就ける（`FR-008` の 表 T-225 の `AS-5`） | `FR-151` ・ `FR-008` | — | — |
| IC-126 | `Search Window` / `Delay Diagnosis Report` / `Resource List` / `Properties Panel` | — | 一覧に出ているすべての値のチェックを外す<br>プロパティパネルでは、担当の欄の一覧に出ている、就いている担当をすべて外す（`FR-008` の 表 T-225 の `AS-5`） | `FR-151` ・ `FR-008` | — | — |
| IC-127 | `Search Window` / `Delay Diagnosis Report` / `Resource List` | — | 表・入力欄・タイトルバーの面の名の字の大きさの段（`S-429`、3 値排他）を変え、3 つの表のウィンドウ（検索ウィンドウ・遅延診断レポート・担当リスト）はその 1 つの段を共に使うので、どのウィンドウで押しても 3 つの字が変わる。<br>⭐ 押すたびに `tbl-settings.md` の 表 T-333 の並びの次の段へ移り、末尾の次は先頭へ戻る（`IC-99` と同じ巡り方） | `FR-151` の 表 T-330 の `SV-16` | — | — |
| IC-168 | `Delay Diagnosis Report` | — | 窓を開いたまま、いまの文書で遅延診断をやり直し、タスクグループレーンズの印と窓の中身を作り直す（`FR-130`）。<br>語を添えた入口で、語は 表 T-206 の `S-623` の太さで描く。<br>`RW-11` のどの表でも在る | 表 T-346 の `RW-1` ・ `RW-3` | — | — |
| IC-140 | `Delay Diagnosis Report` | — | `.md` のファイルにエクスポートする（ボタンの名は `.md`）。<br>中身は `IC-108` のコピーと同じ文字列、置き場と名は 表 T-346 の `RW-7` | `FR-134` | — | — |
| IC-108 | `Delay Diagnosis Report` | — | まとめと表を Markdown の文字列にしてクリップボードへ置く（表 T-346 の `RW-6`） | `FR-134` | — | — |
| IC-154 | `Delay Diagnosis Report` | — | 遅延診断レポートの窓に、まとめと 表 T-347 の診断結果の表を出す（`FR-155`） | 表 T-346 の `RW-11` | — | — |
| IC-155 | `Delay Diagnosis Report` | — | 修正案を、チェック・修正前・修正後を並べた 表 T-374 の表で出す（`FR-155`） | 表 T-346 の `RW-11` | — | — |
| IC-156 | `Delay Diagnosis Report` | — | 直した行の記録の表（表 T-374）を出す —— 記録が 1 行以上あるときだけ置く | `FR-155` ・ 表 T-346 の `RW-11` | — | — |
| IC-157 | `Delay Diagnosis Report` | — | いまのファイルへ上書きして保存し、書けたらチェックの入った直しを 1 つのバッチで発行する | `FR-155` ・ 表 T-346 の `RW-12` | — | — |
| IC-158 | `Delay Diagnosis Report` | — | 修正する前の文書をバックアップとして別名で保存し、書けたら `IC-157` と同じく発行する | 表 T-346 の `RW-15` ・ 表 T-340 の `SX-3` | — | — |
| IC-166 | `Delay Diagnosis Report` | — | 修正案の表の、修正方法が機械の行と、択が 1 つの選ぶの行に、まとめてチェックを入れる | 表 T-346 の `RW-18` | — | — |
| IC-169 | `Delay Diagnosis Report` | — | 修正の記録の表を `.tsv` のファイルにエクスポートする。<br>置き場・名・中身は 表 T-346 の `RW-20` | `FR-155` ・ 表 T-346 の `RW-20` | — | — |
| IC-159 | `Delay Diagnosis Report` | — | 人が修正する指摘のうち、いまの行の 1 つ前へ移って飛ぶ | 表 T-346 の `RW-14` | — | — |
| IC-160 | `Delay Diagnosis Report` | — | 人が修正する指摘のうち、いまの行の次へ移って飛ぶ | `FR-155` の 表 T-346 の `RW-14` | — | — |
| IC-62 | `Command Palette` | 表示 | 担当リストを表示する | `FR-099` | — | — |
| IC-132 | `Command Palette` | 表示 | 休日設定を開く（稼働する曜日・例外日・週の始まり） | `FR-088` | — | — |
| IC-63 | `Resource List` | — | 一覧のすべてを選択する | `FR-099` | — | — |
| IC-64 | `Resource List` | — | 一覧の選択をすべて解除する | `FR-099` | — | — |
| IC-65 | `Resource List` | — | どの割当からも参照されていない担当を選択する | `FR-099`（表 T-108 の `CM-43` は、本行と `IC-66` の 2 手で果たす。<br>⭐ **本行は選ぶだけであり、`CM-43` を単独で出す行ではない** —— **2 手で果たす規則と、消す入口をちょうど 1 つにする理由は同要求が持つ**）| — | — |
| IC-66 | `Resource List` | — | 選んだ担当を消す | `FR-099`（表 T-108 の `CM-42`）| — | — |
| IC-67 | `Resource List` | — | 選ばれていることを示し、同じ入口で選択を解除する | `FR-099` | — | — |
| IC-68 | `Resource List` | — | 選ばれていないことを示し、同じ入口で選択する | `FR-099` | — | — |
| IC-133 | `Holiday Settings` | — | その曜日を稼働日にするか休みにするかを、押すたびに切り替える | 表 T-344 の `WC-2` | — | — |
| IC-134 | `Holiday Settings` | — | 週の始まりの曜日を選ぶ | 表 T-344 の `WC-3` | — | — |
| IC-163 | `Holiday Settings` | — | 稼働日の時間帯を 1 本足す（初めの値は 表 T-344 の `WC-8`） | 表 T-344 の `WC-8` | — | — |
| IC-164 | `Holiday Settings` | — | その行の時間帯を消す | 表 T-344 の `WC-8` | — | — |
| IC-165 | `Holiday Settings` | — | 時間帯の始まりか終わりの時刻を 1 分の単位で打つ欄 | 表 T-344 の `WC-8` | — | — |
| IC-135 | `Holiday Settings` | — | 例外日を 1 行加える | 表 T-344 の `WC-6` | — | — |
| IC-136 | `Holiday Settings` | — | その行の例外日を除く | 表 T-344 の `WC-4` ・ `WC-5` | — | — |
| IC-137 | `Holiday Settings` | — | 例外日が休みか稼働かを示し、同じ入口で反対にする | 表 T-344 の `WC-4` | — | — |
| IC-138 | `Holiday Settings` | — | 下書きを文書へ当てる（表 T-108 の `CM-39` を 1 回） | 表 T-344 の `WC-7` | — | — |
| IC-71 | `Open As Dialog` | — | 読んだ内容で現在の文書を置き換える | 表 T-024a の `OP-3` | — | — |
| IC-72 | `Open As Dialog` | — | 読んだ内容を現在の文書へ合流させる | 表 T-024a の `OP-3` | — | — |
| IC-73 | `Open As Dialog` | — | 読んだ内容を前回予定として重ねる | 表 T-024a の `OP-3` | — | — |
| IC-74 | `Task Group Panel` | — | すべてのタスクグループを展開する | 表 T-051 の `HF-10` | — | — |
| IC-78 | `Task Group Panel` | — | すべてのタスクグループを折りたたむ | 表 T-051 の `HF-12` | — | — |
| IC-92 | `Task Group Panel` | — | 最上位のタスクグループを展開する | 表 T-051 の `HF-16` | — | — |
| IC-172 | `Task Group Panel` | — | すべてのタスクグループを 1 階層展開する（枝ごとに、いま描いているいちばん深い所の 1 つ下まで） | 表 T-051 の `HF-22` | — | — |
| IC-173 | `Task Group Panel` | — | すべてのタスクグループを 1 階層折りたたむ（枝ごとに、いま描いているいちばん深い段を隠す） | 表 T-051 の `HF-23` | — | — |
| IC-93 | `Task Group Panel` | — | 最も浅い段へタスクグループを 1 つ足す | 表 T-051 の `HF-17` | — | — |
| IC-76 | `Command Palette` | 表示 | 操作と描画の記録を始め、**同じ入口で止める**（`S-206`）。<br>止めたとき記録はクリップボードへ渡る（表 T-008 の `CHN-9`）。<br>⭐ パレットを最小化しているあいだも、記録していればグリップに押下状態で載る（`FR-053`）| `FR-102` | — | — |
| IC-95 | `Difference Review Dialog` | — | 重複しているタスクを、開いたファイルの値でインポートする（表 T-032a の `MM-1`）| `FR-022` | — | — |
| IC-96 | `Difference Review Dialog` | — | 重複しているタスクを、別のものとして両方とも残す（表 T-032a の `MM-2`）| `FR-022` | — | — |
| IC-97 | `Difference Review Dialog` | — | インポートをやめ、インポート前の状態へ戻す（表 T-032a の `MM-4`）。<br>⭐ バージョンが同じ文書の壊れた所を問うとき（`FR-382`）も、同じ入口でインポートをやめる| `FR-022` | — | — |
| IC-170 | `Difference Review Dialog` | — | バージョンが同じ文書の壊れた所を捨てて、残りを開く（`FR-382`）。<br>⭐ 壊れた所を問うときだけ置き、合流で問うときは置かない —— そのときの面の入口は、この入口と `IC-97` の 2 つである（表 T-660 の `IMPS-2020`）| `FR-382` | — | — |
| IC-171 | `Schedule Canvas` / `Comment Box` | — | ハイパーリンクの所（`hyperlinkAddress`）を閲覧環境の新しいタブで開く。<br>図形は外部リンクの印（四角から右上へ出る矢印）。<br>置き場はタスクとマイルストーンの名称ラベルの右肩の上（`FR-109` の 表 T-444 の `IMPS-2030`）と、コメントボックスの本文の箱の右肩の上（`FR-097` の 表 T-663 の `IMPS-2032`）。<br>⭐ `hyperlinkAddress` を持つものにだけ描く —— 押したときの振舞いは `IMPS-2031` が持つ| `FR-109` | — | — |
| IC-139 | `Properties Panel` | — | `GRS` がこのブラウザーに持つ値を消し、ページを読み直す（GRS リセット）。<br>⭐ 置き場は文書設定の面（`IC-17`）の頭、テーマ色の欄の上 —— 規則は `FR-153` が持つ。<br>消すものと残すものは同要求の 表 T-345 が持ち、問い方は 表 T-037 の `NT-7` が持つ（示す文は 表 T-234 の `QN-11`） | `FR-153` | — | — |
| IC-162 | `Properties Panel` | — | 入れた量でタイムシフトを実行する（実行の前に問う）。<br>量が 0 か空のあいだは薄くする（`FR-029`） | `FR-157` | — | — |

**図 F-019 — アイコンの図形**

[![図 F-019 — アイコンの図形](fig-icons.svg)](fig-icons.svg)

⭐ **本図は本仕様書が持つ原稿であり、生成物ではない** —— `source/build.py` が読むのは `components.json` と `overview.json` だけで、本図に触れない。  
**5.2 と 6.2 が生成物へ課す禁止は、本図に掛からない。**  
⭐ **図形は本プロジェクトが起こしたものであり、第三者の素材ではない** —— 幾何のマイルストーンの図形 8 つは同じ半径の円に頂点を置いて起こし、外接枠の中心を箱の中心に揃えた（`05-07-design.md` の 表 T-221 の `LF-10`）。  
星の内外比は `tbl-settings.md` の `S-48` である。  
**本プロジェクトの設定値と一致する図形が第三者の素材であることはない。**  
⭐ あとの 7 つ（`IC-83` 〜 `IC-89`）も、同じ格子の上に同じ線の太さで本プロジェクトが起こした—— 外から持ち込んだ素材は 1 つも無い。  
これが 表 T-003 の `CN-7` に対する判断の根拠である。  
**差し替えの禁止そのものは `FR-029` が持つ。**
