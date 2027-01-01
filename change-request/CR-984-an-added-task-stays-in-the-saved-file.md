# CR-984 —— 足したタスクが、保存したファイルから黙って消えないようにする

> 状態　仕様と場面だけを直した。コードと試験は別の PR で直す。オーナーへの問いが 1 つある（5 節）。
>
> 根拠　PR 370 の確かめの席が画面で再現した不具合（2027-01-01）。`highestIssuedUid` が実際の uid の最大より小さい GRS JSON を GRS は断らずに開き、足したタスクを保存したファイルに書かない。
>
> 土台　develop `39329e5fc`。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-013`（互換）—— AI か人が直した GRS JSON を開いて編集しても、行が消えず、保存したファイルを開き直せる。

### ② レビュー観点のどの条項を当て、何が出たか

- R1b（要求どうしの矛盾）—— `TC-2` は「一度発番した `uid` を使い回さない」と定めるが、`highestIssuedUid` が実際の最大より小さい文書の扱いを定めていなかった。
- R1b（要求どうしの矛盾）—— `BK-4` は、空の文書の `highestIssuedUid` を `0` と定める。空の文書は `uid` が 1 のカレンダーを持つので、`AT-20` の「発番済みの `uid` の最大値」と合わない。`BK-4` を直した。
- R2（誤りを黙って通さない）—— 書き出しの並べ替えは、同じ `uid` の行を 1 つだけ残して捨て、誰にも知らせない。
- NDD の OKPN と OMPV（R2）—— `highestIssuedUid` のキーの名・型・範囲・意味は変えない。変えるのは、開くときに値を定める条件だけである。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

- 決定 1 —— 開くときに `highestIssuedUid` を 4 つの配列の `uid` の最大まで上げる。断らない。キーの無い文書で決まっている扱い（`JDG-3803`）と同じにする。
- 決定 2 —— 値を上げたことを知らせない。画面に出る物は変わらず、作成者が直す物も無い。キーの無い文書でも知らせていない。
- 決定 3 —— 使用済みの `uid` を持つ行を足す操作を、`IV-1` の理由で断る。理由の名 `duplicateKey` と `RS-57` の文は、今ある物を使う。新しい外の名前と画面の言葉は足さない。
- 決定 4 —— 書き出しは行を省かない。主キーの同じ行が 2 つあれば 2 つとも書く。
- 決定 5 —— 空の文書の `highestIssuedUid` は、空の文書が持つカレンダーの `uid`（今は 1）とする。新しく始めた文書で最初に足すタスクの `uid` は 1 から 2 に変わる。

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

1,000 タスクの見本の `highestIssuedUid` を 1 にし、命令と書き出しの関数を直に呼んだ。「配列ごとに 1 から」は、担当と割り当ての `uid` を 1 から振り直した見本である。

| 足す操作 | 見本のまま | 配列ごとに 1 から振った見本 |
| --- | --- | --- |
| `createTask` | 足した 1 件が消える | 足した 1 件が消える |
| `pasteTasks`（担当の付いた 1 件） | 足した 1 件が消える | 足した 1 件が消え、**保存したファイルを開けない**（割り当ての `IV-1`） |
| `pasteTaskGroupSubtree`（15 件） | **15 件が消える。14 件は元からあったタスクである** | 同じ |
| `createResource` | 消えない | **保存したファイルを開けない**（担当の `IV-1`） |
| `createAssignment` | 測っていない | **保存したファイルを開けない**（割り当ての `IV-1`） |

- MSPDI の書き出しでも、タスクの数は同じだけ減った。
- 見本のまま `pasteTaskGroupSubtree` を測った回では、消えた数だけを数えた。元からあったタスクの数は、振り直した見本で数えた。

### 1.2 道ごとの結論

| 道 | 起きるか | 訳 |
| --- | --- | --- |
| 画面で描く・貼り付ける・タスクグループを貼り付ける | 起きる | 1.1 の表 |
| Agent API の命令 | 起きる | 画面と同じ `editDocument` を通る |
| GRS Relay | 起きる | GRS Relay は Agent API の呼び出しを渡すだけで、`uid` を採らない（コードを読んだ） |
| カレンダーを作る（`CM-39`） | 起きうる | 同じ採り方である。カレンダーが 1 つも無い文書は開けない（`IV-7`）ので、使用済みの `uid` には当たらない見込み（推測） |
| 合流 | 起きない | `import-document.ts:632` の `highWaterOf` が、両方の文書の全部の行を数える。合流の後は値も正しくなる（コードを読んだ） |
| MSPDI の置き換え | 起きない | `mspdi-codec.ts:583` の `highestUidRead` が、全部の行を数える（コードを読んだ） |

---

## 2. 直し方の比べ

| 案 | 良い所 | 悪い所 | 判定 |
| --- | --- | --- | --- |
| A 開くときに値を上げる | ファイルが開き、行が消えない。GRS JSON を読む道は `documentFromJson` の 1 つなので、1 か所で足りる | ファイルの値と画面の文書の値が違う | **採る** |
| B 値の小さいファイルを断る | 誤りが早く分かる | 中身の正しい日程が開けなくなる。`JDG-3803` は、キーの無いファイルで同じ案を退けた | 退ける |
| C 足すときに毎回、全部の行を数える | 開く道によらず効く | `uid` を採る 6 か所を全部直す。「元に戻す」で消えた `uid` の決まり（`TC-2`）と 2 本立てになる | 退ける |

守りは 3 段である。

| 段 | 所 | 働き |
| --- | --- | --- |
| 1 | `TC-2` の 4 文目と 5 文目 | 開くときに値を上げる。普段はこの段だけで足りる |
| 2 | `TC-2` の最後の文 | 1 段目が漏れても、使用済みの `uid` を持つ行を文書に入れない |
| 3 | `IMPS-2390` | 2 段目が漏れても、書き出しは行を捨てない。ファイルを開くときに `IV-1` の理由が出る |

2 段目の `RS-57` の次の一手「別の id を与えてください」は、作成者には行えない。1 段目がある限り作成者は読まないので、文を足さない。

---

## 3. 対応

| 所 | 変えたこと |
| --- | --- |
| `spec-ch4-01.md` の `TC-2` と RATIONALE | 1 段目と 2 段目 |
| `spec-ch4-13.md` の `IMPS-2390`（新しい行）と RATIONALE | 3 段目 |
| `spec-ch4-15.md` の `BK-4` | 決定 5 |
| `_source/erd.json` の `AT-20` の日本語の説明（`fig-erd-detail.md` は生成物） | `TC-2` に合わせる |
| `08-10-test.md` の `UC-018` | `SCN-810`〜`SCN-816` |

要求 0、表 0、図 0、表の行 1、場面 7。画面の言葉・設定値・コマンド・Agent API・GRS JSON のスキーマの変更は 0。

### 3.1 ほかの PR と重なる所

| PR | 同じファイル | 同じ行か |
| --- | --- | --- |
| 358 | `erd.json`・`fig-erd-detail.md`・`spec-ch4-13.md`・`spec-ch4-15.md`・`08-10-test.md`・`tbl-row-id-prefixes.md` | 手で書く文は違う行 |
| 362〜365 | `spec-ch4-01.md`・`08-10-test.md`・`tbl-row-id-prefixes.md`（364 は `spec-ch4-15.md` も） | 手で書く文は違う行 |
| 366 | `spec-ch4-13.md`・`08-10-test.md`・`tbl-row-id-prefixes.md` | `IMPS-2390` と `SCN-810`〜は使っていない |
| 368 | `08-10-test.md`・`tbl-row-id-prefixes.md` | 同上 |
| 369 | `erd.json`・`fig-erd-detail.md` | 違う行 |
| 367・370・371 | 無し | コードの 3 ファイル（4 節）も重ならない |

`tbl-row-id-prefixes.md` は数を持つ生成物なので、取り込むたびに `npm run gen` で刷り直す。

---

## 4. コードの席に渡すこと

1. `json-codec.ts` の `withCountedHighestIssuedUid` —— キーの値と 4 つの配列の最大の、大きい方を採る。
2. `edit-document.ts` の `withinUidCeiling` の隣 —— 命令が `highestIssuedUid` を進めたとき、新しい `uid` と同じ `uid` の行を、足す前の同じ配列が持つなら `IV-1` で断る。`document-change-plan.ts` は PR 367 と 370 が直しているので触らない。
3. `schedule-invariants.ts` の `rowsInTreeOrder` —— 置いた行を、主キーでなく行そのもので覚える。
4. `tools/generate_startup_template.py` —— 空の文書の値を 0 から 1 にし、`empty-document.json` を刷り直す。

1〜3 を別の作業場所で試しに当てた。1.1 の消える例と開けない例は全部無くなった。`tests/unit` と `tests/contract` は 89,556 件が緑、1 件が赤だった。赤は `cr-611-sk-25-fr-095-n-starts-an-empty-document` の `BK-4` の場面で、空の文書の値を 0 と期待している。決定 5 に合わせて 1 に直す。この回の後に、2 の断る理由の渡し方だけを直し、型の検査と、断る理由が `duplicateKey` になることを確かめた。e2e は走らせていない。

---

## 5. 残る問いと、直していない物

- ❓ 刊行するスキーマの `highestIssuedUid` の英語の説明。今の文は、キーの無いときだけを言う。推奨は「When the key is absent or lower than the highest uid of the four lists, GRS takes the highest uid of the four lists on opening.」への変更である。スキーマの説明は外に出る文なので、本書では変えていない。コードの直しは、答えを待たずに進められる。
- `highestIssuedUid` を上げるとき、`passthroughTasks` などの持ち越した行の `uid` は数えない（`JDG-3803` の 4 つの配列のまま）。MSPDI を読む道は、持ち越した行も数える。人か AI が `highestIssuedUid` を消すか小さくし、持ち越した行の `uid` が 4 つの配列の最大より大きいとき、MSPDI へ書き出した `UID` が重なるおそれがある（推測。試していない）。台帳に載せるかは統合役に任せる。
