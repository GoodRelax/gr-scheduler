BGQA75
# GRS と GRS Relay の版が違うときの、画面の文と AI に返す名

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

🔄 *残 0（❓ で検索）*

作成 2026-12-20（JST 夕方）。番号は Integrator が確かめた BGQA75。BGQA74 の答えは台帳の `JDG-4707`〜`JDG-4713` に入る予定。BGQA74 で決まった動き（問 1〜3 の a）を画面と AI に出すための、新しい文と名を問う。`CR-905` の波 3 で使う。
🔄 *2 回目（2026-12-20 JST 16 時 57 分ごろ）: オーナーが問 1〜4 のすべてに a と答えた（チャットで「BGQA75U あとは推奨どおりOK。」）。答えは `CR-905` の波 3 に当て、裁定の行は Integrator が `rulings.md` に写す。*
材料は develop の `cd4fd025` の `docs/spec/_source/display-words.json`（`QN-18` の語）、`docs/spec/_assets/tbl-agent-api-members.md`（表 T-400 の `AV-23`・`AV-24`）、`docs/development-rules/user-wording.md`、用語集の `namingRules`。

## 決まったこと（BGQA74）

| 問 | 決まったこと |
|:---|:---|
| BGQA74 の問 1 | GRS Relay が、ページと GRS Relay の両方の向きの版を判定する |
| BGQA74 の問 2 | GRS Relay が最低の版に届かなければ、断って「新しい GRS Relay を再インストールするか」を問う。ページが最低の版に届かなければ、断って「GRS Relay が配る新しいページを開くか」を問う。勧める版に届かなければ、接続して更新を勧める |
| BGQA74 の問 3 | エラーも警告も、人と AI の両方に出す。人には問いか消せる知らせ、AI には道具の答えに添える |

## 🔄 *✅ 問 1. GRS Relay が古くて接続できないときの問いの文を、次にしますか？*

場面: ページが GRS Relay に接続しようとして、GRS Relay の版が、ページの求める最低の版に届かなかったとき。ページは「はい」でダウンロードページを開く。
今の文（`QN-18`、`display-words.json` の 1 か所。GRS Relay が古いときもページが古いときも、この 1 つを出す）:
日「GRS のページと GRS Relay の版が違います。ダウンロードページを開きますか？ ダウンロードページで、GRS と GRS Relay の両方を新しい版にしてください」
英「The GRS page and GRS Relay are different versions. Open the download page? On the download page, download the latest GRS and GRS Relay.」

| 選択肢 | 日本語 | 英語 |
|:---|:---|:---|
| **a ★推奨** | GRS Relay の版が古いので、このページは GRS Relay に接続できません。ダウンロードページを開きますか？ ダウンロードページで新しい GRS Relay をダウンロードして、再インストールしてください | GRS Relay is an older version, so this page cannot connect to GRS Relay. Open the download page? On the download page, download the latest GRS Relay and reinstall GRS Relay. |
| b | 今の文のまま | 今の文のまま |

a の理由: 古いのは GRS Relay だけなので、人がすることは GRS Relay の再インストールだけである。今の文は GRS の新しい版も求めるが、このときページは新しいので要らない。語は `user-wording.md` の「接続する」「ダウンロードページ」「再インストールする」に合わせた。

回答:a

## 🔄 *✅ 問 2. ページが古くて接続できないときの問いの文を、次にしますか？*

場面: GitHub の公開のページや手元のファイルのページ（古い版のまま開いていたページ）が GRS Relay に接続しようとして、ページの版が、GRS Relay の求める最低の版に届かなかったとき。ページは「はい」で、GRS Relay が配るページ（`http://127.0.0.1:<口>`、いつも GRS Relay と同じ版）を別のタブで開く。今のページの文書は、新しいページへ移らない。
今の文: 無い（今は問 1 と同じ `QN-18` を出す）。

| 選択肢 | 日本語 | 英語 |
|:---|:---|:---|
| **a ★推奨** | このページの版が古いので、GRS Relay に接続できません。GRS Relay が配る新しいページを開きますか？ 新しいページは別のタブで開きます。このページで文書を保存してから、新しいページで文書を開き直してください | This page is an older version, so this page cannot connect to GRS Relay. Open the newer page that GRS Relay serves? The newer page opens in another tab. Save the document on this page, and then open the document again on the newer page. |
| b | 問 1 と同じ文を出し、ダウンロードページを開く | 問 1 と同じ文 |

a の理由: ページが古いときは、GRS Relay を再インストールしなくてよい。GRS Relay が配るページを開けば済む。文書は新しいタブへ移らないので、保存してから開き直す手順を文に書く。b は、要らない再インストールへ人を向ける。

回答:a

## 🔄 *✅ 問 3. 接続した後に更新を勧める知らせの文を、次にしますか？*

場面: 接続はできたが、片方の版が、相手の勧める版に届かないとき。ページの右下に、×で消せる知らせを 1 つ出す（ほかの知らせと同じ形）。知らせは「何が起きたか」の 1 文と「次にすること」の 1 文からなる（`RS-91` と同じ形）。
今の文: 無い（今は警告が無い）。
`{downloadUrl}` は今もある差し込み（最新版をダウンロードする所 `S-350`）。`{relayPageUrl}` は新しい差し込みで、GRS Relay が配るページのアドレスである。

| 選択肢 | GRS Relay が古いとき | ページが古いとき |
|:---|:---|:---|
| **a ★推奨** | 日「新しい版の GRS Relay があります」「{downloadUrl} から新しい GRS Relay をダウンロードして、再インストールしてください」<br>英「A newer version of GRS Relay is available.」「Download the latest GRS Relay from {downloadUrl}, and then reinstall GRS Relay.」 | 日「GRS Relay が、このページより新しい版のページを配っています」「このページで文書を保存してから、{relayPageUrl} を開いて、文書を開き直してください」<br>英「GRS Relay serves a newer version of this page.」「Save the document on this page, open {relayPageUrl}, and then open the document again.」 |
| b | 両方に同じ 1 つの文: 日「GRS と GRS Relay の新しい版があります」「{downloadUrl} から新しい版をダウンロードしてください」 | （左と同じ） |

a の理由: 問 1・問 2 と同じく、古い側によって人がすることが違う。差し込みの名 `{relayPageUrl}` は、今の `{downloadUrl}`・`{converterUrl}` と同じ形（何のアドレスか ＋ Url）にした。

回答:a

## 🔄 *✅ 問 4. AI に返す答えに足す名を、次にしますか？*

場面: AI が `readPageUrl`（アドレスと接続の有無を返す道具）か `openPageInBrowser`（ページを既定のブラウザーで開く道具）を呼んだとき。今の答えは `pageUrl`（アドレス）と `isPageConnected`（いまページが GRS Relay に接続しているか）を返す（表 T-400 の `AV-23`・`AV-24`）。
BGQA74 の問 3 で、版で断られたことと、更新の勧めを、AI にも返すと決めた。

| 選択肢 | 名 | 値と意味 |
|:---|:---|:---|
| **a ★推奨** | `connectionRefusalReason` | 版で接続を断ったときだけ書く。値は `relayAgentApiVersionTooOld`（GRS Relay の版がページの求める最低の版に届かない）か `pageAgentApiVersionTooOld`（ページの版が GRS Relay の求める最低の版に届かない）。断っていないときは鍵を書かない |
| （a の続き） | `isRelayUpdateRecommended` | 真偽。GRS Relay の版が、ページの勧める版に届かないとき `true` |
| （a の続き） | `isPageUpdateRecommended` | 真偽。ページの版が、GRS Relay の勧める版に届かないとき `true` |
| b | `updateRecommendation` | 1 つの鍵で言う。値は `updateRelay`・`openRelayPage`・`downloadRelayToConnect`・`openRelayPageToConnect` の 4 つ。何も無いときは鍵を書かない |

a の理由: 用語集の決まりに合わせた —— 真偽は is で始める（優先 13）、「無い」は鍵を書かないことで言う（優先 19）、名は指すものを言う（優先 9）。理由の値の名は、BGQA72 で決めた `grsJsonVersionTooOld` と同じ形（何の版か ＋ TooOld）にした。断られたことと勧めを別の鍵にすると、1 つの名が 1 つの種類の値だけを持つ（OKPN）。b は 1 つの鍵に「断られた」と「勧める」の 2 つの意味が混ざる。

a の 2 つの理由の値は、道具の拒否の理由（表 T-400 の `AV-4` の `RefusalReason`。`grsJsonVersionTooOld`・`pageNotConnected` など）と同じ 1 つの名前空間に足す。`AV-4` は「理由の名は 1 つの名前空間で、同じ名を使う」と決めているので、別の名の集まりを作らない。`connectionRefusalReason` は、その名前空間のうちの 2 つの値だけを取る。

回答:a

## 自由欄

回答:
