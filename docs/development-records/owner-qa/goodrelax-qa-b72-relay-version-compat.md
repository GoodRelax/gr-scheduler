BGQA72
# GRS・GRS Relay・GRS JSON の版の持ち方と名

> **GQA の使い方**
> - 「回答:」の後ろに、選択肢の文字（a, b …）か自由な文を書き、保存してから、チャットで「更新した」と伝えてください。
> - 🔄 と*斜体*は、前回から変わった所です（`f` で 🔄 を検索すると順に飛べます）。初版には付きません。
> - 強調したい所には ★ を付けてかまいません。

🔄 *残 0（❓ で検索）*

🔄 *作成 2026-12-16（JST 朝）。12 回目 2026-12-20（JST 午後）。12 回目は答えを写して閉じた: 問 10・問 5-5 はオーナーが手元のファイルに「a」と書き、問 11 はチャットで「BGQA72U 提案通りでいいよ。」と答えた（手元のファイルは 10 回目のままで、問 11 の回答欄は無かった）。保留中の 3 問は、次の GQA で出し直す。*
材料は develop の `b00257ea` の `docs/spec/_source/glossary.json`（`namingRules`）と、問い状の結果（`/mnt/project-files/bxx-relay-version-compat/` の `naming-quiz-result-sonnet.md`・`naming-quiz-result-gemini.md`・`naming-quiz-result-r2.md`）。

## 決まったこと

| 問 | 決まったこと | 裁定 |
|:---|:---|:---|
| 1 | 方針は a。GRS Relay が使えなくなる版の違いではエラーを出す。GRS か GRS Relay の版が上がったときは、互換があっても警告を出す | `JDG-4695` |
| 2 | 互換があっても更新を勧める場合と、GRS が先に進む場合と、GRS Relay が先に進む場合の両方を扱う | `JDG-4696` |
| 1-2（3 回目） | semver は業界の標準なので否定しない。互換の管理に semver を使うなら、ビルドの版を UTC の時分秒で別に持つ文を規則に入れる。KISS・YAGNI を含めて慎重に決める | `JDG-4697` |
| 1-2 | a ―― P4（semver ＋ 相手の下限 ＋ ビルドの時刻）。相手の semver が最低の版に届かなければエラー、勧める版に届かなければ警告。系列を並べる運用はいま作らない | `JDG-4691` |
| 自由欄（5 回目） | 指示 4 つ: (1) 互換の版の 6 つの組を整理する。(2) 版の名を提案する（問 5）。(3) GRS JSON コンバーターに機能を足す（問 7）。(4) gr-sw-maker に展開する（gr-sw-maker の T チームが引き受けた） | `JDG-4692` |
| 6 | a ―― GRS JSON の形式の版と Agent API の版は、β で `1.0.0` から始める | `JDG-4698` |
| 7 | b ―― 変換器だけに「先行 β → β」を足す。β の GRS は先行 β のファイルを断り、変換器へ案内する（α と同じ扱い）。理由: まだ使っている人が少ないので、簡単な実装にでき、技術的負債が残らない | `JDG-4699` |
| 自由欄（6 回目） | NDD 基準の改定には時間がかかるので、NDD 基準のうち版については、BGQA72 で決めた規則で進めてよい | `JDG-4700` |
| 8 | a ―― 古い GRS は、ファイルのメジャーが上なら断り、下なら断って変換器へ案内する。メジャーが同じでファイルが新しければ、自分のスキーマで調べ、知らない鍵が無ければ開き、あれば断る。ファイルに `minimumReaderGrsJsonVersion` を作らない。答え:「問8 推奨通り」（2026-12-18、チャット） | `JDG-4702` |
| 9 | a ―― GRS Relay も `readSchema` の任意の引数で GRS JSON の版を受け、問 8 と同じ規則と同じ拒否の理由で断る。マイナーだけ新しいときは警告に留める。答え:「問9 推奨通り」（2026-12-18、チャット） | `JDG-4703` |
| 🔄 *10* | 🔄 *a ―― 用語集の優先 5 を `versionKeys`「互換を判じる版を言うキーは Version で終え、値は semver。ビルドの時刻は At で終える」に書き換える* | 🔄 *`JDG-4704`* |
| 🔄 *5-5* | 🔄 *a ―― 版の名を問 5-5 の木のとおりにする* | 🔄 *`JDG-4705`* |
| 🔄 *11* | 🔄 *a ―― 別々に配る部品の間か、AI が読む所を越える名だけを用語集に載せる* | 🔄 *`JDG-4706`* |
| 🔄 *自由（11 回目の前、チャット）* | 🔄 *指示:「この提案は用語集のJSONとどういう関係にあるの？」「用語集の観点や扱いもGQAに足せ」* | 🔄 *指示なので番号は要らない。答えは「用語集の観点と扱い」の節と問 11* |
| 5-3（8 回目）・5-4（9 回目） | 問い返し:「名称は初見エージェントのレビューをしたのか？」「xxx ってどういう意味だと思う？式の質問状にしろ」「これに出てる名前はjsonの用語集を元にしてるか？」 | 問い返しなので番号は要らない。答えは問 5-5 と問 10 |

## 9 回目の名を確かめて分かったこと

| 確かめ方 | 分かったこと |
|:---|:---|
| 用語集の命名の決まり（優先 1〜21）に当てた | 9 回目の名は、部品の語（`grsJson`・`agentApi`・`page`・`relay`）だけを用語集から取り、命名の決まりには当てていなかった。当てると 4 か所で食い違った: 優先 5（版のキーは VersionUtc で終え、値は時刻）が semver とぶつかる。優先 16（UTC の瞬間は At で終える）とビルドの時刻の名が合わない。優先 19（「無い」はキーを書かないことで言う）に台帳の値 `nothing` が当たる。優先 9 と優先 10（持ち主の名を繰り返さない）のどちらを勝たせるかを決めていなかった |
| 名だけの問い状を初見の AI に解かせた（Sonnet 4 回・Gemini 1 回） | 意味は、1 回目の 20 個のうち、Sonnet も Gemini も 19 個を当てた。2 つとも外したのは `readSchema` の引数で、ファイルの版を言う名（`fileGrsJsonVersion`・`editedFileGrsJsonVersion`・`targetFileGrsJsonVersion`）は 4 回とも「その版のスキーマをくれ」と読まれた。値の形は名から決まらなかった（Sonnet は semver の名 12 個とも時刻と読み、Gemini は 12 個とも整数か semver かで迷った） |
| 10 回目の名の問い状を Gemini（2 回目）と Sonnet（4 回目）に解かせた | Gemini は 22 個のうち 20 個を当て、readSchema の動きも意図どおりに読んだ。外したのは道具の 2 つで、page も relay も付かないので、どちらの版か読めなかった（`agentApiVersion` は自信 低）。道具を `pageAgentApiVersion` にすると、Sonnet は自信 高で読んだ。`naming-quiz-r10-result.md` |

## 🔄 *✅ 問 10. 用語集の優先 5 を、次の文に書き換えますか？*

今の優先 5（`versionUtcKeys`）:「版を言うキーは VersionUtc で終え、値は UTC の秒までの時刻（`schemaVersionUtc`・`buildVersionUtc`）。`dateTimeTypeSuffixes` に勝つ。」

| 選択肢 | 中身 |
|:---|:---|
| **a ★推奨** | 優先 5（キー `versionKeys`、名「版のキー」）:「互換を判じる版を言うキーは Version で終え、値は semver（`1.0.0`。MAJOR.MINOR.PATCH）。ビルドを見分ける時刻は版と呼ばず、`dateTimeTypeSuffixes` の At で終える（`writerBuiltAt`）。」理由: ビルドの時刻は「UTC の瞬間」なので、優先 16 の決まりがそのまま使え、版のための特別な決まりが要らない（KISS）。問い状でも、`...BuiltAt` は 2 つの AI とも時刻と読んだ |
| b | 優先 5 に「互換の版は Version で終え、値は semver」を足し、ビルドの時刻は今の VersionUtc のまま（`writerBuildVersionUtc`）にする |

値の形（semver の pattern と例）は、命名の決まりの冒頭（`namingRules`）のとおり、スキーマの各キーの説明が持つ。問い状で名から値の形が読まれなかったので、各キーの説明に pattern と例を必ず書く。

回答:a

## 🔄 *✅ 問 5-5. 版の名を、次の案にしますか？（問 10 が a のとき）*

### 木（9 回目からの書き方: `` `名` `` は外に出る鍵、［ ］は置き場の説明）

```text
［GRS JSON のファイルの根］
  `$schema`                          スキーマの所                            今のまま
  `grsJsonVersion`                   このファイルの GRS JSON の版            ← schemaVersionUtc
  `writerBuiltAt`                    書いた GRS のビルドの時刻               ← buildVersionUtc
［GRS のページ（HTML）の頭の meta 要素の name］
  `grs-built-at`                     ページのビルドの時刻                    ← grs-build-version
［Agent API の道具（AI が引数なしで呼ぶ）］
  `pageAgentApiVersion`              このページの Agent API の版             ← agentApiVersionUtc
  `newestKnownGrsJsonVersion`        この GRS が知る最新の GRS JSON の版     ← schemaVersionUtc
［GRS と GRS Relay が文書を断るときの理由］
  `grsJsonVersionTooNew`             ファイルの版が新しすぎる                ← formatTooNew
  `grsJsonVersionTooOld`             ファイルの版が古すぎる                  ← formatTooOld
［断るときに添える値］
  `newestKnownGrsJsonVersion`        知る最新の GRS JSON の版                ← knownSchemaVersionUtc
  `oldestReadableGrsJsonVersion`     読める最古の GRS JSON の版              新
［GRS Relay］
  `serverInfo.version`               GRS Relay のビルドの版（MCP の決まり）  今のまま
  ［readSchema の引数（省略できる）］
    `requestedGrsJsonVersion`        AI が求める GRS JSON の版               新
  ［readSchema の答えの頭］
    `grsJsonVersion`                 返したスキーマの GRS JSON の版          ← schemaVersionUtc
  ［最初の文 relayKeyPresented の params（ページから）］
    `key`                            鍵                                      今のまま
    `pageAgentApiVersion`            ページの Agent API の版                 ← agentApiVersionUtc
    `minimumRelayAgentApiVersion`    ページが GRS Relay に求める最低の版     新
    `recommendedRelayAgentApiVersion`  ページが GRS Relay に勧める版         新
    `pageBuiltAt`                    ページのビルドの時刻                    新
  ［受け入れの文 relayPageAdmitted の params（GRS Relay から）］
    `relayAgentApiVersion`           GRS Relay の Agent API の版             新
    `relayBuiltAt`                   GRS Relay のビルドの時刻                新
  ［GRS Relay のコードの中だけ。外に出ない］
    `minimumPageAgentApiVersion`     GRS Relay がページに求める最低の版      新
    `recommendedPageAgentApiVersion` GRS Relay がページに勧める版            新
［リポジトリの中だけ］
  ［Agent API の改訂の台帳 agent-api-revisions.json の行］
    `agentApiVersion`                その改訂の Agent API の版               新
    `whenRelayIsOlder`               GRS Relay が古いときの扱い              新
    `whenPageIsOlder`                ページが古いときの扱い                  新
  ［スキーマの変更の台帳 x-grsChanges の行］
    `grsJsonVersion`                 その変更の GRS JSON の版                ← version
```

`whenRelayIsOlder`・`whenPageIsOlder` の値は `refuse`・`recommendUpdate` の 2 つ。何もしないときは鍵を書かない（優先 19）。9 回目の値 `nothing` はやめる。

スキーマと道具の説明に必ず書くこと（問い状で迷われた所）: `x-grsChanges` の行の `grsJsonVersion` は「その変更で上がった後の版」。`recommended...` は「これより古ければ更新を勧める境目」。`writerBuiltAt` の書き手は「ファイルを作った GRS のページ」（GRS Relay は中身をそのまま書くだけ）。版の値は semver の pattern と例（`1.0.0`）。

`readSchema` の動き（問 9 の a と同じ）: AI は編集するファイルの `grsJsonVersion` を `requestedGrsJsonVersion` に渡す。GRS Relay は、自分のスキーマがその版に合えば自分のスキーマを返し、合わなければ `grsJsonVersionTooNew` か `grsJsonVersionTooOld` で断る。問い状の AI は、この名からこの動きを読んだ。

### 名ごとに当てた決まりと、初見の読み

初見の読みの略: S1＝Sonnet 1 回目、G＝Gemini、S2＝Sonnet 2 回目（X・Y）、S3＝Sonnet 3 回目。○＝意図どおり、△＝一部を取り違え。高・中は読みの自信。

| 名 | 当てた用語集の決まり | 初見の読み |
|:---|:---|:---|
| `grsJsonVersion`（ファイルの根） | 優先 9 が優先 10 に勝つ: `version` だけでは文書の改訂の番号と読み違える（`scheduleDataTimeZone` が持ち主の名を残すのと同じ理由） | S1 ○高・G ○高・S2 ○高 ×2 |
| `writerBuiltAt` | 優先 16（UTC の瞬間は At）。優先 10: 持ち主の文書の名は繰り返さず、書いた側を `writer` で言う | S2 ○中（候補 `grsBuiltAt` も ○中）。保存した時刻と取り違えそうとの声あり |
| `grs-built-at` | GRS JSON のキーではない（HTML の meta の名なので、HTML の決まりで `-` つなぎ）。優先 16 の At に合わせた | S2 ○高（今の `grs-build-version` は S1・G・S2 で ○中） |
| `pageAgentApiVersion`（道具） | 優先 9 が優先 10 に勝つ: page の無い `agentApiVersion` は、ページと GRS Relay のどちらの版か読めない。最初の文の同じ値と同じ名にそろえる（規則 07 の NEIM: 同じ対象を 1 つの名で呼ぶ） | `agentApiVersion` は S1 ○・G ○高・S2 ○中・高、G2（Gemini 2 回目）△低。`pageAgentApiVersion` は S4 ○高（最初の文の同じ名と同じ意味と読んだ） |
| `newestKnownGrsJsonVersion` | 優先 9。用語集の今の `knownSchemaVersionUtc` の known を引き継ぐ | S2 ○高（候補 `currentGrsJsonVersion` も ○高。9 回目の `writtenGrsJsonVersion` は S1・G で ○中、「既に書かれた版」とも読まれた）。G2 は道具で △中（ページと GRS Relay のどちらの知識か）。`pageNewestKnownGrsJsonVersion` も S4 で ○中に留まり、断るときに添える値との対応が崩れたので、名は変えず、道具の説明の頭に「このページの GRS が知る最新の版」と書く |
| `grsJsonVersionTooNew`・`grsJsonVersionTooOld` | 優先 17（列挙の値は camelCase の英語） | S1・G・S3 ○高 |
| `oldestReadableGrsJsonVersion` | 優先 9 | S1・G・S2 ×2 ○高 |
| `serverInfo.version` | 優先 1（MCP の決まりの名） | 問い状に入れていない |
| `requestedGrsJsonVersion` | 優先 9 | S3 ○高（ファイルの版を言う 3 つの候補は 4 回とも △） |
| `grsJsonVersion`（readSchema の答え） | 優先 9 | S1 ○・G ○中・S3 ○中 |
| `pageAgentApiVersion`・`relayAgentApiVersion` | 優先 9 が優先 10 に勝つ: 送り手の名を外した `agentApiVersion` は、受け入れの文で「ページの版を返すだけ」とも読まれた | 名を残すと S1・G とも ○高。外すと S2 で ○中 ×4 |
| `pageBuiltAt`・`relayBuiltAt` | 優先 16。優先 9 が優先 10 に勝つ（上と同じ） | S3 ○中。名を外した `builtAt` は S2 で ○中 ×4、エコーかもしれないとの声あり |
| `minimumRelayAgentApiVersion`・`recommendedRelayAgentApiVersion` | 優先 9（min は略として許されるが、minimum と書く） | S1・G・S2 ○（中・高）。「最低と推奨、ページと Relay の 2×2 は取り違えやすい」との声あり |
| `minimumPageAgentApiVersion`・`recommendedPageAgentApiVersion` | 外に出ない（コードの名。規則 07 の Naming） | S1・G ○ |
| `whenRelayIsOlder`・`whenPageIsOlder` | 優先 9。値は優先 17、無いときは優先 19 | S1・G・S2 ○（中・高）。何と比べて古いかで迷う声あり。台帳の説明に「この行の版より古い」と書く |

衝突を数えた命令: `grep -rlw <名> docs src tools --include=*.json --include=*.ts --include=*.md --include=*.mjs --include=*.py`。新しい名（`writerBuiltAt`・`grs-built-at`・`newestKnownGrsJsonVersion`・`requestedGrsJsonVersion`・`pageBuiltAt`・`relayBuiltAt`・`versionKeys` と 9 回目からの名）は、どれも 0 件。`builtAt` という語は `tools/relay_version.mjs`・`tools/artifact_versions.mjs` などの 5 ファイルが、同じ意味（ビルドの UTC の時刻）で既に使う（`10-versions.md` の `grsAppBuiltAt` も同じ）。

### 壊す名（α と先行 β で出た名）

| 今の名 | 置き場 | 新しい名 |
|:---|:---|:---|
| `agentApiVersionUtc` | `AM-1`（道具）・最初の文 | `pageAgentApiVersion`（道具と最初の文で同じ名） |
| `schemaVersionUtc` | ファイルの根・`AM-2`（道具）・`readSchema` の答え・最初の文 | `grsJsonVersion`・`newestKnownGrsJsonVersion`・`grsJsonVersion`・（最初の文からは消す） |
| `knownSchemaVersionUtc` | 断るときに添える値 | `newestKnownGrsJsonVersion` |
| `formatTooNew`・`formatTooOld` | 拒否の理由 | `grsJsonVersionTooNew`・`grsJsonVersionTooOld` |
| `buildVersionUtc` | ファイルの根 | `writerBuiltAt` |
| `grs-build-version` | HTML の meta の name | `grs-built-at` |
| `version` | `x-grsChanges` の行 | `grsJsonVersion` |

新しい名は、版の持ち方の CR で、1 つずつ用語集に行を足す（確かめた記録は、この問いの裁定の番号）。

| 選択肢 | 中身 |
|:---|:---|
| **a ★推奨** | 上の木のとおりにする |
| b | 一部を直す（木の名と、直し方を書いてください） |

回答:a

## 🔄 *用語集の観点と扱い*

🔄 *用語集の JSON は、外に出る名（GRS JSON のキー・文書の命令・Agent API の名）の原本である（`namingRules` の行の定義）。用語集の各行は、内側の鍵 `key`、外に出る名 `label.en`、群 `xGroup`、持ち主 `xOwner`、確かめた記録 `checkedBasis` を持つ。同じ外の名が 2 つの持ち主に出るときは、行を分け、`key` の頭に持ち主の名を付ける（今の `scheduleDocumentSchemaVersionUtc` と `agentApiSchemaVersionUtc` は、どちらも外の名が `schemaVersionUtc`）。*

### 🔄 *この案で当てた観点*

| 🔄 *観点（用語集の JSON と規則 07 の用語集の節）* | 🔄 *この案でしたこと* |
|:---|:---|
| 🔄 *名の部品は、用語集の用語の語を使う* | 🔄 *`grsJson` は用語 `grsJsonFormat`、`agentApi` は用語 `agentApi`、`page`・`relay` は用語 `refusedByPage`・`refusedByRelay` の語を使った* |
| 🔄 *名は命名の決まり（`namingRules` の優先 1〜21）に従う* | 🔄 *名ごとに当てた優先を、問 5-5 の表に書いた。決まりとぶつかる優先 5 は、問 10 で書き換える* |
| 🔄 *1 つの物を 1 つの名で呼ぶ* | 🔄 *道具 `AM-1` と最初の文の値は同じなので、どちらも `pageAgentApiVersion` にした。道具 `AM-2` と断るときに添える値も同じなので、どちらも `newestKnownGrsJsonVersion` にした* |
| 🔄 *似て非なる物に別の名を付ける* | 🔄 *書く版・知る最新の版・読める最古の版・求める版を、`newestKnownGrsJsonVersion`・`oldestReadableGrsJsonVersion`・`requestedGrsJsonVersion` に分けた。ビルドの時刻（`...BuiltAt`）と互換の版（`...Version`）を、名の終わりで分けた* |
| 🔄 *用語ごとに、人が確かめた記録を持つ* | 🔄 *新しい行と直す行の `checkedBasis` に、この問いの裁定の番号を入れる* |
| 🔄 *値の書き方はスキーマの説明が持つ（`namingRules` の定義）* | 🔄 *semver の pattern と例は、スキーマの各キーと道具の説明に書く。用語集には書かない* |

### 🔄 *用語集の行の扱い（問 10・問 5-5・問 11 が推奨のとき）*

🔄 *用語集の JSON を直すのは、裁定の後の版の持ち方の CR（Designer）である。今はまだ 1 行も直していない。*

🔄 *今ある行を直す（8 行。develop の `b00257ea` の `glossary.json` を Python で数えた）:*

| 🔄 *今の行の `key`（外の名）* | 🔄 *`xGroup`* | 🔄 *新しい外の名* | 🔄 *新しい `key` の案* |
|:---|:---|:---|:---|
| 🔄 *`versionUtcKeys`（優先 5）* | 🔄 *`designPrinciples`* | 🔄 *「版のキー」（問 10）* | 🔄 *`versionKeys`* |
| 🔄 *`scheduleDocumentSchemaVersionUtc`（`schemaVersionUtc`）* | 🔄 *`documentRoot`* | 🔄 *`grsJsonVersion`* | 🔄 *`scheduleDocumentGrsJsonVersion`* |
| 🔄 *`buildVersionUtc`* | 🔄 *`documentRoot`* | 🔄 *`writerBuiltAt`* | 🔄 *`writerBuiltAt`* |
| 🔄 *`agentApiVersionUtc`* | 🔄 *`members`* | 🔄 *`pageAgentApiVersion`* | 🔄 *`pageAgentApiVersion`* |
| 🔄 *`agentApiSchemaVersionUtc`（`schemaVersionUtc`）* | 🔄 *`members`* | 🔄 *`newestKnownGrsJsonVersion`* | 🔄 *`agentApiNewestKnownGrsJsonVersion`* |
| 🔄 *`knownSchemaVersionUtc`* | 🔄 *`refusals`* | 🔄 *`newestKnownGrsJsonVersion`* | 🔄 *`newestKnownGrsJsonVersion`* |
| 🔄 *`reasonFormatTooNew`（`formatTooNew`）* | 🔄 *`refusals`* | 🔄 *`grsJsonVersionTooNew`* | 🔄 *`reasonGrsJsonVersionTooNew`* |
| 🔄 *`reasonFormatTooOld`（`formatTooOld`）* | 🔄 *`refusals`* | 🔄 *`grsJsonVersionTooOld`* | 🔄 *`reasonGrsJsonVersionTooOld`* |

🔄 *新しく足す行（Agent API と GRS JSON の名。今の作法で用語集に載る）:*

| 🔄 *外の名* | 🔄 *`xGroup`* | 🔄 *`key` の案* |
|:---|:---|:---|
| 🔄 *`oldestReadableGrsJsonVersion`* | 🔄 *`refusals`* | 🔄 *`oldestReadableGrsJsonVersion`* |
| 🔄 *`requestedGrsJsonVersion`（`readSchema` の引数。今の引数 `part`・`defs`・`returnsWholeSchema` も行を持つ）* | 🔄 *`members`* | 🔄 *`requestedGrsJsonVersion`* |

🔄 *今の用語集に行が無い置き場の名（扱いは問 11）:*

| 🔄 *置き場* | 🔄 *名* | 🔄 *今の原本* |
|:---|:---|:---|
| 🔄 *最初の文 `relayKeyPresented` の params* | 🔄 *`key`・`pageAgentApiVersion`・`minimumRelayAgentApiVersion`・`recommendedRelayAgentApiVersion`・`pageBuiltAt`* | 🔄 *`docs/spec/_assets/design-mcp-relay.md` の 3.2* |
| 🔄 *受け入れの文 `relayPageAdmitted` の params* | 🔄 *`relayAgentApiVersion`・`relayBuiltAt`* | 🔄 *同上* |
| 🔄 *`readSchema` の答えの頭* | 🔄 *`grsJsonVersion`（今は `schemaVersionUtc`。答えの頭の `topLevelKeys` なども行を持たない）* | 🔄 *`mcp-relay-server.ts`* |
| 🔄 *HTML の meta の name* | 🔄 *`grs-built-at`（今は `grs-build-version`）* | 🔄 *`document-file-flow.ts`・`10-versions.md`* |
| 🔄 *スキーマの変更の台帳の行* | 🔄 *`grsJsonVersion`（今は `version`）* | 🔄 *`grs-json-changes.json`* |
| 🔄 *GRS Relay の中の定数* | 🔄 *`minimumPageAgentApiVersion`・`recommendedPageAgentApiVersion`* | 🔄 *コードだけ* |
| 🔄 *Agent API の改訂の台帳の行* | 🔄 *`agentApiVersion`・`whenRelayIsOlder`・`whenPageIsOlder`* | 🔄 *リポジトリの中だけ* |

## 🔄 *✅ 問 11. 今の用語集に行が無い置き場の名を、用語集に載せますか？*

| 🔄 *選択肢* | 🔄 *中身* |
|:---|:---|
| 🔄 ***a ★推奨*** | 🔄 *別々に配る部品の間か、AI が読む所を越える名だけを載せる。載せる: 最初の文と受け入れの文の params、`readSchema` の答えの頭、HTML の meta の name、スキーマの変更の台帳の行（スキーマに載って AI が読む）。載せない: GRS Relay の中の定数と、Agent API の改訂の台帳の行（どちらもリポジトリの中だけで、規則 07 の Naming が見る）。理由: ページと GRS Relay は別々に配られるので、最初の文と受け入れの文の名は、2 つの部品の間の約束になる。約束の名は、Agent API の名と同じく用語集で 1 つに決める* |
| 🔄 *b* | 🔄 *今の作法のまま、今ある行を直し、Agent API と GRS JSON の新しい名だけを足す。最初の文と受け入れの文の名は、`design-mcp-relay.md` が持ち続ける* |
| 🔄 *c* | 🔄 *GRS Relay の中の定数と台帳の行も含めて、版の名をすべて載せる* |

🔄 *回答:a（チャットで「BGQA72U 提案通りでいいよ。」。2026-12-20 JST 15:26）*

## 🔄 *次の GQA で出し直す問い*

| 問 | 中身 |
|:---|:---|
| 1-3 | 場面ごとのあるべき動き |
| 2-2 | 警告とエラーを、人と AI のどちらに出すか |
| 4 | β の公開と同時に公式運用を宣言し、`S-541` に `1.0.0` を入れるか |

CR で書き直すこと（問は要らない。P4 から決まる）: `JDG-2986` の「呼び方が少しでも変われば Agent API の版を上げる」を、semver の 3 段（壊すならメジャー、足すならマイナー、説明だけならパッチ）に書き直す。

## 自由欄

回答:
