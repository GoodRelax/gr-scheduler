# CLAUDE.md —— gr-scheduler で働く Claude への入口

gr-scheduler は、1 つの HTML ファイルで動くガントチャートのスケジューラである（予定と実績、遅れの診断、MSPDI の入出力、AI 向けの MCP サーバー）。
目標は「100 万人が使っても恥ずかしくない β 版」を出すこと。

⛔ **本書は入口であって、規則の原本ではない。** 規則は `docs/development-rules/` が持つ。ここに条項を書き写さない（2 部あるものは必ずずれる）。
⭐ 本書が自分で持つのは、**クラウドのスレッドでは機械の歯止めが効かない**ことへの手当て（第 3 節）だけである。

---

## 1. 最初に読むもの

| 何を | いつ |
|---|---|
| [`docs/development-rules/README.md`](docs/development-rules/README.md) —— 規則の索引と読み方（⛔ ⚠️ ⭐ の意味） | 毎回、最初に |
| [`01`](docs/development-rules/01-standing-rules.md) 〜 [`06`](docs/development-rules/06-pending-decisions.md) —— 何をおいても守る 8 条・仕様の変え方・実装・確かめ方・進め方・裁定待ち | 毎回、全部 |
| [`07`](docs/development-rules/07-review-standards.md) —— レビュー基準書 | 索引（README の表）を毎回。条項は当てるときに引く |
| [`09`](docs/development-rules/09-tools.md) —— 道具の目録 | 第 1 節の表だけ毎回 |
| [`.claude/skills/spec-graph-check/SKILL.md`](.claude/skills/spec-graph-check/SKILL.md) | `docs/spec` を触る前と後 |
| [`docs/development-records/handoff.md`](docs/development-records/handoff.md) —— いまの状態と次の一手 | 着手時（読むだけ。第 4 節） |

⛔ **仕様書（`docs/spec/`）が正。** コードは仕様に従う。食い違ったら DFC 行を立て、勝手にどちらかへ寄せない（01 の ⑤）。

---

## 2. どこで動いているかを先に確かめる

| 場所 | 見分け方 | `.claude/settings.json` のフック |
|---|---|---|
| 手元の PC（端末・デスクトップアプリ・Remote Control） | Windows、根に `docs/reference/mspdi/` がある | 効く |
| クラウド（Projects のスレッド、claude.ai/code） | Linux、`whoami` が管理者の名を返す、`docs/reference/` が無い | ⛔ **効かない** |

⚠️ 公式の記述（[What threads pick up from your repositories](https://code.claude.com/docs/en/claude-projects.md#what-threads-pick-up-from-your-repositories)、[Settings in cloud sessions](https://code.claude.com/docs/en/settings.md#settings-in-cloud-sessions)）:
Projects のクラウドのスレッドは、リポジトリの `CLAUDE.md`・`.claude/rules/`・スキル・エージェントは読むが、
`.claude/settings.json` の **フック・許可の規則・`env` は読まない**。

つまりクラウドでは、次の 4 本が黙って止まっている:

- `.claude/hooks/block-sweeping-git.py` —— 巻き込む git コマンドと、`tools/push_guard.py` による push の判定
- `.claude/hooks/check-after-edit.py` —— 書いた直後のファイル 1 つの検査
- `.claude/hooks/block-windows-device-names.py` —— Windows の予約名（`nul.txt` など）のファイルを書くことと、`> nul` の書き間違い
- `tools/handover_guard/guard.py` —— 手元の調整役の交代の仕組み（クラウドでは使わない）

---

## 3. ⛔ クラウドでは、フックの代わりに自分で守る

### 3.1 git

- `git add` には**パスを並べる**。⛔ `git add -A`・`git add --all`・`git add .`・`git add -u`・`git add :/`・`git commit -a`・`git stash`（`list` と `show` 以外）は使わない。
- 枝は `develop` から切る。PR の行き先は `develop`。⛔ `main` へは PR も push もしない（main に入るのは develop→main の PR だけで、マージはオーナーが行う）。
- ⛔ `develop` へ直接 push しない。force-push・履歴の書き換え・タグ・CI の設定の変更はオーナーに聞く。
- commit の前に `python tools/privacy_count.py --staged` を打ち、出た 1 行（数）を報告に書く。0 でなければ commit しない。

### 3.1a ファイルの名前（`block-windows-device-names.py` の代わり）

- ⛔ `CON`・`PRN`・`AUX`・`NUL`・`COM0`〜`9`・`LPT0`〜`9` を、拡張子を付けてもファイル名にしない（`nul.txt`・`aux.json` も Windows の予約名）。OneDrive は同期を拒んで止まる（2026-12-11、試験用の `nul.txt` が OneDrive を止めた）。
- ⛔ bash で出力を捨てるときは `/dev/null`。`> nul`・`2>nul` は cmd の書き方で、bash では `nul` という名のファイルを作る。

### 3.2 書いた直後の検査（`check-after-edit.py` の代わり）

| 書いたもの | 打つもの |
|---|---|
| `src/**/*.ts`・`tests/**/*.ts` | `python .claude/skills/spec-graph-check/check-comment-rules.py --file <path>` |
| `docs/spec/_source/*` | その原稿を読む生成器の `--check`（`package.json` の `*:check`）。迷ったら `npm run gen:check`（約 20 秒） |
| `docs/spec/*.md` | `npm run guard:spec` 相当（下の 3.3） |
| `docs/development-records/owner-qa/goodrelax-qa-b<N>-*.md` | `python tools/gqa_id_check.py <path>`（問いが残る間、1 行目が `BGQA<N>` であること） |

### 3.3 終わりと言う前に

| 変更 | 打つもの | 目安（クラウド） |
|---|---|---|
| 何でも | `npm run typecheck` ・ `npm run build` | 6 秒・1 秒 |
| `src/`・`tests/` | `npm test`（変更に関わるファイルだけなら `npx vitest run <path>`） | 全体で約 6 分 |
| `docs/spec/`・`docs/spec/_source/` | `npm run gen:check` ・ `npm run check` | 20 秒・2.5 分 |

- ⛔ 走らせていない検査を「通った」と書かない。要約の行をそのまま報告に貼る。
- ⛔ 試験を消す・飛ばす・弱めることで緑にしない。
- ⭐ PR を出すと GitHub Actions の `pr-checks` が型検査・build・単体試験を走らせる（`.github/workflows/pr-checks.yml`）。これはクラウドの歯止めの最後の 1 枚であり、手元の `GT-2` の代わりではない。

### 3.4 クラウドで赤になるが、変更のせいではないもの（2026-12-05 に測った）

| 赤 | 理由 |
|---|---|
| `npm run check` の 58 | 基準のブラウザ `msedge` がクラウドに無い |
| `check.sh` の 1-4（StrictDoc export） | 環境に `strictdoc` が無いとき。`pip install "strictdoc==0.27.1"` で入る |
| `tools/gate/run-gate.mjs`（`guard:commit`・`guard:publish`） | MSPDI の XSD（git 管理外）が無いと最初に止まる。MSPDI の XSD を読む試験も同じ理由で飛ばされる |

⭐ これら以外の赤は、自分の変更のせいとして扱う。上の表に無い環境の赤を見つけたら、報告に書いて表へ足すよう頼む。

---

## 4. 持ち場

- **台帳を書くのは統合役（手元の PC のスレッド 1 本）だけ。** `docs/development-records/` の `handoff.md`・`rulings.md`・`defects.md`・`fixed-defects.md`・`pending-decisions.md`・検査の基準線は、クラウドのスレッドでは読むだけにする。書いてほしい文は報告に添える。
- 始めに「触ってよいファイル」を宣言し、それ以外は読むだけにする。`docs/spec` の同じ節に 2 本のスレッドを入れない。
- `dist/` の組み直し・版の bump（`docs/development-rules/10-versions.md`）・`GT-2`・e2e の全体・性能の測定は統合役の仕事である。クラウドでは頼むだけにする。
- `plan/gr-scheduler-plan.json` は計画の役だけが直す。

---

## 5. 書き方

- オーナーへの文は日本語の普段の言葉。コード・コメント・コミット文・PR の題は英語の ASCII（03 の 5）。
- 要求は EARS、試験は Gherkin。
- 数は毎回測り直し、測った命令を添える。
- 判断に迷ったら、推奨と根拠を添えてオーナーに問う。選択肢だけを並べて返さない（01 の ⑧）。

---

⭐ 本書を直すときは 200 行以内に保つ。詳しい手順は `docs/development-rules/` かスキルに置き、ここからは指すだけにする。
