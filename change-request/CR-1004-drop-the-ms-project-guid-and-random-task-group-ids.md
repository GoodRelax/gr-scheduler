# CR-1004 —— MS Project の GUID を捨て、MSPDI から作るタスクグループの id をランダムにする

> 土台は PR 406（CR-1003）の枝の `99e6b47be`。根拠は BGQA194 の答え（2027-01-02、「GRSはMSPDIのGUIDを捨てる」）と、JDG-3565（`id` は版 4 のランダムな UUID）。
> 枝 `claude/project-thread-bg6cf7` の下書きから、タスクグループの `id` の分を取り込んだ。`GUID` を残す前提の分（複製と合流で重なりを除く決まり）は、`GUID` を捨てるので取り込まない。
> 答え待ちの物は、この CR に入れない: 文書の ID・合流の窓・合流の記録・足すタスクグループの並び・独自の欄の GUID（どれも BGQA195）。

## 0. 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`GL-004`（外部 WBS マスタとの往復）。渡したファイルから PC の識別番号が漏れず、別のプロジェクトのタスクグループが合流で混ざらない。

### ② レビュー観点のどの条項を当て、何が出たか

- OKPN（1 つの名前に 1 種類の値）。MSPDI から作るタスクグループの `id` だけが、ランダムでない値だった（JDG-3565 との食い違い）。
- OMPV（1 つの値に 1 つの意味）。`GUID` は「同じ物か」と「作った PC と時刻」の 2 つを運ぶ。見分ける役目は `uid` と名前だけが持つ。
- R1a（完全性）。合流の後に上下が逆になるハイライトボックスの決まりが無く、合流の全体が断られていた。`MG-25` で塞いだ。

### ③ 持ち主に問わずに決めたこと（覆してよい）

決定 1。`GUID` を、MSPDI を読むときだけでなく、`GRS JSON` を読むときと変換するときにも除く。前の版が保存した文書から、MAC アドレスが渡り続けるのを止めるためである。

決定 2。`GUID` を除いたことを告げない。`GUID` は画面に出ず、人がすることが無い。

決定 3。独自の欄の定義とアウトラインコードの GUID は、今は残す。互いに指し合い、アウトラインコードの `Guid` は xsd で必須なので、捨てると選択肢の一覧が欄から外れる。扱いは BGQA195 の問 5 で伺っている。**答えを当てるまでは、独自の欄を持つファイルに MAC アドレスが残る。**

決定 4。`MG-18` から、古い `GRS` が合流で足したタスクグループを `id` の一致で見つける文を消した。`id` がランダムになると、文は当たらない。失う物は、`MG-18` より前の `GRS` が保存した文書へ同じ MSPDI をもう 1 度合流させたときに、タスクグループが 1 度だけ増えることである。

決定 5。上下が逆になるハイライトボックスは、両端を入れ替えて足す（`MG-25`）。逆向きに引いたときの `IMPS-840` と同じ直し方である。

決定 6。`GUID` という名の要素のほかに、`ActiveDirectoryGUID`（担当）・`AssnOwnerGuid`（担当と割当）・`SecondaryGuid`（独自の欄の定義）も捨てる（2027-01-02）。裁定「GRSはMSPDIのGUIDを捨てる」を、名前が `guid` で終わる要素に当てた（決定 3 の要素は残す）。xsd は GUID 専用の型を持たず、どの要素も文字列か整数なので、名前で探した。初めは xsd（pj15）から作った子要素の一覧 `mspdi-child-order.json` だけを洗ったので、xsd に無い要素が漏れた（決定 8）。

| 要素 | 置き場所 | 扱い |
| --- | --- | --- |
| `GUID` | `Project`・`Task`・`Resource`・`Assignment`・`Calendar` の子 | 捨てる |
| `ActiveDirectoryGUID` | `Resource` の子 | 捨てる |
| `AssnOwnerGuid` | `Resource`・`Assignment` の子 | 捨てる |
| `SecondaryGuid` | `Project/ExtendedAttributes/ExtendedAttribute` の子 | 捨てる |
| `GUID` | `Project/BoardColumns/BoardColumn`・`Project/Sprints/Sprint` の子（xsd に無い） | 捨てる（決定 8） |
| 名前が `guid` で終わる、ほかのすべての要素 | 独自の欄とアウトラインコードの下を除く、すべての場所（xsd に無い要素の下を含む） | 捨てる（決定 8） |
| `Guid`・`Ltuid`・`DefaultGuid` | `Project/ExtendedAttributes/ExtendedAttribute` の子 | 残す（決定 3） |
| `Guid`・`FieldGUID` | `Project/OutlineCodes/OutlineCode` の子と、その `Values/Value` の子 | 残す（決定 3） |
| `ValueGUID` | `Task`・`Resource`・`Assignment` の `ExtendedAttribute` と、`Task`・`Resource` の `OutlineCode` の子 | 残す（決定 3） |

決定 7。MSPDI のファイルを `reopenFile` で読み直したとき、人が選んだ表示位置の上端を、代表のタスクの `uid` で新しい `id` のタスクグループに移す（`OP-23`）。`id` が読むたびに変わるので、移さないと、読み直すたびに表示位置が全体表示に戻る。

決定 8。除く GUID を、要素の一覧ではなく名前で決める（2027-01-02）。手元の実物 60 ファイルを `GRS` で書き出すと、MAC アドレス入りの GUID が 336 個残っていた（`Project/BoardColumns/BoardColumn/GUID` 224 個、`Project/Sprints/Sprint/GUID` 112 個。統合役が数えた）。どちらも xsd（pj15）に無い要素である。一覧に 2 行を足すだけでは、xsd に無い別の要素でまた漏れる。そこで `GRS` は、名前が `guid` で終わる要素をどの深さでも除き、原稿の `keptGuidParents` が指定する独自の欄とアウトラインコードの下だけ残す。2 つの GUID の値は、60 ファイルのほかの要素の値にも属性にも 1 件も出なかった。タスクはボードの列とスプリントを `BoardColumnUID`・`SprintUID` で指すので、`GRS` は 2 つの UID と、ボードの列・スプリントの `UID` を残す。曜日・例外日・先行タスクの `grs.passthrough` も、同じ決まりで見る。

## 1. 触ってよいファイルと編集計画

触ってよいファイル: `docs/spec`、`docs/spec/_source`（`mspdi-read-omissions.json` と生成物の数）、`tools/grs-json-converter/spec/`、本書。`src/`・`tests/`・`dist/`・変換器のコード・台帳・検査の基準線は読むだけにする。

| 切れ目 | 直す所 | 実装が触る所の見込み |
| --- | --- | --- |
| A `GUID` を捨てる | `IMPS-2451`・`EX-62`・`NR-7`、原稿 `mspdi-read-omissions.json` の `keptGuidParents` と `SecondaryGuid` の行、`JCR-60`、`SCN-1032`・`SCN-1034` | 生成（`tools/generate_mspdi_read_omissions.py`）、MSPDI と `GRS JSON` の読み込み、MSPDI の書き出し、変換器 |
| B タスクグループの `id` | `IMPS-2450`・`MG-18`・`MG-22` の例、`SCN-1030`・`SCN-1031` | `mspdi-imported-task-groups.ts` と、`id` を渡す呼び手（純粋な関数は乱数を作れない） |
| C ハイライトボックスの端 | `MG-25`・`SCN-1033` | 合流のユースケース |

## 2. 確かめていない事

- `ActiveDirectoryGUID`・`AssnOwnerGuid`・`SecondaryGuid` に、MAC アドレスが入ることがあるか。
- ボードの列とスプリントの `GUID` を除いた XML を MS Project が開いたとき、ボードの列とスプリントが残るか。
- 独自の欄とアウトラインコードの下に、xsd に無い GUID があるか。あれば、決定 3 の答えを当てるまで残る。
- `GUID` を除いた XML を、本物の MS Project が開いて保存できるか。`GUID` の無い XML を MS Project が開いた例は手元にある（`b-bgqa194-msp-guid-survey.md`、タスク 3,601 個に MS Project が `GUID` を付けた）が、`GRS` が除いて書いた XML では試していない。
