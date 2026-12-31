<!-- generated from docs/development-rules/user-wording.json by tools/generate_user_wording.py -- do not edit by hand; rebuild with npm run wording -->

# 利用者に見せる文の語 —— 日英の表（副）

**利用者が画面の外で読む文（README・リリースノート・ダウンロードページ・紹介ページ・デモの README）は、この表の `ja` / `en` の語で書き、`avoid-ja` / `avoid-en` の語を使わない。** applies-to に `screen-words` を持つ行は、画面に出る語（display-words.json）にも当てる。

⭐ **正は GRS の用語集である** —— 画面に出る語は [`tbl-glossary.md`](../spec/_assets/tbl-glossary.md) と [`display-words.json`](../spec/_source/display-words.json) が持ち、この表より勝つ。この表は副で、日本人なら当たり前の語を Claude が開発の言い回しで崩さないためのハーネスである。
⛔ **この .md を手で直さない。** 正は [`user-wording.json`](user-wording.json)。`npm run wording` で作り直し、`npm run gen:check` が食い違いを赤にする。

| id | ja | en | meaning | avoid-ja | avoid-en | applies-to | remark |
|---|---|---|---|---|---|---|---|
| UW-1 | ダウンロードする | download | 配るファイルを取ってくる | 落とす・入手する | fetch, grab | `readme`, `release-notes`, `download-page`, `about-page`, `demo-readme` | - |
| UW-2 | ダウンロードページ | download page | 配るファイルを置いたページの名 | 入手のページ・入手の頁 | - | `readme`, `release-notes`, `about-page` | - |
| UW-3 | インストールする | install | アプリ・MCP サーバー・拡張機能を足す | 入れる | put in | `readme`, `release-notes`, `download-page`, `demo-readme` | - |
| UW-4 | インストール方法 | How to install | 足し方を説く節の見出し | 入れ方 | - | `readme`, `release-notes`, `download-page` | - |
| UW-5 | ダウンロードせずに使う | use GRS without downloading | ブラウザーで開くだけの使い方 | 入れずに使う | no install | `readme`, `release-notes`, `download-page` | - |
| UW-6 | 再インストールする | reinstall | 足したものを足し直す | 入れ直す | put back | `release-notes`, `download-page` | - |
| UW-7 | アンインストールする | uninstall | 足したものを取り除く | 外す・抜く | take out | `release-notes`, `download-page` | - |
| UW-8 | 起動する | start | アプリ・サーバーを動かし始める | 立ち上げる・起こす | wake | `readme`, `release-notes`, `download-page`, `demo-readme` | - |
| UW-9 | 拡張機能 | extension | ブラウザーや AI アプリに機能を足すもの | 拡張・足し物 | add-on piece | `readme`, `release-notes`, `download-page` | - |
| UW-10 | 接続する | connect | ページと GoodRelax Scheduler Relay を通じさせる | つなぐ・繋ぐ | hook up | `readme`, `release-notes`, `download-page`, `about-page` | - |
| UW-11 | GoodRelax Scheduler Relay | GoodRelax Scheduler Relay | AI からの依頼をページへ伝える MCP サーバー | 取次 | the relay | `readme`, `release-notes`, `download-page`, `about-page` | 利用者向けの文では製品の名で呼ぶ。略さない |
| UW-12 | 依頼 | request | AI が GRS にしてほしいこと | 求め | - | `readme`, `release-notes`, `download-page`, `about-page` | - |
| UW-13 | 自動で | automatically | 人の操作なしに機械がする | 自分で（機械が主語のとき） | by itself | `readme`, `release-notes`, `download-page`, `about-page` | - |
| UW-14 | バックアップを取る | keep a backup | ファイルの複製を残して守る | 控えを取る | keep a copy | `readme`, `release-notes` | - |
| UW-15 | ページ | page | ウェブのページ | 頁 | - | `readme`, `release-notes`, `download-page`, `about-page`, `demo-readme` | - |
| UW-16 | クリックする | click | マウスでボタンなどを押す | 押す（マウスの操作を言うとき） | press (with the mouse) | `readme`, `release-notes`, `download-page`, `demo-readme` | キーやボタン全般を言うときは「押す」でよい。画面のボタンの名は display-words.json が正 |
| UW-17 | 折りたたむ | collapse | タスクグループの配下を隠して 1 行に縮める | 折り畳む・畳む・閉じる（タスクグループを言うとき） | fold | `readme`, `release-notes`, `download-page`, `about-page`, `demo-readme` | JDG-1860・JDG-4641。名詞の形は「折りたたみ」（画面の札「配下を折りたたみ」）。対の語は「展開する」／expand（UW-18）。表記の表（docs/development-rules/02-changing-the-spec.md 5 節）が「折り畳」を検査 32 で止める |
| UW-18 | 展開する | expand | 折りたたんだタスクグループの配下を出して見せる | 開く（タスクグループを言うとき） | unfold, open (a task group) | `readme`, `release-notes`, `download-page`, `about-page`, `demo-readme` | JDG-1860・JDG-4641。「開く」はファイルを開くと紛れる。ファイル・窓・一覧を開くときは「開く」でよい。対の語は「折りたたむ」／collapse（UW-17） |
| UW-19 | ドラッグする | drag | マウスのボタンを押したまま動かす | 掴む・引きずる・引く（線でなく、ものや図形を動かす・描くとき） | grab | `readme`, `release-notes`, `download-page`, `about-page`, `demo-readme`, `screen-words` | 2026-12-21 のオーナーの指摘（「ファイルを落とすと開きます」は NG）。依存線・親子の線を描くときは「線を引く」でよい。仕様の中の語「掴み代」「掴み領域」（用語集 U-43）は画面に出さない |
| UW-20 | ドロップする | drop | ドラッグしたものを離して置く | 落とす・放す（ファイルを言うとき） | - | `readme`, `release-notes`, `download-page`, `about-page`, `demo-readme`, `screen-words` | 2026-12-21 のオーナーの指摘。「落とす」はダウンロード（UW-1）とも紛れる。用語集 U-68 の札は「ドロップの案内」 |
| UW-21 | MCP バンドル | MCP bundle | MCP サーバーを AI アプリにインストールするためのファイル（.mcpb）。GRS では gr-scheduler-relay.mcpb | 束・パッケージ | package | `readme`, `release-notes`, `download-page` | Claude Desktop の日本語の画面は、インストールした MCP バンドルを「拡張機能」と出す。その画面を指す所は画面の語で書く |
| UW-22 | 反映する | apply | 変更（インポート・開く・画面や AI の書き込み）を開いている文書に入れ終える。「GRS がインポートを文書に反映する」 | 着地する・着地・着く（変更が文書に入ることを言うとき） | land (a change or an import) | `readme`, `release-notes`, `download-page`, `about-page`, `demo-readme`, `screen-words` | BGQA119 の問 1（CR-930）。英語の apply は importNotApplied・applyCommands と同じ語。画面のボタン「適用」（Apply）は人が下書きを文書へ入れる操作で、別の語。ジャンプで飛んだ先は「ジャンプ先」、ドラッグや貼り付けで置かれる所は「置く・置かれる」と書く。表記の表（docs/development-rules/02-changing-the-spec.md 5 節）に「着地」の行がある |

**applies-to の値**

| 値 | 何か |
|---|---|
| `readme` | README.md / README-ja.md |
| `release-notes` | docs/release-notes/ |
| `download-page` | docs/download/index.html |
| `about-page` | docs/about/index.html |
| `demo-readme` | demo/server-sync/README*.md |
| `screen-words` | docs/spec/_source/display-words.json の ja（画面に出る語）。括弧の無い avoid-ja の語は tests/contract/user-wording-screen-words.contract.test.ts が赤にする |
