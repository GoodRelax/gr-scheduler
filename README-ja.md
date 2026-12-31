# GoodRelax Scheduler（GRS）

[English](README.md) | 日本語

HTML ファイル 1 つで動くガントチャートの日程管理ツールです。予定と実績の比較、遅延診断、MSPDI のインポート・エクスポート、AI エージェント向けの MCP サーバーを備えます。GRS はダウンロードせずに使えます。GRS にサーバーは要りません。

## すぐに試す

- **ブラウザーで開く:** <https://goodrelax.github.io/gr-scheduler/>
- **ダウンロードする:** <https://goodrelax.github.io/gr-scheduler/download/>
  - `GRS.html` —— アプリ全体が 1 つのファイルです。好きな場所に保存し、ブラウザーで開きます。オフラインでも動きます。
  - `gr-scheduler-relay.mcpb` —— GoodRelax Scheduler Relay。開いているスケジュールを AI に扱わせる MCP サーバーです（下を参照）。
  - `grs-server-sync-demo.zip` —— 同じ PC の上の小さな HTTPS サーバーでスケジュールを開き・保存するデモです（Windows）。

## 状態: β 版

- バージョン `20261220T190632Z`、タグ `Beta-20261220T190632Z`（2026-12-20）。
- 今のバージョンでできること・分かっている制約・インストール方法は、[リリースノート](docs/release-notes/Beta-20261220T190632Z-ja.md) と [GitHub Releases](https://github.com/GoodRelax/gr-scheduler/releases) を見てください。
- 残っている項目は [引継書](docs/development-records/handoff.md) と [変更要求](change-request/) にあります。
- GRS は、GRS JSON のバージョンの 1 つ目の数が、動いている GRS の知るバージョンと違うファイルを断ります。使っているバージョンの `GRS.html` を、ファイルと一緒に残しておいてください。

## AI と使う（GoodRelax Scheduler Relay）

GoodRelax Scheduler Relay は、AI アプリと GRS のページを結ぶ MCP サーバーです。MCP（AI アプリが外の道具を使うための共通の仕組み）に対応した AI アプリなら使えます。AI は、あなたが開いているスケジュールを読み、書き換え、遅延診断を実行し、ファイルを保存できます。変更はすべて画面で見えます。スケジュールデータはブラウザーの中にだけあり、GoodRelax Scheduler Relay は写しを持ちません。

- `gr-scheduler-relay.mcpb` —— MCP バンドル（.mcpb）を読み込める AI アプリなら、ドラッグ & ドロップでインストールできます。
- `gr-scheduler-relay.mjs` —— ほかの MCP 対応アプリでは、Node.js 18 以降でこのファイルを MCP サーバーとして登録します。

インストール方法は、[ダウンロードページ](https://goodrelax.github.io/gr-scheduler/download/) にあります。

## ファイル

- **GRS JSON** —— GRS の形式です。1 つのファイルにスケジュールの全体が入ります。
- **MSPDI**（Microsoft Project の XML）—— インポートとエクスポート。
- **単一 HTML** —— アプリとスケジュールを 1 つの HTML ファイルにまとめてエクスポートできます。受け取った人は、受け取った .html ファイルをブラウザーで開くだけでスケジュールを見て、編集できます。GRS を持っていない相手にも、そのまま配れます。

## 文書

- GRS の紹介: <https://goodrelax.github.io/gr-scheduler/about/>
- 仕様: <https://goodrelax.github.io/gr-scheduler/spec-html/>

## ご意見

不具合や要望は [GitHub Issues](https://github.com/GoodRelax/gr-scheduler/issues) へお寄せください。書いてほしいことは [CONTRIBUTING.md](CONTRIBUTING.md) にあります。脆弱性は公開の Issue ではなく、[SECURITY.md](SECURITY.md) の手順で報告してください。

## 開発する人へ

```bash
npm ci
npm run build    # dist/index.html（1 ファイルのアプリ）を作る
npm test
```

仕様が唯一の正です。原稿は `docs/spec/_source` にあり、`npm run gen` が生成の表を作り直します。

## ライセンス

Apache License 2.0。[LICENSE](LICENSE) と [NOTICE](NOTICE) を参照してください。
