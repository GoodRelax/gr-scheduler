BGQA153
# GRS Relay のフォルダの許可: 残りの 3 問

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

残 0 ✅

裁定の正本: `docs/development-records/rulings.md` の JDG-5080〜JDG-5082（2026-12-31、統合役が記録した）。

作成 2026-12-31（JST）。BGQA150 の答えはそのまま使います。同じ事はもう聞きません。PC での確かめの後に増えた事だけを聞きます。

## 決まったこと（BGQA150 の答え）

| 問い | 答え | 決まった中身 |
|:---|:---|:---|
| 問 1 | a | 「いつもよい」は、中のフォルダにも効く。狭い窓で切れたので、意味を変えずに説明を短くする:「「いつもよい」は、このフォルダと中のフォルダへの、次からの保存も許します。」 |
| 問 2 | a（念のための問いが 4 つ。下で答えます） | 許可したフォルダは `C:\Users\<name>\.gr-scheduler\allowed-save-folders.txt` に 1 行ずつ残す |
| 問 3 | a | README・設定の説明・断りの文を、案の文にする。変わる所だけを、下の問 2 と問 3 で聞く |

**問 2 の念のための問いへの答え**

| 問い | 答え |
|:---|:---|
| アクセスできるの？ | できます。`C:\Users\<name>\` は自分のフォルダなので、管理者の許可なしで読み書きできます。メモ帳でも開けます |
| GRS Relay をインストールしたフォルダに置かなくていいの？ | 置かないほうが安全です。Claude Code のプラグインのフォルダは、更新のたびに場所が変わります（Claude Code の公式の説明）。インストールしたフォルダに置くと、更新で許可の記録を見失います |
| 他に置くものって何？ | 今はありません。このファイル 1 つだけです |
| 業界の慣習に合ってる？ | 合っています。AWS の道具は `C:\Users\<name>\.aws`、Claude Code は `C:\Users\<name>\.claude` に設定を置きます。Windows だけのアプリでは `AppData` の中も一般的ですが、`AppData` は初めは隠れていて、メモ帳で開くときに見つけにくくなります |

置き場所を変えたいときだけ、自由欄に書いてください。

## ✅ 問 1. Windows の一時フォルダ（Temp）にも、聞かずに保存してよいか

GRS Relay は、Claude Code が「開いている」「足してある」と答えたフォルダには、聞かずに保存します。オーナーの PC では、Claude Code が Temp（`C:\Users\<name>\AppData\Local\Temp`）も答えました。Claude Code の設定ファイル `settings.json` に、Temp が書いてあるためです。

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）聞かずに保存する** | Temp を特別に扱わない。決まりが 1 つで済む。嫌な人は、`settings.json` から Temp の行を消せばよい |
| b Temp だけは、保存の前に聞く | Windows が Temp のファイルを片付けて、保存したスケジュールが消えることがある。聞けば、保存の前に気づける |

回答:a

## ✅ 問 2. Claude Desktop の設定の説明は、今の文のまま残してよいか

BGQA150 の問 3 では、設定「Save folder」の説明を、Claude Code と Claude Desktop の両方で替える案に a をもらいました。その後の PC での確かめで、Claude Desktop には「保存してよいですか？」の問いが出ないと分かりました。Claude Desktop では、保存先のフォルダの中だけに保存します。

| アプリ | 設定の説明（英語だけ） | 日本語の意味 |
|:---|:---|:---|
| Claude Code（替える。答え済み） | GRS Relay saves a file here when the AI gives only a file name. GRS Relay makes the folder on the first save. | AI がファイルの名だけを指定すると、GRS Relay はここに保存する。最初の保存のときに GRS Relay がフォルダを作る |
| Claude Desktop（今の文） | The AI saves files only inside this folder. It is made on the first save. | AI は、このフォルダの中にだけファイルを保存する。フォルダは最初の保存のときにできる |

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）Claude Desktop は今の文のまま残す** | 「このフォルダの中にだけ」が、Claude Desktop では正しい |
| b Claude Desktop も Claude Code と同じ文に替える | 文は 1 つで済む。ほかのフォルダには保存できない事が、説明から消える |

回答:a

## ✅ 問 3. 保存を断る理由の名と、Claude Desktop 向けに足す手順は、次のとおりでよいか

どちらも Claude が読む英語で、画面には出ません。Claude が、あなたに言い換えて伝えます。

**理由の名:** `saveFolderNotAllowed`（保存先のフォルダが許されていない）。今ある `saveFolderUnavailable`（フォルダを使えない）と分けるための、新しい名です。

**足す手順:** Claude Desktop で、保存先のフォルダの外に保存しようとしたときの断りの文に足します。

> In Claude Desktop, the person opens Settings > Extensions, clicks Configure on the GRS Relay row, chooses the folder with Browse in the Save folder field, and clicks Save. GRS Relay has one save folder: the new save folder replaces the current save folder.

日本語の意味: Claude Desktop では、「設定 ›★デスクトップアプリ> 拡張機能>管理」を開き、GRS Relay の行の「設定」をクリックし、「Save folder」の欄の「参照」でフォルダを選び、「保存」をクリックする。保存先のフォルダは 1 つなので、新しいフォルダは今のフォルダと入れ替わる。

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）名も手順も、案のとおり** | Claude が、断られた理由と、保存先の変え方を正しく伝えられる |
| b 直したい所がある | 直したい言葉を書く |

回答:★を参照。  今のClaudeデスクトップがそうなっている。

## 自由欄

回答:
