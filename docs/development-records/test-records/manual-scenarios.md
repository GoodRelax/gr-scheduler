# Manual test record: the @manual scenarios

- Scenarios: the @manual scenarios of the use case tests (docs/spec/08-10-test.md section 8.1; ANMS v0.36 section 6.2).
- Result: a Cucumber result value (passed, failed, skipped, pending, undefined, ambiguous). A value other than passed has a Remark.
- The person who checked writes Result and Remark (ANMS v0.36, the test procedure).
- Checked by tools/gate/test-record.mjs --check (check 95): every @manual scenario has one row, and no other.

| Scenario | Result | Remark |
| ----------- | --------- | --------- |
| SCN-68 | pending | 持ち主の結果は未記録（`-10-17` の `CR-788`）。AI の確認は NG: 絞り込みの欄で一部の字が入らない（`DFC-3100`、2026-11-27 に台帳で `実測待ち`） |
| SCN-69 | pending | 持ち主の結果は未記録（`-10-16` の `CR-775`） |
| SCN-76 | pending | 持ち主の結果は未記録（`-10-16` の `DFC-557`）。読めない見本が台帳の行に無い |
| SCN-173 | pending | 見本の組（`tests/fixtures/image-to-grs-json/`）がまだ無い（`CR-917`、`RVF-16`）。流した AI のアプリとモデルの名をここに書く |
