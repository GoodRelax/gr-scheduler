# CR-938 —— 画面の側の 4 つの名を画面の名にそろえる対応表（`notice` → `notification`、`searchPanel` → `searchWindow`、`helpModal` → `helpWindow`、`fade` → `slope`。BGQA123 の問 2〜5）

> 状態: ⭐ **対応表と道具を書き、同じ PR で名替えを当てた**（BOSS-Coordinator の指示、2026-12-28。10 節）。  
> 当て方は 1 本の PR の commit（notice → window → slope と `importSequence`）。操作の記録の語も新しい語にそろえた（③ の 3、10.1 節）。仕様・用語集・表の名も、各 commit の中で道具が替えた（5.0 節）。  
> 統合役に残る仕事: 図 9 枚の描き直し・表と辞書の照合の読み直し（H4）、開発の記録 2 本（H6）、rulings.md の 2 つの着地先（H7）。  
> —— 2026-12-28、Projects の Designer のスレッド「画面の側の 4 つの名の直し方を決める」。  
> 枝: `claude/project-thread-sy2g7k`。  
> 面の名のコードの PR 284 の頭 `674e7509` から切った（`integ/batch-7`・PR 278 の `b2fefa1e`・PR 280（`CR-937`）・PR 282 を含む）。  
> その後、BOSS-Coordinator の指示で PR 283 の頭 `8293ec40`（`CR-936`・`CR-939`）を取り込んだ。PR 283 は PR 284 を含まないので、両方を残すマージにした（merge `186c2031`）。  
> 当てる答え（BGQA123、`docs/development-records/owner-qa/goodrelax-qa-b123-inner-words.md`）: 問 2 = a、問 3 = a、問 4 = c、問 5 = a。  
> オーナーの言葉: 「名前は重要。 直すぞ。」（問 4）。  
> 裁定の ID: rulings.md は `JDG-4909`〜`JDG-4912` を本 CR のために空けている（commit `15913705`）。本 CR は問の順に、問 2 = `JDG-4909`、問 3 = `JDG-4910`、問 4 = `JDG-4911`、問 5 = `JDG-4912` と読んだ。Integrator が書くときに確かめる（8 節）。  
> 足した仕事: BOSS-Coordinator の頼みで、内側の名 `importSequence` を GRS JSON の名 `mspdiImportCount` にそろえる行を、最後の組（slope）に足した（1.4 節）。  
> 新しい ID: `CR-938` だけ。  
> `CR-938` は、2026-12-27 に、`develop` の木・PR 280 の木・リモートの `claude/*` の枝・開いているすべての PR の題で 0 件だった。  
> 外に出る名と文（画面の言葉、GRS JSON のキーと値とスキーマ、Agent API と MCP の名と説明、書き出すファイル名、ブラウザーに保存する値）は、問 5 の英語の文 1 つのほかは 1 字も変えない（6 節）。  
> 残る問い: 0。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-007` —— 1 つの物を 1 つの名で呼ぶ。  
画面は「通知」（Notification）・「検索ウィンドウ」（Search Window）・「ヘルプウィンドウ」（Help Window）・「スロープ」（Slope）と呼び、コードと仕様の中は同じ物を `notice`・`searchPanel`・`helpModal`・`fade` と呼んでいた。  
本 CR の名替えの後、コードと仕様と用語集の内側の名は、画面の名と同じ語を使う。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の NDD（NEIM、OKPN、OMPV、改名）と付録 A.2（名前の一括置き換え・改名の手順）。出たこと:

- **1 つの語が 3 つの物を指していた（OMPV）。** `notice` の語は、① 画面の通知、② Agent API が AI に渡す変更の知らせ（`ChangeNotice`、`watchChanges` の `notices`）、③ 普通の英語（動詞の notice、MSPDI の読み手の注 `MspdiNotice`、版権の `NOTICE`）の 3 つを指していた。  
本表は ① だけを `notification` に替え、② と ③ を残す（1.1 節）。② は一度出した外の名なので、変えられない（問 4 の前提）。
- **遅れの直しのウィンドウの下の行も `notice` と呼ばれていた。** 遅れの直しのウィンドウの下の 1 行（用語集の `DelayFixTelling`、欄 `telling`）は通知ではない。コードは `fixedNotice`・`refusedNotice`・`DELAY_FIX_NOTICE_ROLE`・DOM の仮の印 `'Delay Fix Notice'` と呼んでいた。  
`notification` に替えると、通知でない物を通知と呼ぶことになる。本表は、用語集の名に合わせて `telling` に替える（`fixedTelling`・`refusedTelling`・`DELAY_FIX_TELLING_ROLE`・`'Delay Fix Telling'`）。
- **付録 A.2 の「危ない組」**: 1 つの古い名を 2 つの新しい名へ送る組は、範囲（`scope`）が重ならないことを道具の `--check` が確かめる（問題 3）。`notice` → `notification`（通知）と `notice` → `telling`（遅れの直しの行）は、範囲が重ならない。
- **付録 A.2 の GRS の 1 行（古い名の使い回し、`JDG-4817`）**: 機械の名 `dismissNotice`（通知が立っているときの Enter）を `dismissNotification` に替えると、用語集の作法 `notificationDismissed` の前の名（`renames[].from`、BGQA9）を別の物に使い回すことになる。本表は `dismissStandingNotification` にした。
- **付録 A.2 の改名の手順 3（用語集の改名の履歴）**: 道具は、名替えで変わった用語集のラベルごとに `renames[]` へ記録を足す（16 件。`version: CR-938`、根拠は問ごとの裁定の ID）。
- **付録 A.2 の「残り」**: 名替えの後に残る古い名は、5.1 節の表の「残す」の理由のどれかに当たる（`--left` の数は 4 節）。
- **表 T-006a の `W-4`（DOM の印）**: `data-role` と CSS の名は、ケバブの内側の印である。UI パーツの確定名を運ぶ `data-role` だけが表 T-103 の名を書く。表 T-103・T-109 に行の無い物は仮の印を使う（`OPQ-8`）。  
`data-notice`・`data-notice-box`・`'Delay Fix Notice'` は表 T-103 の名ではなく、外に出ない。本表は内側の名として替える（6 節）。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. **遅れの直しの行の `notice` は `telling` にする**（② の 2 つ目）。通知でない物を通知と呼ばないため。
2. **Enter の機械の名は `dismissStandingNotification` にする**（② の 4 つ目）。
3. **操作の記録（Interaction Log、FR-102）の語も新しい語にそろえる**（BOSS-Coordinator の決め、2026-12-28。10.1 節）。`notices=` → `notifications=`、`noticeReasons=` → `notificationReasons=`、`spent=noticeDismiss` → `spent=notificationDismiss`、`esc=` と `act=` の値も内側の名のまま（`esc=notification`・`esc=searchWindow`・`esc=helpWindow`・`act=dismissStandingNotification`）。台帳が過去に引いた記録の文は替えない。
4. **MSPDI の読み手の注（`MspdiNotice`・`run.notices`・`unlistedNoticeCount`）は `notice` のまま残す。** インポートの結果ダイアログに並ぶファイルの注で、画面の通知ではない。名を問う行を台帳の候補にする（8 節）。
5. **画面の状態の領域 `notices` は `notifications` にする。** 領域は通知のほか、AI への変更の知らせの届け方（`currentChangeDeliveryState`）も持つ。領域の名と中身のずれを台帳の候補にする（8 節）。
6. **`K-86` は消さずに名を替える**（1.4 節）。
7. **alpha の GRS JSON のキー（`searchPanel`・`fadeInDays`・`fadeOutDays`・`importSequence`・`lastSeenImportSequence`）は替えない。** 変換器（`tools/grs-json-converter/`）・その試験・alpha の見本・見本の日程の生成器（`tools/generate_startup_template.py` は alpha の形を作ってから変換器で β にする）は、名替えの外に置く。
8. **開発の命令の名（`npm run gen:notices`・`noticereasons`）は替える**（`gen:notifications`・`notificationreasons`）。人が打つ命令だが、開発の命令で、利用者に出ない。

---

## 1. 対応（本 CR が決めたもの）

### 1.1 `notice`（問 4 の c）

| 意味 | 扱い | 例 |
|:---|:---|:---|
| 画面の通知 | `notification` に替える | `noticeDisplayStateMachine` → `notificationDisplayStateMachine`、`NoticeReason` → `NotificationReason`、`raiseNotice` → `raiseNotification`、`notice-reasons.json` → `notification-reasons.json`、`data-notice` → `data-notification` |
| 遅れの直しの行（`DelayFixTelling`） | `telling` に替える | `fixedNotice` → `fixedTelling`、`DELAY_FIX_NOTICE_ROLE` → `DELAY_FIX_TELLING_ROLE`、`'Delay Fix Notice'` → `'Delay Fix Telling'` |
| Agent API の変更の知らせ | 残す（外に出た名） | `ChangeNotice`、`notice`（AV-10）、`noticeDeliveryInProgress`、`watchChanges` の `notices`、`isDeliveringNotices` |
| GRS Relay とページの間の知らせ | 残す（版の違うページと Relay が話を合わせる名） | `changeNoticed`、`CHANGE_NOTICED`、`floodNotices`、`noNotice` |
| MSPDI の読み手の注 | 残す（③ の 4） | `MspdiNotice`、`unlistedNoticeCount`、`RECURRING_NOTICE` |
| 版権の告知・普通の英語 | 残す | `NOTICE`（ライセンスのファイル）、`copyrightNotice`、動詞の notice / noticed |
| 変更要求の題・履歴 | 残す（履歴は直さない） | `CR-440-notices-move-into-the-state-machine` ほか |

裸の語（`notice`・`notices`・`Notice`・`NOTICE` ほか 7 つ）は、範囲（`scope`）と行の型（`keep`）で、Agent API・Relay・MSPDI・版権のファイルと、「change notice」「watchers」「copyright notice」・動詞の行を残す（表の `note`）。

### 1.2 `searchPanel` と `helpModal`（問 2 の a）

`searchPanel` → `searchWindow`、`helpModal` → `helpWindow` と、その合成の名（`SEARCH_PANEL_ROLE` → `SEARCH_WINDOW_ROLE`、`SearchPanelSession` → `SearchWindowSession`、`searchPanelDisplayStateMachine` → `searchWindowDisplayStateMachine`、閉じられるウィンドウの名 `WindowName` の値 `'searchPanel'`・`'helpModal'` ほか）。  
`searchWindow` は GRS JSON のキー `tableWindows.searchWindow` と同じ物を指す（`--check` の WARN は同じ物の名）。

### 1.3 `fade`（問 3 の a）

`fade` → `slope`、`fadeIn` / `fadeOut` → `startSlope` / `finishSlope`、`fadeHandle` → `slopeHandle`（`fadeHandleHalfPx` → `slopeHandleHalfPx` ほか、確かめ済みの用語集のキー 3 つを含む）。  
残すもの: パレットや絵の「fade」（色が薄れる・透ける、`entrance`・`gradient` の行）、AI 向けの写真から GRS JSON を起こす頼みの文（`image-to-grs-json-prompt.*.md`、外に出る文）、表 T-012a の行 ID の頭 `FD` の読み（`row-id-prefixes.json` の "Fade"）、不変条件 `IV-11`・`IV-12` の文（Agent API の `documentFaults` の `message` として AI に出る）、画面の言葉の `'Fade In/Out Days'` を見る文体の検査。

### 1.4 `importSequence` → `mspdiImportCount`（BOSS-Coordinator の頼み。slope の組に入れる）

- 内側の名 `importSequence`（`import-document.ts` の `ImportReport` の欄、`importSequenceOf`、`merged-objects.ts` の文脈の欄）は、GRS JSON の `mspdiImportCount` と同じ数を指す。`importSequence` → `mspdiImportCount`、`importSequenceOf` → `mspdiImportCountOf` にする。
- **`K-86` は消さずに名を替える。** 表 T-104 の `K-86`（`importSequence`、インポートの連番）は、今どのコードも読まない（`display-words.json` の K-86 の語は、表 T-104 の名をキーにして引くが、`importSequence` で引く所が無い）。  
ただし、用語集の `mspdiImportCount` の語が `xSpecTableRowId: K-86` で K-86 を指している。K-86 を消すと、用語集の語が指す行を失う。本表は K-86 の名を `mspdiImportCount` に替え、用語集の語と表の行を同じ名にする。  
日本語の欄「インポートの連番」は、5.3 節の H5 で「MSPDI のインポート回数」に直す。
- 残すもの: alpha のキー `importSequence`・`lastSeenImportSequence`（変換器と alpha の見本）、用語集の改名の記録の `importSequenceAhead`、試験のファイル名 `t-032-import-sequence…`（履歴の題）。

### 1.5 問 5 の英語の文（`RS-108`、`DFC-4073`）

| | 文 |
|:---|:---|
| 前 | Exported the MSPDI file without the characters and items that XML does not allow ({count} places removed). |
| 後 | Exported the MSPDI file without the characters and items that XML does not allow (places removed: {count}). |

原稿は `docs/spec/_source/display-words.json` の `RS-108` の `text.en` 1 か所。日本語の文は替えない。  
`tests/contract/t-233-reason-words-tell-the-row.contract.test.ts` が `RS-108` の文の指紋（`2da29cede715bb3c`）を持つので、文はコードの PR（notice の組）で替え、指紋を記録し直す（5.3 節の H3）。

---

## 2. 影響

| 物 | notice | window | slope（`importSequence` を含む） | 測り方 |
|:---|---:|---:|---:|:---|
| 古い名（前） | 4,533 か所・251 名 | 1,296 か所・86 名 | 1,263 か所・119 名 | `cr938_rename.py --left --group G`（本枝の木） |
| 道具が替える | 3,853 か所・522 ファイル | 1,271 か所・137 ファイル | 1,142 か所・91 ファイル | `--apply --group G` の `Total:` の行（写しの木） |
| 移すファイル | 17 本 | 4 本 | 5 本 | `docs/review/cr-938-file-moves.tsv` |
| 用語集の改名の記録 | 6 件 | 6 件 | 4 件 | `--apply` の `Glossary renames recorded:` の行 |
| 残る古い名（後） | 686 か所・48 名 | 31 か所・13 名 | 125 か所・23 名 | `--left --group G`（写しの木、3 組の後） |

- 組ごとに初めて替わるファイル（前の組で替わっていない物）: notice 529（`docs/spec` 26、`docs/development-rules` 6、`src` 58、`tests` 409、`tools` 11、`.claude/skills` 16）、window 74、slope 63（写しの木で組を 1 つずつ足して `git status` を比べた）。
- 外に出る物は、問 5 の文のほか変わらない（6 節）。
- 生成物（`npm run gen` が刷る物）は、原稿の名替えに続いて刷り直る。クラウドでは図の段（`machines` の図・`gen:components`・`gen:relations`）が止まる（5.3 節の H4）。

---

## 3. 変えない範囲

- Agent API・MCP・GRS Relay の名と説明（`agent-api-members.json`、`mcp-tool-descriptions.json`、`design-mcp-relay.md` の知らせの語）。
- GRS JSON の文書（最上位に `scheduleData` か `schedule` を持つ `.json`。見本・起動の型・試験の見本 11 本）。人の日程の文（"Agree the sunset notice scope"）を持つので、道具は中を読まない。
- 画面の言葉（`display-words.json` の `en`・`ja`・`text`・`manner` の値）。キーだけが替わる（6 節）。
- 履歴（`change-request/`、`docs/development-records/`、`studies/`）。ただし 5.3 節の H6・H7 と 8 節の台帳の候補を除く。
- alpha の GRS JSON と変換器（③ の 7）。

---

## 4. 写しの木で当てて確かめたこと（2026-12-28、土台 `674e7509`）

| 確かめ | 結果 |
|:---|:---|
| `--survey` | `Rows: 462. Undecided: 0` |
| `--check`（3 組とも） | `Rows: 402. Problems: 0` |
| 3 組を順に当てる（notice → window → slope） | 上の 2 節の数 |
| `npm run gen` の段を 1 つずつ | 赤は `machines`（図 9 枚が古い。描き直しが要る）・`gen:components`・`gen:relations`（クラウドに drawio-uml が無い）。土台では `gen:components`・`gen:relations` だけが赤 |
| `npx tsc --noEmit`、`npx tsc --noEmit -p tsconfig.entity.json` | どちらも 0 件 |
| 全体の試験（`npx vitest run`） | `Test Files  927 passed (927)`、`Tests  72303 passed \| 52 expected fail \| 24 skipped \| 10 todo (72389)` |
| その後に表を直した所（見本の生成器を外す・Enter の名・表 T-233 の写しの移し）の試験 | 起動の型と見本を読む試験 214 本 `5888 passed`、Enter の名を読む試験 7 本 `370 passed` |
| `check.sh` | 土台の赤 `11 37 58 66 85` に、`24`・`27`・`43` が足された。3 つとも 5.3 節の H4・H6・H7 で消える（`37` と `66` には表 T-104 の `K-86`・`K-94`・`K-95` の照合が足される。H4） |
| `apply_glossary_renames.py --check --version CR-938` | 新しい残りは 0（`9 delimited former name(s) left` は土台の 11 件の保留と同じ） |
| 外に出る値の比べ（26 ファイルの文字列の葉） | 変わったのは 6 節の 3 ファイルだけ |

---

## 5. 名替え（Implementer の PR 3 本。Opus 5.5 high。命名に触るので確かめも Opus 5.5 high）

### 5.0 いつ・誰が・量・仕様をどの PR で替えるか

- 順: **面の名のコードの PR（PR 284）→ notice → window → slope。** 各 PR は、前の PR が `develop` に入った頭から切る。  
notice を先にするのは、遅れの直しの行の範囲が `search-panel-drawing.ts` を名指すからで、window の組がそのファイルを移す前に当てる必要がある。
- **仕様・用語集・表の名替えは、本 CR の PR に入れず、各組のコードの PR の中で道具が当てる。**  
理由: 型・通知の理由・画面の言葉・ステートマシンのコードは、仕様の原稿（`state-machines.json`・`notification-reasons.json`・`display-words.json`・`glossary.json`）から刷る生成物である。仕様の原稿だけを先に替えると、`npm run gen:check` と型の検査が、コードの PR が入るまで `develop` で赤になる。同じ PR で原稿・生成物・コード・試験を替えれば、`develop` は一度も赤にならない。  
本 CR の PR は、本書と対応表 2 本と道具だけを足す。
- 量と見積もり:

| PR | 中身 | 量 | 見積もり |
|:---|:---|:---|:---|
| 1 notice | 1.1 節と 1.5 節（問 5 の文）、H2・H3・H6・H7 | 3,853 か所・522 ファイル、移し 17 本 | 道具と生成 30 分、手の段と読み直し 1.5 時間、全体の試験と Verifier 1 時間 |
| 2 window | 1.2 節、H6 | 1,271 か所・137 ファイル、移し 4 本 | 道具と生成 15 分、読み直し 30 分、全体の試験と Verifier 1 時間 |
| 3 slope | 1.3 節と 1.4 節、H1・H5・H6 | 1,142 か所・91 ファイル、移し 5 本 | 道具と生成 15 分、手の段と読み直し 40 分、全体の試験と Verifier 1 時間 |

- 各 PR の後、Integrator が手元で図を描き直す（H4）。図はクラウドで描けないので、PR は図の古い分（`check.sh` の 27）を持ったまま出る。Integrator が取り込むときに、描き直しと GT-2 を一度に行う。

### 5.1 対応表の要約（正は `docs/review/cr-938-rename-map.tsv`）

列: `group`・`decision`（rename / keep）・`old`・`new`・`scope`・`keep`・`sense`・`note`。462 行（rename 402、keep 60）。

| 組 | rename | keep | 意味（`sense`）ごとの行 |
|:---|---:|---:|:---|
| notice | 217 | 40 | screen 202、mixed（裸の語）7、telling 8 ／ agent 22、mspdi 4、legal 4、english 4、history 6 |
| window | 77 | 9 | screen 77 ／ history 9 |
| slope | 108 | 11 | slope 95、mixed 11、importCount 2 ／ history 11 |

### 5.2 道具の使い方

```bash
# 0. 前の組の PR が develop に入った頭から枝を切る
# 1. 確かめ（Undecided: 0、Problems: 0 であること）
PYTHONIOENCODING=utf-8 python tools/rename/cr938_rename.py --survey | tail -1
PYTHONIOENCODING=utf-8 python tools/rename/cr938_rename.py --check --group notice | tail -1
# 2. 当てる（生きている手書きのファイルだけ。履歴・生成物・GRS JSON の文書は替えない）
#    用語集の renames[] の記録と、ファイルの移し（git mv）も、この 1 行が行う
PYTHONIOENCODING=utf-8 python tools/rename/cr938_rename.py --apply --group notice
# 3. 5.3 節の手の段を当て、生成物を刷る（クラウドでは machines の図・gen:components・gen:relations が止まるので、段を 1 つずつ打つ）
npm run gen
# 4. 確かめ（5.4 節）
```

window・slope の PR では、`--group` を `window`・`slope` に替える。

### 5.3 手で替える所

| # | PR | 何 | 所 | 前 → 後 |
|:---|:---|:---|:---|:---|
| H1 | slope | 不変条件 `IV-12` のローカル名 | `src/entity/schedule-invariants/schedule-invariants.ts` | ローカル `fade` → `slopeDays`。文 "… fades …" は AI に出る `message` なので残す（道具はこのファイルの `fade` の行を範囲の外に置いた） |
| H2 | （外した） | 操作の記録の語を戻す手の段は外した（③ の 3、10.1 節）。以下は前の案の記録 | `src/framework/single-html-shell/interaction-record.ts`（`notifications=`・`notificationReasons=` の 2 行）、`input-reception.ts`（`'spent=notificationDismiss frame=yes'`）、`action-carry-out.ts` の注（`so notifications= and …`）、記録を読む試験（`press-b6-drop-clipboard-and-keys.test.ts` の 2 か所、`dfc-732-ir-3-…` の `valueIn` 8 か所、`cr-426-…` の `valueIn` 2 か所） | 記録の語だけを `notices=`・`noticeReasons=`・`spent=noticeDismiss` に戻す。同じ行の関数の名（`standingNotificationsIn`・`recordedNotificationReasons`）は新しい名のまま |
| H3 | notice | 問 5 の文 | `docs/spec/_source/display-words.json` の `RS-108` の `text.en`、`npm run words` | 1.5 節の文。`t-233-reason-words-tell-the-row.contract.test.ts` の `'RS-108'` の指紋を、場面と文が合うと読んでから、試験が示す新しい値に替え、`// Why: CR-938 (BGQA123 Q5, DFC-4073): the count follows the noun, so one place reads right.` を添える |
| H4 | Integrator | 描き直しと照合 | 手元の PC | `npm run machines` で図 9 枚（`fig-sm-` の `notificationDisplay`・`searchWindowDisplay`・`openSurface`・`changeDelivery`・`fileOperation`・`confirmation`・`interactionRecording`・`agentApiEnabling`・`agentApiRelayLink`）、`gen:components`・`gen:relations`。表と辞書の照合の読み直し（T-104 の `K-86`・`K-94`・`K-95`、`dictionary-table-pairing` の `--write-baseline`）。道具が名を替えた検査の基準線（`.claude/skills/spec-graph-check/` の `*-baseline.txt`）の確かめ |
| H5 | slope | `K-86` の日本語 | `docs/spec/_source/glossary-tables.json` の K-86 の `japanese.ja`、`display-words.json` の K-86 の `label.ja` | 「インポートの連番」→「MSPDI のインポート回数」 |
| H6 | 各組 | 開発の記録のユニットの行（`check.sh` の 24） | `docs/development-records/history/W4-adapter.md`・`W5-framework.md` の、移したファイルの名の升 | notice: `notices.ts`・`notices-drawing.ts`・`outcome-notices-and-questions.ts`。window: `search-panel.ts`・`search-panel-drawing.ts`。slope: `mspdi-fade-frames.ts`。それぞれ新しい名にする（升のファイル名だけ。日誌の行は替えない） |
| H7 | notice（Integrator） | 裁定の着地先（`check.sh` の 43） | `docs/development-records/rulings.md` の `JDG-4903`・`JDG-4904` の着地先 | `docs/spec/_source/notice-reasons.json` → `docs/spec/_source/notification-reasons.json`（台帳なので Integrator が書く） |

⚠️ H6 と H7 は `docs/development-records/` の中にある。H7 は台帳なので Integrator が書く。H6 の 2 本は台帳ではないが、クラウドの席が書く前に BOSS-Coordinator に確かめる（CLAUDE.md の 4 節）。

⚠️ 道具は語の境で丸ごと替えるので、コメントや試験の題の中の名も替わる。範囲の外と `keep` の行は残る。

### 5.4 名替えの PR の確かめ

- `--survey` の `Undecided: 0` と `--check` の `Problems: 0`。
- `--apply` の `Total:` の行が 2 節の数と大きく違わないこと（土台が進むと少し動く）。
- 外に出る物が変わっていないこと: `git diff -- docs/spec/_source/agent-api-members.json src/adapter/mcp-tool-translator/mcp-tool-descriptions.json src/framework/single-html-shell/startup-template.json src/framework/single-html-shell/empty-document.json "sample-schedule/Three-Year Product Plan.json"` が空。
- `display-words.json` の `en`・`ja` の値の差が、notice の PR の `RS-108` の 1 行だけであること。
- 型の検査・生成物の検査・全体の試験・`check.sh`（4 節の赤と比べる）。

---

## 6. 外に出る物の確かめ（BOSS-Coordinator の頼みの 3）

土台と写しの木で、外に出る原稿と生成物 26 ファイル（`src/**/*.json`、`agent-api-members.json`、GRS JSON のスキーマ 2 本、`display-words.json`、写真から起こす頼みの文、`mspdi-custom-fields.json` ほか）の文字列の葉を比べた。変わったのは 3 ファイルだけである。

| ファイル | 変わった値 | 外に出るか |
|:---|:---|:---|
| `docs/spec/_source/display-words.json`（と生成の写し `src/adapter/screen-renderer/display-words.json`） | 部品の ID `fadeHandleHalfPx`・`fadeHandleStrokePx`・`fixedNotice`・`refusedNotice` と、K-86 のキーとラベル `importSequence` | 出ない。部品の ID は画面に出ない内側のキー。K-86 はどのコードも読まない（1.4 節） |
| `docs/spec/_source/mspdi-custom-fields.json` | 原稿の注の文（"A fade is …" → "A slope is …"） | 出ない。MSPDI のファイルに書く別名（alias）は変わらない |

- GRS JSON のキーと値とスキーマ: 変わらない（`grs-document.schema.json`・`grs-commands.schema.json` の差 0、起動の型と空の文書の差 0）。
- Agent API・MCP: 変わらない（`agent-api-members.json`・`mcp-tool-descriptions.json` の差 0）。
- 画面の文: 変わらない（`en`・`ja`・`text` の値の差 0）。問 5 の文は H3 で替わる。
- 書き出すファイル名・ブラウザーに保存する値: 変わらない。`WindowName` の値 `'searchPanel'`・`'helpModal'` は保存されない（BGQA123 の問 2 の説明）。
- 写しの木の `src` の差のうち、文字列の値が変わった所: import のパス、状態とイベントの名、`data-notice` → `data-notification`、`data-notice-box` → `data-notification-box`、CSS の塗りのキー、`'Delay Fix Notice'` → `'Delay Fix Telling'`。どれも内側の印（`W-4`、0 節の ②）。操作の記録の語は新しい語にそろえた（③ の 3）。

---

## 7. 移すファイル（正は `docs/review/cr-938-file-moves.tsv`）

| 組 | 本数 | 例 |
|:---|---:|:---|
| notice | 17 | `notices.ts` → `notifications.ts`、`notice-reasons.json` → `notification-reasons.json`、`generate_notice_reasons.py` → `generate_notification_reasons.py`、`notice-reasons.schema.json` → `notification-reasons.schema.json`、`tbl-notice-reasons.md` → `tbl-notification-reasons.md`（生成物。移さないと古い写しが 2 つ目の表 T-233 として残る）、`fig-sm-noticeDisplayStateMachine.svg` → `fig-sm-notificationDisplayStateMachine.svg`、試験 6 本 |
| window | 4 | `search-panel.ts` → `search-window.ts`、`search-panel-drawing.ts` → `search-window-drawing.ts`、試験 1 本、図 1 枚 |
| slope | 5 | `mspdi-fade-frames.ts` → `mspdi-slope-frames.ts`、試験 4 本 |

題に `CR-` や `DFC-` の番号を持つ試験のファイル名は、履歴の題なので移さない。  
ファイルを名指す道具・検査・手引き（`package.json` の命令、`check.sh`、`09-tools.md`、`02-changing-the-spec.md`、生成器の注）は、道具がファイル名の語を替える（ファイル名はケバブ・スネークの 1 語として読む）。

---

## 8. 台帳の候補（Integrator が書く）

- rulings.md: `JDG-4909`（問 2 の a）・`JDG-4910`（問 3 の a）・`JDG-4911`（問 4 の c、「名前は重要。 直すぞ。」）・`JDG-4912`（問 5 の a）。着地先は本書。状態は「名替えの PR 待ち」、3 本が入ったら適用済。
- rulings.md の `JDG-4903`・`JDG-4904` の着地先を `docs/spec/_source/notification-reasons.json` にする（notice の PR と同時。H7）。
- DFC-4073: notice の PR が入ったら閉じる（問 5）。
- 新しい行の案: 「画面の状態の領域 `notifications` が、AI への変更の知らせの届け方（`currentChangeDeliveryState`）も持つ。領域の名と中身がずれる（CR-938 の ③ の 5）。β の後に分けるか問う」。
- 新しい行の案: 「MSPDI の読み手の注を `notice` と呼ぶ（`MspdiNotice`・`run.notices`・`unlistedNoticeCount`）。画面の通知とは別の物なので CR-938 は残した。β の後に名を問う」。
- 新しい行の案: 「表 T-104 の `K-86` の群が『表示の切り替え』で、`mspdiImportCount`（文書の数）に合わない」。
- 用語集の改名の記録 16 件の根拠に、`JDG-4909`〜`JDG-4911` を書いた。裁定の ID が違えば、道具の `BASIS` を直す。
- 新しい行の案: 「`closeWindow`（`AM-33`）は 3 つの表の窓の名を受け付けるが、遅延診断レポートだけを閉じる。仕様は遅延診断レポートだけを書く。受け付ける名を 1 つに絞るか、3 つを閉じるように仕様とコードを広げるかを決める」（10.2 節）。

---

## 9. 確かめ（本 CR の Designer が走らせた）

数の命令（本枝の木。写しの木は `--root` を付ける）:

```bash
PYTHONIOENCODING=utf-8 python tools/rename/cr938_rename.py --survey | tail -1                 # Rows: 462. Undecided: 0
PYTHONIOENCODING=utf-8 python tools/rename/cr938_rename.py --check | tail -1                  # Rows: 402. Problems: 0
for g in notice window slope; do python tools/rename/cr938_rename.py --left --group $g | tail -1; done
# notice 4533 / 251、window 1296 / 86、slope 1263 / 119（前）
git grep -c "" -- docs/review/cr-938-rename-map.tsv     # 463（見出し 1 行と 462 行）
git grep -c "" -- docs/review/cr-938-file-moves.tsv     # 27（見出し 1 行と 26 行）
```

検査の結果は PR の本文に貼る。

---

## 10. 当てた結果（本 PR、2026-12-28）

BOSS-Coordinator の指示（2026-12-28）で、3 本の PR に分けず、本 PR に commit で積んだ。

| commit | 中身 | 量 |
|:---|:---|:---|
| `ccfb8796` notice | 1.1 節・1.5 節（問 5 の文）、H2・H3、新しい試験（今は `tests/contract/cr-938-the-interaction-record-writes-the-screen-names.contract.test.ts`） | 3,853 か所・522 ファイル、移し 17 本、用語集の記録 6 件 |
| `d8e82337` window | 1.2 節。表に `search-panel-sample` を残す行を足した（`studies/18-search-panel-sample/` のフォルダの名。履歴） | 1,271 か所・137 ファイル、移し 4 本、用語集の記録 6 件 |
| `0df23a35` slope | 1.3 節・1.4 節、H1・H5 | 1,142 か所・91 ファイル、移し 5 本、用語集の記録 4 件 |
| `9c68cd65` record | `esc=` と `act=` の 4 語を前の語で書く表 `recordWordOf`。10.1 節の commit が外した | 1 ファイルと試験 1 本 |

- 各 commit で `tsc --noEmit` と `tsc -p tsconfig.entity.json --noEmit` が 0 件（写しの木で 4 つの commit を 1 つずつ出して測った）。
- 外に出る物（6 節の 26 ファイル、GRS JSON のスキーマ 2 本、`agent-api-members.json`、`settings.json` の保存する行、`mcp-tool-descriptions.json`、起動の型・空の文書・見本の日程、`browser-stored-values.ts`、`docs/download`・`docs/guides`・`docs/about`・`docs/grs-json-converter`、README 2 本）を、merge `186c2031` と比べた。差は 6 節の 3 ファイルと問 5 の文と、`settings.json` の保存しない行の名（`searchPanelFontSizes` → `searchWindowFontSizes`、`fadeHandleHalfPx` → `slopeHandleHalfPx` ほか。保存しない T-201・T-206 の値）だけである。

### 10.1 取り込みの前に足したこと（BOSS-Coordinator の指示、2026-12-28）

1. PR 283 の頭 `f6d9ef88` を取り込んだ。CR-939 の生成器（`tools/generate_entity_types.py`）が進み具合の並びを刷る先を、window の commit が移した `search-window.ts` に直し、`npm run gen` をかけ直した。
2. **操作の記録の語を新しい語にそろえた。** わけ: 仕様（表 T-263 の `IR-1`〜`IR-4`）は記録の綴りを決めておらず、記録を読む道具も repo に無い。β の前の今なら、1 つの物を 1 つの語で呼べる。`recordWordOf` と前の語を保つ試験を外し、試験は新しい語を確かめる形にした（`cr-938-the-interaction-record-writes-the-screen-names.contract.test.ts`）。記録を読む試験 3 本（`press-b6-…`・`dfc-732-ir-3-…`・`cr-426-…`）も新しい語を読む。台帳が過去に引いた記録の文は替えない。
3. `merged-objects.ts` の `mspdiImportCount: mspdiImportCount` を短い書き方（`mspdiImportCount`）にした。

### 10.2 道具が「無い名」「古い名」の例を替えた所を戻した（BOSS-Coordinator の指示、2026-12-28）

`integ/batch-8` の頭 `489296ae` を早送りで取り込んだ上で直した。

- `tests/system/cr-803-run-and-close-the-report-window-from-the-agent-api.test.ts` の `AM-33` の拒否の場面: どの窓でもない名の例 `'searchPanel'` を、道具が本物の窓の名 `'searchWindow'` に替えていた。`'noSuchWindow'` にした。期待（`malformedRequest` で拒む）は変えない。
- window の commit（`d8e82337`）の試験の差で、消えた文字列 `'searchPanel'`・`'helpModal'` を全部読んだ。ほかは、コードが同じ名を替えた本物の名の使い方だった。  
`cr-796-s4b-…` の「`'searchWindow'` はこの呼び出しの表ではない（AM-25、1 つの表に 1 つの道）」は本物の名になったが、検索の表は `readSearchRows`（`AM-25`）が読むので、この呼び出しが拒むのは正しい。残した。
- notice と slope の commit の差も同じ形で読み、前の名を書いた所 2 つを戻した: `cr-766-…` の「表 T-108 に無い型」の例 `setTaskFadeDays`（と `fadeInDays`。α の命令の形）、`cr-776-778-…` の題の「was setTaskFadeInDays」（前の命令の名）。
- `AM-33`（`closeWindow`）の説明は直さない。`agent-api-members.json` の `AM-33` は、引数の意味も「働き」も遅延診断レポートのウィンドウだけを書く（CR-803、`RW-1`・`IC-52`）。⚠️ コードは 3 つの名（`searchWindow`・`delayDiagnosisReportWindow`・`resourceListWindow`）を受け付けるが、`frame-loop.ts` の `closeWindow` は名を読まずに遅延診断レポートだけを閉じる。`searchWindow` を渡すと受け付けて、検索ウィンドウは閉じない。台帳の候補にする（8 節の末）。

### 10.3 `closeWindow` の引数の型を遅延診断レポートだけにした（BOSS-Coordinator の指示、2026-12-28）

PR 292（`6ac0bf51`）でコードは `delayDiagnosisReportWindow` だけを受け付けるようになったが、`AM-33` の引数の型が `TableWindowName` のままで、MCP の入力の `enum` が 3 つの名を並べていた（DFC-4099）。

- `agent-api-members.json` の `AM-33` の `tableWindow` の型を、文字の値 `'delayDiagnosisReportWindow'` 1 つにした。新しい型の名は作らない。生成し直して、表 T-107、`AgentApi`・`RelayedParams` の生成の領域、`mcp-tool-descriptions.json`（`enum` が 1 つ）が変わった。
- 手で書いた同じ型（`AgentApiWiring.closeWindow`、`closeWindowThrough`、`agentApiMembers` の `closeWindow`）をそろえた。
- `cr-765-the-mcp-tool-inputs-…` の「文字列の値の並び」を読む正規表現が 2 つ以上の値しか取らなかったので、1 つの値も取るようにした。生成器（`string_literals`）は前から 1 つの値を `enum` にしている。
- `cr-803-the-agent-runs-…` に、MCP の入力の `enum` が `delayDiagnosisReportWindow` 1 つであることを留める試験を足した。直す前の生成物では `searchWindow` が余って落ちる。
- ⚠️ `TableWindowName` を引数に持つ Agent API の member は無くなった。`design-mcp-relay.md` 3.1 の「文字列の値の並びに付けた名 `TableWindowName` は …」と、生成器と試験の `NAMED_STRING_UNIONS` は、使う所の無い規則として残る。消すかどうかは別に決める。
- ⚠️ 呼び方の指紋が変わるので、`Agent API` の版を上げる必要がある（`AG-1`、`cr-822-…` が落ちる）。版の bump は統合役の仕事なので、この席では上げていない。推奨はパッチ（`2.0.0` → `2.0.1`）: `AM-33` の意味はもともと遅延診断レポートだけを書いており、型がその意味に追いついただけで、正しく使っていた呼び手は壊れない。表の字面（「値の幅を狭める」はメジャー）を取るなら `3.0.0` になる。
