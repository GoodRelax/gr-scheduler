# CR-970 —— 日本語の字を日本語の書体で出すために、書体の並びに 5 つの名を足す

> 状態　仕様・コード・試験を同じ PR で直した。統合役の取り込みを待つ。
>
> 根拠　利用者の「足す」（2026-12-31、5 つの名を `sans-serif` の直前に足す案への答え）。
>
> 土台　develop `4d4c4b6cb`。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-002` —— タスクとマイルストーンの名前が読めると、1 画面の日程が一覧になる。

### ② レビュー観点のどの条項を当て、何が出たか

- R1（唯一の正）—— 並びの値は 表 T-206 の `S-246` だけが持つ。コードの 3 か所は生成器が書く。公開のページは値を写すので、試験が `S-246` と比べる。
- R1（矛盾がない）—— 前の 4 つの順は変えないので、`IMPS-2098`（1 番目と 2 番目の書体）の範囲は変わらない。
- R2（`OKPN`・`OMPV`）—— データの項目は足さず、名も意味も変えない。違反は 0 件。
- 表 T-003 の `CN-7` —— 書体の名だけを並べ、素材は同梱しない。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

- 決定 1 —— 公開のページ 3 つ（全体の説明・ダウンロード・変換）は、`system-ui` から始まる別の並びで描いていた。`S-246` と同じ並びに替える。代償: Windows では、英字が Segoe UI から Yu Gothic UI に変わる。
- 決定 2 —— ダウンロードのページのコードの欄は、等幅の書体を先に保ち、`monospace` の後に `S-246` の並びを足す。欄の中に日本語の注があるためである。
- 決定 3 —— 幅の係数（`S-30`・`S-650`）は変えない。下の測りで、見積もりを越える名前は 0 件だった。

---

## 1. 対応

| 所 | 変えたこと |
| --- | --- |
| `_source/settings.json` の `S-246` | 5 つの名を `sans-serif` の直前に足し、注を直す |
| 同 `S-30`・`S-650` の注、`FR-383`・`FR-039` の RATIONALE | 測った結果を足す |
| `src/` の 3 ファイル | 生成器が `S-246` の値を書き直す（画面・エクスポートする SVG と PNG） |
| `docs/about/`・`docs/download/`・`docs/grs-json-converter/`・変換のページの元と仕様の `JCR-15` | 同じ並びにそろえ、ページの CSP のハッシュを直す |
| `tools/probe/grab-figures.mjs` | 控えの値を直す |

### 1.1 数の見込み

要求 0、表 0、図 0、表の行 0、場面 0。画面の言葉・命令・GRS JSON のキーの変更は 0。

## 2. 測った（2026-12-31、クラウドの Linux、Chromium）

### 2.1 描かれた書体（ブラウザの `CSS.getPlatformFontsForNode`）

| 面 | 前 | 後 |
| --- | --- | --- |
| 画面（日本語の見本） | 日本語は WenQuanYi Zen Hei、英数字は Liberation Sans | IPAGothic |
| エクスポートした SVG | 同じ | IPAGothic |
| 公開のページ 3 つ | 日本語は WenQuanYi Zen Hei、英数字は Inter | IPAGothic（等幅の欄の英数字は DejaVu Sans Mono） |

### 2.2 名前の幅（見本 6 文書の名前 876 件、太さ 600）

| 書体 | 要る半角の係数（`S-30` は 0.62） | 要る全角の係数（`S-650` は 1.09） | 見積もりを越える名前 |
| --- | --- | --- | --- |
| IPAGothic | 0.500 | 1.000 | 0 件 |
| IPAexGothic | 0.574 | 1.000 | 0 件 |
| Noto Sans CJK JP | 0.608 | 1.000 | 0 件 |

`Hiragino Sans` と `Noto Sans JP` は測っていない。

## 3. 名の対応（NDD）

外に出る名は足さない。画面の言葉は変えない。

## 4. 試験

| 行 | 試験 |
| --- | --- |
| `S-246`（並びの値、画面・SVG・PNG の描き手） | `tests/unit/cr-419-names-draw-heavier-and-every-text-shares-one-typeface-list.test.ts` |
| `S-246`（公開のページ） | `tests/contract/cr-970-the-published-pages-draw-in-the-grs-typefaces.contract.test.ts` |
| `FR-383`（描いた名前が重ならない） | `tests/system/cr-909-drawn-name-boxes.test.ts` を `GRS_CR909_ANY_FONT=1` で、IPAGothic で描いて走らせた |

## 5. 残ること

- `docs/spec/_assets/` の 6 つの図（`fig-grab-map-*` ほか）は、前の並びのままである。図を描く `grab-figures.mjs` は、見本と `settings.json` の値がこの変更の前から食い違うので、書かずに止まる。図は GRS の画面ではないので、この変更では直さない。
- 並びのどの書体も無い閲覧環境では、今までどおり総称の `sans-serif` で描く。
