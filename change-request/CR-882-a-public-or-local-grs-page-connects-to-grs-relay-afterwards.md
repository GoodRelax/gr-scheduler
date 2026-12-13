# CR-882 —— 公開の GRS と手元の GRS.html を、文書を開き直さずに後から GRS Relay に接続する

> 状態: ⭐ **仕様を当てた（状態機械の原稿とコードはまだ）**。2026-12-12、Projects の Designer のスレッド「公開の GRS を後から Relay につなぐ仕様を書く」（枝 `claude/project-thread-ex41vt`、起点は PR #65 の枝 `claude/project-thread-cmodc1` の `3f0a228b` —— その親は develop `71ec8fc5`。のちに PR #65 の先頭 `96afda17`（`67ddff80`）と `71ce5e26`（`5ac49f1a`）を取り込んだ）。
> 当てる仕事: 計画のタスク 796 の「A」—— github.io や file:/// で開いた GRS の `IC-20` の窓に、AI が `readPageUrl` で答えた `pageUrl` を貼って GRS Relay に接続する。文書は開き直さない。持ち主が A を β に入れると決めた（2026-12-12、チャット「後から Relay につなぐを β に入れる」）。
> 持ち主の裁定: BGQA43（`/mnt/project-files/b-relay-attach/goodrelax-qa-bxx-relay-attach.md` の問 3〜6）—— 問 3 a（`PO-7` に `ws://127.0.0.1:*` を足す、`CN-6` の注も）、問 4 b（取次の origin・`https://goodrelax.github.io`・`null` を受ける。会社用の GRS は会社専用に作る）、問 5 a（繋ぐときに `agentApiVersionUtc` と `schemaVersion` を比べ、違えば断って告げる）、問 6 a（窓と知らせの言葉は案のとおり）。
> PR #65（`CR-880`）の上に積んだ —— `AG-12` の ④ と `design-mcp-relay.md` の 3.1・5・7 を同じ所で直すので、ぶつかりを無くすためである。統合役は PR #65 を先に、本 CR を後に取り込む。
> 新しい ID（2026-12-12 01:30 UTC に、本枝の起点 `3f0a228b` と、開いている PR #64・#66・#67・#68 の枝の差分で測った。`retired.py` も引いた）:
> 表 T-035 の `AG-14`（`AG` は `AG-1`〜`AG-12`、`AG-11` は退役。`AG-13` は `docs/review/inventory/A04-decided-discarded.md` が昔の別の意味で使ったので飛ばした —— 02 の 2.6「古い名前を別の用語に使い回さない」）、表 T-103 の `U-69`（最大は `U-68`）、表 T-233 の `RS-99`・`RS-100`（最大は `RS-98`）、表 T-234 の `QN-18`（最大は `QN-17`）、`EP-25`（最大は `EP-24`）、表 T-075 の `UF-245`・`UF-246`（最大は `UF-244`。2026-12-12 02:40 UTC に開いている PR の枝 11 本の差分と develop を引いた —— どこにも無い）。⭐ 初めの版は版の違いを理由 `RS-101` で告げたが、BGQA49 の問 2（持ち主「ダウンロードページを開きますか？ yes/ no が欲しい」）で問い `QN-18` に替え、`RS-101` は出さなかった（一度も develop に入っていないので退役の行は要らない）。
> 測った命令: `grep -ohE "\bAG-[0-9]+[a-z]?\b" -r docs/spec | sort -u`、`grep -ohE "\bU-[0-9]+\b" -r docs/spec | sort -t- -k2 -n -u | tail -1`（`RS`・`EP` も同じ）、`git diff origin/develop...origin/<枝> | grep -oE "\b(AG-1[1-9]|U-69|RS-99|RS-10[0-9]|EP-25)\b"`（どの枝にも無い）。
> CR の番号: `change-request/` の最大は `CR-878`、開いている PR が `CR-879`（#64）・`CR-880`（#65・#68）・`CR-881`（#67）を使う（`gh api "repos/GoodRelax/gr-scheduler/pulls?state=open"`、2026-12-12 01:05 UTC）ので `CR-882` とした。
> 触ってよいファイル: 本書、`docs/spec/spec-ch6-7.md`（`PO-7`）、`docs/spec/spec-ch1-3.md`（`CN-6`・`CHN-13`）、`docs/spec/spec-ch4-15.md`（`AG-12` の ① ② ⑦、`AG-14`）、`docs/spec/spec-ch4-09.md`（`UZ-13`）、`docs/spec/spec-ch4-14.md`（`EP-25`）、`docs/spec/spec-ch4-13.md`（`FR-020` の後の文の「表 T-103 の 65 行」を 66 行に —— 検査 9 が数を照らす）、`docs/spec/spec-ch5-01.md`（表 T-075 の `UF-245`・`UF-246`、表 T-063 の `UT-11`・`UT-19`、表 T-074 の `SU-3` の数）、`tools/generate_unit_tree.py` が書く空のユニット 2 つ、`docs/spec/_assets/design-mcp-relay.md`（1・3.1・3.2・4・5・7）、`docs/spec/_source/glossary-tables.json`（`U-69`）、`docs/spec/_source/glossary.json`（1 語）、`docs/spec/_source/notice-reasons.json`（`RS-99`・`RS-100`・`QN-18`）、`docs/spec/_source/display-words.json`（理由 2 つと問い 1 つの語と窓の語）、`tools/generate_display_words.py`（窓の語の群を 1 つ）、`docs/development-records/changelog.md`（1 行）・`docs/development-records/perf-pending.md`（1 行）・`docs/development-records/test-inventory.md`（生成）、それらから `npm run gen` が書く生成物（`source-relations.json` を含む）、表 T-233 と辞書の数と対を押さえる試験 3 ファイル（`cr-712-…`・`t-233-reason-words-tell-the-row…`・`display-words.contract…`）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の鎖（`rulings.md` を「origin」「null」「connect-src」「PO-7」「Local Network」「版の食い違い」で引いた）

| 裁定・記録 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| BGQA43 の問 3〜6（持ち主、2026-12-12） | 上の 4 つ | 本 CR はそのまま当てた。台帳の行は統合役が書く（7 節） |
| `CR-613` の守り（`design-mcp-relay.md` の 7「`Origin` が `null` の接続も断る」） | 持ち主に問わずに決めた守り | ⚠️ 本 CR が覆す。持ち主が問 4 で `null` を受けると決めた。守りは鍵が持つ（3 節） |
| `PO-7` の「ほかの取得元を足さない」 | 公開の GRS の CSP を `'self'` に限る | 問 3 a が `ws://127.0.0.1:*` だけを足すと決めた。「ほかを足さない」は残す |
| design の 3.1「版の食い違いを繋ぐときに比べる道は作らない」 | 取次が配るページは同じ版なので比べない | 問 5 a が覆す。取次が繋ぐときに比べる |
| `JDG-3175` / `CR-846`（`readPageUrl`） | AI が `pageUrl` を答える | 窓の説明は、人に AI へ「GRS Relay のアドレスを教えて」と頼ませる（BGQA49 の問 1 の 4 a が問 6 a の文を書き替えた）。AI は `AG-12` の ⑧ の案内から `readPageUrl` を呼ぶ |
| `CR-880`（PR #65、`openPageInBrowser`） | 取次が既定のブラウザーでページを開く | 本 CR は別の道を足すだけで、`AM-37` を変えない |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`CH-8`（人の画面と同じ操作を、PC の中だけで待ち受ける取次を通して、AI エージェントへ開く）を前へ進める。いまは、取次と繋がるのは取次が配ったページだけであり、公開の GRS や手元の GRS.html で文書を開いて作業していた人は、AI と作業したくなったら、取次のページを開き直して文書を開き直すほかない。開き直すまでの編集は、保存し忘れると失われる。本 CR の後、人は `IC-20` を押し、出た窓に AI から受けた `pageUrl` を貼るだけで、開いている文書のまま AI と作業できる。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1**（要求品質）、**`R2`**（規則の在り処が 1 つ、Naming、互換性）、外に出る文の決まり（代名詞を使わず指す物の名を書く・主語と動詞・受け身）、用語集、`docs/development-rules/user-wording.md`。

- 出たこと（`R2`、在り処）: 窓の規則は新しい行 `AG-14` が 1 か所で持つ。取次の origin と版の規則は `AG-12` の ⑦、繋ぎ直しと告げ方は `AG-12` の ② が持つ。design は組み方（最初の文の鍵・閉じる符号 4000・3 つの origin の照らし方）だけを持ち、行を指す。窓の語は `display-words.json` だけが持ち、仕様の文は群の名 `relayConnectionDialog` で指す。
- 出たこと（R1、検証可能性）: 「窓を立てる・立てない」「形に合う・合わない」「初めの試みが開く前に閉じたら `RS-100`」「閉じる符号 4000 なら繋ぎ直さずに `QN-18` で問う」を、6 節の Gherkin で確かめられる形にした。Local Network Access の許可を求めるかはブラウザーが決めるので要求にせず、手元の実機で測る（`AG-14` の末尾の ⚠️、6 節）。
- 出たこと（R1、曖昧さ）: 「取次のアドレスの形」を `http://127.0.0.1:<口>/#<鍵>`（口は 1〜65535 の 10 進、`/` は無くてもよい、鍵は base64url の 43 文字 —— 取次が作る 32 バイトの鍵の書き方）と書き切った。`localhost` は受けない —— `PO-7` が `127.0.0.1` だけを許し、取次の `pageUrl` も `127.0.0.1` で書く。
- 出たこと（`R2`、互換性）: 取次とページのあいだの最初の文（`relayKeyPresented`）に鍵を 2 つ足した。古いページ（2 つの版を送らない）は版の違いとして断る。取次が配るページは取次と同じ組み立てなので、取次から開く道は変わらない。`Agent API` の呼び方（表 T-107・表 T-400）も、`GRS JSON` も変わらないので、`Agent API` の版は上げない。
- 出たこと（Naming）: 新しい内部の名は、面 `U-69` の用語集の名 `GRS Relay Connection Dialog`（`GRS Relay 接続ダイアログ`。7 節の ❓ 3）、窓の語の群 `relayConnectionDialog`（部分 `title`・`addressLabel`・`addressHint`・`connect`・`cancel`）、最初の文の鍵 `agentApiVersionUtc`・`schemaVersionUtc`（メンバ `AM-1`・`AM-2` と同じ名、OKPN。BGQA43 の問 5 の「schemaVersion」は `AM-2` の `schemaVersionUtc` を指すと読んだ）。面の名は `Watermark Unlock Dialog`・`Difference Review Dialog` と同じ「何の＋Dialog」の形。用語集の名は画面に出ない（画面の題は窓の語の `title`）。
- 出たこと（外に出る文）: 窓の言葉と `RS-99` は BGQA43 の問 6 の案のとおり（持ち主の裁定）。`RS-100` は BGQA49 の問 1（持ち主「主語、動詞、他動詞の場合は目的語を明記しろ」）で、`QN-18` は問 2 で文を起こし直した（7 節の ❓ 1・2）。どの文も `it`・`this`・`they` を使わず、`GRS Relay`・`pageUrl`・`アドレス` と名で書いた。UW-10（接続する / connect）・UW-11（GRS Relay）・UW-1（ダウンロードする）・UW-2（ダウンロードページ）に合う。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **窓は `IC-20` が「無効 → 有効」に変わる押しで立て、`Agent API` は窓を閉じても有効のままにした（`AG-14` の ① ④）。** 今も公開のページで `IC-20` を押すと、ページの中の `Agent API`（`CHN-5`）が有効になる。窓を足しても、その振る舞いを変えない。別の案（窓で「接続する」を押すまで有効にしない）は、今の振る舞いを変えるので採らなかった。
2. ⭐ **記憶（`IMPS-1069`）から有効になった起動では窓を立てない。** 人が押していないのに窓が立つと、開くたびに窓が出て邪魔になる。窓を出したい人は `IC-20` を 2 度押す（`AG-14` の ① の ⚠️）。
3. ⭐ **貼ったアドレスはブラウザーにも文書にも書かず、ページの URL も書き換えない（`AG-14` の ③）。** 取次は起動ごとに口と鍵を変えるので、覚えても次に役立たない。URL の断片に鍵を書くと、開き直したページが止まった取次の古い鍵で繋ぎに行く。
4. ⭐ **窓で渡したアドレスへの初めの試みが開く前に閉じたら、`RS-100` を告げる（`AG-14` の ⑤）。** URL の断片の鍵の試みでは今どおり告げない（`AG-12` の ②）。人が自分で「接続する」を押したのに黙ると、何も起きなかったように見える。告げた後は、`Agent API` を有効のままにし、貼った文字を残したまま窓を開き直す（BGQA49 の問 1 の 3 は a。PR #72 のレビューが求めた「無効に戻す」を持ち主が覆した）—— Local Network Access を許可しなかっただけなら、人は許可して「接続する」を押し直すだけで繋がる。
5. ⭐ **版の違いは、閉じる符号 4000 で知らせる（design の 3.2・5）。** ページが鍵の違い（1008）と版の違いを見分け、`RS-90` ではなく `QN-18` で問うためである。4000 は WebSocket の決まりがアプリに任せる符号の初めである。
6. ⭐ **版の照合は 2 つの版のどちらかが違えば断る。片方だけを比べる案は採らなかった。** `agentApiVersionUtc` が違えば道具の一覧（表 T-107）が違い、`schemaVersionUtc` が違えば `readSchema` の答えが違う。どちらも AI が読んだ形とページの受ける形を食い違わせる。
7. ⭐ **入力欄の文字は伏せない（`AG-14` の ②）。** 人は AI の会話から写したアドレスを、貼った後に目で確かめる。鍵は AI の会話にも出ており、伏せても守りは増えない。
8. ⭐ **窓のボタンに 表 T-109 の行を与えない（`WM-7` と同じ）。** 語は `display-words.json` の群が持つ。
9. ⭐ **窓には `×`（`IC-52`）を付けない。** `Watermark Unlock`（`U-60`）と同じく、「キャンセル」と `Esc` で閉じる。`IC-52` の行を変えずに済む。
10. ⭐ **新しい場面の行（`SCN-`）は仕様に足さず、Gherkin を 6 節に置いた。** `CR-846`・`CR-880` の形。
11. ⭐ **状態機械の原稿（`state-machines.json`）は本 CR で直さず、6 節に升を書いて実装の波に渡した。** 02 の 3.5（原稿の行と、それを読むコードを同じ波で着地させる）—— 原稿に出来事と升を足すと、生成した型が変わり、読むコードが無いまま型検査と状態機械の網羅の試験が赤くなる。
12. ⭐ **取次の MCP の案内（`mcpInstructions`）とダウンロードページの手順は本 CR で変えない（4 節）。** 窓の説明が、AI に `readPageUrl` を呼ばせて `pageUrl` を貼るよう人に言うので、AI の側は今の案内で足りる。
13. ⭐ **分けるユニットの名と純粋性を決めた（PR #74 の頼み、実装の担当の推奨に沿う）。** `page-admission.ts`（`pure`）は、受けるかの判じだけを持ち、時計・接続を閉じること・記録は `mcp-relay-server.ts` に残す —— 判じを純粋にしておけば、`ws` の客を立てずに試験で照らせる。`text-entry-surfaces.ts`（`pure`）は、`U-60` と `U-69` の段を持つ —— 2 つの面は「立てる・答える・合う・合わない」の同じ形である。同じ部品の中のファイルの循環は検査 19（LR-3、部品の間だけを見る）に掛からない。基準線を上げる案（JDG-520 の形）は、持ち主の裁定が要るので採らなかった。
14. ⭐ **実装が `published-entries.json` の `PI-37`（`ScreenRenderer`）に足した `downloadPageAddress` を追認した（PR #74 の頼み）。** 置き場は正しい —— `S-350` の値は `ScreenRenderer` の `notices.ts` が持ち、同じ `PI-37` に同じ種類の `converterAddress`（変換のページの宛先）が既にある。`SingleHtmlShell` が `notices.ts` へ直に手を伸ばすと検査 19（LR-2）が断る。⭐ 原稿の行は、読むコードと同じ波（PR #74）で着地させる（02 の 3.5）—— 本枝に足すと、輸出の無い名として検査 26b が赤くなる。
15. ⭐ **窓が開いている間に `Agent API` が無効になったら、窓を閉じる（`AG-14` の ⑥。PR #74 の検証 m1）。** 別の案（窓が開いている間は `IC-20` を受けない）は採らなかった —— 人が窓を出したまま無効に戻したいときに、`IC-20` が効かないと見えるからである。閉じれば、捨てた宛先へ「接続する」で繋ぐ試み（形が合っていても `RS-99` が出る食い違い）が起きない。無効になった理由（`IC-20` の押し）を問わず、無効への変わり目で閉じる。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | CSP に `ws://127.0.0.1:*` を足す。`localhost`・`wss:`・`http:` を足さないと書く | 表 T-232 の `PO-7` | `docs/spec/spec-ch6-7.md` |
| 2 | 外へ通信しないことの注に、`127.0.0.1` の WebSocket と窓の道を足す | 表 T-003 の `CN-6` | `docs/spec/spec-ch1-3.md` |
| 3 | 経路の「どこから」に、公開の GRS と手元のファイルのページを足す | 表 T-008 の `CHN-13` | 同 |
| 4 | ① に窓の道、② に「窓でアドレスを渡すまで試みない」「版の違いは繋ぎ直さずに `QN-18` で問い、はいなら `S-350` を開く」、⑦ に 3 つの origin・`null` の守り・鍵を先に照らしてから版の照合・最初の文の締め切り | 表 T-035 の `AG-12` | `docs/spec/spec-ch4-15.md` |
| 5 | 新しい行: 窓を立てる・置くもの・形の照合・キャンセル・初めの試みの失敗・繋いだ後 | 表 T-035 の `AG-14` | 同 |
| 6 | 新しい行: 窓の面 | 表 T-103 の `U-69` | `glossary-tables.json`（生成: `tbl-glossary.md`）、`glossary.json`（1 語） |
| 7 | 新しい理由 2 つ（形に合わない・初めの試みが開く前に閉じた）と問い 1 つ（版の違いで断られた。ダウンロードページを開くか） | 表 T-233 の `RS-99`・`RS-100`、表 T-234 の `QN-18` | `notice-reasons.json`（生成: `tbl-notice-reasons.md`・`notice-values.ts`）、`display-words.json` |
| 8 | 窓の語の群 `relayConnectionDialog`（題・入力欄の名・説明・2 つのボタン） | — | `display-words.json`、`tools/generate_display_words.py`（生成: `src/adapter/screen-renderer/display-words.json`） |
| 9 | 面の前後に `U-69` を足す | 表 T-337 の `UZ-13` | `docs/spec/spec-ch4-09.md` |
| 10 | エクスポートの絵に描かない | 表 T-076 の `EP-25` | `docs/spec/spec-ch4-14.md` |
| 11 | 1 に窓の道、3.1 の「版を比べない」を「比べる」に、3.2 に最初の文の 2 つの版と 3 つの origin、4 の 3・4、5 に窓の初めの試みと閉じる符号 4000、7 に 3 つの origin と `null` の守り | — | `docs/spec/_assets/design-mcp-relay.md` |
| 12 | 変更履歴に 1 行 | — | `docs/development-records/changelog.md` |
| 13 | 測る待ちの表に 1 行（`src/` の生成物が変わるので —— 検査 66） | — | `docs/development-records/perf-pending.md` |
| 14 | 実装（PR #74）で手書きの上限 1,000 行（JDG-695、検査 100）を超えた 2 ファイルを分けるユニットを 2 つ足す: 取次がページを受けるかの判じ（origin・鍵・版）と、文字を照らす 2 つの面（`U-60`・`U-69`）の段。基準線は上げない | 表 T-075 の `UF-245`・`UF-246`、表 T-063 の `UT-11`・`UT-19`、表 T-074 の `SU-3`（222 → 224） | `docs/spec/spec-ch5-01.md`、空のユニット `src/framework/mcp-relay-server/page-admission.ts`・`src/use-case/advance-screen-session/text-entry-surfaces.ts`（生成）、`changelog.md` の 0.29 の行の「2 つより多いユニット」の数 |

## 2. 影響（`impact.py` と `induced.py` で測った。8 節に再現の手順）

```
誘導部分グラフ（AG-12 PO-7 CN-6 CHN-13 IC-20 FR-065 FR-150 FR-064 U-60 RS-90 T-296 S-99g）: 閉路 1（大きさ 3: AG-12 FR-150 RS-90）
  → 当てる前に測った。RS-90 の行は変えない。AG-12 と、新しく AG-12 ↔ AG-14 ↔ RS-99/RS-100/QN-18 ↔ U-69 の
    小さな閉路（値の行と規則の行の作法）ができるので、AG-12・AG-14・RS-99・RS-100・QN-18・U-69 を 1 つの計画で 1 度に書いた（02 の 1 の 3）
当てた後の誘導部分グラフ（AG-12 AG-14 U-69 RS-99 RS-100 QN-18 PO-7 FR-150）: 閉路 1（大きさ 7: AG-12 AG-14 FR-150 QN-18 RS-100 RS-99 U-69）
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
生成: tbl-glossary.md（U-69）・tbl-notice-reasons.md（RS-99・RS-100・QN-18）・tbl-row-id-prefixes.md（AG・EP・RS・QN・U の数）・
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
| rows | +6（`AG-14`・`U-69`・`RS-99`・`RS-100`・`QN-18`・`EP-25`）、のちに +2（`UF-245`・`UF-246`） | 3609（PR #65 の先 `96afda17` を取り込んだ後。`3f0a228b` では 3607） | 3617 | 当たり |
| uids | 変わらない | 232 | 232 | 当たり |
| 接頭辞ごとの行（`AG` / `EP` / `RS` / `QN` / `U`） | +1 / +1 / +2 / +1 / +1 | 12 / 24 / 86 / 14 / 65 | 13 / 25 / 88 / 15 / 66 | 当たり（BGQA49 の後に測り直した） |
| 接頭辞 `UF` の行 | +2 | 222 | 224 | 当たり（`generate_unit_tree.py` も「224 units」と答えた） |
| 窓の語の群（`display-words.json` の部分） | +5 | 0 | 5 | 当たり |

## 6. 継ぎ目（状態機械の原稿とコード）と試験 —— 別の席（Implementer）に回す

⚠️ **本 CR の後、窓はまだ立たず、取次はまだ 3 つの origin も版も照らさない。** 理由の行（`RS-99`・`RS-100`）・問いの行（`QN-18`）と窓の語は生成されるが、読むコードがまだ無い。
⚠️ `npm run typecheck` の赤は PR #65 から受け継いだ 1 件（`OPEN_PAGE_IN_BROWSER`、TS6133）だけであり、本 CR は増やさない。
⚠️ 試験 `display-words.contract.test.ts` は、窓の語の 5 つを「どのフレームも窓を立てない」として名で外している（`drop`）。実装の波は、その外しを消し、窓を立てるフレームで 5 つの語が描かれる場所（`place`）に替える。
⚠️ 検査 97（R1b の追跡の穴）は、`AG-14` と `EP-25` が実装も試験も持たないので 387 → 389 で赤い。実装の波で戻る。基準線は統合役が持つので、本 CR は動かしていない。
⭐ Implementer は本 CR の枝から切る。下の状態機械の升は、02 の 3.5 のとおり、`docs/spec/_source/state-machines.json` に、読むコードと同じ波で書く（`npm run machines` で 表 T-296 と 表 T-280 の面の表へ刷る）。

### 6.1 状態機械の升（実装の波で `state-machines.json` に書く）

| 領域・ステートマシン | 足すもの |
| --- | --- |
| `screen` の新しい出来事 `screen/relayConnectionAsked` | 副作用の結果（`storeAgentApiEnabling` の後、`IC-20` の押しで `Agent API` が無効から有効になり、ページの URL が断片に鍵を持たないか口を持たないとき、シェルが送る —— `agentApi/relayLinkOpenAsked` と同じ作り）: `AG-14` の ①。運ぶ値は無い。⭐ 出来事は 1 つの領域にしか届かず、ガードの `in` も同じ領域に限るので、`agentApi` の出来事で `openSurface` を動かさない（Implementer の指摘、2026-12-12）。記憶から有効にした起動（`rememberedEnablingLoaded`）では送らない |
| `agentApi` の出来事 `agentApi/relayLinkOpenAsked` | 運ぶ値 `isAimedByDialog`（`AG-14` の ③。窓で渡したアドレスへ繋ぐか）。出来事の出どころの注を直す —— 今は「`Agent API` が有効になり URL が鍵と口を持つとき」だけだが、窓の「接続する」で形が合ったとき（`relayAddressMatched` の後）にもシェルが送る |
| `agentApi` の出来事 `agentApi/relayLinkClosed` | 運ぶ値 `isRefusedForVersion`（`AG-12` の ⑦。閉じる符号が 4000 か） |
| `agentApiRelayLinkStateMachine.opening` | 運ぶ値 `isAimedByDialog` |
| 升 `opening` × `relayLinkClosed` | → `unlinked` [`isAimedByDialog` & not `isRefusedForVersion`] / `raiseNotice`（`RS-100`）（`AG-14` の ⑤）。`Agent API` は有効のまま。シェルは、窓で渡したアドレスを持ったまま `screen/relayConnectionAsked` を送り、窓を開き直す —— 入力欄にはシェルが持つアドレスを入れて描く（出来事は 1 つの領域にしか届かないので、`agentApi` の升から `openSurface` を動かさない）<br>→ `unlinked` [not `isAimedByDialog` & not `isRefusedForVersion`]（今のまま。告げない）<br>→ `unlinked` [`isRefusedForVersion`] / `agentApi` の副作用 `raiseRelayVersionQuestion` —— シェルがその副作用を走らせ、`fileFlow/changeQuestionRaised`（問い `QN-18`、`owedAction` は `S-350` を新しいタブで開く）を送る（`AG-12` の ②） |
| 升 `linked`・`retrying`・`relinked` × `relayLinkClosed` | → `unlinked` [`isRefusedForVersion`] / `agentApi` の副作用 `raiseRelayVersionQuestion` —— シェルがその副作用を走らせ、`fileFlow/changeQuestionRaised`（問い `QN-18`、`owedAction` は `S-350` を新しいタブで開く）を送る（`AG-12` の ②。繋ぎ直さない）<br>今の枝には、どれにもガード `not isRefusedForVersion` を足す —— ⭐ 枝の順で決めず、ガードを互いに排他にする（PR #72 のレビュー M3）。版の違いは初めの試みでは開く前に閉じない（取次は鍵を照らした後に 4000 で閉じる）ので、`linked` からも `retrying` からも届く |
| `openSurface` の面 | `surfaceName` の値に `U-69` を足す。ガード `isRelayConnectionSurface`（`openSurfaceStateMachine.surfaceName == 'U-69'`） |
| 升 `openSurface` の閉 × `screen/relayConnectionAsked` | → 開（`U-69`）（`AG-14` の ①）。開いている面があれば差し替える（`S-99g`、`U-60` と同じ升の形） |
| 新しい出来事 `relayConnectionAnswered`（入力: `U-69` の 2 つのボタン。運ぶ値 `isProceeding`） | [`isRelayConnectionSurface` & `isProceeding`] / `checkRelayAddress`（シェルが入力欄の文字を照らす）<br>[`isRelayConnectionSurface` & not `isProceeding`] → 閉（`AG-14` の ④） |
| ⭐ 領域をまたぐ作り（PR #72 のレビュー 2 回目 n4） | 出来事は 1 つの領域にしか届かないので、ある領域の升は別の領域の出来事を直に起こさない。升は自分の領域の副作用を出し、シェルがその副作用を走らせて別の領域の出来事を送る —— 窓を立てる `screen/relayConnectionAsked` も、`QN-18` を出す `fileFlow/changeQuestionRaised` も、この形である（PR #74 の作りと同じ） |
| 新しい出来事 `relayAddressMatched`（副作用の結果） | → 閉 / シェルが宛先を窓のアドレスに据え、`relayLinkCloseAsked` と `relayLinkOpenAsked`（`isAimedByDialog` 真）を送る（`AG-14` の ③）。⚠️ 別のページが既に繋がっているときは、取次が 1008 で断り（`AG-12` の ③）、今どおり `RS-90` を告げる（6.3 の場面） |
| 新しい出来事 `relayAddressMismatched`（副作用の結果） | → 自己（開いたまま）/ `raiseNotice`（`RS-99`）（`AG-14` の ③） |
| 升 `agentApiEnablingStateMachine.enabled` × `agentApiEntryPressed` | 今の升のまま。シェルは窓で渡された宛先を捨てる（`AG-14` の ⑥）。そのうえで、シェルは `screen/relayConnectionWithdrawn` を送る |
| `screen` の新しい出来事 `screen/relayConnectionWithdrawn`（副作用の結果。運ぶ値は無い） | `Agent API` が有効から無効に変わったとき、シェルが送る（`AG-14` の ⑥。PR #74 の検証 m1）。升 `openSurface` の開 × `relayConnectionWithdrawn` → 閉 [`isRelayConnectionSurface`]、ほかの面が開いているときと閉のときは受け流す —— ほかの面を閉じない |

### 6.2 コード

| 置き場 | 直すこと |
| --- | --- |
| `vite.config.ts` | `connect-src 'self' ws://127.0.0.1:*`（`PO-7`） |
| `page-admission.ts`（`UF-245`、空で生成済み） | `mcp-relay-server.ts` から、origin・鍵・版の判じ（今の `presentedKeyOf`・`isSameVersion`・`sameKey`・`isTakenOrigin`・`upgradeRefusalOf` の判じの部分）を移す。`mcp-relay-server.ts` は 1,067 行以下（基準線）に戻す |
| `text-entry-surfaces.ts`（`UF-246`、空で生成済み） | `screen-values.ts` から、`U-60`・`U-69` の段（`onWatermarkEntryPressed` 〜 `onRelayAddressMismatched`）を移す。`screen-values.ts` は 1,000 行以下に戻す |
| `src/framework/mcp-relay-server/mcp-relay-server.ts` | `upgradeRefusalOf` の origin の照らしを 3 つ（`state.origin`・`https://goodrelax.github.io`・`null`）に。`relayKeyPresented` の `params` の `agentApiVersionUtc`・`schemaVersionUtc` を取次の版（生成の定数）と比べ、違うか無いときは閉じる符号 4000 で閉じる。⭐ 鍵を先に照らし、鍵が合った接続でだけ版を照らす（鍵が違えば版によらず 1008）。接続を受けてから 10 秒のうちに最初の文が来なければ 1008 で閉じる（design の 3.2）。`warn` の記録を 1 行（版は書いてよい、鍵は書かない） |
| `src/framework/single-html-shell/agent-api-relay-link.ts` | `aimAt` が窓のアドレスも受ける形（URL の断片の鍵か、窓で渡した口と鍵）。最初の文に 2 つの版を足す。close の符号 4000 を `isRefusedForVersion` で送る。アドレスの形の照らし（純粋な関数。鍵は base64url の 43 文字） |
| 窓（`open-modals.ts`・`open-modals-drawing.ts`・`field-editing.ts`） | `U-60` と同じ形の面 —— 題・入力欄（伏せない、`type="text"`）・説明・2 つの語のボタン。語は `display-words.json` の `relayConnectionDialog` |
| 試験 | 下の Gherkin。取次の試験は `ws` の客で `Origin` を変えて繋ぐ |
| 手元の PC で確かめる（統合役か持ち主） | ① github.io に載せる前に、`https` の別の origin（手元の静的サーバーの `https` か、組み立てた `GRS.html` を `file:///` で開く）から Edge と Chrome で繋ぎ、Local Network Access の許可の出方と、断ったときに `RS-100` が出ることを測る ② `file:///` で Edge が `Origin: null` を送ることを測る ③ 版の違う取次（1 つ前の組み立て）へ繋ぎ、`QN-18` が出て「はい」でダウンロードページが新しいタブで開くことを測る |

### 6.3 試験の場面（Gherkin）

```gherkin
Feature: A GRS page without a relay key connects to GRS Relay afterwards (AG-14, AG-12 (2) (7), PO-7)

  Scenario: Pressing IC-20 on the public page opens the dialog
    Given a GRS page whose URL holds no "#" part, with a document open
    And the Agent API is disabled
    When the person presses IC-20
    Then the Agent API is enabled
    And the GRS Relay Connection Dialog (U-69) is open with the words of relayConnectionDialog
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
    Given the GRS Relay Connection Dialog is open on a GRS page without a relay key
    And GRS Relay of the same version is running
    When the person pastes " http://127.0.0.1:52011/#AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_AbCdE " and presses Connect
    Then the dialog closes
    And the page opens a WebSocket to "ws://127.0.0.1:52011/"
    And the first message holds that key, agentApiVersionUtc and schemaVersionUtc
    And readPageUrl answers isPageConnected true
    And the document that was open stays open

  Scenario Outline: A text that is not a relay address keeps the dialog open
    Given the GRS Relay Connection Dialog is open
    When the person pastes "<text>" and presses Connect
    Then the dialog stays open
    And the page raises the notice RS-99
    And the page makes no attempt to connect

    Examples:
      | text                              |
      | http://localhost:52011/#AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_AbCdE |
      | http://127.0.0.1:52011/           |
      | http://127.0.0.1:52011/# |
      | http://127.0.0.1:52011/#abc |
      | https://127.0.0.1:52011/#AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_AbCdE |
      | http://127.0.0.1:0/#AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_AbCdE |
      | http://127.0.0.1:65536/#AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_AbCdE |
      | readPageUrl                       |

  Scenario: Cancel keeps the Agent API enabled and connects nothing
    Given the GRS Relay Connection Dialog is open
    When the person presses Cancel
    Then the dialog closes
    And the Agent API stays enabled
    And the page makes no attempt to connect

  Scenario: The first try to a pasted address closes before it opens
    Given the GRS Relay Connection Dialog is open
    And nothing listens on port 52011
    When the person pastes "http://127.0.0.1:52011/#AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_AbCdE" and presses Connect
    Then the page raises the notice RS-100
    And the page makes no second try
    And the Agent API stays enabled
    And the GRS Relay Connection Dialog opens again with the pasted address in its field

  Scenario: Pressing Connect again after allowing Apps on device connects
    Given the page raised the notice RS-100 and the GRS Relay Connection Dialog opened again with the pasted address
    And GRS Relay of the same version listens at that address
    When the person presses Connect
    Then the dialog closes
    And readPageUrl answers isPageConnected true

  Scenario: A dialog page is refused because another page is connected
    Given the page that GRS Relay served is connected to GRS Relay
    And the GRS Relay Connection Dialog is open on a GRS page without a relay key
    When the person pastes the pageUrl of that GRS Relay and presses Connect
    Then GRS Relay closes the WebSocket of the dialog page with code 1008
    And the dialog page raises the notice RS-90
    And the dialog page makes no second try

  Scenario: GRS Relay refuses a page of another version
    Given GRS Relay is running
    When a page connects from origin "https://goodrelax.github.io" with the right key and an agentApiVersionUtc that differs from the relay
    Then GRS Relay closes the WebSocket with code 4000
    And the page asks the question QN-18
    And the page makes no second try
    When the person answers Yes
    Then the download page (S-350) opens in a new browser tab

  Scenario: GRS Relay checks the key before the versions
    Given GRS Relay is running
    When a page connects with a wrong key and an agentApiVersionUtc that differs from the relay
    Then GRS Relay closes the WebSocket with code 1008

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

  Scenario: A connection that sends no first message is closed
    Given GRS Relay is running
    When a page connects from origin "null" and sends nothing for 10 seconds
    Then GRS Relay closes the WebSocket with code 1008

  Scenario: Disabling the Agent API forgets the pasted address
    Given a GRS page without a relay key is connected through the GRS Relay Connection Dialog
    When the person presses IC-20
    Then the Agent API is disabled and the WebSocket closes
    When the person presses IC-20 again
    Then the GRS Relay Connection Dialog opens again
    And the page makes no attempt to connect until the person presses Connect

  Scenario: Disabling the Agent API while the dialog is open closes the dialog
    Given the GRS Relay Connection Dialog is open on a GRS page without a relay key
    When the Agent API turns disabled
    Then the dialog closes
    And the page makes no attempt to connect

  Scenario: Disabling the Agent API leaves another open surface alone
    Given the Watermark Unlock surface (U-60) is open
    When the Agent API turns disabled
    Then the Watermark Unlock surface stays open

  Scenario: The built page allows only the loopback WebSocket
    When the built GRS HTML is read
    Then its Content-Security-Policy holds "connect-src 'self' ws://127.0.0.1:*"
```

## 7. 台帳（統合役に頼む文）と、持ち主への問い

| 台帳 | 行 |
| --- | --- |
| `rulings.md` | BGQA43 の問 3〜6 の逐語と、本 CR が当てたこと（問 3 → `PO-7`・`CN-6`、問 4 → `AG-12` の ⑦・design の 7、問 5 → `AG-12` の ② ⑦・`QN-18`・design の 3.1・3.2・5、問 6 → `AG-14` の ②・`RS-99`・`RS-100`・`display-words.json` の `relayConnectionDialog`）。状態 仕様に適用済 |
| `rulings.md` | BGQA49 の問 1・問 2 の逐語（問 1「返ってきた pageUrl を貼り直してください で、よく分からなくなった。主語、動詞、他動詞の場合は目的語を明記しろ。NDD基準に従え。」→ `RS-100` の文を起こし直した。問 2「a だが、ダウンロードページがどこか分からんぞ。ダウンロードページを開きますか？ yes/ no が欲しいな。」→ `RS-101` を問い `QN-18` に替えた）。状態 仕様に適用済（文は下の ❓ 1・2 で持ち主が確かめる） |
| `rulings.md` | 持ち主が下の ❓ に答えたら、その裁定 |
| `perf-pending.md` | 本 CR が 323 の行を足した（検査 66）。統合役は手元の測定で行を閉じる |
| `history/W5-framework.md` | `mcp-relay-server` の表に `UF-245` `page-admission.ts`（pure）の行を、中身を書く実装の波（PR #74）が 🔧 で足す —— 本枝のファイルは空の殻なので、検査 24 は本枝では赤い（`default-browser.ts` の分は PR #65 の） |
| 取り込む順 | PR #65 → 本 PR → PR #74。PR #65 と develop（PR #64 の後）の衝突 6 ファイル（`dist/index.html`・`changelog.md`・`test-inventory.md`・`source-relations.json`・`spec-ch4-15.md`・`mcp-tool-descriptions.json`）は、PR #65 だけでも出る（2026-12-12 に `git merge --no-commit` で確かめた）。PR #65 が develop と合わさった後、本枝は PR #65 をもう一度取り込む。`AG-12` は 1 行なので、文字の上のぶつかりは手で合わせる |
| 図 | `npm run gen:relations` は `source-relations.json` を書いたが、図を描く道具（drawio-uml）がクラウドに無いので図は描き直していない（`CR-880` と同じく、統合役が手元で描き直す） |

持ち主への問い: 残 ❓ 0。1〜3 は BGQA49 で答えが出た（2026-12-12）。

⭐ PR #72 のレビュー 2 回目の n5・n6 は、持ち主が BGQA49 で選んだ文に触れるので、文を変えずに記録だけにした:
- n5（`RS-100` の手順 2 の「窓の「接続する」」を「「GRS Relay に接続する」の「接続する」」にする案）: 持ち主は問 1 の 2 で「「GRS Relay に接続する」が何のことかわからん」と書いた。窓を題で名指すと、その分かりにくさに戻るので、「窓」のままにした。窓は開いたままで人の目の前にある。
- n6（`QN-18` の日本語「新しい版にしてください」と英語 "download the latest" の揃い）: 持ち主は問 2 の 2 で案のままと答えた。揃えるなら、持ち主に問い直す。

1. ✅ **`RS-100` の文と仕組み（BGQA49 の問 1 の 3 は a、問 1 の 4 は a）。** 持ち主は問 1 の 2 の文を差し戻し（「AI に readPageUrl を呼ばせてください。の意味が分からん」「もっとシンプルにならんのか？ ならない場合はせめて 1. 2. ... と箇条書きにしろ」）、問 1 の 3 で案 a（窓を開き直す仕組みと、手順 3 つ）を、問 1 の 4 で窓の説明 `addressHint` の書き直しを選んだ。本 CR が当てた文:
   - 文: 「GRS は GRS Relay に接続できませんでした」/ "GRS could not connect to GRS Relay."
   - 次の一手: 「1. アドレス バーの左のボタンを押し、「ローカル ネットワーク」を許可してください。2. 窓の「接続する」をもう一度押してください。3. それでも接続できないときは、AI に「GRS Relay のアドレスを教えて」と頼み、AI が答えたアドレスを窓に貼り直してください。」（手順の間は改行）/ "1. Press the button at the left of the address bar, and allow "Local network". 2. Press Connect in the window again. 3. If GRS still cannot connect, ask the AI "Tell me the GRS Relay address", and paste the address that the AI answers into the window."
     ⭐ BGQA57 の問 7-1（a、2026-12-13）で、手順 1 の「ローカル ネットワーク」/ "Local network" を「デバイス上のアプリ」/ "Apps on device" に改めた —— GRS Relay は `127.0.0.1` で待つので、Chrome と Edge が聞く許可は「デバイス上のアプリ」である。いまの文は `docs/spec/_source/display-words.json` の `RS-100` が持つ。
   - `addressHint`: 「AI に「GRS Relay のアドレスを教えて」と頼み、AI が答えたアドレスを全部貼ってください。」/ "Ask the AI "Tell me the GRS Relay address", and paste the whole address that the AI answers." —— AI は `AG-12` の ⑧ の案内の 1 行目から `readPageUrl` を呼ぶ。
2. ✅ **`QN-18` の問いの文（BGQA49 の問 2 の 2 は a、案のまま）。** 本 CR が当てた文: 「GRS のページと GRS Relay の版が違います。ダウンロードページを開きますか？ ダウンロードページで、GRS と GRS Relay の両方を新しい版にしてください」/ "The GRS page and GRS Relay are different versions. Open the download page? On the download page, download the latest GRS and GRS Relay." 答えは「はい」「いいえ」。「はい」でダウンロードページ（`S-350`）を新しいタブで開き、「いいえ」では何もしない。どちらでも繋ぎ直さない。
3. ✅ **面 `U-69` の用語集の名は `GRS Relay Connection Dialog`（`GRS Relay 接続ダイアログ`）（BGQA49 の問 3 は a）。** 画面には出ない（画面の題は窓の語の `title`「GRS Relay に接続する」）が、仕様と試験と用語集が使う名である。
   - a（推奨）: `GRS Relay Connection Dialog` —— `GRS Relay` を略さない（UW-11）。`Watermark Unlock Dialog` と同じ「何の＋Dialog」の形。
   - b: `Relay Connection Dialog` —— 短いが、`GRS Relay` の略になる。

## 8. 測り方の再現

```bash
bash .claude/skills/spec-graph-check/check.sh
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/md-checks.py .
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py PO-7
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py AG-12
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py IC-20
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py U-60
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/induced.py AG-12 PO-7 CN-6 CHN-13 IC-20 FR-065 FR-150 FR-064 U-60 RS-90 T-296 S-99g
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/induced.py AG-12 AG-14 U-69 RS-99 RS-100 QN-18 PO-7 FR-150
```

## 9. 持ち主の答えが推奨と違ったとき・❓ の答えを当てるとき

| 答え | 直す所 |
| --- | --- |
| ❓ 1 で文を直す | `docs/spec/_source/display-words.json` の `RS-100` の `text` と `nextStep`（日英）。`npm run words`。試験 `t-233-reason-words-tell-the-row.contract.test.ts` の `RS-100` の指紋。`notice-reasons.json` の場面は変えない |
| ❓ 2 で文を直す | `display-words.json` の `QN-18` の `text`（日英）。`npm run words` |
| ❓ 3 が b | `glossary.json` の `relayConnectionDialog` の英語の名、`glossary-tables.json` の `U-69`、`spec-ch4-09.md` の `UZ-13`、`spec-ch4-14.md` の `EP-25`、本書の 6.3。`npm run gen` |

## 10. 続き: 古い取次に繋いだとき（BGQA51、2026-12-12）

> 枝 `claude/cr882-rs100-old-relay`（起点は PR #74 の先頭 `25d7de2e` —— PR #72・#74 は統合役が取り込み中で、develop にまだ無い）。触ってよいファイル: `docs/spec/_source/display-words.json`（`RS-100` の次の一手）、`docs/spec/_source/notice-reasons.json`（`RS-100` の場面）、`docs/spec/spec-ch4-15.md`（`AG-14` の ⑤ の ⚠️）、`docs/spec/_assets/design-mcp-relay.md`（5）、本書、`changelog.md`（1 行）、生成物、試験 `t-233-reason-words-tell-the-row.contract.test.ts`（`RS-100` の指紋）。

- 事実（統合役の実機の確かめ）: CR-882 より前の取次は、版を照らす前に、`https://goodrelax.github.io` と `null` の origin の昇格を 403 で断る。ブラウザーはページに閉じる符号 1006 だけを渡すので、ページには取次が止まっているときと同じに見え、`QN-18` ではなく `RS-100` が出る。
- ページは見分けられない: HTTP で取次を確かめる道は、`PO-7` の connect-src が `ws://127.0.0.1:*` だけなので無い（BGQA43 の問 3 a）。
- 持ち主の裁定（BGQA51 の a）: `RS-100` の次の一手に 4 つ目を足す —— 「4. それでも接続できないときは、GRS Relay が古いかもしれません。{downloadUrl} から GRS Relay の新しい版をダウンロードし、GRS Relay を起動し直してください。」/ "4. If GRS still cannot connect, GRS Relay may be old. Download the latest GRS Relay from {downloadUrl}, and start GRS Relay again."。`{downloadUrl}` は画面でダウンロードページ（`S-350`）へのリンクになる（今の語と同じ書き方）。
- 採らなかった案: pageUrl に版の印を入れて繋ぐ前に古い取次を判じる案（外に出る形が変わる。β の後の CR の候補）、CSP に `http://127.0.0.1:*` を足す案（問 3 a を覆す）。
- 数: 行・表・図は変わらない。状態機械とコードは変わらない（語と散文だけ）。
- 台帳（統合役に頼む文）: `rulings.md` に BGQA51 の逐語と「仕様に適用済（`RS-100` の次の一手）」。
- 試験の場面（PR #75 のレビューの求め 1）:

```gherkin
Scenario: A GRS Relay older than CR-882 refuses the page origin
  Given the GRS Relay Connection Dialog is open on the public GRS page
  And a GRS Relay built before CR-882 listens on port 52011
  When the person pastes the address of that GRS Relay and presses Connect
  Then GRS Relay refuses the upgrade with 403
  And the page raises the notice RS-100
  And the next step of RS-100 ends with step 4, which links to the download page S-350
```
- 持ち主の裁定（BGQA52 の問 1 の 2・3・4 はどれも a、2026-12-12）: 持ち主は「窓 はウインドウ で用語統一したはず。…ウインドウだと 何ウインドウなのかが分からない」と書いた。用語集は閉じるまでほかを操作できない窓を「ダイアログ」と呼ぶので、`U-69` の画面の名を用語集の名のまま「GRS Relay 接続ダイアログ」/ "GRS Relay Connection" とし、窓の題（`relayConnectionDialog` の `title`）もその名にした（`検索ウィンドウ` の題が名であるのと同じ形）。`RS-100` の手順 2・3 はその名で窓を指し、手順 4 の後に「GRS Relay を起動し直すと、アドレスが変わります。その後、手順 3 をもう一度行ってください。」/ "Starting GRS Relay again changes the address. Then do step 3 again." を足した（PR #75 のレビューの求め 2）。`RS-92` の「プライベートの窓」も「プライベート ウィンドウ」に直した（書き方は JDG-1857 の「ウィンドウ」）。
- 持ち主の裁定（BGQA53 の a、2026-12-12）: `RS-100` の手順 2・3 の英語で窓を指す名を、用語集の名 `the GRS Relay Connection Dialog` にそろえた（PR #75 の読み直しのレビュー）。窓の題の英語は BGQA52 のまま `GRS Relay Connection`。
