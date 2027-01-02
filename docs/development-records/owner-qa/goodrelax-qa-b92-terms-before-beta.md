BGQA92

# β 版の前にそろえる用語と、AI に返す新しい英語の文で、オーナーに決めてほしい 12 個

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

残 0（❓ で検索）

作成 2026-12-26（JST）。決めたのに入っていない用語（画面に見える 22 件、仕様の文だけの 31 件）を直す前に、言い換えの文と、決まりが 2 通りに読める所を聞きます。問 9〜11 は、Agent API 2.0.0 で AI の縦ズームを命令にするときに、AI へ返す英語の文です。GRS JSON のキーと値は、どの問でも変えません。数は develop の e2f13ed7 で数えました。

## まとめて答える欄

12 問とも推奨でよいときは、下に「全部推奨どおり」とだけ書いてください。違う問だけ、違う問の回答欄に書いてください。

回答:

## 決まったこと

| 問い | 決まり | 裁定 |
|:---|:---|:---|
| BGQA89 の問 7「日程データ」「日程表」をどこまで直すか | 「連休中のβ版リリース前に用語は統一する。」後で承認した 2 か所（仕様書の目的の文 PUR-1、紹介ページのドラッグ＆ドロップの 2 文）も含めて、全部直す | BGQA89 の問 7 |
| データの日本語の名 | 「日程データ」は「スケジュールデータ」と書く | JDG-3353・JDG-3358 |
| 「日程表」 | 「日程表」と書かない。画面の区分を指すときは、スケジュールキャンバスかタスクグループレーンズと書く | JDG-3357 |
| schedule の日本語の名 | 「スケジュール」。用語集の意味は「1 つのプロジェクトの作業の、予定と実績の日時の全体。GRS は、タスクを時間の軸に沿って並べた図として、スケジュールを描く。」 | JDG-3435 |
| 長音 | 伸ばす形で書く（ブラウザー・ポインター・フィルター） | JDG-3375 |

## ✅ 問 1. 仕様書の目的の文（PUR-1）を、どう言い換えるか

場面: 仕様書 1 章の目的の 1 行目です。オーナーが 11/28 に承認した文に「日程表」と「日程データ」が入っています（JDG-3882）。

| | 文 |
|:---|:---|
| 今 | 作図ソフトのような手軽さで**日程表**を描きながら、構造化した**日程データ**を出せるようにする |
| a | 作図ソフトのような手軽さで**スケジュール**を描きながら、構造化した**スケジュールデータ**を出せるようにする |
| b | 作図ソフトのような手軽さで描きながら、構造化した**スケジュールデータ**を出せるようにする |

| 案 | 中身 | 何が起きるか |
|:---|:---|:---|
| **a（推奨）** | 「日程表」を「スケジュール」に、「日程データ」を「スケジュールデータ」にする | 何を描くかが文に残る。用語集の「スケジュールを描く」と同じ言い方になる |
| b | 「日程表を」を消し、「日程データ」だけを直す | 文は短くなる。何を描くかが文から消える |

推奨の理由: 用語集の 2 つの語だけで書けて、何を描き何を出すかが 1 文で分かります。

a でも b でも、同じ決まりで下の文も直します。英語の文は今も schedule・schedule data と書いているので、変えません。違う所があれば回答に書いてください。

| 所 | 今 | 直した文 |
|:---|:---|:---|
| 仕様書 1 章の課題の表 CH-1 | 作図ソフトと同じ操作感で描きながら、構造化した日程データを出す | 作図ソフトと同じ操作感で描きながら、構造化したスケジュールデータを出す |
| 仕様書 3 章の見出し | 日程の画像から日程データを起こせる | 日程の画像からスケジュールデータを起こせる |
| 仕様書 3 章のユースケースのきっかけ | 作成者が日程の画像を日程データにするとき | 作成者が日程の画像をスケジュールデータにするとき |
| 紹介ページ「GRS とは」 | 作図の描きやすさと、日程データの構造を、1 つにした道具。 | 作図の描きやすさと、スケジュールデータの構造を、1 つにした道具。 |
| 紹介ページの課題と答え | 作図ソフトの日程表は絵であり、データにならない。 | 作図ソフトで描いたスケジュールは絵であり、データにならない。 |
| 紹介ページの課題と答え | GRS は、描く手軽さのまま、構造化した日程データを出す。 | GRS は、描く手軽さのまま、構造化したスケジュールデータを出す。 |
| README-ja（入手の項） | GRS Relay。開いている日程表を AI に扱わせるためのものです | GRS Relay。開いているスケジュールを AI に扱わせるためのものです |
| README-ja（入手の項） | 同じ PC の上の小さな HTTPS サーバーで日程表を開き・保存するデモです | 同じ PC の上の小さな HTTPS サーバーでスケジュールを開き・保存するデモです |
| README-ja（GRS Relay の項） | AI は、あなたが開いている日程表を読み、書き換え、… | AI は、あなたが開いているスケジュールを読み、書き換え、… |
| README-ja（形式の項） | 1 つのファイルに日程表の全体が入ります。 | 1 つのファイルにスケジュールの全体が入ります。 |
| README-ja（形式の項） | アプリと日程表を 1 つの HTML ファイルにまとめて…日程表を見て、編集できます。 | アプリとスケジュールを 1 つの HTML ファイルにまとめて…スケジュールを見て、編集できます。 |
| SECURITY.md | 日程表のデータはファイルとしてあなたの PC に置かれ、… | スケジュールデータはファイルとしてあなたの PC に置かれ、… |
| 画像から GRS JSON を作るプロンプトの説明 | 作図ソフト（PowerPoint など）や表計算ソフト（Excel など）で描いた日程表、… | 作図ソフト（PowerPoint など）や表計算ソフト（Excel など）で描いたスケジュール、… |

仕様書と試験の仕様の残り（試験の仕様 51 行、仕様書 1〜3 章の 11 行、用語集 4 行、試験のコード 4 行）は、指す物で言い換えます。スケジュールの全体を指す所は「スケジュール」、画面の区分を指す所は「スケジュールキャンバス」か「タスクグループレーンズ」にします。

回答:a

## ✅ 問 2. ファイルを落とす先を、紹介ページの 2 文でどう書くか

場面: 紹介ページの、サンプルの下の注と、AI で GRS JSON を作る手順の段 4 です。オーナーが 10/31 に承認した文です（JDG-3586）。GRS は、ファイルをウィンドウのどこに落としても開きます（仕様 OP-17・OP-19）。落とすあいだ、GRS はスケジュールキャンバスを薄く塗って囲みます（ドロップ案内）。

| | サンプルの下の注 | 手順の段 4 |
|:---|:---|:---|
| 今 | 日程表へドラッグ＆ドロップすると開く。<br>Drop a file onto the schedule to open the file. | AI が作った GRS JSON を、日程表へドラッグ＆ドロップする。<br>Drag and drop the GRS JSON the AI made onto the schedule. |
| a | GRS へドラッグ＆ドロップすると開く。<br>Drop a file onto GRS to open the file. | AI が作った GRS JSON を、GRS へドラッグ＆ドロップする。<br>Drag and drop the GRS JSON the AI made onto GRS. |
| b | スケジュールキャンバスへドラッグ＆ドロップすると開く。<br>Drop a file onto the Schedule Canvas to open the file. | AI が作った GRS JSON を、スケジュールキャンバスへドラッグ＆ドロップする。<br>Drag and drop the GRS JSON the AI made onto the Schedule Canvas. |

| 案 | 中身 | 何が起きるか |
|:---|:---|:---|
| **a（推奨）** | 落とす先を「GRS」と書く | パネルの上に落としても開くので、書いたとおりに動く。初めて読む人も分かる |
| b | 落とす先を「スケジュールキャンバス」と書く | ドロップ案内が塗る所と同じ名になる。初めて読む人は部品の名をまだ知らない |

推奨の理由: GRS はウィンドウのどこに落としても開くので、落とす先は GRS と書くのが正確です。

回答:a

## ✅ 問 3. 紹介ページの「単一 HTML の日程表エディタ」を、どう言い換えるか

場面: 紹介ページの一番上の見出しと、ページの説明（検索の結果に出る文）です。同じ行の「ブラウザ」と「エディタ」は、長音の決まり（JDG-3375）で「ブラウザー」「エディター」になります。

| | 見出し | ページの説明の終わり |
|:---|:---|:---|
| 今 | ブラウザで動く、単一 HTML の日程表エディタ。 | …全体日程を 1 枚で見渡す、単一 HTML の日程表エディタ。 |
| 英語（今） | A schedule editor in one HTML file that runs in the browser. | …: a schedule editor in one HTML file that puts many tasks on one row and shows the whole schedule on one page. |
| a | ブラウザーで動く、単一 HTML のスケジュールエディター。 | …全体日程を 1 枚で見渡す、単一 HTML のスケジュールエディター。 |
| b | ブラウザーで動く、単一 HTML でスケジュールを描く道具。 | …全体日程を 1 枚で見渡す、単一 HTML でスケジュールを描く道具。 |
| c | ブラウザーで動く、単一 HTML のスケジューラー。 | …全体日程を 1 枚で見渡す、単一 HTML のスケジューラー。 |

| 案 | 中身 | 何が起きるか |
|:---|:---|:---|
| **a（推奨）** | スケジュールエディター | 英語の schedule editor と 1 対 1 になる。英語は変えない |
| b | スケジュールを描く道具 | 描くことが前に出る。英語の editor と言葉がずれる |
| c | スケジューラー | 製品名の Scheduler と同じ語になる。日程を自動で組むソフトとも読める |

推奨の理由: 日本語と英語が同じ物を同じ語で言います。c は、紹介ページの「持たないもの」に挙げた自動日程を持つソフトと読めます。

回答:a

## ✅ 問 4. マイルストーンの形「〇」の日本語の名を、何にするか（BGQA93 で聞き直し）

場面: マイルストーンの形 circle の日本語の名です。11/22 に「〇 → 円」と決めました（JDG-3703）。パレットのアイコンの名は、もう「マイルストーン（円）」です。アイコンのヒント「〇 のマイルストーンを構える。何にも当たらない場所をドラッグすると作る」と、用語集の意味の文「マイルストーンマークを「〇」の形で描く。」には「〇」が残っています。

12/6 には、ポインターの形の名「円」を「白抜きの円」と「塗りの円」に改めました（BGQA32、JDG-4550）。「円」は前の名になりました。用語集の決まり（規則 07 の付録 A.2）は「古い名前は、別の用語に使い回さない」と決めています。改名の道具も、前の名「円」を新しい名として断ります。

| 案 | アイコンの名 | ヒントと意味の文 | 何が起きるか |
|:---|:---|:---|:---|
| **a（推奨）** | マイルストーン（丸） | 丸のマイルストーンを構える。…／「丸」の形で描く | 前の名を使い直さない。「丸」は用語集の名にまだ無い（用語集の名の欄に 0 件。説明の文に 4 件） |
| b | マイルストーン（円）のまま | 円のマイルストーンを構える。…／「円」の形で描く | 前の名「円」を使い直す。決まり A.2 の例外として用語集に書く。前の名の検査に、マイルストーンの「円」を除く行を足す |
| c | マイルストーン（円形） | 円形のマイルストーンを構える。…／「円形」の形で描く | 前の名と同じ字を含むので、前の名「円」で検索すると混ざる |

英語の名 Circle と、GRS JSON の値 `circle` は、どの案でも変えません。

推奨の理由: 決まり A.2 を守れます。「丸」は記号〇をそのまま読んだ語で、画面で見て迷いません。

回答:  あれ？  
古い名前は、別の用語に使い回さないはやりすぎだな。 「古い名前は、衝突や混同の恐れが無くなるまで別の用語に使い回さない」にしよう。 用語集をJSONで持っていれば、機械的に処理して衝突や混同を防げるだろ？    
この上で、丸と円はどちらがNEIM、OKPN/OMPVか？ 日英のバランスがとれるか？

## ✅ 問 5. PNG と SVG に書く GRS のバージョンの欄の名を、何にするか

場面: 10/25 に、PNG（画像の文字の欄）と SVG（メタデータ）にも、書いた GRS のビルドの時刻を入れると決めました（JDG-3300）。欄の名は決まっていません。BGQA89 の問 5 の答え（b）のとおり、β 版の前に入れます。

今の 2 つの名はこうです。

```text
GRS JSON  キー（JSON の中）       "writerBuiltAt": "2026-12-20T19:06:32Z"
GRS HTML  頭の meta（今のまま）    <meta name="grs-built-at" content="2026-12-20T19:06:32Z">
```

PNG と SVG は、HTML と同じく、ほかのソフトも読む入れ物です。画像を書くのは GRS のページなので、画像に入る値は、書いたページの meta と同じ値になります。

| 案 | PNG（文字の欄 tEXt の鍵） | SVG（`<metadata>` の中） | 何が起きるか |
|:---|:---|:---|:---|
| **a（推奨）** | `grs-built-at` | `<meta name="grs-built-at" content="…"/>` | HTML・PNG・SVG の 3 つが 1 つの名にそろう。頭の grs- で、ほかのソフトの欄と混ざらない |
| b | `writerBuiltAt` | `<meta name="writerBuiltAt" content="…"/>` | GRS JSON のキーと同じ名になる。HTML の名とは違う |
| c | `GRS-Built-At` | `<meta name="grs-built-at" content="…"/>` | PNG の欄によくある大文字の書き方になる。PNG と SVG で綴りが違う |

値の形は、どの案でも GRS JSON と同じ区切りのある形（例 `2026-12-20T19:06:32Z`）です。GRS JSON の中のキー `writerBuiltAt` は変えません。

推奨の理由: ほかのソフトと共有する入れ物では、HTML で使っている名を 1 つだけ使えます。

回答:a

## ✅ 問 6. 設定パネルの欄の名 15 か所を、GRS JSON の凍結の外として直すか（BGQA93 で聞き直し）

場面: 11/22 から 11/23 にかけて、設定パネルの欄の名を決めました（JDG-3707・JDG-3741・JDG-3745・JDG-3706）。画面は古い名のままです。15 の名は、用語集で GRS JSON のキー（例 `isPlanBarVisible`）の語の名なので、改名の道具は「凍結の約束（JDG-3807）」として当てるのを断ります。凍結の約束の語を当てる道具（`tools/apply_contract_renames.py`）は、オーナーの裁定の後だけ使えます。

直すと変わる所は、画面の欄の名、用語集の名、仕様の文です。GRS JSON のキー・値・スキーマの説明は変わりません。スキーマの説明は英語だけで、日本語は 0 字です。英語の新しい名（Display Base Time Zone・Day Width・Fit Span）は、スキーマの説明にもう入っています。

| キー | 言語 | 今の画面 | 決めた名 |
|:---|:---|:---|:---|
| `isPlanBarVisible` | 日本語 | 予定の表示 | 予定バー |
| `isPlanBarVisible` | 英語 | Plan | Plan Bar |
| `isActualBarVisible` | 日本語 | 実績の表示 | 実績バー |
| `isActualBarVisible` | 英語 | Actual | Actual Bar |
| `dayWidthPx` | 日本語 | 横のズーム倍率 | 1 日の幅 |
| `dayWidthPx` | 英語 | Horizontal Zoom | Day Width |
| `pinnedTaskGroupIds` | 日本語 | ピン止めの対象 | ピン止めしたタスクグループ |
| `fitDayRangeType` | 日本語 | 全体表示時の期間を固定する | 全体表示期間を固定する |
| `fitDayRange` | 日本語 | 全体表示時の期間 | 全体表示期間 |
| `viewTimeZone` | 日本語 | 本プロジェクトの基準タイムゾーン | 表示の基準タイムゾーン |
| `viewTimeZone` | 英語 | Project Base Time Zone | Display Base Time Zone |
| `isBaselineOutlineVisible` | 日本語 | 変更前の予定を重ねるか | 前回予定を重ねるか |
| `additionalTimeZones` | 日本語 | 表示するタイムゾーン | 追加のタイムゾーン |
| `additionalTimeZones` | 英語 | Display Time Zone | Additional Time Zones |
| `isTaskGroupGridLinesVisible` | 日本語 | グループ罫線（TaskGroup 境界の横線） | タスクグループ罫線 |

| 案 | 中身 | 何が起きるか |
|:---|:---|:---|
| **a（推奨）** | 凍結の外として、β 版の前に 15 か所を直す | 決めた名と画面が、β 版で食い違わない。GRS JSON は 1 字も変わらない |
| b | β 版の後に直す | β 版の画面は古い名のまま。スキーマの説明の英語の名と画面の名が食い違う |

推奨の理由: 凍結は GRS JSON のキー・構成・必須・型・説明を守るための決まりで、15 か所を直しても、キー・構成・必須・型・説明の 5 つは変わりません。

数え方: スキーマの日本語の字は、リポジトリの根で `python3 -c "import re;print(len(re.findall('[\u3040-\u30ff\u4e00-\u9fff]',open('docs/spec/_source/grs-document.schema.json',encoding='utf-8').read())))"` を回して 0 でした。

回答:

## ✅ 問 7. GRS JSON のスキーマの説明「The Highlight Boxes: …」を、単数の名に直すか（BGQA93 で聞き直し）

場面: 名は単数で書くと決めました（JDG-3375。Highlight Boxes → Highlight Box）。GRS JSON のスキーマの説明の 1 文が、前の名を見出しのように使っています。キーと値は変わりません。隣の `commentBoxes` の説明は、もう単数の名で書いています。

| | `highlightBoxes` の説明 |
|:---|:---|
| 今 | **The Highlight Boxes:** rectangles in the Task Group Lanes that mark a range of days over a range of task groups. |
| a | **Every Highlight Box** in the Task Group Lanes. A Highlight Box is a rectangle that marks a range of days over a range of task groups. |
| 隣（今） | Every Comment Box in the Task Group Lanes. The Leader Line of each Comment Box points at a task, a Highlight Box or a free point. |

| 案 | 中身 | 何が起きるか |
|:---|:---|:---|
| **a（推奨）** | 説明の 1 文だけを直す | 隣の `commentBoxes` と同じ形になる。説明だけの変更なので、`grsJsonVersion` のパッチの数を 1 つ上げる（BGQA89 の問 6 の答えで `lagFormat` の説明の it も外すので、同じ上げにまとめる） |
| b | 今のまま残す | 配列の説明なので、複数形として読む。スキーマは 1 字も変わらない |

推奨の理由: スキーマの説明の名が、用語集の単数の名と同じになります。

回答:名は単数で書くと決めました?  どういうこと？　複数あるなら複数形じゃないの？ まずは決めた経緯とか慣習を確認させろ。

## ✅ 問 8. 「デモ版」「コマンドライン版」も「バージョン」にするか

場面: 外に出る「版」は「バージョン」にし、「α 版」「β 版」「最新版」は残すと決めました（JDG-4658）。紹介ページとダウンロードページに、新旧ではなく作りの違いを言う「版」が 3 か所残ります（`grep -c` で数えた）。

| 所 | 今の文 |
|:---|:---|
| 紹介ページ（2 か所） | サーバー連携トライアル（**デモ版**・Windows）／ファイルの置き場をサーバーに替えた**デモ版**で、… |
| ダウンロードページ（1 か所） | 手順 5 からは、Claude（チャット）の代わりに**コマンドライン版**の Claude Code に頼みます。 |

| 案 | 中身 | 何が起きるか |
|:---|:---|:---|
| **a（推奨）** | 残す。「α 版」「β 版」「最新版」と並べて、残す語に足す | 作りの違いを言う語が今のまま残る |
| b | 「デモバージョン」「コマンドラインバージョン」にする | 「版」が外の文から消える。GRS の新旧のバージョンの 1 つとも読める |

推奨の理由: GRS の「バージョン」はビルドの時刻で数える新旧の印です（規則 10）。「デモ版」は新旧ではなく、デモのために作り替えた物を言います。

回答:a

## ✅ 問 9. AI の縦ズームの命令 2 つの説明の文（BGQA94 で聞き直し）

場面: BGQA91 の問 4 で、AI が縦ズームを命令 `verticalZoomIn`・`verticalZoomOut` で変えると決めました。命令の説明の英語は、GRS の命令のスキーマ（`grs-commands.schema.json`）と、MCP の道具の説明に出ます。AI は説明を読んで命令を送ります。英語は you を使わず、AI にしてほしいことは命令形で書きました。下の日本語は直訳です。

```text
verticalZoomIn
  Zooms the vertical axis in, as the vertical (+) button does.
  Without targetRatio, the command takes one step: GRS shows one more level of task groups when a deeper level changes the task groups GRS draws, and otherwise raises the vertical ratio by one step.
  With targetRatio, the result is the same as pressing the button until the vertical ratio reaches targetRatio: GRS shows the deepest level of task groups that changes the drawing, and then sets the vertical ratio to targetRatio within the range GRS allows.
  GRS refuses a targetRatio smaller than the current vertical ratio. Read the current vertical ratio from documentSettings.verticalZoom.ratio of readDocument.
  Task groups that are hiddenUntilZoomIn become automatic and appear. undoEdit makes those task groups hiddenUntilZoomIn again; the vertical ratio and the depth stay.
  GRS refuses verticalZoomIn while the page has not drawn the screen yet. Send verticalZoomIn in a separate batch after the edits that change the rows, as for zoomToFit.

verticalZoomOut
  Zooms the vertical axis out, as the vertical (-) button does.
  Without targetRatio, the command takes one step: GRS lowers the vertical ratio by one step, and at the smallest vertical ratio shows one level of task groups fewer.
  With targetRatio, GRS sets the vertical ratio to targetRatio within the range GRS allows, and keeps the levels of task groups shown. To show fewer levels, send verticalZoomOut without targetRatio again, or send zoomToFit.
  GRS refuses a targetRatio larger than the current vertical ratio.
  GRS refuses verticalZoomOut while the page has not drawn the screen yet.

targetRatio
  targetRatio is the vertical ratio after the command: 1 is the default size of the Task Graphics. targetRatio is not a factor to multiply the current ratio by.
```

```text
verticalZoomIn（直訳）
  縦の (+) ボタンと同じく、縦軸を拡げる。
  targetRatio が無いとき、命令は 1 刻み進む。より深い段が GRS の描くタスクグループを変えるとき、GRS はタスクグループを 1 段多く見せる。変えないときは、縦の倍率を 1 刻み上げる。
  targetRatio があるとき、結果は、縦の倍率が targetRatio に着くまでボタンを押したときと同じになる。GRS は、描く物を変えるいちばん深い段までタスクグループを見せ、そのあと縦の倍率を、GRS が許す幅の中で targetRatio にする。
  GRS は、今の縦の倍率より小さい targetRatio を断る。今の縦の倍率は、readDocument の documentSettings.verticalZoom.ratio から読め。
  hiddenUntilZoomIn のタスクグループは automatic になり、現れる。undoEdit は、現れたタスクグループを hiddenUntilZoomIn に戻す。縦の倍率と深さは戻らない。
  ページが画面をまだ描いていないあいだ、GRS は verticalZoomIn を断る。行を変える編集の後に、zoomToFit と同じく、verticalZoomIn を別のバッチで送れ。

verticalZoomOut（直訳）
  縦の (-) ボタンと同じく、縦軸を縮める。
  targetRatio が無いとき、命令は 1 刻み進む。GRS は縦の倍率を 1 刻み下げ、縦の倍率がいちばん小さいときは、タスクグループを 1 段少なく見せる。
  targetRatio があるとき、GRS は、縦の倍率を GRS が許す幅の中で targetRatio にし、見せるタスクグループの段を変えない。段を減らすには、targetRatio の無い verticalZoomOut をもう一度送るか、zoomToFit を送れ。
  GRS は、今の縦の倍率より大きい targetRatio を断る。
  ページが画面をまだ描いていないあいだ、GRS は verticalZoomOut を断る。

targetRatio（直訳）
  targetRatio は命令の後の縦の倍率である。1 はタスクグラフィックの決まりの大きさ。targetRatio は、今の倍率に掛ける数ではない。
```

| 案 | 中身 |
|:---|:---|
| **a（推奨）** | 上の英語にする |
| b | 直したい所を回答に書く |

推奨の理由: 引数の有る無しで何が起きるか、何を断るか、今の倍率をどこで読むかが、AI に 1 回で伝わります。

回答:a  でいいと思うが、初見AIレビューをしたのか？ その結果をもって確定する。

## ✅ 問 10. 向きに逆らう targetRatio を断るときの説明の文（BGQA94 で聞き直し）

場面: AI が、今の縦の倍率より小さい targetRatio を `verticalZoomIn` で送るか、大きい targetRatio を `verticalZoomOut` で送ったとき、GRS は命令を断り、下の説明を AI へ返します。`{ratio}` には、断ったときの縦の倍率が入ります。

| 命令 | 英語 | 直訳 |
|:---|:---|:---|
| `verticalZoomIn` | verticalZoomIn takes a targetRatio equal to or larger than the current vertical ratio {ratio}. Send verticalZoomOut to make the vertical axis smaller. | verticalZoomIn は、今の縦の倍率 {ratio} と同じか大きい targetRatio を取る。縦軸を小さくするには verticalZoomOut を送れ。 |
| `verticalZoomOut` | verticalZoomOut takes a targetRatio equal to or smaller than the current vertical ratio {ratio}. Send verticalZoomIn to make the vertical axis larger. | verticalZoomOut は、今の縦の倍率 {ratio} と同じか小さい targetRatio を取る。縦軸を大きくするには verticalZoomIn を送れ。 |

| 案 | 中身 |
|:---|:---|
| **a（推奨）** | 上の英語にする |
| b | 直したい所を回答に書く |

推奨の理由: 受け付ける数と、代わりに送る命令の 2 つを、AI が 1 回で読めます。

回答: 初見AIレビューをしたのか？ その結果をもって確定する。

## ✅ 問 11. 縦の倍率と深さを editDocumentSettings で送った AI への断り方（BGQA94 で聞き直し）

場面: Agent API 1.x では、AI は `editDocumentSettings` で `/verticalZoom/ratio` と `/verticalZoom/automaticallyShownDepth` を直に書けました。2.0.0 では `editDocumentSettings` が 2 つの値を書かなくなり、GRS は送った AI を断ります。断るときの理由の名と説明を決めます。

| 案 | 理由の名（reason） | AI が読む説明（message） | 何が起きるか |
|:---|:---|:---|:---|
| **a（推奨）** | `retiredName`（送った所を `sentName` に、`verticalZoomIn` を `replacementName` に入れる） | editDocumentSettings no longer sets /verticalZoom/ratio or /verticalZoom/automaticallyShownDepth. Send verticalZoomIn or verticalZoomOut.<br>（直訳: editDocumentSettings は、もう /verticalZoom/ratio も /verticalZoom/automaticallyShownDepth も書かない。verticalZoomIn か verticalZoomOut を送れ。） | 前の書き方を覚えた AI が、代わりの命令をすぐ知る。退いた名を断る今の仕組み（`retiredName`）に乗る |
| b | `malformedRequest` | スキーマの点検の決まった文（命令の形がスキーマに合わない） | 新しい文は要らない。AI は代わりの命令を説明から探す |

推奨の理由: 1.x の AI は `editDocumentSettings` で縦の値を書いていたので、断るときに代わりの命令を名指すと、AI が迷いません。

回答: 初見AIレビューをしたのか？ その結果をもって確定する。

## ✅ 問 12. 用語集の名に「の」を挟まない決まりを、今ある 82 の名にも当てるか（BGQA93 で聞き直し）

場面: 10/27 に「用語集の名（見出しになる名）は、途中に「の」を挟まない」と決め、8 つの名を名指しで直しました（JDG-3365。例「休日の設定ウィンドウ」→「休日設定ウィンドウ」）。用語集には今も「の」を含む日本語の名が 82 あり、26 は画面に出ます（例「線の太さ」「線の色」「週の始まり」「画面の言語」「元のサイズに戻す」）。

一方で、10/27 より後の裁定は「の」を含む名を何度も承認しました。

| 裁定 | 承認した名 |
|:---|:---|
| JDG-3707（11/22） | 1 日の幅、表示の基準タイムゾーン |
| JDG-3741 | 追加のタイムゾーン |
| JDG-3914（11/29） | 開き方の選択ダイアログ |
| JDG-4550（12/6） | 白抜きの円、塗りの円 |

| 案 | 中身 | 何が起きるか |
|:---|:---|:---|
| **a（推奨）** | 名指しで直した 8 つの名は直す。決まりは、見出しの名を今後新しく付けるときに当てる。今ある 82 の名は、後の裁定と同じく残す | 画面の欄の名が自然な日本語のまま残る。新しい外の名は増えない |
| b | 82 の名を全部直す。新しい名の案は次の GQA で出す | 決まりが字面どおりになる。82 の新しい名の裁定が要り、β 版の前に間に合わない見込み |
| c | 画面に出る 26 の名だけ直す。新しい名の案は次の GQA で出す | 画面だけそろう。26 の新しい名の裁定が要る |

推奨の理由: 後の裁定が「の」を含む名を承認しているので、決まりは今ある名を直す決まりではないと読めます。「線太さ」「週始まり」のような名は、画面で読みにくくなります。

数え方: リポジトリの根で `python3 -c "import json;t=json.load(open('docs/spec/_source/glossary.json'))['terms'];a=[x for x in t if 'の' in (x['label'].get('ja') or '') and x['label'].get('ja')!=x['label'].get('en')];print(len(a),len([x for x in a if 'screen' in x.get('xUses',[])]))"` を回して 82 と 26 でした。

回答:一度全部見せろ。 現状、推奨、説明、備考    推奨が変えないなら  ←のまま  とかでOK。

## 自由欄

BGQA92 に無いことで伝えたいことがあれば、書いてください。

回答:
