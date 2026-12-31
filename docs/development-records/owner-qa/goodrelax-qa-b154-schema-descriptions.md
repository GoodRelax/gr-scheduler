BGQA154
# GRS JSON のスキーマの説明を、β で公開する文として認めるか（CR-960）

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

残 0 ✅

裁定の正本: `docs/development-records/rulings.md` の JDG-5090・JDG-5091（2026-12-31、統合役が記録した）。

🔄 *作成 2026-12-31（JST）。第 2 版 2026-12-31（JST）。*

- 🔄 *スキーマのキー・型・必須は、1 つも変わりません。変わるのは、説明の文、版の例、変更の履歴（`x-grsChanges`）の形です。GRS JSON の文書の書き方は変わりません。*
- 🔄 *選んでほしいのは、書き込みをもらった 2 か所の新しい文だけです。*
- 承認をもらうまで、PR 346 は取り込みません。

## 🔄 *もらった書き込みと、直したこと*

| 🔄 *所* | 🔄 *オーナーの原文* | 🔄 *直したこと* |
|:---|:---|:---|
| 🔄 *番号 1（`grsJsonVersion`）* | 🔄 *「なぜ例を参照するのか？ 例は参考だろ？ 公式はどれ？って思うぞ？」* | 🔄 *「例を見よ」をやめ、書く版を説明の文に書いた（問 1-2）* |
| 🔄 *スキーマの先頭の注* | 🔄 *「★長くない？ AIのコンテキストを無駄に使うよ。 もっとシンプルに書いてよ。 変更履歴も, xxx 追加、 yyy削除 zzz移動 ぐらいで良いよ。 どのみち変換ページに案内するんだし。 むしろ、JSONスキーマに 変換ページのURLを入れておくのでいいんじゃない？」* | 🔄 *注と変更の履歴を短くし、変換ページの URL を注に入れた（問 1-3）* |

🔄 *前の版の問 1 の回答は「★参照」で、a も b も書いてありませんでした。前の版の選択肢 b（書いた行だけを直し、残りはこのまま入れる）と読みました。書き込みの無い番号 2・3・13〜62 は、文を変えずに入れる予定です。直したい番号があれば、下の自由欄に書いてください。*

🔄 *前の版の番号 5〜12（古い文書の直し方の長い文）は、スキーマから消しました。*

## 🔄 *✅ 問 1-2. `grsJsonVersion` の説明を、下の文にしてよいか*

### 場面

🔄 *AI が新しい GRS JSON を書くとき、`grsJsonVersion` に入れる版を `grsJsonVersion` の説明で知ります。文の中の版の数は、公開する版から自動で入ります（今は 2.1.0、公開の時は 2.0.0）。*

|  | 🔄 *英語* | 🔄 *日本語の訳* |
|:---|:---|:---|
| 🔄 *前の文* | 🔄 *When you write a new document, write the version under examples, the newest version of the format.* | 🔄 *新しい文書を書くときは、examples にある版、つまり形式の最新の版を書く。* |
| 🔄 *変えた所* | 🔄 *The newest version is 2.1.0. Write 2.1.0 in a new document.* | 🔄 *最新のバージョンは 2.1.0 である。新しい文書には 2.1.0 を書く。* |
| 🔄 *全体* | 🔄 *The version of the GRS JSON format the document is written in: a semver version of three numbers, MAJOR.MINOR.PATCH. The newest version is 2.1.0. Write 2.1.0 in a new document. The major goes up when a change breaks the shape, the minor when a change adds an optional key or widens the values of a key, and the patch when only the description of the schema changes. GRS opens a document whose major is the major GRS knows.* | 🔄 *文書が書かれた GRS JSON の形式のバージョン。3 つの数の semver（MAJOR.MINOR.PATCH）。最新のバージョンは 2.1.0 である。新しい文書には 2.1.0 を書く。形を壊す変更でメジャー、任意のキーを足すかキーの値の幅を広げる変更でマイナー、スキーマの説明だけの変更でパッチを上げる。GRS は、メジャーが GRS の知るメジャーと同じ文書を開く。* |

| 選択肢 | 内容 | 変わること |
|:---|:---|:---|
| **a（推奨）** | 🔄 ***上の文にする*** | 🔄 *AI は、例を見ずに、書く版を 1 つに決められます* |
| b | 🔄 *別の言い方にする（回答に文を書いてください）* | 🔄 *書いた文に替えます* |

🔄 *推奨の理由: 書く版が、説明の文に 1 つだけ出ます。*

回答:
The version of the GRS JSON format the document is written in: a semver version of three numbers, MAJOR.MINOR.PATCH.  The major goes up when a change breaks the shape, the minor when a change adds an optional key or widens the values of a key, and the patch when only the description of the schema changes. GRS opens a document whose major is the major GRS knows.
文書が書かれた GRS JSON の形式のバージョン。3 つの数の semver（MAJOR.MINOR.PATCH）。形を壊す変更でメジャー、任意のキーを足すかキーの値の幅を広げる変更でマイナー、スキーマの説明だけの変更でパッチを上げる。GRS は、メジャーが GRS の知るメジャーと同じ文書を開く。

最新のバージョンは 2.1.0 である。新しい文書には 2.1.0 を書く。 の2文は要らんやろ？  説明じゃなくて値で入るんでしょ？ 違う？

## 🔄 *✅ 問 1-3. 先頭の注と変更の履歴を、下の短さにしてよいか*

### 🔄 *場面*

🔄 *AI がスキーマの全体を読むと、先頭の注と変更の履歴も読みます。*

🔄 *先頭の注（全文）:*

| 🔄 *英語（スキーマに入る文）* | 🔄 *日本語の訳* |
|:---|:---|
| 🔄 *Generated from docs/spec/_source/erd.json, settings.json and grs-json-changes.json by erd_json_to_schema.py (npm run gen). Never edit by hand. x-grsChanges lists the keys that each version added, removed, renamed or replaced, oldest first. To open a document of an older major version, convert the document first on the GRS JSON Version Converter page: https://goodrelax.github.io/gr-scheduler/grs-json-converter/* | 🔄 *docs/spec/_source/erd.json、settings.json、grs-json-changes.json から erd_json_to_schema.py が作った（npm run gen）。手で直さない。x-grsChanges は、各バージョンが足した・消した・名を改めた・置き換えたキーを、古い順に並べる。メジャーの古い文書を開くには、先に GRS JSON Version Converter のページで変換する: https://goodrelax.github.io/gr-scheduler/grs-json-converter/* |

🔄 *変更の履歴（全文、バージョンごとに 1 行）:*

| 🔄 *バージョン* | 🔄 *英語（スキーマに入る文）* | 🔄 *日本語の訳* |
|:---|:---|:---|
| 🔄 *2026-11-29T06:07:34Z* | 🔄 *Replaced the alpha format.* | 🔄 *α の形式を置き換えた。* |
| 🔄 *1.0.0* | 🔄 *Replaced schemaVersionUtc with grsJsonVersion. Renamed buildVersionUtc to writerBuiltAt.* | 🔄 *schemaVersionUtc を grsJsonVersion に置き換えた。buildVersionUtc の名を writerBuiltAt に改めた。* |
| 🔄 *1.1.0* | 🔄 *Renamed Project.grs.passthrough.xmlns to #xmlns.* | 🔄 *Project.grs.passthrough.xmlns の名を #xmlns に改めた。* |
| 🔄 *2.0.0* | 🔄 *Replaced Task.grs.startSlopeCalendarDays with startSlopeElapsedMinutes. Replaced Task.grs.finishSlopeCalendarDays with finishSlopeElapsedMinutes. Renamed Task.stop to actualStop. Renamed Task.resume to plannedResume. Replaced Task.resumeValid with isSuspended. Removed Task.percentComplete. Renamed documentSettings.scheduleCanvasElements.isPercentCompleteLabelVisible to isActualToPlannedDurationLabelVisible. Renamed the column percentComplete in documentSettings.tableWindows to actualToPlannedDurationPercent.* | 🔄 *Task.grs.startSlopeCalendarDays を startSlopeElapsedMinutes に、Task.grs.finishSlopeCalendarDays を finishSlopeElapsedMinutes に置き換えた。Task.stop の名を actualStop に、Task.resume の名を plannedResume に改めた。Task.resumeValid を isSuspended に置き換えた。Task.percentComplete を削除した。documentSettings.scheduleCanvasElements.isPercentCompleteLabelVisible の名を isActualToPlannedDurationLabelVisible に改めた。documentSettings.tableWindows の列 percentComplete の名を actualToPlannedDurationPercent に改めた。* |
| 🔄 *2.1.0* | 🔄 *Added Task.grs.aiUsageNote.* | 🔄 *Task.grs.aiUsageNote を追加した。* |

🔄 *公開の時に形式の版を 2.0.0 にそろえるので、2.1.0 の行の文は 2.0.0 の行に入ります。*

🔄 *文字数:*

|  | 🔄 *前の版の案* | 🔄 *今の案* | 🔄 *履歴の文も消すとき（b）* |
|:---|:---|:---|:---|
| 🔄 *先頭の注* | 🔄 *1,428* | 🔄 *413* | 🔄 *413* |
| 🔄 *変更の履歴* | 🔄 *4,076* | 🔄 *1,039* | 🔄 *約 230* |
| 🔄 *スキーマの全体* | 🔄 *85,014* | 🔄 *80,923* | 🔄 *約 80,110* |

- 🔄 *消した長い文を読んでいる物は、GRS・変換ページ・GRS CLI・取次・試験のどれにもありません。どれも、履歴からバージョンの数だけを読みます。*
- 🔄 *古い文書の直し方の決まりは、仕様書に残ります。直す仕事は変換ページがします。*

| 🔄 *選択肢* | 🔄 *内容* | 🔄 *変わること* |
|:---|:---|:---|
| 🔄 ***a（推奨）*** | 🔄 ***上の案にする**（短い履歴と、変換ページの URL）* | 🔄 *スキーマだけを持つ AI も、キーの名が変わったことを知り、古いファイルを変換ページに回せます* |
| 🔄 *b* | 🔄 *履歴の文も消し、バージョンの数と変換ページの URL だけにする* | 🔄 *さらに約 800 字短くなります。何が変わったかは、スキーマからは分かりません* |
| 🔄 *c* | 🔄 *別の形にする（回答に書いてください）* | 🔄 *書いた形に替えます* |

🔄 *推奨の理由: 古いキーの名で書かれた文書を渡された AI が、名の変わった先を 1 行で見つけられます。履歴の文は、全体の約 1 % です。*

回答:a

## 自由欄

回答:
