BGQA69

# ダウンロードページの「うまくいかないとき」の文と、止める節の語（閉じた）

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

🔄 *残 0（❓ で検索）*

🔄 *作成 2026-12-14（JST）。2026-12-14 にオーナーが 2 問とも a で答え、閉じた。材料は PR 82 の後を継ぐ枝 `claude/project-thread-8xdd9z`（develop の `0be685fb` を合流済み）の `docs/download/index.html` と、Reviewer の指摘（F1〜F3・N1）。仕様は `docs/spec/_assets/design-mcp-relay.md` の 6 節（279〜280 行）、`AG-12` の ②、`AG-14`、表 T-668 の `IMPS-1068`。番号 BGQA69 は仮であり、Integrator が手元で確かめる。*

## 決まったこと

| 問 | 決まったこと | 裁定 |
|:---|:---|:---|
| 手順 8 の文 | 「ヘッダーの Agent API ボタン を押します。押された見た目になれば Claude と GRS の接続は完了です。」（英語は「Click the Agent API button in the header. When the button looks pressed, Claude and GRS are connected.」） | UAT 2026-12-13（rulings.md への行は Integrator が足す） |
| 止める節の見出し | 「止める・アンインストール」／「Turn off or uninstall GRS Relay」 | UAT 2026-12-13（同上） |
| ボタンの見た目 | GRS は、GRS Relay に繋がった後でだけ、Agent API ボタンを押された見た目にする | JDG-4646 |
| 🔄 *問 1. 右上の点の言い方* | 🔄 *a —— 色を言わない。「ボタンの右上に点が出たまま」／「a dot stays at the top right of the button」。項の文は下の問 1 の案のとおり* | 🔄 *BGQA69 の問 1（JDG は Integrator が振る）* |
| 🔄 *問 2. 止める節の本文の語* | 🔄 *a —— 見出しに揃える。「アンインストールするときは、同じ画面の アンインストール をクリックします。」／「To uninstall GRS Relay, click Uninstall there.」* | 🔄 *BGQA69 の問 2（JDG は Integrator が振る）* |

## 🔄 *✅ 問 1. 「押された見た目にならない」の項の文（右上の点の言い方を含む）*

場面: Agent API ボタンを押しても GRS のページが GRS Relay に繋がらないとき、GRS は、ボタンを塗らずに、ボタンの右上に小さな点を出す（`IMPS-1068`。点の色は注意の色 `S-153`、明るい画面で `#a8600f`、暗い画面で `#e0a353`。径は画面で 4px）。ダウンロードページは、点の呼び名をまだ持たない。点の呼び名は外に出る新しい言葉なので、オーナーの裁定を取る。

今の枝に入れた文（案 a）は次のとおり。ほかの案は、太字の見出しの言い方だけを変える。

項の見出しと本文（日本語）:

> **Agent API ボタンを押しても押された見た目にならず、ボタンの右上に点が出たままになる。** 点は、Agent API がオンで、GRS のページが GRS Relay に接続されていないことを示します。次を試してください。
> - Claude に GRS のページのアドレスをもう一度尋ね（手順 5）、アドレスを # の後ろまでまるごと新しいタブで開いてください。開いたタブで Agent API ボタンをクリックします。
> - Claude が答えたアドレスから開いていない GRS のタブ（たとえば PC のファイルから開いた GRS.html）では、Agent API ボタンを 2 回クリックします（オフにしてからオンにする）。GRS Relay 接続ダイアログ が開くので、Claude が答えたアドレスをまるごと貼り、接続する をクリックしてください。
> - ほかの GRS のタブが既に GRS Relay に接続していないか確かめてください。GRS Relay に接続できる GRS のページは、アドレスによらず 1 つだけです。ほかのタブの Agent API ボタンをクリックしてオフにするか、ほかのタブを閉じてください。

項の見出しと本文（英語）:

> **You clicked the Agent API button, but the button does not look pressed, and a dot stays at the top right of the button.** The dot shows that Agent API is on but the GRS page is not connected to GRS Relay. Try the following:
> - Ask Claude for the address of the GRS page again (step 5), and open the whole address, with the part after #, in a new tab. Then click the Agent API button in the new tab.
> - In a GRS tab that you did not open from Claude's address (for example, a GRS.html opened from a file on your PC), click the Agent API button twice (off, then on). The GRS Relay Connection dialog opens. Paste the whole address from Claude and click Connect.
> - Check that no other GRS tab is already connected to GRS Relay. GRS Relay connects only one GRS page at a time, whatever the address of the page. In the other tab, click the Agent API button to turn Agent API off, or close the other tab.

「GRS のページが接続されていないと Claude が言う」の項も、同じ点の言い方を使う（「ボタンの右上に点が出たままのときは、下の 点の項 を見てください。」／「If a dot stays at the top right of the button, see the item about the dot below.」）。

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）** | 色を言わない。「ボタンの右上に点が出たまま」／「a dot stays at the top right of the button」。上の文のとおり |
| b | 色を言う。「ボタンの右上にオレンジ色の点が出たまま」／「an orange dot stays at the top right of the button」。代償: 暗い画面の点は薄い橙で、明るい画面の点は茶に近く、「オレンジ」と見えない人がいる。点の色を変えると、ページの文も直す |
| c | 見出しは点を言わず「押された見た目にならない」のまま。点は本文の 1 文目だけで言う。代償: 読み手は、見出しだけでは「押し損ねた（オフのまま）」と「オンだが繋がっていない」を見分けられない |

推奨の理由: 点は 1 つしか出ないので、場所だけで指す物が 1 つに決まる。色は画面の明るさで違って見え、色の名は外れやすい。

🔄 *回答: a*

## 🔄 *✅ 問 2. 止める節の本文の「削除する / remove」を、見出しの「アンインストール / uninstall」に揃えますか？*

場面: 止める節の見出しは、UAT（2026-12-13）の裁定で「止める・アンインストール」／「Turn off or uninstall GRS Relay」になった。同じ節の本文は、まだ次のとおり古い語を持つ。

- 日本語: 「削除するときは、同じ画面の アンインストール をクリックします。」
- 英語: 「To remove GRS Relay, click Uninstall there.」

`docs/development-rules/user-wording.md` の `UW-7` は「アンインストールする / uninstall」を正とする。「削除する」「remove」は `UW-7` の避ける語ではないので、規則の違反ではない。数え方: `grep -n "削除\|remove" docs/download/index.html` の画面の文の当たりは、上の 2 か所だけ（スクリプトの `removeAllRanges` を除く）。

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）** | 揃える。日本語「アンインストールするときは、同じ画面の アンインストール をクリックします。」／英語「To uninstall GRS Relay, click Uninstall there.」 |
| b | 今のまま。見出しは「アンインストール」、本文は「削除する / remove」。代償: 同じ節で、同じ操作を 2 つの語で呼ぶ |

推奨の理由: 見出しと本文と Claude Desktop のボタンの名（アンインストール / Uninstall）が同じ語になり、読み手は 1 つの操作だと分かる。

🔄 *回答: a*

## 🔄 *✅ 自由欄*

🔄 *回答: （空）*
