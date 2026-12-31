BGQA150
# GRS Relay がフォルダの許可を取るときの、画面の文・覚えるファイル・README の文

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

残 0 ✅

裁定の正本: `docs/development-records/rulings.md` の JDG-5077〜JDG-5079（2026-12-31、統合役が記録した）。例のパスの途中の字は、公開の前の点検に合わせて、統合役が `...` に替えた。問いと答えの、ほかの字は替えていない。

作成 2026-12-31（Designer の席）。BGQA142 の問 8-2 のお答え「a」を仕様に書いたときに、票に無かった文と名だけを問います。GRS Relay はまだこの動きを持っていません。問いの画面が本物の Claude Code と Claude Desktop に出るかも、まだ確かめていません。

## 決まったこと

| 問い | 決まったこと | 裁定 |
|:---|:---|:---|
| 保存の許可の取り方 | GRS Relay は、Claude Code を開いたフォルダには聞かずに保存する。ほかのフォルダに保存する前に、Claude Code の画面で 1 回だけ聞く | BGQA142 の問 8-2 |
| 問いの日本語の文 | GRS Relay が C:\...\案件A に保存してよいですか？ | BGQA142 の問 8-2 |
| 日本語の選択 | いつもよい / 今回だけ / いいえ | BGQA142 の問 8-2 |
| 問いを出せないアプリ | 設定の「保存先のフォルダ」の中だけに保存する | BGQA142 の問 8-2 |
| 許可の取り消し | 覚えたファイルから、フォルダの行を消す | BGQA142 の問 8-2 |

## ✅ 問 1. 問いの画面の文と、「いつもよい」が効く範囲

**場面:** Claude が、Claude Code で開いていないフォルダに、スケジュールを保存しようとしたとき。Claude Code の画面に、次の問いが出ます。枠や並びは Claude Code が決めるので、GRS が決められるのは文だけです。

| 所 | 日本語 | 英語 |
|:---|:---|:---|
| 問いの文（日本語は決定済み） | GRS Relay が C:\...\案件A に保存してよいですか？ | May GRS Relay save files in C:\...\ProjectA? |
| 答えの欄の見出し | 答え | Answer |
| 答えの欄の説明 | 「いつもよい」を選ぶと、GRS Relay は、次から、C:\...\案件A と、中のフォルダに、聞かずに保存します。 | If you choose Always, GRS Relay saves in C:\...\ProjectA and all subfolders without asking again. |
| 選択（日本語は決定済み） | いつもよい / 今回だけ / いいえ | Always / Once / No |

- OS の言語が日本語なら日本語の文を、ほかの言語なら英語の文を出します。GRS Relay は、Claude Code の表示の言語を知ることができません。
- 「今回だけ」は、1 回の保存だけに効きます。「いいえ」は覚えないので、次に保存するときは、もう 1 度聞きます。

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）** | **上の表の文にする。「いつもよい」は、中のフォルダにも効く。設定の「保存先のフォルダ」と `/add-dir` のフォルダも、中のフォルダを含むので、そろう** |
| b | 「いつもよい」は、聞いたフォルダだけに効く。中のフォルダに保存するときは、フォルダごとに 1 回ずつ聞く。答えの欄の説明の「と、中のフォルダ」「and all subfolders」を消す |

回答:a

## ✅ 問 2. 「いつもよい」のフォルダを覚えるファイルの名と場所

**場面:** 人が許可を取り消したいとき。ファイルをメモ帳で開き、フォルダの行を消して保存します。GRS Relay は保存のたびにファイルを読むので、次の保存から効きます。

案のファイル（Windows では `C:\Users\<name>\.gr-scheduler\allowed-save-folders.txt`）の中身:

```text
# GRS Relay は、一覧のフォルダと、一覧のフォルダの中のフォルダに、聞かずに保存します。許可を取り消すには、フォルダの行を消してください。
# GRS Relay saves without asking in the folders on the list and in all subfolders. To take back a permission, delete the line of the folder.
C:\...\案件A
D:\...\工程表
```

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）** | **ホームのフォルダの `.gr-scheduler/allowed-save-folders.txt`。1 行に 1 つのフォルダを書くので、行を消すだけで済む。フォルダの名に GRS Relay の名を入れないので、GRS Relay の名を変えても、場所は変わらない** |
| b | 同じ場所の `allowed-save-folders.json`。形はほかの設定のファイルに近い。行を消した後に `,` が残ると、GRS Relay はファイルを読めず、許可したフォルダでも、もう 1 度聞く |

回答:a  ※念確: C:\Users\<name>\.gr-scheduler\  ってアクセスできるの？  GRS Relayをインストールしたフォルダに置かなくていいの？  C:\Users\<name>\.gr-scheduler\に他に置くものって何？ これって業界の慣習に合ってる？ 

## ✅ 問 3. README・設定の説明・断りの文

**場面:** 今の README と設定の説明は「保存先のフォルダの中にだけ保存する」と言うので、新しい動きと合いません。次の 5 か所を替えます。

**3-1. README の設定の表の「保存先のフォルダ」**

| | 日本語 | 英語 |
|:---|:---|:---|
| 今 | Claude は、このフォルダの中にだけファイルを保存します。最初の保存のときに GRS Relay がフォルダを作ります。 | Claude saves files only inside this folder. GRS Relay makes the folder on the first save. |
| 案 | Claude がファイルの名だけを指定すると、GRS Relay は、保存先のフォルダにファイルを保存します。最初の保存のときに GRS Relay がフォルダを作ります。 | When Claude gives only a file name, GRS Relay saves the file in the save folder. GRS Relay makes the folder on the first save. |

**3-2. README の「ファイル」の段**（今は「GRS Relay がファイルを書くのは、保存先のフォルダの中だけです。…」。次の 2 段に替える）

日本語:

> - **保存する場所:** GRS Relay は、保存先のフォルダ、Claude Code を開いたフォルダ、`/add-dir` で足したフォルダと、それぞれの中のフォルダに、聞かずに保存します。ほかのフォルダに保存する前に、GRS Relay は、保存してよいかを Claude Code の画面であなたに尋ねます。「いつもよい」を選んだフォルダは、ホームのフォルダの `.gr-scheduler/allowed-save-folders.txt` に残ります。許可を取り消すには、フォルダの行を消してください。ホームのフォルダで Claude Code を開くと、GRS Relay は、ホームのフォルダの中のどのフォルダにも、聞かずに保存します。
> - **ファイル:** GRS Relay が書くのは、Claude が保存するファイル、置き換える前のファイル（名前に -auto-bak が付く。例 計画-auto-bak.json）、保存の途中の一時ファイル（.tmp）、許可したフォルダの一覧です。保存するフォルダが無いときは、GRS Relay がフォルダを作ります。GRS Relay が中身を読む PC のファイルは、許可したフォルダの一覧だけです。GRS のページとスキーマは `server/grs-relay.mjs` の中に入っています。

英語（意味は日本語と同じ）:

> - **Where GRS Relay saves:** GRS Relay saves without asking in the save folder, in the folder where you opened Claude Code, in the folders you added with `/add-dir`, and in all subfolders. Before GRS Relay saves in any other folder, GRS Relay asks you on the Claude Code screen. GRS Relay keeps the folders for which you choose Always in `.gr-scheduler/allowed-save-folders.txt` in your home folder. To take back a permission, delete the line of the folder. If you open Claude Code in your home folder, GRS Relay saves without asking in every folder inside your home folder.
> - **Files:** GRS Relay writes the file that Claude saves, the previous version with -auto-bak added to the name (for example plan-auto-bak.json), a temporary .tmp file during the save, and the list of allowed folders. GRS Relay makes the folder of the file when the folder is missing. The list of allowed folders is the only file on your PC whose contents GRS Relay reads. The GRS page and the schemas are built into `server/grs-relay.mjs`.

**3-3. README の GRS CLI の「エクスポート」**（日本語は BGQA142 で決定済み）

> 日本語: GRS CLI は、Claude が指定したフォルダに、エクスポートしたファイルを書きます。
>
> 英語: GRS CLI writes exported files in the folder that Claude names.

**3-4. Claude Desktop の拡張機能と、Claude Code のプラグインの、設定「Save folder」の説明**（英語だけ）

| | 英語 | 日本語の訳 |
|:---|:---|:---|
| 今 | The AI saves files only inside this folder. It is made on the first save. | AI は、このフォルダの中にだけファイルを保存する。フォルダは最初の保存のときにできる。 |
| 案 | GRS Relay saves a file here when the AI gives only a file name. GRS Relay makes the folder on the first save. | AI がファイルの名だけを指定すると、GRS Relay はここにファイルを保存する。最初の保存のときに GRS Relay がフォルダを作る。 |

**3-5. 断りの文**（英語だけ。Claude が読み、あなたに言い換えて伝える文）

| いつ | 英語 | 日本語の訳 |
|:---|:---|:---|
| あなたが「いいえ」を選んだとき、問いを閉じたとき、問いの画面が出ずに終わったとき | GRS Relay did not get permission from the person to save files in C:\...\ProjectA. GRS Relay saved nothing. Do not try C:\...\ProjectA again unless the person asks you to. To save in the save folder of the relay's settings, pass a file name without a folder. | GRS Relay は、C:\...\ProjectA に保存する許可を、人から得られなかった。GRS Relay は何も保存しなかった。人に頼まれない限り、C:\...\ProjectA にもう 1 度保存しようとしないこと。設定の保存先のフォルダに保存するには、フォルダを付けずにファイルの名を渡すこと。 |
| アプリが問いを出せないとき | GRS Relay has no permission to save files in C:\...\ProjectA, and the AI app cannot show the person the question from GRS Relay. GRS Relay saved nothing. To save in the save folder of the relay's settings, pass a file name without a folder. To save in C:\...\ProjectA, the person can choose C:\...\ProjectA as the save folder in the relay's settings, or save with Save As on the GRS page. | GRS Relay は C:\...\ProjectA に保存する許可を持たず、AI のアプリは GRS Relay の問いを人に見せられない。GRS Relay は何も保存しなかった。設定の保存先のフォルダに保存するには、フォルダを付けずにファイルの名を渡すこと。C:\...\ProjectA に保存するには、人が、設定の保存先のフォルダに C:\...\ProjectA を選ぶか、GRS のページの「別名で保存」で保存する。 |

ダウンロードページは Claude Desktop の人が読むページなので、問いの画面が Claude Desktop に出るかを確かめてから決めます。出なければ、今の文のままで正しいので、直しません。

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）** | **5 か所とも、案の文にする。新しい動きと、ホームのフォルダで開いたときの注意を、README が正しく伝える** |
| b | 直したい所がある。直す文を、下の「回答:」に書く |

回答:a

## 自由欄

回答:
