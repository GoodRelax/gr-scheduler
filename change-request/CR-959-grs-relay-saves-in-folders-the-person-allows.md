# CR-959 —— GRS Relay は、人が許したフォルダに保存する

> 状態　設計者は仕様と場面を書いた。コードと試験は別の PR が直す。名と文の 4 つは、持ち主の答え（BGQA150）を待つ。
>
> 根拠　BGQA142 の問 8-2 の答え「a」（Claude Code を開いたフォルダには聞かずに保存し、ほかのフォルダに保存する前に、Claude Code の画面で 1 回だけ聞く。問いを出せないアプリでは、設定の保存先のフォルダの中だけに保存する）。CR-954 の決定 32 が、別の PR に分けた残りである。
>
> 土台　develop `83b2a020e`（束 15 の後）。
>
> 残る問い　4（7 節）。
>
> 一緒に直す文　BGQA152 の問 4 の答え「a」（2026-12-31）—— `reopenFile` の 4 つの名は変えず、`unsavedEditsExist` と `openedFileUnreadable` の意味の文を直す。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `CH-8`・`GL-010`（AI との連携）—— 利用者は、スケジュールを仕事ごとのフォルダに置く。今の取次は設定の 1 つのフォルダにしか保存しないので、AI が書いたファイルを人が毎回移す。

### ② レビュー観点のどの条項を当て、何が出たか

- R1b（EARS・食い違い）—— 前の案の `IMPS-2280` は、`roots` を名乗る客のフォルダを、問いを見せられるかによらず許しに数えた。Claude Desktop は `roots` を名乗り、問いを見せられないので、BGQA142 の問 8-2 の「問いを出せないアプリ」の決まりと食い違う。`IMPS-2280` を、客の能力で 2 つに分けた。
- R1a（要求の完全さ）—— `IMPS-2255` は、Mac と Linux で `\` 1 つで始まる名をどう扱うかを言わなかった。コードは今も断るので、文をコードに合わせた。
- NDD（NEIM・OKPN・OMPV）—— 4 節の表。
- 外に出る文の指示代名詞（規則 07）—— 日本語の説明の「このフォルダ」は、問いの画面に出ているフォルダを名詞つきで指すので、BGQA39 の問 5 の例外に当たる。英語は "this" を使わず "the folder" と書いた。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

- 決定 1: 問いの能力（`elicitation`）を名乗らない客では、`roots/list` のフォルダも、許したフォルダの一覧も、許しに数えない（`IMPS-2280`、`SCN-640`）。Claude Code で「いつもよい」と答えたフォルダにも、Claude Desktop からは保存しない。「設定の保存先のフォルダの中だけ」を文字どおりに守ると、ダウンロードページの今の文が正しいまま残る。
- 決定 2: 動きを AI のアプリの名で分けず、客が名乗る能力で分ける。AI のアプリが後から問いの能力を持っても、取次を直さずに済む。
- 決定 3: 「いつもよい」は、答えたフォルダの下のフォルダにも効く。設定の保存先のフォルダと Claude Code に足したフォルダが、どちらも下のフォルダを含むので、そろえた（BGQA150 の問 1 で問う）。
- 決定 4: 「今回だけ」は 1 回の保存だけに効く。「いいえ」は覚えず、AI には、人に頼まれない限り繰り返さないように告げる（`IMPS-2283`・`IMPS-2288`）。「いいえ」を覚えると、人が考えを変えたときに取り消す所がもう 1 つ要る。
- 決定 5: 人が許さなかったときと、AI のアプリが人に聞けないときは、同じ理由 `saveFolderNotAllowed` で断り、`message` で分ける。`badFileName` を使うと、AI は名の誤りと読んで名を直し続ける。
- 決定 6: 開いたフォルダは、許しを調べるたびに客に聞き直す（`IMPS-2280`）。覚えた答えを使うと、人が足したフォルダを外した後も書ける。
- 決定 7: ネットワークのフォルダ（`\\` か、Windows で `\\` と同じに読む `//` で始まるパス）にも、人が許せば保存する。許しがあると分かるまでは触れない（`IMPS-2281`）。触れるだけで、OS が相手のコンピューターに認証の情報を送ることがある。
- 決定 8: 問いの言語は OS の言語で決める（`IMPS-2282`）。取次は、AI のアプリの表示の言語を知らない。
- 決定 9: 同じ名のファイルが既にあるときは、保存の許しを人に聞く前に `fileExists` で断る（`IMPS-2279`、`SCN-504`）。先に聞くと、「今回だけ」と答えた人は、上書きの問いを挟んで 3 回答えることになる。ネットワークのフォルダでは、許しの前に触れられないので、先に聞く。
- 決定 10: MCP の 2026-07-28 の版の問いの出し方（`input_required`）は足さない。持ち主の PC で、Claude Code は今の出し方の問いを見せ、Claude Desktop はどちらの出し方でも見せなかった。

---

## 1. 対応（仕様の文）

| 所 | 変えたこと |
| --- | --- |
| `spec-ch4-15.md` の `FR-401`・表 T-773 | 人が許したフォルダに保存する決まりを足した（`IMPS-2279`〜`IMPS-2289`） |
| `spec-ch4-15.md` の `AG-12` の ⑨ | 全部のパスを受けること、`AM-34` と `.tsv` を足した。Windows のほかの OS で、ドライブの名か `\` で始まる名を断る |
| `spec-ch4-15.md` の `IMPS-2255` | Windows のほかの OS で断る名を、「`\\` で始まる名」から「`\` で始まる名」に替えた |
| `_assets/design-mcp-relay.md` の 3.1・5・6・7 | 客への 2 つの求め、断りの理由、取次が書く所と読む所、残る危険を書いた |
| `spec-ch5-01.md` | `CP-41`・`UF-187` に `FR-401` を足し、要求の数を 190 に直した |
| `_source/agent-api-members.json` と原稿のスキーマ | 理由 `saveFolderNotAllowed`、断りの文 2 つ、人に見せる問いの文（`relayQuestionTexts`）、案内とエクスポートの道具と `fileName` の説明 |
| `_source/glossary.json`・`_source/published-entries.json` | `saveFolderNotAllowed` を足し、`fileName`・`saveFolderPath`・エクスポートの道具の説明を合わせた |
| `_source/glossary.json` の `unsavedEditsExist`・`openedFileUnreadable`、`_source/agent-api-members.json` の `AV-4` の `openedFileUnreadable` | 意味の文を直した（BGQA152 の問 4 の「a」）。用語集の文は票の案の字のまま |
| `08-10-test.md` | `UC-012` に `SCN-497`〜`SCN-504`・`SCN-640` を足した。`SCN-440` に例を 1 つ足した |
| 生成物 | `npm run gen` の各段。`src/` の `agent-api-members.ts` と `mcp-tool-descriptions.json` の写しも含む |

### 1.1 数の見込みと実測

| 数 | 見込み | 実測（`check.sh` の前と後） |
| --- | --- | --- |
| 要求（uid） | +1 | 252 → 253 |
| 表 | +1 | 428 → 429（検査 62 の数え方では 426 → 427） |
| 表の行（`IMPS-`） | +11 | 登録簿の歩いた行 6116 → 6127 |
| 図 | 0 | 33 → 33 |
| 場面 | +9 | `SCN-497`〜`SCN-504`・`SCN-640` |

### 1.2 新しい ID

`FR-401`・表 T-773・`IMPS-2279`〜`IMPS-2289`・`SCN-497`〜`SCN-504`・`SCN-640`。CR-954 の決定 32 が `SCN-640` のほかを空けておいた。2026-12-31 に、develop `83b2a020e` と、番号 306 から後の開いている PR の枝 15 本を `git grep` で調べ、CR-954 の文のほかに 0 件だった。

### 1.3 影響の測り方

`impact.py AG-12` は、指している要求 9 件・参照 156 か所を出した。`induced.py FR-401 FR-398 FR-150 FR-064 UC-012` は、閉路を 1 つ（`FR-064`・`FR-150`・`FR-401`・`UC-012`）出したので、4 つを 1 度に書いた。

---

## 2. 持ち主の PC での確かめ（2026-12-31）

| 客 | 名乗った能力 | 見えた事 |
| --- | --- | --- |
| Claude Code 2.1.322 | `roots`・`elicitation` | 問いの画面が出た。3 つの答えは、どれも選んだとおりに効いた。窓が狭いと、答えの欄の説明が途中で切れた |
| Claude Desktop | `roots`（と `io.modelcontextprotocol/ui`） | 問いの画面が出なかった。取次は `saveFolderNotAllowed` で断り、ファイルを作らなかった |

- Claude Code は、`roots/list` に、開いたフォルダのほかに Windows の Temp も答えた。持ち主の `settings.json` の `additionalDirectories` に Temp が 1 つある（PC の席が見て、BOSS-Coordinator が 2026-12-31 に伝えた）。いつ書かれたかは分からない。
- クラウドの Claude Code 2.1.358 では、足したフォルダが無いとき、答えは開いたフォルダだけだった。`additionalDirectories` か `--add-dir` で足すと、足したフォルダが答えに加わった。

---

## 3. 変えない範囲

- `GRS JSON` の形式と版、`Agent API` の版、画面の言葉。
- 取次の道具の集まりと、設定の 2 つの項目。
- Claude Desktop の拡張機能の設定の説明と、ダウンロードページ。どちらも「保存先のフォルダの中だけ」と言い、Claude Desktop の動きに合う。

---

## 4. 名の合否（NDD）

| 名 | 種類 | NEIM | OKPN | OMPV | 用語集 | 決めた人 | 判定 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `saveFolderNotAllowed` | 断りの理由 | 合 —— 保存先のフォルダを人が許していない | 合 | 合 —— `saveFolderUnavailable`（使えない）・`badFileName`（名の誤り）と別 | 本 CR で足した | 答え待ち（7 節の 3） | 案 |
| `.gr-scheduler/allowed-save-folders.txt` | ファイルの名 | 合 —— 保存を許したフォルダの一覧 | 合 —— 1 行に 1 つのフォルダ | 合 | 載せない | 答え待ち（7 節の 2） | 案 |

---

## 5. コードの席への引き継ぎ

| 所 | すること |
| --- | --- |
| `src/framework/mcp-relay-server/`（`saveNameProblemOf`・`saveTargetOf`・`saveResultOf`）・`src/adapter/mcp-tool-translator/` | フォルダの許しを調べ、客に `roots/list` と `elicitation/create` を送り、許したフォルダの一覧を読み書きする（`FR-401`） |
| 同上 | 客が `elicitation` を名乗らないとき、`roots/list` を送らず、許したフォルダの一覧も読まず、設定の保存先のフォルダだけを許す（`IMPS-2280`、`SCN-640`）。コードの控えは、前の案のとおり `roots` を数える |
| `tools/generate_mcp_tool_descriptions.py` | `RELAY_REFUSALS` に `saveFolderNotAllowed`・`saveFolderQuestionNotShown` を足し、`relayQuestionTexts` を取次へ刷る |
| `tools/build_relay_plugin.mjs` | プラグインの設定「Save folder」の説明だけを新しい文にする。今はバンドルの説明を写すので、2 つを分ける。バンドル（`tools/build_relay_bundle.mjs`）の文は変えない |
| `tools/relay-plugin/README.md`・`README-ja.md` | `IMPS-2289` の段。文は BGQA150 の問 3 |
| `tests/contract/cr-765`・`cr-796-s7` | `AV-4` の理由と、`AG-12` の ⑨ の文を直す |
| `tests/unit/grs-cli/` | `SCN-440` に足した例（Linux と macOS で `\reports\out.json`）の試験を足す |
| `spec-ch5-01.md` の `UF-323` | 案は project files の `b-cr954-spec/uf-323-save-folder-permission.patch`。コードのファイルができる PR で足す |

---

## 6. この PR で残る赤と、消す席

- 検査 85 —— `src/` の生成した写しが変わった。版の bump（`grsApp`・`grsRelay`・`serverSyncDemo`）は統合役が行う。
- 検査 97 —— `leaf-unbuilt` が 3 から 4（`FR-401`）、`below-unbuilt` が 387 から 398（`IMPS-2279`〜`IMPS-2289`）。コードの PR が `// Spec:` の行を持つと消える。
- 検査 58 —— クラウドに `msedge` が無い。develop だけの木でも赤である。
- `npm run typecheck` の 1 件（`cr-765` の `AV-4` の型が `saveFolderNotAllowed` を持たない）。コードの PR が直す。
- `npx vitest run tests/contract tests/unit/grs-cli tests/unit/mcp` の 4 件 —— `cr-765` の `AV-4`、`cr-796-s7` の ⑨ の文 2 つ、`cr-822` の呼び方の指紋。コードの PR が直す。`Agent API` の版は、規則 10 の 1 節のとおり変更要求ごとには上げないので、`4.2.0` のまま指紋だけを取り直す。

---

## 7. 残る問い（BGQA150）

1. ❓ 問いの英語の文、答えの欄の見出しと説明、「いつもよい」が下のフォルダに効くか —— `relayQuestionTexts` の `saveFolderPermission` と、`IMPS-2280` の「① 〜 ③ の下のフォルダ」
2. ❓ 許したフォルダの一覧の名・場所・形 —— `IMPS-2284` と `relayQuestionTexts` の `allowedFoldersFileHeader`
3. ❓ README・プラグインの設定の説明・断りの理由の名と文 —— `IMPS-2289` と、`relayRefusalTexts` の `saveFolderNotAllowed`・`saveFolderQuestionNotShown`
4. ❓ 人が Claude Code に足した Temp のフォルダにも、聞かずに保存するか —— `IMPS-2280` の ②

仕様は、4 つとも推奨の a で書いてある。

---

## 8. 統合役に書いてほしい台帳の文

- `rulings.md` —— BGQA142 の問 8-2「a」の着地の欄を、`FR-401`・`AG-12` の ⑨（CR-959）に直す。`JDG-2761`（「書き込みを許すのは、GRS Relay の設定 で決めたところだけにしよう」）を、問 8-2 の「a」が改める —— 設定の保存先のフォルダに、人が開いたフォルダと人が許したフォルダを足す。`JDG-2762`（既定の保存先）は変わらない。
- `changelog.md` —— 「⭐ **GRS Relay は、人が許したフォルダに保存する（`CR-959`、BGQA142 の問 8-2）** —— `FR-401`、表 T-773、場面 `SCN-497`〜`SCN-504`・`SCN-640`。問いを見せられない AI のアプリでは、設定の保存先のフォルダの中だけに保存する。GRS CLI は、Mac と Linux で `\` 1 つで始まる名を断る（`IMPS-2255`）」。
- `rulings.md` に足す行 —— BGQA152 の問 4「a」。着地は用語集の `reasonUnsavedEditsExist`・`reasonOpenedFileUnreadable`（CR-959）。
- BGQA150 の答えの行は、答えが来た後に書く。
