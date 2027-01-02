# GoodRelax Scheduler

GoodRelax Scheduler Relay を使うと、GoodRelax Scheduler（GRS）のページで開いているスケジュールを、Claude が読んだり直したりできます。
GRS は、1 つの HTML ファイルで動くガントチャートのスケジューラです: <https://goodrelax.github.io/gr-scheduler/>。
GoodRelax Scheduler Relay は、GRS のページをあなたの PC（127.0.0.1）で提供し、Claude からの道具の呼び出しを GRS のページへ中継します。
スケジュールの唯一の写しは GRS のページが持ちます。GoodRelax Scheduler Relay は写しを持ちません。

版 2027.102.14341（ビルド 2027-01-02T01:43:41Z）。English: [README.md](README.md)。

## GoodRelax Scheduler Relay が動く場所

| Claude の場所 | GoodRelax Scheduler Relay |
|---|---|
| Claude Code（ターミナル・IDE の拡張機能・デスクトップアプリの Code タブ） | 動きます |
| Claude Desktop のチャット（Cowork を含む） | プラグインの代わりに、[ダウンロードページ](https://goodrelax.github.io/gr-scheduler/download/)の gr-scheduler-relay.mcpb を使ってください |
| claude.ai とモバイルアプリ | 動きません（claude.ai とモバイルアプリは、PC のプログラムを起動しません） |

プラグインは、PC にインストールした Node.js で動きます。Node.js 20.19 以上の 20.x か、22.12 以上が必要です。Node.js が無いか古いとき、Claude は、Node.js を公式サイトからダウンロードしてインストールしてよいかを、あなたに尋ねます。Claude がインストールするのは、あなたが「はい」と答えたときだけです。

## インストール

Claude Code で、次の 2 つのコマンドを実行します。

```text
/plugin marketplace add GoodRelax/gr-scheduler
/plugin install gr-scheduler@gr-scheduler
```

そのあと、新しいセッションを始めるか、`/reload-plugins` を実行します。

## GRS のページをつなぐ

1. GRS のページのアドレスを Claude に尋ねます。Claude は道具 readPageUrl を呼び、アドレス（`http://127.0.0.1:<ポート>/#...`）を示します。アドレスは GoodRelax Scheduler Relay が起動するたびに変わります。
2. アドレスの全体を、`#` の後ろも含めて、ブラウザーで開きます。Claude が既定のブラウザーでアドレスを開くこともできます。
3. その GRS のページでスケジュールを開き、ページのヘッダーの Agent API ボタンを押します。

ほかのブラウザーのタブで開いているスケジュールは、GoodRelax Scheduler Relay に届きません。手順 1 のアドレスの GRS のページで、ファイルを開き直してください。

## 設定

| 設定 | 既定 | 意味 |
|---|---|---|
| 保存先のフォルダ（`saveFolder`） | 空: ホームのフォルダの中の `Documents/GRS` フォルダ | Claude がファイルの名だけを指定すると、GoodRelax Scheduler Relay は、保存先のフォルダにファイルを保存します。最初の保存のときに GoodRelax Scheduler Relay がフォルダを作ります。 |
| 上書きの前に確認（`confirmsBeforeOverwrite`） | true | Claude があなたに尋ねるまで、GoodRelax Scheduler Relay は既にあるファイルの置き換えを断ります。どちらの場合も、古いファイルは、同じフォルダに、名前に -auto-bak を付けて（例 計画-auto-bak.json）残ります。 |

プラグインを有効にするとき、Claude Code が設定を尋ねます。Claude は、どちらの設定も変えられません。

## GoodRelax Scheduler Relay がすること・送るもの・送らないもの

下の事実は、どれも GoodRelax Scheduler Relay のソースコードから書いたもので、あなた自身で確かめられます。

- **起動:** Claude が、GoodRelax Scheduler Relay をあなたの PC の Node.js のプログラムとして起動し（`node server/gr-scheduler-relay.mjs`）、標準入力と標準出力で GoodRelax Scheduler Relay とやり取りします。Claude が標準入力を閉じると、GoodRelax Scheduler Relay は終了します。
- **待ち受け:** GoodRelax Scheduler Relay は 127.0.0.1（あなたの PC）でだけ接続を待ち受けます。ポート番号は空いている番号で、起動のたびに変わります。GoodRelax Scheduler Relay が出すのはアドレス `/` の GRS のページだけで、GoodRelax Scheduler Relay が接続するのは、起動ごとの秘密の鍵を示した GRS のページだけです。
- **外への接続:** GoodRelax Scheduler Relay は、あなたが選ぶか許したネットワークのフォルダにファイルを保存するときを除いて、インターネットにも、ほかのコンピューターにも接続しません。GoodRelax Scheduler Relay が使う Node.js のモジュールは、http（サーバーの側だけ。PC の中の Web サーバーに使う）・fs（ファイル）・crypto（秘密の鍵）・os・path・url（フォルダのパス）・child_process（ブラウザーの起動）だけです。
- **GRS のページ:** GRS のページの Content-Security-Policy は、GRS のページが接続できる先を、GRS のページを出したアドレスと 127.0.0.1 だけに限ります。
- **保存する場所:** GoodRelax Scheduler Relay は、保存先のフォルダ、Claude Code を開いたフォルダ、Claude Code に足したフォルダ（`/add-dir`・`--add-dir`・Claude Code の設定の `additionalDirectories`）と、それぞれの中のフォルダに、聞かずに保存します。ほかのフォルダに保存する前に、GoodRelax Scheduler Relay は、保存してよいかを Claude Code の画面であなたに尋ねます。「いつもよい」を選んだフォルダは、ホームのフォルダの `.gr-scheduler/allowed-save-folders.txt` に残ります。許可を取り消すには、フォルダの行を消してください。ホームのフォルダで Claude Code を開くか、ホームのフォルダかドライブの一番上に「いつもよい」を選ぶと、GoodRelax Scheduler Relay は、中のどのフォルダにも、聞かずに保存します。問いを画面に出せない AI のアプリでは、GoodRelax Scheduler Relay は、保存先のフォルダの中にだけ保存します。
- **ファイル:** GoodRelax Scheduler Relay が書くのは、Claude が保存するファイル、置き換える前のファイル（名前に -auto-bak が付く。例 計画-auto-bak.json）、保存の途中の一時ファイル（.tmp）、許可したフォルダの一覧です。保存するフォルダが無いときは、GoodRelax Scheduler Relay がフォルダを作ります。GoodRelax Scheduler Relay が中身を読む PC のファイルは、許可したフォルダの一覧だけです。GRS のページとスキーマは `server/gr-scheduler-relay.mjs` の中に入っています。
- **ほかのプログラム:** GoodRelax Scheduler Relay がほかのプログラムを起動するのは、GRS のページをブラウザーで開くよう Claude が頼んだときだけです。Windows では rundll32.exe、macOS では open が、GRS のページのアドレスを既定のブラウザーへ渡します。
- **GoodRelax Scheduler Relay が Claude へ渡すもの:** GoodRelax Scheduler Relay は、Claude が頼んだ答え（スケジュールの中身・検索の結果・遅延診断のレポート・エクスポートしたスケジュール）を Claude へ渡します。
- **AI の会社へ届くもの:** GoodRelax Scheduler Relay が Claude へ渡した中身は、会話の一部になります。Claude は、Claude が読んだスケジュールの中身を、あなたが打った文と同じように、Claude を運営する会社の Anthropic へ送ります。会話に貼ってもよいスケジュールだけを Claude に読ませてください。中身を保存する期間と、モデルの学習に使うかどうかは、あなたの Claude の契約と設定で決まります。Team や Enterprise の契約と個人のプランでは、扱いが違います。詳しくは <https://code.claude.com/docs/en/data-usage> を見てください。

## GoodRelax Scheduler Command Line Interface がすること

GoodRelax Scheduler Command Line Interface は、GRS のページを開かずに、PC の中の GRS JSON のファイルを読み、点検し、編集するプログラムです。GRS のページで開いていないスケジュールを扱うとき、Claude は GoodRelax Scheduler Command Line Interface を使います。

- **書く場所:** GoodRelax Scheduler Command Line Interface は、Claude が指定したスケジュールのファイルを、どのフォルダにあっても書き換えます。「保存先のフォルダ」と「上書きの前に確認」の設定は、GoodRelax Scheduler Relay だけに効き、GoodRelax Scheduler Command Line Interface には効きません。書いている間だけ、GoodRelax Scheduler Command Line Interface は同じフォルダに一時ファイル（`.tmp`）を作ります。
- **バックアップ:** GoodRelax Scheduler Command Line Interface は、編集する前のファイルを、同じフォルダに 1 つ残します（例 `計画-auto-bak.json`）。初めて編集するときと、前の日時付きのバックアップから 15 分以上たって編集するときと、タスクかタスクグループを消す編集のときは、日時を付けたバックアップ（例 `計画-auto-bak-20261230-235100.json`）も残します。GoodRelax Scheduler Command Line Interface は、日時付きのバックアップを 30 日分だけ残し、30 日より古い物を次の編集のときに消します。ただし、新しい 10 個は、30 日を過ぎても残します。GoodRelax Scheduler Command Line Interface が消すのは、名前に `-auto-bak-` と日時が付いたファイルだけです。あなたが別の名前で作ったバックアップは、GoodRelax Scheduler Command Line Interface は消しません。
- **エクスポート:** GoodRelax Scheduler Command Line Interface は、Claude が指定したフォルダに、エクスポートしたファイルを書きます。
- **外への接続:** GoodRelax Scheduler Command Line Interface は、ネットワークに接続せず、ほかのプログラムも起動しません。
- **AI の会社へ届くもの:** GoodRelax Scheduler Command Line Interface が Claude へ渡したスケジュールの中身は、GoodRelax Scheduler Relay のときと同じく、会話の一部として Anthropic へ届きます。中身を保存する期間と、モデルの学習に使うかどうかは、あなたの Claude の契約と設定で決まります。Team や Enterprise の契約と個人のプランでは、扱いが違います。詳しくは <https://code.claude.com/docs/en/data-usage> を見てください。

## このフォルダの中身

| ファイル | 中身 |
|---|---|
| `.claude-plugin/plugin.json` | プラグインのマニフェスト |
| `.mcp.json` | MCP サーバーの起動: `node ${CLAUDE_PLUGIN_ROOT}/server/gr-scheduler-relay.mjs` |
| `server/gr-scheduler-relay.mjs` | MCP サーバー。同じ版の gr-scheduler-relay.mcpb の中の `server/gr-scheduler-relay.mjs` と同じバイト列です。GRS のページ（1 つの HTML ファイル）を base64 の文字列として、2 つの JSON スキーマを文字列として、中に持ちます |
| `cli/gr-scheduler-cli.mjs` | GoodRelax Scheduler Command Line Interface。[ダウンロードページ](https://goodrelax.github.io/gr-scheduler/download/) の同じ版の gr-scheduler-cli.mjs と同じバイト列です |
| `skills/gr-scheduler-cli/SKILL.md` | GoodRelax Scheduler Command Line Interface をいつ、どう使うかを Claude に教えるスキル |
| `LICENSE`・`NOTICE` | Apache License 2.0 |

`server/gr-scheduler-relay.mjs` と `cli/gr-scheduler-cli.mjs` は、[GoodRelax/gr-scheduler](https://github.com/GoodRelax/gr-scheduler) の TypeScript のソースからビルドします。中心の部分は `src/framework/mcp-relay-server` に、GoodRelax Scheduler Command Line Interface は `tools/gr-scheduler-cli` にあり、ビルドの手順は `npm run build`・`npm run build:relay`・`npm run build:relay-plugin` です。このフォルダのファイルは手で直さないでください。`tools/build_relay_plugin.mjs` が書きます。

## ライセンス

Apache License 2.0。[LICENSE](LICENSE) と [NOTICE](NOTICE) を見てください。
