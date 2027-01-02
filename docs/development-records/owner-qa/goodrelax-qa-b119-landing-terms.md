BGQA119

# 「着地」の言葉を整理する（何を指すか・どの言葉にそろえるか・BGQA116 の問 3 と問 5 の聞き直し）

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

残 0（❓ で検索）

作成 2026-12-27 17:31（JST）。BGQA116 の問 3 と問 5 への書き込み（「着地って何？ 用語集にある？ 意味が分からん。」「着地が不明。」）を受けて作りました。BGQA116 の問 3 と問 5 は、言葉を決めた後の文で、BGQA119 の問 2 と問 3 として聞き直します。数は GitHub の integ/batch-5（頭 1f851d495）で数えました。答えが出るまで、リポジトリは直しません。

## まとめて答える欄

4 問とも推奨でよいときは、下に「全部推奨どおり」とだけ書いてください。

回答:

## お知らせ 1. 「着地」は用語集にあるか（問いではありません）

ありません。用語集（`docs/spec/_source/glossary.json`、1,711 語）に、「着地」を名に持つ語は 0 語です。「着地」は 4 語（importDocument・ImportOutcome・cause・インポート結果ダイアログ）の定義の文の中にだけ出てきて、意味を定めた所はどこにもありません。英語の landing は 7 語の名に入っていますが、7 語とも「ジャンプで飛んだ先」の印や型の名です（例: Jump Landing Marks の日本語の名は「ジャンプ先マーク」）。`docs/development-rules/user-wording.md` にも行はありません。「着地」は、開発の中で意味を決めないまま広がった言い回しです。

## お知らせ 2. 「着地」は何を指しているか（問いではありません）

AI が importDocument で文書を渡し、人が「置き換える」「合流させる」「重ねる」のどれかを選ぶと、GRS は開いている文書を書き換えます。書き換えが終わって開いている文書が実際に変わった時点を、仕様とコードは「インポートが着地した」と書いてきました。人が途中でやめたときと、GRS がインポートを断ったときは、開いている文書は変わりません。開いている文書が変わらなかった場合を、仕様とコードは「着かなかった」と書いてきました。画面の操作や AI の書き込み（applyCommands）で文書が変わることも、同じく「書き込みが着地した」と書いています。ほかに、検索で飛んだ先、ドラッグで置いた先、決めたことが仕様に入ったことにも、同じ「着地」を使っています。違う物を 1 つの語で呼んでいるので、読む人は意味を取れません。

### 使っている所

| | 指している物 | 今の文の例 | 外に出る所 | 仕様と用語集 | コードの名 |
|:---|:---|:---|:---|:---|:---|
| ① | 変更が、開いている文書に入り終わる（インポート・開く・画面や AI の書き込み） | 「インポートが着地した」「書き込みが着地し」 "A landed import" | 3 文（AI 向けの説明 2 文、断りの文 1 文） | 72 行（日本語の文 29 行、英語の文 6 行、出来事の名 6 つ） | 29 個、94 か所（src の 9 ファイル） |
| ② | 検索やジャンプで飛んだ先 | 「着地の印」「ジャンプが着いた先」 Jump Landing Ring | 0 | 42 行（日本語の文 5 行、残りは英語の名） | 32 個、202 か所 |
| ③ | ドラッグ・コピー・貼り付けで置かれる所 | 「兄弟として着く」「着く日」 | 0 | 9 行 | 7 個、34 か所 |
| ④ | 端や値に行き着く（ふつうの「着く」） | 「並びの端に着いた」「targetRatio に着くまで」 | 0 | 14 行（うち「着地」は 1 行） | 2 個、4 か所 |
| ⑤ | 決めたことが仕様やコードに入る（開発の手順） | 「着地先」「未着地」「CR が着地したら」 | 0 | 2 行（ほかに開発の決まり 31 行、台帳と記録 1,210 行） | 検査 43 の check-ruling-landed.py |
| ⑥ | ダブルクリックした物（画面の英語のヘルプ MK-13） | "what the double click lands on" | 1 文（英語だけ） | 1 行 | — |

外に出る 4 文のうち、β で既に出ている文は 1 文だけです（断りの文 "the import did not land: …"。β では "the import did not land: answered MM-4, refused by OP-5, or OP-8 held" の形で出ています）。ほかの 3 文は integ/batch-5 にだけあり、まだ外に出ていません。

外に出る名（Agent API の道具の名・答えの値・断りの理由の名、GRS JSON のキーと値、刊行するスキーマ、GRS Relay）に land を含む名は 0 です。Agent API の値の名 landing は、2026-11-23 に placement へ変えました（JDG-3781）。断りの理由の名 importNotApplied と道具の名 applyCommands は、既に apply を使っています。言葉を変えても、壊れる外の名はありません。

開いている PR も「着地」を足しています。PR 235（CR-924・CR-927）は少なくとも 91 行（CR の文書・仕様・コード。コードの名 5 個を含む）、PR 232（CR-926）は 15 行です。

## ✅ 問 1. 指している物ごとに、どの言葉にそろえるか

### 案の言葉

| | 日本語 | 英語 | 理由 |
|:---|:---|:---|:---|
| ① | 反映（「GRS がインポートを文書に反映する」「書き込みが文書に反映される」） | apply（"GRS applies the import"） | importNotApplied・applyCommands・コードの applyDocumentChange と同じ語になる。「反映」は、仕様の 4 行が同じ意味（変更をデータへ入れる）でだけ使っていて、画面の語は使っていない |
| ② | ジャンプ先（「ジャンプ先の印」「ジャンプ先のタスク」） | landing のまま（Jump Landing Ring など） | 日本語の部品の名が既に「ジャンプ先マーク」「ジャンプ先囲み」。英語の landing は「飛んだ先」を言うふつうの英語なので、英語の名 32 個は変えない |
| ③ | 置く・置かれる（「兄弟として置かれる」「置かれる日」） | place、placement | Agent API の placement（JDG-3781）と同じ語 |
| ④ | 「着く」はそのまま。「着地」だけを「行き着く」に替える | reach | 「端に着いた」はふつうの日本語で、読み違えがない |
| ⑤ | 仕様に入る、develop に入る | land のまま | 台帳と記録の古い行は履歴なので替えない（「取込」を「取り込み」にそろえた JDG-1863 と同じ扱い）。台帳の欄の名「着地先」は検査 43 が読むので残す。オーナーに見せる新しい文では「着地」を使わない |
| ⑥ | —（日本語の文「対象で意味が決まる」は直さない） | "What a double click does depends on the item under the pointer" | 画面の英語の 1 文 |

ほかの候補と、推さない理由:

- 「適用」: 画面のボタン「適用」（Apply。下書きを文書へ入れるボタンで、画面の語に 8 か所）と同じ語になります。人が押すボタンと、GRS がインポートを終えることを、読む人が区別できなくなります。
- 「完了」: 「インポートが完了した」は、文書が変わったことを言いません。人がやめたときも「操作が終わった」と読めます。
- 「取り込み」: 2026-12-06 に「取り込み」を「インポート」にそろえると決めました（JDG-4519）。「反映」と組むときも「インポート」を使います。

### 言葉を決めると、BGQA116 と BGQA117 の文がこう変わる（代表の 3 文）

| どこ | 今の文 | 案の文 |
|:---|:---|:---|
| BGQA116 問 3（importDocument の 4 文目） | A landed import is written as the person's own edit, and watchChanges reports the edit. ／ 着地した取り込みは人自身の編集として書かれ、watchChanges が人自身の編集を知らせる。 | When GRS applies the import, GRS writes the import as the person's own edit, and watchChanges reports the edit. ／ GRS がインポートを文書に反映したとき、GRS はインポートを人自身の編集として書き、watchChanges が人自身の編集を知らせる。 |
| BGQA116 問 5（importDocument の 6 文目） | To see whether the import landed, compare the stamp from readStamp with the stamp before the call, and read the document with readDocument. ／ 取り込みが着地したかどうかは、readStamp の刻印を呼び出しの前の刻印と比べ、readDocument で文書を読んで確かめる。 | To see whether GRS applied the import, compare the stamp from readStamp with the stamp before the call, and read the document with readDocument. ／ GRS がインポートを文書に反映したかどうかは、AI が、readStamp の刻印を呼び出しの前の刻印と比べ、readDocument で文書を読んで確かめる。 |
| BGQA117 問 1（importNotApplied の断りの文と、表 T-400 の説明） | the import did not land: the person canceled it, an open was in progress, or it was held ／ インポートが着かなかった（人が取り消した・開く途中だった・検証を通らなかった） | GRS did not apply the import: the person canceled the import, an open was in progress, or GRS held the import ／ GRS はインポートを文書に反映しなかった（人が取り消した・開く途中だった・検証を通らなかった） |

BGQA117 の問 1 は、BGQA119 の問 1 の答えで決まった言葉に書き直してから、答えを待ちます。

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）** | 案の言葉にそろえる。「着地」は、仕様・用語集・画面・AI 向けの文から無くす。仕様の表記の表に「着地」を止める語として足し、検査 32 が仕様と画面の語の中の「着地」を赤にする（JDG-1863 の「取込」と同じ形）。`docs/development-rules/user-wording.json` にも「反映する／apply（避ける語: 着地する／land）」の行を足す |
| b | ① だけを「反映」と apply にそろえる。②〜⑤ は今の言葉のまま（「着地の印」「兄弟として着く」などが仕様に残る） |
| c | 「着地」を残し、用語集に意味を書く。外に出る 4 文も「着地」と land のまま |

推奨の理由: 「反映」と apply は、既に外に出ている名（importNotApplied・applyCommands）と同じ語なので、AI も人も 1 つの語で読めます。造語も直訳も使いません。検査で止めると、「着地」が新しい文に戻りません。

回答:a

## ✅ 問 2. BGQA116 の問 3: 置き換えたときは watchChanges が知らせないことがある、と書くか（言葉を「反映」にして聞き直し）

BGQA116 の問 3 を、問 1 の a の言葉で書き直しました。問いの中身は変えていません。

人が「置き換える」を選んだとき、GRS は、入ってきた文書の刻印（誰がいつ書いたかの印）をそのまま持ち、元に戻す履歴を捨てます。入ってきた文書の最後の書き手が呼んだ AI と同じ名なら、watchChanges は何も知らせません（仕様の AG-12 の ⑥ の注）。今の 4 文目は、どのやり方でも watchChanges が知らせるように読めます。6 文目（readStamp と readDocument で確かめる）があるので、AI が待ち続けることはありません。

### 今の文（4 文目。PR 232 が書いた文）

| 英語（AI が読む文） | 日本語の訳 |
|:---|:---|
| A landed import is written as the person's own edit, and watchChanges reports the edit. | 着地した取り込みは人自身の編集として書かれ、watchChanges が人自身の編集を知らせる。 |

### 案の文（4 文目を 2 文に分ける）

| 英語（AI が読む文） | 日本語の訳 |
|:---|:---|
| When GRS applies a merge or an overlay, GRS writes the result as the person's own edit, and watchChanges reports the edit. | GRS が合流か前回予定の重ねを文書に反映したとき、GRS は結果を人自身の編集として書き、watchChanges が人自身の編集を知らせる。 |
| When GRS applies a replace, the document keeps the stamp of the incoming document, so watchChanges may report nothing for the replace. | GRS が置き換えを文書に反映したとき、文書は入ってきた文書の刻印をそのまま持つので、watchChanges は置き換えを知らせないことがある。 |

用語集の importDocument の定義も、同じ文にそろえます。

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）** | 案の文に直す。AI は、置き換えの後に watchChanges を待たず、6 文目のとおりに確かめる |
| b | 1 文のまま、言葉だけを直す（問 1 の代表の 1 つ目の文）。AI は、置き換えの後に watchChanges を少し待ってから、6 文目で確かめる |

推奨の理由: 今の 4 文目は、置き換えのときに事実と合いません。案の文は名前を増やさず、事実を 1 文足すだけです。

回答:a

## ✅ 問 3. BGQA116 の問 5: importDocument の日本語の訳を、主語のある文と 1 つの語（インポート）にそろえるか（言葉を「反映」にして聞き直し）

AI に届く文は英語の文だけです。日本語の訳は、仕様書と用語集を読む人が読みます。今の訳には 3 つの癖があります。

- 「だから watchChanges だけを待たない。」に主語がありません。
- 同じ物を「インポート」と「取り込み」の 2 つの語で呼んでいます。「取り込み」は、JDG-4519（2026-12-06）で「インポート」にそろえると決めた語です。
- 用語集の importRequest の日本語に「インポート方」が残っています。

| 今の訳 | 案の訳 |
|:---|:---|
| 着地した取り込みは人自身の編集として書かれ、watchChanges が人自身の編集を知らせる。 | 問 2 の案の 2 文（問 2 が b なら、問 1 の代表の 1 つ目の文） |
| 人がやめたとき、または GRS が取り込みを断ったとき、GRS は何も書かず、watchChanges は何も知らせない。／ だから watchChanges だけを待たない。 | 人がやめたとき、または GRS がインポートを断ったとき、GRS は何も書かず、watchChanges は何も知らせないので、AI は watchChanges だけを待たない。 |
| 取り込みが着地したかどうかは、readStamp の刻印を呼び出しの前の刻印と比べ、readDocument で文書を読んで確かめる。 | GRS がインポートを文書に反映したかどうかは、AI が、readStamp の刻印を呼び出しの前の刻印と比べ、readDocument で文書を読んで確かめる。 |
| （用語集の importRequest）インポートの依頼。今の文書と入ってくる文書、形式、選んだインポート方、通った検査。 | インポートの依頼。今の文書と入ってくる文書、形式、選んだインポートの仕方、通った検査。 |

英語の文は、問 1 と問 2 で決まる所のほかは変えません。

あわせてお知らせ: 画面の語にも「取り込み」の文が 3 つ残っています（「MS Project のファイルを取り込めません」など。`docs/spec/_source/display-words.json`）。3 つの文は JDG-4519 で決まった直しの残りなので、問わずに同じ CR で「インポート」に直します。

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）** | 案の訳に直す |
| b | 今の訳のまま（「着地」だけを問 1 の言葉に替える） |

推奨の理由: 日本語の文の決まり（主語と動詞を書く、1 つの物を 1 つの語で呼ぶ）と JDG-4519 に合わせるだけで、AI への答えも画面の動きも変わりません。

回答:a

## ✅ 問 4. 内側の名（仕様の文・出来事の名・コードの名）をいつ直すか

問 1 が a か b のときに、内側の名をいつ直すかの問いです。内側の名は外に出ないので、β の後に直しても利用者は困りません。

### 直す量（問 1 が a のとき）

| 何 | 量 | 誰が |
|:---|:---|:---|
| 外に出る 4 文 | AI 向けの 3 文、画面の英語の 1 文 | BGQA116・117 の答えを当てる CR（Designer → Implementer） |
| 仕様と用語集の文 | 約 50 行（① 35 行、② 5 行、③ 6 行、④ 1 行、⑤ 2 行、⑥ 1 行） | Designer の CR 1 本。コードに触らない |
| 出来事の名 | ① の 6 個（documentOpenLanded・newDocumentLanded・documentEditLanded・creationLanded・timeShiftLanded・wholeScheduleShiftLanded）。原稿の 35 か所。新しい名は名前替えの CR が決める（例: documentOpenLanded → documentOpenApplied） | 名前替えの CR 1 本（Implementer、Opus 5.5 high） |
| コードの名 | ① の 29 個（src の 9 ファイル 94 か所、試験の 18 ファイル 74 か所）、③ の 7 個（src の 9 ファイル 34 か所）、PR 235 が足す 5 個 | 同じ名前替えの CR |

### 状態の作り直し（CR-928）と重なる所

CR-928 は仕様の直しを済ませ（PR 237）、いまコードの波（P1・S0 → T1・A1〜A3・S1〜S5 → S6、その後に A4・F1）を進めています。① のコードの名を持つ 9 ファイルのうち 4 ファイル（advance-screen-session.ts・screen-values.ts・file-flow-values.ts・field-entry-values.ts）は、CR-928 の波が書き直すファイルです。① の出来事の名も、CR-928 の波が書き直す遷移の表が読みます。名前替えを波と同時に進めると、名前替えと波が同じ行を直してぶつかります。仕様の文の直しはコードに触らないので、CR-928 の波とぶつかりません。

| 選択肢 | 内容 |
|:---|:---|
| **a（推奨）** | 外に出る 4 文と、仕様・用語集の文を、β の前に直す。出来事の名とコードの名は、CR-928 の最後の波（S6・A4・F1）が develop に入った後に、名前替えの CR 1 本で直す（β の後でもよい） |
| b | 仕様の文も含めて全部を、CR-928 の後に 1 本で直す。β の仕様には「着地」が残る |
| c | 文だけを直し、出来事の名とコードの名は land のまま残す。用語集の名（…Landed）と定義の言葉（反映）が食い違ったまま残る |

推奨の理由: 外に出る文と仕様の文は、CR-928 とぶつからずに β の前に直せます。名前替えは、CR-928 の波が終わった後なら、ぶつからずに 1 回で済みます。

回答:名前の問題はβリリース前に直せ。 名前の問題は大きな技術負債だ。

## 数え方（問いではありません）

どの数も、integ/batch-5（頭 1f851d495）で次の命令を打って数えました。仕様と用語集の 140 行は、行の中の語（インポート・書き込み・ジャンプ・兄弟など）で ①〜⑥ に分けてから、1 行ずつ読んで確かめました。

```bash
# 仕様と用語集の 140 行（「落ち着」「行き着」を除く。_assets は原稿から刷る写しなので数えない）
git grep -n -P '着地|着か|着い|着く|着け|着き|(?<![pP])\b[Ll]and(s|ed|ing|ings)?\b|[Ll]anding|[a-z]Land(?!scape)' -- 'docs/spec/spec-*.md' 'docs/spec/[0-9A-Z]*.md' 'docs/spec/_source/*.json' | grep -v -E '落ち着|行き着' | wc -l
# コードの名 70 個・334 か所（① 29 個・94、② 32 個・202、③ 7 個・34、④ 2 個・4）
git grep -h -o -P '\b\w*(?:(?<![pP])[Ll]and|LAND)\w*\b' -- src | grep -v -i -E '^(auckland|island|landscape|land|lands|landed|landing|landings)$' | sort | uniq -c | awk '{n++; s+=$1} END{print n, s}'
# 用語集: 名に「着地」を持つ語 0、名に land を持つ語 7、定義の日本語に「着地」を持つ語 4（glossary.json の terms を Python で読んだ）
# 外に出る所: src/adapter/mcp-tool-translator/mcp-tool-descriptions.json、src/adapter/agent-api-endpoint/agent-api-members.ts:1154、display-words.json の MK-13、dist-relay/grs-relay.mcpb の中、origin/main の dist/index.html を同じ語で grep した
# PR 232・235 の足した行: gh api repos/GoodRelax/gr-scheduler/pulls/<番号>/files の patch の + の行を、同じ語で数えた（PR 235 は 100 ファイルで切れるので「少なくとも」）
```

## 自由欄

上の問いで書ききれないこと、違うやり方がよいことがあれば、ここに書いてください。

回答:
