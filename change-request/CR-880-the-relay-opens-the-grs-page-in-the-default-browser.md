# CR-880 —— 取次が、人の PC の既定のブラウザーで GRS のページを開く

> 状態: ⭐ **仕様を当てた（コードはまだ）**。2026-12-12、Projects の Designer のスレッド「Relay から GRS を開く仕様を書く」（枝 `claude/project-thread-cmodc1`、起点 develop `71ec8fc5`）。
> 当てる仕事: 計画のタスク 800 の「B」—— 取次に、既定のブラウザーで GRS のページ（`pageUrl` = `http://127.0.0.1:<口>/#<鍵>`）を開く AI 向けの道具を足す。`IC-20` を 1 回押すことを同意として残す。CSP（表 T-232 の `PO-7`）は変えない。
> ⚠️ **持ち主の答え待ち**: GQA「GRS Relay がページを開く道具（B）と、開いている GRS を後から GRS Relay に接続する仕組み（A）」（`/mnt/project-files/b-relay-attach/goodrelax-qa-bxx-relay-attach.md`）の問 1（道具の名）と問 2（既に接続しているときの振る舞い）。本 CR は両方を推奨の案（問 1 は a の `openPageInBrowser`、問 2 は a の「開かずに `pageUrl` と `isPageConnected` を返す」）で書いた。答えが違えば 9 節の手で直す。
> 新しい ID: 表 T-107 の `AM-37`、表 T-400 の `AV-24`。2026-12-12 に develop `71ec8fc5` で測った: `AM` の最大は `AM-36`、`AV` の最大は `AV-23`（`grep -ohE "\bAM-[0-9]+\b" docs/spec/_source/agent-api-members.json | sort -t- -k2 -n -u | tail -1`、`AV` も同じ）。`retired.py` に `AM-37`・`AV-24` は無い。CR の番号: `change-request/` の最大は `CR-878`、開いている PR #64 が `CR-879` を使う（`gh api "repos/GoodRelax/gr-scheduler/pulls?state=open"`、2026-12-12 00:00 UTC）ので `CR-880` とした。
> 触ってよいファイル: 本書、`docs/development-rules/03-implementation.md`（生成の定数の名簿に `OPEN_PAGE_IN_BROWSER` を 1 行）、`docs/spec/_source/agent-api-members.json`（`AM-37`・`AV-24`・`AV-3` の `pageUrl`・`AV-4`・案内・取次の断りの文・版・メンバの数）、`docs/development-rules/manuscript-schemas/agent-api-members.schema.json`（取次の断りの文の鍵）、`tools/generate_mcp_tool_descriptions.py`（取次の断りの名簿に 1 つ）、`docs/spec/_source/glossary.json`（3 語）、`docs/spec/spec-ch4-15.md`（`AG-12` の ②④）、`docs/spec/spec-ch5-01.md`（ISP の行・`UT-4`・`UF-28` のメンバの数、`UF-187`）、`docs/spec/spec-ch5-02.md`（`NF-3` の数）、`docs/spec/_source/published-entries.json`（`PI-17` の数）、`docs/spec/_assets/design-mcp-relay.md`（3.1・4・5・7・8）、`docs/development-records/changelog.md`（1 行）・`docs/development-records/test-inventory.md`（生成）、それらから `npm run gen` が書く生成物、表 T-107 と 表 T-400 の数・並び・版を押さえる試験 11 ファイル（02 の 3.5）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の鎖（`rulings.md` を「ブラウザーを開」「既定のブラウザ」「自分で開く」「openPage」「readPageUrl」で引いた）

| 裁定・記録 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| `CR-613` の決定 7（持ち主に問わずに決めたこと） | 開く URL は標準エラーと拒否で知らせ、取次はブラウザーを自分で開かない。守り: 取次が別のプログラムを起動する道を持たない | ⚠️ 本 CR が覆す。裁定ではない（`rulings.md` に行が無い）。守りは 7 節の形で保つ（3 節） |
| `JDG-3175` / `CR-846` | 取次が自分で答える道具 `readPageUrl`（`AM-36`）を足した | `AM-37` は `AM-36` と同じ `pageUrl` を開き、同じ 2 つを返す |
| `JDG-4482` | 真偽の名の基準 —— 物の今の状態は `is` | `isPageConnected` をそのまま使う |
| GQA（B）の問 1・問 2 | 答え待ち | 推奨の案で書いた（9 節） |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`CH-8`（人の画面と同じ操作を、PC の中だけで待ち受ける取次を通して、AI エージェントへ開く）を、`FR-150` の取次で前へ進める。いまは、AI が `readPageUrl` で答えたアドレスを、人が写してブラウザーに貼る。アドレスは `#` の後ろの鍵まで丸ごと要り、写し損ねると繋がらない（`DFC-3400` の同僚の PC でも、人がアドレスを得るまでに迷った）。本 CR の後、AI は `AM-37` を呼ぶだけで人の既定のブラウザーにページを開ける。人がすることは、開いたページで文書を開き、`IC-20` を押すことだけになる。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1**（要求品質）、**`R2`**（規則の在り処が 1 つ、Naming）、外に出る文の決まり（代名詞を使わず指す物の名を書く・主語と動詞・受け身）、用語集、`docs/development-rules/user-wording.md`。

- 出たこと（`R2`、在り処）: 取次がページを開く規則は `AG-12` の ④ が 1 か所で持つ。design の 3.1・5・7 は、組み方（起動の道具・5 秒・断り方）だけを持ち、④ を指す。答えの欄の意味は 表 T-400 の `AV-24` が持つ。
- 出たこと（R1、検証可能性）: 「ページが既に繋がっていれば開かない」「開いた直後の `isPageConnected` は偽」「起動できなければ `browserNotOpened` と `pageUrl`」を、6 節の Gherkin で確かめられる形にした。「開いたページがブラウザーに表示された」は取次に測れないので要求にしない（design の 5 の ⚠️）。
- 出たこと（Naming）: 道具の名は GQA の推奨 `openPageInBrowser`（動詞＋目的語＋どこで）。GRS の「開く」（`IC-1`、ファイルを開く）・`requestOpenFile` と取り違えないよう、`InBrowser` を付けた。品詞と純粋性は「外へ作用する操作（`non-pure`）は動詞＋目的語」（07 の R2）—— OS のプログラムを起動するので `non-pure`。答えの型 `PageOpeningOutcome` は、拒否を持つ答えに `…Outcome` を付ける形（`FocusOutcome`・`TableRowsOutcome`）。理由の名 `browserNotOpened` は、取次だけの理由の形（`pageNotConnected`・`relayTimedOut`）に合わせた。
- 出たこと（OKPN/OMPV）: 足したデータの要素は、メンバ `AM-37`・型 `PageOpeningOutcome`・理由 `browserNotOpened` と、`AV-24` の欄 `isAccepted`・`pageUrl`・`isPageConnected`・`refusal` である。`pageUrl` は `AV-23` と拒否の `AV-3` と同じ 1 種類の値（取次が配るページのアドレスの全部）だけを取り、意味も同じである（OKPN・OMPV を保つ）。`isPageConnected` も `AV-23` と同じ「いまページが取次に繋がっているか」の 1 つの意味だけを持つ —— 「開いたか」を同じ欄に兼ねさせず、「真なら開いていない」は問 2 の a の規則から導く帰結として書いた。`browserNotOpened` は「既定のブラウザーを起動できなかった」の 1 つの意味だけを持ち、`pageNotConnected` と兼ねない。
- 出たこと（外に出る文）: 道具の説明・案内・断りの文で、`it`・`this`・`they` を使わず、`GRS Relay`・`the GRS page`・`pageUrl` と名で書いた。受け身は「is pressed」の 1 か所で、押す主が人であることが文の後半で明らかである。利用者向けの語の表（`user-wording.md`）の UW-11 に合わせ、新しい英語の文では `the relay` と書かず `GRS Relay` と書いた（既にある `pageNotConnected` の文の `the relay` は本 CR の範囲の外）。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ❓ **断りの理由の名を `browserNotOpened` にした（表 T-400 の `AV-4`）。** 新しい外の名前なので、持ち主の裁定が要る（7 節の問い）。案: `browserNotOpened`（推奨。取次だけの理由 `pageNotConnected` と同じ「何が・否定・過去分詞」の形）／ `browserUnavailable`（`saveFolderUnavailable` に揃うが、取次は「ブラウザーが無い」まで分からない）／ 断りを持たず、いつも `PageConnection` を返す（起動の失敗を AI に隠す）。
2. ⭐ **答えの型の名を `PageOpeningOutcome` にした（表 T-400 の `AV-24`）。** 型の名は MCP の道具の説明に出ず、`AgentApi` の型と 表 T-400 にだけ出る（`PageConnection` の前例）。道具の名が問 1 で `openPage` に変わっても、型の名は直さなくてよい。
3. ⭐ **答えは `PageConnection` と同じ 2 つの欄（`pageUrl`・`isPageConnected`）に `isAccepted` を足した形にし、「開いたか」の欄を足さなかった。** `isPageConnected` が真なら開いていない（問 2 の a）。欄を足すと新しい外の名前が増える。問 2 が b（毎回開く）になっても、形は変わらない。
4. ⭐ **起動できなかったときは拒否を値で返し、`pageUrl` を添える。** 拒否の欄 `pageUrl`（`AV-3`）の意味を「`pageNotConnected` と `browserNotOpened` のとき」に広げた —— 新しい欄を作らない。
5. ⭐ **`AM-37` は引数を受けない。** AI の引数や会話で取次に別の所を開かせない守りである（`AG-12` の ④、design の 7）。
6. ⭐ **`AM-37` を 表 T-107 の `AM-36` のすぐ後に置き、群を「ページを開く」とした。** 道具の一覧（`tools/list`）で `readPageUrl` の隣に並ぶ。群は日本語の印字にだけ出る。
7. ⭐ **案内（`mcpInstructions`）の 3 行目に `openPageInBrowser` を足した。** 道具の名が出るのは、原稿の行の `name`、用語集、案内の 3 行目の 3 か所だけにした。仕様の文（`AG-12`・design）は `AM-37` と行 ID で指し、道具の説明と断りの文は自分の名を書かない（9 節）。
8. ⭐ **起動の道具が 5 秒のうちに終わらなければ開いたものとして答える（design の 5）。** 5 秒は、取次の締め切り（45 秒）と AI のアプリの時間切れより十分に短く、OS の起動の道具がふつう終わる長さより十分に長い見込みの値である —— **見込みであり測っていない**。実装で Windows の実機で測る（6 節）。
9. ⭐ **繋ぎ直しを待つ間（`isPageConnected` が偽）は開く。** 取次は繋ぎ直しの間ページが無いとみなす（design の 5）。開いたタブは、繋ぎ直しが先に繋がれば 2 つ目として断られる。人が閉じたタブを繋ぎ直しで待つより、開くほうが人の待ちが短い。
10. ⭐ **ダウンロードページの手順（design の 6）は本 CR で変えない。** 「AI に開く所を尋ねる・その所を開く」の段を「AI に開かせる」に替えるかは、ページの文を持ち主が決める仕事である（4 節）。
11. ⭐ **新しい場面の行（`SCN-`）は仕様に足さず、Gherkin を 6 節に置いた。** `CR-846` の形（`SCN-` の番号は BOSS が予約する）。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | 新しい行: `openPageInBrowser` —— 取次が自分で、人の PC の既定のブラウザーで `pageUrl` を開き、`pageUrl` と `isPageConnected` を返す。引数なし、`non-pure` | 表 T-107 の `AM-37`（`answeredBy: relay`） | `docs/spec/_source/agent-api-members.json`（生成: `tbl-agent-api-members.md`・`agent-api-members.ts`・`mcp-relay-server.ts` の生成の区画・`mcp-tool-descriptions.json`） |
| 2 | 新しい行: `PageOpeningOutcome` —— 受けたとき `isAccepted`・`pageUrl`・`isPageConnected`、拒んだとき `isAccepted`・`refusal` | 表 T-400 の `AV-24` | 同 |
| 3 | 理由 `browserNotOpened`（取次だけ）を足し、拒否の欄 `pageUrl` の意味を広げる | `AV-4`・`AV-3` | 同 |
| 4 | 取次の断りの文 `browserNotOpened`（英語 3 文） | — | 同、`agent-api-members.schema.json`、`tools/generate_mcp_tool_descriptions.py` の `RELAY_REFUSALS` |
| 5 | 案内の 3 行目に、`openPageInBrowser` で開くか、人に開いてもらうかを足す | `AG-12` の ⑧ | `agent-api-members.json` |
| 6 | 表 T-107 の上の文: 29 → 30 のメンバ。`Agent API` の版を上げる（`2026-12-08T16:04:41Z` → `2026-12-12T00:05:18Z`） | `AG-1` | 同（版と指紋の対は `tests/contract/cr-822-…` に 1 つ足した） |
| 7 | ② の除く道具を 3 つに。④ に `AM-37` の 5 文（開く・繋がっていれば開かない・`Agent API` を有効にしない・取次が作ったアドレスのほかを開かない・起動できなければ `browserNotOpened`）。④ の「ページに持たせない」と「ページが繋がる前にも答える」に `AM-37` を足す | `AG-12` | `docs/spec/spec-ch4-15.md` |
| 8 | Chapter 5 のメンバの数: 29 → 30（ISP の行・`UT-4`・`UF-28`・`NF-3`・`PI-17`）。`UF-187` に「`AM-37` では既定のブラウザーを起動する」 | — | `spec-ch5-01.md`・`spec-ch5-02.md`・`published-entries.json`（生成: `tbl-published-entries.md`） |
| 9 | 3.1 に `AM-37` の段落、4 の 2 に「AI が `AM-37` で開かせてもよい」、5 に「既定のブラウザーを起動できない」の段と断らない道具の 3 つ目、7 に起動の守り（OS の道具 1 つ・`pageUrl` 1 つ・シェルを通さない・AI の文字を混ぜない・CR-613 の決定 7 を覆す）、8 から「ブラウザーを取次が自分で開くこと」を消す | — | `docs/spec/_assets/design-mcp-relay.md` |
| 10 | 用語集: `openPageInBrowser`（`members`）、`pageOpeningOutcome`（`valueTypes`）、`reasonBrowserNotOpened`（`refusals`） | — | `glossary.json`（生成: `studies/82-anms-ndd-apply-plan/glossary-review/` の 2 つ） |
| 11 | 変更履歴に 1 行 | — | `docs/development-records/changelog.md` |

## 2. 影響（`impact.py` と `induced.py` で測った。8 節に再現の手順）

```
誘導部分グラフ（AG-12 AM-30 AM-36 AV-23 AV-3 AV-4 T-107 T-400 FR-150）: 閉路 1（大きさ 5: AG-12 AM-30 AM-36 AV-23 FR-150）
  → 当てる前に測った。AM-37 と AV-24 は同じ閉路に入る（AG-12 ↔ AM-37 ↔ AV-24）ので、AG-12・AM-37・AV-24 と
    原稿の行を 1 つの計画で 1 度に書いた（02 の 1 の 3）
impact.py AG-12: 要求 1（FR-150）、参照 86（1.9・2.2・2.3・2.4・5.2・5.3・6.1、design の 1〜7）
impact.py AM-36: FR-064、design の 3.1・6、tbl-agent-api-members.md
impact.py T-107: 要求 8（FR-009・FR-012・FR-134・FR-151・FR-022・FR-087・FR-064・FR-150）、2 次 55
impact.py T-400: FR-064、08-10-test.md の 8.1、A.3 の未決の問い、design の 3.1・5・6・8
impact.py AV-3 / AV-4: 08-10-test.md の 8.1、A.3（OPQ-24）、05-07-design.md の 5.2・6.1、PI-17
外部契約: Agent API の呼び方が変わる（メンバ 1 つ・値の型 1 つ・理由 1 つを足す）→ 版を上げた（AG-1）。
          既にあるメンバ・型・キー・理由の名は変えない。GRS JSON は変わらない。CSP（PO-7）は変わらない。
生成: tbl-agent-api-members.md・tbl-row-id-prefixes.md（AM と AV の行数）・tbl-published-entries.md・
      source-relations.json・agent-api-members.ts（PageOpeningOutcome・RefusalReason・版）・
      mcp-relay-server.ts の生成の区画（OPEN_PAGE_IN_BROWSER）・mcp-tool-descriptions.json（道具 1 つ・案内・断りの文）・
      docs/review/public-entry-index.md・用語集の見直しの 2 つ
```

⚠️ 届いた行ごとに `rulings.md` を引いた（02 の 1「測るときの注意」）: 「取次がブラウザーを開かない」を決めた裁定は無い。`CR-613` の決定 7 は持ち主に問わずに決めたことであり、本 CR が覆す（3 節）。表 T-003 の `CN-6`（外部へ通信しない）・表 T-005 の `XO-1`（サーバーとネットワーク通信）は、ブラウザーを開くことが PC の外へ何も送らないので当たらない —— 開くのは `127.0.0.1` のページだけである。`IMPS-1069`（`Agent API` の有効化をオリジンごとに記憶する）とは、`AG-12` の ④ の「`AM-37` は `Agent API` を有効にしない」で食い違わない —— 同じ取次の口のページを開き直せば、記憶した有効化が効く。取次を起動し直せば口が変わり、人が `IC-20` を押し直す。

⚠️ PR #64（`CR-879`）も `agent-api-members.json` と `spec-ch4-15.md` を直している。統合役は、取り込む順に合わせて版と指紋の対（`tests/contract/cr-822-…`）を組み直す。

## 3. 消すもの（旧 → 新）

| 旧 | 新 |
| --- | --- |
| `AG-12` の ②「④ で取次が答える 2 つの道具を除く」 | 「④ で取次が答える 3 つの道具を除く」 |
| `AG-12` の ④「`AM-30`（`readSchema`）と `AM-36`（`readPageUrl`）の 2 つだけを、取次で答えること」 | 「`AM-30`（`readSchema`）・`AM-36`（`readPageUrl`）・`AM-37`（既定のブラウザーでページを開く道具）の 3 つだけを、取次で答えること」 |
| 案内の 3 行目「ask the person to open pageUrl (…), open a document …, and press the Agent API button …」 | 「open pageUrl in the person's default browser with openPageInBrowser, or ask the person to open pageUrl (…); then ask the person to open a document … and press the Agent API button …」 |
| design の 3.1「`readSchema` と `readPageUrl` の 2 つだけは取次が自分で答える」 | 「`readSchema`・`readPageUrl`・既定のブラウザーでページを開く道具（`AM-37`）の 3 つだけは取次が自分で答える」 |
| design の 8「MCP の HTTP の運び方・ブラウザーを取次が自分で開くこと・道具を束ねること —— 持たない」 | 「MCP の HTTP の運び方・道具を束ねること —— 持たない」 |
| `CR-613` の決定 7「取次がブラウザを自分で開くことはしない」 | design の 7 の起動の守り（決定 7 は CR-613 の中に履歴として残す） |

## 4. 範囲の外

- A（公開の GRS や手元の GRS.html で開いたまま、後から取次に接続する仕組み）—— GQA の問 3〜6。β の後。
- ダウンロードのページ（`docs/download/index.html`）の手順と文 —— 「AI に開く所を尋ねる・その所を開く」を「AI に開かせる」に替えるかは、ページの文を持ち主が決めてから、design の 6 と一緒に直す。
- 既にある取次の断りの文 `pageNotConnected` の `the relay` —— 替えない。
- アドレスを固定する直し（`CR-697`）。Chat と Code で取次を 1 つにする直し（`JDG-3176`）。

## 5. 数（予測 → 実測）

測り方: `PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/md-checks.py .` の最後の行と、検査 27 の `prefixes/rows walked: spec` を、当てる前（develop `71ec8fc5`）と後で比べた。

| 数 | 予測 | 当てる前 | 当てた後 | 当たり |
| --- | --- | --- | --- | --- |
| tables | 変わらない | 400 | 400 | 当たり |
| figures | 変わらない | 30 | 30 | 当たり |
| rows | +2（`AM-37`・`AV-24`） | 3605 | 3607 | 当たり |
| uids | 変わらない | 232 | 232 | 当たり |
| 行 ID の登録簿（spec） | +2 | 5506 | 5508 | 当たり |
| 道具の数（`mcp-tool-descriptions.json` の `tools`） | +1 | 29 | 30 | 当たり |
| 理由の数（`AV-4` の引いた名） | +1 | 60 | 61 | 当たり |

## 6. 継ぎ目（コード）と試験 —— 別の席（Implementer）に回す

⚠️ **本 CR の後、取次はまだ `openPageInBrowser` に答えない。** 道具の一覧には出るが、呼ぶと取次はページへ運び、ページはこのメンバを持たない。
⚠️ **本 CR だけでは `npm run typecheck` が 1 件赤い** —— 生成器が `mcp-relay-server.ts` の生成の区画に `OPEN_PAGE_IN_BROWSER` を書き、まだ読む所が無い（TS6133）。02 の 3.5 のとおり、原稿の行と読む側は同じ巡で着地させる。⭐ Implementer は本 CR の枝から切り、統合役は本 CR の PR と Implementer の PR を同じ巡で develop に取り込む。

| 置き場 | 直すこと |
| --- | --- |
| `src/framework/mcp-relay-server/mcp-relay-server.ts` | `readPageUrl` と同じく、`openPageInBrowser` をページへ運ばずに取次が答える。ページが繋がっていれば何も起動せず `{ isAccepted: true, pageUrl, isPageConnected: true }`。繋がっていなければ、OS が URL を既定のブラウザーへ渡す道具を `node:child_process` で起動する（Windows・macOS・Linux それぞれ。⛔ `shell: true` を使わない。引数は `pageUrl` 1 つ）。起動に失敗したか 0 でない符号で終わったら `browserNotOpened` の拒否（`refusedBy: 'relay'`、`pageUrl` を添える）。5 秒のうちに終わらなければ開いたものとして答える。⛔ 鍵を記録に書かない |
| `src/adapter/mcp-tool-translator/mcp-tool-translator.ts` | `browserNotOpened` の拒否を、`relayTimedOutResult` と同じ形で写す関数（文は `relayRefusals.browserNotOpened`、`{pageUrl}` を埋める） |
| `tests/` | 下の Gherkin。起動する道具は差し替えられる形にし、試験は本物のブラウザーを起動しない |
| 手で確かめる | Windows の実機の Edge と Chrome で、開いたページの URL が `#` の後ろの鍵まで欠けずに届くこと、5 秒が足りることを測る（統合役の e2e か、持ち主の手の確かめ） |

試験の場面（Gherkin）:

```gherkin
Feature: The relay opens the GRS page in the default browser (AG-12 (4), AM-37)

  Scenario: The AI opens the page before any page is connected
    Given the relay has started and no GRS page is connected
    When the AI calls openPageInBrowser
    Then the relay starts the system tool that hands a URL to the default browser, once
    And the relay hands the tool one argument, the pageUrl that readPageUrl answers, without a shell
    And the answer holds isAccepted true, the same pageUrl and isPageConnected false

  Scenario: A page is already connected
    Given the relay has started and a GRS page is connected with the key of its address
    When the AI calls openPageInBrowser
    Then the relay starts no program
    And the answer holds isAccepted true, the same pageUrl and isPageConnected true
    And the page receives no call

  Scenario: The relay cannot start the default browser
    Given the relay has started and no GRS page is connected
    And the system tool that hands a URL to the default browser fails to start
    When the AI calls openPageInBrowser
    Then the answer holds isAccepted false and a refusal with refusedBy "relay" and reason "browserNotOpened"
    And the refusal holds the pageUrl that readPageUrl answers
    And the message of the refusal holds the pageUrl

  Scenario: The system tool does not end
    Given the relay has started and no GRS page is connected
    And the system tool that hands a URL to the default browser keeps running
    When the AI calls openPageInBrowser
    Then the relay answers within 6 seconds with isAccepted true and isPageConnected false

  Scenario: Opening the page does not enable the Agent API
    Given the relay opened the GRS page with openPageInBrowser
    And the person has not pressed IC-20 in the page
    Then the page makes no attempt to connect to the relay
    And readPageUrl answers isPageConnected false

  Scenario: The tool takes no argument
    When the MCP client lists the tools
    Then the input shape of openPageInBrowser is an object with no property
```

## 7. 台帳（統合役に頼む文）と、持ち主への問い

| 台帳 | 行 |
| --- | --- |
| `rulings.md` | 持ち主が GQA（B）の問 1・問 2 に答えたら、その逐語と、本 CR が当てたこと（問 1 → `AM-37` の名、問 2 → `AG-12` の ④ の「繋がっていれば開かない」）。状態 仕様に適用済 |
| `rulings.md` | 持ち主が下の ❓ に答えたら、理由の名（`browserNotOpened`）の裁定 |
| `perf-pending.md` | 次の番号で —— `CR-880`（取次が答える道具 1 つ。生成器が `mcp-tool-descriptions.json` と `agent-api-members.ts` を書き替えただけで、毎フレームの仕事は変わらない） |
| 図 | `npm run gen:relations` は `source-relations.json` を書いたが、図を描く道具（drawio-uml）がクラウドに無いので図は描き直していない（`CR-846` と同じく、統合役が手元で描き直す） |

持ち主への問い: ❓ 1 つ。
❓ ブラウザーを開けなかったときの断りの理由の名 —— `browserNotOpened`（推奨）／ `browserUnavailable` ／ 断りを持たない（0 節の ③ の 1）。GQA（B）に問 7 として足すかを、BOSS-Coordinator が決める。

## 8. 測り方の再現

```bash
bash .claude/skills/spec-graph-check/check.sh
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/md-checks.py .
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py AG-12
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py AM-36
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py T-107
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py T-400
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/induced.py AG-12 AM-30 AM-36 AM-37 AV-23 AV-24 AV-3 AV-4 T-107 T-400 FR-150
node -e "console.log(require('./src/adapter/mcp-tool-translator/mcp-tool-descriptions.json').tools.length)"
```

## 9. 持ち主の答えが推奨と違ったときの直し方

⭐ 道具の名は、原稿の行の `name`・用語集・案内の 3 行目の 3 か所にだけ書いた。仕様の文（`AG-12`・design・`UF-187`）は `AM-37` と行 ID で指し、道具の説明（`carries.en`）と断りの文は自分の名を書かない。

| 答え | 直す所 |
| --- | --- |
| 問 1 が b（`openPage`）か c（`launchPage`） | ① `docs/spec/_source/agent-api-members.json` の `AM-37` の `name` と、`mcpInstructions` の 3 行目の `openPageInBrowser` ② `docs/spec/_source/glossary.json` の `openPageInBrowser` の項（`key`・`label` と、`pageOpeningOutcome` の定義の中の 1 語）③ 版を上げ、`tests/contract/cr-822-…` に版と指紋の対を 1 つ足す ④ `npm run gen` ⑤ 試験 4 ファイルの綴り（`cr-765-t-107-…`・`cr-765-the-agent-api-type-…`・`dfc-2641-…` の `OPEN_PAGE_IN_BROWSER` と `RELAY_ANSWERED`）。確かめ: `grep -rn "openPageInBrowser" docs src tests tools` が、本書・変更履歴・用語集の改名の履歴のほかに当たらない（02 の 2.6 の 5）。型の名 `PageOpeningOutcome` は、c のときだけ `PageLaunchOutcome` に替えるかを問う |
| 問 2 が b（毎回開く） | ① `AG-12` の ④ の「もしページが既に取次に繋がっている場合、…何も開かせずに答えること」の 1 文を「…繋がっている場合も、開かせること。開いたページは 2 つ目として断られ、人が閉じる」に替える ② `AM-37` の `carries`（日本語の 2 行目・英語の 3 行目）と `AV-24` の `isPageConnected` の意味、design の 3.1 の 1 段 ③ 6 節の 2 つ目の場面。答えの形（`AV-24`）は変わらないので、呼び方は変わらず、版は上げない |
