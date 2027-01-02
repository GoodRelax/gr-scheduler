# GRS サーバー連携デモ（Windows）

[English](README.md) | 日本語

GoodRelax Scheduler（GRS）は 1 つの HTML ファイルで、サーバーを持ちません。  
このデモ `GRS-Demo.html` は GRS とは別のビルドです。  
`GRS-Demo.html` は HTTPS サーバー内のフォルダ（**Dummy Server**）にも配置できます。  
開く・保存は、PC のファイルと同じように操作できます。

```mermaid
flowchart LR
  B["ブラウザー<br>GRS-Demo.html"] -- "GET / PUT /api/files" --> S["HTTPS サーバー<br>（手元の PC）"]
  S --- D[("schedule-data<br>*.json")]
```

## 3つのステップ

| ステップ | すること | 時間 | 分かること |
|---|---|---|---|
| 1. 見る | zip のデモを動かす | 10 分 | サーバーがするのは JSON ファイルの一覧・読み・書きだけ |
| 2. 自分のデータ | 自分のスケジュールを GRS JSON にして、デモのサーバーに置く | 30 分 | 自分のデータがサーバー経由で GRS に出る |
| 3. 自分のサーバー | 同じ 4 つの API を持つサーバーを作る | 半日 | 自分のシステムをつなぐのに何が要るか |

## 1. 見る

1. `grs-server-sync-demo.zip` をダウンロードし、右クリック →「プロパティ」→「許可する」に印を付けて OK。
2. 展開し、`grs-server-sync-demo` フォルダの `start-server.cmd` をダブルクリック。
3. 初回だけ、Windows が `localhost` の証明書をインストールするかを問います。**[はい]** ならブラウザーは警告しません（**[いいえ]** なら、ブラウザーの警告で「詳細設定 → localhost に進む」を押す）。
4. 既定のブラウザーで `https://localhost:8443/` が開きます。左上のロゴは **Demo** です。Edge か Chrome を使います。別のブラウザーが開いたときは、そのアドレスを Edge か Chrome に貼り付けます。
5. **開く → Dummy Server** でファイルを選び、編集して `Ctrl`＋`S` ⇒ サーバーのファイルが更新されます。**別名で保存 → Dummy Server**（赤い 6 つ目）で名前を付けて保存します。
6. 黒い窓を見てください。`GET` と `PUT` の 1 行ずつが、ブラウザーがファイルを読んだ・書いた記録です。窓を閉じるとサーバーが止まります。

証明書を消すには `start-server.cmd -RemoveCertificate`。

## 2. 自分のデータ

1. AI に 3 つを渡します: 自分のシステムのスケジュールデータの出力形式の仕様（あればスキーマ）、そのサンプルデータ、[GRS JSON のスキーマ](https://goodrelax.github.io/gr-scheduler/spec/_source/grs-document.schema.json)。
2. 次のように頼みます。合わない所は、対話を続けて直させます。

   ```text
   添付のサンプルデータを、添付の GRS JSON スキーマに合う JSON に変換してください。
   写せない項目は、どう扱うか私に聞いてください。
   ```

3. できた JSON を `schedule-data` に入れて、**開く → Dummy Server**。

α 版と先行 β 版の GRS が保存したファイルと、GRS JSON 2.0.0 より前の β 版の GRS が保存したファイル（GRS JSON 1.x）は、今の GRS で開けません。今の GRS で開けないファイルは、[GRS JSON バージョンコンバーター](https://goodrelax.github.io/gr-scheduler/grs-json-converter/?lang=ja)で GRS JSON 2.0.0 に変換してから `schedule-data` に置きます。

## 3. 自分のサーバー

下記 4 つの API を持つ HTTPS サーバーを構築します。

| 概要 | API 名 | 責務 |
|---|---|---|
| ページ | `GET /` | `GRS-Demo.html` を返す（ページと API は同じサーバーから配る） |
| 一覧 | `GET /api/files` | `schedule-data` にある JSON ファイルの名前・大きさ・更新日時の一覧を返す |
| 読む | `GET /api/files/{name}` | 1 つのファイルの中身（GRS JSON）を返す |
| 書く | `PUT /api/files/{name}` | 送られてきた GRS JSON でそのファイルを置き換える |

詳細は [DEMO-SERVER-API-ja.md](DEMO-SERVER-API-ja.md) と [`server/grs-demo-server.ps1`](server/grs-demo-server.ps1) を参照。

## 注意

- このデモは、JSON ファイルを丸ごと GRS に読み書きさせるところまでです。
- 1 件ずつのスケジュール編集をサーバーと GRS の間で同期するなら、GRS が AI 向けに提供している Agent API を使えます。
- ステップ 1・2 は Windows だけ。ステップ 3 は OS を問いません。

## 詳細

- [本デモの仕様とビルドの手順](https://github.com/GoodRelax/gr-scheduler/blob/main/demo/server-sync/DEVELOPING-ja.md)
- [GRS の仕様書](https://goodrelax.github.io/gr-scheduler/spec-html/)
- [Agent API の仕様書](https://github.com/GoodRelax/gr-scheduler/blob/main/docs/spec/_assets/tbl-agent-api-members.md)
- [GRS のソースコード](https://github.com/GoodRelax/gr-scheduler/tree/main/src)
- [GRS のテストコード](https://github.com/GoodRelax/gr-scheduler/tree/main/tests)
