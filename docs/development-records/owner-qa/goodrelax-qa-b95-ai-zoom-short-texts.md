BGQA95

# AI の縦ズームを名で語る案と、古い名の断り方

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

残 0（❓ で検索）

作成 2026-12-26（JST）。BGQA94 の問 1・問 3 の聞き直しです。

## まとめて答える欄

2 問とも推奨でよいときは、下に「全部推奨どおり」とだけ書いてください。

回答:

## 決まったこと

| 問い | 決まり |
|:---|:---|
| BGQA94 の問 2 | a。向きに逆らう倍率を断る文を確定。ただし問 1 で案 b か c を選ぶと、向きに逆らう呼び方が無くなり、断る文は使わない |

## ✅ 問 1. 縦ズームの説明が長い原因と、名で語る案（BGQA94 の問 1）

BGQA94 の問 1 のオーナーの答え: 「長すぎる気がする。本当にこんなに必要？ 名前で語らず、コメントで語るのは悪手だぞ？」

### 長い原因

1. 1 つの命令が 3 つ（縦の倍率・見せる段・隠した帯）を変える。
2. 引数 `targetRatio` の有る無しで、動きが変わる（1 押しか、目標まで押すか）。
3. 向きに逆らう数を断るので、断る条件と、今の倍率の読み方を書いた。
4. 元に戻す（`undoEdit`）の扱いを、ズームの命令ごとに書いた。ズームの全部に共通の話なのに、命令の説明に置いた。

### BGQA94 の文を 1 文ずつ仕分けた結果（`verticalZoomIn` 12 文・`verticalZoomOut` 9 文・`targetRatio` 2 文・`editDocumentSettings` に足した 1 文、計 24 文）

| 仕分け | 文の数 | 主な文 |
|:---|---:|:---|
| 名や引数の名で言える | 2 | 隠した帯が出る（帯の値の名 `hiddenUntilZoomIn` が「拡げるまで隠す」と言う）、`targetRatio` は倍率に掛ける数でない（名が「目標」と言う） |
| 起きたときに断りの文で伝わる | 6 | 画面を描く前は断る（理由 `notDrawnYet`）、向きに逆らう数は断る（2 文）、今の倍率の読み方、`editDocumentSettings` で縦の倍率は書けない（スキーマの点検が場所を名指す） |
| 動きをそろえれば要らない | 6 | 1 刻みの中身、範囲の端で止まる（2 文）、今と同じ数、目標まで縮めても段は保つ、段の減らし方（「ボタンを押す」と言えば、全部ボタンの動きに含まれる） |
| 残す | 10 | 何をする命令か（2 文）、目標まで押す、最小の倍率で段が減る、別の回で送る（2 文）、`targetRatio` は命令の後の倍率、元に戻すの扱い（3 文。`undoEdit` の説明へ移し、ズームの全部に 1 文で言う） |

### 案の比べ

| 案 | 中身 | 語数 | 決めたことのどこを変えるか |
|:---|:---|---:|:---|
| BGQA94 の文 | 2 つの命令、引数あり | 425 | — |
| a | 動きは今のまま。説明だけ短くする | 116 | 変えない |
| **b** | 命令を名で分ける。`verticalZoomIn`・`verticalZoomOut` は 1 押しだけ（引数なし）。目標の倍率は新しい命令 `verticalZoomTo`（引数 `targetRatio`）が受け、向きは GRS が選ぶ | 130 | BGQA91 の問 4（2 つの命令に引数）→ 3 つの命令。JDG-3675 の「今と同じ数でも隠した帯を出す」→ 今と同じ数は何も変えない（倍率を変えずに隠した帯だけを出すときは、`verticalZoomIn` の後に `verticalZoomOut` を送る）。向きに逆らう呼び方が無くなる |
| c | 目標の倍率をやめ、1 押しの命令 2 つだけ | 92 | BGQA91 の問 4-2（`targetRatio`）と JDG-3675 の「AI は倍率を直に指定できる」をやめる。AI は目標まで 1 回ずつ送る |

語数は、命令と引数の説明と、`undoEdit` に足す 1 文の英単語の数です。

**案 a の全文**

```text
verticalZoomIn   Zooms the vertical axis in, as pressing the vertical (+) button does: once without targetRatio, or until the vertical ratio reaches targetRatio. Send verticalZoomIn alone in a batch, after the edits that change the rows.
verticalZoomOut  Zooms the vertical axis out, as pressing the vertical (-) button does: once without targetRatio, or until the vertical ratio reaches targetRatio. At the smallest vertical ratio, one press shows one level of task groups fewer. Send verticalZoomOut alone in a batch, after the edits that change the rows.
targetRatio      The vertical ratio after the command.
undoEdit に足す  Zooms are not steps of the edit history, except that a zoom in that makes hiddenUntilZoomIn task groups appear writes one step for those task groups.
```

**案 b の全文**（推奨）

```text
verticalZoomIn   Zooms the vertical axis in by one press of the vertical (+) button. Send verticalZoomIn alone in a batch, after the edits that change the rows.
verticalZoomOut  Zooms the vertical axis out by one press of the vertical (-) button. At the smallest vertical ratio, one press shows one level of task groups fewer. Send verticalZoomOut alone in a batch, after the edits that change the rows.
verticalZoomTo   Presses the vertical (+) or (-) button until the vertical ratio reaches targetRatio or the end of the range. Send verticalZoomTo alone in a batch, after the edits that change the rows.
targetRatio      The vertical ratio after the command.
undoEdit に足す  （案 a と同じ）
```

直訳（案 b）: verticalZoomIn は縦の (+) ボタンを 1 回押して縦軸を拡げる。verticalZoomOut は縦の (-) ボタンを 1 回押して縦軸を縮め、最小の倍率では 1 押しでタスクグループを 1 段少なく見せる。verticalZoomTo は、縦の倍率が targetRatio か範囲の端に着くまで、縦の (+) か (-) のボタンを押す。どれも 1 つだけの回で、行を変える編集の後に送れ。undoEdit: ズームは編集の履歴の段にならない。ただし、hiddenUntilZoomIn のタスクグループを出したズームインは、そのタスクグループの 1 段を書く。

**案 c の全文**: 案 b の `verticalZoomIn`・`verticalZoomOut`・`undoEdit` の文だけ。

### 推奨の案 b を初見の AI に読ませた結果

前と別の Sonnet 5.5 を 3 体使い、9 場面を読ませました（正しい答えは読ませる前に決めた）。27 回のうち 27 回、正しい命令を選びました。場面 8（帯を出さなかったズームを戻す）では、3 体とも `undoEdit` を避け、`verticalZoomOut` を送りました（自分の前の編集を消すおそれを避けた）。

3 体が挙げた主な分かりにくい所: 「目標まで押す」が、ちょうど目標で止まるのか、刻みで目標を越えるのか（3 体）。「1 つだけの回で、行を変える編集の後に送れ」の読み方（3 体。3 体とも正しく別の回で送った）。どの場面の答えも変えなかったので、文は直していません。案 b を選ぶときは、1 つ目に「倍率はちょうど targetRatio になる」（今の決まりのまま）と書き足す見込みです（読ませていない）。

読ませた文・場面・正しい答え・結果は `blind/` に置きました（`pack-b-and-scenarios.md`・`answers-b.md`・`results-b.md`）。

### 問い

| 案 | 中身 |
|:---|:---|
| a | 動きは今のまま、説明を 116 語にする |
| **b（推奨）** | 命令を 3 つに分け、名で語る（130 語）。`verticalZoomTo` は新しい外の名 |
| c | 1 押しの命令 2 つだけにする（92 語） |

推奨の理由: 案 b は、命令の名だけで「1 押し」と「目標まで」を分けられ、向きに逆らう呼び方も無くなります。案 a は語数が少ないが、1 つの名に 2 つの動きが残ります。案 c は、目標の倍率まで AI が何十回も送ることになります。

回答:b

## ✅ 問 2. 古い名で送った AI の断り方（BGQA94 の問 3）

BGQA94 の問 3 のオーナーの答え: 「古い命令を使うことを想定しているのか？ だったら、おかしくない？ 互換性はバージョンで管理するだろ？」

### 今の仕組み（コードと仕様で確かめた）

| 何 | 中身 |
|:---|:---|
| 版の伝わり方 | AI は、道具 `pageAgentApiVersion` でページの版を読む（MCP の初めの説明が「readPageUrl の後に読め」と言う）。AI が見る道具とスキーマは、GRS Relay の版のもの |
| 1.x と 2.0.0 が出会うと | GRS Relay とページは、つなぐときに版を比べる。メジャーを上げた版は、両方の向きで断ると決まっている（仕様 `AG-1`）。1.x の GRS Relay は 2.0.0 のページにつながらず、AI には「GRS Relay を入れ直せ」と伝わる |
| 古い書き方の AI | 2.0.0 の GRS Relay の AI は、2.0.0 のスキーマを受け取る。覚えている古い書き方で送ると、スキーマの点検で断られる（理由 `malformedRequest`、文「the field /set/verticalZoom is not a key this shape carries」） |
| `retiredName` の仕組み | JDG-3301（2026-10-25）の「やめた名は専用の理由で断り、代わりの名を返す」で決まった。仕様 `AV-4` に理由の名、`AV-22` に `sentName`・`replacementName` がある。**コードは、どの名にも `retiredName` を返していない**（`src` の中で、理由の名の型の宣言の 1 か所だけ） |
| JDG-3301 のほかの決まり | やめる名はスキーマの `"deprecated": true` とリリースノートで告げる。猶予は公式運用の後だけ。どの案でも変えない |

### 問い

| 案 | 中身 | JDG-3301 |
|:---|:---|:---|
| **a（推奨）** | `retiredName` の仕組みごと外す。2.0.0 で `AV-4` の `retiredName` と `AV-22` の `sentName`・`replacementName` を消す。古い書き方は、スキーマの点検（`malformedRequest`）で断る | 「専用の理由で断る」の 1 文を改める。告げ方と猶予の決まりは残す |
| b | 縦ズームだけ外す。仕組みは公式運用の後のために残す | 変えない |
| c | BGQA94 の推奨のまま（`retiredName` で断り、代わりの命令を名指す） | 変えない |

どの案でも、`editDocumentSettings` の説明に 1 文は足しません（スキーマが書ける値を並べるので）。

推奨の理由: 互換性は版で守られ、1.x と 2.0.0 は出会いません。古い書き方は、スキーマの点検が断りの文で場所を名指します。`retiredName` は今どの名にも使われていません。

回答:a

## 自由欄

この GQA に無いことで伝えたいことがあれば、書いてください。

回答:
