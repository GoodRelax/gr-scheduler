# CR-954 —— GRS CLI の書き込みの決まりと配り方を仕様に入れ、readTasks の列に AI Usage Note を足す

> 状態　設計者は仕様の変更案を作った。コードと試験は、別の PR が作る。
>
> 根拠　`JDG-4950`・`JDG-4953`（β から GRS CLI を GRS Relay と一緒に配り、未審査のプラグインとしても公開する）、BGQA139（1 つのプラグインに両方を入れる。CLI は `cli/` に置く）、`JDG-4945`（`--dryRun`・`--writerName`・`changedTasks`）、`JDG-4967`（`changedTasksOnOpen`）、`JDG-4962`・`JDG-4970`（`readTasks`）、確かめの指摘 F-2・F-14・D7・D17。
>
> 土台　`integ/batch-11` の頭 `32ebb7015`。2026-12-31 に develop の `025911c68` を取り込んだ。
>
> 残る問い　BGQA142 は 0（問 8-2 の答え「a」は 2026-12-31 に届いた）。問 8-2 の票に無い名と文の案は、7 節の 10 にある。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `CH-8`・`GL-010`（AI との連携）—— AI エージェントは、人がページを開いていない間も、計画のファイルを安全に直せる。GRS CLI は人が使っている計画のファイルを書き換えるのに、壊さないための決まりを仕様が 1 行も持たなかった。

### ② レビュー観点のどの条項を当て、何が出たか

- R1b（EARS）—— 1 文に 1 つの規則を入れた。断る場合は「もし 〜 場合、`GRS CLI` は、〜で断ること」の形にし、断った後に残るファイルの中身も書いた。
- A.3（仕様が決めていない振る舞い）—— 書く途中の失敗、控えを戻せない場合、同じ名の日時付きの控えが既にある場合、リンク、読み取り専用、中身が変わらない命令を 1 つずつ決めた。
- R2 の DRY —— 名の規則は 表 T-035 の `AG-12` の ⑨、違いの欄は 表 T-760、刻印の照合は `AG-2`、検査は `FR-023` を指し、写さなかった。
- NDD（NEIM・OKPN・OMPV）—— 足した名と使う名を 4 節の表で 1 つずつ確かめた。OKPN を破る名は 0 件。今の GRS CLI の OMPV を破る値は 2 件で、`refusedBy` の `relay` が GRS Relay と GRS CLI の 2 つを指すこと（BGQA142 の問 1-2 で、値を増やさないと決まった。GRS CLI での意味は `IMPS-2269` と用語集に書いた）と、`badFileName` が名の誤りとファイルの変化の 2 つを指すこと（決定 11 で直す）である。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

- 決定 32: GRS Relay が任意のフォルダに、人の許しを取って保存する決まりを、本 CR に入れた（`FR-401`、表 T-773）。BGQA142 の問 8-2 の答え「a」に従う。CR-954 が GRS Relay の保存（`AG-12` の ⑨）を既に直しており、別の CR にすると同じ文を 2 度直す。
- 決定 33: 「いつもよい」は、答えたフォルダの下のフォルダにも効く。設定の保存先のフォルダと `/add-dir` のフォルダが、どちらも下のフォルダを含むので、そろえた。問いの説明の文で人に告げる。
- 決定 34: 「今回だけ」は 1 回の保存だけに効く。「いいえ」は覚えず、AI には、人に頼まれない限り繰り返さないように告げる（`IMPS-2283`・`IMPS-2288`）。「いいえ」を覚えると、人が考えを変えたときに取り消す所がもう 1 つ要る。
- 決定 35: 人が許さなかったときと、AI のアプリが人に聞けないときは、同じ理由 `saveFolderNotAllowed` で断り、`message` で分ける。`badFileName` を使うと、AI は名の誤りと読んで名を直し続ける。
- 決定 36: 開いたフォルダは、保存のたびに客に聞き直す（`IMPS-2280`）。覚えた答えを使うと、人が `/add-dir` のフォルダを外した後も書ける。
- 決定 37: ネットワークのフォルダ（`\\` か、Windows で `\\` と同じに読む `//` で始まるパス）にも、人が許せば保存する。許しがあると分かるまでは触れない（`IMPS-2281`）。触れるだけで、OS が相手のコンピューターに認証の情報を送ることがある。
- 決定 38: 問いの言語は OS の言語で決める（`IMPS-2282`）。GRS Relay は、AI のアプリの表示の言語を知らない。
- 決定 40: 同じ名のファイルが既にあるときは、保存の許しを人に聞く前に `fileExists` で断る（`IMPS-2279`、`SCN-504`）。先に聞くと、「今回だけ」と答えた人は、上書きの問いを挟んで 3 回答えることになる。ネットワークのフォルダでは、許しの前に触れられないので、先に聞く。
- 決定 41: 版が新しいファイルのタスクが 表 T-019 のどの行にも合わないとき、`GRS` と GRS CLI は、版の新しさを先に告げる（`RS-64`・`grsJsonVersionTooNew`、`IMPS-388`・`IMPS-2269`、`SCN-505`・`SCN-480` の例）。新しい版は 表 T-019 の行を増やしていることがあり、「元のファイルの実績を直す」と案内する `RS-120` は、正しいファイルを人に直させる。`IMPS-1007` の 2 文目（新しい版の文書を拒むときは `RS-64`）とも合う。新しい外の名は足さない。
- 決定 42: 今の版のファイルを状態の矛盾で断るとき、GRS CLI の理由は `documentInvalid` とする（`IMPS-2269`）。`IMPS-388` が `Agent API` の理由を `documentInvalid` と決めており、ファイルはスキーマには合っているので、`schemaViolation` は嘘になる。
- 決定 43: `validateDocument` は、状態の矛盾を持つ今の版のファイルを断らず、合わないタスクを `documentInvalid` で数え、残りの点検も走らせる（`IMPS-2177`、`SCN-506`）。残りの点検を止めると、`actualFinishWithoutActualStart` は、GRS CLI でもページでも 1 件も数えられない。
- 決定 44: `importDocument` と `reopenFile` が GRS JSON を `schemaViolation` か `documentInvalid` で断るとき、`GRS` は `documentFaults` を返す（`SCN-507`）。表 T-400 の `AV-3` は、2 つの理由のときに `documentFaults` を持つと決めており、用語集も `documentFaults` が誤りを 1 つずつ並べると AI に説明している。仕様の文は変えず、コードを直す。`message` に表の番号を入れない決まりも `AV-3` にある。
- 決定 45: 今の版のファイルがスキーマの誤りと状態の矛盾の両方を持つとき、理由は `documentInvalid` とする（`IMPS-2269`）。ページの今の動きと同じである。`validateDocument` は、両方を持つファイルでは `schemaViolation` を 1 つ以上数え、残りの点検を走らせない（`IMPS-2163`・`IMPS-2168`）。`AV-4`・`AV-3`・用語集の説明も、決定 41・44 に合わせた（確かめの席の指摘 L-16〜L-18）。
- 決定 46: 断りの文（`AV-3` と `AV-22` の `message`）は、仕様の行 ID に加えて表の番号も含めない（`SCN-508`）。`JDG-3285` は「行 ID は外に出さない」と決めており、AI も人も、番号の先を引けない。β で直すのは、普通の呼び出しで出る文だけにする。GRS が壊れたときだけ出る文（10 節の案 8 の終わり）は、β の後に直す。操作の記録（表 T-263）の行 ID は、仕様が書くと決めているので変えない。
- 決定 47: ファイルが `FR-023` の検証に合わないために道具（`readDelayDiagnosis`、遅延診断の表を読む `readTableRows`、`applyFixProposals`）が答えを作れないとき、GRS CLI は `documentInvalid` で断る（`IMPS-2269`、`SCN-509`）。ページは同じファイルを開くときに断るので、道具まで届かない。GRS CLI は開くときに検証を走らせないので、今は例外がそのまま標準エラーに出る。開くときに断ると、`readTasks` で中を見て直すことも、`validateDocument` で誤りを数えることもできなくなるので、断るのは答えを作れないときだけにする。
- 決定 39: GRS CLI は、全部のパスを渡せば、どのフォルダにもエクスポートする（`IMPS-2255`）。相対の名の決まりは変えない（`../` は `badFileName`）。GRS CLI は人に聞かない —— AI のアプリが、GRS CLI を走らせる前に人に聞く。
- 決定 1: `readTasks` の `columnKeys` に `aiUsageNote` を足す。`columnKeys` が空のときは `notes` と同じく返さない。CR-946 の決定 4（「備考は長い」）と同じ理由であり、AI Usage Note は 1024 字まで持てる。`Task.grs` の中の値を 1 列に平らにする形は `taskGroupId` の前例に従う。
- 決定 2: `IMPS-2198`（AI Usage Note を使わない所）は変えない。`IMPS-2198` が禁じるのは画面と検索と MSPDI であり、AI が名指して読む `readTasks` は含まない。検索と絞り込みの条件にも足さない。
- 決定 3: 空の `taskUids`・`progressStatuses` は、条件に数えない（指摘 F-14）。`AM-39` の説明は前から「空なら絞らない」であり、`IMPS-2157` に同じ規則を書いた。
- 決定 4: GRS CLI は、`GRS JSON` の 1.x のファイルを変換してから直す。`JDG-5017` は、ページが重くならないように、変換をページから外してコンバーターのページに移した。GRS CLI はページの重さに関わらず、CR-951 の決定 14 も GRS CLI の変換を残すので、今の動きを変えない。
- 決定 5: メジャーの版が今より古いファイルなら、α 版と先行 β 版も含めて、変換前の中身を別の控えに 1 つ残し、後の書き込みで上書きしない。今の GRS CLI は 1.x だけを `<ファイル名>.bak.v1` に残すので、α 版の見本を 2 回直すと元の中身がどこにも残らない（9 節の測定）。控えの名と、ほかの時にも残すことは、決定 14 が持つ。
- 決定 13: 控えの名の時刻は PC の時刻にする。同じ秒に同じ名があるときは、断らず、次の秒の名で残す。断ると、続けて走らせたスクリプトが 1 秒の差で失敗する。番号を足すと、オーナーの決めた名の形から外れる。
- 決定 14: 日時付きの控えは BGQA142 の問 2-2 の答え「b ただし、ファイル名は  *-auto-bak-yyyymmdd-hhmmss.json にしろ。  これなら友人のBakは消えないだろ。」に従う（「友人」は「有人」と読んだ）。変換前の控えも同じ名の形にする。
- 決定 15: 「一番新しい控えが今より後の日時なら残す」を、「今から 15 分のうちに残した控えが無ければ残す」と書いた（`IMPS-2253`）。票の文のとおりに作ると、PC の時刻が 1 時間戻ったとき、時刻が追いつくまで編集のたびに控えが 1 つ増える。書いた形でも、失う中身は 15 分の間の途中の物だけである。
- 決定 16: 「形式を変換する前のファイル」は、中身の形式のメジャーの版が今の `GRS JSON` と違う（または読めない）ことで見分ける（`IMPS-2254` の ④）。名に印を足すと、オーナーの決めた名の形から外れる。代償: 次に `GRS JSON` のメジャーの版が上がると、上がる前の控えは全部残り続ける。メジャーの版を上げる CR が見直す。
- 決定 17: 古い控えを消すのは、ファイルを書けた後だけにし、消せなくても編集は成功とする。消した名は標準エラーに告げる。
- 決定 18: 15 分・30 日・10 個は `IMPS-2253`・`IMPS-2254` に 1 度だけ書き、`tbl-settings.md` に行を足さない。使うのは GRS CLI だけで、設定値の行は `src/` に定数を作り、ページの造りの入力を増やす。
- 決定 19: `fileChanged` の `refusedBy` は `relay` とする。ファイルを書く側の断りであり、票の「呼び方とファイルの読み書きを調べて断った」に当たる。
- 決定 23: 同じ 1 秒の 2 度の更新が同じ刻印になる穴は、更新の刻を 1 秒進めて閉じる（`IMPS-2260`）。刻印の値の形も、`Agent API` の呼び方も変わらない。中身のハッシュを刻印に足す案は、`DocumentStamp` の形と `GRS JSON` のスキーマが変わるので採らなかった。GRS CLI が次の秒まで待つ案は、GRS のページの穴が残るので採らなかった。MSPDI を開く道（`document-open-flow.ts` の `stampedAsRead`）は、読んだ刻が今の文書の刻と等しいときだけ 1 秒進める。`IMPS-2260` の後は 2 度目の更新が 1 秒先の刻を持つので、等しいかだけを見ると 1 度目の刻がもう 1 度現れる。このため、開く道にも同じ決まりを当てる。先の刻を数える上限は 1 日とする。1 時間だと、GRS Relay で毎秒 10 件ずつ続けて書くスクリプトが約 6 分半で上限に届き、同じ穴が戻る（確かめの席の測定）。
- 決定 24: `AG-2` の「同じ刻に 2 度書かれたときは後から来たほうが残る」を消した。穴を認める注であり、台帳に裁定は無い。GRS CLI・GRS Relay・GRS のページのどれでも、古い刻印の書き込みが通ることを走らせて確かめた（9 節）。
- 決定 31: ファイルを置き換える直前に、控えがまだあるかを確かめ直す（`IMPS-2243`・`IMPS-2253`・`IMPS-2257`）。書く途中で失敗し、ほかの書き手もファイルを変えていれば、`fileChanged` で断る（`IMPS-2250`）。コードの席が見つけた扱いを行に書いた。
- 決定 30: Node.js が無い PC では、スキルが AI に、人の許しを取ってから公式サイトの Node.js をインストールさせる（`IMPS-2278`、`SCN-494`・`SCN-495`）。BGQA142 の問 5-2 の答えに従う。Node.js が無いと GRS Relay も GRS CLI も起動しないので、手順を書けるのは、AI が読むスキルだけである。GRS Relay の道具が見つからないときにもスキルが選ばれるように、スキルの説明にも書く。
- 決定 29: 編集や上書き 1 回ごとの控えの名は、GRS CLI と GRS Relay の両方で `<名>-auto-bak.<拡張子>` とする（BGQA142 の問 9 の答え「a」）。残す時・残す数・断る時・失敗したときに戻す決まりは変えない。既にある `.bak` は、読まず、書き換えず、消さない。
- 決定 28: 読み取り専用の控え（`<名>-auto-bak.<拡張子>`）があれば、GRS CLI は編集も上書きのエクスポートも `saveFolderUnavailable` で断る（`IMPS-2243`・`IMPS-2257`、`SCN-446` の例）。読み取り専用は、人が残したいと示した印だからである。GRS Relay は、2026-12-31 の時点では読み取り専用の控えも置き換える（Linux の root で測った）。
- 決定 27: コードを書いて分かった 2 つの扱いを行に書いた。中身が空の控えは数えない（`IMPS-2253`）。`fileChanged` で断る GRS CLI は、作った日時付きの控えを残す（`IMPS-2250`、`SCN-492`）。後者は「失敗した呼び出しが作った控えを消す」の例外で、先に書けた別の GRS CLI が、その控えを数えて自分の控えを作っていないことがあるためである。
- 決定 26: 省くと必ず断られる引数は、要る引数とする（`IMPS-2263`）。`readTableRows` の `table` と `applyFixProposals` の `fixProposalKeys` を同じに扱い、ファイルを読む前に終了コード 2 で断る。BGQA142 の問 1-2 の「要る引数の不足」に当たる。
- 決定 25: 人が作った `<ファイル名>.bak` を上書きしないように、控えの名を分ける（決定 29）。中身から、人の `.bak` と GRS の `.bak` を見分けることはできない。
- 決定 22: マイナーかパッチだけが新しいファイルも、GRS CLI は断る（`IMPS-2244`）。今の GRS CLI の動きと同じである。`GRS` のページは読めない列を告げて開くが、GRS CLI の呼び手には読めない列が消えることを確かめる人がいない。
- 決定 21: `readTasks` に知らない列の名を渡した時は、`IMPS-2160` の `malformedRequest` の JSON を返し、終了コードは `IMPS-2263` の 2 とする。2 つの行は、断りの理由と終了コードという別の値を決めるので、両方を満たす。GRS Relay も `malformedRequest` を返す。`refusedBy` は、BGQA142 の問 1-2 の表の「引数の誤り」の行のとおり `relay` とする（GRS Relay ではページが断るので `page`）。
- 決定 20: 書き出し先の読み取り専用のファイルも `saveFolderUnavailable` で断る（問 1-2 の残る差の表）。
- 決定 6: ファイルに鍵は掛けない。確かめと置き換えの間に別の書き手が書く余地は、`FR-397` の根拠に代償として書いた。
- 決定 7: 組み立ては、起動したフォルダによらず同じバイト列にする（`IMPS-2273`）。今の `build-standalone.mjs` は、起動したフォルダが違うと違うバイト列を作る（9 節の測定）。
- 決定 8: 配る GRS CLI のファイルも `dist-relay/` にコミットする。プラグインの組み立てがコミットした MCP バンドルから写すのと同じ形になり、違いを点検できる。
- 決定 9: `Agent API` の版は、本 CR だけのためには上げない。土台の `AG-1` は呼び方が変わったら版を上げると定め、最新の版 4.2.0 はまだ公開していない。未公開の版の指紋は、版を分け合う CR の最後の形に差し替えてよい（`cr-822` の試験の 4.1.0 の注の前例）。コードの PR は CR-949（β の版を 2.0.0 にそろえる）の後に入れ、CR-949 が置く未公開の版の指紋を差し替える。
- 決定 11: エクスポートの間に読んだファイルが変わったときは、`badFileName` ではなく `fileChanged` で断る。名は正しいので、`badFileName` は 2 つの意味を持つことになる（OMPV）。中身だけの変化も見る。
- 決定 12: 「古い `GRS` は開けない」と告げるのは、メジャーの版が上がるときだけにする。`IMPS-1008` は、読めない列の無い新しいマイナーの文書を `GRS` に開かせる。
- 決定 10: 断りの答えの形は、BGQA142 の問 1-2 の答え「a」に従って `IMPS-2269` に書いた。`refusedBy` の値も `reason` の名も増やさない。

---

## 1. 対応（仕様の文）

| 所 | 変えたこと |
| --- | --- |
| `spec-ch4-15.md` | `FR-397`（書き込み、表 T-769）・`FR-398`（エクスポート、表 T-770）・`FR-399`（走らせ方、表 T-771）・`FR-400`（配り方、表 T-772）を足した。`IMPS-2157` に空の並び、`IMPS-2160` に既定の列と `aiUsageNote` を足した |
| `spec-ch4-15.md` の `AG-12` の ⑨、`spec-ch4-17.md` の `NFR-017` と `IMPS-2112`、`spec-ch4-14.md` の `IMPS-2142`、`design-mcp-relay.md` の 5・6、`published-entries.json` | GRS Relay の控えの名を `<名>-auto-bak.<拡張子>` に変えた（決定 29） |
| `spec-ch4-15.md` の 表 T-667・`AG-2` | 同じ刻を 2 度書かない決まり（`IMPS-2260`）を足し、`AG-2` の「後から来たほうが残る」の注を直した。GRS のページにも効く |
| `spec-ch4-05.md` の `IMPS-388`、`spec-ch4-15.md` の `IMPS-1002`・`IMPS-2177`・`IMPS-2269`、`spec-ch6-7.md` の `IMPS-1319`、`spec-ch5-01.md` の `UF-35`・`UF-293`、`_source/notification-reasons.json` の `RS-64`・`RS-120` | 版の新しさを状態の矛盾より先に告げる決まりと、状態の矛盾の理由の名（決定 41〜43） |
| `_assets/design-mcp-relay.md` の 6 | 配り方の持ち主として 表 T-772 を指し、入手する所のページの中身に GRS CLI の段を足した |
| `spec-ch5-01.md` | 要求の数を 190 に、起点のユニットを持たない要求を 13 に直し、`FR-397`〜`FR-400` の確かめる手立てを書いた。`FR-401` の起点は `UF-187` である |
| `_source/agent-api-members.json` | `AM-39` の `columnKeys` の説明、`AV-45`・`AV-47` に `aiUsageNote`。`AV-3`・`AV-4`・`AV-21` に、GRS CLI も同じ値と形で答えることを足した |
| `_source/glossary.json` | `columnKeys` の説明を直し、`GRS CLI`・`fileChanged`・`writerName` を足した。`refusedBy` の `page`・`relay` と `saveFolderUnavailable` に、GRS CLI での意味を足した |
| `08-10-test.md` | `UC-013` に `SCN-430`〜`SCN-459`・`SCN-478`〜`SCN-483`・`SCN-488`〜`SCN-496`、`UC-012` に `SCN-497`〜`SCN-504`・`SCN-507`・`SCN-508`、`UC-018` に `SCN-505`、`UC-013` に `SCN-506`・`SCN-509` を足した。`SCN-480` に例を 2 つ足した |
| `spec-ch4-15.md` の `FR-401`・`FR-398`・`AG-12` の ⑨、`design-mcp-relay.md` の 3.1・5・6・7 | GRS Relay が人の許したフォルダに保存する決まり（表 T-773）と、GRS CLI が全部のパスにエクスポートする決まりを書いた（問 8-2 の「a」） |
| `_source/agent-api-members.json`（と原稿のスキーマ）・`_source/glossary.json` | 理由 `saveFolderNotAllowed`、断りの文 2 つ、人に見せる問いの文（`relayQuestionTexts`）、案内とエクスポートの道具と `fileName` の説明 |
| 生成物 | `tbl-agent-api-members.md`・`tbl-row-id-prefixes.md`・`agent-api-members.ts`・`mcp-tool-descriptions.json`・`test-inventory.md`・用語集の確かめの 2 つの表（`npm run gen` の各段） |

`docs/spec/A-appendix.md` は変えていない。変更履歴の行は `docs/development-records/changelog.md` にあり、10 節に文を添える。

### 1.1 数の見込みと実測

| 数 | 見込み | 実測（`check.sh` の前と後） |
| --- | --- | --- |
| 要求（uid） | +5 | 248 → 253 |
| 表 | +5 | 422 → 427 |
| 表の行（`IMPS-`） | +49（15・5・8・9・11 と、表 T-667 の 1） | 登録簿の歩いた行 6011 → 6060 |
| 図 | 0 | 33 → 33 |
| 場面 | +58 | `SCN-430`〜`SCN-459`・`SCN-478`〜`SCN-483`・`SCN-488`〜`SCN-509` |

### 1.2 新しい ID

`FR-397`〜`FR-400`、表 T-769〜表 T-772、`IMPS-2240`〜`IMPS-2260`・`IMPS-2262`〜`IMPS-2278`、`SCN-430`〜`SCN-459`・`SCN-478`〜`SCN-483`・`SCN-488`〜`SCN-495`。2026-12-30 に当てる直前に、取得した枝の全部を `git grep` で調べ、どの枝の番号とも重ならないことを確かめた（CR-951 が `FR-396`・`T-768`・`IMPS-2230` まで、CR-953 が `SCN-423` までを使う）。`SCN-460`〜`SCN-477` は枝 `claude/project-thread-ier6jm` が使うので飛ばした。`SCN-484`〜`SCN-487` も、ほかの 2 つの枝が使うので飛ばした。`FR-401`・表 T-773・`IMPS-2279`〜`IMPS-2289`・`SCN-496`〜`SCN-504` は、2026-12-31 に取得した枝の全部を同じく調べて取った。`SCN-505`〜`SCN-509` も同じである。

---

## 2. 影響（`impact.py`・`induced.py`、2026-12-30）

- `induced.py`（種 `FR-388` `T-758` `AM-39` `AV-45` `AV-47` `FR-150` `AG-12` `FR-390` `T-760` `S-350` と新しい 8 つ）: 種 18、辺 26、輪 2 つ（`AM-39`・`AV-45`・`AV-47`・`FR-388` と、`AG-12`・`FR-150`・`S-350`）。新しい要求と表は、どの輪にも入らない。初めの輪は 1 度に書き、後の輪は変えていない。
- `impact.py AV-47`: 指すのは `AM-39` の行だけである。

---

## 3. 変えない範囲

- `GRS JSON` の形式と版、`Agent API` の版、画面の言葉。
- 取次の道具の集まりと、設定の 2 つの項目。
- MCP バンドルの中身と、普通のチャットの利用者のインストールの手順。
- GRS CLI が持つ命令の集まり（16 個）。
- プラグインの宣言の値（名・マーケットプレイスの名・サーバーの名）。CR-952 と BGQA139 が決める。

---

## 4. 名の合否（NDD）

| 名 | 種類 | NEIM | OKPN | OMPV | 用語集 | 決めた人 | 判定 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `aiUsageNote`（`ReadTask`・`ReadTaskColumnKey`） | 答えの欄と列の名 | 合 —— `Task.grs.aiUsageNote` と同じ物 | 合 —— 文か `null` | 合 —— `null` はキーが無いことだけ | 合 —— `aiUsageNote` | 既存の名（CR-950） | 合 |
| `dryRun`・`writerName` | GRS CLI のオプション | 合 | 合 | 合 | 合 —— `writerName` は本 CR で足した | `JDG-4945` | 合 |
| `changedTasksOnOpen` | 答えの欄 | 合 | 合 | 合 | 合 | `JDG-4967` | 合 |
| `grsJsonVersion` の `before`・`after` | 答えの欄 | 合 —— `GRS JSON` の版 | 合 —— 版の組 | 合 | 合 —— 版は `grsJsonVersion`、前と後は 表 T-760 と同じ | 既存の名 | 合 |
| `fileChanged` | 断りの理由 | 合 —— 開いた後にファイルが変わった | 合 | 合 —— 自分の書き込みを含まない | 本 CR で足した | BGQA142 の問 2 | 合 |
| `changedParts` | 答えの欄 | 合 —— ファイルの変わる部分の名 | 合 —— 名の並び | 合 | 合 | BGQA142 の問 2 | 合 |
| 編集や上書き 1 回ごとの控えの名（`<名>-auto-bak.<拡張子>`） | ファイルの名 | 合 —— GRS が自分で残したバックアップだと名が言う | 合 —— 日時が無いので、日時付きの控えと別 | 合 —— 人の `.bak`・`-bak-` とも別 | 載せない | BGQA142 の問 9 | 合 |
| 日時付きの控えの名（`<名>-auto-bak-<年月日>-<時分秒>.json`） | ファイルの名 | 合 —— GRS CLI が自分で残した、いつのバックアップかを名が言う | 合 —— 時刻は PC の時刻 | 合 —— `.bak` とも人の `-bak-` とも別 | 載せない | BGQA142 の問 2-2 | 合 |
| `outcome` | `--dryRun` の答えの欄 | 合 —— 命令の結果。`Agent API` の `WriteOutcome` と同じ形 | 合 | 合 | 本 CR で足した | BGQA142 の問 2 | 合 |
| `saveFolderNotAllowed` | 断りの理由 | 合 —— 保存先のフォルダを人が許していない | 合 | 合 —— `saveFolderUnavailable`（使えない）・`badFileName`（名の誤り）と別 | 本 CR で足した | BGQA150（答え待ち） | 案 |
| `.gr-scheduler/allowed-save-folders.txt` | ファイルの名 | 合 —— 保存を許したフォルダの一覧 | 合 —— 1 行に 1 つのフォルダ | 合 | 載せない | BGQA150（答え待ち） | 案 |
| `refusedBy` の `page`・`relay`（GRS CLI の答え） | 値 | 否 —— GRS CLI の断りを指さない | 合 | 否 —— `relay` が GRS Relay と GRS CLI の 2 つを指す | GRS CLI での意味を足した | BGQA142 の問 1-2（取次との差を作らない） | 合 —— オーナーが代償を知って選んだ |
| `grs-cli.mjs`・`grs-cli.mjs.sha256` | 配るファイルの名 | 合 | 合 | 合 | `GRS CLI` の説明に書いた | 今の名。CR-952 が替える | 合 |
| `cli/`・`server/`・`skills/` | プラグインの中のフォルダ | 合 | 合 | 合 | 載せない | BGQA139 | 合 |

外に出る英文（`columnKeys` の説明）と用語集の英文に、規則 07 の文の決まりを当てた。代名詞は 0 件、どの文も主語と能動の動詞を持つ（`columnKeys` の説明は、引数の説明の列の形で「The columns to return」から始まる）。

---

## 5. Implementer が触るファイル（見込み）

| ファイル | 直すこと |
| --- | --- |
| `src/adapter/agent-api-endpoint/task-rows-answer.ts` | `aiUsageNote` の列。既定の列から除く。今は型検査が 2 件赤い |
| `tests/contract/cr-765-t-400-the-value-types.contract.test.ts` | `AV-45` の欄の並びに `aiUsageNote` |
| `tests/contract/cr-822-a-call-shape-change-raises-the-agent-api-version.contract.test.ts` | 指紋。版は β の公開までの版を分け合う（決定 9） |
| `tools/grs-cli/grs-cli-core.ts`・`node-io.ts`・`file-publication.ts`・`cli-io.ts` | 日時付きの控えを残し、古い物を消す（`IMPS-2252`〜`IMPS-2254`、`SCN-435`・`SCN-436`・`SCN-457`〜`SCN-459`・`SCN-478`・`SCN-479`）。断りの JSON（`IMPS-2269`、`SCN-480`）、フォルダの作成と `SavedFile`（`IMPS-2255`・`IMPS-2259`、`SCN-481`）。`grs-cli-core.test.ts` の `.bak.v1` を読む試験も新しい名に直す |
| `tools/grs-cli/file-publication.ts`・`cli-help-text.ts`・`README.md`、`src/framework/mcp-relay-server/mcp-relay-server.ts`、`tools/build_relay_bundle.mjs`、`docs/download/index.html`、`tools/relay-plugin/README*.md` | 編集や上書き 1 回ごとの控えの名を `<名>-auto-bak.<拡張子>` にする（`IMPS-2243`・`IMPS-2257`・`IMPS-2112`・`AG-12` の ⑨、`SCN-432`・`SCN-441`・`SCN-493`） |
| `skills/` のスキル | GRS CLI の使い方（`IMPS-2270`）と、Node.js が無いときの手順（`IMPS-2278`、`SCN-494`・`SCN-495`） |
| `tools/grs-cli/build-standalone.mjs` | 起動したフォルダによらない組み立て（`IMPS-2273`）、版の埋め込み（`IMPS-2274`） |
| `tools/grs-cli/grs-cli-core.ts`・`cli-help-text.ts`・`README.md` | `Spec:` の行（`FR-397`〜`FR-399` と行の ID。検査 97 が読む）、`columnKeys` の説明、BGQA142 の答え（`refusedBy`・版の見せ方・仮の名の印） |
| `tools/build_relay_plugin.mjs`・`tools/relay-plugin/`（PR 304） | `cli/` と `skills/` を写す、README の Node.js の版（今は 18 以上）と GRS CLI の段、`plugin.json` と `marketplace.json` の説明文（BGQA142 の問 5）、写しの点検 |
| `src/framework/mcp-relay-server/`・`src/adapter/` の MCP の答えを作る所 | 取次が自分で断るときの `member` に、呼ばれた道具の名を入れる（表 T-400 の `AV-3`、`SCN-482`）。空の所は `pageNotConnected`・`readSchema` を含む 16 か所（確かめの席の数え） |
| `src/framework/mcp-relay-server/`（今の保存の `saveNameProblemOf`・`saveTargetOf`・`saveResultOf`）・`src/adapter/mcp-tool-translator/`・`tools/generate_mcp_tool_descriptions.py` | フォルダの許しを調べ、客に `roots/list` と `elicitation/create` を送り、許したフォルダの一覧を読み書きする（`FR-401`、`SCN-497`〜`SCN-504`）。生成器の `RELAY_REFUSALS` に `saveFolderNotAllowed`・`saveFolderQuestionNotShown` を足し、`relayQuestionTexts` を取次へ刷る。`tests/contract/cr-765` の `AV-4` と `cr-796-s7` の ⑨ の文を直す |
| `tools/grs-cli/`・`tools/relay-plugin/README*.md`・`docs/download/index.html` | GRS CLI の全部のパス（`IMPS-2255`、`SCN-440`・`SCN-496`）、README の許しの段（`IMPS-2289`）、保存先のフォルダの外へは書かないと言う今の文 |
| `src/entity/document-model/document-stamp/document-stamp.ts`・`src/use-case/apply-document-change/document-change-plan.ts`・`src/framework/single-html-shell/clock-readers.ts`・`document-open-flow.ts`（`stampedAsRead`） | 更新の刻を、前に書いた刻と重ねない（`IMPS-2260`、`SCN-488`〜`SCN-491`）。ページは「元に戻す」で戻した更新の刻も数えるので、文書の刻印だけを見る作りでは足りない |
| `package.json`・`.gitignore` | GRS CLI の組み立ての命令、`dist-relay/grs-cli.mjs` を追跡する |
| `tools/artifact-versions.json`・`tools/artifact_versions.mjs` | GRS CLI の入力を `grsRelay` の入力に足す（版の bump は統合役） |
| `tools/check_reproducible_artifacts.mjs` | GRS CLI を 2 度、違うフォルダから組み立てて比べる |
| `.github/workflows/pages.yml` | `grs-cli.mjs` と `.sha256` を `/download/` に置く 1 行と、頭の説明 1 行 —— CI の設定なのでオーナーの許しが要る（BGQA142 の問 6）。GRS CLI のファイルは `npm run build:relay` の中で作り、組み立ての行は足さない |
| `docs/download/index.html` | GRS CLI の段（BGQA142 の問 4） |
| `docs/release-notes/` | GRS CLI を配り始めたこと、要る Node.js |
| `tests/unit/grs-cli/`・`tests/contract/` | 6 節の試験 |

### 5.1 今の GRS CLI の動きと仕様が違う所

コードの PR は、次の所の動きを変える。ほかの行は、今の動きを書いたものである。

| 行 | 今の動き | 仕様 |
| --- | --- | --- |
| `IMPS-2243`・`IMPS-2257`・`AG-12` の ⑨ | 控えを `<ファイル名>.bak` に残し、人が作った `.bak` を書き換える | `<名>-auto-bak.<拡張子>` に残し、`.bak` に触らない |
| `IMPS-2252`・`IMPS-2253` | `1.` で始まる版だけを `<ファイル名>.bak.v1` に残す | α 版と先行 β 版も、変換しない編集でも 15 分のうちに残した控えが無ければ、`<名>-auto-bak-<年月日>-<時分秒>.json` に残す |
| `IMPS-2254` | 控えを消さない | 30 日より古く、新しい 10 個に入らず、今の形式である日時付きの控えだけを消す |
| `IMPS-2252` | `<ファイル名>.bak.v1` が既にあると断る | 断らず、次の秒の名で残す。控えの名を標準エラーに告げる |
| `IMPS-2244` | 2.0.0 から 2.1.0 でも「開けない」と告げる | メジャーの版が上がるときだけ告げる |
| `IMPS-2243` | 控えの許可が 0600 になる | 元のファイルと同じ許可 |
| `IMPS-2248` | `--writerName ""` を、ファイルを読んだ後に終了コード 1 で断る | 読む前に、使い方の誤り（終了コード 2）として断る |
| `IMPS-2256` | 読んだファイルの実体の違いだけを見て、`badFileName` で断る | 中身の違いも見て、`fileChanged` で断る |
| `IMPS-2260` | 同じ 1 秒に 2 度直すと、2 つの文書が同じ刻印を持ち、1 度目の刻印を渡した書き込みが通る（GRS CLI・GRS のページ） | 2 度目の刻を 1 秒進め、1 度目の刻印を渡した書き込みを `staleStamp` で断る |
| `IMPS-2262` | 知らない名（例 `fooBar`）にも `needs the GRS page` と答える | 表 T-107 の名だけにページが要ると告げ、ほかの名は知らない名として断る |
| `IMPS-2273` | 起動したフォルダが違うと違うバイト列になる | 同じバイト列 |
| `IMPS-2274`・`IMPS-2268` | 版を持たず、`--version` に `needs the GRS page` と答える | `grsRelayBuiltAt` の版を `--version` で示す（BGQA142 の問 3） |
| `IMPS-2267` | UTF-8 でないファイルを断らず、読めない文字を `U+FFFD` に替えて読み、書く。元の文字は控えだけに残り、次の書き込みで消える | `openedFileUnreadable` で断る |
| `IMPS-2267` | `--request` のファイルと標準入力も、UTF-8 でないと断らず、タスクの名を `U+FFFD` に替えて書き、終了コード 0 を返す | `malformedRequest` で断る |
| `IMPS-2242` | スキーマだけを見る。`2027-02-30T08:00:00` を持つファイルを受け入れて書く | `FR-023` と同じ検査に通し、`documentInvalid` で断る |
| `IMPS-2269` | 読み取り専用・控えを書けない・ファイルが無いなどの断りは、標準エラーの文だけで、JSON も `reason` も無い。`fileExists` は `fileName` を返す | 取次と同じ JSON を標準出力に返す。`fileExists` は `existingFilePath` を返す |
| `IMPS-2269` | JSON として読めないファイルを `validateDocument` に渡すと、断らずに `schemaViolation` 1 件と終了コード 0 を返す | `openedFileUnreadable` で断り、終了コード 1 を返す。断らないのは、JSON として読めてスキーマに合わないファイルだけである |
| `IMPS-388`・`IMPS-1002` | マイナーかパッチだけが新しいファイルのタスクが 表 T-019 に合わないと、`RS-120` を告げる（`json-codec.ts` の `documentFromJson` が、版の新しさより先に `progressStateFaultsOf` を見る） | `RS-64` を告げる。`Agent API` では `grsJsonVersionTooNew` |
| `IMPS-2269` | GRS CLI は、`RS-120` で断られたファイルを `schemaViolation` で断る | `documentInvalid` で断る。`documentFaults` の `reason` も `documentInvalid` |
| `IMPS-2177` | `validateDocument` は、`RS-120` のファイルの矛盾を `schemaViolation` に数え、残りの点検を走らせない | `documentInvalid` に数え、残りの点検を走らせる |
| 表 T-400 の `AV-3` | `importDocument` は、`schemaViolation` と状態の矛盾の `documentInvalid` で断るとき、誤りの所を `message` の中にだけ書く（`agent-api-answers.ts` の `withVersionValues`）。`reopenFile` は、誤りの所をどこにも書かない（`document-file-flow.ts` の `refusalOfDecoding`） | 2 つとも `documentFaults` を返す |
| 表 T-400 の `AV-3`・`AV-22` | 断りの文の 15 か所と、変換の注の 1 か所が、仕様の行 ID・表の番号・裁定の番号を含む（10 節の案 8 の一覧） | 番号を含まない |
| `IMPS-2269` | 稼働する曜日の無い計画への `readDelayDiagnosis`・`readTableRows`（遅延診断の表）・`applyFixProposals` は、標準エラーに `error -32603: table T-214: …` だけを出す | `documentInvalid` の JSON を標準出力に返す |
| `IMPS-2263` | 引数の誤りは、使い方の文だけを出す | `malformedRequest`（`relay`）の JSON も返す。終了コードは 2 のまま |
| `IMPS-2255` | 出力先のフォルダが無いと断る | フォルダを作って書く |
| `IMPS-2255` | 全部のパスを `badFileName` で断る | どのフォルダにも書く |
| `FR-401`・`AG-12` の ⑨ | GRS Relay は全部のパスを `badFileName` で断る | 人が許したフォルダに書く。許しが無ければ聞き、聞けなければ `saveFolderNotAllowed` で断る |
| `IMPS-2259` | `fileName` だけを返す | `savedFilePath`・`savedFileBytes`・`backupFilePath` を返す |

---

## 6. 試験（Gherkin は `docs/spec/08-10-test.md`）

| 場面 | 見ること | 今の試験 |
| --- | --- | --- |
| `SCN-430`・`SCN-431` | `aiUsageNote` の列、空の番号の並び | 無い |
| `SCN-432`〜`SCN-434`・`SCN-438` | 控え、刻印、`--dryRun`、変わらない命令 | `grs-cli-core.test.ts` に近い試験がある。場面の番号を付ける |
| `SCN-435`・`SCN-436` | 変換前の中身を持つ控え（α 版・先行 β 版・1.0.0）、同じ秒の名 | 1.x だけ `grs-cli-core.test.ts` にある。α 版と先行 β 版は無い |
| `SCN-457`〜`SCN-459`・`SCN-478`・`SCN-479` | 15 分、時計の戻り、消す条件、人の控え、消せないとき、書かない呼び出し | 無い |
| `SCN-488`〜`SCN-492` | 同じ 1 秒の 2 度の更新、先の刻を持つファイル、ほかの書き手に負けたときの控え | 無い |
| `SCN-505`・`SCN-506` | 版が新しく状態も矛盾するファイル、状態の矛盾を数える `validateDocument` | 無い。`dfc-357-fr-073-a-newer-version-is-opened-not-refused.test.ts` に近い試験がある |
| `SCN-508` | 番号を含まない断りの文 | 無い。`cr-949-w6` は、`reopenFile` の文が `RS-50`（53 行）と `RS-121`（67 行）を含むことを確かめているので、直した文を見る形にする |
| `SCN-509` | 稼働する曜日の無い計画の遅延診断を使う 3 つの道具 | 無い |
| `SCN-507` | 文書の誤りの所を返す `importDocument` と `reopenFile` | 無い。`cr-932` と `cr-949-w6` に近い試験がある |
| `SCN-480`〜`SCN-483` | 断りの JSON、`readSchema` の断り、書き出しの答え、取次の `member` | 無い |
| `SCN-437`・`SCN-439` | ほかの書き手、書く途中の失敗 | `file-publication.test.ts` に近い試験がある |
| `SCN-440`〜`SCN-442` | エクスポートの名、上書き、使い方の誤り | `grs-cli-core.test.ts` に近い試験がある |
| `SCN-443`〜`SCN-445`・`SCN-452` | 配る物、組み立ての点検 | 無い。`SCN-444` は `--version` の答えを見る |
| `SCN-453`〜`SCN-456` | UTF-8 でないファイル、無い日付、`--version`、UTF-8 でない引数 | 無い |
| `SCN-446`〜`SCN-451` | 読み取り専用、リンク、ファイルの形、断られた `--dryRun`、別の名のエクスポート、途中の変化 | リンク・許可・別の名は近い試験がある |

---

## 7. 外に出る名と文（BGQA142。❓ は答え待ち）

1. ✅ GRS CLI が断ったときの答えの形 —— GRS Relay と同じ JSON。`refusedBy` の値も `reason` の名も増やさない
2. ✅ 名 5 つ（`fileChanged`・`changedParts`・`outcome`・日時付きの控え・名の無い 1 つ目の引数）と、日時付きの控えを残す時・消す時
3. ✅ GRS CLI の版の見せ方 —— `--version`
4. ✅ ダウンロードページの GRS CLI の段の日英の文 —— BGQA142 の問 4-2 の「決まった文」をそのまま使う
5. ✅ スキルとプラグインの説明、README の Node.js の版の文と GRS CLI の段 —— BGQA142 の問 5-2 の答え「b★参照。」のとおり、古い形式の話を消し、Node.js が無いときの手順を足した。文は BGQA142 の問 5-2 の「決まった文」をそのまま使う
6. ✅ 許し済み —— `.github/workflows/pages.yml` に 2 行（説明 1 行と、GRS CLI の 2 つのファイルをコピーする 1 行）を足す許し
7. ✅ 許し済み —— CR-952 が `.github/workflows/pages.yml` の `grs-relay` のファイルの名（71・110 行目と、10・60 行目の説明）を `gr-scheduler-relay` に直す許し（本 CR の範囲ではない。聞き直しを減らすために同じ票で問う）
8. ✅ GRS Relay が、任意のフォルダに、人の許可を取って保存する方式 —— 問 8-2 の答え「a」。`FR-401` に書いた。GRS CLI は全部のパスでどのフォルダにもエクスポートする
9. ✅ 編集や上書き 1 回ごとの控えの名 —— GRS CLI と GRS Relay の両方で `<名>-auto-bak.<拡張子>`（問 9 の答え「a」、決定 29）
10. ❓ BGQA150（答え待ち）—— 問 8-2 の票に無い名と文の案 —— 理由の名 `saveFolderNotAllowed`、一覧のファイルの所と名 `<ホーム>/.gr-scheduler/allowed-save-folders.txt`、問いの英語の文と選択、問いの見出しと説明の文、断りの英文 2 つ、一覧のファイルの説明の行。原稿は `_source/agent-api-members.json` の `relayRefusalTexts`・`relayQuestionTexts`。README と設定の文の案も BGQA150 にある
11. ❓ 本物の Claude Code と Claude Desktop で、問いの画面が出るか —— 確かめていない。Claude Desktop で出なければ、`IMPS-2286` のとおり設定の保存先のフォルダだけに保存する。Claude Code でも出なければ、`IMPS-2282`〜`IMPS-2285` を外し、開いたフォルダだけを許す（問 8-2 の票の c）

### 7.1 CR-952（名替え）が直す所

| 今の名 | 新しい名 | 本 CR の中の所 |
| --- | --- | --- |
| `GRS CLI` | GoodRelax Scheduler Command Line Interface | `FR-397`〜`FR-400` と 表 T-769〜表 T-772 の全部、`SCN-432`〜`SCN-459`・`SCN-478`〜`SCN-483`、`design-mcp-relay.md` の 6、`spec-ch5-01.md` の 4 行、用語集の `grsCli`・`grsCliFileChanged`・`grsCliWriterName` |
| `GRS Relay` | GoodRelax Scheduler Relay | `FR-400` の題・文・`IMPS-2274`、`SCN-444`、用語集の `grsCli` |
| スキルの名（本 CR は書いていない） | `gr-scheduler-cli`（BGQA139） | `IMPS-2270` のスキルを作るコードの PR |
| `grs-cli`（`--writerName` の既定） | `gr-scheduler-cli` | `IMPS-2248`、`SCN-432` |
| `grs-cli.mjs`・`grs-cli.mjs.sha256` | `gr-scheduler-cli.mjs`・`gr-scheduler-cli.mjs.sha256` | `IMPS-2276`、`SCN-444`、`design-mcp-relay.md` の 6、用語集の `grsCli` |

---

## 8. ぶつかるファイル

- PR 304（プラグイン）—— 仕様は触らない。本 CR の `IMPS-2270`〜`IMPS-2275` は、PR 304 の組み立てに `cli/` と `skills/` を足す。
- PR 315（CR-949）—— `agent-api-members.json` の `AV-45`・`AV-47`（`percentComplete` の改名）、`design-mcp-relay.md`、`glossary.json`、`08-10-test.md`、`spec-ch5-01.md` を直す。`AV-45`・`AV-47` は隣の行を直すので、後に入る側が生成し直す。
- PR 316（CR-951）・PR 317（CR-953）—— `08-10-test.md` に場面を足すが、別の `Feature` か別の行である。`spec-ch5-01.md` の要求の数は、PR 316 が develop に入ったので、`FR-396` を含めて数え直した（189・172・13）。PR 317 が後に入るときは、PR 317 が数え直す。

---

## 9. この PR の木で走らせた検査

- `check.sh` の前（`32ebb7015`）: `FAILURES ABOVE -- red: 58`。後: 58・85・97。
  - 58 —— 基準のブラウザ `msedge` がクラウドに無い。前からの赤である。
  - 85 —— 生成した `agent-api-members.ts` と `mcp-tool-descriptions.json` が `grsApp` と `grsRelay` の入力なので、版の bump を求める（統合役）。
  - 97 —— 新しい 4 つの要求と 37 行に、まだコードと試験の `Spec:` が無い（`leaf-unbuilt` 3 → 7、`below-unbuilt` 390 → 427）。コードの PR が `Spec:` の行を書くと戻る。
- `npm run gen:check`: 通った（最後の行 `OK docs/development-records/test-inventory.md is current (1227 test files)`）。
- `npm run build`: 通った。
- `npm run typecheck`: 赤 2 件（`task-rows-answer.ts` の 48 行と 137 行に `aiUsageNote` が無い）。コードの PR が直す。
- `npx vitest run`: `Tests 2 failed | 74893 passed | 28 expected fail | 24 skipped | 10 todo (74957)`。赤は `AV-45` の欄の並び（`cr-765`）と `Agent API` の形の指紋（`cr-822`）の 2 件で、どちらも `aiUsageNote` を足したためである。コードの PR が直す（5 節）。変換前の控えの決まりを直した後は、`npx vitest run tests/contract tests/unit/grs-cli` だけを走らせた: `Tests 2 failed | 67881 passed | 28 expected fail | 15 skipped | 9 todo (67935)`、赤は同じ 2 件。

問 8-2 の「a」を書いた後（2026-12-31、`eed96717b` の上）: `npm run gen:check` は通り、`check.sh` は `red: 58 85 97`（97 は `leaf-unbuilt` 8、`below-unbuilt` 439）、`npm run build` は通った。`npm run typecheck` は赤 3 件（前の 2 件と、`AV-4` に足した理由を試験の型が持たない `cr-765` の 1 件）。`npx vitest run tests/contract tests/unit/grs-cli tests/unit/mcp*` の赤は 6 件で、`cr-765`（`AV-4`・`AV-45`）・`cr-822`・`cr-796-s7`（`AG-12` の ⑨ の文 3 つ）である。どれもコードの PR が直す。

束 13 の develop（`dd1e8aab1`）を取り込み、決定 41〜43 を書いた後（2026-12-31）: `npm run gen:check` は通り、`check.sh` は `red: 58 97`。`npm run typecheck` の赤は前と同じ 3 件である。`npx vitest run tests/unit/grs-cli` と `cr-765`・`cr-796`・`cr-822`・`cr-9*`・`t-233`・`dfc-357` の契約の試験は `Tests 8 failed | 2964 passed (2972)`。6 件は前と同じで、増えた 2 件は `t-233` の `RS-64` と `RS-120` の指紋である。2 つの理由は「場面」の文を直したので、指紋を取り直す必要がある（画面の語は、直した場面にも合うので変えない）。コードの PR が直す。

GRS CLI の動きは、`node tools/grs-cli/build-standalone.mjs --out <file>` で作ったファイルを `plan/gr-scheduler-plan.json` の写しに走らせて確かめた（2026-12-30）。

- 刻印の無い書き込みは `malformedRequest`・終了コード 1、古い刻印は `staleStamp`・1。どちらも `refusedBy` は `page` である。
- `--dryRun` はフォルダに何も足さない。書き込みは `<ファイル名>.bak` を 1 つ足す。
- 既にある出力先は `fileExists`、`../` の名と読んだファイル自身の名は `badFileName`。どれも `refusedBy` は `relay` である。
- 読み取り専用のファイル・`<ファイル名>.bak` がフォルダのとき・無いファイル・壊れたファイル・新しすぎる形式は、標準出力が空で、`refused: …` を標準エラーに出し、終了コード 1 を返す。
- α 版の見本（`tests/fixtures/alpha/sample-small-website-renewal.ja.json` の写し）を 2 回直すと、`<ファイル名>.bak` は 1 度目に書いた 2.1.0 の中身になり、α 版の中身はどこにも残らない。
- 同じコミットの 2 つのチェックアウトをどちらも根から組み立てると SHA-256 は同じ、片方を `/tmp` から組み立てると違う。大きさは 1,708,141 バイト。
- 同じ 1 秒に 2 度直した後、1 度目の刻印を渡した 3 度目の `applyCommands` は、GRS CLI でも、GRS Relay でつないだ GRS のページでも通った。2 度目に直した名は消えた。どちらの刻印も、2 度の更新で同じ値だった。
- 人が作った読み取り専用の `plan.json.bak` は、GRS CLI の最初の編集でも、GRS Relay の `canOverwrite` が真の `exportJson` でも、前の中身を失った（Linux の root で走らせた）。

---

## 10. 統合役に書いてほしい台帳の文

- `rulings.md` に足す行 —— BGQA142 の問 8-2「a」（Claude Code を開いたフォルダには聞かずに保存し、ほかのフォルダは Claude Code の画面が 1 回だけ聞く）。`JDG-2761`（「書き込みを許すのは、GRS Relay の設定 で決めたところだけにしよう」）を、問 8-2 の「a」が改める —— 設定の保存先のフォルダに、人が開いたフォルダと人が許したフォルダを足す。`JDG-2762`（既定の保存先）は変わらない。着地は `FR-401`・`AG-12` の ⑨。
- `changelog.md` —— 「⭐ **GRS Relay は、人が許したフォルダに保存する（`CR-954`、BGQA142 の問 8-2）** —— `FR-401`、表 T-773、場面 `SCN-496`〜`SCN-504`。GRS CLI は全部のパスでエクスポートする（`IMPS-2255`）」。

- `changelog.md` —— 「⭐ **GRS CLI の書き込みの決まりと配り方の仕様を書いた（`CR-954`）** —— `FR-397`〜`FR-400`、表 T-769〜表 T-772、場面 `SCN-430`〜`SCN-459`・`SCN-478`〜`SCN-483`。`readTasks` の列に `aiUsageNote` を足した（`AV-45`・`AV-47`、空の `columnKeys` では返さない）。コードは別の PR」。
- `FR-400` の根拠は `BGQA139` を引く。統合役が BGQA139 の答えに `JDG-` の番号を付けたら、`FR-400` の根拠の番号を差し替える。
- `rulings.md` の `JDG-4945`・`JDG-4950`・`JDG-4953`・`JDG-4967` —— 着地の欄に「仕様は CR-954（`FR-397`・`FR-400`）。コードは CR-954 のコードの PR」。
- `defects.md` に足す行の案 1 —— 「GRS CLI の断りの `refusedBy` が、命令の断りでは `page`、ファイルの断りでは `relay` になり、GRS CLI のヘルプ（`relay` は GRS CLI が断ったことを示す）と食い違う。読み取り専用や無いファイルの断りは JSON の答えを返さない。`IMPS-2269` で直す」。
- `defects.md` に足す行の案 3 —— 「GRS CLI が α 版・先行 β 版のファイルを 2 回直すと、変換前の中身がどこにも残らない（`.bak.v1` は 1.x だけ）。`IMPS-2252`・`IMPS-2253`・`SCN-435` で直す」。
- `rulings.md` に足す行 —— BGQA142 の問 1-2「a」、問 2「4つ目のバックアップ.bakに加えて、時々(例15分に1回)  -bak-yyyymmdd-hhmmss.jsonにしておけ。 これなら重複することはないだろ？ それ以外はOK。 時々の方式は提案しろ。」、問 2-2（答えの原文は決定 14）、問 3「a」、問 5-2「b★参照。」（★は「Node.js が無いとき、Claudeは自動でNodeJSのインストールを試みるのか？ 違えばインストールを試みろ。ただし、ユーザーの許可を取れ。」と「β版より前の話はしなくてよい。」）、問 9「a」（編集や上書き 1 回ごとの控えの名を `<名>-auto-bak.<拡張子>` にする。`JDG-2763` の `.bak` の名を改める）、問 4-2「上述の通り、-bak を-auto-bakにしろ  GRS CLI は日時付きのバックアップを消さないので、いらなくなったら、あなたが消してください。の部分は30日分しかバックアップしないと書け。」、問 6「a」、問 7「a」。
- `defects.md` に足す行の案 4 —— 「GRS Relay が自分で断るとき、`fileExists`・`badFileName`・`saveFolderUnavailable` などの断りの `member` が空である。表 T-400 の `AV-3` は、拒まれた道具の名を入れると決めている」。
- `defects.md` に足す行の案 5 —— 「同じ書き手が同じ 1 秒に文書を 2 度直すと、2 つの更新が同じ刻印を持ち、1 度目の刻印を渡した書き込みが `AG-2` を通って 2 度目の編集を消す（GRS CLI・GRS のページ）。`IMPS-2260`・`SCN-488`・`SCN-489` で直す」。
- `defects.md` に足す行の案 6 —— 「人が作った `<ファイル名>.bak` を、GRS CLI の編集と GRS Relay の上書きが、読み取り専用でも上書きして消す。`IMPS-2243`・`AG-12` の ⑨・`SCN-432`・`SCN-493` で直す」。
- `defects.md` に足す行の案 7（`DFC-4156` の予定） —— 「`importDocument` と `reopenFile` は、スキーマに合わない GRS JSON（`schemaViolation`）と、実績と中断のキーが 表 T-019 に合わない GRS JSON（`documentInvalid`）を断るとき、`documentFaults` を返さない。`importDocument` は誤りの所を `message` の中にだけ書き、`reopenFile` はどこにも書かない。AI は、直す所を欄から読めない。前からの動きで、コードの席が 2026-12-31 に見つけた。期待: 表 T-400 の `AV-3` のとおり、誤りごとに `jsonPointer`・`reason`・`message` を返す。直し: `withVersionValues` と `refusalOfDecoding` が、読み込みの誤りを `documentFaults` に入れる。`SCN-507` で確かめる」。
- `defects.md` に足す行の案 8（`DFC-4157` の予定） —— 「AI に届く断りの文と、変換の注に、仕様の行 ID・表の番号・裁定の番号が残る（例: `actualFinish is given, but notStarted holds no actualFinish (table T-019)`）。AI も人も、番号の先を引けない。前からの動きで、コードの席が 2026-12-31 に見つけた。期待: 表 T-400 の `AV-3`・`AV-22` と `JDG-3285` のとおり、番号を含まない。直し: CR-954 の 10 節の一覧の 16 か所を直す。`SCN-508` で確かめる」。

  一覧（2026-12-31、`src/`・`tools/grs-cli/`・`tools/grs-json-converter/` の文字列を構文木で全部拾い、行き先をたどった。「出た」は、GRS CLI で呼んで文を見たか、今の試験が文を確かめているもの）:

  | 所 | 今の文の番号 | 直した文 | 届くか |
  | --- | --- | --- | --- |
  | `task-plan-actual.ts` 339 | `(table T-019)` | 番号を外す | 出た |
  | `edit-annotation.ts` 272（2 か所） | `(RL-33)`・`(RL-34)` | 番号を外す | 出た |
  | `edit-document-settings.ts` 393 | `table T-372 gives` | `a column filter is not of the shape grs-commands.schema.json gives` | 出た |
  | `edit-document-settings.ts` 557 | `time zones of table T-376` | 4 つを超えるとき: `additionalTimeZones takes at most 4 time zones`。GRS の持たない差のとき: `additionalTimeZones holds a time zone that GRS does not offer. The time zones that GRS offers: ` の後に、使える `utcOffset` と `zoneNameType` の組（表 T-376）を並べる。一覧はスキーマにも道具の説明にも無いので、AI は断りの文からだけ知れる | 出た |
  | `edit-document-settings.ts` 392・394 | `table T-372 gives` | 393 と同じ直し | 今はスキーマの点検が先に止める |
  | `task-appearance.ts` 80 | `table T-012 SH-5` | `the milestone shape is not one of ` の後に、使える形の名を並べる（同じファイルの 75 行と同じ書き方） | 今はスキーマの点検が先に止める |
  | `working-calendar.ts` 165・174（`whole-schedule-shift.ts` 212 が断りの文に使う） | `table T-214: ` | 番号を外す | 出た（`shiftScheduleToStartDay` を、165 は全部の曜日が休みの計画、174 は `finish` が `9999-12-31` のタスクを持つ計画に渡す。確かめの席の測定） |
  | `document-file-flow.ts` 865（`reopenFile`） | `(RS-50)` | `GRS did not reopen the file: GRS cannot use the dates of 2 task(s): …. Ask the person to correct the dates in the file.` | 出た |
  | `document-file-flow.ts` 866（`reopenFile`） | `(RS-121)` | `GRS did not reopen the file: 1 predecessor link(s) point to a task that the file does not hold: …`（865 と両方あるときは、2 つの文を続ける） | 出た |
  | `document-file-flow.ts` 876（`reopenFile`） | `(MR-10)` | `GRS did not reopen the file: two tasks share a UID, a parent task is missing, or predecessor links form a ring. documentFaults lists the places.` | 道はある |
  | `grs-cli-core.ts` の `reasonTextOf` と、読み込みの断りの理由 | `RS-64: `・`RS-25: `・`RS-120: `（PR 322 では `RS-52: `） | 番号を付けず、語だけを書く | 出た（標準エラー。番号を変数で組み立てるので、文字列の調べには出ない） |
  | `mspdi-xml.ts` 274 | `(FR-023 disables external entities, MUST)` | 番号を外し、`a DOCTYPE declaration, which GRS does not accept` とする | 今は届かない。`documentFaults` に MSPDI の誤りを入れると届くので、一緒に直す |
  | `alpha-to-beta.mjs` 2118（変換のページと GRS CLI の注） | `(JDG-3291)` | 番号を外す | 道はある |

  `json-codec.ts` 547 の `table T-019` は、案 7 の直しに含む。GRS が壊れたときだけ、`internalFault` の `Detail` か取次の誤りの文として出る番号は、β の後に直す: `task-group-folding.ts` 96・516・540、`delay-diagnosis.ts` 498、`working-calendar.ts` 157、`document-codec.ts` 68、`svg-renderer.ts` 213・298・456。
- `defects.md` に足す行の案 9（番号は統合役が決める） —— 「稼働する曜日の無い計画に `readDelayDiagnosis`・`readTableRows`（`delayDiagnosisReport`・`fixProposals`・`fixLog`）・`applyFixProposals` を呼ぶと、GRS CLI は JSON の断りを返さず、標準エラーに `error -32603: table T-214: calendar 1 works no day …` だけを出す。確かめの席が 2026-12-31 に見つけた。期待: `IMPS-2269` のとおり、`documentInvalid` の JSON を標準出力に返す。`SCN-509` で確かめる」。
- `defects.md` に足す行の案 2 —— 「`tools/grs-cli/build-standalone.mjs` は、起動したフォルダが違うと違うバイト列を作る（`IMPS-2273`）」。
