GQA
# GQA —— 壊れたファイルを開くときの面の語・その 2（CR-865、作る席から、2026-12-06）

> 「回答:」の後ろに答えを書いて保存し、1 行目の GQA を切り取ってください。
> 凡例: ❓回答待 ✅回答済 🔄変化点 ★強調(ユーザー専用)

書き手: Projects のスレッド「壊れた・新しい版のファイルの開き方を直す」（作る席）。
前の版: /mnt/project-files/goodrelax-qa-cr865-broken-file-words.md（2026-12-06 の答え: 問 1 = a、問 2 = 再考、問 3 = a）。
残 2（❓ で検索）

***

## 決定事項

| 問い | 決まったこと | 裁定 |
|:---|:---|:---|
| ボタン「続けて開く」の英語とヒント | **Open Anyway**。ヒントは「壊れた所を捨てて、残りを開く ／ Leave out the broken parts and open the rest」 | 前の版の問 1 = a |
| 壊れた所の一覧の並べ方 | 見出しを 2 つ置いて分ける。「捨てる列」／ Columns left out、「捨てるタスク（配下を含む）」／ Tasks left out (with the tasks under them)。無い方の見出しは出さない | 前の版の問 3 = a |
| 「形 ／ shape」の語 | 使わない。「スキーマ ／ schema」と言う（画面には「スキーマのファイル grs-document.schema.json」が既にある） | 前の版の問 2 への答え |

***

## QA

### ❓ 問 2（再）. 面の上の 1 文目をどうするか

**場面:** 同じ版なのに壊れた所があるファイルを開くと、面「差分確認ダイアログ」の上に 2 文を出す。2 文目は前の版の案のまま（「続けて開くと、下に並べた列とタスクを捨てて開きます。捨てたくないときは、取り込みをやめて、書き出したときのファイルを開いてください ／ If you open anyway, the columns and tasks listed below are left out. To keep them, cancel the import and open the file as it was saved.」）。1 文目だけを「スキーマ」で書き直した。

| 案 | 1 文目（日本語／英語） | 良い所・悪い所 |
|:---|:---|:---|
| **a（推奨）** | 読み込んだファイルに、この版のスキーマに合わない所があります ／ Parts of the file that was read do not match this version's schema. | 「この版の」で、どのスキーマかが分かる。版の違うファイルの知らせ（新しい形式で書かれており…）と読み分けられる |
| b | 読み込んだファイルに、スキーマ（grs-document.schema.json）に合わない所があります ／ Parts of the file that was read do not match the schema (grs-document.schema.json). | ダウンロードできるファイルの名と結び付く。長く、ファイル名が文の途中に入る |
| c | 読み込んだファイルに、スキーマに合わない所があります ／ Parts of the file that was read do not match the schema. | いちばん短い。どのスキーマかは書かない |

推す理由（a）: 同じ版のファイルだけがこの面に来るので、「この版の」と言えば合わない相手がはっきりする。ファイル名（b）は、スキーマを知る人にしか役に立たない。

回答:

### ❓ 問 4. 今の断る知らせの「決められた形」も「スキーマ」に替えるか

**場面:** 文書ごと断るとき（鍵が欠けている、暦の値が壊れている など）、今は「読み込んだファイルの中身が、決められた形に合いません ／ The contents of the file that was read do not match the settled shape.」と出る（知らせ `RS-25`）。問 2 で「形」をやめるなら、同じ語がこちらに残る。

| 案 | 中身 |
|:---|:---|
| **a（推奨）** | 同じ PR で替える。「読み込んだファイルの中身が、この版のスキーマに合いません ／ The contents of the file that was read do not match this version's schema.」（問 2 が b か c なら、その言い方に合わせる） |
| b | 今は替えない。別の CR にする |

推す理由（a）: 同じ画面の流れで「形」と「スキーマ」が混ざると、別の物に読める。知らせの文を替えるだけで、断る決まりは変わらない。

回答:

***

## ❓ 自由

回答:
