# CR-987 —— Mac では、キーの名を「Cmd」と「Option」で示す

> 状態　仕様は閉じた。コード・試験・画面の言葉の原稿も、5 節のとおりに入れた（8 節の記録）。
>
> 根拠　持ち主の答え（2027-01-01、BGQA166 の問 8 の 2 回目、案 a「1 か所に作り、20 か所の全部に当てる」）: 「a にしたいが、俺はMac持ってないぞ？  それともPlaywriteとかで確認できる？ 制限事項: Macでは未確認  でよいか？」。前の求め: 「MacとWinでどう区別するのか、後で設計方針を示せ。 NDD基準通りにやっているか、汚い実装にしていないか気になる。」
>
> 土台　PR 377 の枝の `a4bbd2c40`（`CR-980`）。`CR-980` の 8 節の方針を仕様にした。後から進んだ `c3599a2eb` も merge で取り込んだ。仕様とキーの名に触れる変更は無く、20 か所の数は変わらない。

**設計の方針（持ち主に見せる 5 行）**

1. GRS は、ページを開いたときに 1 回だけ、ブラウザーに「このコンピューターは Mac か」を尋ねる。尋ねる所は、プログラム全体で 1 か所だけである。
2. 画面を組み立てる側は、Mac かどうかを知らない。「案内するキーは Control か Command か」という答えだけを受け取る。
3. 画面の文は「Ctrl」と直に書かず、印を置く。1 つの関数が、印を「Ctrl」か「Cmd」に替える。「Alt」と「Option」、リセットの問いの「Ctrl+F5」と「Cmd+Shift+R」も同じ仕組みで替える。後で誰かが「Ctrl」と直に書くと、検査が赤になって止まる。
4. 押したキーの判定は、Mac かどうかを見ない。どのコンピューターでも Ctrl と Cmd を同じに受ける。今は Cmd が効かないホイール操作 2 か所も、同じ判定に直す。
5. Windows と Linux の画面は 1 字も変わらない。変更の前に記録した字と比べる試験で確かめる。Mac は、Mac と答えるブラウザーを Playwright で動かして確かめ、実機で未確認であることを制限事項に書く。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-006` —— Mac の利用者は、マニュアルを読まずに、手元のキーボードに書いてあるキーの名で操作を見つけられる。

### ② レビュー観点のどの条項を当て、何が出たか

- R7 の外部読取の引き上げ —— ブラウザーを読むのは `SingleHtmlShell` だけにした。`ScreenRenderer` は値を引数で受ける。`UseCase` と `Entity` には何も渡さない。
- R2 の DRY —— 「`ctrlKey` か `metaKey`」の写しが 3 か所ある。下書きは、リセットの問いの 4 行の文を、Mac 用に丸ごともう 1 組持っていた。片方だけが直される恐れがあるので、変わるキーの組だけを辞書の別の語にした（決定 2）。
- NDD の OKPN（1 つの名前に 1 種類の値）—— 下書きの名 `primaryKey` は、`schedule-entities.ts` の `primaryKey`（データの主キー）と 6 章の「主キー」に同じ名で別の意味を重ねる。`primaryModifier`（主の修飾キー）に替えた（決定 1）。
- NDD の NEIM（名は体を表す）—— `isCtrlHeld` は `Cmd` でも真を返す。`isControlOrCommandPressed` に改める。
- R2 の POLA —— `Cmd` は 2 か所のホイールだけで効かない。`IMPS-2424` が全部の面を 1 つの判定にする。
- R1 の完全性 —— `Cmd` を `Ctrl` と同じに受ける要求が無く、コードだけが決めていた。`IMPS-2424` に書いた。`RW-17` は「OS によらず Ctrl+S」と決めていて、裁定と食い違うので替えた。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

- 決定 1 —— 内部の名を `PrimaryModifier`（値は `Control` と `Command`）とする。画面に出ない。
- 決定 2 —— リセットの問いの再読み込みのキーは、主の修飾キーの印ではなく、別の印 `{reloadKeys}` で指す。問いの文は 1 組のままである。
- 決定 3 —— Mac の再読み込みのキーは「Cmd+Shift+R」とする。Chrome と Firefox の強い再読み込みのキーである（検索の要約で確かめた）。Edge は、Microsoft Learn の Edge のキーの一覧（https://learn.microsoft.com/en-us/microsoft-edge/devtools/shortcuts/）が、macOS の Hard refresh を「Command+Shift+R」と書く（検索で取れた本文で確かめた。クラウドの席から頁を直には開けない）。対象のブラウザーは Chrome と Edge であり、Safari は対象外である（`NFR-005`、`IMPS-1266`）。
- 決定 4 —— コンピューターの種類を答えないブラウザーでは「Ctrl」と「Alt」を出す。前の画面と同じである。
- 決定 5 —— Mac でも `Ctrl` の組を効かせ続ける。今の動きのままである。
- 決定 6 —— 「Ctrl」と直に書いた語は、試験ではなく原稿の生成器が止める（`IMPS-2423`）。`npm run gen` と `npm run gen:check` の両方が赤になるので、試験を書き忘れても抜けない。

### 扱わないこと

- キーの再割当。`F1`・`F2`・`F11`・`F12`・`Delete` の名（名は Mac でも同じ）。Mac が先に取るキー（例: `F11`）の代わりの割当。
- GRS の画面の外の文。ダウンロードのページ（`docs/download/index.html`、「Ctrl+Shift+E」が日英に 1 つずつ）、`demo/server-sync/` の README、AI 向けの道具の説明（`Ctrl` ドラッグのコピーの 1 文）は「Ctrl」のままである。
- 取次（Node）の `process.platform`。キーの名ではなく、ファイル名とブラウザーの起動に使う。

## 1. 20 か所の数え直し（2027-01-01、`a4bbd2c40`）

`help-roster.json` の `keys` と `display-words.json` の全部の語を Python で読み、`Ctrl` を持つ行を数えた。

| 数 | 所 | 行 |
| ---: | --- | --- |
| 5 | ヘルプの基本操作のキー | `SK-2`・`SK-4`・`SK-5`・`SK-11`・`SK-21` |
| 2 | ヘルプのブラウザーの機能 | `BF-1`・`BF-2` |
| 8 | ヘルプの入口のキー。同じ割当をツールチップも使う | `IC-1`・`IC-2`・`IC-104`・`IC-105`・`IC-5`・`IC-6`・`IC-117`・`IC-44` |
| 3 | ヘルプのマウス操作 | `MK-2`・`MK-5`・`MK-7` |
| 1 | リセットの問い | `QN-11` |
| 1 | 直した結果の知らせ（`SK-11` の割当を借りる） | `RW-17` |
| **20** | | |

- `Alt` は別に 2 行（`IC-14`・`IC-15`）が持ち、両方が `MK-4` のマウス操作も出す。
- `MK-15` の語も「Ctrl」を持つが、画面に出ない（`IMPS-1140`）。後で出しても漏れないように、同じ印にする。
- 開いている PR 373・374・375・376・378・379・380 の画面の語は、キーの名を 1 つも足さない（`git diff` の足した行に `Ctrl`・`Cmd` が 0 件）。

### 1.1 押したキーの判定

| 所 | 今 | 直し |
| --- | --- | --- |
| `input-command-translator.ts` の `isCtrlHeld` | `Ctrl` か `Meta` | 改名して公開する |
| `dom-input-source.ts` の 290 行、`task-group-panel-drawing.ts` の 499 行・532 行 | 同じ判定の写し | 公開した関数を呼ぶ |
| `app-header-drawing.ts` の 226〜228 行、`holiday-settings-drawing.ts` の 406 行 | `Cmd` を見落とす | 公開した関数を呼ぶ |
| `dom-input-source.ts` の 128 行・145 行、`field-editing.ts` の 112 行、`properties-panel-drawing.ts` の 407 行 | 「修飾キーが 1 つでもあるか」を見る。別の問いである | 変えない |

- Mac のブラウザーが `Shift` ＋ ホイールを横の回しで届けても、3 つの受け口は縦と横の両方を読むので動く（`dom-input-source.ts` の 184 行、`app-header-drawing.ts` の 233 行、`holiday-settings-drawing.ts` の 391 行）。
- Mac の `Option` ＋ `-` は別の文字を打つが、GRS は `-` と `+` をキーの位置（`event.code`）で読むので動く作りである（`dom-input-source.ts` の `SIGN_BY_CODE`）。

## 2. 影響（`impact.py`・`induced.py`、2027-01-01）

- `induced.py`（20 対象）—— 辺 41、閉路 2 つ。16 対象（`EZ-2`・`FR-016`・`FR-036`・`FR-038`・`FR-051`・`FR-070`・`FR-088`・`FR-134`・`MK-2`・`MK-4`・`MK-5`・`MK-7`・`MK-15`・`RR-3`・`RW-17`・`SK-11`）と 2 対象（`FR-153`・`QN-11`）。表示と入力を 1 つの計画で 1 回に書いた。
- 表 T-023・T-036・T-255 の割当の欄は変えない。欄の `Ctrl` と `Alt` は割当の記号であり、画面の名は `IMPS-2421` が決める。
- GRS JSON・`Agent API`・MCP・状態の遷移・設定値は変えない。

### 2.1 数の見込み

要求 0、表 0、図 0、`IMPS` の行 5（`IMPS-2420`〜`IMPS-2424`）、場面 10（`SCN-890`〜`SCN-899`）、用語 1（`primaryModifier`）。直した行 4（`RW-17`・`IMPS-1179`・`UF-159`・`SCN-780`）。表 T-433 の題に「修飾キーと」を足した。

### 2.2 新しい ID が空いていること（2027-01-01、`a4bbd2c40` と、番号 300 以上の開いている PR の頭）

- `IMPS-2420`〜`IMPS-2424` —— 今の最大は PR 379 の `IMPS-2414`。下書きの `IMPS-2381`・`IMPS-2382` は PR 375 が使う。
- `SCN-890`〜`SCN-899` —— 統括の席の指定。PR 379 は `SCN-888` まで、PR 380 は `SCN-909` まで使い、`SCN-890`〜`SCN-899` は 0 件。下書きの `SCN-841`〜`SCN-849` は PR 374 と PR 378 が使う。

### 2.3 この PR で赤のままになる検査（`check.sh`、2027-01-01）

97 だけである。`below-unbuilt` が 387 から 392 に増える。増えた 5 行は `IMPS-2420`〜`IMPS-2424` であり、コードの PR が行 ID を引くと 387 に戻る。27・37・58・66・85 は、土台の `a4bbd2c40` だけでも赤い。単体試験の全体は赤 0 である。

## 3. 名の対応（NDD）

| 所 | 下書き | 本 CR | 訳 |
| --- | --- | --- | --- |
| 型と引数 | `PrimaryKey`・`primaryKey` | `PrimaryModifier`・`primaryModifier` | データの主キーと衝突する |
| 印 | `{primaryKey}`・`{alternateKey}` | `{primaryModifier}`・`{alternateModifier}`・`{reloadKeys}` | 型の名とそろえる |
| 辞書 `keyNotation` | `controlKey`・`commandKey`・`altKey`・`optionKey` | 同じ 4 つと `controlReloadKeys`・`commandReloadKeys` | 問いの文を 2 組持たない |
| 読む関数 | `readPrimaryKey` | `startupPrimaryModifier` | 同じファイルの `startupDisplayLanguage` と同じ形。開いたときだけ読むことを名が言う |
| 判定の関数 | `isControlOrCommandPressed` | 同じ | 古い名 `isCtrlHeld` は `src/` の 1 ファイルだけにある |

画面に新しく出る字は「Cmd」「Option」「Cmd+Shift+R」の 3 つである。「Cmd」と「Option」は BGQA166 の問 8 の裁定にある。

## 4. 場面

| 場面 | 何を見るか |
| --- | --- |
| `SCN-890` | Mac のヘルプ。18 か所と `Option` の 2 行、日英 |
| `SCN-891` | Mac のツールチップ 10 個 |
| `SCN-892` | Mac のリセットの問い、日英 |
| `SCN-893` | Mac の直した結果の知らせ |
| `SCN-894` | Windows と Linux の字が、日英とも前と 1 字も変わらない |
| `SCN-895` | `Cmd` と `Ctrl` の両方で保存と検索 |
| `SCN-896`〜`SCN-898` | `Cmd` と `Ctrl` の両方のホイール。両軸のズーム、ヘッダー、休日の一覧 |
| `SCN-899` | 種類を答えないブラウザーでは「Ctrl」と「Alt」 |

## 5. コードの席に渡すもの

`studies/92-cr987-mac-key-names/code-seat-manuscripts.patch` は、コードと同じコミットで入れる原稿 3 つと生成器 2 つの差分である。原稿だけを先に入れると、画面に印がそのまま出る（規則 02 の 3.5）。当て方: `git apply` の後に `npm run gen`。

- 辞書の 5 つのマウス操作（`MK-2`・`MK-4`・`MK-5`・`MK-7`・`MK-15`）と `QN-11` を印にし、`keyNotation` に 6 語を足す。
- 辞書の生成器が、直に書いたキーの名と、替えられない欄の印を断る。ヒントに「Ctrl+P」と書いた原稿と `{primaryModifier}` を書いた原稿の両方で、止まることを確かめた。
- キーの一覧の生成器が、`Ctrl` と `Alt` を印で書き出す。
- 公開の一覧に `isControlOrCommandPressed`（`PI-18`）と `PrimaryModifier`（`PI-37`）、部品の辺に `DomScreenSurface` → `InputCommandTranslator` を足す。

下書き `cr987-draft.patch` のコードと試験は `a4bbd2c40` にそのまま当たる（`git apply --check`）。使うときは次を直す。

1. 名・印・`IMPS` の番号を 3 節と 2.2 節に合わせる。場面は `SCN-841`→`890`、`842`→`891`、`843`→`892`、`844`→`893`、`845`→`894`、`846`→`895`、`847`→`896`、`848`→`897`、`849`→`898`。`SCN-899` の試験を足す。
2. `questions` の `commandText` をやめ、`{reloadKeys}` を使う。
3. 下書きは `'Control'` の既定値を 4 か所に書き、途中の引数を省けるようにしている。渡し忘れると、Mac で黙って「Ctrl」に戻る。描く側の関数の引数を必須にし、既定値を `ScreenViewReadings` を読む 1 か所だけに置く（この型を組む試験が 135 ファイルあるので、型の欄だけは省けるままでよい）。
4. 印を替える関数は 1 つにし、`fixedTelling` は `{saveKey}` を通すだけにする。下書きは同じ文を 2 度替えている。
5. 1.1 節の「変えない」4 か所を触らない。
6. 用語集の `isControlOrCommandPressed` に、改名の履歴（`isCtrlHeld` から）を残す。`primaryModifier` の `xUses` に `src` を足す。
7. Playwright は Chromium と WebKit で、`navigator.platform`・`navigator.userAgentData`・`userAgent` を Mac の値にそろえて見せる。`userAgent` だけを替えても、GRS は Mac と読まない。

### 5.1 Playwright で分からないこと

Mac が先に取るキー（例: `F11`）、Mac が `Control` ＋クリックを右クリックに替えること、ブラウザーが先に取る `Cmd` の組は、Mac と答えるブラウザーでは再現しない。だから制限事項に書く。

## 6. 制限事項の文の案

リリースノートの「わかっている制約」（英語は「Known limits」）に 1 行で足す。ヘルプには書かない。ヘルプは操作を探す所であり、確かめた範囲は版ごとに変わるからである。

- 日本語: `Mac の実機では、GRS の表示と操作を確認していません。`
- 英語: `We have not tested GRS on a physical Mac.`

下書きの文は「キーの表示と操作」に限っていた。実機では GRS の全部を確かめていないので、広げた。

## 7. 統合役に書いてほしい台帳の文

- `rulings.md` —— BGQA166 の問 8 の 2 回目は案 a。原文は頭の「根拠」のとおり。Mac のキーの名を 1 か所で決め、20 か所の全部に当てる。Mac の実機で未確認であることを、リリースノートの制限事項に書く。
- `changelog.md`（コードの PR が入るとき）—— Mac では、画面のキーの名を「Cmd」と「Option」で示し、リセットの問いの再読み込みを「Cmd+Shift+R」と書く。ヘッダーと休日の一覧を、Cmd と Shift を押したホイールで横に送れる。Windows と Linux の画面は変わらない（CR-987、`IMPS-2420`〜`IMPS-2424`、`SCN-890`〜`SCN-899`）。

## 8. 記録

- 下書きは Codex が書いた。この CR の確かめと直しは Claude が直に行った。クラウドの席に Codex が無いからである。
- コードの席の記録（2027-01-01）—— 5 節の 7 点をすべて当てた。クラウドの席に Codex が無いので、直しと試験は Claude が直に行った。
  - 既定値の `Control` は `tooltips.ts` の `primaryModifierOf` だけが持つ。描く側の関数は、主の修飾キーを必須の引数で受ける。
  - `isCtrlHeld` の改名の根拠は `JDG-4294`（外に出ない名は席が決めてよい）とした。
  - `tests/system/cr-987-modifier-keys.test.ts` は、Chromium と WebKit の両方で `SCN-890`〜`SCN-899` を見る。WebKit が入っていない所では、その訳を名乗って飛ばす。クラウドの席には WebKit が無く、WebKit の側はまだ走っていない。
  - Mac の `Shift` ＋ ホイールはブラウザーも横に送るので、`SCN-897` と `SCN-898` は、GRS がホイールを受け取ったこと（既定の動きを止めたこと）も見る。
- 確かめの席の指摘 2 件の直し（2027-01-01、PR 384 の確かめの V-1・V-2）—— どちらも、直す前に赤になる試験を `t-735` の契約試験に足してから直した（15 件が赤、直した後は 0 件）。
  - 辞書の生成器は、日本語の字に接する「Ctrl」「Cmd」「Alt」と、単独の「Option」も止める。「Control」と「Command」は、「Command Palette」が画面の語なので、`+` の前だけを止める。
  - 検査 98 は、`src/` の文字列とテンプレートが直に持つキーの名も止める。許す数は 0 で、基準線の行を持たない。ブラウザーのキーの値 `'Alt'` の 1 件だけを、除外の一覧に名指しで載せた。
