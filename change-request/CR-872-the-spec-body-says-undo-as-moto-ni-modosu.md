# CR-872 —— 仕様の本文の undo の「取り消し」を「元に戻す」にそろえる

> 状態: ⭐ **当てた（仕様と、旧文を逐語で引く試験）** —— 2026-12-06、Projects の Designer のスレッド「仕様の本文の「取り消し」を「元に戻す」にそろえる」（枝 `claude/project-thread-tz9nkt`）。
> 起点: PR 19 の枝 `claude/project-thread-sfa4gf` の `1abacd1d`（develop `e2f6bbdf` を含む）。PR 19 が画面の語と用語集のアイコンの名を「元に戻す」にしたので、その上に積んだ。PR 19 の後にマージする。
> 当てる裁定: BGQA12 の 3 回目の問 1 の答え **a**（`JDG-4523`、持ち主 2026-12-06）。基にする裁定: `JDG-4287`（undo の日本語は 元に戻す、redo は やり直す）。rulings の行は Integrator が書く（報告に文を添えた）。
> 新しい ID: 無い。表・行・要求・図の数は変わらない。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`GL-006`（誤操作から戻れる）。画面は PR 19 で undo を「元に戻す」と呼ぶようになったが、仕様の本文は同じ操作を「取り消し」と呼んでいた。1 つの操作に 2 つの名があると、仕様を読んで作る人と、画面を見て使う人とで語がずれる。β 版の前に仕様の本文も「元に戻す」にそろえる（`JDG-4523`）。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **P-4**（1 つの物に 1 つの語）と、`docs/development-rules/user-wording.md`（画面の外で利用者が読む文の語）。
出たこと（P-4）: 「取り消し／取り消す」は仕様の中で 3 つの意味を持っていた —— ① undo（履歴を 1 段戻す）、② キャンセル（`Esc` でその場の編集や面をやめる、インポートを途中でやめる）、③ 撤回（`Agent API` に渡した参照を取り消す）。本 CR は ① だけを「元に戻す」に替え、② と ③ は残した。これで「取り消し」は undo を指さなくなる。
出たこと（`R2` の OKPN / OMPV、原稿のデータ要素）: 本 CR が触る原稿のデータ要素は、`settings.json` の `S-94`・`S-95` の日本語の名、`row-id-prefixes.json` の `UN` の説明、`glossary.json`・`agent-api-members.json`・`published-entries.json`・`state-machines.json`・`notice-reasons.json`・`icons.json` の日本語の説明の文である。どれもキー・値・型・行 ID を変えない。OKPN: `S-94`・`S-95` はそれぞれ段数とバイト数の 1 種類の値だけを持ち、名を替えても取る値は変わらない。OMPV: 替えた後の「元に戻す」は、名詞（かぎ括弧つき）なら undo の操作、動詞なら undo の動作の 1 つの意味だけを持つ。ウィンドウの「最大化・元に戻す」（`IC-130`・`IC-131`）とはかぎ括弧の有無と「最大化」の語で分かれる（③ の 1）。替える前は「取り消し」が undo・キャンセル・撤回の 3 つの意味を持ち、OMPV に反していた。
出たこと（user-wording）: `user-wording.json` に undo の行は無い（UW-1〜UW-16）。正は用語集と `display-words.json` で、PR 19 が `IC-5` を「元に戻す」、`IC-6` のヒントを「元に戻した編集をやり直す」、`QN-5` を「「元に戻す」の履歴」にしている。本 CR の語はそれと同じ形である。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **名詞の「取り消し」は、かぎ括弧つきの「元に戻す」にした**（例「取り消しの 1 段」→「「元に戻す」の 1 段」、「取り消しの対象」→「「元に戻す」の対象」）。BGQA12 の問 1 の例と、PR 19 の `QN-5`「「元に戻す」の履歴」と同じ形である。かぎ括弧で、操作の名であることと、ウィンドウの「最大化・元に戻す」（`IC-130`・`IC-131`、窓の大きさを戻す）と別の物であることを示す。
2. ⭐ **動詞の「取り消す」は、かぎ括弧なしの「元に戻す」にした**（例「直前の編集を取り消す」→「直前の編集を元に戻す」、「取り消した編集」→「元に戻した編集」、「取り消せる」→「元に戻せる」）。
3. ⭐ **かぎ括弧の中の引用では、内側を『元に戻す』にした**（2 か所: `FR-031` の RATIONALE の「『元に戻す』で取り戻せないものを失う場面」、`IN-6` と 表 T-027 の注の「同じ値を 2 度書くと『元に戻す』が 2 段になる」）。
4. ⭐ **redo の「やり直し」は替えなかった。** `JDG-4287` は redo を「やり直す」と決めており、名詞の「やり直し」は同じ語である。
5. ⭐ **`UC-013` と `SCN-50` の「受け入れない変更を取り消す」は undo として替えた。** `UC-013` は `@FR-031` を持ち、`05-07-design.md` の `UC-013` の行が「作成者は変更を、「元に戻す」（表 T-230 の `RD-1`）で確かめて戻す」と言う。
6. ⭐ **仕様の外は替えなかった。** `docs/development-rules/`（`01`・`03`・`06`・`07`・`usability-principles-ja.md`）、`studies/`、`docs/review/`、古い CR、変更履歴の古い行、rulings と GQA の引用には「取り消し」が残る。`03-implementation.md` の 84 行（`NOT_STORED_LIMITS` の説明「取り消しの段数と上限」）は `S-94`・`S-95` の名を写しているので、規則の持ち主が次に直すときに合わせてほしい。試験の題（`it(...)` の文字）のうち仕様を引かないものも替えなかった。

---

## 1. 対応

| # | 直すこと | 置き場 |
| --- | --- | --- |
| 1 | undo の意味の「取り消し／取り消す」を「元に戻す」にする（③ の 1〜3 の形） | `docs/spec/spec-ch1-3.md`・`spec-ch4-01.md`〜`spec-ch4-17.md`（`spec-ch4-04.md` が最多の 40）・`spec-ch5-01.md`・`spec-ch5-02.md`・`08-10-test.md` |
| 2 | 原稿の同じ語 | `docs/spec/_source/` の `agent-api-members.json`・`glossary.json`・`icons.json`・`notice-reasons.json`・`published-entries.json`・`row-id-prefixes.json`・`settings.json`・`state-machines.json`・`state_machines_json_to_md.py` |
| 3 | 原稿から刷る表を作り直す（`npm run gen` の各段。`gen:components` と `gen:relations` は draw.io が無いので走らない —— どちらも語を持たない） | `docs/spec/_assets/tbl-*.md`・`src/adapter/screen-renderer/icon-roster.json`・`docs/review/public-entry-index.md`・`studies/82-anms-ndd-apply-plan/glossary-review/glossary-terms.tsv` |
| 4 | 旧文を逐語で引く試験を新しい文に合わせる（弱めない） | `tests/` の 47 本（5 節） |
| 5 | 変更履歴に 1 行 | `docs/development-records/changelog.md` |

### 1.1 替えた所と残した所（ファイルごと、`取り消` の出現の数）

測った命令: `git show 1abacd1d:<file> | grep -o "取り消" | wc -l`（前）と `grep -o "取り消" <file> | wc -l`（後）。

| ファイル | 前 | 替えた | 残した |
| --- | --: | --: | --: |
| `08-10-test.md` | 2 | 2 | 0 |
| `_assets/design-mcp-relay.md` | 1 | 0 | 1 |
| `_assets/tbl-agent-api-members.md`（刷り物） | 4 | 3 | 1 |
| `_assets/tbl-glossary.md`（刷り物） | 3 | 2 | 1 |
| `_assets/tbl-notice-reasons.md`（刷り物） | 2 | 1 | 1 |
| `_assets/tbl-published-entries.md`（刷り物） | 6 | 6 | 0 |
| `_assets/tbl-row-id-prefixes.md`（刷り物） | 1 | 1 | 0 |
| `_assets/tbl-settings.md`（刷り物） | 5 | 5 | 0 |
| `_assets/tbl-state-machines.md`（刷り物） | 16 | 14 | 2 |
| `_source/agent-api-members.json` | 4 | 3 | 1 |
| `_source/display-words.json` | 2 | 0 | 2 |
| `_source/glossary.json` | 13 | 12 | 1 |
| `_source/icons.json` | 3 | 2 | 1 |
| `_source/notice-reasons.json` | 2 | 1 | 1 |
| `_source/published-entries.json` | 6 | 6 | 0 |
| `_source/row-id-prefixes.json` | 1 | 1 | 0 |
| `_source/settings.json` | 5 | 5 | 0 |
| `_source/state-machines.json` | 15 | 13 | 2 |
| `_source/state_machines_json_to_md.py` | 1 | 1 | 0 |
| `spec-ch1-3.md` | 5 | 5 | 0 |
| `spec-ch4-01.md` | 1 | 1 | 0 |
| `spec-ch4-02.md` | 3 | 3 | 0 |
| `spec-ch4-03.md` | 2 | 2 | 0 |
| `spec-ch4-04.md` | 40 | 40 | 0 |
| `spec-ch4-05.md` | 4 | 4 | 0 |
| `spec-ch4-06.md` | 5 | 5 | 0 |
| `spec-ch4-07.md` | 18 | 18 | 0 |
| `spec-ch4-08.md` | 9 | 9 | 0 |
| `spec-ch4-09.md` | 6 | 6 | 0 |
| `spec-ch4-10.md` | 16 | 16 | 0 |
| `spec-ch4-11.md` | 19 | 17 | 2 |
| `spec-ch4-12.md` | 6 | 6 | 0 |
| `spec-ch4-13.md` | 3 | 3 | 0 |
| `spec-ch4-14.md` | 12 | 10 | 2 |
| `spec-ch4-15.md` | 23 | 21 | 2 |
| `spec-ch4-16.md` | 2 | 2 | 0 |
| `spec-ch4-17.md` | 11 | 1 | 10 |
| `spec-ch5-01.md` | 7 | 6 | 1 |
| `spec-ch5-02.md` | 14 | 13 | 1 |
| **計** | **298** | **266** | **32** |

手で直したのは原稿と本文の 260 か所のうち 234 か所（26 か所は残した）。刷り物の 38 か所のうち 32 か所は原稿から刷り直して替わり、6 か所は残した原稿の写しと `design-mcp-relay.md` の 1 か所である。

### 1.2 残した 32 か所（どれも undo ではない）

| 置き場 | 文 | 意味 | 残した理由 |
| --- | --- | --- | --- |
| `spec-ch4-11.md` `SK-8`／`display-words.json` `SK-8` | 取り消す / 閉じる・取り消す・閉じる | キャンセル（`Esc`） | `Esc` はその場の編集をやめる。履歴は戻さない |
| `spec-ch4-17.md` `IN-4`（6 か所） | 閉じる対象か取り消す対象・確定するか取り消すか・取り消す手立て・その場の編集を取り消したとき（2） | キャンセル（`Esc`） | 同上。`IN-4` は「編集を始める前の値へ戻す」と言い、文書の履歴に触れない |
| `spec-ch4-17.md` `IN-6`（4 か所） | 取り消さずに確定・確定も取り消しも・取り消さないのは・取り消す道 | キャンセル（その場の編集） | 同上 |
| `state-machines.json`（2）と刷り物 `tbl-state-machines.md`（2） | 確定・取り消し・欄が消えた／確定でも取り消しでも | キャンセル（欄の編集） | 欄の編集の終わり方の 1 つ |
| `spec-ch5-01.md` 716 行 | 確定・取り消し・欄が画面から消えた | キャンセル（欄の編集） | 同上 |
| `spec-ch4-11.md` `IMPS-741` の答え | 選んだタイムゾーンを取り消し、基準を変えない | キャンセル（問いの答え） | 問いの「キャンセル」の説明 |
| `spec-ch4-14.md` `IMPS-976`（2） | 面を取り消したとき | キャンセル（ファイルを選ぶ面） | ブラウザーの面をやめること |
| `agent-api-members.json` と刷り物 | インポートが着かなかった（人が取り消した…） | キャンセル（インポートの途中） | 人がインポートをやめたこと |
| `_assets/design-mcp-relay.md` | 客が呼び出しを取り消した | キャンセル（MCP の呼び出し） | 取次の呼び出しの中止 |
| `spec-ch4-15.md` `FR-065`（2）・`notice-reasons.json` `RS-20` と刷り物・`display-words.json` | 渡した参照は取り消せない | 撤回 | `Agent API` に渡した参照を取り戻せないこと |
| `icons.json` `IC-47`（ガイドカーソル）と刷り物 `tbl-glossary.md` | 取り消す入口は置かない | 切る入口 | ガイドカーソルを `'none'` に戻す別の入口の話 |
| `spec-ch5-02.md` 244 行 | 着手を取り消したいときは「元に戻す」も受ける | 前半は撤回 | 前半は「着手したことをやめたい」という利用者の望み。後半の undo は替えた |
| `glossary.json` の `renames[]` | `"from": "取り消す"` | 改名の記録 | 古い名の記録は書き換えない（02 の 2.6） |

## 2. 影響（`impact.py` と `induced.py` で測った）

```
impact.py FR-031 T-027 T-387 UC-013   FR-031 を指す要求 20 件・参照 87 箇所。どれも語だけを替え、ID と参照は動かさない
induced.py FR-031 T-027 T-387 UC-013 S-94 S-95 T-230 T-067 LM-9 AG-10 DC-6 UN-1
                                      種 12 / 12、閉路 1 つ（大きさ 3: FR-031 UC-013 UN-1）。FR-031 と UC-013 と 表 T-027 の題を 1 回で書いた
裁かれた行                             rulings.md を「取り消し」で引いた（grep -c で 66 行）。どれも undo の振る舞いや値を決めた裁定で、本 CR は振る舞いを変えないのでぶつからない。語を決めた裁定は JDG-4287・JDG-4523。裁定の文（持ち主の言葉の引用）は替えない
表の題が変わる                          表 T-387「「元に戻す」とやり直しの実装仕様」・表 T-027「「元に戻す」の対象と対象外」（行 ID の接頭辞 UN の説明も同じ）
列の見出しが変わる                      表 T-230 の「取り消しの 1 段」→「「元に戻す」の 1 段」（試験 3 本が見出しで列を引く。5 節）
設定の名が変わる                        S-94「「元に戻す」の段数」・S-95「「元に戻す」の合計メモリ上限」（保存しない値。GRS JSON のキーは変わらない）
要求の題が変わる                        FR-031「編集を元に戻し、やり直せる」
外部契約                               GRS JSON のキーと値・Agent API の名・MCP の道具名は変わらない。Agent API の説明（用語集の undoEdit・redoEdit・拒否の理由 notOwnEdit / nothingToUndo の日本語）は語が変わる
数の予測                               tables / figures / rows / uids とも変わらない
```

## 3. 消すもの（旧 → 新）

文は消さない。語だけを替える（1 節の形）。

## 4. 数（予測 → 実測）

測り方: `bash .claude/skills/spec-graph-check/check.sh` の 1 節の数を、当てる前（`1abacd1d`）と後で比べた。

| 数 | 予測 | 当てる前 | 当てた後 | 当たり |
| --- | --- | --- | --- | --- |
| tables | 変わらない | 400 | 400 | 当たり |
| figures | 変わらない | 30 | 30 | 当たり |
| rows | 変わらない | 3555 | 3555 | 当たり |
| uids | 変わらない | 232 | 232 | 当たり |
| `check.sh` の赤 | 変わらない | 23 37 58 85 | 23 37 58 66 85（commit の後、`59e86e03` で測った） | 外れ —— 66 は `icon-roster.json`（`IC-5`・`IC-6` の説明を刷り直した）に触れたのに `perf-pending.md` に行が無いため。37 は前から赤だが、指紋の外れが 2 つ増え（表 T-036 の `SK-19`、表 T-037 の `NT-7`）、PR 19 が既に外していた 表 T-109 の `IC-5`・`IC-6` の新しい値が変わった。どれも本 CR の語の置き換えによる。commit の前の測りでは 66 が出ず、37 の差分を読み落としていた |

## 5. 試験

旧文を逐語で引く試験は、新しい文を逐語で引くように直した（弱めない）。直し方: 試験の 1 行の文字列が、本 CR が直した仕様の行の旧文の一部なら、その行と同じ置き換えを当て、新しい行の一部であることを確かめてから書いた。

- 直したファイルは 47 本（`tests/contract/` 28・`tests/system/` 5・`tests/unit/` 14。うち 4 本は共有の定数のファイル `cr-759-clauses.ts`・`cr-772-clauses.ts`・`cr-774-clauses.ts`・`cr-786-stage.ts`）。測った命令: `git diff --name-only -- tests | cut -d/ -f2 | sort | uniq -c`
- 表 T-230 の列を見出しで引く試験 3 本（`uf-8-9-replace-document`・`uf-47-48`・`uf-48-undo-through-the-one-path`）—— `headingWith('元に戻す')` と `cells['「元に戻す」の 1 段']`、`RD-1` の呼び手の文
- `t-233-reason-words-tell-the-row` の `RS-49` は、場面と語を並べて読んでから指紋を録り直した。場面の「名前の変化は…「元に戻す」で戻せる」と次の一手「変えたくないものが含まれていたときは、元に戻してください」は同じ語になり、食い違わない（`67a6574e42a4e7d2` → `4e2be4c03af6faa1`）
- `cr-723-…` の「古い禁止の文が消えた」を見る `not.toContain('取り消しの記録にも載せない')` は残し、同じ形の新しい語 `not.toContain('「元に戻す」の記録にも載せない')` を足した

## 6. rulings に書いてほしい文（Integrator へ）

`JDG-4523` の着地先: 「`CR-872` —— 仕様の本文（`docs/spec` の本文・原稿・刷り物）の undo の意味の「取り消し／取り消す」266 か所を「元に戻す」に替えた（名詞はかぎ括弧つきの「元に戻す」、動詞は 元に戻す）。キャンセル（`Esc`・面・インポートの途中）と撤回（`Agent API` の参照）の意味の 32 か所は残した。」

`perf-pending.md` に足す行: `CR-872` —— `src/adapter/screen-renderer/icon-roster.json` の `IC-5`・`IC-6` の説明の語だけが変わる（取り消す → 元に戻す）。毎フレームの仕事は変わらない（検査 66）。

検査 37 の指紋の録り直し（`check-dictionary-table-covariance.py --write-baseline`）: 表 T-036 の `SK-19`（`710a3c37acdb728d` → `7999076197231027`）、表 T-037 の `NT-7`（`1083a6556aa96738` → `18aa103e306b42b0`）。PR 19 が頼んだ 表 T-109 の `IC-5`・`IC-6` は、本 CR の後の値（`IC-5` `0a2d55f31a226fc4`、`IC-6` `d4bc3da0092ad461`）で録る。Reviewer が行と辞書の語を並べて読み、内容が正しいことを確かめた。
