# CR-959 —— GoodRelax Scheduler Relay は、人が許したフォルダに保存する

> 状態　設計者は仕様と場面を書いた。コードと試験は別の PR が直す。BGQA150 の 3 つの答えと BGQA153 の 3 つの答えを当てた（問 3 は、Claude Desktop の設定の道筋だけをオーナーが直した）。
>
> 根拠　BGQA142 の問 8-2 の答え「a」（Claude Code を開いたフォルダには聞かずに保存し、ほかのフォルダに保存する前に、Claude Code の画面で 1 回だけ聞く。問いを出せないアプリでは、設定の保存先のフォルダの中だけに保存する）。CR-954 の決定 32 が、別の PR に分けた残りである。
>
> 土台　develop `48d14c538`（束 16 の後。CR-952 の名で書いた）。
>
> 残る問い　0（7 節）。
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
- 決定 3: 「いつもよい」は、答えたフォルダの下のフォルダにも効く。設定の保存先のフォルダと Claude Code に足したフォルダが、どちらも下のフォルダを含むので、そろえた（BGQA150 の問 1 の「a」）。ドライブの根とホームのフォルダでも同じに効くことは、BGQA150 の票には書いていない。README で告げる（`IMPS-2289`）。
- 決定 4: 「今回だけ」は 1 回の保存だけに効く。「いいえ」は覚えず、AI には、人に頼まれない限り繰り返さないように告げる（`IMPS-2283`・`IMPS-2288`）。「いいえ」を覚えると、人が考えを変えたときに取り消す所がもう 1 つ要る。
- 決定 5: 人が許さなかったときと、AI のアプリが人に聞けないときは、同じ理由 `saveFolderNotAllowed` で断り、`message` で分ける。`badFileName` を使うと、AI は名の誤りと読んで名を直し続ける。
- 決定 6: 開いたフォルダは、許しを調べるたびに客に聞き直す（`IMPS-2280`）。覚えた答えを使うと、人が足したフォルダを外した後も書ける。
- 決定 7: ネットワークのフォルダ（`\\` か、Windows で `\\` と同じに読む `//` で始まるパス）にも、人が許せば保存する。許しがあると分かるまでは触れない（`IMPS-2281`）。触れるだけで、OS が相手のコンピューターに認証の情報を送ることがある。
- 決定 8: 問いの言語は OS の言語で決める（`IMPS-2282`）。取次は、AI のアプリの表示の言語を知らない。
- 決定 9: 同じ名のファイルが既にあるときは、保存の許しを人に聞く前に `fileExists` で断る（`IMPS-2279`、`SCN-504`）。先に聞くと、「今回だけ」と答えた人は、上書きの問いを挟んで 3 回答えることになる。ネットワークのフォルダでは、許しの前に触れられないので、先に聞く。
- 決定 10: MCP の 2026-07-28 の版の問いの出し方（`input_required`）は足さない。持ち主の PC で、Claude Code は今の出し方の問いを見せ、Claude Desktop はどちらの出し方でも見せなかった。
- 決定 11: 問いの能力を名乗らない客では、許しの無いフォルダを、ファイルがあるかを見る前に断る（`IMPS-2279`、`SCN-640`）。先に `fileExists` で断ると、人は「置き換えてよい」と答えた後に、保存先の外だと断られる。
- 決定 12: 名が `.` で始まるファイルと、許しのあるフォルダの下の、`.` で始まる名のフォルダには書かない（`IMPS-2281`、`SCN-502`）。リンクをたどった先のパスで調べる。保存先のフォルダの相対の名にも当てる —— 全部のパスだけに当てると、AI は相対の名で同じファイルを置き換えられる。人が `.claude/worktrees/` の下で Claude Code を開いたときは、開いたフォルダに保存できる。`.claude/settings.json` を置き換えると、人が書いた禁止の決まりが消える。`package.json` のような名は守れないので、残る危険として `design-mcp-relay.md` の 7 に書いた。
- 決定 13: `roots/list` を待つ 10 秒は、設定の表に移さず `IMPS-2280` が持つ。人が変える値ではなく、使う所は 1 つである。
- 決定 14: 保存先のフォルダを選び直す手順を、拡張機能の時とプラグインの時で分ける（`IMPS-2286`、`SCN-642`）。2026-12-31 のオーナーの注意「あ、今のか拡張機能の方の話ね。 プラグインの方じゃないから注意しろ。」による。取次は、プログラムの 1 つ上のフォルダの宣言のファイルで入れ方を見分ける。取次のプログラムはどちらでも同じバイト列で（`IMPS-2271`）、AI のアプリの名では分けない（決定 2）からである。どちらのファイルも無ければ、手順を告げない。
- 決定 15: 許したフォルダの一覧の行のフォルダが後でリンクに替わったら、行を許しに数えず、人に聞き直す（`IMPS-2281`、`SCN-643`）。人が許したのは、問いに出たフォルダだけである。人がリンクのパスを手で書いた行でも聞く。設定の保存先のフォルダと人が開いたフォルダは、人がリンクで選ぶことがあるので、今までどおりリンクをたどって比べる。
- 決定 16: 目に見えない字の U+200B・U+2060・U+FEFF を、断る字に足す（`IMPS-2281`、`SCN-502`）。問いの文で別のフォルダに見えるからである。U+200C・U+200D は、ペルシア語や絵文字の名が正しく使うので、断らない。断る字は `IMPS-2255` と同じなので、GoodRelax Scheduler Command Line Interface も同じ字を断る。
- 決定 17: 先をたどれないリンクの下と、Windows でドライブの名を持たないパス（`IMPS-2281`、`SCN-502`）。前者は、ファイルができる本当の所を問いに書けないので断る。設定の保存先のフォルダのリンクが切れているときだけは、名が正しいので `saveFolderUnavailable` で断る（`SCN-644`）。後者は、取次を起動したフォルダのドライブと決め、許しを調べる所と書く所を同じにする。前のコードは、前者で問いにリンクのパスを出し、後者で 2 つの所が違うことがあった（PR 345 の確かめの V-6・V-10）。

---

## 1. 対応（仕様の文）

| 所 | 変えたこと |
| --- | --- |
| `spec-ch4-15.md` の `FR-401`・表 T-773 | 人が許したフォルダに保存する決まりを足した（`IMPS-2279`〜`IMPS-2289`） |
| `spec-ch4-15.md` の `AG-12` の ⑨ | 全部のパスを受けること、`AM-34` と `.tsv` を足した。Windows のほかの OS で、ドライブの名か `\` で始まる名を断る |
| `spec-ch4-15.md` の `IMPS-2255` | コードが今も断る名（空の部分、点か空白で終わる部分、`<` などの文字）を文に足した。Windows のほかの OS で断る名を、「`\\` で始まる名」から「`\` で始まる名」に替えた |
| `_assets/design-mcp-relay.md` の 3.1・5・6・7 | 客への 2 つの求め、断りの理由、取次が書く所と読む所、残る危険を書いた |
| `spec-ch5-01.md` | `CP-41`・`UF-187` に `FR-401` を足し、要求の数を 190 に直した |
| `_source/agent-api-members.json` と原稿のスキーマ | 理由 `saveFolderNotAllowed`、断りの文 2 つと、保存先のフォルダを選び直す手順 2 つ（拡張機能・プラグイン）、人に見せる問いの文（`relayQuestionTexts`）、案内とエクスポートの道具と `fileName` の説明 |
| `_source/glossary.json`・`_source/published-entries.json` | `saveFolderNotAllowed` を足し、`fileName`・`saveFolderPath`・エクスポートの道具の説明を合わせた |
| `_source/glossary.json` の `unsavedEditsExist`・`openedFileUnreadable`、`_source/agent-api-members.json` の `AV-4` の `openedFileUnreadable` | 意味の文を直した（BGQA152 の問 4 の「a」）。用語集の文は票の案の字のまま |
| `08-10-test.md` | `UC-012` に `SCN-497`〜`SCN-504`・`SCN-640`〜`SCN-644` を足した。`SCN-440` に例を 2 つ足した |
| 生成物 | `npm run gen` の各段。`src/` の `agent-api-members.ts` と `mcp-tool-descriptions.json` の写しも含む |

### 1.1 数の見込みと実測

| 数 | 見込み | 実測（`check.sh` の前と後） |
| --- | --- | --- |
| 要求（uid） | +1 | 252 → 253 |
| 表 | +1 | 428 → 429（検査 62 の数え方では 426 → 427） |
| 表の行（`IMPS-`） | +11 | 登録簿の歩いた行 6118 → 6129 |
| 図 | 0 | 33 → 33 |
| 場面 | +13 | `SCN-497`〜`SCN-504`・`SCN-640`〜`SCN-644` |

### 1.2 新しい ID

`FR-401`・表 T-773・`IMPS-2279`〜`IMPS-2289`・`SCN-497`〜`SCN-504`・`SCN-640`〜`SCN-644`。CR-954 の決定 32 が `SCN-640`〜`SCN-644` のほかを空けておいた。`SCN-640`〜`SCN-659` は BOSS-Coordinator がこの席に割り当てた。2026-12-31 に、develop `83b2a020e` と、番号 306 から後の開いている PR の枝 15 本を `git grep` で調べ、CR-954 の文のほかに 0 件だった。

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
- Claude Desktop の拡張機能の設定の説明（BGQA153 の問 2 の「a」）と、ダウンロードページ。どちらも「保存先のフォルダの中だけ」と言い、Claude Desktop の動きに合う。
- ⚠️ 見張る事: Claude Desktop が後で問いの能力を名乗ると、取次は、直さなくても、許されたフォルダに保存し始める。そのとき、設定の説明とダウンロードページを直す。

---

## 4. 名の合否（NDD）

| 名 | 種類 | NEIM | OKPN | OMPV | 用語集 | 決めた人 | 判定 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `saveFolderNotAllowed` | 断りの理由 | 合 —— 保存先のフォルダを人が許していない | 合 | 合 —— `saveFolderUnavailable`（使えない）・`badFileName`（名の誤り）と別 | 本 CR で足した | BGQA153 の問 3（オーナーは道筋だけを直した） | 合 |
| `.gr-scheduler/allowed-save-folders.txt` | ファイルの名 | 合 —— 保存を許したフォルダの一覧 | 合 —— 1 行に 1 つのフォルダ | 合 | 載せない | BGQA150 の問 2 の「a」 | 合 |

---

## 5. コードの席への引き継ぎ

| 所 | すること |
| --- | --- |
| `src/framework/mcp-relay-server/`（`saveNameProblemOf`・`saveTargetOf`・`saveResultOf`）・`src/adapter/mcp-tool-translator/` | フォルダの許しを調べ、客に `roots/list` と `elicitation/create` を送り、許したフォルダの一覧を読み書きする（`FR-401`） |
| 同上 | 客が `elicitation` を名乗らないとき、`roots/list` を送らず、許したフォルダの一覧も読まず、設定の保存先のフォルダだけを許す（`IMPS-2280`、`SCN-640`）。コードの控えは、前の案のとおり `roots` を数える |
| `src/framework/mcp-relay-server/` | 問いを見せられない客への断りに、入れ方に合う手順だけを足す。入れ方は、プログラムの 1 つ上のフォルダの `.claude-plugin/plugin.json` か `manifest.json` で見分ける（`IMPS-2286`、`SCN-642`） |
| `docs/download/index.html` | 拡張機能の設定の道筋「Settings › Extensions」「設定 › 拡張機能」を、今の Claude Desktop の「Settings › Desktop app › Extensions › Manage」「設定 › デスクトップアプリ › 拡張機能 › 管理」に直す。プラグインの段には書かない |
| `tools/generate_mcp_tool_descriptions.py` | `RELAY_REFUSALS` に `saveFolderNotAllowed`・`saveFolderQuestionNotShown`・`saveFolderChangeStepsInExtension`・`saveFolderChangeStepsInPlugin` を足し、`relayQuestionTexts` を取次へ刷る |
| `tools/build_relay_plugin.mjs` | プラグインの設定「Save folder」の説明だけを新しい文にする。今はバンドルの説明を写すので、2 つを分ける。バンドル（`tools/build_relay_bundle.mjs`）の文は変えない |
| `tools/relay-plugin/README.md`・`README-ja.md` | `IMPS-2289` の段。文は BGQA150 の問 3 の「a」を CR-952 の名に替えた物。「保存する場所」の段だけは、オーナーの答えの後に事実を足したので、この節の終わりの文を使う |
| `tests/contract/cr-765`・`cr-796-s7` | `AV-4` の理由と、`AG-12` の ⑨ の文を直す |
| `tests/unit/gr-scheduler-cli/` | `SCN-440` に足した例（Linux と macOS で `\reports\out.json`、目に見えない字 U+200B を持つ名）の試験を足す |
| `spec-ch5-01.md` の `UF-323` | 案は project files の `b-cr954-spec/uf-323-save-folder-permission.patch`。コードのファイルができる PR で足す |

README の「保存する場所」の段（足した事: Claude Code に足したフォルダの 3 つの足し方、ドライブの根への「いつもよい」、問いを見せられない AI のアプリ）:

> - **保存する場所:** GoodRelax Scheduler Relay は、保存先のフォルダ、Claude Code を開いたフォルダ、Claude Code に足したフォルダ（`/add-dir`・`--add-dir`・Claude Code の設定の `additionalDirectories`）と、それぞれの中のフォルダに、聞かずに保存します。ほかのフォルダに保存する前に、GoodRelax Scheduler Relay は、保存してよいかを Claude Code の画面であなたに尋ねます。「いつもよい」を選んだフォルダは、ホームのフォルダの `.gr-scheduler/allowed-save-folders.txt` に残ります。許可を取り消すには、フォルダの行を消してください。ホームのフォルダで Claude Code を開くか、ホームのフォルダかドライブの一番上に「いつもよい」を選ぶと、GoodRelax Scheduler Relay は、中のどのフォルダにも、聞かずに保存します。問いを画面に出せない AI のアプリでは、GoodRelax Scheduler Relay は、保存先のフォルダの中にだけ保存します。

> - **Where GoodRelax Scheduler Relay saves:** GoodRelax Scheduler Relay saves without asking in the save folder, in the folder where you opened Claude Code, in the folders you added to Claude Code (with `/add-dir`, `--add-dir`, or `additionalDirectories` in the Claude Code settings), and in all subfolders. Before GoodRelax Scheduler Relay saves in any other folder, GoodRelax Scheduler Relay asks you on the Claude Code screen. GoodRelax Scheduler Relay keeps the folders for which you choose Always in `.gr-scheduler/allowed-save-folders.txt` in your home folder. To take back a permission, delete the line of the folder. If you open Claude Code in your home folder, or choose Always for your home folder or for the top of a drive, GoodRelax Scheduler Relay saves without asking in every folder inside. In an AI app that cannot show the question, GoodRelax Scheduler Relay saves only inside the save folder.

---

## 6. この PR で残る赤と、消す席

- 検査 85 —— `src/` の生成した写しが変わった（コミットの後に赤くなる）。版の bump は統合役が行う。
- 検査 97 —— `leaf-unbuilt` が 3 から 4（`FR-401`）、`below-unbuilt` が 387 から 398（`IMPS-2279`〜`IMPS-2289`）。コードの PR が `// Spec:` の行を持つと消える。
- 検査 58 —— クラウドに `msedge` が無い。develop だけの木でも赤である。
- `npm run typecheck` の 1 件（`cr-765` の `AV-4` の型が `saveFolderNotAllowed` を持たない）。コードの PR が直す。
- `npx vitest run tests/contract tests/unit/gr-scheduler-cli tests/unit/mcp` の 4 件 —— `cr-765` の `AV-4`、`cr-796-s7` の ⑨ の文 2 つ、`cr-822` の呼び方の指紋。コードの PR が直す。`Agent API` の版は、規則 10 の 1 節のとおり変更要求ごとには上げないので、`4.2.0` のまま指紋だけを取り直す。

---

## 7. 残る問いと、残る仕事

オーナーの答えを待つ問いは無い。BGQA150 の 3 つと BGQA153 の 3 つは、2026-12-31 に決まった。

1. ✅ 人が Claude Code に足した Temp のフォルダにも、聞かずに保存する（BGQA153 の問 1「a」） —— `IMPS-2280` の ②
2. ✅ Claude Desktop の設定の説明は、今の文のまま残す（BGQA153 の問 2「a」） —— `tools/build_relay_bundle.mjs`
3. ✅ 断りの理由の名は `saveFolderNotAllowed`。Claude Desktop の手順は、オーナーが直した道筋「設定 > デスクトップアプリ > 拡張機能 > 管理」で書く（BGQA153 の問 3） —— `relayRefusalTexts` の `saveFolderChangeStepsInExtension`。拡張機能として入れた時だけの手順である

手順の根拠（2026-12-31 に公式の説明を読んだ）:

| 入れ方 | 公式の説明で確かめた事 | 確かめられなかった事 |
| --- | --- | --- |
| Claude Desktop の拡張機能 | 「Settings > Desktop app」と、「Extensions」の隣の「Manage」（support.claude.com の 10949351） | 「Configure」「Browse」「Save」の 3 つの名。BGQA153 の票の案の字のまま |
| Claude Code のプラグイン | `/plugin configure <plugin>@<marketplace>` が設定の窓を開く（code.claude.com の plugins/components と plugins/cli-reference）。保存した値は Claude Code の再起動で効く（同じページの `claude plugin configure`） | 窓の中のボタンの名。文には書かない |
| デスクトップアプリの Code タブのプラグイン | 端末と同じ設定のファイルを読む（plugins/install）。窓を開く命令は Code タブでは動きが違い、端末で打つよう勧めている（desktop） | Code タブの中で設定を変える画面 |
| Cowork のプラグイン | Cowork は設定の値を人に聞かない（claude.com の plugins/platform-support） | 保存先のフォルダを変える方法。文には書かない |

- 確かめの残り: Cowork と、デスクトップアプリの Code タブで、客が `elicitation` を名乗るか。Cowork では、プラグインの取次が動くか、保存先のフォルダがどこになるか、断りに付く Claude Code の手順が Cowork の人の役に立つかも見る。
- β の後の仕事: BGQA142 の問 8-2 の「a」は、Claude Desktop で問いの画面が出ないとき、GRS のページで聞く案（同じ票の b）を β の後に足すと決めた。別の変更要求で行う。

---

## 8. 統合役に書いてほしい台帳の文

- `rulings.md` —— BGQA142 の問 8-2「a」の着地の欄を、`FR-401`・`AG-12` の ⑨（CR-959）に直す。`JDG-2761`（「書き込みを許すのは、GRS Relay の設定 で決めたところだけにしよう」）を、問 8-2 の「a」が改める —— 設定の保存先のフォルダに、人が開いたフォルダと人が許したフォルダを足す。`JDG-2762`（既定の保存先）は変わらない。
- `changelog.md` —— 「⭐ **GoodRelax Scheduler Relay は、人が許したフォルダに保存する（`CR-959`、BGQA142 の問 8-2）** —— `FR-401`、表 T-773、場面 `SCN-497`〜`SCN-504`・`SCN-640`〜`SCN-644`。問いを見せられない AI のアプリでは、設定の保存先のフォルダの中だけに保存する。GoodRelax Scheduler Command Line Interface は、Mac と Linux で `\` 1 つで始まる名を断る（`IMPS-2255`）」。
- `rulings.md` に足す行 —— BGQA152 の問 4「a」。着地は用語集の `reasonUnsavedEditsExist`・`reasonOpenedFileUnreadable`（CR-959）。
- `rulings.md` に足す行 —— BGQA150 の問 1「a」（`relayQuestionTexts` の `saveFolderPermission`、`IMPS-2280`。説明の文は、狭い窓で切れたので、意味を変えずに短くした）、問 2「a」（`IMPS-2284`。オーナーの念のための問い 4 つには BGQA153 の票が答えた）、問 3「a」（`IMPS-2289`・`relayRefusalTexts`・README）。答えの写しは project files の `b-cr954-spec/goodrelax-qa-b150-answered.md`。
- 残る仕事の行 —— β の後に、GRS のページで保存の許しを聞く案を足す（BGQA142 の問 8-2 の「a」の後半）。
- `rulings.md` に足す行 —— BGQA153 の問 1「a」（`IMPS-2280` の ②）、問 2「a」（`tools/build_relay_bundle.mjs` の文を変えない）、問 3（名は `saveFolderNotAllowed`。道筋はオーナーが「設定 › デスクトップアプリ › 拡張機能 › 管理」に直した。拡張機能だけの手順で、プラグインの手順は別に持つ。`IMPS-2286`・`relayRefusalTexts`）。答えの写しは project files の `b-cr954-spec/goodrelax-qa-b153-answered.md`。
