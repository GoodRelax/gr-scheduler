# CR-907 —— `grs-relay.mcpb` を「MCP バンドル」、まとめて当てる命令を「バッチ」（英語 batch）と呼び、「束」の 1 語 2 物をなくす

> 状態: ⭐ 仕様・原稿・README-ja・ダウンロード頁の文と、仕様の文を写した試験の文字列と、生成物を直す（波 1 つ）。動き・行・表・要求の数は変えない。
> 起こり: オーナー 2026-12-20「束 は バンドルと訳すよう、 Claudeに提案しよう。」。GQA BGQA77（`docs/development-records/owner-qa/goodrelax-qa-b77-bundle-words.md`、4 回で閉じた）。オーナーの指示「リリースの遅れや、修正箇所でネガポジを決めるな。正しい命名を優先しろ。」（3 回目は名の正しさだけで比べた）。
> 当てる裁定: BGQA77 の問 1・問 2・問 3 の「a」（2026-12-20 JST。JDG の番号は Integrator が台帳へ写すときに付ける。案は共有フォルダ `bxx-bundle-words/ledger-proposals-b77.md`）。
> 新しい ID: 本 CR は番号を占めない（行・表・要求を足さない）。CR の番号は 2026-12-20 に develop `098ccdd3` とリモートの枝のすべてで測った最大 `CR-906` の次。
> 測った命令: `for r in $(git branch -r | grep -v HEAD); do git ls-tree --name-only $r change-request/; done | grep -oE 'CR-9[0-9]{2}' | sort -u | tail -1`

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`CH-8`（取次を通して、AI エージェントへ開く）。用語集と仕様は、`grs-relay.mcpb`（英語 MCP bundle）と、まとめて当てる命令（英語 batch）の 2 物を、同じ 1 語「束」で呼んでいた。英語でも `applyFixProposals` の説明だけが後者を bundle と呼び、前者と重なっていた。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **NDD** の **Naming**（NEIM・**OKPN**・**OMPV**）と、規則 07 の文の決まり。

- 出たこと（OKPN）: 「束」は `grs-relay.mcpb`（29 か所）とまとめて当てる命令（99 か所）を指す 1 つの語だった。⇒ 前者を「MCP バンドル」、後者を「バッチ」にする（問 1・問 3）。
- 出たこと（OKPN）: 英語の bundle は、MCP bundle と、`applyFixProposals` の説明の命令の一群の 2 物を指していた。⇒ 後者を batch にし、他の説明（batch）と揃える（問 2）。
- 出たこと（OKPN）: `grs-relay.mcpb` の日本語の呼び名は 3 つあった ——「束」・ダウンロード頁の「パッケージ」・Claude Desktop の画面の「拡張機能」。⇒ 「パッケージ」も「バンドル」に揃え、「設定 › 拡張機能」は画面を指す所だけに残す。
- 出たこと（OMPV）: 変える原稿の要素は、どれも文の値（説明・注・定義・場面の文）であり、キー・型・値の形は 1 つも変えない。⇒ どの要素も、1 つの値が 1 つの意味を持つまま。値の中の 1 語が指す物が 1 つに定まり、OMPV はむしろ強まる。
- 出たこと（OKPN、データの要素）: 用語集の行の `key`（`grsRelayBundle`・`applyFixProposals` ほか）、`agent-api-members.json` のメンバーの名、`document-commands.json` の欄の名は変えない。⇒ 外に出るキーの名は 1 つも変わらない。
- 出たこと（NEIM・外の正本）: 形式の正式な名は MCP Bundle（Model Context Protocol の計画が持つ）。「束」は辞書で bundle に当たる語なので、batch と対にならない。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **初めに出る所と `.mcpb` の形式を言う所は「MCP バンドル」、文脈で `grs-relay.mcpb` と分かる所は「バンドル」と書く。**
2. ⭐ **用語集の `grsRelayBundle` の英語にも「Claude Desktop shows it as an extension.」を足す。** 日本語と英語の定義の対を保つため。
3. ⭐ **「手の束」（`spec-ch5-01.md` の `FrameLoopHands`、5 か所）は直さない。** コードの内側の設計の語で、外に出ない。1 語 1 物の対象（外に出る名）に入らない。
4. ⭐ **コードの内側の名（`fixBundle`・`delayFixBundleOf`・`document-commands.json` の欄 `bundle`）と、`src/` のコメントの bundle は直さない。** 外に出ない名であり、BGQA77 は外に出る訳を決めた。直すなら別の CR で、NDD の改名の手順に従う。
5. ⭐ **仕様の文を写した試験の文字列（19 か所）は、新しい仕様の文に合わせて直す。** 試験が確かめる中身は変えない。
6. ⭐ **台帳（rulings・defects など）と過去のリリースノートの「束」は直さない。** 記録だからである。
7. ⭐ **GRS JSON バージョンコンバーターの README と仕様（`tools/grs-json-converter/`）の「バッチのコマンド」は、本 CR では直さない。** コンバーターの外に出る呼び名を変えるかはオーナーに問う（β の後）。本 CR は GRS の仕様の中の 1 か所（`S-638` の注）だけを、ぶつからない書き方にした。

---

## 1. 対応

| # | 直すこと | 置き場 |
| --- | --- | --- |
| 1 | 物 1 の「束」を「MCP バンドル」・「バンドル」にする（20 か所） | `docs/spec/_assets/design-mcp-relay.md` |
| 2 | 物 1 の「束」を直す（表 T-206 の `S-350` の注 3 か所、`IMPS-1157` の注 1 か所、用語集の `grsRelay`・`grsRelayBundle`・`grsRelayScript`・`grsRelayBuiltAt` の 4 か所）。`grsRelayBundle` に注を足す | `_source/settings.json`・`spec-ch4-16.md`・`_source/glossary.json` |
| 3 | 「MCP の束（.mcpb）」を「MCP バンドル（.mcpb）」に、「パッケージに署名はありません」を「バンドルに署名はありません」にする | `README-ja.md`・`docs/download/index.html` |
| 4 | 物 2 の「束」を「バッチ」にする（99 か所） | `08-10-test.md`・`A-appendix.md`・`design-mcp-relay.md`・`spec-ch4-02/04/07/08/16/17.md`・`spec-ch5-01.md`・`_source/` の `agent-api-members`・`document-commands`・`glossary`・`icons`・`notice-reasons`・`published-entries`・`state-machines` |
| 5 | `applyFixProposals` の英語の説明の bundle 2 語を batch にする | `_source/agent-api-members.json`・`_source/glossary.json` → `src/adapter/mcp-tool-translator/mcp-tool-descriptions.json`（生成） |
| 6 | 生成物を作り直す（`npm run gen`） | `_assets/tbl-*.md`・`icon-roster.json`・`docs/review/public-entry-index.md`・`studies/82-anms-ndd-apply-plan/glossary-review/` の 2 つ |
| 7 | 仕様の文を写した試験の文字列を直す（バッチ 16・バンドル 3） | `tests/contract/` の 7 つ・`tests/system/` の 2 つ・`tests/unit/` の 1 つ |
| 8 | 場面の文が動いた行の指紋を、語と読み合わせてから記録し直す（語は場面を言ったままなので直さない） | 表 T-233 の `RS-10`（`tests/contract/t-233-reason-words-tell-the-row.contract.test.ts`）。表 T-037 の `NT-7`・表 T-109 の `IC-157` の検査 37 の基準線は、基準線を書く統合役に頼む（語は読み合わせ済み） |
| 9 | レビュー（PR 144）の指摘: 表 T-206 の `S-638` の注の「バッチのコマンド」（GRS JSON バージョンコンバーターの、PC で動かす変換のコマンド）が、本 CR の「バッチ」とぶつかる。⇒ 注を「PC で動かす変換のコマンド」に書き換える | `_source/settings.json` → `_assets/tbl-settings.md`（生成） |
| 10 | レビューの指摘: 用語集の `grsRelayBundle` の注を規則 07 の文の決まり（代名詞を使わず指す物の名を書く）に合わせる ——「Claude Desktop の日本語の画面は、grs-relay.mcpb を『拡張機能』と出す。」／「Claude Desktop shows grs-relay.mcpb as an extension.」 | `_source/glossary.json` |
| 11 | レビューの指摘: 利用者に見せる文の語の表に `UW-21`「MCP バンドル」／MCP bundle（避ける語: 束・パッケージ／package）を足す。道具の目録の `build_relay_bundle.mjs` の行の「束」を「MCP バンドル」・「バンドル」にする | `docs/development-rules/user-wording.json` → `user-wording.md`（生成）・`docs/development-rules/09-tools.md` |

## 2. 数の予測と実測

| 数 | 予測 | 実測 |
| --- | --- | --- |
| tables・rows・uids・figures（足す・消す） | 0 | 0 |
| 物 1 の「束」（直す前 → 後） | 29 → 0 | 29 → 0 |
| 物 2 の「束」（直す前 → 後） | 99 → 0 | 99 → 0 |

数え方: 共有フォルダ `bxx-bundle-words/count_bundle_words.py`（`python3 count_bundle_words.py docs/spec ':!docs/spec/_assets/tbl-*.md' src README-ja.md docs/download`）。近くの語で意味を分けるので、BGQA77 の 1 回目の 28・100 は、`design-mcp-relay.md` の 234 行（同じ行に「束ねた」がある物 1）と 1 か所の数え違いを含んでいた。直した後の数は、`束` のうち「束ねる」「約束」「束縛」「手の束」を除くと 0 である。

## 3. 影響（規則 02 の 2）

文だけを直し、要求・表・行・辺は 1 つも動かない。参照の ID を変えないので、`impact.py S-350`・`impact.py FR-150`・`impact.py FR-155` の指し先と指し元は直す前と後で同じである。画面の言葉（`display-words.json`）は変わらない。AI 向けの説明（`mcp-tool-descriptions.json`）の 1 文が変わるので、`grs-relay.mcpb` の中身と GRS Relay の版が変わる（dist の組み直しと版は統合役）。
