# CR-884 —— ヘルプの著作権表示の上の 1 行に、GRS のビルドの版と GRS JSON の形式の版を出す

> 状態: ⭐ **仕様を当てた（コードはまだ。値の前に付ける語は BGQA59 の問 1 の答え c で決まった）**。 —— 2026-12-13、Projects の Designer のスレッド「ヘルプに GRS とスキーマの版を出す」（枝 `claude/project-thread-evsl7n`、develop `fbfc46c4` から）。
> 当てる方針: オーナーの言葉（2026-12-13 03:09 UTC、受け入れの試しのスレッド）。逐語: 「ヘルプにバージョンが無いのは困るね。 Copyrightの上にGRSの バージョンを出そう。GRS JSONのスキーマのバージョンも。  全部1行で入るだろ？」
> 新しい ID: 場面 `SCN-112` だけ。IMPS の行は足さず、`IMPS-2011`・`IMPS-1087` の文を書き換える。2026-12-13 に develop `fbfc46c4` と開いている PR の枝 2 本（#70 `claude/project-thread-8gsaau`、#82 `claude/project-thread-q4pfhm`）で測った: `SCN-` の最大はどれも `SCN-111`、`IMPS-` の最大はどれも `IMPS-2040`、`CR-` の最大はどれも `CR-883`（`git grep -ohE "SCN-[0-9]+" origin/<枝> -- docs/spec | sort -t- -k2 -n | tail -1`、IMPS・CR も同じ形）。
> 不具合の行: 新しい DFC の番号が要る（コードが `IMPS-2011` の新しい文と食い違う。8 節）。番号は Integrator が台帳で確かめて振る。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の鎖（`rulings.md` を「IMPS-2011」「IMPS-1086」「DFC-3737」「Copyright」「JDG-1391」で引いた）

| 裁定 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| 2026-12-13 のオーナーの言葉（上の逐語） | Copyright の上に `GRS` の版と `GRS JSON` のスキーマの版を 1 行で出す | 本 CR が当てる。rulings.md への行は Integrator に頼む |
| `JDG-4657`（BGQA59 の問 1 の c） | ヘルプの版の行は「GRS バージョン …　GRS JSON スキーマ バージョン …」（英語は “GRS version … GRS JSON Schema version …”） | 本 CR の 8 節が語を持つ。Implementer が `display-words.json` へ当てる |
| `JDG-4658`（BGQA59 の問 1-2 の b） | 外に出る語・用語集の日本語の名・仕様の本文の「版」を「バージョン」に直す（「α 版」「β 版」「最新版」は残す） | 本 CR が足した仕様の文（`IMPS-2011`・`IMPS-1087`・注・`SCN-112`・変更履歴の行）は「バージョン」で書いた。ほかの所の直しは別の仕事 |
| `JDG-1391` の 4) | Copyright・Apache のライセンス・全文の開きまでを 1 行で出す | 生かす —— `IMPS-1086` の 3 つを並べた行は変えない |
| `JDG-881`・`JDG-940` | 著作権表示と Apache 2.0 であることだけを見せ、全文は畳んで中に持つ | 生かす |
| `JDG-2502` | 著作権表示は下線付きの青文字のリンク | 生かす |
| `DFC-3737`（`fixed-defects.md`） | ビルドの版をヘルプに出す（3 つを並べた行の下） | 置き場を 3 つを並べた行の上へ移す。裁定ではなく不具合の直しなので、オーナーの言葉が勝つ |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`GL-005`（1 つのファイルだけで動く）。`FR-069` の親である。配る物が 1 つの `.html` だけなので、人が手元の `GRS.html` の版を確かめる所はヘルプしか無い。`GRS JSON` の形式の版を並べれば、新しい形式の文書を開けないという知らせ（表 T-233 の `RS-63`・`RS-64`）を読んだ人が、手元の `GRS` が読める版をヘルプで確かめられる。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1b**（文の決まり・仕様の重複・食い違い）と **R2**「ビルドのバージョン」。
出たこと（食い違い）: `IMPS-1087` は罫を「3 つを並べた行と段のあいだ」に引くと書く。版の行を 3 つを並べた行の上に置くと、罫が版の行と 3 つを並べた行のあいだに入る。⇒ `IMPS-1087` を「段と、段の下のいちばん上の行のあいだ」に書き換えた。
出たこと（重複）: 版の値の出どころは `docs/development-rules/10-versions.md` の 2 節が持つ。`IMPS-2011` は 2 節の行の名（`grsAppBuiltAt`・`schemaVersion`）を指すだけにし、版の規則の文を写さない（検査 86）。
出たこと（文の決まり）: 足した文は主語（`GRS`）と動詞を持ち、代名詞を使わない（「その頁」を「配る頁」に直した）。
出たこと（外に出る名）: 画面の語を 2 つ変える・足す（値の前の語）。⇒ オーナーが BGQA59 の問 1 で c を選んだ（`docs/development-records/owner-qa/closed/goodrelax-qa-b59-help-versions.md`）。本 CR は `display-words.json` を触らない。`GRS JSON`・`Agent API`・MCP の名は作らず、変えない。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **スキーマの版は、開いている文書の `schemaVersionUtc` ではなく、配る頁の `GRS` が知るいちばん新しい版（コードの `GREATEST_KNOWN_SCHEMA_VERSION`、`knownSchemaVersionUtc` と同じ値）を出す。** オーナーは「GRS JSON のスキーマのバージョン」と書いた。文書の版は文書の持ち物であり、ヘルプは `GRS` の持ち物を見せる所なので、`GRS` の版と並べるのは `GRS` が読み書きする版とした。
2. ⭐ **版の行は、今の「ビルド <版>」の行を 3 つを並べた行の下から上へ移して 2 つ目の値を足す形にした。** 新しい行を足さないので、法の塊の行の数は 2 のまま変わらず、`IMPS-1165`（ヘルプを 1 画面に収める）を崩さない。1280 × 627 の窓（`MC-11`）で測った: 版の行の 2 つの値の幅は英語 470 px・日本語 442 px（案 a）、法の塊の幅は 1187 px（`dist/index.html` を Playwright で開き、案の語の行を差し込んで測った）。
3. ⭐ **頁が版を刻んでいないとき（組み立てていない開発の頁）は、版の行をまるごと出さない。** スキーマの版はコードが持つので出すこともできるが、配る頁は必ず版を刻む（検査 85）。`IMPS-2011` の最後の文を今のまま残した。
4. ⭐ **2 つの値の並びは、ビルドの版が先、スキーマの版が後。** オーナーの言葉の順である。
5. ⭐ **場面 `SCN-112` は「持ち主のチェックリストの行」の Feature に置き、`@UC-018.OK` を付けた。** ヘルプを受け持つユースケースが無いので、版の行が助ける場面（文書を開く `UC-018` の、新しい形式の文書を開けないとき）の印を付けた。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | 版の行を 3 つを並べた行の上に置き、`GRS JSON` の形式の版を足す | 表 T-671 の `IMPS-2011` | `docs/spec/spec-ch4-15.md` |
| 2 | 罫を段と、段の下のいちばん上の行のあいだに引く | 表 T-671 の `IMPS-1087` | `docs/spec/spec-ch4-15.md` |
| 3 | 理由（オーナーの言葉、1 画面に収まること、文書の版を出さないこと） | 表 T-671 の後の注 `IMPS-2011` | `docs/spec/spec-ch4-15.md` |
| 4 | 場面（Gherkin） | `SCN-112`（新） | `docs/spec/08-10-test.md` |
| 5 | 変更履歴に 1 行 | — | `docs/development-records/changelog.md` |

## 2. 影響（`impact.py` と `induced.py` で測った。7 節に再現の手順）

```
誘導部分グラフ（FR-069 T-671 FR-038）:
  種 3 / 3、種の間の辺 2、閉路 0
impact.py（深さ 2）: FR-069 は要求 5 件 / 参照 17 箇所（FR-051・FR-069・FR-369・FR-370・FR-036、5.3 節、A.2 節、tbl-settings.md の 8 節）
  表 T-671 は「指している要求が 0 件」と出る（行 ID を持つ行を道具が数えない。FR-069 の側からは T-671 を指す）
  IMPS-2011・IMPS-1086・IMPS-1088 は「どの表にも無い行」と出る（同じ理由）
外部契約（GRS JSON・Agent API・MCP）: 変わらない
画面の語: 変わる（値の前の語 2 つ。オーナーの裁定の後に Implementer が display-words.json の helpLegal へ当てる）
```

## 3. 消すもの（旧 → 新）

| 旧 | 新 |
| --- | --- |
| `IMPS-2011` の「ヘルプの著作権表示の塊に、…ビルドの版…を 1 行で示すこと」 | 頁がバージョンを刻んでいる間、3 つを並べた行のすぐ上に、ビルドのバージョンと `GRS JSON` の形式のバージョン（`knownSchemaVersionUtc`）の 2 つを並べたバージョンの行を出す |
| `IMPS-2011` の「版の行の前に付ける語を `FR-038` の辞書に持ち」 | 2 つの値の前にそれぞれ付ける語を `FR-038` の辞書に持つ |
| `IMPS-1087` の「3 つを並べた行と段のあいだに」 | 段と、段の下のいちばん上の行のあいだに |

## 4. 数（予測 → 実測）

測り方: `bash .claude/skills/spec-graph-check/check.sh` の 1 節の数を、当てる前（develop `fbfc46c4`）と後で比べた。

| 数 | 予測 | 当てる前 | 当てた後 | 当たり |
| --- | --- | --- | --- | --- |
| tables | 変わらない | 400 | 400 | 当たり |
| rows | 変わらない | 3617 | 3617 | 当たり |
| uids | 変わらない | 232 | 232 | 当たり |
| figures | 変わらない | 30 | 30 | 当たり |

## 5. 試験

`SCN-112` を足した。
仕様の文を逐語で引く試験は、どれも変わらない: `tests/unit/dfc-3737-the-help-names-the-build.test.ts` が引く `IMPS-2011` の最後の文と、`tests/system/cr-574-help-window.test.ts`・`tests/system/cr-665-help-fits-one-screen.test.ts` が引く `IMPS-1086` の文は、そのまま残した。

⚠️ いまの試験は、版の行が 3 つを並べた行の下に在ることも、スキーマの版が無いことも確かめない。コードが仕様と食い違っても赤にならない。
Implementer が足す・直す試験:

- 版の行が 3 つを並べた行のすぐ上に在り、ビルドの版・`GRS JSON` の形式の版の順に 2 つの値を持つこと（日本語と英語）。
- 版の行のスキーマの値が `GREATEST_KNOWN_SCHEMA_VERSION` であり、開いている文書の `schemaVersionUtc` と違うときも変わらないこと。
- 頁が版を刻んでいないとき、版の行が無いこと（今の試験が持つ）。
- 罫（`IMPS-1087`）が版の行の上に引かれること。`tests/contract/t-671-the-legal-row-rule.contract.test.ts` は罫を 3 つを並べた行の上に求めるので、版の行を出す絵では文を直す。
- `tests/unit/dfc-3737-the-help-names-the-build.test.ts` と `tests/contract/display-words.contract.test.ts` の `helpLegal` の項は、裁定された語に合わせる。

## 6. 検査の赤と、統合役に頼む基準線

当てる前も当てた後も `58` だけ（クラウドに `msedge` が無い）。

## 7. 再現の手順

```bash
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/induced.py FR-069 T-671 FR-038
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py FR-069
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py T-671
bash .claude/skills/spec-graph-check/check.sh
```

## 8. 残すもの（本 CR の外）

- 語: 値の前に付ける 2 つの語は、BGQA59 の問 1 の答え c で決まった —— 日本語「GRS バージョン {version}」「GRS JSON スキーマ バージョン {version}」、英語 “GRS version {version}” “GRS JSON Schema version {version}”（c の英語は b と同じ）。Implementer が `docs/spec/_source/display-words.json` の `helpLegal` の `buildVersion` の語を直し、`schemaVersion` の項を足して `npm run gen` を回す。⚠️ 英語の “JSON Schema” は、JSON の形を書く標準（用語集の `jsonSchema`、GRS は 2020-12 の版を使う）の名と同じであり、“GRS JSON Schema version” は標準の版（2020-12）と読まれる恐れが残る（BGQA59 の問 1 の b の説明に書いた）。⭐ オーナーは、英語の語をこのまま “GRS JSON Schema version {version}” にすると決めた（2026-12-13 05:14 UTC、英語の語を問うた問いに「a」）。
- 画面全体の「版」を「バージョン」にそろえる変更（BGQA59 の問 1-2 b）は本 CR の外の別の仕事である。
- コード: `src/framework/dom-screen-surface/open-modals-drawing.ts` の `helpLegalElement` は、版の行を全文の入口の後（3 つを並べた行の下）に描き、スキーマの版を持たない。`src/adapter/screen-renderer/open-modals.ts` の `helpLegalWords` と `HelpModal['helpLegal']` にスキーマの版を足す。本 CR を当てると、コードは仕様と食い違う（新しい DFC の行で追う）。
- 公開中の main の `dist/index.html` は `grs-build-version` を持たないので、main ではヘルプに版の行が出ない。develop→main の合流で解ける。

## 9. PR #84 のレビュー（`pr84-cr884-review.md`）への対応

| 指摘 | 対応 |
| --- | --- |
| F1 `SCN-112` の前提の文書が、読める最も古い版より古い（`RS-91` で拒まれる） | 前提の文書を、読めない項目を持たない新しい形式の文書（`2026-12-20T00:00:00Z`、`RS-63` を告げて開く）にした |
| F2 `IMPS-2011` の「常に」が最後の文の条件と食い違う | 1 文目を状態の形（頁が版を刻んでいる間）にし、「常に」を消した。最後の文は試験が逐語で引くので残した |
| F3 2 文目と 3 文目が `schemaVersionUtc` の語で反対のことを言う | 2 文目の括弧を `knownSchemaVersionUtc` にし、3 文目を「開いている文書の `schemaVersionUtc` を版の行に出さない」の 1 文にした |
| F4 推奨の語「GRS JSON スキーマの版」／“GRS JSON Schema version” の衝突の恐れ | BGQA59 の推奨を「GRS JSON 形式の版」／“GRS JSON format version” にし、衝突の理由を問いに書いた。8 節の推奨も同じ |
| F5 注の受け身・主語の無い文・同じ注の 2 つ | 「⇒ 版の行は `IMPS-1165` を崩さない」「`GRS` は、…`GRS` の知る版を版の行に出す」にし、注を 1 つにまとめた |
| F6 `@UC-018.OK` | 0.③-5 のまま残す（覆してよい決め） |

## 10. PR #84 の 2 回目の確かめ（スレッド「PR 84 を確かめる」）への対応

| 指摘 | 対応 |
| --- | --- |
| 1 develop との衝突（変更履歴の末尾） | develop を取り込み、本 CR の行（`20261213T031649Z`）を時刻の順で `CR-883` の行の次に置いた |
| 2 古いパスと裁定の番号 | GQA の道を `owner-qa/closed/` に直し、0.1 の表に `JDG-4657`・`JDG-4658` を足した |
| 3 `JDG-4658` とのずれ | 本 CR が足した仕様の文の「版」を「バージョン」に直した（`IMPS-2011`・`IMPS-1087`・注・`SCN-112`・変更履歴の行）。`IMPS-2011` の最後の文を逐語で引く `tests/unit/dfc-3737-the-help-names-the-build.test.ts` の文字列も同じに直した（何を確かめるかは変えていない） |
| 4 規則 07 | 8.1 節の前書きの `SCN-112` の文を「シナリオ名の末尾の括弧に…」の後へ移した。変更履歴の行の `IMPS-1087` の文に主語 `GRS` を足した |
