# CR-965 —— GRS JSON と Agent API の版を、公開する 2.0.0 にそろえる

> 状態　仕様・コード・試験を同じ PR で直した。統合役の取り込みを待つ。
>
> 根拠　規則 `10-versions.md` の 1 節「β では `GRS JSON` と `Agent API` をともに `2.0.0` で公開する」と、`JDG-4965`・`JDG-5018`。計画のタスク 980。
>
> 土台　develop `042baeea6`。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-013` —— 互換の目標。公開する版を、公開済みの版から 1 段だけ上げる。

### ② レビュー観点のどの条項を当て、何が出たか

- R1a（要求の完全さ）—— 版の決まり（規則 10、`IMPS-1014`）は足りていた。決まりに合っていなかったのは版の値だけだった。
- R2（`OKPN`・`OMPV`）—— データの項目は足さず、名も意味も変えない。`grsJsonVersion` と `Agent API` の版は、どちらも今の 1 か所の置き場（台帳の最後の要素、`agent-api-members.json` の `version`）だけを直した。違反は 0 件。
- 公開済みの版を `main`（`0a50eb41b`）で測った。`docs/grs-beta.html` が名乗る版は、`GRS JSON` も `Agent API` も `1.1.0` である。`2.1.0`・`4.2.0` を名乗るファイルは `main` に 0 件だった（`package-lock.json` の `2.1.0` は、ほかのパッケージの版である）。`GRS JSON` の `2.0.0`・`2.1.0` と `Agent API` の `2.0.0`〜`4.2.0` は、開発の中だけの版だった。
- 規則 10 の 1 節は「直前に公開した `main` と公開する内容を比べ、当たる最も上の数を 1 回だけ上げる」と決めている。`1.1.0` に鍵の改名と削除を足すので、メジャーを 1 つ上げた `2.0.0` になる。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

- 決定 1 —— 変更の台帳の `2.1.0` の要素（`Task.grs.aiUsageNote`）は、中身と順を変えずに `2.0.0` の最後の要素にする。
- 決定 2 —— `Agent API` の改訂の台帳は、`2.0.0`〜`4.2.0` の 6 行を `2.0.0` の 1 行にまとめ、相手が古いときに両方の向きで断る（`refuse`）。`1.1.0` からメジャーが上がるので、規則 10 の 2 節に合う。
- 決定 3 —— 版の試験の指紋の対は、公開していない版の対をまとめ、今の形の指紋を `2.0.0` に付ける。公開した版の対は変えない。
- 決定 4 —— `SCN-151` の取次の版は、`2.0.0` でなく仮の `2.4.0` にする。`2.0.0` にすると、最新の版と読む最も古い版が同じ値になり、場面が 2 つの値を見分けなくなる。

---

## 1. 対応

| 所 | 変えたこと |
| --- | --- |
| `_source/grs-json-changes.json` | `2.1.0` の要素の版を `2.0.0` にする |
| `_source/agent-api-members.json`・`_source/agent-api-revisions.json` | `Agent API` の版を `2.0.0` にし、改訂の台帳を 3 行にする |
| `_source/glossary.json` | `aiUsageNote` の `xSince` を `2.0.0` にする |
| `spec-ch6-7.md` の `IMPS-2199` | `aiUsageNote` の行が `2.0.0` の行になったので、変換のページがキーを足さないことを足し、「古い文書の」を「文書の」にする |
| `08-10-test.md` | `SCN-370`・`SCN-505`・`SCN-151` の版の値を直す |
| 生成物 | スキーマ、テンプレート、空の文書、画像から作る指示文、`MCP` の道具の説明、版の下限（`npm run gen` の各段） |
| 見本 | `docs/about/samples/` の 2 本、`sample-schedule/`、`grs-skeleton.json`、`measuring-document.json` の `grsJsonVersion` |

`plan/`・`dist/`・`dist-relay/`・`plugins/` の束・ビルドの時刻は変えていない（PMO と統合役が受け持つ）。

変換のページと変換のコマンドの行き先の版は、直す前から `2.0.0` である。`build_converter_page.py` を回しても、変換のページと `grs-json-versions.json` に差は出なかった。

### 1.1 数の見込み

要求 0、表 0、図 0、表の行 0、場面 0（3 つの場面の値だけを直す）。画面の言葉・設定値・命令・GRS JSON のキーと型の変更は 0。

## 2. 確かめたこと

### 2.1 GRS CLI の「開けない」の知らせ

組み直した GRS CLI で、版の違うファイルを 1 つずつ直した。

| 直したファイル | 標準エラーの知らせ | 正しいか |
| --- | --- | --- |
| `2.0.0` | 出ない | 正しい |
| `1.1.0` | `… as GRS JSON 2.0.0; a GRS that knows only GRS JSON 1.x cannot open the file.` | 正しい。`main` の `grs-beta.html` は `2.0.0` のファイルを断った |
| α 版 | `…; a GRS that knows only the alpha format cannot open the file.` | 正しい |
| 先行 β 版 | `…; a GRS that knows only the beta format cannot open the file.` | 言い方があいまい。公開する GRS も β なので、変換のページの呼び名「early beta」と食い違う。文は変えず、BOSS-Coordinator に案を送った |

「`2.0.0` だけを知る GRS は開けない」という文は、どのファイルでも出ない。

### 2.2 開発中に `2.1.0` で保存したファイル

| 道具 | 何が起きるか |
| --- | --- |
| GRS（退いた鍵の無いファイル） | 開く。「The document is in a newer format than the running version of GRS.」（`RS-63`）を告げる。保存すると `2.0.0` になる（読んで書く関数を 1 度走らせて確かめた） |
| GRS（`calendarUid` などの退いた鍵の有るファイル） | 開かずに断る（`RS-64`） |
| GRS CLI | 開かずに `grsJsonVersionTooNew` で断る（`IMPS-2244`） |
| 変換のコマンド | `skipped … already 2.1.0` と告げ、書かない |

`2.1.0` を公開したことは無いので、利用者のファイルには起きない。開発で使うファイルは、`grsJsonVersion` の値を手で `2.0.0` に直せば読める。退いた鍵の有るファイルは、値を直した後に GRS が差分確認で除く列を示す。

`Agent API` の版は `4.2.0` から `2.0.0` に下がる。開発版の GRS Relay（`4.2.0`）は新しいページを古いとして断るので、開発で使う PC では GRS Relay とページを同時に入れ替える。

## 3. 名の対応（NDD）

外に出る名は足さない。画面の言葉は変えない。

## 4. 場面と試験

| 場面・行 | 試験 |
| --- | --- |
| `SCN-370` | `tests/contract/cr-950-ai-usage-note.contract.test.ts` |
| `SCN-505` | `tests/contract/cr-954-a-newer-version-is-told-before-a-progress-state.contract.test.ts` |
| `SCN-151` | `tests/contract/cr-802-readschema-hands-the-schema-in-parts.contract.test.ts` |
| `IMPS-2244`（変換表のメジャーが GRS JSON のメジャーと等しい） | `tests/unit/gr-scheduler-cli/gr-scheduler-cli-core.test.ts` |
| `IMPS-2244`・`IMPS-2253`・`IMPS-2254`（マイナーだけ古いファイル） | `tests/contract/cr-965-gr-scheduler-cli-raises-a-minor-version.contract.test.ts` |

最新の版が `2.0.0` になり、同じメジャーの古いマイナーの版が無くなった。マイナーだけ古いファイルの 3 つの場合は、GRS CLI が 1 つ新しいマイナーの版を知る造りに替えて、新しい試験のファイルへ移した。
