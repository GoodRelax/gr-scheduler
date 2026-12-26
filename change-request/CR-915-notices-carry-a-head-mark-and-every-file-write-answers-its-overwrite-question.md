# CR-915 —— BGQA83 の答えを仕様に入れる（通知の頭の印・3 つの面の見出し・GRS Relay の 2 つの通知・ファイルへ書くどの入口も上書きの問いに答える・ほか 7 つ）

> 状態: ⭐ **仕様を当てた。コードは 2 か所だけ変えた（`RS-104` の 1 枝と `RS-105` の 1 升 —— 下の注）。ほかの実装は 5 節の Implementer の 3 つの波が行う**。 —— 2026-12-25、Projects の Designer のスレッド「不具合の直し方の答えを仕様にする」（枝 `claude/project-thread-4brxx3`、develop `e64d9bf2` から）。
> 当てる裁定: `JDG-4751`〜`JDG-4754`・`JDG-4756`〜`JDG-4761`（BGQA83 の問 1〜4・6〜11）、BGQA83 の「決まったこと」の `DFC-2706`・`DFC-2707`、PR 164 の Verifier の指摘「遅延診断レポートの書き出しの穴」。
> 🔄 *2026-12-26 の 5 巡目: BGQA85 の問 1（`#` の鍵を変えた文書は今は断らない）と問 2（予定か実績を隠したマイルストーンの名前とマーカーを見えている菱形に寄せる）の答えを当てた（13.7）。コードは変えていない。*
> 🔄 *2026-12-25 の 4 巡目: PR 169 の 3 回目の確かめ（高 2・中 6・低 3）と、BOSS-Coordinator の決め、版の裁定（1.1.0）を当てた（13 節）。コードは変えていない。*
> 🔄 *2026-12-25 の 3 巡目: BGQA84 の問 3・4・5-1〜5-3・6 の答えを当てた（12 節）。コードは変えていない。*
> 🔄 *2026-12-25 の 2 巡目: PR 169 の Reviewer の指摘（A-1〜A-3・B-1〜B-3・検査 66・71）と BOSS-Coordinator の決め（B-1 の印の当て方）を当てた。変えた所は 11 節にまとめた。*
> ⛔ 入れない: `JDG-4755`（問 5、GRS Relay の再接続）は別の CR が扱う。
> 新しい ID（2026-12-25 19:20Z に develop `e64d9bf2` と開いている PR #158・#160〜#166 の差分で測り直した。どれも空いていた）: 表 `T-747`、行 ID の接頭辞 `NK`（`NK-1`〜`NK-5`）、`IMPS-2104`〜`IMPS-2106`、表 T-233 の `RS-104`・`RS-105`、表 T-059 の `DV-16`・`DV-17`、*2 巡目に `S-189a`（表 T-206）、3 巡目に表 `T-748`・接頭辞 `GK`（`GK-1`〜`GK-3`）・`EX-17`〜`EX-19`・表 T-234 の `QN-20`*。CR の番号は BOSS-Coordinator の見込み（CR-915）であり、Integrator が確かめる。
> 触ってよいファイル（始めに決めた。ほかは読むだけ）: 本 CR、`docs/spec/` の下の 1 節の表のファイル、`npm run gen` が書き直す生成物（`src/adapter/screen-renderer/display-words.json`・`src/adapter/screen-renderer/image-to-grs-json-prompt.json`・`src/use-case/advance-screen-session/notice-values.ts`）、`docs/development-records/changelog.md` の末尾の 1 行。vitest が赤くなったので、後から 2 つを足した: `src/use-case/advance-screen-session/agent-api-values.ts`（1 巡目 3 行、2 巡目 5 行）と、原稿を読む試験 4 つと補助 1 つ（`tests/contract/` の `cr-712-the-display-manner-of-every-task-group.contract.test.ts`・`t-233-reason-words-tell-the-row.contract.test.ts`・`state-machine-agent-api.contract.test.ts`・`relay-link-harness.ts`）。
> ⚠️ コードを変えた理由（規則 02 の 3.5）: 試験 `tests/contract/cr-767-wave-3-generated-judgments.contract.test.ts` は、状態機械の原稿の升ごとに、コードが同じ副作用を出すかを確かめる。原稿の `linked` × `relayLinkClosed` [`isRefusedByRelay`] の升を `RS-104` にすると、コードを直すまでこの試験が赤のまま残り、本 PR だけでは develop に入れられない。⇒ 升を読むコードの 3 行（副作用の型に `RS-104` を足し、その升の副作用を `RS-104` にする）を同じコミットに入れた。*2 巡目に、同じ理由で `disabled` × `rememberedEnablingLoaded` [`isRememberedEnabled`] の升に `RS-105` を足し、読むコード（副作用の型に `RS-105`、その升の副作用）を同じコミットに入れた（Reviewer の A-1）。* BOSS-Coordinator の「コードは変えません」から外れる所はこの 2 つだけである。
> ⚠️ PR 163（`CR-913`）と同じファイル（`tbl-glossary.md`・`tbl-row-id-prefixes.md`・`tbl-state-machines.md`・`display-words.json`・`glossary-tables.json`・`state-machines.json`・`changelog.md`）に、PR 166（`CR-914`）と同じファイル（`spec-ch4-13.md`）に触れる。同じ行には触れない（6 節の表）。生成物は、取り込む側が原稿を合わせた後に `npm run gen` で刷り直す。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の鎖

| 裁定・指摘 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| `JDG-4751`（問 1 の a） | 表示するタイムゾーンが 5 つ以上なら、先頭の 4 つを残し、`RS-51` で告げる | `FR-156` の `IMPS-738` に 2 文 |
| `JDG-4752`（問 2 の a） | アウトライン番号が変わったタスクだけ、WBS 番号と WBS の段を作り直す | 表 T-059 に `DV-16`・`DV-17`、表 T-033 の `EX-2` に 1 文、`ET-32` に注 |
| `JDG-4753`（問 3 の a） | 時刻を表示していないとき、進捗マーカーの 1 押しは予定の開始の日に既定の開始時刻を付けて書く | 表 T-021a の `PV-1` に 1 文 |
| `JDG-4754`（問 4 の a） | スキーマの `Passthrough` の説明（en）と `ET-32`（ja）に 1 文ずつ | GQA の案の文をそのまま足した |
| `JDG-4756`（問 6 の a） | 初めの接続を断られたときだけ、新しい通知を出す | 表 T-233 に `RS-104`、`AG-12` の ② と `RS-90` と状態機械 `agentApiRelayLinkStateMachine` の 1 升 |
| `JDG-4757`（問 7 の a） | 起動時に「Agent API が有効」と告げる | 表 T-233 に `RS-105`、`NT-4` に 1 句 |
| `JDG-4758`（問 8 の b） | 言葉の代わりに印を出す。内容によって ⛔ ⚠️ ✅ ❓ 🔄 を使う | 表 `T-747`（`NK-1`〜`NK-5`）、`IMPS-2104`・`IMPS-2105`、`NT-5` に 1 文 |
| `JDG-4759`（問 9） | 見出しは名詞の形。日本語「透かし解除」「差分確認」「インポート結果」、英語は案のまま | 表 T-103 の `U-60`〜`U-62` に見出しの句、`U-61` と `MG-3` の「差分の確認」を「差分確認」に |
| `JDG-4760`（問 10 の a） | 色の行だけ項目名の欄を狭める | `FR-006` の `IMPS-33` に 2 文 |
| `JDG-4761`（問 11 の a） | 後続がラベルを持つときは、段の間の通路を通る形で結ぶ | 表 T-222 の `RP-1` の状況と注 |
| BGQA83 の「決まったこと」の `DFC-2706` | マーカーも、予定と実績の外側のひし形から測る | 表 T-273 の `LP-7` と注 |
| BGQA83 の「決まったこと」の `DFC-2707` | ラベルの隙間を、縁取りの外から測る | `IMPS-2106` と注 |
| PR 164 の Verifier の指摘（遅延診断レポートの書き出しの穴） | 上書きの問いにどう答えても何も書かれず、その後の保存・書き出し・開くが全部失敗する | 表 T-290 の 3 つの出来事 |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-006`（マニュアルを読まずに使える）—— 通知の種類が頭の印で分かれ（`NT-5` の MUST を満たす）、3 つの面に見出しが出て、2 つ目のタブで断られた人に効く次の一手を告げ、起動時に Agent API が有効なことに気づける。
- `CH-10`（MSPDI で往復する）—— WBS 番号が、書き出す木と食い違わなくなり、動かしていないタスクでは相手の書式を保つ（`FR-021`・`FR-057`）。スキーマの `Passthrough` の説明が PR 160 の中身を言う。
- `CH-11`（予定と実績）—— 進捗マーカーの 1 押しとダミーの掴み（`GO-7`）が同じ値を書く。
- `GL-003`（ぬるサク）・`FR-109` —— 依存線が担当と進捗のラベルとマーカーの下を通らない（`JDG-1900`）。
- `FR-060`・`FR-134`・`FR-155` —— ファイルへ書くどの入口でも、上書きの問いに答えた後に次の保存が通る。

### ② レビュー観点のどの条項を当て、何が出たか

規則 07 の **R1b**（文の決まり・仕様の重複・食い違い）と **R1** の検証可能性、規則 02 の 1 節の 2（`impact.py` と `induced.py`、2 節に結果）、規則 02 の 3.5（原稿の行と読む側を同じ巡で着地させる）。

出たこと（印と既存の規則）: 本書は ⛔ ⚠️ ⭐ を文の頭の印に使う（規則 03）。表 T-747 の印は画面に描く字なので、表の頭に「本書の印とは別物」と書き、表の中では印を符号の位置（U+…）と一緒にコードの中に書いた。⚠️ の字は持ち主の書いたとおり U+26A0 U+FE0F（絵の字の形）にした。

出たこと（印の当て方）: 印を作法（表 T-037 の行）だけで決めると、作法が `NT-5` の行のうち「コピーしました」（`RS-65`・`RS-68`）が ⚠️ になる。⇒ 行を上から当てる表にし、作法で決まらない行を名で拾う `NK-3`（✅）・`NK-4`（🔄）を上に置いた。

出たこと（読み上げの名）: 支援技術による読み上げは対象外（表 T-004 の `LM-2`）だが、字だけの入口に名を添える今の持ち方（表 T-017b の `CV-9` の「T」「O」、`color-field-drawing.ts` が辞書の語を `title` と `aria-label` に入れる）がある。⇒ 印の名を辞書に持ち、ツールチップと支援技術向けの名に使い、画面には刷らないと書いた（`IMPS-2105`）。

出たこと（3 つの面の見出しと辞書の名簿）: 辞書の `surfaces` の名簿は、表 T-109 の `IC-52`（面を閉じる入口）の面の欄から起こす（`tools/generate_display_words.py` の `CLOSE_SURFACE_ROW`）。`U-60`〜`U-62` は `IC-52` で閉じないので名簿に無く、語だけを足すと生成器が拒む。⇒ 仕様（表 T-103）に「見出しを置く・語は辞書の `surfaces`」と書き、語と名簿の直しは同じ波で Implementer が当てる（規則 02 の 3.5）。語は 5 節に書いた。

出たこと（表示するタイムゾーンの件数）: `RS-51` の件数は「収めた鍵の数」（表 T-233）なので、5 つ目から後をいくつ捨てても 1 件（`S-575` の鍵 1 つ）と数えると書いた。GQA の図の「（1 件）」と同じ。

出たこと（WBS の作り直しの元）: 「アウトライン番号が取り込んだときから変わったか」を判じるには、取り込んだときの番号が要る。今の取り込みは `OutlineNumber` を消費して捨てる（`mspdi-codec.ts` の `TASK_REBUILT`）。🔄 *2 巡目: 鍵を足さずに判じる道を探した（11 節の A-2）。持ち越した `WBSLevel` と今の段を比べる道は、同じ段のまま親を移した（GQA の図の「画面設計」）・兄弟の順を入れ替えたタスクを見落とす。持ち越した `WBS` と今の道すじを比べる道は、相手の独自の書式（例 `PRJ-1.1`）では判じられない。親の `WBS` が子の `WBS` の頭にあるかを見る道は、GQA の図の「画面設計」は拾うが、兄弟の順の入れ替えと、親の字を頭に持たない書式を見落とす。どちらも裁定（問 2 の a）と同じ結果にならない。⇒ 鍵が要る。1 巡目の形（要素の名のまま `OutlineNumber`）は、`Passthrough` の「GRS が使わず書き戻す」と食い違い、書き出しが外し忘れると `Task` に `OutlineNumber` が 2 つ並ぶ。⇒ 前例 `#StopCountedFrom`（`IMPS-423`、取り込んだ字を GRS が持ち、MSPDI に書かない）と同じ `#` 付きの鍵 `#ImportedOutlineNumber` に改めた。鍵の名は外に出る名なので、BGQA84 の問 6 で持ち主に問う（③ の 2、7 節の ❓ 4）。*

出たこと（`PV-1` と `GO-7`）: `GO-7` は時刻を表示していないとき「`actualStart` ＝ 予定の開始日」と書き、日付だけの字は表 T-350 の開始の側で読むので、既定の開始時刻が付く。`PV-1` に同じ値を書く文を足し、`GO-7` は変えない。

出たこと（`RP-1` の除き方）: 対向族で入口が後続の開始の辺のとき（`FS`）だけ、ラベルが入口の手前に立つ。入口が終了の辺のとき（`SF` を `IMPS-1325` で返した形）はラベルが反対側にあるので当たらない。⇒ 「入口辺の手前に…ラベルを描いていない」と書き、当たらない線は今の `RP-4` の「同じ段で `RP-1` に当たらない」に入る。`RP-4` は変えない。

出たこと（T-290 の穴の原因）: `IC-140`・`IC-169` の書き出しは `fileFlow/documentFileWriteAsked` を通らず、`fileOperationStateMachine` が `idle` のまま上書きの問い（`QN-4`）を立てる。`idle` の升は `confirmationAnswered` に何もしないので、問いの答えが書き込みに届かず（`answerOverwriteQuestion` が呼ばれない）、シェルの書き込みが待ち続ける。⇒ 2 つの入口を `documentFileWriteAsked` の `writeForm` に足し（`delayReportExport`・`delayFixRecordExport`）、`writingDocumentFile` の今の升（`QN-4` の答え → `answerOverwriteQuestion`、終わり → `documentFileWriteEnded` → `idle`）に載せた。`overwriteQuestionRaised` は `writingDocumentFile` の間だけ来ると書き、`documentFileWriteEnded` に「取りやめた」を足した。升も状態も足していない。

出たこと（OKPN・OMPV、規則 07 の R2）: 足した・変えたデータの要素を 1 つずつ見た。`writeForm` の 2 つの値（`delayReportExport`・`delayFixRecordExport`）は、どちらも「何をどの形でファイルへ書くか」の 1 種類の値で、既にある `save`・`beforeFixOverwrite`・`beforeFixBackup` と同じ種類であり、1 つの値が 1 つの入口（`IC-140`・`IC-169`）だけを指す。*`Task` の `grs.passthrough` の `#ImportedOutlineNumber` は、`#StopCountedFrom` と同じ「GRS が持つ、要素でない鍵」の種類で、意味は「インポートしたときの `Task/OutlineNumber` の字」1 つである —— 要素の名の鍵（GRS が使わず書き戻す）とは `#` で分かれ、1 つの鍵の空間に 2 つの意味が混ざらない（OKPN）。*`DV-16`・`DV-17` は MSPDI の `Task/WBS`・`Task/WBSLevel` の 1 つずつで、`GRS JSON` の鍵ではない。表 T-233 の `RS-104` は「初めの接続を取次が断った」、`RS-90` は「繋いでいた接続が切れ、繋ぎ直しもどれも繋がらなかった」で、1 つの行が 2 つの場面を持っていたのを 2 行に分けた（OMPV）。表 T-747 の `NK-` の行は印 1 つに 1 行で、1 つの理由に当たる印は行を上から当てて 1 つに決まる（OKPN）。

出たこと（文の決まり、規則 07）: 足した文は主語（`GRS`・取次・人・持ち主）と動詞を持ち、代名詞を使わない。受け身は使っていない。

出たこと（外に出る名と文）: 新しい画面の語は `RS-104`・`RS-105` の文だけで、どちらも持ち主が BGQA83 の問 6・問 7 で選んだ文を一字も変えずに入れた。スキーマの `Passthrough` の説明（en）の 1 文目は問 4 の案のまま、*最後の 2 文（`#ImportedOutlineNumber`）*は本 CR が書いた —— 外に出る説明なので Opus 5.5 high の確かめが要る。*2 巡目に、比べる 2 つ（木から作り直した `OutlineNumber` と `#ImportedOutlineNumber`）を文の中で名指した（Reviewer の A-2）。*印の名と、文書でないファイルの上書きの問いの文は、案だけを 7 節に書き、持ち主に問う（③ の 7・8）。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **印の当て方**: ⛔ ＝ 受け付けなかった・失敗した・上限（作法 `NT-1`・`NT-3a`・`NT-6`）*と `RS-90`*、⚠️ ＝ 注意付きで受け付けた・破壊的な結果・起動時の用件（`NT-3`・`NT-4`・`NT-5`）、✅ ＝ 求めたことを済ませた（`RS-65`・`RS-68`）、🔄 ＝ GRS が自ら数え直した・収めた・1 つを採った・外した（*`RS-51`・`RS-52`・`RS-60`・`RS-98`*）、❓ ＝ 問い（表 T-234 の全行）。*2 巡目: Reviewer の B-1 の見立てに BOSS-Coordinator が合わせると決めた（`RS-90` は ⛔、`RS-105` は ⚠️、`RS-51`・`RS-60`・`RS-98` は 🔄）。持ち主の「内容によって使え」に沿い、後から変えられるので問わない。*`Import Report` の行にも同じ印を置く。
2. ❓ *（2 巡目に問いへ移した）* **WBS の作り直しの元を、`Task` の `grs.passthrough` の `#ImportedOutlineNumber` に持つ**（`#StopCountedFrom` と同じ形、MSPDI に書かない）。鍵の名は BGQA84 の問 6 で持ち主に問う。前の版で読んだ文書（鍵を持っていない）では、持ち越した `WBS` をそのまま返す（今の振る舞い）。波 C の ⑤ は答えを待つ。
3. ⭐ ~~`RS-105` の印は 🔄~~ *2 巡目: `RS-105` の印は ⚠️（作法 `NT-4` のまま `NK-2` に当たる）。AI が文書に触れうることへの注意だから（B-1）。*
4. ⭐ **`RS-104` の作法は `NT-3a`（失敗）、印は ⛔。** `RS-90` の作法（`NT-5`）は変えない。
5. ⭐ ~~色の行の項目名の欄の幅を、割合を測らずに式で決めた~~ *2 巡目: 持ち主の文（「割合は実装のスレッドが測って決める」）に戻し、色の行の項目名の欄の割合を設定値 `S-189a` に持つ。値は波 B のスレッド「色の欄と依存線の描き方を直す」の測り（窓 1090×520、スクロールバー 15 px で上限 34.1 %、17 px なら 33.5 % —— 33 % にした）。割合だけではパネルを狭めたときに行の幅およそ 204 px より下ではみ出すので、1 巡目の式（`S-190` も引く形に直した）を上限として残した。項目名が収まらないときは今の `IMPS-36`〜`IMPS-39` で折る（Reviewer の B-3）。*
6. ⭐ **遅延診断レポートと修正の記録の書き出しを、文書の保存と同じ書き込みの状態に載せた。** 書き出しの間は、別の保存・開くを `RS-27` で断る（今の `writingDocumentFile` の升のまま）。*⚠️ 振る舞いの変化（Reviewer の A-3）: 逆に、開く・取り込み・合流の途中（`fileOperationStateMachine` が `idle` でない間）に `IC-140`・`IC-169` を押すと、`RS-27`（出さない）で捨てる。今までは並べて書けた。遅延診断レポートは同じページの浮く窓（`U-66`）であり、長く待つ状態（`awaitingOpenChoice`・`awaitingDiscardAnswer`・`awaitingMergeMapping`）はどれも面（`U-56`・`U-55`・`U-61`）を手前に立てるので、人は待っている物を見ている —— `RS-27` を出さない理屈が当たると判じた。黙って捨てるのが分かりにくいと分かれば、`RS-27` を出す形にする CR を起こす。*
7. ❓ **印の名（ツールチップの語）は案のまま当てない**（7 節）。名を辞書に足すのは持ち主の答えの後。
8. ❓ **レポート・修正の記録・バックアップの上書きの問いの文は、今の `QN-4`（文書の保存向けの文）のまま**にした。合う文の案を 7 節に書いた。
9. ❓ **用語集の `importReportDialog` の日本語の名「インポート報告ダイアログ」は変えていない。** 見出しの「インポート結果」と揃えるかを問う（7 節）。`differenceReviewDialog` は既に「差分確認ダイアログ」で、見出しと合う。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | 表示するタイムゾーンが 4 つより多いとき、先頭の 4 つを残して `RS-51` で告げる | `IMPS-738` | `docs/spec/spec-ch4-11.md` |
| 2 | 道すじが変わったタスクだけ `WBS`・`WBSLevel` を作り直す | `EX-2`、表 T-059 の `DV-16`・`DV-17`、`ET-32` | `docs/spec/spec-ch4-13.md`、`docs/spec/_source/erd.json`（→ `_assets/fig-erd-detail.md`・`grs-document.schema.json`） |
| 3 | 時刻を表示していないときの `actualStart` は、予定の開始の日に既定の開始時刻 | `PV-1` | `docs/spec/spec-ch4-06.md` |
| 4 | `Passthrough` の説明（en）と `ET-32`（ja）に 1 文ずつ | `ET-32` | `docs/spec/_source/erd.json` |
| 5 | 2 つ目のタブで初めの接続を断られたときの通知 | 表 T-233 の `RS-104`・`RS-90`、`AG-12` の ②、表 T-296 の `agentApiRelayLinkStateMachine` の `linked` × `relayLinkClosed` の 1 枝 | `_source/notice-reasons.json`・`_source/display-words.json`・`spec-ch4-15.md`・`_source/state-machines.json`・`_assets/design-mcp-relay.md` |
| 6 | 起動時に Agent API が有効と告げる | 表 T-233 の `RS-105`、`NT-4`、*表 T-296 の `agentApiEnablingStateMachine` の `disabled` × `rememberedEnablingLoaded` の 1 升* | `_source/notice-reasons.json`・`_source/display-words.json`・`spec-ch4-16.md`・*`_source/state-machines.json`* |
| 7 | 通知と問いの頭の印と、印の名の扱い | 表 `T-747`（`NK-1`〜`NK-5`）、`IMPS-2104`・`IMPS-2105`、`NT-5`、接頭辞 `NK` | `spec-ch4-16.md`・`_source/row-id-prefixes.json` |
| 8 | 3 つの面の見出し（名詞の形、*語も本文に*）と「差分確認」 | 表 T-103 の `U-60`〜`U-62`、表 T-032 の `MG-3` | `_source/glossary-tables.json`・`spec-ch4-13.md` |
| 9 | 色の行だけ項目名の欄を狭める | `IMPS-33`、*`S-189a`* | `spec-ch4-03.md`・*`_source/settings.json`* |
| 10 | ラベルを横切る水平 1 本をやめ、通路を通す | 表 T-222 の `RP-1` と注 | `spec-ch6-7.md` |
| 11 | マイルストーンのマーカーを外側の菱形から測る | 表 T-273 の `LP-7` と注 | `spec-ch4-09.md` |
| 12 | ラベルの隙間を縁の外の端から測る | `IMPS-2106` と注 | `spec-ch4-09.md` |
| 13 | ファイルへ書くどの入口も、上書きの問いに答えた後に次の保存を受ける | 表 T-290 の `documentFileWriteAsked`・`overwriteQuestionRaised`・`documentFileWriteEnded` | `_source/state-machines.json` |

### 1.1 EARS の文（要約）

- `IMPS-738`: もし表示するタイムゾーン（`S-575`）が 4 つより多い場合、`GRS` は、先頭の 4 つを残し、5 つ目から後を捨てること。件数は `S-575` の鍵 1 つと数え、`RS-51` で告げる。
- `EX-2`: `GRS` は、`Task/WBS` と `Task/WBSLevel` を、道すじ（`DV-6`）がインポートしたときから変わったタスクだけ作り直し、ほかのタスクでは持ち越した値を返すこと。
- `PV-1`: 時刻を表示していない間、もし覚えている実績が無い場合、`GRS` は、`actualStart` を `start` の日とし、時刻を表 T-350 の開始の側の時刻（文書の既定の開始時刻）とすること。
- `AG-12` の ②: もし初めの試みで繋いだ接続を取次が版の違いのほかの理由で断った場合、`GRS` は、繋ぎ直しを試みずに、表 T-233 の `RS-104` を告げること。
- `IMPS-2104`: `GRS` は、通知の欄に立てる 1 枚の頭に、その 1 枚が運ぶ理由の表 T-747 の印を 1 つ置くこと。`GRS` は、問いの文の頭に `NK-5` の印を置くこと。
- `IMPS-2105`: `GRS` は、印の名を、印のツールチップと支援技術向けの印の名に使うこと。`GRS` は、印の名を画面に字として刷らないこと。
- `IMPS-33`: *`GRS` は、色の行の項目名の欄の幅を、行の幅（縦のスクロールバーを除くパネルの中身の幅）の `S-189a`（33 %）の割合とすること。ただし、行の幅から色の欄の 1 段目の幅と `S-190` を引いた幅のほうが狭いときは、引いた幅とすること（2 巡目）。*
- `RP-1`: 同じ段で、入口辺と出口辺の間隔が入口の走り以上で、入口辺の手前に後続の担当と進捗のラベルを描いていないとき、`GRS` は、出口辺から入口辺へ水平に 1 本で結ぶ（ほかは `RP-4`）。
- `LP-7`: `GRS` は、マイルストーンのマーカーを、描いている予定の菱形と描いている基準の菱形のうち右端が右にあるほうの右端から `S-584` だけ右に置くこと（隠した菱形は測らない、BGQA85 の問 2）。
- `IMPS-2106`: `GRS` は、`IMPS-1715`〜`IMPS-1717` の `S-302` を、担当と進捗のラベルの縁の外の端から測ること。
- 表 T-290: `IC-140`・`IC-169` を押したとき、`GRS` は、`fileOperationStateMachine` を `writingDocumentFile` へ進めてから書くこと。上書きの問いに答えたとき、`GRS` は、答えを書き込みに渡し（「続ける」なら書き、`No` か `Esc` なら書かない）、`idle` へ戻ること。

### 1.2 場面（Gherkin、実装の波の試験の元。`08-10-test.md` には足していない —— ③ の理由は 5 節の注）

```gherkin
Feature: 通知の頭の印（BGQA83 の問 8）
  Scenario: 受け付けなかった通知と注意付きで受け付けた通知は、頭の印で分かれる
    Given 文書を開いている
    When 人が、稼働する曜日が 1 つも無い暦を文書の暦にしようとする
    Then GRS は、通知の頭に ⛔ を置く
    When 人が、Agent API を無効にする
    Then GRS は、RS-20 の通知の頭に ⚠️ を置く
    And 2 つの通知の頭の印のツールチップは、辞書の印の名である

Feature: ファイルへ書くどの入口も、上書きの問いに答えた後に次の保存を受ける（表 T-290）
  Scenario Outline: 遅延診断レポートを中身のあるファイルへ書き出す
    Given 遅延診断レポートの窓を開いている
    When 人が、IC-140 を押し、保存の選び窓で中身のあるファイルを選ぶ
    Then GRS は、上書きの問いを出す
    When 人が、問いに <答え> で答える
    Then GRS は、選んだファイルの中身を <中身> にする
    When 人が、Ctrl ＋ S を押す
    Then GRS は、文書を保存し、「Writing to a file is not available here.」を告げない
    Examples:
      | 答え     | 中身             |
      | Yes      | レポートの文字列 |
      | No       | 前のまま         |
      | Esc      | 前のまま         |

Feature: 2 つ目のタブで断られた接続（BGQA83 の問 6）
  Scenario: 別のタブが繋がっている間に、このタブで Agent API を押す
    Given 1 つ目のタブが GRS Relay に繋がっている
    When 人が、2 つ目のタブで Agent API を押し、GRS Relay が初めの接続を断る
    Then GRS は、2 つ目のタブで RS-104 を告げ、繋ぎ直しを試みない

Feature: 起動時に Agent API が有効と告げる（BGQA83 の問 7）
  Scenario: 前に有効にしたブラウザーで GRS を開く
    Given このブラウザーで、前に Agent API を有効にした
    When 人が、GRS を開く
    Then GRS は、RS-105 を 1 度告げ、頭に ⚠️ を置く
    And GRS は、ページを開いている間、RS-105 をもう告げない

Feature: WBS 番号（BGQA83 の問 2）
  Scenario: 親を移したタスクだけ、WBS 番号を作り直す
    Given MSPDI を取り込んだ文書で、自分のタスクグループを持つ要約タスク「画面設計」の WBS は 1.1、「実装」の WBS は PRJ-2 である
    When 人が、「画面設計」のタスクグループを「実装」のタスクグループの下へ移し、MSPDI へ書き出す
    Then GRS は、「画面設計」の WBS に 2.1、WBSLevel に 2 を書く
    And GRS は、「実装」の WBS に PRJ-2 を書く
  # 葉のタスクをほかのタスクグループへ載せ替える命令（CM-19）は taskGroupId だけを書き、木の親を変えないので、この場面は要約タスクで起こす（PR 174 の Verifier の付記）
```

## 2. 影響（`impact.py` と `induced.py` で測った。2026-12-25、develop `e64d9bf2`）

```
誘導部分グラフ（NT-1 NT-4 NT-5 T-037 T-233 RS-90 AG-12 U-60 U-61 U-62 T-103 IMPS-738 S-575 RS-51 OP-6
  EX-2 DV-6 ET-32 PV-1 GO-7 IMPS-33 CV-9 S-189 S-603 RP-1 RP-4 T-222 LP-7 IMPS-1715 IMPS-1716 IMPS-1717
  S-302 S-34 T-290 DI-4 QN-4 RW-20 IC-140 IC-169 MG-3 T-273）:
  種 36 / 41 が仕様の対象（IMPS- の行 5 つはグラフの対象ではない）、種の間の辺 27、閉路 3
  大きさ 2 : AG-12 RS-90      → 両方を 1 回の書き込みで書いた（AG-12 の ② の 1 文と RS-90 の場面の 1 文）
  大きさ 3 : OP-6 RS-51 U-62  → U-62 だけを書いた（見出しの句）。OP-6・RS-51 は読んだだけ
  大きさ 2 : IC-169 RW-20     → どちらも書いていない（T-290 の出来事が IC-169 と RW-20 を指す）
```

書く前の `impact.py`（指す要求 / 参照）: `NT-4` 0/3、`NT-5` 2/19、`T-233` 要求 46、`RS-90` 1/7、`AG-12` 4/125、`U-60` 4/22、`U-61` 6/33、`U-62` 5/27、`RS-51` 2/5、`OP-6` 7/15、`EX-2` 3/6、`DV-6` 1/1、`ET-32` 0/1、`PV-1` 1/6、`GO-7` 2/7、`CV-9` 5/38、`RP-1` 1/4、`RP-4` 0/2、`LP-7` 1/4、`S-302` 1/6、`S-34` 2/6、`T-290` 要求 7、`QN-4` 0/5、`RW-20` 3/9、`IC-140` 2/9、`IC-169` 3/6、`MG-3` 1/2。書いた後の数は 4 節。

- 裁かれた行との突き合わせ（規則 02 の 1 節の「導いた条項」）: `JDG-1900`・`JDG-1901`（`RP-2`・`RP-3` の通路）・`JDG-4517`（`IMPS-1716`）・`JDG-300`・`JDG-4746`・`JDG-4747` を `rulings.md` で読んだ。本 CR の文はどれとも食い違わない。`IMPS-1716` と `RP-2`〜`RP-8` は変えない。
- 外部契約: `GRS JSON` のスキーマは `Passthrough` の説明の文だけが変わる（型・必須は変わらない —— `grs-document.schema.json` の差分は `description` の 1 行）。*⚠️ 2 巡目: `Task` の `grs.passthrough` に GRS が持つ鍵 `#ImportedOutlineNumber` が 1 つ増える（スキーマの型は今の `additionalProperties` で受ける）。鍵の名は外に出る名なので BGQA84 の問 6 で問う。*Agent API・MCP の名は変わらない。
- 画面の語: `RS-104`・`RS-105` の 2 つの項が増える。ほかの語は変わらない。

## 3. 変えない範囲

| 対象 | 理由 |
| --- | --- |
| `AG-12` の再接続の打ち切りと再接続の知らせ（問 5） | `JDG-4755` は別の CR が扱う |
| 表 T-234 の `QN-4` の文 | 文書でないファイルの上書きの文は持ち主に問う（③ の 8） |
| 辞書の `surfaces` の 3 つの語と印の名の項 | 生成器の名簿と同じ波で当てる（② の「3 つの面の見出し」、③ の 7） |
| 用語集の `importReportDialog` の名 | ③ の 9 |
| `GO-7`・`RP-2`〜`RP-8`・`IMPS-1716`・`S-189`・`S-302`・`S-34` | 指すだけ。値と文は変えない |
| `08-10-test.md` | 新しい場面の番号は PR 163 の `SCN-168`〜`SCN-172` と重なりうるので、PR 163 が入った後に試験の波が足す |

## 4. 数（実測）

- 予測: 表 +1（`T-747`）、行 +12（`NK-1`〜`NK-5`・`IMPS-2104`〜`IMPS-2106`・`RS-104`・`RS-105`・`DV-16`・`DV-17`）、接頭辞 +1（`NK`）、UID +0、図 +0、場面 +0。書き換える行 12（`IMPS-738`・`EX-2`・`PV-1`・`IMPS-33`・`RP-1`・`LP-7`・`NT-4`・`NT-5`・`AG-12`・`U-60`〜`U-62` は 1 行ずつ、`MG-3`）、状態機械の升 1 と出来事 3。
- 実測は 8 節（検査の結果）に貼る。

## 5. 実装の分け方の案（ファイルが重ならない 3 つの波）

| 波 | 中身 | 触るファイル（見込み。`grep` で測った 2026-12-25） | 待つもの |
| --- | --- | --- | --- |
| A 画面の言葉と印 | ① 辞書に印の名の節（例 `noticeMarks`、行は `NK-1`〜`NK-5`）を足し、名簿を表 T-747 から起こす ② `surfaces` の名簿に `U-60`〜`U-62` を足し、3 つの見出しの語を足す（ja「透かし解除」「差分確認」「インポート結果」、en「Watermark Unlock」「Difference Review」「Import Report」）③ 通知の 1 枚・`Import Report` の行・問いの頭に印を描き、名を `title` と `aria-label` に入れる（`IMPS-2104`・`IMPS-2105`）④ 3 つの面に見出しを描く | `tools/generate_display_words.py`、`docs/spec/_source/display-words.json`（印の名と見出しの項だけ）と生成物、`src/framework/dom-screen-surface/notices-drawing.ts`、`src/framework/dom-screen-surface/open-modals-drawing.ts`、`src/adapter/screen-renderer/open-modals.ts`、通知の値を組む所（`src/use-case/advance-screen-session/` の通知の値。生成の `notice-values.ts` の外） | 持ち主の答え（7 節の ❓ 1）—— 名を足す前に答えが要る。見出しは待たない |
| B 描画の位置 | ① `LP-7` のマーカー ② `IMPS-2106` のラベルの隙間 ③ `RP-1` に当てる条件（後続がラベルを描いているか）④ `IMPS-33` の色の行の項目名の欄（*2 巡目: `S-189a` の割合*） | `src/entity/layout-engine/schedule-layout/label-placement.ts`、`src/entity/layout-engine/schedule-geometry/dependency-route.ts`（と呼ぶ `schedule-geometry.ts`）、`src/framework/dom-screen-surface/properties-panel-drawing.ts`・`color-field-drawing.ts` | 無い（PR 165 が `src/adapter/screen-renderer/properties-panel.ts` を直しているので、そのファイルは触らずに済む形にする） |
| C 読み書きと状態 | ① 表 T-290: `IC-140`・`IC-169` を `documentFileWriteAsked` で送り、`writeForm` に 2 つの値を足す ② （`RS-104` は本 CR が当てた）③ *（`RS-105` の升とコードは 2 巡目に本 CR が当てた）* ④ 表示するタイムゾーンを 4 つに収める ⑤ MSPDI の `OutlineNumber` を `#ImportedOutlineNumber` に持ち越し、`WBS`・`WBSLevel` を作り直す（*書き出しは `#` の鍵を MSPDI の子に書かない —— `writtenTaskPassthrough` が `#StopCountedFrom` を外す所と同じ*）⑥ `PV-1` の時刻 ⑦ *`IC-140`・`IC-169` の中身は押した時点の窓の中身で取り、終わりは必ず `documentFileWriteEnded`（`documentFileSaved` を送らない）* | `src/framework/single-html-shell/delay-diagnostics-report-window.ts`・`document-file-flow.ts`・`action-carry-out.ts`・`frame-loop.ts`・`single-html-shell.ts`・`outcome-notices-and-questions.ts`、`src/use-case/advance-screen-session/file-flow-values.ts`、`src/adapter/document-codec/mspdi-codec.ts`・`json-codec.ts`、`src/use-case/import-document/import-document.ts`、`src/use-case/edit-document/task-plan-actual.ts` | PR 164（`document-file-flow.ts`・`frame-loop.ts`）と PR 165（`frame-loop.ts`・`single-html-shell.ts`）が develop に入った後に枝を切る。*⑤ は BGQA84 の問 6 の答えを待つ* |

- 3 つの波が同じファイルに触れるのは、波 A と C の通知の理由の名簿（生成物 `notice-values.ts`）だけで、どちらも原稿を変えずに読むだけである。
- 試験: 1.2 の場面を、波ごとに仕様だけを読む試験にする。`08-10-test.md` の `SCN-` の番号は、PR 163 が入った後の試験の波が取る。
- 生成の注意（規則 02 の 3.5）: 波 A は、辞書の節と生成器と読む側を 1 つのコミットで入れる。足した節を読む側が無いまま生成すると、名簿の検査が拒む。

## 6. PR 163・PR 166 と重なる所

| ファイル | 本 CR が触れた所 | PR 163 | PR 166 |
| --- | --- | --- | --- |
| `_source/glossary-tables.json`・`_assets/tbl-glossary.md` | `U-60`〜`U-62` の 3 行 | `HR-`・`IC-171`〜`IC-173`・`U-22`・`U-66` の行（別の行） | — |
| `_source/state-machines.json`・`_assets/tbl-state-machines.md` | `fileFlow` の 3 つの出来事、`agentApi` の 1 枝 | `HF-`・タスクグループの木の行（別の領域） | — |
| `_source/display-words.json`・生成物 | `reasons` に 2 項 | `icons` ほか（別の節） | — |
| `_source/row-id-prefixes.json`・`tbl-row-id-prefixes.md` | `NK` の 1 項 | 接頭辞の件数の列 | — |
| `spec-ch4-13.md` | `EX-2`・`MG-3` | `EX-` の別の行（1 行） | `EX-10` |
| `changelog.md` | 末尾に 1 行 | 末尾に 1 行 | 末尾に 1 行 |

取り込む側は、原稿を 3 つとも入れた後に `npm run gen` で生成物を刷り直す（生成物の衝突は原稿から解ける）。

## 7. 持ち主に問うこと（*1〜4 は BGQA84 で答えが出た（12 節）。残りは 0*）

1. ❓ **印の名（ツールチップと支援技術向けの名）の語。** 案:

   | 行 | 印 | ja | en |
   | --- | --- | --- | --- |
   | `NK-1` | ⛔ | できませんでした | Not done |
   | `NK-2` | ⚠️ | 注意 | Caution |
   | `NK-3` | ✅ | 済みました | Done |
   | `NK-4` | 🔄 | GRS が変えました | Changed by GRS |
   | `NK-5` | ❓ | 問い | Question |

2. ❓ **文書でないファイル（遅延診断レポート・修正の記録・直す前のバックアップ）の上書きの問いの文。** 今は文書の保存向けの `QN-4`（「開いたときと同じ文書ではありません。上書きしますか？ 開いてから今までにファイルへ加えられた変更は失われます」）が出る。案（表 T-234 に `QN-20` を足す）: ja「選んだファイルには中身があります。上書きしますか？ 上書きすると、選んだファイルの今の中身は失われます」、en「The chosen file is not empty. Overwrite the chosen file? Overwriting loses the current contents of the chosen file.」
3. ❓ **用語集の `Import Report` の日本語の名。** 見出しは「インポート結果」、用語集の名は「インポート報告ダイアログ」。案 a: 用語集を「インポート結果ダイアログ」に揃える ／ 案 b: 今のまま（見出しと用語集の名が違う）。
4. ❓ *（2 巡目）* **WBS の作り直しの元を持つ鍵の名と形。** 案 a（推奨）: `Task` の `grs.passthrough` に `#ImportedOutlineNumber`（`#StopCountedFrom` と同じ形、MSPDI に書かない）／ 案 b: 要素の名のまま `OutlineNumber`（1 巡目の形。書き出しが外す名簿に足し、`Passthrough` の 1 文目に例外を書く）／ 案 c: 鍵を足さず、持ち越した `WBSLevel` が今の段と違うか、親の `WBS` が子の `WBS` の頭に無いタスクを作り直す（兄弟の順の入れ替えと、親の字を頭に持たない独自の書式を見落とす）。

## 8. 検査の結果（実測）

すべて develop `e64d9bf2` の上で、2026-12-25 に測った。

- 新しい行 ID（`git diff -U0 origin/develop -- docs/spec` の `+| ID` から `-| ID` を引いた）: `DV-16` `DV-17` `IMPS-2104` `IMPS-2105` `IMPS-2106` `NK-1`〜`NK-5` `RS-104` `RS-105` の 12 —— 予測どおり。書き換えた行は 15（同じ行 ID の消して足した組）。
- 検査 5〜10 の数: 前 `tables=406  figures=33  rows=3690  uids=238`、後 `tables=407  figures=33  rows=3699  uids=238`（表 +1。検査の `rows` は `_assets` の生成した表の行を数えないので +9）。
- `npm run gen:check`: `docs/development-records/test-inventory.md` が古いと言われたので `npm run gen:tests` で刷り直した。ほかは一致（`fig-components` と `view-*` の図は道具が無く確かめていない —— 本 CR は図に触れない）。⚠️ `npm run gen` の全体は、クラウドに `draw.py`（drawio-uml の技能）が無いので `gen:components` と `gen:relations` の図の段で止まる。残りの段は 1 つずつ走らせた。
- `npm run typecheck`: exit 0。
- `npx vitest run`: `Test Files  842 passed (842)` / `Tests  64863 passed | 53 expected fail | 24 skipped | 10 todo (64950)`。
  - 1 回目は 4 ファイル 8 件が赤だった: 表 T-233 の行の数（90 → 92）と辞書の項の数（85 → 87）、`RS-90`・`RS-104`・`RS-105` の場面と語の指紋、表 T-296 の升（`RS-90` → `RS-104`）、原稿の升とコードの副作用の突き合わせ。場面と語は読み合わせてから指紋を書いた。試験を消した・飛ばした・弱めた所は無い。
- `spec-graph-check`（`bash .claude/skills/spec-graph-check/check.sh`）: 前 `red: 58`、後 `red: 37 58 85 97`。
  - 58 —— クラウドに基準のブラウザー `msedge` が無い（`CLAUDE.md` の 3.4、前と同じ）。
  - 37 —— 表 T-037 の `NT-4`・`NT-5` の行が動いたので、辞書の作法の語（「起動時の保留中の用件」「注意付きで受け付けたとき」）と読み合わせよ、という赤。読み合わせた —— 2 つの語は直した行を今も言う。基準線を書くのは Integrator（`--write-baseline`）。
  - 85 —— `grsApp`・`grsRelay` の入力（生成物と `agent-api-values.ts`）が変わったので版を上げよ、という赤。版の bump は Integrator。
  - 97 —— 作りの無い行が 391 → 399（`NK-1`〜`NK-5`・`IMPS-2104`〜`IMPS-2106` の 8 行。5 節の波 A・B が作る）。基準線は Integrator。
  - 途中で出て直した赤: 11（`IMPS-2106` が `S-34` の注を写した —— 写さずに指した）、22（② に OKPN・OMPV の段が無かった）、55（試験の注釈の密度が 319 → 320 bp —— 足した注釈を除いた）。
- 個人情報の点検（`python tools/privacy_count.py --staged`）: commit の前に走らせ、PR の本文に数を書く。

### 8.1 2 巡目（2026-12-25 20:30Z ごろ、枝 `b88a84c2` の上）

- 新しい行 ID（1 巡目と同じ測り方）: 1 巡目の 12 に `S-189a` を足した 13。
- 検査 5〜10 の数: `tables=407  figures=33  rows=3700  uids=238`（`S-189a` で +1）。
- `npm run typecheck`: exit 0。
- `npx vitest run`（設定値を足す前の版で全体）: `Test Files  842 passed (842)` / `Tests  64863 passed | 53 expected fail | 24 skipped | 10 todo (64950)`。設定値を足した後に、設定値の原稿を読む 26 ファイル: `Test Files  26 passed (26)` / `Tests  985 passed (985)`。
- `npm run gen:check` の各段: 赤は `machines:check` の 1 つだけ —— `fig-sm-agentApiEnablingStateMachine.svg` が古い（`RS-105` の升に副作用が付いた）。図を描き直す道具（drawio-uml の `draw.py` と Graphviz・draw.io）がクラウドに無い。Integrator が手元で `npm run machines` を走らせて描き直す（10 節）。ほかの段は一致（`tbl-row-id-prefixes.md`・`source-relations.json`・`test-inventory.md` は刷り直した —— Reviewer の検査 71）。
- `spec-graph-check`: `red: 27 37 58 66 85 97`。
  - 27 —— 上の図 1 つ（Integrator）。
  - 37・85・97 —— 1 巡目と同じ（97 は 399 のまま。`S-189a` は作りの無い行に数えられていない）。
  - 58 —— クラウドに `msedge` が無い。
  - 66 —— CR-915 が `display-words.json` に触れたのに、`perf-pending.md` にも測りの記録にも無い（Integrator の台帳、10 節）。
  - 途中で出て直した赤: 7（用語集に `JDG-4759` と書いた —— 仕様の外の ID なので消した）、46（`IMPS-33` の括弧の中で文が終わった）。

## 9. 再現

```
git fetch origin claude/project-thread-4brxx3
git checkout claude/project-thread-4brxx3
npm run gen:check
bash .claude/skills/spec-graph-check/check.sh
PYTHONIOENCODING=utf-8 python3 .claude/skills/spec-graph-check/induced.py NT-1 NT-4 NT-5 T-037 T-233 RS-90 AG-12 U-60 U-61 U-62 T-103 IMPS-738 S-575 RS-51 OP-6 EX-2 DV-6 ET-32 PV-1 GO-7 IMPS-33 CV-9 S-189 S-603 RP-1 RP-4 T-222 LP-7 IMPS-1715 IMPS-1716 IMPS-1717 S-302 S-34 T-290 DI-4 QN-4 RW-20 IC-140 IC-169 MG-3 T-273
```

## 10. 台帳への文案（Integrator が書き写す）

`docs/development-records/rulings.md` の `JDG-4751`〜`JDG-4754`・`JDG-4756`〜`JDG-4761` の状態の欄:

> 適用済（仕様）—— CR-915。コードは CR-915 の 5 節の波が当てる

`docs/development-records/defects.md`:

- `DFC-2569`・`DFC-3587`・`DFC-2570`・`DFC-4027`・`DFC-787`・`DFC-750`・`DFC-3504`・`DFC-4034`・`DFC-4026`・`DFC-2706`・`DFC-2707`: 「CR-915 が仕様を当てた（BGQA83）。コードは CR-915 の 5 節の波 A〜C」
- 新しい不具合（PR 164 の Verifier の案を本 CR の直しに合わせた）: 「遅延診断レポートの Markdown の書き出し（`IC-140`）と修正の記録の TSV（`IC-169`）で中身のあるファイルを選ぶと、上書きの問い（`QN-4`）にどう答えても何も書かれず、その後はページを読み直すまで保存・書き出し・開くが全部「Writing to a file is not available here.」で失敗する。原因: 2 つの入口が `fileFlow/documentFileWriteAsked` を通らず、`fileOperationStateMachine` が `idle` のまま問いが立つので、答えが書き込みに届かない。CR-915 が表 T-290 を直した（仕様）。コードは波 C。直す前から有る」

検査の基準線（Integrator が取り込むときに）:

- 検査 37: `NT-4`・`NT-5` の語は読み合わせ済み —— `--write-baseline` で指紋を書き直す。
- 検査 97: `below-unbuilt` の基準を 391 → 399 にする（`NK-1`〜`NK-5`・`IMPS-2104`〜`IMPS-2106`。5 節の波 A・B が作ると戻る）。
- 検査 85: `grsApp`・`grsRelay` の版を上げる（`node tools/artifact_versions.mjs bump grsApp`・`bump grsRelay`）。
- *検査 27（`machines:check`）: 手元で `npm run machines` を走らせ、`docs/spec/_assets/fig-sm-agentApiEnablingStateMachine.svg` を描き直す（`disabled` → `enabled` の `rememberedEnablingLoaded` の矢に `raiseNotice` が付いた）。*
- *検査 66: `docs/development-records/perf-pending.md` に CR-915 を足す（`display-words.json` と描画の位置の波 B が速さに触れうる）。*

- *3 巡目の基準線: 検査 37 は `T-234` の `QN-20` の新しい組（語は表の行と読み合わせた）も `--write-baseline` で記録する。検査 97 の `below-unbuilt` は 391 → 405（2 巡目の 8 に `GK-1`〜`GK-3`・`EX-17`〜`EX-19` の 6 を足す）。検査 66 は `image-to-grs-json-prompt.json` も触れた。*
- *4 巡目の基準線: 検査 37 は `T-220` の `IV-21`（`IMPS-403` へ指す ⚠️ の 1 文を足した）・`T-037` の `NT-4`・`NT-5` の指紋も、語を表の行と読み合わせてから `--write-baseline` で記録する。検査 97 の `below-unbuilt` は 4 巡目の枝で 405（波 A〜C が作ると戻る）。検査 66 と 85 は 1 巡目の文案のまま。*
- *波 C の台帳の行（12.2 の 3）と検査 83: `converted` の行の `column` は、古い文書が持つ鍵の名（`xmlns`）であり、表 T-058 の列ではない —— 1.0.0 の `refused` の 2 行が古い根の鍵の名を持つのと同じ形である。行は直さず、検査 83 の免除の名簿 `.claude/skills/spec-graph-check/source-references-exempt.txt` に次の 1 行を足す（免除の名簿は検査の基準線と同じく Integrator が書く）:*
  `docs/spec/_source/grs-json-changes.json | Project.xmlns | CR-915 (EX-19): a converted row names the key an older document carries in Project.grs.passthrough; GRS reads it as #xmlns by EX-19, and #xmlns is a GRS-held key of table T-748, not a column of table T-058`
- *BGQA84 の問 5-3（用語集の改名）: BGQA84 の裁定の ID を振った後に、次の 1 行（タブ区切り、頭に見出しの行 `key language new basis reasonEn reasonJa`）で `PYTHONIOENCODING=utf-8 python tools/apply_glossary_renames.py record <rows.tsv>` を走らせ、`apply` と `npm run gen` を続ける: `importReportDialog` ／ `ja` ／ `インポート結果ダイアログ` ／ `<問 5-3 の JDG>` ／ `The owner aligned the name with the surface heading (BGQA84 Q5-3).` ／ `持ち主が面の見出し「インポート結果」に揃えた（BGQA84 の問 5-3）。`*

## 11. 2 巡目の直し（PR 169 の Reviewer の指摘、2026-12-25）

| 指摘 | 直したこと | 変えた ID |
| --- | --- | --- |
| A-1 `RS-105` を出す升が無い | 表 T-296 の `agentApiEnablingStateMachine` の `disabled` × `rememberedEnablingLoaded` [`isRememberedEnabled`] に副作用 `raiseNotice` `RS-105` を足し、升の注に「起動のときに 1 度だけ来る、`enabled` は捨てる ⇒ 1 ページで高々 1 度」と書いた。コードの型と升も同じコミットで直した（規則 02 の 3.5） | 表 T-296、`agent-api-values.ts` |
| A-2 `OutlineNumber` の鍵 | 鍵を足さずに判じる道は無かった（② の「WBS の作り直しの元」）。`#ImportedOutlineNumber`（`#StopCountedFrom` と同じ形、MSPDI に書かない）に改め、スキーマの説明（en）で比べる 2 つを名指した。鍵の名は BGQA84 の問 6 で問う | `ET-32`、表 T-059 の `DV-16`、`grs-document.schema.json` |
| A-3 書き込みの状態の明記 | `documentFileWriteEnded` の注に「2 つの書き出しは必ず本イベントで終わり、`documentFileSaved` を送らない（`FR-100`）」、`writeForm` の注に「中身は押した時点の窓の中身で取る（`CS-4` と同じ）」。開く・取り込みの途中の押下を `RS-27` で捨てる変化は ③ の 6 に書いた | 表 T-290 |
| B-1 印の当て方 | `RS-90` を `NK-1`（⛔）に名で置き、`RS-105` を `NK-4` から外して `NK-2`（⚠️）に、`RS-51`・`RS-60`・`RS-98` を `NK-4`（🔄）に足した（BOSS-Coordinator の決め） | 表 T-747 の `NK-1`・`NK-4` と注 |
| B-2 見出しの語 | 表 T-103 の `U-60`〜`U-62` に、見出しの語（ja・en）を書いた。`U-60` の頭を「透かし解除。」にして `U-61`・`U-62` と揃えた | 表 T-103 |
| B-3 `IMPS-33` | 設定値 `S-189a`（33 %、波 B の測り）を足し、`IMPS-33` を「`S-189a` の割合、ただし行の幅から 1 段目と `S-190` を引いた幅を超えない」にした。根拠の文も「色の行だけ境目がずれる」に直した | `IMPS-33`、`S-189a` |
| 検査 71 | `test-inventory.md` を刷り直した | — |
| 検査 66 | 10 節に台帳の文を足した | — |

## 12. 3 巡目 —— BGQA84 の答え（2026-12-26 05:20〜05:49 JST、オーナー）

### 12.1 当てたこと

| 問 | 答え | 直したこと | 変えた ID |
| --- | --- | --- | --- |
| 3 | b —— 終わりが始まりより前なら、いつも断る | `IMPS-402` を「長さ 0 のうち、終わりの瞬間が `actualStart` と同じものだけ床へ持ち上げる」にし、`IMPS-403` に「編集で置く終わりの瞬間が `actualStart` より前なら、長さが 0 でも拒み `RS-88` を告げる（時刻を表示しないときの前の日・休みの日も同じ）」を足した。`RS-88` の語（「実績の終了が実績の開始より前になるので、変えられません」）は答えにそのまま合うので変えない | `IMPS-402`・`IMPS-403` |
| 4 | a —— 透明の後に色を選ぶと見える | 表 T-017b の `CV-9` に 4 文: 箱の塗りの透明は色を残して不透明度 0、不透明度 0 の間は透明の入口を囲む、不透明度 0 で色を選ぶと既定（`S-371` の 50、`S-375` の 100）に戻す、2 つの変更は 1 回の元に戻すで戻る | `CV-9` |
| 5-1 | オーナーの語彙 | 表 T-747 に「印の名（ja ／ en）」の列: 失敗／Failed、警告／Warning、完了／Done、更新／Updated、確認／Confirmation。`Finish` を使わない理由を注に書いた | 表 T-747 |
| 5-2 | a | 表 T-234 に `QN-20`（文書でないファイルの上書き）を足し、語を案の文にした。`DI-4` に「文書は `QN-4`、文書でないファイルは `QN-20`」 | `QN-20`、`DI-4` |
| 5-3 | a | ⚠️ **当てていない**。用語集の名は `tools/apply_glossary_renames.py record` で改名を記録する決まりで、道具が裁定の ID（`JDG-`）を求める。BGQA84 の裁定の ID は Integrator が振るので、10 節の手順で Integrator が当てる | —（10 節） |
| 6 | a に 4 つの条件 | `EX-17`（控えの鍵は例外なく `#` で始め、全数は表 T-748）・`EX-18`（書き出しは先頭の字 `#` で判じて書かない）・`EX-19`（前の文書の `xmlns` を `#xmlns` として読み、`#xmlns` を書く）、表 T-748（`GK-1` `#xmlns`・`GK-2` `#StopCountedFrom`・`GK-3` `#ImportedOutlineNumber`）と、知らない人が読んで分かる理由・例・守り方の注。`EX-15` の `xmlns` を `#xmlns` に。`ET-32` の説明（ja・en）を書き直し、en にオーナーの英文をそのまま入れた。`Agent API` の注（`readSchema` の `notes`）と MCP の初期化の案内に、同じ英文を 1 行ずつ足した | `EX-15`・`EX-17`〜`EX-19`、表 T-748、`ET-32`、`agent-api-members.json` の `schemaNotes` と `mcpInstructions` |

### 12.2 問 6 で調べて決めたこと（覆してよい）

1. **控えの鍵は 3 つだけ**。`src/` で `grs.passthrough` に要素でない鍵を書く所を探した（`grep` で `passthrough` に名を指して書く所を全部読んだ）。`mspdi-codec.ts` の `CARRIED_NAMESPACE`（`xmlns`、`Project`）と `STOP_COUNTED_FROM`（`#StopCountedFrom`、`Task`）の 2 つだけで、ほかの書き込み（`ActualDuration`・`ExtendedAttributes`・`ExtendedAttribute`）は MSPDI の要素の名である。これに本 CR の `#ImportedOutlineNumber` を足して 3 つ。
2. **`xmlns` の読み替えは `IMPS-1016` と食い違わない**。`IMPS-1016` が禁じるのは、メジャーが下の文書を台帳の行で読み替えることである。前の文書はメジャーが同じ（1.x）なので、`IMPS-2097` のとおり版が同じ文書と同じに読む必要があり、`xmlns` を読まないと名前空間 URI が変わって往復が一致しない（`EX-15`）。⇒ `#xmlns` が無く `xmlns` があれば `xmlns` を読み、書くのは `#xmlns` だけ（`EX-19`）。両方あれば `#xmlns` を採る。
3. **`grsJsonVersion` と `Agent API` の版（`pageAgentApiVersion`）を、どちらも 1.0.0 → 1.1.0（マイナー）にする** —— *持ち主が決めた（2026-12-26、12.3 の 1 の案 a）*。スキーマの形（項目・型）は変わらない（`grs.passthrough` は今も任意の鍵を受ける）。新しい `GRS` は 1.0.0 の文書を意味を変えずに読む（`xmlns` を読む）。ただし新しい `GRS` が書く文書は、1.0.0 の `GRS` が知らない控えの鍵を持つので、パッチ（説明だけ）ではない。メジャーではないのは、1.0.0 の文書の言うことが 1 つも意味を失わないからである。⇒ *（4 巡目の後、波 C の案を BOSS-Coordinator が採り、本 CR が仕様に照らして確かめた）* 台帳（`grs-json-changes.json`）に **1 行**: `{grsJsonVersion: "1.1.0", kind: "converted", entity: "Project", column: "xmlns", rule: "EX-19"}`。理由: ① `converted` は「行が名指す規則で読む」種別である（Chapter 6.2 の 表 T-738 の `IMPS-1389`）—— 1.0.0 の文書の `xmlns` は `EX-19` の規則で `#xmlns` に移して読むので、意味が合う。`renamed` は行き先が表 T-058 の列であることを求め（検査 76）、`#xmlns` は列ではなく `Project` の `grs.passthrough` の控えの鍵なので、`renamed` は合わない。② `#ImportedOutlineNumber` の行は足さない —— `added` は「古い文書を行の既定値で補って読む」種別であり（`IMPS-1389`）、取り込んだときの番号は古い文書に補ってはならない値である（無いタスクは WBS を作り直さない、`EX-2`）。控えの鍵は表 T-058 の列でも表 T-052 の鍵でもないので、`IMPS-1014` の「文書の形」の変更でもない。③ 版の置き場は台帳の最後の行の `grsJsonVersion` の 1 か所なので（規則 10 の表、`IMPS-1381`）、1.1.0 を名乗るには 1.1.0 の行が 1 つ要り、`converted` の行がそれを担う。④ 裁定とぶつからない —— `S-541` は 1.0.0 で公式運用は始まっており、`JDG-3262` の「台帳に書く」と `JDG-4699`・`JDG-4705` の 1.0.0 の 2 行はそのまま残る（末尾へ足すだけ、`IMPS-1387`）。⇒ 台帳の手書きのスキーマ（`docs/development-rules/manuscript-schemas/grs-json-changes.schema.json`）と検査 76 は直さずに通る（`column` は `xmlns`、`rule` は文字列）。`Agent API` の改訂の台帳（`docs/spec/_source/agent-api-revisions.json`）の 1.1.0 の行は、`whenPageIsOlder` に `recommendUpdate` を書き、`whenRelayIsOlder` は書かない —— 古いページは `#` の鍵を持つ文書の MSPDI の書き出しを壊す（13.2）ので、取次が新しければ更新を勧める。壊れるのは古いページの側だけなので、`whenRelayIsOlder` は書かない（何もしない鍵は書かない、同じ台帳の注）。 ⚠️ 版を上げるのは、控えの鍵を書くコードと同じ波 C の巡で行う（規則 02 の 3.5、規則 10 の「1 つの変更要求の中で版を上げるのは 1 度だけ」、`dfc-2950` の試験の版と指紋の対、同じ段で `Agent API` の版も 1.1.0 に上げる（`docs/spec/_source/agent-api-members.json` の `version`、規則 10 の 2 節の行）—— 持ち主が 2 つを同じ版にそろえた）。
4. **古い β 版（1.0.0）で新しい文書を開いたときの影響**（*4 巡目: Reviewer が develop の build `e64d9bf2` の `dist/index.html` で再現した —— 推定のとおりだった。13.2*）: 1.1.0 は 1.0.0 の `GRS` には「読めない版」（`IMPS-1001`）で、`grs.passthrough` の鍵はどれもスキーマが受けるので読めなかった列は 0 になり、`RS-63`（最新版の入手の案内）を告げて開く（`IMPS-1008`）。その後で MSPDI へ書き出すと、1.0.0 の書き出しは `#StopCountedFrom` と `xmlns` だけを名で除くので、`#ImportedOutlineNumber` と `#xmlns` を要素の名として書き、XML として壊れたファイルになる。名前空間 URI も既定の URI に戻る。`GRS JSON` への保存は鍵を持ち回るので壊れない。

### 12.3 推測で決めずに残したこと（*1〜3 はどれも決まった。残りは 0*）

1. ✅ *（2026-12-26 に持ち主が案 a を選んだ —— `GRS JSON` と `Agent API` の版をどちらも 1.1.0）* **古い β 版の壊れた書き出しを、版で防ぐか。** 案 a（推奨）: マイナー（1.1.0）のまま —— 古い β 版は `RS-63` で最新版を案内してから開く。書き出しが壊れるのは、案内を読まずに古い β 版で MSPDI へ書き出したときだけ。案 b: メジャー（2.0.0）に上げる —— 古い β 版は新しい文書を拒む（`IMPS-2094`）が、新しい `GRS` も 1.x の文書を全部拒み、変換のページへ案内する（`IMPS-2095`）。今ある利用者の文書が、変換するまで開けなくなる。
2. ✅ *（2026-12-26、持ち主が BGQA85 の問 1 で案 a を選んだ —— 今は断らない。説明の文で頼むだけ）* **控えの鍵を変えた文書を `GRS` に渡されたとき、`GRS` が拒むか。** *4 巡目に絞った: `applyCommands` は `grs.passthrough` に書けない（書ける JSON Pointer は閉じた名簿）ので、控えの鍵が変わりうる道は 2 つだけ —— `Agent API` の `importDocument` で渡された文書と、人が手で直して開いたファイル。* オーナーの英文は AI への頼みで、今の仕様は拒まない。案 a（推奨）: 今は拒まない（説明の文で頼むだけ）—— 拒むには新しい拒否の理由（外に出る名）が要り、別の CR で問う。案 b: 拒む —— 足す・変える・消すを、新しい拒否の理由で拒む。

3. ✅ *（2026-12-26、持ち主が BGQA85 の問 2 で案 b を選んだ —— 「ペライチで見たい。予定だけ見るケースも多い。」）* **予定か実績を隠したとき、マイルストーンの名前とマーカーを動かすか。**
   決まり: 見えている菱形に寄せる。
   予定を隠せば見えている実績（またはダミー）の菱形に、実績を隠せば見えている予定の菱形に寄せる（実績を隠す場合も同じ形にしたのは、持ち主の「予定だけ見るケースも多い」を BOSS-Coordinator が読んだもの）。
   当てた所: 表 T-273 の `LP-7`（「描いている予定の菱形と描いている基準の菱形」、隠した菱形は測らない）と結び、`FR-049` の結び（マイルストーンは例外として動く）、`IMPS-1995` の理由（「名称ラベルを動かさない」の言い切りを外した）。
   名前を左に置くときの担当と進捗のラベル（`IMPS-1716`）、当たり判定、画像の書き出しも描いた位置に従うことを、表 T-273 の結びに書いた。
   代償: 表示を切り替えるたびに、マーカーと名前が見えている菱形の右端の差（例 3.75 px）だけ動き、段が組み替わりうる（表 T-038 の `OC-1`）。
   *21:45Z に BOSS-Coordinator が採った案 a（隠した菱形も測る）の文は残していない。*

### 12.4 実装の波へ足すこと

| 波 | 足すこと |
| --- | --- |
| A | 印の名の辞書の項に、表 T-747 の語（失敗／Failed ほか）を入れる |
| B（案） | `CV-9` の 4 文（透明の後の色、元に戻す 1 回）—— 色の欄を直している波なので、BOSS-Coordinator が割り先を決める |
| C | ⑧ `IMPS-402`・`IMPS-403` —— ⚠️ `tests/contract/dfc-554-gr-17-released-at-or-left-of-the-dummy-keeps-s-129.test.ts` の「休みの日に離すと床へ持ち上げる」2 件は、新しい `IMPS-403` では拒む（`RS-88`）ので、コードと同じ巡で裏返す（本 CR は前提の文の 1 つだけを新しい文に替えた）⑨ `QN-20` —— 表 T-290 の `overwriteQuestionRaised` の `carries` と `isOverwriteQuestion` の条件に `QN-20` を足す（原稿とコードを同じ巡で。`cr-767` が原稿の升とコードを突き合わせるので、本 CR は原稿の升を変えていない）、3 つの書き出しの問いを `QN-20` にする ⑩ `EX-17`〜`EX-19`: 書き出しの名簿（`withoutKeys` の `STOP_COUNTED_FROM`、`CARRIED_NAMESPACE` の分け方）を先頭の字 `#` の判定に替える、`xmlns` を `#xmlns` に改めて前の `xmlns` も読む、`#ImportedOutlineNumber` を取り込みで置く、コードの控えの鍵を表 T-748 と突き合わせて `#` の無い鍵・表に無い鍵を赤にする試験 ⑪ `GRS JSON` と `Agent API` の版を、どちらも 1.1.0 に（12.2 の 3）⑫ 条件 4 の試験（下の場面） |

```gherkin
Feature: 控えの鍵（BGQA84 の問 6）
  Scenario Outline: # で始まる鍵は、どの道を通っても MSPDI に書かれず、値は変わらない
    Given MSPDI を取り込んだ文書で、タスク「画面設計」の grs.passthrough が #ImportedOutlineNumber "1.1" と #StopCountedFrom を持ち、Project の grs.passthrough が #xmlns を持つ
    When 人が <道> を通す
    Then GRS JSON の 3 つの控えの鍵の値は変わらない
    And MSPDI へ書き出したファイルは、名前が # で始まる要素を 1 つも持たず、根の名前空間 URI は取り込んだときの URI である
    Examples:
      | 道 |
      | GRS JSON へ保存して開き直す |
      | MSPDI へ書き出す |
      | Agent API で文書を読み、別のタスクの名前を applyCommands で変える |

  Scenario: 前の GRS が保存した文書の xmlns を読む
    Given Project の grs.passthrough が xmlns "http://schemas.microsoft.com/project" を持ち、#xmlns を持たない GRS JSON
    When 人が文書を開き、MSPDI へ書き出す
    Then 書き出したファイルの根の名前空間 URI は "http://schemas.microsoft.com/project" である
    When 人が文書を GRS JSON へ保存する
    Then 保存したファイルの Project の grs.passthrough は #xmlns を持ち、xmlns を持たない
```

### 12.5 検査の結果（3 巡目、2026-12-25 21:10Z ごろ、枝 `17ff618b` の上）

- 新しい行 ID: 2 巡目までの 13 に `GK-1`〜`GK-3`・`EX-17`〜`EX-19`・`QN-20` を足した 20。表は `T-748` を足して +1。
- 検査 5〜10 の数: `tables=408  figures=33  rows=3707  uids=238`。
- `npm run typecheck`: exit 0。
- `npx vitest run`: 1 回目 `Test Files  2 failed | 840 passed (842)`。赤は 2 つで、どちらも原稿を読む試験だった: `cr-712` の表 T-234 の行の数（16 → 17、`ask` 15 → 16）と、`dfc-554` の前提の文（`IMPS-402` の文を新しい文に替えた）。試験を直した後、2 ファイル: `Test Files  2 passed (2)` / `Tests  23 passed (23)`。試験を消した・飛ばした・弱めた所は無い。
- `npm run gen:check` の各段: 赤は `machines:check` の 1 つだけ（2 巡目と同じ図。Integrator）。
- `spec-graph-check`: `red: 27 37 58 66 85 97`（2 巡目と同じ顔ぶれ。97 は 405、37 に `QN-20` の組、66 に `image-to-grs-json-prompt.json` が加わった —— 10 節）。途中で出て直した赤: 9（`spec-ch4-13.md` の「表 T-234 の 16 行」を 17 行に —— 数えた主張の文で、`QN-20` は入口ではないので「0 件」は今も正しい）。

## 13. 4 巡目 —— PR 169 の 3 回目の確かめ（2026-12-25）

### 13.1 直したこと

| 指摘 | 直したこと | 変えた ID |
| --- | --- | --- |
| H-1 断るのが終わりを置く編集だけ | `IMPS-403` を「入口を問わず、どちらの端を動かした編集でも、終わりの瞬間が `actualStart` より前になれば、長さ 0 でも拒み、文書を変えない」に書き直した（BOSS-Coordinator の決め: 開始を後ろへ動かす編集も同じ）。画面は `RS-88`、`Agent API` は今ある理由の名 `finishBeforeStart`（`AV-4`）—— 新しい外の名は要らない。`RS-88` の読む所に `IMPS-403` を足した。`IV-21` には「編集は本行より狭い（`IMPS-403`）、インポートは本行のまま」を足した —— 交換相手が書いた長さ 0 の逆向きの実績を、取り込みで捨てないため（Reviewer の案 b）。古い注 3 つ（`IMPS-451`・`GO-7`・`IMPS-1606`）を新しい決まりに合わせた | `IMPS-403`・`IV-21`・`RS-88`、`IMPS-451`・`GO-7`・`IMPS-1606` の注 |
| H-2 `xmlns` がメモリに残る | `EX-19` を「どの道で読むときも（開く・合流・重ね・起動時・`importDocument`・サーバー同期）、`xmlns` を `#xmlns` に改め、`xmlns` を持たない文書として持つ。両方あれば `#xmlns` を採り `xmlns` を捨てる」にした（BOSS-Coordinator の決め） | `EX-19` |
| M-1 1 段目だけを見ている | `EX-18` を「`#` で始まる鍵は、どの深さでも（1 段目・入れ子・通過のリストの要素の中）書かない」にし、「`#` で始まらず XML の名でもない鍵は書かず、MSPDI の書き出しの知らせとして数える（`RS-15`、`IMPS-1126` —— 今の書き出しの知らせと同じ道）」を足した。スキーマは狭めない（メジャーになる） | `EX-18` |
| M-2 検査の作り方 | 表 T-748 の注に 3 つの試験を書いた: ① コードの控えの鍵の名簿（1 か所）と表 T-748 が同じ集まりで、どれも `#` で始まる ② `sample-schedule/` の MSPDI を全部取り込み、どの実体の `grs.passthrough` の 1 段目の鍵も、元の XML の子要素の名か表 T-748 の鍵である（名簿に載せずに足した鍵を捕まえる）③ 控えの鍵と `#x`・`a b` を持つ文書を書き出し、XML として読めて `#` の要素が無い | 表 T-748 の注 |
| M-3 知らない `#` の鍵 | `EX-17` に「表 T-748 に無い `#` の鍵も捨てず、`GRS JSON` では値を変えずに持ち回る（MSPDI には書かない）」を足した | `EX-17` |
| M-4 古い β 版の影響 | 12.2 の 4 を、Reviewer の再現の結果に直した（13.2） | — |
| M-5 見本の文書 | 波 C の ⑩ に足した（13.3） | — |
| M-6 スキーマの `Task` の passthrough の説明 | `Task.grs.passthrough` の説明（en）に「keyed by element name as in Passthrough」とオーナーの英文をそのまま足し、ja にも控えの鍵の 1 文を足した。スキーマの頭の「Passthrough:」の行の後にも、オーナーの英文を 1 行足した —— AI が `Task` の定義だけを読んでも、頭だけを読んでも、同じ文に当たる | `erd.json`（→ `grs-document.schema.json`） |
| L-1 場面に `importDocument` が無い | 13.3 の場面の表に 3 行を足した | — |
| L-2 `QN-20` の升 | 波 C の完了の条件に書いた（13.3） | — |
| L-3 問いが広い | 12.3 の 2 を、控えの鍵が変わりうる 2 つの道（`importDocument` と、手で直したファイル）に絞った | — |
| PR 171 の低い指摘 1 —— 違う印の理由を束ねた `NT-4` の 1 枚 | `IMPS-2104` に「`NT-4` で印の違う理由を束ねたときは、`NK-1`・`NK-2`・`NK-4`・`NK-3` の順で最初に当たる印を 1 つ置く」を足した（持ち主に問わずに決めた、覆してよい —— 表の行の順で採ると、失敗が更新の印に隠れる）。今の `NT-4` の理由は `RS-19` と `RS-105` だけで、どちらも ⚠️ なので、画面は今と変わらない | `IMPS-2104` |
| PR 172 の Verifier の指摘 —— 予定を隠すとマイルストーンの名前が動く | *5 巡目に BGQA85 の問 2 の b で置き換えた（13.7）* —— `LP-7` は描いている菱形だけから測る | `LP-7` |
| 版（持ち主の裁定） | `GRS JSON` と `Agent API` の版を、どちらも 1.1.0 にする（12.2 の 3、12.3 の 1）。 | — |

### 13.2 古い β 版の再現の結果と、マイナーで足りる理由

Reviewer が develop `e64d9bf2` の `dist/index.html`（新しい形を知らない古い β 版の代わり）で、`sample-large-erp-program.en.json` から作った 3 つの文書を開き、MSPDI へ書き出した:

| 文書 | 開いたときの知らせ | 書き出した MSPDI | 根の名前空間 URI |
| --- | --- | --- | --- |
| 元のまま（1.0.0、`xmlns`） | 無し | 正しい XML | 元のまま |
| 新しい形（1.1.0、`#xmlns`、全タスクに `#ImportedOutlineNumber`） | `RS-63`（最新版の入手の案内）だけ | 壊れた XML（`<#xmlns>`・`<#ImportedOutlineNumber>` を要素の名として書いた） | `…/project/2007` に変わった |
| 1.0.0 のまま `#ImportedOutlineNumber` だけ足した | 無し | 壊れた XML | 元のまま |

どれも、書き出しの時点では何の知らせも出なかった。古い β 版の安全網（読めなかった列を数えて告げる `IMPS-1008`）は `grs.passthrough` の鍵を見ない —— `Passthrough` がどの鍵も受けるので、古い β 版は「読めなかった列 0」と判じ、`RS-63` のほかに何も言わずに開く。

持ち主が 1.1.0 を選んだ（12.3 の 1 の案 a、2026-12-26 06:14 JST）時点で伝えていたのは「古い β 版で書き出しが壊れるおそれがあり、試している」までである —— 上の再現の結果は、選んだ後の 06:29 JST に伝えた。マイナーで足りる理由: 規則 10 の表と `IMPS-1013` がメジャーに当てる「今ある項目の名を変える」の項目は、表 T-058 の列と表 T-052 の鍵である（`IMPS-1014`）。`grs.passthrough` の鍵は MSPDI の要素の名か控えの鍵で、表 T-058 の列でも表 T-052 の鍵でもない。新しい `GRS` は 1.0.0 の文書を意味を変えずに読む（`EX-19`）ので、今ある文書の言うことは 1 つも失われない。

### 13.3 実装の波へ足すこと（12.4 に加える）

| 波 | 足すこと |
| --- | --- |
| A | `IMPS-2104` の束ねた 1 枚の印: 頭の印を決める関数（今は表 T-747 の行の順で最初に当たる行を採る）を、`NK-1`・`NK-2`・`NK-4`・`NK-3` の順で採るように直し、🔄 と ⛔ を束ねた 1 枚が ⛔ になる試験を足す |
| A | `LP-7`（12.3 の 3、BGQA85 の問 2 の b）: マイルストーンのマーカーと名前を、描いている菱形だけから測る（予定を隠せば実績かダミーの菱形、実績を隠せば予定の菱形）。13.7 の場面を試験にし、`t-243` の期待を合わせ直す |
| A | `CV-9`: 不透明度 0 の箱の塗りの欄でテーマに戻す入口を押したときも、塗りの不透明度を既定にし、`null` への戻しと 1 つの編集にする（1 回の元に戻すで 2 つとも戻る）。場面: 透明にした箱で「T」を押すと、テーマの色が既定の不透明度で見える |
| C | `DV-16`（13.9 の H-1）: 木の根の側から順に判じ、木の親の `WBS` を作り直したタスクも作り直す。`RS-108`（13.9 の M-1）: `EX-18` の書かなかった鍵と `EX-20` の字を除いた欄を数えて 1 枚で告げ、`RS-15` を運ばない。13.9 の場面を試験にする |
| B | `LP-7`・`IMPS-1716`（13.9 の M-3）: 予定も実績も隠している間は、描かない予定の菱形の位置から測る |
| C | `EX-2`・`DV-16`・`DV-17`（13.8 の F-2）: 作り直すかを、木の親の `#ImportedOutlineNumber` とタスクの `#ImportedOutlineNumber` の末尾を除いた字、段で判じる。重なる字の作り直しを繰り返す。`EX-20`（13.8 の F-4）: MSPDI の書き出しで XML 1.0 の `Char` に当たらない字を除き、`RS-15` に数える。13.8 の場面を試験にする |
| C | `IMPS-738`（表示するタイムゾーンを初めの 4 つに切る）のために `DocumentCodec` が呼ぶ `EditDocument` の `additionalTimeZonesKeptIn` を、表 T-064 の `PI-9` の名簿（`docs/spec/_source/published-entries.json`、同じ道の `tableWindowsKeptIn` の行の形）に足し、生成物を刷り直す —— 原稿の行は読むコードと同じ巡で着地させる（規則 02 の 3.5）ので、関数を足す波 C が足す |
| C | ⑧ に: `IMPS-403` は開始を後ろへ動かす編集（プロパティパネルの `actualStart`、開始のマーカーのドラッグ、`setTaskProgressStatus`）と、遅延診断の修正の窓・`applyFixProposals` にも当たる。`Agent API` の理由は `finishBeforeStart`。判じるのは実績の端を変える編集だけで、終わりから始まりを引いた差が編集の前より小さくなるときだけ拒む（13.5 の N-1）。⑨ の `EX-18` の判定は `NCName`（`:` を通さない）。⑨ は完了の条件に入れる: 表 T-290 の `overwriteQuestionRaised` の `carries` と `isOverwriteQuestion` が `QN-20` も聞き、`QN-20` の答えが書き込みに届く（PR 164 の Verifier が見つけた不具合が `QN-20` で再び起きないこと）。⑩ に: どの深さの `#` の鍵も書かない、XML の名でない鍵を書かずに知らせる、読むどの道でも `xmlns` を `#xmlns` に移す、表 T-748 に無い `#` の鍵を持ち回る、表 T-748 の注の 3 つの試験、配っている見本の 4 つの文書（`docs/about/samples/sample-large-erp-program.en.json`・`.ja.json`、`demo/server-sync/schedule-data/` の `sample-small-website-renewal.ja.json`・`sample-medium-sfa-webapp.ja.json`）を新しい形（`#xmlns`、1.1.0）で書き直し、サーバー同期のデモの zip の版を上げる（Integrator） |

12.4 の場面の表に足す行:

```gherkin
    Examples:
      | 道 |
      | Agent API の importDocument で文書を渡す |
      | 取次の exportMspdi と exportJson で書き出す |
      | 合流（IC-72）と重ね（IC-73）で開く |
```

```gherkin
Feature: 終わりが始まりより前になる編集を、どちらの端でも断る（BGQA84 の問 3）
  Scenario: 開始を後ろへ動かして逆向きにする
    Given 稼働時間が 08:00〜17:00 の暦で、実績の開始が 12/7 17:00、stop が 12/7 17:30 のタスク
    When 人が、プロパティパネルで実績の開始を 12/7 18:00 にする
    Then GRS は、文書を変えず、RS-88 を告げる
    When AI が、Agent API で同じ編集を送る
    Then GRS は、理由の名 finishBeforeStart で拒む

  Scenario: 取り込んだときから逆向きのタスクで、実績の端に触れない編集は受ける
    Given MSPDI から取り込んだ、実績の開始が 12/7 17:30、stop が 12/7 17:00 のタスク
    When 人が、そのタスクの名前を変える
    Then GRS は、名前の変更を受け、RS-88 を告げない
    When AI が、Agent API で同じタスクの担当を変える
    Then GRS は、その編集を受ける

  Scenario: 全部のタスクをずらす命令は、逆向きのタスクがあってもバッチの全体を断らない
    Given 実績の開始が 12/7 17:30、stop が 12/7 17:00 のタスク 1 つと、逆向きでないタスク 2 つを持つ文書
    When AI が、Agent API の applyCommands で、shiftScheduleByMinutes で全部のタスクを 60 分ずらす命令を送る
    Then GRS は、バッチを受け、3 つのタスクの両端を 60 分ずらす
    And 逆向きのタスクの終わりから始まりを引いた差は、命令の前と同じである

  Scenario: 逆向きを広げる編集は断り、逆向きを縮める編集は受ける
    Given 実績の開始が 12/7 17:30、stop が 12/7 17:00 のタスク
    When 人が、stop を 12/7 16:30 にする
    Then GRS は、文書を変えず、RS-88 を告げる
    When 人が、stop を 12/7 17:15 にする
    Then GRS は、その編集を受ける

  Scenario: 未着手のタスクでダミーの終了を離して逆向きにする編集は断る
    Given 実績の無い、未着手のタスク（ダミーが 12/7 に立つ）
    When 人が、ダミーの終了を掴み、12/7 より前の日へ引いて離す
    Then GRS は、文書を変えず、RS-88 を告げる

  Scenario: 初めて実績を打つ編集で逆向きなら断る
    Given 実績の無いタスク
    When AI が、Agent API の setTaskProgressStatus で、actualStart を 12/7 17:30、stop を 12/7 17:00 として初めて実績を書く
    Then GRS は、理由の名 finishBeforeStart で拒み、文書を変えない
    When 人が、プロパティパネルで同じ 2 つの値を初めて打つ
    Then GRS は、文書を変えず、RS-88 を告げる
```

### 13.5 Reviewer の読み直しの 2 件（2026-12-25 21:55Z）

| 指摘 | 直したこと | 変えた ID |
| --- | --- | --- |
| N-1（中）取り込んだ逆向きのタスクは、どの編集も拒まれる | `IMPS-403` の条件を「実績の端（`actualStart`・`actualFinish`・`stop`）を変える編集で、結果が逆向きになり、かつ終わりから始まりを引いた差が編集の前より小さくなるとき」に絞った。実績の端に触れない編集は拒まないこと、差を小さくしない編集（両端を同じだけ動かす・終わりを後ろへ動かす）は拒まず、全部のタスクをずらす命令は `AG-3` のバッチの全体を断らないことを 2 文で足した。場面 3 つを 13.3 に足した | `IMPS-403` |
| N-2（低）`Name` は `a:b` を通す | `EX-18` の判定を Namespaces in XML 1.0 の `NCName`（`:` を含まない名）にし、例に `a:b` を足した。表 T-748 の注の試験 ③ にも `a:b` を足した | `EX-18`、表 T-748 の注 |
| 2 回目の読み直しの 1 つ目（中）編集の前に実績が無いタスクで「差」が決まらない | `IMPS-403` の条件に「編集の前に `actualStart` か実績の終わりが無かったか」を足した —— そのときは差を比べず、編集の後に逆向きなら拒む。場面 2 つ（未着手のタスクでダミーの終了を離す・初めて実績を打つ）を 13.3 に足した | `IMPS-403` |
| 2 回目の読み直しの 2 つ目（低）`IMPS-401` の末尾が `IMPS-403` より広い | `IMPS-401` の末尾を「持ち上げず、`IMPS-403` が判じる」にした | `IMPS-401` |
| `CV-9` のテーマに戻す入口（BOSS-Coordinator の読み、オーナーの裁定ではない） | 不透明度 0 の箱の塗りの欄でテーマに戻す入口（「T」）を押したときも、名の見本・カスタムカラーと同じく、塗りの不透明度を既定（`S-371`・`S-375`）にする文を足した —— テーマに戻す入口も欄の描く色を選ぶ操作であり、押しても見えないままでは BGQA84 の問 4 の答え（色を選んだら見えるようにする）に合わない。テーマに戻す入口を色を選ぶ操作から外す決まりは、仕様にも裁定にも見当たらなかった | `CV-9` |

### 13.6 develop（`e2f13ed7`）を取り込んだときの解き方（2026-12-25 22:15Z）

PR 166（`CR-914`）が同じ `IMPS-401`〜`IMPS-403` と `IV-21` を直していた。
逆向きの実績は、持ち主の BGQA84 の問 3 の答え（断る）が新しいので、本 CR の `IMPS-402`・`IMPS-403` を採った。
PR 166 のほかの直しは残した: `IMPS-401` の床の長さの文（寄せの単位・1 分・暦の分で比べる・例）と、`IV-21` の 1 文目（長さは `IMPS-412` の稼働時間の分）。
`IMPS-401` の最後の ⚠️（長さ 0 で両端が入れ替わった置き方は「本行は定めない（未決）」）は、「持ち上げず、`IMPS-403` が拒む（BGQA84 の問 3）」に直した。
表 T-109 の行の数は develop の 142、表 T-234 の行の数は本 CR の 17 にした（`spec-ch4-13.md`）。

### 13.7 5 巡目 —— BGQA85 の答え（2026-12-26 08:26 JST、オーナー）

| 問 | 答え | 当てたこと | 変えた ID |
| --- | --- | --- | --- |
| 1 | a | 12.3 の 2 を閉じた —— `#` の鍵を変えた文書は今は断らず、説明の文（オーナーの英文）で頼むだけ。仕様は 4 巡目のまま | — |
| 2 | b（「ペライチで見たい。予定だけ見るケースも多い。」） | 12.3 の 3 のとおり、見えている菱形に寄せる | `LP-7` と表 T-273 の結び、`FR-049` の結び、`IMPS-1995` |
| 3・4 | a・a | 本 CR の持ち場ではない（GRS Relay の文、PR 170） | — |

```gherkin
Feature: 予定か実績を隠したマイルストーンの名前とマーカーは、見えている菱形に寄る（BGQA85 の問 2）
  Background:
    Given 予定の菱形の右端が実績の菱形の右端より右にある、実績を持つマイルストーン「Gate」

  Scenario: 予定を隠すと、実績の菱形に寄る
    When 人が、予定の表示を切る
    Then マーカーは、実績の菱形の右端から S-584 だけ右に立つ
    And 名前「Gate」は、マーカーの右端から S-301 だけ右から書き始める
    And 名前とマーカーを押して選べる所も、描いた位置と同じ所にある
    And 画像に書き出すと、名前とマーカーは画面と同じ位置にある

  Scenario: 実績を隠して予定だけを見ると、予定の菱形に寄る
    When 人が、実績の表示を切る
    Then マーカーは、予定の菱形の右端から S-584 だけ右に立つ
    And 名前「Gate」は、マーカーの右端から S-301 だけ右から書き始める

  Scenario: 両方を出すと、外側の菱形から測る
    When 人が、予定と実績の両方を出す
    Then マーカーは、予定の菱形と実績の菱形のうち右端が右にあるほうの右端から S-584 だけ右に立つ

  Scenario: まだ始まっていないマイルストーンで予定を隠すと、ダミーの菱形に寄る
    Given 実績の無い、まだ始まっていないマイルストーン「Kickoff」
    When 人が、予定の表示を切る
    Then マーカーと名前は、ダミーの菱形の右端から測って置かれる

  Scenario: 名前を左に置くときの担当と進捗のラベルも、見えている菱形から測る
    Given 担当と進捗のラベルを出しているマイルストーン「Gate」
    When 人が、予定の表示を切る
    Then 担当と進捗のラベルは、実績の菱形の左端から S-302 だけ左に置かれる
```

### 13.8 PR 174 の確かめで出た 2 点（2026-12-26、BOSS-Coordinator の頼み）

| 指摘 | 決めたこと（持ち主に問わずに決めた、覆してよい） | 変えた ID |
| --- | --- | --- |
| F-2 動かして戻しただけで、触っていないタスクの独自の WBS が書き換わる | 作り直すかを、道すじ（`DV-6`）ではなく「木の親と段がインポートしたときと同じか」で判じる。木の親の `#ImportedOutlineNumber` が、タスクの `#ImportedOutlineNumber` から末尾の数を除いた字と同じで、段が同じなら持ち越す。兄弟の中の順だけが変わったこと（タスクグループの並べ直し・日付の順の並べ直し・兄弟を消して詰まった）は理由にしない。作り直した字が持ち越した字と重なるときは、持ち越した側も `DV-6` の字に作り直し、同じ字の `WBS` を 2 つ書かない | `EX-2`、表 T-059 の `DV-16`・`DV-17`、`Passthrough` の注（ja） |
| F-4 名前の制御文字で壊れた XML を書く | `EX-20` を足した: MSPDI へ書くとき、XML 1.0 の `Char` に当たらない字を要素の文と属性の値から除く。文書の値は変えない。*知らせは 13.9 で `RS-108` に替えた（`RS-15` は「操作を終えられませんでした」と出て合わない）* | `EX-20` |
| F-6 の 1 つ目 `overwriteQuestionRaised` の注 | 「同じとみなせない相手」を「上書きを問う相手（文書は作成者が同じとみなせない相手、文書でないファイルは中身がある相手 —— `DI-4`）」にした。升の `QN-20` は 12.4 のとおり波 C が足す | 状態機械の注 |

F-2 で確かめたこと:
- 兄弟を本当に入れ替えたとき（タスクグループを動かしたまま戻さない）も、木の親と段が同じなので、どちらの WBS も持ち越す。持ち越す字は取り込んだときにどれも違っていたので、重ならない。ファイルの中の並び（`ID`）は新しい順になり、WBS の字は順に並ばない —— 交換相手の独自の字は順で振り直さないので、保つほうを採った。
- 数の WBS（`1.1`・`1.2`）で、ほかの親から移したタスクが `DV-6` の `1.1` になり、残った兄弟が持ち越す `1.1` と重なるときは、残った兄弟も `DV-6` の字に作り直す。

```gherkin
Feature: 木の親と段を変えていないタスクの WBS は保つ（EX-2、PR 174 の F-2）
  Background:
    Given MSPDI を取り込んだ文書で、どのタスクの WBS も独自の字「W-<UID>」である

  Scenario: タスクグループを動かして戻しても、WBS は変わらない
    When 人が、タスクグループ 3 を先頭へ動かし、元の位置へ戻し、MSPDI へ書き出す
    Then GRS は、どのタスクの WBS にも取り込んだときの「W-<UID>」を書く

  Scenario: 日付の順に並べ直されても、WBS は変わらない
    Given 取り込んだファイルで、タスク 4.4 が 4.2 より早く始まる
    When 人が、タスクグループ 2 を 1 の下へ下げて元へ上げ、MSPDI へ書き出す
    Then GRS は、タスクグループ 4 と 5 のタスクの WBS に「W-<UID>」を書く

  Scenario: 兄弟を消しても、残った兄弟の WBS は詰めない
    When 人が、葉のタスク 1.1 を消し、MSPDI へ書き出す
    Then GRS は、1.2〜1.6 だったタスクの WBS に「W-<UID>」を書く


Feature: 木の親か段を変えたタスクと、その子孫の WBS を作り直す（EX-2・DV-16、PR 169 の最後の読み直しの H-1）
  Background:
    Given MSPDI を取り込んだ文書で、WBS が OutlineNumber と同じ数の字である
    And 要約タスク「画面設計」（1.1）は自分のタスクグループを持ち、子「画面の下書き」（1.1.1）を持つ
    And 要約タスク「実装」（2）は子「コーディング」（2.1）を持つ

  Scenario: 親を移すと、移したタスクと子孫を作り直す
    When 人が、「画面設計」のタスクグループを「実装」のタスクグループの下の末尾へ移し、MSPDI へ書き出す
    Then GRS は、「画面設計」の WBS に 2.2、WBSLevel に 2 を書く
    And GRS は、「画面の下書き」の WBS に 2.2.1、WBSLevel に 3 を書く
    And GRS は、「実装」と「コーディング」の WBS に 2 と 2.1 を書く（触っていない枝は保つ）

  Scenario: 段を変えると、そのタスクと子孫を作り直す
    When 人が、「画面設計」のタスクグループを 1 段上げて「実装」と同じ段の末尾に置き、MSPDI へ書き出す
    Then GRS は、「画面設計」の WBS に 3、子「画面の下書き」の WBS に 3.1 を書く（DV-6 の字に作り直す）
    And GRS は、「実装」と「コーディング」の WBS に 2 と 2.1 を書く

  Scenario: 作り直した字が持ち越す字と重なると、持ち越す側と子孫も作り直す
    When 人が、「画面設計」のタスクグループを「実装」のタスクグループの下の先頭へ移し、MSPDI へ書き出す
    Then GRS は、「画面設計」の WBS に 2.1、「画面の下書き」の WBS に 2.1.1 を書く
    And GRS は、もとの 2.1 だった「コーディング」の WBS を、2.1 と重ならない DV-6 の字（2.2）に作り直す
    And GRS が作り直した字と同じ字の WBS は、ほかに無い

Feature: XML 1.0 に書けない字は MSPDI に書かない（EX-20、PR 174 の F-4）
  Scenario: 名前の制御文字を除いて書き出し、知らせる
    Given 名前が「a」U+0001「b」のタスク
    When 人が、MSPDI へ書き出す
    Then GRS は、そのタスクの Name に「ab」を書き、書いたファイルは XML として読める
    And GRS は、RS-108 を 1 件で告げ、頭に ⚠️ を置く（RS-15 は運ばない）
    And 文書のタスクの名前は「a」U+0001「b」のままである
```

### 13.9 PR 169 の最後の読み直し（高 1・中 3・低 4、2026-12-26）

| 指摘 | 直したこと | 変えた ID |
| --- | --- | --- |
| H-1 親を移した要約タスクの子が古い WBS のまま | `DV-16` に 3 つ目の条件「木の親の `WBS` を作り直していない」を足し、木の根の側から順に判じる。親を作り直せば子孫もみな作り直す。重なりで作り直したタスクの子孫も同じ。`EX-2` も同じ形にした。場面 3 つ（親を移す・段を変える・重なる）を 13.8 の後の Feature に書いた | `DV-16`・`EX-2`、`Passthrough` の注 |
| M-1 `EX-20`・`EX-18` の知らせが「操作を終えられませんでした」と出る | 表 T-233 に `RS-108`（作法 `NT-5`、`RS-98` と同じ形）を足し、`EX-18`（書かなかった鍵）と `EX-20`（字を除いた欄）を 1 枚にまとめた。件数は「所」の数 —— 字を除いた欄 1 つと、書かなかった鍵 1 つを、それぞれ 1 と数える。語は下の案で、⚠️ オーナーの裁定待ち（行の場面に書いた） | `RS-108`、`EX-18`・`EX-20` |
| M-2 `Passthrough` の英語の説明が古い規則のまま | `en` の例の文を新しい `DV-16` に合わせた（下に今の文と直した文）。⚠️ スキーマに出る文なので、オーナーの裁定待ち | `Passthrough` の説明（en） |
| M-3 予定も実績も隠したとき、`LP-7` に測る菱形が無い | `LP-7` と `IMPS-1716` に「予定も実績も隠している間は、`IMPS-1710` のとおり、描かない予定の菱形の位置から測る」を足した。`IMPS-1716` の行も「描いている予定の菱形と描いている基準の菱形」にそろえた | `LP-7`・`IMPS-1716`、表 T-273 の結び |
| L-1 Background と 4 つ目の場面の Given が食い違う | 4 つ目の場面を、数の WBS の別の Feature に移した（H-1 の場面と一緒） | — |
| L-2 `DV-16` の「その字」があいまい | 「タスクの `#ImportedOutlineNumber` の中の数の個数」と書き、「除いた字が空のとき、木の親が無いことを同じとみなす」を書いた。取り込んだファイルがもとから同じ字の `WBS` を持つときは、作り直した字と重ならない限りそのまま返すと書いた | `DV-16` |
| L-3 当たり判定の指し先 | 表 T-273 の結びと `spec-ch4-13.md` の選択の注の指し先を `FR-108` にした（選択の枠は 表 T-023c の `SL-8`） | 表 T-273 の結び、`FR-049` の注 |
| L-4 `CV-9` のテーマに戻す入口の出どころ | 「テーマに戻す入口を含めたのは、持ち主に問わずに決めたことであり、覆してよい」を添えた | `CV-9` |

`RS-108` の語の案（⚠️ オーナーの裁定待ち。`display-words.json` にはこの案で入れた）:

| 欄 | 日本語 | 英語 |
| --- | --- | --- |
| 文 | XML に書けない文字や項目を {count} か所で除いて、MSPDI のファイルに書き出しました | Exported the MSPDI file without the characters and items that XML does not allow ({count} places removed). |
| 次にすること | タスクの名前などに、見えない文字が残っていないか確かめてください | Check the task names and other texts for invisible characters. |

*最後の読み直しの後: 文を、鍵を丸ごと書かない `EX-18` の場合にも合い、何を書き出したかが分かる形にした。「キー」ではなく「項目」（en は items）にしたのは、画面の言葉の「キー」がキーボードのキー（「ショートカットキー」）を指すからである。* ⚠️ `EX-18` の場合は、字だけでなく鍵（MSPDI の要素）を丸ごと書かない。同じ 1 枚にまとめたのは、どちらも人が手で直したファイルか取り込んだファイルから来る稀な場合で、ファイルは書けており、確かめる所が同じ（名前や文）だからである。

`Passthrough` の説明（en、スキーマと画像から GRS JSON を起こすプロンプトに出る）の例の文:

| | 文 |
| --- | --- |
| 今 | For example, under Task, the key #ImportedOutlineNumber holds the OutlineNumber that GRS read from MSPDI; when writing MSPDI, GRS rebuilds WBS and WBSLevel only for a task whose OutlineNumber rebuilt from the task tree differs from #ImportedOutlineNumber. |
| 直した | For example, under Task, the key #ImportedOutlineNumber holds the OutlineNumber that GRS read from MSPDI. When writing MSPDI, GRS keeps the WBS and WBSLevel that GRS read for a task whose parent and level in the task tree match #ImportedOutlineNumber. GRS rebuilds WBS and WBSLevel for every other task that has #ImportedOutlineNumber, for each descendant of a task with a rebuilt WBS, and for a task whose kept WBS would repeat a rebuilt WBS. |

### 13.4 検査の結果（4 巡目）

測った枝: `809bfea5` に 4 巡目の直しを載せた作業木（2026-12-25 21:50Z ごろ）。

| 打ったもの | 要約の行 |
| --- | --- |
| `npm run typecheck` | エラー無し（`tsc --noEmit && tsc -p tsconfig.entity.json --noEmit`） |
| `npm run gen:check` | `FAIL docs/spec/_assets/fig-sm-agentApiEnablingStateMachine.svg is stale`（検査 27 と同じ。draw.io と Graphviz が要る）。後ろの段は鎖で止まるので、`*:check` を 1 つずつ 42 本打ち、42 本とも OK |
| `npx vitest run`（全体、`IMPS-1606` の注を直す前） | `Test Files 1 failed \| 841 passed (842)` —— 落ちた 1 つは `fr-103-t-245-what-a-released-end-puts.test.ts` で、`IMPS-1606` の注の 1 文目を固定している。注を 2 行に分けて 1 文目を元の字のまま残し、そのファイルは `Test Files 1 passed (1)` |
| `npx vitest run`（`IMPS-2104`・`IMPS-1606`・`IMPS-403`・`LP-7`・`EX-17`〜`EX-19`・`T-748` を読む試験 5 ファイル） | `Test Files 5 passed (5)`・`Tests 336 passed (336)` |
| `bash .claude/skills/spec-graph-check/check.sh` | `FAILURES ABOVE -- red: 27 37 58 66 85 97` —— 27 は図（上）、37 は指紋（`NT-4`・`NT-5`・`IV-21`・`QN-20`、10 節）、58 は `msedge` が無い、66 は `perf-pending.md`、85 は `builtAt`、97 は `below-unbuilt: 405 > 391 held`。どれも Integrator の持ち場か環境で、3 巡目と同じ組 |


