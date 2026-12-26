# CR-864 —— α の文書を断るときの案内は、GRS JSON バージョンコンバーターのページを指す

> 状態: ⭐ **当てた** —— 2026-12-04、席 converter-code（BOSS 9 代目の子、枝 `claude/converter-code-f6b5ec`）。新しいページ `docs/grs-json-converter/index.html` を入れるのと同じ変更で当てた（ページが無いうちに案内を向けると行き先が無い）。
> 当てる裁定: `JDG-4332`（持ち主 2026-12-04、BGQA18 の問 2「a」）と `JDG-4331`（ページの URL）。
> 新しい ID: 無い —— 表 T-206 の `S-638` の 1 行（値の名・既定・注）だけを替える。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`GL-008`（見たとおりに応える）。α 版の `GRS` が保存したファイルを β 版の `GRS` が断るとき、案内（表 T-233 の `RS-91`）が開く所は、今は入手の頁の節 `#alpha-files` で、その節は α → β だけのページ `grs-json-alpha-to-beta-converter.html` を指していた。持ち主はそのページを消し、版を選べる GRS JSON バージョンコンバーターのページ（`https://goodrelax.github.io/gr-scheduler/grs-json-converter/`）に置き換えた（`JDG-4331`・`JDG-4332`）。案内が消えたページへの道を指したままだと、断られた人は 1 段遠回りし、入手の頁の節も消えたページを指す。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **`R2`**（規則と値の在り処が 1 つ）と、**R2 の OKPN・OMPV**（データ要素の名と値）。
出たこと（OKPN・OMPV）: `S-638` は 1 種類の値（https の URL 1 つ）だけを取り、指す物（α の文書を変換させる所）も変わらない。変わるのは値と、その説明の文だけである。行の名（値の名の欄）は「変換の HTML をダウンロードする所の URL」から「GRS JSON バージョンコンバーターのページの URL」へ —— 指す物の名に合わせた。新しい鍵・新しい値の種類は無い。
出たこと（R2）: URL は `S-638` の 1 か所だけが持ち、語は `{converterUrl}` で差し込み、コードは生成した写し（`notices.ts` の `NOT_STORED_DOWNLOAD_ADDRESS`）を読む。試験は原稿から読む（`tests/fixtures/download-address.ts`、`cr-851-zoom-depth-and-agent-messages` の試験）。だから値を替えるのは原稿の 1 行と `npm run gen` だけで足りる。`S-638` の注が名指していた消えるファイル（`grs-json-alpha-to-beta-converter.html`）と、その節を持たない `_assets/design-mcp-relay.md` の 6 節への参照も同じ行で直した。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ 案内はページそのもの（`/grs-json-converter/`）を指し、入手の頁の節を挟まない。入手の頁の節 `#alpha-files`・`#alpha-files-ja` は残し、新しいページへの案内に替えた（コンバーターの仕様の 6 節）。
2. ⭐ `RS-91` の語（`display-words.json` の「変換の HTML を {converterUrl} からダウンロードし…」／ "Download the converter from {converterUrl}…"）は替えない。新しいページは保存して PC から開いても動く（コンバーターの仕様の `JCR-13`）ので、語は偽にならない。画面の語は 96 語の席の受け持ちなので、言い回しを直すなら別に起こす。
3. ⭐ 表 T-233 の `RS-91` の説明（「変換の HTML をダウンロードする所（`S-638`）」）と `FR-073` の近くの文（「変換の HTML へ案内する」）も替えない —— 新しいページも 1 つの HTML で、文は偽にならない。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 直す物 |
|---|---|---|---|
| 1 | 案内の所を新しいページの URL に | 表 T-206 の `S-638`（値の名・既定・注） | `settings.json` → `npm run gen`（`tbl-settings.md`・`notices.ts` の生成部） |

## 2. 影響（`impact.py S-638` で測った）

```
仕様の他の行     S-638 を指す所: 表 T-233 の RS-91、FR-002・FR-011 の参照、6.1 節の 2 か所 —— どれも所を名で指すだけで、値を写さない。替えない
生成物           tbl-settings.md の S-638 の行・src/adapter/screen-renderer/notices.ts の NOT_STORED_DOWNLOAD_ADDRESS
試験             S-638 の値は原稿から読む（tests/fixtures/download-address.ts、cr-851-zoom-depth-and-agent-messages）。値を写した試験は無い（grep "alpha-files" で 0 件）
GRS JSON         変わらない（JDG-3807）
毎フレームの仕事 変わらない —— 断るときに 1 度読む所が替わるだけ
数の予測         表 0・行 0・要求 0 の増減。1 行の 3 つの欄だけが替わる
```
