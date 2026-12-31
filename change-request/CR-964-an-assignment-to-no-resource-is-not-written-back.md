# CR-964 —— 担当のいない割当（ResourceUID -65535）を、MSPDI を読む時に除き、書き戻さない

> 状態　仕様・コード・試験を同じ PR で直した。2027-01-01 07:26 に、統合の PC の MS Project で、書かない形（案 b）が進捗を保つことを確かめた。
>
> 根拠　不具合 `DFC-4187`。MS Project は、担当のいないタスクに `ResourceUID` が `-65535` の割当を書く。GRS は、割当の作業時間だけを落とし（`EX-52`）、古い完了率と日付のまま書き戻す（`EX-41`）。
>
> 土台　develop `4d4c4b6cb`（書き始めは `042baeea6`）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-004` —— 外部 WBS マスタとの往復。担当のいないタスクの進捗を GRS で変えたとき、MS Project に渡すファイルの中で、タスクと割当の値が食い違わない。

### ② レビュー観点のどの条項を当て、何が出たか

- R1b（要求どうしの矛盾）—— `EX-41` は通過の一覧の割当を書き戻すと定め、`EX-52` は作業時間を省くと定める。2 行を合わせると、作業時間の無い割当に古い完了率が残る。
- R1a（要求の完全さ）—— `EX-41` は、割当の指すタスクを消したとき、タスクに担当を付けたとき、タスクが親になったときを書いていなかった。GRS は、消したタスクを指す割当も書いていた。

- NDD の OKPN と OMPV（R2）—— GRS JSON の列は足さず、変えない。タスクの完了率と日付は、書き出すファイルでは `Task` の要素だけが持つ。直す前は、担当のいない割当も同じ値の古い写しを持っていた（OMPV）。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

- 決定 1 —— 作業時間を合わせて書く形（案 c）でなく、書かない形（案 b）にする。MS Project の試し 4・5（PR 314 の枝の `studies/89-msp-mspdi-progress-trial/README.md` の第 5 節）で、割当を消した形は、担当のいない進行中のタスクの完了率 50% を保った。同じ試し 5 で、予定より早く完了したタスクは、割当を消し、完了率を 60% のまま書いた形では「進行中 60%」になった。2027-01-01 07:26 に、MS Project で GRS の書き出しを開いて比べた。案 b は、見た 140 個の値が全部残った。直す前の形（案 a）は、完了率を 50% と書いた 2 件のタスク（「B 着手だけ」と「E 未着手」）が 0% になり、別の 2 件のタスク（「A 進行中」と「C 分割」）の終了日と期間が変わった。`EX-41` には、確かめたこの 2 つだけを書く。
  - 開いたファイルと、この PR のコードの書き出しが同じであることは、機械で比べた（第 5 節）。
- 決定 2 —— 書き戻さないのは `ResourceUID` が `-65535` の割当だけにする。文書に無い担当を指すほかの割当は、今までどおり書き戻す。
- 決定 3 —— 除く行は、原稿 `mspdi-read-omissions.json` の新しい鍵 `omittedRows` に 1 行で書く。読み込み・書き出し・変換ページ・GRS CLI の 4 つが同じ行を読むので、`-65535` の値はコードに現れない。
- 決定 4 —— 書き出しの除外（`EX-41`）も残す。GRS JSON のファイルは、`passthroughAssignments` に `-65535` の割当を持てるからである。
- 決定 5 —— 変換の注は、今ある文（「DATA LOSS: The converter dropped Assignment MSPDI passthrough values (N rows)」）の件数に数える。外に出る文を足さない。
- 決定 6 —— `highestIssuedUid` は、除いた割当の `UID` を数えない。GRS は除いた割当を書き戻さないので、同じ `UID` を使っても重ならない。

### オーナーが決めたこと（BGQA161、2027-01-01）

- 答え a —— 担当のいない割当を、読み込む時にも消す。`JDG-5094`（「MSPDIに書き戻さないのも、読み込むときに消そう。」）と同じ向きである。

### BGQA156 の表との関係

- BGQA156 の表「残す物と理由」は、担当の無い割り当てを「行をそのまま MSPDI に書き戻す」という理由で残すと書く。書き戻すのをやめたので理由が無くなり、BGQA161 の答え a が上書きする。
- GRS JSON の `passthroughAssignments` の説明（`erd.json` の `AT-194` と用語集）は、例に `-65535` の割当を挙げていた。例が偽になるので、BGQA161 の案の文に替えた。

### 残る限界

- 文書に無い担当を指す割当（`-65535` 以外）は、指すタスクを消した後も書き戻る。MS Project が書いた見本には無い形なので、直さない。

---

## 1. 対応

| 所 | 変えたこと |
| --- | --- |
| `spec-ch4-13.md` 表 T-764 の `EX-41` | `ResourceUID` が `-65535` の割当を書き戻さない文を足す。`IMPS-564` を指す句を消す（`IMPS-564` は進捗妥当性検査 `FR-131` の行で、書き出しの決まりではない） |
| `08-10-test.md` の `UC-023` | `SCN-701`〜`SCN-703` を足す。`SCN-682`（除外の前後で書き出しのバイト列が同じ）の前提に、`-65535` の割当を持たないファイルであることを足す |
| `_source/mspdi-read-omissions.json` と、そのスキーマと生成器 | 行ごと除く規則の鍵 `omittedRows` を足す |
| `spec-ch4-13.md` 表 T-635 の `IMPS-878` | `omittedRows` の行を、文書にも通過の一覧にも入れない文を足す。要約タスクを指す割当（`MR-4`）にも当てる |
| `spec-ch5-01.md` の `UF-325` | `read-omissions.ts` の役に、除く行の見分けを足す |
| `erd.json` の `AT-194`・`glossary.json` | `passthroughAssignments` の説明を、BGQA161 の案の文に替える |
| `08-10-test.md` の `UC-010`・`UC-018` | `SCN-704`（読み込み）・`SCN-705`（変換ページ）を足す |
| `src/adapter/document-codec/read-omissions.ts`・`mspdi-codec.ts` | `isOmittedRow` を足し、`rowsFromRoot` は当たる行を読まず、`writtenAssignments` は当たる行を書かない |
| `tools/grs-json-converter/` の `mspdi-omissions.mjs`・`alpha-to-beta.mjs`・仕様の `JCR-32`・`MAPPING.md`、変換ページ | 古い GRS JSON と α 版の文書から、当たる行を除く。残る行が無いとき、`passthroughAssignments` を書かない |
| `cr-949-w2-t-762…`・`alpha-to-beta.test.ts` | 持ち越しの置き場を確かめる入力の `ResourceUID` を `-65535` から `-1` に変える。確かめる事は残す |
| `tests/contract/cr-918-w4b-a-carried-element-follows-the-row-before-a-deleted-one.test.ts` | 持ち越しの割当 F の `ResourceUID` を `-65535` から `-1` に変える。割当の並び（`SCN-180`）の確かめは残す |
| `tests/contract/cr-961-mspdi-reading-drops-what-is-never-written-back.contract.test.ts` | 書き出しのバイト列を固定する 2 件（`SCN-682`）の入力で、持ち越しの割当の `ResourceUID` を `-1` に変える。固定する値は、CR-961 の前のコード（`79e18da11`）で書き出して測り直した。同じ手順で、元の入力から元の値が出ることも確かめた |

### 1.1 数の見込み

要求 0、表 0、図 0、表の行 0、場面 5。GRS JSON のスキーマの説明の変更は 1（`passthroughAssignments`）。画面の言葉・設定値・命令・`Agent API`・GRS JSON のキーの変更は 0。

### 1.2 新しい ID が空いていること（2027-01-01、develop `042baeea6` と、新しい順に 45 本の枝で測った）

- `CR-964`・`DFC-4187`・`SCN-701`〜`SCN-705` —— この PR の枝のほかに 0 件。develop の最大は `CR-963`・`DFC-4186`・`SCN-700`。

## 2. 影響（`impact.py`・`induced.py`、2027-01-01。直す前の仕様で測った）

- `impact.py EX-41`: 要求 1 件（`FR-057`）、参照 5 箇所。`SCN-672` は読み込み、`SCN-698` は `-65535` でない担当を指す割当の場面なので変えない。`PR-16` は担当のいるタスクの行なので変えない。
- `induced.py EX-41 FR-057 T-764`: 輪 0。
- `MR-4`・`DF-3` は変えない。`DF-3` は `IMPS-878` で残した物だけを置き、`IMPS-878` が `MR-4` の割当にも除外を当てる。
- 要約タスクを指す割当が `-65535` だけのとき、`EX-5` は、要約タスクの `Contact` を元の値のまま書く。直す前は `Contact` を空にしていた。

## 3. 名の対応（NDD）

外に出る名は足さない。画面の言葉は変えない。

## 4. 場面と試験

| 場面 | 試験 |
| --- | --- |
| `SCN-701`〜`SCN-704` と、タスクが親になった場合と、GRS JSON が割当を持つ場合 | `tests/contract/cr-964-an-assignment-to-no-resource-is-not-written-back.contract.test.ts` |
| `SCN-705` | `tests/unit/grs-json-converter/mspdi-omissions.test.ts`・`alpha-to-beta.test.ts` |

## 5. MS Project で開いたファイルとの一致（2027-01-01）

MS Project で開いた案 b の 2 本は、試しの直しで作った物である。そこで、同じ入力（試し 1 で MS Project が書いた `msp-trial-1.xml`）をこの PR のコードで読んで書き、2 本と比べた。書き出した時刻（`LastSaved` 1 行）のほかは、1 字も違わない。

| 開いたファイル | sha256 の頭 | この PR のコードの書き出し |
| --- | --- | --- |
| `asread-b.xml`（読んでそのまま書いた物） | `b94a65b0b32e` | 同じ |
| `edited-b.xml`（進捗を変えて書いた物） | `b2229fb63135` | 同じ |
