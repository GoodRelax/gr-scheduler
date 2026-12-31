BGQA147
# MS Project との間で 512 字を超える URL を扱ったときに告げる文

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

残 0 ✅

裁定の正本: `docs/development-records/rulings.md` の JDG-5052・JDG-5053（2026-12-31、統合役が記録した）。

作成 2026-12-31（JST）。Designer のスレッド（CR-951 の続き、PR 325）が、BGQA146 の回答 a（ハイパーリンク URL の上限を 2048 字にする）を受けて書きました。文は、Reviewer のスレッドの直し案を入れています。

## 結論を先に

- ★ 推奨は **問 1 も問 2 も a** です。どちらの文も、主語の GRS と理由（MS Project のハイパーリンク URL は 512 字まで）を先に言い、外した数か残した数を「個」で数えます。
- 仕様には a の文を仮に書きました（仮の印 `OPQ-95`）。回答が a と違えば、文と表示の仕方だけを差し替えます。保存する文書と MSPDI のファイルの中身は変わりません。

## 出る場面（2 つ）

MS Project のハイパーリンク URL は 512 字までです。GRS の上限は BGQA146 で 2048 字になったので、513 字から 2048 字の URL は MS Project との間でそのまま渡せません。GRS は、URL の頭から 512 字を切りません。切った URL は別のページを指すからです。

| | 場面 | GRS がすること | 告げる文 |
|:---|:---|:---|:---|
| 問 1 | GRS の文書を MSPDI へ書き出すとき、512 字を超える URL を持つタスクがある | 512 字を超える URL を書き出すファイルから外す。ハイパーリンクのタイトルは書く。GRS の文書の URL は変えない | 外した数を告げる（理由の行 `RS-143`） |
| 問 2 | ほかの道具が書いた MSPDI を読むとき、512 字を超える URL を持つタスクがある | 512 字を超える URL を GRS の欄に入れず、GRS の文書の中に持ち回る（画面には出ない）。MSPDI へ書き出すと、元の URL を元のとおりに書き戻す。タイトルは欄に入れる。作成者が同じ URL を GRS の欄に入れると、持ち回った URL は捨てられ、入れた URL は 512 字を超えるので、MSPDI へ書き出すときに外れる | 画面に出さずに残した数を告げる（理由の行 `RS-144`） |

- 問 2 の扱いは、「MS Project のファイルを読んで書き出しても中身を失わない」という今の決まり（`FR-021`）と、「欄の上限を超える値は欄に入れず持ち回る」という CR-951 の決まり（`IMPS-2228`）から決めました。読むときに 2048 字の欄に入れると、書き出すときに問 1 の扱いで外すので、読んで書き出すだけで URL が消えます。
- 持ち回る URL は GRS の画面に出ません（ハイパーリンクのアイコンも出ません）。告げないと、作成者は URL が無くなったと思うので、問 2 の文で告げます。

## 今ある RS-108 の文を使えない訳

`RS-108` の文: 「XML に書けない文字や項目を {count} か所で除いて、MSPDI のファイルに書き出しました」／次の手段「タスクの名前などに、見えない文字が残っていないか確かめてください」

- 外す理由が違います。`RS-108` は XML の決まりで書けない字を除く知らせです。長い URL は XML では書けますが、MS Project が持てません。
- 次の手段が違います。`RS-108` は見えない字を探すように言いますが、長い URL では探す物がありません。作成者が要るのは、短いリンクに替える手です。
- 2 つが同じ書き出しで同時に起きたとき、`RS-108` の数に URL を混ぜると、何を外したかが分からなくなります。

## ✅ 問 1. 書き出しで長い URL を外したときに告げる文と、表示の仕方をどうするか

### 選択肢

| 選択肢 | 日本語の文 | 英語の文 | 表示の仕方 |
|:---|:---|:---|:---|
| **a（推奨）** | 文: 「MS Project は 512 字を超えるハイパーリンク URL を持てないので、GRS は {count} 個の URL を外して、MSPDI のファイルに書き出しました」<br>次の手段: 「GRS の文書は URL を持ったままです。リンクを MS Project で使うときは、長い URL を短いリンク（例: SharePoint の［リンクのコピー］で作るリンク）に替えてから、もう一度書き出してください」 | Text: "GRS exported the MSPDI file without the hyperlink URLs longer than 512 characters, because MS Project holds hyperlink URLs of up to 512 characters. Hyperlink URLs left out: {count}."<br>Next step: "The GRS document still holds the URLs. To use the links in MS Project, replace each long URL with a short link, for example a link made with "Copy link" in SharePoint, and export the file again." | 作成者が閉じるまで残す |
| b | a と同じ文 | a と同じ文 | 時間で消す（`RS-108` と同じ） |

### 1 個のときの読み方（{count} が 1）

- 日本語: 「… GRS は 1 個の URL を外して、…」
- 英語: "… Hyperlink URLs left out: 1."
- GRS の辞書は、数によって英語の単数と複数を切り替えられません。a は数を「見出し: 数」の形で文の外に出すので、1 でも 2 でも同じ形で読めます。見出しの "Hyperlink URLs left out" は、GRS の画面の見出し「外すハイパーリンク URL」の英語と同じ語です。

### 推奨の理由

- 文は、外した理由（MS Project が 512 字までしか持てない）を先に言います。作成者は、GRS の不具合ではなく MS Project の上限だと分かります。ほかの知らせ（引出し線を外す `RS-110`、スロープを短くする `RS-116`）も理由を先に言う形です。
- 文は、主語の GRS と動詞をはっきり書きます。前の案の「MS Project が持てない 512 字を超える URL」は、「持てない」が「512 字」と「URL」のどちらに掛かるか読み分けにくかったので、「MS Project は … 持てないので」と分けました。英語も関係代名詞（which）と代わりの語（ones）を使いません（規則 07 の文の決まり）。
- URL を「個」で数えます。危ないハイパーリンクを外す知らせ（`RS-98`「… ハイパーリンクを {count} 個外しました」）と同じ数え方です。URL はタスクに 1 つずつなので、「か所」より「個」が合います。
- 次の手段は、「など」を使わずに例を 1 つ挙げ、替えた後にもう一度書き出すことまで言います。「リンクのコピー」は SharePoint の日本語の画面の名で、英語の画面では Copy link です。
- 表示は閉じるまで残します。URL は作成者が自分で書いた値です。時間で消えると、作成者は MS Project でリンクが無いことに後で気づきます。b（時間で消す）は、XML に書けない字を除く `RS-108` とそろいますが、`RS-108` が除く字は作成者が書いたつもりの無い見えない字です。

回答:a

## ✅ 問 2. MSPDI を読むときに長い URL を画面に出さずに残したと告げる文をどうするか

### 選択肢

| 選択肢 | 日本語の文 | 英語の文 |
|:---|:---|:---|
| **a（推奨）** | 文: 「MS Project のハイパーリンク URL は 512 字までなので、GRS は、512 字を超える {count} 個の URL を画面に出さずに、GRS の文書の中に残しました」<br>次の手段: 「残した URL は、MSPDI へ書き出すと元のとおりに戻ります。リンクを GRS で使うときは、元の道具で URL を確かめて、タスクのハイパーリンク URL に入れてください。入れた URL は 512 字を超えるので、MSPDI へ書き出すときに外れます」 | Text: "MS Project holds hyperlink URLs of up to 512 characters, so GRS kept the longer URLs in the GRS document without showing the URLs on the screen. Hyperlink URLs kept: {count}."<br>Next step: "Exporting to MSPDI writes the kept URLs back unchanged. To use a link in GRS, look up the URL in the original tool and enter the URL in the Hyperlink URL field of the task. GRS leaves an entered URL out when exporting to MSPDI, because the URL is longer than 512 characters." |
| b | 文: 「512 字を超えるハイパーリンク URL が {count} 個あったので、GRS は URL を画面に出さずに、GRS の文書の中に残しました」<br>次の手段: a と同じ | Text: "GRS kept {count} hyperlink URLs longer than 512 characters in the GRS document without showing the URLs on the screen."<br>Next step: a と同じ |

- 表示の仕方はどちらも、インポートの報告に並べます（時間帯を読めなかった例外日を告げる `RS-114` と同じ）。インポートで起きたほかの知らせと一緒に見られます。
- 1 個のとき: 日本語は「GRS は、512 字を超える 1 個の URL を …」、英語は a が "Hyperlink URLs kept: 1."、b が "GRS kept 1 hyperlink URLs …" と複数のまま読みます。

### 推奨の理由

- a は、問 1 の a と同じく、理由を先に言い、数を「見出し: 数」の形で文の外に出します。英語の 1 個のときも崩れません。
- a は、なぜ 512 字で照らすのか（MS Project の上限）を言います。b は理由を言わないので、作成者は GRS の上限が 512 字だと思い違えるかもしれません（GRS で入れる URL は 2048 字まで入ります）。
- 次の手段は、書き出せば元に戻ることを先に言い、作成者が何もしなくても URL は失われないと分かるようにします。GRS の欄に URL を入れると書き出しで外れることも言うので、作成者は、GRS でリンクを使うか、MS Project へ URL を戻すかを選べます。

回答:意味が分からん。  エクスポートするときに長いURLの削除をユーザーに確認するのは分かる。 インポートするときに何の確認も要らんだろ？ そもそも各タスクにURLが付いているかどうか知る由もない。

## 自由欄

回答:
