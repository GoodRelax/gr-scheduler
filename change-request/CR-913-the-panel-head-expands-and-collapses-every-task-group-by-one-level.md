# CR-913 —— タスクグループパネルの頭に、すべてのタスクグループを 1 階層展開するボタンと 1 階層折りたたむボタンを足す

> 状態: ⭐ **仕様を当てた（コードはまだ —— 6 節を Implementer の波で書く）**。BGQA82 の問 1〜3 はどれも a で決まった（オーナー、2026-12-26 JST）。問 1（動きの読み）は、1 回目の答え「すべてのタスクグループを、いま見えている所から 1 階層ずつ折りたたむ／展開する、となっていたら OK」を受けて、ツリー図の例で 2 回目を問い、オーナーが a（例 1〜4 とまれな場面のとおり）を選んだ。本 CR の読みは変わらない。 —— 2026-12-25、Projects の Designer のスレッド「1 階層だけ展開と折り畳みを足す」（枝 `claude/project-thread-ewtjm2`、develop `cb070480` から）。
> 当てる方針: オーナーの BGQA81 の問 3 の回答に書いた機能の要望（`docs/development-records/rulings.md` の `JDG-4749`、2026-12-26 02:38 JST。原文は 0.1 節）。読みと名と形と並びは、BGQA82（`docs/development-records/owner-qa/goodrelax-qa-b82-expand-collapse-one-level.md`）でオーナーに問うた。
> 新しい ID: 行 `HR-9`・`HR-10`（表 T-015）・`HF-22`・`HF-23`（表 T-051）・`IC-172`・`IC-173`（表 T-109）、シナリオ `SCN-168`〜`SCN-172`、用語集の鍵 `expandAllOneLevelIcon`・`collapseAllOneLevelIcon`。2026-12-25 18:20Z に develop `cb070480` と最近の 40 本のリモートの枝を `git grep` で数えた —— 使っていた番号は `HR-8`・`HF-21`・`IC-171`・`SCN-167` までだった（`HF-120`・`IC-999` は古い CR の文の中の字で、行ではない）。CR と GQA の番号は Integrator が確かめた（BOSS-Coordinator が 2026-12-25 17:42Z に伝えた）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の鎖

| 裁定 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| BGQA81 の問 3 の回答（オーナー、2026-12-25） | 下の原文 | 本 CR の起こり。置き場（`[vv]` の右、`[+]` の左）と、例の動き |
| BGQA11（`JDG-3688`・`JDG-3901`・`JDG-3906`） | 頭の ∧∧・∨・∨∨ の札と説明の文 | 変えない。新しい札は既存の「1 階層展開」（`IC-90`・`IC-92`）と同じ綴りにしない（BGQA82 の問 3） |
| BGQA82 の問 1・問 2・問 3（オーナー、2026-12-26 JST） | 問 1: 1 回目は「すべてのタスクグループを、いま見えている所から 1 階層ずつ折りたたむ。すべてのタスクグループを、いま見えている所から 1 階層ずつ展開する。となっていたら OK」（ツリー図の例で示せ）。2 回目は a（ツリー図の例 1〜4 とまれな場面のとおり）。問 2: a（右向き・左向きの山 1 本、`[<]`・`[>]` の順）。問 3: a（札「すべて 1 階層展開」「すべて 1 階層折りたたみ」と説明の文） | `HR-9`・`HR-10` は 2 行の条件の読み。`HF-10` の並び・`RC-13`・図 F-019・`display-words.json`・`glossary.json` は問 2・問 3 の a のとおり（仮でなくなった）。問 1 の 2 回目の a で、`HR-9`・`HR-10`・`SCN-168`〜`SCN-172` の読みが決まった |
| `JDG-1860`・`JDG-4641` | 「折りたたむ」の綴り | 原文の「折り畳む」を字のまま当てず、「折りたたむ」で書いた（規則 02 の 2.6 の ★ の語の決まり）。BGQA82 の問 3 の a（札「すべて 1 階層折りたたみ」）で、オーナーがこの綴りを選んだ |
| 表 T-026 の `RC-13`（図形を決めるのは利用者） | 折りたたみの図形の家族 | 原文の `[>]`・`[<]` を、∨ と同じ線の右向き・左向きの山 1 本で描いた。BGQA82 の問 2 の a で、オーナーがこの図形を選んだ |

原文（BGQA81 の問 3 の回答。`docs/development-records/rulings.md` の `JDG-4749` に、オーナーの文が「／」の改行で残っている）:

```text
その後1つだけ、機能を足したい。
概要:
   画面左上の [vv] 全てのタスクグループを展開の右、[+]の左に下記の機能を足す。
   [>] 全てのタスクグループを1階層展開する。
   [<] 全てのタスクグループを1階層折り畳む。
動作:
# データ
   Lv1
      Lv2
   Lv1
     Lv2
         Lv3
   Lv1
# 現在の表示状態
   Lv1
   Lv1
     Lv2
# [>]押下
   Lv1
      Lv2
   Lv1
     Lv2
         Lv3
   Lv1
# [<]押下
   Lv1
   Lv1
     Lv2
理由:
あと1階層だけ深く見たいとき、ホイールで拡大縮小したり [v] [vv]で調整すると、ねらい目の展開にならないため。
これが終わってから、UATしたい。
```

**読み**（BGQA82 の問 1 の 2 回目の a で、オーナーがこの読みを選んだ）: 例では、`[>]` は 1 つ目の Lv1 の子と 2 つ目の Lv1 の孫を一度に出し、`[<]` は同じ 2 つを一度に隠す。⇒ 全体でいちばん深い段や、いちばん浅い段だけを動かすのではなく、**枝ごとに、いま描いているいちばん深い所から 1 階層だけ**動かす。全体でいちばん深い段（Lv3）だけを畳む読みなら、`[<]` の後も 1 つ目の Lv1 の下の Lv2 が残り、例と合わない。全体でいちばん浅い折りたたみ（1 つ目の Lv1）だけを開く読みなら、`[>]` の後に Lv3 が出ず、例と合わない。「現在の表示状態」と `[<]` の後に 3 つ目の Lv1 が無いのは書き漏れと読んだ —— 3 つ目の Lv1 を親に格納していた読みなら、`[>]` が格納を解くことになり、`HR-9` が格納を残すことと食い違う。

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`CH-4`（説明を読まずに操作できるようにする）と `GL-006`（初見で使える）。原文の理由のとおり、「あと 1 階層だけ深く見たい」は今、ホイールの縦の拡大縮小（深さが全体で一様に変わる）か、∨・∨∨（範囲が 1 つのタスクグループか全部）でしか寄せられず、ねらった絵にならない。1 回の押しで、いまの絵から枝ごとに 1 階層だけ動かす入口を頭に置く。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1b**（文の決まり・仕様の重複・食い違い）・**P-4**（1 つの物に 1 つの語）・**R2**（規則と値の在り処が 1 つ）と、規則 02 の 1 節の 2（`impact.py` と `induced.py`、2 節に結果）。

出たこと（在り処）: 操作が何をするかは表 T-015 の `HR-9`・`HR-10` だけが持ち、入口の置き場・図形・濃さ・「元に戻す」は表 T-051 の `HF-22`・`HF-23` だけが持つ（`HR-7` と `HF-13`、`HR-4` と `HF-11` と同じ分け方）。タスクグループが取る値は表 T-328 が持つ —— 新しい出来事は作らず、`HR-9` は選んだ物ごとの `expandOneLevelPressed`、`HR-10` は選んだ物ごとの `collapseBelowPressed` に当てた。表 T-328 の 2 つの出来事の入力の欄に `IC-172`・`HF-22`・`HR-9` と `IC-173`・`HF-23`・`HR-10` を足した —— `IMPS-778` が「表 T-328 に無い操作で `showMode` を書き換えない」と言うので、足さないと新しい入口が書き換えを許されない。

出たこと（語）: 「木で描くタスクグループ」を `HR-9` の 1 か所で定め、`HR-10` と `HF-22`・`HF-23` は `HR-9` を指す。「折りたたまれている」（`IMPS-1979`、ピン止めで描く行を含まない）と別の語にしたのは、選ぶ物を決めるときにピン止めを数えない（決定 3）からである。濃さは既存の語「折りたたまれている」（`IMPS-1979`・`IMPS-1980`）のまま決める。

出たこと（食い違い）: `IMPS-1987` の「頭が持つ入口を 5 つ」を 7 つにした。`IMPS-1987` の理由の「入口の数の違いは `IMPS-1986` の 1 つの違いから出る」は、頭だけが持つ入口ができたので偽になる —— 頭に無い 2 つと頭だけの 2 つを分けて書き直した。`HF-13` の理由の「押すたびに違う量を展開する入口は、何が起きるかを押す前に読めない」とは、量が 1 階層と決まっていて、どこが動くかは押す前の絵で読めるので食い違わない、と `HR-9` の理由に書いた。`HF-10` の理由の「折りたたむ向きが先、展開する向きが後」は、新しい対の中にも当てた（BGQA82 の問 2 の a で、オーナーが `[<]`・`[>]` の順を選んだ）。

出たこと（重複）: 持ち主の例は `HR-9` の理由の 2 行と `SCN-168` に置いた。`SCN-168` は例の形を、名前を付けたタスクグループで書いたもので、規則は持たない。

出たこと（文の決まり）: 足した文と書き直した文は主語（`GRS`）と動詞を持ち、代名詞を使わない。受け身は使っていない（PR 163 のレビューで見つかった受け身の文 11 か所と「その枝」などの指す語を、`GRS` を主語にした文と名に書き直した）。

出たこと（外に出る名）: 画面の語 4 つ（札 2 つ・説明の文 2 つ、日本語と英語）と、図形 2 つを新しく作る。どれもオーナーの裁定が要るので BGQA82 の問 2・問 3 で問い、どちらも a（推奨の案）に決まった。`GRS JSON`・`Agent API`・MCP の名は作らず、変えない（決定 8）。用語集の鍵 2 つ（`expandAllOneLevelIcon`・`collapseAllOneLevelIcon`）は内部の名で、既存の `expandAllIcon`・`collapseAllIcon` の形に合わせた。

出たこと（OKPN・OMPV）: 新しい札「すべて 1 階層展開」は、既存の「配下を展開」（`IC-74`、すべてを展開する）とも「1 階層展開」（`IC-90`・`IC-92`）とも綴りが違う。「1 階層展開」とそのまま名づけると、頭に同じ札のボタンが 2 つ並ぶ（BGQA82 の問 3 の理由）。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **選ぶ物は「木で描く子を持たない物」と「木で描く子がどれも木で描く子を持たない物」** —— 枝ごとの先端で決める（0.1 節の読み）。1 つのタスクグループの下で深さが違う枝では、`[<]` は描いているいちばん深い段だけを隠す（`SCN-169`）。BGQA82 の問 1 で確かめる。
2. ⭐ **段 0 も選ぶ物に入る** —— 何も描いていない絵の `[>]` は最上位を展開し（`HF-16` と同じ絵）、最上位だけの絵の `[<]` は最上位も折りたたむ（`HF-12` と同じ絵、頭に数が出る）。`HR-2` が頭を段 0 と定めているのに合わせた。BGQA82 の問 1 の例 3（2 回目の a）で、オーナーがこの動きを選んだ。
3. ⭐ **ピン止めを数えない** —— 選ぶ物は、どのタスクグループもピン止めしていないものとして決める（`HR-9` の理由）。ピン止めした行は、押した後も `GRS` がピン止めで描く（表 T-329 の `TD-2`・`TD-3`）。
4. ⭐ **格納（`HR-6`）は、ほかの子を描いている間は残す** —— `HR-9` は子をみな格納したタスクグループを選び、`HR-7` が格納を解く（同じタスクグループの ∨ と同じ）。`SCN-171`。
5. ⭐ **ホイールの縦の倍率で描かない段も「描いていない」に数える** —— 原文の理由（拡大縮小で決まった絵から 1 階層深く見たい）のため。`[>]` が子を `shown` にするので縮めても残り、`[<]` は `hiddenUntilZoomIn` にするので縦のズームインで戻る（`HR-7`・`HR-4` のまま）。
6. ⭐ **濃さは既存の決まり（`IMPS-1979`・`IMPS-1980`）で決め、薄い押しの理由の行（表 T-233）は作らない** —— 頭の ∨（`HF-16`）が理由の行を持たないのと同じ。新しい画面の語を増やさない。
7. ⭐ **倍率と表示位置を動かさず、1 回の押しは選んだ物の数によらず「元に戻す」の 1 段**（`HF-10`・`UN-14` と同じ）。
8. ⭐ **`Agent API` の命令と MCP の道具を足さない** —— 頭の新しい押しは、選んだ物のそれぞれを押した `expandOneLevel`（`CM-113`）・`collapseBelow`（`CM-115`）と同じ値を書く。命令の説明（`document-commands.json`）も変えない。AI が同じことをするときは、選ぶ物を自分で決めて既存の命令を束で送る。
9. ⭐ **キーの割り当て（表 T-036）は足さない** —— 原文が求めていない。
10. ⭐ **並びは「すべて展開する」の右から `[<]`・`[>]` の順**（`HF-10`）。原文は `[>]`・`[<]` の順に書いたが、頭の並びは折りたたむ向きが先（`HF-10` の理由）。BGQA82 の問 2 の a で決まった。`tools/generate_help_roster.py` の画面の順も同じ順にした（`npm run gen` が止まらないよう、生成器の持つ順を `HF-10` に合わせた）。
11. ⭐ **用語集の 2 つの定義は、画面の説明の文に「枝ごとに …」の 1 文を足した形にした** —— 画面の文は短く、用語集は選ぶ物の範囲まで言う。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | 2 つの操作 | 表 T-015 の `HR-9`・`HR-10`（新）と理由 | `docs/spec/spec-ch4-02.md` |
| 2 | 2 つの入口（置き場・図形・濃さ・倍率・元に戻す・薄い間の押し。`HF-23` の倍率・表示位置・元に戻す・薄い間の押しは `HF-22` を指す） | 表 T-051 の `HF-22`・`HF-23`（新） | `docs/spec/spec-ch4-02.md` |
| 3 | 頭の並びを 7 つに | `HF-10` の 2 文目と理由の 2 行 | `docs/spec/spec-ch4-02.md` |
| 4 | 濃さの対象と入口の数 | `IMPS-1979`・`IMPS-1987` と `IMPS-1987` の理由 | `docs/spec/spec-ch4-02.md` |
| 5 | タスクグループが取る値の入力 | 表 T-328 の `expandOneLevelPressed`・`collapseBelowPressed` の入力の欄 | `docs/spec/_source/state-machines.json` |
| 6 | 入口の行・図形・画面の語・用語集 | 表 T-109 の `IC-172`・`IC-173`、図 F-019、`display-words.json`、`glossary.json`、表 T-109 の前の「140 行」→「142 行」 | `docs/spec/_source/icons.json`・`docs/spec/_assets/fig-icons.svg`・`docs/spec/_source/display-words.json`・`docs/spec/_source/glossary.json`・`docs/spec/_source/glossary-tables.json` |
| 7 | 図形の家族 | 表 T-026 の `RC-13` | `docs/spec/spec-ch4-17.md` |
| 8 | 試験の場面 | `SCN-168`〜`SCN-172`（UC-024） | `docs/spec/08-10-test.md` |
| 9 | 変更履歴に 1 行 | — | `docs/development-records/changelog.md` |
| 10 | ヘルプの画面の順 | `TASK_GROUP_PANEL_ORDER` | `tools/generate_help_roster.py` |
| 10a | 表 T-109 の行の数を数えた文（入口が無いことの数え） | `FR-020` の RATIONALE の「表 T-109 の 140 行」→ 142 | `docs/spec/spec-ch4-13.md` |
| 10b | 仕様の文と表の並びを写した試験の写し直し（振る舞いを確かめる中身は変えない） | `HF-10`・`IMPS-1987` の逐語、`HF-10` の並び、頭の行の一覧 | `tests/unit/cr-439-…`・`tests/unit/cr-551-…`・`tests/unit/t-015-t-051-…`・`tests/unit/uf-72-screen-part.test.ts`・`tests/contract/t-683-…` |
| 10c | 選ぶ物と濃さを返す公開の名（コードの波の頼み） | 表 T-064 の `PI-5`（`ScheduleLayout`）に `allOneLevelPressOf` | `docs/spec/_source/published-entries.json` と生成した `docs/spec/_assets/tbl-published-entries.md` |
| 11 | 生成物（`npm run gen` の出力） | `tbl-glossary.md`・`tbl-state-machines.md`・`tbl-row-id-prefixes.md`・`source-relations.json`・`src/adapter/screen-renderer/display-words.json`・`help-roster.json`・`icon-roster.json`・`src/framework/dom-screen-surface/icon-glyphs.json`・`studies/82-anms-ndd-apply-plan/glossary-review/` の 2 つ | 生成 |

## 2. 影響（`impact.py` と `induced.py` で測った。2026-12-25、develop `cb070480`）

```
誘導部分グラフ（当てる前。HF-10 HF-12 HF-16 HF-13 HF-11 IMPS-1979 IMPS-1980 IMPS-1987 IMPS-1990 T-051 T-328 T-015
  HR-7 HR-4 HR-2 RC-13 T-109 IC-92 IC-74 IC-78 T-329 FR-004 FR-029）:
  仕様のオブジェクトでないもの: IMPS-1979 IMPS-1980 IMPS-1987 IMPS-1990（IMPS- は数えられない）
  種 19 / 23、種の間の辺 66、閉路 1
  大きさ 13 : FR-004 FR-029 HF-10 HF-11 HF-12 HF-13 HF-16 HR-2 HR-4 HR-7 IC-74 IC-78 RC-13
  → 本 CR が書いたのは HF-10 と RC-13 の 2 つで、1 つの計画・1 回の書き込みで書いた（新しい HR-9・HR-10・HF-22・HF-23 と同じ書き込み）。
    ほかの閉路の物は読んだだけで変えていない
誘導部分グラフ（当てた後。上に HF-22 HF-23 HR-9 HR-10 IC-172 IC-173 を足した 27）:
  種 24 / 27、種の間の辺 102、閉路 1
  大きさ 18 : FR-004 FR-029 HF-10 HF-11 HF-12 HF-13 HF-16 HF-22 HF-23 HR-10 HR-2 HR-4 HR-7 HR-9 IC-172 IC-173 IC-74 RC-13
  → 新しい 6 つは閉路に入ったが、どれも本 CR の 1 回の書き込みで書いた
impact.py T-051: 21 行（当てた後 23 行）、指す要求 21 件、2 次 83 件 —— 足したのは HF-22・HF-23 の 2 行、書き換えたのは HF-10 の 2 文目と IMPS-1979・IMPS-1987
impact.py HF-10: 指す要求 3 件 / 参照 29 箇所 —— 並びの文のほかは変えていない。表 T-470 の IMPS-1152（spec-ch4-16）は「HF-10 の順」を指すだけなので変えない
impact.py HF-16: 指す要求 1 件 / 参照 11 箇所 —— 変えない
impact.py T-328: 指す要求 8 件、2 次 59 件 —— 書いたのは 2 つの出来事の入力の欄（行と注）だけで、升（遷移）とガードは変えない
impact.py RC-13: 指す要求 3 件 / 参照 8 箇所 —— 書いたのは 1 つ目の升の対象の列挙と、家族の段の 3 文
impact.py T-109: 140 行（当てた後 142 行）、指す要求 52 件 —— 足したのは IC-172・IC-173 の 2 行
外部契約（GRS JSON・Agent API・MCP）: 変わらない
画面の語: 4 つ足す（BGQA82 の問 3 の a）
```

⚠️ **見た目に効く所**: タスクグループパネルの頭の並びが 5 つから 7 つになり、右寄せの並びが左へ 2 つぶん伸びる（入口の外形はタスクグループパネルで 20px、`S-79` の注）。頭の折りたたみ込んだ数（`HF-12`）は、並びのいちばん左の左に付いて動く。⇒ Integrator の e2e の絵の基準のうち、タスクグループパネルの頭を写す絵が動く。パネルの幅が狭いときに頭の並びがどう収まるかは、5 つのときと同じ決まり（`HF-10` の 1 行）のままで、本 CR は狭い幅の扱いを変えない。

## 3. 消すもの（旧 → 新）

| 旧 | 新 |
| --- | --- |
| `HF-10`「左から すべて折りたたむ・1 階層展開する・すべて展開する・足す・すべて消すの順」 | 「… すべて展開する・すべてを 1 階層折りたたむ・すべてを 1 階層展開する・足す・すべて消すの順」 |
| `IMPS-1979`「`HF-2` / … / `HF-16` の対象を」 | ＋ `HF-22` / `HF-23` |
| `IMPS-1987`「頭が持つ入口を 5 つ」 | 「頭が持つ入口を 7 つ」 |
| `IMPS-1987` の理由「頭とタスクグループの入口の数の違いは、`IMPS-1986` の 1 つの違いから出る」 | 頭に無い 2 つは `IMPS-1986` から出る ＋ 頭だけの 2 つ（`HF-22`・`HF-23`）を置く理由 |
| 表 T-328 の `expandOneLevelPressed` の入力「`IC-90`・`IC-92`・`HF-13`・`HF-16`・`HR-7`」 | ＋ `IC-172`・`HF-22`・`HR-9` と、1 回の押しが選んだ物ごとに出来事を起こす注 |
| 表 T-328 の `collapseBelowPressed` の入力「`IC-77`・`IC-78`・`HF-11`・`HF-12`・`HR-4`・`HR-2`」 | ＋ `IC-173`・`HF-23`・`HR-10` と同じ形の注 |
| 表 T-109 の前の文「140 行ある」「140 個の確定名」「全 140 行」 | 142 |

## 4. 数（予測 → 実測）

測り方: `bash .claude/skills/spec-graph-check/check.sh` の 1 節の数を、当てる前（develop `cb070480`）と後で比べた。

| 数 | 予測 | 当てる前 | 当てた後 | 当たり |
| --- | --- | --- | --- | --- |
| tables | 変わらない | 406 | 406 | 当たり |
| rows | +6（`HR-9`・`HR-10`・`HF-22`・`HF-23`・`IC-172`・`IC-173`） | 3690 | 3696 | 当たり |
| uids | 変わらない | 238 | 238 | 当たり |
| figures | 変わらない | 33 | 33 | 当たり |

検査の赤（当てた後の `check.sh`。クラウドの木では `red: 26b 37 58 66 85 97`）:

| 検査 | なぜ赤か | 誰が緑にするか |
| --- | --- | --- |
| 26b | 表 T-064 の `ScheduleLayout` が公開する `allOneLevelPressOf` を、`schedule-layout.ts` がまだ書き出していない | Implementer の波（コードが `allOneLevelPressOf` を書き出すと戻る） |
| 37 | 表 T-109 の `IC-172`・`IC-173` と画面の語の組が、組の記録（`.claude/skills/spec-graph-check/dictionary-table-pairing.txt`）にまだ無い。Designer は 2 つの組を並べて読んだ | Integrator（検査の基準線）。`python .claude/skills/spec-graph-check/check-dictionary-table-covariance.py --write-baseline` で書く |
| 58 | クラウドに `msedge` が無い（CLAUDE.md の 3.4） | 環境 |
| 66 | 性能の測り待ちの台帳（`perf-pending.md`）に `CR-913` の行が無い。頭の入口が 2 つ増え、描く木を読む押しの訳が増えるので、規則 04 の `PW-2` の測り待ちに当たる | Integrator（`perf-pending.md` に 1 行を足す） |
| 85 | 生成した `src/` の原稿（`display-words.json`・`icon-roster.json`・`help-roster.json`・`icon-glyphs.json`）が変わり、`grsApp`・`grsRelay` の組んだ時刻が動いていない | Integrator（版の bump、規則 10） |
| 97 | `HR-9`・`HR-10`・`HF-22`・`HF-23` を実装するコードがまだ無い（395 > 391） | Implementer の波（コードが `// Spec:` で名乗ると戻る） |

## 5. 試験（Implementer が足す・直す）

1. **`SCN-168`〜`SCN-172`（Vitest、クラウドでも走る）** —— 押しの訳（`task-group-tree-entrances.ts`）と描く木を通して、場面のとおりに描くタスクグループの名を確かめる。`SCN-168` は持ち主の例の形、`SCN-169` は 1 つのタスクグループの下で深さが違う枝、`SCN-170` は段 0 が選ばれる場面と頭の数、`SCN-171` は格納を残す場面と、選ぶ物が無いときの薄い入口と薄い間の押し、`SCN-172` は BGQA82 の例 4（`[>]` の直後の `[<]` と「元に戻す」）である。
2. **ピン止めを数えないこと（`HR-9` の 2 文目）** —— 深い行をピン止めしても、選ぶ物が変わらないことを確かめる。
3. **倍率で描かない段（`HR-9` の理由）** —— 縦の倍率で深さ 2 までを描く絵で `HF-22` を押すと `GRS` が深さ 3 を描き、縦を縮めても描き続けること。`HF-23` の後、縦にズームインすると戻ること。
4. **濃さ（`HF-22`・`HF-23` の 3 文目）** —— 押しても折りたたまれているタスクグループの数が変わらない絵で、薄く描くこと。`HR-9` が選ぶどの物も、子がみなピン止めのタスクグループで、ピン止めでもう描いている絵でも、`HF-22` を薄く描くこと。薄い間に押しても値を書き換えないこと。濃く描いた入口を押して何も起きない場面が無いこと（`HF-13` の理由と同じ考え）。
5. **「元に戻す」の 1 段（`HF-22`・`HF-23` の 5 文目）** —— 選んだ物が 2 つ以上でも、「元に戻す」1 回で押す前の値に戻ること。
6. ⚠️ **仕様だけを当てた木で赤になる試験（5 件、コードの波で緑にする）** —— 仕様が頭の入口を 7 つと言い、コードが 5 つしか描かないので赤になる。⛔ 消さない・弱めない:
   - `tests/unit/t-015-t-051-the-four-folding-controls.test.ts` の「⛔ MUST: the panel draws seven entrances on a task group and seven at its head」
   - `tests/unit/uf-72-screen-part.test.ts` の「the head’s controls are read from the left THEN they stand in HF-10’s order」「the head’s five controls … share one top」「a panel of TWO task groups … each is drawn ONCE」「a panel with NO task groups … all seven are still drawn」（題の「five」と並びの語は、コードの波で頭の 7 つに合わせて直す）
   - `tests/unit/cr-551-delete-all-rows-date-fields-and-color-field.test.ts` の `HEAD_ENTRANCES`（今は 5 つ。コードの波で `IC-172`・`IC-173` を足す —— 足すと、コードが描くまで同じ試験が赤になる）
7. ⚠️ **コードの波で見直す試験**（今は緑。直したコードで赤になりうる）: `tests/system/every-shown-control-is-pressable-in-every-state.test.ts`・`…-moving-the-view.test.ts`（頭の入口の数）、`tests/unit/cr-851-show-mode-screen-presses.test.ts`・`tests/use-case/uc-002-build-task-groups-as-a-hierarchy.test.ts`（頭の並び）、`tests/contract/cr-871-the-schedule-filter-does-not-arm-the-folding-controls.test.ts`（日程抽出で濃さが変わらないこと —— 新しい 2 つも同じ）。確かめる中身を弱めない。

## 6. コードの波への申し送り（Implementer）

- 入口: `IC-172`・`IC-173` を、頭の並び（`src/framework/dom-screen-surface/task-group-panel-drawing.ts` の `OPEN_EVERY_ROW_ENTRY` ほかの並び）に `HF-10` の順で足す。図形は生成された `icon-glyphs.json`、札と説明の文は生成された `display-words.json` から読む（本 CR が生成済み）。
- 押しの訳: `src/adapter/input-command-translator/task-group-tree-entrances.ts` に 2 つの訳を足す。選ぶ物を決め（「木で描く」はピン止めを数えない描く木。今の `collapsedIdsOf` はピン止めで描く行を描くものに数えるので、そのままでは使えない）、選んだ物ごとに今の `treeWritesOf(context, { type: 'expandOneLevelPressed' | 'collapseBelowPressed', pressedTarget })` の書き込みを集め、1 つの変更（「元に戻す」の 1 段）にする。選ぶ物どうしは互いの配下に無いので、集める順は結果を変えない（`HR-9` の理由）。
- 濃さ: 選ぶ物と濃さの判定は、`ScheduleLayout` の `allOneLevelPressOf`（表 T-064、`published-entries.json`）の 1 本に置き、タスクグループパネルの濃さと押しの訳が同じ 1 本を読む。判定は「押しの前後で折りたたまれているタスクグループの数が変わるか」（`IMPS-1980`）。
- `Agent API` の命令・MCP の道具・キーの割り当ては足さない（決定 8・9）。
- `// Spec:` に `HR-9`・`HR-10`・`HF-22`・`HF-23`・`IC-172`・`IC-173` を書く。
- 読み・名・図形・並びは、BGQA82 の問 1〜3 の a で決まった。

## 7. 再現

```
cd <repo>
bash .claude/skills/spec-graph-check/check.sh
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/induced.py HF-10 HF-12 HF-16 HF-13 HF-11 HF-22 HF-23 HR-9 HR-10 IMPS-1979 IMPS-1980 IMPS-1987 T-051 T-328 T-015 HR-7 HR-4 HR-2 RC-13 T-109 IC-92 IC-74 IC-172 IC-173 T-329 FR-004 FR-029
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py T-051
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py HF-10
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py T-328
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py RC-13
```

## 8. 台帳への文案（Integrator が書き写す）

- rulings.md へ: 「BGQA82 の問 1〜3 の答えはどれも a（オーナー、2026-12-26 JST）。問 1: ツリー図の例 1〜4 とまれな場面のとおりに動く（`CR-913` の `HR-9`・`HR-10`、`SCN-168`〜`SCN-172`）。問 2: 右向き・左向きの山 1 本、頭の左から [^^] [v] [vv] [<] [>] [+] [×]（`HF-10`、表 T-109 の `IC-172`・`IC-173`、図 F-019）。問 3: 札「すべて 1 階層展開」「すべて 1 階層折りたたみ」と説明の文（`display-words.json`）」。GQA は `docs/development-records/owner-qa/goodrelax-qa-b82-expand-collapse-one-level.md`（残 0）。
- handoff.md へ: 「`CR-913` の仕様の PR は、名・図形・並びを BGQA82 の問 2・問 3 の答え（a）で当てた。コードの波で、頭の 2 つの入口と押しの訳と濃さを書き、`SCN-168`〜`SCN-172` を足す（CR-913 の 5 節と 6 節）。タスクグループパネルの頭を写す e2e の絵の基準が動く。オーナーはこの機能の後に UAT をしたい（BGQA81 の問 3）」。
