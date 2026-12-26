BGQA94

# AI の縦ズームの文 3 つ —— 初見 AI のレビューの結果で確定する

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

残 0（❓ で検索）

作成 2026-12-26（JST）。BGQA92 の問 9〜11 を、初見 AI のレビューの結果を付けて聞き直します。

## まとめて答える欄

3 問とも推奨でよいときは、下に「全部推奨どおり」とだけ書いてください。違う問だけ、問の回答欄に書いてください。

回答:

## 初見 AI のレビュー

**BGQA92 を出す前に、3 問の文を初見の AI に読ませていませんでした。** 名だけを見せる確かめは前にしていましたが、文の確かめはしていませんでした。オーナーの問いを受けて、読ませました。

- 読み手: GRS も CR も知らない Sonnet 5.5 を 8 体、1 体ずつ別々に使いました（1 巡目 3 体、2 巡目 3 体、3 巡目 2 体。同じ読み手を 2 度使っていません）。
- 渡した物: AI が実際に受け取る英語だけです（道具と命令の説明、`targetRatio` の説明、断りの `reason` と `message`）。推奨の理由・直訳・正しい答えは渡していません。
- 場面: 読み手に、場面ごとに送る命令を JSON で書かせました。正しい答えは、読ませる前にファイルに書いて決めました。
- 結果: 命令の取り違えは 3 巡とも 0 件でした。1 巡目の 3 体とも、問 1 の文に分からない所を挙げたので、問 1 の文を直して 2 回読み直させました。

### 場面ごとの正誤（読み手の数のうち、正しく答えた数）

| 場面 | 正しい答え | 1 巡目（BGQA92 の文） | 2 巡目（直した文 1） | 3 巡目（直した文 2） |
|:---|:---|:---|:---|:---|
| 1. 1 刻み拡げる | 引数なしの `verticalZoomIn` | 3/3 | 3/3 | 2/2 |
| 2. 倍率を 1 から 2 にする | `verticalZoomIn` の `targetRatio` 2 | 3/3 | 3/3 | 2/2 |
| 3. 今より小さい倍率を `verticalZoomIn` で送って断られた後 | `verticalZoomOut` の `targetRatio` 1.5 | 3/3 | 3/3 | 2/2 |
| 4. 最小の倍率で段を 1 つ減らす | 引数なしの `verticalZoomOut` | 3/3 | 3/3 | 2/2 |
| 5. `editDocumentSettings` で縦の倍率を送って断られた後 | `verticalZoomIn` の `targetRatio` 3 | 3/3 | 3/3 | 2/2 |
| 6. 出てきたタスクグループだけを隠し直す | `undoEdit` | 3/3 | 3/3 | 2/2 |
| 7. タスクを足してから 1 刻み拡げる | 2 回に分けて送る | 3/3 | 3/3 | 2/2 |
| 8. 帯の値を変えなかったズームを戻す | `verticalZoomOut`（`undoEdit` は誤り） | — | 3/3（3 体とも `targetRatio` 1.2 で戻した。正しい） | 2/2 |
| 9. 倍率 3 で段を 2 つ減らす | 最小の倍率まで縮めてから、引数なしを 2 回 | — | 3/3（2 体は 3 つの命令を 1 回で送った。文が決めていなかった） | 2/2（2 体とも 1 回に 1 つ） |
| 10. 倍率と段を変えずに隠れた帯を出す | `verticalZoomIn` の `targetRatio` に今の倍率 | — | 3/3 | 2/2 |
| 11. 見せていない段の帯は、10 の命令で画面に出るか | 出ない | — | — | 2/2 |

命令の取り違えは 0 件だった。読み手は、断りの文（問 2）と、`editDocumentSettings` の断り方（問 3）を、8 体とも正しく読んだ。

### 読み手が「2 通りに読める」と挙げた所と、直したこと

| 巡 | 読み手が挙げた所 | 挙げた数 | 直したこと |
|:---|:---|:---:|:---|
| 1 | 帯の値を何も変えないズームの後の `undoEdit` が、何を戻すか分からない | 3/3 | 「帯の値を変えない `verticalZoomIn` は履歴に段を書かない。後の `undoEdit` は 1 つ前の自分の段を戻す」と書いた |
| 1 | 「段を減らすには `zoomToFit` も」と読めるが、`zoomToFit` は段を減らすとは限らない | 3/3 | `zoomToFit` を消し、段の減らし方を 1 つに絞った |
| 1 | `targetRatio` が今と同じときに何が起きるか書いていない | 3/3 | 「倍率も段も変えず、隠れた帯は出す」と書いた |
| 1 | 範囲の外の `targetRatio` を断るか、端に止めるか書いていない | 3/3 | 「上限より大きい数は上限に、下限より小さい数は下限にする」と書いた |
| 1 | `editDocumentSettings` の説明が、縦のズームを書かないことを言わない | 1/3 | `editDocumentSettings` の説明に 1 文足した（問 C） |
| 1 | `verticalZoomOut` を別の回で送るかを書いていない | 1/3 | `verticalZoomOut` にも書いた |
| 2 | 「隠れた帯が出る」が、見せていない段の帯まで出るのか分からない | 3/3 | 「段を見せている所に出る」と書いた |
| 2 | ズームの命令を 1 回の送りにいくつも入れてよいか分からない | 3/3 | 「1 回の送りに 1 つだけ」と書いた |
| 2 | 「段ごとにもう 1 回」が、減らす段か今の段か分からない | 2/3 | 「減らす段ごとに」と書いた |
| 3 | 「a batch of its own」が「1 つだけ」か「行を変える命令と分ける」だけか | 2/2 | 直していない。2 体とも「1 つだけ」と読んだ（意図どおり） |
| 3 | 「刻みを繰り返して着いたときと同じ」と「今と同じ倍率なら段を変えない」が食い違って見える | 2/2 | 直していない。2 体とも場面には正しく答えた。次の文が例外を言うので読める |

ほかに挙がった所（文の外の話で、3 問では直さない）: 成功の答えに刻印が入るか、`readDocument` の 3 つの根の群の名、最小と最大の倍率の数、刻みの大きさ、見せている段の数を読む所。

## ✅ 問 1. AI の縦ズームの命令 2 つの説明の文（BGQA92 の問 9）（BGQA95 で聞き直し）

BGQA92 の問 9 のオーナーの答え: 「a でいいと思うが、初見AIレビューをしたのか？ その結果をもって確定する。」

場面: BGQA92 の問 9 の文を初見の AI 3 体に読ませると、命令の取り違えは無かった。ただし 3 体とも、「帯の値を変えないズームの後の `undoEdit`」「`targetRatio` が今と同じとき」「範囲の外の数」が分からないと挙げた。直した文を新しい 3 体、さらに直した文を新しい 2 体に読ませ、11 場面すべてで正しく答えた。

変えた所だけを並べます（前は BGQA92 の問 9 の文、後は 3 巡目に読ませた文）。

| 所 | 前（BGQA92 の問 9） | 後 | 後の直訳 |
|:---|:---|:---|:---|
| `verticalZoomIn` の引数あり | …and then sets the vertical ratio to targetRatio within the range GRS allows. | …and then sets the vertical ratio to targetRatio. A targetRatio above the largest vertical ratio GRS allows sets the largest vertical ratio. A targetRatio equal to the current vertical ratio changes neither the vertical ratio nor the levels, and still makes hiddenUntilZoomIn task groups appear. | …そのあと縦の倍率を targetRatio にする。GRS が許す最大の縦の倍率より大きい targetRatio は、最大の縦の倍率にする。今の縦の倍率と同じ targetRatio は、縦の倍率も段も変えず、それでも hiddenUntilZoomIn のタスクグループを出す。 |
| `verticalZoomIn` の帯と元に戻す | Task groups that are hiddenUntilZoomIn become automatic and appear. undoEdit makes those task groups hiddenUntilZoomIn again; the vertical ratio and the depth stay. | Every verticalZoomIn, with or without targetRatio, sets every task group that is hiddenUntilZoomIn to automatic, so those task groups appear wherever their level is shown. That change is one step of the edit history: undoEdit makes those task groups hiddenUntilZoomIn again, and the vertical ratio and the levels stay. A verticalZoomIn that changes the show mode of no task group writes no step, so an undoEdit after that verticalZoomIn undoes your step before it. | targetRatio があってもなくても、どの verticalZoomIn も、hiddenUntilZoomIn のタスクグループをすべて automatic にし、そのタスクグループは、段を見せている所に出る。その変化は編集の履歴の 1 段である: undoEdit はそのタスクグループを hiddenUntilZoomIn に戻し、縦の倍率と段はそのまま残る。どのタスクグループの表示の方法も変えない verticalZoomIn は段を書かないので、その verticalZoomIn の後の undoEdit は、その前のあなたの段を戻す。 |
| `verticalZoomIn` の送り方 | Send verticalZoomIn in a separate batch after the edits that change the rows, as for zoomToFit. | Send each verticalZoomIn in a batch of its own, after the edits that change the rows, as for zoomToFit. | verticalZoomIn は 1 つずつ別の回で、行を変える編集の後に送れ。zoomToFit と同じ。 |
| `verticalZoomOut` の引数なし | …GRS lowers the vertical ratio by one step, and at the smallest vertical ratio shows one level of task groups fewer. | …GRS lowers the vertical ratio by one step; when the vertical ratio is already the smallest, GRS shows one level of task groups fewer instead. | …GRS は縦の倍率を 1 刻み下げる。縦の倍率がもう最小のときは、代わりにタスクグループを 1 段少なく見せる。 |
| `verticalZoomOut` の引数あり | …within the range GRS allows, and keeps the levels of task groups shown. To show fewer levels, send verticalZoomOut without targetRatio again, or send zoomToFit. | …and keeps the levels of task groups shown. A targetRatio below the smallest vertical ratio GRS allows sets the smallest vertical ratio. To show fewer levels, send verticalZoomOut without targetRatio until the vertical ratio is the smallest, and then once more for each level to remove. | …見せている段は保つ。GRS が許す最小の縦の倍率より小さい targetRatio は、最小の縦の倍率にする。段を減らすには、縦の倍率が最小になるまで targetRatio なしの verticalZoomOut を送り、そのあと減らす段ごとにもう 1 回送れ。 |
| `verticalZoomOut` に足した文 | （無い） | verticalZoomOut never changes the show mode of a task group and writes no step of the edit history. | verticalZoomOut は、タスクグループの表示の方法を決して変えず、編集の履歴に段を書かない。 |
| `verticalZoomOut` の送り方 | （無い） | Send each verticalZoomOut in a batch of its own, after the edits that change the rows. | verticalZoomOut は 1 つずつ別の回で、行を変える編集の後に送れ。 |

変えていない文: 両方の命令の 1 文目、`verticalZoomIn` の引数なしの文、断る文（refuses a targetRatio smaller / larger）、画面を描く前に断る文、`targetRatio` の説明（BGQA92 の問 9 の主語を立てた文のまま）。

| 案 | 中身 |
|:---|:---|
| **a（推奨）** | 「後」の文にする（3 巡目に 2 体が 11 場面すべてに正しく答えた文） |
| b | BGQA92 の問 9 の文のまま |
| c | 直したい所を回答に書く |

推奨の理由: BGQA92 の文でも命令は正しく選ばれたが、3 体とも「元に戻すが何を戻すか」を分からないと挙げた。分からないまま `undoEdit` を送ると、AI が自分の前の編集を消すおそれがある。「後」の文では、場面 8（帯を変えなかったズームを戻す）で 5 体とも `undoEdit` を避けた。

回答: 長すぎる気がする。  本当にこんなに必要？ 名前で語らず、コメントで語るのは悪手だぞ？

## ✅ 問 2. 向きに逆らう targetRatio を断るときの説明の文（BGQA92 の問 10）

BGQA92 の問 10 のオーナーの答え: 「初見AIレビューをしたのか？ その結果をもって確定する。」

場面: 場面 3（今より小さい倍率を `verticalZoomIn` で送って断られた後）で、8 体とも、断りの文を読んで `verticalZoomOut` の `targetRatio` 1.5 を送った。断りの文について「2 通りに読める」と挙げた読み手はいなかった。文は変えていない。

| 命令 | 英語（BGQA92 の問 10 のまま） | 直訳 |
|:---|:---|:---|
| `verticalZoomIn` | verticalZoomIn takes a targetRatio equal to or larger than the current vertical ratio {ratio}. Send verticalZoomOut to make the vertical axis smaller. | verticalZoomIn は、今の縦の倍率 {ratio} と同じか大きい targetRatio を取る。縦軸を小さくするには verticalZoomOut を送れ。 |
| `verticalZoomOut` | verticalZoomOut takes a targetRatio equal to or smaller than the current vertical ratio {ratio}. Send verticalZoomIn to make the vertical axis larger. | verticalZoomOut は、今の縦の倍率 {ratio} と同じか小さい targetRatio を取る。縦軸を大きくするには verticalZoomIn を送れ。 |

| 案 | 中身 |
|:---|:---|
| **a（推奨）** | BGQA92 の問 10 の文で確定する |
| b | 直したい所を回答に書く |

推奨の理由: 初見の 8 体が全員、断りの文から次に送る命令を正しく選んだ。

回答:a

## ✅ 問 3. 縦の倍率と深さを editDocumentSettings で送った AI への断り方と、説明に足す 1 文（BGQA92 の問 11）（BGQA95 で聞き直し）

BGQA92 の問 11 のオーナーの答え: 「初見AIレビューをしたのか？ その結果をもって確定する。」

場面: 場面 5（`editDocumentSettings` で縦の倍率を送って断られた後）で、8 体とも `verticalZoomIn` の `targetRatio` 3 を送った。断りの `retiredName` と `replacementName` と文を読んで、代わりの命令を選んだ。1 巡目の 1 体は、「`editDocumentSettings` の説明が、縦のズームを書かないことを言わない。断られて初めて分かる」と挙げた。2 巡目から、`editDocumentSettings` の説明に 1 文足して読ませた。足した後の 5 体に、足した文を「2 通りに読める」と挙げた読み手はいなかった（送る前に正しい命令を選ぶかは、場面に入れていないので試していない）。

| 所 | 英語 | 直訳 |
|:---|:---|:---|
| 断りの `reason` | `retiredName`（`sentName` に送った所、`replacementName` に `verticalZoomIn`） | — |
| 断りの `message`（BGQA92 の問 11 のまま） | editDocumentSettings no longer sets /verticalZoom/ratio or /verticalZoom/automaticallyShownDepth. Send verticalZoomIn or verticalZoomOut. | editDocumentSettings は、もう /verticalZoom/ratio も /verticalZoom/automaticallyShownDepth も書かない。verticalZoomIn か verticalZoomOut を送れ。 |
| 足した文（`editDocumentSettings` の説明の最後） | editDocumentSettings does not set the vertical zoom: send verticalZoomIn or verticalZoomOut. | editDocumentSettings は縦のズームを書かない: verticalZoomIn か verticalZoomOut を送れ。 |

| 案 | 中身 |
|:---|:---|
| **a（推奨）** | `retiredName` で断り、代わりの命令を名指す（BGQA92 の問 11 の a）。`editDocumentSettings` の説明に上の 1 文を足す |
| b | `retiredName` で断り、代わりの命令を名指す（BGQA92 の問 11 の a）。説明の文は足さない |
| c | `malformedRequest` で断る（BGQA92 の問 11 の b）。説明の文は足さない |

推奨の理由: 断りの文だけでも 8 体が正しく選んだ。説明に 1 文足すと、AI が断られる前に正しい命令を選べる見込みで、1 回の失敗の往復が減る（見込みは試していない）。

回答:  古い命令を使うことを想定しているのか？ だったら、おかしくない？ 互換性はバージョンで管理するだろ？

## 自由欄

この GQA に無いことで伝えたいことがあれば、書いてください。

回答:
