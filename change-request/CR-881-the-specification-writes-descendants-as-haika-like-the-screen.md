# CR-881 —— 仕様書の「子孫」を、画面と同じ「配下」にそろえる

> 状態: ⭐ **仕様を当てた（画面の言葉とコードの名は変わらない）**。 —— 2026-12-12、Projects の Designer のスレッド「「子孫」を「配下」に改める仕様を書く」（枝 `claude/project-thread-ycotwd`、develop `71ec8fc5` から）。計画のタスク 739。
> 当てる裁定: `JDG-4557`（画面の語は「配下」、コードの名は descendant）・`JDG-4558`（仕様書も「配下」で書く。用語集の見出しは 1 つ、鍵 `descendant`、英語の名 Descendants、日本語の名「配下」、「子孫」は使わない語）。`JDG-4556` の後半「子孫で統一」は、この 2 つの裁定で「配下」に置き換わっている。
> 新しい ID: 無し。CR の番号は、develop の最大が `CR-878` で、開いている PR #64 が `CR-879`、#65 が `CR-880` を使うので `CR-881`（`ls change-request | sort -V | tail -1`、`gh api repos/goodrelax/gr-scheduler/pulls/{64,65}/files`）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の鎖（`rulings.md` を「子孫」「配下」「JDG-4558」で引いた）

| 裁定・記録 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| `JDG-3660` | 用語集に「配下」／Below（鍵 `below`）を置いた。定義はタスクグループの木の下のすべて | 本 CR が見出しを鍵 `descendant`・英語の名 Descendants に改め、定義を WBS の木にも広げる |
| `JDG-4556` | ancestor の日本語は「祖先」。後半の「子孫で統一」は後の 2 つの裁定で「配下」に決まった | 「祖先」は `CR-871`（PR #28）で当たり済み。本 CR は触れない |
| `JDG-4557` | 画面の語は「配下」、コードの名は descendant | 画面の言葉（`display-words.json`）とコードには「子孫」が 0 件。変えるものは無い |
| `JDG-4558` | 仕様書も「配下」で書く。用語集の見出しは 1 つ。札 Expand Below・Collapse Below と命令の名 `expandBelow`・`collapseBelow` は替えない | 本 CR が仕様の「子孫」53 か所と用語集を当てる |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`GL-006`（表記と操作の一貫性）。同じ物（木で、ある節より下のすべて）を、画面と用語集は「配下」と呼び、仕様の本文は「子孫」と呼んでいた。操作子の行では札（配下を展開）と規則（子孫）が並び、読む人が語を置き換えて読む必要があった。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1b**（文の決まり）と **R2 の Naming**（1 つの物に 1 つの名、付録 A.2）。
出たこと（Naming）: 用語集の見出しの英語の名 Below は、語が指すもの（配下のすべて）ではなく向き（下）を言っていた。`JDG-4558` のとおり Descendants にし、鍵も `descendant` にした。改名の跡を `renames[]` に 2 件（鍵 `below`、英語の名 Below）残した。どちらも `xAppliedToSpec` を付けない —— 仕様の本文に Below を名として書いた所は無く（`grep -n '\bBelow\b' docs/spec/*.md` は札 Expand Below・Collapse Below だけ）、`tools/apply_glossary_renames.py apply` に札の Below を書き換えさせないためである。
出たこと（R2、名の衝突）: 鍵 `descendant`・英語の名 Descendants・日本語の名「配下」は、用語集のほかの語と重ならない（`glossary_json_to_md.py --check` が通る）。この見出しの `xUses` は `spec` だけで、`GRS JSON`・`Agent API`・MCP・画面には出ない。
出たこと（OKPN / OMPV）: データの要素は足さず、変えたのは用語集の 1 語の鍵・名・定義と、原稿の説明の語だけである。用語集の見出しは 1 つの概念（木で、ある節より下のすべて）だけを持ち、1 つの名で呼ぶ。値の型・単位・既定・範囲は無い語であり、`GRS JSON` のキー・`Agent API` の名は作らず、変えない。
出たこと（R1b、文の決まり）: 本文は語の置き換えだけで、文の形を変えていない。新しく書いた文は用語集の定義だけで、代名詞を使わず（前の定義の「その帯」を「あるタスクグループ」「起点のタスクグループとタスク」にした）、主語と動詞を持つ。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **置き換えの表を次の 2 行にした。** 順に 1 回で当てた（「子孫タスク」を先に当てる）。

   | 前の語 | 新しい語 | 例 |
   | --- | --- | --- |
   | 子孫タスク | 配下のタスク | `IMPS-262` 「配下のタスクを持つ `Task` の確認」 |
   | 子孫 | 配下 | `HM-4` 「自分の配下を親にする移動」、`VS-6` 「子を持たない配下の点」 |

2. ⭐ **用語集の定義を WBS の木にも広げた。** 前の定義はタスクグループの木だけを言っていたが、置き換えた 53 か所のうち多く（`CD-1`・`DU-1`・`CY-3`・`VS-6`・`IP-4` ほか）は WBS のタスクの木を言う。用語集の「親タスク」の定義もすでに「配下のタスクをまとめるタスク」と書いている。「祖先」「親」「子」の定義はタスクグループの木のままにした（本 CR の外。8 節）。
3. ⭐ **「使わない語」は日本語の「子孫」だけにした。** 英語の Below は札 Expand Below・Collapse Below に残るので、使わない語に入れない。英語の descendants は文でそのまま使う。
4. ⭐ **仕様の文を逐語で引く試験 5 本の文字列を、同じ表で直した。** 何を確かめるかは変えていない（5 節）。
5. ⭐ **`docs/development-rules/08-spec-template/00-ai-guide.md` の「推移的な祖先と子孫」は残した。** 仕様の書式の手本（グラフの一般の語）であり、gr-scheduler の仕様の語ではない。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | 本文と表の「子孫」を「配下」にする（45 か所） | 表 T-015a の `HM-4`・`HM-12`、`HF-15` の注、`GP-7`、表 T-050 の `CD-1`・`CD-2`、`IMPS-236`・`IMPS-243`・`IMPS-244`・`IMPS-262`・`IMPS-298`・`IMPS-299`、表 T-223 の `DU-1`・`DU-2`、表 T-308 の `CY-3`、`IMPS-586` の注、表 T-311 の `VS-6`、`RW-13`、`FA-21`、`IMPS-1405`、`IP-4`、表 T-351 の `PTL-9`、表 T-329 の `TD-7`・`TD-8`、`IMPS-931`、`IMPS-2014`・`IMPS-2015`、表 T-037 の `NT-7`、`UF-73`、`IMPS-1319` | `docs/spec/spec-ch4-02.md`・`spec-ch4-04.md`・`spec-ch4-06.md`・`spec-ch4-07.md`・`spec-ch4-11.md`・`spec-ch4-13.md`・`spec-ch4-15.md`・`spec-ch4-16.md`・`spec-ch5-01.md`・`spec-ch6-7.md` |
| 2 | 原稿の説明の「子孫」（8 か所） | 表 T-233 の `RS-55`・`RS-95`、表 T-234 の `QN-2`、表 T-064 の `wbsSubtreesOf`、`CM-8` ほかの文書の命令の説明 2 つ、ステートマシンの注 2 つ | `docs/spec/_source/notice-reasons.json`・`published-entries.json`・`document-commands.json`・`state-machines.json`（生成: `_assets/tbl-notice-reasons.md`・`tbl-published-entries.md`・`tbl-document-commands.md`・`tbl-state-machines.md`、`docs/review/public-entry-index.md`） |
| 3 | 用語集の見出し | 鍵 `below` → `descendant`、英語の名 Below → Descendants、定義、`avoid.ja`、`renames[]`、`checkedBasis` | `docs/spec/_source/glossary.json`（生成: `studies/82-anms-ndd-apply-plan/glossary-review/glossary-terms.tsv`。`xUses` が `spec` だけなので `tbl-glossary.md` には出ない） |
| 4 | 仕様の文を逐語で引く試験の文字列 | 5 節 | `tests/` の 5 本 |
| 5 | 変更履歴に 1 行 | — | `docs/development-records/changelog.md` |

数え方: 本文と表が 45 か所、原稿が 8 か所で、合わせて 53 か所である。`JDG-4558` の「53 か所」（BGQA33 の問 4）は `docs/spec/*.md` の 45 か所と、原稿から生成した `docs/spec/_assets/*.md` の 8 か所を数えた値で、同じ 53 か所を指す（4 節の命令で測った）。

## 2. 影響（`impact.py` と `induced.py` で測った。7 節に再現の手順）

```
誘導部分グラフ（HF-15 HM-4 HM-12 GP-7 CD-1 CD-2 DU-1 DU-2 CY-3 VS-6 RW-13 FA-21 IP-4 PTL-9 TD-7 TD-8 NT-7 UF-73 RS-55 RS-95 QN-2）:
  種 21 / 33（IMPS- の 12 行は仕様の対象の外）、種の間の辺 15、閉路 1
    大きさ 2 : DU-1 DU-2
  → 同じ置き換えの表を 1 回の走査で両方に当てた
impact.py（深さ 2）: HF-15 要求 4 件 / 参照 64 箇所、NT-7 要求 15 件 / 参照 48 箇所、DU-1 要求 1 件 / 参照 17 箇所、
  VS-6 要求 4 件 / 参照 16 箇所、CD-2 要求 5 件 / 参照 15 箇所、CD-1 要求 6 件 / 参照 13 箇所、TD-7 要求 4 件 / 参照 13 箇所、
  ほかは参照 9 箇所以下（FA-21・UF-73 は 0）
意味の変化: 無し（語だけを置き換え、規則・値・行 ID は変えない）
外部契約（GRS JSON・Agent API・MCP）: 変わらない
画面の言葉: 変わらない（display-words.json の「子孫」は当てる前から 0 件）
```

### 2.1 日英の外に出る言葉の一覧

| 外に出る所 | 日本語 | 英語 | 本 CR で |
| --- | --- | --- | --- |
| 画面のボタンの札 | 配下を展開 ／ 配下を折り畳み ／ 配下に追加 | Expand Below ／ Collapse Below ／ （`IC-91` の英語） | 変えない |
| 理由の文（`RS-29` ほか） | 「このタスクグループの配下に、…」 | 「No task group under this one …」 | 変えない（`CR-871`） |
| 命令・MCP の道具の名 | — | `expandBelow` ／ `collapseBelow` | 変えない（`JDG-4558`） |
| `GRS JSON` のキーと値・スキーマの説明 | 「子孫」0 件 | descendant 0 件 | 変えない |
| 用語集の見出し（仕様の中だけ、`xUses: spec`） | 配下 | Below → **Descendants** | 変える（`JDG-4558` が決めた名） |
| コードの名 | — | `descendantsOf` ほか | 変えない（`JDG-4557`） |

測った命令: `grep -c 子孫 docs/spec/_source/display-words.json src -r`（0）、`grep -ci descendant docs/spec/_source/grs-document.schema.json`（0）。

## 3. 消すもの（旧 → 新）

無し。行も表も消さず、語だけを置き換えた。用語集の見出しは 1 つのまま、鍵と英語の名を改めた（改名の跡は `renames[]`）。

## 4. 数（予測 → 実測）

測り方: 下の Python で `docs/spec/*.md` と `docs/spec/_source/*.json` の「子孫」を数えた（生成物の `_assets/tbl-*.md` は原稿から作るので数えない）。

| 数 | 予測 | 当てる前 | 当てた後 | 当たり |
| --- | --- | --- | --- | --- |
| `docs/spec/*.md` の「子孫」 | 0 | 45 | 0 | 当たり |
| `docs/spec/_source/*.json` の「子孫」 | 1（用語集の `avoid.ja`） | 8 | 1 | 当たり |
| `docs/spec/_assets/*.md` の「子孫」 | 0 | 8 | 0 | 当たり |
| `tests/` の「子孫」 | 0 | 8 | 0 | 当たり |

```bash
python3 -c "import glob;print(sum(open(f,encoding='utf-8').read().count('子孫') for f in glob.glob('docs/spec/*.md')))"
grep -o 子孫 docs/spec/_source/*.json docs/spec/_assets/*.md | wc -l
grep -ro 子孫 tests | wc -l
```

## 5. 試験

仕様の文を逐語で引く試験 5 本の文字列を、同じ置き換えの表で直した。何を確かめるかは変えていない。

- `tests/contract/w3-t4-a-child-descendant-is-never-a-parent-candidate.test.ts`（`IMPS-1405`・`IP-4`）
- `tests/contract/dfc-290-d-321-fr-033-copy-and-paste-reach-the-document.test.ts`（`DU-1`）
- `tests/contract/cr-661-only-the-checked-tasks-are-laid-and-drawn.contract.test.ts`（`TD-8`）
- `tests/unit/cr-651-a-parent-whose-progress-point-leaves-its-work.test.ts`（`VS-6`）
- `tests/unit/h4-several-copied-tasks-paste-back.test.ts`（`CM-8`）

## 6. 検査の赤と、統合役に頼む基準線

当てる前は `58` だけ（クラウドに `msedge` が無い）。当てた後は `37`・`58`。

- **37（行と語の読み合わせ）**: 表 T-037 の `NT-7` と表 T-234 の `QN-2` の指紋が変わった（`NT-7` は升の「タスクグループと子孫タスク」、`QN-2` は場面の「子孫タスクを持つ `Task`」を「配下」にしたため）。2 組とも行と語を読み合わせた: `NT-7` の語「続けてよいかを問うとき」は行の作法と同じ。`QN-2` の語「このタスクと、このタスクの配下のタスクを削除しますか？」は、行の場面「配下のタスクを持つ `Task` を削除する前」と同じ語になった。語は直さない。統合役が `--write-baseline` で取り直す（検査の基準線は台帳）。
- **試験の指紋（`tests/contract/t-233-reason-words-tell-the-row.contract.test.ts`）**: 表 T-233 の `RS-55`・`RS-95` の場面を「配下」にしたので、行と語の指紋が変わった。場面と語（「自分の下にあるタスクグループの中へは動かせません」「結ぶと親子が循環するタスクがある」）を読み合わせ、語が場面を言い続けていると確かめてから、新しい指紋（`12bae0f94bd58e5e`・`cd8a6776ff0cb8b3`）を書いた。
- **58**: クラウドに `msedge` が無い（`CLAUDE.md` の 3.4 節）。

## 7. 再現の手順

```bash
python3 .claude/skills/spec-graph-check/induced.py HF-15 HM-4 HM-12 GP-7 IMPS-236 IMPS-243 IMPS-244 IMPS-262 CD-1 CD-2 IMPS-298 IMPS-299 DU-1 DU-2 CY-3 IMPS-586 VS-6 RW-13 FA-21 IMPS-1405 IP-4 PTL-9 TD-7 TD-8 IMPS-931 IMPS-2014 IMPS-2015 NT-7 UF-73 IMPS-1319 RS-55 RS-95 QN-2
python3 .claude/skills/spec-graph-check/impact.py HF-15 HM-4 HM-12 GP-7 CD-1 CD-2 DU-1 DU-2 CY-3 VS-6 RW-13 FA-21 IP-4 PTL-9 TD-7 TD-8 NT-7 UF-73 RS-55 RS-95 QN-2
npm run glossary && npm run gen:notices && npm run gen:entries && npm run gen:commands && npm run machines && npm run gen:index
npm run gen:check
bash .claude/skills/spec-graph-check/check.sh
```

## 8. 残すもの（本 CR の外）

- 用語集の「祖先」「親」「子」の定義はタスクグループの木だけを言う。WBS の木でも使うなら、定義を広げる CR を別に起こす（「配下」だけを広げたので、対の語の範囲がずれている）。
- `docs/development-rules/08-spec-template/00-ai-guide.md` の「推移的な祖先と子孫」（仕様の書式の手本）。
- `rulings.md` の `JDG-4558` の状態「指示 —— 後の CR が当てる」を「適用済 —— `CR-881`」にするのは統合役の仕事（台帳）。
