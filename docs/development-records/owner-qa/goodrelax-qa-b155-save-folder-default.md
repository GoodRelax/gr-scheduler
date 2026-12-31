BGQA155
# 初めの保存先のフォルダと、プラグインの紹介文

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

残 0 ✅

裁定の正本: `docs/development-records/rulings.md` の JDG-5088・JDG-5089（2026-12-31、統合役が記録した）。

作成 2026-12-31（JST）。今日の PC での確かめで見つかった事だけを聞きます。

## ✅ 問 1. OneDrive を使う PC で、初めの保存先のフォルダをどこにするか

**場面:** あなたは Claude Desktop に GoodRelax Scheduler Relay の拡張機能をインストールし、設定に触らずに、Claude に「計画.json に保存して」と頼みます。

**今の困り事:** 設定の画面の「Save folder」には `${DOCUMENTS}/GRS` と出ます。「ドキュメントの中の GRS」と読めます。ところが、実際のファイルは別の「Documents」にできます。OneDrive を使う PC には、「Documents」が 2 つあるためです。オーナーの PC でも、試験用の拡張機能で同じ事が起きました。

| どちらの「Documents」か | 場所 |
|:---|:---|
| エクスプローラーの左の「ドキュメント」が開く方 | `C:\Users\<name>\OneDrive\Documents` |
| 今、ファイルができる方 | `C:\Users\<name>\Documents` |

どちらの案でも、設定の画面に出る場所と、ファイルができる場所は同じになるように直します。違うのは、場所です。

| 選択肢 | 保存した後に見る物 | 良い所と、失う物 |
|:---|:---|:---|
| **a（推奨）今ファイルができる場所のままにし、設定の画面の字を合わせる** | ファイルは `C:\Users\<name>\Documents\GRS\計画.json` にできます。エクスプローラーの左の「ドキュメント」を開いても、GRS フォルダは見えません。設定の画面には `${HOME}/Documents/GRS` と出ます（`${HOME}` は `C:\Users\<name>\`） | 前に保存したファイルと同じ場所なので、ファイルが 2 か所に分かれません。どの PC でも同じ場所です。OneDrive はファイルをクラウドに写しません |
| b エクスプローラーの「ドキュメント」の中に変える | ファイルは `C:\Users\<name>\OneDrive\Documents\GRS\計画.json` にできます。エクスプローラーの左の「ドキュメント」を開くと、GRS フォルダが見えます。設定の画面は `${DOCUMENTS}/GRS` のままです | OneDrive がファイルをクラウドに写します。失う物は、下の 3 つです |

**b で失う物**

1. 前に保存したファイルは `C:\Users\<name>\Documents\GRS` に残り、新しいファイルと 2 か所に分かれます。
2. 「ドキュメント」の本当の場所を Windows に聞くために、GoodRelax Scheduler Relay がほかのプログラムを起動します。ダウンロードページと README の「ほかのプログラムを起動するのは、GRS のページをブラウザーで開くときだけ」という約束を変えることになります。
3. 会社の PC では、守りのソフトが、ほかのプログラムの起動を止めることがあります。止められると、ファイルは a と同じ場所にでき、設定の画面と食い違います。

どちらの案でも、Claude は、保存したファイルの場所をあなたに伝えられます。設定の「参照」でフォルダを選んで「保存」をクリックすれば、好きなフォルダに変えられます。a では、「エクスプローラーのドキュメントとは別の場所です」という注意を、ダウンロードページに残します。

回答:a

## ✅ 問 2. プラグインの紹介文から「Cowork」を消してよいか

**場面:** Claude Code でプラグインの配布元を足す人が、紹介文（英語だけ）を読みます。今の文は、前にオーナーが決めた文です。

**変えたい理由:** Claude Desktop では、Cowork とチャットが 1 つの画面になりました。Pro・Max・Ultra では 1 つになり、Team と Enterprise では管理者が切り替えた所だけです（[公式の説明](https://claude.com/docs/cowork/overview)）。オーナーの PC にも、もう Cowork の画面はありません。1 つになった画面でプラグインが動くかは、まだ確かめていません。

| | 英語 | 日本語の訳 |
|:---|:---|:---|
| 今 | GoodRelax Scheduler (GRS) for Claude Code and Cowork: GoodRelax Scheduler Relay and GoodRelax Scheduler Command Line Interface in one plugin. | Claude Code と Cowork のための GoodRelax Scheduler (GRS)。GoodRelax Scheduler Relay と GoodRelax Scheduler Command Line Interface が 1 つのプラグインに入っています。 |
| 新しい文 | GoodRelax Scheduler (GRS) for Claude Code: GoodRelax Scheduler Relay and GoodRelax Scheduler Command Line Interface in one plugin. | Claude Code のための GoodRelax Scheduler (GRS)。GoodRelax Scheduler Relay と GoodRelax Scheduler Command Line Interface が 1 つのプラグインに入っています。 |

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）新しい文に変える** | Claude Code だけを書きます。ダウンロードページと README も同じにし、Claude Desktop の人には、動くと確かめた拡張機能を案内します。Cowork の画面が残る Team と Enterprise の人には、プラグインを使えるかもしれない事が伝わりません |
| b 今の文のまま残す | Cowork の画面が残る人にも伝わります。Cowork の画面が無い人は、何を指すか分かりません |

回答:a

## 自由欄

回答:
