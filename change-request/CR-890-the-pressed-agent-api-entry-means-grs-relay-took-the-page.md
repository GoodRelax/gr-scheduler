# CR-890 —— `Agent API` の押された見た目は「取次がページを受け入れた」を示す

> 状態: ⭐ **仕様を当てた（状態の表の行とコードは Implementer の波。6 節）** —— 2026-12-13、Projects の Designer のスレッド「押された見た目で接続済みを示す仕様を書く」（枝 `claude/project-thread-p10axn`、起点 develop `1a5a61da`）。
> 当てる裁定: `JDG-4646`（BGQA57 の問 8 の答え **a**、持ち主 2026-12-13）。
> 覆す裁定の当て方: `CR-869` の 1 節の 1（BGQA22 の問 3 の a の ①「押された見た目は有効を示す」）を、`JDG-4646` が覆した。
> 新しい ID: 表 T-237 の `EN-9`、`_assets/tbl-settings.md` の `S-647`。状態の表 T-296 の状態 `admitted` と出来事 `agentApi/relayLinkAdmitted` は、6 節が Implementer に渡す（規則 02 の 3.5）。
> CR の番号: BOSS が渡した（`CR-884`〜`CR-889` は使用中）。
> 待っている PR: PR 82（ダウンロードページの手順の文）は、本 CR が着地するまで合流しない。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の鎖（`rulings.md` を「AG-12」「IMPS-1068」「JDG-4646」「BGQA22」で引いた）

| 裁定・記録 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| `JDG-4646`（BGQA57 の問 8 の a） | 仕様を持ち主の手順の文に合わせる。`GRS` は、GRS Relay に繋がった後でだけ、ボタンを押された見た目にする。ページの「うまくいかないとき」の項も合わせる。Implementer の直しも要る | 本 CR が当てる |
| BGQA22 の問 3 の a の ①（`CR-869`） | 押された見た目は「有効」を示し、繋がっているかを示さない | `JDG-4646` が覆した。`AG-12` の ② の文を書き換える |
| BGQA22 の問 1 の a（`JDG-4525`） | 初めの試みが繋がる前に閉じたら、繋ぎ直さず、告げない | 変えない |
| `JDG-1028` | 接続の状態のための入口を足さない | 変えない —— 示すのは `IC-20` 1 つのままで、入口は足さない |
| `IMPS-1068`（`FR-065`） | `Agent API` が有効である間、有効であることを画面上に示す | 変えない —— 有効で繋がっていない間の示し方を同行に足す（③ の 1） |
| `IMPS-1118`（`FR-029`） | いま効いていることは塗りで示し、縁で示さない | 守る —— 有効で繋がっていない印は点であり、縁ではない |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`GL-008`（見たとおりに応える）。持ち主はダウンロードページの手順を「ヘッダーの Agent API ボタン を押します。押された見た目になればClaudeとGRSの接続は完了です。」と決めた（PR 82）。今の `GRS` は、取次への繋ぎ直しを待つ間も、取次に断られた後も、`IC-20` を押された見た目のままにする。そのため、手順の文を信じた人は、繋がっていないのに「完了」と読む。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1**（要求品質）と **R2**（規則の在り処が 1 つ）。

- R1（一貫性）: 「押された見た目＝繋がっている」にすると、`IMPS-1068`「有効である間、有効を示す」が、有効で繋がっていない間に破れる。破れたままでは、`FR-065` の理由（閉じたつもりで開いている状態を見分ける）が成り立たない。⇒ 有効で繋がっていない間の印を `IMPS-1068` に足した（③ の 1）。
- R1（検証可能性）: 「繋がった」の時点が無かった。WebSocket が開いた時点（表 T-296 の `linked`）では、取次はまだ鍵と版を照らしておらず、すぐ後に 1008 か 4000 で断ることがある。⇒ 取次がページを受け入れたと告げる文 `relayPageAdmitted` を足し、その時点を「繋がった」とした（③ の 2）。
- R2（OKPN/OMPV）: 足したデータの要素は `S-647`・`EN-9`・取次の文 `relayPageAdmitted` の 3 つである。`S-647` は点の径だけ（px の数 1 種類）を持ち、色は `S-153` を読むだけで、`S-153` に新しい意味を足さない（`S-153` は「注意」のまま）。`EN-9` の塗りの色 `S-183` は表 T-237 の 6 行と同じ「いま効いている」の意味で使う。`relayPageAdmitted` は「取次がこのページを受け入れた」の 1 つの意味だけを持ち、引数を持たない。`aria-pressed` の 3 つの値は、見た目の 3 つと 1 対 1 である。どれも OKPN・OMPV に反しない。
- R2: 「繋がっている間」の定義は `AG-12` の ② の 1 か所に置いた。`IMPS-1068`・表 T-237 の `EN-9`・取次の設計の 3.2 と 4 と 6 は、同行を名指すだけにした。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ✅ **有効で繋がっていない間の `IC-20` の見た目は、塗らずに、入口の枠の右上の角に `S-153`（注意の色）の点を描く（径 `S-647` = 6px、`S-235` を掛けて 4px）。** `JDG-4646` はこの間の見た目を決めていない。BGQA62 の問 1 で持ち主に問い、持ち主は「ボタンへの装飾は他に似たパターンが無かったっけ？なかったらこれでOK」と答えた（2026-12-13）。入口に点・バッジ・角の印を重ねる前例は仕様にもコードにも無い（入口の状態は塗り（表 T-237）と薄く描く（`IMPS-1108`）の 2 つだけ）と確かめたので、案 a に決まった。
   - 案 a（推奨）: 塗らず、右上に注意の色の点。
   - 案 b: 塗らず、印も無し —— 有効であることが見えず、`FR-065` の理由に反する。
   - 案 c: 薄い地で塗る（`S-214`） —— 「押された見た目」との境があいまいになり、ポインターが乗ったときの地（`IMPS-1117`）とも同じに見える。
2. ⭐ **「繋がった」の時点は、取次が通知 `relayPageAdmitted` で受け入れを告げた時とした。** 取次とページのあいだの文であり、MCP の道具・`Agent API` のメンバ・画面の語ではない（外に出る名ではない）。名は先にある `relayKeyPresented` に揃えた（`relay` ＋ 名詞 ＋ 過去分詞）。
3. ⭐ **Implementer は、同じ波で `agentApiVersion`（表 T-107 の `AM-1`）を上げる。** `AM-1` の版の規則（規則 10 の 30 行目）は呼び方の変更でだけ上げるとしていたので、取次とページの手続き（取次の設計の 3.2 の文）の変更も上げる理由に数えると書き足した（PR 97 の確かめの指摘 4）。上げないと、本 CR の前に作った同じ版の取次に本 CR の後のページが繋がり、受け入れの通知が来ないので、ボタンが押された見た目にならないまま残る。版を上げれば、その取次は版の違い（4000、`QN-18`）で断り、人をダウンロードページへ案内する。
4. ⭐ **状態の表 T-296 には状態を 1 つ（`admitted`）だけ足す。** `linked` と `relinked` のどちらからも、受け入れの通知で `admitted` へ移る。取次は受け入れた後には断らない（取次の設計の 3.2）ので、`admitted` で切れたときは断りの区別をせず、繋ぎ直しの待ちを初めから数える。今の `relinked` で「繋ぎ直せた後に切れた」ときと同じ数え方である（6 節）。
5. ❓ **支援技術へは、繋がっている間を `aria-pressed="true"`、有効で繋がっていない間と無効の間を `false` と渡し、有効で繋がっていない間は説明（`aria-description`）を添える案にした。** 初めの案の `mixed` は「一部押された」と読み上げられ、「有効だが未接続」が伝わらない（PR 97 の確かめの指摘 1）。`mixed` は外に出る値であり、問わずに決めてはならなかった。BGQA65 で持ち主に問う（GQA は `docs/development-records/owner-qa/goodrelax-qa-b65-agent-api-pending-voice.md`）。
6. ⭐ **表 T-237 に行 `EN-9` を足した。** 今の `IC-20` の塗りを受け持つ行は表 T-237 に無かった（`EN-2` は `FR-049` が表 T-202 の真偽値に作る切替の行であり、`Agent API` はそこに無い）。`IMPS-1119` は色を表 T-237 に従わせるので、行が無いと塗りの色を持つ所が無い。
7. ⭐ **ヘルプの語（`IC-20` の `hint`）は変えない。** 「Agent API を有効にする。もう一度押すと無効にする。」は、点が出ている間に押したときも正しい（押すと無効になる）。外に出る語を変えないので、語の裁定は要らない。
8. ⭐ **ダウンロードページの HTML（`docs/download/index.html`）は本 CR で直さない。** PR 82 が同じ所を直している。本 CR は、頁が持つことを取次の設計の 6 節に書くだけにした（1 節の 6・7）。
9. ⭐ **受け入れの前に切れた繋ぎ直しの試みは、版の違いを除き、断られたかどうかによらず 1 回に数える（PR 97 の確かめの指摘 5）。** 今の `relinked` は、断り以外で切れると数を 0 に戻す。受け入れを入れた後もそのままだと、開いてすぐ切れ続ける取次（受け入れの前に落ちる取次）へ数を 0 に戻し続け、`RS-90` に届かない。「繋ぎ直せた」は受け入れたことと定めた。
   `linked`（初めの試みで開き、受け入れの前）で断り以外で切れたときは、今のまま繋ぎ直しを初めから始める。`JDG-4525` の「繋がる前に閉じた」は開かなかった試みであり、開いた接続には当たらない。数を 0 から始めるのはこの 1 度だけで、その後の繋ぎ直しは上の数え方で `RS-90` に届く。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | 「押された見た目は有効を示し、繋がっているかを示さない」を、「押された見た目は、ページが取次に繋がっていることを示す」に書き換える | 表 T-035 の `AG-12` の ② | `docs/spec/spec-ch4-15.md` |
| 2 | 「繋がっている間」を、取次が受け入れを告げた時から、切れる時か `Agent API` が無効になる時までと定める | 同 | 同 |
| 3 | 有効で繋がっていない間は押された見た目にせず、`IMPS-1068` の印で有効を示す、を足す | 同 | 同 |
| 4 | 有効で繋がっている間は押された見た目、有効で繋がっていない間は塗らずに右上の点、無効の間は点を描かない、`aria-pressed` の 3 つ、を足す | 表 T-668 の `IMPS-1068` | `docs/spec/spec-ch4-15.md` |
| 5 | `IC-20` の塗りの行 `EN-9`（`S-183`）を足し、結びの「6 行」を「7 行」にする | 表 T-237 の `EN-9` | `docs/spec/spec-ch4-16.md` |
| 6 | 点の径 `S-647` を足す | 表 T-206 の `S-647` | `docs/spec/_source/settings.json` → `npm run gen:settings`（`_assets/tbl-settings.md`） |
| 7 | 取次が受け入れを `relayPageAdmitted` で告げる、ページはそれを受けて押された見た目にする、断る接続には告げない、を足す。文の例に 1 行足す | — | `docs/spec/_assets/design-mcp-relay.md` の 3.2・4 |
| 8 | 頁の手順の `IC-20` の段は「押された見た目になれば接続は完了」と書く。「うまくいかないとき」に、押された見た目にならず点が出たままのときの手当てを足す | — | 同 6 |
| 9 | 表 T-237 の行の並びを読む試験の期待に `EN-9` を足す | — | `tests/contract/fr-029-in-effect-is-filled-not-rimmed.test.ts` |
| 11 | PR 97 の確かめの指摘（2026-12-13）: 表 T-008 の `CHN-13` の運ぶ物に `relayPageAdmitted` を足す。`AG-12` の ② と取次の設計の 5 節に、「繋ぎ直せた」を受け入れと定め、受け入れの前に切れた繋ぎ直しを 1 回に数える文を足す。`IMPS-1068` の支援技術への渡し方を BGQA65 の案 a にする。規則 10 の `agentApiVersion` の行に手続きの変更を足す。6.1 の根拠を直す | `CHN-13`、`AG-12` の ②、`IMPS-1068` | `docs/spec/spec-ch1-3.md`・`docs/spec/spec-ch4-15.md`・`docs/spec/_assets/design-mcp-relay.md`・`docs/development-rules/10-versions.md` |
| 10 | レビューの指摘（2026-12-13）: `IMPS-1105` の縮尺の並びに `S-647` を足す。`IMPS-1068` に点の中心の位置（外形の右上の頂点から左と下へ径の半分）を書く。`IMPS-1119` から `IMPS-1068` の例外を指す。`AG-12` の ② の繋がっていない場面の括弧を例と明かし、`QN-18` を問うた後と、初めの試みが繋がる前に閉じた後を足す | 表 T-668 の `IMPS-1068`、表 T-680 の `IMPS-1105`・`IMPS-1119`、`AG-12` の ② | `docs/spec/spec-ch4-15.md`・`docs/spec/spec-ch4-16.md` |

### 1.1 要求の文（EARS）

`AG-12` の ② に足した文（置き換えた 1 文の後継）:

- `GRS` は、`IC-20` の押された見た目で、ページが取次に繋がっていることを示すこと。
- `GRS` は、ページが取次に繋がっている間を、取次がページを受け入れたと告げた時から、その接続が切れる時か `Agent API` が無効になる時までとすること。
- `Agent API` が有効でページが取次に繋がっていない間、`GRS` は、`IC-20` を押された見た目にしないこと。
- そのあいだ、`GRS` は、`Agent API` が有効であることを、表 T-668 の `IMPS-1068` の印で示すこと。

`IMPS-1068` に足した文:

- `Agent API` が有効でページが取次に繋がっている間、`GRS` は、`IC-20` を押された見た目（表 T-237 の `EN-9`）で描くこと。
- `Agent API` が有効でページが取次に繋がっていない間、`GRS` は、`IC-20` を塗らずに描き、径 `S-647` の点を `S-153` で描くこと。
- `GRS` は、点の中心を、入口の枠の外形の右上の頂点から左へ点の径の半分、下へ点の径の半分だけ入れた所に置くこと。
- `GRS` は、点の径に `S-235` を掛け、点を図形の上に重ねて描くこと。
- `Agent API` が無効の間、`GRS` は、点を描かないこと。
- `GRS` は、`IC-20` の押された状態を支援技術へ、繋がっている間は `true`、有効で繋がっていない間と無効の間は `false` と渡すこと。
- 有効で繋がっていない間、`GRS` は、`IC-20` のボタンに、`Agent API` が有効であり `GRS` がまだ GRS Relay に接続していないことを言う説明を添えること（BGQA65 の答えを待つ）。

`AG-12` の ② に足した文（PR 97 の確かめの指摘 5）:

- もし繋ぎ直しの試みで開いた接続が、取次の受け入れの前に切れた場合、`GRS` は、版の違いで断られたときを除き、断られたかどうかによらず、その試みを繋がらなかった 1 回に数え、残りの試みを続けること。
- 初めの試みで開いた接続が、取次の受け入れの前に断り以外の理由で切れたとき、`GRS` は、繋ぎ直しの試みを初めから始めること。

取次の設計の 3.2 に足した文:

- 鍵と 2 つの版が合い、まだページが繋がっていない場合、取次は、そのページを受け入れ、通知 `relayPageAdmitted` でページへ告げる。
- 取次は、断る WebSocket（鍵の違い・版の違い・2 つ目のページ）に `relayPageAdmitted` を告げない。

### 1.2 試験の場面（Gherkin）

```gherkin
Feature: The pressed Agent API entry means GRS Relay took the page (AG-12 (2), IMPS-1068, CR-890)

  Background:
    Given GRS Relay runs and serves the GRS page with a key in the URL fragment
    And the person opened that page

  Scenario: The entry looks pressed only after GRS Relay admits the page
    When the person presses the Agent API entry (IC-20)
    And the WebSocket to GRS Relay opens
    Then the Agent API entry is not filled
    And the Agent API entry shows the dot in the caution color (S-153) at its top right corner
    And aria-pressed of the Agent API entry is "false"
    And the Agent API entry carries the description that the Agent API is on and GRS is not connected to GRS Relay yet
    When GRS Relay sends relayPageAdmitted
    Then the Agent API entry is filled with S-183
    And the Agent API entry shows no dot
    And aria-pressed of the Agent API entry is "true"

  Scenario: A second tab is refused and never looks pressed
    Given another tab is already connected to GRS Relay
    When the person presses the Agent API entry in this tab
    And GRS Relay closes the WebSocket with code 1008 without relayPageAdmitted
    Then the Agent API entry is not filled
    And the Agent API entry shows the dot
    And GRS tells RS-90

  Scenario: The entry stops looking pressed while the page reconnects
    Given the Agent API entry looks pressed
    When the connection to GRS Relay closes
    Then the Agent API entry is not filled
    And the Agent API entry shows the dot
    When a retry opens and GRS Relay sends relayPageAdmitted
    Then the Agent API entry is filled with S-183

  Scenario: A retry that opens but closes before admission counts as a failed try
    Given the page is waiting to retry after 1 try
    When the next retry opens
    And the connection closes before GRS Relay sends relayPageAdmitted
    Then GRS counts that retry as a try that did not connect
    And the next wait is the third delay of the retry sequence

  Scenario: Every retry fails
    Given the Agent API entry looks pressed
    When the connection to GRS Relay closes
    And no retry connects
    Then GRS tells RS-90
    And the Agent API entry shows the dot
    And the Agent API stays enabled

  Scenario: A page with no relay address shows the dot, not the pressed look
    Given the person opened the public GRS page
    When the person presses the Agent API entry
    And the person closes the GRS Relay Connection Dialog (U-69) with Cancel
    Then the Agent API is enabled
    And the Agent API entry is not filled
    And the Agent API entry shows the dot

  Scenario: Turning the Agent API off removes both looks
    Given the Agent API entry shows the dot
    When the person presses the Agent API entry
    Then the Agent API is disabled
    And the Agent API entry is not filled
    And the Agent API entry shows no dot
    And aria-pressed of the Agent API entry is "false"

  Scenario: GRS Relay admits only a page it keeps
    Given no page is connected to GRS Relay
    When a page presents the right key and the same two versions
    Then GRS Relay sends relayPageAdmitted to that page
    When a second page presents the right key and the same two versions
    Then GRS Relay closes the second WebSocket with code 1008
    And GRS Relay sends no relayPageAdmitted to the second page
```

## 2. 影響（`impact.py` と `induced.py` で測った。7 節に再現の手順）

```
AG-12 を指す所             要求 4 件 / 参照 114 か所。どれも ①〜⑨ の番号か行を名指すだけで、② の押された見た目の文を写さない。替えない
誘導部分グラフの閉路       1 つ（大きさ 3）: AG-12 AG-14 RS-90 —— 直すのは AG-12 だけ。AG-14 の ⑥ と RS-90 は AG-12 の ② を名指すだけで、
                           押された見た目の文を写さない。読み合わせて、直さなくてよいと確かめた（AG-14 の ⑥ の「RS-90 を告げた後も有効のまま」は本 CR の後も正しい）
IMPS-1068                  仕様のオブジェクトではない（induced.py が種に取らない）。文を足した
表 T-237                   行を 1 つ足した。行の並びを読む試験 1 件の期待を直した（1 節の 9）
状態の表 T-296             本 CR では変えない（6 節を Implementer へ渡す）。原稿に行を足すと、契約の試験 7 ファイル 18 件が赤になると測った（6 節の 3）
外部契約（GRS JSON・MCP の道具・画面の語）  変わらない
Agent API の版（AM-1）      Implementer が上げる（③ の 3）
コード                     変わる —— Implementer の波（6 節）
```

## 3. 消すもの（旧 → 新）

| 消す文 | 置き場 | 後継 |
| --- | --- | --- |
| `GRS` は、`IC-20` の押された見た目で、`Agent API` が有効であることを示すこと（表 T-668 の `IMPS-1068`） —— 押された見た目は、取次に繋がっているかを示さない（繋ぎ直しを待つ間も、`RS-90` を告げた後も、有効である間は押された見た目のままである）。 | `AG-12` の ② | 1 節の 1〜3 |

## 4. 数（予測 → 実測）

測り方: `bash .claude/skills/spec-graph-check/check.sh` の 1 節の数を、当てる前（develop `1a5a61da`）と後で比べた。

| 数 | 予測 | 当てる前 | 当てた後 | 当たり |
| --- | --- | --- | --- | --- |
| tables | 変わらない | 400 | 400 | 当たり |
| figures | 変わらない | 30 | 30 | 当たり |
| rows | +2（`EN-9`・`S-647`） | 3617 | 3619 | 当たり |
| uids | 変わらない | 232 | 232 | 当たり |
| check.sh の赤 | 58（クラウドに `msedge` が無い）と 97（`EN-9` に実装がまだ無い） | 58 | 58 97 | 当たり —— 97 は `below-unbuilt: 388 > 387 held` で、Implementer の波が閉じる |

## 5. 台帳（統合役に頼む文）

| 台帳 | 行 |
| --- | --- |
| `rulings.md` の `JDG-4646` | 状態を「指示 —— 各席が当てる」から「仕様は当てた —— `CR-890`（PR を後で書く）。コードは Implementer の波（`CR-890` の 6 節）」へ。着地先に「表 T-035 の `AG-12` の ②、表 T-668 の `IMPS-1068`、表 T-237 の `EN-9`、`S-647`、`_assets/design-mcp-relay.md` の 3.2・4・6」を足す |
| `rulings.md`（新しい行） | BGQA62 の問 1 —— 持ち主の答え「ボタンへの装飾は他に似たパターンが無かったっけ？ なかったらこれでOK。 あったら再考しろ。」（2026-12-13）。前例は無いと確かめたので案 a（塗らず、右上に `S-153` の点、径 `S-647`）。状態「当てた —— `CR-890`（PR 93）」 |
| `rulings.md` の `JDG-4525` の隣の BGQA22 の問 3 の行 | 旧の状態に「① は `JDG-4646` が覆した（`CR-890`）」を足す |

## 6. Implementer へ渡すもの

### 6.1 状態の表 T-296（`docs/spec/_source/state-machines.json` の `xRegions[agentApi]` と `agentApiRelayLinkStateMachine`）

規則 02 の 3.5 により、原稿の行は読むコードと同じ巡で着地させる。次の行を足し、`npm run gen`（`machines`・`machines:types`）を回す。図 `fig-sm-agentApiRelayLinkStateMachine.svg` は draw.io と Graphviz が要るので、手元の PC で描き直す。

出来事（`relayLinkOpened` の次に置く）:

```json
{"key": "relayLinkAdmitted", "source": {"kind": "effectResult", "rows": ["AG-12"], "note": {"ja": "いまの WebSocket で、取次がページを受け入れたと告げた（`_assets/design-mcp-relay.md` の 4 の 4。CR-890）"}}, "carries": []}
```

状態（`relinked` の次に置く）: `admitted`、`{"carries": [], "evidence": ["AG-12", "FR-065"]}`。

⚠️ 根拠（`evidence`・`xEvidence`）には `IMPS-1068` を書かない —— 検査 83 は 4 字の頭（`IMPS-`）を受け付けない。下の遷移の根拠も `AG-12`・`FR-065` とする（PR 97 の確かめの指摘 3）。

遷移:

| 元 | 出来事 | 先 | ガード | 効果 | 注 |
| --- | --- | --- | --- | --- | --- |
| `linked` | `relayLinkAdmitted` | `admitted` | — | — | 取次が鍵と版を照らして受け入れた。`IC-20` を押された見た目にする（根拠 `AG-12`・`FR-065`） |
| `relinked` | `relayLinkAdmitted` | `admitted` | — | — | 繋ぎ直しを取次が受け入れた。`triesMade` を捨てる（根拠 `AG-12`・`FR-065`） |
| `admitted` | `relayLinkClosed` | `waitingToRetry` | — | — | 受け入れられた後に切れた。取次は受け入れた後には断らないので、断りの区別をしない。`triesMade` を 0 にする |
| `admitted` | `relayLinkCloseAsked` | `unlinked` | — | `closeRelayLink` | — |

`relinked` × `relayLinkClosed` の今の 4 行（版の違い・断りでない・断りで残りあり・断りで残りなし）を、次の 3 行に置き換える（③ の 9）:

| 元 | 出来事 | 先 | ガード | 効果 | 注 |
| --- | --- | --- | --- | --- | --- |
| `relinked` | `relayLinkClosed` | `unlinked` | `isRefusedForVersion` | `raiseRelayVersionQuestion` | 今のまま |
| `relinked` | `relayLinkClosed` | `waitingToRetry` | not `isRefusedForVersion` & `hasRetryLeft` | — | 受け入れの前に切れた繋ぎ直しは、断られたかどうかによらず、繋がらなかった 1 回に数える。`triesMade` を運ぶ |
| `relinked` | `relayLinkClosed` | `unlinked` | not `isRefusedForVersion` & not `hasRetryLeft` | `raiseNotice`（`RS-90`） | — |

`linked` × `relayLinkClosed` は今のまま（③ の 9）。
⚠️ 試験 `tests/contract/state-machine-agent-api.contract.test.ts` の「繋ぎ直した接続がまた切れたら、1 秒から数え直す。」は、`OPENED` の後に受け入れ（`relayLinkAdmitted`）を挟む形に直す。題の文は取次の設計の 5 節に残してある。

受け流す（`ignore`）: `unlinked`・`opening`・`waitingToRetry`・`retrying` × `relayLinkAdmitted`、`admitted` × `relayLinkOpenAsked`・`relayLinkOpened`・`relayRetryDelayPassed`・`relayLinkAdmitted`。

### 6.2 コード

- 取次（`src/framework/mcp-relay-server/mcp-relay-server.ts` の `presentKey`）: `state.page = link` の後に、`{"jsonrpc":"2.0","method":"relayPageAdmitted","params":{}}` を送る。断る 3 つの道では送らない。
- ページ（`src/framework/single-html-shell/agent-api-relay-link.ts`）: いまの WebSocket で `relayPageAdmitted` を受けたら、`agentApi/relayLinkAdmitted` を送る。前の WebSocket の文は受け流す。
- 入口（`src/adapter/screen-renderer/app-header-items.ts` の `AGENT_API_ENTRY`）: 押された見た目は「`Agent API` が有効で、`agentApiRelayLinkStateMachine` が `admitted`」の間だけにする。有効で `admitted` でない間は点（`S-647`、`S-153`）と `aria-pressed="mixed"` にする。`CommandState` の `isPressed` は真偽値なので、3 つの状態を運ぶ形は Implementer が決める。
- `S-647` を生成器の群に足し、生成された定数の名で読む（規則 02 の 3.5 の後半）。
- `agentApiVersion` を上げ、`tests/contract/cr-822-a-call-shape-change-raises-the-agent-api-version.contract.test.ts` の対を 1 つ足す（③ の 3）。
- 1.2 の場面を試験にする。

### 6.3 測ったこと（原稿に 6.1 を足したとき）

6.1 を原稿に足して `npm run gen` を回し、`npx vitest run tests/contract` を走らせた。`Test Files 7 failed | 531 passed (538)`、`Tests 18 failed | 57535 passed`。赤は、状態の表を読む契約の試験（`state-machine-agent-api` の 6 件、`cr-767-guard-conditions-entry-exit-and-figures` の 2 件、ほかの 4 つの領域の直交の試験 10 件）であり、どれもコードが新しい出来事を知らないことによる。そこで原稿の行は本 CR から外し、6.1 に写した。`machines` は図の描き直しで止まった（クラウドに draw.io と Graphviz が無い）。

## 7. 測り方の再現

```bash
bash .claude/skills/spec-graph-check/check.sh
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py AG-12
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py IMPS-1068 T-237
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/induced.py AG-12 IMPS-1068 T-668 T-296 T-237 EN-9 S-647 S-153 AG-14 RS-90
grep -n "AG-12\|IMPS-1068\|JDG-4646" docs/development-records/rulings.md
grep -rn "繋がっているかを示さない" docs/spec tests src
```
