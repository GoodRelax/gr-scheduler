# CR-922 —— 故障で操作を終えられなくても文書を失わない（非機能要求 `NFR-017`、`RVF-28`）

> 状態: ⭐ **仕様を当てた（コードは変えない）**。 —— 2026-12-26、Projects の Designer のスレッド「故障したときの扱いの要求を足す」（枝 `claude/project-thread-zaa79p`、PR 200 の頭 `7e426123` から）。
> 当てる方針: BGQA86 の問 4（期限の過ぎた SHOULD 13 件を β の前に直す）。指摘の原本は `docs/review/b14-whole-spec-review-2026-11-28.md` の `RVF-28`（R1 の「異常系・準正常系の網羅」と「完全性」、上流で MUST になった V6）。
> 新しい ID: 要求 `NFR-017`、表 T-751、行 `IMPS-2111`〜`IMPS-2115`、設定値 `S-654`。当てる直前（2026-12-26、木 `7e426123` と、開いている PR 191〜205 の頭）に 4 種の ID をどの木の `docs/`・`change-request/` も使っていないことを測った（13 節の命令）。PR 195 が表 T-749・T-750 を、PR 200 と PR 203 が `IMPS-2110` までを使う。番号は Integrator が確かめる。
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

出たこと（今のコードとの違い）: 3 つ。どれも 5 節に書き、6 節に直す波を置いた。

1. ⛔ **取次の保存は、名替えの 2 回目が失敗すると、元の名のファイルを残さない**（違い 1、不具合）。
2. ⚠️ ページの保存で、書き込みの流れを開いた後の失敗が `RS-76` ではなく `RS-3` で告げられる（違い 2、表 T-065 の `IF-3` との食い違い）。
3. ⚠️ 締め切りの値がコードの定数で、設定値の行を読まない（違い 3。本 CR で `S-654` を足したので、コードを生成した定数へ寄せる）。

出たこと（OKPN・OMPV、規則 07 の R2）: 足したデータの要素は設定値 `S-654` の 1 つである。`S-654` は 1 種類の値（取次がページへ送った呼び出しの締め切り、ミリ秒の整数）だけを取り、値は 1 つの意味（締め切り）だけを持つ —— `watchChanges` の待ちの頭打ち（40000 ms）とも生死の間（15000 ms）とも兼ねない。`S-654` は文書に保存しないので、`GRS JSON` の鍵にならない。

出たこと（外に出る名）: 画面の語・`GRS JSON`・スキーマの説明・`Agent API`・MCP の名を作らず、変えない。`relayTimedOut`・`saveFolderUnavailable`・`RS-75`・`RS-76` は既にある名と行である。取次の断りの文に 3 文を足すことは、オーナーが BGQA105 の問 1 で a と決めた（8 節）。断りの値の形は変えない。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **新しい要求を 1 つ（`NFR-017`）にし、故障の起きる所ごとの行を実装仕様の表 T-751 に置いた。** 4.2 のほかの要求（`NFR-004`〜`NFR-009`）と同じ形である。新しい行 ID の接頭辞を作らず、`IMPS` を使った。
2. ⭐ **既に扱いを持つ故障は書き直さず、`NFR-017` の RATIONALE に扱いを持つ行を挙げただけにした**（規則 02 の「1 つの持ち主、ほかは指す」）。足したのは、どの要求も持たなかった 5 つの所だけである（1 節の表の「足した」）。
3. ⭐ **締め切りの値を設計の資産から `_assets/tbl-settings.md` の 表 T-206 へ移した**（`S-654`、45000 ms）。値は変えない。設計の資産の 5 節は `S-654` を指す。値が見込みで測っていないことは `S-654` の注へ移した。`watchChanges` の待ちの頭打ち（40000 ms）・再接続の 15 秒・生死の 15 秒と 2 回と 5 秒は設計の資産に残した —— `RVF-28` が求めたのは締め切りであり、ほかの値を移すと設定値の行とコードの波が 6 つ増える。
4. ⭐ **取次の名替えの 2 回目が失敗したときの手当てを「`.bak` を元の名へ戻してから断る」にした**（`IMPS-2112`）。もう 1 つの択（先に新しい中身を別の名で残して名を告げる）は、取次が断りの文に新しい場所を書くので、外に出る文の裁定が要る。
5. ⭐ **Gherkin の場面は本 CR の 7 節に置き、`08-10-test.md` へはまだ当てていない。** `08-10-test.md` は本スレッドの触ってよいファイルの外である。場面の番号は当てる回に振る —— 番号を草案で取ると、当てる日までに別の枝が同じ番号を使いうる（規則 02 の 2.5）。
6. ⭐ **ページの保存の「元のファイルを残す」は、閲覧環境の約束（File System Access の書き込みの流れは閉じたときに初めて中身を置き換える）に頼る形で書いた**（`IMPS-2111`）。`GRS` が自分で一時ファイルを作る道は、ページからは無い。
7. ⭐ **`NFR-017` の起点のユニットを 表 T-075 の `UF-51`（ページのファイルの置き場）の 1 つにし、型を `OW-4`（横断）とした。** 試験 `cr-435` は 1 つの要求を 1 つのユニットにだけ名指させる。`NFR-017` は取次（`UF-187`）と一括の書き込みの組み立て（`UF-9`）にも及ぶが、最も重い保存の途中の失敗（`IMPS-2111`）を起点にした。

---

## 1. 故障の一覧 —— 既にある行と、足した行

| # | 故障 | 今のコードの動き（読んだ所） | 仕様の行 | 本 CR |
| --- | --- | --- | --- | --- |
| 1 | **保存の途中の失敗（ページ）** —— 書き込みの流れを開いた後に書けない・閉じられない（容量が足りないときを含む） | 流れを閉じる前に失敗すると `abort` で捨てる。元のファイルは置き換わらない。`documentFileSaved` を送らないので、未保存の印と上書きする先は動かない（`file-system-access-file-store.ts` の `writeBytesToFile`、`document-file-flow.ts` の `writeGrsJson`） | 画面の側は `FR-096` の `IMPS-1050`。**元のファイルの側は無かった** | **足した `IMPS-2111`**。知らせは 違い 2 |
| 2 | **保存の途中の失敗（取次の ⑨）** | 一時ファイルに書いてから名を替える。**2 回目の名替えが失敗すると、元の中身は `<名>.bak` にだけ残り、元の名のファイルが無くなる**（`mcp-relay-server.ts` の `writeSaveTarget`、611〜620 行） | `_assets/design-mcp-relay.md` の 5 節（「途中で止まっても前の中身が残る」）。要求の行は無かった | **足した `IMPS-2112`**。直しは 違い 1 |
| 3 | **`Agent API` の一括の書き込みが途中で止まった** —— 命令が拒否された | 全部の命令を検証してから 1 か所で差し替える。1 つでも拒否されれば何も差し替えない（`document-change-plan.ts` の `planDocumentChange`） | 表 T-035 の `AG-3`、表 T-067 の `WS-3`・`WS-6` | 指すだけ |
| 4 | 同 —— 命令を当てている途中で例外で止まった | 組み立ては純な関数で、差し替えは後の 1 か所なので、文書は変わらない。ページは JSON-RPC の誤りを返し、取次は MCP の誤りにする（`relayed-call.ts` の `answerRelayedCall`） | **無かった**（`AG-3` は拒否だけを言う） | **足した `IMPS-2113`**（今のコードが守る） |
| 5 | **取次の締め切りを過ぎた** | 45000 ms（`DEFAULT_CALL_DEADLINE_MS`）で `relayTimedOut` を返す。後から来た答えは捨てる。送り直しは `expectedStamp` が要るので、先の書き込みが確定していれば `staleStamp` で断られる | 表 T-035 の `AG-12` の ⑥（短い締め切りで断る）、`_assets/design-mcp-relay.md` の 5 節（45 秒）。値の行と要求の行は無かった | **足した `IMPS-2114` と `S-654`**。コードの直しは 違い 3 |
| 6 | 読み込みの途中の失敗（開く・開き直す・重ねる） | 読めなければ `RS-1`〜`RS-4`、思いがけない失敗は `RS-75`。読めた後にだけ文書を置き換える（`document-file-flow.ts` の `openDocumentIntoHold`） | `UC-018` の RJ1（形式の検証の失敗）、表 T-065 の `IF-3`（`RS-75`）。**読む途中の失敗で画面の文書を保つ行は無かった** | **足した `IMPS-2115`**（今のコードが守る） |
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
| `docs/spec/spec-ch4-17.md` | 4.2 の末尾（`NFR-009` の後）に `NFR-017`（STATEMENT・ORIGIN・RATIONALE・親 `GL-012`・`GL-010`）と 表 T-751（`IMPS-2111`〜`IMPS-2115`） |
| `docs/spec/_source/settings.json` | 表 T-206 の `S-583` の後に `S-654`（取次の呼び出しの締め切り、45000 ms） |
| `docs/spec/_assets/design-mcp-relay.md` | 5 節の「保存」に 1 文（`.bak` を元の名へ戻してから断る）。「締め切り」の値を `S-654` の指しに替え、見込みの注を `S-654` へ移した |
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

- `NFR-017`: もしファイルへの保存・ファイルの読み込み・`Agent API` の書き込み・取次の呼び出しが途中で失敗した場合、`GRS` は、失敗の前に画面に出ていた文書を画面に保ち、書こうとしたファイルを書く前の中身のまま同じ名で残すこと。
- `IMPS-2111`: もしページがファイルへ書く途中で失敗した場合、`GRS` は、書こうとしたファイルを書く前のバイト列のまま残すこと。
- `IMPS-2112`: もし取次がファイルを書く途中で失敗した場合、`GRS` は、取次で、書こうとした名のファイルを書く前の中身のまま同じ名で残すこと。
- `IMPS-2113`: もし一括の書き込みが命令を当てている途中で例外で止まった場合、`GRS` は、文書・刻印・「元に戻す」の履歴を書き込みの前のまま保つこと。
- `IMPS-2114`: もしページが取次の呼び出しに `S-654` のうちに答えない場合、`GRS` は、取次で、`relayTimedOut` の拒否を値で返すこと。
- `IMPS-2115`: もしファイルを読む操作が途中で失敗した場合、`GRS` は、画面の文書・未保存の編集・上書きする先を読む前のまま保つこと。

## 5. 今のコードとの違い（Implementer へ）

| ID | 違い | 重さ | 読んだ所 |
| --- | --- | --- | --- |
| 違い 1 | ⛔ 取次が上書きするとき、`rename(元 → 元.bak)` の後の `rename(一時 → 元)` が失敗すると、`catch` が一時ファイルを消して `saveFolderUnavailable` を返す。元の名のファイルは無くなり、前の中身は `.bak` にだけ残る。断りの文は `.bak` を言わない。Windows では、書いたばかりの一時ファイルをウイルス対策ソフトや同期のソフトが掴み、名替えが `EPERM`・`EBUSY` で失敗することがある。**中身は消えないが、`IMPS-2112` の「同じ名で残す」に背く** | 中（データは `.bak` から戻せる） | `src/framework/mcp-relay-server/mcp-relay-server.ts` の `writeSaveTarget`（611〜620 行） |
| 違い 2 | ⚠️ ページの保存で、書き込みの流れを開いた後の `write`・`close` の失敗を、ファイルの置き場が `unavailable` として返し、`NOTICE_REASON_OF_FILE_FAULT` が `RS-3`（この環境では行えなかった）で告げる。表 T-065 の `IF-3` は、書く道の思いがけない失敗を `RS-76`（途中で失敗した、書けていないかもしれない）で告げると定める。人は失敗を知るので文書は失わないが、理由を取り違える | 低 | `src/framework/file-system-access-file-store/file-system-access-file-store.ts` の `writeBytesToFile`（224〜231 行）、`src/framework/single-html-shell/outcome-notices-and-questions.ts` の `NOTICE_REASON_OF_FILE_FAULT` |
| 違い 3 | ⚠️ 締め切りが定数 `DEFAULT_CALL_DEADLINE_MS = 45_000` で、`S-654` を読まない。値は同じである | 低 | `mcp-relay-server.ts` の 123 行 |

⭐ ページの保存の元のファイル（`IMPS-2111`）、一括の書き込みの例外（`IMPS-2113`）、読み込みの途中の失敗（`IMPS-2115`）は、今のコードが守る。足りないのは試験である（6 節の波 W4）。

## 6. 波（Implementer が並べて直せる形。時間は見込み）

| 波 | 中身 | 触るファイル | 見込み（実装 / 確かめ） |
| --- | --- | --- | --- |
| W1（違い 1） | 取次の保存で、2 回目の名替えが失敗したら `.bak` を元の名へ戻してから一時ファイルを消して断る。`.bak` を元の名へ戻すことも失敗したときは、断りの文の後ろに 8.1 の 3 文を足す（原稿 `relayRefusalTexts` の `backupNotRestored`・スキーマ・生成器・読む側を同じ波で）。新しくファイルを作る場合（`.bak` を作らない場合）は今のまま。試験は `node:fs/promises` の `rename` を 2 回目だけ失敗させ、元の名のファイルが前の中身を持つこと、`.bak` が残らないか前の世代のままであること、一時ファイルが残らないことを確かめ、2 つの名替えをどちらも失敗させたときに 3 文が埋まって出ることと、拒否の値の欄が今と同じであることを確かめる | `src/framework/mcp-relay-server/mcp-relay-server.ts`、`src/adapter/mcp-tool-translator/mcp-tool-translator.ts`、`docs/spec/_source/agent-api-members.json`、`docs/development-rules/manuscript-schemas/agent-api-members.schema.json`、`tools/generate_mcp_tool_descriptions.py` と生成物、`tests/contract/cr-922-*.contract.test.ts`（新） | 2 時間 / 0.5 時間 |
| W2（違い 2） | 書き込みの流れを開いた後の失敗に、ファイルの置き場の新しい理由（内部の名。例 `writeBroke`）を与え、`RS-76` で告げる。流れを開けない失敗は今のまま（権限 → `RS-1`、ほか → `RS-3`）。試験は書き込みか閉じることが拒否する偽の取っ手で、元のバイト列が変わらないこと・`abort` を呼ぶこと・未保存の印が残ること・`RS-76` を告げることを確かめる | `src/adapter/file-gateway/file-store.ts`、`src/framework/file-system-access-file-store/file-system-access-file-store.ts`、`src/framework/single-html-shell/outcome-notices-and-questions.ts`、`tests/contract/if-3-file-store.test.ts` か新しい試験 | 2 時間 / 0.5 時間 |
| W3（違い 3） | `S-654` を生成器の群に足し、取次は生成した定数を読む（規則 02 の 3.5 —— 設定値の行は生成器の群に載るまで `src` に出ない）。試験は定数が `S-654` の既定と同じこと | `tools/generate_entity_types.py`、生成物、`mcp-relay-server.ts` | 1 時間 / 0.5 時間 |
| W4（試験だけ） | `IMPS-2113`（例外で止まった一括の書き込みで文書・刻印・履歴が変わらない）、`IMPS-2114`（締め切りの後の答えを捨てる・同じ刻印の送り直しを `staleStamp` で断る）、`IMPS-2115`（読む途中の失敗で文書・未保存の印・上書きする先が変わらない） | `tests/contract/cr-922-*.test.ts`（新） | 1.5 時間 / 0.5 時間 |
| W0（Designer） | 7 節の場面を `08-10-test.md` に当て、`SCN-` の番号を振る | `docs/spec/08-10-test.md`（`docs/development-records/test-records/manual-scenarios.md` は要らない —— どれも機械で走る） | 0.5 時間 / 0.5 時間 |

⚠️ W1・W3 はどちらも `mcp-relay-server.ts` に触る。同じ Implementer が続けて行うか、W3 を W1 の後にする。W2・W4 はほかの波とファイルを分け合わない。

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
    When AI エージェントは exportGrsJson を fileName「plan.json」と canOverwrite true で呼ぶ
    Then 取次は理由の区分 saveFolderUnavailable の拒否を値で返す
    And 「plan.json」の中身は、呼ぶ前のバイト列と同じである
    And 保存先のフォルダに一時ファイルが残らない

  @NFR-017 @AG-3
  Scenario: 一括の書き込みが命令を当てている途中で例外で止まっても、文書は変わらない（IMPS-2113）
    Given 文書の刻印は S1 である
    And 一括の書き込みの 3 つの命令のうち 2 つ目を当てると例外が起きる
    When AI エージェントは applyCommands を expectedStamp S1 で呼ぶ
    Then 取次は MCP の誤りを返す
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

## 8. 裁定（✅ BGQA105、問い 0）

| # | 問い | 裁定 | 当てた所 |
| --- | --- | --- | --- |
| ✅1 | W1 で `.bak` を元の名へ戻すことまで失敗したとき（2 つの名替えがどちらも OS に断られたとき）、取次の断り `saveFolderUnavailable` の文に、前の中身の置き場を書き足すか | **a**（2026-12-26、BGQA105 の問 1。オーナーの書き込みはほかに無い）—— 元の名へ戻すことにも失敗したときだけ、断りの文の後ろに 3 文を足す。拒否の値の形（理由の区分と欄）は変えない | `IMPS-2112` の 3・4 文目、`_assets/design-mcp-relay.md` の 5 節の「保存」、本節の 8.1、6 節の W1 |

### 8.1 足す 3 文（裁定の文。原稿に置くのは W1）

W1 が、原稿 `docs/spec/_source/agent-api-members.json` の `relayRefusalTexts` に `backupNotRestored` を足し、次の 3 つの文字列を 1 文ずつ並べる（1 つの文字列を 1 文として空白で繋ぐ、原稿の `lead` の決まり）。`{fileName}` は書こうとした名、`{backupFilePath}` は `<名>.bak` の絶対の場所であり、取次が断る時の値で埋める。

```text
GRS Relay could not put the earlier content back under the name {fileName}.
The earlier content is in {backupFilePath}.
Tell the person to rename {backupFilePath} to {fileName} to get the earlier file back.
```

例（訳はオーナーが読むためのもので、画面にも AI にも出ない）: GRS Relay could not put the earlier content back under the name plan.json. The earlier content is in ~/GRS-saves/plan.json.bak. Tell the person to rename ~/GRS-saves/plan.json.bak to plan.json to get the earlier file back. —— GRS Relay は、前の中身を plan.json という名に戻せませんでした。前の中身は ~/GRS-saves/plan.json.bak にあります。名を plan.json に替えれば前のファイルに戻ることを、人に伝えてください。

⚠️ 原稿の鍵 `backupNotRestored` は AI に見えない内部の名である（AI が読むのは文だけ）。原稿の形のスキーマ `docs/development-rules/manuscript-schemas/agent-api-members.schema.json` は `relayRefusalTexts` の鍵を閉じて数える（`required` と `additionalProperties: false`）ので、W1 は原稿・スキーマ・生成器（`tools/generate_mcp_tool_descriptions.py`）・読む側（`mcp-tool-translator.ts` と `mcp-relay-server.ts`）を 1 つの波で着地させる（規則 02 の 3.5）。本 PR は原稿に触らない —— 読む側の無い行を先に置くと、生成物と試験の数がずれる。

## 9. 開いている PR とのぶつかり

- PR 195（CR-919）は `design-mcp-relay.md` の 81 行目（3.1 の入力の型の文）だけを替える。本 PR は 202 行目（5 節の「保存」に 1 文）と 236・238 行目（5 節の「締め切り」）を替える。同じ行は無い。
- PR 195 は `spec-ch4-17.md` と `settings.json` に触らない。PR 191〜205 のどれも `spec-ch4-17.md` の 4.2 の末尾と `settings.json` の `S-583` の周りに触らない（13 節の命令）。
- ⚠️ 生成物 `docs/development-records/test-inventory.md` は、PR 200 と PR 195 の間で既にぶつかる。取り込む側が `npm run gen:tests` で作り直す。

## 10. 検査（本 PR の頭）

PR の本文に貼る。

## 11. 台帳に写す文（Integrator へ）

- `docs/review/b14-whole-spec-review-2026-11-28.md` の `RVF-28`: 「仕様を `CR-922` で直した（`NFR-017`・表 T-751・`S-654`）。コードの直しは `CR-922` の 6 節の W1〜W4。」
- 申し送り: `spec-ch5-01.md` の 5.3 の結びの数（要求 176 件・`NFR` 17 件・名指す 155 件）は、ほかの PR が要求を足すと取り込みのときにずれる。取り込んだ後に `npx vitest run tests/contract/cr-435-every-requirement-names-a-unit.contract.test.ts` で数え直す。
- `rulings.md` に 1 行（番号は Integrator が振る）: 「BGQA105 の問 1 は a。GRS Relay の上書き保存で、`<名>.bak` を元の名へ戻すことにも失敗したときだけ、断りの文の後ろに 3 文（前の中身を元の名へ戻せなかったこと・前の中身の置き場・名を替えれば戻ると人に伝えること）を足す。断りの値の形は変えない（`CR-922` の 8 節、`IMPS-2112`）。」
- `defects.md` に 2 行（番号は Integrator が振る）:
  - 「取次の保存で、`.bak` へ移した後の名替えが失敗すると、元の名のファイルが無くなり、前の中身は `.bak` にだけ残る（`IMPS-2112`、`CR-922` の 違い 1）。直しは `CR-922` の W1。」
  - 「ページの保存で、書き込みの流れを開いた後の失敗を `RS-3` で告げ、表 T-065 の `IF-3` の `RS-76` で告げない（`IMPS-2111`、`CR-922` の 違い 2）。直しは `CR-922` の W2。」

## 12. 本 CR の持ち物でない物

- 自動保存（表 T-004 の `LM-11` が持たないと決めている）。
- 取次の再接続・生死の値（15 秒・4 回・2 回・5 秒）と `watchChanges` の待ちの頭打ちを設定値の行へ移すこと（0 節の ③ の 3）。
- 原稿 `relayRefusalTexts` への 3 文の書き込み（8.1。読む側と同じ波 W1 で着地させる）。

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
