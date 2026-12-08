# CR-846 —— 取次が、ページのアドレスとつながりを `readPageUrl` で自分で答える

> 状態: ⭐ **仕様を当てた（コードはまだ）**。2026-12-08、Projects の Designer のスレッド「readPageUrl を β の Relay に入れる仕様を書く」（枝 `claude/project-thread-bwpkop`、起点 develop `2e93809a`）。
> 当てる裁定: `JDG-3175`（恒久の直しは B1 —— 取次が自分で答える道具を足し、案内文の 1 行目で呼ばせる）、`JDG-3176`（Chat と Code で取次を 1 つにする直しは β の後。本 CR の範囲の外）、`JDG-4482`（真偽の名の基準）。持ち主の 2026-12-08 の答え（GQA「getPageUrl を β に入れるか」の問 1〜3、`/mnt/project-files/bxx-getpageurl/goodrelax-qa-bxx-getpageurl.md`）—— 問 1: β に入れる。最後の合流に間に合わなければ β を待たせる（答え b）。問 2: 道具の名は `readPageUrl`（仮の名 `getPageUrl` は使わない。規則 03 の「`getX` と書かない」）。問 3: 答えのキーは `pageUrl` と `isPageConnected` の 2 つで、ページがつながっていなくても答える。JDG の番号は統合役が台帳に記録するときに付ける。持ち主は 2026-12-08 にユースケース・責務・機能の前提を確かめ、「OKそれでやれ」と答えた。
> ⚠️ `JDG-3175`・`JDG-3176` の行は、本 CR の道を `CR-846-the-relay-answers-its-page-address-with-get-page-url.md` と書いている。名が `readPageUrl` に決まったので、道を `CR-846-the-relay-answers-its-page-address-with-read-page-url.md` にした（6 節で統合役に頼む）。
> 新しい ID: 表 T-107 の `AM-36`、表 T-400 の `AV-23`。2026-12-08 に develop `2e93809a` で測った: `AM` の最大は `AM-35`、`AV` の最大は `AV-22`（`grep -ohE "\bAM-[0-9]+\b" docs/spec/_source/agent-api-members.json | sort -t- -k2 -n -u | tail -1`、`AV` も同じ）。開いている PR は 0 本（`gh api "repos/GoodRelax/gr-scheduler/pulls?state=open"`）。CR の番号 `CR-846` は `JDG-3175` が本 CR に充てた番号で、`change-request/` にまだ無かった。
> 触ってよいファイル: 本書、`docs/spec/_source/agent-api-members.json`（`AM-36`・`AV-23`・`AM-1` の説明・案内・版）、`docs/spec/_source/glossary.json`（3 語と `agentApiVersionUtc` の定義）、`docs/spec/spec-ch4-15.md`（`AG-12` の ②④⑧）、`docs/spec/spec-ch5-01.md`（ISP の行・`UT-4`・`UF-28` のメンバの数）、`docs/spec/spec-ch5-02.md`（`NF-3` の数）、`docs/spec/_source/published-entries.json`（`PI-17` の数）、`docs/spec/_assets/design-mcp-relay.md`（3.1・5・6）、`docs/development-records/changelog.md`（1 行）、それらから `npm run gen` が書く生成物、表 T-107 と 表 T-400 の数・並び・版を押さえる試験 9 ファイル（02 の 3.5）。⛔ `docs/download/index.html` は触らない（ページの文は Implementer の波で直す。文は持ち主が問 4 で決めた —— 6 節）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の鎖（`rulings.md` を「getPageUrl」「pageUrl」「DFC-3400」「readSchema」で引いた）

| 裁定・記録 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| `JDG-3175` | 取次が自分で答える道具を足す。答えはアドレス（`#` 以降まで）とつながっているか。案内の 1 行目で呼ばせ、説明に address・URL・connect・open の語を入れる | 本 CR が当てる |
| `JDG-3176` | Chat と Code で取次を 1 つにする直しは β の後 | 範囲の外（4 節） |
| 持ち主の答え（2026-12-08、問 1〜3） | β に入れる・名は `readPageUrl`・キーは `pageUrl` と `isPageConnected` | 本 CR が当てる |
| 持ち主の答え（2026-12-08、問 4） | ダウンロードのページの頼み文（6 節）。「β 版で簡単にする予定です」の行を日英とも消す | design の 6 を合わせ、ページは Implementer の波で直す |
| `JDG-4482` | 真偽の名の基準 —— 物の今の状態は `is` | `isPageConnected` は取次が返す今の状態なので `is` |
| `DFC-3400` | 初めての AI がアドレスを答えられず迷った（同僚の PC） | 本 CR が恒久の直しを当てる。暫定（`CR-823`）のダウンロードのページの文は問 4 の答えの後に直す |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`CH-8`（人の画面と同じ操作を、PC の中だけで待ち受ける取次を通して、AI エージェントへ開く）を、`FR-150` の取次で前へ進める。人が AI に「GRS のページのアドレスを教えて」と頼んだとき、初めての AI でも迷わずアドレスを答え、ページがつながっているかも分かるようにする。今はアドレスが、ページがつながっていないときの拒否 `pageNotConnected` の中にしか無く、つながっているときはどの道具も返さない（`DFC-3400`）。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1**（要求品質）と **`R2`**（規則の在り処が 1 つ、Naming）。
出たこと（`R2`）: 取次が自分で答える規則は `AG-12` の ④ が 1 か所で持ち、`AM-30` と `AM-36` を並べて名指す。design の 3.1 と 5 は ④ を指すだけにした。答えの欄の意味は 表 T-400 の `AV-23` が持つ。
出たこと（R1、検証可能性）: 「ページがつながっていなくても拒否を返さない」を ② の例外と ④ の両方に書き、試験で確かめられる形（`isPageConnected` が `false`、拒否でない）にした（5 節の Gherkin）。
出たこと（Naming）: 読む道具はみな `read…` で始まる（`readSchema`・`readDocument` ほか）ので `readPageUrl`。`pageUrl` は用語集に既にある語（`xGroup: "refusals"`）で、拒否が添える値と同じ値を指す。品詞と純粋性は「外部を読む操作（`semi-pure-mutable`）は動詞＋目的語」（07 の R2）—— 取次が今つながっているかは変わる状態なので `semi-pure-mutable`。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ❓ **答えの型の名を `PageConnection` にした（表 T-400 の `AV-23`）。** 持ち主はキー 2 つを決めたが、型の名は問うていない。読む道具の答えの型は、拒否を持たないとき `…Outcome` を付けない（`DocumentStamp`・`DrawnTasks`）。中身が「ページのつながり（アドレスと、つながっているか）」なので `PageConnection` とした。型の名は MCP の道具の説明には出ず、`AgentApi` の型と 表 T-400 にだけ出る。新しい外の名なので、持ち主の裁定を取る（7 節）。
2. ⭐ **`AM-36` を 表 T-107 の `AM-30` の前に置いた。** 案内が最初に呼ばせる道具であり、取次が答える 2 つを並べるため。道具の一覧（`tools/list`）もこの順になる。
3. ⭐ **案内の 1 行目を新しく足し、前の 1 行目（取次が何をするか）は 2 行目に下げた。** 持ち主の答え（`JDG-3175`）が「1 行目で呼ばせる」と言うため。前の 2 行目の「Start with agentApiVersionUtc.」は「Then read agentApiVersionUtc.」に、`AM-1` の説明の「Read it first.」は「Read it right after readPageUrl.」に替えた —— 「最初に」が 2 つの道具を指すと、AI がどちらを先に呼ぶか迷う。用語集の `agentApiVersionUtc` の定義も同じに直した。
4. ⭐ **`AM-36` は引数を持たない。** 答えは 2 つの値だけで、部分を選ぶ要が無い。MCP の入力は空のオブジェクトである（design の 3.1「引数を持たないメンバ…は空のオブジェクトを受ける」）。
5. ⭐ **`pageUrl` の定義（用語集）は替えなかった。** 「取次に GRS のページをつなぐために人が開く、アドレスの全部。取次が起動するたびに変わる。」は `AV-23` の欄にもそのまま当たる。用語集の群は `refusals` のままにした（拒否 `pageNotConnected` の欄として先に入った語であり、`AV-23` は同じ語を使う）。
6. ⭐ **新しい場面の行（`SCN-`）は仕様に足さず、Gherkin を 5 節に置いた。** `SCN-` の番号は BOSS が予約する決まり（`CR-849` の形）なので、本 CR では番号を取らない。Implementer の波で番号を取って `08-10-test.md` に足すかを、BOSS に頼む（6 節）。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | 新しい行: `readPageUrl` —— 取次が自分で、ページのアドレスとつながっているかを返す。英語の説明に address・URL・connect・open の語を持つ | 表 T-107 の `AM-36`（`answeredBy: relay`） | `docs/spec/_source/agent-api-members.json`（生成: `tbl-agent-api-members.md`・`src/adapter/agent-api-endpoint/agent-api-members.ts`・`src/adapter/mcp-tool-translator/mcp-tool-descriptions.json`） |
| 2 | 新しい行: `PageConnection` —— `pageUrl: string`、`isPageConnected: boolean` | 表 T-400 の `AV-23` | 同 |
| 3 | 表 T-107 の上の文: 28 → 29 のメンバ | — | 同 |
| 4 | 案内（`mcpInstructions`）の 1 行目に `readPageUrl` を呼ぶことを足し、2 行目の頭と、断りへの対処を `readPageUrl` の答えにも当てる | `AG-12` の ⑧ | 同 |
| 5 | `AM-1` の説明: 「Read it first.」→「Read it right after readPageUrl.」 | `AM-1` | 同 |
| 6 | `Agent API` の版を上げる（`2026-12-05T09:40:40Z` → `2026-12-08T16:04:41Z`） | `AG-1` | 同（版と指紋の対は `tests/contract/cr-822-…` に 1 つ足した） |
| 7 | ② に「④ で取次が答える 2 つの道具を除く」、④ に `AM-36` を足す（取次で答える・ページは持たない・ページがつながっていなくても答え、`pageNotConnected` を返さない）、⑧ に案内の 1 行目と道具の説明の語 | `AG-12` | `docs/spec/spec-ch4-15.md` |
| 8 | Chapter 5 のメンバの数: 28 → 29（ISP の行・`UT-4`・`UF-28`・`NF-3`・`PI-17`） | — | `docs/spec/spec-ch5-01.md`・`docs/spec/spec-ch5-02.md`・`docs/spec/_source/published-entries.json`（生成: `tbl-published-entries.md`） |
| 9 | 3.1 に `readPageUrl` を足し、初期化の答えの 1 行目を書く。5 に「`readSchema` と `readPageUrl` は断らずに答える」と、繋ぎ直しの間は `isPageConnected` が `false`。6 の尋ねる文・開く所・頼み文の手がかりを `readPageUrl` に替える | — | `docs/spec/_assets/design-mcp-relay.md` |
| 10 | 用語集: `readPageUrl`（`members`）、`isPageConnected` と `pageConnection`（`valueTypes`）を足し、`agentApiVersionUtc` の定義を直す | — | `docs/spec/_source/glossary.json`（生成: `studies/82-anms-ndd-apply-plan/glossary-review/` の 2 つ） |
| 11 | 変更履歴に 1 行 | — | `docs/development-records/changelog.md` |

## 2. 影響（`impact.py` と `induced.py` で測った。8 節に再現の手順）

```
誘導部分グラフ（AG-12 AM-30 AM-36 AV-23 T-107 T-400 FR-150）: 閉路 1（大きさ 5: AG-12 AM-30 AM-36 AV-23 FR-150）
  → 5 つを 1 つの計画で 1 度に書いた（02 の 1 の 3）
impact.py AM-30: FR-064（生成された 01-04-requirements.md）、design-mcp-relay.md の 3.1（2 か所）
impact.py T-107: design-mcp-relay.md の 3.1・3.2・6・8、tbl-agent-api-members.md、spec-ch5 の 6
impact.py T-400: 08-10-test.md の 8.1（2 か所）、A.3 の未決の問い、design-mcp-relay.md の 3.1・5・8
外部契約: Agent API の呼び方が変わる（メンバ 1 つ・値の型 1 つを足す）→ 版を上げた（AG-1）。
          既にあるメンバ・型・キーの名は変えない。GRS JSON は変わらない。
生成: tbl-agent-api-members.md・tbl-row-id-prefixes.md（AM と AV の行数）・source-relations.json・
      agent-api-members.ts（PageConnection と版）・mcp-tool-descriptions.json（道具 1 つと案内）・
      docs/review/public-entry-index.md（PageConnection）・用語集の見直しの 2 つ
```

⚠️ 届いた行ごとに `rulings.md` を引いた（02 の 1「測るときの注意」）: `AG-12` の ④ の「`AM-30` だけ」は `CR-799`・`CR-802` が置いた文で、取次が答える道具を 1 つに限る裁定は無い（`JDG-3175` が 2 つ目を足すと決めた）。design の 6 の「尋ねる文は `agentApiVersionUtc` を言う」は `CR-823`（`DFC-3400` の暫定）が置いた文で、`JDG-3175` が恒久の直しに替えると決めた。

⭐ design の 6 は、ダウンロードのページが「何を言うか」を替えるだけで、ページの文そのものは替えない。ページの今の文（`agentApiVersionUtc` を呼べ）は、Implementer の波で問 4 の答えの文（6 節）に直すまで、仕様とずれる。

## 3. 消すもの（旧 → 新）

| 旧 | 新 |
| --- | --- |
| `AG-12` の ④「`AM-30`（`readSchema`）だけを、取次で答えること」 | 「`AM-30`（`readSchema`）と `AM-36`（`readPageUrl`）の 2 つだけを、取次で答えること」 |
| 案内の「Start with agentApiVersionUtc.」 | 1 行目に「Call readPageUrl first: …」、2 行目の頭に「Then read agentApiVersionUtc.」 |
| `AM-1` の「Read it first.」 | 「Read it right after readPageUrl.」 |
| design の 6「尋ねる文は、呼ぶ道具の名（`agentApiVersionUtc`…）と、答えの欄の名（`pageUrl`、5 節）を言う」 | 「尋ねる文は、呼ぶ道具の名（`readPageUrl`、…`AM-36`）と、答えの欄の名（`pageUrl`、…`AV-23`）を言い、代名詞で指さない」 |
| design の 6 の頼み文の手がかり「所が `pageNotConnected` の `pageUrl` にあること」 | 「所は `readPageUrl` が答えること」 |

## 4. 範囲の外

- Chat と Code で取次を 1 つにする直し（`JDG-3176`、`DFC-3401` の恒久の ②）—— β の後。
- アドレスを固定する直し（`CR-697`）。
- ダウンロードのページ（`docs/download/index.html`）の文そのもの —— 持ち主が問 4 で文を決めた（2026-12-08）。直すのは Implementer の波（6 節）。
- 拒否 `pageNotConnected` が添える `pageUrl` と、その英語の文（`relayRefusalTexts`）—— 替えない。

## 5. 数（予測 → 実測）

測り方: `PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/md-checks.py .` の最後の行と、検査 27 の `prefixes/rows walked: spec` を、当てる前（develop `2e93809a`）と後で比べた。

| 数 | 予測 | 当てる前 | 当てた後 | 当たり |
| --- | --- | --- | --- | --- |
| tables | 変わらない | 400 | 400 | 当たり |
| figures | 変わらない | 30 | 30 | 当たり |
| rows | +2（`AM-36`・`AV-23`） | 3603 | 3605 | 当たり |
| uids | 変わらない | 232 | 232 | 当たり |
| 行 ID の登録簿（spec） | +2 | 5504 | 5506 | 当たり |
| 道具の数（`mcp-tool-descriptions.json` の `tools`） | +1 | 28 | 29 | 当たり |

## 6. 継ぎ目（コード）と試験 —— 別の席（Implementer）に回す

⚠️ **本 CR の後、取次はまだ `readPageUrl` に答えない。** 道具の一覧には出るが、呼ぶと取次はページへ運び、ページはこのメンバを持たない。β に出す前に、次の波を同じ巡で当てること（02 の 3.5）。⭐ 統合役には、本 CR の PR と Implementer の PR を同じ巡で develop に取り込むよう頼む。

| 置き場 | 直すこと |
| --- | --- |
| `src/framework/mcp-relay-server/mcp-relay-server.ts` | `readSchema` と同じく、`readPageUrl` をページへ運ばずに取次が答える。`pageUrl` は `pageNotConnected` が添えるのと同じ値（配ったページの所と、`#` の後ろの鍵）、`isPageConnected` は今ページの WebSocket が開いているか。ページが無くても、繋ぎ直しの間も、拒否を返さない |
| `src/adapter/mcp-tool-translator/mcp-tool-translator.ts` | 取次が答える道具の判定が `readSchema` だけを見ているなら、`answeredBy: relay` の行（`readSchema`・`readPageUrl`）を見る形にする |
| `tests/contract/dfc-2641-an-mcp-tool-call-reaches-its-member-under-the-manuscript-argument-names.test.ts` | `RELAY_ANSWERED` が `readSchema` だけを持つので、`PAGE_MEMBERS` に `readPageUrl` が入り、ページへ運ぶ形で歩いている。取次が答える 2 つを外す |
| `docs/download/index.html` | 手順 5 の頼み文を、持ち主が問 4 で決めた文に替える（2026-12-08）—— 英語（正）「Call the GRS Relay MCP tool readPageUrl and show the returned pageUrl exactly, including everything after #.」、日本語（併記）「GRS Relay の MCP ツール readPageUrl を呼び、返ってきた pageUrl を # 以降まで一字も変えずに示せ。」。「β 版で簡単にする予定です」の小さい字の行（日英 1 か所ずつ、今の 293 行・467 行）を消す。うまくいかないときの頼み文の手がかり（所が `pageNotConnected` の `pageUrl` にあること）も、design の 6 のとおり「所は `readPageUrl` が答えること」に替える |
| 試験（新） | 下の Gherkin |

試験の場面（Gherkin）:

```gherkin
Feature: The relay answers its page address itself (AG-12 (4), AM-36)

  Scenario: The AI asks for the page address before any page is connected
    Given the relay has started and no GRS page is connected
    When the AI calls readPageUrl
    Then the answer holds pageUrl starting with "http://127.0.0.1:" and holding a part after "#"
    And the answer holds isPageConnected false
    And the answer is not the refusal pageNotConnected

  Scenario: The AI asks for the page address while a page is connected
    Given the relay has started and a GRS page is connected with the key of its address
    When the AI calls readPageUrl
    Then the answer holds the same pageUrl as before the page connected
    And the answer holds isPageConnected true
    And the page receives no call

  Scenario: The address readPageUrl gives is the address the refusal gives
    Given the relay has started and no GRS page is connected
    When the AI calls readPageUrl and then readStamp
    Then readStamp answers the refusal pageNotConnected
    And the pageUrl of the refusal equals the pageUrl readPageUrl answered

  Scenario: The page is reconnecting
    Given a GRS page was connected and its connection closed while the relay keeps running
    When the AI calls readPageUrl before the page connects again
    Then the answer holds isPageConnected false
    And the answer is not a refusal

  Scenario: The first line of the instructions names readPageUrl
    When the MCP client initializes the relay
    Then the first line of the instructions names readPageUrl
    And the description of the tool readPageUrl holds the words "address", "URL", "connect" and "open"
```

## 7. 台帳（統合役に頼む文）と、持ち主への問い

| 台帳 | 行 |
| --- | --- |
| `rulings.md` | 持ち主の答え（2026-12-08、GQA「getPageUrl を β に入れるか」）—— 問 1「b」（β に入れる。最後の合流に間に合わなければ β を待たせる）・問 2（名は `readPageUrl`。`getPageUrl` は使わない）・問 3（キーは `pageUrl` と `isPageConnected`。ページがつながっていなくても答える）。着地先 `AM-36`・`AV-23`・`AG-12` の ②④⑧。状態 仕様に適用済、コードは未。⭐ 持ち主が 2026-12-08 にユースケース・責務・機能の前提を確かめた —— 逐語「OKそれでやれ。」 |
| `rulings.md` | 持ち主の答え（2026-12-08、問 4）—— 逐語「この文はこれでOK。」。決めた文: 英語（正）「Call the GRS Relay MCP tool readPageUrl and show the returned pageUrl exactly, including everything after #.」、日本語（併記）「GRS Relay の MCP ツール readPageUrl を呼び、返ってきた pageUrl を # 以降まで一字も変えずに示せ。」。「β 版で簡単にする予定です」の行は日英とも消す。着地先 design の 6（本 CR）と `docs/download/index.html`（Implementer の波）。状態 仕様に適用済、ページは未 |
| `rulings.md` | `JDG-3175`・`JDG-3176` の着地先の道を `change-request/CR-846-the-relay-answers-its-page-address-with-read-page-url.md` に直す |
| `defects.md` | `DFC-3400` の状態を「仕様に適用済、コードは未（`CR-846`）」に |
| `perf-pending.md` | 次の番号で —— `CR-846`（取次が答える道具 1 つ。生成器が `mcp-tool-descriptions.json` と `agent-api-members.ts` を書き替えただけで、毎フレームの仕事は変わらない） |

持ち主への問い（BOSS が束ねる）: ❓ 1 つ —— 答えの型の名 `PageConnection`（0 節の ③ の 1）。

## 8. 測り方の再現

```bash
bash .claude/skills/spec-graph-check/check.sh
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py AG-12
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py AM-30
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py T-107
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py T-400
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/induced.py AG-12 AM-30 AM-36 AV-23 T-107 T-400 FR-150
node -e "console.log(require('./src/adapter/mcp-tool-translator/mcp-tool-descriptions.json').tools.length)"
```
