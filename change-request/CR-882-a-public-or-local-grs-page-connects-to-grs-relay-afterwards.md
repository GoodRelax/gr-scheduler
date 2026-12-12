# CR-882 —— 公開の GRS と手元の GRS.html を、文書を開き直さずに後から GRS Relay に接続する

> 状態: ⭐ **仕様を当てた（状態機械の原稿とコードはまだ）**。2026-12-12、Projects の Designer のスレッド「公開の GRS を後から Relay につなぐ仕様を書く」（枝 `claude/project-thread-ex41vt`、起点は PR #65 の枝 `claude/project-thread-cmodc1` の `3f0a228b` —— その親は develop `71ec8fc5`）。
> 当てる仕事: 計画のタスク 796 の「A」—— github.io や file:/// で開いた GRS の `IC-20` の窓に、AI が `readPageUrl` で答えた `pageUrl` を貼って GRS Relay に接続する。文書は開き直さない。持ち主が A を β に入れると決めた（2026-12-12、チャット「後から Relay につなぐを β に入れる」）。
> 持ち主の裁定: BGQA43（`/mnt/project-files/b-relay-attach/goodrelax-qa-bxx-relay-attach.md` の問 3〜6）—— 問 3 a（`PO-7` に `ws://127.0.0.1:*` を足す、`CN-6` の注も）、問 4 b（取次の origin・`https://goodrelax.github.io`・`null` を受ける。会社用の GRS は会社専用に作る）、問 5 a（繋ぐときに `agentApiVersionUtc` と `schemaVersion` を比べ、違えば断って告げる）、問 6 a（窓と知らせの言葉は案のとおり）。
> PR #65（`CR-880`）の上に積んだ —— `AG-12` の ④ と `design-mcp-relay.md` の 3.1・5・7 を同じ所で直すので、ぶつかりを無くすためである。統合役は PR #65 を先に、本 CR を後に取り込む。
> 新しい ID（2026-12-12 01:30 UTC に、本枝の起点 `3f0a228b` と、開いている PR #64・#66・#67・#68 の枝の差分で測った。`retired.py` も引いた）:
> 表 T-035 の `AG-14`（`AG` は `AG-1`〜`AG-12`、`AG-11` は退役。`AG-13` は `docs/review/inventory/A04-decided-discarded.md` が昔の別の意味で使ったので飛ばした —— 02 の 2.6「古い名前を別の用語に使い回さない」）、表 T-103 の `U-69`（最大は `U-68`）、表 T-233 の `RS-99`・`RS-100`・`RS-101`（最大は `RS-98`）、`EP-25`（最大は `EP-24`）。
> 測った命令: `grep -ohE "\bAG-[0-9]+[a-z]?\b" -r docs/spec | sort -u`、`grep -ohE "\bU-[0-9]+\b" -r docs/spec | sort -t- -k2 -n -u | tail -1`（`RS`・`EP` も同じ）、`git diff origin/develop...origin/<枝> | grep -oE "\b(AG-1[1-9]|U-69|RS-99|RS-10[0-9]|EP-25)\b"`（どの枝にも無い）。
> CR の番号: `change-request/` の最大は `CR-878`、開いている PR が `CR-879`（#64）・`CR-880`（#65・#68）・`CR-881`（#67）を使う（`gh api "repos/GoodRelax/gr-scheduler/pulls?state=open"`、2026-12-12 01:05 UTC）ので `CR-882` とした。
> 触ってよいファイル: 本書、`docs/spec/spec-ch6-7.md`（`PO-7`）、`docs/spec/spec-ch1-3.md`（`CN-6`・`CHN-13`）、`docs/spec/spec-ch4-15.md`（`AG-12` の ① ② ⑦、`AG-14`）、`docs/spec/spec-ch4-09.md`（`UZ-13`）、`docs/spec/spec-ch4-14.md`（`EP-25`）、`docs/spec/spec-ch4-13.md`（`FR-020` の後の文の「表 T-103 の 65 行」を 66 行に —— 検査 9 が数を照らす）、`docs/spec/_assets/design-mcp-relay.md`（1・3.1・3.2・4・5・7）、`docs/spec/_source/glossary-tables.json`（`U-69`）、`docs/spec/_source/glossary.json`（1 語）、`docs/spec/_source/notice-reasons.json`（`RS-99`〜`RS-101`）、`docs/spec/_source/display-words.json`（理由 3 つの語と窓の語）、`tools/generate_display_words.py`（窓の語の群を 1 つ）、`docs/development-records/changelog.md`（1 行）・`docs/development-records/test-inventory.md`（生成）、それらから `npm run gen` が書く生成物（`source-relations.json` を含む）、表 T-233 と辞書の数と対を押さえる試験 3 ファイル（`cr-712-…`・`t-233-reason-words-tell-the-row…`・`display-words.contract…`）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の鎖（`rulings.md` を「origin」「null」「connect-src」「PO-7」「Local Network」「版の食い違い」で引いた）

| 裁定・記録 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| BGQA43 の問 3〜6（持ち主、2026-12-12） | 上の 4 つ | 本 CR はそのまま当てた。台帳の行は統合役が書く（7 節） |
| `CR-613` の守り（`design-mcp-relay.md` の 7「`Origin` が `null` の接続も断る」） | 持ち主に問わずに決めた守り | ⚠️ 本 CR が覆す。持ち主が問 4 で `null` を受けると決めた。守りは鍵が持つ（3 節） |
| `PO-7` の「ほかの取得元を足さない」 | 公開の GRS の CSP を `'self'` に限る | 問 3 a が `ws://127.0.0.1:*` だけを足すと決めた。「ほかを足さない」は残す |
| design の 3.1「版の食い違いを繋ぐときに比べる道は作らない」 | 取次が配るページは同じ版なので比べない | 問 5 a が覆す。取次が繋ぐときに比べる |
| `JDG-3175` / `CR-846`（`readPageUrl`） | AI が `pageUrl` を答える | 窓の説明は `readPageUrl` と `pageUrl` の名で人に頼ませる（問 6 a） |
| `CR-880`（PR #65、`openPageInBrowser`） | 取次が既定のブラウザーでページを開く | 本 CR は別の道を足すだけで、`AM-37` を変えない |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`CH-8`（人の画面と同じ操作を、PC の中だけで待ち受ける取次を通して、AI エージェントへ開く）を前へ進める。いまは、取次と繋がるのは取次が配ったページだけであり、公開の GRS や手元の GRS.html で文書を開いて作業していた人は、AI と作業したくなったら、取次のページを開き直して文書を開き直すほかない。開き直すまでの編集は、保存し忘れると失われる。本 CR の後、人は `IC-20` を押し、出た窓に AI から受けた `pageUrl` を貼るだけで、開いている文書のまま AI と作業できる。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1**（要求品質）、**`R2`**（規則の在り処が 1 つ、Naming、互換性）、外に出る文の決まり（代名詞を使わず指す物の名を書く・主語と動詞・受け身）、用語集、`docs/development-rules/user-wording.md`。

- 出たこと（`R2`、在り処）: 窓の規則は新しい行 `AG-14` が 1 か所で持つ。取次の origin と版の規則は `AG-12` の ⑦、繋ぎ直しと告げ方は `AG-12` の ② が持つ。design は組み方（最初の文の鍵・閉じる符号 4000・3 つの origin の照らし方）だけを持ち、行を指す。窓の語は `display-words.json` だけが持ち、仕様の文は群の名 `relayConnectionDialog` で指す。
- 出たこと（R1、検証可能性）: 「窓を立てる・立てない」「形に合う・合わない」「初めの試みが開く前に閉じたら `RS-100`」「閉じる符号 4000 なら `RS-101` で繋ぎ直さない」を、6 節の Gherkin で確かめられる形にした。Local Network Access の許可を求めるかはブラウザーが決めるので要求にせず、手元の実機で測る（`AG-14` の末尾の ⚠️、6 節）。
- 出たこと（R1、曖昧さ）: 「取次のアドレスの形」を `http://127.0.0.1:<口>/#<鍵>`（口は 1〜65535 の 10 進、`/` は無くてもよい、鍵は空でない）と書き切った。`localhost` は受けない —— `PO-7` が `127.0.0.1` だけを許し、取次の `pageUrl` も `127.0.0.1` で書く。
- 出たこと（`R2`、互換性）: 取次とページのあいだの最初の文（`relayKeyPresented`）に鍵を 2 つ足した。古いページ（2 つの版を送らない）は版の違いとして断る。取次が配るページは取次と同じ組み立てなので、取次から開く道は変わらない。`Agent API` の呼び方（表 T-107・表 T-400）も、`GRS JSON` も変わらないので、`Agent API` の版は上げない。
- 出たこと（Naming）: 新しい内部の名は、面 `U-69` の用語集の名 `Relay Connection Dialog`（`GRS Relay 接続ダイアログ`）、窓の語の群 `relayConnectionDialog`（部分 `title`・`addressLabel`・`addressHint`・`connect`・`cancel`）、最初の文の鍵 `agentApiVersionUtc`・`schemaVersionUtc`（メンバ `AM-1`・`AM-2` と同じ名、OKPN）。面の名は `Watermark Unlock Dialog`・`Difference Review Dialog` と同じ「何の＋Dialog」の形。用語集の名は画面に出ない（画面の題は窓の語の `title`）。
- 出たこと（外に出る文）: 窓と知らせの言葉は BGQA43 の問 6 の案のとおり（持ち主の裁定）。英語の `RS-101` だけは問 5 の文から起こした訳であり、裁定を取る（7 節の ❓）。どの文も `it`・`this`・`they` を使わず、`GRS Relay`・`pageUrl`・`アドレス` と名で書いた。UW-10（接続する / connect）・UW-11（GRS Relay）・UW-1（ダウンロードする）・UW-2（ダウンロードページ）に合う。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **窓は `IC-20` が「無効 → 有効」に変わる押しで立て、`Agent API` は窓を閉じても有効のままにした（`AG-14` の ① ④）。** 今も公開のページで `IC-20` を押すと、ページの中の `Agent API`（`CHN-5`）が有効になる。窓を足しても、その振る舞いを変えない。別の案（窓で「接続する」を押すまで有効にしない）は、今の振る舞いを変えるので採らなかった。
2. ⭐ **記憶（`IMPS-1069`）から有効になった起動では窓を立てない。** 人が押していないのに窓が立つと、開くたびに窓が出て邪魔になる。窓を出したい人は `IC-20` を 2 度押す（`AG-14` の ① の ⚠️）。
3. ⭐ **貼ったアドレスはブラウザーにも文書にも書かず、ページの URL も書き換えない（`AG-14` の ③）。** 取次は起動ごとに口と鍵を変えるので、覚えても次に役立たない。URL の断片に鍵を書くと、開き直したページが止まった取次の古い鍵で繋ぎに行く。
4. ⭐ **窓で渡したアドレスへの初めの試みが開く前に閉じたら、`RS-100` を告げる（`AG-14` の ⑤）。** URL の断片の鍵の試みでは今どおり告げない（`AG-12` の ②）。人が自分で「接続する」を押したのに黙ると、何も起きなかったように見える。
5. ⭐ **版の違いは、閉じる符号 4000 で知らせる（design の 3.2・5）。** ページが鍵の違い（1008）と版の違いを見分け、`RS-90` ではなく `RS-101` を告げるためである。4000 は WebSocket の決まりがアプリに任せる符号の初めである。
6. ⭐ **版の照合は 2 つの版のどちらかが違えば断る。片方だけを比べる案は採らなかった。** `agentApiVersionUtc` が違えば道具の一覧（表 T-107）が違い、`schemaVersionUtc` が違えば `readSchema` の答えが違う。どちらも AI が読んだ形とページの受ける形を食い違わせる。
7. ⭐ **入力欄の文字は伏せない（`AG-14` の ②）。** 人は AI の会話から写したアドレスを、貼った後に目で確かめる。鍵は AI の会話にも出ており、伏せても守りは増えない。
8. ⭐ **窓のボタンに 表 T-109 の行を与えない（`WM-7` と同じ）。** 語は `display-words.json` の群が持つ。
9. ⭐ **窓には `×`（`IC-52`）を付けない。** `Watermark Unlock`（`U-60`）と同じく、「キャンセル」と `Esc` で閉じる。`IC-52` の行を変えずに済む。
10. ⭐ **新しい場面の行（`SCN-`）は仕様に足さず、Gherkin を 6 節に置いた。** `CR-846`・`CR-880` の形。
11. ⭐ **状態機械の原稿（`state-machines.json`）は本 CR で直さず、6 節に升を書いて実装の波に渡した。** 02 の 3.5（原稿の行と、それを読むコードを同じ波で着地させる）—— 原稿に出来事と升を足すと、生成した型が変わり、読むコードが無いまま型検査と状態機械の網羅の試験が赤くなる。
12. ⭐ **取次の MCP の案内（`mcpInstructions`）とダウンロードページの手順は本 CR で変えない（4 節）。** 窓の説明が、AI に `readPageUrl` を呼ばせて `pageUrl` を貼るよう人に言うので、AI の側は今の案内で足りる。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | CSP に `ws://127.0.0.1:*` を足す。`localhost`・`wss:`・`http:` を足さないと書く | 表 T-232 の `PO-7` | `docs/spec/spec-ch6-7.md` |
| 2 | 外へ通信しないことの注に、`127.0.0.1` の WebSocket と窓の道を足す | 表 T-003 の `CN-6` | `docs/spec/spec-ch1-3.md` |
| 3 | 経路の「どこから」に、公開の GRS と手元のファイルのページを足す | 表 T-008 の `CHN-13` | 同 |
| 4 | ① に窓の道、② に「窓でアドレスを渡すまで試みない」「版の違いは `RS-101` で繋ぎ直さない」、⑦ に 3 つの origin・`null` の守り・版の照合 | 表 T-035 の `AG-12` | `docs/spec/spec-ch4-15.md` |
| 5 | 新しい行: 窓を立てる・置くもの・形の照合・キャンセル・初めの試みの失敗・繋いだ後 | 表 T-035 の `AG-14` | 同 |
| 6 | 新しい行: 窓の面 | 表 T-103 の `U-69` | `glossary-tables.json`（生成: `tbl-glossary.md`）、`glossary.json`（1 語） |
| 7 | 新しい理由 3 つ: 形に合わない・初めの試みが開く前に閉じた・版の違いで断られた | 表 T-233 の `RS-99`・`RS-100`・`RS-101` | `notice-reasons.json`（生成: `tbl-notice-reasons.md`・`notice-values.ts`）、`display-words.json` |
| 8 | 窓の語の群 `relayConnectionDialog`（題・入力欄の名・説明・2 つのボタン） | — | `display-words.json`、`tools/generate_display_words.py`（生成: `src/adapter/screen-renderer/display-words.json`） |
| 9 | 面の前後に `U-69` を足す | 表 T-337 の `UZ-13` | `docs/spec/spec-ch4-09.md` |
| 10 | エクスポートの絵に描かない | 表 T-076 の `EP-25` | `docs/spec/spec-ch4-14.md` |
| 11 | 1 に窓の道、3.1 の「版を比べない」を「比べる」に、3.2 に最初の文の 2 つの版と 3 つの origin、4 の 3・4、5 に窓の初めの試みと閉じる符号 4000、7 に 3 つの origin と `null` の守り | — | `docs/spec/_assets/design-mcp-relay.md` |
| 12 | 変更履歴に 1 行 | — | `docs/development-records/changelog.md` |

## 2. 影響（`impact.py` と `induced.py` で測った。8 節に再現の手順）

```
誘導部分グラフ（AG-12 PO-7 CN-6 CHN-13 IC-20 FR-065 FR-150 FR-064 U-60 RS-90 T-296 S-99g）: 閉路 1（大きさ 3: AG-12 FR-150 RS-90）
  → 当てる前に測った。RS-90 の行は変えない。AG-12 と、新しく AG-12 ↔ AG-14 ↔ RS-99/RS-100/RS-101 ↔ U-69 の
    小さな閉路（値の行と規則の行の作法）ができるので、AG-12・AG-14・RS-99〜101・U-69 を 1 つの計画で 1 度に書いた（02 の 1 の 3）
当てた後の誘導部分グラフ（AG-12 AG-14 U-69 RS-99 RS-100 RS-101 PO-7 FR-150）: 閉路 1（大きさ 7: AG-12 AG-14 FR-150 RS-100 RS-101 RS-99 U-69）
  → 予測どおり。7 つとも同じ 1 度の編集で書いた
impact.py PO-7: 参照 3（1.9 の CN-6、2.3 の CHN-13、design の 3.2）—— 3 つとも本 CR で直した
impact.py AG-12: 要求 1（FR-150）、参照 93（1.9・2.2・2.3・2.4・5.2・5.3・6.1、design の 1〜7）
impact.py IC-20: 要求 3（FR-064・FR-150・FR-036）、参照 13（design の 4・6、tbl-settings の 8、T-296 の出来事）
impact.py FR-065: 要求 8（UC-012・FR-087・FR-153・FR-064・FR-365・FR-150・FR-076）、参照 37
impact.py U-60（窓の手本）: 要求 4（FR-152・FR-020・FR-080・FR-040）、参照 19（5.3、A.3 の OPQ-8、状態機械）
  → U-69 を足す所: FR-152 の UZ-13（足した）、FR-080 の EP 表（EP-25 を足した）、状態機械（6 節で実装の波に渡す）、
    S-99g の「面」（S-99g は面を列挙しないので変えない）、IN-4（面を列挙しないので変えない）
impact.py S-99g: 要求 8、参照 29 —— 列挙は UZ-13 だけ
impact.py CN-6: 要求 5（FR-051・FR-361・FR-369・FR-036・NFR-004）、参照 10 —— CN-6 の本文（実行時に外部へ通信しない）は変えず、注だけを足した
外部契約: GRS が配る HTML の CSP が変わる（connect-src に 1 つ足す）。取次とページのあいだの最初の文に鍵が 2 つ増える
          （版の照合）。Agent API の呼び方・GRS JSON・MCP の道具は変わらない → Agent API の版は上げない。
生成: tbl-glossary.md（U-69）・tbl-notice-reasons.md（RS-99〜101）・tbl-row-id-prefixes.md（AG・EP・RS・U の数）・
      notice-values.ts の生成の区画・src/adapter/screen-renderer/display-words.json・icon-roster.json（U-69 の名）・
      source-relations.json・用語集の見直しの 2 つ
```

⚠️ 届いた行ごとに `rulings.md` を引いた（02 の 1「測るときの注意」）: `null` を断る守りは裁定ではない（`CR-613` が持ち主に問わずに決めた）。`IMPS-1069`（`Agent API` の有効化をオリジンごとに記憶する）とは、`AG-14` の ① の「記憶から有効にしたときは窓を立てない」で食い違わない。`FR-029`（入口を足さない）とは、窓が `IC-20` の押しから立つ面であり、新しい入口のアイコンではないので食い違わない。`AG-12` の ② の「繋がっていることを示す入口を足さない」も保つ —— 窓は繋ぐときに 1 度だけ立ち、繋がりを示し続けない。

⚠️ PR #68（`CR-880` のコード）・#64（`CR-879`）・#67（`CR-881`）も `spec-ch4-15.md` を直している。本 CR が直すのは `AG-12` の ① ② ⑦ と新しい `AG-14` の行だけで、#65 が直した ② の 1 文と ④ には触れない。

## 3. 消すもの（旧 → 新）

| 旧 | 新 |
| --- | --- |
| `PO-7` の値「`'self'`」 | 「`'self' ws://127.0.0.1:*`」 |
| `CN-6` の注「ページが繋げる先は、内容セキュリティ方針が同じ origin に限る」 | 「同じ origin と、同じ PC の `127.0.0.1` の WebSocket に限る」＋窓の道 |
| `AG-12` の ②「URL の断片に鍵が無いページと、口（host）が無いページでは、初めの試みもしないこと —— 公開のページや手元のファイルで `IC-20` を押しても、試みは起きない」 | 「人が `AG-14` の窓でアドレスを渡すまで、初めの試みもしないこと —— `IC-20` を押しただけでは試みは起きない」 |
| `AG-12` の ⑦「取次が配ったページの origin だけを受けること」 | 「3 つの origin（取次の origin・`https://goodrelax.github.io`・`null`）だけを受けること」＋版の照合 |
| design の 3.1「版の食い違いを繋ぐときに比べる道は作らず」 | 「取次は繋ぐときにページの版を比べ、違えば断る」 |
| design の 7「⛔ `Origin` が `null` の接続も断る」 | 「⚠️ `Origin` が `null` の接続も受ける —— 守りは鍵」 |

## 4. 範囲の外

- 取次の MCP の案内（`mcpInstructions`）・`pageNotConnected` と `RS-90` の文 —— 「開き直す」と言うままにする。窓の道を足すかは、使ってみてから持ち主が決める。
- ダウンロードページ（`docs/download/index.html`）の手順 —— 窓の道を案内するかは、ページの文を持ち主が決めてから design の 6 と一緒に直す。
- ヘルプ（`FR-036`）の `IC-20` の説明 —— 今の「Agent API を有効にする。もう一度押すと無効にする。」のままにする。
- 会社のサーバーが配る `GRS HTML` から取次へ繋ぐこと —— 会社用の形は会社が作る（BGQA43 の問 4）。
- Edge と Chrome の Local Network Access の許可の出方と、手元のファイルのページでの振る舞い —— 手元の PC の検証の段で測る（6 節）。

## 5. 数（予測 → 実測）

測り方: `PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/md-checks.py .` の最後の行と、`tbl-row-id-prefixes.md` の行数の欄を、当てる前（`3f0a228b`）と後で比べた。

| 数 | 予測 | 当てる前 | 当てた後 | 当たり |
| --- | --- | --- | --- | --- |
| tables | 変わらない | 400 | 400 | 当たり |
| figures | 変わらない | 30 | 30 | 当たり |
| rows | +6（`AG-14`・`U-69`・`RS-99`・`RS-100`・`RS-101`・`EP-25`） | 3607 | 3613 | 当たり |
| uids | 変わらない | 232 | 232 | 当たり |
| 接頭辞ごとの行（`AG` / `EP` / `RS` / `U`） | +1 / +1 / +3 / +1 | 12 / 24 / 86 / 65 | 13 / 25 / 89 / 66 | 当たり |
| 窓の語の群（`display-words.json` の部分） | +5 | 0 | 5 | 当たり |

## 6. 継ぎ目（状態機械の原稿とコード）と試験 —— 別の席（Implementer）に回す

⚠️ **本 CR の後、窓はまだ立たず、取次はまだ 3 つの origin も版も照らさない。** 理由の行（`RS-99`〜`RS-101`）と窓の語は生成されるが、読むコードがまだ無い。
⚠️ `npm run typecheck` の赤は PR #65 から受け継いだ 1 件（`OPEN_PAGE_IN_BROWSER`、TS6133）だけであり、本 CR は増やさない。
⚠️ 試験 `display-words.contract.test.ts` は、窓の語の 5 つを「どのフレームも窓を立てない」として名で外している（`drop`）。実装の波は、その外しを消し、窓を立てるフレームで 5 つの語が描かれる場所（`place`）に替える。
⚠️ 検査 97（R1b の追跡の穴）は、`AG-14` と `EP-25` が実装も試験も持たないので 387 → 389 で赤い。実装の波で戻る。基準線は統合役が持つので、本 CR は動かしていない。
⭐ Implementer は本 CR の枝から切る。下の状態機械の升は、02 の 3.5 のとおり、`docs/spec/_source/state-machines.json` に、読むコードと同じ波で書く（`npm run machines` で 表 T-296 と 表 T-280 の面の表へ刷る）。

### 6.1 状態機械の升（実装の波で `state-machines.json` に書く）

| 領域・ステートマシン | 足すもの |
| --- | --- |
| `screen` の新しい出来事 `screen/relayConnectionAsked` | 副作用の結果（`storeAgentApiEnabling` の後、`IC-20` の押しで `Agent API` が無効から有効になり、ページの URL が断片に鍵を持たないか口を持たないとき、シェルが送る —— `agentApi/relayLinkOpenAsked` と同じ作り）: `AG-14` の ①。運ぶ値は無い。⭐ 出来事は 1 つの領域にしか届かず、ガードの `in` も同じ領域に限るので、`agentApi` の出来事で `openSurface` を動かさない（Implementer の指摘、2026-12-12）。記憶から有効にした起動（`rememberedEnablingLoaded`）では送らない |
| `agentApi` の出来事 `agentApi/relayLinkOpenAsked` | 運ぶ値 `isAimedByDialog`（`AG-14` の ③。窓で渡したアドレスへ繋ぐか） |
| `agentApi` の出来事 `agentApi/relayLinkClosed` | 運ぶ値 `isRefusedForVersion`（`AG-12` の ⑦。閉じる符号が 4000 か） |
| `agentApiRelayLinkStateMachine.opening` | 運ぶ値 `isAimedByDialog` |
| 升 `opening` × `relayLinkClosed` | → `unlinked` [`isAimedByDialog`] / `raiseNotice`（`RS-100`）（`AG-14` の ⑤）<br>→ `unlinked` [not `isAimedByDialog`]（今のまま。告げない） |
| 升 `linked`・`retrying`・`relinked` × `relayLinkClosed` | 今の枝より先に → `unlinked` [`isRefusedForVersion`] / `raiseNotice`（`RS-101`）（`AG-12` の ②。繋ぎ直さない） |
| `openSurface` の面 | `surfaceName` の値に `U-69` を足す。ガード `isRelayConnectionSurface`（`openSurfaceStateMachine.surfaceName == 'U-69'`） |
| 升 `openSurface` の閉 × `screen/relayConnectionAsked` | → 開（`U-69`）（`AG-14` の ①）。開いている面があれば差し替える（`S-99g`、`U-60` と同じ升の形） |
| 新しい出来事 `relayConnectionAnswered`（入力: `U-69` の 2 つのボタン。運ぶ値 `isProceeding`） | [`isRelayConnectionSurface` & `isProceeding`] / `checkRelayAddress`（シェルが入力欄の文字を照らす）<br>[`isRelayConnectionSurface` & not `isProceeding`] → 閉（`AG-14` の ④） |
| 新しい出来事 `relayAddressMatched`（副作用の結果） | → 閉 / シェルが宛先を窓のアドレスに据え、`relayLinkCloseAsked` と `relayLinkOpenAsked`（`isAimedByDialog` 真）を送る（`AG-14` の ③） |
| 新しい出来事 `relayAddressMismatched`（副作用の結果） | → 自己（開いたまま）/ `raiseNotice`（`RS-99`）（`AG-14` の ③） |
| 升 `agentApiEnablingStateMachine.enabled` × `agentApiEntryPressed` | 今の升のまま。シェルは窓で渡された宛先を捨てる（`AG-14` の ⑥） |

### 6.2 コード

| 置き場 | 直すこと |
| --- | --- |
| `vite.config.ts` | `connect-src 'self' ws://127.0.0.1:*`（`PO-7`） |
| `src/framework/mcp-relay-server/mcp-relay-server.ts` | `upgradeRefusalOf` の origin の照らしを 3 つ（`state.origin`・`https://goodrelax.github.io`・`null`）に。`relayKeyPresented` の `params` の `agentApiVersionUtc`・`schemaVersionUtc` を取次の版（生成の定数）と比べ、違うか無いときは閉じる符号 4000 で閉じる。`warn` の記録を 1 行（版は書いてよい、鍵は書かない） |
| `src/framework/single-html-shell/agent-api-relay-link.ts` | `aimAt` が窓のアドレスも受ける形（URL の断片の鍵か、窓で渡した口と鍵）。最初の文に 2 つの版を足す。close の符号 4000 を `isRefusedForVersion` で送る。アドレスの形の照らし（純粋な関数） |
| 窓（`open-modals.ts`・`open-modals-drawing.ts`・`field-editing.ts`） | `U-60` と同じ形の面 —— 題・入力欄（伏せない、`type="text"`）・説明・2 つの語のボタン。語は `display-words.json` の `relayConnectionDialog` |
| 試験 | 下の Gherkin。取次の試験は `ws` の客で `Origin` を変えて繋ぐ |
| 手元の PC で確かめる（統合役か持ち主） | ① github.io に載せる前に、`https` の別の origin（手元の静的サーバーの `https` か、組み立てた `GRS.html` を `file:///` で開く）から Edge と Chrome で繋ぎ、Local Network Access の許可の出方と、断ったときに `RS-100` が出ることを測る ② `file:///` で Edge が `Origin: null` を送ることを測る ③ 版の違う取次（1 つ前の組み立て）へ繋ぎ、`RS-101` が出ることを測る |

### 6.3 試験の場面（Gherkin）

```gherkin
Feature: A GRS page without a relay key connects to GRS Relay afterwards (AG-14, AG-12 (2) (7), PO-7)

  Scenario: Pressing IC-20 on the public page opens the dialog
    Given a GRS page whose URL holds no "#" part, with a document open
    And the Agent API is disabled
    When the person presses IC-20
    Then the Agent API is enabled
    And the Relay Connection Dialog (U-69) is open with the words of relayConnectionDialog
    And the page makes no attempt to connect to GRS Relay

  Scenario: The page that GRS Relay served does not open the dialog
    Given the GRS page that GRS Relay served at its pageUrl
    And the Agent API is disabled
    When the person presses IC-20
    Then no dialog opens
    And the page connects to GRS Relay with the key of its URL

  Scenario: A remembered enabling does not open the dialog
    Given the browser remembers the Agent API as enabled for the origin of a GRS page without a relay key
    When the GRS page starts
    Then the Agent API is enabled
    And no dialog opens

  Scenario: The person pastes the pageUrl and connects
    Given the Relay Connection Dialog is open on a GRS page without a relay key
    And GRS Relay of the same version is running
    When the person pastes " http://127.0.0.1:52011/#abc " and presses Connect
    Then the dialog closes
    And the page opens a WebSocket to "ws://127.0.0.1:52011/"
    And the first message holds the key "abc", agentApiVersionUtc and schemaVersionUtc
    And readPageUrl answers isPageConnected true
    And the document that was open stays open

  Scenario Outline: A text that is not a relay address keeps the dialog open
    Given the Relay Connection Dialog is open
    When the person pastes "<text>" and presses Connect
    Then the dialog stays open
    And the page raises the notice RS-99
    And the page makes no attempt to connect

    Examples:
      | text                              |
      | http://localhost:52011/#abc       |
      | http://127.0.0.1:52011/           |
      | http://127.0.0.1:52011/#          |
      | https://127.0.0.1:52011/#abc      |
      | http://127.0.0.1:0/#abc           |
      | http://127.0.0.1:65536/#abc       |
      | readPageUrl                       |

  Scenario: Cancel keeps the Agent API enabled and connects nothing
    Given the Relay Connection Dialog is open
    When the person presses Cancel
    Then the dialog closes
    And the Agent API stays enabled
    And the page makes no attempt to connect

  Scenario: The first try to a pasted address closes before it opens
    Given the Relay Connection Dialog is open
    And nothing listens on port 52011
    When the person pastes "http://127.0.0.1:52011/#abc" and presses Connect
    Then the page raises the notice RS-100
    And the page makes no second try

  Scenario: GRS Relay refuses a page of another version
    Given GRS Relay is running
    When a page connects from origin "https://goodrelax.github.io" with the right key and an agentApiVersionUtc that differs from the relay
    Then GRS Relay closes the WebSocket with code 4000
    And the page raises the notice RS-101
    And the page makes no second try

  Scenario Outline: GRS Relay takes three origins and refuses the rest
    Given GRS Relay is running
    When a page connects from origin "<origin>" with the right key and the relay's versions
    Then GRS Relay <answer>

    Examples:
      | origin                         | answer                     |
      | http://127.0.0.1:<the port>    | takes the connection       |
      | https://goodrelax.github.io    | takes the connection       |
      | null                           | takes the connection       |
      | https://example.com            | refuses the upgrade (403)  |
      | http://localhost:<the port>    | refuses the upgrade (403)  |

  Scenario: A null origin without the key is refused
    Given GRS Relay is running
    When a page connects from origin "null" with a wrong key
    Then GRS Relay closes the WebSocket with code 1008

  Scenario: Disabling the Agent API forgets the pasted address
    Given a GRS page without a relay key is connected through the Relay Connection Dialog
    When the person presses IC-20
    Then the Agent API is disabled and the WebSocket closes
    When the person presses IC-20 again
    Then the Relay Connection Dialog opens again
    And the page makes no attempt to connect until the person presses Connect

  Scenario: The built page allows only the loopback WebSocket
    When the built GRS HTML is read
    Then its Content-Security-Policy holds "connect-src 'self' ws://127.0.0.1:*"
```

## 7. 台帳（統合役に頼む文）と、持ち主への問い

| 台帳 | 行 |
| --- | --- |
| `rulings.md` | BGQA43 の問 3〜6 の逐語と、本 CR が当てたこと（問 3 → `PO-7`・`CN-6`、問 4 → `AG-12` の ⑦・design の 7、問 5 → `AG-12` の ② ⑦・`RS-101`・design の 3.1・3.2・5、問 6 → `AG-14` の ②・`RS-99`・`RS-100`・`display-words.json` の `relayConnectionDialog`）。状態 仕様に適用済 |
| `rulings.md` | 持ち主が下の ❓ に答えたら、その裁定 |
| `perf-pending.md` | 次の番号で —— `CR-882`（面 1 つと理由 3 つ。毎フレームの仕事は、面が開いている間の面 1 つの描画だけ） |
| 図 | `npm run gen:relations` は `source-relations.json` を書いたが、図を描く道具（drawio-uml）がクラウドに無いので図は描き直していない（`CR-880` と同じく、統合役が手元で描き直す） |

持ち主への問い: ❓ 2 つ。GQA にまとめるかを BOSS-Coordinator が決める。

1. ❓ **`RS-100` の文を、取次が止まっているときにも合う文に直すか。** ページは、Local Network Access の許可を断ったときと、取次が止まっている・口が違うときを見分けられない（`AG-14` の ⑤）。裁定の文「ブラウザーが GRS Relay への接続を止めました」は、取次が止まっているときに誤った手当てを勧める。
   - a（推奨）: 「GRS Relay に接続できませんでした / Could not connect to GRS Relay.」と「アドレス バーの左のボタンで「ローカル ネットワーク」を許可しているか確かめ、AI に readPageUrl を呼ばせて新しい pageUrl を貼ってください / Check that "Local network" is allowed with the button at the left of the address bar, then ask the AI to call readPageUrl and paste the new pageUrl.」
   - b: 裁定の文のまま（本 CR が当てた文）。
2. ❓ **`RS-101` の文（日本語は問 5 の例から、英語は Claude が起こした）を決める。** 手元の GRS.html が古いときは、GRS Relay ではなく GRS.html のほうを新しくする。
   - a（推奨）: 「GRS のページと GRS Relay の版が違います / The GRS page and GRS Relay are different versions.」と「ダウンロードページで、GRS と GRS Relay の両方を新しい版にしてください / On the download page, download the latest GRS and GRS Relay.」
   - b: 本 CR が当てた文のまま —— 「GRS Relay の版が違います / The GRS Relay version does not match the GRS page.」と「ダウンロードページで新しい GRS Relay をダウンロードしてください / Download the latest GRS Relay from the download page.」

## 8. 測り方の再現

```bash
bash .claude/skills/spec-graph-check/check.sh
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/md-checks.py .
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py PO-7
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py AG-12
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py IC-20
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py U-60
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/induced.py AG-12 PO-7 CN-6 CHN-13 IC-20 FR-065 FR-150 FR-064 U-60 RS-90 T-296 S-99g
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/induced.py AG-12 AG-14 U-69 RS-99 RS-100 RS-101 PO-7 FR-150
```

## 9. 持ち主の答えが推奨と違ったとき・❓ の答えを当てるとき

| 答え | 直す所 |
| --- | --- |
| ❓ 1 が a | `docs/spec/_source/display-words.json` の `RS-100` の `text` と `nextStep`（日英）だけ。`npm run gen`。`notice-reasons.json` の場面は変えない |
| ❓ 2 が a | `display-words.json` の `RS-101` の `text` と `nextStep`（日英）だけ。`npm run gen` |
