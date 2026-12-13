# CR-849 —— タスク・コメントボックス・タスクグループがハイパーリンクを持つ

> 状態: ⭐ **仕様を当てた（BGQA34 の 1〜4 巡目の答え）。コードは後の Implementer の波**（5 節） —— 2026-12-06、Projects の Designer のスレッド「タスクにリンクを付ける仕様を書く」（枝 `claude/project-thread-p5bkph`、起点 develop `c8117010`）。
> 書き直した理由: 2026-10-25 の起草は、`CR-851` が当たる前の名（`kind`、`01-04-requirements.md` のような古いファイル、`AT-169`〜`AT-174` の仮の席）で書いていた。今の develop では、データの欄・MSPDI の写し・命令の拒否が既に仕様とコードにある（1 節）。本書は、残る画面と読み込みの行だけを今の名で書く。⛔ JSON の形と、既に出した名（`hyperlinkAddress`・`hyperlink`・`hyperlinkSchemeNotAllowed`）は変えない（`JDG-3807`）。
> 当てる裁定: `JDG-3081`〜`JDG-3085`・`JDG-3185`・`JDG-3314`・`JDG-3316`・`JDG-3317`・`JDG-3319`・`JDG-3320`（`DFC-3393`）。BGQA34 の 4 巡の答え（`docs/development-records/owner-qa/closed/goodrelax-qa-b34-cr849-hyperlink.md`、閉じた。`JDG-4560`〜`JDG-4569`、BOSS が割り当てた。4 巡目の問 9・問 10 は `JDG-4576`・`JDG-4577`、BOSS が割り当てた）。
> 新しい ID: `IMPS-2030`〜`IMPS-2033`、`HF-21`、`PR-51`〜`PR-56`、`IV-25`、`RS-97`・`RS-98`、`IC-171`、`SCN-105`〜`SCN-110`。`RS-98` と `SCN-105`・`SCN-106` は BOSS が後から予約した（SCN-99〜104 はほかの開いている PR のために空けてある）。`SCN-107`〜`SCN-110` は PR 44 のレビュー（M4）で足し、BOSS が予約した（足す前に、開いている枝の差分に `SCN-107` 以上が無いことを `git diff origin/develop...<枝> -- docs/spec | grep "^+" | grep -oE "SCN-1[0-9][0-9]"` で確かめた）。2026-12-06 に BOSS が CR-849 に予約した（`IMPS-2024` は別の席へ渡ったので `IMPS-2030` から）。予約の前に develop `c8117010` で測った最大: `IMPS-2023`・`HF-20`・`PR-50`・`IV-24`・`RS-96`・`IC-170`（`grep -ohE "\b<接頭辞>-[0-9]+\b" docs/spec/*.md docs/spec/_assets/*.md docs/spec/_source/*.json .claude/skills/spec-graph-check/retired.py | sort -t- -k2 -n -u | tail -1`）。開いている PR 23・28・31・32・37 の枝の差分にも、これらの ID は無い（`git diff origin/develop...<枝> -- docs/spec change-request | grep "^+" | grep -oE "(IMPS|HF|PR|IV|RS|IC)-[0-9]+"`）。
> 触ってよいファイル: `change-request/CR-849-…md`、`docs/spec/spec-ch1-3.md`（`CHN-9`）、`docs/spec/spec-ch4-02.md`（表 T-051・表 T-275）、`docs/spec/spec-ch4-04.md`（`FR-033` の注）、`docs/spec/spec-ch4-08.md`（`MK-13`）、`docs/spec/spec-ch4-09.md`（表 T-444）、`docs/spec/spec-ch4-13.md`（`FR-023`）、`docs/spec/spec-ch4-15.md`（表 T-663）、`docs/spec/spec-ch4-16.md`（`FR-036` の `IMPS-1143`）、`docs/spec/spec-ch4-17.md`（`RC-13`）、`docs/spec/spec-ch6-7.md`（表 T-220）、`docs/spec/08-10-test.md`（SCN）、`docs/spec/_assets/fig-icons.svg`（図 F-019）、`docs/spec/_source/` の `settings.json`・`property-items.json`・`display-words.json`・`notice-reasons.json`・`glossary.json`・`glossary-tables.json`・`icons.json`、それらから `npm run gen` が書く生成物、`docs/development-records/changelog.md`（1 行足す）、読む側の直し 2 か所（`src/adapter/screen-renderer/properties-panel.ts` の `HELD_BY_ON_A_TASK` に 2 行、`tools/generate_help_roster.py` の `LEFT_OUT_ROWS` に 1 つ —— 02 の 3.5、原稿の行と読む側を同じ波にする）、仕様の数と逐語と並びを主張する試験 7 つ（`tests/contract/cr-712-…`・`tests/contract/t-233-…`・`tests/contract/cr-665-…`・`tests/contract/dfc-3005-…`・`tests/unit/cr-405-…`、BGQA34 問 10 で `PR-48` の席が変わったので `tests/contract/cr-786-…`・`tests/unit/cr-811-…` —— 知らせの数・不変条件の数・指紋、ヘルプに載せない行の `IC-171`）、`npm run gen` が書く `docs/development-records/test-inventory.md` と `studies/82-anms-ndd-apply-plan/glossary-review/` の 2 つ、`docs/development-records/owner-qa/closed/goodrelax-qa-b34-cr849-hyperlink.md`。ほかは読むだけ。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 行は仮説 —— develop `c8117010` で反証した結果

| 主張（起草の時） | 今の develop で見たもの | 本書での扱い |
|---|---|---|
| GRS JSON にハイパーリンクの列は無い | 在る。`_assets/fig-erd-detail.md` の `AT-206`・`AT-207`（`Task`）、`AT-214`・`AT-215`（`TaskGroup`）、`AT-221`・`AT-222`（`CommentBox`）。スキーマ `_source/grs-document.schema.json` にも在る | 触らない。β の形は `JDG-3807` で確定 |
| MSPDI のハイパーリンクは素通しで運ぶ | タスクの 2 欄は交換相手の欄（`Task/Hyperlink`・`Task/HyperlinkAddress`）を持ち、`src/adapter/document-codec/mspdi-codec.ts` の `TASK_COLUMNS` が写す | 触らない。`EX-17` は足さない（データの表の交換相手の欄が既に言う） |
| 命令の拒否は無い | 在る。`_assets/tbl-agent-api-members.md` の 表 T-400 の `AV-4` の `hyperlinkSchemeNotAllowed`、`edit-document.ts` の `isRefusedHyperlinkAddress` | 触らない |
| GRS はクリップボードを読まない | 表 T-008 の `CHN-9` が「送信のみ・読まない」 | 人がハイパーリンク URL の欄に貼った 1 回の中身だけを読む（`JDG-3316`、BGQA34 の問 6） |
| 読んだファイルの危ない形のハイパーリンクを断る | 断らない。読み込みは `isRefusedHyperlinkAddress` を呼ばない | GRS JSON は開かない、MSPDI は外して知らせる（BGQA34 の問 5） |

### 0.2 裁定の鎖

`JDG-3081`（タスクは MSPDI の `HyperlinkAddress`・`Hyperlink` に写す。コメントとタスクグループは GRS JSON だけ）→ `JDG-3082`（アイコンはタスク・マイルストーンの名の右肩の上、コメントボックスの右肩の上）→ `JDG-3083`（タスクグループはアイコンを出さず、名を青い字に下線）→ `JDG-3084`（タスクグループ名はクリックで開き、ダブルクリックで編集）→ `JDG-3319`（待ちは 500 ms）→ `JDG-3320`（1 回の押下は前のタブ、`Ctrl` とホイールは閲覧環境に任せて後ろ、`S-208` を越えて動かせば開かない）→ `JDG-3085`・`JDG-3185`（`javascript:`・`vbscript:`・`data:` を、ブラウザーと同じ読み方で読んでから断る）→ `JDG-3314`（3 つとも MSPDI の名）→ `JDG-3316`（貼った中身から題も入れる）→ `JDG-3317`（備考の下・線の太さの上に 2 行、ボタンなし）。

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `CH-1`（構造化した日程データを出す）—— 日程の要素から、その根拠の文書へ 1 押しで行ける。MS Project のハイパーリンクと往復で揃う。

### ② レビュー観点のどの条項を当て、何が出たか

- 07 の R1（要求品質）—— 押したときの振舞いを、`Branding` の 表 T-349 の `BR-4` と同じ 3 文（新しいタブ・同じタブにしない・参照と参照元を知らせない）で書いた。`BR-4` を指すだけにしなかったのは、`BR-4` の文が `Branding` と `S-459` を名指すからである。タスクグループとコメントボックスは、タスクの行（`IMPS-2031`）を指す —— 1 か所が持ち、ほかは指す。
- 07 の R1（検証可能性）—— 待ちの長さ（500 ms）と、動かしたら開かない境目（`S-208`）を数で書いた。
- 出たこと: 起草の「`MK-13` の 1 回の押下」は `MK-13`（ダブルクリックの行）の持ち物ではない。1 回の押下と待ちは `HF-21` が持ち、`MK-13` には「ハイパーリンクを開かない」の 1 文だけを足した。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**。BGQA34 の「私が問わずに決めたこと」にも並べた）

1. ⭐ アイコンの押下は、名称ラベルの押下と数えない（`IMPS-2031` の最後の文）。アイコンを押すたびにタスクが選ばれたり、名前の欄が開いたりしないため。
2. ⭐ タスクグループ名を 1 回押したときも、タスクグループを選ぶ振舞い（`HF-15`）は変えない（`HF-21` の最後の文）。ハイパーリンクを持つかどうかで、選ぶ操作が変わらないため。
3. ⭐ アイコンは `hyperlinkAddress` があるときだけ描く。題だけでは描かない（押しても開く所が無い）。

⭐ 4 巡目で問うた 2 つ（説明の 1 行目、コメントボックスの 2 行の席）は、持ち主が答えた（問 9 a、問 10 は「フォントサイズの下、最前面に配置の上」）。ここには並べない。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | タスク・マイルストーンのハイパーリンクのアイコン（`IC-171`、外部リンクの印）を名称ラベルの右肩の上に描く。画像のエクスポートにも描く | 表 T-444 の `IMPS-2030` | `docs/spec/spec-ch4-09.md` |
| 2 | アイコンを押したら新しいタブで開く（同じタブにしない・参照と参照元を知らせない・指の形・説明はタイトルと URL の 2 行・名称ラベルの押下と数えない） | 表 T-444 の `IMPS-2031` | 同 |
| 3 | コメントボックスのアイコンを本文の箱の右肩の上に描き、振舞いはタスクと同じ | 表 T-663 の `IMPS-2032` | `docs/spec/spec-ch4-15.md` |
| 4 | タスクグループ名を青い字（`S-503`）に下線、アイコンなし、閲覧環境のハイパーリンクとして描く。1 回の押下は 500 ms 待って開く、2 回目が来たら `MK-13`、`Ctrl` とホイールは閲覧環境、`S-208` を越えたら開かない、選ぶ振舞いは変えない、エクスポートにも描く | 表 T-051 の `HF-21` | `docs/spec/spec-ch4-02.md` |
| 5 | タスクグループ名のダブルクリックでハイパーリンクを開かない | 表 T-023 の `MK-13` | `docs/spec/spec-ch4-08.md` |
| 6 | リンクの字の色の行に、タスクグループ名を足す | 表 T-236 の `S-503` | `docs/spec/_source/settings.json` |
| 7 | プロパティパネルの 2 行 × 3 実体（ハイパーリンク URL ／ ハイパーリンクのタイトル）。タスクは備考の下、コメントボックスはフォントサイズの下で最前面に配置の上（`PR-48` の注を書き換えた。BGQA34 問 10）、タスクグループは編集できるグループの下。貼り付けの読み方は URL の行の注 | 表 T-016 の `PR-51`〜`PR-56` | `docs/spec/_source/property-items.json`・`display-words.json` |
| 8 | ハイパーリンクのアイコンの行と図形。ヘルプには載せない（外部リンクの印は常識の図形 —— `IC-52`・`IC-53`・`IC-75` と同じ扱い） | 表 T-109 の `IC-171`、図 F-019、表 T-026 の `RC-13`、`FR-036` の `IMPS-1143` | `docs/spec/_source/icons.json`・`glossary.json`・`glossary-tables.json`（行の数 139 → 140）・`_assets/fig-icons.svg`・`spec-ch4-16.md`・`spec-ch4-17.md` |
| 9 | 編集グループを名乗るタスクグループで、ハイパーリンクの書き換えを断る | 表 T-275 の `GP-1` | `docs/spec/spec-ch4-02.md` |
| 10 | 文書の不変条件（GRS JSON を開かない）と、MSPDI では外して数を知らせる | 表 T-220 の `IV-25`、`FR-023` の 表 T-646 の `IMPS-2033` と RATIONALE、表 T-233 の `RS-98` | `docs/spec/spec-ch6-7.md`・`spec-ch4-13.md`・`_source/notice-reasons.json`・`display-words.json` |
| 11 | パネルで入れられないときの知らせ | 表 T-233 の `RS-97` | `_source/notice-reasons.json`・`display-words.json` |
| 12 | クリップボード: 人がハイパーリンク URL の欄に貼った 1 回の中身だけを読む | 表 T-008 の `CHN-9`、`FR-033` の RATIONALE | `docs/spec/spec-ch1-3.md`・`spec-ch4-04.md` |
| 13 | 受け入れの場面 | 8.1 節の `UC-003` の Feature に `SCN-105`・`SCN-106` | `docs/spec/08-10-test.md` |
| 14 | 変更履歴 | `docs/development-records/changelog.md` に 1 行 | 同 |

## 2. 影響（`impact.py` と `induced.py` で測った）

```
induced.py FR-109 FR-097 MK-13 T-444 T-051 S-503 BR-4 CHN-9 FR-033 T-220 T-016 GP-1 FR-023
  seeds 13 of 13、閉路 2: FR-097 ↔ MK-13、CHN-9 ↔ FR-033
  → どちらの閉路も、2 つの対象を同じ波で書いた
impact.py BR-4: FR-051 だけが指す —— BR-4 は変えない（新しい行は BR-4 を指さず、同じ 3 文を自分で持つ）
外部契約: GRS JSON のキー・スキーマ・Agent API・MSPDI の名は変わらない（JDG-3807）。読み込みの扱いが変わる（IV-25、IMPS-2033）—— BGQA34 の問 5・問 6 でオーナーが全行を見た（JDG-3274）
```

## 3. 消すもの（旧 → 新）

| 旧 | 新 |
|---|---|
| `CHN-9` の「送信のみ・読まない」 | 「送信が主で、読むのは人がハイパーリンク URL の欄に貼った 1 回の中身だけ」 |
| 起草の `EX-17`・`AT-169`〜`AT-174`・`P-` の仮の行 | 足さない —— 今の develop に在る行（0.1 の表）が持つ |
| 起草の画面の言葉「リンク」「リンクの題」 | 「ハイパーリンク URL」「ハイパーリンクのタイトル」（BGQA34 問 1・問 8） |

## 4. 数（予測 → 実測）

測り方: `bash .claude/skills/spec-graph-check/check.sh` の 1 節の数と、検査 27 の行の数を、当てる前（develop `c8117010`）と後で比べた。

| 数 | 予測 | 当てる前 | 当てた後 | 当たり |
| --- | --- | --- | --- | --- |
| tables | 変わらない | 400 | 400 | 当たり |
| figures | 変わらない | 30 | 30 | 当たり |
| rows | ＋10 から ＋11（`HF-21`・`PR-51`〜`PR-56`・`IV-25`・`RS-97`・`IC-171`。`RS-98` は後で足したので ＋12 まで） | 3588 | 3599 | 当たり（＋11。`RS-98` を含め、表 T-444・表 T-663 の `IMPS-`、表 T-646 の `IMPS-2033` は数えない） |
| uids | 変わらない | 232 | 232 | 当たり |

## 5. 継ぎ目（コード）と試験

この CR で src・tools に入れたのは、原稿の行を読む側が投げないための 2 か所だけである（02 の 3.5）: `properties-panel.ts` の `HELD_BY_ON_A_TASK` に `PR-51`・`PR-52`（`task`）、`generate_help_roster.py` の `LEFT_OUT_ROWS` に `IC-171`。ほかは生成物（`npm run gen`）。

⛔ 次の Implementer の波が要る（仕様は先に入った）:

| 継ぎ目 | 仕様 |
| --- | --- |
| 文書の不変条件 `IV-25` を `scheduleViolations` に足す（`tests/contract/document-invariants.contract.test.ts` の 3 件が、それまで赤） | 表 T-220 の `IV-25`、`FR-023` |
| MSPDI の取り込みで、`IV-25` を破るタスクのハイパーリンクを外し、`RS-98` で数を知らせる | 表 T-646 の `IMPS-2033` |
| プロパティパネルの 6 行の書き込み（`editTask`・`editCommentBox`・`editTaskGroup` の `hyperlinkAddress`・`hyperlink`）、`RS-97` の知らせ、貼り付けの読み取り（`paste` の中身の `text/html` の `<a href>` と文字、タイトルの欄に字があれば上書きしない） | 表 T-016 の `PR-51`〜`PR-56`、表 T-008 の `CHN-9` |
| 編集グループでの断り | 表 T-275 の `GP-1` |
| アイコン（`IC-171`）を名称ラベルとコメントボックスの右肩に描く、押して開く、説明 2 行、エクスポートにも描く | 表 T-444 の `IMPS-2030`・`IMPS-2031`、表 T-663 の `IMPS-2032` |
| タスクグループ名の青い字・下線・本物のハイパーリンク・500 ms の待ち・`Ctrl` とホイール | 表 T-051 の `HF-21`、`MK-13` |

試験は仕様だけを読む別のサブエージェントが書く。受け入れの場面は `SCN-105`〜`SCN-110`（アイコン、タスクグループ名、貼り付け、`RS-97`、`RS-98`、`IV-25`）。

## 6. 台帳（統合役に頼む文）

| 台帳 | 行 |
| --- | --- |
| `rulings.md` | BGQA34 の答えを 1 問 1 行で（`JDG-4560`〜`JDG-4569`。BOSS が割り当てた）: 問 1 a（パネルの 2 行の名前と貼り付けでタイトルも入れる）、問 2 a（形と説明）、問 2-2 a（外部リンクの印／External Link Icon、ボタンの名）、問 3 a（置き場）、問 4 a（編集グループで断る）、問 5 a（GRS JSON は開かない、MSPDI は外して知らせる）、問 6 a（外とつながる 8 行を確認、`JDG-3274`）、問 7 の自由回答（「押すとページの中で動くリンク が意味わからない。ハイパーリンク なら ハイパーリンクと書け。」）、問 7-2 a（3 つの形を全部書く）、問 8 a（「ハイパーリンク」にそろえる）。4 巡目の 2 問は BOSS が割り当てた番号で: `JDG-4576` 問 9 a（アイコンの説明の 1 行目は辞書の説明の文「ハイパーリンクを新しいタブで開く／Open the hyperlink in a new tab」、続けてタイトルと URL）、`JDG-4577` 問 10 の自由回答（「フォントサイズの下、最前面に配置の上にしろ。最前面に配置は見た目の話だろ？ハイパーは内容なので、見た目の上。」—— コメントボックスの並びを本文・フォントサイズ・ハイパーリンク URL・ハイパーリンクのタイトル・最前面に配置・線の太さ…にし、`PR-48` の注を書き換えた。`PR-50` はそのまま）。どれも状態は「適用済 —— 仕様は `CR-849`（コードは後の波）」。`JDG-3081`〜`JDG-3085`・`JDG-3185`・`JDG-3314`・`JDG-3316`・`JDG-3317`・`JDG-3319`・`JDG-3320` の状態を「適用済 —— 仕様は `CR-849`」へ |
| `defects.md` | `DFC-3393` の状態を「仕様は `CR-849` で入った。コードは後の波」へ |
| 検査の基準線 | 検査 37: `T-023 MK-13` の指紋（`MK-13` に 1 文を足した。辞書の語は変わらず、読み合わせた）を `--write-baseline` で。検査 37: `T-016 PR-48` の指紋（BGQA34 問 10 で注の席の文を書き換えた。辞書の語「最前面に配置」は変わらず、読み合わせた）も `--write-baseline` で。検査 97: below-unbuilt を 389 から 393 へ（2026-12-06、`bash .claude/skills/spec-graph-check/check.sh` の検査 97 の行で測った）（仕様が先に入り、コードは後の波）。検査 23: `property-items.json` の `/items[]/inputKinds[]` の免除 45 → 51（`PR-51`〜`PR-56` の「文字」6 つ。分類の語で、文ではない）。検査 84: `.claude/skills/spec-graph-check/source-names-allow.txt` に `screen | PR-51 | hyperlinkAddress | Hyperlink URL | JDG-3807: the frozen beta key (the MSPDI name HyperlinkAddress); the screen word is BGQA34 Q8 a` の形で `PR-51`・`PR-53`・`PR-55` の 3 行（`hyperlink` と Hyperlink Title は合う）。検査 37: `dictionary-table-pairing.txt` に新しい組 8 つ（`T-016` の `PR-51`〜`PR-56`、`T-109` の `IC-171`、`T-220` の `IV-25` —— 表の行と辞書の語を読み合わせた）を `--write-baseline` で |
| `perf-pending.md`（検査 66） | 次の番号の行に `CR-849`（仕様の行と生成物の語だけが変わる。この CR で毎フレームの仕事は変わらない —— `src/adapter/screen-renderer/display-words.json`・`icon-roster.json`・`icon-glyphs.json`・`notice-values.ts` などの生成された辞書と、`properties-panel.ts` の `HELD_BY_ON_A_TASK` の 2 行。アイコンと青い字を描く仕事は後の Implementer の波で入り、その波の行で測る）、コミットは本 CR の枝のコミット、触った `src/` のファイルは `src/adapter/screen-renderer/properties-panel.ts`／`display-words.json`・`icon-roster.json`・`property-items.json`（生成）／`src/framework/dom-screen-surface/icon-glyphs.json`（生成）／`src/use-case/advance-screen-session/notice-values.ts`（生成） |
| 版 | `dist/` の組み直しと `grsApp`・`grsRelay` の版の bump（検査 85） |
