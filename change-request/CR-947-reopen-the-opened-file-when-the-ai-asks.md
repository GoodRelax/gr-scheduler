# CR-947 —— ほかのプログラムが直したファイルを、AI の求めで画面が読み直し（`reopenFile`）、外で変わったファイルを黙って上書きしない

> 状態: 仕様を当て、コードも書いた。コードは PR 310（枝 `claude/codex-stack-2`）の束に入っている（5 節・8 節）。  
> —— 2026-12-29、Projects の Designer のスレッド。枝: `claude/project-thread-vmkhrq`。PR 303 の頭 `68ba11f71` から切り、`626de88ed` を取り込んだ。  
> 元の求め: 「CLIで直した日程をGRS Relayでシームレスに開けるようにしておけよ。 許可が必要ならチャットで聞かせろ。 いちいちユーザーがブラウザで日程を開き直すのは嫌だろ」（2026-12-29、オーナー）。  
> 新しい ID: `CR-947`、`AM-38`、`AV-44`、`OP-22`・`OP-23`、`SCN-220`〜`SCN-270`、`IMPS-2140`〜`IMPS-2145`、`QN-21`、`RS-117`、`S-657`、ガード `isAgentReopenRoute`・`isReplacePermitted`、出来事 `agentReopenAsked`。どれも 2026-12-29 に、木 `68ba11f71` に無かった。`SCN-` は、並行の CR-945 が `SCN-211` まで、`IMPS-` は `IMPS-2133` まで使うので、間を空けて取った。`SCN-250`〜`SCN-259` は CR-946（PR 309）が使うので、`SCN-260` へ飛ばした。  
> 当てる答え: 「a」（2026-12-29、オーナー。`Ctrl` ＋ `S` が、外で変わったファイルを黙って上書きする穴を β で直すか、への答え）。台帳の `JDG-` は統合役が振る。  
> 外に出る名と、問い `QN-21` と告げ `RS-117` の文は確定した（7 節）。残る問い: 0。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `CH-8`（AI との連携）—— AI がファイルを直した後、人がブラウザーで開き直さずに新しい日程を見る。
- `GL-004`（構造化データとして出し入れし、情報を落とさない）—— 読み直しで、人の未保存の編集も、壊れた所のある `Task` も、黙って失わない。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1b**、**R4**、**R2** の **OKPN**・**OMPV**、規則 07 の文の決まりを当てた。

- R1b: `AG-12` の⑨は「取次でファイルを読まない」と定める。本 CR は⑨を変えない —— ファイルを読むのはページであり、読むのは人が開いたファイルだけである。
- R1b: 画面を送る操作も倍率も文書に書かれ、`unsavedEditsStateMachine` は未保存の編集に数える。印だけで判じると、人が画面を少し送っただけで読み直しを毎回拒む。`OP-22` の⑤は中身で比べ、`OP-23` は人が見ていた所を保つ。
- R4: `documentFileRead` は、読み直しの道（`agentReopen`）で問いを出す枝を持たない。許せば `importingDocument`、許さなければ `idle` の 2 つで言い切る。
- OKPN: `importNotApplied`（開く・保存する途中、思いがけない失敗）と `openedFileUnreadable`（ファイルの側の理由）を分けた。AI の次の手が違うからである。
- 文の決まり: 足した英文は代名詞を使わず、指す物の名を書いた。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **決定 1: AI が捨てる許しを告げるときは、人に聞くもとになった拒否の刻印を添えさせる。違えば `staleStamp` でなく `unsavedEditsExist` で拒む。** 人に聞いた後に増えた編集を捨てず、AI の次の手を「人にもう一度聞く」の 1 つにするためである。拒んだときの文書を GRS が覚えて中身で比べるので、人が画面を送っただけなら聞き直さない。⚠️ AI が人に聞かずに、新しい拒否の刻印で呼ぶことまでは、GRS は止められない。
2. ⭐ **決定 2: 人が変えた見え方の値（表示位置・倍率・表示の切り替え・パネルの幅）は、未保存の編集に数えず、読み直した後も保つ（`OP-23`）。** 数えると、画面を送るたびに AI が人に聞くことになる。
3. ⭐ **決定 3: 壊れた所のあるファイルと、`Task` を除かなければ開けないファイルは、拒む。** 除いて開くと、次の保存で、除いた `Task` がファイルからも消える。人は `Ctrl` ＋ `R` で読み直し、画面の問いに答えて開ける。
4. ⭐ **決定 4: 拒んだとき、画面に何も出さない。** AI がチャットで告げる。
5. ⭐ **決定 5: 置き換えたとき、画面に新しい知らせを足さない。** 知らせを足すなら、画面の文のオーナーの決めが要る。
6. ⭐ **決定 6: `Agent API` のバージョンは、本 CR では上げない。** 同じ束の CR-945 ほかと合わせて、束で 1 回上げる（BOSS-Coordinator の指示）。
7. ⭐ **決定 7: ファイルが変わったかは、中身で比べる。** 時刻で比べると、OneDrive が時刻だけを変えたときや、中身の同じファイルに置き換わったときに、間違って問う。
8. ⭐ **決定 8: 保存の選択面で開いたファイルを選んだときと、修正の前の上書き保存にも、同じ問いを当てる。** 同じファイルを黙って上書きする道が残ると、穴がふさがらない。
9. ⭐ **決定 9: ファイルが無いか読めないときは、書かずに `RS-76` を告げる。** ほかのプログラムが置き換える途中では、ファイルが短い間だけ無いことがある。`RS-76` の文で足りるので、新しい文を足さない。
10. ⭐ **決定 10: 比べる相手は、画面の文書のもとになった中身とする。** 拒んだ読み・取りやめた読み・合流と重ねの読みで替えると、画面に入っていない変更を、次の保存が問わずに消す。
11. ⭐ **決定 11: 「はい」の後にもう一度比べ、違えば問い直す。**
12. ⭐ **決定 12: 保存の選択面を出す前に、開いているファイルの中身を控える。** 選択面で選んだファイルの中身を、ブラウザーが `GRS` に渡す前に消すことがある（WICG の file-system-access の原稿と Chromium のコード。確かめの席の指摘で、実機では未確認）。消しても消さなくても同じ結果になる形にした。消されていたら、問う前に戻す —— 問いを待つ間にタブを閉じても、ほかのプログラムが書いても、中身を失わない。
13. ⭐ **決定 13: `QN-4`・`QN-20` の問い方は、本 CR で変えない。** ブラウザーが消す場合、2 つの問いは出ないが、ブラウザーか OS の選択面が「上書きしますか」を先に聞くので、黙って消えることは無い。`GRS` は消える前の中身を読めないので、`GRS` の側で直せる形も無い。2 つの問いを残すかは、実機で確かめてから β の後に決める。

14. ⭐ **決定 14: 選択面の前に中身を読む長さの上限を 2 秒とし、設定値の表に置く（`S-657`）。** コードに数を埋めず、測ったら表だけを直せるようにする。生成器の群 `NOT_STORED_OPENED_FILE_READ_DEADLINE` が、選択面を出すファイルへ刷る。
15. ⭐ **決定 15: 選択面を出さない上書きでは書き戻さない。** 標準が、書き込みに失敗したときに元の中身が残ると定めている（https://fs.spec.whatwg.org/ の `createWritable`）。

---

## 1. 対応（仕様の文）

| 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- |
| 読み直しの規則 | 表 T-024a の ⭐`OP-22` | `docs/spec/spec-ch4-14.md` |
| 表示位置と倍率を保つ規則 | 表 T-024a の ⭐`OP-23` | 同じ |
| メンバー `reopenFile` | 表 T-107 の ⭐`AM-38` | `docs/spec/_source/agent-api-members.json` |
| 答えの形 `ReopenOutcome` | 表 T-400 の ⭐`AV-44` | 同じ |
| 断る理由 3 つと、`importNotApplied` の説明（保存する途中も当たる） | 表 T-400 の `AV-4` | 同じ |
| MCP の案内に 1 項 | 「MCP の初期化の答えに載せる案内」 | 同じ |
| 出来事 `agentReopenAsked`、`documentFileRead` が運ぶ `isReplacePermitted`、ガード 2 つ、枝 3 つ | 表 T-290 の `fileOperationStateMachine` | `docs/spec/_source/state-machines.json` |
| 用語 5 つ | 用語集 | `docs/spec/_source/glossary.json` |
| 上書きの前に中身を比べる規則 | 表 T-653 の ⭐`IMPS-2140`〜`IMPS-2145`、`IMPS-967`、表 T-227 の `DI-5`・`DI-6` | `docs/spec/spec-ch4-14.md`・`spec-ch4-15.md` |
| 読む長さの上限 | 表 T-206 の ⭐`S-657` | `docs/spec/_source/settings.json`、`tools/generate_entity_types.py` の群 |
| 問いの場面と文 | 表 T-234 の ⭐`QN-21` | `docs/spec/_source/notification-reasons.json`・`display-words.json` |
| ガード `isOverwriteQuestion` に `QN-21` | 表 T-290 | `docs/spec/_source/state-machines.json` |
| メンバーの数 30 → 31 | 5 章の、面を分けない理由の注と `UF-28`・`NF-3`・`PI-17` | `docs/spec/spec-ch5-01.md`・`spec-ch5-02.md`・`docs/spec/_source/published-entries.json` |
| 場面 41 | ⭐`SCN-220`〜`SCN-270` | `docs/spec/08-10-test.md` |

### 1.1 数の見込み

| 数 | 変わり |
| --- | --- |
| 表・図・要求（uid） | 変わらない |
| 表の行 | 13 行増える（`S-657`・`OP-22`・`OP-23`・`AM-38`・`AV-44`・`IMPS-2140`〜`IMPS-2145`・`QN-21`・`RS-117`） |
| 場面 | 41 増える |
| ガード ／ 出来事 | 2 増える ／ 1 増える |
| 問いの文 | 1 つ増える（`QN-21`） |
| 設定値 | 1 つ増える（`S-657`） |

---

## 2. 影響

- `impact.py`（2026-12-29、木 `68ba11f71` に本 CR を当てた木）: `OP-13` を指すのは `FR-070`・`FR-087`・`FR-100`・`NFR-017` と `fileOperationStateMachine`。`OP-4` を指すのは `FR-031`・`FR-087`・`FR-095`・`FR-100`・`FR-076`・`NFR-017` と 5.5 節。どちらの行の文も変えない。
- ⚠️ `induced.py` はまだ走らせていない。StrictDoc の書き出しが要り、PC の速さの測りが終わるまで待つ。`OP-22` と `OP-23` は互いを指すので、1 つのコミットで書いた。
- `OP-13`（人の `Ctrl` ＋ `R`）の動きと、`QN-5` の問いは変えない。

---

## 3. 変えない範囲

- `AG-12` の⑨（取次はファイルを読まない）と、GRS Relay の手書きのコード。
- 人の `Ctrl` ＋ `R`、`importDocument`、`requestOpenFile`。
- `QN-4`・`QN-20` の文と、`DI-1`〜`DI-4` の同じ文書の見分け方。
- ⚠️ 中身を比べてから書き終えるまでの短い間に、ほかのプログラムが書いた変更は守れない。ブラウザーは、ファイルを止める手立てを持たない。
- 人がまだファイルを開いていないページで、AI がファイルを開く道（β の後）。

---

## 4. データを失う場面と、守る行

| 場面 | 守る行 | 場面の番号 |
| --- | --- | --- |
| 未保存の編集がある | `OP-22` の⑤ | `SCN-221` |
| 人が捨ててよいと答えた | ⑥ | `SCN-222` |
| 答えた後に編集が増えた | ⑥ | `SCN-223` |
| 刻印を添えない | ⑥ | `SCN-224` |
| 読んでいる間に編集した | ⑦ | `SCN-225` |
| 書きかけのファイル | ⑧ | `SCN-226` |
| 空のファイル | ⑧ | `SCN-227` |
| 壊れた所のあるファイル | ⑧ | `SCN-228` |
| 使えない日付の `Task` | ⑨ | `SCN-229` |
| 消えた・動いたファイル | ⑧ | `SCN-230` |
| 名前を変えて置き換えたファイル | ①・⑫ | `SCN-231` |
| 別の文書に置き換わったファイル | ⑫ | `SCN-232` |
| ドラッグの途中・保存の途中 | ③・④ | `SCN-234` |
| 新しすぎる形式 | ⑨ | `SCN-235` |
| 思いがけない失敗 | ⑩ | `SCN-236` |
| `Ctrl` ＋ `S` が外の変更を上書きする | `IMPS-2140` | `SCN-238`・`SCN-241` |
| 読んだが画面に入れなかった変更を、次の保存が消す | `IMPS-2140` | `SCN-246`・`SCN-247` |
| 「はい」の後に、ファイルがもう一度変わる | `IMPS-2140` | `SCN-248` |
| 保存の瞬間にファイルが無い | `IMPS-2142` | `SCN-249` |
| 選択面が、比べる前に中身を消す | `IMPS-2144` | `SCN-262`〜`SCN-265`・`SCN-269`・`SCN-270` |
| 選択面で開いたファイルを選ぶ ／ 修正の前の上書き | `IMPS-2141` | `SCN-243`・`SCN-245` |
| 今の中身を読めない | `IMPS-2142` | `SCN-244` |

間違って問わない場面は `SCN-239`（自分の保存の後）・`SCN-240`（中身の同じ置き換え、時刻だけの変化）・`SCN-242`（読み直しの後）である。

⚠️ `SCN-232` では、画面の文書は別の文書に置き換わる。GRS はファイルの場所を知らないので、止められない。`Ctrl` ＋ `R` も同じである。

---

## 5. Implementer が直す所

| 触る見込みの src | 直すこと |
| --- | --- |
| `src/framework/single-html-shell/document-open-flow.ts`・`document-file-flow.ts` | `agentReopen` の道。読む前と置き換える直前の確かめ、結果を待って返す形、`OP-23` |
| `src/framework/single-html-shell/frame-loop.ts` | `Agent API` への結線。`savedDocument` を比べる相手に使う |
| `src/adapter/agent-api-endpoint/agent-api-members.ts`・`agent-api-answers.ts`・`relayed-call.ts` | メンバーと拒否の値 |
| `src/use-case/advance-screen-session/file-flow-values.ts` | 手で書いた型 `FileFlowOpenRoute` に `agentReopen`、`FileFlowValuesEventCarried` に `isReplacePermitted`。`importIncomingDocument` の答えを、`agentReopen` でも置き換えにする |
| `src/framework/file-system-access-file-store/file-system-access-file-store.ts`・`src/adapter/file-gateway/file-store.ts`・`file-gateway.ts` | 画面の文書のもとになった中身を持ち（`adoptFileReadToOpen` と保存の後だけで替える）、開いたファイルへ書く前と「はい」の後に比べる。`isSameEntry`、書く許しの順（`IMPS-2141`・`IMPS-2143`）。選択面の前の控えと書き戻し（`IMPS-2144`）、戻せないときの `downloadFile` |
| `src/framework/single-html-shell/outcome-notifications-and-questions.ts` | `QN-21` を問う関数 |
| `src/use-case/advance-screen-session/file-flow-values.ts` | 手で書いた問いの型に `QN-21` |

- 本 CR の後、コードが入るまで型検査は赤になる見込みである（生成された部分が、まだ無い型とメンバーを名指す）。まだ測っていない。
- 赤になる見込みの試験: 表 T-107 のメンバーの数と形を数えるもの（`cr-765-*`）、ガードと出来事を数えるもの（`cr-767-*`）、道具の一覧を見るもの、バージョンの試験（`cr-822-*`、束で上げれば緑）。まだ測っていない。
- 実機で確かめたこと（2026-12-29、手元の Windows の PC、Chrome 159.0.8154.113 と Edge 159.0.4402.78、画面を出さない形）: GRS CLI の `writeFileIfUnchanged` と同じ手順（別名で書いてから置き換える）で 1 回と、続けて 10 回置き換えた後も、ページは前に受けた取っ手で新しい中身を読めた。裏のタブでも、同じ名前で作り直したファイルでも読めた。ファイルが動いたか消えたときは `NotFoundError` になり、`IMPS-2142` の「消えている」を見分けられる。
- ⚠️ まだ実機で確かめていないこと: 保存の選択面が、選んだファイルの中身を先に消すか（`IMPS-2144`）、置き換わったファイルへページが書くこと（`SCN-231` の後半。書く許しを人が押す必要がある）、選択面で選んだ取っ手（試しはドロップの取っ手）、GRS CLI そのもので書いたファイル。

---

## 6. ぶつかるファイル

| 相手 | 重なるファイル |
| --- | --- |
| CR-944（PR 303） | 本 CR の土台なので重ならない。コードの PR とは `document-open-flow.ts`・`file-flow-values.ts`・`agent-api-members.ts`・`frame-loop.ts` |
| CR-945（`claude/project-thread-logmi2`） | `08-10-test.md`・`changelog.md` と、生成物（`tbl-row-id-prefixes.md`・`source-relations.json`・`fig-source-relations`）。生成物は、合わせた後に刷り直す |

---

## 7. 外に出る名と文（✅ 全部決まった）

道具の名 `reopenFile` は、オーナーが a と決めた（`JDG-4962`、2026-12-29）。引数・答えのキー・断る理由の名は、初見の AI（Codex）に名だけを見せた試しの結果で、BOSS-Coordinator が確定とした。`openedFileUnreadable` は、初めの案 `openedFileNotRead` が「まだ読んでいない」と読まれたので替えた。

| 種類 | 名 |
| --- | --- |
| 道具 | `reopenFile` |
| 引数 | `canDiscardUnsavedEdits`・`expectedStamp`（後の 1 つは既にある名） |
| 答えのキー | `openedFileName`・`stamp`（後の 1 つは既にある名） |
| 断る理由 | `noOpenedFile`・`unsavedEditsExist`・`openedFileUnreadable` |

- 道具の説明の英文は `agent-api-members.json` の `AM-38` の `en` にある。
- 画面に出る新しい文は `QN-21` と `RS-117` の 2 つである。
- `RS-117`:✅ オーナーが次の文を承認した（2026-12-28 22:35 UTC、日本時間 12-29 07:35）。日本語:「元のファイルに中身を戻せませんでした。元のファイルは空になっているかもしれません。元の中身を、別のファイルとしてダウンロードします」、次の一手「ダウンロードしたファイルを確かめ、元のファイルと置き換えてください」。英語: "GRS could not put the original content back into the file. The original file may be empty. GRS is downloading the original content as a separate file."、次の一手 "Check the downloaded file, then replace the original file with the downloaded file."
- `QN-21`:✅ オーナーが次の文で「a」（よい）と決めた（2026-12-29）。英語の「this page」2 つは、オーナーの「推奨通りに直せ」で「the GRS page」に替えた。

| 言葉 | 決まった文 |
| --- | --- |
| 日本語 | 開いたファイルの中身が、このページの外で変わっています。上書きしますか？ 上書きすると、このページの外での変更は失われます |
| 英語 | The content of the opened file changed outside the GRS page. Overwrite the file? Overwriting loses the changes made outside the GRS page. |

### 7.1 ファイルを開く・読む・書く道具の名の釣り合い

考え: 人が動かないと終わらない道具に `request` を付け、AI か GRS だけで終わる道具には付けない。

| 道具 | 人が動くか | 考えに合うか |
| --- | --- | --- |
| `requestOpenFile` | 人がファイルを選ぶ | 合う |
| `reopenFile` | 動かない（人は 1 度選んでいる） | 合う |
| `openPageInBrowser` | 動かない（GRS Relay が開く） | 合う |
| `readDocument`・`readStamp`・`readSchema` ほか `read` の道具 | 動かない | 合う |
| `exportJson` ほか `export` の道具 6 つ | 動かない（GRS Relay が決まったフォルダへ書く） | 合う |
| `importDocument` | ⚠️ 人が置き換え・合流・重ねを選ぶまで終わらない | そろわない |

- `importDocument` は `request` を持たない。変えると、既にある名を壊す（規則 10 のメジャー）ので、本 CR では変えないことを勧める。説明の文が「人が選ぶ」と書いている。
- `export` の道具は、`fileName` を渡すとファイルに書くが、名は「書く」と言わない。考えには合うので変えない。

---

## 8. この PR の木で走らせた検査

| 命令 | 結果 |
| --- | --- |
| 原稿から刷る Python の生成器（`gen:members`・`machines`・`machines:types`・`agentapi`・`mcptools`・`gen:notifications`・`notificationreasons`・`words`・`gen:prefixes`・`glossary`・`gen:relations`） | 走らせて刷った |
| `npm run gen:check`・`check.sh`・型検査・`vitest` | ⚠️ まだ走らせていない（PC の速さの測りが終わるまで node を止めている） |

2026-12-30、PR 310 の確かめの直し（枝 `claude/codex-stack-2`、クラウド）で走らせた検査:

| 命令 | 結果 |
| --- | --- |
| `npm run typecheck` | exit 0 |
| `npm run gen:check` | exit 0（「NOT CHECKED fig-components and the view-* figures」はクラウドに draw.io が無いため） |
| `npx vitest run`（`cr-947-*` を含む、この直しに関わる 42 ファイル） | `Test Files 42 passed (42)`、`Tests 1731 passed (1731)` |
| `npm run check` | `FAILURES ABOVE -- red: 37 58 66 85`（どれも統合役の基準線・環境・版の bump の赤） |
