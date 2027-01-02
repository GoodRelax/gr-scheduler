BGQA97

# Agent API の名を、名の決まりの全部で 1 回で見直す

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

残 0（❓ で検索）

作成 2026-12-26（JST）。Agent API 2.0.0 の CR（縦ズームと決めた名）に入れます。

## まとめて答える欄

問 1 の表が全部推奨でよいときは、下に「全部推奨どおり」とだけ書いてください。

回答:

## 見た範囲と結果

名の決まりの優先 1〜21 と、NEIM・OKPN・OMPV を、AI に見える Agent API の名に 1 回で当てました。

| 数えた物 | 数 | 当たった数 |
|:---|---:|---:|
| 道具の名 | 30 | 0 |
| 引数の名（`WriteRequest`・`ImportSource` の欄を含む） | 32 | 1 |
| 命令の名 | 49 | 0 |
| 命令の欄の名（GRS JSON の列を写した 38 個は除く） | 61 | 0 |
| 答えの名（`AV-9` は除く） | 84 | 23 |
| 断りの理由の名 | 63 | 1 |
| 答えと引数の列挙の値（断りの理由を除く） | 59 | 10 |
| 表の列の鍵の値 | 36 | 36 |
| 計 | 414 | 71 |

- 除いた物は 2 つです。遅延診断の答え `AV-9` は、BGQA88・91 で名が決まりました。GRS JSON の列を写した命令の欄は、GRS JSON の名です（JDG-3807）。
- 当たった 71 個のうち、3 個は BGQA95 で外すことが決まっています（`retiredName`・`sentName`・`replacementName`）。51 個は前の裁定で直し方が決まっているので、下の「決まったこと」に書き、CR に入れます。新しい裁定が要るのは 17 個で、問 1 にまとめました。
- GRS JSON のキーと値には、どれも触れません。列の鍵の値は、GRS JSON がすでに持つ列の名をそのまま使います。

## 決まったこと（前の裁定のとおり CR に入れる。問いにしない）

| 今 | 直した後 | 裁定 |
|:---|:---|:---|
| 表の列の鍵の値 33 個（`SQ-1`・`DT-1`・`RQ-2`・`FM-3` ほか、仕様の行 ID のまま） | GRS JSON の列の名 23 個（`taskName`・`diagnosisStatus`・`resourceName` ほか）と、修正案と修正の記録の欄の名 10 個（`fixType`・`findingReason`・`fixedDateTime` ほか） | JDG-3285（答えの値に行 ID を出さない）、BGQA88 の問 1〜4 |
| 選択の答えの `kind` | `type` | 優先 11（判別子は `type`。kind は使わない） |
| 選択の答えの `ordinal` | `index` | JDG-3776（何番目かは 0 から数えて Index） |
| 選択の答えの `uid`・`id`・`childUid` | `taskUid`・`highlightBoxId` か `commentBoxId`・`childTaskUid` | 優先 8（参照は相手の名に Uid か Id を足す） |
| 検索の答えの `name`・`assigneeNames`・`plannedStart`・`plannedFinish`・`planActualState`・`rowPath`・`anchorDate` | `taskName`・`resourceNames`・`start`・`finish`・`progressStatus`・`taskGroupPath`・`leaderTargetDay` | GRS JSON の列の名と同じ物に同じ名（NEIM。GRS JSON の列の説明「同じ名は、どの表でも同じ中身」） |
| 検索の答えの状態の値 `suspendedResumeUnknown`・`suspendedResumePlanned` | `suspendedWithoutResumeDate`・`suspendedWithResumeDate`（命令 `setTaskProgressStatus` と同じ値） | 同じ物に同じ名（NEIM） |
| 検索の答えの `progressMarker` | `progressStatusMark` | JDG-3742（画面の語は Progress Status Mark）、JDG-4398（Marker は禁じた語） |
| `progressMarker` の値 `DG-1`・`DG-2`・`DG-3` | `unreliable`・`bottleneck`・`bottleneckPath` | JDG-4398、JDG-3285 |

当たるように見えて当たらない名: 検索の答えの真偽 `milestone` は、MSPDI の名を写した名なので、そのままです（JDG-4482）。`pageUrl`（JDG-4582）、`converterUrl`（JDG-4573）、`defs`（JDG-2827）、`pressedTarget`（JDG-3672）、命令の名の `Dependency`（JDG-3604）は、裁定で決まっています。列の見出しの `ja`・`en` は言語の符号で、初見の AI 6 体とも迷わず読みました。

## 列の鍵の値を変えると、どこに響くか

- 画面と保存の仕組みは、中で行 ID（`DT-1` ほか）を使います。保存するときだけ、行 ID を GRS JSON の列の名に置き換えます（`search-table-filters.ts` の 286 行の対応表。アルファ版の変換の道具と同じ対応）。
- AI だけが行 ID をそのまま受け取ります。一方で AI は、`editTableWindow` でフィルターを書くとき GRS JSON の列の名を書きます。読む名と書く名が食い違っています。
- 直すのは Agent API の答えを作る所だけです（`agent-api-members.ts` の 556・602 行と、セルの列の鍵）。画面と保存と GRS JSON は変わりません。
- 対応表に無い列が 13 個あります。修正案と修正の記録の 10 個には決まった欄の名を当て、表示の列の 3 個（問 1 の 8）には新しい名が要ります。
- 列の鍵の値を書いた試験 8 本と、`readSearchRows` の説明の 2 文（`SQ-3`・`SQ-5` を名指す）を直します。

## ✅ 問 1. 新しい名 17 個（まとめて答える）

| #   | 今                                                                       | 推奨                                                         | 何を担うか                                       | 理由                                                                      | 初見の AI                                                            |
| --: | :----------------------------------------------------------------------- | :----------------------------------------------------------- | :----------------------------------------------- | :------------------------------------------------------------------------ | :------------------------------------------------------------------- |
| 1   | 保存の答えの `bytes`                                                     | `savedFileBytes`                                             | 書いたファイルのバイト数                         | 優先 9。量は単位で終える（優先 15）。兄弟の `savedFilePath` と並ぶ        | 3/3 が確信して正しく読んだ。`bytes` はファイルを 2 体が当て推量      |
| 2   | 表の答えの `columns[].key`                                               | `columnKey`                                                  | 列の鍵                                           | 行の `key` と同じ名で別の物。セルの列の鍵と同じ値に同じ名                 | 3/3                                                                  |
| 3   | 表の答えの `cells[].column`                                              | `columnKey★#2/#3の違いは？`                                  | セルの列の鍵                                     | 鍵なのに「列」と言う                                                      | 3/3                                                                  |
| 4   | 表の答えの `rows[].key`                                                  | `rowKey`                                                     | 行の対象（タスクか担当の `uid`）                 | 列の鍵と名が分かれる。優先 9 は優先 10 に勝つ                             | 3/3 が正しく読んだが、何の番号かは迷った                             |
| 5   | 書き出しの答えの `value`                                                 | `exportedContent`                                            | 書き出した中身                                   | 優先 9・NEIM（汎用名）                                                    | 3/3                                                                  |
| 6   | インポートの引数の `text`                                                | `grsJsonText`                                                | GRS JSON の文字列                                | 優先 9・NEIM（汎用名）                                                    | 3/3                                                                  |
| 7   | 断りの `saveFolder`                                                      | `saveFolderPath`                                             | 保存先のフォルダの所                             | 値は所。兄弟の `existingFilePath` と並ぶ                                  | 3/3                                                                  |
| 8   | 表示の列の鍵の値 `SQ-10`・`DT-8`・`RQ-1`（3 つ）                         | `isChecked`                                                  | 行のチェック（チェックした行を日程に出す）       | JDG-3285。GRS JSON の語は `checkedTaskUids`・`isScheduleFilteredByChecks` | 3/3 が「チェック」と読んだが、画面の見出し「表示」と食い違うと挙げた |
| 9   | 選択の答えの `items`                                                     | `selectedItems`                                              | 選んだ物の並び                                   | JDG-3522（`items` は JSON Schema の `items` と紛れる）                    | 3/3                                                                  |
| 10  | 選択の答えの `isOrdered`                                                 | `isInSelectionOrder`                                         | 並びが人の選んだ順か                             | 何の順かを言わない                                                        | `isOrdered` は 3/3 が 55〜60%、案は 3/3 が 85〜90%                   |
| 11  | 進捗ステータスマークの値 `PM-1a`・`PM-1`・`PM-2`・`PM-3`・`PM-4`（5 つ） | `notStarted`・`inProgress`・`finished`・`suspended`・`delay` | 画面のマーク（未着手・進行中・完了・中断・遅れ） | JDG-3285。状態の値と診断の印 `delay` に合わせる                           | 3/3（`delay` は遅れと読んだ）                                        |

1〜11 の行で、名は 17 個になります（8 は 3 つ、11 は 5 つ）。

| 案 | 中身 |
|:---|:---|
| **a（推奨）** | 表のとおり全部にする |
| b | 直したい行の番号と名を回答に書く（書かない行は推奨のとおり） |

推奨の理由: どの名も、何を指すかを名で言い、同じ物に同じ名を付けます。初見の AI は、11 行のうち 9 行で迷わず読みました。8 は画面の見出しとの食い違いが残りますが、GRS JSON の語に合わせました。

回答:上記コメントを確認しろ。

## 自由欄

この GQA に無いことで伝えたいことがあれば、書いてください。

回答:
