# CR-984 —— 足したタスクが、保存したファイルから黙って消えないようにする

> 状態　仕様・場面・コード・試験を直した（4.1 節）。オーナーへの問いは残っていない（5 節）。
>
> 根拠　PR 370 の確かめの席が画面で再現した不具合（2027-01-01）。`highestIssuedUid` が実際の uid の最大より小さい GRS JSON を GRS は断らずに開き、足したタスクを保存したファイルに書かない。
>
> 土台　develop `39329e5fc`。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-012`（保存して開き直せる）—— AI か人が直した GRS JSON を開いて編集しても、行が消えず、保存したファイルを開き直せる。

### ② レビュー観点のどの条項を当て、何が出たか

- R1b（異常系の網羅）—— `TC-2` は「一度発番した `uid` を使い回さない」と定めるが、`highestIssuedUid` が実際の最大より小さいファイルの扱いを定めていなかった。1 回の操作が 2 件以上の `uid` を採って上限をまたぐ場合も、文では決まっていなかった（コードは断る）。
- R2（誤りを黙って通さない）—— 書き出しの並べ替えは、同じ `uid` の行を 1 つだけ残して捨て、誰にも知らせない。
- NDD の OKPN と OMPV（R2）—— `highestIssuedUid` のキーの名・型・範囲・意味は変えない。変えるのは、ファイルを読むときに値を定める条件だけである。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

- 決定 1 —— ファイルを読むときに `highestIssuedUid` をファイルの `uid` の最大まで上げる。小さいことを理由に断らない。キーの無いファイルで決まっている扱い（`JDG-3803`）と同じにする。
- 決定 2 —— 値を定め直したことを知らせない。画面に出る物は変わらず、作成者が直す物も無い。キーの無いファイルでも知らせていない。
- 決定 3 —— 最大を数える相手に、前回予定（`baselineTasks`）と、MSPDI へ書き戻す持ち越した行（`passthrough…`）を足す。`JDG-3803` は 4 つの配列だけを挙げた。4 つだけでは、1.3 節の 2 つの誤りが残る。
- 決定 4 —— 使用済みの `uid` を持つ行を足す操作を、`IV-1` の理由で断る。理由の名 `duplicateKey` と `RS-57` の文は、今ある物を使う。新しい外の名前と画面の言葉は足さない。
- 決定 5 —— 書き出しは行を省かない。主キーの同じ行が 2 つあれば 2 つとも書く。
- 決定 6 —— 新しく始めた空の文書は、`highestIssuedUid` が 0 のままで始まる。最初に足すタスクの `uid` は、今と同じ 1 である。

---

## 1. 原因

| 順 | 所（develop `39329e5fc`） | 起きること |
| --- | --- | --- |
| 1 | `src/adapter/document-codec/json-codec.ts:611` の `withCountedHighestIssuedUid` | キーがあれば、値が実際の最大より小さくても、値をそのまま使う |
| 2 | `src/entity/document-model/schedule/schedule.ts:291` の `nextIssuedUid` と、`task-paste.ts:26` の `newlyIssuedUidsOf` | 値に 1 を足した `uid` を、使用済みかを見ずに採る |
| 3 | `src/use-case/apply-document-change/document-change-plan.ts:425` の `WRITE_CHECKED_ROWS` | 書き込みの検査は `IV-10`・`IV-12`・`IV-14`・`IV-19` だけを見る。`IV-1` を見ない |
| 4 | `src/entity/document-model/schedule/schedule-invariants.ts:269` の `rowsInTreeOrder` | **タスクを落とす行。** 同じ `uid` の 2 つ目の行を飛ばす。274 行も `uid` で見るので、飛ばした行を拾わない |

4 の関数は、GRS JSON（`json-codec.ts:736`）と MSPDI（`mspdi-tasks.ts:502`）の両方の書き出しが使う。担当・割り当て・カレンダーの並べ替え（`sortedBy`）は行を落とさない。

### 1.1 動かして確かめた結果

1,000 タスクの見本の `highestIssuedUid` を 1 か 0 にし、命令と書き出しの関数を直に呼んだ。「配列ごとに 1 から」は、担当と割り当ての `uid` を 1 から振り直した見本である。

| 足す操作 | 見本のまま | 配列ごとに 1 から振った見本 |
| --- | --- | --- |
| `createTask` | 足した 1 件が消える | 足した 1 件が消える |
| `pasteTasks`（担当の付いた 1 件） | 足した 1 件が消える | 足した 1 件が消え、**保存したファイルを開けない**（割り当ての `IV-1`） |
| `pasteTaskGroupSubtree`（15 件） | 15 件が消える | **15 件が消える。14 件は元からあったタスクである** |
| `createResource` | 消えない | **保存したファイルを開けない**（担当の `IV-1`） |
| `createAssignment` | 測っていない | **保存したファイルを開けない**（割り当ての `IV-1`） |
| `replaceCalendarRules`（`CM-39`） | **保存したファイルを開けない**（カレンダーの `IV-1`）。`calendarUid` が無く、どのカレンダーの `isBaseCalendar` も偽のときに起きる | 測っていない |

MSPDI の書き出しでも、タスクの数は同じだけ減った。

### 1.2 道ごとの結論

| 道 | 起きるか | 訳 |
| --- | --- | --- |
| 画面で描く・貼り付ける・ドラッグでコピーする・タスクグループを貼り付ける・担当を足す・割り当てる・カレンダーを変える | 起きる | 1.1 の表。ドラッグのコピー（`CY-1`〜`CY-3`）は `pasteTasks` を使う |
| Agent API の命令と、命令を渡すだけの GRS Relay | 起きる | 画面と同じ `editDocument` を通る |
| GoodRelax Scheduler Command Line Interface（`FR-397`） | **起きる** | 動かした。`createTask` の答えは `isAccepted` が真、`createdUids` が `[2]` だったが、ファイルのタスクは 1,000 件のままだった。AI は足せたと信じる |
| 合流 | 起きない | `import-document.ts:632` の `highWaterOf` が、両方の文書の 4 つの配列を全部数える（コードを読んだ） |
| 重ね | 起きない | 今の文書に前回予定だけを足し、`uid` を採らない（コードを読んだ） |
| MSPDI の置き換え | 起きない | `mspdi-codec.ts:583` の `highestUidRead` が、持ち越した行も含めて数える（コードを読んだ） |

### 1.3 4 つの配列だけを数えると残る誤り

`highestIssuedUid` のキーを消した見本で動かした。今の版でも起きる。

| 誤り | 起こし方 |
| --- | --- |
| 新しいタスクに、消したタスクの前回予定が付く | 予定を前回予定に写し、`uid` が最大のタスクを消し、キーを消して開き、タスクを足す |
| 書き出した MSPDI に、同じ `UID` の `Task` が 2 つ入る | 持ち越した行の `UID` が 4 つの配列の最大より 1 大きいファイルのキーを消して開き、タスクを足す |

---

## 2. 直し方の比べ

| 案 | 良い所 | 悪い所 | 判定 |
| --- | --- | --- | --- |
| A ファイルを読むときに値を上げる | ファイルが開き、行が消えない。GRS JSON を読む道は `documentFromJson` の 1 つなので、1 か所で足りる | ファイルの値と画面の文書の値が違う | **採る** |
| B 値の小さいファイルを断る | 誤りが早く分かる | 中身の正しい日程が開けなくなる。`JDG-3803` は、キーの無いファイルで同じ案を退けた | 退ける |
| C 足すときに毎回、全部の行を数える | 開く道によらず効く | `uid` を採る所を全部直す。`TC-2` の採り方と 2 本立てになる | 退ける |

守りは 3 段である。

| 段 | 所 | 働き |
| --- | --- | --- |
| 1 | `IMPS-2391` | ファイルを読むときに値を上げる。普段はこの段だけで足りる |
| 2 | `IMPS-2392` | 1 段目が漏れても、使用済みの `uid` を持つ行を文書に入れない |
| 3 | `IMPS-2390`・`EX-61` | 2 段目が漏れても、書き出しは行を捨てない。ファイルを開くときに `IV-1` の理由が出る |

- 2 段目の `RS-57` の次の一手「別の id を与えてください」は、作成者には行えない。1 段目がある限り作成者は読まないので、文を足さない。
- 3 段目で保存を断る案は退けた。断ると、作成者は画面の編集をどこにも残せない。

### 2.1 新しい文書の最初の `uid`

空の文書は `uid` が 1 のカレンダーを持つので、本書の決まりをそのまま当てると、最初のタスクの `uid` は 1 から 2 に変わる。空の文書はファイルから読む文書ではないので、`IMPS-2391` の対象から外し、1 のままにした。タスクとカレンダーは別の配列なので、どちらも 1 でも `IV-1` は破らない。`BK-4` と `cr-611` の試験は変わらない。

---

## 3. 対応

| 所 | 変えたこと |
| --- | --- |
| `spec-ch4-01.md` の `TC-2` | キーの無いときの文を `IMPS-2391` へ移した。上限の条件を「足す操作の後の値が上限を超える場合」に直した（今のコードの動き） |
| `spec-ch4-01.md` の `IMPS-2391`・`IMPS-2392`（新しい行）と RATIONALE | 1 段目と 2 段目 |
| `spec-ch4-13.md` の `IMPS-2390`・`EX-61`（新しい行）と RATIONALE | 3 段目 |
| `_source/erd.json` の `AT-20` の日本語の説明（`fig-erd-detail.md` は生成物） | `IMPS-2391` を指す |
| `08-10-test.md` | `UC-018` の `SCN-810`・`SCN-819`、`UC-011` の `SCN-811`・`SCN-815`、`UC-012` の `SCN-813`・`SCN-814`・`SCN-817`、`UC-013` の `SCN-812`、`UC-014` の `SCN-816`、`UC-023` の `SCN-818` |

要求 0、表 0、図 0、表の行 4、場面 10。画面の言葉・設定値・コマンド・Agent API の変更は 0。GRS JSON のスキーマは、`highestIssuedUid` の説明の 1 文だけを変えた（5 節）。

### 3.1 ほかの PR と重なる所

| PR | 同じファイル | 同じ行か |
| --- | --- | --- |
| 358 | `erd.json`・`fig-erd-detail.md`・`spec-ch4-13.md`・`08-10-test.md`・`tbl-row-id-prefixes.md` | 手で書く文は違う行 |
| 362〜365 | `spec-ch4-01.md`・`08-10-test.md`・`tbl-row-id-prefixes.md` | 手で書く文は違う行 |
| 366 | `spec-ch4-13.md`・`08-10-test.md`・`tbl-row-id-prefixes.md` | 手で書く文は違う行 |
| 368 | `08-10-test.md`・`tbl-row-id-prefixes.md` | 手で書く文は違う行 |
| 369 | `erd.json`・`fig-erd-detail.md` | 違う行 |
| 363〜365 | コードの `action-carry-out.ts`（4 節の 4） | コードの席が取り込みの順を見る |
| 367・370・371 | 無し | —— |

生成物の `source-relations.json` は、358・363〜366・368 も変える。`tbl-row-id-prefixes.md` は数を持つ生成物なので、取り込むたびに `npm run gen` で刷り直す。

---

## 4. コードの席に渡すこと

1. `json-codec.ts` の `withCountedHighestIssuedUid` と `highestUidOf` —— `IMPS-2391` の 3 つの最大と、キーの値の、大きい方を採る。持ち越した行の `UID` は `mspdi-codec.ts` の `uidOfCarried` が読む。
2. `edit-document.ts` の `withinUidCeiling` の隣 —— 命令が `highestIssuedUid` を進めたとき、新しい `uid` と同じ `uid` の行を、足す前の同じ配列が持つなら `IV-1` で断る。`document-change-plan.ts` は PR 367 と 370 が直しているので触らない。
3. `schedule-invariants.ts` の `rowsInTreeOrder` —— 置いた行を、主キーでなく行そのもので覚える。
4. `action-carry-out.ts` の `startedDocumentOf` —— 空の文書の `highestIssuedUid` を 0 にする（`BK-4`）。同梱の空の文書も `documentFromJson` が読むので、1 の直しで 1 に上がる。

1〜4 を別の作業場所で試しに当てた。

- 1.1 と 1.3 の例のうち試した物は、全部無くなった（`createTask`・`pasteTasks`・`pasteTaskGroupSubtree`・`createResource`・`createAssignment`・`replaceCalendarRules` と、1.3 の 2 つ）。GoodRelax Scheduler Command Line Interface は、束ね直していないので試していない。
- 1 の最初の形（4 つの配列だけ）と 2・3 を当てた `tests/unit` と `tests/contract` は、89,556 件が緑、1 件が赤（`cr-611` の `BK-4`）だった。
- 1 を今の形にした後は、関わる試験 201 ファイルだけを走らせた。赤は同じ 1 件だった。4 を足した後、`cr-611` を含む 7 ファイルは 291 件とも緑だった。全部の試験は走らせ直していない。e2e は走らせていない。

### 4.1 コードの席がしたこと

| 段 | 所 | したこと |
| --- | --- | --- |
| 1 | `mspdi-codec.ts` の `highestUidRead` | GRS JSON と MSPDI の読み込みが、同じ関数でファイルの `uid` の最大を数える。前回予定を足した。`json-codec.ts` の `highestUidOf` は消した |
| 2 | `task-create.ts` の `reusedUidRefusalOf` | `highestIssuedUid` が進んだ命令だけで、行の増えた配列の、命令が採った `uid` だけを見る。`edit-document.ts` に置くと手書きの行が 1,000 行を超えるので、表 T-239 を実装する `task-create.ts` に置いた |
| 3 | `schedule-invariants.ts` の `rowsInTreeOrder` | 子の一覧を親の主キーごとに 1 回だけ開く。行は省かない |
| 4 | `action-carry-out.ts` の `startedDocumentOf` | 空の文書の `highestIssuedUid` を 0 にする |
| 試験 | `tests/contract/cr-984-an-added-task-stays-in-the-saved-file.contract.test.ts` と `tests/unit/cr-984-rows-in-tree-order.test.ts` | `SCN-810`〜`SCN-819` と、`IMPS-2391` の重ね |

---

## 5. 答えの出た問いと、直していない物

- ✅ 刊行するスキーマの `highestIssuedUid` の英語の説明（2027-01-01 の裁定、BGQA168 の問 3、答え a）。2 文目を「When the key is absent or lower than the highest uid in the file, GRS takes the highest uid in the file on opening.」に変えた。キーの名・型・値の範囲は変えていない。

台帳に載せるかを統合役に任せる物（どれも本書の前からある）:

| 所 | 食い違い |
| --- | --- |
| `TC-2` と `RD-1` | 「元に戻す」は `highestIssuedUid` も前の値に戻す。タスクを足し、元に戻し、別のタスクを足すと、2 つのタスクは同じ `uid` を持つ。1 つの文書の中では重ならないが、`TC-2` の「使い回さない」と合わない |
| `glossary.json` の `uid`・`highestIssuedUid`、`agent-api-members.json` の「New uids.」 | 「決して使い回さない」と例外なしに言う。ファイルの値を数え直したときは、前に消した行の `uid` を使うことがある（`JDG-3803` の前提） |
| `UC-001`・`UC-003` | `uid` の上限で断る道が、ユースケースの拒む道に無い |

### 5.1 1 回目のレビュー（Codex、25 件）の判定

| 判定 | 指摘 |
| --- | --- |
| 本書で直した（18 件） | F-3・F-4・F-5・F-7・F-8・F-10・F-11・F-14〜F-19・F-21〜F-25 |
| 台帳の文にした（3 件） | F-6・F-12・F-20 |
| 直さない（4 件） | F-1: 2 人が同時に書く危険は `IMPS-2245` が既に言い、本書は変えない。F-2 と F-13: 2 節の 2 つの注のとおり。F-9: 決定は ③ に並べた。止まる選択は無いので、`OPQ` に載せない |
