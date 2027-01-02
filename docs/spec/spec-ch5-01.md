# gr-scheduler 仕様書 — 設計

**Grammar**: spec.sgra \
**UID**: DOC-DESIGN \
**Version**: 0.4

本書は第 2 部（Chapter 5 〜 7）である。

## Chapter 5. Design (設計)

**Type**: SECTION

### 5.1 Architecture Concept (アーキテクチャ方式)

**Type**: SECTION

**Clean Architecture を採る。**  
層は `Entity` / `UseCase` / `Adapter` / `Framework` の 4 つとし、既定の名前をそのまま使う。  
`Entity` の内側は、さらに `documentModel` と `layoutEngine` に分ける。

層の凡例と依存の向きを 図 F-012 に、各層に置くものを 表 T-060 に、依存の規則を 表 T-061 に示す。

**図 F-012 — 層と依存の向き**

traces: FR-093, NFR-013

```mermaid
graph RL
    Fw["Framework"]:::framework -->|"宣言されたインターフェースを実装する"| Ad
    Ad["Adapter"]:::adapter -->|"操作を渡す"| Uc
    Uc["UseCase"]:::usecase -->|"エンティティと計算を使う"| Lay
    subgraph Ent["Entity"]
        direction RL
        Lay["layoutEngine"]:::layoutengine -->|"文書のデータを読む"| Mdl["documentModel"]:::documentmodel
    end

    style Ent fill:#FF8C00,stroke:#333,color:#000
    classDef documentmodel fill:#FFD1A3,stroke:#333,color:#000
    classDef layoutengine fill:#FFB870,stroke:#333,color:#000
    classDef usecase fill:#FFD700,stroke:#333,color:#000
    classDef adapter fill:#90EE90,stroke:#333,color:#000
    classDef framework fill:#87CEEB,stroke:#333,color:#000
```

矢印は依存の向きを表し、ラベルはその依存が何のためかを表す。  
外向きの辺は 1 本も無い。  
本図は層の凡例であり、**コンポーネントどうしの辺は Chapter 5.2 が持つ。**  
`Entity` の色は `#FF8C00` であり、その内側の 2 つは同じ色相の淡い色で塗り分ける —— `documentModel` は `#FFD1A3`、`layoutEngine` は `#FFB870` であり、図 F-013 の 2 つの枠と同じ色である。  
層を飛び越す例（`LR-1`）は 図 F-015 が持つ。

**表 T-060 — 層**

| 行 ID | 層 | 置くもの | 純粋性 |
| --- | --- | --- | --- |
| LY-1 | `Entity` / `documentModel` | 表 T-052 が定める文書ルートの 3 群すべて（スケジュールデータの群のエンティティは 表 T-056）と、その不変条件（全数は Chapter 6.1 が持つ）。<br>および**文書に保存しない実行時の値**（「元に戻す」の履歴・選択・画面の使い方の値。<br>いずれも不変の値として持ち、丸ごと置き換える） | すべて `pure` |
| LY-2 | `Entity` / `layoutEngine` | 画面の各部の矩形、日付と座標の対応、`Task Group Lane` の配置、描くものの頂点、表示量の増減、当たり判定 | すべて `pure` |
| LY-3 | `UseCase` | 文書を変える操作と、確定までの手順。<br>インポートの検証。<br>変更の通知。<br>保存しない画面とセッションの流れの遷移（出来事から次の状態と副作用を決める） | 操作と検証は `pure`、確定と通知は `non-pure`。<br>遷移は `pure` |
| LY-4 | `Adapter` | `Agent API`、SVG の生成、`Schedule Canvas` の外側の UI パーツの記述の生成、交換形式との相互変換、画面の入力を操作へ変えること、および**外側の道具を使うためのインターフェースの宣言** | 変換と直列化は `pure`、外を読むものは `semi-pure-mutable`、残りは `non-pure` |
| LY-5 | `Framework` | **`Adapter` が宣言したインターフェースの実装**（ブラウザーの DOM・SVG・File System Access API・`localStorage` を使う）と、`GRS HTML` のシェルと、ページに載らない MCP の取次のプロセス（`FR-150`、`_assets/design-mcp-relay.md`）。<br>**現在値を保持するのはこの層だけである** —— 内側の 3 層はすべて値を引数で受け取る | 外を読むものは `semi-pure-mutable`、残りは `non-pure` |

**表 T-061 — 依存の規則**

| 行 ID | 規則 |
| --- | --- |
| LR-1 | 層をまたぐ依存は内向きだけとすること（MUST）。<br>外向きの依存を作ってはならない（MUST NOT）。<br> 内向きであれば層を飛び越してよい |
| LR-2 | 同じ層の中で呼び合ってよい。<br>ただし相手が Chapter 5.3 で宣言したインターフェースを介すること（MUST）。<br>他のコンポーネントの内部へ直に触れてはならない（MUST NOT） |
| LR-3 | **層の中の呼び出しを非巡回に保つこと（MUST）** —— 巡回すると、どちらが先に成り立つのかを決められなくなる |
| LR-4 | `layoutEngine` は `documentModel` を読んでよい。<br>`documentModel` が `layoutEngine` を知ってはならない（MUST NOT） |
| LR-5 | 外側の道具は、内側が宣言したインターフェースを介して使うこと（MUST）。<br>その実装は外側の層が持つこと（MUST） —— これがあるので `LR-1` に例外が要らない |
| LR-6 | `Entity` と `UseCase` が、ブラウザーの供給する型に触れてはならない（MUST NOT） |

本表が規則を持つのは、依存の向きが実行して確かめる性質ではなく、構造を静的に見て確かめる性質なので、テストを持つ要求としてではなく本章が持つ。

`Entity` を 2 つに割るのは、レイアウトがこの道具の価値そのものでありながら、ブラウザーを必要としないためである。  
価値は「ペライチ」（`_assets/tbl-glossary.md` の `VK-3`）であり、それを成り立たせているのが `layoutEngine` の算法である。  
座標と当たり判定は手段ではなく本質であり、手段はむしろ描き方のほうである —— 描き方は `Adapter` が持ち、`layoutEngine` は座標までしか持たない。  
そして `FR-093` が文字の実測を禁じているので、**レイアウトの計算は文字の実寸をブラウザーに訊かずに済む。**  
画面の寸法は引数として受け取る。  
割っておくと `NFR-013` の計算量をブラウザー無しで測れる（測り方は表 T-025 の `MC-9` が持つ）。

⚠️ **この方針の代償は `LM-2a` が持つ。**  
レイアウトを純粋に保てることと、`LM-2a` が適合範囲を絞っていることは、**同じ 1 つの決定の表と裏である。**  
片方だけを変えることはできない。

**文書への書き込みの経路は 1 本である**（`FR-028` ／ 表 T-042 の `MS-1`。  
1 本にした理由は 表 T-070 の `MN-4`）。

**描画はその経路を通らない。**  
描画は文書を読むだけで変えないので、書き込みの経路に載せる理由が無い。  
**載せると、画面を描くたびに書き込みの経路が起動する。**

設計の合否は `docs/development-rules/07-review-standards.md` の `R2` で判定する（`FR-092` の `EZ-5`）。

### 5.2 Components (コンポーネント)

**Type**: SECTION

コンポーネントを 表 T-062 に、全体を 図 F-013 に、経路ごとの詳細を 図 F-014 〜 図 F-017 に示す。  
層の定義と依存の規則は 5.1 が持つ。

**コンポーネントは、`McpToolTranslator`（`CP-40`）と `McpRelayServer`（`CP-41`）を除いて、すべて機器 `DEV-1` に載る**（表 T-007）。  
⚠️ その 2 つは、ページの外にある MCP の取次のプロセスとして、機器 `DEV-6` に載る（表 T-007、`FR-150`、`_assets/design-mcp-relay.md`）。

**コンポーネントを分ける基準は 1 つである** —— 同じ表・同じ要求が寸法と規則を持っているなら 1 コンポーネント、別々の要求が持っているなら別コンポーネントとする。  
`ScheduleGeometry` が予定・実績・依存線・注記をまとめて持つのは、それらの寸法を 表 T-201 が 1 枚で持ち `FR-094` が縛っているからであり、逆に `Framework` の 7 コンポーネントが分かれているのは、実装するインターフェースが別だからである。  
`McpRelayServer`（`CP-41`）が分かれているのは、載るプロセスが別だからである。

**表 T-062 — コンポーネント**

| 行 ID | 層 | コンポーネント | 責務 | 公開インターフェース | 正 | traces |
| --- | --- | --- | --- | --- | --- | --- |
| CP-1 | `documentModel` | `Schedule` | スケジュールデータの群と、その不変条件。<br>進捗ステータスと遅れの判別。<br>カレンダーに従った稼働日の数え上げ | 表 T-064 の `PI-1` | 表 T-052 の `DR-2` / `FR-010`（表 T-019a）/ `FR-047`（表 T-021b）/ `FR-054` | FR-010, FR-024, FR-047, FR-054 |
| CP-2 | `documentModel` | `DocumentSettings` | 見せ方の群。<br>保存する値と、その下限・上限 | 表 T-064 の `PI-2` | 表 T-052 の `DR-3` / `FR-063` | FR-024, FR-063 |
| CP-3 | `documentModel` | `DocumentStamp` | 文書刻印と、バージョンを進める純粋関数 | 表 T-064 の `PI-3` | 表 T-052 の `DR-4` / `FR-063` | FR-024, FR-063 |
| CP-4 | `documentModel` | `EditHistory` | 「元に戻す」の履歴。<br>不変の値として持つ | 表 T-064 の `PI-4` | `FR-031` | FR-031 |
| CP-5 | `layoutEngine` | `ScheduleLayout` | 時間軸、ラベル幅の概算、`Task Group Lane` の配置、表示量の増減、全体表示 | 表 T-064 の `PI-5` | `FR-017` / `FR-093` / `FR-003` / `FR-018` / `FR-055` | FR-003, FR-017, FR-018, FR-055, FR-093 |
| CP-6 | `layoutEngine` | `ScheduleGeometry` | 描くものの頂点。<br>バー・依存線・イナズマ線・カーソル・注記・透かし | 表 T-064 の `PI-6` | `FR-094` / `FR-009` / `FR-014` | FR-009, FR-014, FR-094 |
| CP-7 | `layoutEngine` | `ItemHitArea` | ポインターが指す選択対象の判定 | 表 T-064 の `PI-7` | 表 T-023c の `SL-1` | FR-081, FR-104, FR-105 |
| CP-8 | `UseCase` | `ApplyDocumentChange` | **文書への書き込みの唯一の経路。<br>** 照合・全か無か・履歴・刻印・通知 | 表 T-064 の `PI-8` | 表 T-042 の `MS-1` / `FR-028` / `AG-2` / `AG-3` / `FR-031` / `FR-063` | FR-028, FR-031, FR-063, FR-064 |
| CP-9 | `UseCase` | `EditDocument` | 集約ごとの編集。<br>検証して新しい文書を返すだけで、確定させない | 表 T-064 の `PI-9` | 表 T-027 / `FR-088` | FR-031, FR-088 |
| CP-10 | `UseCase` | `ImportDocument` | インポートと合流 | 表 T-064 の `PI-10` | `FR-087` / `FR-022` | FR-022, FR-087 |
| CP-11 | `UseCase` | `UndoEdit` | 履歴を 1 段戻す | 表 T-064 の `PI-11` | `FR-031` | FR-031 |
| CP-12 | `UseCase` | `RedoEdit` | 履歴を 1 段進める | 表 T-064 の `PI-12` | `FR-031` | FR-031 |
| CP-13 | `UseCase` | `ValidateImportedDocument` | 信頼できない入力の検証。<br>インポートの 3 経路が共有する | 表 T-064 の `PI-13` | `FR-023` / `NFR-009` | FR-023, NFR-009 |
| CP-14 | `UseCase` | `ChooseStartupDocument` | 起動時に開く文書を決める | 表 T-064 の `PI-14` | `FR-062` / 表 T-034 | FR-062 |
| CP-15 | `UseCase` | `NotifyChangeWatchers` | 確定を購読者へ配る | 表 T-064 の `PI-15` | 表 T-035 の `AG-6` | FR-064 |
| CP-17 | `Adapter` | `AgentApiEndpoint` | `Agent API` を設置する。<br>既定で公開しない。<br>`SnapshotSource` を宣言する | 表 T-064 の `PI-17` | `FR-028` / `FR-065` / 表 T-035 / 表 T-107 | FR-028, FR-064, FR-065 |
| CP-18 | `Adapter` | `InputCommandTranslator` | 画面の入力を、操作と、どこで何が起きたかを運ぶ出来事へ変える。<br>`InputSource` を宣言する | 表 T-064 の `PI-18` | `FR-016` / `FR-070` | FR-016, FR-070 |
| CP-19 | `Adapter` | `SvgRenderer` | 幾何から SVG 文字列を作る。<br>`SvgSurface` を宣言する | 表 T-064 の `PI-19` | `FR-080` | FR-080 |
| CP-20 | `Adapter` | `DocumentCodec` | `GRS JSON`・`MSPDI`・`GRS HTML` を文書と相互変換する。<br>`AppShellSource` を宣言する | 表 T-064 の `PI-20` | `FR-024` / `FR-021` / `FR-056` / `FR-057` / `FR-067` | FR-021, FR-024, FR-056, FR-057, FR-067 |
| CP-21 | `Adapter` | `ImageExporter` | 画像としてエクスポートする。<br>表 T-076 が「描く」と定めた UI パーツを組み立てる。<br>⛔ 縦に収まらないときは、絵を返さずに拒む（`FR-025`）。<br> `Rasterizer` を宣言する | 表 T-064 の `PI-21` | `FR-025` / `FR-080` | FR-025, FR-080 |
| CP-22 | `Adapter` | `FileGateway` | ファイルの読み書き。<br>`FileStore` を宣言する | 表 T-064 の `PI-22` | `FR-060` / 表 T-024 | FR-021, FR-060 |
| CP-24 | `Adapter` | `ClipboardGateway` | クリップボードへ出す。<br>`Clipboard` を宣言する | 表 T-064 の `PI-24` | `FR-033` / `FR-068` | FR-033, FR-068 |
| CP-25 | `Framework` | `SingleHtmlShell` | ページを起動して結線し、保存しない画面とセッションの現在値を保持してフレームを回し、`SnapshotSource` と `AppShellSource` を実装する（ユニットごとの持ち分は 表 T-075 の `UF-47`・`UF-48`・`UF-123`・`UF-240` ほか） | 表 T-064 の `PI-25` | `FR-067` / `FR-065` / `NFR-011` / 5.6 の ADR-001 | FR-065, FR-067, NFR-011 |
| CP-26 | `Framework` | `DomSvgSurface` | `SvgSurface` の実装 | 表 T-064 の `PI-26` | — | FR-080 |
| CP-27 | `Framework` | `DomInputSource` | `InputSource` の実装 | 表 T-064 の `PI-27` | — | FR-016, FR-070 |
| CP-28 | `Framework` | `FileSystemAccessFileStore` | `FileStore` の実装。<br>**ファイルのハンドルを保持する** | 表 T-064 の `PI-28` | `FR-060` | FR-060 |
| CP-30 | `Framework` | `BrowserClipboard` | `Clipboard` の実装 | 表 T-064 の `PI-30` | `FR-033` | FR-033 |
| CP-31 | `Framework` | `CanvasRasterizer` | `Rasterizer` の実装 | 表 T-064 の `PI-31` | `FR-025` | FR-025 |
| CP-32 | `documentModel` | `Selection` | 選ばれている対象の集合と、選んだ順序。<br>文書に保存しない。<br>文書に無くなった対象を指さない（`FR-081` の結び） | 表 T-064 の `PI-32` | 表 T-023c の `SL-1` / `SL-7b` / `SL-8` / 表 T-023c の結び | FR-081 |
| CP-34 | `documentModel` | `Document` | **文書ルートの合成と、`DR-1` の不変条件**（ルートに 3 群だけを置く／群に属する値をルート直下へ直に置かない） | 表 T-064 の `PI-34` | 表 T-052 の `DR-1` | FR-024 |
| CP-35 | `layoutEngine` | `ScreenRegions` | **画面の各部の矩形**（各部の名は 表 T-103 が持つ）と、ポインターがどの領域にあるかの判定 | 表 T-064 の `PI-35` | `FR-051` | FR-051 |
| CP-36 | `documentModel` | `ScreenState` | **画面の値が運ぶ型と、`Esc` が次に消費する段の判定** —— 覚えた実績（`FR-107` の 表 T-270 の「押下の巡り」で 中断 → 未着手 のときに外した実績。<br>⛔ 文書に保存しない）と、`Dual Cursor` の追従側（表 T-029a の `DC-2`）の型、表 T-028 の `IN-4` の段の判定。<br>⭐ 画面の値の状態そのもの（構え、表 T-206 の `S-99e` / `S-99f` / `S-99g` / `S-144` ほか）は 表 T-280 が持ち、その型は `CP-39` にある | 表 T-064 の `PI-36` | `FR-053` / `FR-071` / `FR-107` / 表 T-023b | FR-016, FR-053, FR-071, FR-107 |
| CP-37 | `Adapter` | `ScreenRenderer` | `Schedule Canvas` の外側の UI パーツの記述を作る。<br>`ScreenSurface` を宣言する | 表 T-064 の `PI-37` | `FR-051` / `FR-006` / `FR-036` / `FR-053` / `FR-076` | FR-006, FR-036, FR-051, FR-053, FR-076 |
| CP-38 | `Framework` | `DomScreenSurface` | `ScreenSurface` の実装 | 表 T-064 の `PI-38` | — | FR-006, FR-036, FR-051, FR-053, FR-076 |
| CP-39 | `UseCase` | `AdvanceScreenSession` | 保存しない画面とセッションの流れを、出来事を受けて 1 段進め、次の状態と副作用の列を返す。<br>副作用を実行しない | 表 T-064 の `PI-39` | 5.6 の ADR-002 / 表 T-249 / 表 T-250 / 表 T-280 / 表 T-286 / 表 T-289 / 表 T-290 / 表 T-292 / 表 T-293 / 表 T-295 / 表 T-296 | NFR-010, FR-016, FR-018, FR-065, FR-076, FR-081, FR-091, FR-100, FR-102 |
| CP-40 | `Adapter` | `McpToolTranslator` | MCP の道具と `Agent API` のメンバのあいだで、呼び出しと答えを相互に写す。<br>取次のプロセスに載り、ページには載らない | 表 T-064 の `PI-40` | `FR-150` / 表 T-035 の `AG-12` / 表 T-107 | FR-064, FR-150 |
| CP-41 | `Framework` | `McpRelayServer` | MCP の客の呼び出しを、自分が配ったページへ運ぶ。<br>運ぶために持つ値（鍵・繋いだページ・待っている呼び出し・溜めた変更の通知）を保持する。<br>取次のプロセスに載り、ページには載らない | 表 T-064 の `PI-41` | `FR-150` / 表 T-035 の `AG-12` / `FR-401` | FR-064, FR-150, FR-401 |
| CP-42 | `UseCase` | `PlaceTask` | `UC-001` の UseCase。<br>押した点と離した点から、置くタスクの期間を決める | 表 T-064 の `PI-42` | `UC-001` / `FR-001` / `FR-103` | UC-001, FR-001, FR-103 |
| CP-43 | `UseCase` | `ArrangeTaskGroups` | `UC-002` の UseCase。<br>親の下に新しいタスクグループを立てる書き込みを作る | 表 T-064 の `PI-43` | `UC-002` / 表 T-328 | UC-002, FR-004 |
| CP-44 | `UseCase` | `EditTaskProperties` | `UC-003` の UseCase。<br>担当を消す前に、割当が解かれるタスクを問うかを決める | 表 T-064 の `PI-44` | `UC-003` / `FR-099` | UC-003, FR-099 |
| CP-45 | `UseCase` | `LinkTasks` | `UC-004` の UseCase。<br>先行タスクの辺からポインターまで、仮の依存の線を描く | 表 T-064 の `PI-45` | `UC-004` / `FR-009` | UC-004, FR-009 |
| CP-46 | `UseCase` | `RecordActuals` | `UC-005` の UseCase。<br>進捗ステータスマークを引いて離したとき、実績をどこから始めるかを決める | 表 T-064 の `PI-46` | `UC-005` / 表 T-245 の `GO-9` / 表 T-240 の `DM-2` | UC-005, FR-043, FR-103 |
| CP-47 | `UseCase` | `FindDelays` | `UC-006` の UseCase。<br>基準日の時点でタスクが遅れている稼働日数を答える | 表 T-064 の `PI-47` | `UC-006` / `FR-047` | UC-006, FR-047 |
| CP-48 | `UseCase` | `ShowRange` | `UC-007` の UseCase。<br>保存した表示の場所が、文書の中の場所をまだ指しているかを決める | 表 T-064 の `PI-48` | `UC-007` / 表 T-024a の `OP-10` | UC-007, FR-087 |
| CP-49 | `UseCase` | `AnnotateSchedule` | `UC-008` の UseCase。<br>コメントボックスの線先を、タスクグループの上の点に置く | 表 T-064 の `PI-49` | `UC-008` / 表 T-221 の `LF-15` | UC-008, FR-019 |
| CP-50 | `UseCase` | `ShowConfidentialSchedule` | `UC-009` の UseCase。<br>透かしが名を出す者と、透かし解除の答えが透かしを外すかを決める | 表 T-064 の `PI-50` | `UC-009` / `FR-020` | UC-009, FR-020 |
| CP-51 | `UseCase` | `ImportFromWbsMaster` | `UC-010` の UseCase。<br>使えない日付のために落とすタスクを選ぶ | 表 T-064 の `PI-51` | `UC-010` / `FR-023` | UC-010, FR-023, FR-341 |
| CP-52 | `UseCase` | `SaveDocument` | `UC-011` の UseCase。<br>保存する文書に、書いた時刻の刻印を押す | 表 T-064 の `PI-52` | `UC-011` / 表 T-058 の `AT-140` | UC-011, FR-101 |
| CP-53 | `UseCase` | `MergeSchedules` | `UC-014` の UseCase。<br>同じマスタの前回のインポートから消えたタスクの名を挙げる | 表 T-064 の `PI-53` | `UC-014` / 表 T-032 の `MG-11` | UC-014, FR-056 |
| CP-54 | `UseCase` | `OperateThroughAgentApi` | `UC-012` の UseCase。<br>書き込みの経路の拒否を、AI エージェントに返す理由と規則の行へ写す | 表 T-064 の `PI-54` | `UC-012` / 表 T-400 の `AV-4` | UC-012, FR-028, FR-064 |
| CP-55 | `UseCase` | `DiagnoseDelay` | `UC-015` の UseCase。<br>プロジェクトカレンダーで遅延診断を求める | 表 T-064 の `PI-55` | `UC-015` / `FR-130` | UC-015, FR-130 |
| CP-56 | `UseCase` | `ConsultAiOnSchedule` | `UC-013` の UseCase。<br>作成者の次の「元に戻す」が戻す段が、AI エージェントの適用した変更かを答える | 表 T-064 の `PI-56` | `UC-013` / `FR-031` / 表 T-107 の `AM-9` | UC-013, FR-031 |
| CP-57 | `UseCase` | `StepByTable` | ステートマシンの領域の遷移表を引いて、1 段を進める共有の手順と、全領域が共有する 1 段の形。<br>領域の意味を知らず、副作用を実行しない | 表 T-064 の `PI-57` | 5.6 の ADR-002 / 表 T-249 の `SF-2` 〜 `SF-4` ・ `SF-12` 〜 `SF-18` / 表 T-284 | NFR-010 |
| CP-58 | `UseCase` | `AdjustDisplay` | `UC-016` の UseCase。<br>色の欄の答えを、色を書く命令か透明にする命令へ変える | 表 T-064 の `PI-58` | `UC-016` / `FR-007` / `CV-5` | UC-016, FR-007 |
| CP-59 | `UseCase` | `ShareScheduleImage` | `UC-017` の UseCase。<br>エクスポートの絵を描くときの画面の値を、画面の言語・ヘルプの言語・テーマだけを残した空の値にする | 表 T-064 の `PI-59` | `UC-017` / `FR-080` | UC-017, FR-080 |
| CP-60 | `UseCase` | `OpenDocument` | `UC-018` の UseCase。<br>起動の雛形の文書の ID を新しい ID へ替え、ID を指す値を同じ新しい ID へそろえる | 表 T-064 の `PI-60` | `UC-018` / `FR-027` / `IMPS-2107` | UC-018, FR-023, FR-027 |
| CP-61 | `UseCase` | `DefineCalendar` | `UC-019` の UseCase。<br>タイムゾーンの下書きから、文書のタイムゾーンを替える命令を作る | 表 T-064 の `PI-61` | `UC-019` / `FR-156` | UC-019, FR-156 |
| CP-62 | `UseCase` | `ShiftWholeSchedule` | `UC-020` の UseCase。<br>書き込みの束が全体日程シフトかを答える | 表 T-064 の `PI-62` | `UC-020` / `FR-159` | UC-020, FR-159 |
| CP-63 | `UseCase` | `SearchTasks` | `UC-021` の UseCase。<br>飛ぶ先のタスクグループと祖先を展開し、表示を寄せる書き込みを、表 T-332 に従って作る | 表 T-064 の `PI-63` | `UC-021` / 表 T-332 / `FR-151` | UC-021, FR-151 |
| CP-64 | `UseCase` | `ImportScheduleFromImage` | `UC-022` の UseCase。<br>スケジュールの画像から `GRS JSON` を作らせるプロンプトの文と、添えるスキーマのファイルを組む。<br>GoodRelax Scheduler Command Line Interface と GoodRelax Scheduler Relay が AI に返す、同じプロンプトに前書きと終わりの手順を添えた指示も組む | 表 T-064 の `PI-64` | `UC-022` / `FR-068` / `FR-392` | UC-022, FR-068, FR-392 |
| CP-65 | `UseCase` | `WriteBackToWbsMaster` | `UC-023` の UseCase。<br>MSPDI へ書く値は、`DocumentCodec` が表 T-764 に従って決める（表 T-075 の `UF-273`・`UF-322`）。<br>CR-949 が、実績工数を省いた文書を見分ける規則を退けたので、`WriteBackToWbsMaster` は他のコンポーネントから呼ばれるメンバを持たない | 表 T-064 の `PI-65` | `UC-023` / `FR-057` | UC-023, FR-057 |
| CP-66 | `UseCase` | `FoldTaskGroups` | `UC-024` の UseCase。<br>`EditDocument` の表 T-328 の判定を、タスクグループの木を開け閉めする入口として名指す | 表 T-064 の `PI-66` | `UC-024` / 表 T-328 | UC-024, FR-004, FR-018 |

`CP-42`〜`CP-56` と `CP-58`〜`CP-66` は、Chapter 3.2 のユースケースと同じ名の UseCase である（規則 07 の R1c）。  
UseCase の名は見出しの括弧の名を写したものである。  
⭐ `CP-56`（`UC-013`）の結果は「受け入れた変更を文書に記録する」であり、会話から変更の理由は残さない。  
作成者は変更を、「元に戻す」（表 T-230 の `RD-1`）で確かめて戻す。  
⭐ スケジュールの画像から `GRS JSON` を作らせるプロンプト（`FR-068`）は、`ClipboardGateway`（`CP-24`）がクリップボードへ出す。  
プロンプトの設計（原稿の置き場・原稿に入れないもの・原稿の 1 行目・届く先）は Chapter 6 の `IMPS-1357`〜`IMPS-1360` が持ち、入力の画像と期待する出力の組の確かめは、8.1 の `UC-022` の手で確かめる場面が持つ。  
各コンポーネントの内側のユニットと、公開するインターフェースは Chapter 5.3 が宣言する。  
本表が定めるのはコンポーネントの境界だけである。  
⭐ 本表の `正` の欄は、そのコンポーネントの寸法と規則の根拠がどの表と要求に在るかを示す。  
要求を負うユニット（持ち主）は 表 T-075 の `負う要求` の欄が示す —— 2 つの欄は粒度が違うので、別のユニットを指して見えても食い違いではない。  
本表の `公開インターフェース` の欄は、そのコンポーネントの公開インターフェース（5.3）を持つ 表 T-064 の行を指す（`PI-n` は `CP-n` と同じコンポーネントである）。  
本表の `traces` の欄は、そのコンポーネントが満たす要求とユースケースの ID を持つ。  
インターフェースを実装するだけの `Framework` のコンポーネントは、そのインターフェースを宣言したコンポーネントと同じ要求を指す。

**規約のうち、意図して満たさないものが 2 つある。**

> **`R2.13`（CQS・SHOULD）** —— `ApplyDocumentChange` は文書を変え、かつ結果を値で返す。  
> `FR-028` が「受理したか否かを値で返すこと」を、`AG-9a` が拒否の値の中身を、それぞれ MUST で定めているためである。  
> 状態変更とその結果通知を分けると、2 回の呼び出しの間に別の書き込みが入り、`AG-3` の原子性が保てない。

> **`R2.5`（ISP・SHOULD）** —— `Agent API` は 34 のメンバを 1 つの面に載せ、用途別に分けない。  
> **`FR-028` が入口を 1 つと定めているためである。**  
> 呼ぶ側が複数の面を持つと「人間向け UI と同格」が崩れる。  
> 同条項が禁じているのは「使わないメソッドを実装させられること」であり、実装は 1 つなのでその害は生じない。

**図の原稿は `_source/components.json` である**（コンポーネント・辺・層の木）。  
`_source/build.py` が `.svg` と `docs/review/components/components.md` をエクスポートする。  
`.svg` と `.drawio` を手で直してはならない（MUST NOT） —— 次の生成で消える。  
図とその一覧を同じ原稿から起こすことで、両者の食い違いが起きないようにしている。

**箱はコンポーネントである。**  
層ごとに枠で囲み、内側の層ほど上に置いた。  
矢印はすべて上を向く。  
**本図の矢印は層と層の間だけを結ぶ。**  
コンポーネントどうしの辺は経路ごとの図（図 F-014 〜 図 F-017）が持つ。  
層をまたぐ矢印は、それを裏づけるコンポーネントどうしの辺が 1 本以上あるときにだけ描かれる（`build.py` が検算する）。

**コンポーネントどうしの辺を何とするかを 表 T-247 に示す。**  
図の原稿の辺は本表で数えた辺をすべて含むこと（MUST）。

**表 T-247 — コンポーネントの辺**

| 行 ID | 規則 |
| --- | --- |
| EG-1 | `src/` の層のフォルダ（`entity/document-model/` ・ `entity/layout-engine/` ・ `use-case/` ・ `adapter/` ・ `framework/`）の直下のフォルダを、1 つのコンポーネントのフォルダとして読むこと（MUST）。<br>その名は、フォルダ名に 表 T-006a の `W-11` を逆向きに当てたもの（kebab-case から PascalCase）とし、表 T-062 のコンポーネント名と一致すること（MUST） |
| EG-2 | コンポーネント A のフォルダの `.ts` が、`.` で始まる指定子で、別のコンポーネント B のフォルダの `.ts` または `.json` を読むとき、A から B への辺が 1 本あるとすること（MUST）。<br>`import … from` ・ `export … from` ・ `import '…'` のいずれも数える。<br>同じ A と B の組は、読む箇所がいくつあっても 1 本とする |
| EG-3 | 型だけを読む import（`import type` ・ `export type` ・ 波括弧の中がすべて `type` のもの）も辺に数えること（MUST） —— 型を読むだけでも、B の型が変われば A が変わるからである |
| EG-4 | 同じコンポーネントのフォルダの中で読むことと、`.` で始まらない指定子で読むことは、辺に数えない |
| EG-5 | 本表で数えた辺はすべて、`_source/components.json` の `edges` に、同じ `source` と `target` の組として在ること（MUST）。<br>`edges` に無い辺をコードに作ってはならない（MUST NOT） |
| EG-6 | `SingleHtmlShell`（`CP-25`）から出る辺も、他の辺と同じく `edges` に 1 本ずつ書くこと（MUST）。<br>結線であることを理由に省いてはならない（MUST NOT） —— 省くと、殻がいくつのコンポーネントを知っているかが図から読めなくなる |
| EG-7 | import を伴わずに実行時に呼び返す流れは、辺に数えない。<br>実装を宣言した側へ渡す流れは 表 T-065、確定を購読者へ配る流れは 表 T-067 の `WS-7`、フレームを起こす流れは 表 T-078 が持つ |
| EG-8 | 表 T-061 の規則は、本表で数えた辺のすべてに掛かること（MUST） —— `.json` を読む辺も含む |

**図 F-013 — コンポーネントと層**

traces: FR-028, FR-093, FR-150, NFR-013

[![コンポーネントと層](_assets/fig-components.svg)](_assets/fig-components.svg)

**図をクリックすると原寸で開く。**

人向けの画面と `Agent API` が同じ入口へ入り、確定して配るまでを 図 F-014 に示す。  
入口が 1 つであることは `FR-028` と 表 T-042 の `MS-1` が定める。

**図 F-014 — 書き込みの経路**

traces: FR-028, FR-031, FR-063, FR-064

[![図 F-014 — 書き込みの経路](_assets/view-write.svg)](_assets/view-write.svg)

**描画が書き込みの経路を通らないことを 図 F-015 に示す。**  
SVG を作るコンポーネントは `Adapter` にあるが、`UseCase` を通らずに `layoutEngine` を直接読む。

**図 F-015 — 読み取りの経路**

traces: FR-051, FR-080, FR-094

[![図 F-015 — 読み取りの経路](_assets/view-read.svg)](_assets/view-read.svg)

ファイル・保管庫・クリップボード・画像と、インポートの検証を 図 F-016 に示す。  
インポートの 3 経路が同じ検証を通ることは `FR-023` が要求する。

**図 F-016 — 出し入れの経路**

traces: FR-023, FR-021, FR-024, FR-025, FR-033, FR-060, FR-087

[![図 F-016 — 出し入れの経路](_assets/view-io.svg)](_assets/view-io.svg)

シェルが結線し、開く文書を決め、`Agent API` を公開するまでを 図 F-017 に示す。  
開く文書の順は 表 T-034 が持つ。

**図 F-017 — 起動の経路**

traces: FR-062, FR-065, FR-067, NFR-011

[![図 F-017 — 起動の経路](_assets/view-startup.svg)](_assets/view-startup.svg)

### 5.3 File Structure (ファイル構成)

**Type**: SECTION

**本節が宣言するのは公開インターフェースである** —— **コンポーネントの外から呼んでよい名前の全数**のことである。  
`R2.19` が各コンポーネントの公開面を本節に置くよう要求しており、その定義の正とする用語集がこのリポジトリに無いので、本節が定義を持つ。  
表 T-061 が規則を持つのと同じ事情である。

⚠️ **これを「面」と呼ばない。**  
表 T-006a の「面ごとの記法」・画面の面・前面と背面で 3 義あるためである。  
層をまたぐ 8 本だけは「層をまたぐインターフェース」と呼び分け（表 T-065）、裸の「インターフェース」を書かない。

構造の単位を 3 語で呼び分ける。  
全数と定義を 表 T-074 に示す。  
本節が定義を持つ事情は公開インターフェースと同じである。  
⚠️ 「部品」を使ってはならないことは 表 T-006b の `A-17` が定める。

**表 T-074 — 構造の単位**

| 行 ID | 語 | 定義 | 本設計での全数 |
| --- | --- | --- | --- |
| SU-1 | **コンポーネント** | **フォルダの外へ見せる公開エントリを 1 つ持つもの**（規則は本節が MUST で定める）。<br>⚠️ **公開メンバを持たないものもある** —— `CP-25` は Vite の入口であり、他から呼ばれるメンバを持たない（`PI-25`） | **62。<br>** 全数は 表 T-062、公開する名前は 表 T-064 |
| SU-2 | **モジュール** | **複数のユニットを束ねた、コンポーネントの一部。<br>** 外へは公開しない | ⭐ **0** |
| SU-3 | **ユニット** | **1 ファイル。<br>** 公開エントリもユニットである | **304。<br>** 全数は 表 T-075、割った理由は 表 T-063 |

**入れ子は コンポーネント ＞ モジュール ＞ ユニット である。**  
**モジュールは任意の中間段であり、無いときはコンポーネントが直にユニットを持つ。**

⚠️ **本設計にモジュールは 1 つも無い。**  
表 T-075 のとおり `SingleHtmlShell` が最も多くのユニットを持ち、`ScreenRenderer`・`DomScreenSurface`・`EditDocument` の順に多いが、**どれも平らに並べている。**  
束ねる必要が出たときに階層を足す —— **要らないうちは作らない**（`R2.9`）。

コンポーネントごとにフォルダを作り、コンポーネント名と語幹が同じ 1 ファイルだけを公開エントリとすること（MUST）。  
フォルダの外から、公開エントリ以外のファイルを読んではならない（MUST NOT） —— 読めてしまうと、`LR-2` を検査できない。  
記法は 表 T-006a の `W-11` である。

**`src/` の `.json` の置き場を 表 T-248 に示す。**

**表 T-248 — `.json` の置き場**

| 行 ID | 規則 |
| --- | --- |
| JF-1 | `src/` の `.json` はユニットではなく、表 T-075 に行を持たない。<br>置かれたフォルダのコンポーネントに属し、公開エントリにはならない（表 T-074 の `SU-1`）。<br>⇒ 他のコンポーネントのフォルダの `.json` を読んではならない（MUST NOT） —— 本節の MUST NOT がそのまま掛かる |
| JF-2 | `.json` は、その中身を 表 T-062 の責務の欄に持つコンポーネントのフォルダに置くこと（MUST） |
| JF-3 | 持ち主と同じ層か、それより外側の層のコンポーネントが中身を要するときは、持ち主の公開エントリが公開する名前（表 T-064）を介して読むこと（MUST） |
| JF-4 | 持ち主より内側の層のコンポーネントが中身を要するときは、その値を引数で受け取ること（MUST） —— 表 T-061 の `LR-1` と 表 T-060 の `LY-5` の帰結である |

どのコンポーネントもインスタンスを作らない。  
公開するのは型と関数だけである。  
表 T-060 の `LY-5` の帰結であり、**内側の 3 層には漏らせる可変状態がそもそも無い。**

ユニットは 表 T-276 の基準に従って割ること（MUST）。  
基準の筆頭は変更の理由である（`R2.2`）—— 純粋性（`R7.9`）はその次に来る基準であって、唯一の基準ではない。  
割った理由は 表 T-063 が行ごとに持つ。  
**ユニットの全数と、どのコンポーネントに属するかは 表 T-075 が持つ。**

**表 T-276 — ユニットを割る基準**

| 行 ID | 基準 | 規則 |
| --- | --- | --- |
| UD-1 | **変更の理由** | 1 つのユニットは、変更の理由を 1 つだけ負う（`R2.2`）。<br>「変更の理由」とは、そのユニットの中身を書き換えさせうる仕様の出どころ —— 要求 ID・表・裁定 —— である。<br>1 つのユニットの中に、互いに素な出どころから縛られる 2 つのまとまりが在るときは、別のユニットへ出す |
| UD-2 | **純粋性** | 純粋な側と非純粋な側が同じコンポーネントに在るときは、別のファイルへ出す（例外は `UD-6`）。<br>`R7.9` は SHOULD だが、表 T-060 の `LY-3` が層で同じことを求めるので、本設計では基準とする |
| UD-3 | **純粋性は割らない理由にならない** | 2 つのまとまりの純粋性が等しいことを、`UD-1` に当たるまとまりを割らない理由としない。<br>⚠️ 全部が純粋なユニットでも、変更の理由が 2 つあれば `UD-1` で割る |
| UD-4 | **割り方はコードの位置で裏づける** | 割ることを定める変更要求は、提案するユニットごとに、いま在るコードの `file:line` の範囲を書く。<br>範囲を書けない割り方は採らない。<br>⚠️ 概念だけで割ると、割るはずの処理が思っていたファイルに無いことがある |
| UD-5 | **迷いの試験** | 割ったあと「この欠陥はどのファイルか」に 1 つのファイルで答えられる。<br>2 つ以上のファイルが答になる割り方は `UD-1` を満たしていない |
| UD-6 | **内へ出せない純粋な関数** | `Framework` のファイルの純粋な関数が、ブラウザー・Node・殻の値（DOM の寸法と CSS の字・OS の名・バイト列・殻のフレームの値と比べの関数）を読み、内の層へ出すと内の層が外の言葉を読むとき（表 T-061 の `LR-1`）、関数は今のファイルに残す（BGQA102 の問 1 の a）。<br>`Framework` の中で別のファイルに割らない（表 T-060 の `LY-5`）。<br>残す関数は、表 T-075 の行に名と理由を書く |

**`UseCase` のコンポーネント名は動詞句であり**（`R2.1` の層別表）、そのコンポーネントが公開する操作はコンポーネント名を camelCase にしたものとする —— 同じ概念に 2 つの語を与えないためである。  
**記法が違うだけで、食い違いではない**（表 T-006a の `W-1` と `W-2`）。  
⚠️ **外側の状態を読むメンバだけは動詞＋目的語とする** —— 名詞にすると、遅さと失敗しうることが名前から消える。

**`main.ts` を作らない。**  
Vite の入口は `single-html-shell.ts` である —— 表 T-062 の `CP-25` が負う。  
テストコードの置き場は Chapter 7 が持つ。  
本節は `src/` だけを持つ。

ディレクトリ構成を次に示す。  
62 のフォルダは 表 T-062 の 62 コンポーネントと 1 対 1 である。

```text
src/
  entity/
    document-model/   document/ · schedule/ · document-settings/ · document-stamp/
                      edit-history/ · selection/ · screen-state/
    layout-engine/    schedule-layout/ · schedule-geometry/ · item-hit-area/
                      screen-regions/
  use-case/           apply-document-change/ · edit-document/ · import-document/
                      undo-edit/ · redo-edit/ · validate-imported-document/
                      choose-startup-document/ · notify-change-watchers/
                      advance-screen-session/ · step-by-table/ · place-task/
                      arrange-task-groups/
                      edit-task-properties/ · link-tasks/ · record-actuals/
                      find-delays/ · show-range/ · annotate-schedule/
                      show-confidential-schedule/ · import-from-wbs-master/
                      save-document/ · merge-schedules/
                      operate-through-agent-api/ · diagnose-delay/
                      consult-ai-on-schedule/ · adjust-display/
                      share-schedule-image/ · open-document/
                      define-calendar/ · shift-whole-schedule/
                      search-tasks/ · import-schedule-from-image/
                      write-back-to-wbs-master/ · fold-task-groups/
  adapter/            agent-api-endpoint/ · input-command-translator/ · svg-renderer/
                      document-codec/ · image-exporter/ · file-gateway/
                      clipboard-gateway/ · screen-renderer/ · mcp-tool-translator/
  framework/          single-html-shell/ · dom-svg-surface/ · dom-input-source/
                      file-system-access-file-store/ · browser-clipboard/
                      canvas-rasterizer/ · dom-screen-surface/ · mcp-relay-server/
```

ユニットを割った理由を 表 T-063 に、ユニットの全数を 表 T-075 に、62 コンポーネントの公開インターフェースを 表 T-064 に、層をまたぐ 8 本を 表 T-065 に示す。

**表 T-063 が持つのは、割った理由だけである。**  
⚠️ **層をまたぐインターフェースの 8 ファイルは本表に行を持たない** —— 割った理由が「宣言の置き場」の 1 つしか無く、その規則を 表 T-065 の後で本節が定めるからである。

**表 T-063 — ユニットを割った理由**

| 行 ID | コンポーネント | ユニット | 割った理由 |
| --- | --- | --- | --- |
| UT-1 | `ApplyDocumentChange` | `apply-document-change.ts` ／ `document-change-plan.ts` | **純粋性**（表 T-060 の `LY-3`） |
| UT-2 | `EditDocument` | `edit-document.ts` と、集約ごとの 10 ファイル ／ `deletion-confirmations.ts` ／ `whole-schedule-shift.ts` | **純粋性ではない** —— 表 T-075 のとおり 13 とも同じである。<br>そのうち 2 つは `UT-9` でさらに割った。<br>**集約ごとに変更の理由が別なので割った** —— タスクの規則が変わってもカレンダーの規則は変わらない<br>`deletion-confirmations.ts` は、削除が負う問い（表 T-050 と 表 T-234 の削除の行）が変わったときに書き直す —— 集約をまたいで数えるので、どの集約のファイルにも置かない。<br>`whole-schedule-shift.ts` は、全体日程シフトの移し方（`FR-159` の 表 T-379）が変わったときに書き直す —— `Task`・基準計画・`Project`・注記と設定の値（`S-77`・`S-518`・`S-519`）をまたいで 1 回で書くので、どの集約のファイルにも置かない |
| UT-3 | `NotifyChangeWatchers` | `notify-change-watchers.ts` ／ `change-notice.ts` | **純粋性**（`LY-3`）。<br>⚠️ 選び方の規則は 表 T-035 の `AG-6` にある。<br>値だけで決まる |
| UT-4 | `AgentApiEndpoint` | `agent-api-endpoint.ts` ／ `agent-api-members.ts` ／ `relayed-call.ts` ／ `agent-api-answers.ts` ／ `selection-answer.ts` ／ `search-answer.ts` ／ `task-rows-answer.ts` ／ `planned-batch.ts` | **一部は純粋性** —— 表 T-075 のとおり、`agent-api-answers.ts` と、中の選択と検索の行を答えの形に写す 2 つ（`selection-answer.ts`・`search-answer.ts`）と、タスクの読み取りと点検の答えを組む `task-rows-answer.ts` は `pure`、命令の束を展開する `planned-batch.ts` は `semi-pure-mutable` で、残りの 3 つは `non-pure` である。<br>設置は `FR-065`（既定で公開しない）が、34 メンバは 表 T-107 が、取次が運んだ呼び出しの受け方は 表 T-035 の `AG-12` が縛るので、変更の理由が別である。<br>`agent-api-answers.ts` は答えと断りの形（表 T-400）を負う —— 結線の `agent-api-members.ts` から純粋な側を出した（表 T-276 の `UD-2`、CR-921）。<br>答えの形が変わっても、メンバをどの手へ結ぶかは変わらない。<br>写す 2 つは、画面が使う中の型の名を変えずに `Agent API` の答えの名（表 T-400 の `AV-39`〜`AV-41`）へ写すために割った。<br>`planned-batch.ts` は、`applyCommands` がページで展開する命令（`zoomToFit` と縦ズーム）と、展開した命令ごとの送った命令の位置（`AV-22`）を持つために割った（CR-919） |
| UT-5 | `DocumentCodec` | `document-codec.ts` ／ `json-codec.ts` ／ `mspdi-codec.ts` ／ `embedded-html-codec.ts` ／ `saved-file-encoding.ts` ／ `opened-file-decoding.ts` | **一部は純粋性** —— `GRS HTML` だけが `AppShellSource` を呼ぶ。<br>**残りは形式ごとに正が別だからである** —— `GRS JSON` は `FR-024`、`MSPDI` は交換相手のスキーマ、`GRS HTML` は `FR-067`<br>`saved-file-encoding.ts` は保存とエクスポートの形ごとの書く字を、`opened-file-decoding.ts` は開いたファイルの字を文書へ解くことを負う（CR-921 でシェルから移した） —— どちらも 3 つの形式をまたいで 1 か所で決めるので、形式ごとのユニットに置かない |
| UT-6 | `SingleHtmlShell` | `single-html-shell.ts` ／ `frame-loop.ts` ／ `session-effects.ts` ／ `pointer-shape.ts` ／ `held-press-preview.ts` ／ `browser-stored-values.ts` ／ `interaction-record.ts` ／ `view-place.ts` ／ `frame-clock-wakes.ts` ／ `field-entry.ts` ／ `document-file-flow.ts` ／ `watermark-unlock.ts` ／ `task-group-band-ceiling-cache.ts` ／ `copy-and-paste.ts` ／ `agent-api-relay-link.ts` ／ `parent-task-hold.ts` ／ `shown-tasks-hold.ts` ／ `beneath-picture-hold.ts` ／ `delay-diagnosis-report-window.ts` ／ `resource-list-window.ts` ／ `clock-readers.ts` ／ `outcome-notifications-and-questions.ts` ／ `tool-windows-hold.ts` ／ `search-hit-jump.ts` ／ `task-group-grab-scroll.ts` ／ `drawn-picture-hold.ts` ／ `command-palette-place.ts` ／ `pointer-press-hold.ts` ／ `delay-diagnosis-hold.ts` ／ `under-pointer-hold.ts` ／ `input-reception.ts` ／ `input-context-collection.ts` ／ `action-carry-out.ts` ／ `shell-answers-on-entry-release.ts` ／ `document-write-gate.ts` ／ `frame-run.ts` ／ `export-scene.ts` ／ `document-open-flow.ts` | **純粋性ではない** —— 表 T-075 のとおり `held-press-preview.ts` と `clock-readers.ts` は `semi-pure-mutable` で、ほかは `non-pure` である。<br>起動は `FR-067` と `FR-065` が、フレームの走行は 表 T-060 の `LY-5` と 5.6 の ADR-001 が縛るので、変更の理由が別である。<br>`session-effects.ts` は、副作用の名の全数（表 T-280 ・ 表 T-286 ・ 表 T-289 ・ 表 T-290 ・ 表 T-292 ・ 表 T-293 の状態遷移表の升）と、返った順に 1 つずつ実行すること（表 T-249 の `SF-6`）を負い、フレームの回し方とは変更の理由が互いに素である（表 T-276 の `UD-1`）—— 「副作用が 2 度実行された」「種類の漏れが型検査を通った」「どの手に渡したか」は本ファイル、「書き込みの中身が違う」は手を持つ兄弟（`document-write-gate.ts` ほか）の行である（`UD-5`）。<br>`frame-loop.ts` の周期から、変更の理由が別の塊を兄弟へ出した（`UD-1`）—— ブラウザーに残す値は 表 T-206 の `S-99`〜`S-99c` の鍵と読めないときの扱いが、ポインターの形は 表 T-269 と 表 T-266 の欄が、表示の場所は `OP-10` と `FR-055` が、透かしの解除は `FR-020` と `S-99c`・`S-101` が、縦軸のズームの天井の使い回しは 表 T-071a の `CE-4` が、掴んで動かす間の先の描画は 表 T-023d が、操作の記録は `FR-102` と 表 T-295 が、時間でフレームを起こす待ちは 表 T-078 の `FT-4` が、名前付けと入力欄は 表 T-292 が、文書のファイルの流れは 表 T-290 と 表 T-024・表 T-024a が、コピーと貼り付けは `FR-033` が、取次へ繋ぐ口は 表 T-035 の `AG-12` が、親タスクと子タスクの見せ方と混ざった選択の 2 択は `FR-135` と 表 T-351 が、日程抽出のチェックは 表 T-353 と `SJ-0` が、下の絵の使い回しは 表 T-071a の `CE-5` が、遅延診断レポートの窓の入口は `01-04-requirements.md` の 表 T-346 が、担当リストのウィンドウの入口は同書の 表 T-370 が、入力の受け取りは 表 T-078 の `FT-1` と 表 T-283 が、入力の文脈は `PI-18` の `InputContext` が、動作は 表 T-036 が、シェルが答える入口は 表 T-109 が、書き込みの門は `WS-2`・`WS-6`・`WS-7` と 表 T-230 が、フレームの走行は 表 T-078 の契機と `BO-1` と 表 T-068 が、エクスポートの絵は `FR-080`・`EP-11`・`EP-12` が、ウィンドウの状態は 表 T-335 が、検索の飛びは 表 T-332 が、告げる理由と問いは 表 T-233 が、セッションの問い合わせは `PI-39` が、遅延診断の保持は `FR-130` と `S-445` が、押しは `CS-2` と 表 T-289 が、パレットの置き場は `FR-053` が、ポインターの下は `EZ-2` と `IN-3` と 表 T-023d が、描いた絵の使い回しは 表 T-071a の `CE-1` が、掴んだタスクグループの端のスクロールは `HF-15` が、宿主の時計の読みは `FT-4` 以外の時刻の読み（`WT-9`・`DV-12` ほか）が変わったときに書き直す。<br>兄弟が共有する型と手の束は `frame-loop.ts` に置き、値の語彙はそれを持つ兄弟に置く。<br>`frame-loop.ts` は外で import する側のために兄弟の名を出し直し、兄弟は `frame-loop.ts` から型だけを import する。<br>兄弟は閉包の値を、`frame-loop.ts` が 1 度だけ作る手の束（`FrameLoopHands` ・ `FrameLoopParts`）から読む —— 状態を覚える兄弟は自分の値だけを持つ小さな作り手であり、ほかは手の束を引数で受ける関数である。<br> ⚠️ **割らないと 1 つのユニットが複数の事柄を負い、`R2.2` に反する** —— 5.2 の分割基準が、ユニットの側でも同じことを言う<br>`document-open-flow.ts` は文書のファイルを開く流れ（表 T-290）を負い、保存とエクスポートの流れとは変更の理由が別なので、`document-file-flow.ts` から出した（CR-921）。<br>⭐ CR-921 で、シェルが持っていた画面と業務の決まりを内側へ移した —— 日程抽出（`UF-284`）・告げる理由（`UF-288`）・セッションの問い合わせ（`UF-292`）は `AdvanceScreenSession` へ、遅延診断の保持（`UF-287`）は `DiagnoseDelay` へ、ウィンドウの置き場（`UF-285`）と描く通知の形（`UF-67`）は `ScreenRenderer` へ、表示の場所（`UF-286`）は `InputCommandTranslator` へ、開いたファイルを解くこと（`UF-293`）と書く字（`UF-289`）は `DocumentCodec` へ移した。<br>⚠️ シェルの兄弟には、ブラウザーと殻の値を読む純粋な関数が残る —— `UD-6` で今のファイルに残し、表 T-075 の行に名と理由を書く（BGQA102） |
| UT-7 | `ScreenRenderer` | `screen-renderer.ts` と、UI パーツごとのファイル（全数は 表 T-075） ／ `task-fields.ts` ／ `dependency-fields.ts` ／ `document-settings-fields.ts` ／ `time-zone-fields.ts` ／ `read-only-settings-fields.ts` ／ `color-fields.ts` ／ `delay-fix-tables.ts` ／ `tool-window-arrangement.ts` | **純粋性ではない** —— 表 T-075 のとおりどれも同じである。<br>**UI パーツごとに縛る要求が別なので割った**（`UT-2` と同じ形である）—— ヘルプの規則が変わってもプロパティパネルの規則は変わらない。<br>検索ウィンドウは、中身（`search-window.ts`）と、列のフィルターと並べ替え（`search-table-filters.ts`）の 2 つに割った —— 列のフィルターの規則（`FR-151` の 表 T-330 の `SV-7`・`SV-8`）が変わっても、パネルの中身の組み立ては変わらない<br>`Properties Panel` は、欄の群（タスク・依存・文書の設定・タイムゾーン・読むだけ・色）ごとに縛る表と要求が別なので、`properties-panel.ts` から 6 つに割った —— 表 T-016 のタスクの行が変わっても、表 T-376 のタイムゾーンの欄は変わらない。<br>`delay-fix-tables.ts` は修正案と修正の記録の表（`FR-155`、表 T-374）を負い、診断の表（表 T-347）とは変更の理由が別である。<br>どちらも手書きの上限 1,000 行（JDG-695）を超えないようにした（CR-921）。<br>`tool-window-arrangement.ts` は 表 T-335 のウィンドウの置き場を負う（CR-921 でシェルから移した） —— ウィンドウの状態の型を本コンポーネントが持つので、`AdvanceScreenSession` ではなく本コンポーネントに置いた |
| UT-8 | `SvgRenderer` | `svg-renderer.ts` と、描く物ごとのファイル（全数は 表 T-075） ／ `progress-mark-figures.ts` | **純粋性ではない** —— 表 T-075 のとおりどれも同じである。<br>**描く物ごとに縛る要求が別なので割った**（表 T-276 の `UD-1`）—— 格子の規則（`FR-089`）が変わってもタスクの図の規則（`FR-013`・`FR-075`）は変わらない。<br>依存線をタスクの図と同じユニットに置くのは、両者が同じ変更で動いてきたからである。<br>左端に寄せたラベル（`UF-248`）は、表 T-444 の `IMPS-2034` 〜 `IMPS-2043` が縛り、見えている範囲で変わるので、割り付けから組むタスクの図とは変更の理由が別である —— タスクの図のユニットが手書きの上限 1,000 行（JDG-695）を超えないよう、別のユニットにした。<br>下の絵の断片（`UF-254`）は、`IMPS-2053`・`IMPS-2054` が縛り、表示位置と組む範囲で変わるので、層を重ねて 1 つの絵にする `svg-renderer.ts` とは変更の理由が別である —— `svg-renderer.ts` が手書きの上限 1,000 行（JDG-695）を超えないよう、別のユニットにした<br>進捗ステータスマークと再開マークの図は、印の決まりが変わったときに書き直し、割り付けから組むタスクの図とは変更の理由が別である —— `schedule-task-figures.ts` が手書きの上限 1,000 行（JDG-695）を超えないよう、別のユニットにした（CR-921） |
| UT-9 | `EditDocument` | `edit-task.ts` と要求ごとの 6 ファイル ／ `edit-task-group.ts` と要求ごとの 4 ファイル | 表 T-075 の 12 ユニットはすべて `pure` である。<br>設計者は、同じ集約の中でも変更の理由が異なる要求ごとにユニットを分けた（表 T-276 の `UD-1`）。<br>予実期間比の式（`FR-012`）の変更は、予定と実績の置き方（`FR-011`・`FR-103`）に影響しない。<br>設計者は、変更の理由が共通する `FR-011` と `FR-103` を 1 つのユニットに置いた。<br>`FR-085` の分岐が `FR-058` の規則を含むため、設計者は `FR-058` と `FR-085` を 1 つのユニットに置いた。 |
| UT-10 | `InputCommandTranslator` | `input-command-translator.ts` と、入力の種類と答える表ごとのファイル（全数は 表 T-075） ／ `icon-entry-commands.ts` ／ `pointer-commands.ts` ／ `scroll-anchors.ts` ／ `annotation-grab.ts` ／ `view-place-choice.ts` | **純粋性ではない** —— 表 T-075 のとおりどれも同じである。<br>**入力の種類ごとに、答える表が別なので割った**（表 T-276 の `UD-1`）—— 打鍵の割当（表 T-036）が変わってもホイールの割当（表 T-023 の `MK-1` 〜 `MK-5`）は変わらず、プロパティパネルの入力の型（表 T-016）が変わってもタスクグループの掴み（表 T-051 の `HF-15`）は変わらない。<br>どれも `pure` であることは、割らない理由にならない（`UD-3`）。<br>兄弟が共有する語彙と補助、入口の振り分け（表 T-023a・表 T-109）は公開エントリに置いた<br>入口の答え（表 T-109）・ポインターの割当（表 T-023）・錨とスクロールの位置（`OP-10a`）・注記の掴みは、答える表が別なので、公開エントリと `item-grab.ts` から出した —— 入口の振り分けは公開エントリに残る。<br>公開エントリと `item-grab.ts` が手書きの上限 1,000 行（JDG-695）を超えないようにした（CR-921） |
| UT-11 | `AdvanceScreenSession` | `advance-screen-session.ts` ／ 領域ごとのファイル（いまは `screen-values.ts` ／ `notification-values.ts` ／ `gesture-values.ts` ／ `file-flow-values.ts` ／ `field-entry-values.ts` ／ `selection-values.ts` ／ `interaction-record-values.ts` ／ `agent-api-values.ts`） ／ 画面の値の段を分けたファイル（いまは `screen-windows.ts` ／ `screen-surfaces.ts` ／ `screen-drafts.ts` ／ `screen-arming-and-cursors.ts` ／ `screen-display.ts`） ／ 画面の値の下書きの規則（いまは `calendar-draft.ts`） ／ 文字を照らす面の段（いまは `text-entry-surfaces.ts`） ／ `schedule-filter.ts` ／ `outcome-notification-reasons.ts` ／ `session-readings.ts` | **変更の理由が 4 つある**（表 T-276 の `UD-1`）—— 公開エントリは領域の合成と、ほかの領域や文書の値を出来事へ詰めることを負い（表 T-249 の `SF-8`）、領域ごとのファイルはその領域の出来事とステートマシンの表を負う（画面の値は 表 T-280、通知は 表 T-286、身振りは 表 T-289、ファイル操作と問いは 表 T-290、名前付けと入力欄は 表 T-292、選択は 表 T-293、操作の記録は 表 T-295、`Agent API` は 表 T-296）。<br>下書きの規則のファイルは、画面の値が運ぶ下書きの組み方・直し方・断りを負う（休日設定は `01-04-requirements.md` の 表 T-344）。<br>文字を照らす面の段のファイルは、画面の値のうち、人が打った文字をシェルに照らさせる 2 つの面（`U-60`・`U-69`）の段を負う —— 変更の理由は画面の値のファイルと同じであり、`screen-values.ts` が手書きの上限 1,000 行（JDG-695）を超えないよう外へ出した（CR-882）。<br>画面の値の段を分けたファイルは、画面の値のファイルと変更の理由が同じであり、遷移を表で引いた後も手で書く 3 つの表（表 T-249 の `SF-12`）を、ステートマシンの組ごとに置く（CR-928）。<br>**純粋性ではない** —— 表 T-075 のとおりどのファイルも `pure` である（`UD-3`）。<br>領域が増えるたびに領域のファイルが 1 つ増える（`UT-2` ・ `UT-7` と同じ形）—— 画面の値の遷移が変わっても 1 段の形は変わらない<br>**4 つ目の変更の理由** —— CR-921 でシェルから移した画面の決まり（日程抽出・告げる理由・セッションの問い合わせ）は、状態遷移表ではなく 1 つずつ別の表と要求（表 T-353・表 T-233・`PI-39`）が縛るので、領域のファイルとは別に 1 つずつ置いた |
| UT-12 | `DomScreenSurface` | `dom-screen-surface.ts` と、描く UI パーツごとのファイルと、欄の編集の 1 ファイルと、色の欄の 1 ファイルと、表のウィンドウの中の 3 ファイル（全数は 表 T-075） ／ `shared-styles-drawing.ts` ／ `transient-cues-drawing.ts` ／ `table-window-grid-drawing.ts` ／ `table-window-reading.ts` ／ `assignee-choice-drawing.ts` ／ `two-line-choice-drawing.ts` | **純粋性ではない** —— 表 T-075 のとおりどれも同じである（表 T-060 の `LY-5` は `Framework` に `semi-pure-mutable` と `non-pure` しか与えない）。<br>**UI パーツごとに縛る要求が別なので割った**（表 T-276 の `UD-1`、`UT-7` と同じ形である）—— 通知の作法（表 T-037）が変わってもプロパティパネルの入力の型（表 T-016）は変わらない。<br>欄の編集は UI パーツではなく、表 T-028 の `IN-4`・`IN-5a`・`IN-6` が縛るので別のユニットにした。<br>色の欄とテーマ色の欄は、表 T-017b の `CV-9` と `FR-041` の `IMPS-155`〜`IMPS-167` が縛り、表 T-016 の入力の型が縛るほかの欄とは変更の理由が別なので、UI パーツの中を割って別のユニット（`UF-247`）にした。<br>表のウィンドウの描く行（`UF-253`）・列のフィルター（`UF-250`）・修正案の欄（`UF-251`）も、同じ理由で `UF-182` の中を割った —— 描く行は `IMPS-2059`・`IMPS-2061`・`IMPS-2064` が、列のフィルターは 表 T-330 の `SV-7` が、修正案の欄は 表 T-374 の `FM-1`・`FM-8` が縛る。<br>兄弟が共有する語彙のうち UI パーツの名と層の重ね方は公開エントリに、色と入口の寸法と見た目は `shared-styles-drawing.ts` に置いた<br>見た目の語彙と一時の印を公開エントリから、表の枠と行と、描いた表から読むことを `search-window-drawing.ts` から、担当の欄の一覧と 2 行の選びを `properties-panel-drawing.ts` から出した —— 縛る要求が別であり、どのファイルも手書きの上限 1,000 行（JDG-695）を超えないようにした（CR-921） |
| UT-13 | `Schedule` | `schedule.ts` ／ `schedule-entities.ts` ／ `progress-status.ts` ／ `calendar-day.ts` ／ `working-calendar.ts` ／ `task-delay.ts` ／ `stored-color.ts` ／ `schedule-invariants.ts` ／ `task-group-names.ts` ／ `schedule-search.ts` ／ `delay-diagnosis.ts` ／ `delay-diagnosis-report-table.ts` ／ `delay-fixes.ts` ／ `delay-fix-methods.ts` ／ `time-zone.ts` ／ `progress-validity-checks.ts` ／ `bottleneck-detection.ts` ／ `implied-parent-derivation.ts` ／ `slope-length.ts` ／ `task-problems.ts` | **純粋性ではない** —— 表 T-075 のとおりどれも `pure` である（`UD-3`）。<br>**変更の理由が別なので割った**（表 T-276 の `UD-1`）—— エンティティの型と列と既定のカレンダーは `erd.json` と 表 T-209 が変わったときに `npm run gen` が書き直し、進捗ステータスの判別は 表 T-019a が、スロープの長さの数え方は 表 T-012a の `FD-6` が、暦の日付の算術は 表 T-033 の `EX-` の行と 表 T-029a の `DC-` の行が、稼働日の数えは `FR-054` と 表 T-214 が、遅れの判別は 表 T-021b が、色の保存の綴りは 表 T-017b が、文書の不変条件は 表 T-220 が、タスクグループ名の導きは `AT-53`・`AT-54` の規則が、検索の当たりは `FR-151` の 表 T-330 の `SV-4` と 表 T-331 が、遅延診断の判じ方は 表 T-310 〜 T-319 が、遅延診断レポートの表とエクスポートの文字列は `01-04-requirements.md` の 表 T-347 と 表 T-346 の `RW-6` が、修正方法を当てた結果は 表 T-373 の修正方法が、修正案の行と修正の記録は 表 T-317 の `DX-11` ・ `DX-12` が、タイムゾーンの時計は 表 T-376 が変わったときに人が書き直す。<br>生成の区画を公開エントリではなく兄弟に置いたのは、`working-calendar.ts` がモジュールの頂上で既定のカレンダーを読むからである —— 区画が公開エントリにあると、兄弟が公開エントリから import し、公開エントリが兄弟を出し直す輪ができ、モジュールを読む順によっては読む時に定数がまだ無い。<br>`taskByUid` と、兄弟の名の出し直しは公開エントリに置いた<br>遅延診断の判じ方は、進捗妥当性検査（表 T-310 〜 T-312）・ボトルネック検出（表 T-313 ・ 表 T-314 ・ 表 T-316）・明記されていない親（表 T-318）で表が別なので、`delay-diagnosis.ts` から 3 つに出した —— `delay-diagnosis.ts` は事実の索引とレポートの組み立てを負う（CR-921） |
| UT-14 | `ScheduleLayout` | `schedule-layout.ts` ／ `time-axis.ts` ／ `label-width.ts` ／ `assignee-label.ts` ／ `percent-label.ts` ／ `name-label.ts` ／ `shape-cross-sections.ts` ／ `placed-task-groups.ts` ／ `group-level-of-detail.ts` ／ `label-placement.ts` ／ `pinned-band.ts` ／ `task-group-scroll.ts` ／ `fit-zoom.ts` ／ `task-slope.ts` | 表 T-075 の 14 ユニットはすべて `pure` である（`UD-3`）。<br>設計者は、`layoutFromSchedule` の各段（表 T-068 の `LC-1`〜`LC-9`）で変更の根拠が異なるため、ユニットを分けた（表 T-276 の `UD-1`）。<br>`FR-017` と表 T-252 は時間軸を、`FR-093` はラベル幅の概算を、`FR-059` は担当ラベルを、`FR-090` と `OC-2` は予実期間比ラベルを定める。<br>表 T-012a の `FD-4`〜`FD-6b` はスロープの描画幅を、`FR-002` と `ND-1`〜`ND-5` は名称ラベルの文字を、表 T-271 と `FR-077` は形の縦の断面を定める。<br>`LC-1` と `HR-2` は描画するタスクグループを、`FR-018` と表 T-005a の `L-3` は描画する深さを、`FR-109` と表 T-272・表 T-273 はラベルの位置を定める。<br>`FR-098` と `LF-14` はピン止めの帯を、`OP-10a` は縦の表示位置からの移動量を、`FR-055` は全体表示を定める。<br>公開エントリは、タスクグループごとに段の割当（`FR-003`・表 T-014）、占有幅の合算（`LC-7`）、帯高の計算（`LC-9`）を繰り返す。<br>設計者は、ループから呼ぶ関数だけを別のユニットに置いた。<br>公開エントリは、各ユニットが共有する形の種類、置き場の型、生成の定数を持ち、各ユニットの名前を再公開する。 |
| UT-15 | `ScheduleGeometry` | `schedule-geometry.ts` ／ `task-figures.ts` ／ `highlight-box.ts` ／ `dependency-route.ts` ／ `plan-actual-guides.ts` ／ `progress-line.ts` ／ `comment-box.ts` ／ `dual-cursor.ts` ／ `parent-task-arrows.ts` | **純粋性ではない** —— 表 T-075 のとおり 9 つとも `pure` である（`UD-3`）。<br>**描くものごとに正が別なので割った**（表 T-276 の `UD-1`）—— タスクの図は `FR-043` と 表 T-012・表 T-021・表 T-240 が、ハイライトボックスの箱は `FR-019` と `CM-52` が、依存線の経路と矢じりは `FR-009` と 表 T-222 が、予実の補助線は `FR-084` と 表 T-020a が、イナズマ線は `FR-014` と 表 T-022 が、コメントボックスは `FR-097` と `S-182` が、`Dual Cursor` は `FR-082` と `CU-2` が、親タスクと子タスクの矢印は `FR-135` と 表 T-351 が変わったときに書き直す。<br>ハイライトボックスはタスクの図と共に変わってきたが、共に変えた変更はどれも多くのファイルに一斉に触れた手直しだったので、名が体を表すように別のユニットにした —— 割ったあと、どちらかに触れる次の 2 件の変更のうち 1 件でも `task-figures.ts` と `highlight-box.ts` の両方に触れたら、1 つに戻す。<br>頂点を 1 度に組み立てる通り道（`LC-10`・`LC-11`）と、兄弟が共有する語彙（頂点の型・1 回の入力 `GeometryInputs`・`point`）と、兄弟の名の出し直しは公開エントリに置いた |
| UT-16 | `ItemHitArea` | `item-hit-area.ts` ／ `task-grab-regions.ts` ／ `dependency-end.ts` ／ `marquee.ts` ／ `drawn-selection.ts` ／ `pulled-label-hit.ts` | **純粋性ではない** —— 表 T-075 のとおり 6 つとも `pure` である（`UD-3`）。<br>**答える問いごとに正が別なので割った**（表 T-276 の `UD-1`）—— ポインターの下で応える対象と順は `FR-104` と 表 T-023d・表 T-267・表 T-268 が、`Task` の掴み代の幾何は 表 T-266 と `NFR-002` の 表 T-743 の `IMPS-2078` が、依存線の端は `FR-009` と `PTD-3` が、範囲選択で囲まれた対象は `SL-3` が、描いているタスクへ選択を絞ることは `FR-049` と 表 T-023c が、左端に寄せたラベルの当たりは `FR-109` の 表 T-444 の `IMPS-2072` が変わったときに書き直す。<br>描いた形を掴みの側から読み直す通り道（`shapeOf`）は `Task` の掴み代と一緒に `task-grab-regions.ts` に置き、兄弟が共有する語彙（対象と当たりの型・図形の算）と、兄弟の名の出し直しは公開エントリに置いた |
| UT-17 | `DocumentCodec` | `json-codec.ts` ／ `grs-json-schema.ts` ／ `grs-json-file-shape.ts` ／ `grs-json-task-group-tree.ts` ／ `grs-json-task-group-display-settings.ts` ／ `grs-json-delay-diagnosis-settings.ts` ／ `mspdi-codec.ts` ／ `mspdi-xml.ts` ／ `mspdi-child-placement.ts` ／ `read-omissions.ts` ／ `mspdi-slope-frames.ts` ／ `mspdi-imported-task-groups.ts` ／ `mspdi-tasks.ts` ／ `mspdi-calendars.ts` ／ `mspdi-progress-reading.ts` ／ `mspdi-progress-writing.ts` | **純粋性ではない** —— 表 T-075 のとおり、割ったユニットはどれも `pure` である（`UD-3`）。<br>**1 つの形式の中でも、変更の理由が別なので割った**（表 T-276 の `UD-1`）—— `UT-5` で形式ごとに割ったユニットを、さらに割った。<br>`GRS JSON` の文字列と文書の変換（形式のバージョンの判じ・古いバージョンの補い）は `FR-024` と `FR-073` が、値をスキーマに照らす歩きと節の表は 表 T-220 の前文のスキーマ（`grs-document.schema.json`）が変わったときに書き直す。<br>`GRS JSON` のファイルの形と `GRS` の中の文書の形の間の変換は、木が `IMPS-2435`、行の見え方が `IMPS-2436`、遅延診断の設定が `IMPS-2439` が変わったときに、それぞれ書き直す。<br>`MSPDI` の要素の木と文書の写しは `FR-021`・`FR-057` と交換相手のスキーマの列が、XML の文字列と要素の木の変換は XML の構文と `FR-023` の拒みと `CN-5` の書き方が、エクスポートする要素の子の並びは交換相手のスキーマの子の順（`EX-10`、`mspdi-child-order.json`）が、スロープの長さを写す拡張領域の枠は `EX-6`・`EX-8` と枠の名簿（`mspdi-custom-fields.json`）が、インポートしたタスクから作るタスクグループと所属は `FR-058` と `AT-51` が変わったときに書き直す。<br>生成の区画は、それを歩く関数と同じユニットに刷る —— `json-codec.ts` は生成の定数を直に読まず、スキーマの根を閉じ込めた関数を兄弟に問う。<br>外れの型は作り手と同じユニットに置き、`json-codec.ts` と `mspdi-codec.ts` が出し直す。<br>`MSPDI` の兄弟が共有する要素の木の語彙（要素の道・葉の読み書き・告知）は公開エントリに置いた<br>`MSPDI` のタスクの写し（`FR-011`・`EX-11`・`EX-12`）と暦の写しは、要素の木の読み書きの段とは変更の理由が別なので、`mspdi-codec.ts` から出した —— `mspdi-codec.ts` が手書きの上限 1,000 行（JDG-695）を超えないようにした（CR-921） |
| UT-18 | `ImportDocument` | `import-document.ts` ／ `import-report.ts` ／ `merged-objects.ts` | **純粋性ではない** —— 表 T-075 のとおり 2 つとも `pure` である（`UD-3`）。<br>**合流の段と、その報告の組み立てで変更の理由が別なので割った**（表 T-276 の `UD-1`）—— 物ごとの合わせ方（`FR-087`）が変わっても、報告の数の数え方は変わらない。<br>`import-document.ts` は手書きの上限 1,000 行を超えて据え置かれており、中で割れば行が増えるので、外へ出した<br>物ごとの合わせ方（`FR-087`）は、取り込み・置き換え・対応づけの問いとは変更の理由が別なので、`import-document.ts` から出した —— 据え置きは CR-921 で終わる |
| UT-19 | `McpRelayServer` | `mcp-relay-server.ts` ／ `default-browser.ts` ／ `web-socket-link.ts` ／ `save-folder-permission.ts` ／ `saved-file.ts` | **純粋性ではない** —— 表 T-075 のとおり 5 つとも `non-pure` である。<br>**MCP と WebSocket で呼び出しを運ぶことと、OS の道具を起動して既定のブラウザーにページを開かせることで変更の理由が別なので割った**（CR-880） —— OS ごとの起動の道具が変わっても、運び方は変わらない。<br>`mcp-relay-server.ts` は手書きの上限 1,000 行を超えて据え置かれており、中に足せば行が増えるので、外へ出した。<br>`web-socket-link.ts` は、RFC 6455 の WebSocket の 1 本の繋がりを負う —— フレームを読み書きし、ping を打ち、ping の後に相手から何か届いたかを数え、閉じる。<br>**WebSocket の決まりと取次の決まりで変更の理由が別なので割った**（CR-916） —— `mcp-relay-server.ts` が CR-916 のページの生存の点検で上限の据え置き（1,046 行）をさらに超えるので、ページも鍵も知らない WebSocket の扱いを外へ出した。<br>`save-folder-permission.ts` は、保存のフォルダの許し（`FR-401`）を負う。<br>**許しの決まりと呼び出しを運ぶ決まりで変更の理由が別なので割った**（CR-959） —— 人への聞き方や覚え方が変わっても、呼び出しの運び方は変わらない。<br>`saved-file.ts` は、`AG-12` の ⑨ の保存（名の確かめ・ファイルを置く所・控え・書くこと）を負う。<br>**ファイルの書き方の決まりと呼び出しを運ぶ決まりで変更の理由が別なので割った**（CR-959） —— `mcp-relay-server.ts` が手書きの上限 1,000 行を超えるので、保存を外へ出した。<br>どのページを持つか・ping を何回外したら放すか・2 本目のページを受けるか、と昇格の手順（origin と鍵を見る）は `mcp-relay-server.ts` に残る。<br>時計と接続は `mcp-relay-server.ts` に残る<br>ページを受けるかの判じ（origin・鍵・バージョン）は CR-921 で `McpToolTranslator` の `relay-page-admission.ts` へ移した —— 取次のプロセスに UseCase は無く、`Framework` は決まりを持たない（表 T-060 の `LY-5`） |
| UT-20 | `McpToolTranslator` | `mcp-tool-translator.ts` ／ `relay-page-admission.ts` ／ `mcp-protocol-answers.ts` | **純粋性ではない** —— 表 T-075 のとおり 3 つとも `pure` である（`UD-3`）。<br>**変更の理由が別なので割った**（表 T-276 の `UD-1`）—— 道具の一覧と呼び出しと答えの写しは 表 T-107 が、ページを受けるかの判じは 表 T-035 の `AG-12` の ⑦ と版の照らし（CR-905）が、MCP の初期化とスキーマの答えの形は `_assets/design-mcp-relay.md` の 3.1 が縛る。<br>取次のプロセスに UseCase は無く、`McpRelayServer`（`Framework`）は決まりを持たないので、判じと答えの形を本コンポーネントに置いた（CR-921） |
| UT-21 | `DiagnoseDelay` | `diagnose-delay.ts` ／ `held-delay-diagnosis.ts` | **純粋性ではない** —— 表 T-075 のとおり 2 つとも `pure` である（`UD-3`）。<br>**変更の理由が別なので割った**（表 T-276 の `UD-1`）—— 診断の求め方は 表 T-310 と 表 T-318 が、保持した結果の移り変わりは `FR-130`・`S-445`・`RW-16`・`RW-19` が縛る（CR-921 でシェルから移した） |
| UT-22 | `FileGateway` | `file-gateway.ts` ／ `file-store.ts` ／ `file-gateway-results.ts` | **純粋性**（表 T-276 の `UD-2`） —— 表 T-075 のとおり `file-gateway-results.ts` だけが `pure` である。<br>書き出しと開くことの段（ファイルの置き場への読み書き）は `FR-060`・`FR-344` が、結果と断りの形は 表 T-024 と表 T-233 の理由が縛る（CR-921） |
| UT-23 | `StepByTable` | `step-by-table.ts` ／ `session-step.ts` | **変更の理由が 2 つある**（表 T-276 の `UD-1`）—— `session-step.ts` は全領域と手書きの領域が返す 1 段の形を負い（表 T-249 の `SF-2` ・ `SF-3` ・ `SF-4`）、公開エントリは遷移表を引いて 1 段を進める手順を負う（表 T-249 の `SF-12` 〜 `SF-18`）。<br>**純粋性ではない** —— 2 つとも `pure` である（`UD-3`） |

⭐ **要求の側から「まずどのファイルを開くか」を引けるように、表 T-075 は欄「負う要求」を持つ。**  
欄に書くのは、その要求が動いたときに**最初に開くユニット**だけであり、その要求に触るファイルの全部ではない。  
同じ要求を 2 つ以上の行に書いてはならない（MUST NOT） —— 2 つ書くと、どちらを先に開くかが読めなくなる。  
何も負わないユニットは `—` とする —— 層をまたぐ宣言だけの 8 ファイルは規則を持たないので、必ずそうなる。

⚠️ **持ち主の形は 1 つではない。**  
⛔ 1 対 1 を強いると、層をまたぐことが要求そのものである要求について嘘を書くことになる。  
区分を 表 T-277 に示し、欄では要求 ID にその行 ID を添える。

**表 T-277 — 要求の持ち主の区分**

| 行 ID | 区分 | 定義 | 欄に立つユニット | 例 |
| --- | --- | --- | --- | --- |
| OW-1 | 単独 | 規則を決めるユニットが 1 つだけあり、ほかのファイルはその結果を使うだけである。<br>要求が動いても、ほかのファイルの規則は動かない | そのユニット 1 つ | `FR-014`（イナズマ線の頂点）は `schedule-geometry.ts` |
| OW-2 | 連鎖 | 層を跨ぐことが要求そのものである。<br>入力 → ユースケース → 幾何 → 描画 → DOM と伝わる。<br>跨ぐのは 表 T-061 の依存規則がそう強いているからであり、設計の失敗ではない | 規則の値を持つ最も内側のユニット。<br>外側はそれに従うだけなので、変更はそこから始まる | `FR-085`（タスクグループを作る）は `edit-task-group.ts` |
| OW-3 | 群 | 同じコンポーネントの兄弟ユニットが並列に分担する。<br>表 T-063 の `UT-2` と `UT-7` が「集約ごと」「UI パーツごと」と言っているのがこの形である | そのコンポーネントの公開エントリ。<br>入口は規則を持たないが、兄弟の全数をそこで読めるので 1 ホップで正しい兄弟に着く | `FR-096`（エクスポートの入口を 1 つにする）は `document-codec.ts` |
| OW-4 | 横断 | ユニットが何をするかではなく、どう書かれるかを縛る。<br>検証の作法・可読の下限・寸法の出どころ・速さの下限などがこれである | 起点のユニット。<br>起点のユニットを持たない要求は本欄に現れず、本節の結びが名指す | `FR-023`（外部入力の検証）は `validate-imported-document.ts` |
| OW-5 | 全体の性質 | どのユニットの性質でもなく、木の全体の性質である。<br>`OW-4` との境はここである —— `OW-4` はユニットがどう書かれるかを縛り、`OW-5` はどのユニットにも属さない。<br>だから起点はユニットではなく、その要求を確かめる手立て（試験・関門・検査）である | 本欄には立たない。<br>確かめる手立てを、本節の結びが名指す | `NFR-004`（単一ファイル・オフライン）は `tests/system/nfr-004-file-scheme-sweep.sws.test.ts` |

⭐ `OW-3` は 表 T-063 の `UT-2` と `UT-7` が言う「ごと」の中身を、要求 ID で名指したものである。

ユニットの全数を 表 T-075 に示す。  
行は 表 T-062 の `CP-n` の順に並べ、コンポーネントの中では公開エントリを先に置く。

責務の欄が `CP-n` を指しているとき、そのユニットは 表 T-062 のその行の責務をそのまま負う —— 「の残り」と書いたものは、同じコンポーネントの別のユニットが負う分を除いた残りである。

⚠️ **純粋性は関数ごとの分類である**（`R7.1`）。  
本欄はそのユニットが持つ関数の純粋性を重複なく並べたものであり、メンバごとの値は 表 T-064 が持つ。  
⚠️ 層をまたぐインターフェースの 8 ファイルは型の宣言だけを持ち、関数を持たないので、純粋性を持たない（`—`）。  
⚠️ 表 T-065 は 8 行であり、同じ章の後段も 8 つの `UF-` を並べている。

**表 T-075 — ユニット**

| 行 ID | コンポーネント | ユニット | 純粋性 | 責務 | 負う要求 |
| --- | --- | --- | --- | --- | --- |
| UF-1 | `Schedule` | `schedule.ts` | `pure` | スケジュールデータの群を 表 T-064 の `PI-1` のとおりに公開する | — |
| UF-126 | `Schedule` | `schedule-entities.ts` | `pure` | スケジュールデータの群のエンティティ（表 T-056）の型と、列（表 T-058）と既定のカレンダー（表 T-209）の定数を持つ | — |
| UF-127 | `Schedule` | `progress-status.ts` | `pure` | `Task` の進捗ステータスを表 T-019a の手順で判別し、その状態から 表 T-022 の頂点を打つ日を答える（`FR-010` ・ `FR-014` ・ `FR-131`） | `FR-010`（`OW-1`） |
| UF-170 | `Schedule` | `calendar-day.ts` | `pure` | 暦の日付（`CalendarDay`）を字と相互に変え、比べ、日の番号で数える（`EX-2`・`EX-7`・`FD-6`）。<br>日を表す鍵の字（時刻を持たない読みのための字）と、丸 1 日の始まりと終わりの字（`01-04-requirements.md` の 表 T-350 の `WT-6`〜`WT-8`）を別に作る | — |
| UF-202 | `Schedule` | `time-zone.ts` | `pure` | 表 T-376 のタイムゾーン（`01-04-requirements.md` の `FR-156`）を、生成した一覧から持ち、値が表の鍵か・標準時の行の鍵かを判じ、表 T-376 の行の固定の UTC の差で読む時計（スケジュールデータの壁時計の分と、見せる基準の壁時計の分の換算）を作る。<br>この PC の標準時の差を 表 T-376 の標準時の行へ寄せるのも本ユニットだけである（同要求） | — |
| UF-128 | `Schedule` | `working-calendar.ts` | `pure` | プロジェクトカレンダーで稼働日を判じ、数え、進め、ラグを稼働日へ換算する（`FR-054`・`FR-009`）。<br>予定の長さ（`_assets/fig-erd-detail.md` の `DV-8`）を数えるのも本ユニットだけである。<br>繰り返しの無い例外日を見分ける述語（同書の `AT-82`）を持つのも本ユニットだけであり、インポート・エクスポート・稼働日の数え・非稼働日の塗りがそれを使う。<br>文書の既定の時刻（`Project.defaultStartTime` ／ `defaultFinishTime`、空なら `S-482` ／ `S-483`）で、開始の側と終了の側の日時の字を作る（`01-04-requirements.md` の 表 T-350）<br>1 回の計算の中で、カレンダーの索引と日付の字を読んだ答えを 1 度だけ作る（表 T-071a の `CE-24`・`CE-25`） | `FR-054`（`OW-2`）・`FR-303`（`OW-2`）・`FR-304`（`OW-2`） |
| UF-129 | `Schedule` | `task-delay.ts` | `pure` | `Task` が遅れているかと、遅れの稼働日数を表 T-021b の起点と終点から判ずる（`FR-047`） | `FR-047`（`OW-1`） |
| UF-130 | `Schedule` | `stored-color.ts` | `pure` | 選んだ色の保存の綴り —— パレット色の名とカスタムカラーの明暗の 2 値 —— を表 T-017b の `CV-1`〜`CV-4` に従って作り・読み・確かめる | — |
| UF-131 | `Schedule` | `schedule-invariants.ts` | `pure` | 文書の不変条件を表 T-220 の行ごとに判じ、違反の箇所を返す。<br>タスクとタスクグループの木の順（MSPDI の書き出しの `ID` の順、`CD-7` の「MSPDI に書く順」）も数える —— 書き出しと `CD-7` が同じ関数を読む | — |
| UF-312 | `Schedule` | `slope-length.ts` | `pure` | スロープの長さの数え方を 1 か所に持つ —— スロープの 1 日の分数（表 T-456 の `IMPS-2118`）と、1 つのタスクの開始と終了のスロープが合わせて持てる分数（表 T-012a の `FD-6`、`IV-12`） | — |
| UF-177 | `Schedule` | `task-group-names.ts` | `pure` | タスクグループ名を `AT-53` と `AT-54` から導き、最上位までの名前の並びを返す | — |
| UF-178 | `Schedule` | `schedule-search.ts` | `pure` | 語に当たるタスクとコメントボックスの行を、表 T-331 の列の値とともに返す（表 T-330 の `SV-4`）<br>1 回の検索の中で、タスクグループの道筋の索引を 1 度だけ作る（表 T-071a の `CE-26`） | — |
| UF-316 | `Schedule` | `task-problems.ts` | `pure` | 点検が探す問題を日付に持つタスクの `uid` を返す（表 T-759 の `IMPS-2164`〜`IMPS-2167`） | `FR-389`（`OW-1`） |
| UF-184 | `Schedule` | `delay-diagnosis.ts` | `pure` | 遅延診断のレポート（表 T-317）を、進捗妥当性検査（表 T-310 〜 T-312）・ボトルネック検出（表 T-313 ・ 表 T-314 ・ 表 T-316）・明記されていない親（表 T-318）・マイルストーンの先行と達成（表 T-319）から作る<br>1 回の遅延診断の中で、索引と診断の覚えを作って捨てる（表 T-071a の `CE-25`）<br>指摘は `UF-270`、ボトルネックは `UF-271`、明記されていない親は `UF-272` が判じ、本ユニットは事実の索引を作ってレポートに組む | `FR-131`（`OW-1`）・`FR-132`（`OW-1`）・`FR-134`（`OW-2`）・`FR-135`（`OW-1`）・`FR-136`（`OW-1`） |
| UF-270 | `Schedule` | `progress-validity-checks.ts` | `pure` | 進捗妥当性検査（表 T-310 〜 T-312）の指摘 —— 矛盾・疑義・記載漏れ —— を、`UF-184` が作った事実の索引から組む | — |
| UF-271 | `Schedule` | `bottleneck-detection.ts` | `pure` | ボトルネック検出（表 T-313 ・ 表 T-314 ・ 表 T-316） —— 遅れを止める診断阻害、遅れの流れと遅延寄与、診断のマーク —— を、`UF-184` が作った事実の索引から組む | — |
| UF-272 | `Schedule` | `implied-parent-derivation.ts` | `pure` | 明記されていない親（表 T-318）を判じる —— 明記した親の行、導いた親、親の候補と決まり方 | — |
| UF-192 | `Schedule` | `delay-diagnosis-report-table.ts` | `pure` | 遅延診断レポートの表（`01-04-requirements.md` の 表 T-347）の行を、`AM-19` と同じレポートから既定の並びで作り、修正案と修正の記録の表（表 T-374）の行を既定の並びと欄の書き方で作り、コピーとエクスポートの Markdown の文字列（表 T-346 の `RW-6`）を 1 つの関数で作る（`delayDiagnosisReportMarkdown`） | — |
| UF-201 | `Schedule` | `delay-fixes.ts` | `pure` | 遅延診断の指摘ごとに、`UF-252` が修正方法を当てた結果から修正案の行を作り、チェックの入った行を結びの順で写しへ当てて連鎖の行を探し、チェックの入った行から 1 つのバッチの命令と修正の記録の行（表 T-317 の `DX-11` ・ `DX-12`）を作る（`proposeDelayFixes` ・ `delayFixCommands` ・ `delayFixLogRowsOf`）<br>1 回の遅延診断と 1 回の修正案の作り直しの中で、文書の索引を作って捨てる（表 T-071a の `CE-25`） | `FR-155`（`OW-2`） |
| UF-252 | `Schedule` | `delay-fix-methods.ts` | `pure` | 遅延診断の指摘の行ごとに、表 T-373 の修正方法を当てた結果（直した後の値と、その値にする命令）を作る（`fixWayOf`） | — |
| UF-2 | `DocumentSettings` | `document-settings.ts` | `pure` | `CP-2` | `FR-039`（`OW-2`）・`FR-041`（`OW-2`）・`FR-049`（`OW-2`） |
| UF-3 | `DocumentStamp` | `document-stamp.ts` | `pure` | `CP-3` | `FR-063`（`OW-2`）・`FR-364`（`OW-2`） |
| UF-4 | `EditHistory` | `edit-history.ts` | `pure` | `CP-4`<br>済んだ手の並びの中に、ある前の値からある後の値へ移した手が今も立っているかを判じる（修正の束が立っているか、`RW-16`、CR-921 で `UF-165` から移した） | `FR-031`（`OW-2`） |
| UF-5 | `ScheduleLayout` | `schedule-layout.ts` | `pure` | 表 T-068 の順に 1 度だけ通して、タスクとタスクグループの置き場を決め、段を割り当てる（`FR-003`・表 T-014） —— 各段の値を兄弟に問い（`LC-1` 〜 `LC-6`）、タスクごとに形・予定の幅・実績とダミーの届き・スロープの切り詰めを測り、占有幅を合算して（`LC-7`・表 T-038）、段の間の隙間（`VG-2`）と帯高と縦位置を決める（`LC-9`）。<br>置き場の型と生成の定数と 1 回の走行のカレンダーの読みを持ち、兄弟の名を束ねて 表 T-064 の `PI-5` のとおりに公開する<br>1 回の割り付けの中で、割り付ける `Task` が読む日付の字を 1 度だけ読む（表 T-071a の `CE-24`） | `FR-003`（`OW-1`）・`FR-383`（`OW-1`） |
| UF-132 | `ScheduleLayout` | `time-axis.ts` | `pure` | 日付と横の位置を対応づける時間軸を敷く（`FR-017`・`LC-3`）。<br>ルーラーの粒度を選び（表 T-252、表 T-005a の `L-1`）、目盛を間引き（`LF-1`）、タスクグループを置かずに軸だけを答える（`DC-3`） | `FR-017`（`OW-1`）・`FR-158`（`OW-2`） |
| UF-133 | `ScheduleLayout` | `label-width.ts` | `pure` | ラベルの幅を、半角の字の数 × 字の大きさ × `halfWidthCharWidthOfFont` ＋ 全角の字の数 × 字の大きさ × `S-650` で概算する（`FR-093`・`LC-5`）（タスクグループパネルのタスクグループ名には、`FR-085` の `IMPS-1967` のとおり、2 つの係数に `S-652`・`S-653` を渡す） | `FR-093`（`OW-1`） |
| UF-134 | `ScheduleLayout` | `assignee-label.ts` | `pure` | 担当ラベルの字を、割当の並びで先頭の作業資源（主担当）の名と、ほかにもいるときの印「, …」で書く（`FR-059`・`AS-13`）。<br>材料・費用・名の空の資源を出さず（`AT-87`・`AT-88`）、担当ラベルが名を出す資源を答える（`AS-1`） | `FR-059`（`OW-2`） |
| UF-135 | `ScheduleLayout` | `percent-label.ts` | `pure` | `UF-135` は、着手済みのタスクの予実期間比を `UF-75` が求めた整数と `%` で表す。<br>担当と予実期間比を表示するとき、`UF-135` は担当ラベルと予実期間比ラベルを 1 枚にまとめる（`FR-090`・`OC-2`）。<br>`UF-135` は、未着手のタスクでは予実期間比ラベルを省く。 | `FR-090`（`OW-2`）・`FR-340`（`OW-2`） |
| UF-136 | `ScheduleLayout` | `name-label.ts` | `pure` | 名称ラベルの字を書く（`FR-002`・`LC-4`） —— 名を打ち切り、予定日を添え、年を書くかを文書全体で決める（`ND-1` 〜 `ND-5`・`S-232`）。<br>予定日の字を名の字の `S-325` 倍で測って、ラベルの幅を答える | `FR-002`（`OW-2`） |
| UF-137 | `ScheduleLayout` | `shape-cross-sections.ts` | `pure` | 形ごとの縦の断面（表 T-271 の `XS-1` 〜 `XS-9`）を、縦の倍率から決める（表 T-012）。<br>字を可読の下限より小さくせず（`FR-077`）、同じ式を逆に解いて、名の字の大きさから縦の倍率を答える | `FR-077`（`OW-2`） |
| UF-138 | `ScheduleLayout` | `placed-task-groups.ts` | `pure` | 描くタスクグループを選ぶ —— 折りたたんだタスクグループと格納したタスクグループを落とし（`LC-1`・`HF-7`・`HR-2`）、残りを木の順に並べる | — |
| UF-139 | `ScheduleLayout` | `group-level-of-detail.ts` | `pure` | 縦の倍率に応じて描くタスクグループの深さを減らす（表 T-005a の `L-3`、`FR-018`・`LC-2`）。<br>`showMode` が `shown` のタスクグループと、そこへ至る道が残すタスクグループを答え（`01-04-requirements.md` の 表 T-329 の `TD-6`・`TD-7`）、深さごとに要る倍率を 1 つの式で答える（`S-87`・`S-88`） | `FR-018`（`OW-2`）・`FR-305`（`OW-2`） |
| UF-140 | `ScheduleLayout` | `label-placement.ts` | `pure` | ラベルの基準を選び（`RF-1`・`RF-3`、実績の無いタスクではダミーの帯）、名称・進捗ステータスマーク・担当ラベルを形に隠れない所へ置く（`FR-109`・`LC-6`・表 T-272・表 T-273）。<br>未定の再開マークのぶん外へずらす（`GA-20`・`XS-10`） | `FR-109`（`OW-1`） |
| UF-313 | `ScheduleLayout` | `task-slope.ts` | `pure` | 文書が持つスロープの分から、描く 2 つの幅を答える（表 T-012a の `FD-4` 〜 `FD-6b`、表 T-456 の `IMPS-2118`） —— 形の幅に収める | — |
| UF-141 | `ScheduleLayout` | `pinned-band.ts` | `pure` | ピン止めしたタスクグループを上の帯へ持ち上げ、入りきらないタスクグループを落とす（`FR-098`・`LF-14`）。<br>残りのタスクグループとタスクを帯の下へずらす | — |
| UF-142 | `ScheduleLayout` | `task-group-scroll.ts` | `pure` | 縦の表示位置（`OP-10a`・`S-176`）から、ピン止めでないタスクグループとタスクをずらす | — |
| UF-143 | `ScheduleLayout` | `fit-zoom.ts` | `pure` | 全体が収まる縦横の倍率と表示位置を求める（`FR-055`・`OP-10`） —— 描く深さを床の倍率で試して選び、横の倍率を `S-75`／`S-76` に収める | `FR-055`（`OW-1`） |
| UF-6 | `ScheduleGeometry` | `schedule-geometry.ts` | `pure` | 配置から、`Schedule Canvas` に描くものの頂点を 1 度に組み立てる（`CP-6`・`LC-10`・`LC-11`） —— 描く設定と選択を 1 回の入力にまとめ（`GeometryInputs`）、兄弟に描くものごとの頂点を問い、基準日線を置く。<br>頂点の型を持ち、兄弟の名を束ねて 表 T-064 の `PI-6` のとおりに公開する | `FR-020`（`OW-2`）・`FR-045`（`OW-2`）・`FR-079`（`OW-4`）・`FR-094`（`OW-4`）・`FR-162`（`OW-4`）・`NFR-013`（`OW-4`） |
| UF-144 | `ScheduleGeometry` | `task-figures.ts` | `pure` | 1 つのタスクの描く図形の頂点を作る —— 予定・実績・マイルストーンの形、名称ラベルと担当ラベルの箱、進捗ステータスマーク、再開マーク、ダミー、スロープハンドル（表 T-012・表 T-021・表 T-240・`LF-6` 〜 `LF-13`）。<br>それらを 1 つのタスクの頂点に組む（`taskGeometryOf`） | `FR-043`（`OW-2`） |
| UF-171 | `ScheduleGeometry` | `highlight-box.ts` | `pure` | ハイライトボックスの箱を、上下のタスクグループと両端の日から置く（`FR-019`）。<br>終わりの日を含め、並びが逆でも min と max で囲み、角の丸みを既定で埋めない（`CM-52`） | — |
| UF-145 | `ScheduleGeometry` | `dependency-route.ts` | `pure` | 依存線の経路と矢じりを引く（`FR-009`・表 T-018・表 T-018a・表 T-222）。<br>選んだ線を太くし（`SL-8`・`S-447`）、予定日の無いタスクを端にしない（`RT-4a`） | `FR-009`（`OW-1`） |
| UF-146 | `ScheduleGeometry` | `plan-actual-guides.ts` | `pure` | 予定と実績が離れたとき、実績から予定へ補助線を引く（`FR-084`・表 T-020a） | `FR-084`（`OW-1`） |
| UF-147 | `ScheduleGeometry` | `progress-line.ts` | `pure` | 基準日のイナズマ線の頂点を打つ（`FR-014`・表 T-022）。<br>タスクをタスクグループと段で束ね、頂点を 2 乗の手間で探さない（`NFR-013`） | `FR-014`（`OW-1`） |
| UF-148 | `ScheduleGeometry` | `comment-box.ts` | `pure` | コメントボックスの本文を折り返し、本文の箱と引出し線を置く（`FR-097`・`FR-019`・`S-182`）。<br>引出し線は 1 本の経路として答える（`GR-14`） | `FR-097`（`OW-2`） |
| UF-149 | `ScheduleGeometry` | `dual-cursor.ts` | `pure` | `Dual Cursor` の 2 本の縦線を置く（`FR-082`・`CU-2`） | `FR-082`（`OW-2`） |
| UF-196 | `ScheduleGeometry` | `parent-task-arrows.ts` | `pure` | 家族の親タスクと子タスクの矢印（子タスクから親タスクへ、明記は実線・導いた親タスクは破線）と、親が決まらない子の `?` と候補の番号を置く（`FR-135`・表 T-318・`S-485`・`S-486`）。<br>親の名の色を変える `Task` を答える（`S-398`・`S-399`） | — |
| UF-7 | `ItemHitArea` | `item-hit-area.ts` | `pure` | ポインターの下の対象と掴み代を 1 つに決める（`CP-7`・表 T-023d・表 T-267・表 T-268・`FR-104`） —— 点の近くの `Task` の掴み代（`UF-255`）と、依存線と注記の当たりから、応える順で 1 つを選び、掴み代の大きさを 表 T-206 から 1 組で答える。<br>兄弟が使う図形の算を持ち、兄弟の名を束ねて 表 T-064 の `PI-7` のとおりに公開する | `FR-104`（`OW-1`）・`FR-105`（`OW-2`）・`FR-108`（`OW-2`） |
| UF-150 | `ItemHitArea` | `dependency-end.ts` | `pure` | 構えが依存線のとき、予定の帯の左半分・右半分から依存線の端を答える（`FR-009`・`PTD-3`）。<br>実績の帯へは落ちず（`FR-009` の MUST NOT）、押したときの当たりから起点を答える | — |
| UF-151 | `ItemHitArea` | `marquee.ts` | `pure` | 範囲選択の矩形に完全に囲まれた対象を返す（`SL-3`）。<br>返す順は、タスク・依存線・コメントボックス・ハイライトボックスの決まった順である（`SL-7b`） | — |
| UF-169 | `ItemHitArea` | `drawn-selection.ts` | `pure` | 選択を、描いているタスクだけに絞る（表 T-023c・`FR-049`） —— 描いているかを 表 T-240 の図から判じる（`isTaskDrawn`）。<br>何も外れないときは同じ物を返し、選んだ順を保つ（`SL-7b`）<br>フレームで使う絞り方（`selectionWithinPlacedTaskGroups`）は、表 T-023c が名指さないタスクグループのタスクを残し、掴んで動かす間の下書きの絵では絞らない | — |
| UF-249 | `ItemHitArea` | `pulled-label-hit.ts` | `pure` | 表 T-444 の `IMPS-2034` の寄せたラベル（寄せた部分だけ）が、描く側が描いた位置で押下に答える（`FR-109` の 表 T-444 の `IMPS-2072`）。<br>寄せたラベルは形より手前に描く（表 T-020 の `ZO-5`）ので、形の当たりより先に答える（`IMPS-2072` —— 手前の掴み代が先に答える例外も同じ行に在る）。<br>`IMPS-2039` で描かない寄せたラベルの組は答えない | — |
| UF-255 | `ItemHitArea` | `task-grab-regions.ts` | `pure` | 描いた `Task` の形を掴みの側から読み直し（`shapeOf`）、`Task` の掴み代の領域を作る（`FR-104` の 表 T-266）。<br>点の近くの `Task` を、`ScheduleGeometry` が縦の順に並べた `Task` から選び、選んだ `Task` だけの掴み代を作る（`NFR-002` の 表 T-743 の `IMPS-2078`）—— 文書のすべての `Task` を点ごとに歩かない | — |
| UF-8 | `ApplyDocumentChange` | `apply-document-change.ts` | `non-pure` | 確定と通知 | — |
| UF-9 | `ApplyDocumentChange` | `document-change-plan.ts` | `pure` | 照合と、全か無かの組み立て | `FR-095`（`OW-2`） |
| UF-10 | `EditDocument` | `edit-document.ts` | `pure` | 集約ごとの 10 ファイルと `deletion-confirmations.ts` を束ねて公開する | `FR-007`（`OW-3`）・`FR-032`（`OW-3`） |
| UF-11 | `EditDocument` | `edit-task.ts` | `pure` | `Task` の命令を受け、要求を負う規則は兄弟のユニットへ委ねて、新しい文書を返す<br>落とすと決めたタスクを、WBS の部分木ごと落とす（`CD-1`、CR-921 で `UF-243` から移した） | — |
| UF-72 | `EditDocument` | `task-create.ts` | `pure` | 構えている図形で、期間を持つタスクを 1 つ立てる | `FR-001`（`OW-2`）・`FR-160`（`OW-2`） |
| UF-73 | `EditDocument` | `task-paste.ts` | `pure` | 選んだタスクだけをコピーし、選ばれていない配下のタスクはコピーしない | `FR-033`（`OW-2`） |
| UF-74 | `EditDocument` | `task-plan-actual.ts` | `pure` | 予定と実績の日付を、表 T-245・表 T-019・表 T-021a に従って置く | `FR-011`（`OW-2`）・`FR-044`（`OW-2`）・`FR-103`（`OW-2`） |
| UF-75 | `EditDocument` | `actual-to-planned-duration-percent.ts` | `pure` | `UF-75` は、予定と実績の日付とプロジェクトカレンダーから予実期間比（`actualToPlannedDurationPercent`）を求める（`FR-012`）。<br>`GRS` は、画面、`readTasks`、`readSearchRows`、表の絞り込みと並べ替えで `UF-75` の式を使う（`IMPS-475`・`IMPS-476`）。<br>作成者がプロジェクトカレンダーを編集したときだけ、`UF-75` は全タスクの編集前後の予実期間比を比べ、値が変わったタスクの件数を `UF-16` に返す（`IMPS-465`・`RS-52`）。 | `FR-012`（`OW-2`） |
| UF-76 | `EditDocument` | `task-appearance.ts` | `pure` | タスクの見た目 —— 形・図形・色・線の太さ・名の置き場・スロープの長さ —— を書き換える | `FR-083`（`OW-2`）・`FR-161`（`OW-2`） |
| UF-12 | `EditDocument` | `edit-task-group.ts` | `pure` | `TaskGroup` の命令を受け、要求を負う規則は兄弟のユニットへ委ねて、新しい文書を返す | `FR-111`（`OW-2`） |
| UF-77 | `EditDocument` | `task-group-naming.ts` | `pure` | タスクグループを、名か由来を持つものとして立て、名を付け替える | `FR-058`（`OW-2`）・`FR-085`（`OW-2`） |
| UF-78 | `EditDocument` | `task-group-look.ts` | `pure` | タスクグループの色と最小の高さを書き換える | `FR-042`（`OW-2`） |
| UF-79 | `EditDocument` | `task-group-folding.ts` | `pure` | タスクグループの木の状態を、1 つのタスクグループまたは全タスクグループについて書き換え、入口ごとの先の値を `_assets/tbl-state-machines.md` の 表 T-328 の遷移表から引く | `FR-004`（`OW-2`） |
| UF-80 | `EditDocument` | `task-group-order.ts` | `pure` | 兄弟のタスクグループの並びと親を、表 T-015a に従って変える | `FR-005`（`OW-2`） |
| UF-13 | `EditDocument` | `edit-dependency.ts` | `pure` | `Dependency` の編集 | — |
| UF-14 | `EditDocument` | `edit-annotation.ts` | `pure` | 注記（`CommentBox` と `HighlightBox`）の編集 | `FR-019`（`OW-2`）・`FR-320`（`OW-2`）・`FR-321`（`OW-2`）・`FR-322`（`OW-2`）・`FR-323`（`OW-2`）・`FR-324`（`OW-2`） |
| UF-15 | `EditDocument` | `edit-resource.ts` | `pure` | `Resource` と `Assignment` の編集 | `FR-008`（`OW-2`） |
| UF-16 | `EditDocument` | `edit-calendar.ts` | `pure` | `Calendar` の編集。<br>例外日の日付の時刻を揃えるのは本ユニットだけである（`_assets/tbl-document-commands.md` の `CM-39`）。 | `FR-088`（`OW-2`）・`FR-300`（`OW-2`） |
| UF-17 | `EditDocument` | `edit-project.ts` | `pure` | `Project` の編集 | `FR-035`（`OW-2`）・`FR-046`（`OW-2`）・`FR-387`（`OW-1`） |
| UF-18 | `EditDocument` | `edit-document-settings.ts` | `pure` | `DocumentSettings` の編集 | — |
| UF-162 | `EditDocument` | `deletion-confirmations.ts` | `pure` | 削除が消すもの・解くものを数え、表 T-234 の問い（`QN-1`・`QN-2`・`QN-10`）を立てるかを決める（`FR-032`） —— タスクグループと共に消えるタスクグループとタスクを数える（表 T-050 の `CD-1`・`CD-2`・`CD-6`）。<br>担当の外しで解かれるタスクの問い（`QN-3`・`CD-5`）は `CP-44` が持つ。<br>告げ方（表 T-037 の `NT-7`）は持たない | — |
| UF-207 | `EditDocument` | `whole-schedule-shift.ts` | `pure` | 全体日程シフト（`FR-159`）の書き込みと、問い（`QN-15`）に出すものの数えを、表 T-379 の同じ写像で作る | `FR-159`（`OW-2`） |
| UF-314 | `EditDocument` | `edit-change-log.ts` | `pure` | 変更履歴に 1 件足す命令（`CM-121`）を当てる | `FR-384`（`OW-1`） |
| UF-315 | `EditDocument` | `edit-baseline-task.ts` | `pure` | 今の予定を前回予定に写す命令（`CM-122`）を当てる | `FR-385`（`OW-1`） |
| UF-317 | `EditDocument` | `edit-task-notes.ts` | `pure` | タスクの備考の一部を直す命令（`CM-123`）を当てる | `FR-386`（`OW-1`） |
| UF-19 | `ImportDocument` | `import-document.ts` | `pure` | `CP-10`<br>物ごとの合わせ方は `UF-281` が負う | `FR-015`（`OW-2`）・`FR-022`（`OW-2`）・`FR-056`（`OW-1`）・`FR-087`（`OW-1`） |
| UF-281 | `ImportDocument` | `merged-objects.ts` | `pure` | 合流で物ごとに合わせる（`FR-087`） —— 暦・担当・タスクの uid・先行の結び・割当・注記・タスクグループ・設定・プロジェクト、合流が触れなかったタスクの報告 | — |
| UF-242 | `ImportDocument` | `import-report.ts` | `pure` | インポートの報告（`ImportReport`）を組む —— 空の報告と、合流の報告 | — |
| UF-20 | `UndoEdit` | `undo-edit.ts` | `pure` | `CP-11` | — |
| UF-21 | `RedoEdit` | `redo-edit.ts` | `pure` | `CP-12` | — |
| UF-22 | `ValidateImportedDocument` | `validate-imported-document.ts` | `pure` | `CP-13` | `FR-023`（`OW-4`）・`FR-341`（`OW-4`）・`FR-342`（`OW-4`）・`NFR-009`（`OW-4`） |
| UF-23 | `ChooseStartupDocument` | `choose-startup-document.ts` | `pure` | `CP-14` | `FR-027`（`OW-2`）・`FR-062`（`OW-1`） |
| UF-24 | `NotifyChangeWatchers` | `notify-change-watchers.ts` | `non-pure` | 購読の登録・解除と、配ること | — |
| UF-25 | `NotifyChangeWatchers` | `change-notice.ts` | `pure` | まだ受け取っていない変更を選ぶ<br>購読の無い始まりの値（`emptyChangeWatchers`）を作り、購読の型（`ChangeWatcher`・`Registration`・`ChangeWatchers`）を持つ —— 表 T-064 の `PI-15` の入口が渡す（CR-921 の波 2b で `UF-24` から移した） | — |
| UF-208 | `PlaceTask` | `place-task.ts` | `pure` | `CP-42` | — |
| UF-209 | `ArrangeTaskGroups` | `arrange-task-groups.ts` | `pure` | `CP-43` | — |
| UF-210 | `EditTaskProperties` | `edit-task-properties.ts` | `pure` | `CP-44` | — |
| UF-211 | `LinkTasks` | `link-tasks.ts` | `pure` | `CP-45` | — |
| UF-212 | `RecordActuals` | `record-actuals.ts` | `pure` | `CP-46` | — |
| UF-213 | `FindDelays` | `find-delays.ts` | `pure` | `CP-47` | — |
| UF-214 | `ShowRange` | `show-range.ts` | `pure` | `CP-48` | — |
| UF-215 | `AnnotateSchedule` | `annotate-schedule.ts` | `pure` | `CP-49` | — |
| UF-216 | `ShowConfidentialSchedule` | `show-confidential-schedule.ts` | `pure` | `CP-50` | — |
| UF-217 | `ImportFromWbsMaster` | `import-from-wbs-master.ts` | `pure` | `CP-51` | — |
| UF-218 | `SaveDocument` | `save-document.ts` | `pure` | `CP-52` | — |
| UF-219 | `MergeSchedules` | `merge-schedules.ts` | `pure` | `CP-53` | — |
| UF-220 | `OperateThroughAgentApi` | `operate-through-agent-api.ts` | `pure` | `CP-54` | — |
| UF-221 | `DiagnoseDelay` | `diagnose-delay.ts` | `pure` | `CP-55` | — |
| UF-287 | `DiagnoseDelay` | `held-delay-diagnosis.ts` | `pure` | 保持する遅延診断の結果（`FR-130`・`S-445`）を文書から組み、進捗ステータスマークの操作の後の値へ移し（`RW-19`）、実行の後に出していない修正案を答える（`RW-16`・`FR-155`、CR-921 で `UF-233` から移した）<br>レポートの窓が開いているか・入口の答え・保持から窓の値を組むことは `UF-194` が負う | — |
| UF-222 | `ConsultAiOnSchedule` | `consult-ai-on-schedule.ts` | `pure` | `CP-56` | — |
| UF-304 | `AdjustDisplay` | `adjust-display.ts` | `pure` | `CP-58` | — |
| UF-305 | `ShareScheduleImage` | `share-schedule-image.ts` | `pure` | `CP-59` | — |
| UF-306 | `OpenDocument` | `open-document.ts` | `pure` | `CP-60` | — |
| UF-307 | `DefineCalendar` | `define-calendar.ts` | `pure` | `CP-61` | — |
| UF-308 | `ShiftWholeSchedule` | `shift-whole-schedule.ts` | `pure` | `CP-62` | — |
| UF-179 | `SearchTasks` | `search-tasks.ts` | `pure` | `CP-63` | — |
| UF-309 | `ImportScheduleFromImage` | `import-schedule-from-image.ts` | `pure` | `CP-64` | — |
| UF-310 | `WriteBackToWbsMaster` | `write-back-to-wbs-master.ts` | `pure` | `CP-65` | — |
| UF-311 | `FoldTaskGroups` | `fold-task-groups.ts` | `pure` | `CP-66` | — |
| UF-27 | `AgentApiEndpoint` | `agent-api-endpoint.ts` | `non-pure` | 設置と公開点の管理 | `FR-064`（`OW-3`）・`FR-065`（`OW-2`）・`FR-365`（`OW-2`） |
| UF-28 | `AgentApiEndpoint` | `agent-api-members.ts` | `non-pure` | 表 T-107 の 34 メンバの結線<br>答えと断りの形は `UF-280` が組む | `FR-028`（`OW-2`） |
| UF-280 | `AgentApiEndpoint` | `agent-api-answers.ts` | `pure` | `Agent API` の各メンバ（表 T-107）が返す答えと断りの形（表 T-400）のうち、選択と検索のほかの答えの形を組む —— 読んだ文書の部分、表の頁、渡す文書の字、書き込みと絵の断りの理由、版の値<br>選択の答えと検索の答えは、2 つの答えのユニット（選択の答え・検索の答え）が負い、本ユニットへ移さない<br>取次が運んだ呼び出しの読み（メンバの名か・引数を取るか）と、画像のバイト列の base64 の字（CR-921 で `UF-185` から移した） | — |
| UF-185 | `AgentApiEndpoint` | `relayed-call.ts` | `non-pure` | 取次が運んだ呼び出しを 1 つずつ、表 T-107 の同じ確定名のメンバへ渡し、答えを運べる値にして返す（`answerRelayedCall`） —— 画像のバイト列は base64 の文字列にし、購読した変更は渡された送り口へ流す（`_assets/design-mcp-relay.md` の 3.2 ・ 3.3）。<br>呼び出しと答えの型（`RelayedCall` ・ `RelayedAnswer`）を宣言する | — |
| UF-295 | `AgentApiEndpoint` | `selection-answer.ts` | `pure` | 中の選択（`Selection`）を、表 T-400 の `AV-39` の `Selection` と `SelectedItem` の形に写す（`selectionAnswerOf`、`readSelection` の答え） | — |
| UF-296 | `AgentApiEndpoint` | `search-answer.ts` | `pure` | 中の検索の行を、表 T-400 の `AV-40` の `TaskSearchRow` と `AV-41` の `CommentBoxSearchRow` の形に写す（`searchAnswerOf`、`readSearchRows` の答え） | — |
| UF-318 | `AgentApiEndpoint` | `task-rows-answer.ts` | `pure` | 条件に合うタスク（`AM-39`）と、文書の点検（`AM-40`）の答えを組む | `FR-388`（`OW-1`） |
| UF-297 | `AgentApiEndpoint` | `planned-batch.ts` | `semi-pure-mutable` | `applyCommands` が計画する命令の束 —— `zoomToFit` と縦ズームの命令（`CM-102`・`CM-117`〜`CM-119`）をページの書き込みに展開し、展開した命令ごとに送った命令の位置を持つ（断りの `AV-22` が送った命令を指すため） | — |
| UF-29 | `AgentApiEndpoint` | `snapshot-source.ts` | `—` | `SnapshotSource` の宣言（`IF-7`） | — |
| UF-30 | `InputCommandTranslator` | `input-command-translator.ts` | `pure` | `CP-18` の残り —— 入力の種類と押した所から、答える兄弟を選ぶ（表 T-023a・表 T-109）。<br>兄弟が共有する語彙と補助 —— 出力の型、日とタスクグループの座標、スクロールの錨 —— を持つ。<br>縦軸の上限の字と帯を、コピーせずに `PI-5`・`PI-37` へ問う<br>入口の答えは `UF-259`、ポインターの割当は `UF-260`、錨とスクロールの位置は `UF-261` が組む | `FR-016`（`OW-3`）・`FR-034`（`OW-1`）・`FR-040`（`OW-4`）・`FR-070`（`OW-3`） |
| UF-259 | `InputCommandTranslator` | `icon-entry-commands.ts` | `pure` | 入口（表 T-109）を押して離したときの答え —— 命令・見えるものの切り替え・構え・文字の大きさの段・担当リストの選び —— を組む | — |
| UF-260 | `InputCommandTranslator` | `pointer-commands.ts` | `pure` | ポインターの押し・動き・離しを、表 T-023 の割当に従って命令とパンに変える —— チャートの上か、ジャンプ先の印を残すか、2 度目の押しを飲むか、パンの追い方 | — |
| UF-261 | `InputCommandTranslator` | `scroll-anchors.ts` | `pure` | 日とタスクグループの座標から、コメントボックスの錨とスクロールの錨と位置（`OP-10a`）を組む。<br>兄弟が共有する | — |
| UF-90 | `InputCommandTranslator` | `shortcut-keys.ts` | `pure` | 打鍵を、表 T-036 の割当に従って操作へ変える | — |
| UF-91 | `InputCommandTranslator` | `wheel-input.ts` | `pure` | ホイールの回転を、表 T-023 の `MK-1` 〜 `MK-5` に従ってスクロールかズームへ変える。<br>ホイールのブラウザーの既定動作を止めるかを、命令に翻訳せずに決める（`MK-10`、`NFR-002` の 表 T-743 の `IMPS-2079`） | — |
| UF-92 | `InputCommandTranslator` | `zoom-and-fit.ts` | `pure` | `Schedule Canvas` の倍率を決めて書き込む —— 1 段のズームと、全体表示。<br>フレームの先頭で、持っていたホイールのズームの刻みを当て、倍率と深さと、ズームの中心の下を留める表示位置を、1 度だけ作る割り付けから求める（`NFR-002` の 表 T-743 の `IMPS-2080`） | — |
| UF-93 | `InputCommandTranslator` | `display-scale-steps.ts` | `pure` | 表示の倍率を 1 段動かし、`Task Group Lanes` の中点の日とタスクグループを留める（`FR-039`・表 T-252） | — |
| UF-94 | `InputCommandTranslator` | `frame-drags.ts` | `pure` | 画面の枠の UI パーツ —— パレットのグリップ・スクロールバー・パネルの境 —— を引いた量を、位置と幅の書き込みに変える | — |
| UF-95 | `InputCommandTranslator` | `dual-cursor-input.ts` | `pure` | `Dual Cursor` の入口の押下とチャートの押下を、表 T-029a に従って日の置き場と追う側に変える | — |
| UF-96 | `InputCommandTranslator` | `task-group-tree-entrances.ts` | `pure` | タスクグループの折りたたみ・展開・格納・足しの入口を、表 T-015・表 T-051・表 T-328 に従って書き込みに変える | — |
| UF-97 | `InputCommandTranslator` | `task-group-grab.ts` | `pure` | 掴んだタスクグループを 表 T-051 の `HF-15` に従って運び、落ち先（隙間と段）を親と並びの書き込み（表 T-108 の `CM-73`）に変える | — |
| UF-98 | `InputCommandTranslator` | `item-grab.ts` | `pure` | チャートの上で掴んだ選択対象を離したとき、掴んだ所（表 T-266・表 T-023d）ごとに、置く値（表 T-245・表 T-246・表 T-270）を書き込みに変える<br>ハイライトボックスとコメントボックスの掴みは `UF-282` が変える | — |
| UF-282 | `InputCommandTranslator` | `annotation-grab.ts` | `pure` | チャートの上で掴んだハイライトボックスとコメントボックスを離したとき、掴んだ所（表 T-266・表 T-023d）ごとに、ずらし・範囲・線先の書き込みに変える | — |
| UF-286 | `InputCommandTranslator` | `view-place-choice.ts` | `pure` | 表示の場所（`OP-10`）を決める —— 保存した場所が名指す場所、起動見本の場所、全体表示（`FR-055`）の深さとピン止めの場所、決めた場所を当てた文書設定の値（CR-921 で `UF-161` から移した）<br>ズームの段と上下限（`zoomStepAndBounds`）と深さを当てた設定（`settingsAtDepth`）を持つ本コンポーネントに置き、新しい辺を足さない | — |
| UF-256 | `InputCommandTranslator` | `actual-end-grab.ts` | `pure` | 掴んだ実績の端（表 T-266 の `GA-3`・`GA-4`・`GA-12`・`GA-13`・`GA-16`）を離したとき、置く値（表 T-245 の `GO-3`・`GO-4`・`GO-5`）を進捗の状態の書き込み（表 T-108 の `CM-13`）に変える。<br>時刻を表示している間、寄せの単位が 1 日に満たないとき（表 T-378 の `SG-2`）は、実績の終わりを寄せの単位の床へ持ち上げてから書き込みに変える（`FR-011` の `IMPS-401`） | — |
| UF-99 | `InputCommandTranslator` | `armed-placement.ts` | `pure` | 構え（表 T-023b）を、ドラッグした範囲か、選んでいるタスクに当てて書き込みに変える | — |
| UF-100 | `InputCommandTranslator` | `field-commit.ts` | `pure` | プロパティパネルで確定した値を、表 T-016 の入力の型に従って 表 T-108 の命令にする | — |
| UF-101 | `InputCommandTranslator` | `selection-input.ts` | `pure` | 入力から次の選択を、表 T-023c に従って決める | — |
| UF-102 | `InputCommandTranslator` | `screen-state-input.ts` | `pure` | 入力から画面の値の出来事（全数は 表 T-280）を、表 T-023b に従って作る。<br>`Esc` の段は作らない —— 段はシェルが 表 T-028 の `IN-4` に従って決める（表 T-283） | — |
| UF-31 | `InputCommandTranslator` | `input-source.ts` | `—` | `InputSource` の宣言（`IF-2`） | — |
| UF-32 | `SvgRenderer` | `svg-renderer.ts` | `pure` | `CP-19` の残り —— 下の絵の SVG を、表 T-020 の順に層を重ねて組み立てる。<br>`ZO-6` だけは下の絵に入れず、重ねの絵の SVG（表 T-065 の `IF-1`）に組み立てる。<br>層の並びと、どの層を重ねの絵に出すかを決めるのは本ユニットだけであり、兄弟は層ごとの文字列の列を返す | `FR-080`（`OW-2`）・`FR-110`（`OW-1`）・`NFR-007`（`OW-4`） |
| UF-81 | `SvgRenderer` | `schedule-task-figures.ts` | `pure` | タスクごとの図 —— 予定・実績・ガイド・ダミー・選択枠・スロープハンドル・ラベル —— と、タスクを結ぶ依存線。<br>進捗ステータスマークと再開マークの図は `UF-283` に問う | `FR-013`（`OW-2`）・`FR-075`（`OW-2`） |
| UF-283 | `SvgRenderer` | `progress-mark-figures.ts` | `pure` | タスクごとの進捗ステータスマークと再開マークの図 —— 印の色・点・記号・字 —— を組む | — |
| UF-82 | `SvgRenderer` | `schedule-grid.ts` | `pure` | チャートの格子 —— タスクグループの帯と横罫、日付の縦罫、目盛の帯 —— を 1 つの刻みから描く | `FR-089`（`OW-2`） |
| UF-83 | `SvgRenderer` | `schedule-overlays.ts` | `pure` | タスクに属さない重ね描き —— 進捗線（イナズマ線）・状態線・二重カーソル・ガイドカーソル・注記（コメントボックスとハイライトボックスの塗りと枠と選択の枠）・親タスクの線・跳んだ先の印の囲み・仮の依存線・透かし。<br>透かしのほかは、`NFR-002` の 表 T-743 の `IMPS-2053` の ③ のとおり、下の絵のフレームごとに組む断片である | — |
| UF-248 | `SvgRenderer` | `pulled-labels.ts` | `pure` | 表 T-444 の `IMPS-2034` が定める間、描くときに寄せたラベル（表 T-444）をその絵の左端へ寄せ、寄せた名前の印を描く。<br>寄せたラベルの組が同じ段の右隣のタスクに届く間は寄せたラベルの組を描かない（`FR-109` の 表 T-444 の `IMPS-2034` 〜 `IMPS-2043`）。<br>割り付けは変えず、形が持つ寄せの材料（`TaskGeometry` の `labelPull`）と見えている範囲だけを読む（`IMPS-2038`・`IMPS-2052`） | — |
| UF-254 | `SvgRenderer` | `beneath-picture-pieces.ts` | `pure` | 下の絵を、鍵・層・座標を持つ断片の並びに組む（`NFR-002` の 表 T-743 の `IMPS-2053`・`IMPS-2054`、表 T-065 の `IF-1`）。<br>描く範囲と組む範囲を求め、断片を組んだフレームの表示位置（錨）から今の表示位置への平行移動の量と、`NFR-002` の 表 T-743 の `IMPS-2082` の組み直す契機の ⓑ を判じる（表 T-071a の `CE-5`）。<br>表示位置で中身の変わる断片（`LF-19` が寄せる目盛のラベル、寄せたラベル、依存線ほか）と、表示位置で中身の変わらない断片を分けて組む。<br>層の並び（表 T-020）を決めるのは `UF-32` のままであり、本ユニットは `UF-32` の決めた層の順に断片を並べる | — |
| UF-33 | `SvgRenderer` | `svg-surface.ts` | `—` | `SvgSurface` の宣言（`IF-1`） | — |
| UF-34 | `DocumentCodec` | `document-codec.ts` | `pure` | 3 つの符号器を束ねて公開する | `FR-096`（`OW-3`）・`FR-362`（`OW-3`）・`FR-363`（`OW-3`） |
| UF-35 | `DocumentCodec` | `json-codec.ts` | `pure` | `UF-35` は、`GRS JSON` の文字列と文書を相互に変換する（`FR-024`・`FR-073`）。<br>`UF-35` は、`IMPS-2095` が定める古い版の文書（`RS-91`）と、解釈できないキーを含む新しい版の文書（`OP-7`・`FR-360`・`RS-64`）の読み込みを文書単位で断る。<br>タスクの実績と中断のキーの組み合わせが表 T-019 の全行から外れる場合、`UF-35` は文書全体の読み込みを断り、`FR-382` の復旧の対象から文書を外す（`IMPS-388`・`RS-120`、新しい版の文書では `RS-64`）。<br>同じ版の文書で破損が未知の列と `Task` の値の型違いの範囲に収まる場合、`UF-35` は未知の列を捨て、型違いの `Task` を裸の行に直した文書を拒否の結果に添える（`FR-382`）。<br>`UF-35` は、`documentSettings` の解釈できないキーを捨てるか既定値に戻し、設定値を範囲内に補正して件数を数える（`OP-6`・`PI-2`）。<br>`UF-35` は、スキーマの検査を `UF-152` に委ね、違反の型を再公開し、違反を理由に読み込みを断る（`RS-25`・`RS-64`）。<br>`UF-35` は、ファイルの形のまま検査し、検査に合った文書を `UF-327`・`UF-328`・`UF-329` の順に渡して `GRS` の中の形に変え、書くときは逆の順に渡してファイルの形に変える（表 T-776）。<br>`UF-35` は、スキーマの検査の前に、木の深さの判定（`IV-5`）を `UF-327` に委ねる —— 深い入れ子のファイルが検査の再帰を止めることを防ぐ。<br>文書を開いたとき、`GRS` は `UF-75` で予実期間比を求める。<br>`GRS` は予実期間比を保存対象から外し、読み込み時の計算を `RS-52` の通知対象から外す（`IMPS-466`・`IMPS-468`）。 | `FR-024`（`OW-1`）・`FR-073`（`OW-2`）・`FR-360`（`OW-2`）・`FR-361`（`OW-2`）・`FR-382`（`OW-2`） |
| UF-152 | `DocumentCodec` | `grs-json-schema.ts` | `pure` | `GRS JSON` のスキーマ（表 T-220 の前文、`grs-document.schema.json`）を持ち、それに照らして答える —— 値の外れを並べ（`FR-023`・`RS-25`）、実体を持つ集まりの名を答える（表 T-297）。<br>節の表は生成器が刷り、11 の語だけを解し、知らない鍵の外れを名乗らせる（`isUnknownKeyFault`）。<br>日時の `pattern` と形式のバージョンの `const` は節の表に刷らない —— 日時は `FR-023` が、バージョンは `FR-073` が判じる（Chapter 6.1） | — |
| UF-326 | `DocumentCodec` | `grs-json-file-shape.ts` | `pure` | `GRS JSON` のファイルの形の型、ファイルの形と `GRS` の中の形の片方だけが持つキーの一覧、ファイルを読むときに見つけた違反の型を持つ（表 T-776）。<br>型とキーの一覧は、生成器 `tools/generate_grs_json_file_shape.py` が原稿 `erd.json` と `settings.json` の印 `onlyIn` から刷る。<br>`UF-326` は、ほかのユニットを呼ばない | — |
| UF-327 | `DocumentCodec` | `grs-json-task-group-tree.ts` | `pure` | `taskGroupTree` と `tasks` の並びを、`parentTaskGroupId` と 2 つの `siblingIndex` に相互に変換する（`IMPS-2435`）。<br>木の違反（`IV-26`・`IV-27`）と、読むときの木の深さ（`IV-5`）を判定する | — |
| UF-328 | `DocumentCodec` | `grs-json-task-group-display-settings.ts` | `pure` | `taskGroupDisplaySettings` と、タスクグループの `showMode`・`minHeightPx` を相互に変換する（`IMPS-2436`）。<br>行の見え方の違反（`IV-28`）を判定する | — |
| UF-329 | `DocumentCodec` | `grs-json-delay-diagnosis-settings.ts` | `pure` | `scheduleData.delayDiagnosisSettings` と、`GRS` の中の文書設定の同じキーを相互に変換する（`IMPS-2439`） | — |
| UF-36 | `DocumentCodec` | `mspdi-codec.ts` | `pure` | `UF-36` は、MSPDI の要素の木と文書を相互に変換する（`FR-021`・`FR-057`）。<br>`UF-36` は、版を判別し（`EX-1`・`AT-143`）、プロジェクトの要約タスクを `Task` と分けて控える（`MR-4`・`EX-5`）。<br>`UF-36` は、持ち回る子を元の位置に戻す（`DF-3`・`MR-3`・`RS-60`）。<br>`UF-36` は、`FR-057` が計算か出力の省略を定める項目の原値を `grs.passthrough` からの書き戻しの対象から外す。<br>`UF-36` は、編集の有無を問わず表 T-059 と表 T-764 に従って出力値を決める。<br>`UF-36` は、前回予定と番号 0 の `Baseline` を対応付け、担当のいる葉のタスクの `Assignment` に期間から求めた作業時間と均等割りの `Units` を書き、費用の出力を省く。<br>`UF-36` は、タスクの変換を `mspdi-tasks.ts` に、暦の変換を `mspdi-calendars.ts` に、XML の文字列と要素の木の変換を `mspdi-xml.ts` に委ねる。<br>`UF-36` は、子の並び（`EX-10`）を `mspdi-child-placement.ts` に、スロープの長さと拡張領域の枠（`EX-6`・`EX-8`）を `mspdi-slope-frames.ts` に、インポートしたタスクのタスクグループと所属（`FR-058`）を `mspdi-imported-task-groups.ts` に委ねる。<br>`UF-36` は、各ユニットが共有する要素の木の語彙と公開の入口と型を持ち、違反の型を再公開する。 | `FR-021`（`OW-2`）・`FR-057`（`OW-1`） |
| UF-273 | `DocumentCodec` | `mspdi-tasks.ts` | `pure` | `UF-273` は、MSPDI のタスクの要素と `Task` を相互に変換し、木の位置とアウトライン番号を対応付け、WBS を作り直す。<br>インポート時に、`UF-273` は表 T-762 に従って実績最終日（`actualStop`、`AT-141`）を含む日付を決める —— 進捗の要素の判定は `UF-321` が負い、エクスポート時の進捗の日付と期間は `UF-322` が負う。<br>エクスポート時に、`UF-273` は表 T-764 に従って状態別の日付、実績の長さ（`FR-011`）、残りの期間、完了率、カレンダーの指定を決め、子がある親タスクの担当名を `Contact` に書く。<br>`UF-273` は、割当の割合を作業資源の担当に配る（`EX-14`）。<br>出力する `Start` か `Finish` がインポート元の値と異なる場合も、`UF-273` は制約、期間、手動日程、余裕日数に `EX-11`・`EX-12` を適用する。 | — |
| UF-274 | `DocumentCodec` | `mspdi-calendars.ts` | `pure` | `MSPDI` の暦の要素と文書の暦を相互に写す —— 曜日・稼働時刻・例外日 | — |
| UF-321 | `DocumentCodec` | `mspdi-progress-reading.ts` | `pure` | `UF-321` は、インポート時に、MSPDI のタスクの進捗の要素から実績の日付を補い、表 T-762 の `MR-12`〜`MR-14` に従ってタスクを残すか除くかを判じる（CR-949）。 | — |
| UF-322 | `DocumentCodec` | `mspdi-progress-writing.ts` | `pure` | `UF-322` は、エクスポート時に、タスクの進捗の状態ごとに MSPDI に書く日付と期間を決める —— 表 T-764 の `EX-28`・`EX-32`・`EX-33` と表 T-059 の `DV-11`・`DV-19` に従う、`UF-321` の対（CR-949）。<br>`UF-322` は、材料資源と費用資源の割当の量・中断・再開を決め、書かない割当と、期間固定で書くタスクを見分ける（`EX-38`・`EX-39`・`EX-41`・`EX-53`、CR-971）。 | — |
| UF-289 | `DocumentCodec` | `saved-file-encoding.ts` | `pure` | 保存とエクスポートの形（表 T-024）ごとに、文書を書く字を作る —— 書く版の組、保存の形と拡張子、`MSPDI` の字、`GRS JSON` の字からプロジェクトの同じさを読む鍵（CR-921 で `UF-165` から移した）。<br>⚠️ 刻印（`PI-52`）は押さない —— 刻印を押した文書を `SingleHtmlShell` から受ける<br>保存の形は本コンポーネントの形式の名で受け、書く版の値は殻が渡す —— `FileGateway` の型を読まない（`FileGateway` から本コンポーネントへの辺が今あり、逆の向きは循環になる） | — |
| UF-293 | `DocumentCodec` | `opened-file-decoding.ts` | `pure` | `UF-293` は、開いたファイルを形式ごとに文書に変換し、読み込みを断る理由を返す。<br>`UF-293` は、同じ版の `GRS JSON` について、`UF-35` が `FR-382` に従って復旧した文書だけを復旧の候補とする。<br>状態の矛盾（`IMPS-388`）のとき、`GRS` は現在の文書を保つ。<br>`UF-293` は、MSPDI から実行可能なリンクを除き（`IV-25`）、起動時の文書のカスタムカラーを補う（`CV-3`、CR-921 で `UF-243` から移した）。<br>`UF-288` は、読み込みを断る理由を表 T-233 の理由に対応付ける（状態の矛盾は `RS-120`、新しい版の文書では `RS-64`）。 | — |
| UF-153 | `DocumentCodec` | `mspdi-xml.ts` | `pure` | XML の文字列と要素の木を相互に変える。<br>宣言に無い属性と、定義の無い実体参照を拒み（`FR-023`）、入れ子を明示のスタックで読み、UTF-8 の宣言と名前空間を置いて書く（`CN-5`） | — |
| UF-154 | `DocumentCodec` | `mspdi-child-placement.ts` | `pure` | エクスポートする要素の子を、交換相手のスキーマの `xsd:sequence` の順に置く（`EX-10`） —— 持ち回った子を届いた順で戻し、宣言の無い子を宣言された隣に付ける。<br>順の名簿（`pj15` だけが宣言する子の印を含む）を `mspdi-child-order.json` から持ち、`xsd:all` の親と名簿に無い親の子は届いた順に置く | — |
| UF-325 | `DocumentCodec` | `read-omissions.ts` | `pure` | MSPDI の行を文書の実体として読むとき、原稿 `_source/mspdi-read-omissions.json` が実体と要素名の組で指定する子要素を除き、同じ原稿の `omittedRows` に当たる行を見分ける（`IMPS-878`・`EX-41`）。<br>MSPDI と `GRS JSON` を読むときと MSPDI へ書くとき、名前が `GUID` で終わる要素を、同じ原稿の `keptGuidParents` の下の物のほかは除く（`IMPS-2451`・`EX-62`） | — |
| UF-155 | `DocumentCodec` | `mspdi-slope-frames.ts` | `pure` | スロープの長さを、`MSPDI` の拡張領域の枠と相互に写す（`EX-6`・`EX-8`） —— 枠の定義を 1 度だけ書く。<br>名簿（`mspdi-custom-fields.json`）の順に使われていない枠を探し、インポート元の枠を上書きせず、書けなければ告げ、読むときは `Alias` で名乗った枠だけを取る | — |
| UF-156 | `DocumentCodec` | `mspdi-imported-task-groups.ts` | `pure` | インポートしたタスクの WBS の木から、タスクグループと所属を作る（`FR-058`）。<br>子を持たないタスクにはタスクグループを作らず親のタスクグループへ載せ、`maxGroupDepth` の深さで止めて、深いタスクは最も深い祖先のタスクグループへ載せ、1 回の読み込みの中だけで使う仮の ID を、タスクの UID から作る —— `UF-165` が、仮の ID を版 4 のランダムな UUID（`AT-51`、`IMPS-2450`）に替える | — |
| UF-37 | `DocumentCodec` | `embedded-html-codec.ts` | `semi-pure-mutable` | `GRS HTML` のエクスポートと、埋め込まれた文書の取り出し | `FR-067`（`OW-2`）・`FR-366`（`OW-2`） |
| UF-38 | `DocumentCodec` | `app-shell-source.ts` | `—` | `AppShellSource` の宣言（`IF-8`） | — |
| UF-39 | `ImageExporter` | `image-exporter.ts` | `semi-pure-mutable` | `CP-21` の残り | `FR-025`（`OW-2`）・`FR-343`（`OW-2`） |
| UF-40 | `ImageExporter` | `rasterizer.ts` | `—` | `Rasterizer` の宣言（`IF-6`） | — |
| UF-41 | `FileGateway` | `file-gateway.ts` | `semi-pure-mutable` ／ `non-pure` | `CP-22` の残り | `FR-060`（`OW-2`）・`FR-344`（`OW-2`） |
| UF-42 | `FileGateway` | `file-store.ts` | `—` | `FileStore` の宣言（`IF-3`） | — |
| UF-294 | `FileGateway` | `file-gateway-results.ts` | `pure` | 書き出しと開くことの結果と断りの形を作る —— 書いた結果・開いた文書・断りの理由・同じ文書かと書く先が既にあるかの判じ・往復できる形か・字とバイト列（CR-921 で `UF-41` から移した） | — |
| UF-45 | `ClipboardGateway` | `clipboard-gateway.ts` | `non-pure` | `CP-24` の残り | — |
| UF-46 | `ClipboardGateway` | `clipboard.ts` | `—` | `Clipboard` の宣言（`IF-5`） | — |
| UF-47 | `SingleHtmlShell` | `single-html-shell.ts` | `non-pure` | 起動と結線（順序は 表 T-077）、埋め込みの入れ物、公開点を置くこと、`AppShellSource` の実装。<br>`Scrollbars` の太さを測る見えない箱を作って画面に置いたままにし、見張りは `UF-48` に渡す（`FR-051` の 表 T-447 の `IMPS-2084`）—— ⚠️ 本ユニットは読み込むと起動が走り、試験から読めないので、見張りの中身を持たない | `NFR-011`（`OW-2`） |
| UF-48 | `SingleHtmlShell` | `frame-loop.ts` | `non-pure` | 現在値の保持 —— 保存しない画面とセッションの値は、セッションの現在値（`PI-39` の `ScreenSession`）1 つとして持つ。<br>出来事は 1 本の送り口 `sendToSession` だけを通し、待ち行列から 1 つずつ取り出して `advanceScreenSession` で 1 段進めて参照を差し替え、返った副作用を `UF-123` の実行に渡し終えてから次を取り出す —— `SF-6` ・ `SF-7` ・ `SF-11`。<br>フレームの 1 周期のモジュールを 1 度だけ結ぶ —— 表 T-078 の契機（入力・寸法・押し続け・渡された文書・ファイルのドロップ）を受け持ちの兄弟へ渡し、兄弟は閉包の値を、本ユニットが 1 度だけ作る手の束（`FrameLoopHands` ・ `FrameLoopParts`）から読む。<br>`SnapshotSource` の実装、`Agent API` の有効の記憶（`FR-065`）、通知を上げる 1 本の口（`FR-076`）とファイルの失敗をそこから告げること、全画面表示をブラウザーに求めることと、ブラウザーが告げた全画面表示の変化を 表 T-206 の `S-99f` へ写すこと（`FR-071`）。<br>⭐ 全画面表示の求めは、入口の入力（表 T-078 の `FT-1`）を受けたその呼び出しの中で、フレームを待たずに出すこと（MUST） —— ブラウザーは利用者の操作による活性の中で出された求めしか受け付けず、活性をどこまで持ち越すかはブラウザーごとに違うので、入力を受けた呼び出しの中で出すことだけが、どのブラウザーでも活性の中にある。<br>入力の受け取りは `input-reception.ts` に、入力の文脈は `input-context-collection.ts` に、動作は `action-carry-out.ts` に、シェルが答える入口は `shell-answers-on-entry-release.ts` に、書き込みの門は `document-write-gate.ts` に、フレームの走行は `frame-run.ts` に、エクスポートの絵は `export-scene.ts` に、ウィンドウの状態は `tool-windows-hold.ts` に、検索の飛びは `search-hit-jump.ts` に、告げる理由と問いは `outcome-notifications-and-questions.ts` に、セッションの問い合わせは `AdvanceScreenSession` の `session-readings.ts` に、遅延診断の保持は `delay-diagnosis-hold.ts` に、ポインターの下は `under-pointer-hold.ts` に、押しは `pointer-press-hold.ts` に、パレットの置き場は `command-palette-place.ts` に、描いた絵の使い回しは `drawn-picture-hold.ts` に、掴んだタスクグループの端のスクロールは `task-group-grab-scroll.ts` に、宿主の時計の読みは `clock-readers.ts` に、ポインターの形は `pointer-shape.ts` に、掴んで動かす間の先の描画は `held-press-preview.ts` に、ブラウザーに残す値の読み書きは `browser-stored-values.ts` に、操作の記録は `interaction-record.ts` に、表示の場所は `view-place.ts` に、時間でフレームを起こす待ちは `frame-clock-wakes.ts` に、名前付けと入力欄の出来事は `field-entry.ts` に、文書のファイルの流れは `document-file-flow.ts` に、透かしの解除の門は `watermark-unlock.ts` に、縦軸のズームの天井の使い回しは `task-group-band-ceiling-cache.ts` に、コピーと貼り付けは `copy-and-paste.ts` に問う。<br>削除が負う問いを立てるかは `EditDocument`（`PI-9`）に問い、告げ方（`NT-7`）だけを添える。<br>`Scrollbars` の太さの測りの箱の中身の箱の大きさを見張り、太さを確定させ直して知らせる（`FR-051` の 表 T-447 の `IMPS-2084`）。<br>兄弟が共有する型と手の束を持ち、外で import する側のために兄弟の名を出し直す | `FR-100`（`OW-2`）・`NFR-010`（`OW-1`） |
| UF-157 | `SingleHtmlShell` | `pointer-shape.ts` | `non-pure` | 指している掴み代に応じて、表 T-269 のポインターの形を描いて返す（`IN-2`・`FR-106`） —— 形の選び方は 表 T-266 の欄から読み、押している間は押した点の形を保ち（`PK-8` の掴み代を引き始めた後は `PK-19`、`IMPS-2023`）、依存線を構えているあいだは形を出さない | `FR-106`（`OW-1`） |
| UF-158 | `SingleHtmlShell` | `held-press-preview.ts` | `semi-pure-mutable` | 掴んで動かす間、離したときの結果を先に描く文書と依存線を作る（表 T-023d・`PTD-3`・`PTD-5`・`FR-009`） —— 先に描く掴みの行を持ち、範囲選択の矩形を求め、保持中の文書から 1 度だけ当てる。<br>拒まれた引きは描かない | — |
| UF-159 | `SingleHtmlShell` | `browser-stored-values.ts` | `non-pure` | ブラウザーに残す値（表 T-206 の `S-99`〜`S-99c`）を読み書きし、GRS リセット（`01-04-requirements.md` の `FR-153`）では同書の 表 T-345 が「消す」とする鍵を消す —— 起動時の画面の言語と `Agent API` の記憶を読む（`FR-038`・`FR-065`）。<br>起動時に、主の修飾キーをブラウザーの答えから決める（`FR-038` の 表 T-685 の `IMPS-2420`）。<br>鍵に共通の接頭辞を付け、読めない値は無いものとし、書けないときは何もしない。<br>⭐ 消すときも、共通の接頭辞で `GRS` の鍵を見分け、ほかの鍵に触れない（同表の `WP-6`） | `FR-153`（`OW-1`） |
| UF-160 | `SingleHtmlShell` | `interaction-record.ts` | `non-pure` | 操作の記録（`FR-102`）の行を上限（`S-207`）の中に溜め、終わりにクリップボードへ渡す —— 入力・フレーム・完了の行（`IR-1`〜`IR-3`）を綴る。<br>文書の中身は記録せず、隠れたパレットの最小化を覚える | `FR-102`（`OW-2`） |
| UF-161 | `SingleHtmlShell` | `view-place.ts` | `non-pure` | 表示の場所（`OP-10`）を決める —— 保存された場所があればそれを使い、無ければ全体表示（`FR-055`）を 1 度だけ解いて保つ（表 T-071a の `CE-2`）。<br>起動見本から始めたかを覚え、画面の寸法が変われば解き直し、別の文書が来たら忘れる。<br>起動見本の場所で描いているあいだにエクスポートする文書へ、その場所を載せる（`OP-10`）<br>全体表示が選んだ深さと、表示の場所を当てた文書設定の物を、中身が同じあいだ前と同じ物で返す（表 T-071a の `CE-3`）<br>場所の決まりとズームの段と上下限（`S-96`〜`S-98`、`zoomStepAndBounds`）は `UF-286` が負い、本ユニットは解いた場所を保って `UF-286` を呼ぶ（CR-921 の波 2b） | — |
| UF-163 | `SingleHtmlShell` | `frame-clock-wakes.ts` | `non-pure` | 時間が来たことでフレームを起こす待ちを計る（表 T-078 の `FT-4`） —— 説明の待ち（アイコンは `EZ-2`、タスクは `EZ-6`）・倍率の告げの期限（`SE-3`）・押し続けの繰り返し（`FR-018`）。<br>1 回ごとに次を仕掛ける | — |
| UF-164 | `SingleHtmlShell` | `field-entry.ts` | `non-pure` | 名前付けと入力欄の領域（表 T-292）の出来事を、面と機械の間で運ぶ —— 焦点の求めと再試行（`MK-13`・`IN-5a`・`IN-5b`）、知らせの汲み出し（`IF-9`）、確定の書き込み（`SK-19`）。<br>状態を読む前に知らせを汲み、動いた選択も求めを取り下げる | — |
| UF-165 | `SingleHtmlShell` | `document-file-flow.ts` | `non-pure` | 文書のファイルの流れ（表 T-290）—— 開く・保存する・エクスポートする・渡された文書とドロップされたファイルをインポートする —— をファイルの門を通して運ぶ。<br>開く前に検証して使えない日付のタスクを落とし（`FR-023`）、開き方・合流の対応・上書きの問いの答えを待ち（`QN-4`・`QN-5`・`OP-3`・表 T-032a）、失敗を 表 T-233 の理由で告げる<br>開く流れは `UF-277` が負い、本ユニットは保存とエクスポートと修正の束の保持を負う。<br>MSPDI から作ったタスクグループの仮の ID を、ランダムな ID に替える（`IMPS-2450`）。<br>束が履歴に立っているかの判じは `UF-4` が負う。<br>書く字は `UF-289` が作り、告げる理由は `UF-288` が選ぶ（CR-921） | — |
| UF-277 | `SingleHtmlShell` | `document-open-flow.ts` | `non-pure` | 文書のファイルを開く流れ（表 T-290） —— 選んだ・落とした・渡されたファイルを読み、インポートの拒みと報告を告げ、開いた文書・取り込んだ文書・置き換えた文書を手に渡し、開き直す | — |
| UF-166 | `SingleHtmlShell` | `watermark-unlock.ts` | `non-pure` | 透かしの解除の門（`FR-020`・`U-60`） —— 答えの SHA-256 を求め、記憶の値（`S-99c`、無ければ `S-101`）と照らすことを `CP-50` に問う。<br>SHA-256 を求められない環境では、答えを照らさず、`U-60` を合わない答えのときと同じく開いたままにし、`U-60` が開いている間だけ、行の無い理由の落ち先の `RS-15` を告げる（`FR-076` の `IMPS-1126`） —— 合う・合わないを決めていないので、`RS-41`（合わない答え）は告げない | — |
| UF-167 | `SingleHtmlShell` | `task-group-band-ceiling-cache.ts` | `non-pure` | 縦軸のズームの天井（`FR-016`、`taskGroupBandCeilingOf`）を、帯を変えない入力のあいだ使い回す（表 T-071a の `CE-4`） —— 帯を変えない設定の列（縦の倍率と表示の位置）は鍵から外す<br>`isSameBandSettings`・`isSameBand`・`heldCeilingOf` は殻が保持する帯の値を比べる純粋な関数なので、`UD-6` で本ファイルに残す（BGQA102） | — |
| UF-168 | `SingleHtmlShell` | `copy-and-paste.ts` | `non-pure` | 選んだタスクグループかタスクをコピーし、コピーしたものを貼る命令を作る（`FR-033`・`SK-4`・`SK-5`・`DU-2`） —— 重ねの上限を超える貼り付けは告げて止め、貼る先が 2 つ以上なら貼らない | — |
| UF-123 | `SingleHtmlShell` | `session-effects.ts` | `non-pure` | ステートマシンが返した副作用を、返った順に 1 つずつ種類ごとの実行へ渡すこと（`runSessionEffects`）と、その実行の表の型（`EffectRunners` —— 副作用の種類の全数を 1 つ残らず求める。<br>全数は 表 T-280 ・ 表 T-286 ・ 表 T-289 ・ 表 T-290 ・ 表 T-292 ・ 表 T-293 の状態遷移表の升）と、シェルの副作用の手の表（どの手が各副作用を実行するか —— `screenEffectHandsOf` ・ `effectRunnersOf`）、まだ結線していない領域の種類の置き場（`unwiredEffect` —— 呼ばれたら投げる。<br>シェルはその領域の出来事を送らないので届かない）。<br>セッションの出来事の待ち行列（`sessionQueueOf` —— 送り口と番と、あふれの記録 —— `SF-11`）と、出来事を送ってから、その出来事が残した値を読むかフレームを求めて進む副作用（`raiseNotification` ・ `storeScreenLanguage` ・ `askBrowserForFullScreen` ・ `readDocumentFile` ・ `writeDocumentFile` ・ `handInteractionRecordToClipboard` ・ `storeAgentApiEnabling` ・ `repeatHeldEntry` ・ `writeProgressStep` ・ `carryOutOwedAction` ・ `issueDelayFixBundle` ・ `issueBaseChangeCommand` ・ `issueCalendarCommand` ・ 表のウィンドウの絞り込みを外す 2 つ）を、待ち行列の番として積むこと | — |
| UF-188 | `SingleHtmlShell` | `agent-api-relay-link.ts` | `non-pure` | 取次が配ったページで、`Agent API` が有効であり URL の断片に鍵があるあいだだけ、同じ origin の WebSocket で取次へ繋ぎ、届いた呼び出しを `answerRelayedCall` へ渡して答えを返す（表 T-035 の `AG-12` の ② ⑦、`_assets/design-mcp-relay.md` の 3.2） —— 無効になれば閉じる。<br>繋ぐ・待つ・繋ぎ直す・諦めるを決めるのは `_assets/tbl-state-machines.md` の 表 T-296 の `agentApiRelayLinkStateMachine` であり、本ファイルは、いまの WebSocket と待ちのタイマーだけを持ち、開いた・閉じた・待ちが明けたをその出来事にして送る | — |
| UF-195 | `SingleHtmlShell` | `delay-diagnosis-report-window.ts` | `non-pure` | 遅延診断レポートの窓の入口に答える —— 表と枠の入口は窓の値へ、`IC-108` はクリップボードへ、`IC-140` は `.md` のファイルへ（`01-04-requirements.md` の 表 T-346）。<br>修正案の行を、診断と選んだ修正案が同じあいだ使い回す（表 T-071a の `CE-13` —— 覚えの置き場は `UF-227` が作る） | — |
| UF-200 | `SingleHtmlShell` | `resource-list-window.ts` | `non-pure` | 担当リストのウィンドウの入口に答える —— 表と枠の入口はウィンドウの値へ（`01-04-requirements.md` の 表 T-370） | — |
| UF-197 | `SingleHtmlShell` | `parent-task-hold.ts` | `non-pure` | 親タスク表示の入切（`S-484`、`IC-141`）と、描く家族の持ち主（`FR-135`）と、混ざった選択の 2 択（表 T-234 の `QN-12`、表 T-351 の `PTL-13`・`PTL-14`）を持つ —— 親の答えは文書が変わったときだけ求め直す（表 T-071a の `CE-10`） | — |
| UF-198 | `SingleHtmlShell` | `shown-tasks-hold.ts` | `non-pure` | 文書が持つ 3 つの表の表示の列と日程抽出（`_assets/tbl-settings.md` の 表 T-203 の `S-635`・`S-636`・`S-637`）から `Task Group Lanes` に描くタスク（積）を作り、文書と画面に合わせて保つ（表 T-353） —— 文書から消えた行の値を捨て（`TV-2`）、作ったタスクを判定から外し（`TV-7`・`TV-13`）、飛ぶ先を描くものに入れ（`SJ-0`）、「表示」に戻った行のタスクのタスクグループを展開し（`TV-6`）、文書を置き換えたら置き換えた文書の値に替え（`TV-9`）、描く集合を絵へ渡し（`TV-1`・`TV-3`）、Agent API の読み書き（`AM-26`・`AM-27`）に応える<br>表の表示の列と、写して動かす間の作ったタスクと、描く `Task` の集合を、鍵が同じあいだ使い回す（表 T-071a の `CE-11`・`CE-12`・`CE-8`）<br>描くタスクと戻す表示の決まりは `UF-284` が負い、本ユニットは値を保って `UF-284` を呼ぶ（CR-921） | — |
| UF-223 | `SingleHtmlShell` | `page-log.ts` | `non-pure` | ページの段つきの記録（`error`・`warn`・`info`）をブラウザーのコンソールへ書く。<br>作成者が AI エージェントの変更を元に戻したとき（`UC-013`）と、文書のファイルを読み書きする途中で壊れたときを書く。<br>セッションの出来事の待ち行列のあふれ（`SF-11`）を段 `error` で書く | — |
| UF-224 | `SingleHtmlShell` | `clock-readers.ts` | `semi-pure-mutable` | フレームループの周期が読む宿主の時計 —— 今日・書いた時刻・その場の時刻・標準時の時差・単調な ms —— を読む | — |
| UF-225 | `SingleHtmlShell` | `outcome-notifications-and-questions.ts` | `non-pure` | 兄弟が共有する問いと告げ方を持ち、上書きの問いを問う手を作る<br>理由と問いの選び方は `UF-288` が負う（CR-921 で本ユニットから移した） | — |
| UF-227 | `SingleHtmlShell` | `tool-windows-hold.ts` | `non-pure` | 表 T-335 のウィンドウ（ヘルプ・検索パネル・遅延診断レポート・担当リスト・休日設定）の状態を持ち、押し・掴み・列の幅・打った語・閉じる・`Esc` の段に合わせて動かす（`WB-6`・`WB-8`・`WB-9`・`SV-14`・`SV-18`・`RO-1`・`RW-1`）<br>置き場と表示の移り変わりの決まりは `UF-285` が負い、本ユニットは状態を保って `UF-285` を呼ぶ（CR-921） | — |
| UF-228 | `SingleHtmlShell` | `search-hit-jump.ts` | `non-pure` | 検索の当たり（表 T-332）へ飛ぶ —— 押して離したセルから当たりを求め、表示の書き込みと選択を出し、描いていない的は次の絵で置き直す（`SJ-0`〜`SJ-10`・`AM-16`） | — |
| UF-229 | `SingleHtmlShell` | `task-group-grab-scroll.ts` | `non-pure` | タスクグループを掴んで運ぶ間（`HF-15`）、端で巻いたスクロールをフレームの値として持ち（`WS-2`）、離したときに 1 度だけ書く（`S-597`・`S-598`）<br>`turnedGrabScrollPlace` は殻の書き込みの門（`placeWithTop`）を読む純粋な関数なので、`UD-6` で本ファイルに残す（BGQA102） | — |
| UF-230 | `SingleHtmlShell` | `drawn-picture-hold.ts` | `non-pure` | 文書全体の割り付け（`documentLayoutOf` が作る `DocumentLayout`）と描くものの形（`scheduleGeometryOf` が作る `ScheduleGeometry`）を、絵が読むものが同じあいだ使い回し、フレームの表示位置へ平行移動して絵 1 枚（`layoutInView` と `geometryInView`、表 T-064 の `PI-5`・`PI-6`）にする（表 T-071a の `CE-1`）—— 状態日と表示位置だけの違いは割り付けを作り直さない | — |
| UF-231 | `SingleHtmlShell` | `command-palette-place.ts` | `non-pure` | コマンドパレットの置き場（`FR-053`）を持つ —— 引いた分だけ動かし、窓の中へ戻し、押しが中断したら押した時の角へ戻す | — |
| UF-232 | `SingleHtmlShell` | `pointer-press-hold.ts` | `non-pure` | 押している間の押し（`CS-2`・表 T-289）と、その押しの間に `held-press-preview.ts` が作ったプレビュー（表 T-023d）を持つ | — |
| UF-233 | `SingleHtmlShell` | `delay-diagnosis-hold.ts` | `non-pure` | 最後の遅延診断の結果（`FR-130` の `IMPS-2401`）を、開いている文書を置き換えるまで持ち、診断の表示（`S-445`）を入口で出し入れする —— 印を操作したタスクを外し、窓の行を指し（`RW-19`）、実行の後に出した直しの提案を外す（`RW-16`・`FR-155`）<br>持つ結果はキャッシュではない（表 T-071b の `NC-5`）<br>保持した結果を移す決まりは `UF-287` が負い、本ユニットは結果を保って `UF-287` を呼ぶ（CR-921） | — |
| UF-234 | `SingleHtmlShell` | `under-pointer-hold.ts` | `non-pure` | ポインターの下にあるもの —— 点・面の UI パーツ・掴み・説明の的（`EZ-2`・`IN-3`）—— を、入力ごとに 1 回の歩きで求めて持つ（表 T-023d）<br>当たり判定の索引を、描いた形と送った先の印が同じあいだ使い回す（表 T-071a の `CE-7`） | — |
| UF-235 | `SingleHtmlShell` | `input-reception.ts` | `non-pure` | 入口の入力（表 T-078 の `FT-1`）を 1 つ受けて表 T-283 の段の順に 1 度だけ消費し、押しの始まりと終わりを受け持ちの兄弟へ配り、フレームを負うかとブラウザーの既定の動作を止めるか（`IN-4a`）を同じ段の読みで答える。<br>`Esc` の段は `escapeTarget` で決めて 1 段 1 行で送る（表 T-283）。 | — |
| UF-236 | `SingleHtmlShell` | `input-context-collection.ts` | `non-pure` | 翻訳器へ渡す入力の文脈（`PI-18` の `InputContext`）を、フレームの値と保持している値から 1 つの入力に 1 度だけ集める<br>`zoomContextOf` は殻のフレームの値（`FrameValues`）を読む純粋な関数なので、`UD-6` で本ファイルに残す（BGQA102） | — |
| UF-237 | `SingleHtmlShell` | `action-carry-out.ts` | `non-pure` | 翻訳器が返した動作（表 T-036）を運ぶ —— 文書の変更・「元に戻す」・ファイルの求め・コピー・全画面などを門と流れと副作用へ渡し、作ったものの上に立ち、プロパティパネルに選択を見せる（`FR-072`） | `FR-068`（`OW-2`）・`FR-367`（`OW-2`）・`FR-368`（`OW-2`） |
| UF-238 | `SingleHtmlShell` | `shell-answers-on-entry-release.ts` | `non-pure` | 離したときに定まった入口・答え・書式（表 T-109）のうち、シェルが自ら答えるものに答える —— 言語・ヘルプの言語・パレットの最小化・操作の記録・節目の一覧・新規・GRS リセット・開き方と合流の答え・検索パネルの入口（`SV-1`・`SV-3`・`SV-7`）・休日設定の窓の入口（`WC-11`）・遅延診断の入口へ振る | — |
| UF-239 | `SingleHtmlShell` | `document-write-gate.ts` | `non-pure` | 文書への書き込みと差し替えを書き込みの門（`WS-2`・`WS-6`・`WS-7`・表 T-230）を通して運ぶ —— 保持している文書を持ち、門の拒みを告げ（表 T-233）、表示の場所の書き込み（`OP-10`）も同じ門に通し、書いた後に選択とプレビューを文書に合わせ、変更を見張り手へ届ける（`HS-12`） | — |
| UF-240 | `SingleHtmlShell` | `frame-run.ts` | `non-pure` | 表 T-078 の契機でフレームを 1 回走らせる —— 寸法が定まってから（`BO-1`）表 T-068 の絵を同じ読み（`ScreenViewReadings`）で組んで描き手へ渡し、次のフレームに負うもの（見せる位置・焦点）を返す。<br>ズームの入口が端にあるかの答えを、鍵が同じあいだ使い回す（表 T-071a の `CE-6`）<br>別の文書に差し替えた後か、全体表示の絵と違う倍率を書いた後、描く前に入力が届いたとき、フレームを先に走らせる（表 T-230 に続く文と `OP-10`）<br>画面の矩形とレイアウトと幾何をフレームの先頭で 1 回だけ計算して描き手へ配る（CR-921 で `CP-25` の責務の欄から移した） | `NFR-002`（`OW-4`）・`NFR-003`（`OW-4`） |
| UF-241 | `SingleHtmlShell` | `export-scene.ts` | `non-pure` | エクスポートの絵（`FR-080`・`EP-11`・`EP-12`）を、画面と同じ読みで組む | — |
| UF-206 | `SingleHtmlShell` | `beneath-picture-hold.ts` | `non-pure` | 下の絵の断片の並びを、断片を組んだフレームの表示位置（錨）と組む範囲（`NFR-002` の 表 T-743 の `IMPS-2053`）と一緒に覚え、絵が読むものが同じあいだ使い回す（表 T-071a の `CE-5`、`IMPS-2054`）。<br>表示位置だけが動いたフレームでは、錨からの平行移動の量と、フレームごとに組む断片（`IMPS-2053` が ①〜⑤ に挙げる断片だけ）だけを `SvgRenderer` に組ませ、`IF-1` へ渡す。<br>本ユニットは、`NFR-002` の 表 T-743 の `IMPS-2082` の組み直す契機の ⓐ（読むものが変わった、画面の領域を含む）を自分の鍵で判じ、ⓑ（描く範囲が組む範囲を出る前・ズーム）は `SvgRenderer` の `beneathPictureShiftOf`（表 T-064 の `PI-19`）の答えに従う。<br>本ユニットがズームの設定の名（`S-75` の `dayWidthPx` と `S-628` の `verticalZoom`）を知るのは、ズームの設定と、ズームの設定で作り直した配置と幾何だけが変わったフレームを、ⓐ と ⓑ に分けるためである —— ズームであるかを判じるのは `SvgRenderer`（`UF-254`）であり、本ユニットではない。<br>どちらかが当たるフレームで、本ユニットは断片を組み直して錨を置き直す。<br>指の位置は鍵から外し、絵が指から読むもの（`beneathPointerReadingOf`）を鍵に入れる<br>`keysOf`・`stillChangeOf`・`isSameFrameKey` は殻の比べの関数（`isSameData` ほか）で作り直しを省く純粋な関数なので、`UD-6` で本ファイルに残す（BGQA102） | — |
| UF-49 | `DomSvgSurface` | `dom-svg-surface.ts` | `non-pure` | `CP-26` —— `IF-1` を画面に実装する。<br>下の絵の断片を鍵ごとに 1 つの子の要素として持ち、文字列が前と違う断片だけを差し替え、並びから消えた断片を外す（表 T-071a の `CE-14`）。<br>層と座標の組ごとに入れ物を 1 つ持ち、平行移動の量が変わったフレームは入れ物の `transform` の属性だけを書き換える（`IMPS-2053`・`IMPS-2054`）。<br>重ねの絵を、下の絵の手前に載せる | — |
| UF-50 | `DomInputSource` | `dom-input-source.ts` | `non-pure` | `CP-27` | — |
| UF-51 | `FileSystemAccessFileStore` | `file-system-access-file-store.ts` | `semi-pure-mutable` ／ `non-pure` | `CP-28`<br>次の関数は純粋だが、`UD-6` で本ファイルに残す（BGQA102、CR-921 の波 2b）。<br>ブラウザーの値を読む 6 個 —— `isDismissal`・`isDenial`・`whyOf`（`DOMException` の名）、`countDroppedFiles`・`firstDroppedFile`（`DataTransferItem` の種 `file`）、`openedStateOf`（`PermissionState` の綴り）。<br>殻の生成表と選ぶ窓の形を読む 4 個 —— `chooserPlaceOf`・`saveChooserOptionsOf`・`saveFileTypesFor`（選ぶ窓の選択肢の形と、本ファイルに置く生成表 `NOT_STORED_FILE_CHOOSER_ID`（CR-619））、`mediaTypeOfFileName`（本ファイルに置く生成表 `MEDIA_TYPE_OF_EXTENSION`（CR-768））。<br>`fault` は、本ファイルの断り（`FileStoreFault`）を組み立てるだけの関数であり、`fault` だけを内へ出しても本ファイルは純粋な関数と非純粋な関数を持ち続けるので残す | `NFR-017`（`OW-4`） |
| UF-53 | `BrowserClipboard` | `browser-clipboard.ts` | `non-pure` | `CP-30` | — |
| UF-54 | `CanvasRasterizer` | `canvas-rasterizer.ts` | `semi-pure-mutable` | `CP-31` | — |
| UF-55 | `Selection` | `selection.ts` | `pure` | `CP-32` | `FR-081`（`OW-1`） |
| UF-57 | `Document` | `document.ts` | `pure` | `CP-34` | `FR-396`（`OW-1`） |
| UF-58 | `ScreenRegions` | `screen-regions.ts` | `pure` | `CP-35` | `FR-051`（`OW-2`） |
| UF-59 | `ScreenState` | `screen-state.ts` | `pure` | `CP-36` | — |
| UF-60 | `ScreenRenderer` | `screen-renderer.ts` | `pure` | 同じコンポーネントのほかのファイルを束ねて公開し、画面の言語とヘルプの言語を運ぶ（`FR-038`） | `FR-029`（`OW-3`）・`FR-038`（`OW-3`）・`FR-380`（`OW-3`）・`FR-381`（`OW-3`） |
| UF-61 | `ScreenRenderer` | `screen-frame.ts` | `pure` | `App Header`・`Panel Divider`・`Scrollbars` の割り付け（`FR-051` / `FR-052`）、`Scroll Thumb` が表す全体の測り（`GR-21` —— 内容の範囲といま見えている範囲の和。<br>押した時点の全体を保つのは値を持つ `SingleHtmlShell` である）と、全画面表示かどうか（表 T-206 の `S-99f`）を記述へ運ぶこと（`FR-071`）。<br>⚠️ 画面を広げるのはブラウザーであり、本ユニットは全画面表示のために割り付けを変えない | `FR-052`（`OW-2`） |
| UF-62 | `ScreenRenderer` | `app-header-items.ts` | `pure` | `Branding` の字と押した先の所（`FR-051` の 表 T-349）・`Project Title`（`FR-035`）・`Opened File Name` と `File Saved At`（`FR-101`）・`Agent API` が有効であることの表示（`FR-065`）・画面の言語の切替（`FR-038`）。<br>⚠️ **`FR-101` の「名前を時刻の上に置く」は本ユニットの責務ではない** —— 本ユニットは名前と時刻と大きさの 3 つの値を運ぶだけであり、**順序を運ぶ欄を持たない**。<br>上下の関係を負うのは `UF-104` である | — |
| UF-63 | `ScreenRenderer` | `task-group-panel.ts` | `pure` | `Task Group Panel` と `Task Group Title Tree`（`FR-085` / `FR-005` / `FR-098`） | `FR-098`（`OW-2`）・`FR-306`（`OW-2`）・`FR-307`（`OW-2`） |
| UF-64 | `ScreenRenderer` | `properties-panel.ts` | `pure` | `Properties Panel`（`FR-006` / `FR-072`）の入口 —— 選んだ対象から欄の群を選び、項目の名・値の字・入口の型を兄弟に共有する。<br>欄の群ごとの記述は `UF-262`〜`UF-267` が組む | `FR-006`（`OW-2`）・`FR-072`（`OW-1`） |
| UF-262 | `ScreenRenderer` | `task-fields.ts` | `pure` | `Properties Panel` のタスクの欄の記述 —— 表 T-016 の入力の型ごとの入口と字、担当の選び（`FR-099`）、親の欄 | — |
| UF-263 | `ScreenRenderer` | `dependency-fields.ts` | `pure` | `Properties Panel` の依存の欄の記述 —— 先行と後続の端、依存の種類、ラグの字と打った字の読み（`FR-009`） | — |
| UF-264 | `ScreenRenderer` | `document-settings-fields.ts` | `pure` | `Properties Panel` の文書の設定の欄の記述 —— テーマ色・親タスクの進捗の許容・全体表示期間・表示の幅・基準日・文書の情報・段で変える値・全体日程シフト（`FR-159`） | — |
| UF-265 | `ScreenRenderer` | `time-zone-fields.ts` | `pure` | `Properties Panel` のタイムゾーンの欄の記述（`FR-156`、表 T-376） —— 基準のタイムゾーンを変える問いと答え、追加のタイムゾーン、時刻のずらし | — |
| UF-266 | `ScreenRenderer` | `read-only-settings-fields.ts` | `pure` | `Properties Panel` の読むだけの欄の記述 —— 画面・キャンバス・表のウィンドウの今の値を、群ごとに字にする | — |
| UF-267 | `ScreenRenderer` | `color-fields.ts` | `pure` | `Properties Panel` の色の欄の記述（表 T-017b の `CV-9`、`FR-041`） —— パレット色・テーマ色に従う色・カスタムカラーの入口と、色の名の語 | — |
| UF-65 | `ScreenRenderer` | `command-palette.ts` | `pure` | `Command Palette`（`FR-053` / `FR-083`） | `FR-078`（`OW-2`） |
| UF-66 | `ScreenRenderer` | `open-modals.ts` | `pure` | 重ねて開く面（定義は 表 T-028 の `IN-4`）—— `FR-036` / `FR-074` / `FR-088` | `FR-036`（`OW-2`）・`FR-074`（`OW-2`） |
| UF-67 | `ScreenRenderer` | `notifications.ts` | `pure` | 通知と確認（`FR-076`。<br>作法は 表 T-037）<br>立っている通知（`PI-39` の `ScreenSession`）から描く通知の形を作る（CR-921 で `UF-226` から移した） | `FR-076`（`OW-2`） |
| UF-69 | `ScreenRenderer` | `tooltips.ts` | `pure` | ツールチップ（`FR-029` / `FR-037` / `FR-092`） | `FR-037`（`OW-1`） |
| UF-180 | `ScreenRenderer` | `search-window.ts` | `pure` | `Search Window`（`U-64`）の中身 —— タイトルバー・入力欄・出している表とその固定 | `FR-151`（`OW-2`） |
| UF-181 | `ScreenRenderer` | `search-table-filters.ts` | `pure` | 検索の表に列のフィルターと並べ替えを当て、列ごとの値の一覧を返す（表 T-330 の `SV-7`・`SV-8`） | — |
| UF-189 | `ScreenRenderer` | `window-box.ts` | `pure` | ウィンドウ（`01-04-requirements.md` の 表 T-335）の箱を、5 つのウィンドウに 1 か所で求める —— 既定と覚えた位置、範囲への収め、最小化と最大化の箱、タイトルバーの帯と縁を引いた後の箱（`WB-8`・`WB-9`、表 T-023d の `GR-24`・`GR-25`） | — |
| UF-193 | `ScreenRenderer` | `table-window.ts` | `pure` | 表を持つ 3 つのウィンドウ（`Search Window`・`Delay Diagnosis Report`・`Resource List`）に共通の部分 —— 列の見出しと幅、1 つだけ開く列のフィルターとその中身、並べ替え、タイトルバーの入口（表 T-330 の `SV-7`・`SV-8`・`SV-18`、表 T-335 の `WB-7`） | — |
| UF-194 | `ScreenRenderer` | `delay-diagnosis-report.ts` | `pure` | `Delay Diagnosis Report`（`U-66`）の中身 —— タイトルバー・`IC-140`・`IC-108`・入力欄・まとめ・表 T-347 の表（表 T-346）と、コピーとエクスポートの文字列とファイルの名（`RW-6`・`RW-7`）<br>修正案と修正の記録の表は `UF-258` が組む<br>レポートの窓が開いているか、`IC-140`・`IC-108` の押しの答え、保持した結果から窓の値を組むこと（CR-921 で `UF-233` から移し、文書の設定は殻が渡す） | — |
| UF-258 | `ScreenRenderer` | `delay-fix-tables.ts` | `pure` | `Delay Diagnosis Report`（`U-66`）の修正案と修正の記録の表（`FR-155`、表 T-374） —— 列と行と絞り込み、修正方法の歩み、修正の記録の TSV と Markdown の節 | — |
| UF-285 | `ScreenRenderer` | `tool-window-arrangement.ts` | `pure` | 表 T-335 のウィンドウの置き場と表示を、押し・掴み・列の幅・打った語・閉じる・`Esc` の段・外の押しの後へ移す（`WB-6`・`WB-8`・`WB-9`・`SV-14`・`SV-18`・`RO-1`・`RW-1`、CR-921 で `UF-227` から移した）<br>殻と描き手が読むツールウィンドウとパネルの面の名を持つ（CR-921 で `UF-226` から移した） | — |
| UF-199 | `ScreenRenderer` | `resource-list.ts` | `pure` | `Resource List`（`U-49`）の中身 —— タイトルバー・タイトルバーの下の 1 行（`IC-63` 〜 `IC-66` と入力欄）・表 T-371 の表とその固定（`01-04-requirements.md` の `FR-099` の 表 T-370） | `FR-099`（`OW-2`） |
| UF-204 | `ScreenRenderer` | `holiday-settings.ts` | `pure` | 休日設定（`U-65`）の中身 —— 下書き（`_assets/tbl-state-machines.md` の 表 T-280 の `calendarDraftStateMachine`）かプロジェクトカレンダーから、`01-04-requirements.md` の `FR-088` の 表 T-344 の段ごとの入口・欄・断りの 1 行を組む | — |
| UF-70 | `ScreenRenderer` | `screen-surface.ts` | `—` | `ScreenSurface` の宣言（`IF-9`） | — |
| UF-320 | `ScreenRenderer` | `text-limits.ts` | `pure` | 欄の行 ID から書く文字の列を引き、列の上限と項目名を欄に添える（`TextLimit`、`IMPS-2220`・`IMPS-2222`） | — |
| UF-71 | `DomScreenSurface` | `dom-screen-surface.ts` | `non-pure` | `CP-38` の残り —— UI パーツを 表 T-337 の重ね順に重ね、記述の変わった UI パーツだけを兄弟に描かせ（表 T-071a の `CE-15`、画面の言語の属性は言語が変わったときだけ書く `CE-27`）、画面の点がどの UI パーツのどの入口の上かを答える（`IF-9`）。<br>ヘッダーの高さを起動時に入口と `Branding` を書いてから測り、起動の後は `App Header` の箱の大きさを見張って高さが変わるたびに知らせ（`IMPS-1759`）、パネルと通知の置き場を決める（`FR-051`）。<br>表示の倍率の告げ（`SE-4`・`SE-5`）は `UF-269` が描く。<br>兄弟が共有する UI パーツの名を持つ —— 色・入口の寸法と見た目・見た目の表は `UF-268` が持つ。<br>⭐ **`FR-101` の「名前を時刻の上に置く」を満たすのは兄弟の `UF-104` である** —— `Opened File Name` を `File Saved At` の上に置く。<br>⛔ **記述の側に順序の欄を作って満たしてはならない** —— 作ると同じ配置が 2 か所で決まり、`UF-62` と `UF-104` のどちらが正かが読めなくなる | `FR-152`（`OW-1`） |
| UF-268 | `DomScreenSurface` | `shared-styles-drawing.ts` | `non-pure` | 兄弟が共有する見た目 —— 色（表 T-236・`FR-041`）・入口の寸法と見た目（`FR-029`・表 T-237）・見た目の表・重ね順の属性 —— を持ち、DOM の要素に当てる | — |
| UF-269 | `DomScreenSurface` | `transient-cues-drawing.ts` | `non-pure` | 画面に一時だけ出す印を描く —— 表示の倍率の告げ（`SE-4`・`SE-5`）、押せない入口の語、ドロップの合図、飛んだ先の波紋 | — |
| UF-103 | `DomScreenSurface` | `screen-frame-drawing.ts` | `non-pure` | `Panel Divider` のグリップと線、`Scrollbars` の溝と `Scroll Thumb` を、記述の矩形のとおりに描く（`U-21`・`U-24`・`SC-4`・`GR-22`）。<br>パネルの境の線を記述から引く | — |
| UF-104 | `DomScreenSurface` | `app-header-drawing.ts` | `non-pure` | `App Header` の中身 —— `Branding`・文書名・ファイルの名と保存の時刻と大きさ・ヘッダーの入口 —— を描く（`U-31`）。<br>`Branding` を文書名の左の席に押せる字として置いて縦線で隔て（`FR-051` の 表 T-349）、文書名を `FR-039` の太さで描き、名前を時刻の上に置き（`FR-101`）、時刻と大きさを 表 T-341 のとおり綴り、2 段を `App Header` の高さに数えずに置き（`HS-8`）、題と 2 段に縦線の右の幅を分け合わせて題を上の層に置き（`HS-9`・`HS-10`）、画面の言語の入口に言語の略号を添える（`IC-21`）。<br>帯に収まらない `Header Commands` の並びを帯の中で横に送れるようにし、隠れた側に濃淡を重ね、題と 2 段に `S-648` の幅を残す（`FR-051` の 表 T-447 の `IMPS-2087`〜`IMPS-2091`） | `FR-101`（`OW-2`） |
| UF-105 | `DomScreenSurface` | `task-group-panel-drawing.ts` | `non-pure` | `Task Group Title Tree` のタスクグループを、表 T-051 の `Task Group Buttons`・掴み代・折りたたんだ数とともに描く（`U-22`・`FR-098`）。<br>パネルの角の入口（`HF-10`・`HF-12`・`HF-16`・`HF-17`）を描き、描いた `Task Group Buttons` の格子の箱の大きさを見張り、格子の高さが変わるたびに知らせる（表 T-221 の `LF-16`・`HF-19`、`FR-051` の 表 T-447 の `IMPS-2086`）。<br>タスクグループタイトルツリーの行を、題の中身が同じあいだ使い回す（表 T-071a の `CE-17`）。 | — |
| UF-106 | `DomScreenSurface` | `properties-panel-drawing.ts` | `non-pure` | `Properties Panel` の欄を、表 T-016 の入力の型ごとの入口として描く（`U-25`・`FR-006`・`FR-072`）。<br>長い値を折り返して高さを伸ばし、出口の入口を最初の欄の行に置く。<br>色の欄（表 T-017b の `CV-9`）とテーマ色の欄（`FR-041`）は `UF-247` が描く<br>担当の欄の一覧は `UF-278`、2 行の選びの欄は `UF-279` が描く | — |
| UF-278 | `DomScreenSurface` | `assignee-choice-drawing.ts` | `non-pure` | `Properties Panel` の担当の欄の一覧を描く（`FR-099`） —— 開く・絞る・選ぶ・閉じる | — |
| UF-279 | `DomScreenSurface` | `two-line-choice-drawing.ts` | `non-pure` | `Properties Panel` の 2 行の選びの欄（表 T-376 のタイムゾーンの選び）を描く —— 開く・選ぶ・閉じる | — |
| UF-247 | `DomScreenSurface` | `color-field-drawing.ts` | `non-pure` | `Properties Panel` の色の欄とテーマ色の欄を描く —— 表 T-017b の `CV-9` の色の欄（表 T-294 の名の見本・テーマに戻す入口・透明の入口・カスタムカラーの入口、`S-335`〜`S-338`・`S-530`・`S-531`）と、`FR-041` のテーマ色の欄（`IMPS-155`〜`IMPS-167`、`S-368`）。<br>カスタムカラーの入口を押した色の欄の閲覧環境の色の入力を、カスタムカラーの入口を押した色の欄が描かれている間だけ保ち（`CV-9`・`CV-4`）、色の欄とテーマ色の欄に焦点を置くときの見本を答える（`MK-13`） | — |
| UF-107 | `DomScreenSurface` | `field-editing.ts` | `non-pure` | 文字入力の欄の編集 —— 焦点を持つ・`Esc` で打つ前へ戻す・`Enter` と欄の外の押しで確定する —— を 表 T-028 の `IN-4`・`IN-6` と `SK-19` に従って扱い、確定した値を欄の行 ID とともに返す（`IF-9`）。<br>欄はプロパティパネルの欄・文書名（`U-27`）・透かし解除の答え（`U-60`）である。<br>入力中かを答え（`IN-5a`）、立っている通知が `Enter` と `Esc` を先に取る（`NT-8`）<br>押した入口と閲覧環境の入力の変化を、一覧から選んだのと同じ確定としてパネルへ運び、焦点を放し、押して選ぶ入口に選ばれている印を付ける（`IF-9`・`MH-2`） | — |
| UF-108 | `DomScreenSurface` | `command-palette-drawing.ts` | `non-pure` | `Command Palette` —— グリップ・最小化・群と区切り線 —— を描く（`U-26`・`FR-053`・`GR-19`）。<br>区切り線の太さと間は `S-143` から読む。<br>描いた `Command Palette` とグリップの箱を見張り、帯の大きさが変わるたびに知らせる（`FR-051` の 表 T-447 の `IMPS-2085`）。<br>頁を開いたとき、最小化していないパレットが窓の下に出るか `Task Group Lanes` を `S-649` を超えて覆うなら、最小化して出す —— 判定が済むまで、パレットを見えない形で描く（`FR-053` の 表 T-449 の `IMPS-2092`） | — |
| UF-109 | `DomScreenSurface` | `open-modals-drawing.ts` | `non-pure` | 重ねて開く面（定義は 表 T-028 の `IN-4`）を、面の種類ごとに描く —— ヘルプ（`FR-036`・表 T-256）・休日設定（`FR-088`・表 T-257）・エクスポートフォーマット・インポートの報告（`FR-023`・`U-62`）・設定の欄・透かし解除の問い（`FR-020`）ほか。<br>休日設定の中身は `UF-205` が描く | — |
| UF-205 | `DomScreenSurface` | `holiday-settings-drawing.ts` | `non-pure` | 休日設定（`FR-088`・表 T-344）の中身を描く —— 送らない段と送る例外日の一覧（表 T-257 の `RR-2`）、一覧の横の送りを `Ctrl` ＋ `Shift` ＋ ホイールで受けること（`RR-3`・`MK-5`）、名前の欄の固定（`RR-4`）、画面の px の罫（`RR-5`）、断りの線（`WC-10`）。<br>欄は `Properties Panel` と同じ欄を使い、確定の作法を揃える（`IN-6`）。<br>窓の中身を、位置と大きさを除いた記述が同じあいだ使い回す（表 T-071a の `CE-22`） | — |
| UF-110 | `DomScreenSurface` | `notifications-drawing.ts` | `non-pure` | 通知と確認を、表 T-037 の作法で描く（`FR-076`・`NT-1`・`NT-7`・`NT-8`）。<br>確認の一覧と答えを区切り線の上に置く（`CQ-2`・`CQ-4`・表 T-258）<br>`confirmationRuleStyle` は `DomScreenSurface` の CSS の塗りと寸法を読む純粋な関数なので、`UD-6` で本ファイルに残す（BGQA102） | — |
| UF-112 | `DomScreenSurface` | `tooltips-drawing.ts` | `non-pure` | ツールチップを、指す物の下に置いて描く（`IN-3`・`EZ-2`）。<br>指す物は UI パーツごとの錨の表から引く。<br>点の吹き出しは、中身が前に描いた物と同じなら描き直さない（表 T-071a の `CE-23`） | — |
| UF-182 | `DomScreenSurface` | `search-window-drawing.ts` | `non-pure` | 表のウィンドウ（`Search Window`・`Delay Diagnosis Report`・`Resource List`）を描く —— 固定した見出しと列、絞った列の見出しと入口の印、見出しの帯と縁の掴み。<br>列のフィルターで変えた値を読み、列のフィルターを開いた見出しのセルの位置を読んで `UF-250` へ渡す。<br>描く行は `UF-253` が決め、列のフィルターは `UF-250` が、遅延診断レポートの修正案の欄は `UF-251` が描く<br>表のウィンドウの列の既定の幅と、表と行と、枠を、鍵が同じあいだ使い回す（表 T-071a の `CE-18`・`CE-19`・`CE-20`）<br>表の枠と行は `UF-275` が組み、描いた表から読むことは `UF-276` が負う | — |
| UF-275 | `DomScreenSurface` | `table-window-grid-drawing.ts` | `non-pure` | 表のウィンドウの表を組む —— 固定した見出しと列の枠、見出しのセル、本体の行、列の既定の幅の実測 | — |
| UF-276 | `DomScreenSurface` | `table-window-reading.ts` | `non-pure` | 描いた表のウィンドウから読む —— 画面の点が表のどこか、列の縁、列のフィルターと打った語の変わり、描き直す範囲 | — |
| UF-253 | `DomScreenSurface` | `table-row-window.ts` | `non-pure` | 表のウィンドウの描く行を決める —— 描く行の範囲、読んだ行の高さ、見えている行を保つスクロール（`IMPS-2059`・`IMPS-2061`・`IMPS-2064`、表 T-346 の `RW-19`）。<br>表の本体と、列のフィルターの値の一覧が使う | — |
| UF-250 | `DomScreenSurface` | `table-filter-menu-drawing.ts` | `non-pure` | 列のフィルター（表 T-330 の `SV-7`）を描く —— 値の一覧または日付の欄、一覧の検索の欄、押した見出しの下の置き場。<br>押した点が列のフィルターの入口か列のフィルターの中かを答える（`IF-9`）<br>列のフィルターの値の一覧を、フィルターを開いているあいだ使い回す（表 T-071a の `CE-21`） | — |
| UF-251 | `DomScreenSurface` | `delay-fix-cells-drawing.ts` | `non-pure` | 遅延診断レポートの修正案の行の欄（表 T-374 の `FM-1`・`FM-8`）を描く —— チェックの箱と、直した後の値の択の一覧または日付の欄。<br>押した欄の択を読み（表 T-346 の `RW-16`）、択を選んでいない行のチェックを戻す（`FM-1`） | — |
| UF-191 | `DomScreenSurface` | `window-frame-drawing.ts` | `non-pure` | ウィンドウ（表 T-335）に共通の枠を描く —— タイトルバー（`WB-7`）を描き、点がどのウィンドウのタイトルバーの帯か縁か（表 T-023d の `GR-24`・`GR-25`）を答える（`IF-9`） | — |
| UF-319 | `DomScreenSurface` | `text-limit-guard.ts` | `non-pure` | 文字の列に書く画面の欄で、列の上限を超える字を入れない（`beforeinput`・貼り付け・ドロップ・変換の確定、`IMPS-2222`〜`IMPS-2224`）。<br>欄に上限の印を付け、字を入れなかったことを告げる手を呼ぶ | — |
| UF-84 | `AdvanceScreenSession` | `advance-screen-session.ts` | `pure` | 領域ごとのファイルを束ねて公開し、根の状態を持って 1 段進める。<br>ほかの領域や文書の値を出来事へ詰める。<br>シェルが問う 2 つの決め方 —— 出来事の後に保存済みとみなす文書（`IMPS-979`）と、文書に無くなった担当を外す出来事（`CP-32`）—— も持つ | `FR-091`（`OW-3`） |
| UF-85 | `StepByTable` | `session-step.ts` | `pure` | 全領域が共有する 1 段の形（`Step` ・ `unchanged` ・ 共有の空の副作用の列 ・ `assertNever`） | — |
| UF-298 | `StepByTable` | `step-by-table.ts` | `pure` | 全領域が共有する、遷移表を引いて 1 段を進める関数（`transitionCellOf` ・ `stepByTable`）と、領域が手で書く 3 つの表の型（`TableParts`） | — |
| UF-86 | `AdvanceScreenSession` | `screen-values.ts` | `pure` | 画面の値の領域の入口 `stepScreenValues`（5 つのファイルの段を合わせて引く）と、表 T-280 から生成した型と初期値と遷移表の定数の区画 | `FR-048`（`OW-2`）・`FR-053`（`OW-2`）・`FR-071`（`OW-2`）・`FR-107`（`OW-2`） |
| UF-203 | `AdvanceScreenSession` | `calendar-draft.ts` | `pure` | 休日設定（`_assets/tbl-glossary.md` の `U-65`）の下書き（表 T-280 の `calendarDraftStateMachine` が運ぶ値）を、プロジェクトカレンダーから組み、入口と欄の確定ごとに直し、断り（`01-04-requirements.md` の 表 T-344 の `WC-10`）を判じ、表 T-108 の `CM-39` へ写す。<br>断りの判じは `CM-39` が断るのと同じ Entity の述語を呼び、写しを持たない（同表の `WC-10`） | — |
| UF-246 | `AdvanceScreenSession` | `text-entry-surfaces.ts` | `pure` | 画面の値の領域（表 T-280）のうち、人が打った文字をシェルに照らさせる 2 つの面 —— `Watermark Unlock`（`_assets/tbl-glossary.md` の `U-60`、`FR-020` の `WM-8`・`WM-9`）と `GoodRelax Scheduler Relay Dialog`（`U-69`、表 T-035 の `AG-14`）—— の出来事の段（面を立てる・答える・合う・合わない）を組む（CR-882） | — |
| UF-299 | `AdvanceScreenSession` | `screen-windows.ts` | `pure` | 画面の値の領域（表 T-280）のうち、ウィンドウの 6 つのステートマシン（`searchWindowDisplayStateMachine` ・ `helpDisplayStateMachine` ・ `delayDiagnosisDisplayStateMachine` ・ `delayDiagnosisReportWindowDisplayStateMachine` ・ `resourceListWindowDisplayStateMachine` ・ `holidaySettingsWindowDisplayStateMachine`）が受ける出来事の段 | — |
| UF-300 | `AdvanceScreenSession` | `screen-surfaces.ts` | `pure` | 画面の値の領域（表 T-280）のうち、面・透かし・プロパティパネルの 3 つのステートマシン（`dialogDisplayStateMachine` ・ `watermarkDisplayStateMachine` ・ `propertiesPanelContentStateMachine`）が受ける出来事の段と、`escapePressed` ・ `surfaceCloseAsked` の段。<br>文字を照らす 2 つの面（`U-60` ・ `U-69`）の 9 つの出来事の段は `text-entry-surfaces.ts` が持つ | — |
| UF-301 | `AdvanceScreenSession` | `screen-drafts.ts` | `pure` | 画面の値の領域（表 T-280）のうち、4 つの下書きのステートマシン（`scheduleDataTimeZoneDraftStateMachine` ・ `timeShiftDraftStateMachine` ・ `wholeScheduleShiftDraftStateMachine` ・ `calendarDraftStateMachine`）が受ける出来事の段と、`holidaySettingsWindowClosed` の段 | — |
| UF-302 | `AdvanceScreenSession` | `screen-arming-and-cursors.ts` | `pure` | 画面の値の領域（表 T-280）のうち、構え・二重カーソル・着いた印・落とす印の 4 つのステートマシン（`armModeStateMachine` ・ `dualCursorModeStateMachine` ・ `landingMarkDisplayStateMachine` ・ `dropCueDisplayStateMachine`）が受ける出来事の段と、根の値 `dualCursor` ・ `guideCursorMode` を書く段 | — |
| UF-303 | `AdvanceScreenSession` | `screen-display.ts` | `pure` | 画面の値の領域（表 T-280）のうち、表示の 6 つのステートマシン（`paletteDisplayStateMachine` ・ `milestoneListDisplayStateMachine` ・ `fullScreenModeStateMachine` ・ `scaleMessageDisplayStateMachine` ・ `tooltipDisplayStateMachine` ・ `parentTaskLinksDisplayStateMachine`）が受ける出来事の段と、根の値 `screenLanguage` ・ `helpLanguage` ・ `themePreference` ・ `propertiesPanelWidthPx` ・ `rememberedActuals` を書く段 | — |
| UF-87 | `AdvanceScreenSession` | `notification-values.ts` | `pure` | 通知の領域の遷移（表 T-286）と、そこから生成した型と初期値の区画 | — |
| UF-88 | `AdvanceScreenSession` | `gesture-values.ts` | `pure` | 身振りの領域の遷移（表 T-289）と、そこから生成した型と初期値の区画 | — |
| UF-89 | `AdvanceScreenSession` | `file-flow-values.ts` | `pure` | ファイル操作と問いの領域の遷移（表 T-290）と、そこから生成した型と初期値の区画 | — |
| UF-121 | `AdvanceScreenSession` | `field-entry-values.ts` | `pure` | 名前付けと入力欄の領域の遷移（表 T-292）と、そこから生成した型と初期値の区画 | — |
| UF-122 | `AdvanceScreenSession` | `selection-values.ts` | `pure` | 選択の領域の遷移（表 T-293）と、そこから生成した型と初期値の区画 | — |
| UF-124 | `AdvanceScreenSession` | `interaction-record-values.ts` | `pure` | 操作の記録の領域の遷移（表 T-295）と、そこから生成した型と初期値の区画 | — |
| UF-125 | `AdvanceScreenSession` | `agent-api-values.ts` | `pure` | `Agent API` の領域の遷移（表 T-296）と、そこから生成した型と初期値の区画 | — |
| UF-284 | `AdvanceScreenSession` | `schedule-filter.ts` | `pure` | 日程抽出（表 T-353）で `Task Group Lanes` に描くタスク（積）を、3 つの表の表示の列と日程抽出の値から決め、飛ぶ先（`SJ-0`）と作ったタスク（`TV-7`・`TV-13`）のために表の表示を戻す書き込みを組む（CR-921 で `UF-198` から移した） | — |
| UF-288 | `AdvanceScreenSession` | `outcome-notification-reasons.ts` | `pure` | 起きたこと —— ファイルの失敗・書き込みの拒み・絵の失敗・使い切った入口・インポートの拒み・修正の束で最初に断られた行 —— から、告げる理由（表 T-233）と問い（`NT-7` の確認）を選ぶ（CR-921 で `UF-225` と `UF-165` から移した） | — |
| UF-292 | `AdvanceScreenSession` | `session-readings.ts` | `pure` | セッションの現在値（`PI-39` の `ScreenSession`）から、シェルが読む値を答える —— 開いた面・デュアルカーソル・言語・パネル・立っている通知・問い・ファイルの操作・選択（CR-921 で `UF-226` から移した） | — |
| UF-186 | `McpToolTranslator` | `mcp-tool-translator.ts` | `pure` | MCP の道具の一覧・呼び出し・答えを、`Agent API` のメンバの中継の呼び出しと答えへ相互に写す（表 T-035 の `AG-12` の ④ ⑤、`_assets/design-mcp-relay.md` の 3.1） —— ページが繋がっていないときの答えも、理由の区分 `pageNotConnected` の拒否の値として写す | `FR-150`（`OW-2`） |
| UF-290 | `McpToolTranslator` | `relay-page-admission.ts` | `pure` | 取次に繋ぎに来たページを受けるかを判じる（表 T-035 の `AG-12` の ⑦、`_assets/design-mcp-relay.md` の 3.2） —— 昇格の求めの origin が 3 つ（取次の origin・`https://goodrelax.github.io`・`null`）のどれかかと、最初の文の鍵が合ったかを先に、鍵が合ったときだけページの `Agent API` の版（表 T-107 の `AM-1`）が取次の版と合うかを後に照らし（CR-905）、受ける・鍵の違い・版の違いのどれかを返す。<br>鍵が合ったかは `McpRelayServer` が照らして渡す（CR-921 で `UF-245` から移した） | — |
| UF-291 | `McpToolTranslator` | `mcp-protocol-answers.ts` | `pure` | MCP の初期化・スキーマの資源・`readSchema` の答えの形を組み、ページの答えを MCP の答えへ運ぶ形にする（`_assets/design-mcp-relay.md` の 3.1、CR-921 で `UF-187` から移した） | — |
| UF-187 | `McpRelayServer` | `mcp-relay-server.ts` | `non-pure` | MCP の客の呼び出しを、自分が `127.0.0.1` で配ったページへ運び、答えを返す（表 T-035 の `AG-12` の ① 〜 ③ ⑤ ⑦、`_assets/design-mcp-relay.md` の 3 〜 5） —— 起動ごとの鍵・繋いだページ・待っている呼び出し・溜めた変更の通知を現在値として持つ。<br>繋いだページの生存を ping で確かめ、答えないページを放し、2 本目のページが来たときは繋いだページに 1 度 ping を打ってから受けるかを決め、繋がり直した後の最初の道具の答えに注を 1 度添える（表 T-035 の `AG-12` の ② ③、`_assets/design-mcp-relay.md` の 3.1・5、CR-916）。<br>WebSocket のフレームの読み書きと ping は `UF-257` に任せる。<br>`AM-37` では、`UF-244` で人の PC の既定のブラウザーに自分が配るページのアドレスを開かせ、答えを返す（表 T-035 の `AG-12` の ④）<br>保存の前に、フォルダに許しがあるかを `UF-323` に問い、`UF-323` の求め（`roots/list`・`elicitation/create`）を客へ送り、客の答えを `UF-323` へ渡す<br>ファイルの名の確かめと、ファイルを置く所と、書くことは `UF-324` に任せる<br>MCP の初期化とスキーマの答えの形は `UF-291` に、ページを受けるかの判じは `UF-290` に問う<br>ページの最初の文の鍵を起動ごとの鍵と照らすとき、本ユニットは、時間の差が出ない比べ方で照らす —— 合う字の数で答えの時間が変わると、鍵を外から 1 字ずつ当てられる（CR-921 の波 3a で `UF-245` から残した） | — |
| UF-244 | `McpRelayServer` | `default-browser.ts` | `non-pure` | `AM-37` で、OS が URL を既定のブラウザーへ渡す道具を選び、シェルを通さずに起動し（呼ぶたびに変わる引数は取次のページのアドレス 1 つだけ）、`AM-37` の答え（表 T-400 の `AV-24`）を組む（表 T-035 の `AG-12` の ④、`_assets/design-mcp-relay.md` の 5・7、CR-880） —— 起動の判定は、OS が道具を始められたかだけである<br>`browserToolOf` は Node の OS の名とファイルの道のつなぎ方を読む純粋な関数なので、`UD-6` で本ファイルに残す（BGQA102） | — |
| UF-257 | `McpRelayServer` | `web-socket-link.ts` | `non-pure` | RFC 6455 の WebSocket の 1 本の繋がりを扱う（`_assets/design-mcp-relay.md` の 3.2・5、CR-916） —— 受けた塊からフレームを読み（断片をつなぎ、制御のフレームに答え、長すぎる文や決まりに背くフレームを閉じる）、文を書き、ping を打ち、ping の後に相手から何か届いたかを数え、閉じるコード（1000・1001・1002・1003・1007・1008・1009）で閉じる。<br>どのページか・鍵・バージョン・呼び出しの意味は知らない —— それらと昇格の手順（origin と鍵を見る）は `UF-187` に残る<br>`payloadLengthOf`・`frameOf`・`encodedFrameOf` は Node のバイト列（`Buffer`）を読む純粋な関数なので、`UD-6` で本ファイルに残す（BGQA102） | — |
| UF-323 | `McpRelayServer` | `save-folder-permission.ts` | `non-pure` | 全部のパスで渡されたフォルダに、保存の許しがあるかを決める（表 T-773 の `IMPS-2280`〜`IMPS-2287`） —— リンクをたどった先のパスで、`.` で始まる名と、制御の文字か字の向きを変える文字を持つ名を断り、許しのあるフォルダと比べ、許しが無ければ人への問いを 1 つずつ出し、無いフォルダを、許しがあると分かった後に作り、人の答えを読み、許したフォルダの一覧を読み書きする。<br>MCP の文の運び方は `UF-187` に残り、ファイルの保存は `UF-324` が負う<br>`isSameOrBelow` は OS の名とパスのつなぎ方を読む純粋な関数なので、`UD-6` で本ファイルに残す | `FR-401`（`OW-1`） |
| UF-324 | `McpRelayServer` | `saved-file.ts` | `non-pure` | 書き出しの値を保存先のファイルに書く（表 T-035 の `AG-12` の ⑨、表 T-400 の `AV-21`） —— 渡されたファイルの名を確かめ、ファイルを置く所を `UF-323` の比べ方で決め、同じ名のファイルがあれば断るか控えに移し、一時のファイルに書いてから名を替える。<br>許しの決まりは `UF-323` に、保存の順番とページへの求めは `UF-187` に残る<br>`saveNameProblemOf` と `isFullPathName` は OS の名とパスの書き方を読む純粋な関数なので、`UD-6` で本ファイルに残す | — |

⚠️ `semi-pure-mutable` と `non-pure` が同じユニットに載ることは `R7.9` に反しない。  
同条項が別ファイルへ分けよと求めるのは**純粋な側と非純粋な側**であり、`semi-pure-mutable` は非純粋な側だからである。  
外を読むだけのメンバと外へ書くメンバが同じ入口に並ぶのは、表 T-065 のインターフェース 1 本が両方を持つときである。

**「負う要求」の欄の結び。**

`01-04-requirements.md` が持つ要求は 190 件である（`FR` が 173 件、`NFR` が 17 件）。  
そのうち 163 件は、上の欄が起点のユニットを名指している。

⛔ **起点のユニットを持たない要求が 13 件ある** —— どれも 表 T-277 の `OW-5` である。  
`OW-5` は表 T-075 の欄に立たないので、確かめる手立てを本段が名指す。

- `FR-092`（マニュアルを読まずに使えるようにする手立て）—— 表 T-040 の手立ては、どのユニットも単独では備えられない。
  ⭐ 正は `docs/development-rules/07-review-standards.md` の `R2` であり、5.1 が既にそう名乗っている。
- `NFR-001`（初期描画の上限）—— `tests/nfr/nfr-001-010-011-013-the-rest-of-chapter-7.test.ts`。
- `NFR-004`（単一ファイル・オフライン）—— `tests/system/nfr-004-file-scheme-sweep.sws.test.ts`。
  同要求が求めるとおり、`file://` で開いた状態と `http://` で開いた状態の両方で同じ母数を掃く。
- `FR-030`（色だけで伝えない）—— `tests/use-case/uc-005-record-actuals.test.ts`（表 T-021 の進捗ステータスマークは、状態ごとに形が違う）と `tests/system/nfr-004-file-scheme-sweep.sws.test.ts`（表 T-023c の `SL-8`、選択を破線の枠でも示す）。
- `FR-069`（ライセンス全文を成果物の中に持つ）—— 検査 27 が走らせる `tools/generate_license.py --check`。
- `FR-369`（`FR-069` の子）—— `FR-069` と同じく、検査 27 が走らせる `tools/generate_license.py --check`。
- `FR-370`（`FR-069` の子）—— `FR-069` と同じく、検査 27 が走らせる `tools/generate_license.py --check`。
- `FR-390`（前の文書との違いを読む）—— `GoodRelax Scheduler Command Line Interface` だけが持ち、`src/` のユニットではない —— `tests/unit/gr-scheduler-cli/gr-scheduler-cli-rows-checks-and-differences.test.ts`。
- `FR-397`（GoodRelax Scheduler Command Line Interface でファイルのスケジュールを直す）—— `GoodRelax Scheduler Command Line Interface` だけが持つ —— `tests/unit/gr-scheduler-cli/gr-scheduler-cli-core.test.ts` と `tests/unit/gr-scheduler-cli/file-publication.test.ts`。
- `FR-398`（GoodRelax Scheduler Command Line Interface でスケジュールをファイルにエクスポートする）—— `GoodRelax Scheduler Command Line Interface` だけが持つ —— `tests/unit/gr-scheduler-cli/gr-scheduler-cli-core.test.ts`。
- `FR-399`（GoodRelax Scheduler Command Line Interface を、ページも取次も無しで走らせる）—— `GoodRelax Scheduler Command Line Interface` だけが持つ —— `tests/unit/gr-scheduler-cli/gr-scheduler-cli-core.test.ts`。
- `FR-400`（GoodRelax Scheduler Relay と GoodRelax Scheduler Command Line Interface を 1 つのプラグインで配る）—— 配る物の組み立てが持つ —— 2 度作って比べる `tools/check_reproducible_artifacts.mjs`（`IMPS-2273`）。
  ⚠️ `tools/check_reproducible_artifacts.mjs` は、いまは `GoodRelax Scheduler Command Line Interface` を作らない —— `GoodRelax Scheduler Command Line Interface` を足すことと、`IMPS-2271` の点検と `IMPS-2277` の試験を作ることが残っている。
- `FR-392`（日程を `GRS JSON` に変える指示を AI に渡す）—— `tests/contract/cr-948-schedule-conversion-instructions.contract.test.ts`。

⚠️ **起点をまだ書いていない要求が 14 件ある。**  
⛔ これは「持ち主が無い」ではなく「まだ決めていない」である。  
理由は 3 つに分かれる。

- **仕様が起点のユニットを決めていない（6 件）** —— `FR-130` ・ `FR-133` ・ `FR-156` ・ `FR-157` ・ `FR-301` ・ `FR-302`。
  ⚠️ どの行も起点を名指していない。
  ⛔ どれが正かは、本節では決めない。
- **1 つのユニットの性質ではなく、木の全体の性質であり、確かめる手立てもまだ無い（7 件）** —— `NFR-005` ・ `NFR-006` ・ `NFR-008` ・ `NFR-012` ・ `NFR-014` ・ `NFR-015` ・ `NFR-016`。
  ⚠️ `NFR-014`〜`NFR-016` の時間は、表のウィンドウを描くユニット・シェル・遅延診断のユニットの和であり、確かめる手立ては 表 T-043 の `PG-15`〜`PG-17` を測る道具である —— 道具はまだ無い。
  ⛔ どの 1 ファイルを名指しても嘘になる。
  ⚠️ `OW-4` は「起点のユニットが無ければ規則か表を名指す」と言うが、これらは名指せる規則も表も持たない。
  ⛔ **表 T-277 の `OW-5` もこの 7 件には届かない** —— `OW-5` の起点は確かめる手立てであるが、この 7 件を名指す試験も検査も無い（`NFR-014`〜`NFR-016` の 3 件は 2026-12-13、ほかの 4 件は 2026-09-21 に実測。
  `tests/` の全ファイルと `.claude/skills/spec-graph-check/` の全 `.py` を要求 ID で引いて 0 件）。
  ⭐ 手立てが 1 つ立ったとき、上の `OW-5` の段へ移す。
- **要求が要る入口を、いまは作らないと決めている（1 件）** —— `FR-086`。

表 T-064 の `PI-n` は、表 T-062 の `CP-n` と同じコンポーネントである。  
純粋性を添えていないメンバは `pure` である。  
表 T-064 は名前と、それが何を担うかと、呼び方（関数なら引数の順と意味、型なら欄の名と意味）を持つ。  
⭐ **仕様書が正である** —— `src/` の公開エントリの名・引数・型の欄は、表 T-064 の呼び方に合わせること（MUST）。  
仕様書とコードが食い違えば、直すのはコードである。  
境界値は Chapter 6.1 が持つ（表 T-107 と同じ扱いである）。  
⚠️ 呼び方をまだ書いていない名は、書くときに、いまのコードの形を正とするか別の形を正とするかを再検討してから書く —— コードの形を黙って写さない。  

表 T-064 の全行は `_assets/tbl-published-entries.md` が持つ。  
⛔ **本節は 表 T-064 をコピーしない** —— 表は `_source/published-entries.json` から生成される。

層をまたぐインターフェースは、宣言するコンポーネントのフォルダに、その名前の語幹で置くこと（MUST）（例 —— `adapter/svg-renderer/svg-surface.ts`）。  
**実装を外側の層が持つことは `LR-5` が定めている。**

⚠️ **この 8 ファイルもユニットである**（表 T-074 の `SU-3`）—— 表 T-075 の `UF-29` / `UF-31` / `UF-33` / `UF-38` / `UF-40` / `UF-42` / `UF-46` / `UF-70` がそれである。  
宣言だけを別ファイルにするのは、実装する側が公開エントリを丸ごと import せずに型を得られるようにするためである。  
⚠️ **公開エントリは、そのインターフェースを再び公開すること（MUST）** —— さもないと外側の層が公開エントリ以外のファイルを読むことになり、本節の MUST NOT に反する。  
**再び公開した名前は 表 T-064 が持つ。**

**表 T-065 — 層をまたぐインターフェース**

| 行 ID | インターフェース | 宣言するコンポーネント | 実装するコンポーネント | 何を供給するか |
| --- | --- | --- | --- | --- |
| IF-1 | `SvgSurface` | `SvgRenderer`（`CP-19`） | `DomSvgSurface`（`CP-26`） | 作った SVG を画面に載せる。<br>⭐ 下の絵は、鍵を持つ断片の並び（`NFR-002` の 表 T-743 の `IMPS-2054`）と、下の絵と目盛の平行移動の量（`IMPS-2053`）で渡す。<br>断片は、鍵・層（表 T-020 の行、目盛の断片は目盛）・座標・切り抜き・文字列を持つ。<br>切り抜きは 3 つである —— `Task Group Lanes` の地の切り抜き、ピン止めの帯の下の残りの切り抜き、切り抜きなし（目盛ほか）。<br>⭐ 実装は、断片を、その断片の切り抜きの内側に置くこと（MUST） —— 今の絵が層ごとに当てる切り抜き（`ZO-1` ほかのスクロールする半分は帯の下の残り）を、断片ごとに保つ。<br>座標は 3 つである —— 文書の座標（縦と横の表示位置で動く、スクロールするタスクグループの物）、帯の座標（横の表示位置だけで動く、ピン止めしたタスクグループの物と目盛の刻みとラベル、`IMPS-2074`・`IMPS-2053`）、画面の座標（表示位置で動かない、透かし・ガイドカーソル・目盛の地と罫・フレームごとに組むタスクグループの帯の矩形と横罫と非稼働日の矩形ほか）。<br>平行移動の量は、文書の座標の断片を動かす横と縦の 2 つの数である —— 実装は、帯の座標の断片に横の数だけを当て、画面の座標の断片に当てないこと（MUST）。<br>⭐ 切り抜き（`Task Group Lanes` の地、ピン止めの帯の下の残り）は画面の座標に置き、実装は、平行移動を切り抜きの内側に当てること（MUST） —— 切り抜きが動くと、`Task Group Lanes` の縁から絵がはみ出す。<br>⭐ 断片の並びの順は、表 T-020 の層の順を先に取り、同じ層の中は、同じフレームの表示位置で組み直した絵（エクスポートと同じ `svgFromSchedule` の組み方、`UF-32`）が描く順とする —— 座標の種類で並べ替えない。<br>⚠️ 例えば `ZO-7` は、タスクグループの帯の矩形・非稼働日の塗り・タスクグループの横罫（どれも画面の座標）の順に描き、日付の罫（帯の座標）を最後に描く —— 決まった座標の順で並べ替えると、層によってはこの順が崩れ、手前と奥が今と変わる。<br>目盛の断片は、表 T-020 のどの行よりも後に置く。<br>⭐ 実装は、並びから消えた断片を画面から外し、並びに加わった断片を、この順を保つ位置に置くこと（MUST） —— 描く範囲（`IMPS-2053`）の縁を越えた物は、平行移動の量と一緒に並びが変わる。<br>⭐ 口は 2 つ —— 下の絵（表 T-020 の `ZO-6` を除く全行と目盛）と、重ねの絵（`ZO-6` の範囲選択の矩形だけで、握っていなければ空）。<br>重ねの絵は、下の絵と同じ幅・高さ・`viewBox` を持ち、`ZO-6` が下の絵の中で受けていたのと同じ切り抜き（`Task Group Lanes` の帯）で切り、`Schedule Canvas` の中で下の絵の手前に載せること（MUST） —— `ZO-6` は 表 T-020 の最前面なので、手前に重ねても前後は変わらない。<br>⭐ 分けるのは、範囲選択（表 T-023c の `SL-3`）のあいだ動くのが矩形だけだからである —— 矩形を下の絵に混ぜると、枠が動くたびに下の絵の全体を差し替える（`NFR-002`・`NFR-003`）。<br>⛔ 重ねの絵に `ZO-6` のほかの行を載せてはならない（MUST NOT） —— 基準日線（`ZO-8`）のように層の途中にある行を出すと、その手前の行（`ZO-3`・`ZO-5` ほか）との前後が変わる。<br>⭐ 実装は、渡された断片の文字列が前に載せたものと同じなら、その断片を書き換えないこと（MUST） —— 範囲選択のあいだ下の絵の断片は変わらないので、下の絵は載せ直されない。<br>⛔ 前に載せた断片があるとき、実装は、宿主の中身を下の絵の全体で入れ直してはならない（MUST NOT） —— 入れ直すと、閲覧環境が全体を解析し、スタイルと配置を全部計算し直す（`IMPS-2054`）。<br>⭐ 平行移動の量だけが変わったとき、実装は、断片に触れず、平行移動だけを当てること（MUST）（`IMPS-2053`）。<br>⭐ 重ねの要素は、重ねの絵が空でないあいだだけ置き、空になったら外すこと（MUST） —— 握っていないあいだ、宿主に要素を残さない。<br>置くときは `Schedule Canvas` の宿主の最後の子とし、`position:absolute` で下の絵と同じ左上に載せること（MUST） —— 子の並びで手前に来る。<br>`SingleHtmlShell`（`CP-25`）は重ねの絵の文字列を覚え（初めは空）、前と違うときだけ重ねの口を呼ぶこと（MUST） —— 範囲選択をしないフレームは重ねの口に触れない。<br>⚠️ 重ねの絵は点を受けない —— 画面上の点がどの UI パーツの上かの答え（`IF-9`）は、重ねの有る無しで変わらない |
| IF-2 | `InputSource` | `InputCommandTranslator`（`CP-18`） | `DomInputSource`（`CP-27`） | ポインターとキーの出来事 |
| IF-3 | `FileStore` | `FileGateway`（`CP-22`） | `FileSystemAccessFileStore`（`CP-28`） | ファイルの読み書き。<br>ハンドルは実装が保持する（`FR-060`） —— 上書きする先と、選ばせる面に渡す最後に読み書きしたファイルの 2 つであり、どちらも同じ起動のあいだだけ持つ。<br>⭐ 選ばせる面を開かずに閲覧環境のダウンロードへ渡すエクスポート（`01-04-requirements.md` の 表 T-024 の `IO-10`、`FR-068`）も担う —— ハンドルを持たず、上書きする先にも最後に読み書きしたファイルにもならない。<br>⭐ 読み書きの道が思いがけず失敗したとき（`Promise` の拒否）は、呼ぶ側がその道の終わりで、読む道は `01-04-requirements.md` の 表 T-233 の `RS-75`、書く道は同表の `RS-76` として告げること（MUST） —— どの操作が失敗したかを告げ、黙って捨てない |
| IF-5 | `Clipboard` | `ClipboardGateway`（`CP-24`） | `BrowserClipboard`（`CP-30`） | クリップボードへのエクスポート（`IO-6`） |
| IF-6 | `Rasterizer` | `ImageExporter`（`CP-21`） | `CanvasRasterizer`（`CP-31`） | SVG から画像へ（`IO-4`） |
| IF-7 | `SnapshotSource` | `AgentApiEndpoint`（`CP-17`） | `SingleHtmlShell`（`CP-25`） | 凍結された現在値（表 T-035 の `AG-4`）と、**どの身振りの最中か**（`AG-9`。<br>表 T-023a の行 ID を運び、最中でなければ「無し」を運ぶ） |
| IF-8 | `AppShellSource` | `DocumentCodec`（`CP-20`） | `SingleHtmlShell`（`CP-25`） | アプリ自身の HTML。<br>`IO-7` を作るのに要る |
| IF-9 | `ScreenSurface` | `ScreenRenderer`（`CP-37`） | `DomScreenSurface`（`CP-38`） | 作った記述を画面に載せ、**編集できる欄で確定した値を、その欄が名乗る行 ID とともに返し**（⭐ 行 ID は 表 T-016 の行に限らない。<br>ヘッダーの文書名の欄は 表 T-103 の `U-27` を名乗る —— `FR-035` の「その場で編集できるようにすること」を果たす欄であり、プロパティパネルの項目ではない。<br>）、文字入力を受ける欄で編集が始まったことと終わったことを、その欄が名乗る行 ID とともに知らせ（⭐ 行 ID は確定した値と同じ名乗りとする。<br>透かし解除の面の答えの欄は 表 T-103 の `U-60` を名乗る。<br>）、画面上の点がどの UI パーツ（表 T-103）のどの入口（表 T-109）の上か、およびエクスポートの選択面では 表 T-024 のどの形式の上かを答える —— ⚠️ **入口と形式は別の表の行であり、一方の上にあるとき他方は `null` である**。<br>⭐ 焦点（閲覧環境のフォーカス）が `FR-036` の 表 T-335 のどのウィンドウの中にあるかを答えること（MUST） —— 表 T-028 の `IN-4` の「開いているウィンドウ」の段が、焦点を持つウィンドウを先に閉じるために読む。<br>どのウィンドウの中にも無いときは `null` とする。<br>⭐ 焦点がプロパティパネル（`FR-006`）の中にあるかも答えること（MUST） —— 同じ段が、焦点がパネルの中にあるあいだは立たないために読む。<br>⭐ 焦点が文字入力を受ける欄の中にあるかも答えること（MUST） —— `IN-4` の「確定していないその場の編集」の段が、これを読んで立つ（CR-874）。<br>欄によらず同じ答えとし、編集の始まりと終わりを知らせない検索ウィンドウの欄（`SV-2`・`SV-7`）でも真とすること（MUST）。<br>⭐ 知らせが運ぶのは欄の行 ID だけとし、確定していない中身（打ちかけの文字）を返してはならない（MUST NOT）—— 中身を返すのは確定した値だけである。<br>⭐ 始まりと終わりは 表 T-292 の `fieldEditStateMachine` が状態 `editingField` として持つ —— 「入力中か」を読む 2 つの規則（`IN-5a`・表 T-035 の `AG-9` を受ける `WS-2`）は、この状態を読み、宿主に問わない。<br>⛔ 読む側は、状態を読む前に届いている知らせをすべてステートマシンへ渡すこと（MUST）—— 焦点はブラウザーが動かすので、渡し残すと状態が古い。<br>⚠️ `IN-4` の第 2 階層はこの状態を読まず、上の焦点の答えを読む —— 段を立てるのは「焦点が欄にあるか」であり、知らせない欄も同じに立てるためである（CR-874）。<br>⚠️ 終わりは、確定・取り消し・欄が画面から消えたことのどれでも 1 つの知らせとする —— 確定した値は上の答えが別に運ぶ。<br>⛔ 面は、`Esc` で欄を戻すか・欄から焦点を外すか・通知に譲るかを、自分の状態や描いた通知で決めてはならない（MUST NOT） —— 決めるのは 表 T-028 の `IN-4` の段であり、通知が立っているかは同じセッションの状態（表 T-037 の `NT-8`）から、焦点が欄にあるかは上の焦点の答えから読む。<br>面は、`IN-4` が「確定していないその場の編集」の段を当てたときだけ、欄を編集を始める前の字へ戻し、焦点をその欄を持つ入れ物へ（入れ物を持たない欄ではページへ）移すこと（MUST）（CR-874） —— 2 か所が別々に通知を見ると、通知が出てから描くまでのあいだの `Esc` が 2 か所で違う段に当たる。<br>⛔ **行 ID を読むのは 表 T-292 の升（ガードと運ぶ値の書き換え）だけとし、上の 2 つの規則は `editingField` に居るかしか読まない（MUST）—— 欄を名指す値を読む側が使い始めると、継ぎ目が太る。<br>**⚠️ 欄に焦点を置く求め（`fieldFocusWanted` —— `IN-5a` の後の段）は「入力中」ではない —— `WS-2` はこれを読まない。<br>⭐ 欄に焦点を置く求めに、面は 2 つの答えのどちらかで答えること（MUST） —— 欄が描かれているのに焦点が入らなかったときは「入らなかった」（偽）、焦点が入ったとき、または描いたパネルにその欄が無いときは「置き直さなくてよい」（真）。<br>「入らなかった」だけが `IN-5b` の置き直しを促し、欄が無いという答えは `IN-5a` の後の段の「求めた欄がパネルに無いとき」の取り下げに当たる。<br>⚠️ 状態の呼び名は `IN-5a` が自ら `AG-9` と同じであると書いており、持つ場所も 1 つ（`editingField`）でよい。<br>⭐ 確定していない中身を返さない MUST NOT の例外は、検索ウィンドウ（`U-64`）の入力欄（`FR-151` の 表 T-330 の `SV-2`）の 1 つだけとする —— 面は、この欄の語が変わるたびに、打ちかけの語をそのまま返すこと（MUST）。<br>`SV-5` は 1 文字打つたびに表を作り直し、`Enter` を要しないので、確定を待つと表が作り直されない。<br>⭐ 列のフィルターの中の検索欄（`SV-7`）の語は返さない —— 面が自らその語で一覧に出す項目を減らし、`IC-125`・`IC-126` の上の点には、いま一覧に出ている値を添えて答える（`IC-125`・`IC-126` はそれらの値だけに効く）。<br>1 字ごとに描き手へ返して一覧を作り直すと、変換中の字が切れる。<br>返してよいのは、確定していない中身を返さない理由がこの欄に当たらないからである —— 検索の語は文書に保存せず（`FR-151`）、スケジュールデータへ書かないので、打ちかけを読んでも人の確定を上書きしない。<br>⚠️ 検索ウィンドウの入力欄（`SV-2`・`SV-7`）は編集の始まりも終わりも知らせない —— `IN-5a` はこれらの欄をキーの行き先で判じるので、`editingField` を要しない。<br>数えると、`WS-2` の拒否が検索の打鍵まで広がる。<br>⚠️ 知らせないことは `Esc` の扱いを変えない —— `IN-4` の段は上の焦点の答えで立つので、これらの欄もほかの欄と同じに段に立つ（CR-874）。<br>⭐ ウィンドウ（`01-04-requirements.md` の `FR-036` の 表 T-335 —— ヘルプ・検索ウィンドウ・遅延診断レポートの窓）の上の点には、上の UI パーツと入口の答えに加えて下の 2 つ目を、検索ウィンドウの上の点には 1 つ目も答えること（MUST） —— 検索の表の行も掴み領域も、表 T-103 の UI パーツでも 表 T-109 の入口でもないので、上の答えでは運べない。<br>1 つ目は、その点が検索の表のどの行の飛ぶセル（表 T-332 の `SJ-1`: タスクの表は `SQ-1`、コメントボックスの表は `SQ-7`）の上かであり、タスクは `Task.uid`、コメントボックスは `CommentBox.id` で名乗る。<br>ほかのセルの上では、この答えを `null` とする —— `SJ-1` のとおり、ほかのセルは飛ばない。<br>2 つ目は、その点がどのウィンドウの、タイトルバーの帯（表 T-023d の `GR-24`）の上か縁（`GR-25`）の上かであり、縁なら上・下・左・右のどの辺か、4 つの角のどれかまで答える —— 角は 2 辺を同時に動かす（`GR-25`）ので、辺と角を分けないと 表 T-335 の `WB-9` がどちらへ伸ばすかを決められない。<br>⚠️ 縁はウィンドウの外側にも `S-426` の幅だけ敷くので、ウィンドウの箱の外の点にも答える。<br>⚠️ 帯と縁と列の境目が重なる所では 表 T-023d の順で 1 つだけを答え、入口の上では入口だけを答える —— `GR-24` は入口の載っていない所である。<br>⭐ 検索ウィンドウでは、2 つ目に、タイトルバーの帯と縁のほかに、表の見出し行の列の境目（表 T-023d の `GR-28`）も入る —— 境目の上では、その境目の左の列（`FR-151` の 表 T-331 の行）まで答える。<br>`SV-18` は境目の左の列の幅を変えるので、列を名乗らないと、どの列の幅を変えるかを決められない |

`SvgRenderer` が SVG の文字列を作り、`DomSvgSurface` がそれを画面に載せる —— 名前が近い 2 つを別のフォルダへ分けたのは、**前者が `pure` で後者が `non-pure` だからである。**

⛔ 点がどの入口の上かは、その入口を描いた側が答えること（MUST）。  
他所で同じ矩形を計算し直してはならない（MUST NOT） —— 描き方を変えた瞬間に 2 つの答えがずれ、どちらが正かを読む者が決められなくなる。  
⚠️ **`ScreenView` の各部に矩形を持たせる形は採らない** —— 記述を組み立てる 9 ユニットはどれも寸法を測る手段を持たない（`LR-6`）。  
**同じ判断を 表 T-070 の `MN-6` が計算の側で下している**（1 回だけ計算して配る）。

