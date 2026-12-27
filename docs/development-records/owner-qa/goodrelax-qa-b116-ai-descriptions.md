BGQA116

# AI 向けの説明の文 6 つ（描いているタスクの答え・古い形式の断り・インポートの後の待ち方・ファイルを開く求め・日本語の訳・形が合わないときの次の一手）

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

残 0（❓ で検索）

作成 2026-12-27 12:30（JST）。どの問いも、AI が読む説明の文か、人に見せる知らせの文を変えるかどうかの問いです。GRS の動きは変えません。答えが出るまで、コードと外の文は直しません。問 1・2 は CR-925（PR 231）の確かめで、問 3〜5 は PR 232（CR-926、BGQA114 の答えを当てた PR）の確かめで、問 6 は CR-925 の直しの中で見つけました。

## まとめて答える欄

6 問とも推奨でよいときは、下に「全部推奨どおり」とだけ書いてください。

回答:

## お知らせ（問いではありません）

GRS の文書には、形式の版を示す印が 3 つあります（今の印 `grsJsonVersion`、先行 β の印 `schemaVersionUtc`、α の印 `schemaVersion`）。3 つの印のどれも無い JSON（GRS で作っていない JSON）を開いたとき、GRS は今まで「この文書は古い形式で書かれており、このバージョンでは開けません」と告げ、変換のページを案内していました（RS-91。CR-905 で、オーナーに問わずに決めた形です）。ところが変換のページは、同じファイルを「GRS JSON ではありません」と断ります。利用者は案内に従っても先へ進めません。

そこで仕様を改めました（CR-925）。3 つの印のどれも無い JSON には、GRS は「開いたファイルの中身が、このバージョンのスキーマに合いません」（RS-25）と告げます。α と先行 β の印を持つ文書には、今までどおり RS-91 で変換のページを案内します。画面の文と外の名前は増やしていません。RS-25 の次の一手の文は、問 6 で問います。

違うやり方がよければ、下に書いてください。

回答:

## ✅ 問 1. 「いま描いているタスク」を AI に返す道具（readDrawnTasks）の説明を直すか

readDrawnTasks は、検索の表などで日程を絞っているときに、日程表に描いているタスクを AI に返す道具です。

今の説明は「日程を絞っている表が 1 つも無ければ null を返す」と書いています。実際の GRS は、日程を絞っている表が 1 つも無いとき、タスクの並び（drawnTaskUids）を答えから省きます。null は返しません。説明の「表の名」も、答えの項目の名（filteringTableWindows）を言っていません。

今の文で AI が困ること:

- 説明を信じた AI は null を待ちます。項目そのものが無い答えを、壊れた答えと読むことがあります。
- 表の並びがどの項目に入るかを、説明から読めません。

### 今の文

| 英語（AI が読む文） | 日本語の訳 |
|:---|:---|
| The uids of the tasks the schedule draws now, or null when no table filters the schedule, and the names of the tables that do. | いまスケジュールキャンバスに描いているタスクの uid の並び（日程抽出している表が 1 つも無ければ null）と、日程抽出している表の名の並びを返す。 |

### 案の文

| 英語（AI が読む文） | 日本語の訳 |
|:---|:---|
| When a table filters the schedule, drawnTaskUids lists the uids of the tasks the schedule draws now; when no table filters the schedule, the answer leaves drawnTaskUids out. | 日程抽出している表が 1 つでもあるとき、GRS は、いまスケジュールキャンバスに描いているタスクの uid の並びを drawnTaskUids に入れて返す。日程抽出している表が 1 つも無いとき、GRS は、drawnTaskUids を答えに書かない。 |
| filteringTableWindows always lists the table windows that filter the schedule, and is empty when no table filters the schedule. | GRS は、日程抽出している表のウィンドウの名（searchWindow・delayDiagnosisReportWindow・resourceListWindow）の並びを、空でも filteringTableWindows に入れて返す。 |

案の文は、名前を増やしません（drawnTaskUids と filteringTableWindows は、今の答えの項目の名です）。英文は代名詞を使わない決まり（規則 07）に当てました。

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）** | 案の文に直す。AI は、項目が無いことを「絞っていない」と正しく読む |
| b | 今の文のまま。AI は null を待ち、項目の無い答えに迷うことがある |

推奨の理由: 今の文は、実際の答えと食い違っています。案の文は名前を増やさず、実際の答えの形を書くだけです。

回答:a

## ✅ 問 2. 「古い形式なので開けない」理由（grsJsonVersionTooOld）の日本語の説明を直すか

AI が文書を GRS に渡したとき、古い形式の文書は grsJsonVersionTooOld という理由で断られます。仕様の表 T-400 は、この理由に日本語の説明を 1 文だけ持っています（AI に届く英語の文はありません）。

お知らせのとおり、印のどれも無い JSON は grsJsonVersionTooOld でなく、形が合わない理由（schemaViolation）で断るように改めました。今の日本語の説明は「文書が grsJsonVersion を持たない」とだけ書くので、印の無い JSON もこの理由で断るように読めます。

### 今の文

| 日本語（表 T-400 の説明） |
|:---|
| GRS JSON の版のメジャーがこの造りの読む最も古い版のメジャーより小さいか、文書が grsJsonVersion を持たない |

### 案の文

| 日本語（表 T-400 の説明） |
|:---|
| GRS JSON の版のメジャーがこの造りの読む最も古い版のメジャーより小さいか、文書が grsJsonVersion を持たず、schemaVersionUtc か schemaVersion（先行 β か α の印）を持つ |

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）** | 案の文に直す。仕様の表の説明が、改めた断り方と合う |
| b | 今の文のまま。仕様の表の説明と、仕様の行（IMPS-2095・2096）が食い違ったまま残る |

推奨の理由: 名前を増やさず、仕様の中の食い違いを無くすだけです。

回答:b grsJsonVersionを持たないだけで受け付けないことになるよね？ あとは蛇足だ。

## ✅ 問 3. インポートの後の説明に、「置き換えたときは watchChanges が知らせないことがある」と書くか

BGQA114 の問 1 の a で、importDocument（AI が文書を GRS へ渡す道具）の説明を新しい文に直しました（PR 232）。新しい文の 4 文目は「着地した取り込みは人自身の編集として書かれ、watchChanges が知らせる」と書いています。

ところが人が「置き換え」を選んだとき、GRS は、入ってきた文書の刻印（誰がいつ書いたかの印）をそのまま持ち、元に戻す履歴を捨てます。入ってきた文書の最後の書き手が、呼んだ AI と同じ名なら、watchChanges は何も知らせません（仕様の AG-12 の ⑥ の注がそう書いています）。BGQA114 の前の文にも同じずれがあり、PR 232 が作ったずれではありません。6 文目（readStamp と readDocument で確かめる）が逃げ道になるので、AI が待ち続けることはありません。

### 今の文（4 文目）

| 英語（AI が読む文） | 日本語の訳 |
|:---|:---|
| A landed import is written as the person's own edit, and watchChanges reports the edit. | 着地した取り込みは人自身の編集として書かれ、watchChanges が人自身の編集を知らせる。 |

### 案の文（4 文目を 2 文に分ける）

| 英語（AI が読む文） | 日本語の訳 |
|:---|:---|
| A landed merge or overlay is written as the person's own edit, and watchChanges reports the edit. | 着地した合流と前回予定の重ねは人自身の編集として書かれ、watchChanges が人自身の編集を知らせる。 |
| A landed replace keeps the stamp of the incoming document, so watchChanges may report nothing for a replace. | 着地した置き換えは入ってきた文書の刻印をそのまま持つので、watchChanges は置き換えを知らせないことがある。 |

用語集の importDocument の定義も、同じ文にそろえます。

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）** | 案の文に直す。AI は、置き換えの後に watchChanges を待たず、6 文目のとおり確かめる |
| b | 今の文のまま。AI は置き換えの後に watchChanges を少し待ってから、6 文目で確かめる |

推奨の理由: 今の 4 文目は、置き換えのときに事実と合いません。案は名前を増やさず、事実を 1 文足すだけです。

回答:着地って何？ 用語集にある？ 意味が分からん。 

## ✅ 問 4. 「人にファイルを開いてもらう」道具（requestOpenFile）の説明も、インポートと同じ形に直すか

requestOpenFile は、AI が人にファイルを開くよう頼む道具です。今の説明は「開いた文書は watchChanges で届く」「開き終えたかは watchChanges で待つ」と書いています。

importDocument と同じく、人が途中でやめたとき（続けるを押さない、ファイルを選ばない、開き方の問いでやめる）と、GRS がファイルを断ったときは、GRS は何も書かず、watchChanges は何も知らせません。人が置き換えを選んだときも、問 3 のとおり知らせないことがあります。今の文に従う AI は、来ない知らせを待ち続けます。

### 今の文（2 文目と 4 文目）

| 英語（AI が読む文） | 日本語の訳 |
|:---|:---|
| If the person goes on, the person's own file window opens and the person picks the file; the document the person opens reaches you through watchChanges as the person's edit. | 人が続けるを押すと、人のファイルの窓が開き、人がファイルを選ぶ。人が開いた文書は、人の編集として watchChanges で届く。 |
| To know when the file is in, call watchChanges (or call readStamp until the stamp changes); then read project.title with readDocument to see which document is open. | 開き終えたかは watchChanges で待つ（か readStamp の刻印が変わるまで読む）。どの文書が開いたかは readDocument の project.title で確かめる。 |

### 案の文（2 文目を直し、4 文目を 2 文にする）

| 英語（AI が読む文） | 日本語の訳 |
|:---|:---|
| If the person goes on, the person's own file window opens and the person picks the file. GRS does not send you the result of the person's choice. | 人が続けるを押すと、人のファイルの窓が開き、人がファイルを選ぶ。GRS は、人の選択の結果を AI へ送らない。 |
| When the person cancels at either question, or GRS refuses the file, GRS writes nothing and watchChanges reports nothing, so do not wait on watchChanges alone. | 人がどちらかの問いでやめたとき、または GRS がファイルを断ったとき、GRS は何も書かず、watchChanges は何も知らせないので、AI は watchChanges だけを待たない。 |
| To see whether a file was opened, compare the stamp from readStamp with the stamp before the call; then read project.title with readDocument to see which document is open. | ファイルが開いたかどうかは、AI が、readStamp の刻印を呼び出しの前の刻印と比べて確かめる。どの文書が開いたかは、readDocument の project.title で確かめる。 |

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）** | 案の文に直す。importDocument と同じ待ち方になる |
| b | 今の文のまま。人がやめたときに、AI が待ち続けることがある |

推奨の理由: BGQA114 の問 1 で importDocument に決めた待ち方と同じ形にそろえます。名前は増えません（readStamp・readDocument・watchChanges は今ある道具です）。

回答:a

## ✅ 問 5. インポートの説明の日本語の訳を、主語のある文と 1 つの語（インポート）にそろえるか

AI に届くのは英語の文だけです。日本語の訳は、仕様書と用語集を読む人が読みます。BGQA114 の問 1 で認めた日本語の訳には、次の 2 つの癖があります。

- 「だから watchChanges だけを待たない。」に主語がありません。仕様書の表では前の文と別の行に分かれたので、「だから」が何を受けるのかも読みにくくなりました。
- 同じ物を「インポート」と「取り込み」の 2 つの語で呼んでいます。画面の文は「インポート」を使います（画面の語の原稿で「インポート」18 か所、「取り込み」1 か所）。

また、用語集の importRequest（インポートの依頼）の日本語に「インポート方」が残っています。BGQA114 の問 1 で「インポートの仕方」に直したのは importDocument の定義だけでした。

### 今の文（日本語の訳）

| 日本語 |
|:---|
| 着地した取り込みは人自身の編集として書かれ、watchChanges が人自身の編集を知らせる。 |
| 人がやめたとき、または GRS が取り込みを断ったとき、GRS は何も書かず、watchChanges は何も知らせない。 |
| だから watchChanges だけを待たない。 |
| 取り込みが着地したかどうかは、readStamp の刻印を呼び出しの前の刻印と比べ、readDocument で文書を読んで確かめる。 |
| （用語集の importRequest）インポートの依頼。今の文書と入ってくる文書、形式、選んだインポート方、通った検査。 |

### 案の文（日本語の訳）

| 日本語 |
|:---|
| 着地したインポートは人自身の編集として書かれ、watchChanges が人自身の編集を知らせる。（問 3 で a のときは、問 3 の案の 2 文） |
| 人がやめたとき、または GRS がインポートを断ったとき、GRS は何も書かず、watchChanges は何も知らせないので、AI は watchChanges だけを待たない。 |
| インポートが着地したかどうかは、AI が、readStamp の刻印を呼び出しの前の刻印と比べ、readDocument で文書を読んで確かめる。 |
| （用語集の importRequest）インポートの依頼。今の文書と入ってくる文書、形式、選んだインポートの仕方、通った検査。 |

英語の文は変えません。

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）** | 案の訳に直す。英語は変えない |
| b | 今の訳のまま |

推奨の理由: 日本語の文の決まり（主語と動詞を書く、1 つの物を 1 つの語で呼ぶ）に合わせるだけで、AI への答えも画面も変わりません。

回答: 着地が不明。

## ✅ 問 6. 「ファイルの形が合わない」ときの次の一手の文を直すか

RS-25 は、開いたファイルの中身が GRS の形に合わないときの知らせです。お知らせのとおり、GRS で作っていない JSON を開いたときも、この知らせが出るようになります。

今の次の一手は「保存したときのファイルをそのまま開いてください」です。GRS で保存した後に手で直した人には合いますが、GRS で作っていない JSON を開いた人は、GRS で保存したことが無いので、何をすればよいか分かりません。

### 今の文

| | 日本語 | 英語 |
|:---|:---|:---|
| 知らせ | 開いたファイルの中身が、このバージョンのスキーマに合いません | The contents of the file that was read do not match the schema of the running version of GRS. |
| 次の一手 | 保存したときのファイルをそのまま開いてください | Open the file as it was saved. |

### 案の文（次の一手だけを直す）

| | 日本語 | 英語 |
|:---|:---|:---|
| 次の一手 | GRS で保存したファイルを、保存したときのまま開いてください | Open a file that GRS saved, as GRS saved the file. |

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）** | 次の一手を案の文に直す。GRS で作っていない JSON を開いた人も、GRS で保存したファイルが要ると分かる。手で直した人にも、今までどおり合う |
| b | 今の文のまま。GRS で作っていない JSON を開いた人は、次に何をすればよいか分からない |
| c | 「GRS のファイルではない」ことを言う知らせを別に作る。知らせの行と画面の文が 1 つずつ増える（日本語と英語の文と次の一手、計 4 つの文を、もう一度問う） |

推奨の理由: a は文を 1 つ直すだけで、両方の人に合います。c は利用者にいちばん分かりやすいものの、新しい知らせの行と文が要り、β の前の仕事が増えます。

回答:a

## 自由欄

回答:
