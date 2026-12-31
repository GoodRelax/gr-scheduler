BGQA142
# GRS CLI の残りの名と、配るときの文

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

残 0 ✅

裁定の正本: `docs/development-records/rulings.md` の JDG-5038（問 9）・JDG-5049（問 8-2）。残りの問の裁定は、CR-954 の仕様の PR を入れるときに統合役が記録する。

🔄 *問 5-2 と問 9 は決まりました。残るのは問 8-2 だけです。問 8 のご質問に、走らせて確かめた結果で答え、フォルダの許可を取る方式を 3 案で比べました。問 5-2 は、★ のとおりに直した文を見せるだけです。直したい所があれば、自由欄に書いてください。*  
文と名は、今の名（GRS CLI・`grs-cli`）で書いています。BGQA139 で決めた新しい名への置き換えは、CR-952 がまとめて行います。

## 決まったこと

| 問い | 決まったこと | 裁定 |
|:---|:---|:---|
| （前から） | `--dryRun`・`--writerName`・`changedTasks` をそのまま使う | JDG-4945 |
| （前から） | GRS Relay と GRS CLI を 1 つのプラグインで配る。ファイルの名は `gr-scheduler-relay`・`gr-scheduler-cli` にする | BGQA139 |
| 問 1 | 断りの答えは、計画の中身を入れない短いエラーの JSON にする。GRS Relay との差をできるだけ作らない | BGQA142 |
| 問 2 | `fileChanged`・`changedParts`・`outcome`・名の無い 1 つ目の引数は、案の名にする | BGQA142 |
| 問 1-2 | 案 a。GRS CLI の断りを GRS Relay と同じ JSON にそろえ、`refusedBy` の値も `reason` の名も増やさない。GRS Relay は空の `member` を直す | BGQA142 |
| 問 2-2 | 🔄 *案 b。毎回のバックアップに加えて、15 分のうちに残した物が無ければ、日時付きのバックアップを残す。形式を変換するときは必ず残す。名は `計画-auto-bak-20261230-235100.json` の形にする* | BGQA142 |
| 問 2-2 | 🔄 *GRS CLI が消すのは、名が `-auto-bak-年月日-時分秒` の形で、30 日より古く、新しい 10 個に入らず、古い形式でないバックアップだけ。人が作った `-bak-` や `.bak` は消さない* | BGQA142 |
| 問 3 | `grs-cli --version` が `2026.1230.110413 (built 2026-12-30T11:04:13Z)` の形で版を 1 行で返す | BGQA142 |
| 🔄 *問 5-2* | 🔄 *答え「b★参照。」。Node.js が無いとき、Claude は、人の許可を取ってから公式サイトの Node.js をインストールする。README とダウンロードページのバックアップの文から、古い形式のファイルの話を消す* | 🔄 *BGQA142* |
| 問 6 | `pages.yml` に、GRS CLI のファイルを置く 2 行を足す。GRS CLI のコードの PR に入れる | BGQA142 |
| 問 7 | CR-952 で、`pages.yml` の GRS Relay のファイルの名も直す | BGQA142 |
| 🔄 *問 9* | 🔄 *答え「a」。GRS CLI と GRS Relay の両方で、編集や上書き 1 回ごとのバックアップの名を `計画-auto-bak.json` の形に変える。すでにある `.bak` には触らない* | 🔄 *BGQA142* |

## ✅ 問 4-2. ダウンロードページに足す GRS CLI の文（決まった文）

お答え（問 4-2）:

> 上述の通り、-bak を-auto-bakにしろ  GRS CLI は日時付きのバックアップを消さないので、いらなくなったら、あなたが消してください。の部分は30日分しかバックアップしないと書け。

🔄 *お答えのとおり、名を `-auto-bak-` に変え、「30 日分だけ残す」と書きました。新しい 10 個は 30 日を過ぎても残すので、その 1 文も足しました。問 9 のお答えで編集 1 回ごとのバックアップの名を変え、問 5-2 の ★ と同じく、古い形式のファイルの話を消しました。*

ダウンロードページの下の、進んだ人向けの段の次に足す文です。

日本語:

> **ページを開かずに計画を読み書きする（GRS CLI）**
>
> GRS CLI は、GRS のページを開かずに、GRS JSON のファイルを読み、点検し、編集するコマンドラインのプログラムです。AI やスクリプトから計画を更新するときに使います。
>
> Node.js 20.19 以上の 20.x か、22.12 以上が必要です。
>
> 〔ボタン〕grs-cli.mjs をダウンロードする
>
> 使い方は `node grs-cli.mjs --help` で表示します。
>
> ダウンロードした grs-cli.mjs が壊れずに届いたかは、grs-cli.mjs.sha256 で確かめられます。確かめ方は grs-relay.mcpb と同じです。
>
> 🔄 *GRS CLI は、ファイルを編集する前に、元のファイルを同じフォルダに残します（例 `計画-auto-bak.json`）。編集 1 回ごとのバックアップは 1 つだけで、次の編集で置き換わります。*
>
> 🔄 *GRS CLI は、日時を付けたバックアップ（例 `計画-auto-bak-20261230-235100.json`）も同じフォルダに残します。残すのは、初めて編集するときと、前の日時付きのバックアップから 15 分以上たって編集するときです。GRS CLI は、日時付きのバックアップを 30 日分だけ残し、30 日より古い物を次の編集のときに消します。ただし、新しい 10 個は、30 日を過ぎても残します。*
>
> Claude Code か Cowork では、プラグインをインストールすると、GRS Relay と GRS CLI の両方を使えます。

英語:

> **Read and edit a schedule without opening the page (GRS CLI)**
>
> GRS CLI is a command-line program that reads, checks and edits a GRS JSON file without opening the GRS page. Use GRS CLI to update a schedule from an AI app or a script.
>
> GRS CLI needs Node.js 20.19 or later on the 20.x line, or Node.js 22.12 or later.
>
> [Button] Download grs-cli.mjs
>
> `node grs-cli.mjs --help` shows how to use GRS CLI.
>
> Use grs-cli.mjs.sha256 to check that grs-cli.mjs arrived unchanged. The steps are the same as for grs-relay.mcpb.
>
> 🔄 *Before GRS CLI edits a file, GRS CLI keeps the original file in the same folder (for example `plan-auto-bak.json`). GRS CLI keeps only one such backup, and the next edit replaces the backup.*
>
> 🔄 *GRS CLI also keeps dated backups in the same folder (for example `plan-auto-bak-20261230-235100.json`). GRS CLI makes a dated backup at the first edit, and when 15 minutes or more have passed since the last dated backup. GRS CLI keeps dated backups for 30 days and deletes older dated backups at the next edit. The 10 newest dated backups stay after 30 days.*
>
> In Claude Code and Cowork, one plugin installs both GRS Relay and GRS CLI.

## 🔄 *✅ 問 5-2. プラグインの説明と、README に足す GRS CLI の段（決まった文）*

🔄 *お答え（問 5-2）:*

> 🔄 *b★参照。*

> 🔄 *★Node.js が無いとき、Claudeは自動でNodeJSのインストールを試みるのか？ 違えばインストールを試みろ。ただし、ユーザーの許可を取れ。*
> 🔄 *例:*
> 🔄 *「xxx の実行に必要な Node.jsがありません。公式サイトからダウンロードしてインストールしてよいですか？ Yes/No」*

> 🔄 *★β版より前の話はしなくてよい。*

🔄 ***今は、自動で試みません。** Node.js が無い PC と同じ状態で起動すると、GRS Relay も GRS CLI も `node: not found` で止まりました（2026-12-31、Linux）。Claude Code は、GRS Relay が起動しなかったことを Claude に告げますが（[公式の説明](https://code.claude.com/docs/en/mcp)）、インストールを勧める指示は、プラグインのどこにもありません。*

🔄 *お答えのとおり、プラグインのスキル（AI が読む説明書）に、次の手順を書きます。*

1. 🔄 *Claude は、GRS CLI を初めて使う前と、GRS Relay の道具が見つからないときに、Node.js があるかと版を調べます。*
2. 🔄 *無ければ、Claude はあなたに尋ねます。*  
   🔄 *「GRS CLI の実行に必要な Node.js が、この PC にありません。公式サイト（nodejs.org）からダウンロードしてインストールしてよいですか？ はい / いいえ」*  
   🔄 *古ければ、「今の Node.js（版の番号）を、最新の LTS に置き換えてよいですか？ はい / いいえ」と尋ねます。*
3. 🔄 *あなたが「はい」と答えたときだけ、Claude は Node.js の最新の LTS をインストールします。Windows では `winget install --id OpenJS.NodeJS.LTS` を使います。winget は、nodejs.org のインストーラーをダウンロードします（2026-12-31 に winget の登録の内容で確認）。*
4. 🔄 *あなたが「いいえ」と答えたときと、インストールに失敗したときは、Claude はほかの方法を試さず、公式サイトのダウンロードのページを知らせます。*

🔄 *Windows の PC で、Claude がインストールを終える所までは、まだ確かめていません。β の前に確かめます。*

お答え（問 5。5-4 の「AI の会社へ届くもの」の末尾）:

> ★Enterprise版の場合はその契約によります？とか要るやろ。

はい、要ります。Anthropic の公式のページ（<https://code.claude.com/docs/en/data-usage>、2026-12-31 に確認）は、次のように書いています。

- Team・Enterprise・API の契約では、会社が学習への提供を選ばない限り、Anthropic は Claude Code へ送られた中身を学習に使わない。標準の保存の期間は 30 日。
- 個人のプラン（Free・Pro・Max・Ultra）では、学習に使うかを利用者が設定で選ぶ。保存の期間は、使ってよいと選べば 5 年、選ばなければ 30 日。

日数と条件は変わることがあるので、文には入れず、「契約と設定で決まる」ことを書きます。README には、公式のページのアドレスも書きます。GRS Relay の説明にも同じ「AI の会社へ届くもの」の文があるので、同じ文を GRS Relay の段にも足してそろえます（5-5）。ダウンロードページの GRS Relay の段にも足します。  
🔄 *5-1 の末尾の文、5-3 の末尾の文、5-6 を足し、5-4 のバックアップの文を直しました。5-2 と 5-5 は変えていません。*

🔄 *プラグインに GRS CLI が入るので、次の 6 つの文を直します。今の文は GRS Relay だけを説明しています。*

**5-1. スキルの説明**（英語だけ。AI は、説明の文だけを見て GRS CLI を使うかを決めます）

> 🔄 *Read, check, edit, compare and export GoodRelax Scheduler (GRS) schedule files (GRS JSON) with GRS CLI. Use this skill when the schedule is a file and no GRS page has the file open. When a GRS page has the schedule open, use the GRS Relay tools instead. Also use this skill when the GRS Relay tools are missing, because Node.js may not be installed on the PC.*

**5-2. プラグインの説明**（英語だけ。Claude のプラグインの一覧に出ます。`plugin.json` と `marketplace.json` に同じ文を書きます）

> Read and edit GoodRelax Scheduler (GRS) schedules with an AI app. GRS Relay is an MCP server that carries each tool call to the GRS page that you have open. GRS CLI reads and edits GRS JSON files on your PC when no GRS page has the file open.

**5-3. README の Node.js の文**（今は「Node.js 18 以降」。GRS CLI には足りません）

> 🔄 *日本語: プラグインは、PC にインストールした Node.js で動きます。Node.js 20.19 以上の 20.x か、22.12 以上が必要です。Node.js が無いか古いとき、Claude は、Node.js を公式サイトからダウンロードしてインストールしてよいかを、あなたに尋ねます。Claude がインストールするのは、あなたが「はい」と答えたときだけです。*
>
> 🔄 *英語: The plugin runs on the Node.js installed on your PC. The plugin needs Node.js 20.19 or later on the 20.x line, or Node.js 22.12 or later. If Node.js is missing or too old, Claude asks you whether Claude may download Node.js from the official site and install Node.js. Claude installs Node.js only after you answer Yes.*

**5-4. README の GRS CLI の段**（新しい段）

今の README には「GRS Relay がファイルを書くのは、保存先のフォルダの中だけです」とあります。GRS CLI は、どのフォルダの計画のファイルも書き換えるので、書かないと利用者が誤解します。

日本語:

> **GRS CLI がすること**
>
> GRS CLI は、GRS のページを開かずに、PC の中の GRS JSON のファイルを読み、点検し、編集するプログラムです。GRS のページで開いていないスケジュールを扱うとき、Claude は GRS CLI を使います。
>
> - **書く場所:** GRS CLI は、Claude が指定したスケジュールのファイルを、どのフォルダにあっても書き換えます。「保存先のフォルダ」と「上書きの前に確認」の設定は、GRS Relay だけに効き、GRS CLI には効きません。書いている間だけ、GRS CLI は同じフォルダに一時ファイル（`.tmp`）を作ります。
> - 🔄 ***バックアップ:** GRS CLI は、編集する前のファイルを、同じフォルダに 1 つ残します（例 `計画-auto-bak.json`）。初めて編集するときと、前の日時付きのバックアップから 15 分以上たって編集するときは、日時を付けたバックアップ（例 `計画-auto-bak-20261230-235100.json`）も残します。GRS CLI は、日時付きのバックアップを 30 日分だけ残し、30 日より古い物を次の編集のときに消します。ただし、新しい 10 個は、30 日を過ぎても残します。GRS CLI が消すのは、名前に `-auto-bak-` と日時が付いたファイルだけです。あなたが別の名前で作ったバックアップは、GRS CLI は消しません。*
> - **エクスポート:** GRS CLI は、GRS CLI を起動したフォルダの中にだけ、エクスポートしたファイルを書きます。
> - **外への接続:** GRS CLI は、ネットワークに接続せず、ほかのプログラムも起動しません。
> - **AI の会社へ届くもの:** GRS CLI が Claude へ渡したスケジュールの中身は、GRS Relay のときと同じく、会話の一部として Anthropic へ届きます。中身を保存する期間と、モデルの学習に使うかどうかは、あなたの Claude の契約と設定で決まります。Team や Enterprise の契約と個人のプランでは、扱いが違います。詳しくは <https://code.claude.com/docs/en/data-usage> を見てください。

英語:

> **What GRS CLI does**
>
> GRS CLI is a program that reads, checks and edits GRS JSON files on your PC without opening the GRS page. Claude uses GRS CLI for a schedule that no GRS page has open.
>
> - **Where GRS CLI writes:** GRS CLI edits the schedule file that Claude names, in any folder. The settings "Save folder" and "Confirm before overwrite" apply only to GRS Relay, not to GRS CLI. While GRS CLI writes, GRS CLI keeps a temporary file (`.tmp`) in the same folder.
> - 🔄 ***Backup:** Before an edit, GRS CLI keeps the original file in the same folder (for example `plan-auto-bak.json`). GRS CLI also keeps a dated backup (for example `plan-auto-bak-20261230-235100.json`) at the first edit, and when 15 minutes or more have passed since the last dated backup. GRS CLI keeps dated backups for 30 days and deletes older dated backups at the next edit. The 10 newest dated backups stay after 30 days. GRS CLI deletes only files that have `-auto-bak-` and a date and time in the name. GRS CLI does not delete a backup that you made under another name.*
> - **Exports:** GRS CLI writes exported files only inside the folder where GRS CLI starts.
> - **Connections out:** GRS CLI connects to no network and starts no other program.
> - **What reaches the AI company:** The schedule contents that GRS CLI hands to Claude become part of your conversation and reach Anthropic, in the same way as with GRS Relay. Your Claude plan or contract and your settings decide how long the contents are kept and whether the contents are used to train models. Team and Enterprise contracts differ from personal plans. See <https://code.claude.com/docs/en/data-usage>.

**5-5. GRS Relay の「AI の会社へ届くもの」の末尾に足す文**

README（GRS Relay の段）:

> 日本語: 中身を保存する期間と、モデルの学習に使うかどうかは、あなたの Claude の契約と設定で決まります。Team や Enterprise の契約と個人のプランでは、扱いが違います。詳しくは <https://code.claude.com/docs/en/data-usage> を見てください。
>
> 英語: Your Claude plan or contract and your settings decide how long the contents are kept and whether the contents are used to train models. Team and Enterprise contracts differ from personal plans. See <https://code.claude.com/docs/en/data-usage>.

ダウンロードページ（GRS Relay の段）。公式のページは Claude Code の説明で、ダウンロードページは Claude Desktop の利用者が読むので、アドレスは入れません:

> 日本語: 中身を保存する期間と、モデルの学習に使うかどうかは、あなたの Claude の契約と設定で決まります。Team や Enterprise の契約と個人のプランでは、扱いが違います。
>
> 英語: Your Claude plan or contract and your settings decide how long the contents are kept and whether the contents are used to train models. Team and Enterprise contracts differ from personal plans.

🔄 ***5-6. プラグインの一覧（マーケットプレース）の説明**（英語だけ。今は「GRS Relay: the MCP server of GoodRelax Scheduler (GRS) for Claude Code and Cowork.」で、GRS CLI に触れていません）*

> 🔄 *GoodRelax Scheduler (GRS) for Claude Code and Cowork: GRS Relay and GRS CLI in one plugin.*

## 🔄 *✅ 問 8-2. 任意のフォルダに GRS Relay が保存できるように、許可をどう取るか*

🔄 *お答え（問 8）:*

> 🔄 *質問*
> 1. 🔄 *任意のフォルダからClaudeCodeを使っているとき、GRS CLI, GRS Relayを使ったらどうなるのか？*
>  2. 🔄 *任意のフォルダに保存したGRS JSONをGRSで読んだとき、GRS Relay, GRS CLIを使えるのか？*
>     🔄 *※任意のフォルダを使えないならダメ。 GRSかClaude側からこのフォルダをGRSで使ってよいか？ の許可を取る方式を考えろ。*

🔄 ***ご質問 1 の答え: 読むことと編集することは、どのフォルダでもできます。GRS Relay がファイルを保存できるのは、設定の「保存先のフォルダ」1 つの中だけです。** 初めの設定は `ドキュメント/GRS` で、人は設定で別のフォルダに変えられます。選んだフォルダの下のフォルダにも保存できます。*

| 🔄 *すること* | 🔄 *GRS CLI* | 🔄 *GRS Relay* |
|:---|:---|:---|
| 🔄 *計画を読む・編集する* | 🔄 *できる。どのフォルダのファイルでも、元のファイルを書き換える* | 🔄 *できる。GRS のページで開いた計画を編集する。元のファイルに書くのは、人が GRS のページで保存したとき* |
| 🔄 *ファイルを書き出す* | 🔄 *GRS CLI を起動したフォルダの中だけにできる* | 🔄 *設定の保存先のフォルダの中だけにできる。Claude Code を開いたフォルダを渡しても、`badFileName` で断る* |

🔄 ***ご質問 2 の答え: どちらも使えます。** `仕事/案件A/計画.json` を GRS のページで開き、次の順に走らせました。*

1. 🔄 *AI の代わりのプログラムが、GRS Relay で計画を編集しました。続けて、人の代わりのプログラムが GRS のページで Ctrl+S を押すと、`仕事/案件A/計画.json` に編集が入りました。*
2. 🔄 *続けて GRS CLI が、別のフォルダから同じ `計画.json` を編集しました。AI の代わりのプログラムが GRS Relay でファイルを開き直すと、GRS のページに GRS CLI の編集が出ました。*

🔄 *できなかったのは、GRS Relay から `仕事/案件A` に保存することだけです。もう 1 つ、まぎらわしい動きがありました。AI が GRS Relay で、名だけ（`計画.json`）で書き出すと、`仕事/案件A/計画.json` は変わらず、`ドキュメント/GRS/計画.json` という 2 つ目の計画ができます。*

🔄 *確かめ方: 2026-12-31 に Linux で、GRS Relay・GRS CLI・GRS のページを走らせました。Claude Code の代わりに、GRS Relay の道具を呼ぶプログラムを使いました。ブラウザーのファイルの選択画面も、代わりのプログラムで済ませました。Windows の PC と、本物の Claude Code では確かめていません。*

🔄 ***許可を取る方式の 3 案。** Claude Code には、使える仕組みが 2 つあります。*

- 🔄 *Claude Code は、人が開いたフォルダと、人が `/add-dir` で足したフォルダを、GRS Relay のようなプログラムに知らせます（[公式の変更の記録](https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md)の 2.1.203）。*
- 🔄 *Claude Code は、プログラムからの問いを、人に直接見せる画面を持ちます（同じ記録の 2.1.76）。答えは、AI を通らずに、問いを出したプログラムへ届きます。*

|  | 🔄 *a. Claude Code の画面で聞く* | 🔄 *b. GRS のページで聞く* | 🔄 *c. 聞かずに、開いたフォルダだけ足す* |
|:---|:---|:---|:---|
| 🔄 *Claude Code を開いたフォルダに保存する* | 🔄 *聞かない。人が選んで開いたフォルダなので、許可済みとみなす* | 🔄 *1 回だけ聞く* | 🔄 *聞かない* |
| 🔄 *ほかのフォルダに保存する* | 🔄 *1 回だけ聞く* | 🔄 *1 回だけ聞く* | 🔄 *断る。人が `/add-dir <フォルダ>` を打つと保存できる* |
| 🔄 *問いの文* | 🔄 *「GRS Relay が 仕事\案件A に保存してよいですか？」 いつもよい / 今回だけ / いいえ* | 🔄 *a と同じ* | 🔄 *問いは無い* |
| 🔄 *覚える・取り消す* | 🔄 *「いつもよい」のフォルダを、GRS Relay が PC の中の一覧のファイルに覚える。一覧から行を消すと取り消せる* | 🔄 *a と同じ* | 🔄 *GRS Relay は覚えない。`/add-dir` のときに「覚える」を選ぶと、Claude Code の設定が覚える* |
| 🔄 *AI や Web ページが、勝手に許可できるか* | 🔄 *GRS Relay を通しては、できない。ただし、人が Claude Code に自動で答える仕掛け（Elicitation フック）を入れると、問いの画面は出ない* | 🔄 *GRS Relay を通しては、できない。ただし、GRS Relay が配ったページの答えだけを受ける守りが要る* | 🔄 *GRS Relay を通しては、できない。`/add-dir` は人が打つ* |
| 🔄 *Claude Code で使えるか* | 🔄 *ターミナルでは使える（公式の説明）。VS Code とデスクトップアプリの Code タブは、手元の PC で確かめる* | 🔄 *使える* | 🔄 *使える* |
| 🔄 *Claude Desktop（grs-relay.mcpb）で使えるか* | 🔄 *わからない。問いの画面に対応するかは、公式の文書に見つからなかった。対応しなければ、保存先は今と同じく、設定の 1 つのフォルダ* | 🔄 *使える。GRS のページは、書き出すときに必ずつながっている* | 🔄 *使えない。保存先は今と同じく、設定の 1 つのフォルダ* |
| 🔄 *直す所* | 🔄 *GRS Relay だけ* | 🔄 *GRS Relay と GRS のページ（問いの画面、日英の文、GRS Relay との通信）* | 🔄 *GRS Relay だけ。a より少ない* |
| 🔄 *β に間に合うか（推測）* | 🔄 *間に合う* | 🔄 *画面と文の確かめが増えるので、β が遅れるおそれがある* | 🔄 *間に合う* |

🔄 ***どの案でも同じこと:***

- 🔄 *名だけを渡したときの保存先は、今と同じ、設定の保存先のフォルダ（初めは `ドキュメント/GRS`）です。フォルダを含む全部のパスを渡したときに、許可を調べます。*
- 🔄 *既にあるファイルを置き換える前に、AI が人に確かめます。置き換える前のファイルは `-auto-bak` の名で残ります。*
- 🔄 *GRS CLI は、全部のパスを渡せば、どのフォルダにも書き出せるようにします。Claude Code が手動のモードのとき、Claude Code は GRS CLI を走らせる前に人に聞くので、Claude Code の問いが許可を兼ねます。自動のモードのときと、人が「次から聞かない」を選んだときは、聞きません。問 5-2 の 5-4 の「エクスポート」の文は、「GRS CLI は、Claude が指定したフォルダに、エクスポートしたファイルを書きます。」に変えます。*
- 🔄 *AI が、GRS のページで開いた計画と同じ名で書き出すときは、2 つ目の計画ができることを先に人に告げるよう、道具の説明に書きます。*

🔄 ***どの案でも守れないこと:** 人が AI に、PC のファイルの書き換えを許すと、AI は許可の一覧のファイルや Claude Code の設定も書き換えられます。GRS Relay だけでは防げません。*

🔄 ***a と c で気をつけること:** ホームのフォルダで Claude Code を開くと、GRS Relay は、ホームの下のどこにでも、聞かずに保存できるようになります。README に書きます。*

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）** | 🔄 ***Claude Code を開いたフォルダには聞かずに保存し、ほかのフォルダは Claude Code の画面が 1 回だけ聞く。Claude Code では、ふだんの手間は 0 回で、任意のフォルダを使える。直すのは GRS Relay だけで済む。作る前に、手元の PC の Claude Code と Claude Desktop で、問いの画面が出るかを確かめる。Claude Desktop で出なければ、β の Claude Desktop では設定の 1 つのフォルダのままにし、b を β の後に足す。Claude Code でも出なければ、c を β に入れ、b を β の後に足す*** |
| b | 🔄 *GRS のページが 1 回だけ聞く。Claude Desktop でも、任意のフォルダを使える。β より前に、画面と文を作って確かめる* |
| c | 🔄 *聞く画面は作らず、Claude Code を開いたフォルダと `/add-dir` のフォルダだけを足す* |

回答:a

## 自由欄

回答:
