BGQA43

# GRS Relay がページを開く道具（B）と、開いている GRS を後から GRS Relay に接続する仕組み（A）（閉じた）

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

🔄 *残 1（❓ で検索。自由欄の問い。問 3 の答え「β 版に入れようよ」への返事は、作った席が問 3 の 2 として足す）*

🔄 *2026-12-12 作成（JST）。元にした develop: `71ec8fc5`。番号は BGQA43（1 行目）。*

- 問 1・問 2 は B（β に入れる仕事）の分です。先に答えてください。
- 問 3〜問 6 は A（β の後に回した仕事）の分です。急ぎません。

## いまの姿（測った数）

- GRS Relay の道具は 29 個。名は `read…`・`export…`・`apply…`・`show…`・`close…`・`focus…`・`request…` などの「動詞＋目的語」で、`open` で始まる道具は 0 個。
  - 測った命令: `python3 -c "import json;print([x['name'] for x in json.load(open('src/adapter/mcp-tool-translator/mcp-tool-descriptions.json'))['tools']])"`
- いま GRS Relay とつながるページは、GRS Relay が配る `http://127.0.0.1:<口>/#<鍵>` だけ。公開の GRS（github.io）と手元の GRS.html（file:///）は、IC-20 を押しても GRS Relay へ接続しない（表 T-035 の `AG-12` の ②）。
- 公開の GRS の CSP（表 T-232 の `PO-7`）は `connect-src 'self'` で、「ほかの取得元を足さない」と書く。
- GRS Relay は、Origin が自分（`http://127.0.0.1:<口>`）と同じ接続だけを受ける（`src/framework/mcp-relay-server/mcp-relay-server.ts` 484 行）。鍵は起動ごとに 32 バイトの乱数で作る（同 65 行・1059 行）。
- GRS Relay が配るページは GRS Relay と同じ版なので、いまの設計は版を比べない（`docs/spec/_assets/design-mcp-relay.md` の 3.1）。

---

## B の分（β に入れる）

### 🔄 *✅ 問 1（差し替え）. GRS Relay が既定のブラウザーで GRS のページを開く道具の名*

前回の答え（2026-12-12）:「aがいい気もするが、 openGrsInBrowser launchGrsInBrowser   launchGrs も含めて再検討しろ。 NEIMにしろ。 初見AIが分かるようにしろ。 他の名称とのバランスを考えろ。」

AI がこの道具を呼ぶと、GRS Relay が人の PC の既定のブラウザーで pageUrl（http://127.0.0.1:<口>/#<鍵>）を開きます。人がアドレスを写す手間がなくなります。初めての AI は、道具の名と 1 段落の説明と案内だけを見て、呼ぶ道具を選びます。

いまの道具の名（29 個）の形: 読む道具は `read…`（readPageUrl・readSchema・readDocument ほか）、画面を動かす道具は `focusTask`・`showOnlyTasks`・`runDelayDiagnosis`・`closeWindow`、ファイルは `requestOpenFile`・`importDocument`。GRS のページは、どの名でも `Page` と呼んでいます（`readPageUrl`・答えの `pageUrl` と `isPageConnected`・断りの `pageNotConnected`）。`Grs` を名に持つ道具は 0 個、`launch` で始まる道具も 0 個です。

| 案 | 名 | 初めての AI が名から読めること | 他の名との釣り合い | 気になる所 |
|:---|:---|:---|:---|:---|
| a ★推奨 | `openPageInBrowser` | 「ページをブラウザーで開く」。何を（Page）・どこで（Browser）が名だけで読める | `readPageUrl` と同じ `Page`。`pageUrl` を開く道具と説明でつながる | 少し長い |
| b | `openPageUrl` | 「pageUrl を開く」。readPageUrl の答えをそのまま開くと読める | `readPageUrl` と対になる（read と open） | 何で開くか（ブラウザー）が名に無い |
| c | `openGrsInBrowser` | 「GRS をブラウザーで開く」 | 同じページを `Page` と `Grs` の 2 つの名で呼ぶことになる（NEIM の「同じ対象に 1 つの名前」に反する） | GRS はアプリの名でもあり、ファイル（GRS JSON・GRS.html）を開くと取り違えうる |
| d | `launchGrsInBrowser` | 「GRS をブラウザーで起動する」 | c と同じ。`launch` を使う道具はほかに無い | launch はプログラムを起動する語。ページやアドレスには open を使うのがふつう |
| e | `launchGrs` | 「GRS を起動する」 | c と同じ | 何で起動するかが無い。GRS Relay を起動する道具とも読める |

推奨の理由: a は、名だけで「何を・どこで・どうする」が読め、既にある `Page` の呼び名と揃います。GRS の「開く」（ファイルを開く・requestOpenFile）とは `InBrowser` で区別できます。`Grs` を名に入れると、同じページに 2 つの名前が付きます。b は a に次ぐ案です。

回答:a

### 🔄 *✅ 問 1 の 2. ブラウザーを開けなかったときの断りの理由の名（新しい外の名前）*

GRS Relay が既定のブラウザーを起動できなかったとき、AI に断りを返し、pageUrl を添えます。AI はそれを見て、人にアドレスを開いてもらいます。

| 案 | 名 | 良い所 | 気になる所 |
|:---|:---|:---|:---|
| a ★推奨 | `browserNotOpened` | GRS Relay だけが返す断り `pageNotConnected` と同じ形（何が・否定・状態）。起きたこと（ブラウザーが開かなかった）だけを言う | — |
| b | `browserUnavailable` | `saveFolderUnavailable` と揃う | GRS Relay には「ブラウザーが無い」まで分からない |
| c | 断りを持たない | 新しい名前が要らない | 起動の失敗が AI に分からず、人は何も開かないまま待つ |

回答:a

### ✅ 問 2. ページが既に GRS Relay に接続しているとき、ページを開く道具は何をするか

GRS Relay は同時に 1 つのページしか受けません（`AG-12` の ③）。GRS Relay は、2 つ目のタブのページの接続を断ります。

- a ★推奨: 開かずに答える。答えは `readPageUrl` と同じ `pageUrl` と `isPageConnected`（真）を返す。AI は「既に接続している」と人に伝えられる。
- b: 毎回開く。2 つ目のタブは断られ、人が閉じる。

回答:a 

---

## A の分（β の後に回した。急がない）

A の中身: 公開の GRS や手元の GRS.html で文書を開いたまま、IC-20 を押して出る窓に、AI が `readPageUrl` で答えた `pageUrl` を貼り、GRS Relay に接続する。文書を開き直さない。

```mermaid
sequenceDiagram
    participant Person as 人
    participant Page as 公開の GRS（github.io か file:///）
    participant Relay as GRS Relay（127.0.0.1）
    participant AI as AI のアプリ
    AI->>Relay: readPageUrl
    Relay-->>AI: pageUrl = http://127.0.0.1:口/#鍵
    AI-->>Person: pageUrl を示す
    Person->>Page: IC-20 を押し、窓に pageUrl を貼って「接続する」
    Note over Page: Edge が「ローカル ネットワーク」の許可を聞くことがある
    Page->>Relay: WebSocket（Origin は github.io か null）で鍵を渡す
    Relay-->>Page: Origin と鍵と版を確かめて受ける
```

### 🔄 *✅ 問 3. 公開の GRS の CSP（PO-7）に `ws://127.0.0.1:*` を足すか*

- a ★推奨: 足す。足すのは自分の PC（127.0.0.1）の WebSocket だけで、PC の外へは何も送らない。表 T-003 の `CN-6`（外部へ通信しない）の注にも同じことを書き足す。
- b: 足さない。A は作らない（公開の GRS は GRS Relay に接続できないまま）。

回答:a だし、 β版に入れようよ。 何が大変なの？

### ✅ 問 4. GRS Relay はどの Origin からの接続を受けるか

- a: 自分と `https://goodrelax.github.io` だけ。手元の GRS.html（file:///）は対象にしない。
- b ★推奨: a に加えて Origin `null`（手元の GRS.html）も受ける。どのサイトの sandbox の iframe も Origin が `null` になるので、守りは鍵（32 バイトの乱数、起動ごとに変わる）だけになる。鍵を当て推量で当てることはできないので、守りは足りると見る。
- c: どの Origin も受け、鍵だけで守る。会社のサーバーが配る GRS.html も接続できる。

回答: b  会社のサーバー用GRSは会社専用に作る。

### ✅ 問 5. 公開の GRS と GRS Relay の版が違うときどうするか

公開の GRS と GRS Relay は別々に更新されます。版が違うと、GRS Relay の `readSchema` が、ページと違う版のスキーマを AI に答えます。

- a ★推奨: 接続するときに GRS Relay がページの版（`agentApiVersionUtc` と `schemaVersion`）を比べ、違えば断る。ページは「GRS Relay の版が違います。ダウンロードページで新しい GRS Relay をダウンロードしてください。」のように人に告げる。
- b: 接続する。スキーマは接続しているページから読み、GRS Relay は版の違いを AI に注意として返す。
- c: 比べない（いまのまま）。

回答: a

### 🔄 *✅ 問 6. 窓と知らせの言葉（新しい外の名前）*

案（日本語 / 英語）。用語集・`user-wording.md` の UW-10（接続する / connect）・UW-11（GRS Relay）に合わせました。

| 所 | 日本語 | 英語 |
|:---|:---|:---|
| 窓の題 | GRS Relay に接続する | Connect to GRS Relay |
| 入力欄の名 | GRS Relay のアドレス | GRS Relay address |
| 入力欄の下の説明 | AI に readPageUrl を呼ばせ、返ってきた pageUrl を # 以降まで貼ってください。 | Ask the AI to call readPageUrl, and paste the returned pageUrl, including everything after #. |
| 決めるボタン | 接続する | Connect |
| やめるボタン | キャンセル（既にある語） | Cancel (existing word) |
| 貼った文字がアドレスでないとき | 貼った文字は GRS Relay のアドレスではありません。http://127.0.0.1: で始まり # を含むアドレスを貼ってください。 | The pasted text is not a GRS Relay address. Paste an address that starts with http://127.0.0.1: and contains #. |
| ブラウザーが接続を止めたとき（Edge の画面の語は A を作るときに実機で確かめる） | ブラウザーが GRS Relay への接続を止めました。アドレス バーの左のボタンで「ローカル ネットワーク」を許可してから、もう一度接続してください。 | The browser blocked the connection to GRS Relay. Allow "Local network" with the button at the left of the address bar, and connect again. |

- a ★推奨: 上の案で決める。
- b: 直す（自由に書いてください）。

回答:a

---

## 調べたこと（参考）

- Edge（Chromium）は Local Network Access で、公開のサイトから 127.0.0.1 への接続に許可を求める（loopback-network の許可）。WebSocket に掛かる版は資料で食い違う（Chrome 142 と書く資料と 147 と書く資料がある）。A を作るときに実機の Edge で測る。
  - 元: [Local Network Access（Chrome for Developers）](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access)、[Intent to Prototype: Local network access restrictions for WebSockets（blink-dev）](https://groups.google.com/a/chromium.org/g/blink-dev/c/7v-JbvYUClg)
- file:/// のページで許可を求めるかは資料で確かめられなかった。A を作るときに測る。
- https のページから `ws://127.0.0.1` への接続は、ブラウザーが 127.0.0.1 を安全な宛先とみなすので、混在コンテンツとして止まらない見込み（測っていない）。

## 🔄 *❓ 自由欄*

回答:http://127.0.0.1 ってローカルPCだよね？ 他にローカルPCのIP addressを使うアプリやサービスと競合しないの？ ポート番号で分けるの？ 詳しく頼む。必要ならGRWBで解説しろ。 
