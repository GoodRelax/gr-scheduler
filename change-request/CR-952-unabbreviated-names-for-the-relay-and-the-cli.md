# CR-952 —— GRS Relay と GRS CLI を略さない名に替え、「Relay」と「接続」の重なる名を直す

> 状態　設計者は仕様の変更案と、名を替えるスクリプトを作った。コードと試験は、別の PR が同じスクリプトで替える。
>
> 根拠　BGQA139 の答え（`JDG-5030`〜`JDG-5033`）。`pages.yml` を直す許しは BGQA142 の問 7。
>
> 土台　develop の `83b2a020e`（束15 の後）。
>
> 残る問い　0。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `CH-8`・`GL-010`（AI との連携）—— 初めて使う人は、GRS という略称を知らない。AI のアプリの拡張機能の一覧に出る名が製品の名と同じなら、利用者は何を入れたかを見分けられる。

### ② レビュー観点のどの条項を当て、何が出たか

- NDD（NEIM・OKPN・OMPV）—— 4 節の表で 1 つずつ確かめた。「Relay」の後の「接続」は、同じ事を 2 度言うので外した。
- R1b（EARS）—— 新しい 2 行（`IMPS-2350`・`IMPS-2351`）は、主語を `GRS` とし、1 文に 1 つの規則を書いた。
- 2.6（名を替える手順）—— 用語集の `renames[]` に前の名を日英で残した。前の名を `avoid` には入れていない。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

- 決定 1: 外に出ない名も略さない（`grsRelay…` → `grSchedulerRelay…`、`grsCli…` → `grSchedulerCli…`、`__GRS_RELAY_…` → `__GR_SCHEDULER_RELAY_…`）。`JDG-5031` の「全部を略さない名に変える」に従い、BOSS-Coordinator が 2026-12-31 に同じ読みを認めた。
- 決定 2: 版を上げる命令の引数も `bump grsRelay` から `bump grSchedulerRelay` に変わる。引数は `tools/artifact-versions.json` のキーだからである。
- 決定 3: CR-954 の試験のファイル名（`cr-954-grs-cli-…`、6 本と部品 1 本）は替える。決定書が残すと書いた試験は、CR-882・CR-890・CR-916 の 3 本だけである。
- 決定 4: `open-modals.ts` の `relayConnectionDialogOf` は `relayDialogModalOf` にする。機械的に替えると、同じ木の `relayConnectionOf` と同じ `relayDialogOf` になり、2 つの物が 1 つの名を持つ。
- 決定 5: 用語集の `renames[]` が日本語の前の名を 1 つ増やすので、検査 23 の数を 127 から 128 に上げた。BGQA90 は、裁定した改名のための引き上げを、聞かずに行うことを認めている（`JDG-4796`）。
- 決定 6: 替える前の名の拡張機能からの移り方を、要求の行（`IMPS-2351`）にした。知らせが無いと、利用者は取次を 2 つ起動する（5 節）。

---

## 1. 対応（仕様の文）

| 所 | 変えたこと |
| --- | --- |
| `spec-ch4-15.md` の 表 T-772（`FR-400`） | `IMPS-2350`（名）と `IMPS-2351`（前の名の拡張機能からの移り方）を、根拠と一緒に足した |
| `08-10-test.md` | `UC-013` に `SCN-560`・`SCN-561` を足した |
| `_assets/design-mcp-relay.md` の 6 | 入手する所のページの中身に、移り方を足した |
| `docs/development-rules/user-wording.json` の `UW-11`、`09-tools.md` | 「略さない」と、新しい道具の説明を足した |
| `docs/spec`・`docs/development-rules` の全体 | スクリプトが 3 節の名を替え、用語集の 6 語に `renames[]` を足した |
| 生成物 | `npm run gen` の各段。`src/` の写し（`screen-values.ts`・`mcp-tool-descriptions.json`・`image-to-grs-json-prompt.json` など）も含む |

`docs/spec/A-appendix.md` は手で変えていない。変更履歴の文は 9 節に添える。

### 1.1 数の見込みと実測

| 数 | 見込み | 実測（前と後の木） |
| --- | --- | --- |
| 要求（uid）・表・図 | 0 | 0 |
| 表の行（`IMPS-`） | +2 | 登録簿の歩いた行 6116 → 6118 |
| 場面 | +2 | `SCN-560`・`SCN-561` |
| 用語集の `renames[]` | +12（6 語の日英） | 549 → 561 |

### 1.2 新しい ID

`IMPS-2350`・`IMPS-2351`・`SCN-560`・`SCN-561`。2026-12-31 に、取得した枝の全部と開いている PR を `git grep` で調べた。`IMPS-` の一番大きい番号は `IMPS-2340` だった。`SCN-546`〜`SCN-559` は CR-957（PR 332）が使うので、その次を取った。

---

## 2. 替え方

`tools/rename/cr952_rename.py` が、下の規則で名を替える。

| 命令 | する事 |
| --- | --- |
| `--survey` | 前の名を、置き場の種類ごとに数える |
| `--apply --part spec` | `docs/spec/` と `docs/development-rules/` を替える（本 PR） |
| `--apply --part code` | 残りを替え、29 本のファイルを `git mv` で移す（コードの PR） |
| `--check` | 前の名が残っていれば、所を告げて失敗を返す |
| `--self-test` | 21 の例を 1 度と 2 度替えて、答えが同じことを確かめる |

- 何度流しても同じ木になる。develop が進んだら、取り込んでからもう一度流す。
- 記録は替えない: `change-request/`・`studies/`・`plan/`・`docs/development-records/`・`docs/release-notes/`・`docs/review/`。
- 生成器が書く物は、この記録の置き場の中でも変わる: `studies/82-…/glossary-review/` の 2 本と `docs/review/public-entry-index.md`。
- 組み立てた物も替えない: `dist/`・`dist-relay/`・`plugins/`・`.claude-plugin/`・`docs/grs-beta.html`。統合役が組み直す。
- 前の名を残したい行には `CR-952 former name` と書く。スクリプトはその行を飛ばす。注だけの行に書くと、次の行を飛ばす（Gherkin の段は行の末に注を書けない）。

替える所の数（develop `a7e73bd10`、`--survey`）: GRS Relay の仲間 982、GRS CLI の仲間 790、「Relay」と「接続」の重なり 328。束15 が入った `83b2a020e` では 983・811・328。

---

## 3. 名の対応

| 前の名 | 新しい名 |
| --- | --- |
| GRS Relay | GoodRelax Scheduler Relay |
| GRS CLI | GoodRelax Scheduler Command Line Interface |
| GRS Relay Connection（ダイアログの題）・GRS Relay 接続ダイアログ | 題は GoodRelax Scheduler Relay。面の名（`U-69`）は GoodRelax Scheduler Relay Dialog・「GoodRelax Scheduler Relay ダイアログ」 |
| `grs-relay.mcpb`・`.mcpb.sha256`・`.mjs`、MCP バンドルの `name`、`serverInfo` の `name` | `gr-scheduler-relay…` |
| `grs-relay://…` | `gr-scheduler-relay://…` |
| プラグインの `name`・`displayName`・フォルダ | `gr-scheduler`・GoodRelax Scheduler・`plugins/gr-scheduler/` |
| `grs-cli`（命令・スキル・`--writerName` の既定・ファイル・フォルダ） | `gr-scheduler-cli` |
| `relayConnection…`・`RelayConnection…`・`relay-connection-dialog` | `relayDialog…`・`RelayDialog…`・`relay-dialog` |

**変えない範囲** —— GRS JSON・GRS.html・GRS のページ、ボタン「接続する」、出来事を言う文の「接続」、内の名 `relayLink`、`mcp-relay` を持つフォルダ、過去のリリースノート、CR-882・CR-890・CR-916 の試験の 3 本のファイル名。

---

## 4. 名の合否（NDD）

| 名 | 種類 | NEIM | OKPN | OMPV | 用語集 | 決めた人 | 判定 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GoodRelax Scheduler Relay | 製品の部品の名 | 合 | 合 | 合 | `grSchedulerRelay` | `JDG-5031` | 合 |
| GoodRelax Scheduler Command Line Interface | 製品の部品の名 | 合 | 合 | 合 | `grSchedulerCli` | `JDG-5031` | 合 |
| `gr-scheduler`（プラグインとマーケットプレイス） | 配る物の名 | 合 —— 両方の部品を含む | 合 | 合 —— `plugin@marketplace` の形で場所が分かれる | 載せない | `JDG-5030` | 合 |
| `gr-scheduler-relay` | ファイル・MCP サーバー・バンドルの名 | 合 | 合 | 合 | `grSchedulerRelayBundle`・`grSchedulerRelayScript` | `JDG-5032` | 合 |
| `gr-scheduler-cli` | 命令・スキル・ファイルの名 | 合 | 合 | 合 | `grSchedulerCli` | `JDG-5032` | 合 |
| `relayDialog` | 面の識別子 | 合 —— ダイアログを指す | 合 | 合 —— 線は `relayLink` が指す | `relayDialog` | `JDG-5033` | 合 |
| `relayDialogModalOf` | 関数の名 | 合 —— 開いているモーダルを返す | 合 | 合 —— `relayDialogOf` と別 | 載せない | 決定 4 | 合 |

---

## 5. 影響

### 5.1 利用者の手元に残る名

| 残る物 | 起きる事 | 手当て |
| --- | --- | --- |
| Alpha の拡張機能（`name` が `grs-relay`） | 新しい MCP バンドルは、別の拡張機能として入る見込み（Claude Desktop では試していない）。両方が有効だと、同じ名の道具が 2 組並ぶ | `IMPS-2351`。先に前の拡張機能をアンインストールする |
| 拡張機能の設定（保存先のフォルダ・上書きの前の確認）と、道具を許した記録 | 新しい拡張機能に引き継がれない見込み | `IMPS-2351`。選び直す |
| 前のダウンロードの URL | 次に main のページを公開すると 404 になる | リリースノートに書く |
| 前の `grs-relay.mjs` を自分で登録した設定 | 前のファイルを指したまま残る | リリースノートに、登録し直すことを書く |
| `grs-relay://` の URI | 新しい取次では見つからない。新しい取次の説明は新しい URI を書く | リリースノートに 1 行書く |
| ブラウザに保存した設定・`GRS JSON` のファイル | 前の名を含まないので、変わらない | 不要 |

公開済みの Alpha の取次に、名を替えたページをつないで確かめた。ページは `RS-100` を出し、手順はダウンロードページへ導く。

Claude Desktop の中の道具の名は最長 65 字になる（今は 49 字）。公式の文書の上限は 128 字だが、Claude Desktop が 64 字より長い名を断ったという第三者の報告がある。オーナーの PC で確かめるための小さな `.mcpb` を渡した。**表示名は、この確かめを待つ。** 断られたら、`display_name` を決め直す必要がある。

### 5.2 仕様の中（`impact.py`・`induced.py`、2026-12-31）

- `impact.py FR-400`: 指す表は `T-772`・`T-035`・`T-206`、指される所は 21 か所。新しい 2 行は、ほかの要求を変えない。
- `impact.py U-69`: 要求 3 件と 24 か所。名だけが変わり、面の動きは変わらない。
- `induced.py`（種 `FR-400`・`T-772`・`U-69`・`FR-152`・`FR-080`・`FR-064`）: 辺 1、輪 0。1 つずつ書ける。

### 5.3 コードの席が手で直す所

- `tests/contract/t-233-reason-words-tell-the-row.contract.test.ts` の指紋 6 つ（`RS-90`・`RS-99`・`RS-100`・`RS-102`・`RS-103`・`RS-104`）。行と言葉を並べて読んでから替える。
- ダウンロードページの、前の名の拡張機能からの移り方（`IMPS-2351`、`SCN-561`）。文の案は下。前の名を含む行に `CR-952 former name` の注を付ける。
- ダウンロードページの英語で、機械的に替えると不自然になる 2 文: 「run separate GoodRelax Scheduler Relays」と「the GoodRelax Scheduler Relay's save folder」。
- `IMPS-2350`・`IMPS-2351` の `Spec:` の行と、`SCN-560`・`SCN-561` の試験。

> 日: 前の版の拡張機能「GRS Relay」を使っている人は、先に Claude Desktop の「設定 › 拡張機能」で「GRS Relay」をアンインストールしてください。次に、この手順で「GoodRelax Scheduler Relay」をインストールし、保存先のフォルダと、上書きの前に確認するかどうかを選び直してください。
>
> 英: If you use the earlier extension named “GRS Relay”, first uninstall “GRS Relay” in Settings › Extensions of Claude Desktop. Then follow the steps below to install GoodRelax Scheduler Relay, and choose the save folder and the confirmation before an overwrite again.

移す 29 本の道は、本 PR が `path-renames.txt` に 1 行ずつ記録した（規則 02 の 2.6）。コードの席が足す行は無い。

---

## 6. 試験

| 場面 | 見ること | 今の試験 |
| --- | --- | --- |
| `SCN-560` | プラグイン・MCP サーバー・MCP バンドル・取次の答えの名 | 名を 1 つずつ見る試験はある。4 つを合わせて見る試験は無い |
| `SCN-561` | ダウンロードページの移り方の文（日英） | 無い |

---

## 7. ぶつかるファイル

- 名を替えるので、同時に動く PR の多くと同じ行に触れる。後に入る側が develop を取り込み、スクリプトをもう一度流す。
- 仕様の PR とコードの PR は、同じ束で入れる。仕様の PR だけでは型検査が赤になる（生成した `src/` の識別子が先に替わる）。

---

## 8. この PR の木で走らせた検査

3 つの木を比べた。「前」は develop の `83b2a020e`、「本 PR」はこの枝、「コードも替えた木」は本 PR の上で `--apply --part code` と生成の各段を流した木である。

| 検査 | 前 | 本 PR | コードも替えた木 |
| --- | --- | --- | --- |
| `npm run check` | 赤 58 | 赤 27・37・58・66・73・85・97 | 赤 27・37・58・66・85・97 |
| `npm run typecheck` | —— | 赤 20 件 | 通過 |
| `npx vitest run`（2 つに分けて流した） | —— | 流していない | 88,607 通過・6 失敗と、読み込めない試験ファイル 1 本 |
| `cr952_rename.py --check` | —— | コードに前の名が残る | `OK    no old name is left` |

- 58 —— 基準のブラウザ `msedge` がクラウドに無い。前からの赤である。
- 27 —— 図 `fig-sm-dialogDisplayStateMachine.svg` の描き直しを待つ（9 節）。
- 37 —— `NT-7`・`QN-18`・`QN-19` の対の名が替わった。基準線の書き直しを待つ（9 節）。
- 66 —— `icon-roster.json` の中の名が替わったので、測定を待つ一覧に載せるかの判断が要る（9 節）。
- 73 —— `09-tools.md` が新しいフォルダ `tools/gr-scheduler-cli` を指す。コードの PR が移すと戻る。
- 85 —— 版の bump を待つ（統合役）。
- 97 —— `IMPS-2350`・`IMPS-2351` に、まだ `Spec:` の行が無い（387 → 389）。コードの PR が書くと戻る。
- 型検査の 20 件 —— 生成した `src/` の識別子が、コードより先に替わる。コードの PR が直す。
- 生成の `words` の段は、本 PR の木では `relayDialog` を知らないと言って止まる。段の道具はコードの PR が替えるので、コードも替えた木では通る。`machines`・`gen:components`・`gen:relations` は draw.io が要るので、クラウドでは走らない。
- 試験の 6 件は 5.3 節の指紋である。読み込めない 1 本（`cr-954-gr-scheduler-cli-ships-with-gr-scheduler-relay`）は、新しい名の `dist-relay/` のファイルを読む。試しの木で組み立て直すと通った。

---

## 9. 統合役に書いてほしい台帳の文

- `changelog.md` —— 「⭐ **GRS Relay と GRS CLI を略さない名に替えた（`CR-952`、JDG-5030〜JDG-5033）** —— GoodRelax Scheduler Relay と GoodRelax Scheduler Command Line Interface。面 `U-69` は GoodRelax Scheduler Relay Dialog、題は GoodRelax Scheduler Relay。表 T-772 に `IMPS-2350`・`IMPS-2351`、場面 `SCN-560`・`SCN-561`。用語集の 6 語に `renames[]`。」
- `rulings.md` の `JDG-5030`〜`JDG-5033` —— 着地の欄に「仕様は CR-952（表 T-772 の `IMPS-2350`・`IMPS-2351`、`U-69`）。コードは CR-952 のコードの PR」。
- 検査 37 の基準線 —— `NT-7`・`QN-18`・`QN-19` の 3 つの対を、行と言葉を読んでから書き直す。替わったのは名だけである。
- 検査 66 —— `perf-pending.md` に「CR-952 は名だけを替え、毎フレームの処理を変えない」と書くか、測定を行う。
- 図 `fig-sm-dialogDisplayStateMachine.svg` —— draw.io と Graphviz のある PC で `npm run machines` を走らせる。
- 組み立て —— 前の名の `dist-relay/grs-relay.mcpb`・`dist-relay/grs-cli.mjs`・`plugins/grs-relay/` を消し、規則 10 の順で進める: `node tools/artifact_versions.mjs bump grsApp` → `npm run build` → `node tools/artifact_versions.mjs bump grSchedulerRelay` → `npm run build:relay` → `npm run build:relay-plugin`。`node tools/artifact_versions.mjs bump serverSyncDemo` も要る。
- ⛔ 検査 85 は、`grSchedulerRelay` の bump を忘れても告げない。検査は `"<キー>BuiltAt"` の行を最後に変えたコミットを bump と数えるので、キーの名を替えたコミットを bump と読む。忘れると、同じ版で中身の違う取次ができる。
- リリースノート —— 名を変えた版（β）の日英の 2 本に、下の文を入れる（`IMPS-2351` と 5.1 節）。リリースノートは統合役がリリースのコミットで書く。

### 9.1 リリースノートの文の案

> 日:
> - GRS Relay の名を GoodRelax Scheduler Relay に変えました。GRS CLI の名を GoodRelax Scheduler Command Line Interface に変えました。
> - 前の版の拡張機能「GRS Relay」を使っている人は、先に Claude Desktop の「設定 › 拡張機能」で「GRS Relay」をアンインストールしてください。次に `gr-scheduler-relay.mcpb` をインストールし、保存先のフォルダと、上書きの前に確認するかどうかを選び直してください。
> - ダウンロードのファイルの名を `gr-scheduler-relay.mcpb`・`gr-scheduler-relay.mcpb.sha256`・`gr-scheduler-relay.mjs` に変えました。前の名の URL は開けません。
> - `grs-relay.mjs` を自分で AI のアプリに登録した人は、`gr-scheduler-relay.mjs` をダウンロードし、登録し直してください。
> - スキーマの URI は `gr-scheduler-relay://` で始まります。GoodRelax Scheduler Relay は `grs-relay://` の URI に答えません。
>
> 英:
> - GRS Relay is now named GoodRelax Scheduler Relay. GRS CLI is now named GoodRelax Scheduler Command Line Interface.
> - If you use the earlier extension named “GRS Relay”, first uninstall “GRS Relay” in Settings › Extensions of Claude Desktop. Then install `gr-scheduler-relay.mcpb`, and choose the save folder and the confirmation before an overwrite again.
> - The download files are now named `gr-scheduler-relay.mcpb`, `gr-scheduler-relay.mcpb.sha256` and `gr-scheduler-relay.mjs`. The URLs with the earlier names no longer open.
> - If you registered `grs-relay.mjs` in an AI app by hand, download `gr-scheduler-relay.mjs` and register the new file.
> - The schema URIs now begin with `gr-scheduler-relay://`. GoodRelax Scheduler Relay does not answer a `grs-relay://` URI.
