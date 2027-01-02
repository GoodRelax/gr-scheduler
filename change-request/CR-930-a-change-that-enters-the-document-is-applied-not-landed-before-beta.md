# CR-930 —— 変更が開いている文書に入り終わることを「反映」（apply）と呼び、「着地」を仕様・用語集・画面・AI 向けの文から外す（BGQA119、BGQA116）

> 状態: ⭐ **仕様を当てた（外に出る文・仕様と用語集の文・表記の表・利用者の語）。  
> 内側の名（出来事の名・コードの名）は 5 節の対応表で、Implementer の名替えの PR 1 本が当てる。**  
>  —— 2026-12-27、Projects の Designer のスレッド「「着地」を「反映」にそろえる仕様を書く」。
> 枝: `claude/project-thread-yk55y3`。  
> PR 243 の頭 `5715b5dc`（`integ/batch-5` の頭 `1f851d495` に PR 219・225・226・235・238・245 を積んだ木）から切った。  
> `integ/batch-5` への draft。
> 当てる答え: BGQA119 の問 1 = a、問 2 = a、問 3 = a、問 4「名前の問題はβリリース前に直せ。 名前の問題は大きな技術負債だ。」。  
> BGQA116 の問 1 = a、問 2 = b（文を変えない）、問 4 = a、問 6 = a（問 3・問 5 は BGQA119 の問 2・問 3 で決まった）。  
> `JDG-` の番号は Integrator が台帳に書くときに振る（9 節）。
> あわせて直す食い違い: `beginTaskActual` の `releasedPlace` の `start`・`finish` の説明（CR-920 の 5 節、BGQA111。  
> BOSS-Coordinator の依頼。  
> 根拠は PR 243 の報告の 2 節）。
> 新しい ID: `CR-930` と、利用者の語の行 `UW-22` だけ。  
> `CR-930` は、2026-12-27 08:58 UTC に、開いているすべての PR（48 本）の `change-request/` と `origin/integ/batch-5` の木で 0 件だった（`CR-929` は PR 247 が使う）。  
> `UW-22` は同じ時刻に `docs/development-rules/user-wording.json`（行 21、最後は `UW-21`）で 0 件だった。  
> 表の行・要求・表・設定値・知らせの行・外に出る名は 1 つも足さない。
> 残る問い: 0。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-007`（AI と働く）—— AI が読む `importDocument`・`requestOpenFile`・`readDrawnTasks` の説明が、GRS の実際の答えと合う。  
AI は、置き換えの後と人がやめた後に `watchChanges` を待ち続けず、`drawnTaskUids` の無い答えを壊れた答えと読まない。
- `GL-007` —— 1 つの物を 1 つの語で呼ぶ。  
「変更が開いている文書に入り終わる」は「反映」と apply、「ジャンプで飛んだ先」は「ジャンプ先」、「ドラッグ・コピー・貼り付けで置かれる所」は「置く」と place。  
外に出ている `importNotApplied`・`applyCommands`・`placement` と同じ語になる。
- `FR-023`（開く）—— GRS で作っていない JSON を開いた人も、`RS-25` の次の一手で GRS で保存したファイルが要ると分かる。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1b**（文の決まり・食い違い）、**R3**（一意に読める）、付録 A.2（改名の手順）と、規則 02 の 1 節（`impact.py`・`induced.py`、6 節に結果）・2.6 節（改名）・5 節（表記の表）。

出たこと（外に出る文の逐語）: 英語の文と日本語の訳は、BGQA119 の問 1 の代表の文・問 2 の案の文・問 3 の案の訳と、BGQA116 の問 1・問 4・問 6 の案の文から、参照と逆引用符のほかは 1 字も変えずに写した。  
`AM-26` の日本語は、今の行の参照「（`01-04-requirements.md` の 表 T-353 の `TV-1` の積）」を残し、名を逆引用符で囲んだ。  
`AM-8`・`AM-26`・`AM-29` の `carries.ja` では、1 文 1 項の決まり（`check-line-breaks.py`）に従い、案の文を文の終わりで項に分けた（字は変えていない）。  
`AM-29`（`requestOpenFile`）の `carries.ja` は、案の文の訳を、今の項（`QN-17`・`IC-1`・`OP-3` への参照）を残したまま差し替えた。

出たこと（用語集）: `importDocument`・`importOutcome`・`cause`・`importReportDialog`・`landedTarget`・`landedShapeBoxOf`・`grsJsonChangeGrsJsonVersion` の定義の文、`readShownTasks`（`readDrawnTasks`）・`drawnTaskUids`・`filteringTableWindows`・`requestOpenFile` の定義を、道具の説明（表 T-107）と同じ文にそろえた。  
用語集の名（`label`）は 1 つも変えていない。  
`requestOpenFile` の英語の定義から代名詞（their・they・them・it・that）が消えた（規則 07）。

出たこと（文の決まり、規則 07）: 足した英文は代名詞を使わない。  
足した日本語の文は主語（`GRS`・AI・人）と動詞を持つ。  
「着地」の代わりに、外に出る文と仕様の本文は「`GRS` がインポートを文書に反映した」「書き込みが文書に反映される」と主語と目的語を書いた。

出たこと（外に出る名）: 新しい外の名を作らない。  
`Agent API` の名・型・値、GRS JSON のキー、刊行するスキーマのキー、MCP の道具の名は変えない。  
変わるのは説明の文だけ（MCP の道具の説明 3 つ —— `importDocument`・`requestOpenFile`・`readDrawnTasks`、命令の schema の `releasedPlace` の説明 2 つ、画面の語 9 文）。  
`agent-api-revisions.json` の版は動かしていない。  
版を上げるか・リリースノートに載せるかは規則 10 に従い、Integrator に渡す（検査 85）。

出たこと（OKPN・OMPV、規則 07 の R2）: 本 CR はデータの要素（GRS JSON のキー・命令の欄・`Agent API` の値の欄）を足さず、名も形も変えない。  
`releasedPlace` の `start`・`finish` は 1 つの欄が 1 種類の値（離した所の日時の字）を持ったまま（OKPN）、意味（離した所の開始と終了の日時）も変わらない（OMPV）—— 説明が、要求 `IMPS-764` がもう受けている時差つきの字を書き足しただけである。  
`drawnTaskUids`・`filteringTableWindows`・`ImportOutcome` の欄も、説明が実際の答えの形を書いただけで、欄の意味は変わらない。

出たこと（名の衝突、規則 02 の 2.6 と付録 A.2）: 5 節の新しい名 52 個を、`src`・`tests`・`docs/spec`・`tools` の今の名と照らした（命令: 5.1 節の下）。  
衝突は 0。  
`apply…` の名は、`applyCommands`・`applyFixProposals`・`applyDocumentChange`・`ApplyDocumentChange` と同じ語を「変更を文書に入れる」の 1 つの意味で使う。  
`place…`・`…Placement` は、`placement`（`JDG-3781`）と同じ「置く所」の 1 つの意味で使う。  
`reached…` は「探して行き着いた」の 1 つの意味で使う。  
② の「ジャンプ先」の英語の名（`landing`・`landed`、32 個）は BGQA119 の問 1 の表のとおり変えない —— 5.1 節の道具と 5.3 節の手の直しの後、`src` の land を含む名は ② だけになり、1 つの意味になる（写しの木で数えた。  
5.0 節）。  
`tests` の ① ③ ④ の名は、5.3 節の終わりの命令で Implementer が数えて替える。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **画面の語の「取り込み」を、BGQA119 のお知らせの 3 文に加えて、積んだ PR が足した 4 文（`RS-113` の 2 文・`RS-115` の 2 文）も「インポート」に替えた。**  
 BGQA119 は `1f851d495` で数えて 3 文と書いた。  
PR 219（`CR-920`）と PR 225（`CR-924`）が後から「取り込んだ文書」「取り込んだファイル」の 4 文を足した。  
どれも `JDG-4519`（画面・用語集・仕様の本文の「取り込み」を「インポート」にそろえる）の範囲で、言い回しの替え（「取り込んだ」→「インポートした」）だけである。
2. ⭐ **表 T-400 の `importNotApplied` の日本語の説明（`AV-4`）と `cause` の説明を、BGQA119 の問 1 の代表の文「GRS はインポートを文書に反映しなかった（…）」に替えた。**  
 中身（括弧の中の 3 つの訳）を変えるかは BGQA117 の問 1 が問う。  
AI に届く断りの英文（`agent-api-members.ts:1154` の "the import did not land: …"）は、コードの文なので 5.3 節で Implementer が替える。
3. ⭐ **用語集 `grsJsonChangeGrsJsonVersion` の英語の定義の "landed the change" を "brought in the change" にした。**  
 開発の手順の意味（⑤）に近いが、利用者が読むスキーマの台帳の語なので、日本語の「入れた」に合わせた。
4. ⭐ **`design-mcp-relay.md` の「合流の 3 択」の段に、置き換えのときに `watchChanges` が知らせないことがある 1 文を足した**（`AM-8` と同じことを人が読む設計の説明でも言うため。  
CR-926 の ③ の 3 と同じ扱い）。
5. ⭐ **「着地」を止める行は、表記の表に「止めない」で足した。**  
 状態の原稿 `state-machines.json` の説明の文 10 か所と、そこから刷る `tbl-state-machines.md` の 9 か所がまだ「着地」と書く。  
BOSS-Coordinator の指示で原稿は本 CR で直さない（CR-928 の波が書き換えている）。  
5 節の名替えの PR が原稿の文を直し、同じ PR で「止める」にする（規則 02 の 5 節の「止める」は 0 件にしてから）。
6. ⭐ **② と ④ の「着く」は、BGQA119 の問 1 の表のとおり残した**（「端に着いた」「ファイルの先頭には着く」「targetRatio に着くまで」）。  
「線を着ける位置」（`row-id-prefixes.json`）は「線をつなぐ」の意味で、6 つのどれでもないので残した。
7. ⭐ **② のジャンプ先の文は、同じ段の「飛ぶ先」に合わせた所が 1 つある**（`spec-ch4-10.md` の `SJ-2`、「着く先はすでに見えている」→「飛ぶ先はすでに見えている」）。
8. ⭐ **`releasedPlace` の説明は、`mcpInstructions` の時刻の段落（"When a file or a command gives a date-time with Z or an offset, GRS converts …"）の言い回しを写して書いた。**  
 要求（表 T-666 の `IMPS-764` の「`Agent API` の命令（表 T-108）の日時のすべて」）は変えていない。  
説明だけが "with no time zone" と言っていた。
9. ⭐ **仕様の逐語を写した試験 9 本の写しと指紋を、直した仕様の字に合わせた**（4.3 節）。  
試験の確かめ方は変えていない。

---

## 1. 対応

### 1.1 外に出る文（AI と人が読む）

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | `importDocument` の 4 文目を BGQA119 の問 2 の案の 2 文にし、6 文目を「To see whether GRS applied the import, …」にする。<br>日本語の訳を問 3 の案の訳にする | 表 T-107 の `AM-8`、用語集 `importDocument` | `agent-api-members.json`、`glossary.json` |
| 2 | `readDrawnTasks` の説明を BGQA116 の問 1 の案の 2 文にする | 表 T-107 の `AM-26`、用語集 `readShownTasks`・`drawnTaskUids`・`filteringTableWindows` | 同じ |
| 3 | `requestOpenFile` の 2 文目と 4 文目を BGQA116 の問 4 の案の文にする | 表 T-107 の `AM-29`、用語集 `requestOpenFile` | 同じ |
| 4 | `RS-25` の次の一手を「GRS で保存したファイルを、保存したときのまま開いてください」／"Open a file that GRS saved, as GRS saved the file." にする（BGQA116 の問 6） | 表 T-233 の `RS-25` | `display-words.json` |
| 5 | 画面の英語のヘルプ `MK-13` を "What a double click does depends on the item under the pointer—…" にする（BGQA119 の問 1 の ⑥） | 表 T-023 の `MK-13` | `display-words.json` |
| 6 | 画面の語の「取り込み」7 文を「インポート」にする（`RS-109` の 2 文・`RS-98` の次の一手・`RS-113` の 2 文・`RS-115` の 2 文。<br>`JDG-4519`、③ の 1） | 表 T-233 | `display-words.json` |
| 7 | `beginTaskActual` の `releasedPlace` の `start`・`finish` の説明から "with no time zone" を外し、`Z` か時差で終わる日時を換算することと、どの日時も小数秒を捨てることを書く（CR-920） | 表 T-108 の `CM-14`（`ReleasedPlace`） | `document-commands.json` |

### 1.2 仕様と用語集の文（「着地」と「着く」を意味ごとに）

| 意味（BGQA119 の表） | 直した所 | 直した字 |
| --- | --- | --- |
| ① 変更が文書に入り終わる（目的語は変更。<br>`OP-20` は「インポートを文書に既に反映しており」「反映した変更」、`CS-4` は「混ざった値が文書に反映される」、`PI-39` は「開いた文書のインポートの反映」） | `IMPS-1958`（`spec-ch4-01.md` 2 か所）、`MG-14`、`OP-20`（`spec-ch4-14.md` 3 か所）、`IMPS-1133`（`spec-ch4-16.md`）、`CS-4`・`CA-3`・`ADR-001`（`spec-ch5-02.md` 3 か所）、表 T-400 の `AV-3`・`AV-4`・`AV-15`、`U-62`（`glossary-tables.json`）、表 T-064 の `PI-32`・`PI-39`（`published-entries.json` 2 か所）、用語集 4 語、`design-mcp-relay.md` | 「`GRS` がインポートを文書に反映した」「書き込みが文書に反映される」「文書への反映」 |
| ② ジャンプで飛んだ先 | `SJ-2`、表 T-062 の `pointer-commands.ts` の行（`spec-ch5-01.md`）、`PI-18`（`published-entries.json` 2 か所）、用語集 `landedTarget`・`landedShapeBoxOf` の日本語 | 「ジャンプ先」「飛ぶ先」 |
| ③ 置かれる所 | `SCN-116`、`IMPS-290` の注・`CY-5`・表 T-308 の注（`spec-ch4-04.md` 5 か所） | 「置く」「置かれる」「置き先」 |
| ④ 行き着く | `IMPS-809`（`spec-ch4-12.md` 3 か所） | 「着地する」→「行き着く」 |
| ⑤ 仕様に入る | `spec-ch4-08.md` の注 1 か所 | 「既に仕様に入っている」 |
| 「インポート方」（BGQA119 の問 3） | 用語集 `importRequest` の日本語の定義 | 「選んだインポートの仕方」 |

### 1.3 規則と利用者の語

| # | 直すこと | 置き場 |
| --- | --- | --- |
| 1 | 表記の表に「反映 ／ 着地」の行を足す（止めない。<br>③ の 5） | `docs/development-rules/02-changing-the-spec.md` の 5 節 |
| 2 | 利用者の語に `UW-22`「反映する ／ apply（避ける語: 着地する・着地 ／ land）」を足す | `docs/development-rules/user-wording.json`（`user-wording.md` は `npm run wording` が刷る） |

### 1.4 生成物（`npm run gen` が刷った）

`docs/spec/_assets/tbl-agent-api-members.md`・`tbl-document-commands.md`・`tbl-glossary.md`・`tbl-published-entries.md`、`docs/spec/_source/grs-commands.schema.json`、`src/adapter/mcp-tool-translator/mcp-tool-descriptions.json`、`src/adapter/screen-renderer/display-words.json`、`docs/review/public-entry-index.md`、`studies/82-anms-ndd-apply-plan/glossary-review/glossary-terms.tsv`、`docs/development-rules/user-wording.md`。

### 1.5 場面（Gherkin）

外に出る文と仕様の文の言い替えだけなので、新しい場面を足さない。  
名替えの PR は振る舞いを変えないので、今の試験がそのまま確かめる（5.4 節）。  
`releasedPlace` の換算は 4.1 節の 1 件を Implementer が足す:

```gherkin
Feature: beginTaskActual takes a date-time with an offset

  Scenario: An offset on releasedPlace is converted to the time zone of the document
    Given a document whose scheduleData.scheduleDataTimeZone is UTC+09:00 and a task with a dummy actual
    When the AI sends beginTaskActual with releasedPlace start "2027-01-04T09:00:00+05:30" and finish "2027-01-05T09:00:00.500Z"
    Then the task's actualStart is "2027-01-04T12:30:00"
    And the answer is not refused with unusableDate
```

---

## 2. 影響（`impact.py` と `induced.py`。2026-12-27、PR 243 の頭 `5715b5dc`）

```
誘導部分グラフ（AM-8 AM-26 AM-29 AV-3 AV-4 AV-15 CM-14 U-62 IMPS-1958 CY-5 SJ-2 IMPS-809 MG-14 OP-20
               IMPS-1133 UF-260 CS-4 CA-3 RS-25 RS-109 RS-113 RS-115 RS-98 MK-13 PI-18 PI-32 PI-39）:
  仕様の対象 24 / 27（IMPS-1958・IMPS-809・IMPS-1133 は表の行で、グラフの対象でない）、種の間の辺 19
  閉路 1 —— 大きさ 3 : AM-29 AM-8 AV-15
  閉路 2 —— 大きさ 4 : MG-14 RS-113 RS-115 U-62
    → 閉路 1: 3 つとも 1 回で書いた（AV-15 は日本語の札 1 つ、AM-8・AM-29 は carries）。AM-8・AM-29 が AV-15 と AG-12 を指す辺は前後で同じ。
    → 閉路 2: 4 つとも 1 回で書いた（MG-14 の札と文、RS-113・RS-115 の画面の語、U-62 の注）。語を替えただけで、辺は前後で同じ。
impact.py（指す要求の件数 / 参照の箇所。前 → 後）: 6 節の表
外部契約（GRS JSON のキー・スキーマの形・Agent API の名と型と値・MCP の道具の名）: 変わらない
MCP の道具の説明: importDocument・requestOpenFile・readDrawnTasks の 3 つが変わる
命令の schema: beginTaskActual の releasedPlace.start・finish の description の 2 つが変わる（形と pattern は変えない）
画面の語: 9 文（RS-25 の次の一手 2 語、MK-13 の en、取り込み 7 文 —— 重なりを除いて ja 8 語・en 3 語）
```

裁かれた行との突き合わせ（規則 02 の 1 節の注）: `MG-14`・`RS-25`・`MK-13`・`releasedPlace`・`RS-109`・`readDrawnTasks`・`requestOpenFile`・`RS-113`・`RS-115` で `rulings.md` を引いた。  
当たるのは `JDG-1623`・`JDG-1624`（`MG-14`）、`JDG-4515`・`JDG-4719` ほか（`RS-25`）、`JDG-410` ほか（`MK-13`）、`JDG-3779`・`JDG-3786`（`releasedPlace` の名）、`JDG-4862`（`RS-109` の代名詞を名に替えた文）。  
どの裁定も語（取り込み・着地）を決めていない。  
`JDG-4862` の文の「取り込めません」は、BGQA119 のお知らせが「問わずに同じ CR で直す」と示した 3 文の 1 つで、持ち主は問 3 に a と答えた。

## 3. 変えない範囲

| 対象 | 理由 |
| --- | --- |
| 状態の原稿 `state-machines.json`（説明の文 10 か所の「着地」、出来事の名 6 つ）と刷った `tbl-state-machines.md` | BOSS-Coordinator の指示。<br>CR-928 の波が原稿を書き換えている。<br>5 節の名替えの PR がコードと一緒に直す |
| 仕様の `.md` の出来事の名（`documentOpenLanded` ほか。<br>`spec-ch4-15.md`・`spec-ch4-16.md`） | 原稿とコードの名と 1 回で替えないと、名を照らす検査が赤になる。<br>5 節の名替えの PR が替える |
| 表 T-400 の `importNotApplied` の説明の中身（括弧の 3 つ）・AI に届く断りの英文の中身 | BGQA117 の問 1 が問う。<br>本 CR は語（着かなかった → 反映しなかった）だけ |
| 例外日の `fromDate`・`toDate` の説明（`replaceCalendarRules`） | BGQA117 で問う（BOSS-Coordinator の指示） |
| 表 T-400 の `grsJsonVersionTooOld` の説明 | BGQA116 の問 2 = b（今の文のまま） |
| ② のジャンプ先の英語の名 32 個（`Jump Landing Ring` ほか）と英語の文（"where a jump lands"） | BGQA119 の問 1 の表 ② |
| ④ のふつうの「着く」（`OPQ-1`・`MK-1`・`FR-016`・`TV-12`・`IMPS-1098` ほか 14 行） | BGQA119 の問 1 の表 ④ |
| 開発の決まり（規則 03〜06・09・10）・台帳・変更要求・`studies/` の「着地」と land | BGQA119 の問 1 の表 ⑤（履歴。<br>`JDG-1863` と同じ扱い）。<br>台帳の欄の名「着地先」は検査 43 が読む |
| 生成器の Python のコメントの "lands"（`build.py` ほか） | ふつうの英語で、6 つの意味のどれでもない |
| 仕様の本文に残る「取り込み」（`OP-20` の見出しほか 30 行ほど） | BGQA119 は画面の語の「取り込み」だけを問うた。<br>本文のそろえ（`JDG-4519`）は、ほかのスレッドが書いている節にまたがるので、別の CR で 1 回に当てる |

## 4. Implementer が直す所（名替えの PR とは別の小さい直し）

### 4.1 `releasedPlace` の時差（CR-920）

| ファイル:行 | 直すこと |
| --- | --- |
| `src/use-case/edit-document/edit-document.ts:679-687`（`COMMAND_DATE_TIMES`） | `beginTaskActual: [['releasedPlace', 'start'], ['releasedPlace', 'finish']]` を足す。<br>`commandInDocumentTimeZone` が換算してから形を確かめる（`IMPS-764`、`IV-14`） |
| `tests/contract/`（足す 1 件） | 1.5 節の場面。<br>時差つき（`+05:30`）と `Z` と小数秒の 3 つを、`convertedDateTimeOf` の答えと比べる。<br>`unusableDate` で断られないことも確かめる |
| `tests/contract/cr-766-*`・`jdg-3261-*` | 命令の日時の読み方の一覧に `releasedPlace` が入るなら、一覧を足す（今の 2 本は `COMMAND_DATE_TIMES` を読む） |

### 4.2 AI に届く断りの英文

| ファイル:行 | 直すこと |
| --- | --- |
| `src/adapter/agent-api-endpoint/agent-api-members.ts:1154` | `'the import did not land: the person canceled it, an open was in progress, or it was held'` を、BGQA119 の問 1 の代表の文 `'GRS did not apply the import: the person canceled the import, an open was in progress, or GRS held the import'` にする。<br>⚠️ BGQA117 の問 1 の答えが中身を変えるなら、その答えの文で 1 回に当てる（Integrator と BOSS-Coordinator が順を決める） |

### 4.3 本 CR が写しを直した試験（確かめ方は変えていない）

| 試験 | 写した仕様の文 |
| --- | --- |
| `tests/contract/cr-712-report-rows-reach-the-import-report.contract.test.ts:24・32` | `IMPS-1133`、`U-62` の注 |
| `tests/system/cr-712-reports-refusals-and-the-discard-question.test.ts:31` | `IMPS-1133` |
| `tests/system/w3-t1-a-landed-merge-tells-its-rows.test.ts:16` | `MG-14` |
| `tests/unit/cr-551-fit-status-line-and-cursors.test.ts:195・214・244` | `IMPS-809` |
| `tests/contract/cr-753-a-ctrl-drag-copy-lands-where-the-body-move-lands.test.ts:81` | 表 T-308 の注 |
| `tests/contract/cr-920-c1-the-day-japan-india-and-the-us-share-runs-end-to-end.contract.test.ts:179・180・251・252・353` | `RS-113`・`RS-115` の語 |
| `tests/contract/cr-924-a-merge-keeps-the-open-documents-profile-and-settings.contract.test.ts:168・178` | `RS-115` の語 |
| `tests/contract/cr-924-rs-112-and-rs-113-count-only-what-enters.contract.test.ts:63・121` | `RS-113` の語 |
| `tests/contract/t-233-reason-words-tell-the-row.contract.test.ts`（指紋 5 行） | `RS-109`・`RS-113`・`RS-25`・`RS-115`・`RS-98` の語の指紋 |

---

## 5. 名替え（内側の名。Implementer の PR 1 本、Opus 5.5 high）

### 5.0 いつ・誰が

- ⭐ 持ち主の答え（BGQA119 の問 4）: **β の前に直す。**
- 順: CR-928 の最後の波（S6・A4・F1）が `develop` に入った後、2026-12-30 12:00（JST）の凍結の前。  
CR-928 の波は ① の名を持つ 4 ファイル（`advance-screen-session.ts`・`screen-values.ts`・`file-flow-values.ts`・`field-entry-values.ts`）と状態の原稿を書き換えるので、波と同時に名替えをするとぶつかる。
- ⚠️ CR-928 の波が凍結の 1 日前（2026-12-29 12:00 JST。  
名替えの見積もり 4〜5 時間に余裕を足した目安）までに `develop` に入らないとき: 名替えの PR を待たせず、状態の原稿の説明の文 10 か所（5.3 節の ① の行）だけを先に CR-928 の波の枝で直してもらい、名は波の後に替える。  
それでも凍結の前に名替えが入らないときは、BOSS-Coordinator がオーナーに「β を名替えの後にするか、β の後すぐに名替えを入れるか」を問う（BGQA119 の問 4 は β の前を求めている）。
- 名替えの PR は、仕様の `.md`・状態の原稿・コード・試験を 1 回で替える（名を照らす検査が、片方だけを替えると赤になるため）。  
仕様の名の決めは本節の対応表が持つ。
- 量の見積もり（2026-12-27、`5715b5dc` の写しの木で道具を走らせた実測）: 道具が 65 ファイルの 398 か所を替える（5.1・5.2 節の名 52 個）。  
手で替えるのは 5.3 節の名（写しの木で、src の 25 ファイルの 153 か所を当てた）と、① ③ ④ の意味のコメント・試験の名と題。  
道具と 5.3 節の src の行を当てた後、src のコードの行（コメントを除く）に残る land の名は、② の名と 4.2 節の英文 1 つだけだった（命令は 5.3 節の終わり）。  
道具を当てた後の `npx tsc --noEmit`・`npx tsc -p tsconfig.entity.json --noEmit` は誤り 0、触れた試験と状態の試験 40 本は `Test Files 40 passed (40) / Tests 48308 passed | 20 expected fail | 1 todo (48329)`。  
見積もり: 道具と生成で 30 分、手の直しと読み直しで 2〜3 時間、全体の試験と Verifier で 1 時間。

### 5.1 対応表（道具が当てる。`docs/review/cr-930-rename-map.tsv`）

| 意味 | 前の名 | 新しい名 |
| --- | --- | --- |
| ① 出来事 | `documentOpenLanded`・`newDocumentLanded`・`documentEditLanded`・`creationLanded`・`timeShiftLanded`・`wholeScheduleShiftLanded` | `documentOpenApplied`・`newDocumentApplied`・`documentEditApplied`・`creationApplied`・`timeShiftApplied`・`wholeScheduleShiftApplied` |
| ① 出来事の受け手 | `onDocumentOpenLanded` ほか 6 つ | `onDocumentOpenApplied` ほか 6 つ（`docs/review/cr-930-related.tsv` の `add`） |
| ① 定数 | `DOCUMENT_EDIT_LANDED`・`TIME_SHIFT_LANDED`・`WHOLE_SCHEDULE_SHIFT_LANDED`・`LANDING_OF_REPLACEMENT_ROW` | `DOCUMENT_EDIT_APPLIED`・`TIME_SHIFT_APPLIED`・`WHOLE_SCHEDULE_SHIFT_APPLIED`・`APPLIED_EVENT_OF_REPLACEMENT_ROW` |
| ① 関数 | `creationLandingOf`・`startupReadingLanded`・`landingOfReplacement`・`importLandingOutcome`・`landDelayFixes`・`landImportedDocument`・`landMergedDocument`・`landOpenedDocument`・`landReplacedDocument`・`landingReadingOf`・`convertedAsLanding`・`isEveryPlaceLanding`・`landingPlacesOf` | `creationAppliedOf`・`startupReadingApplied`・`appliedEventOfReplacement`・`importAppliedOutcome`・`applyDelayFixes`・`applyImportedDocument`・`applyMergedDocument`・`applyOpenedDocument`・`applyReplacedDocument`・`applyingReadingOf`・`convertedForApplying`・`isEveryPlaceApplied`・`appliedPlacesOf` |
| ① 型 | `ImportLanding`・`LandingReading`・`LandedFixBundle`・`LandedFixRows`・`LandingChoice`・`LandingPlaces` | `ImportApplied`・`ApplyingReading`・`AppliedFixBundle`・`AppliedFixRows`・`ApplyChoice`・`AppliedPlaces` |
| ① 試験の名 | `U_62_ONCE_ON_LANDING`・`historyLanded`・`landedContents`・`_landedStamp` | `U_62_ONCE_ON_APPLYING`・`historyApplied`・`appliedContents`・`_appliedStamp` |
| ③ 置く | `PasteLanding`・`TaskGroupGrabLanding`・`taskGroupGrabLandingAt`・`taskGroupGrabLandingOf`・`landedCopyOf`・`landCopyDrag` | `PastePlacement`・`TaskGroupGrabPlacement`・`taskGroupGrabPlacementAt`・`taskGroupGrabPlacementOf`・`placedCopyOf`・`placeCopyDrag` |
| ③ 試験の名 | `landingAt`・`shallowLanding`・`QUARTER_HOUR_LANDING`・`MILESTONE_LANDS_ON_THE_PRESSED_POINT`・`EDIT_PERMISSION_LANDS_ON_CHOSEN_TASK_GROUP` | `grabPlacementAt`（`placementAt` は src の `input-command-translator.ts:614` と `dependency-route.ts` が別の意味で持つので避けた）・`shallowPlacement`・`QUARTER_HOUR_PLACEMENT`・`MILESTONE_IS_PLACED_ON_THE_PRESSED_POINT`・`EDIT_PERMISSION_FOLLOWS_THE_CHOSEN_TASK_GROUP` |
| ④ 行き着く | `landedFit`・`fitOfLanded` | `reachedFit`・`fitOfReached` |

衝突の確かめ（2026-12-27、`5715b5dc`）: 新しい名 52 個のどれも、今の木の `src`・`tests`・`docs/spec`・`tools` に無い。  
命令:

```bash
cut -f2 docs/review/cr-930-rename-map.tsv | tail -n +2 > /tmp/new.txt
awk -F'\t' '$2=="add"{print $3}' docs/review/cr-930-related.tsv >> /tmp/new.txt
while read n; do c=$(git grep -c -w "$n" -- src tests docs/spec tools | wc -l); [ "$c" != 0 ] && echo "CLASH $n"; done < /tmp/new.txt   # 何も出ない
```

### 5.2 道具の使い方（`tools/rename/cr792_rename.py`）

```bash
# 0. CR-928 の最後の波が入った develop（または integ）の頭から枝を切る
# 1. 調べ: 対応表の名の数と、名を含むほかの名に決めが無いものを数える（Undecided: 0 であること）
PYTHONIOENCODING=utf-8 python tools/rename/cr792_rename.py --survey \
  --map docs/review/cr-930-rename-map.tsv --related docs/review/cr-930-related.tsv > /tmp/cr930-survey.md
grep -n "Undecided" /tmp/cr930-survey.md     # Undecided: 0 でなければ、新しい名に related.tsv の決め（add か keep）を足す
# 2. 当てる: 生きている手書きのファイル（src・tests・docs/spec・tools・規則・手引き）の名を、語の境で丸ごと替える。履歴（change-request/・docs/development-records/・studies/）と生成物は替えない
PYTHONIOENCODING=utf-8 python tools/rename/cr792_rename.py --apply \
  --map docs/review/cr-930-rename-map.tsv --related docs/review/cr-930-related.tsv
# 3. 図は道具の替えを戻す（図は draw.io が刷る）。Integrator に手元の PC で npm run machines を頼む
git checkout -- 'docs/spec/_assets/fig-sm-*.svg'
# 4. 5.3 節を手で替え、生成物を刷る（クラウドでは gen:components・gen:relations と図の段が止まるので、その後の段を 1 つずつ打つ）
npm run gen
# 5. 確かめ
npx tsc --noEmit && npx tsc -p tsconfig.entity.json --noEmit
npm run gen:check
npx vitest run
bash .claude/skills/spec-graph-check/check.sh
```

⚠️ 写しの木での実測: 道具は `fig-sm-*.svg` の 6 枚（`createdTaskNaming`・`fieldEdit`・`fileOperation`・`timeShiftDraft`・`unsavedEdits`・`wholeScheduleShiftDraft`）の字も替えた。  
`npm run gen:check` はこの 6 枚を「古い」と赤にする。  
図の組み直しは draw.io と Graphviz の要る手元の PC の仕事なので、Integrator に頼む。  
⚠️ `.claude/skills/spec-graph-check/function-size-baseline.txt` の関数の名も替わる（基準線の行の名。  
数は変わらない）。

### 5.3 手で替える所（道具が当てない名と文）

| 意味 | ファイル | 前 | 後 |
| --- | --- | --- | --- |
| ① | `src/adapter/agent-api-endpoint/agent-api-members.ts:128・1147-1152・1183-1184` | `ImportApplied` の中の欄 `landed: false`、引数とローカルの `landing` | `applied: false`、`applied` |
| ① | `src/adapter/agent-api-endpoint/agent-api-members.ts:1154` | 断りの英文 | 4.2 節 |
| ① | `src/framework/single-html-shell/copy-and-paste.ts:110-111` | `isLanded` | `isApplied` |
| ① | `src/framework/single-html-shell/document-intake.ts:281・288` | 引数 `isLanding`（型は `AppliedPlaces`、場所を受けて真偽を返す関数） | `isAppliedPlace` |
| ① | `src/framework/single-html-shell/document-file-flow.ts:409-470・836-844・949-957` | ローカルの `landed`（`AppliedFixBundle` の並び、差し替えの答え） | `applied` |
| ① | `src/framework/single-html-shell/document-file-flow.ts:819-843`、`document-open-flow.ts:64-70・97-104` | 引数 `landing`（反映する読みの束） | `applying` |
| ① | `src/framework/single-html-shell/document-write-gate.ts:81-82・312-313` | ローカルの `landing`（出来事を持つ） | `appliedEvent` |
| ① | `src/framework/single-html-shell/document-write-gate.ts:99・110` | 引数 `landed: () => void` | `onApplied` |
| ① | `src/framework/single-html-shell/action-carry-out.ts:399-402` | ローカルの `landing`（`creationAppliedOf` の答え） | `applied` |
| ① | `src/use-case/advance-screen-session/file-flow-values.ts:588-589` | ローカルの `landed`（反映の後の未保存の状態） | `appliedState` |
| ① | `src/use-case/edit-document/edit-document.ts:748-750` | ローカルの `landed`（文書の時間帯に直した命令） | `inDocumentZone` |
| ① | `docs/spec/_source/state-machines.json` の説明の文 10 か所 | 「インポートが着地した」「書き込みが着地し」「着地を拒まれた」「着地しなかったインポート」「やり直しの着地」「コピーが着地した」「同じ着地で」 | 「`GRS` がインポートを文書に反映した」「書き込みが文書に反映され」「反映を拒まれた」「`GRS` が文書に反映しなかったインポート」「やり直しの反映」「コピーが文書に反映された」「同じ反映で」 |
| ① | `docs/development-rules/02-changing-the-spec.md` の表記の表の「反映 ／ 着地」の行 | 検査 32 の欄「止めない」と ⚠️ の注 | 「止める」。<br>⚠️ の注を消す（`state-machines.json` と `tbl-state-machines.md` の「着地」が 0 件になった後） |
| ① | `tests/contract/cr-920-c3-a-leader-line-to-nothing-is-removed.contract.test.ts:190` ほか、試験の題と注の "landed"・"lands"（① の意味） | "the import landed" | "GRS applied the import" |
| ③ | `src/adapter/input-command-translator/input-command-translator.ts:275`（動作 `followTaskGroupGrab` の欄）と読む所 `task-group-grab.ts:331`・`src/framework/single-html-shell/task-group-grab-scroll.ts:105`・`frame-run.ts:270`・`src/adapter/screen-renderer/task-group-panel.ts:201-204`・`screen-renderer.ts:752`（`DropCue` の `taskGroupGrabbedAt` の欄） | 欄 `landing`（型は `TaskGroupGrabPlacement`） | `placement`（動作と画面の値をまたぐので 6 ファイルを 1 回で替える。<br>`screen-renderer.ts:708` の `JumpRipple` の `landing` は ② で残す） |
| ③ | `src/adapter/input-command-translator/task-group-grab.ts:124・190・227・256・337・364` | 引数とローカルの `landing` | `placement` |
| ③ | `src/adapter/input-command-translator/task-group-grab.ts:270・278` | ローカルの関数 `landed`（`TaskGroupMove` を作る） | `placedMoveOf` |
| ③ | `src/adapter/input-command-translator/item-grab.ts:463-465・682-683`、`annotation-grab.ts:115-116` | ローカルの `landed`（移す先のタスクグループ） | `targetTaskGroup` |
| ③ | `src/use-case/edit-document/task-group-order.ts:155-162` | ローカルの `landing`（兄弟の並びの置き場） | `targetIndex` |
| ③ | `src/use-case/edit-document/task-group-order.ts:213-216`、`task-paste.ts:78-82` | 引数とローカルの `landing`（置く先・貼る先のタスクグループ） | `targetTaskGroup` |
| ③ | `src/use-case/edit-document/edit-task-group.ts:257-258` | ローカルの `landed`（置く先の名に直した写し） | `placedCopy` |
| ③ | `src/adapter/input-command-translator/task-group-grab.ts` の `taskGroupGrabPlaceOf` と `taskGroupGrabPlacementAt` | 名は衝突しないが似ている | 替えない。<br>`taskGroupGrabPlacementAt` の `Why:` に「`taskGroupGrabPlaceOf` の親と順に、深さと線の位置を足して返す」と 1 行書く |
| ③ | `tests/contract/cr-772-hf-15-one-drag-sets-the-gap-and-the-depth.contract.test.ts`・`cr-772-hf-15-the-drop-is-drawn-while-carrying`・`cr-774-hf-15-a-gap-past-the-depth-cap-is-chosen-and-drawn-dashed`・`cr-789-hf-15-a-pointer-move-changes-only-the-cues`・`cr-789-hf-15-the-drop-is-a-ringed-line`（`.contract.test.ts`） | 動作と画面の値の欄 `landing`（`action.landing`・`taskGroupGrabbedAt: { taskGroupId, landing }`）とローカルの `landing` | `placement`（src の欄と同じ回に替えないと 5 本が赤になる。<br>写しの木で確かめた） |
| ③ | `tests/unit/at-55-task-groups-without-a-sibling-index-stand-last.test.ts:109`、`tests/contract/cr-753-…:472` | `landingOf`（試験の中の関数。<br>src の `landingOf` は ② で残す）、型 `Landing` | `placementOf`、`Placement` |
| ③ | `tests/system/duplicate-paste-and-dual-cursor.test.ts:840-902` | `landedOn`・`landedElsewhere`・`landingRow` | `placedOn`・`placedElsewhere`・`placementRow` |
| ④ | `src/entity/layout-engine/schedule-layout/task-group-scroll.ts:36-39` | `landedAt`（`dependency-route.ts` の `landedAt` は ② で残す） | `reachedAt` |
| ④ | `src/entity/layout-engine/schedule-layout/fit-zoom.ts:177-189・230-236` | 引数とローカルの `landed`（探して行き着いた合わせ） | `reached` |
| ④ | `src/adapter/input-command-translator/display-scale-steps.ts:104-109`、`zoom-and-fit.ts:635-638` | ローカルの `landed`（つかんだタスクグループが行き着く縦の位置） | `reachedY` |
| ④ | `src/entity/document-model/schedule/working-calendar.ts:280-281` | ローカルの `landed`（歩いて行き着いた通し番号） | `reached` |
| ほか | `src/entity/document-model/schedule/schedule-invariants.ts:531-541` | `landedOn`・`landings`（外部キーが指す列と値） | `targetColumnsByChild`・`targetValuesByColumn` |
| ほか | `tests/unit/uf-71-confirmation.test.ts:741・1642`、`tests/unit/fr-023-import-report-ok-closes-the-surface.test.ts:227` | `hostLanding`・`landedOn`・`landingOn`（点の下の要素） | `hostElementAtPoint`・`elementAtPoint`・`elementAtPoint` |
| 試験のファイル名（推奨） | `tests/system/cr-924-a-merge-lands-and-tells-the-kept-profile.test.ts`・`tests/system/w3-t1-a-landed-merge-tells-its-rows.test.ts`・`tests/unit/cr-899-imps-2080-held-wheel-notches-land-in-one-write.test.ts`・`tests/contract/cr-753-a-ctrl-drag-copy-lands-where-the-body-move-lands.test.ts` | land の語 | `…-a-merge-is-applied-and-tells-…`・`w3-t1-an-applied-merge-tells-its-rows`・`…-notches-apply-in-one-write`・`cr-753-a-ctrl-drag-copy-is-placed-where-the-body-move-places-the-task`。<br>道の改名は `.claude/skills/spec-graph-check/path-renames.txt` に行を足し（`JDG-2945`）、`npm run gen:tests` で試験の目録を刷る |

数え方（5.3 節の src の行を当てた後。  
コードの行だけを見て、② の名と 4.2 節の英文のほかが出ないこと。  
`tests` も同じ命令の `src` を `tests` に替えて数え、① ③ ④ の名を上の行と同じ語で替える）:

```bash
git grep -n -w -E 'landing|landed|landings|land|lands|Landing|landedAt|isLanded|isLanding|landedOn' -- src \
  | grep -v -E ':[0-9]+:\s*(//|\*|/\*)'
```

⭐ ② の名（`landedTarget`・`landedLink`・`LandedLink`・`landingMarkDisplayStateMachine`・`jumpLandingOf`・`searchJumpLanded`・`JUMP_LANDED`・`data-landing` ほか）は替えない。  
src の `landingOf`（`search-jump.ts`）・`isLanded`（`item-hit-area.ts`・`dependency-route.ts`）・`landedAt`（`dependency-route.ts`）・`JumpRipple` の `landing`（`screen-renderer.ts:708`）・`fixLandingFrom`・`oweLanding`・`landingAgentHolder`・`landings`（`search-hit-jump.ts`）も ② である。

### 5.4 名替えの PR の確かめ

- 振る舞いを変えないので、新しい試験は要らない。  
今の試験（状態の試験 `tests/contract/state-machine-*.contract.test.ts`、`cr-767-*`、5.1・5.3 節の名を持つ試験）が全部緑であること。
- 名替えの後に、前の名を 5.2 節の 1 と同じ形で数え直す。  
当たってよいのは履歴（変更要求・台帳・`studies/`・レビューの記録）と `docs/review/cr-930-*.tsv` だけ（規則 02 の 2.6 の 5）。
- `git grep -n '着地' -- docs/spec docs/guides src/adapter/screen-renderer/display-words.json` が 0 件で、検査 32 が「止める」の行で緑であること。

## 6. 数（実測）

- 予測: 表 +0、行 +0、UID +0、図 +0。  
書き換える表の行と原稿の項は 1 節のとおり。
- 「着地」の行（命令: `git grep -n '着地' -- docs/spec docs/guides src/adapter/screen-renderer/display-words.json | wc -l`）: 前 47 → 後 19。  
残る 19 は `state-machines.json` の 10 と `tbl-state-machines.md` の 9（3 節。  
5.3 節で 0 にする）。
- 画面の語の「取り込み」（命令: `grep -c '"ja": ".*取り込' docs/spec/_source/display-words.json`）: 前 7 → 後 0。
- 外に出る文の land（命令: `grep -c -i -E "landed|lands on|did not land" src/adapter/mcp-tool-translator/mcp-tool-descriptions.json docs/spec/_source/display-words.json`）: 前 1・1 → 後 0・0。  
AI に届く断りの英文 1 つ（`agent-api-members.ts:1154`）は 4.2 節。
- impact.py（前 → 後。  
要求の件数 / 参照の箇所）:

| 行 | 前 | 後 |
| --- | --- | --- |
| `AM-8` | 4 / 11 | 4 / 11 |
| `AM-26` | 0 / 3 | 0 / 3 |
| `AM-29` | 0 / 3 | 0 / 3 |
| `AV-4` | 4 / 10 | 4 / 10 |
| `AV-15` | 3 / 7 | 3 / 7 |
| `U-62` | 6 / 33 | 6 / 33 |
| `MG-14` | 1 / 7 | 1 / 7 |
| `RS-25` | 4 / 7 | 4 / 7 |
| `MK-13` | 11 / 36 | 11 / 36 |
| `CS-4` | 0 / 14 | 0 / 14 |

- 検査 5〜10 の数: `tables=413  figures=33  rows=3873  uids=239` —— 前後で同じ（予測どおり）。
- 誘導部分グラフの閉路は前後で同じ 2 つ（2 節）。

## 7. ほかの PR との関わり

- ⛔ **本 PR は、4.1 節のコードの PR と同じ束で取り込む。  
片方だけでは出さない。**  
本 PR は刊行する命令のスキーマ（`grs-commands.schema.json`）の `releasedPlace` の説明を「換算する」に直すが、今のコードは換算しない（`edit-document.ts:679-687` の `COMMAND_DATE_TIMES` に `beginTaskActual` が無い）。  
本 PR だけが入ると、説明と動きが食い違ったスキーマが外に出る。  
`grsApp`・`grsRelay` の版の bump と配布（8 節）も、4.1 節が同じ束で入るまで待つ。

- PR 243（積みの枝）: 本 CR はその頭 `5715b5dc` から切った。  
PR 235（`CR-927`）が足した「着地」の文（`OP-20`・`AV-4`・`cause`・`importDocument`）は本 CR が直した。  
PR 235 が足したコードの名（`landImportedDocument`・`landReplacedDocument`・`landMergedDocument`・`LandingReading`・`landingReadingOf`）は 5.1 節に入れた。
- PR 247（`CR-929`）・246・245: 同じ行に触れない（PR 247 は `spec-ch4-12.md` の固定期間の絵に触れるので、`IMPS-809` の行が重なるなら、後に入る側が「行き着く」を保つ）。
- CR-928 の波（PR 239〜242・244）: 状態の原稿とコードを書き換えている。  
本 CR は原稿に触れない。  
5 節の名替えは波の後。
- BGQA117: 表 T-400 の `importNotApplied` の説明の中身と、AI に届く断りの英文の中身を問う。  
本 CR が当てた語（反映）を前提にした文で問い直す。

## 8. 台帳の候補（Integrator が書く）

- `rulings.md`: BGQA119 の問 1〜4、BGQA116 の問 1・2・4・6 の行（`JDG-` の番号を振る）。  
状態の欄: 「仕様に当てた —— `CR-930`（PR の番号）。内側の名は `CR-930` の 5 節（名替えの PR）、`releasedPlace` の換算と断りの英文は 4 節」。
- `JDG-4519` の注: 「`CR-930` で、画面の語の『取り込み』7 文を『インポート』にした（BGQA119 のお知らせの 3 文と、PR 219・225 が足した 4 文）」。
- `perf-pending.md`（検査 66）: 本 CR は画面の語（`display-words.json`）に触れる。  
足す行: `CR-930`（画面の語の『取り込み』7 文・`RS-25` の次の一手・`MK-13` の en）| 本 PR の commit | `src/adapter/screen-renderer/display-words.json`。
- 版（検査 85）: `mcp-tool-descriptions.json` と `grs-commands.schema.json` の説明が変わったので、`grsApp`・`grsRelay` の版の bump を取り込みのときに打つ。  
⛔ bump と配布は、4.1 節のコードの PR を本 PR と同じ束で取り込むときに打つ（7 節）。

## 9. 確かめ（本 CR の Designer が走らせた）

2026-12-27、`5715b5dc` の上の作業木で走らせた。  
要約の行は PR の本文に貼る。

```
spec-graph-check（bash .claude/skills/spec-graph-check/check.sh）:
  直す前  FAILURES ABOVE -- red: 25 37 55 58 66 85
  直した後 FAILURES ABOVE -- red: 25 37 55 58 66 85
    25・55・58・66 = 直す前と同じ中身（PR 243 の報告の 3 節。58 は msedge がクラウドに無い）
    37 = 直す前の IV-14 に加えて、T-023 の MK-13 の指紋が動いた（346bedf31f5b8bb4 -> a5422d13166261bc）。
         en の 1 文を BGQA119 の問 1 の ⑥ の文に替えたためで、行と語を読み合わせた。基準線は Integrator が --write-baseline で書く
    85 = mcp-tool-descriptions.json と grs-commands.schema.json の説明が変わったので、grsApp・grsRelay の版の bump を求める（Integrator）
  検査 5〜10: tables=413  figures=33  rows=3873  uids=239（前後で同じ）
  検査 32: 41 rows of the notation table gate ...（「着地」の行は止めない行なので数に入らない）
  検査 108: no new pronouns in the outward texts (157 in 13 files at or under the baseline)
npm run gen:check: exit 0（gen:components・gen:relations の図の段は drawio-uml がクラウドに無く NOT CHECKED）
npm run typecheck: exit 0
npx vitest run（全体、直した後）:
  1 回目  Test Files  2 failed | 913 passed (915) / Tests  6 failed | 72116 passed | 52 expected fail | 24 skipped | 10 todo (72208)
          赤は仕様の写し 2 本（cr-753 の写し 1 か所、t-233 の語の指紋 5 行）。写しと指紋を直した（4.3 節、t-233 は語と場面を読み合わせて指紋を書いた）
  直した 2 本  Test Files  2 passed (2) / Tests  142 passed (142)
check-comment-rules.py: 直した試験 9 本とも excess 0・nonasc 0
check-cr-discipline.py: OK  all 632 change request(s) from CR-175 on answer rules ①, ② and ⑧
名替えの試し（5.0 節。写しの木 /tmp の上、commit しない）:
  cr792_rename.py --survey: Undecided: 0 / --apply: Total: 398 occurrences in 65 files
  npx tsc --noEmit && npx tsc -p tsconfig.entity.json --noEmit: exit 0
  npx vitest run（名を持つ試験と状態の試験）: Test Files  40 passed (40) / Tests  48308 passed | 20 expected fail | 1 todo (48329)
  npm run gen:check: 図 fig-sm-*.svg の 6 枚だけ赤（5.2 節の ⚠️）
名替えの試し 2 回目（Reviewer の中 2 を受けて。2026-12-27、9988e57f の写しの木、commit しない）:
  道具（--survey Undecided: 0 / --apply 398 occurrences in 65 files）の後に 5.3 節の src の行を当てた: 25 ファイル 153 か所
  npx tsc --noEmit && npx tsc -p tsconfig.entity.json --noEmit: exit 0
  5.3 節の数え方の命令: src のコードの行に残る land の名は ② と 4.2 節の英文 1 つだけ
  npx vitest run（全体）: Test Files  9 failed | 906 passed (915) / Tests  17 failed | 72041 passed
    赤 9 本の内訳: 生成物を刷る前の 4 本（cr-766 の 2 本・cr-767・rvf-42）と、試験の欄 landing の 5 本（cr-772・cr-774・cr-789）
    5.2 節の 4 の生成を打った後の 4 本: Test Files  4 passed (4) / Tests  541 passed (541)
    試験の欄を placement に替えた後の 5 本: Test Files  5 passed (5) / Tests  173 passed (173)
  ⚠️ 写しの木で図を戻すと npm run machines が図の古さで止まり、npm run gen の続きの段が走らない。gen:verification から先を 1 つずつ打つ
低の直し（Reviewer の低 1〜6）の後: npm run gen:check exit 0 / npm run typecheck exit 0
```
