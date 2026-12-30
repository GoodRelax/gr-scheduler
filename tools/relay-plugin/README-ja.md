# {{displayName}}

{{displayName}} を使うと、GoodRelax Scheduler（GRS）のページで開いているスケジュールを、Claude が読んだり直したりできます。
GRS は、1 つの HTML ファイルで動くガントチャートのスケジューラです: <https://goodrelax.github.io/gr-scheduler/>。
{{displayName}} は、GRS のページをあなたの PC（127.0.0.1）で提供し、Claude からの道具の呼び出しを GRS のページへ中継します。
スケジュールの唯一の写しは GRS のページが持ちます。{{displayName}} は写しを持ちません。

版 {{version}}（ビルド {{builtAt}}）。English: [README.md](README.md)。

## {{displayName}} が動く場所

| Claude の場所 | {{displayName}} |
|---|---|
| Claude Code（ターミナル・IDE の拡張機能・デスクトップアプリの Code タブ） | 動きます |
| Cowork（Cowork のセッションがあなたの PC で動くとき） | 動きます |
| claude.ai・デスクトップアプリ・モバイルアプリのチャット | 動きません（チャットは PC のプログラムを起動しません）。Claude Desktop のチャットでは、[ダウンロードページ](https://goodrelax.github.io/gr-scheduler/download/) の grs-relay.mcpb を使ってください |

プラグインは、PC にインストールした Node.js で動きます。Node.js 20.19 以上の 20.x か、22.12 以上が必要です。Node.js が無いか古いとき、Claude は、Node.js を公式サイトからダウンロードしてインストールしてよいかを、あなたに尋ねます。Claude がインストールするのは、あなたが「はい」と答えたときだけです。

## インストール

Claude Code で、次の 2 つのコマンドを実行します。

```text
/plugin marketplace add GoodRelax/gr-scheduler
/plugin install {{pluginName}}@{{marketplaceName}}
```

そのあと、新しいセッションを始めるか、`/reload-plugins` を実行します。

## GRS のページをつなぐ

1. GRS のページのアドレスを Claude に尋ねます。Claude は道具 readPageUrl を呼び、アドレス（`http://127.0.0.1:<ポート>/#...`）を示します。アドレスは {{displayName}} が起動するたびに変わります。
2. アドレスの全体を、`#` の後ろも含めて、ブラウザーで開きます。Claude が既定のブラウザーでアドレスを開くこともできます。
3. その GRS のページでスケジュールを開き、ページのヘッダーの Agent API ボタンを押します。

ほかのブラウザーのタブで開いているスケジュールは、{{displayName}} に届きません。手順 1 のアドレスの GRS のページで、ファイルを開き直してください。

## 設定

| 設定 | 既定 | 意味 |
|---|---|---|
| 保存先のフォルダ（`saveFolder`） | 空: ドキュメントのフォルダの中の GRS フォルダ | Claude は、このフォルダの中にだけファイルを保存します。最初の保存のときに {{displayName}} がフォルダを作ります。 |
| 上書きの前に確認（`confirmsBeforeOverwrite`） | true | Claude があなたに尋ねるまで、{{displayName}} は既にあるファイルの置き換えを断ります。どちらの場合も、古いファイルは、同じフォルダに、名前に -auto-bak を付けて（例 計画-auto-bak.json）残ります。 |

プラグインを有効にするとき、Claude Code が設定を尋ねます。Claude は、どちらの設定も変えられません。

## {{displayName}} がすること・送るもの・送らないもの

下の事実は、どれも {{displayName}} のソースコードから書いたもので、あなた自身で確かめられます。

- **起動:** Claude が、{{displayName}} をあなたの PC の Node.js のプログラムとして起動し（`node server/grs-relay.mjs`）、標準入力と標準出力で {{displayName}} とやり取りします。Claude が標準入力を閉じると、{{displayName}} は終了します。
- **待ち受け:** {{displayName}} は 127.0.0.1（あなたの PC）でだけ接続を待ち受けます。ポート番号は空いている番号で、起動のたびに変わります。{{displayName}} が出すのはアドレス `/` の GRS のページだけで、{{displayName}} が接続するのは、起動ごとの秘密の鍵を示した GRS のページだけです。
- **外への接続:** {{displayName}} は、インターネットにも、ほかのコンピューターにも接続しません。{{displayName}} が使う Node.js のモジュールは、http（サーバーの側だけ。PC の中の Web サーバーに使う）・fs（ファイル）・crypto（秘密の鍵）・os と path（フォルダのパス）・child_process（ブラウザーの起動）だけです。
- **GRS のページ:** GRS のページの Content-Security-Policy は、GRS のページが接続できる先を、GRS のページを出したアドレスと 127.0.0.1 だけに限ります。
- **ファイル:** {{displayName}} がファイルを書くのは、保存先のフォルダの中だけです。{{displayName}} が書くのは、Claude が保存するファイル、置き換える前のファイル（名前に -auto-bak が付く。例 計画-auto-bak.json）、保存の途中の一時ファイル（.tmp）です。保存先のフォルダが無いときは、{{displayName}} が保存先のフォルダを作ります。保存先のフォルダの外へ出るファイル名を、{{displayName}} は断ります。{{displayName}} は PC のファイルの中身を読みません。GRS のページとスキーマは `server/grs-relay.mjs` の中に入っています。
- **ほかのプログラム:** {{displayName}} がほかのプログラムを起動するのは、GRS のページをブラウザーで開くよう Claude が頼んだときだけです。Windows では rundll32.exe、macOS では open が、GRS のページのアドレスを既定のブラウザーへ渡します。
- **{{displayName}} が Claude へ渡すもの:** {{displayName}} は、Claude が頼んだ答え（スケジュールの中身・検索の結果・遅延診断のレポート・エクスポートしたスケジュール）を Claude へ渡します。
- **AI の会社へ届くもの:** {{displayName}} が Claude へ渡した中身は、会話の一部になります。Claude は、Claude が読んだスケジュールの中身を、あなたが打った文と同じように、Claude を運営する会社の Anthropic へ送ります。会話に貼ってもよいスケジュールだけを Claude に読ませてください。中身を保存する期間と、モデルの学習に使うかどうかは、あなたの Claude の契約と設定で決まります。Team や Enterprise の契約と個人のプランでは、扱いが違います。詳しくは <https://code.claude.com/docs/en/data-usage> を見てください。

## GRS CLI がすること

GRS CLI は、GRS のページを開かずに、PC の中の GRS JSON のファイルを読み、点検し、編集するプログラムです。GRS のページで開いていないスケジュールを扱うとき、Claude は GRS CLI を使います。

- **書く場所:** GRS CLI は、Claude が指定したスケジュールのファイルを、どのフォルダにあっても書き換えます。「保存先のフォルダ」と「上書きの前に確認」の設定は、{{displayName}} だけに効き、GRS CLI には効きません。書いている間だけ、GRS CLI は同じフォルダに一時ファイル（`.tmp`）を作ります。
- **バックアップ:** GRS CLI は、編集する前のファイルを、同じフォルダに 1 つ残します（例 `計画-auto-bak.json`）。初めて編集するときと、前の日時付きのバックアップから 15 分以上たって編集するときは、日時を付けたバックアップ（例 `計画-auto-bak-20261230-235100.json`）も残します。GRS CLI は、日時付きのバックアップを 30 日分だけ残し、30 日より古い物を次の編集のときに消します。ただし、新しい 10 個は、30 日を過ぎても残します。GRS CLI が消すのは、名前に `-auto-bak-` と日時が付いたファイルだけです。あなたが別の名前で作ったバックアップは、GRS CLI は消しません。
- **エクスポート:** GRS CLI は、GRS CLI を起動したフォルダの中にだけ、エクスポートしたファイルを書きます。
- **外への接続:** GRS CLI は、ネットワークに接続せず、ほかのプログラムも起動しません。
- **AI の会社へ届くもの:** GRS CLI が Claude へ渡したスケジュールの中身は、{{displayName}} のときと同じく、会話の一部として Anthropic へ届きます。中身を保存する期間と、モデルの学習に使うかどうかは、あなたの Claude の契約と設定で決まります。Team や Enterprise の契約と個人のプランでは、扱いが違います。詳しくは <https://code.claude.com/docs/en/data-usage> を見てください。

## このフォルダの中身

| ファイル | 中身 |
|---|---|
| `.claude-plugin/plugin.json` | プラグインのマニフェスト |
| `.mcp.json` | MCP サーバーの起動: `node ${CLAUDE_PLUGIN_ROOT}/server/grs-relay.mjs` |
| `server/grs-relay.mjs` | MCP サーバー。同じ版の grs-relay.mcpb の中の `server/grs-relay.mjs` と同じバイト列です。GRS のページ（1 つの HTML ファイル）を base64 の文字列として、2 つの JSON スキーマを文字列として、中に持ちます |
| `cli/grs-cli.mjs` | GRS CLI。[ダウンロードページ](https://goodrelax.github.io/gr-scheduler/download/) の同じ版の grs-cli.mjs と同じバイト列です |
| `skills/{{skillName}}/SKILL.md` | GRS CLI をいつ、どう使うかを Claude に教えるスキル |
| `LICENSE`・`NOTICE` | Apache License 2.0 |

`server/grs-relay.mjs` と `cli/grs-cli.mjs` は、[GoodRelax/gr-scheduler](https://github.com/GoodRelax/gr-scheduler) の TypeScript のソースからビルドします。中心の部分は `src/framework/mcp-relay-server` に、GRS CLI は `tools/grs-cli` にあり、ビルドの手順は `npm run build`・`npm run build:relay`・`npm run build:relay-plugin` です。このフォルダのファイルは手で直さないでください。`tools/build_relay_plugin.mjs` が書きます。

## ライセンス

Apache License 2.0。[LICENSE](LICENSE) と [NOTICE](NOTICE) を見てください。
