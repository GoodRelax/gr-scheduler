# GRS Relay を Claude のプラグインにする —— 置き場・検査の合否・入れ方の下書き

2026-12-29、Implementer の席が作った。目的は、GRS Relay を Claude のプラグインの形にして 1/3 の β で未審査のまま公開し、公開の後に同じ物を Anthropic の公式ディレクトリへ申請できるようにすること。申請と公開の操作は、この席ではしていない。

読んだ手引き（2026-12-29）:
[pre-submission-checklist](https://claude.com/docs/plugins/pre-submission-checklist)・
[submit](https://claude.com/docs/plugins/submit)・
[platform-support](https://claude.com/docs/plugins/platform-support)・
[create-marketplace](https://code.claude.com/docs/en/plugins/create-marketplace)・
[marketplace-reference](https://code.claude.com/docs/en/plugins/marketplace-reference)・
[manifest-reference](https://code.claude.com/docs/en/plugins/manifest-reference)・
[loading](https://code.claude.com/docs/en/plugins/loading)。

## 1. 結論

- プラグインのフォルダ `plugins/grs-relay/` と、未審査の間に入れるための `.claude-plugin/marketplace.json` を、生成器 `tools/build_relay_plugin.mjs` で作った。サーバーは、コミット済みの `dist-relay/grs-relay.mcpb` の中の `server/grs-relay.mjs` を 1 バイトも変えずに写す。手では写していない。
- `claude plugin validate` は、プラグインも marketplace も通った。ディレクトリの基準（`--profile directory`）でも通り、警告はアイコンが無いことの 1 件だけだった。
- Claude Code 2.1.358 に `--plugin-dir` で読み込ませ、道具 30 本が `plugin:grs-relay:grs-relay` として現れ、readPageUrl → GRS のページの接続 → readDocument（1000 タスク）まで動いた。
- **申請の前に、別の公開リポジトリが要る。** gr-scheduler は GitHub の archive で 49.3 MiB（tar.gz）・53.1 MiB（zip）あり、上限 50 MiB の際にいる（下の 2）。
- **人の審査は、初回も版ごとも避けられない見込み。** サーバーが 3.06 MiB の 1 ファイルで、中に GRS のページ（縮めた HTML）を base64 で持つからである（下の 5）。「更新はほぼ AI の審査で早い」は、今の作りでは当たらない。

## 2. 置き場の案

測った値（`origin/develop` 49fd23584、2026-12-29）:

| 項目 | 値 | 上限（validation が止まる線） | 測った命令 |
|---|---|---|---|
| GitHub の archive（tar.gz） | 51,730,731 B（49.3 MiB） | 50 MiB 未満 | `git archive --format=tar.gz origin/develop \| wc -c` |
| GitHub の archive（zip） | 55,637,890 B（53.1 MiB） | 50 MiB 未満 | `git archive --format=zip origin/develop \| wc -c` |
| 展開した大きさ | 168,314,803 B（160.5 MiB） | 256 MiB 未満 | `git ls-tree -r -l origin/develop \| awk '{s+=$4} END {print s}'` |
| ファイルとフォルダの数 | 4,568（うちフォルダ 279） | 10,000 未満 | `git ls-tree -r -t origin/develop \| wc -l` |
| Windows と macOS で使えない名・大小文字だけ違う名・`.DS_Store` 類・シンボリックリンク・サブモジュール | 0・0・0・0・0 | 0 | `git ls-files` を Python で調べた |

| 案 | 良い所 | 悪い所 |
|---|---|---|
| A. gr-scheduler の 1 フォルダ（今の PR の形） | 源と版が 1 か所。生成器が同じコミットで書く | archive が上限の際（zip は既に超え）。`.gitattributes` の `text=auto eol=lf` が「中身を書き換える属性」に当たるおそれ。利用者が marketplace を足すと、リポジトリ全体（160 MiB）を取り込む |
| **B. 別の公開リポジトリ（推奨）** | 大きさの線に余裕。利用者が取り込むのはプラグインだけ。申請の単位が小さい | 版ごとに写す手間（生成器の出力を写すだけ） |

推奨は B。今の PR は、根の `.claude-plugin/marketplace.json` と `plugins/grs-relay/` を、別のリポジトリの根にそのまま写せる並びにしてある。B の受け皿は 2 通りある:

- B1. gr-scheduler 専用の新しいリポジトリ。
- B2. GoodRelax のプラグインをまとめて載せる marketplace のリポジトリ（gr-whiteboard の marketplace `goodrelax` と一つにする）。名の協議（下の 6）と一緒に決めるのがよい。

新しいリポジトリは作っていない。

## 3. 作ったもの

| パス | 中身 | 書く物 |
|---|---|---|
| `tools/relay-plugin/names.json` | 外に出る名の 1 か所（仮の名） | 手 |
| `tools/relay-plugin/README.md`・`README-ja.md` | README の元（名は `{{pluginName}}` などの差し込み） | 手 |
| `tools/build_relay_plugin.mjs` | 生成器。`--check` で、書いた物とずれたら赤 | 手 |
| `package.json` | `build:relay-plugin`・`build:relay-plugin:check` の 2 行 | 手 |
| `plugins/grs-relay/.claude-plugin/plugin.json` | name・displayName・version（.mcpb と同じ）・description（.mcpb と同じ）・author・homepage・repository・license・keywords・`network.hosts: []`・userConfig（.mcpb の 2 つの設定と同じ題と説明） | 生成器 |
| `plugins/grs-relay/.mcp.json` | `node ${CLAUDE_PLUGIN_ROOT}/server/grs-relay.mjs --saveFolder ${user_config.saveFolder} --confirmsBeforeOverwrite ${user_config.confirmsBeforeOverwrite}` | 生成器 |
| `plugins/grs-relay/server/grs-relay.mjs` | .mcpb の `server/grs-relay.mjs` と同じバイト列（3,206,985 B） | 生成器 |
| `plugins/grs-relay/README.md`・`README-ja.md` | 何を動かし、何を送るか。事実は PR 302 の節と同じ（「Claude Desktop」を「Claude」に替えた） | 生成器 |
| `plugins/grs-relay/LICENSE`・`NOTICE` | 根の LICENSE と NOTICE の写し | 生成器 |
| `.claude-plugin/marketplace.json` | marketplace `gr-scheduler`（仮）、source `./plugins/grs-relay` | 生成器 |

保存先のフォルダの既定: .mcpb は `${DOCUMENTS}/GRS` を渡すが、プラグインの userConfig はこの変数を使えない。そのため既定を空にした。空のとき、リレーは自分の既定（ドキュメントの中の GRS フォルダ、`join(homedir(), "Documents", "GRS")`）を使う。

## 4. 確かめた結果

| 検査 | 結果 | 命令 |
|---|---|---|
| プラグインの validate | `√ Validation passed`（警告 0） | `claude plugin validate plugins/grs-relay` |
| ディレクトリの基準の validate | `√ Validation passed`。警告 1: `ICON_MISSING` | `claude plugin validate plugins/grs-relay --profile directory` |
| marketplace の validate | `√ Validation passed` | `claude plugin validate .` |
| 生成器の照合 | `OK 8 plugin files match dist-relay/grs-relay.mcpb and tools/relay-plugin/` | `npm run build:relay-plugin:check` |
| 読み込みと動作 | MCP サーバー `plugin:grs-relay:grs-relay` が connected、道具 30 本。readPageUrl が `http://127.0.0.1:<port>/#<鍵>` を返し、ヘッドレスの Edge でそのページを開いて Agent API ボタン（IC-20）を押すと isPageConnected が true になり、readDocument（parts: tasks）が 1000 タスク（先頭は "Deliver the whole product"）を返した | `claude -p --plugin-dir plugins/grs-relay --allowedTools mcp__plugin_grs-relay_grs-relay "Bash(node:*)" ...`（作業用のフォルダで実行） |

- Claude Code の CLI は 2.1.358（デスクトップアプリに入っている物）を使った。オーナーの Claude の設定と、入っているプラグインは変えていない（`--plugin-dir` はその回だけ読み込む）。その回の会話の記録は `~/.claude/projects/` に残る。
- Cowork では試していない（下の 7 の下書きは手引きから書いた）。
- readDocument の答えは 478,843 字あり、Claude Code は答えをファイルへ逃がした。.mcpb と同じ振る舞いで、プラグインのせいではない。

## 5. 手引きの検査項目ごとの合否

記号: ✅ 合う・⚠️ 保留（人の審査）か要確認・❌ 申請を止める・－ 当たらない。

| # | 項目（要約） | 判定 | 根拠 |
|---|---|---|---|
| 1 | `.claude-plugin/plugin.json` があるフォルダを出す | ✅ | `plugins/grs-relay/.claude-plugin/plugin.json` |
| 2 | 1 度に 1 つのプラグイン | ✅ | marketplace に 1 本だけ |
| 3 | 使うファイルと部品のパスがフォルダの中 | ✅ | `..` 無し。`${CLAUDE_PLUGIN_ROOT}/server/grs-relay.mjs` |
| 4 | リンク・サブモジュール・LFS が無い | ✅ | リポジトリ全体で 0 |
| 5 | `.DS_Store`・`Thumbs.db`・`desktop.ini`・`__MACOSX` が無い | ✅ | リポジトリ全体で 0 |
| 6 | Windows と macOS で使える名 | ✅ | リポジトリ全体で 0 件の違反 |
| 7 | パスのフォルダ名は英数字・`.`・`-`・`_` だけ | ✅ | `plugins/grs-relay` |
| 8 | `.gitattributes` に `export-ignore`・`export-subst`・`filter` などの書き換えが無い | ⚠️ | 案 A では根の `* text=auto eol=lf` が書き換えに数えられるおそれ。案 B なら `.gitattributes` を置かなければ当たらない |
| 9 | archive 50 MiB 未満・展開 256 MiB 未満・10,000 未満・各ファイル 5 MiB 未満 | ⚠️ | 案 A は tar.gz 49.3 MiB で際、zip 53.1 MiB で超え。プラグインの最大のファイルは 3.06 MiB で 5 MiB 未満 |
| 10 | name は小文字・数字・`-`、64 字まで | ✅ | `grs-relay` |
| 11 | 予約語でない・公式に見せない | ✅ | |
| 12 | 他の組織が使っていない | ✅ | ディレクトリの写し（2026-12-28T19:38Z、7,797 件）に `grs-relay` も大小文字・記号違いも無い |
| 13 | name・displayName・author が既存と紛れない | ⚠️（低） | `relay`・`Relay`・`agent-relay`・`claude-relay` などの一般的な名がある。`GRS Relay` は頭に GRS が付くので紛れにくいと見る |
| 14 | フォークでない | － | |
| 15 | displayName と author は 1 つの文字体系 | ✅ | ASCII |
| 16 | 部品のキーの綴り | ✅ | `.mcp.json` の `mcpServers` |
| 17 | description・author・version がある | ✅ | |
| 18 | README が 40 語以上 | ✅ | 895 語（コードの塊を除く） |
| 19 | LICENSE がある | ✅ | Apache-2.0 の LICENSE と NOTICE |
| 20 | 画像とフォント以外のファイルが 256 KiB 未満 | ⚠️ | `server/grs-relay.mjs` が 3,206,985 B → 人の審査 |
| 21 | 512 ファイル以下 | ✅ | 8 |
| 22 | 文字のファイル・画像・フォントだけ | ✅ | 全部が文字のファイル |
| 23 | 画像の扱い | － | 画像なし |
| 24 | MCP サーバーは `command` と `args`（.mcpb ではない） | ✅ | |
| 25–26 | 起動役のパッケージの版の固定・`.npmrc` | － | `npx` も依存のパッケージも使わない |
| 27–28 | 秘密を持たない・PC の秘密を送らない | ✅ | |
| 29 | `.mcp.json` が正しい JSON | ✅ | validate が読んだ |
| 30 | 遠隔の MCP の URL | － | ローカルの stdio だけ |
| 31 | `node ${CLAUDE_PLUGIN_ROOT}/<file>` の形で、シェルや `npm run` を通さない | ✅ | |
| 32 | パスは `${CLAUDE_PLUGIN_ROOT}` から書き、ほかの変数を使わない | ✅（要確認） | args に `${user_config.*}` を使う。`--profile directory` は通った。審査で引っかかったら、設定を外して既定だけで動かす手がある |
| 33 | サーバーが起動役・パッケージの導入・別のファイルの呼び出しをしない | ⚠️ | ブラウザーを開くとき、Windows で `rundll32.exe`、macOS で `open` を起動する。読み切れない扱いになるおそれ |
| 34–47 | lockfile・`npx`・`uvx` の決まり | － | 依存のパッケージが無い |
| 48 | 検査役が読み通せない物が無い | ⚠️ | base64 の 2,866,062 字の 1 行（GRS のページ）と、81,334 字・143,516 字の行（スキーマ）がある |
| 49–52 | hooks・skills・commands・agents | － | 無い |
| 53 | README が動かす物・送る物・取る物を全部書く | ✅ | README の "What GRS Relay does, sends, and does not send" |
| 54 | 読めるソース（縮めた・詰めたコードでない） | ⚠️ | リレーのコードは縮めていない（vite `minify: false`）。ただし中の GRS のページは縮めた HTML を base64 に詰めた物 |
| 55 | 申請の前に各面で試す | ⚠️ | Claude Code だけ試した。Cowork と `claude plugin eval` は未 |
| — | アイコン（validate の警告） | ⚠️ | 申請や初めての保存のとき 1 度だけ一覧のアイコンになる。後から変えられない。512〜2048 px の正方形の PNG を、申請の前に決めておく |

## 6. 人の審査に回りそうな理由

1. `server/grs-relay.mjs` が 256 KiB を超える（3.06 MiB）。
2. 中の GRS のページが、縮めた HTML の base64（2.87 MB の 1 行）で、検査役が読み通せない。
3. サーバーが別のプログラム（`rundll32.exe`・`open`）を起動する。

1 と 2 は版ごとに必ず付く。手引きには「保留は不合格ではない」とあるが、版ごとに人を待つ。
版ごとの審査を AI だけで通すには、プラグインに GRS のページを入れない作りが要る。たとえば、リレーが公開の GRS のページ（goodrelax.github.io）とつながる作り（CR-882 で公開のページもリレーにつながる）にすれば、サーバーは約 340 KB の読めるコードだけになる。ただし 340 KB でも 256 KiB を超えるので、ファイルを分けることも要る。これは仕様（AG-12 (8)「リレーはディスクから何も読まない・ページを中に持つ」）を変える話で、オーナーの判断が要る。この PR では何も変えていない。

## 7. 裁定が要る名

いま仮に `tools/relay-plugin/names.json` に置いた。名を替えるのはこの 1 ファイルだけで、`npm run build:relay-plugin` で全部が書き直る（古いフォルダは生成器が「STRAY」と言うので消す）。

| 名 | 仮の値 | 推奨 | 既存の名との衝突（2026-12-28T19:38Z のディレクトリの写し、7,797 件。公式の marketplace 316 本） |
|---|---|---|---|
| プラグイン名（`name`） | `grs-relay` | `grs-relay`。.mcpb の name と同じで、利用者が一つの物と分かる | 無し（大小文字・記号違いも無し） |
| 表示名（`displayName`） | `GRS Relay` | `GRS Relay`（.mcpb の display_name と同じ） | 同じ名は無し。`Relay`・`Agent Relay`・`Claude Relay` がある |
| MCP サーバーの名（`.mcp.json` のキー） | `grs-relay` | `grs-relay`。道具は `mcp__plugin_grs-relay_grs-relay__readDocument` のように並ぶ。短くするなら `relay` | 当たらない（プラグインの中だけの名） |
| marketplace の名 | `gr-scheduler` | B2 なら `goodrelax`（gr-whiteboard と一つ）。B1 なら `gr-scheduler` | ⛔ `goodrelax` は gr-whiteboard の marketplace が既に使う。利用者は同じ名の marketplace を 2 つ持てないので、別々のリポジトリで両方を `goodrelax` にはできない |
| author と owner の名 | `GoodRelax` | `GoodRelax`（gr-whiteboard と同じ）。.mcpb は `gr-scheduler contributors` | 無し |

## 8. 利用者が入れる手順（下書き）

ダウンロードページは PR 302 が直しているので触っていない。下の文は、ダウンロードページか README に入れる案である。

### Claude Code

前提: PC に Node.js 18 以降。Claude Code は、.mcpb と違い、Node.js を同梱しない（PC の `node` を使う）。

1. Claude Code で次を実行する。
   ```text
   /plugin marketplace add GoodRelax/gr-scheduler
   /plugin install grs-relay@gr-scheduler
   ```
   端末からなら `claude plugin marketplace add GoodRelax/gr-scheduler --sparse .claude-plugin plugins` とすると、リポジトリ全体を取り込まずに済む（案 A の間だけ要る）。
2. 有効にするとき、保存先のフォルダと「上書きの前に確認」を尋ねられる。空のままなら、ドキュメントの中の GRS フォルダ。
3. 新しいセッションを始めるか `/reload-plugins` を打つ。
4. 「GRS のページのアドレスを教えて」と頼み、示されたアドレスをブラウザーで開き、スケジュールを開いて Agent API ボタンを押す。

公式ディレクトリに載った後は、1 が `/plugin install grs-relay@claude-plugins-official` などに替わる（載った後の名は申請の結果で決まる）。

### Cowork（Cowork のセッションが PC で動くとき）

手引きによれば、Cowork は GitHub の marketplace を足せる（1 アカウントで 25 本まで）。また zip を「Add > Upload plugin」で入れられる。画面の言葉は試して確かめる要がある。

1. Cowork のプラグインの画面で、marketplace として `GoodRelax/gr-scheduler` を足す（案 B なら新しいリポジトリ）。
2. 一覧から GRS Relay を入れる。
3. Cowork は設定を尋ねない（手引き: 既定の無い設定を参照するサーバーは読み込まれない）。2 つの設定には既定があるので読み込まれる見込みで、保存先はドキュメントの中の GRS フォルダになる。
4. あとは Claude Code の 4 と同じ。

### 普通のチャット（claude.ai・デスクトップアプリ・モバイル）

プラグインのローカルの MCP サーバーは動かない。デスクトップアプリのチャットでは、今までどおり grs-relay.mcpb を使う。

### 両方を入れた人への注意（案）

.mcpb とプラグインを同じ PC の同じアプリで両方有効にすると、リレーが 2 つ起動し、同じ名の道具が 2 組並ぶ。使う方だけを有効にする、と書き添える。

## 9. 作戦（未審査で公開し、そのまま申請する）への所見

- 未審査での公開は、今の PR の marketplace がマージされた時点でできる（Claude Code で確かめた形）。
- そのまま申請するには、別のリポジトリ（2 の案 B）が先に要る。
- 申請の後、版ごとに人の審査が付く見込み（6）。公開済みの版は、新しい版が通るまで一覧に残る。

## 10. 統合役と CI への案（変えていない）

- `.mcpb` を組み直してコミットするとき、同じコミットで `npm run build:relay-plugin` を打つ。`npm run build:relay-plugin:check` を GT-2 か `tools/check_reproducible_artifacts.mjs` の後ろに足すと、.mcpb とプラグインのずれを止められる。
- 案 B に移すなら、`pages.yml` か新しい workflow で、`plugins/grs-relay/` と `.claude-plugin/marketplace.json` を別のリポジトリへ写す。CI の設定の変更なので、オーナーに聞く。
