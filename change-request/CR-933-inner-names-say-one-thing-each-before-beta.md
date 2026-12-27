# CR-933 —— 内側の名を 1 つの物に 1 つの名へ直す対応表（名前の問題 N1〜N4、N6 の DFC-4055。BGQA122）

> 状態: ⭐ **対応表と道具を書いた（コードは替えていない）。N6 の DFC-4055 は仕様を当てた。**  
> 内側の名は 5 節の対応表で、Implementer の名替えの PR が道具で当てる。  
> —— 2026-12-27、Projects の Designer のスレッド「内側の名前を直す対応表を作る」。
> 枝: `claude/project-thread-d1e8rh`。  
> PR 256（CR-931）の頭 `63e1f079` から切った。  
> 当てる答え: BGQA122 の問 1 = a（N1〜N7 を凍結の前に入れる）、問 2 = a（型を `LayoutInView` にし、部品は `ScheduleLayout` のまま）、問 3 = a（外に出る 4 つの名の意味を凍結の前に確かめる）。  
> オーナーの言葉: 「名前の問題はβリリース前に直せ。 名前の問題は大きな技術負債だ。」（BGQA119 の問 4）。
> 範囲を減らした所: N7（表 T-064 に無い外向きの名）は入れない。  
> AI の使用量が週の 71 % に達したので、BGQA122 の問 1 の推奨の理由（上限が近づいたら N7 を 1/4 の後へ回す）に従った（BOSS-Coordinator の指示、2026-12-27 10:33 UTC）。  
> N6 は DFC-4055 だけを当て、DFC-3780・DFC-3734 は入れない（同じ指示）。  
> N5 は本 CR に入れない（別の GQA）。
> 新しい ID: `CR-933` だけ。  
> `CR-933` は、2026-12-27 に、開いているすべての PR の `change-request/` と本枝の木で 0 件だった。  
> 外に出る名（画面の言葉、GRS JSON のキーと値、コマンド、AI 向けの名と説明、書き出すファイル名）は 1 つも変えない。
> 残る問い: 0（N1 の英語の知らせの文は 7 節に案だけを書く。オーナーへ問うかは BOSS-Coordinator が決める）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-007` —— 1 つの物を 1 つの名で呼ぶ。  
`drawn` が「置いた」「画面に映る」「日程抽出が通した」「描いた」の 4 つを指していた所を、意味ごとの名に分ける。  
`ScheduleLayout` が部品と型の 2 つを指していた所を分ける。  
単位を持つ定数の名が単位を言う。
- 公開の後に GRS のコードを読む人が、名から意味を 1 つに読める（BGQA122 の問 3 の理由）。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の NDD（NEIM「名は体を表す」、1 つの名に 1 つの物）、R2 Naming の「単位が固定の量は名前に単位を入れる」、付録 A.2（改名の手順）。  
出たこと:

- `drawn` の名は src に 150 個ある（数え方は 6 節）。  
意味を読み分けると、**画面に映る**（スクロールで切った）7、**置いた**（表 T-329 で描く。スクロールに依らない）18、**日程抽出が通した**（表 T-353 の `TV-1`）5、描くことと関わらない 2、**描いた**（描く手続きとその答え、描いた絵の大きさ、描くのに使う値）117、外に出る名 4 だった（`docs/review/cr-933-drawn-senses.tsv`）。  
study 84 の P8 が挙げた不具合の根は、「画面に映る」と「置いた」を同じ `drawn` で呼んだことである。
- 型 `ScheduleLayout` は、`DocumentLayout.laidOut`（文書の原点に置き、スクロールの無い割り付け）でも同じ形を使う。  
本 CR は型を 1 つのまま `LayoutInView` にする（`laidOut` は表示位置が原点のときの `LayoutInView` と読める）。  
新しい名を足すとオーナーの裁定が要るので、足さない。
- 表 T-201 の 69 行のうち、単位を持つのに名に単位の無い物は 39 個だった（px 37、稼働日 2）。
- R2 の OKPN（1 つの名前に 1 種類の値）を、本 CR が足す・変えるデータの要素（用語集の `scheduleGeometry`・`scheduleLayout`・`documentLayout` の 3 語、表 T-201 の 39 行の設定の名、対応表の 86 行の名）に当てた。  
  名替えの前の `drawnTaskGroups` などは、「画面に映る作業群」と「置いた作業群」の 2 種類の値を 1 つの名で取っていた（OKPN に反する）。本 CR の N4 の分け方で、1 つの名が 1 種類の値だけを取るようになる。  
  `actualInitialDuration` と `milestoneActualDuration` は、稼働日の数を取るのに「暦の日の長さ」とも読める名だった。`...WorkingDays` に替えると、名が値の種類を 1 つに決める。  
  用語集の 3 語は、それぞれ 1 つの部品（`scheduleGeometry`・`scheduleLayout`）か 1 つの値の形（`documentLayout`）を指す。  
  ただし `ScheduleGeometry` は、部品の名と型の名が同じ綴りのまま残る（用語集の定義にそう書いた）。部品と型を別の名に分けるには新しい名が要るので、本 CR では分けず、8 節の台帳の候補に残した。
- R2 の OMPV（1 つの値に 1 つの意味）を同じ要素に当てた。  
  本 CR は名だけを替え、値を 1 つも替えない（設定の値、GRS JSON の値、特別な値の決め方はそのまま）。  
  `LayoutInView` の `laidOut` で表示位置が原点（0）のときも、0 は「スクロールしていない位置」という 1 つの意味だけを持ち、「表示位置が無い」という別の意味を載せない。  
  OMPV に反する値は出なかった。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. **`drawn` の 4 つの意味に 4 つの語を当てた。**  
「画面に映る」= `onScreen`（今の `isRowOnScreen`・`isPropertiesPanelOnScreen` と同じ語。study 84 の P8 の案）。  
「置いた」= `placed`（今の `placedTaskGroupIds`・`TaskGroupPlacement` と同じ語）。  
「日程抽出が通した」= `shown`（今の `LayoutInView.shownTaskUids`・`readShownTasks`・`ShownTasksHold` と同じ語）。  
**`drawn` は「描いた」の意味だけに残す**（描いた絵 `DrawnGeometry`・`DrawnPicture`、描いた DOM、描いた形の端と太さ、描くのに使う値 `DrawnSettings`）。  
「描いた」の名 117 個を替えないのは、意味が 1 つにそろい、P8 の不具合の形（画面に映るかどうかの取り違え）を生まないからである。
2. **`chosenDrawnTaskCount` は、今の動き（画面に映る行で数える）のとおり `chosenOnScreenTaskCount` にした。**  
`IMPS-1109` の「画面に描かれている側」がどちらの意味かは study 84 の Q-c の問いであり、名替えでは動きを変えない。
3. **単位の語尾は `Px` と `WorkingDays` にした。**  
`×` の 10 行（`shapeHeightOf.*`・`zoomStep` ほか）は、名が既に倍率を言う（`Of`・`Scale`・`zoom`）ので替えない。  
`pxPerDayAt1x` は名が既に px を言うので替えない。
4. **`baseChangeCommandOf`（DFC-3432）は `baseChangeCommandsOf` にし、同じ名を既に持つ枠の包みを `baseChangeCommandsOfDraft` にした**（台帳の案のとおり）。
5. **`anchorDate`（DFC-3861）は、検索の行の欄を `leaderTargetDay` にした。**  
Agent API の検索の答えと列の鍵が既にこの名を持ち、`search-answer.ts` が一方から他方へ写している（同じ物の名をそろえる）。  
アルファの変換器（`tools/grs-json-converter/`）の `anchorDate` はアルファのキーなので替えない。

---

## 1. 対応（本 CR が当てたもの）

### 1.1 N6 の DFC-4055（仕様と用語集）

| 所 | 前 | 後 |
| --- | --- | --- |
| 用語集 `scheduleGeometry` | 「描くものすべての点」 | 表示位置を読まずに `DocumentLayout` から形を組む部品。同じ名の型が形を持ち、1 つのフレームの絵は `DrawnGeometry`（表 T-064 の `PI-6`） |
| 用語集 `scheduleLayout` | 型の中身（1 日のピクセル数・目盛の段・原点・置き方） | 部品の受け持ち（`CP-5` の時間軸・ラベル幅・置き方・詳細度・全体表示）。型の語は 5.3 節で `layoutInView` を足す |
| 用語集 `documentLayout` | 行が無い | 足した（`documentLayoutOf` が文書の座標で作る割り付け。`CE-1`・`IMPS-2051`） |
| 表 T-075 の `UF-230`（`spec-ch5-01.md`） | `layoutFromSchedule`・`geometryFromLayout` を使い回す | `DocumentLayout` と `ScheduleGeometry` を使い回し、`layoutInView` と `geometryInView` で表示位置へ動かす |

⚠️ 残る食い違い（本 CR では直さない）: `ScheduleGeometry` も部品と型の 2 つを同じ名で指す（`ScheduleLayout` と同じ形）。  
BGQA122 の問 2 は `ScheduleLayout` だけを問うたので、`ScheduleGeometry` は 1/4 の後の候補として報告に書く。

### 1.2 対応表と道具

| ファイル | 中身 |
| --- | --- |
| `docs/review/cr-933-rename-map.tsv` | 名替え 86 行（N3 1・N4 33・N2 39・N1 13）。列 `scope`（替える範囲）と `keep`（残す行の型） |
| `docs/review/cr-933-related.tsv` | 前の名を含むほかの名 24 個の決め（`add` 9・`keep` 15） |
| `docs/review/cr-933-drawn-senses.tsv` | src の `drawn` の名 150 個の意味と決め（153 行。3 つの名は範囲ごとに 2 行） |
| `tools/rename/cr933_rename.py` | `cr792_rename.py` の読み方に、範囲と残す行を足した道具。`--check` が衝突を確かめる |

---

## 2. 影響

- 仕様: 用語集 3 語（`glossary.json`）、`UF-230` の 1 升。  
`npm run glossary` が刷る `tbl-glossary.md` と studies 82 の 2 ファイル、`npm run gen:relations` が刷る `source-relations.json`（用語集から 05-07・published-entries への辺 2 本が増えた）。
- 要求・表の行・設定値・知らせの行・外に出る名: 足さず、変えない。
- 名替えの PR（5 節）: 写しの木の実測で、手書きのファイル 225 個の 1,395 か所（N2 723・N4 244・N1 189・N3 180・関わる名 59）。  
状態の作り直しのファイルのうち、本表が触るのは `advance-screen-session.ts` の 1 か所（`drawnTaskUidsOf` の再輸出）だけである。  
`screen-values.ts`・`file-flow-values.ts`・`notice-values.ts`・`screen-*.ts` の状態の値には触らない。

---

## 3. 変えない範囲

- 外に出る名。  
6 節のとおり、Agent API の `readDrawnTasks`・`DrawnTasks`・`drawnTaskUids`・`notDrawnYet` は名を変えない。
- 画面の言葉。  
N2 の鍵は表 T-104（`K-` の行）と `display-words.json` の `settings` に英語の札として載るが、表 T-201 の定数はプロパティパネルに出ない（`readOnlySettingsFields`・`documentSettingsFields` は文書に保存する設定だけを出す）。  
札は鍵と一緒に替わり、画面に出る字は変わらない。
- 履歴（`change-request/`・`docs/development-records/` の台帳・`studies/`）。
- N7・N6 の DFC-3780・DFC-3734・N5。

---

## 4. 写しの木で当てて確かめたこと（2026-12-27）

本枝の頭 `63e1f079` の写しの木に、CR-930 の表（`cr792_rename.py`）→ CR-933 の表（`cr933_rename.py`）の順で当て、`drawn-task-groups.ts` を `git mv` し、`npm run gen` の段を 1 つずつ打った。

| 確かめ | 結果 |
| --- | --- |
| `cr933_rename.py --check` | `Rows: 86. Problems: 0`（CR-930 の表との重なりも 0） |
| `cr933_rename.py --survey` | `Undecided: 0` |
| `npm run typecheck` | 誤り 0 |
| `gen:check` の各段 | `machines:check` だけが赤（CR-930 の出来事の名で `fig-sm-*.svg` 6 枚が古い。draw.io の要る手元の仕事）。ほかの段は全部通った |
| `npx vitest run` | `Test Files 3 failed / 912 passed (915)`、`Tests 4 failed / 72120 passed / 52 expected fail / 24 skipped / 10 todo (72210)` |

赤 4 件の見分け（同じ 3 本は元の木で `Test Files 3 passed (3) / Tests 231 passed (231)`）:

- `tests/unit/grs-json-converter/grs-json-convert.test.ts` の 2 件と `alpha-to-beta.test.ts` の 1 件（JCR-21）: `alpha-to-beta.mjs` の注がファイル名 `drawn-task-groups.ts` を名指すので、変換器のページが古くなった。  
写しの木で `python tools/grs-json-converter/build_converter_page.py` を打つと `--check` が通った（5.2 節の手順 5）。
- `tests/contract/t-233-reason-words-tell-the-row.contract.test.ts` の `RS-51`: `RS-51` の場面の文が鍵 `taskGroupGap` を名指し、`taskGroupGapPx` に替わったので指紋が変わった。  
試験は「場面を読み直してから指紋を記録し直す」作りなので、Implementer が場面を読み、`Why` の注を添えて指紋を替える（5.3 節）。

---

## 5. 名替え（Implementer の PR。Opus 5.5 high。命名に触るので確かめも Opus 5.5 high）

### 5.0 いつ・誰が・量

- 順: **CR-930 の名替えの PR の後**（2 つの表は続けて当てる作りで、`--check` が重なり 0 を確かめた）。  
CR-930 と同じく、状態の作り直し（CR-928 の波）が `develop` に入った後がよい。  
ただし本表は状態の作り直しのファイルに 1 か所しか触らないので、波を待たずに当ててもぶつかりは小さい。
- 割り方（推奨）: **PR 2 本**。

| PR | 中身 | 量（写しの木の実測） | 見積もり |
| --- | --- | --- | --- |
| A | N3・N4・N1（型の名と `drawn` と小さい束）と N1 の `add` 1 行 | 613 か所 | 道具と生成 30 分、5.3 節の手と読み直し 1.5 時間、全体の試験と Verifier 1 時間 |
| B | N2（単位）と N2 の `add` 8 行 | 782 か所 | 道具と生成 20 分、`RS-51` の指紋と読み直し 40 分、全体の試験と Verifier 1 時間 |

A と B は名が重ならないので、どちらを先にしてもよい。  
1 本にまとめるなら約 4 時間。  
分けるときは、表を `group` の列で 2 つに分けて当てる（5.2 節の注）。
- 試験の中だけにある `drawn` の名（185 個・試験 302 ファイル、6 節の命令）は、本表に入れない（第 2 段）。  
意味が試験ごとに違う（パネルの見出しを画面から読む物、割り付けを読む物）ので、1 つずつ読む要がある。  
本表は、src の名を読む試験だけを替える。  
第 2 段は凍結の後でもよい（外に出ない。BGQA122 の問 3 の a）。

### 5.1 対応表の要約（正は `docs/review/cr-933-rename-map.tsv`）

**N3**: 型 `ScheduleLayout` → `LayoutInView`。  
範囲は `src/`・`tests/` と、仕様の型を指す行（`published-entries.json` の `PI-5` の名、`spec-ch4-17.md` の `IMPS-2051`・`IMPS-2083`、`spec-ch5-02.md` の `MN-6`・`NC-2`）。  
部品を指す行（`// File: ScheduleLayout:`、`@component ScheduleLayout`、`CP-5`・`UT-14`・`UF-*`・`RV-1`・`RV-6`・`CE-24`、`components.json`、図）は `keep` の型で残す。

**N4**（意味の記号は ③ の 1）:

| 意味 | 前の名 | 新しい名 |
| --- | --- | --- |
| 画面に映る | `drawnTaskGroupBoxesOf`・`drawnTaskGroupBoxes`・`drawnTaskGroupIds`・`drawnIds`・`chosenDrawnTaskCount`、`drawnTaskUids`（`input-command-translator.ts`・`command-palette.ts` だけ）、`drawnTasks`（`command-palette.ts` だけ） | `onScreenTaskGroupBoxesOf`・`onScreenTaskGroupBoxes`・`onScreenTaskGroupIds`・`onScreenIds`・`chosenOnScreenTaskCount`・`onScreenTaskUids`・`onScreenTasks` |
| 置いた | `drawnGroups`・`drawn-task-groups`（ファイル）・`drawnTaskGroupsOf`・`drawnTaskGroupsCrossed`・`drawnTaskGroupIndexOf`・`nearestDrawnTaskGroupBoundary`・`drawnTaskGroups`・`drawnTaskGroup`（`schedule-geometry.ts`）・`drawnTasks`（`schedule-layout.ts`）・`undrawnTaskGroupDepth`・`selectionWithinDrawnTaskGroups`・`isDrawnByTheTree`・`treeDrawnIds`・`treeDrawnTaskGroupIdsOf`・`deepestDrawnDepth`・`DrawnTaskGroupsInTree`・`drawnTaskGroupsInTreeOf`・`drawnEndsOf`・`isOnADrawnPin` | `placedTaskGroupsOf`・`placed-task-groups`・`placedTaskGroupsByY`・`placedTaskGroupsCrossed`・`placedTaskGroupIndexOf`・`nearestPlacedTaskGroupBoundary`・`placedTaskGroups`・`placedTaskGroup`・`tasksToPlace`・`unplacedTaskGroupDepth`・`selectionWithinPlacedTaskGroups`・`isPlacedByTheTree`・`treePlacedIds`・`treePlacedTaskGroupIdsOf`・`deepestPlacedDepth`・`PlacedTaskGroupsInTree`・`placedTaskGroupsInTreeOf`・`placedEndsOf`・`isOnAPlacedPin` |
| 日程抽出が通した | `drawnTaskUidsOf`・`drawnSet`・`drawnSetOf`・`drawnSetKeeper`・`drawnCount` | `shownTaskUidsOf`・`shownSet`・`shownSetOf`・`shownSetKeeper`・`shownTaskCount` |
| 描くことと関わらない | `drawnTaskGroup`（`svg-renderer.ts` の `colorOf`。色の行の ID）・`drawnOn`（タスクグループ → 載るタスク） | `resolvedColorRowId`・`tasksOnTaskGroup` |

**N2**: 表 T-201 の 39 個に単位を付ける（例 `basePlanHeight` → `basePlanHeightPx`、`labelGap` → `labelGapPx`、`actualInitialDuration` → `actualInitialWorkingDays`）。  
`taskGroupGap` は `properties-panel-drawing.ts` を範囲から外す（`fieldSizes().taskGroupGap` はプロパティパネルの欄の群の隙間で、別の値）。

**N1**:

| 台帳 | 前の名 | 新しい名 |
| --- | --- | --- |
| DFC-4083 | `openField`・`openFieldHint` | `openPropertyRow`・`openPropertyRowHint` |
| DFC-4085 | `SEARCH_JUMP_OPEN_FIELD_ATTRIBUTE`・`data-search-open-field` | `SEARCH_JUMP_PROPERTY_ROW_ATTRIBUTE`・`data-search-property-row-to-open` |
| DFC-4084 | `FINDING_ROW_OF_REASON`・`FindingRow`・`findingRowOf`・`findingRowOfName`・`findingRows`・`findingRowsOf`・`findingRow` | `ROW_OF_FINDING_REASON`・`FindingReasonRow`・`findingReasonRowOf`・`findingReasonRowOfName`・`findingReasonRows`・`findingReasonRowsOf`・`findingReasonRow` |
| DFC-3432 | `baseChangeCommandsOf`（枠の包み）・`baseChangeCommandOf` | `baseChangeCommandsOfDraft`・`baseChangeCommandsOf`（`PI-9` の名も替わる） |
| DFC-3861 | `anchorDate`（検索の行の欄。`src/`・`tests/` だけ。変換器の試験は除く） | `leaderTargetDay` |
| DFC-3436 | （名ではない） | 5.3 節の手 |
| DFC-4073 | （文） | 7 節の案だけ |

### 5.2 道具の使い方

```bash
# 0. CR-930 の名替えが入った頭から枝を切る（CR-930 がまだなら、先に CR-930 の 5.2 節を当てる）
# 1. 確かめ（Problems: 0、Undecided: 0 であること）
PYTHONIOENCODING=utf-8 python tools/rename/cr933_rename.py --check
PYTHONIOENCODING=utf-8 python tools/rename/cr933_rename.py --survey | tail -2
# 2. 当てる（生きている手書きのファイルだけ。履歴と生成物は替えない）
PYTHONIOENCODING=utf-8 python tools/rename/cr933_rename.py --apply
git mv src/entity/layout-engine/schedule-layout/drawn-task-groups.ts src/entity/layout-engine/schedule-layout/placed-task-groups.ts
# 3. 5.3 節を手で替え、生成物を刷る（クラウドでは gen:components・gen:relations の図の段と machines の図が止まるので、段を 1 つずつ打つ）
npm run gen
# 4. 変換器のページを刷り直す（alpha-to-beta.mjs の注がファイル名を名指す）
python tools/grs-json-converter/build_converter_page.py
# 5. 確かめ
npm run typecheck
npm run gen:check
npx vitest run
bash .claude/skills/spec-graph-check/check.sh
```

⚠️ PR を 2 本に分けるとき: 表の写しを `group` の列で分け（A = N3・N4・N1、B = N2）、道具の `MAP_TSV` を写しに向けて 2 回当てる。  
`cr-933-related.tsv` の `add` 9 行のうち 8 行は B（N2）の名なので、A ではその 8 行を除く。  
ただし `data-search-open-field` → `data-search-property-row-to-open` の 1 行は N1（DFC-4085、`SEARCH_JUMP_PROPERTY_ROW_ATTRIBUTE` の値）の名なので、この 1 行だけは A で当て、B では除く（除くと属性の値がどちらの PR でも替わらない）。  
⚠️ 道具は検査の基準線 2 本（`.claude/skills/spec-graph-check/function-size-baseline.txt`・`ruling-landed-baseline.txt`）の名も替える（数は変わらない）。  
基準線は Integrator の持ち物なので、PR の報告に書いて Integrator に確かめてもらう。  
⚠️ `docs/development-records/test-inventory.md` は `npm run gen:tests` が刷り直す（生成物）。

### 5.3 手で替える所

| 何 | ファイル | 前 | 後 |
| --- | --- | --- | --- |
| N3 | `docs/spec/_source/glossary.json` | 型の語が無い | `layoutInView` の語を足す。en: "The layout of the document moved to the view place of one frame, made by layoutInView from the DocumentLayout: the pixels per day, the ruler tier, the origin, and the placement of the task groups and the tasks (PI-5, NC-2)." ja: 「表示位置に置いた割り付け。layoutInView が DocumentLayout をそのフレームの表示位置へ動かして作る。1 日のピクセル数、目盛の段、原点、タスクグループとタスクの置き場を持つ（PI-5、NC-2）。」 `xGroup` は `entityComponents`、`xParent` は `layoutEngine`、`xUses` は `src`・`spec` |
| N4 | `src/adapter/input-command-translator/input-command-translator.ts`（`chosenOnScreenTaskCount` の中） | ローカル `drawn` | `onScreen` |
| N4 | `src/adapter/screen-renderer/table-window.ts`（`scheduleFilterBarIn` の引数とその読み） | 引数 `drawn` | `shown` |
| N4 | `src/entity/layout-engine/schedule-geometry/highlight-box.ts`（`PlacedTaskGroupsInTree` の欄、`placedTaskGroupsInTreeOf` のローカル、`NO_TREE`、`placedEndsOf` の読み） | 欄とローカル `drawn` | `placed` |
| N4 | `src/framework/single-html-shell/shown-tasks-hold.ts`（`readShownTasks` の中） | ローカル `drawn`（日程抽出の集合） | `shown`。⚠️ 同じファイルの `drawn: Schedule`（描く日程。下書きの見せ方を含む）は替えない |
| N4 | `src/entity/layout-engine/schedule-layout/placed-task-groups.ts`（`treePlacedTaskGroupIdsOf` の中） | ローカル `drawn` | `placed` |
| N4 | `src/use-case/advance-screen-session/schedule-filter.ts`（`shownTaskUidsOf` の中） | ローカル `drawn` | `shown` |
| N4 | 上の名を説明するコメント | 「drawn task groups」など、名替えした物を指す `drawn` の語 | 名と同じ語（on the screen / placed / shown） |
| N1 | `.claude/skills/spec-graph-check/retired.py` の `'DM-13', 'OR-1', 'OR-3',` の行 | 3 つ | `'DM-5', 'DM-6', 'DM-10', 'DM-13', 'OR-1', 'OR-3', 'OR-4', 'OR-5', 'OR-6',`（DFC-3436 の台帳の案） |
| N2 | `tests/contract/t-233-reason-words-tell-the-row.contract.test.ts` の `'RS-51'` | 指紋 `b0e60615a251c9ce` | `RS-51` の場面を読み、場面と文が今も合うと確かめてから、試験が示す新しい指紋を記録し、`// Why: CR-933 (BGQA122 Q1) -- the scene names the key taskGroupGapPx, read again with the words (2026-12-..).` を添える |

⚠️ 道具は語の境で丸ごと替えるので、コメントや試験の題の中の名も替わる。  
意味が「描いた」の `drawn` の語（`drawn-senses.tsv` の `keep`）は残る。

### 5.4 名替えの PR の確かめ

- `--check` の `Problems: 0` と `--survey` の `Undecided: 0`。
- 道具の数（`Total:` の行）が 2 節の数と大きく違わないこと（CR-930 の後の木では CR-930 の名が増減するので、数は少し動く）。
- src のコードの行に、意味が「画面に映る」「置いた」「日程抽出が通した」の `drawn` が残らないこと（`drawn-senses.tsv` の `rename` の名が 0 件）。
- 外に出る名 4 つ（6 節）が 1 字も変わっていないこと: `git diff -- docs/spec/_source/agent-api-members.json src/adapter/mcp-tool-translator/mcp-tool-descriptions.json` が空。
- 型の検査・生成物の検査・全体の試験・`check.sh`。

---

## 6. 外に出る 4 つの名の確かめ（BGQA122 の問 3 の a）

| 名 | コードの動き（読んだ所） | 意味 | N4 の分け方との合い |
| --- | --- | --- | --- |
| `readDrawnTasks`・`DrawnTasks`・`drawnTaskUids` | `agent-api-members.ts:1417` が `shownTasks.readShownTasks()` を返す。`shown-tasks-hold.ts:297-300` は `drawnSet()`（本表で `shownSet`）を読み、その集合は `shownTaskUidsOf`（表 T-353 の `TV-1`、`schedule-filter.ts:66`）が日程と表の表示と遅延診断の当たりと作ったタスクから作る。表示位置・スクロール・画面の大きさを読まない | 日程抽出が通したタスク（表 T-353 の `TV-1` の積。仕様の「描くタスク」）。スクロールで画面の外にあるだけのタスクも入る | 合う。「画面に映る」の意味ではない。内側の名は `shown`（日程抽出が通した）になり、外の名の `drawn` は仕様の語「描く」（表 T-329・T-353）と同じ意味である |
| `notDrawnYet` | `agent-api-members.ts:845・987・1310・1321`: フレームがまだ無い（`no frame yet`、`the page has not drawn its screen yet`） | ページがまだ画面を描いていない（描く手続き） | 合う。本 CR が `drawn` に残す「描いた」の意味そのものである |

結論: **4 つの名は N4 の分け方と食い違わない。名は変えない。オーナーに問う名は無い。**

案（外に出る文。名ではない。BOSS-Coordinator が要ると見たときだけ、オーナーに問う）: 用語集の `drawnTaskUids` の説明は「the tasks the schedule draws now」と書き、「now」が「いま画面に映っている」と読まれるおそれがある。  
説明に「A task scrolled off the screen is still drawn.」（「スクロールで画面の外にあるだけのタスクも入る。」）を 1 文足す案がある。  
AI 向けの説明を変えるので、本 CR では当てない。

---

## 7. N1 の英語の知らせ「1 places removed」（DFC-4073。案だけ）

今の文（表 T-233 の `RS-108`、`display-words.json`）: "Exported the MSPDI file without the characters and items that XML does not allow ({count} places removed)."

| 案 | 文 | 足す名 |
| --- | --- | --- |
| a（推す） | "Exported the MSPDI file without the characters and items that XML does not allow (places removed: {count})." | 無し。数を名詞の後に置くので、1 でも 2 でも文が合う |
| b | 1 のときだけ "(1 place removed)" と書く行を足す | 新しい語の鍵が 1 つ要る（`columnCountOne` と同じ形）。オーナーの裁定が要る |

日本語の文（「{count} か所で除いて」）は数で形が変わらないので、直さない。

---

## 8. 台帳の候補（Integrator が書く）

- DFC-4055: 本 CR が用語集 3 語と `UF-230` を直した。行を閉じてよい。
- DFC-4083・4084・4085・3432・3861・3436: 名替えの PR が入ったら閉じる。DFC-4073 は 7 節の答えが出るまで残す。
- 新しい行の案: 「`ScheduleGeometry` が部品と型の 2 つを同じ名で指す（`ScheduleLayout` と同じ形、JDG-4687 の参考-5 と同じ根）。β の後に名を問う」。
- 新しい行の案: 「試験の中だけにある `drawn` の名 185 個の意味の読み分け（CR-933 の第 2 段）」。
- N7（DFC-2648・2640）と N6 の DFC-3780・3734 は、使用量のため 1/4 の後へ回した（BGQA122 の問 1 の推奨の理由）。

---

## 9. 確かめ（本 CR の Designer が走らせた）

数の命令:

```bash
git grep -ohE '\b[a-zA-Z_]*[dD]rawn[A-Z_][a-zA-Z_]*|\b[a-zA-Z_]*[a-z]Drawn\b|\bDRAWN_?[A-Z_]*|\b[A-Z_]+_DRAWN[A-Z_]*' -- src | sort -u | wc -l   # 150
comm -23 <(git grep -ohE '\b[a-zA-Z_]*[dD]rawn[A-Z_][a-zA-Z_]*|\b[a-zA-Z_]*[a-z]Drawn\b' -- tests | sort -u) \
         <(git grep -ohE '\b[a-zA-Z_]*[dD]rawn[A-Z_][a-zA-Z_]*|\b[a-zA-Z_]*[a-z]Drawn\b' -- src | sort -u) | wc -l   # 185（写しの木で名替えの後）
python -c "import json;r=json.load(open('docs/spec/_source/settings.json'))['blocks'][1]['rows'];print(len(r))"   # 69
```

検査の結果は PR の本文に貼る。
