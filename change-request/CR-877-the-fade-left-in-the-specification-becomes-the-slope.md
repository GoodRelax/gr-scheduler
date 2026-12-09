# CR-877 —— 仕様に残る「フェード」をスロープにそろえる

> 状態: ⭐ **仕様を当てた（コードの名は変えない）**。 —— 2026-12-08、Projects の Designer のスレッド「仕様に残るフェードをスロープに揃える」（枝 `claude/project-thread-u5tqf8`、develop `b9af44c1` から）。
> 当てる裁定: `JDG-3913`（傾きの訳はスロープにそろえる。Slope Handle／スロープハンドル）・`JDG-3916`（BGQA9 の 7 回目の一覧を当てる）・`JDG-4550`（`PK-3` スロープの三角（開始 ／ 終了）／Slope Triangle (Start / Finish)）。`DFC-4037` の残り（PR #58 の本文の「Left」）を受ける。
> 新しい ID: 無し。CR の番号は、develop の最大が `CR-876` で、開いている PR（#59・#60）が CR の番号を使わないので `CR-877`（`ls change-request | sort -V | tail -1`、`gh api repos/goodrelax/gr-scheduler/pulls/{59,60}/files`）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の鎖（`rulings.md` を「フェード」「スロープ」「JDG-3913」「JDG-4550」で引いた）

| 裁定・記録 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| `JDG-3913`・`JDG-3916` | Fade Ramp → Slope／スロープ、Fade Handle → Slope Handle／スロープハンドル、プロパティパネルの欄は開始/終了のスロープ（日） | 本 CR が仕様の本文と原稿に当てる |
| `JDG-4115` の ④ | 「傾きを言う語すべて」に当てる | 生かす —— 用語集の席が当てたのは辞書・画面の語・凍結した契約の説明であり、仕様の本文の「フェード」は残っていた |
| `JDG-4550` | `PK-3` の名をスロープの三角（開始 ／ 終了）にする。仕様の名と `GA-7`・`GA-8` は後の CR | 本 CR が `PK-3`・`GA-7`・`GA-8` の分を当てる。`PK-5`・`PK-17` は当てない（フェードの語ではない） |
| `DFC-4037` | 画面の言葉の「フェード」を直した（PR #58） | 本 CR は、同じ行が「別の CR で直す」と書いた残り（仕様の本文 61 行・`settings.json` 8 行・`K-94`・`K-95`）を受ける |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`GL-006`（表記と操作の一貫性）。同じ物（予定バーの斜めの端と、その端を決めるハンドル）を、画面と用語集は「スロープ」「スロープハンドル」と呼び、仕様の本文は「フェード」「フェードの掴み点」と呼んでいた。1 つの物に 2 つの名があると、仕様を読む人と画面を見る人が別の物と読む。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1b**（文の決まり・仕様の重複）と **R2 の Naming**（1 つの物に 1 つの名、付録 A.2）。
出たこと（Naming）: 表 T-104 の `K-94`・`K-95` の和名と群、表 T-220 の `IV-11`・`IV-12`、用語集の表の `P-21` が、もう無い名（`fadeInDays`／`fadeOutDays`、フェード掴み点）を書いていた。本 CR で、用語集（`glossary.json`）の名とキーにそろえた。`P-21` は辞書と表で名が違う語の一覧から外れた（`glossary-review-base.md` の 38 語 → 36 語）。
出たこと（R1b、重複）: `GA-7` と `GA-8` の行が、語が長くなって検査 11 の似た行の組（0.48）になった。6 節に扱いを書く。
出たこと（OKPN / OMPV）: データの要素は足さず、変えたのは名と説明の語だけである。`K-94`・`K-95` はどちらもスロープハンドルの 1 つの量（半辺 ／ 枠線の太さ）だけを持ち、`P-21` の 2 つの列はそれぞれ 1 つの端の日数だけを持つ。値の型・単位・既定・範囲は変わらない。`GRS JSON` のキー・`Agent API` の名は作らず、変えない。
出たこと（R1b、文の決まり）: 足した文は `PK-3` と `S-294` の「開始の三角は左上へ、終了の三角は右下へ広がる」だけで、代名詞を使わず、主語と動詞を持つ。ほかは語の置き換えで、文の形を変えていない。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **語の当て方を次の表に決めた。** どれも用語集の名（`fadeRamp`・`fadeHandle`・`slopeTriangle`・`startSlopeCalendarDays`・`finishSlopeCalendarDays`）から作り、新しい名を作っていない。

   | 前の語 | 新しい語 | 拠り所 |
   | --- | --- | --- |
   | フェード | スロープ | `fadeRamp` |
   | フェードの掴み点・フェード掴み点 | スロープハンドル | `fadeHandle` |
   | フェード入の掴み点 ／ フェード出の掴み点（`GA-7` ／ `GA-8`） | 開始のスロープハンドル ／ 終了のスロープハンドル | `fadeHandle` と、`JDG-4550` の「開始 ／ 終了」 |
   | フェードイン（日数） ／ フェードアウト（日数） | 開始のスロープ（の日数） ／ 終了のスロープ（の日数） | `startSlopeCalendarDays`・`finishSlopeCalendarDays` の定義 |
   | フェード日数・フェード長 | スロープの日数 | 同上 |
   | フェードの三角・三角 入 ／ 出 | スロープの三角（開始 ／ 終了） | `slopeTriangle`（`JDG-4550`） |
   | `fadeIn` ／ `fadeOut` ／ `fadeInDays` ／ `fadeOutDays` | `startSlopeCalendarDays` ／ `finishSlopeCalendarDays` | `erd.json` の列名 |

2. ⭐ **`PK-3` に合わせて、同じ物の「入 ／ 出」も「開始 ／ 終了」にした**（`PK-3` の説明、`S-294` の注、`GA-7`・`GA-8` のポインターの升、`PE-11` の横に引く升、`IMPS-1585`）。片方だけ直すと、1 つの三角が 2 つの名で呼ばれる。
3. ⭐ **コードの名は変えない。** `fadeHandleHalfPx`・`fadeHandleStrokePx`（表 T-210 の成果物に埋め込む定数で、文書に保存しない）、`mspdi-fade-frames.ts`（表 T-075 の単位）、試験の変数名はそのままにした。名を変えるのは命名の仕事であり、検査 18 の単位の木も動く。`GRS JSON` のキー・値・スキーマの説明は変わらない（`grep -ci fade docs/spec/_source/grs-document.schema.json` は 0）。
4. ⭐ **行 ID の接頭辞 `FD` の `standsFor` は "Fade" のまま残した。** 接頭辞の 2 文字の出どころを言う欄であり、行 ID は振り直さない（規則 02）。意味の欄だけ「スロープの形の場合分け」／"The cases of the shape of the Slope" に直した。
5. ⭐ **用語集の改名の記録（`renames[]` の `from`）と、`slopeTriangle` の理由の文「フェードはスロープに改めており」は残した。** 前の名を記録する所であり、消すと改名の跡が消える。`slopeTriangle` の改名に付いていた `xAppliedToSpec: false` は、本 CR が `PK-3` を当てたので外した（`tools/apply_glossary_renames.py` の決まり）。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | 本文の「フェード」をスロープ・スロープハンドルにする（70 行） | `FR-075`・表 T-456・表 T-012a（`FD-1`〜`FD-7`）・表 T-266 の `GA-7`・`GA-8`・表 T-268 の `TY-1`・表 T-269 の `PK-3`・表 T-270 の `PE-11`・表 T-437・`EX-6`・`EX-8`・`EX-16`・表 T-020 の `ZO-1`・`ZO-10`・表 T-332 の `SJ-10`・`WH-8`・`RC-7`・`A-13`・表 T-075 の行ほか | `docs/spec/spec-ch1-3.md`・`spec-ch4-01.md`・`spec-ch4-03.md`・`spec-ch4-04.md`・`spec-ch4-07.md`・`spec-ch4-08.md`・`spec-ch4-09.md`・`spec-ch4-10.md`・`spec-ch4-11.md`・`spec-ch4-13.md`・`spec-ch4-17.md`・`spec-ch5-01.md`・`spec-ch6-7.md` |
| 2 | もう無いキー名 `fadeInDays`／`fadeOutDays` を `startSlopeCalendarDays`／`finishSlopeCalendarDays` にする | 表 T-220 の `IV-11`・`IV-12`、`IMPS-13` の理由 | `spec-ch6-7.md`・`spec-ch4-03.md` |
| 3 | 値の行の名と注の「フェード」（8 行） | `S-268`・`S-269`・`S-534`・`S-294`・`S-555`・`S-527`・`S-528`・表 T-210 の題 | `docs/spec/_source/settings.json`（生成: `_assets/tbl-settings.md`） |
| 4 | 設定のキーの和名と群 | 表 T-104 の `K-94`・`K-95`、用語集の表の `P-21` | `docs/spec/_source/glossary-tables.json`（生成: `_assets/tbl-glossary.md`） |
| 5 | 画面の語 | `K-94`・`K-95` の `label.ja` | `docs/spec/_source/display-words.json`（生成: `src/adapter/screen-renderer/display-words.json`） |
| 6 | 接頭辞の意味 | `FD` | `docs/spec/_source/row-id-prefixes.json`（生成: `_assets/tbl-row-id-prefixes.md`） |
| 7 | 公開の入口の説明 | 表 T-064 の `PI-1` | `docs/spec/_source/published-entries.json`（生成: `_assets/tbl-published-entries.md`） |
| 8 | `PK-3` の改名を当てた印 | `slopeTriangle` | `docs/spec/_source/glossary.json`（生成: `studies/82-anms-ndd-apply-plan/glossary-review/` の 2 つ） |
| 9 | 仕様の文を逐語で引く試験の文字列 | 5 節 | `tests/` の 19 本 |
| 10 | 変更履歴に 1 行 | — | `docs/development-records/changelog.md` |

## 2. 影響（`impact.py` と `induced.py` で測った。7 節に再現の手順）

```
誘導部分グラフ（T-012a GA-7 GA-8 PK-3 K-94 K-95 P-21 IV-11 IV-12 T-210 S-268 S-269 S-294 S-527 S-528 S-534 S-555 T-437 T-456 A-13 EX-6 EX-16 FR-075 FR-104）:
  種 24 / 24、種の間の辺 37、閉路 2
    大きさ 2 : PK-3 S-294
    大きさ 8 : FR-075 FR-104 GA-7 GA-8 S-268 S-269 S-527 S-528
  → どちらの閉路も 1 度の走査で全員を書いた（同じ置き換えの表を 1 回で当てた）
impact.py（深さ 2）: GA-7 は要求 3 件 / 参照 7 箇所、GA-8 は要求 3 件 / 参照 6 箇所、PK-3 は要求 1 件 / 参照 4 箇所、
  IV-12 は要求 2 件 / 参照 5 箇所、IV-11 は参照 1 箇所、K-94・K-95 は参照 0 箇所
外部契約（GRS JSON・Agent API・MCP）: 変わらない
画面の語: K-94・K-95 の日本語のラベル 2 つだけが変わる
```

## 3. 消すもの（旧 → 新）

無し。行も表も消さず、語だけを置き換えた。

## 4. 数（予測 → 実測）

測り方: `grep -c 'フェード'` と、`bash .claude/skills/spec-graph-check/check.sh` の 1 節の数を、当てる前（develop `b9af44c1`）と後で比べた。

| 数 | 予測 | 当てる前 | 当てた後 | 当たり |
| --- | --- | --- | --- | --- |
| `docs/spec/*.md` の「フェード」の行 | 0 | 61 | 0 | 当たり |
| `settings.json` の「フェード」の行 | 0 | 8 | 0 | 当たり |
| `glossary.json` の「フェード」の行 | 4（改名の記録 3 と理由 1） | 4 | 4 | 当たり |
| tables ／ rows ／ uids | 変わらない | 400 ／ 3605 ／ 232 | 400 ／ 3605 ／ 232 | 当たり |
| 行 ID の登録簿（spec） | 変わらない | 5506 | 5506 | 当たり |

## 5. 試験

仕様の文を逐語で引く試験 19 本の文字列を、同じ置き換えの表で直した。試験の中身（何を確かめるか）は変えていない。中身の行に触れたのは次の 2 か所だけで、どちらも仕様の升を読む式を新しい語に合わせた:

- `tests/unit/fr-052-t-023d-picture-while-held.test.ts`: 表 T-012a の点の横の式から内側の点を見分ける語を `'fade'` から `'SlopeCalendarDays'` にした（式が列名を書くようになったため）。
- `tests/contract/cr-430-table-pk-the-pointer-shapes.test.ts`: 表 T-269 の名の升を語に割るとき、全角の括弧でも割るようにした（`PK-3` の名が「スロープの三角（開始 ／ 終了）」になり、括弧の前の「スロープの三角」で閉じの文と突き合わせるため）。

## 6. 検査の赤と、統合役に頼む基準線

当てる前は `58` だけ（クラウドに `msedge` が無い）。当てた後（コミットの後）は `11`・`37`・`58`・`66`・`85`。

- **66（性能の待ち）**: コミットの題の `CR-877` が `src/adapter/screen-renderer/display-words.json` に触れたのに `perf-pending.md` に無い、という赤。統合役が `docs/development-records/perf-pending.md` に `CR-877` の行を足す（変わったのは日本語のラベル 2 つで、描く手間は変わらない）。

- **11（似た行の組）**: 新しい組 `A21` は `GA-7` と `GA-8`（0.48）。2 行は同じ表 T-266 の、開始と終了の 2 つの掴み代であり、1 つの規則の二重書きではない。表 T-266 の `GA-4`・`GA-5`・`GA-6` と表 T-104 の `K-28`・`K-29` が、同じ形の組として基準線に載っている。⭐ **扱い: 基準線に載せて持つ。** 語を短くして検査を逃がす直し（例: 「スロープの」を落とす）は、規則 07 の 1 つの物に 1 つの名を崩すので採らない。`K-94`・`K-95` は本 CR の語（スロープハンドルの半辺 ／ の枠線）では組にならない（検査 11 の報告に出ない）。統合役が `docs/review/duplication-baseline.txt` に次の 1 行を足す:

  ```
  01-04-requirements.md/T:T-266 GA-7 + 01-04-requirements.md/T:T-266 GA-8
  ```

- **37（行と語の読み合わせ）**: `T-104 K-94`・`T-104 K-95`・`T-220 IV-11`・`T-220 IV-12` の指紋が変わった。4 組とも行と語を読み合わせた: `K-94`・`K-95` は行の和名と画面の語が同じ（スロープハンドルの半辺 ／ の枠線）、`IV-11`・`IV-12` は行が `startSlopeCalendarDays`／`finishSlopeCalendarDays` を書き、語（PR #58）が「スロープ」と言う。統合役が `--write-baseline` で取り直す。
- **85（版）**: `src/adapter/screen-renderer/display-words.json` が変わったので `grsApp`・`grsRelay` の版が要る。版の bump は統合役の仕事。

## 7. 再現の手順

```bash
grep -c 'フェード' docs/spec/*.md docs/spec/_source/settings.json
python .claude/skills/spec-graph-check/induced.py T-012a GA-7 GA-8 PK-3 K-94 K-95 P-21 IV-11 IV-12 T-210 S-268 S-269 S-294 S-527 S-528 S-534 S-555 T-437 T-456 A-13 EX-6 EX-16 FR-075 FR-104
python .claude/skills/spec-graph-check/impact.py T-012a GA-7 GA-8 PK-3 K-94 K-95 IV-11 IV-12
bash .claude/skills/spec-graph-check/check.sh
```

## 8. 残すもの（本 CR の外）

- コードの名 `fadeHandleHalfPx`・`fadeHandleStrokePx`・`mspdi-fade-frames.ts` と、`src/` の変数名・関数名の fade。名を変えるなら命名の CR として別に起こす。
- `tools/probe/grab-figures.mjs` の見出し「三角 入」「三角 出」（調べる道具の画面の札。仕様でも画面の語でもない）。
- `JDG-4550` の残り: `PK-5`（白抜きの円 ／ 塗りの円）と `PK-17`（親子をつなぐ形）の仕様の名。
