# CR-911 —— タスクグループパネルは、タスクグループ名の幅を自分の 2 つの係数で見積もり、名前に使える幅に収まる名前を「…」で切らない

> 状態: ⭐ **仕様を当てた（コードはまだ —— 6 節を Implementer の波で直す）**。 —— 2026-12-25、Projects の Designer のスレッド「左のパネルの名前の切れ方を戻す」（枝 `claude/project-thread-9gg2jk`、develop `da85f28f` から）。
> 当てる方針: オーナーの答え BGQA80 の問 1 の「a」（オーナーの 2026-12-25 00:23Z の「全て提案通りにしろ」を、BOSS-Coordinator が「3 問とも推奨の a」と読んで伝えた）。裁定の行は `JDG-4743`（問 1）と `JDG-4744`（問 2）である（BOSS-Coordinator が 2026-12-25 00:32Z に伝えた。Integrator の手元の commit に入っていて、本 CR を書いた時点では develop にまだ無い）。
> 範囲: BGQA80 の問 1 だけ。問 2（目盛の数字、a ＝ 今のまま）は仕様を変えない。問 3（Mac の測り）はほかのスレッドが進める。
> 新しい ID: 設定値の行 S-652・S-653・シナリオ SCN-166。2026-12-25 00:26Z に develop `da85f28f` と最近の 40 本のリモートの枝を `git grep` で数えた —— 使っていた番号は S-651・SCN-165（PR 150 の枝 `claude/project-thread-ejj7jt` の CR-910）・IMPS-2103・T-746・FR-383 までだった（`S-999` は古い CR の例の文字で、行ではない）。CR の番号は Integrator が確かめた（BOSS-Coordinator が 2026-12-25 00:27Z に伝えた）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の鎖

| 裁定 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| BGQA80 の問 1「a」（`JDG-4743`） | 「パネルの名前だけ、CR-909 の前の見積もり（半角 0.5・全角 1.0）で切る。名称ラベル（太さ 600）は 0.62・1.09 のまま変えない。仕様は、パネル用の係数 2 つを表 T-206 に足し、`IMPS-1967` を直す。代償: 見積もりより広く描く書体では、名前の末尾が「…」無しで隠れる（`IMPS-1969`）」 | `S-652`・`S-653`（新）・`IMPS-1967`・`FR-085` の RATIONALE・`FR-093` の STATEMENT の括弧・表 T-026 の `RC-3` |
| BGQA80 の問 2「a」（`JDG-4744`） | 目盛の数字は今のまま（0.62） | 変えない。`S-83`・`S-84`・`IMPS-712` に触れない |
| BGQA80 の問 1 の推奨の文 | パネルの初めの幅（`S-79`）は変えない（案 c を採らない） | 変えない |
| BGQA78 の問 1（`JDG-4737`） | 重ならない要求（`FR-383`）は描画領域のタスクとマイルストーンの名称ラベルに当てる。左のパネルの名前は範囲の外 | 変えない。`FR-085` の RATIONALE に「範囲の外なので、係数を替えても名称ラベルの重なりは変わらない」と書いた |
| BGQA78 の問 2（`JDG-4738`）・`CR-909` | 名称ラベルの係数は半角 0.62（`S-30`）・全角 1.09（`S-650`）。実測しない方針（`LM-2a`）を守る | 変えない。パネルの 2 つの係数も概算であり、実寸を測らない（`IMPS-1939` のまま） |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`GL-001`。1 つのタスクグループ ＝ 1 対象（`FR-085` の RATIONALE）を読むには、左のパネルのタスクグループ名が読めなければならない。`CR-909` で係数を名称ラベル（太さ 600）に合わせた結果、太さ 400 で描くタスクグループ名が、後ろに幅を余したまま「…」で切れた（BGQA80 の問 1 の絵 `q1-panel-names.png`・`q1-panel-sample-website-en.png`）。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1b**（文の決まり・仕様の重複・食い違い）と、規則 02 の 1 節の 2（`impact.py` と `induced.py`、2 節に結果）。

出たこと（食い違い）: `FR-093` の STATEMENT は「ラベルが占める幅を、`S-30` と `S-650` で概算する」と全部のラベルに言う。`IMPS-1967` がタスクグループ名だけ別の係数を使うと、2 つの MUST が食い違う。⇒ 式の持ち主は `FR-093` のままにし、STATEMENT に「タスクグループパネルのタスクグループ名だけは、`FR-085` の `IMPS-1967` が 2 つの係数を替える」という括弧を足した。係数を替える規則は `IMPS-1967` だけが持つ。`FR-093` の RATIONALE の「太さ 400 の字（タスクグループ名・目盛の字・担当と完了率のラベル）は見積もりより狭く描かれる」からタスクグループ名を外し、`FR-085` の RATIONALE を指す 1 行を足した。

出たこと（重複）: 選んだ理由と代償は `FR-085` の RATIONALE（`IMPS-1967` の段）だけが持つ。`S-652`・`S-653` の注は測りの記録だけを持ち、規則は `IMPS-1967` を指す。`FR-093` は指すだけ。

出たこと（範囲）: `IMPS-1967` は「幅の判定」だけを言っていたが、コード（`src/adapter/screen-renderer/task-group-panel.ts` の `labelCutToFit`）は、打ち切る位置（残す字と `…` の幅）も同じ概算で求める。判定だけを別の係数にすると、判定と打ち切る位置が食い違う。⇒ `IMPS-1967` を「幅の判定と打ち切る位置」にした。エクスポートは画面と同じ位置で切る（表 T-076 の `EP-3`）ので、エクスポートも同じ係数で切る —— `EP-3` は変えない。

出たこと（文の決まり）: 足した文と書き直した文は主語（`GRS`）と動詞を持ち、代名詞を使わない。受け身は使っていない。

出たこと（外に出る名）: 画面の語・`GRS JSON`・`Agent API`・MCP の名は作らず、変えない。`S-652`・`S-653` は、`S-650`・`S-651` と同じく鍵を持たない 表 T-206 の行（「文書には保存しない」定数）にした —— 新しい鍵・表 T-104 の確定名・画面の語を作らない。`GRS JSON` のスキーマに出ない。

出たこと（OKPN）: `S-652`・`S-653` は鍵を持たないので、新しい鍵の名は生まれない。行の値の欄は「タスクグループパネルのタスクグループ名の幅の概算の、半角の係数」「`S-652` の相方の全角の係数」と、何に使う値かを名で言う —— `S-650`（名称ラベルとほかのラベルの全角の係数）と読み違えない。既存の鍵 `labelCoef`（`S-30`）の名と意味は変えない（改名は CR-909 の申し送りのまま）。

出たこと（OMPV）: `S-652` は半角の係数、`S-653` は全角の係数で、どちらも 1 つの値に 1 つの意味（タスクグループパネルのタスクグループ名の幅の概算）である。`S-30`・`S-650` の意味は変わらない —— 名称ラベルとほかのラベルの係数のままである。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **新しい係数は 表 T-206 の鍵の無い行 2 つにした**（`S-652` 半角 0.5・`S-653` 全角 1）。BGQA80 の問 1 の a の文（「パネル用の係数 2 つを表 T-206 に足す」）のとおりである。`S-650` の隣に置いた。
2. ⭐ **`IMPS-1967` に「名称ラベルの係数を使わない」の 1 文を足した。** コードの波で `labelWidth` をそのまま呼び続ける誤りを、試験で止められるようにするためである。
3. ⭐ **`IMPS-1967` を「幅の判定と打ち切る位置」に広げた**（② の「範囲」）。
4. ⭐ **`S-652`・`S-653` に 🔎 を付けなかった。** 値は `CR-909` の前の値だが、BGQA80 で太さ 400 の字ごとの幅を Windows の 2 書体で測り、隠れる名前を数えたうえで選んだ値である。Mac と BIZ UDPGothic で数えていないことは注に ⚠️ で書いた。
5. ⭐ **表 T-026 の `RC-3` に `S-652`・`S-653` を足した。** `IMPS-1969` の代償の段が「係数を選び直す義務は `RC-3` が持つ」と書くので、`RC-3` が 2 つの係数を名指さないと義務の行き先が無い。
6. ⭐ **利用者が `labelCoef`（`S-30`、画面の語「幅の概算係数」）を変えても、タスクグループパネルの名前の切り方は変わらない、と `FR-085` の RATIONALE に書いた**（PR 154 のレビューの N1）。BGQA80 の問 1 の a（「表 T-206 に足す」）から出る結果で、`S-652`・`S-653` は画面のどの操作も変えない定数である。
7. ⭐ **シナリオ `SCN-166` は UC-002 の Feature に置いた。** `FR-085` の ORIGIN が `UC-002.OK` だからである。PR 150（CR-910）が足す `SCN-163`〜`SCN-165`（UC-001 の Feature）と別の所である。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | タスクグループ名の 2 つの係数を足す | `S-652`（新、0.5）・`S-653`（新、1） | `docs/spec/_source/settings.json`（表 T-206） |
| 2 | タスクグループ名の幅の判定と打ち切る位置を 2 つの係数で求め、名称ラベルの係数を使わない | 表 T-460 の `IMPS-1967` | `docs/spec/spec-ch4-01.md` |
| 3 | 理由と代償（`IMPS-1969`） | `FR-085` の RATIONALE | `docs/spec/spec-ch4-01.md` |
| 4 | 式の持ち主から例外を指す | `FR-093` の STATEMENT の括弧・RATIONALE の 2 行 | `docs/spec/spec-ch4-01.md` |
| 5 | 選び直す義務の行に 2 つの係数を足す | 表 T-026 の `RC-3` | `docs/spec/spec-ch4-17.md` |
| 6 | 試験の場面 | `SCN-166`（UC-002） | `docs/spec/08-10-test.md` |
| 7 | 変更履歴に 1 行 | — | `docs/development-records/changelog.md` |
| 8 | 生成物（`npm run gen` の出力） | `tbl-settings.md`・`tbl-row-id-prefixes.md`・`source-relations.json`・`tbl-published-entries.md`・`docs/review/public-entry-index.md` | 生成 |
| 9 | 式を述べる 3 か所から `IMPS-1967` の係数を指す（PR 155 の Implementer の気づき） | 表 T-075 の `UF-133`・Chapter 5.2 の `LC-5`・`PI-5` の `labelWidth` | `docs/spec/spec-ch5-01.md`・`docs/spec/spec-ch5-02.md`・`docs/spec/_source/published-entries.json` |

## 2. 影響（`impact.py` と `induced.py` で測った。2026-12-25、develop `da85f28f`）

```
誘導部分グラフ（FR-093 FR-085 IMPS-1967 IMPS-1969 T-460 T-459 S-30 S-650 S-652 S-653 T-206 RC-3 T-026 FR-383）:
  仕様のオブジェクトでないもの: IMPS-1967 IMPS-1969 S-652 S-653（IMPS- は数えられず、S-652・S-653 はまだ無い）
  種 10 / 14、種の間の辺 27、閉路 1
  大きさ 5 : FR-093 FR-383 RC-3 S-30 S-650
  → 本 CR が書いたのは FR-093（STATEMENT の括弧と RATIONALE の 2 行）と RC-3 の 2 つで、1 つの計画・1 回の書き込みで書いた。
    FR-383・S-30・S-650 は読んだだけで変えていない（S-30・S-650 の意味は変わらず、例外は FR-093 の STATEMENT が指す）
impact.py FR-085: 指す要求 18 件 / 参照 74 箇所。指す先に表 T-206・表 T-076・表 T-026・S-30・S-650・RC-3。
  書いたのは IMPS-1967 の行と RATIONALE の IMPS-1967 の段だけで、ほかの行は変えていない
impact.py T-206: 293 行、指す要求 72 件 —— 足したのは S-652・S-653 の 2 行だけで、ほかの行は変えていない
impact.py RC-3: 指す要求 4 件（FR-093・FR-085・FR-383・FR-039）と tbl-settings の 3 節 —— 書いたのは RC-3 の対象・理由・判断のセルだけ
外部契約（GRS JSON・Agent API・MCP）: 変わらない
画面の語: 変わらない
```

⚠️ **見た目に効く所**: タスクグループパネルとエクスポートの絵のタスクグループ名が、`CR-909` の前の切れ方に戻る（見本 6 文書の 118 件で、切る名前が 77 件 → 59 件。BGQA80 の問 1）。描画領域の名称ラベル・目盛・コメントボックス・プロパティパネルの入力欄は変わらない。⇒ Integrator の e2e の絵の基準のうち、タスクグループパネルを写す絵が動きうる。

⚠️ **PR 150（CR-910）との重なり**: 同じファイル `spec-ch4-01.md`・`08-10-test.md` を触るが、同じ行は触らない。PR 150 は `spec-ch4-01.md` の表 T-038 と表 T-243 の後（636〜701 行あたり）、`08-10-test.md` の UC-001 の Feature の末尾を直す。本 CR は `FR-093`（543〜570 行あたり）と `FR-085` の表 T-460 と RATIONALE（735〜775 行あたり）、UC-002 の Feature の末尾を直す。

## 3. 消すもの（旧 → 新）

| 旧 | 新 |
| --- | --- |
| `IMPS-1967`「`GRS` は、タスクグループ名の幅の判定を `FR-093` の概算で行うこと。」 | 幅の判定と打ち切る位置を、`FR-093` の式の係数を `S-652`・`S-653` に替えた概算で求める ＋ 名称ラベルの係数（`S-30`・`S-650`）を使わない |
| `FR-085` の RATIONALE「係数（`S-30`・`S-650`）を選び直す義務は 表 T-026 の `RC-3` が持つ」 | 係数（`S-652`・`S-653`）を選び直す義務は `RC-3` が持つ ＋ `IMPS-1967` の理由と代償の 7 行 |
| `FR-093` の STATEMENT（例外なし） | ＋「タスクグループパネルのタスクグループ名だけは、`FR-085` の `IMPS-1967` が 2 つの係数を替える」 |
| `FR-093` の RATIONALE「太さ 400 の字（タスクグループ名・目盛の字・担当と完了率のラベル）」 | 太さ 400 の字（目盛の字・担当と完了率のラベル）＋ タスクグループ名は `IMPS-1967` の別の係数で見積もる 1 行 |
| `RC-3` の対象「`S-30` と `S-650`」 | ＋ `S-652`・`S-653`、判断のセルに BGQA80 の数え方 |

## 4. 数（予測 → 実測）

測り方: `bash .claude/skills/spec-graph-check/check.sh` の 1 節の数を、当てる前（develop `da85f28f`）と後で比べた。

| 数 | 予測 | 当てる前 | 当てた後 | 当たり |
| --- | --- | --- | --- | --- |
| tables | 変わらない | 406 | 406 | 当たり |
| rows | +2（`S-652`・`S-653`） | 3688 | 3690 | 当たり |
| uids | 変わらない | 238 | 238 | 当たり |
| figures | 変わらない | 33 | 33 | 当たり |

## 5. 試験（Implementer が足す・直す）

1. **`SCN-166`（Vitest、クラウドでも走る）** —— 既定の設定で、深さ 1 の「ZetaHeadTaskGroup」（字の大きさ 15.84375 px）と深さ 2 の「業務設計 - 財務・管理会計」（12.1875 px）を全文で出し、深さ 1 の「Integration test of the order intake and the billing run across every branch office」を `…` で切る。⭐ **直す前のコードで赤になることを確かめた**（2026-12-25、develop `da85f28f`、使い捨ての試験 `tests/unit/zz-panel-probe.test.ts` で `taskGroupPanelFromSchedule` を呼んだ。試験は消した）:

   | 名前 | 今のコード（0.62・1.09） | 係数を 0.5・1.0 にしたコード |
   | --- | --- | --- |
   | ZetaHeadTaskGroup（深さ 1） | `ZetaHeadTaskGr…` | `ZetaHeadTaskGroup` |
   | 業務設計 - 財務・管理会計（深さ 2） | `業務設計 - 財務・管…` | `業務設計 - 財務・管理会計` |
   | Integration test of …（深さ 1） | `Integration te…` | `Integration test o…` |

   ⚠️ 深さ 2 の名前の見積もりは 0.5・1.0 で 152.34 px、名前に使える幅（`IMPS-1964`）は 153.33 px で、余りは 0.99 px しかない（PR 154 のレビューの N4）。既定の値で決まるので試験は揺れないが、字下げ（`S-37`）か掴み代（`S-138`・`S-218`）の既定の値を変える CR は、この場面の名前を選び直す。
   下書き: `tests/contract/t-460-task-group-name-cut.test.ts` の `titleOf` と `named`（`t-038-layout-stage` の `scheduleOf`・`settingsOf`）。
2. **名称ラベルの係数を使わないこと（`IMPS-1967` の 2 文目）** —— 同じ名前の描画領域の名称ラベルの見積もり（`labelWidth`）が 0.62・1.09 のままであることを、パネルの見積もりと並べて確かめる。
3. ⚠️ **コードの波で見直す試験**（今は緑。直したコードで赤になりうる）:
   - `tests/system/measured-sweep.test.ts` の 2944 行の注（「IMPS-1967 shows them whole at 0.62 (CR-909)」）—— 注の数を新しい係数に合わせる。
   - `tests/contract/dfc-612-fr-085-a-task-group-name-is-cut-once-and-the-rest-is-hidden.test.ts`（`IMPS-1969`）・`tests/system/press/press-a7-task-group-panel.test.ts`・`tests/contract/dfc-49-one-indent-for-the-screen-and-the-picture.test.ts` —— 名前の長さか幅を `CR-909` の係数で選んでいたら、新しい係数で選び直す。確かめる中身を弱めない。

## 6. コードの波への申し送り（Implementer）

- `S-652`・`S-653` は 表 T-206 の鍵の無い行なので、生成器の群（`tools/generate_entity_types.py` の `NOT_STORED_LABEL_SIZES` の形）に足して、`NOT_STORED_LABEL_SIZES['S-652']` のように読む（規則 02 の 3.5）。本 CR は生成器を触っていない。
- `src/adapter/screen-renderer/task-group-panel.ts` の `labelCutToFit` は、判定（全文の幅）・`…` の幅・1 字ずつの幅のどれも `labelWidth(…, settings)` で求めている。3 つとも `S-652`・`S-653` で求める（`IMPS-1967`）。`label-width.ts` の `labelWidth` は `labelCoef` と `S-650` を読むので、係数を引数で受ける形を足すか、パネル用の関数を足す（どちらにしても `FR-093` の式は 1 つのまま —— 係数だけが替わる）。名称ラベル・プロパティパネル（`IMPS-51`）・コメントボックスは今のまま `S-30`・`S-650` を読む。
- `labelWidth` の形を変えると、表 T-075 の `UF-133`・Chapter 5.2 の `LC-5`・`published-entries.json` の `PI-5` の `labelWidth` の文が式を述べているので、仕様と食い違わないか確かめる。食い違えば Designer に頼む（01 の ⑤）。
- `// Spec:` に `IMPS-1967`・`S-652`・`S-653` を書く。

## 7. 再現

```
cd <repo>
bash .claude/skills/spec-graph-check/check.sh
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/induced.py FR-093 FR-085 IMPS-1967 IMPS-1969 T-460 T-459 S-30 S-650 S-652 S-653 T-206 RC-3 T-026 FR-383
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py FR-085
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py T-206
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py RC-3
```

## 8. 台帳への文案（Integrator が書き写す）

- rulings.md の `JDG-4743` の状態欄: 「仕様に当てた（`CR-911`、表 T-206 の `S-652`・`S-653`、`FR-085` の `IMPS-1967`）。コードは Implementer の波」。
- handoff.md へ: 「`CR-911` の仕様の PR は、仕様だけで develop に入れても試験は赤にならない（`S-652`・`S-653` は生成器の群にまだ入っていない）。コードの波で、タスクグループパネルの `labelCutToFit` を `S-652`・`S-653` で求め、`SCN-166` を足す（CR-911 の 5 節と 6 節）。タスクグループパネルを写す e2e の絵の基準が動きうる。Mac の YuGothic と BIZ UDPGothic で、パネルの名前の隠れる数を数えていない（BGQA80 の問 3 と一緒に数える）」。
