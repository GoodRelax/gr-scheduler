# CR-926 —— AI 向けの importDocument の説明、外に出る 16 語の確かめた記録、SVG のビルドの時刻（BGQA114 の問 1・3・4）

> 状態: ⭐ **仕様を当てた（画面と AI への答えの形は変えない —— 5 節の SVG の書き方と試験は Implementer が直す）**。 —— 2026-12-27、Projects の Designer のスレッド「BGQA114 の決めを仕様に書く」（枝 `claude/project-thread-9dbiqx`、`integ/batch-4` の頭 `b3e30d29` から）。
> 当てる裁定: `JDG-4864`（BGQA114 の問 1 = a）・`JDG-4867`（問 3 = a）・`JDG-4868`（問 4 = a）。問 2・問 2-2 は本 CR の外（問 2-2 は仕様の変更が無く、台帳の注だけ）。
> 新しい ID: 無い。新しい行・要求・表・設定値・知らせの行・外に出る名を足さない。CR の番号は 2026-12-27 に `origin/integ/batch-4` の木と、開いているすべての PR の `change-request/` を見て、使われていない次の番号（`CR-925` は PR 231 が使う）を選んだ。
> ⚠️ PR 231（頭 `726f812e`）と同じファイル（`agent-api-members.json`・生成した `tbl-agent-api-members.md`）に触れるが、同じ行には触れない（PR 231 の差分は `agent-api-members.json` の 405〜411・623〜629・1467〜1473・1879〜1885 行、表は 32〜37 行。本 CR は `AM-8` の 758〜776 行と表の 40 行）。PR 200（頭 `fa3d7685`）の `CR-920` は、場面の 588 行に触れない（PR 200 の差分の塊は 569〜575 行と 623 行の後）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の鎖

| 裁定 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| `JDG-4864`（BGQA114 の問 1 = a） | `importDocument` の AI 向けの説明を、道具の説明（表 T-107 の `AM-8`）と用語集の定義の両方で、GQA の案の文にそろえる | `agent-api-members.json` の `AM-8` の `carries`、`glossary.json` の `importDocument` の `definition` と `checkedBasis` |
| `JDG-4867`（問 3 = a） | 外に出る 16 語の語は変えずに、確かめた記録を付ける。`findingItemStopDate` の日本語の意味の文と、`reasonInternalFault` の英語の意味の文だけを直す | `glossary.json` の 16 語 |
| `JDG-4868`（問 4 = a） | 書き出す SVG のビルドの時刻を `<metadata data-grs-built-at="…"/>` に書く（HTML に貼っても絵が切れない形） | 表 T-241 の `IX-18` の 2 文目、`CR-920` の場面の 1 行 |
| `JDG-2764`・`CR-924` の 0 の ③ の 8 | 人を待つ呼び出しはすぐ返し、結果は `watchChanges` で届ける。`AM-8` で人に問うた後、着地したかどうかを AI へ送らない | 変えない。`JDG-4864` の文は、`watchChanges` が届けるのは着地した書き込みだけであることを AI に告げる（表 T-035 の `AG-12` の ⑥ の「人が答えたとき、答えた後の書き込みを届ける」と同じ） |
| `JDG-4789`・`JDG-4818` | PNG と SVG に `grs-built-at` を書く。欄の名は `grs-built-at` | 変えない。SVG では欄の名に `data-` が付いた属性になる（`JDG-4868` が決めた） |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-007`（AI と働く）—— AI が読む `importDocument` の説明が、人がやめたときと断られたときに何も届かないことと、着地を確かめる道（`readStamp`・`readDocument`）を言う。AI が `watchChanges` を待ち続けない。
- `GL-007` —— 外に出る 16 語が持ち主の確かめた語になり、AI 向けの `internalFault` の説明から代名詞が消える（規則 07、`BGQA39`）。
- `FR-025`（書き出し）—— 書き出した SVG の字を HTML にじかに貼っても、絵が `meta` 要素の所で切れない。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1b**（文の決まり・食い違い）と **R3**（一意に読める）、規則 02 の 1 節の 2（`impact.py` と `induced.py`、2 節に結果）。

出たこと（文の逐語）: 英語の 6 文と日本語の訳 6 文は、BGQA114 の問 1 の案の文から 1 字も変えずに写した。`AM-8` の `carries.ja` では、日本語の訳の 5 文目（「…何も知らせない。だから watchChanges だけを待たない。」）を、文の終わりで 2 項に分けた —— 規則（1 文 1 行、検査 `check-line-breaks.py`）に従うためで、字は変えていない。用語集の定義は 1 段の文なので分けていない。

出たこと（`AM-8` の `carries.ja` の 2 項目）: 今の 2 項目の前半（「⭐ 人に合流の 3 択（`OP-3`、`U-61`）を出したときは、答えを待たずに `ImportOutcome`（`AV-15`）の「人に問うたとき」を返す」と、表 T-035 の `AG-12` の ⑥ への参照）は残した —— 仕様の辺（`AM-8` → `AV-15`・`AG-12`）を保つためである。後半（「人が選んだ後の書き込みは…`watchChanges` が知らせる」）を、案の文の日本語の訳の 3〜6 文に替えた。

出たこと（用語集の名）: 用語集の日本語の定義の「インポート方」は、案の文のとおり「インポートの仕方」になった。

出たこと（`IX-18` の 2 文目）: 欄の置き場を「`<metadata>` の中の `<meta>`」から「根の直下の `<metadata>` の属性」に替えた。`IX-18` の 1 文目（PNG の `tEXt`）・3 文目（ビルドしていないページ）・注 2 つは変えない。`IX-18` の 2 文目の理由の文（HTML の読み方が `meta` で svg を閉じる）は BGQA114 の問 4 の本文から取った。

出たこと（OKPN・OMPV、規則 07 の NDD）: 本 CR はデータの要素を足さない。`data-grs-built-at` は SVG の 1 つの属性で、ビルドの時刻の字 1 種類だけを取る（`writerBuiltAt`・PNG の `grs-built-at` と同じ字。OKPN）。欄の名 `grs-built-at` の意味（ページのビルドの時刻）は変わらない（OMPV）。

出たこと（文の決まり、規則 07）: 足した英文は代名詞を使わない（BGQA114 の問 1 の案の文の確かめのとおり）。`reasonInternalFault` の英語は `this refusal` を `an internalFault refusal` に替えた。`design-mcp-relay.md` に足した 1 文は主語（`GRS`・`watchChanges`・呼んだ側）と動詞を持ち、代名詞を使わない。

出たこと（外に出る名）: 新しい外の名を作らない。`Agent API` の名・型は変えない。変わるのは `importDocument` の英語の説明（MCP の道具の説明に出る）と、用語集の 2 つの意味の文である。`agent-api-revisions.json` の版は動かしていない —— 説明だけの変更で、名も形も変わらない。版を上げるかとリリースノートに載せるかは規則 10 に従い、Integrator に渡す。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **`AM-8` の `carries.ja` の 5 文目を 2 項に分けた**（1 文 1 行の決まり。字は変えていない）。
2. ⭐ **`AM-8` の `carries.ja` では、名（`GRS`・`watchChanges`・`readStamp`・`readDocument`）を案の文のとおり逆引用符なしで書いた**（オーナーが認めた字のまま）。
3. ⭐ **`design-mcp-relay.md` の「合流の 3 択」の段に、案の文の日本語の訳をもとに 1 文を足した**（人が読む設計の説明が、`AM-8` と同じことを言うため）。設計の説明は作り手の文なので、後半に主語「呼んだ側は」を足した（PR 232 のレビューの L-6）。
4. ⭐ **仕様の本文（`IX-18`・`design-mcp-relay.md`）は、裁定を `JDG-` の番号でなく「BGQA114 の問 4」「BGQA114 の問 1」で引いた。** `JDG-4864`・`JDG-4868` はまだ `rulings.md` に無く、検査 7 が無い行への参照として赤にする。Integrator が台帳に書いた後、`JDG-` の番号に替えてよい。用語集の `checkedBasis` は今までどおり `JDG-` の番号で書いた（検査は赤にしない）。
5. ⭐ **`CR-920` の他の行（26 行の表、258 行の英語の要約、287 行の波 C2 の持ち場）は直さなかった。** 指示が直すと言ったのは場面の 1 行だけで、ほかの行は `CR-920` を書いた時点の記録である。258 行の「SVG `<metadata>`」は今も正しい。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | `importDocument` の英語の説明を案の文の 6 文にする。日本語の説明の後半を案の文の訳にする | 表 T-107 の `AM-8` | `docs/spec/_source/agent-api-members.json` |
| 2 | 用語集の `importDocument` の定義を案の文（英語の 6 文・日本語の訳 6 文）にする。`checkedBasis` に `JDG-4864` を足す | 用語集 `importDocument` | `docs/spec/_source/glossary.json` |
| 3 | 16 語に `"checkedBasis": ["JDG-4867"]` を付ける | 用語集 `expandAllOneLevelIcon`・`collapseAllOneLevelIcon`・`findingItemStopDate`・`findingItemParentTaskCandidates`・`findingItemChildEarliestPlannedStart`・`findingItemChildLatestPlannedFinish`・`findingItemChildEarliestActualStart`・`findingItemChildLatestActualFinish`・`findingItemPredecessorPlannedStart`・`findingItemPredecessorPlannedFinish`・`findingItemPredecessorActualStart`・`findingItemPredecessorActualFinish`・`pageOpeningOutcome`・`reasonInternalFault`・`reasonUnknownCommand`・`fileName` | `docs/spec/_source/glossary.json` |
| 4 | `findingItemStopDate` の日本語の意味を「遅延診断レポートの指摘で、タスクの中断日（ここまでの実際の作業の終わり。GRS JSON の stop）を示す項目。」にする | 用語集 `findingItemStopDate`（表 T-751 の `FV-7`） | `docs/spec/_source/glossary.json` |
| 5 | `reasonInternalFault` の英語の意味の末を「do not change the request to get past an internalFault refusal.」にする | 用語集 `reasonInternalFault` | `docs/spec/_source/glossary.json` |
| 6 | SVG のビルドの時刻を根の直下の `<metadata data-grs-built-at="…"/>` に書く | 表 T-241 の `IX-18` の 2 文目 | `docs/spec/spec-ch4-14.md` |
| 7 | 場面の 1 行を新しい形にする | `CR-920` の 9 節の場面 | `change-request/CR-920-ruled-import-refusals-notices-and-spec-gaps-before-beta.md` の 588 行 |
| 8 | 「合流の 3 択」の段に、何も届かないときと着地の確かめ方を足す | 設計の説明（`AG-12` の ⑥） | `docs/spec/_assets/design-mcp-relay.md` |
| 9 | 生成物を作り直す | 表 T-107、MCP の道具の説明、用語集の見直しの表 | `docs/spec/_assets/tbl-agent-api-members.md`・`src/adapter/mcp-tool-translator/mcp-tool-descriptions.json`（生成物。`npm run mcptools` が書く）・`studies/82-anms-ndd-apply-plan/glossary-review/glossary-review-base.md`・`glossary-terms.tsv`（`npm run glossary` が書く） |

### 1.1 EARS の文（`IX-18` の 2 文目、直した後）

- `GRS` は、`IO-3`（SVG）の絵の根の直下に `<metadata data-grs-built-at="…"/>` を 1 つ書き、`data-grs-built-at` を同じ値とすること —— SVG の字を HTML にじかに貼ったとき、HTML の読み方は svg の中の `meta` 要素で svg を閉じ、絵が切れる（BGQA114 の問 4）。

### 1.2 場面（Gherkin）

`CR-920` の場面の 588 行を次の形にした:

```gherkin
  Scenario: An SVG from a built page carries grs-built-at
    Given the same page
    When the person exports an SVG
    Then the SVG holds <metadata data-grs-built-at="2026-12-20T19:06:32Z"/>
```

本 CR は、HTML に貼った後の絵を確かめる場面を足す:

```gherkin
Feature: An exported SVG survives a paste into HTML

  Scenario: An SVG from a built page carries grs-built-at that survives a paste into HTML
    Given a page whose head holds meta grs-built-at "2026-12-20T19:06:32Z"
    When the person saves the schedule as an SVG
    Then the root svg holds one <metadata data-grs-built-at="2026-12-20T19:06:32Z"/> before anything drawn
    And the SVG text put into a div by innerHTML keeps every drawn element inside the svg
```

`importDocument` の説明と 16 語の記録は、AI と人が読む文だけの変更なので、新しい場面を足さない。

## 2. 影響（`impact.py` と `induced.py` で測った。2026-12-27、`integ/batch-4` `b3e30d29`）

```
誘導部分グラフ（AM-8 IX-18 FV-7 FR-025 FR-087 FR-022 AV-15 AG-12 T-241 T-107）:
  閉路 1 —— 大きさ 5 : AG-12 AM-8 AV-15 FR-022 FR-087
    → 本 CR が書いたのは AM-8 の carries だけで、AG-12・AV-15・FR-022・FR-087 は読んだだけで変えていない。
      AM-8 の残した前半が AV-15 と AG-12 を指す辺は、前後で同じ。
      AG-12 の ⑥（人が答えたとき、答えた後の書き込みを届ける）と、AM-8 の新しい文（着地した取り込みだけを知らせる）は食い違わない。
impact.py（直す前 → 直した後。指す要求の件数 / 参照の箇所）:
  AM-8   3 件 / 7 → 3 件 / 7
  IX-18  0 件 / 0 → 0 件 / 0
  FV-7   0 件 / 0 → 0 件 / 0
外部契約（GRS JSON・スキーマ・Agent API の名と型・MCP の道具の名）: 変わらない
MCP の道具の説明: importDocument の 1 つだけ変わる（英語の 6 文）
画面の語・知らせの行: 変わらない
```

裁かれた行との突き合わせ（規則 02 の 1 節の注）: `importDocument`・`AM-8`・`IX-18`・`grs-built-at` で `docs/development-records/rulings.md` を引いた —— 当たるのは `JDG-130`・`JDG-525`（`importDocument` が合流を決め打ちしない、コーデック）、`JDG-2764`（人を待つ呼び出し）、`JDG-3774`（`pendingQuestion`）、`JDG-4789`・`JDG-4818`（`grs-built-at`）で、どれも本 CR の文とぶつからない（0.1 節）。

## 3. 変えない範囲

| 対象 | 理由 |
| --- | --- |
| `AG-12`・`AV-15`・`FR-022`・`FR-087` | 閉路の仲間だが、文は今のままで新しい `AM-8` と食い違わない |
| PNG の `tEXt` の鍵 `grs-built-at`、ページの頭の `meta`（用語集 `grsBuiltAtMeta`）、`writerBuiltAt` | `JDG-4868` が変えないと書いた |
| 16 語の語（`label`） | `JDG-4867` が変えないと決めた |
| `agent-api-members.json` の「暦」2 か所と 626 行 | PR 231 が直す |
| `CR-920` の 26・258・287 行 | 0 節の ③ の 5 |
| `src/` と試験 | 5 節の一覧を Implementer が直す（生成物の `mcp-tool-descriptions.json` だけは本 CR が作り直す —— 作り直さないと `npm run gen:check` が赤になる） |

## 4. 数（実測）

- 予測: 表 +0、行 +0、UID +0、図 +0。書き換える表の行 1（`IX-18`）、原稿の `AM-8` の `carries` は ja 2 項 → 7 項、en 2 項 → 6 項（合わせて 4 → 13。命令: `python3` で `agent-api-members.json` の `AM-8` の `carries.ja` と `carries.en` の長さを、`git show b3e30d29:` と作業木の両方で数えた）、用語集の語 17（`importDocument` と 16 語）、意味の文 4（`importDocument` の英日・`findingItemStopDate` の日・`reasonInternalFault` の英）。
- 16 語の数え直し（命令: `python3 -c` で `glossary.json` の `terms` のうち、`xUses` が `screen`・`grsJsonSchema`・`agentApi`・`commandSchema`・`mcpText` のどれかを持ち、`checkedBasis` を持たない語を数える）: 直す前 16 → 直した後 0。生成した `glossary-review-base.md` の「確かめ済み（拠り所あり）」は 1270 → 1286。
- 検査 5〜10 の数: `tables=413  figures=33  rows=3862  uids=239` —— 前後で同じ（6 節に貼る）。
- 6 節に、検査の要約の行を貼る。

## 5. コードと試験で直す所（Implementer。本 CR の PR の後）

| ファイル:行 | 直すこと |
| --- | --- |
| `src/adapter/image-exporter/image-exporter.ts:189-192`（`builtAtMetadataSvg`、字は 191 行） | 返す字を `<metadata data-${BUILT_AT_FIELD}="${escaped(builtAt)}"/>` にする（185 行の `BUILT_AT_FIELD` は `'grs-built-at'` のまま） |
| `tests/unit/ix-18-the-exported-picture-names-the-build.test.ts:1` | 頭の注の「SVG (<metadata>)」はそのままでよい。注に `<meta>` が出るなら直す |
| `tests/unit/ix-18-the-exported-picture-names-the-build.test.ts:190-197` | `describe` の名と、`<metadata>…</metadata>` と `<meta name=… content=…/>` を探す正規表現（193・195 行）を、自己終了の `<metadata data-grs-built-at="…"/>` を探す形にする。197 行の「`grs-built-at` は 1 度だけ」は `data-grs-built-at` を 1 度と数える |
| `tests/unit/ix-18-the-exported-picture-names-the-build.test.ts:200-202` | 根の直下の並び（`^<svg [^>]*><metadata data-grs-built-at="2026-12-20T19:06:32Z"\/><defs>`）にする |
| `tests/unit/ix-18-the-exported-picture-names-the-build.test.ts:205-208` | `not.toContain('<metadata')` は新しい形でも成り立つ。名だけ確かめる |
| `tests/unit/ix-18-the-exported-picture-names-the-build.test.ts:213-217` | `<metadata>[\s\S]*?<\/metadata>` を取り除く正規表現を、自己終了の `<metadata data-grs-built-at="[^"]*"\/>` を取り除く形にする |
| `tests/system/ix-18-the-saved-picture-names-the-build.test.ts:125` | `:scope > metadata > meta[name="grs-built-at"]` と `getAttribute('content')` を、`:scope > metadata[data-grs-built-at]` と `getAttribute('data-grs-built-at')` にする |
| `tests/system/ix-18-the-saved-picture-names-the-build.test.ts:144-149` | 試験の名と、148 行の `<metadata>[\s\S]*?<\/metadata>` を自己終了の形に合わせる |
| `tests/system/ix-18-the-saved-picture-names-the-build.test.ts`（足す 1 件） | 1.2 節の新しい場面: chromium で `div.innerHTML = svg` とした後、描いた要素が svg の中に残ることを確かめる（BGQA114 の問 4 の確かめでは、今の形は四角が svg の中に 0 個、直した形は 1 個） |
| `tests/system/t-242-t-633-the-watermark-on-the-built-page.test.ts:29-30` | `withoutBuildTime` の `<metadata>[\s\S]*?<\/metadata>` を自己終了の形に合わせる（合わせないと、ビルドの時刻の字が透かしを探す字に残る） |
| `docs/development-records/test-inventory.md`（生成物） | 上の試験の名（`describe`・`it`・`test` の名）を変えた後、`npm run gen:tests` で作り直す（作り直さないと `npm run gen:check` の `gen:tests:check` が赤になる。PR 227 は同じ IX-18 の試験の名のために `fa60a88d` を足した） |
| 当たらない試験 | `tests/system/ix-18-the-saved-picture-names-the-build.test.ts:11`・`tests/system/press/press-b4-picture-and-file-exports.test.ts`・`tests/unit/at-171-a-written-file-carries-the-build-version.test.ts`・`tests/unit/cr-884-the-help-version-line.test.ts`・`tests/contract/dfc-3737-…` は、ページの頭の `meta` を読むだけなので変えない |
| 問 1・問 3 | コードの手書きの直しは無い。`mcp-tool-descriptions.json` は本 CR が作り直した。説明文の逐語を主張する試験は 0 件（`git grep -n "watchChanges reports the choice\|get past this refusal\|タスクの stop" tests` が 0 件、2026-12-27 `b3e30d29`） |

## 6. 確かめ（本 CR の Designer が走らせた）

2026-12-27、`b3e30d29` の上の作業木で走らせた。

```
spec-graph-check（bash .claude/skills/spec-graph-check/check.sh）:
  直す前  FAILURES ABOVE -- red: 58
  直した後 FAILURES ABOVE -- red: 58 85
    58 = 基準のブラウザー msedge がクラウドに無い（CLAUDE.md の 3.4）
    85 = 生成物 src/adapter/mcp-tool-translator/mcp-tool-descriptions.json が grsApp と grsRelay の入力なので、
         版（grsAppBuiltAt・grsRelayBuiltAt）の bump を求める。版の bump は Integrator の持ち場で、取り込みのときに打つ
         （node tools/artifact_versions.mjs bump grsApp / bump grsRelay）
  検査 5〜10: tables=413  figures=33  rows=3862  uids=239（前後で同じ）。検査 7: 0
  検査 108: no new pronouns in the outward texts (157 in 13 files at or under the baseline)
  検査 97: below-unbuilt: 391 (held 391)
npm run gen:check の 41 段: 直す前 41 緑 → 直した後 41 緑
check-line-breaks.py: 2 sentence end(s) carry no break ... which is the baseline
npm run typecheck: exit 0
npx vitest run（原稿・用語集・MCP の説明・CR を読む tests/unit と tests/contract の 58 本と、importDocument ほかの名を読む 46 本）:
  Test Files  58 passed (58) / Tests  8606 passed (8606)
  Test Files  46 passed (46) / Tests  1331 passed (1331)
```

## 7. 台帳の候補（Integrator が書く）

- `rulings.md` の `JDG-4864`・`JDG-4867`・`JDG-4868` の状態の欄: 「仕様に当てた —— `CR-926`（PR の番号）。コードと試験は `CR-926` の 5 節（`JDG-4868` のみ）」。
- `JDG-2764` の注: 「`JDG-4864` で、`watchChanges` が届けるのは着地した書き込みだけであることを AI 向けの説明に書いた」。
- `DFC-3733`（外に出る 16 語に確かめた記録が無い）: 閉じてよい —— 数え直しの命令で 0。
