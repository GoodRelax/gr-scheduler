# CR-922 —— 故障で操作を終えられなくても文書を失わない（非機能要求 `NFR-017`、`RVF-28`）

> 状態: ⭐ **仕様を当てた（コードは変えない）**。Reviewer の所見（H1〜H4・M1〜M5・L1〜L3、2 回目の N1〜N3）を当てた（14 節）。 —— 2026-12-26、Projects の Designer のスレッド「故障したときの扱いの要求を足す」（枝 `claude/project-thread-zaa79p`、PR 200 の頭 `7e426123` から）。
> 当てる方針: BGQA86 の問 4（期限の過ぎた SHOULD 13 件を β の前に直す）。指摘の原本は `docs/review/b14-whole-spec-review-2026-11-28.md` の `RVF-28`（R1 の「異常系・準正常系の網羅」と「完全性」、上流で MUST になった V6）。
> 新しい ID: 要求 `NFR-017`、表 T-753、行 `IMPS-2111`〜`IMPS-2115`、設定値 `S-654`。当てる直前（2026-12-26、木 `7e426123` と、開いている PR 191〜205 の頭）に 4 種の ID をどの木の `docs/`・`change-request/` も使っていないことを測った（13 節の命令）。PR 195 が表 T-749・T-750 を、PR 200 と PR 203 が `IMPS-2110` までを使う。番号は Integrator が確かめる。
> 関わる `RVF-88`（表 T-002 の範囲の行）は `CR-917` が直した。本 CR は第 1 章に触らない。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の鎖

| 裁定・指摘 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| BGQA86 の問 4 | 期限の過ぎた SHOULD 13 件を β の前に直す方向で日程を確かめる | 本 CR を起こした |
| `RVF-28`（据置き、期限 2026-12-14） | 4.2 の非機能要求 13 件のどれも故障の扱いを持たない。取次の 45 秒の締め切りは設計の資産にだけあり、要求の行が無い | 1 節・2 節 |
| V6（SHOULD → MUST） | 異常系・準正常系の網羅と完全性 | 1 節の一覧（既にある行と足した行） |
| 依頼（調整役、2026-12-26） | 保存の途中の失敗・一括の命令の途中止め・45 秒の締め切りの 3 行を必ず置く。保存の途中で失敗しても元のファイルと画面の文書を失わないことを最も重い要求として扱う | `NFR-017` の STATEMENT と `IMPS-2111`〜`IMPS-2114` |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-012`（保存して開き直せる） —— 保存が途中で失敗しても、前に保存したファイルと画面の文書の両方が残る。
- `GL-010`（AI エージェントが人と同じ操作を行える） —— 一括の書き込みが途中で止まっても半端な文書が残らず、取次の締め切りの後に送り直しても命令が 2 度当たらない。

### ② レビュー観点のどの条項を当て、何が出たか

規則 07 の **R1**（異常系・準正常系の網羅、完全性、検証可能性）と **R1b**（指示語を使わない・受け身と否定は範囲がはっきりするときだけ）、規則 02 の 1 節の 2（`impact.py` と `induced.py`、3 節に結果）。

出たこと（今のコードとの違い）: 4 つ。どれも 5 節に書き、6 節に直す波を置いた。

1. ⛔ **取次の保存は、名替えの 2 回目が失敗すると、元の名のファイルを残さない**（違い 1、不具合）。
2. ⚠️ ページの保存で、書き込みの流れを開いた後の失敗が `RS-76` ではなく `RS-3` で告げられる（違い 2、表 T-065 の `IF-3` との食い違い）。
3. ⚠️ 締め切りの値がコードの定数で、設定値の行を読まない（違い 3。本 CR で `S-654` を足したので、コードを生成した定数へ寄せる）。
4. ⚠️ ファイルを選んで中身を読む途中の失敗を、`GRS` が `RS-75` ではなく `RS-3` で告げる（違い 4、表 T-065 の `IF-3` との食い違い。Reviewer が動かして確かめた）。

出たこと（OKPN・OMPV、規則 07 の R2）: 足したデータの要素は設定値 `S-654` の 1 つである。`S-654` は 1 種類の値（取次がページへ送った呼び出しの締め切り、ミリ秒の整数）だけを取り、値は 1 つの意味（締め切り）だけを持つ —— `watchChanges` の待ちの頭打ち（40000 ms）とも生死の間（15000 ms）とも兼ねない。`S-654` は文書に保存しないので、`GRS JSON` の鍵にならない。

出たこと（外に出る名）: 画面の語・`GRS JSON`・スキーマの説明・`Agent API`・MCP の名を作らず、変えない。`relayTimedOut`・`saveFolderUnavailable`・`RS-75`・`RS-76` は既にある名と行である。取次の断りの文に 3 文を足すことは、オーナーが BGQA105 の問 1 で a と決めた（8 節）。断りの値の形は変えない。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **新しい要求を 1 つ（`NFR-017`）にし、故障の起きる所ごとの行を実装仕様の表 T-753 に置いた。** 4.2 のほかの要求（`NFR-004`〜`NFR-009`）と同じ形である。新しい行 ID の接頭辞を作らず、`IMPS` を使った。
2. ⭐ **既に扱いを持つ故障は書き直さず、`NFR-017` の RATIONALE に扱いを持つ行を挙げただけにした**（規則 02 の「1 つの持ち主、ほかは指す」）。足したのは、どの要求も持たなかった 5 つの所だけである（1 節の表の「足した」）。
3. ⭐ **締め切りの値を設計の資産から `_assets/tbl-settings.md` の 表 T-206 へ移した**（`S-654`、45000 ms）。値は変えない。設計の資産の 5 節は `S-654` を指す。値が見込みで測っていないことは `S-654` の注へ移した。`watchChanges` の待ちの頭打ち（40000 ms）・再接続の 15 秒・生死の 15 秒と 2 回と 5 秒は設計の資産に残した —— `RVF-28` が求めたのは締め切りであり、ほかの値を移すと設定値の行とコードの波が 6 つ増える。
4. ⭐ **取次の名替えの 2 回目が失敗したときの手当てを「`.bak` を元の名へ戻してから断る」にした**（`IMPS-2112`）。もう 1 つの択（先に新しい中身を別の名で残して名を告げる）は、取次が断りの文に新しい場所を書くので、外に出る文の裁定が要る。
5. ⭐ **Gherkin の場面は本 CR の 7 節に置き、`08-10-test.md` へはまだ当てていない。** `08-10-test.md` は本スレッドの触ってよいファイルの外である。場面の番号は当てる回に振る —— 番号を草案で取ると、当てる日までに別の枝が同じ番号を使いうる（規則 02 の 2.5）。
6. ⭐ **ページの保存の「元のファイルを残す」は、閲覧環境の約束（File System Access の書き込みの流れは閉じたときに初めて中身を置き換える）に頼る形で書いた**（`IMPS-2111`）。`GRS` が自分で一時ファイルを作る道は、ページからは無い。
7. ⭐ **`NFR-017` の起点のユニットを 表 T-075 の `UF-51`（ページのファイルの置き場）の 1 つにし、型を `OW-4`（横断）とした。** 試験 `cr-435` は 1 つの要求を 1 つのユニットにだけ名指させる。`NFR-017` は取次（`UF-187`）と一括の書き込みの組み立て（`UF-9`）にも及ぶが、最も重い保存の途中の失敗（`IMPS-2111`）を起点にした。
8. ⭐ **`NFR-017` の取次の場合を「呼び出しが失敗して書き込みがページで確定しなかった場合」に絞った**（Reviewer の H1）。締め切りの後にページで確定した書き込みは「失敗」に数えず、`IMPS-2114` が扱う —— 取次はページの文書を持たないので、確定した書き込みを戻す道が無い。
9. ⭐ **`NFR-017` と `IMPS-2112` の 1 文目に、BGQA105 の場面（`<名>.bak` を元の名へ戻すことを OS が断った場合）を例外として書いた**（Reviewer の H2）。例外の場合に保つ物は「`<名>.bak` にある前の中身」である。オーナーの決め（3 文を足す・値の形を変えない）は変えていない。
10. ⭐ **取次は保存を 1 つずつ行い、前の保存が書き終えるか断るまで次の保存を始めない、と `IMPS-2112` と設計 5 節に書いた**（PR 210 の確かめの M1）。同じ名だけを待つ形より決まりが単純で、取次の保存は人の操作 1 回ごとなので待ちは短い。
11. ⭐ **取次の処理自体が保存の途中で止まった場合を、`NFR-017` と `IMPS-2112` の「失敗」に含めないと書いた**（PR 210 の確かめの L1）。前からの動きで、β では直さない。起きる条件と残る中身は 12.1 節と設計 5 節に書いた。

---

## 1. 故障の一覧 —— 既にある行と、足した行

| # | 故障 | 今のコードの動き（読んだ所） | 仕様の行 | 本 CR |
| --- | --- | --- | --- | --- |
| 1 | **保存の途中の失敗（ページ）** —— 書き込みの流れを開いた後に書けない・閉じられない（容量が足りないときを含む） | 流れを閉じる前に失敗すると `abort` で捨てる。元のファイルは置き換わらない。`documentFileSaved` を送らないので、未保存の印と上書きする先は動かない（`file-system-access-file-store.ts` の `writeBytesToFile`、`document-file-flow.ts` の `writeGrsJson`） | 画面の側は `FR-096` の `IMPS-1050`。**元のファイルの側は無かった** | **足した `IMPS-2111`**。知らせは 違い 2 |
| 2 | **保存の途中の失敗（取次の ⑨）** | 一時ファイルに書いてから名を替える。**2 回目の名替えが失敗すると、元の中身は `<名>.bak` にだけ残り、元の名のファイルが無くなる**（`mcp-relay-server.ts` の `writeSaveTarget`、611〜620 行） | `_assets/design-mcp-relay.md` の 5 節（「途中で止まっても前の中身が残る」）。要求の行は無かった | **足した `IMPS-2112`**。直しは 違い 1 |
| 3 | **`Agent API` の一括の書き込みが途中で止まった** —— 命令が拒否された | 全部の命令を検証してから 1 か所で差し替える。1 つでも拒否されれば何も差し替えない（`document-change-plan.ts` の `planDocumentChange`） | 表 T-035 の `AG-3`、表 T-067 の `WS-3`・`WS-6` | 指すだけ |
| 4 | 同 —— 命令を当てている途中で例外で止まった | 組み立ては純な関数で、差し替えは後の 1 か所なので、文書は変わらない。ページは JSON-RPC の誤りを返し、取次は MCP の誤りにする（`relayed-call.ts` の `answerRelayedCall`） | **無かった**（`AG-3` は拒否だけを言う） | **足した `IMPS-2113`**（今のコードが守る） |
| 5 | **取次の締め切りを過ぎた** | 45000 ms（`DEFAULT_CALL_DEADLINE_MS`）で `relayTimedOut` を返す。後から来た答えは捨てる。刻印を申告する書き込み（`applyCommands`）を同じ刻印で送り直すと、先の書き込みが確定して刻印を進めていれば、`GRS` が `staleStamp` で断る。`importDocument` は `expectedStamp` を持たない。見え方だけを変える命令（例 `dayWidthPx`）は刻印を進めないので、送り直すと同じ値をもう一度当てる（`planDocumentChange` の `recorded.length === 0`） | 表 T-035 の `AG-12` の ⑥（短い締め切りで断る）、`_assets/design-mcp-relay.md` の 5 節（45 秒）。値の行と要求の行は無かった | **足した `IMPS-2114` と `S-654`**。コードの直しは 違い 3 |
| 6 | 読み込みの途中の失敗（開く・開き直す・重ねる） | 読めた後にだけ文書を置き換える（`document-file-flow.ts` の `openDocumentIntoHold`）。**中身を読む途中の失敗は、ファイルの置き場が `unavailable` として返し、`RS-3` で告げる**（`file-system-access-file-store.ts` の `readChosenFile`・`readFileOfHandle`・`readFileOfDrop`）。置き場の約束が拒否で終わったときだけ `RS-75` | `UC-018` の RJ1（形式の検証の失敗）、表 T-065 の `IF-3`（`RS-75`）。**読む途中の失敗で画面の文書を保つ行は無かった** | **足した `IMPS-2115`**（文書を保つ部分は今のコードが守る）。知らせは 違い 4 |
| 7 | 保存先が無い・書けない（ページ） | 権限が無い → `RS-1`、開いたファイルが無い → `RS-2`、閲覧環境に面が無い → `RS-3` | 表 T-233 の `RS-1`・`RS-2`・`RS-3`、`FR-060` | 指すだけ |
| 8 | 保存先が無い・書けない（取次） | フォルダが無ければ作る。作れない・書けない → `saveFolderUnavailable` | `_assets/design-mcp-relay.md` の 5 節の「保存」 | 指すだけ |
| 9 | 容量が足りない —— 保存先のディスク | #1・#2 と同じ道で失敗する | #1・#2 | `IMPS-2111`・`IMPS-2112` が「容量が足りないときを含む」と書く |
| 10 | 容量が足りない —— `localStorage` | 置けなければ `RS-92` で告げ、値はいま開いている間だけ効く | 表 T-233 の `RS-92` | 指すだけ |
| 11 | 容量が足りない —— 記憶とインポートの量 | 上限で断る | `S-95`・`S-113`・`S-114` | 指すだけ |
| 12 | ブラウザーの再読み込み・タブを閉じる | 未保存の編集があれば宿主の警告。置き換えは確認する | `FR-100`、表 T-024a の `OP-4` | 指すだけ |
| 13 | ブラウザーか OS ごと落ちた | 最後に保存してからの編集を失う（自動保存を持たない） | 表 T-004 の `LM-11` | 指すだけ |
| 14 | 取次とページの切断・再接続 | 15 秒の間を置いて 4 回まで繋ぎ直し、だめなら `RS-90`、繋がれば `RS-106`。待っていた呼び出しには `pageNotConnected`。ページで確定した書き込みは戻さない | 表 T-035 の `AG-12` の ② ③、`_assets/design-mcp-relay.md` の 5 節 | 指すだけ |

## 2. 本 PR が当てたもの

| ファイル | 中身 |
| --- | --- |
| `docs/spec/spec-ch4-17.md` | 4.2 の末尾（`NFR-009` の後）に `NFR-017`（STATEMENT・ORIGIN・RATIONALE・親 `GL-012`・`GL-010`）と 表 T-753（`IMPS-2111`〜`IMPS-2115`） |
| `docs/spec/_source/settings.json` | 表 T-206 の `S-583` の後に `S-654`（取次の呼び出しの締め切り、45000 ms） |
| `docs/spec/_assets/design-mcp-relay.md` | 5 節の「保存」に 5 行（`.bak` を元の名へ戻してから断る・BGQA105 の 3 文・`{fileName}` と `{backupFilePath}` の値・3 文のつなぎ方・上書きに失敗すると 1 つ前の世代の `.bak` を失うこと）。「締め切り」の値を `S-654` の指しに替え、見込みの注を `S-654` へ移した |
| `docs/spec/spec-ch5-01.md` | 5.3 の「負う要求」の欄の結びの数（175 件・`NFR` 16 件・名指す 154 件 → 176 件・17 件・155 件）と、表 T-075 の `UF-51`（`file-system-access-file-store.ts`）の「負う要求」に `NFR-017`（`OW-4`）。調整役が本スレッドの触ってよいファイルに足した（範囲はこの 2 か所だけ） |
| 生成物 | `npm run gen`（`tbl-settings.md`・`tbl-row-id-prefixes.md`）、`npm run gen:relations`（`source-relations.json`）、`npm run gen:tests`（`docs/development-records/test-inventory.md` —— 試験の無い要求に `NFR-017` が加わった。6 節の波が試験を足すと消える） |

### 2.1 数の予測と実測

| 数 | 前（PR 200 の頭） | 予測 | 後（本 PR） |
| --- | --- | --- | --- |
| tables | 408 | 409 | 409 |
| figures | 33 | 33 | 33 |
| rows | 3799 | 3800（`S-654`。`IMPS` の行は検査 5〜10 の数に入らない） | 3800 |
| uids | 238 | 239 | 239 |

## 3. 影響（`impact.py` と `induced.py`。PR 200 の頭 `7e426123`）

```
induced.py AG-12 AG-3 AG-2 IMPS-1050 IF-3 FR-100 FR-150 FR-064 FR-096 GL-012 GL-010 WS-6 RS-75 RS-76 T-206:
  種 14 / 15（IMPS-1050 は仕様のオブジェクトとして数えない）、種の間の辺 15、閉路 2:
    AG-12 ↔ FR-150（大きさ 2）、IF-3 / RS-75 / RS-76（大きさ 3）
  → 本 CR は閉路の中の行を書いていない（指すだけ）。新しい NFR-017 と S-654 が両方を指す
impact.py AG-12: 指す要求 4 件（FR-064・FR-065・FR-150・FR-029）、参照 142 か所 —— 読むだけ
impact.py T-206: 296 行 → 297 行、指す要求 72 件 —— どの要求も行の数を読まない
外部契約（GRS JSON・スキーマ・Agent API・MCP の道具と断りの文）: 変わらない
画面の語・知らせの行: 変わらない
```

## 4. 足した要求（EARS。原文は `spec-ch4-17.md`）

- `NFR-017`: もしファイルへの保存・ファイルの読み込み・`Agent API` の書き込みが途中で失敗した場合、または取次の呼び出しが失敗して書き込みがページで確定しなかった場合、`GRS` は、失敗の前に画面に出ていた文書を画面に保ち、書こうとしたファイルを書く前の中身のまま同じ名で残すこと（例外は `IMPS-2112` の、`<名>.bak` を元の名へ戻すことを OS が断った場合だけである）。
- `IMPS-2111`: もしページがファイルへ書く途中で失敗した場合、`GRS` は、書こうとしたファイルを書く前のバイト列のまま残すこと。
- `IMPS-2112`: もし取次がファイルを書く途中で失敗した場合、`GRS` は、取次で、書こうとした名のファイルを書く前の中身のまま同じ名で残すこと —— 例外は、`<名>.bak` を元の名へ戻すことを OS が断った場合だけである。`<名>.bak` を元の名へ戻すことを OS が断ったとき、`GRS` は、取次で、前の中身を `<名>.bak` に残し、拒否の文の後ろに 8.1 の 3 文を足すこと。
- `IMPS-2113`: もし一括の書き込みが命令を当てている途中で例外で止まった場合、`GRS` は、文書・刻印・「元に戻す」の履歴を書き込みの前のまま保つこと。
- `IMPS-2114`: もしページが取次の呼び出しに `S-654` のうちに答えない場合、`GRS` は、取次で、`relayTimedOut` の拒否を値で返すこと。締め切りの後に刻印を申告する書き込みを同じ刻印で送り直したとき、先の書き込みが刻印を進めていれば、`GRS` は、刻印の食い違いで拒否すること。
- `IMPS-2115`: もしファイルを読む操作が途中で失敗した場合、`GRS` は、画面の文書・未保存の編集・上書きする先を読む前のまま保つこと。中身を読み始めた後の失敗と、閲覧環境が読む許しを断ったときを、`GRS` は、`RS-75` で告げること（`RS-1` は書き込む権限の行であり、読む操作に使わない）。

## 5. 今のコードとの違い（Implementer へ）

| ID | 違い | 重さ | 読んだ所 |
| --- | --- | --- | --- |
| 違い 1 | ⛔ 取次が上書きするとき、`rename(元 → 元.bak)` の後の `rename(一時 → 元)` が失敗すると、`catch` が一時ファイルを消して `saveFolderUnavailable` を返す。元の名のファイルは無くなり、前の中身は `.bak` にだけ残る。断りの文は `.bak` を言わない。Windows では、書いたばかりの一時ファイルをウイルス対策ソフトや同期のソフトが掴み、名替えが `EPERM`・`EBUSY` で失敗することがある。**中身は消えないが、`IMPS-2112` の「同じ名で残す」に背く** | 中（データは `.bak` から戻せる） | `src/framework/mcp-relay-server/mcp-relay-server.ts` の `writeSaveTarget`（611〜620 行） |
| 違い 2 | ⚠️ ページの保存で、書き込みの流れを開いた後の `write`・`close` の失敗を、ファイルの置き場が `unavailable` として返し、`NOTICE_REASON_OF_FILE_FAULT` が `RS-3`（この環境では行えなかった）で告げる。表 T-065 の `IF-3` は、書く道の思いがけない失敗を `RS-76`（途中で失敗した、書けていないかもしれない）で告げると定める。人は失敗を知るので文書は失わないが、理由を取り違える | 低 | `src/framework/file-system-access-file-store/file-system-access-file-store.ts` の `writeBytesToFile`（224〜231 行）、`src/framework/single-html-shell/outcome-notices-and-questions.ts` の `NOTICE_REASON_OF_FILE_FAULT` |
| 違い 3 | ⚠️ 締め切りが定数 `DEFAULT_CALL_DEADLINE_MS = 45_000` で、`S-654` を読まない。値は同じである | 低 | `mcp-relay-server.ts` の 123 行 |
| 違い 4 | ⚠️ ファイルを選んだ後（または開き直す・落とした後）に中身を読む途中の失敗（`getFile`・`arrayBuffer` の失敗）を、ファイルの置き場が `unavailable` として返し、`NOTICE_REASON_OF_FILE_FAULT` が `RS-3`（閲覧環境がファイルへの書き込みを行えないという知らせ）で告げる。`IMPS-2115` と 表 T-065 の `IF-3` は `RS-75`（読む操作が途中で失敗した）で告げると定める。文書は保つが、人は開く操作で書き込みの文を読む。Reviewer が動かして確かめた（`READ FAIL told [ 'RS-3' ]`） | 低 | `file-system-access-file-store.ts` の `readChosenFile`（278〜286 行）・`readFileOfHandle`（291〜298 行）・`readFileOfDrop`（315〜333 行）、`outcome-notices-and-questions.ts` の `NOTICE_REASON_OF_FILE_FAULT` |

⭐ ページの保存の元のファイル（`IMPS-2111`）、一括の書き込みの例外（`IMPS-2113`）、読み込みの途中の失敗で文書を保つ部分（`IMPS-2115` の 1 文目）は、今のコードが守る。足りないのは試験である。`IMPS-2111` の知らせは 違い 2、`IMPS-2115` の知らせは 違い 4 が背く（6 節の波 W2）。

## 6. 波（Implementer が並べて直せる形。時間は見込み）

| 波 | 中身 | 触るファイル | 見込み（実装 / 確かめ） |
| --- | --- | --- | --- |
| W1（違い 1） | 取次の保存で、2 回目の名替えが失敗したら `.bak` を元の名へ戻してから一時ファイルを消して断る。`.bak` を元の名へ戻すことも失敗したときは、断りの文の後ろに 8.1 の 3 文を足す（原稿 `relayRefusalTexts` の `backupNotRestored`・スキーマ・生成器・読む側を同じ波で）。新しくファイルを作る場合（`.bak` を作らない場合）は今のまま。`{fileName}` はファイルの名だけ（フォルダを含まない名、`path.basename`）、`{backupFilePath}` は `<名>.bak` の絶対の場所で埋める。今の断りの文が `.` で終わらなければ `.` を足し、空白 1 つを置いてから 3 文を続ける（`_assets/design-mcp-relay.md` の 5 節）。試験は `node:fs/promises` の `rename` を 2 回目だけ失敗させ、元の名のファイルが前の中身を持つこと、`.bak` が残らないこと（1 回目の名替えが前の世代の `.bak` を置き換えるので、戻した後は `.bak` が無い）、一時ファイルが残らないことを確かめる。2 つの名替えをどちらも失敗させたときは、3 文が埋まって出ること、`{fileName}` がフォルダを含まないこと、今の文と 3 文の間に `. ` があること、拒否の値の欄が今と同じであること、前の中身が `.bak` にあることを確かめる。W3 を同じ波で行う（L2）。取次の保存を 1 つずつ行う（`IMPS-2112` の 7 文目。PR 210 の確かめの M1） | `src/framework/mcp-relay-server/mcp-relay-server.ts`、`src/adapter/mcp-tool-translator/mcp-tool-translator.ts`、`docs/spec/_source/agent-api-members.json`、`docs/development-rules/manuscript-schemas/agent-api-members.schema.json`、`tools/generate_mcp_tool_descriptions.py` と生成物、`docs/spec/_source/published-entries.json`（3 文を埋める関数を `mcp-tool-translator.ts` から公開するとき。`relayTimedOutResult` の行の隣）、`tests/contract/cr-922-*.contract.test.ts`（新）。確かめる物に `tests/contract/cr-799-the-build-version-the-stamped-page-and-the-texts-the-ai-reads.contract.test.ts`（`relayRefusals` を読む）を入れる。W3 の 3 つのファイルも触る | 3 時間 / 1 時間（W3 を含む） |
| W2（違い 2・違い 4） | 書き込みの流れを開いた後の失敗に、ファイルの置き場の新しい理由（内部の名。例 `writeBroke`）を与え、`RS-76` で告げる。流れを開けない失敗は今のまま（権限 → `RS-1`、ほか → `RS-3`）。ファイルを選んだ後（開き直す・落とした後を含む）に中身を読む途中の失敗にも新しい理由（例 `readBroke`）を与え、`RS-75` で告げる。閲覧環境が読む許しを断ったとき（例 `getFile` の `NotAllowedError`）も `RS-75` で告げ、`RS-1`（書き込む権限）を使わない（`IMPS-2115` の 3 文目）。選ぶ窓の無い閲覧環境・落とした物にファイルが無いときは今のまま（`RS-3`）。試験は、書き込みか閉じることが拒否する偽の取っ手で、元のバイト列が変わらないこと・`abort` を呼ぶこと・未保存の印が残ること・`RS-76` を告げることを確かめ、`getFile` か `arrayBuffer` が拒否する偽の取っ手で、画面の文書・未保存の印・上書きする先が変わらないこと・`RS-75` を告げることを確かめる（7 節の 1 つ目と 6 つ目の場面） | `src/adapter/file-gateway/file-store.ts`、`src/framework/file-system-access-file-store/file-system-access-file-store.ts`、`src/framework/single-html-shell/outcome-notices-and-questions.ts`、`tests/contract/if-3-file-store.test.ts`・`tests/contract/dfc-550-if-3-an-unexpected-file-store-rejection-tells-rs-75-or-rs-76.test.ts` か新しい試験 | 3 時間 / 0.5 時間 |
| W3（違い 3。W1 と同じ波） | `S-654` を生成器の群に足し、取次は生成した定数を読む（規則 02 の 3.5 —— 設定値の行は生成器の群に載るまで `src` に出ない）。試験は定数が `S-654` の既定と同じこと | `tools/generate_entity_types.py`、生成物、`mcp-relay-server.ts` | 1 時間 / 0.5 時間 |
| W4（試験と `// Spec:` の行） | `IMPS-2113`（例外で止まった一括の書き込みで文書・刻印・履歴が変わらない）、`IMPS-2114`（締め切りの後の答えを捨てる・刻印を進める書き込みの同じ刻印の送り直しを `staleStamp` で断る）。`IMPS-2115` の試験は W2 へ移した（知らせを直す波と同じ所で確かめる） | `tests/contract/cr-922-*.test.ts`（新）、`src/use-case/apply-document-change/document-change-plan.ts`（`// Spec: IMPS-2113` の行を足すだけで、動きは変えない） | 1 時間 / 0.5 時間 |
| W0（Designer） | 7 節の場面を `08-10-test.md` に当て、`SCN-` の番号を振る | `docs/spec/08-10-test.md`（`docs/development-records/test-records/manual-scenarios.md` は要らない —— どれも機械で走る） | 0.5 時間 / 0.5 時間 |

⚠️ W1・W3 はどちらも `mcp-relay-server.ts` に触るので、1 本の波（1 本の PR）にまとめた（Reviewer の L2）。W2・W4 はほかの波とファイルを分け合わず、並べて行える。

### 6.1 検査 97 の赤がどの波で消えるか

本 PR は、検査 97（追跡の穴）の `leaf-unbuilt` を土台の `OK 3 (held 3)` から `FAIL 4 > 3 held` に、`below-unbuilt` を 404 件から 409 件に増やす。検査 97 は、葉の行を `src` の `// Spec:` の行が名指し、試験か確かめの行が名指すまで赤にする。本 PR は検査と基準線に触らない（`JDG-4777` —— 基準線を問わずに上げない）。赤は次の波が `// Spec:` の行と試験を足すと消える。

| 赤の行 | 消える波 | 波が足す物 |
| --- | --- | --- |
| `NFR-017`（`leaf-unbuilt`、4 → 3） | 最初に着地する波（W1・W2・W4 のどれでも） | `// Spec: NFR-017` を名指す実装の行と、`NFR-017` を名指す試験 |
| `IMPS-2111`（`below-unbuilt`） | W2 | `writeBytesToFile` の `// Spec: IMPS-2111` と試験 |
| `IMPS-2112` | W1 | `writeSaveTarget` の `// Spec: IMPS-2112` と試験 |
| `IMPS-2113` | W4 | 一括の書き込みの組み立て（`document-change-plan.ts` の `planDocumentChange`）の `// Spec: IMPS-2113` と試験 |
| `IMPS-2114` | W1（W3 を含む）と W4 | 締め切りの定数の `// Spec: IMPS-2114`（W1）と、締め切りの後の送り直しの試験（W4） |
| `IMPS-2115` | W2 | 読む道の `// Spec: IMPS-2115` と試験 |

⚠️ W1・W2・W4 がすべて着地するまで、検査 97 は本 PR の分の赤を持つ。PR の本文にも書いた。

## 7. 場面（Gherkin。W0 が `08-10-test.md` に当てる）

```gherkin
Feature: NFR-017 故障で操作を終えられなくても文書を失わない

  @NFR-017 @FR-060
  Scenario: 保存の途中で書き込みが失敗しても、元のファイルと画面の文書が残る（IMPS-2111）
    Given 作成者は「plan.json」を開き、タスク「設計」を 2 日後ろへ動かしている
    And 閲覧環境は「plan.json」への書き込みの流れを閉じるときに失敗する
    When 作成者は保存する（SK-11）
    Then 「plan.json」の中身は、開いたときのバイト列と同じである
    And 画面の文書のタスク「設計」は、動かした後の日を持つ
    And 未保存の印は出たままである
    And GRS は、書けていないかもしれないことを RS-76 で告げる

  @NFR-017 @FR-150
  Scenario: 取次の上書きで 2 回目の名替えが失敗しても、元の名のファイルが前の中身を持つ（IMPS-2112）
    Given 取次の保存先のフォルダに「plan.json」がある
    And 取次の OS は、一時ファイルを「plan.json」へ名替えすることを断る
    When AI エージェントは exportJson を fileName「plan.json」と canOverwrite true で呼ぶ
    Then 取次は理由の区分 saveFolderUnavailable の拒否を値で返す
    And 「plan.json」の中身は、呼ぶ前のバイト列と同じである
    And 保存先のフォルダに一時ファイルが残らない
    And 保存先のフォルダに「plan.json.bak」が残らない

  @NFR-017 @FR-150
  Scenario: 取次が前の中身を元の名へ戻せなかったとき、断りの文が前の中身の置き場を伝える（IMPS-2112、BGQA105）
    Given 取次の保存先のフォルダ「sub」に「plan.json」がある
    And 取次の OS は、一時ファイルを「plan.json」へ名替えすることを断る
    And 取次の OS は、「plan.json.bak」を「plan.json」へ名替えすることも断る
    When AI エージェントは exportJson を fileName「sub/plan.json」と canOverwrite true で呼ぶ
    Then 取次は理由の区分 saveFolderUnavailable の拒否を値で返す
    And 拒否の値の欄は、3 文を足さない拒否と同じである
    And 拒否の文は、今の文の後ろに「. 」を置いて 8.1 の 3 文を続ける
    And 3 文の {fileName} は「plan.json」で、{backupFilePath} は「plan.json.bak」の絶対の場所である
    And 「plan.json.bak」の中身は、呼ぶ前の「plan.json」のバイト列と同じである

  @NFR-017 @AG-3
  Scenario: 一括の書き込みが命令を当てている途中で例外で止まっても、文書は変わらない（IMPS-2113）
    Given 文書の刻印は S1 である
    And 一括の書き込みの 3 つの命令のうち 2 つ目を当てると例外が起きる
    When AI エージェントは applyCommands を expectedStamp S1 で呼ぶ
    Then GRS は理由の区分 internalFault の拒否を値で返す
    And 文書の刻印は S1 のままである
    And 「元に戻す」の履歴の段の数は呼ぶ前と同じである

  @NFR-017 @AG-12
  Scenario: 取次の締め切りを過ぎた後に同じ刻印で送り直しても、命令は 2 度当たらない（IMPS-2114）
    Given 文書の刻印は S1 である
    And ページは applyCommands に S-654 より長く答えず、締め切りの後に書き込みを確定する
    When AI エージェントは applyCommands を expectedStamp S1 で呼ぶ
    Then 取次は理由の区分 relayTimedOut の拒否を値で返す
    And 取次は、締め切りの後に届いたページの答えを捨てる
    When AI エージェントは同じ命令を expectedStamp S1 でもう一度呼ぶ
    Then GRS は理由の区分 staleStamp の拒否を値で返す
    And 文書は命令を 1 度だけ当てた形である
    # 締め切りの後にページで確定した書き込みは NFR-017 の「失敗」に数えない（IMPS-2114）。命令は刻印を進める AM-7 の書き込みである

  @NFR-017 @FR-087
  Scenario: ファイルを読む途中で失敗しても、画面の文書と未保存の印と上書きする先が変わらない（IMPS-2115）
    Given 作成者は「plan.json」を開き、タスクを 1 つ動かしている
    And 閲覧環境は「next.json」の中身を読む途中で失敗する
    When 作成者は「next.json」を開く
    Then 画面の文書は、開く前の文書と同じである
    And 未保存の印は出たままである
    And 上書きする先は「plan.json」のままである
    And GRS は、読む操作が途中で失敗したことを RS-75 で告げる
```

## 8. 裁定（✅ BGQA105・BGQA108、問い 0）

| # | 問い | 裁定 | 当てた所 |
| --- | --- | --- | --- |
| ✅1 | W1 で `.bak` を元の名へ戻すことまで失敗したとき（2 つの名替えがどちらも OS に断られたとき）、取次の断り `saveFolderUnavailable` の文に、前の中身の置き場を書き足すか | **a**（2026-12-26、BGQA105 の問 1。オーナーの書き込みはほかに無い）—— 元の名へ戻すことにも失敗したときだけ、断りの文の後ろに 3 文を足す。拒否の値の形（理由の区分と欄）は変えない | `NFR-017` の例外、`IMPS-2112` の 1・2 文目と 5・6 文目、`_assets/design-mcp-relay.md` の 5 節の「保存」、本節の 8.1、6 節の W1、7 節の 3 つ目の場面 |
| ✅2 | 一括の書き込みが `GRS` の中の故障（命令を当てる途中の例外）で止まったとき、AI に何という理由で断るか | **a の `internalFault`** と、AI 向けの説明の文（2026-12-27 JST、BGQA108 の問 1。オーナーの書き込みは「提案通りでOK。」） —— 拒否を値で返し、`malformedRequest` を使わない。拒否の値の形は変えない | `IMPS-2113` の 3 文目、`_source/agent-api-members.json` の `AV-4`（`internalFault`）、`_source/glossary.json` の `reasonInternalFault`、7 節の 4 つ目の場面、本節の 8.2 |

### 8.1 足す 3 文（裁定の文。原稿に置くのは W1）

W1 が、原稿 `docs/spec/_source/agent-api-members.json` の `relayRefusalTexts` に `backupNotRestored` を足し、次の 3 つの文字列を 1 文ずつ並べる（1 つの文字列を 1 文として空白で繋ぐ、原稿の `lead` の決まり）。`{fileName}` は書こうとしたファイルの名だけ（フォルダを含まない名、例 `sub/plan.json` なら `plan.json`）、`{backupFilePath}` は `<名>.bak` の絶対の場所であり、取次が断る時の値で埋める（Reviewer の M1）。取次は、今の断りの文が `.` で終わらなければ `.` を足し、空白 1 つを置いてから 3 文を続ける —— 今の文は OS の誤りの文で終わり、終わりに `.` を持たない（Reviewer の M2）。

```text
GRS Relay could not put the earlier content back under the name {fileName}.
The earlier content is in {backupFilePath}.
Tell the person to rename {backupFilePath} to {fileName} to get the earlier file back.
```

例（訳はオーナーが読むためのもので、画面にも AI にも出ない）: GRS Relay could not put the earlier content back under the name plan.json. The earlier content is in ~/GRS-saves/plan.json.bak. Tell the person to rename ~/GRS-saves/plan.json.bak to plan.json to get the earlier file back. —— GRS Relay は、前の中身を plan.json という名に戻せませんでした。前の中身は ~/GRS-saves/plan.json.bak にあります。名を plan.json に替えれば前のファイルに戻ることを、人に伝えてください。

⭐ 例の場所は `~/GRS-saves/` で、BGQA105 の例は Windows の場所である。検査 41 が仕様と CR にドライブ文字の絶対の場所を書かせないので、例の場所だけを替えた。3 文の文字列は BGQA105 の a と一字一句同じである（Reviewer の L3）。

⚠️ 原稿の鍵 `backupNotRestored` は AI に見えない内部の名である（AI が読むのは文だけ）。原稿の形のスキーマ `docs/development-rules/manuscript-schemas/agent-api-members.schema.json` は `relayRefusalTexts` の鍵を閉じて数える（`required` と `additionalProperties: false`）ので、W1 は原稿・スキーマ・生成器（`tools/generate_mcp_tool_descriptions.py`）・読む側（`mcp-tool-translator.ts` と `mcp-relay-server.ts`）を 1 つの波で着地させる（規則 02 の 3.5）。本 PR は原稿に触らない —— 読む側の無い行を先に置くと、生成物と試験の数がずれる。

### 8.2 `internalFault` を当てる直し（Implementer へ、W4）

今のコードは、`agent-api-members.ts` の `writeThroughTheOnePath` の `catch` で `malformedRequest` を返す（違い 5）。`applyCommands` は計画の前に `malformedWriteRequestWhat` で形を確かめ終え（DFC-2856）、`showOnlyTasks`・`focusTask`・`applyFixProposals` は `GRS` が組んだ命令を渡すので、計画の途中の例外は `GRS` の中の故障である。

- 触るファイル: `src/adapter/agent-api-endpoint/agent-api-members.ts`（`catch` の理由を `internalFault` にし、文を「依頼の形の誤り」と言わない文にする）、`tests/contract/cr-922-*.test.ts`。原稿（`_source/agent-api-members.json`・`_source/glossary.json`）と生成物は本 PR が当てた。
- 望む答え: ① `isAccepted` が `false`、② `reason` が `'internalFault'`、③ 拒否の欄が今の拒否と同じ形（`refusedBy`・`member`・`reason`・`message`・刻印）、④ 文書・刻印・「元に戻す」の履歴が呼ぶ前と同じ。試験は、計画の途中で例外を起こす偽の結線で確かめる。

## 9. 開いている PR とのぶつかり

- PR 195（CR-919）は `design-mcp-relay.md` の 81 行目（3.1 の入力の型の文）だけを替える。本 PR は 202〜206 行目（5 節の「保存」に 5 行）と 240・242 行目（5 節の「締め切り」）を替える。同じ行は無い。
- PR 195 は `spec-ch4-17.md` と `settings.json` に触らない。PR 191〜205 のどれも `spec-ch4-17.md` の 4.2 の末尾と `settings.json` の `S-583` の周りに触らない（13 節の命令）。
- ⚠️ 生成物 `docs/development-records/test-inventory.md` は、PR 200 と PR 195 の間で既にぶつかる。取り込む側が `npm run gen:tests` で作り直す。

## 10. 検査（本 PR の頭）

PR の本文に貼る。

## 11. 台帳に写す文（Integrator へ）

- `docs/review/b14-whole-spec-review-2026-11-28.md` の `RVF-28`: 「仕様を `CR-922` で直した（`NFR-017`・表 T-753・`S-654`）。コードの直しは `CR-922` の 6 節の W1〜W4。」
- 申し送り: 検査 97 の `leaf-unbuilt`（4 > 3 held）と `below-unbuilt`（409 件）の本 PR の分は、`CR-922` の 6.1 節の波で消える。基準線は上げない（`JDG-4777`）。
- 申し送り: `spec-ch5-01.md` の 5.3 の結びの数（要求 176 件・`NFR` 17 件・名指す 155 件）は、ほかの PR が要求を足すと取り込みのときにずれる。取り込んだ後に `npx vitest run tests/contract/cr-435-every-requirement-names-a-unit.contract.test.ts` で数え直す。
- `rulings.md` に 1 行（番号は Integrator が振る）: 「BGQA105 の問 1 は a。GRS Relay の上書き保存で、`<名>.bak` を元の名へ戻すことにも失敗したときだけ、断りの文の後ろに 3 文（前の中身を元の名へ戻せなかったこと・前の中身の置き場・名を替えれば戻ると人に伝えること）を足す。断りの値の形は変えない（`CR-922` の 8 節、`IMPS-2112`）。」
- `defects.md` に 3 行（番号は Integrator が振る）:
  - 「取次の保存で、`.bak` へ移した後の名替えが失敗すると、元の名のファイルが無くなり、前の中身は `.bak` にだけ残る（`IMPS-2112`、`CR-922` の 違い 1）。直しは `CR-922` の W1。」
  - 「ページの保存で、書き込みの流れを開いた後の失敗を `RS-3` で告げ、表 T-065 の `IF-3` の `RS-76` で告げない（`IMPS-2111`、`CR-922` の 違い 2）。直しは `CR-922` の W2。」
  - 「ファイルを選んで中身を読む途中の失敗を `RS-3` で告げ、表 T-065 の `IF-3` の `RS-75` で告げない（`IMPS-2115`、`CR-922` の 違い 4）。直しは `CR-922` の W2。」

## 12. 本 CR の持ち物でない物

- 自動保存（表 T-004 の `LM-11` が持たないと決めている）。
- 取次の再接続・生死の値（15 秒・4 回・2 回・5 秒）と `watchChanges` の待ちの頭打ちを設定値の行へ移すこと（0 節の ③ の 3）。
- 原稿 `relayRefusalTexts` への 3 文の書き込み（8.1。読む側と同じ波 W1 で着地させる）。

### 12.1 残る事（β では直さない）

| 起きる条件 | 残る中身 | 伝わり方 | 直すなら |
| --- | --- | --- | --- |
| 取次が上書きの途中で止まる —— 前の中身を `<名>.bak` へ移す名替えの後から、新しい中身を元の名へ替える前まで（強制終了、AI のアプリが標準入力を閉じたとき。PR 210 の確かめが両方で確かめた） | 元の名のファイルは無い。前の中身は `<名>.bak`、新しい中身は同じフォルダの `.<名>.<乱数>.tmp` に残る。中身は失われない | 誰にも伝わらない。次の保存は新しくファイルを作る扱いになり、`<名>.bak` に触らず、`backupFilePath` を `null` で答える | `<名>.bak` を名替えでなく写し（またはハードリンク）で作れば、元の名のファイルが無い時間が消える |
| 取次が 2 つ動いて同じフォルダの同じ名に書く | 1 つずつ行う決まり（`IMPS-2112`）は取次の中だけを守る。重なった保存の一方の中身を失うことがある | 両方の取次が「保存できた」と答えうる | 取次の間でフォルダに錠を置く |

前からの動きであり、`NFR-017`・`IMPS-2112` の「失敗」に含めない（③ の 11）。設計 5 節の「保存」の ⚠️ にも書いた。

⚠️ 取次が順番を待たせるのはファイルの操作だけであり、OS の中でファイルの操作が終わらなければ、取次は後の保存も始めずに待ち続ける。（PR 210 の確かめ。設計 5 節の「保存」の ⚠️ にも書いた）

## 13. 測った命令

```bash
# CR の番号（2026-12-26）
ls change-request | tail -3
gh api -X GET search/issues -f q='repo:GoodRelax/gr-scheduler CR-922 is:pull-request'
# 開いている PR の頭を取る
for p in 191 192 193 194 195 196 197 198 199 200 201 202 203 204 205; do git fetch -q origin pull/$p/head:pr$p; done
# 4 種の ID がどの木にも無いこと
for b in origin/develop pr191 ... pr205; do
  git grep -hoE 'NFR-01[7-9]' $b -- docs/spec change-request
  git grep -hoE '"S-6(5[4-9]|6[0-9])"' $b -- docs/spec/_source/settings.json
  git grep -hoE 'T-7(49|5[0-9])' $b -- docs change-request tests src
  git grep -hoE 'IMPS-[0-9]+' $b -- docs/spec change-request | grep -oE '[0-9]+' | sort -n | tail -1
done
# PR 195 が design-mcp-relay.md で替える行
git diff -U0 $(git merge-base pr200 pr195) pr195 -- docs/spec/_assets/design-mcp-relay.md | grep '^@@'
# 影響
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/induced.py AG-12 AG-3 AG-2 IMPS-1050 IF-3 FR-100 FR-150 FR-064 FR-096 GL-012 GL-010 WS-6 RS-75 RS-76 T-206
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py AG-12
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py T-206
# 検査
npm run gen && npm run gen:relations && npm run gen:tests && npm run gen:check
bash .claude/skills/spec-graph-check/check.sh
npx vitest run
```

## 14. Reviewer の所見と直し（2026-12-26）

| 所見 | 直し |
| --- | --- |
| H1 `NFR-017` と `IMPS-2114` のぶつかり | `NFR-017` の取次の場合を「呼び出しが失敗して書き込みがページで確定しなかった場合」に絞り、締め切りの後に確定した書き込みを「失敗」に数えないと RATIONALE に書いた（③ の 8、4 節、7 節の 5 つ目の場面の注） |
| H2 BGQA105 の場面で `NFR-017` と `IMPS-2112` が破れる | `NFR-017` の STATEMENT と `IMPS-2112` の 1 文目に例外（`<名>.bak` を元の名へ戻すことを OS が断った場合）を書き、例外の場合に前の中身を `<名>.bak` に残すと 2 文目に書いた（③ の 9、4 節） |
| H3 `GRS` が読む途中の失敗を `RS-3` で告げる | 5 節に 違い 4 を足し、W2 を読む道へ広げ、`IMPS-2115` の知らせの試験を W4 から W2 へ移した。`IMPS-2115` は、中身を読み始めた後の失敗を `RS-75` で告げると言い切る（1 節の #6、11 節の `defects.md` の 3 行目） |
| H4 検査 97 の赤 | 検査と基準線に触らず、6.1 節にどの波で消えるかの表を置き、PR の本文と 11 節の申し送りにも書いた |
| M1 `{fileName}` の値 | ファイルの名だけ（フォルダを含まない名）と、設計 5 節・8.1・W1 に書いた |
| M2 今の文と 3 文のつなぎ | `.` が無ければ足し、空白 1 つを置いて続けると、設計 5 節・8.1・W1 に書いた |
| M3 刻印を進めない命令 | `IMPS-2114` を刻印を申告し刻印を進める書き込みに絞り、刻印を進めない書き込みは同じ値を当て直すと ⚠️ に書いた。1 節の #5 から `importDocument` を外した |
| M4 BGQA105 の場面が無い | 7 節に 3 つ目の場面を足した（3 文が埋まって出る・拒否の値の欄が変わらない・前の中身が `.bak` にある・`{fileName}` がフォルダを含まない） |
| M5 W1 の触るファイル | `docs/spec/_source/published-entries.json` を W1 の触るファイルに、`cr-799-the-build-version-the-stamped-page-and-the-texts-the-ai-reads` を確かめる物に足した |
| L1 `.bak` の前の世代 | W1 の試験を「`.bak` が残らない」に直し、上書きに失敗すると 1 つ前の世代の `.bak` を失うことを設計 5 節の ⚠️ に書いた |
| L2 W1 と W3 | 1 本の波にまとめた。W2・W4 は並べて行える（6 節） |
| L3 例の場所 | 8.1 に、検査 41 のために例の場所だけを替えたことと、3 文は BGQA105 と同じであることを書いた |
| N1（2 回目）無い道具の名 | 7 節の 2 つの場面の `exportGrsJson` を、`agent-api-members.json` の名 `exportJson` に直した |
| N2（2 回目）W4 の触るファイル | W4 の触るファイルに `src/use-case/apply-document-change/document-change-plan.ts`（`// Spec: IMPS-2113` の行だけ）を足し、6.1 節の `IMPS-2113` の行を同じファイルに絞った |
| W2 の作り手の問い（閲覧環境が読む許しを断ったとき） | `IMPS-2115` の 3 文目に、閲覧環境が読む許しを断ったときも `RS-75` で告げると書き、`RS-1` を読む場面の行から外した。`RS-1` と `RS-3` の行はどちらも書く場面の言葉であり、`RS-75` の行は「既に行を持つ理由に当たらない失敗の落ち先」なので、食い違わない。W2 にも足した |
| PR 210 の確かめ M1 重なった保存 | `IMPS-2112` と設計 5 節に、取次は保存を 1 つずつ行うと書いた。W1 の中身にも足した（③ の 10） |
| PR 210 の確かめ L1 取次が止まった場合 | `NFR-017` の RATIONALE と `IMPS-2112` に「失敗」に含めないと書き、起きる条件と残る中身を 12.1 節と設計 5 節に書いた（③ の 11） |
| N3（2 回目）設計 5 節の手順の番号 | 「手順 2 の名替え」を「前の中身を `<名>.bak` へ移す名替え」に直した |
