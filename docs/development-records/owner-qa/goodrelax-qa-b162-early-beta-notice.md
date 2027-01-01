BGQA162
# 古い β のファイルを直した時の、GRS CLI の知らせの言い方

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

残 0 ✅

裁定の正本: `docs/development-records/rulings.md` の JDG-5109（2027-01-01、統合役が記録した）。

作成 2027-01-01（JST）

## ✅ 問 1. 「beta」を「early beta」に変えてよいか

**場面:** GRS CLI（GoodRelax Scheduler Command Line Interface）は、AI や人がコマンドで予定のファイルを直す道具です。公開する GRS CLI で古い形式のファイルを直すと、ファイルは新しい形式（GRS JSON 2.0.0）で保存されます。GRS CLI は、古い GRS では開けなくなる事を 1 行で知らせます。知らせは英語だけです。

ファイルが「先行 β 版」の GRS で保存した物のとき、知らせの言い方があいまいになります。先行 β 版は、2026-11-29 の形式で保存する GRS で、今公開している β 版より前の物です。

**困る事:** 次に公開する GRS も β 版です。今の文は「β の形式しか知らない GRS は開けない」と読めるので、読む人は、新しい β 版でも開けないと取り違えます。実際は、新しい β 版で開けます。

`plan.json` というファイルを直した時の全文です。変えるのは、`beta` の前に `early` を足す所だけです。

| | 英語（画面に出る文） | 日本語の意味 |
|:---|:---|:---|
| 今 | GoodRelax Scheduler Command Line Interface saves plan.json as GRS JSON 2.0.0; a GRS that knows only the beta format cannot open the file. | GoodRelax Scheduler Command Line Interface は plan.json を GRS JSON 2.0.0 で保存します。β 版の形式しか知らない GRS は、このファイルを開けません。 |
| 案 | GoodRelax Scheduler Command Line Interface saves plan.json as GRS JSON 2.0.0; a GRS that knows only the early beta format cannot open the file. | GoodRelax Scheduler Command Line Interface は plan.json を GRS JSON 2.0.0 で保存します。先行 β 版の形式しか知らない GRS は、このファイルを開けません。 |

**ほかの所の呼び名:** 変換ページ、ダウンロードページ、今の β 版のリリースノートは、どれも「early beta」（日本語は「先行 β 版」）と呼んでいます。知らせの文で「beta」とだけ呼ぶのは、GRS CLI のこの 1 か所です。

**変わらない所:** 今公開している β 版（GRS JSON 1.x）のファイルを直した時は「a GRS that knows only GRS JSON 1.x cannot open the file」と出ます。α 版のファイルの時は「the alpha format」と出ます。どちらも正しいので、変えません。GRS CLI が答えの JSON に入れる、直す前の形式の名 `beta` は、プログラムが読む値なので、これも変えません。

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）「the early beta format」に変える** | 変換ページと同じ呼び名になり、新しい β 版と取り違えません。変わるのは、この知らせの 1 語だけです |
| b 今の「the beta format」のまま | 直す仕事は要りません。先行 β 版のファイルを直した人が、新しい β 版でも開けないと取り違えるおそれが残ります |

回答: GRS JSON 1.*.* で始まる 古い形式  とかで でいいんじゃない？  わざわざバージョンの別名を言わんでもいいやろ。

## 自由欄

回答:
