BGQA49

# 🔄 *GRS Relay に接続できなかったときと、版が違うときの知らせの文（CR-882 の RS-100・RS-101）（閉じた）*

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

🔄 *残 1（❓ で検索。自由欄だけ。2026-12-12 にすべての問いの結論が出た）*

2026-12-12 作成（JST）。元にした枝: `claude/project-thread-ex41vt` の `0d92f7fd`（[PR 72](https://github.com/GoodRelax/gr-scheduler/pull/72)、CR-882）。

## いまの姿

- CR-882 は、BGQA43 の問 5 a・問 6 a の文を、知らせ RS-100 と RS-101 にそのまま当てた（`docs/spec/_source/display-words.json`）。
- GRS のページは、次の 3 つを見分けられない。どれもページには「WebSocket が開く前に閉じた」としか見えない（仕様 `AG-14` の ⑤）。
  1. 人が Edge の「ローカル ネットワーク」の許可を断った。
  2. GRS Relay が止まっている（AI のアプリが GRS Relay を起動し直すと、口と鍵が変わる）。
  3. 貼ったアドレスの口が違う（古いアドレスを貼った）。
- 版の照合（BGQA43 の問 5 a）は、GRS のページと GRS Relay のどちらが古くても断る。手元の GRS.html が古いときは、GRS Relay ではなく GRS.html のほうを新しくする必要がある。

---

### ✅ 問 1. RS-100（貼ったアドレスに接続できなかった）の文

いまの文は 1 だけを言うので、2 と 3 のときに違う手当てを勧めます。

| | 日本語 | 英語 |
|:---|:---|:---|
| いまの文（BGQA43 の問 6 a） | ブラウザーが GRS Relay への接続を止めました。<br>アドレス バーの左のボタンで「ローカル ネットワーク」を許可してから、もう一度接続してください | The browser blocked the connection to GRS Relay.<br>Allow "Local network" with the button at the left of the address bar, and connect again. |
| a ★推奨 | GRS Relay に接続できませんでした。<br>アドレス バーの左のボタンで「ローカル ネットワーク」を許可しているか確かめ、AI に readPageUrl を呼ばせて、返ってきた pageUrl を貼り直してください | Could not connect to GRS Relay.<br>Check that "Local network" is allowed with the button at the left of the address bar, then ask the AI to call readPageUrl and paste the returned pageUrl again. |

- a: 1〜3 のどれでも当たる手当てを、上から順に言う。許可を確かめるのが先、アドレスを取り直すのが後。
- b: いまの文のまま。

回答: 返ってきた pageUrl を貼り直してください で、よく分からなくなった。  主語、動詞、他動詞の場合は目的語を明記しろ。 NDD基準に従え。

### ✅ 問 2. RS-101（GRS のページと GRS Relay の版が違う）の文

いまの文は「GRS Relay を新しくする」だけを言うので、手元の GRS.html が古いときに違う手当てを勧めます。いまの英語は Claude が起こした文で、まだ裁定を受けていません。

| | 日本語 | 英語 |
|:---|:---|:---|
| いまの文（BGQA43 の問 5 a の例） | GRS Relay の版が違います。<br>ダウンロードページで新しい GRS Relay をダウンロードしてください | The GRS Relay version does not match the GRS page.<br>Download the latest GRS Relay from the download page. |
| a ★推奨 | GRS のページと GRS Relay の版が違います。<br>ダウンロードページで、GRS と GRS Relay の両方を新しい版にしてください | The GRS page and GRS Relay are different versions.<br>On the download page, download the latest GRS and GRS Relay. |

- a: どちらが古くても当たる。公開の GRS（github.io）は開き直すだけで新しくなるので、手間が増えるのは手元の GRS.html を使う人だけ。
- b: いまの文のまま（英語もいまの文で決める）。

回答: a だが、ダウンロードページがどこか分からんぞ。  ダウンロードページを開きますか？ yes/ no が欲しいな。

### ✅ 問 1 の 2. RS-100 の文の案（問 1 の答え「主語、動詞、目的語を明記しろ」を当てた）

| 所 | 日本語 | 英語 |
|:---|:---|:---|
| 文 | GRS のページは GRS Relay に接続できませんでした | The GRS page could not connect to GRS Relay. |
| 次の一手 | アドレス バーの左のボタンで「ローカル ネットワーク」を許可してください。次に、AI に readPageUrl を呼ばせてください。AI が新しい pageUrl を答えます。最後に、「Agent API」を押し、「GRS Relay に接続する」の窓の入力欄に、AI が答えた pageUrl を貼ってください | Allow "Local network" with the button at the left of the address bar. Next, ask the AI to call readPageUrl. The AI answers a new pageUrl. Last, press Agent API, and paste the pageUrl that the AI answered into the field of the Connect to GRS Relay window. |

注: GRS が RS-100 を出した後、「Agent API」は無効に戻ります。人が「Agent API」を 1 度押すと、GRS は「GRS Relay に接続する」の窓をもう一度開きます。

| 選択肢 | 中身 |
|:---|:---|
| **a（推奨）** | この文でよい |
| b | 直す（直したい所を回答に書く） |

回答:AI に readPageUrl を呼ばせてください。の意味が分からん。 ユーザーは何をしたらいいの？ それとやることが多いな... もっとシンプルにならんのか？ ならない場合はせめて1. 2. ... と箇条書きにしろ。  
「Agent API」/ 「GRS Relay に接続する」が何のことかわからん。　 GRSの「Agent API」ボタン (ロボの顔マーク) ってことか？ ならそう書け   …ボタンかアイコンかは用語集に合わせろ。

### 🔄 *✅ 問 1 の 3. RS-100 の文と、接続できなかったときの GRS の動き（問 1 の 2 の答え「ユーザーは何をしたらいいの？」「箇条書きにしろ」を当てた）*

用語集では、IC-20 はアイコンの名簿の行である。そこで文は、このアイコンを「ロボットの顔の「Agent API」アイコン」と呼ぶ。

文（a・b に共通）: 「GRS は GRS Relay に接続できませんでした」/ "GRS could not connect to GRS Relay."

| 選択肢 | GRS の動き | 次の一手（日本語） | 次の一手（英語） |
|:---|:---|:---|:---|
| **a（推奨）** | 接続できなかったとき、GRS は「Agent API」を無効に戻さない。GRS は、人が貼った文字を残したまま、窓をもう一度開く。人の手順は 3 つに減る | 1. アドレス バーの左のボタンを押し、「ローカル ネットワーク」を許可してください。<br>2. 窓の「接続する」をもう一度押してください。<br>3. それでも接続できないときは、AI に「GRS Relay のアドレスを教えて」と頼み、AI が答えたアドレスを窓に貼り直してください。 | 1. Press the button at the left of the address bar, and allow "Local network".<br>2. Press Connect in the window again.<br>3. If GRS still cannot connect, ask the AI "Tell me the GRS Relay address", and paste the address that the AI answers into the window. |
| b | 今の仕組みのまま。接続できなかったとき、GRS は「Agent API」を無効に戻す。人の手順は 4 つ | 1. アドレス バーの左のボタンを押し、「ローカル ネットワーク」を許可してください。<br>2. AI に「GRS Relay のアドレスを教えて」と頼んでください。<br>3. GRS の、ロボットの顔の「Agent API」アイコンを押してください。<br>4. 開いた窓に AI が答えたアドレスを貼り、「接続する」を押してください。 | 1. Press the button at the left of the address bar, and allow "Local network".<br>2. Ask the AI "Tell me the GRS Relay address".<br>3. In GRS, press the Agent API icon (the robot face).<br>4. Paste the address that the AI answered into the window that opens, and press Connect. |
| c | 直す | 直したい所を回答に書く | — |

回答:a

### 🔄 *✅ 問 1 の 4. 窓の入力欄の下の説明（addressHint）も同じ言い方に直すか*

いまの文: 「AI に readPageUrl を呼ばせ、返ってきた pageUrl を # 以降まで貼ってください。」

| 選択肢 | 日本語 | 英語 |
|:---|:---|:---|
| **a（推奨）** | AI に「GRS Relay のアドレスを教えて」と頼み、AI が答えたアドレスを全部貼ってください。 | Ask the AI "Tell me the GRS Relay address", and paste the whole address that the AI answers. |
| b | 直す（直したい所を回答に書く） | — |

注: 人がこう頼むと、AI は readPageUrl を呼ぶ。GRS Relay が AI に最初に渡す案内が、そうするよう教えているためである。

回答:a

### ✅ 問 2 の 2. 版が違うときの問いかけ（QN-18、はい / いいえ）の文の案（問 2 の答え「ダウンロードページを開きますか？ yes/ no が欲しい」を当てた）

| 日本語 | 英語 |
|:---|:---|
| GRS のページと GRS Relay の版が違います。ダウンロードページを開きますか？ ダウンロードページで、GRS と GRS Relay の両方を新しい版にしてください | The GRS page and GRS Relay are different versions. Open the download page? On the download page, download the latest GRS and GRS Relay. |

注: 人が「はい」を押すと、GRS はダウンロードページ（S-350）をブラウザーの新しいタブで開きます。人が「いいえ」を押すと、GRS は何もしません。どちらを押しても、GRS は GRS Relay に接続し直しません。

| 選択肢 | 中身 |
|:---|:---|
| **a（推奨）** | この文でよい |
| b | 直す（直したい所を回答に書く） |

回答:a

### ✅ 問 3. 「GRS Relay に接続する」の窓の、用語集での名

場面: 用語集は、画面の部品ごとに英語の名を 1 つ持つ。仕様と AI 向けの説明は、この名で窓を指す。この名は画面には出ない。

| 選択肢 | 名 | 中身 |
|:---|:---|:---|
| **a（推奨）** | GRS Relay Connection Dialog | GRS Relay を略さない。用語集の「GRS Relay」と同じ書き方になる |
| b | Relay Connection Dialog | 短い。「Relay」だけでは、何の Relay かが名から読めない |
| c | 別の名 | 名を回答に書く |

回答:a

---

## 答えを当てる所（参考）

どちらの問いも、`docs/spec/_source/display-words.json` の RS-100・RS-101 の `text` と `nextStep`（日英）を替えて `npm run gen` を走らせ、`tests/contract/t-233-reason-words-tell-the-row.contract.test.ts` の対の記録を、場面と文を読み合わせてから更新するだけです。仕様の文（`AG-14` の ⑤、`AG-12` の ⑦）と知らせの場面は変えません。

## ❓ 自由欄

回答:
