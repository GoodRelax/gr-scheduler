# CR-937 —— 画面の面の名 3 つを裁定の名にする（`Difference Review` → `Difference Review Dialog`、`Confirmation` → `Confirmation Message`、`Import Report` → `Import Report Dialog`。`JDG-3363`・`JDG-3364`・`JDG-4768`）

> 状態: ⭐ **仕様の側を当てた（コードと試験は替えていない）。**  
> —— 2026-12-27、Projects の Designer のスレッド「画面の面の名を仕様で直す」。  
> 枝: `claude/project-thread-k6ejlg`。  
> `CR-934` の PR 278 の頭 `d34af944` から切った（`develop` の `0686563a` を含む）。用語集と仕様の文を PR 278 が直しているので、その上に積む。  
> 当てる裁定: `JDG-3363`（差分確認ダイアログ・`Import Report Dialog`）・`JDG-3364`（確認メッセージ）・`JDG-4768`（インポート結果ダイアログ）。用語集（`glossary.json`）は既に新しい名である。  
> `U-62`（`Import Report Dialog`）は、BOSS-Coordinator の頼みで 2 つ目の commit に足した。  
> 先の計画: `CR-918` の 1.3 節の W5 の ①（面の名を、原稿とコードと試験で同じ巡に直す）と 4.2 節。  
> 新しい ID: `CR-937` だけ。  
> `CR-937` は、2026-12-27 に、`develop` の木・開いているすべての PR の題・リモートのすべての枝の名で 0 件だった（測った命令は 7 節）。  
> 外に出る文（画面の見出し、通知の頭の名、GRS JSON、Agent API と MCP の名と説明）は 1 字も変えない。  
> 残る問い: 0。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-007` —— 1 つの物を 1 つの名で呼ぶ。  
用語集は `U-61` を `Difference Review Dialog`、`U-55` を `Confirmation Message` と呼び、表 T-103 と仕様の文は `Difference Review`・`Confirmation` と呼んでいた。  
本 CR の後、表 T-103・表 T-109・仕様の文・`display-words.json` の `surfaces` は、用語集と同じ名を書く。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の NDD（NEIM、用語集）と付録 A.2（改名の手順）。  
出たこと:

- 用語集の生成器の照合（`studies/82-anms-ndd-apply-plan/glossary-review/glossary-review-base.md` の「仕様の表と辞書で名が違う語」）が、`U-55` と `U-61` を挙げていた。本 CR の後、26 語は 24 語になる。
- 表 T-006a の `W-4` は「UI パーツの確定名を運ぶ `data-role` は、表 T-103 の名をそのまま書く」と定める。  
表 T-103 の名を替えると、`data-role` の値も同じ名に替わる（3 節の ②）。
- `Confirmation` の文字列は、面の名のほかに、表 T-747 の `NK-5` の名（確認 ／ Confirmation）として画面に出る。  
`NK-5` は通知の頭の名であり、面の名ではないので替えない（`CR-918` の「外に出る語か」の表）。
- R2 の OKPN（1 つの名前に 1 種類の値）を、本 CR が触るデータの要素（表 T-103 の `U-55`・`U-61` の名、`display-words.json` の `surfaces` の `name` 1 つ、`published-entries.json` の注 1 つ）に当てた。  
  前は、1 つの面を用語集が新しい名で、表と `surfaces` が前の名で呼んでいた。本 CR の後、1 つの面を 1 つの名で呼ぶ。  
  `surfaces` の `name` は、どの項でも面の名（表 T-103 の名）だけを持つ。見出しの語は `heading` が別に持つ。
- R2 の OMPV（1 つの値に 1 つの意味）を同じ要素に当てた。  
  本 CR は名だけを替え、値の意味を替えない。`Confirmation` の字面が `U-55` の名と `NK-5` の名の 2 つの意味を持っていたが、本 CR の後、`U-55` は `Confirmation Message`、`NK-5` は `Confirmation` となり、字面が分かれる。OMPV に反する値は出なかった。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. **画面の見出しは替えない**（3 節の ①）。
2. **`data-role` の値は、面の名と一緒に替える**（3 節の ②）。
3. **コードの中の識別子（`DIFFERENCE_REVIEW_ROW`・`isDifferenceReviewSurface`・`hasSurfaceOrConfirmation`・`IMPORT_REPORT` ほか）は替えない**（5 節）。

---

## 1. 測り直した数（`develop` の `0686563a` と本枝）

| 物 | 前 | 後 | 測り方 |
|:---|---:|---:|:---|
| `docs/spec` の前の面の名 | 9 ファイル 34 行 | 3 行（どれも見出しの英語「Difference Review」） | `git grep -n -I -P "Difference Review(?! Dialog)\|\`Confirmation\`" <rev> -- docs/spec` |
| `docs/spec` の `Import Report`（`U-62`） | 7 ファイル 11 行 | 2 行（どれも見出しの英語「Import Report」） | `git grep -n -I -P "Import Report(?! Dialog)" <rev> -- docs/spec` |
| 用語集と表 T-103 で名が違う語 | 26 | 23 | `npm run glossary` が書く `glossary-review-base.md` の見出し |
| コードと試験の前の面の名 | — | `src/` 8 本、試験 94 本、`tools/` 3 本、`demo/` 1 本（3 つの名を合わせて） | 4 節の命令 |
| 本 CR で赤になる単体・契約の試験 | 0（`d34af944` で 14 本が緑） | 14 本 44 件 | `npx vitest run <4.3 節の 14 本>` |

---

## 2. 当てたもの（物ごと。1 つの物に 1 回で当てた）

### 2.1 表 T-103（`glossary-tables.json` → `tbl-glossary.md`）

- `U-55` の名: `` `Confirmation` `` → `` `Confirmation Message` ``。
- `U-61` の名: `` `Difference Review` `` → `` `Difference Review Dialog` ``。  
説明の頭の日本語の名: 「差分確認。」→「差分確認ダイアログ。」（用語集の `label.ja`）。  
説明の末の「見出しの語は ja「差分確認」・en「Difference Review」」は見出しなので残す。
- `U-56`・`U-57`・`U-60`・`U-61`・`U-62` の説明の中の `` `Confirmation` ``（5 か所）を `` `Confirmation Message` `` にした。
- 表 T-109 の `面` の欄（`IC-95`・`IC-96`・`IC-97`・`IC-170`）は `U-61` の名から刷られるので、`npm run glossary` で `Difference Review Dialog` になった。

### 2.2 `display-words.json` の `surfaces`

- `U-61` の項の `name`: `Difference Review` → `Difference Review Dialog`。  
`heading`（ja「差分確認」・en「Difference Review」）は替えない。
- `notices` 側の `NK-5` の `name`（確認 ／ Confirmation）は替えない。

### 2.3 仕様の文（6 本 15 か所）

| ファイル | 行 | 替えた名 |
|:---|:---|:---|
| `spec-ch4-08.md` | `IMPS-2002` | `Confirmation Message`（`U-55`） |
| `spec-ch4-09.md` | `UZ-3`・`UZ-13` | `Confirmation Message`（`U-55`）・`Difference Review Dialog`（`U-61`） |
| `spec-ch4-11.md` | `IMPS-1877`・`IMPS-1878` | `Confirmation Message`（`U-55`） |
| `spec-ch4-13.md` | `IMPS-900` | `Difference Review Dialog` |
| `spec-ch4-14.md` | `EP-17`・`EP-21`・`FR-100` の節の注・`IMPS-986` | `Confirmation Message`（3）・`Difference Review Dialog`（1） |
| `spec-ch4-16.md` | `IMPS-1137`・「人に通知するときの作法」の節の注 2 つ・`IMPS-1143`・`FR-036` の節の注 | `Confirmation Message`（3）・`Difference Review Dialog`（2） |

### 2.4 `published-entries.json` の 1 文

- 表 T-064 の `PI-39` の `DIFFERENCE_REVIEW_ROW` の注: 「差分の確認の面の行 ID」→「差分確認ダイアログの行 ID」。  
`tbl-published-entries.md` と `docs/review/public-entry-index.md` は生成器で刷り直した。

### 2.5 `U-62` の名（2 つ目の commit）

- 表 T-103 の `U-62` の名: `` `Import Report` `` → `` `Import Report Dialog` ``（英語は `JDG-3363` の結論の名）。  
説明の頭の日本語の名: 「インポート結果。」→「インポート結果ダイアログ。」（`JDG-4768`、用語集の `label.ja`）。  
説明の末の「見出しの語は ja「インポート結果」・en「Import Report」」は見出しなので残す。
- `display-words.json` の `surfaces` の `U-62` の項の `name`: `Import Report` → `Import Report Dialog`。`heading` は替えない。
- 仕様の文（3 本 5 か所）: `spec-ch4-09.md` の `UZ-13`、`spec-ch4-14.md` の `EP-22`、`spec-ch4-16.md` の `NT-10`・`IMPS-2104`・`IMPS-1138` の注。
- `notice-reasons.json` の `$comment` の 1 文（`report` の説明）: 「the Import Report U-62」→「the Import Report Dialog U-62」。`$comment` は刷られないので、`tbl-notice-reasons.md` は変わらない。

---

## 3. 決めたこと

### ① 画面の見出し（heading）は替えない

- `JDG-3363`・`JDG-3364` の決めたこと（⭐）は、用語集の名だけを決める。見出しの語は決めていない。
- 見出しの語は、後の `JDG-4759`（2026-12-26、BGQA83 の問 9）が決めている: 「見出しは名詞の形 —— 日本語は「透かし解除」「差分確認」「インポート結果」。英語は案のまま」。英語の案は「Difference Review」である。
- 面の名と見出しが違う例は既にある: `Save As Dialog` の見出しは「別名で保存 ／ Save As」、`Holiday Settings` の見出しは「休日設定 ／ Working Time」。
- このため、見出しは ja「差分確認」・en「Difference Review」のまま残す。オーナーへの問いは要らない。
- `U-62` も同じ: 見出しは `JDG-4759` の ja「インポート結果」・en「Import Report」のまま残す。`JDG-4768` は、用語集の日本語の名をこの見出しに合わせて「インポート結果ダイアログ」にした。

### ② `data-role` の値は面の名と一緒に替える

- 表 T-006a の `W-4` が、`data-role` は表 T-103 の名をそのまま書くと定める。名を替えて `data-role` を残すと、`W-4` に反する。
- `JDG-3369` も、画面の部品の名（`data-role`）を用語集の名にすると決めている（`Interaction Cues` の 7 つ）。
- 外へ約束した所は 0 件だった:
  - 仕様: `data-role` の値として `Confirmation`・`Difference Review`・`Import Report` を書く所は 0 件（`git grep -n "data-role" -- docs/spec`）。
  - Agent API と MCP: `agent-api-members.json` に `data-role` と面の名は 0 件（`CR-918` の表と同じ）。
  - 使い方の説明: `docs/guides`・`docs/about`・`docs/download`・`README.md`・`README-ja.md` に 0 件。
  - デモ: `demo/server-sync/app/demo-client.js` が読む `data-role` は `Opened File Name` と `Branding` だけ。`demo/server-sync/tests/server-sync-demo.e2e.mjs` の 4 行はリポジトリの中の試験であり、コードの席が直す（4 節）。
- このため、`data-role` は内側の名として面の名と一緒に替える。

---

## 4. コードの席が当てる対応表（Implementer）

### 4.1 名の対応

| 前 | 後 | 当てる所 |
|:---|:---|:---|
| `'Difference Review'`（面の名・`data-role`・`surface` の判別値） | `'Difference Review Dialog'` | `src/adapter/screen-renderer/open-modals.ts:72`、`src/adapter/screen-renderer/screen-renderer.ts:558`、`src/framework/dom-screen-surface/open-modals-drawing.ts:483`、注 `src/framework/dom-screen-surface/shared-styles-drawing.ts:336` |
| `ROLE.confirmation` の値 `'Confirmation'` | `'Confirmation Message'` | `src/framework/dom-screen-surface/dom-screen-surface.ts:136` |
| `'Import Report'`（面の名・`data-role`・`surface` の判別値） | `'Import Report Dialog'` | `src/adapter/screen-renderer/open-modals.ts:84`、`src/adapter/screen-renderer/screen-renderer.ts:565`、注 `src/adapter/screen-renderer/notices.ts:276`・`src/framework/dom-screen-surface/open-modals-drawing.ts:751`・`src/framework/dom-screen-surface/shared-styles-drawing.ts:336` |
| 生成物 | `npm run words`・`npm run icons` で刷り直す | `src/adapter/screen-renderer/display-words.json`（2 行: `U-61`・`U-62` の `name`）、`src/adapter/screen-renderer/icon-roster.json`（7 行: `IC-95`〜`IC-97`・`IC-170` の面、`U-55`、`U-61`、`U-62`） |
| 道具の中の面の名 | 新しい名 | `tools/generate_help_roster.py:35,137,141`（141 は段に載せない面の組。替えないと `helproster` がずれる）、`tools/generate_display_words.py:222,543`（注）、`tools/schema-only-writer/measure.mjs:39`（`data-role` の選択子 1 行） |
| `[data-role="Confirmation"]`・`[data-role="Difference Review"]`・`[data-role="Import Report"]` | `[data-role="Confirmation Message"]`・`[data-role="Difference Review Dialog"]`・`[data-role="Import Report Dialog"]` | 試験と `demo/server-sync/tests/server-sync-demo.e2e.mjs`（4 行） |

⚠️ **替えない物**: `NK-5` の名（`markName: 'Confirmation'` —— `tests/contract/t-337-screen-z-order.contract.test.ts:134`・`tests/unit/cr-439-notices-and-confirmation.test.ts:80` のように、通知の頭の名を指す所）、見出しの語「Difference Review」「Import Report」、5 節の識別子。  
⚠️ `t-337` と `cr-439` は、本 CR の後に赤になる（4.3）。`markName` ではなく、`U-55` の名で描いた層を探す所が赤になるので、`markName` を替えずに、描く側（`ROLE.confirmation`）を替えて緑に戻す。

### 4.2 探す命令（2026-12-27 に本枝で数えた）

```bash
git grep -l -P "Difference Review(?! Dialog)" -- src tools demo tests        # src 6・tools 2・tests 28
git grep -l -P "(['\"\`])Confirmation\1|data-role=\\\\?\"Confirmation\\\\?\"|\`Confirmation\`" -- src tools demo tests   # src 3・tools 1・demo 1・tests 62
git grep -l -P "Import Report(?! Dialog)" -- src tools demo tests            # src 7・tools 1・tests 22
```

3 つを合わせた試験は 94 本。1 つずつ読み、面の名だけを替える（`NK-5` と見出しを替えない）。

### 4.3 仕様の文をそのまま引く試験と、面の名で描いた物を探す試験（本 CR の後に赤。14 本 44 件）

| 試験 | 赤の理由 |
|:---|:---|
| `tests/contract/cr-607-the-settings-panel-resets-grs.test.ts` | `IMPS-986` の文を引く |
| `tests/contract/cr-665-help-columns-and-the-moved-palette-block.contract.test.ts` | `IMPS-1143` の文を引く |
| `tests/contract/dfc-3005-the-help-lists-only-the-t-109-rows-fr-036-keeps.test.ts` | `IMPS-1143` の文と表 T-109 の `面` を引く |
| `tests/unit/cr-405-the-help-scrolls-down-in-three-columns.test.ts` | `IMPS-1143` の文を引く |
| `tests/unit/fr-072-a-moved-selection-does-not-open-the-panel.test.ts` | `IMPS-1877`・`IMPS-1878` の文を引く |
| `tests/contract/display-words.contract.test.ts` | 原稿と生成物（`src/` の `display-words.json`）を比べる —— `npm run words` で緑に戻る |
| `tests/contract/t-337-screen-z-order.contract.test.ts` | 表 T-103 の `U-55` の名で描いた層を探す —— 描く側を替えると緑に戻る |
| `tests/unit/cr-439-notices-and-confirmation.test.ts` | 同上 |
| `tests/contract/cr-924-a-merge-keeps-the-open-documents-profile-and-settings.contract.test.ts`（12 件） | `U-62` の名で面を探す —— 描く側を替えると緑に戻る |
| `tests/contract/cr-924-rs-112-and-rs-113-count-only-what-enters.contract.test.ts` | 同上 |
| `tests/contract/cr-927-scn-183-185-an-ai-handed-import-that-breaks-is-told.contract.test.ts` | 同上 |
| `tests/unit/cr-439-open-modals-help-roster-report-export.test.ts` | 同上 |
| `tests/unit/fr-023-drops-unusable-dates-and-tells-the-names.test.ts` | 同上 |
| `tests/unit/fr-023-import-report-ok-closes-the-surface.test.ts` | 同上 |

⚠️ 画面を描く試験（`tests/system/**`、Playwright）はクラウドで走らせていない。`data-role` の選択子を持つ物は 4.2 の命令が拾う。

### 4.4 `gen:check` で赤の 2 つ

- `icons:check`・`words:check` —— `src/` の生成物が原稿とずれた。上の 4.1 のコードと一緒に `npm run icons`・`npm run words` で刷り直す（生成物だけを先に刷ると、`open-modals.ts` が古い面の名で見出しを引けなくなる）。

---

## 5. 変えない範囲と残り

- **画面に出る語**: 見出し「差分確認 ／ Difference Review」「インポート結果 ／ Import Report」（`JDG-4759`）、`NK-5` の名「確認 ／ Confirmation」。
- **コードの中の識別子**（仕様にも書かれるが、内側の名）: `DIFFERENCE_REVIEW_ROW`（表 T-064 の `PI-39`）、`isDifferenceReviewSurface`、ガード `hasSurfaceOrConfirmation`（状態機械 `propertiesPanelContentStateMachine`）、`ConfirmationQuestion`、辞書の鍵 `differenceReview`・`confirmation`、`IMPORT_REPORT`・`IMPORT_REPORT_DISMISS_ATTRIBUTE`（`data-import-report-dismiss`）、`reasonConfirmationInProgress`、番号の頭 `CQ`（Confirmation with a list）。  
どれも「差分確認の面」「確認の問い」の意味で 1 つの物だけを指し、別の物と取り違えない。名前を替えるなら、内側の名の CR（`CR-933` と同じ形）で別に扱う。
- **本 CR の外で見つけた名のずれ**（直していない）:
  - 表 T-064 の `PI-39` の注「開く選択の面の行 ID（`U-56`）」は、`Open As Dialog` の日本語の名を書いていない。
  - 上の 1 つは、用語集と表の照合（23 語）の中に入る。BOSS-Coordinator が次の仕事を選ぶときの材料にする。

---

## 6. 台帳の候補（Integrator が書く）

- 名前の問題の一覧で、`U-55`・`U-61` の面の名（`CR-918` の W5 の ①）の仕様の側を本 CR が当てた。コードと試験の側は Implementer の PR が当てる。
- 検査 37 の基準線: 表 T-109 の `IC-95`・`IC-96`・`IC-97`・`IC-170` の指紋が変わった（`面` の欄が `Difference Review Dialog` になったため）。  
  4 行の画面の語（`display-words.json` の `label`・`hint`）を行と読み合わせた。どの語も入口の働きだけを言い、面の名を書かないので、行の言うことと合う。  
  表 T-037 の `NT-10` の指紋も変わった（文の中の `Import Report Dialog`）。語「通知ボックスの色」は面の名を書かないので、行と合う。  
  読み合わせの後に `python .claude/skills/spec-graph-check/check-dictionary-table-covariance.py --write-baseline` を打つ（`CR-934` の T-220 の 5 行と一緒でよい）。
- 検査 11 の基準線（`docs/review/duplication-baseline.txt`）: 次の 3 行を足す。  
  どれも前からある「`U-55` ではない」の注と `U-55` の説明であり、名が長くなったために似た度合いが閾値（0.45）を越えた。文の数と中身は前と同じである。

```text
01-04-requirements.md/T:T-681 + tbl-glossary.md/T:T-103 U-60 + tbl-glossary.md/T:T-103 U-61 + tbl-glossary.md/T:T-103 U-62
tbl-glossary.md/T:T-103 U-56 + tbl-glossary.md/T:T-103 U-57
01-04-requirements.md/T:T-076 EP-17 + tbl-glossary.md/T:T-103 U-55
```

---

## 7. 確かめ（本 CR の Designer が走らせた）

- `CR-937` が空いている: `grep -rn "CR-937" .`（0 件）、`gh api "repos/GoodRelax/gr-scheduler/pulls?state=all&per_page=100"` の題（0 件）、`git ls-remote origin | grep -i 937`（枝の名に 0 件。`300937c9…` は SHA の一部）。
- 影響: `impact.py U-55 U-61`（要求 7 件 ＋ 6 件。どれも行 ID で指すので文は変わらない）、`induced.py`（種 18 のうち仕様の物 10、輪 0）。
- `check.sh` の前（`d34af944`）: `FAILURES ABOVE -- red: 37 58`。後（本枝）: `FAILURES ABOVE -- red: 11 27 37 58`。  
  `U-62` を足した後も同じ 4 つ。11 は上の 6 節の 3 行、27 は `src/` の生成物 2 つ（4.4 節）、37 は `CR-934` の T-220 の 5 行と本 CR の T-109 の 4 行と T-037 の `NT-10`、58 はクラウドに `msedge` が無いため。
- `npm run gen:check` を 1 本ずつ: 赤は `icons:check`・`words:check` の 2 つ（4.4 節）。`gen:index:check` は `docs/review/public-entry-index.md` を刷り直して緑。
- `npx vitest run`（3 つの前の名を持つ単体・契約・ユースケースの試験 28 本）: `Test Files  14 failed | 14 passed (28)`・`Tests  44 failed | 3301 passed | 1 skipped (3346)`。赤の 44 件は 4.3 節の 14 本。  
  同じ 14 本は `d34af944` で緑（はじめの 8 本 `Tests  2979 passed | 1 skipped (2980)`、`U-62` で足した 6 本 `Tests  86 passed (86)`）。
