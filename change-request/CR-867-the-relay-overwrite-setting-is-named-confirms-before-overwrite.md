# CR-867 —— 取次の上書きの設定の名を `confirmsBeforeOverwrite` にそろえる

> 状態: ⭐ **当てた** —— 2026-12-06、席 Implementer（BOSS-Coordinator の子、枝 `claude/project-thread-5bpfmw`）。
> 当てる裁定: BGQA27（DFC-3739）の問 1 の答え「a」（持ち主 2026-12-06）。rulings の行は Integrator が書く（報告に文を添えた）。
> 基にする裁定: `JDG-4480`（例外の無い 1 本の基準）・`JDG-4482`（真偽の名の 4 つの形）・`JDG-2761`〜`JDG-2763`（取次の設定 2 つ、既定は入）。
> 新しい ID: 無い —— 設計書 `_assets/design-mcp-relay.md` の 7 節の 1 語と、取次の束（`.mcpb`）の設定のキー・起動の引数を替える。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`GL-010`（AI エージェントが人と同じ操作を行える）。取次の設定 `confirmBeforeOverwrite` は動詞の原形で、命令文にしか読めず、真偽の名の基準（`JDG-4482`）の唯一の例外だった。β 版の後に外の名を替えると、出した名を壊すことになる。β 版の前に、外の名と中の名をそろって `confirmsBeforeOverwrite`（取次は上書きの前に確かめる）にし、基準の例外を 0 にする（`JDG-4480`）。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **`R2`**（Naming 節、真偽の名の 4 つの形）と、**P-4**（1 つの物に 1 つの語）。
出たこと（R2）: この設定は「呼ぶ側（人）が取次の振る舞いを選ぶフラグ」で、4 つの形の 3 番目（三人称単数の動詞 + 目的語）に当たる。`confirmsBeforeOverwrite` は「取次は上書きの前に確かめる」と主語の後に置いて正しい文になる。
出たこと（P-4）: 拡張の設定のキー・起動の引数・中のコードの名・設計書を、1 つの変更でそろって替えた。どこにも古い語が残らないので、1 つの設定に 2 つの語が付かない。画面に出る題（`Confirm before overwrite`）と説明は替えない —— 人が読む語であり、キーとは別の名である。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ 古い名を読み替える互換は作らない（裁定 a にない）。古いキーで「切」を保存していた人は、拡張を入れ直したとき既定の「入」に戻る。古い引数 `--confirmBeforeOverwrite false` を手で渡すコマンド行の人も、引数が読まれず「入」になる。どちらも上書きの前に確かめる側、つまり安全な側に倒れる。
2. ⭐ 試験は束の設定のキーがちょうど 2 つ（`saveFolder`・`confirmsBeforeOverwrite`）であることと、束が渡す引数の名を組んだ入口が同じ名で読むことを確かめる。古い名の 2 つ目の綴りが混ざるか、片方だけ名が変われば赤になる。
3. ⭐ 用語集に設定のキーの項は足さない。今の用語集は取次の設定を項に持たず（`saveFolder` は拒否の欄の名として載る）、この CR は名を替えるだけである。
4. ⭐ 改名の記録（古い CR・変更履歴の古い行・`studies/`・GQA・rulings の引用）は書き換えない。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 直す物 |
|---|---|---|---|
| 1 | 設定の名 | `AG-12` の ⑨ の設定（`_assets/design-mcp-relay.md` の 7 節） | `docs/spec/_assets/design-mcp-relay.md` |
| 2 | 束の設定のキーと起動の引数 | 同上 | `tools/build_relay_bundle.mjs`（`user_config` と `mcp_config.args`） |
| 3 | 取次の入口が読む引数 | 同上 | `vite.relay.config.ts`（生成する入口の `argumentOf`） |
| 4 | 中の名 | 同上 | `src/framework/mcp-relay-server/mcp-relay-server.ts`（`McpRelayOptions` と保存の判定） |
| 5 | 試験 | 同上 | `tests/system/cr-613-cr-620-built-relay.test.ts`・`tests/contract/cr-796-s7-the-relay-saves-into-the-save-folder.contract.test.ts` |
| 6 | 変更履歴の 1 行 | — | `docs/development-records/changelog.md` |

## 2. 影響（`impact.py AG-12` と `git grep` で測った）

```
仕様の他の行     AG-12 を指す 81 箇所のうち、設定の名を書くのは design-mcp-relay.md の 7 節の 1 か所だけ（git grep -n "confirmBeforeOverwrite" -- docs/spec で 1 件）
生成物           無い —— 設計書は手で書く。dist/ と束（.mcpb）は Integrator が組み直す
試験             設定の名を写した試験は 2 本（上の 5）
GRS JSON         変わらない
Agent API        変わらない —— 呼び方（表 T-107）に設定は入らない。版は上げない
取次の版         取次の中身が変わるので、grsRelayBuiltAt の bump が要る（Integrator。検査 85 はそれまで赤）
数の予測         表 0・行 0・要求 0 の増減。設計書の 1 語と、コードの 1 つの名
```

## 3. リリースノートに載せる文

β 版のリリースノートに、次の 1 行を載せる（リリースの調整役が書く）。画面に出る題は変わらないので、名が変わったことは書かず、利用者がすることと起きることだけを書く。

- 日本語: GRS Relay の拡張機能の設定で「Confirm before overwrite」（上書きの前に確認する）をオフにしていた人は、もう一度オフにしてください。この版に更新すると、既定のオンに戻ります。
- English: If you turned off "Confirm before overwrite" in the GRS Relay extension settings, turn it off again. Updating to this version resets it to its default, on.
