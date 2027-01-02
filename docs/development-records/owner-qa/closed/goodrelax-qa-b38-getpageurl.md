BGQA38

# AI が GRS のページのアドレスを得る道具（getPageUrl）を β に入れるか

> 🔄 **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 *と斜体は、前回から変わった所です（`f` で を検索すると順に飛べます）。初版には付きません。*
> - 強調したい所には ★ を付けてかまいません。

🔄 *閉じた（残 0）。作った日: 2026-12-08（JST）。閉じた日: 2026-12-09（JST）。元にした develop: `37c88e81`。*

## 決まったこと

| 問い | 決めたこと | 裁定 |
|:---|:---|:---|
| アドレスを得る恒久の直しはどれにするか | 取次が自分で答える道具を足し、案内文の 1 行目で呼ばせる（B1） | JDG-3175 |
| Chat と Code で取次を 1 つにする直し | β の後に残す | JDG-3176 |
| 道具の名（問 2） | `readPageUrl`。仮の名 getPageUrl は使わない（規則 03 の「getX と書かない」、読む道具はみな read…） | JDG-4581 |
| 答えのキー（問 3） | `pageUrl`（用語集にある語）と `isPageConnected`（新しい語）の 2 つ。ページがつながっていなくても答える | JDG-4582 |
| β に入れるか（問 1） | β に入れる。最後の合流に間に合わなければ、β を待たせる（答え b）。見積もりは仕事 7〜10 時間 | JDG-4583 |
| `isPageConnected` を is で始める理由 | JDG-4482 が最新の真偽の名の基準（オーナーが 2026-12-08 に確かめた）。三人称の動詞は呼ぶ側が 1 回の呼び出しに頼む振る舞いのフラグだけに使う。これは取次が返す今の状態なので is | JDG-4482 |
| 🔄 *ダウンロードのページの手順 5 の頼み文（問 4）* | 🔄 *英語（正）: Call the GRS Relay MCP tool readPageUrl and show the returned pageUrl exactly, including everything after #. 日本語（併記）: GRS Relay の MCP ツール readPageUrl を呼び、返ってきた pageUrl を # 以降まで一字も変えずに示せ。「β 版で簡単にする予定です」の行は日英とも消す* | 🔄 *JDG-4584* |

### いまの姿（測った数）

- いまの取次の道具は 28 個。アドレス（`pageUrl`）を返すのは、ページがつながっていないときの断り `pageNotConnected` だけ。つながっているときは、どの道具もアドレスを返さない。
  - 測った命令: `python3 -c "import json;print(len(json.load(open('src/adapter/mcp-tool-translator/mcp-tool-descriptions.json'))['tools']))"`
- 28 個の道具に `get` で始まる名は 0 個。読む道具は `read…` で始まる（`readSchema`・`readDocument` ほか）。規則 03 の命名の表は「⛔ `getX` と書かない」と書く（`docs/development-rules/03-implementation.md` 333 行）。
- ダウンロードのページの手順 5 は、いま「`agentApiVersionUtc` を呼び、`pageUrl` を示せ」と頼ませ、その下に小さい字で「アドレスを尋ねる手順は、β 版で簡単にする予定です。」（英語 1 か所・日本語 1 か所、`docs/download/index.html` 293 行・467 行）と書いている。
  - 測った命令: `grep -n "簡単にする予定\|simpler in the beta" docs/download/index.html`

## 🔄 *仕様の案の要点（参考。Designer が CR-846 に書きます）*

EARS（表 T-107 の新しい行は `AM-36`）:

1. `GRS` は、取次の道具に、ページのアドレスを答える道具 `readPageUrl`（表 T-107 の `AM-36`）を持たせること。
2. `GRS` は、取次で、`AM-36` に、`pageUrl`（`#` 以降まで含むアドレスの全部）と `isPageConnected`（いまページが取次につながっているか）を返すこと。
3. ページが取次につながっていない間も、`GRS` は、取次で、`AM-36` に答えること —— 断り `pageNotConnected` を返さない。
4. `GRS` は、表 T-107 の `AM-30` と `AM-36` だけを取次で答え、ページにこの 2 つのメンバを持たせないこと（`AG-12` の ④ を広げる）。
5. `GRS` は、取次で、MCP の初期化の答えの案内の 1 行目に、アドレスがほしいときと作業を始めるときは `AM-36` を呼ぶことを書くこと。
6. `GRS` は、`AM-36` の道具の説明に、address・URL・connect・open の語を入れること（JDG-3175）。

Gherkin の場面（1 つ目）:

```gherkin
Scenario: The AI asks for the page address before any page is connected
  Given the relay has started and no GRS page is connected
  When the AI calls readPageUrl
  Then the answer holds pageUrl starting with "http://127.0.0.1:" and holding a part after "#"
  And the answer holds isPageConnected false
  And the answer is not the refusal pageNotConnected
```

範囲の外: Chat と Code で取次を 1 つにする直し（JDG-3176、β の後）。アドレスを固定する直し（CR-697）。
