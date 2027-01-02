# GRS JSON バージョンコンバーターのページ —— 触れる見本（計画 C1）

2026-12-03、席「GRS JSON バージョンコンバーター —— 見本と仕様」が作った。オーナーの指示（2026-12-03）の「ページ構成は先ずはサンプルの .html のページを提供しろ」に当たる。オーナーが見本を見て答えるまで、コンバーターの仕様書（C3）と README には進まない。

## 置き場

| ファイル | 中身 |
|---|---|
| [`sample.html`](sample.html) | **見本そのもの**。1 ファイル。ダブルクリックで開く。手で直さず、下の 2 つを直して作り直す |
| [`page-template.html`](page-template.html) | 見本の元。ページの語（日英）・見た目・動き |
| [`build_sample.py`](build_sample.py) | 元に、本物の変換モジュール `tools/grs-json-converter/alpha-to-beta.mjs` と β の版を差し込み、CSP のハッシュを数えて `sample.html` を書く |
| [`alpha-sample.json`](alpha-sample.json) | 試すための小さな α のファイル（タスク 3 つ）。見本の桃色の枠のボタンで読める。ドロップしてもよい |
| [`make_alpha_sample.py`](make_alpha_sample.py) | `alpha-sample.json` を書く |

作り直し（リポジトリの根で）: `python studies/85-grs-json-converter-page/make_alpha_sample.py` → `python studies/85-grs-json-converter-page/build_sample.py`

## ページの流れ（オーナーの指示との対応）

| オーナーの指示 | 見本のどこ |
|---|---|
| このページの目的を書く | 見出しの下の 2 段落 |
| データはサーバーにアップロードせず、ブラウザ内で処理する旨を明示する | 緑の線の枠（盾の印）。CSP も通信を全部断っている |
| 詳細は GitHub の変換スクリプトのフォルダと README.md を参照するよう案内する | 節「詳しく知りたいとき」 |
| GRS JSON を D&D する | 手順 1（ボタンで選んでもよい） |
| ページが GRS JSON の版と変換先の版を表示する | 手順 2（ファイルの版、変換先の版の選択） |
| ユーザーが版を選んでダウンロードボタンを押す → 変換後の GRS JSON をダウンロードさせる | 手順 3「変換してダウンロード」 |
| 日英は右上のタブで切り替える | 右上の English / 日本語（`docs/download/` と同じ作り。選んだ言語は覚える。`?lang=ja` で開いてもよい） |
| ローカルでバッチ実行できるようにし、その案内を 1) のページで行う | 節「たくさんのファイルを PC でまとめて変換する」 |

変換は本物（今の α → β のモジュール）。版の並び（`VERSIONS`）と隣の版への変換の段（`STEPS`）を持ち、遠い版へは段を順に当てる作りにした —— 版が増えても、ページは表に 1 行と段を 1 つ足すだけでよい。

## 確かめたこと（Playwright、headless Chromium）

| 場面 | 結果 |
|---|---|
| 見本の α ファイル → 版の表示 → ダウンロード | `alpha (schemaVersion 2026-10-19T00:35:37Z)`、変換先は `beta (schemaVersionUtc 2026-11-29T06:07:34Z)` の 1 つ、`alpha-sample.beta.json` が落ち、その `schemaVersionUtc` は β の版 |
| リポジトリの α のデモ（`sample-small-website-renewal.ja.json`） | 変換し、変えたこと 2 件を英語で並べた |
| β のファイル | 「もう最新の版です。変換は要りません」、ダウンロードのボタンは押せない |
| GRS JSON でない JSON / JSON でないファイル | それぞれの理由を出す |
| 日英の切り替え | ページに書いた語も、版の表示と結果の語も切り替わる |
| コンソールのエラー | 0 件 |

## オーナーに決めてもらう点（BOSS 経由。見本の桃色の枠にも書いた）

| # | 点 | 案（この席の勧め） | ほかの道 |
|---|---|---|---|
| 1 | ページの URL（外に出る名前） | `https://goodrelax.github.io/gr-scheduler/grs-json-converter/`（`docs/grs-json-converter/index.html`）。変換先の版を選べるので、名前に版を入れない | `.../download/grs-json-converter.html`（入手の頁の隣） |
| 2 | 今の `docs/download/grs-json-alpha-to-beta-converter.html`（CR-851 の 4.1、まだ Pages に出ていない） | 新しいページに置き換えて消す。入手の頁の節 `#alpha-files` は新しいページを指す。GRS の案内（`RS-91`）が指す `S-638` の値も新しい URL に変える（GRS 本体の仕様の変更なので別の CR） | 両方残す（同じ変換が 2 か所に出る） |
| 3 | ローカルでのバッチ実行の道具 | Node.js で動くコマンド（例 `node tools/grs-json-converter/grs-json-convert.mjs --to beta --out converted old-files`）。リポジトリの ZIP を落とせばよく、git は要らない。ページと同じモジュールを使う | ページを保存して 1 つずつ変換する（バッチにならない） |
| 4 | 変換後のファイル名 | 元の名 + `.beta.json`（`plan.json` → `plan.beta.json`）。元の名が `.alpha.json` で終わるときはそれを外す | 元と同じ名（上書きと取り違えやすい） |
| 5 | 下りの変換（β → α） | 持たない。変換先には読んだ版より新しい版だけが並ぶ | 持つ |
| 6 | ページで一度に変換するファイル | 1 つ。たくさんはバッチ実行へ案内する | 複数を落として ZIP で返す |

番号の帯（JDG-4330〜4339、DFC-3910〜3919、OPQ-66〜67）はまだ使っていない。
